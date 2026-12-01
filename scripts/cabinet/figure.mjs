// Arcade cabinet figure: geometry, painter's order, screen plane, slot and coin.
// A cut-down copy of the anatomy skill's examples/arcade-cabinet/build.mjs: outside only,
// both side panels closed, 4:3 landscape glass. 1 unit = 5 mm (358 units = 179 cm tall).
// Called by scripts/render-cabinet.mjs, which passes in the skill's kit modules.

export const W = 520;
const H = 800;
const AZIMUTH = 56; // front and right side face the viewer
const ELEVATION = 24;
const XI = 60; // inside half-width
const XW = 64; // outside half-width
const TOPZ = 358;
const FY = 156; // front face of the cabinet body (door plane)
const GLASS = { u: 36, w: 27, r: 4 }; // 72 x 54 units, 4:3
const SCREEN_W = 320;
const SCREEN_H = 240;
const MARGIN = 8; // hit margin around the slot, in viewBox units

export function buildFigure({ k, G, A }) {
  const P = k.fitProjection(
    [[-XW, 0, TOPZ], [XW, 0, TOPZ], [-XW, 0, 0], [XW, 0, 0], [-XW, FY, 0], [XW, FY, 0], [-XW, 178, 184], [XW, 178, 184]],
    W, H, { pad: 24, azimuth: AZIMUTH, elevation: ELEVATION });
  const V = G.viewOf(P);
  const at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style);
  const Ln = (d, style) => k.lineSvg(d, style);
  const Dots = (points, style) => k.dotsSvg(points, style);
  const path3 = (points, closed = false) => k.pathOf(points.map(at), closed);

  const R = A.recorder(P);
  const record = R.solid;
  const put = (name, ref, svg, shapes = [], { bias = 0, ...rest } = {}) => R.put({ name, at: ref, bias, svg, shapes, piece: "cab", ...rest });

  const signed = (poly) => poly.reduce((a, [x, y], i) => {
    const [x2, y2] = poly[(i + 1) % poly.length];
    return a + x * y2 - x2 * y;
  }, 0);
  const screenOriented = (pts) => (signed(pts) < 0 ? [...pts].reverse() : pts);
  function runsOf(flags, want) {
    const count = flags.length;
    const runs = [];
    const start = flags.findIndex((flag, index) => flag !== flags[(index + count - 1) % count]);
    if (start < 0) return flags[0] === want ? [Array.from({ length: count + 1 }, (_, index) => index % count)] : [];
    let run = null;
    for (let step = 0; step < count; step++) {
      const index = (start + step) % count;
      if (flags[index] === want) {
        if (!run) run = [index];
        run.push((index + 1) % count);
      } else if (run) {
        runs.push(run);
        run = null;
      }
    }
    if (run) runs.push(run);
    return runs;
  }

  function prismPaths(F, poly, s0, s1) {
    const ring = signed(poly) > 0 ? poly : [...poly].reverse();
    const n = ring.length;
    const W3 = (s, [x, y]) => [F.o[0] + F.a[0] * s + F.u[0] * x + F.v[0] * y, F.o[1] + F.a[1] * s + F.u[1] * x + F.v[1] * y, F.o[2] + F.a[2] * s + F.u[2] * x + F.v[2] * y];
    const capNear = G.dot3(F.a, V) > 0;
    const [nearS, farS] = capNear ? [s1, s0] : [s0, s1];
    const near = ring.map((p) => at(W3(nearS, p)));
    const far = ring.map((p) => at(W3(farS, p)));
    const normals = ring.map(([x0, y0], i) => {
      const [x1, y1] = ring[(i + 1) % n];
      return G.unit3(G.add3(G.mul3(F.u, y1 - y0), G.mul3(F.v, -(x1 - x0))));
    });
    const facing = normals.map((m) => G.dot3(m, V) > 1e-9);
    const outline = [];
    const crease = [];
    for (const run of runsOf(facing, false)) outline.push(k.pathOf(run.map((i) => near[i])));
    for (const run of runsOf(facing, true)) {
      crease.push(k.pathOf(run.map((i) => near[i])));
      outline.push(k.pathOf(run.map((i) => far[i])));
    }
    for (let i = 0; i < n; i++) if (facing[(i + n - 1) % n] !== facing[i]) outline.push(k.pathOf([near[i], far[i]]));
    const parts = [k.pathOf(screenOriented(near), true), k.pathOf(screenOriented(far), true)];
    const buckets = [[], [], [], [], []];
    for (let i = 0; i < n; i++) {
      if (!facing[i]) continue;
      const quad = screenOriented([near[i], near[(i + 1) % n], far[(i + 1) % n], far[i]]);
      parts.push(k.pathOf(quad, true));
      buckets[G.toneOf(normals[i], P)].push(k.pathOf(quad, true));
    }
    const capTone = G.toneOf(capNear ? F.a : G.mul3(F.a, -1), P);
    buckets[capTone].push(k.pathOf(screenOriented(near), true));
    return { fill: parts.join(""), outline: outline.join(""), crease: crease.join(""), top: buckets[4].join(""), shades: buckets.slice(0, 4).map((b) => b.join("")) };
  }

  const XF = G.frameOf([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  // A board is a (y, z) profile extruded along x.
  function board(name, poly, x0, x1, style = {}, { extra = "", inner = "", bias = 0, flat = false } = {}) {
    const shape = record(A.prism(XF, poly, x0, x1, { name }));
    const cy = poly.reduce((a, p) => a + p[0], 0) / poly.length;
    const cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
    put(name, [(x0 + x1) / 2, cy, cz], S(prismPaths(XF, poly, x0, x1), { tone: "mid", ...style, inner, flat }) + extra, [shape], { bias });
    return shape;
  }
  function prism(name, F, poly, s0, s1, style = {}, { extra = "", inner = "", bias = 0 } = {}) {
    const shape = record(A.prism(F, poly, s0, s1, { name }));
    const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
    const cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
    const centre = G.add3(G.add3(G.add3(F.o, G.mul3(F.a, (s0 + s1) / 2)), G.mul3(F.u, cx)), G.mul3(F.v, cy));
    put(name, centre, S(prismPaths(F, poly, s0, s1), { tone: "mid", ...style, inner }) + extra, [shape], { bias });
    return shape;
  }
  const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  function box(name, [x0, y0, z0], [x1, y1, z1], style = {}, { r = 0.4, steps = 2, bevel = 0, extra = "", inner = "", bias = 0 } = {}) {
    const plan = { x: x0, y: y0, w: x1 - x0, d: y1 - y0, r };
    const shape = record(A.slab(plan, z0, z1 - z0, { name }, steps));
    put(name, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], S(k.slabOf(plan, z0, z1 - z0, P, steps, bevel), { tone: "mid", ...style, inner }) + extra, [shape], { bias });
    return shape;
  }
  function disc(name, F, s0, s1, r, style = {}, { extra = "", inner = "", bias = 0, steps = 32, ground = false } = {}) {
    const shape = record(A.disc(F, s0, s1, r, { name, ...(ground ? { ground: true } : {}) }));
    put(name, G.add3(F.o, G.mul3(F.a, (s0 + s1) / 2)), S(G.disc(s0, s1, r, F, P, { steps }), { tone: "mid", ...style, inner }) + extra, [shape], { bias });
    return shape;
  }
  function planeMatrix(o, ex, ey) {
    const p0 = at(o);
    const px = at(G.add3(o, ex));
    const py = at(G.add3(o, ey));
    const v = (x) => x.toFixed(4);
    return `matrix(${v(px[0] - p0[0])} ${v(px[1] - p0[1])} ${v(py[0] - p0[0])} ${v(py[1] - p0[1])} ${p0[0].toFixed(2)} ${p0[1].toFixed(2)})`;
  }

  // --- Profile of the side panels, plinth, floor-level parts -------------------
  const BEZEL_T = [110, 306];
  const BEZEL_B = [136, 195];
  const WALL = [[0, 24], [FY, 24], [FY, 168], [178, 170], [178, 184], BEZEL_B, BEZEL_T, [126, 314], [126, TOPZ], [0, TOPZ]];
  const bd = G.unit3([0, BEZEL_B[0] - BEZEL_T[0], BEZEL_B[1] - BEZEL_T[1]]);
  const NB = [0, -bd[2], bd[1]];
  const C3 = [0, (BEZEL_T[0] + BEZEL_B[0]) / 2, (BEZEL_T[1] + BEZEL_B[1]) / 2];
  const CPD = G.unit3([0, 178 - 136, 184 - 195]);
  const CPN = [0, -CPD[2], CPD[1]];
  const cpTop = (y) => 195 + ((y - 136) * (184 - 195)) / (178 - 136);
  const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

  for (const [x, y] of byDepth([[-54, 12], [54, 12], [-54, 144], [54, 144]])) {
    const F = G.frameOf([x, y, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
    const shapes = [record(A.disc(F, 0, 1.2, 3.4, { name: "leveler.pad", ground: true })), record(A.disc(F, 1.2, 2.4, 2.4, { name: "leveler.nut" })), record(A.disc(F, 2.4, 4, 1, { name: "leveler.stem" }))];
    put("leveler", [x, y, 2], S(G.disc(0, 1.2, 3.4, F, P, { steps: 32 }), { tone: "lo" }) + S(G.disc(1.2, 2.4, 2.4, F, P, { steps: 6 }), { tone: "mid" }) + S(G.disc(2.4, 4, 1, F, P, { steps: 16 }), { tone: "mid" }), shapes);
  }

  // Side panels with a T-molding bead along the visible edge.
  const ringW = signed(WALL) > 0 ? WALL : [...WALL].reverse();
  const tFacing = ringW.map(([y0, z0], i) => {
    const [y1, z1] = ringW[(i + 1) % ringW.length];
    return G.dot3(G.unit3([0, z1 - z0, -(y1 - y0)]), V) > 1e-9;
  });
  for (const [name, x0, x1, bx] of [["wall.right", XI, XW, 62], ["wall.left", -XW, -XI, -62]]) {
    const bead = runsOf(tFacing, true).map((run) => path3(run.map((i) => [bx, ...ringW[i]]))).join("");
    board(name, WALL, x0, x1, { tone: "mid", inner: Ln(bead, { tone: "lo" }) });
  }
  board("top", [[0, 354], [126, 354], [126, TOPZ], [0, TOPZ]], -XI, XI);
  board("front", [[152, 24], [FY, 24], [FY, 168], [152, 168]], -XI, XI);
  // Plinth: recessed base with a kick plate.
  box("plinth", [-XW + 3, 4, 4], [XW - 3, 150, 24], { tone: "lo" }, { r: 0.4 });
  box("kick", [-XW + 7, 150, 8], [XW - 7, 151, 21], { tone: "mid" }, { r: 0.3, extra: Dots([-52, 52].flatMap((x) => [at([x, 151, 11]), at([x, 151, 18])]), { size: 0.45, tone: "hi" }) });

  // Marquee box with a plain backlit panel.
  box("marquee.box", [-XI, 122, 318], [XI, 126, 354], { tone: "mid" }, { r: 0.4 });
  {
    const panel = [[126, 322], [126.8, 322], [126.8, 354], [126, 354]];
    const frame = path3([[-52, 126.8, 322], [52, 126.8, 322], [52, 126.8, 354], [-52, 126.8, 354]], true);
    board("marquee.panel", panel, -52, 52, { tone: "lo" }, { flat: true, extra: Ln(frame, { tone: "lo" }), bias: 0.5 });
  }
  board("speaker.board", [[110, 306], [126, 314], [124.2, 317.6], [108.2, 309.6]], -XI, XI);

  // Control panel.
  board("cp.top", [[136, 195], [178, 184], [177.24, 181.1], [135.24, 192.1]], -XI, XI, { tone: "mid" });
  board("cp.front", [[174, 170], [178, 170], [178, 180.89], [174, 181.94]], -XI, XI);
  board("cp.under", [[152, 168], [174, 170], [174, 174], [152, 172]], -XI, XI, { tone: "lo" });

  // --- Bezel, glass, screen plane ----------------------------------------------
  const FACE_OFF = -5;
  const bezelPt = (u, w, off = 0) => G.add3(G.add3(G.add3(C3, [u, 0, 0]), G.mul3(bd, w)), G.mul3(NB, off));
  const bezelMatrix = (off) => planeMatrix(bezelPt(0, 0, off), [1, 0, 0], bd);
  const roundRect = (u0, u1, w0, w1, r, steps = 5) => k.roundedPlan({ x: u0, y: w0, w: u1 - u0, d: w1 - w0, r }, steps);
  const openRing = roundRect(-GLASS.u, GLASS.u, -GLASS.w, GLASS.w, GLASS.r);
  const flat = (ring) => `M${ring.map(([u, w]) => `${f2(u)} ${f2(w)}`).join("L")}Z`;
  const HALF_LEN = 57;
  const bezelFace = `M-${XI} ${-HALF_LEN}H${XI}V${HALF_LEN}H-${XI}Z` + flat([...openRing].reverse());
  const recess = [];
  openRing.forEach((a, i) => {
    const b = openRing[(i + 1) % openRing.length];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const inward = G.unit3(G.add3(G.mul3([1, 0, 0], -mid[0]), G.mul3(bd, -mid[1])));
    const along = G.unit3(G.add3(G.mul3([1, 0, 0], b[0] - a[0]), G.mul3(bd, b[1] - a[1])));
    let normal = G.cross3(along, NB);
    if (G.dot3(normal, inward) < 0) normal = G.mul3(normal, -1);
    if (G.dot3(normal, V) <= 0) return;
    const quad = [bezelPt(a[0], a[1], -1), bezelPt(b[0], b[1], -1), bezelPt(b[0], b[1], FACE_OFF), bezelPt(a[0], a[1], FACE_OFF)];
    recess.push({ tone: G.toneOf(normal, P), d: path3(quad, true) });
  });
  const openClip = path3(openRing.map(([u, w]) => bezelPt(u, w, -1)), true);
  const glassPath = path3(openRing.map(([u, w]) => bezelPt(u, w, FACE_OFF)), true);
  // Inner coordinates 0..320 x 0..240 from the top-left of the glass.
  const s = (2 * GLASS.u) / SCREEN_W;
  const screenTransform = planeMatrix(bezelPt(-GLASS.u, -GLASS.w, FACE_OFF), G.mul3([1, 0, 0], s), G.mul3(bd, s));
  const glare = `M-26 -27H-8L10 27H-8Z`;
  const bezelItem = [
    `<clipPath id="cab-open"><path d="${openClip}"/></clipPath>`,
    `<g clip-path="url(#cab-open)">`,
    `<path class="cab-glass" d="${glassPath}"/>`,
    `<g id="crt-screen" transform="${screenTransform}"><rect width="${SCREEN_W}" height="${SCREEN_H}" fill="none"/></g>`,
    `<g transform="${bezelMatrix(FACE_OFF)}"><path class="cab-glare" d="${glare}"/></g>`,
    ...recess.map((q) => `<path class="iso-shade" data-shade="${Math.min(3, q.tone)}" d="${q.d}"/>`),
    `</g>`,
    `<g transform="${bezelMatrix(-1)}"><path class="cab-bezel" d="${bezelFace}"/><path class="iso-line" data-tone="lo" d="${flat(openRing)}"/>`,
    `<path class="iso-line" data-tone="faint" d="${flat(roundRect(-GLASS.u - 3, GLASS.u + 3, -GLASS.w - 3, GLASS.w + 3, GLASS.r + 3))}"/></g>`,
  ].join("");
  const BZF = G.frameOf(bezelPt(0, 0, 0), [1, 0, 0], NB, bd);
  {
    const section = [[0, -HALF_LEN], [0, HALF_LEN], [-1.6, HALF_LEN], [-1.6, -HALF_LEN]];
    const shape = record(A.prism(BZF, [[-1.6, -HALF_LEN], [0, -HALF_LEN], [0, HALF_LEN], [-1.6, HALF_LEN]], -XI, XI, { name: "bezel" }));
    put("bezel", bezelPt(0, 0, 0), `<g class="cab-bezel-solid">${S(prismPaths(BZF, section, -XI, XI), { tone: "lo", flat: true })}</g>${bezelItem}`, [shape], { bias: 1 });
  }

  // --- Joystick and two buttons --------------------------------------------------
  const cpPoint = (x, y, sh = 0) => G.add3([x, y, cpTop(y)], G.mul3(CPN, sh));
  const CPF = (o) => G.frameOf(o, CPN, [1, 0, 0], CPD);
  {
    const o = cpPoint(-30, 158);
    const F = CPF(o);
    const plate = rect(-8, 8, -8, 8);
    prism("stick.plate", F, plate, 0, 0.6, { tone: "mid" }, { extra: Dots([[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([u, v]) => at(G.add3(G.add3(G.add3(o, G.mul3(CPN, 0.6)), G.mul3([1, 0, 0], u)), G.mul3(CPD, v)))), { size: 0.5, tone: "hi" }) });
    const FA = G.frameAlong(o, CPN);
    disc("stick.washer", FA, 0.6, 1.2, 4.4, { tone: "mid" }, { bias: 0.5, steps: 40 });
    disc("stick.shaft", FA, 1.2, 9.5, 0.85, { tone: "mid" }, { bias: 1, steps: 16 });
    const c = G.add3(o, G.mul3(CPN, 13));
    const shape = record(A.ball(c, 3.5, { name: "stick.ball" }));
    put("stick.ball", c, S(G.sphereOf(c, 3.5, P, { steps: 40 }), { tone: "hi", lit: true }), [shape], { bias: 2 });
  }
  for (const [id, x, y] of [["a", 14, 160], ["b", 30, 156]]) {
    const o = cpPoint(x, y);
    const F = CPF(o);
    disc(`button.${id}.bezel`, F, 0, 0.7, 4, { tone: "mid" }, { bias: 0.5, steps: 36 });
    const FA = G.frameAlong(o, CPN);
    disc(`button.${id}`, FA, 0.7, 2.2, 3, { tone: "hi" }, { bias: 0.8, extra: Ln(G.circleOf(FA, 2.2, 2, P, 24), { tone: "lo" }) });
  }

  // --- Coin door ------------------------------------------------------------------
  const DOOR = { x0: -57, x1: -3, z0: 38, z1: 120 };
  const CX = (DOOR.x0 + DOOR.x1) / 2;
  const FRONT = FY + 3.8; // face of the coin entry
  const SLOT_Z = [99.5, 108.5];
  const SLOT_HALF = 0.7;
  box("door.frame", [DOOR.x0, FY, DOOR.z0], [DOOR.x1, FY + 1.4, DOOR.z1], { tone: "lo" }, { r: 1.2, steps: 3 });
  box("door.plate", [DOOR.x0 + 2, FY + 1.4, DOOR.z0 + 2], [DOOR.x1 - 2, FY + 2.4, DOOR.z1 - 2], { tone: "mid" }, { r: 1, steps: 3, bevel: 0.4 });
  box("door.entry", [CX - 8, FY + 2.4, 88], [CX + 8, FRONT, 114], { tone: "mid" }, { r: 1.2, steps: 3, bevel: 0.3 });
  const slotQuad = [[CX - SLOT_HALF, SLOT_Z[0]], [CX + SLOT_HALF, SLOT_Z[0]], [CX + SLOT_HALF, SLOT_Z[1]], [CX - SLOT_HALF, SLOT_Z[1]]].map(([x, z]) => [x, FRONT + 0.02, z]);
  put("door.slot", [CX, FRONT + 0.1, 104], `<path class="cab-slot" d="${path3(slotQuad, true)}"/>`, [record(A.box([CX - 5, FRONT, 90], [CX + 5, FRONT + 0.1, 112], { name: "door.slot" }))], { bias: 1 });
  disc("door.lock", G.frameAlong([CX, FY + 2.4, 72], [0, 1, 0]), 0, 1.6, 2.4, { tone: "hi" }, { extra: Ln(path3([[CX, FY + 4.02, 70.8], [CX, FY + 4.02, 73.2]]), { tone: "lo", free: true }) });
  box("door.return", [CX - 9, FY + 2.4, 46], [CX + 9, FY + 4.4, 60], { tone: "mid" }, { r: 1.4, steps: 3 });
  const mouthPath = path3([[CX - 6, FY + 4.42, 49], [CX + 6, FY + 4.42, 49], [CX + 6, FY + 4.42, 55], [CX - 6, FY + 4.42, 55]], true);
  put("door.return.mouth", [CX, FY + 4.5, 52], `<path class="cab-slot" d="${mouthPath}"/>`, [record(A.box([CX - 6, FY + 4.4, 49], [CX + 6, FY + 4.5, 55], { name: "door.return.mouth" }))], { bias: 1 });
  for (const z of [48, 110]) disc("door.hinge", G.frameAlong([DOOR.x1 + 0.9, FY + 0.9, z], [0, 0, 1]), -3, 3, 0.9, { tone: "mid" });
  box("door.price", [CX - 6, FY + 2.4, 80], [CX + 6, FY + 2.9, 85], { tone: "lo" }, { extra: Ln(path3([[CX - 4, FY + 2.92, 82.5], [CX + 2, FY + 2.92, 82.5]]), { tone: "lo", free: true }) });

  // Hidden coin, edge-on in the slot mouth.
  const coinAt = [CX, FRONT + 0.1, SLOT_Z[1] - 2.4];
  const coin = (() => {
    const F = G.frameAlong(coinAt, [1, 0, 0]);
    return S(G.disc(-0.175, 0.175, 2.426, F, P, { steps: 36 }), { tone: "hi" });
  })();

  A.settle(R, P);
  R.items.sort((a, b) => a.key - b.key);
  const groups = R.items.map((item) => `<g class="it" data-name="${item.name}">${item.svg}</g>`).join("");

  const pct = (p) => ({ x: round(at(p)[0] / W * 100), y: round(at(p)[1] / H * 100) });
  const slotPts = slotQuad.map(at);
  const xs = slotPts.map((p) => p[0]);
  const ys = slotPts.map((p) => p[1]);
  const x0 = Math.max(0, Math.min(...xs) - MARGIN);
  const y0 = Math.max(0, Math.min(...ys) - MARGIN);
  const x1 = Math.min(W, Math.max(...xs) + MARGIN);
  const y1 = Math.min(H, Math.max(...ys) + MARGIN);
  const json = {
    viewBox: `0 0 ${W} ${H}`,
    screen: { transform: screenTransform, width: SCREEN_W, height: SCREEN_H },
    coinSlot: { x: round(x0 / W * 100), y: round(y0 / H * 100), w: round((x1 - x0) / W * 100), h: round((y1 - y0) / H * 100) },
    // The coin falls from the slot mouth to a point behind the door plate.
    coinDrop: { start: pct(coinAt), end: pct([CX, FY + 2.5, 64]), durationMs: 900 },
  };

  const body = `<g class="cab">${groups}</g><g id="coin" visibility="hidden">${coin}</g>`;
  return { body, json, R, P, items: R.items.length };
}

const f2 = (v) => Math.round(v * 100) / 100;
const round = (v) => Math.round(v * 100) / 100;
