// Homepage figure: a 14" CRT television on a low media cabinet, an original PlayStation
// (SCPH-1001/1002) and its controller on a rug in front, hooked up with an AV cable.
// World units are millimetres: x to the right, y toward the viewer, z up.
// PlayStation: 270 x 188 x 60 mm, disc lid in the middle, POWER (large, front left, with its
// indicator in front of it), RESET (small, behind POWER) and OPEN (front right) on top,
// two controller ports with memory card slots above them on the front.
// Called by scripts/render-playstation.mjs, which passes in the anatomy skill's kit modules.

export const W = 640;
const AZIMUTH = 58;
const ELEVATION = 28;
const SCREEN_W = 320;
const SCREEN_H = 240;
const PRESS = 3; // POWER button travel, mm

// Media cabinet, television, console, controller.
const CAB = { x: -320, y: -440, w: 640, d: 428, r: 4 };
const CAB_TOP = 262;
const CAB_FRONT = CAB.y + CAB.d; // -12
const TV = { x: -195, y: -170, w: 390, d: 150, r: 12 };
const TV_Z = [CAB_TOP + 8, CAB_TOP + 8 + 348]; // on four feet
const TV_FRONT = TV.y + TV.d; // -20
const REAR = { x: -145, y: -385, w: 290, d: 215, r: 22 };
const GLASS = { x0: -150, x1: 150, z0: 348, z1: 573, r: 18 }; // 300 x 225, 4:3
const RUG = { x: -330, y: 0, w: 690, d: 510, r: 6 };
const RUG_H = 5;
const PS = { x: -255, y: 100, w: 270, d: 188, r: 7 };
const PS_Z = [RUG_H + 4, RUG_H + 4 + 56]; // body on four feet
const PS_FRONT = PS.y + PS.d;
const POWER = { x: PS.x + 38, y: PS_FRONT - 38, r: 17 };
const PAD = { x: 175, y: 410, turn: -14 * (Math.PI / 180) };

