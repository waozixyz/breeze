/* Clearing the data of this device, with made-up folders. Run
 * tests/check-clear-data.sh. */
#include "erase.h"
#include "old_keys.h"

#include <assert.h>
#include <fcntl.h>
#include <sqlite3.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/file.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <unistd.h>

static const char *root;

static char *at(const char *name) {
  static char path[512];
  snprintf(path, sizeof path, "%s/%s", root, name);
  return path;
}

static void folder(const char *name) {
  assert(mkdir(at(name), 0700) == 0);
}

static void file(const char *name) {
  FILE *out = fopen(at(name), "w");
  assert(out && fputs("made up", out) >= 0 && fclose(out) == 0);
}

static int there(const char *name) {
  return access(at(name), F_OK) == 0;
}

static void unchanged(const char *name) {
  char text[16] = {0};
  FILE *in = fopen(at(name), "r");
  assert(in && fread(text, 1, sizeof text, in) == 7 && !strcmp(text, "made up"));
  assert(fclose(in) == 0);
}

static void old_database(const char *name, const char *id, const char *key) {
  sqlite3 *db;
  char sql[1024];
  assert(sqlite3_open(at(name), &db) == SQLITE_OK);
  snprintf(sql, sizeof sql,
           "CREATE TABLE settings(user_id TEXT,key TEXT,value TEXT,updated_at "
           "INTEGER);"
           "CREATE TABLE sessions(id TEXT,note TEXT);"
           "INSERT INTO sessions VALUES('s','a private note');"
           "INSERT INTO settings VALUES('u','sync_public_id','%s',1),"
           "('u','sync_private_key','%s',1),('u','theme','2',1)",
           id, key);
  assert(sqlite3_exec(db, sql, NULL, NULL, NULL) == SQLITE_OK);
  assert(sqlite3_close(db) == SQLITE_OK);
}

static void old_keys_are(const char *expected) {
  char *found = breeze_old_keys(root);
  assert(found && strcmp(found, expected) == 0);
  free(found);
}

static void fill(void) {
  folder("ziran/breeze");
  folder("ziran/breeze-lists");
  folder("ziran/habits");
  folder("ziran/habits/deep");
  file("ziran/habits/deep/record");
  folder("ziran/practice-music");
  folder("ziran/libraries/practice-sounds");
  file("ziran/libraries/practice-sounds/cue.wav");
  folder("ziran/libraries/practice-music");
  file("ziran/libraries/practice-music/track.wav");
  folder("ziran/libraries/diary-1");
  file("ziran/libraries/diary-1/photo");
}

static void others_stay(void) {
  unchanged("ziran/entity/account.key");
  assert(there("ziran/shovey/save"));
  assert(there("ziran/libraries/photos/picture") && there("outside/file"));
  assert(there("ziran/breezes") && there("lotus/file"));
}

/* Hold the same directory lock as storage/posix.c across a pending rename. */
static void second_writer(void) {
  int ready[2], resume[2], status;
  char byte;
  folder("ziran/habits");
  file("ziran/habits/record");
  assert(pipe(ready) == 0 && pipe(resume) == 0);
  pid_t child = fork();
  assert(child >= 0);
  if (!child) {
    close(ready[0]);
    close(resume[1]);
    int dir = open(at("ziran/habits"), O_RDONLY | O_DIRECTORY);
    assert(dir >= 0 && flock(dir, LOCK_EX) == 0);
    file("ziran/habits/pending");
    assert(write(ready[1], "!", 1) == 1 && read(resume[0], &byte, 1) == 1);
    assert(renameat(dir, "pending", dir, "saved") == 0);
    close(dir);
    _exit(0);
  }
  close(ready[1]);
  close(resume[0]);
  assert(read(ready[0], &byte, 1) == 1);
  assert(breeze_erase_request(1) && breeze_erase_requested() == -1);
  unchanged("ziran/habits/record");
  assert(write(resume[1], "!", 1) == 1);
  close(ready[0]);
  close(resume[1]);
  assert(waitpid(child, &status, 0) == child && WIFEXITED(status) &&
         !WEXITSTATUS(status));
  assert(breeze_erase_requested() == 0);
  unchanged("ziran/habits/saved");
  assert(breeze_erase_request(1) && breeze_erase_requested() == 1);
  assert(!there("ziran/habits"));
}

