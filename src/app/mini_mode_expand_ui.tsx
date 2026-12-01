// Authored UI composition; native application state remains in mini_mode_expand.zi.
import { InnerBreeze } from "app_types";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { Rectangle } from "kryon/geometry";
import { IconType, ImageForIcon } from "kryon/icon";
import { Button } from "kryon/tsx/button";
import { LocaleText } from "locale";

export function AppMiniExpandButton(app: NativeRef<InnerBreeze>, bounds: Rectangle): boolean {
    let label = LocaleText("mini_open_full_app");
    let icon = ImageForIcon(s32(s32(IconType.IconExpand)), bounds, label);
    return <Button session={app.ui.session} props={{
        id: 9103n,
        label: label,
        bounds: bounds,
        image: {asset_path: icon.asset_path, alt_text: label, source: icon.source},
        icon_only: true,
        circle: true,
        tone: ButtonTone.ButtonToneNeutral,
        emphasis: ButtonEmphasis.ButtonEmphasisSoft,
    }}/>;
}
