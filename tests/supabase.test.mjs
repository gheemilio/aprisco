/* Testa o adaptador do Supabase (src/dados/supabase.js) contra um cliente falso em memória,
   que imita as respostas do Supabase e a mescla feita pela função mesclar_doc do banco. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supabaseDb, traduzErro } from '../src/dados/supabase.js';

const espera = () => new Promise(r => setTimeout(r, 5));
function mesclar(a, b) { if (!a || typeof a !== 'object' || Array.isArray(a) || !b || typeof b !== 'object' || Array.isArray(b)) return b; const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = v && typeof v === 'object' && !Array.isArray(v) && r[k] && typeof r[k] === 'object' && !Array.isArray(r[k]) ? mesclar(r[k], v) : v; return r; }

function clienteFalso({ negar = [] } = {}) {
  const T = { docs: [], privado: [] }, chamadas = [];
  const clone = o => JSON.parse(JSON.stringify(o));
  function from(tab) {
    let op = 'select', linha = null; const fl = [];
    const exec = () => {
      chamadas.push({ tab, op });
      const casa = r => fl.every(([c, v]) => r[c] === v);
      if (negar.includes(tab + ':' + op)) return { data: null, error: { code: '42501', message: 'rls' } };
      if (op === 'select') return { data: clone(T[tab].filter(casa)), error: null };
      if (op === 'delete') { T[tab] = T[tab].filter(r => !casa(r)); return { data: null, error: null }; }
      if (op === 'upsert') { const pk = tab === 'docs' ? ['colecao', 'id'] : ['user_id', 'id']; const i = T[tab].findIndex(r => pk.every(k => r[k] === linha[k])); if (i >= 0) T[tab][i] = clone(linha); else T[tab].push(clone(linha)); return { data: null, error: null }; }
    };
    const q = {
      select() { op = 'select'; return q; }, delete() { op = 'delete'; return q; }, upsert(l) { op = 'upsert'; linha = l; return q; },
      eq(c, v) { fl.push([c, v]); return q; },
      maybeSingle() { const r = exec(); return Promise.resolve({ ...r, data: r.data && r.data[0] ? r.data[0] : null }); },
      then(ok, ko) { return Promise.resolve(exec()).then(ok, ko); }
    };
    return q;
  }
  async function rpc(nome, a) {
    const tab = nome === 'mesclar_doc' ? 'docs' : 'privado';
    const r = T[tab].find(x => (tab === 'docs' ? x.colecao === a.p_colecao : true) && x.id === a.p_id);
    if (!r) return { data: null, error: { code: 'P0002', message: 'documento inexistente' } };
    r.dados = mesclar(r.dados, a.p_patch); return { data: clone(r.dados), error: null };
  }
  return { T, chamadas, from, rpc };
}

test('set, get e delete de documento', async () => {
  const sb = clienteFalso(), db = supabaseDb(sb, 'u1');
  await db.doc('pessoas/p1').set({ nome: 'Ana' });
  assert.deepEqual(sb.T.docs[0], { ...sb.T.docs[0], colecao: 'pessoas', id: 'p1', dados: { nome: 'Ana' } });
  const s = await db.doc('pessoas/p1').get();
  assert.equal(s.exists, true); assert.equal(s.data().nome, 'Ana');
  await db.doc('pessoas/p1').delete();
  assert.equal((await db.doc('pessoas/p1').get()).exists, false);
});

test('update mescla itens do mês sem apagar os outros', async () => {
  const sb = clienteFalso(), db = supabaseDb(sb, 'u1');
  await db.doc('pres/2026-12').set({ mes: '2026-12', it: { a: { data: '2026-12-06', pres: { p1: 1 } } } });
  await db.doc('pres/2026-12').update({ it: { b: { data: '2026-12-07' } } });
  await db.doc('pres/2026-12').update({ it: { a: { pres: { p2: 1 } } } });
  const d = (await db.doc('pres/2026-12').get()).data();
  assert.deepEqual(Object.keys(d.it).sort(), ['a', 'b']);
  assert.deepEqual(d.it.a.pres, { p1: 1, p2: 1 });
  assert.equal(d.it.a.data, '2026-12-06');
});

test('update em documento inexistente vira invalid_argument (o app então cria o documento)', async () => {
  const db = supabaseDb(clienteFalso(), 'u1');
  await assert.rejects(db.doc('fin/2026-12').update({ it: {} }), e => e.code === 'invalid_argument');
});

test('onSnapshot de coleção com filtro, e aviso após gravações', async () => {
  const sb = clienteFalso(), db = supabaseDb(sb, 'u1');
  await db.doc('pres/2025-12').set({ mes: '2025-12', it: {} });
  const vistos = [];
  const parar = db.collection('pres').where('mes', '>=', '2026-01').onSnapshot(s => vistos.push(s.docs.map(d => d.id)));
  await espera();
  assert.deepEqual(vistos.at(-1), []);
  await db.doc('pres/2026-01').set({ mes: '2026-01', it: {} });
  assert.deepEqual(vistos.at(-1), ['2026-01']);
  parar();
  await db.doc('pres/2026-02').set({ mes: '2026-02', it: {} });
  assert.deepEqual(vistos.at(-1), ['2026-01'], 'depois de parar, não recebe mais');
});

test('onSnapshot de documento', async () => {
  const db = supabaseDb(clienteFalso(), 'u1'), vistos = [];
  db.doc('config/igreja').onSnapshot(s => vistos.push(s.exists ? s.data().nome : null));
  await espera();
  await db.doc('config/igreja').set({ nome: 'Igreja X' });
  assert.deepEqual(vistos, [null, 'Igreja X']);
});

test('espaço privado vai para a tabela privado, só do próprio usuário', async () => {
  const sb = clienteFalso(), db = supabaseDb(sb, 'u1');
  await db.doc('data/users/u1/pp-p1').set({ texto: 'sigilo' });
  assert.equal(sb.T.privado[0].user_id, 'u1'); assert.equal(sb.T.docs.length, 0);
  const s = await db.collection('data/users/u1').get();
  assert.equal(s.docs[0].data().texto, 'sigilo');
  assert.throws(() => db.doc('data/users/OUTRO/pp-p1'), e => e.code === 'invalid_argument');
});

test('negativa do banco (regra de acesso) vira invalid_argument', async () => {
  const db = supabaseDb(clienteFalso({ negar: ['docs:upsert'] }), 'u1');
  await assert.rejects(db.doc('fin/x').set({}), e => e.code === 'invalid_argument');
});

test('tradução de erros', () => {
  assert.equal(traduzErro({ status: 429 }).code, 'resource_exhausted');
  assert.equal(traduzErro(new TypeError('Failed to fetch')).code, 'unavailable');
  assert.equal(traduzErro({ code: 'P0002' }).code, 'invalid_argument');
});
