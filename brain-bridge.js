/* ============================================================
   JONATHAN — v3.5 BILINGUAL SMART BRAIN BRIDGE & COMPANION NLU ENGINE
   100% Private, On-Device, Zero-Cloud Intelligence (4 GB RAM Friendly)
   - Full Bilingual Replies: English + Natural తెలుగు (Telugu script & Romanized Telugu)
   - Wired to jonathan-brain.js (createJonathan + NeuralClient, 38+ intents)
   - Wired to chat.js (JonathanChat.respond fallback)
   - Separate MiniLM semantic indexes: verse, story, diary, vault, memory
   - Unified Diary (prayerNote/freeWriting/time) & Prayer (status/createdDate) schemas
   - Overnight-safe Schedule Assistant & full cache synchronization via refreshData()
   ============================================================ */
import { createJonathan, NeuralClient } from './jonathan-brain.js';

let brainInstance = null;
let activeCtx = null;

const ALARMS_KEY = 'jonathan_alarms_v1';
const PRAYERS_KEY = 'jonathan_prayers_v1';
const SLOT_CHECKS_KEY = 'jonathan_slot_checks_v1';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Short-term in-session conversational context (100% local, never leaves device)
const sessionCtx = {
  lastBotReply: '',
  lastIntent: '',
  lastUserText: '',
  lastVerse: null,
  history: []
};

// Optional MiniLM Neural Engine status (backed by jonathan-brain.js NeuralClient)
const neural = {
  client: null,
  state: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  ready: false,
  progress: 0,
  message: 'Ready (Lexical Layer 1 active)',
  listeners: new Set()
};

function notifyNeural() {
  const snap = getNeuralStatus();
  neural.listeners.forEach((fn) => {
    try { fn(snap); } catch (_) {}
  });
}

function getNeuralStatus() {
  return {
    state: neural.state,
    ready: neural.ready,
    progress: neural.progress,
    message: neural.message
  };
}

function onNeuralStatus(fn) {
  if (typeof fn === 'function') neural.listeners.add(fn);
  return () => neural.listeners.delete(fn);
}

/* ============================================================
   0. BILINGUAL (ENGLISH + TELUGU) & DATE/TIME HELPERS
   ============================================================ */
function hasTeluguScript(str) {
  return /[\u0C00-\u0C7F]/.test(String(str || ''));
}

function hasRomanTelugu(str) {
  return /\b(naaku|naku|cheppu|cheppandi|vaakyam|vakyam|prardhana|prarthana|katha|gurtunchuko|gurthunchuko|saramsam|saraamsam|roju|repu|ninna|taruvata|tarvata|khali|samayam|pettu|chupinchu|vethuku|ela\s+unnav|namaskaram|shubhodayam|shubharatri|bhayam|shanti|dhairyam)\b/i.test(
    String(str || '')
  );
}

function detectTelugu(str) {
  if (hasTeluguScript(str) || hasRomanTelugu(str)) return true;
  return Boolean(window.JonathanLang?.isTeluguContent?.());
}

