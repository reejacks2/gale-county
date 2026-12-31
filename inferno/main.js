// The page around the game: input, the reader, captions, sound and menus.
{
const $ = i => document.getElementById(i), clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const S = (() => { try { return JSON.parse(localStorage.getItem('inferno') || '{}'); } catch { return {}; } })();
const keep = () => { try { localStorage.setItem('inferno', JSON.stringify(S)); } catch {} };
S.at ||= 1; S.far ||= 1; S.voice ??= 1; S.sound ??= 1; S.cap ??= 1; S.fine ??= 0; S.lead ??= 0;
let D, canto = 0, live = false, paused = false, line = -1, done = [], near = -1, finished = false, cardT = 0;
const keys = new Set(), I = { mx: 0, my: 0, lx: 0, ly: 0, act: false, run: false, auto: false, prog: 0 };

// ---- the teller: one passage at a time, each begun by what happens ----
const voice = new Audio(); voice.preload = 'auto'; let clock = 0, silent = false, cur = null, queue = [], told = new Set(), rest = 0;
const story = () => D.s[canto];
function loadVoice(n) { silent = !D.s[n]?.audio; if (silent) return; const u = `audio/s${String(n).padStart(2, '0')}.mp3`; if (voice.dataset.u !== u) { voice.dataset.u = u; voice.src = u; } }
voice.onerror = () => { if (voice.dataset.u) { silent = true; if (cur !== null) clock = Math.max(clock, story().s[cur].a); } };
function tell(i) { if (told.has(i) || !story().s[i]) return; told.add(i); queue.push(i); }
function begins(i) { cur = i; line = -1; const s = story().s[i]; clock = s.a; if (silent) return; voice.muted = !S.voice; const go = () => { voice.currentTime = s.a; if (!paused) voice.play().catch(() => { silent = true; }); }; if (voice.readyState) go(); else voice.addEventListener('loadedmetadata', () => { if (cur === i) go(); }, { once: true }); }
function hush() { cur = null; queue = []; line = -1; rest = 0; voice.pause(); $('cap').className = ''; }
function telling(dt) { if (cur === null) { rest -= dt; if (queue.length && rest <= 0) begins(queue.shift()); return; }
  const s = story().s[cur]; if (silent) clock += dt; else { const t = voice.currentTime; if (!voice.seeking && voice.readyState > 1 && t >= s.a - .3) clock = t; if (voice.ended) clock = s.b; }
  if (clock >= s.b) { cur = null; rest = .5; if (!silent) voice.pause(); $('cap').className = ''; line = -1; return; }
  let k = 0; while (k + 1 < s.c.length && s.c[k + 1][0] <= clock + .06) k++; if (k !== line) { line = k; $('cap').textContent = s.c[k][1]; } $('cap').className = S.cap ? 'on' : ''; }
const readDone = () => cur === null && !queue.length && rest <= 0;

// ---- sound: five beds synthesised in Blood, mixed per canto ----
let ac, beds = [], master, fx;
async function sound() { if (ac) { ac.resume(); return; } ac = new (window.AudioContext || webkitAudioContext)(); master = ac.createGain(); master.gain.value = S.sound ? .5 : 0; master.connect(ac.destination); fx = ac.createGain(); fx.gain.value = .5; fx.connect(master);
  try { const n = ac.createConvolver(), L = ac.sampleRate * 2.4 | 0, b = ac.createBuffer(2, L, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.4); } n.buffer = b; const w = ac.createGain(), src = ac.createMediaElementSource(voice), dry = ac.createGain(); w.gain.value = .16; dry.gain.value = 1.15; src.connect(dry); dry.connect(ac.destination); src.connect(n); n.connect(w); w.connect(ac.destination); fx.connect(n); } catch {}
  for (let k = 0; k < 5; k++) { await new Promise(r => setTimeout(r, 160)); const d = CORE.sound(k), b = ac.createBuffer(1, d.length, 22050); b.copyToChannel(d, 0); const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const g = ac.createGain(); g.gain.value = 0; s.connect(g); g.connect(master); s.start(); beds[k] = g; } mix(); }
function mix() { if (!canto) return; const b = D.c[canto - 1].b; beds.forEach((g, i) => g.gain.setTargetAtTime(b[i] * [.55, .6, .55, .5, .45][i], ac.currentTime, 1.6)); }
function thud(f, len, v, noise) { if (!ac || !S.sound) return; const t = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); g.connect(fx);
  if (noise) { const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = f; s.buffer = b; s.connect(q); q.connect(g); s.start(); }
  else { const o = ac.createOscillator(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + len); o.connect(g); o.start(); o.stop(t + len); } }
