import { ManualScreenNewOptions } from "manual_screen";
import { ManualScreenNewProgress } from "manual_screen";
// Authored UI composition; native application state remains in manual_screen.zi.
import { app_block_current_click } from "app_modal_state";
import { app_nav_desktop_rail_enabled } from "app_nav_state";
import { InnerBreeze } from "app_types";
import { CurrentApp } from "current_app";
import { GuidePagerPageFor, GuidePagerPolicy, GuidePagerPolicyFor } from "guide_pager";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { ColorFromPacked } from "kryon/drawing_props";
import { Rectangle } from "kryon/geometry";
import { PaintRoundedFill } from "kryon/paint_queue";
import { Swipe } from "kryon/swipe";
import { SwipeDirection, SwipeSpec } from "kryon/swipe_props";
import { TextAlign } from "kryon/text_align";
import { Wrap } from "kryon/text_props";
import { Button } from "kryon/tsx/button";
import { Text } from "kryon/tsx/text";
import { TitleBar } from "kryon/tsx/title_bar";
import { LocaleText } from "locale";
import {
    ManualGuideNav,
    ManualParagraphSpec,
    manual_screen_tutorial_max_width,
    manual_screen_tutorial_side_padding
} from "manual_screen";
import { AppFontSize, AppParagraphHeight, AppScale } from "metrics";
import { NativePresent } from "native_flags";
import { AppTextFromCString, FormatTwoNumberTemplate, FrameTextHold } from "text_buffers";
import { GuideFace } from "widgets";

export function ManualParagraphView(
    app: NativeRef<InnerBreeze>,
    paragraph: ManualParagraphSpec,
    x: s32,
    y: NativeRef<s32>
): void {
    if (!NativePresent(app) || !NativePresent(y) || paragraph.width <= 0n) {
        return;
    }
    let font = paragraph.font;
    if (font <= 0n) {
        font = AppFontSize();
    }
    let height = AppParagraphHeight(paragraph.text, paragraph.width, font, paragraph.line_gap);
    let current_y = nativeDeref(y);
    <Text
        session={app.ui.session}
        props={{
            bounds: {
                x: float32(x),
                y: float32(current_y),
                width: float32(paragraph.width),
                height: float32(height)
            },
            text: paragraph.text,
            size: font,
            wrap: Wrap.TextWrapAuto,
            align: paragraph.align
        }}
    />;
    nativeSet(y, nativeDeref(y) + height);
}

export function manual_screen_draw_guide_headerView(
    title: string,
    page: s32,
    page_count: s32,
    content_x: s32,
    y: NativeRef<s32>,
    content_w: s32
): void {
    let app = CurrentApp();
    if (!NativePresent(app) || !NativePresent(y) || page_count <= 0n) {
        return;
    }
    page = GuidePagerPageFor(page, page_count);
    let progress = ManualScreenNewProgress();
    if (
        !FormatTwoNumberTemplate(
            LocaleText("tutorial_step_progress"),
            page + 1n,
            page_count,
            nativeSlice(progress)
        )
    ) {
        return;
    }
    let progress_text = FrameTextHold(
        nativeRef(app.ui.frame_text),
        AppTextFromCString(nativeRef(nativeAt(progress, 0n)), 96n)
    );
    let title_h = AppScale(42n);
    let title_step_gap = AppScale(10n);
    let step_h = AppScale(24n);
    let current_y = nativeDeref(y);
    <Text
        session={app.ui.session}
        props={{
            bounds: {
                x: float32(content_x),
                y: float32(current_y),
                width: float32(content_w),
                height: float32(title_h)
            },
            text: title,
            wrap: Wrap.TextWrapNone,
            vertical_align: TextAlign.TextAlignCenter
        }}
    />;
    <Text
        session={app.ui.session}
        props={{
            bounds: {
                x: float32(content_x),
                y: float32(current_y + title_h + title_step_gap),
                width: float32(content_w),
                height: float32(step_h)
            },
            text: progress_text,
            wrap: Wrap.TextWrapNone
        }}
    />;
    nativeSet(y, nativeDeref(y) + title_h + title_step_gap + step_h + AppScale(16n));
}

export function manual_screen_draw_title_barView(
    app: NativeRef<InnerBreeze>,
    title: string,
    title_h: s32
): s32 {
    if (!NativePresent(app) || app_nav_desktop_rail_enabled(app) !== 0n) {
        return 0n;
    }
    const leading_label = LocaleText("back_button");
    let options = ManualScreenNewOptions();
    const result = <TitleBar
        session={app.ui.session}
        props={{
            title: title,
            height: title_h,
            bounds: { x: 0.0, y: 0.0, width: float32(app.ui.view_width), height: float32(title_h) },
            has_leading_action: true,
            leading_label: leading_label
        }}
        options={nativeSlice(options, 0n, 0n)}
    />;
    if (!result.clicked_leading) {
        return 0n;
    }
    app_block_current_click(app);
    return 1n;
}

