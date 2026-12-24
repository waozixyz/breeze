#include "services.h"
#include "zx/json.h"
#include "zx/sha256.h"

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

static const char stage_name[] = ".breeze-legacy-import";
static const char snapshot_name[] = "snapshot.db";

int zx_breeze_copy_legacy_text(int root, const char *destination);

typedef struct {
  int directory;
  char root[PATH_MAX];
  char *photo;
  size_t photo_size;
} LegacySnapshot;

static int exists(int directory, const char *name, mode_t type) {
  struct stat file;
  if (fstatat(directory, name, &file, AT_SYMLINK_NOFOLLOW) != 0) {
    return errno == ENOENT ? 0 : -1;
  }
  return (file.st_mode & S_IFMT) == type && file.st_uid == geteuid() ? 1 : -1;
}

static int migrated(int directory) {
  static const char expected[] = "inbe.db\n";
  if (exists(directory, "inbe.db.migrated", S_IFREG) != 1) {
    return 0;
  }
  int file = openat(directory, "inbe.db.migrated", O_RDONLY | O_NOFOLLOW | O_CLOEXEC);
  if (file < 0) {
    return 0;
  }
  char marker[sizeof expected];
  ssize_t count = read(file, marker, sizeof marker);
  close(file);
  return count == sizeof expected - 1 && memcmp(marker, expected, count) == 0;
}

static int source_path(int root, const char *base, char path[PATH_MAX]) {
  int found = 0;
  const char *folders[] = {"inbe", "breathing"};
  for (size_t index = 0; index < sizeof folders / sizeof *folders; index++) {
    const char *folder = folders[index];
    int present = exists(root, folder, S_IFDIR);
    if (present < 0) {
      return -1;
    }
    if (!present) {
      continue;
    }
    int directory =
        openat(root, folder, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC);
    if (directory < 0) {
      return -1;
    }
    int current = exists(directory, "inbe.db", S_IFREG);
    int previous = exists(directory, "breathing.db", S_IFREG);
    int ambiguous = current == 1 && previous == 1 && !migrated(directory);
    const char *name = current == 1 ? "inbe.db" : "breathing.db";
    int written = 0;
    if (!ambiguous && current >= 0 && previous >= 0 && (current || previous)) {
      char sidecar[32];
      snprintf(sidecar, sizeof sidecar, "%s-wal", name);
      int wal = exists(directory, sidecar, S_IFREG);
      snprintf(sidecar, sizeof sidecar, "%s-shm", name);
      int shm = exists(directory, sidecar, S_IFREG);
      snprintf(sidecar, sizeof sidecar, "%s-journal", name);
      int journal = exists(directory, sidecar, S_IFREG);
      written = wal < 0 || shm < 0 || journal < 0
                    ? -1
                    : snprintf(path, PATH_MAX, "%s/%s/%s", base, folder, name);
    }
    close(directory);
    if (ambiguous || current < 0 || previous < 0 || written < 0 ||
        written >= PATH_MAX || (written && found)) {
      return -1;
    }
    found |= written > 0;
  }
  return found;
}

static void clear_snapshot(LegacySnapshot *state) {
  if (state->directory >= 0) {
    unlinkat(state->directory, snapshot_name, 0);
    unlinkat(state->directory, "snapshot.db-journal", 0);
    unlinkat(state->directory, "snapshot.db-wal", 0);
    unlinkat(state->directory, "snapshot.db-shm", 0);
    close(state->directory);
    state->directory = -1;
  }
}

static void dispose(void *data) {
  LegacySnapshot *state = data;
  clear_snapshot(state);
  free(state->photo);
  free(state);
}

