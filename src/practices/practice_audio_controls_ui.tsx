// Authored UI composition; native application state remains in practice_audio_controls.zi.
import { InnerBreeze, SETTINGS_VOLUME_MAX, SETTINGS_VOLUME_MIN } from "app_types";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { Rectangle } from "kryon/geometry";
import { End, TreePushScope } from "kryon/tree";
import { Button } from "kryon/tsx/button";
import { DismissibleOverlay } from "kryon/tsx/overlay";
import { DiscreteSlider } from "kryon/tsx/slider";
import { LocaleText } from "locale";
import { AppScale } from "metrics";
import { PracticeAudioImage } from "practice_audio_controls";
import { save_settings } from "practice_settings_host";

export function PracticeAudioTriggerView(
    app: NativeRef<InnerBreeze>,
    id: s32,
    x: s32,
    y: s32,
    music: boolean
): boolean {
    let label = LocaleText(music ? "practice_background_music_label" : "cue_volume_label");
    return <Button
        session={app.ui.session}
        props={{
            id: id,
            bounds: {
                x: float32(x),
                y: float32(y),
                width: float32(AppScale(44n)),
                height: float32(AppScale(44n))
            },
            label: label,
            image: PracticeAudioImage(music, !music && app.sound_volume <= 0n, label),
            icon_only: true,
            circle: true,
            tone: ButtonTone.ButtonToneNeutral,
            emphasis: ButtonEmphasis.ButtonEmphasisSoft
        }}
    />;
}

export function PracticeAudioPopupView(
    app: NativeRef<InnerBreeze>,
    id: s32,
    x: s32,
    y: s32,
    music: boolean
): boolean {
    let popup_width = AppScale(52n);
    let popup_height = AppScale(176n);
    let popup_x = x + (AppScale(44n) - popup_width) / 2n;
    let popup_y = y + AppScale(48n);
    if (popup_x < 0n) {
        popup_x = 0n;
    }
    if (popup_x + popup_width > app.ui.view_width) {
        popup_x = app.ui.view_width - popup_width;
    }
    if (popup_x < 0n) {
        popup_x = 0n;
    }
    if (popup_y + popup_height > app.ui.view_height) {
        popup_y = y - popup_height - AppScale(4n);
    }
    if (popup_y < 0n) {
        popup_y = 0n;
    }
    let bounds: Rectangle = {
        x: float32(popup_x),
        y: float32(popup_y),
        width: float32(popup_width),
        height: float32(popup_height)
    };
    const overlay = <DismissibleOverlay
        session={app.ui.session}
        props={{
            key: u64(id + 100n),
            bounds: bounds,
            view_width: app.ui.view_width,
            view_height: app.ui.view_height
        }}
    />;
    if (overlay.closed) {
        return true;
    }
    if (overlay.panel_node < 0n || !TreePushScope(app.ui.session, overlay.panel_node)) {
        return false;
    }
    <Button
        session={app.ui.session}
        props={{
            id: id + 200n,
            bounds: bounds,
            disabled: true,
            tone: ButtonTone.ButtonToneNeutral,
            emphasis: ButtonEmphasis.ButtonEmphasisSoft
        }}
    />;
    let label = LocaleText(music ? "music_volume_label" : "cue_volume_label");
    let value = music ? app.music_volume : app.sound_volume;
    const result = <DiscreteSlider
        session={app.ui.session}
        props={{
            id: id + 1n,
            semantic_label: label,
            bounds: {
                x: float32(popup_x + (popup_width - AppScale(20n)) / 2n),
                y: float32(popup_y + AppScale(14n)),
                width: float32(AppScale(20n)),
                height: float32(popup_height - AppScale(28n))
            },
            value: value,
            min: SETTINGS_VOLUME_MIN,
            max: SETTINGS_VOLUME_MAX,
            vertical: true
        }}
    />;
    End(app.ui.session);
    if (!result.changed) {
        return false;
    }
    if (music) {
        app.music_volume = result.value;
    } else {
        app.sound_volume = result.value;
    }
    app.settings_dirty = 1n;
    save_settings(app);
    return false;
}
