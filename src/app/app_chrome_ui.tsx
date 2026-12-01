import { AppChromeNewOptions } from "app_chrome";
// Authored UI composition; native application state remains in app_chrome.zi.
import { InnerBreeze } from "app_types";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { Button } from "kryon/tsx/button";
import { TitleBar } from "kryon/tsx/title_bar";
import { AppScale } from "metrics";
import { NativePresent } from "native_flags";

export function app_draw_close_title_barView(
    app: NativeRef<InnerBreeze>,
    title: string,
    close_label: string,
    height: s32
): s32 {
    if (!NativePresent(app) || app.ui.view_width <= 0n || height <= 0n) {
        return 0n;
    }
    let button_size = AppScale(22n);
    let padding = AppScale(11n);
    let button_total = button_size + padding * 2n;
    let x = app.ui.view_width - button_total - AppScale(8n);
    let y = (height - button_total) / 2n;
    if (y < 0n) {
        y = 0n;
    }
    let options = AppChromeNewOptions();
    <TitleBar
        session={app.ui.session}
        props={{
            title: title,
            height: height,
            bounds: { x: 0.0, y: 0.0, width: float32(app.ui.view_width), height: float32(height) }
        }}
        options={nativeSlice(options, 0n, 0n)}
    />;
    if (app.modal.active !== 0n) {
        return 0n;
    }
    const clicked = <Button
        session={app.ui.session}
        props={{
            id: 9101n,
            label: close_label,
            bounds: {
                x: float32(x),
                y: float32(y),
                width: float32(button_total),
                height: float32(button_total)
            },
            image: {
                asset_path: "icons/ui.webp",
                alt_text: close_label,
                source: { x: 448.0, y: 384.0, width: 64.0, height: 64.0 }
            },
            icon_only: true,
            circle: true,
            tone: ButtonTone.ButtonToneNeutral,
            emphasis: ButtonEmphasis.ButtonEmphasisSoft
        }}
    />;
    return clicked ? 1n : 0n;
}
