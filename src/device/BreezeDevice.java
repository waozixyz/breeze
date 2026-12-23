package xyz.waozi.inbe;

import android.content.Context;
import android.content.Intent;

/** What Breeze asks of Android, apart from the services of Ziran. */
public final class BreezeDevice {
    private final Context context;

    public BreezeDevice(Context context) {
        this.context = context;
    }

    public String call(String request) {
        try {
            if ("restart".equals(request)) {
                return restart();
            }
        } catch (RuntimeException refused) {
            return "failed";
        }
        return "unknown";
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
