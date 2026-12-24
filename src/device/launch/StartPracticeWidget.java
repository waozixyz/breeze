package xyz.waozi.inbe;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

/**
 * Home-screen widget: a single "Breathe" button that opens the app and
 * starts the last-used practice straight away (the practice can also be
 * pinned per-shortcut via the launcher's long-press shortcuts).
 */
public class StartPracticeWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        PendingIntent pending = LaunchControls.openPractice(context, -1);
        if (pending == null) {
            return;
        }
        // Debug and local installs can have a different application ID while
        // aapt keeps the manifest's resource package. RemoteViews needs the
        // installed package, but resource lookup needs the resource package.
        String resources = context.getResources().getResourcePackageName(
            context.getApplicationInfo().icon);
        int layout = context.getResources().getIdentifier(
            "widget_breathe", "layout", resources);
        if (layout == 0) {
            return;
        }
        RemoteViews views = new RemoteViews(context.getPackageName(), layout);
        int root = context.getResources().getIdentifier(
            "widget_root", "id", resources);
        if (root != 0) {
            views.setOnClickPendingIntent(root, pending);
        }
        manager.updateAppWidget(appWidgetIds, views);
    }
}
