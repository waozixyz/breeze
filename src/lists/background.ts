import { createListsSession, type ListsOptions } from "waozi/lists/session";

// ListsView, backup and Lumi request the current store explicitly. The shell
// still polls detached writes and signed-in sync, even with Lists closed.
export function createBreezeLists(options: ListsOptions) {
  let opened = "";
  const session = createListsSession({
    ...options,
    scope: () => {
      const key = options.scope();
      return key === opened || key?.startsWith("owner-") ? key : undefined;
    }
  });
  function pollBackground() {
    if (opened !== options.scope()) opened = "";
    return session.pollLists();
  }
  function pollLists() {
    opened = options.scope() ?? "";
    return session.pollLists();
  }
  return { ...session, pollLists, pollBackground };
}