const bell = () => [220, 329.6, 440, 554.4].forEach((f, i) => { if (!ac || !S.sound) return; const t = ac.currentTime + i * .02, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * (1 + i * .0015); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11 / (i + 1), t + .03); g.gain.exponentialRampToValueAtTime(.0006, t + 3.6 - i * .5); o.connect(g); g.connect(fx); o.start(t); o.stop(t + 3.7); });

// ---- world ----
let cib = null, X;
function enter(n) { canto = n; S.at = n; S.far = Math.max(S.far, n); keep(); const c = D.c[n - 1], k = $('card'); k.classList.remove('off', 'sheer'); k.children[0].textContent = 'Canto ' + c.r; k.children[1].textContent = c.n; k.children[2].textContent = c.p; live = false; $('say').className = ''; hush(); told = new Set();
  setTimeout(() => { GFX.load(n, CORE.enter(n)); done = c.q.map(() => false); finished = false; near = -1; gone = false; $('where').innerHTML = ''; $('where').append('Canto ' + c.r, Object.assign(document.createElement('span'), { textContent: c.n })); live = true; last = 0; if (ac) mix(); loadVoice(n); rest = 1.6; tell(0);
    setTimeout(() => k.classList.add('sheer'), 500); clearTimeout(cardT); cardT = setTimeout(() => { k.classList.add('off'); tip(c.h, 9000); }, 5200); }, 750); }
let tipT; function tip(s, ms = 6000) { const t = $('tip'); t.textContent = s; t.style.opacity = 1; clearTimeout(tipT); tipT = setTimeout(() => t.style.opacity = 0, ms); }
let sayT; function name(s) { const e = $('say'); e.textContent = s; e.className = 'on'; clearTimeout(sayT); sayT = setTimeout(() => e.className = '', 3400); }
let gone = false;
function events(F) { const ev = F[16] | 0, i = F[17] | 0, c = D.c[canto - 1];
  if (ev & 16) { name(c.q[i][1]); bell(); tell(i + 1); }
  if (ev & 1 && !done[i]) { done[i] = true; if (!(ev & 32)) { name(c.q[i][1]); bell(); } tell(i + 1); if (done.every(Boolean)) { tell(done.length + 1); setTimeout(() => tip(canto === 34 ? 'Walk out, and look up.' : 'The way down is open. Follow the light.', 7000), 3000); } }
  if (ev & 8 && F[12] > .3) { if (!events.h || performance.now() - events.h > 500) { events.h = performance.now(); thud(140, .5, .5, true); thud(70, .4, .5); navigator.vibrate?.(30); } }
  if (ev & 4) { tip('Your courage gave out. You wake where you were last safe.', 5000); thud(55, 1.6, .7); }
  if (ev & 2 && !gone) { gone = true; if (canto < 34) enter(canto + 1); else ending(); }
  const n = F[18] | 0; if (n !== near) { near = n; const a = $('act'); if (n < 0) a.className = ''; else { const q = n > 90 ? [canto === 34 ? 'See the stars' : 'Descend'] : c.q[n]; a.replaceChildren(q[0]); a.className = 'on'; } }
  $('will').firstChild.style.transform = `scaleX(${Math.max(F[11], 0)})`; $('will').style.opacity = F[11] < .97 ? 1 : 0; }
