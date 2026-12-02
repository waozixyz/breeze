import { ArrowDirection } from "kryon/button";
// Authored UI composition; native application state remains in widgets.zi.
import * as NativeText from "kryon/text";
import * as NativeToolbar from "kryon/toolbar";
import * as State_widgets from "widgets";
import { ActionIcon, GuideOverlayProps, GuideOverlayResult, IconRowRequest } from "app_types";
import { CurrentApp } from "current_app";
import {
    GuideLayoutFor,
    GuideMetricsFor,
    GuidePolicyFor,
    GuideScrimFor,
    GuideStepFor,
    GuideTapFor
} from "guide";
import { Opacity } from "kryon/color_props";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { ColorFromPacked } from "kryon/drawing_props";
import { Rectangle } from "kryon/geometry";
import { IconType } from "kryon/icon";
import { PaintRoundedFill, PaintRoundedOutline } from "kryon/paint_queue";
import { SessionValid } from "kryon/session";
import { StyleKindGuide } from "kryon/style_sheet";
import { TextAlign } from "kryon/text_align";
import { Wrap } from "kryon/text_props";
import { End, TreePushScope } from "kryon/tree";
import { Button } from "kryon/tsx/button";
import { Image } from "kryon/tsx/image";
import { DismissibleOverlay } from "kryon/tsx/overlay";
import { Text } from "kryon/tsx/text";
import { LocaleText } from "locale";
import {
    LUMI_GUIDE_SHEET,
    LumiGuideFrame,
    LumiGuideRequest,
    LumiGuideReveal,
    LumiGuideShown,
    LumiGuideStop,
    LumiGuideToggleMuted
} from "lumi_guide";
import { AppFitFontSize, AppScale, AppSmallFontSize, MetricsScale } from "metrics";
import { NativePresent } from "native_flags";
import {
    ActionImage,
    ActionLabel,
    GuideFace,
    GuideLumiOrigin,
    GuidePageLabel,
    GuideProgressDots,
    GuideRoundedScrimCorners,
    GuideStepGeometryFor,
    GuideOverlayStepAt,
    PracticeControlRowLayout,
    PracticeControlActionAt
} from "widgets";

