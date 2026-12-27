package xyz.waozi.inbe.windowcheck;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.UiAutomation;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.provider.Settings;
import android.view.accessibility.AccessibilityNodeInfo;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PictureInPictureParams;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.view.View;
import android.view.MotionEvent;
import java.io.File;
import java.nio.file.Files;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.ParcelFileDescriptor;
import android.service.notification.StatusBarNotification;
import java.util.Calendar;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONObject;

/** Instrument the offline fixture only. Read only its own active notifications. */
public final class WindowCheck extends Instrumentation {
    private static final String TARGET = "xyz.waozi.inbe.backupcheck";
    private static final String ID = "fixture-practice-reminder";
    private Context app;
    private Activity activity;

    private String scenario;

    @Override public void onCreate(Bundle args) {
        scenario = args.getString("case", "reminder");
        super.onCreate(args);
        start();
    }

    private Object bind(String name) throws Exception {
        return app.getClassLoader().loadClass(name)
            .getConstructor(Context.class, AtomicReference.class)
            .newInstance(app, new AtomicReference<>(activity));
    }

    private static String call(Object service, String request) throws Exception {
        return (String) service.getClass().getMethod("call", String.class).invoke(service, request);
    }

    private void reminder() throws Exception {
        Object alarms = bind("com.ziran.modules.Alarms");
        NotificationManager manager = app.getSystemService(NotificationManager.class);
        Calendar fire = Calendar.getInstance();
        fire.add(Calendar.SECOND, 70);
        JSONObject request = new JSONObject().put("op", "daily").put("id", ID)
            .put("title", "Breeze test").put("text", "Meditation")
            .put("hour", fire.get(Calendar.HOUR_OF_DAY)).put("minute", fire.get(Calendar.MINUTE))
            .put("open", "breeze-reminder-0-meditation").put("availableAfter", 0);
        String reply = call(alarms, request.toString());
        if (!"scheduled".equals(new JSONObject(reply).optString("state"))) throw new AssertionError(reply);
        try {
            long until = SystemClock.elapsedRealtime() + 155000;
            while (SystemClock.elapsedRealtime() < until) {
                for (StatusBarNotification item : manager.getActiveNotifications()) {
                    Notification n = item.getNotification();
                    if (TARGET.equals(item.getPackageName()) && n.contentIntent != null
                        && TARGET.equals(n.contentIntent.getCreatorPackage())
                        && "Breeze test".equals(n.extras.getString(Notification.EXTRA_TITLE))
                        && "Meditation".equals(n.extras.getString(Notification.EXTRA_TEXT))) return;
                }
                SystemClock.sleep(500);
            }
            throw new AssertionError("No scheduled notification");
        } finally {
            call(alarms, new JSONObject().put("op", "daily-cancel").put("id", ID).toString());
        }
    }

    /** Exercise Android 9's per-app switch on the throwaway package only. */
    private void denied() throws Exception {
        NotificationManager manager = app.getSystemService(NotificationManager.class);
        if (!manager.areNotificationsEnabled()) throw new AssertionError("Already blocked");
        UiAutomation automation = getUiAutomation();
        AccessibilityServiceInfo info = automation.getServiceInfo();
        info.flags |= AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS;
        automation.setServiceInfo(info);
        Intent settings = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .setPackage("com.android.settings").putExtra(Settings.EXTRA_APP_PACKAGE, TARGET);
        activity.startActivity(settings);
        boolean changed = false;
        for (int i = 0; i < 25 && !changed; i++) {
            SystemClock.sleep(250);
            AccessibilityNodeInfo page = automation.getRootInActiveWindow();
            if (page == null || !"com.android.settings".contentEquals(page.getPackageName())) continue;
            if (page.findAccessibilityNodeInfosByText("Inner Breeze").isEmpty()) continue;
            // Only the master switch on this app's notification page, never
            // individual channels, other apps or general device settings.
            for (AccessibilityNodeInfo bar : page.findAccessibilityNodeInfosByViewId(
                    "com.android.settings:id/switch_bar")) {
                for (AccessibilityNodeInfo control : bar.findAccessibilityNodeInfosByViewId(
                        "com.android.settings:id/switch_widget")) {
                    if (control.isChecked() && control.isClickable() && control.isEnabled()
                            && control.isVisibleToUser()) {
                        changed = control.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                        break;
                    }
                }
                if (changed) break;
            }
        }
        if (!changed) throw new AssertionError("No app notification switch");
        for (int i = 0; i < 20 && manager.areNotificationsEnabled(); i++) SystemClock.sleep(100);
        if (manager.areNotificationsEnabled()) throw new AssertionError("Notifications not blocked");
        Object alarms = bind("com.ziran.modules.Alarms");
        String status = call(alarms, new JSONObject().put("op", "daily-status").toString());
        if (!"notifications-disabled".equals(new JSONObject(status).optString("error")))
            throw new AssertionError(status);
        activity.startActivity(new Intent().setClassName(TARGET, "com.ziran.app.ZxActivity"));
    }

