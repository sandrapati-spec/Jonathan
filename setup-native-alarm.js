/* ============================================================
   JONATHAN v3.5 — NATIVE ANDROID SETUP INJECTOR
   Run automatically by GitHub Actions after `npx cap sync android`.
   Injects:
     1) JonathanAlarmStorage.java  (SharedPreferences persistence, native repeat & ringtone cache)
     2) JonathanAlarmService.java  (Looping Alarm / Slot Reminder Service + custom ringtone playback)
     3) JonathanAlarmReceiver.java (Exact AlarmClock BroadcastReceiver + WakeLock handoff + auto-repeat)
     4) JonathanBootReceiver.java  (Reschedules all alarms & full-screen slots after phone reboot)
     5) JonathanAlarmPlugin.java   (Capacitor 8 bridge: Alarms, Slot Reminders, Ringtone Cache, Shortcuts)
     6) MainActivity.java          (Dynamic lock-screen wake + FLAG_KEEP_SCREEN_ON + consumed intents)
     7) Custom Adaptive App Icon   (Navy-to-Royal-Blue J emblem vector)
     8) Navy-Blue Splash Screen    (Android 12+ Theme.SplashScreen + brand colors)
     9) Home-Screen App Shortcuts  (Long-press icon: Talk, Voice Diary, Daily Summary, Alarms)
    10) AndroidManifest.xml        (Permissions incl. RECEIVE_BOOT_COMPLETED, Receivers, Service, Shortcuts)
   ============================================================ */
const fs = require('fs');
const path = require('path');

const MANIFEST_PATH = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
const GRADLE_PATH = path.join('android', 'app', 'build.gradle');
const RES_DIR = path.join('android', 'app', 'src', 'main', 'res');

// Detect actual Android applicationId / package from build.gradle (fallback: com.srujan.jonathan)
let APP_ID = 'com.srujan.jonathan';
try {
  if (fs.existsSync(GRADLE_PATH)) {
    const gradleText = fs.readFileSync(GRADLE_PATH, 'utf8');
    const m = gradleText.match(/applicationId\s+["']([^"']+)["']/);
    if (m && m[1]) APP_ID = m[1].trim();
  }
} catch (_) {}

const PKG_DIR = path.join('android', 'app', 'src', 'main', 'java', ...APP_ID.split('.'));
fs.mkdirSync(PKG_DIR, { recursive: true });

/* ============================================================
   1. JAVA NATIVE ALARM, REBOOT PERSISTENCE & SHORTCUT CLASSES
   ============================================================ */
