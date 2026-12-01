import { ResolvedModal } from "kryon/tsx/modal";
import { Scroll } from "kryon/tsx/scroll";
// Authored UI composition; native application state remains in astral_projection_pages.zi.
import * as NativeLayout from "kryon/layout";
import * as NativeModal from "kryon/modal";
import * as NativeScroll from "kryon/scroll";
import * as State_astral_projection from "astral_projection";
import { InnerBreeze } from "app_types";
import {
    AstralCatalogueLoad,
    AstralLegacyAvailable,
    AstralSelection,
    AstralStartSelected,
    AstralText
} from "astral_projection";
import {
    AstralManualClose,
    AstralParagraphHeight,
    NewDurations,
    NewHeights
} from "astral_projection_pages";
import { AstralPreviewDraw } from "astral_scene_view";
import { ButtonTone } from "kryon/control_props";
import { Rectangle } from "kryon/geometry";
import { Wrap } from "kryon/text_props";
import { Button } from "kryon/tsx/button";
import { Text } from "kryon/tsx/text";
import { LocaleText } from "locale";
import { AppFontSize, AppScale, AppSmallFontSize, MetricsScale } from "metrics";
import { NativePresent } from "native_flags";
import { PracticeManualDraw } from "practice_manual_host";
import { save_settings } from "practice_settings_host";
import { PRACTICE_MANUAL_CLOSE, PRACTICE_MANUAL_START } from "practices/practice_types";
import { TextFromCString } from "std/byte_text_linux";
import { TextUntilNul } from "std/text_buffer";
import { AppCopyText, FormatNumberTemplate, FrameTextSave, FrameTextRead } from "text_buffers";

