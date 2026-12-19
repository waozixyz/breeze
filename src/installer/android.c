#include "android.h"

static ZxValue request_installer(ZxRuntime *runtime, void *provider, ZxValue request) {
  return zx_java_call(runtime, provider, request);
}

void zx_breeze_installer_prepare(ZxRuntime *runtime, void *platform) {
  zx_register_service(runtime, "breeze-installer", request_installer,
                      zx_java_service(platform, "xyz/waozi/inbe/BreezeInstaller"),
                      zx_java_dispose);
}
