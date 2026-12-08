package be.vtk.focus

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import org.json.JSONObject

/**
 * Wat de app klaarzette voor de widgets met je lessen (`src/lessonsWidget.ts`): een tijdlijn
 * van fasen, al vertaald. Zoals op een iPhone (`LessonsWidget.swift`) beslist de widget niets;
 * hij toont de laatste fase die al begon.
 */
internal class LessonsStore(context: Context) {
  private val prefs = context.applicationContext.getSharedPreferences("vtk_lessons", Context.MODE_PRIVATE)

  var json: String
    get() = prefs.getString("state", "") ?: ""
    set(value) = prefs.edit().putString("state", value).apply()

  data class Lesson(
    val course: String,
    val place: String,
    val start: String,
    val end: String,
    val startMin: Int,
    val endMin: Int,
    val from: Long,
    val until: Long,
  )

  data class Phase(
    val from: Long,
    val title: String,
    val date: String,
    val today: Boolean,
    val lessons: List<Lesson>,
    val next: Int,
    val busy: Boolean,
    val line: String,
    val rest: String,
    val free: String?,
  ) {
    val upcoming: List<Lesson> get() = lessons.drop(next)
  }

  class State(val phases: List<Phase>, private val labels: JSONObject) {
    fun label(key: String, fallback: String): String = labels.optString(key, fallback)

    /** De laatste fase die al begon (seconden). */
    fun phaseAt(seconds: Long): Phase? = phases.lastOrNull { it.from <= seconds } ?: phases.firstOrNull()

    /** Het begin van de fase na `seconds`, of `null`. */
    fun nextAfter(seconds: Long): Long? = phases.firstOrNull { it.from > seconds }?.from
  }

  fun load(): State? {
    val text = json
    if (text.isEmpty()) return null
    return try {
      val root = JSONObject(text)
      val phases = root.getJSONArray("phases")
      State(
        List(phases.length()) { index ->
          val phase = phases.getJSONObject(index)
          val lessons = phase.getJSONArray("lessons")
          Phase(
            from = phase.getLong("from"),
            title = phase.optString("title"),
            date = phase.optString("date"),
            today = phase.optBoolean("today"),
            lessons = List(lessons.length()) { at ->
              val lesson = lessons.getJSONObject(at)
              Lesson(
                course = lesson.optString("course"),
                place = lesson.optString("place"),
                start = lesson.optString("start"),
                end = lesson.optString("end"),
                startMin = lesson.optInt("startMin"),
                endMin = lesson.optInt("endMin"),
                from = lesson.getLong("from"),
                until = lesson.getLong("until"),
              )
            },
            next = phase.optInt("next"),
            busy = phase.optBoolean("busy"),
            line = phase.optString("line"),
            rest = phase.optString("rest"),
            free = if (phase.isNull("free")) null else phase.optString("free"),
          )
        },
        root.optJSONObject("labels") ?: JSONObject(),
      )
    } catch (error: Exception) {
      // Een onleesbare stand: dan toont de widget niets, tot de app een nieuwe klaarzet.
      null
    }
  }

  companion object {
    /** Bij `setLessons`: beide widgets opnieuw tekenen. */
    fun refreshAll(context: Context) {
      LessonsWidgetProvider.refresh(context)
      DayWidgetProvider.refresh(context)
    }

    /** Een tik opent je planning onder Kalender. */
    fun openPlanning(context: Context, code: Int): PendingIntent {
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse("vtk://kalender"))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      return PendingIntent.getActivity(context, code, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    /**
     * Tekent de widget opnieuw op `at` (ms). Niet op de seconde: Android mag het een paar
     * minuten uitstellen, en daarvoor is geen extra toestemming nodig.
     */
    fun schedule(context: Context, provider: Class<*>, code: Int, at: Long?) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, provider))
      val intent = Intent(context, provider)
        .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      val pending = PendingIntent.getBroadcast(context, code, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      val alarms = context.getSystemService(AlarmManager::class.java)
      alarms.cancel(pending)
      if (at != null && ids.isNotEmpty()) alarms.set(AlarmManager.RTC, at, pending)
    }
  }
}
