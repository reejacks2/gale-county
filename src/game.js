// Gale County: the player, everything that moves, the story, and the controls.
// the land is built first, behind the loading sign; then the game starts on top of it
(async () => {
  const $ = (s) => document.querySelector(s),
    bar = $("#lb"),
    lt = $("#lt");
  try {
    try {
      await Promise.race([
        document.fonts
          .load('600 78px "Big Shoulders Display"')
          .then(() =>
            Promise.all([
              document.fonts.load('400 74px "Yellowtail"'),
              document.fonts.load('700 66px "Barlow Condensed"'),
            ]),
          ),
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    } catch (e) {}
    await GFX.build($("#gl"), async (p, t) => {
      bar.style.width = p * 100 + "%";
      lt.textContent = t;
      await new Promise((r) => setTimeout(r, 16));
    });
    ACT.build();
    bar.style.width = "100%";
    GAME();
  } catch (e) {
    console.error(e.stack || e);
    $("#screen").innerHTML =
      '<div class="card"><h2>This world needs 3D graphics</h2><p>Your browser has WebGL turned off or doesn\'t support it. Try another browser, or turn on hardware acceleration in its settings.</p></div>';
  }
})();
const GAME = () => {
  const $ = (s) => document.querySelector(s),
    M = MAP,
    A = ACT,
    G = GFX,
    SP = ACT.SPEC,
    app = $("#app"),
    cv = $("#gl"),
    hudC = $("#mm"),
    hc = hudC.getContext("2d"),
    fxC = $("#fx"),
    fc = fxC.getContext("2d"),
    still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + (b - a) * Math.random()),
    pick = (a) => a[(Math.random() * a.length) | 0],
    hyp = Math.hypot,
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    hex = (h) => {
      const c = new THREE.Color(h);
      return [c.r, c.g, c.b];
    },
    money = (n) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
  /* ---------- saved game ---------- */
  const KEY = "gale-county-v1",
    S = {
      mode: "load",
      hour: 17.75,
      storm: 0,
      stormT: 0,
      stormNext: 420,
      power: 1,
      cash: 250,
      heat: 0,
      evade: 0,
      who: 0,
      done: {},
      pins: {},
      jumps: {},
      best: {},
      t: 12,
      fade: 0,
      fadeT: 0,
      slow: 1,
      way: null,
      cam: 0,
      photo: 0,
    };
  const pack = () => ({
      v: 1,
      cash: S.cash,
      who: S.who,
      done: S.done,
      pins: S.pins,
      jumps: S.jumps,
      best: S.best,
      hour: S.hour,
      x: P.x,
      z: P.z,
      mute: SND.on ? 0 : 1,
    }),
    merge = (o) => {
      if (!o || o.v !== 1) return;
      S.cash = Math.max(S.cash, +o.cash || 0);
      S.who = o.who ? 1 : 0;
      for (const k of ["done", "pins", "jumps"]) for (const i in o[k] || {}) S[k][i] = 1;
      for (const i in o.best || {}) S.best[i] = S.best[i] ? Math.min(S.best[i], o.best[i]) : o.best[i];
    };
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(pack()));
    } catch (e) {}
  };
  /* ---------- ground, walls, water ---------- */
  const TB = M.turbines,
    topY = (t) => t.y + 88.2,
    ground = (x, z, y = 1e9) => {
      let h = M.ground(x, z, y);
      const r = M.ramp(x, z);
      if (r > h && r < y + 1.6) h = r;
      const sl = M.solidsAt(x, z);
      if (sl)
        for (const b of sl) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 < y + 1 && b.y1 > h) h = b.y1;
      if (y > 60)
        for (const t of TB) {
          const dx = x - t.x,
            dz = z - t.z;
          if (dx * dx + dz * dz < 150 && y > topY(t) - 1.2) {
            const s = Math.sin(-1.35),
              c = Math.cos(-1.35),
              lo = dx * s + dz * c,
              la = dx * c - dz * s;
            if (Math.abs(la) < 2 && lo > -10.5 && lo < 2.4) h = Math.max(h, topY(t));
          }
        }
      return h;
    };
  const walls = (x, z, r, y0, y1) => {
    const sl = M.solidsAt(x, z);
    if (!sl) return null;
    let px = 0,
      pz = 0,
      hit = 0;
    for (const b of sl) {
      if (b.y0 > y1 || b.y1 < y0 + 0.45) continue;
      const cx = clamp(x + px, b.x0, b.x1),
        cz = clamp(z + pz, b.z0, b.z1);
      let dx = x + px - cx,
        dz = z + pz - cz,
        d = hyp(dx, dz);
      if (d >= r) continue;
      if (d < 1e-4) {
        const e = [x + px - b.x0, b.x1 - x - px, z + pz - b.z0, b.z1 - z - pz],
          m = Math.min(...e),
          i = e.indexOf(m);
        if (m > 12) continue;
        dx = i === 0 ? -1 : i === 1 ? 1 : 0;
        dz = i === 2 ? -1 : i === 3 ? 1 : 0;
        px += dx * (m + r);
        pz += dz * (m + r);
      } else {
        px += (dx / d) * (r - d);
        pz += (dz / d) * (r - d);
      }
      hit = 1;
    }
    return hit ? [px, pz] : null;
  };
  const blocked = (x0, y0, z0, x1, y1, z1) => {
    for (let i = 1; i <= 9; i++) {
      const u = i / 9,
        x = lerp(x0, x1, u),
        z = lerp(z0, z1, u),
        y = lerp(y0, y1, u),
        s = M.solidsAt(x, z);
      if (s)
        for (const b of s)
          if (x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3 && y < b.y1 && y > b.y0) return u;
    }
    return 0;
  };
  /* ---------- cars ---------- */
  const PAINT = [
      "#c4513d",
      "#1f8fa8",
      "#f4efe4",
      "#3f5d78",
      "#e8e2d4",
      "#20242c",
      "#7b8a8f",
      "#8c2f3a",
      "#2f6b4f",
      "#d99a3a",
      "#5a6cc4",
      "#e07a8a",
      "#b7bcc2",
      "#4a3c70",
    ],
    TY = ["sedan", "sedan", "sedan", "suv", "suv", "pickup", "coupe", "van", "taxi"],
    colorOf = (t) => (t === "taxi" ? "#ffc22b" : t === "patrol" ? "#20262f" : pick(PAINT));
  const mk = (type, x, z, yaw, { y = 1e9, ...o } = {}) => ({
    type,
    x,
    z,
    y: ground(x, z, y),
    yaw,
    vx: 0,
    vy: 0,
    vz: 0,
    w: 0,
    st: 0,
    wr: 0,
    pitch: 0,
    roll: 0,
    sus: 0,
    sv: 0,
    air: 0,
    airT: 0,
    color: colorOf(type),
    hp: 100,
    lights: 1,
    brake: 0,
    slip: 0,
    ...o,
  });
  const cars = [],
    traffic = [],
    rails = [];
  const PK = M.parked.map(([x, z, yaw, t], i) => {
    const r = rngOf(i * 7 + 3),
      type = t || (r() < 0.07 ? "coupe" : TY[(r() * 7) | 0]);
    return {
      type,
      x,
      z,
      y: ground(x, z),
      yaw,
      color: t ? "#20262f" : PAINT[(r() * PAINT.length) | 0],
      parked: 1,
      st: 0,
      wr: 0,
      pitch: 0,
      roll: 0,
    };
  });
  const pkGrid = new Map();
  for (const p of PK) {
    const k = M.CK(p.x, p.z);
    (pkGrid.get(k) || pkGrid.set(k, []).get(k)).push(p);
  }
  let pkNear = [];
  const extra = (t, x, z, yaw, c) => {
    const p = { type: t, x, z, y: ground(x, z), yaw, color: c, parked: 1, st: 0, wr: 0, pitch: 0, roll: 0 };
    const k = M.CK(x, z);
    (pkGrid.get(k) || pkGrid.set(k, []).get(k)).push(p);
    return p;
  };
  extra("buggy", 722, -748, 1.2, "#ffc22b");
  extra("buggy", 1330, 1310, -0.6, "#ff6b5b");
  extra("buggy", -1046, -96, 3, "#2bb3c0");
  extra("pickup", 746, -757, 0.4, "#f4efe4");
  extra("coupe", -1404, 1030, 1, "#c4513d");
  extra("taxi", -1003.3, 84, 0, "#ffc22b");
  extra("coupe", 812, 651, 1.57, "#1f8fa8");
  extra("van", -640, 752, 2.4, "#e8e2d4");
  extra("coupe", -1003.3, -150, 0, "#e07a8a");
  extra("taxi", -783, 8 + 0.0 - 14.7 + 0, -1.57, "#ffc22b");
  const unpark = (p) => {
    const a = pkGrid.get(M.CK(p.x, p.z)),
      i = a ? a.indexOf(p) : -1;
    if (i >= 0) a.splice(i, 1);
    const j = pkNear.indexOf(p);
    if (j >= 0) pkNear.splice(j, 1);
    const c = mk(p.type, p.x, p.z, p.yaw, { color: p.color, y: p.y + 1 });
    cars.push(c);
    return c;
  };
  const onRoad = (x, z, y) => {
    if (M.inCity(x, z, 24)) return 1;
    const r = M.roadNear(x, z, y);
    return r && r.d < r.e.w / 2 + 0.7 ? (r.e.kind === "dirt" ? 0.6 : 1) : 0;
  };
  let shake = 0;
  const FXD = [0.5, 0.4, 0.3];
  const stepCar = (c, i, dt) => {
    const s = SP[c.type],
      sn = Math.sin(c.yaw),
      cs = Math.cos(c.yaw);
    let vf = c.vx * sn + c.vz * cs,
      vl = c.vx * cs - c.vz * sn;
    const y = c.y + 1.4,
      h = s.wb / 2,
      yf = ground(c.x + sn * h, c.z + cs * h, y),
      yb = ground(c.x - sn * h, c.z - cs * h, y),
      yl = ground(c.x + cs * 0.8, c.z - sn * 0.8, y),
      yr = ground(c.x - cs * 0.8, c.z + sn * 0.8, y),
      gy = (yf + yb) / 2,
      road = onRoad(c.x, c.z, y),
      wet = S.storm * 0.25;
    let hit = 0;
    if (!c.air) {
      const surf = (road === 1 ? 1 : road ? 0.78 : s.open ? 0.85 : 0.68) * (1 - wet),
        thr = i.t || 0,
        hb = i.hb;
      let a = 0;
      if (thr > 0)
        a =
          vf < -0.5 ? 22 * thr : s.acc * thr * Math.max(0, 1 - (vf / s.vmax) ** 2) * (road ? 1 : s.open ? 0.95 : 0.78);
      else if (thr < 0) a = vf > 0.6 ? -25 * -thr * surf : -7 * -thr * clamp(1 + vf / 13, 0, 1);
      else a = -Math.sign(vf) * Math.min(Math.abs(vf) / dt, 1.1 + 0.0016 * vf * vf + (road ? 0 : 1.2));
      const slope = Math.atan2(yf - yb, s.wb);
      a -= Math.sin(slope) * 9.8 * 0.8;
      if (hb && Math.abs(vf) > 1) a -= Math.sign(vf) * 5;
      vf += a * dt;
      if (Math.abs(slope) > 0.72) vf -= Math.sign(slope) * 16 * dt;
      const mx = lerp(0.6, 0.07, sm(0, 42, Math.abs(vf)));
      c.st += ((i.s || 0) * mx - c.st) * Math.min(1, dt * (i.s ? 7 : 11));
      let w = (-vf * Math.tan(c.st)) / s.wb;
      const lim = (15 * s.grip * surf) / Math.max(4, Math.abs(vf));
      w = clamp(w, -lim, lim);
      if (hb && vf > 6) w *= 1.55;
      c.w += (w - c.w) * Math.min(1, dt * (hb ? 5 : 11));
      const grip = (hb ? 1.5 : Math.abs(vl) > 5 ? 3.6 : 9.5) * surf * s.grip;
      const pre = Math.abs(vl);
      vl *= Math.exp(-grip * dt);
      vf += Math.sign(vf) * (pre - Math.abs(vl)) * 0.38;
      c.slip = clamp(
        (Math.abs(vl) - 2.4) / 6 + (hb && Math.abs(vf) > 5 ? 0.4 : 0) + (thr < 0 && vf > 14 ? 0.3 : 0),
        0,
        1,
      );
      c.brake = (thr < 0 && vf > 0.5) || hb;
      c.gas = Math.max(0, thr);
    } else {
      c.w *= 1 - dt * 0.4;
      c.slip = 0;
      c.gas = 0;
      c.airT += dt;
    }
    c.vx = sn * vf + cs * vl;
    c.vz = cs * vf - sn * vl;
    c.yaw = wrap(c.yaw + c.w * dt);
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    c.v = vf;
    c.wr += (vf / s.r) * dt;
    const gn = gy;
    if (c.air) {
      c.vy -= 20 * dt;
      c.y += c.vy * dt;
      c.pitch += (clamp(c.vy * 0.018, -0.35, 0.3) - c.pitch) * dt * 1.2;
      if (c.y <= gn) {
        const im = Math.max(0, -c.vy - 2);
        c.air = 0;
        c.y = gn;
        c.sv -= im * 0.35;
        if (c === P.veh) {
          if (im > 4) {
            SND.hit(clamp(im / 16, 0.1, 1));
            shake = Math.max(shake, clamp(im / 22, 0, 0.6));
          }
          land(c);
        }
        c.vy = 0;
        for (let k = 0; k < 4; k++) dustAt(c, k);
      }
    } else {
      const dy = (gn - c.y) / dt;
      if (dy < c.vy - 20 * dt - 2.2 && Math.abs(vf) > 7) {
        c.air = 1;
        c.airT = 0;
        c.jx = c.x;
        c.jz = c.z;
        c.y += c.vy * dt;
      } else {
        c.vy = clamp(lerp(c.vy, dy, Math.min(1, dt * 16)), -28, 24);
        c.y = gn;
        const tp = Math.atan2(yf - yb, s.wb),
          tr = Math.atan2(yr - yl, 1.6);
        c.pitch += (tp - c.pitch) * Math.min(1, dt * 12);
        c.roll += (tr - c.roll + clamp(c.w * vf * 0.0035, -0.07, 0.07) * -1) * Math.min(1, dt * 9);
      }
    }
    c.sv += (-c.sus * 95 - c.sv * 9) * dt;
    c.sus = clamp(c.sus + c.sv * dt, -0.16, 0.12);
    // walls, posts, other cars
    for (const e of [1, -1]) {
      const ox = sn * s.L * 0.29 * e,
        oz = cs * s.L * 0.29 * e,
        r = s.W * 0.53,
        q = walls(c.x + ox, c.z + oz, r, c.y, c.y + 1.3);
      if (q) {
        c.x += q[0];
        c.z += q[1];
        const d = hyp(...q) || 1;
        hit = Math.max(hit, bounce(c, q[0] / d, q[1] / d, ox, oz, 0.22));
      }
      M.postsNear(c.x + ox, c.z + oz, (p) => {
        if (p.gone) return;
        const dx = c.x + ox - p.x,
          dz = c.z + oz - p.z,
          d = hyp(dx, dz);
        if (d < r + p.r && c.y < ground(p.x, p.z, c.y + 2) + 3) {
          if (p.kind === 2 && hyp(c.vx, c.vz) > 5) {
            p.gone = 60;
            geysers.push({ x: p.x, z: p.z, t: 22, p });
            c.vx *= 0.9;
            c.vz *= 0.9;
            SND.hit(0.4);
            return;
          }
          const n = d || 1;
          c.x += (dx / n) * (r + p.r - d);
          c.z += (dz / n) * (r + p.r - d);
          hit = Math.max(hit, bounce(c, dx / n, dz / n, ox, oz, 0.15));
        }
      });
    }
    if (hit > 3.5 && c === P.veh) {
      SND.hit(clamp(hit / 20, 0.1, 1));
      shake = Math.max(shake, clamp(hit / 30, 0, 0.8));
      c.hp -= hit * 0.7;
      c.hits = (c.hits || 0) + hit;
      for (let k = 0; k < 5; k++)
        A.puff(c.x + sn * 2, c.y + 0.6, c.z + cs * 2, rnd(-4, 4), rnd(1, 4), rnd(-4, 4), [3, 2, 0.6], 0.09, 0.4, 1, 9);
    }
    if (c.slip > 0.25 && !c.air && Math.random() < dt * 40) dustAt(c, 2);
    else if (!road && !c.air && Math.abs(vf) > 7 && Math.random() < dt * 26) dustAt(c, 2);
    const wl = M.waterAt(c.x, c.z);
    if (c.y < wl - 0.7) {
      c.vx *= 1 - dt * 2.2;
      c.vz *= 1 - dt * 2.2;
      c.sink = (c.sink || 0) + dt;
      if (c.sink < 0.1 && c === P.veh) SND.splash();
    } else c.sink = 0;
    const lm = 1965;
    if (Math.abs(c.x) > lm) {
      c.x = clamp(c.x, -lm, lm);
      c.vx *= -0.3;
    }
    if (Math.abs(c.z) > lm) {
      c.z = clamp(c.z, -lm, lm);
      c.vz *= -0.3;
    }
    return hit;
  };
  const dustAt = (c, k) => {
    const s = SP[c.type],
      sn = Math.sin(c.yaw),
      cs = Math.cos(c.yaw),
      e = k % 2 ? 1 : -1,
      x = c.x - sn * s.wb * 0.5 + cs * e * 0.7,
      z = c.z - cs * s.wb * 0.5 - sn * e * 0.7,
      r = onRoad(x, z, c.y + 1),
      b = M.biome(x, z, c.y),
      col =
        r === 1
          ? [0.75, 0.75, 0.78]
          : b === 4
            ? [1, 0.98, 0.94]
            : b === 1 || b === 5
              ? [0.8, 0.5, 0.32]
              : b === 2
                ? [0.9, 0.78, 0.58]
                : [0.5, 0.45, 0.32];
    A.puff(
      x,
      c.y + 0.2,
      z,
      -c.vx * 0.05 + rnd(-1, 1),
      rnd(0.6, 1.8),
      -c.vz * 0.05 + rnd(-1, 1),
      col,
      rnd(0.8, 1.6),
      rnd(0.7, 1.5),
      r === 1 ? 0.22 : 0.34,
    );
  };
  const bounce = (c, nx, nz, ox, oz, re) => {
    const vn = c.vx * nx + c.vz * nz;
    if (vn >= 0) return 0;
    c.vx -= nx * vn * (1 + re);
    c.vz -= nz * vn * (1 + re);
    c.vx *= 0.97;
    c.vz *= 0.97;
    c.w += clamp((oz * nx - ox * nz) * -vn * 0.035, -1.6, 1.6);
    return -vn;
  };
  const near2 = (a, b, d) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < d * d && Math.abs(a.y - b.y) < 2.6;
  const collide = (a, b, mb) => {
    if (!near2(a, b, 7)) return 0;
    const sa = SP[a.type],
      sb = SP[b.type];
    let best = 0;
    for (const i of [1, -1])
      for (const j of [1, -1]) {
        const ax = a.x + Math.sin(a.yaw) * sa.L * 0.27 * i,
          az = a.z + Math.cos(a.yaw) * sa.L * 0.27 * i,
          bx = b.x + Math.sin(b.yaw) * sb.L * 0.27 * j,
          bz = b.z + Math.cos(b.yaw) * sb.L * 0.27 * j,
          dx = ax - bx,
          dz = az - bz,
          d = hyp(dx, dz) || 0.01,
          R = (sa.W + sb.W) * 0.52;
        if (d >= R) continue;
        const nx = dx / d,
          nz = dz / d,
          ma = sa.m,
          k = mb / (ma + mb),
          o = R - d;
        a.x += nx * o * k;
        a.z += nz * o * k;
        if (mb < 50) {
          b.x -= nx * o * (1 - k);
          b.z -= nz * o * (1 - k);
        }
        const rv = (a.vx - (b.vx || 0)) * nx + (a.vz - (b.vz || 0)) * nz;
        if (rv < 0) {
          const J = -rv * 1.25;
          a.vx += nx * J * k;
          a.vz += nz * J * k;
          a.w += clamp(
            (Math.cos(a.yaw) * sa.L * 0.27 * i * nx - Math.sin(a.yaw) * sa.L * 0.27 * i * nz) * J * k * 0.05,
            -2,
            2,
          );
          if (mb < 50) {
            b.vx = (b.vx || 0) - nx * J * (1 - k);
            b.vz = (b.vz || 0) - nz * J * (1 - k);
            b.w =
              (b.w || 0) -
              clamp(
                (Math.cos(b.yaw) * sb.L * 0.27 * j * nx - Math.sin(b.yaw) * sb.L * 0.27 * j * nz) * J * (1 - k) * 0.06,
                -2.4,
                2.4,
              );
          }
          best = Math.max(best, -rv);
        }
      }
    return best;
  };
  /* ---------- traffic on the road graph ---------- */
  const lane = (e) => (e.kind === "city" ? 2.9 : e.w / 4 + 0.15),
    trim = (n) => (M.nodes[n].e.length > 2 ? 12.4 : M.nodes[n].e.length === 2 ? 5 : 9),
    endN = (e, d) => (d > 0 ? e.b : e.a),
    startN = (e, d) => (d > 0 ? e.a : e.b);
  const at = (e, d, s, off, o) => {
    const q = clamp((d > 0 ? s : e.len - s) / e.ds, 0, e.n - 0.001),
      i = q | 0,
      u = q - i,
      dx = (e.X[i + 1] - e.X[i]) * d,
      dz = (e.Z[i + 1] - e.Z[i]) * d,
      l = hyp(dx, dz) || 1;
    o.fx = dx / l;
    o.fz = dz / l;
    o.x = lerp(e.X[i], e.X[i + 1], u) - (dz / l) * off;
    o.z = lerp(e.Z[i], e.Z[i + 1], u) + (dx / l) * off;
    o.y = lerp(e.Y[i], e.Y[i + 1], u) + 0.05;
    return o;
  };
  const nextEdge = (e, d, f) => {
    const n = endN(e, d),
      c = [];
    for (const q of M.nodes[n].e) {
      const g = M.edges[q];
      for (const dd of [1, -1]) if (startN(g, dd) === n && !(g === e && dd === -d)) c.push([g, dd]);
    }
    if (!c.length) return [e, -d];
    const u = {};
    let best = c.map((q) => {
      at(q[0], q[1], 1, 0, u);
      return [
        q,
        (u.fx * f.fx + u.fz * f.fz + 1.15) *
          (q[0].kind === "dirt" ? 0.15 : 1) *
          (M.nodes[endN(q[0], q[1])].e.length < 2 ? 0.1 : 1),
      ];
    });
    let t = rnd(best.reduce((a, b) => a + b[1], 0));
    for (const [q, w] of best) if ((t -= w) <= 0) return q;
    return best[0][0];
  };
  const green = (n, ax) => {
    const N = M.nodes[n];
    if (N.gi === undefined || S.power < 0.5) return true;
    const ph = (S.t / 9 + ((N.gi + N.gj) % 2)) % 2;
    return (ax ? (ph + 1) % 2 : ph) < 0.86;
  };
  const spawnT = (first) => {
    const a = rnd(TAU),
      r = first ? rnd(50, 210) : rnd(120, 230),
      x = P.x + Math.cos(a) * r,
      z = P.z + Math.sin(a) * r,
      q = M.roadNear(x, z);
    if (!q || q.d > 40 || (q.e.kind === "dirt" && Math.random() < 0.7)) return;
    if (!first && r < 170) {
      const f = (x - C.x) * Math.sin(C.yaw) + (z - C.z) * Math.cos(C.yaw);
      if (f > 0 && r < 150) return;
    }
    const e = q.e,
      d = Math.random() < 0.5 ? 1 : -1,
      s = d > 0 ? (q.i + q.t) * e.ds : e.len - (q.i + q.t) * e.ds;
    if (s < 14 || s > e.len - 16) return;
    const c = {
      type: pick(TY),
      e,
      d,
      s,
      v: 8,
      mode: 0,
      wr: 0,
      st: 0,
      pitch: 0,
      roll: 0,
      lights: 1,
      wait: 0,
      vx: 0,
      vz: 0,
      y: 0,
    };
    if (e.kind !== "city" && c.type === "taxi") c.type = "pickup";
    c.color = colorOf(c.type);
    at(e, d, s, lane(e), c);
    c.yaw = Math.atan2(c.fx, c.fz);
    for (const o of all()) if (near2(c, o, 16)) return;
    c.nx = nextEdge(e, d, c);
    traffic.push(c);
  };
  function* all() {
    yield* cars;
    yield* traffic;
    yield* rails;
  }
  const tmp = {};
  const stepTraffic = (dt) => {
    const want =
      S.mode === "play" || S.mode === "title"
        ? Math.round(
            (M.inCity(P.x, P.z, 120) ? 26 : 13) *
              (G.q > 1 ? 0.6 : 1) *
              (S.hour < 5 ? 0.55 : 1) *
              (ms?.s?.race ? 0.4 : 1),
          )
        : 0;
    if (traffic.length < want) for (let i = 0; i < 3; i++) spawnT();
    for (let i = traffic.length - 1; i >= 0; i--) {
      const c = traffic[i],
        s = SP[c.type],
        D = hyp(c.x - P.x, c.z - P.z);
      if (D > 290 || (c.wait > 26 && D > 60)) {
        traffic.splice(i, 1);
        continue;
      }
      const e = c.e,
        L = e.len - trim(endN(e, c.d));
      let want = c.mode ? 7.5 : e.kind === "city" ? 11.5 : e.kind === "dirt" ? 11 : e.kind === "bridge" ? 20 : 20.5;
      const f = c;
      if (!c.mode) {
        at(e, c.d, Math.min(e.len - 1, c.s + 16), 0, tmp);
        const dot = tmp.fx * c.fx + tmp.fz * c.fz;
        want *= clamp(1 - (1 - dot) * 3.2, 0.45, 1);
        const n = endN(e, c.d),
          rem = L - c.s;
        if (M.nodes[n].e.length > 2) {
          at(c.nx[0], c.nx[1], 2, 0, tmp);
          const turn = 1 - (tmp.fx * c.fx + tmp.fz * c.fz);
          want = Math.min(want, Math.sqrt(Math.max(0, rem)) * 3 + (turn > 0.4 ? 6 : 12));
        }
        if (!green(n, Math.abs(c.fx) > 0.5) && rem > -1 && rem < 40)
          want = Math.min(want, Math.max(0, rem - 2.6) * 0.75);
      }
      let gap = 99;
      for (const o of near) {
        if (o === c) continue;
        const dx = o.x - c.x,
          dz = o.z - c.z,
          fd = dx * c.fx + dz * c.fz;
        if (fd <= 0 || fd > 9 + c.v * 1.7) continue;
        const ld = Math.abs(dz * c.fx - dx * c.fz) * 1;
        if (ld < (o.r ?? 1.95) && Math.abs(o.y - c.y) < 3) {
          if (c.mode && o.mode && o.wait > c.wait) continue;
          gap = Math.min(gap, fd - s.L / 2 - (o.L ?? 2.4));
        }
      }
      if (gap < 99) {
        want = Math.min(want, Math.max(0, gap - 1.6) * 0.95);
        if (gap < 1.2) want = 0;
      }
      if (want < 0.4) {
        c.wait += dt;
        if (c.wait > 3 && gap < 6 && !c.hk && D < 40) {
          c.hk = 1;
          SND.far();
        }
        if (c.wait > 12 && gap < 99 && c.mode) want = 3;
      } else {
        c.wait = 0;
        c.hk = 0;
      }
      c.v += clamp(want - c.v, -15 * dt, 5.5 * dt);
      c.brake = want < c.v - 0.6 || c.v < 0.3;
      c.wr += (c.v / s.r) * dt;
      if (!c.mode) {
        c.s += c.v * dt;
        at(e, c.d, c.s, lane(e), c);
        if (c.s >= L) {
          const [g, gd] = c.nx,
            a = { x: c.x, z: c.z, y: c.y, fx: c.fx, fz: c.fz },
            b = at(g, gd, trim(startN(g, gd)), lane(g), {});
          const cr = a.fx * b.fz - a.fz * b.fx;
          let mx = (a.x + b.x) / 2,
            mz = (a.z + b.z) / 2;
          if (Math.abs(cr) > 0.2) {
            const t = ((b.x - a.x) * b.fz - (b.z - a.z) * b.fx) / cr;
            if (t > 0 && t < 60) {
              mx = a.x + a.fx * t;
              mz = a.z + a.fz * t;
            }
          }
          c.tn = { a, b, mx, mz, L: Math.max(4, hyp(mx - a.x, mz - a.z) + hyp(b.x - mx, b.z - mz)) * 0.92, g, gd };
          c.mode = 1;
          c.ts = 0;
        }
      } else {
        const t = c.tn;
        c.ts += (c.v * dt) / t.L;
        const u = Math.min(1, c.ts),
          v = 1 - u;
        c.x = v * v * t.a.x + 2 * u * v * t.mx + u * u * t.b.x;
        c.z = v * v * t.a.z + 2 * u * v * t.mz + u * u * t.b.z;
        c.y = lerp(t.a.y, t.b.y, u);
        const dx = 2 * v * (t.mx - t.a.x) + 2 * u * (t.b.x - t.mx),
          dz = 2 * v * (t.mz - t.a.z) + 2 * u * (t.b.z - t.mz),
          l = hyp(dx, dz);
        if (l > 0.05) {
          c.fx = dx / l;
          c.fz = dz / l;
        }
        if (u >= 1) {
          c.mode = 0;
          c.e = t.g;
          c.d = t.gd;
          c.s = trim(startN(t.g, t.gd));
          c.nx = nextEdge(c.e, c.d, c);
        }
      }
      const ty = Math.atan2(c.fx, c.fz),
        dy = wrap(ty - c.yaw);
      c.yaw = wrap(c.yaw + dy * Math.min(1, dt * 8));
      c.st = clamp(-dy * 2.5, -0.5, 0.5);
      c.vx = c.fx * c.v;
      c.vz = c.fz * c.v;
      const g1 = c.e.Y,
        qi = clamp(((c.d > 0 ? c.s : c.e.len - c.s) / c.e.ds) | 0, 0, c.e.n - 1);
      c.pitch = c.mode ? 0 : Math.atan2((g1[qi + 1] - g1[qi]) * c.d, c.e.ds);
    }
  };
  const loosen = (c, i) => {
    if (i >= 0) traffic.splice(i, 1);
    const n = mk(c.type, c.x, c.z, c.yaw, {
      color: c.color,
      y: c.y + 1,
      vx: c.vx,
      vz: c.vz,
      ai: "loose",
      t: 0,
      w: c.w || 0,
    });
    cars.push(n);
    return n;
  };
  let near = [];
  const gatherNear = () => {
    near.length = 0;
    for (const c of cars) near.push(c);
    for (const c of traffic) near.push(c);
    for (const c of rails) near.push(c);
    if (!P.veh) near.push({ x: P.x, z: P.z, y: P.y, r: 1.5, L: 0.5 });
    for (const p of peds) if (p.road) near.push({ x: p.x, z: p.z, y: p.y, r: 1.4, L: 0.5 });
  };
  /* ---------- rail cars: rivals and people being followed ---------- */
  const railOf = (type, color, pts, s = 0, o = {}) => {
    const cu = [0];
    for (let i = 1; i < pts.length; i++) cu.push(cu[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const r = {
      type,
      color,
      pts,
      cu,
      len: cu[cu.length - 1],
      s,
      v: 0,
      off: o.off ?? 2.6,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      st: 0,
      wr: 0,
      pitch: 0,
      roll: 0,
      lights: 1,
      vx: 0,
      vz: 0,
      bump: 0,
      ...o,
    };
    rails.push(r);
    stepRail(r, 0, 0);
    return r;
  };
  const along = (r, s, o) => {
    let i = r.ri || 0;
    while (i > 0 && r.cu[i] > s) i--;
    while (i < r.cu.length - 2 && r.cu[i + 1] < s) i++;
    r.ri = i;
    const a = r.pts[i],
      b = r.pts[i + 1],
      u = clamp((s - r.cu[i]) / (r.cu[i + 1] - r.cu[i] || 1), 0, 1);
    o.x = lerp(a[0], b[0], u);
    o.z = lerp(a[1], b[1], u);
    const l = hyp(b[0] - a[0], b[1] - a[1]) || 1;
    o.fx = (b[0] - a[0]) / l;
    o.fz = (b[1] - a[1]) / l;
    return o;
  };
  const stepRail = (r, v, dt) => {
    r.v += clamp(v - r.v, -14 * dt, 9 * dt);
    r.s = Math.min(r.len, r.s + r.v * dt);
    const a = along(r, Math.max(0, r.s - 4), {}),
      b = along(r, Math.min(r.len, r.s + 4), {}),
      c = along(r, r.s, {});
    let fx = a.fx + b.fx,
      fz = a.fz + b.fz;
    const l = hyp(fx, fz) || 1;
    fx /= l;
    fz /= l;
    r.bump *= 1 - dt * 1.5;
    const o = r.off + r.bump,
      x = (a.x + b.x + c.x) / 3 - fz * o,
      z = (a.z + b.z + c.z) / 3 + fx * o;
    if (dt) {
      r.vx = (x - r.x) / dt;
      r.vz = (z - r.z) / dt;
    }
    r.x = x;
    r.z = z;
    r.y = ground(x, z, r.y ? r.y + 2 : 1e9);
    const y = Math.atan2(fx, fz),
      d = wrap(y - r.yaw);
    r.yaw = dt ? wrap(r.yaw + d * Math.min(1, dt * 7)) : y;
    r.st = clamp(-d * 2, -0.5, 0.5);
    r.wr += (r.v / SP[r.type].r) * dt;
    r.brake = v < r.v - 1;
  };
  /* ---------- patrol ---------- */
  const lvl = () => (S.heat < 0.6 ? 0 : Math.ceil(S.heat));
  const heatUp = (v, why) => {
    if (S.mode !== "play") return;
    const b = lvl();
    S.heat = Math.min(4, S.heat + v);
    S.evade = 0;
    if (lvl() > b) {
      SND.siren1();
      if (b === 0) toast(why || "Patrol is on to you", "rose");
    }
  };
  const aim = (c, x, z, v, dt) => {
    const dx = x - c.x,
      dz = z - c.z,
      d = wrap(Math.atan2(dx, dz) - c.yaw),
      sp = c.v || 0;
    c.stk = Math.abs(sp) < 1.2 && v > 4 ? (c.stk || 0) + dt : Math.max(0, (c.stk || 0) - dt * 2);
    if (c.stk > 1.4) c.rev = 1.3;
    if (c.rev > 0) {
      c.rev -= dt;
      if (c.rev <= 0) c.stk = 0;
      return { t: -1, s: d > 0 ? 1 : -1 };
    }
    const tv = v * clamp(1.25 - Math.abs(d) * 1.1, 0.28, 1);
    return { t: clamp((tv - sp) * 0.4, -1, 1), s: clamp(-d * 2.4, -1, 1), hb: Math.abs(d) > 1 && sp > 14 };
  };
  const stepPatrol = (c, dt) => {
    const T = P.veh || P,
      D = hyp(T.x - c.x, T.z - c.z);
    c.siren = 1;
    c.rt = (c.rt || 0) - dt;
    const los = D < 120 && !blocked(c.x, c.y + 1.4, c.z, T.x, T.y + 1.4, T.z);
    c.see = los && D < 110;
    let gx = T.x,
      gz = T.z;
    if (D > 38 || !los) {
      if (c.rt <= 0 || !c.path) {
        c.path = M.route(c.x, c.z, T.x, T.z);
        c.pi = 0;
        c.rt = 1.8 + rnd(0.8);
      }
      const p = c.path;
      if (p) {
        let i = c.pi;
        while (i < p.length - 1 && hyp(p[i][0] - c.x, p[i][1] - c.z) < 12) i++;
        while (i < p.length - 1 && hyp(p[i + 1][0] - c.x, p[i + 1][1] - c.z) < hyp(p[i][0] - c.x, p[i][1] - c.z)) i++;
        c.pi = i;
        const q = p[Math.min(p.length - 1, i + 1)];
        gx = q[0];
        gz = q[1];
      }
    }
    const tv = hyp(T.vx || 0, T.vz || 0),
      v =
        D < 14 && !P.veh
          ? Math.max(0, (D - 5) * 2)
          : D < 26
            ? D < 10 && tv < 6
              ? 0
              : Math.max(tv + 4, 7)
            : 33 + S.heat * 4;
    const i = aim(c, gx, gz, v, dt);
    stepCar(c, i, dt);
    if (D > 330) {
      const q = roadSpot(130, 210);
      if (q) {
        Object.assign(c, { x: q.x, z: q.z, y: ground(q.x, q.z), yaw: q.yaw, vx: 0, vz: 0, air: 0, path: null });
      }
    }
  };
  const roadSpot = (a, b, hid = 1) => {
    for (let k = 0; k < 14; k++) {
      const t = rnd(TAU),
        r = rnd(a, b),
        x = P.x + Math.cos(t) * r,
        z = P.z + Math.sin(t) * r,
        q = M.roadNear(x, z);
      if (!q || (q.e.kind === "bridge" && !0)) continue;
      const o = at(q.e, 1, (q.i + q.t) * q.e.ds, 0, {});
      const f = (o.x - C.x) * Math.sin(C.yaw) + (o.z - C.z) * Math.cos(C.yaw);
      if (hid && f > 0 && !blocked(C.x, C.y, C.z, o.x, o.y + 2, o.z) && r < 200) continue;
      let y = Math.atan2(o.fx, o.fz);
      if (Math.sin(y) * (P.x - o.x) + Math.cos(y) * (P.z - o.z) < 0) y += Math.PI;
      return { x: o.x, z: o.z, yaw: y, y: o.y };
    }
    return null;
  };
  let bust = 0;
  const stepHeat = (dt) => {
    const cops = cars.filter((c) => c.ai === "patrol");
    const lv = lvl();
    if (!lv) S.heat = Math.max(0, S.heat - dt * 0.012);
    if (lv > 0) {
      if (cops.length < Math.min(5, lv + 1) && (S.cd = (S.cd || 0) - dt) < 0) {
        S.cd = 3.2;
        const q = roadSpot(110, 200);
        if (q) cars.push(mk("patrol", q.x, q.z, q.yaw, { ai: "patrol", y: q.y + 1 }));
      }
      const seen = cops.some((c) => c.see);
      if (seen) S.evade = Math.max(0, S.evade - dt * 2);
      else S.evade += dt;
      const need = 7 + lv * 5;
      if (S.evade > need) {
        S.heat = 0;
        S.evade = 0;
        toast("You lost them", "teal");
        SND.good();
      }
      const T = P.veh || P,
        cl = cops.some((c) => hyp(c.x - T.x, c.z - T.z) < 7.5 && Math.abs(c.y - T.y) < 3),
        sl = hyp(T.vx || 0, T.vz || 0) < 2.4;
      if (cl && sl && !P.air) bust += dt;
      else bust = Math.max(0, bust - dt * 1.5);
      if (bust > 3.2) {
        bust = 0;
        pulled();
      }
    } else {
      bust = 0;
      for (let i = cars.length - 1; i >= 0; i--)
        if (cars[i].ai === "patrol") {
          const c = cars[i];
          if (hyp(c.x - P.x, c.z - P.z) > 150 || ((c.off = (c.off || 0) + dt) > 14 && hyp(c.x - P.x, c.z - P.z) > 70))
            cars.splice(i, 1);
        }
    }
  };
  const pulled = () =>
    ms && ms.q.id !== "ledger"
      ? (() => {
          const f = Math.min(S.cash, 100);
          S.cash -= f;
          S.heat = 0;
          SND.bad();
          toast(`Ticket: ${money(f)}. Drive on.`, "rose");
          save();
        })()
      : fade(() => {
          const f = Math.min(S.cash, 80 + Math.round(S.heat) * 60);
          S.cash -= f;
          S.heat = 0;
          for (let i = cars.length - 1; i >= 0; i--) if (cars[i].ai === "patrol") cars.splice(i, 1);
          leaveNow();
          put(-515, 235, Math.PI / 2);
          if (ms) failM("Patrol pulled you over.");
          else toast(`Pulled over. ${money(f)} fine.`, "rose");
          save();
        });
  /* ---------- people ---------- */
  const SK = ["#c98f6b", "#8a5638", "#5b3423", "#e3b592", "#a86f4a", "#f0c8a8"].map(hex),
    TP = [
      "#ff6b5b",
      "#2bb3c0",
      "#f4efe4",
      "#ffc72c",
      "#3a3f5c",
      "#e85d9e",
      "#7fae6a",
      "#ffffff",
      "#1e2230",
      "#c78f5a",
    ].map(hex),
    BT = ["#26324f", "#1c1c24", "#c9b79a", "#5a6b7d", "#f0e8da", "#7a4a3a"].map(hex),
    HR = ["#17110e", "#3a2417", "#6b4326", "#c79a5a", "#2a1c1a", "#8a3a22"].map(hex);
  const look = () => [pick(SK), pick(TP), pick(BT), pick(HR)],
    HERO = [
      { n: "Nova", c: [hex("#a5683f"), hex("#f0b429"), hex("#2b3b5e"), hex("#1d1210")], fl: 1, s: 0.97 },
      { n: "Cal", c: [hex("#7a4a30"), hex("#d8502f"), hex("#3a3a44"), hex("#14100e")], fl: 2, s: 1.03 },
    ];
  const peds = [],
    SHOUT = ["Hey!", "Watch it!", "Sidewalk!", "Easy!", "Are you serious?", "Learn to drive!"];
  const pedPos = (p) => {
    if (p.k === 0) {
      const h = 35.3 - p.lane,
        q = ((p.u % (8 * h)) + 8 * h) % (8 * h),
        s = (q / (2 * h)) | 0,
        r = q - s * 2 * h - h,
        b = p.b;
      p.x = b.cx + (s === 0 ? r : s === 1 ? h : s === 2 ? -r : -h);
      p.z = b.cz + (s === 0 ? -h : s === 1 ? r : s === 2 ? h : -r);
      p.yaw = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][s] + (p.d < 0 ? Math.PI : 0);
      p.y = 6.2;
    } else if (p.k === 1) {
      p.x = p.lx;
      p.z = p.u;
      p.yaw = p.d > 0 ? 0 : Math.PI;
      p.y = 6.24;
    } else if (p.k === 3) {
      p.x = p.u;
      p.z = p.lx;
      p.yaw = p.d > 0 ? Math.PI / 2 : -Math.PI / 2;
      p.y = ground(p.x, p.z, 40);
    }
  };
  const spawnP = (first) => {
    const a = rnd(TAU),
      r = first ? rnd(8, 80) : rnd(48, 88),
      x = P.x + Math.cos(a) * r,
      z = P.z + Math.sin(a) * r;
    if (!first && r < 70 && (x - C.x) * Math.sin(C.yaw) + (z - C.z) * Math.cos(C.yaw) > 0 && r < 62) return;
    const p = {
      v: rnd(1.1, 1.7),
      d: Math.random() < 0.5 ? 1 : -1,
      phase: rnd(6),
      c: look(),
      fl: pick([0, 1, 1, 2, 4, 5, 0]),
      s: rnd(0.93, 1.06),
      st: 0,
      amp: 1,
      x,
      z,
    };
    if (x < -1035 && x > -1098 && Math.abs(z) < 470) {
      p.k = 2;
      p.x = x;
      p.z = z;
      p.y = M.terr(x, z);
      if (p.y < 0.5) return;
      p.yaw = rnd(TAU);
      p.pose = pick([2, 2, 0, 4, 0, 5]);
      p.fl = 4 + (p.fl & 1);
      if (p.pose === 2) p.yaw = rnd(-0.4, 0.4);
      p.amp = 0;
    } else if (x < -1060 && x > -1285 && z > 79 && z < 101) {
      p.k = 2;
      p.y = 7.02;
      p.yaw = rnd(TAU);
      p.pose = pick([4, 4, 0, 5]);
      p.amp = 0;
    } else if (x > -1034 && x < -1018 && Math.abs(z) < 480) {
      p.k = 1;
      p.lx = clamp(x, -1031, -1020);
      p.u = z;
      if (Math.random() < 0.2) {
        p.v = 3.4;
        p.amp = 1.6;
        p.fl = 4 + (p.fl & 3);
      }
    } else if (M.inCity(x, z, 0)) {
      const i = Math.floor((x - M.CITY.x0) / 90),
        j = Math.floor((z - M.CITY.z0) / 90),
        b = M.blocks.find((b) => b.i === i && b.j === j);
      if (!b) return;
      p.k = 0;
      p.b = b;
      p.lane = rnd(-0.6, 1.6);
      p.u = rnd(280);
    } else if (x > 705 && x < 1005 && Math.abs(z - 640) < 60) {
      p.k = 3;
      p.lx = 640 + (z > 640 ? 1 : -1) * rnd(8.2, 9.4);
      p.u = x;
      p.v *= 0.8;
    } else return;
    if (p.k !== 2) pedPos(p);
    if (first && hyp(p.x - P.x, p.z - P.z) < 4) return;
    peds.push(p);
  };
  const stepPeds = (dt) => {
    const n =
      S.mode === "load"
        ? 0
        : Math.round((G.q > 1 ? 26 : 52) * (S.hour < 5.5 || S.hour > 23.5 ? 0.45 : 1) * (1 - S.storm * 0.5));
    if (peds.length < n) for (let i = 0; i < 3; i++) spawnP();
    const T = P.veh,
      tv = T ? hyp(T.vx, T.vz) : 0;
    for (let i = peds.length - 1; i >= 0; i--) {
      const p = peds[i],
        D = hyp(p.x - P.x, p.z - P.z);
      if (D > 105 && !p.keep) {
        peds.splice(i, 1);
        continue;
      }
      if (p.leap > 0) {
        p.leap -= dt;
        p.x += p.jx * dt;
        p.z += p.jz * dt;
        p.pose = 7;
        p.road = 0;
        const w = walls(p.x, p.z, 0.4, p.y, p.y + 1.6);
        if (w) {
          p.x += w[0];
          p.z += w[1];
        }
        if (p.leap <= 0) {
          p.mad = 2.6;
          p.pose = 5;
          p.amp = 0;
          say3(p, pick(SHOUT));
        }
        continue;
      }
      if (T && tv > 5 && D < 4 + tv * 0.42 && Math.abs(T.y - p.y) < 3) {
        const dx = p.x - T.x,
          dz = p.z - T.z,
          f = (dx * T.vx + dz * T.vz) / tv,
          l = (dz * T.vx - dx * T.vz) / tv;
        if (f > -1 && f < 3 + tv * 0.42 && Math.abs(l) < 2.3) {
          const s = l >= 0 ? 1 : -1;
          p.jx = (-T.vz / tv) * s * 7.5;
          p.jz = (T.vx / tv) * s * 7.5;
          p.leap = 0.5;
          p.yaw = Math.atan2(p.jx, p.jz);
          S.near = (S.near || 0) + 1;
          continue;
        }
      }
      if (p.mad > 0) {
        p.mad -= dt;
        p.yaw += wrap(Math.atan2(P.x - p.x, P.z - p.z) - p.yaw) * dt * 6;
        if (p.mad <= 0) {
          p.pose = p.k === 2 ? 0 : 0;
          p.back = 1;
        }
        continue;
      }
      if (p.k === 2) {
        if (!P.veh && D < 1 && D > 0.01) {
          p.x += ((p.x - P.x) / D) * dt * 3;
          p.z += ((p.z - P.z) / D) * dt * 3;
        }
        p.phase += dt * 0.2;
        continue;
      }
      if (p.k === 9) continue;
      p.phase += p.v * dt * (p.amp > 1.2 ? 3 : 4.1);
      p.amp = p.v > 2.6 ? 1.6 : 1;
      p.pose = 0;
      p.u += p.v * p.d * dt;
      const ox = p.x,
        oz = p.z;
      pedPos(p);
      if (p.back) {
        const nx = p.x,
          nz = p.z,
          q = Math.min(1, dt * 2);
        p.x = lerp(ox, nx, q);
        p.z = lerp(oz, nz, q);
        if (hyp(p.x - nx, p.z - nz) < 0.3) p.back = 0;
      }
      if (p.k === 1 && Math.abs(p.u) > 478) p.d *= -1;
      if (p.k === 3 && (p.u < 706 || p.u > 1004)) p.d *= -1;
      if (!P.veh && D < 0.75 && D > 0.01) {
        P.x += ((P.x - p.x) / D) * 0.05;
        P.z += ((P.z - p.z) / D) * 0.05;
      }
    }
  };
  const bubbles = [];
  const say3 = (o, t) => {
    if (bubbles.length < 5) bubbles.push({ o, t, l: 2 });
  };
  /* ---------- the player ---------- */
  const P = {
    x: -1026,
    y: 6.3,
    z: -66,
    yaw: -Math.PI / 2,
    vx: 0,
    vy: 0,
    vz: 0,
    air: 0,
    phase: 0,
    amp: 0,
    pose: 0,
    veh: null,
    craft: null,
    chute: 0,
    swim: 0,
    fallY: 0,
  };
  const C = {
    x: 0,
    y: 0,
    z: 0,
    yaw: -Math.PI / 2,
    pitch: 0.16,
    idle: 0,
    fov: 60,
    dist: 5,
    roll: 0,
    tx: 0,
    ty: 0,
    tz: 0,
  };
  const crafts = [];
  const initCrafts = () => {
    M.PADS.forEach(([x, z], i) => {
      const y = M.terr(x, z) + 0.2;
      crafts.push({
        k: "heli",
        m: A.helis[i],
        x,
        y,
        z,
        yaw: i ? -1 : 1.6,
        vx: 0,
        vy: 0,
        vz: 0,
        pitch: 0,
        roll: 0,
        rpm: 0,
        hx: x,
        hz: z,
      });
    });
    M.DOCK.forEach(([x, z, yaw], i) =>
      crafts.push({
        k: "boat",
        m: A.boats[i],
        x: x - (i < 2 ? 8 : 0),
        y: 0,
        z,
        yaw,
        vx: 0,
        vz: 0,
        vy: 0,
        pitch: 0,
        roll: 0,
        rpm: 0,
        w: 0,
      }),
    );
  };
  const put = (x, z, yaw = 0, y) => {
    P.x = x;
    P.z = z;
    P.y = y ?? ground(x, z);
    P.vx = P.vy = P.vz = 0;
    P.air = 0;
    P.chute = 0;
    P.yaw = yaw;
    C.yaw = yaw;
    C.idle = 0;
    P.fallY = P.y;
    G.reset();
    traffic.length = 0;
    peds.length = 0;
    P.warm = 1;
  };
  const leaveNow = () => {
    const v = P.veh || P.craft;
    if (!v) return;
    P.veh = P.craft = null;
    P.pose = 0;
    P.x = v.x + Math.cos(v.yaw) * 1.7;
    P.z = v.z - Math.sin(v.yaw) * 1.7;
    P.y = ground(P.x, P.z, v.y + 2.4);
    P.fallY = P.y;
  };
  const exit = () => {
    const v = P.veh || P.craft;
    if (!v) return;
    const sp = hyp(v.vx, v.vz);
    if (P.veh && sp > 6) {
      toast("Slow down first");
      return;
    }
    SND.door();
    const w = P.craft && v.k === "boat" ? 1 : 0;
    P.veh = P.craft = null;
    P.pose = 0;
    for (const s of [1, -1]) {
      const o = w ? 3.4 : v.k === "heli" ? 2.4 : 1.75,
        x = v.x + Math.cos(v.yaw) * o * s,
        z = v.z - Math.sin(v.yaw) * o * s;
      P.x = x;
      P.z = z;
      if (!walls(x, z, 0.35, v.y, v.y + 1.6) && (!w || M.ground(x, z) > -0.6)) break;
    }
    P.y = Math.max(ground(P.x, P.z, v.y + 2.4), v.k === "heli" ? v.y : -9);
    P.vx = v.vx * 0.6;
    P.vz = v.vz * 0.6;
    P.vy = 0;
    P.air = P.y > ground(P.x, P.z, P.y + 0.5) + 0.4 ? 1 : 0;
    P.fallY = P.y;
    P.yaw = v.yaw;
    if (P.veh === null && v.type) v.brake = 0;
  };
  const enterable = () => {
    let b = null,
      bd = 3.4;
    const t = (o, k, ex = 0) => {
      const d = hyp(o.x - P.x, o.z - P.z) - ex;
      if (d < bd && Math.abs(o.y - P.y) < (k === "craft" ? 4.8 : 2.6)) {
        bd = d;
        b = [k, o];
      }
    };
    for (const c of cars) if (!c.sink) t(c, "car");
    for (const c of pkNear) t(c, "park");
    for (const c of traffic) if (c.v < 9) t(c, "traffic");
    for (const c of crafts) t(c, "craft", c.k === "boat" ? 3.5 : 1.5);
    return b;
  };
  const enter = (k, o) => {
    SND.door();
    let c = o;
    if (k === "park") c = unpark(o);
    else if (k === "traffic") {
      const i = traffic.indexOf(o);
      c = loosen(o, i);
      const q = {
        k: 2,
        pose: 5,
        mad: 4,
        x: o.x + Math.cos(o.yaw) * 2.2,
        z: o.z - Math.sin(o.yaw) * 2.2,
        yaw: o.yaw,
        phase: 0,
        amp: 0,
        c: look(),
        fl: pick([0, 1, 2]),
        s: 1,
        v: 1,
        d: 1,
      };
      q.y = ground(q.x, q.z, o.y + 2);
      peds.push(q);
      say3(q, pick(["My car!", "Seriously?!", "Thief!", "I just waxed it!"]));
      heatUp(cars.some((c) => c.ai === "patrol") ? 1 : 0.55, "Someone called patrol");
    } else if (k === "car" && c.ai === "patrol") {
      c.ai = null;
      heatUp(1.2);
    }
    if (k === "craft") {
      P.craft = c;
      P.pose = 1;
    } else {
      c.ai = null;
      P.veh = c;
      P.pose = 1;
      c.mine = 1;
      for (const q of cars) if (q !== c) q.mine = 0;
      if (o.type && !S.saidRadio) {
        S.saidRadio = 1;
        toast(SND.STA[SND.st].n);
      }
    }
    P.chute = 0;
    P.swim = 0;
    C.idle = 2;
  };
  const stepFoot = (i, dt) => {
    const wl = M.waterAt(P.x, P.z),
      g = ground(P.x, P.z, P.y + 0.55),
      mag = Math.min(1, hyp(i.x, i.y)),
      h = C.yaw - Math.atan2(i.x, i.y);
    P.swim = g < wl - 1.15 && P.y < wl - 0.6 ? 1 : 0;
    if (P.chute) {
      const tf = C.yaw;
      P.yaw = wrap(P.yaw - i.x * 1.5 * dt);
      const sp = lerp(9, 15, clamp(i.y * 0.5 + 0.5, 0, 1)),
        sk = i.y < -0.3 ? 2.6 : 3.6 + Math.max(0, i.y) * 2.2;
      P.vx += (Math.sin(P.yaw) * sp - P.vx) * dt * 1.6;
      P.vz += (Math.cos(P.yaw) * sp - P.vz) * dt * 1.6;
      P.vy += (-sk - P.vy) * dt * 3;
      P.pose = 3;
      P.amp = 0;
    } else {
      const run = (i.run || mag > 0.92) && !P.swim,
        ts = mag < 0.08 ? 0 : P.swim ? 2.4 : run ? 7 : 1.9 + mag * 1.2;
      if (mag > 0.08) {
        const d = wrap(h - P.yaw);
        P.yaw = wrap(P.yaw + d * Math.min(1, dt * (P.air ? 3 : 11)));
      }
      const ac = P.air ? 1.6 : 9;
      P.vx += (Math.sin(mag > 0.08 ? h : P.yaw) * ts - P.vx) * Math.min(1, dt * ac);
      P.vz += (Math.cos(mag > 0.08 ? h : P.yaw) * ts - P.vz) * Math.min(1, dt * ac);
      const sp = hyp(P.vx, P.vz);
      P.amp += ((P.air ? 0.3 : sp < 0.3 ? 0 : sp < 3.4 ? 1 : 1.6) - P.amp) * Math.min(1, dt * 9);
      const o = P.phase;
      P.phase += sp * dt * (sp > 3.4 ? 2.15 : 3.5);
      if (!P.air && !P.swim && sp > 0.6 && Math.floor(o / Math.PI) !== Math.floor(P.phase / Math.PI))
        SND.step(M.biome(P.x, P.z, P.y) === 2);
      P.pose = P.swim ? 6 : P.air && P.vy < -9 ? 7 : 0;
      if (i.jump && !P.air && !P.swim) {
        P.vy = 6.6;
        P.air = 1;
        P.fallY = P.y;
        SND.jump();
      }
    }
    P.x += P.vx * dt;
    P.z += P.vz * dt;
    for (let k = 0; k < 2; k++) {
      const w = walls(P.x, P.z, 0.38, P.y, P.y + 1.7);
      if (w) {
        P.x += w[0];
        P.z += w[1];
        if (P.chute && k === 0) {
          P.vx *= 0.3;
          P.vz *= 0.3;
        }
      }
    }
    M.postsNear(P.x, P.z, (p) => {
      if (p.gone) return;
      const dx = P.x - p.x,
        dz = P.z - p.z,
        d = hyp(dx, dz);
      if (d < p.r + 0.32 && d > 0.01) {
        P.x += (dx / d) * (p.r + 0.32 - d);
        P.z += (dz / d) * (p.r + 0.32 - d);
      }
    });
    for (const c of near)
      if (c.type && near2(c, P, 3.4)) {
        const s = SP[c.type],
          dx = P.x - c.x,
          dz = P.z - c.z,
          sn = Math.sin(c.yaw),
          cs = Math.cos(c.yaw),
          f = dx * sn + dz * cs,
          l = dx * cs - dz * sn,
          hw = s.W / 2 + 0.34,
          hl = s.L / 2 + 0.3;
        if (Math.abs(l) < hw && Math.abs(f) < hl) {
          if (hw - Math.abs(l) < hl - Math.abs(f)) {
            const q = (hw - Math.abs(l)) * Math.sign(l || 1);
            P.x += cs * q;
            P.z -= sn * q;
          } else {
            const q = (hl - Math.abs(f)) * Math.sign(f || 1);
            P.x += sn * q;
            P.z += cs * q;
          }
          if (hyp(c.vx, c.vz) > 7 && !P.tum) {
            P.tum = 1.1;
            P.vx = c.vx * 0.7;
            P.vz = c.vz * 0.7;
            P.vy = 4;
            P.air = 1;
            SND.hit(0.5);
            shake = 0.4;
          }
        }
      }
    P.tum = Math.max(0, (P.tum || 0) - dt);
    P.x = clamp(P.x, -1970, 1970);
    P.z = clamp(P.z, -1970, 1970);
    const g2 = ground(P.x, P.z, P.y + 0.55);
    if (P.swim) {
      P.y += (wl - 1.02 + 0.06 * Math.sin(S.t * 2) - P.y) * Math.min(1, dt * 5);
      P.vy = 0;
      P.air = 0;
      P.fallY = P.y;
      return;
    }
    if (P.air || P.chute) {
      if (!P.chute) P.vy = Math.max(-55, P.vy - 19 * dt);
      P.y += P.vy * dt;
      P.fallY = Math.max(P.fallY, P.y);
      if (P.y <= g2) {
        const drop = P.fallY - g2,
          ch = P.chute;
        P.y = g2;
        P.air = 0;
        P.chute = 0;
        P.fallY = P.y;
        P.landed = S.t;
        if (!ch && drop > 17 && P.vy < -20) {
          SND.hit(1);
          fade(() => {
            const q = M.roadSnap(P.x, P.z);
            const o = at(q.e, 1, clamp(q.s, 16, q.e.len - 10), 9.2, {});
            put(o.x, o.z, 0);
            S.cash = Math.max(0, S.cash - 50);
            toast("Gale County Clinic patched you up. $50.", "rose");
            if (ms) failM("You took a bad fall.");
          });
        } else if (P.vy < -7) SND.hit(0.15);
        P.vy = 0;
      } else if (P.y < wl - 0.9 && g2 < wl - 1.1) {
        SND.splash();
        for (let k = 0; k < 14; k++)
          A.puff(P.x, wl, P.z, rnd(-3, 3), rnd(2, 6), rnd(-3, 3), [1, 1, 1], 0.5, 0.8, 0.6, 9);
        P.air = 0;
        P.chute = 0;
        P.swim = 1;
        P.vy = 0;
        P.fallY = P.y;
      }
    } else if (g2 < P.y - 0.6) {
      P.air = 1;
      P.vy = 0;
      P.fallY = P.y;
    } else P.y += (g2 - P.y) * Math.min(1, dt * 18);
  };
  const stepHeli = (c, i, dt) => {
    const me = P.craft === c;
    c.rpm += ((me ? 1 : 0) - c.rpm) * dt * (me ? 0.9 : 0.5);
    const g = ground(c.x, c.z, c.y + 2) + 0.2,
      on = c.y <= g + 0.05;
    if (c.rpm > 0.5) {
      const ty = (i.up ? 13 : 0) - (i.dn ? 10 : 0);
      c.vy += (ty * c.rpm - c.vy) * dt * 1.8;
      if (!on) {
        c.yaw = wrap(c.yaw - i.x * 1.35 * dt);
        c.pitch += (i.y * 0.34 - c.pitch) * dt * 2.4;
        c.roll += (i.x * 0.32 - c.roll) * dt * 2.6;
        const f = c.pitch * 46 - 0,
          sn = Math.sin(c.yaw),
          cs = Math.cos(c.yaw);
        c.vx += (sn * f * 1.9 - c.vx * 0.72) * dt * 1.1;
        c.vz += (cs * f * 1.9 - c.vz * 0.72) * dt * 1.1;
      }
    } else c.vy -= 12 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.z += c.vz * dt;
    c.y = Math.min(c.y, 480);
    const g2 = ground(c.x, c.z, c.y + 2) + 0.2;
    if (c.y <= g2) {
      if (c.vy < -7 && me) {
        SND.hit(0.5);
        shake = 0.4;
      }
      c.y = g2;
      c.vy = Math.max(0, c.vy);
      c.vx *= 1 - Math.min(1, dt * 5);
      c.vz *= 1 - Math.min(1, dt * 5);
      c.pitch *= 1 - dt * 5;
      c.roll *= 1 - dt * 5;
    }
    const w = walls(c.x, c.z, 3.4, c.y, c.y + 3);
    if (w) {
      c.x += w[0];
      c.z += w[1];
      const d = hyp(...w) || 1,
        v = bounce(c, w[0] / d, w[1] / d, 0, 0, 0.5);
      if (v > 4 && me) {
        SND.hit(clamp(v / 20, 0.2, 1));
        shake = 0.5;
      }
    }
    c.w = 0;
    c.x = clamp(c.x, -2300, 1960);
    c.z = clamp(c.z, -1960, 1960);
    c.v = hyp(c.vx, c.vz);
  };
  const stepBoat = (c, i, dt) => {
    const me = P.craft === c,
      sn = Math.sin(c.yaw),
      cs = Math.cos(c.yaw);
    let vf = c.vx * sn + c.vz * cs,
      vl = c.vx * cs - c.vz * sn;
    const thr = me ? i.t : 0,
      wv = Math.sin(S.t * 1.1 + c.x * 0.05) * 0.16 + Math.sin(S.t * 1.7 + c.z * 0.07) * 0.1,
      k = 1 + S.storm * 2.4;
    vf += (thr > 0 ? 13 * thr * Math.max(0, 1 - vf / 34) : 7 * thr) * dt - vf * dt * 0.12;
    vl *= Math.exp(-2.2 * dt);
    c.w += ((me ? -i.s : 0) * clamp(Math.abs(vf) / 8, 0, 1) * 1.15 * Math.sign(vf || 1) - c.w) * dt * 3;
    c.yaw = wrap(c.yaw + c.w * dt);
    c.vx = sn * vf + cs * vl;
    c.vz = cs * vf - sn * vl;
    const ox = c.x,
      oz = c.z;
    c.x = clamp(c.x + c.vx * dt, -2300, 1000);
    c.z = clamp(c.z + c.vz * dt, -1950, 1950);
    if (M.terr(c.x + sn * 2.5, c.z + cs * 2.5) > -0.75 || M.terr(c.x, c.z) > -0.75) {
      c.x = ox;
      c.z = oz;
      const h = hyp(c.vx, c.vz);
      if (h > 5 && me) {
        SND.hit(0.3);
        shake = 0.3;
      }
      c.vx *= -0.25;
      c.vz *= -0.25;
    }
    c.v = vf;
    c.y += (wv * k + clamp(vf * 0.008, 0, 0.3) - c.y) * dt * 4;
    c.pitch += (clamp(vf * 0.006, 0, 0.16) + Math.sin(S.t * 1.3 + c.x * 0.06) * 0.03 * k - c.pitch) * dt * 4;
    c.roll += (-c.w * 0.22 + Math.sin(S.t * 0.9 + c.z * 0.05) * 0.03 * k - c.roll) * dt * 4;
    if (me && vf > 6 && Math.random() < dt * 46)
      A.puff(
        c.x - sn * 3.2 + rnd(-0.6, 0.6),
        0.25,
        c.z - cs * 3.2 + rnd(-0.6, 0.6),
        -sn * 2 + rnd(-1.4, 1.4),
        rnd(1, 3.4),
        -cs * 2 + rnd(-1.4, 1.4),
        [1, 1, 1],
        rnd(0.7, 1.5),
        0.9,
        0.5,
        5,
      );
  };
  /* ---------- controls: touch, keyboard, gamepad ---------- */
  const kd = {},
    T = { x: 0, y: 0, on: 0, look: null },
    B = { gas: 0, brk: 0, hb: 0, up: 0, dn: 0, act: 0, jump: 0 },
    I = { x: 0, y: 0, t: 0, s: 0, hb: 0, up: 0, dn: 0, run: 0, jump: 0, act: 0, actP: 0 };
  let W = 0,
    H = 0,
    dpr = 1,
    rot = false,
    touch = matchMedia("(pointer:coarse)").matches;
  const fit = () => {
    const iw = innerWidth,
      ih = innerHeight;
    touch = touch || matchMedia("(pointer:coarse)").matches;
    rot = touch && ih > iw * 1.05 && Math.min(iw, ih) < 640;
    W = rot ? ih : iw;
    H = rot ? iw : ih;
    app.style.width = W + "px";
    app.style.height = H + "px";
    app.style.transform = rot ? `translateX(${iw}px) rotate(90deg)` : "none";
    app.style.fontSize = clamp(Math.min(H / 25, W / 48), 13, 19) + "px";
    app.classList.toggle("touch", touch);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxC.width = W * dpr;
    fxC.height = H * dpr;
    const m = hudC.offsetWidth || 130;
    hudC.width = hudC.height = Math.round(m * dpr);
    if (S.mode !== "load") G.size(W, H, dpr);
    big.fit?.();
  };
  const loc = (e) => (rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]),
    lr = (el) => {
      const r = el.getBoundingClientRect();
      return rot
        ? { x: r.top, y: innerWidth - r.right, w: r.height, h: r.width }
        : { x: r.left, y: r.top, w: r.width, h: r.height };
    };
  const stick = $("#stick"),
    knob = $("#knob"),
    ptr = new Map();
  fxC.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    SND.init();
    if (S.mode !== "play") return;
    const [x, y] = loc(e);
    try {
      fxC.setPointerCapture(e.pointerId);
    } catch (_) {}
    if (e.pointerType !== "mouse" && !touch) {
      touch = true;
      fit();
    }
    if (e.pointerType !== "mouse" && x < W * 0.42 && y > H * 0.25 && !T.on) {
      T.on = e.pointerId || 1;
      T.id = e.pointerId;
      T.ox = x;
      T.oy = y;
      stick.style.left = x + "px";
      stick.style.top = y + "px";
      stick.classList.add("on");
      ptr.set(e.pointerId, "s");
    } else ptr.set(e.pointerId, [x, y]);
  });
  fxC.addEventListener("pointermove", (e) => {
    const p = ptr.get(e.pointerId);
    if (!p) return;
    const [x, y] = loc(e);
    if (p === "s") {
      const R = H * 0.13;
      let dx = (x - T.ox) / R,
        dy = (y - T.oy) / R;
      const l = hyp(dx, dy);
      if (l > 1) {
        dx /= l;
        dy /= l;
      }
      T.x = dx;
      T.y = -dy;
      knob.style.transform = `translate(${dx * R * 0.8}px,${dy * R * 0.8}px)`;
    } else {
      const k = touch ? 0.0062 : 0.005;
      C.yaw = wrap(C.yaw - (x - p[0]) * k);
      C.pitch = clamp(C.pitch + (y - p[1]) * k * 0.7, -0.5, 1.25);
      C.idle = 0;
      p[0] = x;
      p[1] = y;
    }
  });
  const up = (e) => {
    const p = ptr.get(e.pointerId);
    ptr.delete(e.pointerId);
    if (p === "s") {
      T.on = 0;
      T.x = T.y = 0;
      stick.classList.remove("on");
      knob.style.transform = "";
    }
  };
  fxC.addEventListener("pointerup", up);
  fxC.addEventListener("pointercancel", up);
  for (const b of document.querySelectorAll("[data-hold]")) {
    const k = b.dataset.hold,
      on = (e) => {
        e.preventDefault();
        SND.init();
        B[k] = 1;
        if (k === "act") I.actP = 1;
        b.classList.add("dn");
        try {
          b.setPointerCapture(e.pointerId);
        } catch (_) {}
      },
      off = () => {
        B[k] = 0;
        b.classList.remove("dn");
      };
    b.addEventListener("pointerdown", on);
    b.addEventListener("pointerup", off);
    b.addEventListener("pointercancel", off);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  const MAPK = {
    w: "u",
    arrowup: "u",
    s: "d",
    arrowdown: "d",
    a: "l",
    arrowleft: "l",
    d: "r",
    arrowright: "r",
    " ": "sp",
    shift: "sh",
    e: "act",
    f: "act",
    c: "dn",
    control: "dn",
  };
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(),
      m = MAPK[k];
    if (S.mode === "play") {
      if (m) {
        e.preventDefault();
        if (m === "act" && !e.repeat) I.actP = 1;
        kd[m] = 1;
        return;
      }
      if (e.repeat) return;
      if (k === "m") openMap();
      else if (k === "p" || k === "escape") pause();
      else if (k === "h") SND.horn();
      else if (k === "r") radio();
      else if (k === "v") S.cam = (S.cam + 1) % 3;
      else if (k === "tab") {
      }
    } else if (S.mode === "map" && (k === "m" || k === "escape")) closeMap();
    else if (S.mode === "pause" && (k === "p" || k === "escape")) resume();
  });
  addEventListener("keyup", (e) => {
    const m = MAPK[e.key.toLowerCase()];
    if (m) kd[m] = 0;
  });
  addEventListener("blur", () => {
    for (const k in kd) kd[k] = 0;
    for (const k in B) B[k] = 0;
  });
  let gpA = 0;
  const readInput = () => {
    let x = T.x + (kd.r ? 1 : 0) - (kd.l ? 1 : 0),
      y = T.y + (kd.u ? 1 : 0) - (kd.d ? 1 : 0),
      lt = 0,
      rt = 0,
      gs = 0,
      ga = 0;
    try {
      const g = navigator.getGamepads?.()[0];
      if (g) {
        const z = (v) => (Math.abs(v) > 0.15 ? v : 0);
        x += z(g.axes[0]);
        y -= z(g.axes[1]);
        const a = z(g.axes[2] || 0),
          b = z(g.axes[3] || 0);
        if (a || b) {
          C.yaw = wrap(C.yaw - a * 0.045);
          C.pitch = clamp(C.pitch + b * 0.03, -0.5, 1.25);
          C.idle = 0;
        }
        lt = g.buttons[6]?.value || 0;
        rt = g.buttons[7]?.value || 0;
        gs = g.buttons[0]?.pressed;
        ga = g.buttons[3]?.pressed || g.buttons[2]?.pressed;
        if (ga && !gpA) I.actP = 1;
        gpA = ga;
      }
    } catch (e) {}
    I.x = clamp(x, -1, 1);
    I.y = clamp(y, -1, 1);
    I.run = kd.sh;
    I.jump = B.jump || kd.sp || gs;
    I.s = I.x;
    I.hb = B.hb || (P.veh && kd.sp) || (P.veh && gs);
    I.t = clamp((B.gas ? 1 : 0) - (B.brk ? 1 : 0) + (kd.u ? 1 : 0) - (kd.d ? 1 : 0) + rt - lt, -1, 1);
    I.up = B.up || kd.sp || rt > 0.3;
    I.dn = B.dn || kd.dn || kd.sh || lt > 0.3;
    I.act = B.act || kd.act || ga;
  };
  /* ---------- camera ---------- */
  const stepCam = (dt) => {
    const v = P.veh || P.craft,
      o = v || P;
    C.idle += dt;
    let D, Hh, look;
    const sp = v ? hyp(v.vx, v.vz) : 0,
      big = P.craft?.k === "heli";
    if (v) {
      const m = [1, 1.45, 0.62][S.cam];
      D = (big ? 15 : P.craft ? 10 : 7.2 + (SP[v.type]?.L > 5 ? 1.2 : 0)) * m + sp * 0.028;
      Hh = big ? 2.6 : 1.35;
      look = 1.1;
      const f = v.v ?? 0;
      const hd = sp > 3 && !big ? Math.atan2(v.vx * Math.sign(f || 1), v.vz * Math.sign(f || 1)) : v.yaw;
      if (C.idle > 1.1) {
        const t = hd + 0,
          k = clamp(sp / 9, big ? 0.5 : 0, 1);
        C.yaw = wrap(C.yaw + wrap(t - C.yaw) * Math.min(1, dt * 3.2 * k));
        C.pitch += ((big ? 0.2 : 0.17) - C.pitch) * Math.min(1, dt * 2 * k);
      }
    } else {
      D = P.chute ? 9 : 4.3 * [1, 1.6, 0.62][S.cam];
      Hh = 1.45;
      look = 0.2;
      if (P.chute && C.idle > 1) C.yaw = wrap(C.yaw + wrap(P.yaw - C.yaw) * dt * 2);
      else if (touch && C.idle > 2.4 && hyp(P.vx, P.vz) > 2) C.yaw = wrap(C.yaw + wrap(P.yaw - C.yaw) * dt * 0.55);
    }
    C.dist += (D - C.dist) * Math.min(1, dt * 4);
    const sn = Math.sin(C.yaw),
      cs = Math.cos(C.yaw),
      cp = Math.cos(C.pitch),
      tx = o.x,
      ty = o.y + Hh,
      tz = o.z;
    let d = C.dist;
    const cx = () => tx - sn * cp * d,
      cy = () => ty + Math.sin(C.pitch) * d + 0.5,
      cz = () => tz - cs * cp * d;
    const b = blocked(tx, ty, tz, cx(), cy(), cz());
    if (b) d = Math.max(1.1, d * b - 0.5);
    let y = cy();
    const g = M.ground(cx(), cz(), y + 3) + 0.45,
      wl = M.waterAt(cx(), cz()) + 0.4;
    C.x = cx();
    C.z = cz();
    C.y = Math.max(y, g, g < wl ? wl : -99);
    C.tx = tx + sn * look * 2;
    C.ty = ty + 0.35;
    C.tz = tz + cs * look * 2;
    const tf = (touch || W / H > 1.5 ? 56 : 62) + clamp(sp - 12, 0, 45) * 0.42;
    C.fov += (tf - C.fov) * Math.min(1, dt * 3);
    C.roll = still ? 0 : v ? clamp((v.w || 0) * sp * 0.0011, -0.05, 0.05) : 0;
    shake = Math.max(0, shake - dt * 1.6);
    if (shake > 0 && !still) {
      C.x += rnd(-1, 1) * shake * 0.35;
      C.y += rnd(-1, 1) * shake * 0.35;
    }
  };
  /* ---------- things to find ---------- */
  const PINP = M.PINS.map(([x, z], i) => {
    let y = M.ground(x, z, 1e9);
    if (i === 0) y = 7;
    return [x, y + 1.7, z];
  });
  PINP[4] = [TB[3].x, TB[3].y + 90.4, TB[3].z]; // some sit on roofs: a job for the helicopter
  for (const p of PINP) {
    let y = p[1];
    const s = M.solidsAt(p[0], p[2]);
    if (s)
      for (const b of s)
        if (p[0] > b.x0 - 1 && p[0] < b.x1 + 1 && p[2] > b.z0 - 1 && p[2] < b.z1 + 1 && b.y1 + 1.7 > y) y = b.y1 + 1.7;
    p[1] = y;
    if (y > p[1] - 1 && s)
      for (const b of s)
        if (p[0] > b.x0 - 1 && p[0] < b.x1 + 1 && p[2] > b.z0 - 1 && p[2] < b.z1 + 1) {
          p[0] = clamp(p[0], b.x0 + 2, b.x1 - 2);
          p[2] = clamp(p[2], b.z0 + 2, b.z1 - 2);
        }
  }
  const stepPins = (dt) => {
    const o = P.veh || P.craft || P;
    PINP.forEach(([x, y, z], i) => {
      if (S.pins[i]) return;
      if (Math.abs(o.x - x) < 4 && Math.abs(o.z - z) < 4 && Math.abs(o.y + 1 - y) < 4.5) {
        S.pins[i] = 1;
        S.cash += 100;
        const n = Object.keys(S.pins).length;
        SND.pin();
        toast(`Pinwheel ${n} of ${PINP.length}. +$100`, "gold");
        if (n === PINP.length) {
          S.cash += 5000;
          toast("All 24 pinwheels. +$5,000", "gold");
        }
        save();
      }
    });
  };
  const land = (c) => {
    const d = hyp(c.x - (c.jx ?? c.x), c.z - (c.jz ?? c.z));
    if (c.airT > 0.9 && d > 16) {
      let near = -1;
      M.RAMPS.forEach(([x, z], i) => {
        if (hyp(c.jx - x, c.jz - z) < 16) near = i;
      });
      const pay = Math.round(d * 2);
      S.cash += pay;
      let t = `${Math.round(d)} m jump. +${money(pay)}`;
      if (near >= 0 && !S.jumps[near] && d > 22) {
        S.jumps[near] = 1;
        S.cash += 400;
        t = `Ramp ${Object.keys(S.jumps).length} of ${M.RAMPS.length} cleared: ${Math.round(d)} m. +${money(400 + pay)}`;
      }
      toast(t, "gold");
      SND.cash();
      S.jumpBest = Math.max(S.jumpBest || 0, d);
    }
  };
  const geysers = [];
  const AREAS = [
    [-1400, 980, 260, "Pelican Key"],
    [-1290, -1410, 210, "Cape Light"],
    [130, -1375, 270, "Lake Cobre"],
    [1000, -735, 470, "Red Mesa"],
    [850, 640, 230, "Dry Fork"],
    [1150, 1340, 470, "The Salt Flats"],
    [-690, 790, 170, "South Harbor"],
    [1245, 590, 150, "Sunrow"],
    [1300, 360, 190, "The Slot"],
    [-40, 40, 230, "The Grade"],
    [420, 110, 120, "The Junction"],
  ];
  const area = (x, z) => {
    if (M.inCity(x, z, 10)) {
      const i = clamp(Math.floor((x - M.CITY.x0) / 90), 0, 7),
        j = clamp(Math.floor((z - M.CITY.z0) / 90), 0, 9),
        k = M.zone(i, j);
      return i === 0
        ? "Ocean Strip"
        : i >= 6 && j <= 4
          ? "Palmetto Heights"
          : j >= 8
            ? "South Works"
            : i >= 2 && i <= 5 && j >= 2 && j <= 6
              ? "Meridian"
              : "Midtown";
    }
    if (Math.abs(z) < 560 && x < -1010 && x > -1300)
      return x < -1100 && z > 60 && z < 120 ? "The Pier" : "Solana Beach";
    for (const [a, b, r, n] of AREAS) if (hyp(x - a, z - b) < r) return n;
    if (M.terr(x, z) < -0.5) return "Gale Bay";
    if (x < -200 && z < -450) return "North Hills";
    if (x < 330 && z > 450) return "South Coast";
    return x > 230 ? "High Desert" : "The Hills";
  };
  /* ---------- story ---------- */
  let ms = null,
    offer = null,
    talkQ = [],
    talkT = 0,
    sub = null,
    hold = 0,
    ctxA = null,
    tgt = null,
    route = null,
    routeT = 0,
    taxi = null;
  const say = (...l) => {
    for (const q of l) talkQ.push(q);
    if (!sub) talkT = 0;
  };
  const dist = (q) => hyp((P.veh || P.craft || P).x - q.x, (P.veh || P.craft || P).z - q.z);
  const go = (x, z, t, o = {}) => ({
    txt: t,
    x,
    z,
    r: o.r || 9,
    ...o,
    tick: (v) => {
      const b = P.veh || P.craft || P;
      return (
        dist({ x, z }) < (o.r || 9) &&
        (o.y === undefined || b.y > o.y) &&
        (o.ymax === undefined || b.y < o.ymax) &&
        (!o.foot || !(P.veh || P.craft)) &&
        (!o.slow || hyp(b.vx, b.vz) < o.slow) &&
        (!o.need || o.need(v))
      );
    },
  });
  const work = (x, z, t, verb, sec, o = {}) => ({
    txt: t,
    x,
    z,
    r: o.r || 3.2,
    verb,
    sec,
    work: 1,
    ...o,
    tick: (v) => {
      if (P.veh || P.craft || dist({ x, z }) > (o.r || 3.2) || (o.y !== undefined && P.y < o.y)) {
        v._h = 0;
        return;
      }
      ctxA = { t: verb, hold: (v._h || 0) / sec, f: 0 };
      if (I.act) {
        v._h = (v._h || 0) + S.dt;
        P.pose = 8;
        P.vx *= 0.5;
        P.vz *= 0.5;
        if (Math.random() < S.dt * 7) {
          SND.fix();
          A.puff(
            P.x + Math.sin(P.yaw) * 0.7,
            P.y + 1.2,
            P.z + Math.cos(P.yaw) * 0.7,
            rnd(-1, 1),
            rnd(1, 2.5),
            rnd(-1, 1),
            [4, 3, 0.8],
            0.08,
            0.35,
            1,
            7,
          );
        }
        if (v._h >= sec) {
          v._h = 0;
          return true;
        }
      }
    },
  });
  const lend = (t, x, z, y) => {
    const c = mk(t, x, z, y, { y: ground(x, z) + 1, mine: 1 });
    for (const q of cars) q.mine = 0;
    for (const p of [...pkNear])
      if (hyp(p.x - x, p.z - z) < 5.5) {
        const a = pkGrid.get(M.CK(p.x, p.z)),
          i = a.indexOf(p);
        if (i >= 0) a.splice(i, 1);
        pkNear.splice(pkNear.indexOf(p), 1);
      }
    cars.push(c);
    return c;
  };
  const T14 = TB[13],
    YARD = [706, -738],
    DESK = [-1026, -60];
  const Q = [
    {
      id: "clock",
      name: "Clock In",
      at: [-1026, -58],
      who: "Odessa",
      pay: 600,
      brief: "A turbine just dropped off the board at Red Mesa.",
      steps: [
        {
          on: (v) => {
            S.hour = Math.max(17.7, Math.min(S.hour, 18.1));
            const q =
              [...cars, ...pkNear].find((c) => c === v.t) || mk("pickup", -1016.7, -52, 0, { color: "#d8502f", y: 8 });
            if (!cars.includes(q)) cars.push(q);
            v.t = q;
            say(
              ["Odessa", "Turbine 14 just dropped off the board, and you're at the beach. Of course you are."],
              ["You", "I was watching the wind. Professionally."],
              ["Odessa", "Your truck's at the curb. Red Mesa, over the Grade. Bring your harness."],
            );
          },
          txt: "Get in your truck",
          get x() {
            return ms?.v.t?.x ?? -1016;
          },
          get z() {
            return ms?.v.t?.z ?? -52;
          },
          r: 4,
          tick: (v) => P.veh === v.t,
        },
        {
          ...go(...YARD, "Drive to the Red Mesa yard", { r: 13 }),
          on: () =>
            setTimeout(
              () =>
                say(
                  ["Odessa", "Take Center Street east until the city runs out, then keep going."],
                  ["Odessa", "Sun's going down behind you. Try not to stare at it in the mirror."],
                ),
              5000,
            ),
        },
        go(T14.x + 5, T14.z + 4, "Drive to turbine 14", { r: 16 }),
        {
          txt: "Climb the tower",
          x: T14.x,
          z: T14.z,
          r: 8,
          on: () =>
            say(
              ["Odessa", "Fourteen has a stuck pitch motor. Two hundred and eighty feet up. Elevator's out."],
              ["You", "The elevator is always out."],
            ),
          tick: () => P.top === 13,
        },
        work(T14.x + 8.6 * Math.sin(1.79), T14.z + 8.6 * Math.cos(1.79), "Free the pitch motor", "Fix it", 3, {
          r: 16,
          y: T14.y + 80,
        }),
        {
          on: (v) => {
            T14.stop = 0;
            S.hour = Math.max(S.hour, 18.6);
            SND.power();
            say(
              ["Odessa", "Fourteen's back. Look at that, one more light on in the city."],
              ["Odessa", "Your chute's packed. Fastest way down is the way you like."],
            );
          },
          txt: "Jump, open your chute, and land in the yard",
          x: YARD[0],
          z: YARD[1],
          r: 16,
          tick: (v) => {
            if (P.chute) v.c = 1;
            if (v.c && !P.air && !P.chute && S.t - P.landed < 2) {
              if (dist({ x: YARD[0], z: YARD[1] }) < 24) return true;
              v.c = 0;
              if (P.y < T14.y + 60) v.w = 1;
            }
            return v.w && dist({ x: YARD[0], z: YARD[1] }) < 14;
          },
        },
        {
          on: () =>
            say([
              "Odessa",
              "That's one fixed. Four more tripped offline this week, all when the price was high. That's not wear. That's a pattern.",
            ]),
          tick: (v) => ms.t > 2,
        },
      ],
    },
    {
      id: "freight",
      name: "Hot Freight",
      at: [-640, 738],
      who: "Odessa",
      pay: 900,
      brief: "A main bearing landed at the harbor. It has to be on the mesa tonight.",
      steps: [
        {
          on: (v) => {
            v.t = mk("van", -634, 748, 2.2, { color: "#f4efe4", y: 7 });
            cars.push(v.t);
            say(
              [
                "Odessa",
                "There's a main bearing in that van worth more than both our trucks. Bring it up in one piece.",
              ],
              ["You", "Define one piece."],
            );
          },
          txt: "Get in the van",
          get x() {
            return ms?.v.t?.x ?? -634;
          },
          get z() {
            return ms?.v.t?.z ?? 748;
          },
          r: 4,
          tick: (v) => P.veh === v.t,
        },
        {
          ...go(...YARD, "Deliver the bearing to Red Mesa", { r: 13, need: (v) => P.veh === v.t }),
          time: 215,
          on: (v) => {
            v.t.hits = 0;
          },
          meter: (v) => ["Bearing", clamp(1 - v.t.hits / 95, 0, 1)],
          fail: (v) => (v.t.hits > 95 ? "The bearing is scrap." : v.t.sink > 1 ? "The bearing is in the water." : 0),
        },
        {
          on: () =>
            say(
              ["Odessa", "Not a scratch. Well. Fewer than I expected."],
              ["Odessa", "Somebody at Meridian Trading asked the harbor how long we'd be down. Before we were down."],
            ),
          tick: (v) => ms.t > 2,
        },
      ],
    },
    {
      id: "tail",
      name: "Paper Trail",
      at: [-605, -9.6],
      who: "Odessa",
      pay: 1100,
      brief: "Lyle Crane of Meridian Trading leaves work at the same time every day. Follow him.",
      steps: [
        {
          on: (v) => {
            const R = (...p) => {
              let o = [];
              for (let i = 0; i < p.length - 1; i++) o = o.concat(M.route(...p[i], ...p[i + 1]) || []);
              return o;
            };
            v.r = railOf(
              "coupe",
              "#20242c",
              R(
                [-600, 0],
                [-470, 90],
                [-380, 225],
                [-425, 360],
                [-740, 270],
                [-785, 360],
                [-920, 270],
                [-1010, 225],
                [-1010, 96],
              ),
              46,
            );
            if (!P.veh) {
              lend("sedan", -616, -5.6, Math.PI / 2);
              say(["Odessa", "Black coupe, just pulling out. The sedan at the curb is open. Don't ask."]);
            }
            say(["Odessa", "Stay back. If he looks in his mirror and sees you twice, he'll run."]);
            v.sus = 0;
            v.seen = 0;
          },
          txt: "Follow the black coupe. Keep your distance.",
          get x() {
            return ms?.v.r?.x ?? -605;
          },
          get z() {
            return ms?.v.r?.z ?? 0;
          },
          r: 6,
          meter: (v) => ["Suspicion", v.sus],
          tick: (v, dt) => {
            const r = v.r,
              d = hyp(r.x - P.x, r.z - P.z),
              o = P.veh || P;
            stepRail(r, ms.t < 4 ? 5 : d > 110 ? 7 : 11.5, dt);
            const s = ms.t < 8 ? 0 : d < 13 ? 0.3 : d < 21 ? 0.1 : d > 34 ? -0.12 : 0;
            v.sus = clamp(v.sus + s * dt, 0, 1);
            v.far = d > 165 ? (v.far || 0) + dt : 0;
            return r.s >= r.len - 2;
          },
          fail: (v) => (v.sus >= 1 ? "Crane made you." : v.far > 9 ? "You lost him." : 0),
        },
        {
          txt: "Get a clear photo of the handoff",
          get x() {
            return ms?.v.r?.x ?? -1010;
          },
          get z() {
            return ms?.v.r?.z ?? 96;
          },
          r: 5,
          on: (v) => {
            v.ph = 0;
            const r = v.r;
            for (const [i, d] of [
              [0, 1.9],
              [1, 2.9],
            ])
              peds.push({
                k: 9,
                keep: 1,
                x: r.x - 3 - i * 0.2,
                z: r.z + (i ? 1.1 : 0) - 0.6,
                y: 6.2,
                yaw: i ? Math.PI * 0.95 : 0.1,
                phase: 0,
                amp: 0,
                pose: i ? 8 : 5,
                c: i ? [SK[1], TP[8], BT[1], HR[0]] : [SK[3], TP[4], BT[1], HR[3]],
                fl: i ? 2 : 0,
                s: 1,
              });
            say(
              ["Odessa", "That's our site keycard he's handing over. Get the picture."],
              ["You", "Say cheese, Lyle."],
            );
          },
          tick: (v, dt) => {
            const r = v.r,
              d = hyp(r.x - P.x, r.z - P.z),
              a = Math.abs(wrap(Math.atan2(r.x - C.x, r.z - C.z) - C.yaw));
            if (d < 9) {
              v.sus = Math.min(1, v.sus + dt * 0.3);
            }
            if (d < 65 && a < 0.24) {
              ctxA = { t: "Hold to photograph", hold: v.ph / 1.6 };
              if (I.act) {
                v.ph += dt;
                if (v.ph > 1.6) {
                  S.fadeT = 0.25;
                  S.flash = 1;
                  SND.click();
                  return true;
                }
              }
            } else ctxA = { t: d < 65 ? "Point the camera at Crane" : "Get closer", dim: 1 };
          },
          fail: (v) => (v.sus >= 1 ? "Crane made you." : 0),
        },
        {
          on: (v) => {
            v.r.go = 1;
            say(["Odessa", "He's been buying our outages before they happen. We need his ledger."]);
          },
          tick: (v) => {
            stepRail(v.r, 0, S.dt);
            return ms.t > 2;
          },
        },
      ],
    },
    {
      id: "mile",
      name: "The Neon Mile",
      at: [-1010, -262],
      who: "Teo",
      pay: 1500,
      brief: "Teo knows someone who knows the night guard. They only talk to people who win.",
      steps: [
        {
          on: (v) => {
            S.hour = 21.4;
            v.w = [
              [-1010, -180],
              [-1010, 360],
              [-650, 360],
              [-650, -270],
              [-380, -270],
              [-380, 180],
              [-830, 180],
              [-830, -180],
              [-1010, -180],
            ];
            let o = [];
            for (let i = 0; i < v.w.length - 1; i++) o = o.concat(M.route(...v.w[i], ...v.w[i + 1]) || []);
            v.p = o;
            v.cp = [];
            const cu = [0];
            for (let i = 1; i < o.length; i++) cu.push(cu[i - 1] + hyp(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]));
            v.len = cu[cu.length - 1];
            for (let s = 150; s < v.len - 60; s += 150) {
              let i = cu.findIndex((q) => q >= s);
              v.cp.push([o[i][0], o[i][1], cu[i]]);
            }
            v.cp.push([o[o.length - 1][0], o[o.length - 1][1], v.len]);
            v.i = 0;
            v.r = [
              ["coupe", "#ff5fa8", 0.99, 2.6],
              ["coupe", "#54e6ff", 0.95, -2.6],
              ["sedan", "#ffd35a", 0.9, 5.2],
            ].map(([t, c, k, off], i) => railOf(t, c, o, 14 - i * 7, { off, k }));
            if (!P.veh || P.veh.type === "van" || P.veh.type === "taxi") {
              leaveNow();
              const c = mk("coupe", -1012, -196, 0, { color: "#d8502f", y: 8 });
              cars.push(c);
              enter("car", c);
            }
            Object.assign(P.veh, { x: -1012.6, z: -198, y: 6.1, yaw: 0, vx: 0, vz: 0, air: 0, hp: 100 });
            C.yaw = 0;
            v.n = 3.6;
            traffic.length = 0;
            say(["Teo", "Eight corners, one lap. Second place walks home."]);
          },
          txt: "Get ready",
          tick: (v, dt) => {
            v.n -= dt;
            const k = Math.ceil(v.n);
            if (k !== v.k && k < 4 && k > 0) {
              v.k = k;
              bigT(k);
              SND.ring();
            }
            P.veh && (P.veh.vx = P.veh.vz = 0);
            if (v.n <= 0) {
              bigT("Go");
              SND.good();
              return true;
            }
          },
        },
        {
          txt: "Win the race",
          get x() {
            return ms?.v.cp?.[ms.v.i]?.[0];
          },
          get z() {
            return ms?.v.cp?.[ms.v.i]?.[1];
          },
          r: 13,
          race: 1,
          tick: (v, dt) => {
            const c = v.cp[v.i],
              o = P.veh || P,
              d = hyp(c[0] - o.x, c[1] - o.z),
              me = c[2] - d;
            v.me = me;
            let ps = 1;
            for (const r of v.r) {
              const gap = r.s - me,
                t = r.k * 25.5 * clamp(1 - gap * 0.0048, 0.6, 1.07);
              const a = along(r, Math.min(r.len, r.s + 18), {}),
                b = along(r, r.s, {});
              const turn = 1 - (a.fx * b.fx + a.fz * b.fz);
              stepRail(r, t * clamp(1 - turn * 0.75, 0.42, 1), dt);
              if (r.s > me) ps++;
              if (r.s >= r.len - 1) v.lost = 1;
            }
            v.ps = ps;
            if (d < 14) {
              v.i++;
              SND.click();
              if (v.i >= v.cp.length) return true;
            }
          },
          meter: (v) => ["Position " + (v.ps || 1) + " of 4", clamp((v.me || 0) / v.len, 0, 1), 1],
          fail: (v) =>
            v.lost ? "You came second. Which is losing." : P.veh?.sink > 1 ? "Your car is under water." : 0,
        },
        {
          on: (v) => {
            const t = ms.t;
            v.r.forEach((r) => (r.go = 1));
            say(
              ["Teo", "That was disgusting. In a good way."],
              [
                "Teo",
                "The guard says Crane's ledger sits by the north door of Meridian Tower. No idea why. Rich people.",
              ],
            );
          },
          tick: (v, dt) => {
            v.r.forEach((r) => stepRail(r, 6, dt));
            return ms.t > 2;
          },
        },
      ],
    },
    {
      id: "ledger",
      name: "Left Behind",
      at: [-690, -81],
      who: "Teo",
      pay: 1800,
      brief: "Take the ledger from Meridian Tower, then get to Second Coat without company.",
      steps: [
        {
          on: () => {
            lend("coupe", -598, -86.6, -Math.PI / 2);
            say(["Teo", "North door, one block over. I left you something fast at the curb."]);
          },
          tick: () => ms.t > 0.5,
        },
        work(-605, -79.4, "Take the ledger from the north door", "Take it", 2.4, { r: 3.6 }),
        {
          on: (v) => {
            S.heat = 1.8;
            S.evade = 0;
            SND.siren1();
            say(
              ["Teo", "Alarm! Go go go!"],
              ["Teo", "Lose them, then bring it to my shop. Second Coat, west side. I'll have the door up."],
            );
          },
          txt: "Lose the patrol",
          tick: (v) => S.heat <= 0 || (hyp(P.x + 864, P.z - 315) < 11 && P.veh),
        },
        { ...go(-864, 315, "Bring the ledger to Second Coat", { r: 9 }) },
        {
          on: (v) => {
            S.heat = 0;
            for (let i = cars.length - 1; i >= 0; i--) if (cars[i].ai === "patrol") cars.splice(i, 1);
            if (P.veh) {
              P.veh.color = pick(PAINT);
              P.veh.hp = 100;
            }
            SND.good();
            say(
              ["Teo", "New paint. You were never here."],
              ["Teo", "Whoa. He didn't just bet on outages. Tonight he's betting on all of it."],
            );
          },
          tick: (v) => ms.t > 2.5,
        },
      ],
    },
    {
      id: "blackout",
      name: "Blackout",
      at: [-300, 16],
      who: "Odessa",
      pay: 2400,
      brief: "A storm is coming in, and someone left three breakers open.",
      steps: [
        {
          on: (v) => {
            S.hour = 22.2;
            S.force = 1;
            v.n = 0;
            if (!P.veh) lend("suv", -292, 24, Math.PI / 2);
            G.strike();
            say(["Odessa", "It's here. Lightning on the Grade, and—"]);
          },
          tick: (v) => ms.t > 3.2,
        },
        {
          on: (v) => {
            S.pt = 0;
            SND.power();
            shake = 0.5;
            say(
              [
                "Odessa",
                "There it goes. The whole city. Three breakers, and the relays are locked out. Close them by hand.",
              ],
              ["You", "In this?"],
              ["Odessa", "In this."],
            );
          },
          ...work(M.SWITCH[0][0] + 0.8, M.SWITCH[0][1] + 2, "Close the city breaker", "Close it", 2, { r: 5.6 }),
          time: 300,
        },
        {
          ...work(M.SWITCH[1][0] + 0.8, M.SWITCH[1][1] + 2, "Close the Junction breaker", "Close it", 2, { r: 5.6 }),
          keep: 1,
          on: () => say(["Odessa", "One. The Junction's next, over the Grade. Roads are slick."]),
        },
        {
          ...work(M.SWITCH[2][0] + 0.8, M.SWITCH[2][1] + 2, "Close the Dry Fork breaker", "Close it", 2.4, { r: 5.6 }),
          keep: 1,
          on: () => say(["Odessa", "Two. Dry Fork is the last one. Mind the ground, it bites."]),
        },
        {
          on: (v) => {
            S.pt = 1;
            S.force = 0;
            SND.power();
            SND.good();
            v.c = 1;
            say(
              ["Odessa", "Look west. Look at it."],
              ["You", "Every window."],
              ["Odessa", "Crane lost his bet. Now we prove he made it."],
            );
          },
          cine: 1,
          tick: (v) => ms.t > 8,
        },
      ],
    },
    {
      id: "line",
      name: "The Long Line",
      at: [-676, 652],
      who: "Odessa",
      pay: 2600,
      brief: "Fly the line from the city to the mesa and find where they cut in.",
      steps: [
        {
          on: (v) => {
            S.hour = Math.max(6.4, 8);
            const c = crafts[0];
            if (hyp(c.x - c.hx, c.z - c.hz) > 30)
              Object.assign(c, { x: c.hx, z: c.hz, y: M.terr(c.hx, c.hz) + 0.2, vx: 0, vy: 0, vz: 0 });
            v.c = c;
            say(["Odessa", "You can fly this, right?"], ["You", "I can take off."]);
          },
          txt: "Get in the helicopter",
          x: M.PADS[0][0],
          z: M.PADS[0][1],
          r: 6,
          tick: (v) => P.craft?.k === "heli",
        },
        {
          on: (v) => {
            v.g = [...M.pylons].reverse().map((p, i) => [p[0], p[1] + 44 + (i % 3) * 9, p[2]]);
            v.i = 0;
            say(["Odessa", "Follow the pylons. Up is up, down is down, and don't touch the wires."]);
          },
          txt: "Fly through the rings",
          get x() {
            return ms?.v.g?.[Math.min(ms.v.i, ms.v.g.length - 1)][0];
          },
          get z() {
            return ms?.v.g?.[Math.min(ms.v.i, ms.v.g.length - 1)][2];
          },
          r: 9,
          rings: 1,
          tick: (v) => {
            const c = P.craft,
              q = v.g[v.i];
            if (!c) return;
            if (hyp(c.x - q[0], c.z - q[2], c.y + 1.5 - q[1]) < 13) {
              v.i++;
              SND.pin();
              if (v.i === 5)
                say(
                  ["You", "There's a splice box on this one. Fresh. That's Meridian hardware."],
                  ["Odessa", "Then that's our proof. Get me the serial."],
                );
              if (v.i >= v.g.length) return true;
            }
          },
          meter: (v) => ["Rings", (v.i || 0) / 12, 1],
        },
        { ...go(...YARD, "Land in the Red Mesa yard", { r: 17, ymax: M.terr(...YARD) + 3, slow: 4 }) },
        {
          on: () =>
            say(
              [
                "Odessa",
                "Ledger, photo, serial number. That's a cause, a source and a number. Nobody argues with all three.",
              ],
              ["Odessa", "Now we put it where the whole county can see it."],
            ),
          tick: (v) => ms.t > 2,
        },
      ],
    },
    {
      id: "open",
      name: "Open Water",
      at: [-744, 925],
      who: "Odessa",
      pay: 5000,
      brief: "The observatory on Pelican Key can broadcast to every screen in the county.",
      steps: [
        {
          on: (v) => {
            S.hour = 4.3;
            S.force = 0.55;
            const c = crafts[3];
            Object.assign(c, { x: -874, z: 925, yaw: -1.6, vx: 0, vz: 0 });
            v.c = c;
            say(
              ["Teo", "Bridge is closed. Crane's people. So, boat."],
              ["You", "I hate boats."],
              ["Teo", "You'll love this one. It's fast."],
            );
          },
          txt: "Take the boat at the end of the dock",
          x: -868,
          z: 925,
          r: 6,
          tick: (v) => P.craft?.k === "boat",
        },
        { ...go(-1300, 1160, "Cross the bay to the south beach of Pelican Key", { r: 45 }), time: 120 },
        {
          ...go(-1430, 1054, "Get to the observatory", { r: 9, foot: 1 }),
          on: () => say(["Odessa", "Beach it and run. The dome is up the hill."]),
        },
        { ...work(-1430, 1054, "Send it", "Broadcast", 3, { r: 10 }) },
        {
          on: (v) => {
            S.force = 0;
            S.hour = 5.5;
            S.cast = 1;
            SND.good();
            say(
              ["Odessa", "It's on the airship. It's on the drive-in. Teo says it's on the *gas pumps*."],
              ["Lyle Crane", "You have no idea what you're—"],
              ["Odessa", "Muted him."],
              [
                "Odessa",
                "Come see the sun up at Cape Light. Whole crew's there. Bring something with four wheels and no evidence in it.",
              ],
            );
          },
          ...go(-1290, -1395, "Meet the crew at Cape Light", { r: 16 }),
        },
        {
          on: (v) => {
            S.hour = 5.95;
            for (let i = 0; i < 11; i++) {
              const a = (i / 11) * TAU;
              peds.push({
                k: 2,
                keep: 1,
                x: -1298 + Math.cos(a) * (3 + (i % 3) * 1.6),
                z: -1404 + Math.sin(a) * (3 + (i % 3) * 1.6),
                yaw: a + Math.PI,
                phase: i * 1.7,
                amp: 0,
                pose: 4,
                c: look(),
                fl: pick([0, 1, 2, 5]),
                s: rnd(0.95, 1.05),
                v: 1,
                d: 1,
                get y() {
                  return M.terr(this.x, this.z);
                },
              });
            }
            say(
              ["Odessa", "You're late."],
              ["You", "Traffic."],
              ["Odessa", "Listen. Hear that? Twenty-two of them turning. All ours."],
              ["Odessa", "Take the day off. Wind's good."],
            );
          },
          cine: 2,
          tick: (v) => ms.t > 17,
        },
      ],
    },
  ];
  const nextQ = () => Q.find((q) => !S.done[q.id]);
  const startM = (q) => {
    S.heat = 0;
    taxi = null;
    S.way = null;
    talkQ = [];
    sub = null;
    ms = { q, i: -1, t: 0, v: {}, s: null, left: null };
    sign(q.name, q.who === "Teo" ? "With Teo" : "With Odessa");
    SND.ring();
    nextS();
  };
  const nextS = () => {
    ms.i++;
    const s = ms.q.steps[ms.i];
    if (!s) return finM();
    ms.s = s;
    ms.t = 0;
    if (!s.keep) ms.left = s.time ?? null;
    s.on?.(ms.v);
    route = null;
    routeT = 0;
  };
  const clearM = () => {
    for (let i = rails.length - 1; i >= 0; i--) rails.splice(i, 1);
    for (const p of peds) p.keep = 0;
    S.force = 0;
    S.pt = 1;
    ms = null;
    tgt = null;
    route = null;
    ctxA = null;
    hold = 0;
  };
  const finM = () => {
    const q = ms.q,
      first = !S.done[q.id];
    S.done[q.id] = 1;
    const pay = first ? q.pay : Math.round(q.pay * 0.25);
    S.cash += pay;
    const last = q.id === "open" && first;
    const rl = [...rails];
    clearM();
    for (const r of rl)
      if (r.go) {
        r.t = 8;
        rails.push(r);
      }
    SND.good();
    sign(
      last ? "Gale County is yours" : q.name + " complete",
      last ? "Thanks for playing the story. The whole map stays open." : "+" + money(pay),
    );
    save();
  };
  const failM = (w) => {
    if (!ms) return;
    const q = ms.q;
    clearM();
    S.heat = 0;
    SND.bad();
    S.mode = "fail";
    show(
      `<div class="card"><h2>${q.name}</h2><p>${w}</p><div class="row"><button class="go" data-retry="${q.id}">Try again</button><button class="alt" data-leave>Leave it for now</button></div></div>`,
    );
  };
  const stepM = (dt) => {
    ctxA = null;
    if (!ms) {
      const q = nextQ();
      offer = null;
      if (q && S.mode === "play" && !taxi) {
        tgt = { x: q.at[0], z: q.at[1], r: 4.5, c: "#ffc72c", offer: q };
        if (
          hyp(P.x - q.at[0], P.z - q.at[1]) < (P.veh ? 7 : 4.5) &&
          Math.abs(P.y - ground(q.at[0], q.at[1], P.y + 2)) < 4 &&
          !P.craft
        ) {
          offer = q;
          ctxA = { t: "Start " + q.name, go: () => startM(q) };
        }
      } else if (!taxi) tgt = null;
      return;
    }
    ms.t += dt;
    const s = ms.s,
      v = ms.v;
    if (s.fail) {
      const f = s.fail(v);
      if (f) return failM(f);
    }
    if (ms.left !== null) {
      ms.left -= dt;
      if (ms.left <= 0) return failM("Out of time.");
    }
    if (s.txt && s.x !== undefined)
      tgt = { x: s.x, z: s.z, r: s.r || 6, c: "#ffc72c", y: s.y, rings: s.rings, race: s.race };
    else tgt = null;
    if (s.tick(v, dt) && ms && ms.s === s) nextS();
  };
  /* ---------- taxi shifts ---------- */
  const spot = (a, b) => {
    for (let k = 0; k < 40; k++) {
      const e = pick(M.edges);
      if (e.kind === "dirt" || e.kind === "bridge" || e.len < 40) continue;
      const o = at(e, Math.random() < 0.5 ? 1 : -1, rnd(18, e.len - 18), e.w / 2 + 1.8, {}),
        d = hyp(o.x - P.x, o.z - P.z);
      if (d > a && d < b) return o;
    }
    return null;
  };
  const stepTaxi = (dt) => {
    if (!taxi) return;
    if (!P.veh || P.veh.type !== "taxi") {
      if ((taxi.out = (taxi.out || 0) + dt) > 8) {
        toast("Shift over");
        if (taxi.p) taxi.p.keep = 0;
        taxi = null;
        tgt = null;
      }
      return;
    }
    taxi.out = 0;
    taxi.t -= dt;
    if (!taxi.st) {
      const o = spot(120, 520);
      if (!o) return;
      const p = {
        k: 9,
        keep: 1,
        x: o.x,
        z: o.z,
        y: ground(o.x, o.z, o.y + 2),
        yaw: rnd(6),
        phase: 0,
        amp: 0,
        pose: 5,
        c: look(),
        fl: pick([0, 1, 2, 5]),
        s: 1,
      };
      peds.push(p);
      Object.assign(taxi, { st: 1, p, x: o.x, z: o.z });
    }
    const sp = hyp(P.veh.vx, P.veh.vz),
      d = dist(taxi);
    tgt = { x: taxi.x, z: taxi.z, r: 7, c: taxi.st === 1 ? "#54e6ff" : "#ffc72c" };
    if (d < 9 && sp < 1.5) {
      if (taxi.st === 1) {
        peds.splice(peds.indexOf(taxi.p), 1);
        SND.door();
        const o = spot(350, 1500);
        if (!o) return;
        taxi.L = hyp(o.x - P.x, o.z - P.z);
        taxi.t = 25 + taxi.L / 12;
        Object.assign(taxi, { st: 2, x: o.x, z: o.z });
        say([
          "Fare",
          pick([
            "Take me to " + area(o.x, o.z) + ". I'm late.",
            area(o.x, o.z) + ", please. Avoid the beach.",
            "Can you do " + area(o.x, o.z) + " without the sirens?",
          ]),
        ]);
      } else {
        const tip = Math.max(0, Math.round(taxi.t * 3)),
          f = Math.round(40 + taxi.L * 0.22);
        S.cash += f + tip;
        taxi.n = (taxi.n || 0) + 1;
        SND.cash();
        toast(`Fare ${money(f)}${tip ? `, tip ${money(tip)}` : ""}`, "gold");
        taxi.st = 0;
        save();
      }
      route = null;
      routeT = 0;
    }
  };
  /* ---------- what the action button does ---------- */
  const context = () => {
    if (ctxA) return ctxA;
    if (P.chute) return null;
    if (P.air && !P.veh && !P.craft && P.vy < -3 && P.y - ground(P.x, P.z, P.y) > 9)
      return {
        t: "Open chute",
        go: () => {
          P.chute = 1;
          SND.chute();
          P.vy *= 0.4;
          P.yaw = C.yaw;
        },
      };
    if (P.veh) {
      if (P.veh.type === "taxi" && !taxi && !ms && hyp(P.veh.vx, P.veh.vz) < 2)
        return {
          t: "Start a taxi shift",
          go: () => {
            taxi = { st: 0, t: 0 };
            toast("Moon Taxi shift started");
          },
          alt: 1,
        };
      if (hyp(P.veh.x + 864, P.veh.z - 315) < 9 && (S.heat > 0 || P.veh.hp < 90) && S.cash >= 150)
        return {
          t: "Repaint, $150",
          alt: 1,
          go: () => {
            S.cash -= 150;
            S.heat = 0;
            P.veh.hp = 100;
            P.veh.color = pick(PAINT);
            SND.cash();
            toast("Fresh paint. Clean record.", "teal");
          },
        };
      return null;
    }
    if (P.craft) return null;
    for (let i = 0; i < TB.length; i++) {
      const t = TB[i],
        d = hyp(P.x - t.x, P.z - t.z);
      if (d < 6.5 && P.y < t.y + 20)
        return {
          t: "Climb the turbine",
          go: () =>
            fade(() => {
              P.top = i;
              const s = 1.35 + Math.PI;
              P.x = t.x - Math.sin(-1.35) * 4;
              P.z = t.z - Math.cos(-1.35) * 4;
              P.y = topY(t);
              P.vy = 0;
              P.air = 0;
              P.fallY = P.y;
              P.yaw = C.yaw = -1.35;
              C.pitch = 0.12;
            }),
        };
      if (d < 14 && P.y > topY(t) - 1)
        return {
          t: "Climb down",
          alt: 1,
          go: () =>
            fade(() => {
              P.x = t.x + 4.5;
              P.z = t.z + 3;
              P.y = ground(P.x, P.z);
              P.fallY = P.y;
              P.top = -1;
            }),
        };
    }
    const e = enterable();
    if (e) {
      const [k, o] = e;
      return {
        t:
          k === "craft"
            ? o.k === "heli"
              ? "Fly the helicopter"
              : "Take the boat"
            : k === "traffic"
              ? `Take the ${SP[o.type].name}`
              : `Drive the ${SP[o.type].name}`,
        go: () => enter(k, o),
      };
    }
    return null;
  };
  /* ---------- fades, toasts, signs ---------- */
  let fq = null;
  const fade = (f) => {
    if (fq) return;
    fq = { f, t: 0 };
  };
  const stepFade = (dt) => {
    if (fq) {
      fq.t += dt * 2.6;
      S.fade = fq.t < 1 ? fq.t : Math.max(0, 2 - fq.t);
      if (fq.t >= 1 && fq.f) {
        fq.f();
        fq.f = null;
        fq.t = 1;
      }
      if (fq.t >= 2) fq = null;
    } else S.fade = 0;
  };
  const tq = [];
  let tT = 0;
  const toast = (t, c = "") => {
    if (tq.length && tq[tq.length - 1][0] === t) return;
    tq.push([t, c]);
    if (tq.length > 3) tq.shift();
  };
  let sT = 0;
  const sign = (a, b) => {
    const e = $("#sign");
    e.innerHTML = `<b>${a}</b><span>${b || ""}</span>`;
    e.classList.add("on");
    sT = 3.6;
  };
  let bT = 0;
  const bigT = (t) => {
    const e = $("#bigt");
    e.textContent = t;
    e.className = "on";
    void e.offsetWidth;
    bT = 0.9;
  };
  /* ---------- maps ---------- */
  const mapImg = document.createElement("canvas");
  const bakeMap = () => {
    const n = M.N,
      c = mapImg;
    c.width = c.height = 1602;
    const t = document.createElement("canvas");
    t.width = t.height = n;
    const g0 = t.getContext("2d"),
      im = g0.createImageData(n, n),
      d = im.data,
      PC = [
        [96, 122, 84],
        [178, 124, 88],
        [226, 206, 164],
        [120, 110, 100],
        [232, 228, 218],
        [158, 118, 82],
      ];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const q = j * n + i,
          h = M.H[q],
          x = -2000 + i * 5,
          z = -2000 + j * 5,
          o = q * 4;
        let c;
        if (h < M.waterAt(x, z)) {
          const k = clamp(1 + (h - M.waterAt(x, z)) / 16, 0, 1);
          c = [24 + k * 36, 70 + k * 66, 104 + k * 52];
        } else {
          const s = clamp(0.86 + (h - (M.H[q + 1] ?? h)) * 0.09 + (h - (M.H[q + n] ?? h)) * 0.05, 0.45, 1.3);
          c = PC[M.biome(x, z, h)].map((v) => v * s);
        }
        d[o] = c[0];
        d[o + 1] = c[1];
        d[o + 2] = c[2];
        d[o + 3] = 255;
      }
    g0.putImageData(im, 0, 0);
    const g = c.getContext("2d");
    g.drawImage(t, 0, 0, 1602, 1602);
    const X = (v) => (v + 2000) * 0.4;
    g.fillStyle = "#8f8a86";
    g.fillRect(X(-1018), X(-458), X(-282) - X(-1018), X(458) - X(-458));
    g.fillStyle = "#b9b2a6";
    for (const b of M.blocks) {
      g.fillStyle = b.k === "park" || b.k === "house" ? "#8fa877" : "#b9b2a6";
      g.fillRect(X(b.cx - 37), X(b.cz - 37), 29.6, 29.6);
    }
    g.fillStyle = "#6d6672";
    for (const b of M.B) g.fillRect(X(b.x - b.w / 2), X(b.z - b.d / 2), b.w * 0.4, b.d * 0.4);
    g.fillStyle = "#a07a68";
    for (const h of M.houses) g.fillRect(X(h[0] - h[2] / 2), X(h[1] - h[3] / 2), h[2] * 0.4, h[3] * 0.4);
    g.fillStyle = "#9a7450";
    g.fillRect(X(-1290), X(78), 104, 9.6);
    g.lineCap = g.lineJoin = "round";
    for (const pass of [0, 1])
      for (const e of M.edges) {
        if (e.kind === "city") continue;
        g.beginPath();
        for (let i = 0; i <= e.n; i += 2) g.lineTo(X(e.X[i]), X(e.Z[i]));
        g.lineTo(X(e.X[e.n]), X(e.Z[e.n]));
        g.strokeStyle = pass ? (e.kind === "dirt" ? "#c9a27a" : "#f7efe0") : "#4a4048";
        g.lineWidth = (e.kind === "dirt" ? 3 : 5) + (pass ? 0 : 2.4);
        g.stroke();
      }
    g.fillStyle = "#fff";
    for (const t of TB) {
      g.beginPath();
      g.arc(X(t.x), X(t.z), 2, 0, 7);
      g.fill();
    }
  };
  const blip = (g, x, y, c, r, k) => {
    g.fillStyle = c;
    g.strokeStyle = "#17121f";
    g.lineWidth = r * 0.4;
    g.beginPath();
    if (k === "d") {
      g.moveTo(x, y - r * 1.3);
      g.lineTo(x + r * 1.3, y);
      g.lineTo(x, y + r * 1.3);
      g.lineTo(x - r * 1.3, y);
      g.closePath();
    } else g.arc(x, y, r, 0, 7);
    g.stroke();
    g.fill();
  };
  const mini = () => {
    const w = hudC.width,
      g = hc,
      o = P.veh || P.craft || P,
      sp = hyp(o.vx || 0, o.vz || 0),
      sc = w / lerp(210, 430, clamp(sp / 45, 0, 1)),
      a = C.yaw + Math.PI;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, w);
    g.save();
    g.beginPath();
    g.arc(w / 2, w / 2, w / 2 - 2 * dpr, 0, 7);
    g.clip();
    g.fillStyle = "#184660";
    g.fillRect(0, 0, w, w);
    g.translate(w / 2, w * 0.58);
    g.rotate(a);
    g.scale(sc, sc);
    g.translate(-o.x, -o.z);
    g.imageSmoothingEnabled = true;
    g.drawImage(mapImg, -2000, -2000, 4005, 4005);
    if (route) {
      g.beginPath();
      route.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.strokeStyle = ms || taxi || !S.way ? "#ffc72c" : "#54e6ff";
      g.lineWidth = (7 / sc) * dpr * 0.55;
      g.lineJoin = "round";
      g.stroke();
    }
    g.restore();
    const pt = (x, z, cl) => {
        let dx = (x - o.x) * sc,
          dz = (z - o.z) * sc,
          ca = Math.cos(a),
          sa = Math.sin(a),
          X = dx * ca - dz * sa,
          Y = dx * sa + dz * ca + w * 0.08;
        const l = hyp(X, Y),
          R = w / 2 - 8 * dpr;
        if (l > R) {
          if (!cl) return null;
          X *= R / l;
          Y *= R / l;
        }
        return [w / 2 + X, w / 2 + Y];
      },
      B = (x, z, c, r, k, cl) => {
        const p = pt(x, z, cl);
        p && blip(g, p[0], p[1], c, r * dpr, k);
      };
    for (const c of cars) if (c.ai === "patrol") B(c.x, c.z, ((S.t * 3) | 0) % 2 ? "#ff4d5e" : "#5f8dff", 4, "", 1);
    for (const r of rails) B(r.x, r.z, r.color === "#20242c" ? "#ff6b5b" : r.color, 4, "", 1);
    for (const c of crafts) if (c !== P.craft) B(c.x, c.z, "#d9f2ff", 3);
    for (const c of cars) if (c.mine && c !== P.veh) B(c.x, c.z, "#8dffb0", 4, "", 1);
    if (S.way && !ms) B(S.way.x, S.way.z, "#54e6ff", 5, "d", 1);
    if (tgt && tgt.x !== undefined) B(tgt.x, tgt.z, "#ffc72c", 5.4, "d", 1);
    {
      const p = pt(o.x, o.z);
      g.save();
      g.translate(p[0], p[1]);
      g.rotate(-(P.yaw2 ?? o.yaw) + C.yaw);
      g.fillStyle = "#fff";
      g.strokeStyle = "#17121f";
      g.lineWidth = 2 * dpr;
      g.beginPath();
      g.moveTo(0, -7.5 * dpr);
      g.lineTo(5.6 * dpr, 6 * dpr);
      g.lineTo(0, 3 * dpr);
      g.lineTo(-5.6 * dpr, 6 * dpr);
      g.closePath();
      g.stroke();
      g.fill();
      g.restore();
    }
    {
      const p = [w / 2 + Math.sin(-a + Math.PI * 0) * 0, 0],
        r = w / 2 - 10 * dpr,
        nx = w / 2 + Math.sin(a) * -r * -1 * -1,
        ny = w / 2 - Math.cos(a) * -r * -1;
      g.fillStyle = "#fff";
      g.font = `700 ${12 * dpr}px "Barlow Condensed",sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("N", w / 2 + Math.sin(a) * r, w / 2 - Math.cos(a) * r);
    }
    g.lineWidth = 3 * dpr;
    g.strokeStyle = "#fbf6ec";
    g.beginPath();
    g.arc(w / 2, w / 2, w / 2 - 2 * dpr, 0, 7);
    g.stroke();
  };
  const PLACES = [
    ["Solana Beach", -1026, -60],
    ["Meridian Tower", -560, -9.6],
    ["Second Coat", -838, 315],
    ["South Harbor", -612, 700],
    ["Pelican Key", -1322, 1032],
    ["Cape Light", -1196, -1290],
    ["Lake Cobre", 84, -1118],
    ["Red Mesa yard", 706, -728],
    ["The Junction", 428, 122],
    ["Dry Fork", 850, 649],
    ["Salt Flats airstrip", 1320, 1322],
  ];
  const big = {
    x: -200,
    z: 0,
    s: 0.2,
    sel: null,
    fit() {
      const c = $("#bm");
      if (!c || !c.offsetWidth) return;
      c.width = c.offsetWidth * dpr;
      c.height = c.offsetHeight * dpr;
      big.draw();
    },
    draw() {
      const c = $("#bm");
      if (!c) return;
      const g = c.getContext("2d"),
        w = c.width,
        h = c.height,
        k = big.s * dpr,
        X = (x) => w / 2 + (x - big.x) * k,
        Y = (z) => h / 2 + (z - big.z) * k;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = "#184660";
      g.fillRect(0, 0, w, h);
      g.drawImage(mapImg, X(-2000), Y(-2000), 4005 * k, 4005 * k);
      if (route) {
        g.beginPath();
        route.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
        g.strokeStyle = "#ffc72c";
        g.lineWidth = 4 * dpr;
        g.lineJoin = "round";
        g.stroke();
      }
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 ${14 * dpr}px "Barlow Condensed",sans-serif`;
      g.lineJoin = "round";
      for (const [n, x, z] of PLACES) {
        g.lineWidth = 4 * dpr;
        g.strokeStyle = "#17121fcc";
        g.strokeText(n, X(x), Y(z) - 13 * dpr);
        g.fillStyle = "#fff";
        g.fillText(n, X(x), Y(z) - 13 * dpr);
        blip(g, X(x), Y(z), "#0f7a52", 5 * dpr);
      }
      M.RAMPS.forEach(([x, z], i) => blip(g, X(x), Y(z), S.jumps[i] ? "#7a7480" : "#ff6b5b", 3.4 * dpr));
      PINP.forEach(([x, , z], i) => {
        if (S.pins[i]) blip(g, X(x), Y(z), "#e85d9e", 2.6 * dpr);
      });
      for (const q of crafts) blip(g, X(q.x), Y(q.z), "#d9f2ff", 4 * dpr);
      if (tgt?.x !== undefined) blip(g, X(tgt.x), Y(tgt.z), "#ffc72c", 8 * dpr, "d");
      if (S.way) blip(g, X(S.way.x), Y(S.way.z), "#54e6ff", 8 * dpr, "d");
      const o = P.veh || P.craft || P;
      g.save();
      g.translate(X(o.x), Y(o.z));
      g.rotate(Math.PI - o.yaw);
      g.fillStyle = "#fff";
      g.strokeStyle = "#17121f";
      g.lineWidth = 2.4 * dpr;
      g.beginPath();
      g.moveTo(0, -10 * dpr);
      g.lineTo(7 * dpr, 8 * dpr);
      g.lineTo(0, 4 * dpr);
      g.lineTo(-7 * dpr, 8 * dpr);
      g.closePath();
      g.stroke();
      g.fill();
      g.restore();
    },
  };
  const openMap = () => {
    if (S.mode !== "play" && S.mode !== "pause") return;
    S.mode = "map";
    const o = P.veh || P.craft || P;
    big.x = o.x;
    big.z = o.z;
    big.s = Math.max(0.2, H / 2300);
    show(
      `<div class="mapv"><canvas id="bm"></canvas><div class="mapb"><button class="go" data-close>Close map</button><p id="ml">Tap anywhere to set a route. Drag to move, pinch or scroll to zoom.</p><div id="tx"></div><ul><li><i style="background:#ffc72c"></i>Story or fare</li><li><i style="background:#ff6b5b"></i>Ramp</li><li><i style="background:#d9f2ff"></i>Helicopter or boat</li><li><i style="background:#e85d9e"></i>Pinwheels found, ${Object.keys(S.pins).length} of 24</li></ul></div></div>`,
      1,
    );
    const c = $("#bm");
    big.fit();
    const pp = new Map();
    let mv = 0,
      pd = 0;
    c.onpointerdown = (e) => {
      e.preventDefault();
      const [x, y] = loc(e);
      pp.set(e.pointerId, [x, y]);
      if (pp.size === 1) mv = 0;
      try {
        c.setPointerCapture(e.pointerId);
      } catch (_) {}
    };
    c.onpointermove = (e) => {
      const p = pp.get(e.pointerId);
      if (!p) return;
      const [x, y] = loc(e);
      if (pp.size === 2) {
        const a = [...pp.values()],
          d = hyp(a[0][0] - a[1][0], a[0][1] - a[1][1]);
        if (pd) big.s = clamp((big.s * d) / pd, 0.12, 1.6);
        pd = d;
        mv = 99;
      } else {
        mv += hyp(x - p[0], y - p[1]);
        if (mv > 6) {
          big.x = clamp(big.x - (x - p[0]) / big.s, -2000, 2000);
          big.z = clamp(big.z - (y - p[1]) / big.s, -2000, 2000);
        }
      }
      p[0] = x;
      p[1] = y;
      big.draw();
    };
    c.onpointerup = c.onpointercancel = (e) => {
      const p = pp.get(e.pointerId);
      pp.delete(e.pointerId);
      pd = 0;
      if (!p || mv > 6 || e.type === "pointercancel") return;
      const q = lr(c),
        x = big.x + (p[0] - q.x - q.w / 2) / big.s,
        z = big.z + (p[1] - q.y - q.h / 2) / big.s;
      const pl = PLACES.find((a) => hyp(a[1] - x, a[2] - z) < 26 / big.s);
      if (S.way && hyp(S.way.x - x, S.way.z - z) < 16 / big.s) {
        S.way = null;
        $("#tx").innerHTML = "";
      } else {
        S.way = pl ? { x: pl[1], z: pl[2], n: pl[0] } : { x, z };
        $("#ml").textContent = pl ? pl[0] : area(x, z);
        $("#tx").innerHTML =
          pl && !ms ? `<button class="alt" data-ride="${PLACES.indexOf(pl)}">Taxi there, $40</button>` : "";
      }
      route = null;
      routeT = 0;
      SND.click();
      big.draw();
    };
    c.onwheel = (e) => {
      e.preventDefault();
      big.s = clamp(big.s * Math.exp(-e.deltaY * 0.0015), 0.12, 1.6);
      big.draw();
    };
  };
  const closeMap = () => {
    S.mode = "play";
    hide();
  };
  /* ---------- screens ---------- */
  const scr = $("#screen");
  const show = (h, s) => {
      scr.innerHTML = h;
      scr.className = s ? "solid" : "";
      scr.hidden = false;
      $("#hud").hidden = true;
    },
    hide = () => {
      scr.hidden = true;
      scr.innerHTML = "";
      $("#hud").hidden = false;
    };
  const title = () => {
    S.mode = "title";
    let had = 0;
    try {
      had = !!localStorage.getItem(KEY);
    } catch (e) {}
    had = had || Object.keys(S.done).length;
    const nd = Object.keys(S.done).length;
    show(
      `<div class="ttl"><h1>Gale County</h1><p class="lead">One open county, coast to salt flats. Drive it, fly it, swim it. Somebody is making money every time the lights go out, and you fix the lights.</p><div class="row">${HERO.map((h, i) => `<button class="${i === S.who ? "go" : "alt"}" data-play="${i}">${had && i === S.who ? "Continue" : "Play"} as ${h.n}</button>`).join("")}</div><p class="sm">${had ? `Story ${nd} of ${Q.length}. Pinwheels ${Object.keys(S.pins).length} of 24. ${money(S.cash)}.` : touch ? "Left thumb moves, right thumb looks. Turn your phone sideways." : "WASD to move, E to get in, Space to jump or drift, M for the map."}</p></div>`,
    );
  };
  const pause = () => {
    if (S.mode !== "play") return;
    S.mode = "pause";
    const q = nextQ();
    show(
      `<div class="pz"><div><h2>${area(P.x, P.z)}</h2><p class="lead">${ms ? ms.q.name + ". " + (ms.s.txt || "") : q ? `Next: ${q.name}. ${q.brief}` : "The story is done. The county isn't."}</p><p class="sm">Story ${Object.keys(S.done).length} of ${Q.length}. Pinwheels ${Object.keys(S.pins).length} of 24. Ramps ${Object.keys(S.jumps).length} of ${M.RAMPS.length}. ${money(S.cash)}.</p><div class="row"><button class="go" data-resume>Resume</button><button class="alt" data-map>Map</button>${ms ? '<button class="alt" data-quit>Leave mission</button>' : ""}</div></div><div class="grid"><button class="alt" data-swap>Switch to ${HERO[1 - S.who].n}</button><button class="alt" data-valet>Bring my car, $60</button><button class="alt" data-radio>${SND.STA[SND.st].n}</button><button class="alt" data-mute>Sound ${SND.on ? "on" : "off"}</button><button class="alt" data-cam>Camera ${["normal", "far", "close"][S.cam]}</button><button class="alt" data-time>Skip to ${S.hour >= 5 && S.hour < 17 ? "sunset" : "morning"}</button><button class="alt" data-photo>Photo mode</button><button class="alt" data-replay>Replay a mission</button></div></div>`,
      1,
    );
  };
  const resume = () => {
    S.mode = "play";
    hide();
  };
  const radio = () => {
    SND.set(SND.st + 1);
    toast(SND.STA[SND.st].n);
  };
  scr.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    SND.init();
    SND.click();
    const d = b.dataset;
    if ("play" in d) {
      S.who = +d.play;
      begin();
    } else if ("resume" in d) resume();
    else if ("map" in d) openMap();
    else if ("close" in d) closeMap();
    else if ("retry" in d) {
      const q = Q.find((q) => q.id === d.retry);
      S.mode = "play";
      hide();
      fade(() => {
        leaveNow();
        put(q.at[0] + 1, q.at[1] + 1, 0);
        startM(q);
      });
    } else if ("leave" in d) resume();
    else if ("quit" in d) {
      clearM();
      resume();
      toast("Mission left");
    } else if ("swap" in d) {
      S.who = 1 - S.who;
      save();
      resume();
      toast("Playing as " + HERO[S.who].n);
    } else if ("valet" in d) {
      if (P.veh || P.craft) return toast("You're already in one");
      if (S.cash < 60) return;
      S.cash -= 60;
      const q = M.roadSnap(P.x, P.z),
        o = at(q.e, 1, clamp(q.s, 14, q.e.len - 10), lane(q.e) + 2, {});
      let c = cars.find((c) => c.mine);
      if (!c) {
        c = mk("pickup", o.x, o.z, 0, { color: "#d8502f", mine: 1 });
        cars.push(c);
      }
      Object.assign(c, {
        x: o.x,
        z: o.z,
        y: ground(o.x, o.z, o.y + 2),
        yaw: Math.atan2(o.fx, o.fz),
        vx: 0,
        vz: 0,
        vy: 0,
        air: 0,
        sink: 0,
        hp: 100,
      });
      resume();
      toast("Your car is at the curb");
    } else if ("radio" in d) {
      SND.set(SND.st + 1);
      b.textContent = SND.STA[SND.st].n;
    } else if ("mute" in d) {
      SND.mute(SND.on);
      b.textContent = "Sound " + (SND.on ? "on" : "off");
      save();
    } else if ("cam" in d) {
      S.cam = (S.cam + 1) % 3;
      b.textContent = "Camera " + ["normal", "far", "close"][S.cam];
    } else if ("time" in d) {
      const t = S.hour >= 5 && S.hour < 17 ? 17.8 : 6.1;
      resume();
      fade(() => {
        S.hour = t;
      });
    } else if ("photo" in d) {
      S.mode = "photo";
      scr.hidden = false;
      show('<button class="alt px" data-pend>Done</button>');
      fxC.style.zIndex = "";
    } else if ("pend" in d) resume();
    else if ("replay" in d) {
      const n = Q.filter((q) => S.done[q.id]);
      show(
        `<div class="card wide"><h2>Replay a mission</h2><div class="grid">${n.map((q) => `<button class="alt" data-retry="${q.id}">${q.name}</button>`).join("") || "<p>Finish one first.</p>"}</div><div class="row"><button class="go" data-resume>Back</button></div></div>`,
        1,
      );
      if (ms) clearM();
    } else if ("ride" in d) {
      const p = PLACES[+d.ride];
      if (S.cash < 40) {
        $("#ml").textContent = "You need $40.";
        return;
      }
      S.cash -= 40;
      S.way = null;
      closeMap();
      fade(() => {
        leaveNow();
        put(p[1], p[2], 0);
        S.hour = (S.hour + 0.4) % 24;
      });
    }
  });
  const begin = () => {
    S.mode = "play";
    hide();
    S.fade = 1;
    fq = { f: () => {}, t: 0.98 };
    if (S.px !== undefined && Object.keys(S.done).length) put(S.px, S.pz, 0);
    else {
      put(-1026, -67, -Math.PI / 2);
    }
    for (let i = 0; i < 90; i++) spawnT(1);
    for (let i = 0; i < 160; i++) spawnP(1);
    C.pitch = 0.1;
    if (!Object.keys(S.done).length)
      setTimeout(() => {
        if (!ms) say(["Phone", "Odessa is calling. Walk to the gold light to pick up."]);
      }, 2500);
    save();
  };
  $("#bpz").onclick = () => {
    SND.init();
    pause();
  };
  $("#mmb").onclick = () => {
    SND.init();
    openMap();
  };
  $("#bho").onclick = () => {
    SND.init();
    SND.horn();
  };
  $("#bra").onclick = () => {
    SND.init();
    radio();
  };
  /* ---------- HUD ---------- */
  const el = {
    obj: $("#obj"),
    ot: $("#ot"),
    os: $("#os"),
    me: $("#me"),
    ml: $("#mel"),
    mb: $("#meb"),
    cash: $("#cash"),
    ck: $("#ck"),
    heat: $("#heat"),
    sub: $("#sub"),
    toast: $("#toast"),
    act: $("#act"),
    actT: $("#actt"),
    spd: $("#spd"),
    ar: $("#ar"),
    bust: $("#bust"),
  };
  let lastA = "",
    arT = 0,
    cashV = 0,
    lk = "";
  const set = (e, t) => {
    if (e._t !== t) {
      e._t = t;
      e.textContent = t;
    }
  };
  const hud = (dt) => {
    const v = P.veh || P.craft,
      s = ms?.s,
      o = v || P;
    cashV += (S.cash - cashV) * Math.min(1, dt * 7);
    if (Math.abs(S.cash - cashV) < 1) cashV = S.cash;
    set(el.cash, money(cashV));
    const h = S.hour | 0,
      m = ((S.hour % 1) * 60) | 0;
    set(el.ck, `${h % 12 || 12}:${String(m - (m % 5)).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`);
    const lv = lvl();
    el.heat.className = (lv ? "on " : "") + (S.evade > 1.5 ? "ev" : "");
    for (let i = 0; i < 4; i++) el.heat.children[i].className = i < lv ? "x" : "";
    el.bust.style.width = clamp((bust / 3.2) * 100, 0, 100) + "%";
    $(".bu").hidden = bust < 0.15;
    let t = "",
      u = "";
    if (ms) {
      t = s?.txt || "";
      if (tgt && tgt.x !== undefined) {
        const d = dist(tgt);
        u = d > 1000 ? (d / 1000).toFixed(1) + " km" : Math.round(d / 10) * 10 + " m";
      }
      if (ms.left !== null) {
        const q = Math.max(0, Math.ceil(ms.left));
        u = `${(q / 60) | 0}:${String(q % 60).padStart(2, "0")}   ${u}`;
      }
    } else if (taxi) {
      t = taxi.st === 1 ? "Pick up your fare" : "Drop off at " + area(taxi.x, taxi.z);
      u =
        Math.round(dist(taxi) / 10) * 10 + " m" + (taxi.st === 2 && taxi.t > 0 ? `   tip ${Math.ceil(taxi.t)} s` : "");
    } else if (S.way) {
      t = S.way.n || area(S.way.x, S.way.z);
      u = Math.round(dist(S.way) / 10) * 10 + " m";
      if (dist(S.way) < 14) {
        S.way = null;
        route = null;
      }
    } else if (tgt?.offer) {
      t = tgt.offer.name;
      const d = dist(tgt);
      u = d > 1000 ? (d / 1000).toFixed(1) + " km" : Math.round(d / 10) * 10 + " m";
    }
    el.obj.hidden = !t;
    set(el.ot, t);
    set(el.os, u);
    const mt = s?.meter?.(ms.v);
    el.me.hidden = !mt;
    if (mt) {
      set(el.ml, mt[0]);
      el.mb.style.width = mt[1] * 100 + "%";
      el.mb.style.background = mt[2]
        ? "var(--gold)"
        : mt[0] === "Suspicion"
          ? mt[1] > 0.6
            ? "var(--rose)"
            : "var(--gold)"
          : mt[1] < 0.35
            ? "var(--rose)"
            : "var(--teal)";
    }
    const c = S.mode === "play" ? context() : null;
    el.act.hidden = !c;
    if (c) {
      set(el.actT, c.t);
      el.act.style.setProperty("--h", c.hold || 0);
      el.act.classList.toggle("dim", !!c.dim);
    }
    if (I.actP) {
      I.actP = 0;
      if (c && c.go) c.go();
      else if (!c && v) exit();
      else if (c && c.alt && v) c.go();
    }
    $("#bex").hidden = !v;
    const md = P.veh ? "car" : P.craft?.k || (P.chute ? "chute" : "foot");
    if (lk !== md) {
      lk = md;
      app.dataset.md = md;
    }
    el.spd.hidden = !v;
    if (v) {
      const mph = Math.round(hyp(v.vx, v.vz, v.k === "heli" ? v.vy : 0) * 2.237);
      set(el.spd.firstChild, mph + "");
      set(
        el.spd.lastChild,
        P.craft?.k === "heli"
          ? `mph, ${Math.round(((v.y - M.terr(v.x, v.z)) * 3.28) / 10) * 10} ft`
          : P.veh && P.veh.hp < 40
            ? "mph, rough"
            : "mph",
      );
    }
    const a = area(o.x, o.z);
    if (a !== lastA) {
      lastA = a;
      el.ar.textContent = a;
      el.ar.classList.add("on");
      arT = 3;
    }
    if (arT > 0 && (arT -= dt) <= 0) el.ar.classList.remove("on");
    if (tT > 0) {
      tT -= dt;
      if (tT <= 0) el.toast.className = "";
    } else if (tq.length) {
      const [q, k] = tq.shift();
      el.toast.textContent = q;
      el.toast.className = "on " + k;
      tT = 2.6;
    }
    if (sT > 0 && (sT -= dt) <= 0) $("#sign").classList.remove("on");
    if (bT > 0 && (bT -= dt) <= 0) $("#bigt").className = "";
    talkT -= dt;
    if (talkT <= 0) {
      if (talkQ.length) {
        sub = talkQ.shift();
        el.sub.innerHTML = "";
        const b = document.createElement("b");
        b.textContent = sub[0] === "You" ? HERO[S.who].n : sub[0];
        el.sub.append(b, " " + sub[1].replace(/\*/g, ""));
        el.sub.classList.add("on");
        talkT = 1.5 + sub[1].length * 0.052;
        if (sub[0] === "Odessa" && ms?.t < 1) SND.ring();
      } else if (sub) {
        sub = null;
        el.sub.classList.remove("on");
      }
    }
  };
  const over = (dt) => {
    fc.setTransform(dpr, 0, 0, dpr, 0, 0);
    fc.clearRect(0, 0, W, H);
    if (S.mode !== "play" && S.mode !== "title") return;
    fc.textAlign = "center";
    fc.textBaseline = "middle";
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.l -= dt;
      if (b.l <= 0) {
        bubbles.splice(i, 1);
        continue;
      }
      const [x, y, k] = G.proj(b.o.x, b.o.y + 2.1, b.o.z);
      if (!k || hyp(b.o.x - C.x, b.o.z - C.z) > 45) continue;
      fc.globalAlpha = clamp(b.l * 2, 0, 1);
      fc.font = "600 14px Barlow,sans-serif";
      const w = fc.measureText(b.t).width + 18;
      fc.fillStyle = "#fbf6ec";
      fc.beginPath();
      fc.roundRect(x - w / 2, y - 13, w, 25, 12);
      fc.fill();
      fc.fillStyle = "#1b1526";
      fc.fillText(b.t, x, y + 0.5);
      fc.globalAlpha = 1;
    }
    if (tgt && tgt.x !== undefined && S.mode === "play") {
      const d = dist(tgt),
        o = P.veh || P.craft || P,
        ty = ms?.s?.rings
          ? ms.v.g[Math.min(ms.v.i, ms.v.g.length - 1)][1]
          : tgt.y !== undefined
            ? tgt.y + 12
            : ground(tgt.x, tgt.z) + 3.5;
      if (d > (tgt.r || 6) + 3) {
        let [x, y, k] = G.proj(tgt.x, ty, tgt.z);
        const m = H * 0.13;
        let off = !k || x < m || x > W - m || y < m || y > H - m;
        if (off) {
          let dx = x - W / 2,
            dy = y - H / 2;
          if (!k) {
            dx = -dx;
            dy = Math.abs(dy) + 80;
          }
          const q = Math.max(Math.abs(dx) / (W / 2 - m), Math.abs(dy) / (H / 2 - m), 0.001);
          x = W / 2 + dx / q;
          y = clamp(H / 2 + dy / q, m, H - m * 1.5);
          const mw = hudC.offsetWidth * 1.35;
          if (x < mw && y < mw + 34) y = mw + 34;
        }
        const b = still ? 0 : Math.sin(S.t * 4) * 3;
        fc.fillStyle = tgt.c;
        fc.strokeStyle = "#17121f";
        fc.lineWidth = 3;
        fc.beginPath();
        fc.moveTo(x, y + 9 + b);
        fc.lineTo(x - 8, y - 3 + b);
        fc.lineTo(x, y - 9 + b);
        fc.lineTo(x + 8, y - 3 + b);
        fc.closePath();
        fc.stroke();
        fc.fill();
        fc.font = '700 14px "Barlow Condensed",sans-serif';
        fc.lineWidth = 3.4;
        fc.lineJoin = "round";
        const s = d > 1000 ? (d / 1000).toFixed(1) + " km" : Math.round(d) + " m";
        fc.strokeText(s, x, y - 19 + b);
        fc.fillStyle = "#fff";
        fc.fillText(s, x, y - 19 + b);
      }
    }
    if (S.flash > 0) {
      fc.fillStyle = `rgba(255,255,255,${S.flash})`;
      fc.fillRect(0, 0, W, H);
    }
  };
  /* ---------- title and story cameras ---------- */
  const SHOTS = [
    [-1200, 13, -210, -1040, 17, 60, -6, 1.5, 9],
    [-960, 70, -420, -640, 60, 20, 10, -3, 6],
    [-560, 24, 560, -1020, 26, 830, -9, 1, 3],
    [560, 150, -560, 980, 150, -760, 8, 0, -4],
    [-1070, 4.5, -120, -1150, 8, 60, 2, 0.4, 9],
  ];
  let shotT = 0,
    shot = 0;
  const cine = (dt, k) => {
    shotT += dt;
    if (k === 0) {
      if (shotT > 13) {
        shotT = 0;
        shot = (shot + 1) % SHOTS.length;
        G.reset();
      }
      const s = SHOTS[shot],
        u = shotT;
      C.x = s[0] + s[6] * u * 0.5;
      C.y = s[1] + s[7] * u * 0.5;
      C.z = s[2] + s[8] * u * 0.5;
      C.tx = s[3];
      C.ty = s[4];
      C.tz = s[5];
      C.fov = 52;
      C.roll = 0;
    } else if (k === 1) {
      const u = ms.t;
      C.x = -150 + u * 7;
      C.y = 150;
      C.z = 60;
      C.tx = -650;
      C.ty = 40;
      C.tz = 0;
      C.fov = 46;
      C.roll = 0;
    } else {
      const u = 1.05 + ms.t * 0.022,
        r = 21 + ms.t * 0.5;
      C.x = -1300 + Math.cos(u) * r;
      C.z = -1404 + Math.sin(u) * r;
      C.y = Math.max(M.terr(C.x, C.z) + 2.2, M.terr(-1300, -1404) + 3.4 + ms.t * 0.22);
      C.tx = -1311;
      C.ty = M.terr(-1300, -1404) + 8.5;
      C.tz = -1428;
      C.fov = 54;
      C.roll = 0;
    }
  };
  /* ---------- the loop ---------- */
  let pkT = 0,
    wt = 0;
  const talkLines = [
    ["Grid Watch", "Node prices are up on the west side. So are the pelicans."],
    ["Grid Watch", "Reminder: the wind is free. Everything attached to it is not."],
    ["Grid Watch", "Caller says turbine 14 winked at her. Red Mesa declined to comment."],
    ["Grid Watch", "Traffic on the Grade is light. The driving is not good. Just light."],
    ["Grid Watch", "Meridian Trading had another great week. Funny, that."],
    ["Grid Watch", "Surf at the pier is five foot and judgmental."],
    ["Grid Watch", "If your lights flicker, wave. Somebody is up a tower waving back."],
  ];
  const sim = (dt) => {
    S.dt = dt;
    readInput();
    S.hour = (S.hour + dt / 52) % 24;
    S.stormNext -= dt;
    if (S.stormNext < 0) {
      S.stormT = S.stormT ? 0 : 1;
      S.stormNext = S.stormT ? rnd(90, 150) : rnd(500, 900);
    }
    const ws = S.force || (S.stormT && !ms?.q ? 1 : 0);
    S.storm += clamp(ws - S.storm, -dt * 0.12, dt * (S.force ? 0.5 : 0.1));
    S.power += clamp((S.pt ?? 1) - S.power, -dt * 3, dt * 0.35);
    const pf = S.mode === "play" && !fq?.f;
    if (!pf) {
      I.x = I.y = I.t = I.s = 0;
      I.hb = I.up = I.dn = I.act = I.actP = I.jump = 0;
    }
    gatherNear();
    pkT -= dt;
    if (pkT < 0) {
      pkT = 0.4;
      pkNear = [];
      for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++) {
          const q = pkGrid.get(M.CK(P.x + i * 50, P.z + j * 50));
          if (q) for (const p of q) pkNear.push(p);
        }
      pkNear.sort((a, b) => (a.x - P.x) ** 2 + (a.z - P.z) ** 2 - (b.x - P.x) ** 2 - (b.z - P.z) ** 2);
      if (pkNear.length > 70) pkNear.length = 70;
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i];
        if (
          c !== P.veh &&
          !c.ai &&
          !c.mine &&
          !Object.values(ms?.v || {}).includes(c) &&
          hyp(c.x - P.x, c.z - P.z) > 240
        )
          cars.splice(i, 1);
      }
    }
    stepTraffic(dt);
    const n = Math.max(1, Math.ceil(dt / 0.02)),
      q = dt / n;
    for (let k = 0; k < n; k++) {
      for (const c of cars) {
        if (c === P.veh) stepCar(c, I, q);
        else if (c.ai === "patrol") {
          if (S.heat > 0) stepPatrol(c, q);
          else {
            c.siren = 0;
            stepCar(c, aim(c, c.x + Math.sin(c.yaw) * 30, c.z + Math.cos(c.yaw) * 30, 5, q), q);
          }
        } else if (hyp(c.vx, c.vz) > 0.05 || c.air || Math.abs(c.w) > 0.02)
          stepCar(c, { t: 0, s: 0, hb: c.ai === "loose" }, q);
      }
      for (let i = 0; i < cars.length; i++) {
        const a = cars[i],
          mv = hyp(a.vx, a.vz) > 0.3 || a === P.veh;
        for (let j = i + 1; j < cars.length; j++) {
          const b = cars[j];
          const v = collide(a, b, SP[b.type].m);
          if (v > 4) {
            if (a === P.veh || b === P.veh) {
              SND.hit(clamp(v / 18, 0.15, 1));
              shake = Math.max(shake, clamp(v / 30, 0, 0.6));
              if (a.ai === "patrol" || b.ai === "patrol") heatUp(0.18);
            }
          }
        }
        if (!mv) continue;
        for (let j = traffic.length - 1; j >= 0; j--) {
          const b = traffic[j];
          if (!near2(a, b, 6.5)) continue;
          const v = collide(a, b, SP[b.type].m);
          if (v > 1.5) {
            const c = loosen(b, j);
            c.w = b.w || 0;
            if (a === P.veh && v > 4) {
              SND.hit(clamp(v / 18, 0.2, 1));
              shake = Math.max(shake, clamp(v / 26, 0, 0.7));
              a.hits = (a.hits || 0) + v * 0.6;
              a.hp -= v * 0.5;
              if (v > 11) heatUp(cars.some((c) => c.ai === "patrol") ? 0.3 : 0.13, "Hit and run reported");
              SND.far();
            }
          }
        }
        for (const b of pkNear)
          if (near2(a, b, 6.5)) {
            const p0 = [b.x, b.z],
              v = collide(a, b, v3(a) > 5 ? SP[b.type].m * 1.6 : 99);
            if (v > 4 && a === P.veh) {
              SND.hit(clamp(v / 18, 0.2, 1));
              shake = Math.max(shake, clamp(v / 30, 0, 0.6));
              a.hits = (a.hits || 0) + v * 0.5;
            }
            if (b.vx || b.vz) {
              const c = unpark(b);
              Object.assign(c, { vx: b.vx || 0, vz: b.vz || 0, w: b.w || 0, ai: "loose" });
              break;
            }
          }
        for (const b of rails)
          if (near2(a, b, 6.5)) {
            const v = collide(a, b, 60);
            if (v > 2 && a === P.veh) {
              SND.hit(clamp(v / 18, 0.2, 1));
              b.bump = clamp(
                (b.bump || 0) + ((b.x - a.x) * Math.cos(b.yaw) - (b.z - a.z) * Math.sin(b.yaw) > 0 ? -1 : 1) * v * 0.08,
                -2,
                2,
              );
              if (ms?.v.sus !== undefined) ms.v.sus = Math.min(1, ms.v.sus + 0.35);
            }
          }
      }
      for (const c of crafts) {
        const i = P.craft === c && pf ? I : { x: 0, y: 0, t: 0, s: 0 };
        c.k === "heli"
          ? (P.craft === c || c.rpm > 0.02 || c.y > ground(c.x, c.z, c.y + 2) + 0.25) && stepHeli(c, i, q)
          : stepBoat(c, i, q);
      }
      if (!P.veh && !P.craft) stepFoot(I, q);
      I.jump = 0;
    }
    const v = P.veh || P.craft;
    if (v) {
      P.x = v.x;
      P.z = v.z;
      P.y = v.y;
      P.yaw = v.yaw;
      P.vx = v.vx;
      P.vz = v.vz;
      if (P.veh && P.veh.sink > 1.6) {
        toast("That car is a reef now");
        P.veh.mine = 0;
        const c = P.veh;
        leaveNow();
        P.y = M.waterAt(P.x, P.z) - 1;
        P.swim = 1;
        setTimeout(() => {
          const i = cars.indexOf(c);
          if (i >= 0) cars.splice(i, 1);
        }, 4000);
      }
    }
    for (let i = cars.length - 1; i >= 0; i--) {
      const c = cars[i];
      if (c.ai === "loose") {
        c.t = (c.t || 0) + dt;
        if (c.t > 10 && hyp(c.x - P.x, c.z - P.z) > 75) cars.splice(i, 1);
      }
    }
    for (let i = rails.length - 1; i >= 0; i--) {
      const r = rails[i];
      if (r.t !== undefined && !ms) {
        r.t -= dt;
        stepRail(r, 8, dt);
        if (r.t < 0 && hyp(r.x - P.x, r.z - P.z) > 70) rails.splice(i, 1);
      }
    }
    stepPeds(dt);
    if (S.mode === "play") {
      stepHeat(dt);
      stepM(dt);
      stepTaxi(dt);
      stepPins(dt);
      const g = tgt && (ms || taxi) ? tgt : S.way || tgt;
      routeT -= dt;
      if (g && g.x !== undefined && routeT < 0 && !P.craft && !g.rings) {
        routeT = 2.5;
        const o = P.veh || P;
        route = hyp(g.x - o.x, g.z - o.z) > 60 ? M.route(o.x, o.z, g.x, g.z) : null;
        if (route) route.push([g.x, g.z]);
      }
      if (!g || P.craft) route = null;
    }
    for (let i = geysers.length - 1; i >= 0; i--) {
      const g = geysers[i];
      g.t -= dt;
      if (Math.random() < dt * 50)
        A.puff(g.x, 6.4, g.z, rnd(-0.7, 0.7), rnd(8, 12), rnd(-0.7, 0.7), [0.95, 1, 1.05], rnd(0.6, 1.2), 1.2, 0.5, 12);
      if (g.t < 0) {
        geysers.splice(i, 1);
        g.p.gone = 0;
      }
    }
    if (SND.STA[SND.st].k === "talk" && P.veh && !ms && !sub && (wt -= dt) < 0) {
      wt = 11;
      say(pick(talkLines));
    }
    A.stepFx(dt);
  };
  const v3 = (a) => hyp(a.vx, a.vz);
  const mm3 = new THREE.Matrix4();
  const draw = (dt) => {
    const cineK = S.mode === "title" || S.mode === "load" ? 0 : ms?.s?.cine;
    if (cineK !== undefined) cine(dt, cineK);
    else if (S.mode !== "map") stepCam(dt);
    A.begin();
    const cx = C.x,
      cz = C.z,
      vis = (o, r) => (o.x - cx) ** 2 + (o.z - cz) ** 2 < r * r;
    for (const c of cars) if (vis(c, 420)) A.car(c);
    for (const c of traffic) A.car(c);
    for (const c of rails) A.car(c);
    const sn = Math.sin(C.yaw),
      cs = Math.cos(C.yaw);
    for (const p of pkNear) {
      const dx = p.x - cx,
        dz = p.z - cz,
        f = dx * sn + dz * cs;
      if (f > -14 || S.mode === "title") A.car({ ...p, lights: 0 });
    }
    const he = HERO[S.who];
    if (P.veh) {
      const c = P.veh,
        s = SP[c.type];
      if (s.open) {
        const y = c.yaw;
        A.person({
          x: c.x + Math.cos(y) * 0.3 - Math.sin(y) * 0.42,
          y: c.y - 0.1 + (c.sus || 0),
          z: c.z - Math.sin(y) * 0.3 - Math.cos(y) * 0.42,
          yaw: y,
          pose: 1,
          amp: 0,
          phase: 0,
          fl: he.fl,
          c: he.c,
          s: 0.96,
          pitch: -(c.pitch || 0),
          roll: -(c.roll || 0),
        });
      }
    } else if (P.craft) {
      if (P.craft.k === "boat") {
        const c = P.craft,
          y = c.yaw;
        A.person({
          x: c.x + Math.cos(y) * 0.42 - Math.sin(y) * 0.82,
          y: c.y + 0.28,
          z: c.z - Math.sin(y) * 0.42 - Math.cos(y) * 0.82,
          yaw: y,
          pose: 1,
          amp: 0,
          phase: 0,
          fl: he.fl,
          c: he.c,
          s: he.s,
        });
      }
    } else if ((S.mode !== "title" && cineK === undefined) || cineK === 2)
      A.person({
        x: P.x,
        y: P.y,
        z: P.z,
        yaw: P.yaw,
        phase: P.phase,
        amp: P.amp,
        pose: P.tum > 0.2 ? 7 : P.pose,
        fl: he.fl,
        c: he.c,
        s: he.s,
      });
    for (const p of peds) if (vis(p, 130)) A.person(p);
    A.end();
    A.chute.visible = !!P.chute;
    if (P.chute) {
      A.chute.position.set(P.x, P.y, P.z);
      A.chute.rotation.set(0, P.yaw, -I.x * 0.18, "YXZ");
    }
    for (const c of crafts) {
      c.m.position.set(c.x, c.y, c.z);
      c.m.rotation.set(c.pitch * (c.k === "heli" ? 1 : -1), c.yaw, c.roll, "YXZ");
      if (c.k === "heli") {
        const u = c.m.userData;
        u.r.rotation.y += dt * 38 * c.rpm;
        u.t.rotation.x += dt * 46 * c.rpm;
        u.d.visible = c.rpm > 0.4;
      }
    }
    A.sails.userData.forEach(([x, z], i) => {
      const t = S.t * 0.02 + i;
      mm3.compose(
        new THREE.Vector3(x + Math.sin(t) * 50, Math.sin(S.t * 0.9 + i) * 0.12, z + Math.cos(t * 0.8) * 50),
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(Math.sin(S.t * 0.7 + i) * 0.03, t + 1.2, 0.09 + Math.sin(S.t * 0.8 + i * 2) * 0.05),
        ),
        new THREE.Vector3(1, 1, 1),
      );
      A.sails.setMatrixAt(i, mm3);
    });
    A.sails.instanceMatrix.needsUpdate = true;
    PINP.forEach(([x, y, z], i) => {
      mm3.compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion()
          .setFromEuler(new THREE.Euler(0, S.t * 0.8 + i, 0))
          .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -S.t * 3))),
        new THREE.Vector3(1, 1, 1).multiplyScalar(S.pins[i] ? 0 : 1.25),
      );
      A.pins.setMatrixAt(i, mm3);
    });
    A.pins.instanceMatrix.needsUpdate = true;
    const mk = A.mark,
      rg = A.ring;
    mk.visible = rg.visible = false;
    if (tgt && tgt.x !== undefined && S.mode === "play" && cineK === undefined) {
      if (tgt.rings) {
        const v = ms.v,
          q = v.g[Math.min(v.i, v.g.length - 1)],
          n = v.g[Math.min(v.i + 1, v.g.length - 1)];
        rg.visible = true;
        rg.position.set(q[0], q[1], q[2]);
        rg.lookAt(n[0] + 0.01, n[1], n[2]);
      } else {
        const d = dist(tgt),
          y = ground(tgt.x, tgt.z, tgt.y !== undefined ? 1e9 : P.y + 30);
        mk.visible = true;
        const r = Math.min(tgt.r, 14) * 0.8;
        mk.position.set(tgt.x, y, tgt.z);
        mk.scale.set(r, d > 120 ? 90 : tgt.race ? 26 : 9, r);
        mk.material.uniforms.c.value.set(tgt.c);
      }
    }
    const sp = G.spot,
      o = P.veh || P.craft || P,
      nt = G.U.uNight.value,
      on = (nt > 0.15 || S.storm > 0.5) && S.mode === "play";
    sp.intensity = on ? (P.veh ? 230 : P.craft ? 380 : 26) * Math.max(nt, 0.5) : 0;
    if (on) {
      const y = o.yaw,
        h = P.craft?.k === "heli" ? 1 : 0;
      sp.position.set(o.x + Math.sin(y) * (v3(o) * 0 + 1.6), o.y + (P.veh ? 1.1 : 1.5), o.z + Math.cos(y) * 1.6);
      sp.target.position.set(
        o.x + Math.sin(y) * 24,
        o.y - (h ? 22 : 1.5) + (P.veh ? Math.sin(o.pitch || 0) * 24 : 0),
        o.z + Math.cos(y) * 24,
      );
    }
    const cy = (o.type || o.k) && S.mode === "play" ? clamp((v3(o) - 20) / 32, 0, 1.4) : 0;
    G.frame({
      dt,
      time: S.t,
      hour: S.hour,
      storm: S.storm,
      power: S.power,
      cam: C,
      fx: cineK === undefined ? o.x + Math.sin(C.yaw) * 24 : lerp(C.x, C.tx, 0.25),
      fy: cineK === undefined ? o.y : C.ty * 0.5,
      fz: cineK === undefined ? o.z + Math.cos(C.yaw) * 24 : lerp(C.z, C.tz, 0.25),
      speed: still ? 0 : cy,
      fade: S.fade,
      still,
      thunder: SND.thunder,
    });
    if (S.mode === "play") {
      over(dt);
      mini();
    } else fc.clearRect(0, 0, fxC.width, fxC.height);
    const veh = P.veh,
      cr = P.craft,
      sf = M.coastX(P.z),
      cop = cars.reduce((m, c) => (c.siren ? Math.min(m, hyp(c.x - P.x, c.z - P.z)) : m), 1e9),
      live = S.mode === "play" || S.mode === "title";
    SND.tick({
      radio: !!veh && S.mode === "play",
      veh: !!veh,
      duck: !!sub,
      eng:
        live && veh
          ? { v: veh.v || 0, thr: veh.gas || 0, big: SP[veh.type].m > 1.4, fast: veh.type === "coupe" }
          : live && cr?.k === "boat"
            ? { v: cr.v * 1.4, thr: Math.max(0, I.t), big: 1 }
            : null,
      skid: live && veh ? veh.slip : 0,
      dirt: veh && onRoad(veh.x, veh.z, veh.y + 1) < 1,
      wind: live
        ? clamp(
            (P.air ? -P.vy / 40 : 0) +
              (P.chute ? 0.35 : 0) +
              (veh ? v3(veh) / 90 : 0) +
              S.storm * 0.5 +
              (P.y > 80 ? 0.3 : 0.04),
            0,
            1,
          )
        : 0,
      surf: live ? clamp(1 - Math.abs(P.x - sf) / 170, 0, 1) : 0,
      siren: live && cop < 320 ? clamp(1 - cop / 320, 0.08, 1) : 0,
      rotor: live && cr?.k === "heli" ? cr.rpm : 0,
    });
  };
  let last = 0,
    ema = 16,
    was0 = null,
    lock = 0,
    cool = 2500;
  const tune = (raw) => {
    if (raw > 1500) return;
    ema += (raw - ema) * (raw > 90 ? 0.3 : 0.06);
    cool -= Math.min(raw, 150);
    if (lock || cool > 0 || ema < 27) return;
    if (was0 && ema > was0.e * 0.93 && ema < 90) {
      G.quality(was0.q);
      lock = 1;
    } else if (G.q < 3) {
      was0 = { e: ema, q: G.q };
      G.quality(G.q + 1);
      cool = 1800;
    } else {
      lock = 1;
      return;
    }
    fit();
  };
  const tick = (dt, dr = 1) => {
    if (S.flash > 0) S.flash -= dt * 2.2;
    if (S.mode !== "pause" && S.mode !== "map" && S.mode !== "fail" && S.mode !== "photo") {
      S.t += dt;
      sim(dt);
    }
    stepFade(dt);
    if (S.mode === "play") hud(dt);
    if (dr) draw(S.mode === "pause" || S.mode === "map" || S.mode === "fail" ? 0 : dt);
  };
  const frame = (ms0) => {
    if (!window.__hold) requestAnimationFrame(frame);
    const raw = last ? ms0 - last : 16;
    if (last) tune(raw);
    last = ms0;
    tick(Math.min(0.08, raw / 1000));
  };
  addEventListener("resize", fit);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (S.mode === "play") pause();
      save();
      SND.suspend();
    } else SND.resume();
  });
  /* ---------- start ---------- */
  fit();
  {
    let o = null;
    try {
      o = JSON.parse(localStorage.getItem(KEY));
    } catch (e) {}
    if (o) {
      merge(o);
      S.cash = o.cash;
      S.hour = o.hour || 17.75;
      S.px = o.x;
      S.pz = o.z;
      if (o.mute) SND.mute(1);
    }
    bakeMap();
    initCrafts();
    cashV = S.cash;
    S.mode = "title";
    fit();
    put(-1026, -67, -1.57);
    for (let i = 0; i < 60; i++) spawnT(1);
    for (let i = 0; i < 120; i++) spawnP(1);
    title();
    requestAnimationFrame(frame);
  }
  window.__gc = {
    S,
    P,
    C,
    I,
    B,
    kd,
    cars,
    traffic,
    peds,
    rails,
    crafts,
    Q,
    tick,
    startM,
    put,
    enter,
    exit,
    context,
    title,
    begin,
    pause,
    openMap,
    mk,
    PK,
    get ms() {
      return ms;
    },
    get tgt() {
      return tgt;
    },
    get route() {
      return route;
    },
    ground,
    area,
    resume,
    clearM,
    nextS,
    spawnT,
    spawnP,
    aim,
    PINP,
    get rot() {
      return rot;
    },
  };
};