function pad2(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function toLocalDateStr(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

function toLocalTimeStr(d = new Date()) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function normalizeTime24(t, fallback = '') {
  if (!t) return fallback;
  if (typeof t === 'string') {
    const m = t.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (m) return `${pad2(Number(m[1]))}:${m[2]}`;
    return fallback;
  }
  if (typeof t === 'object' && typeof t.h === 'number') {
    return `${pad2(t.h)}:${pad2(Number(t.m) || 0)}`;
  }
  return fallback;
}

function normalizeRepeatDays(days, fallback = [...WEEKDAYS]) {
  if (!Array.isArray(days) || days.length === 0) return fallback;
  const out = [];
  for (const item of days) {
    if (typeof item === 'number' && WEEKDAYS[item]) out.push(WEEKDAYS[item]);
    else if (typeof item === 'string' && WEEKDAYS.includes(item)) out.push(item);
  }
  const uniq = WEEKDAYS.filter((d) => out.includes(d));
  return uniq.length ? uniq : fallback;
}

function formatTime12h(time24) {
  const clean = normalizeTime24(time24, '');
  if (!clean) return '';
  const [hStr, mStr] = clean.split(':');
  let h = Number(hStr);
  const p = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${p}`;
}

function toMinutes(time24) {
  const clean = normalizeTime24(time24, '');
  if (!clean) return 0;
  const [h, m] = clean.split(':').map(Number);
  return h * 60 + m;
}

function getSlotSpanMinutes(slot) {
  const st = toMinutes(slot.startTime);
  let en = slot.endTime ? toMinutes(slot.endTime) : st + 45;
  if (slot.endTime && en <= st) en += 1440; // Overnight slot (e.g., 23:00 to 01:00)
  return { start: st, end: Math.max(st + 15, en) };
}

function minsToTime12h(totalMins) {
  const clamped = ((totalMins % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return formatTime12h(`${pad2(h)}:${pad2(m)}`);
}

function formatDurationShort(mins, isTe = false) {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (isTe) {
    if (h === 0) return `${r} నిమిషాలు`;
    if (r === 0) return `${h} గంట${h > 1 ? 'లు' : ''}`;
    return `${h} గం ${r} ని`;
  }
  if (h === 0) return `${r} min`;
  if (r === 0) return `${h} hr`;
  return `${h}h ${r}m`;
}

function parseTimeFromUtterance(str) {
  const s = String(str || '');
  // Supports English AM/PM + Telugu meridiem words (before or after the digits, without ASCII \b after Telugu)
  const preMer = (s.match(/(ఉదయం|సాయంత్రం|రాత్రి|మధ్యాహ్నం)\s*\d{1,2}/) || [])[1] || '';
  const m = s.match(/(?:^|[^\d])(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?|ఉదయం|సాయంత్రం|రాత్రి|మధ్యాహ్నం)?(?=$|[^\p{L}\p{M}\d])/iu);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 23 || min > 59) return null;
  const mer = (m[3] || preMer || '').toLowerCase();
  if (/p\.?m\.?|సాయంత్రం|రాత్రి|మధ్యాహ్నం/.test(mer)) {
    if (h < 12) h += 12;
  } else if (/a\.?m\.?|ఉదయం/.test(mer)) {
    if (h === 12) h = 0;
  } else if (!m[2] && !mer) {
    if (h >= 1 && h <= 4 && /evening|night|study|afternoon|pm|సాయంత్రం|రాత్రి/i.test(s)) h += 12;
  }
  return `${pad2(h)}:${pad2(min)}`;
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
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
}

function isPrayerAnswered(p) {
  return Boolean(p && (p.status === 'answered' || p.answered === true));
}

function getQuickChips(isTe, group = 'default') {
  if (isTe) {
    if (group === 'bible') return ['మరో వాక్యం చెప్పు', 'దీన్ని డైరీలో సేవ్ చేయి', 'నా కోసం ప్రార్థించు', 'ఈరోజు సారాంశం'];
    if (group === 'prayer') return ['నా ప్రార్థనలు చూపించు', 'ఒక వాక్యం చెప్పు', 'ఈరోజు సారాంశం'];
    if (group === 'schedule') return ['ఖాళీ సమయం ఎప్పుడు?', 'మిగిలిన స్లాట్లు ఏవి?', 'ఈరోజు సారాంశం'];
    return ['ఈరోజు సారాంశం', 'ఒక వాక్యం చెప్పు', 'తర్వాత స్లాట్ ఏంటి?', 'నా లక్ష్యాలు'];
  }
  if (group === 'bible') return ['Give me another verse', 'Save that to diary', 'Pray for me', 'Daily summary'];
  if (group === 'prayer') return ['Show my prayers', 'Give me a verse', 'Daily summary'];
  if (group === 'schedule') return ['When am I free?', 'Remaining slots today', 'Daily summary'];
  return ['Daily summary', "What's next?", 'Give me a verse', 'Show my goals'];
}

/* ============================================================
   1. OPTIONAL MINILM SEMANTIC WORKER BRIDGE (VIA NeuralClient)
      INDEXES SEPARATE NAMED COLLECTIONS: verse, story, diary, vault, memory
   ============================================================ */
function ensureNeuralClient() {
  if (neural.client) return neural.client;
  neural.client = new NeuralClient({
    workerUrl: new URL('./ai-worker.js', import.meta.url),
    onStatus(msg) {
      if (!msg) return;
      if (msg.type === 'status' || msg.type === 'progress') {
        neural.state = 'loading';
        neural.ready = false;
        neural.progress = Math.max(neural.progress, Math.min(99, Math.round(Number(msg.progress) || 0)));
        neural.message = msg.message || (msg.file ? `Loading ${msg.file} (${neural.progress}%)...` : `Loading MiniLM (${neural.progress}%)...`);
        notifyNeural();
      } else if (msg.type === 'ready') {
        neural.state = 'ready';
        neural.ready = true;
        neural.progress = 100;
        neural.message = 'Neural Engine ready (all-MiniLM-L6-v2 cached offline)';
        notifyNeural();
        indexLibraryInWorker(activeCtx);
      } else if (msg.type === 'cleared') {
        neural.state = 'idle';
        neural.ready = false;
        neural.progress = 0;
        neural.message = 'Cleared (Lexical Layer 1 active)';
        notifyNeural();
      } else if (msg.type === 'error') {
        neural.state = 'error';
        neural.ready = false;
        neural.message = String(msg.message || 'Could not load neural model (Layer 1 still active)');
        notifyNeural();
      }
    }
  });
  return neural.client;
}

async function indexLibraryInWorker(ctx) {
  if (!neural.client || !neural.ready || !ctx?.db) return;
  try {
    const [verses, stories, diary] = await Promise.all([
      ctx.db.getAll(ctx.STORES.VERSES).catch(() => []),
      ctx.db.getAll(ctx.STORES.STORIES).catch(() => []),
      ctx.db.getAll(ctx.STORES.DIARY_ENTRIES).catch(() => [])
    ]);
    const vaultNotes = window.JonathanModules?.companion?.listVault?.() || [];
    const memories = window.JonathanModules?.companion?.listMemories?.() || [];

    neural.client.index(
      'verse',
      (verses || []).map((v) => ({
        id: v.id,
        text: `${v.reference || ''} ${v.text || ''} ${(v.moodTags || []).join(' ')}`
      }))
    );

    neural.client.index(
      'story',
      (stories || []).map((s) => ({
        id: s.id,
        text: `${s.title || ''} ${s.reference || ''} ${s.takeaway || ''} ${(s.text || '').slice(0, 260)}`
      }))
    );

    neural.client.index(
      'diary',
      (diary || []).map((d) => ({
        id: d.id,
        text: `${d.date || ''} ${d.passage || ''} ${d.message || ''} ${d.prayerNote || d.prayer || ''} ${d.freeWriting || d.notes || ''}`
      }))
    );

    neural.client.index(
      'vault',
      vaultNotes.map((n) => ({
        id: n.id,
        text: `${n.title || ''} ${(n.tags || []).join(' ')} ${n.content || ''}`
      }))
    );

    neural.client.index(
      'memory',
      memories.map((m) => ({
        id: m.id,
        text: `${m.category || ''} ${m.text || ''}`
      }))
    );
  } catch (_) {}
}

function startNeural(ctx) {
  activeCtx = ctx || activeCtx;
  if (neural.ready) {
    indexLibraryInWorker(activeCtx);
    return;
  }
  if (neural.state === 'loading') return;
  try {
    neural.state = 'loading';
    neural.progress = 3;
    neural.message = 'Starting MiniLM-L6-v2 worker...';
    notifyNeural();
    ensureNeuralClient().start();
  } catch (err) {
    neural.state = 'error';
    neural.ready = false;
    neural.message = String(err?.message || 'Could not start worker');
    notifyNeural();
  }
}

function refreshSemanticIndex(ctx) {
  activeCtx = ctx || activeCtx;
  if (neural.ready) indexLibraryInWorker(activeCtx);
}

async function clearNeural() {
  if (neural.client) {
    neural.client.clear();
  } else {
    neural.state = 'idle';
    neural.ready = false;
    neural.progress = 0;
    neural.message = 'Cleared (Lexical Layer 1 active)';
    try {
      if (typeof caches !== 'undefined') {
        const names = await caches.keys();
        for (const n of names) {
          if (/transformers|onnx|huggingface/i.test(n)) await caches.delete(n);
        }
      }
    } catch (_) {}
    try { indexedDB.deleteDatabase('jonathan-neural'); } catch (_) {}
    notifyNeural();
  }
}

/* ============================================================
   2. PRAYER LIST & BIBLE COMPANION HELPERS
   ============================================================ */
const TOPIC_ALIASES = {
  anxiety: ['anxiety', 'anxious', 'worry', 'worried', 'fear', 'afraid', 'stress', 'stressed', 'tension', 'భయం', 'ఆందోళన', 'చింత'],
  peace: ['peace', 'calm', 'rest', 'still', 'శాంతి', 'సమాధానం', 'ప్రశాంతత'],
  strength: ['strength', 'strong', 'weak', 'tired', 'energy', 'courage', 'బలం', 'ధైర్యం', 'అలసట'],
  study: ['study', 'exam', 'wisdom', 'focus', 'knowledge', 'gate', 'చదువు', 'పరీక్ష', 'జ్ఞానం', 'ఏకాగ్రత'],
  sad: ['sad', 'lonely', 'hurt', 'broken', 'cry', 'comfort', 'బాధ', 'ఒంటరితనం', 'దుఃఖం'],
  gratitude: ['thank', 'thanks', 'grateful', 'gratitude', 'praise', 'joy', 'కృతజ్ఞత', 'వందనాలు', 'సంతోషం'],
  guidance: ['guide', 'guidance', 'direction', 'decision', 'path', 'దారి', 'నడిపింపు', 'నిర్ణయం'],
  love: ['love', 'grace', 'mercy', 'forgive', 'ప్రేమ', 'కృప', 'దయ', 'క్షమ']
};

const MOOD_PRAYERS = {
  anxiety: {
    en: '🙏 Lord Jesus, quiet every anxious thought in my heart right now. Remind me that You hold my future and cover me with Your perfect peace that passes all understanding. Amen.',
    te: '🙏 ప్రియమైన యేసు ప్రభువా, ఈ క్షణంలో నా హృదయంలోని భయాన్ని, ఆందోళనను తొలగించుము. నా భవిష్యత్తు నీ చేతుల్లో ఉందని నాకు గుర్తుచేసి, సమస్త జ్ఞానానికి మించిన నీ సమాధానంతో నన్ను నింపుము. ఆమెన్.'
  },
  study: {
    en: '🙏 Heavenly Father, bless my mind with clarity, sharp memory, and steady focus as I study today. Help me work faithfully without pressure, trusting the results in Your hands. Amen.',
    te: '🙏 పరలోకపు తండ్రీ, ఈరోజు నేను చదువుతున్నప్పుడు నా మనసుకు స్పష్టమైన జ్ఞానాన్ని, జ్ఞాపకశక్తిని, స్థిరమైన ఏకాగ్రతను దయచేయుము. ఒత్తిడి లేకుండా నిబద్ధతతో చదివే కృపనిమ్ము. ఆమెన్.'
  },
  strength: {
    en: '🙏 Almighty God, renew my strength today. Lift my spirit where I feel tired, and let Your power work gently through every task ahead of me. Amen.',
    te: '🙏 సర్వశక్తిమంతుడైన దేవా, అలసిపోయిన నా శరీరానికి, మనసుకు నూతన బలాన్ని దయచేయుము. నా ముందున్న ప్రతి పనిలో నీ శక్తి నాకు తోడుగా ఉండును గాక. ఆమెన్.'
  },
  gratitude: {
    en: '🙏 Gracious Father, thank You for Your faithfulness, breath, protection, and every unseen blessing You have poured into my life today. All glory belongs to You. Amen.',
    te: '🙏 కృపగల తండ్రీ, ఈరోజు నువ్వు నాకు అనుగ్రహించిన జీవానికి, కాపుదలకు, ప్రతి ఆశీర్వాదానికి హృదయపూర్వక వందనాలు. సమస్త మహిమ నీకే కలుగును గాక. ఆమెన్.'
  },
  night: {
    en: '🙏 Dear Lord, thank You for carrying me through today. I place every unfinished task and tomorrow’s plans into Your hands. Grant me deep, peaceful rest tonight. Amen.',
    te: '🙏 ప్రియమైన ప్రభువా, ఈరోజంతా నన్ను కాపాడినందుకు వందనాలు. రేపటి ప్రణాళికలన్నింటినీ నీ చేతుల్లో అప్పగిస్తున్నాను. ఈ రాత్రి నాకు ప్రశాంతమైన నిద్రను దయచేయుము. ఆమెన్.'
  },
  default: {
    en: '🙏 Dear Lord, fill this moment with Your peace, sharpen my mind, and guide every step I take today. Amen.',
    te: '🙏 ప్రియమైన ప్రభువా, ఈ క్షణంలో నాకు శాంతిని, స్పష్టమైన జ్ఞానాన్ని, బలాన్ని దయచేయుము. నా ప్రతి అడుగును నీవే నడిపించుము. ఆమెన్.'
  }
};

function detectTopicKey(text) {
  const lower = String(text || '').toLowerCase();
  for (const [topic, words] of Object.entries(TOPIC_ALIASES)) {
    if (words.some((w) => lower.includes(w))) return topic;
  }
  return '';
}

function readPrayers() {
  const list = readJsonLS(PRAYERS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function writePrayers(list) {
  writeJsonLS(PRAYERS_KEY, list);
}

async function addPrayerRequest(rawText, ctx) {
  const clean = String(rawText || '').trim();
  if (!clean) return null;
  const list = readPrayers();
  const todayStr = toLocalDateStr();
  const item = {
    id: ctx?.db?.generateId ? ctx.db.generateId('prayer') : `prayer_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: clean,
    category: 'Personal',
    notes: '',
    status: 'active',
    prayedCount: 0,
    lastPrayedDate: '',
    createdDate: todayStr,
    answeredDate: '',
    testimony: ''
  };
  list.unshift(item);
  writePrayers(list);
  if (ctx?.refreshData) await ctx.refreshData();
  if (ctx?.rerender) ctx.rerender();
  return item;
}

async function markPrayerAnswered(query, ctx) {
  const q = String(query || '').toLowerCase().trim();
  const list = readPrayers();
  const idx = list.findIndex((p) => !isPrayerAnswered(p) && `${p.title || ''} ${p.text || ''} ${p.notes || ''}`.toLowerCase().includes(q));
  if (idx === -1) return null;
  const todayStr = toLocalDateStr();
  list[idx] = {
    ...list[idx],
    title: list[idx].title || list[idx].text || 'Prayer',
    status: 'answered',
    answered: true,
    answeredDate: todayStr
  };
  writePrayers(list);
  if (ctx?.refreshData) await ctx.refreshData();
  if (ctx?.rerender) ctx.rerender();
  return list[idx];
}

async function findBestVerse(ctx, { topic = '', query = '', isTe = false } = {}) {
  const all = ctx?.db ? await ctx.db.getAll(ctx.STORES.VERSES).catch(() => []) : [];
  let pool = (all || []).filter((v) => (v.lang === 'te') === Boolean(isTe));
  if (!pool.length) pool = all || [];
  if (!pool.length) {
    return isTe
      ? { reference: 'కీర్తనలు 23:1', text: 'యెహోవా నా కాపరి; నాకు లేమి కలుగదు.' }
      : { reference: 'Psalm 23:1 (KJV)', text: 'The LORD is my shepherd; I shall not want.' };
  }

  const searchTerms = [];
  if (topic && TOPIC_ALIASES[topic]) searchTerms.push(...TOPIC_ALIASES[topic]);
  else if (topic) searchTerms.push(String(topic).toLowerCase());
  if (query) {
    String(query)
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .forEach((w) => searchTerms.push(w));
  }

  if (searchTerms.length) {
    const scored = pool
      .map((v) => {
        const hay = `${v.reference || ''} ${v.text || ''} ${(v.moodTags || []).join(' ')} ${(v.keywords || []).join(' ')}`.toLowerCase();
        let score = 0;
        for (const t of searchTerms) {
          if (hay.includes(t)) score += 1;
        }
        return { v, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);

    if (scored.length) {
      const topSlice = scored.slice(0, Math.min(4, scored.length));
      return topSlice[Math.floor(Math.random() * topSlice.length)].v;
    }

    // MiniLM semantic fallback when lexical finds no direct match
    if (neural.ready && neural.client && (query || topic)) {
      const sem = await neural.client.search('verse', query || topic, 3, 3500);
      if (Array.isArray(sem) && sem.length && sem[0].score >= 0.3) {
        const hit = all.find((x) => x.id === sem[0].id);
        if (hit) return hit;
      }
    }
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

async function findBestStory(ctx, { query = '', isTe = false } = {}) {
  const all = ctx?.db ? await ctx.db.getAll(ctx.STORES.STORIES).catch(() => []) : [];
  let pool = (all || []).filter((s) => (s.lang === 'te') === Boolean(isTe));
  if (!pool.length) pool = all || [];
  if (!pool.length) return null;

  if (query) {
    const q = String(query).toLowerCase().trim();
    const hit = pool.find((s) => `${s.title || ''} ${s.reference || ''} ${s.takeaway || ''} ${(s.moodTags || []).join(' ')}`.toLowerCase().includes(q));
    if (hit) return hit;
    if (neural.ready && neural.client) {
      const sem = await neural.client.search('story', q, 2, 3500);
      if (Array.isArray(sem) && sem.length && sem[0].score >= 0.3) {
        const semHit = all.find((x) => x.id === sem[0].id);
        if (semHit) return semHit;
      }
    }
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

/* ============================================================
   3. SCHEDULE ASSISTANT & ENHANCED DIARY SEARCH HELPERS
   ============================================================ */
function getSlotsForDate(ctx, dateObj = new Date()) {
  const slots = Array.isArray(ctx?.slots) ? ctx.slots : [];
  const dayKey = WEEKDAYS[dateObj.getDay()];
  return slots
    .filter((s) => Array.isArray(s.repeatDays) && s.repeatDays.includes(dayKey) && s.startTime)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

function getTodaysSlots(ctx) {
  return getSlotsForDate(ctx, new Date());
}

function buildWhatsNextReply(ctx, isTe) {
  const todays = getTodaysSlots(ctx);
  if (!todays.length) {
    return isTe
      ? '📅 ఈరోజు మీ షెడ్యూల్‌లో ఇంకా స్లాట్లు లేవు. Today ట్యాబ్‌లో కొత్త స్లాట్ యాడ్ చేయండి లేదా “4 pm కి Study స్లాట్ పెట్టు” అని చెప్పండి.'
      : '📅 You have no routine slots scheduled for today yet. Tap + New Slot in Today or say “Add slot Study at 4 pm”.';
  }
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  let currentSlot = null;
  let nextSlot = null;

  for (const s of todays) {
    const { start: st, end: en } = getSlotSpanMinutes(s);
    const inCurrent =
      (nowMins >= st && nowMins < en) ||
      (en > 1440 && nowMins < en - 1440);
    if (inCurrent) {
      const minsLeft = nowMins >= st ? en - nowMins : (en - 1440) - nowMins;
      currentSlot = { slot: s, minsLeft: Math.max(1, minsLeft) };
    } else if (nowMins < st && !nextSlot) {
      nextSlot = { slot: s, minsUntil: st - nowMins };
    }
  }

  const lines = [];
  if (currentSlot) {
    lines.push(
      isTe
        ? `🟢 ఇప్పుడు జరుగుతోంది: ${currentSlot.slot.name} (${formatTime12h(currentSlot.slot.startTime)} — ఇంకా ${formatDurationShort(currentSlot.minsLeft, true)} మిగిలింది)`
        : `🟢 Happening right now: ${currentSlot.slot.name} (${formatTime12h(currentSlot.slot.startTime)} — ${formatDurationShort(currentSlot.minsLeft)} left)`
    );
  }
  if (nextSlot) {
    lines.push(
      isTe
        ? `⏭️ తర్వాతి స్లాట్: ${nextSlot.slot.name} — ${formatTime12h(nextSlot.slot.startTime)} (${formatDurationShort(nextSlot.minsUntil, true)} లో మొదలవుతుంది)`
        : `⏭️ Up next: ${nextSlot.slot.name} at ${formatTime12h(nextSlot.slot.startTime)} (starts in ${formatDurationShort(nextSlot.minsUntil)})`
    );
  }
  if (!currentSlot && !nextSlot) {
    return isTe
      ? '🌙 ఈరోజు షెడ్యూల్ చేసిన స్లాట్లన్నీ పూర్తయ్యాయి! ప్రశాంతంగా విశ్రాంతి తీసుకోండి.'
      : '🌙 All of your scheduled slots for today are done! Great work — take a peaceful rest.';
  }
  return lines.join('\n');
}

function buildFreeTimeReply(ctx, isTe) {
  const todays = getTodaysSlots(ctx);
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const dayStart = Math.max(nowMins, 6 * 60);
  const dayEnd = 22 * 60;

  if (dayStart >= dayEnd) {
    return isTe
      ? '🌙 ఇప్పటికే రాత్రి 10 దాటింది — ఇప్పుడు విశ్రాంతి తీసుకునే సమయం!'
      : '🌙 It is already past 10:00 PM — time to wind down and rest!';
  }

  const busy = todays
    .map((s) => {
      const span = getSlotSpanMinutes(s);
      return { start: span.start, end: Math.min(1440, span.end) };
    })
    .filter((b) => b.end > dayStart && b.start < dayEnd)
    .sort((a, b) => a.start - b.start);

  const gaps = [];
  let cursor = dayStart;
  for (const b of busy) {
    if (b.start - cursor >= 25) {
      gaps.push({ start: cursor, end: b.start, dur: b.start - cursor });
    }
    cursor = Math.max(cursor, b.end);
  }
  if (dayEnd - cursor >= 25) {
    gaps.push({ start: cursor, end: dayEnd, dur: dayEnd - cursor });
  }

  if (!gaps.length) {
    return isTe
      ? '📅 ఈరోజు రాత్రి 10 గంటల వరకు మీ షెడ్యూల్ పూర్తిగా నిండి ఉంది!'
      : '📅 Your schedule is packed all the way until 10:00 PM today!';
  }

  const lines = gaps
    .slice(0, 5)
    .map((g) => `• ${minsToTime12h(g.start)} – ${minsToTime12h(g.end)} (${formatDurationShort(g.dur, isTe)})`)
    .join('\n');
  return isTe
    ? `🕒 ఈరోజు మీకు అందుబాటులో ఉన్న ఖాళీ సమయాలు:\n${lines}`
    : `🕒 Your open free-time windows left today:\n${lines}`;
}

function buildRemainingSlotsReply(ctx, isTe) {
  const todays = getTodaysSlots(ctx);
  const todayStr = toLocalDateStr();
  const checksMap = readJsonLS(SLOT_CHECKS_KEY, {});
  const doneIds = new Set(Array.isArray(checksMap[todayStr]) ? checksMap[todayStr] : []);
  const remaining = todays.filter((s) => !doneIds.has(s.id));

  if (!todays.length) {
    return isTe ? '📅 ఈరోజు స్లాట్లు ఏవీ షెడ్యూల్ చేయలేదు.' : '📅 No slots are scheduled for today.';
  }
  if (!remaining.length) {
    return isTe
      ? `🎉 అద్భుతం! ఈరోజు ఉన్న ${todays.length} స్లాట్లన్నీ పూర్తి చేశారు!`
      : `🎉 Amazing! You have completed all ${todays.length} slots scheduled for today!`;
  }
  const lines = remaining.slice(0, 7).map((s) => `• ${formatTime12h(s.startTime)} — ${s.name}`).join('\n');
  return isTe
    ? `📋 ఈరోజు ఇంకా పూర్తి చేయాల్సిన స్లాట్లు (${remaining.length}/${todays.length}):\n${lines}`
    : `📋 Remaining uncompleted slots today (${remaining.length}/${todays.length}):\n${lines}`;
}

async function performEnhancedDiarySearch(ctx, rawQuery, isTe) {
  if (!ctx?.db) return null;
  const all = (await ctx.db.getAll(ctx.STORES.DIARY_ENTRIES).catch(() => [])) || [];
  if (!all.length) {
    return isTe
      ? '📖 మీ డైరీ బుక్‌లో ఇంకా ఎంట్రీలు లేవు. Diary ట్యాబ్‌లో 🎙️ Dictate నొక్కి మీ మొదటి ఎంట్రీ సేవ్ చేయండి!'
      : '📖 Your Diary Book has no entries yet. Open Diary → 🎙️ Dictate to save your first reflection!';
  }

  const q = String(rawQuery || '').trim();
  const lower = q.toLowerCase();
  const now = new Date();
  let hits = [];
  let label = q;

  if (/^(today|ఈరోజు)$/i.test(lower)) {
    const ds = toLocalDateStr(now);
    hits = all.filter((e) => e.date === ds);
    label = isTe ? 'ఈరోజు' : 'today';
  } else if (/^(yesterday|నిన్న)$/i.test(lower)) {
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const ds = toLocalDateStr(y);
    hits = all.filter((e) => e.date === ds);
    label = isTe ? 'నిన్న' : 'yesterday';
  } else if (/^(last week|this week|past 7 days|ఈ వారం|గత వారం)$/i.test(lower)) {
    const valid = new Set();
    for (let i = 0; i < 7; i++) {
      valid.add(toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
    }
    hits = all.filter((e) => valid.has(e.date));
    label = isTe ? 'గత 7 రోజులు' : 'the last 7 days';
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(lower)) {
    hits = all.filter((e) => e.date === lower);
  } else if (lower) {
    const words = lower.split(/\s+/).filter((w) => w.length > 1);
    hits = all.filter((e) => {
      const hay = `${e.date || ''} ${e.passage || ''} ${e.message || ''} ${e.prayerNote || e.prayer || ''} ${e.freeWriting || e.notes || ''}`.toLowerCase();
      if (hay.includes(lower)) return true;
      return words.length > 1 && words.every((w) => hay.includes(w));
    });

    // MiniLM semantic diary boost
    if (neural.ready && neural.client && hits.length < 2) {
      const sem = await neural.client.search('diary', q, 3, 3500);
      if (Array.isArray(sem)) {
        sem.forEach((r) => {
          if (r.score >= 0.32) {
            const found = all.find((x) => x.id === r.id);
            if (found && !hits.some((h) => h.id === found.id)) hits.push(found);
          }
        });
      }
    }
  } else {
    hits = [...all].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 3);
    label = isTe ? 'ఇటీవలి ఎంట్రీలు' : 'recent entries';
  }

  hits.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  if (!hits.length) {
    return isTe
      ? `📖 “${label}” కి సరిపోయే డైరీ ఎంట్రీలు ఏవీ దొరకలేదు.`
      : `📖 I didn't find any diary entries matching “${label}”.`;
  }

  const lines = hits
    .slice(0, 4)
    .map((e) => {
      const head = e.passage ? `${e.date} (${e.passage})` : e.date || 'Entry';
      const body = (e.message || e.prayerNote || e.prayer || e.freeWriting || e.notes || '').trim().slice(0, 110);
      return `• ${head}: ${body}`;
    })
    .join('\n');

  return isTe
    ? `📖 డైరీలో ${hits.length} ఎంట్రీ${hits.length > 1 ? 'లు' : ''} దొరికాయి (${label}):\n${lines}`
    : `📖 Found ${hits.length} diary ${hits.length === 1 ? 'entry' : 'entries'} (${label}):\n${lines}`;
}

/* ============================================================
   4. FULL ACTION EXECUTOR FOR JONATHAN-BRAIN.JS (ALL 28 INTENT ACTIONS)
   ============================================================ */
function buildAppActions() {
  const actions = {
    getUserName() {
      return window.JonathanModules?.voice?.getDisplayName?.() || 'friend';
    },
    isTeluguMode() {
      return Boolean(window.JonathanLang?.isTeluguContent?.());
    },

    /* --- ALARMS --- */
    async setAlarm(o = {}) {
      const ctx = activeCtx;
      const time = normalizeTime24(o.time, '06:00');
      const [h] = time.split(':').map(Number);
      const defaultLabel = h >= 4 && h < 11 ? 'Morning Wake Up' : 'Alarm';
      const label = (o.label || '').trim() || defaultLabel;
      const repeatDays = normalizeRepeatDays(o.repeatDays || o.repeat, [...WEEKDAYS]);
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      try {
        const list = readJsonLS(ALARMS_KEY, []);
        const arr = Array.isArray(list) ? list : [];
        const nowIso = new Date().toISOString();
        arr.push({
          id: ctx?.db?.generateId ? ctx.db.generateId('alarm') : `alarm_${Date.now()}`,
          label,
          time,
          repeatDays,
          enabled: true,
          challenge: o.challenge || 'math',
          difficulty: o.difficulty || 'medium',
          ringtoneMediaId: '',
          createdAt: nowIso,
          updatedAt: nowIso
        });
        writeJsonLS(ALARMS_KEY, arr);
        if (ctx?.refreshData) await ctx.refreshData();
        if (ctx?.rerender) ctx.rerender();
        return {
          ok: true,
          say: isTe
            ? `⏰ అయిపోయింది! ${formatTime12h(time)} కి “${label}” అలారం సెట్ చేశాను.`
            : `⏰ Done! I set "${label}" for ${formatTime12h(time)}.`
        };
      } catch (_) {
        return { ok: false };
      }
    },

    async listAlarms(o = {}) {
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const list = readJsonLS(ALARMS_KEY, []);
      const active = Array.isArray(list) ? list.filter((a) => a.enabled) : [];
      if (!active.length) {
        return {
          ok: true,
          say: isTe ? '⏰ ప్రస్తుతం యాక్టివ్ అలారాలు ఏవీ లేవు.' : '⏰ You have no active alarms right now.'
        };
      }
      const lines = active.map((a) => `• ${formatTime12h(a.time)} — ${a.label || 'Alarm'}`).join('\n');
      return {
        ok: true,
        say: isTe ? `⏰ మీ యాక్టివ్ అలారాలు:\n${lines}` : `⏰ Your active alarms:\n${lines}`
      };
    },

    async cancelAlarm(o = {}) {
      const ctx = activeCtx;
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const list = readJsonLS(ALARMS_KEY, []);
      if (!Array.isArray(list) || !list.length) {
        return { ok: true, say: isTe ? '⏰ రద్దు చేయడానికి అలారాలు ఏవీ లేవు.' : '⏰ You have no alarms to cancel.' };
      }
      const targetTime = o.time ? normalizeTime24(o.time, '') : '';
      const removeAll = /\ball\b/i.test(String(o.raw || ''));
      let next = list;
      let removedCount = 0;

      if (removeAll) {
        removedCount = list.length;
        next = [];
      } else if (targetTime) {
        next = list.filter((a) => a.time !== targetTime);
        removedCount = list.length - next.length;
      } else {
        const idx = list.findIndex((a) => a.enabled);
        if (idx >= 0) {
          next = list.filter((_, i) => i !== idx);
          removedCount = 1;
        }
      }

      if (!removedCount) {
        return {
          ok: false,
          say: targetTime
            ? `I couldn't find an alarm set for ${formatTime12h(targetTime)}.`
            : "I couldn't find an active alarm to cancel."
        };
      }
      writeJsonLS(ALARMS_KEY, next);
      if (ctx?.refreshData) await ctx.refreshData();
      if (ctx?.rerender) ctx.rerender();
      return {
        ok: true,
        say: removeAll
          ? `⏰ Cancelled all ${removedCount} alarms.`
          : `⏰ Cancelled ${removedCount === 1 ? 'your alarm' : `${removedCount} alarms`}${targetTime ? ` at ${formatTime12h(targetTime)}` : ''}.`
      };
    },

    /* --- SCHEDULE & PROGRESS --- */
    async addScheduleSlot(o = {}) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const nowIso = new Date().toISOString();
      const startTime = normalizeTime24(o.time || o.startTime, '08:00');
      const endTime = normalizeTime24(o.endTime, '');
      const repeatDays = normalizeRepeatDays(o.repeatDays || o.repeat, [...WEEKDAYS]);
      const rec = {
        id: ctx.db.generateId('slot'),
        name: (o.name || o.label || 'Routine Slot').trim(),
        startTime,
        endTime,
        repeatDays,
        notes: o.notes || '',
        flags: { alarm: false, diary: false, timer: true, fullScreenReminder: o.fullScreenReminder !== false },
        alarmConfig: { challenge: 'math', difficulty: 'medium', ringtoneMediaId: '' },
        reminderConfig: { soundType: 'ringtone', ringtoneMediaId: '' },
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await ctx.db.put(ctx.STORES.SLOTS, rec);
      if (ctx.refreshData) await ctx.refreshData();
      if (ctx.rerender) ctx.rerender();
      return {
        ok: true,
        say: isTe
          ? `📅 ${formatTime12h(rec.startTime)} కి “${rec.name}” స్లాట్‌ను (Full-Screen Ring తో) షెడ్యూల్‌లో యాడ్ చేశాను!`
          : `📅 Added "${rec.name}" at ${formatTime12h(rec.startTime)} to your schedule (with Full-Screen Ring enabled).`
      };
    },

    async showSchedule(o = {}) {
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const targetDate = o.date instanceof Date ? o.date : new Date();
      const slots = getSlotsForDate(activeCtx, targetDate);
      const dayLabel = toLocalDateStr(targetDate) === toLocalDateStr(new Date())
        ? (isTe ? 'ఈరోజు' : 'today')
        : targetDate.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
      if (!slots.length) {
        return {
          ok: true,
          say: isTe ? `📅 ${dayLabel} మీ షెడ్యూల్‌లో స్లాట్లు ఏవీ లేవు.` : `📅 Your schedule has no slots for ${dayLabel}.`
        };
      }
      const lines = slots.slice(0, 8).map((s) => `• ${formatTime12h(s.startTime)} — ${s.name}`).join('\n');
      return {
        ok: true,
        say: isTe ? `📅 ${dayLabel} మీ షెడ్యూల్:\n${lines}` : `📅 Here is your schedule for ${dayLabel}:\n${lines}`
      };
    },

    async removeScheduleSlot(o = {}) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const slots = Array.isArray(ctx.slots) ? ctx.slots : [];
      const targetLabel = String(o.label || '').toLowerCase().trim();
      const targetTime = o.time ? normalizeTime24(o.time, '') : '';
      const hit = slots.find((s) => {
        if (targetLabel && (s.name || '').toLowerCase().includes(targetLabel)) return true;
        if (targetTime && s.startTime === targetTime) return true;
        return false;
      });
      if (!hit) {
        return { ok: false, say: "I couldn't find that slot in your schedule." };
      }
      await ctx.db.delete(ctx.STORES.SLOTS, hit.id);
      const attachments = await ctx.db.getByIndex(ctx.STORES.SLOT_ATTACHMENTS, 'by_slot', hit.id).catch(() => []);
      for (const att of attachments || []) {
        await ctx.db.delete(ctx.STORES.SLOT_ATTACHMENTS, att.id);
      }
      if (ctx.refreshData) await ctx.refreshData();
      if (ctx.rerender) ctx.rerender();
      return { ok: true, say: `🗑️ Removed "${hit.name}" from your schedule.` };
    },

    async checkProgress() {
      const comp = window.JonathanModules?.companion;
      if (comp?.buildSpokenSummaryText) {
        return { ok: true, say: `📊 ${comp.buildSpokenSummaryText('today', activeCtx)}` };
      }
      return { ok: true, say: buildRemainingSlotsReply(activeCtx, detectTelugu('')) };
    },

    /* --- PRAYER, BIBLE, DIARY, JOKES --- */
    async startPrayer() {
      if (activeCtx?.openPrayerList) activeCtx.openPrayerList();
      const r = await actions.prayForMe({});
      return { ok: true, say: `Opened your Prayer List.\n\n${r.say}` };
    },

    async startBibleReading() {
      if (activeCtx?.switchTab) activeCtx.switchTab('word');
      return { ok: true };
    },

    async writeDiary() {
      if (window.JonathanModules?.diary?.openWriteForm) {
        window.JonathanModules.diary.openWriteForm();
      }
      if (activeCtx?.openDiaryBook) activeCtx.openDiaryBook();
      else if (activeCtx?.switchTab) activeCtx.switchTab('diary');
      return { ok: true };
    },

    async openDiary(o = {}) {
      if (o.date && window.JonathanModules?.diary?.openDate) {
        window.JonathanModules.diary.openDate(toLocalDateStr(o.date));
      }
      if (activeCtx?.openDiaryBook) activeCtx.openDiaryBook();
      else if (activeCtx?.switchTab) activeCtx.switchTab('diary');
      return { ok: true };
    },

    async addDiaryEntry(o = {}) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const now = new Date();
      const nowIso = now.toISOString();
      const rec = {
        id: ctx.db.generateId('diary'),
        date: toLocalDateStr(now),
        time: toLocalTimeStr(now),
        passage: o.passage || '',
        message: o.text || o.message || '',
        prayerNote: o.prayerNote || o.prayer || '',
        freeWriting: o.freeWriting || o.notes || '',
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await ctx.db.put(ctx.STORES.DIARY_ENTRIES, rec);
      if (ctx.refreshData) await ctx.refreshData();
      if (ctx.rerender) ctx.rerender();
      return {
        ok: true,
        say: isTe ? '📖 మీ డైరీ బుక్‌లో సేవ్ చేశాను!' : '📖 Saved that to your Diary Book!'
      };
    },

    async searchDiary(o = {}) {
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const q = o.keyword || o.query || (o.date ? toLocalDateStr(o.date) : '');
      const reply = await performEnhancedDiarySearch(activeCtx, q, isTe);
      return { ok: true, say: reply || '' };
    },

    async getVerse(o = {}) {
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const v = await findBestVerse(activeCtx, { topic: o.mood || '', query: o.topic || '', isTe });
      sessionCtx.lastVerse = v;
      // Return data so jonathan-intents.js can combine mood empathy + verse cleanly
      return {
        ok: true,
        data: { text: v.text, ref: v.reference }
      };
    },

    async tellStory(o = {}) {
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const st = await findBestStory(activeCtx, { query: o.topic || o.raw || '', isTe });
      if (!st) {
        return {
          ok: true,
          say: isTe
            ? '📖 బైబిల్ కథలన్నీ చదవడానికి Word ట్యాబ్ ఓపెన్ చేయండి.'
            : '📖 Open the Word tab to explore all built-in English & Telugu Bible stories.'
        };
      }
      return {
        ok: true,
        data: {
          title: st.title,
          ref: st.reference || '',
          text: String(st.text || '').slice(0, 600),
          takeaway: st.takeaway || ''
        }
      };
    },

    async tellJoke(o = {}) {
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const ext = window.JonathanContent?.getJokes?.(isTe ? 'te' : 'en');
      if (Array.isArray(ext) && ext.length) {
        const pick = ext[Math.floor(Math.random() * ext.length)];
        return { ok: true, say: `😄 ${typeof pick === 'string' ? pick : pick.text}` };
      }
      const fallback = isTe
        ? [
            'ఒక స్టూడెంట్ అలారం పెట్టి మళ్లీ ఆపేశాడు... ఎందుకంటే "కలలోనే రివిజన్ పూర్తి చేద్దాం" అనుకున్నాడట!',
            'ఎలక్ట్రికల్ ఇంజనీర్ ఎప్పుడూ ఎందుకు ప్రశాంతంగా ఉంటాడు? ఎందుకంటే అతనికి గ్రౌండింగ్ బాగా తెలుసు కాబట్టి!',
            'మొబైల్ బ్యాటరీ 1% లో ఉన్నప్పుడు మనిషి పరుగెత్తే వేగం ముందు ఏ రన్నర్ కూడా నిలబడలేడు!'
          ]
        : [
            'Why did the electrical engineer stay calm during the storm? Because he knew how to stay grounded!',
            'Why did Noah bring two mosquitoes on the ark? Honestly, I still wonder too!',
            'What kind of car did the apostles drive? A Honda — because they were all in one Accord!'
          ];
      return { ok: true, say: `😄 ${fallback[Math.floor(Math.random() * fallback.length)]}` };
    },

    async studyPep(o = {}) {
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const name = actions.getUserName();
      const ext = window.JonathanContent?.getStudyPep?.(isTe ? 'te' : 'en');
      if (Array.isArray(ext) && ext.length) {
        const pick = ext[Math.floor(Math.random() * ext.length)];
        const txt = typeof pick === 'string' ? pick : pick.text;
        return { ok: true, say: `📚 ${String(txt || '').replace(/\{name\}/g, name)}` };
      }
      return {
        ok: true,
        say: isTe
          ? `📚 ${name}, ఈరోజే మొత్తం సిలబస్ పూర్తి చేయాల్సిన అవసరం లేదు — ముందు ఈ 25 నిమిషాలు పూర్తి ఏకాగ్రతతో చదువు!`
          : `📚 You don't have to finish the whole syllabus today, ${name}. Just win the next 25 minutes — consistency beats intensity!`
      };
    },

    async prayForMe(o = {}) {
      const isTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const topic = o.topic || detectTopicKey(o.raw || '');
      if (topic && MOOD_PRAYERS[topic]) {
        return { ok: true, say: MOOD_PRAYERS[topic][isTe ? 'te' : 'en'] };
      }
      const ext = window.JonathanContent?.getShortPrayers?.(isTe ? 'te' : 'en');
      if (Array.isArray(ext) && ext.length) {
        const p = ext[Math.floor(Math.random() * ext.length)];
        const name = actions.getUserName();
        const txt = String(typeof p === 'string' ? p : p.text).replace(/\{name\}/g, name);
        return { ok: true, say: `🙏 ${txt}` };
      }
      return { ok: true, say: MOOD_PRAYERS.default[isTe ? 'te' : 'en'] };
    },

    /* --- EXERCISE, FOCUS, TIMERS, SONGS --- */
    async showExercise() {
      const ctx = activeCtx;
      const slots = Array.isArray(ctx?.slots) ? ctx.slots : [];
      const exSlot = slots.find((s) => /exercise|workout|walk|stretch|gym/i.test(s.name || ''));
      if (exSlot && window.JonathanModules?.media?.openFocusMode) {
        window.JonathanModules.media.openFocusMode(exSlot.id, ctx);
        return { ok: true, say: `🏃 Opening Focus Mode for "${exSlot.name}"!` };
      }
      if (ctx?.switchTab) ctx.switchTab('media');
      return { ok: true };
    },

    async openFocusMode() {
      const ctx = activeCtx;
      const todays = getTodaysSlots(ctx);
      const target = todays[0] || (ctx?.slots || [])[0];
      if (!target) {
        return { ok: false, say: 'Create a routine slot in Today first so I can open Focus Mode for it.' };
      }
      if (window.JonathanModules?.media?.openFocusMode) {
        window.JonathanModules.media.openFocusMode(target.id, ctx);
        return { ok: true, say: `🎯 Opening Full-Screen Focus Mode for "${target.name}"!` };
      }
      return { ok: false };
    },

    async startTimer(o = {}) {
      const ctx = activeCtx;
      const slots = Array.isArray(ctx?.slots) ? ctx.slots : [];
      const wanted = String(o.label || o.activity || 'study').toLowerCase();
      const match =
        slots.find((s) => (s.name || '').toLowerCase().includes(wanted)) ||
        slots.find((s) => s.flags?.timer) ||
        slots[0];
      if (!match) {
        return { ok: false, say: 'Create a routine slot first so I can start a timer for it.' };
      }
      if (window.JonathanModules?.timer?.startForSlot) {
        window.JonathanModules.timer.startForSlot(match, ctx);
        return { ok: true, say: `⏱️ Started timer for "${match.name}". Stay focused!` };
      }
      return { ok: false };
    },

    async stopTimer() {
      const ctx = activeCtx;
      if (window.JonathanModules?.timer?.stopAndSave) {
        const saved = await window.JonathanModules.timer.stopAndSave(ctx);
        if (!saved) return { ok: false, say: 'No timer is running right now.' };
        const mins = Math.max(1, Math.round((saved.duration || 0) / 60));
        return { ok: true, data: { minutes: mins } };
      }
      return { ok: false };
    },

    async studyHistory() {
      const ctx = activeCtx;
      if (ctx?.openTimerHistory) ctx.openTimerHistory();
      const comp = window.JonathanModules?.companion;
      if (comp?.computeSummary) {
        const t = comp.computeSummary('today', ctx);
        const w = comp.computeSummary('week', ctx);
        return {
          ok: true,
          data: {
            summary: `⏱️ Focus time: ${formatDurationShort(t.totalFocusMins)} today (${t.sessionsCount} sessions) and ${formatDurationShort(w.totalFocusMins)} over the last 7 days.`
          }
        };
      }
      return { ok: true };
    },

    async playSong(o = {}) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const allMedia = (await ctx.db.getAll(ctx.STORES.MEDIA_LIBRARY).catch(() => [])) || [];
      const songs = allMedia.filter((m) => m.type === 'song' || String(m.mimeType || '').startsWith('audio/'));
      if (!songs.length) {
        return { ok: false, say: '🎵 Your Media Library has no songs yet. Add a song in the Media tab first!' };
      }
      const q = String(o.query || '').toLowerCase().trim();
      const pick = (q && songs.find((s) => (s.title || '').toLowerCase().includes(q))) || songs[0];
      if (window.JonathanAudio?.playSong) {
        window.JonathanAudio.playSong(pick, songs);
        return { ok: true, say: `🎵 Playing "${pick.title}".` };
      }
      return { ok: false };
    },

    async stopSong() {
      if (window.JonathanAudio?.stopAndHide) {
        window.JonathanAudio.stopAndHide();
        return { ok: true };
      }
      return { ok: false };
    },

    /* --- DATA & SETTINGS --- */
    async exportBackup() {
      const ctx = activeCtx;
      if (window.JonathanModules?.tools?.exportBackupJson && ctx) {
        await window.JonathanModules.tools.exportBackupJson(ctx);
        return { ok: true };
      }
      if (ctx?.openSystemSettings) ctx.openSystemSettings();
      return { ok: true };
    },

    async importBackup() {
      if (activeCtx?.openSystemSettings) activeCtx.openSystemSettings();
      return { ok: true, say: 'Opened System Settings — tap "📥 Restore Backup" to choose your JSON file.' };
    },

    async setVoice(o = {}) {
      const on = Boolean(o.on);
      if (window.JonathanModules?.voice?.setVoiceRepliesEnabled) {
        window.JonathanModules.voice.setVoiceRepliesEnabled(on);
      } else {
        try { localStorage.setItem('jonathan_voice_reply_enabled_v1', on ? '1' : '0'); } catch (_) {}
      }
      if (!on && window.JonathanModules?.voice?.stopSpeaking) {
        window.JonathanModules.voice.stopSpeaking();
      }
      return { ok: true };
    },

    async setName(o = {}) {
      const nm = String(o.name || '').trim();
      if (!nm) return { ok: false };
      if (window.JonathanModules?.voice?.setName) {
        window.JonathanModules.voice.setName(nm);
      }
      if (activeCtx?.rerender) activeCtx.rerender();
      return { ok: true };
    },

    async openTab(tabId) {
      if (activeCtx?.switchTab) activeCtx.switchTab(tabId);
      return { ok: true };
    }
  };

  // Internal convenience aliases
  actions.addSlot = actions.addScheduleSlot;
  actions.listSchedule = actions.showSchedule;
  actions.getStory = actions.tellStory;
  actions.getJoke = actions.tellJoke;
  actions.getPrayer = actions.prayForMe;
  return actions;
}

function ensureBrainCore() {
  if (!brainInstance) {
    brainInstance = createJonathan({
      actions: buildAppActions(),
      neural: ensureNeuralClient(),
      userName: window.JonathanModules?.voice?.getDisplayName?.() || null
    });
  } else {
    const nm = window.JonathanModules?.voice?.getDisplayName?.();
    if (nm && nm !== 'friend') brainInstance.setName(nm);
  }
  return brainInstance;
}

/* ============================================================
   5. v3.5 BILINGUAL COMPANION INTENTS
      (MEMORY, GOALS, SUMMARIES, VAULT, BIBLE, PRAYER, SCHEDULE, DIARY)
   ============================================================ */
async function handleUpgradedIntents(rawText, ctx) {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();
  const isTe = detectTelugu(text);
  const comp = window.JonathanModules?.companion;
  const actions = buildAppActions();

  /* --- A) CONTEXTUAL FOLLOW-UPS --- */
  if (/^(remember that|save that to memory|keep that in mind|దీన్ని గుర్తుంచుకో|అది గుర్తుంచుకో)\b/i.test(lower) && sessionCtx.lastBotReply && comp) {
    comp.addMemory(sessionCtx.lastBotReply.slice(0, 220), 'personal', false);
    refreshSemanticIndex(ctx);
    return {
      intent: 'memory_save',
      reply: isTe
        ? '🧠 సరే! నా మునుపటి మాటను మీ లోకల్ మెమరీలో భద్రపరిచాను.'
        : '🧠 Got it — I saved my previous note into your private Local Memory.',
      quickReplies: getQuickChips(isTe)
    };
  }

  if (/^(save (that|this)( verse)? to (my )?vault|save that note|దీన్ని వాల్ట్‌లో సేవ్ చేయి)\b/i.test(lower) && sessionCtx.lastBotReply && comp) {
    comp.saveVaultNote({
      title: sessionCtx.lastVerse?.reference || `Saved from Jonathan (${toLocalDateStr()})`,
      content: sessionCtx.lastBotReply,
      category: sessionCtx.lastVerse ? 'bible' : 'life',
      tags: ['jonathan']
    });
    refreshSemanticIndex(ctx);
    return {
      intent: 'vault_save',
      reply: isTe
        ? '📚 దాన్ని నేరుగా మీ నాలెడ్జ్ వాల్ట్‌లో సేవ్ చేశాను!'
        : '📚 Saved that straight into your Knowledge Vault!',
      quickReplies: getQuickChips(isTe)
    };
  }

  if (/^(save (that|this)( verse)? to (my )?diary|log that to diary|దీన్ని డైరీలో సేవ్ చేయి)\b/i.test(lower) && sessionCtx.lastBotReply) {
    const r = await actions.addDiaryEntry({
      passage: sessionCtx.lastVerse?.reference || '',
      text: sessionCtx.lastBotReply,
      telugu: isTe
    });
    return {
      intent: 'diary_save',
      reply: r.say,
      quickReplies: getQuickChips(isTe, 'bible')
    };
  }

  /* --- B) LOCAL MEMORY --- */
  const memSaveMatch = text.match(/^(?:please\s+)?(?:remember(?:\s+that)?|don'?t\s+forget(?:\s+that)?|note\s+in\s+memory(?:\s+that)?|గుర్తుంచుకో|గుర్తుపెట్టుకో|gurtunchuko|gurthunchuko)[:\s,-]+(.+)$/i);
  if (memSaveMatch && memSaveMatch[1].trim().length > 2 && comp) {
    const fact = memSaveMatch[1].trim();
    const cat = /exam|gate|study|syllabus|test|book|class|చదువు|పరీక్ష/i.test(fact)
      ? 'study'
      : /pray|bible|church|jesus|god|verse|ప్రార్థన|బైబిల్|దేవుడు/i.test(fact)
      ? 'faith'
      : /prefer|like|love|favorite|always|never|ఇష్టం/i.test(fact)
      ? 'preference'
      : 'personal';
    comp.addMemory(fact, cat, false);
    refreshSemanticIndex(ctx);
    return {
      intent: 'memory_save',
      reply: isTe
        ? `🧠 గుర్తుంచుకున్నాను: “${fact}” (మీ ఫోన్‌లోనే ప్రైవేట్‌గా సేవ్ చేశాను).`
        : `🧠 Saved to your local memory: “${fact}”. You can view or edit it anytime under More → Companion → Memory.`,
      quickReplies: isTe ? ['నా మెమరీస్ చూపించు', 'ఈరోజు సారాంశం'] : ['Show my memories', 'Open memory', 'Daily summary']
    };
  }

  const memForgetMatch = text.match(/^(?:please\s+)?(?:forget(?:\s+about)?|delete\s+memory(?:\s+about)?|remove\s+memory(?:\s+about)?|మర్చిపో)[:\s,-]+(.+)$/i);
  if (memForgetMatch && memForgetMatch[1].trim() && comp) {
    const removed = comp.deleteMemory(memForgetMatch[1].trim());
    return {
      intent: 'memory_delete',
      reply: removed
        ? (isTe ? `🗑️ ఆ మెమరీని తొలగించాను: “${removed.text}”.` : `🗑️ Forgot that memory: “${removed.text}”.`)
        : (isTe ? `“${memForgetMatch[1].trim()}” కి సరిపోయే మెమరీ దొరకలేదు.` : `I couldn't find a saved memory matching “${memForgetMatch[1].trim()}”.`),
      quickReplies: getQuickChips(isTe)
    };
  }

  if (/(what do you remember|show (my )?memor|list (my )?memor|my memories|open memory|నా మెమరీ|ఏం గుర్తుంది|గుర్తున్న విషయాలు)/i.test(lower) && comp) {
    const qMatch = text.match(/remember\s+about\s+(.+)/i);
    const list = qMatch ? comp.searchMemories(qMatch[1]) : comp.listMemories();
    if (/open memory/i.test(lower) && ctx?.openCompanionHub) ctx.openCompanionHub('memory');
    if (!list.length) {
      return {
        intent: 'memory_list',
        reply: isTe
          ? '🧠 మీ లోకల్ మెమరీ ప్రస్తుతం ఖాళీగా ఉంది. “గుర్తుంచుకో: ...” అని ఏదైనా చెప్పి సేవ్ చేయవచ్చు!'
          : '🧠 Your Local Memory is empty right now. Try saying “Remember that my GATE exam is in February”.',
        quickReplies: getQuickChips(isTe)
      };
    }
    const preview = list.slice(0, 6).map((m) => `• ${m.pinned ? '📌 ' : ''}${m.text}`).join('\n');
    return {
      intent: 'memory_list',
      reply: isTe ? `🧠 నాకు గుర్తున్న మీ విషయాలు (${list.length}):\n${preview}` : `🧠 Here is what I remember (${list.length}):\n${preview}`,
      quickReplies: isTe ? ['ఈరోజు సారాంశం', 'నా లక్ష్యాలు'] : ['Open memory', 'Daily summary']
    };
  }

  /* --- C) DAILY & WEEKLY SUMMARIES --- */
  if (/(weekly summary|week summary|how was my week|last 7 days|ఈ వారం సారాంశం|వారం రిపోర్ట్|వారం సారాంశం)/i.test(lower) && comp) {
    return {
      intent: 'summary_week',
      reply: `📊 ${comp.buildSpokenSummaryText('week', ctx)}`,
      quickReplies: isTe ? ['ఈరోజు సారాంశం', 'నా లక్ష్యాలు'] : ['Daily summary', 'Show my goals', 'Open summary']
    };
  }

  if (/(daily summary|today'?s? summary|how was my day|my progress today|ఈరోజు సారాంశం|నేటి సారాంశం|open summary|roju saramsam)/i.test(lower) && comp) {
    if (/open summary/i.test(lower) && ctx?.openCompanionHub) ctx.openCompanionHub('summary');
    return {
      intent: 'summary_today',
      reply: `📊 ${comp.buildSpokenSummaryText('today', ctx)}`,
      quickReplies: isTe ? ['ఈ వారం సారాంశం', 'నా లక్ష్యాలు'] : ['Weekly summary', 'Show my goals', 'Open summary']
    };
  }

  /* --- D) GOALS TRACKER --- */
  const goalAddMatch = text.match(/^(?:add|create|set|new)\s+(?:a\s+)?goal[:\s,-]+(.+)$|^(?:లక్ష్యం\s+చేర్చు|కొత్త\s+లక్ష్యం)[:\s,-]+(.+)$/i);
  if (goalAddMatch && comp) {
    const rawGoal = (goalAddMatch[1] || goalAddMatch[2] || '').trim();
    if (rawGoal) {
      const numMatch = rawGoal.match(/\b(\d+)\s+([^\s]+)/);
      const target = numMatch ? Number(numMatch[1]) : 1;
      const unit = numMatch ? numMatch[2] : (isTe ? 'దశలు' : 'steps');
      const cat = /bible|pray|chapter|psalm|church|బైబిల్|ప్రార్థన/i.test(rawGoal)
        ? 'faith'
        : /run|walk|exercise|workout|water|sleep|వ్యాయామం/i.test(rawGoal)
        ? 'health'
        : 'study';
      const g = comp.addGoal({ title: rawGoal, category: cat, target, unit });
      if (ctx?.rerender) ctx.rerender();
      return {
        intent: 'goal_add',
        reply: isTe
          ? `🎯 కొత్త లక్ష్యం సేవ్ చేశాను: “${g.title}” (${g.target} ${g.unit}).`
          : `🎯 Goal added: “${g.title}” (Target: ${g.target} ${g.unit}).`,
        quickReplies: isTe ? ['నా లక్ష్యాలు', 'ఈరోజు సారాంశం'] : ['Show my goals', 'Open goals', 'Daily summary']
      };
    }
  }

  const goalDoneMatch = text.match(/^(?:complete|finish|mark\s+done)\s+goal[:\s,-]+(.+)$/i);
  if (goalDoneMatch && goalDoneMatch[1].trim() && comp) {
    const g = comp.updateGoalProgress(goalDoneMatch[1].trim(), 0, true);
    if (ctx?.rerender) ctx.rerender();
    return {
      intent: 'goal_complete',
      reply: g
        ? (isTe ? `✅ లక్ష్యం అప్‌డేట్ చేశాను: “${g.title}”!` : `✅ Updated goal “${g.title}” — ${g.completed ? 'Completed!' : 'Reopened.'}`)
        : (isTe ? 'ఆ పేరుతో లక్ష్యం దొరకలేదు.' : `I couldn't find a goal matching “${goalDoneMatch[1].trim()}”.`),
      quickReplies: getQuickChips(isTe)
    };
  }

  if (/(show (my )?goals|list (my )?goals|my goals|how are my goals|open goals|నా లక్ష్యాలు|లక్ష్యాలు చూపించు)/i.test(lower) && comp) {
    if (/open goals/i.test(lower) && ctx?.openCompanionHub) ctx.openCompanionHub('goals');
    const goals = comp.listGoals();
    if (!goals.length) {
      return {
        intent: 'goal_list',
        reply: isTe
          ? '🎯 ఇంకా లక్ష్యాలు ఏవీ యాడ్ చేయలేదు. “కొత్త లక్ష్యం: 10 మాక్ టెస్టులు” అని చెప్పి మొదలుపెట్టండి!'
          : '🎯 You have no goals added yet. Try saying “Add goal: Finish 10 GATE mock tests”.',
        quickReplies: isTe ? ['ఈరోజు సారాంశం'] : ['Open goals', 'Daily summary']
      };
    }
    const lines = goals.slice(0, 6).map((g) => `• ${g.completed ? '✅' : '🎯'} ${g.title} (${g.current}/${g.target} ${g.unit})`).join('\n');
    return {
      intent: 'goal_list',
      reply: isTe
        ? `🎯 మీ లక్ష్యాలు (${goals.filter((g) => g.completed).length}/${goals.length} పూర్తి):\n${lines}`
        : `🎯 Your Goals (${goals.filter((g) => g.completed).length}/${goals.length} completed):\n${lines}`,
      quickReplies: isTe ? ['ఈ వారం సారాంశం'] : ['Open goals', 'Weekly summary']
    };
  }

  /* --- E) KNOWLEDGE VAULT --- */
  const vaultAddMatch = text.match(/^(?:save\s+note|add\s+(?:to\s+)?vault|vault\s+note|save\s+to\s+vault|నోట్\s+సేవ్)[:\s,-]+(.+)$/i);
  if (vaultAddMatch && vaultAddMatch[1].trim() && comp) {
    const body = vaultAddMatch[1].trim();
    const parts = body.split(/\s+[-–—:]\s+/);
    const title = parts.length > 1 ? parts[0].trim() : body.slice(0, 44);
    const content = parts.length > 1 ? parts.slice(1).join(' - ').trim() : body;
    const note = comp.saveVaultNote({ title, content, category: 'study', tags: [] });
    refreshSemanticIndex(ctx);
    if (ctx?.rerender) ctx.rerender();
    return {
      intent: 'vault_save',
      reply: isTe ? `📚 “${note.title}” ను మీ నాలెడ్జ్ వాల్ట్‌లో సేవ్ చేశాను!` : `📚 Saved “${note.title}” to your Knowledge Vault!`,
      quickReplies: getQuickChips(isTe)
    };
  }

  const vaultSearchMatch = text.match(/^(?:search\s+(?:my\s+)?vault(?:\s+for)?|find\s+(?:my\s+)?notes?(?:\s+about|\s+on)?|look\s+up\s+in\s+vault|వాల్ట్‌లో\s+వెతుకు)[:\s,-]+(.+)$/i);
  if (vaultSearchMatch && vaultSearchMatch[1].trim() && comp) {
    const q = vaultSearchMatch[1].trim();
    let hits = comp.searchVault(q);
    if (neural.ready && neural.client && hits.length < 2) {
      const sem = await neural.client.search('vault', q, 3, 3500);
      if (Array.isArray(sem)) {
        const allNotes = comp.listVault();
        sem.forEach((r) => {
          if (r.score >= 0.32) {
            const found = allNotes.find((x) => x.id === r.id);
            if (found && !hits.some((h) => h.id === found.id)) hits.push(found);
          }
        });
      }
    }
    if (!hits.length) {
      return {
        intent: 'vault_search',
        reply: isTe ? `📚 “${q}” గురించి వాల్ట్‌లో నోట్స్ దొరకలేదు.` : `📚 No Knowledge Vault notes matched “${q}”.`,
        quickReplies: getQuickChips(isTe)
      };
    }
    const preview = hits.slice(0, 3).map((n) => `• ${n.title}: ${n.content.slice(0, 110)}`).join('\n');
    return {
      intent: 'vault_search',
      reply: isTe ? `📚 వాల్ట్‌లో ${hits.length} నోట్స్ దొరికాయి:\n${preview}` : `📚 Found ${hits.length} note${hits.length === 1 ? '' : 's'} in your Knowledge Vault:\n${preview}`,
      quickReplies: getQuickChips(isTe)
    };
  }

  if (/(open (my )?vault|show (my )?vault|knowledge vault|వాల్ట్\s+ఓపెన్)/i.test(lower) && comp) {
    if (ctx?.openCompanionHub) ctx.openCompanionHub('vault');
    const notes = comp.listVault();
    return {
      intent: 'vault_open',
      reply: isTe ? `📚 మీ నాలెడ్జ్ వాల్ట్ ఓపెన్ చేశాను (${notes.length} నోట్స్).` : `📚 Opened your Knowledge Vault (${notes.length} saved notes).`,
      quickReplies: getQuickChips(isTe)
    };
  }

  /* --- F) PRAYER COMPANION --- */
  const addPrayerMatch = text.match(/^(?:add\s+(?:a\s+)?prayer(?:\s+request)?|pray\s+request|prayer\s+request|ప్రార్థన\s+చేర్చు|ప్రార్థన\s+రిక్వెస్ట్)[:\s,-]+(.+)$/i);
  if (addPrayerMatch && addPrayerMatch[1].trim()) {
    const p = await addPrayerRequest(addPrayerMatch[1].trim(), ctx);
    return {
      intent: 'prayer_add',
      reply: isTe
        ? `🙏 మీ ప్రార్థన లిస్ట్‌లో చేర్చాను: “${p.title}”. దేవుడు మీ ప్రార్థన ఆలకించును గాక!`
        : `🙏 Added to your Prayer List: “${p.title}”. May God hear and answer in His perfect time.`,
      quickReplies: getQuickChips(isTe, 'prayer')
    };
  }

  const ansPrayerMatch = text.match(/^(?:mark\s+prayer\s+answered|prayer\s+answered|answered\s+prayer)[:\s,-]+(.+)$/i);
  if (ansPrayerMatch && ansPrayerMatch[1].trim()) {
    const hit = await markPrayerAnswered(ansPrayerMatch[1].trim(), ctx);
    return {
      intent: 'prayer_answered',
      reply: hit
        ? (isTe ? `🙌 దేవునికి స్తుతి! “${hit.title || hit.text}” ప్రార్థనకు జవాబు వచ్చిందని గుర్తించాను!` : `🙌 Praise God! Marked “${hit.title || hit.text}” as answered in your Prayer List!`)
        : (isTe ? 'ఆ పేరుతో యాక్టివ్ ప్రార్థన దొరకలేదు.' : `I couldn't find an active prayer matching “${ansPrayerMatch[1].trim()}”.`),
      quickReplies: getQuickChips(isTe, 'prayer')
    };
  }

  if (/(show (my )?prayer|my prayer list|list (my )?prayer|open prayer|నా ప్రార్థనలు|ప్రార్థన లిస్ట్)/i.test(lower)) {
    if (/open prayer/i.test(lower) && ctx?.openPrayerList) ctx.openPrayerList();
    const list = readPrayers();
    const active = list.filter((p) => !isPrayerAnswered(p));
    const answered = list.filter((p) => isPrayerAnswered(p));
    if (!list.length) {
      return {
        intent: 'prayer_list',
        reply: isTe
          ? '🙏 మీ ప్రార్థన లిస్ట్ ఖాళీగా ఉంది. “ప్రార్థన చేర్చు: ...” అని చెప్పి యాడ్ చేయవచ్చు.'
          : '🙏 Your Prayer List is empty right now. Say “Add prayer: ...” to add a prayer request.',
        quickReplies: getQuickChips(isTe, 'prayer')
      };
    }
    const lines = active.slice(0, 6).map((p) => `• ${p.title || p.text}`).join('\n');
    return {
      intent: 'prayer_list',
      reply: isTe
        ? `🙏 మీ ప్రార్థనలు (${active.length} యాక్టివ్, ${answered.length} జవాబు పొందినవి):\n${lines || 'అన్నీ జవాబు పొందాయి! 🙌'}`
        : `🙏 Your Prayer List (${active.length} active, ${answered.length} answered):\n${lines || 'All prayers answered! 🙌'}`,
      quickReplies: getQuickChips(isTe, 'prayer')
    };
  }

  /* --- G) SCHEDULE ASSISTANT --- */
  if (/(what'?s\s+next|what\s+is\s+next|next\s+slot|current\s+slot|what\s+should\s+i\s+do\s+now|తర్వాత\s+స్లాట్|తర్వాత\s+ఏంటి|ఇప్పుడు\s+ఏంటి|taruvata|tarvata)/i.test(lower)) {
    return {
      intent: 'schedule_next',
      reply: buildWhatsNextReply(ctx, isTe),
      quickReplies: getQuickChips(isTe, 'schedule')
    };
  }

  if (/(free\s+time|when\s+am\s+i\s+free|open\s+slots|free\s+windows|ఖాళీ\s+సమయం|ఎప్పుడు\s+ఖాళీ|khali\s+samayam)/i.test(lower)) {
    return {
      intent: 'schedule_free',
      reply: buildFreeTimeReply(ctx, isTe),
      quickReplies: getQuickChips(isTe, 'schedule')
    };
  }

  if (/(remaining\s+slots|what'?s\s+left\s+today|uncompleted\s+slots|pending\s+slots|మిగిలిన\s+స్లాట్లు|ఇంకా\s+ఏం\s+మిగిలాయి)/i.test(lower)) {
    return {
      intent: 'schedule_remaining',
      reply: buildRemainingSlotsReply(ctx, isTe),
      quickReplies: getQuickChips(isTe, 'schedule')
    };
  }

  // Quick Telugu/English Alarm or Slot command ("5:30 కి అలారం పెట్టు", "Add slot Study at 4 pm")
  if (/(అలారం\s+పెట్టు|alarm\s+pettu)/i.test(text)) {
    const t24 = parseTimeFromUtterance(text);
    if (t24) {
      const [hr] = t24.split(':').map(Number);
      const lbl = hr >= 4 && hr < 11 ? 'ఉదయం అలారం' : 'అలారం';
      const r = await actions.setAlarm({ time: t24, label: lbl, telugu: true });
      return { intent: 'alarm_set', reply: r.say, quickReplies: getQuickChips(true, 'schedule') };
    }
  }

  const quickSlotMatch = text.match(/^(?:add|schedule|create)\s+slot\s+(.+?)\s+at\s+(.+)$/i);
  if (quickSlotMatch) {
    const t24 = parseTimeFromUtterance(quickSlotMatch[2]);
    if (t24) {
      const r = await actions.addScheduleSlot({ name: quickSlotMatch[1].trim(), time: t24, fullScreenReminder: true, telugu: isTe });
      return { intent: 'slot_add', reply: r.say, quickReplies: getQuickChips(isTe, 'schedule') };
    }
  }

  /* --- H) ENHANCED DIARY SEARCH --- */
  const diarySearchMatch = text.match(/(?:search\s+(?:my\s+)?diary(?:\s+for)?|find\s+in\s+(?:my\s+)?diary|what\s+did\s+i\s+write\s+(?:in\s+(?:my\s+)?diary\s+)?(?:on|about|for)?|నా\s+డైరీలో\s+వెతుకు|డైరీ\s+వెతుకు)[:\s,-]*(.*)$/i);
  if (diarySearchMatch) {
    const q = (diarySearchMatch[1] || '').replace(/^(on|about|for)\s+/i, '').trim();
    const reply = await performEnhancedDiarySearch(ctx, q, isTe);
    return {
      intent: 'diary_search',
      reply,
      quickReplies: getQuickChips(isTe)
    };
  }

  /* --- I) BIBLE COMPANION (DAILY DEVOTIONAL + TOPIC VERSE SEARCH) --- */
  if (/(daily\s+devotional|morning\s+devotion|devotional|నేటి\s+వాక్యం\s+ప్రార్థన|దైనిక\s+ధ్యానం)/i.test(lower)) {
    const v = await findBestVerse(ctx, { isTe });
    sessionCtx.lastVerse = v;
    const p = await actions.prayForMe({ telugu: isTe });
    const header = isTe ? '🌅 నేటి దైనిక ధ్యానం' : '🌅 Daily Devotional';
    return {
      intent: 'devotional',
      reply: `${header}\n\n✨ “${v.text}”\n— ${v.reference}\n\n${p.say}`,
      quickReplies: getQuickChips(isTe, 'bible')
    };
  }

  const verseTopicMatch = text.match(/(?:verse|scripture|bible\s+verse|వాక్యం|vaakyam|vakyam)\s+(?:about|for|on|when\s+i\s+feel|గురించి|కోసం)\s+(.+)/i);
  if (verseTopicMatch && verseTopicMatch[1].trim()) {
    const q = verseTopicMatch[1].trim();
    const topic = detectTopicKey(q);
    const v = await findBestVerse(ctx, { topic, query: q, isTe });
    sessionCtx.lastVerse = v;
    return {
      intent: 'verse_topic',
      reply: `✨ “${v.text}”\n— ${v.reference}`,
      quickReplies: getQuickChips(isTe, 'bible')
    };
  }

  // Direct Telugu Bible / Prayer / Story / Joke / Schedule / Greeting intents (guaranteed natural Telugu replies!)
  if (isTe) {
    if (/(వాక్యం|vaakyam|vakyam|బైబిల్\s+వాక్యం|verse)/i.test(text)) {
      const topic = detectTopicKey(text);
      const v = await findBestVerse(ctx, { topic, query: text, isTe: true });
      sessionCtx.lastVerse = v;
      return { intent: 'verse', reply: `✨ “${v.text}”\n— ${v.reference}`, quickReplies: getQuickChips(true, 'bible') };
    }
    if (/(కథ|katha|బైబిల్\s+కథ|story)/i.test(text)) {
      const r = await actions.tellStory({ telugu: true });
      const st = r.data;
      const say = r.say || (st ? `📖 ${st.title}${st.ref ? ` (${st.ref})` : ''}\n\n${st.text}${st.takeaway ? `\n\n💡 సందేశం: ${st.takeaway}` : ''}` : '');
      return { intent: 'story', reply: say, quickReplies: getQuickChips(true, 'bible') };
    }
    if (/(ప్రార్థన|ప్రార్థించు|prardhana|prarthana|భయం|ఆందోళన|బాధ|అలసిపోయా)/i.test(text)) {
      const topic = detectTopicKey(text);
      const r = await actions.prayForMe({ telugu: true, topic });
      return { intent: 'prayer', reply: r.say, quickReplies: getQuickChips(true, 'prayer') };
    }
    if (/(జోక్|హాస్యం|నవ్వు|joke)/i.test(text)) {
      const r = await actions.tellJoke({ telugu: true });
      return { intent: 'joke', reply: r.say, quickReplies: getQuickChips(true) };
    }
    if (/(షెడ్యూల్|నా\s+స్లాట్లు|ఈరోజు\s+పనులు)/i.test(text)) {
      const r = await actions.showSchedule({ telugu: true });
      return { intent: 'schedule_list', reply: r.say, quickReplies: getQuickChips(true, 'schedule') };
    }
    if (/(నమస్కారం|హలో|హాయ్|ఎలా\s+ఉన్నావ్|శుభోదయం|namaskaram|ela\s+unnav)/i.test(text)) {
      const nm = actions.getUserName();
      return {
        intent: 'greeting',
        reply: `నమస్కారం ${nm}! నేను జోనాథన్ — మీతో ఎప్పుడూ ఉన్నాను. ఈరోజు సారాంశం, తర్వాతి స్లాట్, బైబిల్ వాక్యం లేదా ప్రార్థన ఏది కావాలన్నా అడగండి!`,
        quickReplies: getQuickChips(true)
      };
    }
    if (/(శుభరాత్రి|గుడ్\s+నైట్|పడుకుంటున్నా|shubharatri)/i.test(text)) {
      return {
        intent: 'good_night',
        reply: `🌙 శుభరాత్రి! ${MOOD_PRAYERS.night.te}`,
        quickReplies: []
      };
    }
  }

  return null;
}

/* ============================================================
   6. MAIN SAY() ROUTER (v3.5 UPGRADED + JONATHAN BRAIN + CHAT.JS + SMART FALLBACK)
   ============================================================ */
async function say(text, ctx) {
  activeCtx = ctx || activeCtx;
  const clean = String(text || '').trim();
  const isTe = detectTelugu(clean);

  if (!clean) {
    return {
      reply: isTe ? 'చెప్పండి — నేను వింటున్నాను!' : 'Say or type anything — I am listening!',
      quickReplies: getQuickChips(isTe)
    };
  }

  // 1) Upgraded v3.5 Bilingual Companion, Bible, Prayer, Schedule & Diary Search Intents
  const upRes = await handleUpgradedIntents(clean, activeCtx);
  if (upRes) {
    sessionCtx.lastUserText = clean;
    sessionCtx.lastBotReply = upRes.reply;
    sessionCtx.lastIntent = upRes.intent || 'companion';
    sessionCtx.history.push({ user: clean, bot: upRes.reply });
    if (sessionCtx.history.length > 8) sessionCtx.history.shift();
    return upRes;
  }

  // 2) Core JonathanBrain (38+ intents: alarms, schedule, diary, Bible, moods, timers, songs)
  const brain = ensureBrainCore();
  if (brain && typeof brain.say === 'function') {
    try {
      const res = await brain.say(clean);
      if (res && res.band !== 'none' && res.reply) {
        const reply = String(res.reply);
        const intent = res.intent || 'brain';
        sessionCtx.lastUserText = clean;
        sessionCtx.lastBotReply = reply;
        sessionCtx.lastIntent = intent;
        sessionCtx.history.push({ user: clean, bot: reply });
        if (sessionCtx.history.length > 8) sessionCtx.history.shift();
        return {
          reply,
          intent,
          quickReplies: Array.isArray(res.quickReplies) && res.quickReplies.length
            ? res.quickReplies
            : getQuickChips(isTe)
        };
      }
    } catch (_) {}
  }

  // 3) Conversational Chat Engine (chat.js) + Local Memory/Vault Lookup + Friendly Fallback
  const actions = buildAppActions();
  const lower = clean.toLowerCase();
  let fallback = null;

  if (window.JonathanChat?.respond) {
    const chatRes = window.JonathanChat.respond(clean, activeCtx, {
      name: actions.getUserName(),
      replyInTe: isTe
    });
    if (chatRes && (chatRes.display || chatRes.spoken)) {
      fallback = {
        intent: chatRes.topic || 'chat',
        reply: chatRes.display || chatRes.spoken,
        quickReplies: getQuickChips(isTe)
      };
    }
  }

  if (!fallback && /what can you do|help|features|నువ్వు ఏం చేయగలవ్/i.test(lower)) {
    fallback = {
      intent: 'help',
      reply: isTe
        ? 'నేను 100% ఆఫ్‌లైన్‌లో ఇవన్నీ చేయగలను:\n• అలారాలు & ఫుల్-స్క్రీన్ స్లాట్ రిమైండర్లు (“5:30 కి అలారం పెట్టు”)\n• షెడ్యూల్ అసిస్టెంట్ (“తర్వాత స్లాట్ ఏంటి?”, “ఖాళీ సమయం ఎప్పుడు?”)\n• డైలీ & వీక్లీ సారాంశం (“ఈరోజు సారాంశం”, “ఈ వారం సారాంశం”)\n• లోకల్ మెమరీ (“గుర్తుంచుకో: ...”), లక్ష్యాలు, నాలెడ్జ్ వాల్ట్\n• బైబిల్ వాక్యాలు, కథలు, ప్రార్థన లిస్ట్, డైరీ సెర్చ్ & జోక్స్!'
        : 'Here is what I can do 100% offline:\n• Wake-Up Alarms & Full-Screen Slot Reminders (“wake me at 6”, “add slot Study at 4 pm”)\n• Schedule Assistant (“what’s next?”, “when am I free?”, “remaining slots today”)\n• Daily & Weekly Summaries (“daily summary”, “weekly summary”)\n• Local Memory (“remember that...”), Goals (“add goal: ...”) & Knowledge Vault (“save note: ...”)\n• Bible & Prayer Companion (“verse about peace”, “daily devotional”, “add prayer: ...”)\n• Enhanced Diary Search (“search diary for Psalm”, “what did I write yesterday”)',
      quickReplies: getQuickChips(isTe)
    };
  } else if (!fallback) {
    const memHits = window.JonathanModules?.companion?.searchMemories?.(clean) || [];
    const vaultHits = window.JonathanModules?.companion?.searchVault?.(clean) || [];
    if (memHits.length) {
      fallback = {
        intent: 'memory_context',
        reply: isTe ? `🧠 మీ లోకల్ మెమరీ నుండి:\n• ${memHits[0].text}` : `🧠 From your local memory:\n• ${memHits[0].text}`,
        quickReplies: getQuickChips(isTe)
      };
    } else if (vaultHits.length) {
      fallback = {
        intent: 'vault_context',
        reply: isTe
          ? `📚 మీ నాలెడ్జ్ వాల్ట్ (${vaultHits[0].title}) నుండి:\n${vaultHits[0].content.slice(0, 260)}`
          : `📚 From your Knowledge Vault (${vaultHits[0].title}):\n${vaultHits[0].content.slice(0, 260)}`,
        quickReplies: getQuickChips(isTe)
      };
    } else {
      fallback = {
        intent: 'fallback',
        reply: isTe
          ? 'నేను మీతోనే ఉన్నాను! “ఈరోజు సారాంశం”, “తర్వాత స్లాట్ ఏంటి?”, “ఒక వాక్యం చెప్పు” లేదా “గుర్తుంచుకో: ...” అని ప్రయత్నించండి.'
          : "I'm right here with you! Try “Daily summary”, “What's next?”, “Verse about peace”, “Add prayer: ...”, or “Remember that...”.",
        quickReplies: getQuickChips(isTe)
      };
    }
  }

  sessionCtx.lastUserText = clean;
  sessionCtx.lastBotReply = fallback.reply;
  sessionCtx.lastIntent = fallback.intent;
  sessionCtx.history.push({ user: clean, bot: fallback.reply });
  if (sessionCtx.history.length > 8) sessionCtx.history.shift();
  return fallback;
}

window.JonathanBrainBridge = {
  say,
  getNeuralStatus,
  onNeuralStatus,
  startNeural,
  refreshSemanticIndex,
  clearNeural
};
