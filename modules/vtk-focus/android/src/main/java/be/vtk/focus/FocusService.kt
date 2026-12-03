package be.vtk.focus

import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.telecom.TelecomManager
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Houdt de andere apps op slot zolang de teller loopt.
 *
 * Elke seconde kijkt de service welke app vooraan staat. Is die niet toegelaten,
 * dan komt er een scherm overheen met één knop, terug naar VTK. Telefoneren, een
 * wekker, de instellingen en het startscherm blijven altijd bereikbaar.
 *
 * De service stopt vanzelf op `lockUntil`, het moment waarop de server de sessie
 * sluit. Zo blijft niemand opgesloten achter een vergeten teller.
 */
class FocusService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private lateinit var store: FocusStore
  private lateinit var always: Set<String>
  private var overlay: View? = null
  private var foreground: String? = null
  private var readFrom = 0L
  private var resting = false

  private val tick = object : Runnable {
    override fun run() {
      if (!step()) return
      val awake = getSystemService(PowerManager::class.java).isInteractive
      handler.postDelayed(this, if (awake) 1_000L else 5_000L)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    store = FocusStore(this)
    always = alwaysAllowed(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    try {
      val notification = StudyNotification.build(this, locked = true)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        startForeground(StudyNotification.ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      } else {
        startForeground(StudyNotification.ID, notification)
      }
    } catch (error: Exception) {
      // Na een herstart door het systeem mag dit soms niet meer. De app ziet dan
      // aan `lastTick` tot wanneer het slot er stond.
      stopSelf()
      return START_NOT_STICKY
    }
    if (!store.lockActive) {
      stopSelf()
      return START_NOT_STICKY
    }
    running = true
    if (readFrom == 0L) readFrom = System.currentTimeMillis() - 10 * 60_000L
    handler.removeCallbacks(tick)
    handler.post(tick)
    return START_STICKY
  }

  override fun onDestroy() {
    running = false
    handler.removeCallbacks(tick)
    hideOverlay()
    super.onDestroy()
    // Loopt de teller door zonder slot, dan neemt de gewone melding het over.
    StudyNotification.refresh(this)
  }

  /** Eén controle. Geeft `false` wanneer de service klaar is. */
  private fun step(): Boolean {
    val now = System.currentTimeMillis()
    if (!store.lockActive) {
      stopSelf()
      return false
    }
    if (now >= store.lockUntil) {
      store.lostAt = store.lockUntil
      store.lockActive = false
      StudyWidgetProvider.refresh(this)
      stopSelf()
      return false
    }
    if (!hasUsageAccess(this) || !Settings.canDrawOverlays(this)) {
      // De toestemming is ingetrokken: het slot staat er niet meer.
      store.lostAt = now
      store.lockActive = false
      stopSelf()
      return false
    }
    if (now - store.lastTick > 15_000L) store.lastTick = now

    readForeground(now)
    // De pauze van een pomodoro: de apps zijn open, en de service blijft waken.
    val rest = FocusStore.isBreak(store.lockWindows, now)
    if (rest != resting) {
      resting = rest
      StudyWidgetProvider.refresh(this)
      StudyNotification.refresh(this)
    }
    if (rest) {
      hideOverlay()
      return true
    }
    val app = foreground
    if (app == null || app in always || app in store.allowed || inCall()) hideOverlay() else showOverlay()
    return true
  }

  private fun readForeground(now: Long) {
    val usage = getSystemService(UsageStatsManager::class.java)
    val events = usage.queryEvents(readFrom, now) ?: return
    val event = UsageEvents.Event()
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      // ACTIVITY_RESUMED en het oudere MOVE_TO_FOREGROUND zijn dezelfde waarde (1).
      @Suppress("DEPRECATION")
      if (event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) foreground = event.packageName
    }
    // Een event komt soms een tel te laat in de lijst; twee keer lezen kan geen kwaad.
    readFrom = now - 3_000L
  }

  private fun inCall(): Boolean {
    val mode = getSystemService(AudioManager::class.java).mode
    return mode == AudioManager.MODE_RINGTONE || mode == AudioManager.MODE_IN_CALL || mode == AudioManager.MODE_IN_COMMUNICATION
  }

  private fun showOverlay() {
    if (overlay != null) return
    val view = buildOverlay()
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.OPAQUE,
    )
    try {
      getSystemService(WindowManager::class.java).addView(view, params)
      overlay = view
    } catch (error: Exception) {
      // Geen overlay mogelijk (toestemming net weg); de volgende tel ziet dat.
    }
  }

  private fun hideOverlay() {
    val view = overlay ?: return
    overlay = null
    try {
      getSystemService(WindowManager::class.java).removeView(view)
    } catch (error: Exception) {
      // Al weg.
    }
  }

  private fun buildOverlay(): View {
    val dp = { value: Int ->
      TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()
    }
    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(YELLOW)
      setPadding(dp(32), dp(32), dp(32), dp(32))
      addView(TextView(context).apply {
        text = store.label("shieldTitle")
        setTextColor(NAVY)
        textSize = 28f
        gravity = Gravity.CENTER
        setTypeface(typeface, android.graphics.Typeface.BOLD)
      })
      addView(TextView(context).apply {
        text = store.label("shieldBody")
        setTextColor(NAVY)
        textSize = 16f
        gravity = Gravity.CENTER
        setPadding(0, dp(12), 0, dp(28))
      })
      addView(
        Button(context).apply {
          text = store.label("shieldButton")
          isAllCaps = false
          setTextColor(YELLOW)
          textSize = 16f
          background = GradientDrawable().apply {
            setColor(NAVY)
            cornerRadius = dp(26).toFloat()
          }
          setPadding(dp(28), dp(14), dp(28), dp(14))
          setOnClickListener { openApp() }
        },
        LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT),
      )
    }
  }

  private fun openApp() {
    launchIntent(this)?.let { startActivity(it) }
  }

  companion object {
    private val NAVY = Color.parseColor("#0E1A36")
    private val YELLOW = Color.parseColor("#FFD23F")

    /** De service waakt in dit proces. */
    @Volatile
    var running = false
      private set

    fun launchIntent(context: Context): Intent? =
      context.packageManager.getLaunchIntentForPackage(context.packageName)
        ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    fun hasUsageAccess(context: Context): Boolean {
      val ops = context.getSystemService(android.app.AppOpsManager::class.java)
      @Suppress("DEPRECATION")
      val mode = ops.checkOpNoThrow(
        android.app.AppOpsManager.OPSTR_GET_USAGE_STATS,
        android.os.Process.myUid(),
        context.packageName,
      )
      return mode == android.app.AppOpsManager.MODE_ALLOWED
    }

    /** Wat nooit op slot gaat: VTK zelf, het startscherm, telefoon, wekker en instellingen. */
    fun alwaysAllowed(context: Context): Set<String> {
      val packages = context.packageManager
      val found = mutableSetOf(
        context.packageName,
        "android",
        "com.android.systemui",
        "com.android.settings",
        "com.android.phone",
        "com.android.server.telecom",
        "com.android.incallui",
        "com.samsung.android.incallui",
        "com.android.emergency",
        "com.google.android.permissioncontroller",
        "com.android.permissioncontroller",
      )
      val intents = listOf(
        Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME),
        Intent(Intent.ACTION_DIAL),
        Intent(android.provider.AlarmClock.ACTION_SHOW_ALARMS),
        Intent(Settings.ACTION_SETTINGS),
      )
      for (intent in intents) {
        packages.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName?.let(found::add)
      }
      context.getSystemService(TelecomManager::class.java)?.defaultDialerPackage?.let(found::add)
      return found
    }
  }
}
