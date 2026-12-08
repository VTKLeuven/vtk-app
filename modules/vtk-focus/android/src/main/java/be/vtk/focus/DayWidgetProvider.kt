package be.vtk.focus

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Bundle
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.widget.RemoteViews
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/**
 * Je dag als strook op het startscherm (december 2026, voorstel C): je lessen als navy blokken
 * op hun uur, wat voorbij is in grijs, een rode lijn voor nu, en je volgende drie lessen
 * eronder. De strook is een beeld, want een widget op Android kan zelf niet tekenen.
 */
class DayWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    refresh(context)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    refresh(context)
  }

  companion object {
    private val NAVY = Color.parseColor("#0E1A36")
    private val MUTED = Color.parseColor("#5C667F")
    /** `PLANNING.danger` in `src/theme/tokens.ts`. */
    private val NOW = Color.parseColor("#DC2626")
    private val DONE = Color.argb(26, 14, 26, 54)
    private val LINES = listOf(R.id.vtk_day_line1, R.id.vtk_day_line2, R.id.vtk_day_line3)
    /** Zo vaak schuift de lijn voor nu op, zolang het vandaag is. */
    private const val STEP_MS = 15 * 60 * 1000L

    fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, DayWidgetProvider::class.java))
      if (ids.isEmpty()) return
      val state = LessonsStore(context).load()
      val nowMs = System.currentTimeMillis()
      val now = nowMs / 1000
      ids.forEach { id -> manager.updateAppWidget(id, render(context, manager, id, state, now)) }
      val phase = state?.phaseAt(now)
      val next = state?.nextAfter(now)?.let { it * 1000 + 1_000 }
      val line = if (phase != null && phase.today && phase.lessons.isNotEmpty()) nowMs + STEP_MS else null
      LessonsStore.schedule(context, DayWidgetProvider::class.java, 12, listOfNotNull(next, line).minOrNull())
    }

    private fun render(context: Context, manager: AppWidgetManager, id: Int, state: LessonsStore.State?, now: Long): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.vtk_day_widget)
      views.setOnClickPendingIntent(R.id.vtk_day_root, LessonsStore.openPlanning(context, 13))
      val phase = state?.phaseAt(now)
      val lessons = phase?.lessons.orEmpty()
      views.setTextViewText(R.id.vtk_day_title, phase?.title ?: context.getString(R.string.vtk_day_widget_name))
      views.setTextViewText(R.id.vtk_day_free, if (lessons.isEmpty()) "" else phase?.free ?: "")

      val from = min(8.0, floor((lessons.minOfOrNull { it.startMin } ?: 480) / 60.0)) * 60
      val to = max(from + 60, max(18.0, ceil((lessons.maxOfOrNull { it.endMin } ?: 1080) / 60.0)) * 60)
      views.setTextViewText(R.id.vtk_day_hour1, "${(from / 60).toInt()}:00")
      views.setTextViewText(R.id.vtk_day_hour2, "${((from + to) / 120).toInt()}:00")
      views.setTextViewText(R.id.vtk_day_hour3, "${(to / 60).toInt()}:00")

      val density = context.resources.displayMetrics.density
      val widthDp = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 300).coerceAtLeast(120)
      val width = ((widthDp - 24) * density).toInt().coerceIn(100, 1600)
      val height = (38 * density).toInt()
      val nowMinute = phase?.takeIf { it.today }?.lessons?.firstOrNull()?.let { it.startMin + (now - it.from) / 60.0 }
      views.setImageViewBitmap(R.id.vtk_day_bar, bar(lessons, phase?.next ?: 0, from, to, nowMinute, width, height, density))

      val upcoming = phase?.upcoming.orEmpty().take(3)
      LINES.forEachIndexed { index, line ->
        val lesson = upcoming.getOrNull(index)
        views.setTextViewText(line, if (lesson == null) (if (index == 0) phase?.line ?: "" else "") else row(lesson))
      }
      return views
    }

    /** "10:45  Elektrische netwerken  Aula De Molen", met het uur vet en het lokaal gedempt. */
    private fun row(lesson: LessonsStore.Lesson): CharSequence {
      val text = SpannableStringBuilder()
      text.append(lesson.start, StyleSpan(Typeface.BOLD), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      text.append("  ").append(lesson.course, StyleSpan(Typeface.BOLD), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      if (lesson.place.isNotEmpty()) {
        text.append("  ").append(lesson.place, ForegroundColorSpan(MUTED), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      }
      return text
    }

    private fun bar(
      lessons: List<LessonsStore.Lesson>,
      next: Int,
      from: Double,
      to: Double,
      nowMinute: Double?,
      width: Int,
      height: Int,
      density: Float,
    ): Bitmap {
      val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(bitmap)
      val paint = Paint(Paint.ANTI_ALIAS_FLAG)
      val x = { minute: Double -> ((minute - from) / (to - from) * width).toFloat() }
      val top = 4 * density
      val bottom = height - 4 * density
      val radius = 7 * density
      lessons.forEachIndexed { index, lesson ->
        paint.color = if (index < next) DONE else NAVY
        val left = x(lesson.startMin.toDouble())
        val right = max(left + 4 * density, x(lesson.endMin.toDouble()) - 3 * density)
        canvas.drawRoundRect(RectF(left, top, right, bottom), radius, radius, paint)
      }
      if (nowMinute != null && nowMinute in from..to) {
        paint.color = NOW
        val at = x(nowMinute)
        canvas.drawRect(at - density, 0f, at + density, height.toFloat(), paint)
      }
      return bitmap
    }
  }
}
