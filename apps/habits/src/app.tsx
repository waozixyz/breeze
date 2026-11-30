import * as App from "kryon/app";
import { DrawWindow } from "./standalone.zi";

export function main(): s32 {
    return App.Run({title: "Habits", width: s32(1000), height: s32(760)}, DrawWindow);
}
