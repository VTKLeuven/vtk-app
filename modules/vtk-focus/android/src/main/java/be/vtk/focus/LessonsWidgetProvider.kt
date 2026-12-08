package be.vtk.focus

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.view.View
import android.widget.RemoteViews

/**
 * Je volgende drie lessen op het startscherm (december 2026, voorstel A): het uur, het vak en
 * het lokaal, met "Nu" bij wat bezig is. Wat er staat, zette de app klaar (`LessonsStore`); een
 * alarm tekent de widget opnieuw wanneer de volgende fase begint.
 */
class LessonsWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    refresh(context)
  }

  companion object {
    private val ROWS = listOf(
      Row(R.id.vtk_lessons_row1, R.id.vtk_lessons_time1, R.id.vtk_lessons_course1, R.id.vtk_lessons_place1, R.id.vtk_lessons_pill1),
      Row(R.id.vtk_lessons_row2, R.id.vtk_lessons_time2, R.id.vtk_lessons_course2, R.id.vtk_lessons_place2, R.id.vtk_lessons_pill2),
      Row(R.id.vtk_lessons_row3, R.id.vtk_lessons_time3, R.id.vtk_lessons_course3, R.id.vtk_lessons_place3, R.id.vtk_lessons_pill3),
    )

    private data class Row(val row: Int, val time: Int, val course: Int, val place: Int, val pill: Int)

    fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, LessonsWidgetProvider::class.java))
      if (ids.isEmpty()) return
      val state = LessonsStore(context).load()
      val now = System.currentTimeMillis() / 1000
      val views = render(context, state, now)
      ids.forEach { manager.updateAppWidget(it, views) }
      LessonsStore.schedule(context, LessonsWidgetProvider::class.java, 11, state?.nextAfter(now)?.let { it * 1000 + 1_000 })
    }

    private fun render(context: Context, state: LessonsStore.State?, now: Long): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.vtk_lessons_widget)
      views.setOnClickPendingIntent(R.id.vtk_lessons_root, LessonsStore.openPlanning(context, 10))
      val phase = state?.phaseAt(now)
      val upcoming = phase?.upcoming.orEmpty().take(3)

      views.setTextViewText(R.id.vtk_lessons_title, phase?.title ?: "")
      if (upcoming.isEmpty()) {
        ROWS.forEach { views.setViewVisibility(it.row, View.GONE) }
        views.setViewVisibility(R.id.vtk_lessons_empty, View.VISIBLE)
        views.setTextViewText(
          R.id.vtk_lessons_empty,
          phase?.line ?: context.getString(R.string.vtk_lessons_widget_description),
        )
        views.setTextViewText(R.id.vtk_lessons_rest, "")
        return views
      }

      views.setViewVisibility(R.id.vtk_lessons_empty, View.GONE)
      ROWS.forEachIndexed { index, row ->
        val lesson = upcoming.getOrNull(index)
        if (lesson == null) {
          views.setViewVisibility(row.row, View.INVISIBLE)
          return@forEachIndexed
        }
        views.setViewVisibility(row.row, View.VISIBLE)
        views.setTextViewText(row.time, lesson.start)
        views.setTextViewText(row.course, lesson.course)
        views.setTextViewText(row.place, lesson.place)
        views.setViewVisibility(row.place, if (lesson.place.isEmpty()) View.GONE else View.VISIBLE)
        // Een les die bezig is, krijgt "Nu" in het geel. De minuten tot een les telt Android niet
        // af zonder elke minuut wakker te worden; het uur staat er al.
        val busy = index == 0 && phase?.busy == true
        views.setViewVisibility(row.pill, if (busy) View.VISIBLE else View.GONE)
        if (busy) views.setTextViewText(row.pill, state?.label("now", "Nu") ?: "Nu")
      }
      views.setTextViewText(R.id.vtk_lessons_rest, phase?.takeIf { it.today }?.rest ?: "")
      return views
    }
  }
}
