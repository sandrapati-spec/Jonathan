/* ============================================================
   JONATHAN — v3.5 EXTERNAL JSON DATABASE LOADER & LIVE SYNC
   Loads & caches separate content databases from /data/ (local or remote):
     1) data/version.json      -> { contentVersion, updatedAt }
     2) data/verses.json       -> English & Telugu Bible verses -> IndexedDB
     3) data/stories.json      -> English & Telugu Bible stories -> IndexedDB
     4) data/jokes.json        -> English & Telugu jokes -> localStorage
     5) data/prayers.json      -> Short prayers & study pep talks -> localStorage
     6) data/care-phrases.json -> Daily care check-in phrases -> localStorage
   v3.5 Fixes:
   - Points DEFAULT_REMOTE_BASE to srujansandrapati-prog.github.io/Jonathan-updated/data/ (#61)
   - Skips redundant 5-file fetches during silent startup when version.json is missing/offline (#61)
   - Removed unused dead function isNativeApp() (#66)
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const META_KEY = 'jonathan_content_sync_meta_v1';
  const JOKES_KEY = 'jonathan_ext_jokes_v1';
  const PRAYERS_KEY = 'jonathan_ext_prayers_v1';
  const CARE_KEY = 'jonathan_ext_care_v1';

  const DEFAULT_REMOTE_BASE = 'https://srujansandrapati-prog.github.io/Jonathan-updated/data/';

  function hasTelugu(str) {
    return /[\u0C00-\u0C7F]/.test(String(str || ''));
  }

  function normalizeBaseUrl(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
  }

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
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function readMeta() {
    const saved = readJsonLS(META_KEY, {});
    return {
      remoteBaseUrl: typeof saved.remoteBaseUrl === 'string' ? saved.remoteBaseUrl : '',
      contentVersion: Number(saved.contentVersion) || 0,
      lastSyncedAt: typeof saved.lastSyncedAt === 'string' ? saved.lastSyncedAt : '',
      counts: {
        verses: Number(saved.counts?.verses) || 0,
        stories: Number(saved.counts?.stories) || 0,
        jokesEn: Number(saved.counts?.jokesEn) || 0,
        jokesTe: Number(saved.counts?.jokesTe) || 0,
        prayersEn: Number(saved.counts?.prayersEn) || 0,
        prayersTe: Number(saved.counts?.prayersTe) || 0,
        studyEn: Number(saved.counts?.studyEn) || 0,
        studyTe: Number(saved.counts?.studyTe) || 0,
        careEn: Number(saved.counts?.careEn) || 0,
        careTe: Number(saved.counts?.careTe) || 0
      },
      lastStatus: typeof saved.lastStatus === 'string' ? saved.lastStatus : 'Not synced yet (using built-in defaults until data/*.json files are uploaded).'
    };
  }

  let meta = readMeta();
  let cachedJokes = readJsonLS(JOKES_KEY, null);
  let cachedPrayers = readJsonLS(PRAYERS_KEY, null);
  let cachedCare = readJsonLS(CARE_KEY, null);
  let isSyncing = false;
  let initialAutoSyncRan = false;

  function saveMeta(patch) {
    meta = {
      ...meta,
      ...patch,
      counts: { ...meta.counts, ...(patch.counts || {}) }
    };
    writeJsonLS(META_KEY, meta);
  }

  function getActiveBaseUrl() {
    const custom = normalizeBaseUrl(meta.remoteBaseUrl);
    return custom || DEFAULT_REMOTE_BASE;
  }

  function stableSlug(str) {
    const raw = String(str || '').toLowerCase().trim();
    let hash = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      hash ^= raw.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  async function fetchJsonSafe(baseUrl, fileName, bustCache = true) {
    const url = `${baseUrl}${fileName}${bustCache ? `?t=${Date.now()}` : ''}`;
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  /* ============================================================
     1. FLEXIBLE NORMALIZERS (HANDLE CLEAN JSON + COMMON VARIATIONS)
     ============================================================ */
  function normalizeVersesData(raw) {
    let list = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.verses)) list = raw.verses;
      else {
        if (Array.isArray(raw.en)) list = list.concat(raw.en.map((v) => ({ ...v, lang: v.lang || 'en' })));
        if (Array.isArray(raw.te)) list = list.concat(raw.te.map((v) => ({ ...v, lang: v.lang || 'te' })));
      }
    }

    const out = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item || typeof item !== 'object') continue;
      const text = String(item.text || item.verse || '').trim();
      const reference = String(item.reference || item.ref || '').trim();
      if (!text) continue;
      const lang = item.lang === 'te' || (!item.lang && (hasTelugu(text) || hasTelugu(reference))) ? 'te' : 'en';
      const rawTags = item.moodTags || item.moods || item.tags || [];
      const moodTags = Array.isArray(rawTags)
        ? rawTags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
        : [];
      const id = String(item.id || `ext_v_${lang}_${stableSlug(`${reference}|${text}`)}`);
      out.push({
        id,
        lang,
        reference: reference || (lang === 'te' ? 'బైబిల్ వాక్యం' : 'Bible Verse'),
        text,
        moodTags,
        source: 'external_db'
      });
    }
    return out;
  }

  function normalizeStoriesData(raw) {
    let list = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.stories)) list = raw.stories;
      else {
        if (Array.isArray(raw.en)) list = list.concat(raw.en.map((s) => ({ ...s, lang: s.lang || 'en' })));
        if (Array.isArray(raw.te)) list = list.concat(raw.te.map((s) => ({ ...s, lang: s.lang || 'te' })));
      }
    }

    const out = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item || typeof item !== 'object') continue;
      const title = String(item.title || '').trim();
      const text = String(item.text || item.story || item.body || item.content || '').trim();
      if (!title && !text) continue;
      const reference = String(item.reference || item.ref || '').trim();
      const takeaway = String(item.takeaway || item.moral || item.lesson || '').trim();
      const lang = item.lang === 'te' || (!item.lang && (hasTelugu(title) || hasTelugu(text))) ? 'te' : 'en';
      const rawTags = item.moodTags || item.moods || item.tags || [];
      const moodTags = Array.isArray(rawTags)
        ? rawTags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
        : [];
      const id = String(item.id || `ext_s_${lang}_${stableSlug(`${title}|${reference}`)}`);
      out.push({
        id,
        lang,
        title: title || (lang === 'te' ? 'బైబిల్ కథ' : 'Bible Story'),
        reference,
        text,
        takeaway,
        moodTags,
        source: 'external_db'
      });
    }
    return out;
  }

  function normalizeJokesData(raw) {
    const res = { en: [], te: [] };
    if (!raw) return null;

    const pushJoke = (lang, entry) => {
      if (typeof entry === 'string') {
        const clean = entry.trim();
        if (!clean) return;
        if (lang === 'te') res.te.push({ text: clean, phonetic: '' });
        else res.en.push(clean);
      } else if (entry && typeof entry === 'object') {
        const text = String(entry.text || entry.joke || '').trim();
        if (!text) return;
        const l = lang || (entry.lang === 'te' || hasTelugu(text) ? 'te' : 'en');
        if (l === 'te') {
          res.te.push({ text, phonetic: String(entry.phonetic || '').trim() });
        } else {
          res.en.push(text);
        }
      }
    };

    if (Array.isArray(raw)) {
      raw.forEach((item) => pushJoke(null, item));
    } else if (typeof raw === 'object') {
      const container = raw.jokes && typeof raw.jokes === 'object' && !Array.isArray(raw.jokes) ? raw.jokes : raw;
      if (Array.isArray(raw.jokes)) {
        raw.jokes.forEach((item) => pushJoke(null, item));
      } else {
        if (Array.isArray(container.en)) container.en.forEach((item) => pushJoke('en', item));
        if (Array.isArray(container.te)) container.te.forEach((item) => pushJoke('te', item));
      }
    }
    return res.en.length || res.te.length ? res : null;
  }

  function normalizePrayersData(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const out = {
      shortPrayers: { en: [], te: [] },
      studyPep: { en: [], te: [] }
    };

    const spSrc = raw.shortPrayers || raw.prayers || raw;
    const pushPrayer = (lang, entry) => {
      if (typeof entry === 'string') {
        const text = entry.trim();
        if (!text) return;
        if (lang === 'te') out.shortPrayers.te.push({ text, phonetic: '', badge: '🙏 చిన్న ప్రార్థన' });
        else out.shortPrayers.en.push({ text, badge: '🙏 Short Prayer' });
      } else if (entry && typeof entry === 'object') {
        const text = String(entry.text || entry.prayer || '').trim();
        if (!text) return;
        const l = lang || (entry.lang === 'te' || hasTelugu(text) ? 'te' : 'en');
        if (l === 'te') {
          out.shortPrayers.te.push({
            text,
            phonetic: String(entry.phonetic || '').trim(),
            badge: String(entry.badge || '🙏 చిన్న ప్రార్థన')
          });
        } else {
          out.shortPrayers.en.push({
            text,
            badge: String(entry.badge || '🙏 Short Prayer')
          });
        }
      }
    };

    if (Array.isArray(spSrc)) {
      spSrc.forEach((item) => pushPrayer(null, item));
    } else if (spSrc && typeof spSrc === 'object') {
      if (Array.isArray(spSrc.en)) spSrc.en.forEach((item) => pushPrayer('en', item));
      if (Array.isArray(spSrc.te)) spSrc.te.forEach((item) => pushPrayer('te', item));
    }

    const pepSrc = raw.studyPep || raw.studyTips || raw.motivation;
    const pushPep = (lang, entry) => {
      if (typeof entry === 'string') {
        const text = entry.trim();
        if (!text) return;
        if (lang === 'te') out.studyPep.te.push({ text, phonetic: '' });
        else out.studyPep.en.push(text);
      } else if (entry && typeof entry === 'object') {
        const text = String(entry.text || '').trim();
        if (!text) return;
        const l = lang || (entry.lang === 'te' || hasTelugu(text) ? 'te' : 'en');
        if (l === 'te') out.studyPep.te.push({ text, phonetic: String(entry.phonetic || '').trim() });
        else out.studyPep.en.push(text);
      }
    };

    if (Array.isArray(pepSrc)) {
      pepSrc.forEach((item) => pushPep(null, item));
    } else if (pepSrc && typeof pepSrc === 'object') {
      if (Array.isArray(pepSrc.en)) pepSrc.en.forEach((item) => pushPep('en', item));
      if (Array.isArray(pepSrc.te)) pepSrc.te.forEach((item) => pushPep('te', item));
    }

    const total =
      out.shortPrayers.en.length + out.shortPrayers.te.length +
      out.studyPep.en.length + out.studyPep.te.length;
    return total > 0 ? out : null;
  }

  function normalizeCarePhrasesData(raw) {
    const out = { en: [], te: [] };
    if (!raw) return null;

    const pushPhrase = (lang, entry) => {
      const text = typeof entry === 'string' ? entry.trim() : String(entry?.text || entry?.phrase || '').trim();
      if (!text) return;
      const l = lang || (entry?.lang === 'te' || hasTelugu(text) ? 'te' : 'en');
      if (l === 'te') out.te.push(text);
      else out.en.push(text);
    };

    if (Array.isArray(raw)) {
      raw.forEach((item) => pushPhrase(null, item));
    } else if (typeof raw === 'object') {
      const src = raw.phrases && typeof raw.phrases === 'object' ? raw.phrases : raw;
      if (Array.isArray(src.en)) src.en.forEach((item) => pushPhrase('en', item));
      if (Array.isArray(src.te)) src.te.forEach((item) => pushPhrase('te', item));
    }
    return out.en.length || out.te.length ? out : null;
  }

  /* ============================================================
     2. SYNC ENGINE (INDEXEDDB MERGE + LOCALSTORAGE CACHE)
     ============================================================ */
  function makeContentKey(storeName, item) {
    const lang = item.lang === 'te' ? 'te' : 'en';
    if (storeName === 'stories') {
      return `${lang}|${String(item.title || '').trim().toLowerCase()}`;
    }
    return `${lang}|${String(item.reference || '').trim().toLowerCase()}`;
  }

  async function mergeIntoStore(ctx, storeName, items) {
    if (!ctx?.db || !items.length) return 0;
    const existingAll = await ctx.db.getAll(storeName);
    const byId = new Map((existingAll || []).map((x) => [x.id, x]));
    const byKey = new Map((existingAll || []).map((x) => [makeContentKey(storeName, x), x]));

    let count = 0;
    for (const item of items) {
      const prev = byId.get(item.id) || byKey.get(makeContentKey(storeName, item));
      const merged = prev
        ? {
            ...prev,
            ...item,
            id: prev.id,
            lastShown: prev.lastShown || item.lastShown || null,
            favorite: Boolean(prev.favorite),
            bookmarked: Boolean(prev.bookmarked)
          }
        : { ...item, lastShown: null };
      await ctx.db.put(storeName, merged);
      count += 1;
    }
    return count;
  }

  async function syncFromDatabases(ctx, opts = {}) {
    if (isSyncing) return { updated: false, reason: 'busy' };
    isSyncing = true;
    const force = Boolean(opts.force);
    const silent = Boolean(opts.silent);

    try {
      const primaryBase = getActiveBaseUrl();
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      const candidateBases = [];
      if (online || primaryBase === './data/') candidateBases.push(primaryBase);
      if (primaryBase !== './data/') candidateBases.push('./data/');

      let chosenBase = null;
      let verObj = null;

      for (const base of candidateBases) {
        verObj = await fetchJsonSafe(base, 'version.json', true);
        if (verObj) {
          chosenBase = base;
          break;
        }
      }

      // On silent background startup, skip fetching 5 missing files when no version.json exists
      if (!verObj && !force) {
        isSyncing = false;
        return { updated: false, reason: 'no_manifest' };
      }

      const remoteVer = Number(verObj?.contentVersion || verObj?.version || 0);
      if (!force && verObj && remoteVer > 0 && remoteVer <= meta.contentVersion) {
        isSyncing = false;
        return { updated: false, reason: 'up_to_date' };
      }

      const activeBase = chosenBase || primaryBase;

      // Fetch all 5 database files concurrently
      const [rawVerses, rawStories, rawJokes, rawPrayers, rawCare] = await Promise.all([
        fetchJsonSafe(activeBase, 'verses.json', true),
        fetchJsonSafe(activeBase, 'stories.json', true),
        fetchJsonSafe(activeBase, 'jokes.json', true),
        fetchJsonSafe(activeBase, 'prayers.json', true),
        fetchJsonSafe(activeBase, 'care-phrases.json', true)
      ]);

      const foundFiles = [rawVerses, rawStories, rawJokes, rawPrayers, rawCare].filter(Boolean).length;
      if (foundFiles === 0) {
        const msg = 'No external data/*.json files found yet — using built-in defaults.';
        saveMeta({ lastStatus: msg });
        isSyncing = false;
        if (!silent && ctx?.showToast) ctx.showToast(msg);
        if (!silent && ctx?.rerender) ctx.rerender();
        return { updated: false, reason: 'not_found' };
      }

      const nextCounts = { ...meta.counts };

      if (rawVerses) {
        const verses = normalizeVersesData(rawVerses);
        if (verses.length) {
          await mergeIntoStore(ctx, ctx.STORES.VERSES, verses);
          nextCounts.verses = verses.length;
        }
      }

      if (rawStories) {
        const stories = normalizeStoriesData(rawStories);
        if (stories.length) {
          await mergeIntoStore(ctx, ctx.STORES.STORIES, stories);
          nextCounts.stories = stories.length;
        }
      }

      if (rawJokes) {
        const jokes = normalizeJokesData(rawJokes);
        if (jokes) {
          cachedJokes = jokes;
          writeJsonLS(JOKES_KEY, jokes);
          nextCounts.jokesEn = jokes.en.length;
          nextCounts.jokesTe = jokes.te.length;
        }
      }

      if (rawPrayers) {
        const prayers = normalizePrayersData(rawPrayers);
        if (prayers) {
          cachedPrayers = prayers;
          writeJsonLS(PRAYERS_KEY, prayers);
          nextCounts.prayersEn = prayers.shortPrayers.en.length;
          nextCounts.prayersTe = prayers.shortPrayers.te.length;
          nextCounts.studyEn = prayers.studyPep.en.length;
          nextCounts.studyTe = prayers.studyPep.te.length;
        }
      }

      if (rawCare) {
        const care = normalizeCarePhrasesData(rawCare);
        if (care) {
          cachedCare = care;
          writeJsonLS(CARE_KEY, care);
          nextCounts.careEn = care.en.length;
          nextCounts.careTe = care.te.length;
        }
      }

      const nowStr = new Date().toLocaleString(undefined, {
        day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
      });

      saveMeta({
        contentVersion: remoteVer || Math.max(1, meta.contentVersion),
        lastSyncedAt: nowStr,
        counts: nextCounts,
        lastStatus: `Synced ${foundFiles}/5 database files (${nowStr})`
      });

      isSyncing = false;
      if (ctx?.refreshData) await ctx.refreshData();
      if (ctx?.rerender) ctx.rerender();
      if (!silent && ctx?.showToast) {
        ctx.showToast(`📚 Synced ${foundFiles} database file${foundFiles > 1 ? 's' : ''}!`);
      }
      return { updated: true, foundFiles };
    } catch (_) {
      isSyncing = false;
      if (!silent && ctx?.showToast) ctx.showToast('Sync failed — check internet or data/ folder.');
      return { updated: false, reason: 'error' };
    }
  }

  /* ============================================================
     3. PUBLIC CONTENT READERS (USED BY chat.js & alarms.js)
     ============================================================ */
  window.JonathanContent = {
    getJokes(langCode) {
      if (!cachedJokes) return null;
      const list = langCode === 'te' ? cachedJokes.te : cachedJokes.en;
      return Array.isArray(list) && list.length ? list : null;
    },
    getShortPrayers(langCode) {
      if (!cachedPrayers?.shortPrayers) return null;
      const list = langCode === 'te' ? cachedPrayers.shortPrayers.te : cachedPrayers.shortPrayers.en;
      return Array.isArray(list) && list.length ? list : null;
    },
    getStudyPep(langCode) {
      if (!cachedPrayers?.studyPep) return null;
      const list = langCode === 'te' ? cachedPrayers.studyPep.te : cachedPrayers.studyPep.en;
      return Array.isArray(list) && list.length ? list : null;
    },
    getCarePhrases(langCode) {
      if (!cachedCare) return null;
      const list = langCode === 'te' ? cachedCare.te : cachedCare.en;
      return Array.isArray(list) && list.length ? list : null;
    },
    getMeta() {
      return { ...meta, counts: { ...meta.counts } };
    }
  };

  /* ============================================================
     4. MORE -> SYSTEM CARD: CONTENT DATABASES & LIVE SYNC
     ============================================================ */
  function renderSyncCard(ctx) {
    const esc = ctx.escapeHtml;
    const c = meta.counts || {};
    const activeUrl = getActiveBaseUrl();

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">📚 Content Databases &amp; Live Sync</h2>
          <span class="badge-ok">${meta.contentVersion > 0 ? `DB v${meta.contentVersion}` : 'Ready'}</span>
        </div>
        <p class="muted" style="font-size:0.84rem;margin-bottom:10px;">
          Jonathan automatically loads external JSON databases from your website's <code>data/</code> folder and caches them locally for 100% offline use.
        </p>

        <div class="status-grid" style="margin-top:0;margin-bottom:12px;">
          <div class="stat-box">
            <div class="stat-label">verses.json</div>
            <div class="stat-value">${c.verses || 0}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">stories.json</div>
            <div class="stat-value">${c.stories || 0}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">jokes.json</div>
            <div class="stat-value">${(c.jokesEn || 0) + (c.jokesTe || 0)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">prayers.json</div>
            <div class="stat-value">${(c.prayersEn || 0) + (c.prayersTe || 0) + (c.studyEn || 0) + (c.studyTe || 0)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">care-phrases.json</div>
            <div class="stat-value">${(c.careEn || 0) + (c.careTe || 0)}</div>
          </div>
        </div>

        <div class="form-group" style="margin-bottom:10px;">
          <label class="form-label" for="inp-db-base-url">Database Folder URL (optional override)</label>
          <input
            id="inp-db-base-url"
            class="form-input"
            type="url"
            placeholder="${esc(DEFAULT_REMOTE_BASE)}"
            value="${esc(meta.remoteBaseUrl)}"
          />
          <div class="muted" style="font-size:0.74rem;margin-top:4px;">
            Active source: <code>${esc(activeUrl)}</code>
          </div>
        </div>

        <div class="muted" style="font-size:0.78rem;margin-bottom:10px;">
          Status: <strong>${esc(meta.lastStatus)}</strong>
        </div>

        <div class="btn-row" style="margin-top:0;">
          <button type="button" id="btn-sync-databases-now" class="btn btn-primary" style="flex:1;" ${isSyncing ? 'disabled' : ''}>
            ${isSyncing ? '⏳ Syncing...' : '🔄 Sync Databases Now'}
          </button>
          <button type="button" id="btn-save-db-url" class="btn btn-soft">💾 Save URL</button>
        </div>
      </section>
    `;
  }

  function bindSyncCard(container, ctx) {
    const urlInp = container.querySelector('#inp-db-base-url');
    const saveUrlBtn = container.querySelector('#btn-save-db-url');
    const syncNowBtn = container.querySelector('#btn-sync-databases-now');

    if (saveUrlBtn) {
      saveUrlBtn.addEventListener('click', () => {
        const val = (urlInp?.value || '').trim();
        saveMeta({ remoteBaseUrl: val });
        ctx.rerender();
        ctx.showToast(val ? 'Custom database URL saved!' : 'Reset to default data/ folder.');
      });
    }

    if (syncNowBtn) {
      syncNowBtn.addEventListener('click', async () => {
        if (urlInp) {
          const val = (urlInp.value || '').trim();
          if (val !== meta.remoteBaseUrl) saveMeta({ remoteBaseUrl: val });
        }
        ctx.rerender();
        await syncFromDatabases(ctx, { force: true, silent: false });
      });
    }
  }

  /* ============================================================
     5. PUBLIC MODULE INTERFACE
     ============================================================ */
  window.JonathanModules.contentSync = {
    async load(ctx) {
      meta = readMeta();
      cachedJokes = readJsonLS(JOKES_KEY, null);
      cachedPrayers = readJsonLS(PRAYERS_KEY, null);
      cachedCare = readJsonLS(CARE_KEY, null);

      // Run one quiet background check on startup (only fetches full files if version.json exists)
      if (!initialAutoSyncRan) {
        initialAutoSyncRan = true;
        setTimeout(() => {
          syncFromDatabases(ctx, { force: false, silent: true });
        }, 700);
      }
    },

    syncNow(ctx) {
      return syncFromDatabases(ctx, { force: true, silent: false });
    },

    renderSyncCard,
    bindSyncCard
  };
})();
