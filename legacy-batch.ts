import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";

export interface BatchOperation {
  poll: () => "pending" | "ok" | "unavailable" | "retry" | "failed";
  cancel: () => void;
}

export function importBatch(
  send: (envelope: string) => string,
  submit: string,
  result: string
): BatchOperation {
  let submitted = false;
  let cancelled = false;
  return {
    cancel: () => {
      cancelled = true;
    },
    poll: () => {
      if (cancelled) {
        return "unavailable";
      }
      const parsed = parseJson(send(submitted ? result : submit));
      const status =
        parsed.ok && isObject(parsed.value) ? parsed.value.status : undefined;
      if (status === "pending") {
        submitted = true;
        return "pending";
      }
      if (status === "ok") {
        return "ok";
      }
      if (status === "retry") {
        return "retry";
      }
      if (status === "unavailable") {
        submitted = false;
        return "unavailable";
      }
      return "failed";
    }
  };
}
