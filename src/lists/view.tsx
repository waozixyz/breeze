import { EmbeddedLists, createEmbeddedLists } from "waozi/lists/embedded";
import { listSession } from "./store";
const session = createEmbeddedLists(listSession);
export function Lists(props: { locale: number }) {
  return <EmbeddedLists session={session} locale={() => props.locale} />;
}
