package be.vtk.focus

import android.content.Context
import android.content.SharedPreferences

/**
 * Wat het slot en de widget delen. Alles staat in SharedPreferences en niet in
 * het geheugen: de service en de widget draaien ook wanneer de app dicht is, en
 * Android kan het proces op elk moment opnieuw starten.
 */
internal class FocusStore(context: Context) {
  private val prefs: SharedPreferences =
    context.applicationContext.getSharedPreferences("vtk_focus", Context.MODE_PRIVATE)

  /** Het slot hoort aan te staan. Blijft waar als de service gestopt werd door iets anders dan de app. */
  var lockActive: Boolean
    get() = prefs.getBoolean("lockActive", false)
    set(value) = prefs.edit().putBoolean("lockActive", value).apply()

  /** Wanneer het slot er vanzelf afgaat (ms). */
  var lockUntil: Long
    get() = prefs.getLong("lockUntil", 0L)
    set(value) = prefs.edit().putLong("lockUntil", value).apply()

  /** Laatste moment waarop de service zeker aan het waken was (ms). */
  var lastTick: Long
    get() = prefs.getLong("lastTick", 0L)
    set(value) = prefs.edit().putLong("lastTick", value).apply()

  /** Wanneer het slot wegviel zonder dat de app het vroeg (ms), of 0. */
  var lostAt: Long
    get() = prefs.getLong("lostAt", 0L)
    set(value) = prefs.edit().putLong("lostAt", value).apply()

  /** De rondes van een pomodoro voor het slot, als `[begin, einde, ...]` (ms). Leeg: altijd op slot. */
  var lockWindows: List<Long>
    get() = windowsOf("lockWindows")
    set(value) = prefs.edit().putString("lockWindows", value.joinToString(",")).apply()

  private fun windowsOf(key: String): List<Long> =
    (prefs.getString(key, "") ?: "").split(",").mapNotNull { it.toLongOrNull() }

  var allowed: Set<String>
    get() = prefs.getStringSet("allowed", emptySet())?.toSet() ?: emptySet()
    set(value) = prefs.edit().putStringSet("allowed", value.toSet()).apply()

  fun label(key: String): String = prefs.getString("label.$key", "") ?: ""

  fun setLabels(labels: Map<String, String>) {
    val edit = prefs.edit()
    labels.forEach { (key, value) -> edit.putString("label.$key", value) }
    edit.apply()
  }

  /** De teller zoals de widget ze toont. `timerState`: idle, running of paused. */
  val timerState: String get() = prefs.getString("timerState", "idle") ?: "idle"
  val timerSeconds: Long get() = prefs.getLong("timerSeconds", 0L)
  val timerAt: Long get() = prefs.getLong("timerAt", 0L)
  val timerClosesAt: Long get() = prefs.getLong("timerClosesAt", 0L)
  val timerTitle: String get() = prefs.getString("timerTitle", "") ?: ""
  /** Wanneer het gebouw af is (seconden), of 0 bij een stopwatch. */
  val timerTarget: Long get() = prefs.getLong("timerTarget", 0L)
  val timerWindows: List<Long> get() = windowsOf("timerWindows")

  /** De teller op dit moment, met de pauze van een pomodoro en het einde van de sessie verrekend. */
  fun timerNow(now: Long): TimerNow {
    val windows = timerWindows
    val state = when {
      timerState == "idle" || timerClosesAt in 1..now -> "idle"
      timerState == "running" && isBreak(windows, now) -> "break"
      else -> timerState
    }
    val since = when {
      timerState != "running" -> 0L
      windows.isEmpty() -> maxOf(0L, now - timerAt)
      else -> rounds(windows).sumOf { (begin, end) -> maxOf(0L, minOf(now, end) - maxOf(timerAt, begin)) }
    }
    return TimerNow(state, timerSeconds * 1000 + since)
  }

  fun setTimer(state: String, seconds: Long, at: Long, closesAt: Long, title: String, target: Long, windows: List<Long>) {
    prefs.edit()
      .putString("timerState", state)
      .putLong("timerSeconds", seconds)
      .putLong("timerAt", at)
      .putLong("timerClosesAt", closesAt)
      .putString("timerTitle", title)
      .putLong("timerTarget", target)
      .putString("timerWindows", windows.joinToString(","))
      .apply()
  }

  companion object {
    private fun rounds(windows: List<Long>): List<Pair<Long, Long>> =
      windows.chunked(2).filter { it.size == 2 }.map { it[0] to it[1] }

    /** Tussen twee rondes van een pomodoro. */
    fun isBreak(windows: List<Long>, now: Long): Boolean =
      windows.isNotEmpty() && rounds(windows).none { (begin, end) -> now in begin until end }
  }
}

/** `state`: idle, running, paused of break. `millis` is wat er op de klok staat. */
internal data class TimerNow(val state: String, val millis: Long)
