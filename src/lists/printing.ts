import type { DiaryPrintList } from "waozi/diary/embedded";
import { accountKey, owner, word } from "../navigation/launcher-state";
import { failed, lists, pollLists, scope } from "./store";

/** Read the selected journal owner's real Lists, never a previous account. */
export function diaryPrintableLists(locale: number): DiaryPrintList[] {
  pollLists();
  const key = accountKey();
  if (!key || key !== owner.value || key !== scope.value || failed.value) {
    return [];
  }
  return lists.value.map((list) => ({
    title: list.name || word(locale, "elist_default_list"),
    items: list.tasks.map((task) => ({
      text: task.title + (task.note ? "\n" + task.note : ""),
      checked: task.done,
    })),
  }));
}
