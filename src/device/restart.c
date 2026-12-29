/* Breeze starts itself again after clearing its data on a Linux desktop. */
#define _GNU_SOURCE
#include "restart.h"

#include <fcntl.h>
#include <linux/close_range.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/syscall.h>
#include <unistd.h>

/* The arguments of this process, one after the other, each with its NUL. */
static char *command_line(size_t *size) {
  FILE *file = fopen("/proc/self/cmdline", "rbe");
  char *text = NULL;
  size_t capacity = 0;
  ssize_t count;
  *size = 0;
  while (file) {
    if (capacity - *size < 4096) {
      char *grown = realloc(text, capacity + 8192);
      if (!grown) {
        break;
      }
      text = grown;
      capacity += 8192;
    }
    count = (ssize_t)fread(text + *size, 1, 4096, file);
    if (count <= 0) {
      break;
    }
    *size += (size_t)count;
  }
  if (file) {
    fclose(file);
  }
  return text;
}

/* A launcher may hand over a file as the descriptor in /proc/self/fd/N. The next
 * program opens it by the same name. */
static void keep_named_descriptors(char *const *arguments) {
  for (; *arguments; arguments++) {
    int descriptor, end = 0;
    if (sscanf(*arguments, "/proc/self/fd/%d%n", &descriptor, &end) == 1 &&
        !(*arguments)[end]) {
      fcntl(descriptor, F_SETFD, 0);
    }
  }
}

void breeze_restart(void) {
  size_t size;
  char *text = command_line(&size);
  size_t count = 0;
  for (size_t at = 0; text && at < size; at++) {
    count += text[at] == '\0';
  }
  char **arguments = count ? calloc(count + 1, sizeof *arguments) : NULL;
  if (arguments) {
    char *next = text;
    for (size_t i = 0; i < count; i++) {
      arguments[i] = next;
      next += strlen(next) + 1;
    }
    syscall(SYS_close_range, 3U, ~0U, CLOSE_RANGE_CLOEXEC);
    keep_named_descriptors(arguments);
    sigset_t none;
    sigemptyset(&none);
    pthread_sigmask(SIG_SETMASK, &none, NULL);
    execv("/proc/self/exe", arguments);
  }
  free(arguments);
  free(text);
}