export function AstralManualDrawView(app: NativeRef<InnerBreeze>): void {
    if (!NativePresent(app)) {
        return;
    }
    if (app.modal.active === 0n && AstralLegacyAvailable()) {
        let action = PracticeManualDraw(app);
        if (action === PRACTICE_MANUAL_CLOSE) {
            AstralManualClose(app, 0n);
        } else if (action === PRACTICE_MANUAL_START) {
            AstralStartSelected(app, true);
        }
        return;
    }
    let available = AstralCatalogueLoad();
    const key = NativeLayout.KeyHash("astral/start-modal");
    const title = LocaleText("exercise_astral_projection");
    const width = AppScale(760n);
    let height = app.ui.view_height - AppScale(32n);
    if (height > AppScale(840n)) {
        height = AppScale(840n);
    }
    const scale = MetricsScale();
    const right_label = LocaleText("close_button");
    const frame = <ResolvedModal
        session={app.ui.session}
        props={{
            key: key,
            title: title,
            width: width,
            height: height,
            scale: scale,
            has_right_action: true,
            right_label: right_label,
            right_image: {
                asset_path: "icons/ui.webp",
                alt_text: right_label,
                source: { x: 448.0, y: 384.0, width: 64.0, height: 64.0 }
            }
        }}
        children={(frame: NativeModal.ModalFrameResult): void => {
            let content = frame.layout.content;
            let left = s32(content.x);
            let width = s32(content.width);
            let top = s32(content.y);
            let bottom = s32(content.y + content.height) - AppScale(52n);
            if (width <= 0n || bottom <= top) {
                return;
            }
            if (!available) {
                <Text
                    session={app.ui.session}
                    props={{
                        text: LocaleText("astral_content_unavailable"),
                        bounds: {
                            x: content.x,
                            y: content.y,
                            width: content.width,
                            height: content.height
                        },
                        size: AppFontSize(),
                        wrap: Wrap.TextWrapAuto
                    }}
                />;
                return;
            }
            if (State_astral_projection.astral_content_error) {
                let message = LocaleText("astral_content_unavailable");
                let height = AstralParagraphHeight(app, message, width);
                <Text
                    session={app.ui.session}
                    props={{
                        text: message,
                        bounds: {
                            x: content.x,
                            y: content.y,
                            width: content.width,
                            height: float32(height)
                        },
                        size: AppFontSize(),
                        wrap: Wrap.TextWrapAuto
                    }}
                />;
                top = top + (height + AppScale(12n));
            }
            let pad = AppScale(16n);
            let selected = AstralSelection(app);
            let preview_height = AppScale(112n);
            if (bottom - top < AppScale(280n)) {
                preview_height = AppScale(64n);
            }
            if (bottom - top >= preview_height + AppScale(72n)) {
                AstralPreviewDraw(
                    app.ui.session,
                    selected,
                    {
                        x: float32(left),
                        y: float32(top),
                        width: float32(width),
                        height: float32(preview_height)
                    },
                    app.dark_mode !== 0n,
                    NativeLayout.KeyHash("astral/preview"),
                    AstralText(
                        TextFromCString(
                            nativeRef(
                                nativeAt(
                                    nativeAt(
                                        State_astral_projection.astral_catalogue.practices,
                                        selected
                                    ).title_key,
                                    0n
                                )
                            )
                        )
                    )
                );
                top = top + preview_height;
            }
            let showing_guide = app.tutorial_step === 1n;
            let heights = NewHeights();
            let durations = NewDurations();
            let total: s32 = s32(0n);
            for (
                let index = s32(0n);
                index < State_astral_projection.astral_catalogue.count;
                index += s32(1)
            ) {
                let row = nativeAt(State_astral_projection.astral_catalogue.practices, index);
                let title_height = AstralParagraphHeight(
                    app,
                    AstralText(TextFromCString(nativeRef(nativeAt(row.title_key, 0n)))),
                    width - pad * 2n
                );
                let description_height = AstralParagraphHeight(
                    app,
                    AstralText(TextFromCString(nativeRef(nativeAt(row.description_key, 0n)))),
                    width - pad * 2n
                );
                nativeSet(heights, index, title_height + description_height + AppScale(72n));
                total = total + (nativeAt(heights, index) + AppScale(12n));
            }
            {
                let guide_range = FrameTextSave(
                    nativeRef(app.ui.frame_text),
                    AstralText(
                        TextFromCString(
                            nativeRef(
                                nativeAt(
                                    nativeAt(
                                        State_astral_projection.astral_catalogue.practices,
                                        selected
                                    ).guide_key,
                                    0n
                                )
                            )
                        )
                    )
                );
                let guide_h = AstralParagraphHeight(
                    app,
                    FrameTextRead(nativeRef(app.ui.frame_text), guide_range),
                    width
                );
                if (showing_guide) {
                    total = guide_h + AppScale(24n);
                }
                if (!showing_guide && State_astral_projection.astral_reveal_selection) {
                    nativeDeref(app).manual_scroll = 0n;
                    for (let index = s32(0n); index < selected; index += s32(1)) {
                        nativeDeref(app).manual_scroll =
                            app.manual_scroll + (nativeAt(heights, index) + AppScale(12n));
                    }
                    nativeSet(nativeRef(State_astral_projection.astral_reveal_selection), false);
                }
                const scrolled = <Scroll
                    session={app.ui.session}
                    props={{
                        key: NativeLayout.KeyHash("astral/selection"),
                        bounds: {
                            x: float32(left),
                            y: float32(top + AppScale(12n)),
                            width: float32(width),
                            height: float32(bottom - top - AppScale(24n))
                        },
                        content_height: total,
                        scroll_offset: app.manual_scroll
                    }}
                    children={(scrolled: NativeScroll.ScrollResult): void => {
                        nativeDeref(app).manual_scroll = scrolled.scroll_offset;
                        let y = s32(scrolled.content.y);
                        if (!showing_guide) {
                            for (
                                let index = s32(0n);
                                index < State_astral_projection.astral_catalogue.count;
                                index += s32(1)
                            ) {
                                let row = nativeAt(
                                    State_astral_projection.astral_catalogue.practices,
                                    index
                                );
                                let title_range = FrameTextSave(
                                    nativeRef(app.ui.frame_text),
                                    AstralText(
                                        TextFromCString(nativeRef(nativeAt(row.title_key, 0n)))
                                    )
                                );
                                let description_range = FrameTextSave(
                                    nativeRef(app.ui.frame_text),
                                    AstralText(
                                        TextFromCString(
                                            nativeRef(nativeAt(row.description_key, 0n))
                                        )
                                    )
                                );
                                let selected_row = false;
                                {
                                    let title = FrameTextRead(
                                        nativeRef(app.ui.frame_text),
                                        title_range
                                    );
                                    let description = FrameTextRead(
                                        nativeRef(app.ui.frame_text),
                                        description_range
                                    );
                                    let card: Rectangle = {
                                        x: float32(left),
                                        y: float32(y),
                                        width: float32(width),
                                        height: float32(
                                            AstralParagraphHeight(app, title, width - pad * 2n) +
                                                AppScale(24n)
                                        )
                                    };
                                    const clicked_row = <Button
                                        session={app.ui.session}
                                        props={{
                                            key:
                                                NativeLayout.KeyHash("astral/exercise") +
                                                u64(index),
                                            bounds: card,
                                            selected: index === selected,
                                            tone:
                                                index === selected
                                                    ? ButtonTone.ButtonToneAccent
                                                    : ButtonTone.ButtonToneNeutral,
                                            label: title,
                                            fit_content: true
                                        }}
                                    />;
                                    selected_row = clicked_row;
                                    let title_h = AstralParagraphHeight(
                                        app,
                                        title,
                                        width - pad * 2n
                                    );
                                    <Text
                                        session={app.ui.session}
                                        props={{
                                            text: description,
                                            bounds: {
                                                x: float32(left + pad),
                                                y: float32(y + title_h + AppScale(24n)),
                                                width: float32(width - pad * 2n),
                                                height: float32(
                                                    AstralParagraphHeight(
                                                        app,
                                                        description,
                                                        width - pad * 2n
                                                    )
                                                )
                                            },
                                            size: AppFontSize(),
                                            wrap: Wrap.TextWrapAuto
                                        }}
                                    />;
                                }
                                if (selected_row) {
                                    AppCopyText(
                                        TextFromCString(nativeRef(nativeAt(row.id, 0n))),
                                        nativeSlice(app.astral_projection_exercise)
                                    );
                                    save_settings(app);
                                    nativeSet(nativeRef(State_astral_projection.astral_content_error), false);
                                }
                                FormatNumberTemplate(
                                    LocaleText("practice_home_minutes"),
                                    row.duration / 60n,
                                    nativeSlice(nativeAt(durations, index))
                                );
                                <Text
                                    session={app.ui.session}
                                    props={{
                                        text: TextUntilNul(nativeSlice(nativeAt(durations, index))),
                                        bounds: {
                                            x: float32(left + pad),
                                            y: float32(
                                                y + nativeAt(heights, index) - AppScale(32n)
                                            ),
                                            width: float32(width - pad * 2n),
                                            height: float32(AppScale(28n))
                                        },
                                        size: AppSmallFontSize()
                                    }}
                                />;
                                y = y + (nativeAt(heights, index) + AppScale(12n));
                            }
                        } else {
                            <Text
                                session={app.ui.session}
                                props={{
                                    text: FrameTextRead(nativeRef(app.ui.frame_text), guide_range),
                                    bounds: {
                                        x: float32(left),
                                        y: float32(y + AppScale(12n)),
                                        width: float32(width),
                                        height: float32(guide_h)
                                    },
                                    size: AppFontSize(),
                                    wrap: Wrap.TextWrapAuto
                                }}
                            />;
                        }
                    }}
                />;
                if (!scrolled.opened) {
                    nativeDeref(app).manual_scroll = scrolled.scroll_offset;
                }
            }
            let gap = AppScale(12n);
            let button_w = (width - gap) / 2n;
            const clicked_guide = <Button
                session={app.ui.session}
                props={{
                    key: NativeLayout.KeyHash("astral/guide"),
                    bounds: {
                        x: float32(left),
                        y: float32(bottom),
                        width: float32(button_w),
                        height: float32(AppScale(52n))
                    },
                    label: LocaleText(showing_guide ? "back_button" : "practice_manual_button")
                }}
            />;
            if (clicked_guide) {
                nativeDeref(app).tutorial_step = showing_guide ? 0n : 1n;
                nativeDeref(app).manual_scroll = 0n;
                nativeSet(nativeRef(State_astral_projection.astral_reveal_selection), showing_guide);
            }
            const clicked_start = <Button
                session={app.ui.session}
                props={{
                    key: NativeLayout.KeyHash("astral/start-selected"),
                    bounds: {
                        x: float32(left + button_w + gap),
                        y: float32(bottom),
                        width: float32(button_w),
                        height: float32(AppScale(52n))
                    },
                    label: LocaleText("practice_start_button"),
                    fit_content: true
                }}
            />;
            if (clicked_start) {
                AstralStartSelected(app, false);
            }
        }}
    />;
    if (frame.dismissed || frame.right_clicked) {
        AstralManualClose(app, 0n);
        return;
    }
}
