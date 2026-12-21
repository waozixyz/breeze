// The production shell must restore local choices before its first frame.
// tests/launch-state.py supplies an isolated, durable synthetic profile.
import { bounds, print } from "ziran";
import { documents } from "ziran/storage/documents";
import { practiceStartId } from "waozi/practice/embedded";
import { App, closeBreezeWindow } from "./app";
import { accountKey, pins } from "./src/navigation/launcher-state";

if (documents("breeze").read("isolated-launch").text !== "1") {
  throw "Run tests/launch-state.py";
}

let first = true;
let laidOut = false;
function verify(): boolean {
  const card = practiceStartId();
  const order = JSON.stringify(pins.value);
  if (
    !accountKey() ||
    card !== "practice-start-taichi" ||
    order !== '["diary","habits","practice","lists"]'
  ) {
    throw (
      "First-frame local state changed: " +
      accountKey() +
      " " +
      card +
      " " +
      order
    );
  }
  if (first) {
    first = false;
    print("PASS first local state " + accountKey() + " " + card + " " + order);
  }
  const action = bounds("practice-start-taichi");
  if (!laidOut && action && action.width > 0 && action.height > 0) {
    laidOut = true;
    print("PASS saved Practice action is laid out");
  }
  return false;
}

export default (
  <window
    title="Breeze isolated launch state"
    w={360}
    h={800}
    onCloseRequest={closeBreezeWindow}
  >
    <main onFrame={verify}>
      <App />
    </main>
  </window>
);
