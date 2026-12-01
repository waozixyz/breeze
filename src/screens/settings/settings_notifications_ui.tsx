import { ResolvedModal } from "kryon/tsx/modal";
import { SettingsNotificationsNewDetail } from "settings_notifications";
import { SettingsNotificationsNewOptions } from "settings_notifications";
import { SettingsNotificationsNewTimeBytes } from "settings_notifications";
// Authored UI composition; native application state remains in settings_notifications.zi.
import * as NativeLayout from "kryon/layout";
import * as NativeModal from "kryon/modal";
import {
    PushConfigure,
    PushConfigureWith,
    PushDisable,
    PushRefresh,
    PushRegistered
} from "android_push";
import { practice_label } from "app_notifications";
import { save_settings } from "app_settings";
import { APP_PUSH_DISTRIBUTOR_MAX, APP_REMINDER_PRACTICE_COUNT, InnerBreeze } from "app_types";
import { AndroidPlatform } from "environment";
import { ButtonEmphasis, ButtonTone, ContentAlignment } from "kryon/control_props";
import { Rectangle } from "kryon/geometry";
import { ImageFit } from "kryon/image_props";
import { TextAlign } from "kryon/text_align";
import { Button } from "kryon/tsx/button";
import { Dropdown } from "kryon/tsx/dropdown";
import { Spinbox } from "kryon/tsx/spinbox";
import { Text } from "kryon/tsx/text";
import { Toggle } from "kryon/tsx/toggle";
import { LocaleText } from "locale";
import { AppFontSize, AppScale, AppTextWidth, MetricsScale } from "metrics";
import { NativePresent } from "native_flags";
import {
    SETTINGS_PUSH_ROW,
    settings_notifications_button_row_height,
    settings_notifications_close_picker,
    settings_notifications_entry_height,
    settings_notifications_entry_wide,
    settings_notifications_push_body,
    settings_notifications_remove_reminder
} from "settings_notifications";
import {
    settings_button_width,
    settings_section_end,
    toggle_switch_height,
    toggle_switch_width
} from "settings_ui";
import {
    settings_row_dividerView as settings_row_divider,
    settings_section_beginView as settings_section_begin
} from "settings_ui_ui";
import { AppTextFromCString, FormatArg, FormatTemplate, FrameTextHold } from "text_buffers";

export function settings_notifications_button_row(
    app: NativeRef<InnerBreeze>,
    id: s32,
    x: s32,
    width: s32,
    y: NativeRef<s32>,
    label: string
): boolean {
    const bounds: Rectangle = {
        x: float32(x),
        y: float32(nativeDeref(y) + AppScale(10n)),
        width: float32(width),
        height: float32(AppScale(36n))
    };
    nativeSet(y, nativeDeref(y) + settings_notifications_button_row_height());
    const clicked = <Button
        session={app.ui.session}
        props={{
            id: id,
            bounds: bounds,
            label: label,
            tone: ButtonTone.ButtonToneNeutral,
            emphasis: ButtonEmphasis.ButtonEmphasisSoft
        }}
    />;
    return clicked;
}

