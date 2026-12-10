#include <ctype.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <sqlite3.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>

typedef struct {
  sqlite3_stmt *session;
  sqlite3_stmt *round;
  sqlite3_stmt *saved_rounds;
  sqlite3_stmt *setting;
  int found;
  int partial;
  int failed;
} TextImport;

// These formats predate accounts. Give the data a stable device-only scope.
static const char schema[] =
    "CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);"
    "CREATE TABLE users(id TEXT PRIMARY KEY,created_at INTEGER,kind TEXT);"
    "INSERT INTO users VALUES('legacy-file-user',1,'local');"
    "CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,user_id TEXT);"
    "CREATE TABLE sessions(id TEXT PRIMARY KEY,user_id TEXT,started_at INTEGER,"
    "local_date INTEGER,source TEXT,rounds_hash INTEGER);"
    "CREATE TABLE session_rounds(session_id TEXT,round_index INTEGER,seconds INTEGER,"
    "PRIMARY KEY(session_id,round_index));";

static int open_owned(int parent, const char *name, int directory) {
  int flags = directory ? O_DIRECTORY : O_NONBLOCK;
  int file = openat(parent, name, O_RDONLY | O_CLOEXEC | O_NOFOLLOW | flags);
  if (file >= 0) {
    struct stat data;
    if (fstat(file, &data) != 0 || data.st_uid != geteuid() ||
        (directory ? !S_ISDIR(data.st_mode) : !S_ISREG(data.st_mode))) {
      close(file);
      errno = EINVAL;
      return -1;
    }
  }
  return file;
}

static int read_text(int parent, const char *name, char *buffer, size_t size) {
  int file = open_owned(parent, name, 0);
  if (file < 0) {
    return errno == ENOENT ? 0 : -1;
  }
  size_t length = 0;
  while (length < size) {
    ssize_t count = read(file, buffer + length, size - length);
    if (count < 0 && errno == EINTR) {
      continue;
    }
    if (count < 0) {
      length = size;
      break;
    }
    if (count == 0) {
      break;
    }
    length += (size_t)count;
  }
  close(file);
  if (length >= size || memchr(buffer, 0, length) != NULL) {
    return -1;
  }
  buffer[length] = '\0';
  return 1;
}

static int number(const char *text, size_t digits) {
  int value = 0;
  for (size_t index = 0; index < digits; index++) {
    unsigned digit = (unsigned char)text[index] - (unsigned)'0';
    if (digit > 9) {
      return -1;
    }
    value = value * 10 + (int)digit;
  }
  return value;
}

static int read_rounds(char *text, int rounds[12]) {
  int count = 0;
  while (*text) {
    if (isspace((unsigned char)*text)) {
      text++;
      continue;
    }
    if (*text < '0' || *text > '9') {
      return 0;
    }
    char *end;
    errno = 0;
    long seconds = strtol(text, &end, 10);
    if (errno != 0 || seconds > INT_MAX || (*end && !isspace((unsigned char)*end))) {
      return 0;
    }
    if (seconds > 0) {
      if (count == 12) {
        return 0;
      }
      rounds[count++] = (int)seconds;
    }
    text = end;
  }
  return count;
}

static int reset_step(sqlite3_stmt *statement) {
  int result = sqlite3_step(statement);
  sqlite3_reset(statement);
  return result;
}

