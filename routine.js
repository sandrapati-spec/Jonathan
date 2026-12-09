/* ============================================================
   JONATHAN — v3.5 DAILY ROUTINE & COMPANION UPGRADE:
   1) DAILY COMPANION CHECK-IN (Verse of the Day + Mood + Focus Jump)
   2) ONE-TAP SLOT CHECK-OFFS, PROGRESS BAR & PER-DAY 14-DAY STREAK GRID
   3) LIVING PRAYER LIST & ANSWERED PRAYERS WALL (UNIFIED SCHEMA)
   v3.5 Fixes:
   - Unified Prayer List schema (status + answered + title + createdDate) so Smart Brain,
     Companion Summaries, and Prayer List UI stay 100% synced (#22)
   - Exposes markSlotDoneToday() so Full-Screen Slot Reminders sync in-memory checks (#24)
   - 14-Day Consistency Grid computes each past day's actual scheduled slot count (#50)
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const CHECKS_KEY = 'jonathan_slot_checks_v1';
  const PRAYERS_KEY = 'jonathan_prayers_v1';
  const CHECKIN_KEY = 'jonathan_daily_checkin_v1';
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const ROUTINE_STYLES = `
    /* Daily Companion Check-In Card */
    .checkin-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 15px 16px;
      margin-bottom: 14px;
      box-shadow: var(--shadow);
    }

    .checkin-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }

    .checkin-label {
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--accent);
    }

    .checkin-verse-text {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 0.94rem;
      line-height: 1.55;
      color: var(--text);
      margin-bottom: 4px;
    }

    .checkin-verse-ref {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--primary);
      margin-bottom: 10px;
    }

    .checkin-mood-row {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding-bottom: 2px;
      margin-top: 8px;
    }

    .checkin-mood-pill {
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface-soft);
      color: var(--text-muted);
      font-size: 0.76rem;
      font-weight: 600;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .checkin-mood-pill.active {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }

    .checkin-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
    }

    /* Progress & Streak Bar */
    .progress-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 13px 15px;
      margin-bottom: 14px;
      box-shadow: var(--shadow);
    }

    .progress-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }

    .progress-title {
      font-size: 0.86rem;
      font-weight: 700;
      color: var(--primary);
    }

    .streak-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.75rem;
      font-weight: 700;
      padding: 3px 9px;
      border-radius: 999px;
      background: #fef3c7;
      color: #92400e;
    }

    .progress-track {
      width: 100%;
      height: 9px;
      background: var(--surface-soft);
      border-radius: 999px;
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, var(--accent), #22c55e);
      border-radius: 999px;
      transition: width 0.25s ease;
    }

    /* 14-Day Consistency Grid */
    .consistency-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
      margin-top: 10px;
    }

    .cons-day {
      border-radius: 8px;
      padding: 6px 2px;
      text-align: center;
      font-size: 0.7rem;
      font-weight: 600;
      background: var(--surface-soft);
      color: var(--text-muted);
      border: 1px solid var(--border);
    }

    .cons-day.lvl-1 { background: #dcfce7; border-color: #86efac; color: #166534; }
    .cons-day.lvl-2 { background: #86efac; border-color: #4ade80; color: #14532d; }
    .cons-day.lvl-3 { background: #16a34a; border-color: #15803d; color: #ffffff; }
    .cons-day.is-today { box-shadow: 0 0 0 2px var(--accent); }

    /* One-Tap Slot Check Button */
    .slot-row-wrap {
      display: flex;
      align-items: stretch;
      gap: 8px;
    }

    .slot-check-btn {
      width: 42px;
      min-height: 54px;
      flex-shrink: 0;
      border-radius: var(--radius);
      border: 1.5px solid var(--border);
      background: var(--surface);
      color: var(--text-muted);
      font-size: 1.05rem;
      font-weight: 700;
      display: grid;
      place-items: center;
      box-shadow: var(--shadow);
      transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }

    .slot-check-btn.done {
      background: #16a34a;
      border-color: #15803d;
      color: #ffffff;
    }

    .slot-card.is-completed {
      border-left-color: #16a34a;
      background: #f0fdf4;
    }

    .slot-card.is-completed .slot-name {
      text-decoration: line-through;
      color: var(--text-muted);
    }

    /* Living Prayer List Styles */
    .prayer-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid var(--accent);
      border-radius: var(--radius);
      padding: 14px;
      margin-bottom: 10px;
      box-shadow: var(--shadow);
    }

    .prayer-card.answered {
      border-left-color: #16a34a;
      background: #f0fdf4;
    }

    .prayer-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }

    .prayer-title {
      font-size: 0.96rem;
      font-weight: 700;
      color: var(--text);
    }

    .prayer-cat-chip {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--primary);
      white-space: nowrap;
      flex-shrink: 0;
    }

    .prayer-notes {
      font-size: 0.85rem;
      color: var(--text-muted);
      white-space: pre-wrap;
      margin-bottom: 8px;
    }

    .prayer-testimony {
      font-size: 0.85rem;
      color: #166534;
      background: #dcfce7;
      border-radius: 8px;
      padding: 8px 10px;
      margin-bottom: 8px;
      white-space: pre-wrap;
    }

    .prayer-meta {
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-bottom: 8px;
    }

    .prayer-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
    }

    .prayer-btn {
      padding: 6px 11px;
      border-radius: 8px;
      font-size: 0.78rem;
      font-weight: 600;
      background: var(--surface-soft);
      color: var(--primary);
    }

    .prayer-btn.prayed-today {
      background: var(--success-bg);
      color: var(--success);
    }

    .prayer-btn.answer-cta {
      background: #fef3c7;
      color: #92400e;
    }

    .prayer-btn.danger {
      background: var(--danger-bg);
      color: var(--danger);
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-routine-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-routine-styles';
    style.textContent = ROUTINE_STYLES;
    document.head.appendChild(style);
  }

  /* ---------- Date Helpers ---------- */
  function toLocalDateStr(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(dateObj, delta) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    d.setDate(d.getDate() + delta);
    return d;
  }

  function formatShortDate(dateStr) {
    if (!dateStr) return '';
    const clean = String(dateStr).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return '';
    const [y, m, d] = clean.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  /* ---------- Storage & Schema Normalization Helpers ---------- */
  function readChecksMap() {
    try {
      const raw = localStorage.getItem(CHECKS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeChecksMap(map) {
    try {
      localStorage.setItem(CHECKS_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function normalizePrayerItem(p) {
    if (!p || typeof p !== 'object') return null;
    const isAnswered = p.status === 'answered' || p.answered === true;
    const createdDate = p.createdDate || (p.createdAt ? String(p.createdAt).slice(0, 10) : toLocalDateStr());
    const answeredDate = isAnswered
      ? (p.answeredDate || (p.answeredAt ? String(p.answeredAt).slice(0, 10) : toLocalDateStr()))
      : '';
    return {
      ...p,
      title: String(p.title || p.text || '').trim() || 'Prayer Request',
      category: p.category || 'Personal',
      notes: String(p.notes || '').trim(),
      status: isAnswered ? 'answered' : 'active',
      answered: isAnswered,
      prayedCount: Number(p.prayedCount) || 0,
      lastPrayedDate: p.lastPrayedDate || '',
      createdDate,
      answeredDate,
      testimony: String(p.testimony || '').trim()
    };
  }

  function readPrayers() {
    try {
      const raw = localStorage.getItem(PRAYERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizePrayerItem).filter(Boolean);
    } catch (_) {
      return [];
    }
  }

  function writePrayers(list) {
    try {
      const normalized = (Array.isArray(list) ? list : []).map(normalizePrayerItem).filter(Boolean);
      localStorage.setItem(PRAYERS_KEY, JSON.stringify(normalized));
    } catch (_) {}
  }

  function readCheckin() {
    try {
      const raw = localStorage.getItem(CHECKIN_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeCheckin(obj) {
    try {
      localStorage.setItem(CHECKIN_KEY, JSON.stringify(obj));
    } catch (_) {}
  }

  /* ---------- Module State ---------- */
  const CHECKIN_MOODS = [
    {
      id: 'morning',
      label: '🌅 Ready', labelTe: '🌅 సిద్ధం',
      reply: 'Let us walk through today with peace and focus.',
      replyTe: 'శాంతితో, ఏకాగ్రతతో ఈరోజును అందంగా ప్రారంభించు.'
    },
    {
      id: 'grateful',
      label: '🙌 Grateful', labelTe: '🙌 కృతజ్ఞత',
      reply: 'Thankfulness turns ordinary moments into blessings.',
      replyTe: 'కృతజ్ఞత సాధారణ క్షణాలను కూడా ఆశీర్వాదాలుగా మారుస్తుంది.'
    },
    {
      id: 'tired',
      label: '🌿 Tired', labelTe: '🌿 అలసట',
      reply: 'Pace yourself today—take one small step at a time.',
      replyTe: 'నెమ్మదిగా ఒక్కో చిన్న అడుగు వేయి—దేవుడు నీకు నూతన బలం ఇస్తాడు.'
    },
    {
      id: 'anxious',
      label: '🌊 Anxious', labelTe: '🌊 ఆందోళన',
      reply: 'Breathe slowly and hand every worry over to God.',
      replyTe: 'నెమ్మదిగా ఊపిరి పీల్చుకుని నీ చింతలన్నీ దేవుని చేతికి అప్పగించు.'
    },
    {
      id: 'discouraged',
      label: '🔥 Need Strength', labelTe: '🔥 ధైర్యం కావాలి',
      reply: 'Do not lose heart—God is with you in every effort.',
      replyTe: 'ధైర్యం కోల్పోకు—నీ ప్రతి ప్రయత్నంలో దేవుడు నీతోనే ఉన్నాడు.'
    }
  ];

  function uiT(key, fallback) {
    return window.JonathanLang ? window.JonathanLang.t(key, fallback) : fallback;
  }

  function activeContentLang() {
    return window.JonathanLang?.getContentLang ? window.JonathanLang.getContentLang() : 'en';
  }

  function getVersesForContentLang() {
    const lang = activeContentLang();
    const filtered = state.versesCache.filter((v) => (v.lang === 'te' ? 'te' : 'en') === lang);
    return filtered.length ? filtered : state.versesCache;
  }

  const PRAYER_CATEGORIES = ['Personal', 'Family', 'Study / Exam', 'Health', 'Gratitude', 'Others'];

  const state = {
    checksMap: readChecksMap(),
    prayers: readPrayers(),
    checkin: readCheckin(),
    versesCache: [],
    showConsistencyGrid: false,
    prayerFilter: 'active', // 'active' | 'answered'
    prayerMode: 'list',     // 'list' | 'form' | 'answer'
    editingPrayerId: null,
    answeringPrayerId: null,
    confirmDeletePrayerId: null
  };

  /* ============================================================
     1. SLOT CHECK-OFFS & STREAK ENGINE
     ============================================================ */
  function isSlotDoneOnDate(slotId, dateStr = toLocalDateStr()) {
    const arr = state.checksMap[dateStr];
    return Array.isArray(arr) && arr.includes(slotId);
  }

  function markSlotDoneToday(slotId) {
    if (!slotId) return false;
    const todayStr = toLocalDateStr();
    state.checksMap = readChecksMap();
    const cur = Array.isArray(state.checksMap[todayStr]) ? [...state.checksMap[todayStr]] : [];
    if (!cur.includes(slotId)) {
      cur.push(slotId);
      state.checksMap[todayStr] = cur;
      writeChecksMap(state.checksMap);
    }
    return true;
  }

  function toggleSlotDone(slotId, dateStr = toLocalDateStr()) {
    state.checksMap = readChecksMap();
    const cur = Array.isArray(state.checksMap[dateStr]) ? [...state.checksMap[dateStr]] : [];
    const idx = cur.indexOf(slotId);
    let nowDone = false;
    if (idx >= 0) {
      cur.splice(idx, 1);
    } else {
      cur.push(slotId);
      nowDone = true;
    }
    if (cur.length === 0) delete state.checksMap[dateStr];
    else state.checksMap[dateStr] = cur;
    writeChecksMap(state.checksMap);
    return nowDone;
  }

  function computeStreaks() {
    const today = new Date();
    const todayStr = toLocalDateStr(today);
    const hasCheck = (ds) => Array.isArray(state.checksMap[ds]) && state.checksMap[ds].length > 0;

    // Current streak: count backwards from today (or yesterday if today not yet checked)
    let current = 0;
    let cursor = hasCheck(todayStr) ? today : addDays(today, -1);
    while (hasCheck(toLocalDateStr(cursor)) && current < 3650) {
      current += 1;
      cursor = addDays(cursor, -1);
    }

    // Best streak across recorded dates
    const activeDates = Object.keys(state.checksMap)
      .filter((k) => hasCheck(k))
      .sort();
    let best = current;
    let run = 0;
    let prevDate = null;
    for (const ds of activeDates) {
      const [y, m, d] = ds.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      if (prevDate && Math.round((dt - prevDate) / 86400000) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prevDate = dt;
    }

    return { current, best };
  }

  function getScheduledCountForDate(dateObj, allSlots) {
    const dayKey = WEEKDAYS[dateObj.getDay()];
    return (Array.isArray(allSlots) ? allSlots : []).filter(
      (s) => Array.isArray(s.repeatDays) && s.repeatDays.includes(dayKey)
    ).length;
  }

  function renderProgressCard(todaySlots, ctx) {
    injectStyles();
    const todayStr = toLocalDateStr();
    const total = todaySlots.length;
    const completed = todaySlots.filter((s) => isSlotDoneOnDate(s.id, todayStr)).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const streaks = computeStreaks();
    const allSlots = Array.isArray(ctx?.slots) ? ctx.slots : todaySlots;

    let gridHtml = '';
    if (state.showConsistencyGrid) {
      const today = new Date();
      const cells = [];
      for (let i = 13; i >= 0; i--) {
        const d = addDays(today, -i);
        const ds = toLocalDateStr(d);
        const count = Array.isArray(state.checksMap[ds]) ? state.checksMap[ds].length : 0;
        const dayScheduled = getScheduledCountForDate(d, allSlots);
        let lvl = '';
        if (count > 0) {
          const ratio = dayScheduled > 0 ? count / dayScheduled : 1;
          lvl = ratio >= 0.8 ? 'lvl-3' : ratio >= 0.4 ? 'lvl-2' : 'lvl-1';
        }
        const dayNum = d.getDate();
        const dow = d.toLocaleDateString(undefined, { weekday: 'narrow' });
        cells.push(
          `<div class="cons-day ${lvl} ${i === 0 ? 'is-today' : ''}" title="${ds}: ${count}${dayScheduled > 0 ? `/${dayScheduled}` : ''} completed">
             <div style="opacity:0.75;font-size:0.64rem;">${dow}</div>
             <div>${dayNum}</div>
           </div>`
        );
      }
      gridHtml = `
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;font-size:0.76rem;color:var(--text-muted);margin-bottom:4px;">
            <span>${uiT('grid_title', 'Last 14 Days Consistency')}</span>
            <span>${uiT('grid_best', 'Best streak:')} <strong>${streaks.best}d</strong></span>
          </div>
          <div class="consistency-grid">${cells.join('')}</div>
        </div>
      `;
    }

    return `
      <section class="progress-card">
        <div class="progress-top">
          <div class="progress-title">
            ${uiT('progress_today', "✅ Today's Progress:")} ${completed} / ${total} (${pct}%)
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="streak-pill">🔥 ${streaks.current}${uiT('streak_suffix', 'd streak')}</span>
            <button type="button" class="preset-btn" id="btn-toggle-consistency">
              ${state.showConsistencyGrid ? uiT('grid_hide', 'Hide Grid') : uiT('grid_show', '14d Grid')}
            </button>
          </div>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${pct}%;"></div>
        </div>
        ${gridHtml}
      </section>
    `;
  }

  /* ============================================================
     2. DAILY COMPANION CHECK-IN CARD (ON TODAY TAB)
     ============================================================ */
  function getDailyVerse(ctx) {
    const todayStr = toLocalDateStr();
    const cLang = activeContentLang();
    const list = getVersesForContentLang();
    if (!list.length) {
      return cLang === 'te'
        ? {
            id: 'fallback_daily_te',
            lang: 'te',
            reference: 'విలాపవాక్యములు 3:22-23',
            text: 'యెహోవా కృప ఎన్నడూ తరిగిపోదు, ఆయన వాత్సల్యతకు అంతము లేదు. అనుదినము ఉదయమున అవి నూతనముగా పుట్టుచున్నవి.'
          }
        : {
            id: 'fallback_daily',
            lang: 'en',
            reference: 'Lamentations 3:22-23 (KJV)',
            text: "It is of the LORD's mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness."
          };
    }

    if (state.checkin.date === todayStr && state.checkin.verseId) {
      const found = list.find((v) => v.id === state.checkin.verseId);
      if (found) return found;
    }

    let hash = 0;
    for (let i = 0; i < todayStr.length; i++) {
      hash = (hash * 31 + todayStr.charCodeAt(i)) % 100000;
    }
    const chosen = list[hash % list.length];
    state.checkin = {
      date: todayStr,
      mood: state.checkin.date === todayStr ? state.checkin.mood : '',
      verseId: chosen.id
    };
    writeCheckin(state.checkin);
    return chosen;
  }

  function renderCheckinCard(activeOrNextSlot, ctx) {
    injectStyles();
    const todayStr = toLocalDateStr();
    const verse = getDailyVerse(ctx);
    const activeMood = state.checkin.date === todayStr ? state.checkin.mood : '';
    const moodMeta = CHECKIN_MOODS.find((m) => m.id === activeMood);
    const teContent = activeContentLang() === 'te';

    return `
      <section class="checkin-card">
        <div class="checkin-top">
          <span class="checkin-label">${uiT('checkin_label', '✨ Daily Companion Check-In')}</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="preset-btn" id="btn-checkin-speak" title="Read Verse Aloud">${uiT('checkin_listen', '🔊 Listen')}</button>
            <button type="button" class="preset-btn" id="btn-checkin-next-verse" title="New Verse">🔄</button>
          </div>
        </div>

        <div class="checkin-verse-text">“${ctx.escapeHtml(verse.text)}”</div>
        <div class="checkin-verse-ref">— ${ctx.escapeHtml(verse.reference)}</div>

        <div style="font-size:0.78rem;color:var(--text-muted);font-weight:600;">
          ${uiT('checkin_heart_q', 'How is your heart today?')}
        </div>
        <div class="checkin-mood-row">
          ${CHECKIN_MOODS.map(
            (m) => `<button type="button" class="checkin-mood-pill ${activeMood === m.id ? 'active' : ''}" data-checkin-mood="${m.id}">${teContent ? m.labelTe : m.label}</button>`
          ).join('')}
        </div>

        ${
          moodMeta
            ? `<div style="margin-top:8px;font-size:0.82rem;color:var(--primary);background:var(--accent-soft);padding:7px 10px;border-radius:8px;">
                 💬 ${ctx.escapeHtml(teContent ? moodMeta.replyTe : moodMeta.reply)}
               </div>`
            : ''
        }

        <div class="checkin-actions">
          ${
            activeOrNextSlot
              ? `<button type="button" class="btn btn-focus" style="padding:7px 12px;font-size:0.8rem;flex:1;" data-checkin-focus="${activeOrNextSlot.id}">
                   ${uiT('checkin_focus', '🎯 Focus:')} ${ctx.escapeHtml(activeOrNextSlot.name)}
                 </button>`
              : ''
          }
          <button type="button" class="btn btn-soft" style="padding:7px 12px;font-size:0.8rem;" id="btn-checkin-talk">
            ${uiT('checkin_talk', '🎙️ Talk to Jonathan')}
          </button>
        </div>
      </section>
    `;
  }

  function bindTodayEnhancements(container, ctx) {
    // Consistency grid toggle
    const gridBtn = container.querySelector('#btn-toggle-consistency');
    if (gridBtn) {
      gridBtn.addEventListener('click', () => {
        state.showConsistencyGrid = !state.showConsistencyGrid;
        ctx.rerender();
      });
    }

    // One-tap slot check-off buttons
    container.querySelectorAll('[data-toggle-slot-check]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const slotId = btn.dataset.toggleSlotCheck;
        const done = toggleSlotDone(slotId, toLocalDateStr());
        ctx.rerender();
        ctx.showToast(done ? 'Slot checked off! Keep going.' : 'Unchecked.');
      });
    });

    // Check-in: Speak verse aloud in matching language
    const speakBtn = container.querySelector('#btn-checkin-speak');
    if (speakBtn) {
      speakBtn.addEventListener('click', () => {
        const v = getDailyVerse(ctx);
        const cleanRef = (v.reference || '').replace(/\s*\(KJV\)/i, '');
        if (window.JonathanModules?.voice?.speakWarm) {
          window.JonathanModules.voice.speakWarm(`${cleanRef}. ${v.text}`, {
            lang: v.lang === 'te' ? 'te-IN' : 'en-IN'
          });
        } else {
          ctx.showToast(v.reference);
        }
      });
    }

    // Check-in: Refresh daily verse in active content language
    const nextVBtn = container.querySelector('#btn-checkin-next-verse');
    if (nextVBtn) {
      nextVBtn.addEventListener('click', () => {
        const list = getVersesForContentLang();
        if (!list.length) return;
        const todayStr = toLocalDateStr();
        const mood = state.checkin.date === todayStr ? state.checkin.mood : '';
        let pool = mood
          ? list.filter((v) => Array.isArray(v.moodTags) && v.moodTags.includes(mood))
          : list;
        if (!pool.length) pool = list;
        const withoutCur = pool.filter((v) => v.id !== state.checkin.verseId);
        const pickFrom = withoutCur.length ? withoutCur : pool;
        const chosen = pickFrom[Math.floor(Math.random() * pickFrom.length)];
        state.checkin = { date: todayStr, mood, verseId: chosen.id };
        writeCheckin(state.checkin);
        ctx.rerender();
      });
    }

    // Check-in: Mood selection (switches verse in active content language!)
    container.querySelectorAll('[data-checkin-mood]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mood = btn.dataset.checkinMood;
        const todayStr = toLocalDateStr();
        const list = getVersesForContentLang();
        let pool = list.filter((v) => Array.isArray(v.moodTags) && v.moodTags.includes(mood));
        if (!pool.length) pool = list;
        const chosen = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
        state.checkin = {
          date: todayStr,
          mood,
          verseId: chosen ? chosen.id : state.checkin.verseId
        };
        writeCheckin(state.checkin);
        ctx.rerender();
      });
    });

    // Check-in: Focus Mode jump
    container.querySelectorAll('[data-checkin-focus]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.JonathanModules?.media?.openFocusMode) {
          window.JonathanModules.media.openFocusMode(btn.dataset.checkinFocus, ctx);
        }
      });
    });

    // Check-in: Talk to Jonathan
    const talkBtn = container.querySelector('#btn-checkin-talk');
    if (talkBtn) {
      talkBtn.addEventListener('click', () => {
        if (window.JonathanModules?.voice?.openTalkSheet) {
          window.JonathanModules.voice.openTalkSheet(ctx, true);
        }
      });
    }
  }

  /* ============================================================
     3. LIVING PRAYER LIST & ANSWERED PRAYERS WALL
     ============================================================ */
  function renderPrayerForm(ctx) {
    const existing = state.editingPrayerId
      ? state.prayers.find((p) => p.id === state.editingPrayerId)
      : null;
    const esc = ctx.escapeHtml;

    return `
      <div class="back-bar">
        <button type="button" id="btn-prayer-cancel" class="btn-back">← Prayer List</button>
        <span class="muted" style="font-weight:600;">${existing ? 'Edit Prayer' : 'New Prayer Request'}</span>
      </div>

      <form id="prayer-form" class="card">
        <div class="form-group">
          <label class="form-label" for="prayer-title">Prayer Request *</label>
          <input
            id="prayer-title"
            class="form-input"
            type="text"
            required
            placeholder="e.g., Focus and peace for upcoming exams, Family health..."
            value="${esc(existing?.title || '')}"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="prayer-category">Category</label>
          <select id="prayer-category" class="form-select">
            ${PRAYER_CATEGORIES.map(
              (c) => `<option value="${esc(c)}" ${(existing?.category || 'Personal') === c ? 'selected' : ''}>${esc(c)}</option>`
            ).join('')}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="prayer-notes">Details / Scripture Promise (optional)</label>
          <textarea
            id="prayer-notes"
            class="form-textarea"
            placeholder="Add any personal notes or a Bible verse you are praying over this..."
          >${esc(existing?.notes || '')}</textarea>
        </div>

        <button type="submit" class="btn btn-primary" style="width:100%;">
          ${existing ? 'Save Changes' : '🙏 Add to Prayer List'}
        </button>
      </form>
    `;
  }

  function renderAnswerForm(ctx) {
    const prayer = state.prayers.find((p) => p.id === state.answeringPrayerId);
    if (!prayer) {
      state.prayerMode = 'list';
      return renderPrayerList(ctx);
    }
    const esc = ctx.escapeHtml;

    return `
      <div class="back-bar">
        <button type="button" id="btn-answer-cancel" class="btn-back">← Back</button>
        <span class="muted" style="font-weight:600;">Mark as Answered ✨</span>
      </div>

      <form id="prayer-answer-form" class="card">
        <div class="card-title" style="margin-bottom:6px;">${esc(prayer.title)}</div>
        <p class="muted" style="font-size:0.84rem;margin-bottom:12px;">
          Praise God! Write a short testimony note about how He answered this prayer so you can remember it later.
        </p>

        <div class="form-group">
          <label class="form-label" for="prayer-testimony-input">Testimony / How God Answered</label>
          <textarea
            id="prayer-testimony-input"
            class="form-textarea"
            placeholder="Write what happened or a note of gratitude..."
          >${esc(prayer.testimony || '')}</textarea>
        </div>

        <button type="submit" class="btn btn-primary" style="width:100%;">
          ✨ Save to Answered Prayers
        </button>
      </form>
    `;
  }

  function renderPrayerList(ctx) {
    injectStyles();
    if (state.prayerMode === 'form') return renderPrayerForm(ctx);
    if (state.prayerMode === 'answer') return renderAnswerForm(ctx);

    const esc = ctx.escapeHtml;
    const todayStr = toLocalDateStr();
    const activeList = state.prayers.filter((p) => p.status !== 'answered' && !p.answered);
    const answeredList = state.prayers.filter((p) => p.status === 'answered' || p.answered === true);
    const showing = state.prayerFilter === 'answered' ? answeredList : activeList;

    const cardsHtml =
      showing.length === 0
        ? `<section class="card empty-state">
             <div class="empty-icon">${state.prayerFilter === 'answered' ? '✨' : '🙏'}</div>
             <div class="empty-title">
               ${state.prayerFilter === 'answered' ? 'No answered prayers recorded yet' : 'Your prayer list is empty'}
             </div>
             <p class="muted">
               ${
                 state.prayerFilter === 'answered'
                   ? 'When God answers an active prayer, tap "Mark Answered ✨" to celebrate and remember it here.'
                   : 'Keep ongoing prayer requests here so you can pray over them daily and track God’s faithfulness.'
               }
             </p>
             ${
               state.prayerFilter === 'active'
                 ? `<div class="btn-row" style="justify-content:center;">
                      <button type="button" id="btn-prayer-empty-add" class="btn btn-primary">+ Add Prayer Request</button>
                    </div>`
                 : ''
             }
           </section>`
        : showing
            .map((p) => {
              const isAns = p.status === 'answered' || p.answered === true;
              const prayedToday = p.lastPrayedDate === todayStr;
              const isConfirmDel = state.confirmDeletePrayerId === p.id;
              const addedLabel = formatShortDate(p.createdDate);
              return `
                <article class="prayer-card ${isAns ? 'answered' : ''}">
                  <div class="prayer-top">
                    <div class="prayer-title">${isAns ? '✨ ' : '🙏 '}${esc(p.title)}</div>
                    <span class="prayer-cat-chip">${esc(p.category || 'Personal')}</span>
                  </div>
                  ${p.notes ? `<div class="prayer-notes">${esc(p.notes)}</div>` : ''}
                  ${isAns && p.testimony ? `<div class="prayer-testimony"><strong>Testimony:</strong> ${esc(p.testimony)}</div>` : ''}
                  <div class="prayer-meta">
                    ${addedLabel ? `Added ${addedLabel} • ` : ''}Prayed ${p.prayedCount || 0} ${(p.prayedCount || 0) === 1 ? 'time' : 'times'}
                    ${isAns && p.answeredDate ? ` • Answered ${formatShortDate(p.answeredDate)}` : ''}
                  </div>
                  <div class="prayer-actions">
                    ${
                      !isAns
                        ? `
                          <button type="button" class="prayer-btn ${prayedToday ? 'prayed-today' : ''}" data-prayer-pray="${p.id}">
                            ${prayedToday ? uiT('prayer_prayed_done', '✓ Prayed Today') : uiT('prayer_prayed_btn', '🙏 Prayed Today')}
                          </button>
                          <button type="button" class="prayer-btn answer-cta" data-prayer-answer="${p.id}">
                            ${uiT('prayer_mark_ans', '✨ Mark Answered')}
                          </button>
                        `
                        : `
                          <button type="button" class="prayer-btn" data-prayer-reopen="${p.id}">
                            ${uiT('prayer_reopen', '↩ Move to Active')}
                          </button>
                        `
                    }
                    <button type="button" class="prayer-btn" data-prayer-edit="${p.id}">Edit</button>
                    ${
                      isConfirmDel
                        ? `<button type="button" class="prayer-btn danger" data-prayer-confirm-del="${p.id}">Tap to Delete</button>`
                        : `<button type="button" class="prayer-btn danger" data-prayer-del="${p.id}">✕</button>`
                    }
                  </div>
                </article>
              `;
            })
            .join('');

    return `
      <div class="schedule-toolbar">
        <div class="segmented">
          <button type="button" class="segmented-btn ${state.prayerFilter === 'active' ? 'active' : ''}" data-prayer-filter="active">
            ${uiT('prayer_active', 'Active')} (${activeList.length})
          </button>
          <button type="button" class="segmented-btn ${state.prayerFilter === 'answered' ? 'active' : ''}" data-prayer-filter="answered">
            ${uiT('prayer_answered', 'Answered')} (${answeredList.length})
          </button>
        </div>
        <button type="button" id="btn-prayer-new" class="btn btn-primary">${uiT('prayer_add', '+ Add Prayer')}</button>
      </div>

      ${cardsHtml}
    `;
  }

  function bindPrayerList(container, ctx) {
    if (state.prayerMode === 'form') {
      const cancelBtn = container.querySelector('#btn-prayer-cancel');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          state.prayerMode = 'list';
          state.editingPrayerId = null;
          ctx.rerender();
        });
      }

      const form = container.querySelector('#prayer-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const title = (form.querySelector('#prayer-title')?.value || '').trim();
          const category = form.querySelector('#prayer-category')?.value || 'Personal';
          const notes = (form.querySelector('#prayer-notes')?.value || '').trim();
          if (!title) {
            ctx.showToast('Please enter a prayer request.');
            return;
          }

          if (state.editingPrayerId) {
            state.prayers = state.prayers.map((p) =>
              p.id === state.editingPrayerId ? { ...p, title, category, notes } : p
            );
          } else {
            state.prayers.unshift({
              id: ctx.db.generateId('prayer'),
              title,
              category,
              notes,
              status: 'active',
              answered: false,
              prayedCount: 0,
              lastPrayedDate: '',
              createdDate: toLocalDateStr(),
              answeredDate: '',
              testimony: ''
            });
          }
          writePrayers(state.prayers);
          state.prayerMode = 'list';
          state.editingPrayerId = null;
          ctx.rerender();
          ctx.showToast('Prayer saved locally!');
        });
      }
      return;
    }

    if (state.prayerMode === 'answer') {
      const cancelBtn = container.querySelector('#btn-answer-cancel');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          state.prayerMode = 'list';
          state.answeringPrayerId = null;
          ctx.rerender();
        });
      }

      const form = container.querySelector('#prayer-answer-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const testimony = (form.querySelector('#prayer-testimony-input')?.value || '').trim();
          state.prayers = state.prayers.map((p) =>
            p.id === state.answeringPrayerId
              ? { ...p, status: 'answered', answered: true, answeredDate: toLocalDateStr(), testimony }
              : p
          );
          writePrayers(state.prayers);
          state.prayerMode = 'list';
          state.answeringPrayerId = null;
          state.prayerFilter = 'answered';
          ctx.rerender();
          ctx.showToast('Praise God! Moved to Answered Prayers.');
        });
      }
      return;
    }

    // List mode bindings
    container.querySelectorAll('[data-prayer-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.prayerFilter = btn.dataset.prayerFilter;
        state.confirmDeletePrayerId = null;
        ctx.rerender();
      });
    });

    const openNew = () => {
      state.editingPrayerId = null;
      state.prayerMode = 'form';
      ctx.rerender();
    };
    const newBtn = container.querySelector('#btn-prayer-new');
    const emptyBtn = container.querySelector('#btn-prayer-empty-add');
    if (newBtn) newBtn.addEventListener('click', openNew);
    if (emptyBtn) emptyBtn.addEventListener('click', openNew);

    container.querySelectorAll('[data-prayer-pray]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.prayerPray;
        const todayStr = toLocalDateStr();
        state.prayers = state.prayers.map((p) => {
          if (p.id !== id) return p;
          if (p.lastPrayedDate === todayStr) return p;
          return { ...p, prayedCount: (p.prayedCount || 0) + 1, lastPrayedDate: todayStr };
        });
        writePrayers(state.prayers);
        ctx.rerender();
        ctx.showToast('Prayed today — Amen!');
      });
    });

    container.querySelectorAll('[data-prayer-answer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.answeringPrayerId = btn.dataset.prayerAnswer;
        state.prayerMode = 'answer';
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-prayer-reopen]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.prayerReopen;
        state.prayers = state.prayers.map((p) =>
          p.id === id ? { ...p, status: 'active', answered: false } : p
        );
        writePrayers(state.prayers);
        state.prayerFilter = 'active';
        ctx.rerender();
        ctx.showToast('Moved back to Active Prayers.');
      });
    });

    container.querySelectorAll('[data-prayer-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editingPrayerId = btn.dataset.prayerEdit;
        state.prayerMode = 'form';
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-prayer-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.confirmDeletePrayerId = btn.dataset.prayerDel;
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-prayer-confirm-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.prayerConfirmDel;
        state.prayers = state.prayers.filter((p) => p.id !== id);
        writePrayers(state.prayers);
        state.confirmDeletePrayerId = null;
        ctx.rerender();
        ctx.showToast('Prayer deleted.');
      });
    });
  }

  /* ---------- Public Module Interface ---------- */
  window.JonathanModules.routine = {
    async load(ctx) {
      injectStyles();
      state.checksMap = readChecksMap();
      state.prayers = readPrayers();
      state.checkin = readCheckin();
      try {
        state.versesCache = await ctx.db.getAll(ctx.STORES.VERSES);
      } catch (_) {
        state.versesCache = [];
      }
    },

    isSlotDoneToday(slotId) {
      return isSlotDoneOnDate(slotId, toLocalDateStr());
    },

    markSlotDoneToday,

    renderCheckinCard,
    renderProgressCard,
    bindTodayEnhancements,
    renderPrayerList,
    bindPrayerList
  };
})();