export function settings_notifications_draw_entry(
    app: NativeRef<InnerBreeze>,
    index: s32,
    x: s32,
    width: s32,
    y: NativeRef<s32>
): boolean {
    let reminder = nativeRef(nativeAt(app.reminders, index));
    let control_height = AppScale(36n);
    let gap = AppScale(12n);
    let remove_width = settings_button_width(LocaleText("remove_button"), AppScale(88n));
    let toggle_width = toggle_switch_width();
    let toggle_height = toggle_switch_height();
    let time_bytes = SettingsNotificationsNewTimeBytes();
    let hour = reminder.hour;
    if (hour < 0n) {
        hour = 0n;
    }
    if (hour > 23n) {
        hour = 23n;
    }
    nativeSet(time_bytes, 0n, u8(48n + hour / 10n));
    nativeSet(time_bytes, 1n, u8(48n + (hour % 10n)));
    nativeSet(time_bytes, 2n, u8(58n));
    nativeSet(time_bytes, 3n, u8(48n));
    nativeSet(time_bytes, 4n, u8(48n));
    nativeSet(time_bytes, 5n, u8(0n));
    let time_text = FrameTextHold(
        nativeRef(app.ui.frame_text),
        AppTextFromCString(nativeRef(nativeAt(time_bytes, 0n)), 6n)
    );
    let stepper_width =
        control_height * 2n + AppTextWidth(time_text, AppFontSize()) + AppScale(24n);
    let first_center = nativeDeref(y) + AppScale(28n);
    let toggle_x = x;
    let toggle_center = first_center;
    let menu_x = x + toggle_width + gap;
    let menu_width = width - toggle_width - stepper_width - remove_width - gap * 3n;
    let stepper_x = x + width - remove_width - gap - stepper_width;
    let stepper_center = first_center;
    if (!settings_notifications_entry_wide(width)) {
        menu_x = x;
        menu_width = width - remove_width - gap;
        toggle_center = first_center + AppScale(46n);
        stepper_x = x + width - stepper_width;
        stepper_center = toggle_center;
    }
    const toggle_result = <Toggle
        session={app.ui.session}
        props={{
            id: s32(4010n) + index,
            bounds: {
                x: float32(toggle_x),
                y: float32(toggle_center - toggle_height / 2n),
                width: float32(toggle_width),
                height: float32(toggle_height)
            },
            label: practice_label(reminder.practice),
            value: reminder.enabled !== 0n,
        }}
    />;
    if (toggle_result.changed) {
        reminder.enabled = toggle_result.value ? 1n : 0n;
        app.settings_dirty = 1n;
        save_settings(app);
    }
    let options = SettingsNotificationsNewOptions();
    for (let practice = s32(0); practice <= APP_REMINDER_PRACTICE_COUNT - 1n; practice += s32(1)) {
        nativeAt(options, practice).label = practice_label(s32(practice));
    }
    const reminder_menu = <Dropdown
        session={app.ui.session}
        props={{
            id: s32(400n) + index * 4n,
            bounds: {
                x: float32(menu_x),
                y: float32(first_center - control_height / 2n),
                width: float32(menu_width),
                height: float32(control_height)
            },
            selected_index: reminder.practice,
        }}
        options={nativeSlice(options)}
    />;
    if (reminder_menu.changed) {
        reminder.practice = reminder_menu.selected_index;
        app.settings_dirty = 1n;
        save_settings(app);
    }
    const time_result = <Spinbox
        session={app.ui.session}
        props={{
            id: s32(401n) + index * 2n,
            bounds: {
                x: float32(stepper_x),
                y: float32(stepper_center - control_height / 2n),
                width: float32(stepper_width),
                height: float32(control_height)
            },
            label: practice_label(reminder.practice),
            min: 0n,
            max: 23n,
            value: reminder.hour,
            value_text: time_text,
            wrap: true,
        }}
    />;
    if (time_result.changed) {
        reminder.hour = time_result.value;
        app.settings_dirty = 1n;
        save_settings(app);
    }
    const bounds: Rectangle = {
        x: float32(x + width - remove_width),
        y: float32(first_center - control_height / 2n),
        width: float32(remove_width),
        height: float32(control_height)
    };
    const remove_label = LocaleText("remove_button");
    nativeSet(y, nativeDeref(y) + settings_notifications_entry_height(width));
    const clicked_remove = <Button
        session={app.ui.session}
        props={{
            id: s32(440n) + index,
            bounds: bounds,
            label: remove_label,
            tone: ButtonTone.ButtonToneNeutral,
            emphasis: ButtonEmphasis.ButtonEmphasisSoft
        }}
    />;
    if (clicked_remove) {
        settings_notifications_remove_reminder(app, index);
        return true;
    }
    return false;
}

export function settings_notifications_push_row(
    app: NativeRef<InnerBreeze>,
    id: s32,
    label: string,
    detail: string,
    icon: string,
    x: s32,
    y: s32,
    width: s32
): boolean {
    const has_icon = icon.count > 0n;
    const clicked = <Button
        session={app.ui.session}
        props={{
            id: id,
            key: u64(id),
            bounds: {
                x: float32(x),
                y: float32(y),
                width: float32(width),
                height: float32(AppScale(SETTINGS_PUSH_ROW))
            },
            label: label,
            detail: detail,
            content_alignment: ContentAlignment.ContentAlignmentStart,
            tone: ButtonTone.ButtonToneNeutral,
            emphasis: ButtonEmphasis.ButtonEmphasisGhost,
            image: {
                asset_path: has_icon ? icon : "",
                alt_text: has_icon ? label : "",
                fit: has_icon ? ImageFit.ImageFitContain : ImageFit.ImageFitStretch,
                smooth: has_icon
            }
        }}
    />;
    return clicked;
}