static void save_session(TextImport *state, int parent, const char *name, int date,
                         const char *clock) {
  int hour = number(clock, 2), minute = number(clock + 2, 2);
  int second = number(clock + 4, 2);
  struct tm wall = {.tm_year = date / 10000 - 1900,
                    .tm_mon = date / 100 % 100 - 1,
                    .tm_mday = date % 100,
                    .tm_hour = hour,
                    .tm_min = minute,
                    .tm_sec = second};
  // The files store wall time without a zone. Encode it consistently so a
  // device timezone change cannot duplicate an interrupted migration.
  int64_t at = timegm(&wall);
  int day = (wall.tm_year + 1900) * 10000 + (wall.tm_mon + 1) * 100 + wall.tm_mday;
  char text[256];
  if (at <= 0 || date != day || hour < 0 || hour > 23 || minute < 0 || minute > 59 ||
      second < 0 || second > 59 || read_text(parent, name, text, sizeof text) != 1) {
    state->partial = 1;
    return;
  }
  int rounds[12];
  int count = read_rounds(text, rounds);
  if (count == 0) {
    state->partial = 1;
    return;
  }
  uint32_t hash = UINT32_C(2166136261);
  for (int index = 0; index < count; index++) {
    hash = (hash ^ ((uint32_t)rounds[index] & 255)) * UINT32_C(16777619);
    hash = (hash ^ (((uint32_t)rounds[index] >> 8) & 255)) * UINT32_C(16777619);
  }
  char id[48];
  snprintf(id, sizeof id, "s-%lld-%08x", (long long)at, (unsigned)hash);
  sqlite3_bind_text(state->session, 1, id, -1, SQLITE_TRANSIENT);
  sqlite3_bind_int64(state->session, 2, at);
  sqlite3_bind_int(state->session, 3, date);
  sqlite3_bind_int64(state->session, 4, hash);
  if (reset_step(state->session) != SQLITE_DONE) {
    state->failed = 1;
    return;
  }
  state->found = 1;
  if (sqlite3_changes(sqlite3_db_handle(state->session)) == 0) {
    sqlite3_bind_text(state->saved_rounds, 1, id, -1, SQLITE_TRANSIENT);
    int index = 0;
    int result;
    while ((result = sqlite3_step(state->saved_rounds)) == SQLITE_ROW) {
      if (index >= count ||
          sqlite3_column_int(state->saved_rounds, 0) != rounds[index]) {
        state->partial = 1;
      }
      index++;
    }
    state->failed |= result != SQLITE_DONE;
    state->partial |= index != count;
    sqlite3_reset(state->saved_rounds);
    return;
  }
  for (int index = 0; index < count; index++) {
    sqlite3_bind_text(state->round, 1, id, -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(state->round, 2, index);
    sqlite3_bind_int(state->round, 3, rounds[index]);
    state->failed |= reset_step(state->round) != SQLITE_DONE;
  }
}

static void scan_dates(TextImport *state, int parent, int depth, int date) {
  int scan = openat(parent, ".", O_RDONLY | O_DIRECTORY | O_CLOEXEC);
  DIR *entries = scan >= 0 ? fdopendir(scan) : NULL;
  if (entries == NULL) {
    if (scan >= 0) {
      close(scan);
    }
    state->partial = 1;
    return;
  }
  while (!state->failed) {
    errno = 0;
    struct dirent *entry = readdir(entries);
    if (entry == NULL) {
      state->partial |= errno != 0;
      break;
    }
    const char *name = entry->d_name;
    if (depth == 3) {
      const char *clock = strncmp(name, "inbe-", 5) == 0         ? name + 5
                          : strncmp(name, "breathing-", 10) == 0 ? name + 10
                                                                 : NULL;
      if (clock != NULL && (strlen(clock) == 6 ||
                            (strlen(clock) == 10 && strcmp(clock + 6, ".txt") == 0))) {
        save_session(state, parent, name, date, clock);
      }
      continue;
    }
    size_t digits = depth == 0 ? 4 : 2;
    if (strlen(name) != digits) {
      continue;
    }
    int part = number(name, digits);
    if (part < 1 || (depth == 0 && part < 1970)) {
      continue;
    }
    int child = open_owned(parent, name, 1);
    if (child < 0) {
      state->partial = 1;
      continue;
    }
    scan_dates(state, child, depth + 1, date * 100 + part);
    close(child);
  }
  closedir(entries);
}

static void read_settings(TextImport *state, int parent) {
  char text[8192];
  int exists = read_text(parent, "settings.ini", text, sizeof text);
  if (exists < 1) {
    state->partial |= exists < 0;
    return;
  }
  char *cursor = NULL;
  for (char *line = strtok_r(text, "\n\r", &cursor); line;
       line = strtok_r(NULL, "\n\r", &cursor)) {
    char *value = line + strcspn(line, " \t");
    if (*value == '\0' || line[0] == '#') {
      continue;
    }
    *value++ = '\0';
    value += strspn(value, " \t");
    if (strlen(line) > 48 ||
        strspn(line, "abcdefghijklmnopqrstuvwxyz_0123456789") != strlen(line) ||
        strlen(value) > 64) {
      state->partial = 1;
      continue;
    }
    sqlite3_bind_text(state->setting, 1, line, -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(state->setting, 2, value, -1, SQLITE_TRANSIENT);
    state->failed |= reset_step(state->setting) != SQLITE_DONE;
    state->found = 1;
  }
}

static void scan_text(TextImport *state, int root) {
  read_settings(state, root);
  const char *directories[] = {"data", "lotus", "inbe", "breathing"};
  for (size_t index = 0; index < sizeof directories / sizeof *directories; index++) {
    int folder = open_owned(root, directories[index], 1);
    if (folder < 0) {
      state->partial |= errno != ENOENT;
      continue;
    }
    scan_dates(state, folder, 0, 0);
    if (index == 1) {
      int apps = open_owned(folder, "apps", 1);
      if (apps >= 0) {
        int inbe = open_owned(apps, "inbe", 1);
        if (inbe >= 0) {
          read_settings(state, inbe);
          close(inbe);
        }
        close(apps);
      }
    } else if (index > 1) {
      read_settings(state, folder);
    }
    close(folder);
  }
}

int zx_breeze_copy_legacy_text(int root, const char *destination) {
  sqlite3 *db = NULL;
  TextImport state = {0};
  int result = -1;
  if (sqlite3_open_v2(destination, &db, SQLITE_OPEN_READWRITE, NULL) == SQLITE_OK &&
      sqlite3_exec(db, "BEGIN", NULL, NULL, NULL) == SQLITE_OK &&
      sqlite3_exec(db, schema, NULL, NULL, NULL) == SQLITE_OK &&
      sqlite3_prepare_v2(db,
                         "INSERT OR IGNORE INTO sessions VALUES(?1,'legacy-file-user',"
                         "?2,?3,'legacy-file-import',?4)",
                         -1, &state.session, NULL) == SQLITE_OK &&
      sqlite3_prepare_v2(db, "INSERT INTO session_rounds VALUES(?1,?2,?3)", -1,
                         &state.round, NULL) == SQLITE_OK &&
      sqlite3_prepare_v2(db,
                         "SELECT seconds FROM session_rounds WHERE session_id=? "
                         "ORDER BY round_index",
                         -1, &state.saved_rounds, NULL) == SQLITE_OK &&
      sqlite3_prepare_v2(
          db, "INSERT OR REPLACE INTO settings VALUES(?1,?2,'legacy-file-user')", -1,
          &state.setting, NULL) == SQLITE_OK) {
    scan_text(&state, root);
    if (!state.failed && !state.found && !state.partial) {
      result = 0;
    } else if (!state.failed && state.found &&
               (!state.partial ||
                sqlite3_exec(
                    db, "INSERT INTO meta VALUES('breeze_legacy_text_partial','1')",
                    NULL, NULL, NULL) == SQLITE_OK) &&
               sqlite3_exec(db, "COMMIT", NULL, NULL, NULL) == SQLITE_OK) {
      result = 1;
    }
  }
  sqlite3_finalize(state.session);
  sqlite3_finalize(state.round);
  sqlite3_finalize(state.saved_rounds);
  sqlite3_finalize(state.setting);
  return sqlite3_close(db) == SQLITE_OK ? result : -1;
}
