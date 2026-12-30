import { print } from "ziran";
import { choiceStore } from "../src/sync/lumi-choice";

const empty = { value: "", stamp: 0, pending: false, since: 0 };
const first = choiceStore(empty, () => true);
const other = choiceStore(empty, () => true);
if (!first.save("account-data-breeze-1")) throw "save";
const push = first.store.startSync(true).exchange!;
const row = push.request().writes[0];
if (!row || row.document !== '{"choice":"account-data-breeze-1"}') throw "payload";
const pull = other.store.startSync(false).exchange!;
if (pull.stage("", { version: 1, cursor: "", records: [row] }) !== "ok" ||
    pull.finish() !== "ok" || other.read().value !== "account-data-breeze-1") throw "restore";
first.save("later");
if (push.stage("", { version: 1, cursor: "", records: [row] }) !== "ok" ||
    push.finish() !== "ok" || !first.read().pending || first.read().value !== "later")
  throw "old upload cleared a newer withdrawal";
const restart = choiceStore(first.read(), () => true);
const withdrawal = restart.store.startSync(true).exchange!;
const withdrawn = withdrawal.request().writes[0];
if (withdrawn.document !== '{"choice":"later"}') throw "pending withdrawal";
const refresh = other.store.startSync(false).exchange!;
if (refresh.request().since !== 1 ||
    refresh.stage("", { version: 2, cursor: "", records: [withdrawn] }) !== "ok" ||
    refresh.finish() !== "ok" || other.read().value !== "later") throw "withdraw";
print("PASS Lumi agreement restore, restart and withdrawal");
