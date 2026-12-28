import { bounds, print, viewport } from "ziran";
import { createTheme } from "ziran/mui/theme";
import { openReport, ReportDialog } from "../src/profile/report";
import "ziran/mui/palette.css";
import "ziran/mui/foundation.css";
import "ziran/mui/typography.css";
import "ziran/mui/controls.css";
import "../src/profile/update.css";
const theme = createTheme({ mode: "light", radius: 6, buttonRadius: 20 })!;
openReport();
let width = 0;
let clicked = false;
function verify(): boolean {
  const size = viewport();
  const field = bounds("breeze-report-text");
  const send = bounds("breeze-report-send");
  if (!field || !send) return false;
  if (!clicked && bounds("breeze-report-status")) {
    clicked = true;
    print("PASS Send reached account validation");
  }
  if (width === size.width) return false;
  if (field.width < 160 || field.height < 80 || field.x < 0 || field.x + field.width > size.width ||
      send.width < 44 || send.height < 32 || send.x < 0 || send.x + send.width > size.width ||
      send.y < field.y + field.height || send.y + send.height > size.height) throw "Report layout";
  width = size.width;
  print("Report " + JSON.stringify([width, field, send]));
  if (width === 480) print("Targets " + Math.floor(field.x + 20) + " " + Math.floor(field.y + 20) +
    " " + Math.floor(send.x + send.width / 2) + " " + Math.floor(send.y + send.height / 2));
  return false;
}
export default (
  <window title="Breeze isolated report" w={320} h={640}>
    <main className={theme.className} style={theme.style} onFrame={verify}>
      <ReportDialog locale={() => 0} />
    </main>
  </window>
);
