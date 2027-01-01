import { lumiAgreement, lumiAgreementFrame } from "../sync/lumi-agreement";
import {
  accountSession,
  canUseLumi,
  canTranscribeVoice,
  transcribeVoice
} from "waozi/entity/profile";
import { t } from "../i18n/locale";
import { openReport } from "../profile/report";
import { askWithData } from "./lumi-tools";
import { randomId } from "ziran";
import { Chat, createChat } from "waozi/lumi/chat";
import { startExercise } from "waozi/practice/embedded";
import {
  accountKey,
  installed,
  openPage,
  owner,
  pins
} from "../navigation/launcher-state";
import {
  checkInToday,
  todayChoices,
  type HabitsTabSession
} from "waozi/habits/embedded";
import {
  listWriteResult,
  failed,
  lists,
  pollLists,
  save,
  scope,
  selected
} from "../lists/store";

function task(action: string, title: string): () => string {
  pollLists();
  if (failed.value || !scope.value || scope.value !== accountKey()) {
    return () => "unavailable";
  }
  const list =
    lists.value.find((entry) => entry.id === selected.value) ?? lists.value[0];
  if (!list || !title) {
    return () => "not_found";
  }
  let tasks = list.tasks;
  if (action === "add") {
    tasks = [...tasks, { id: randomId(), title, note: "", done: false }];
  } else {
    const found = tasks.filter(
      (entry) =>
        entry.title.toLowerCase() === title.toLowerCase() &&
        entry.done === (action === "reopen")
    );
    if (found.length !== 1) {
      return () => (found.length ? "ambiguous" : "not_found");
    }
    tasks = tasks.map((entry) =>
      entry.id === found[0].id ? { ...entry, done: action === "complete" } : entry
    );
  }
  const next = lists.value.map((entry) =>
    entry.id === list.id ? { ...entry, tasks } : entry
  );
  if (!save(next, false)) {
    return () => "failed";
  }
  const key = scope.value;
  const success =
    action === "add" ? "added" : action === "complete" ? "completed" : "reopened";
  return () => listWriteResult(key, success);
}

let activeLocale = 0;
let active: HabitsTabSession | undefined;
const chat = createChat({
  agreement: lumiAgreement,
  guest: () => accountSession()?.owner === "",
  accountData: { version: "breeze-1", disclosure: (locale) => t(locale, "lumi_data") },
  ask: (messages) => {
    const key = accountKey();
    const account = accountSession();
    return askWithData(messages,
      () => !!key && key === owner.value && key === accountKey() && account?.current() === true,
      (message) => {
        openReport(message);
        return t(activeLocale, "report_share");
      });
  },
  canAsk: canUseLumi,
  canTranscribe: canTranscribeVoice,
  transcribe: transcribeVoice,
  habits: () => (active ? todayChoices(active) : undefined),
  checkIn: (name: string) =>
    active ? checkInToday(active, name) : () => "unavailable",
  scope: () => (owner.value === accountKey() ? owner.value : ""),
  open: (id: string) => {
    const page = id === "entity" ? "account" : id;
    if (!installed.includes(page) && page !== "account" && page !== "apps") {
      return false;
    }
    openPage(page);
    return true;
  },
  practice: (key: string) => {
    if (!startExercise(key)) {
      return false;
    }
    openPage("practice");
    return true;
  },
  task
});

export function pollLumiAgreement() {
  lumiAgreementFrame(!!active);
  return !!active && chat.refreshAgreement();
}

export function leaveLumi() {
  if (active) {
    chat.cancelVoice();
    active = undefined;
  }
}

export function Lumi(props: { locale: number; habits: HabitsTabSession }) {
  activeLocale = props.locale;
  active = props.habits;
  return (
    <Chat
      inheritTheme
      session={chat}
      locale={props.locale}
      back={pins.value.includes("lumi") ? undefined : () => openPage("apps")}
    />
  );
}
