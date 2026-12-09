/* ============================================================
   JONATHAN — v3.5 BILINGUAL ENGINE (ENGLISH & తెలుగు)
   Two Independent Settings:
   1) contentLang ('en' | 'te'): Voice, Morning Alarm, Verses & Stories
   2) uiLang      ('en' | 'te'): App Menus & Buttons (defaults to 'en')
   ============================================================ */
(function () {
  const LANG_KEY = 'jonathan_lang_v1';

  const DEFAULT_GREETINGS = {
    en: 'Good morning {name}. God loves you so much. Get up and praise Him for another day.',
    te: 'శుభోదయం {name}. దేవుడు నిన్ను ఎంతో ప్రేమిస్తున్నాడు. లేచి మరో కొత్త రోజు కోసం ఆయనను స్తుతించు.'
  };

  const UI_STRINGS = {
    en: {
      brand_sub: 'Daily Companion',
      tab_today: 'Today',
      tab_diary: 'Diary',
      tab_word: 'Word',
      tab_media: 'Media',
      tab_more: 'More',
      today_sub_schedule: '📅 Schedule',
      today_sub_alarms: '⏰ Alarms',
      today_sub_tasks: '✅ Tasks',
      greeting_morning: 'Good morning',
      greeting_afternoon: 'Good afternoon',
      greeting_evening: 'Good evening',
      by_day: 'By Day',
      all_slots: 'All',
      new_slot: '+ New Slot',
      create_slot: '+ Create a Slot',
      empty_schedule_title: 'Your schedule is wide open',
      empty_day_prefix: 'No slots scheduled for',
      empty_schedule_desc: 'Create any slot you want—Wake up, Pray, Read the Bible, Exercise, Study, Walk, or Call family.',
      status_done: 'Done ✓',
      status_now: 'Now',
      status_next: 'Up next',
      btn_back_schedule: '← Schedule',
      btn_cancel: '← Cancel',
      btn_edit: 'Edit',
      btn_delete: 'Delete',
      btn_confirm_delete: 'Tap to Delete',
      btn_enter_focus: '🎯 Enter Full-Screen Focus Mode',
      btn_test_alarm: '🔔 Test Alarm Challenge',
      btn_write_diary: '✍️ Write Entry Now',
      btn_open_diary: '📖 Open Diary Book',
      diary_sub_book: '📖 Diary Book',
      diary_sub_prayers: '🙏 Prayer List',
      more_sub_hub: '🌟 Companion',
      more_sub_history: '⏱️ Timers',
      more_sub_system: '⚙️ System',
      word_sub_verses: '✨ Verses',
      word_sub_stories: '📜 Stories',
      word_sub_add: '➕ Add Own',
      checkin_label: '✨ Daily Companion Check-In',
      checkin_listen: '🔊 Listen',
      checkin_heart_q: 'How is your heart today?',
      checkin_focus: '🎯 Focus:',
      checkin_talk: '🎙️ Talk to Jonathan',
      progress_today: "✅ Today's Progress:",
      streak_suffix: 'd streak',
      grid_show: '14d Grid',
      grid_hide: 'Hide Grid',
      grid_title: 'Last 14 Days Consistency',
      grid_best: 'Best streak:',
      prayer_active: 'Active',
      prayer_answered: 'Answered',
      prayer_add: '+ Add Prayer',
      prayer_prayed_btn: '🙏 Prayed Today',
      prayer_prayed_done: '✓ Prayed Today',
      prayer_mark_ans: '✨ Mark Answered',
      prayer_reopen: '↩ Move to Active',
      sys_storage_title: 'System & Offline Storage',
      sys_install_btn: '📲 Install Jonathan on Home Screen',
      backup_title: '💾 Backup Export & Import',
      alarm_preview_title: '⏰ Alarm Challenge Preview',
      alarm_test_now: '🔔 Test Alarm Challenge Now'
    },
    te: {
      brand_sub: 'రోజువారీ సహచరుడు',
      tab_today: 'ఈరోజు',
      tab_diary: 'డైరీ',
      tab_word: 'వాక్యం',
      tab_media: 'మీడియా',
      tab_more: 'మరిన్ని',
      today_sub_schedule: '📅 షెడ్యూల్',
      today_sub_alarms: '⏰ అలారాలు',
      today_sub_tasks: '✅ పనులు',
      greeting_morning: 'శుభోదయం',
      greeting_afternoon: 'శుభ మధ్యాహ్నం',
      greeting_evening: 'శుభ సాయంత్రం',
      by_day: 'రోజు వారీగా',
      all_slots: 'అన్నీ',
      new_slot: '+ కొత్త స్లాట్',
      create_slot: '+ స్లాట్ చేర్చు',
      empty_schedule_title: 'ఈరోజు షెడ్యూల్ ఖాళీగా ఉంది',
      empty_day_prefix: 'ఈ రోజుకు స్లాట్లు లేవు:',
      empty_schedule_desc: 'నిద్రలేవడం, ప్రార్థన, బైబిల్ చదవడం, వ్యాయామం, చదువు — మీకు నచ్చిన స్లాట్‌లను చేర్చుకోండి.',
      status_done: 'పూర్తయింది ✓',
      status_now: 'ఇప్పుడు',
      status_next: 'తరువాత',
      btn_back_schedule: '← షెడ్యూల్',
      btn_cancel: '← రద్దు',
      btn_edit: 'మార్చు',
      btn_delete: 'తొలగించు',
      btn_confirm_delete: 'తొలగించడానికి నొక్కండి',
      btn_enter_focus: '🎯 ఫుల్-స్క్రీన్ ఫోకస్ మోడ్',
      btn_test_alarm: '🔔 అలారం ఛాలెంజ్ పరీక్షించు',
      btn_write_diary: '✍️ ఇప్పుడే డైరీ రాయి',
      btn_open_diary: '📖 డైరీ పుస్తకం తెరువు',
      diary_sub_book: '📖 డైరీ పుస్తకం',
      diary_sub_prayers: '🙏 ప్రార్థన జాబితా',
      more_sub_hub: '🌟 సహచరుడు',
      more_sub_history: '⏱️ టైమర్లు',
      more_sub_system: '⚙️ సెట్టింగ్స్',
      word_sub_verses: '✨ వాక్యాలు',
      word_sub_stories: '📜 కథలు',
      word_sub_add: '➕ కొత్తది చేర్చు',
      checkin_label: '✨ నేటి వాక్యం & మనసు మాట',
      checkin_listen: '🔊 విను',
      checkin_heart_q: 'ఈరోజు మీ మనసు ఎలా ఉంది?',
      checkin_focus: '🎯 ఫోకస్:',
      checkin_talk: '🎙️ జోనాథన్‌తో మాట్లాడు',
      progress_today: '✅ నేటి పురోగతి:',
      streak_suffix: 'రో. స్ట్రీక్',
      grid_show: '14రో. గ్రిడ్',
      grid_hide: 'దాచు',
      grid_title: 'గత 14 రోజుల క్రమశిక్షణ',
      grid_best: 'అత్యధిక స్ట్రీక్:',
      prayer_active: 'ప్రస్తుత',
      prayer_answered: 'జవాబు పొందినవి',
      prayer_add: '+ ప్రార్థన చేర్చు',
      prayer_prayed_btn: '🙏 ఈరోజు ప్రార్థించాను',
      prayer_prayed_done: '✓ ప్రార్థించాను',
      prayer_mark_ans: '✨ జవాబు వచ్చింది',
      prayer_reopen: '↩ మళ్ళీ చేర్చు',
      sys_storage_title: 'సిస్టమ్ & ఆఫ్‌లైన్ స్టోరేజ్',
      sys_install_btn: '📲 హోమ్ స్క్రీన్‌పై ఇన్‌స్టాల్ చేయి',
      backup_title: '💾 బ్యాకప్ ఎక్స్‌పోర్ట్ & ఇంపోర్ట్',
      alarm_preview_title: '⏰ అలారం ఛాలెంజ్ ప్రివ్యూ',
      alarm_test_now: '🔔 ఇప్పుడే అలారం పరీక్షించు'
    }
  };

  function readLangPrefs() {
    try {
      const raw = localStorage.getItem(LANG_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        contentLang: parsed.contentLang === 'te' ? 'te' : 'en',
        uiLang: parsed.uiLang === 'te' ? 'te' : 'en'
      };
    } catch (_) {
      return { contentLang: 'en', uiLang: 'en' };
    }
  }

  let prefs = readLangPrefs();

  function saveLangPrefs() {
    try {
      localStorage.setItem(LANG_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  window.JonathanLang = {
    STORAGE_KEY: LANG_KEY,
    DEFAULT_GREETINGS,

    reload() {
      prefs = readLangPrefs();
      return { ...prefs };
    },

    getContentLang() {
      return prefs.contentLang;
    },

    getUiLang() {
      return prefs.uiLang;
    },

    isTeluguContent() {
      return prefs.contentLang === 'te';
    },

    isTeluguUi() {
      return prefs.uiLang === 'te';
    },

    setLanguages(next = {}) {
      if (next.contentLang === 'en' || next.contentLang === 'te') {
        prefs.contentLang = next.contentLang;
      }
      if (next.uiLang === 'en' || next.uiLang === 'te') {
        prefs.uiLang = next.uiLang;
      }
      saveLangPrefs();
      return { ...prefs };
    },

    /* UI Menu string lookup (follows uiLang — defaults to English) */
    t(key, fallback = '') {
      const pack = UI_STRINGS[prefs.uiLang] || UI_STRINGS.en;
      return pack[key] || UI_STRINGS.en[key] || fallback || key;
    },

    /* Content string lookup (follows contentLang — English or Telugu) */
    tc(key, fallback = '') {
      const pack = UI_STRINGS[prefs.contentLang] || UI_STRINGS.en;
      return pack[key] || UI_STRINGS.en[key] || fallback || key;
    },

    getGreeting(hour = new Date().getHours(), useContentLang = false) {
      const fn = useContentLang ? this.tc.bind(this) : this.t.bind(this);
      if (hour < 12) return fn('greeting_morning', 'Good morning');
      if (hour < 17) return fn('greeting_afternoon', 'Good afternoon');
      return fn('greeting_evening', 'Good evening');
    },

    formatDate(d = new Date()) {
      const locale = prefs.uiLang === 'te' ? 'te-IN' : undefined;
      try {
        return d.toLocaleDateString(locale, {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
      } catch (_) {
        return d.toDateString();
      }
    },

    getDefaultMorningGreeting(lang) {
      const target = lang || prefs.contentLang || 'en';
      return DEFAULT_GREETINGS[target] || DEFAULT_GREETINGS.en;
    }
  };
})();