const alarmStorageJava = `package ${APP_ID};

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import org.json.JSONObject;
import java.io.File;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

public class JonathanAlarmStorage {
    private static final String PREFS_NAME = "jonathan_native_alarms_v35";
    private static final String[] WEEKDAYS = new String[]{"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"};

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static void saveAlarmSpec(Context ctx, int reqCode, JSONObject spec) {
        try {
            prefs(ctx).edit().putString("rc_" + reqCode, spec.toString()).apply();
        } catch (Exception ignored) {}
    }

    public static JSONObject getAlarmSpec(Context ctx, int reqCode) {
        try {
            String raw = prefs(ctx).getString("rc_" + reqCode, null);
            return raw != null ? new JSONObject(raw) : null;
        } catch (Exception e) {
            return null;
        }
    }

    public static void removeAlarmSpec(Context ctx, int reqCode) {
        try {
            prefs(ctx).edit().remove("rc_" + reqCode).apply();
        } catch (Exception ignored) {}
    }

    public static String sanitizeId(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("[^a-zA-Z0-9_-]", "_");
    }

    public static File getRingtonesDir(Context ctx) {
        File dir = new File(ctx.getApplicationContext().getFilesDir(), "ringtones");
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    public static File getRingtoneFile(Context ctx, String ringtoneId) {
        if (ringtoneId == null || ringtoneId.trim().isEmpty()) return null;
        String safe = sanitizeId(ringtoneId.trim());
        if (safe.isEmpty()) return null;
        File dir = getRingtonesDir(ctx);
        File[] files = dir.listFiles();
        if (files == null) return null;
        String prefix = safe + ".";
        for (File f : files) {
            if (f != null && f.isFile() && f.length() > 0 && (f.getName().equals(safe) || f.getName().startsWith(prefix))) {
                return f;
            }
        }
        return null;
    }

    public static long computeNextTriggerMs(String timeHHMM, String repeatDaysCsv, long afterMs) {
        if (timeHHMM == null || !timeHHMM.contains(":")) return -1L;
        try {
            String[] parts = timeHHMM.trim().split(":");
            int h = Integer.parseInt(parts[0]);
            int m = Integer.parseInt(parts[1]);
            Set<String> allowed = new HashSet<>();
            if (repeatDaysCsv != null && !repeatDaysCsv.trim().isEmpty()) {
                for (String token : repeatDaysCsv.split(",")) {
                    String clean = token.trim();
                    if (!clean.isEmpty()) allowed.add(clean);
                }
            }
            boolean isOneTime = allowed.isEmpty();

            Calendar base = Calendar.getInstance();
            base.setTimeInMillis(afterMs);
            for (int dayOffset = 0; dayOffset <= 8; dayOffset++) {
                Calendar cand = (Calendar) base.clone();
                cand.add(Calendar.DAY_OF_YEAR, dayOffset);
                cand.set(Calendar.HOUR_OF_DAY, h);
                cand.set(Calendar.MINUTE, m);
                cand.set(Calendar.SECOND, 0);
                cand.set(Calendar.MILLISECOND, 0);
                if (cand.getTimeInMillis() <= afterMs) continue;
                int dowIdx = cand.get(Calendar.DAY_OF_WEEK) - 1;
                if (dowIdx < 0 || dowIdx >= WEEKDAYS.length) continue;
                String dayKey = WEEKDAYS[dowIdx];
                if (isOneTime || allowed.contains(dayKey)) {
                    return cand.getTimeInMillis();
                }
            }
        } catch (Exception ignored) {}
        return -1L;
    }

    public static boolean scheduleExact(Context ctx, int reqCode, long triggerAtMs, JSONObject spec) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null || spec == null) return false;

        Intent intent = new Intent(ctx, JonathanAlarmReceiver.class);
        intent.putExtra("request_code", reqCode);
        intent.putExtra("alarm_mode", spec.optString("mode", "alarm"));
        intent.putExtra("alarm_id", spec.optString("id", "alarm"));
        intent.putExtra("alarm_label", spec.optString("label", "Morning Wake Up"));
        intent.putExtra("alarm_challenge", spec.optString("challenge", "math"));
        intent.putExtra("alarm_difficulty", spec.optString("difficulty", "medium"));
        intent.putExtra("alarm_ringtone", spec.optString("ringtoneMediaId", ""));
        intent.putExtra("slot_notes", spec.optString("slotNotes", ""));
        intent.putExtra("slot_time", spec.optString("slotTime", ""));
        intent.putExtra("sound_type", spec.optString("soundType", "alarm"));

        PendingIntent opPi = PendingIntent.getBroadcast(
            ctx,
            reqCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent showIntent = new Intent(ctx, MainActivity.class);
        PendingIntent showPi = PendingIntent.getActivity(
            ctx,
            reqCode + 5000,
            showIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(triggerAtMs, showPi);
        am.setAlarmClock(info, opPi);
        return true;
    }

    public static void cancelExact(Context ctx, int reqCode) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent intent = new Intent(ctx, JonathanAlarmReceiver.class);
        PendingIntent opPi = PendingIntent.getBroadcast(
            ctx,
            reqCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        am.cancel(opPi);
    }

    /** Called natively by JonathanAlarmReceiver right when an alarm fires so repeating alarms never miss future days. */
    public static void rescheduleNextAfterFire(Context ctx, int reqCode) {
        if (reqCode <= 0) return;
        JSONObject spec = getAlarmSpec(ctx, reqCode);
        if (spec == null) return;
        String repeatDaysCsv = spec.optString("repeatDaysCsv", "").trim();
        String timeHHMM = spec.optString("timeHHMM", "").trim();
        if (repeatDaysCsv.isEmpty() || timeHHMM.isEmpty()) {
            removeAlarmSpec(ctx, reqCode);
            return;
        }
        long nextMs = computeNextTriggerMs(timeHHMM, repeatDaysCsv, System.currentTimeMillis() + 61000L);
        if (nextMs > 0) {
            try {
                spec.put("triggerAtMs", nextMs);
                saveAlarmSpec(ctx, reqCode, spec);
                scheduleExact(ctx, reqCode, nextMs, spec);
            } catch (Exception ignored) {}
        }
    }

    /** Called natively after phone reboot, app update, or timezone change. */
    public static void rescheduleAllFromStorage(Context ctx) {
        Map<String, ?> all = prefs(ctx).getAll();
        if (all == null || all.isEmpty()) return;
        long now = System.currentTimeMillis();
        for (Map.Entry<String, ?> entry : all.entrySet()) {
            String key = entry.getKey();
            if (key == null || !key.startsWith("rc_")) continue;
            try {
                int reqCode = Integer.parseInt(key.substring(3));
                JSONObject spec = new JSONObject(String.valueOf(entry.getValue()));
                long triggerAtMs = spec.optLong("triggerAtMs", -1L);
                String repeatDaysCsv = spec.optString("repeatDaysCsv", "").trim();
                String timeHHMM = spec.optString("timeHHMM", "").trim();

                if (triggerAtMs > now + 2000L) {
                    scheduleExact(ctx, reqCode, triggerAtMs, spec);
                } else if (!repeatDaysCsv.isEmpty() && !timeHHMM.isEmpty()) {
                    long nextMs = computeNextTriggerMs(timeHHMM, repeatDaysCsv, now + 2000L);
                    if (nextMs > 0) {
                        spec.put("triggerAtMs", nextMs);
                        saveAlarmSpec(ctx, reqCode, spec);
                        scheduleExact(ctx, reqCode, nextMs, spec);
                    }
                } else {
                    removeAlarmSpec(ctx, reqCode);
                }
            } catch (Exception ignored) {}
        }
    }
}
`;

const bootReceiverJava = `package ${APP_ID};

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class JonathanBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String act = intent.getAction();
        if (
            Intent.ACTION_BOOT_COMPLETED.equals(act) ||
            Intent.ACTION_MY_PACKAGE_REPLACED.equals(act) ||
            Intent.ACTION_TIME_CHANGED.equals(act) ||
            Intent.ACTION_TIMEZONE_CHANGED.equals(act)
        ) {
            JonathanAlarmStorage.rescheduleAllFromStorage(context);
        }
    }
}
`;

