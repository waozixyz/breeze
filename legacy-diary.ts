import { parseJson, randomId } from "ziran";
import { invokeInstalledContract, listInstalledApps } from "ziran/app/installed";
import type { InstalledApi, InstalledInvocation } from "ziran/app/installed";
import { isObject } from "ziran/json/json";
import type { RemoteWrite } from "ziran/sync/inbox";
import type { LegacyOrigin } from "./legacy-records";

export type BatchStatus = "pending" | "ok" | "unavailable" | "failed";

export interface BatchOperation {
  poll: () => { status: BatchStatus | "retry" | "invalid" | "conflict" };
  cancel: () => void;
}

export function importDiaryBatch(
  data: LegacyOrigin,
  rows: RemoteWrite[],
  syncEnabled: boolean
): BatchOperation {
  const contract = "xyz.waozi.habits.links";
  const id = "breeze-legacy-" + randomId();
  const scope = {
    owner: data.owner,
    node: data.node,
    localUser: data.owner === "" ? data.user : undefined
  };
  let invocation: InstalledInvocation | undefined;
  let submitted = false;
  let cancelled = false;

  return {
    cancel: () => {
      cancelled = true;
    },
    poll: () => {
      if (cancelled) {
        return { status: "unavailable" };
      }
      if (invocation === undefined) {
        const providers = listInstalledApps(contract, 1);
        let provider: InstalledApi | undefined;
        if (providers !== undefined) {
          for (let index = 0; index < providers.length; index++) {
            if (providers[index].id === "diary") {
              provider = providers[index];
              break;
            }
          }
        }
        if (provider === undefined) {
          return { status: "unavailable" };
        }
        invocation = invokeInstalledContract(
          provider,
          contract,
          1,
          JSON.stringify({
            endpoint: submitted ? "diary.v1.import-result" : "diary.v1.import",
            scope,
            request: JSON.stringify(submitted ? { id } : { id, rows, syncEnabled })
          }),
          false
        );
      }
      const active = invocation;
      if (active === undefined) {
        return { status: "unavailable" };
      }
      const reply = active.poll();
      if (reply.state === "pending") {
        return { status: "pending" };
      }
      invocation = undefined;
      if (reply.state === "unavailable") {
        submitted = false;
        return { status: "unavailable" };
      }
      const parsed = parseJson(reply.reply ?? "");
      const status =
        parsed.ok && isObject(parsed.value) ? parsed.value.status : undefined;
      if (status === "pending") {
        submitted = true;
        return { status: "pending" };
      }
      if (status === "ok") {
        return { status: "ok" };
      }
      if (status === "unavailable" || status === "retry") {
        submitted = false;
        return { status: "unavailable" };
      }
      return { status: "failed" };
    }
  };
}
