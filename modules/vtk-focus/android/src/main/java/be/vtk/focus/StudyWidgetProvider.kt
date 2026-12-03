package be.vtk.focus

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews

/**
 * De widget op het startscherm: hoelang je al studeert.
 *
 * De klok is een `Chronometer`, die het systeem zelf laat lopen. De app hoeft er
 * dus niets voor te doen zolang ze dicht is. Op het moment dat de server de
 * sessie sluit, tekent een alarm de widget opnieuw; anders telt ze de nacht door.
 * Bij een pomodoro gebeurt dat ook bij elke pauze, en dan volgt de melding mee.
 */
class StudyWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    ids.forEach { manager.updateAppWidget(it, render(context)) }
    scheduleClose(context)
    StudyNotification.refresh(context)
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    // Zonder widget op het startscherm roept Android `onUpdate` niet op, maar de
    // melding moet ook dan mee met de pauze.
    val ids = intent.getIntArrayExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS)
    if (intent.action == AppWidgetManager.ACTION_APPWIDGET_UPDATE && ids != null && ids.isEmpty()) {
      scheduleClose(context)
      StudyNotification.refresh(context)
    }
  }

  companion object {
    fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, StudyWidgetProvider::class.java))
      ids.forEach { manager.updateAppWidget(it, render(context)) }
      scheduleClose(context)
    }

    private fun render(context: Context): RemoteViews {
      val store = FocusStore(context)
      val now = System.currentTimeMillis()
      val timer = store.timerNow(now)
      val state = timer.state
      val views = RemoteViews(context.packageName, R.layout.vtk_focus_widget)

      val title = store.timerTitle.takeIf { state != "idle" && it.isNotEmpty() }
        ?: context.getString(R.string.vtk_focus_widget_name)
      views.setTextViewText(R.id.vtk_focus_title, title)
      views.setTextViewText(R.id.vtk_focus_hint, store.label("widget.$state"))
      if (state == "idle") {
        views.setViewVisibility(R.id.vtk_focus_clock, View.GONE)
        views.setChronometer(R.id.vtk_focus_clock, SystemClock.elapsedRealtime(), null, false)
      } else {
        views.setViewVisibility(R.id.vtk_focus_clock, View.VISIBLE)
        views.setChronometer(
          R.id.vtk_focus_clock,
          SystemClock.elapsedRealtime() - timer.millis,
          null,
          state == "running",
        )
      }
      FocusService.launchIntent(context)?.let {
        views.setOnClickPendingIntent(
          R.id.vtk_focus_root,
          PendingIntent.getActivity(context, 1, it, PendingIntent.FLAG_IMMUTABLE),
        )
      }
      return views
    }

    private fun scheduleClose(context: Context) {
      val store = FocusStore(context)
      val intent = Intent(context, StudyWidgetProvider::class.java)
        .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
        .putExtra(
          AppWidgetManager.EXTRA_APPWIDGET_IDS,
          AppWidgetManager.getInstance(context)
            .getAppWidgetIds(ComponentName(context, StudyWidgetProvider::class.java)),
        )
      val pending = PendingIntent.getBroadcast(
        context, 2, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )
      val alarms = context.getSystemService(AlarmManager::class.java)
      alarms.cancel(pending)
      val now = System.currentTimeMillis()
      if (store.timerState != "idle" && store.timerClosesAt > now) {
        // Bij een pomodoro eerst op de volgende grens van een ronde.
        val next = store.timerWindows.firstOrNull { it > now && it < store.timerClosesAt } ?: store.timerClosesAt
        alarms.set(AlarmManager.RTC, next + 1_000L, pending)
      }
    }
  }
}
