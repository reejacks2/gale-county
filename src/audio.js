// Gale County: engines, tires, surf, sirens, and four radio stations played live by a small synth.
const SND = (() => {
  let ac,
    out,
    mus,
    musF,
    sfx,
    on = 1,
    eng,
    skid,
    wind,
    surf,
    siren,
    rotor,
    nb,
    st = 0,
    step = 0,
    nextT = 0,
    song = 0,
    seed = 1;
  const STA = [
    { n: "Neon Coast 88.1", b: 104, k: "synth" },
    { n: "Dust FM 92.7", b: 78, k: "dust" },
    { n: "Pier Radio 97.5", b: 122, k: "house" },
    { n: "Grid Watch 101.3", b: 88, k: "talk" },
    { n: "Radio off", k: "off" },
  ];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const init = () => {
    if (ac) return ac.resume?.();
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      return;
    }
    out = ac.createDynamicsCompressor();
    const g = ac.createGain();
    g.gain.value = 0.85;
    out.connect(g).connect(ac.destination);
    out.g = g;
    mus = ac.createGain();
    mus.gain.value = 0;
    musF = ac.createBiquadFilter();
    musF.type = "lowpass";
    musF.frequency.value = 9000;
    mus.connect(musF).connect(out);
    sfx = ac.createGain();
    sfx.gain.value = 0.9;
    sfx.connect(out);
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => {
      const s = ac.createBufferSource(),
        b = ac.createBiquadFilter(),
        v = ac.createGain();
      s.buffer = nb;
      s.loop = true;
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      v.gain.value = 0;
      s.connect(b).connect(v).connect(sfx);
      s.start();
      return { b, v };
    };
    skid = loop("bandpass", 900, 3);
    wind = loop("lowpass", 420, 0.4);
    surf = loop("lowpass", 500, 0.2);
    {
      const v = ac.createGain(),
        f = ac.createBiquadFilter(),
        a = ac.createOscillator(),
        b = ac.createOscillator(),
        c = ac.createOscillator(),
        cg = ac.createGain();
      v.gain.value = 0;
      f.type = "lowpass";
      f.frequency.value = 400;
      a.type = "sawtooth";
      b.type = "square";
      c.type = "triangle";
      cg.gain.value = 0.5;
      a.connect(f);
      b.connect(cg).connect(f);
      c.connect(f);
      f.connect(v).connect(sfx);
      [a, b, c].forEach((o) => o.start());
      eng = { v, f, a, b, c };
    }
    {
      const v = ac.createGain(),
        o = ac.createOscillator();
      v.gain.value = 0;
      o.type = "triangle";
      o.connect(v).connect(sfx);
      o.start();
      siren = { v, o };
    }
    {
      const s = ac.createBufferSource(),
        b = ac.createBiquadFilter(),
        v = ac.createGain(),
        l = ac.createOscillator(),
        lg = ac.createGain();
      s.buffer = nb;
      s.loop = true;
      b.type = "lowpass";
      b.frequency.value = 260;
      v.gain.value = 0;
      l.type = "sawtooth";
      l.frequency.value = 11;
      lg.gain.value = 0;
      l.connect(lg).connect(v.gain);
      s.connect(b).connect(v).connect(sfx);
      s.start();
      l.start();
      rotor = { v, lg, b };
    }
  };
  const T0 = () => ac.currentTime,
    tone = (f, t, d, type, v, to = mus, f2, att = 0.005, cut) => {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + att);
      g.gain.exponentialRampToValueAtTime(0.0008, t + d);
      if (cut) {
        const q = ac.createBiquadFilter();
        q.type = "lowpass";
        q.frequency.setValueAtTime(cut * 2.2, t);
        q.frequency.exponentialRampToValueAtTime(cut * 0.5, t + d);
        o.connect(q).connect(g);
      } else o.connect(g);
      g.connect(to);
      o.start(t);
      o.stop(t + d + 0.05);
    },
    hiss = (t, d, v, f, type = "highpass", to = mus, q = 0.7) => {
      const s = ac.createBufferSource(),
        b = ac.createBiquadFilter(),
        g = ac.createGain();
      s.buffer = nb;
      s.loop = true;
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + d);
      s.connect(b).connect(g).connect(to);
      s.start(t, Math.random());
      s.stop(t + d + 0.05);
    };
  const kick = (t, v = 0.5) => tone(140, t, 0.24, "sine", v, mus, 38),
    snare = (t, v = 0.22) => {
      hiss(t, 0.18, v, 1500);
      tone(190, t, 0.12, "triangle", v * 0.6, mus, 120);
    };
  const PROG = [
      [0, 8, 3, 10],
      [0, 5, 8, 7],
      [0, 3, 10, 5],
      [0, 10, 8, 10],
      [0, 7, 8, 3],
    ],
    MIN = [0, 2, 3, 5, 7, 8, 10];
  const rnd = (a) => {
    const x = Math.sin((a + seed * 91.7) * 127.1) * 43758.5;
    return x - Math.floor(x);
  };
  const seq = (t, i, s) => {
    const bar = (i / 16) | 0,
      p = i % 16,
      root = 45 + [0, 3, -2, 5][song % 4],
      ch = PROG[song % 5][((bar / (s.k === "dust" ? 2 : 1)) | 0) % 4],
      r = root + (ch > 7 ? ch - 12 : ch),
      minor = ![3, 8, 10].includes(ch),
      tri = [0, minor ? 3 : 4, 7, minor ? 10 : 11],
      fill = bar % 8 === 7,
      intro = bar % 32 < 4;
    if (s.k === "synth") {
      if (p % 4 === 0) kick(t, intro ? 0.25 : 0.5);
      if (p % 8 === 4 && !intro) snare(t);
      if (p % 2 === 0) hiss(t, 0.05, 0.05, 8000);
      tone(hz(r - 12), t, 0.2, "sawtooth", p % 2 ? 0.09 : 0.16, mus, 0, 0.004, 520);
      if (p === 0)
        for (const n of tri) tone(hz(r + 12 + n), t, (60 / s.b) * 3.9, "sawtooth", 0.032, mus, 0, 0.25, 1500);
      if (bar % 8 > 1) {
        const n = tri[(p * 3 + bar) % 4] + 12 * (1 + (p % 3 === 0));
        if (rnd(p + (bar % 4) * 16) > 0.35) tone(hz(r + 12 + n), t, 0.22, "square", 0.035, mus, 0, 0.003, 2600);
      }
      if (bar % 16 > 7 && p % 4 === 0 && rnd(bar * 4 + p) > 0.4) {
        const n = MIN[(rnd((bar % 8) * 16 + p) * 7) | 0];
        tone(hz(root + 36 + n), t, 0.55, "triangle", 0.09);
      }
    } else if (s.k === "dust") {
      if (p === 0 || p === 10) kick(t, 0.34);
      if (p === 8) snare(t, 0.13);
      if (p % 4 === 2) hiss(t, 0.09, 0.03, 6000);
      if (p === 0 || p === 8) tone(hz(r - 12), t, 0.9, "triangle", 0.24);
      const pk = [0, 2, 1, 3, 2, 1, 3, 2];
      if (p % 2 === 0) {
        const n = tri[pk[p / 2]];
        tone(hz(r + 12 + n), t, 1.1, "triangle", 0.1);
        tone(hz(r + 12 + n) * 2.003, t, 0.5, "sine", 0.03);
      }
      if (p === 4 && bar % 2) {
        const n = MIN[(rnd(bar % 8) * 7) | 0];
        tone(hz(root + 24 + n - 1.6), t, 1.7, "sawtooth", 0.05, mus, hz(root + 24 + n), 0.06, 1300);
      }
    } else if (s.k === "house") {
      if (p % 4 === 0) kick(t, 0.55);
      if (p % 4 === 2) hiss(t, 0.1, 0.09, 7000);
      if (p % 8 === 4) hiss(t, 0.14, 0.16, 1800, "bandpass");
      if ([3, 6, 11, 14].includes(p) && !intro)
        for (const n of tri) tone(hz(r + 24 + n), t, 0.16, "square", 0.028, mus, 0, 0.004, 2200);
      if ([0, 3, 7, 10, 13].includes(p))
        tone(hz(r - 12 + (p === 7 ? 12 : 0)), t, 0.19, "sawtooth", 0.17, mus, 0, 0.004, 700);
      if (bar % 16 > 7 && p % 2 === 0 && rnd(p + (bar % 2) * 16) > 0.5)
        tone(hz(root + 36 + MIN[(rnd(p * 3 + (bar % 4)) * 7) | 0]), t, 0.16, "triangle", 0.08);
      if (fill && p > 11) snare(t, 0.12);
    } else if (s.k === "talk") {
      if (p === 0) for (const n of tri) tone(hz(r + 12 + n), t, 3.2, "sine", 0.028, mus, 0, 0.8);
      if (p % 8 === 4) hiss(t, 0.04, 0.03, 7000);
      if (p === 0) tone(hz(r - 12), t, 1.2, "sine", 0.1);
    }
  };
  const tick = (o) => {
    if (!ac || ac.state !== "running") return;
    const t = T0(),
      set = (p, v, k = 0.08) => p.setTargetAtTime(v, t, k);
    const s = STA[st];
    set(mus.gain, on && o.radio && s.k !== "off" ? (o.duck ? 0.22 : 0.55) : 0, 0.25);
    set(musF.frequency, o.veh ? 11000 : 900);
    if (o.radio && s.k !== "off" && on) {
      if (nextT < t) nextT = t + 0.05;
      while (nextT < t + 0.16) {
        seq(nextT, step, s);
        step++;
        if (step >= 16 * 64) {
          step = 0;
          song++;
          seed++;
        }
        nextT += 60 / s.b / 4;
      }
    }
    const e = o.eng;
    if (e) {
      const v = Math.abs(e.v),
        g = v < 9 ? 0 : v < 18 ? 1 : v < 29 ? 2 : v < 42 ? 3 : 4,
        lo = [0, 7, 15, 25, 37][g],
        hi = [9.5, 19, 30, 43, 70][g],
        rp = 0.25 + 0.75 * clamp((v - lo) / (hi - lo), 0, 1),
        f = (e.big ? 34 : 44) * (1 + rp * 1.9) * (e.fast ? 1.3 : 1);
      set(eng.a.frequency, f, 0.05);
      set(eng.b.frequency, f * 0.5, 0.05);
      set(eng.c.frequency, f * 2.01, 0.05);
      set(eng.f.frequency, 220 + rp * 800 + e.thr * 900, 0.06);
      set(eng.v.gain, on * (0.05 + 0.05 * rp + 0.07 * e.thr));
    } else set(eng.v.gain, 0);
    set(skid.v.gain, on * clamp(o.skid || 0, 0, 1) * 0.16, 0.04);
    set(skid.b.frequency, o.dirt ? 380 : 950);
    set(wind.v.gain, on * clamp(o.wind || 0, 0, 1) * 0.24, 0.2);
    set(surf.v.gain, on * clamp(o.surf || 0, 0, 1) * (0.1 + 0.05 * Math.sin(t * 0.7)), 0.3);
    set(siren.v.gain, on * clamp(o.siren || 0, 0, 1) * 0.06, 0.1);
    siren.o.frequency.setTargetAtTime(620 + 320 * Math.sin(t * (o.siren > 0.5 ? 7 : 3.4)), t, 0.02);
    const r = clamp(o.rotor || 0, 0, 1) * on;
    set(rotor.v.gain, r * 0.3);
    set(rotor.lg.gain, r * 0.28);
    set(out.g.gain, on ? 0.85 : 0);
  };
  const one =
    (f) =>
    (...a) => {
      if (ac && on && ac.state === "running") f(T0(), ...a);
    };
  return {
    init,
    tick,
    STA,
    get st() {
      return st;
    },
    set(i) {
      st = (i + STA.length) % STA.length;
      step = ((Math.random() * 8) | 0) * 16;
      song = (Math.random() * 20) | 0;
      if (ac && ac.state === "running") hiss(T0(), 0.25, 0.12 * on, 2500, "bandpass", sfx);
    },
    get on() {
      return on;
    },
    mute(v) {
      on = v ? 0 : 1;
    },
    suspend() {
      ac?.suspend?.();
    },
    resume() {
      ac?.resume?.();
    },
    hit: one((t, v) => {
      hiss(t, 0.16 + 0.2 * v, 0.5 * v, 300 + 500 * v, "lowpass", sfx);
      tone(90, t, 0.2, "square", 0.16 * v, sfx, 40);
      if (v > 0.5) hiss(t + 0.03, 0.4, 0.14 * v, 3500, "highpass", sfx);
    }),
    step: one((t, s) => hiss(t, 0.05, 0.05, s ? 500 : 1100, "bandpass", sfx)),
    jump: one((t) => tone(220, t, 0.12, "sine", 0.05, sfx, 340)),
    door: one((t) => {
      hiss(t, 0.06, 0.25, 700, "lowpass", sfx);
      tone(110, t + 0.02, 0.09, "square", 0.1, sfx, 60);
    }),
    horn: one((t) => {
      tone(370, t, 0.45, "sawtooth", 0.09, sfx, 0, 0.01, 1800);
      tone(466, t, 0.45, "sawtooth", 0.09, sfx, 0, 0.01, 1800);
    }),
    far: one((t) => {
      tone(330, t, 0.3, "sawtooth", 0.025, sfx, 0, 0.01, 900);
    }),
    cash: one((t) => [76, 81, 88].forEach((m, i) => tone(hz(m), t + i * 0.07, 0.35, "triangle", 0.14, sfx))),
    pin: one((t) => [72, 76, 79, 84].forEach((m, i) => tone(hz(m), t + i * 0.05, 0.3, "sine", 0.14, sfx))),
    good: one((t) =>
      [57, 64, 69, 73, 76].forEach((m, i) => tone(hz(m), t + i * 0.09, 1.2, "sawtooth", 0.07, sfx, 0, 0.02, 2400)),
    ),
    bad: one((t) =>
      [57, 53, 50].forEach((m, i) => tone(hz(m), t + i * 0.16, 0.6, "sawtooth", 0.09, sfx, 0, 0.01, 900)),
    ),
    ring: one((t) => {
      for (const k of [0, 0.16]) for (const m of [81, 85]) tone(hz(m), t + k, 0.11, "sine", 0.07, sfx);
    }),
    click: one((t) => tone(900, t, 0.04, "sine", 0.06, sfx, 600)),
    splash: one((t) => {
      hiss(t, 0.7, 0.4, 900, "lowpass", sfx);
      hiss(t + 0.05, 0.9, 0.12, 3000, "highpass", sfx);
    }),
    chute: one((t) => hiss(t, 0.35, 0.4, 700, "bandpass", sfx)),
    thunder: one((t) => {
      hiss(t + 0.5, 2.6, 0.5, 140, "lowpass", sfx);
      hiss(t + 0.7, 1.4, 0.3, 320, "lowpass", sfx);
    }),
    fix: one((t) => {
      hiss(t, 0.05, 0.2, 4200, "bandpass", sfx);
      tone(1400, t, 0.05, "square", 0.03, sfx);
    }),
    siren1: one((t) => tone(500, t, 0.5, "triangle", 0.08, sfx, 900)),
    power: one((t) => {
      tone(50, t, 1.6, "sawtooth", 0.2, sfx, 120, 0.4, 500);
      hiss(t + 0.1, 0.3, 0.2, 1200, "bandpass", sfx);
    }),
  };
})();
