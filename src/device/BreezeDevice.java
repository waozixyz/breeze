package xyz.waozi.inbe;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import java.util.concurrent.atomic.AtomicReference;

/** What Breeze asks of Android, apart from the services of Ziran. */
public final class BreezeDevice {
    private final Context context;
    private final AtomicReference<Activity> window;

    public BreezeDevice(Context context, AtomicReference<Activity> window) {
        this.context = context;
        this.window = window;
    }

    public String call(String request) {
        try {
            if ("platform".equals(request)) {
                return "android";
            }
            if ("restart".equals(request)) {
                return restart();
            }
            if (request.startsWith("orientation:")) {
                return orientation(request.substring("orientation:".length()));
            }
        } catch (RuntimeException refused) {
            return "failed";
        }
        return "unknown";
    }

    /** The modes of 2.1.62; a split window or picture-in-picture refuses. */
    private String orientation(String saved) {
        final Activity activity = window == null ? null : window.get();
        if (activity == null) {
            return "";
        }
        if (Build.VERSION.SDK_INT >= 26 && activity.isInPictureInPictureMode()) {
            return "windowed";
        }
        if (Build.VERSION.SDK_INT >= 24 && activity.isInMultiWindowMode()) {
            return "windowed";
        }
        final int mode;
        try {
            mode = Integer.parseInt(saved);
        } catch (NumberFormatException broken) {
            return "";
        }
        activity.runOnUiThread(new Runnable() {
            public void run() {
                if (mode == 1) {
                    activity.setRequestedOrientation(android.content.pm.ActivityInfo
                            .SCREEN_ORIENTATION_SENSOR_PORTRAIT);
                } else if (mode == 2) {
                    activity.setRequestedOrientation(android.content.pm.ActivityInfo
                            .SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                } else if (mode == 3) {
                    activity.setRequestedOrientation(
                        android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR);
                } else {
                    activity.setRequestedOrientation(
                        android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                }
            }
        });
        return "ok";
    }

    private String restart() {
        Intent open = context.getPackageManager().getLaunchIntentForPackage(
            context.getPackageName());
        if (open == null) {
            return "failed";
        }
        context.startActivity(Intent.makeRestartActivityTask(open.getComponent()));
        Runtime.getRuntime().exit(0);
        return "";
    }

    public void close() {
    }
}