    private void split() throws Exception {
        // Both halves are throwaway test activities. Never move an existing task.
        for (String launch : new String[]{
            "3 -n xyz.waozi.inbe.windowcheck/android.app.Activity",
            "4 -n " + TARGET + "/com.ziran.app.ZxActivity"}) {
            ParcelFileDescriptor pipe = getUiAutomation().executeShellCommand(
                "am start -W --windowingMode " + launch);
            try (ParcelFileDescriptor.AutoCloseInputStream stream =
                    new ParcelFileDescriptor.AutoCloseInputStream(pipe)) {
                byte[] buffer = new byte[1024];
                while (stream.read(buffer) != -1) { /* wait for launch */ }
            }
        }
        for (int i = 0; i < 25 && !activity.isInMultiWindowMode(); i++) SystemClock.sleep(200);
        if (!activity.isInMultiWindowMode() || activity.isInPictureInPictureMode())
            throw new AssertionError("Split window unavailable");
        assertProtected(bind("xyz.waozi.inbe.BreezeDevice"));
    }

    private void picture() throws Exception {
        Object device = bind("xyz.waozi.inbe.BreezeDevice");
        runOnMainSync(() -> activity.enterPictureInPictureMode(new PictureInPictureParams.Builder().build()));
        for (int i = 0; i < 30 && !activity.isInPictureInPictureMode(); i++) SystemClock.sleep(200);
        if (!activity.isInPictureInPictureMode()) throw new AssertionError("PiP unavailable");
        assertProtected(device);
    }

    private void assertProtected(Object device) throws Exception {
        int before = activity.getRequestedOrientation();
        String reply = call(device, "orientation:2");
        waitForIdleSync();
        if (!"windowed".equals(reply) || activity.getRequestedOrientation() != before)
            throw new AssertionError("Orientation changed inside a shared window");
    }

    // Use an isolated widget host so the user's launcher remains untouched.
    private void widget() throws Exception {
        AppWidgetManager manager = AppWidgetManager.getInstance(app);
        AppWidgetHost host = new AppWidgetHost(app, 42);
        int id = host.allocateAppWidgetId();
        try {
            ComponentName component = new ComponentName(TARGET, "xyz.waozi.inbe.StartPracticeWidget");
            if (!manager.bindAppWidgetIdIfAllowed(id, component)) throw new AssertionError("bind denied");
            AtomicReference<AppWidgetHostView> widget = new AtomicReference<>();
            runOnMainSync(() -> {
                host.startListening();
                widget.set(host.createView(activity, id, manager.getAppWidgetInfo(id)));
            });
            String resources = app.getResources().getResourcePackageName(app.getApplicationInfo().icon);
            int root = app.getResources().getIdentifier("widget_root", "id", resources);
            if (root == 0) throw new AssertionError("Widget resource missing");
            AtomicReference<Boolean> tapped = new AtomicReference<>(false);
            for (int i = 0; i < 50 && !tapped.get(); i++) {
                SystemClock.sleep(200);
                runOnMainSync(() -> {
                    View button = widget.get().findViewById(root);
                    if (button != null && button.hasOnClickListeners()) tapped.set(button.performClick());
                });
            }
            if (!tapped.get()) throw new AssertionError("Widget button missing");
            File state = new File(app.getFilesDir(), "ziran/breeze/test-observation");
            for (int i = 0; i < 75; i++) {
                SystemClock.sleep(200);
                if (!state.exists()) continue;
                JSONObject launch = new JSONObject(new String(Files.readAllBytes(state.toPath()), "UTF-8"))
                    .optJSONObject("launch");
                if (launch != null && !launch.optString("practice").isEmpty()) return;
            }
            throw new AssertionError("Widget did not start a practice");
        } finally {
            host.stopListening();
            host.deleteHost();
        }
    }

