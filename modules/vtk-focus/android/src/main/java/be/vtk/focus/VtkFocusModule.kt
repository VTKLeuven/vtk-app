package be.vtk.focus

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** De JS-kant staat in `src/focus.ts`; die legt ook uit waarom dit optioneel is. */
class VtkFocusModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("VtkFocus")

    Function("canLock") { true }

    Function("permissions") {
      mapOf(
        "usage" to FocusService.hasUsageAccess(context),
        "overlay" to Settings.canDrawOverlays(context),
      )
    }

    Function("openPermission") { which: String ->
      val target = Uri.parse("package:${context.packageName}")
      val action = if (which == "usage") Settings.ACTION_USAGE_ACCESS_SETTINGS else Settings.ACTION_MANAGE_OVERLAY_PERMISSION
      try {
        context.startActivity(Intent(action, target).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (error: Exception) {
        // Niet elk toestel kent de pagina van één app; dan de lijst.
        context.startActivity(Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }

    /** Alle apps met een icoon, behalve wat toch altijd mag. */
    AsyncFunction("listApps") {
      val packages = context.packageManager
      val always = FocusService.alwaysAllowed(context)
      val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      packages.queryIntentActivities(intent, 0)
        .map { it.activityInfo.packageName to it.loadLabel(packages).toString() }
        .filter { (id, _) -> id !in always }
        .distinctBy { (id, _) -> id }
        .sortedBy { (_, label) -> label.lowercase() }
        .map { (id, label) -> mapOf("id" to id, "label" to label) }
    }

    Function("getAllowed") { FocusStore(context).allowed.toList() }

    Function("setAllowed") { ids: List<String> -> FocusStore(context).allowed = ids.toSet() }

    Function("setLabels") { labels: Map<String, String> -> FocusStore(context).setLabels(labels) }

    /** De widgets met je lessen, als JSON (`src/lessonsWidget.ts`). Leeg vergeet ze. */
    Function("setLessons") { json: String ->
      LessonsStore(context).json = json
      LessonsStore.refreshAll(context)
    }

    AsyncFunction("lock") { until: Double, windows: List<Double> ->
      if (!FocusService.hasUsageAccess(context) || !Settings.canDrawOverlays(context)) {
        throw IllegalStateException("PERMISSION")
      }
      val store = FocusStore(context)
      store.lostAt = 0L
      store.lockUntil = until.toLong()
      store.lockWindows = windows.map { it.toLong() }
      store.lastTick = System.currentTimeMillis()
      store.lockActive = true
      context.startForegroundService(Intent(context, FocusService::class.java))
      Unit
    }

    /** Enkel het einde verzetten; zet een weggevallen slot niet terug aan. */
    Function("extend") { until: Double, windows: List<Double> ->
      val store = FocusStore(context)
      if (store.lockActive) {
        store.lockUntil = until.toLong()
        store.lockWindows = windows.map { it.toLong() }
      }
    }

    Function("unlock") {
      val store = FocusStore(context)
      store.lockActive = false
      store.lostAt = 0L
      context.stopService(Intent(context, FocusService::class.java))
      Unit
    }

    /** `locked` is wat er nu echt staat; `lostAt` (ms) wanneer het wegviel, of 0. */
    Function("lockState") {
      val store = FocusStore(context)
      val locked = store.lockActive && FocusService.running && System.currentTimeMillis() < store.lockUntil
      val lostAt = when {
        locked -> 0L
        store.lostAt > 0L -> store.lostAt
        // De service werd hard gestopt (of de telefoon herstartte).
        store.lockActive -> minOf(store.lastTick, store.lockUntil)
        else -> 0L
      }
      mapOf("locked" to locked, "lostAt" to lostAt.toDouble())
    }

    Function("setTimer") { state: String, seconds: Double, closesAt: Double, title: String, target: Double, windows: List<Double> ->
      FocusStore(context).setTimer(
        state, seconds.toLong(), System.currentTimeMillis(), closesAt.toLong(), title, target.toLong(), windows.map { it.toLong() },
      )
      StudyWidgetProvider.refresh(context)
      StudyNotification.refresh(context)
    }
  }
}
