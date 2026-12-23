// Change the local identity once, while a real browser import awaits confirmation.
import { accountSession } from "waozi/entity/profile";
import { App } from "../app";
import { phase } from "../src/backup/state";

let change:
  | ReturnType<NonNullable<ReturnType<typeof accountSession>>["store"]["create"]>
  | undefined;
function switchAccount() {
  if (!change && phase.value === "import") {
    change = accountSession()?.store.create("", false);
  }
  change?.poll();
  return !accountSession()?.owner;
}

export default (
  <window title="Breeze account change test" w={720} h={800}>
    <main onFrame={switchAccount}>
      <App />
    </main>
  </window>
);
