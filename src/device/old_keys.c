#include "old_keys.h"

#include <limits.h>
#include <sqlite3.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

static const char *const names[] = {"inbe.db", "breathing.db", BREEZE_KEPT_KEYS};

enum { databases = sizeof names / sizeof *names };

/* 0 when there is no such database, -1 when it is not a file of its own. */
static int find(char path[PATH_MAX], const char *folder, const char *name) {
  int length = snprintf(path, PATH_MAX, "%s/%s", folder, name);
  struct stat file;
  if (length < 0 || length >= PATH_MAX) {
    return -1;
  }
  if (lstat(path, &file) != 0) {
    return 0;
  }
  return S_ISREG(file.st_mode) ? 1 : -1;
}

static void add(char **list, const char *line) {
  size_t size = *list ? strlen(*list) : 0;
  char *longer = realloc(*list, size + strlen(line) + 2);
  if (longer) {
    sprintf(longer + size, "%s\n", line);
    *list = longer;
  }
}

static int read_keys(const char *path, char **list) {
  sqlite3 *db = NULL;
  sqlite3_stmt *rows = NULL;
  int done = 0;
  if (sqlite3_open_v2(path, &db, SQLITE_OPEN_READWRITE, NULL) == SQLITE_OK &&
      sqlite3_prepare_v2(db,
                         "SELECT coalesce((SELECT value FROM settings AS id WHERE "
                         "id.user_id=key.user_id AND id.key='sync_public_id'),'?') "
                         "FROM settings AS key WHERE key='sync_private_key' AND "
                         "value<>''",
                         -1, &rows, NULL) == SQLITE_OK) {
    int step;
    while ((step = sqlite3_step(rows)) == SQLITE_ROW) {
      const char *id = (const char *)sqlite3_column_text(rows, 0);
      add(list, id && id[0] ? id : "?");
    }
    done = step == SQLITE_DONE;
  }
  sqlite3_finalize(rows);
  sqlite3_close(db);
  return done;
}

char *breeze_old_keys(const char *data) {
  static const char *const folders[] = {"inbe", "breathing"};
  char *list = calloc(1, 1);
  for (size_t i = 0; i < sizeof folders / sizeof *folders; i++) {
    char folder[PATH_MAX];
    if (snprintf(folder, sizeof folder, "%s/%s", data, folders[i]) >= PATH_MAX) {
      continue;
    }
    for (int j = 0; j < databases; j++) {
      char path[PATH_MAX];
      int found = find(path, folder, names[j]);
      if (found < 0 || (found && !read_keys(path, &list))) {
        add(&list, "?");
      }
    }
  }
  return list;
}

int breeze_keep_old_keys(const char *folder) {
  char kept[PATH_MAX];
  sqlite3 *db = NULL;
  if (find(kept, folder, BREEZE_KEPT_KEYS) < 0) {
    return 0;
  }
  int done =
      sqlite3_open_v2(kept, &db, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE, NULL) ==
          SQLITE_OK &&
      sqlite3_exec(db,
                   "CREATE TABLE IF NOT EXISTS settings(user_id TEXT NOT NULL,key TEXT "
                   "NOT NULL,value TEXT NOT NULL,PRIMARY KEY(user_id,key))",
                   NULL, NULL, NULL) == SQLITE_OK;
  for (int i = 0; done && i < databases - 1; i++) {
    char path[PATH_MAX];
    int found = find(path, folder, names[i]);
    if (!found) {
      continue;
    }
    sqlite3_stmt *attach = NULL;
    done = found > 0 &&
           sqlite3_prepare_v2(db, "ATTACH ? AS old", -1, &attach, NULL) == SQLITE_OK &&
           sqlite3_bind_text(attach, 1, path, -1, SQLITE_TRANSIENT) == SQLITE_OK &&
           sqlite3_step(attach) == SQLITE_DONE;
    sqlite3_finalize(attach);
    done = done && sqlite3_exec(db,
                                "INSERT OR IGNORE INTO main.settings SELECT "
                                "user_id,key,value FROM old.settings WHERE key GLOB "
                                "'sync_*';DETACH old",
                                NULL, NULL, NULL) == SQLITE_OK;
  }
  return sqlite3_close(db) == SQLITE_OK && done;
}
