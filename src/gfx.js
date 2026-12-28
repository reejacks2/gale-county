// Gale County: everything you look at. Three.js, custom sky, sea, streets, facades and glow.
const GFX = (() => {
  const T = THREE,
    V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
    C = (h) => new T.Color(h),
    R = rngOf(7),
    RR = (a, b) => a + (b - a) * R(),
    M = MAP,
    CY = M.CITY;
  let rn,
    sc,
    cam,
    W = 2,
    H = 1,
    Q = 0,
    rt,
    b1,
    b2,
    rrt,
    rcam,
    fsq,
    fcam,
    mComp,
    mBright,
    mBlur,
    mRays,
    b3,
    sun,
    hemi,
    spot,
    sky,
    ocean,
    lake,
    grass,
    rain,
    turb,
    ferris,
    beam,
    balloons = [],
    airship,
    screenM,
    glow,
    decal,
    lampPts,
    ppl;
  const U = {
    uT: { value: 0 },
    uTop: { value: C("#000") },
    uMid: { value: C("#000") },
    uHor: { value: C("#000") },
    uSun: { value: V(0, 1, 0) },
    uSunC: { value: C("#fff") },
    uSunA: { value: 0 },
    uMoon: { value: V(0, 1, 0) },
    uMoonA: { value: 0 },
    uNight: { value: 0 },
    uLit: { value: 0 },
    uFlash: { value: 0 },
    uStorm: { value: 0 },
    uWet: { value: 0 },
    uPow: { value: 1 },
    uFog: { value: 0.0003 },
    uNoise: { value: null },
    uH: { value: null },
    uMask: { value: null },
    uRefl: { value: null },
    uRVP: { value: new T.Matrix4() },
    uRY: { value: -99 },
    uWind: { value: 1 },
  };
  const UD =
    "uniform float uT,uSunA,uMoonA,uNight,uLit,uFlash,uStorm,uWet,uPow,uFog,uRY,uWind;uniform vec3 uTop,uMid,uHor,uSun,uSunC,uMoon;uniform sampler2D uNoise,uH,uMask,uRefl;uniform mat4 uRVP;\n";
  const FN =
    UD +
    `float n2(vec2 p){return texture2D(uNoise,p).r;}float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 skyBase(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uMid,smoothstep(0.,.23,y));c=mix(c,uTop,smoothstep(.12,.72,y));float s=max(dot(d,uSun),0.);c+=uSunC*uSunA*(pow(s,6.)*.2+pow(s,48.)*.5)*(1.-uStorm*.8);float m=max(dot(d,uMoon),0.);c+=vec3(.4,.5,.9)*uMoonA*(pow(m,18.)*.05+pow(m,200.)*.2);return c+vec3(.6,.6,1.)*uFlash*(.3+.4*exp(-y*5.));}
vec3 fogIt(vec3 c,vec3 w){vec3 v=w-cameraPosition;float D=length(v);v/=D;float f=1.-exp(-pow(D*uFog*(.5+.5*exp(-max(w.y,0.)*.007)),1.3));return mix(c,skyBase(vec3(v.x,max(v.y,.012),v.z)),f);}
vec3 lampAt(vec3 p){if(uNight<.02||p.x<${CY.x0 - 24}.||p.x>${CY.x1 + 24}.||p.z<${CY.z0 - 24}.||p.z>${CY.z1 + 24}.)return vec3(0.);vec2 q=vec2(p.x-(${CY.x0}.),p.z-(${CY.z0}.)),m=mod(q,90.),a=abs(mod(q+45.,90.)-45.);float h=13.-p.y;h=h*h*.8+6.;vec2 e=min(abs(m-25.),abs(m-65.));vec2 A=vec2(a.x-6.4,e.y),B=vec2(a.y-6.4,e.x);float i=42./(dot(A,A)+h)+42./(dot(B,B)+h);return vec3(1.,.66,.36)*i*uNight*uPow*step(p.y,14.5);}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
vec3 mirror(vec3 w,vec2 o){vec4 q=uRVP*vec4(w,1.);return texture2D(uRefl,q.xy/q.w*.5+.5+o).rgb;}
`;
  let uid = 0;
  // every lit surface goes through here, so all of it shares one fog, one set of street lamps and one sky
  const mat = (type, params, o = {}) => {
    const m = new T[type](params),
      k = "g" + uid++;
    m.fog = false;
    m.customProgramCacheKey = () => k;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, o.u || {});
      const R = (k, a, b) => {
        s[k] = s[k].replace(a, () => b);
      };
      R("vertexShader", "#include <common>", "#include <common>\nvarying vec3 vW,vN;" + UD + (o.vp || ""));
      R("vertexShader", "#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n" + (o.vn || ""));
      R("vertexShader", "#include <begin_vertex>", "#include <begin_vertex>\n" + (o.vb || ""));
      R(
        "vertexShader",
        "#include <project_vertex>",
        "vec4 wq=vec4(transformed,1.);vec3 nq=objectNormal;\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;nq=mat3(instanceMatrix)*nq;\n#endif\nwq=modelMatrix*wq;vW=wq.xyz;vN=mat3(modelMatrix)*nq;" +
          (o.vw || "") +
          "\n#include <project_vertex>",
      );
      R("fragmentShader", "#include <common>", "#include <common>\nvarying vec3 vW,vN;" + FN + (o.fp || ""));
      R(
        "fragmentShader",
        "#include <color_fragment>",
        "#include <color_fragment>\nvec3 em=vec3(0.);vec3 wn=normalize(vN);vec3 wv=normalize(vW-cameraPosition);\n" +
          (o.fc || ""),
      );
      if (o.fn) R("fragmentShader", "#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + o.fn);
      R(
        "fragmentShader",
        "#include <opaque_fragment>",
        (o.fo || "") + "\noutgoingLight+=diffuseColor.rgb*lampAt(vW)*(.55+.45*wn.y)+em;\n#include <opaque_fragment>",
      );
      R("fragmentShader", "#include <fog_fragment>", "gl_FragColor.rgb=fogIt(gl_FragColor.rgb,vW);");
    };
    return m;
  };
  const glowMat = (o) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      ...o,
      uniforms: { ...U, ...(o.uniforms || {}) },
    });
  // ---- geometry helpers
  const merge = (a) => {
    const p = [],
      n = [],
      c = [],
      q = new T.Color();
    for (let [g, col, m] of a) {
      g = g.index ? g.toNonIndexed() : g.clone();
      if (m) g.applyMatrix4(m);
      const P = g.attributes.position,
        N = g.attributes.normal;
      q.set(col || "#fff");
      for (let i = 0; i < P.count; i++) {
        p.push(P.getX(i), P.getY(i), P.getZ(i));
        n.push(N.getX(i), N.getY(i), N.getZ(i));
        c.push(q.r, q.g, q.b);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    return g;
  };
  const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
    new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), V(sx, sy, sz));
  const box = (x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) => [new T.BoxGeometry(w, h, d), c, M4(x, y, z, rx, ry, rz)],
    cyl = (x, y, z, r1, r2, h, c, s = 10, rx = 0, rz = 0, ry = 0) => [
      new T.CylinderGeometry(r1, r2, h, s),
      c,
      M4(x, y, z, rx, ry, rz),
    ],
    beamB = (x1, y1, z1, x2, y2, z2, w, c) => {
      const a = V(x1, y1, z1),
        b = V(x2, y2, z2),
        d = b.clone().sub(a),
        l = d.length();
      return [
        new T.BoxGeometry(w, l, w),
        c,
        new T.Matrix4().compose(
          a.add(b).multiplyScalar(0.5),
          new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
          V(1, 1, 1),
        ),
      ];
    };
  const inst = (g, m, n, o = {}) => {
    const q = new T.InstancedMesh(g, m, n);
    q.frustumCulled = false;
    q.castShadow = !!o.cast;
    q.receiveShadow = o.recv !== false;
    if (o.dyn) q.instanceMatrix.setUsage(T.DynamicDrawUsage);
    sc.add(q);
    if (o.refl) q.layers.enable(1);
    return q;
  };
  const setM = (q, i, x, y, z, r = 0, s = 1, sy = s, sz = s) => {
    const e = q.instanceMatrix.array,
      k = i * 16,
      c = Math.cos(r),
      n = Math.sin(r);
    e[k] = c * s;
    e[k + 1] = 0;
    e[k + 2] = -n * s;
    e[k + 3] = 0;
    e[k + 4] = 0;
    e[k + 5] = sy;
    e[k + 6] = 0;
    e[k + 7] = 0;
    e[k + 8] = n * sz;
    e[k + 9] = 0;
    e[k + 10] = c * sz;
    e[k + 11] = 0;
    e[k + 12] = x;
    e[k + 13] = y;
    e[k + 14] = z;
    e[k + 15] = 1;
  };
  const sprite = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d"),
      d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, "rgba(255,255,255,1)");
    d.addColorStop(0.18, "rgba(255,255,255,.6)");
    d.addColorStop(0.45, "rgba(255,255,255,.14)");
    d.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = d;
    g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  const noiseTex = () => {
    const n = 256,
      d = new Uint8Array(n * n * 4),
      g = [];
    for (let o = 0; o < 5; o++) {
      const s = 8 << o,
        a = new Float32Array(s * s);
      for (let i = 0; i < a.length; i++) a[i] = R();
      g.push([s, a]);
    }
    const f3 = (x) => x * x * (3 - 2 * x);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let v = 0,
          w = 0.5;
        for (const [s, a] of g) {
          const u = (x / n) * s,
            q = (y / n) * s,
            i = u | 0,
            j = q | 0,
            f = f3(u - i),
            k = f3(q - j);
          v +=
            w *
            lerp(
              lerp(a[j * s + i], a[j * s + ((i + 1) % s)], f),
              lerp(a[((j + 1) % s) * s + i], a[((j + 1) % s) * s + ((i + 1) % s)], f),
              k,
            );
          w *= 0.5;
        }
        const o = (y * n + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = clamp(v * 1.03, 0, 1) * 255;
        d[o + 3] = 255;
      }
    const t = new T.DataTexture(d, n, n);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  // ---- fields: thousands of plants and props, near ones detailed, far ones simple, wild ones grown on demand
  const fields = [];
  const Field = (
    hi,
    lo,
    m,
    { n = 400, far = 600, near = 120, nl = 1200, gen = null, cast = true, color = false, ml = m } = {},
  ) => {
    const a = inst(hi, m, n, { cast, dyn: 1 }),
      b = lo ? inst(lo, ml, nl, { dyn: 1 }) : null,
      cells = new Map(),
      f = {
        a,
        b,
        add(x, y, z, r, s, c = null, sy = 1) {
          const k = M.CK(x, z);
          let q = cells.get(k);
          if (!q) cells.set(k, (q = []));
          q.push([x, y, z, r, s, c, sy]);
        },
        seen: new Set(),
        update(cx, cz) {
          let i = 0,
            j = 0;
          const rr = lo ? far : near,
            I0 = Math.floor((cx - rr + 2100) / 50),
            I1 = Math.floor((cx + rr + 2100) / 50),
            J0 = Math.floor((cz - rr + 2100) / 50),
            J1 = Math.floor((cz + rr + 2100) / 50);
          for (let u = I0; u <= I1; u++)
            for (let v = J0; v <= J1; v++) {
              if (u < 0 || v < 0 || u > 83 || v > 83) continue;
              const dx = Math.max(0, Math.abs(u * 50 - 2075 - cx) - 25),
                dz = Math.max(0, Math.abs(v * 50 - 2075 - cz) - 25);
              if (dx * dx + dz * dz > rr * rr) continue;
              const k = (u << 8) | v;
              if (gen && !f.seen.has(k)) {
                f.seen.add(k);
                gen(f, u * 50 - 2100, v * 50 - 2100);
              }
              const q = cells.get(k);
              if (!q) continue;
              for (const t of q) {
                const d = (t[0] - cx) ** 2 + (t[2] - cz) ** 2;
                if (d < near * near) {
                  if (i < n) {
                    setM(a, i, t[0], t[1], t[2], t[3], t[4], t[4] * t[6]);
                    if (color) a.setColorAt(i, cc.set(t[5]));
                    i++;
                  }
                } else if (b && d < far * far && j < nl) {
                  setM(b, j, t[0], t[1], t[2], t[3], t[4], t[4] * t[6]);
                  if (color) b.setColorAt(j, cc.set(t[5]));
                  j++;
                }
              }
            }
          a.count = i;
          a.instanceMatrix.needsUpdate = true;
          if (color && a.instanceColor) a.instanceColor.needsUpdate = true;
          if (b) {
            b.count = j;
            b.instanceMatrix.needsUpdate = true;
            if (color && b.instanceColor) b.instanceColor.needsUpdate = true;
          }
        },
      };
    const cc = new T.Color();
    fields.push(f);
    return f;
  };
  // ---- terrain in chunks with four levels of detail
  const chunks = [];
  let tmat;
  const CH = 50,
    NC = 16,
    STEP = [1, 2, 5, 10],
    idx = [];
  const PALC = {
      0: ["#5f7a3a", "#7f8d48"],
      1: ["#9c5432", "#bd7b4e"],
      2: ["#e2cba0", "#efdcb6"],
      4: ["#ded8cc", "#efece4"],
      5: ["#8f5533", "#867046"],
    },
    ROCK = C("#8a5a48"),
    ROCKG = C("#7b7a6c");
  for (const k in PALC) PALC[k] = PALC[k].map(C);
  const chunkGeo = (ci, cj, l) => {
    const s = STEP[l],
      m = CH / s,
      k = m + 3,
      P = new Float32Array(k * k * 3),
      N = new Float32Array(k * k * 3),
      A = new Float32Array(k * k * 3),
      c = new T.Color(),
      n = M.N;
    for (let b = 0; b < k; b++)
      for (let a = 0; a < k; a++) {
        const ea = clamp(a - 1, 0, m),
          eb = clamp(b - 1, 0, m),
          i = ci * CH + ea * s,
          j = cj * CH + eb * s,
          q = j * n + i,
          x = -2000 + i * 5,
          z = -2000 + j * 5,
          sk = a === 0 || b === 0 || a === k - 1 || b === k - 1,
          o = (b * k + a) * 3;
        let y = M.H[q];
        const i0 = Math.max(0, i - 1),
          i1 = Math.min(n - 1, i + 1),
          j0 = Math.max(0, j - 1),
          j1 = Math.min(n - 1, j + 1),
          nx = (M.H[j * n + i0] - M.H[j * n + i1]) / ((i1 - i0) * 5),
          nz = (M.H[j0 * n + i] - M.H[j1 * n + i]) / ((j1 - j0) * 5),
          L = 1 / Math.hypot(nx, 1, nz);
        const by = M.biome(x, z, y),
          pc = PALC[by],
          f = M.fbm(x * 0.03, z * 0.03);
        c.copy(pc[0]).lerp(pc[1], clamp((f - 0.25) * 2, 0, 1));
        if (by === 0 && x > 120) c.lerp(PALC[1][0], clamp((x - 120) / 140 + f - 0.5, 0, 1));
        if (by !== 2 && by !== 4) c.lerp(by === 0 ? ROCKG : ROCK, sm(0.86, 0.62, L));
        if (by === 0 && y > 150) c.lerp(ROCKG, sm(150, 230, y));
        if (l && M.D[q] < M.RW[q] / 2 + 9 && M.D[q] < 60) y -= l * 1.1;
        if (x > CY.x0 - 7 && x < CY.x1 + 7 && z > CY.z0 - 7 && z < CY.z1 + 7) y -= 1.4;
        if (sk) y -= l ? 12 : 5;
        P[o] = x;
        P[o + 1] = y;
        P[o + 2] = z;
        N[o] = nx * L;
        N[o + 1] = L;
        N[o + 2] = nz * L;
        A[o] = c.r;
        A[o + 1] = c.g;
        A[o + 2] = c.b;
      }
    if (!idx[l]) {
      const I = [];
      for (let b = 0; b < k - 1; b++)
        for (let a = 0; a < k - 1; a++) {
          const q = b * k + a;
          I.push(q, q + k, q + 1, q + 1, q + k, q + k + 1);
        }
      idx[l] = new T.BufferAttribute(new Uint16Array(I), 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(P, 3));
    g.setAttribute("normal", new T.BufferAttribute(N, 3));
    g.setAttribute("color", new T.BufferAttribute(A, 3));
    g.setIndex(idx[l]);
    g.computeBoundingSphere();
    return g;
  };
  const terrainUpdate = (x, z, budget = 2) => {
    for (const c of chunks) {
      const d = Math.hypot(Math.max(0, Math.abs(x - c.x) - 125), Math.max(0, Math.abs(z - c.z) - 125)),
        k = Q > 1 ? 0.6 : 1,
        l = d < 170 * k ? 0 : d < 520 * k ? 1 : d < 1300 * k ? 2 : 3;
      if (c.l !== l) {
        if (!c.g[l]) {
          if (budget <= 0 && c.l >= 0) continue;
          budget--;
          c.g[l] = chunkGeo(c.i, c.j, l);
        }
        c.m.geometry = c.g[l];
        c.l = l;
      }
    }
  };
  // ---- signs: one atlas of invented shops, hotels and billboards
  const NAMES = [
      "Tidewater Records",
      "Halcyon Hotel",
      "The Sandpiper",
      "Coral Court",
      "Velvet Hour",
      "Tres Olas",
      "Hotel Marisol",
      "Blue Hour Bar",
      "Palmetto Inn",
      "Sodium Club",
      "The Conch",
      "Hotel Verano",
      "Low Tide Lounge",
      "Casa Lumbre",
      "The Flamenco",
      "Sea Glass Suites",
      "Neon Heron",
      "Club Undertow",
      "Hotel Alcyone",
      "The Seabright",
      "Nopal Grill",
      "Sunday Donuts",
      "Lucky Volt Arcade",
      "Pelican Pawn",
      "Kite & Company",
      "Ohm Electric",
      "Gale Gym",
      "Moon Taxi",
      "Basis Point Bank",
      "Dune Buggies",
      "Little Osaka",
      "Fogcutter Coffee",
      "Pinwheel Toys",
      "Red Clay Tacos",
      "Night Laundry",
      "Saltbox Bakery",
      "Harbor Tool",
      "Mesa Vinyl",
      "Third Rail Tattoo",
      "Orchid Karaoke",
      "GALE COUNTY PATROL",
      "SECOND COAT",
      "RED MESA WIND",
    ],
    BOARDS = [
      ["#0f5c3e", "#fff", "Dry Fork", "next exit"],
      ["#ff6b5b", "#1d1230", "Sunday Donuts", "Open when you are"],
      ["#152a5c", "#ffd23f", "Pelican Key", "Cross over"],
      ["#f2e6cf", "#8c2f1f", "Red Mesa Wind", "We work the night shift"],
      ["#0c0f1f", "#7fe3ff", "Meridian Trading", "We see both sides"],
      ["#ffd23f", "#1d1230", "Moon Taxi", "No surge. Ever."],
      ["#e85d9e", "#fff", "Club Undertow", "Get pulled in"],
      ["#dfe9ec", "#173a4a", "Salt Flat Speed Week", "Bring a helmet"],
      ["#2c1b3d", "#ffb35c", "Lucky Volt Arcade", "One more game"],
    ];
  const atlas = () => {
    const c = document.createElement("canvas");
    c.width = c.height = 2048;
    const g = c.getContext("2d");
    g.fillStyle = "#07060d";
    g.fillRect(0, 0, 2048, 2048);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const cols = ["#ff5fa8", "#54e6ff", "#ffd35a", "#8dffb0", "#ff7a4d", "#c79bff", "#ff4d5e", "#7fb4ff"],
      F = ['600 78px "Big Shoulders Display"', '400 74px "Yellowtail"', '700 66px "Barlow Condensed"'];
    NAMES.forEach((s, i) => {
      const x = (i % 4) * 512,
        y = (i >> 2) * 128,
        col = i >= 40 ? "#ffffff" : cols[(i * 5 + 3) % 8];
      g.save();
      g.beginPath();
      g.rect(x + 2, y + 2, 508, 124);
      g.clip();
      g.fillStyle = i === 40 ? "#123a7a" : i === 41 ? "#5a1640" : i === 42 ? "#7a2418" : "#0b0914";
      g.fillRect(x, y, 512, 128);
      g.font = i >= 40 ? F[0] : F[i % 3];
      g.shadowColor = col;
      g.shadowBlur = i >= 40 ? 0 : 16;
      g.fillStyle = col;
      const w = g.measureText(s).width;
      g.translate(x + 256, y + 66);
      if (w > 460) g.scale(460 / w, 1);
      g.fillText(s, 0, 0);
      g.shadowBlur = 0;
      g.globalAlpha = 0.75;
      g.fillStyle = "#fff";
      if (i < 40) g.fillText(s, 0, 0);
      g.restore();
      if (i < 40) {
        g.strokeStyle = col;
        g.lineWidth = 3;
        g.globalAlpha = 0.8;
        g.strokeRect(x + 9, y + 9, 494, 110);
        g.globalAlpha = 1;
      }
    });
    BOARDS.forEach(([a, b, s, t], k) => {
      const i = 43 + k,
        x = (i % 4) * 512,
        y = (i >> 2) * 128;
      g.fillStyle = a;
      g.fillRect(x, y, 512, 128);
      g.fillStyle = b;
      g.font = '800 62px "Big Shoulders Display"';
      g.fillText(s, x + 256, y + 48, 480);
      g.font = '600 34px "Barlow Condensed"';
      g.fillText(t, x + 256, y + 98, 480);
    });
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  // ---- shared shader pieces for asphalt
  const ASPH = `float ln(float d,float w){float f=fwidth(d)+.001;return 1.-smoothstep(w,w+f*1.3,abs(d));}
vec3 asphalt(vec2 p){float a=n2(p*.031),b=n2(p*.23),c=n2(p*.9);return vec3(.052,.052,.06)*(.62+a*.5+b*.35)*(.8+c*.4);}
void gloss(vec3 w,float k,inout vec3 em,vec3 v){float pud=smoothstep(.42,.72,n2(w.xz*.021)*.6+n2(w.xz*.07)*.4+uWet*.32-.02);float g=k*mix(.1+.16*uNight,1.,uWet*(.45+.55*pud)+pud*.22*uNight);float fr=.06+.94*pow(1.-clamp(-v.y,0.,1.),4.);vec2 o=(vec2(n2(w.xz*.35),n2(w.zx*.31+.4))-.5)*mix(.05,.012,uWet*pud);vec3 r=uRY>5.?mirror(w,o):skyBase(reflect(v,vec3(0.,1.,0.)));em+=r*g*fr;}`;
  // ---- build, in steps so the loading bar can move
  async function build(canvas, step) {
    rn = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
    rn.outputColorSpace = T.LinearSRGBColorSpace;
    rn.shadowMap.enabled = true;
    rn.shadowMap.type = T.PCFShadowMap;
    rn.shadowMap.autoUpdate = false;
    rn.info.autoReset = false;
    sc = new T.Scene();
    cam = new T.PerspectiveCamera(62, 2, 0.25, 7000);
    U.uNoise.value = noiseTex();
    await step(0.04, "Raising the mountains");
    for (let j = 0; j < M.N; j++) {
      M.bakeRow(j);
      if (j % 160 === 159) await step(0.04 + (0.26 * j) / M.N);
    }
    await step(0.3, "Paving 31 kilometers of road");
    M.build();
    // height and plant masks as textures, for the sea and the grass
    {
      const n = M.N,
        h = new Uint16Array(n * n),
        k = new Uint8Array(n * n * 4);
      for (let q = 0; q < n * n; q++) {
        h[q] = T.DataUtils.toHalfFloat(M.H[q]);
        const x = -2000 + (q % n) * 5,
          z = -2000 + ((q / n) | 0) * 5,
          y = M.H[q],
          b = M.biome(x, z, y),
          sl = Math.abs(M.H[q] - (M.H[q + 1] ?? y)) + Math.abs(y - (M.H[q + n] ?? y));
        let g = b === 0 ? 1 : b === 1 ? 0.34 : b === 5 ? 0.55 : 0;
        if (M.D[q] < M.RW[q] / 2 + 4 || M.inCity(x, z, 14) || y < 2.6 || sl > 5.5 || y < M.waterAt(x, z) + 1) g = 0;
        k[q * 4] = g * 255;
        k[q * 4 + 1] = b === 0 ? clamp((x - 60) / 260, 0, 1) * 255 : 255;
        k[q * 4 + 3] = 255;
      }
      const f = (d, fm, ty) => {
        const t = new T.DataTexture(d, n, n, fm, ty);
        t.magFilter = t.minFilter = T.LinearFilter;
        t.needsUpdate = true;
        return t;
      };
      U.uH.value = f(h, T.RedFormat, T.HalfFloatType);
      U.uMask.value = f(k, T.RGBAFormat, T.UnsignedByteType);
    }
    await step(0.38, "Filling the bay");
    sky = new T.Mesh(
      new T.SphereGeometry(5000, 48, 28),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: U,
        vertexShader:
          "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}",
        fragmentShader:
          FN +
          `varying vec3 d;void main(){vec3 v=normalize(d);vec3 c=skyBase(v);float y=max(v.y,0.);
 if(uNight>.02){vec2 sp=vec2(atan(v.x,-v.z),v.y);float st=0.;for(int i=0;i<2;i++){float s=i==0?150.:70.;vec2 g=sp*s,id=floor(g),f=fract(g)-.5;float r=h21(id+float(i)*17.);vec2 o=(vec2(h21(id+3.),h21(id+9.))-.5)*.7;st+=smoothstep(i==0?.1:.08,0.,length(f-o))*step(i==0?.8:.92,r)*(.5+.5*sin(uT*(1.+r*3.)+r*40.))*(i==0?.7:2.);}float mw=exp(-pow((sp.y-.42-sp.x*.25)*3.6,2.));float nb=n2(sp*vec2(.55,.9)+.1)*n2(sp*vec2(1.7,2.3));c+=uNight*(1.-uStorm)*smoothstep(.02,.2,y)*(st*(1.+mw*1.3)*vec3(.9,.95,1.1)+mw*nb*nb*vec3(1.2,1.,2.2)*1.2+mw*vec3(.03,.025,.06));}
 vec3 mr=normalize(cross(vec3(0.,1.,0.),uMoon)),mu=cross(uMoon,mr);vec2 q=vec2(dot(v,mr),dot(v,mu))/.03;float r=length(q);if(dot(v,uMoon)>0.&&r<1.){float z=sqrt(1.-r*r);float lit=smoothstep(-.05,.25,dot(vec3(q,z),normalize(vec3(-.55,.1,.75))));float cr=n2(q*.16+.3);c=mix(c,vec3(1.,.95,.85)*(.15+1.5*cr*cr)*lit+c*(1.-lit)*.85,uMoonA*smoothstep(1.,.94,r));}
 float sd=dot(v,uSun);c+=uSunC*uSunA*smoothstep(.99965,.9998,sd)*9.*(1.-uStorm);
 vec2 cp=v.xz/(y+.11);float t=uT*.0012;float a=n2(cp*.03+vec2(t,0.))*.6+n2(cp*.085-vec2(t*1.6,.0))*.28+n2(cp*.23+t)*.12;float a2=n2((cp+uSun.xz*.9)*.03+vec2(t,0.))*.6+n2((cp+uSun.xz*.5)*.085-vec2(t*1.6,.0))*.28;float lo=mix(.52,.3,uStorm);float al=smoothstep(lo,lo+.17,a)*smoothstep(.0,.09,y);float lt=clamp((a-a2)*3.2+.42,0.,1.);vec3 hi=mix(uHor*1.12,uSunC*max(uSunA,.12)*1.15,.45)+uSunC*uSunA*pow(max(sd,0.),5.)*.7;vec3 sh=mix(uMid,uTop,.35)*.72;vec3 cc=mix(sh,hi,lt*(1.-uNight*.6));cc=mix(cc,cc*.35+.02,uStorm*.75)+vec3(.8,.8,1.1)*uFlash*a;c=mix(c,cc,al*mix(.88,.98,uStorm)*smoothstep(1.2,.2,y));
 // cirrus
 float ci=n2(cp*vec2(.012,.05)+t*.4)*n2(cp*vec2(.03,.16)+.3);c+=hi*smoothstep(.2,.5,ci)*.22*smoothstep(.05,.3,y)*(1.-uStorm)*(1.-uNight);
 gl_FragColor=vec4(c,1.);}`,
      }),
    );
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    sc.add(sky);
    sun = new T.DirectionalLight("#fff", 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.18;
    sc.add(sun, sun.target);
    hemi = new T.HemisphereLight("#fff", "#444", 2);
    sc.add(hemi);
    spot = new T.SpotLight("#ffe9c4", 0, 95, 0.52, 0.7, 1.1);
    sc.add(spot, spot.target);
    for (const l of [sun, sun.target, hemi]) l.layers.enable(1);
    // terrain
    tmat = mat(
      "MeshLambertMaterial",
      { vertexColors: true },
      {
        fc: `float a=n2(vW.xz*.013),b=n2(vW.xz*.09),e=n2(vW.xz*.55);float st=1.-smoothstep(.62,.86,wn.y);float band=.5+.5*sin(vW.y*.55+a*9.);diffuseColor.rgb*=(.5+a*.55+b*.42)*(.72+e*.56);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*mix(.72,1.28,band),st);float wt=smoothstep(1.3,.1,vW.y)*step(vW.y,3.)*step(vW.x,-300.);diffuseColor.rgb*=1.-wt*.45;em+=skyBase(reflect(wv,vec3(0.,1.,0.)))*wt*.16*pow(1.-max(-wv.y,0.),3.);diffuseColor.rgb*=1.-uWet*.35;`,
        fn: `{float s=.6;vec2 p=vW.xz*.12;float a=n2(p),bx=n2(p+vec2(.012,0.)),bz=n2(p+vec2(0.,.012));vec3 g=vec3(a-bx,0.,a-bz)*3.2*s;normal=normalize(normal+(viewMatrix*vec4(g,0.)).xyz);}`,
      },
    );
    for (let i = 0; i < NC; i++)
      for (let j = 0; j < NC; j++) {
        const m = new T.Mesh(new T.BufferGeometry(), tmat);
        m.receiveShadow = true;
        const c = { i, j, x: -1875 + i * 250, z: -1875 + j * 250, g: [], l: -1, m };
        sc.add(m);
        chunks.push(c);
      }
    for (const c of chunks) {
      c.g[3] = chunkGeo(c.i, c.j, 3);
      c.m.geometry = c.g[3];
      c.l = 3;
    }
    await step(0.46, "Pouring the sea");
    // sea and lake
    const wmat = () =>
      new T.ShaderMaterial({
        transparent: true,
        uniforms: U,
        vertexShader:
          "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
        fragmentShader:
          FN +
          `varying vec3 w;void main(){vec3 e=w-cameraPosition;float D=length(e);e/=D;vec2 hu=(w.xz+2000.)/4000.*(800./801.)+.5/801.;float inm=step(0.,hu.x)*step(hu.x,1.)*step(0.,hu.y)*step(hu.y,1.);float dep=inm>.5?w.y-texture2D(uH,hu).r:17.;if(dep<-.6)discard;
 float t=uT;vec2 p=w.xz;float fa=1./(1.+D*.004);vec2 g=vec2(0.);float hh=0.;for(int i=0;i<3;i++){float s=i==0?.009:i==1?.031:.11;vec2 o=i==0?vec2(t*.012,t*.004):i==1?vec2(-t*.016,t*.02):vec2(t*.05,-t*.04);float a=n2(p*s+o),b=n2(p*s+o+vec2(.01,0.)),c=n2(p*s+o+vec2(0.,.01));float k=i==0?1.6:i==1?1.4:1.1*fa;g+=vec2(a-b,a-c)*k;hh+=a;}float swell=smoothstep(0.,6.,dep);vec3 n=normalize(vec3(g.x*(1.6+uStorm*2.),1.,g.y*(1.6+uStorm*2.)));
 vec3 r=reflect(e,n);r.y=abs(r.y)+.01;float fr=.03+.97*pow(1.-max(dot(-e,n),0.),5.);fr=min(fr,.82);vec3 lt=uMid*.55+uTop*.25+uSunC*uSunA*.42*max(uSun.y+.12,0.)+vec3(.012,.016,.03);vec3 deep=vec3(.012,.13,.22),shal=vec3(.10,.62,.58);vec3 body=mix(shal,deep,1.-exp(-max(dep,0.)*.3))*lt*(1.15+.4*(hh-1.5));vec3 sk=skyBase(normalize(r));if(uRY<1.&&uRY>-1.&&w.y<1.){vec3 m=mirror(w,n.xz*vec2(.06,.16));sk=mix(sk,m,.85);}vec3 c=mix(body,sk,fr);c+=uSunC*uSunA*(pow(max(dot(normalize(r),uSun),0.),420.)*7.+pow(max(dot(normalize(r),uSun),0.),60.)*.35)*(1.-uStorm);c+=vec3(.75,.85,1.1)*uMoonA*(pow(max(dot(normalize(r),uMoon),0.),260.)*2.2+pow(max(dot(normalize(r),uMoon),0.),40.)*.12);
 // surf: bands that roll in and break
 float nz=n2(p*.05+vec2(t*.01,0.))*.7+n2(p*.21-vec2(0.,t*.03))*.5;float wv2=dep*1.05+nz*2.2;float roll=pow(.5+.5*sin(wv2*2.1+t*.85),9.)*smoothstep(3.6,.5,dep);float edge=smoothstep(.75,.0,dep+(nz-.6)*.8+.18*sin(t*.85));float cap=smoothstep(1.02,1.2,hh*.55+uStorm*.3)*swell*fa;float fo=clamp((roll*.9+edge)*smoothstep(.35,.75,nz+.18)+cap*.5,0.,1.)*step(w.y,1.);c=mix(c,(uHor*.45+uSunC*uSunA*.55+uMid*.3+vec3(.03))*.95,fo*.85);float al=smoothstep(-.05,.9,dep)*.55+smoothstep(.5,4.,dep)*.45;al=max(al,fo*.9*smoothstep(-.5,.1,dep));gl_FragColor=vec4(fogIt(c,w),al);}`,
      });
    ocean = new T.Mesh(new T.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), wmat());
    ocean.position.set(-3300, 0, 0);
    ocean.renderOrder = 2;
    sc.add(ocean);
    lake = new T.Mesh(new T.CircleGeometry(M.LAKE.r + 14, 48).rotateX(-Math.PI / 2), wmat());
    lake.position.set(M.LAKE.x, M.LAKE.y, M.LAKE.z);
    lake.renderOrder = 2;
    sc.add(lake);
    {
      const g = new T.PlaneGeometry(9000, 9000, 1, 1).rotateX(-Math.PI / 2),
        m = new T.Mesh(
          g,
          new T.ShaderMaterial({
            uniforms: U,
            vertexShader:
              "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
            fragmentShader:
              FN +
              "varying vec3 w;void main(){gl_FragColor=vec4(fogIt(vec3(.01,.06,.09)*(uMid+uSunC*uSunA*.3),w),1.);}",
          }),
        );
      m.position.set(-3300, -17.5, 0);
      sc.add(m);
    }
    await step(0.52, "Laying out the city");
    streets();
    await step(0.6, "Raising the towers");
    buildings();
    await step(0.68, "Hanging the neon");
    signsAndLamps();
    await step(0.74, "Planting palms");
    plants();
    await step(0.82, "Bolting down the turbines");
    landmarks();
    await step(0.9, "Turning on the lights");
    post();
    terrainUpdate(-1020, 60, 99);
  }
  function streets() {
    const cityFC = `vec2 q=vW.xz-vec2(${CY.x0}.,${CY.z0}.);vec2 u=mod(q+45.,90.)-45.;vec2 a=abs(u);vec2 cell=floor(q/90.);`;
    const road = mat(
      "MeshLambertMaterial",
      { color: "#fff" },
      {
        fp: ASPH,
        fc:
          cityFC +
          `vec3 c=asphalt(vW.xz);float isX=step(a.x,8.),isZ=step(a.y,8.);float inter=isX*isZ;float L=isX>isZ?a.x:a.y,S=isX>isZ?a.y:a.x;float sg=isX>isZ?u.x:u.y,along=isX>isZ?q.y:q.x;if(inter<.5){float y2=ln(L-.16,.055);float body=smoothstep(12.8,13.2,S);c=mix(c,vec3(.62,.42,.06),y2*body*.85);c=mix(c,vec3(.6),ln(L-5.75,.05)*step(.5,fract(along/3.1))*body*.5);float cw=smoothstep(8.7,8.8,S)*smoothstep(11.7,11.6,S);c=mix(c,vec3(.68),cw*step(.45,fract(L/1.15+.1))*.8);c=mix(c,vec3(.68),ln(S-12.5,.18)*.75*step(L,5.8));float wear=exp(-pow((L-2.05)/.35,2.))+exp(-pow((L-3.75)/.35,2.));c*=1.-wear*.16;}diffuseColor.rgb=c;float mh=length(fract(vW.xz/31.)-.5)*31.;diffuseColor.rgb*=1.-.45*step(mh,.42);gloss(vW,1.,em,wv);`,
      },
    );
    const base = new T.Mesh(new T.PlaneGeometry(CY.x1 - CY.x0 + 16, CY.z1 - CY.z0 + 16).rotateX(-Math.PI / 2), road);
    base.position.set((CY.x0 + CY.x1) / 2, 6.02, (CY.z0 + CY.z1) / 2);
    base.receiveShadow = true;
    sc.add(base);
    // sidewalks and block interiors
    const KC = {
      plaza: "#b9a99a",
      deco: "#c8b49a",
      house: "#4f7a3a",
      tower: "#8d8a90",
      mid: "#7d7874",
      shed: "#6b6a68",
      park: "#4c7a38",
      station: "#7b7d84",
      spray: "#6b6a68",
      lot: "#3a3a40",
    };
    const side = mat(
      "MeshLambertMaterial",
      { vertexColors: true },
      {
        fp: ASPH,
        fc:
          cityFC +
          `vec2 b=45.-a;float e=min(a.x,a.y)-8.;vec3 wk=vec3(.42,.4,.39)*(.75+n2(vW.xz*.05)*.35+n2(vW.xz*.6)*.2);vec2 tl=fract(vW.xz/1.5);vec2 tw=fwidth(vW.xz/1.5)*1.2+.012;float gr=max(1.-smoothstep(.012,tw.x+.012,min(tl.x,1.-tl.x)),1.-smoothstep(.012,tw.y+.012,min(tl.y,1.-tl.y)));wk*=1.-gr*.3;wk=mix(wk,vec3(.5,.49,.47),1.-smoothstep(.25,.3,e));vec3 inn=diffuseColor.rgb*(.55+n2(vW.xz*.045)*.5+n2(vW.xz*.4)*.4);diffuseColor.rgb=mix(wk,inn,smoothstep(3.95,4.05,e));gloss(vW,.28*(1.-smoothstep(3.9,4.1,e)),em,wv);`,
      },
    );
    const g = [];
    for (const b of M.blocks) g.push([new T.BoxGeometry(74, 0.4, 74), KC[b.k] || "#7d7874", M4(b.cx, 6, b.cz)]);
    const sm2 = new T.Mesh(merge(g), side);
    sm2.receiveShadow = true;
    sc.add(sm2);
    // promenade
    {
      const m = mat(
        "MeshLambertMaterial",
        { color: "#fff" },
        {
          fc: `float b=n2(vW.xz*.06);vec2 p=vW.xz;float w=sin(p.y*.32)*2.;float s=step(.5,fract((p.x+w)/6.));vec3 c=mix(vec3(.78,.66,.55),vec3(.55,.2,.2),s*.55);diffuseColor.rgb=c*(.6+b*.5);`,
        },
      );
      const q = new T.Mesh(new T.BoxGeometry(17, 0.5, 1000), m);
      q.position.set(CY.x0 - 16.4, 5.98, 0);
      q.receiveShadow = true;
      sc.add(q);
      const w = new T.Mesh(new T.BoxGeometry(0.5, 1, 1000), mat("MeshLambertMaterial", { color: "#efe4d6" }));
      w.position.set(CY.x0 - 25, 6.35, 0);
      w.castShadow = w.receiveShadow = true;
      sc.add(w);
    }
    // country roads as ribbons
    const rib = (e, i0, i1, w, lift) => {
      const n = i1 - i0,
        P = [],
        N = [],
        UV = [],
        I = [];
      for (let k = 0; k <= n; k++) {
        const i = i0 + k,
          a = Math.max(0, i - 1),
          b = Math.min(e.n, i + 1),
          dx = e.X[b] - e.X[a],
          dz = e.Z[b] - e.Z[a],
          l = Math.hypot(dx, dz) || 1;
        for (const s of [-1, 1]) {
          P.push(e.X[i] + ((dz / l) * s * w) / 2, e.Y[i] + lift, e.Z[i] - ((dx / l) * s * w) / 2);
          N.push(0, 1, 0);
          UV.push((s * w) / 2, i * e.ds);
        }
        if (k < n) {
          const q = k * 2;
          I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(N, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(UV, 2));
      g.setIndex(I);
      return g;
    };
    const hw = (k) =>
        mat(
          "MeshLambertMaterial",
          { color: "#fff", side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 },
          {
            vp: "attribute vec2 uv2;varying vec2 vR;",
            vb: "vR=uv;",
            fp: ASPH + "varying vec2 vR;",
            fc: k
              ? `float a=n2(vW.xz*.05),b=n2(vW.xz*.4);float r=exp(-pow((abs(vR.x)-1.3)/.5,2.));diffuseColor.rgb=vec3(.47,.3,.19)*(.55+a*.6+b*.3)*(1.-r*.25);`
              : `vec3 c=asphalt(vW.xz);float x=abs(vR.x);c=mix(c,vec3(.62),ln(x-4.75,.07)*.8);c=mix(c,vec3(.66,.44,.06),ln(vR.x,.07)*step(.45,fract(vR.y/12.))*.9);float wear=exp(-pow((x-1.5)/.4,2.))+exp(-pow((x-3.5)/.4,2.));c*=1.-wear*.15;c=mix(c,vec3(.3,.2,.14)*(.6+n2(vW.xz*.3)*.7),smoothstep(5.,5.6,x+n2(vW.xz*.2)*.5-.2)*.8);diffuseColor.rgb=c;gloss(vW,.55*step(uRY,5.),em,wv);`,
          },
        ),
      mh = hw(0),
      md = hw(1);
    for (const e of M.edges) {
      if (e.kind === "city") continue;
      for (let i = 0; i < e.n; i += 36) {
        const m = new T.Mesh(
          rib(e, i, Math.min(e.n, i + 36), e.w, e.kind === "bridge" ? 0.05 : 0.05),
          e.kind === "dirt" ? md : mh,
        );
        m.receiveShadow = true;
        m.renderOrder = 1;
        sc.add(m);
      }
    }
  }
  const FAC = `varying vec3 vP,vD;flat varying vec3 vO;flat varying vec4 vS;
vec3 room(vec2 f,vec2 sz,vec3 d,float dep,float r,out float bk){d.xy=mix(-max(abs(d.xy),vec2(.002)),max(abs(d.xy),vec2(.002)),step(0.,d.xy));vec3 p=vec3(f*sz,0.);vec3 t=vec3((d.x>0.?sz.x-p.x:-p.x)/d.x,(d.y>0.?sz.y-p.y:-p.y)/d.y,dep/max(d.z,.02));float m=min(t.x,min(t.y,t.z));vec3 h=p+d*m;float fall=1.-h.z/dep*.45;bk=step(t.z,m+.001);vec3 c=vec3(.8,.74,.66);if(m==t.y)c=d.y>0.?vec3(1.25,1.2,1.05)*(1.+1.6*step(abs(fract(h.x/sz.x*2.)-.5),.16)*step(abs(fract(h.z/2.4)-.5),.2)):vec3(.42,.3,.22);else if(m==t.x)c*=.72;else{float fr=step(.3,fract(h.x*.55+r*7.))*step(sz.y*.35,h.y)*step(h.y,sz.y*.68);c=mix(c,hue(r*3.+floor(h.x*.55+r*7.)*.37)*.6+.15,fr*.8);}float fu=step(h.y,sz.y*(.2+.14*h21(vec2(floor(h.x*1.1),r))))*step(1.2,h.z);return mix(c*fall,vec3(.12,.09,.08),fu*.8);}
float bx(vec2 f,vec2 lo,vec2 hi,vec2 fw){vec2 a=smoothstep(lo-fw,lo+fw,f)*(1.-smoothstep(hi-fw,hi+fw,f));return a.x*a.y;}`;
  let facade;
  function buildings() {
    const g = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      n = M.B.length + M.houses.length;
    facade = mat(
      "MeshLambertMaterial",
      { color: "#fff" },
      {
        vp: "attribute vec4 aS;varying vec3 vP,vD;flat varying vec3 vO;flat varying vec4 vS;",
        vb: "vS=aS;vO=objectNormal;vD=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vP=position*vD;",
        fp: FAC,
        fc: `float st=vS.x,sd=vS.y,ne=vS.z,gr=vS.w;vec3 bc=diffuseColor.rgb;vec3 nc=hue(ne)*1.1+.12;float gl=0.;
 if(abs(vO.y)>.5){float a=n2(vW.xz*.05),b=n2(vW.xz*.31);diffuseColor.rgb=mix(vec3(.2,.19,.19),bc*.6,.35)*(.6+a*.5+b*.3);vec2 e=vD.xz*.5-abs(vP.xz);diffuseColor.rgb*=1.+.5*step(min(e.x,e.y),.5);}
 else{float wd=abs(vO.x)>.5?vD.z:vD.x;vec2 q=vec2(abs(vO.x)>.5?vP.z:vP.x,vP.y);float fl=3.5,cw=3.;vec2 lo=vec2(.2,.28),hi=vec2(.8,.82);
 if(st<.5){fl=3.8;cw=1.65;lo=vec2(.05,.1);hi=vec2(.95,.94);}else if(st<1.5){fl=3.3;cw=2.9;}else if(st<2.5){fl=3.5;cw=3.7;lo=vec2(.06,.3);hi=vec2(.94,.78);}else if(st<3.5){fl=5.;cw=6.;lo=vec2(.3,.62);hi=vec2(.7,.84);}else if(st<4.5){fl=3.7;cw=4.3;lo=vec2(.12,.22);hi=vec2(.88,.74);}else if(st<5.5){fl=4.6;cw=4.6;lo=vec2(.05,.05);hi=vec2(.95,.72);}else{fl=3.6;cw=3.4;lo=vec2(.27,.32);hi=vec2(.73,.72);}
 cw=wd/max(1.,floor(wd/cw));vec2 gg=vec2((q.x+wd*.5)/cw,q.y/fl),id=floor(gg),f=fract(gg),fw=fwidth(gg)*.7;float far=smoothstep(.3,.85,max(fw.x,fw.y));vec2 sz=hi-lo;float top=step(q.y,vD.y-.9);float win=mix(bx(f,lo,hi,fw),sz.x*sz.y,far)*top;
 float shop=0.;if(gr>.5&&st>.5&&st<2.5||st>4.5&&st<5.5&&gr>.5){if(q.y<4.3){shop=1.;float bw=wd/max(1.,floor(wd/5.2));float sx=(q.x+wd*.5)/bw;float sf=fract(sx);id=vec2(floor(sx),-1.);win=smoothstep(.04,.07,sf)*smoothstep(.96,.93,sf)*step(.5,q.y)*step(q.y,3.1);far=0.;}}
 float rn=h21(id+sd*77.),r2=h21(id.yx+sd*31.+7.);float lf=shop>.5?.82:st>2.5&&st<3.5?.25:st<.5?.3:.36;float lt=mix(step(rn,lf*uLit),lf*uLit,far)*uPow;
 vec3 wall=bc*(.72+n2(q*.04+sd)*.3+n2(q*.37+sd)*.22);if(st>1.5&&st<2.5)wall*=1.-.16*step(.92,f.y);if(st>2.5&&st<3.5)wall*=.8+.28*step(.5,fract(q.x*1.6));if(st>5.5)wall*=.88+.16*step(.12,fract(q.y*4.));wall*=mix(.62,1.,smoothstep(0.,2.4,q.y))*(1.-.1*step(.985,f.x)*(1.-far));
 vec3 gls=(st<.5?bc*.34:vec3(.05,.06,.08))*(.7+.6*r2);diffuseColor.rgb=mix(wall,gls,win);if(shop>.5&&q.y>3.1&&q.y<4.1)diffuseColor.rgb=mix(hue(r2)*.6+.18,vec3(.8),step(.5,fract(q.x*.9))*.5);
 vec3 rf=reflect(wv,wn);vec3 sk=rf.y>0.?skyBase(normalize(vec3(rf.x,rf.y+.02,rf.z))):mix(uHor,vec3(.05),.75)*.35;float fr=.12+.88*pow(1.-abs(dot(wv,wn)),4.);float wob=.82+.36*n2(id*.13+sd);em+=win*sk*fr*(st<.5?1.15:.55)*wob*(1.-lt*.5);
 vec3 lc=mix(vec3(1.,.66,.33),vec3(.72,.86,1.),step(.78,r2))*(.3+.8*h21(id+4.));if(shop>.5)lc=mix(lc,hue(r2)*.8+.25,.3)*1.15;vec3 rc=vec3(.55);if(far<.9){vec3 rd=vec3(abs(vO.x)>.5?wv.z:wv.x,wv.y,max(-dot(wv,wn),.02));float bk;vec2 rs=shop>.5?vec2(wd/max(1.,floor(wd/5.2)),4.2):vec2(cw,fl);vec2 rf2=shop>.5?vec2(fract((q.x+wd*.5)/rs.x),q.y/4.2):f;rc=mix(room(rf2,rs,rd,shop>.5?7.:4.5,r2,bk),vec3(.55),far);if(shop<.5&&st>.5)rc=mix(rc,vec3(.5,.42,.36),step(.55,h21(id+9.))*step(.35+.6*r2,f.x+.0)*(1.-far));}em+=win*lc*rc*(lt*(.4+1.05*uNight)+(1.-lt)*.05*(1.-uNight));
 if(ne>=0.){float hl=1.-smoothstep(.16,.3,abs(q.y-vD.y+.55)-fwidth(q.y)*.5);float vl=0.;if(st<.5)vl=1.-smoothstep(.12,.26,abs(wd*.5-abs(q.x)-.3)-fwidth(q.x)*.5);if(st>1.5&&st<2.5){hl=max(hl,1.-smoothstep(.09,.2,abs(q.y-5.1)-fwidth(q.y)*.5));if(wd<5.)vl=1.-smoothstep(.07,.16,abs(abs(q.x)-.8)-fwidth(q.x)*.5);}em+=nc*max(hl,vl)*(.05+2.1*uNight)*uPow;em+=bc*nc*.16*uNight*uPow*smoothstep(10.,0.,vD.y-q.y);}}
 `,
      },
    );
    const q = inst(g, facade, n, { cast: 1, refl: 1 }),
      a = new Float32Array(n * 4);
    let i = 0;
    for (const b of M.B) {
      setM(q, i, b.x, b.y - (b.y < 7 && b.y > 6 ? 0.3 : 0), b.z, 0, b.w, b.h, b.d);
      q.setColorAt(i, C(b.color));
      a.set([b.style, b.seed, b.neon, b.y < 7 || b.y === 24 ? 1 : 0], i * 4);
      i++;
    }
    for (const [x, z, w, d, h, s, c, rc, y] of M.houses) {
      setM(q, i, x, (y || 6.2) - 0.2, z, 0, w, h, d);
      q.setColorAt(i, C(c));
      a.set([6, R(), -1, 0], i * 4);
      i++;
    }
    g.setAttribute("aS", new T.InstancedBufferAttribute(a, 4));
    // gable roofs, porches, rooftop machines, pools
    {
      const s = new T.Shape();
      s.moveTo(-0.56, 0);
      s.lineTo(0.56, 0);
      s.lineTo(0, 0.34);
      const rg = new T.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false })
          .translate(0, 0, -0.55)
          .rotateY(Math.PI / 2),
        rm = inst(
          rg,
          mat(
            "MeshLambertMaterial",
            { color: "#fff" },
            { fc: "diffuseColor.rgb*=.65+.3*step(.3,fract(vW.y*3.2+n2(vW.xz*.4)*.4))+n2(vW.xz*.2)*.3;" },
          ),
          M.houses.length,
          { cast: 1 },
        ),
        p = [];
      M.houses.forEach(([x, z, w, d, h, b, c, rc, y], k) => {
        const Y = y || 6.2;
        setM(rm, k, x, Y - 0.2 + h, z, 0, w, 6.4, d);
        rm.setColorAt(k, C(rc));
        p.push(
          box(x, Y + 1.1, z + b * (d / 2 + 0.06), 1.1, 2.2, 0.12, "#5b3a2a"),
          box(x, Y + 2.7, z + b * (d / 2 + 0.9), w * 0.55, 0.16, 1.9, "#efe8dc"),
          box(x - w * 0.26, Y + 1.3, z + b * (d / 2 + 1.7), 0.16, 2.7, 0.16, "#efe8dc"),
          box(x + w * 0.26, Y + 1.3, z + b * (d / 2 + 1.7), 0.16, 2.7, 0.16, "#efe8dc"),
        );
      });
      const pm = new T.Mesh(merge(p), mat("MeshLambertMaterial", { vertexColors: true }));
      pm.castShadow = pm.receiveShadow = true;
      sc.add(pm);
    }
    {
      const m = inst(
        new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
        mat("MeshLambertMaterial", { color: "#9a9894" }, { fc: "diffuseColor.rgb*=.7+.4*step(.4,fract(vW.y*3.));" }),
        M.ac.length,
        { cast: 1 },
      );
      M.ac.forEach(([x, y, z, w, h, d], k) => setM(m, k, x, y, z, 0, w, h, d));
    }
    {
      const m = inst(
          new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
          mat(
            "MeshLambertMaterial",
            { color: "#1aa7b8" },
            {
              fc: "float c=n2(vW.xz*.12+uT*.02)*n2(vW.xz*.2-uT*.025);diffuseColor.rgb=vec3(.03,.5,.58)*(.8+c);em+=skyBase(reflect(wv,normalize(vec3((c-.25)*.2,1.,(c-.2)*.2))))*(.08+.7*pow(1.+wv.y,4.));em+=vec3(.02,.55,.7)*(.6+c*2.)*uNight*1.1*uPow;",
            },
          ),
          M.pools.length,
        ),
        r = [];
      M.pools.forEach(([x, z, w, d, y], k) => {
        const Y = y || 6.26;
        setM(m, k, x, Y, z, 0, w, 1, d);
        r.push(box(x, Y - 0.04, z, w + 1.6, 0.12, d + 1.6, "#e6ddd0"));
      });
      const p = new T.Mesh(merge(r), mat("MeshLambertMaterial", { vertexColors: true }));
      p.receiveShadow = true;
      p.position.y = -0.03;
      sc.add(p);
    }
    {
      const g2 = [];
      for (const [x, y, z, h] of M.roofs)
        g2.push(cyl(x, y + h / 2, z, 0.12, 0.5, h, "#8a8f98", 6), box(x, y + h * 0.6, z, 2.4, 0.2, 0.2, "#8a8f98"));
      sc.add(new T.Mesh(merge(g2), mat("MeshLambertMaterial", { vertexColors: true })));
    }
  }
  function signsAndLamps() {
    const n = M.signs.length,
      g = new T.PlaneGeometry(1, 1),
      a = new Float32Array(n * 2),
      tx = atlas(),
      m = new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { ...U, tx: { value: tx } },
        vertexShader:
          "attribute vec2 aI;varying vec2 u;varying vec3 w;varying float k,s;void main(){float c=mod(aI.x,4.),r=floor(aI.x/4.);u=(vec2(c,15.-r)+clamp(uv,.012,.988))/vec2(4.,16.);k=aI.y;s=aI.x;vec4 q=instanceMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}",
        fragmentShader:
          FN +
          "uniform sampler2D tx;varying vec2 u;varying vec3 w;varying float k,s;void main(){vec3 c=texture2D(tx,u).rgb;if(!gl_FrontFacing)c=vec3(.05);float day=(uSunA*.8+.25)*(1.-uNight*.8);float fl=1.-.75*step(.97,h21(vec2(s,floor(uT*9.))))*step(.6,h21(vec2(s,3.)));vec3 o=c*(k>2.5?day*.9+uNight*.85:day*.8+uNight*3.1*fl*uPow+.04*(1.-uPow));gl_FragColor=vec4(fogIt(o,w),1.);}",
      }),
      q = inst(g, m, n, { refl: 1 });
    q.castShadow = false;
    const back = [];
    M.signs.forEach(([x, y, z, r, w, i, k], j) => {
      a[j * 2] = i;
      a[j * 2 + 1] = k;
      const h = k === 3 ? w * 0.5 : w * 0.25;
      q.setMatrixAt(j, k === 2 ? M4(x, y, z, 0, r, Math.PI / 2, w, h, 1) : M4(x, y, z, 0, r, 0, w, h, 1));
      const s = Math.sin(r),
        c = Math.cos(r);
      if (k === 3) {
        back.push(
          box(x - s * 0.3, y, z - c * 0.3, w + 0.5, h + 0.5, 0.4, "#3a3440", r),
          cyl(x - s * 0.7, y - h / 2 - 4.5, z - c * 0.7, 0.28, 0.34, 11, "#4a4450", 7),
        );
      } else if (k === 1)
        back.push(
          box(x - s * 0.4, y - h / 2 - 1, z - c * 0.4, w * 0.8, 0.25, 0.25, "#2a2630", r),
          box(x - s * 0.4 + c * w * 0.36, y - 1.6, z - c * 0.4 - s * w * 0.36, 0.2, 3.6, 0.2, "#2a2630", r),
          box(x - s * 0.4 - c * w * 0.36, y - 1.6, z - c * 0.4 + s * w * 0.36, 0.2, 3.6, 0.2, "#2a2630", r),
        );
      else
        back.push(
          k === 2
            ? box(x - s * 0.16, y, z - c * 0.16, h + 0.3, w + 0.3, 0.25, "#1b1722", r)
            : box(x - s * 0.16, y, z - c * 0.16, w + 0.3, h + 0.3, 0.25, "#1b1722", r),
        );
    });
    g.setAttribute("aI", new T.InstancedBufferAttribute(a, 2));
    const bm = new T.Mesh(merge(back), mat("MeshLambertMaterial", { vertexColors: true }));
    bm.castShadow = true;
    sc.add(bm);
    // lamps: pole with an arm over the street, a glow, and a pool of light outside the city grid
    const lg = merge([
        cyl(0, 3.6, 0, 0.07, 0.12, 7.2, "#3b3f48", 6),
        beamB(0, 7.1, 0, 0, 7.45, 2.6, 0.1, "#3b3f48"),
        box(0, 7.42, 2.7, 0.3, 0.14, 0.8, "#22242a"),
      ]),
      lo = merge([box(0, 3.6, 0, 0.16, 7.2, 0.16, "#3b3f48")]);
    const F = Field(lg, lo, mat("MeshLambertMaterial", { vertexColors: true }), {
      n: 260,
      near: 150,
      far: 420,
      nl: 700,
    });
    const p = [],
      pools = [];
    for (const [x, z, r, y] of M.lamps) {
      const Y = y ?? 6.2;
      F.add(x, Y, z, r + Math.PI, 1);
      const s = Math.sin(r + Math.PI),
        c = Math.cos(r + Math.PI);
      p.push(x + s * 2.7, Y + 7.3, z + c * 2.7);
      if (y !== undefined) pools.push([x + s * 2.7, z + c * 2.7, Y]);
    }
    const pg = new T.BufferGeometry();
    pg.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    lampPts = new T.Points(
      pg,
      glowMat({
        uniforms: { m: { value: sprite }, px: { value: 1 } },
        vertexShader:
          "uniform float px,uNight;varying float a;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float d=-v.z;gl_PointSize=px*clamp(620./d,2.2,90.);a=smoothstep(2600.,200.,d)*uNight;}",
        fragmentShader:
          "uniform sampler2D m;uniform float uPow;varying float a;void main(){gl_FragColor=vec4(vec3(1.,.68,.36)*texture2D(m,gl_PointCoord).a*a*1.5*uPow,1.);}",
      }),
    );
    lampPts.frustumCulled = false;
    lampPts.layers.enable(1);
    sc.add(lampPts);
    {
      const q = inst(
        new T.PlaneGeometry(22, 22).rotateX(-Math.PI / 2),
        glowMat({
          uniforms: { m: { value: sprite } },
          vertexShader:
            "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}",
          fragmentShader:
            "uniform sampler2D m;uniform float uNight,uPow;varying vec2 u;void main(){float d=length(u-.5)*2.;gl_FragColor=vec4(vec3(1.,.62,.32)*pow(max(1.-d,0.),2.)*.16*uNight*uPow,1.);}",
        }),
        pools.length,
        { recv: false },
      );
      pools.forEach(([x, z, y], i) => setM(q, i, x, Math.max(M.ground(x, z, y + 3), y - 0.5) + 0.12, z));
      q.renderOrder = 3;
    }
    // traffic signals
    {
      const g2 = merge([cyl(0, 2.7, 0, 0.08, 0.1, 5.4, "#2c2f36", 6), box(0, 4.9, 0.3, 0.42, 1.25, 0.34, "#15161a")]),
        gm = mat("MeshLambertMaterial", { vertexColors: true }),
        L = [],
        q = [];
      for (let i = 0; i <= 8; i++)
        for (let j = 0; j <= 10; j++)
          for (const [a, b, r] of [
            [8.6, 8.6, Math.PI],
            [-8.6, -8.6, 0],
            [8.6, -8.6, Math.PI / 2],
            [-8.6, 8.6, -Math.PI / 2],
          ]) {
            const x = CY.x0 + i * 90 + a,
              z = CY.z0 + j * 90 + b;
            q.push([x, z, r]);
            L.push([x, z, r, (i + j) % 2, Math.abs(Math.sin(r)) > 0.5 ? 1 : 0]);
            M.addPost(x, z, 0.18, 1);
          }
      const im = inst(g2, gm, q.length, { cast: 1 });
      q.forEach(([x, z, r], k) => setM(im, k, x, 6.2, z, r));
      const lg2 = new T.PlaneGeometry(0.3, 0.3).translate(0, 0, 0.49),
        lm = inst(
          lg2,
          new T.ShaderMaterial({
            uniforms: U,
            vertexShader:
              "attribute vec3 aL;varying vec3 l;varying vec3 w;void main(){l=aL;vec4 q=instanceMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}",
            fragmentShader:
              FN +
              "varying vec3 l;varying vec3 w;void main(){float ph=mod(uT/9.+l.x,2.);float mine=l.y>.5?mod(ph+1.,2.):ph;float s=mine<.86?2.:mine<1.?1.:0.;float on=step(abs(s-l.z),.5)*uPow;vec3 c=l.z<.5?vec3(1.,.08,.05):l.z<1.5?vec3(1.,.6,.05):vec3(.1,1.,.45);gl_FragColor=vec4(fogIt(c*(on*4.+.06),w),1.);}",
          }),
          q.length * 3,
          { recv: false, refl: 1 },
        ),
        al = new Float32Array(q.length * 9);
      let k = 0;
      for (const [x, z, r, p, ax] of L)
        for (let c = 0; c < 3; c++) {
          lm.setMatrixAt(k, M4(x, 6.2 + 5.28 - c * 0.38, z, 0, r, 0));
          al.set([p, ax, c], k * 3);
          k++;
        }
      lg2.setAttribute("aL", new T.InstancedBufferAttribute(al, 3));
    }
  }
  const SWAY =
    "{vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.);float k=pow(max(position.y,0.)*.1,1.6);float s=sin(uT*1.3+ip.x*.11+ip.z*.07)+.5*sin(uT*2.9+ip.x*.3+position.x*2.);transformed.x+=s*k*.22*uWind;transformed.z+=cos(uT*1.1+ip.z*.1)*k*.12*uWind;}";
  function plants() {
    // palm: curved trunk, a crown of folded fronds
    const palm = (seg, nf, fs) => {
      const p = [],
        c = [],
        I = [],
        n = [];
      const put = (x, y, z, q) => {
        p.push(x, y, z);
        c.push(q.r, q.g, q.b);
        return p.length / 3 - 1;
      };
      const tc = C("#8a6f55"),
        td = C("#6b5340"),
        S = seg > 4 ? 7 : 4,
        cx = (t) => 0.9 * t * t;
      for (let i = 0; i <= seg; i++) {
        const t = i / seg,
          r = lerp(0.27, 0.15, t) * (1 + (i % 2) * 0.08);
        for (let k = 0; k < S; k++) {
          const a = (k / S) * TAU;
          put(cx(t) + Math.cos(a) * r, t * 9.4, Math.sin(a) * r, i % 2 ? tc : td);
        }
      }
      for (let i = 0; i < seg; i++)
        for (let k = 0; k < S; k++) {
          const a = i * S + k,
            b = i * S + ((k + 1) % S);
          I.push(a, a + S, b, b, a + S, b + S);
        }
      const g1 = C("#4f8a3a"),
        g2 = C("#7fae4a"),
        g3 = C("#a08a4a");
      for (let f = 0; f < nf; f++) {
        const a = (f / nf) * TAU + (f % 2) * 0.2,
          up = f % 3 === 0 ? 0.75 : f % 3 === 1 ? 0.35 : -0.05,
          L = 3.6 + (f % 2) * 0.5,
          ca = Math.cos(a),
          sa = Math.sin(a);
        let pr = null;
        for (let i = 0; i <= fs; i++) {
          const t = i / fs,
            d = L * t * (1 - 0.12 * t),
            y = 9.4 + up * L * t - t * t * L * (0.62 + 0.12 * (f % 3)),
            w = 0.52 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.86) + 0.03,
            q = f % 3 === 2 ? g3.clone().lerp(g2, 0.4) : g1.clone().lerp(g2, t);
          const m = put(cx(1) + ca * d, y + 0.1, sa * d, q),
            l = put(cx(1) + ca * d - sa * w, y - w * 0.45, sa * d + ca * w, q),
            r = put(cx(1) + ca * d + sa * w, y - w * 0.45, sa * d - ca * w, q);
          if (pr) I.push(pr[0], m, pr[1], m, l, pr[1], pr[0], pr[2], m, m, pr[2], r);
          pr = [m, l, r];
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    };
    const pm = mat(
      "MeshLambertMaterial",
      { vertexColors: true, side: T.DoubleSide },
      { vb: SWAY, fc: "em+=diffuseColor.rgb*uSunC*uSunA*.22*pow(max(dot(wv,uSun),0.),3.);" },
    );
    const P = Field(palm(7, 13, 5), palm(2, 7, 2), pm, { n: 190, near: 130, far: 1100, nl: 700 });
    for (const [x, z, s, y] of M.palms) {
      const Y = M.ground(x, z, 30);
      P.add(x, Y - 0.05, z, R() * TAU, s, null, RR(0.9, 1.2));
      if (s > 0.5) M.addPost(x, z, 0.32, 1);
    }
    for (let a = 0; a < 30; a++) {
      const t = RR(0, TAU),
        r = RR(60, 185),
        x = M.ISLE.x + Math.cos(t) * r,
        z = M.ISLE.z + Math.sin(t) * r * 0.88,
        q = M.roadNear(x, z);
      if (q && q.d < 9) continue;
      P.add(x, M.terr(x, z), z, R() * TAU, RR(0.8, 1.3), null, 1);
    }
    // broadleaf, pine, cactus, joshua, bush, rock
    const blob = (x, y, z, r, c, d = 1, sy = 0.85) => [
      new T.IcosahedronGeometry(r, d),
      c,
      M4(x, y, z, R(), R(), 0, 1, sy, 1),
    ];
    const tm = mat(
      "MeshLambertMaterial",
      { vertexColors: true },
      {
        vb: SWAY,
        fc: "diffuseColor.rgb*=.7+n2(vW.xz*.3+vW.y*.2)*.7;em+=diffuseColor.rgb*uSunC*uSunA*.12*pow(max(dot(wv,uSun),0.),3.);",
      },
    );
    const tree = Field(
      merge([
        cyl(0, 1.3, 0, 0.13, 0.22, 2.8, "#5d4433", 6),
        blob(0, 3.9, 0, 1.75, "#4f7a35"),
        blob(1, 3.3, 0.4, 1.15, "#5e8a3d"),
        blob(-0.9, 3.4, -0.5, 1.2, "#466f31"),
        blob(0.2, 4.9, -0.3, 1.1, "#6b9645"),
      ]),
      merge([box(0, 1.3, 0, 0.3, 2.8, 0.3, "#5d4433"), blob(0, 3.9, 0, 2.1, "#547f39", 0)]),
      tm,
      {
        n: 260,
        near: 120,
        far: 800,
        nl: 900,
        gen: (f, x, z) =>
          wild(
            x,
            z,
            (px, pz, y, b, k) =>
              b === 0 &&
              k < 0.16 &&
              M.fbm(px * 0.006 + 3, pz * 0.006) > 0.45 &&
              f.add(px, y - 0.1, pz, R() * 6, RR(0.9, 1.7)),
          ),
      },
    );
    for (const [x, z, s, q] of M.trees) {
      tree.add(x, M.ground(x, z, 30) - 0.05, z, R() * 6, s * (q ? 0.9 : 1.15));
      M.addPost(x, z, 0.3, 1);
    }
    Field(
      merge([
        cyl(0, 1, 0, 0.16, 0.26, 2, "#5a4334", 6),
        [new T.ConeGeometry(2, 3.4, 8), "#2f5534", M4(0, 3.1, 0)],
        [new T.ConeGeometry(1.6, 3, 8), "#376038", M4(0, 5, 0, 0, 0.4)],
        [new T.ConeGeometry(1.05, 2.8, 8), "#41703f", M4(0, 7, 0, 0, 0.8)],
      ]),
      merge([[new T.ConeGeometry(1.8, 7.4, 5), "#355c37", M4(0, 4.4, 0)]]),
      tm,
      {
        n: 300,
        near: 130,
        far: 900,
        nl: 1400,
        gen: (f, x, z) =>
          wild(
            x,
            z,
            (px, pz, y, b, k) =>
              b === 0 &&
              (y > 55 || pz < -560) &&
              k > 0.16 &&
              k < 0.5 &&
              M.fbm(px * 0.007 + 13, pz * 0.007) > 0.42 &&
              f.add(px, y - 0.2, pz, R() * 6, RR(0.8, 1.7)),
          ),
      },
    );
    const cact = merge([
      cyl(0, 1.9, 0, 0.26, 0.3, 3.8, "#5b7a4a", 8),
      [new T.SphereGeometry(0.26, 8, 5), "#66875a", M4(0, 3.8, 0)],
      cyl(0.62, 1.7, 0, 0.16, 0.16, 0.9, "#5b7a4a", 7, 0, Math.PI / 2),
      cyl(1.02, 2.35, 0, 0.16, 0.17, 1.4, "#64855a", 7),
      cyl(-0.55, 2.2, 0, 0.15, 0.15, 0.8, "#5b7a4a", 7, 0, Math.PI / 2),
      cyl(-0.9, 2.85, 0, 0.15, 0.16, 1.3, "#64855a", 7),
    ]);
    cactus = Field(
      cact,
      merge([box(0, 1.9, 0, 0.5, 3.8, 0.5, "#5b7a4a"), box(0.9, 2.2, 0, 0.3, 1.5, 0.3, "#5b7a4a")]),
      mat(
        "MeshLambertMaterial",
        { vertexColors: true },
        { fc: "diffuseColor.rgb*=.75+.4*step(.5,fract(atan(wn.x,wn.z)*2.6));" },
      ),
      {
        n: 200,
        near: 140,
        far: 520,
        nl: 500,
        gen: (f, x, z) =>
          wild(x, z, (px, pz, y, b, k) => b === 1 && k < 0.075 && f.add(px, y - 0.1, pz, R() * 6, RR(0.7, 1.5))),
      },
    );
    const jo = [cyl(0, 1.3, 0, 0.2, 0.28, 2.6, "#6b5442", 7)];
    for (const [a, l, t] of [
      [0, 1.7, 0.7],
      [2.1, 1.5, 0.8],
      [4.2, 1.9, 0.5],
    ]) {
      const x = Math.cos(a) * l * Math.sin(t),
        z = Math.sin(a) * l * Math.sin(t),
        y = 2.5 + l * Math.cos(t);
      jo.push(beamB(0, 2.4, 0, x, y, z, 0.26, "#6b5442"));
      for (let k = 0; k < 7; k++) {
        const u = (k / 7) * TAU;
        jo.push([
          new T.ConeGeometry(0.12, 1, 4),
          "#7d8f55",
          M4(x + Math.cos(u) * 0.4, y + 0.2, z + Math.sin(u) * 0.4, Math.sin(u) * 1.1, 0, -Math.cos(u) * 1.1),
        ]);
      }
    }
    Field(
      merge(jo),
      merge([box(0, 1.4, 0, 0.4, 2.8, 0.4, "#6b5442"), blob(0, 3.6, 0, 1.1, "#7d8f55", 0)]),
      mat("MeshLambertMaterial", { vertexColors: true }),
      {
        n: 160,
        near: 130,
        far: 560,
        nl: 400,
        gen: (f, x, z) =>
          wild(
            x,
            z,
            (px, pz, y, b, k) =>
              (b === 1 || b === 5) && k > 0.08 && k < 0.13 && f.add(px, y - 0.1, pz, R() * 6, RR(0.8, 1.4)),
          ),
      },
    );
    Field(
      merge([
        blob(0, 0.4, 0, 0.75, "#8a8a55"),
        blob(0.5, 0.3, 0.2, 0.5, "#7a8450"),
        blob(-0.4, 0.3, -0.3, 0.5, "#9a9460"),
      ]),
      merge([blob(0, 0.4, 0, 0.9, "#8a8a55", 0)]),
      tm,
      {
        n: 420,
        near: 100,
        far: 330,
        nl: 1100,
        cast: true,
        gen: (f, x, z) =>
          wild(
            x,
            z,
            (px, pz, y, b, k) => b !== 2 && b !== 4 && k > 0.5 && k < 0.8 && f.add(px, y, pz, R() * 6, RR(0.6, 1.5)),
          ),
      },
    );
    Field(
      merge([[new T.DodecahedronGeometry(0.9, 0), "#a5765c", M4(0, 0.4, 0, 0.3, 0.2, 0.1, 1.3, 0.8, 1)]]),
      merge([[new T.TetrahedronGeometry(1.1, 1), "#a5765c", M4(0, 0.4, 0)]]),
      mat("MeshLambertMaterial", { vertexColors: true }, { fc: "diffuseColor.rgb*=.65+n2(vW.xz*.4+vW.y*.3)*.7;" }),
      {
        n: 260,
        near: 110,
        far: 420,
        nl: 600,
        gen: (f, x, z) =>
          wild(
            x,
            z,
            (px, pz, y, b, k) =>
              b !== 2 && b !== 4 && k > 0.9 && f.add(px, y - 0.2, pz, R() * 6, RR(0.5, 2.4) * (b === 0 ? 0.7 : 1)),
          ),
      },
    );
    // beach umbrellas and loungers, hydrants
    const ug = [cyl(0, 1.2, 0, 0.03, 0.03, 2.4, "#eee", 5)];
    for (let k = 0; k < 8; k++)
      ug.push([
        new T.ConeGeometry(1.5, 0.55, 3, 1, true, (k / 8) * TAU, TAU / 8),
        k % 2 ? "#ffffff" : "#f7f0e4",
        M4(0, 2.35, 0),
      ]);
    ug.push(
      box(1.1, 0.28, 0.3, 0.62, 0.08, 1.8, "#f5efe2", 0.1),
      box(1.1, 0.55, -0.75, 0.62, 0.08, 0.7, "#f5efe2", 0.1, -0.8),
    );
    const uc = ["#ff6b5b", "#ffd23f", "#2bb3c0", "#f7f0e4", "#e85d9e", "#3f7fd0"];
    const uf = Field(merge(ug), null, mat("MeshLambertMaterial", { vertexColors: true, side: T.DoubleSide }), {
      n: 160,
      near: 260,
      color: true,
    });
    for (const [x, z, s] of M.umbrellas) uf.add(x, M.terr(x, z), z, s * 6, 1.15, uc[(s * 6) | 0]);
    const hf = Field(
      merge([
        cyl(0, 0.35, 0, 0.14, 0.17, 0.7, "#d8412f", 8),
        [new T.SphereGeometry(0.15, 8, 6), "#d8412f", M4(0, 0.72, 0)],
        cyl(0, 0.45, 0, 0.06, 0.06, 0.5, "#e8c23a", 6, 0, Math.PI / 2),
      ]),
      null,
      mat("MeshLambertMaterial", { vertexColors: true }),
      { n: 60, near: 90 },
    );
    for (const h of M.hydrants) {
      hf.add(h[0], 6.2, h[1], 0, 1);
      M.addPost(h[0], h[1], 0.3, 2);
    }
    // grass wraps around the camera and reads the ground from the height texture
    {
      const g = new T.BufferGeometry(),
        p = [],
        b = [];
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3,
          x = Math.cos(a) * 0.16,
          z = Math.sin(a) * 0.16,
          w = 0.045,
          cx = Math.cos(a + 1.4) * w,
          cz = Math.sin(a + 1.4) * w,
          l = 0.42 + 0.2 * (k % 3),
          ox = Math.cos(a) * 0.2,
          oz = Math.sin(a) * 0.2;
        p.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x + ox, l, z + oz);
        b.push(0, 0, 1);
      }
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("tp", new T.Float32BufferAttribute(b, 1));
      const N = 11000,
        ig = new T.InstancedBufferGeometry();
      ig.setAttribute("position", g.attributes.position);
      ig.setAttribute("tp", g.attributes.tp);
      const r = new Float32Array(N * 3);
      for (let i = 0; i < N * 3; i++) r[i] = R();
      ig.setAttribute("r", new T.InstancedBufferAttribute(r, 3));
      ig.instanceCount = N;
      grass = new T.Mesh(
        ig,
        new T.ShaderMaterial({
          side: T.DoubleSide,
          uniforms: { ...U, c0: { value: V() }, amb: { value: C("#fff") } },
          vertexShader:
            UD +
            "attribute vec3 r;attribute float tp;uniform vec3 c0;varying vec3 w,c;void main(){float S=92.;vec2 p=mod(r.xy*S-c0.xz,S)-S*.5+c0.xz;vec2 hu=(p+2000.)/4000.*(800./801.)+.5/801.;vec4 m=texture2D(uMask,hu);float y=texture2D(uH,hu).r;float d=length(p-c0.xz);float s=step(r.z,m.r)*smoothstep(S*.5,S*.3,d)*(.7+r.z*.9);float a=r.z*40.;vec3 q=position;q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz;q*=s*.98;float wd=sin(uT*2.1+p.x*.25+p.y*.18)+.6*sin(uT*4.3+p.x*.9);q.x+=wd*tp*.09*uWind*s;w=vec3(p.x+q.x,y+q.y-.03,p.y+q.z);vec3 g=mix(vec3(.17,.25,.07),vec3(.42,.32,.15),m.g);c=g*(.45+.9*tp)*(.75+.5*fract(r.z*17.));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
          fragmentShader:
            FN +
            "uniform vec3 amb;varying vec3 w,c;void main(){vec3 v=normalize(w-cameraPosition);vec3 o=c*(amb+uSunC*uSunA*(.9+.9*pow(max(dot(v,uSun),0.),4.)));gl_FragColor=vec4(fogIt(o,w),1.);}",
        }),
      );
      grass.frustumCulled = false;
      sc.add(grass);
    }
  }
  let cactus;
  const wild = (x, z, f) => {
    const s = rngOf((x * 31 + z * 17) | 0);
    for (let i = 0; i < 34; i++) {
      const px = x + s() * 50,
        pz = z + s() * 50,
        k = s();
      if (Math.abs(px) > 1990 || Math.abs(pz) > 1990 || M.inCity(px, pz, 30)) continue;
      const y = M.terr(px, pz);
      if (y < 3 || y < M.waterAt(px, pz) + 1.5) continue;
      const r = M.roadNear(px, pz);
      if (r && r.d < r.e.w / 2 + 4) continue;
      if (Math.abs(M.terr(px + 4, pz) - y) + Math.abs(M.terr(px, pz + 4) - y) > 5) continue;
      if (M.solidsAt(px, pz)?.some((b) => px > b.x0 - 3 && px < b.x1 + 3 && pz > b.z0 - 3 && pz < b.z1 + 3)) continue;
      if ((px > 1110 && px < 1370 && pz > 530 && pz < 650) || Math.hypot(px + 1300, pz + 1415) < 52) continue;
      f(px, pz, y, M.biome(px, pz, y), k);
    }
  };
  function landmarks() {
    const L = [],
      lm = mat("MeshLambertMaterial", { vertexColors: true }),
      add = (g, cast = 1, refl = 0) => {
        const m = new T.Mesh(merge(g), lm);
        m.castShadow = !!cast;
        m.receiveShadow = true;
        if (refl) m.layers.enable(1);
        sc.add(m);
        return m;
      };
    // the bridge
    {
      const e = M.edges.find((e) => e.kind === "bridge"),
        g = [],
        q = (i) => {
          const a = Math.max(0, i - 1),
            b = Math.min(e.n, i + 1),
            dx = e.X[b] - e.X[a],
            dz = e.Z[b] - e.Z[a],
            l = Math.hypot(dx, dz);
          return [e.X[i], e.Y[i], e.Z[i], dx / l, dz / l];
        },
        A = Math.round(e.n * 0.3),
        B = Math.round(e.n * 0.7),
        top = (i) => e.Y[i] + 46,
        red = "#c4513d";
      for (let i = 0; i < e.n; i++) {
        const a = q(i),
          b = q(i + 1),
          r = Math.atan2(a[3], a[4]),
          mx = (a[0] + b[0]) / 2,
          mz = (a[2] + b[2]) / 2,
          my = (a[1] + b[1]) / 2,
          rx = -Math.atan2(b[1] - a[1], e.ds);
        g.push(box(mx, my - 1.05, mz, e.w + 1.6, 1.7, e.ds + 0.3, "#7d3226", r, rx));
        for (const s of [-1, 1])
          g.push(
            box(
              mx + a[4] * s * (e.w / 2 + 0.55),
              my + 0.6,
              mz - a[3] * s * (e.w / 2 + 0.55),
              0.18,
              0.9,
              e.ds + 0.2,
              red,
              r,
              rx,
            ),
          );
        if (i % 9 === 4 && (i < A - 3 || i > B + 3))
          g.push(box(a[0], a[1] / 2 - 6, a[2], e.w * 0.7, a[1] + 10, 2.4, "#a79f97", r));
      }
      const cable = (i, s) => {
        const c = q(i);
        let y;
        if (i <= A) y = lerp(e.Y[0] + 3, top(A), Math.pow(i / A, 1.7));
        else if (i >= B) y = lerp(e.Y[e.n] + 3, top(B), Math.pow((e.n - i) / (e.n - B), 1.7));
        else {
          const u = ((i - A) / (B - A)) * 2 - 1;
          y = lerp(c[1] + 4, top(A), u * u);
        }
        return [c[0] + c[4] * s * (e.w / 2 + 0.7), y, c[2] - c[3] * s * (e.w / 2 + 0.7)];
      };
      for (const s of [-1, 1])
        for (let i = 0; i < e.n; i++) {
          g.push(beamB(...cable(i, s), ...cable(i + 1, s), 0.42, red));
          if (i % 2 === 0) {
            const c = cable(i, s);
            if (c[1] - e.Y[i] > 2) g.push(beamB(...c, c[0], e.Y[i], c[2], 0.1, "#d8a090"));
          }
        }
      for (const i of [A, B]) {
        const c = q(i),
          r = Math.atan2(c[3], c[4]);
        for (const s of [-1, 1])
          g.push(
            box(c[0] + c[4] * s * (e.w / 2 + 1.4), c[1] + 16, c[2] - c[3] * s * (e.w / 2 + 1.4), 2.2, 68, 3, red, r),
          );
        for (const y of [14, 30, 45]) g.push(box(c[0], c[1] + y, c[2], e.w + 4, 2, 2.2, red, r));
        M.roofs.push([c[0], c[1] + 50, c[2], 1, 1]);
      }
      add(g, 1, 1);
    }
    // pier, wheel, arcade
    {
      const g = [],
        px = (-1290 - 1030) / 2;
      g.push(box(px, 6.8, 90, 260, 0.4, 24, "#9a7450"));
      for (let x = -1284; x < -1034; x += 13)
        for (const z of [80, 90, 100]) g.push(cyl(x, 0, z, 0.4, 0.45, 15, "#5b4433", 6));
      for (const z of [78.4, 101.6]) g.push(box(px, 8, z, 260, 0.12, 0.12, "#e8dccb"));
      for (let x = -1288; x < -1032; x += 5)
        for (const z of [78.4, 101.6]) g.push(box(x, 7.5, z, 0.1, 1.1, 0.1, "#e8dccb"));
      [
        ["#ff6b5b", -1240, 80],
        ["#2bb3c0", -1200, 96],
        ["#ffd23f", -1120, 80],
      ].forEach(([c, x, z]) => {
        g.push(box(x, 9, z + 4, 15, 4, 8, "#f5efe2"));
        g.push([new T.ConeGeometry(11, 3.4, 4), c, M4(x, 12.7, z + 4, 0, Math.PI / 4)]);
      });
      add(g, 1, 1);
      ferris = new T.Group();
      ferris.position.set(-1262, 29, 90);
      const w = [],
        hub = new T.Group();
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * TAU,
          b = ((k + 1) / 20) * TAU;
        for (const z of [-1.5, 1.5]) {
          w.push(beamB(Math.cos(a) * 18, Math.sin(a) * 18, z, Math.cos(b) * 18, Math.sin(b) * 18, z, 0.32, "#f5efe2"));
          w.push(beamB(0, 0, z * 0.6, Math.cos(a) * 18, Math.sin(a) * 18, z, 0.12, "#dfe6ea"));
        }
        w.push(
          beamB(Math.cos(a) * 18, Math.sin(a) * 18, -1.5, Math.cos(a) * 18, Math.sin(a) * 18, 1.5, 0.18, "#f5efe2"),
        );
      }
      const wm = new T.Mesh(merge(w), lm);
      wm.castShadow = true;
      hub.add(wm);
      const pts = [],
        pc = [];
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 60; k++) {
          const a = (k / 60) * TAU,
            rd = [18.1, 12.5, 7][r];
          pts.push(Math.cos(a) * rd, Math.sin(a) * rd, 1.7);
          pc.push(r, k);
        }
      const lp = new T.BufferGeometry();
      lp.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
      lp.setAttribute("k", new T.Float32BufferAttribute(pc, 2));
      const lights = new T.Points(
        lp,
        glowMat({
          uniforms: { m: { value: sprite }, px: { value: 1 } },
          vertexShader:
            FN.split("\n")[0] +
            "attribute vec2 k;uniform float px;varying vec3 c;vec3 hu(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}void main(){c=(hu(k.y/60.*2.-uT*.25+k.x*.2)*.8+.2)*(.12+uNight*2.4)*uPow;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=px*clamp(520./-v.z,2.5,60.);}",
          fragmentShader:
            "uniform sampler2D m;varying vec3 c;void main(){gl_FragColor=vec4(c*texture2D(m,gl_PointCoord).a,1.);}",
        }),
      );
      lights.layers.enable(1);
      wm.layers.enable(1);
      hub.add(lights);
      ferris.userData = { hub, cabs: [], lights };
      ferris.add(hub);
      const cg = merge([
        box(0, -1.2, 0, 2.2, 1.6, 2, "#ff6b5b"),
        box(0, 0.1, 0, 2.4, 0.2, 2.2, "#f5efe2"),
        box(-1, -0.4, 0, 0.1, 1.2, 0.1, "#fff"),
        box(1, -0.4, 0, 0.1, 1.2, 0.1, "#fff"),
      ]);
      for (let k = 0; k < 20; k += 2) {
        const c = new T.Mesh(cg, lm);
        c.castShadow = true;
        ferris.add(c);
        ferris.userData.cabs.push([c, (k / 20) * TAU]);
      }
      const sg = [];
      for (const z of [-3, 3]) for (const s of [-1, 1]) sg.push(beamB(0, 0, z, s * 10, -22, z * 1.6, 0.7, "#e8dccb"));
      sg.push(cyl(0, 0, 0, 0.6, 0.6, 7, "#c4513d", 10, Math.PI / 2));
      const s2 = new T.Mesh(merge(sg), lm);
      s2.castShadow = true;
      ferris.add(s2);
      sc.add(ferris);
    }
    // lighthouse, dam, water tower, letters on the hill, cranes, ship, gas stations, drive-in, observatory
    {
      const g = [],
        y = M.terr(-1325, -1455);
      for (let k = 0; k < 6; k++)
        g.push(cyl(-1325, y + 3 + k * 5, -1455, 3.6 - k * 0.28, 3.9 - k * 0.28, 5, k % 2 ? "#d8412f" : "#f7f2ea", 18));
      g.push(
        cyl(-1325, y + 31, -1455, 3.3, 3.3, 0.6, "#2a2a33", 18),
        cyl(-1325, y + 33, -1455, 1.8, 1.8, 3.6, "#ffe9b0", 14),
        [new T.ConeGeometry(2.4, 2.2, 14), "#d8412f", M4(-1325, y + 36, -1455)],
        box(-1312, y - 0.5, -1448, 10, 10, 8, "#f7f2ea"),
      );
      M.addSolid(-1329, -1321, -1459, -1451, 0, 80);
      beam = new T.Mesh(
        new T.ConeGeometry(22, 240, 20, 1, true).translate(0, -120, 0).rotateZ(Math.PI / 2),
        glowMat({
          side: T.DoubleSide,
          vertexShader:
            "varying float u;varying vec3 n,v;void main(){u=position.x/240.;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);v=q.xyz;gl_Position=projectionMatrix*q;}",
          fragmentShader:
            "uniform float uNight,uPow;varying float u;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.);gl_FragColor=vec4(vec3(1.,.9,.65)*e*pow(clamp(1.-abs(u),0.,1.),1.6)*.3*uNight,1.);}",
        }),
      );
      beam.position.set(-1325, y + 33, -1455);
      sc.add(beam);
      const wt = [850, 555],
        wy = 24;
      g.push(
        [new T.SphereGeometry(5.5, 18, 12), "#e9e1d0", M4(wt[0], wy + 24, wt[1], 0, 0, 0, 1, 0.8, 1)],
        cyl(wt[0], wy + 11, wt[1], 1, 1.2, 22, "#cfc6b4", 10),
      );
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        g.push(
          beamB(
            wt[0] + Math.cos(a) * 4.6,
            wy + 22,
            wt[1] + Math.sin(a) * 4.6,
            wt[0] + Math.cos(a) * 7,
            wy - 1,
            wt[1] + Math.sin(a) * 7,
            0.35,
            "#cfc6b4",
          ),
        );
      }
      const letters = {
        G: ["01110", "10001", "10000", "10111", "10001", "01110"],
        A: ["01110", "10001", "10001", "11111", "10001", "10001"],
        L: ["10000", "10000", "10000", "10000", "10000", "11111"],
        E: ["11111", "10000", "11110", "10000", "10000", "11111"],
      };
      [..."GALE"].forEach((c, k) => {
        const lx = -92,
          lz = -245.4 + k * 27; // read left to right from the city
        letters[c].forEach((row, r) =>
          [...row].forEach((b, q) => {
            if (b === "1") {
              const z = lz + q * 3.6,
                x = lx,
                gy = M.terr(x, z);
              g.push(
                box(
                  x,
                  Math.max(...[0, 1, 2, 3, 4].map((t) => M.terr(x, lz + t * 3.6))) + 2 + (5 - r) * 3.7,
                  z,
                  1,
                  3.7,
                  3.6,
                  "#fbf6ec",
                ),
              );
              if (r === 5) g.push(box(x + 1.4, gy + 1, z, 0.4, 8, 0.4, "#6b625a"));
            }
          }),
        );
      });
      for (const cx of [-790, -790]) {
      }
      for (const z of [800, 850]) {
        const x = -792,
          b = "#e07a2f";
        for (const [a, c] of [
          [-7, -9],
          [7, -9],
          [-7, 9],
          [7, 9],
        ])
          g.push(box(x + a + 16, 18, z + c, 1.4, 36, 1.4, b));
        g.push(
          box(x - 6, 37, z - 9, 64, 1.8, 1.4, b),
          box(x - 6, 37, z + 9, 64, 1.8, 1.4, b),
          box(x + 16, 44, z, 1.4, 16, 18, b),
          beamB(x + 16, 52, z, x - 36, 38, z, 0.5, b),
          beamB(x + 16, 52, z, x + 25, 38, z, 0.5, b),
          box(x - 12, 33, z, 5, 3, 5, "#33363f"),
        );
      }
      const sx = -846,
        sz = 825;
      g.push(
        box(sx, 2.5, sz, 22, 9, 120, "#2f4858"),
        box(sx, -1, sz, 21, 3, 116, "#8c2f1f"),
        box(sx, 13, sz + 46, 18, 14, 12, "#f0ece2"),
        box(sx, 21, sz + 46, 24, 2.4, 7, "#f0ece2"),
        cyl(sx, 25, sz + 50, 1.8, 2, 7, "#d99a3a", 10),
      );
      for (let a = 0; a < 6; a++)
        for (let b = 0; b < 3; b++)
          for (let c = 0; c < 2 + (a % 2); c++)
            g.push(
              box(
                sx - 7 + b * 7,
                8.4 + c * 2.7,
                sz - 44 + a * 13.5,
                6.4,
                2.6,
                12.4,
                ["#c4513d", "#2f6f8f", "#d99a3a", "#4d7f5a", "#c9c4b8"][(a + b * 2 + c) % 5],
              ),
            );
      M.addSolid(sx - 11, sx + 11, sz - 60, sz + 60, -3, 12);
      for (const [x, z, y] of [
        [-240, -24, null],
        [660, 600, null],
        [1050, 1230, null],
      ]) {
        const Y = M.terr(x, z);
        g.push(box(x, Y + 5.6, z, 20, 0.9, 12, "#f7f2ea"), box(x, Y + 5.05, z, 20.3, 0.25, 12.3, "#ff6b5b"));
        for (const a of [-7, 7])
          g.push(box(x + a, Y + 2.7, z, 0.5, 5.4, 0.5, "#ddd"), box(x + a, Y + 1, z, 1.1, 2, 0.8, "#e8412f"));
        g.push(box(x, Y + 2, z - 14, 16, 4, 8, "#efe6d6"));
        M.addSolid(x - 8, x + 8, z - 18, z - 10, Y - 3, Y + 4);
      }
      const ox = -1430,
        oz = 1040,
        oy = M.terr(ox, oz);
      g.push(
        cyl(ox, oy + 4, oz, 9, 9.6, 9, "#efe9de", 24),
        [new T.SphereGeometry(9, 24, 12, 0, TAU, 0, Math.PI / 2), "#c9d3d6", M4(ox, oy + 8.4, oz)],
        box(ox, oy + 13, oz + 7, 2.4, 9, 4, "#4a525a", 0, -0.5),
      );
      M.addSolid(ox - 8, ox + 8, oz - 8, oz + 8, oy - 3, oy + 16);
      for (const [x, z] of M.SWITCH) {
        const y = M.terr(x, z);
        g.push(
          box(x, y + 1.2, z, 3.4, 2.6, 1.6, "#5f7f78"),
          box(x, y + 2.6, z, 3.7, 0.2, 1.9, "#3f5a54"),
          box(x + 0.8, y + 1.3, z + 0.84, 0.8, 1.4, 0.06, "#ffd23f"),
          box(x - 3, y + 1.6, z, 1.6, 3.4, 1.6, "#6b7280"),
        );
        for (const q of [-0.4, 0, 0.4]) g.push(cyl(x - 3 + q, y + 3.8, z, 0.09, 0.13, 1, "#b98f6a", 7));
        M.addSolid(x - 4, x + 1.8, z - 0.9, z + 0.9, y - 2, y + 3.2);
      }
      for (const [x, z] of M.PADS) {
        const y = M.terr(x, z);
        g.push(
          cyl(x, y + 0.04, z, 8, 8, 0.2, "#3a3a42", 28),
          cyl(x, y + 0.08, z, 7.4, 7.4, 0.2, "#ffc72c", 28),
          cyl(x, y + 0.1, z, 6.9, 6.9, 0.2, "#3a3a42", 28),
          box(x - 1.6, y + 0.16, z, 0.7, 0.12, 5, "#fff"),
          box(x + 1.6, y + 0.16, z, 0.7, 0.12, 5, "#fff"),
          box(x, y + 0.16, z, 2.6, 0.12, 0.7, "#fff"),
        );
      }
      for (const z of [925, 950])
        for (let x = -866; x < -738; x += 9)
          g.push(cyl(x, 0.5, z - 2.4, 0.22, 0.22, 6, "#5b4433", 6), cyl(x, 0.5, z + 2.4, 0.22, 0.22, 6, "#5b4433", 6));
      for (const z of [925, 950]) g.push(box(-802, 3.25, z, 132, 0.3, 5.6, "#9a7450"));
      add(g, 1, 1);
      // the drive-in: a screen that actually plays something
      {
        const x = 560,
          z = 705,
          y = M.terr(x, z);
        screenM = new T.Mesh(
          new T.PlaneGeometry(34, 16),
          new T.ShaderMaterial({
            uniforms: U,
            vertexShader:
              "varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
            fragmentShader:
              FN +
              "varying vec2 u;varying vec3 w;void main(){vec2 p=(u-.5)*vec2(2.1,1.);float t=uT*.35;vec3 c=mix(vec3(.9,.3,.35),vec3(.1,.08,.35),u.y+.15*sin(t));float s=length(p-vec2(.25*sin(t*.4),.05));c=mix(c,vec3(1.,.85,.4),smoothstep(.22,.21,s)*step(.5,fract(p.y*14.+t)+step(0.,p.y)));float r=abs(fract((p.x)*3./(.02+max(-p.y,0.))*.08)-.5);if(p.y<-.02)c=mix(vec3(.08,.02,.2),vec3(1.,.25,.7),smoothstep(.06,.0,r)+smoothstep(.12,0.,abs(fract(1./(-p.y+.02)*.25+t*3.)-.5)-.38));float car=step(abs(p.x-.1*sin(t*1.7)),.09)*step(abs(p.y+.3),.045);c=mix(c,vec3(.02),car);c*=.9+.1*sin(u.y*400.);gl_FragColor=vec4(fogIt(c*(.35+1.5*uNight)*uPow,w),1.);}",
          }),
        );
        screenM.position.set(x, y + 12, z);
        screenM.rotation.y = Math.PI;
        sc.add(screenM);
        add([
          box(x, y + 12, z + 0.7, 36, 18, 1, "#e8e0d2"),
          box(x - 12, y + 3, z + 2, 1, 9, 3, "#8a7f74"),
          box(x + 12, y + 3, z + 2, 1, 9, 3, "#8a7f74"),
        ]);
        M.addSolid(x - 17, x + 17, z - 1, z + 3, y - 3, y + 20);
      }
    }
    // stunt ramps
    {
      const g = [];
      for (const [x, z, r, l, h] of M.RAMPS) {
        const y = M.ground(x - (Math.sin(r) * l) / 2, z - (Math.cos(r) * l) / 2),
          n = 6;
        for (let k = 0; k < n; k++) {
          const a = k / n,
            b = (k + 1) / n,
            ya = h * a ** 1.5,
            yb = h * b ** 1.5,
            m = (a + b) / 2 - 0.5,
            ang = -Math.atan2(yb - ya, l / n);
          g.push(
            box(
              x + Math.sin(r) * m * l,
              y + (ya + yb) / 2 - 0.12,
              z + Math.cos(r) * m * l,
              6,
              0.24,
              (l / n) * 1.12,
              k % 2 ? "#ffd23f" : "#1d1a26",
              r,
              ang,
            ),
          );
        }
        g.push(
          box(x + Math.sin(r) * l * 0.42, y + h * 0.36, z + Math.cos(r) * l * 0.42, 5, h * 0.75, 0.4, "#4a4450", r),
        );
      }
      add(g);
    }
    // containers, sun rows, pylons and wires
    {
      const m = inst(
        new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
        mat(
          "MeshLambertMaterial",
          { color: "#fff" },
          { fc: "diffuseColor.rgb*=.75+.3*step(.5,fract((abs(wn.x)>.5?vW.z:vW.x)*1.8));" },
        ),
        M.boxes.length,
        { cast: 1 },
      );
      M.boxes.forEach(([x, y, z, w, h, d, c], i) => {
        setM(m, i, x, y, z, 0, w, h, d);
        m.setColorAt(i, C(c));
      });
    }
    {
      const g = merge([[new T.BoxGeometry(15, 0.12, 4.4), "#10224a", M4(0, 0, 0, 0.42)]]),
        m = inst(
          g,
          mat(
            "MeshLambertMaterial",
            { vertexColors: true },
            {
              fc: "vec2 k=fract(vec2(vW.x*.9,dot(vW,vec3(0.,.4,.9))*.9));diffuseColor.rgb=mix(vec3(.03,.06,.16),vec3(.35,.4,.5),max(step(k.x,.05),step(k.y,.05)));em+=skyBase(reflect(wv,wn))*(.12+.8*pow(1.-abs(dot(wv,wn)),3.));",
            },
          ),
          M.panels.length,
          { cast: 1 },
        );
      M.panels.forEach(([x, y, z], i) => setM(m, i, x, y, z));
    }
    {
      const a = [],
        q = (x1, y1, x2, y2, w = 0.3) => a.push(beamB(x1, y1, 0, x2, y2, 0, w, "#7a7f88"));
      q(-3.4, 0, -0.8, 26);
      q(3.4, 0, 0.8, 26);
      q(-0.8, 26, 0, 33);
      q(0.8, 26, 0, 33);
      for (let k = 0; k < 6; k++) {
        const y = k * 4.3,
          w = 3.4 - y * 0.1,
          v = 3.4 - (y + 4.3) * 0.1;
        q(-w, y, v, y + 4.3, 0.16);
        q(w, y, -v, y + 4.3, 0.16);
      }
      for (const y of [21, 26]) {
        q(-7, y, 7, y, 0.3);
        q(-7, y, 0, y + 2.6, 0.18);
        q(7, y, 0, y + 2.6, 0.18);
      }
      const m = inst(merge(a), lm, M.pylons.length, { cast: 1 });
      M.pylons.forEach(([x, y, z, r], i) => setM(m, i, x, y - 0.5, z, r));
      const p = [];
      for (let i = 0; i < M.pylons.length - 1; i++) {
        const A = M.pylons[i],
          B = M.pylons[i + 1];
        for (const s of [-7, 7])
          for (const h of [21, 26])
            for (let k = 0; k < 12; k++)
              for (const u of [k / 12, (k + 1) / 12])
                p.push(
                  lerp(A[0] + Math.cos(A[3]) * s, B[0] + Math.cos(B[3]) * s, u),
                  lerp(A[1], B[1], u) + h - 1 - Math.sin(u * Math.PI) * 7,
                  lerp(A[2] - Math.sin(A[3]) * s, B[2] - Math.sin(B[3]) * s, u),
                );
      }
      const lg = new T.BufferGeometry();
      lg.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      sc.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: "#15131c", fog: false })));
    }
    // turbines, full size
    {
      const n = M.turbines.length,
        BL = 52,
        HUB = 84,
        w = mat(
          "MeshLambertMaterial",
          { color: "#f4f3f0" },
          { fc: "em+=skyBase(reflect(wv,wn))*.12*pow(1.-abs(dot(wv,wn)),3.);" },
        ),
        S = 14,
        P = 8,
        v = [],
        ix = [];
      for (let i = 0; i <= S; i++) {
        const u = i / S,
          rr = 1.6 + u * (BL - 1.6),
          ch = u < 0.18 ? lerp(2, 4.3, u / 0.18) : lerp(4.3, 0.5, Math.pow((u - 0.18) / 0.82, 0.8)),
          th = u < 0.18 ? lerp(2, 1.1, u / 0.18) : lerp(1.1, 0.12, (u - 0.18) / 0.82),
          tw = lerp(0.42, -0.03, Math.pow(u, 0.6));
        for (let j = 0; j < P; j++) {
          const a = (j / P) * TAU,
            px = (Math.cos(a) * 0.5 + 0.12) * ch,
            pz = Math.sin(a) * th * 0.5;
          v.push(px * Math.cos(tw) - pz * Math.sin(tw), rr, px * Math.sin(tw) + pz * Math.cos(tw) + u * u * 2.4);
        }
      }
      for (let i = 0; i < S; i++)
        for (let j = 0; j < P; j++) {
          const a = i * P + j,
            b = i * P + ((j + 1) % P);
          ix.push(a, b, a + P, b, b + P, a + P);
        }
      const bg = new T.BufferGeometry();
      bg.setAttribute("position", new T.Float32BufferAttribute(v, 3));
      bg.setIndex(ix);
      bg.computeVertexNormals();
      const rot = merge(
        [0, 1, 2]
          .map((k) => [bg, "#fff", M4(0, 0, 0, 0, 0, (k * TAU) / 3)])
          .concat([[new T.SphereGeometry(2.3, 16, 12), "#fff", M4(0, 0, 0.4, 0, 0, 0, 1, 1, 1.3)]]),
      );
      turb = {
        BL,
        HUB,
        tw: inst(new T.CylinderGeometry(1.55, 2.7, HUB, 20, 1).translate(0, HUB / 2, 0), w, n, { cast: 1 }),
        na: inst(
          merge([
            [new T.CapsuleGeometry(2.3, 8, 4, 14).rotateX(Math.PI / 2), "#fff", M4(0, 0, -4.6)],
            box(0, 2.5, -7, 1.6, 1, 2, "#d8d4d0"),
          ]),
          w,
          n,
          { cast: 1 },
        ),
        ro: inst(rot, w, n, { cast: 1, dyn: 1 }),
        a: M.turbines.map((t) => t.ph),
        yaw: -1.35,
        pw: 1,
      };
      M.turbines.forEach((t, i) => {
        setM(turb.tw, i, t.x, t.y - 1, t.z, 0, 1);
        setM(turb.na, i, t.x, t.y + HUB + 1, t.z, turb.yaw, 1);
      });
      const p = [];
      M.turbines.forEach((t) => p.push(t.x, t.y + HUB + 5, t.z));
      for (const r of M.roofs) p.push(r[0], r[1] + r[3] + 1, r[2]);
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      glow = new T.Points(
        g,
        glowMat({
          uniforms: { m: { value: sprite }, px: { value: 1 } },
          vertexShader:
            "uniform float px;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=px*clamp(2200./-v.z,3.,70.);}",
          fragmentShader:
            "uniform sampler2D m;uniform float uT,uNight,uPow;void main(){float b=step(fract(uT*.66),.32);gl_FragColor=vec4(vec3(1.,.08,.06)*texture2D(m,gl_PointCoord).a*b*(.15+1.6*uNight),1.);}",
        }),
      );
      glow.frustumCulled = false;
      glow.layers.enable(1);
      sc.add(glow);
    }
    // balloons over the flats, an airship over the city
    for (let k = 0; k < 5; k++) {
      const a = [];
      const cs = [
        ["#ff6b5b", "#ffd23f"],
        ["#2bb3c0", "#f7f2ea"],
        ["#e85d9e", "#ffb35c"],
        ["#3f7fd0", "#ffd23f"],
        ["#8d5ad0", "#ff9ac2"],
      ][k];
      for (let s = 0; s < 12; s++)
        a.push([
          new T.SphereGeometry(9, 2, 14, (s / 12) * TAU, TAU / 12),
          cs[s % 2],
          M4(0, 14, 0, 0, 0, 0, 1, 1.15, 1),
        ]);
      a.push(box(0, -0.4, 0, 2.6, 1.8, 2.6, "#7a5236"));
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        a.push(beamB(x, 0, z, x * 3, 6, z * 3, 0.08, "#4a3a2e"));
      const m = new T.Mesh(
        merge(a),
        mat(
          "MeshLambertMaterial",
          { vertexColors: true },
          { fc: "em+=diffuseColor.rgb*(uNight*.5*(.6+.4*sin(uT*3.+vW.x)));" },
        ),
      );
      m.userData = { x: 950 + k * 110 - (k % 2) * 60, z: 1250 + ((k * 173) % 260), y: 70 + k * 22, p: k * 1.7 };
      m.castShadow = true;
      sc.add(m);
      balloons.push(m);
    }
    {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 64;
      const g = c.getContext("2d");
      g.fillStyle = "#000";
      g.fillRect(0, 0, 1024, 64);
      g.fillStyle = "#ffc93f";
      g.font = '700 46px "Barlow Condensed",sans-serif';
      g.textBaseline = "middle";
      g.fillText("GALE COUNTY  •  WIND 24 MPH  •  SURF 5 FT  •  DRIVE LIKE YOU LIVE HERE  •  ", 8, 34);
      const t = new T.CanvasTexture(c);
      t.wrapS = T.RepeatWrapping;
      airship = new T.Group();
      const m = new T.Mesh(
        merge([
          [new T.SphereGeometry(10, 24, 16), "#f2eee6", M4(0, 0, 0, 0, 0, 0, 1, 1, 3.4)],
          [new T.SphereGeometry(10.1, 24, 6, 0, TAU, 1.25, 0.5), "#ff6b5b", M4(0, 0, 0, 0, 0, 0, 1, 1, 3.4)],
          box(0, -11, 4, 3, 3, 9, "#33363f"),
          box(0, 8, -30, 0.6, 10, 9, "#ff6b5b"),
          box(0, -8, -30, 0.6, 10, 9, "#ff6b5b"),
          box(8, 0, -30, 10, 0.6, 9, "#ff6b5b"),
          box(-8, 0, -30, 10, 0.6, 9, "#ff6b5b"),
        ]),
        lm,
      );
      m.layers.enable(1);
      airship.add(m);
      for (const s of [-1, 1]) {
        const p = new T.Mesh(
          new T.PlaneGeometry(34, 5),
          new T.ShaderMaterial({
            uniforms: { ...U, tx: { value: t } },
            vertexShader:
              "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
            fragmentShader:
              "uniform sampler2D tx;uniform float uT,uNight;varying vec2 u;void main(){vec2 p=vec2(u.x*.42+uT*.03,u.y);vec2 q=floor(p*vec2(420.,22.))/vec2(420.,22.);gl_FragColor=vec4(texture2D(tx,q).rgb*(.8+1.8*uNight)+.012,1.);}",
          }),
        );
        p.position.set(s * 10.2, 1, 0);
        p.rotation.y = (s * Math.PI) / 2;
        p.layers.enable(1);
        airship.add(p);
      }
      sc.add(airship);
    }
    // rain
    {
      const n = 2600,
        p = new Float32Array(n * 6),
        e = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const a = R(),
          b = R(),
          c = R();
        p.set([a, b, c, a, b, c], i * 6);
        e.set([0, 1], i * 2);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(p, 3));
      g.setAttribute("e", new T.BufferAttribute(e, 1));
      rain = new T.LineSegments(
        g,
        glowMat({
          uniforms: { c0: { value: V() } },
          vertexShader:
            "attribute float e;uniform vec3 c0;uniform float uT;varying float a;void main(){vec3 S=vec3(46.,24.,46.);vec3 p=mod(position*S-vec3(uT*-3.,uT*26.,0.)-c0,S)-S*.5+c0;p.y+=e*.75;p.x+=e*-.09;a=1.-e*.8;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
          fragmentShader:
            "uniform float uNight,uStorm;varying float a;void main(){gl_FragColor=vec4(vec3(.5,.58,.7)*a*(.3-.12*uNight)*uStorm,1.);}",
        }),
      );
      rain.frustumCulled = false;
      rain.visible = false;
      sc.add(rain);
    }
  }
  function post() {
    fcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const fv = "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}";
    mBright = new T.ShaderMaterial({
      uniforms: { t: { value: null } },
      vertexShader: fv,
      fragmentShader:
        "uniform sampler2D t;varying vec2 u;void main(){vec3 c=clamp(texture2D(t,u).rgb,vec3(0.),vec3(7.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.9,l),1.);}",
    });
    mBlur = new T.ShaderMaterial({
      uniforms: { t: { value: null }, d: { value: new T.Vector2() } },
      vertexShader: fv,
      fragmentShader:
        "uniform sampler2D t;uniform vec2 d;varying vec2 u;void main(){vec3 c=texture2D(t,u).rgb*.19;float w[5];w[0]=.162;w[1]=.115;w[2]=.068;w[3]=.038;w[4]=.022;for(int i=0;i<5;i++){vec2 o=d*(float(i)*1.6+1.2);c+=(texture2D(t,u+o).rgb+texture2D(t,u-o).rgb)*w[i];}gl_FragColor=vec4(c,1.);}",
    });
    mRays = new T.ShaderMaterial({
      uniforms: { t: { value: null }, s: { value: new T.Vector3() } },
      vertexShader: fv,
      fragmentShader:
        "uniform sampler2D t;uniform vec3 s;varying vec2 u;void main(){vec2 d=(s.xy-u)/18.;vec2 p=u;vec3 c=vec3(0.);float w=1.;for(int i=0;i<16;i++){p+=d;vec3 k=texture2D(t,p).rgb;c+=min(k,vec3(3.))*w;w*=.93;}gl_FragColor=vec4(c/16.*s.z,1.);}",
    });
    mComp = new T.ShaderMaterial({
      uniforms: {
        t: { value: null },
        b: { value: null },
        r: { value: null },
        k: { value: 1 },
        rk: { value: 0 },
        uT: U.uT,
        ex: { value: 1 },
        sp: { value: 0 },
        fade: { value: 0 },
        nt: U.uNight,
        sat: { value: 1 },
      },
      vertexShader: fv,
      fragmentShader:
        "uniform sampler2D t,b,r;uniform float k,rk,uT,ex,sp,fade,nt,sat;varying vec2 u;void main(){vec2 q=u-.5;float r2=dot(q,q);vec3 c;if(sp>.01){c=vec3(0.);for(int i=0;i<7;i++){float f=1.-float(i)*.011*sp*smoothstep(.02,.25,r2);c+=texture2D(t,.5+q*f).rgb;}c/=7.;}else c=texture2D(t,u).rgb;c+=texture2D(b,u).rgb*k+texture2D(r,u).rgb*rk;c*=1.-r2*.7;c*=ex;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat*1.06);c=mix(c,c*vec3(.96,1.,1.08)+vec3(.0,.004,.018),nt*.5*(1.-l));c+=(1.-smoothstep(0.,.55,l))*vec3(.012,.004,.02);c+=(fract(sin(dot(u*vec2(913.,717.)+fract(uT),vec2(12.98,78.23)))*43758.5)-.5)*.022;gl_FragColor=vec4(c*(1.-fade),1.);}",
    });
    fsq = new T.Mesh(new T.PlaneGeometry(2, 2), mComp);
    fsq.frustumCulled = false;
    rcam = new T.PerspectiveCamera();
    rcam.layers.set(1);
  }
  const size = (w, h, dpr) => {
    W = w;
    H = h;
    const pr = dpr * [1, 0.8, 0.62, 0.5][Q];
    rn.setPixelRatio(1);
    const a = Math.max(2, Math.round(w * pr)),
      b = Math.max(2, Math.round(h * pr));
    rn.setSize(a, b, false);
    for (const t of [rt, b1, b2, b3, rrt]) t?.dispose();
    const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    rt = new T.WebGLRenderTarget(a, b, { ...o, samples: Q > 1 ? 0 : 4 });
    const x = Math.max(2, a >> 2),
      y = Math.max(2, b >> 2),
      n = { ...o, depthBuffer: false };
    b1 = new T.WebGLRenderTarget(x, y, n);
    b2 = new T.WebGLRenderTarget(x, y, n);
    b3 = new T.WebGLRenderTarget(x, y, n);
    rrt = new T.WebGLRenderTarget(Math.max(2, a >> 1), Math.max(2, b >> 1), o);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    for (const p of [lampPts, glow, ferris?.userData.lights, ...ptsX]) if (p) p.material.uniforms.px.value = b / 500;
  };
  const ptsX = [],
    pass = (m, to) => {
      fsq.material = m;
      rn.setRenderTarget(to);
      rn.render(fsq, fcam);
    };
  // ---- the day, hour by hour: top, middle, horizon, sun colour, sky light
  const KEY = [
    [0, "#04051a", "#0b1033", "#1b2656", "#8fa6ff", "#2b3a78"],
    [4.6, "#0a0f33", "#2a2a66", "#6a4f86", "#8fa6ff", "#3a4486"],
    [5.7, "#26357c", "#8a6aa6", "#ff9f86", "#ffb27a", "#7a78b0"],
    [6.7, "#3a69b8", "#b9a9c4", "#ffc890", "#ffcf94", "#a4b0d2"],
    [8.5, "#2a6fc6", "#7fb2e4", "#d8e6ec", "#fff0d2", "#b6d2ee"],
    [13, "#1f63c0", "#6fb0ea", "#c6e0ee", "#fff6e4", "#bcdaf4"],
    [16.4, "#2c6cbc", "#8fb4dc", "#f2cfae", "#ffe2ae", "#bccfe6"],
    [18, "#3a509f", "#c97fa4", "#ff9f62", "#ffa35c", "#b698c2"],
    [18.8, "#2e2f82", "#b8568f", "#ff7d4a", "#ff8648", "#8a6aae"],
    [19.6, "#17164f", "#5f3688", "#dc6a86", "#ff8268", "#5a50a0"],
    [20.6, "#090b2c", "#241f5c", "#6d3f86", "#8fa6ff", "#35397c"],
    [22, "#04051a", "#0b1033", "#1b2656", "#8fa6ff", "#2b3a78"],
    [24, "#04051a", "#0b1033", "#1b2656", "#8fa6ff", "#2b3a78"],
  ].map((k) => [k[0], ...k.slice(1).map(C)]);
  const pal = [C(), C(), C(), C(), C()];
  const light = (h, st) => {
    let i = 0;
    while (i < KEY.length - 2 && h > KEY[i + 1][0]) i++;
    const a = KEY[i],
      b = KEY[i + 1],
      u = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    for (let j = 0; j < 5; j++) pal[j].copy(a[j + 1]).lerp(b[j + 1], u);
    const g = C("#4b5260"),
      n = clamp(h > 12 ? (h - 18.9) / 1.5 : (6.1 - h) / 1.3, 0, 1);
    if (st) {
      for (let j = 0; j < 3; j++)
        pal[j].lerp(g.clone().multiplyScalar([0.32, 0.5, 0.72][j] * (1 - n * 0.86)), st * 0.85);
    }
    U.uTop.value.copy(pal[0]);
    U.uMid.value.copy(pal[1]);
    U.uHor.value.copy(pal[2]);
    const ph = (Math.PI * (h - 5.9)) / 13.3;
    U.uSun.value.set(Math.cos(ph), Math.sin(ph) * 0.88, 0.34).normalize();
    U.uSunC.value.copy(pal[3]);
    U.uSunA.value = clamp(sm(-0.07, 0.06, U.uSun.value.y) * (1 - st * 0.75), 0, 1);
    const mp = Math.PI * (((h + 24 - 19.4) % 24) / 10.6);
    U.uMoon.value.set(Math.cos(mp) * -0.9, Math.max(Math.sin(mp) * 0.62, -0.3), -0.55).normalize();
    U.uNight.value = n;
    U.uMoonA.value = n * (1 - st * 0.9);
    U.uLit.value = clamp(h > 12 ? (h - 17.6) / 2.6 : (6.6 - h) / 1.2, 0, 1) * (h < 5 && h > 1 ? 0.55 : 1);
    U.uStorm.value = st;
    return n;
  };
  const v1 = V(),
    v2 = V(),
    mm = new T.Matrix4(),
    q1 = new T.Quaternion(),
    q2 = new T.Quaternion(),
    UP = V(0, 1, 0),
    ZZ = V(0, 0, 1);
  let fT = 0,
    lastF = [1e9, 1e9],
    boltT = 0,
    next = 4,
    bolt,
    frameN = 0,
    expo = 1;
  const lightning = (o) => {
    if (!bolt) {
      bolt = new T.Mesh(
        new T.BufferGeometry(),
        new T.MeshBasicMaterial({ color: new T.Color(7, 6.6, 10), fog: false, side: T.DoubleSide }),
      );
      bolt.frustumCulled = false;
      sc.add(bolt);
    }
    const p = [],
      a = Math.random() * TAU,
      X = cam.position.x + Math.cos(a) * 1400,
      Z = cam.position.z + Math.sin(a) * 1400,
      rx = -Math.sin(a),
      rz = Math.cos(a),
      seg = (s, y, n, w) => {
        for (let i = 0; i < n; i++) {
          const t = s + (Math.random() - 0.5) * 60,
            yy = y - 46;
          p.push(
            X + rx * (s - w),
            y,
            Z + rz * (s - w),
            X + rx * (s + w),
            y,
            Z + rz * (s + w),
            X + rx * (t + w),
            yy,
            Z + rz * (t + w),
            X + rx * (s - w),
            y,
            Z + rz * (s - w),
            X + rx * (t + w),
            yy,
            Z + rz * (t + w),
            X + rx * (t - w),
            yy,
            Z + rz * (t - w),
          );
          if (w > 1.4 && Math.random() < 0.35) seg(t, yy, 4, w * 0.45);
          s = t;
          y = yy;
        }
      };
    seg(0, 620, 14, 3.4);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    bolt.geometry.dispose();
    bolt.geometry = g;
    bolt.visible = true;
    boltT = 0.32;
    U.uFlash.value = o.still ? 0.15 : 0.75;
    o.thunder?.();
  };
  // ---- one frame
  function frame(o) {
    const dt = o.dt,
      c = o.cam;
    U.uT.value = o.time;
    frameN++;
    const n = light(o.hour, o.storm);
    U.uWet.value += ((o.storm > 0.4 ? 1 : 0) - U.uWet.value) * Math.min(1, dt * 0.12);
    if (o.storm > 0.6) U.uWet.value = Math.max(U.uWet.value, 0.6);
    U.uPow.value = o.power;
    U.uWind.value = 1 + o.storm * 2.2;
    U.uFog.value = lerp(lerp(0.00019, 0.00026, n), 0.0009, o.storm);
    cam.fov = c.fov;
    cam.updateProjectionMatrix();
    cam.position.set(c.x, c.y, c.z);
    cam.up.set(0, 1, 0);
    cam.lookAt(c.tx, c.ty, c.tz);
    if (c.roll) cam.rotateZ(c.roll);
    cam.updateMatrixWorld();
    sky.position.copy(cam.position);
    const fx = o.fx,
      fz = o.fz,
      fy = o.fy;
    const day = U.uSunA.value,
      ld = day > 0.06 ? U.uSun.value : U.uMoon.value;
    v1.copy(ld);
    v1.y = Math.max(v1.y, 0.16);
    v1.normalize();
    const S = Q > 0 ? 62 : 80,
      tx = ((S * 2) / 2048) * 4;
    v2.set(Math.round(fx / tx) * tx, fy, Math.round(fz / tx) * tx);
    sun.target.position.copy(v2);
    sun.position.copy(v2).addScaledVector(v1, 420);
    const sh = sun.shadow.camera;
    if (sh.right !== S) {
      sh.left = sh.bottom = -S;
      sh.right = sh.top = S;
      sh.near = 30;
      sh.far = 900;
      sh.updateProjectionMatrix();
    }
    sun.color.copy(day > 0.06 ? pal[3] : C("#9fb4ff"));
    sun.intensity = (day > 0.06 ? 5.7 * day : 1.15 * U.uMoonA.value) + U.uFlash.value * 3;
    hemi.color.copy(pal[4]).lerp(pal[2], 0.12);
    hemi.groundColor
      .copy(pal[2])
      .multiplyScalar(0.42)
      .lerp(C("#6b5a4c").multiplyScalar(0.6 * (1 - n)), 0.5);
    hemi.intensity = lerp(2.3, 1.3, n) * (1 - o.storm * 0.35) + U.uFlash.value * 5;
    if (grass) {
      grass.visible = Q < 3;
      grass.material.uniforms.c0.value.set(cam.position.x, 0, cam.position.z);
      grass.material.uniforms.amb.value.copy(hemi.color).multiplyScalar(hemi.intensity * 0.36);
      grass.geometry.instanceCount = Q > 1 ? 5000 : 11000;
    }
    terrainUpdate(cam.position.x, cam.position.z, 1);
    fT -= dt;
    if (fT < 0 || Math.hypot(lastF[0] - cam.position.x, lastF[1] - cam.position.z) > 22) {
      fT = 2;
      lastF = [cam.position.x, cam.position.z];
      fields[frameN % fields.length];
      for (const f of fields) f.update(cam.position.x, cam.position.z);
    }
    // turbines turn with the weather
    const ps = o.power > 0.1 || 1 ? 0.55 + 0.5 * o.storm : 0.1;
    const ry = turb.yaw;
    for (let i = 0; i < M.turbines.length; i++) {
      const t = M.turbines[i];
      if (!t.stop) turb.a[i] -= dt * ps * (0.9 + 0.2 * Math.sin(t.ph));
      q1.setFromAxisAngle(UP, ry);
      q2.setFromAxisAngle(ZZ, turb.a[i]);
      q1.multiply(q2);
      v1.set(t.x + Math.sin(ry) * 2.6, t.y + turb.HUB + 1, t.z + Math.cos(ry) * 2.6);
      mm.compose(v1, q1, v2.set(1, 1, 1));
      turb.ro.setMatrixAt(i, mm);
    }
    turb.ro.instanceMatrix.needsUpdate = true;
    {
      const f = ferris.userData,
        a = o.time * 0.1;
      f.hub.rotation.z = a;
      for (const [m, k] of f.cabs) m.position.set(Math.cos(a + k) * 18, Math.sin(a + k) * 18, 0);
    }
    beam.rotation.y = o.time * 0.7;
    beam.visible = n > 0.05;
    for (const b of balloons) {
      const u = b.userData;
      b.position.set(
        u.x + Math.sin(o.time * 0.02 + u.p) * 60,
        u.y + Math.sin(o.time * 0.05 + u.p * 2) * 10,
        u.z + Math.cos(o.time * 0.017 + u.p) * 60,
      );
      b.visible = o.storm < 0.3;
    }
    {
      const a = o.time * 0.012;
      airship.position.set(-650 + Math.cos(a) * 520, 225, Math.sin(a) * 560);
      airship.rotation.y = -a;
      airship.visible = o.storm < 0.5;
    }
    rain.visible = o.storm > 0.3;
    if (rain.visible) rain.material.uniforms.c0.value.copy(cam.position);
    U.uFlash.value = Math.max(0, U.uFlash.value - dt * 3);
    boltT -= dt;
    if (bolt) bolt.visible = boltT > 0;
    if (o.storm > 0.7 && (next -= dt) < 0) {
      next = 3 + Math.random() * 7;
      lightning(o);
    }
    // mirror pass for wet streets or the bay, whichever you're near
    const cityish =
        cam.position.x > CY.x0 - 60 &&
        cam.position.x < CY.x1 + 80 &&
        cam.position.z > CY.z0 - 80 &&
        cam.position.z < CY.z1 + 80,
      ry2 = cityish && (n > 0.05 || U.uWet.value > 0.05) ? 6.02 : cam.position.x < -560 ? 0 : -99;
    rn.info.reset();
    const refl = Q < 2 && ry2 > -50 && cam.position.y > ry2 + 0.1 && (Q === 0 || frameN % 2);
    if (refl) {
      rcam.projectionMatrix.copy(cam.projectionMatrix);
      rcam.position.set(cam.position.x, 2 * ry2 - cam.position.y, cam.position.z);
      rcam.up.set(0, 1, 0);
      rcam.lookAt(c.tx, 2 * ry2 - c.ty, c.tz);
      rcam.updateMatrixWorld();
      rcam.matrixWorldInverse.copy(rcam.matrixWorld).invert();
      U.uRVP.value.multiplyMatrices(rcam.projectionMatrix, rcam.matrixWorldInverse);
      U.uRY.value = -99;
      U.uRefl.value = null;
      sky.layers.enable(1);
      sky.position.copy(rcam.position);
      rn.setRenderTarget(rrt);
      rn.clear();
      rn.render(sc, rcam);
      sky.position.copy(cam.position);
      sky.updateMatrixWorld();
      U.uRefl.value = rrt.texture;
    }
    U.uRY.value = Q < 2 && ry2 > -50 ? ry2 : -99;
    if (U.uRY.value < -50 && cityish && Q < 2) U.uRY.value = -99;
    rn.shadowMap.enabled = Q < 3;
    sun.castShadow = Q < 3;
    rn.shadowMap.needsUpdate = Q === 0 || frameN % 2 === 0;
    rn.setRenderTarget(rt);
    rn.render(sc, cam);
    const u = mComp.uniforms;
    if (Q < 3) {
      mBright.uniforms.t.value = rt.texture;
      pass(mBright, b1);
      v1.copy(U.uSun.value).multiplyScalar(1000).add(cam.position).project(cam);
      const on = v1.z < 1 && day > 0.05 && Math.abs(v1.x) < 1.6 && Math.abs(v1.y) < 1.6 && Q < 2;
      if (on) {
        mRays.uniforms.t.value = b1.texture;
        mRays.uniforms.s.value.set(v1.x * 0.5 + 0.5, v1.y * 0.5 + 0.5, 1);
        pass(mRays, b3);
      }
      u.rk.value = on ? 0.55 * (1 - clamp(U.uSun.value.y * 1.6, 0, 0.8)) : 0;
      u.r.value = b3.texture;
      for (const r of [1, 2.6]) {
        mBlur.uniforms.t.value = b1.texture;
        mBlur.uniforms.d.value.set(r / b1.width, 0);
        pass(mBlur, b2);
        mBlur.uniforms.t.value = b2.texture;
        mBlur.uniforms.d.value.set(0, r / b1.height);
        pass(mBlur, b1);
      }
    }
    u.t.value = rt.texture;
    u.b.value = b1.texture;
    u.k.value = Q < 3 ? 0.62 : 0;
    if (Q > 2) u.rk.value = 0;
    u.ex.value = lerp(0.92, 1.5, n) * (1 + o.storm * 0.12 * (1 - n));
    u.sp.value = Q < 3 ? o.speed : 0;
    u.fade.value = o.fade || 0;
    u.sat.value = o.sat ?? 1;
    pass(mComp, null);
  }
  const warm = () => {
    for (const f of fields) f.update(cam.position.x, cam.position.z);
  };
  return {
    build,
    size,
    frame,
    mat,
    merge,
    box,
    cyl,
    beamB,
    M4,
    inst,
    setM,
    glowMat,
    Field,
    fields,
    sprite,
    U,
    UD,
    FN,
    SWAY,
    V,
    C,
    ptsX,
    warm,
    TURB: () => turb,
    get sc() {
      return sc;
    },
    get cam() {
      return cam;
    },
    get rn() {
      return rn;
    },
    get spot() {
      return spot;
    },
    get q() {
      return Q;
    },
    quality(q) {
      Q = q;
    },
    reset() {
      lastF = [1e9, 1e9];
    },
    proj(x, y, z) {
      v1.set(x, y, z).project(cam);
      return [(v1.x * 0.5 + 0.5) * W, (0.5 - v1.y * 0.5) * H, v1.z < 1];
    },
    strike() {
      next = 0;
    },
  };
})();
