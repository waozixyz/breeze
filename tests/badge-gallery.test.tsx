// Run with tests/check-badge-gallery.py under ziran/tools/private-app.
import { bounds, print } from "ziran";
import { createAchievements } from "waozi/entity/profile";
import { badgeArt } from "../src/profile/badge-art";
import { BadgeGallery } from "../src/profile/badge-gallery";
import "ziran/mui/palette.css";
import "ziran/mui/foundation.css";
import "ziran/mui/typography.css";
import "ziran/mui/controls.css";
import "ziran/mui/navigation.css";

const book = createAchievements(() => "Achievements");
for (const group of ["Practice", "Habits", "Diary"]) {
  const rows = Object.keys(badgeArt).filter((id) => {
    if (id.startsWith("habits.")) return group === "Habits";
    if (id.startsWith("diary.")) return group === "Diary";
    return group === "Practice";
  }).map((id, index) => ({
    id, title: index === 0 ? "First practice" : "A lasting practice",
    description: index === 0 ? "Complete your first practice session." : "Complete 250 practice sessions.",
    target: index === 0 ? 1 : 250, progress: index === 0 ? 1 : index % 3 === 0 ? 250 : 35,
    awarded: index % 3 === 0, earned_day: index % 3 === 0 ? 20261203 : 0, icon_source: ""
  }));
  book.register({ id: group, label: () => group, read: () => ({ revision: group, achievements: rows }) });
}
book.select("Practice");
let previous = "";
function inspect(): boolean {
  const state = JSON.stringify({ tab: book.selected.value, rows: book.rows.value.length,
    scroll: bounds("badge-scroll"), habitTab: bounds("badge-tabs-tab-Habits"), diaryTab: bounds("badge-tabs-tab-Diary"),
    first: bounds("badge-practices.sessions.1"), fourth: bounds("badge-practices.sessions.25"),
    fifth: bounds("badge-practices.sessions.50"), last: bounds("badge-taichi.days.100"),
    habits: bounds("badge-habits.created.1"), diary: bounds("badge-diary.days.1"),
    back: bounds("badge-back"), close: bounds("badge-close") });
  if (previous !== state) { print("GALLERY " + state); previous = state; }
  return false;
}
export default <window w={392} h={740} title="Private badge gallery">
  <main onFrame={inspect} className="entity-profile">
    <div className="entity-account-actions">
      <BadgeGallery registry={book} active={() => true} locale={() => 0} />
    </div>
  </main>
</window>;
