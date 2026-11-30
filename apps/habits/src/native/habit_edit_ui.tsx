import { InnerBreeze } from "app_types";
import { habit_edit_draw_form } from "edit";
import { KeyHash } from "kryon/layout";
import { TreeRootBounds } from "kryon/tree";
import { Group } from "kryon/tsx/group";

export function HabitEditScreen(app: NativeRef<InnerBreeze>): void {
    let bounds = TreeRootBounds(app.ui.session);
    Group({
        session: app.ui.session,
        props: {
            key: KeyHash("habit_edit/root"),
            bounds: { x: 0.0, y: 0.0, width: bounds.width, height: bounds.height }
        },
        children: (): void => { habit_edit_draw_form(app); }
    });
}
