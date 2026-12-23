#include "erase.h"
#include "old_keys.h"

#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

static const char note[] = ".breeze-clear";
/* android/legacy.c takes nothing over from older versions once this file is there. */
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

/* The folders of Breeze and of the apps in it. "entity" stays: it holds the key of the
   account, and on a computer other Waozi apps use it too. */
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

/* Erases the entries of a folder except KEPT, all of them or only the owned ones. */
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
  int done = erase_entries(folder, 1, "");
  close(folder);
  return unlinkat(parent, name, AT_REMOVEDIR) == 0 && done;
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
  if (done) {
    sprintf(path + length, "/%s", name);
    done = breeze_keep_old_keys(path) && erase_entries(folder, 1, BREEZE_KEPT_KEYS);
  }
  close(folder);
  return done;
}

static int leave(int folder, const char *name, const char *text) {
  int file =
      openat(folder, name, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0600);
  size_t size = strlen(text);
  int done = file >= 0 && write(file, text, size) == (ssize_t)size && fsync(file) == 0;
  if (file >= 0) {
    close(file);
  }
  return done && fsync(folder) == 0;
}

int breeze_erase_request(int keep_keys) {
  int data = open_data();
  int apps = data >= 0 ? open_folder(data, "ziran") : -1;
  int done = apps >= 0 && leave(apps, note, keep_keys ? "keep keys" : "all");
  if (apps >= 0) {
    close(apps);
  }
  if (data >= 0) {
    close(data);
  }
  return done;
}

void breeze_erase_cancel(void) {
  int data = open_data();
  int apps = data >= 0 ? open_folder(data, "ziran") : -1;
  if (apps >= 0) {
    unlinkat(apps, note, 0);
    close(apps);
  }
  if (data >= 0) {
    close(data);
  }
}

int breeze_erase_requested(void) {
  int data = open_data();
  int apps = data >= 0 ? open_folder(data, "ziran") : -1;
  struct stat file;
  int result = 0;
  if (apps >= 0 && fstatat(apps, note, &file, AT_SYMLINK_NOFOLLOW) == 0) {
    int keep_keys = file.st_size == (off_t)strlen("keep keys");
    int done = leave(apps, cleared, "") & erase_entries(apps, 0, "");
    int libraries = open_folder(apps, "libraries");
    if (libraries >= 0) {
      done &= erase_entries(libraries, 0, "");
      close(libraries);
    }
    /* The folders of the versions up to 2.1.62. */
    done &=
        erase_old(data, "inbe", keep_keys) & erase_old(data, "breathing", keep_keys);
#ifdef __ANDROID__
    done &= erase(data, "data") & erase(data, "lotus") & erase(data, "settings.ini");
#endif
    /* The note always goes. A folder that cannot be erased must not cost the data that
       is new at every later start. */
    unlinkat(apps, note, 0);
    fsync(apps);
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