export function GuideOverlayView(guide: GuideOverlayProps): GuideOverlayResult {
    let result: GuideOverlayResult = { closed: 0n, finished: 0n, changed: 0n, step: 0n };
    let app = CurrentApp();
    if (
        app === null ||
        !SessionValid(app.ui.session) ||
        !NativePresent(guide.steps) ||
        guide.count <= 0n ||
        !NativePresent(guide.step)
    ) {
        return result;
    }
    let session = app.ui.session;
    let width = guide.view_width;
    let height = guide.view_height;
    if (width <= 0n) {
        width = app.ui.view_width;
    }
    if (height <= 0n) {
        height = app.ui.view_height;
    }
    let step = GuideStepFor(nativePtrDeref(guide.step!), guide.count);
    const current = GuideOverlayStepAt(nativeRef(nativePtrDeref(guide.steps!)), step);
    const anchor = current.anchor;
    if (anchor.width <= 0.0 || anchor.height <= 0.0) {
        return result;
    }
    let panel = GuideFace(2n);
    let metrics = GuideMetricsFor(
        MetricsScale(),
        panel,
        GuideFace(24n),
        GuideFace(6n),
        GuideFace(17n),
        GuideFace(15n)
    );
    if (metrics.button_size < AppScale(44n)) {
        metrics.button_size = AppScale(44n);
    }
    if (metrics.close_size < AppScale(44n)) {
        metrics.close_size = AppScale(44n);
    }
    if (metrics.pad < AppScale(16n)) {
        metrics.pad = AppScale(16n);
    }
    if (metrics.anchor_padding < AppScale(12n)) {
        metrics.anchor_padding = AppScale(12n);
    }
    let geometry = GuideStepGeometryFor(guide, step, width, height, metrics);
    let tip = geometry.place.tip;
    const text = current.text;
    let layout = GuideLayoutFor(
        tip,
        geometry.text_width,
        geometry.text_height,
        step,
        guide.count,
        metrics
    );
    nativeSet(nativeRef(State_widgets.guide_layout), layout);
    let lumi_request: LumiGuideRequest = {
        voice: current.voice,
        text: text,
        place: geometry.place,
        anchor: anchor,
        origin: { x: 0.0, y: 0.0 }
    };
    if (!LumiGuideShown()) {
        lumi_request.origin = GuideLumiOrigin(guide, step, width, height, metrics, geometry);
    }
    let lumi = LumiGuideFrame(app, lumi_request);
    const overlay = <DismissibleOverlay
        session={session}
        props={{ key: 83100n, bounds: tip, view_width: width, view_height: height, dismiss_disabled: true }}
    />;
    if (overlay.node < 0n || overlay.panel_node < 0n) {
        return result;
    }
    let scrim = GuideScrimFor(width, height, anchor, metrics);
    let scrim_face = GuideFace(19n);
    let scrim_color = ColorFromPacked(
        Opacity(scrim_face.value.background, scrim_face.value.opacity)
    );
    PaintRoundedFill(session, overlay.node, scrim.top, 0.0, 4n, scrim_color);
    PaintRoundedFill(session, overlay.node, scrim.bottom, 0.0, 4n, scrim_color);
    PaintRoundedFill(session, overlay.node, scrim.left, 0.0, 4n, scrim_color);
    PaintRoundedFill(session, overlay.node, scrim.right, 0.0, 4n, scrim_color);
    GuideRoundedScrimCorners(session, overlay.node, scrim, scrim_color);
    let focus: Rectangle = {
        x: scrim.left.width,
        y: scrim.top.height,
        width: scrim.right.x - scrim.left.width,
        height: scrim.bottom.y - scrim.top.height
    };
    let focus_radius = float32(AppScale(12n));
    if (focus_radius > focus.height / 2.0) {
        focus_radius = focus.height / 2.0;
    }
    if (focus_radius > focus.width / 2.0) {
        focus_radius = focus.width / 2.0;
    }
    let ink = ColorFromPacked(GuideFace(24n).value.foreground);
    PaintRoundedOutline(
        session,
        overlay.node,
        focus,
        focus_radius,
        12n,
        float32(metrics.anchor_stroke),
        ink
    );
    let panel_color = ColorFromPacked(Opacity(panel.value.background, panel.value.opacity));
    let panel_radius = panel.value.radius;
    if (panel_radius < float32(AppScale(18n))) {
        panel_radius = float32(AppScale(18n));
    }
    PaintRoundedFill(session, overlay.panel_node, tip, panel_radius, 16n, panel_color);
    if (panel.value.border_width > 0.0) {
        PaintRoundedOutline(
            session,
            overlay.panel_node,
            tip,
            panel_radius,
            16n,
            panel.value.border_width,
            ColorFromPacked(panel.value.border)
        );
    }
    if (!TreePushScope(session, overlay.panel_node)) {
        return result;
    }
    let title = GuidePageLabel(app, step, guide.count);
    let voice_control = app.guide_narration_enabled !== 0n;
    let title_controls: s32 = voice_control ? 2n : 1n;
    let title_width =
        tip.width -
        float32(metrics.pad * 2n + (metrics.close_size + metrics.nav_gap) * title_controls);
    <Text
        session={session}
        props={{
            text: title,
            bounds: {
                x: tip.x + float32(metrics.pad),
                y: tip.y + float32(metrics.pad),
                width: title_width,
                height: float32(metrics.close_size)
            },
            size: AppFitFontSize(title, s32(title_width), AppScale(NativeText.Text16), AppSmallFontSize()),
            wrap: Wrap.TextWrapNone,
            vertical_align: TextAlign.TextAlignCenter,
            style_kind: StyleKindGuide()
        }}
    />;
    <Text
        session={session}
        props={{
            text: text,
            bounds: layout.text,
            size: geometry.font,
            wrap: Wrap.TextWrapAuto,
            style_kind: StyleKindGuide(),
            typing: lumi.typed < lumi.characters,
            typed: lumi.typed
        }}
    />;
    GuideProgressDots(
        session,
        overlay.panel_node,
        tip,
        layout.controls_y,
        metrics.button_size,
        metrics.pad,
        step,
        guide.count,
        ink,
        ColorFromPacked(panel.value.border)
    );
    let previous = guide.previous_requested;
    let next = guide.next_requested;
    let close = guide.close_requested;
    const close_label = LocaleText("close_button");
    const close_image = ActionImage(ActionIcon.IconClose, close_label);
    const clicked_close = <Button
        session={session}
        props={{
            id: 83110n,
            bounds: layout.close_button,
            label: close_label,
            image: close_image,
            icon_only: true,
            circle: true,
            tone: ButtonTone.ButtonToneNeutral,
            emphasis: ButtonEmphasis.ButtonEmphasisSoft
        }}
    />;
    if (clicked_close) {
        close = true;
    }
    if (voice_control) {
        let bounds = layout.close_button;
        bounds.x = bounds.x - float32(metrics.close_size + metrics.nav_gap);
        let voice_label =
            app.guide_narration_muted !== 0n ? "guide_voice_unmute" : "guide_voice_mute";
        let voice_icon =
            app.guide_narration_muted !== 0n ? IconType.IconSound0 : IconType.IconSound3;
        const clicked_voice = <Button
            session={session}
            props={{
                id: 83113n,
                bounds: bounds,
                label: LocaleText(voice_label),
                icon_type: s32(voice_icon),
                icon_only: true,
                circle: true,
                tone: ButtonTone.ButtonToneNeutral,
                emphasis: ButtonEmphasis.ButtonEmphasisSoft
            }}
        />;
        if (clicked_voice) {
            LumiGuideToggleMuted(app);
        }
    }
    if (step > 0n) {
        const clicked_back = <Button
            session={session}
            props={{
                id: 83111n,
                bounds: layout.back_button,
                label: LocaleText("back_button"),
                arrow: true,
                direction: ArrowDirection.ArrowLeft,
                icon_only: true,
                circle: true,
                tone: ButtonTone.ButtonToneNeutral,
                emphasis: ButtonEmphasis.ButtonEmphasisSoft
            }}
        />;
        if (clicked_back) {
            previous = true;
        }
    }
    let next_label = LocaleText("next_button");
    let next_image = close_image;
    next_image.asset_path = "";
    if (layout.finish) {
        next_label = LocaleText("practice_start_button");
        next_image = ActionImage(ActionIcon.IconCheck, next_label);
    }
    const clicked_next = <Button
        session={session}
        props={{
            id: 83112n,
            bounds: layout.next_button,
            label: next_label,
            image: next_image,
            arrow: !layout.finish,
            direction: ArrowDirection.ArrowRight,
            icon_only: true,
            circle: true,
            tone: ButtonTone.ButtonToneAccent,
            emphasis: ButtonEmphasis.ButtonEmphasisFilled
        }}
    />;
    if (clicked_next) {
        next = true;
    }
    End(session);
    if (lumi.visible && TreePushScope(session, overlay.node)) {
        <Image
            session={session}
            props={{
                asset_path: LUMI_GUIDE_SHEET,
                alt_text: "Lumi",
                bounds: lumi.bounds,
                source: lumi.source,
                smooth: true
            }}
        />;
        End(session);
    }
    let tap = GuideTapFor(lumi.typed, lumi.characters, overlay.tapped);
    if (tap.reveal) {
        LumiGuideReveal();
    }
    if (tap.next) {
        next = true;
    }
    let policy = GuidePolicyFor(step, guide.count, previous, next, close);
    if (policy.closed || policy.finished) {
        LumiGuideStop();
    }
    nativePtrSet(guide.step!, policy.step);
    result.step = policy.step;
    result.changed = policy.changed ? 1n : 0n;
    result.closed = policy.closed ? 1n : 0n;
    result.finished = policy.finished ? 1n : 0n;
    return result;
}

