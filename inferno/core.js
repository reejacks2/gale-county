// Bridge to the Blood module: copies its buffers out, nothing more.
const CORE = (() => { let e, h;
  const grab = (what, T, fn) => { const n = e.inf_len(h, what) >>> 0; if (!n) return new T(0); const p = e.blood_alloc(n * T.BYTES_PER_ELEMENT, 16) >>> 0; fn(p, n); const o = new T(e.memory.buffer, p, n).slice(); e.blood_free(p, n * T.BYTES_PER_ELEMENT); return o; };
  const fl = w => grab(w, Float32Array, (p, n) => e.inf_floats(h, w, p, n)), it = w => grab(w, Uint32Array, (p, n) => e.inf_ints(h, w, p, n));
  return { async open(b) { const m = await WebAssembly.instantiate(b, {}); e = m.instance.exports; e.__wasm_call_ctors?.(); h = e.inf_open(); },
    grain(k) { e.inf_grain(h, k); return grab(8, Uint8Array, (p, n) => e.inf_bytes(h, p, n)); },
    sound(k) { e.inf_sound(h, k); return fl(7); },
    enter(c) { e.inf_enter(h, c); const p = e.blood_alloc(54 * 28 * 4, 16) >>> 0; new Float32Array(e.memory.buffer, p, 54 * 28).fill(0); e.inf_models(h, p, 54 * 28); const md = new Float32Array(e.memory.buffer, p, 54 * 28).slice(); e.blood_free(p, 54 * 28 * 4); return { mv: fl(0), mi: it(1), gv: fl(2), gi: it(3), md }; },
    tick(dt, i) { e.inf_tick(h, dt, i.mx, i.my, i.lx, i.ly, (i.act ? 1 : 0) | (i.run ? 2 : 0) | (i.auto ? 4 : 0), i.prog); const X = { cvb: fl(9), fire: fl(11) }; if (!this.sewn) { X.cib = it(10); this.sewn = 1; } this.fullv = Math.max(this.fullv || 0, X.cvb.length); X.fullv = this.fullv; X.solo = X.cvb.length < this.fullv || X.cvb.length < 60000; return { F: fl(4), inst: fl(5), batch: it(6), X }; },
    feed(real) { const J = real.J, give = (k, a) => { const p = e.blood_alloc(a.length * 4, 16) >>> 0; new Float32Array(e.memory.buffer, p, a.length).set(a); e.inf_feed(h, k, p, a.length); e.blood_free(p, a.length * 4); }; const [o, n] = J.off.m; give(0, new Float32Array(real.B, o, n / 4)); give(1, [...J.motion.table, ...J.motion.stride, ...J.motion.dur]); const m = Array(54).fill(0); for (const k in J.map) if (k < 54) m[k] = 1; give(2, m); },
    points() { return e.inf_len(h, 12) >>> 0; },
    warp(...a) { e.inf_warp(h, ...a); } }; })();
