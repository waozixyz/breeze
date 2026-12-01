import { DiscreteSlider } from "kryon/tsx/slider";
import { SettingsUiNewNumberBuffer } from "settings_ui";
// Authored UI composition; native application state remains in settings_ui.zi.
import { save_settings } from "app_settings";
import { InnerBreeze } from "app_types";
import { Rectangle } from "kryon/geometry";
import { SemanticKind } from "kryon/semantic";
import { SessionValid } from "kryon/session";
import { TextAlign } from "kryon/text_align";
import { Wrap } from "kryon/text_props";
import { Fieldset } from "kryon/tsx/fieldset";
import { Progress } from "kryon/tsx/progress";
import { Separator } from "kryon/tsx/separator";
import { Text } from "kryon/tsx/text";
import { Toggle } from "kryon/tsx/toggle";
import { AppFontSize, AppParagraphHeight, AppScale, AppSmallFontSize } from "metrics";
import { NativePresent } from "native_flags";
import { SettingsSection } from "settings_types";
import {
    audio_meter_height,
    settings_choice_control_width,
    settings_choice_row_height,
    settings_choice_row_stacked,
    settings_section_inner_width,
    settings_section_inset,
    settings_section_padding,
    settings_section_title_height,
    toggle_row_height,
    toggle_switch_height,
    toggle_switch_width
} from "settings_ui";
import { AppTextFromCString, FormatNumberTemplate, FrameTextHold } from "text_buffers";

export function settings_section_beginView(
    app: NativeRef<InnerBreeze>,
    x: s32,
    width: s32,
    y: NativeRef<s32>,
    title: string,
    body_height: s32
): SettingsSection {
    const section: SettingsSection = {
        inner_x: x + settings_section_inset(width),
        inner_width: settings_section_inner_width(width)
    };
    if (title !== "") {
        <Text
            session={app.ui.session}
            props={{
                text: title,
                size: AppSmallFontSize(),
                wrap: Wrap.TextWrapNone,
                semantic_kind: SemanticKind.SemanticHeading,
                heading_level: 2n,
                bounds: {
                    x: float32(x + AppScale(4n)),
                    y: float32(nativeDeref(y)),
                    width: float32(width - AppScale(4n)),
                    height: float32(AppScale(22n))
                },
            }}
        />;
        nativeSet(y, nativeDeref(y) + settings_section_title_height());
    }
    <Fieldset
        session={app.ui.session}
        props={{
            bounds: {
                x: float32(x),
                y: float32(nativeDeref(y)),
                width: float32(width),
                height: float32(body_height + settings_section_padding() * 2n)
            },
        }}
    />;
    nativeSet(y, nativeDeref(y) + settings_section_padding());
    return section;
}

export function settings_row_dividerView(
    app: NativeRef<InnerBreeze>,
    section: SettingsSection,
    y: s32
): void {
    <Separator
        session={app.ui.session}
        props={{
            bounds: {
                x: float32(section.inner_x),
                y: float32(y),
                width: float32(section.inner_width),
                height: 1.0
            },
        }}
    />;
}

export function settings_choice_rowView(
    app: NativeRef<InnerBreeze>,
    x: s32,
    width: s32,
    y: NativeRef<s32>,
    label: string
): Rectangle {
    let control_height = AppScale(36n);
    const label_size = AppFontSize();
    let label_wrap: Wrap = Wrap.TextWrapNone;
    let label_vertical_align: TextAlign = TextAlign.TextAlignStart;
    let label_bounds: Rectangle = { x: 0.0, y: 0.0, width: 0.0, height: 0.0 };
    let control: Rectangle = { x: 0.0, y: 0.0, width: 0.0, height: 0.0 };
    if (settings_choice_row_stacked(label, width)) {
        let label_height = AppParagraphHeight(label, width, AppFontSize(), 0n);
        if (label_height < AppScale(22n)) {
            label_height = AppScale(22n);
        }
        label_wrap = Wrap.TextWrapAuto;
        label_bounds = {
            x: float32(x),
            y: float32(nativeDeref(y) + AppScale(10n)),
            width: float32(width),
            height: float32(label_height)
        };
        control = {
            x: float32(x),
            y: float32(nativeDeref(y) + AppScale(16n) + label_height),
            width: float32(width),
            height: float32(control_height)
        };
    } else {
        let row_height = settings_choice_row_height(label, width);
        let control_width = settings_choice_control_width(width);
        label_bounds = {
            x: float32(x),
            y: float32(nativeDeref(y)),
            width: float32(width - control_width - AppScale(16n)),
            height: float32(row_height)
        };
        label_vertical_align = TextAlign.TextAlignCenter;
        control = {
            x: float32(x + width - control_width),
            y: float32(nativeDeref(y) + (row_height - control_height) / 2n),
            width: float32(control_width),
            height: float32(control_height)
        };
    }
    <Text
        session={app.ui.session}
        props={{
            text: label,
            size: label_size,
            wrap: label_wrap,
            bounds: label_bounds,
            vertical_align: label_vertical_align
        }}
    />;
    nativeSet(y, nativeDeref(y) + settings_choice_row_height(label, width));
    return control;
}

