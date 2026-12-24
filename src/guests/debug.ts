import { assetText } from "ziran/assets/assets";
import { env } from "ziran/process/command";

// Downloaded guest apps are developer tools, not a normal Breeze app.
// Only the Moto verification build can opt in to the Android marker.
export function guestsDebugEnabled(): boolean {
  try {
    if (env("ANDROID_ROOT") !== null) {
      return assetText("guest-debug.txt") === "1";
    }
    return env("BREEZE_GUEST_DEBUG") === "1" || env("BREEZE_GUEST_AUTOPEN") === "1";
  } catch {
    return false;
  }
}
