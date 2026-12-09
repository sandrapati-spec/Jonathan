/* ============================================================
   JONATHAN — v3.5 PERSISTENT BACKGROUND AUDIO ENGINE, LOCAL MEDIA LIBRARY,
   SLOT ATTACHMENTS & FULL-SCREEN FOCUS MODE
   v3.5 Fixes:
   - Persistent background ticker + live top banner for Countdown & Pomodoro
     even after exiting Focus Mode (#44)
   - Re-entrancy lock + synchronous state transition on Pomodoro/Countdown
     completion to prevent duplicate saved sessions (#45)
   - Reuses a single shared AudioContext for focus chimes (no leak) (#46)
   - Eliminates history.back()/popstate race condition when reopening Focus Mode (#47)
   - Cleans up cached native ringtone file on Android when deleting a song
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const ACTIVE_TIMER_KEY = 'jonathan_active_timer_v1';

  const MEDIA_STYLES = `
    /* Reserve bottom space when persistent mini-player dock is open */
    body.has-audio-dock .main-content {
      padding-bottom: calc(var(--nav-height) + 110px + env(safe-area-inset-bottom)) !important;
    }

    body.has-audio-dock .toast {
      bottom: calc(var(--nav-height) + 96px + env(safe-area-inset-bottom));
    }

    /* Persistent Audio Mini-Player Dock (mounted on body, outside #app) */
    .audio-dock {
      position: fixed;
      left: 0;
      right: 0;
      bottom: calc(var(--nav-height) + env(safe-area-inset-bottom));
      z-index: 40;
      background: linear-gradient(135deg, #0f172a, #1e3a8a);
      color: #ffffff;
      border-top: 1px solid rgba(255, 255, 255, 0.14);
      padding: 8px 14px 10px;
      box-shadow: 0 -4px 18px rgba(15, 23, 42, 0.22);
      display: none;
    }

    .audio-dock.visible {
      display: block;
    }

    .audio-dock-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .audio-dock-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      flex: 1;
    }

    .audio-dock-icon {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.14);
      display: grid;
      place-items: center;
      font-size: 0.95rem;
      flex-shrink: 0;
    }

    .audio-dock-title {
      font-size: 0.85rem;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .audio-dock-sub {
      font-size: 0.72rem;
      color: rgba(255, 255, 255, 0.78);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }

    .audio-dock-controls {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .audio-ctrl-btn {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      color: #ffffff;
      background: rgba(255, 255, 255, 0.12);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.92rem;
      font-weight: 700;
    }

    .audio-ctrl-btn.primary {
      background: #3b82f6;
      width: 38px;
      height: 38px;
    }

    .audio-ctrl-btn.active-loop {
      background: rgba(250, 204, 21, 0.25);
      color: #fde047;
    }

    .audio-seek-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 6px;
    }

    .audio-seek-slider {
      flex: 1;
      accent-color: #60a5fa;
      height: 4px;
      cursor: pointer;
    }

    @media (min-width: 768px) {
      .audio-dock {
        left: auto;
        right: 20px;
        bottom: 20px;
        width: 360px;
        border-radius: 14px;
        border: 1px solid rgba(255, 255, 255, 0.16);
      }

      body.has-audio-dock .main-content {
        padding-bottom: 112px !important;
      }

      body.has-audio-dock .toast {
        bottom: 112px;
      }
    }

    /* Active Focus Countdown / Pomodoro Background Banner */
    .focus-cd-banner {
      background: linear-gradient(135deg, #172554, #1d4ed8);
      color: #ffffff;
      padding: 9px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 0.84rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.14);
    }

    .focus-cd-banner.is-break {
      background: linear-gradient(135deg, #0c4a6e, #0284c7);
    }

    .focus-cd-banner-info {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      cursor: pointer;
    }

    /* Media Library & Cards */
    .media-filter-bar {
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

    .media-filter-btn {
      padding: 8px 4px;
      border-radius: 9px;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--text-muted);
      text-align: center;
    }

    .media-filter-btn.active {
      background: var(--primary);
      color: #ffffff;
    }

    .media-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
    }

    .media-grid {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .media-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 14px;
      box-shadow: var(--shadow);
    }

    .media-card-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 8px;
    }

    .media-title {
      font-size: 0.96rem;
      font-weight: 700;
      color: var(--text);
      word-break: break-word;
    }

    .media-meta {
      font-size: 0.76rem;
      color: var(--text-muted);
      margin-top: 2px;
    }

    .media-type-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 999px;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .media-type-photo { background: #e0f2fe; color: #0369a1; }
    .media-type-video { background: #ede9fe; color: #5b21b6; }
    .media-type-song  { background: #dcfce7; color: #15803d; }

    .media-notes {
      font-size: 0.86rem;
      color: var(--text);
      background: var(--surface-soft);
      border-radius: 9px;
      padding: 9px 11px;
      margin-bottom: 10px;
      white-space: pre-wrap;
    }

    .media-preview-img {
      width: 100%;
      max-height: 280px;
      object-fit: contain;
      background: #0f172a;
      border-radius: 10px;
      display: block;
      margin-bottom: 10px;
    }

    .media-preview-video {
      width: 100%;
      max-height: 280px;
      background: #0f172a;
      border-radius: 10px;
      display: block;
      margin-bottom: 10px;
    }

    /* Persistent Song Row inside Cards */
    .song-play-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--accent-soft);
      border: 1px solid #bfdbfe;
      margin-bottom: 10px;
    }

    .song-play-row.is-active {
      background: #dcfce7;
      border-color: #86efac;
    }

    .song-play-status {
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--primary);
    }

    .song-play-row.is-active .song-play-status {
      color: var(--success);
    }

    .media-card-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }

    .media-dropzone {
      border: 2px dashed #93c5fd;
      border-radius: 12px;
      background: var(--accent-soft);
      padding: 16px;
      text-align: center;
      margin-bottom: 14px;
    }

    .media-pick-label {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      margin-top: 10px;
      padding: 9px 16px;
      border-radius: 10px;
      background: var(--accent);
      color: #ffffff;
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;
    }

    .media-file-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    }

    .media-storage-note {
      font-size: 0.78rem;
      color: var(--text-muted);
      margin-top: 8px;
    }

    .attach-picker-box {
      margin-top: 12px;
      padding: 12px;
      border-radius: 10px;
      border: 1px dashed var(--border);
      background: var(--surface-soft);
    }

    .attach-option-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--surface);
      border: 1px solid var(--border);
      margin-top: 8px;
    }

    .attach-list-item {
      margin-top: 12px;
      padding: 12px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-soft);
    }

    /* ============================================================
       FULL-SCREEN FOCUS MODE OVERLAY
       ============================================================ */
    .focus-overlay {
      position: fixed;
      inset: 0;
      z-index: 1000;
      background: linear-gradient(160deg, #0b1224 0%, #172554 55%, #0f172a 100%);
      color: #f8fafc;
      display: none;
      flex-direction: column;
      overflow: hidden;
    }

    .focus-overlay.open {
      display: flex;
    }

    .focus-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: calc(12px + env(safe-area-inset-top)) 16px 12px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(15, 23, 42, 0.55);
      flex-shrink: 0;
    }

    .focus-slot-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: #ffffff;
      line-height: 1.2;
    }

    .focus-slot-sub {
      font-size: 0.76rem;
      color: #93c5fd;
    }

    .focus-top-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .focus-icon-btn {
      padding: 7px 11px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
      font-size: 0.82rem;
      font-weight: 600;
    }

    .focus-body {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      max-width: 780px;
      width: 100%;
      margin: 0 auto;
    }

    /* Focus Timer Card */
    .focus-timer-card {
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 16px;
      padding: 16px;
      text-align: center;
    }

    .focus-timer-card.solo-hero {
      padding: 32px 18px;
    }

    .focus-clock {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 2.6rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: #ffffff;
      line-height: 1.15;
    }

    .focus-timer-card.solo-hero .focus-clock {
      font-size: 3.3rem;
    }

    .focus-clock.running {
      color: #4ade80;
    }

    .focus-clock.is-break {
      color: #38bdf8;
    }

    .focus-mode-tabs {
      display: inline-flex;
      background: rgba(15, 23, 42, 0.55);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 999px;
      padding: 3px;
      margin-bottom: 10px;
      gap: 2px;
    }

    .focus-mode-tab {
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 700;
      color: #cbd5e1;
    }

    .focus-mode-tab.active {
      background: #2563eb;
      color: #ffffff;
    }

    .focus-preset-row {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
    }

    .focus-preset-pill {
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      color: #e2e8f0;
      font-size: 0.74rem;
      font-weight: 600;
    }

    .focus-preset-pill.active {
      background: #facc15;
      color: #172554;
    }

    .focus-clock-sub {
      font-size: 0.8rem;
      color: #cbd5e1;
      margin-top: 4px;
    }

    .focus-timer-btns {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 14px;
    }

    .focus-btn-start {
      background: #2563eb;
      color: #ffffff;
      padding: 10px 22px;
      border-radius: 999px;
      font-size: 0.9rem;
      font-weight: 700;
    }

    .focus-btn-stop {
      background: #ef4444;
      color: #ffffff;
      padding: 10px 22px;
      border-radius: 999px;
      font-size: 0.9rem;
      font-weight: 700;
    }

    .focus-btn-ghost {
      background: rgba(255, 255, 255, 0.12);
      color: #e2e8f0;
      padding: 10px 16px;
      border-radius: 999px;
      font-size: 0.85rem;
      font-weight: 600;
    }

    /* Focus Visual Stage (Photos / Videos) */
    .focus-stage-card {
      background: rgba(15, 23, 42, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 16px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .focus-stage-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .focus-media-frame {
      width: 100%;
      background: #020617;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 220px;
      max-height: 44vh;
    }

    .focus-media-frame img,
    .focus-media-frame video {
      width: 100%;
      max-height: 44vh;
      object-fit: contain;
      display: block;
    }

    .focus-media-caption {
      font-size: 0.86rem;
      color: #e2e8f0;
      background: rgba(255, 255, 255, 0.06);
      padding: 9px 12px;
      border-radius: 10px;
      white-space: pre-wrap;
    }

    .focus-visual-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .focus-notes-card {
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 14px;
      padding: 12px 14px;
    }

    .focus-notes-label {
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #93c5fd;
      margin-bottom: 5px;
    }

    .focus-notes-text {
      font-size: 0.9rem;
      color: #f1f5f9;
      white-space: pre-wrap;
      line-height: 1.5;
    }

    /* Focus Bottom Music Deck */
    .focus-music-dock {
      flex-shrink: 0;
      background: rgba(15, 23, 42, 0.92);
      border-top: 1px solid rgba(255, 255, 255, 0.14);
      padding: 10px 16px calc(12px + env(safe-area-inset-bottom));
    }

    .focus-music-inner {
      max-width: 780px;
      margin: 0 auto;
    }

    .focus-track-pills {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding-bottom: 8px;
    }

    .focus-track-pill {
      padding: 5px 11px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      color: #cbd5e1;
      font-size: 0.76rem;
      font-weight: 600;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .focus-track-pill.active {
      background: #2563eb;
      color: #ffffff;
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-media-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-media-styles';
    style.textContent = MEDIA_STYLES;
    document.head.appendChild(style);
  }

  /* ============================================================
     1. OBJECT URL CACHE & FORMATTING HELPERS
     ============================================================ */
  const urlCache = new Map();

  function getMediaUrl(item) {
    if (!item || !item.blob) return '';
    if (urlCache.has(item.id)) return urlCache.get(item.id);
    try {
      const url = URL.createObjectURL(item.blob);
      urlCache.set(item.id, url);
      return url;
    } catch (_) {
      return '';
    }
  }

  function revokeMediaUrl(id) {
    if (urlCache.has(id)) {
      try { URL.revokeObjectURL(urlCache.get(id)); } catch (_) {}
      urlCache.delete(id);
    }
  }

  function formatBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatMmSs(seconds) {
    const s = Math.max(0, Math.floor(Number(seconds) || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }

  function formatHhMmSs(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds || 0));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
  }

  function toLocalDateStr(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function detectMediaType(file) {
    const mime = (file?.type || '').toLowerCase();
    const name = (file?.name || '').toLowerCase();
    if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|bmp|heic|avif)$/.test(name)) return 'photo';
    if (mime.startsWith('video/') || /\.(mp4|webm|mov|mkv|3gp|m4v)$/.test(name)) return 'video';
    if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|opus|amr|3ga|wma)$/.test(name)) return 'song';
    return 'photo';
  }

  function stripExtension(filename = '') {
    return filename.replace(/\.[^/.]+$/, '').trim();
  }

  function typeMeta(type) {
    if (type === 'video') return { icon: '🎬', label: 'Video', cls: 'media-type-video' };
    if (type === 'song') return { icon: '🎵', label: 'Song', cls: 'media-type-song' };
    return { icon: '🖼️', label: 'Photo', cls: 'media-type-photo' };
  }

  function notifyUser(msg) {
    if (latestCtx && typeof latestCtx.showToast === 'function') {
      latestCtx.showToast(msg);
    }
  }

  /* ============================================================
     2. PERSISTENT GLOBAL AUDIO ENGINE (NEVER STOPS ON TAB CHANGE)
     ============================================================ */
  const audioEl = new Audio();
  audioEl.preload = 'metadata';

  let latestCtx = null;

  const audioState = {
    queue: [],
    currentIndex: -1,
    currentItem: null,
    isPlaying: false,
    loopMode: 'all', // 'all' | 'one' | 'off'
    dockEl: null,
    seeking: false
  };

  function updateMediaSessionMetadata(item) {
    if (!('mediaSession' in navigator) || !item) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: item.title || 'Song',
        artist: 'Jonathan Companion',
        album: 'Local Library'
      });
      navigator.mediaSession.setActionHandler('play', () => JonathanAudio.togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => JonathanAudio.togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => JonathanAudio.prev());
      navigator.mediaSession.setActionHandler('nexttrack', () => JonathanAudio.next());
    } catch (_) {}
  }

  function bindSeekSlider(slider) {
    if (!slider) return;
    const stopSeeking = () => {
      audioState.seeking = false;
    };
    slider.addEventListener('pointerdown', () => { audioState.seeking = true; });
    slider.addEventListener('touchstart', () => { audioState.seeking = true; }, { passive: true });
    slider.addEventListener('input', () => {
      audioState.seeking = true;
      if (audioEl.duration && isFinite(audioEl.duration)) {
        audioEl.currentTime = (Number(slider.value) / 100) * audioEl.duration;
      }
    });
    slider.addEventListener('change', stopSeeking);
    slider.addEventListener('pointerup', stopSeeking);
    slider.addEventListener('touchend', stopSeeking, { passive: true });
    slider.addEventListener('pointercancel', stopSeeking);
  }

  function ensureAudioDock() {
    injectStyles();
    if (audioState.dockEl && document.body.contains(audioState.dockEl)) {
      return audioState.dockEl;
    }
    const dock = document.createElement('div');
    dock.id = 'jonathan-audio-dock';
    dock.className = 'audio-dock';
    dock.innerHTML = `
      <div class="audio-dock-top">
        <div class="audio-dock-meta">
          <div class="audio-dock-icon">🎵</div>
          <div style="min-width:0;">
            <div class="audio-dock-title" data-dock-title>Not playing</div>
            <div class="audio-dock-sub" data-dock-time>0:00 / 0:00</div>
          </div>
        </div>
        <div class="audio-dock-controls">
          <button type="button" class="audio-ctrl-btn" data-dock-prev title="Previous" aria-label="Previous song">⏮</button>
          <button type="button" class="audio-ctrl-btn primary" data-dock-toggle title="Play/Pause" aria-label="Play or pause">▶</button>
          <button type="button" class="audio-ctrl-btn" data-dock-next title="Next" aria-label="Next song">⏭</button>
          <button type="button" class="audio-ctrl-btn" data-dock-loop title="Loop mode" aria-label="Toggle loop">🔁</button>
          <button type="button" class="audio-ctrl-btn" data-dock-close title="Stop & close" aria-label="Close player">✕</button>
        </div>
      </div>
      <div class="audio-seek-row">
        <input type="range" class="audio-seek-slider" data-dock-seek min="0" max="100" value="0" step="0.5" aria-label="Seek audio" />
      </div>
    `;
    document.body.appendChild(dock);

    dock.querySelector('[data-dock-prev]').addEventListener('click', () => JonathanAudio.prev());
    dock.querySelector('[data-dock-toggle]').addEventListener('click', () => JonathanAudio.togglePlay());
    dock.querySelector('[data-dock-next]').addEventListener('click', () => JonathanAudio.next());
    dock.querySelector('[data-dock-loop]').addEventListener('click', () => JonathanAudio.cycleLoop());
    dock.querySelector('[data-dock-close]').addEventListener('click', () => JonathanAudio.stopAndHide());
    bindSeekSlider(dock.querySelector('[data-dock-seek]'));

    audioState.dockEl = dock;
    return dock;
  }

  function syncAudioTimeOnly() {
    const item = audioState.currentItem;
    if (!item) return;
    const cur = audioEl.currentTime || 0;
    const dur = isFinite(audioEl.duration) ? audioEl.duration : 0;
    const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
    const timeText = `${formatMmSs(cur)} / ${formatMmSs(dur)}`;

    if (audioState.dockEl) {
      const tEl = audioState.dockEl.querySelector('[data-dock-time]');
      const sEl = audioState.dockEl.querySelector('[data-dock-seek]');
      if (tEl) tEl.textContent = timeText;
      if (sEl && !audioState.seeking) sEl.value = String(pct);
    }

    if (focusState.isOpen && focusState.overlayEl) {
      const fTime = focusState.overlayEl.querySelector('[data-focus-audio-time]');
      const fSeek = focusState.overlayEl.querySelector('[data-focus-audio-seek]');
      if (fTime) fTime.textContent = timeText;
      if (fSeek && !audioState.seeking) fSeek.value = String(pct);
    }
  }

  function syncAllAudioUIs() {
    const dock = ensureAudioDock();
    const item = audioState.currentItem;
    const isFocusOpen = focusState.isOpen;

    const showDock = Boolean(item) && !isFocusOpen;
    dock.classList.toggle('visible', showDock);
    document.body.classList.toggle('has-audio-dock', showDock);

    const playIcon = audioState.isPlaying ? '⏸' : '▶';
    const loopIcon = audioState.loopMode === 'one' ? '🔂' : '🔁';
    const loopActive = audioState.loopMode !== 'off';

    if (item) {
      dock.querySelector('[data-dock-title]').textContent = item.title || 'Song';
      dock.querySelector('[data-dock-toggle]').textContent = playIcon;
      const loopBtn = dock.querySelector('[data-dock-loop]');
      loopBtn.textContent = loopIcon;
      loopBtn.classList.toggle('active-loop', loopActive);
    }

    document.querySelectorAll('[data-song-row-id]').forEach((row) => {
      const id = row.dataset.songRowId;
      const isThis = Boolean(item && item.id === id);
      row.classList.toggle('is-active', isThis);
      const statusEl = row.querySelector('[data-song-status]');
      const btnEl = row.querySelector('[data-play-song]');
      if (statusEl) {
        statusEl.textContent = isThis
          ? (audioState.isPlaying ? 'Playing in background • keeps playing across tabs' : 'Paused in player')
          : 'Tap Play (keeps playing if you switch tabs)';
      }
      if (btnEl) {
        btnEl.textContent = isThis && audioState.isPlaying ? '⏸ Pause' : '▶ Play';
      }
    });

    if (isFocusOpen && focusState.overlayEl) {
      const fTitle = focusState.overlayEl.querySelector('[data-focus-audio-title]');
      const fToggle = focusState.overlayEl.querySelector('[data-focus-audio-toggle]');
      const fLoop = focusState.overlayEl.querySelector('[data-focus-audio-loop]');
      if (fTitle) fTitle.textContent = item ? item.title : 'Tap a song above to play';
      if (fToggle) fToggle.textContent = playIcon;
      if (fLoop) {
        fLoop.textContent = loopIcon;
        fLoop.classList.toggle('active-loop', loopActive);
      }

      focusState.overlayEl.querySelectorAll('[data-focus-pick-song]').forEach((pill) => {
        pill.classList.toggle('active', Boolean(item && pill.dataset.focusPickSong === item.id));
      });
    }

    syncAudioTimeOnly();
  }

  audioEl.addEventListener('play', () => {
    audioState.isPlaying = true;
    syncAllAudioUIs();
  });

  audioEl.addEventListener('pause', () => {
    audioState.isPlaying = false;
    syncAllAudioUIs();
  });

  audioEl.addEventListener('timeupdate', syncAudioTimeOnly);
  audioEl.addEventListener('loadedmetadata', syncAudioTimeOnly);

  audioEl.addEventListener('error', () => {
    audioState.isPlaying = false;
    syncAllAudioUIs();
    notifyUser('Could not play this audio file. Try re-adding it in Media.');
  });

  audioEl.addEventListener('ended', () => {
    if (audioState.loopMode === 'one') {
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {});
      return;
    }
    if (audioState.queue.length > 1) {
      const nextIdx = audioState.currentIndex + 1;
      if (nextIdx < audioState.queue.length) {
        JonathanAudio.playIndex(nextIdx);
        return;
      }
      if (audioState.loopMode === 'all') {
        JonathanAudio.playIndex(0);
        return;
      }
    } else if (audioState.loopMode === 'all' && audioState.currentItem) {
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {});
      return;
    }
    audioState.isPlaying = false;
    syncAllAudioUIs();
  });

  function startAudioPlayback() {
    const p = audioEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        audioState.isPlaying = false;
        syncAllAudioUIs();
        notifyUser('Tap Play again to start audio.');
      });
    }
  }

  const JonathanAudio = {
    getCurrentItem() {
      return audioState.currentItem;
    },

    isPlayingId(id) {
      return Boolean(audioState.currentItem && audioState.currentItem.id === id && audioState.isPlaying);
    },

    playSong(item, queueList) {
      if (!item) return;
      const songsQueue =
        Array.isArray(queueList) && queueList.length > 0
          ? queueList.filter((m) => m.type === 'song')
          : [item];

      if (audioState.currentItem && audioState.currentItem.id === item.id) {
        this.togglePlay();
        return;
      }

      const url = getMediaUrl(item);
      if (!url) {
        notifyUser('Song file data is missing. Try re-adding it.');
        return;
      }

      audioState.queue = songsQueue;
      audioState.currentIndex = Math.max(0, songsQueue.findIndex((s) => s.id === item.id));
      audioState.currentItem = item;

      audioEl.src = url;
      startAudioPlayback();
      updateMediaSessionMetadata(item);
      syncAllAudioUIs();
    },

    playIndex(index) {
      if (!audioState.queue.length) return;
      const safeIdx = ((index % audioState.queue.length) + audioState.queue.length) % audioState.queue.length;
      const item = audioState.queue[safeIdx];
      const url = getMediaUrl(item);
      if (!url) return;

      audioState.currentIndex = safeIdx;
      audioState.currentItem = item;
      audioEl.src = url;
      startAudioPlayback();
      updateMediaSessionMetadata(item);
      syncAllAudioUIs();
    },

    togglePlay() {
      if (!audioState.currentItem) return;
      if (audioEl.paused) {
        startAudioPlayback();
      } else {
        audioEl.pause();
      }
      syncAllAudioUIs();
    },

    next() {
      if (!audioState.queue.length) return;
      this.playIndex(audioState.currentIndex + 1);
    },

    prev() {
      if (!audioState.queue.length) return;
      if (audioEl.currentTime > 3) {
        audioEl.currentTime = 0;
        return;
      }
      this.playIndex(audioState.currentIndex - 1);
    },

    cycleLoop() {
      if (audioState.loopMode === 'all') audioState.loopMode = 'one';
      else if (audioState.loopMode === 'one') audioState.loopMode = 'off';
      else audioState.loopMode = 'all';
      syncAllAudioUIs();
    },

    stopAndHide() {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audioEl.load();
      audioState.currentItem = null;
      audioState.currentIndex = -1;
      audioState.isPlaying = false;
      syncAllAudioUIs();
    },

    stopIfPlaying(id) {
      if (audioState.currentItem && audioState.currentItem.id === id) {
        this.stopAndHide();
      }
    }
  };

  window.JonathanAudio = JonathanAudio;

  /* ============================================================
     3. FULL-SCREEN FOCUS MODE (TIMER + VISUAL MEDIA + MUSIC)
     ============================================================ */
  const FOCUS_CD_KEY = 'jonathan_focus_countdown_v1';

  let sharedFocusAudioCtx = null;
  let focusCdHandling = false;
  let focusCdBgTicker = null;
  let ignoreNextPopstateCount = 0;

  const focusState = {
    isOpen: false,
    slotId: null,
    ctx: null,
    overlayEl: null,
    visualIndex: 0,
    videoLoop: true,
    confirmDiscard: false,
    showLibrarySongs: false,
    pushedHistory: false,
    wakeLock: null,
    tickHandle: null,
    timerMode: 'stopwatch', // 'stopwatch' | 'countdown' | 'pomodoro'
    countdownMinutes: 25,
    pomoPreset: '25_5', // '25_5' | '50_10'
    cdRunning: null
  };

  function readFocusCd() {
    try {
      const raw = localStorage.getItem(FOCUS_CD_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && parsed.endsAt ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function writeFocusCd(obj) {
    focusState.cdRunning = obj;
    try {
      if (!obj) localStorage.removeItem(FOCUS_CD_KEY);
      else localStorage.setItem(FOCUS_CD_KEY, JSON.stringify(obj));
    } catch (_) {}
    ensureFocusCdBackgroundTicker();
  }

  function getSlotDurationMinutes(slot) {
    if (!slot || !slot.startTime || !slot.endTime) return 25;
    const [sh, sm] = slot.startTime.split(':').map(Number);
    const [eh, em] = slot.endTime.split(':').map(Number);
    let diff = (eh * 60 + em) - (sh * 60 + sm);
    if (diff <= 0) diff += 1440;
    return diff >= 5 && diff <= 240 ? diff : 25;
  }

  function playSoftFocusChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!sharedFocusAudioCtx) sharedFocusAudioCtx = new AudioCtx();
      if (sharedFocusAudioCtx.state === 'suspended') {
        sharedFocusAudioCtx.resume().catch(() => {});
      }
      const ac = sharedFocusAudioCtx;
      const now = ac.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        g.gain.setValueAtTime(0.001, now + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.16, now + i * 0.14 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.45);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.5);
      });
    } catch (_) {}
    try { if (navigator.vibrate) navigator.vibrate([200, 120, 200]); } catch (_) {}
  }

  async function saveFocusSessionRecord(slotId, slotName, startedAtMs, endedAtMs) {
    const ctx = focusState.ctx || latestCtx;
    if (!ctx) return;
    const duration = Math.max(1, Math.round((endedAtMs - startedAtMs) / 1000));
    const startDate = new Date(startedAtMs);
    const endDate = new Date(endedAtMs);
    const record = {
      id: ctx.db.generateId('session'),
      slotId,
      slotName,
      date: toLocalDateStr(startDate),
      startTime: startDate.toISOString(),
      endTime: endDate.toISOString(),
      duration
    };
    await ctx.db.put(ctx.STORES.TIMER_SESSIONS, record);
    await ctx.refreshData();
    ctx.rerender();
  }

  async function handleFocusCdFinished(cd) {
    if (!cd || focusCdHandling) return;
    focusCdHandling = true;
    const ctx = focusState.ctx || latestCtx;
    const userName = window.JonathanModules?.voice?.getDisplayName
      ? window.JonathanModules.voice.getDisplayName()
      : 'friend';

    try {
      playSoftFocusChime();
      const finishedAt = Date.now();

      if (cd.mode === 'pomodoro') {
        if (cd.phase === 'focus') {
          // Transition state SYNCHRONOUSLY before awaiting DB save so tickers never double-fire
          const breakMins = cd.pomoPreset === '50_10' ? 10 : 5;
          writeFocusCd({
            ...cd,
            phase: 'break',
            durationSec: breakMins * 60,
            startedAt: finishedAt,
            endsAt: finishedAt + breakMins * 60 * 1000
          });
          await saveFocusSessionRecord(cd.slotId, cd.slotName, cd.startedAt, finishedAt);
          if (ctx) ctx.showToast(`Focus block #${cd.cycle} saved! ${breakMins}m break started.`);
          if (window.JonathanModules?.voice?.speakWarm) {
            window.JonathanModules.voice.speakWarm(
              `Great job, ${userName}! Focus block complete. Take a ${breakMins} minute break.`
            );
          }
        } else {
          const focusMins = cd.pomoPreset === '50_10' ? 50 : 25;
          const nextCycle = (cd.cycle || 1) + 1;
          writeFocusCd({
            ...cd,
            phase: 'focus',
            cycle: nextCycle,
            durationSec: focusMins * 60,
            startedAt: finishedAt,
            endsAt: finishedAt + focusMins * 60 * 1000
          });
          if (ctx?.rerender) ctx.rerender();
          if (ctx) ctx.showToast(`Break over! Focus block #${nextCycle} started.`);
          if (window.JonathanModules?.voice?.speakWarm) {
            window.JonathanModules.voice.speakWarm(
              `Break is over, ${userName}. Let us start the next focus block.`
            );
          }
        }
      } else {
        // Clear SYNCHRONOUSLY before awaiting DB save
        writeFocusCd(null);
        await saveFocusSessionRecord(cd.slotId, cd.slotName, cd.startedAt, finishedAt);
        if (ctx) ctx.showToast(`Countdown finished & saved (${cd.slotName})!`);
        if (window.JonathanModules?.voice?.speakWarm) {
          window.JonathanModules.voice.speakWarm(
            `Well done, ${userName}! Your focus session for ${cd.slotName} is complete.`
          );
        }
      }
      if (focusState.isOpen) updateFocusTimerCard();
    } finally {
      focusCdHandling = false;
    }
  }

  /* Persistent background ticker so Countdown & Pomodoro keep running even outside Focus Mode */
  function ensureFocusCdBackgroundTicker() {
    const cd = readFocusCd();
    if (!cd) {
      if (focusCdBgTicker) {
        clearInterval(focusCdBgTicker);
        focusCdBgTicker = null;
      }
      return;
    }
    if (focusCdBgTicker) return;
    focusCdBgTicker = setInterval(() => {
      const activeCd = readFocusCd();
      if (!activeCd) {
        clearInterval(focusCdBgTicker);
        focusCdBgTicker = null;
        return;
      }
      const remMs = activeCd.endsAt - Date.now();
      const clockText = remMs <= 0 ? '00:00:00' : formatHhMmSs(Math.ceil(remMs / 1000));
      document.querySelectorAll('[data-focus-cd-live-clock]').forEach((el) => {
        el.textContent = clockText;
      });
      if (remMs <= 0) {
        handleFocusCdFinished(activeCd);
      }
    }, 500);
  }

  function renderCountdownBanner(ctx) {
    injectStyles();
    const cd = readFocusCd();
    if (!cd) return '';
    const remSec = Math.max(0, Math.ceil((cd.endsAt - Date.now()) / 1000));
    const isBreak = cd.mode === 'pomodoro' && cd.phase === 'break';
    const label = cd.mode === 'pomodoro'
      ? (isBreak ? `☕ Break #${cd.cycle || 1} • ${cd.slotName}` : `🍅 Focus #${cd.cycle || 1} • ${cd.slotName}`)
      : `⏳ ${cd.slotName}`;

    return `
      <div class="focus-cd-banner ${isBreak ? 'is-break' : ''}">
        <div class="focus-cd-banner-info" data-cd-banner-open="${ctx.escapeHtml(cd.slotId)}" title="Tap to open Focus Mode">
          <span class="timer-pulse-dot" style="${isBreak ? 'background:#38bdf8;' : ''}"></span>
          <span class="timer-live-name">${ctx.escapeHtml(label)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          <span class="timer-live-clock" data-focus-cd-live-clock>${formatHhMmSs(remSec)}</span>
          <button type="button" class="timer-banner-focus" data-cd-banner-open="${ctx.escapeHtml(cd.slotId)}">🎯 Focus</button>
          <button type="button" class="timer-banner-stop" data-cd-banner-stop>Stop</button>
        </div>
      </div>
    `;
  }

  function bindCountdownBanner(rootEl, ctx) {
    latestCtx = ctx || latestCtx;
    rootEl.querySelectorAll('[data-cd-banner-open]').forEach((el) => {
      el.addEventListener('click', () => {
        const sid = el.dataset.cdBannerOpen;
        if (sid) openFocusMode(sid, ctx);
      });
    });
    const stopBtn = rootEl.querySelector('[data-cd-banner-stop]');
    if (stopBtn) {
      stopBtn.addEventListener('click', async () => {
        const activeCd = readFocusCd();
        writeFocusCd(null);
        if (activeCd && activeCd.phase === 'focus') {
          await saveFocusSessionRecord(activeCd.slotId, activeCd.slotName, activeCd.startedAt, Date.now());
          ctx.showToast('Focus session saved to history!');
        } else {
          ctx.rerender();
          ctx.showToast('Focus countdown stopped.');
        }
      });
    }
  }

  function readActiveTimer() {
    try {
      const raw = localStorage.getItem(ACTIVE_TIMER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.slotId && parsed.startedAt ? parsed : null;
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

  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      focusState.wakeLock = await navigator.wakeLock.request('screen');
    } catch (_) {}
  }

  function releaseWakeLock() {
    if (focusState.wakeLock) {
      try { focusState.wakeLock.release(); } catch (_) {}
      focusState.wakeLock = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (focusState.isOpen) requestWakeLock();
      const cd = readFocusCd();
      if (cd && cd.endsAt <= Date.now()) {
        handleFocusCdFinished(cd);
      }
    }
  });

  // Pressing Android's Back button closes Focus Mode cleanly without racing against programmatic history.back()
  window.addEventListener('popstate', () => {
    if (ignoreNextPopstateCount > 0) {
      ignoreNextPopstateCount -= 1;
      return;
    }
    if (focusState.isOpen) {
      focusState.pushedHistory = false;
      closeFocusMode(true);
    }
  });

  function ensureFocusOverlay() {
    injectStyles();
    if (focusState.overlayEl && document.body.contains(focusState.overlayEl)) {
      return focusState.overlayEl;
    }
    const el = document.createElement('div');
    el.id = 'jonathan-focus-overlay';
    el.className = 'focus-overlay';
    document.body.appendChild(el);
    focusState.overlayEl = el;
    return el;
  }

  function getAttachedMediaForSlot(slotId) {
    const links = state.attachments.filter((a) => a.slotId === slotId);
    return links
      .map((link) => state.items.find((m) => m.id === link.mediaId))
      .filter(Boolean);
  }

  function startFocusTick() {
    if (focusState.tickHandle) clearInterval(focusState.tickHandle);
    focusState.tickHandle = setInterval(() => {
      if (!focusState.isOpen || !focusState.overlayEl) return;
      const clockEl = focusState.overlayEl.querySelector('#focus-clock-display');
      if (!clockEl) return;

      if (focusState.timerMode === 'stopwatch') {
        const active = readActiveTimer();
        if (active && active.slotId === focusState.slotId) {
          const elapsed = Math.max(0, Math.floor((Date.now() - active.startedAt) / 1000));
          clockEl.textContent = formatHhMmSs(elapsed);
        }
      } else {
        const cd = readFocusCd();
        if (cd && cd.mode === focusState.timerMode && cd.slotId === focusState.slotId) {
          const remMs = cd.endsAt - Date.now();
          if (remMs <= 0) {
            clockEl.textContent = '00:00:00';
            handleFocusCdFinished(cd);
          } else {
            clockEl.textContent = formatHhMmSs(Math.ceil(remMs / 1000));
          }
        }
      }
    }, 400);
  }

  function pauseFocusVideos() {
    if (!focusState.overlayEl) return;
    focusState.overlayEl.querySelectorAll('video').forEach((v) => {
      try { v.pause(); } catch (_) {}
    });
  }

  function getCurrentFocusSlot() {
    const ctx = focusState.ctx || latestCtx;
    if (!ctx) return null;
    return (ctx.slots || []).find((s) => s.id === focusState.slotId) || null;
  }

  /* Updates ONLY the timer card inside Focus Mode so playing videos are never reset */
  function updateFocusTimerCard() {
    if (!focusState.isOpen || !focusState.overlayEl) return;
    const timerBox = focusState.overlayEl.querySelector('#focus-timer-container');
    const slot = getCurrentFocusSlot();
    const ctx = focusState.ctx || latestCtx;
    if (!timerBox || !slot || !ctx) return;

    const modeTabsHtml = `
      <div class="focus-mode-tabs">
        <button type="button" class="focus-mode-tab ${focusState.timerMode === 'stopwatch' ? 'active' : ''}" data-focus-tmode="stopwatch">⏱️ Stopwatch</button>
        <button type="button" class="focus-mode-tab ${focusState.timerMode === 'countdown' ? 'active' : ''}" data-focus-tmode="countdown">⏳ Countdown</button>
        <button type="button" class="focus-mode-tab ${focusState.timerMode === 'pomodoro' ? 'active' : ''}" data-focus-tmode="pomodoro">🍅 Pomodoro</button>
      </div>
    `;

    if (focusState.timerMode === 'stopwatch') {
      const activeTimer = readActiveTimer();
      const isThisRunning = Boolean(activeTimer && activeTimer.slotId === slot.id);
      const isOtherRunning = Boolean(activeTimer && activeTimer.slotId !== slot.id);
      const elapsedSec = isThisRunning
        ? Math.max(0, Math.floor((Date.now() - activeTimer.startedAt) / 1000))
        : 0;

      timerBox.innerHTML = `
        ${modeTabsHtml}
        <div id="focus-clock-display" class="focus-clock ${isThisRunning ? 'running' : ''}">
          ${formatHhMmSs(elapsedSec)}
        </div>
        <div class="focus-clock-sub">
          ${
            isThisRunning
              ? 'Session running • exiting Focus Mode keeps your timer &amp; music going'
              : isOtherRunning
              ? `Another timer is active: ${ctx.escapeHtml(activeTimer.slotName)}`
              : 'Tap Start Session to track this focus block'
          }
        </div>
        <div class="focus-timer-btns">
          ${
            isThisRunning
              ? `
                <button type="button" class="focus-btn-stop" id="focus-stop-timer">⏹ Stop &amp; Save</button>
                ${
                  focusState.confirmDiscard
                    ? '<button type="button" class="focus-btn-ghost" id="focus-confirm-discard">Tap to Discard</button>'
                    : '<button type="button" class="focus-btn-ghost" id="focus-discard-timer">Discard</button>'
                }
              `
              : isOtherRunning
              ? `<button type="button" class="focus-btn-start" id="focus-start-timer">▶ Switch Timer to This Slot</button>`
              : `<button type="button" class="focus-btn-start" id="focus-start-timer">▶ Start Session</button>`
          }
        </div>
      `;

      const startBtn = timerBox.querySelector('#focus-start-timer');
      if (startBtn) startBtn.addEventListener('click', () => focusStartTimer(slot));

      const stopBtn = timerBox.querySelector('#focus-stop-timer');
      if (stopBtn) stopBtn.addEventListener('click', () => focusStopAndSaveTimer(false));

      const discardBtn = timerBox.querySelector('#focus-discard-timer');
      if (discardBtn) {
        discardBtn.addEventListener('click', () => {
          focusState.confirmDiscard = true;
          updateFocusTimerCard();
        });
      }

      const confirmDiscardBtn = timerBox.querySelector('#focus-confirm-discard');
      if (confirmDiscardBtn) confirmDiscardBtn.addEventListener('click', focusDiscardTimer);
    } else {
      const isPomo = focusState.timerMode === 'pomodoro';
      const cd = readFocusCd();
      const isRunning = Boolean(cd && cd.mode === focusState.timerMode && cd.slotId === slot.id);
      const defaultMins = isPomo
        ? (focusState.pomoPreset === '50_10' ? 50 : 25)
        : focusState.countdownMinutes;
      const displaySec = isRunning
        ? Math.max(0, Math.ceil((cd.endsAt - Date.now()) / 1000))
        : defaultMins * 60;
      const isBreak = isRunning && cd.phase === 'break';

      const presetsHtml = !isRunning
        ? isPomo
          ? `<div class="focus-preset-row">
               <button type="button" class="focus-preset-pill ${focusState.pomoPreset === '25_5' ? 'active' : ''}" data-pomo-preset="25_5">25m / 5m</button>
               <button type="button" class="focus-preset-pill ${focusState.pomoPreset === '50_10' ? 'active' : ''}" data-pomo-preset="50_10">50m / 10m Deep Study</button>
             </div>`
          : `<div class="focus-preset-row">
               ${[10, 15, 25, 45, 60]
                 .map(
                   (m) => `<button type="button" class="focus-preset-pill ${focusState.countdownMinutes === m ? 'active' : ''}" data-cd-min="${m}">${m}m</button>`
                 )
                 .join('')}
             </div>`
        : '';

      timerBox.innerHTML = `
        ${modeTabsHtml}
        <div id="focus-clock-display" class="focus-clock ${isRunning ? (isBreak ? 'is-break' : 'running') : ''}">
          ${formatHhMmSs(displaySec)}
        </div>
        <div class="focus-clock-sub">
          ${
            isRunning
              ? isPomo
                ? isBreak
                  ? `☕ Short Break (Cycle #${cd.cycle}) • Continues in background if you exit`
                  : `🍅 Focus Block #${cd.cycle} running • Auto-saves even if you exit Focus Mode`
                : '⏳ Countdown running • Auto-chimes &amp; saves even if you exit Focus Mode'
              : isPomo
              ? 'Structured focus &amp; break cycles with gentle chime'
              : `Auto-chime &amp; save after ${defaultMins} minutes`
          }
        </div>
        ${presetsHtml}
        <div class="focus-timer-btns">
          ${
            isRunning
              ? `
                <button type="button" class="focus-btn-stop" id="focus-cd-finish">⏹ Finish &amp; Save</button>
                <button type="button" class="focus-btn-ghost" id="focus-cd-cancel">Reset</button>
              `
              : `<button type="button" class="focus-btn-start" id="focus-cd-start">▶ Start ${isPomo ? 'Pomodoro' : `${defaultMins}m Countdown`}</button>`
          }
        </div>
      `;

      timerBox.querySelectorAll('[data-cd-min]').forEach((btn) => {
        btn.addEventListener('click', () => {
          focusState.countdownMinutes = Number(btn.dataset.cdMin) || 25;
          updateFocusTimerCard();
        });
      });

      timerBox.querySelectorAll('[data-pomo-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          focusState.pomoPreset = btn.dataset.pomoPreset;
          updateFocusTimerCard();
        });
      });

      const cdStart = timerBox.querySelector('#focus-cd-start');
      if (cdStart) {
        cdStart.addEventListener('click', () => {
          const now = Date.now();
          const mins = isPomo ? (focusState.pomoPreset === '50_10' ? 50 : 25) : focusState.countdownMinutes;
          writeFocusCd({
            mode: focusState.timerMode,
            pomoPreset: focusState.pomoPreset,
            slotId: slot.id,
            slotName: slot.name,
            phase: 'focus',
            cycle: 1,
            durationSec: mins * 60,
            startedAt: now,
            endsAt: now + mins * 60 * 1000
          });
          updateFocusTimerCard();
          if (ctx?.rerender) ctx.rerender();
          ctx.showToast(isPomo ? `Pomodoro started (${mins}m focus)!` : `${mins}m countdown started!`);
        });
      }

      const cdFinish = timerBox.querySelector('#focus-cd-finish');
      if (cdFinish) {
        cdFinish.addEventListener('click', async () => {
          const activeCd = readFocusCd();
          writeFocusCd(null);
          if (activeCd && activeCd.phase === 'focus') {
            await saveFocusSessionRecord(activeCd.slotId, activeCd.slotName, activeCd.startedAt, Date.now());
            ctx.showToast('Focus session saved to history!');
          } else if (ctx?.rerender) {
            ctx.rerender();
          }
          updateFocusTimerCard();
        });
      }

      const cdCancel = timerBox.querySelector('#focus-cd-cancel');
      if (cdCancel) {
        cdCancel.addEventListener('click', () => {
          writeFocusCd(null);
          updateFocusTimerCard();
          if (ctx?.rerender) ctx.rerender();
          ctx.showToast('Timer reset.');
        });
      }
    }

    timerBox.querySelectorAll('[data-focus-tmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        focusState.timerMode = btn.dataset.focusTmode;
        updateFocusTimerCard();
      });
    });
  }

  async function focusStartTimer(slot) {
    const ctx = focusState.ctx || latestCtx;
    if (!ctx || !slot) return;
    const existing = readActiveTimer();
    if (existing && existing.slotId !== slot.id) {
      await focusStopAndSaveTimer(true);
    }
    writeActiveTimer({
      slotId: slot.id,
      slotName: slot.name,
      startedAt: Date.now()
    });
    focusState.confirmDiscard = false;
    await ctx.refreshData();
    ctx.rerender();
    updateFocusTimerCard();
    ctx.showToast(`Focus timer started for ${slot.name}`);
  }

  async function focusStopAndSaveTimer(silent = false) {
    const ctx = focusState.ctx || latestCtx;
    const active = readActiveTimer();
    if (!ctx || !active) return;

    const endedAt = Date.now();
    const duration = Math.max(1, Math.round((endedAt - active.startedAt) / 1000));
    const startDate = new Date(active.startedAt);
    const endDate = new Date(endedAt);

    const record = {
      id: ctx.db.generateId('session'),
      slotId: active.slotId,
      slotName: active.slotName,
      date: toLocalDateStr(startDate),
      startTime: startDate.toISOString(),
      endTime: endDate.toISOString(),
      duration
    };

    writeActiveTimer(null);
    focusState.confirmDiscard = false;
    await ctx.db.put(ctx.STORES.TIMER_SESSIONS, record);
    await ctx.refreshData();
    ctx.rerender();
    updateFocusTimerCard();
    if (!silent) {
      ctx.showToast(`Session saved (${formatHhMmSs(duration)})`);
    }
  }

  async function focusDiscardTimer() {
    const ctx = focusState.ctx || latestCtx;
    writeActiveTimer(null);
    focusState.confirmDiscard = false;
    if (ctx) {
      await ctx.refreshData();
      ctx.rerender();
      ctx.showToast('Timer discarded.');
    }
    updateFocusTimerCard();
  }

  function renderFocusMusicDeck(slotSongs, allLibrarySongs, ctx) {
    const musicContainer = focusState.overlayEl?.querySelector('#focus-music-container');
    if (!musicContainer) return;

    const displayedSongs =
      slotSongs.length > 0 && !focusState.showLibrarySongs ? slotSongs : allLibrarySongs;
    const curSong = audioState.currentItem;

    if (displayedSongs.length === 0 && !curSong) {
      musicContainer.innerHTML = `
        <div class="focus-music-inner" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <span style="font-size:0.8rem;color:#94a3b8;">🎵 Add songs in the Media tab to play background music here.</span>
        </div>
      `;
      return;
    }

    musicContainer.innerHTML = `
      <div class="focus-music-inner">
        ${
          displayedSongs.length > 0
            ? `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
                 <span style="font-size:0.72rem;font-weight:700;color:#93c5fd;text-transform:uppercase;letter-spacing:0.04em;">
                   ${slotSongs.length > 0 && !focusState.showLibrarySongs ? `Slot Music (${slotSongs.length})` : `All Songs (${allLibrarySongs.length})`}
                 </span>
                 ${
                   slotSongs.length > 0 && allLibrarySongs.length > slotSongs.length
                     ? `<button type="button" id="focus-toggle-song-scope" style="font-size:0.72rem;color:#fde68a;font-weight:600;">
                          ${focusState.showLibrarySongs ? 'Show Slot Songs' : 'Show All Library Songs'}
                        </button>`
                     : ''
                 }
               </div>
               <div class="focus-track-pills">
                 ${displayedSongs
                   .map(
                     (song) => `<button type="button" class="focus-track-pill ${curSong && curSong.id === song.id ? 'active' : ''}" data-focus-pick-song="${song.id}">🎵 ${ctx.escapeHtml(song.title)}</button>`
                   )
                   .join('')}
               </div>`
            : ''
        }

        <div class="audio-dock-top">
          <div class="audio-dock-meta">
            <div class="audio-dock-icon">🎵</div>
            <div style="min-width:0;">
              <div class="audio-dock-title" data-focus-audio-title>${curSong ? ctx.escapeHtml(curSong.title) : 'Tap a song above to play'}</div>
              <div class="audio-dock-sub" data-focus-audio-time>0:00 / 0:00</div>
            </div>
          </div>
          <div class="audio-dock-controls">
            <button type="button" class="audio-ctrl-btn" data-focus-audio-prev aria-label="Previous">⏮</button>
            <button type="button" class="audio-ctrl-btn primary" data-focus-audio-toggle aria-label="Play or Pause">${audioState.isPlaying ? '⏸' : '▶'}</button>
            <button type="button" class="audio-ctrl-btn" data-focus-audio-next aria-label="Next">⏭</button>
            <button type="button" class="audio-ctrl-btn ${audioState.loopMode !== 'off' ? 'active-loop' : ''}" data-focus-audio-loop aria-label="Loop">${audioState.loopMode === 'one' ? '🔂' : '🔁'}</button>
          </div>
        </div>
        <div class="audio-seek-row">
          <input type="range" class="audio-seek-slider" data-focus-audio-seek min="0" max="100" value="0" step="0.5" aria-label="Seek audio" />
        </div>
      </div>
    `;

    const scopeBtn = musicContainer.querySelector('#focus-toggle-song-scope');
    if (scopeBtn) {
      scopeBtn.addEventListener('click', () => {
        focusState.showLibrarySongs = !focusState.showLibrarySongs;
        renderFocusMusicDeck(slotSongs, allLibrarySongs, ctx);
      });
    }

    musicContainer.querySelectorAll('[data-focus-pick-song]').forEach((pill) => {
      pill.addEventListener('click', () => {
        const song = displayedSongs.find((s) => s.id === pill.dataset.focusPickSong);
        if (song) JonathanAudio.playSong(song, displayedSongs);
      });
    });

    const fPrev = musicContainer.querySelector('[data-focus-audio-prev]');
    const fToggle = musicContainer.querySelector('[data-focus-audio-toggle]');
    const fNext = musicContainer.querySelector('[data-focus-audio-next]');
    const fLoop = musicContainer.querySelector('[data-focus-audio-loop]');
    const fSeek = musicContainer.querySelector('[data-focus-audio-seek]');

    if (fPrev) fPrev.addEventListener('click', () => JonathanAudio.prev());
    if (fNext) fNext.addEventListener('click', () => JonathanAudio.next());
    if (fLoop) fLoop.addEventListener('click', () => JonathanAudio.cycleLoop());
    if (fToggle) {
      fToggle.addEventListener('click', () => {
        if (!audioState.currentItem && displayedSongs.length > 0) {
          JonathanAudio.playSong(displayedSongs[0], displayedSongs);
        } else {
          JonathanAudio.togglePlay();
        }
      });
    }
    bindSeekSlider(fSeek);
    syncAllAudioUIs();
  }

  function renderFocusVisualStage(visuals, ctx) {
    const stageContainer = focusState.overlayEl?.querySelector('#focus-visual-container');
    if (!stageContainer) return;

    if (!visuals.length) {
      stageContainer.innerHTML = '';
      return;
    }

    if (focusState.visualIndex >= visuals.length) focusState.visualIndex = 0;
    const currentVisual = visuals[focusState.visualIndex];
    const url = getMediaUrl(currentVisual);
    const isVideo = currentVisual.type === 'video';

    stageContainer.innerHTML = `
      <section class="focus-stage-card">
        <div class="focus-stage-header">
          <div style="font-size:0.88rem;font-weight:700;color:#ffffff;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            ${isVideo ? '🎬' : '🖼️'} ${ctx.escapeHtml(currentVisual.title)}
          </div>
          ${
            isVideo
              ? `<button type="button" class="focus-icon-btn" id="focus-toggle-vloop" style="font-size:0.74rem;padding:4px 9px;">
                   ${focusState.videoLoop ? '🔁 Loop On' : 'Loop Off'}
                 </button>`
              : ''
          }
        </div>

        <div class="focus-media-frame">
          ${
            url
              ? isVideo
                ? `<video id="focus-stage-video" src="${url}" controls playsinline ${focusState.videoLoop ? 'loop' : ''}></video>`
                : `<img src="${url}" alt="${ctx.escapeHtml(currentVisual.title)}" />`
              : '<span style="color:#94a3b8;font-size:0.85rem;">Media preview unavailable</span>'
          }
        </div>

        ${currentVisual.notes ? `<div class="focus-media-caption">${ctx.escapeHtml(currentVisual.notes)}</div>` : ''}

        ${
          visuals.length > 1
            ? `<div class="focus-visual-nav">
                 <button type="button" class="focus-icon-btn" id="focus-vis-prev">‹ Prev</button>
                 <span style="font-size:0.78rem;color:#cbd5e1;font-weight:600;">${focusState.visualIndex + 1} / ${visuals.length}</span>
                 <button type="button" class="focus-icon-btn" id="focus-vis-next">Next ›</button>
               </div>`
            : ''
        }
      </section>
    `;

    const prevVis = stageContainer.querySelector('#focus-vis-prev');
    const nextVis = stageContainer.querySelector('#focus-vis-next');
    if (prevVis) {
      prevVis.addEventListener('click', () => {
        pauseFocusVideos();
        focusState.visualIndex = (focusState.visualIndex - 1 + visuals.length) % visuals.length;
        renderFocusVisualStage(visuals, ctx);
      });
    }
    if (nextVis) {
      nextVis.addEventListener('click', () => {
        pauseFocusVideos();
        focusState.visualIndex = (focusState.visualIndex + 1) % visuals.length;
        renderFocusVisualStage(visuals, ctx);
      });
    }

    const vLoopBtn = stageContainer.querySelector('#focus-toggle-vloop');
    if (vLoopBtn) {
      vLoopBtn.addEventListener('click', () => {
        focusState.videoLoop = !focusState.videoLoop;
        const vid = stageContainer.querySelector('#focus-stage-video');
        if (vid) vid.loop = focusState.videoLoop;
        vLoopBtn.textContent = focusState.videoLoop ? '🔁 Loop On' : 'Loop Off';
      });
    }
  }

  function renderFocusOverlay() {
    const overlay = ensureFocusOverlay();
    const ctx = focusState.ctx || latestCtx;
    if (!ctx || !focusState.isOpen) return;

    const slot = getCurrentFocusSlot();
    if (!slot) {
      closeFocusMode();
      return;
    }

    const attached = getAttachedMediaForSlot(slot.id);
    const visuals = attached.filter((m) => m.type === 'photo' || m.type === 'video');
    const slotSongs = attached.filter((m) => m.type === 'song');
    const allLibrarySongs = state.items.filter((m) => m.type === 'song');

    const notesHtml = slot.notes
      ? `<section class="focus-notes-card">
           <div class="focus-notes-label">Session Notes</div>
           <div class="focus-notes-text">${ctx.escapeHtml(slot.notes)}</div>
         </section>`
      : '';

    overlay.innerHTML = `
      <header class="focus-topbar">
        <div style="min-width:0;">
          <div class="focus-slot-title">🎯 ${ctx.escapeHtml(slot.name)}</div>
          <div class="focus-slot-sub">Focus Mode • Screen stays awake</div>
        </div>
        <div class="focus-top-actions">
          <button type="button" class="focus-icon-btn" id="focus-fs-btn" title="Toggle Browser Fullscreen">⛶</button>
          <button type="button" class="focus-icon-btn" id="focus-exit-btn">✕ Exit</button>
        </div>
      </header>

      <div class="focus-body">
        <section id="focus-timer-container" class="focus-timer-card ${!visuals.length ? 'solo-hero' : ''}"></section>
        <div id="focus-visual-container"></div>
        ${notesHtml}
      </div>

      <div id="focus-music-container" class="focus-music-dock"></div>
    `;

    overlay.querySelector('#focus-exit-btn').addEventListener('click', () => closeFocusMode(false));

    overlay.querySelector('#focus-fs-btn').addEventListener('click', () => {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    });

    updateFocusTimerCard();
    renderFocusVisualStage(visuals, ctx);
    renderFocusMusicDeck(slotSongs, allLibrarySongs, ctx);
  }

  function openFocusMode(slotId, ctx) {
    latestCtx = ctx || latestCtx;
    focusState.isOpen = true;
    focusState.slotId = slotId;
    focusState.ctx = latestCtx;
    focusState.visualIndex = 0;
    focusState.confirmDiscard = false;
    focusState.showLibrarySongs = false;
    const slotObj = (latestCtx?.slots || []).find((s) => s.id === slotId);
    focusState.countdownMinutes = getSlotDurationMinutes(slotObj);
    const runningCd = readFocusCd();
    if (runningCd && runningCd.slotId === slotId) {
      focusState.timerMode = runningCd.mode;
    }

    const overlay = ensureFocusOverlay();
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';

    try {
      if (!focusState.pushedHistory) {
        history.pushState({ jonathanFocus: true }, '');
        focusState.pushedHistory = true;
      }
    } catch (_) {}

    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch (_) {}

    requestWakeLock();
    renderFocusOverlay();
    startFocusTick();
    syncAllAudioUIs();
  }

  function closeFocusMode(fromPopState = false) {
    if (!focusState.isOpen) return;
    pauseFocusVideos();
    focusState.isOpen = false;
    if (focusState.tickHandle) {
      clearInterval(focusState.tickHandle);
      focusState.tickHandle = null;
    }
    if (focusState.overlayEl) {
      focusState.overlayEl.classList.remove('open');
      focusState.overlayEl.innerHTML = '';
    }
    document.body.style.overflow = '';
    releaseWakeLock();

    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (_) {}

    if (!fromPopState && focusState.pushedHistory) {
      focusState.pushedHistory = false;
      ignoreNextPopstateCount += 1;
      try { history.back(); } catch (_) { ignoreNextPopstateCount = Math.max(0, ignoreNextPopstateCount - 1); }
    }

    ensureFocusCdBackgroundTicker();
    syncAllAudioUIs();
    if (latestCtx?.rerender) latestCtx.rerender();
  }

  /* ============================================================
     4. MEDIA LIBRARY & SLOT ATTACHMENT VIEWS
     ============================================================ */
  const state = {
    items: [],
    attachments: [],
    filter: 'all', // 'all' | 'photo' | 'video' | 'song'
    mode: 'list',  // 'list' | 'add'
    confirmDeleteId: null,
    pickerOpenForSlot: null,
    pendingFile: null,
    draftTitle: '',
    draftType: 'photo',
    draftNotes: ''
  };

  function renderPreview(item, ctx) {
    const url = getMediaUrl(item);
    if (!url) {
      return '<p class="muted" style="font-size:0.82rem;margin-bottom:8px;">Preview unavailable on this device.</p>';
    }
    if (item.type === 'photo') {
      return `<img class="media-preview-img" src="${url}" alt="${ctx.escapeHtml(item.title)}" loading="lazy" />`;
    }
    if (item.type === 'video') {
      return `<video class="media-preview-video" src="${url}" controls playsinline preload="metadata"></video>`;
    }

    const isCurrent = Boolean(audioState.currentItem && audioState.currentItem.id === item.id);
    const isPlaying = isCurrent && audioState.isPlaying;
    return `
      <div class="song-play-row ${isCurrent ? 'is-active' : ''}" data-song-row-id="${item.id}">
        <span class="song-play-status" data-song-status>
          ${
            isCurrent
              ? (isPlaying ? 'Playing in background • keeps playing across tabs' : 'Paused in player')
              : 'Tap Play (keeps playing if you switch tabs)'
          }
        </span>
        <button type="button" class="btn btn-primary" style="padding:7px 14px;font-size:0.82rem;" data-play-song="${item.id}">
          ${isPlaying ? '⏸ Pause' : '▶ Play'}
        </button>
      </div>
    `;
  }

  function renderAddForm(ctx) {
    const fileInfo = state.pendingFile
      ? `<div class="badge-ok" style="margin-top:10px;">Selected: ${ctx.escapeHtml(state.pendingFile.name)} (${formatBytes(state.pendingFile.size)})</div>`
      : '';

    return `
      <div class="back-bar">
        <button type="button" id="btn-media-cancel-add" class="btn-back">← Library</button>
        <span class="muted" style="font-weight:600;">Add Local Media</span>
      </div>

      <form id="media-add-form" class="card">
        <div class="media-dropzone">
          <div style="font-size:1.6rem;margin-bottom:4px;">📂</div>
          <div style="font-weight:700;color:var(--primary);font-size:0.94rem;">Pick a photo, video, or song from your phone</div>
          <label class="media-pick-label" for="media-file-input">
            ${state.pendingFile ? '🔄 Change File' : '📁 Choose File'}
          </label>
          <input
            id="media-file-input"
            class="media-file-hidden"
            type="file"
            accept="image/*,video/*,audio/*"
          />
          <div>${fileInfo}</div>
          <div class="media-storage-note">Stored privately on your phone only. Works offline.</div>
        </div>

        <div class="form-group">
          <label class="form-label" for="media-title-input">Title *</label>
          <input
            id="media-title-input"
            class="form-input"
            type="text"
            required
            placeholder="e.g., Morning Stretch, Push-ups Form, Worship Song"
            value="${ctx.escapeHtml(state.draftTitle)}"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="media-type-select">Type</label>
          <select id="media-type-select" class="form-select">
            <option value="photo" ${state.draftType === 'photo' ? 'selected' : ''}>🖼️ Photo</option>
            <option value="video" ${state.draftType === 'video' ? 'selected' : ''}>🎬 Video</option>
            <option value="song" ${state.draftType === 'song' ? 'selected' : ''}>🎵 Song / Audio</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="media-notes-input">Notes / Instructions (optional)</label>
          <textarea
            id="media-notes-input"
            class="form-textarea"
            placeholder="e.g., 3 sets of 12 reps, play during warm-up..."
          >${ctx.escapeHtml(state.draftNotes)}</textarea>
        </div>

        <div class="btn-row">
          <button type="submit" id="btn-media-save-submit" class="btn btn-primary" style="flex:1;">Save to Library</button>
        </div>
      </form>
    `;
  }

  function renderLibraryList(ctx) {
    const counts = {
      all: state.items.length,
      photo: state.items.filter((i) => i.type === 'photo').length,
      video: state.items.filter((i) => i.type === 'video').length,
      song: state.items.filter((i) => i.type === 'song').length
    };

    const filtered = state.filter === 'all'
      ? state.items
      : state.items.filter((i) => i.type === state.filter);

    const sorted = [...filtered].sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );

    const totalSize = state.items.reduce((sum, i) => sum + (Number(i.size) || 0), 0);

    const listHtml =
      sorted.length === 0
        ? `<section class="card empty-state">
             <div class="empty-icon">🎵</div>
             <div class="empty-title">${state.items.length === 0 ? 'Your local media library is empty' : 'No files in this category yet'}</div>
             <p class="muted">Save your own exercise photos, workout videos, or songs here. Songs keep playing smoothly even when you switch tabs.</p>
             <div class="btn-row" style="justify-content:center;">
               <button type="button" id="btn-media-empty-add" class="btn btn-primary">+ Add Media File</button>
             </div>
           </section>`
        : `<div class="media-grid">
             ${sorted
               .map((item) => {
                 const meta = typeMeta(item.type);
                 const attachedCount = state.attachments.filter((a) => a.mediaId === item.id).length;
                 const isConfirming = state.confirmDeleteId === item.id;
                 return `
                   <article class="media-card">
                     <div class="media-card-top">
                       <div style="min-width:0;">
                         <div class="media-title">${ctx.escapeHtml(item.title)}</div>
                         <div class="media-meta">
                           ${formatBytes(item.size)}
                           ${attachedCount > 0 ? ` • Attached to ${attachedCount} ${attachedCount === 1 ? 'slot' : 'slots'}` : ''}
                         </div>
                       </div>
                       <span class="media-type-badge ${meta.cls}">${meta.icon} ${meta.label}</span>
                     </div>

                     ${item.notes ? `<div class="media-notes">${ctx.escapeHtml(item.notes)}</div>` : ''}
                     ${renderPreview(item, ctx)}

                     <div class="media-card-actions">
                       <span class="muted" style="font-size:0.76rem;">${ctx.escapeHtml(item.fileName || '')}</span>
                       ${
                         isConfirming
                           ? `<button type="button" class="btn btn-danger" style="padding:6px 10px;font-size:0.78rem;" data-media-confirm-del="${item.id}">Tap to Delete</button>`
                           : `<button type="button" class="btn btn-soft" style="padding:6px 10px;font-size:0.78rem;color:var(--danger);" data-media-del="${item.id}">Delete</button>`
                       }
                     </div>
                   </article>
                 `;
               })
               .join('')}
           </div>`;

    return `
      <div class="media-toolbar">
        <div>
          <div class="card-title">Local Media Library</div>
          <div class="muted" style="font-size:0.78rem;">${counts.all} files • ${formatBytes(totalSize)} stored offline</div>
        </div>
        <button type="button" id="btn-media-open-add" class="btn btn-primary">+ Add File</button>
      </div>

      <div class="media-filter-bar">
        <button type="button" class="media-filter-btn ${state.filter === 'all' ? 'active' : ''}" data-media-filter="all">All (${counts.all})</button>
        <button type="button" class="media-filter-btn ${state.filter === 'photo' ? 'active' : ''}" data-media-filter="photo">🖼️ ${counts.photo}</button>
        <button type="button" class="media-filter-btn ${state.filter === 'video' ? 'active' : ''}" data-media-filter="video">🎬 ${counts.video}</button>
        <button type="button" class="media-filter-btn ${state.filter === 'song' ? 'active' : ''}" data-media-filter="song">🎵 ${counts.song}</button>
      </div>

      ${listHtml}
    `;
  }

  function renderSlotWidget(slot, ctx) {
    injectStyles();
    const links = state.attachments.filter((a) => a.slotId === slot.id);
    const attachedIds = new Set(links.map((a) => a.mediaId));
    const attachedItems = links
      .map((link) => {
        const media = state.items.find((m) => m.id === link.mediaId);
        return media ? { link, media } : null;
      })
      .filter(Boolean);

    const pickerOpen = state.pickerOpenForSlot === slot.id;
    const unattached = state.items.filter((m) => !attachedIds.has(m.id));

    const pickerHtml = pickerOpen
      ? `<div class="attach-picker-box">
           <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
             <strong style="font-size:0.86rem;color:var(--primary);">Pick from your Media Library</strong>
             <button type="button" class="btn btn-soft" style="padding:4px 9px;font-size:0.76rem;" data-slot-close-picker>Close</button>
           </div>
           ${
             unattached.length === 0
               ? `<p class="muted" style="font-size:0.82rem;margin-top:8px;">
                    ${state.items.length === 0 ? 'No media in your library yet. Add exercise photos, videos, or songs in the Media tab first.' : 'All items in your Media Library are already attached to this slot.'}
                  </p>
                  <div class="btn-row">
                    <button type="button" class="btn btn-primary" style="padding:7px 12px;font-size:0.82rem;" data-slot-goto-media>Open Media Library →</button>
                  </div>`
               : unattached
                   .map((m) => {
                     const meta = typeMeta(m.type);
                     return `
                       <div class="attach-option-row">
                         <div style="min-width:0;">
                           <div style="font-size:0.86rem;font-weight:600;color:var(--text);">${meta.icon} ${ctx.escapeHtml(m.title)}</div>
                           <div class="media-meta">${meta.label} • ${formatBytes(m.size)}</div>
                         </div>
                         <button type="button" class="btn btn-primary" style="padding:6px 11px;font-size:0.78rem;" data-slot-attach-media="${m.id}">Attach</button>
                       </div>
                     `;
                   })
                   .join('')
           }
         </div>`
      : '';

    const attachedHtml =
      attachedItems.length === 0
        ? `<p class="muted" style="font-size:0.86rem;">No photos, videos, or songs attached yet. Attach exercise guides or music so they open here and inside Focus Mode.</p>`
        : attachedItems
            .map(({ link, media }) => {
              const meta = typeMeta(media.type);
              return `
                <div class="attach-list-item">
                  <div class="media-card-top">
                    <div style="min-width:0;">
                      <div class="media-title">${meta.icon} ${ctx.escapeHtml(media.title)}</div>
                      <div class="media-meta">${meta.label} • ${formatBytes(media.size)}</div>
                    </div>
                    <button type="button" class="btn btn-soft" style="padding:5px 9px;font-size:0.75rem;color:var(--danger);" data-slot-detach-link="${link.id}">Remove</button>
                  </div>
                  ${media.notes ? `<div class="media-notes">${ctx.escapeHtml(media.notes)}</div>` : ''}
                  ${renderPreview(media, ctx)}
                </div>
              `;
            })
            .join('');

    return `
      <section class="detail-module">
        <div class="card-header" style="margin-bottom:8px;">
          <div class="card-title">📎 Media Attachments (${attachedItems.length})</div>
          <button type="button" class="btn btn-soft" style="padding:5px 10px;font-size:0.78rem;" data-slot-toggle-picker>
            ${pickerOpen ? 'Done' : '+ Attach'}
          </button>
        </div>
        ${attachedHtml}
        ${pickerHtml}
      </section>
    `;
  }

  /* ---------- Public Module Interfaces ---------- */
  window.JonathanModules.media = {
    async load(ctx) {
      latestCtx = ctx;
      injectStyles();
      ensureAudioDock();
      state.items = await ctx.db.getAll(ctx.STORES.MEDIA_LIBRARY);
      state.attachments = await ctx.db.getAll(ctx.STORES.SLOT_ATTACHMENTS);
      ensureFocusCdBackgroundTicker();
      syncAllAudioUIs();
    },

    renderCountdownBanner,
    bindCountdownBanner,

    renderLibrary(ctx) {
      latestCtx = ctx;
      injectStyles();
      if (state.mode === 'add') return renderAddForm(ctx);
      return renderLibraryList(ctx);
    },

    bindLibrary(container, ctx) {
      latestCtx = ctx;
      if (state.mode === 'add') {
        const cancelBtn = container.querySelector('#btn-media-cancel-add');
        if (cancelBtn) {
          cancelBtn.addEventListener('click', () => {
            state.mode = 'list';
            state.pendingFile = null;
            state.draftTitle = '';
            state.draftNotes = '';
            ctx.rerender();
          });
        }

        const fileInput = container.querySelector('#media-file-input');
        const titleInput = container.querySelector('#media-title-input');
        const typeSelect = container.querySelector('#media-type-select');
        const notesInput = container.querySelector('#media-notes-input');

        if (fileInput) {
          fileInput.addEventListener('change', () => {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            state.pendingFile = file;
            state.draftType = detectMediaType(file);
            if (!titleInput.value.trim()) {
              state.draftTitle = stripExtension(file.name);
            } else {
              state.draftTitle = titleInput.value;
            }
            if (notesInput) state.draftNotes = notesInput.value;
            if (file.size > 35 * 1024 * 1024) {
              ctx.showToast('Large file (>35 MB): browser storage may be limited on web preview.');
            }
            ctx.rerender();
          });
        }

        const form = container.querySelector('#media-add-form');
        if (form) {
          form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!state.pendingFile) {
              ctx.showToast('Please choose a photo, video, or song first.');
              return;
            }
            const submitBtn = container.querySelector('#btn-media-save-submit');
            if (submitBtn) {
              submitBtn.disabled = true;
              submitBtn.textContent = 'Saving...';
            }

            const title = (titleInput?.value || '').trim() || stripExtension(state.pendingFile.name) || 'Untitled Media';
            const type = typeSelect?.value || detectMediaType(state.pendingFile);
            const notes = (notesInput?.value || '').trim();

            try {
              let storedBlob = state.pendingFile;
              if (state.pendingFile.size <= 50 * 1024 * 1024 && typeof state.pendingFile.arrayBuffer === 'function') {
                const buf = await state.pendingFile.arrayBuffer();
                storedBlob = new Blob([buf], { type: state.pendingFile.type || 'application/octet-stream' });
              }

              const record = {
                id: ctx.db.generateId('media'),
                title,
                type,
                notes,
                fileName: state.pendingFile.name,
                mimeType: state.pendingFile.type || '',
                size: state.pendingFile.size || storedBlob.size || 0,
                filePath: '',
                blob: storedBlob,
                createdAt: new Date().toISOString()
              };
              await ctx.db.put(ctx.STORES.MEDIA_LIBRARY, record);
              state.mode = 'list';
              state.pendingFile = null;
              state.draftTitle = '';
              state.draftNotes = '';
              await ctx.refreshData();
              ctx.rerender();
              ctx.showToast('Saved to local Media Library!');
            } catch (_) {
              if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Save to Library';
              }
              ctx.showToast('Could not save file (storage may be full).');
            }
          });
        }
        return;
      }

      const openAdd = () => {
        state.mode = 'add';
        state.pendingFile = null;
        state.draftTitle = '';
        state.draftType = state.filter === 'all' ? 'photo' : state.filter;
        state.draftNotes = '';
        state.confirmDeleteId = null;
        ctx.rerender();
      };

      const addBtn = container.querySelector('#btn-media-open-add');
      const emptyAddBtn = container.querySelector('#btn-media-empty-add');
      if (addBtn) addBtn.addEventListener('click', openAdd);
      if (emptyAddBtn) emptyAddBtn.addEventListener('click', openAdd);

      container.querySelectorAll('[data-media-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.filter = btn.dataset.mediaFilter;
          state.confirmDeleteId = null;
          ctx.rerender();
        });
      });

      const allSongs = state.items.filter((m) => m.type === 'song');
      container.querySelectorAll('[data-play-song]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const song = allSongs.find((s) => s.id === btn.dataset.playSong);
          if (song) JonathanAudio.playSong(song, allSongs);
        });
      });

      container.querySelectorAll('[data-media-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.confirmDeleteId = btn.dataset.mediaDel;
          ctx.rerender();
        });
      });

      container.querySelectorAll('[data-media-confirm-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.mediaConfirmDel;
          JonathanAudio.stopIfPlaying(id);
          await ctx.db.delete(ctx.STORES.MEDIA_LIBRARY, id);
          revokeMediaUrl(id);
          try {
            window.Capacitor?.Plugins?.JonathanAlarm?.removeRingtoneFile?.({ id }).catch(() => {});
          } catch (_) {}
          const links = await ctx.db.getByIndex(ctx.STORES.SLOT_ATTACHMENTS, 'by_media', id);
          for (const link of links) {
            await ctx.db.delete(ctx.STORES.SLOT_ATTACHMENTS, link.id);
          }
          state.confirmDeleteId = null;
          await ctx.refreshData();
          ctx.rerender();
          ctx.showToast('Media deleted.');
        });
      });
    },

    renderSlotWidget(slot, ctx) {
      latestCtx = ctx;
      return renderSlotWidget(slot, ctx);
    },

    bindSlotWidget(container, slot, ctx) {
      latestCtx = ctx;
      const toggleBtn = container.querySelector('[data-slot-toggle-picker]');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
          state.pickerOpenForSlot = state.pickerOpenForSlot === slot.id ? null : slot.id;
          ctx.rerender();
        });
      }

      const closeBtn = container.querySelector('[data-slot-close-picker]');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          state.pickerOpenForSlot = null;
          ctx.rerender();
        });
      }

      const gotoMediaBtn = container.querySelector('[data-slot-goto-media]');
      if (gotoMediaBtn) {
        gotoMediaBtn.addEventListener('click', () => {
          state.pickerOpenForSlot = null;
          state.mode = 'add';
          ctx.switchTab('media');
        });
      }

      const slotSongs = getAttachedMediaForSlot(slot.id).filter((m) => m.type === 'song');
      container.querySelectorAll('[data-play-song]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const song = slotSongs.find((s) => s.id === btn.dataset.playSong);
          if (song) JonathanAudio.playSong(song, slotSongs);
        });
      });

      container.querySelectorAll('[data-slot-attach-media]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const mediaId = btn.dataset.slotAttachMedia;
          const record = {
            id: ctx.db.generateId('att'),
            slotId: slot.id,
            mediaId,
            createdAt: new Date().toISOString()
          };
          await ctx.db.put(ctx.STORES.SLOT_ATTACHMENTS, record);
          await ctx.refreshData();
          ctx.rerender();
          ctx.showToast('Attached to slot!');
        });
      });

      container.querySelectorAll('[data-slot-detach-link]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await ctx.db.delete(ctx.STORES.SLOT_ATTACHMENTS, btn.dataset.slotDetachLink);
          await ctx.refreshData();
          ctx.rerender();
          ctx.showToast('Removed from slot.');
        });
      });
    },

    openFocusMode(slotId, ctx) {
      openFocusMode(slotId, ctx);
    },

    closeFocusMode() {
      closeFocusMode(false);
    }
  };
})();
