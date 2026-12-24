package xyz.waozi.inbe;

import android.app.PendingIntent;
import android.os.Build;
import android.service.quicksettings.TileService;

/**
 * Quick-settings tile: "Breathe" starts the last-used practice with one
 * tap from anywhere in the system.
 */
public class StartPracticeTile extends TileService {
    @Override
    public void onClick() {
        super.onClick();
        PendingIntent pending = LaunchControls.openPractice(this, -1);
        if (pending == null) {
            return;
        }
        if (Build.VERSION.SDK_INT >= 34) {
            startActivityAndCollapse(pending);
        } else {
            startActivityAndCollapse(LaunchControls.practiceIntent(this, -1));
        }
    }
}