const alarmServiceJava = `package ${APP_ID};

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import androidx.core.app.NotificationCompat;
import java.io.File;

public class JonathanAlarmService extends Service {
    public static final String ALARM_CHANNEL_ID = "jonathan_alarm_channel_v1";
    public static final String SLOT_CHANNEL_ID = "jonathan_slot_reminder_channel_v1";
    public static final int NOTIF_ID = 9001;
    public static volatile boolean isRinging = false;
    public static volatile String currentMode = "alarm";
    public static volatile boolean isTestAlarm = false;

    private MediaPlayer mediaPlayer;
    private Vibrator vibrator;
    private PowerManager.WakeLock serviceWakeLock;
    private PowerManager.WakeLock screenWakeLock;
    private AudioFocusRequest audioFocusRequest;

    private String safeExtra(Intent intent, String key, String fallback) {
        if (intent == null) return fallback;
        String v = intent.getStringExtra(key);
        return v != null ? v : fallback;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Guard against OS restarting service with null intent (prevents phantom alarms)
        if (intent == null) {
            JonathanAlarmReceiver.releaseWakeLock();
            stopSelf();
            return START_NOT_STICKY;
        }

        String action = intent.getAction();
        if ("STOP_ALARM".equals(action)) {
            stopAlarmNow();
            stopSelf();
            return START_NOT_STICKY;
        }

        String mode = safeExtra(intent, "alarm_mode", "alarm");
        String alarmId = safeExtra(intent, "alarm_id", "alarm");
        String label = safeExtra(intent, "alarm_label", "slot_reminder".equals(mode) ? "Routine Slot Reminder" : "Jonathan Alarm");
        String challenge = safeExtra(intent, "alarm_challenge", "math");
        String difficulty = safeExtra(intent, "alarm_difficulty", "medium");
        String ringtone = safeExtra(intent, "alarm_ringtone", "");
        String slotNotes = safeExtra(intent, "slot_notes", "");
        String slotTime = safeExtra(intent, "slot_time", "");
        String soundType = safeExtra(intent, "sound_type", "slot_reminder".equals(mode) ? "ringtone" : "alarm");
        String triggerToken = safeExtra(intent, "trigger_token", alarmId + "_" + System.currentTimeMillis());

        boolean isSlotMode = "slot_reminder".equals(mode);

        createChannels();

        Intent fullScreenIntent = new Intent(this, MainActivity.class);
        fullScreenIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        fullScreenIntent.putExtra("jonathan_alarm_trigger", true);
        fullScreenIntent.putExtra("trigger_token", triggerToken);
        fullScreenIntent.putExtra("alarm_mode", mode);
        fullScreenIntent.putExtra("alarm_id", alarmId);
        fullScreenIntent.putExtra("alarm_label", label);
        fullScreenIntent.putExtra("alarm_challenge", challenge);
        fullScreenIntent.putExtra("alarm_difficulty", difficulty);
        fullScreenIntent.putExtra("alarm_ringtone", ringtone);
        fullScreenIntent.putExtra("slot_notes", slotNotes);
        fullScreenIntent.putExtra("slot_time", slotTime);
        fullScreenIntent.putExtra("sound_type", soundType);

        PendingIntent fullScreenPi = PendingIntent.getActivity(
            this,
            isSlotMode ? 9003 : 9002,
            fullScreenIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String notifTitle = isSlotMode ? ("📣 Slot Time: " + label) : ("⏰ " + label);
        String notifBody = isSlotMode
            ? ((slotTime.length() > 0 ? slotTime + " — " : "") + (slotNotes.length() > 0 ? slotNotes : "Tap to start your routine slot!"))
            : "Tap to open Jonathan wake-up challenge";

        String activeChannel = isSlotMode ? SLOT_CHANNEL_ID : ALARM_CHANNEL_ID;

        Notification notif = new NotificationCompat.Builder(this, activeChannel)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(notifTitle)
            .setContentText(notifBody)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(isSlotMode ? NotificationCompat.CATEGORY_REMINDER : NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(fullScreenPi)
            .setFullScreenIntent(fullScreenPi, true)
            .build();

        isRinging = true;
        currentMode = mode;
        isTestAlarm = "test_10s".equals(alarmId) || "test_slot_10s".equals(alarmId);

        acquireServiceWakeLocks();
        MainActivity.setAlarmWindowFlagsNow(true);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIF_ID, notif);
        }
        JonathanAlarmPlugin.setPendingAlarm(mode, alarmId, label, challenge, difficulty, ringtone, slotNotes, slotTime, soundType, triggerToken);

        if (!"silent".equals(soundType)) {
            startLoopingSound(soundType, ringtone);
        }
        startVibration(isSlotMode);

        // Safe to release Receiver WakeLock now that Service holds its own WakeLock
        JonathanAlarmReceiver.releaseWakeLock();

        try {
            startActivity(fullScreenIntent);
        } catch (Exception ignored) {}

        return START_NOT_STICKY;
    }

    private void createChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            if (nm.getNotificationChannel(ALARM_CHANNEL_ID) == null) {
                NotificationChannel ch = new NotificationChannel(
                    ALARM_CHANNEL_ID,
                    "Jonathan Wake-Up Alarms",
                    NotificationManager.IMPORTANCE_HIGH
                );
                ch.setDescription("Loud full-screen wake-up alarms for Jonathan");
                ch.setBypassDnd(true);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                ch.setSound(null, null);
                ch.enableVibration(false);
                nm.createNotificationChannel(ch);
            }

            if (nm.getNotificationChannel(SLOT_CHANNEL_ID) == null) {
                NotificationChannel ch2 = new NotificationChannel(
                    SLOT_CHANNEL_ID,
                    "Jonathan Full-Screen Slot Reminders",
                    NotificationManager.IMPORTANCE_HIGH
                );
                ch2.setDescription("Full-screen ringing reminders for scheduled routine slots");
                ch2.setBypassDnd(true);
                ch2.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                ch2.setSound(null, null);
                ch2.enableVibration(false);
                nm.createNotificationChannel(ch2);
            }
        }
    }

    private void startLoopingSound(String soundType, String ringtoneId) {
        stopMediaPlayer();
        int usage = "notification".equals(soundType)
            ? AudioAttributes.USAGE_NOTIFICATION_RINGTONE
            : AudioAttributes.USAGE_ALARM;
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(usage)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        requestAlarmAudioFocus(attrs);

        // 1) Try custom cached ringtone file from Jonathan Media Library first
        File customFile = JonathanAlarmStorage.getRingtoneFile(this, ringtoneId);
        if (customFile != null && customFile.exists()) {
            try {
                mediaPlayer = new MediaPlayer();
                mediaPlayer.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
                mediaPlayer.setDataSource(customFile.getAbsolutePath());
                mediaPlayer.setAudioAttributes(attrs);
                mediaPlayer.setLooping(true);
                mediaPlayer.prepare();
                mediaPlayer.start();
                return;
            } catch (Exception ignored) {
                stopMediaPlayer();
            }
        }

        // 2) Fallback to Android system alarm / ringtone / notification tone
        try {
            Uri soundUri;
            if ("ringtone".equals(soundType)) {
                soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
                if (soundUri == null) soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            } else if ("notification".equals(soundType)) {
                soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                if (soundUri == null) soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            } else {
                soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                if (soundUri == null) soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            }
            if (soundUri == null) soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);

            mediaPlayer = new MediaPlayer();
            mediaPlayer.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
            mediaPlayer.setDataSource(this, soundUri);
            mediaPlayer.setAudioAttributes(attrs);
            mediaPlayer.setLooping(true);
            mediaPlayer.prepare();
            mediaPlayer.start();
        } catch (Exception ignored) {}
    }

    private void startVibration(boolean gentle) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) vibrator = vm.getDefaultVibrator();
            } else {
                vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = gentle ? new long[]{0, 450, 750} : new long[]{0, 800, 500};
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                } else {
                    vibrator.vibrate(pattern, 0);
                }
            }
        } catch (Exception ignored) {}
    }

    private void stopMediaPlayer() {
        try {
            if (mediaPlayer != null) {
                if (mediaPlayer.isPlaying()) mediaPlayer.stop();
                mediaPlayer.release();
                mediaPlayer = null;
            }
        } catch (Exception ignored) {}
    }

    @SuppressWarnings("deprecation")
    private void acquireServiceWakeLocks() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm == null) return;
            if (serviceWakeLock == null) {
                serviceWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Jonathan:ServiceRingLock");
                serviceWakeLock.setReferenceCounted(false);
            }
            if (!serviceWakeLock.isHeld()) {
                serviceWakeLock.acquire(15 * 60 * 1000L);
            }
            if (screenWakeLock == null) {
                screenWakeLock = pm.newWakeLock(
                    PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE,
                    "Jonathan:ScreenWakeLock"
                );
                screenWakeLock.setReferenceCounted(false);
            }
            if (!screenWakeLock.isHeld()) {
                screenWakeLock.acquire(15000L);
            }
        } catch (Exception ignored) {}
    }

    private void releaseServiceWakeLocks() {
        try {
            if (screenWakeLock != null && screenWakeLock.isHeld()) {
                screenWakeLock.release();
            }
            screenWakeLock = null;
        } catch (Exception ignored) {}
        try {
            if (serviceWakeLock != null && serviceWakeLock.isHeld()) {
                serviceWakeLock.release();
            }
            serviceWakeLock = null;
        } catch (Exception ignored) {}
    }

    private void requestAlarmAudioFocus(AudioAttributes attrs) {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                    .setAudioAttributes(attrs)
                    .setAcceptsDelayedFocusGain(false)
                    .build();
                am.requestAudioFocus(audioFocusRequest);
            } else {
                am.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
            }
        } catch (Exception ignored) {}
    }

    private void abandonAlarmAudioFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
                am.abandonAudioFocusRequest(audioFocusRequest);
                audioFocusRequest = null;
            }
        } catch (Exception ignored) {}
    }

    private void stopAlarmNow() {
        isRinging = false;
        isTestAlarm = false;
        JonathanAlarmReceiver.releaseWakeLock();
        releaseServiceWakeLocks();
        abandonAlarmAudioFocus();
        stopMediaPlayer();
        try {
            if (vibrator != null) vibrator.cancel();
        } catch (Exception ignored) {}
        try {
            stopForeground(true);
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        stopAlarmNow();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`;

