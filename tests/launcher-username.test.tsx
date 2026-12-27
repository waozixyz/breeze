// Build with ../../ziran/ziran/ziran build tests/launcher-username.test.tsx --target native
// and run the binary under ../../ziran/ziran/tools/private-app. Keep one Apps header
// mounted so account changes cannot pass by rebuilding the whole launcher.
import { bounds, print, viewport, type Element } from "ziran";
import { exit } from "ziran/process/process";
import {
  accountOwner,
  accountUsername,
  signedInAccount,
  startStandaloneAccounts,
  profileTheme
} from "waozi/entity/profile";
import { Launcher } from "../src/navigation/launcher";
import { owner } from "../src/navigation/launcher-state";
import { breezeTheme } from "../src/profile/theme";
import "../src/shell/app.css";

const appearance = profileTheme(breezeTheme);
startStandaloneAccounts();
appearance.frame(0);
owner.value = "local-guest";
let mounted: Element | undefined;
let step = 0;
let guest = 0;
let shortName = 0;

function account(id: string, name: string) {
  accountOwner.value = id;
  (signedInAccount as { value: string }).value = id;
  (accountUsername as { value: string }).value = name;
}

function check() {
  if (!mounted) {
    mounted = Launcher({ locale: 0 });
    return true;
  }
  const label = bounds("breeze-account-label");
  const button = bounds("breeze-account");
  if (
    !label || !button || label.width <= 0 || label.height <= 0 ||
    label.x < viewport().width / 2 || label.x + label.width > button.x + button.width ||
    button.x + button.width > viewport().width
  ) {
    throw "Apps account label hidden or clipped at step " + step;
  }
  if (step === 0) {
    guest = label.width;
    account("one", "i");
  } else if (step === 1) {
    shortName = label.width;
    if (shortName >= guest) throw "Sign-in did not replace Profile";
    account("two", "");
  } else if (step === 2) {
    if (label.width !== guest) throw "Previous username survived an account change";
    account("two", "another");
  } else if (step === 3) {
    if (label.width <= guest) throw "Late username did not appear";
    account("one", "i");
  } else if (step === 4) {
    if (label.width !== shortName) throw "Direct account switch kept the old name";
    account("one", "a_very_long_username_that_needs_truncation");
  } else if (step === 5) {
    if (label.width <= guest || button.width > 181) throw "Long username overflow";
    account("", "another");
  } else {
    if (label.width !== guest) throw "Sign-out did not restore Profile";
    print("PASS Apps account label layout, sign-in, switch, late username and guest");
    exit(0);
  }
  step++;
  return true;
}

export default (
  <window title="Breeze username check" w={360} h={700}>
    <main
      className={appearance.className() + " breeze"}
      style={appearance.style()}
      onFrame={check}
    >
      <div className="breeze-content">
        <div className="breeze-pages">
          <section className="breeze-hub">{() => mounted}</section>
        </div>
      </div>
    </main>
  </window>
);
