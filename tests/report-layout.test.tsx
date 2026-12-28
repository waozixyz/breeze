import { bounds, print, viewport } from "ziran";
import { createTheme } from "ziran/mui/theme";
import { openReport, ReportDialog } from "../src/profile/report";
import "ziran/mui/palette.css";
import "ziran/mui/foundation.css";
import "ziran/mui/typography.css";
import "ziran/mui/controls.css";
import "../src/profile/update.css";
const theme = createTheme({ mode: "light", radius: 6, buttonRadius: 20 })!;
openReport("Practice stopped.\nI returned from picture-in-picture.");
let width = 0;
function verify(): boolean {
  const size = viewport();
  const field = bounds("breeze-report-text");
  const send = bounds("breeze-report-send");
  if (width === size.width || !field || !send) return false;
  if (field.width < 160 || field.height < 80 || field.x < 0 || field.x + field.width > size.width ||
      send.width < 44 || send.height < 32 || send.x < 0 || send.x + send.width > size.width ||
      send.y < field.y + field.height || send.y + send.height > size.height) throw "Report layout";
  width = size.width;
  print("Report " + JSON.stringify([width, field, send]));
  return false;
}
export default (
  <window title="Breeze isolated report" w={320} h={640}>
    <main className={theme.className} style={theme.style} onFrame={verify}>
      <ReportDialog locale={() => 0} />
    </main>
  </window>
);
