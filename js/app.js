'use strict';
/* Bingo de Mates — todo en el navegador, sin servidor. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const LS_KEY = 'bingo-mates-partida-v1';

/* ---------- aleatoriedad reproducible ---------- */
function seedFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}
function rngFrom(str) { // mulberry32
  let a = seedFrom(str);
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function newSeed() {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  const buf = crypto.getRandomValues(new Uint8Array(4));
  for (const b of buf) s += c[b % c.length];
  return s;
}

/* ---------- KaTeX ---------- */
function tex(el) {
  renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false });
  return el;
}
function mathEl(tag, html, cls) {
  const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = html; return tex(e);
}
function emWidth(html) { // anchura natural en "em" de una solución, para ajustar el tamaño de letra al ancho de casilla
  const m = $('#measure'); m.textContent = html; tex(m);
  const w = m.getBoundingClientRect().width / 16; m.textContent = ''; return Math.max(w, 0.5);
}

/* ---------- estado ---------- */
const S = { banks: [], bank: null, nivelesOn: new Set(), subOn: new Set(), game: null, cards: null, revealed: false, zoom: 2 };

/* ---------- pestañas ---------- */
function goto(tab) {
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $$('.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + tab));
  if (tab === 'cartones') renderCards();
  if (tab === 'bombo') renderBombo();
  if (tab === 'comprobar') renderCheckShell();
}
$$('#tabs button').forEach(b => b.onclick = () => goto(b.dataset.tab));
$$('[data-goto]').forEach(a => a.onclick = e => { e.preventDefault(); goto(a.dataset.goto); });

/* ---------- banco ---------- */
function normBank(raw, nombreArchivo) {
  const arr = Array.isArray(raw) ? raw : raw.problemas;
  if (!Array.isArray(arr) || !arr.length) throw new Error('El JSON no tiene una lista "problemas".');
  const problemas = arr.map((p, i) => {
    if (typeof p.enunciado !== 'string' || typeof p.solucion !== 'string') throw new Error(`Problema ${i + 1}: faltan "enunciado" o "solucion".`);
    return { id: i + 1, tema: p.tema || '', subtema: p.subtema || 'General', nivel: Number(p.nivel) || 1, enunciado: p.enunciado, solucion: p.solucion };
  });
  return { nombre: raw.nombre || nombreArchivo || 'Banco sin nombre', descripcion: raw.descripcion || '', problemas };
}
function loadBuiltIn() {
  S.banks = (window.BANCOS_INCLUIDOS || []).map(b => { try { return normBank(b, b.archivo); } catch (e) { console.error(e); return null; } }).filter(Boolean);
  const sel = $('#bank-select'); sel.innerHTML = '';
  S.banks.forEach((b, i) => sel.add(new Option(`${b.nombre} (${b.problemas.length})`, i)));
  if (S.banks.length) selectBank(0);
}
$('#bank-select').onchange = e => selectBank(+e.target.value);
$('#bank-file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const b = normBank(JSON.parse(await f.text()), f.name.replace(/\.json$/i, ''));
    S.banks.push(b); $('#bank-select').add(new Option(`${b.nombre} (${b.problemas.length}) — cargado`, S.banks.length - 1));
    $('#bank-select').value = S.banks.length - 1; selectBank(S.banks.length - 1);
  } catch (err) { alert('No se pudo leer el banco: ' + err.message); }
  e.target.value = '';
};
function selectBank(i) {
  S.bank = S.banks[i];
  S.nivelesOn = new Set(S.bank.problemas.map(p => p.nivel));
  S.subOn = new Set(S.bank.problemas.map(p => p.subtema));
  $('#bank-desc').textContent = S.bank.descripcion;
  renderFilters(); renderBankInfo();
}
function renderFilters() {
  const box = $('#filters'); box.innerHTML = '';
  const niveles = [...new Set(S.bank.problemas.map(p => p.nivel))].sort();
  const subs = [...new Set(S.bank.problemas.map(p => p.subtema))];
  const mk = (txt, on, fn) => { const l = document.createElement('label'); l.className = 'chip';
    const c = document.createElement('input'); c.type = 'checkbox'; c.checked = on; c.onchange = () => { fn(c.checked); renderBankInfo(); };
    l.append(c, txt); return l; };
  const g1 = document.createElement('span'); g1.append('Niveles: ');
  niveles.forEach(n => g1.append(mk('Nivel ' + n, S.nivelesOn.has(n), on => on ? S.nivelesOn.add(n) : S.nivelesOn.delete(n)), ' '));
  const g2 = document.createElement('span'); g2.append('Subtemas: ');
  subs.forEach(s => g2.append(mk(s, S.subOn.has(s), on => on ? S.subOn.add(s) : S.subOn.delete(s)), ' '));
  box.append(g1, g2);
}
function pool() { return S.bank ? S.bank.problemas.filter(p => S.nivelesOn.has(p.nivel) && S.subOn.has(p.subtema)) : []; }
const normSol = s => s.replace(/\\[dt]frac/g, '\\frac').replace(/\\[,;! ]/g, '').replace(/\s+/g, '');
function renderBankInfo() {
  const P = pool(), cells = (+$('#cfg-rows').value || 4) * (+$('#cfg-cols').value || 4);
  $('#bank-stats').innerHTML = `<b>${P.length}</b> problemas seleccionados de ${S.bank.problemas.length}. Un cartón de ${cells} casillas necesita al menos ${cells}; para que los cartones sean variados conviene tener ≥ ${Math.ceil(cells * 1.5)}.`;
  const w = $('#bank-warnings'); w.innerHTML = '';
  const seen = new Map(), dups = [];
  P.forEach(p => { const k = normSol(p.solucion); if (seen.has(k)) dups.push([seen.get(k), p]); else seen.set(k, p); });
  if (dups.length) w.innerHTML += `<div class="err">⚠ Soluciones repetidas (el bingo sería ambiguo): ${dups.map(([a, b]) => `nº ${a.id} y nº ${b.id}`).join('; ')}. Cambia alguno de esos problemas.</div>`;
  if (P.length < cells) w.innerHTML += `<div class="err">⚠ Con este filtro hay menos problemas (${P.length}) que casillas (${cells}).</div>`;
  const tb = $('#bank-table tbody'); tb.innerHTML = '';
  S.bank.problemas.forEach(p => {
    const tr = tb.insertRow(); tr.insertCell().textContent = p.id; tr.insertCell().textContent = p.nivel; tr.insertCell().textContent = p.subtema;
    tr.insertCell().textContent = p.enunciado; tr.insertCell().textContent = p.solucion; tex(tr);
    if (!(S.nivelesOn.has(p.nivel) && S.subOn.has(p.subtema))) tr.style.opacity = .35;
  });
}
['#cfg-rows', '#cfg-cols'].forEach(s => $(s).addEventListener('input', () => S.bank && renderBankInfo()));

