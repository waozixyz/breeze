import { EmbeddedLists, createEmbeddedLists } from "waozi/lists/embedded";
import { listSession } from "./store";
let locale = 0;
const session = createEmbeddedLists(listSession, () => locale);
export function Lists(props: { locale: number }) {
  locale = props.locale;
  return <EmbeddedLists session={session} locale={() => props.locale} />;
}