export function PracticeControlRowView(row: IconRowRequest): NativeToolbar.IconRowResult {
    let result: NativeToolbar.IconRowResult = { clicked_index: -1n, y: 0n, button_width: 0n };
    let app = CurrentApp();
    if (
        app === null ||
        !SessionValid(app.ui.session) ||
        !NativePresent(row.items) ||
        row.count <= 0n
    ) {
        return result;
    }
    const layout = PracticeControlRowLayout(row);
    result.y = layout.y;
    result.button_width = layout.button_width;
    let index: s32 = s32(0n);
    while (index < row.count) {
        const action = PracticeControlActionAt(nativeRef(nativePtrDeref(row.items!)), index);
        const label = ActionLabel(action.icon);
        const clicked = <Button
            session={app.ui.session}
            props={{
                id: s32(83000n) + index,
                bounds: NativeToolbar.BottomIconRowButtonBoundsFor(layout, index),
                label: label,
                image: ActionImage(action.icon, label),
                icon_only: true,
                tone: ButtonTone.ButtonToneNeutral,
                emphasis: ButtonEmphasis.ButtonEmphasisSoft,
                disabled: action.disabled
            }}
        />;
        if (clicked) {
            result.clicked_index = index;
        }
        index = index + 1n;
    }
    return result;
}