/* ---------- partida ---------- */
const cardId = (g, k) => `${g.seed}-${String(k).padStart(2, '0')}`;
function genCards(g) {
  const ids = g.problemas.map(p => p.id), n = g.rows * g.cols, seen = new Set(), cards = [];
  for (let k = 1; k <= g.ncards; k++) {
    let cell, sig, t = 0;
    do { cell = shuffle(ids, rngFrom(`${g.seed}:card:${k}:${t}`)).slice(0, n); sig = cell.slice().sort((a, b) => a - b).join(','); t++; }
    while (seen.has(sig) && t < 30);
    seen.add(sig); cards.push(cell);
  }
  return cards;
}
function saveGame() { try { localStorage.setItem(LS_KEY, JSON.stringify(S.game)); } catch (e) { /* sin almacenamiento */ } }
function setGame(g) {
  S.game = g; S.cards = genCards(g); S.revealed = false; saveGame();
  const has = !!g; $('#btn-print-cards').disabled = !has; $('#btn-save-game').disabled = !has;
}
$('#btn-gen').onclick = () => {
  const P = pool(), rows = +$('#cfg-rows').value, cols = +$('#cfg-cols').value, n = +$('#cfg-n').value, cells = rows * cols;
  const msg = $('#gen-msg');
  if (!S.bank) return;
  if (!(rows >= 2 && cols >= 2 && n >= 1)) { msg.textContent = 'Revisa filas, columnas y nº de cartones.'; return; }
  if (P.length < cells) { msg.innerHTML = `<span class="err">Hay ${P.length} problemas y un cartón necesita ${cells}. Amplía el filtro del banco o reduce el tamaño.</span>`; return; }
  const dup = new Set(); for (const p of P) { const k = normSol(p.solucion); if (dup.has(k)) { msg.innerHTML = `<span class="err">Hay soluciones repetidas en el banco seleccionado (mira la pestaña 1).</span>`; return; } dup.add(k); }
  if (S.game && S.game.drawn > 0 && !confirm('Ya hay una partida empezada. ¿Descartarla y generar otra nueva?')) return;
  const g = { v: 1, seed: newSeed(), titulo: $('#cfg-titulo').value.trim() || 'Bingo de Mates', rows, cols, ncards: n, perPage: +$('#cfg-pp').value,
    banco: S.bank.nombre, problemas: P, only: $('#cfg-only').checked, order: [], drawn: 0 };
  const cards = genCards(g);
  const ids = g.only ? [...new Set(cards.flat())] : P.map(p => p.id);
  g.order = shuffle(ids, rngFrom(g.seed + ':bombo'));
  setGame(g); renderCards();
  msg.textContent = `Partida ${g.seed}: ${n} cartones de ${rows}×${cols}, bombo con ${g.order.length} problemas.` + (P.length < cells * 1.5 ? ' Aviso: con tan pocos problemas los cartones se parecerán mucho.' : '');
};
function cardEl(g, ids, k, byId) {
  const card = document.createElement('article'); card.className = 'card';
  card.style.setProperty('--fs', Math.max(0.95, 2.1 - 0.22 * Math.max(g.rows, g.cols)) + 'rem');
  const h = document.createElement('header');
  h.innerHTML = `<b></b><span class="who">Nombre:</span><span class="cid"></span>`;
  h.firstChild.textContent = g.titulo; h.lastChild.textContent = cardId(g, k);
  const grid = document.createElement('div'); grid.className = 'grid';
  grid.style.gridTemplateColumns = `repeat(${g.cols},1fr)`; grid.style.gridTemplateRows = `repeat(${g.rows},1fr)`;
  ids.forEach(id => {
    const p = byId[id], c = document.createElement('div'); c.className = 'cell';
    const s = mathEl('div', p.solucion, 'sol'); s.style.setProperty('--w', emWidth(p.solucion).toFixed(2));
    const n = document.createElement('div'); n.className = 'num'; n.textContent = 'nº';
    c.append(s, n); grid.append(c);
  });
  card.append(h, grid); return card;
}
/* Cada problema tiene un número fijo en la partida (su posición en el banco filtrado). El bombo saca bolas con esos números en orden aleatorio. */
const numOf = (g, id) => g.problemas.findIndex(p => p.id === id) + 1;
const byIdOf = g => Object.fromEntries(g.problemas.map(p => [p.id, p]));
function renderCards() {
  const area = $('#cards-area'); area.innerHTML = '';
  const g = S.game; if (!g) return;
  $('#btn-print-cards').disabled = false; $('#btn-save-game').disabled = false;
  const wrap = document.createElement('div'); wrap.className = 'cards'; wrap.style.setProperty('--pp', g.perPage);
  const by = byIdOf(g);
  S.cards.forEach((ids, i) => { const c = cardEl(g, ids, i + 1, by); if ((i + 1) % g.perPage === 0) c.classList.add('pgbreak'); wrap.append(c); });
  area.append(wrap);
}
function printArea(which) { document.body.dataset.print = which; window.print(); }
window.addEventListener('afterprint', () => delete document.body.dataset.print);
$('#btn-print-cards').onclick = () => { if (S.game) { $('#cards-area .cards')?.style.setProperty('--pp', S.game.perPage); printArea('cards'); } };
$('#cfg-pp').onchange = () => { if (S.game) { S.game.perPage = +$('#cfg-pp').value; saveGame(); renderCards(); } };
$('#btn-save-game').onclick = () => {
  const a = document.createElement('a'); a.download = `partida-${S.game.seed}.json`;
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S.game)], { type: 'application/json' })); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$('#game-file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const g = JSON.parse(await f.text());
    if (!g || g.v !== 1 || !Array.isArray(g.problemas) || !Array.isArray(g.order)) throw new Error('No es un archivo de partida de este programa.');
    setGame(g); syncCfg(); renderCards(); $('#gen-msg').textContent = `Partida ${g.seed} cargada (${g.drawn} problemas ya sacados).`;
  } catch (err) { alert('No se pudo cargar la partida: ' + err.message); }
  e.target.value = '';
};
function syncCfg() {
  const g = S.game; if (!g) return;
  $('#cfg-titulo').value = g.titulo; $('#cfg-rows').value = g.rows; $('#cfg-cols').value = g.cols; $('#cfg-n').value = g.ncards; $('#cfg-pp').value = g.perPage; $('#cfg-only').checked = g.only;
}

