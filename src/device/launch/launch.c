/* The launchers of the old release reach Breeze as intents; LaunchControls.java
   consumes them and answers the icon choice. */
#include "android.h"

static ZxValue forward(ZxRuntime *runtime, void *state, ZxValue input) {
  return zx_java_call(runtime, state, input);
}

static void dispose(void *state) {
  zx_java_dispose(state);
}

void zx_breeze_launch_prepare(ZxRuntime *runtime, void *platform) {
  ZxJavaService *java =
      zx_java_window_service(platform, "xyz/waozi/inbe/LaunchControls");
  if (java) {
    zx_register_service(runtime, "breeze-launch", forward, java, dispose);
  }
}
