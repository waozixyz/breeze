// First local visit, without accepting the agreement or connecting to a provider.
import { bounds, print, viewport } from "ziran";
import { createTheme } from "ziran/mui/theme";
import { t } from "../src/i18n/locale";
import { Chat, createChat } from "waozi/lumi/chat";
import "ziran/mui/palette.css";
import "ziran/mui/foundation.css";
import "ziran/mui/typography.css";
import "ziran/mui/controls.css";

const theme = createTheme({ mode: "light", radius: 6, buttonRadius: 20 })!;
const chat = createChat({
  scope: () => "isolated-layout", open: () => false,
  accountData: { version: "breeze-1", disclosure: (locale) => t(locale, "lumi_data") }
});
let width = 0;
function verify(): boolean {
  const size = viewport();
  const agree = bounds("lumi-connection-agree");
  const later = bounds("lumi-connection-later");
  if (size.width === width || !agree || !later) return false;
  for (const box of [agree, later]) {
    if (box.x < 0 || box.y < 0 || box.x + box.width > size.width ||
        box.y + box.height > size.height || box.height < 32) throw "Action outside viewport";
  }
  if (agree.x < later.x + later.width && later.x < agree.x + agree.width &&
      agree.y < later.y + later.height && later.y < agree.y + agree.height)
    throw "Overlapping agreement actions";
  if (size.width === 840 && (agree.x + agree.width - later.x < 580 || agree.y !== later.y))
    throw "Desktop actions must share the wider dialog row";
  width = size.width;
  print("Agreement " + JSON.stringify([width, agree, later]));
  return false;
}
export default (
  <window title="Breeze isolated agreement" w={320} h={640}>
    <main className={theme.className} style={theme.style} onFrame={verify}>
      <Chat session={chat} locale={0} inheritTheme />
    </main>
  </window>
);
