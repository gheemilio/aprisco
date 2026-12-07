import { nid } from '../util/id.js';

/* banco local (quando o arquivo é aberto fora do Claude) com a mesma interface do db */
export function fakeDb() {
  const KEY = 'aprisco.local.v1';
  let docs = {};
  try { docs = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { docs = {}; }
  const subs = new Set(), meta = { fromCache: false, hasPendingWrites: false };
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(docs)); } catch (e) { /* sem armazenamento */ } };
  const notify = () => { save(); for (const s of subs) setTimeout(s.fire, 0); };
  const merge = (a, b) => { for (const k of Object.keys(b)) { const v = b[k]; if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge(a[k], v); else a[k] = clone(v); } return a; };
  const snap = p => ({ id: p.split('/').pop(), exists: !!docs[p], data: () => clone(docs[p]) || undefined, metadata: meta });
  const cmp = (a, op, v) => op === '==' ? a === v : op === '!=' ? a !== v : op === '>=' ? a >= v : op === '<=' ? a <= v : op === '>' ? a > v : op === '<' ? a < v : true;
  function docRef(p) {
    return {
      id: p.split('/').pop(), path: p,
      get: async () => snap(p),
      set: async d => { docs[p] = clone(d); notify(); },
      update: async d => { if (!docs[p]) { const e = new Error('missing'); e.code = 'invalid_argument'; throw e; } merge(docs[p], d); notify(); },
      delete: async () => { delete docs[p]; notify(); },
      onSnapshot(next) { const s = { fire: () => next(snap(p)) }; subs.add(s); setTimeout(s.fire, 20); return () => subs.delete(s); },
      collection: c => colRef(p + '/' + c)
    };
  }
  function query(p, fl) {
    const run = () => { const pre = p + '/', n = p.split('/').length + 1, out = []; for (const k of Object.keys(docs).sort()) { if (!k.startsWith(pre) || k.split('/').length !== n) continue; if (fl.every(([f, op, v]) => cmp(docs[k][f], op, v))) out.push(snap(k)); } return { docs: out, size: out.length, empty: !out.length, docChanges: () => [], metadata: meta }; };
    return { where: (f, op, v) => query(p, [...fl, [f, op, v]]), orderBy() { return this; }, limit() { return this; }, get: async () => run(), onSnapshot(next) { const s = { fire: () => next(run()) }; subs.add(s); setTimeout(s.fire, 20); return () => subs.delete(s); } };
  }
  function colRef(p) { return Object.assign(query(p, []), { path: p, doc: id => docRef(p + '/' + (id || nid())), add: async d => { const r = docRef(p + '/' + nid()); await r.set(d); return r; } }); }
  return { doc: docRef, collection: colRef };
}

