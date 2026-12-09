/* ============================================================
   JONATHAN — v3.5 DAILY TASKS MODULE  (window.JonathanModules.tasks)
   Add a task at any time of day.
   - "Repeat every day" tasks come back fresh every morning (with a streak).
   - One-time tasks stay on your list (carried over) until you finish them.
   Storage (localStorage, included in Backup Export):
     jonathan_tasks_v1        -> [{id,title,daily,date,createdAt,updatedAt}]
     jonathan_task_checks_v1  -> { 'YYYY-MM-DD': [taskId, ...] }
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const TASKS_KEY = 'jonathan_tasks_v1';
  const CHECKS_KEY = 'jonathan_task_checks_v1';
  const KEEP_DAYS = 180;

  const ui = { draft: '', draftDaily: true, editingId: null, confirmDeleteId: null };

  /* ---------- helpers ---------- */
  function p2(n) { return String(n).padStart(2, '0'); }
  function isoOf(d) { return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }
  function todayIso() { return isoOf(new Date()); }
  function shiftIso(iso, days) {
    const [y, m, d] = iso.split('-').map(Number);
    return isoOf(new Date(y, m - 1, d + days));
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const v = JSON.parse(raw);
      return v === null || v === undefined ? fallback : v;
    } catch (_) { return fallback; }
  }
  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }

  function esc(ctx, s) {
    if (ctx && ctx.escapeHtml) return ctx.escapeHtml(s);
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function newId(ctx) {
    if (ctx && ctx.db && ctx.db.generateId) return ctx.db.generateId('task');
    return `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  /* ---------- storage ---------- */
  function readTasks() {
    const raw = readJson(TASKS_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((t) => t && t.id && String(t.title || '').trim())
      .map((t) => ({
        id: t.id,
        title: String(t.title).trim(),
        daily: Boolean(t.daily),
        date: t.date || todayIso(),
        createdAt: t.createdAt || new Date().toISOString(),
        updatedAt: t.updatedAt || t.createdAt || new Date().toISOString()
      }));
  }
  function writeTasks(list) { writeJson(TASKS_KEY, list); }

  function readChecks() {
    const raw = readJson(CHECKS_KEY, {});
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    Object.keys(raw).forEach((k) => {
      if (Array.isArray(raw[k])) out[k] = raw[k].filter((x) => typeof x === 'string');
    });
    return out;
  }
  function writeChecks(map) { writeJson(CHECKS_KEY, map); }

  function pruneOldChecks() {
    const checks = readChecks();
    const cutoff = shiftIso(todayIso(), -KEEP_DAYS);
    let changed = false;
    Object.keys(checks).forEach((k) => {
      if (k < cutoff) { delete checks[k]; changed = true; }
    });
    if (changed) writeChecks(checks);
  }

  /* ---------- logic ---------- */
  // date a one-time task was completed on (or '' if not completed)
  function completionDate(taskId, checks) {
    const dates = Object.keys(checks).filter((d) => checks[d].includes(taskId)).sort();
    return dates.length ? dates[0] : '';
  }

  function isDoneToday(taskId, checks) {
    return Boolean((checks[todayIso()] || []).includes(taskId));
  }

  function streakOf(task, checks) {
    if (!task.daily) return 0;
    const startIso = String(task.createdAt || '').slice(0, 10) || task.date;
    let cursor = todayIso();
    if (!isDoneToday(task.id, checks)) cursor = shiftIso(cursor, -1);
    let n = 0;
    while (cursor >= startIso && (checks[cursor] || []).includes(task.id)) {
      n += 1;
      cursor = shiftIso(cursor, -1);
    }
    return n;
  }

  function tasksForToday() {
    const checks = readChecks();
    const today = todayIso();
    const rows = [];
    readTasks().forEach((t) => {
      if (t.daily) {
        if (t.date > today) return;
        rows.push({ task: t, done: isDoneToday(t.id, checks), carried: false, streak: streakOf(t, checks) });
      } else {
        const cd = completionDate(t.id, checks);
        if (cd && cd !== today) return; // finished on an earlier day → hidden
        rows.push({ task: t, done: Boolean(cd), carried: !cd && t.date < today, streak: 0 });
      }
    });
    rows.sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return String(a.task.createdAt).localeCompare(String(b.task.createdAt));
    });
    return rows;
  }

  function getPendingCount() {
    return tasksForToday().filter((r) => !r.done).length;
  }

  function addTask(title, daily, ctx) {
    const clean = String(title || '').trim().slice(0, 140);
    if (!clean) return null;
    const nowIso = new Date().toISOString();
    const task = {
      id: newId(ctx), title: clean, daily: Boolean(daily),
      date: todayIso(), createdAt: nowIso, updatedAt: nowIso
    };
    const list = readTasks();
    list.push(task);
    writeTasks(list);
    return task;
  }

  function toggleDone(taskId) {
    const checks = readChecks();
    const today = todayIso();
    const list = Array.isArray(checks[today]) ? checks[today] : [];
    if (list.includes(taskId)) {
      checks[today] = list.filter((x) => x !== taskId);
      if (!checks[today].length) delete checks[today];
    } else {
      list.push(taskId);
      checks[today] = list;
    }
    writeChecks(checks);
  }

  function deleteTask(taskId) {
    writeTasks(readTasks().filter((t) => t.id !== taskId));
    const checks = readChecks();
    Object.keys(checks).forEach((d) => {
      checks[d] = checks[d].filter((x) => x !== taskId);
      if (!checks[d].length) delete checks[d];
    });
    writeChecks(checks);
  }

  /* ---------- UI ---------- */
  function renderTasksTab(ctx) {
    const rows = tasksForToday();
    const doneCount = rows.filter((r) => r.done).length;
    const pct = rows.length ? Math.round((doneCount / rows.length) * 100) : 0;
    const dateLabel = window.JonathanLang?.formatDate
      ? window.JonathanLang.formatDate(new Date())
      : new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

    const progress = rows.length
      ? `<div style="margin-top:12px;">
           <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:600;color:var(--primary);margin-bottom:6px;">
             <span>${doneCount} of ${rows.length} done</span><span>${pct}%</span>
           </div>
           <div style="height:10px;border-radius:999px;background:var(--surface-soft);overflow:hidden;">
             <div style="height:100%;width:${pct}%;background:var(--accent);transition:width .2s;"></div>
           </div>
           ${doneCount === rows.length ? '<div style="margin-top:8px;font-size:0.86rem;">🎉 All done for today — well done!</div>' : ''}
         </div>`
      : '';

    const addCard = `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">✅ Today's Tasks</h2>
          <span class="muted" style="font-size:0.8rem;">${esc(ctx, dateLabel)}</span>
        </div>
        <form id="task-add-form" autocomplete="off">
          <div style="display:flex;gap:8px;">
            <input id="task-add-input" class="form-input" type="text" maxlength="140" placeholder="Add a task… (anytime)" value="${esc(ctx, ui.draft)}" style="flex:1;" />
            <button type="submit" class="btn btn-primary">+ Add</button>
          </div>
          <label class="toggle-item" style="margin-top:10px;">
            <div>
              <div class="toggle-title">🔁 Repeat every day</div>
              <div class="toggle-desc">Off = one-time task (stays on your list until done)</div>
            </div>
            <input id="task-add-daily" type="checkbox" ${ui.draftDaily ? 'checked' : ''} />
          </label>
        </form>
        ${progress}
      </section>`;

    if (!rows.length) {
      return addCard + `
        <section class="card empty-state">
          <div class="empty-icon">📝</div>
          <div class="empty-title">No tasks yet</div>
          <p class="muted">Type a task above and tap “+ Add”. You can add tasks at any time of the day.</p>
        </section>`;
    }

    const rowsHtml = rows.map(({ task, done, carried, streak }) => {
      if (ui.editingId === task.id) {
        return `
          <div class="card" style="margin-bottom:10px;">
            <input id="task-edit-input" class="form-input" type="text" maxlength="140" value="${esc(ctx, task.title)}" />
            <label class="toggle-item" style="margin-top:10px;">
              <div><div class="toggle-title">🔁 Repeat every day</div></div>
              <input id="task-edit-daily" type="checkbox" ${task.daily ? 'checked' : ''} />
            </label>
            <div class="btn-row">
              <button type="button" class="btn btn-primary" data-task-save="${esc(ctx, task.id)}" style="flex:1;">💾 Save</button>
              <button type="button" class="btn btn-soft" data-task-cancel>Cancel</button>
            </div>
          </div>`;
      }
      const confirming = ui.confirmDeleteId === task.id;
      const chips = [
        task.daily ? '<span class="chip">🔁 Daily</span>' : '<span class="chip">Once</span>',
        carried ? '<span class="chip chip-alarm">↪ Carried over</span>' : '',
        streak >= 2 ? `<span class="chip chip-timer">🔥 ${streak}-day streak</span>` : ''
      ].join(' ');
      return `
        <div class="card" style="margin-bottom:10px;${done ? 'opacity:0.7;' : ''}">
          <div style="display:flex;align-items:flex-start;gap:12px;">
            <input type="checkbox" data-task-check="${esc(ctx, task.id)}" ${done ? 'checked' : ''} aria-label="Mark done"
                   style="width:24px;height:24px;margin-top:2px;accent-color:var(--accent);flex-shrink:0;" />
            <div style="flex:1;min-width:0;">
              <div style="font-weight:600;word-break:break-word;${done ? 'text-decoration:line-through;' : ''}">${esc(ctx, task.title)}</div>
              <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;">${chips}</div>
            </div>
          </div>
          <div class="btn-row" style="margin-top:10px;">
            <button type="button" class="btn btn-soft" data-task-edit="${esc(ctx, task.id)}">✏️ Edit</button>
            <button type="button" class="btn btn-danger" data-task-delete="${esc(ctx, task.id)}">${confirming ? 'Tap again to delete' : '🗑️ Delete'}</button>
          </div>
        </div>`;
    }).join('');

    return addCard + rowsHtml;
  }

  function rerenderKeepScroll(ctx) {
    const main = document.getElementById('main-content');
    const y1 = window.scrollY;
    const y2 = main ? main.scrollTop : 0;
    ctx.rerender();
    requestAnimationFrame(() => {
      window.scrollTo(0, y1);
      const m = document.getElementById('main-content');
      if (m) m.scrollTop = y2;
    });
  }

  function bindTasksTab(container, ctx) {
    if (!container) return;
    const input = container.querySelector('#task-add-input');
    const dailyChk = container.querySelector('#task-add-daily');

    input?.addEventListener('input', () => { ui.draft = input.value; });
    dailyChk?.addEventListener('change', () => { ui.draftDaily = dailyChk.checked; });

    container.querySelector('#task-add-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = (input?.value || '').trim();
      if (!title) { ctx.showToast('Type a task first.'); return; }
      addTask(title, dailyChk ? dailyChk.checked : ui.draftDaily, ctx);
      ui.draft = '';
      ui.confirmDeleteId = null;
      ctx.rerender();
      ctx.showToast('✅ Task added');
    });

    container.querySelectorAll('[data-task-check]').forEach((chk) => {
      chk.addEventListener('change', () => {
        toggleDone(chk.dataset.taskCheck);
        ui.confirmDeleteId = null;
        rerenderKeepScroll(ctx);
      });
    });

    container.querySelectorAll('[data-task-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.editingId = btn.dataset.taskEdit;
        ui.confirmDeleteId = null;
        ctx.rerender();
        setTimeout(() => document.getElementById('task-edit-input')?.focus(), 60);
      });
    });

    container.querySelectorAll('[data-task-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => { ui.editingId = null; ctx.rerender(); });
    });

    container.querySelectorAll('[data-task-save]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.taskSave;
        const title = (container.querySelector('#task-edit-input')?.value || '').trim().slice(0, 140);
        if (!title) { ctx.showToast('Task name cannot be empty.'); return; }
        const daily = Boolean(container.querySelector('#task-edit-daily')?.checked);
        const list = readTasks();
        const idx = list.findIndex((t) => t.id === id);
        if (idx >= 0) {
          list[idx] = { ...list[idx], title, daily, updatedAt: new Date().toISOString() };
          writeTasks(list);
        }
        ui.editingId = null;
        ctx.rerender();
        ctx.showToast('Task updated');
      });
    });

    container.querySelectorAll('[data-task-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.taskDelete;
        if (ui.confirmDeleteId !== id) {
          ui.confirmDeleteId = id;
          rerenderKeepScroll(ctx);
          return;
        }
        ui.confirmDeleteId = null;
        deleteTask(id);
        rerenderKeepScroll(ctx);
        ctx.showToast('Task deleted');
      });
    });
  }

  window.JonathanModules.tasks = {
    async load() { pruneOldChecks(); },
    renderTasksTab,
    bindTasksTab,
    getPendingCount,
    addTask,
    listToday: tasksForToday
  };
})();
