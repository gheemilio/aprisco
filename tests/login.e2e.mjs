/* Testa o caminho do Supabase de ponta a ponta, com a biblioteca real do Supabase no navegador
   e um servidor Supabase falso (interceptado pelo Playwright):
   e-mail → código → entra como dono → configuração inicial → grava no banco → sair.
   Também cobre: e-mail sem convite, código errado e limite de envio de e-mails. */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const PORTA = 4175, URL = `http://localhost:${PORTA}/`;
const srv = spawn('npx', ['vite', 'preview', '--port', String(PORTA), '--strictPort'], { stdio: 'ignore' });
const fim = c => { srv.kill(); process.exit(c); };

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (sub, email) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, email, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.x`;

function servidorFalso({ convites }) {
  const docs = new Map(), equipe = new Map(), log = [];
  let limite = false;
  const mesclar = (a, b) => { if (!a || typeof a !== 'object' || Array.isArray(a) || !b || typeof b !== 'object' || Array.isArray(b)) return b; const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = mesclar(r[k], v); return r; };
  const quem = req => { const t = (req.headers()['authorization'] || '').split(' ')[1] || ''; try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url')); } catch { return null; } };
  async function rota(route) {
    const req = route.request(), u = new globalThis.URL(req.url()), p = u.pathname, m = req.method();
    const json = (b, st = 200) => route.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(b) });
    log.push(`${m} ${p}`);
    if (p === '/auth/v1/otp') { if (limite) return json({ code: 'over_email_send_rate_limit', msg: 'limite' }, 429); return json({}); }
    if (p === '/auth/v1/verify') {
      const b = JSON.parse(req.postData()); if (b.token !== '123456') return json({ code: 'otp_expired', msg: 'Token has expired or is invalid' }, 403);
      const id = '00000000-0000-0000-0000-' + Buffer.from(b.email).toString('hex').slice(0, 12).padEnd(12, '0');
      return json({ access_token: jwt(id, b.email), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r', user: { id, email: b.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } });
    }
    if (p === '/auth/v1/logout') return route.fulfill({ status: 204 });
    const eu = quem(req);
    if (p === '/rest/v1/rpc/entrar') { if (!equipe.has(eu.sub) && convites[eu.email]) { equipe.set(eu.sub, convites[eu.email]); delete convites[eu.email]; } return json(equipe.get(eu.sub) || null); }
    if (p === '/rest/v1/rpc/mesclar_doc') { const b = JSON.parse(req.postData()), k = b.p_colecao + '/' + b.p_id; if (!docs.has(k)) return json({ code: 'P0002', message: 'documento inexistente' }, 400); docs.set(k, mesclar(docs.get(k), b.p_patch)); return json(docs.get(k)); }
    if (p === '/rest/v1/docs' || p === '/rest/v1/privado') {
      if (!equipe.has(eu?.sub)) return json([]);
      const f = [...u.searchParams].filter(([k, v]) => v.startsWith('eq.')).map(([k, v]) => [k, v.slice(3)]);
      const lin = [...docs].map(([k, d]) => ({ colecao: k.split('/')[0], id: k.split('/').slice(1).join('/'), dados: d, user_id: eu.sub })).filter(l => p === '/rest/v1/docs' ? !l.colecao.startsWith('_priv') : l.colecao === '_priv' + eu.sub);
      const casa = l => f.every(([k, v]) => k === 'user_id' || String(l[k]) === v);
      if (m === 'GET') { const r = lin.filter(casa); return (req.headers()['accept'] || '').includes('vnd.pgrst.object') ? (r.length ? json(r[0]) : json({ code: 'PGRST116' }, 406)) : json(r); }
      if (m === 'POST') { const b = [].concat(JSON.parse(req.postData())); for (const l of b) docs.set((p === '/rest/v1/docs' ? l.colecao : '_priv' + eu.sub) + '/' + l.id, l.dados); return route.fulfill({ status: 201, body: '' }); }
      if (m === 'DELETE') { for (const l of lin.filter(casa)) docs.delete((p === '/rest/v1/docs' ? l.colecao : '_priv' + eu.sub) + '/' + l.id); return route.fulfill({ status: 204, body: '' }); }
    }
    return json({ message: 'rota não simulada: ' + p }, 404);
  }
  return { rota, docs, equipe, log, setLimite: v => { limite = v; } };
}

async function entrar(page, email, codigo = '123456') {
  await page.getByRole('heading', { name: 'Entrar no Aprisco' }).waitFor();
  await page.fill('input[name=email]', email);
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await page.getByRole('heading', { name: 'Digite o código' }).waitFor();
  await page.fill('input[name=codigo]', codigo);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

try {
  for (let i = 0; i < 50; i++) { try { await fetch(URL); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
  const S = servidorFalso({ convites: { 'pastor@ex.org': 'dono' } });
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 420, height: 800 } });
  await ctx.route(/supabase\.co\/(auth|rest)\//, S.rota);
  await ctx.routeWebSocket(/supabase\.co\/realtime/, () => {});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message));
  const ok = m => console.log('ok  ' + m);

  // limite de e-mails
  await page.goto(URL);
  S.setLimite(true);
  await page.getByRole('heading', { name: 'Entrar no Aprisco' }).waitFor();
  await page.fill('input[name=email]', 'pastor@ex.org');
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await page.getByText(/limite de envio de e-mails/).waitFor(); ok('limite de e-mails mostra aviso claro');
  S.setLimite(false);

  // código errado, depois certo
  await page.reload();
  await entrar(page, 'Pastor@Ex.org', '000000');
  await page.getByText(/Código incorreto ou vencido/).waitFor(); ok('código errado é recusado com aviso');
  await page.fill('input[name=codigo]', '123 456');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('heading', { name: 'Bem-vindo ao Aprisco' }).waitFor({ timeout: 10000 }); ok('código certo: entra como dono e vê a configuração inicial');
  assert.equal([...S.equipe.values()][0], 'dono');

  // configuração inicial grava no "banco"
  await page.fill('input[name=nome]', 'Igreja Metodista de Teste');
  await page.getByRole('button', { name: 'Começar do zero' }).click();
  await page.getByText('Tudo pronto').waitFor();
  assert.equal(S.docs.get('config/igreja')?.nome, 'Igreja Metodista de Teste'); ok('configuração gravada no banco');

  // cadastra uma pessoa e registra presença (usa mescla por mês)
  await page.goto(URL + '#pessoas');
  await page.getByRole('button', { name: 'Nova pessoa' }).first().click();
  await page.fill('input[name=nome]', 'Ana Souza');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.getByText('Cadastro salvo.').waitFor();
  assert.ok([...S.docs.keys()].some(k => k.startsWith('pessoas/'))); ok('pessoa gravada no banco');
  await page.goto(URL + '#presenca');
  await page.getByRole('button', { name: 'Registrar presença' }).first().click();
  await page.locator('.ck', { hasText: 'Ana Souza' }).click();
  await page.getByRole('button', { name: 'Salvar presença' }).click();
  await page.getByText(/Presença salva: 1 marcados/).waitFor();
  assert.ok([...S.docs.keys()].some(k => k.startsWith('pres/'))); ok('presença gravada no banco');

  // continua logado ao recarregar; Ajustes mostra dono e e-mail
  await page.goto(URL + '#ajustes'); await page.reload();
  await page.getByText('Seu nível de acesso: dono do app').waitFor();
  await page.getByText('pastor@ex.org').first().waitFor(); ok('sessão persiste após recarregar; Ajustes mostra dono');

  // sair
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await page.getByRole('heading', { name: 'Entrar no Aprisco' }).waitFor(); ok('sair volta para a tela de entrada');

  // e-mail sem convite
  await entrar(page, 'estranho@ex.org');
  await page.getByRole('heading', { name: 'Sua conta ainda não tem acesso' }).waitFor(); ok('e-mail sem convite não vê dados');

  // link vencido no endereço
  await page.getByRole('button', { name: 'Sair e entrar com outro e-mail' }).click();
  await page.getByRole('heading', { name: 'Entrar no Aprisco' }).waitFor();
  await page.goto('about:blank');
  await page.goto(URL + '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  await page.getByText(/Esse link já venceu ou já foi usado/).waitFor(); ok('link vencido mostra aviso claro');

  await browser.close();
  assert.deepEqual(erros, [], 'erros na página:\n' + erros.join('\n'));
  console.log('\nLogin e gravação pelo Supabase: tudo certo.');
  fim(0);
} catch (e) { console.error(e); fim(1); }
