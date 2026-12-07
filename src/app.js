/* Aprisco · Gestão da Igreja
   Interface e regras do app. O acesso a banco, usuário e downloads fica em ./plataforma.js. */
import { nid } from './util/id.js';
import { conectar, downloadsDoClaude } from './plataforma.js';
import { iniciarPWA, aoMudarInstalacao, instalado, podeInstalarDireto, instalarAgora, ehIPhone, ehCelular, corDoTopo } from './instalar.js';
import { carregarEquipe, convidar, cancelarConvite, mudarPapel, removerDaEquipe } from './equipe.js';

/* ===================== utilidades ===================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"></use></svg>`;
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const hoje = () => iso(new Date());
const agoraHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
const dow = s => pd(s).getDay();
const mesAtual = () => hoje().slice(0, 7);
const addM = (m, n) => { const [y, mm] = m.split('-').map(Number); const d = new Date(y, mm - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const dias = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const domDe = s => addD(s, -dow(s));
const hm2m = h => { const [a, b] = String(h || '0:0').split(':').map(Number); return (a || 0) * 60 + (b || 0); };
const m2hm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESC = MES.map(m => m.slice(0, 3));
const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIAC = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const okD = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s), okM = m => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m);
const fData = s => okD(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—';
const fDM = s => okD(s) ? `${+s.slice(8, 10)} ${MESC[+s.slice(5, 7) - 1]}` : '';
const fMes = m => okM(m) ? `${MES[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}` : '';
const fMesC = m => okM(m) ? `${MESC[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}` : '';
const fLongo = s => { if (!okD(s)) return ''; const d = pd(s); return `${DIA[d.getDay()]}, ${d.getDate()} de ${MES[d.getMonth()]}`; };
const idade = n => { if (!n) return null; const t = new Date(), d = pd(n); let a = t.getFullYear() - d.getFullYear(); if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--; return a >= 0 && a < 130 ? a : null; };
const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const nfmt = v => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const pMoney = s => { s = String(s ?? '').trim().replace(/[^\d,.-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const v = parseFloat(s); return isFinite(v) ? Math.round(v * 100) / 100 : 0; };
const plural = (n, a, b) => `${nfmt(n)} ${n === 1 ? a : b}`;
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const byNome = (a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
const pnome1 = n => String(n || '').trim().split(/\s+/)[0] || '';
const waLink = (tel, msg) => { let d = String(tel || '').replace(/\D/g, ''); if (d.length < 10) return ''; if (!(d.startsWith('55') && d.length >= 12)) d = '55' + d; return 'https://wa.me/' + d + (msg ? '?text=' + encodeURIComponent(msg) : ''); };
const opt = (v, t, sel) => `<option value="${esc(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}>${esc(t)}</option>`;
const chip = (t, k = '', i = '') => `<span class="chip ${k}">${i ? ic(i) : ''}${esc(t)}</span>`;
const av = (nome, lg) => { const p = String(nome || '?').trim().split(/\s+/); const t = (p[0]?.[0] || '?') + (p.length > 1 ? p[p.length - 1][0] : ''); return `<span class="av${lg ? ' lg' : ''}" aria-hidden="true">${esc(t.toUpperCase())}</span>`; };
const waBtn = (tel, msg, label = 'Enviar mensagem pelo WhatsApp') => { const u = waLink(tel, msg); return u ? `<a class="ib wa" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(label)}" title="${esc(label)}">${ic('chat')}</a>` : ''; };
const strip = o => { const c = JSON.parse(JSON.stringify(o)); delete c.id; return c; };
const sum = a => a.reduce((s, v) => s + (Number(v) || 0), 0);

/* ===================== ano litúrgico ===================== */
function pascoa(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return iso(new Date(y, mo - 1, da)); }
function advento1(y) { const n = `${y}-12-25`; const w = dow(n) || 7; return addD(n, -w - 21); }
const CORES = {
  roxo: { ac: ['#5b2a86', '#c4a2ee'], field: ['#3b1c59', '#21132f'] },
  branco: { ac: ['#8a6a00', '#e2bd55'], field: ['#2e2a24', '#1a1815'] },
  verde: { ac: ['#1f6b45', '#80d6a5'], field: ['#17402d', '#0f261b'] },
  vermelho: { ac: ['#b3261e', '#ff8f85'], field: ['#6b1813', '#3a0e0b'] }
};
function liturgia(t) {
  const y = +t.slice(0, 4), a1 = advento1(y), natal = `${y}-12-25`, P = pascoa(y), cinzas = addD(P, -46), pent = addD(P, 49), ramos = addD(P, -7);
  const dom = dow(t) === 0, nSem = ini => Math.floor(dias(ini, t) / 7) + 1;
  const ano = 'ABC'[((t >= a1 ? y + 1 : y) + 2) % 3];
  let r;
  if (t >= a1 && t < natal) { const n = nSem(a1); r = { nome: dom ? `${n}º Domingo do Advento` : `${n}ª semana do Advento`, cor: 'roxo', velas: n }; }
  else if (t >= natal || t < `${y}-01-06`) r = { nome: 'Tempo do Natal', cor: 'branco', velas: 5 };
  else if (t === `${y}-01-06`) r = { nome: 'Epifania do Senhor', cor: 'branco' };
  else if (t < cinzas) r = { nome: 'Tempo após a Epifania', cor: 'verde' };
  else if (t < ramos) { const d1 = addD(cinzas, 4); r = { nome: t < d1 ? 'Início da Quaresma' : (dom ? `${nSem(d1)}º Domingo da Quaresma` : `${nSem(d1)}ª semana da Quaresma`), cor: 'roxo' }; }
  else if (t < P) r = { nome: t === ramos ? 'Domingo de Ramos' : 'Semana Santa', cor: 'roxo' };
  else if (t < pent) { const n = nSem(P); r = { nome: dom ? (n === 1 ? 'Domingo da Ressurreição' : `${n}º Domingo da Páscoa`) : 'Tempo da Páscoa', cor: 'branco' }; }
  else if (t === pent) r = { nome: 'Domingo de Pentecostes', cor: 'vermelho' };
  else r = { nome: 'Tempo após Pentecostes', cor: 'verde' };
  r.ano = ano; return r;
}
function marcaSVG(L) {
  if (!L || !L.velas) return '<svg class="marca" viewBox="0 0 34 30" aria-hidden="true"><path d="M13 4h8v22l-4-3-4 3z" fill="currentColor" opacity=".9"/></svg>';
  const cores = ['#9b6ad0', '#9b6ad0', '#e690bb', '#9b6ad0'], xs = [5, 12, 22, 29];
  let s = '<svg class="marca" viewBox="0 0 34 30" aria-hidden="true"><path d="M2 26.5c6 2.6 24 2.6 30 0" stroke="#86b886" stroke-width="3" fill="none" stroke-linecap="round"/>';
  xs.forEach((x, i) => { s += `<rect x="${x - 2}" y="12" width="4" height="13" rx="1" fill="${cores[i]}"/>`; if (i < L.velas) s += `<path d="M${x} 4.5c1.9 2.3 1.9 4.4 0 5.8-1.9-1.4-1.9-3.5 0-5.8z" fill="#ffcc4d"/>`; });
  if (L.velas >= 5) s += '<rect x="15" y="9" width="4" height="16" rx="1" fill="#fbfaf7"/><path d="M17 1.5c1.9 2.3 1.9 4.4 0 5.8-1.9-1.4-1.9-3.5 0-5.8z" fill="#ffcc4d"/>';
  return s + '</svg>';
}

/* ===================== vocabulário ===================== */
const SIT = { membro: 'Membro arrolado', batizado: 'Batizado não arrolado', congregado: 'Congregado', visitante: 'Visitante', desligado: 'Desligado do rol' };
const SITC = { membro: 'Membro', batizado: 'Batizado', congregado: 'Congregado', visitante: 'Visitante', desligado: 'Desligado' };
const MODOS = ['Profissão de fé e batismo', 'Confirmação', 'Assunção de votos', 'Transferência de outra igreja metodista', 'Readmissão'];
const MOTIVOS = ['A pedido', 'Votos assumidos em outra igreja', 'Paradeiro ignorado', 'Mais de 1 ano sem frequência', 'Exclusão por julgamento', 'Falecimento', 'Transferência para outra igreja metodista'];
const PARENT = ['Responsável', 'Cônjuge', 'Filho(a)', 'Pai ou mãe', 'Neto(a)', 'Outro'];
const TIPOS = { aconselhamento: 'Aconselhamento', visita: 'Visita domiciliar', hospital: 'Visita hospitalar', acolhida: 'Visita de acolhimento', discipulado: 'Discipulado', reuniao: 'Reunião', outro: 'Outro compromisso' };
const STS = { agendado: 'Agendado', confirmado: 'Confirmado', realizado: 'Realizado', faltou: 'Não compareceu', cancelado: 'Cancelado' };
const FORMAS = ['PIX', 'Dinheiro', 'Transferência', 'Cartão', 'Boleto', 'Cheque'];
const ALVOS = ['Liderança de PG', 'Coordenação de ministério', 'Ensino (Escola Dominical)', 'Louvor e liturgia', 'Cuidado e visitação', 'Outro'];
const OBRIG = [['Expansão Missionária', /expans|mission/], ['Administrativo', /administ/], ['Educação', /educa|escola dominical|ebd/], ['Ação Social', /acao social|diaconi/], ['Trabalho com Crianças', /crianc|infantil/]];

function DEF() {
  return {
    nome: '', local: '', pastor: '',
    cultos: [{ id: 'ebd', nome: 'Escola Dominical', dia: 0, hora: '09:00' }, { id: 'cm', nome: 'Culto da manhã', dia: 0, hora: '10:30' }, { id: 'cn', nome: 'Culto da noite', dia: 0, hora: '18:00' }, { id: 'co', nome: 'Culto de oração', dia: 3, hora: '20:00' }],
    gabinete: [{ dia: 2, ini: '14:00', fim: '18:00' }, { dia: 4, ini: '14:00', fim: '18:00' }], dur: 60,
    contas: [{ id: 'cx', nome: 'Caixa', ini: 0 }, { id: 'bc', nome: 'Conta bancária', ini: 0 }], abertura: mesAtual(),
    catRec: ['Dízimos', 'Ofertas dos cultos', 'Oferta missionária', 'Campanhas', 'Outras receitas'],
    catDesp: ['Sustento pastoral', 'Repasse à Região', 'Água, luz e internet', 'Aluguel e impostos', 'Manutenção', 'Educação cristã', 'Ação social', 'Missões', 'Eventos', 'Tarifas bancárias', 'Outras despesas'],
    trilha: ['Integração em um PG', 'Discipulado básico', 'Serviço em um ministério', 'Curso de formação de líderes', 'Estágio como auxiliar', 'Liderança'],
    acomp: ['Mensagem de boas-vindas', 'Ligação ou visita', 'Convite para um PG', 'Classe de novos membros'],
    eixos: ['Adoração', 'Edificação', 'Restauração', 'Administração'],
    metaPG: 12, exemplo: false
  };
}
function normCfg(c) { const d = DEF(), o = { ...d, ...(c || {}) }; for (const k of ['cultos', 'gabinete', 'contas', 'catRec', 'catDesp', 'trilha', 'acomp', 'eixos']) if (!Array.isArray(o[k])) o[k] = d[k]; o.dur = +o.dur || 60; o.metaPG = +o.metaPG || 12; return o; }

/* ===================== estado ===================== */
const S = {
  mode: 'loading', role: { owner: true, admin: true, write: true }, uid: null,
  cfg: null, pessoas: new Map(), grupos: new Map(), mins: new Map(), pres: {}, fin: {}, agenda: {}, priv: {},
  got: {}, fresh: {}, need: [], stale: false, lost: false, lit: null,
  ui: { qp: '', fsit: 'ativos', fpg: '', faniv: false, presMes: mesAtual(), finMes: mesAtual(), agSem: domDe(hoje()), rolAno: hoje().slice(0, 4) }
};
let DB = null;
const canA = () => S.role.admin !== false;
const canW = () => S.role.write !== false;

/* ===================== escrita ===================== */
const FILA = new Map();
function enfileira(path, fn) { const p = (FILA.get(path) || Promise.resolve()).catch(() => {}).then(fn); FILA.set(path, p); return p; }
async function tenta(fn) { try { return await fn(); } catch (e) { if (e && e.code === 'unavailable') { await sleep(400 + Math.random() * 700); return fn(); } throw e; } }
const W = {
  set: (path, data) => enfileira(path, () => tenta(() => DB.doc(path).set(data))),
  del: path => enfileira(path, () => tenta(() => DB.doc(path).delete())),
  /* grava itens dentro de um documento-balde (mês): {mes, it:{id:{...}}} — mescla sem apagar os demais */
  put(col, doc, itens) {
    const path = col + '/' + doc;
    return enfileira(path, () => tenta(async () => {
      const ref = DB.doc(path);
      try { await ref.update({ it: itens }); }
      catch (e) { if (e && e.code === 'invalid_argument') { const s = await ref.get(); if (!s.exists) { await ref.set({ mes: doc, it: itens }); return; } } throw e; }
    }));
  }
};
const PRIV = () => 'data/users/' + S.uid;
function errMsg(e) {
  const c = e && e.code;
  if (c === 'invalid_argument') return 'Não foi possível salvar. Talvez seu nível de acesso não permita esta alteração.';
  if (c === 'quota_exceeded') return 'O espaço de dados deste app está cheio. Apague registros antigos para continuar.';
  if (c === 'resource_exhausted') return 'Muitas alterações seguidas. Aguarde alguns segundos e tente de novo.';
  if (c === 'revoked' || c === 'not_granted') return 'O acesso aos dados foi interrompido.';
  return 'Não foi possível salvar agora. Verifique a conexão e tente de novo.';
}
async function run(p, ok) {
  try { await p; if (ok) toast(ok); return true; }
  catch (e) { console.warn(e); toast(errMsg(e), 'err'); if (e && e.code === 'invalid_argument' && S.role.write == null) { S.role.write = false; schedule(); } return false; }
}
/* atualização otimista do estado local (o snapshot confirma em seguida) */
function localPut(col, doc, id, e) { const b = S[col][doc] || (S[col][doc] = {}); if (e._del) delete b[id]; else b[id] = { ...(b[id] || {}), ...e, id }; }