const alarmReceiverJava = `package ${APP_ID};

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.PowerManager;

public class JonathanAlarmReceiver extends BroadcastReceiver {
    private static final Object LOCK = new Object();
    private static PowerManager.WakeLock activeWakeLock = null;

    public static void acquireWakeLock(Context context) {
        synchronized (LOCK) {
            try {
                releaseWakeLockLocked();
                PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    activeWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Jonathan:AlarmWakeLock");
                    activeWakeLock.setReferenceCounted(false);
                    activeWakeLock.acquire(20000L);
                }
            } catch (Exception ignored) {}
        }
    }

    public static void releaseWakeLock() {
        synchronized (LOCK) {
            releaseWakeLockLocked();
        }
    }

    private static void releaseWakeLockLocked() {
        try {
            if (activeWakeLock != null && activeWakeLock.isHeld()) {
                activeWakeLock.release();
            }
            activeWakeLock = null;
        } catch (Exception ignored) {}
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        acquireWakeLock(context);

        int reqCode = intent != null ? intent.getIntExtra("request_code", -1) : -1;
        // Reschedule the next repeating day natively right away (works even if WebView never wakes)
        JonathanAlarmStorage.rescheduleNextAfterFire(context, reqCode);

        Intent svc = new Intent(context, JonathanAlarmService.class);
        String alarmId = intent != null ? intent.getStringExtra("alarm_id") : "alarm";
        svc.putExtra("trigger_token", (alarmId != null ? alarmId : "alarm") + "_" + System.currentTimeMillis());
        if (intent != null) {
            svc.putExtra("alarm_mode", intent.getStringExtra("alarm_mode"));
            svc.putExtra("alarm_id", alarmId);
            svc.putExtra("alarm_label", intent.getStringExtra("alarm_label"));
            svc.putExtra("alarm_challenge", intent.getStringExtra("alarm_challenge"));
            svc.putExtra("alarm_difficulty", intent.getStringExtra("alarm_difficulty"));
            svc.putExtra("alarm_ringtone", intent.getStringExtra("alarm_ringtone"));
            svc.putExtra("slot_notes", intent.getStringExtra("slot_notes"));
            svc.putExtra("slot_time", intent.getStringExtra("slot_time"));
            svc.putExtra("sound_type", intent.getStringExtra("sound_type"));
        }

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(svc);
            } else {
                context.startService(svc);
            }
        } catch (Exception e) {
            releaseWakeLock();
        }
    }
}
`;