/* ---------- bombo ---------- */
const drawnIds = () => S.game.order.slice(0, S.game.drawn);
function renderBombo() {
  const g = S.game; $('#bombo-empty').hidden = !!g; $('#bombo-main').hidden = !g; if (!g) return;
  const by = byIdOf(g), cur = $('#current'); cur.innerHTML = '';
  cur.style.setProperty('--cfs', [1.4, 1.8, 2.4, 3.2, 4.2][S.zoom] + 'rem');
  $('#bombo-count').textContent = `Han salido ${g.drawn} de ${g.order.length} problemas · partida ${g.seed}`;
  $('#btn-draw').disabled = g.drawn >= g.order.length; $('#btn-undo').disabled = g.drawn === 0; $('#btn-reveal').disabled = g.drawn === 0;
  if (g.drawn === 0) cur.innerHTML = '<p class="muted">Pulsa «Sacar problema» para empezar.</p>';
  else {
    const p = by[g.order[g.drawn - 1]];
    const ball = document.createElement('div'); ball.className = 'ball'; ball.textContent = 'Nº ' + numOf(g, g.order[g.drawn - 1]);
    cur.append(ball, mathEl('div', p.enunciado, 'enun'));
    if (S.revealed) cur.append(mathEl('div', p.solucion, 'sol'));
  }
  if (g.drawn >= g.order.length && g.drawn > 0) cur.append(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Se acabaron los problemas del bombo.' }));
  $('#btn-reveal').textContent = S.revealed ? '🙈 Ocultar solución' : '👁 Mostrar solución';
  const showSol = $('#hist-sol').checked, hist = $('#history'); hist.innerHTML = '';
  for (let i = g.drawn; i >= 1; i--) {
    const p = by[g.order[i - 1]], li = document.createElement('li');
    const hn = document.createElement('b'); hn.className = 'hn'; hn.textContent = 'Nº ' + numOf(g, p.id); li.append(hn, mathEl('span', p.enunciado)); if (showSol) li.append(mathEl('span', p.solucion, 'hs')); hist.append(li);
  }
  renderKey();
}
function renderKey() {
  const g = S.game, by = byIdOf(g), k = $('#key-area');
  k.innerHTML = `<h2>${g.titulo} — clave del profesor (partida ${g.seed})</h2><table><thead><tr><th>Salida</th><th>Nº bola</th><th>Enunciado</th><th>Solución</th></tr></thead><tbody></tbody></table>`;
  const tb = $('tbody', k);
  g.order.forEach((id, i) => { const tr = tb.insertRow(); tr.insertCell().textContent = i + 1; tr.insertCell().textContent = numOf(g, id); tr.insertCell().textContent = by[id].enunciado; tr.insertCell().textContent = by[id].solucion; tex(tr); });
}
function draw() { const g = S.game; if (!g || g.drawn >= g.order.length) return; g.drawn++; S.revealed = false; saveGame(); renderBombo(); }
$('#btn-draw').onclick = draw;
$('#btn-reveal').onclick = () => { S.revealed = !S.revealed; renderBombo(); };
$('#btn-undo').onclick = () => { if (S.game.drawn > 0) { S.game.drawn--; S.revealed = false; saveGame(); renderBombo(); } };
$('#btn-reset').onclick = () => {
  if (!S.game.drawn || !confirm('¿Reiniciar el bombo? Se vacían los problemas ya sacados (los cartones no cambian).')) return;
  const g = S.game; g.drawn = 0; g.order = shuffle(g.order, rngFrom(g.seed + ':bombo:' + Date.now())); S.revealed = false; saveGame(); renderBombo();
};
$('#btn-fs').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
$('#z-plus').onclick = () => { S.zoom = Math.min(4, S.zoom + 1); renderBombo(); };
$('#z-minus').onclick = () => { S.zoom = Math.max(0, S.zoom - 1); renderBombo(); };
$('#hist-sol').onchange = renderBombo;
$('#btn-print-key').onclick = () => printArea('key');
$('#btn-open-bombo').onclick = () => {
  const url = 'bombo.html?v=5';
  let w = null;
  try { w = window.open(url, 'bingoBombo', `popup,width=${screen.availWidth},height=${screen.availHeight},left=0,top=0`); } catch (e) { w = null; }
  if (!w) { try { w = window.open(url, '_blank'); } catch (e) { w = null; } }
  if (!w) { saveGame(); location.href = url; } // último recurso: misma pestaña (la partida va por localStorage)
  else { try { w.focus(); } catch (e) { /* nada */ } }
};
// La ventana del bombo animado comparte la partida con esta página
window.BingoHost = { getGame: () => S.game, save: () => saveGame(), refresh: () => { S.revealed = false; if ($('#tab-bombo').classList.contains('on')) renderBombo(); } };
window.addEventListener('storage', e => { // por si el bombo se abre sin esta ventana como origen
  if (e.key !== LS_KEY || !e.newValue) return;
  try { const g = JSON.parse(e.newValue); if (g && g.v === 1) { S.game = g; S.cards = genCards(g); if ($('#tab-bombo').classList.contains('on')) renderBombo(); } } catch (err) { /* nada */ }
});
document.addEventListener('keydown', e => {
  if (e.code !== 'Space' || !$('#tab-bombo').classList.contains('on') || !S.game) return;
  if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(document.activeElement.tagName)) return;
  e.preventDefault(); draw();
});

