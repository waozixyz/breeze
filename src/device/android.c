/* What Breeze asks of Android. BreezeDevice.java answers what is not about files. */
#include "device.h"
#include "android.h"

#include <stdlib.h>
#include <string.h>

static ZxValue request(ZxRuntime *runtime, void *state, ZxValue input) {
  BreezeDevice *device = state;
  if (breeze_is(runtime, input, "cleared")) {
    return zx_utf8(runtime, breeze_cleared(device));
  }
  if (breeze_is(runtime, input, "old-keys")) {
    return breeze_old_key_list(runtime);
  }
  int keep = breeze_is(runtime, input, "clear-keep-keys");
  if (!keep && !breeze_is(runtime, input, "clear")) {
    return zx_java_call(runtime, device->platform, input);
  }
  if (breeze_erase_request(keep)) {
    /* Ends the process. An answer means that Android did not start it again. */
    zx_java_call(runtime, device->platform, zx_utf8(runtime, "restart"));
    breeze_erase_cancel();
  }
  return zx_utf8(runtime, "failed");
}

static void dispose(void *state) {
  BreezeDevice *device = state;
  zx_java_dispose(device->platform);
  free(device);
}

void zx_breeze_device_prepare(ZxRuntime *runtime, void *platform) {
  BreezeDevice *device = calloc(1, sizeof *device);
  if (device) {
    device->erased = breeze_erase_requested();
    device->platform = zx_java_window_service(platform, "xyz/waozi/inbe/BreezeDevice");
    zx_register_service(runtime, "breeze-device", request, device, dispose);
  }
}
