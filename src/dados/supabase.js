/* Adaptador do Supabase com a mesma interface de banco que o app já usa
   (a do banco do Claude e de ./local.js):

     db.doc('pessoas/abc').get() / .set(dados) / .update(parcial) / .delete() / .onSnapshot(fn, erro)
     db.collection('pres').where('mes', '>=', '2026-01').get() / .onSnapshot(fn, erro)

   Caminhos:
     'colecao/id'            → tabela docs (colecao, id, dados)
     'data/users/<uid>/id'   → tabela privado, só da própria pessoa (anotações sigilosas)

   update() faz mescla profunda no servidor (função mesclar_doc), de forma atômica,
   para duas pessoas gravando no mesmo mês não apagarem o que a outra gravou. */

const META = Object.freeze({ fromCache: false, hasPendingWrites: false });
const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
const cmp = (a, op, v) => op === '==' ? a === v : op === '!=' ? a !== v : op === '>=' ? a >= v : op === '<=' ? a <= v : op === '>' ? a > v : op === '<' ? a < v : true;

/* Converte erros do Supabase nos códigos que o app entende (ver errMsg em app.js). */
export function traduzErro(err) {
  if (err && err.code && ['invalid_argument', 'unavailable', 'resource_exhausted', 'not_granted'].includes(err.code)) return err;
  const c = String(err?.code || ''), st = +err?.status || 0, msg = String(err?.message || err || '');
  let code = 'unavailable';
  if (c === 'P0002' || c === '42501' || c === 'PGRST116' || st === 401 || st === 403) code = 'invalid_argument';
  else if (st === 429) code = 'resource_exhausted';
  const e = new Error(msg || code); e.code = code; e.causa = err; return e;
}

export function supabaseDb(sb, uid) {
  const PRIV = `data/users/${uid}`;

  function alvo(path) {
    const s = String(path).split('/').filter(Boolean);
    if (s[0] === 'data' && s[1] === 'users') {
      if (s[2] !== uid) throw traduzErro({ code: '42501', message: 'espaço privado de outra pessoa' });
      return { tabela: 'privado', colecao: '', id: s[3] };
    }
    return { tabela: 'docs', colecao: s[0], id: s[1] };
  }
  const chave = a => a.tabela + '|' + a.colecao;
  const base = a => a.tabela === 'docs' ? sb.from('docs').select('id,dados').eq('colecao', a.colecao) : sb.from('privado').select('id,dados').eq('user_id', uid);
  const filtro = a => q => a.tabela === 'docs' ? q.eq('colecao', a.colecao).eq('id', a.id) : q.eq('user_id', uid).eq('id', a.id);
  async function ok(p) { const r = await p; if (r.error) throw traduzErro(r.error); return r.data; }

  /* cache por coleção, alimentado pela carga inicial e pelo tempo real */
  const cache = new Map(), carga = new Map(), ouvintes = new Set();
  function carregar(a) {
    const k = chave(a);
    if (!carga.has(k)) {
      const p = ok(base(a)).then(rows => { const m = new Map(); for (const r of rows) m.set(r.id, r.dados); cache.set(k, m); return m; });
      p.catch(() => carga.delete(k));
      carga.set(k, p);
    }
    return carga.get(k);
  }
  function aplicar(k, id, dados) {
    const m = cache.get(k); if (!m) return;
    if (dados === undefined) { if (!m.has(id)) return; m.delete(id); } else m.set(id, dados);
    for (const o of ouvintes) if (o.k === k && (o.id == null || o.id === id)) o.disparar();
  }

  /* tempo real: uma assinatura para tudo */
  let canal = null;
  function ligarTempoReal() {
    if (canal || !sb.channel) return;
    const recebe = tabela => p => {
      const novo = p.new && Object.keys(p.new).length ? p.new : null, velho = p.old || {};
      const linha = novo || velho;
      const k = tabela === 'docs' ? 'docs|' + linha.colecao : 'privado|';
      aplicar(k, linha.id, p.eventType === 'DELETE' ? undefined : novo?.dados);
    };
    canal = sb.channel('aprisco')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, recebe('docs'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'privado', filter: `user_id=eq.${uid}` }, recebe('privado'))
      .subscribe();
  }

  const snapDoc = (id, dados) => ({ id, exists: dados !== undefined && dados !== null, data: () => clone(dados) ?? undefined, metadata: META });
  const snapCol = (m, fl) => {
    const docs = [...m.keys()].sort().filter(id => fl.every(([f, op, v]) => cmp(m.get(id)?.[f], op, v))).map(id => snapDoc(id, m.get(id)));
    return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: META };
  };
  function ouvir(a, id, disparo, erro) {
    ligarTempoReal();
    const o = { k: chave(a), id, disparar: disparo };
    let vivo = true;
    carregar(a).then(() => { if (vivo) { ouvintes.add(o); disparo(); } }, e => { if (vivo && erro) erro(e); });
    return () => { vivo = false; ouvintes.delete(o); };
  }

  function docRef(path) {
    const a = alvo(path), k = chave(a);
    return {
      id: a.id, path,
      async get() {
        const r = await ok(filtro(a)(a.tabela === 'docs' ? sb.from('docs').select('dados') : sb.from('privado').select('dados')).maybeSingle());
        return snapDoc(a.id, r ? r.dados : undefined);
      },
      async set(d) {
        const linha = a.tabela === 'docs' ? { colecao: a.colecao, id: a.id, dados: d, atualizado: new Date().toISOString() } : { user_id: uid, id: a.id, dados: d, atualizado: new Date().toISOString() };
        await ok(sb.from(a.tabela).upsert(linha));
        aplicar(k, a.id, clone(d));
      },
      async update(d) {
        const r = a.tabela === 'docs'
          ? await ok(sb.rpc('mesclar_doc', { p_colecao: a.colecao, p_id: a.id, p_patch: d }))
          : await ok(sb.rpc('mesclar_privado', { p_id: a.id, p_patch: d }));
        aplicar(k, a.id, r);
      },
      async delete() {
        await ok(filtro(a)(sb.from(a.tabela).delete()));
        aplicar(k, a.id, undefined);
      },
      onSnapshot(next, erro) { return ouvir(a, a.id, () => next(snapDoc(a.id, cache.get(k)?.get(a.id))), erro); },
      collection: c => colRef(path + '/' + c)
    };
  }

  function query(path, fl) {
    const a = path === PRIV ? { tabela: 'privado', colecao: '' } : alvo(path + '/_');
    return {
      where: (f, op, v) => query(path, [...fl, [f, op, v]]),
      orderBy() { return this; }, limit() { return this; },
      async get() { const rows = await ok(base(a)); return snapCol(new Map(rows.map(r => [r.id, r.dados])), fl); },
      onSnapshot(next, erro) { return ouvir(a, null, () => next(snapCol(cache.get(chave(a)) || new Map(), fl)), erro); }
    };
  }
  function colRef(path) {
    return Object.assign(query(path, []), { path, doc: id => docRef(path + '/' + id) });
  }

  return { doc: docRef, collection: colRef, fechar: () => { if (canal) sb.removeChannel(canal); canal = null; } };
}
