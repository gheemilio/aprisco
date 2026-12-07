/* Ponto único de contato com a plataforma. Três modos:
   - 'cloud'    : rodando como artefato dentro do Claude (banco e usuário do Claude)
   - 'supabase' : app independente; login por link no e-mail e banco no Supabase
   - 'local'    : dados só neste navegador (testes, ou ?local na URL)
   conectar() devolve { mode, db, uid, role:{owner,admin,write}, conta? } ou { mode:'noaccess' }. */
import { fakeDb } from './dados/local.js';
import { supabaseDb } from './dados/supabase.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const temClaude = () => !!(window.claude && typeof window.claude.use === 'function');
const PAPEIS = {
  dono: { owner: true, admin: true, write: true },
  editor: { owner: false, admin: true, write: true },
  colaborador: { owner: false, admin: false, write: true }
};

export async function conectar() {
  if (temClaude()) return conectarClaude();
  const local = new URLSearchParams(location.search).has('local');
  if (!local && SUPABASE_URL && SUPABASE_KEY) return conectarSupabase();
  return { mode: 'local', db: fakeDb(), uid: 'local', role: { owner: true, admin: true, write: true } };
}

async function conectarClaude() {
  let db = null, user = null;
  try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); } catch (e) { console.warn(e); }
  if (!db) return { mode: 'noaccess' };
  if (!user) return { mode: 'cloud', db, uid: null, role: { owner: false, admin: null, write: null } };
  const [own, ed, wr, id] = await Promise.all([() => user.isOwner(), () => user.canEdit(), () => user.can('data.write'), () => user.id()].map(f => Promise.resolve().then(f).catch(() => null)));
  return { mode: 'cloud', db, uid: id || null, role: { owner: !!own, admin: own ? true : (ed == null ? null : !!ed), write: own ? true : (wr == null ? null : !!wr) } };
}

async function conectarSupabase() {
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true } });
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return telaLogin(sb);
  const sair = async () => { await sb.auth.signOut(); location.replace(location.pathname); };
  const conta = { email: session.user.email, sair, sb };
  const { data: papel, error } = await sb.rpc('entrar');
  if (error) { console.warn(error); return { mode: 'noaccess', motivo: 'erro', conta }; }
  if (!PAPEIS[papel]) return { mode: 'noaccess', motivo: 'sem-convite', conta };
  return { mode: 'supabase', db: supabaseDb(sb, session.user.id), uid: session.user.id, role: { ...PAPEIS[papel] }, papel, conta };
}

/* Tela de entrada: pede o e-mail e envia um link de acesso. Não devolve nada até a pessoa voltar pelo link. */
function telaLogin(sb) {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const main = document.getElementById('main');
  document.body.classList.add('sem-nav');
  const desenha = (msg = '', email = '') => {
    main.innerHTML = `<div class="onb"><h1>Entrar no Aprisco</h1><p class="lead">Digite o seu e-mail. Enviaremos um link de acesso; é só abrir o link neste aparelho.</p>
<form class="frm" id="f-login"><label class="f"><span>E-mail</span><input name="email" type="email" required autocomplete="email" value="${esc(email)}"></label>
<div class="acts"><button class="btn pri">Enviar link de acesso</button></div>${msg ? `<p class="hint" role="status">${msg}</p>` : ''}</form></div>`;
    const f = document.getElementById('f-login');
    f.onsubmit = async e => {
      e.preventDefault();
      const em = f.email.value.trim().toLowerCase(), b = f.querySelector('button');
      b.disabled = true;
      const { error } = await sb.auth.signInWithOtp({ email: em, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) { console.warn(error); desenha(error.status === 429 ? 'Muitos pedidos seguidos. Aguarde um minuto e tente de novo.' : 'Não foi possível enviar o link agora. Confira o e-mail e tente de novo.', em); return; }
      desenha(`Link enviado para <b>${esc(em)}</b>. Abra o seu e-mail e toque em “Entrar”. Pode fechar esta página.`, em);
    };
  };
  desenha();
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_IN') location.reload(); });
  return new Promise(() => {});
}

export async function downloadsDoClaude() {
  if (!temClaude()) return null;
  try { return await window.claude.use('downloads'); } catch (e) { return null; }
}
