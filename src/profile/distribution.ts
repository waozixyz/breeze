// Immutable local package policy. Missing or malformed metadata denies Walt.
import { service } from "ziran/host/host";

export function distribution(raw: string | undefined): {
  edition: "direct" | "fdroid" | "gplay" | "unknown";
  waltPay: boolean;
} {
  try {
    const value = JSON.parse(raw ?? "null");
    if (
      value?.version === 1 &&
      (value.edition === "direct" ||
        value.edition === "fdroid" ||
        value.edition === "gplay" ||
        value.edition === "unknown")
    ) {
      return {
        edition: value.edition,
        waltPay: value.edition === "direct" && value.waltPay === true
      };
    }
  } catch {}
  return { edition: "unknown", waltPay: false };
}

export function localDistribution() {
  return distribution(service("distribution")("state"));
}
