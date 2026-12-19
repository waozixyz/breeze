package xyz.waozi.inbe;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;

/** Read the installer of this package independently of the billing edition. */
public final class BreezeInstaller {
    private final Context context;

    public BreezeInstaller(Context context) {
        this.context = context;
    }

    @SuppressWarnings("deprecation")
    public String call(String request) {
        try {
            if ("source".equals(request)) {
                PackageManager manager = context.getPackageManager();
                String self = context.getPackageName();
                String installer = Build.VERSION.SDK_INT >= 30
                    ? manager.getInstallSourceInfo(self).getInstallingPackageName()
                    : manager.getInstallerPackageName(self);
                return installer == null ? "sideload" : installer;
            }
            if (request.startsWith("https://")) {
                context.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(request))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return "opened";
            }
        } catch (PackageManager.NameNotFoundException | RuntimeException unavailable) {
            return "unknown";
        }
        return "unknown";
    }

    public void close() {}
}