function ending() { live = false; const k = $('card'); k.classList.remove('off'); k.classList.add('sheer'); k.children[0].textContent = 'Here ends the Inferno'; k.children[1].textContent = 'The stars'; k.children[2].textContent = 'Thank you for walking with me.'; S.at = 1; keep(); setTimeout(() => { $('title').hidden = false; $('hud').hidden = true; k.classList.add('off'); }, 12000); live = true; }
let calm = 0, last = 0, q = .85, slow = 0, step = 0, cost = 22, hold = 0;
function frame(t) { requestAnimationFrame(frame); if (!live || paused || document.hidden) { last = 0; return; } const dt = last ? Math.min((t - last) / 1000, .06) : .016; if (last && t - last < 900) { cost += ((t - last) - cost) * .12; } last = t;
  // Find the sharpest picture this machine can keep moving. A covered window is slowed by the browser, not by us, so gaps that long don't count.
  if (++step > hold) { const top = Math.min(S.fine ? 2.4 : 1.75, devicePixelRatio || 1); q = Math.min(q, top); if (cost > 27 && q > .5) { q = Math.max(q * Math.max(Math.sqrt(22 / cost), .75), .5); hold = step + 30; } else if (cost < 18.5 && q < top) { q = Math.min(q * 1.07, top); hold = step + 90; } GFX.eco = cost > 24 || q < .8; }
  const cw = innerWidth, ch = innerHeight, lim = Math.sqrt((S.fine ? 2.6e6 : Math.min(cw, ch) < 600 ? 1.0e6 : 1.6e6) / (cw * ch)); GFX.size(cw, ch, Math.min(q, devicePixelRatio || 1, lim));
  input(dt);
  I.auto = !!S.lead && $('title').hidden; I.prog = 0;
  if (I.auto && near >= 0 && readDone()) { if ((calm += dt) > .9) { I.act = true; calm = 0; } } else calm = 0;
  const r = CORE.tick(dt, I); I.act = false; I.lx = I.ly = 0; if (r.X.cib) cib = r.X.cib; if (canto === 3) for (let i = 0; i < r.batch.length; i += 4) if (r.batch[i] % 100 === 35) { const o = r.batch[i + 1] * 16; GFX.gate = [r.inst[o], r.inst[o + 1] + 7.72, r.inst[o + 2] + 1.2]; }
  GFX.draw(r.F, r.inst, r.batch, r.X); if ($('title').hidden) { events(r.F); telling(dt); } foot(r.F, dt); }
let fp = 0; function foot(F) { const s = Math.hypot(F[8] - (foot.x || F[8]), F[10] - (foot.z || F[10])); foot.x = F[8]; foot.z = F[10]; if (F[19] || s > 1) return; fp += s; if (fp > .82) { fp = 0; thud(canto >= 32 ? 2600 : 900, .11, .09 + Math.random() * .05, true); } }

