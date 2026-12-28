package xyz.waozi.practicetaps;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.MotionEvent;
import java.io.File;

/** Time two real touchscreen events in the offline debug activity, without
 * starting another Android command process between the two taps. */
public final class PracticeTaps extends Instrumentation {
    private static final String TARGET = "xyz.waozi.inbx";
    private int delay;
    private Activity activity;

    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        delay = Integer.parseInt(args.getString("delay"));
        if (delay < 0 || delay > 2000) throw new IllegalArgumentException();
        start();
    }

    private long tap(int x, int y) {
        if (!activity.hasWindowFocus()) throw new AssertionError("Lost test focus");
        long down = SystemClock.uptimeMillis();
        for (int action : new int[] {MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP}) {
            MotionEvent event = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, y, 0);
            event.setSource(InputDevice.SOURCE_TOUCHSCREEN);
            try { sendPointerSync(event); } finally { event.recycle(); }
        }
        return down;
    }

    @Override public void onStart() {
        if (!TARGET.equals(getTargetContext().getPackageName())) throw new AssertionError();
        Intent intent = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            .setClassName(TARGET, "com.ziran.app.ZxActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        activity = startActivitySync(intent);
        File trigger = new File(getTargetContext().getFilesDir(), "practice-go");
        long limit = SystemClock.uptimeMillis() + 45000;
        while (!trigger.exists()) {
            if (SystemClock.uptimeMillis() >= limit) throw new AssertionError("Missing trigger");
            SystemClock.sleep(10);
        }
        int width = activity.getResources().getDisplayMetrics().widthPixels;
        if (width != 720 && width != 1080) throw new AssertionError("Unexpected width");
        long first = tap(270 * width / 720, 125 * width / 720);
        long left = first + delay - SystemClock.uptimeMillis();
        if (left > 0) SystemClock.sleep(left);
        tap(190 * width / 720, 1260 * width / 720);
        // Hold the activity for the post-swap trace and screenshot.
        SystemClock.sleep(30000);
        finish(Activity.RESULT_OK, new Bundle());
    }
}
