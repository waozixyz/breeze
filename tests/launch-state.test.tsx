// The production shell must restore local choices before its first frame.
// tests/launch-state.py supplies an isolated, durable synthetic profile.
import { bounds, print } from "ziran";
import { documents } from "ziran/storage/documents";
import { practiceStartId } from "waozi/practice/embedded";
import { App, appearance, closeBreezeWindow } from "../app";
import { accountKey, pins } from "../src/navigation/launcher-state";

if (documents("breeze").read("isolated-launch").text !== "1") {
  throw "Run tests/launch-state.py";
}

let first = true;
let laidOut = false;
let firstGeometry: string | undefined;
function verify(): boolean {
  const card = practiceStartId();
  const order = JSON.stringify(pins.value);
  if (
    !accountKey() ||
    card !== "practice-start-taichi" ||
    order !== '["diary","habits","practice","lists"]'
  ) {
    throw "First-frame local state changed: " + accountKey() + " " + card + " " + order;
  }
  if (first) {
    first = false;
    print("PASS first local state " + accountKey() + " " + card + " " + order);
  }
  const action = bounds("practice-start-taichi");
  const banner = bounds("practice-banner-person-taichi");
  if (action && banner && action.width > 0 && banner.height > 0) {
    const geometry = JSON.stringify([
      banner.x,
      banner.y,
      banner.width,
      banner.height,
      action.x,
      action.y,
      action.width,
      action.height
    ]);
    if (firstGeometry === undefined) {
      firstGeometry = geometry;
      print("PASS first hosted geometry " + geometry);
    } else if (firstGeometry !== geometry) {
      throw "First-frame geometry changed: " + firstGeometry + " -> " + geometry;
    }
  }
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
    bg={
      appearance.result.value.state === "ready"
        ? appearance.result.value.theme.colors.window
        : undefined
    }
  >
    <main onFrame={verify}>
      <App />
    </main>
  </window>
);
