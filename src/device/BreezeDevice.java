package xyz.waozi.inbe;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import java.util.concurrent.atomic.AtomicReference;

/** What Breeze asks of Android, apart from the services of Ziran. */
public final class BreezeDevice {
    private final Context context;
    private volatile String exitReason = "none";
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
            if ("usage-exit".equals(request)) {
                return exitReason;
            }
            if (Build.VERSION.SDK_INT >= 30 && request.startsWith("usage-exit:")) {
                final long after = Long.parseLong(request.substring("usage-exit:".length())) * 1000L;
                exitReason = "pending";
                new Thread(() -> exitReason = previousExit(after), "breeze-exit").start();
                return "pending";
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

    // Only read the most recent exit of this app's main process. Never open its trace.
    @android.annotation.TargetApi(30)
    private String previousExit(long after) {
        try {
            ActivityManager manager = context.getSystemService(ActivityManager.class);
            for (ApplicationExitInfo exit : manager.getHistoricalProcessExitReasons(null, 0, 8)) {
                if (!context.getPackageName().equals(exit.getProcessName())) continue;
                if (exit.getTimestamp() <= after) break;
                switch (exit.getReason()) {
                    case ApplicationExitInfo.REASON_CRASH:
                    case ApplicationExitInfo.REASON_CRASH_NATIVE:
                        return "crash";
                    case ApplicationExitInfo.REASON_ANR:
                        return "anr";
                    default:
                        return "none";
                }
            }
        } catch (RuntimeException unavailable) {
            return "none";
        }
        return "none";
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