const alarmPluginJava = `package ${APP_ID};

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;

@CapacitorPlugin(name = "JonathanAlarm")
public class JonathanAlarmPlugin extends Plugin {
    private static JonathanAlarmPlugin activeInstance;
    private static JSObject pendingAlarm = null;
    private static String lastNotifiedToken = null;
    private static String stoppedToken = null;
    private static String pendingShortcutAction = null;

    @Override
    public void load() {
        activeInstance = this;
    }

    public static void setPendingAlarm(
        String mode,
        String id,
        String label,
        String challenge,
        String difficulty,
        String ringtone,
        String slotNotes,
        String slotTime,
        String soundType,
        String triggerToken
    ) {
        String token = (triggerToken != null && !triggerToken.isEmpty())
            ? triggerToken
            : ((id != null ? id : "alarm") + "_" + System.currentTimeMillis());

        if (token.equals(stoppedToken)) {
            return;
        }

        JSObject obj = new JSObject();
        obj.put("mode", mode != null ? mode : "alarm");
        obj.put("id", id != null ? id : "alarm");
        obj.put("label", label != null ? label : "Jonathan Alarm");
        obj.put("challenge", challenge != null ? challenge : "math");
        obj.put("difficulty", difficulty != null ? difficulty : "medium");
        obj.put("ringtoneMediaId", ringtone != null ? ringtone : "");
        obj.put("slotNotes", slotNotes != null ? slotNotes : "");
        obj.put("slotTime", slotTime != null ? slotTime : "");
        obj.put("soundType", soundType != null ? soundType : "alarm");
        obj.put("triggerToken", token);
        obj.put("ringing", true);
        pendingAlarm = obj;

        // Deduplicate notifications so Service + MainActivity.onNewIntent never double-trigger
        if (activeInstance != null && !token.equals(lastNotifiedToken)) {
            lastNotifiedToken = token;
            activeInstance.notifyListeners("alarmTriggered", obj, true);
        }
    }

    public static void setPendingShortcut(String action) {
        if (action == null || action.isEmpty()) return;
        pendingShortcutAction = action;
        if (activeInstance != null) {
            JSObject obj = new JSObject();
            obj.put("action", action);
            activeInstance.notifyListeners("shortcutTriggered", obj, true);
        }
    }

    public static boolean handleIncomingIntent(Intent intent) {
        if (intent == null) return false;
        if (intent.getBooleanExtra("jonathan_alarm_trigger", false)) {
            // Consume immediately so activity recreation never re-triggers a dismissed alarm
            intent.removeExtra("jonathan_alarm_trigger");
            if (!JonathanAlarmService.isRinging) {
                return false;
            }
            setPendingAlarm(
                intent.getStringExtra("alarm_mode"),
                intent.getStringExtra("alarm_id"),
                intent.getStringExtra("alarm_label"),
                intent.getStringExtra("alarm_challenge"),
                intent.getStringExtra("alarm_difficulty"),
                intent.getStringExtra("alarm_ringtone"),
                intent.getStringExtra("slot_notes"),
                intent.getStringExtra("slot_time"),
                intent.getStringExtra("sound_type"),
                intent.getStringExtra("trigger_token")
            );
            return true;
        }
        Uri data = intent.getData();
        if (data != null && "jonathan".equals(data.getScheme()) && "shortcut".equals(data.getHost())) {
            String pathSeg = data.getLastPathSegment();
            intent.setData(null);
            if (pathSeg != null && !pathSeg.isEmpty()) {
                setPendingShortcut(pathSeg);
            }
        }
        return false;
    }

    @PluginMethod
    public void consumeLaunchShortcut(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("action", pendingShortcutAction != null ? pendingShortcutAction : "");
        pendingShortcutAction = null;
        call.resolve(ret);
    }

    @PluginMethod
    public void cacheRingtoneFile(PluginCall call) {
        String id = call.getString("id", "");
        String base64 = call.getString("base64", "");
        String ext = call.getString("ext", "mp3");
        String safeId = JonathanAlarmStorage.sanitizeId(id);
        String safeExt = ext != null ? ext.replaceAll("[^a-zA-Z0-9]", "") : "mp3";
        if (safeExt.isEmpty()) safeExt = "mp3";
        if (safeId.isEmpty() || base64 == null || base64.isEmpty()) {
            call.reject("Missing id or base64 data");
            return;
        }
        try {
            File dir = JonathanAlarmStorage.getRingtonesDir(getContext());
            File existing = JonathanAlarmStorage.getRingtoneFile(getContext(), safeId);
            if (existing != null && existing.exists()) {
                existing.delete();
            }
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            File outFile = new File(dir, safeId + "." + safeExt);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }
            JSObject ret = new JSObject();
            ret.put("cached", true);
            ret.put("path", outFile.getAbsolutePath());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to cache ringtone: " + e.getMessage());
        }
    }

    @PluginMethod
    public void removeRingtoneFile(PluginCall call) {
        String id = call.getString("id", "");
        File existing = JonathanAlarmStorage.getRingtoneFile(getContext(), id);
        if (existing != null && existing.exists()) {
            existing.delete();
        }
        JSObject ret = new JSObject();
        ret.put("removed", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleAlarm(PluginCall call) {
        Context ctx = getContext();
        int reqCode = call.getInt("requestCode", 2001);
        long triggerAtMs = call.getLong("triggerAtMs", System.currentTimeMillis() + 60000L);
        String mode = call.getString("mode", "alarm");
        String alarmId = call.getString("id", "alarm");
        String label = call.getString("label", "Morning Wake Up");
        String challenge = call.getString("challenge", "math");
        String difficulty = call.getString("difficulty", "medium");
        String ringtone = call.getString("ringtoneMediaId", "");
        String slotNotes = call.getString("slotNotes", "");
        String slotTime = call.getString("slotTime", "");
        String soundType = call.getString("soundType", "slot_reminder".equals(mode) ? "ringtone" : "alarm");
        String timeHHMM = call.getString("timeHHMM", "");
        String repeatDaysCsv = call.getString("repeatDaysCsv", "");

        try {
            JSONObject spec = new JSONObject();
            spec.put("requestCode", reqCode);
            spec.put("triggerAtMs", triggerAtMs);
            spec.put("mode", mode);
            spec.put("id", alarmId);
            spec.put("label", label);
            spec.put("challenge", challenge);
            spec.put("difficulty", difficulty);
            spec.put("ringtoneMediaId", ringtone);
            spec.put("slotNotes", slotNotes);
            spec.put("slotTime", slotTime);
            spec.put("soundType", soundType);
            spec.put("timeHHMM", timeHHMM);
            spec.put("repeatDaysCsv", repeatDaysCsv);

            JonathanAlarmStorage.saveAlarmSpec(ctx, reqCode, spec);
            JonathanAlarmStorage.scheduleExact(ctx, reqCode, triggerAtMs, spec);

            JSObject ret = new JSObject();
            ret.put("scheduled", true);
            ret.put("requestCode", reqCode);
            ret.put("mode", mode);
            call.resolve(ret);
        } catch (SecurityException se) {
            call.reject("Exact alarm permission required: " + se.getMessage());
        } catch (Exception e) {
            call.reject("Failed to schedule alarm: " + e.getMessage());
        }
    }

    @PluginMethod
    public void cancelAlarm(PluginCall call) {
        Context ctx = getContext();
        int reqCode = call.getInt("requestCode", 2001);
        JonathanAlarmStorage.cancelExact(ctx, reqCode);
        JonathanAlarmStorage.removeAlarmSpec(ctx, reqCode);
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopRinging(PluginCall call) {
        Context ctx = getContext();
        if (pendingAlarm != null) {
            stoppedToken = pendingAlarm.getString("triggerToken", null);
        }
        pendingAlarm = null;
        Intent stopIntent = new Intent(ctx, JonathanAlarmService.class);
        stopIntent.setAction("STOP_ALARM");
        try {
            ctx.startService(stopIntent);
        } catch (Exception ignored) {}
        try {
            ctx.stopService(new Intent(ctx, JonathanAlarmService.class));
        } catch (Exception ignored) {}

        MainActivity.clearAlarmWindowFlags();

        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getPendingAlarm(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ringing", JonathanAlarmService.isRinging);
        if (JonathanAlarmService.isRinging && pendingAlarm != null) {
            ret.put("alarm", pendingAlarm);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void checkFullScreenPermission(PluginCall call) {
        boolean granted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            granted = nm != null && nm.canUseFullScreenIntent();
        }
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void openFullScreenPermissionSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                Intent i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT);
                i.setData(Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
            } else {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
`;