export function draw_toggle_row(
    app: NativeRef<InnerBreeze>,
    x: s32,
    width: s32,
    y: NativeRef<s32>,
    label: string,
    value: NativeRef<s32>
): boolean {
    if (
        !NativePresent(app) ||
        !NativePresent(y) ||
        !NativePresent(value) ||
        !SessionValid(app.ui.session)
    ) {
        return false;
    }
    let row_height = toggle_row_height(label, width);
    let toggle_width = toggle_switch_width();
    let toggle_height = toggle_switch_height();
    let gap = AppScale(18n);
    let label_width = width - toggle_width - gap;
    if (label_width < AppScale(120n)) {
        label_width = width;
    }
    let label_height = AppParagraphHeight(label, label_width, 0n, 0n);
    let toggle_x = x;
    let toggle_y = nativeDeref(y) + (row_height - toggle_height) / 2n;
    let label_y: s32 = s32(0);
    if (label_width < width) {
        label_y = nativeDeref(y) + (row_height - label_height) / 2n;
        toggle_x = x + width - toggle_width;
    } else {
        label_y = nativeDeref(y) + AppScale(8n);
        toggle_y = label_y + label_height + AppScale(8n);
    }
    <Text
        session={app.ui.session}
        props={{
            text: label,
            size: AppFontSize(),
            wrap: Wrap.TextWrapAuto,
            bounds: {
                x: float32(x),
                y: float32(label_y),
                width: float32(label_width),
                height: float32(label_height)
            },
        }}
    />;
    const result = <Toggle
        session={app.ui.session}
        props={{
            id: s32(62000n) + nativeDeref(y),
            bounds: {
                x: float32(toggle_x),
                y: float32(toggle_y),
                width: float32(toggle_width),
                height: float32(toggle_height)
            },
            value: nativeDeref(value) !== 0n,
            label: label,
        }}
    />;
    nativeSet(y, nativeDeref(y) + row_height);
    if (result.changed) {
        nativeSet(value, result.value ? 1n : 0n);
    }
    return result.changed;
}

export function commit_slider_rowView(
    app: NativeRef<InnerBreeze>,
    id: s32,
    x: s32,
    width: s32,
    y: NativeRef<s32>,
    row_height: s32,
    label: string,
    minimum: s32,
    maximum: s32,
    value: NativeRef<s32>,
    suffix: string,
    save_now: s32
): s32 {
    if (
        !NativePresent(app) ||
        !NativePresent(y) ||
        !NativePresent(value) ||
        !SessionValid(app.ui.session)
    ) {
        return 0n;
    }
    let template: string = "%d";
    if (suffix === "s") {
        template = "%ds";
    }
    if (suffix === "x") {
        template = "%dx";
    }
    let number_buffer = SettingsUiNewNumberBuffer();
    FormatNumberTemplate(template, nativeDeref(value), nativeSlice(number_buffer));
    let number = FrameTextHold(
        nativeRef(app.ui.frame_text),
        AppTextFromCString(nativeRef(nativeAt(number_buffer, 0n)), 32n)
    );
    <Text
        session={app.ui.session}
        props={{
            text: label,
            size: AppSmallFontSize(),
            wrap: Wrap.TextWrapNone,
            bounds: {
                x: float32(x),
                y: float32(nativeDeref(y)),
                width: float32(width - AppScale(64n)),
                height: float32(AppScale(20n))
            },
        }}
    />;
    <Text
        session={app.ui.session}
        props={{
            text: number,
            size: AppSmallFontSize(),
            wrap: Wrap.TextWrapNone,
            align: TextAlign.TextAlignEnd,
            bounds: {
                x: float32(x + width - AppScale(64n)),
                y: float32(nativeDeref(y)),
                width: float32(AppScale(64n)),
                height: float32(AppScale(20n))
            },
        }}
    />;
    const result = <DiscreteSlider
        session={app.ui.session}
        props={{
            id: id,
            bounds: {
                x: float32(x),
                y: float32(nativeDeref(y) + AppScale(20n)),
                width: float32(width),
                height: float32(AppScale(36n))
            },
            semantic_label: label,
            value: nativeDeref(value),
            min: minimum,
            max: maximum,
        }}
    />;
    nativeSet(y, nativeDeref(y) + row_height);
    if (!result.changed) {
        return 0n;
    }
    nativeSet(value, result.value);
    app.settings_dirty = 1n;
    if (save_now !== 0n) {
        save_settings(app);
    }
    return 1n;
}

export function draw_audio_meterView(
    app: NativeRef<InnerBreeze>,
    level: float32,
    x: s32,
    y: s32,
    width: s32,
    label: string
): s32 {
    if (!NativePresent(app) || width <= 0n || !SessionValid(app.ui.session)) {
        return audio_meter_height();
    }
    if (level < 0.0) {
        level = 0.0;
    }
    if (level > 1.0) {
        level = 1.0;
    }
    <Text
        session={app.ui.session}
        props={{
            text: label,
            size: AppSmallFontSize(),
            wrap: Wrap.TextWrapNone,
            bounds: {
                x: float32(x),
                y: float32(y),
                width: float32(width),
                height: float32(AppScale(18n))
            },
        }}
    />;
    <Progress
        session={app.ui.session}
        props={{
            bounds: {
                x: float32(x),
                y: float32(y + AppScale(18n)),
                width: float32(width),
                height: float32(AppScale(10n))
            },
            min: 0n,
            max: 1000n,
            value: s32(level * 1000.0),
        }}
    />;
    return audio_meter_height();
}
