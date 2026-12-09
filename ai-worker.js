/* ============================================================
   JONATHAN — ON-DEVICE NEURAL SEMANTIC BRAIN (Web Worker) v3.5
   Transformers.js + Xenova/all-MiniLM-L6-v2 (q8, ~23 MB, cached)
   100% client-side, free, offline after the first download.
   ============================================================ */
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = 'Xenova/all-MiniLM-L6-v2';
const DIM = 384;
const BATCH = 24;

let extractor = null;
let isReady = false;
let protoIntents = [];
let protoMat = null;
let intentRows = new Map();
const indexes = new Map();
const queryCache = new Map();

/* ---------- single-connection IndexedDB cache for embeddings ---------- */
const DB_NAME = 'jonathan-neural';
const STORE = 'vec';
let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(STORE)) {
        r.result.createObjectStore(STORE);
      }
    };
    r.onsuccess = () => {
      const db = r.result;
      db.onversionchange = () => {
        try { db.close(); } catch (_) {}
        dbPromise = null;
      };
      res(db);
    };
    r.onerror = () => {
      dbPromise = null;
      rej(r.error);
    };
  });
  return dbPromise;
}

async function closeDB() {
  if (!dbPromise) return;
  const p = dbPromise;
  dbPromise = null;
  try {
    const db = await p;
    db.close();
  } catch (_) {}
}

async function cacheGet(key) {
  try {
    const db = await openDB();
    return await new Promise((res) => {
      const q = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      q.onsuccess = () => res(q.result || null);
      q.onerror = () => res(null);
    });
  } catch (_) {
    return null;
  }
}

async function cachePut(key, val) {
  try {
    const db = await openDB();
    await new Promise((res) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(val, key);
      tx.oncomplete = tx.onerror = () => res();
    });
  } catch (_) {}
}

function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}

/* ---------- embedding ---------- */
function dot(a, aOff, b) {
  let s = 0;
  for (let i = 0; i < DIM; i++) s += a[aOff + i] * b[i];
  return s;
}

async function embedMany(texts, onBatch) {
  const out = new Float32Array(texts.length * DIM);
  for (let i = 0; i < texts.length; i += BATCH) {
    const chunk = texts.slice(i, i + BATCH);
    const t = await extractor(chunk, { pooling: 'mean', normalize: true });
    out.set(t.data, i * DIM);
    if (onBatch) onBatch(Math.min(texts.length, i + BATCH), texts.length);
  }
  return out;
}

async function embedQuery(text) {
  if (queryCache.has(text)) {
    const v = queryCache.get(text);
    queryCache.delete(text);
    queryCache.set(text, v);
    return v;
  }
  const v = await embedMany([text]);
  queryCache.set(text, v);
  if (queryCache.size > 200) queryCache.delete(queryCache.keys().next().value);
  return v;
}

async function embedCached(kind, texts, onBatch) {
  const key = `${kind}:${MODEL_ID}:${texts.length}:${hash(texts.join('\u0001'))}`;
  const hit = await cacheGet(key);
  if (hit && hit.length === texts.length * DIM) return hit;
  const mat = await embedMany(texts, onBatch);
  cachePut(key, mat);
  return mat;
}

/* ---------- init ---------- */
async function initModel(prototypes) {
  try {
    self.postMessage({ type: 'status', state: 'loading', progress: 2, message: 'Starting neural engine...' });

    if (!extractor) {
      const fileProgress = new Map();
      extractor = await pipeline('feature-extraction', MODEL_ID, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (info) => {
          if (!info) return;
          if (info.status === 'progress' && info.file) {
            fileProgress.set(info.file, typeof info.progress === 'number' ? info.progress : 0);
            let sum = 0;
            fileProgress.forEach((v) => { sum += v; });
            const avg = Math.min(90, Math.max(5, Math.round(sum / fileProgress.size)));
            self.postMessage({
              type: 'progress',
              progress: avg,
              file: info.file,
              message: `Downloading MiniLM (${avg}%)...`
            });
          } else if (info.status === 'done' && info.file) {
            fileProgress.set(info.file, 100);
          }
        },
      });
    }

    self.postMessage({ type: 'progress', progress: 92, file: 'Indexing intents...', message: 'Indexing intents...' });

    const list = (Array.isArray(prototypes) ? prototypes : []).filter((p) => p && p.intent && p.text);
    protoIntents = list.map((p) => p.intent);
    protoMat = list.length
      ? await embedCached('proto', list.map((p) => p.text), (done, total) => {
          const pct = 92 + Math.round((done / total) * 7);
          self.postMessage({ type: 'progress', progress: pct, file: 'Indexing intents...', message: `Indexing intents (${pct}%)...` });
        })
      : new Float32Array(0);
    intentRows = new Map();
    protoIntents.forEach((intent, row) => {
      if (!intentRows.has(intent)) intentRows.set(intent, []);
      intentRows.get(intent).push(row);
    });

    isReady = true;
    self.postMessage({ type: 'ready', count: protoIntents.length });
  } catch (err) {
    isReady = false;
    self.postMessage({ type: 'error', message: String((err && err.message) || err || 'Could not load neural model') });
  }
}

