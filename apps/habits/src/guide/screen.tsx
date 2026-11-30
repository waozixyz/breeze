import * as Frames from "../model/frames.zi";
import * as Geometry from "./layout.zi";
import { Box } from "kryon/tsx/box";
import { Button } from "kryon/tsx/button";
import { Text } from "kryon/tsx/text";
import { DismissibleOverlay } from "kryon/tsx/overlay";
import { ArrowDirection } from "kryon/button";
import { IconType } from "kryon/icon";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { Wrap } from "kryon/text_props";
import { TextAlign } from "kryon/text_align";
import { TreePushScope, End } from "kryon/tree";

export function DrawGuide(): void {
    let frame = Frames.ReadGuide();
    if (frame.anchor.width <= 0.0 || frame.anchor.height <= 0.0) {
        return;
    }
    let layout = Geometry.LayoutFor(frame);
    if (layout.panel.width <= 0.0) {
        return;
    }
    let overlay = DismissibleOverlay({
        session: frame.session,
        props: {
            key: u64(83100n),
            bounds: layout.panel,
            view_width: s32(frame.viewport.x + frame.viewport.width),
            view_height: s32(frame.viewport.y + frame.viewport.height),
            dismiss_disabled: true
        }
    });
    if (overlay.node < 0n || overlay.panel_node < 0n) {
        return;
    }
    if (TreePushScope(frame.session, overlay.node)) {
        for (let index = s32(0n); index < 4n; index += s32(1)) {
            <Box session={frame.session} props={{
                key: u64(83101n + index),
                bounds: nativeAt(layout.bands, index),
                fill: frame.scrim
            }} />;
        }
        <Box session={frame.session} props={{
            bounds: layout.focus,
            radius: 8.0,
            border: frame.foreground
        }} />;
        End(frame.session);
    }
    if (!TreePushScope(frame.session, overlay.panel_node)) {
        return;
    }
    <Box session={frame.session} props={{
        bounds: layout.panel,
        fill: frame.surface,
        border: frame.border,
        radius: 18.0
    }} />;
    <Text session={frame.session} props={{
        text: frame.progress,
        bounds: layout.progress,
        size: frame.small_font,
        vertical_align: TextAlign.TextAlignCenter
    }} />;
    <Text session={frame.session} props={{
        text: frame.text,
        bounds: layout.paragraph,
        size: layout.font,
        wrap: Wrap.TextWrapAuto
    }} />;
    let close = Button({ session: frame.session, props: {
        id: 83110n,
        bounds: layout.close,
        label: Frames.Locale("close_button"),
        icon_type: s32(IconType.IconX),
        icon_only: true,
        circle: true,
        tone: ButtonTone.ButtonToneNeutral,
        emphasis: ButtonEmphasis.ButtonEmphasisSoft
    } });
    let previous = frame.step > 0n && Button({ session: frame.session, props: {
        id: 83111n,
        bounds: layout.previous,
        label: Frames.Locale("back_button"),
        arrow: true,
        direction: ArrowDirection.ArrowLeft,
        tone: ButtonTone.ButtonToneNeutral,
        emphasis: ButtonEmphasis.ButtonEmphasisSoft
    } });
    let next = Button({ session: frame.session, props: {
        id: 83112n,
        bounds: layout.next,
        label: frame.next,
        arrow: frame.step + 1n < Frames.HABITS_GUIDE_STEPS,
        direction: ArrowDirection.ArrowRight,
        tone: ButtonTone.ButtonToneAccent,
        emphasis: ButtonEmphasis.ButtonEmphasisFilled
    } });
    End(frame.session);
    let key = Frames.GuideKey();
    if (close || key === 1n) {
        Frames.DismissGuide();
    } else if (previous || key === 2n) {
        Frames.PreviousGuide();
    } else if (next || overlay.tapped || key === 3n) {
        Frames.AdvanceGuide();
    }
}
