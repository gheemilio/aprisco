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
  const erroLink = lerErroDoLink();
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true } });
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return telaLogin(sb, erroLink);
  const sair = async () => { await sb.auth.signOut(); location.replace(location.pathname); };
  const conta = { email: session.user.email, sair, sb };
  const { data: papel, error } = await sb.rpc('entrar');
  if (error) { console.warn(error); return { mode: 'noaccess', motivo: 'erro', conta }; }
  if (!PAPEIS[papel]) return { mode: 'noaccess', motivo: 'sem-convite', conta };
  return { mode: 'supabase', db: supabaseDb(sb, session.user.id), uid: session.user.id, role: { ...PAPEIS[papel] }, papel, conta };
}

/* Se o link do e-mail voltou com erro (vencido, já usado…), o Supabase o informa no endereço. */
function lerErroDoLink() {
  const h = new URLSearchParams(location.hash.slice(1)), q = new URLSearchParams(location.search);
  const cod = h.get('error_code') || q.get('error_code'), desc = h.get('error_description') || q.get('error_description');
  if (!cod && !desc) return '';
  return cod === 'otp_expired' ? 'Esse link já venceu ou já foi usado. Peça um código novo abaixo.' : 'O link de acesso não funcionou. Peça um código novo abaixo.';
}

const msgErroAuth = e => {
  const st = +e?.status || 0, c = String(e?.code || '');
  if (st === 429 || c === 'over_email_send_rate_limit' || c === 'over_request_rate_limit') return 'O limite de envio de e-mails foi atingido. Aguarde alguns minutos (pode levar até uma hora) e tente de novo.';
  if (c === 'otp_expired' || st === 403) return 'Código incorreto ou vencido. Confira os números ou peça um código novo.';
  return 'Não foi possível concluir agora. Verifique a conexão e tente de novo.';
};

/* Entrada em dois passos: e-mail → código de verificação enviado por e-mail.
   (O e-mail também traz um link; os dois funcionam, mas o código não depende do navegador.) */
function telaLogin(sb, aviso = '') {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const main = document.getElementById('main');
  document.body.classList.add('sem-nav');
  let indo = false;
  const entrou = () => { if (!indo) { indo = true; location.replace(location.pathname); } };
  const aviso_ = m => m ? `<p class="hint" role="status" style="margin-top:4px">${m}</p>` : '';

  const pedeEmail = (msg = '', email = '') => {
    main.innerHTML = `<div class="onb"><h1>Entrar no Aprisco</h1><p class="lead">Digite o seu e-mail. Enviaremos um código de acesso.</p>
<form class="frm" id="f-login"><label class="f"><span>E-mail</span><input name="email" type="email" required autocomplete="email" value="${esc(email)}"></label>
<div class="acts"><button class="btn pri">Enviar código</button></div>${aviso_(msg)}</form></div>`;
    const f = document.getElementById('f-login');
    f.onsubmit = async e => {
      e.preventDefault();
      const em = f.email.value.trim().toLowerCase(); f.querySelector('button').disabled = true;
      const { error } = await sb.auth.signInWithOtp({ email: em, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) { console.warn(error); pedeEmail(msgErroAuth(error), em); return; }
      pedeCodigo(em);
    };
  };

  const pedeCodigo = (email, msg = '') => {
    main.innerHTML = `<div class="onb"><h1>Digite o código</h1><p class="lead">Enviamos um código para <b>${esc(email)}</b>. Ele chega em até um minuto; confira também a caixa de spam.</p>
<form class="frm" id="f-cod"><label class="f"><span>Código</span><input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,12}" required autofocus style="font-size:24px;letter-spacing:.2em;max-width:240px"></label>
<div class="acts"><button class="btn pri">Entrar</button><button type="button" class="btn ghost" id="b-outro">Usar outro e-mail</button></div>${aviso_(msg)}</form></div>`;
    const f = document.getElementById('f-cod');
    document.getElementById('b-outro').onclick = () => pedeEmail('', email);
    f.onsubmit = async e => {
      e.preventDefault();
      const token = f.codigo.value.replace(/\D/g, ''); f.querySelector('button').disabled = true;
      const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
      if (error) { console.warn(error); pedeCodigo(email, msgErroAuth(error)); return; }
      entrou();
    };
  };

  pedeEmail(aviso);
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_IN') entrou(); });
  return new Promise(() => {});
}

export async function downloadsDoClaude() {
  if (!temClaude()) return null;
  try { return await window.claude.use('downloads'); } catch (e) { return null; }
}