const mainActivityJava = `package ${APP_ID};

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.lang.ref.WeakReference;

public class MainActivity extends BridgeActivity {
    private static WeakReference<MainActivity> currentActivity = null;

    private boolean isStrictWakeAlarmRinging() {
        return JonathanAlarmService.isRinging
            && "alarm".equals(JonathanAlarmService.currentMode)
            && !JonathanAlarmService.isTestAlarm;
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        Intent launchIntent = getIntent();
        boolean hasTrigger = launchIntent != null && launchIntent.getBooleanExtra("jonathan_alarm_trigger", false);
        applyAlarmWindowFlags(hasTrigger || JonathanAlarmService.isRinging);

        registerPlugin(JonathanAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        currentActivity = new WeakReference<>(this);

        boolean triggered = JonathanAlarmPlugin.handleIncomingIntent(launchIntent);
        applyAlarmWindowFlags(triggered || JonathanAlarmService.isRinging);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (isStrictWakeAlarmRinging()) {
                    // Hard wake-up alarm: block Back button until challenge questions are solved
                    return;
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        boolean triggered = JonathanAlarmPlugin.handleIncomingIntent(intent);
        applyAlarmWindowFlags(triggered || JonathanAlarmService.isRinging);
    }

    @Override
    public void onResume() {
        super.onResume();
        applyAlarmWindowFlags(JonathanAlarmService.isRinging);
    }

    private void applyAlarmWindowFlags(boolean ringing) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(ringing);
            setTurnScreenOn(ringing);
        } else if (ringing) {
            getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED |
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            );
        } else {
            getWindow().clearFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED |
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            );
        }

        if (ringing) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
    }

    public static void setAlarmWindowFlagsNow(boolean ringing) {
        MainActivity act = currentActivity != null ? currentActivity.get() : null;
        if (act != null && !act.isFinishing()) {
            act.runOnUiThread(() -> act.applyAlarmWindowFlags(ringing));
        }
    }

    public static void clearAlarmWindowFlags() {
        setAlarmWindowFlagsNow(false);
    }
}
`;

