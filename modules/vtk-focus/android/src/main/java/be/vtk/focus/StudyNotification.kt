package be.vtk.focus

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

/**
 * De teller als vaste melding, ook op het vergrendelscherm. Met het slot is ze de
 * melding van de service (`FocusService`), zonder slot een gewone. Android laat de
 * klok zelf lopen en haalt de melding weg op het moment dat de server de sessie sluit.
 */
internal object StudyNotification {
  const val ID = 4207
  private const val CHANNEL = "vtk_focus"

  fun refresh(context: Context) {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (FocusStore(context).timerNow(System.currentTimeMillis()).state == "idle") {
      // De melding van een draaiende service kan je niet weghalen; die verdwijnt met haar.
      manager.cancel(ID)
      return
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
      return
    }
    manager.notify(ID, build(context, FocusService.running))
  }

  fun build(context: Context, locked: Boolean): Notification {
    val store = FocusStore(context)
    val now = System.currentTimeMillis()
    val timer = store.timerNow(now)
    context.getSystemService(NotificationManager::class.java).createNotificationChannel(
      NotificationChannel(CHANNEL, store.label("channel").ifEmpty { "Samen blokken" }, NotificationManager.IMPORTANCE_LOW),
    )

    val resting = timer.state == "break"
    val nextEdge = store.timerWindows.firstOrNull { it > now }
    val left = store.timerTarget * 1000 - timer.millis
    // Aftellen naar het einde van de ronde, de pauze of het gebouw; bij een stopwatch optellen.
    val countTo = when {
      timer.state == "running" || resting -> nextEdge ?: if (left > 0) now + left else null
      else -> null
    }
    val builder = Notification.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.vtk_focus_icon)
      .setContentTitle(store.timerTitle.ifEmpty { store.label("notificationTitle") })
      .setContentText(
        when {
          resting -> store.label(if (locked) "notificationBreak" else "widget.break")
          timer.state == "paused" -> store.label("widget.paused")
          locked -> store.label("notificationBody")
          countTo != null && nextEdge == null -> store.label("widget.target")
          else -> store.label("widget.running")
        },
      )
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
    if (timer.state != "paused") {
      builder.setShowWhen(true)
        .setUsesChronometer(true)
        .setChronometerCountDown(countTo != null)
        .setWhen(countTo ?: (now - timer.millis))
    }
    if (!locked && store.timerClosesAt > now) builder.setTimeoutAfter(store.timerClosesAt - now)
    FocusService.launchIntent(context)?.let {
      builder.setContentIntent(PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE))
    }
    return builder.build()
  }
}
