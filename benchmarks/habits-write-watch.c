// Run only in the disposable APK. Timestamps share ZX_INPUT's monotonic clock.
#define _GNU_SOURCE
#include <fcntl.h>
#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include <sys/file.h>
#include <sys/inotify.h>
#include <time.h>
#include <unistd.h>

static int64_t now_ns(void) {
  struct timespec t;
  if (clock_gettime(CLOCK_MONOTONIC, &t)) {
    return -1;
  }
  return (int64_t)t.tv_sec * 1000000000 + t.tv_nsec;
}

int main(int argc, char **argv) {
  if (argc != 3 || chdir(argv[1]) || strchr(argv[2], '/')) {
    return 1;
  }
  alarm(20);
  int dir = open(".", O_RDONLY | O_DIRECTORY);
  int fd = inotify_init1(IN_CLOEXEC);
  if (dir < 0 || fd < 0 || inotify_add_watch(fd, ".", IN_CREATE | IN_MOVED_TO) < 0) {
    perror("watch history");
    return 1;
  }
  size_t n = strlen(argv[2]);
  int64_t created = 0, lower = 0;
  puts("READY");
  fflush(stdout);
  for (;;) {
    union {
      struct inotify_event align;
      char data[4096];
    } buffer;
    ssize_t count = read(fd, buffer.data, sizeof(buffer.data));
    if (count <= 0) {
      return 1;
    }
    for (ssize_t i = 0; i < count;) {
      const struct inotify_event *ev = (const void *)(buffer.data + i);
      i += sizeof(*ev) + ev->len;
      if (ev->mask & (IN_Q_OVERFLOW | IN_IGNORED)) {
        return 1;
      }
      if ((ev->mask & IN_CREATE) && !strncmp(ev->name, argv[2], n) && ev->name[n] == '.') {
        created = now_ns();
        // If the temporary file still exists, this sample precedes rename.
        // Late observer scheduling can cost this lower bound, never invent it.
        lower = access(ev->name, F_OK) == 0 ? created : 0;
      }
      if ((ev->mask & IN_MOVED_TO) && !strcmp(ev->name, argv[2])) {
        int64_t renamed = now_ns();
        // The storage provider holds LOCK_EX from before the version check
        // until after fsync(directory). Confirm the barrier even on failure.
        if (flock(dir, LOCK_SH) || fsync(dir)) {
          perror("confirm history");
          return 1;
        }
        int64_t confirmed = now_ns();
        close(dir);
        printf("%" PRId64 " %" PRId64 " %" PRId64 " %" PRId64 "\n",
               lower, created, renamed, confirmed);
        return 0;
      }
    }
  }
}
