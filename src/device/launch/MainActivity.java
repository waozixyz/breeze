package xyz.waozi.inbe;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/** Pinned 2.1 shortcuts predate the OPEN extra needed by an already running host. */
public final class MainActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent old = getIntent();
        Intent target = new Intent(this, com.ziran.app.ZxActivity.class);
        if (state == null && LaunchControls.ACTION_START_PRACTICE.equals(old.getAction())
                && (old.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) {
            int id = LaunchControls.practiceId(old);
            if (id >= -1 && id <= 3) target = LaunchControls.practiceIntent(this, id);
        }
        startActivity(target);
        finish();
    }
}
