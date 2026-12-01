// Authored UI composition; native application state remains in app_toast.zi.
import * as NativeLayout from "kryon/layout";
import * as State_app_toast from "app_toast";
import { InnerBreeze } from "app_types";
import { GetDPIScale } from "dpi_state";
import { HostSeconds } from "host_clock";
import { Rectangle } from "kryon/geometry";
import { SessionValid } from "kryon/session";
import { Toast } from "kryon/tsx/toast";
import { NativePresent } from "native_flags";
import { AppNotificationToastSeconds } from "notification_presentation";

export function AppToastDraw(app: NativeRef<InnerBreeze>, viewport: Rectangle): void {
    if (!NativePresent(app) || !SessionValid(app.ui.session)) {
        return;
    }
    if (!State_app_toast.app_toast_active && !State_app_toast.app_toast_pending) {
        return;
    }
    const result = <Toast
        session={app.ui.session}
        props={{
            key: NativeLayout.KeyHash("inbe/app/toast"),
            viewport: viewport,
            state: {
                until_seconds: State_app_toast.app_toast_until_seconds,
                message: State_app_toast.app_toast_active ? State_app_toast.AppToastMessage() : ""
            },
            message: State_app_toast.app_toast_pending ? State_app_toast.AppToastMessage() : "",
            seconds: AppNotificationToastSeconds,
            now_seconds: HostSeconds(),
            scale: GetDPIScale()
        }}
    />;
    nativeSet(nativeRef(State_app_toast.app_toast_active), result.state.message.count > 0n);
    nativeSet(nativeRef(State_app_toast.app_toast_until_seconds), result.state.until_seconds);
    nativeSet(nativeRef(State_app_toast.app_toast_pending), false);
}
