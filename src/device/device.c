/* What Breeze asks of a Linux desktop. */
#define _GNU_SOURCE
#include "device.h"
#include "display.h"

#include <fcntl.h>
#include <gdk-pixbuf/gdk-pixbuf.h>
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

/* Starts the same program again in this process. Returns only when that fails. */
static void restart(void) {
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
    sigset_t none;
    sigemptyset(&none);
    pthread_sigmask(SIG_SETMASK, &none, NULL);
    execv("/proc/self/exe", arguments);
  }
  free(arguments);
  free(text);
}

static ZxValue request(ZxRuntime *runtime, void *state, ZxValue input) {
  BreezeDevice *device = state;
  if (breeze_is(runtime, input, "platform")) {
    return zx_utf8(runtime, "desktop");
  }
  if (breeze_is(runtime, input, "fullscreen?") ||
      breeze_is(runtime, input, "fullscreen-on") ||
      breeze_is(runtime, input, "fullscreen-off")) {
    char *name = zx_to_utf8_bytes(runtime, input, NULL);
    const char *answer = name ? breeze_display_fullscreen(name) : "";
    free(name);
    return zx_utf8(runtime, answer);
  }
  if (breeze_is(runtime, input, "cleared")) {
    return zx_utf8(runtime, breeze_cleared(device));
  }
  if (breeze_is(runtime, input, "old-keys")) {
    return breeze_old_key_list(runtime);
  }
  /* The separate Habits, Practice, Diary and Lumi keep their data in the same folders.
   */
  if (breeze_is(runtime, input, "shared-data")) {
    return zx_utf8(runtime, "yes");
  }
  int keep = breeze_is(runtime, input, "clear-keep-keys");
  if (breeze_is(runtime, input, "clear") || keep) {
    if (breeze_erase_request(keep)) {
      restart();
      breeze_erase_cancel();
    }
    return zx_utf8(runtime, "failed");
  }
  return zx_void();
}

void zx_breeze_device_prepare(ZxRuntime *runtime, void *platform) {
  (void)platform;
  const char *loaders = getenv("BREEZE_PHOTO_LOADERS");
  if (loaders && *loaders) {
    gdk_pixbuf_init_modules(loaders, NULL);
  }
  BreezeDevice *device = calloc(1, sizeof *device);
  if (device) {
    device->erased = breeze_erase_requested();
    zx_register_service(runtime, "breeze-device", request, device, free);
  }
}
