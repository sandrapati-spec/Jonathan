/* ============================================================
   JONATHAN — v3.5 PRIVATE OFFLINE COMPANION HUB (WITH VAULT FILE UPLOAD)
   v3.5 Fixes:
   - Unified answered-prayer counting (status === 'answered' || answered === true) (#22)
   - Accurate Summary analytics: streak matches routine.js (no 30-day cap),
     weekly completedCount filters out deleted/off-day IDs, topActivities sums raw seconds (#56)
   - Live partial-DOM search for Memory & Vault without full rerender or lost cursor/drafts (#57)
   - Copies Vault file uploads into standalone Blobs before saving in IndexedDB (#58)
   - Two-tap delete confirmation for Vault notes & Local Memories (#59)
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const MEMORIES_KEY = 'jonathan_memories_v1';
  const GOALS_KEY = 'jonathan_goals_v1';
  const VAULT_KEY = 'jonathan_vault_v1';
  const SLOT_CHECKS_KEY = 'jonathan_slot_checks_v1';
  const PRAYERS_KEY = 'jonathan_prayers_v1';
  const COMP_SUB_KEY = 'jonathan_companion_subtab_v1';

  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const COMPANION_STYLES = `
    .comp-subnav {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 4px;
      margin-bottom: 14px;
      box-shadow: var(--shadow);
    }

    .comp-sub-btn {
      padding: 8px 4px;
      border-radius: 9px;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--text-muted);
      text-align: center;
      white-space: nowrap;
    }

    .comp-sub-btn.active {
      background: var(--primary);
      color: #ffffff;
    }

    .comp-metric-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin: 12px 0;
    }

    @media (min-width: 600px) {
      .comp-metric-grid {
        grid-template-columns: repeat(4, 1fr);
      }
    }

    .comp-metric-box {
      background: var(--surface-soft);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px;
    }

    .comp-metric-num {
      font-size: 1.35rem;
      font-weight: 800;
      color: var(--primary);
      line-height: 1.15;
    }

    .comp-metric-lbl {
      font-size: 0.76rem;
      color: var(--text-muted);
      margin-top: 3px;
      font-weight: 600;
    }

    .comp-bar-bg {
      height: 10px;
      border-radius: 999px;
      background: var(--surface-soft);
      border: 1px solid var(--border);
      overflow: hidden;
      margin: 8px 0;
    }

    .comp-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, var(--primary), var(--accent));
      border-radius: 999px;
      transition: width 0.25s ease;
    }

    .comp-bar-fill.done {
      background: linear-gradient(90deg, #15803d, #22c55e);
    }

    .comp-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .comp-item {
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid var(--accent);
      border-radius: var(--radius);
      padding: 14px;
      box-shadow: var(--shadow);
    }

    .comp-item.pinned {
      border-left-color: #eab308;
      background: #fefce8;
    }

    .comp-item.completed {
      border-left-color: var(--success);
      opacity: 0.82;
    }

    .comp-item-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }

    .comp-item-title {
      font-size: 0.96rem;
      font-weight: 700;
      color: var(--text);
    }

    .comp-item-body {
      font-size: 0.88rem;
      color: #334155;
      white-space: pre-wrap;
      margin-top: 6px;
      line-height: 1.5;
    }

    .comp-item-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin-top: 8px;
      font-size: 0.74rem;
      color: var(--text-muted);
    }

    .comp-tag {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--primary);
      font-size: 0.72rem;
      font-weight: 700;
    }

    .comp-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid var(--border);
    }

    .comp-mini-btn {
      padding: 5px 10px;
      border-radius: 8px;
      background: var(--surface-soft);
      color: var(--primary);
      font-size: 0.78rem;
      font-weight: 700;
    }

    .comp-mini-btn.primary {
      background: var(--accent-soft);
      color: var(--accent);
    }

    .comp-mini-btn.danger {
      background: var(--danger-bg);
      color: var(--danger);
    }

    .comp-file-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: 10px;
    }

    .comp-file-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      max-width: 100%;
      padding: 6px 10px;
      border-radius: 10px;
      background: var(--accent-soft);
      border: 1px solid #bfdbfe;
      color: var(--primary);
      font-size: 0.78rem;
      font-weight: 700;
      text-align: left;
    }

    .comp-file-chip-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 210px;
    }

    .comp-file-chip-size {
      font-weight: 500;
      color: var(--text-muted);
      font-size: 0.72rem;
      flex-shrink: 0;
    }

    .comp-upload-box {
      border: 1.5px dashed #93c5fd;
      background: var(--accent-soft);
      border-radius: 12px;
      padding: 12px;
      text-align: center;
    }

    .comp-draft-files {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 10px;
      text-align: left;
    }

    .comp-draft-file-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 10px;
      border-radius: 9px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-size: 0.8rem;
    }

    .vault-viewer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 2300;
      background: rgba(15, 23, 42, 0.92);
      display: flex;
      flex-direction: column;
      padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom);
      color: #ffffff;
    }

    .vault-viewer-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 14px;
      background: #172554;
      border-bottom: 1px solid rgba(191, 219, 254, 0.25);
    }

    .vault-viewer-title {
      font-size: 0.92rem;
      font-weight: 700;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
      flex: 1;
    }

    .vault-viewer-body {
      flex: 1;
      overflow: auto;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 12px;
      -webkit-overflow-scrolling: touch;
    }

    .vault-viewer-img {
      display: block;
      max-width: 100%;
      height: auto;
      border-radius: 8px;
      transform-origin: top left;
      transition: width 0.15s ease;
    }

    .vault-viewer-text {
      width: 100%;
      max-width: 780px;
      height: 100%;
      overflow: auto;
      background: #ffffff;
      color: #0f172a;
      border-radius: 12px;
      padding: 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.86rem;
      line-height: 1.55;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .vault-viewer-pdf {
      width: 100%;
      height: 100%;
      border: none;
      border-radius: 10px;
      background: #ffffff;
    }

    .vault-viewer-foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 14px;
      background: #172554;
      border-top: 1px solid rgba(191, 219, 254, 0.25);
    }

    .vault-viewer-btn {
      padding: 8px 12px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
      font-size: 0.8rem;
      font-weight: 700;
    }

    .vault-viewer-btn.primary {
      background: #2563eb;
      color: #ffffff;
    }

    .comp-search-row {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-companion-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-companion-styles';
    style.textContent = COMPANION_STYLES;
    document.head.appendChild(style);
  }

  /* ============================================================
     1. STORAGE HELPERS
     ============================================================ */
  function readJsonLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonLS(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function genId(prefix) {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return `${prefix}_${crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function pad2(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, '0');
  }

  function toLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function addDaysObj(dateObj, delta) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    d.setDate(d.getDate() + delta);
    return d;
  }

  function getLastNDates(n = 7) {
    const out = [];
    const now = new Date();
    for (let i = 0; i < n; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      out.push(toLocalDateStr(d));
    }
    return out;
  }

  function formatMinsHuman(totalMins) {
    const m = Math.max(0, Math.round(Number(totalMins) || 0));
    const h = Math.floor(m / 60);
    const rem = m % 60;
    if (h === 0) return `${rem}m`;
    if (rem === 0) return `${h}h`;
    return `${h}h ${rem}m`;
  }

  function scoreMatch(query, text) {
    const q = String(query || '').toLowerCase().trim();
    const hay = String(text || '').toLowerCase();
    if (!q) return 1;
    if (hay.includes(q)) return 10;
    const words = q.split(/\s+/).filter((w) => w.length > 1);
    if (!words.length) return 0;
    let hits = 0;
    for (const w of words) {
      if (hay.includes(w)) hits += 1;
    }
    return hits / words.length;
  }

  /* ============================================================
     1B. DEDICATED OFFLINE INDEXEDDB FOR VAULT ATTACHMENTS (v3.5)
     Stores standalone Blob copies so Android WebView never loses file handles
     ============================================================ */
  const VAULT_FILES_DB = 'jonathan_vault_files_db';
  const VAULT_FILES_STORE = 'files';
  let vaultFilesDbPromise = null;

  function openVaultFilesDB() {
    if (vaultFilesDbPromise) return vaultFilesDbPromise;
    vaultFilesDbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(VAULT_FILES_DB, 1);
      req.onupgradeneeded = (ev) => {
        const idb = ev.target.result;
        if (!idb.objectStoreNames.contains(VAULT_FILES_STORE)) {
          idb.createObjectStore(VAULT_FILES_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return vaultFilesDbPromise;
  }

  async function runVaultFileTx(mode, op) {
    const idb = await openVaultFilesDB();
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(VAULT_FILES_STORE, mode);
      const store = tx.objectStore(VAULT_FILES_STORE);
      const req = op(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveVaultFileBlob(fileObj) {
    const mimeType = String(fileObj.type || guessMimeFromName(fileObj.name));
    let storedBlob = fileObj;
    // Copy raw bytes into a standalone Blob so Android WebView never loses access after reload
    if ((Number(fileObj.size) || 0) <= 50 * 1024 * 1024 && typeof fileObj.arrayBuffer === 'function') {
      try {
        const buf = await fileObj.arrayBuffer();
        storedBlob = new Blob([buf], { type: mimeType });
      } catch (_) {}
    }

    const rec = {
      id: genId('vfile'),
      name: String(fileObj.name || 'Attachment'),
      mimeType,
      size: Number(fileObj.size) || storedBlob.size || 0,
      blob: storedBlob,
      createdAt: new Date().toISOString()
    };
    await runVaultFileTx('readwrite', (s) => s.put(rec));
    return { id: rec.id, name: rec.name, mimeType: rec.mimeType, size: rec.size };
  }

  async function getVaultFileRecord(fileId) {
    try {
      return await runVaultFileTx('readonly', (s) => s.get(fileId));
    } catch (_) {
      return null;
    }
  }

  async function deleteVaultFileBlob(fileId) {
    if (!fileId) return;
    try {
      await runVaultFileTx('readwrite', (s) => s.delete(fileId));
    } catch (_) {}
  }

  function guessMimeFromName(name = '') {
    const ext = String(name).toLowerCase().split('.').pop();
    const map = {
      pdf: 'application/pdf',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
      txt: 'text/plain',
      md: 'text/markdown',
      csv: 'text/csv',
      json: 'application/json',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    };
    return map[ext] || 'application/octet-stream';
  }

  function formatFileSize(bytes = 0) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
    return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  }

  function getFileIcon(name = '', mime = '') {
    const m = String(mime || '').toLowerCase();
    const n = String(name || '').toLowerCase();
    if (m.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(n)) return '🖼️';
    if (m === 'application/pdf' || /\.pdf$/i.test(n)) return '📄';
    if (m.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(n)) return '📝';
    return '📎';
  }

  function isTextLikeFile(name = '', mime = '') {
    const m = String(mime || '').toLowerCase();
    const n = String(name || '').toLowerCase();
    return m.startsWith('text/') || m === 'application/json' || /\.(txt|md|csv|json)$/i.test(n);
  }

  function isImageFile(name = '', mime = '') {
    const m = String(mime || '').toLowerCase();
    const n = String(name || '').toLowerCase();
    return m.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(n);
  }

  function isPdfFile(name = '', mime = '') {
    const m = String(mime || '').toLowerCase();
    const n = String(name || '').toLowerCase();
    return m === 'application/pdf' || /\.pdf$/i.test(n);
  }

  function titleFromFilename(name = '') {
    return String(name || '')
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ============================================================
     1C. FULL-SCREEN OFFLINE VAULT FILE VIEWER (IMAGE / TEXT / PDF / SHARE)
     ============================================================ */
  let activeViewerUrl = null;

  function closeVaultFileViewer() {
    const el = document.getElementById('jonathan-vault-viewer');
    if (el) el.remove();
    if (activeViewerUrl) {
      try { URL.revokeObjectURL(activeViewerUrl); } catch (_) {}
      activeViewerUrl = null;
    }
    if (window.JonathanModules?.voice?.stopSpeaking) {
      window.JonathanModules.voice.stopSpeaking();
    }
  }

  async function openVaultFileViewer(note, fileIndex, ctx) {
    closeVaultFileViewer();
    const files = Array.isArray(note?.files) ? note.files : [];
    const meta = files[fileIndex];
    if (!meta) return;

    const rec = await getVaultFileRecord(meta.id);
    if (!rec || !rec.blob) {
      ctx?.showToast?.('File not found in local device storage.');
      return;
    }

    const esc = ctx?.escapeHtml || ((s) => String(s || ''));
    const mime = rec.mimeType || meta.mimeType || guessMimeFromName(meta.name);
    const name = rec.name || meta.name || 'Attachment';
    const blob = rec.blob;
    const isImg = isImageFile(name, mime);
    const isTxt = isTextLikeFile(name, mime);
    const isPdf = isPdfFile(name, mime);

    let zoomPct = 100;
    let textContent = '';
    if (isTxt) {
      try { textContent = await blob.text(); } catch (_) { textContent = '(Could not decode text file)'; }
    } else {
      activeViewerUrl = URL.createObjectURL(blob);
    }

    const viewer = document.createElement('div');
    viewer.id = 'jonathan-vault-viewer';
    viewer.className = 'vault-viewer-backdrop';
    document.body.appendChild(viewer);

    const triggerDownload = () => {
      const dlUrl = activeViewerUrl || URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (!activeViewerUrl) setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
      ctx?.showToast?.(`💾 Saved ${name}`);
    };

    const triggerShareOrOpen = async () => {
      try {
        const shareFile = new File([blob], name, { type: mime });
        if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [shareFile] }))) {
          await navigator.share({ title: name, files: [shareFile] });
          return;
        }
      } catch (err) {
        if (String(err?.name || '') === 'AbortError') return;
      }
      triggerDownload();
    };

    let bodyHtml = '';
    if (isImg) {
      bodyHtml = `<img id="vv-img" class="vault-viewer-img" src="${activeViewerUrl}" alt="${esc(name)}" style="width:100%;" />`;
    } else if (isTxt) {
      bodyHtml = `<pre class="vault-viewer-text">${esc(textContent)}</pre>`;
    } else if (isPdf) {
      bodyHtml = `
        <div style="width:100%;height:100%;display:flex;flex-direction:column;gap:10px;max-width:820px;">
          <iframe class="vault-viewer-pdf" src="${activeViewerUrl}" title="${esc(name)}" style="flex:1;min-height:260px;"></iframe>
          <div style="text-align:center;font-size:0.78rem;color:#cbd5e1;">
            If Android WebView doesn't render the PDF preview inline, tap <strong>📤 Open in PDF App</strong> below.
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div style="text-align:center;max-width:360px;background:rgba(255,255,255,0.08);padding:24px;border-radius:16px;">
          <div style="font-size:3rem;margin-bottom:8px;">${getFileIcon(name, mime)}</div>
          <div style="font-weight:700;font-size:1rem;word-break:break-word;margin-bottom:6px;">${esc(name)}</div>
          <div style="font-size:0.82rem;color:#cbd5e1;margin-bottom:16px;">${formatFileSize(rec.size || meta.size)} • Stored offline in Knowledge Vault</div>
          <button type="button" id="vv-center-open" class="vault-viewer-btn primary" style="width:100%;padding:11px;">📤 Open / Share with App</button>
        </div>
      `;
    }

    const hasPrev = fileIndex > 0;
    const hasNext = fileIndex < files.length - 1;

    viewer.innerHTML = `
      <div class="vault-viewer-bar">
        <div class="vault-viewer-title">${getFileIcon(name, mime)} ${esc(name)}</div>
        <span style="font-size:0.74rem;color:#bfdbfe;white-space:nowrap;">${formatFileSize(rec.size || meta.size)}</span>
        <button type="button" id="vv-close" class="vault-viewer-btn" style="padding:6px 10px;">✕</button>
      </div>
      <div class="vault-viewer-body" id="vv-body">${bodyHtml}</div>
      <div class="vault-viewer-foot">
        ${hasPrev ? '<button type="button" id="vv-prev" class="vault-viewer-btn">◀ Prev</button>' : ''}
        ${
          isImg
            ? '<button type="button" id="vv-zoom-out" class="vault-viewer-btn">➖</button>' +
              '<button type="button" id="vv-zoom-reset" class="vault-viewer-btn">100%</button>' +
              '<button type="button" id="vv-zoom-in" class="vault-viewer-btn">➕ Zoom</button>'
            : ''
        }
        ${isTxt ? '<button type="button" id="vv-speak" class="vault-viewer-btn">🔊 Listen</button><button type="button" id="vv-copy" class="vault-viewer-btn">📋 Copy</button>' : ''}
        <button type="button" id="vv-share" class="vault-viewer-btn primary">📤 Open / Share</button>
        <button type="button" id="vv-dl" class="vault-viewer-btn">💾 Save</button>
        ${hasNext ? '<button type="button" id="vv-next" class="vault-viewer-btn">Next ▶</button>' : ''}
      </div>
    `;

    viewer.querySelector('#vv-close')?.addEventListener('click', closeVaultFileViewer);
    viewer.querySelector('#vv-share')?.addEventListener('click', triggerShareOrOpen);
    viewer.querySelector('#vv-center-open')?.addEventListener('click', triggerShareOrOpen);
    viewer.querySelector('#vv-dl')?.addEventListener('click', triggerDownload);
    viewer.querySelector('#vv-prev')?.addEventListener('click', () => openVaultFileViewer(note, fileIndex - 1, ctx));
    viewer.querySelector('#vv-next')?.addEventListener('click', () => openVaultFileViewer(note, fileIndex + 1, ctx));

    if (isImg) {
      const imgEl = viewer.querySelector('#vv-img');
      const resetBtn = viewer.querySelector('#vv-zoom-reset');
      const applyZoom = (next) => {
        zoomPct = Math.max(100, Math.min(350, next));
        if (imgEl) {
          imgEl.style.width = `${zoomPct}%`;
          imgEl.style.maxWidth = zoomPct > 100 ? 'none' : '100%';
        }
        if (resetBtn) resetBtn.textContent = `${zoomPct}%`;
      };
      viewer.querySelector('#vv-zoom-in')?.addEventListener('click', () => applyZoom(zoomPct + 50));
      viewer.querySelector('#vv-zoom-out')?.addEventListener('click', () => applyZoom(zoomPct - 50));
      resetBtn?.addEventListener('click', () => applyZoom(100));
    }

    if (isTxt) {
      viewer.querySelector('#vv-speak')?.addEventListener('click', () => {
        if (window.JonathanModules?.voice?.speakWarm) {
          window.JonathanModules.voice.speakWarm(textContent.slice(0, 3500));
        }
      });
      viewer.querySelector('#vv-copy')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(textContent);
          ctx?.showToast?.('📋 File text copied!');
        } catch (_) {}
      });
    }
  }

  const state = {
    subTab: (() => {
      try {
        const s = localStorage.getItem(COMP_SUB_KEY);
        return ['summary', 'goals', 'memory', 'vault'].includes(s) ? s : 'summary';
      } catch (_) { return 'summary'; }
    })(),
    summaryPeriod: 'today', // 'today' | 'week'
    memories: readJsonLS(MEMORIES_KEY, []),
    goals: readJsonLS(GOALS_KEY, []),
    vault: readJsonLS(VAULT_KEY, []),
    diaryEntries: [],
    timerSessions: [],
    memSearch: '',
    vaultSearch: '',
    vaultFilter: 'all',
    showGoalForm: false,
    showVaultForm: false,
    editingVaultId: null,
    vaultDraft: { title: '', category: 'study', tags: '', content: '', existingFiles: [], pendingFiles: [], removedFileIds: [] },
    confirmDelId: null,
    confirmMemDelId: null,
    confirmVaultDelId: null
  };

  function persistSubTab(tab) {
    state.subTab = tab;
    try { localStorage.setItem(COMP_SUB_KEY, tab); } catch (_) {}
  }

  /* ============================================================
     2. PROGRAMMATIC CRUD API (USED BY UI & SMART BRAIN)
     ============================================================ */
  function listMemories() {
    state.memories = readJsonLS(MEMORIES_KEY, []);
    return [...state.memories].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  function addMemory(text, category = 'personal', pinned = false) {
    const clean = String(text || '').trim();
    if (!clean) return null;
    const list = listMemories();
    const dup = list.find((m) => m.text.toLowerCase() === clean.toLowerCase());
    if (dup) return dup;
    const item = {
      id: genId('mem'),
      text: clean,
      category: ['personal', 'study', 'faith', 'preference'].includes(category) ? category : 'personal',
      pinned: Boolean(pinned),
      createdAt: new Date().toISOString()
    };
    list.unshift(item);
    state.memories = list;
    writeJsonLS(MEMORIES_KEY, list);
    return item;
  }

  function deleteMemory(idOrQuery) {
    const list = listMemories();
    const byId = list.find((m) => m.id === idOrQuery);
    let removed = null;
    if (byId) {
      removed = byId;
      state.memories = list.filter((m) => m.id !== idOrQuery);
    } else {
      const q = String(idOrQuery || '').toLowerCase().trim();
      if (!q) return null;
      const scored = list
        .map((m) => ({ m, s: scoreMatch(q, m.text) }))
        .filter((x) => x.s >= 0.45)
        .sort((a, b) => b.s - a.s);
      if (!scored.length) return null;
      removed = scored[0].m;
      state.memories = list.filter((m) => m.id !== removed.id);
    }
    writeJsonLS(MEMORIES_KEY, state.memories);
    return removed;
  }

  function searchMemories(query) {
    const list = listMemories();
    const q = String(query || '').trim();
    if (!q) return list;
    return list
      .map((m) => ({ m, s: scoreMatch(q, `${m.text} ${m.category}`) }))
      .filter((x) => x.s >= 0.35)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.m);
  }

  function listGoals() {
    state.goals = readJsonLS(GOALS_KEY, []);
    return [...state.goals].sort((a, b) => Number(Boolean(a.completed)) - Number(Boolean(b.completed)) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }

  function addGoal({ title, category = 'study', target = 1, unit = 'steps', deadline = '' }) {
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) return null;
    const list = listGoals();
    const nowIso = new Date().toISOString();
    const goal = {
      id: genId('goal'),
      title: cleanTitle,
      category: ['study', 'faith', 'health', 'personal'].includes(category) ? category : 'study',
      target: Math.max(1, Number(target) || 1),
      current: 0,
      unit: String(unit || 'steps').trim() || 'steps',
      deadline: String(deadline || '').trim(),
      completed: false,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    list.unshift(goal);
    state.goals = list;
    writeJsonLS(GOALS_KEY, list);
    return goal;
  }

  function updateGoalProgress(idOrTitle, delta = 1, markDone = false) {
    const list = listGoals();
    let idx = list.findIndex((g) => g.id === idOrTitle);
    if (idx === -1) {
      const q = String(idOrTitle || '').toLowerCase().trim();
      let bestScore = 0;
      list.forEach((g, i) => {
        const s = scoreMatch(q, g.title);
        if (s > bestScore) { bestScore = s; idx = i; }
      });
      if (bestScore < 0.35) idx = -1;
    }
    if (idx === -1) return null;
    const g = { ...list[idx] };
    if (markDone) {
      g.completed = !g.completed;
      if (g.completed) g.current = g.target;
    } else {
      g.current = Math.max(0, Math.min(g.target, (Number(g.current) || 0) + delta));
      g.completed = g.current >= g.target;
    }
    g.updatedAt = new Date().toISOString();
    list[idx] = g;
    state.goals = list;
    writeJsonLS(GOALS_KEY, list);
    return g;
  }

  function deleteGoal(id) {
    state.goals = listGoals().filter((g) => g.id !== id);
    writeJsonLS(GOALS_KEY, state.goals);
  }

  function listVault() {
    state.vault = readJsonLS(VAULT_KEY, []);
    return [...state.vault].sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  }

  function saveVaultNote({ id, title, content, category = 'study', tags = [], files = null }) {
    const cleanTitle = String(title || '').trim();
    const cleanContent = String(content || '').trim();
    const hasFiles = Array.isArray(files) && files.length > 0;
    if (!cleanTitle && !cleanContent && !hasFiles) return null;
    const list = listVault();
    const nowIso = new Date().toISOString();
    const tagArr = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean)
      : String(tags || '').split(',').map((t) => t.trim()).filter(Boolean);

    if (id) {
      const idx = list.findIndex((v) => v.id === id);
      if (idx !== -1) {
        const nextFiles = Array.isArray(files) ? files : (Array.isArray(list[idx].files) ? list[idx].files : []);
        list[idx] = {
          ...list[idx],
          title: cleanTitle || (nextFiles[0]?.name ? titleFromFilename(nextFiles[0].name) : 'Untitled Note'),
          content: cleanContent,
          category: ['study', 'bible', 'life', 'idea'].includes(category) ? category : 'study',
          tags: tagArr,
          files: nextFiles,
          updatedAt: nowIso
        };
        state.vault = list;
        writeJsonLS(VAULT_KEY, list);
        return list[idx];
      }
    }

    const cleanFiles = Array.isArray(files) ? files : [];
    const note = {
      id: genId('vault'),
      title: cleanTitle || (cleanFiles[0]?.name ? titleFromFilename(cleanFiles[0].name) : cleanContent.slice(0, 42)),
      content: cleanContent,
      category: ['study', 'bible', 'life', 'idea'].includes(category) ? category : 'study',
      tags: tagArr,
      files: cleanFiles,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    list.unshift(note);
    state.vault = list;
    writeJsonLS(VAULT_KEY, list);
    return note;
  }

  function deleteVaultNote(id) {
    const all = listVault();
    const target = all.find((v) => v.id === id);
    if (target && Array.isArray(target.files)) {
      target.files.forEach((f) => deleteVaultFileBlob(f.id));
    }
    state.vault = all.filter((v) => v.id !== id);
    writeJsonLS(VAULT_KEY, state.vault);
  }

  function searchVault(query) {
    const list = listVault();
    const q = String(query || '').trim();
    if (!q) return list;
    return list
      .map((n) => {
        const fileNames = (n.files || []).map((f) => f.name).join(' ');
        return { n, s: scoreMatch(q, `${n.title} ${n.content} ${(n.tags || []).join(' ')} ${n.category} ${fileNames}`) };
      })
      .filter((x) => x.s >= 0.35)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.n);
  }

  /* ============================================================
     3. DAILY & WEEKLY SUMMARY ENGINE (100% LOCAL ANALYTICS)
     ============================================================ */
  function computeSummary(period = 'today', ctx = null) {
    const isWeek = period === 'week';
    const dates = isWeek ? getLastNDates(7) : [toLocalDateStr()];
    const dateSet = new Set(dates);
    const todayStr = toLocalDateStr();
    const todayKey = WEEKDAYS[new Date().getDay()];

    const slots = Array.isArray(ctx?.slots) ? ctx.slots : [];
    const checksMap = readJsonLS(SLOT_CHECKS_KEY, {});

    let scheduledCount = 0;
    let completedCount = 0;

    if (isWeek) {
      for (const ds of dates) {
        const [y, m, d] = ds.split('-').map(Number);
        const dayKey = WEEKDAYS[new Date(y, m - 1, d).getDay()];
        const daySlots = slots.filter((s) => Array.isArray(s.repeatDays) && s.repeatDays.includes(dayKey));
        scheduledCount += daySlots.length;
        const doneList = Array.isArray(checksMap[ds]) ? checksMap[ds] : [];
        completedCount += doneList.filter((id) => daySlots.some((s) => s.id === id)).length;
      }
    } else {
      const todaySlots = slots.filter((s) => Array.isArray(s.repeatDays) && s.repeatDays.includes(todayKey));
      scheduledCount = todaySlots.length;
      const doneToday = Array.isArray(checksMap[todayStr]) ? checksMap[todayStr] : [];
      completedCount = doneToday.filter((id) => todaySlots.some((s) => s.id === id)).length;
    }

    // Focus / Timer sessions (sum raw seconds first to avoid per-session rounding drift)
    const sessions = (state.timerSessions || []).filter((s) => {
      const rawDate = s.date || (s.startTime ? toLocalDateStr(new Date(s.startTime)) : '');
      return dateSet.has(rawDate);
    });

    let totalSeconds = 0;
    const bySlotSecs = {};
    for (const sess of sessions) {
      const secs = Number(sess.durationSeconds || sess.duration || 0);
      totalSeconds += secs;
      const sName = sess.slotName || slots.find((x) => x.id === sess.slotId)?.name || 'Focus Session';
      bySlotSecs[sName] = (bySlotSecs[sName] || 0) + secs;
    }
    const totalFocusMins = Math.round(totalSeconds / 60);
    const topActivities = Object.entries(bySlotSecs)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, secs]) => [name, Math.max(1, Math.round(secs / 60))]);

    // Diary entries
    const diaryCount = (state.diaryEntries || []).filter((e) => dateSet.has(e.date)).length;

    // Goals & Prayers (unified status/answered check)
    const goals = listGoals();
    const goalsDone = goals.filter((g) => g.completed).length;
    const prayers = readJsonLS(PRAYERS_KEY, []);
    const isAns = (p) => Boolean(p && (p.status === 'answered' || p.answered === true));
    const activePrayers = Array.isArray(prayers) ? prayers.filter((p) => !isAns(p)).length : 0;
    const answeredPrayers = Array.isArray(prayers) ? prayers.filter(isAns).length : 0;

    // Routine consistency streak (matches routine.js: today or yesterday fallback, up to 3650 days)
    const hasCheck = (ds) => Array.isArray(checksMap[ds]) && checksMap[ds].length > 0;
    let streakDays = 0;
    const now = new Date();
    let cursor = hasCheck(todayStr) ? now : addDaysObj(now, -1);
    while (hasCheck(toLocalDateStr(cursor)) && streakDays < 3650) {
      streakDays += 1;
      cursor = addDaysObj(cursor, -1);
    }

    const completionPct = scheduledCount > 0 ? Math.min(100, Math.round((completedCount / scheduledCount) * 100)) : 0;

    return {
      period,
      scheduledCount,
      completedCount,
      completionPct,
      totalFocusMins,
      sessionsCount: sessions.length,
      topActivities,
      diaryCount,
      goalsTotal: goals.length,
      goalsDone,
      activePrayers,
      answeredPrayers,
      streakDays
    };
  }

  function buildSpokenSummaryText(period = 'today', ctx = null) {
    const s = computeSummary(period, ctx);
    const isTe = window.JonathanLang?.isTeluguContent?.() || false;
    const name = window.JonathanModules?.voice?.getDisplayName?.() || (isTe ? 'మిత్రమా' : 'friend');
    if (isTe) {
      const lbl = period === 'week' ? 'గత 7 రోజుల' : 'ఈరోజు';
      return `${name}, మీ ${lbl} సారాంశం: ${s.completedCount} రొటీన్ స్లాట్లు పూర్తయ్యాయి (${s.completionPct}%). మొత్తం ఫోకస్ సమయం ${formatMinsHuman(s.totalFocusMins)}. డైరీ ఎంట్రీలు ${s.diaryCount}, లక్ష్యాలు ${s.goalsDone}/${s.goalsTotal} పూర్తయ్యాయి. ప్రస్తుత స్ట్రీక్ ${s.streakDays} రోజులు!`;
    }
    const lbl = period === 'week' ? 'Weekly (7-day)' : "Today's";
    return `${lbl} summary for ${name}: You completed ${s.completedCount} of ${s.scheduledCount} routine slots (${s.completionPct}%), logged ${formatMinsHuman(s.totalFocusMins)} of focused timer work across ${s.sessionsCount} sessions, wrote ${s.diaryCount} diary ${s.diaryCount === 1 ? 'entry' : 'entries'}, and finished ${s.goalsDone} of ${s.goalsTotal} goals. Current consistency streak: ${s.streakDays} ${s.streakDays === 1 ? 'day' : 'days'}!`;
  }

  /* ============================================================
     4. UI RENDERERS (SUMMARY | GOALS | MEMORY | VAULT)
     ============================================================ */
  function renderSummaryView(ctx) {
    const esc = ctx.escapeHtml;
    const s = computeSummary(state.summaryPeriod, ctx);
    const isWeek = state.summaryPeriod === 'week';

    const topHtml = s.topActivities.length
      ? `<div style="margin-top:12px;">
           <div class="form-label">⏱️ Top Focus Time Breakdown</div>
           <div class="comp-list" style="gap:6px;">
             ${s.topActivities
               .map(([nm, mins]) => `
                 <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:9px;background:var(--surface-soft);font-size:0.86rem;">
                   <span style="font-weight:600;">${esc(nm)}</span>
                   <strong style="color:var(--primary);">${formatMinsHuman(mins)}</strong>
                 </div>
               `)
               .join('')}
           </div>
         </div>`
      : `<p class="muted" style="margin-top:10px;font-size:0.84rem;">Start a timer inside any routine slot to see your study/focus breakdown here.</p>`;

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">📊 ${isWeek ? 'Weekly (7-Day) Summary' : "Today's Summary"}</h2>
          <div class="segmented">
            <button type="button" class="segmented-btn ${!isWeek ? 'active' : ''}" data-comp-sum-period="today">Today</button>
            <button type="button" class="segmented-btn ${isWeek ? 'active' : ''}" data-comp-sum-period="week">7 Days</button>
          </div>
        </div>

        <div class="comp-metric-grid">
          <div class="comp-metric-box">
            <div class="comp-metric-num">${s.completedCount}/${s.scheduledCount}</div>
            <div class="comp-metric-lbl">Slots Done (${s.completionPct}%)</div>
          </div>
          <div class="comp-metric-box">
            <div class="comp-metric-num">${formatMinsHuman(s.totalFocusMins)}</div>
            <div class="comp-metric-lbl">Focus Time (${s.sessionsCount})</div>
          </div>
          <div class="comp-metric-box">
            <div class="comp-metric-num">${s.diaryCount}</div>
            <div class="comp-metric-lbl">Diary Entries</div>
          </div>
          <div class="comp-metric-box">
            <div class="comp-metric-num">🔥 ${s.streakDays}d</div>
            <div class="comp-metric-lbl">Active Streak</div>
          </div>
        </div>

        <div style="font-size:0.82rem;font-weight:700;color:var(--primary);">Routine Completion (${s.completionPct}%)</div>
        <div class="comp-bar-bg">
          <div class="comp-bar-fill ${s.completionPct >= 100 ? 'done' : ''}" style="width:${s.completionPct}%;"></div>
        </div>

        <div class="muted" style="font-size:0.82rem;margin-top:8px;">
          🎯 Goals Completed: <strong>${s.goalsDone}/${s.goalsTotal}</strong> • 🙏 Prayers: <strong>${s.activePrayers} active</strong>, <strong>${s.answeredPrayers} answered</strong>
        </div>

        ${topHtml}

        <div class="btn-row">
          <button type="button" id="btn-comp-speak-summary" class="btn btn-primary" style="flex:1;">🔊 Listen to Summary</button>
          <button type="button" id="btn-comp-copy-summary" class="btn btn-soft">📋 Copy</button>
        </div>
      </section>
    `;
  }

  function renderGoalsView(ctx) {
    const esc = ctx.escapeHtml;
    const goals = listGoals();

    const formHtml = state.showGoalForm
      ? `<form id="comp-goal-form" class="card">
           <div class="card-header">
             <h3 class="card-title">🎯 New Goal</h3>
             <button type="button" id="btn-comp-goal-cancel" class="comp-mini-btn">✕ Cancel</button>
           </div>
           <div class="form-group">
             <label class="form-label" for="cg-title">Goal Title *</label>
             <input id="cg-title" class="form-input" type="text" required placeholder="e.g., Complete 20 GATE Electrical Mock Tests" />
           </div>
           <div class="time-grid form-group">
             <div>
               <label class="form-label" for="cg-cat">Category</label>
               <select id="cg-cat" class="form-select">
                 <option value="study">📚 Study &amp; Exams</option>
                 <option value="faith">✝️ Faith &amp; Bible</option>
                 <option value="health">🏃 Health &amp; Routine</option>
                 <option value="personal">🌟 Personal</option>
               </select>
             </div>
             <div>
               <label class="form-label" for="cg-deadline">Target Date (optional)</label>
               <input id="cg-deadline" class="form-input" type="date" />
             </div>
           </div>
           <div class="time-grid form-group">
             <div>
               <label class="form-label" for="cg-target">Target Count</label>
               <input id="cg-target" class="form-input" type="number" min="1" max="10000" value="10" />
             </div>
             <div>
               <label class="form-label" for="cg-unit">Unit</label>
               <input id="cg-unit" class="form-input" type="text" placeholder="chapters, tests, days..." value="steps" />
             </div>
           </div>
           <button type="submit" class="btn btn-primary" style="width:100%;">💾 Save Goal</button>
         </form>`
      : '';

    const listHtml = goals.length === 0
      ? `<section class="card empty-state">
           <div class="empty-icon">🎯</div>
           <div class="empty-title">No goals tracked yet</div>
           <p class="muted">Track exam milestones, Bible reading chapters, or daily habits — 100% offline.</p>
         </section>`
      : `<div class="comp-list">
           ${goals
             .map((g) => {
               const pct = Math.min(100, Math.round(((Number(g.current) || 0) / Math.max(1, Number(g.target) || 1)) * 100));
               const isDel = state.confirmDelId === g.id;
               return `
                 <article class="comp-item ${g.completed ? 'completed' : ''}">
                   <div class="comp-item-head">
                     <div>
                       <div class="comp-item-title">${g.completed ? '✅ ' : ''}${esc(g.title)}</div>
                       <div class="comp-item-meta">
                         <span class="comp-tag">${esc(g.category)}</span>
                         <span><strong>${g.current}/${g.target}</strong> ${esc(g.unit || 'steps')} (${pct}%)</span>
                         ${g.deadline ? `<span>• Due ${esc(g.deadline)}</span>` : ''}
                       </div>
                     </div>
                   </div>
                   <div class="comp-bar-bg">
                     <div class="comp-bar-fill ${g.completed ? 'done' : ''}" style="width:${pct}%;"></div>
                   </div>
                   <div class="comp-actions">
                     <button type="button" class="comp-mini-btn primary" data-goal-step="${esc(g.id)}" data-delta="1">+1 Progress</button>
                     <button type="button" class="comp-mini-btn" data-goal-step="${esc(g.id)}" data-delta="-1">−1</button>
                     <button type="button" class="comp-mini-btn" data-goal-done="${esc(g.id)}">${g.completed ? 'Reopen' : '✓ Complete'}</button>
                     ${
                       isDel
                         ? `<button type="button" class="comp-mini-btn danger" data-goal-del-confirm="${esc(g.id)}">Tap to Delete</button>`
                         : `<button type="button" class="comp-mini-btn danger" data-goal-del="${esc(g.id)}">Delete</button>`
                     }
                   </div>
                 </article>
               `;
             })
             .join('')}
         </div>`;

    return `
      <div class="schedule-toolbar">
        <div class="muted" style="font-size:0.84rem;font-weight:700;">🎯 Goals (${goals.filter((g) => g.completed).length}/${goals.length} Done)</div>
        <button type="button" id="btn-comp-new-goal" class="btn btn-primary">+ New Goal</button>
      </div>
      ${formHtml}
      ${listHtml}
    `;
  }

  function renderMemoryListInner(ctx) {
    const esc = ctx.escapeHtml;
    const allMems = listMemories();
    const visible = state.memSearch ? searchMemories(state.memSearch) : allMems;

    if (visible.length === 0) {
      return `<section class="card empty-state">
        <div class="empty-icon">🧠</div>
        <div class="empty-title">${allMems.length === 0 ? 'No local memories yet' : 'No matching memories'}</div>
        <p class="muted">You stay in complete control—view, pin, or delete anything Jonathan remembers at any time.</p>
      </section>`;
    }

    return `<div class="comp-list">
      ${visible
        .map((m) => {
          const isConfirm = state.confirmMemDelId === m.id;
          return `
            <article class="comp-item ${m.pinned ? 'pinned' : ''}">
              <div class="comp-item-title" style="font-weight:600;">${m.pinned ? '📌 ' : ''}${esc(m.text)}</div>
              <div class="comp-item-meta">
                <span class="comp-tag">${esc(m.category || 'personal')}</span>
                <span>${esc((m.createdAt || '').slice(0, 10))}</span>
              </div>
              <div class="comp-actions">
                <button type="button" class="comp-mini-btn" data-mem-pin="${esc(m.id)}">${m.pinned ? 'Unpin' : '📌 Pin'}</button>
                ${
                  isConfirm
                    ? `<button type="button" class="comp-mini-btn danger" data-mem-del-confirm="${esc(m.id)}">Tap to Forget</button>`
                    : `<button type="button" class="comp-mini-btn danger" data-mem-del="${esc(m.id)}">🗑️ Forget</button>`
                }
              </div>
            </article>
          `;
        })
        .join('')}
    </div>`;
  }

  function renderMemoryView(ctx) {
    const esc = ctx.escapeHtml;
    const allMems = listMemories();

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🧠 Jonathan's Local Memory</h2>
          <span class="badge-ok">${allMems.length} Saved</span>
        </div>
        <p class="muted" style="font-size:0.82rem;margin-bottom:10px;">
          100% private on your phone. Add personal facts, exam dates, or preferences—or just tell Jonathan <em>"Remember that..."</em> in Smart Brain chat.
        </p>

        <form id="comp-mem-form" style="display:flex;flex-direction:column;gap:8px;">
          <input id="cm-text" class="form-input" type="text" placeholder="e.g., My GATE EE exam is in February; remind me to revise Network Theory" required />
          <div style="display:flex;gap:8px;">
            <select id="cm-cat" class="form-select" style="flex:1;">
              <option value="personal">👤 Personal</option>
              <option value="study">📚 Study</option>
              <option value="faith">✝️ Faith</option>
              <option value="preference">⚙️ Preference</option>
            </select>
            <button type="submit" class="btn btn-primary">💾 Remember</button>
          </div>
        </form>
      </section>

      ${
        allMems.length > 0
          ? `<div class="comp-search-row">
               <input id="cm-search" class="form-input" type="search" placeholder="Search memories..." value="${esc(state.memSearch)}" />
             </div>`
          : ''
      }

      <div id="comp-mem-list-wrap">${renderMemoryListInner(ctx)}</div>
    `;
  }

  function renderVaultListInner(ctx) {
    const esc = ctx.escapeHtml;
    const allNotes = listVault();
    let visible = state.vaultSearch ? searchVault(state.vaultSearch) : allNotes;
    if (state.vaultFilter !== 'all') {
      visible = visible.filter((n) => n.category === state.vaultFilter);
    }

    if (visible.length === 0) {
      return `<section class="card empty-state">
        <div class="empty-icon">📚</div>
        <div class="empty-title">${allNotes.length === 0 ? 'Your Knowledge Vault is empty' : 'No matching notes'}</div>
        <p class="muted">Upload PDF formula sheets, handwritten note photos, or type/dictate study &amp; Bible insights—100% offline.</p>
      </section>`;
    }

    return `<div class="comp-list">
      ${visible
        .map((n) => {
          const files = Array.isArray(n.files) ? n.files : [];
          const isConfirm = state.confirmVaultDelId === n.id;
          const filesHtml = files.length
            ? `<div class="comp-file-chips">
                 ${files
                   .map((f, idx) => `
                     <button type="button" class="comp-file-chip" data-vault-open-file="${esc(n.id)}" data-file-idx="${idx}">
                       <span>${getFileIcon(f.name, f.mimeType)}</span>
                       <span class="comp-file-chip-name">${esc(f.name)}</span>
                       <span class="comp-file-chip-size">${formatFileSize(f.size)}</span>
                     </button>
                   `)
                   .join('')}
               </div>`
            : '';
          return `
            <article class="comp-item">
              <div class="comp-item-title">${esc(n.title)}</div>
              ${n.content ? `<div class="comp-item-body">${esc(n.content)}</div>` : ''}
              ${filesHtml}
              <div class="comp-item-meta">
                <span class="comp-tag">${esc(n.category || 'study')}</span>
                ${files.length ? `<span class="comp-tag" style="background:#fef3c7;color:#92400e;">📎 ${files.length} file${files.length > 1 ? 's' : ''}</span>` : ''}
                ${(n.tags || []).map((t) => `<span class="comp-tag" style="background:var(--surface-soft);color:var(--text-muted);">#${esc(t)}</span>`).join('')}
                <span>${esc((n.updatedAt || n.createdAt || '').slice(0, 10))}</span>
              </div>
              <div class="comp-actions">
                ${n.content ? `<button type="button" class="comp-mini-btn" data-vault-speak="${esc(n.id)}">🔊 Listen</button>` : ''}
                ${files.length ? `<button type="button" class="comp-mini-btn primary" data-vault-open-file="${esc(n.id)}" data-file-idx="0">👁️ View File</button>` : ''}
                <button type="button" class="comp-mini-btn" data-vault-edit="${esc(n.id)}">Edit</button>
                ${
                  isConfirm
                    ? `<button type="button" class="comp-mini-btn danger" data-vault-del-confirm="${esc(n.id)}">Tap to Delete</button>`
                    : `<button type="button" class="comp-mini-btn danger" data-vault-del="${esc(n.id)}">Delete</button>`
                }
              </div>
            </article>
          `;
        })
        .join('')}
    </div>`;
  }

  function renderVaultView(ctx) {
    const esc = ctx.escapeHtml;
    const allNotes = listVault();
    const existingDraftFiles = Array.isArray(state.vaultDraft.existingFiles) ? state.vaultDraft.existingFiles : [];
    const pendingDraftFiles = Array.isArray(state.vaultDraft.pendingFiles) ? state.vaultDraft.pendingFiles : [];
    const totalDraftFiles = existingDraftFiles.length + pendingDraftFiles.length;

    const draftFilesHtml = totalDraftFiles > 0
      ? `<div class="comp-draft-files">
           ${existingDraftFiles
             .map((f, idx) => `
               <div class="comp-draft-file-row">
                 <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                   ${getFileIcon(f.name, f.mimeType)} <strong>${esc(f.name)}</strong>
                   <span class="muted" style="font-size:0.72rem;">(${formatFileSize(f.size)})</span>
                 </span>
                 <button type="button" class="comp-mini-btn danger" data-cv-rm-existing="${idx}" style="padding:3px 8px;">✕</button>
               </div>
             `)
             .join('')}
           ${pendingDraftFiles
             .map((f, idx) => `
               <div class="comp-draft-file-row" style="border-color:#93c5fd;">
                 <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                   ${getFileIcon(f.name, f.type)} <strong>${esc(f.name)}</strong>
                   <span class="muted" style="font-size:0.72rem;">(${formatFileSize(f.size)} • ready)</span>
                 </span>
                 <button type="button" class="comp-mini-btn danger" data-cv-rm-pending="${idx}" style="padding:3px 8px;">✕</button>
               </div>
             `)
             .join('')}
         </div>`
      : '';

    const formHtml = state.showVaultForm
      ? `<form id="comp-vault-form" class="card">
           <div class="card-header">
             <h3 class="card-title">📚 ${state.editingVaultId ? 'Edit Vault Note' : 'New Knowledge Note'}</h3>
             <button type="button" id="btn-cv-cancel" class="comp-mini-btn">✕ Cancel</button>
           </div>
           <div class="form-group">
             <label class="form-label" for="cv-title">Title *</label>
             <input id="cv-title" class="form-input" type="text" required placeholder="e.g., Synchronous Motor Formula Sheet / Sermon Notes" value="${esc(state.vaultDraft.title)}" />
           </div>
           <div class="time-grid form-group">
             <div>
               <label class="form-label" for="cv-cat">Category</label>
               <select id="cv-cat" class="form-select">
                 <option value="study" ${state.vaultDraft.category === 'study' ? 'selected' : ''}>📚 Study</option>
                 <option value="bible" ${state.vaultDraft.category === 'bible' ? 'selected' : ''}>✝️ Bible</option>
                 <option value="life" ${state.vaultDraft.category === 'life' ? 'selected' : ''}>🌿 Life</option>
                 <option value="idea" ${state.vaultDraft.category === 'idea' ? 'selected' : ''}>💡 Idea</option>
               </select>
             </div>
             <div>
               <label class="form-label" for="cv-tags">Tags (comma separated)</label>
               <input id="cv-tags" class="form-input" type="text" placeholder="gate, formulas, machines" value="${esc(state.vaultDraft.tags)}" />
             </div>
           </div>

           <div class="form-group">
             <label class="form-label">📎 Attach Formula Sheets / PDFs / Images / Text Files</label>
             <div class="comp-upload-box">
               <button type="button" id="btn-cv-pick-files" class="btn btn-soft" style="background:#ffffff;border:1px solid #bfdbfe;color:var(--primary);">
                 📎 Choose Files (PDF, Photos, TXT, MD, Docs)
               </button>
               <input
                 type="file"
                 id="inp-cv-files"
                 multiple
                 accept="image/*,.pdf,.txt,.md,.csv,.json,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                 style="display:none;"
               />
               <div class="muted" style="font-size:0.74rem;margin-top:6px;">
                 Stored 100% offline in IndexedDB (no typing needed • .txt/.md files auto-import text!).
               </div>
               ${draftFilesHtml}
             </div>
           </div>

           <div class="form-group">
             <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
               <label class="form-label" for="cv-content" style="margin:0;">Note Content ${totalDraftFiles > 0 ? '(optional when files attached)' : '*'}</label>
               <button type="button" id="btn-cv-dictate" class="comp-mini-btn primary">🎙️ Dictate</button>
             </div>
             <textarea id="cv-content" class="form-textarea" style="min-height:96px;" ${totalDraftFiles > 0 ? '' : 'required'} placeholder="Write, dictate, or leave blank if you attached a formula sheet...">${esc(state.vaultDraft.content)}</textarea>
           </div>
           <button type="submit" class="btn btn-primary" style="width:100%;">💾 Save to Knowledge Vault</button>
         </form>`
      : '';

    return `
      <div class="schedule-toolbar">
        <div class="muted" style="font-size:0.84rem;font-weight:700;">📚 Knowledge Vault (${allNotes.length})</div>
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-cv-quick-upload" class="btn btn-soft" style="padding:8px 11px;font-size:0.82rem;background:var(--accent-soft);color:var(--primary);border:1px solid #bfdbfe;">📎 Upload File</button>
          <input type="file" id="inp-cv-quick-files" multiple accept="image/*,.pdf,.txt,.md,.csv,.json,.doc,.docx,.xls,.xlsx,.ppt,.pptx" style="display:none;" />
          <button type="button" id="btn-cv-new" class="btn btn-primary" style="padding:8px 11px;font-size:0.82rem;">+ Add Note</button>
        </div>
      </div>

      ${formHtml}

      <div class="comp-search-row">
        <input id="cv-search" class="form-input" type="search" placeholder="Search notes, filenames, formulas, tags..." value="${esc(state.vaultSearch)}" style="flex:1;" />
        <select id="cv-filter" class="form-select" style="width:auto;">
          <option value="all" ${state.vaultFilter === 'all' ? 'selected' : ''}>All</option>
          <option value="study" ${state.vaultFilter === 'study' ? 'selected' : ''}>Study</option>
          <option value="bible" ${state.vaultFilter === 'bible' ? 'selected' : ''}>Bible</option>
          <option value="life" ${state.vaultFilter === 'life' ? 'selected' : ''}>Life</option>
          <option value="idea" ${state.vaultFilter === 'idea' ? 'selected' : ''}>Idea</option>
        </select>
      </div>

      <div id="comp-vault-list-wrap">${renderVaultListInner(ctx)}</div>
    `;
  }

  function renderHub(ctx) {
    injectStyles();
    const nav = `
      <div class="comp-subnav">
        <button type="button" class="comp-sub-btn ${state.subTab === 'summary' ? 'active' : ''}" data-comp-sub="summary">📊 Summary</button>
        <button type="button" class="comp-sub-btn ${state.subTab === 'goals' ? 'active' : ''}" data-comp-sub="goals">🎯 Goals</button>
        <button type="button" class="comp-sub-btn ${state.subTab === 'memory' ? 'active' : ''}" data-comp-sub="memory">🧠 Memory</button>
        <button type="button" class="comp-sub-btn ${state.subTab === 'vault' ? 'active' : ''}" data-comp-sub="vault">📚 Vault</button>
      </div>
    `;

    let body = '';
    if (state.subTab === 'goals') body = renderGoalsView(ctx);
    else if (state.subTab === 'memory') body = renderMemoryView(ctx);
    else if (state.subTab === 'vault') body = renderVaultView(ctx);
    else body = renderSummaryView(ctx);

    return nav + body;
  }

  function bindMemoryListEvents(root, ctx) {
    if (!root) return;
    root.querySelectorAll('[data-mem-pin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.memPin;
        const list = listMemories().map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m));
        state.memories = list;
        writeJsonLS(MEMORIES_KEY, list);
        root.innerHTML = renderMemoryListInner(ctx);
        bindMemoryListEvents(root, ctx);
      });
    });

    root.querySelectorAll('[data-mem-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.confirmMemDelId = btn.dataset.memDel;
        root.innerHTML = renderMemoryListInner(ctx);
        bindMemoryListEvents(root, ctx);
      });
    });

    root.querySelectorAll('[data-mem-del-confirm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteMemory(btn.dataset.memDelConfirm);
        state.confirmMemDelId = null;
        if (window.JonathanBrainBridge?.refreshSemanticIndex) {
          window.JonathanBrainBridge.refreshSemanticIndex(ctx);
        }
        ctx.rerender();
        ctx.showToast('Memory removed.');
      });
    });
  }

  function bindVaultListEvents(root, ctx) {
    if (!root) return;
    root.querySelectorAll('[data-vault-open-file]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const note = listVault().find((x) => x.id === btn.dataset.vaultOpenFile);
        const idx = Number(btn.dataset.fileIdx) || 0;
        if (note) openVaultFileViewer(note, idx, ctx);
      });
    });

    root.querySelectorAll('[data-vault-speak]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const note = listVault().find((x) => x.id === btn.dataset.vaultSpeak);
        if (note && window.JonathanModules?.voice?.speakWarm) {
          window.JonathanModules.voice.speakWarm(`${note.title}. ${note.content}`);
        }
      });
    });

    root.querySelectorAll('[data-vault-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const note = listVault().find((x) => x.id === btn.dataset.vaultEdit);
        if (!note) return;
        state.editingVaultId = note.id;
        state.confirmVaultDelId = null;
        state.vaultDraft = {
          title: note.title || '',
          category: note.category || 'study',
          tags: (note.tags || []).join(', '),
          content: note.content || '',
          existingFiles: Array.isArray(note.files) ? [...note.files] : [],
          pendingFiles: [],
          removedFileIds: []
        };
        state.showVaultForm = true;
        ctx.rerender();
      });
    });

    root.querySelectorAll('[data-vault-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.confirmVaultDelId = btn.dataset.vaultDel;
        root.innerHTML = renderVaultListInner(ctx);
        bindVaultListEvents(root, ctx);
      });
    });

    root.querySelectorAll('[data-vault-del-confirm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteVaultNote(btn.dataset.vaultDelConfirm);
        state.confirmVaultDelId = null;
        if (window.JonathanBrainBridge?.refreshSemanticIndex) {
          window.JonathanBrainBridge.refreshSemanticIndex(ctx);
        }
        ctx.rerender();
        ctx.showToast('Vault note & attachments deleted.');
      });
    });
  }

  function bindHub(container, ctx) {
    container.querySelectorAll('[data-comp-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.confirmDelId = null;
        state.confirmMemDelId = null;
        state.confirmVaultDelId = null;
        persistSubTab(btn.dataset.compSub);
        ctx.rerender();
      });
    });

    // Summary bindings
    container.querySelectorAll('[data-comp-sum-period]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.summaryPeriod = btn.dataset.compSumPeriod === 'week' ? 'week' : 'today';
        ctx.rerender();
      });
    });

    container.querySelector('#btn-comp-speak-summary')?.addEventListener('click', () => {
      const txt = buildSpokenSummaryText(state.summaryPeriod, ctx);
      if (window.JonathanModules?.voice?.speakWarm) {
        window.JonathanModules.voice.speakWarm(txt);
      } else {
        ctx.showToast(txt);
      }
    });

    container.querySelector('#btn-comp-copy-summary')?.addEventListener('click', async () => {
      const txt = buildSpokenSummaryText(state.summaryPeriod, ctx);
      try {
        await navigator.clipboard.writeText(txt);
        ctx.showToast('📋 Summary copied!');
      } catch (_) {
        ctx.showToast('Summary ready in view.');
      }
    });

    // Goals bindings
    container.querySelector('#btn-comp-new-goal')?.addEventListener('click', () => {
      state.showGoalForm = !state.showGoalForm;
      ctx.rerender();
    });
    container.querySelector('#btn-comp-goal-cancel')?.addEventListener('click', () => {
      state.showGoalForm = false;
      ctx.rerender();
    });
    container.querySelector('#comp-goal-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = container.querySelector('#cg-title')?.value || '';
      const category = container.querySelector('#cg-cat')?.value || 'study';
      const deadline = container.querySelector('#cg-deadline')?.value || '';
      const target = Number(container.querySelector('#cg-target')?.value) || 1;
      const unit = container.querySelector('#cg-unit')?.value || 'steps';
      if (!title.trim()) return;
      addGoal({ title, category, target, unit, deadline });
      state.showGoalForm = false;
      ctx.rerender();
      ctx.showToast('🎯 Goal saved!');
    });

    container.querySelectorAll('[data-goal-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateGoalProgress(btn.dataset.goalStep, Number(btn.dataset.delta) || 1, false);
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-goal-done]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateGoalProgress(btn.dataset.goalDone, 0, true);
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-goal-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.confirmDelId = btn.dataset.goalDel;
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-goal-del-confirm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteGoal(btn.dataset.goalDelConfirm);
        state.confirmDelId = null;
        ctx.rerender();
        ctx.showToast('Goal deleted.');
      });
    });

    // Memory bindings (partial-DOM live search preserves focus & unsaved add-form input)
    container.querySelector('#comp-mem-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const txt = container.querySelector('#cm-text')?.value || '';
      const cat = container.querySelector('#cm-cat')?.value || 'personal';
      if (!txt.trim()) return;
      addMemory(txt, cat, false);
      if (window.JonathanBrainBridge?.refreshSemanticIndex) {
        window.JonathanBrainBridge.refreshSemanticIndex(ctx);
      }
      ctx.rerender();
      ctx.showToast('🧠 Saved to local memory!');
    });

    const memListWrap = container.querySelector('#comp-mem-list-wrap');
    bindMemoryListEvents(memListWrap, ctx);

    const memSearchEl = container.querySelector('#cm-search');
    if (memSearchEl && memListWrap) {
      memSearchEl.addEventListener('input', () => {
        state.memSearch = memSearchEl.value;
        state.confirmMemDelId = null;
        memListWrap.innerHTML = renderMemoryListInner(ctx);
        bindMemoryListEvents(memListWrap, ctx);
      });
    }

    // Vault bindings
    const resetVaultDraft = () => {
      state.vaultDraft = {
        title: '',
        category: 'study',
        tags: '',
        content: '',
        existingFiles: [],
        pendingFiles: [],
        removedFileIds: []
      };
    };

    const syncVaultDraft = () => {
      const t = container.querySelector('#cv-title');
      const c = container.querySelector('#cv-cat');
      const g = container.querySelector('#cv-tags');
      const b = container.querySelector('#cv-content');
      if (t) state.vaultDraft.title = t.value;
      if (c) state.vaultDraft.category = c.value;
      if (g) state.vaultDraft.tags = g.value;
      if (b) state.vaultDraft.content = b.value;
    };

    const attachPickedFilesToDraft = async (fileList) => {
      const filesArr = Array.from(fileList || []);
      if (!filesArr.length) return;
      if (!Array.isArray(state.vaultDraft.pendingFiles)) state.vaultDraft.pendingFiles = [];
      let importedTextFile = '';
      for (const f of filesArr) {
        state.vaultDraft.pendingFiles.push(f);
        if (!state.vaultDraft.title.trim() && f.name) {
          state.vaultDraft.title = titleFromFilename(f.name);
        }
        if (!state.vaultDraft.content.trim() && isTextLikeFile(f.name, f.type) && f.size <= 160000) {
          try {
            const txt = await f.text();
            if (txt && txt.trim()) {
              state.vaultDraft.content = txt.trim().slice(0, 12000);
              importedTextFile = f.name;
            }
          } catch (_) {}
        }
      }
      ctx.rerender();
      if (importedTextFile) {
        ctx.showToast(`📝 Attached & imported text from ${importedTextFile}`);
      } else {
        ctx.showToast(`📎 Attached ${filesArr.length} file${filesArr.length > 1 ? 's' : ''} — tap Save to store offline!`);
      }
    };

    container.querySelector('#btn-cv-new')?.addEventListener('click', () => {
      state.editingVaultId = null;
      resetVaultDraft();
      state.showVaultForm = !state.showVaultForm;
      ctx.rerender();
    });

    const quickUpBtn = container.querySelector('#btn-cv-quick-upload');
    const quickUpInp = container.querySelector('#inp-cv-quick-files');
    if (quickUpBtn && quickUpInp) {
      quickUpBtn.addEventListener('click', () => quickUpInp.click());
      quickUpInp.addEventListener('change', async () => {
        if (!quickUpInp.files?.length) return;
        state.editingVaultId = null;
        resetVaultDraft();
        state.showVaultForm = true;
        await attachPickedFilesToDraft(quickUpInp.files);
        quickUpInp.value = '';
      });
    }

    container.querySelector('#btn-cv-cancel')?.addEventListener('click', () => {
      state.showVaultForm = false;
      state.editingVaultId = null;
      resetVaultDraft();
      ctx.rerender();
    });

    const pickFilesBtn = container.querySelector('#btn-cv-pick-files');
    const pickFilesInp = container.querySelector('#inp-cv-files');
    if (pickFilesBtn && pickFilesInp) {
      pickFilesBtn.addEventListener('click', () => {
        syncVaultDraft();
        pickFilesInp.click();
      });
      pickFilesInp.addEventListener('change', async () => {
        syncVaultDraft();
        await attachPickedFilesToDraft(pickFilesInp.files);
        pickFilesInp.value = '';
      });
    }

    container.querySelectorAll('[data-cv-rm-existing]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncVaultDraft();
        const idx = Number(btn.dataset.cvRmExisting);
        const ex = Array.isArray(state.vaultDraft.existingFiles) ? state.vaultDraft.existingFiles : [];
        const removed = ex.splice(idx, 1)[0];
        if (removed?.id) {
          if (!Array.isArray(state.vaultDraft.removedFileIds)) state.vaultDraft.removedFileIds = [];
          state.vaultDraft.removedFileIds.push(removed.id);
        }
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-cv-rm-pending]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncVaultDraft();
        const idx = Number(btn.dataset.cvRmPending);
        if (Array.isArray(state.vaultDraft.pendingFiles)) {
          state.vaultDraft.pendingFiles.splice(idx, 1);
        }
        ctx.rerender();
      });
    });

    container.querySelector('#btn-cv-dictate')?.addEventListener('click', async (ev) => {
      syncVaultDraft();
      const btn = ev.currentTarget;
      if (!window.JonathanModules?.voice?.listenOnce) {
        ctx.showToast('Voice module not ready.');
        return;
      }
      btn.disabled = true;
      btn.textContent = '⏳ Listening...';
      const res = await window.JonathanModules.voice.listenOnce();
      btn.disabled = false;
      btn.textContent = '🎙️ Dictate';
      if (res?.ok && res.text) {
        state.vaultDraft.content = state.vaultDraft.content
          ? `${state.vaultDraft.content.trim()} ${res.text}`
          : res.text;
        ctx.rerender();
      } else if (res?.error) {
        ctx.showToast(res.error);
      }
    });

    container.querySelector('#comp-vault-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncVaultDraft();
      const existingFiles = Array.isArray(state.vaultDraft.existingFiles) ? [...state.vaultDraft.existingFiles] : [];
      const pendingFiles = Array.isArray(state.vaultDraft.pendingFiles) ? [...state.vaultDraft.pendingFiles] : [];
      const removedIds = Array.isArray(state.vaultDraft.removedFileIds) ? [...state.vaultDraft.removedFileIds] : [];

      if (!state.vaultDraft.title.trim() && !state.vaultDraft.content.trim() && existingFiles.length === 0 && pendingFiles.length === 0) {
        ctx.showToast('Add a title, note content, or attach a file.');
        return;
      }

      const savedNewMeta = [];
      for (const f of pendingFiles) {
        try {
          const meta = await saveVaultFileBlob(f);
          savedNewMeta.push(meta);
        } catch (_) {
          ctx.showToast(`Could not store ${f.name} in local storage.`);
        }
      }
      for (const rmId of removedIds) {
        await deleteVaultFileBlob(rmId);
      }

      saveVaultNote({
        id: state.editingVaultId,
        title: state.vaultDraft.title,
        category: state.vaultDraft.category,
        tags: state.vaultDraft.tags,
        content: state.vaultDraft.content,
        files: [...existingFiles, ...savedNewMeta]
      });

      state.showVaultForm = false;
      state.editingVaultId = null;
      resetVaultDraft();
      if (window.JonathanBrainBridge?.refreshSemanticIndex) {
        window.JonathanBrainBridge.refreshSemanticIndex(ctx);
      }
      ctx.rerender();
      ctx.showToast('📚 Saved to Knowledge Vault!');
    });

    const vaultListWrap = container.querySelector('#comp-vault-list-wrap');
    bindVaultListEvents(vaultListWrap, ctx);

    const vSearchEl = container.querySelector('#cv-search');
    if (vSearchEl && vaultListWrap) {
      vSearchEl.addEventListener('input', () => {
        state.vaultSearch = vSearchEl.value;
        state.confirmVaultDelId = null;
        vaultListWrap.innerHTML = renderVaultListInner(ctx);
        bindVaultListEvents(vaultListWrap, ctx);
      });
    }

    container.querySelector('#cv-filter')?.addEventListener('change', (e) => {
      state.vaultFilter = e.target.value || 'all';
      state.confirmVaultDelId = null;
      if (vaultListWrap) {
        vaultListWrap.innerHTML = renderVaultListInner(ctx);
        bindVaultListEvents(vaultListWrap, ctx);
      }
    });
  }

  /* ============================================================
     5. PUBLIC MODULE INTERFACE
     ============================================================ */
  window.JonathanModules.companion = {
    async load(ctx) {
      injectStyles();
      state.memories = readJsonLS(MEMORIES_KEY, []);
      state.goals = readJsonLS(GOALS_KEY, []);
      state.vault = readJsonLS(VAULT_KEY, []);
      try {
        if (ctx?.db) {
          state.diaryEntries = (await ctx.db.getAll(ctx.STORES.DIARY_ENTRIES)) || [];
          state.timerSessions = (await ctx.db.getAll(ctx.STORES.TIMER_SESSIONS)) || [];
        }
      } catch (_) {}
      try {
        if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
      } catch (_) {}
    },
    openSubTab(tab) {
      if (['summary', 'goals', 'memory', 'vault'].includes(tab)) {
        persistSubTab(tab);
      }
    },
    listMemories,
    addMemory,
    deleteMemory,
    searchMemories,
    listGoals,
    addGoal,
    updateGoalProgress,
    deleteGoal,
    listVault,
    saveVaultNote,
    deleteVaultNote,
    searchVault,
    computeSummary,
    buildSpokenSummaryText,
    renderHub,
    bindHub
  };
})();