fs.writeFileSync(path.join(PKG_DIR, 'JonathanAlarmStorage.java'), alarmStorageJava, 'utf8');
fs.writeFileSync(path.join(PKG_DIR, 'JonathanBootReceiver.java'), bootReceiverJava, 'utf8');
fs.writeFileSync(path.join(PKG_DIR, 'JonathanAlarmService.java'), alarmServiceJava, 'utf8');
fs.writeFileSync(path.join(PKG_DIR, 'JonathanAlarmReceiver.java'), alarmReceiverJava, 'utf8');
fs.writeFileSync(path.join(PKG_DIR, 'JonathanAlarmPlugin.java'), alarmPluginJava, 'utf8');
fs.writeFileSync(path.join(PKG_DIR, 'MainActivity.java'), mainActivityJava, 'utf8');

/* ============================================================
   2. CUSTOM ADAPTIVE APP ICON (NAVY-TO-ROYAL-BLUE "J" EMBLEM)
   ============================================================ */
const drawableDir = path.join(RES_DIR, 'drawable');
const mipmapV26Dir = path.join(RES_DIR, 'mipmap-anydpi-v26');
const valuesDir = path.join(RES_DIR, 'values');
const valuesV31Dir = path.join(RES_DIR, 'values-v31');
const xmlDir = path.join(RES_DIR, 'xml');

[drawableDir, mipmapV26Dir, valuesDir, valuesV31Dir, xmlDir].forEach((d) => fs.mkdirSync(d, { recursive: true }));

const iconBgXml = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient
        android:type="linear"
        android:angle="135"
        android:startColor="#172554"
        android:centerColor="#1E3A8A"
        android:endColor="#2563EB" />
</shape>
`;

const iconFgXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <!-- Subtle luminous ring inside adaptive safe zone -->
    <path
        android:fillColor="#00000000"
        android:strokeColor="#33FFFFFF"
        android:strokeWidth="2.2"
        android:pathData="M54,23 A31,31 0 1,1 53.99,23 Z" />
    <!-- Bold clean "J" lettermark -->
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M57,33 L67,33 L67,61 C67,71.5 60.2,77 49.5,77 C41.5,77 35.8,73.2 33.5,66.8 L42.4,63.2 C43.8,66.6 46.2,68.2 49.6,68.2 C54.5,68.2 57,65.5 57,60.2 L57,33 Z" />
    <!-- Warm golden four-point spark accent -->
    <path
        android:fillColor="#FACC15"
        android:pathData="M71,28 L73.1,33.9 L79,36 L73.1,38.1 L71,44 L68.9,38.1 L63,36 L68.9,33.9 Z" />
</vector>
`;

const adaptiveIconXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/jonathan_icon_bg" />
    <foreground android:drawable="@drawable/jonathan_icon_fg" />
</adaptive-icon>
`;

fs.writeFileSync(path.join(drawableDir, 'jonathan_icon_bg.xml'), iconBgXml, 'utf8');
fs.writeFileSync(path.join(drawableDir, 'jonathan_icon_fg.xml'), iconFgXml, 'utf8');
fs.writeFileSync(path.join(mipmapV26Dir, 'ic_launcher.xml'), adaptiveIconXml, 'utf8');
fs.writeFileSync(path.join(mipmapV26Dir, 'ic_launcher_round.xml'), adaptiveIconXml, 'utf8');

/* ============================================================
   3. CLEAN NAVY-BLUE SPLASH SCREEN & THEME COLORS
   ============================================================ */
const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#1E3A8A</color>
    <color name="colorPrimaryDark">#172554</color>
    <color name="colorAccent">#2563EB</color>
</resources>
`;
fs.writeFileSync(path.join(valuesDir, 'colors.xml'), colorsXml, 'utf8');

const splashDrawableXml = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@drawable/jonathan_icon_bg" />
    <item
        android:width="144dp"
        android:height="144dp"
        android:gravity="center"
        android:drawable="@drawable/jonathan_icon_fg" />
</layer-list>
`;
fs.writeFileSync(path.join(drawableDir, 'jonathan_splash.xml'), splashDrawableXml, 'utf8');

const stylesPath = path.join(valuesDir, 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let stXml = fs.readFileSync(stylesPath, 'utf8');
  if (stXml.includes('AppTheme.NoActionBarLaunch')) {
    stXml = stXml.replace(
      /<style name="AppTheme\.NoActionBarLaunch"[\s\S]*?<\/style>/,
      `<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/jonathan_splash</item>
        <item name="windowSplashScreenBackground">#1E3A8A</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/jonathan_icon_fg</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>`
    );
    fs.writeFileSync(stylesPath, stXml, 'utf8');
  }
}

