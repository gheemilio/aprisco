/* Gera os ícones do app (PNG) a partir do desenho em SVG: uma porta em arco,
   "Eu sou a porta das ovelhas" (Jo 10.7) — o aprisco é o curral das ovelhas.
   Uso: node scripts/icones.mjs */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const FUNDO = '#3b1c59', OURO = '#ffcc4d';
/* escala: 0..100; "margem" encolhe o desenho para a zona segura dos ícones adaptáveis (maskable) */
const desenho = (margem = 0, raio = 22) => {
  const s = 1 - margem * 2, t = v => (margem * 100 + v * s).toFixed(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="${raio}" fill="${FUNDO}"/>
  <path d="M${t(30)} ${t(80)} V${t(46)} A${(20 * s).toFixed(2)} ${(20 * s).toFixed(2)} 0 0 1 ${t(70)} ${t(46)} V${t(80)}" fill="none" stroke="#fff" stroke-width="${(7 * s).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M${t(22)} ${t(80)} H${t(78)}" stroke="#fff" stroke-width="${(7 * s).toFixed(2)}" stroke-linecap="round"/>
  <circle cx="${t(50)}" cy="${t(60)}" r="${(6.5 * s).toFixed(2)}" fill="${OURO}"/>
</svg>`;
};

const browser = await chromium.launch();
const page = await browser.newPage();
async function png(svg, tam, arquivo) {
  await page.setViewportSize({ width: tam, height: tam });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${tam}" height="${tam}" `)}</body></html>`);
  writeFileSync(arquivo, await page.screenshot({ omitBackground: true }));
}
await png(desenho(0, 22), 192, 'public/icones/icone-192.png');
await png(desenho(0, 22), 512, 'public/icones/icone-512.png');
await png(desenho(0.1, 0), 512, 'public/icones/icone-maskable-512.png');
await png(desenho(0.06, 0), 180, 'public/icones/apple-touch-icon.png');
writeFileSync('public/icones/favicon.svg', desenho(0, 22));
await browser.close();
console.log('Ícones gerados em public/icones/');
