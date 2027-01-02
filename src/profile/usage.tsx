import { createUsage, UsageSetting } from "waozi/entity/usage";
import { localDistribution } from "./distribution";
import { t } from "../i18n/locale";

// Wire order matches Mesh's breezeScreens. Unknown pages are never reported.
const screens = ["practice", "habits", "diary", "apps", "account", "lists", "radio", "lumi", "breaks", "more"];
let current: ReturnType<typeof createUsage> | undefined;
function usage() {
  if (!current) current = createUsage("breeze", localDistribution().edition, screens);
  return current;
}

export function usageFrame(time: number, screen: string) {
  usage().frame(time, screen);
}

export function ImproveBreeze(props: { locale: () => number }) {
  const text = (key: string) => t(props.locale(), key);
  return <UsageSetting usage={usage()} label={() => text("usage_title")}
    info={() => text("usage_info")} description={() => text("usage_description")}
    accept={() => text("usage_accept")} close={() => text("guests_close")} />;
}