const stylesV31Xml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:windowSplashScreenBackground">#1E3A8A</item>
        <item name="android:windowSplashScreenAnimatedIcon">@drawable/jonathan_icon_fg</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`;
fs.writeFileSync(path.join(valuesV31Dir, 'styles.xml'), stylesV31Xml, 'utf8');

/* ============================================================
   4. ANDROID LONG-PRESS APP SHORTCUTS (4 INSTANT ACTIONS)
   ============================================================ */
const shortcutStringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="shortcut_talk_short">Talk</string>
    <string name="shortcut_talk_long">Talk to Jonathan</string>
    <string name="shortcut_diary_short">Voice Diary</string>
    <string name="shortcut_diary_long">Dictate Voice Diary</string>
    <string name="shortcut_summary_short">Summary</string>
    <string name="shortcut_summary_long">Daily Summary</string>
    <string name="shortcut_alarms_short">Alarms</string>
    <string name="shortcut_alarms_long">Wake-Up Alarms</string>
</resources>
`;
fs.writeFileSync(path.join(valuesDir, 'jonathan_shortcuts.xml'), shortcutStringsXml, 'utf8');

const shortcutsXml = `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
    <shortcut
        android:shortcutId="jonathan_talk"
        android:enabled="true"
        android:icon="@mipmap/ic_launcher_round"
        android:shortcutShortLabel="@string/shortcut_talk_short"
        android:shortcutLongLabel="@string/shortcut_talk_long">
        <intent
            android:action="android.intent.action.VIEW"
            android:targetPackage="${APP_ID}"
            android:targetClass="${APP_ID}.MainActivity"
            android:data="jonathan://shortcut/talk" />
    </shortcut>
    <shortcut
        android:shortcutId="jonathan_voice_diary"
        android:enabled="true"
        android:icon="@mipmap/ic_launcher_round"
        android:shortcutShortLabel="@string/shortcut_diary_short"
        android:shortcutLongLabel="@string/shortcut_diary_long">
        <intent
            android:action="android.intent.action.VIEW"
            android:targetPackage="${APP_ID}"
            android:targetClass="${APP_ID}.MainActivity"
            android:data="jonathan://shortcut/voice_diary" />
    </shortcut>
    <shortcut
        android:shortcutId="jonathan_summary"
        android:enabled="true"
        android:icon="@mipmap/ic_launcher_round"
        android:shortcutShortLabel="@string/shortcut_summary_short"
        android:shortcutLongLabel="@string/shortcut_summary_long">
        <intent
            android:action="android.intent.action.VIEW"
            android:targetPackage="${APP_ID}"
            android:targetClass="${APP_ID}.MainActivity"
            android:data="jonathan://shortcut/summary" />
    </shortcut>
    <shortcut
        android:shortcutId="jonathan_alarms"
        android:enabled="true"
        android:icon="@mipmap/ic_launcher_round"
        android:shortcutShortLabel="@string/shortcut_alarms_short"
        android:shortcutLongLabel="@string/shortcut_alarms_long">
        <intent
            android:action="android.intent.action.VIEW"
            android:targetPackage="${APP_ID}"
            android:targetClass="${APP_ID}.MainActivity"
            android:data="jonathan://shortcut/alarms" />
    </shortcut>
</shortcuts>
`;
fs.writeFileSync(path.join(xmlDir, 'shortcuts.xml'), shortcutsXml, 'utf8');

/* ============================================================
   5. ANDROIDMANIFEST.XML PERMISSIONS, COMPONENTS & SHORTCUTS META-DATA
   ============================================================ */
let xml = fs.readFileSync(MANIFEST_PATH, 'utf8');

const perms = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
  'android.permission.USE_FULL_SCREEN_INTENT',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.VIBRATE',
  'android.permission.RECORD_AUDIO',
  'android.permission.WAKE_LOCK'
];

for (const perm of perms) {
  if (!xml.includes(perm)) {
    xml = xml.replace('<application', `    <uses-permission android:name="${perm}" />\n    <application`);
  }
}

if (!xml.includes('android:showWhenLocked')) {
  xml = xml.replace(
    /(android:name="[^"]*MainActivity")/,
    '$1\n            android:showWhenLocked="true"\n            android:turnScreenOn="true"'
  );
}

if (!xml.includes('android.app.shortcuts')) {
  xml = xml.replace(
    '</activity>',
    `            <meta-data\n                android:name="android.app.shortcuts"\n                android:resource="@xml/shortcuts" />\n        </activity>`
  );
}

const componentsBlock = `
        <receiver
            android:name=".JonathanAlarmReceiver"
            android:exported="false" />

        <receiver
            android:name=".JonathanBootReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
            </intent-filter>
        </receiver>

        <service
            android:name=".JonathanAlarmService"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />
`;

if (!xml.includes('JonathanAlarmReceiver')) {
  xml = xml.replace('</application>', `${componentsBlock}    </application>`);
} else if (!xml.includes('JonathanBootReceiver')) {
  const bootOnly = `
        <receiver
            android:name=".JonathanBootReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
            </intent-filter>
        </receiver>
`;
  xml = xml.replace('</application>', `${bootOnly}    </application>`);
}

const queriesBlock = `    <queries>
        <intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>
        <intent><action android:name="android.speech.RecognitionService" /></intent>
    </queries>\n`;

if (!xml.includes('android.intent.action.TTS_SERVICE')) {
  xml = xml.replace('</manifest>', `${queriesBlock}</manifest>`);
}

fs.writeFileSync(MANIFEST_PATH, xml, 'utf8');
console.log('Successfully injected Jonathan v3.5 Native Engine (Alarms, Boot Rescheduler, Custom Ringtones, Slot Reminders, Icon, Splash Screen & 4 App Shortcuts) for', APP_ID);
