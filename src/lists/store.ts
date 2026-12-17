import { createListsSession } from "waozi/lists/session";
import { accountKey, owner } from "../navigation/launcher-state";
import { originalLists } from "./model";

export const listSession = createListsSession({
  scope: () => {
    const key = accountKey();
    return key && key === owner.value ? key : undefined;
  },
  namespace: "breeze-lists",
  loadInitial: originalLists,
});
export const {
  lists,
  scope,
  failed,
  undo,
  selected,
  draft,
  mode,
  name,
  note,
  priority,
  expanded,
  choose,
  pollLists,
  save,
  listWriteResult,
} = listSession;
