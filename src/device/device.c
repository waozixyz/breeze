/* What Breeze asks of a Linux desktop. */
#define _GNU_SOURCE
#include "device.h"
#include "display.h"
#include "restart.h"

#include <gdk-pixbuf/gdk-pixbuf.h>
#include <stdlib.h>
#include <string.h>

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
      breeze_restart();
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
