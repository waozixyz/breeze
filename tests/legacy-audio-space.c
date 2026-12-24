/* Exercise the shared Linux/Android copier with a partial write, ENOSPC and
   a zero-byte write. No disk is filled. */
#include <assert.h>
#include <sys/wait.h>
#include "../android/legacy.c"

static int failure, writes, full;
ssize_t __real_write(int, const void *, size_t);
ssize_t __wrap_write(int fd, const void *data, size_t size) {
  if (!failure) return __real_write(fd, data, size);
  if (++writes == 1) return __real_write(fd, data, 1);
  assert(writes == 2);
  if (failure == 2) return 0;
  if (failure == 3) _exit(77);
  // Android's shell cannot open /dev/full. Inject exactly its write error.
  if (full < 0) {
    errno = ENOSPC;
    return -1;
  }
  ssize_t result = __real_write(full, data, size);
  assert(result == -1 && errno == ENOSPC);
  return result;
}

int main(int argc, char **argv) {
  assert(argc == 2 && argv[1][0] == '/');
  assert(setenv("XDG_DATA_HOME", argv[1], 1) == 0 && chdir(argv[1]) == 0);
  assert(mkdir("inbe", 0700) == 0 && mkdir("inbe/audio", 0700) == 0);
  assert(mkdir("inbe/audio/music", 0700) == 0);
  assert(mkdir("ziran", 0700) == 0 && mkdir("ziran/libraries", 0700) == 0);
  assert(mkdir("ziran/libraries/practice-music", 0700) == 0);
  assert(close(creat("inbe/inbe.db", 0600)) == 0);
  int source = creat("inbe/audio/music/custom-01.wav", 0600);
  assert(write(source, "fixture", 7) == 7 && close(source) == 0);
  full = open("/dev/full", O_WRONLY);
#ifndef __ANDROID__
  assert(full >= 0);
#endif
  puts(full < 0 ? "Injected ENOSPC" : "Kernel ENOSPC via /dev/full");
  char target[PATH_MAX];
  assert(snprintf(target, sizeof target, "%s/ziran/libraries/practice-music/track",
                  argv[1]) < (int)sizeof target);
  const char *original = hash_audio("music", "custom-01.wav");
  assert(strlen(original) == 64);
  for (failure = 1; failure <= 2; failure++) {
    writes = 0;
    assert(!strcmp(copy_audio("music", "custom-01.wav", target), "failed"));
    assert(writes == 2 && access(target, F_OK) == -1 && errno == ENOENT);
  }
  // Exit inside the actual copier, between two writes and before cleanup.
  pid_t child = fork();
  assert(child >= 0);
  if (!child) {
    writes = 0;
    failure = 3;
    copy_audio("music", "custom-01.wav", target);
    _exit(1);
  }
  int status;
  assert(waitpid(child, &status, 0) == child);
  assert(WIFEXITED(status) && WEXITSTATUS(status) == 77);
  struct stat partial;
  assert(stat(target, &partial) == 0 && partial.st_size == 1);
  // Unpublished files are discarded by Practice before the next attempt.
  assert(unlink(target) == 0);
  failure = 0;
  assert(!strcmp(copy_audio("music", "custom-01.wav", target), original));
  assert(!strcmp(copy_audio("music", "custom-01.wav", target), "failed"));
  if (full >= 0) assert(close(full) == 0);
  puts("PASS short write, ENOSPC, zero-byte write, interruption mid-copy, cleanup and retry");
}
