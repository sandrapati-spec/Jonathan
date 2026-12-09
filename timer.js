/* ============================================================
   JONATHAN — v3.5 GENERIC TIMER & STUDY HISTORY
   v3.5 Fixes:
   - Exposes startForSlot() & stopAndSave() on window.JonathanModules.timer
     for Full-Screen Slot Reminders & Smart Brain voice commands (#43)
   - Two-tap delete confirmation on Timer History session rows (#59)
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const ACTIVE_TIMER_KEY = 'jonathan_active_timer_v1';

  const TIMER_STYLES = `
    /* Active Timer Banner (visible across tabs while running) */
    .timer-live-banner {
      background: linear-gradient(135deg, #0f172a, #1e3a8a);
      color: #ffffff;
      padding: 10px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 0.85rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.12);
    }

    .timer-live-info {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .timer-pulse-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #4ade80;
      flex-shrink: 0;
      box-shadow: 0 0 0 4px rgba(74, 222, 128, 0.25);
    }

    .timer-live-name {
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .timer-live-clock {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
      font-size: 0.92rem;
      color: #fde68a;
      flex-shrink: 0;
    }

    .timer-banner-stop {
      padding: 5px 10px;
      border-radius: 8px;
      background: #ef4444;
      color: #ffffff;
      font-size: 0.78rem;
      font-weight: 700;
      flex-shrink: 0;
    }

    /* Slot Detail Timer Widget */
    .timer-widget-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 16px 12px;
      border-radius: 12px;
      background: var(--surface-soft);
      border: 1px solid var(--border);
      margin-top: 10px;
    }

    .timer-big-clock {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 2.15rem;
      font-weight: 700;
      color: var(--primary);
      letter-spacing: 0.04em;
      line-height: 1.2;
    }

    .timer-big-clock.running {
      color: var(--success);
    }

    .timer-sub-status {
      font-size: 0.8rem;
      color: var(--text-muted);
      margin-top: 4px;
    }

    .timer-slot-stats {
      width: 100%;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-top: 12px;
    }

    .timer-mini-stat {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 8px 10px;
      text-align: left;
    }

    .timer-mini-label {
      font-size: 0.72rem;
      color: var(--text-muted);
      font-weight: 600;
    }

    .timer-mini-val {
      font-size: 0.98rem;
      font-weight: 700;
      color: var(--primary);
      margin-top: 2px;
    }

    /* History Dashboard */
    .history-summary-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-bottom: 14px;
    }

    .history-kpi {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px 10px;
      text-align: center;
      box-shadow: var(--shadow);
    }

    .history-kpi-label {
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--text-muted);
    }

    .history-kpi-val {
      font-size: 1.05rem;
      font-weight: 700;
      color: var(--primary);
      margin-top: 4px;
    }

    .history-controls {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 12px;
    }

    .history-slot-filter {
      padding: 7px 10px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface);
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--text);
      max-width: 190px;
    }

    /* Offline CSS Bar Chart */
    .bar-chart {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 8px;
      height: 150px;
      padding: 14px 4px 4px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 8px;
    }

    .bar-col {
      flex: 1;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      gap: 5px;
      min-width: 0;
    }

    .bar-val {
      font-size: 0.68rem;
      font-weight: 700;
      color: var(--primary);
      white-space: nowrap;
    }

    .bar-track {
      width: 100%;
      max-width: 34px;
      flex: 1;
      display: flex;
      align-items: flex-end;
      background: var(--surface-soft);
      border-radius: 8px 8px 4px 4px;
      overflow: hidden;
    }

    .bar-fill {
      width: 100%;
      background: linear-gradient(180deg, var(--accent), var(--primary));
      border-radius: 8px 8px 4px 4px;
      min-height: 3px;
      transition: height 0.25s ease;
    }

    .bar-fill.is-current {
      background: linear-gradient(180deg, #22c55e, #15803d);
    }

    .bar-label {
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--text-muted);
      text-align: center;
      white-space: nowrap;
    }

    /* Slot Breakdown & Session Rows */
    .breakdown-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 0;
      border-bottom: 1px solid var(--border);
      font-size: 0.88rem;
    }

    .breakdown-row:last-child {
      border-bottom: none;
    }

    .session-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-soft);
      margin-top: 8px;
    }

    .session-main {
      min-width: 0;
    }

    .session-slot-name {
      font-size: 0.88rem;
      font-weight: 700;
      color: var(--text);
    }

    .session-meta {
      font-size: 0.76rem;
      color: var(--text-muted);
      margin-top: 2px;
    }

    .session-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .session-dur {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.84rem;
      font-weight: 700;
      color: var(--primary);
      background: var(--accent-soft);
      padding: 4px 8px;
      border-radius: 8px;
    }

    .session-del-btn {
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--danger);
      padding: 4px 8px;
      border-radius: 6px;
      background: var(--danger-bg);
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-timer-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-timer-styles';
    style.textContent = TIMER_STYLES;
    document.head.appendChild(style);
  }

  /* ---------- Date & Duration Helpers ---------- */
  function toLocalDateStr(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(dateObj, days) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function getMondayOfWeek(dateObj) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    const dow = d.getDay(); // 0=Sun .. 6=Sat
    const diff = dow === 0 ? -6 : 1 - dow;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function formatClock(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
  }

  function formatDurationShort(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds));
    if (sec === 0) return '0m';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
    if (m > 0) return s > 0 && m < 5 ? `${m}m ${s}s` : `${m}m`;
    return `${s}s`;
  }

  function formatClockTime(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  function formatShortDate(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    });
  }

  /* ---------- Active Running Timer Persistence ---------- */
  function readActiveTimer() {
    try {
      const raw = localStorage.getItem(ACTIVE_TIMER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.slotId || !parsed.startedAt) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeActiveTimer(obj) {
    try {
      if (!obj) localStorage.removeItem(ACTIVE_TIMER_KEY);
      else localStorage.setItem(ACTIVE_TIMER_KEY, JSON.stringify(obj));
    } catch (_) {}
  }

  function getElapsedSeconds(active) {
    if (!active || !active.startedAt) return 0;
    return Math.max(0, Math.floor((Date.now() - active.startedAt) / 1000));
  }

  /* ---------- Module State & Live Ticker ---------- */
  const state = {
    sessions: [],
    active: readActiveTimer(),
    historyMode: 'daily', // 'daily' | 'weekly'
    filterSlotId: 'all',
    confirmDiscard: false,
    confirmDeleteSessionId: null,
    tickHandle: null
  };

  function ensureTicker() {
    if (state.tickHandle) {
      clearInterval(state.tickHandle);
      state.tickHandle = null;
    }
    if (!state.active) return;

    state.tickHandle = setInterval(() => {
      if (!state.active) {
        clearInterval(state.tickHandle);
        state.tickHandle = null;
        return;
      }
      const clockText = formatClock(getElapsedSeconds(state.active));
      document.querySelectorAll('[data-timer-live-clock]').forEach((el) => {
        el.textContent = clockText;
      });
    }, 500);
  }

  function startTimerForSlot(slot, ctx) {
    if (!slot) return false;
    state.active = readActiveTimer();
    if (state.active) {
      if (ctx?.showToast) {
        ctx.showToast(`Timer already running for "${state.active.slotName}". Stop it first.`);
      }
      return false;
    }
    state.active = {
      slotId: slot.id,
      slotName: slot.name,
      startedAt: Date.now()
    };
    state.confirmDiscard = false;
    writeActiveTimer(state.active);
    ensureTicker();
    if (ctx?.rerender) ctx.rerender();
    if (ctx?.showToast) ctx.showToast(`Timer started for ${slot.name}`);
    return true;
  }

  async function stopAndSaveTimer(ctx) {
    state.active = readActiveTimer();
    if (!state.active) return null;
    const endedAt = Date.now();
    const duration = Math.max(1, Math.round((endedAt - state.active.startedAt) / 1000));
    const startDate = new Date(state.active.startedAt);
    const endDate = new Date(endedAt);

    const record = {
      id: ctx.db.generateId('session'),
      slotId: state.active.slotId,
      slotName: state.active.slotName,
      date: toLocalDateStr(startDate),
      startTime: startDate.toISOString(),
      endTime: endDate.toISOString(),
      duration
    };

    state.active = null;
    state.confirmDiscard = false;
    writeActiveTimer(null);
    ensureTicker();

    await ctx.db.put(ctx.STORES.TIMER_SESSIONS, record);
    await ctx.refreshData();
    ctx.rerender();
    ctx.showToast(`Saved ${formatDurationShort(duration)} for ${record.slotName}`);
    return record;
  }

  function discardTimer(ctx) {
    state.active = null;
    state.confirmDiscard = false;
    writeActiveTimer(null);
    ensureTicker();
    ctx.rerender();
    ctx.showToast('Timer discarded.');
  }

  /* ---------- Render Helpers ---------- */
  function renderLiveBanner(ctx) {
    if (!state.active) return '';
    return `
      <div class="timer-live-banner">
        <div class="timer-live-info">
          <span class="timer-pulse-dot"></span>
          <span class="timer-live-name">${ctx.escapeHtml(state.active.slotName)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="timer-live-clock" data-timer-live-clock>${formatClock(getElapsedSeconds(state.active))}</span>
          <button type="button" class="timer-banner-stop" data-banner-stop-timer>Stop</button>
        </div>
      </div>
    `;
  }

  function renderSlotWidget(slot, ctx) {
    injectStyles();
    const isThisRunning = state.active && state.active.slotId === slot.id;
    const isOtherRunning = state.active && state.active.slotId !== slot.id;

    const slotSessions = state.sessions
      .filter((s) => s.slotId === slot.id)
      .sort((a, b) => (b.startTime || '').localeCompare(a.startTime || ''));

    const todayStr = toLocalDateStr();
    const mondayStr = toLocalDateStr(getMondayOfWeek(new Date()));

    const todaySec = slotSessions
      .filter((s) => s.date === todayStr)
      .reduce((sum, s) => sum + (s.duration || 0), 0);

    const weekSec = slotSessions
      .filter((s) => s.date >= mondayStr)
      .reduce((sum, s) => sum + (s.duration || 0), 0);

    const recentHtml =
      slotSessions.length > 0
        ? `<div style="margin-top:12px;">
            <div class="form-label" style="margin-bottom:4px;">Recent Sessions</div>
            ${slotSessions
              .slice(0, 4)
              .map(
                (s) => `
                <div class="session-item">
                  <div class="session-main">
                    <div class="session-slot-name">${formatShortDate(s.date)}</div>
                    <div class="session-meta">${formatClockTime(s.startTime)} – ${formatClockTime(s.endTime)}</div>
                  </div>
                  <div class="session-right">
                    <span class="session-dur">${formatDurationShort(s.duration)}</span>
                  </div>
                </div>
              `
              )
              .join('')}
          </div>`
        : '';

    return `
      <section class="detail-module">
        <div class="card-header" style="margin-bottom:4px;">
          <div class="card-title">⏱️ Session Timer</div>
          <button type="button" class="btn btn-soft" style="padding:5px 10px;font-size:0.78rem;" data-timer-open-history>
            View History →
          </button>
        </div>

        <div class="timer-widget-box">
          <div class="timer-big-clock ${isThisRunning ? 'running' : ''}" ${isThisRunning ? 'data-timer-live-clock' : ''}>
            ${isThisRunning ? formatClock(getElapsedSeconds(state.active)) : '00:00:00'}
          </div>
          <div class="timer-sub-status">
            ${
              isThisRunning
                ? `Started at ${formatClockTime(new Date(state.active.startedAt).toISOString())}`
                : isOtherRunning
                ? `Another timer is running: ${ctx.escapeHtml(state.active.slotName)}`
                : 'Tap Start when you begin and Stop when you finish.'
            }
          </div>

          <div class="btn-row" style="justify-content:center;width:100%;">
            ${
              isThisRunning
                ? `
                  <button type="button" class="btn btn-danger" style="flex:1;" data-slot-stop-timer>⏹ Stop &amp; Save</button>
                  ${
                    state.confirmDiscard
                      ? '<button type="button" class="btn btn-soft" data-slot-confirm-discard>Tap to Discard</button>'
                      : '<button type="button" class="btn btn-soft" data-slot-discard-timer>Discard</button>'
                  }
                `
                : isOtherRunning
                ? `<button type="button" class="btn btn-danger" data-slot-stop-other>⏹ Stop "${ctx.escapeHtml(state.active.slotName)}"</button>`
                : `<button type="button" class="btn btn-primary" style="flex:1;" data-slot-start-timer>▶ Start Timer</button>`
            }
          </div>

          <div class="timer-slot-stats">
            <div class="timer-mini-stat">
              <div class="timer-mini-label">Today</div>
              <div class="timer-mini-val">${formatDurationShort(todaySec)}</div>
            </div>
            <div class="timer-mini-stat">
              <div class="timer-mini-label">This Week</div>
              <div class="timer-mini-val">${formatDurationShort(weekSec)}</div>
            </div>
          </div>
        </div>

        ${recentHtml}
      </section>
    `;
  }

  function renderHistoryView(ctx) {
    injectStyles();
    const today = new Date();
    const todayStr = toLocalDateStr(today);
    const monday = getMondayOfWeek(today);
    const mondayStr = toLocalDateStr(monday);

    // Build slot filter options from existing slots + any historical slot names
    const slotMap = new Map();
    (ctx.slots || []).forEach((s) => slotMap.set(s.id, s.name));
    state.sessions.forEach((s) => {
      if (!slotMap.has(s.slotId)) slotMap.set(s.slotId, s.slotName || 'Unnamed Slot');
    });

    const filtered =
      state.filterSlotId === 'all'
        ? state.sessions
        : state.sessions.filter((s) => s.slotId === state.filterSlotId);

    const sortedSessions = [...filtered].sort((a, b) =>
      (b.startTime || '').localeCompare(a.startTime || '')
    );

    const todaySec = filtered
      .filter((s) => s.date === todayStr)
      .reduce((sum, s) => sum + (s.duration || 0), 0);

    const weekSec = filtered
      .filter((s) => s.date >= mondayStr)
      .reduce((sum, s) => sum + (s.duration || 0), 0);

    const totalSec = filtered.reduce((sum, s) => sum + (s.duration || 0), 0);

    // Build chart bars (Daily = last 7 days, Weekly = last 6 weeks)
    const bars = [];
    if (state.historyMode === 'daily') {
      for (let i = 6; i >= 0; i--) {
        const d = addDays(today, -i);
        const ds = toLocalDateStr(d);
        const sec = filtered
          .filter((s) => s.date === ds)
          .reduce((sum, s) => sum + (s.duration || 0), 0);
        const label = d.toLocaleDateString(undefined, { weekday: 'short' });
        bars.push({ label, sec, isCurrent: i === 0 });
      }
    } else {
      for (let w = 5; w >= 0; w--) {
        const wStart = addDays(monday, -w * 7);
        const wEnd = addDays(wStart, 6);
        const startStr = toLocalDateStr(wStart);
        const endStr = toLocalDateStr(wEnd);
        const sec = filtered
          .filter((s) => s.date >= startStr && s.date <= endStr)
          .reduce((sum, s) => sum + (s.duration || 0), 0);
        const label = w === 0 ? 'This wk' : wStart.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
        bars.push({ label, sec, isCurrent: w === 0 });
      }
    }

    const maxSec = Math.max(60, ...bars.map((b) => b.sec));

    const chartHtml = bars
      .map((b) => {
        const pct = b.sec > 0 ? Math.max(8, Math.round((b.sec / maxSec) * 100)) : 2;
        return `
          <div class="bar-col">
            <div class="bar-val">${b.sec > 0 ? formatDurationShort(b.sec) : ''}</div>
            <div class="bar-track">
              <div class="bar-fill ${b.isCurrent ? 'is-current' : ''}" style="height:${pct}%;"></div>
            </div>
            <div class="bar-label">${b.label}</div>
          </div>
        `;
      })
      .join('');

    // Breakdown by slot (for current week when in All view)
    const bySlotTotals = {};
    filtered
      .filter((s) => s.date >= mondayStr)
      .forEach((s) => {
        const name = slotMap.get(s.slotId) || s.slotName || 'Slot';
        bySlotTotals[name] = (bySlotTotals[name] || 0) + (s.duration || 0);
      });
    const breakdownEntries = Object.entries(bySlotTotals).sort((a, b) => b[1] - a[1]);

    // Quick start buttons for timer-enabled slots
    const timerSlots = (ctx.slots || []).filter((s) => s.flags?.timer);
    const quickStartHtml =
      timerSlots.length > 0 && !state.active
        ? `
          <section class="card">
            <div class="card-header" style="margin-bottom:6px;">
              <h3 class="card-title">Quick Start Timer</h3>
            </div>
            <div class="btn-row" style="margin-top:6px;">
              ${timerSlots
                .map(
                  (s) => `<button type="button" class="btn btn-soft" data-history-quick-start="${s.id}">▶ ${ctx.escapeHtml(s.name)}</button>`
                )
                .join('')}
            </div>
          </section>
        `
        : '';

    const sessionsHtml =
      sortedSessions.length === 0
        ? `<p class="muted" style="text-align:center;padding:12px 0;">No completed sessions yet. Open any slot with the Timer enabled and tap <strong>Start Timer</strong>.</p>`
        : sortedSessions
            .slice(0, 25)
            .map((s) => {
              const isConfirmDel = state.confirmDeleteSessionId === s.id;
              return `
                <div class="session-item">
                  <div class="session-main">
                    <div class="session-slot-name">${ctx.escapeHtml(slotMap.get(s.slotId) || s.slotName || 'Slot')}</div>
                    <div class="session-meta">${formatShortDate(s.date)} • ${formatClockTime(s.startTime)} – ${formatClockTime(s.endTime)}</div>
                  </div>
                  <div class="session-right">
                    <span class="session-dur">${formatDurationShort(s.duration)}</span>
                    ${
                      isConfirmDel
                        ? `<button type="button" class="session-del-btn" data-confirm-delete-session="${s.id}">Tap to Delete</button>`
                        : `<button type="button" class="session-del-btn" data-delete-session="${s.id}" aria-label="Delete session">✕</button>`
                    }
                  </div>
                </div>
              `;
            })
            .join('');

    return `
      <div class="history-summary-grid">
        <div class="history-kpi">
          <div class="history-kpi-label">Today</div>
          <div class="history-kpi-val">${formatDurationShort(todaySec)}</div>
        </div>
        <div class="history-kpi">
          <div class="history-kpi-label">This Week</div>
          <div class="history-kpi-val">${formatDurationShort(weekSec)}</div>
        </div>
        <div class="history-kpi">
          <div class="history-kpi-label">All Time</div>
          <div class="history-kpi-val">${formatDurationShort(totalSec)}</div>
        </div>
      </div>

      ${quickStartHtml}

      <section class="card">
        <div class="history-controls">
          <div class="segmented">
            <button type="button" class="segmented-btn ${state.historyMode === 'daily' ? 'active' : ''}" data-history-mode="daily">Daily</button>
            <button type="button" class="segmented-btn ${state.historyMode === 'weekly' ? 'active' : ''}" data-history-mode="weekly">Weekly</button>
          </div>

          <select id="history-slot-filter" class="history-slot-filter" aria-label="Filter by slot">
            <option value="all" ${state.filterSlotId === 'all' ? 'selected' : ''}>All Slots</option>
            ${Array.from(slotMap.entries())
              .map(
                ([id, name]) => `<option value="${id}" ${state.filterSlotId === id ? 'selected' : ''}>${ctx.escapeHtml(name)}</option>`
              )
              .join('')}
          </select>
        </div>

        <div class="bar-chart">${chartHtml}</div>
        <div class="muted" style="font-size:0.78rem;text-align:center;">
          ${state.historyMode === 'daily' ? 'Last 7 days (green = today)' : 'Last 6 weeks (green = this week)'}
        </div>
      </section>

      ${
        breakdownEntries.length > 0 && state.filterSlotId === 'all'
          ? `<section class="card">
              <div class="card-header" style="margin-bottom:4px;">
                <h3 class="card-title">This Week by Activity</h3>
              </div>
              ${breakdownEntries
                .map(
                  ([name, sec]) => `
                  <div class="breakdown-row">
                    <span>${ctx.escapeHtml(name)}</span>
                    <strong>${formatDurationShort(sec)}</strong>
                  </div>
                `
                )
                .join('')}
            </section>`
          : ''
      }

      <section class="card">
        <div class="card-header" style="margin-bottom:4px;">
          <h3 class="card-title">Session Log</h3>
          <span class="badge-ok">${sortedSessions.length} total</span>
        </div>
        ${sessionsHtml}
      </section>
    `;
  }

  /* ---------- Public Module Interface ---------- */
  window.JonathanModules.timer = {
    async load(ctx) {
      injectStyles();
      state.sessions = await ctx.db.getAll(ctx.STORES.TIMER_SESSIONS);
      state.active = readActiveTimer();
      ensureTicker();
    },

    startForSlot: startTimerForSlot,
    stopAndSave: stopAndSaveTimer,

    renderLiveBanner(ctx) {
      injectStyles();
      return renderLiveBanner(ctx);
    },

    bindLiveBanner(rootEl, ctx) {
      const stopBtn = rootEl.querySelector('[data-banner-stop-timer]');
      if (stopBtn) {
        stopBtn.addEventListener('click', () => stopAndSaveTimer(ctx));
      }
    },

    renderSlotWidget(slot, ctx) {
      return renderSlotWidget(slot, ctx);
    },

    bindSlotWidget(container, slot, ctx) {
      const startBtn = container.querySelector('[data-slot-start-timer]');
      if (startBtn) {
        startBtn.addEventListener('click', () => startTimerForSlot(slot, ctx));
      }

      const stopBtn = container.querySelector('[data-slot-stop-timer]');
      if (stopBtn) {
        stopBtn.addEventListener('click', () => stopAndSaveTimer(ctx));
      }

      const stopOtherBtn = container.querySelector('[data-slot-stop-other]');
      if (stopOtherBtn) {
        stopOtherBtn.addEventListener('click', () => stopAndSaveTimer(ctx));
      }

      const discardBtn = container.querySelector('[data-slot-discard-timer]');
      if (discardBtn) {
        discardBtn.addEventListener('click', () => {
          state.confirmDiscard = true;
          ctx.rerender();
        });
      }

      const confirmDiscardBtn = container.querySelector('[data-slot-confirm-discard]');
      if (confirmDiscardBtn) {
        confirmDiscardBtn.addEventListener('click', () => discardTimer(ctx));
      }

      const openHistBtn = container.querySelector('[data-timer-open-history]');
      if (openHistBtn) {
        openHistBtn.addEventListener('click', () => {
          if (ctx.openTimerHistory) ctx.openTimerHistory();
          else ctx.switchTab('more');
        });
      }
    },

    renderHistory(ctx) {
      return renderHistoryView(ctx);
    },

    bindHistory(container, ctx) {
      container.querySelectorAll('[data-history-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.historyMode = btn.dataset.historyMode;
          state.confirmDeleteSessionId = null;
          ctx.rerender();
        });
      });

      const slotSelect = container.querySelector('#history-slot-filter');
      if (slotSelect) {
        slotSelect.addEventListener('change', () => {
          state.filterSlotId = slotSelect.value;
          state.confirmDeleteSessionId = null;
          ctx.rerender();
        });
      }

      container.querySelectorAll('[data-history-quick-start]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slot = (ctx.slots || []).find((s) => s.id === btn.dataset.historyQuickStart);
          if (slot) startTimerForSlot(slot, ctx);
        });
      });

      container.querySelectorAll('[data-delete-session]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.confirmDeleteSessionId = btn.dataset.deleteSession;
          ctx.rerender();
        });
      });

      container.querySelectorAll('[data-confirm-delete-session]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await ctx.db.delete(ctx.STORES.TIMER_SESSIONS, btn.dataset.confirmDeleteSession);
          state.confirmDeleteSessionId = null;
          await ctx.refreshData();
          ctx.rerender();
          ctx.showToast('Session deleted.');
        });
      });
    }
  };
})();
