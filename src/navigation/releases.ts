// The Android provider is absent on desktop and web. Never infer the store
// from billing metadata or send a Play install to another marketplace.
export function werkzeugURL(source: string | undefined): string {
  if (source === "org.fdroid.fdroid" || source === "org.fdroid.basic") {
    return "https://f-droid.org/packages/xyz.waozi.pass/";
  }
  if (source === undefined || source === "sideload" ||
      source === "com.android.packageinstaller" ||
      source === "com.google.android.packageinstaller" ||
      source === "com.android.shell") {
    return "https://werk.waozi.xyz/";
  }
  // com.android.vending and unrecognized installers have no verified listing.
  return "";
}
