#include "erase.h"
#include "old_keys.h"

#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <sqlite3.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/file.h>
#include <sys/stat.h>
#include <unistd.h>

static const char note[] = ".breeze-clear";
/* android/legacy.c takes nothing over from older versions once this file is
 * there. */
static const char cleared[] = ".breeze-cleared";

int breeze_data_folder(char *path, size_t size) {
  const char *base = getenv("XDG_DATA_HOME");
  int length = base && base[0] == '/' ? snprintf(path, size, "%s", base) : -1;
#ifndef __ANDROID__
  if (length < 0) {
    const char *home = getenv("HOME");
    length =
        home && home[0] == '/' ? snprintf(path, size, "%s/.local/share", home) : -1;
  }
#endif
  return length >= 0 && (size_t)length < size;
}

static int open_data(void) {
  char path[PATH_MAX];
  return breeze_data_folder(path, sizeof path)
             ? open(path, O_RDONLY | O_DIRECTORY | O_CLOEXEC)
             : -1;
}

static int open_folder(int parent, const char *name) {
  return openat(parent, name, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC);
}

/* The folders of Breeze and of the apps in it. "entity" stays: it holds the key
   of the account, and on a computer other Waozi apps use it too. */
static int owned(const char *name) {
  static const char *const names[] = {"breeze", "practice", "habits", "diary", "lumi"};
  for (size_t i = 0; i < sizeof names / sizeof *names; i++) {
    size_t length = strlen(names[i]);
    if (strncmp(name, names[i], length) == 0 &&
        (name[length] == '\0' || name[length] == '-')) {
      return 1;
    }
  }
  return 0;
}

static int erase(int parent, const char *name);

/* Erases the entries of a folder except KEPT, all of them or only the owned
 * ones. */
static int erase_entries(int folder, int all, const char *kept) {
  int copy = openat(folder, ".", O_RDONLY | O_DIRECTORY | O_CLOEXEC);
  DIR *entries = copy >= 0 ? fdopendir(copy) : NULL;
  if (!entries) {
    if (copy >= 0) {
      close(copy);
    }
    return 0;
  }
  int done = 1;
  struct dirent *entry;
  while ((errno = 0, entry = readdir(entries))) {
    const char *name = entry->d_name;
    if (strcmp(name, ".") && strcmp(name, "..") && strcmp(name, kept) &&
        (all || owned(name))) {
      done &= erase(folder, name);
    }
  }
  done &= errno == 0;
  closedir(entries);
  return done;
}

/* A link goes, what it leads to stays. */
static int erase(int parent, const char *name) {
  int folder = open_folder(parent, name);
  if (folder < 0) {
    return errno == ENOENT || unlinkat(parent, name, 0) == 0;
  }
  /* Leave a busy directory intact. Ziran writers hold this lock through rename. */
  int done = flock(folder, LOCK_EX | LOCK_NB) == 0 && erase_entries(folder, 1, "") &&
             unlinkat(parent, name, AT_REMOVEDIR) == 0;
  close(folder);
  return done;
}

/* The archive uses INSERT OR IGNORE. Two old databases can use the same local
   user id for different accounts. Verify the actual values before unlinking either. */
static int keys_saved(const char *folder, const char *name) {
  char path[PATH_MAX];
  struct stat info;
  int length = snprintf(path, sizeof path, "%s/%s", folder, name);
  if (length < 0 || (size_t)length >= sizeof path) {
    return 0;
  }
  if (lstat(path, &info) != 0) {
    return errno == ENOENT;
  }
  sqlite3 *db = NULL;
  sqlite3_stmt *missing = NULL;
  char *attach = sqlite3_mprintf("ATTACH '%q/" BREEZE_KEPT_KEYS "' AS kept", folder);
  const char *compare =
      "SELECT user_id,key,value FROM main.settings "
      "WHERE key IN ('sync_private_key','sync_public_id') AND value<>'' "
      "EXCEPT SELECT user_id,key,value FROM kept.settings";
  int saved = S_ISREG(info.st_mode) && attach &&
              sqlite3_open_v2(path, &db, SQLITE_OPEN_READONLY, NULL) == SQLITE_OK &&
              sqlite3_exec(db, attach, NULL, NULL, NULL) == SQLITE_OK &&
              sqlite3_prepare_v2(db, compare, -1, &missing, NULL) == SQLITE_OK &&
              sqlite3_step(missing) == SQLITE_DONE;
  sqlite3_free(attach);
  sqlite3_finalize(missing);
  sqlite3_close(db);
  return saved;
}

