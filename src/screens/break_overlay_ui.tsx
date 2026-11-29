import { BreakOverlayNewLockedLabel } from "break_overlay";
import { BreakOverlayNewTimeLabel } from "break_overlay";
import { BreakOverlayNewRects } from "break_overlay";
// Authored UI composition; native application state remains in break_overlay.zi.
import * as NativeText from "kryon/text";
import { InnerBreeze } from "app_types";
import {
    BREAK_OVERLAY_HABITS_CHIP_ID,
    BREAK_OVERLAY_POSTPONE_ID,
    BREAK_OVERLAY_REST_ID,
    BREAK_OVERLAY_SKIP_ID,
    break_overlay_action_bounds,
    break_overlay_panel,
    break_overlay_practice_chips,
    break_overlay_remaining_s
} from "break_overlay";
import { BreakIdleColor, BreakReminderLayout } from "break_reminder_layout";
import {
    BreakActive,
    BreakForce,
    BreakFormatDuration,
    BreakPostpone,
    BreakSkip
} from "break_rules";
import { BREAK_DAILY, BREAK_MICRO, BREAK_REST } from "break_types";
import { CurrentApp } from "current_app";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { Color, DarkenColor, StyleTokenColor } from "kryon/drawing_props";
import { Rectangle } from "kryon/geometry";
import { TextAlign } from "kryon/text_align";
import { TextHeight } from "kryon/text_measure";
import { Wrap } from "kryon/text_props";
import { Box } from "kryon/tsx/box";
import { Button } from "kryon/tsx/button";
import { Text } from "kryon/tsx/text";
import { LocaleText } from "locale";
import { AppScale, AppSmallFontSize, MetricsScale } from "metrics";
import { NativePresent } from "native_flags";
import { practice_label } from "practice_registry";
import { AppTextFromCString, FormatArg, FormatTemplate, FrameTextHold } from "text_buffers";

export function break_overlay_draw_bar(
    app: NativeRef<InnerBreeze>,
    x: s32,
    y: s32,
    w: s32,
    h: s32,
    fraction: s32
): void {
    let track = DarkenColor(StyleTokenColor("canvas"), 26n);
    let border = DarkenColor(StyleTokenColor("text"), 60n);
    let fill = BreakIdleColor();
    <Box
        session={app.ui.session}
        props={{
            bounds: { x: float32(x), y: float32(y), width: float32(w), height: float32(h) },
            fill: track,
            border: border
        }}
    />;
    let filled = ((w - 2n) * fraction) / 100n;
    if (filled > 0n) {
        <Box
            session={app.ui.session}
            props={{
                bounds: {
                    x: float32(x + 1n),
                    y: float32(y + 1n),
                    width: float32(filled),
                    height: float32(h - 2n)
                },
                fill: fill
            }}
        />;
    }
}

export function break_overlay_draw_practice_chips(
    app: NativeRef<InnerBreeze>,
    w: s32,
    h: s32
): void {
    let rects = BreakOverlayNewRects();
    let ids: [s32, s32, s32, s32, s32, s32] = [0n, 0n, 0n, 0n, 0n, 0n];
    let chips = break_overlay_practice_chips(
        app,
        w,
        h,
        nativeRef(nativeAt(rects, 0n)),
        nativeRef(nativeAt(ids, 0n))
    );
    if (chips <= 0n) {
        return;
    }
    let chip_fill = DarkenColor(StyleTokenColor("canvas"), 18n);
    let chip_border = StyleTokenColor("border");
    {
        let i: s32 = s32(0n);
        while (i < chips) {
            let r: Rectangle = nativeAt(rects, i);
            <Box
                session={app.ui.session}
                props={{
                    bounds: r,
                    fill: chip_fill,
                    border: chip_border,
                    radius: float32(AppScale(8n))
                }}
            />;
            let label: string =
                nativeAt(ids, i) === BREAK_OVERLAY_HABITS_CHIP_ID
                    ? LocaleText("tab_habits")
                    : practice_label(nativeAt(ids, i));
            <Text
                session={CurrentApp().ui.session}
                props={{
                    bounds: r,
                    text: label,
                    size: AppSmallFontSize(),
                    align: TextAlign.TextAlignCenter,
                    vertical_align: TextAlign.TextAlignCenter,
                    wrap: Wrap.TextWrapNone
                }}
            />;
            i = i + 1n;
        }
    }
}

