/* Ponto único de contato com a plataforma.
   Hoje: banco, usuário e downloads do Claude (quando o app roda como artefato),
   ou banco local no navegador (quando aberto fora do Claude).
   Na etapa 2, um adaptador do Supabase entra aqui com a mesma interface de `db`:
   doc(path).get/set/update/delete/onSnapshot e collection(path).where/get/onSnapshot/doc/add. */
import { fakeDb } from './dados/local.js';

const temClaude = () => !!(window.claude && typeof window.claude.use === 'function');

/* Devolve { mode: 'cloud'|'local'|'noaccess', db, uid, role:{owner,admin,write} } */
export async function conectar() {
  if (!temClaude()) return { mode: 'local', db: fakeDb(), uid: 'local', role: { owner: true, admin: true, write: true } };
  let db = null, user = null;
  try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); } catch (e) { console.warn(e); }
  if (!db) return { mode: 'noaccess' };
  if (!user) return { mode: 'cloud', db, uid: null, role: { owner: false, admin: null, write: null } };
  const [own, ed, wr, id] = await Promise.all([() => user.isOwner(), () => user.canEdit(), () => user.can('data.write'), () => user.id()].map(f => Promise.resolve().then(f).catch(() => null)));
  return { mode: 'cloud', db, uid: id || null, role: { owner: !!own, admin: own ? true : (ed == null ? null : !!ed), write: own ? true : (wr == null ? null : !!wr) } };
}

export async function downloadsDoClaude() {
  if (!temClaude()) return null;
  try { return await window.claude.use('downloads'); } catch (e) { return null; }
}
