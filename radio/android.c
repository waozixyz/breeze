#include "android.h"

static ZxValue request_radio(ZxRuntime *runtime, void *player, ZxValue request) {
  return zx_java_call(runtime, player, request);
}

void zx_breeze_radio_prepare(ZxRuntime *runtime, void *platform) {
  zx_register_service(runtime, "breeze-radio", request_radio,
                      zx_java_service(platform, "xyz/waozi/inbe/BreezeRadio"),
                      zx_java_dispose);
}
