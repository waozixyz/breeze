import { Text } from "kryon/tsx/text";
import { Rectangle } from "kryon/geometry";
import { Session } from "kryon/session";

export function HabitsUnavailable(session: Session, bounds: Rectangle, message: string): void {
    <Text
        session={session}
        props={{
            bounds: { x: bounds.x + 24, y: bounds.y + 28, width: bounds.width - 48, height: 48 },
            text: message
        }}
    />;
}
