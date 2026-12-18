'use strict';
/* Bombo animado a pantalla completa. Comparte la partida con la ventana principal (window.opener.BingoHost)
   o, si se abre suelto, a través de localStorage. */
const $ = s => document.querySelector(s);
const LS_KEY = 'bingo-mates-partida-v1';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPIN_T = REDUCED ? 300 : 2600;   // ms girando

/* ---------- partida ---------- */
function getHost() { try { return window.opener && !window.opener.closed && window.opener.BingoHost ? window.opener.BingoHost : null; } catch (e) { return null; } }
function loadLS() { try { return JSON.parse(localStorage.getItem(LS_KEY)); } catch (e) { return null; } }
let g = (getHost() && getHost().getGame()) || loadLS();
function persist() {
  const h = getHost();
  if (h) { try { h.save(); h.refresh(); return; } catch (e) { /* cae a localStorage */ } }
  try { localStorage.setItem(LS_KEY, JSON.stringify(g)); } catch (e) { /* nada */ }
}
const by = {}; if (g) g.problemas.forEach(p => { by[p.id] = p; });
const N = g ? g.order.length : 0;
const probAt = k => by[g.order[k - 1]];
const numOf = id => g.problemas.findIndex(p => p.id === id) + 1;   // nº fijo del problema = nº de la bola
const numAt = k => numOf(g.order[k - 1]);

function tex(el) { renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false }); return el; }

/* ---------- audio (todo sintetizado) ---------- */
let AC = null, muted = false, OUT = null;
function ensureAudio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && !OUT) { OUT = AC.createGain(); OUT.gain.value = 1.0; const c = AC.createDynamicsCompressor(); OUT.connect(c); c.connect(AC.destination); }
  if (AC && AC.state === 'suspended') AC.resume();
}
const dest = () => OUT || AC.destination;
function noiseBuf(sec, decay) {
  const len = Math.floor(AC.sampleRate * sec), b = AC.createBuffer(1, len, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * decay)); return b;
}
function drumroll(durMs) {
  if (!AC || muted) return; const dur = durMs / 1000, t0 = AC.currentTime + 0.03, hit = noiseBuf(0.1, 0.22);
  let t = 0;
  while (t < dur) {
    const p = t / dur, s = AC.createBufferSource(); s.buffer = hit;
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 900; f.Q.value = 0.35;
    const v = AC.createGain(); v.gain.value = (0.6 + 1.4 * p * p) * (0.8 + Math.random() * 0.4);
    s.connect(f); f.connect(v); v.connect(dest()); s.start(t0 + t);
    t += 1 / (13 + 30 * p);
  }
  const o = AC.createOscillator(), og = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(130, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + dur);
  og.gain.setValueAtTime(0.0001, t0); og.gain.linearRampToValueAtTime(0.7, t0 + dur * 0.9); og.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.12);
  o.connect(og); og.connect(dest()); o.start(t0); o.stop(t0 + dur + 0.15);
  setTimeout(crash, durMs);
}
function crash() {
  if (!AC || muted) return; const t = AC.currentTime;
  const s = AC.createBufferSource(); s.buffer = noiseBuf(1.0, 0.3);
  const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3500;
  const v = AC.createGain(); v.gain.value = 0.6; s.connect(f); f.connect(v); v.connect(dest()); s.start(t);
  [659, 880, 1319].forEach((fr, i) => { const o = AC.createOscillator(), og = AC.createGain(); o.type = 'triangle'; o.frequency.value = fr;
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.14, t + 0.02); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 + i * 0.1);
    o.connect(og); og.connect(dest()); o.start(t + i * 0.04); o.stop(t + 1.2); });
}

