/* Teste de fumaça: abre o app (modo local), carrega os dados de exemplo
   e percorre todas as telas, falhando se houver erro no console ou tela quebrada.
   Uso: npm run build && npm run e2e */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const PORTA = 4173, BASE = `http://localhost:${PORTA}/`, URL = BASE + '?local';
const srv = spawn('npx', ['vite', 'preview', '--port', String(PORTA), '--strictPort'], { stdio: 'ignore' });
const fim = code => { srv.kill(); process.exit(code); };
try {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const erros = [];
  page.on('pageerror', e => erros.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
  await page.goto(URL);
  await page.getByRole('heading', { name: 'Bem-vindo ao Aprisco' }).waitFor();
  await page.fill('input[name=nome]', 'Igreja Metodista de Teste');
  await page.getByRole('button', { name: 'Explorar com dados de exemplo' }).click();
  await page.getByText('Dados de exemplo prontos').waitFor({ timeout: 30000 });
  const telas = ['painel', 'pessoas', 'presenca', 'grupos', 'ministerios', 'lideranca', 'financeiro', 'agenda', 'ajustes'];
  for (const t of telas) {
    await page.goto(URL + '#' + t);
    await page.waitForTimeout(250);
    const h1 = await page.locator('main h1').first().textContent();
    assert.ok(h1 && !/Algo deu errado/.test(h1), `tela ${t} quebrou: ${h1}`);
    console.log(`ok  ${t.padEnd(12)} ${h1.trim()}`);
  }
  // abre um cadastro e o formulário de presença
  await page.goto(URL + '#pessoas');
  await page.locator('main .list .row').first().click();
  await page.locator('#sheet:not([hidden])').waitFor();
  await page.keyboard.press('Escape');
  await page.goto(URL + '#painel');
  await page.getByRole('button', { name: 'Registrar presença' }).first().click();
  await page.getByRole('button', { name: 'Salvar presença' }).click();
  await page.getByText(/Presença salva/).waitFor();
  console.log('ok  fluxo de registrar presença');
  await page.screenshot({ path: 'tests/painel.png' });
  await browser.close();
  assert.deepEqual(erros, [], 'erros no navegador:\n' + erros.join('\n'));
  console.log('\nTudo certo: nenhuma tela quebrada, nenhum erro no console.');
  fim(0);
} catch (e) { console.error(e); fim(1); }
