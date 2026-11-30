import { Session } from "kryon/session";
import { Rectangle } from "kryon/geometry";
import { ButtonEmphasis } from "kryon/control_props";
import { IconType } from "kryon/icon";
import { Button } from "kryon/tsx/button";

export function BackToHabits(session: Session, area: Rectangle, label: string): bool {
    return Button({ session: session, props: {
        id: 83300n,
        key: u64(83300n),
        bounds: { x: area.x + 8.0, y: area.y + 6.0, width: 128.0, height: 40.0 },
        label: label,
        icon_type: s32(IconType.IconLeft),
        emphasis: ButtonEmphasis.ButtonEmphasisGhost
    } });
}
