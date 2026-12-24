package xyz.waozi.inbe;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The launchers of the old release: home-screen widget, quick settings tile,
 * pinned practice shortcuts and the launcher icon choice. Everything reaches
 * the app as an intent on com.ziran.app.ZxActivity; this service hands the
 * pending practice to Breeze and answers the icon requests.
 */
public final class LaunchControls {
    public static final String ACTION_START_PRACTICE = "xyz.waozi.inbe.action.START_PRACTICE";
    public static final String EXTRA_PRACTICE_ID = "practice_id";
    /** ZxActivity rereads its intent only while this extra is present. */
    static final String OPEN = "com.ziran.modules.OPEN";

    private final Context context;
    private final AtomicReference<Activity> window;

    public LaunchControls(Context context, AtomicReference<Activity> window) {
        this.context = context;
        this.window = window;
    }

    /** The intent behind the widget, the tile and the pinned shortcuts. */
    public static Intent practiceIntent(Context context, int practiceId) {
        Intent intent = new Intent(context, com.ziran.app.ZxActivity.class);
        intent.setAction(ACTION_START_PRACTICE);
        intent.putExtra(EXTRA_PRACTICE_ID, practiceId);
        intent.putExtra(OPEN, "breeze-launch");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return intent;
    }

    public static PendingIntent openPractice(Context context, int practiceId) {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        try {
            return PendingIntent.getActivity(context, 0, practiceIntent(context, practiceId), flags);
        } catch (RuntimeException refused) {
            return null;
        }
    }

    // Required by the host. Both references are owned by the host window.
    public void close() {
    }

    public String call(String request) {
        try {
            JSONObject query = new JSONObject(request);
            String op = query.optString("op", "");
            if ("take".equals(op)) {
                return take();
            }
            if ("icon".equals(op)) {
                return icon(-1);
            }
            if ("icon-select".equals(op)) {
                return icon(query.optInt("value", -1));
            }
        } catch (Exception failure) {
            return reply("state", "request");
        }
        return reply("state", "request");
    }

    /**
     * Consumes a pending practice launch once. Static shortcuts carry the
     * practice as a string; the widget and the tile send an int. Relaunches
     * from the recents history repeat the original intent and never start a
     * practice. A missing or malformed id stays silent; only -1 asks for the
     * last practice.
     */
    private synchronized String take() {
        Activity activity = window == null ? null : window.get();
        Intent intent = activity == null ? null : activity.getIntent();
        if (intent == null || !ACTION_START_PRACTICE.equals(intent.getAction())) {
            return reply("id", "");
        }
        intent.removeExtra(OPEN);
        String id = "";
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) {
            int practiceId = practiceId(intent);
            if (practiceId != NOTHING) {
                id = String.valueOf(practiceId);
            }
        }
        intent.removeExtra(EXTRA_PRACTICE_ID);
        intent.setAction(null);
        return reply("id", id);
    }

    /** The practice id that never starts anything. */
    private static final int NOTHING = Integer.MIN_VALUE;

    static int practiceId(Intent intent) {
        int number = intent.getIntExtra(EXTRA_PRACTICE_ID, NOTHING);
        if (number != NOTHING) return number;
        String raw = intent.getStringExtra(EXTRA_PRACTICE_ID);
        if (raw == null) {
            return NOTHING;
        }
        try {
            return Integer.parseInt(raw);
        } catch (NumberFormatException broken) {
            return NOTHING;
        }
    }

    /** "icon" reads the choice; "icon-select" applies one of the two icons. */
    private String icon(int value) {
        JSONObject answer = new JSONObject();
        try {
            if (value < 0) {
                answer.put("icon", LauncherIcons.selected(context));
            } else if (LauncherIcons.select(context, value)) {
                answer.put("state", "ok");
                answer.put("icon", LauncherIcons.selected(context));
            } else {
                answer.put("state", "failed");
            }
        } catch (JSONException impossible) {
            answer = new JSONObject();
        }
        return answer.toString();
    }

    private static String reply(String key, Object value) {
        JSONObject answer = new JSONObject();
        try {
            answer.put(key, value);
        } catch (JSONException impossible) {
            return "{}";
        }
        return answer.toString();
    }
}