export function manual_screen_guide_controlsView(
    app: NativeRef<InnerBreeze>,
    nav: ManualGuideNav
): GuidePagerPolicy {
    if (!NativePresent(app) || nav.page_count < 1n) {
        return { page: 0n, changed: false, closed: false, finished: false };
    }
    let page = GuidePagerPageFor(nav.page, nav.page_count);
    const swipe_spec: SwipeSpec = {
        bounds: {
            x: 0.0,
            y: float32(nav.content_y),
            width: float32(app.ui.view_width),
            height: float32(nav.content_h)
        },
        directions: u32(s32(SwipeDirection.SwipeHorizontal)),
        min_distance: float32(AppScale(48n)),
        axis_bias: 1.25,
        max_duration: 0.8
    };
    let swipe = Swipe(swipe_spec, app.manual_swipe, app.ui.manual_swipe_frame);
    app.manual_swipe = swipe.gesture;
    if (swipe.claim_pointer) {
        app.ui.manual_swipe_owner = true;
    }
    if (swipe.release_pointer) {
        app.ui.manual_swipe_owner = false;
    }
    if (swipe.capture_input || swipe.consume_release) {
        app_block_current_click(app);
    }
    let previous = app.ui.manual_previous || swipe.direction === SwipeDirection.SwipeRight;
    let next = app.ui.manual_next || swipe.direction === SwipeDirection.SwipeLeft;
    let finish = app.ui.manual_finish;
    let close_requested = app.ui.manual_close;
    let pad = AppScale(12n);
    let content_w = app.ui.view_width - manual_screen_tutorial_side_padding() * 2n;
    if (content_w > manual_screen_tutorial_max_width()) {
        content_w = manual_screen_tutorial_max_width();
    }
    let content_x = (app.ui.view_width - content_w) / 2n;
    let width = (content_w - pad) / 2n;
    let height = nav.h - pad * 2n;
    if (height > AppScale(48n)) {
        height = AppScale(48n);
    }
    if (!close_requested && width > 0n && height > 0n) {
        let footer: Rectangle = {
            x: 0.0,
            y: float32(nav.y),
            width: float32(app.ui.view_width),
            height: float32(nav.h)
        };
        let face = GuideFace(2n);
        PaintRoundedFill(
            app.ui.session,
            -1n,
            footer,
            0.0,
            4n,
            ColorFromPacked(face.value.background)
        );
        let button_y = nav.y + (nav.h - height) / 2n;
        const back_clicked = <Button
            session={app.ui.session}
            props={{
                id: nav.focus_id,
                bounds: {
                    x: float32(content_x),
                    y: float32(button_y),
                    width: float32(width),
                    height: float32(height)
                },
                label: LocaleText("back_button"),
                tone: ButtonTone.ButtonToneNeutral,
                emphasis: ButtonEmphasis.ButtonEmphasisSoft
            }}
        />;
        if (back_clicked) {
            if (page === 0n) {
                close_requested = true;
            } else {
                previous = true;
            }
        }
        let forward_label = LocaleText("next_button");
        if (page === nav.page_count - 1n) {
            forward_label = LocaleText("practice_start_button");
        }
        const forward_clicked = <Button
            session={app.ui.session}
            props={{
                id: nav.focus_id + 1n,
                bounds: {
                    x: float32(content_x + pad + width),
                    y: float32(button_y),
                    width: float32(width),
                    height: float32(height)
                },
                label: forward_label,
                tone: ButtonTone.ButtonToneAccent,
                emphasis: ButtonEmphasis.ButtonEmphasisFilled
            }}
        />;
        if (forward_clicked) {
            finish = true;
        }
    }
    if (finish && page < nav.page_count - 1n) {
        next = true;
        finish = false;
    }
    let policy = GuidePagerPolicyFor(
        page,
        nav.page_count,
        previous,
        next,
        close_requested,
        finish,
        true
    );
    if (policy.closed) {
        app_block_current_click(app);
        return policy;
    }
    if (policy.finished) {
        app_block_current_click(app);
        return policy;
    }
    if (policy.changed) {
        app.manual_scroll = 0n;
    }
    app.tutorial_step = policy.page;
    return policy;
}