export function settings_notifications_handle_overlaysView(app: NativeRef<InnerBreeze>): void {
    if (!NativePresent(app) || AndroidPlatform() === 0n || app.push_picker_open === 0n) {
        return;
    }
    let count = app.push_distributor_count;
    if (count < 0n) {
        count = 0n;
    }
    if (count > APP_PUSH_DISTRIBUTOR_MAX) {
        count = APP_PUSH_DISTRIBUTOR_MAX;
    }
    let row = AppScale(SETTINGS_PUSH_ROW);
    let gap = AppScale(8n);
    const frame = <ResolvedModal
        session={app.ui.session}
        props={{
            key: NativeLayout.KeyHash("notifications/push-picker"),
            id: 720n,
            title: LocaleText("notifications_push_picker_title"),
            strong_title: true,
            width: AppScale(440n),
            height: (count + 1n) * (row + gap) + AppScale(74n),
            scale: MetricsScale()
        }}
        children={(frame: NativeModal.ModalFrameResult): void => {
            let content = frame.layout.content;
            let x = s32(content.x);
            let width = s32(content.width);
            let y = s32(content.y);
            let index: s32 = s32(0n);
            while (index < count) {
                let label = AppTextFromCString(
                    nativeRef(nativeAt(nativeAt(app.push_distributor_labels, index), 0n)),
                    64n
                );
                let package_name = AppTextFromCString(
                    nativeRef(nativeAt(nativeAt(app.push_distributors, index), 0n)),
                    96n
                );
                let icon = AppTextFromCString(
                    nativeRef(nativeAt(nativeAt(app.push_distributor_icons, index), 0n)),
                    256n
                );
                let detail = SettingsNotificationsNewDetail();
                let named = false;
                for (let offset = s32(0); offset < s32(package_name.count); offset += 1n) {
                    if (nativeAt(package_name, offset) === u8(46n)) {
                        named = true;
                    }
                }
                if (named) {
                    let args: [FormatArg] = [{ text: package_name, number: 0n, is_text: true }];
                    FormatTemplate(
                        LocaleText("notifications_push_uses_app"),
                        nativeSlice(args),
                        nativeSlice(detail)
                    );
                }
                if (
                    settings_notifications_push_row(
                        app,
                        7210n + index,
                        label,
                        FrameTextHold(
                            nativeRef(app.ui.frame_text),
                            AppTextFromCString(nativeRef(nativeAt(detail, 0n)), 160n)
                        ),
                        icon,
                        x,
                        y,
                        width
                    )
                ) {
                    PushConfigureWith(app, index);
                    settings_notifications_close_picker(app);
                }
                y = y + (row + gap);
                index = index + 1n;
            }
            if (
                settings_notifications_push_row(
                    app,
                    7219n,
                    FrameTextHold(
                        nativeRef(app.ui.frame_text),
                        LocaleText("notifications_push_none")
                    ),
                    LocaleText("notifications_push_none_detail"),
                    "",
                    x,
                    y,
                    width
                )
            ) {
                PushDisable();
                settings_notifications_close_picker(app);
            }
        }}
    />;
    if (frame.dismissed) {
        settings_notifications_close_picker(app);
        return;
    }
}

export function settings_notifications_draw_push(
    app: NativeRef<InnerBreeze>,
    x: s32,
    width: s32,
    y: NativeRef<s32>
): void {
    if (AndroidPlatform() === 0n) {
        return;
    }
    let section = settings_section_begin(
        app,
        x,
        width,
        y,
        LocaleText("notifications_push_section"),
        settings_notifications_push_body()
    );
    {
        <Text
            session={app.ui.session}
            props={{
                text: LocaleText(
                    PushRegistered() !== 0n
                        ? "notifications_push_status_on"
                        : "notifications_push_status_off"
                ),
                size: AppFontSize(),
                vertical_align: TextAlign.TextAlignCenter,
                bounds: {
                    x: float32(section.inner_x),
                    y: float32(nativeDeref(y)),
                    width: float32(section.inner_width),
                    height: float32(AppScale(44n))
                },
            }}
        />;
    }
    nativeSet(y, nativeDeref(y) + AppScale(44n));
    settings_row_divider(app, section, nativeDeref(y));
    if (
        settings_notifications_button_row(
            app,
            730n,
            section.inner_x,
            section.inner_width,
            y,
            LocaleText("notifications_push_setup")
        )
    ) {
        PushRefresh(app);
        if (app.push_distributor_count > 0n) {
            app.push_picker_open = 1n;
        } else {
            PushConfigure();
        }
    }
    settings_section_end(y);
}