static int copy_sqlite(const char *source_path, const char *destination_path) {
  sqlite3 *source = NULL;
  sqlite3 *destination = NULL;
  /* The app-private path components were checked with no-follow directory
     handles. SQLite must still traverse Android's framework-owned data path. */
  const int flags = SQLITE_OPEN_NOMUTEX;
  int copied = 0;
  if (sqlite3_open_v2(source_path, &source, flags | SQLITE_OPEN_READONLY, NULL) ==
          SQLITE_OK &&
      sqlite3_open_v2(destination_path, &destination, flags | SQLITE_OPEN_READWRITE,
                      NULL) == SQLITE_OK) {
    sqlite3_backup *backup = sqlite3_backup_init(destination, "main", source, "main");
    if (backup) {
      int step = sqlite3_backup_step(backup, -1);
      int finish = sqlite3_backup_finish(backup);
      copied = step == SQLITE_DONE && finish == SQLITE_OK &&
               sqlite3_exec(destination, "PRAGMA journal_mode=DELETE", NULL, NULL,
                            NULL) == SQLITE_OK;
    }
  }
  sqlite3_close(source);
  return sqlite3_close(destination) == SQLITE_OK && copied;
}

static int stage(LegacySnapshot *state, const char *base) {
  int root = open(base, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC);
  if (root < 0) {
    return errno == ENOENT ? 0 : -1;
  }
  int made = mkdirat(root, stage_name, 0700);
  int directory = -1;
  if ((made == 0 || errno == EEXIST) && exists(root, stage_name, S_IFDIR) == 1) {
    directory =
        openat(root, stage_name, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC);
  }
  if (directory < 0 || flock(directory, LOCK_EX | LOCK_NB) != 0) {
    if (directory >= 0) {
      close(directory);
    }
    close(root);
    return -1;
  }
  /* Left by src/device/erase.c: the person has cleared the data of this device. */
  if (exists(root, "ziran/.breeze-cleared", S_IFREG) == 1) {
    close(directory);
    close(root);
    return 0;
  }
  state->directory = directory;
  unlinkat(directory, snapshot_name, 0);
  unlinkat(directory, "snapshot.db-journal", 0);
  unlinkat(directory, "snapshot.db-wal", 0);
  unlinkat(directory, "snapshot.db-shm", 0);

  char source[PATH_MAX];
  int found = source_path(root, base, source);
  if (found < 0) {
    close(root);
    clear_snapshot(state);
    return found;
  }
  char destination[PATH_MAX];
  int length = snprintf(state->root, sizeof state->root, "%s/%s", base, stage_name);
  if (length < 0 || length >= (int)sizeof state->root) {
    close(root);
    clear_snapshot(state);
    return -1;
  }
  length =
      snprintf(destination, sizeof destination, "%s/%s", state->root, snapshot_name);
  if (length < 0 || length >= (int)sizeof destination) {
    close(root);
    clear_snapshot(state);
    return -1;
  }
  int file = openat(directory, snapshot_name,
                    O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
  if (file < 0) {
    close(root);
    clear_snapshot(state);
    return -1;
  }
  close(file);
  int copied = found == 1 ? (copy_sqlite(source, destination) ? 1 : -1)
                          : zx_breeze_copy_legacy_text(root, destination);
  close(root);
  if (copied != 1) {
    clear_snapshot(state);
  }
  return copied;
}

static const char *data_root(char home_root[PATH_MAX]) {
  const char *xdg = getenv("XDG_DATA_HOME");
#ifdef __ANDROID__
  (void)home_root;
  return xdg && xdg[0] == '/' ? xdg : NULL;
#else
  if (xdg && xdg[0] == '/') {
    return xdg;
  }
  const char *home = getenv("HOME");
  if (!home || home[0] != '/') {
    return NULL;
  }
  int length = snprintf(home_root, PATH_MAX, "%s/.local/share", home);
  return length >= 0 && length < PATH_MAX ? home_root : NULL;
#endif
}

static void clear_photo(LegacySnapshot *state) {
  free(state->photo);
  state->photo = NULL;
  state->photo_size = 0;
}

static int open_entry(int directory, const char *name, mode_t type) {
  int fd = openat(directory, name,
                  O_RDONLY | O_NOFOLLOW | O_CLOEXEC | O_NONBLOCK |
                      (type == S_IFDIR ? O_DIRECTORY : 0));
  if (fd < 0) {
    return errno == ENOENT ? -2 : -1;
  }
  struct stat entry;
  if (fstat(fd, &entry) != 0 || (entry.st_mode & S_IFMT) != type ||
      entry.st_uid != geteuid()) {
    close(fd);
    return -1;
  }
  return fd;
}

static int open_photo(const char *kind, const char *user, const char *name) {
  char home_root[PATH_MAX];
  const char *base = data_root(home_root);
  int root = base ? open_entry(AT_FDCWD, base, S_IFDIR) : -1;
  if (root < 0) {
    return root;
  }
  char source[PATH_MAX];
  int found = source_path(root, base, source);
  if (found != 1) {
    close(root);
    return found == 0 ? -2 : -1;
  }
  *strrchr(source, '/') = '\0';
  int directory = open_entry(root, strrchr(source, '/') + 1, S_IFDIR);
  close(root);
  const char *segments[] = {kind, user, name};
  for (size_t index = 0; index < 3 && directory >= 0; index++) {
    int child = open_entry(directory, segments[index], index == 2 ? S_IFREG : S_IFDIR);
    close(directory);
    directory = child;
  }
  return directory;
}

static const char *load_photo(LegacySnapshot *state, const char *action) {
  clear_photo(state);
  char kind[6], user[65], name[201], hash[65];
  unsigned length;
  int end = 0;
  if (sscanf(action, "%5[a-z]:%64[a-z0-9-]:%200[a-z0-9.-]:%64[a-f0-9]:%8u%n", kind,
             user, name, hash, &length, &end) != 5 ||
      !end || action[end] || (strcmp(kind, "diary") && strcmp(kind, "media")) ||
      !strcmp(name, ".") || !strcmp(name, "..") || strlen(hash) != 64 ||
      (strcmp(kind, "media") == 0 && strcmp(name, hash) != 0) || !length ||
      length > 16 * 1024 * 1024) {
    return "failed";
  }
  int file = open_photo(kind, user, name);
  if (file < 0) {
    return file == -2 ? "missing" : "failed";
  }
  struct stat file_info;
  char *bytes = fstat(file, &file_info) == 0 && file_info.st_size == length
                    ? malloc(length)
                    : NULL;
  size_t used = 0;
  while (bytes && used < length) {
    ssize_t count = read(file, bytes + used, length - used);
    if (count < 0 && errno == EINTR) {
      continue;
    }
    if (count <= 0) {
      break;
    }
    used += count;
  }
  char extra;
  int complete = used == length && read(file, &extra, 1) == 0;
  close(file);
  if (complete) {
    char actual[65];
    zx_sha256_hex(bytes, length, actual);
    if (strcmp(actual, hash) == 0) {
      state->photo = bytes;
      state->photo_size = length;
      return "ready";
    }
  }
  free(bytes);
  return "failed";
}

static ZxValue photo_chunks(ZxRuntime *runtime, LegacySnapshot *state,
                            const char *action) {
  unsigned index;
  int end = 0;
  if (sscanf(action, "%5u%n", &index, &end) != 1 || action[end] ||
      index >= (state->photo_size + 1023) / 1024) {
    return zx_void();
  }
  static const char hex[] = "0123456789abcdef";
  char encoded[16 * 1024 * 2 + 1];
  size_t offset = index * 1024;
  size_t count = state->photo_size - offset;
  if (count > 16 * 1024) {
    count = 16 * 1024;
  }
  for (size_t at = 0; at < count; at++) {
    unsigned char value = state->photo[offset + at];
    encoded[2 * at] = hex[value >> 4];
    encoded[2 * at + 1] = hex[value & 15];
  }
  encoded[count * 2] = '\0';
  return zx_utf8(runtime, encoded);
}

static const char *const audio_exts[] = {"wav",  "ogg", "qoa", "mp3",
                                         "flac", "m4a", "opus"};
static const char audio_prefix[] = "/ziran/libraries/";

/* Only recordings of 2.1.62 in the old app-private folder are offered:
   exact custom-NN.wav-style names directly inside audio/music or
   audio/sounds. Links, other names and nested files never match. */
static int audio_kind(const char *kind) {
  if (strcmp(kind, "music") == 0 || strcmp(kind, "sounds") == 0) {
    return 0;
  }
  return -1;
}

static int audio_name(const char *name) {
  size_t length = strlen(name);
  if (length < 13 || strncmp(name, "custom-", 7) != 0 || name[7] < '0' ||
      name[7] > '9' || name[8] < '0' || name[8] > '9' || name[9] != '.') {
    return 0;
  }
  const char *ext = name + 10;
  for (size_t index = 0; index < sizeof audio_exts / sizeof *audio_exts; index++) {
    if (strcmp(ext, audio_exts[index]) == 0) {
      return 1;
    }
  }
  return 0;
}

static int open_audio_dir(const char *kind) {
  char home_root[PATH_MAX];
  const char *base = data_root(home_root);
  int root = base ? open_entry(AT_FDCWD, base, S_IFDIR) : -1;
  if (root < 0) {
    return root;
  }
  char source[PATH_MAX];
  int found = source_path(root, base, source);
  if (found != 1) {
    close(root);
    return found == 0 ? -2 : -1;
  }
  *strrchr(source, '/') = '\0';
  int folder = open_entry(root, strrchr(source, '/') + 1, S_IFDIR);
  close(root);
  if (folder < 0) {
    return folder;
  }
  int audio = open_entry(folder, "audio", S_IFDIR);
  close(folder);
  if (audio < 0) {
    return audio;
  }
  int kind_dir = open_entry(audio, kind, S_IFDIR);
  close(audio);
  return kind_dir;
}

typedef struct {
  char name[32];
  unsigned long long size;
} AudioEntry;

static int compare_audio(const void *left, const void *right) {
  return strcmp(((const AudioEntry *)left)->name, ((const AudioEntry *)right)->name);
}

/* Lines of "name size" for the regular files of the old folder. */
static const char *list_audio(const char *kind) {
  static char text[128 * 32];
  int directory = open_audio_dir(kind);
  if (directory < 0) {
    return directory == -2 ? "missing" : "failed";
  }
  DIR *stream = fdopendir(directory);
  if (!stream) {
    close(directory);
    return "failed";
  }
  AudioEntry found[128];
  size_t count = 0;
  int failed = 0;
  struct dirent *item;
  for (;;) {
    errno = 0;
    item = readdir(stream);
    if (!item) {
      failed = errno != 0;
      break;
    }
    if (!audio_name(item->d_name)) {
      continue;
    }
    struct stat info;
    if (fstatat(directory, item->d_name, &info, AT_SYMLINK_NOFOLLOW) != 0 ||
        !S_ISREG(info.st_mode) || info.st_uid != geteuid()) {
      continue;
    }
    if (count == sizeof found / sizeof *found) {
      failed = 1;
      break;
    }
    size_t length = strlen(item->d_name);
    if (length >= sizeof found[count].name) {
      failed = 1;
      break;
    }
    memcpy(found[count].name, item->d_name, length + 1);
    found[count].size = (unsigned long long)info.st_size;
    count++;
  }
  closedir(stream);
  if (failed) {
    return "failed";
  }
  qsort(found, count, sizeof *found, compare_audio);
  size_t used = 0;
  for (size_t index = 0; index < count; index++) {
    int written = snprintf(text + used, sizeof text - used, "%s%s %llu",
                           index ? "\n" : "", found[index].name, found[index].size);
    if (written < 0 || (size_t)written >= sizeof text - used) {
      return "failed";
    }
    used += (size_t)written;
  }
  return text;
}

/* Hashes the file while copying it, so the caller can check the copy. */
static int stream_audio(int in, int out, char digest[65], size_t *total) {
  ZxSha256 hash = zx_sha256_begin();
  char buffer[64 * 1024];
  size_t sum = 0;
  for (;;) {
    ssize_t count = read(in, buffer, sizeof buffer);
    if (count < 0) {
      if (errno == EINTR) {
        continue;
      }
      return -1;
    }
    if (count == 0) {
      break;
    }
    if (out >= 0) {
      size_t done = 0;
      while (done < (size_t)count) {
        ssize_t put = write(out, buffer + done, (size_t)count - done);
        if (put < 0) {
          if (errno == EINTR) {
            continue;
          }
          return -1;
        }
        if (put == 0) {
          return -1;
        }
        done += (size_t)put;
      }
    }
    zx_sha256_update(&hash, buffer, (size_t)count);
    sum += (size_t)count;
  }
  zx_sha256_finish(hash, digest);
  *total = sum;
  return 0;
}

static const char *hash_audio(const char *kind, const char *name) {
  static char hex[65];
  if (!audio_name(name)) {
    return "failed";
  }
  int directory = open_audio_dir(kind);
  if (directory < 0) {
    return directory == -2 ? "missing" : "failed";
  }
  int file = open_entry(directory, name, S_IFREG);
  close(directory);
  if (file < 0) {
    return file == -2 ? "missing" : "failed";
  }
  size_t total;
  int done = stream_audio(file, -1, hex, &total);
  close(file);
  return done == 0 ? hex : "failed";
}

static int plain_segment(const char *start, size_t length) {
  if (length == 0 || length > 127) {
    return 0;
  }
  if (length == 1 && start[0] == '.') {
    return 0;
  }
  if (length == 2 && start[0] == '.' && start[1] == '.') {
    return 0;
  }
  for (size_t index = 0; index < length; index++) {
    char value = start[index];
    if (!((value >= 'a' && value <= 'z') || (value >= 'A' && value <= 'Z') ||
          (value >= '0' && value <= '9') || value == '.' || value == '_' ||
          value == '-')) {
      return 0;
    }
  }
  return 1;
}

/* Copies one old recording into the app's own libraries, never over an
   existing file and never through a link. Returns the SHA-256 it wrote. */
static const char *copy_audio(const char *kind, const char *name,
                              const char *destination) {
  static char hex[65];
  if (!audio_name(name)) {
    return "failed";
  }
  char home_root[PATH_MAX];
  const char *base = data_root(home_root);
  size_t base_length = base ? strlen(base) : 0;
  if (!base || strncmp(destination, base, base_length) != 0 ||
      strncmp(destination + base_length, audio_prefix, sizeof audio_prefix - 1) != 0) {
    return "failed";
  }
  const char *rest = destination + base_length + sizeof audio_prefix - 1;
  int depth = 1;
  for (const char *scan = rest; *scan; scan++) {
    if (*scan == '/') {
      depth++;
    }
  }
  if (depth < 2 || depth > 8) {
    return "failed";
  }
  int in_directory = open_audio_dir(kind);
  if (in_directory < 0) {
    return in_directory == -2 ? "missing" : "failed";
  }
  int in = open_entry(in_directory, name, S_IFREG);
  close(in_directory);
  if (in < 0) {
    return in == -2 ? "missing" : "failed";
  }
  int directory = open_entry(AT_FDCWD, base, S_IFDIR);
  if (directory < 0) {
    close(in);
    return "failed";
  }
  static const char *const owned[] = {"ziran", "libraries"};
  for (size_t index = 0; index < 2; index++) {
    if (mkdirat(directory, owned[index], 0700) != 0 && errno != EEXIST) {
      close(directory);
      close(in);
      return "failed";
    }
    int child = open_entry(directory, owned[index], S_IFDIR);
    close(directory);
    directory = child;
    if (directory < 0) {
      close(in);
      return "failed";
    }
  }
  const char *start = rest;
  for (int index = 0; index < depth; index++) {
    const char *end = strchr(start, '/');
    size_t length = end ? (size_t)(end - start) : strlen(start);
    char part[128];
    if (!plain_segment(start, length) || length >= sizeof part) {
      close(directory);
      close(in);
      return "failed";
    }
    memcpy(part, start, length);
    part[length] = '\0';
    if (index == depth - 1) {
      int out = openat(directory, part,
                       O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
      if (out < 0) {
        close(directory);
        close(in);
        return "failed";
      }
      struct stat before;
      int bad = fstat(in, &before) != 0;
      size_t total = 0;
      if (!bad && stream_audio(in, out, hex, &total) != 0) {
        bad = 1;
      }
      struct stat after;
      if (!bad && (fstat(in, &after) != 0 || after.st_size != before.st_size ||
                   total != (size_t)before.st_size)) {
        bad = 1;
      }
      if (close(out) != 0) {
        bad = 1;
      }
      close(in);
      if (bad) {
        unlinkat(directory, part, 0);
        close(directory);
        return "failed";
      }
      close(directory);
      return hex;
    }
    int child = open_entry(directory, part, S_IFDIR);
    close(directory);
    directory = child;
    if (directory < 0) {
      close(in);
      return "failed";
    }
    start = end + 1;
  }
  close(in);
  return "failed";
}

static const char *audio_action(const char *action) {
  return audio_kind(action) != 0 ? "failed" : list_audio(action);
}

static const char *hash_action(const char *action) {
  const char *split = strchr(action, ':');
  if (!split || split == action || !split[1] || strchr(split + 1, ':')) {
    return "failed";
  }
  char kind[8];
  size_t length = (size_t)(split - action);
  if (length >= sizeof kind) {
    return "failed";
  }
  memcpy(kind, action, length);
  kind[length] = '\0';
  if (audio_kind(kind) != 0) {
    return "failed";
  }
  return hash_audio(kind, split + 1);
}

static const char *copy_action(const char *action) {
  const char *first = strchr(action, ':');
  if (!first || first == action) {
    return "failed";
  }
  const char *second = strchr(first + 1, ':');
  if (!second || second == first + 1 || !second[1]) {
    return "failed";
  }
  char kind[8];
  size_t length = (size_t)(first - action);
  if (length >= sizeof kind) {
    return "failed";
  }
  memcpy(kind, action, length);
  kind[length] = '\0';
  if (audio_kind(kind) != 0) {
    return "failed";
  }
  size_t name_length = (size_t)(second - first) - 1;
  char name[64];
  if (name_length >= sizeof name) {
    return "failed";
  }
  memcpy(name, first + 1, name_length);
  name[name_length] = '\0';
  return copy_audio(kind, name, second + 1);
}

static ZxValue request(ZxRuntime *runtime, void *data, ZxValue input) {
  LegacySnapshot *state = data;
  size_t size = 0;
  char *action = zx_to_utf8_bytes(runtime, input, &size);
  if (!action) {
    return zx_void();
  }
  if (size == strlen(action) && size > 6 && memcmp(action, "photo:", 6) == 0) {
    const char *result = load_photo(state, action + 6);
    free(action);
    return zx_utf8(runtime, result);
  }
  if (size == strlen(action) && size > 7 && memcmp(action, "chunks:", 7) == 0) {
    ZxValue result = photo_chunks(runtime, state, action + 7);
    free(action);
    return result;
  }
  if (size == 11 && memcmp(action, "clear-photo", 11) == 0) {
    free(action);
    clear_photo(state);
    return zx_void();
  }
  if (size > 6 && memcmp(action, "audio:", 6) == 0) {
    const char *result = audio_action(action + 6);
    free(action);
    return zx_utf8(runtime, result);
  }
  if (size > 11 && memcmp(action, "audio-hash:", 11) == 0) {
    const char *result = hash_action(action + 11);
    free(action);
    return zx_utf8(runtime, result);
  }
  if (size > 11 && memcmp(action, "copy-audio:", 11) == 0) {
    const char *result = copy_action(action + 11);
    free(action);
    return zx_utf8(runtime, result);
  }
  int release = size == 7 && memcmp(action, "release", 7) == 0;
  int snapshot = size == 8 && memcmp(action, "snapshot", 8) == 0;
  free(action);
  if (release) {
    clear_snapshot(state);
    return zx_utf8(runtime, "");
  }
  if (!snapshot) {
    return zx_void();
  }
  if (state->directory < 0) {
    char home_root[PATH_MAX];
    const char *root = data_root(home_root);
    int result = root ? stage(state, root) : -1;
    if (result != 1) {
      return zx_utf8(runtime, result == 0 ? "missing" : "failed");
    }
  }
  return zx_utf8(runtime, state->root);
}

void zx_breeze_legacy_prepare(ZxRuntime *runtime, void *platform) {
  (void)platform;
  LegacySnapshot *state = calloc(1, sizeof *state);
  if (state) {
    state->directory = -1;
    zx_register_service(runtime, "breeze-legacy", request, state, dispose);
  }
}
