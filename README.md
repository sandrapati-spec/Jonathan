# Jonathan — Daily Companion (Android, Capacitor)

## Layout
- `index.html` – app shell; loads the scripts below in order
- `lang.js, content-sync.js, chat.js, diary.js, timer.js, media.js, word.js, voice.js, routine.js, companion.js, tools.js, tasks.js, alarms.js` – feature modules (each registers on `window.JonathanModules`)
- `brain-bridge.js` (ES module) → `jonathan-brain.js` → `jonathan-intents.js`, plus `ai-worker.js` (neural worker)
- `setup-native-alarm.js` – CI script that injects the native Android alarm plugin, icon, splash and shortcuts
- `.github/workflows/build-android.yml` – builds the debug APK

## Required: `alarms.js`
`index.html` expects `alarms.js` to register `window.JonathanModules.alarms` with:
`load, renderAlarmsTab, bindAlarmsTab, renderNotificationSettingsCard, getActiveCount, syncNativeSchedules, stopNativeRinging, snoozeAlarm, snoozeSlotReminder`.
Add your real `alarms.js` next to `index.html` before building.

## Build
GitHub → Actions → "Build Jonathan Android APK" → Run workflow. The APK is attached as an artifact.

Local check: `npm install && npm run prepare-web && npm test`
