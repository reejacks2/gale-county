// Gale County: the land itself. Pure data, no graphics, so it can be tested on its own.
const TAU = Math.PI * 2,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  sm = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
const rngOf = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const MAP = (() => {
  const HALF = 2000,
    N = 801,
    CS = 5,
    CITY = { x0: -1010, z0: -450, nx: 8, nz: 10, s: 90, rw: 8, y: 6 };
  CITY.x1 = CITY.x0 + CITY.nx * 90;
  CITY.z1 = CITY.z0 + CITY.nz * 90;
  const LAKE = { x: 130, z: -1375, r: 185, y: 50 },
    ISLE = { x: -1420, z: 990, r: 200 };
  const R0 = rngOf(41),
    pt = Float32Array.from({ length: 4096 }, () => R0()),
    vn = (x, y) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        f = x - i,
        g = y - j,
        u = f * f * (3 - 2 * f),
        v = g * g * (3 - 2 * g),
        q = (a, b) => pt[(a * 73 + b * 179) & 4095];
      return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), v);
    },
    fbm = (x, y) =>
      vn(x, y) * 0.5 +
      vn(x * 2.03 + 7, y * 2.03 + 3) * 0.27 +
      vn(x * 4.1 + 1, y * 4.1 + 8) * 0.15 +
      vn(x * 8.3, y * 8.3) * 0.08;
  const bump = (v, c, w) => Math.exp(-(((v - c) / w) ** 2)),
    hyp = Math.hypot;
  const coastX = (z) =>
    -1112 -
    230 * bump(z, -1430, 230) +
    330 * sm(520, 820, z) +
    250 * sm(1150, 1560, z) +
    (26 * Math.sin(z * 0.0046 + 2) + 13 * Math.sin(z * 0.013)) * (1 - bump(z, 0, 560));
  const BUTTES = [
    [470, 520, 55, 62],
    [1340, 120, 70, 90],
    [250, 760, 62, 58],
    [1560, 820, 95, 120],
    [640, -190, 42, 52],
    [1700, 300, 80, 120],
    [980, 210, 38, 44],
    [1420, 560, 46, 58],
  ];
  const rect = (x, z, x0, x1, z0, z1, e) => sm(-e, 0, Math.min(x - x0, x1 - x, z - z0, z1 - z));
  function h0(x, z) {
    const d = x - coastX(z),
      n = fbm(x * 0.0023 + 4, z * 0.0023 + 9),
      n2 = fbm(x * 0.009 + 9, z * 0.009 + 2),
      inl = sm(90, 430, d);
    let h = d < 0 ? -17 * sm(0, 190, -d) : lerp(0, 6, sm(0, 78, d));
    h += inl * (n - 0.42) * 42 * (1 - 0.6 * sm(200, 500, x)) + inl * (n2 - 0.5) * 7;
    const rx = x - (30 + 80 * Math.sin(z * 0.003));
    h += inl * bump(rx, 0, 185) * (0.16 + 0.84 * sm(70, 330, Math.abs(z - 45))) * (105 + 70 * (n2 - 0.4));
    h += sm(150, 430, x) * 17;
    h += inl * sm(1180, 1880, -z) * (150 + 190 * n + 40 * n2);
    h += sm(1480, 1960, x) * (130 + 190 * n);
    h += inl * sm(1560, 1960, z) * (80 + 130 * n);
    const e = hyp((x - 1000) / 470, (z + 735) / 335) + (n2 - 0.5) * 0.34;
    const m = 1 - sm(0.84, 1.07, e);
    if (m > 0) h = lerp(h, 102 + (n - 0.5) * 16 + (n2 - 0.5) * 4, (Math.floor(m * 3) / 3) * 0.55 + m * 0.45);
    for (const [bx, bz, r, bh] of BUTTES) {
      const q = hyp(x - bx, z - bz) / r + (n2 - 0.5) * 0.5;
      if (q < 1.7) h += bh * ((1 - sm(0.72, 0.98, q)) * 0.72 + (1 - sm(0.9, 1.7, q)) * 0.28);
    }
    {
      const t = clamp(((x - 1090) * 430 + (z - 210) * 330) / (430 * 430 + 330 * 330), 0, 1),
        q = hyp(x - 1090 - 430 * t, z - 210 - 330 * t) + 14 * Math.sin(t * 13) + 10 * (n2 - 0.5);
      h = lerp(h, 2.5, 1 - sm(13, 30, q));
    }
    h = lerp(h, 14, 1 - sm(0.86, 1.12, hyp((x - 1150) / 500, (z - 1340) / 320)));
    h = lerp(h, 24, rect(x, z, 690, 1040, 520, 760, 70));
    h = lerp(
      h,
      Math.max(6, d < 30 ? -9 : 6),
      rect(x, z, CITY.x0 - 26, CITY.x1 + 28, CITY.z0 - 28, CITY.z1 + 28, 90) * (x > -1036 ? 1 : 0),
    );
    if (x <= -1036 && z > -560 && z < 560)
      h = lerp(h, lerp(0, 6, sm(0, 76, d)), (d > 0 ? 1 : 0) * sm(560, 470, Math.abs(z)));
    h = lerp(h, 4.4, rect(x, z, -782, -540, 640, 900, 26));
    {
      const q = hyp(x - ISLE.x, (z - ISLE.z) * 1.12) / ISLE.r + (n2 - 0.5) * 0.22;
      if (q < 1.35) h = Math.max(h, lerp(-15, 13 + 8 * (n - 0.4), 1 - sm(0.62, 1.2, q)));
    }
    h += 30 * Math.exp(-(((x + 1325) / 75) ** 2) - ((z + 1455) / 75) ** 2);
    {
      const q = hyp(x - LAKE.x, z - LAKE.z);
      if (q < LAKE.r + 110) {
        h = lerp(h, Math.max(h, LAKE.y + 4), 1 - sm(LAKE.r + 20, LAKE.r + 110, q));
        h = lerp(LAKE.y - 16, h, sm(LAKE.r - 60, LAKE.r + 12, q));
      }
    }
    return h;
  }
  // ---- roads: a graph the traffic, the patrol and the GPS all share
  const nodes = [],
    edges = [],
    node = (x, z, y) => {
      nodes.push({ x, z, y: y ?? h0(x, z), e: [] });
      return nodes.length - 1;
    },
    gn = (i, j) => i * (CITY.nz + 1) + j;
  for (let i = 0; i <= CITY.nx; i++)
    for (let j = 0; j <= CITY.nz; j++) {
      node(CITY.x0 + i * 90, CITY.z0 + j * 90, CITY.y);
      Object.assign(nodes[nodes.length - 1], { gi: i, gj: j });
    }
  const addEdge = (a, b, kind, w, ctl) => {
    const A = nodes[a],
      B = nodes[b],
      P = [[A.x, A.z], ...ctl, [B.x, B.z]],
      raw = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[i - 1] || [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]],
        p1 = P[i],
        p2 = P[i + 1],
        p3 = P[i + 2] || [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]],
        m = Math.max(2, Math.ceil(hyp(p2[0] - p1[0], p2[1] - p1[1]) / 3));
      for (let k = 0; k < m; k++) {
        const t = k / m,
          t2 = t * t,
          t3 = t2 * t,
          c = (q) =>
            0.5 *
            (2 * p1[q] +
              (p2[q] - p0[q]) * t +
              (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 +
              (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t3);
        raw.push([c(0), c(1)]);
      }
    }
    raw.push([B.x, B.z]);
    let L = 0;
    const cum = [0];
    for (let i = 1; i < raw.length; i++) cum.push((L += hyp(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])));
    const n = Math.max(2, Math.round(L / 6)),
      X = new Float32Array(n + 1),
      Y = new Float32Array(n + 1),
      Z = new Float32Array(n + 1);
    for (let i = 0, k = 0; i <= n; i++) {
      const s = (L * i) / n;
      while (k < raw.length - 2 && cum[k + 1] < s) k++;
      const u = clamp((s - cum[k]) / (cum[k + 1] - cum[k] || 1), 0, 1);
      X[i] = lerp(raw[k][0], raw[k + 1][0], u);
      Z[i] = lerp(raw[k][1], raw[k + 1][1], u);
    }
    if (kind === "city") Y.fill(CITY.y);
    else if (kind === "bridge")
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        Y[i] = lerp(A.y, B.y, u) + 25 * Math.pow(Math.sin(Math.PI * sm(0.02, 0.98, u)), 0.9);
      }
    else {
      let y = Array.from(X, (x, i) => Math.max(h0(x, Z[i]), 2.6));
      for (let q = 0; q < 3; q++) {
        const c = [...y],
          r = 15;
        for (let i = 0; i <= n; i++) {
          let s = 0,
            k = 0;
          for (let j = Math.max(0, i - r); j <= Math.min(n, i + r); j++) {
            s += c[j];
            k++;
          }
          y[i] = s / k;
        }
      }
      const da = A.y - y[0],
        db = B.y - y[n];
      for (let i = 0; i <= n; i++) Y[i] = y[i] + da * (1 - sm(0, 22, i)) + db * (1 - sm(0, 22, n - i));
    }
    const e = { id: edges.length, a, b, kind, w, X, Y, Z, n, len: L, ds: L / n };
    edges.push(e);
    A.e.push(e.id);
    B.e.push(e.id);
    return e;
  };
  for (let i = 0; i <= CITY.nx; i++)
    for (let j = 0; j <= CITY.nz; j++) {
      if (i < CITY.nx) addEdge(gn(i, j), gn(i + 1, j), "city", 16, []);
      if (j < CITY.nz) addEdge(gn(i, j), gn(i, j + 1), "city", 16, []);
    }
  const J1 = node(420, 110),
    DW = node(700, 640, 24),
    DE = node(1010, 640, 24),
    FLT = node(1090, 1190, 14),
    CAPE = node(-1180, -1285, 7),
    DAM = node(70, -1110),
    GATE = node(690, -700),
    HARB = node(-600, 690, 4.6),
    ISL = node(-1290, 900, 10),
    SCO = node(430, 1190),
    AIR = node(1320, 1330, 14);
  addEdge(gn(8, 5), J1, "hwy", 11, [
    [-170, 14],
    [-60, 52],
    [70, 48],
    [230, 20],
  ]);
  addEdge(J1, DW, "hwy", 11, [
    [545, 200],
    [600, 350],
    [630, 520],
  ]);
  addEdge(DW, DE, "hwy", 13, [[850, 640]]);
  addEdge(DE, FLT, "hwy", 11, [
    [1150, 720],
    [1210, 900],
    [1150, 1070],
  ]);
  addEdge(FLT, AIR, "hwy", 11, [[1170, 1290]]);
  addEdge(gn(0, 0), CAPE, "hwy", 11, [
    [-1035, -620],
    [-1050, -820],
    [-1110, -1040],
  ]);
  addEdge(CAPE, DAM, "hwy", 11, [
    [-1060, -1400],
    [-820, -1300],
    [-600, -1150],
    [-380, -1210],
    [-160, -1120],
  ]);
  addEdge(DAM, GATE, "hwy", 11, [
    [250, -1040],
    [400, -900],
    [470, -740],
    [570, -650],
  ]);
  addEdge(GATE, J1, "hwy", 11, [
    [640, -540],
    [520, -420],
    [470, -240],
    [440, -60],
  ]);
  addEdge(gn(8, 0), DAM, "hwy", 11, [
    [-190, -570],
    [-210, -740],
    [-90, -880],
    [-60, -1010],
  ]);
  addEdge(GATE, GATE, "dirt", 9, [
    [800, -830],
    [960, -960],
    [1180, -930],
    [1330, -800],
    [1290, -620],
    [1110, -530],
    [900, -560],
    [780, -620],
  ]);
  addEdge(gn(4, 10), HARB, "hwy", 12, [[-648, 560]]);
  addEdge(HARB, ISL, "bridge", 13, [
    [-800, 740],
    [-1040, 820],
  ]);
  addEdge(ISL, ISL, "hwy", 10, [
    [-1330, 1040],
    [-1420, 1090],
    [-1510, 1040],
    [-1520, 940],
    [-1440, 880],
    [-1360, 875],
  ]);
  addEdge(HARB, SCO, "hwy", 11, [
    [-470, 860],
    [-260, 1010],
    [-20, 1200],
    [200, 1250],
  ]);
  addEdge(SCO, DW, "hwy", 11, [
    [600, 1090],
    [690, 920],
    [680, 770],
  ]);
  addEdge(SCO, FLT, "dirt", 9, [
    [620, 1290],
    [860, 1250],
  ]);
  addEdge(DE, GATE, "dirt", 9, [
    [1080, 520],
    [1010, 330],
    [880, 120],
    [830, -100],
    [720, -300],
    [700, -520],
  ]);
  // ---- bake heights, then press the roads into them
  const H = new Float32Array(N * N),
    D = new Float32Array(N * N).fill(1e3),
    PR = new Float32Array(N * N),
    RW = new Uint8Array(N * N);
  const bakeRow = (j) => {
    for (let i = 0; i < N; i++) H[j * N + i] = h0(-HALF + i * CS, -HALF + j * CS);
  };
  const cells = new Map(),
    CK = (x, z) => (Math.floor((x + 2100) / 50) << 8) | Math.floor((z + 2100) / 50);
  for (const e of edges)
    for (let i = 0; i < e.n; i++) {
      const s = new Set();
      for (const u of [0, 0.5, 1])
        for (const [ox, oz] of [
          [0, 0],
          [12, 0],
          [-12, 0],
          [0, 12],
          [0, -12],
        ])
          s.add(CK(lerp(e.X[i], e.X[i + 1], u) + ox, lerp(e.Z[i], e.Z[i + 1], u) + oz));
      for (const k of s) {
        let a = cells.get(k);
        if (!a) cells.set(k, (a = []));
        a.push(e, i);
      }
    }
  const roadNear = (x, z, y = 1e9) => {
    const a = cells.get(CK(x, z));
    if (!a) return null;
    let b = null,
      bd = 1e9;
    for (let q = 0; q < a.length; q += 2) {
      const e = a[q],
        i = a[q + 1],
        ax = e.X[i],
        az = e.Z[i],
        dx = e.X[i + 1] - ax,
        dz = e.Z[i + 1] - az,
        t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1),
        d = hyp(x - ax - dx * t, z - az - dz * t);
      if (d < bd) {
        const ry = lerp(e.Y[i], e.Y[i + 1], t);
        if (e.kind === "bridge" && y < ry - 3) continue;
        bd = d;
        b = { e, i, t, d, y: ry, dx, dz };
      }
    }
    return b;
  };
  const carve = () => {
    for (const e of edges) {
      if (e.kind === "city") continue;
      const R = e.w / 2 + 17;
      for (let i = 0; i < e.n; i++) {
        const ax = e.X[i],
          az = e.Z[i],
          dx = e.X[i + 1] - ax,
          dz = e.Z[i + 1] - az,
          L2 = dx * dx + dz * dz;
        const i0 = Math.floor((Math.min(ax, ax + dx) - R + HALF) / CS),
          i1 = Math.ceil((Math.max(ax, ax + dx) + R + HALF) / CS),
          j0 = Math.floor((Math.min(az, az + dz) - R + HALF) / CS),
          j1 = Math.ceil((Math.max(az, az + dz) + R + HALF) / CS);
        for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++)
          for (let k = Math.max(0, i0); k <= Math.min(N - 1, i1); k++) {
            const x = -HALF + k * CS,
              z = -HALF + j * CS,
              t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1),
              d = hyp(x - ax - dx * t, z - az - dz * t),
              q = j * N + k,
              y = lerp(e.Y[i], e.Y[i + 1], t);
            if (d < D[q] && !(e.kind === "bridge" && y > H[q] + 2.5)) {
              D[q] = d;
              PR[q] = y;
              RW[q] = e.w;
            }
          }
      }
    }
    for (let q = 0; q < N * N; q++)
      if (D[q] < 60) {
        const w = RW[q] / 2,
          t = sm(w + 3.5, w + 16, D[q]);
        H[q] = lerp(PR[q] - 0.16, H[q], t);
      }
  };
  const terr = (x, z) => {
    const u = clamp((x + HALF) / CS, 0, N - 1.001),
      v = clamp((z + HALF) / CS, 0, N - 1.001),
      i = u | 0,
      j = v | 0,
      f = u - i,
      g = v - j,
      q = j * N + i;
    return f + g < 1
      ? H[q] + (H[q + 1] - H[q]) * f + (H[q + N] - H[q]) * g
      : H[q + N + 1] + (H[q + N] - H[q + N + 1]) * (1 - f) + (H[q + 1] - H[q + N + 1]) * (1 - g);
  };
  const decks = [],
    inCity = (x, z, m = 8) => x > CITY.x0 - m && x < CITY.x1 + m && z > CITY.z0 - m && z < CITY.z1 + m,
    md = (v) => Math.abs(((((v + 45) % 90) + 90) % 90) - 45);
  const ground = (x, z, y = 1e9) => {
    if (inCity(x, z)) return md(x - CITY.x0) < 8 || md(z - CITY.z0) < 8 ? 6.02 : 6.2;
    let h = terr(x, z);
    const r = roadNear(x, z, y);
    if (r && r.d < r.e.w / 2 + 0.6) h = r.e.kind === "bridge" ? r.y + 0.05 : Math.max(h, r.y + 0.05);
    for (const d of decks)
      if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && y > d.y - 1.6) {
        const dy =
          d.y1 === undefined ? d.y : lerp(d.y, d.y1, d.ax ? (z - d.z0) / (d.z1 - d.z0) : (x - d.x0) / (d.x1 - d.x0));
        if (dy > h) h = dy;
      }
    return h;
  };
  const waterAt = (x, z) => (hyp(x - LAKE.x, z - LAKE.z) < LAKE.r + 30 ? LAKE.y : 0);
  // ---- solids: everything you can bump into
  const solids = new Map(),
    addSolid = (x0, x1, z0, z1, y0, y1) => {
      const b = { x0, x1, z0, z1, y0, y1 };
      for (let i = Math.floor((x0 + 2095) / 50); i <= Math.floor((x1 + 2105) / 50); i++)
        for (let j = Math.floor((z0 + 2095) / 50); j <= Math.floor((z1 + 2105) / 50); j++) {
          const k = (i << 8) | j;
          let a = solids.get(k);
          if (!a) solids.set(k, (a = []));
          a.push(b);
        }
      return b;
    },
    solidsAt = (x, z) => solids.get(CK(x, z));
  const posts = new Map(),
    addPost = (x, z, r, kind = 0, ref) => {
      const k = CK(x, z);
      let a = posts.get(k);
      if (!a) posts.set(k, (a = []));
      const p = { x, z, r, kind, ref, gone: 0 };
      a.push(p);
      return p;
    };
  const postsNear = (x, z, f) => {
    const i = Math.floor((x + 2100) / 50),
      j = Math.floor((z + 2100) / 50),
      u = (x + 2100) % 50,
      v = (z + 2100) % 50;
    for (let a = u < 5 ? -1 : 0; a <= (u > 45 ? 1 : 0); a++)
      for (let b = v < 5 ? -1 : 0; b <= (v > 45 ? 1 : 0); b++) {
        const q = posts.get(((i + a) << 8) | (j + b));
        if (q) for (const p of q) f(p);
      }
  };
  // ---- what stands where
  const B = [],
    lamps = [],
    palms = [],
    trees = [],
    signs = [],
    roofs = [],
    ac = [],
    hydrants = [],
    umbrellas = [],
    parked = [],
    blocks = [],
    houses = [],
    boxes = [],
    pools = [],
    R = rngOf(2026),
    rr = (a, b) => a + (b - a) * R(),
    pick = (a) => a[(R() * a.length) | 0];
  const DECO = ["#f7b7a3", "#f6d6a8", "#9fd8cb", "#f3a6b8", "#bfe3ea", "#fbe7c8", "#c9b6e4", "#f9c98b"],
    WALL = ["#b98d6f", "#c9b79c", "#8f7f78", "#a7a29a", "#d8c7a7", "#9b5f4c", "#74808c", "#c7a58a"],
    GLS = ["#5d7f95", "#3f5d78", "#6d8b86", "#4a4f6b", "#7f97a8"],
    HOUSE = ["#f0e2cf", "#d9e6e1", "#f2cfb8", "#e8d7a9", "#c9d8e8", "#e9c4c4", "#f5f0e6"];
  // styles: 0 glass, 1 windows, 2 deco, 3 metal shed, 4 concrete, 5 shopfront
  const bld = (x, z, w, d, h, style, color, o = {}) => {
    const y = o.y ?? 6.2;
    B.push({ x, z, y, w, d, h, style, color, seed: R(), neon: o.neon ?? -1 });
    if (!o.soft) addSolid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y - 1, y + h);
    if (h > 7 && !o.bare)
      for (let k = 0; k < (w * d > 500 ? 4 : 2); k++)
        ac.push([x + rr(-0.36, 0.36) * w, y + h, z + rr(-0.36, 0.36) * d, rr(1.6, 4.2), rr(1.2, 2.6), rr(1.6, 3.6)]);
    return B[B.length - 1];
  };
  const zone = (i, j) => {
    if (i === 0) return j === 4 ? "plaza" : "deco";
    if (i >= 6 && j <= 4) return "house";
    if (j >= 8) return i === 4 ? "mid" : i < 4 ? (i === 1 && j === 8 ? "spray" : "mid") : "shed";
    if (i === 3 && j === 6) return "park";
    if (i === 5 && j === 7) return "station";
    if (i >= 2 && i <= 5 && j >= 2 && j <= 6) return "tower";
    if (i === 7 && j === 6) return "park";
    if (i === 6 && j === 5) return "lot";
    return "mid";
  };
  const HQ = { x: CITY.x0 + 4 * 90 + 45, z: CITY.z0 + 4 * 90 + 45 };
  function town() {
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 10; j++) {
        const cx = CITY.x0 + i * 90 + 45,
          cz = CITY.z0 + j * 90 + 45,
          k = zone(i, j);
        blocks.push({ i, j, cx, cz, k });
        if (i === 4 && j === 4) {
          bld(cx, cz, 62, 62, 9, 5, "#40465c");
          bld(cx, cz, 40, 40, 96, 0, "#3a5674", { y: 15.2, neon: 0.52 });
          bld(cx, cz, 31, 31, 52, 0, "#466a8c", { y: 111.2, neon: 0.52 });
          bld(cx, cz, 18, 18, 22, 0, "#5a86a8", { y: 163.2, neon: 0.52 });
          roofs.push([cx, 185.2, cz, 26, 1]);
          continue;
        }
        if (k === "tower") {
          if (R() < 0.55) {
            const w = rr(30, 44),
              d = rr(30, 44),
              h = rr(48, 128),
              g = R() < 0.6 ? 0 : 4,
              c = pick(g ? WALL : GLS);
            bld(cx, cz, 60, 60, rr(8, 13), 5, pick(WALL));
            const b = B[B.length - 1],
              y = 6.2 + b.h;
            bld(cx, cz, w, d, h, g, c, { y, neon: R() < 0.45 ? R() : -1 });
            if (R() < 0.6) {
              const h2 = rr(14, 40);
              bld(cx + rr(-2, 2), cz, w * 0.72, d * 0.72, h2, g, c, { y: y + h, neon: R() < 0.5 ? R() : -1 });
              if (R() < 0.7) roofs.push([cx, y + h + h2, cz, rr(8, 20), 1]);
            }
          } else
            for (const [a, b] of [
              [-1, -1],
              [1, -1],
              [-1, 1],
              [1, 1],
            ]) {
              const w = rr(23, 30),
                d = rr(23, 30),
                h = rr(22, 74);
              bld(cx + a * 17, cz + b * 17, w, d, h, pick([0, 1, 1, 4]), pick(R() < 0.4 ? GLS : WALL), {
                neon: R() < 0.25 ? R() : -1,
              });
            }
        } else if (k === "mid") {
          const nx = R() < 0.5 ? 2 : 3,
            nz = 2;
          for (let a = 0; a < nx; a++)
            for (let b = 0; b < nz; b++) {
              if (R() < 0.07) continue;
              const lw = 66 / nx,
                ld = 33,
                w = lw - rr(0.2, 3),
                d = ld - rr(1, 6),
                h = pick([8, 10, 12, 14, 18, 22, 28]) * rr(0.9, 1.1),
                x = cx - 33 + lw * (a + 0.5),
                z = cz + (b ? 1 : -1) * (33 - d / 2);
              const q = bld(x, z, w, d, h, R() < 0.75 ? 1 : 5, pick(WALL), { neon: R() < 0.2 ? R() : -1 });
              if (R() < 0.75)
                signs.push([
                  x,
                  rr(4.6, 5.2) + 6.2,
                  z + (b ? 1 : -1) * (d / 2 + 0.25),
                  b ? 0 : Math.PI,
                  Math.min(w * 0.7, 9),
                  (R() * 40) | 0,
                  0,
                ]);
              if (h > 16 && R() < 0.35)
                signs.push([x, 6.2 + h + 3.6, z, b ? 0 : Math.PI, Math.min(w, 13), (R() * 40) | 0, 1]);
            }
        } else if (k === "deco") {
          for (let a = 0; a < 3; a++) {
            const z = cz - 22 + a * 22,
              h = pick([13, 16, 20, 24, 30]),
              d = 20.5,
              c = pick(DECO),
              n = R();
            bld(cx - 15, z, 34, d, h, 2, c, { neon: n });
            bld(cx - 33.4, z, 3.4, 4.4, h + 7, 2, c, { neon: n, bare: 1 });
            signs.push([cx - 35.4, 6.2 + h * 0.62, z, -Math.PI / 2, h * 0.62, (R() * 20) | 0, 2]);
            if (R() < 0.7) pools.push([cx + 15, z, 16, 8]);
            for (let q = 0; q < 2; q++) palms.push([cx + rr(6, 30), z + rr(-8, 8), rr(0.8, 1.15)]);
          }
        } else if (k === "house") {
          for (let a = 0; a < 3; a++)
            for (const b of [-1, 1]) {
              const x = cx - 23 + a * 23,
                z = cz + b * 20,
                w = rr(11, 14),
                d = rr(9, 11),
                c = pick(HOUSE);
              houses.push([x, z, w, d, rr(3.3, 3.9), b, c, pick(["#a4553f", "#7c5a4a", "#5d6470", "#b4714f"])]);
              addSolid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 5, 11);
              if (R() < 0.35) pools.push([x + rr(-2, 2), cz + b * 7, 8, 4.5]);
              if (R() < 0.6) parked.push([x + w / 2 + 2.4, z + b * 8, b > 0 ? Math.PI : 0]);
              for (let q = 0; q < 2; q++)
                (R() < 0.5 ? palms : trees).push([x + rr(-10, 10), cz + b * rr(28, 33), rr(0.6, 1), 0]);
            }
        } else if (k === "shed") {
          for (const b of [-1, 1]) {
            const h = rr(8, 12);
            bld(cx, cz + b * 18, 58, 26, h, 3, pick(["#8c9aa0", "#a88f78", "#7b8a7c", "#b7aa94"]));
            signs.push([cx + rr(-12, 12), 6.2 + h * 0.66, cz + b * 31.2, b > 0 ? 0 : Math.PI, 12, (R() * 40) | 0, 0]);
          }
        } else if (k === "park") {
          for (let q = 0; q < 26; q++) {
            const x = cx + rr(-32, 32),
              z = cz + rr(-32, 32);
            if (Math.abs(x - cx) > 4.5 && Math.abs(z - cz) > 4.5)
              (R() < 0.35 ? palms : trees).push([x, z, rr(0.8, 1.4), 0]);
          }
        } else if (k === "station") {
          bld(cx, cz - 12, 60, 30, 13, 4, "#c3c6cc");
          signs.push([cx, 15, cz + 3.3, 0, 16, 40, 0]);
          for (let q = 0; q < 5; q++) parked.push([cx - 24 + q * 7, cz + 18, 0, "patrol"]);
        } else if (k === "spray") {
          bld(cx - 14, cz, 34, 40, 9, 3, "#d86f8a", { neon: 0.9 });
          signs.push([cx + 3.4, 12.4, cz, Math.PI / 2, 15, 41, 0]);
          bld(cx + 24, cz + 22, 16, 16, 12, 1, pick(WALL));
        } else if (k === "lot") {
          for (let a = 0; a < 8; a++)
            for (const b of [-22, -6, 10, 26])
              if (R() < 0.55) parked.push([cx - 27 + a * 7.6, cz + b, b % 4 ? 0 : Math.PI]);
        } else if (k === "plaza") {
          for (let q = 0; q < 8; q++) palms.push([cx - 28 + q * 8, cz + (q % 2 ? 22 : -22), 1.15]);
        }
      }
    // street lamps, palms, hydrants, parked cars along every block edge
    for (let i = 0; i <= 8; i++)
      for (let j = 0; j < 10; j++)
        for (const s of [-1, 1]) {
          const x = CITY.x0 + i * 90,
            z = CITY.z0 + j * 90;
          for (const o of [25, 65]) {
            lamps.push([x + s * 9.2, z + o, s > 0 ? Math.PI / 2 : -Math.PI / 2]);
            addPost(x + s * 9.2, z + o, 0.25, 1);
          }
          for (const o of [16, 45, 75])
            if (i <= 1 || i === 4) palms.push([x + s * 9.9, z + o, rr(0.9, 1.25)]);
            else if (R() < 0.5) trees.push([x + s * 10.2, z + o, rr(0.7, 1), 1]);
          if (R() < 0.4) hydrants.push([x + s * 9, z + rr(20, 70)]);
          for (let q = 0; q < 7; q++) {
            const pz = z + 17 + q * 9.5;
            if (R() < 0.3 && !(i === 0 && s < 0 && pz > -120 && pz < 10))
              parked.push([x + s * 6.7, pz, s > 0 ? Math.PI : 0]);
          }
        }
    for (let j = 0; j <= 10; j++)
      for (let i = 0; i < 8; i++)
        for (const s of [-1, 1]) {
          const x = CITY.x0 + i * 90,
            z = CITY.z0 + j * 90;
          for (const o of [25, 65]) {
            lamps.push([x + o, z + s * 9.2, s > 0 ? 0 : Math.PI]);
            addPost(x + o, z + s * 9.2, 0.25, 1);
          }
          if (j === 5) for (const o of [16, 45, 75]) palms.push([x + o, z + s * 9.9, rr(0.9, 1.25)]);
          for (let q = 0; q < 7; q++)
            if (R() < 0.22) parked.push([x + 17 + q * 9.5, z + s * 6.7, s > 0 ? Math.PI / 2 : -Math.PI / 2]);
        }
    // promenade and beach
    for (let z = -470; z < 480; z += 17) {
      palms.push([-1023 + rr(-0.5, 0.5), z, rr(1, 1.35)]);
      if (R() < 0.4) palms.push([-1038 + rr(-6, 2), z + 7, rr(0.8, 1.2)]);
    }
    for (let z = -440; z < 460; z += 8)
      for (let q = 0; q < 2; q++)
        if (R() < 0.42 && Math.abs(z - 90) > 16) umbrellas.push([rr(-1092, -1052), z + rr(-3, 3), R()]);
    decks.push({ x0: -1290, x1: -1030, z0: 78, z1: 102, y: 7 }); // the pier
    for (const q of [-1240, -1200, -1120])
      addSolid(q - 8, q + 8, q === -1200 ? 90 : 80, q === -1200 ? 101 : 88, 6.5, 13);
    // Dry Fork: one main street
    const DF = (x, z, w, d, h, s, c, o) => bld(x, z, w, d, h, s, c, { y: 24, ...o });
    const names = [];
    for (let q = 0; q < 6; q++) {
      const x = 735 + q * 48;
      if (q !== 2)
        DF(x, 640 - 24, rr(20, 30), 20, rr(5, 8), R() < 0.5 ? 5 : 1, pick(WALL), {
          neon: R() < 0.6 ? R() : -1,
          bare: 1,
        });
      if (q !== 4)
        DF(x, 640 + 24, rr(20, 30), 20, rr(5, 8), R() < 0.5 ? 5 : 1, pick(WALL), {
          neon: R() < 0.6 ? R() : -1,
          bare: 1,
        });
      if (q !== 2) signs.push([x, 29.5, 640 - 13.7, 0, 11, (R() * 40) | 0, 0]);
      if (q !== 4) signs.push([x, 29.5, 640 + 13.7, Math.PI, 11, (R() * 40) | 0, 0]);
    }
    for (let q = 0; q < 9; q++) {
      const x = 725 + q * 36,
        z = q % 2 ? 566 : 716,
        w = rr(11, 14),
        d = 9;
      houses.push([x, z, w, d, 3.4, q % 2 ? 1 : -1, pick(HOUSE), pick(["#a4553f", "#7c5a4a", "#5d6470"]), 24]);
      addSolid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 22, 29);
    }
    for (let x = 715; x < 1010; x += 34)
      for (const s of [-1, 1]) {
        lamps.push([x, 640 + s * 8.6, s > 0 ? 0 : Math.PI, 24]);
        addPost(x, 640 + s * 8.6, 0.25, 1);
      }
    // harbor: sheds, containers, cranes
    for (let a = 0; a < 3; a++) bld(-660 + a * 46, 872, 38, 24, 9, 3, pick(["#8c9aa0", "#a88f78"]), { y: 4.4 });
    for (let a = 0; a < 30; a++) {
      const x = -770 + (a % 6) * 13.4 + 30,
        z = 790 + ((a / 6) | 0) * 6.6 - 20,
        n = 1 + ((R() * 3) | 0);
      for (let q = 0; q < n; q++)
        boxes.push([
          x,
          4.4 + q * 2.6,
          z,
          12.2,
          2.6,
          2.5,
          pick(["#c4513d", "#2f6f8f", "#d99a3a", "#4d7f5a", "#8a4a6a", "#c9c4b8"]),
        ]);
      addSolid(x - 6.1, x + 6.1, z - 1.3, z + 1.3, 4, 4.4 + n * 2.6);
    }
    decks.push({ x0: -868, x1: -736, z0: 922, z1: 928, y: 3.4 }, { x0: -868, x1: -736, z0: 947, z1: 953, y: 3.4 });
    // island villas, farm buildings, airstrip hangars
    for (const [x, z] of [
      [-1405, 1010],
      [-1455, 1000],
      [-1390, 955],
      [-1450, 945],
    ]) {
      const y = terr(x, z);
      bld(x, z, 24, 16, 8, 2, "#f4efe6", { y: y - 1, neon: R(), bare: 1 });
      pools.push([x + 17, z, 8, 12, y + 0.12]);
    }
    const gy = terr(730, -770);
    bld(735, -772, 34, 16, 7, 3, "#e8e4da", { y: gy - 0.5, bare: 1 });
    signs.push([735, gy + 5.4, -763.7, 0, 14, 42, 0]);
    bld(1395, 1300, 40, 30, 12, 3, "#c9c2b0", { y: 14, bare: 1 });
    bld(1395, 1345, 40, 30, 12, 3, "#b0b7b9", { y: 14, bare: 1 });
    // highway lamps near junctions, roadside signs and billboards
    for (const e of edges)
      if (e.kind === "hwy" || e.kind === "bridge")
        for (let i = 12; i < e.n - 6; i += e.kind === "bridge" ? 7 : 26) {
          const dx = e.X[i + 1] - e.X[i],
            dz = e.Z[i + 1] - e.Z[i],
            l = hyp(dx, dz),
            s = ((i / 7) | 0) % 2 ? 1 : -1,
            o = e.w / 2 + (e.kind === "bridge" ? 0.2 : 1.6),
            x = e.X[i] + (dz / l) * o * s,
            z = e.Z[i] - (dx / l) * o * s;
          if (e.kind === "bridge" || i < 44 || i > e.n - 44) {
            lamps.push([
              x,
              z,
              Math.atan2(-dz * s, dx * s) + Math.PI / 2 + Math.PI / 2,
              e.kind === "bridge" ? e.Y[i] : terr(x, z),
            ]);
            if (e.kind !== "bridge") addPost(x, z, 0.25, 1);
          } else if (R() < 0.32) {
            const q = e.w / 2 + 11,
              bx = e.X[i] + (dz / l) * q * s,
              bz = e.Z[i] - (dx / l) * q * s,
              by = terr(bx, bz);
            if (by > 1) {
              signs.push([bx, by + 8.4, bz, Math.atan2(-dx, -dz) + s * 0.35, 13, 43 + ((R() * 9) | 0), 3]);
              addPost(bx, bz, 0.5, 1);
            }
          }
        }
  }
  // ---- the wind farm, the wires, the sun rows
  const turbines = [],
    pylons = [],
    panels = [];
  function energy() {
    for (const [x, z] of [
      [640, -860],
      [760, -900],
      [850, -1000],
      [985, -1030],
      [1110, -1010],
      [1240, -950],
      [1350, -880],
      [1400, -740],
      [1360, -590],
      [1230, -530],
      [1090, -450],
      [960, -480],
      [830, -500],
      [720, -610],
      [900, -700],
      [1010, -620],
      [1130, -660],
      [1050, -790],
      [930, -860],
      [1200, -790],
      [1160, -860],
      [790, -720],
    ]) {
      const r = roadNear(x, z);
      turbines.push({ x, z, y: terr(x, z), k: 0.92 + R() * 0.14, ph: R() * TAU });
      addSolid(x - 2.6, x + 2.6, z - 2.6, z + 2.6, terr(x, z) - 2, terr(x, z) + 84);
    }
    const L = [
      [668, -745],
      [590, -600],
      [600, -440],
      [590, -280],
      [560, -110],
      [500, 20],
      [380, 170],
      [230, 90],
      [90, 120],
      [-50, 120],
      [-170, 90],
      [-262, 60],
    ];
    let t = 0;
    for (let i = 0; i < L.length; i++) {
      const a = L[Math.max(0, i - 1)],
        b = L[Math.min(L.length - 1, i + 1)];
      pylons.push([L[i][0], terr(...L[i]), L[i][1], Math.atan2(b[0] - a[0], b[1] - a[1])]);
      addPost(L[i][0], L[i][1], 2.2, 1);
    }
    for (let a = 0; a < 14; a++)
      for (let b = 0; b < 9; b++) {
        const x = 1130 + a * 17,
          z = 560 + b * 11 - 20;
        if (roadNear(x, z)?.d < 14) continue;
        panels.push([x, terr(x, z) + 1.7, z]);
        if (!(a % 2)) addSolid(x - 7.5, x + 7.5, z - 1.4, z + 1.4, 0, terr(x, z) + 2.4);
      }
  }
  // stunt ramps: x,z,heading,length,height
  const RAMPS = [
    [1210, 240, -0.72, 16, 5.2],
    [900, 1320, 1.57, 14, 4.4],
    [1240, 1230, 0, 14, 4.4],
    [250, 150, 1.2, 14, 4.6],
    [-715, 840, -1.57, 12, 4],
    [-1034, -300, 0, 12, 3.6],
    [560, -330, 0.2, 13, 4.2],
    [-120, 1090, 0.9, 14, 4.8],
  ];
  const ramp = (x, z) => {
    let h = -1e9;
    for (const [a, b, r, l, t] of RAMPS) {
      const dx = x - a,
        dz = z - b,
        f = dx * Math.sin(r) + dz * Math.cos(r),
        s = dx * Math.cos(r) - dz * Math.sin(r);
      if (f > -l / 2 && f < l / 2 && Math.abs(s) < 3)
        h = Math.max(h, ground(a - (Math.sin(r) * l) / 2, b - (Math.cos(r) * l) / 2) + t * (f / l + 0.5) ** 1.5);
    }
    return h;
  };
  // pinwheels to find
  const PINS = [
    [-1284, 90],
    [-1420, 1000],
    [-1330, -1478],
    [130, -1175],
    [985, -1010],
    [1395, 1322],
    [850, 655],
    [-695, -45],
    [-1070, -390],
    [-300, 470],
    [40, 46],
    [1340, 120],
    [1560, 620],
    [-600, 900],
    [-1060, 455],
    [250, 1290],
    [-60, -900],
    [-480, -400],
    [700, 1120],
    [1150, 1500],
    [-950, -1380],
    [420, 150],
    [-745, 135],
    [1100, -740],
  ];
  // biome: 0 grass hills, 1 desert, 2 sand, 3 rock, 4 salt, 5 mesa top scrub
  const biome = (x, z, y) => {
    const d = x - coastX(z);
    if (hyp((x - 1150) / 500, (z - 1340) / 320) < 0.98) return 4;
    if ((y < 4.6 && d < 120) || (d < 98 && Math.abs(z) < 600) || (hyp(x - ISLE.x, z - ISLE.z) < ISLE.r * 1.2 && y < 5))
      return 2;
    return x + 60 * Math.sin(z * 0.006) > 230 ? 1 : 0;
  };
  const build = () => {
    carve();
    town();
    energy();
  };
  // ---- routes over the graph
  const SWITCH = [
      [-246, 72],
      [396, 152],
      [1062, 622],
    ],
    PADS = [
      [-690, 664],
      [1352, 1296],
    ],
    DOCK = [
      [-866, 925, -1.6],
      [-866, 950, -1.6],
      [-1240, 106, -1.6],
    ];
  const nearestNode = (x, z) => {
    let b = 0,
      bd = 1e9;
    nodes.forEach((n, i) => {
      const d = hyp(n.x - x, n.z - z);
      if (d < bd) {
        bd = d;
        b = i;
      }
    });
    return b;
  };
  const route = (x, z, tx, tz) => {
    const s = roadSnap(x, z),
      t = roadSnap(tx, tz);
    if (!s || !t) return null;
    const dist = new Float64Array(nodes.length).fill(1e9),
      prev = new Int32Array(nodes.length).fill(-1),
      pe = new Int32Array(nodes.length).fill(-1),
      done = new Uint8Array(nodes.length);
    const se = s.e,
      te = t.e;
    if (se === te) {
      return poly(se, s.s, t.s);
    }
    dist[se.a] = s.s;
    dist[se.b] = se.len - s.s;
    for (;;) {
      let u = -1,
        b = 1e9;
      for (let i = 0; i < nodes.length; i++)
        if (!done[i] && dist[i] < b) {
          b = dist[i];
          u = i;
        }
      if (u < 0) break;
      done[u] = 1;
      for (const q of nodes[u].e) {
        const e = edges[q],
          v = e.a === u ? e.b : e.a,
          c = dist[u] + e.len * (e.kind === "dirt" ? 1.35 : e.kind === "city" ? 1.2 : 1);
        if (c < dist[v]) {
          dist[v] = c;
          prev[v] = u;
          pe[v] = q;
        }
      }
    }
    const viaA = dist[te.a] + t.s,
      viaB = dist[te.b] + te.len - t.s;
    let v = viaA < viaB ? te.a : te.b;
    const out = [poly(te, v === te.a ? 0 : te.len, t.s)];
    while (prev[v] >= 0) {
      const e = edges[pe[v]],
        u = prev[v];
      out.unshift(e.a === u && e.b === v ? poly(e, 0, e.len) : poly(e, e.len, 0));
      v = u;
    }
    out.unshift(poly(se, s.s, v === se.a ? 0 : se.len));
    return out.flat();
  };
  const poly = (e, s0, s1) => {
    const o = [],
      k = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 12));
    for (let i = 0; i <= k; i++) {
      const s = lerp(s0, s1, i / k) / e.ds,
        q = Math.min(e.n - 1, s | 0),
        u = s - q;
      o.push([lerp(e.X[q], e.X[q + 1], u), lerp(e.Z[q], e.Z[q + 1], u), lerp(e.Y[q], e.Y[q + 1], u)]);
    }
    return o;
  };
  const roadSnap = (x, z) => {
    let b = null,
      bd = 1e9;
    for (const e of edges) {
      const m = [(e.X[0] + e.X[e.n]) / 2, (e.Z[0] + e.Z[e.n]) / 2];
      if (hyp(m[0] - x, m[1] - z) - e.len > bd) continue;
      const st = e.kind === "city" ? 1 : 2;
      for (let i = 0; i <= e.n; i += st) {
        const d = hyp(e.X[i] - x, e.Z[i] - z);
        if (d < bd) {
          bd = d;
          b = { e, s: i * e.ds };
        }
      }
    }
    return b;
  };
  const G = { J1, DW, DE, FLT, CAPE, DAM, GATE, HARB, ISL, SCO, AIR };
  return {
    SWITCH,
    PADS,
    DOCK,
    HALF,
    N,
    CS,
    CITY,
    LAKE,
    ISLE,
    H,
    D,
    RW,
    bakeRow,
    build,
    terr,
    ground,
    ramp,
    RAMPS,
    waterAt,
    roadNear,
    roadSnap,
    route,
    nodes,
    edges,
    G,
    HQ,
    decks,
    solids,
    solidsAt,
    posts,
    postsNear,
    addPost,
    addSolid,
    B,
    lamps,
    palms,
    trees,
    signs,
    roofs,
    ac,
    hydrants,
    umbrellas,
    parked,
    blocks,
    houses,
    boxes,
    pools,
    turbines,
    pylons,
    panels,
    PINS,
    biome,
    coastX,
    fbm,
    vn,
    inCity,
    md,
    gn,
    zone,
    CK,
  };
})();
if (typeof module !== "undefined") module.exports = { MAP, clamp, lerp, sm, rngOf, TAU };