/* A folder of the versions up to 2.1.62. */
static int erase_old(int data, const char *name, int keep_keys) {
  int folder = open_folder(data, name);
  if (folder < 0 || !keep_keys) {
    if (folder >= 0) {
      close(folder);
    }
    return erase(data, name);
  }
  char path[PATH_MAX];
  size_t length = breeze_data_folder(path, sizeof path) ? strlen(path) : sizeof path;
  /* Without a copy of the keys the databases stay. */
  int done = length + strlen(name) + 2 < sizeof path;
  if (done && flock(folder, LOCK_EX | LOCK_NB) != 0) {
    done = 0;
  }
  if (done) {
    sprintf(path + length, "/%s", name);
    done = breeze_keep_old_keys(path) && keys_saved(path, "inbe.db") &&
           keys_saved(path, "breathing.db") &&
           erase_entries(folder, 1, BREEZE_KEPT_KEYS);
  }
  close(folder);
  return done;
}

static int leave(int folder, const char *name, const char *text) {
  int file =
      openat(folder, name, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
  size_t size = strlen(text);
  int done = file >= 0 && write(file, text, size) == (ssize_t)size && fsync(file) == 0;
  if (file >= 0) {
    close(file);
  }
  if (done && fsync(folder) == 0) {
    return 1;
  }
  if (file >= 0) {
    unlinkat(folder, name, 0);
  }
  return 0;
}

int breeze_erase_request(int keep_keys) {
  int data = open_data();
  int apps = data >= 0 ? open_folder(data, "ziran") : -1;
  int done = apps >= 0 && flock(apps, LOCK_EX) == 0 &&
             leave(apps, note, keep_keys ? "keep keys" : "all");
  if (apps >= 0) {
    close(apps);
  }
  if (data >= 0) {
    close(data);
  }
  return done;
}

/* Consume a complete request exactly once, before touching any data. A short
   write, a link or an unreadable note must never authorize dropping the only
   old key. */
static int take_request(int apps, int *keep_keys) {
  struct stat info;
  if (fstatat(apps, note, &info, AT_SYMLINK_NOFOLLOW) != 0) {
    return errno == ENOENT ? 0 : -1;
  }
  int fd = S_ISREG(info.st_mode) && info.st_nlink == 1
               ? openat(apps, note, O_RDWR | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC)
               : -1;
  char text[sizeof "keep keys"];
  ssize_t count = fd >= 0 ? read(fd, text, sizeof text) : -1;
  int removed = unlinkat(apps, note, 0) == 0;
  if (fd >= 0) {
    /* Directory permissions can change after the request. Invalidate a stranded
       note so restoring write access cannot erase later saves. */
    struct stat current;
    if (!removed && fstat(fd, &current) == 0 && current.st_nlink == 1 &&
        current.st_dev == info.st_dev && current.st_ino == info.st_ino &&
        ftruncate(fd, 0) == 0) {
      fsync(fd);
    }
    close(fd);
  }
  if (!removed || fsync(apps) != 0) {
    return -1;
  }
  if (count < 0 || count != info.st_size || (size_t)count >= sizeof text) {
    return -1;
  }
  text[count] = '\0';
  if (strlen(text) != (size_t)count) {
    return -1;
  }
  *keep_keys = strcmp(text, "keep keys") == 0;
  return *keep_keys || strcmp(text, "all") == 0 ? 1 : -1;
}

void breeze_erase_cancel(void) {
  int data = open_data();
  int apps = data >= 0 ? open_folder(data, "ziran") : -1;
  if (apps >= 0) {
    int ignored;
    if (flock(apps, LOCK_EX) == 0) {
      take_request(apps, &ignored);
    }
    close(apps);
  }
  if (data >= 0) {
    close(data);
  }
}

static int mark_cleared(int apps) {
  struct stat info;
  if (fstatat(apps, cleared, &info, AT_SYMLINK_NOFOLLOW) == 0) {
    return S_ISREG(info.st_mode);
  }
  return errno == ENOENT && leave(apps, cleared, "");
}

int breeze_erase_requested(void) {
  int data = open_data();
  int apps = data >= 0 ? open_folder(data, "ziran") : -1;
  int keep_keys = 0;
  int result = 0;
  if (apps >= 0) {
    result = flock(apps, LOCK_EX) == 0 ? take_request(apps, &keep_keys) : -1;
  }
  if (result == 1 && !mark_cleared(apps)) {
    result = -1;
  }
  if (result == 1) {
    int done = erase_entries(apps, 0, "");
    int libraries = open_folder(apps, "libraries");
    if (libraries >= 0) {
      done &= erase_entries(libraries, 0, "");
      close(libraries);
    } else if (errno != ENOENT) {
      done = 0;
    }
    /* The folders of the versions up to 2.1.62. */
    done &=
        erase_old(data, "inbe", keep_keys) & erase_old(data, "breathing", keep_keys);
#ifdef __ANDROID__
    done &= erase(data, "data") & erase(data, "lotus") & erase(data, "settings.ini");
#endif
    done &= fsync(apps) == 0;
    result = done ? 1 : -1;
  }
  if (apps >= 0) {
    close(apps);
  }
  if (data >= 0) {
    close(data);
  }
  return result;
}
