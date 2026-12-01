import { ResolvedModal } from "kryon/tsx/modal";
import { Scroll } from "kryon/tsx/scroll";
// Authored UI composition; native application state remains in profile_image_picker.zi.
import * as NativeModal from "kryon/modal";
import * as NativeScroll from "kryon/scroll";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { Session } from "kryon/session";
import { Button } from "kryon/tsx/button";
import { Image } from "kryon/tsx/image";
import { LocaleText } from "locale";
import { AppScale, MetricsScale } from "metrics";
import {
    ProfileImagePickerProps,
    ProfileImagePickerResult,
    ProfilePictureImage
} from "profile_image_picker";
import { ProfilePictureAt, ProfilePictureCount } from "profile_picture_policy";

export function ProfileImagePickerView(
    session: Session,
    props: ProfileImagePickerProps
): ProfileImagePickerResult {
    let result: ProfileImagePickerResult = {
        changed: false,
        closed: false,
        selected_index: -1n,
        selected_icon_type: props.selected_icon_type,
        scroll_offset: props.scroll_offset
    };
    const result_ref = nativeRef(result);
    let width = props.max_width > 0n ? AppScale(props.max_width) : AppScale(440n);
    if (width > props.view_width - AppScale(24n)) {
        width = props.view_width - AppScale(24n);
    }
    if (width <= 0n || props.view_height <= 0n) {
        return result;
    }
    let gap = AppScale(8n);
    let content_width = width - AppScale(36n);
    let columns = (content_width + gap) / (AppScale(64n) + gap);
    if (columns < 1n) {
        columns = 1n;
    }
    let cell = (content_width - (columns - 1n) * gap) / columns;
    if (cell > AppScale(64n)) {
        cell = AppScale(64n);
    }
    let rows = (ProfilePictureCount + columns - 1n) / columns;
    let content_height = rows * cell + (rows - 1n) * gap;
    let height = AppScale(74n) + content_height + AppScale(18n);
    if (height > props.view_height - AppScale(24n)) {
        height = props.view_height - AppScale(24n);
    }
    const close_label = LocaleText("close_button");
    const frame = <ResolvedModal
        session={session}
        props={{
            key: 7800n,
            title: props.title,
            width: width,
            height: height,
            scale: MetricsScale(),
            has_right_action: true,
            right_label: close_label,
            right_image: {
                asset_path: "icons/ui.webp",
                alt_text: close_label,
                source: { x: 448.0, y: 384.0, width: 64.0, height: 64.0 }
            }
        }}
        children={(frame: NativeModal.ModalFrameResult): void => {
            let layout = frame.layout;
            let content = layout.content;

            if (content.width <= 0.0 || content.height <= 0.0) {
                return;
            }
            let content_width = s32(content.width);
            let columns = (content_width + gap) / (AppScale(64n) + gap);
            if (columns < 1n) {
                columns = 1n;
            }
            let cell = (content_width - (columns - 1n) * gap) / columns;
            if (cell > AppScale(64n)) {
                cell = AppScale(64n);
            }
            let rows = (ProfilePictureCount + columns - 1n) / columns;
            let content_height = rows * cell + (rows - 1n) * gap;
            const scrolled = <Scroll
                session={session}
                props={{
                    key: 7801n,
                    bounds: content,
                    content_height: content_height,
                    scroll_offset: nativeDeref(result_ref).scroll_offset
                }}
                children={(scrolled: NativeScroll.ScrollResult): void => {
                    nativeDeref(result_ref).scroll_offset = scrolled.scroll_offset;
                    let grid_width = columns * cell + (columns - 1n) * gap;
                    let index: s32 = s32(0n);
                    while (index < ProfilePictureCount) {
                        let row = index / columns;
                        let column = index % columns;
                        let x =
                            s32(scrolled.content.x) +
                            (s32(scrolled.content.width) - grid_width) / 2n +
                            column * (cell + gap);
                        let y = s32(scrolled.content.y) + row * (cell + gap);
                        let icon_type = ProfilePictureAt(index);
                        const clicked = <Button
                            session={session}
                            props={{
                                id: s32(7800n) + index,
                                bounds: {
                                    x: float32(x),
                                    y: float32(y),
                                    width: float32(cell),
                                    height: float32(cell)
                                },
                                label: props.title,
                                selected: props.selected_icon_type === icon_type,
                                tone: ButtonTone.ButtonToneNeutral,
                                emphasis: ButtonEmphasis.ButtonEmphasisSoft,
                                icon_only: true
                            }}
                        />;
                        if (clicked) {
                            nativeDeref(result_ref).changed = true;
                            nativeDeref(result_ref).closed = true;
                            nativeDeref(result_ref).selected_index = index;
                            nativeDeref(result_ref).selected_icon_type = icon_type;
                        }
                        let inset = AppScale(6n);
                        let picture = ProfilePictureImage(icon_type, props.title);
                        picture.key = u64(8800n + index);
                        picture.bounds = {
                            x: float32(x + inset),
                            y: float32(y + inset),
                            width: float32(cell - inset * 2n),
                            height: float32(cell - inset * 2n)
                        };
                        <Image session={session} props={picture} />;
                        index = index + 1n;
                    }
                }}
            />;
            if (!scrolled.opened) {
                nativeDeref(result_ref).scroll_offset = scrolled.scroll_offset;
            }
        }}
    />;
    if (frame.dismissed || frame.right_clicked) {
        result.closed = true;
        return result;
    }
    return result;
}
