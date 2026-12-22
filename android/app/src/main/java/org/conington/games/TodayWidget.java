package org.conington.games;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Calendar;
import java.util.TimeZone;

/**
 * "Today near you" home screen widget. Shows up to four of today's game
 * nights near one covered town, read from conington.org/api/calendar-today.
 * The only thing sent is the town slug; nothing about the person.
 */
public class TodayWidget extends AppWidgetProvider {
    private static final String ACTION_NEXT_TOWN = "org.conington.games.widget.NEXT_TOWN";
    private static final String ACTION_REFRESH = "org.conington.games.widget.REFRESH";
    private static final String PREFS = "today_widget";
    private static final String KEY_TOWN = "town_index";
    private static final String CALENDAR = "https://conington.org/gaming-calendar";
    // Same order as src/lib/covered-areas.ts.
    private static final String[] TOWNS = {
        "covington", "cincinnati", "columbus", "indianapolis", "louisville",
        "dayton", "lexington", "nashville", "little-rock", "pittsburgh",
    };
    private static final String[] TOWN_NAMES = {
        "Covington", "Cincinnati", "Columbus", "Indianapolis", "Louisville",
        "Dayton", "Lexington", "Nashville", "Little Rock", "Pittsburgh",
    };
    private static final int[][] ROWS = {
        {R.id.row0, R.id.row0_time, R.id.row0_text},
        {R.id.row1, R.id.row1_time, R.id.row1_text},
        {R.id.row2, R.id.row2_time, R.id.row2_text},
        {R.id.row3, R.id.row3_time, R.id.row3_text},
    };

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context, manager, ids);
    }

    @Override
    public void onDisabled(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.cancel(broadcast(context, ACTION_REFRESH, 4));
    }

    /** Refresh just after midnight Eastern so "today" never shows yesterday. */
    private static void scheduleMidnight(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        Calendar next = Calendar.getInstance(TimeZone.getTimeZone("America/New_York"));
        next.add(Calendar.DAY_OF_YEAR, 1);
        next.set(Calendar.HOUR_OF_DAY, 0);
        next.set(Calendar.MINUTE, 2);
        next.set(Calendar.SECOND, 0);
        alarms.set(AlarmManager.RTC, next.getTimeInMillis(), broadcast(context, ACTION_REFRESH, 4));
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (!ACTION_NEXT_TOWN.equals(action) && !ACTION_REFRESH.equals(action)) return;
        if (ACTION_NEXT_TOWN.equals(action)) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            prefs.edit().putInt(KEY_TOWN, (townIndex(context) + 1) % TOWNS.length).apply();
        }
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, TodayWidget.class));
        refresh(context, manager, ids);
    }

    private static int townIndex(Context context) {
        int i = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY_TOWN, 0);
        return i >= 0 && i < TOWNS.length ? i : 0;
    }

    private void refresh(Context context, AppWidgetManager manager, int[] ids) {
        if (ids == null || ids.length == 0) return;
        scheduleMidnight(context);
        final int town = townIndex(context);
        RemoteViews loading = baseViews(context, town);
        loading.setTextViewText(R.id.widget_status, context.getString(R.string.widget_loading));
        loading.setViewVisibility(R.id.widget_status, View.VISIBLE);
        manager.updateAppWidget(ids, loading);

        final PendingResult pending = goAsync();
        final Context app = context.getApplicationContext();
        new Thread(() -> {
            try {
                RemoteViews views = baseViews(app, town);
                try {
                    fill(app, views, fetch(TOWNS[town]));
                } catch (Exception e) {
                    views.setTextViewText(R.id.widget_status, app.getString(R.string.widget_offline));
                    views.setViewVisibility(R.id.widget_status, View.VISIBLE);
                }
                manager.updateAppWidget(ids, views);
            } finally {
                pending.finish();
            }
        }).start();
    }

    private static RemoteViews baseViews(Context context, int town) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.today_widget);
        views.setTextViewText(R.id.widget_area, TOWN_NAMES[town] + " ›");
        views.setOnClickPendingIntent(R.id.widget_area, broadcast(context, ACTION_NEXT_TOWN, 1));
        views.setOnClickPendingIntent(R.id.widget_root,
            openUrl(context, CALENDAR + "?today=1#calendar", 2));
        views.setOnClickPendingIntent(R.id.widget_footer, broadcast(context, ACTION_REFRESH, 3));
        for (int[] row : ROWS) views.setViewVisibility(row[0], View.GONE);
        return views;
    }

    private static void fill(Context context, RemoteViews views, JSONObject data) throws Exception {
        JSONArray items = data.getJSONArray("items");
        if (items.length() == 0) {
            views.setTextViewText(R.id.widget_status, context.getString(R.string.widget_empty));
            views.setViewVisibility(R.id.widget_status, View.VISIBLE);
            return;
        }
        views.setViewVisibility(R.id.widget_status, View.GONE);
        for (int i = 0; i < ROWS.length && i < items.length(); i++) {
            JSONObject item = items.getJSONObject(i);
            int[] row = ROWS[i];
            views.setViewVisibility(row[0], View.VISIBLE);
            views.setTextViewText(row[1], item.optString("time"));
            views.setTextViewText(row[2], item.optString("name") + " · " + item.optString("place"));
            String url = item.optString("url");
            if (url.startsWith("https://conington.org/")) {
                views.setOnClickPendingIntent(row[0], openUrl(context, url, 10 + i));
            }
        }
    }

    private static JSONObject fetch(String town) throws Exception {
        URL url = new URL("https://conington.org/api/calendar-today?town=" + town);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setConnectTimeout(6000);
        conn.setReadTimeout(6000);
        try (InputStream in = conn.getInputStream()) {
            if (conn.getResponseCode() != 200) throw new Exception("HTTP " + conn.getResponseCode());
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new JSONObject(out.toString("UTF-8"));
        } finally {
            conn.disconnect();
        }
    }

    private static PendingIntent broadcast(Context context, String action, int code) {
        Intent intent = new Intent(context, TodayWidget.class).setAction(action);
        return PendingIntent.getBroadcast(context, code, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent openUrl(Context context, String url, int code) {
        Intent intent = new Intent(context, LauncherActivity.class)
            .setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse(url))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, code, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
