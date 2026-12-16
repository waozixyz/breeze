// Breeze Pacer: the representative downloaded guest. A minimal breathing
// pacer that keeps its rounds with the host broker. English only: the guest
// ships as one portable image for every host language.
import type { Element } from "ziran";
import { service } from "ziran";

const broker = service("breeze-guest");

let rounds = 0;
let interactions = 0;
let loaded = false;

function adopt(state: string): void {
  const parsed = JSON.parse(state);
  if (
    typeof parsed === "object" &&
    parsed !== null &&
    typeof parsed.rounds === "number"
  ) {
    rounds = parsed.rounds;
    interactions = typeof parsed.interactions === "number" ? parsed.interactions : 0;
  }
}

function save(): void {
  broker(
    JSON.stringify({
      op: "save",
      state: JSON.stringify({ rounds, interactions })
    })
  );
}

function completeRound(): void {
  rounds += 1;
  interactions += 1;
  // One event per handled click, then the round's save.
  broker(JSON.stringify({ op: "event", kind: "input" }));
  save();
}

export function hostedView(): Element {
  if (!loaded) {
    loaded = true;
    const state = broker(JSON.stringify({ op: "load" }));
    if (typeof state === "string" && state !== "") {
      adopt(state);
    }
  }
  return (
    <div className="pacer-root">
      <p className="pacer-count">{() => rounds}</p>
      <p className="pacer-hint">Complete round</p>
      <button id="pacer-round" onClick={() => completeRound()}>
        Complete round
      </button>
    </div>
  );
}

export function hostedCommand(request: string): string | undefined {
  if (request === '{"mode":1}') {
    return JSON.stringify({
      code: 0x41505031,
      identity: { id: "breeze-pacer", name: "Breeze Pacer", icon: "" }
    });
  }
  if (request === '{"status":1}') {
    return JSON.stringify({ rounds, interactions });
  }
  return undefined;
}
