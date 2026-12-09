/* ============================================================
   JONATHAN BRAIN v3.5 — natural-language understanding + dialogue
   Layer 1: lexical matcher (instant, typo-tolerant, works offline)
   Layer 2: neural MiniLM via ai-worker.js (understands paraphrases)
   v3.5 Fixes:
   - Per-instance clock/formatters (no shared mutable global clock)
   - Full Unicode/Telugu support in extractKeyword()
   - Clean NeuralClient lifecycle (loading guard, safe clear + restart)
   - Preserves Telugu vowel marks (\p{M}) & Telugu YES/NO matching
   ============================================================ */
import { INTENTS, FRIENDLY_FALLBACKS } from './jonathan-intents.js';

/* ---------------- small helpers ---------------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const hasTelugu = (s) => /[\u0C00-\u0C7F]/.test(String(s || ''));
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
const DAY3 = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAYNAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTHNAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ---------------- normalisation ---------------- */
const SLANG = [
  [/\b(pls|plz|plss)\b/g, 'please'], [/\bu\b/g, 'you'], [/\bur\b/g, 'your'], [/\br\b/g, 'are'],
  [/\bgonna\b/g, 'going to'], [/\bwanna\b/g, 'want to'], [/\bgotta\b/g, 'have to'], [/\bgimme\b/g, 'give me'],
  [/\b(tmrw|tmr|2morrow|tomorow|tomoro|tommorow|tomorrow)\b/g, 'tomorrow'], [/\btonite\b/g, 'tonight'],
  [/\bmins?\b/g, 'minutes'], [/\bhrs?\b/g, 'hours'], [/\b(thx|thnx|tnx)\b/g, 'thanks'],
  [/\b(wat|wht)\b/g, 'what'], [/\bhw\b/g, 'how'], [/\b(cuz|coz|bcoz)\b/g, 'because'],
  [/\bim\b/g, "i'm"], [/\bdont\b/g, "don't"], [/\bcant\b/g, "can't"], [/\bwont\b/g, "won't"], [/\bive\b/g, "i've"],
];
export function normalize(s) {
  let t = ' ' + String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”]/g, '"') + ' ';
  for (const [re, rep] of SLANG) t = t.replace(re, rep);
  // Keep \p{M} (Combining Marks) so Telugu vowel signs/matras are NEVER stripped!
  return t.replace(/[^\p{L}\p{M}\p{N}:.'"\/\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
}

/** Extra phrasings of the same sentence, with politeness/filler removed (helps matching). */
function variants(n) {
  const out = [n];
  const core = n
    .replace(/^(?:(?:hey|hi|hello|ok|okay|so|well|um|uh|please|jonathan|buddy|friend)[, ]+)+/, '')
    .replace(/^(?:can|could|would|will) you (?:please )?/, '')
    .replace(/^i (?:want|need|would like|have|going) to /, '')
    .replace(/\b(?:please|right now|jonathan)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
  if (core && core !== n) out.push(core);
  return out;
}

/* ---------------- numbers & time ---------------- */
const NUMW = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
function wordsToDigits(s) {
  s = s.replace(/\b(twenty|thirty|forty|fifty)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) => String(NUMW[a] + NUMW[b]));
  return s.replace(new RegExp('\\b(' + Object.keys(NUMW).join('|') + ')\\b', 'g'), (w) => String(NUMW[w]));
}

const TR = {
  range: /\b(?:from\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:to|till|until|-)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\b/,
  rel: /\b(?:in|after|within)\s+(?:(an?|half an?)\s+hour|(\d+(?:\.\d+)?)\s*(hours?|minutes?))\b/,
  halfPast: /\bhalf past (\d{1,2})\b/,
  qPast: /\bquarter past (\d{1,2})\b/,
  qTo: /\bquarter to (\d{1,2})\b/,
  hm: /\b(\d{1,2})[:.](\d{2})\s*(a\.?m\.?|p\.?m\.?)?(?!\d)/,
  hmSpaceMer: /\b(\d{1,2})\s+(\d{2})\s*(am|pm)\b/,
  hmSpaceAt: /\b(?:at|by|around)\s+(\d{1,2})\s+(\d{2})\b/,
  ampm: /\b(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/,
  oclock: /\b(\d{1,2})\s*o'?clock\b/,
  at: /\b(?:at|by|around|before|until|till)\s+(\d{1,2})\b(?!\s*(?:minutes?|hours?|days?|times?|:|\.\d))/,
  noon: /\b(?:noon|midday)\b/,
  midnight: /\bmidnight\b/,
};
const merOf = (x) => (x ? (/^a/i.test(x) ? 'am' : 'pm') : null);

/** Parse a time (or start-end range) out of text. */
export function parseTime(n, { bare = false } = {}) {
  const t = wordsToDigits(n);
  const hint = /\b(morning|am|dawn)\b/.test(t) ? 'am' : /\b(afternoon|evening|night|tonight|pm)\b/.test(t) ? 'pm' : null;
  let m;
  if ((m = t.match(TR.range))) {
    const sh = +m[1], sm = m[2] ? +m[2] : 0;
    const eh = +m[4], em = m[5] ? +m[5] : 0;
    if (sh >= 0 && sh <= 24 && sm <= 59 && eh >= 0 && eh <= 24 && em <= 59) {
      const m1 = merOf(m[3]), m2 = merOf(m[6]);
      return { h: sh, m: sm, mer: m1 || m2, hint, end: { h: eh, m: em, mer: m2 || m1, hint } };
    }
  }
  if ((m = t.match(TR.rel))) {
    const mins = m[1] ? (m[1].startsWith('half') ? 30 : 60) : /^h/.test(m[3]) ? parseFloat(m[2]) * 60 : parseFloat(m[2]);
    return { rel: Math.round(mins) };
  }
  const ok = (h, mi) => h >= 0 && h <= 24 && mi >= 0 && mi <= 59;
  if ((m = t.match(TR.halfPast)) && ok(+m[1], 30)) return { h: +m[1], m: 30, mer: null, hint };
  if ((m = t.match(TR.qPast)) && ok(+m[1], 15)) return { h: +m[1], m: 15, mer: null, hint };
  if ((m = t.match(TR.qTo)) && +m[1] >= 1 && +m[1] <= 12) return { h: (+m[1] + 11) % 12 || 12, m: 45, mer: null, hint };
  if ((m = t.match(TR.hm)) && ok(+m[1], +m[2])) return { h: +m[1], m: +m[2], mer: merOf(m[3]), hint };
  if ((m = t.match(TR.hmSpaceMer)) && ok(+m[1], +m[2]) && +m[1] <= 12) return { h: +m[1], m: +m[2], mer: merOf(m[3]), hint };
  if ((m = t.match(TR.hmSpaceAt)) && ok(+m[1], +m[2])) return { h: +m[1], m: +m[2], mer: null, hint };
  if ((m = t.match(TR.ampm)) && +m[1] >= 1 && +m[1] <= 12) return { h: +m[1], m: 0, mer: merOf(m[2]), hint };
  if ((m = t.match(TR.oclock)) && ok(+m[1], 0)) return { h: +m[1], m: 0, mer: null, hint };
  if ((m = t.match(TR.at)) && +m[1] >= 1 && +m[1] <= 24) return { h: +m[1], m: 0, mer: null, hint };
  if (TR.noon.test(t)) return { h: 12, m: 0, mer: 'pm', hint };
  if (TR.midnight.test(t)) return { h: 12, m: 0, mer: 'am', hint };
  if (bare) {
    if ((m = t.trim().match(/^(\d{1,2})$/)) && ok(+m[1], 0)) return { h: +m[1], m: 0, mer: null, hint };
    if ((m = t.trim().match(/^(\d{1,2})\s+(\d{2})$/)) && ok(+m[1], +m[2])) return { h: +m[1], m: +m[2], mer: null, hint };
  }
  return null;
}

/** Turn a parsed time into a real {h (0-23), m}. Ambiguous "6" => next occurrence (or AM for wake-ups). */
export function resolveTime(t, { now = new Date(), wake = false } = {}) {
  if (!t) return null;
  if (t.rel != null) {
    const d = new Date(now.getTime() + t.rel * 60000);
    return { h: d.getHours(), m: d.getMinutes(), relative: true, inMinutes: t.rel };
  }
  let { h, m, mer, hint } = t;
  if (h > 12) return h <= 23 ? { h, m } : { h: 0, m };
  const pref = mer || hint || (wake ? 'am' : null);
  if (pref === 'am') h = h === 12 ? 0 : h;
  else if (pref === 'pm') h = h < 12 ? h + 12 : h;
  else {
    const cur = now.getHours() * 60 + now.getMinutes();
    const a = (h % 12) * 60 + m, p = a + 720;
    h = (a - cur + 1440) % 1440 <= (p - cur + 1440) % 1440 ? h % 12 : (h % 12) + 12;
  }
  return { h, m };
}

/* ---------------- days & dates ---------------- */
const DAY_RE = /\b(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)(s?)\b/g;
const dayIdx = (w) => DAY3.indexOf(w.slice(0, 3));

export function parseDays(n) {
  if (/\b(?:every ?day|daily|each day|all days|everyday|every single day)\b/.test(n)) return { repeat: [0, 1, 2, 3, 4, 5, 6] };
  if (/\bweek ?days?\b/.test(n)) return { repeat: [1, 2, 3, 4, 5] };
  if (/\bweek ?ends?\b/.test(n)) return { repeat: [0, 6] };
  const found = []; let plural = false;
  for (const m of n.matchAll(DAY_RE)) { found.push(dayIdx(m[1])); if (m[2]) plural = true; }
  const uniq = [...new Set(found)];
  if (!uniq.length) return { repeat: null };
  if (uniq.length >= 2 || plural || /\b(?:every|each)\s+(?:\w+\s+){0,2}(?:sun|mon|tue|wed|thu|fri|sat)/.test(n)) return { repeat: uniq.sort() };
  return { repeat: null };
}

export function parseDate(n, now = new Date(), prefer = 'future') {
  const base = startOfDay(now);
  if (/\bday before yesterday\b/.test(n)) return { date: addDays(base, -2) };
  if (/\byesterday\b/.test(n)) return { date: addDays(base, -1) };
  if (/\bday after tomorrow\b/.test(n)) return { date: addDays(base, 2) };
  if (/\btomorrow\b/.test(n)) return { date: addDays(base, 1) };
  if (/\b(?:today|tonight)\b/.test(n)) return { date: base };
  let m;
  if ((m = n.match(/\b(\d+) days? ago\b/))) return { date: addDays(base, -Number(m[1])) };
  if (/\blast week\b/.test(n)) return { from: addDays(base, -7), to: base };
  if (/\bthis week\b/.test(n)) { const from = addDays(base, -((base.getDay() + 6) % 7)); return { from, to: addDays(from, 6) }; }
  const mon = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const fixYear = (d, explicit) => {
    if (explicit) return d;
    if (prefer === 'future' && d < base) d.setFullYear(d.getFullYear() + 1);
    if (prefer === 'past' && d > base) d.setFullYear(d.getFullYear() - 1);
    return d;
  };
  if ((m = n.match(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + mon + '\\b(?:\\s+(\\d{4}))?')))) {
    return { date: fixYear(new Date(m[3] ? +m[3] : base.getFullYear(), MONTHS.indexOf(m[2].slice(0, 3)), +m[1]), !!m[3]) };
  }
  if ((m = n.match(new RegExp('\\b' + mon + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?')))) {
    return { date: fixYear(new Date(m[3] ? +m[3] : base.getFullYear(), MONTHS.indexOf(m[1].slice(0, 3)), +m[2]), !!m[3]) };
  }
  if ((m = n.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) return { date: new Date(+m[1], +m[2] - 1, +m[3]) };
  if ((m = n.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/)) && +m[1] <= 31 && +m[2] <= 12) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : base.getFullYear();
    return { date: fixYear(new Date(y, +m[2] - 1, +m[1]), !!m[3]) };
  }
  const wd = [...n.matchAll(DAY_RE)];
  if (wd.length === 1 && !wd[0][2] && !/\b(?:every|each)\b/.test(n)) {
    const target = dayIdx(wd[0][1]);
    const mod = (n.match(/\b(last|next|this)\s+(?:sun|mon|tue|wed|thu|fri|sat)/) || [])[1];
    const cur = base.getDay();
    let delta;
    if (mod === 'last' || (!mod && prefer === 'past')) { delta = -(((cur - target + 7) % 7) || 7); if (!mod && (cur === target)) delta = 0; }
    else { delta = (target - cur + 7) % 7; if (mod === 'next' && delta === 0) delta = 7; }
    return { date: addDays(base, delta) };
  }
  return null;
}

/* ---------------- other slots ---------------- */
const TOPIC_MAP = [
  [/\b(?:peace|peaceful|calm)\b/, 'peace'], [/\blove\b/, 'love'], [/\bhope\b/, 'hope'], [/\b(?:strength|strong)\b/, 'strength'],
  [/\bfaith\b/, 'faith'], [/\bforgiv\w*/, 'forgiveness'], [/\b(?:courage|brave)\b/, 'courage'], [/\bjoy\b/, 'joy'],
  [/\bwisdom\b/, 'wisdom'], [/\bpatien\w*/, 'patience'], [/\btrust\b/, 'trust'], [/\bcomfort\b/, 'comfort'],
  [/\bheal\w*/, 'healing'], [/\bguidance\b/, 'guidance'], [/\bprotect\w*/, 'protection'], [/\bhumble|humility\b/, 'humility'],
];
const ACTIVITIES = /\b(study|studying|reading|exercise|workout|prayer|praying|walking|writing|homework|work)\b/;
const GENERIC_LABEL = /^(?:a |an |the )?(?:alarm|reminder|slot|schedule|something|it|that|this|timer|and|or)$/;

function stripSlotPhrases(t) {
  for (const re of Object.values(TR)) t = t.replace(new RegExp(re.source, 'g'), ' ');
  t = t.replace(DAY_RE, ' ')
    .replace(/\b(?:every ?day|daily|week ?days?|week ?ends?|tomorrow|today|tonight|yesterday|everyday|in the (?:morning|evening|afternoon)|at night|every|each)\b/g, ' ')
    .replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/g, ' ');
  return t.replace(/\s+/g, ' ').replace(/\b(?:at|on|by|in|from|till|until|around|for|and)\s*$/g, '').trim();
}

function extractLabel(n) {
  let t = stripSlotPhrases(wordsToDigits(n));
  t = t
    .replace(/^(?:(?:hey|hi|please|jonathan)[, ]+)+/, '')
    .replace(/^(?:can|could|would) you (?:please )?/, '')
    .replace(/^(?:remind(?:er)? me (?:to|about|for|of)|remind(?:er)? (?:me )?|set (?:a |an )?(?:reminder|alarm)(?: (?:to|for))?|add (?:a |an )?(?:slot|reminder|schedule|task)?(?: (?:for|to|called))?|add|schedule|create (?:a |an )?(?:reminder|slot)?(?: (?:for|to))?|put|i (?:need|want|have) to)\s+/, '')
    .replace(/\b(?:to|in|into|on) my (?:schedule|routine|list|plan)\b/g, ' ')
    .replace(/\bwith (?:timer|diary|alarm)\b/g, ' ')
    .replace(/\s+/g, ' ').replace(/^(?:to|for|about|a|an|the|and)\s+/, '').replace(/\s+(?:please|daily|and)$/, '').trim();
  if (!t || t.length < 3 || /^(?:set|make|put|add|create)\b/.test(t) || GENERIC_LABEL.test(t) || t.split(' ').length > 6) return null;
  return cap(t);
}

function extractKeyword(n) {
  let t = stripSlotPhrases(n).replace(/\b(?:december|january|february|march|april|june|july|august|september|october|november)\b.*$/, '');
  const m = t.match(/\b(?:about|for|containing|mention(?:ed|ing)?|word|regarding)\s+(?:the\s+)?(?:word\s+)?"?([\p{L}\p{M}\p{N}' ]{2,30}?)"?(?:\s+(?:in|from|of)\s+(?:my\s+)?(?:diary|journal|entries))?\s*$/u);
  const k = m && m[1].replace(/\b(?:my|diary|journal|entry|entries|the|a|an)\b/g, '').replace(/\s+/g, ' ').trim();
  return k && k.length >= 2 ? k : null;
}

function extractSong(n) {
  const m = n.match(/\bplay\s+(?:the\s+)?(?:song\s+|music\s+)?(.+)$/);
  if (!m) return null;
  const q = m[1].replace(/\b(?:please|for me|now)\b/g, '').trim();
  return /^(?:a|an|some|any|something|my|songs?|music|a song|some music|some songs|my songs|something \w+)$/.test(q) ? null : q;
}

function extractName(raw, bare = false) {
  const m = raw.match(/\b(?:my name is|call me|you can call me|i am called|my name's)\s+([\p{L}\p{M}][\p{L}\p{M}'-]*)/iu);
  if (m) return cap(m[1].toLowerCase());
  if (bare) {
    const w = raw.trim().replace(/[^\p{L}\p{M}\s'-]/gu, '').split(/\s+/).filter(Boolean);
    if (w.length >= 1 && w.length <= 3) return cap(w[w.length - 1].toLowerCase());
  }
  return null;
}

function extractSlots(raw, n) {
  const s = { raw, _n: n };
  const t = parseTime(n);
  if (t) s.timeRaw = t;
  const d = parseDays(n);
  if (d.repeat) s.repeat = d.repeat;
  if (parseDate(n)) s.dateText = true;
  for (const [re, name] of TOPIC_MAP) if (re.test(n)) { s.topic = name; break; }
  const label = extractLabel(n); if (label) s.label = label;
  const act = (n.match(ACTIVITIES) || [])[1]; if (act) s.activity = /^stud/.test(act) ? 'study' : act;
  const kw = extractKeyword(n); if (kw) s.keyword = kw;
  const q = extractSong(n); if (q) s.query = q;
  const nm = extractName(raw); if (nm) s.name = nm;
  return s;
}

/* ---------------- lexical matcher (Layer 1) ---------------- */
const STOP = new Set(('a an the to of my i your please can could would will shall do does did am be it its in on at with and or ' +
  "so just now some any this that these those up out hey hi jonathan want need like let lets us we i'm it's what's let's i'd i'll").split(' '));
function stem(w) {
  if (hasTelugu(w)) return w;
  if (w.length <= 3) return w;
  if (/ies$/.test(w) || /ied$/.test(w)) w = w.slice(0, -3) + 'y';
  else if (/ing$/.test(w) && w.length > 5) w = w.slice(0, -3);
  else if (/ed$/.test(w) && w.length > 4) w = w.slice(0, -2);
  else if (/er$/.test(w) && w.length > 5) w = w.slice(0, -2);
  else if (/s$/.test(w) && !/ss$/.test(w)) w = w.slice(0, -1);
  return w.length > 3 ? w.replace(/e$/, '') : w;
}
function absTime(text) {
  let t = wordsToDigits(text.toLowerCase());
  for (const re of Object.values(TR)) t = t.replace(new RegExp(re.source, 'g'), ' 0 ');
  return t;
}
function toks(text) {
  const out = [];
  // Include \p{M} so Telugu words stay intact as single tokens!
  for (const w of (absTime(text).match(/[\p{L}\p{M}\p{N}:']+/gu) || [])) {
    if (/\d/.test(w)) { if (out[out.length - 1] !== 'NUM') out.push('NUM'); continue; }
    if (w === 'am' || w === 'pm' || STOP.has(w)) continue;
    out.push(stem(w));
  }
  return out;
}
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
function tokEq(a, b) {
  if (a === b) return true;
  if (a === 'NUM' || b === 'NUM') return false;
  const L = Math.min(a.length, b.length);
  return (L >= 5 && lev(a, b, 1) <= 1) || (L >= 8 && lev(a, b, 2) <= 2);
}

function buildLexicon() {
  const entries = [];
  for (const [intent, def] of Object.entries(INTENTS)) {
    for (const ex of def.examples || []) entries.push({ intent, t: [...new Set(toks(ex))], w: 1 });
    for (const kw of def.keywords || []) entries.push({ intent, t: [...new Set(toks(kw))], w: 0.9 });
  }
  const df = new Map();
  for (const e of entries) for (const x of e.t) df.set(x, (df.get(x) || 0) + 1);
  const N = entries.length;
  const idf = (x) => Math.log(1 + N / (1 + (df.get(x) || 0)));
  const unknown = Math.log(1 + N);
  const intents = Object.keys(INTENTS);
  return {
    rank(cands) {
      const best = new Map(intents.map((i) => [i, 0]));
      for (const c of cands) {
        const Q = [...new Set(toks(c))];
        if (!Q.length) continue;
        const qIdf = (x) => (df.has(x) ? idf(x) : unknown);
        const qSum = Q.reduce((a, x) => a + qIdf(x), 0);
        for (const e of entries) {
          if (!e.t.length) continue;
          let mE = 0, mQ = 0, eSum = 0;
          for (const x of e.t) { const w = idf(x); eSum += w; if (Q.some((q) => tokEq(q, x))) mE += w; }
          for (const q of Q) if (e.t.some((x) => tokEq(q, x))) mQ += qIdf(q);
          if (!mE) continue;
          const R = mE / eSum, P = mQ / qSum;
          const F = (2 * P * R) / (P + R || 1) * e.w;
          if (F > best.get(e.intent)) best.set(e.intent, F);
        }
      }
      return best;
    },
  };
}

/* ---------------- neural client (Layer 2) ---------------- */
export function buildPrototypes() {
  const out = [];
  for (const [intent, def] of Object.entries(INTENTS)) for (const text of def.examples || []) out.push({ intent, text });
  return out;
}

export class NeuralClient {
  constructor({ workerUrl, onStatus } = {}) {
    this.workerUrl = workerUrl || new URL('./ai-worker.js', import.meta.url);
    this.onStatus = onStatus || (() => {});
    this.ready = false;
    this.loading = false;
    this.worker = null;
    this.seq = 0;
    this.waiters = new Map();
  }

  start() {
    if (this.ready || this.loading) return;
    this.loading = true;
    if (!this.worker) {
      this.worker = new Worker(this.workerUrl, { type: 'module' });
      this.worker.onmessage = (e) => this._on(e.data || {});
      this.worker.onerror = (e) => {
        this.loading = false;
        this.ready = false;
        this._flushWaiters(null);
        this.onStatus({ type: 'error', message: e.message || 'Worker error' });
      };
    }
    this.worker.postMessage({ type: 'init', prototypes: buildPrototypes() });
  }

  _flushWaiters(val) {
    this.waiters.forEach((fn) => {
      try { fn(val); } catch (_) {}
    });
    this.waiters.clear();
  }

  _on(m) {
    if (m.type === 'ready') {
      this.loading = false;
      this.ready = true;
    } else if (m.type === 'error' || m.type === 'cleared') {
      this.loading = false;
      this.ready = false;
    }
    if ((m.type === 'result' || m.type === 'searchResult') && this.waiters.has(m.requestId)) {
      const fn = this.waiters.get(m.requestId);
      this.waiters.delete(m.requestId);
      fn(m);
    }
    this.onStatus(m);
  }

  _ask(msg, timeout) {
    return new Promise((resolve) => {
      if (!this.worker || !this.ready) return resolve(null);
      const requestId = ++this.seq;
      const timer = setTimeout(() => {
        this.waiters.delete(requestId);
        resolve(null);
      }, timeout);
      this.waiters.set(requestId, (r) => {
        clearTimeout(timer);
        resolve(r);
      });
      this.worker.postMessage({ ...msg, requestId });
    });
  }

  classify(candidates, timeout = 6000) {
    return this._ask({ type: 'classify', candidates, topK: 8 }, timeout);
  }

  /** Semantic search over verses/stories/diary/vault/memory: index once, search by feeling. */
  index(name, docs) {
    if (this.worker && this.ready) {
      this.worker.postMessage({ type: 'index', name, docs });
    }
  }

  async search(name, query, topK = 3, timeout = 6000) {
    const r = await this._ask({ type: 'search', name, query, topK }, timeout);
    return (r && r.results) || [];
  }

  clear() {
    this.ready = false;
    this.loading = false;
    this._flushWaiters(null);
    if (this.worker) {
      this.worker.postMessage({ type: 'clear' });
    } else {
      this.onStatus({ type: 'cleared' });
    }
  }
}

/* ---------------- per-instance formatting helpers ---------------- */
function makeFormatters(nowFn) {
  return {
    now: () => nowFn(),
    time: (t) => (t ? `${t.h % 12 || 12}:${String(t.m).padStart(2, '0')} ${t.h >= 12 ? 'PM' : 'AM'}` : ''),
    days(rep) {
      if (!rep) return '';
      if (rep.length === 7) return 'every day';
      if (rep.join() === '1,2,3,4,5') return 'on weekdays';
      if (rep.join() === '0,6') return 'on weekends';
      const names = rep.map((i) => DAYNAMES[i].slice(0, 3));
      return 'every ' + (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.slice(-1) : names[0]);
    },
    date(d) {
      if (!d) return '';
      const diff = Math.round((startOfDay(d) - startOfDay(nowFn())) / 864e5);
      if (diff === 0) return 'today';
      if (diff === 1) return 'tomorrow';
      if (diff === -1) return 'yesterday';
      return `${d.getDate()} ${MONTHNAMES[d.getMonth()]}`;
    },
    dateLong: (d) => `${DAYNAMES[d.getDay()]}, ${d.getDate()} ${MONTHNAMES[d.getMonth()]} ${d.getFullYear()}`,
    when(s) { return s.repeat ? ' ' + this.days(s.repeat) : s.date && this.date(s.date) !== 'today' ? ' ' + this.date(s.date) : ''; },
    verse: (r) => { const d = r && r.data; return d && d.text ? `\n\n“${d.text}”${d.ref ? ' — ' + d.ref : ''}` : ''; },
    part() { const h = nowFn().getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night'; },
    nowHM() { const d = nowFn(); return { h: d.getHours(), m: d.getMinutes() }; },
  };
}

/* ---------------- dialogue ---------------- */
// Separate Telugu match from ASCII \b so "అవును", "కాదు", "లేదు" match reliably!
const YES = /^(?:(?:y|yes|yeah|yep|yup|ya|yea|sure|ok|okay|correct|right|exactly|that'?s right|please do|do it|go ahead|haan|avunu|avnu)\b|అవును(?:\s|$))/;
const NO = /^(?:(?:n|no|nope|nah|not really|wrong|incorrect|cancel|stop|never ?mind|don'?t|no thanks|kadu|kaadu|ledu)\b|(?:కాదు|లేదు)(?:\s|$))/;
const CRISIS = /(?:kill myself|end my life|want to die|wanna die|suicid|don'?t want to live|no reason to live|better off dead|hurt myself|harm myself|self[- ]harm|cut myself)/;

export function createJonathan(opts = {}) {
  const cfg = {
    high: 0.62, mid: 0.40, low: 0.26, margin: 0.07,
    calib: [0.30, 0.85], neuralWeight: 0.7, maxSlotRetries: 2,
    crisisText: "I'm really glad you told me, and I'm worried about you. Your life matters. Please reach out to someone right now — a family member, a pastor, or a close friend — and don't stay alone with this. In India you can call Tele-MANAS at 14416 (free, 24/7) or 112 in an emergency. I'm here with you too.",
    ...(opts.config || {}),
  };
  const actions = opts.actions || {};
  const neural = opts.neural || null;
  const nowFn = opts.now || (() => new Date());
  const f = makeFormatters(nowFn);
  const rand = opts.random || Math.random;
  const lex = buildLexicon();
  const ctx = { name: opts.userName || null, lastIntent: null, lastMood: null, turn: 0 };
  const lastPick = {};
  let pending = null;

  const fmt = (str) => String(str).replace(/\{n\}/g, ctx.name ? ', ' + ctx.name : '');
  function pick(pool, key) {
    if (!Array.isArray(pool)) return fmt(pool);
    let i = Math.floor(rand() * pool.length);
    if (pool.length > 1 && lastPick[key] === i) i = (i + 1) % pool.length;
    lastPick[key] = i;
    return fmt(pool[i]);
  }
  const out = (reply, extra = {}) => ({ reply, intent: null, band: null, quickReplies: [], ...extra });
  const labelOf = (id, slots) => INTENTS[id].label(slots, f);

  /* ----- understanding ----- */
  async function understand(raw) {
    const n = normalize(raw);
    const cands = variants(n);
    const lexMap = lex.rank(cands);
    const isTeluguInput = hasTelugu(raw);
    let nMap = null;
    // Skip English-only MiniLM neural fusion on Telugu-script input so lexical Telugu matches aren't penalized
    if (neural && neural.ready && !isTeluguInput) {
      const r = await neural.classify(cands.slice(0, 3));
      if (r && Array.isArray(r.ranked)) nMap = new Map(r.ranked.map((x) => [x.intent, x.score]));
    }
    const slots = extractSlots(raw, n);
    const [lo, hi] = cfg.calib;
    const ranked = Object.keys(INTENTS).map((id) => {
      const l = lexMap.get(id) || 0;
      let s = l;
      if (nMap) {
        const nc = clamp(((nMap.get(id) || 0) - lo) / (hi - lo));
        s = Math.max(cfg.neuralWeight * nc + (1 - cfg.neuralWeight) * l, l * 0.85);
      }
      const b = INTENTS[id].boost ? INTENTS[id].boost(slots, n) : 0;
      return { intent: id, score: clamp(s + (s > 0.15 ? b : 0)), lex: l, neural: nMap ? nMap.get(id) || 0 : null };
    }).sort((a, b) => b.score - a.score);
    const top = ranked[0], second = ranked[1];
    const gap = top.score - second.score;
    let band, options = [];
    if (top.score >= cfg.mid && gap < cfg.margin && second.score >= cfg.mid) {
      band = 'ambiguous';
      options = ranked.filter((r) => r.score >= cfg.mid && top.score - r.score < cfg.margin * 1.5).slice(0, 3);
    } else if (top.score >= cfg.high) band = 'high';
    else if (top.score >= cfg.mid) band = 'confirm';
    else if (top.score >= cfg.low) { band = 'suggest'; options = ranked.filter((r) => r.score >= cfg.low).slice(0, 3); }
    else band = 'none';
    return { raw, n, slots, ranked, intent: top.intent, score: top.score, gap, band, options };
  }

  /* ----- slot handling ----- */
  function finalize(id, s) {
    const def = INTENTS[id];
    const o = { ...s, ...(def.fixed || {}) };
    if (o.timeRaw) {
      o.time = resolveTime(o.timeRaw, { now: nowFn(), wake: !!def.wake });
      if (o.timeRaw.end) o.endTime = resolveTime(o.timeRaw.end, { now: nowFn(), wake: !!def.wake });
    }
    const d = parseDate(o._n || '', nowFn(), def.datePref || 'future');
    if (d && d.date) o.date = d.date;
    if (d && d.from) { o.from = d.from; o.to = d.to; }
    if (def.fill) def.fill(o);
    return o;
  }
  const hasSlot = (o, k) => o[k] != null && o[k] !== '';
  function missingSlot(def, o) {
    for (const need of def.needs || []) {
      if (Array.isArray(need)) { if (!need.some((k) => hasSlot(o, k))) return need[0]; }
      else if (!hasSlot(o, need)) return need;
    }
    return null;
  }
  function fillSlot(slot, raw, n) {
    if (slot === 'time') { const t = parseTime(n, { bare: true }); return t ? { timeRaw: t } : null; }
    if (slot === 'name') { const nm = extractName(raw, true); return nm ? { name: nm } : null; }
    if (slot === 'date') { const d = parseDate(n, nowFn(), 'past'); return d ? { _n: n } : null; }
    if (slot === 'keyword') { const k = extractKeyword(n) || (n.split(' ').length <= 3 ? n : null); return k ? { keyword: k } : null; }
    return n ? { [slot]: raw.trim() } : null;
  }

  /* ----- acting ----- */
  async function execute(id, slots, extra = {}) {
    const def = INTENTS[id];
    const o = finalize(id, slots);
    const miss = missingSlot(def, o);
    if (miss) {
      pending = { kind: 'slot', intent: id, slots, ask: miss, tries: 0 };
      return out(pick((def.ask && def.ask[miss]) || [`Could you tell me the ${miss}?`], id + ':ask'), { intent: id, band: extra.band, awaiting: miss });
    }
    let res = null;
    if (def.action) {
      const fn = actions[def.action];
      if (!fn) return out(`I understood that you want me to ${labelOf(id, o)} — but that part isn't connected yet.`, { intent: id, band: extra.band, unwired: def.action });
      try { res = await fn(o, ctx); } catch (e) { return out('Sorry, something went wrong while I tried to do that.', { intent: id, error: String(e) }); }
      if (res && res.ok === false) return out(res.say || "I couldn't do that just now.", { intent: id, band: extra.band, data: res.data });
    }
    ctx.lastIntent = id;
    if (def.group === 'mood') ctx.lastMood = def.fixed && def.fixed.mood;
    if (id === 'set_name' && o.name) ctx.name = o.name;
    const text = (res && res.say) || pick(def.done ? def.done(o, res, f) : ['Done.'], id + ':done');
    return out(text, { intent: id, band: extra.band, slots: o, data: res && res.data, quickReplies: (res && res.quickReplies) || def.quick || [] });
  }

  function askConfirm(u) {
    const def = INTENTS[u.intent];
    const alts = u.ranked.slice(1, 3).filter((r) => r.score >= cfg.low).map((r) => ({ intent: r.intent, slots: u.slots }));
    pending = { kind: 'confirm', intent: u.intent, slots: u.slots, alts };
    const lbl = labelOf(u.intent, finalize(u.intent, u.slots));
    const text = def.confirm && u.band === 'high'
      ? `Just to be sure — you want me to ${lbl}?`
      : def.confirmText ? def.confirmText() : pick([`Did you mean you'd like me to ${lbl}?`, `Just checking — do you want me to ${lbl}?`], 'confirm');
    return out(text, { intent: u.intent, band: 'confirm', quickReplies: ['Yes', 'No'] });
  }
  function askChoose(u, intro) {
    const opts2 = u.options.map((r) => ({ intent: r.intent, slots: u.slots }));
    pending = { kind: 'choose', options: opts2 };
    const labels = opts2.map((o) => labelOf(o.intent, finalize(o.intent, o.slots)));
    const list = labels.length === 2 ? `${labels[0]}, or ${labels[1]}` : labels.slice(0, -1).join(', ') + ', or ' + labels.slice(-1);
    return out(`${intro} Did you mean to ${list}?`, { band: u.band, options: labels, quickReplies: labels.map(cap).concat('None of these') });
  }

  async function route(u) {
    const def = INTENTS[u.intent];
    if (u.band === 'high') return def.confirm ? askConfirm(u) : execute(u.intent, u.slots, { band: 'high' });
    if (u.band === 'confirm') return def.group === 'chat' ? execute(u.intent, u.slots, { band: 'confirm' }) : askConfirm(u);
    if (u.band === 'ambiguous') return askChoose(u, 'I want to be sure I understand you.');
    if (u.band === 'suggest') return askChoose(u, "I'm not completely sure what you meant.");
    const q = /\?\s*$/.test(u.raw);
    return out(q ? "That's a good question, but I can't answer it yet. I'm best at your day, your prayers, your diary, verses and stories. Want to try one of those?" : pick(FRIENDLY_FALLBACKS, 'fallback'),
      { band: 'none', quickReplies: ['What can you do?', 'Tell me a story', 'Give me a verse'] });
  }

  /* ----- pending replies ----- */
  async function handlePending(raw, n) {
    const p = pending;
    const short = n.split(' ').length <= 4;
    if (p.kind === 'confirm') {
      if (short && YES.test(n)) { pending = null; return execute(p.intent, p.slots, { band: 'confirmed' }); }
      if (short && NO.test(n)) {
        pending = null;
        const rest = n.replace(/^(?:no|nope|nah|wrong|not really)[, ]*/, '').replace(/^(?:i (?:meant|mean|said)|it was)\s*/, '').trim();
        if (rest.length > 3) return route(await understand(rest));
        if (p.alts.length) {
          const u = { options: p.alts.map((a) => ({ intent: a.intent })), slots: p.slots, band: 'suggest' };
          return askChoose(u, 'Sorry about that!');
        }
        return out('Sorry about that! Tell me again what you need, in your own words.', { quickReplies: ['What can you do?'] });
      }
      pending = null; return null;
    }
    if (p.kind === 'choose') {
      if (/\b(?:none|neither|nothing|no)\b/.test(n) && short) { pending = null; return out('Okay. Tell me again in other words, or ask “what can you do?”.', { quickReplies: ['What can you do?'] }); }
      let idx = -1;
      const ord = n.match(/^(?:the )?(1|2|3|first|second|third|a|b|c)\b/);
      if (ord) idx = { 1: 0, first: 0, a: 0, 2: 1, second: 1, b: 1, 3: 2, third: 2, c: 2 }[ord[1]];
      else if (short && YES.test(n)) idx = 0;
      if (idx >= 0 && p.options[idx]) { pending = null; return execute(p.options[idx].intent, p.options[idx].slots, { band: 'chosen' }); }
      const u = await understand(raw);
      const hit = p.options.find((o) => o.intent === u.intent);
      pending = null;
      if (hit && u.score >= cfg.mid) {
        // Preserve turn-1 _n (e.g., "tomorrow") if turn-2 didn't include a new date
        const mergedSlots = { ...p.options[0].slots, ...u.slots, _n: u.slots.dateText ? u.slots._n : p.options[0].slots._n };
        return execute(u.intent, mergedSlots, { band: 'chosen' });
      }
      return route(u);
    }
    if (p.kind === 'slot') {
      if (short && NO.test(n)) { pending = null; return out('No problem, cancelled.'); }
      const got = fillSlot(p.ask, raw, n);
      if (got) { pending = null; return execute(p.intent, { ...p.slots, ...got }, { band: 'slot' }); }
      const u = await understand(raw);
      if (u.band === 'high' && u.intent !== p.intent) { pending = null; return route(u); }
      if (++p.tries >= cfg.maxSlotRetries) { pending = null; return out("Let's leave that for now. Tell me again whenever you're ready."); }
      const hint = { time: 'For example: “6:30 am” or “in 20 minutes”.', keyword: 'A single word like “peace” or a date like “3 December” works.' }[p.ask] || '';
      return out(`I didn't catch that. ${hint}`.trim(), { awaiting: p.ask });
    }
    pending = null; return null;
  }

  /* ----- public API ----- */
  async function say(text) {
    const raw = String(text || '').trim();
    if (!raw) return out('');
    ctx.turn++;
    const n = normalize(raw);
    if (CRISIS.test(n)) {
      pending = null;
      return out(cfg.crisisText, { intent: 'crisis', band: 'high', quickReplies: ['I just need to talk', 'Give me a verse'] });
    }
    if (pending) { const r = await handlePending(raw, n); if (r) return r; }
    if (!pending && n.split(' ').length <= 2 && (YES.test(n) || NO.test(n)) && !/\b(?:stop|cancel)\b/.test(n)) {
      return out(YES.test(n) ? "Yes to what? 😊 Tell me what you'd like to do." : 'Okay, no problem. Is there anything else I can help with?');
    }
    return route(await understand(raw));
  }

  return {
    say, understand,
    reset() { pending = null; },
    getContext: () => ({ ...ctx }),
    setName(nm) { ctx.name = nm; },
    exportState: () => JSON.stringify({ name: ctx.name, lastMood: ctx.lastMood }),
    importState(j) { try { const o = JSON.parse(j); ctx.name = o.name || ctx.name; ctx.lastMood = o.lastMood || null; } catch (_) {} },
    /** Developer tool: see how Jonathan ranks a sentence. */
    async debug(text) {
      const u = await understand(text);
      return { band: u.band, top: u.ranked.slice(0, 5).map((r) => `${r.intent} ${r.score.toFixed(2)} (lex ${r.lex.toFixed(2)}${r.neural != null ? ', neural ' + r.neural.toFixed(2) : ''})`), slots: u.slots };
    },
  };
}