/* ---------- el bombo (canvas) ---------- */
const cv = $('#drum'), ctx = cv.getContext('2d');
let W = 0, H = 0, R = 0, cx = 0, cy = 0, br = 0;
const IDLE_W = 0.35, SPIN_W = 2.3, MAXBALLS = 26;
let omega = IDLE_W, omegaT = IDLE_W, ang = 0, kicking = false, balls = [], lastT = 0, kickAcc = 0;
const COLORS = ['#e03131', '#1971c2', '#2f9e44', '#f08c00', '#9c36b5', '#0c8599', '#d6336c', '#5f3dc4'];
function resize() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(200, r.width); H = Math.max(200, r.height); cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const oldR = R; R = Math.min(W * 0.36, H * 0.40); cx = W * 0.42; cy = H * 0.45; br = R * 0.115;
  if (oldR && balls.length) balls.forEach(b => { b.x = cx + (b.x - cx) * R / oldR; b.y = cy + (b.y - cy) * R / oldR; });
}
window.addEventListener('resize', resize);
function newBall(n, top) {
  const a = Math.random() * Math.PI * 2, d = Math.random() * R * 0.5;
  return { x: cx + Math.cos(a) * d, y: top ? cy - R * 0.6 : cy + Math.abs(Math.sin(a)) * d * 0.9, vx: (Math.random() - .5) * R, vy: 0, n, c: COLORS[Math.floor(Math.random() * COLORS.length)], rot: Math.random() * 6 };
}
function syncBalls(target) {
  const used = new Set(balls.map(b => b.n));
  const left = g ? g.order.slice(Math.max(0, g.drawn - (busy ? 1 : 0))).map(numOf) : [];
  const pickLabel = () => { const free = left.filter(n => !used.has(n)); const n = free.length ? free[Math.floor(Math.random() * free.length)] : 0; used.add(n); return n; };
  while (balls.filter(b => !b.exit).length < target) balls.push(newBall(pickLabel(), balls.length > 0));
  while (balls.filter(b => !b.exit).length > target) { const i = balls.findIndex(b => !b.exit); balls.splice(i, 1); }
}
function physics(dt) {
  omega += (omegaT - omega) * Math.min(1, dt * 2.5); ang += omega * dt;
  const G = R * 5.2;
  if (kicking) { kickAcc += dt; if (kickAcc > 0.1) { kickAcc = 0; const b = balls[Math.floor(Math.random() * balls.length)]; if (b && !b.exit) { b.vy -= R * (2 + Math.random() * 2.5); b.vx += (Math.random() - .5) * R * 3; } } }
  for (const b of balls) {
    if (b.exit) continue;
    b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vx * dt / br;
    const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy) || 1, lim = R - br - R * 0.04;
    if (d > lim) {
      const nx = dx / d, ny = dy / d; b.x = cx + nx * lim; b.y = cy + ny * lim;
      const vn = b.vx * nx + b.vy * ny; if (vn > 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; }
      const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, k = Math.min(1, dt * 5) * 0.55;
      b.vx += (omega * R * 0.8 - vt) * k * tx; b.vy += (omega * R * 0.8 - vt) * k * ty;
    }
    b.vx *= 0.9985; b.vy *= 0.9985;
  }
  for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
    const a = balls[i], c = balls[j]; if (a.exit || c.exit) continue;
    const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), m = 2 * br;
    if (d > 0 && d < m) {
      const nx = dx / d, ny = dy / d, o = (m - d) / 2; a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o;
      const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
      if (rv < 0) { const j2 = -rv * 0.9; a.vx -= j2 * nx; a.vy -= j2 * ny; c.vx += j2 * nx; c.vy += j2 * ny; }
    }
  }
  // bola que sale por el tubo
  for (const b of balls) if (b.exit) {
    const e = b.exit; e.t += dt;
    const P = exitPoints();
    if (e.t < e.d1) { const u = ease(e.t / e.d1); b.x = e.fx + (P.mouth.x - e.fx) * u; b.y = e.fy + (P.mouth.y - e.fy) * u; }
    else if (e.t < e.d1 + e.d2) { const u = (e.t - e.d1) / e.d2; b.x = P.mouth.x + (P.end.x - P.mouth.x) * u; b.y = P.mouth.y + (P.end.y - P.mouth.y) * u * u; }
    else if (!e.done) { e.done = true; e.resolve({ x: b.x, y: b.y }); }
  }
}
const ease = u => u * u * (3 - 2 * u);
function exitPoints() {
  const a = 0.5; // ángulo del orificio (abajo a la derecha)
  const mouth = { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R };
  return { mouth, end: { x: mouth.x + R * 0.42, y: mouth.y + R * 0.30 } };
}
function ballFace(b, x, y, r, rot) {
  const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, b.c); gr.addColorStop(1, '#000a');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
  ctx.fillStyle = '#fffe'; ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.font = `800 ${Math.round(r * 0.72)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(b.n), 0, r * 0.04); ctx.restore();
}
function paint() {
  ctx.clearRect(0, 0, W, H);
  // peana
  ctx.fillStyle = '#0006'; ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.18, R * 0.85, R * 0.1, 0, 0, 7); ctx.fill();
  const lg = ctx.createLinearGradient(0, cy + R * 0.7, 0, cy + R * 1.18); lg.addColorStop(0, '#8d6e1f'); lg.addColorStop(1, '#3d2e08');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(cx - R * 0.12, cy + R * 0.9); ctx.lineTo(cx + R * 0.12, cy + R * 0.9); ctx.lineTo(cx + R * 0.55, cy + R * 1.17); ctx.lineTo(cx - R * 0.55, cy + R * 1.17); ctx.closePath(); ctx.fill();
  // tubo de salida
  const P = exitPoints(); ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b5410'; ctx.lineWidth = br * 2.5; ctx.beginPath(); ctx.moveTo(P.mouth.x, P.mouth.y); ctx.lineTo(P.end.x, P.end.y); ctx.stroke();
  ctx.strokeStyle = '#2a1f04'; ctx.lineWidth = br * 1.9; ctx.beginPath(); ctx.moveTo(P.mouth.x, P.mouth.y); ctx.lineTo(P.end.x, P.end.y); ctx.stroke();
  // cristal
  const gl = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
  gl.addColorStop(0, '#ffffff30'); gl.addColorStop(1, '#8fa0ff12'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
  // bolas (las que salen, encima del aro)
  for (const b of balls) if (!b.exit) ballFace(b, b.x, b.y, br, b.rot);
  // jaula: radios y aro interior girando
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.strokeStyle = '#f5c54299'; ctx.lineWidth = Math.max(2, R * 0.018);
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * Math.cos(i * Math.PI / 4), R * Math.sin(i * Math.PI / 4)); ctx.stroke(); }
  ctx.strokeStyle = '#f5c54266'; ctx.beginPath(); ctx.arc(0, 0, R * 0.55, 0, 7); ctx.stroke();
  ctx.restore();
  // aro dorado fijo
  const rg = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R); rg.addColorStop(0, '#ffe58a'); rg.addColorStop(0.5, '#b8860b'); rg.addColorStop(1, '#ffe58a');
  ctx.strokeStyle = rg; ctx.lineWidth = R * 0.075; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
  // buje y manivela
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, R * 0.08, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.strokeStyle = '#8d6e1f'; ctx.lineWidth = R * 0.05; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * 0.3, 0); ctx.stroke();
  ctx.fillStyle = '#e03131'; ctx.beginPath(); ctx.arc(R * 0.3, 0, R * 0.055, 0, 7); ctx.fill(); ctx.restore();
  // bolas que salen (por delante de todo)
  for (const b of balls) if (b.exit) ballFace(b, b.x, b.y, br * 1.05, 0);
}
function loop(t) {
  const dt = Math.min(0.033, ((t - lastT) / 1000) || 0.016); lastT = t;
  if (W) { physics(dt); paint(); }
  requestAnimationFrame(loop);
}

/* ---------- UI / estado ---------- */
let busy = false, shown = 0, revealed = false, zoom = 1;
const card = $('#card');
function setZoom(z) { zoom = Math.min(1.8, Math.max(0.6, z)); document.documentElement.style.setProperty('--pf', zoom); }
function updateHud() {
  $('#title').textContent = '🎱 ' + (g.titulo || 'Bingo');
  $('#count').textContent = `${g.drawn} / ${N}`; $('#bar').style.width = (N ? 100 * g.drawn / N : 0) + '%';
  $('#b-draw').disabled = busy || g.drawn >= N; $('#b-undo').disabled = busy || g.drawn === 0; $('#b-reveal').disabled = busy || !shown;
  $('#b-reveal').firstChild.textContent = revealed ? '🙈 Ocultar ' : '👁 Solución ';
  $('#end').hidden = !(g.drawn >= N && N > 0 && !busy);
  $('#waiting').hidden = !(g.drawn === 0 && !busy);
}
function fillCard(k) {
  const p = probAt(k); $('#badge').textContent = 'Nº ' + numAt(k);
  const e = $('#enun'); e.textContent = p.enunciado; tex(e);
  const s = $('#sol'); s.textContent = p.solucion; tex(s); s.hidden = !revealed;
}
function listItem(k, isNew) {
  const p = probAt(k), li = document.createElement('li'); if (isNew) li.className = 'new'; 
  const n = document.createElement('span'); n.className = 'n'; n.textContent = numAt(k);
  const t = document.createElement('div'); t.className = 't';
  const a = document.createElement('div'); a.textContent = p.enunciado; const s = document.createElement('div'); s.className = 's'; s.textContent = p.solucion;
  t.append(a, s); li.append(n, t); tex(li); return li;
}
function renderAll() {
  shown = g.drawn || 0; revealed = false;
  $('#card').hidden = !shown; if (shown) fillCard(shown);
  const ol = $('#list'); ol.innerHTML = ''; for (let k = g.drawn - 1; k >= 1; k--) ol.append(listItem(k, false));
  syncBalls(Math.min(MAXBALLS, N - g.drawn)); updateHud();
}
async function sendCardToRegistry() {
  const k = shown; if (!k) return;
  const from = card.getBoundingClientRect(), to = $('#reg-top').getBoundingClientRect(), list = $('#list').getBoundingClientRect();
  const sc = Math.max(0.12, Math.min(0.35, list.width / from.width));
  const dx = (list.left + list.width / 2) - (from.left + from.width / 2), dy = (to.top + 20) - (from.top + from.height / 2);
  if (!REDUCED) await card.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 40}px) scale(${(1 + sc) / 2}) rotate(-4deg)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(${sc})`, opacity: 0.15 }], { duration: 700, easing: 'cubic-bezier(.5,0,.3,1)' }).finished.catch(() => { });
  card.hidden = true; shown = 0; revealed = false;
  $('#list').prepend(listItem(k, true));
}
function flyBall(k, from) {
  return new Promise(res => {
    const r = cv.getBoundingClientRect(), size = br * 2.1, st = $('#stage').getBoundingClientRect();
    const el = document.createElement('div'); el.className = 'flyball'; el.textContent = numAt(k); el.style.fontSize = size * 0.5 + 'px';
    el.style.width = el.style.height = size + 'px'; el.style.left = (r.left + from.x - size / 2) + 'px'; el.style.top = (r.top + from.y - size / 2) + 'px';
    document.body.append(el);
    const tx = st.left + st.width / 2 - (r.left + from.x), ty = st.top + st.height * 0.38 - (r.top + from.y), bigS = Math.max(2.5, Math.min(5, st.width / size / 5));
    if (REDUCED) { el.remove(); res(); return; }
    const an = el.animate([
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${tx * 0.45}px,${ty * 0.45 + 70}px) scale(${bigS * 0.55})`, offset: 0.45 },
      { transform: `translate(${tx}px,${ty}px) scale(${bigS})` }], { duration: 850, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' });
    an.finished.then(() => { el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).finished.then(() => el.remove()); res(); }).catch(() => { el.remove(); res(); });
  });
}
async function draw() {
  if (busy || !g || g.drawn >= N) return; busy = true; ensureAudio(); updateHud();
  const prev = shown ? sendCardToRegistry() : Promise.resolve();
  $('#waiting').hidden = true; $('#end').hidden = true;
  g.drawn++; const k = g.drawn; persist();
  $('#spinning').hidden = false; omegaT = SPIN_W; kicking = true; drumroll(SPIN_T);
  await Promise.all([prev, sleep(SPIN_T)]);
  kicking = false; omegaT = IDLE_W;
  // elegir una bola, rotularla y sacarla por el tubo
  const cand = balls.filter(b => !b.exit); let b = cand.sort((a, c) => (c.x + c.y) - (a.x + a.y))[0];
  if (!b) { b = newBall(k, false); balls.push(b); }
  const num = numAt(k), other = balls.find(o => o !== b && o.n === num); if (other) other.n = b.n; b.n = num; const from = await new Promise(resolve => { b.exit = { t: 0, d1: REDUCED ? 0.01 : 0.45, d2: REDUCED ? 0.01 : 0.4, fx: b.x, fy: b.y, resolve }; });
  balls.splice(balls.indexOf(b), 1); syncBalls(Math.min(MAXBALLS, N - g.drawn));
  await flyBall(k, from);
  $('#spinning').hidden = true; revealed = false; fillCard(k); card.hidden = false; shown = k;
  card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  busy = false; updateHud();
}
function undo() {
  if (busy || !g.drawn) return; g.drawn--; persist(); renderAll();
}
function reveal() { if (busy || !shown) return; revealed = !revealed; $('#sol').hidden = !revealed; updateHud(); }
function toggleSound() { muted = !muted; $('#b-sound').textContent = muted ? '🔇' : '🔊'; if (!muted) { ensureAudio(); drumroll(700); } }
function fs() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); }

/* ---------- arranque ---------- */
function start() {
  if (!g || !g.order) {
    $('#intro-title').textContent = 'No hay partida'; $('#intro-sub').textContent = 'Genera los cartones en la ventana principal y vuelve a abrir el bombo.'; $('#intro-go').hidden = true; return;
  }
  $('#intro-title').textContent = g.titulo || 'Bingo'; $('#intro-sub').textContent = `Partida ${g.seed} · ${N} problemas en el bombo` + (g.drawn ? ` · ya han salido ${g.drawn}` : '');
  resize(); renderAll();
  $('#intro-go').onclick = () => { ensureAudio(); drumroll(600); fs(); $('#intro').classList.add('gone'); setTimeout(resize, 400); };
  $('#b-draw').onclick = draw; $('#b-undo').onclick = undo; $('#b-reveal').onclick = reveal; $('#b-sound').onclick = toggleSound;
  $('#b-plus').onclick = () => setZoom(zoom + 0.15); $('#b-minus').onclick = () => setZoom(zoom - 0.15); $('#b-fs').onclick = fs;
  $('#b-close').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); window.close(); setTimeout(() => { location.href = 'index.html'; }, 150); };
  $('#reg-sol').onchange = e => $('#registry').classList.toggle('showsol', e.target.checked);
  document.addEventListener('keydown', e => {
    if ($('#intro:not(.gone)')) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); $('#intro-go').click(); } return; }
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); draw(); }
    else if (e.key === 'r' || e.key === 'R') reveal(); else if (e.key === 'u' || e.key === 'U') undo();
    else if (e.key === 'm' || e.key === 'M') toggleSound(); else if (e.key === 'f' || e.key === 'F') fs();
    else if (e.key === '+') setZoom(zoom + 0.15); else if (e.key === '-') setZoom(zoom - 0.15);
  });
  document.addEventListener('fullscreenchange', () => setTimeout(resize, 200));
  requestAnimationFrame(loop);
}
start();