export function buildFigure({ k, G, A, T }) {
  const extremes = [
    ...k.boxCorners({ ...CAB, x: CAB.x - 8, w: CAB.w + 16, d: CAB.d + 8 }, 0, CAB_TOP),
    ...k.boxCorners(TV, TV_Z[0], TV_Z[1]),
    ...k.boxCorners(REAR, TV_Z[0], TV_Z[1]),
    ...k.boxCorners(RUG, 0, RUG_H),
  ];
  const probe = k.fitProjection(extremes, W, 1000, { pad: 10, azimuth: AZIMUTH, elevation: ELEVATION });
  const ys = extremes.map((p) => k.iso(p, probe)[1]);
  const H = Math.ceil((Math.max(...ys) - Math.min(...ys)) + 20);
  const P = k.fitProjection(extremes, W, H, { pad: 10, azimuth: AZIMUTH, elevation: ELEVATION });
  const KS = G.scaleOf(P);
  const at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style);
  const Ln = (d, style) => k.lineSvg(d, style);
  const Dots = (points, style) => k.dotsSvg(points, style);
  const path3 = (points, closed = false) => k.pathOf(points.map(at), closed);
  const planeOf = (y) => k.sideMatrix([0, y], 0, P, "left"); // local (x, -z) on a face at y

  const R = A.recorder(P);
  const record = R.solid;
  const put = (name, ref, svg, shapes = [], { bias = 0, ...rest } = {}) => R.put({ name, at: ref, bias, svg, shapes, piece: "set", ...rest });

  function box(name, [x0, y0, z0], [x1, y1, z1], style = {}, { r = 0.6, steps = 2, bevel = 0, extra = "", inner = "", bias = 0, ground = false } = {}) {
    const plan = { x: x0, y: y0, w: x1 - x0, d: y1 - y0, r };
    const shape = record(A.slab(plan, z0, z1 - z0, { name, ...(ground ? { ground: true } : {}) }, steps));
    put(name, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], S(k.slabOf(plan, z0, z1 - z0, P, steps, bevel), { tone: "mid", ...style, inner }) + extra, [shape], { bias });
    return shape;
  }
  function slab(name, plan, z0, h, style = {}, { steps = 4, bevel = 0, extra = "", inner = "", bias = 0, ground = false } = {}) {
    const shape = record(A.slab(plan, z0, h, { name, ...(ground ? { ground: true } : {}) }, steps));
    put(name, [plan.x + plan.w / 2, plan.y + plan.d / 2, z0 + h / 2], S(k.slabOf(plan, z0, h, P, steps, bevel), { tone: "mid", ...style, inner }) + extra, [shape], { bias });
    return shape;
  }
  function ring(name, points, z0, h, style = {}, { bevel = 0, extra = "", inner = "", bias = 0 } = {}) {
    const shape = record(A.extruded(points, z0, h, { name }));
    const cx = points.reduce((a, p) => a + p[0], 0) / points.length;
    const cy = points.reduce((a, p) => a + p[1], 0) / points.length;
    put(name, [cx, cy, z0 + h / 2], S(k.extrude(points, z0, h, P, { convex: false, bevel }), { tone: "mid", ...style, inner }) + extra, [shape], { bias });
    return shape;
  }
  function disc(name, F, s0, s1, r, style = {}, { extra = "", inner = "", bias = 0, steps, wrap = (s) => s } = {}) {
    const shape = record(A.disc(F, s0, s1, r, { name }));
    const paths = G.disc(s0, s1, r, F, P, steps ? { steps } : {});
    put(name, G.add3(F.o, G.mul3(F.a, (s0 + s1) / 2)), wrap(S(paths, { tone: "mid", ...style, inner }) + extra), [shape], { bias });
    return shape;
  }
  const UP = (x, y) => G.frameOf([x, y, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
  const FWD = (x, z) => G.frameAlong([x, 0, z], [0, 1, 0]);

  // A rounded rectangle in a face plane (x, -z), closed: slots, vents, seams that end on themselves.
  const flat = (x0, z0, x1, z1, r, steps = 4) => k.pathOf(k.roundedPlan({ x: x0, y: z0, w: x1 - x0, d: z1 - z0, r }, steps).map(([u, z]) => [u, -z]), true);
  const onFace = (y, d, tone = "lo") => `<g transform="${planeOf(y)}">${Ln(d, { tone })}</g>`;

  // A rounded opening in a face at y with its inner walls drawn (after examples/desk-computer).
  let clips = 0;
  function recess({ x0, x1, z0, z1, r }, y, depth, backClass, back = "") {
    const id = `ps-clip-${clips++}`;
    const ringPts = k.roundedPlan({ x: x0, y: z0, w: x1 - x0, d: z1 - z0, r }, 6);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const { sinA } = k.cameraOf(P);
    const tops = [];
    const sides = [[], [], [], []];
    ringPts.forEach(([ax, az], i) => {
      const [bx, bz] = ringPts[(i + 1) % ringPts.length];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      let [nx, nz] = [(bz - az) / len, -(bx - ax) / len];
      if (nx * (cx - (ax + bx) / 2) + nz * (cz - (az + bz) / 2) < 0) [nx, nz] = [-nx, -nz];
      if (nx <= 0 && nz <= 0) return;
      const quad = k.pathOf([at([ax, y, az]), at([bx, y, bz]), at([bx, y - depth, bz]), at([ax, y - depth, az])], true);
      if (nz >= nx) tops.push(quad);
      else sides[Math.min(3, Math.max(0, Math.floor(((nx * -sinA + 1) / 2) * 4)))].push(quad);
    });
    const shape = flat(x0, z0, x1, z1, r, 6);
    return [
      `<clipPath id="${id}"><path transform="${planeOf(y)}" d="${shape}"/></clipPath>`,
      `<g clip-path="url(#${id})">`,
      `<g transform="${planeOf(y - depth)}"><path class="${backClass}" d="${shape}"/>${back}</g>`,
      `<path class="iso-top" d="${tops.join("")}"/>`,
      ...sides.map((d, shade) => (d.length ? `<path class="iso-shade" data-shade="${shade}" d="${d.join("")}"/>` : "")),
      `</g>`,
      onFace(y, shape, "lo"),
    ].join("");
  }

  // Cables: a filleted route split into depth-sorted chunks (after examples/arcade-cabinet).
  function cable(name, points, r, { shells = [true, true], bend = 18 } = {}) {
    const route = G.fillet(points, Math.max(bend, r * 2.6), 10, { P, tube: r });
    const total = G.pathLength(route);
    const SHELL = r * 6;
    const gaps = [...(shells[0] ? [[0, SHELL]] : []), ...(shells[1] ? [[total - SHELL, total]] : [])];
    R.route(name, route, r, { gaps, limp: true, rims: shells.map((on) => (on ? r * 1.8 : r)), piece: "set" });
    tubePieces(route, r, P, { maxLength: 60, spacing: Math.max(0.8, Math.min(2, r)), gaps }).forEach((piece, index) =>
      put(`${name}:${index}`, piece.mid, tubeSvg(piece, { tone: "mid" }), [A.tube(piece.points, piece.radii)], { bias: 0.05, route: name, chunk: index }),
    );
    [0, 1].forEach((index) => {
      if (!shells[index]) return;
      const end = index ? route[route.length - 1] : route[0];
      const tangent = G.tangentAlong(route, index ? total : 0);
      const F = G.frameAlong(end, tangent);
      const [s0, s1] = index ? [-SHELL, 0] : [0, SHELL];
      const shape = record(A.disc(F, s0, s1, r * 1.8, { name: `${name}.plug${index}`, owner: name }));
      put(`${name}.plug${index}`, G.add3(end, G.mul3(tangent, (s0 + s1) / 2)), S(G.disc(s0, s1, r * 1.8, F, P, { steps: 24 }), { tone: "mid" }), [shape], { bias: 0.15 });
    });
  }
  const { tubePieces, tubeSvg } = T;

  // --- Floor and rug ------------------------------------------------------------------
  slab("stand.rug", RUG, 0, RUG_H, { tone: "lo" }, {
    steps: 3, ground: true,
    extra: Ln(k.planOutline(k.insetPlan(RUG, 16), RUG_H, P, 3) + k.planOutline(k.insetPlan(RUG, 22), RUG_H, P, 3), { tone: "faint" }),
  });

  // --- Media cabinet ------------------------------------------------------------------
  const CAB_IN = k.insetPlan(CAB, 0);
  slab("cab.plinth", k.insetPlan(CAB, 18), 0, 30, { tone: "lo" }, { steps: 2, ground: true });
  slab("cab.body", { ...CAB_IN, d: CAB_IN.d }, 30, CAB_TOP - 16 - 30, { tone: "mid" }, { steps: 2 });
  slab("cab.top", { x: CAB.x - 8, y: CAB.y - 4, w: CAB.w + 16, d: CAB.d + 12, r: 4 }, CAB_TOP - 16, 16, { tone: "mid" }, {
    steps: 3, bevel: 2, inner: Ln(k.sideSeam({ x: CAB.x - 8, y: CAB.y - 4, w: CAB.w + 16, d: CAB.d + 12, r: 4 }, CAB_TOP - 8, P, 3), { tone: "faint" }),
  });
  // Drawer across the top, two doors below; fronts stand 3 mm proud of the carcass.
  const FY = CAB_FRONT;
  box("cab.drawer", [-304, FY, 202], [304, FY + 3, 238], { tone: "mid" }, { r: 1, bevel: 0.8, extra: "" });
  const hinges = (x) => Dots([62, 176].map((z) => at([x, FY + 3, z])), { size: 0.5, tone: "mid" });
  box("cab.door.l", [-304, FY, 42], [-3, FY + 3, 196], { tone: "mid" }, { r: 1, bevel: 0.8, extra: hinges(-298) });
  box("cab.door.r", [3, FY, 42], [304, FY + 3, 196], { tone: "mid" }, { r: 1, bevel: 0.8, extra: hinges(298) });
  box("cab.pull", [-40, FY + 3, 216], [40, FY + 9, 222], { tone: "hi" }, { r: 2, steps: 3 });
  for (const x of [-24, 24]) disc(`cab.knob${x}`, FWD(x, 120), FY + 3, FY + 13, 6, { tone: "hi" }, { steps: 24 });

  // --- Television ---------------------------------------------------------------------
  for (const [x, y] of [[-170, -150], [170, -150], [-120, -360], [120, -360]]) {
    disc("tv.foot", UP(x, y), CAB_TOP, TV_Z[0], 12, { tone: "lo" }, { steps: 20 });
  }
  // Rear housing: the tube's bell, a smaller box set back, with vent slots on top and side.
  const RZ = [TV_Z[0], TV_Z[1] - 30];
  const topVents = Array.from({ length: 9 }, (_, i) => k.planOutline({ x: -100 + i * 25, y: REAR.y + 40, w: 6, d: 130, r: 3 }, RZ[1], P, 3)).join("");
  const sideVents = Array.from({ length: 7 }, (_, i) => {
    const y = REAR.y + 50 + i * 20;
    return k.pathOf(k.roundedPlan({ x: y, y: RZ[0] + 120, w: 6, d: 120, r: 3 }, 3).map(([u, z]) => at([REAR.x + REAR.w, u, z])), true);
  }).join("");
  slab("tv.rear", REAR, RZ[0], RZ[1] - RZ[0], { tone: "mid" }, { steps: 6, bevel: 1.2, extra: Ln(topVents, { tone: "faint" }) + Ln(sideVents, { tone: "faint" }) });
  // Front case with the screen, control strip and front AV jacks.
  const SPEAKER = Array.from({ length: 12 }, (_, i) => flat(80 + i * 7, TV_Z[0] + 16, 83 + i * 7, TV_Z[0] + 52, 1.5, 3)).join("");
  const glare = `M${GLASS.x0 + 16} ${-(GLASS.z1 - 14)}Q${GLASS.x0 + 70} ${-(GLASS.z1 - 4)} ${GLASS.x0 + 150} ${-(GLASS.z1 - 8)}L${GLASS.x0 + 150} ${-(GLASS.z1 - 16)}Q${GLASS.x0 + 70} ${-(GLASS.z1 - 12)} ${GLASS.x0 + 20} ${-(GLASS.z1 - 24)}Z`;
  const s = (GLASS.x1 - GLASS.x0) / SCREEN_W;
  const GLASS_Y = TV_FRONT - 10;
  const screenTransform = (() => {
    const o = at([GLASS.x0, GLASS_Y, GLASS.z1]);
    const px = at([GLASS.x0 + s, GLASS_Y, GLASS.z1]);
    const py = at([GLASS.x0, GLASS_Y, GLASS.z1 - s]);
    const v = (x) => x.toFixed(4);
    return `matrix(${v(px[0] - o[0])} ${v(px[1] - o[1])} ${v(py[0] - o[0])} ${v(py[1] - o[1])} ${o[0].toFixed(2)} ${o[1].toFixed(2)})`;
  })();
  const bezel = recess({ x0: GLASS.x0 - 12, x1: GLASS.x1 + 12, z0: GLASS.z0 - 12, z1: GLASS.z1 + 12, r: GLASS.r + 8 }, TV_FRONT, 4, "ps-bezel",
    "");
  const screen = recess(GLASS, TV_FRONT - 4, 6, "ps-glass",
    `<path class="ps-glare" d="${glare}"/>`) + `<g id="tv-screen" transform="${screenTransform}"><rect width="${SCREEN_W}" height="${SCREEN_H}" fill="none"/></g>`;
  slab("tv.case", TV, TV_Z[0], TV_Z[1] - TV_Z[0], { tone: "mid" }, {
    steps: 4, bevel: 2,
    inner: Ln(k.sideSeam(TV, TV_Z[0] + 70, P, 4), { tone: "faint" }),
    extra: bezel + screen + onFace(TV_FRONT, SPEAKER, "faint") + onFace(TV_FRONT, flat(-176, TV_Z[0] + 10, 176, TV_Z[0] + 60, 4, 4), "faint")
      + Dots([at([-24, TV_FRONT, TV_Z[0] + 33])], { size: 1.3, tone: "hi" }),
  });
  // Control strip: power switch, indicator, two rockers, label plate, AV jacks.
  box("tv.switch", [-60, TV_FRONT, TV_Z[0] + 24], [-34, TV_FRONT + 5, TV_Z[0] + 42], { tone: "hi" }, { r: 1.5, steps: 3 });
  for (const [i, x] of [-4, 14, 32, 50].entries()) box(`tv.key${i}`, [x, TV_FRONT, TV_Z[0] + 28], [x + 12, TV_FRONT + 3, TV_Z[0] + 38], { tone: "mid" }, { r: 1, steps: 2 });
  box("tv.label", [-112, TV_FRONT, TV_Z[0] + 66], [-60, TV_FRONT + 1, TV_Z[0] + 76], { tone: "lo" }, {
    r: 0.6, extra: Ln(path3([[-106, TV_FRONT + 1.02, TV_Z[0] + 71], [-78, TV_FRONT + 1.02, TV_Z[0] + 71]]), { tone: "lo", free: true }),
  });
  const JACK_Z = TV_Z[0] + 33;
  const JACKS = [-160, -140, -120];
  box("tv.jackplate", [-172, TV_FRONT, JACK_Z - 11], [-108, TV_FRONT + 1.5, JACK_Z + 11], { tone: "lo" }, { r: 2, steps: 3 });
  for (const x of JACKS) {
    const F = FWD(x, JACK_Z);
    disc(`tv.jack${x}`, F, TV_FRONT + 1.5, TV_FRONT + 9, 6, { tone: "mid" }, { steps: 20, extra: Ln(G.circleOf(F, TV_FRONT + 9, 2, P, 16), { tone: "lo" }) });
  }

  // --- PlayStation ----------------------------------------------------------------------
  const [Z0, Z1] = PS_Z;
  for (const [x, y] of k.corners(PS, 24)) disc("ps.foot", UP(x, y), RUG_H, Z0, 7, { tone: "lo" }, { steps: 16 });
  // Right-side vents (closed slots) and the shell seam.
  const psVents = Array.from({ length: 10 }, (_, i) => {
    const y = PS.y + 40 + i * 11;
    return k.pathOf(k.roundedPlan({ x: y, y: Z0 + 14, w: 4, d: 26, r: 2 }, 3).map(([u, z]) => at([PS.x + PS.w, u, z])), true);
  }).join("");
  // Front: two port bays, each a controller port with a memory card slot above it.
  const bays = [PS.x + 28, PS.x + 140].map((x0) => [
    flat(x0, Z0 + 6, x0 + 96, Z0 + 42, 4, 3),
    flat(x0 + 14, Z0 + 32, x0 + 82, Z0 + 36, 2, 3),
    flat(x0 + 22, Z0 + 12, x0 + 74, Z0 + 24, 5, 3),
  ].join("")).join("");
  // Top: lid ring, lid, hub, grip dots.
  const LID = { x: PS.x + 135, y: PS.y + 92, r: 62 };
  // Power indicator in front of POWER, and the one engraved label beside it.
  const LED = [POWER.x, POWER.y + 27, Z1];
  const led = `<g id="ps-led">${Ln(k.ring(LED[0], LED[1], 3, Z1, P, 16), { tone: "lo" })}<ellipse class="ps-led" cx="${at(LED)[0].toFixed(1)}" cy="${at(LED)[1].toFixed(1)}" rx="${(2 * KS).toFixed(2)}" ry="${(2 * KS * Math.sin(ELEVATION * Math.PI / 180)).toFixed(2)}"/></g>`;
  const word = k.faceTextSvg(k.topMatrix([POWER.x + 26, POWER.y + 3], Z1, P, "x"), "POWER", { size: 9, tone: "lo" });
  const topDetail = Ln(k.ring(LID.x, LID.y, LID.r + 5, Z1, P, 72), { tone: "lo" });
  slab("ps.body", PS, Z0, Z1 - Z0, { tone: "mid" }, {
    steps: 5, bevel: 1.6,
    inner: Ln(k.sideSeam(PS, Z0 + 48, P, 5), { tone: "faint" }),
    extra: topDetail + Ln(psVents, { tone: "faint" }) + onFace(PS_FRONT, bays, "lo") + led + word,
  });
  disc("ps.lid", UP(LID.x, LID.y), Z1, Z1 + 2, LID.r, { tone: "hi" }, {
    steps: 72,
    extra: Ln(k.ring(LID.x, LID.y, 14, Z1 + 2, P, 32) + k.ring(LID.x, LID.y, LID.r - 10, Z1 + 2, P, 72), { tone: "faint" })
      // Grip texture at the lid's front right edge.
      + Dots([0, 1, 2].flatMap((j) => [-2, -1, 0, 1, 2].map((i) => {
        const a = Math.PI / 4 + i * 0.09;
        const rr = LID.r - 4 - j * 3;
        return at([LID.x + rr * Math.cos(a), LID.y + rr * Math.sin(a), Z1 + 2]);
      })), { size: 0.45, tone: "mid" }),
  });
  // Buttons. POWER is the lit part and is wrapped so the page can press it.
  const btn = (name, x, y, r, h, style, options = {}) => {
    disc(`${name}.seat`, UP(x, y), Z1, Z1 + 0.8, r + 3, { tone: "lo" }, { steps: 40 });
    disc(name, UP(x, y), Z1 + 0.8, Z1 + 0.8 + h, r, style, { steps: 40, ...options });
  };
  btn("ps.reset", POWER.x, POWER.y - 46, 9, 2.5, { tone: "mid" });
  btn("ps.open", PS.x + PS.w - 40, POWER.y, 17, 3, { tone: "mid" });
  btn("ps.power", POWER.x, POWER.y, POWER.r, 5, { tone: "hi", lit: true }, {
    wrap: (svg) => `<g id="ps-power">${svg}</g>`,
    extra: Ln(k.ring(POWER.x, POWER.y, POWER.r - 4, Z1 + 5.8, P, 40), { tone: "lo" }),
  });

  // --- Controller ------------------------------------------------------------------------
  const arc = (cx, cy, r, a0, a1, n = 6) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (a0 + ((a1 - a0) * i) / n) * (Math.PI / 180);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  // One loop: top corners, right grip, the gap between the grips, left grip.
  const outline = [
    ...arc(-60, -16, 14, 180, 270, 4),
    ...arc(60, -16, 14, 270, 360, 4),
    ...arc(60, 40, 15, -20, 180, 10),
    [40, 24], [28, 15], [-28, 15], [-40, 24],
    ...arc(-60, 40, 15, 0, 200, 10),
  ];
  const cs = Math.cos(PAD.turn);
  const sn = Math.sin(PAD.turn);
  const toPad = ([u, v]) => [PAD.x + u * cs - v * sn, PAD.y + u * sn + v * cs];
  const PZ = [RUG_H, RUG_H + 20];
  const padRing = outline.map(toPad);
  const padSeam = k.ringSeam(padRing, PZ[0] + 8, P);
  ring("pad.body", padRing, PZ[0], PZ[1] - PZ[0], { tone: "mid" }, { bevel: 1.2, inner: Ln(padSeam, { tone: "faint" }) });
  const cross = [[-4, -13], [4, -13], [4, -4], [13, -4], [13, 4], [4, 4], [4, 13], [-4, 13], [-4, 4], [-13, 4], [-13, -4], [-4, -4]];
  ring("pad.dpad", cross.map(([u, v]) => toPad([u - 44, v - 2])), PZ[1], 2.5, { tone: "hi" });
  for (const [i, [u, v]] of [[44, -13], [55, -2], [44, 9], [33, -2]].entries()) {
    const [x, y] = toPad([u, v]);
    disc(`pad.face${i}`, UP(x, y), PZ[1], PZ[1] + 2.5, 4.6, { tone: "hi" }, { steps: 20 });
  }
  for (const u of [-52, 52]) ring(`pad.shoulder${u}`, [[-14, -36], [14, -36], [14, -30], [-14, -30]].map(([a, b]) => toPad([u + a, b])), PZ[0] + 8, 9, { tone: "mid" });
  for (const u of [-10, 10]) {
    const pts = [[-4, -1.6], [4, -1.6], [4, 1.6], [-4, 1.6]].map(([a, b]) => toPad([u + a, 4 + b]));
    ring(`pad.mid${u}`, pts, PZ[1], 1, { tone: "lo" });
  }

  // --- Cables ------------------------------------------------------------------------------
  // AV: from the multi-out on the back of the console, along the rug, up in front of the
  // cabinet and into the video jack on the front of the set.
  const AV_R = 2.6;
  const jack = JACKS[0];
  const OUT = [PS.x + 70, PS.y, Z0 + 26]; // multi-out on the back
  cable("cable.av", [
    OUT,
    [OUT[0], OUT[1] - 24, OUT[2]],
    [OUT[0], OUT[1] - 34, RUG_H + AV_R * 1.6],
    [jack, 40, RUG_H + AV_R * 1.6],
    [jack, 8, RUG_H + AV_R * 1.6],
    [jack, 8, JACK_Z],
    [jack, TV_FRONT + 9, JACK_Z],
  ], AV_R, { bend: 22 });
  // Controller: from the top edge of the pad, across the rug to port 1 on the front.
  const PAD_R = 2;
  const padOut = toPad([0, -30]);
  const padDir = [sn, -cs];
  const portX = PS.x + 28 + 48;
  const portZ = Z0 + 18;
  cable("cable.pad", [
    [padOut[0], padOut[1], PZ[0] + 11],
    [padOut[0] + padDir[0] * 30, padOut[1] + padDir[1] * 30, PZ[0] + 11],
    [padOut[0] + padDir[0] * 75, padOut[1] + padDir[1] * 75, RUG_H + PAD_R * 1.6],
    [portX + 30, PS_FRONT + 60, RUG_H + PAD_R * 1.6],
    [portX, PS_FRONT + 30, portZ],
    [portX, PS_FRONT, portZ],
  ], PAD_R, { bend: 16 });

  A.settle(R, P);
  R.items.sort((a, b) => a.key - b.key);
  const body = R.items.map((item) => `<g class="it" data-name="${item.name}">${item.svg}</g>`).join("");

  // Screen box of the POWER button top, as percentages of the viewBox, for the HTML button.
  const top = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return at([POWER.x + (POWER.r + 3) * Math.cos(a), POWER.y + (POWER.r + 3) * Math.sin(a), Z1 + 5.8]);
  });
  const xs = top.map((p) => p[0]);
  const yss = top.map((p) => p[1]);
  const pct = (v, of) => Math.round((v / of) * 10000) / 100;
  const press = k.axisVector(P, [0, 0, -PRESS]);
  const json = {
    viewBox: `0 0 ${W} ${H}`,
    screen: { transform: screenTransform, width: SCREEN_W, height: SCREEN_H },
    power: { x: pct(Math.min(...xs), W), y: pct(Math.min(...yss), H), w: pct(Math.max(...xs) - Math.min(...xs), W), h: pct(Math.max(...yss) - Math.min(...yss), H) },
    press: { dx: Math.round(press[0] * 100) / 100, dy: Math.round(press[1] * 100) / 100 },
  };
  return { body, json, R, P, H, items: R.items.length, KS };
}