/* ---------- comprobar ---------- */
function renderCheckShell() { $('#check-empty').hidden = !!S.game; $('#check-main').hidden = !S.game; }
function parseCardCode(txt) {
  const m = txt.trim().toUpperCase().match(/^(?:([A-Z0-9]{4})\s*[-\s]\s*)?0*(\d{1,3})$/); return m ? { seed: m[1], k: +m[2] } : null;
}
function check() {
  const g = S.game, out = $('#check-result'); out.innerHTML = '';
  const c = parseCardCode($('#check-id').value);
  if (!c) { out.innerHTML = '<div class="warn">Escribe el nº del cartón (p. ej. 7) o el código completo (p. ej. ' + g.seed + '-07).</div>'; return; }
  if (c.seed && c.seed !== g.seed) { out.innerHTML = `<div class="err">Ese cartón es de otra partida (${c.seed}); la partida actual es ${g.seed}.</div>`; return; }
  if (c.k < 1 || c.k > g.ncards) { out.innerHTML = `<div class="err">Hay cartones del 1 al ${g.ncards}.</div>`; return; }
  const ids = S.cards[c.k - 1], by = byIdOf(g), pos = new Map(drawnIds().map((id, i) => [id, i + 1]));
  const grid = document.createElement('div'); grid.className = 'grid';
  grid.style.gridTemplateColumns = `repeat(${g.cols},1fr)`; grid.style.gridTemplateRows = `repeat(${g.rows},1fr)`;
  let hits = 0; const rowFull = [];
  for (let r = 0; r < g.rows; r++) {
    let full = true;
    for (let q = 0; q < g.cols; q++) {
      const id = ids[r * g.cols + q], n = pos.get(id), cell = document.createElement('div');
      cell.className = 'cell ccell ' + (n ? 'hit' : 'miss');
      const s = mathEl('div', by[id].solucion, 'sol'); s.style.setProperty('--w', emWidth(by[id].solucion).toFixed(2));
      const b = document.createElement('div'); b.className = 'ball'; b.textContent = n ? `Nº ${numOf(g, id)} · salió (${n}.º)` : `Nº ${numOf(g, id)} · aún no ha salido`;
      cell.append(s, b); grid.append(cell); if (n) hits++; else full = false;
    }
    rowFull.push(full);
  }
  $$('.cell', grid).forEach((cell, i) => { if (rowFull[Math.floor(i / g.cols)]) cell.classList.add('rowok'); });
  const total = ids.length, line = rowFull.some(Boolean), bingo = hits === total;
  const v = document.createElement('div'); v.className = 'verdict ' + (bingo || line ? 'ok' : 'no');
  v.textContent = bingo ? '✅ ¡BINGO correcto!' : line ? `✅ Línea correcta (${rowFull.filter(Boolean).length} fila/s completa/s)` : `❌ Todavía no hay línea (han salido ${hits} de ${total})`;
  const card = document.createElement('article'); card.className = 'card'; card.style.setProperty('--fs', '1.3rem');
  card.innerHTML = `<header><b></b><span class="cid"></span></header>`; card.firstChild.firstChild.textContent = g.titulo; card.firstChild.lastChild.textContent = cardId(g, c.k);
  card.append(grid); out.append(v, card);
}
$('#btn-check').onclick = check;
$('#check-id').addEventListener('keydown', e => { if (e.key === 'Enter') check(); });

/* ---------- arranque ---------- */
(function init() {
  loadBuiltIn();
  try { const raw = localStorage.getItem(LS_KEY); if (raw) { const g = JSON.parse(raw); if (g && g.v === 1 && g.problemas && g.order) { setGame(g); syncCfg(); $('#gen-msg').textContent = `Partida ${g.seed} recuperada (${g.drawn} problemas ya sacados).`; } } } catch (e) { /* nada */ }
  if (!S.banks.length) $('#bank-desc').textContent = 'No hay bancos incluidos: carga un JSON.';
})();