/* ===================== avisos, folhas e diálogos ===================== */
function toast(msg, kind = '') { const el = document.createElement('div'); el.className = kind; el.textContent = msg; $('#toast').append(el); setTimeout(() => el.remove(), kind === 'err' ? 6500 : 3200); }
const SH = [];
let foco0 = null;
function openSheet(entry, replace) { if (!SH.length) foco0 = document.activeElement; if (replace) SH.pop(); SH.push(entry); showSheet(true); }
function showSheet(focar) {
  const top = SH[SH.length - 1]; if (!top) return closeSheet();
  $('#sheet-t').textContent = top.title(); $('#sheet-back').hidden = SH.length < 2;
  const b = $('#sheet-b'); b.innerHTML = top.render(); b.scrollTop = 0;
  $('#sheet').hidden = false; document.body.classList.add('noscroll');
  const f = b.querySelector('form'); if (f) syncWhen(f);
  if (top.mount) top.mount(b);
  if (focar) { const el = b.querySelector('[autofocus]') || $('#sheet .sheet-box header .ib:last-child'); try { el && el.focus({ preventScroll: true }); } catch (e) { /* ok */ } }
}
function backSheet() { SH.pop(); if (SH.length) showSheet(true); else closeSheet(); }
function closeSheet() { SH.length = 0; $('#sheet').hidden = true; $('#sheet-b').innerHTML = ''; document.body.classList.remove('noscroll'); if (foco0 && document.contains(foco0)) { try { foco0.focus({ preventScroll: true }); } catch (e) { /* ok */ } } foco0 = null; }
function confirmar(msg, ok = 'Confirmar') {
  return new Promise(res => {
    const d = $('#dlg'); $('#dlg-m').textContent = msg; const b = d.querySelector('[data-ok]'); b.textContent = ok; d.hidden = false;
    const fim = v => { d.hidden = true; d.onclick = null; document.removeEventListener('keydown', esc1, true); res(v); };
    const esc1 = e => { if (e.key === 'Escape') { e.stopPropagation(); fim(false); } };
    d.onclick = e => { if (e.target.closest('[data-ok]')) fim(true); else if (e.target.closest('[data-no]')) fim(false); };
    document.addEventListener('keydown', esc1, true); b.focus();
  });
}
function syncWhen(f) {
  if (!f) return;
  for (const el of $$('[data-when]', f)) { const [nm, vs] = el.dataset.when.split(':'); const c = f.elements[nm]; const v = c ? c.value : ''; el.hidden = !vs.split(',').includes(v); }
}
function formObj(f) {
  const o = {};
  for (const el of f.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') { if (el.name.endsWith('[]')) { const k = el.name.slice(0, -2); (o[k] = o[k] || []); if (el.checked) o[k].push(el.value); } else o[el.name] = el.checked; }
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else if (el.type !== 'submit' && el.type !== 'button') o[el.name] = String(el.value).trim();
  }
  return o;
}
async function copiar(txt) {
  try { await navigator.clipboard.writeText(txt); toast('Copiado. É só colar onde quiser.'); }
  catch (e) { openSheet({ title: () => 'Copiar texto', render: () => `<p class="hint" style="margin-bottom:10px">Selecione e copie o texto abaixo.</p><textarea readonly rows="14">${esc(txt)}</textarea>`, mount: b => { const t = b.querySelector('textarea'); t.focus(); t.select(); } }); }
}
async function salvarArquivo(nome, dados) {
  if (S.mode === 'cloud') {
    const dl = await downloadsDoClaude();
    if (!dl) { copiar(dados); return; }
    try { await dl.save({ filename: nome, data: dados }); toast('Arquivo pronto.'); }
    catch (e) { const c = e && e.code; if (c === 'declined') return; if (c === 'rate_limited') { toast('Aguarde um instante e tente de novo.', 'err'); return; } if (c === 'host_unavailable') { toast('Este app não salva arquivos aqui. Abra o Aprisco no navegador do computador para baixar.', 'err'); return; } copiar(dados); }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([dados], { type: 'text/plain;charset=utf-8' })); a.download = nome; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
}
const csv = rows => '﻿' + rows.map(r => r.map(v => { const s = String(v ?? ''); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n');

/* ===================== dados derivados ===================== */
const pnome = id => (id && S.pessoas.get(id)?.nome) || '';
const gnome = id => (id && S.grupos.get(id)?.nome) || '';
const cultoNome = id => (S.cfg && S.cfg.cultos.find(c => c.id === id)?.nome) || 'Culto';
const marks = e => Object.keys(e.pres || {}).filter(k => e.pres[k]);
const totalEv = e => Math.max(+e.cont || 0, marks(e).length + (+e.vis || 0));
const evNome = e => e.tipo === 'culto' ? cultoNome(e.culto) : e.tipo === 'pg' ? (gnome(e.grupo) || 'Pequeno grupo') : (e.nome || 'Evento');
const tem = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const minsDe = pid => [...S.mins.values()].filter(m => tem(m.membros, pid)).sort(byNome);

function derive() {
  const t = hoje();
  const P = [...S.pessoas.values()].filter(p => p && p.nome).sort(byNome);
  const ativos = P.filter(p => p.sit !== 'desligado');
  const evs = [];
  for (const [mes, it] of Object.entries(S.pres)) for (const e of Object.values(it)) if (e && e.data) evs.push({ ...e, mes });
  evs.sort((a, b) => a.data.localeCompare(b.data));
  const last = new Map(), semPres = new Map(), semTrk = new Set(), semTrkAll = new Set();
  const d90 = addD(t, -90);
  for (const e of evs) {
    if (e.data > t) continue;
    const m = marks(e);
    for (const pid of m) { const l = last.get(pid); if (!l || l < e.data) last.set(pid, e.data); }
    if (e.tipo === 'culto' && m.length) {
      const w = domDe(e.data); semTrkAll.add(w); if (e.data >= d90) semTrk.add(w);
      for (const pid of m) { if (!semPres.has(pid)) semPres.set(pid, new Set()); semPres.get(pid).add(w); }
    }
  }
  const freq = pid => { if (semTrk.size < 3) return null; const s = semPres.get(pid); let n = 0; if (s) for (const w of semTrk) if (s.has(w)) n++; return Math.round(100 * n / semTrk.size); };
  const ausentes = [], semAno = [];
  const primeiro = evs.find(e => e.data <= t)?.data || null;
  for (const p of ativos) {
    if (p.sit !== 'membro' && p.sit !== 'congregado') continue;
    const l = last.get(p.id);
    if (l) { const d = dias(l, t); if (d >= 21 && d < 365) ausentes.push({ p, l, d }); else if (d >= 365 && p.sit === 'membro') semAno.push({ p, l, d }); }
    else if (p.sit === 'membro' && primeiro && dias(primeiro, t) >= 365) semAno.push({ p, l: null, d: null });
  }
  ausentes.sort((a, b) => a.d - b.d);
  const dom = domDe(t), domingos = [];
  for (let i = 11; i >= 0; i--) domingos.push(addD(dom, -7 * i));
  return { t, P, ativos, evs, last, freq, semPres, semTrk, semTrkAll, ausentes, semAno, domingos };
}
function mediaCultos(D, ids, jan = 28) {
  const t = D.t, a = addD(t, -jan), b = addD(t, -2 * jan);
  const sel = (ini, fim) => D.evs.filter(e => e.tipo === 'culto' && ids.includes(e.culto) && e.data > ini && e.data <= fim).map(totalEv).filter(v => v > 0);
  const m = arr => arr.length ? sum(arr) / arr.length : null;
  return { atual: m(sel(a, t)), ant: m(sel(b, a)) };
}
function serieSemanal(D, cultos) {
  const cores = ['--s1', '--s2', '--s3'];
  return cultos.slice(0, 3).map((c, i) => ({
    name: c.nome, color: cores[i],
    values: D.domingos.map(w => { const fim = addD(w, 6); const ev = D.evs.filter(e => e.tipo === 'culto' && e.culto === c.id && e.data >= w && e.data <= fim); return ev.length ? sum(ev.map(totalEv)) : null; })
  })).filter(s => s.values.some(v => v != null));
}
function anivProximos(D, n = 7) {
  const out = [];
  for (const p of D.ativos) {
    if (!p.nasc) continue;
    for (let k = 0; k < n; k++) { const d = addD(D.t, k); if (d.slice(5) === p.nasc.slice(5)) { out.push({ p, d, anos: (idade(p.nasc) ?? 0) + (k === 0 ? 0 : 1) }); break; } }
  }
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
function acompPendentes(D) {
  const st = S.cfg.acomp; if (!st.length) return [];
  const lim = addD(D.t, -120);
  return D.ativos.filter(p => p.sit === 'visitante' || (p.sit === 'congregado' && (p.criado || '') >= lim))
    .map(p => ({ p, feitos: st.filter((_, i) => p.acomp?.['a' + i]).length, prox: st.findIndex((_, i) => !p.acomp?.['a' + i]) }))
    .filter(x => x.prox >= 0).sort((a, b) => (b.p.criado || '').localeCompare(a.p.criado || ''));
}
function grupoStats(D, g) {
  const membros = D.ativos.filter(p => p.grupo === g.id);
  const reps = D.evs.filter(e => e.tipo === 'pg' && e.grupo === g.id && e.data <= D.t).sort((a, b) => b.data.localeCompare(a.data));
  const u4 = reps.slice(0, 4), media = u4.length ? Math.round(10 * sum(u4.map(totalEv)) / u4.length) / 10 : null;
  const ultimo = reps[0]?.data || null, atraso = ultimo ? dias(ultimo, D.t) : null;
  const aux = (g.aux || []).filter(a => S.pessoas.has(a));
  const meta = +g.meta || S.cfg.metaPG;
  return { membros, reps, media, ultimo, atraso, aux, meta, pronto: membros.length >= meta && aux.length > 0 };
}
function lideranca(D) {
  const c = S.cfg, t = D.t, lid = new Map();
  const add = (pid, f) => { const p = pid && S.pessoas.get(pid); if (!p || p.sit === 'desligado') return; if (!lid.has(pid)) lid.set(pid, []); lid.get(pid).push(f); };
  for (const g of S.grupos.values()) if (g.ativo !== false) add(g.lider, 'Lidera ' + g.nome);
  for (const m of S.mins.values()) add(m.coord, 'Coordena ' + m.nome);
  for (const p of D.ativos) for (const cg of p.cargos || []) add(p.id, cg);
  const form = D.ativos.filter(p => p.form && p.form.ativo).map(p => {
    const datas = Object.values(p.trilha || {}).filter(Boolean).sort();
    const ult = datas[datas.length - 1] || p.form.inicio || p.criado || t;
    return { p, ult, etapa: c.trilha.findIndex((_, i) => !p.trilha?.['t' + i]), parado: dias(ult, t) > 90 };
  }).sort((a, b) => byNome(a.p, b.p));
  const mentores = new Set(form.map(x => x.p.form.mentor).filter(Boolean));
  const comAux = new Set();
  for (const g of S.grupos.values()) if (g.ativo !== false && g.lider && (g.aux || []).some(a => S.pessoas.has(a))) comAux.add(g.lider);
  return { lid, form, suc: pid => comAux.has(pid) || mentores.has(pid) };
}

/* agenda pastoral: parte compartilhada + parte privada (sigilosa) de quem escreveu */
function privAg(id, mes) { const e = S.priv['ag-' + mes]?.it?.[id]; return e && !e._del ? e : null; }
function appts() {
  const out = [];
  for (const [mes, it] of Object.entries(S.agenda)) for (const a of Object.values(it)) {
    if (!a || !a.data) continue;
    const pv = privAg(a.id, mes) || {};
    const x = { ...a, mes, nota: pv.nota || '' };
    if (a.res) { if (pv.det) Object.assign(x, pv.det); else Object.assign(x, { oculto: true, tipo: 'reservado', pessoa: '', nome: '', local: '' }); }
    out.push(x);
  }
  return out.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
}
const apptTitulo = a => a.oculto ? 'Horário reservado' : (pnome(a.pessoa) || a.nome || TIPOS[a.tipo] || 'Compromisso');
function conflito(A, d, ini, dur, ignorar) { return A.find(a => a.id !== ignorar && a.data === d && a.status !== 'cancelado' && hm2m(a.hora) < ini + dur && ini < hm2m(a.hora) + (+a.dur || 60)); }
function slotsLivres(A, dur, n = 8, ignorar) {
  const out = [], t = hoje(), agora = hm2m(agoraHM());
  for (let k = 0; k < 28 && out.length < n; k++) {
    const d = addD(t, k), wd = dow(d);
    for (const g of S.cfg.gabinete.filter(g => +g.dia === wd).sort((a, b) => hm2m(a.ini) - hm2m(b.ini))) {
      for (let m = hm2m(g.ini); m + dur <= hm2m(g.fim) && out.length < n; m += 30) {
        if (k === 0 && m <= agora) continue;
        if (conflito(A, d, m, dur, ignorar)) continue;
        out.push({ d, h: m2hm(m) }); m += Math.max(0, dur - 30);
      }
    }
  }
  return out;
}
function retornos(A, t) {
  const lim = addD(t, 7);
  return A.filter(a => a.retorno && a.status === 'realizado' && a.retorno <= lim && !a.oculto)
    .filter(a => !A.some(b => b !== a && b.data > a.data && b.status !== 'cancelado' && ((a.pessoa && b.pessoa === a.pessoa) || (!a.pessoa && a.nome && b.nome === a.nome))))
    .sort((a, b) => a.retorno.localeCompare(b.retorno));
}
function semVisita(D, A) {
  const lim = addD(D.t, -365), vis = new Map(), fam = new Map();
  for (const a of A) if (a.status === 'realizado' && ['visita', 'hospital', 'acolhida'].includes(a.tipo) && a.pessoa) { if (!vis.has(a.pessoa) || vis.get(a.pessoa) < a.data) vis.set(a.pessoa, a.data); }
  for (const [pid, d] of vis) { const f = S.pessoas.get(pid)?.familia; if (f && (!fam.has(f) || fam.get(f) < d)) fam.set(f, d); }
  const vistos = new Set(), out = [];
  const cands = D.ativos.filter(p => p.sit === 'membro' && p.parentesco !== 'Filho(a)' && p.parentesco !== 'Neto(a)').sort((a, b) => (idade(b.nasc) ?? 0) - (idade(a.nasc) ?? 0));
  for (const p of cands) { const d = vis.get(p.id) || (p.familia && fam.get(p.familia)); if (d && d >= lim) continue; if (p.familia) { if (vistos.has(p.familia)) continue; vistos.add(p.familia); } out.push(p); }
  return out;
}

/* financeiro */
function finAll() { const out = []; for (const [mes, it] of Object.entries(S.fin)) for (const e of Object.values(it)) if (e && e.data) out.push({ ...e, mes }); return out.sort((a, b) => a.data.localeCompare(b.data)); }
const totais = arr => arr.reduce((a, e) => { if (e.tipo === 'e') a.e += +e.valor || 0; else if (e.tipo === 's') a.s += +e.valor || 0; return a; }, { e: 0, s: 0 });
function saldoAte(all, m) {
  const c = S.cfg, ini = c.abertura || '0000-00', por = {};
  for (const k of c.contas) por[k.id] = +k.ini || 0;
  const ct = id => por[id] != null ? id : '_';
  for (const e of all) { if (e.mes < ini || e.mes > m) continue; const v = +e.valor || 0; if (e.tipo === 't') { por[ct(e.conta)] = (por[ct(e.conta)] || 0) - v; por[ct(e.para)] = (por[ct(e.para)] || 0) + v; } else { const k = ct(e.conta); por[k] = (por[k] || 0) + (e.tipo === 'e' ? v : -v); } }
  return { total: sum(Object.values(por)), por };
}
const contaNome = id => S.cfg.contas.find(c => c.id === id)?.nome || (id === '_' ? 'Sem conta' : '—');

/* ===================== gráficos (SVG desenhado no tamanho real) ===================== */
const CH = new Map();
let RO = null;
function niceMax(v) { const x = Math.max(1, v) / 4, p = 10 ** Math.floor(Math.log10(x)), f = x / p; const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10; return 4 * nf * p; }
const tickMoeda = v => v >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : nfmt(v);
function drawFigs() {
  if (RO) RO.disconnect();
  RO = new ResizeObserver(ents => { for (const en of ents) drawFig(en.target); });
  for (const el of $$('.fig[data-chart]')) RO.observe(el);
}
function drawFig(el) { const sp = CH.get(el.dataset.chart); if (!sp) return; try { (sp.type === 'cols' ? drawCols : drawLine)(el, sp); } catch (e) { console.warn(e); } }
function legenda(series, sq) { return series.length > 1 ? `<div class="lg">${series.map(s => `<span><i class="${sq ? 'sq' : ''}" style="background:var(${s.color})"></i>${esc(s.name)}</span>`).join('')}</div>` : ''; }
function tabelaGrafico(sp) {
  return `<details class="tv"><summary>Ver tabela</summary><div class="scroll"><table class="tbl"><thead><tr><th>${esc(sp.xName || 'Período')}</th>${sp.series.map(s => `<th class="n">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${(sp.tabLabels || sp.labels).map((l, i) => `<tr><td>${esc(l)}</td>${sp.series.map(s => `<td class="n">${s.values[i] == null ? '—' : esc((sp.fmt || nfmt)(s.values[i]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}
function eixoY(g, m, W, y, max, fmt) { for (const f of [0, .25, .5, .75, 1]) { const v = f * max, yy = y(v).toFixed(1); g.push(`<line class="gl" x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}"/><text class="ax" x="${m.l - 8}" y="${(+yy + 4).toFixed(1)}" text-anchor="end">${esc(fmt(v))}</text>`); } }
function drawLine(el, sp) {
  const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
  const nar = W < 520, n = sp.labels.length;
  const vals = sp.series.flatMap(s => s.values).filter(v => v != null);
  const max = niceMax(Math.max(1, ...vals));
  const m = { t: 14, r: nar ? 12 : 44, b: 28, l: 42 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const x = i => m.l + (n <= 1 ? iw / 2 : i * iw / (n - 1)), y = v => m.t + ih - (v / max) * ih;
  const g = [];
  eixoY(g, m, W, y, max, sp.fmtTick || nfmt);
  const passo = Math.ceil(n / (nar ? 4 : 7));
  sp.labels.forEach((l, i) => { if ((n - 1 - i) % passo === 0) g.push(`<text class="ax" x="${x(i).toFixed(1)}" y="${H - 7}" text-anchor="middle">${esc(l)}</text>`); });
  const fins = [];
  for (const s of sp.series) {
    let d = '', pen = false;
    s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
    if (d) g.push(`<path d="${d}" fill="none" stroke="var(${s.color})" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
    s.values.forEach((v, i) => { if (v != null && (i === 0 || s.values[i - 1] == null) && (i === n - 1 || s.values[i + 1] == null)) g.push(`<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3" fill="var(${s.color})"/>`); });
    let li = -1; s.values.forEach((v, i) => { if (v != null) li = i; });
    if (li >= 0) { g.push(`<circle cx="${x(li).toFixed(1)}" cy="${y(s.values[li]).toFixed(1)}" r="4" fill="var(${s.color})" stroke="var(--bg)" stroke-width="2"/>`); fins.push({ X: x(li), Y: y(s.values[li]), v: s.values[li] }); }
  }
  let ultY = -1e9;
  if (!nar) for (const f of [...fins].sort((a, b) => a.Y - b.Y)) if (f.Y - ultY >= 15 && (ultY = f.Y)) g.push(`<text class="axv" x="${(f.X + 8).toFixed(1)}" y="${(f.Y + 4).toFixed(1)}">${esc((sp.fmt || nfmt)(f.v))}</text>`);
  g.push(`<line class="xh" x1="0" x2="0" y1="${m.t}" y2="${m.t + ih}" opacity="0"/>`);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(sp.aria || '')}">${g.join('')}</svg><div class="tip"></div>`;
  hover(el, sp, x, { m, ih, n });
}
function barra(x, y, w, h, c) { const r = Math.min(4, h, w / 2); return `<path d="M${x.toFixed(1)},${(y + h).toFixed(1)}V${(y + r).toFixed(1)}Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)}H${(x + w - r).toFixed(1)}Q${(x + w).toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${(y + r).toFixed(1)}V${(y + h).toFixed(1)}Z" fill="var(${c})"/>`; }
function drawCols(el, sp) {
  const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
  const nar = W < 520, n = sp.labels.length, k = sp.series.length;
  const max = niceMax(Math.max(1, ...sp.series.flatMap(s => s.values.map(v => +v || 0))));
  const m = { t: 14, r: 8, b: 28, l: nar ? 46 : 58 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b, band = iw / n;
  const bw = Math.max(3, Math.min(24, (band - 8) / k - 2));
  const y = v => m.t + ih - (v / max) * ih, xc = i => m.l + band * i + band / 2;
  const g = [];
  eixoY(g, m, W, y, max, sp.fmtTick || nfmt);
  g.push(`<rect class="hl" x="0" y="${m.t}" width="${band.toFixed(1)}" height="${ih}" opacity="0"/>`);
  const passo = Math.max(1, Math.ceil(30 / band));
  for (let i = 0; i < n; i++) {
    const gw = k * bw + (k - 1) * 2, x0 = xc(i) - gw / 2;
    sp.series.forEach((s, j) => { const v = +s.values[i] || 0, h = (v / max) * ih; if (h > 0.5) g.push(barra(x0 + j * (bw + 2), m.t + ih - h, bw, h, s.color)); });
    if ((n - 1 - i) % passo === 0) g.push(`<text class="ax" x="${xc(i).toFixed(1)}" y="${H - 7}" text-anchor="middle">${esc(sp.labels[i])}</text>`);
  }
  g.push(`<line class="bl" x1="${m.l}" x2="${W - m.r}" y1="${m.t + ih}" y2="${m.t + ih}"/>`);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(sp.aria || '')}">${g.join('')}</svg><div class="tip"></div>`;
  hover(el, sp, xc, { m, ih, n, band });
}
function hover(el, sp, xf, geo) {
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), xh = svg.querySelector('.xh'), hl = svg.querySelector('.hl');
  let cur = -1;
  const show = i => {
    if (i < 0 || i >= geo.n) return; cur = i; const X = xf(i);
    if (xh) { xh.setAttribute('x1', X); xh.setAttribute('x2', X); xh.setAttribute('opacity', 1); }
    if (hl) { hl.setAttribute('x', X - geo.band / 2); hl.setAttribute('opacity', 0.06); }
    tip.textContent = '';
    const b = document.createElement('b'); b.textContent = sp.tipTitle ? sp.tipTitle(i) : sp.labels[i]; tip.append(b);
    for (const s of sp.series) { const r = document.createElement('div'), k = document.createElement('span'), cor = document.createElement('i'); cor.style.background = `var(${s.color})`; k.append(cor, document.createTextNode(s.name)); const v = document.createElement('strong'); v.textContent = s.values[i] == null ? '—' : (sp.fmt || nfmt)(s.values[i]); r.append(k, v); tip.append(r); }
    if (sp.tipExtra) { const tx = sp.tipExtra(i); if (tx) { const r = document.createElement('div'); r.className = 'tx'; r.textContent = tx; tip.append(r); } }
    tip.style.opacity = 1; const tw = tip.offsetWidth; let L = X + 14; if (L + tw > el.clientWidth) L = X - tw - 14; tip.style.left = Math.max(0, L) + 'px'; tip.style.top = geo.m.t + 'px';
  };
  const hide = () => { tip.style.opacity = 0; if (xh) xh.setAttribute('opacity', 0); if (hl) hl.setAttribute('opacity', 0); };
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(), px = e.clientX - r.left; let best = 0, bd = 1e9; for (let i = 0; i < geo.n; i++) { const d = Math.abs(xf(i) - px); if (d < bd) { bd = d; best = i; } } show(best); });
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('focus', () => show(cur < 0 ? geo.n - 1 : cur));
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); show(Math.max(0, cur - 1)); } else if (e.key === 'ArrowRight') { e.preventDefault(); show(Math.min(geo.n - 1, cur + 1)); } });
}

/* ===================== peças de interface ===================== */
const kpi = (l, v, d = '') => `<div class="kpi"><div class="l">${esc(l)}</div><div class="v">${esc(v)}</div>${d ? `<div class="d">${d}</div>` : ''}</div>`;
function delta(a, b, txt) { if (a == null || b == null || !b) return ''; const p = Math.round(100 * (a - b) / b); return `<span class="${p >= 0 ? 'up' : 'dn'}">${p >= 0 ? '+' : '−'}${Math.abs(p)}%</span> ${esc(txt)}`; }
const vazio = (t, extra = '') => `<div class="empty"><p>${esc(t)}</p>${extra}</div>`;
const mnav = k => `<div class="mnav"><button class="ib" data-act="mes" data-k="${k}" data-d="-1" aria-label="Mês anterior">${ic('left')}</button><span>${esc(cap(fMes(S.ui[k])))}</span><button class="ib" data-act="mes" data-k="${k}" data-d="1" aria-label="Próximo mês">${ic('right')}</button></div>`;
const chipSit = p => chip(SITC[p.sit] || '—', p.sit === 'membro' ? 'ac' : p.sit === 'visitante' ? 'warn' : '');
const rowP = (p, sub, extra = '') => `<li><button class="row" data-act="pessoa" data-id="${esc(p.id)}">${av(p.nome)}<span class="rm"><b>${esc(p.nome)}</b><small>${esc(sub)}</small></span>${extra}</button></li>`;
const btnAdd = (act, txt, extra = '') => canW() ? `<button class="btn pri" data-act="${act}"${extra}>${ic('plus')}${esc(txt)}</button>` : '';
function stChip(s) { return s === 'confirmado' ? chip('Confirmado', 'ok') : s === 'realizado' ? chip('Realizado', '', 'ok') : s === 'faltou' ? chip('Não compareceu', 'warn') : s === 'cancelado' ? chip('Cancelado') : chip('Agendado', 'ac'); }
function apptRow(a, comDia) {
  const cls = a.status === 'cancelado' ? 'cx' : a.status === 'realizado' ? 'ok' : '';
  const sub = [comDia ? (a.data === hoje() ? 'hoje' : fDM(a.data)) : '', a.oculto ? 'detalhes só para o pastor' : (TIPOS[a.tipo] || ''), `${a.dur || 60} min`, a.oculto ? '' : a.local].filter(Boolean).join(' · ');
  return `<button class="appt ${cls}" data-act="ag" data-id="${esc(a.id)}"><span class="tm">${esc(a.hora)}</span><span class="rm"><b>${a.res ? ic('lock') + ' ' : ''}${esc(apptTitulo(a))}</b><small>${esc(sub)}</small></span>${stChip(a.status)}</button>`;
}
const rowAus = ({ p, l, d }) => `<li class="ln"><button class="row" data-act="pessoa" data-id="${esc(p.id)}">${av(p.nome)}<span class="rm"><b>${esc(p.nome)}</b><small>última presença em ${fDM(l)} · há ${Math.floor(d / 7)} semanas</small></span></button>${waBtn(p.tel, `Olá, ${pnome1(p.nome)}! Sentimos sua falta nos últimos encontros. Como você está?`)}</li>`;
const rowAc = ({ p, feitos, prox }) => rowP(p, `próximo passo: ${S.cfg.acomp[prox]} · ${feitos} de ${S.cfg.acomp.length}`);
function blocoAniv(an) {
  const ig = S.cfg.nome ? `sua família da ${S.cfg.nome}` : 'sua igreja';
  return `<header><h2>Aniversariantes da semana</h2></header>${an.length ? `<ul class="list">${an.map(({ p, d, anos }) => `<li class="ln"><button class="row" data-act="pessoa" data-id="${esc(p.id)}">${av(p.nome)}<span class="rm"><b>${esc(p.nome)}</b><small>${d === hoje() ? 'hoje' : cap(DIA[dow(d)]) + ', ' + fDM(d)} · ${anos} anos</small></span></button>${waBtn(p.tel, `Feliz aniversário, ${pnome1(p.nome)}! Que Deus abençoe seu novo ano de vida. Com carinho, ${ig}.`, 'Mandar parabéns pelo WhatsApp')}</li>`).join('')}</ul>` : vazio('Ninguém faz aniversário nos próximos 7 dias.')}`;
}
function blocoAgenda(A, t) {
  const am = addD(t, 1), hj = A.filter(a => (a.data === t || a.data === am) && a.status !== 'cancelado'), ret = retornos(A, t).slice(0, 4);
  return `<header><h2>Agenda de hoje e amanhã</h2><a href="#agenda">abrir agenda</a></header>${hj.length ? hj.map(a => apptRow(a, true)).join('') : vazio('Nenhum atendimento marcado para hoje ou amanhã.')}${ret.length ? `<h3>Retornos pastorais</h3><ul class="list">${ret.map(a => `<li><button class="row" data-act="ag-novo" data-pessoa="${esc(a.pessoa || '')}" data-nome="${esc(a.nome || '')}">${av(apptTitulo(a))}<span class="rm"><b>${esc(apptTitulo(a))}</b><small>retorno previsto para ${fDM(a.retorno)} · último encontro em ${fDM(a.data)}</small></span>${ic('plus')}</button></li>`).join('')}</ul>` : ''}`;
}
function blocoFormacao(D) {
  const LD = lideranca(D);
  return `<header><h2>Formação de líderes</h2><a href="#lideranca">ver trilha</a></header>${LD.form.length ? `<ul class="list">${LD.form.slice(0, 6).map(x => rowP(x.p, x.etapa < 0 ? 'trilha concluída' : 'etapa atual: ' + S.cfg.trilha[x.etapa], x.parado ? chip('parado', 'warn') : '')).join('')}</ul>` : vazio('Ninguém em formação no momento.')}`;
}

/* ===================== Painel ===================== */
function vPainel() {
  const D = derive(), c = S.cfg, t = D.t, L = S.lit;
  const acomp = acompPendentes(D), aniv = anivProximos(D, 7), A = canA() ? appts() : [];
  const n = D.ausentes.length;
  let h1;
  if (!D.P.length) h1 = 'Cadastre as pessoas da igreja para começar';
  else if (!D.evs.length) h1 = 'Registre a presença do próximo culto para acompanhar quem está vindo';
  else if (n) h1 = `${plural(n, 'pessoa está', 'pessoas estão')} há três semanas ou mais sem aparecer`;
  else if (acomp.length) h1 = `${plural(acomp.length, 'visitante aguarda', 'visitantes aguardam')} acompanhamento`;
  else h1 = 'Quem vinha à igreja continua vindo';
  const ano = t.slice(0, 4), membros = D.P.filter(p => p.sit === 'membro');
  const rec = D.P.filter(p => (p.rol?.data || '').startsWith(ano) && (p.sit === 'membro' || p.sit === 'desligado')).length;
  const desl = D.P.filter(p => p.sit === 'desligado' && (p.saida?.data || '').startsWith(ano)).length;
  const dom = c.cultos.filter(x => +x.dia === 0), med = mediaCultos(D, dom.map(x => x.id));
  const emPG = D.ativos.filter(p => p.grupo && S.grupos.has(p.grupo)).length, base = D.ativos.filter(p => p.sit !== 'visitante').length;
  let k4;
  if (canA()) { const tm = totais(finAll().filter(e => e.mes === t.slice(0, 7))); k4 = kpi(`Resultado de ${MES[+t.slice(5, 7) - 1]} até agora`, brl(tm.e - tm.s), `${esc(brl(tm.e))} de entradas`); }
  else k4 = kpi('Líderes em formação', nfmt(lideranca(D).form.length));
  const ser = serieSemanal(D, dom);
  const sp = { type: 'line', labels: D.domingos.map(fDM), series: ser, xName: 'Semana', aria: 'Presença por culto de domingo nas últimas 12 semanas', tipTitle: i => 'Semana de ' + fDM(D.domingos[i]) };
  CH.set('dom', sp);
  return `<div class="pg">
<header class="ph"><div><p class="eb">${esc(cap(fLongo(t)))} · ${esc(L.nome)}</p><h1>${esc(h1)}</h1></div><div class="acts">${canW() ? `<button class="btn pri" data-act="pres-novo">${ic('check')}Registrar presença</button>` : ''}${canA() ? `<button class="btn" data-act="ag-novo">${ic('cal')}Agendar</button>` : ''}</div></header>
<div class="kpis">${kpi('Membros arrolados', nfmt(membros.length), rec || desl ? `+${rec} recebidos e −${desl} desligados em ${ano}` : `sem movimentação no rol em ${ano}`)}${kpi('Média por culto de domingo', med.atual == null ? '—' : nfmt(Math.round(med.atual)), delta(med.atual, med.ant, 'sobre as 4 semanas anteriores') || 'últimas 4 semanas')}${kpi('Em pequenos grupos', nfmt(emPG), base ? `${Math.round(100 * emPG / base)}% de quem frequenta` : '')}${k4}</div>
<div class="g2"><section class="sec"><header><h2>Presença aos domingos</h2><p>total de cada culto por semana</p></header>${ser.length ? legenda(ser) + '<div class="fig" data-chart="dom"></div>' + tabelaGrafico(sp) : vazio('Nenhum culto de domingo registrado nas últimas 12 semanas.', canW() ? `<button class="btn" data-act="pres-novo">${ic('check')}Registrar presença</button>` : '')}</section>
<section class="sec">${canA() ? blocoAgenda(A, t) : blocoAniv(aniv)}</section></div>
<div class="g3"><section class="sec"><header><h2>Sem aparecer há 3 semanas ou mais</h2>${n > 6 ? '<a href="#presenca">ver todos</a>' : ''}</header>${n ? `<ul class="list">${D.ausentes.slice(0, 6).map(rowAus).join('')}</ul>` : vazio(D.evs.length ? 'Ninguém com ausência prolongada.' : 'Aparece aqui quem deixar de vir, assim que houver presença registrada.')}</section>
<section class="sec"><header><h2>Visitantes em acompanhamento</h2></header>${acomp.length ? `<ul class="list">${acomp.slice(0, 6).map(rowAc).join('')}</ul>` : vazio('Nenhum visitante com passos pendentes.')}</section>
<section class="sec">${canA() ? blocoAniv(aniv) : blocoFormacao(D)}</section></div>
</div>`;
}

/* ===================== Pessoas ===================== */
function vPessoas() {
  const D = derive(), u = S.ui, q = norm(u.qp), mesN = +hoje().slice(5, 7);
  let L = D.P;
  if (u.fsit === 'ativos') L = L.filter(p => p.sit !== 'desligado'); else if (u.fsit !== 'todos') L = L.filter(p => p.sit === u.fsit);
  if (u.fpg === '-') L = L.filter(p => !p.grupo || !S.grupos.has(p.grupo)); else if (u.fpg) L = L.filter(p => p.grupo === u.fpg);
  if (u.faniv) L = L.filter(p => p.nasc && +p.nasc.slice(5, 7) === mesN).sort((a, b) => a.nasc.slice(8, 10).localeCompare(b.nasc.slice(8, 10)));
  if (q) L = L.filter(p => norm([p.nome, p.bairro, p.tel, p.familia, p.email, p.nomeAnt].join(' ')).includes(q));
  const cnt = k => D.P.filter(p => p.sit === k).length;
  const segs = [['ativos', 'Ativos'], ['membro', 'Membros'], ['batizado', 'Batizados'], ['congregado', 'Congregados'], ['visitante', 'Visitantes'], ['desligado', 'Desligados'], ['todos', 'Todos']];
  const G = [...S.grupos.values()].sort(byNome);
  const semLGPD = D.ativos.filter(p => !p.lgpd).length;
  const lim = 400, mostra = L.slice(0, lim);
  return `<div class="pg">
<header class="ph"><div><h1>Pessoas</h1><p class="sub">${plural(D.ativos.length, 'pessoa ativa', 'pessoas ativas')} · ${plural(cnt('membro'), 'membro arrolado', 'membros arrolados')} · ${plural(cnt('visitante'), 'visitante', 'visitantes')}</p></div>
<div class="acts">${btnAdd('pessoa-nova', 'Nova pessoa')}<button class="btn" data-act="rol-mov">Movimento do rol</button><button class="btn" data-act="rol-exp">${ic('down')}Exportar</button></div></header>
<div class="tools"><label class="search">${ic('search')}<input id="q-p" type="search" data-bind="qp" value="${esc(u.qp)}" placeholder="Buscar por nome, família, bairro ou telefone" aria-label="Buscar pessoas" autocomplete="off"></label>
<select data-bind="fpg" aria-label="Filtrar por pequeno grupo"><option value="">Todos os PGs</option>${opt('-', 'Sem PG', u.fpg)}${G.map(g => opt(g.id, g.nome, u.fpg)).join('')}</select>
<button class="btn sm${u.faniv ? ' pri' : ''}" data-act="faniv" aria-pressed="${u.faniv}">Aniversariantes de ${MES[mesN - 1]}</button></div>
<div class="seg" role="group" aria-label="Filtrar por situação" style="margin-bottom:14px">${segs.map(([k, t]) => `<button data-act="fsit" data-v="${k}" aria-pressed="${u.fsit === k}">${t}</button>`).join('')}</div>
${semLGPD && canW() ? `<p class="hint" style="margin-bottom:10px">${plural(semLGPD, 'cadastro ativo ainda não tem', 'cadastros ativos ainda não têm')} o consentimento de dados (LGPD) registrado.</p>` : ''}
${L.length ? `<ul class="list">${mostra.map(p => { const f = D.freq(p.id); const sub = u.faniv ? `aniversário em ${fDM(p.nasc)} · faz ${(idade(p.nasc) ?? 0) + (p.nasc.slice(5) >= hoje().slice(5) ? 1 : 0)} anos` : [gnome(p.grupo), p.familia, p.bairro].filter(Boolean).join(' · ') || p.tel || ''; return `<li><button class="row" data-act="pessoa" data-id="${esc(p.id)}">${av(p.nome)}<span class="rm"><b>${esc(p.nome)}</b><small>${esc(sub)}</small></span><span class="ra">${f != null && p.sit !== 'desligado' ? `<span class="pct" title="Presença nas semanas com culto registrado (90 dias)">${f}%</span>` : ''}${chipSit(p)}</span></button></li>`; }).join('')}</ul>${L.length > lim ? `<p class="hint" style="margin-top:10px">Mostrando ${lim} de ${L.length}. Use a busca para encontrar alguém.</p>` : ''}` : vazio(D.P.length ? 'Ninguém encontrado com esses filtros.' : 'Nenhuma pessoa cadastrada ainda.', !D.P.length ? btnAdd('pessoa-nova', 'Cadastrar a primeira pessoa') : '')}
</div>`;
}
function trilhaHTML(p) {
  const st = S.cfg.trilha; if (!st.length) return '';
  return `<h3>Trilha de formação${p.form?.ativo ? ' · em formação' : ''}</h3><ul class="steps">${st.map((s, i) => { const d = p.trilha?.['t' + i]; return `<li class="${d ? 'done' : ''}">${canW() ? `<button class="tg" data-act="trilha" data-id="${esc(p.id)}" data-k="t${i}" aria-pressed="${d ? 'true' : 'false'}" aria-label="${esc(s)}: ${d ? 'concluída, desmarcar' : 'marcar como concluída'}">${ic('ok')}</button>` : `<span class="tg">${ic('ok')}</span>`}<span>${esc(s)}</span><small>${d ? fData(d) : ''}</small></li>`; }).join('')}</ul>
${p.form?.ativo ? `<p class="muted" style="margin-top:8px">${p.form.alvo ? 'Preparando-se para ' + esc(p.form.alvo.toLowerCase()) : 'Em formação'}${p.form.mentor ? ' · mentoria de ' + esc(pnome(p.form.mentor)) : ''}</p>` : ''}
${canW() ? `<p style="margin-top:8px"><button class="btn sm" data-act="form-edit" data-id="${esc(p.id)}">${p.form?.ativo ? 'Ajustar formação' : 'Colocar em formação'}</button></p>` : ''}`;
}
function acompHTML(p) {
  const st = S.cfg.acomp;
  return `<h3>Acompanhamento de quem chegou</h3><ul class="steps">${st.map((s, i) => { const d = p.acomp?.['a' + i]; return `<li class="${d ? 'done' : ''}">${canW() ? `<button class="tg" data-act="acomp" data-id="${esc(p.id)}" data-k="a${i}" aria-pressed="${d ? 'true' : 'false'}" aria-label="${esc(s)}: ${d ? 'feito, desmarcar' : 'marcar como feito'}">${ic('ok')}</button>` : `<span class="tg">${ic('ok')}</span>`}<span>${esc(s)}</span><small>${d ? fData(d) : ''}</small></li>`; }).join('')}</ul>`;
}
function rPessoa(id) {
  const p = S.pessoas.get(id); if (!p) return vazio('Este cadastro não existe mais.');
  const D = derive(), c = S.cfg, a = idade(p.nasc), f = D.freq(id), ms = minsDe(id), g = p.grupo && S.grupos.get(p.grupo);
  const fam = p.familia ? D.P.filter(x => x.familia === p.familia && x.id !== id) : [];
  const chips = [chip(SIT[p.sit] || '—', p.sit === 'membro' ? 'ac' : p.sit === 'visitante' ? 'warn' : '')];
  if (p.form?.ativo) chips.push(chip('Em formação', 'ok'));
  if (!p.lgpd && p.sit !== 'desligado') chips.push(chip('Sem consentimento LGPD', 'warn'));
  const meta = [a != null ? `${a} anos` : '', p.nasc ? `aniversário em ${fDM(p.nasc)}` : '', p.familia ? p.familia + (p.parentesco ? ` (${p.parentesco.toLowerCase()})` : '') : ''].filter(Boolean).join(' · ');
  const strip = D.domingos.map(w => { const on = D.semPres.get(id)?.has(w), na = !D.semTrkAll.has(w); return `<i class="${on ? 'on' : na ? 'na' : ''}" title="Semana de ${esc(fDM(w))}: ${on ? 'presente' : na ? 'sem registro' : 'ausente'}"></i>`; }).join('');
  const L = D.last.get(id), A = canA() ? appts().filter(x => x.pessoa === id).reverse() : [], nota = S.uid ? S.priv['pp-' + id] : null;
  const pres = p.sit === 'membro' || p.sit === 'desligado';
  return `<div class="pdh">${av(p.nome, 1)}<div><div class="chips">${chips.join('')}</div><p class="muted">${esc(meta)}</p></div></div>
<div class="acts">${canW() ? `<button class="btn sm" data-act="pessoa-edit" data-id="${esc(id)}">${ic('edit')}Editar</button>` : ''}${waLink(p.tel) ? `<a class="btn sm" href="${esc(waLink(p.tel))}" target="_blank" rel="noopener">${ic('chat')}WhatsApp</a>` : ''}${canA() ? `<button class="btn sm" data-act="ag-novo" data-pessoa="${esc(id)}">${ic('cal')}Agendar</button>` : ''}</div>
<h3>Contato</h3><dl class="kv"><dt>Telefone</dt><dd>${esc(p.tel) || '—'}</dd><dt>E-mail</dt><dd>${esc(p.email) || '—'}</dd><dt>Endereço</dt><dd>${esc([p.end, p.bairro].filter(Boolean).join(' · ')) || '—'}</dd></dl>
<h3>Igreja</h3><dl class="kv">${pres ? `<dt>Rol</dt><dd>${p.rol?.num ? 'nº ' + esc(p.rol.num) : 'sem número'}${p.rol?.data ? ', recebido em ' + fData(p.rol.data) : ''}${p.rol?.modo ? ' por ' + esc(p.rol.modo.toLowerCase()) : ''}</dd>` : ''}${p.sit === 'desligado' ? `<dt>Desligamento</dt><dd>${fData(p.saida?.data)}${p.saida?.motivo ? ' · ' + esc(p.saida.motivo) : ''}</dd>` : ''}
<dt>Batismo</dt><dd>${p.bat ? fData(p.bat) : '—'}</dd><dt>Pequeno grupo</dt><dd>${g ? `<button class="btn sm ghost" style="padding:0;min-height:0" data-act="grupo" data-id="${esc(g.id)}">${esc(g.nome)}</button>` : '—'}</dd>
<dt>Ministérios</dt><dd>${ms.length ? ms.map(m => esc(m.nome) + (m.membros[id] ? ` (${esc(m.membros[id])})` : '')).join(', ') : '—'}</dd><dt>Cargos</dt><dd>${(p.cargos || []).length ? esc(p.cargos.join(', ')) : '—'}</dd>
${p.dons ? `<dt>Dons</dt><dd>${esc(p.dons)}</dd>` : ''}${p.natural ? `<dt>Naturalidade</dt><dd>${esc(p.natural)}</dd>` : ''}${p.nomeAnt ? `<dt>Nome anterior</dt><dd>${esc(p.nomeAnt)}</dd>` : ''}${p.lgpd ? `<dt>LGPD</dt><dd>consentimento em ${fData(p.lgpd)}</dd>` : ''}</dl>
<h3>Frequência nas últimas 12 semanas</h3><p><span class="strip" role="img" aria-label="Presença semana a semana">${strip}</span></p><p class="muted" style="margin-top:6px">${f != null ? `Presente em ${f}% das semanas com culto registrado nos últimos 90 dias.` : 'Ainda não há registros suficientes para calcular a frequência.'}${L ? ` Última presença em ${fData(L)}.` : ''}</p>
${p.sit !== 'visitante' && p.sit !== 'desligado' && !(p.sit === 'batizado' && !Object.keys(p.trilha || {}).length && !p.form?.ativo) ? trilhaHTML(p) : ''}${(p.sit === 'visitante' || p.sit === 'congregado') && c.acomp.length ? acompHTML(p) : ''}
${fam.length ? `<h3>Família</h3><ul class="list">${fam.map(x => rowP(x, [x.parentesco, idade(x.nasc) != null ? idade(x.nasc) + ' anos' : ''].filter(Boolean).join(' · '))).join('')}</ul>` : ''}
${canA() ? `<h3>Atendimentos pastorais</h3>${A.length ? `<ul class="list">${A.slice(0, 8).map(x => `<li><button class="row" data-act="ag" data-id="${esc(x.id)}"><span class="rm"><b>${esc(TIPOS[x.tipo] || 'Compromisso')}</b><small>${fData(x.data)} às ${esc(x.hora)} · ${esc(STS[x.status] || '')}</small></span>${x.res ? ic('lock') : ''}</button></li>`).join('')}</ul>` : '<p class="muted">Nenhum atendimento registrado.</p>'}` : ''}
${S.uid ? `<h3>Anotação pastoral sigilosa</h3>${nota && nota.texto ? `<p class="note">${esc(nota.texto)}</p>` : '<p class="muted">Guardada no seu espaço privado: só você lê. Nem o dono nem os editores do app têm acesso.</p>'}<p style="margin-top:8px"><button class="btn sm" data-act="nota-p" data-id="${esc(id)}">${ic('lock')}${nota && nota.texto ? 'Editar anotação' : 'Escrever anotação'}</button></p>` : ''}
${p.obs ? `<h3>Observações</h3><p class="note">${esc(p.obs)}</p>` : ''}
${canW() ? `<p style="margin-top:26px">${p.sit === 'membro' ? `<button class="btn sm ghost dan" data-act="pessoa-desl" data-id="${esc(id)}">Registrar desligamento do rol</button>` : `<button class="btn sm ghost dan" data-act="pessoa-del" data-id="${esc(id)}">Excluir cadastro</button>`}</p>` : ''}`;
}
function rMov() {
  const y = S.ui.rolAno, P = [...S.pessoas.values()], atual = y === hoje().slice(0, 4);
  const arrol = lim => P.filter(p => (p.sit === 'membro' || (p.sit === 'desligado' && p.saida?.data)) && (!p.rol?.data || p.rol.data <= lim) && !(p.sit === 'desligado' && p.saida.data <= lim)).length;
  const ini = arrol(`${+y - 1}-12-31`), fim = arrol(atual ? hoje() : `${y}-12-31`), ent = {}, sai = {};
  for (const p of P) {
    if ((p.rol?.data || '').startsWith(y) && (p.sit === 'membro' || p.sit === 'desligado')) { const k = p.rol.modo || 'Não informado'; ent[k] = (ent[k] || 0) + 1; }
    if (p.sit === 'desligado' && (p.saida?.data || '').startsWith(y)) { const k = p.saida.motivo || 'Não informado'; sai[k] = (sai[k] || 0) + 1; }
  }
  const te = sum(Object.values(ent)), ts = sum(Object.values(sai));
  const anos = [0, 1, 2, 3].map(i => String(+hoje().slice(0, 4) - i));
  const linhas = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td style="padding-left:24px">${esc(k)}</td><td class="n">${v}</td></tr>`).join('');
  return `<div class="seg" role="group" aria-label="Ano" style="margin-bottom:16px">${anos.map(a => `<button data-act="rol-ano" data-v="${a}" aria-pressed="${a === y}">${a}</button>`).join('')}</div>
<table class="tbl"><tbody><tr><td>Arrolados em 31/12/${+y - 1}</td><td class="n">${ini}</td></tr><tr><td><b>Recebidos em ${y}</b></td><td class="n"><b>+${te}</b></td></tr>${linhas(ent)}<tr><td><b>Desligados em ${y}</b></td><td class="n"><b>−${ts}</b></td></tr>${linhas(sai)}<tr><td><b>${atual ? 'Arrolados hoje' : `Arrolados em 31/12/${y}`}</b></td><td class="n"><b>${fim}</b></td></tr></tbody></table>
<p class="muted" style="margin-top:14px">Cadastro de metodistas não arrolados (Cânones, art. 52, §4º): ${plural(P.filter(p => p.sit === 'batizado').length, 'criança ou adolescente batizado', 'crianças e adolescentes batizados')} e ${plural(P.filter(p => p.sit === 'congregado').length, 'congregado', 'congregados')}.</p>
${ini + te - ts !== fim ? '<p class="hint" style="margin-top:8px">A conta não fecha porque há cadastros sem data de recepção ou de desligamento. Complete essas datas para o relatório ficar exato.</p>' : ''}
<p style="margin-top:16px"><button class="btn" data-act="mov-copiar">${ic('copy')}Copiar relatório</button></p>`;
}

/* ===================== Frequência ===================== */
function vPresenca() {
  const D = derive(), c = S.cfg, m = S.ui.presMes;
  const evM = D.evs.filter(e => e.data.startsWith(m)).sort((a, b) => (b.data + (b.tipo === 'culto' ? '1' : '0')).localeCompare(a.data + (a.tipo === 'culto' ? '1' : '0')));
  const med = mediaCultos(D, c.cultos.map(x => x.id));
  const vis = sum(evM.map(e => (+e.vis || 0) + marks(e).filter(pid => S.pessoas.get(pid)?.sit === 'visitante').length));
  const membros = D.P.filter(p => p.sit === 'membro');
  const vistos = new Set(); for (const e of evM) for (const pid of marks(e)) vistos.add(pid);
  const mv = membros.filter(p => vistos.has(p.id)).length;
  const comDados = c.cultos.filter(cu => D.evs.some(e => e.culto === cu.id));
  const ser = serieSemanal(D, comDados);
  const sp = { type: 'line', labels: D.domingos.map(fDM), series: ser, xName: 'Semana', aria: 'Presença por culto nas últimas 12 semanas', tipTitle: i => 'Semana de ' + fDM(D.domingos[i]) };
  CH.set('pres', sp);
  return `<div class="pg">
<header class="ph"><div><h1>Frequência</h1><p class="sub">Presença nos cultos, na Escola Dominical e nos pequenos grupos</p></div><div class="acts">${mnav('presMes')}${btnAdd('pres-novo', 'Registrar presença')}</div></header>
<div class="kpis">${kpi('Média por culto', med.atual == null ? '—' : nfmt(Math.round(med.atual)), delta(med.atual, med.ant, 'sobre as 4 semanas anteriores') || 'últimas 4 semanas')}${kpi('Visitantes em ' + MES[+m.slice(5, 7) - 1], nfmt(vis), 'contando cadastrados e não cadastrados')}${kpi('Membros presentes no mês', membros.length ? `${Math.round(100 * mv / membros.length)}%` : '—', membros.length ? `${mv} de ${membros.length} vieram ao menos uma vez` : '')}${kpi('Registros no mês', nfmt(evM.length))}</div>
<div class="g2"><section class="sec"><header><h2>Presença por culto</h2><p>últimas 12 semanas</p></header>${ser.length ? legenda(ser) + '<div class="fig" data-chart="pres"></div>' + tabelaGrafico(sp) : vazio('Ainda não há cultos registrados.')}</section>
<section class="sec"><header><h2>Registros de ${esc(MES[+m.slice(5, 7) - 1])}</h2></header>${evM.length ? `<ul class="list">${evM.map(e => { const mk = marks(e).length; return `<li><button class="row" data-act="pres-edit" data-id="${esc(e.id)}" data-mes="${esc(e.mes)}"><span class="av" style="border-radius:10px;flex-direction:column;line-height:1"><b style="font-size:15px">${+e.data.slice(8, 10)}</b><small style="font-size:11px">${DIAC[dow(e.data)]}</small></span><span class="rm"><b>${esc(evNome(e))}</b><small>${[mk ? plural(mk, 'pessoa marcada', 'pessoas marcadas') : '', +e.vis ? plural(+e.vis, 'visitante', 'visitantes') : '', e.tema ? e.tema : ''].filter(Boolean).map(esc).join(' · ') || 'só contagem'}</small></span><span class="ra"><b>${totalEv(e)}</b></span></button></li>`; }).join('')}</ul>` : vazio('Nenhum registro neste mês.')}</section></div>
<section class="sec"><header><h2>Quem está faltando</h2><p>membros e congregados sem nenhuma presença registrada há 3 semanas ou mais</p></header>${D.ausentes.length ? `<ul class="list">${D.ausentes.map(rowAus).join('')}</ul>` : vazio('Ninguém com ausência prolongada.')}</section>
${D.semAno.length ? `<section class="sec"><header><h2>Mais de um ano sem frequência</h2><p>para revisão pastoral antes de qualquer decisão da CLAM (Cânones, art. 12, IV)</p></header><ul class="list">${D.semAno.map(({ p, l }) => rowP(p, l ? 'última presença em ' + fData(l) : 'nenhuma presença registrada')).join('')}</ul></section>` : ''}
</div>`;
}

/* ===================== Pequenos grupos ===================== */
function vGrupos() {
  const D = derive(), G = [...S.grupos.values()].sort(byNome), at = G.filter(g => g.ativo !== false);
  const st = new Map(G.map(g => [g.id, grupoStats(D, g)]));
  const part = sum(at.map(g => st.get(g.id).membros.length)), meds = at.map(g => st.get(g.id).media).filter(v => v != null);
  const atras = at.filter(g => { const s = st.get(g.id); return s.atraso == null || s.atraso >= 14; }).length;
  const prontos = at.filter(g => st.get(g.id).pronto).length;
  const h1 = !G.length ? 'Organize os pequenos grupos da igreja' : prontos ? `${plural(prontos, 'grupo está pronto', 'grupos estão prontos')} para multiplicar` : atras ? `${plural(atras, 'grupo está', 'grupos estão')} sem relatório há duas semanas ou mais` : 'Todos os grupos enviaram relatório recente';
  const card = g => {
    const s = st.get(g.id), n = s.membros.length;
    const bad = [s.pronto ? chip('Pronto para multiplicar', 'ok') : '', g.ativo === false ? chip('Inativo') : (s.atraso == null ? chip('Sem relatório ainda', 'warn') : s.atraso >= 14 ? chip(`Último relatório há ${s.atraso} dias`, 'warn') : ''), !s.aux.length && g.ativo !== false ? chip('Sem auxiliar em formação') : ''].filter(Boolean).join('');
    return `<button class="card" data-act="grupo" data-id="${esc(g.id)}"><h3>${esc(g.nome)}</h3><p class="muted">${esc(cap(DIA[+g.dia] || ''))}${g.hora ? ' às ' + esc(g.hora) : ''}${g.bairro ? ' · ' + esc(g.bairro) : ''}</p><p>Líder: ${esc(pnome(g.lider)) || '—'}${s.aux.length ? ' · auxiliar: ' + esc(s.aux.map(pnome).join(', ')) : ''}</p><div class="meter" role="img" aria-label="${n} de ${s.meta} participantes"><i style="width:${Math.min(100, Math.round(100 * n / s.meta))}%"></i></div><p class="muted">${n} de ${s.meta} participantes para multiplicar · ${s.media != null ? 'média de ' + nfmt(s.media) + ' por reunião' : 'sem média ainda'}</p>${bad ? `<div class="chips" style="margin-top:10px">${bad}</div>` : ''}</button>`;
  };
  return `<div class="pg"><header class="ph"><div><h1>${esc(h1)}</h1><p class="sub">Pequenos grupos</p></div><div class="acts">${btnAdd('grupo-novo', 'Novo PG')}${canW() && G.length ? `<button class="btn" data-act="pres-novo" data-tipo="pg">${ic('check')}Relatório de reunião</button>` : ''}</div></header>
<div class="kpis">${kpi('Grupos ativos', nfmt(at.length))}${kpi('Participantes', nfmt(part), D.ativos.length ? `${Math.round(100 * part / Math.max(1, D.ativos.filter(p => p.sit !== 'visitante').length))}% de quem frequenta` : '')}${kpi('Média por reunião', meds.length ? nfmt(Math.round(10 * sum(meds) / meds.length) / 10) : '—', 'últimas 4 reuniões de cada grupo')}${kpi('Sem relatório recente', nfmt(atras), 'há 14 dias ou mais')}</div>
<div class="sec">${G.length ? `<div class="cards">${G.map(card).join('')}</div>` : vazio('Nenhum pequeno grupo cadastrado.', btnAdd('grupo-novo', 'Criar o primeiro PG'))}</div></div>`;
}
function rGrupo(id) {
  const g = S.grupos.get(id); if (!g) return vazio('Este grupo não existe mais.');
  const D = derive(), s = grupoStats(D, g);
  const fora = D.ativos.filter(p => p.grupo !== id && p.sit !== 'desligado');
  return `<dl class="kv"><dt>Encontro</dt><dd>${esc(cap(DIA[+g.dia] || '—'))}${g.hora ? ' às ' + esc(g.hora) : ''}</dd><dt>Local</dt><dd>${esc([g.anfitriao, g.end, g.bairro].filter(Boolean).join(' · ')) || '—'}</dd><dt>Líder</dt><dd>${esc(pnome(g.lider)) || '—'}</dd><dt>Auxiliar</dt><dd>${esc(s.aux.map(pnome).join(', ')) || '—'}</dd><dt>Multiplicação</dt><dd>${s.membros.length} de ${s.meta} participantes${s.pronto ? ' · pronto para multiplicar' : ''}</dd></dl>
<div class="acts" style="margin-top:14px">${canW() ? `<button class="btn sm pri" data-act="pres-novo" data-tipo="pg" data-grupo="${esc(id)}">${ic('check')}Registrar reunião</button><button class="btn sm" data-act="grupo-edit" data-id="${esc(id)}">${ic('edit')}Editar grupo</button>` : ''}</div>
<h3>Participantes (${s.membros.length})</h3>${s.membros.length ? `<ul class="list">${s.membros.map(p => `<li class="ln"><button class="row" data-act="pessoa" data-id="${esc(p.id)}">${av(p.nome)}<span class="rm"><b>${esc(p.nome)}</b><small>${esc([p.id === g.lider ? 'líder' : '', s.aux.includes(p.id) ? 'auxiliar' : '', SITC[p.sit]].filter(Boolean).join(' · '))}</small></span></button>${canW() ? `<button class="ib" data-act="grupo-rm" data-id="${esc(id)}" data-p="${esc(p.id)}" aria-label="Tirar ${esc(p.nome)} do grupo">${ic('x')}</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Ninguém neste grupo ainda.</p>'}
${canW() ? `<div class="nva" style="margin-top:10px"><select id="g-add" aria-label="Pessoa para incluir no grupo"><option value="">Incluir pessoa no grupo…</option>${fora.map(p => opt(p.id, p.nome + (p.grupo && S.grupos.has(p.grupo) ? ` (hoje no ${gnome(p.grupo)})` : ''), '')).join('')}</select><button class="btn sm" data-act="grupo-add" data-id="${esc(id)}">Incluir</button></div>` : ''}
<h3>Reuniões registradas</h3>${s.reps.length ? `<ul class="list">${s.reps.slice(0, 10).map(e => `<li><button class="row" data-act="pres-edit" data-id="${esc(e.id)}" data-mes="${esc(e.mes)}"><span class="rm"><b>${fData(e.data)}${e.tema ? ' · ' + esc(e.tema) : ''}</b><small>${plural(marks(e).length, 'presente', 'presentes')} · ${plural(+e.vis || 0, 'visitante', 'visitantes')}</small></span><b>${totalEv(e)}</b></button></li>`).join('')}</ul>` : '<p class="muted">Nenhuma reunião registrada.</p>'}
${canW() ? `<p style="margin-top:24px"><button class="btn sm ghost dan" data-act="grupo-del" data-id="${esc(id)}">Excluir grupo</button></p>` : ''}`;
}

/* ===================== Ministérios ===================== */
function proxEscala(m, de = hoje()) { return Object.keys(m.escala || {}).filter(d => d >= de && Object.values(m.escala[d] || {}).some(v => v != null)).sort()[0] || null; }
function vMinisterios() {
  const M = [...S.mins.values()].sort(byNome), c = S.cfg;
  const nomes = M.map(m => norm(m.nome));
  const ob = OBRIG.map(([n, re]) => [n, nomes.some(x => re.test(x))]);
  const falta = ob.filter(x => !x[1]).length;
  const eixos = [...c.eixos, ''];
  const card = m => { const nv = Object.keys(m.membros || {}).length, pe = proxEscala(m); return `<button class="card" data-act="min" data-id="${esc(m.id)}"><h3>${esc(m.nome)}</h3><p class="muted">Coordenação: ${esc(pnome(m.coord)) || '—'}</p><p>${plural(nv, 'voluntário', 'voluntários')}${pe ? ' · próxima escala em ' + fDM(pe) : ''}</p></button>`; };
  const h1 = !M.length ? 'Cadastre os ministérios da igreja' : falta ? `${plural(falta, 'ministério obrigatório ainda não aparece', 'ministérios obrigatórios ainda não aparecem')} no cadastro` : 'Os cinco ministérios obrigatórios estão organizados';
  return `<div class="pg"><header class="ph"><div><h1>${esc(h1)}</h1><p class="sub">Ministérios, voluntários e escalas</p></div><div class="acts">${btnAdd('min-novo', 'Novo ministério')}</div></header>
<section class="sec" style="margin-top:0"><header><h2>Ministérios obrigatórios da igreja local</h2><p>Cânones, art. 64</p></header><div class="chips">${ob.map(([n, ok]) => chip(n, ok ? 'ok' : 'warn', ok ? 'ok' : '')).join('')}</div></section>
${M.length ? eixos.map(ex => { const L = M.filter(m => (m.eixo || '') === ex || (ex === '' && m.eixo && !c.eixos.includes(m.eixo))); return L.length ? `<section class="sec"><header><h2>${esc(ex || 'Sem eixo definido')}</h2></header><div class="cards">${L.map(card).join('')}</div></section>` : ''; }).join('') : `<div class="sec">${vazio('Nenhum ministério cadastrado.', btnAdd('min-novo', 'Cadastrar o primeiro ministério'))}</div>`}
</div>`;
}
function escalaTexto(m) {
  const ds = Object.keys(m.escala || {}).filter(d => d >= hoje()).sort().slice(0, 8);
  return `Escala — ${m.nome}\n` + ds.map(d => { const it = Object.entries(m.escala[d] || {}).filter(([, v]) => v != null); return it.length ? `\n${cap(DIA[dow(d)])}, ${fDM(d)}\n` + it.map(([pid, f]) => `• ${pnome(pid) || '—'}${f ? ' — ' + f : ''}`).join('\n') : ''; }).join('\n');
}
function rMin(id) {
  const m = S.mins.get(id); if (!m) return vazio('Este ministério não existe mais.');
  const mem = Object.entries(m.membros || {}).map(([pid, f]) => ({ p: S.pessoas.get(pid), f })).filter(x => x.p).sort((a, b) => byNome(a.p, b.p));
  const ds = Object.keys(m.escala || {}).filter(d => d >= hoje()).sort();
  const outras = [...S.mins.values()].filter(x => x.id !== id);
  const conf = (d, pid) => outras.filter(x => x.escala?.[d]?.[pid] != null).map(x => x.nome);
  const D = derive(), fora = D.ativos.filter(p => !tem(m.membros, p.id));
  const domingos = []; let d0 = hoje(); while (dow(d0) !== 0) d0 = addD(d0, 1); for (let i = 0; i < 6; i++) domingos.push(addD(d0, 7 * i));
  return `${m.desc ? `<p style="margin-bottom:12px">${esc(m.desc)}</p>` : ''}<dl class="kv"><dt>Eixo</dt><dd>${esc(m.eixo || '—')}</dd><dt>Coordenação</dt><dd>${esc(pnome(m.coord)) || '—'}</dd></dl>
${canW() ? `<div class="acts" style="margin-top:14px"><button class="btn sm" data-act="min-edit" data-id="${esc(id)}">${ic('edit')}Editar ministério</button></div>` : ''}
<h3>Voluntários (${mem.length})</h3>${mem.length ? `<ul class="list">${mem.map(({ p, f }) => `<li class="ln"><button class="row" data-act="pessoa" data-id="${esc(p.id)}">${av(p.nome)}<span class="rm"><b>${esc(p.nome)}</b><small>${esc(f || 'sem função definida')}</small></span></button>${canW() ? `<button class="ib" data-act="min-rm" data-id="${esc(id)}" data-p="${esc(p.id)}" aria-label="Tirar ${esc(p.nome)} do ministério">${ic('x')}</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Nenhum voluntário ainda.</p>'}
${canW() ? `<div class="nva" style="margin-top:10px"><select id="m-add" aria-label="Pessoa para incluir"><option value="">Incluir voluntário…</option>${fora.map(p => opt(p.id, p.nome, '')).join('')}</select><input id="m-fn" placeholder="Função (ex.: violão, professora)" aria-label="Função"><button class="btn sm" data-act="min-add" data-id="${esc(id)}">Incluir</button></div>` : ''}
<h3>Escala</h3>${ds.length ? ds.map(d => { const it = Object.entries(m.escala[d] || {}).filter(([, v]) => v != null); return it.length ? `<p style="margin-top:12px"><b>${esc(cap(DIA[dow(d)]))}, ${fDM(d)}</b></p><ul class="list">${it.map(([pid, f]) => { const cf = conf(d, pid); return `<li class="ln"><span class="row" style="cursor:default"><span class="rm"><b>${esc(pnome(pid) || 'Pessoa removida')}</b><small>${esc(f || '')}${cf.length ? ' · também escalado(a) em ' + esc(cf.join(', ')) : ''}</small></span>${cf.length ? chip('conflito', 'warn') : ''}</span>${canW() ? `<button class="ib" data-act="esc-rm" data-id="${esc(id)}" data-d="${esc(d)}" data-p="${esc(pid)}" aria-label="Tirar da escala">${ic('x')}</button>` : ''}</li>`; }).join('')}</ul>` : ''; }).join('') : '<p class="muted">Nenhuma escala futura.</p>'}
${canW() && mem.length ? `<p class="fs" style="margin-top:16px">Escalar alguém</p><div class="nva" style="margin-top:8px"><select id="e-d" aria-label="Data">${domingos.map(d => opt(d, `${DIAC[dow(d)]}, ${fDM(d)}`, '')).join('')}</select><input id="e-d2" type="date" aria-label="Outra data"><select id="e-p" aria-label="Pessoa">${mem.map(({ p, f }) => opt(p.id, p.nome + (f ? ' · ' + f : ''), '')).join('')}</select><button class="btn sm" data-act="esc-add" data-id="${esc(id)}">Escalar</button></div><p class="hint" style="margin-top:6px">Use "Outra data" para dias fora dos próximos domingos.</p>` : ''}
${ds.length ? `<p style="margin-top:14px"><button class="btn sm" data-act="esc-copiar" data-id="${esc(id)}">${ic('copy')}Copiar escala para o WhatsApp</button></p>` : ''}
${canW() ? `<p style="margin-top:24px"><button class="btn sm ghost dan" data-act="min-del" data-id="${esc(id)}">Excluir ministério</button></p>` : ''}`;
}

/* ===================== Liderança ===================== */
function vLideranca() {
  const D = derive(), c = S.cfg, LD = lideranca(D);
  const base = D.ativos.filter(p => p.sit !== 'visitante');
  const cnt = c.trilha.map((_, i) => base.filter(p => p.trilha?.['t' + i]).length);
  const nenhuma = base.filter(p => !c.trilha.some((_, i) => p.trilha?.['t' + i])).length;
  const concl = base.filter(p => c.trilha.length && c.trilha.every((_, i) => p.trilha?.['t' + i])).length;
  const lids = [...LD.lid.entries()].map(([pid, fs]) => ({ p: S.pessoas.get(pid), fs })).sort((a, b) => byNome(a.p, b.p));
  const comSuc = lids.filter(x => LD.suc(x.p.id)).length, par = LD.form.filter(x => x.parado).length;
  const h1 = lids.length ? `${comSuc} de ${lids.length} líderes já têm alguém em formação ao seu lado` : 'Defina os líderes e a trilha de formação';
  const mx = Math.max(1, base.length);
  return `<div class="pg"><header class="ph"><div><h1>${esc(h1)}</h1><p class="sub">Líderes, pessoas em formação e a trilha da igreja</p></div><div class="acts">${canW() ? `<button class="btn pri" data-act="form-novo">${ic('plus')}Colocar alguém em formação</button>` : ''}</div></header>
<div class="kpis">${kpi('Líderes ativos', nfmt(lids.length), 'PGs, ministérios e cargos')}${kpi('Em formação', nfmt(LD.form.length))}${kpi('Parados há mais de 90 dias', nfmt(par), par ? 'sem concluir etapa nova' : '')}${kpi('Concluíram a trilha', nfmt(concl))}</div>
<div class="g2"><section class="sec"><header><h2>Trilha de formação</h2><p>quantas pessoas concluíram cada etapa, de ${plural(base.length, 'pessoa', 'pessoas')} que frequentam</p></header>${c.trilha.length ? `<div class="bars">${c.trilha.map((s, i) => `<div class="bar"><span class="bl2">${i + 1}. ${esc(s)}</span><span class="v">${cnt[i]}</span><span class="t"><i class="ac" style="width:${Math.round(100 * cnt[i] / mx)}%"></i></span></div>`).join('')}</div><p class="muted" style="margin-top:12px">${plural(nenhuma, 'pessoa ainda não começou', 'pessoas ainda não começaram')} a trilha. As etapas são definidas em Ajustes.</p>` : vazio('Defina as etapas da trilha em Ajustes.')}</section>
<section class="sec"><header><h2>Em formação</h2></header>${LD.form.length ? `<ul class="list">${LD.form.map(x => rowP(x.p, [x.etapa < 0 ? 'trilha concluída' : 'etapa: ' + c.trilha[x.etapa], x.p.form.mentor ? 'mentoria de ' + pnome1(pnome(x.p.form.mentor)) : '', 'última etapa em ' + fDM(x.ult)].filter(Boolean).join(' · '), x.parado ? chip('parado', 'warn') : '')).join('')}</ul>` : vazio('Ninguém em formação. Comece pelos auxiliares dos PGs.')}</section></div>
<section class="sec"><header><h2>Líderes</h2><p>quem lidera PG, coordena ministério ou tem cargo</p></header>${lids.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Nome</th><th>Funções</th><th>Sucessão</th></tr></thead><tbody>${lids.map(({ p, fs }) => `<tr data-act="pessoa" data-id="${esc(p.id)}"><td data-l="Nome"><b>${esc(p.nome)}</b></td><td data-l="Funções">${esc(fs.join(' · '))}</td><td data-l="Sucessão">${LD.suc(p.id) ? chip('tem alguém em formação', 'ok') : chip('sem sucessor')}</td></tr>`).join('')}</tbody></table></div>` : vazio('Ainda não há líderes definidos. Eles aparecem aqui quando você indica o líder de um PG, a coordenação de um ministério ou um cargo no cadastro.')}</section></div>`;
}

/* ===================== Financeiro ===================== */
function vFinanceiro() {
  if (!canA()) return semAcesso();
  const c = S.cfg, m = S.ui.finMes, all = finAll(), doMes = mm => all.filter(e => e.mes === mm);
  const aberto = m >= mesAtual(), dHj = +hoje().slice(8, 10), mAnt = addM(m, -1);
  const lm = doMes(m), cur = totais(lm), prev = totais(doMes(mAnt).filter(e => m !== mesAtual() || +e.data.slice(8, 10) <= dHj)), sd = saldoAte(all, m), res = cur.e - cur.s;
  const nomeM = MES[+m.slice(5, 7) - 1], cmpT = m === mesAtual() ? `sobre o mesmo período de ${MES[+mAnt.slice(5, 7) - 1]}` : 'sobre o mês anterior';
  const h1 = !lm.length ? `Nenhum lançamento em ${fMes(m)}` : `${cap(nomeM)} ${aberto ? 'está com' : 'fechou com'} ${res >= 0 ? 'superávit' : 'déficit'} de ${brl(Math.abs(res))}`;
  const meses = []; for (let i = 11; i >= 0; i--) meses.push(addM(m, -i));
  const tms = meses.map(mm => totais(doMes(mm)));
  const sp = { type: 'cols', labels: meses.map(mm => MESC[+mm.slice(5, 7) - 1]), tabLabels: meses.map(fMesC), series: [{ name: 'Entradas', color: '--s1', values: tms.map(x => x.e) }, { name: 'Saídas', color: '--s2', values: tms.map(x => x.s) }], fmt: brl, fmtTick: tickMoeda, xName: 'Mês', aria: 'Entradas e saídas nos últimos 12 meses', tipTitle: i => cap(fMes(meses[i])), tipExtra: i => 'Resultado: ' + brl(tms[i].e - tms[i].s) };
  CH.set('fin', sp);
  const porCat = tp => { const o = {}; for (const e of lm) if (e.tipo === tp) o[e.cat || 'Sem categoria'] = (o[e.cat || 'Sem categoria'] || 0) + (+e.valor || 0); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const bars = (arr, cls) => { const mx = Math.max(1, ...arr.map(x => x[1])); return arr.length ? `<div class="bars">${arr.map(([k, v]) => `<div class="bar"><span class="bl2">${esc(k)}</span><span class="v">${esc(brl(v))}</span><span class="t"><i class="${cls}" style="width:${Math.max(1, Math.round(100 * v / mx))}%"></i></span></div>`).join('')}</div>` : '<p class="muted">Nada lançado.</p>'; };
  const diz = new Set(lm.filter(e => e.tipo === 'e' && /d[ií]zimo/i.test(e.cat || '') && e.pessoa).map(e => e.pessoa)).size;
  const ano = m.slice(0, 4), mesesAno = []; for (let i = 1; i <= 12; i++) { const mm = `${ano}-${pad(i)}`; if (mm <= mesAtual() || doMes(mm).length) mesesAno.push(mm); }
  const contas = Object.entries(sd.por).map(([k, v]) => `${contaNome(k)} ${brl(v)}`).join(' · ');
  return `<div class="pg"><header class="ph"><div><h1>${esc(h1)}</h1><p class="sub">Financeiro · tesouraria</p></div><div class="acts">${mnav('finMes')}<button class="btn pri" data-act="fin-novo" data-t="e">${ic('plus')}Entrada</button><button class="btn" data-act="fin-novo" data-t="s">${ic('plus')}Saída</button><button class="btn" data-act="fin-novo" data-t="t" aria-label="Transferência entre contas">Transferir</button></div></header>
<div class="kpis">${kpi('Entradas', brl(cur.e), delta(cur.e, prev.e, cmpT))}${kpi('Saídas', brl(cur.s), delta(cur.s, prev.s, cmpT))}${kpi('Resultado do mês', brl(res), diz ? plural(diz, 'dizimista identificado', 'dizimistas identificados') : '')}${kpi('Saldo em contas', brl(sd.total), esc(contas))}</div>
<div class="g2"><section class="sec"><header><h2>Entradas e saídas</h2><p>últimos 12 meses</p></header>${legenda(sp.series, 1)}<div class="fig" data-chart="fin"></div>${tabelaGrafico(sp)}</section>
<section class="sec"><header><h2>De onde veio e para onde foi</h2><p>${esc(nomeM)}</p></header><h3 style="margin-top:0">Entradas por categoria</h3>${bars(porCat('e'), '')}<h3>Saídas por categoria</h3>${bars(porCat('s'), 's2')}</section></div>
<section class="sec"><header><h2>Lançamentos de ${esc(nomeM)}</h2><div class="acts"><button class="btn sm" data-act="fin-copiar">${ic('copy')}Copiar resumo</button><button class="btn sm" data-act="fin-csv">${ic('down')}Exportar ${ano} (CSV)</button></div></header>
${lm.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Conta</th><th class="n">Valor</th></tr></thead><tbody>${[...lm].reverse().map(e => `<tr data-act="fin-edit" data-id="${esc(e.id)}" data-mes="${esc(e.mes)}"><td data-l="Data">${fDM(e.data)}</td><td data-l="Descrição">${esc(e.desc || (e.pessoa ? pnome(e.pessoa) : '') || '—')}${e.pessoa && e.desc ? `<small>${esc(pnome(e.pessoa))}</small>` : ''}</td><td data-l="Categoria">${esc(e.cat || '—')}</td><td data-l="Conta">${esc(contaNome(e.conta))}${e.tipo === 't' ? ' → ' + esc(contaNome(e.para)) : ''}<small>${esc(e.tipo === 't' ? 'não entra no resultado' : e.forma || '')}</small></td><td data-l="Valor" class="n">${e.tipo === 'e' ? '+ ' : e.tipo === 's' ? '− ' : ''}${esc(brl(e.valor))}</td></tr>`).join('')}</tbody></table></div>` : vazio('Nenhum lançamento neste mês.')}</section>
<section class="sec"><details><summary style="cursor:pointer"><h2 style="display:inline">Resumo de ${ano}</h2></summary><div class="scroll" style="margin-top:12px"><table class="tbl"><thead><tr><th>Mês</th><th class="n">Entradas</th><th class="n">Saídas</th><th class="n">Resultado</th><th class="n">Saldo ao fim</th></tr></thead><tbody>${mesesAno.map(mm => { const tt = totais(doMes(mm)); return `<tr><td>${esc(cap(MES[+mm.slice(5, 7) - 1]))}</td><td class="n">${esc(brl(tt.e))}</td><td class="n">${esc(brl(tt.s))}</td><td class="n">${esc(brl(tt.e - tt.s))}</td><td class="n">${esc(brl(saldoAte(all, mm).total))}</td></tr>`; }).join('')}</tbody></table></div><p class="hint" style="margin-top:8px">Saldos calculados a partir dos saldos de abertura de ${esc(fMes(c.abertura || mesAtual()))}, definidos em Ajustes.</p></details></section></div>`;
}

/* ===================== Agenda pastoral ===================== */
function vAgenda() {
  if (!canA()) return semAcesso();
  const w0 = S.ui.agSem, ds = [...Array(7)].map((_, i) => addD(w0, i)), t = hoje(), A = appts(), D = derive();
  const wk = A.filter(a => a.data >= w0 && a.data <= ds[6] && a.status !== 'cancelado');
  const ret = retornos(A, t), sv = semVisita(D, A), sl = slotsLivres(A, S.cfg.dur, 6);
  const gab = d => S.cfg.gabinete.filter(g => +g.dia === dow(d)).map(g => `${g.ini}–${g.fim}`).join(', ');
  const h1 = wk.length ? `${plural(wk.length, 'atendimento', 'atendimentos')} na semana de ${fDM(w0)} a ${fDM(ds[6])}` : `Semana de ${fDM(w0)} a ${fDM(ds[6])} sem atendimentos`;
  return `<div class="pg"><header class="ph"><div><h1>${esc(h1)}</h1><p class="sub">Agenda pastoral: gabinete, visitas e acompanhamentos</p></div><div class="acts"><div class="mnav"><button class="ib" data-act="sem" data-d="-7" aria-label="Semana anterior">${ic('left')}</button><span>${fDM(w0)} – ${fDM(ds[6])}</span><button class="ib" data-act="sem" data-d="7" aria-label="Próxima semana">${ic('right')}</button></div>${w0 !== domDe(t) ? '<button class="btn" data-act="sem" data-d="0">Hoje</button>' : ''}<button class="btn pri" data-act="ag-novo">${ic('plus')}Agendar</button></div></header>
<div class="g2"><section>${ds.map(d => { const L = A.filter(a => a.data === d); const g = gab(d); return `<div class="day${d === t ? ' hj' : ''}"><h3>${esc(cap(DIAC[dow(d)]))}<small>${fDM(d)}${d === t ? ' · hoje' : ''}</small></h3><div>${L.length ? L.map(a => apptRow(a)).join('') : `<p class="livre">${g ? `Gabinete ${esc(g)} · livre` : 'Sem compromissos'}</p>`}</div></div>`; }).join('')}</section>
<aside><section class="sec"><header><h2>Próximos horários livres no gabinete</h2></header>${sl.length ? `<div class="slots">${sl.map(s => `<button data-act="ag-novo" data-d="${s.d}" data-h="${s.h}">${esc(cap(DIAC[dow(s.d)]))} ${fDM(s.d)} · ${s.h}</button>`).join('')}</div>` : '<p class="muted">Defina os horários de atendimento em Ajustes.</p>'}</section>
<section class="sec"><header><h2>Retornos pastorais</h2></header>${ret.length ? `<ul class="list">${ret.map(a => `<li><button class="row" data-act="ag-novo" data-pessoa="${esc(a.pessoa || '')}" data-nome="${esc(a.nome || '')}">${av(apptTitulo(a))}<span class="rm"><b>${esc(apptTitulo(a))}</b><small>retorno previsto para ${fDM(a.retorno)}</small></span>${ic('plus')}</button></li>`).join('')}</ul>` : vazio('Nenhum retorno pendente.')}</section>
<section class="sec"><header><h2>Sem visita pastoral há mais de um ano</h2><p>${plural(sv.length, 'família ou pessoa', 'famílias ou pessoas')}, das mais idosas para as mais jovens</p></header>${sv.length ? `<ul class="list">${sv.slice(0, 8).map(p => `<li class="ln"><button class="row" data-act="pessoa" data-id="${esc(p.id)}">${av(p.nome)}<span class="rm"><b>${esc(p.familia || p.nome)}</b><small>${esc(p.familia ? p.nome : '')}${idade(p.nasc) != null ? (p.familia ? ' · ' : '') + idade(p.nasc) + ' anos' : ''}${p.bairro ? ' · ' + esc(p.bairro) : ''}</small></span></button><button class="ib" data-act="ag-novo" data-pessoa="${esc(p.id)}" data-tipo="visita" aria-label="Agendar visita">${ic('cal')}</button></li>`).join('')}</ul>` : vazio('Todas as famílias foram visitadas no último ano.')}</section></aside></div></div>`;
}
function rAg(id) {
  const a = appts().find(x => x.id === id); if (!a) return vazio('Este compromisso não existe mais.');
  const p = a.pessoa && S.pessoas.get(a.pessoa), fim = m2hm(hm2m(a.hora) + (+a.dur || 60));
  const conf = p && p.tel ? waLink(p.tel, `Olá, ${pnome1(p.nome)}! Confirmando nosso encontro ${a.data === hoje() ? 'hoje' : DIA[dow(a.data)] + ', ' + fDM(a.data)}, às ${a.hora}${a.local ? ', em ' + a.local : ''}. Até lá!`) : '';
  const titulo = a.res ? 'Atendimento pastoral (reservado)' : `${TIPOS[a.tipo] || 'Compromisso'}${p ? ' — ' + pnome1(p.nome) : a.nome ? ' — ' + pnome1(a.nome) : ''}`;
  const dt = a.data.replace(/-/g, '') + 'T' + a.hora.replace(':', '') + '00', dt2 = a.data.replace(/-/g, '') + 'T' + fim.replace(':', '') + '00';
  const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(titulo)}&dates=${dt}/${dt2}&ctz=America/Sao_Paulo${a.local && !a.res ? '&location=' + encodeURIComponent(a.local) : ''}`;
  if (a.oculto) return `<p class="muted" style="margin-bottom:12px">${ic('lock')} Horário reservado pelo pastor. Os detalhes ficam só com ele.</p><dl class="kv"><dt>Quando</dt><dd>${esc(cap(fLongo(a.data)))}, ${esc(a.hora)}–${esc(fim)}</dd><dt>Situação</dt><dd>${esc(STS[a.status] || '')}</dd></dl>`;
  return `<div class="chips" style="margin-bottom:12px">${stChip(a.status)}${a.res ? chip('Reservado: a equipe vê só "ocupado"', '', 'lock') : ''}</div>
<dl class="kv"><dt>Quando</dt><dd>${esc(cap(fLongo(a.data)))}, ${esc(a.hora)}–${esc(fim)}</dd><dt>Tipo</dt><dd>${esc(TIPOS[a.tipo] || '—')}</dd><dt>Com</dt><dd>${p ? `<button class="btn sm ghost" style="padding:0;min-height:0" data-act="pessoa" data-id="${esc(p.id)}">${esc(p.nome)}</button>` : esc(a.nome || '—')}</dd><dt>Local</dt><dd>${esc(a.local || '—')}</dd>${a.retorno ? `<dt>Retorno</dt><dd>previsto para ${fData(a.retorno)}</dd>` : ''}</dl>
<h3>Situação</h3><div class="acts">${['confirmado', 'realizado', 'faltou', 'cancelado'].filter(s => s !== a.status).map(s => `<button class="btn sm" data-act="ag-st" data-id="${esc(id)}" data-s="${s}">${s === 'confirmado' ? 'Confirmar' : s === 'realizado' ? 'Marcar como realizado' : s === 'faltou' ? 'Não compareceu' : 'Cancelar'}</button>`).join('')}${a.status !== 'agendado' ? `<button class="btn sm ghost" data-act="ag-st" data-id="${esc(id)}" data-s="agendado">Voltar para agendado</button>` : ''}</div>
<h3>Avisar e anotar na agenda</h3><div class="acts">${conf ? `<a class="btn sm" href="${esc(conf)}" target="_blank" rel="noopener">${ic('chat')}Confirmar pelo WhatsApp</a>` : ''}<a class="btn sm" href="${esc(gcal)}" target="_blank" rel="noopener">${ic('cal')}Google Agenda</a><button class="btn sm" data-act="ag-ics" data-id="${esc(id)}">${ic('down')}Arquivo de calendário</button></div>
${S.uid ? `<h3>${'Anotação sigilosa'}</h3>${a.nota ? `<p class="note">${esc(a.nota)}</p>` : '<p class="muted">Só você consegue ler o que escrever aqui.</p>'}<p style="margin-top:8px"><button class="btn sm" data-act="ag-nota" data-id="${esc(id)}">${ic('lock')}${a.nota ? 'Editar anotação' : 'Escrever anotação'}</button></p>` : ''}
<div class="acts" style="margin-top:24px"><button class="btn sm" data-act="ag-edit" data-id="${esc(id)}">${ic('edit')}Editar ou remarcar</button><button class="btn sm ghost dan" data-act="ag-del" data-id="${esc(id)}">Excluir</button></div>`;
}

/* ===================== Ajustes ===================== */
function repCulto(c = {}) { return `<div class="rep" data-rep="culto" data-id="${esc(c.id || '')}"><input class="r-nome" value="${esc(c.nome || '')}" placeholder="Nome do culto ou reunião" aria-label="Nome"><select class="r-dia" aria-label="Dia">${DIA.map((d, i) => opt(i, cap(d), c.dia ?? 0)).join('')}</select><input class="r-hora" type="time" value="${esc(c.hora || '')}" aria-label="Horário"><button type="button" class="ib" data-act="rep-rm" aria-label="Remover">${ic('x')}</button></div>`; }
function repGab(g = {}) { return `<div class="rep" data-rep="gab"><select class="r-dia" aria-label="Dia">${DIA.map((d, i) => opt(i, cap(d), g.dia ?? 2)).join('')}</select><input class="r-ini" type="time" value="${esc(g.ini || '14:00')}" aria-label="Início"><input class="r-fim" type="time" value="${esc(g.fim || '18:00')}" aria-label="Fim"><button type="button" class="ib" data-act="rep-rm" aria-label="Remover">${ic('x')}</button></div>`; }
function repConta(k = {}) { return `<div class="rep" data-rep="conta" data-id="${esc(k.id || '')}"><input class="r-nome" value="${esc(k.nome || '')}" placeholder="Nome da conta" aria-label="Conta"><input class="r-ini" inputmode="decimal" value="${k.ini ? esc(String(k.ini).replace('.', ',')) : ''}" placeholder="Saldo de abertura" aria-label="Saldo de abertura"><span></span><button type="button" class="ib" data-act="rep-rm" aria-label="Remover">${ic('x')}</button></div>`; }
function vAjustes() {
  const c = S.cfg, ed = canA();
  const nivel = S.mode === 'local' ? 'modo local (dados só neste navegador)' : S.role.owner ? 'dono do app' : S.role.admin ? 'editor' : S.role.write ? 'colaborador' : S.role.write === false ? 'somente leitura' : 'não informado';
  const lines = a => esc(a.join('\n'));
  return `<div class="pg"><header class="ph"><div><h1>Ajustes</h1><p class="sub">Seu nível de acesso: ${esc(nivel)}</p></div></header>
${ed ? `<form class="frm" data-form="ajustes" data-keep style="max-width:760px">
<p class="fs" style="border:0;padding:0">Igreja</p>
<label class="f"><span>Nome da igreja</span><input name="nome" value="${esc(c.nome)}" placeholder="Ex.: Igreja Metodista em …"></label>
<div class="fr"><label class="f"><span>Cidade ou região</span><input name="local" value="${esc(c.local)}" placeholder="Ex.: São Paulo · 3ª Região"></label><label class="f"><span>Pastor(a) titular</span><input name="pastor" value="${esc(c.pastor)}"></label></div>
<p class="fs">Cultos e reuniões</p><p class="hint">Usados na frequência e nas escalas. Renomear um culto mantém o histórico dele.</p><div id="rep-culto">${c.cultos.map(repCulto).join('')}</div><p><button type="button" class="btn sm" data-act="rep-add" data-t="culto">${ic('plus')}Adicionar culto</button></p>
<p class="fs">Gabinete pastoral</p><p class="hint">Horários de atendimento, para sugerir horários livres.</p><div id="rep-gab">${c.gabinete.map(repGab).join('')}</div><p><button type="button" class="btn sm" data-act="rep-add" data-t="gab">${ic('plus')}Adicionar horário</button></p>
<div class="fr"><label class="f"><span>Duração padrão do atendimento</span><select name="dur">${[30, 45, 60, 90].map(v => opt(v, v + ' minutos', c.dur)).join('')}</select></label><label class="f"><span>Meta de participantes para multiplicar um PG</span><input name="metaPG" type="number" min="4" max="40" value="${esc(c.metaPG)}"></label></div>
<p class="fs">Financeiro</p><div class="fr"><label class="f"><span>Mês de abertura do caixa</span><input name="abertura" type="month" value="${esc(c.abertura || mesAtual())}"></label></div><p class="hint">Contas e saldos no início do mês de abertura.</p><div id="rep-conta">${c.contas.map(repConta).join('')}</div><p><button type="button" class="btn sm" data-act="rep-add" data-t="conta">${ic('plus')}Adicionar conta</button></p>
<div class="fr"><label class="f"><span>Categorias de entrada (uma por linha)</span><textarea name="catRec" rows="6">${lines(c.catRec)}</textarea></label><label class="f"><span>Categorias de saída (uma por linha)</span><textarea name="catDesp" rows="6">${lines(c.catDesp)}</textarea></label></div>
<p class="fs">Pessoas e formação</p>
<label class="f"><span>Trilha de formação de líderes (uma etapa por linha, em ordem)</span><textarea name="trilha" rows="6">${lines(c.trilha)}</textarea><small class="hint">O progresso de cada pessoa fica guardado pela posição da etapa. Para renomear, mude o texto sem trocar a ordem.</small></label>
<label class="f"><span>Passos de acompanhamento de visitantes (um por linha)</span><textarea name="acomp" rows="4">${lines(c.acomp)}</textarea></label>
<label class="f"><span>Eixos dos ministérios (um por linha)</span><textarea name="eixos" rows="4">${lines(c.eixos)}</textarea></label>
<footer><button class="btn pri">Salvar ajustes</button></footer></form>` : '<p class="muted">Só o dono e os editores do app alteram os ajustes.</p>'}
${S.mode === 'supabase' && S.role.owner ? secEquipe() : ''}
${secInstalar()}
${S.mode === 'supabase' ? `<section class="sec" style="max-width:760px"><header><h2>Sua conta</h2></header><p>Você entrou como <b>${esc(S.conta?.email || '')}</b>.</p><p style="margin-top:12px"><button class="btn" data-act="sair">Sair</button></p></section>` : ''}
${S.mode !== 'supabase' ? `<section class="sec" style="max-width:760px"><header><h2>Acesso e sigilo</h2></header>
<p>O Aprisco usa os níveis de compartilhamento do Claude. Para dar acesso a alguém, abra o menu Compartilhar desta página e escolha o nível:</p>
<dl class="kv" style="margin-top:12px"><dt>Dono</dt><dd>Vê e altera tudo. É quem define os ajustes.</dd><dt>Editor</dt><dd>Para secretaria e tesouraria: vê e altera tudo, inclusive financeiro e agenda pastoral.</dd><dt>Colaborador</dt><dd>Para líderes de PG e de ministérios: pessoas, frequência, PGs, ministérios e liderança. Não vê o financeiro nem a agenda pastoral.</dd><dt>Leitor</dt><dd>Não vê os dados da igreja.</dd></dl>
<p style="margin-top:12px">As anotações sigilosas (de atendimentos e de pessoas) ficam no espaço privado de quem escreveu: nem o dono nem os editores as leem pelo app. Quem é editor poderia, em tese, publicar uma versão diferente do app; por isso, convide como editor só quem é de confiança. Os horários marcados como reservados aparecem para a equipe só como "ocupado".</p></section>` : ''}
<section class="sec" style="max-width:760px"><header><h2>LGPD</h2></header><p>Para a lei, a convicção religiosa é dado pessoal sensível, e uma simples lista de membros já revela essa informação. Registre o consentimento de cada pessoa no cadastro e guarde só o necessário: o Aprisco não pede CPF nem RG.</p><p style="margin-top:12px"><button class="btn sm" data-act="termo">${ic('copy')}Copiar modelo de termo de consentimento</button></p><p class="hint" style="margin-top:6px">Modelo de partida. Revise com a assessoria jurídica da Região.</p></section>
${ed ? `<section class="sec" style="max-width:760px"><header><h2>Dados</h2></header><div class="acts">${c.exemplo ? `<button class="btn" data-act="ex-remover">Remover dados de exemplo</button>` : `<button class="btn" data-act="ex-carregar">Carregar dados de exemplo</button>`}<button class="btn" data-act="backup">${ic('down')}Baixar cópia de segurança</button></div><p class="hint" style="margin-top:8px">A cópia de segurança (JSON) traz cadastros, frequência, grupos, ministérios, financeiro e agenda. As anotações sigilosas não entram nela.</p></section>` : ''}
</div>`;
}

/* ===================== instalar no celular ===================== */
const ocultouInstalar = () => { try { return localStorage.getItem('aprisco.instalar.oculto') === '1'; } catch (e) { return false; } };
const comoInstalarHTML = () => ehIPhone()
  ? '<ol style="margin:0;padding-left:20px;display:grid;gap:8px"><li>Abra o Aprisco no <b>Safari</b>.</li><li>Toque no botão <b>Compartilhar</b> (o quadrado com a seta para cima).</li><li>Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.</li></ol>'
  : '<ol style="margin:0;padding-left:20px;display:grid;gap:8px"><li>Abra o Aprisco no <b>Chrome</b>.</li><li>Toque no menu <b>⋮</b> (canto superior direito).</li><li>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li></ol>';
function secInstalar() {
  if (S.mode === 'cloud') return '';
  const corpo = instalado() ? '<p>O Aprisco já está instalado neste aparelho.</p>'
    : podeInstalarDireto() ? '<p>Instale o Aprisco para abrir como um aplicativo, com ícone na tela inicial.</p><p style="margin-top:12px"><button class="btn pri" data-act="instalar">Instalar o Aprisco</button></p>'
    : `<p style="margin-bottom:10px">Para abrir o Aprisco como um aplicativo, com ícone na tela inicial:</p>${comoInstalarHTML()}`;
  return `<section class="sec" style="max-width:760px"><header><h2>Instalar no celular</h2></header>${corpo}<p class="hint" style="margin-top:10px">No aplicativo instalado, entre de novo com o seu e-mail e o código: ele guarda a sessão separada do navegador.</p></section>`;
}

/* ===================== equipe (Supabase) ===================== */
const PAPEL_TXT = { dono: 'Dono', editor: 'Editor', colaborador: 'Colaborador' };
const PAPEL_DESC = { dono: 'vê e altera tudo e gerencia a equipe', editor: 'secretaria e tesouraria: tudo, inclusive financeiro e agenda pastoral', colaborador: 'líderes: pessoas, frequência, PGs, ministérios e liderança; sem financeiro e agenda pastoral' };
const optPapel = sel => Object.keys(PAPEL_TXT).map(k => opt(k, PAPEL_TXT[k], sel)).join('');
const nomePorEmail = em => { const e = norm(em); return [...S.pessoas.values()].find(p => p.email && norm(p.email) === e)?.nome || ''; };
function textoConvite(email) {
  const ig = S.cfg?.nome ? ` da ${S.cfg.nome}` : '';
  return `Olá! Você foi convidado(a) para usar o Aprisco${ig}, o sistema de gestão da igreja.\n\n1. Acesse: ${location.origin}\n2. Digite o e-mail ${email}\n3. Você vai receber um código de acesso por e-mail (confira também o spam). É só digitar o código no Aprisco.`;
}
function equipeCarregar(forcar) {
  if (!S.conta?.sb || (S.eq && !forcar) || S.eqCarregando) return;
  S.eqCarregando = true;
  carregarEquipe(S.conta.sb).then(d => { S.eq = d; S.eqErro = ''; }, e => { S.eqErro = e.message; })
    .finally(() => { S.eqCarregando = false; schedule(); });
}
function secEquipe() {
  if (!S.eq && !S.eqErro) { Promise.resolve().then(() => equipeCarregar()); return `<section class="sec" style="max-width:760px"><header><h2>Equipe</h2></header><p class="muted">Carregando a equipe…</p></section>`; }
  if (S.eqErro && !S.eq) return `<section class="sec" style="max-width:760px"><header><h2>Equipe</h2></header><p class="alert">${esc(S.eqErro)}</p><p style="margin-top:8px"><button class="btn sm" data-act="eq-recarregar">Tentar de novo</button></p></section>`;
  const { membros, convites } = S.eq;
  const linhaM = m => { const eu = m.user_id === S.uid, nome = nomePorEmail(m.email); return `<li class="ln"><span class="row" style="cursor:default">${av(nome || m.email)}<span class="rm"><b>${esc(nome || m.email)}${eu ? ' (você)' : ''}</b><small>${esc(nome ? m.email + ' · ' : '')}desde ${fData(String(m.criado).slice(0, 10))}</small></span></span><select data-live="eq-papel" data-uid="${esc(m.user_id)}" aria-label="Papel de ${esc(nome || m.email)}" style="width:auto;flex:none">${optPapel(m.papel)}</select>${eu ? '<span class="ib" aria-hidden="true"></span>' : `<button class="ib" data-act="eq-remover" data-uid="${esc(m.user_id)}" data-email="${esc(m.email)}" aria-label="Remover ${esc(nome || m.email)} da equipe">${ic('x')}</button>`}</li>`; };
  const linhaC = c => `<li class="ln"><span class="row" style="cursor:default">${av(c.email)}<span class="rm"><b>${esc(c.email)}</b><small>${esc(PAPEL_TXT[c.papel])} · aguardando o primeiro acesso</small></span></span><a class="ib wa" href="${esc('https://wa.me/?text=' + encodeURIComponent(textoConvite(c.email)))}" target="_blank" rel="noopener" aria-label="Enviar convite pelo WhatsApp" title="Enviar convite pelo WhatsApp">${ic('chat')}</a><button class="ib" data-act="eq-copiar" data-email="${esc(c.email)}" aria-label="Copiar mensagem de convite" title="Copiar mensagem de convite">${ic('copy')}</button><button class="ib" data-act="eq-cancelar" data-email="${esc(c.email)}" aria-label="Cancelar convite de ${esc(c.email)}">${ic('x')}</button></li>`;
  return `<section class="sec" style="max-width:760px"><header><h2>Equipe</h2><p>quem pode entrar no Aprisco</p></header>
<ul class="list">${membros.map(linhaM).join('')}</ul>
${convites.length ? `<h3>Convites pendentes</h3><ul class="list">${convites.map(linhaC).join('')}</ul>` : ''}
<p class="fs" style="margin-top:18px">Convidar alguém</p>
<div class="nva" style="margin-top:8px"><input id="eq-email" type="email" placeholder="E-mail da pessoa" aria-label="E-mail para convidar" autocomplete="off"><select id="eq-papel" aria-label="Papel" style="flex:0 1 180px">${opt('colaborador', 'Colaborador', 'colaborador')}${opt('editor', 'Editor', '')}</select><button class="btn sm pri" data-act="eq-convidar">Convidar</button></div>
<p class="hint" style="margin-top:6px">A pessoa entra com esse e-mail e recebe um código de acesso. Depois de convidar, envie a mensagem pelo WhatsApp com o botão ao lado do convite.</p>
<dl class="kv" style="margin-top:14px">${Object.keys(PAPEL_TXT).map(k => `<dt>${PAPEL_TXT[k]}</dt><dd>${esc(PAPEL_DESC[k])}</dd>`).join('')}</dl>
<p class="hint" style="margin-top:10px">As anotações sigilosas ficam só com quem escreveu: nem o dono as lê pelo app.</p></section>`;
}
async function eqAcao(fn, msg) {
  let ok = true;
  try { await fn(S.conta.sb); if (msg) toast(msg); }
  catch (e) { ok = false; toast(e.message || 'Não foi possível concluir.', 'err'); }
  equipeCarregar(true);
  return ok;
}

/* ===================== estados especiais ===================== */
function vOnb() {
  if (S.role.write === false && !canA()) return `<div class="onb">${marcaSVG(S.lit)}<h1>Seu nível de acesso não mostra os dados da igreja</h1><p class="lead">Peça a quem administra o Aprisco o nível Colaborador (para líderes) ou Editor (para secretaria e tesouraria), no menu Compartilhar.</p></div>`;
  if (!canA()) return `<div class="onb">${marcaSVG(S.lit)}<h1>A igreja ainda não foi configurada</h1><p class="lead">Peça ao pastor ou a quem administra o Aprisco para abrir o app e concluir a configuração.</p></div>`;
  return `<div class="onb"><span style="color:var(--ac)">${marcaSVG(S.lit)}</span><h1>Bem-vindo ao Aprisco</h1><p class="lead">Rol de membros, frequência, pequenos grupos, ministérios, formação de líderes, tesouraria e agenda do gabinete, num só lugar e no ritmo do ano cristão.</p>
<form class="frm" data-form="onb" data-keep><label class="f"><span>Nome da igreja</span><input name="nome" placeholder="Ex.: Igreja Metodista em …" autocomplete="off"></label><div class="fr"><label class="f"><span>Cidade ou região</span><input name="local" placeholder="Ex.: São Paulo · 3ª Região"></label><label class="f"><span>Pastor(a) titular</span><input name="pastor"></label></div>
<div class="acts" style="margin-top:8px"><button class="btn pri" name="modo" value="ex">Explorar com dados de exemplo</button><button class="btn" name="modo" value="zero">Começar do zero</button></div>
<p class="hint">Os exemplos são fictícios, ficam marcados e saem com um toque em Ajustes.</p></form></div>`;
}
const vCarregando = () => '<div class="pg"><p class="muted">Carregando os dados da igreja…</p></div>';
const vSemDados = () => S.conta ? `<div class="onb"><h1>${S.motivo === 'erro' ? 'Não foi possível abrir os dados agora' : 'Sua conta ainda não tem acesso'}</h1><p class="lead">${S.motivo === 'erro' ? 'Verifique a conexão e recarregue a página.' : `Você entrou como <b>${esc(S.conta.email)}</b>, mas este e-mail não foi convidado. Peça ao pastor ou a quem administra o Aprisco para convidar este e-mail.`}</p><div class="acts"><button class="btn" data-act="sair">Sair e entrar com outro e-mail</button></div></div>` : `<div class="onb"><h1>Não foi possível abrir os dados</h1><p class="lead">Entre na sua conta do Claude para usar o Aprisco. Se você recebeu este link de alguém, peça acesso de colaborador ou editor.</p></div>`;
const semAcesso = () => `<div class="pg"><h1>Área restrita</h1><p class="sub">Esta parte é só para o dono e os editores do app.</p></div>`;

/* ===================== formulários ===================== */
function novaPessoa(o = {}) {
  return { nome: '', sexo: '', nasc: '', natural: '', tel: '', email: '', end: '', bairro: '', familia: '', parentesco: '', sit: 'visitante', rol: { num: '', data: '', modo: '' }, bat: '', saida: { data: '', motivo: '' }, grupo: '', cargos: [], dons: '', trilha: {}, form: { ativo: false, mentor: '', alvo: '', inicio: '' }, acomp: {}, lgpd: '', obs: '', nomeAnt: '', criado: hoje(), ...o };
}
function proxRol() { let mx = 0; for (const p of S.pessoas.values()) { const n = parseInt(p.rol?.num, 10); if (n > mx) mx = n; } return mx + 1; }
function optsP(sel, filtro = p => p.sit !== 'desligado', vaz = '— ninguém —') { const L = [...S.pessoas.values()].filter(p => filtro(p) || p.id === sel).sort(byNome); return (vaz != null ? `<option value="">${esc(vaz)}</option>` : '') + L.map(p => opt(p.id, p.nome, sel)).join(''); }
const rodape = (txt, extra = '') => `<footer><div class="acts"><button class="btn pri">${esc(txt)}</button><button type="button" class="btn ghost" data-act="back">Cancelar</button></div>${extra}</footer>`;

function fPessoa(id, over = {}) {
  const base = id ? S.pessoas.get(id) || {} : { sit: 'visitante' }, p = { ...base, ...over };
  const fams = [...new Set([...S.pessoas.values()].map(x => x.familia).filter(Boolean))].sort();
  const G = [...S.grupos.values()].sort(byNome);
  return `<form class="frm" data-form="pessoa" data-id="${esc(id || '')}">
<label class="f"><span>Nome completo</span><input name="nome" required value="${esc(p.nome)}" autocomplete="off"${id ? '' : ' autofocus'}></label>
<div class="fr"><label class="f"><span>Sexo</span><select name="sexo">${opt('', '—', p.sexo)}${opt('F', 'Feminino', p.sexo)}${opt('M', 'Masculino', p.sexo)}</select></label><label class="f"><span>Nascimento</span><input type="date" name="nasc" value="${esc(p.nasc)}"></label><label class="f"><span>Naturalidade</span><input name="natural" value="${esc(p.natural)}" placeholder="Cidade e estado"></label></div>
<div class="fr"><label class="f"><span>Telefone ou WhatsApp</span><input name="tel" inputmode="tel" value="${esc(p.tel)}" placeholder="(11) 90000-0000"></label><label class="f"><span>E-mail</span><input name="email" type="email" value="${esc(p.email)}"></label></div>
<div class="fr"><label class="f"><span>Endereço</span><input name="end" value="${esc(p.end)}"></label><label class="f"><span>Bairro</span><input name="bairro" value="${esc(p.bairro)}"></label></div>
<div class="fr"><label class="f"><span>Família</span><input name="familia" list="dl-fam" value="${esc(p.familia)}" placeholder="Ex.: Família Souza"><datalist id="dl-fam">${fams.map(f => `<option value="${esc(f)}"></option>`).join('')}</datalist></label><label class="f"><span>Na família, é</span><select name="parentesco">${opt('', '—', p.parentesco)}${PARENT.map(x => opt(x, x, p.parentesco)).join('')}</select></label></div>
<p class="fs">Vínculo com a igreja</p>
<label class="f"><span>Situação</span><select name="sit">${Object.entries(SIT).map(([k, t]) => opt(k, t, p.sit)).join('')}</select></label>
<div class="fr" data-when="sit:membro,desligado"><label class="f"><span>Nº no rol</span><input name="rolNum" inputmode="numeric" value="${esc(p.rol?.num)}" placeholder="${proxRol()} (automático)"></label><label class="f"><span>Recebido(a) em</span><input type="date" name="rolData" value="${esc(p.rol?.data)}"></label><label class="f"><span>Modo de recepção</span><select name="rolModo">${opt('', '—', p.rol?.modo)}${MODOS.map(x => opt(x, x, p.rol?.modo)).join('')}</select></label></div>
<div class="fr" data-when="sit:desligado"><label class="f"><span>Desligado(a) em</span><input type="date" name="saiData" value="${esc(p.saida?.data)}"></label><label class="f"><span>Motivo (Cânones, art. 12)</span><select name="saiMotivo">${opt('', '—', p.saida?.motivo)}${MOTIVOS.map(x => opt(x, x, p.saida?.motivo)).join('')}</select></label></div>
<div class="fr"><label class="f"><span>Batismo</span><input type="date" name="bat" value="${esc(p.bat)}"></label><label class="f"><span>Pequeno grupo</span><select name="grupo">${opt('', 'Nenhum', p.grupo)}${G.map(g => opt(g.id, g.nome, p.grupo)).join('')}</select></label></div>
<label class="f"><span>Cargos e funções</span><input name="cargos" value="${esc((p.cargos || []).join(', '))}" placeholder="Ex.: Tesoureira, Secretário do Concílio Local"><small class="hint">Separe por vírgulas. Quem tem cargo aparece entre os líderes.</small></label>
<div class="fr"><label class="f"><span>Dons e habilidades</span><input name="dons" value="${esc(p.dons)}" placeholder="Ex.: música, ensino, cozinha"></label><label class="f"><span>Nome anterior</span><input name="nomeAnt" value="${esc(p.nomeAnt)}" placeholder="Se houve alteração de nome"></label></div>
<p class="fs">Privacidade</p>
<label class="f"><span>Consentimento de dados (LGPD) registrado em</span><input type="date" name="lgpd" value="${esc(p.lgpd)}"></label>
<label class="f"><span>Observações gerais</span><textarea name="obs" rows="3">${esc(p.obs)}</textarea><small class="hint">Visíveis para a equipe. Assuntos de aconselhamento vão na anotação sigilosa.</small></label>
${rodape('Salvar')}</form>`;
}

function cultoSugerido() {
  const t = hoje(), wd = dow(t), cs = S.cfg.cultos, hj = cs.filter(c => +c.dia === wd).sort((a, b) => hm2m(a.hora) - hm2m(b.hora));
  if (hj.length) { const ag = hm2m(agoraHM()), ja = hj.filter(c => hm2m(c.hora) <= ag + 30); return ja.length ? ja[ja.length - 1] : hj[0]; }
  return cs[0];
}
function dataSugerida(tipo, grupo) {
  let dia = null;
  if (String(tipo).startsWith('c:')) { const c = S.cfg.cultos.find(x => 'c:' + x.id === tipo); if (c) dia = +c.dia; }
  else if (tipo === 'pg' && grupo) { const g = S.grupos.get(grupo); if (g && g.dia !== '' && g.dia != null) dia = +g.dia; }
  let d = hoje(); if (dia == null || isNaN(dia)) return d;
  while (dow(d) !== dia) d = addD(d, -1);
  return d;
}
function chkLista(grupo, sel) {
  const P = [...S.pessoas.values()].filter(p => p.sit !== 'desligado' || sel.has(p.id)).sort(byNome);
  const item = p => `<label class="ck" data-n="${esc(norm(p.nome))}"><input type="checkbox" name="p[]" value="${esc(p.id)}"${sel.has(p.id) ? ' checked' : ''}><span>${esc(p.nome)}</span><small>${esc(SITC[p.sit] || '')}${!grupo && p.grupo && S.grupos.has(p.grupo) ? ' · ' + esc(gnome(p.grupo)) : ''}</small></label>`;
  if (grupo) { const a = P.filter(p => p.grupo === grupo), b = P.filter(p => p.grupo !== grupo); return a.map(item).join('') + (b.length ? '<p class="ckd">Outras pessoas</p>' + b.map(item).join('') : ''); }
  return P.map(item).join('');
}
function fPres(id, mes, pre = {}) {
  const e = id && mes ? S.pres[mes]?.[id] : null, c = S.cfg;
  const G = [...S.grupos.values()].filter(g => g.ativo !== false || (e && g.id === e.grupo)).sort(byNome);
  const tipo = e ? (e.tipo === 'culto' ? 'c:' + e.culto : e.tipo === 'pg' ? 'pg' : 'ev') : (pre.tipo === 'pg' ? 'pg' : 'c:' + (cultoSugerido()?.id || ''));
  const grupo = e ? e.grupo : (pre.grupo || (G[0]?.id || ''));
  const data = e ? e.data : dataSugerida(tipo, grupo);
  const sel = new Set(e ? marks(e) : []);
  return `<form class="frm" data-form="pres" data-id="${esc(id || '')}" data-mes="${esc(mes || '')}">
<div class="fr"><label class="f"><span>Reunião</span><select name="tipo" data-live="pres-tipo">${c.cultos.map(x => opt('c:' + x.id, `${x.nome} (${DIAC[+x.dia] || ''} ${x.hora || ''})`, tipo)).join('')}${opt('pg', 'Reunião de pequeno grupo', tipo)}${opt('ev', 'Outro evento', tipo)}</select></label><label class="f"><span>Data</span><input type="date" name="data" value="${esc(data)}" required data-live="pres-data"></label></div>
<label class="f" data-when="tipo:pg"><span>Pequeno grupo</span><select name="grupo" data-live="pres-grupo">${G.length ? G.map(g => opt(g.id, g.nome, grupo)).join('') : '<option value="">Nenhum PG cadastrado</option>'}</select></label>
<label class="f" data-when="tipo:ev"><span>Nome do evento</span><input name="nome" value="${esc(e?.nome)}" placeholder="Ex.: Cantata de Natal"></label>
<p class="hint dup" hidden></p>
<div class="fr"><label class="f"><span>Visitantes não cadastrados</span><input type="number" min="0" inputmode="numeric" name="vis" value="${e && +e.vis ? +e.vis : ''}" placeholder="0"></label><label class="f"><span>Total contado (opcional)</span><input type="number" min="0" inputmode="numeric" name="cont" value="${e && +e.cont ? +e.cont : ''}" placeholder="Se houve contagem geral"></label></div>
<label class="f" data-when="tipo:pg"><span>Tema ou estudo</span><input name="tema" value="${esc(e?.tema)}"></label>
<fieldset class="chk"><legend>Quem estava presente <span class="np">· ${sel.size} marcados</span></legend>
<div class="chkt"><input type="search" placeholder="Filtrar nomes" data-live="chk-filtro" aria-label="Filtrar nomes"><button type="button" class="btn sm" data-act="chk-todos">Marcar os visíveis</button><button type="button" class="btn sm ghost" data-act="chk-limpar">Limpar</button></div>
<div class="chkl">${chkLista(tipo === 'pg' ? grupo : '', sel) || '<p class="muted" style="padding:12px 0">Cadastre pessoas para marcar presença pelo nome.</p>'}</div>
<div class="nva"><input class="nv-nome" placeholder="Visitante novo: nome" aria-label="Nome do visitante novo"><input class="nv-tel" inputmode="tel" placeholder="WhatsApp (opcional)" aria-label="WhatsApp do visitante novo"><button type="button" class="btn sm" data-act="nv-add">Cadastrar e marcar</button></div></fieldset>
<label class="f"><span>Observações</span><textarea name="obs" rows="2">${esc(e?.obs)}</textarea></label>
${rodape('Salvar presença', id ? `<button type="button" class="btn ghost dan" data-act="pres-del" data-id="${esc(id)}" data-mes="${esc(mes)}">Excluir registro</button>` : '')}</form>`;
}
function rebuildChk(f) {
  const sel = new Set($$('input[name="p[]"]:checked', f).map(i => i.value)), tipo = f.elements.tipo.value;
  $('.chkl', f).innerHTML = chkLista(tipo === 'pg' ? f.elements.grupo.value : '', sel);
  const q = $('[data-live="chk-filtro"]', f); if (q && q.value) LIVE['chk-filtro'](q);
  contarChk(f);
}
function contarChk(f) { if (!f) return; const s = $('.np', f); if (s) s.textContent = `· ${$$('input[name="p[]"]:checked', f).length} marcados`; }
function dupPres(f) {
  const box = $('.dup', f); if (!box) return;
  const tipo = f.elements.tipo.value, data = f.elements.data.value, gr = f.elements.grupo ? f.elements.grupo.value : '';
  let ev = null;
  for (const [mes, it] of Object.entries(S.pres)) for (const e of Object.values(it)) if (e.id !== f.dataset.id && e.data === data && ((tipo === 'pg' && e.tipo === 'pg' && e.grupo === gr) || (tipo.startsWith('c:') && e.tipo === 'culto' && 'c:' + e.culto === tipo))) ev = { ...e, mes };
  if (ev) { box.hidden = false; box.innerHTML = `Já existe um registro desta reunião nesta data. <button type="button" class="btn sm" data-act="pres-edit" data-id="${esc(ev.id)}" data-mes="${esc(ev.mes)}" data-rep="1">Abrir o registro existente</button>`; }
  else box.hidden = true;
}

function fGrupo(id) {
  const g = id ? S.grupos.get(id) || {} : { dia: 3, hora: '20:00', meta: S.cfg.metaPG, ativo: true }, aux = g.aux || [];
  return `<form class="frm" data-form="grupo" data-id="${esc(id || '')}">
<label class="f"><span>Nome do grupo</span><input name="nome" required value="${esc(g.nome)}" placeholder="Ex.: PG Betel"${id ? '' : ' autofocus'}></label>
<div class="fr"><label class="f"><span>Dia do encontro</span><select name="dia">${DIA.map((d, i) => opt(i, cap(d), g.dia)).join('')}</select></label><label class="f"><span>Horário</span><input type="time" name="hora" value="${esc(g.hora)}"></label></div>
<div class="fr"><label class="f"><span>Líder</span><select name="lider">${optsP(g.lider)}</select></label><label class="f"><span>Auxiliar em formação</span><select name="aux1">${optsP(aux[0])}</select></label><label class="f"><span>Segundo auxiliar</span><select name="aux2">${optsP(aux[1])}</select></label></div>
<div class="fr"><label class="f"><span>Anfitrião ou casa</span><input name="anfitriao" value="${esc(g.anfitriao)}" placeholder="Ex.: casa da família Souza"></label><label class="f"><span>Bairro</span><input name="bairro" value="${esc(g.bairro)}"></label></div>
<label class="f"><span>Endereço</span><input name="end" value="${esc(g.end)}"></label>
<div class="fr"><label class="f"><span>Meta para multiplicar (participantes)</span><input type="number" name="meta" min="4" max="40" value="${esc(g.meta || S.cfg.metaPG)}"></label><label class="cb" style="align-self:end"><input type="checkbox" name="ativo"${g.ativo !== false ? ' checked' : ''}> Grupo ativo</label></div>
<p class="hint">O líder e os auxiliares que ainda não têm PG entram neste grupo automaticamente.</p>
${rodape('Salvar grupo')}</form>`;
}
function fMin(id) {
  const m = id ? S.mins.get(id) || {} : { eixo: S.cfg.eixos[0] || '' };
  return `<form class="frm" data-form="min" data-id="${esc(id || '')}"><label class="f"><span>Nome do ministério</span><input name="nome" required value="${esc(m.nome)}"${id ? '' : ' autofocus'}></label>
<div class="fr"><label class="f"><span>Eixo</span><select name="eixo">${opt('', '—', m.eixo)}${S.cfg.eixos.map(e => opt(e, e, m.eixo)).join('')}</select></label><label class="f"><span>Coordenação</span><select name="coord">${optsP(m.coord)}</select></label></div>
<label class="f"><span>Descrição</span><textarea name="desc" rows="3">${esc(m.desc)}</textarea></label>${rodape('Salvar ministério')}</form>`;
}
function fForm(pid) {
  const p = pid ? S.pessoas.get(pid) : null, f = p?.form || {};
  return `<form class="frm" data-form="formacao" data-id="${esc(pid || '')}">${p ? `<p><b>${esc(p.nome)}</b></p>` : `<label class="f"><span>Pessoa</span><select name="pessoa" required>${optsP('', x => x.sit !== 'desligado' && x.sit !== 'visitante' && !x.form?.ativo, 'Escolha…')}</select></label>`}
<div class="fr"><label class="f"><span>Preparando-se para</span><select name="alvo">${opt('', '—', f.alvo)}${ALVOS.map(a => opt(a, a, f.alvo)).join('')}</select></label><label class="f"><span>Mentor(a)</span><select name="mentor">${optsP(f.mentor, x => x.sit !== 'desligado' && x.id !== pid)}</select></label></div>
<label class="f"><span>Início da formação</span><input type="date" name="inicio" value="${esc(f.ativo && f.inicio ? f.inicio : hoje())}"></label>
${p ? '<label class="cb"><input type="checkbox" name="ativo" checked> Em formação (desmarque para encerrar)</label>' : ''}
${rodape('Salvar')}</form>`;
}
function fFin(id, mes, tp = 'e') {
  const e = id && mes ? S.fin[mes]?.[id] : null, c = S.cfg, t = e ? e.tipo : tp;
  return `<form class="frm" data-form="fin" data-id="${esc(id || '')}" data-mes="${esc(mes || '')}">
<div class="seg" role="radiogroup" aria-label="Tipo de lançamento" style="gap:4px 18px"><label class="cb"><input type="radio" name="tipo" value="e"${t === 'e' ? ' checked' : ''}> Entrada</label><label class="cb"><input type="radio" name="tipo" value="s"${t === 's' ? ' checked' : ''}> Saída</label><label class="cb"><input type="radio" name="tipo" value="t"${t === 't' ? ' checked' : ''}> Transferência entre contas</label></div>
<div class="fr"><label class="f"><span>Valor (R$)</span><input name="valor" inputmode="decimal" required value="${e ? esc(String(e.valor).replace('.', ',')) : ''}" placeholder="0,00"${id ? '' : ' autofocus'}></label><label class="f"><span>Data</span><input type="date" name="data" required value="${esc(e ? e.data : hoje())}"></label></div>
<label class="f" data-when="tipo:e"><span>Categoria</span><select name="catE">${c.catRec.map(x => opt(x, x, e?.cat)).join('')}</select></label>
<label class="f" data-when="tipo:s"><span>Categoria</span><select name="catS">${c.catDesp.map(x => opt(x, x, e?.cat)).join('')}</select></label>
<div class="fr"><label class="f"><span>Conta</span><select name="conta">${c.contas.map(k => opt(k.id, k.nome, e?.conta)).join('')}</select></label><label class="f" data-when="tipo:t"><span>Transferir para</span><select name="para">${c.contas.map(k => opt(k.id, k.nome, e?.para || (c.contas.find(x => x.id !== (e?.conta || c.contas[0]?.id))?.id))).join('')}</select></label><label class="f" data-when="tipo:e,s"><span>Forma</span><select name="forma">${FORMAS.map(x => opt(x, x, e?.forma || 'PIX')).join('')}</select></label></div>
<label class="f" data-when="tipo:e"><span>Contribuinte (opcional)</span><select name="pessoa">${optsP(e?.pessoa, x => x.sit !== 'visitante' && x.sit !== 'desligado', 'Não identificar')}</select><small class="hint">Para dízimos e ofertas identificadas. Só quem acessa o financeiro vê.</small></label>
<label class="f"><span>Descrição</span><input name="desc" value="${esc(e?.desc)}" placeholder="Ex.: conta de luz de novembro"></label>
<label class="f"><span>Nº do comprovante</span><input name="doc" value="${esc(e?.doc)}"></label>
${rodape('Salvar lançamento', id ? `<button type="button" class="btn ghost dan" data-act="fin-del" data-id="${esc(id)}" data-mes="${esc(mes)}">Excluir</button>` : '')}</form>`;
}
function fAg(id, pre = {}) {
  const a = id ? appts().find(x => x.id === id) : null, c = S.cfg;
  const tipo = a ? (a.tipo === 'reservado' ? 'aconselhamento' : a.tipo) : (TIPOS[pre.tipo] ? pre.tipo : (pre.pessoa ? 'visita' : 'aconselhamento'));
  const pes = a ? a.pessoa : (pre.pessoa || ''), p = pes && S.pessoas.get(pes);
  const local = a ? a.local : (['aconselhamento', 'discipulado'].includes(tipo) ? 'Gabinete pastoral' : (p ? [p.end, p.bairro].filter(Boolean).join(', ') : ''));
  const res = a ? !!a.res : (S.role.owner && !!S.uid && tipo === 'aconselhamento');
  return `<form class="frm" data-form="ag" data-id="${esc(id || '')}" data-mes="${esc(a ? a.mes : '')}">
<div class="fr"><label class="f"><span>Tipo</span><select name="tipo" data-live="ag-tipo">${Object.entries(TIPOS).map(([k, t]) => opt(k, t, tipo)).join('')}</select></label><label class="f"><span>Com quem</span><select name="pessoa" data-live="ag-pessoa">${optsP(pes, x => x.sit !== 'desligado', 'Pessoa não cadastrada')}</select></label></div>
<label class="f" data-when="pessoa:"><span>Nome (se não for cadastrado)</span><input name="nome" value="${esc(a ? a.nome : (pre.nome || ''))}"></label>
<div class="fr"><label class="f"><span>Data</span><input type="date" name="data" required value="${esc(a ? a.data : (pre.d || ''))}" data-live="ag-chk"></label><label class="f"><span>Horário</span><input type="time" name="hora" required step="900" value="${esc(a ? a.hora : (pre.h || ''))}" data-live="ag-chk"></label><label class="f"><span>Duração</span><select name="dur" data-live="ag-chk">${[30, 45, 60, 90, 120].map(v => opt(v, v + ' min', a ? (+a.dur || 60) : c.dur)).join('')}</select></label></div>
<p class="alert conf" hidden></p>
<div><p class="hint" style="margin-bottom:6px">Horários livres no gabinete</p><div class="slots"></div></div>
<label class="f"><span>Local</span><input name="local" value="${esc(local)}"></label>
<label class="f"><span>Retorno previsto (opcional)</span><input type="date" name="retorno" value="${esc(a ? a.retorno : '')}"></label>
${S.role.owner && S.uid ? `<label class="cb"><input type="checkbox" name="res"${res ? ' checked' : ''}> Reservado: a equipe vê só “horário ocupado”</label>` : ''}
${rodape('Salvar')}</form>`;
}
function agChk(f) {
  if (!f) return;
  const A = appts(), d = f.elements.data.value, h = f.elements.hora.value, dur = +f.elements.dur.value || 60;
  const box = $('.conf', f), cf = d && h ? conflito(A, d, hm2m(h), dur, f.dataset.id) : null;
  if (cf) { box.hidden = false; box.textContent = `Coincide com ${apptTitulo(cf)} às ${cf.hora}. Dá para salvar mesmo assim.`; } else box.hidden = true;
  const sl = slotsLivres(A, dur, 8, f.dataset.id);
  $('.slots', f).innerHTML = sl.length ? sl.map(s => `<button type="button" data-act="slot" data-d="${s.d}" data-h="${s.h}">${esc(cap(DIAC[dow(s.d)]))} ${fDM(s.d)} · ${s.h}</button>`).join('') : '<span class="hint">Nenhum horário de gabinete livre nas próximas semanas. Ajuste os horários em Ajustes.</span>';
}
function fNota(kind, id) {
  const txt = kind === 'p' ? (S.priv['pp-' + id]?.texto || '') : (appts().find(x => x.id === id)?.nota || '');
  return `<form class="frm" data-form="nota" data-k="${kind}" data-id="${esc(id)}"><p class="muted">Fica no seu espaço privado do Aprisco. Só você lê, em qualquer aparelho em que entrar com sua conta.</p><label class="f"><span>Anotação</span><textarea name="texto" rows="10" autofocus>${esc(txt)}</textarea></label>${rodape('Guardar anotação')}</form>`;
}

/* ===================== folhas ===================== */
const shPessoa = id => ({ live: true, title: () => S.pessoas.get(id)?.nome || 'Pessoa', render: () => rPessoa(id) });
const shGrupo = id => ({ live: true, title: () => gnome(id) || 'Pequeno grupo', render: () => rGrupo(id) });
const shMin = id => ({ live: true, title: () => S.mins.get(id)?.nome || 'Ministério', render: () => rMin(id) });
const shAg = id => ({ live: true, title: () => { const a = appts().find(x => x.id === id); return a ? apptTitulo(a) : 'Compromisso'; }, render: () => rAg(id) });
const shPresForm = (id, mes, pre = {}) => ({ title: () => id ? 'Editar presença' : 'Registrar presença', render: () => fPres(id, mes, pre), mount: b => { const f = b.querySelector('form'); if (f) { dupPres(f); contarChk(f); } } });
const shAgForm = (id, pre = {}) => ({ title: () => id ? 'Editar compromisso' : 'Agendar', render: () => fAg(id, pre), mount: b => agChk(b.querySelector('form')) });
const voltaOu = sh => { if (SH.length > 1) backSheet(); else openSheet(sh, true); schedule(); };

async function setPessoa(pid, patch, msg) { const p = S.pessoas.get(pid); if (!p) return false; const np = { ...strip(p), ...patch }; if (!await run(W.set('pessoas/' + pid, np), msg)) return false; S.pessoas.set(pid, { ...np, id: pid }); schedule(); return true; }
async function setMin(id, fn, msg) { const m = S.mins.get(id); if (!m) return; const nm = strip(m); nm.membros = { ...(nm.membros || {}) }; nm.escala = { ...(nm.escala || {}) }; fn(nm); if (!await run(W.set('ministerios/' + id, nm), msg)) return; S.mins.set(id, { ...nm, id }); schedule(); }
async function alternaPasso(pid, campo, k) { const p = S.pessoas.get(pid); if (!p) return; const o = { ...(p[campo] || {}) }; if (o[k]) delete o[k]; else o[k] = hoje(); await setPessoa(pid, { [campo]: o }); }
const linhas = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);

const FORM = {
  async onb(o, f, modo) {
    const cfg = { ...DEF(), nome: o.nome || '', local: o.local || '', pastor: o.pastor || '' };
    if (!await run(W.set('config/igreja', cfg))) return;
    S.cfg = normCfg(cfg); S.got.cfg = S.fresh.cfg = true; render(true);
    if (modo === 'ex') await carregarExemplo(false); else toast('Tudo pronto. Comece cadastrando as pessoas.');
  },
  async pessoa(o, f) {
    if (!o.nome) { toast('Informe o nome.', 'err'); return; }
    const id = f.dataset.id || nid(), old = S.pessoas.get(id);
    const p = novaPessoa({ ...(old ? strip(old) : {}), nome: o.nome, sexo: o.sexo, nasc: o.nasc, natural: o.natural, tel: o.tel, email: o.email, end: o.end, bairro: o.bairro, familia: o.familia, parentesco: o.parentesco, sit: o.sit, rol: { num: o.rolNum, data: o.rolData, modo: o.rolModo }, bat: o.bat, grupo: o.grupo, saida: { data: o.saiData, motivo: o.saiMotivo }, cargos: (o.cargos || '').split(',').map(s => s.trim()).filter(Boolean), dons: o.dons, nomeAnt: o.nomeAnt, lgpd: o.lgpd, obs: o.obs, criado: old?.criado || hoje() });
    if (p.sit === 'membro' && !p.rol.num) p.rol.num = String(proxRol());
    if (p.sit !== 'membro' && p.sit !== 'desligado') p.rol = { num: '', data: '', modo: '' };
    if (p.sit !== 'desligado') p.saida = { data: '', motivo: '' }; else if (!p.saida.data) p.saida.data = hoje();
    if (!await run(W.set('pessoas/' + id, strip(p)), 'Cadastro salvo.')) return;
    S.pessoas.set(id, { ...p, id });
    voltaOu(shPessoa(id));
  },
  async pres(o, f) {
    if (!o.data) { toast('Informe a data.', 'err'); return; }
    const tipo = o.tipo === 'pg' ? 'pg' : o.tipo === 'ev' ? 'ev' : 'culto';
    if (tipo === 'pg' && !o.grupo) { toast('Escolha o pequeno grupo.', 'err'); return; }
    const id = f.dataset.id || nid(), oldMes = f.dataset.mes, old = oldMes ? S.pres[oldMes]?.[id] : null;
    const pres = {}; for (const pid of o.p || []) pres[pid] = 1;
    if (old) for (const k of Object.keys(old.pres || {})) if (!pres[k]) pres[k] = 0;
    const e = { data: o.data, tipo, culto: tipo === 'culto' ? o.tipo.slice(2) : '', grupo: tipo === 'pg' ? o.grupo : '', nome: tipo === 'ev' ? (o.nome || 'Evento') : '', pres, vis: Math.max(0, parseInt(o.vis, 10) || 0), cont: Math.max(0, parseInt(o.cont, 10) || 0), tema: tipo === 'pg' ? (o.tema || '') : '', obs: o.obs || '', ex: old?.ex || 0, _del: 0 };
    const mes = e.data.slice(0, 7), ops = [W.put('pres', mes, { [id]: e })];
    if (oldMes && oldMes !== mes) ops.push(W.put('pres', oldMes, { [id]: { _del: 1 } }));
    if (!await run(Promise.all(ops), `Presença salva: ${marks(e).length} marcados.`)) return;
    localPut('pres', mes, id, e); if (oldMes && oldMes !== mes) localPut('pres', oldMes, id, { _del: 1 });
    backSheet(); schedule();
  },
  async grupo(o, f) {
    if (!o.nome) { toast('Informe o nome do grupo.', 'err'); return; }
    const id = f.dataset.id || nid(), old = S.grupos.get(id);
    const g = { ...(old ? strip(old) : {}), nome: o.nome, dia: +o.dia, hora: o.hora, lider: o.lider, aux: [o.aux1, o.aux2].filter((v, i, a) => v && a.indexOf(v) === i && v !== o.lider), anfitriao: o.anfitriao, bairro: o.bairro, end: o.end, meta: +o.meta || S.cfg.metaPG, ativo: !!o.ativo };
    if (!await run(W.set('grupos/' + id, g), 'Grupo salvo.')) return;
    S.grupos.set(id, { ...g, id });
    for (const pid of [g.lider, ...g.aux]) { const p = S.pessoas.get(pid); if (p && !(p.grupo && S.grupos.has(p.grupo))) await setPessoa(pid, { grupo: id }); }
    voltaOu(shGrupo(id));
  },
  async min(o, f) {
    if (!o.nome) { toast('Informe o nome do ministério.', 'err'); return; }
    const id = f.dataset.id || nid(), old = S.mins.get(id);
    const m = { membros: {}, escala: {}, ...(old ? strip(old) : {}), nome: o.nome, eixo: o.eixo, coord: o.coord, desc: o.desc };
    if (m.coord && !tem(m.membros, m.coord)) m.membros[m.coord] = 'Coordenação';
    if (!await run(W.set('ministerios/' + id, m), 'Ministério salvo.')) return;
    S.mins.set(id, { ...m, id });
    voltaOu(shMin(id));
  },
  async formacao(o, f) {
    const pid = f.dataset.id || o.pessoa, p = S.pessoas.get(pid);
    if (!p) { toast('Escolha a pessoa.', 'err'); return; }
    const ativo = f.dataset.id ? !!o.ativo : true;
    if (await setPessoa(pid, { form: { ativo, mentor: o.mentor || '', alvo: o.alvo || '', inicio: o.inicio || hoje() } }, ativo ? 'Formação registrada.' : 'Formação encerrada.')) backSheet();
  },
  async fin(o, f) {
    const valor = pMoney(o.valor);
    if (!(valor > 0)) { toast('Informe um valor maior que zero.', 'err'); return; }
    if (!o.data) { toast('Informe a data.', 'err'); return; }
    const id = f.dataset.id || nid(), oldMes = f.dataset.mes, old = oldMes ? S.fin[oldMes]?.[id] : null, tp = ['e', 's', 't'].includes(o.tipo) ? o.tipo : 'e';
    if (tp === 't' && o.para === o.conta) { toast('Escolha contas diferentes para a transferência.', 'err'); return; }
    const e = { data: o.data, tipo: tp, valor, cat: tp === 's' ? o.catS : tp === 'e' ? o.catE : 'Transferência entre contas', conta: o.conta, para: tp === 't' ? o.para : '', forma: tp === 't' ? 'Transferência' : o.forma, pessoa: tp === 'e' ? (o.pessoa || '') : '', desc: o.desc || '', doc: o.doc || '', ex: old?.ex || 0, _del: 0 };
    const mes = e.data.slice(0, 7), ops = [W.put('fin', mes, { [id]: e })];
    if (oldMes && oldMes !== mes) ops.push(W.put('fin', oldMes, { [id]: { _del: 1 } }));
    if (!await run(Promise.all(ops), 'Lançamento salvo.')) return;
    localPut('fin', mes, id, e); if (oldMes && oldMes !== mes) localPut('fin', oldMes, id, { _del: 1 });
    if (mes !== S.ui.finMes) { S.ui.finMes = mes; }
    backSheet(); schedule();
  },
  async ag(o, f) {
    if (!o.data || !o.hora) { toast('Informe a data e o horário.', 'err'); return; }
    const id = f.dataset.id || nid(), oldMes = f.dataset.mes || '', old = oldMes ? appts().find(x => x.id === id) : null;
    const res = !!(o.res && S.role.owner && S.uid);
    const base = { data: o.data, hora: o.hora, dur: +o.dur || 60, status: old?.status || 'agendado', ex: old?.ex || 0, _del: 0 };
    const det = { tipo: o.tipo, pessoa: o.pessoa || '', nome: o.pessoa ? '' : (o.nome || ''), local: o.local || '', retorno: o.retorno || '' };
    const shared = res ? { ...base, res: true, tipo: 'reservado', pessoa: '', nome: '', local: '', retorno: '' } : { ...base, res: false, ...det };
    const mes = o.data.slice(0, 7), muda = oldMes && oldMes !== mes, ops = [W.put('agenda', mes, { [id]: shared })];
    const pvOld = oldMes && S.uid ? privAg(id, oldMes) : null;
    if (muda) { ops.push(W.put('agenda', oldMes, { [id]: { _del: 1 } })); if (pvOld) ops.push(W.put(PRIV(), 'ag-' + oldMes, { [id]: { _del: 1 } })); }
    let pv = null;
    if (S.uid && (res || pvOld)) { pv = { det: res ? det : null, _del: 0 }; if (muda && pvOld) pv.nota = pvOld.nota || ''; if (base.ex) pv.ex = 1; ops.push(W.put(PRIV(), 'ag-' + mes, { [id]: pv })); }
    if (!await run(Promise.all(ops), 'Compromisso salvo.')) return;
    localPut('agenda', mes, id, shared); if (muda) localPut('agenda', oldMes, id, { _del: 1 });
    if (pv) { const k = 'ag-' + mes, doc = S.priv[k] || { mes: k, it: {} }; S.priv = { ...S.priv, [k]: { ...doc, it: { ...(doc.it || {}), [id]: { ...((doc.it || {})[id] || {}), ...pv } } } }; }
    voltaOu(shAg(id));
  },
  async nota(o, f) {
    const id = f.dataset.id, texto = o.texto || '';
    if (!S.uid) { toast('Para guardar anotações sigilosas é preciso estar conectado à sua conta.', 'err'); return; }
    if (f.dataset.k === 'p') {
      if (!await run(W.set(PRIV() + '/pp-' + id, { texto, upd: hoje() }), 'Anotação guardada.')) return;
      S.priv = { ...S.priv, ['pp-' + id]: { texto, upd: hoje() } };
    } else {
      const a = appts().find(x => x.id === id); if (!a) return;
      if (!await run(W.put(PRIV(), 'ag-' + a.mes, { [id]: { nota: texto, _del: 0 } }), 'Anotação guardada.')) return;
      const k = 'ag-' + a.mes, doc = S.priv[k] || { mes: k, it: {} };
      S.priv = { ...S.priv, [k]: { ...doc, it: { ...(doc.it || {}), [id]: { ...((doc.it || {})[id] || {}), nota: texto } } } };
    }
    backSheet(); schedule();
  },
  async ajustes(o, f) {
    const c = S.cfg;
    const cultos = $$('[data-rep="culto"]', f).map(r => ({ id: r.dataset.id || nid().slice(0, 6), nome: $('.r-nome', r).value.trim(), dia: +$('.r-dia', r).value, hora: $('.r-hora', r).value })).filter(x => x.nome);
    const gabinete = $$('[data-rep="gab"]', f).map(r => ({ dia: +$('.r-dia', r).value, ini: $('.r-ini', r).value, fim: $('.r-fim', r).value })).filter(x => x.ini && x.fim && x.fim > x.ini);
    const contas = $$('[data-rep="conta"]', f).map(r => ({ id: r.dataset.id || nid().slice(0, 6), nome: $('.r-nome', r).value.trim(), ini: pMoney($('.r-ini', r).value) })).filter(x => x.nome);
    if (!contas.length) { toast('Mantenha pelo menos uma conta no financeiro.', 'err'); return; }
    const nc = { ...strip(c), nome: o.nome, local: o.local, pastor: o.pastor, cultos, gabinete, dur: +o.dur || 60, metaPG: +o.metaPG || 12, abertura: o.abertura || mesAtual(), contas, catRec: linhas(o.catRec), catDesp: linhas(o.catDesp), trilha: linhas(o.trilha), acomp: linhas(o.acomp), eixos: linhas(o.eixos) };
    if (!nc.catRec.length || !nc.catDesp.length) { toast('Mantenha ao menos uma categoria de entrada e uma de saída.', 'err'); return; }
    if (!await run(W.set('config/igreja', nc), 'Ajustes salvos.')) return;
    S.cfg = normCfg(nc); render(true);
  }
};

const LIVE = {
  async 'eq-papel'(el) {
    const m = S.eq?.membros.find(x => x.user_id === el.dataset.uid); if (!m || m.papel === el.value) return;
    const novo = el.value, eu = m.user_id === S.uid;
    if (eu && novo !== 'dono' && !await confirmar('Você vai deixar de ser dono e perder o acesso à gestão da equipe. Continuar?', 'Mudar meu papel')) { el.value = m.papel; return; }
    if (novo === 'dono' && !eu && !await confirmar(`Tornar ${m.email} dono também? Donos gerenciam a equipe e podem remover outros donos.`, 'Tornar dono')) { el.value = m.papel; return; }
    if (!await eqAcao(sb => mudarPapel(sb, m.user_id, novo), `Papel de ${m.email}: ${PAPEL_TXT[novo]}.`)) { el.value = m.papel; return; }
    if (eu && novo !== 'dono') location.reload();
  },
  'pres-tipo'(el) { const f = el.form; syncWhen(f); if (!f.dataset.id && !f.dataset.dt) f.elements.data.value = dataSugerida(el.value, f.elements.grupo ? f.elements.grupo.value : ''); rebuildChk(f); dupPres(f); },
  'pres-grupo'(el) { const f = el.form; if (!f.dataset.id && !f.dataset.dt) f.elements.data.value = dataSugerida('pg', el.value); rebuildChk(f); dupPres(f); },
  'pres-data'(el) { el.form.dataset.dt = '1'; dupPres(el.form); },
  'chk-filtro'(el) { const q = norm(el.value), f = el.form; for (const l of $$('.ck', f)) l.hidden = !!q && !l.dataset.n.includes(q); for (const d of $$('.ckd', f)) d.hidden = !!q; },
  'ag-chk'(el) { agChk(el.form); },
  'ag-tipo'(el) { const f = el.form, loc = f.elements.local; if (['aconselhamento', 'discipulado'].includes(el.value) && !loc.value) loc.value = 'Gabinete pastoral'; },
  'ag-pessoa'(el) { const f = el.form, p = S.pessoas.get(el.value), loc = f.elements.local; syncWhen(f); if (p && ['visita', 'acolhida'].includes(f.elements.tipo.value) && (!loc.value || loc.value === 'Gabinete pastoral')) loc.value = [p.end, p.bairro].filter(Boolean).join(', '); }
};

/* ===================== textos e arquivos ===================== */
const fdc = s => s ? fData(s) : '';
function movTexto() {
  const y = S.ui.rolAno, P = [...S.pessoas.values()], atual = y === hoje().slice(0, 4);
  const arrol = lim => P.filter(p => (p.sit === 'membro' || (p.sit === 'desligado' && p.saida?.data)) && (!p.rol?.data || p.rol.data <= lim) && !(p.sit === 'desligado' && p.saida.data <= lim)).length;
  const ent = {}, sai = {};
  for (const p of P) { if ((p.rol?.data || '').startsWith(y) && (p.sit === 'membro' || p.sit === 'desligado')) ent[p.rol.modo || 'Não informado'] = (ent[p.rol.modo || 'Não informado'] || 0) + 1; if (p.sit === 'desligado' && (p.saida?.data || '').startsWith(y)) sai[p.saida.motivo || 'Não informado'] = (sai[p.saida.motivo || 'Não informado'] || 0) + 1; }
  const l = o => Object.entries(o).map(([k, v]) => `   ${k}: ${v}`).join('\n');
  return `MOVIMENTO DO ROL DE MEMBROS — ${y}\n${S.cfg.nome || ''}\n\nArrolados em 31/12/${+y - 1}: ${arrol(`${+y - 1}-12-31`)}\nRecebidos em ${y}: ${sum(Object.values(ent))}\n${l(ent)}\nDesligados em ${y}: ${sum(Object.values(sai))}\n${l(sai)}\n${atual ? 'Arrolados hoje' : `Arrolados em 31/12/${y}`}: ${arrol(atual ? hoje() : `${y}-12-31`)}\n\nNão arrolados (art. 52, §4º): ${P.filter(p => p.sit === 'batizado').length} batizados e ${P.filter(p => p.sit === 'congregado').length} congregados.`;
}
function expRol() {
  const L = [...S.pessoas.values()].filter(p => p.sit === 'membro' || p.sit === 'desligado').sort((a, b) => ((parseInt(a.rol?.num, 10) || 1e9) - (parseInt(b.rol?.num, 10) || 1e9)) || byNome(a, b));
  salvarArquivo('livro-de-rol.csv', csv([['Nº', 'Nome', 'Sexo', 'Data de nascimento', 'Local de nascimento', 'Data de recepção', 'Modo de recepção', 'Alteração de nome', 'Data de desligamento', 'Motivo do desligamento', 'Observações'], ...L.map(p => [p.rol?.num, p.nome, p.sexo, fdc(p.nasc), p.natural, fdc(p.rol?.data), p.rol?.modo, p.nomeAnt, fdc(p.saida?.data), p.saida?.motivo, p.obs])]));
}
function expNao() {
  const L = [...S.pessoas.values()].filter(p => p.sit === 'batizado' || p.sit === 'congregado').sort(byNome);
  salvarArquivo('cadastro-nao-arrolados.csv', csv([['Nome', 'Situação', 'Sexo', 'Data de nascimento', 'Data do batismo', 'Família', 'Telefone'], ...L.map(p => [p.nome, SIT[p.sit], p.sexo, fdc(p.nasc), fdc(p.bat), p.familia, p.tel])]));
}
function expContatos() {
  const L = [...S.pessoas.values()].filter(p => p.sit !== 'desligado').sort(byNome);
  salvarArquivo('contatos.csv', csv([['Nome', 'Situação', 'Telefone', 'E-mail', 'Bairro', 'Pequeno grupo', 'Aniversário'], ...L.map(p => [p.nome, SITC[p.sit], p.tel, p.email, p.bairro, gnome(p.grupo), p.nasc ? p.nasc.slice(8, 10) + '/' + p.nasc.slice(5, 7) : ''])]));
}
function finCSV() {
  const ano = S.ui.finMes.slice(0, 4), L = finAll().filter(e => e.data.startsWith(ano));
  salvarArquivo(`financeiro-${ano}.csv`, csv([['Data', 'Tipo', 'Categoria', 'Descrição', 'Contribuinte', 'Conta', 'Forma', 'Comprovante', 'Valor'], ...L.map(e => [fData(e.data), e.tipo === 'e' ? 'Entrada' : e.tipo === 's' ? 'Saída' : 'Transferência', e.cat, e.desc, pnome(e.pessoa), contaNome(e.conta) + (e.tipo === 't' ? ' → ' + contaNome(e.para) : ''), e.forma, e.doc, (e.tipo === 's' ? '-' : '') + (+e.valor || 0).toFixed(2).replace('.', ',')])]));
}
function finTexto() {
  const m = S.ui.finMes, all = finAll(), lm = all.filter(e => e.mes === m), t = totais(lm), sd = saldoAte(all, m);
  const cat = tp => { const o = {}; for (const e of lm) if (e.tipo === tp) o[e.cat || 'Sem categoria'] = (o[e.cat || 'Sem categoria'] || 0) + (+e.valor || 0); return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `   ${k}: ${brl(v)}`).join('\n'); };
  return `RELATÓRIO FINANCEIRO — ${fMes(m).toUpperCase()}\n${S.cfg.nome || ''}\n\nEntradas: ${brl(t.e)}\n${cat('e')}\n\nSaídas: ${brl(t.s)}\n${cat('s')}\n\nResultado do mês: ${brl(t.e - t.s)}\nSaldo em contas ao fim do mês: ${brl(sd.total)}\n${Object.entries(sd.por).map(([k, v]) => `   ${contaNome(k)}: ${brl(v)}`).join('\n')}`;
}
function termoTexto() {
  const ig = S.cfg.nome || '[nome da igreja]';
  return `TERMO DE CONSENTIMENTO PARA TRATAMENTO DE DADOS PESSOAIS\n\nEu, ________________________________________, autorizo a ${ig} a registrar e tratar meus dados pessoais (nome, contatos, endereço, datas de nascimento e de batismo, participação em cultos, grupos e ministérios), inclusive o dado sensível de convicção religiosa, com a finalidade de manter o rol de membros e o cadastro da igreja, organizar a vida comunitária e prestar cuidado pastoral, conforme a Lei nº 13.709/2018 (LGPD).\n\nMeus dados não serão vendidos nem compartilhados fora dessas finalidades. Posso, a qualquer momento, pedir acesso, correção ou exclusão dos meus dados e revogar este consentimento, ressalvados os registros que a igreja deve manter por obrigação legal ou canônica.\n\nLocal e data: ______________________________\nAssinatura: ________________________________\nResponsável legal (se menor de 18 anos): ________________________________`;
}
function icsBaixar(id) {
  const a = appts().find(x => x.id === id); if (!a) return;
  const p = a.pessoa && S.pessoas.get(a.pessoa), fim = m2hm(hm2m(a.hora) + (+a.dur || 60));
  const t = a.res ? 'Atendimento pastoral (reservado)' : `${TIPOS[a.tipo] || 'Compromisso'}${p ? ' — ' + pnome1(p.nome) : ''}`;
  const f = (d, h) => d.replace(/-/g, '') + 'T' + h.replace(':', '') + '00', e = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const n = new Date(), stamp = `${n.getUTCFullYear()}${pad(n.getUTCMonth() + 1)}${pad(n.getUTCDate())}T${pad(n.getUTCHours())}${pad(n.getUTCMinutes())}00Z`;
  salvarArquivo('atendimento.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aprisco//Gestao da Igreja//PT-BR', 'BEGIN:VEVENT', `UID:${a.id}@aprisco`, `DTSTAMP:${stamp}`, `DTSTART:${f(a.data, a.hora)}`, `DTEND:${f(a.data, fim)}`, `SUMMARY:${e(t)}`, a.local && !a.res ? `LOCATION:${e(a.local)}` : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n'));
}
async function backup() {
  toast('Preparando a cópia de segurança…');
  try {
    const todos = async col => { const s = await DB.collection(col).get(); const o = {}; for (const d of s.docs) o[d.id] = d.data(); return o; };
    const dados = { app: 'Aprisco', versao: 1, exportado: hoje(), config: S.cfg, pessoas: await todos('pessoas'), grupos: await todos('grupos'), ministerios: await todos('ministerios'), presencas: await todos('pres') };
    if (canA()) { dados.financeiro = await todos('fin'); dados.agenda = await todos('agenda'); }
    await salvarArquivo(`aprisco-copia-${hoje()}.json`, JSON.stringify(dados, null, 1));
  } catch (e) { console.warn(e); toast('Não foi possível gerar a cópia agora.', 'err'); }
}

/* ===================== ações ===================== */
const ACT = {
  close: () => closeSheet(),
  back: () => backSheet(),
  mais() { openSheet({ title: () => 'Mais', render: () => `<ul class="list">${navItems().map(n => `<li><a class="row" href="#${n.r}">${ic(n.i)}<span class="rm"><b>${esc(n.t)}</b></span>${ic('right')}</a></li>`).join('')}</ul>` }); },
  pessoa: d => openSheet(shPessoa(d.id)),
  'pessoa-nova': () => openSheet({ title: () => 'Nova pessoa', render: () => fPessoa('') }),
  'pessoa-edit': d => openSheet({ title: () => 'Editar cadastro', render: () => fPessoa(d.id) }),
  'pessoa-desl': d => openSheet({ title: () => 'Desligamento do rol', render: () => fPessoa(d.id, { sit: 'desligado', saida: { data: hoje(), motivo: '' } }) }),
  async 'pessoa-del'(d) {
    const p = S.pessoas.get(d.id); if (!p) return;
    if (!await confirmar(`Excluir o cadastro de ${p.nome}? As presenças antigas continuam nos totais, sem o nome.`, 'Excluir')) return;
    if (await run(W.del('pessoas/' + d.id), 'Cadastro excluído.')) { if (S.uid && S.priv['pp-' + d.id]) run(W.del(PRIV() + '/pp-' + d.id)); S.pessoas.delete(d.id); closeSheet(); schedule(); }
  },
  trilha: d => alternaPasso(d.id, 'trilha', d.k),
  acomp: d => alternaPasso(d.id, 'acomp', d.k),
  'nota-p': d => openSheet({ title: () => 'Anotação sigilosa', render: () => fNota('p', d.id) }),
  fsit: d => { S.ui.fsit = d.v; render(); },
  faniv: () => { S.ui.faniv = !S.ui.faniv; render(); },
  'rol-mov': () => openSheet({ live: true, title: () => 'Movimento do rol', render: rMov }),
  'rol-ano': d => { S.ui.rolAno = d.v; showSheet(); },
  'mov-copiar': () => copiar(movTexto()),
  'rol-exp': () => openSheet({ title: () => 'Exportar', render: () => `<p style="margin-bottom:14px">Arquivos CSV, que abrem no Excel ou no Google Planilhas.</p><div class="frm"><button class="btn" data-act="exp-rol">${ic('down')}Livro de Rol</button><p class="hint">Cânones, art. 52, §2º: número, nome, sexo, nascimento e naturalidade, data e modo de recepção, alteração de nome, data e motivo do desligamento.</p><button class="btn" data-act="exp-nao">${ic('down')}Cadastro de não arrolados</button><p class="hint">Art. 52, §4º: crianças e adolescentes batizados e congregados.</p><button class="btn" data-act="exp-contatos">${ic('down')}Lista de contatos</button><p class="hint">Telefone, e-mail, bairro e PG de quem está ativo.</p></div>` }),
  'exp-rol': () => expRol(), 'exp-nao': () => expNao(), 'exp-contatos': () => expContatos(),
  mes: d => { S.ui[d.k] = addM(S.ui[d.k], +d.d); render(); },
  sem: d => { S.ui.agSem = +d.d === 0 ? domDe(hoje()) : addD(S.ui.agSem, +d.d); render(); },
  'pres-novo': d => openSheet(shPresForm('', '', { tipo: d.tipo, grupo: d.grupo })),
  'pres-edit': d => openSheet(shPresForm(d.id, d.mes), d.rep === '1'),
  async 'pres-del'(d) { if (!await confirmar('Excluir este registro de presença?', 'Excluir')) return; if (await run(W.put('pres', d.mes, { [d.id]: { _del: 1 } }), 'Registro excluído.')) { localPut('pres', d.mes, d.id, { _del: 1 }); backSheet(); schedule(); } },
  'chk-todos': (d, el) => { const f = el.closest('form'); for (const i of $$('.ck:not([hidden]) input', f)) i.checked = true; contarChk(f); },
  'chk-limpar': (d, el) => { const f = el.closest('form'); for (const i of $$('input[name="p[]"]', f)) i.checked = false; contarChk(f); },
  async 'nv-add'(d, el) {
    const f = el.closest('form'), n = $('.nv-nome', f).value.trim(), tl = $('.nv-tel', f).value.trim();
    if (!n) { toast('Escreva o nome do visitante.', 'err'); return; }
    const id = nid(), p = novaPessoa({ nome: n, tel: tl, sit: 'visitante' });
    if (!await run(W.set('pessoas/' + id, p))) return;
    S.pessoas.set(id, { ...p, id });
    const l = document.createElement('label'); l.className = 'ck'; l.dataset.n = norm(n);
    l.innerHTML = `<input type="checkbox" name="p[]" value="${esc(id)}" checked><span>${esc(n)}</span><small>Visitante novo</small>`;
    $('.chkl', f).prepend(l); $('.nv-nome', f).value = ''; $('.nv-tel', f).value = ''; contarChk(f);
    toast('Visitante cadastrado e marcado.');
  },
  grupo: d => openSheet(shGrupo(d.id)),
  'grupo-novo': () => openSheet({ title: () => 'Novo pequeno grupo', render: () => fGrupo('') }),
  'grupo-edit': d => openSheet({ title: () => 'Editar grupo', render: () => fGrupo(d.id) }),
  async 'grupo-del'(d) {
    const g = S.grupos.get(d.id); if (!g) return;
    if (!await confirmar(`Excluir ${g.nome}? Os participantes ficam sem PG; os relatórios antigos continuam na frequência.`, 'Excluir grupo')) return;
    if (!await run(W.del('grupos/' + d.id), 'Grupo excluído.')) return;
    S.grupos.delete(d.id);
    for (const p of [...S.pessoas.values()].filter(x => x.grupo === d.id)) await setPessoa(p.id, { grupo: '' });
    closeSheet(); schedule();
  },
  async 'grupo-add'(d) { const pid = $('#g-add')?.value; if (!pid) { toast('Escolha quem incluir.', 'err'); return; } await setPessoa(pid, { grupo: d.id }, 'Incluído no grupo.'); },
  'grupo-rm': d => setPessoa(d.p, { grupo: '' }, 'Retirado do grupo.'),
  min: d => openSheet(shMin(d.id)),
  'min-novo': () => openSheet({ title: () => 'Novo ministério', render: () => fMin('') }),
  'min-edit': d => openSheet({ title: () => 'Editar ministério', render: () => fMin(d.id) }),
  async 'min-del'(d) { const m = S.mins.get(d.id); if (!m) return; if (!await confirmar(`Excluir o ministério ${m.nome}, com seus voluntários e escalas?`, 'Excluir')) return; if (await run(W.del('ministerios/' + d.id), 'Ministério excluído.')) { S.mins.delete(d.id); closeSheet(); schedule(); } },
  async 'min-add'(d) { const pid = $('#m-add')?.value, fn = ($('#m-fn')?.value || '').trim(); if (!pid) { toast('Escolha quem incluir.', 'err'); return; } await setMin(d.id, m => { m.membros[pid] = fn; }, 'Voluntário incluído.'); },
  'min-rm': d => setMin(d.id, m => { delete m.membros[d.p]; }, 'Retirado do ministério.'),
  async 'esc-add'(d) {
    const dt = $('#e-d2')?.value || $('#e-d')?.value, pid = $('#e-p')?.value;
    if (!dt || !pid) { toast('Escolha a data e a pessoa.', 'err'); return; }
    await setMin(d.id, m => { const lim = addD(hoje(), -400); m.escala[dt] = { ...(m.escala[dt] || {}), [pid]: m.membros[pid] || '' }; for (const k of Object.keys(m.escala)) if (k < lim) delete m.escala[k]; }, 'Escala atualizada.');
  },
  'esc-rm': d => setMin(d.id, m => { const dia = { ...(m.escala[d.d] || {}) }; delete dia[d.p]; if (Object.keys(dia).length) m.escala[d.d] = dia; else delete m.escala[d.d]; }, 'Retirado da escala.'),
  'esc-copiar': d => { const m = S.mins.get(d.id); if (m) copiar(escalaTexto(m)); },
  'form-novo': () => openSheet({ title: () => 'Colocar em formação', render: () => fForm('') }),
  'form-edit': d => openSheet({ title: () => 'Formação de liderança', render: () => fForm(d.id) }),
  'fin-novo': d => openSheet({ title: () => d.t === 's' ? 'Nova saída' : d.t === 't' ? 'Transferência entre contas' : 'Nova entrada', render: () => fFin('', '', d.t) }),
  'fin-edit': d => openSheet({ title: () => 'Lançamento', render: () => fFin(d.id, d.mes) }),
  async 'fin-del'(d) { if (!await confirmar('Excluir este lançamento?', 'Excluir')) return; if (await run(W.put('fin', d.mes, { [d.id]: { _del: 1 } }), 'Lançamento excluído.')) { localPut('fin', d.mes, d.id, { _del: 1 }); backSheet(); schedule(); } },
  'fin-csv': () => finCSV(),
  'fin-copiar': () => copiar(finTexto()),
  ag: d => openSheet(shAg(d.id)),
  'ag-novo': d => openSheet(shAgForm('', { pessoa: d.pessoa, nome: d.nome, d: d.d, h: d.h, tipo: d.tipo })),
  'ag-edit': d => openSheet(shAgForm(d.id)),
  async 'ag-del'(d) {
    const a = appts().find(x => x.id === d.id); if (!a) return;
    if (!await confirmar('Excluir este compromisso? A anotação sigilosa dele também será apagada.', 'Excluir')) return;
    const ops = [W.put('agenda', a.mes, { [a.id]: { _del: 1 } })];
    if (S.uid && privAg(a.id, a.mes)) ops.push(W.put(PRIV(), 'ag-' + a.mes, { [a.id]: { _del: 1 } }));
    if (await run(Promise.all(ops), 'Compromisso excluído.')) { localPut('agenda', a.mes, a.id, { _del: 1 }); closeSheet(); schedule(); }
  },
  async 'ag-st'(d) {
    const a = appts().find(x => x.id === d.id); if (!a) return;
    if (await run(W.put('agenda', a.mes, { [a.id]: { status: d.s } }), `Marcado como ${(STS[d.s] || '').toLowerCase()}.`)) { localPut('agenda', a.mes, a.id, { status: d.s }); schedule(); }
  },
  'ag-nota': d => openSheet({ title: () => 'Anotação sigilosa', render: () => fNota('ag', d.id) }),
  'ag-ics': d => icsBaixar(d.id),
  slot: (d, el) => { const f = el.closest('form'); if (!f) return; f.elements.data.value = d.d; f.elements.hora.value = d.h; agChk(f); },
  'ex-carregar': () => carregarExemplo(true),
  'ex-remover': () => removerExemplo(),
  backup: () => backup(),
  sair: () => S.conta && S.conta.sair(),
  async instalar() {
    if (podeInstalarDireto()) { if (await instalarAgora()) toast('Aprisco instalado. Procure o ícone na tela inicial.'); return; }
    openSheet({ title: () => 'Instalar o Aprisco', render: () => `${comoInstalarHTML()}<p class="hint" style="margin-top:14px">Depois de instalado, abra pelo ícone e entre com o seu e-mail e o código.</p>` });
  },
  'instalar-ocultar': () => { try { localStorage.setItem('aprisco.instalar.oculto', '1'); } catch (e) { /* ok */ } schedule(); },
  'eq-recarregar': () => { S.eqErro = ''; equipeCarregar(true); },
  async 'eq-convidar'() {
    const em = ($('#eq-email')?.value || '').trim().toLowerCase(), papel = $('#eq-papel')?.value || 'colaborador';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { toast('Digite um e-mail válido.', 'err'); return; }
    if (S.eq?.membros.some(m => m.email === em)) { toast('Essa pessoa já faz parte da equipe. Para mudar o papel, use a lista acima.', 'err'); return; }
    await eqAcao(sb => convidar(sb, em, papel), `Convite criado para ${em}.`);
    const i = $('#eq-email'); if (i) i.value = '';
  },
  'eq-cancelar': async d => { if (await confirmar(`Cancelar o convite de ${d.email}?`, 'Cancelar convite')) await eqAcao(sb => cancelarConvite(sb, d.email), 'Convite cancelado.'); },
  'eq-copiar': d => copiar(textoConvite(d.email)),
  async 'eq-remover'(d) {
    if (!await confirmar(`Remover ${d.email} da equipe? A pessoa deixa de ver os dados da igreja na hora. As anotações sigilosas dela continuam guardadas só para ela.`, 'Remover')) return;
    await eqAcao(sb => removerDaEquipe(sb, d.uid), 'Acesso removido.');
  },
  termo: () => copiar(termoTexto()),
  'rep-add': (d, el) => { const box = $('#rep-' + d.t); if (!box) return; box.insertAdjacentHTML('beforeend', d.t === 'culto' ? repCulto({}) : d.t === 'gab' ? repGab({}) : repConta({})); const f = el.closest('form'); if (f) f.dataset.dirty = '1'; },
  'rep-rm': (d, el) => { const f = el.closest('form'); el.closest('.rep').remove(); if (f) f.dataset.dirty = '1'; }
};

/* ===================== dados de exemplo (fictícios, marcados com ex:1) ===================== */
function gerarExemplo() {
  let sd = 20261206;
  const rnd = () => { sd |= 0; sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)], ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const t = hoje(), Y = +t.slice(0, 4), agora = hm2m(agoraHM()), domH = domDe(t);
  const nasc = (a, b) => iso(new Date(Y - ri(a, b), ri(0, 11), ri(1, 28)));
  const atras = (a, b) => addD(t, -ri(a, b));
  const noAno = () => { const ini = `${Y}-01-10`; return t > ini ? addD(ini, ri(0, Math.max(0, dias(ini, t) - 1))) : atras(1, 9); };
  const F = ['Ana', 'Maria', 'Juliana', 'Fernanda', 'Patrícia', 'Aline', 'Camila', 'Beatriz', 'Raquel', 'Débora', 'Sônia', 'Marta', 'Lúcia', 'Helena', 'Priscila', 'Tatiane', 'Vanessa', 'Cristina', 'Rosana', 'Elaine', 'Simone', 'Letícia', 'Sara', 'Rute', 'Noemi'];
  const M = ['João', 'José', 'Carlos', 'Paulo', 'Marcos', 'Lucas', 'Rafael', 'Felipe', 'André', 'Ricardo', 'Rodrigo', 'Daniel', 'Thiago', 'Bruno', 'Eduardo', 'Fábio', 'Roberto', 'Sérgio', 'Márcio', 'Samuel', 'Davi', 'Mateus', 'Pedro', 'Gabriel', 'Elias'];
  const KF = ['Laura', 'Alice', 'Sofia', 'Valentina', 'Lívia', 'Manuela', 'Isabela', 'Cecília'], KM = ['Miguel', 'Arthur', 'Heitor', 'Bernardo', 'Théo', 'Gael', 'Lorenzo', 'Benício'];
  const SOB = ['Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Costa', 'Ferreira', 'Almeida', 'Ribeiro', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Araújo', 'Barbosa'];
  const BAI = ['Centro', 'Vila Nova', 'Jardim Primavera', 'Parque das Árvores', 'Vila Esperança', 'Jardim São Pedro', 'Vila Industrial'];
  const RUA = ['das Flores', 'São João', 'Sete de Setembro', 'dos Ipês', 'Santa Luzia', 'Bela Vista', 'do Rosário', 'Tiradentes'];
  const TEMAS = ['O bom pastor (Jo 10.1-18)', 'A parábola do semeador', 'O fruto do Espírito (Gl 5.22-23)', 'A oração do Pai Nosso', 'A igreja de Atos 2.42-47', 'As bem-aventuranças', 'Alegria em Filipenses 4', 'O filho pródigo (Lc 15)'];
  const P = [];
  const mk = o => { const p = novaPessoa({ criado: atras(200, 900), ex: 1, ...o }); p.id = nid(); P.push(p); return p; };
  let rol = 1;
  const membro = o => mk({ sit: 'membro', rol: { num: String(rol++), data: atras(400, 6000), modo: pick([MODOS[0], MODOS[1], MODOS[1], MODOS[2], MODOS[3]]) }, lgpd: rnd() < 0.75 ? atras(10, 300) : '', ...o });
  for (let i = 0; i < 16; i++) {
    const sob = SOB[i], b = { familia: 'Família ' + sob, bairro: BAI[i % BAI.length], end: `Rua ${pick(RUA)}, ${ri(12, 990)}` };
    if (i < 11) { membro({ ...b, nome: `${M[i]} ${sob}`, sexo: 'M', nasc: nasc(32, 72), parentesco: 'Responsável' }); membro({ ...b, nome: `${F[i]} ${sob}`, sexo: 'F', nasc: nasc(30, 70), parentesco: 'Cônjuge' }); }
    else { const fem = i % 2 === 0; membro({ ...b, nome: `${fem ? F[i + 5] : M[i + 5]} ${sob}`, sexo: fem ? 'F' : 'M', nasc: nasc(24, 84), parentesco: 'Responsável' }); }
    if (i < 8) for (let k = 0, nk = ri(1, 2); k < nk; k++) { const fem = rnd() < 0.5, n = nasc(3, 15); mk({ ...b, nome: `${pick(fem ? KF : KM)} ${sob}`, sexo: fem ? 'F' : 'M', nasc: n, parentesco: 'Filho(a)', sit: 'batizado', bat: addD(n, ri(60, 600)) }); }
  }
  const ad = P.filter(p => p.sit === 'membro');
  [[5, MODOS[1]], [12, MODOS[0]], [20, MODOS[3]]].forEach(([i, m]) => { if (ad[i]) ad[i].rol = { ...ad[i].rol, data: noAno(), modo: m }; });
  [`${F[14]} Moura`, `${M[15]} Freitas`, `${F[16]} Azevedo`, `${M[17]} Pinto`, `${F[18]} Correia`, `${M[19]} Duarte`].forEach((n, i) => mk({ nome: n, sexo: i % 2 ? 'M' : 'F', nasc: nasc(19, 60), sit: 'congregado', bairro: pick(BAI), criado: i < 2 ? atras(20, 90) : atras(150, 700), lgpd: rnd() < 0.5 ? atras(5, 200) : '' }));
  const vis = [`${F[19]} Cavalcanti`, `${M[20]} Vieira`, `${F[20]} Monteiro`, `${M[21]} Batista`].map((n, i) => mk({ nome: n, sexo: i % 2 ? 'M' : 'F', nasc: nasc(18, 55), sit: 'visitante', bairro: pick(BAI), criado: addD(domH, -7 * [0, 1, 3, 5][i]) }));
  vis[0].acomp = { a0: addD(vis[0].criado, 1) };
  vis[1].acomp = { a0: addD(vis[1].criado, 1), a1: addD(vis[1].criado, 4) };
  vis[3].acomp = { a0: addD(vis[3].criado, 1), a1: addD(vis[3].criado, 4), a2: addD(vis[3].criado, 12) };
  mk({ nome: `${M[22]} Barros`, sexo: 'M', nasc: nasc(30, 60), sit: 'desligado', rol: { num: String(rol++), data: atras(2000, 4000), modo: MODOS[1] }, saida: { data: noAno(), motivo: 'Transferência para outra igreja metodista' } });
  mk({ nome: `${F[22]} Lopes`, sexo: 'F', nasc: nasc(25, 50), sit: 'desligado', rol: { num: String(rol++), data: atras(1500, 3000), modo: MODOS[0] }, saida: { data: noAno(), motivo: 'A pedido' } });
  // pequenos grupos
  const G = [['PG Betel', 3, '20:00'], ['PG Emaús', 4, '20:00'], ['PG Siloé', 2, '19:30'], ['PG Atos', 6, '18:00']].map(([nome, dia, hora], i) => ({ id: nid(), nome, dia, hora, lider: ad[i * 6].id, aux: i < 3 ? [ad[i * 6 + 3].id] : [], anfitriao: `Casa da ${ad[i * 6].familia}`, bairro: BAI[i], end: '', meta: 12, ativo: true, ex: 1 }));
  const alvo = [13, 8, 6, 5], tam = [0, 0, 0, 0], fams = {};
  for (const p of P.filter(x => x.sit === 'membro' || x.sit === 'congregado')) (fams[p.familia || p.id] = fams[p.familia || p.id] || []).push(p);
  for (const L of Object.values(fams)) { if (rnd() < 0.16) continue; const gi = tam.findIndex((n, i) => n + L.length <= alvo[i]); if (gi < 0) continue; for (const p of L) p.grupo = G[gi].id; tam[gi] += L.length; }
  for (const g of G) for (const pid of [g.lider, ...g.aux]) { const p = P.find(x => x.id === pid); if (p) p.grupo = g.id; }
  const semPG = P.filter(x => (x.sit === 'membro' || x.sit === 'congregado') && !x.grupo);
  const completa = (g, n) => { while (P.filter(x => x.grupo === g.id).length < n && semPG.length) semPG.shift().grupo = g.id; };
  completa(G[0], 12); completa(G[3], 5);
  vis[3].grupo = G[1].id;
  // ministérios
  const MI = [['Louvor e Liturgia', 'Adoração', ['Vocal', 'Violão', 'Teclado', 'Som']], ['Recepção', 'Adoração', ['Recepção']], ['Educação Cristã (Escola Dominical)', 'Edificação', ['Professor(a)', 'Professor(a)', 'Secretaria da EBD']], ['Trabalho com Crianças', 'Edificação', ['Professor(a)', 'Auxiliar']], ['Ação Social', 'Restauração', ['Cestas básicas', 'Bazar']], ['Visitação e Cuidado', 'Restauração', ['Visitas']], ['Expansão Missionária', 'Restauração', ['Missões', 'Evangelização']], ['Administrativo', 'Administração', ['Tesouraria', 'Secretaria', 'Patrimônio']], ['Comunicação e Mídia', 'Administração', ['Transmissão', 'Redes sociais']]];
  const adultos = P.filter(p => (p.sit === 'membro' || p.sit === 'congregado') && (idade(p.nasc) ?? 30) >= 16);
  const mins = MI.map(([nome, eixo, fns], i) => { const membros = {}, n = ri(3, 6); for (let k = 0; k < n; k++) { const p = adultos[(i * 5 + k * 3) % adultos.length]; if (!membros[p.id]) membros[p.id] = fns[k % fns.length]; } const coord = Object.keys(membros)[0]; membros[coord] = 'Coordenação'; return { id: nid(), nome, eixo, coord, desc: '', membros, escala: {}, ex: 1 }; });
  let d0 = t; while (dow(d0) !== 0) d0 = addD(d0, 1);
  for (const mi of [0, 1, 3, 8]) { const m = mins[mi], ids = Object.keys(m.membros); for (let w = 0; w < 4; w++) { const dia = {}; for (let k = 0; k < Math.min(3, ids.length); k++) { const pid = ids[(w + k) % ids.length]; dia[pid] = m.membros[pid]; } m.escala[addD(d0, 7 * w)] = dia; } }
  // trilha e formação
  const nT = S.cfg.trilha.length, lideres = new Set([...G.map(g => g.lider), ...mins.map(m => m.coord)]);
  const trilha = (k, ini, passo) => { const tr = {}; let d = ini; for (let i = 0; i < k; i++) { tr['t' + i] = d > t ? t : d; d = addD(d, ri(passo[0], passo[1])); } return tr; };
  for (const p of ad) p.trilha = trilha(Math.min(nT, Math.floor(rnd() * rnd() * (nT + 1) * 1.7)), atras(500, 1400), [40, 160]);
  for (const p of P) if (lideres.has(p.id)) p.trilha = trilha(nT, atras(1600, 2600), [60, 200]);
  const formP = G.flatMap(g => g.aux).map(id => P.find(p => p.id === id)).filter(Boolean);
  const extra = ad.filter(p => !lideres.has(p.id) && !formP.includes(p)).slice(2, 4);
  const trilhaAte = (k, ult) => { const tr = {}; let d = ult; for (let s = k - 1; s >= 0; s--) { tr['t' + s] = d; d = addD(d, -ri(25, 60)); } return tr; };
  [...formP, ...extra].forEach((p, i) => { p.trilha = trilhaAte(Math.min(nT, [4, 3, 4, 2, 1][i] ?? 2), i === 3 ? atras(130, 200) : atras(8, 60)); const mentor = G.find(g => g.aux.includes(p.id))?.lider || G[0].lider; p.form = { ativo: true, mentor, alvo: i < 3 ? 'Liderança de PG' : pick(['Ensino (Escola Dominical)', 'Louvor e liturgia']), inicio: p.trilha.t0 || atras(100, 300) }; });
  [['Tesoureiro(a)', 2], ['Secretário(a) do Concílio Local', 9], ['Superintendente da Escola Dominical', 15]].forEach(([c, i]) => { if (ad[i]) ad[i].cargos = [c]; });
  // frequência
  const pres = {}, poe = e => { const mes = e.data.slice(0, 7); (pres[mes] = pres[mes] || {})[nid()] = e; };
  const eng = new Map(P.map(p => [p.id, p.sit === 'membro' ? 0.5 + rnd() * 0.48 : p.sit === 'congregado' ? 0.35 + rnd() * 0.5 : p.sit === 'batizado' ? 0.45 + rnd() * 0.45 : 0.6]));
  const sumidos = new Set(ad.filter(p => !lideres.has(p.id) && !p.form.ativo).slice(6, 10).map(p => p.id));
  const fator = { ebd: 0.55, cm: 1, cn: 0.62, co: 0.3 };
  for (let w = 11; w >= 0; w--) {
    const dom = addD(domH, -7 * w);
    for (const c of S.cfg.cultos) {
      const d = addD(dom, +c.dia || 0);
      if (d > t || (d === t && hm2m(c.hora) > agora) || (c.id === 'co' && w > 7)) continue;
      const pr = {}, fa = fator[c.id] ?? 0.5;
      for (const p of P) {
        if (p.sit === 'desligado' || (p.sit === 'visitante' && (p.criado > d || c.id === 'co'))) continue;
        if (sumidos.has(p.id) && dias(d, t) < 22 + (p.id.charCodeAt(0) % 3) * 7) continue;
        const pb = p.sit === 'visitante' ? (d === p.criado && c.id === 'cm' ? 1 : 0.5 * fa) : (eng.get(p.id) || 0.5) * fa;
        if (rnd() < pb) pr[p.id] = 1;
      }
      const vv = c.id === 'cm' || c.id === 'cn' ? ri(0, 4) : 0, n = Object.keys(pr).length;
      poe({ data: d, tipo: 'culto', culto: c.id, grupo: '', nome: '', pres: pr, vis: vv, cont: c.id === 'cm' ? n + vv + ri(2, 8) : 0, tema: '', obs: '', ex: 1 });
    }
  }
  for (const g of G) for (let w = 7; w >= 0; w--) {
    const d = addD(domH, -7 * w + g.dia);
    if (d > t || (d === t && hm2m(g.hora) > agora) || (g === G[3] && w < 3)) continue;
    const pr = {}; for (const p of P) if (p.grupo === g.id && !sumidos.has(p.id) && rnd() < (eng.get(p.id) || 0.6) * 0.95) pr[p.id] = 1;
    poe({ data: d, tipo: 'pg', culto: '', grupo: g.id, nome: '', pres: pr, vis: ri(0, 2), cont: 0, tema: pick(TEMAS), obs: '', ex: 1 });
  }
  // financeiro
  const fin = {}, lanc = e => { const mes = e.data.slice(0, 7); (fin[mes] = fin[mes] || {})[nid()] = { conta: 'bc', forma: 'PIX', pessoa: '', desc: '', doc: '', ex: 1, ...e }; };
  const ini = addM(t.slice(0, 7), -3), diz = ad.filter(p => !sumidos.has(p.id)).slice(0, 22), vd = new Map(diz.map(p => [p.id, ri(5, 45) * 10]));
  for (let k = 0; k <= 3; k++) {
    const m = addM(ini, k), atual = m === t.slice(0, 7), dmax = atual ? +t.slice(8, 10) : 28, dia = n => `${m}-${pad(n)}`;
    for (const p of diz) { const dd = ri(1, 12); if (rnd() < 0.86 && dd <= dmax) lanc({ data: dia(dd), tipo: 'e', valor: vd.get(p.id), cat: 'Dízimos', pessoa: p.id, forma: rnd() < 0.8 ? 'PIX' : 'Dinheiro', conta: 'bc' }); }
    for (let dd = 1; dd <= 31; dd++) { const d = dia(dd); if (+pd(d).getMonth() + 1 !== +m.slice(5, 7) || d > t) break; if (dow(d) !== 0) continue; if (d < t || agora > hm2m('12:30')) lanc({ data: d, tipo: 'e', valor: ri(28, 85) * 10, cat: 'Ofertas dos cultos', forma: 'Dinheiro', conta: 'cx', desc: 'Ofertas do culto da manhã' }); if (d < t) { const v1 = ri(28, 85) * 10, v2 = ri(15, 50) * 10; lanc({ data: d, tipo: 'e', valor: v2, cat: 'Ofertas dos cultos', forma: 'Dinheiro', conta: 'cx', desc: 'Ofertas do culto da noite' }); const dep = addD(d, 2); if (dep < t) lanc({ data: dep, tipo: 't', valor: Math.round(v2 * 0.9 + v1 * 0.4), cat: 'Transferência entre contas', conta: 'cx', para: 'bc', forma: 'Transferência', desc: 'Depósito das ofertas' }); } }
    const desp = [[3, 45.9, 'Tarifas bancárias', 'Pacote de serviços', 'Transferência'], [5, 3800, 'Sustento pastoral', 'Sustento pastoral do mês', 'Transferência'], [7, ri(30, 70) * 10, 'Oferta missionária', 'Oferta missionária do mês', 'PIX', 'e'], [10, ri(90, 140) * 10, 'Repasse à Região', 'Contribuição à sede regional', 'Boleto'], [12, ri(18, 42) * 10 + 0.37, 'Água, luz e internet', 'Conta de energia', 'Boleto'], [15, ri(9, 16) * 10 + 0.9, 'Água, luz e internet', 'Conta de água', 'Boleto'], [18, 129.9, 'Água, luz e internet', 'Internet', 'Boleto'], [20, ri(30, 60) * 10, 'Ação social', 'Cestas básicas', 'PIX']];
    for (const [dd, v, cat, desc, forma, tp] of desp) if (dd <= dmax) lanc({ data: dia(dd), tipo: tp || 's', valor: v, cat, desc, forma });
    if (dmax >= 24 && rnd() < 0.75) lanc({ data: dia(24), tipo: 's', valor: ri(15, 90) * 10, cat: 'Manutenção', desc: pick(['Reparo hidráulico', 'Pintura do salão', 'Troca de lâmpadas', 'Manutenção do ar-condicionado']), forma: 'PIX' });
    if (k === 1 && dmax >= 22) lanc({ data: dia(22), tipo: 's', valor: 260, cat: 'Educação cristã', desc: 'Revistas da Escola Dominical', forma: 'PIX' });
    if (k === 3 && dmax >= 2) lanc({ data: dia(2), tipo: 'e', valor: 1850, cat: 'Campanhas', desc: t.slice(5, 7) === '12' ? 'Campanha Natal Solidário' : 'Campanha de reforma', forma: 'PIX' });
  }
  // agenda pastoral
  const ag = {}, priv = {}, uid = !!S.uid;
  const marca = (o, det, nota) => { const id = nid(), mes = o.data.slice(0, 7), res = !!(o.res && uid && S.role.owner); const base = { data: o.data, hora: o.hora, dur: o.dur || 60, status: o.status || 'agendado', ex: 1 }; (ag[mes] = ag[mes] || {})[id] = res ? { ...base, res: true, tipo: 'reservado', pessoa: '', nome: '', local: '', retorno: '' } : { ...base, res: false, ...det }; if (uid && (res || nota)) { const k = 'ag-' + mes; (priv[k] = priv[k] || {})[id] = { det: res ? det : null, nota: nota || '', ex: 1 }; } };
  const det = (tipo, p, local, retorno = '') => ({ tipo, pessoa: p ? p.id : '', nome: '', local, retorno });
  const proxDia = (ds, de = 1) => { for (let k = de; k < 15; k++) { const d = addD(t, k); if (ds.includes(dow(d))) return d; } return addD(t, de); };
  const casa = p => [p.end, p.bairro].filter(Boolean).join(', ');
  const idoso = [...ad].sort((a, b) => (idade(b.nasc) ?? 0) - (idade(a.nasc) ?? 0))[0];
  marca({ data: addD(t, -3), hora: '14:00', status: 'realizado', res: true }, det('aconselhamento', ad[7], 'Gabinete pastoral', addD(t, 4)), 'Exemplo de anotação sigilosa. Só quem escreveu consegue ler: nem os editores nem o dono do app.');
  marca({ data: addD(t, -6), hora: '10:00', status: 'realizado' }, det('hospital', idoso, 'Hospital (exemplo)'));
  marca({ data: addD(t, -9), hora: '15:00', status: 'faltou' }, det('aconselhamento', ad[11], 'Gabinete pastoral'));
  marca({ data: addD(t, -26), hora: '16:00', status: 'realizado', dur: 90 }, det('visita', ad[14], casa(ad[14]), addD(t, -5)));
  marca({ data: addD(t, 1), hora: '19:30', status: 'confirmado' }, det('discipulado', formP[0], 'Gabinete pastoral'));
  marca({ data: addD(t, 2), hora: '15:00' }, det('visita', ad[4], casa(ad[4])));
  marca({ data: proxDia([2, 4], 1), hora: '16:00', res: true }, det('aconselhamento', ad[18], 'Gabinete pastoral'));
  marca({ data: addD(t, 3), hora: '19:00' }, det('acolhida', vis[0], casa(vis[0]) || 'A combinar'));
  marca({ data: proxDia([6], 1), hora: '09:00', dur: 120 }, { tipo: 'reuniao', pessoa: '', nome: 'Reunião da CLAM', local: 'Salão da igreja', retorno: '' });
  return { P, G, mins, pres, fin, ag, priv, abertura: ini };
}
async function lote(jobs, titulo) {
  openSheet({ title: () => titulo, render: () => `<div class="prog"><p class="pl" style="margin-bottom:10px">0 de ${jobs.length}</p><progress max="${jobs.length}" value="0"></progress><p class="hint" style="margin-top:10px">Mantenha esta tela aberta até terminar.</p></div>` });
  let i = 0, falhas = 0;
  for (const job of jobs) {
    let ok = false;
    for (let k = 0; k < 4 && !ok; k++) { try { await job(); ok = true; } catch (e) { console.warn(e); if (e && e.code === 'resource_exhausted') await sleep(1500 * (k + 1)); else break; } }
    if (!ok) falhas++;
    i++; const b = $('#sheet-b'), pr = b && b.querySelector('progress'); if (pr) { pr.value = i; b.querySelector('.pl').textContent = `${i} de ${jobs.length}`; }
    await sleep(S.mode === 'cloud' ? 60 : 0);
  }
  closeSheet();
  return falhas;
}
async function carregarExemplo(perguntar) {
  if (perguntar && !await confirmar('Carregar dados de exemplo? São pessoas, grupos, presenças, lançamentos e atendimentos fictícios, marcados para sair com um toque depois.', 'Carregar exemplos')) return;
  const X = gerarExemplo(), jobs = [];
  for (const p of X.P) jobs.push(() => W.set('pessoas/' + p.id, strip(p)));
  for (const g of X.G) jobs.push(() => W.set('grupos/' + g.id, strip(g)));
  for (const m of X.mins) jobs.push(() => W.set('ministerios/' + m.id, strip(m)));
  for (const [mes, it] of Object.entries(X.pres)) jobs.push(() => W.put('pres', mes, it));
  for (const [mes, it] of Object.entries(X.fin)) jobs.push(() => W.put('fin', mes, it));
  for (const [mes, it] of Object.entries(X.ag)) jobs.push(() => W.put('agenda', mes, it));
  if (S.uid) for (const [k, it] of Object.entries(X.priv)) jobs.push(() => W.put(PRIV(), k, it));
  const nc = { ...strip(S.cfg), exemplo: true, abertura: X.abertura, contas: S.cfg.contas.map(k => ({ ...k, ini: k.id === 'cx' ? 640 : k.id === 'bc' ? 9800 : (+k.ini || 0) })) };
  jobs.push(() => W.set('config/igreja', nc));
  const falhas = await lote(jobs, 'Criando dados de exemplo');
  S.cfg = normCfg(nc);
  toast(falhas ? `Exemplos carregados, com ${falhas} falha(s). Tente de novo mais tarde.` : 'Dados de exemplo prontos. Explore à vontade.');
  if (location.hash && location.hash !== '#painel') location.hash = '#painel'; else render(true);
}
async function removerExemplo() {
  if (!await confirmar('Remover todos os dados de exemplo? Pessoas, grupos, ministérios, presenças, lançamentos e atendimentos fictícios serão apagados, e os saldos de abertura voltam a zero. O que você cadastrou continua.', 'Remover exemplos')) return;
  const jobs = [];
  for (const p of S.pessoas.values()) if (p.ex) { jobs.push(() => W.del('pessoas/' + p.id)); if (S.uid && S.priv['pp-' + p.id]) jobs.push(() => W.del(PRIV() + '/pp-' + p.id)); }
  for (const g of S.grupos.values()) if (g.ex) jobs.push(() => W.del('grupos/' + g.id));
  for (const m of S.mins.values()) if (m.ex) jobs.push(() => W.del('ministerios/' + m.id));
  for (const col of ['pres', 'fin', 'agenda']) for (const [mes, it] of Object.entries(S[col])) {
    const ids = Object.keys(it).filter(id => it[id].ex); if (!ids.length) continue;
    jobs.push(ids.length === Object.keys(it).length ? () => W.del(col + '/' + mes) : () => W.put(col, mes, Object.fromEntries(ids.map(id => [id, { _del: 1 }]))));
  }
  if (S.uid) for (const [k, doc] of Object.entries(S.priv)) {
    if (!k.startsWith('ag-') || !doc || !doc.it) continue;
    const all = Object.keys(doc.it).filter(id => doc.it[id] && !doc.it[id]._del), ids = all.filter(id => doc.it[id].ex); if (!ids.length) continue;
    jobs.push(ids.length === all.length ? () => W.del(PRIV() + '/' + k) : () => W.put(PRIV(), k, Object.fromEntries(ids.map(id => [id, { _del: 1 }]))));
  }
  const nc = { ...strip(S.cfg), exemplo: false, abertura: mesAtual(), contas: S.cfg.contas.map(k => ({ ...k, ini: 0 })) };
  jobs.push(() => W.set('config/igreja', nc));
  const falhas = await lote(jobs, 'Removendo exemplos');
  S.cfg = normCfg(nc);
  toast(falhas ? `Quase tudo removido; ${falhas} item(ns) falharam. Tente de novo.` : 'Exemplos removidos. Agora é com a sua igreja.');
  render(true);
}

/* ===================== renderização e navegação ===================== */
let rq = 0;
function schedule() { if (!rq) rq = requestAnimationFrame(() => { rq = 0; render(); }); }
const NAV = [
  { r: 'painel', t: 'Painel', i: 'home' }, { r: 'pessoas', t: 'Pessoas', i: 'users' }, { r: 'presenca', t: 'Frequência', i: 'check' },
  { r: 'grupos', t: 'Pequenos grupos', i: 'pg' }, { r: 'ministerios', t: 'Ministérios', i: 'layers' }, { r: 'lideranca', t: 'Liderança', i: 'steps' },
  { r: 'financeiro', t: 'Financeiro', i: 'wallet', a: 1 }, { r: 'agenda', t: 'Agenda pastoral', i: 'cal', a: 1 }, { r: 'ajustes', t: 'Ajustes', i: 'sliders' }
];
const CURTO = { painel: 'Início', pessoas: 'Pessoas', presenca: 'Frequência', agenda: 'Agenda', grupos: 'PGs' };
const navItems = () => NAV.filter(n => !n.a || canA());
const route = () => { const h = location.hash.slice(1); return navItems().some(n => n.r === h) ? h : 'painel'; };
const VIEWS = { painel: vPainel, pessoas: vPessoas, presenca: vPresenca, grupos: vGrupos, ministerios: vMinisterios, lideranca: vLideranca, financeiro: vFinanceiro, agenda: vAgenda, ajustes: vAjustes };
const setHTML = (el, h) => { if (el && el._h !== h) { el.innerHTML = h; el._h = h; } };
let rotaAnt = '';
function renderChrome() {
  const r = route();
  setHTML($('#nav-side'), navItems().map(n => `<a class="nv" href="#${n.r}"${n.r === r ? ' aria-current="page"' : ''}>${ic(n.i)}<span>${n.t}</span></a>`).join(''));
  const tabs = ['painel', 'pessoas', 'presenca', canA() ? 'agenda' : 'grupos'].map(k => NAV.find(n => n.r === k));
  setHTML($('#nav-tabs'), tabs.map(n => `<a href="#${n.r}"${n.r === r ? ' aria-current="page"' : ''}>${ic(n.i)}<span>${CURTO[n.r]}</span></a>`).join('') + `<button type="button" data-act="mais"${tabs.some(n => n.r === r) ? '' : ' aria-current="page"'}>${ic('more')}<span>Mais</span></button>`);
  $('#b-igreja').textContent = S.cfg?.nome || 'Gestão pastoral';
  $('#t-igreja').textContent = S.cfg?.nome || 'Aprisco';
  const L = S.lit;
  setHTML($('#season'), `${marcaSVG(L)}<div><b>${esc(L.nome)}</b><small>Ano ${L.ano} do lecionário</small></div>`);
  setHTML($('#t-marca'), marcaSVG(L));
  const bn = [];
  if (navigator.onLine === false) bn.push('<div class="banner warn">Sem conexão com a internet. Você pode consultar o que já está na tela, mas as alterações não serão salvas até a conexão voltar.</div>');
  if (S.mode === 'supabase' && ehCelular() && !instalado() && !ocultouInstalar()) bn.push(`<div class="banner">Instale o Aprisco na tela inicial do celular para abrir como um aplicativo. <button class="btn sm" data-act="instalar">Instalar</button><button class="btn sm ghost" data-act="instalar-ocultar">Agora não</button></div>`);
  if (S.mode === 'local') bn.push('<div class="banner">Modo local: os dados ficam só neste navegador.</div>');
  if (S.lost) bn.push('<div class="banner warn">Os dados não estão disponíveis no momento.</div>');
  else if (S.stale) bn.push('<div class="banner warn">Ainda não foi possível carregar todos os dados. O que aparece pode estar desatualizado.</div>');
  if (S.cfg?.exemplo && canA()) bn.push(`<div class="banner">Você está vendo dados de exemplo, todos fictícios. <button class="btn sm" data-act="ex-remover">Remover exemplos</button></div>`);
  if (S.role.write === false && S.mode === 'cloud' && S.cfg) bn.push('<div class="banner">Seu acesso é só de leitura.</div>');
  setHTML($('#banners'), bn.join(''));
}
function render(force) {
  try { renderChrome(); } catch (e) { console.error(e); }
  const main = $('#main'), r = route();
  const sujo = main.querySelector('form[data-keep][data-dirty]');
  if (force || !sujo || r !== rotaAnt) {
    const ae = document.activeElement, keep = ae && main.contains(ae) && ae.id ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
    let html;
    try {
      if (S.mode === 'loading' || (S.mode !== 'noaccess' && !S.got.cfg)) html = vCarregando();
      else if (S.mode === 'noaccess') html = vSemDados();
      else if (!S.cfg) html = S.fresh.cfg ? vOnb() : vCarregando();
      else html = VIEWS[r]();
    } catch (e) { console.error(e); html = '<div class="pg"><h1>Algo deu errado nesta tela</h1><p class="sub">Tente outra seção ou recarregue a página.</p></div>'; }
    main.innerHTML = html; main._h = null; rotaAnt = r;
    if (keep) { const el = document.getElementById(keep.id); if (el) { try { el.focus({ preventScroll: true }); if (keep.s != null) el.setSelectionRange(keep.s, keep.e); } catch (e) { /* campo sem seleção */ } } }
    drawFigs();
  }
  const top = SH[SH.length - 1];
  if (top && top.live && !$('#sheet').hidden) {
    const ae = document.activeElement, dentro = ae && $('#sheet').contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
    if (!dentro) { const b = $('#sheet-b'), st = b.scrollTop; try { $('#sheet-t').textContent = top.title(); b.innerHTML = top.render(); } catch (e) { console.error(e); } b.scrollTop = st; }
  }
}
function observar() {
  const de = `${+hoje().slice(0, 4) - 1}-01`, need = ['cfg', 'pessoas', 'grupos', 'mins', 'pres'];
  if (canA()) need.push('fin', 'agenda');
  if (S.uid) need.push('priv');
  S.need = need;
  const timer = setTimeout(() => { if (need.some(k => !S.fresh[k])) { S.stale = true; schedule(); } }, 10000);
  const ok = (k, meta) => { S.got[k] = true; if (!meta || !meta.fromCache) { S.fresh[k] = true; if (need.every(x => S.fresh[x])) { clearTimeout(timer); S.stale = false; } } schedule(); };
  const err = k => e => { console.warn('db', k, e); S.got[k] = true; S.fresh[k] = true; const c = e && e.code; if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(c)) S.lost = true; else if (c !== 'invalid_argument') S.stale = true; schedule(); };
  DB.doc('config/igreja').onSnapshot(s => { S.cfg = s.exists ? normCfg(s.data()) : null; ok('cfg', s.metadata); }, err('cfg'));
  const col = (path, k, map) => DB.collection(path).onSnapshot(snap => { map.clear(); for (const d of snap.docs) { const v = d.data(); if (v) map.set(d.id, { ...v, id: d.id }); } ok(k, snap.metadata); }, err(k));
  col('pessoas', 'pessoas', S.pessoas); col('grupos', 'grupos', S.grupos); col('ministerios', 'mins', S.mins);
  const balde = (q, k) => q.onSnapshot(snap => { const o = {}; for (const d of snap.docs) { const b = d.data() || {}, it = {}; for (const [id, e] of Object.entries(b.it || {})) if (e && !e._del) it[id] = { ...e, id }; o[d.id] = it; } S[k] = o; ok(k, snap.metadata); }, err(k));
  balde(DB.collection('pres').where('mes', '>=', de), 'pres');
  if (canA()) { balde(DB.collection('fin'), 'fin'); balde(DB.collection('agenda').where('mes', '>=', de), 'agenda'); }
  if (S.uid) DB.collection(PRIV()).onSnapshot(snap => { const o = {}; for (const d of snap.docs) o[d.id] = d.data(); S.priv = o; ok('priv', snap.metadata); }, err('priv'));
}
function ligar() {
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t || t.closest('#dlg')) return;
    const fn = ACT[t.dataset.act]; if (!fn) return;
    e.preventDefault();
    Promise.resolve().then(() => fn(t.dataset, t, e)).catch(err => { console.error(err); toast('Algo deu errado. Tente de novo.', 'err'); });
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault();
    const fn = FORM[f.dataset.form]; if (!fn || f.dataset.busy) return;
    const modo = e.submitter ? e.submitter.value : '', o = formObj(f), bts = $$('button:not([type=button])', f);
    f.dataset.busy = '1'; bts.forEach(b => { b.disabled = true; });
    Promise.resolve().then(() => fn(o, f, modo)).catch(err => { console.error(err); toast('Algo deu errado ao salvar.', 'err'); }).finally(() => { delete f.dataset.busy; bts.forEach(b => { b.disabled = false; }); });
  });
  document.addEventListener('input', e => {
    const t = e.target, f = t.form;
    if (f && f.hasAttribute('data-keep')) f.dataset.dirty = '1';
    if (t.tagName === 'SELECT') return;
    if (t.dataset.bind) { S.ui[t.dataset.bind] = t.value; schedule(); }
    if (t.dataset.live && LIVE[t.dataset.live]) LIVE[t.dataset.live](t, e);
  });
  document.addEventListener('change', e => {
    const t = e.target, f = t.form;
    if (f && f.hasAttribute('data-keep')) f.dataset.dirty = '1';
    if (t.tagName === 'SELECT') { if (t.dataset.bind) { S.ui[t.dataset.bind] = t.value; schedule(); } if (t.dataset.live && LIVE[t.dataset.live]) LIVE[t.dataset.live](t, e); }
    if (f && f.dataset.form) syncWhen(f);
    if (t.name === 'p[]') contarChk(f);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#dlg').hidden && !$('#sheet').hidden) { e.preventDefault(); backSheet(); } });
  addEventListener('hashchange', () => { closeSheet(); render(true); window.scrollTo(0, 0); });
}
async function boot() {
  S.lit = liturgia(hoje());
  const c = CORES[S.lit.cor], ld = !!(window.CSS && CSS.supports && CSS.supports('color', 'light-dark(#000, #fff)')), st = document.documentElement.style;
  st.setProperty('--ac', ld ? `light-dark(${c.ac[0]}, ${c.ac[1]})` : c.ac[0]);
  st.setProperty('--field', ld ? `light-dark(${c.field[0]}, ${c.field[1]})` : c.field[0]);
  corDoTopo(c.field[0]);
  iniciarPWA(); aoMudarInstalacao(schedule);
  addEventListener('online', schedule); addEventListener('offline', schedule);
  ligar(); render();
  const cx = await conectar();
  S.conta = cx.conta || null;
  if (cx.mode === 'noaccess') { S.mode = 'noaccess'; S.motivo = cx.motivo || ''; render(true); return; }
  DB = cx.db; S.mode = cx.mode; S.uid = cx.uid; S.role = cx.role;
  observar(); render(true);
}
boot();
