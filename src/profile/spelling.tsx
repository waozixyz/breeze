// Diary's spelling agreement for the account that Diary has open, with
// Diary's own switch, consent dialog and notices. The row exists only for an
// eligible account: one on Diary's spelling origin, offered by Diary itself.

import { spellingOffered } from "waozi/diary/spelling.ts";
import { SpellingSetting } from "waozi/diary/spelling-dialog.tsx";

export function DiarySpelling(props: { locale: () => number }) {
  return (
    <div when={spellingOffered.value}>
      <SpellingSetting locale={props.locale} />
    </div>
  );
}