// ---- input ----
const pts = new Map(); let stickId = null, sx = 0, sy = 0;
const cv = $('c'); cv.addEventListener('pointerdown', e => { if (!$('title').hidden) return; cv.setPointerCapture(e.pointerId); const left = e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .3; pts.set(e.pointerId, [e.clientX, e.clientY]); if (left && stickId === null) { stickId = e.pointerId; sx = e.clientX; sy = e.clientY; const s = $('stick'); s.style.left = sx + 'px'; s.style.top = sy + 'px'; s.style.opacity = 1; } });
cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; if (e.pointerId === stickId) { let x = (e.clientX - sx) / 52, y = (e.clientY - sy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick = [x, -y, l > 1.35]; $('stick').firstChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; } else { const k = e.pointerType === 'mouse' ? .0042 : .0062; I.lx += (e.clientX - p[0]) * k; I.ly += (e.clientY - p[1]) * k * .7; } p[0] = e.clientX; p[1] = e.clientY; });
let stick = [0, 0, false]; const up = e => { pts.delete(e.pointerId); if (e.pointerId === stickId) { stickId = null; stick = [0, 0, false]; $('stick').style.opacity = 0; $('stick').firstChild.style.transform = ''; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'escape') { if (!$('book').hidden || !$('map').hidden) closeAll(); else if ($('title').hidden) openMap(); return; } if (paused || !$('title').hidden) return; keys.add(k); if (['e', 'enter', ' '].includes(k)) { if (e.target.tagName !== 'BUTTON' || k === 'e') { I.act = true; e.preventDefault(); } } if (k.startsWith('arrow')) e.preventDefault(); if (k === 'v') $('bLead').click(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
function input() { const h = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0; I.mx = h('d') - h('a') + stick[0]; I.my = h('w', 'arrowup') - h('s', 'arrowdown') + stick[1]; I.lx += (h('arrowright') - h('arrowleft')) * .035; I.run = keys.has('shift') || stick[2]; }
$('act').onclick = () => { I.act = true; };
$('bLead').onclick = () => { S.lead = S.lead ? 0 : 1; keep(); marks(); tip(S.lead ? 'Virgil leads. Put the controls down and listen.' : 'You lead.', 4000); };
// ---- menus ----
function marks() { $('bLead').classList.toggle('on', !!S.lead); for (const [i, k] of [['oVoice', 'voice'], ['oSound', 'sound'], ['oCap', 'cap'], ['oFine', 'fine']]) { $(i).classList.toggle('on', !!S[k]); $(i).setAttribute('aria-pressed', !!S[k]); } $('bLead').setAttribute('aria-pressed', !!S.lead); }
for (const [i, k] of [['oVoice', 'voice'], ['oSound', 'sound'], ['oCap', 'cap'], ['oFine', 'fine']]) $(i).onclick = () => { S[k] = S[k] ? 0 : 1; keep(); marks(); if (k === 'sound' && master) master.gain.value = S.sound ? .5 : 0; if (k === 'voice') voice.muted = !S.voice; };
function pause(p) { paused = p; if (p) { voice.pause(); ac?.suspend(); keys.clear(); } else { ac?.resume(); if (live && !silent && cur !== null) voice.play().catch(() => {}); } }
function closeAll() { $('map').hidden = $('book').hidden = true; pause(false); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = closeAll);
function openMap() { pause(true); $('list').replaceChildren(...D.c.map((c, i) => { const b = document.createElement('button'), r = document.createElement('b'), d = document.createElement('div'), s = document.createElement('span'); r.textContent = c.r; s.textContent = c.p; d.append(c.n, s); b.append(r, d); if (i + 1 === canto) b.className = 'here'; b.onclick = () => { closeAll(); enter(i + 1); }; return b; })); $('map').hidden = false; $('list').children[canto - 1]?.scrollIntoView({ block: 'center' }); }
$('bMap').onclick = openMap;
$('bText').onclick = () => { const c = D.c[canto - 1]; $('bookT').textContent = `Canto ${c.r}, as Dante wrote it`; $('text').replaceChildren(...c.l.map(s => { const p = document.createElement('p'); p.textContent = s; return p; })); $('book').hidden = false; $('text').parentElement.scrollTop = 0; pause(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { voice.pause(); ac?.suspend(); } else if (!paused && $('title').hidden) { ac?.resume(); if (live && !silent && cur !== null) voice.play().catch(() => {}); } });
function begin(n) { hush(); loadVoice(n); live = false; if (!silent) { voice.muted = true; voice.play().then(() => { if (cur === null) voice.pause(); }).catch(() => {}); } $('title').hidden = true; $('hud').hidden = false; sound(); enter(n); }
$('start').onclick = () => begin(S.at); $('again').onclick = () => begin(1);
marks();
(async () => { try { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const bin = Uint8Array.from(atob(window.BLOOD), c => c.charCodeAt(0)); window.BLOOD = null; const [d] = await Promise.all([fetch('poem.json').then(r => r.json()), CORE.open(bin), document.fonts?.load('40px "IM Fell English SC"').catch(() => {})]); D = d; const kin = p => { $('start').textContent = `Kindling the fires… ${Math.round(p * 100)}%`; };
  const [J, B] = await Promise.all([fetch('tex/real.json').then(r => r.json()), fetch('tex/real.txt').then(async r => { if (!r.ok) throw Error('The figures did not arrive. Reload to try again.'); const all = +r.headers.get('x-size') || 16e6, rd = r.body.getReader(), got = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; got.push(value); n += value.length; kin(Math.min(n / all, 1) * .5); }
    const t = new TextDecoder().decode(await new Blob(got).arrayBuffer()), z = new Uint8Array(t.length * 3 / 4 | 0); let o = 0; for (let k = 0; k < t.length; k += 1 << 20) { const b = atob(t.slice(k, k + (1 << 20)).trim()); for (let q = 0; q < b.length; q++) z[o++] = b.charCodeAt(q); }
    return new Response(new Blob([z.subarray(0, o)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })]);
  const real = { J, B }; CORE.feed(real); await GFX.init($('c'), [CORE.grain(0), CORE.grain(3)], real, p => kin(.5 + p * .5));
  canto = 3; GFX.load(3, CORE.enter(3)); live = true; const r = CORE.tick(.016, I); cib = r.X.cib; GFX.size(innerWidth, innerHeight, .8); GFX.draw(r.F, r.inst, r.batch, r.X); CORE.warp(4, 0, 0, .04, 0); requestAnimationFrame(frame);
  $('start').disabled = false; $('start').textContent = S.at > 1 ? `Continue, Canto ${D.c[S.at - 1].r}` : 'Enter'; $('again').hidden = S.at < 2; window.READY = 1; }
  catch (e) { $('start').textContent = 'The way is shut'; $('title').querySelector('small').textContent = e.message; console.error(e); } })();
window.GAME = { S, enter, get D() { return D; }, get st() { return { canto, near, cur, clock, queue: [...queue], cap: $('cap').textContent, done, live, silent, q, cost }; } };
}
