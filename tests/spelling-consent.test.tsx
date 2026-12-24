// Synthetic profile for the spelling consent withdrawal check. Production
// shell, a synthetic account on a chosen node, no owner data. Run it with
// tests/check-spelling-consent.py inside ziran/tools/private-app.
import { bounds, print, readData } from "ziran";
import { documents } from "ziran/storage/documents";
import { createKeys } from "ziran/mesh/keys";
import { generate, publicKey, sign, verify } from "ziran/mldsa44/keys";
import { languageCodes } from "ziran/i18n/languages";
import { accountSession, profileLanguage } from "waozi/entity/profile";
import {
  spellingAgreed,
  spellingBusy,
  spellingOffered,
  spellingStatus,
  spellingWaiting
} from "waozi/diary/spelling.ts";
import { t as diaryT } from "waozi/diary/locale.ts";
import { App } from "../app";
import { accountKey, openPage, page } from "../src/navigation/launcher-state";
import { tab } from "../src/shell/state";

const store = documents("breeze");
// "eligible" opens a synthetic account on Diary's spelling origin, "foreign"
// one on another node and "guest" stays signed out.
const mode = store.read("spelling-case").text;
const provider = { generate, publicKey, sign, verify };
let started = false;
let deviceLanguage = 0;
let owner = "";
let last = "";
let change:
  | ReturnType<NonNullable<ReturnType<typeof accountSession>>["store"]["select"]>
  | undefined;

// The same language the profile passes on to Diary's controls.
function localeIndex(): number {
  const code = profileLanguage();
  if (code !== "") {
    const at = languageCodes.indexOf(code);
    if (at >= 0) {
      return at;
    }
  }
  return deviceLanguage;
}

function observe(): boolean {
  const session = accountSession();
  if (!started && session !== undefined && accountKey() !== "") {
    started = true;
    deviceLanguage = readData("entity", "language", 0);
    if (mode === "eligible" || mode === "foreign") {
      const created = createKeys(provider);
      if (!created.ok) {
        throw "Synthetic account keys failed: " + created.error;
      }
      owner = created.keys.accountId;
      change = session.store.select(created.keys, {
        expectedOwner: "",
        keepProfile: false,
        created: false,
        node:
          mode === "eligible"
            ? "https://api.waozi.xyz"
            : "https://sync.other.example"
      });
    } else {
      openPage("account");
    }
  }
  if (change !== undefined) {
    const result = change.poll();
    if (result !== undefined) {
      change = undefined;
      if (!result.ok) {
        throw "Synthetic account failed: " + result.error;
      }
      openPage("account");
    }
  }
  const consent =
    owner === ""
      ? undefined
      : documents("diary").read("spelling-consent." + owner);
  const state = JSON.stringify({
    mode,
    tab: tab.value,
    page: page.value,
    owner,
    offered: spellingOffered.value,
    agreed: spellingAgreed.value,
    busy: spellingBusy.value,
    waiting: spellingWaiting(),
    status: spellingStatus.value,
    title: diaryT(localeIndex(), "diary_spelling_title"),
    consent: consent !== undefined && consent.ok && !consent.missing ? consent.text : "",
    key: bounds("diary-spelling-allowed"),
    dialog: bounds("diary-spelling-consent"),
    agree: bounds("diary-spelling-agree"),
    decline: bounds("diary-spelling-decline"),
    result: bounds("diary-spelling-result")
  });
  if (last !== state) {
    print("SPELLING " + state);
    store.write("spelling-observation", state);
    last = state;
  }
  return true;
}

export default (
  <window title="Isolated Breeze spelling" w={720} h={1000}>
    <main onFrame={observe}>
      <App />
    </main>
  </window>
);