export function break_overlay_draw_sized(app: NativeRef<InnerBreeze>, w: s32, h: s32): void {
    if (!NativePresent(app)) {
        return;
    }
    let t = BreakActive(app.breaks);
    if (t < 0n) {
        return;
    }
    let timer = nativeRef(nativeAt(app.breaks.timers, t));
    let panel = break_overlay_panel(w, h);
    let panel_w = s32(panel.width);
    let panel_x = s32(panel.x);
    let panel_y = s32(panel.y);
    let activity = app.break_input_active !== 0n && timer.duration_s > 0n;
    let border: Color = activity
        ? StyleTokenColor("danger")
        : DarkenColor(StyleTokenColor("text"), 62n);
    let fill = DarkenColor(StyleTokenColor("canvas"), 12n);
    <Box
        session={app.ui.session}
        props={{
            bounds: panel,
            fill: fill,
            border: border
        }}
    />;
    let title_font: s32 = AppScale(NativeText.Text20);
    let body_font: s32 = AppScale(NativeText.Text16);
    let title: string = "";
    let body: string = "";
    if (t === BREAK_REST) {
        title = LocaleText("break_rest_title");
    } else if (t === BREAK_DAILY) {
        title = LocaleText("break_daily_title");
    } else {
        title = LocaleText("break_micro_title");
    }
    if (t === BREAK_REST) {
        body = LocaleText("break_rest_body");
    } else if (t === BREAK_DAILY) {
        body = LocaleText("break_daily_body");
    } else {
        body = LocaleText("break_micro_body");
    }
    let title_bounds: Rectangle = {
        x: float32(panel_x),
        y: float32(panel_y + AppScale(14n)),
        width: float32(panel_w),
        height: 0.0
    };
    let title_props: NativeText.Props = {};
    title_props.bounds = title_bounds;
    title_props.text = title;
    title_props.size = title_font;
    title_props.align = TextAlign.TextAlignCenter;
    title_props.vertical_align = TextAlign.TextAlignCenter;
    title_props.wrap = Wrap.TextWrapAuto;
    title_bounds.height = float32(TextHeight(CurrentApp().ui.session, title_props));
    title_props.bounds = title_bounds;
    <Text session={CurrentApp().ui.session} props={title_props} />;
    let remaining = break_overlay_remaining_s(app, t);
    let reminder_bottom: s32 = s32(title_bounds.y) + s32(title_bounds.height);
    if (timer.duration_s > 0n) {
        let time_text = BreakFormatDuration(remaining);
        let time_label = BreakOverlayNewTimeLabel();
        let time_args: [FormatArg] = [
            {
                text: AppTextFromCString(
                    nativeRef(nativeAt(time_text.bytes, 0n)),
                    time_text.count + 1n
                ),
                is_text: true
            }
        ];
        FormatTemplate(
            LocaleText("break_time_remaining"),
            nativeSlice(time_args),
            nativeSlice(time_label)
        );
        let remaining_label = FrameTextHold(
            nativeRef(app.ui.frame_text),
            AppTextFromCString(nativeRef(nativeAt(time_label, 0n)), s32(time_label.count))
        );
        let reminder_bounds: Rectangle = {
            x: float32(panel_x + AppScale(24n)),
            y: title_bounds.y + float32(s32(title_bounds.height) + AppScale(4n)),
            width: float32(panel_w - AppScale(48n)),
            height: 0.0
        };
        let reminder_props: NativeText.Props = {};
        reminder_props.bounds = reminder_bounds;
        reminder_props.text = remaining_label;
        reminder_props.size = body_font;
        reminder_props.align = TextAlign.TextAlignCenter;
        reminder_props.vertical_align = TextAlign.TextAlignCenter;
        reminder_props.wrap = Wrap.TextWrapAuto;
        let reminder_layout = BreakReminderLayout(
            reminder_bounds,
            TextHeight(CurrentApp().ui.session, reminder_props),
            MetricsScale()
        );
        let bar_height = AppScale(5n);
        reminder_props.bounds = reminder_layout.text;
        <Text session={CurrentApp().ui.session} props={reminder_props} />;
        let fraction = (timer.idle_s * 100n) / timer.duration_s;
        if (fraction > 100n) {
            fraction = 100n;
        }
        break_overlay_draw_bar(
            app,
            s32(reminder_layout.bar.x),
            s32(reminder_layout.bar.y),
            s32(reminder_layout.bar.width),
            bar_height,
            fraction
        );
        reminder_bottom = s32(reminder_layout.bar.y) + bar_height;
    }
    let body_y = reminder_bottom + AppScale(12n);
    let body_w = panel_w - AppScale(48n);
    let body_props: NativeText.Props = {};
    body_props.bounds = {
        x: float32(panel_x + AppScale(24n)),
        y: float32(body_y),
        width: float32(body_w),
        height: 0.0
    };
    body_props.text = body;
    body_props.size = body_font;
    body_props.align = TextAlign.TextAlignCenter;
    body_props.wrap = Wrap.TextWrapAuto;
    let body_h = TextHeight(CurrentApp().ui.session, body_props);
    body_props.bounds.height = float32(body_h);
    <Text
        session={app.ui.session}
        props={{
            bounds: body_props.bounds,
            text: body_props.text,
            size: body_props.size,
            align: body_props.align,
            wrap: body_props.wrap
        }}
    />;
    if (activity) {
        <Text
            session={CurrentApp().ui.session}
            props={{
                bounds: {
                    x: body_props.bounds.x,
                    y: body_props.bounds.y + body_props.bounds.height + float32(AppScale(6n)),
                    width: body_props.bounds.width,
                    height: float32(AppScale(22n))
                },
                text: LocaleText("break_stay_idle_note"),
                size: AppSmallFontSize(),
                align: TextAlign.TextAlignCenter,
                vertical_align: TextAlign.TextAlignCenter,
                wrap: Wrap.TextWrapNone
            }}
        />;
    }
    let locked = timer.lock_buttons_s > 0n;
    if (timer.show_postpone !== 0n) {
        let bounds = break_overlay_action_bounds(panel, timer, t, BREAK_OVERLAY_POSTPONE_ID);
        if (locked) {
            let locked_label = BreakOverlayNewLockedLabel();
            let lock_args: [FormatArg] = [{ number: timer.lock_buttons_s }];
            FormatTemplate(
                LocaleText("break_lock_note"),
                nativeSlice(lock_args),
                nativeSlice(locked_label)
            );
            let lock_text = FrameTextHold(
                nativeRef(app.ui.frame_text),
                AppTextFromCString(nativeRef(nativeAt(locked_label, 0n)), s32(locked_label.count))
            );
            <Text
                session={CurrentApp().ui.session}
                props={{
                    bounds: bounds,
                    text: lock_text,
                    wrap: Wrap.TextWrapNone,
                    align: TextAlign.TextAlignCenter,
                    vertical_align: TextAlign.TextAlignCenter
                }}
            />;
        } else {
            if (
                Button({
                    session: CurrentApp().ui.session,
                    props: {
                        id: BREAK_OVERLAY_POSTPONE_ID,
                        label: LocaleText("break_postpone_button"),
                        bounds: bounds,
                        tone: ButtonTone.ButtonToneNeutral,
                        emphasis: ButtonEmphasis.ButtonEmphasisSoft
                    }
                })
            ) {
                app.breaks = BreakPostpone(app.breaks, t);
                return;
            }
        }
    }
    if (timer.show_skip !== 0n && !locked) {
        if (
            Button({
                session: CurrentApp().ui.session,
                props: {
                    id: BREAK_OVERLAY_SKIP_ID,
                    label: LocaleText("break_skip_button"),
                    bounds: break_overlay_action_bounds(panel, timer, t, BREAK_OVERLAY_SKIP_ID),
                    tone: ButtonTone.ButtonToneNeutral,
                    emphasis: ButtonEmphasis.ButtonEmphasisSoft
                }
            })
        ) {
            app.breaks = BreakSkip(app.breaks, t);
            return;
        }
    }
    if (t === BREAK_MICRO) {
        if (
            Button({
                session: CurrentApp().ui.session,
                props: {
                    id: BREAK_OVERLAY_REST_ID,
                    label: LocaleText("break_rest_now_button"),
                    bounds: break_overlay_action_bounds(panel, timer, t, BREAK_OVERLAY_REST_ID),
                    tone: ButtonTone.ButtonToneNeutral,
                    emphasis: ButtonEmphasis.ButtonEmphasisSoft
                }
            })
        ) {
            app.breaks = BreakForce(app.breaks, BREAK_REST);
            return;
        }
    }
    break_overlay_draw_practice_chips(app, w, h);
}
