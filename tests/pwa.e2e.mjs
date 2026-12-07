/* Testa o app instalável: manifesto e ícones, service worker, abrir sem internet
   e a verificação oficial do Chrome de que o app pode ser instalado. */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const PORTA = 4176, BASE = `http://localhost:${PORTA}/`, URL = BASE + '?local';
const srv = spawn('npx', ['vite', 'preview', '--port', String(PORTA), '--strictPort'], { stdio: 'ignore' });
const fim = c => { srv.kill(); process.exit(c); };
const ok = m => console.log('ok  ' + m);
try {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); break; } catch { await new Promise(r => setTimeout(r, 200)); } }

  const man = await (await fetch(BASE + 'manifest.webmanifest')).json();
  assert.equal(man.display, 'standalone'); assert.equal(man.start_url, '/');
  for (const i of man.icons) { const r = await fetch(BASE + i.src.slice(1)); assert.equal(r.status, 200, i.src); assert.match(r.headers.get('content-type'), /image\/png/); }
  assert.ok(man.icons.some(i => i.purpose === 'maskable')); ok('manifesto e ícones');

  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 420, height: 800 } });
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message));
  await page.goto(URL);
  await page.getByRole('heading', { name: 'Bem-vindo ao Aprisco' }).waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.getByRole('heading', { name: 'Bem-vindo ao Aprisco' }).waitFor();
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller)); ok('service worker ativo');

  const cdp = await ctx.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors, [], JSON.stringify(installabilityErrors)); ok('Chrome confirma: o app pode ser instalado');

  await page.fill('input[name=nome]', 'Igreja de Teste');
  await page.getByRole('button', { name: 'Começar do zero' }).click();
  await page.getByText('Tudo pronto').waitFor();
  await page.goto(URL + '#ajustes');
  await page.getByRole('heading', { name: 'Instalar no celular' }).waitFor();
  await page.getByText('Adicionar à tela inicial').waitFor(); ok('Ajustes explica como instalar');

  await ctx.setOffline(true);
  await page.reload();
  await page.getByRole('heading', { name: 'Ajustes' }).waitFor();
  ok('sem internet: o app abre pela cópia guardada no aparelho');
  await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); dispatchEvent(new Event('offline')); });
  await page.getByText('Sem conexão com a internet').waitFor(); ok('sem internet: avisa que as alterações não serão salvas');
  await ctx.setOffline(false);

  await browser.close();
  assert.deepEqual(erros, [], erros.join('\n'));
  console.log('\nApp instalável: tudo certo.');
  fim(0);
} catch (e) { console.error(e); fim(1); }
