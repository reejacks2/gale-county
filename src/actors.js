// Gale County: cars, people, boats and the helicopter, all built in code.
const ACT = (() => {
  const T = THREE,
    { mat, merge, box, cyl, beamB, M4, inst, U, V, C, glowMat } = GFX;
  let paint, wheels, lampP, cone, ppl, shadowMat;
  const types = {};
  // ---- car bodies are lofted from side-view stations: [z, half width, bottom, belt line, roof, roof half width]
  const ID = { paint: 0, glass: 1, dark: 2, chrome: 3, head: 4, tail: 5, blue: 7, red: 8, white: 9, amber: 10 };
  const pack = (a) => {
    const p = [],
      n = [],
      m = [];
    for (let [g, id, M] of a) {
      g = g.index ? g.toNonIndexed() : g.clone();
      if (M) g.applyMatrix4(M);
      const P = g.attributes.position,
        N = g.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        p.push(P.getX(i), P.getY(i), P.getZ(i));
        n.push(N.getX(i), N.getY(i), N.getZ(i));
        m.push(id);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
    g.setAttribute("aM", new T.Float32BufferAttribute(m, 1));
    return g;
  };
  const strip = (rows, skip) => {
    const p = [],
      I = [],
      k = rows[0].length;
    for (const r of rows) for (const q of r) p.push(...q);
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < k - 1; j++) {
        if (skip && skip(i, j)) continue;
        const a = i * k + j,
          b = a + 1,
          c = a + k,
          d = c + 1;
        I.push(a, b, c, b, d, c);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  };
  const B = (x, y, z, w, h, d, id, ry = 0, rx = 0) => [new T.BoxGeometry(w, h, d), id, M4(x, y, z, rx, ry, 0)],
    CY = (x, y, z, r, l, id, s = 14) => [new T.CylinderGeometry(r, r, l, s), id, M4(x, y, z, 0, 0, Math.PI / 2)];
  const loft = (st, solid = -9) => {
    const out = [],
      cab = (s) => s[4] - s[3] > 0.2,
      gls = (i) => (cab(st[i]) || cab(st[i + 1])) && st[i][0] >= solid;
    for (const sd of [1, -1]) {
      const row = (f) =>
        st.map((s) => {
          const r = f(s);
          if (sd < 0) r.reverse();
          return r.map((q) => [q[0] * sd, q[1], s[0]]);
        });
      out.push([
        strip(
          row((s) => [
            [0, s[2]],
            [s[1] * 0.86, s[2]],
            [s[1] * 0.97, s[2] + 0.1],
          ]),
        ),
        ID.dark,
      ]);
      out.push([
        strip(
          row((s) => [
            [s[1] * 0.97, s[2] + 0.1],
            [s[1], lerp(s[2], s[3], 0.45)],
            [s[1] * 0.985, lerp(s[2], s[3], 0.8)],
            [s[1] * 0.94, s[3]],
          ]),
        ),
        ID.paint,
      ]);
      out.push([
        strip(
          row((s) => [
            [s[1] * 0.94, s[3]],
            [s[5] * 1.02, s[4] - 0.05],
          ]),
          (i) => !gls(i),
        ),
        ID.glass,
      ]);
      out.push([
        strip(
          row((s) => [
            [s[1] * 0.94, s[3]],
            [s[5] * 1.02, s[4] - 0.05],
          ]),
          (i) => gls(i),
        ),
        ID.paint,
      ]);
      const slope = (i) => cab(st[i]) !== cab(st[i + 1]) || st[i][6] || 0;
      const top = (s) => [
        [s[5] * 1.02, s[4] - 0.05],
        [s[5] * 0.9, s[4]],
        [0, s[4] + 0.025],
      ];
      out.push([strip(row(top), (i) => slope(i)), ID.paint]);
      out.push([strip(row(top), (i) => !slope(i)), ID.glass]);
      for (const [e, q] of [
        [0, -1],
        [st.length - 1, 1],
      ]) {
        const s = st[e],
          pts = [
            [0, s[2]],
            [s[1] * 0.86, s[2]],
            [s[1] * 0.97, s[2] + 0.1],
            [s[1], lerp(s[2], s[3], 0.45)],
            [s[1] * 0.94, s[3]],
            [s[5] * 0.9, s[4]],
            [0, s[4] + 0.02],
          ],
          p = [],
          n = [];
        for (let i = 1; i < pts.length - 1; i++) {
          const t = [pts[0], pts[i], pts[i + 1]];
          if (sd * q < 0) t.reverse();
          for (const v of t) {
            p.push(v[0] * sd, v[1], s[0]);
            n.push(0, 0, q);
          }
        }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
        g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
        out.push([g, ID.paint]);
      }
    }
    return out;
  };
  const dress = (L, W, o) => {
    const z1 = L / 2,
      z0 = -L / 2,
      a = [];
    const hy = o.hy || 0.66,
      ty = o.ty || 0.72;
    for (const s of [-1, 1]) {
      a.push(
        B(s * W * 0.36, hy, z1 - 0.03, W * 0.2, 0.13, 0.12, ID.head, s * 0.12),
        B(s * W * 0.37, ty, z0 + 0.02, W * 0.22, 0.13, 0.1, ID.tail, -s * 0.1),
        B(s * (W * 0.5 + 0.09), o.my || 0.98, o.mz ?? 0.55, 0.2, 0.13, 0.1, ID.paint),
      );
      for (const z of [o.wf, -o.wr]) a.push(CY(s * (W * 0.5 - 0.19), o.r + 0.03, z, o.r * 1.17, 0.34, ID.dark, 18));
      a.push(
        B(s * W * 0.499, o.dy || 0.55, o.dz ?? 0, 0.012, 0.5, 0.018, ID.dark),
        B(s * W * 0.505, (o.my || 0.98) - 0.12, (o.dz ?? 0) - 0.18, 0.02, 0.03, 0.16, ID.chrome),
        B(s * W * 0.49, 0.3, 0, 0.04, 0.1, L * 0.5, ID.dark),
      );
    }
    a.push(
      B(0, 0.42, z1 + 0.02, W * 0.62, 0.17, 0.08, ID.dark),
      B(0, 0.36, z0 - 0.01, W * 0.7, 0.14, 0.08, ID.dark),
      B(0, hy, z1 + 0.005, W * 0.42, 0.06, 0.05, ID.chrome),
      B(0, ty - 0.14, z0 - 0.02, 0.5, 0.13, 0.03, ID.white),
      B(0, 0.4, z1 + 0.06, 0.5, 0.12, 0.02, ID.white),
    );
    return a;
  };
  const SPEC = {
    sedan: {
      n: 26,
      L: 4.7,
      W: 1.86,
      wb: 2.8,
      r: 0.34,
      acc: 8.5,
      vmax: 47,
      grip: 1,
      m: 1,
      name: "Marlin",
      st: [
        [-2.33, 0.82, 0.34, 0.86, 0.88, 0.7],
        [-2.15, 0.9, 0.28, 0.93, 0.96, 0.74],
        [-1.55, 0.93, 0.24, 0.95, 0.99, 0.72],
        [-0.85, 0.93, 0.22, 0.95, 1.42, 0.6],
        [0.0, 0.93, 0.22, 0.94, 1.46, 0.62],
        [0.55, 0.93, 0.22, 0.93, 1.38, 0.6],
        [1.2, 0.92, 0.24, 0.9, 0.94, 0.74],
        [2.05, 0.88, 0.28, 0.78, 0.81, 0.7],
        [2.33, 0.76, 0.34, 0.68, 0.7, 0.6],
      ],
    },
    coupe: {
      n: 16,
      L: 4.5,
      W: 1.96,
      wb: 2.65,
      r: 0.35,
      acc: 14,
      vmax: 66,
      grip: 1.18,
      m: 0.95,
      name: "Vireo",
      st: [
        [-2.24, 0.84, 0.34, 0.84, 0.88, 0.72],
        [-2.05, 0.95, 0.26, 0.94, 0.98, 0.76],
        [-1.45, 0.98, 0.2, 0.94, 1.02, 0.7],
        [-0.6, 0.97, 0.18, 0.9, 1.2, 0.56],
        [0.0, 0.96, 0.18, 0.86, 1.2, 0.56],
        [0.4, 0.96, 0.18, 0.83, 1.1, 0.55],
        [1.25, 0.96, 0.18, 0.78, 0.8, 0.74],
        [2.0, 0.9, 0.22, 0.62, 0.65, 0.7],
        [2.24, 0.78, 0.28, 0.52, 0.54, 0.62],
      ],
    },
    pickup: {
      n: 16,
      L: 5.5,
      W: 2.02,
      wb: 3.4,
      r: 0.42,
      acc: 8,
      vmax: 43,
      grip: 0.95,
      m: 1.5,
      name: "Burro",
      st: [
        [-2.73, 0.92, 0.5, 1.05, 1.07, 0.86],
        [-2.6, 0.98, 0.45, 1.12, 1.14, 0.9],
        [-0.72, 0.99, 0.42, 1.12, 1.14, 0.9],
        [-0.7, 0.99, 0.42, 1.14, 1.82, 0.72],
        [0.35, 0.99, 0.42, 1.14, 1.85, 0.74],
        [0.65, 0.99, 0.42, 1.13, 1.74, 0.72],
        [1.2, 0.98, 0.42, 1.12, 1.16, 0.86],
        [2.5, 0.96, 0.44, 1.04, 1.07, 0.84],
        [2.73, 0.88, 0.5, 0.96, 0.98, 0.78],
      ],
    },
    suv: {
      n: 16,
      L: 4.8,
      W: 1.98,
      wb: 2.85,
      r: 0.39,
      acc: 8.4,
      vmax: 46,
      grip: 0.95,
      m: 1.35,
      name: "Alcove",
      st: [
        [-2.36, 0.86, 0.42, 1.02, 1.04, 0.8],
        [-2.3, 0.92, 0.38, 1.06, 1.6, 0.68],
        [-1.6, 0.97, 0.34, 1.08, 1.74, 0.7],
        [0.2, 0.97, 0.34, 1.06, 1.76, 0.71],
        [0.7, 0.97, 0.34, 1.05, 1.62, 0.68],
        [1.3, 0.96, 0.36, 1.02, 1.06, 0.82],
        [2.15, 0.93, 0.4, 0.94, 0.97, 0.8],
        [2.38, 0.84, 0.44, 0.84, 0.86, 0.72],
      ],
    },
    van: {
      n: 12,
      L: 5.5,
      W: 2.08,
      wb: 3.3,
      r: 0.38,
      acc: 6.6,
      vmax: 39,
      grip: 0.85,
      m: 1.8,
      name: "Tote",
      st: [
        [-2.72, 0.98, 0.42, 1.2, 2.3, 0.88],
        [-2.6, 1.02, 0.36, 1.2, 2.42, 0.92],
        [0.9, 1.02, 0.34, 1.2, 2.42, 0.92],
        [1.35, 1.02, 0.34, 1.18, 2.2, 0.86],
        [2.1, 1, 0.36, 1.12, 1.16, 0.84],
        [2.6, 0.96, 0.4, 0.98, 1, 0.8],
        [2.74, 0.88, 0.46, 0.88, 0.9, 0.74],
      ],
    },
    buggy: {
      n: 6,
      L: 3.7,
      W: 1.9,
      wb: 2.5,
      r: 0.46,
      acc: 12.5,
      vmax: 47,
      grip: 0.92,
      m: 0.8,
      name: "Sandfly",
      open: 1,
    },
  };
  SPEC.patrol = { ...SPEC.sedan, n: 14, acc: 11.5, vmax: 58, grip: 1.1, m: 1.25, name: "Patrol Marlin" };
  SPEC.taxi = { ...SPEC.sedan, n: 10, name: "Moon Taxi" };
  const DRESS = {
    sedan: { wf: 1.42, wr: 1.38, hy: 0.62, ty: 0.76 },
    coupe: { wf: 1.36, wr: 1.3, hy: 0.55, ty: 0.78, my: 0.88, mz: 0.45, dz: -0.1, dy: 0.5 },
    pickup: { wf: 1.72, wr: 1.68, hy: 0.86, ty: 0.9, my: 1.24, mz: 0.62, dz: -0.05, dy: 0.76 },
    suv: { wf: 1.45, wr: 1.4, hy: 0.8, ty: 1.02, my: 1.14, mz: 0.72, dz: -0.1, dy: 0.7 },
    van: { wf: 1.75, wr: 1.55, hy: 0.82, ty: 1.0, my: 1.3, mz: 1.5, dz: 0.4, dy: 0.8 },
  };
  const extras = {
    pickup: [
      B(0, 1.0, -1.68, 1.6, 0.3, 1.86, ID.dark),
      B(0, 1.46, -0.86, 1.5, 0.06, 0.06, ID.dark),
      B(0.72, 1.3, -0.86, 0.07, 0.4, 0.07, ID.dark),
      B(-0.72, 1.3, -0.86, 0.07, 0.4, 0.07, ID.dark),
      B(0, 1.92, 0.1, 1.1, 0.09, 0.18, ID.amber),
    ],
    coupe: [
      B(0, 1.06, -2.05, 1.7, 0.05, 0.34, ID.dark),
      B(0.6, 0.99, -2.05, 0.05, 0.14, 0.2, ID.dark),
      B(-0.6, 0.99, -2.05, 0.05, 0.14, 0.2, ID.dark),
    ],
    suv: [B(0.62, 1.82, -0.6, 0.05, 0.06, 2.1, ID.chrome), B(-0.62, 1.82, -0.6, 0.05, 0.06, 2.1, ID.chrome)],
    patrol: [
      B(-0.36, 1.56, -0.2, 0.62, 0.12, 0.24, ID.blue),
      B(0.36, 1.56, -0.2, 0.62, 0.12, 0.24, ID.red),
      B(0, 1.55, -0.2, 1.5, 0.06, 0.3, ID.dark),
      B(0.94, 0.68, -0.25, 0.02, 0.44, 1.5, ID.white),
      B(-0.94, 0.68, -0.25, 0.02, 0.44, 1.5, ID.white),
      B(0, 0.5, 2.42, 1.2, 0.34, 0.08, ID.dark),
    ],
    taxi: [B(0, 1.6, -0.15, 0.7, 0.2, 0.24, ID.amber)],
  };
  const buggy = () => {
    const a = [],
      q = (x1, y1, z1, x2, y2, z2, w = 0.07, id = ID.dark) => {
        const b = beamB(x1, y1, z1, x2, y2, z2, w, "#fff");
        a.push([b[0], id, b[2]]);
      };
    a.push(
      B(0, 0.52, 0, 1.1, 0.16, 2.9, ID.paint),
      B(0, 0.7, 1.25, 0.8, 0.22, 0.9, ID.paint, 0, 0.12),
      B(0, 0.75, -1.25, 0.9, 0.5, 0.6, ID.dark),
      B(0.3, 0.72, -0.35, 0.46, 0.16, 0.5, ID.dark),
      B(-0.3, 0.72, -0.35, 0.46, 0.16, 0.5, ID.dark),
      B(0.3, 1.02, -0.62, 0.46, 0.6, 0.12, ID.dark),
      B(-0.3, 1.02, -0.62, 0.46, 0.6, 0.12, ID.dark),
    );
    for (const s of [-1, 1]) {
      q(s * 0.62, 0.6, 0.75, s * 0.55, 1.72, 0.1);
      q(s * 0.55, 1.72, 0.1, s * 0.55, 1.75, -0.7);
      q(s * 0.55, 1.75, -0.7, s * 0.6, 0.65, -1.35);
      q(s * 0.62, 0.6, 0.75, s * 0.6, 0.6, -1.35);
      q(s * 0.5, 0.6, 1.3, s * 0.85, 0.46, 1.25);
      q(s * 0.5, 0.6, -1.1, s * 0.85, 0.46, -1.25);
      a.push(
        B(s * 0.3, 0.86, 1.66, 0.2, 0.2, 0.1, ID.head),
        B(s * 0.36, 0.92, -1.58, 0.16, 0.1, 0.06, ID.tail),
        B(s * 0.28, 1.84, 0.1, 0.2, 0.16, 0.1, ID.head),
      );
    }
    q(-0.55, 1.72, 0.1, 0.55, 1.72, 0.1);
    q(-0.55, 1.75, -0.7, 0.55, 1.75, -0.7);
    return a;
  };
  const PFC = `float id=floor(vM+.5);vec3 pc=diffuseColor.rgb;float k=1.;vec3 rf=normalize(reflect(wv,wn));vec3 sk=rf.y>0.?skyBase(rf):mix(uHor*.4,vec3(.03),clamp(-rf.y*3.,0.,1.));float nv=abs(dot(wv,wn));float fr=.05+.95*pow(1.-nv,5.);
if(id<.5){diffuseColor.rgb=pc;em+=sk*(fr*.9+.07);em+=uSunC*uSunA*pow(max(dot(rf,uSun),0.),180.)*2.2;em+=lampAt(vW+vec3(0.,1.5,0.))*pow(max(rf.y,0.),3.)*.16;}else if(id<1.5){diffuseColor.rgb=vec3(.012,.014,.02);em+=sk*(fr*.9+.12);em+=uSunC*uSunA*pow(max(dot(rf,uSun),0.),300.)*3.;}else if(id<2.5)diffuseColor.rgb=vec3(.02);else if(id<3.5){diffuseColor.rgb=vec3(.25);em+=sk*.45;}
else if(id<4.5){diffuseColor.rgb=vec3(.5);em+=vec3(1.,.93,.76)*(.12+vL.y*4.2);}else if(id<5.5){diffuseColor.rgb=vec3(.25,.01,.01);em+=vec3(1.,.04,.03)*(vL.y*.9+vL.x*3.4);}else if(id<7.5){diffuseColor.rgb=vec3(.02,.04,.2);em+=vec3(.1,.25,1.)*vL.z*8.*step(.5,fract(uT*2.6));}else if(id<8.5){diffuseColor.rgb=vec3(.2,.02,.02);em+=vec3(1.,.05,.05)*vL.z*8.*step(.5,fract(uT*2.6+.5));}else if(id<9.5)diffuseColor.rgb=vec3(.72);else{diffuseColor.rgb=vec3(.7,.35,.05);em+=vec3(1.,.6,.12)*(.1+vL.y*.9);}`;
  function build() {
    paint = mat(
      "MeshLambertMaterial",
      { color: "#fff" },
      {
        vp: "attribute float aM;attribute vec3 aL;flat varying float vM;flat varying vec3 vL;",
        vb: "vM=aM;vL=aL;",
        fp: "flat varying float vM;flat varying vec3 vL;",
        fc: PFC,
      },
    );
    for (const k in SPEC) {
      const s = SPEC[k],
        bk = k === "patrol" || k === "taxi" ? "sedan" : k,
        g = s.open
          ? pack(buggy())
          : pack([
              ...loft(s.st, k === "van" ? 0.5 : -9),
              ...dress(s.L, s.W, { ...DRESS[bk], r: s.r }),
              ...(extras[k] || []),
            ]);
      s.wf = s.open ? 1.25 : DRESS[bk].wf;
      s.wr = s.open ? 1.25 : DRESS[bk].wr;
      const m = inst(g, paint, s.n, { cast: 1, dyn: 1, refl: 1 }),
        a = new Float32Array(s.n * 3);
      for (let i = 0; i < s.n; i++) m.setColorAt(i, C("#fff"));
      m.instanceColor.setUsage(T.DynamicDrawUsage);
      const at = new T.InstancedBufferAttribute(a, 3);
      at.setUsage(T.DynamicDrawUsage);
      g.setAttribute("aL", at);
      m.count = 0;
      types[k] = { m, at, i: 0, s };
    }
    // wheels
    {
      const a = [
        [new T.CylinderGeometry(1, 1, 0.62, 20), "#121216", M4(0, 0, 0, 0, 0, Math.PI / 2)],
        [new T.CylinderGeometry(0.66, 0.66, 0.66, 20), "#2a2b30", M4(0, 0, 0, 0, 0, Math.PI / 2)],
      ];
      for (let i = 0; i < 5; i++)
        for (const s of [-1, 1])
          a.push([new T.BoxGeometry(0.06, 1.24, 0.2), "#c9ccd2", M4(s * 0.31, 0, 0, ((i * Math.PI) / 5) * 2)]);
      a.push([new T.CylinderGeometry(0.16, 0.16, 0.72, 10), "#dfe2e6", M4(0, 0, 0, 0, 0, Math.PI / 2)]);
      wheels = inst(merge(a), mat("MeshLambertMaterial", { vertexColors: true }), 420, { cast: 1, dyn: 1 });
      wheels.count = 0;
    }
    // light glows and the light they throw on the road
    {
      const n = 460,
        g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage));
      g.setAttribute("c", new T.BufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage));
      lampP = new T.Points(
        g,
        glowMat({
          uniforms: { m: { value: GFX.sprite }, px: { value: 1 } },
          vertexShader:
            "attribute vec4 c;uniform float px;varying vec3 k;void main(){vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=px*c.a*clamp(520./-v.z,1.,220.);k=c.rgb;}",
          fragmentShader:
            "uniform sampler2D m;varying vec3 k;void main(){gl_FragColor=vec4(k*texture2D(m,gl_PointCoord).a,1.);}",
        }),
      );
      lampP.frustumCulled = false;
      lampP.layers.enable(1);
      GFX.sc.add(lampP);
      GFX.ptsX.push(lampP);
      lampP.n = 0;
    }
    cone = inst(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
      glowMat({
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        vertexShader:
          "varying vec2 u;void main(){u=vec2(position.x*2.,position.z);gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform float uNight,uStorm;varying vec2 u;void main(){float w=.22+u.y*.75;float a=exp(-pow(u.x/w,2.)*2.2)*smoothstep(0.,.08,u.y)*pow(clamp(1.-u.y,0.,1.),1.5);gl_FragColor=vec4(vec3(1.,.86,.62)*a*.5*max(uNight,uStorm*.5),1.);}",
      }),
      70,
      { dyn: 1, recv: false },
    );
    cone.renderOrder = 4;
    cone.count = 0;
    // ---- people: one body, posed in the vertex shader, so a whole crowd is one draw
    const makeBody = (hi, NP) => {
      const P = [],
        sg = (n) => (hi ? n : Math.max(4, Math.round(n * 0.5))),
        AR = hi ? 3 : 1,
        add = (g, m, part, side, col) => {
          g = g.index ? g.toNonIndexed() : g;
          if (m) g.applyMatrix4(m);
          P.push([g, part, side, col]);
        },
        tap = (r1, r2, L, s = 8) => {
          s = sg(s);
          const q = [];
          for (let i = 0; i <= AR; i++) {
            const a = ((i / AR) * Math.PI) / 2;
            q.push(new T.Vector2(Math.max(0.001, Math.sin(a) * r2), -L / 2 - Math.cos(a) * r2 * 0.7));
          }
          q.push(new T.Vector2(lerp(r1, r2, 0.45) * 1.04, L * 0.08));
          for (let i = 0; i <= AR; i++) {
            const a = ((i / AR) * Math.PI) / 2;
            q.push(new T.Vector2(Math.max(0.001, Math.cos(a) * r1), L / 2 + Math.sin(a) * r1 * 0.7));
          }
          return new T.LatheGeometry(q, s);
        },
        sph = (r, a = 8, b = 6) => new T.SphereGeometry(r, sg(a), sg(b));
      add(sph(0.15, 14, 9), M4(0, 0.93, 0, 0, 0, 0, 1.12, 0.8, 0.86), 0, 0, 2);
      {
        const pr = [
          [0.142, 0.9],
          [0.145, 0.96],
          [0.137, 1.06],
          [0.146, 1.16],
          [0.17, 1.28],
          [0.178, 1.36],
          [0.166, 1.42],
          [0.12, 1.47],
          [0.062, 1.505],
        ].map((q) => new T.Vector2(...q));
        add(new T.LatheGeometry(pr, hi ? 12 : 6), M4(0, 0, 0, 0, 0, 0, 1.12, 1, 0.72), 0, 0, 1);
      }
      add(new T.CylinderGeometry(0.052, 0.058, 0.1, 8), M4(0, 1.53, 0.005), 0, 0, 0);
      add(sph(0.105, 14, 10), M4(0, 1.665, 0.012, 0, 0, 0, 0.9, 1.16, 1), 1, 0, 0);
      add(sph(0.02, 6, 4), M4(0, 1.655, 0.118), 1, 0, 0);
      for (const s of [-1, 1]) add(sph(0.013, 6, 4), M4(s * 0.036, 1.685, 0.103), 1, 0, 5);
      add(sph(0.114, 14, 8), M4(0, 1.7, -0.014, -0.25, 0, 0, 0.95, 1.06, 1.02), 1, 0, 4);
      add(new T.CapsuleGeometry(0.085, 0.2, AR, sg(8)), M4(0, 1.57, -0.075, 0.12, 0, 0, 1.05, 1, 0.6), 1, 1, 4);
      add(sph(0.118, 12, 6), M4(0, 1.735, -0.005, 0, 0, 0, 0.98, 0.78, 1.04), 1, 2, 5);
      add(new T.CylinderGeometry(0.09, 0.1, 0.02, sg(10)), M4(0, 1.735, 0.11, 0.12, 0, 0, 1, 1, 1.1), 1, 2, 5);
      for (const s of [-1, 1]) {
        add(tap(0.064, 0.049, 0.27), M4(s * 0.205, 1.29, 0), 2, s, 1);
        add(tap(0.044, 0.031, 0.22), M4(s * 0.205, 1.05, 0), 3, s, 0);
        add(sph(0.042, 8, 6), M4(s * 0.205, 0.9, 0.012, 0, 0, 0, 0.72, 1.3, 1), 3, s, 0);
        add(tap(0.094, 0.066, 0.42, 10), M4(s * 0.088, 0.72, 0), 4, s, 2);
        add(tap(0.067, 0.046, 0.38, 10), M4(s * 0.088, 0.31, -0.004), 5, s, 6);
        add(
          new T.CapsuleGeometry(0.05, 0.15, AR, sg(7)),
          M4(s * 0.088, 0.05, 0.05, Math.PI / 2, 0, 0, 0.95, 1, 0.85),
          5,
          s,
          3,
        );
      }
      const p = [],
        n = [],
        a = [];
      for (const [g, pt, sd, co] of P) {
        const X = g.attributes.position,
          N = g.attributes.normal;
        for (let i = 0; i < X.count; i++) {
          p.push(X.getX(i), X.getY(i), X.getZ(i));
          n.push(N.getX(i), N.getY(i), N.getZ(i));
          a.push(pt, sd, co);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
      g.setAttribute("aP", new T.Float32BufferAttribute(a, 3));
      for (const [k, z] of [
        ["aA", 4],
        ["cS", 3],
        ["cT", 3],
        ["cP", 3],
        ["cH", 3],
      ]) {
        const q = new T.InstancedBufferAttribute(new Float32Array(NP * z), z);
        q.setUsage(T.DynamicDrawUsage);
        g.setAttribute(k, q);
      }
      g.userData.NP = NP;
      return g;
    };
    const VP =
      "attribute vec3 aP,cS,cT,cP,cH;attribute vec4 aA;varying vec3 vC;vec3 rx(vec3 p,float y,float a){float c=cos(a),s=sin(a);p.y-=y;p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);p.y+=y;return p;}vec3 rz(vec3 p,vec2 o,float a){float c=cos(a),s=sin(a);p.xy-=o;p=vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);p.xy+=o;return p;}vec3 body(vec3 p,float nn){float pt=aP.x,sd=aP.y,ph=aA.x,am=aA.y,ps=aA.z,fl=aA.w;float w=ph+(sd>0.?0.:3.14159),s=sin(w),run=clamp(am-1.,0.,1.);float th=-s*.52*min(am,1.6),kn=(.08+max(0.,cos(w))*(.75+.5*run))*min(am,1.6),ua=s*(.42+.2*run)*min(am,1.6),el=-.18-.35*min(am,1.)-.95*run,sp=.05,ln=.02+.13*run,bob=abs(cos(ph))*.035*am,wh=0.;if(am<.05){ua+=sin(uT*1.6+ph)*.03;}\nif(ps>.5&&ps<1.5){th=-1.42;kn=1.25;ua=-.95;el=-.55;ln=-.08;bob=0.;}else if(ps>1.5&&ps<2.5){th=-.12*(1.+sd);kn=.25*(1.+sd);ua=-2.6;el=-.9;wh=-1.5708;ln=0.;}else if(ps>2.5&&ps<3.5){ua=-2.75;el=-.35;th=-.25+.08*sin(uT*3.+sd);kn=.45;ln=0.;bob=0.;}else if(ps>3.5&&ps<4.5){float b=uT*6.6+ph;ua=-1.6-.9*sin(b+sd*1.2);el=-.8-.5*cos(b);th=-.18-.18*sin(b+sd*1.57);kn=.3+.25*sin(b+sd*1.57);bob=.03*sin(b*2.);sp=.35;}else if(ps>4.5&&ps<5.5){if(sd>0.){ua=-.75;el=-1.65;}}else if(ps>5.5&&ps<6.5){float b=uT*4.2+ph;ua=-b-sd*1.57;el=-.3;th=.25*sin(b*2.+sd*1.57);kn=.2;wh=1.35;ln=0.;}else if(ps>6.5&&ps<7.5){ua=-1.2;el=-.4;sp=1.1;th=.25;kn=.5;wh=1.45;}else if(ps>7.5){ua=-1.25;el=-.75;}\nif(pt>1.5&&pt<3.5){if(pt>2.5)p=rx(p,1.16,el);p=rz(p,vec2(sd*.19,1.41),sd*sp);p=rx(p,1.41,ua);}else if(pt>3.5){if(pt>4.5)p=rx(p,.5,kn);p=rx(p,.93,th);}if(pt<3.5)p=rx(p,.95,ln);if(wh!=0.)p=rx(p,.9,wh);if(ps>1.5&&ps<2.5)p.y-=.77*(1.-nn);p.y+=(bob-.03*min(am,1.))*(1.-nn);return p;}\n";
    const HID =
      "float fl=mod(aA.w,4.);if(aP.x>.5&&aP.x<1.5&&(aP.y>.5&&aP.y<1.5&&fl!=1.||aP.y>1.5&&fl!=2.))transformed=vec3(0.,1.68,0.);transformed=body(transformed,0.);";
    const pm = mat(
      "MeshLambertMaterial",
      { color: "#fff" },
      {
        vp: VP,
        vn: "objectNormal=normalize(body(objectNormal+vec3(0.,0.,0.),1.)-body(vec3(0.),1.));",
        vb:
          HID +
          "float co=aP.z;vC=co<.5?cS:co<1.5?cT:co<2.5?cP:co<3.5?vec3(.62):co<4.5?cH:co<5.5?vec3(.06,.05,.07):(aA.w>3.5?cS:cP);if(co>4.5&&co<5.5&&aP.y>1.5)vC=cP*1.3;",
        fp: "varying vec3 vC;",
        fc: "diffuseColor.rgb=vC;em+=vC*(uSunC*uSunA*.35+uHor*.12)*pow(1.-abs(dot(wv,wn)),3.);",
      },
    );
    const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    dm.onBeforeCompile = (s) => {
      s.uniforms.uT = U.uT;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uT;" + VP)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + HID);
    };
    ppl = [
      [1, 20],
      [0, 64],
    ].map(([h, n]) => {
      const q = inst(makeBody(h, n), pm, n, { cast: 1, dyn: 1, refl: !!h });
      q.count = 0;
      q.NP = n;
      q.i = 0;
      q.customDepthMaterial = dm;
      return q;
    });
    crafts();
  }
  const mm = new T.Matrix4(),
    mw = new T.Matrix4(),
    q = new T.Quaternion(),
    q2 = new T.Quaternion(),
    eu = new T.Euler(0, 0, 0, "YXZ"),
    p1 = V(),
    s1 = V(1, 1, 1),
    cc = new T.Color(),
    ONE = V(1, 1, 1);
  let wi = 0,
    li = 0,
    ci = 0;
  const begin = () => {
    for (const k in types) types[k].i = 0;
    wi = li = ci = 0;
    ppl[0].i = ppl[1].i = 0;
  };
  const lampAdd = (x, y, z, r, g, b, s) => {
    if (li >= 460) return;
    const P = lampP.geometry.attributes.position.array,
      K = lampP.geometry.attributes.c.array;
    P[li * 3] = x;
    P[li * 3 + 1] = y;
    P[li * 3 + 2] = z;
    K[li * 4] = r;
    K[li * 4 + 1] = g;
    K[li * 4 + 2] = b;
    K[li * 4 + 3] = s;
    li++;
  };
  // c: {type,x,y,z,yaw,pitch,roll,color,st,wr,brake,lights,siren}
  const car = (c) => {
    const t = types[c.type];
    if (t.i >= t.s.n) return;
    const i = t.i++;
    eu.set(-(c.pitch || 0), c.yaw, -(c.roll || 0));
    q.setFromEuler(eu);
    p1.set(c.x, c.y + (c.sus || 0), c.z);
    mm.compose(p1, q, ONE);
    t.m.setMatrixAt(i, mm);
    t.m.setColorAt(i, cc.set(c.color));
    const a = t.at.array,
      n = c.lights ? Math.max(U.uNight.value, U.uStorm.value * 0.8) : 0;
    a[i * 3] = c.brake ? 1 : 0;
    a[i * 3 + 1] = n;
    a[i * 3 + 2] = c.siren ? 1 : 0;
    const s = t.s,
      near = (c.x - GFX.cam.position.x) ** 2 + (c.z - GFX.cam.position.z) ** 2;
    for (const [sx, z, f] of [
      [1, s.wf, 1],
      [-1, s.wf, 1],
      [1, -s.wr, 0],
      [-1, -s.wr, 0],
    ]) {
      if (wi >= 420) break;
      p1.set(sx * (s.W / 2 - 0.1), s.r - (c.sus || 0), z);
      eu.set(c.wr || 0, f ? -(c.st || 0) : 0, 0);
      q2.setFromEuler(eu);
      s1.set(s.r * 1.1 * (s.open ? 1.25 : 1), s.r, s.r);
      mw.compose(p1, q2, s1).premultiply(mm);
      wheels.setMatrixAt(wi++, mw);
    }
    if (n > 0.05 || c.brake || c.siren) {
      const S = Math.sin(c.yaw),
        K = Math.cos(c.yaw),
        hy = c.y + (s.open ? 0.86 : s.H || 0.7),
        L = s.L / 2,
        w = s.W * 0.36;
      if (near < 360 * 360) {
        for (const e of [-1, 1]) {
          if (n > 0.05) lampAdd(c.x + S * L + K * w * e, hy, c.z + K * L - S * w * e, 0.9 * n, 0.8 * n, 0.62 * n, 1.1);
          const b = c.brake ? 1.1 : 0.32 * n;
          if (b > 0.02)
            lampAdd(
              c.x - S * (L + 0.08) + K * w * e,
              hy + 0.08,
              c.z - K * (L + 0.08) - S * w * e,
              b,
              0.05 * b,
              0.04 * b,
              c.brake ? 1.1 : 0.7,
            );
        }
        if (c.siren) {
          const f = (U.uT.value * 2.6) % 1 < 0.5;
          lampAdd(c.x + K * 0.4, c.y + 1.7, c.z - S * 0.4, f ? 0 : 2.2, 0.15, f ? 2.4 : 0.1, 4.5);
        }
      }
      if (n > 0.05 && ci < 70 && near < 220 * 220) {
        const y = c.pitch || 0,
          d = 2;
        p1.set(c.x + S * d, c.y + 0.1, c.z + K * d);
        eu.set(-y, c.yaw, 0);
        q2.setFromEuler(eu);
        s1.set(9, 1, 24);
        mw.compose(p1, q2, s1);
        cone.setMatrixAt(ci++, mw);
      }
    }
  };
  // p: {x,y,z,yaw,phase,amp,pose,fl,c:[skin,top,pants,hair],s,pitch}
  const person = (p) => {
    const cp = GFX.cam.position,
      nr = (p.x - cp.x) ** 2 + (p.z - cp.z) ** 2 < (GFX.q > 1 ? 100 : 330) ? 0 : 1,
      Q = ppl[nr].i < ppl[nr].NP ? ppl[nr] : ppl[1 - nr];
    if (Q.i >= Q.NP) return;
    const i = Q.i++,
      s = p.s || 1;
    eu.set(p.pitch || 0, p.yaw, p.roll || 0);
    q.setFromEuler(eu);
    p1.set(p.x, p.y, p.z);
    s1.set(s, s, s);
    mm.compose(p1, q, s1);
    Q.setMatrixAt(i, mm);
    const g = Q.geometry.attributes;
    g.aA.setXYZW(i, p.phase || 0, p.amp || 0, p.pose || 0, p.fl || 0);
    const c = p.c;
    g.cS.setXYZ(i, ...c[0]);
    g.cT.setXYZ(i, ...c[1]);
    g.cP.setXYZ(i, ...c[2]);
    g.cH.setXYZ(i, ...c[3]);
  };
  const end = () => {
    for (const k in types) {
      const t = types[k];
      t.m.count = t.i;
      if (t.i) {
        t.m.instanceMatrix.needsUpdate = true;
        t.m.instanceColor.needsUpdate = true;
        t.at.needsUpdate = true;
      }
    }
    wheels.count = wi;
    wheels.instanceMatrix.needsUpdate = true;
    cone.count = ci;
    cone.instanceMatrix.needsUpdate = true;
    for (const Q of ppl) {
      Q.count = Q.i;
      Q.instanceMatrix.needsUpdate = true;
      for (const k of ["aA", "cS", "cT", "cP", "cH"]) Q.geometry.attributes[k].needsUpdate = true;
    }
    const g = lampP.geometry;
    g.setDrawRange(0, li);
    g.attributes.position.needsUpdate = g.attributes.c.needsUpdate = true;
  };
  // ---- helicopter, speedboats, sails, parachute, markers
  const crafts = () => {
    const lm = mat(
        "MeshLambertMaterial",
        { vertexColors: true },
        {
          fc: "vec3 rf=normalize(reflect(wv,wn));em+=skyBase(vec3(rf.x,abs(rf.y),rf.z))*(.04+.5*pow(1.-abs(dot(wv,wn)),4.));",
        },
      ),
      add = (a, p = GFX.sc) => {
        const m = new T.Mesh(merge(a), lm);
        m.castShadow = m.receiveShadow = true;
        p.add(m);
        return m;
      };
    const heli = () => {
      const g = new T.Group();
      add(
        [
          [new T.SphereGeometry(1.25, 20, 14), "#d8412f", M4(0, 1.7, 0.2, 0, 0, 0, 0.95, 1, 1.5)],
          [
            new T.SphereGeometry(1.25, 24, 12, 0, TAU, 0, 1.12).rotateX(1.08),
            "#141a26",
            M4(0, 1.7, 0.2, 0, 0, 0, 0.97, 1.025, 1.53),
          ],
          cyl(0, 2.1, -3.6, 0.18, 0.42, 5, "#f4f1ea", 10, Math.PI / 2),
          box(0, 2.9, -5.9, 0.12, 1.7, 0.8, "#d8412f", 0, -0.3),
          box(0, 2.2, -5.6, 1.9, 0.08, 0.5, "#f4f1ea"),
          cyl(0, 3.1, -0.1, 0.12, 0.2, 0.8, "#33363f", 8),
          box(0, 2.75, -0.5, 0.9, 0.5, 1.6, "#f4f1ea"),
          ...[-1, 1].flatMap((s) => [
            cyl(s * 1.05, 0.12, 0.2, 0.07, 0.07, 3.6, "#33363f", 7, Math.PI / 2),
            beamB(s * 1.05, 0.12, 1.1, s * 0.6, 0.95, 0.8, 0.08, "#33363f"),
            beamB(s * 1.05, 0.12, -0.7, s * 0.6, 0.95, -0.5, 0.08, "#33363f"),
          ]),
        ],
        g,
      );
      const r = add([box(0, 0, 0, 0.28, 0.05, 9.6, "#22242a"), box(0, 0, 0, 9.6, 0.05, 0.28, "#22242a")], g);
      r.position.y = 3.5;
      const t = add([box(0, 0, 0, 0.05, 1.7, 0.14, "#22242a"), box(0, 0, 0, 0.05, 0.14, 1.7, "#22242a")], g);
      t.position.set(0.16, 2.7, -6);
      const d = new T.Mesh(
        new T.CircleGeometry(4.8, 32).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          color: "#9aa0ac",
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      d.position.y = 3.5;
      g.add(d);
      g.userData = { r, t, d };
      GFX.sc.add(g);
      return g;
    };
    const boat = (c) => {
      const g = new T.Group(),
        h = [];
      {
        const st = [
          [-3, 1.05, 0.2, 0.95],
          [-1, 1.15, 0.05, 0.95],
          [1, 1.05, 0.05, 1],
          [2.4, 0.6, 0.2, 1.12],
          [3.3, 0.06, 0.75, 1.25],
        ];
        for (const s of [1, -1]) {
          const r = st.map((q) => {
              const a = [
                [0, q[2] - 0.35 * (q[1] > 0.3 ? 1 : 0)],
                [q[1] * 0.72, q[2]],
                [q[1], q[3]],
              ];
              if (s < 0) a.reverse();
              return a.map((v) => [v[0] * s, v[1], q[0]]);
            }),
            d = st.map((q) => {
              const a = [
                [q[1], q[3]],
                [q[1] * 0.86, q[3] + 0.02],
                [0, q[3] - (q[0] < 1.2 ? 0.36 : -0.06)],
              ];
              if (s < 0) a.reverse();
              return a.map((v) => [v[0] * s, v[1], q[0]]);
            });
          h.push([strip(r), c], [strip(d), "#f4efe4"]);
        }
      }
      add(
        [
          ...h,
          box(0, 0.6, -3, 1.9, 0.75, 0.1, "#f4efe4"),
          box(0, 1.02, 0.5, 1.5, 0.5, 0.16, "#2a2f3a", 0, -0.5),
          box(0.42, 0.86, -0.8, 0.5, 0.2, 0.5, "#c4513d"),
          box(-0.42, 0.86, -0.8, 0.5, 0.2, 0.5, "#c4513d"),
          box(0.42, 1.14, -1.06, 0.5, 0.5, 0.1, "#c4513d"),
          box(-0.42, 1.14, -1.06, 0.5, 0.5, 0.1, "#c4513d"),
          box(0, 1.0, -3.2, 0.5, 0.8, 0.4, "#22242a"),
        ],
        g,
      );
      GFX.sc.add(g);
      return g;
    };
    ACT.helis = [heli(), heli()];
    ACT.boats = ["#1f8fa8", "#d8412f", "#f0b429"].map(boat);
    {
      const a = [],
        n = 14;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 4; j++) {
          const f = (u, v) => {
              const t = (u - 0.5) * 2.3;
              return [Math.sin(t) * 4.4, 5.2 + Math.cos(t) * 3.1 - 2, (v - 0.5) * 2.6];
            },
            p = [f(i / n, j / 4), f((i + 1) / n, j / 4), f(i / n, (j + 1) / 4), f((i + 1) / n, (j + 1) / 4)],
            g = new T.BufferGeometry();
          g.setAttribute(
            "position",
            new T.Float32BufferAttribute([...p[0], ...p[2], ...p[1], ...p[1], ...p[2], ...p[3]], 3),
          );
          g.computeVertexNormals();
          a.push([g, i % 4 < 2 ? "#ff6b5b" : "#fdf3dc"]);
        }
      for (let i = 0; i <= n; i += 2) {
        const t = (i / n - 0.5) * 2.3;
        for (const z of [-1.1, 1.1])
          a.push(beamB(Math.sin(t) * 4.4, 3.2 + Math.cos(t) * 3.1, z, Math.sign(t) * 0.22, 1.45, 0, 0.018, "#222"));
      }
      const m = add(a);
      m.material = mat(
        "MeshLambertMaterial",
        { vertexColors: true, side: T.DoubleSide },
        { fc: "em+=diffuseColor.rgb*uSunC*uSunA*.3;" },
      );
      m.visible = false;
      ACT.chute = m;
    }
    {
      const g = merge([
        [new T.ConeGeometry(0.9, 9, 3).scale(1, 1, 0.08), "#fbf7ee", M4(0, 5.6, -0.3)],
        [new T.CapsuleGeometry(0.75, 4, 4, 10).rotateX(Math.PI / 2).scale(1, 0.6, 1), "#e9e2d2", M4(0, 0.2, 0)],
        cyl(0, 5, 0, 0.06, 0.06, 10, "#8a7f74", 5),
      ]);
      const sm = inst(g, mat("MeshLambertMaterial", { vertexColors: true, side: T.DoubleSide }), 9, {
        dyn: 1,
        refl: 1,
      });
      sm.userData = [
        [-1350, -200],
        [-1500, 120],
        [-1420, 420],
        [-1700, -420],
        [-1250, 620],
        [-1680, 700],
        [-1560, -900],
        [-1180, 1180],
        [-1850, 300],
      ];
      ACT.sails = sm;
    }
    // objective marker: a tall soft column of light and a ring
    {
      const m = new T.Mesh(
        new T.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0),
        glowMat({
          side: T.DoubleSide,
          uniforms: { c: { value: C("#ffc72c") } },
          vertexShader:
            "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader:
            "uniform vec3 c;uniform float uT;varying vec2 u;void main(){float a=pow(clamp(1.-u.y,0.,1.),3.5)*.3+smoothstep(.05,.0,u.y)*.9;a*=.8+.2*sin(uT*4.);gl_FragColor=vec4(c*a,1.);}",
        }),
      );
      m.visible = false;
      m.renderOrder = 6;
      GFX.sc.add(m);
      ACT.mark = m;
      const r = new T.Mesh(
        new T.TorusGeometry(9, 0.45, 8, 40),
        new T.MeshBasicMaterial({ color: new T.Color(3, 2, 0.3), fog: false }),
      );
      r.visible = false;
      GFX.sc.add(r);
      ACT.ring = r;
    }
    {
      const g = merge(
        [0, 1, 2, 3]
          .map((k) => [
            (() => {
              const s = new T.Shape();
              s.moveTo(0, 0);
              s.lineTo(0.62, 0.08);
              s.lineTo(0.5, 0.5);
              s.lineTo(0, 0);
              return new T.ShapeGeometry(s);
            })(),
            ["#ff6b5b", "#ffd23f", "#2bb3c0", "#e85d9e"][k],
            M4(0, 0, 0, 0, 0, (k * Math.PI) / 2),
          ])
          .concat([cyl(0, -0.75, -0.05, 0.03, 0.03, 1.5, "#fff", 5)]),
      );
      const pm = inst(
        g,
        mat(
          "MeshLambertMaterial",
          { vertexColors: true, side: T.DoubleSide },
          { fc: "em+=diffuseColor.rgb*(.25+.5*uNight);" },
        ),
        24,
        { dyn: 1 },
      );
      ACT.pins = pm;
    }
    // spray and dust
    {
      const n = 240,
        g = new T.BufferGeometry();
      for (const [k, z] of [
        ["position", 3],
        ["c", 4],
        ["s", 1],
      ])
        g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * z), z).setUsage(T.DynamicDrawUsage));
      const m = new T.Points(
        g,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { ...U, m: { value: GFX.sprite }, px: { value: 1 } },
          vertexShader:
            "attribute vec4 c;attribute float s;uniform float px;varying vec4 k;void main(){vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=px*s*clamp(520./-v.z,1.,260.);k=c;}",
          fragmentShader:
            "uniform sampler2D m;uniform vec3 uMid,uHor,uSunC;uniform float uSunA;varying vec4 k;void main(){vec3 l=uMid*.4+uHor*.35+uSunC*uSunA*.5+.05;gl_FragColor=vec4(k.rgb*l,texture2D(m,gl_PointCoord).a*k.a);}",
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 5;
      GFX.sc.add(m);
      GFX.ptsX.push(m);
      ACT.fxP = { m, n, p: Array.from({ length: n }, () => ({ l: 0 })), i: 0 };
    }
  };
  const puff = (x, y, z, vx, vy, vz, col, size, life, a = 0.5, g = 0) => {
    const F = ACT.fxP,
      p = F.p[(F.i = (F.i + 1) % F.n)];
    Object.assign(p, { x, y, z, vx, vy, vz, c: col, s: size, l: life, L: life, a, g });
  };
  const stepFx = (dt) => {
    const F = ACT.fxP,
      G = F.m.geometry.attributes;
    let k = 0;
    for (const p of F.p) {
      if (p.l <= 0) continue;
      p.l -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= p.g * dt;
      p.vx *= 1 - dt;
      p.vz *= 1 - dt;
      G.position.setXYZ(k, p.x, p.y, p.z);
      G.c.setXYZW(k, p.c[0], p.c[1], p.c[2], p.a * clamp((p.l / p.L) * 1.6, 0, 1));
      G.s.setX(k, p.s * (1.6 - (p.l / p.L) * 0.9));
      k++;
    }
    F.m.geometry.setDrawRange(0, k);
    G.position.needsUpdate = G.c.needsUpdate = G.s.needsUpdate = true;
  };
  return { build, begin, end, car, person, SPEC, lampAdd, puff, stepFx, types };
})();