/* ---------- intent classification ---------- */
async function classify(requestId, candidates, topK = 8) {
  if (!isReady || !extractor || !protoMat || !protoMat.length) {
    self.postMessage({ type: 'result', requestId, intent: null, score: 0, ranked: [], margin: 0 });
    return;
  }
  try {
    const best = new Map();
    const list = (Array.isArray(candidates) ? candidates : []).slice(0, 4);
    for (const raw of list) {
      const text = String(raw || '').trim();
      if (!text) continue;
      const v = await embedQuery(text);
      intentRows.forEach((rows, intent) => {
        let top1 = -Infinity;
        let top2 = -Infinity;
        for (const r of rows) {
          const s = dot(protoMat, r * DIM, v);
          if (s > top1) {
            top2 = top1;
            top1 = s;
          } else if (s > top2) {
            top2 = s;
          }
        }
        if (top2 === -Infinity) top2 = top1;
        const combined = top1 * 0.8 + top2 * 0.2;
        const cur = best.get(intent);
        if (!cur || combined > cur.score) best.set(intent, { score: combined, text });
      });
    }
    const ranked = [...best.entries()]
      .map(([intent, o]) => ({ intent, score: Number(o.score.toFixed(4)), matchedText: o.text }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
    const top = ranked[0] || null;
    self.postMessage({
      type: 'result',
      requestId,
      intent: top ? top.intent : null,
      score: top ? top.score : 0,
      matchedText: top ? top.matchedText : '',
      margin: ranked.length > 1 ? Number((ranked[0].score - ranked[1].score).toFixed(4)) : 0,
      ranked,
    });
  } catch (err) {
    self.postMessage({
      type: 'result',
      requestId,
      intent: null,
      score: 0,
      ranked: [],
      margin: 0,
      error: String((err && err.message) || 'Classification error')
    });
  }
}

/* ---------- semantic search over your own verses / stories / diary / vault ---------- */
async function buildIndex(name, docs) {
  try {
    if (!extractor) throw new Error('Neural engine is not ready yet');
    const idxName = String(name || 'default');
    const list = (Array.isArray(docs) ? docs : []).filter((d) => d && d.id != null && d.text);
    const mat = list.length ? await embedCached('idx:' + idxName, list.map((d) => d.text)) : new Float32Array(0);
    indexes.set(idxName, { ids: list.map((d) => d.id), mat });
    self.postMessage({ type: 'indexed', name: idxName, count: list.length });
  } catch (err) {
    self.postMessage({ type: 'error', message: String((err && err.message) || 'Could not build index') });
  }
}

async function search(requestId, name, query, topK = 3) {
  const idxName = String(name || 'default');
  try {
    const idx = indexes.get(idxName);
    const text = String(query || '').trim();
    if (!extractor || !idx || !idx.ids.length || !text) {
      self.postMessage({ type: 'searchResult', requestId, name: idxName, results: [] });
      return;
    }
    const v = await embedQuery(text);
    const scored = idx.ids.map((id, i) => ({ id, score: Number(dot(idx.mat, i * DIM, v).toFixed(4)) }));
    scored.sort((a, b) => b.score - a.score);
    self.postMessage({ type: 'searchResult', requestId, name: idxName, results: scored.slice(0, topK) });
  } catch (err) {
    self.postMessage({
      type: 'searchResult',
      requestId,
      name: idxName,
      results: [],
      error: String((err && err.message) || 'Search error')
    });
  }
}

/* ---------- cache clearing ---------- */
async function clearModelCaches() {
  try {
    extractor = null;
    protoMat = null;
    protoIntents = [];
    intentRows = new Map();
    indexes.clear();
    queryCache.clear();
    isReady = false;

    if (typeof caches !== 'undefined') {
      for (const k of await caches.keys()) {
        if (/transformers|huggingface|onnx/i.test(k)) await caches.delete(k);
      }
    }

    await closeDB();
    await new Promise((resolve) => {
      try {
        const req = indexedDB.deleteDatabase(DB_NAME);
        req.onsuccess = req.onerror = req.onblocked = () => resolve();
      } catch (_) {
        resolve();
      }
    });

    self.postMessage({ type: 'cleared' });
  } catch (err) {
    self.postMessage({ type: 'error', message: String((err && err.message) || 'Could not clear cache') });
  }
}

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'init') initModel(msg.prototypes || []);
  else if (msg.type === 'classify') classify(msg.requestId, msg.candidates || [], msg.topK || 8);
  else if (msg.type === 'index') buildIndex(msg.name, msg.docs || []);
  else if (msg.type === 'search') search(msg.requestId, msg.name, msg.query, msg.topK || 3);
  else if (msg.type === 'clear') clearModelCaches();
});