int main(int argc, char **argv) {
  assert(argc == 2);
  root = argv[1];
  assert(mkdir(root, 0700) == 0 && setenv("XDG_DATA_HOME", root, 1) == 0);
  assert(!breeze_erase_request(0));
  folder("ziran");
  folder("ziran/libraries");
  folder("ziran/entity");
  file("ziran/entity/account.key");
  folder("ziran/shovey");
  file("ziran/shovey/save");
  folder("ziran/breezes");
  folder("ziran/libraries/photos");
  file("ziran/libraries/photos/picture");
  folder("lotus");
  file("lotus/file");
  folder("outside");
  file("outside/file");
  fill();
  char target[512];
  snprintf(target, sizeof target, "%s", at("outside"));
  assert(symlink(target, at("ziran/lumi")) == 0);

  /* Nothing happens without a note, or when it was taken back. */
  assert(breeze_erase_requested() == 0);
  assert(breeze_erase_request(0));
  breeze_erase_cancel();
  assert(breeze_erase_requested() == 0 && there("ziran/habits/deep/record"));

  /* If the directory becomes read-only, a failed request must not run later. */
  assert(breeze_erase_request(0));
  assert(chmod(at("ziran"), 0500) == 0);
  assert(breeze_erase_requested() == -1);
  assert(chmod(at("ziran"), 0700) == 0);
  file("ziran/habits/new");
  assert(breeze_erase_requested() == -1);
  unchanged("ziran/habits/new");
  assert(breeze_erase_requested() == 0);

  /* An old version without a key goes as a whole. */
  folder("inbe");
  file("inbe/diary.txt");
  old_database("inbe/inbe.db", "", "");
  old_keys_are("");
  assert(breeze_erase_request(0) && breeze_erase_requested() == 1);
  assert(!there("ziran/breeze") && !there("ziran/breeze-lists"));
  assert(!there("ziran/habits") && !there("ziran/practice-music"));
  assert(!there("ziran/libraries/practice-sounds") && !there("ziran/libraries/practice-music"));
  assert(!there("ziran/libraries/diary-1") && !there("ziran/lumi") && !there("inbe"));
  assert(there("ziran/.breeze-cleared"));
  others_stay();
  assert(breeze_erase_requested() == 0);

  /* A key that nothing else holds stays, without the records beside it. */
  fill();
  folder("inbe");
  file("inbe/diary.txt");
  old_database("inbe/inbe.db", "abc", "secret");
  old_keys_are("abc\n");
  assert(breeze_erase_request(1) && breeze_erase_requested() == 1);
  assert(!there("ziran/habits") && !there("inbe/inbe.db") && !there("inbe/diary.txt"));
  assert(there("inbe/account-key.db"));
  old_keys_are("abc\n");
  sqlite3 *db;
  sqlite3_stmt *rows;
  assert(sqlite3_open_v2(at("inbe/account-key.db"), &db, SQLITE_OPEN_READONLY, NULL) ==
         SQLITE_OK);
  assert(sqlite3_prepare_v2(
             db,
             "SELECT value FROM settings WHERE key='sync_private_key' "
             "AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE name='sessions') "
             "AND NOT EXISTS(SELECT 1 FROM settings WHERE key='theme')",
             -1, &rows, NULL) == SQLITE_OK);
  assert(sqlite3_step(rows) == SQLITE_ROW &&
         !strcmp((const char *)sqlite3_column_text(rows, 0), "secret"));
  assert(sqlite3_finalize(rows) == SQLITE_OK && sqlite3_close(db) == SQLITE_OK);
  /* Neither a linked nor a malformed request can discard keys. */
  snprintf(target, sizeof target, "%s", at("ziran/entity/account.key"));
  assert(link(target, at("ziran/.breeze-clear")) == 0);
  assert(!breeze_erase_request(0) && breeze_erase_requested() == -1);
  others_stay();
  file("ziran/.breeze-clear");
  assert(breeze_erase_requested() == -1 && breeze_erase_requested() == 0);
  old_keys_are("abc\n");
  assert(breeze_erase_request(1) && !breeze_erase_request(0));
  assert(breeze_erase_requested() == 1);
  old_keys_are("abc\n");
  second_writer();
  folder("ziran/diary");
  file("ziran/diary/locked");
  assert(chmod(at("ziran/diary"), 0500) == 0);
  assert(breeze_erase_request(1) && breeze_erase_requested() == -1);
  unchanged("ziran/diary/locked");
  assert(chmod(at("ziran/diary"), 0700) == 0);
  file("ziran/diary/new");
  assert(breeze_erase_requested() == 0);
  unchanged("ziran/diary/new");
  assert(breeze_erase_request(1) && breeze_erase_requested() == 1);
  assert(!there("ziran/diary"));
  old_keys_are("abc\n");
  others_stay();

  /* An older key archive can already have the same local user id. A skipped
     INSERT must not cost the only copy of the second account. */
  old_database("inbe/inbe.db", "other", "other-secret");
  assert(breeze_erase_request(1) && breeze_erase_requested() == -1);
  old_keys_are("other\nabc\n");
  assert(unlink(at("inbe/inbe.db")) == 0);

  /* A database that cannot be read may hold a key, so it stays. */
  file("inbe/breathing.db");
  old_keys_are("?\nabc\n");
  assert(breeze_erase_request(1) && breeze_erase_requested() == -1);
  assert(there("inbe/breathing.db") && breeze_erase_requested() == 0);

  others_stay();
  puts("clear-data: ok");
}