    private JSONObject launcher() throws Exception {
        File state = new File(app.getFilesDir(), "ziran/breeze/test-observation");
        for (int i = 0; i < 100; i++) {
            SystemClock.sleep(150);
            if (!state.exists()) continue;
            JSONObject view = new JSONObject(new String(Files.readAllBytes(state.toPath()), "UTF-8"))
                .optJSONObject("launcher");
            if (view != null && view.has("lumi") && view.has("habits")) return view;
        }
        throw new AssertionError("Apps did not open");
    }

    private void pointer(long down, int action, float x, float y) {
        MotionEvent event = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, y, 0);
        try {
            sendPointerSync(event);
        } finally {
            event.recycle();
        }
    }

    // Replay the same path once as a swipe and once after a deliberate hold.
    private void launcherGestures() throws Exception {
        JSONObject view = launcher();
        float scale = app.getResources().getDisplayMetrics().density;
        int[] offset = new int[2];
        runOnMainSync(() -> activity.findViewById(android.R.id.content).getLocationOnScreen(offset));
        for (boolean hold : new boolean[]{false, true}) {
            JSONObject first = view.getJSONObject("lumi"), second = view.getJSONObject("habits");
            float x = offset[0] + scale * (first.getInt("x") + first.getInt("width") / 2f);
            float y = offset[1] + scale * (first.getInt("y") + first.getInt("height") / 2f);
            float dy = scale * (second.getInt("y") - first.getInt("y"));
            long down = SystemClock.uptimeMillis();
            pointer(down, MotionEvent.ACTION_DOWN, x, y);
            if (hold) SystemClock.sleep(1100);
            for (int step = 1; step <= 6; step++) {
                SystemClock.sleep(25);
                pointer(down, MotionEvent.ACTION_MOVE, x, y + dy * step / 6);
            }
            pointer(down, MotionEvent.ACTION_UP, x, y + dy);
            SystemClock.sleep(600);
            view = launcher();
            if (view.getBoolean("editing") != hold || !view.getJSONArray("pins").getString(0)
                    .equals(hold ? "habits" : "lumi")) throw new AssertionError("hold=" + hold + " " + view);
        }
    }

    private JSONObject yogaView(String key) throws Exception {
        File state = new File(app.getFilesDir(), "ziran/breeze/test-observation");
        for (int i = 0; i < 150; i++) {
            SystemClock.sleep(120);
            if (!state.exists()) continue;
            JSONObject view = new JSONObject(new String(Files.readAllBytes(state.toPath()), "UTF-8"));
            JSONObject yoga = view.optJSONObject("yoga");
            if (key.equals("home")) {
                JSONObject launch = view.optJSONObject("launch");
                if (yoga == null && launch != null && !launch.optString("home").isEmpty()) return launch;
            } else if (yoga != null && yoga.has(key) && (!key.equals("pause") || (yoga.has("stage") && !yoga.has("cancel")))) {
                return yoga;
            }
        }
        throw new AssertionError("Missing Yoga view: " + key);
    }

    private void yogaTap(JSONObject box) throws Exception {
        float scale = app.getResources().getDisplayMetrics().density;
        int[] offset = new int[2];
        runOnMainSync(() -> activity.findViewById(android.R.id.content).getLocationOnScreen(offset));
        float x = offset[0] + scale * (box.getInt("x") + box.getInt("width") / 2f);
        float y = offset[1] + scale * (box.getInt("y") + box.getInt("height") / 2f);
        long down = SystemClock.uptimeMillis();
        pointer(down, MotionEvent.ACTION_DOWN, x, y);
        pointer(down, MotionEvent.ACTION_UP, x, y);
    }

    // The breathing animation keeps sending events, so do not wait for accessibility idle.
    private boolean hasPlaybackLabel(AccessibilityNodeInfo node, String expected, StringBuilder seen) {
        String id = node.getViewIdResourceName();
        if (id != null) seen.append(id).append("=").append(node.getContentDescription()).append("/").append(node.getText()).append(" ");
        if ((TARGET + ":id/practice-salutation-pause").equals(id)
                && (expected.equals(node.getContentDescription()) || expected.equals(node.getText()))) return true;
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child != null && hasPlaybackLabel(child, expected, seen)) return true;
        }
        return false;
    }

    private void playbackLabel(UiAutomation automation, String expected) {
        String last = "missing";
        for (int i = 0; i < 60; i++) {
            SystemClock.sleep(150);
            AccessibilityNodeInfo root = automation.getRootInActiveWindow();
            if (root == null || !TARGET.contentEquals(root.getPackageName())) continue;
            StringBuilder seen = new StringBuilder();
            if (hasPlaybackLabel(root, expected, seen)) return;
            last = seen.toString();
        }
        throw new AssertionError("Expected " + expected + ", observed " + last);
    }

    private void yoga(Bundle result) throws Exception {
        yogaView("home");
        UiAutomation automation = getUiAutomation();
        AccessibilityServiceInfo info = automation.getServiceInfo();
        info.flags |= AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS;
        automation.setServiceInfo(info);
        activity.startActivity(new Intent("xyz.waozi.inbe.action.START_PRACTICE")
            .setClassName(TARGET, "com.ziran.app.ZxActivity").addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra("com.ziran.modules.OPEN", "breeze-launch").putExtra("practice_id", 2));
        JSONObject view = yogaView("pause");
        JSONObject stage = view.getJSONObject("stage");
        int bottom = stage.getInt("y") + stage.getInt("height");
        for (String key : new String[]{"stage", "previous", "pause", "skip"}) {
            JSONObject box = view.getJSONObject(key);
            int x = box.getInt("x"), y = box.getInt("y"), w = box.getInt("width"), h = box.getInt("height");
            if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > view.getInt("width")
                    || y + h > view.getInt("height") || (!key.equals("stage") && y < bottom)) {
                throw new AssertionError(key + " outside layout: " + box);
            }
        }
        result.putString("stage", stage.getInt("width") + "x" + stage.getInt("height"));
        playbackLabel(automation, "Pause");
        yogaTap(view.getJSONObject("pause"));
        playbackLabel(automation, "Resume");
        yogaTap(view.getJSONObject("pause"));
        playbackLabel(automation, "Pause");
        for (String action : new String[]{"cancel", "discard"}) {
            sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK);
            yogaTap(yogaView(action).getJSONObject(action));
            yogaView(action.equals("cancel") ? "pause" : "home");
        }
        result.putString("yoga", "verified");
    }

    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            app = getTargetContext();
            if (!TARGET.equals(app.getPackageName())) throw new AssertionError("Unexpected target");
            Intent intent = new Intent().setClassName(TARGET, "com.ziran.app.ZxActivity")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity = startActivitySync(intent);
            if ("yoga".equals(scenario)) {
                yoga(result);
            } else if ("apps".equals(scenario)) {
                launcherGestures();
                result.putString("apps", "reordered");
            } else if ("denied".equals(scenario)) {
                denied();
                result.putString("denied", "reported");
            } else if ("split".equals(scenario)) {
                split();
                result.putString("split", "protected");
            } else if ("widget".equals(scenario)) {
                widget();
                result.putString("widget", "started");
            } else {
                reminder();
                result.putString("reminder", "delivered");
                picture();
                result.putString("picture", "protected");
            }
            finish(Activity.RESULT_OK, result);
        } catch (Throwable failure) {
            result.putString("failure", failure.toString());
            finish(Activity.RESULT_CANCELED, result);
        }
    }
}
