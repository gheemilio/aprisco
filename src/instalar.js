/* App instalável (PWA): registra o service worker e guarda o convite de instalação do navegador.
   Dentro do Claude (artefato) nada disso é usado. */
const dentroDoClaude = () => !!(window.claude && typeof window.claude.use === 'function');
let convite = null;
const ouvintes = new Set();
const avisa = () => { for (const f of ouvintes) f(); };

export function iniciarPWA() {
  if (dentroDoClaude()) return;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; avisa(); });
  addEventListener('appinstalled', () => { convite = null; avisa(); });
  const seguro = location.protocol === 'https:' || location.hostname === 'localhost';
  if ('serviceWorker' in navigator && seguro) navigator.serviceWorker.register('/sw.js').catch(e => console.warn('service worker', e));
}
export const aoMudarInstalacao = f => ouvintes.add(f);
export const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const podeInstalarDireto = () => !!convite;
export const ehIPhone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const ehCelular = () => matchMedia('(max-width: 899px)').matches || /android|iphone|ipad/i.test(navigator.userAgent);
export async function instalarAgora() {
  if (!convite) return false;
  convite.prompt();
  const { outcome } = await convite.userChoice;
  convite = null; avisa();
  return outcome === 'accepted';
}
/* a cor do topo do celular acompanha a cor litúrgica do dia */
export function corDoTopo(cor) { const m = document.querySelector('meta[name="theme-color"]'); if (m && cor) m.content = cor; }
