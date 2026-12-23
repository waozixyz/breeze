// Where More apps leads. The Android provider is absent on desktop and web.
// Never infer the store from billing metadata, and never send an install from
// Google Play or from an unknown store to another store or to a package file.
export type Route = "fdroid" | "direct" | "web";

// Google Play installs, and stores we don't know, see only apps that Google Play
// lists. Neither Shovey nor Werkzeug is there yet.
export function listed(source: string | undefined, edition: string): boolean {
  return edition !== "gplay" && (source === undefined || route(source) !== "web");
}

export function route(source: string | undefined): Route {
  if (source === "org.fdroid.fdroid" || source === "org.fdroid.basic") {
    return "fdroid";
  }
  if (source === "sideload" ||
      source === "com.android.packageinstaller" ||
      source === "com.google.android.packageinstaller" ||
      source === "com.android.shell") {
    return "direct";
  }
  return "web";
}

export const werkzeug: Record<Route, string> = {
  fdroid: "https://f-droid.org/packages/xyz.waozi.pass/",
  direct: "https://github.com/waozixyz/werk/releases/latest/download/werk-android.apk",
  web: "https://werk.waozi.xyz/"
};

// Without a listing on F-Droid yet, those installs play in the browser.
export const shovey: Record<Route, string> = {
  fdroid: "https://shovey.xyz/?play",
  direct: "https://shovey.xyz/#landing-downloads",
  web: "https://shovey.xyz/?play"
};

export const shop = "https://waozi.xyz/shop/";
