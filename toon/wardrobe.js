// Hair, headwear, clothes, shoes, accessories and hand props, all made of the framework's Pen, contours, shading and
// thick-thin ink ring. K carries the measurements of the figure being drawn (see cast.js).

const PANTS = "#3b3f52", BOOTS = "#4a3426", HAIR = "#3b2a22";

// ---------------- small helpers ----------------
/** fill + framework ink ring */
const solid = (K, pts, col, R, w = K.ow, sh = SH_FELT, shift = 0.38) => {
  K.p.shadedFill(pts, col, mul(col, sh), K.light, R, shift);
  K.p.inkRing(pts, w, K.thick);
};
const cloth = (K, pts, col, w = K.ow) => { K.p.gradFill(pts, col, mul(col, SH_CLOTH), K.light); K.p.inkRing(pts, w, K.thick); };
const oval = (x, y, rx, ry, rot = 0) => ellPts(x, y, rx, ry, 0, 360, rot).slice(0, -1);
/** dense clockwise contour through corner points, each edge bowed by its own control offset [dx, dy] */
const shape = (corners) => corners.flatMap(([a, bow], i) => {
  const b = corners[(i + 1) % corners.length][0], m = [(a[0] + b[0]) / 2 + (bow?.[0] ?? 0), (a[1] + b[1]) / 2 + (bow?.[1] ?? 0)];
  return curve(a, m, b, 10).slice(0, -1);
});
/** several overlapping puffs outlined as one mass */
const puffs = (K, list, col) => {
  const p = K.p;
  for (const [x, y, rx, ry = rx] of list) p.ell(x, y, rx + K.ow * 0.55, ry + K.ow * 0.55, INK, 0);
  for (const [x, y, rx, ry = rx] of list) p.ell(x, y, rx - K.ow * 0.35, ry - K.ow * 0.35, col, 0);
};

// ---------------- hair ----------------
/** a cap of hair cut from the head contour above crown + frac * HH */
const hairCap = (K, col, frac, scallop, grow = 1.03) => {
  const { H, cx, hc, u, p } = K, hp = blobPts(cx, hc, H), cut = hc - H.b + frac * 2 * H.b, n = hp.length;
  const keep = ([, y]) => y < cut;
  const start = Math.max(0, hp.findIndex((q, i) => keep(q) && !keep(hp[(i + n - 1) % n])));
  const arc = [...hp.slice(start), ...hp.slice(0, start)].filter(keep).map(([x, y]) => [cx + (x - cx) * grow, hc + (y - hc) * grow]);
  if (arc.length < 3) return;
  if (scallop) {
    const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
    for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
  }
  p.shadedFill(arc, col, mul(col, SH_FELT), K.light, H.a, 0.35);
  p.poly(arc, null, K.ow);
};
const bigBack = (K, col, a, b, dy, nBot = 2.6, noise = 0.008) => {
  const { H, cx, hc } = K;
  solid(K, blobPts(cx, hc + dy * 2 * H.b, { ...H, a: H.a * a, b: H.b * b, egg: 0.1, asym: 0, nTop: 2, nBot, noise, seed: H.seed + 2 }), col, H.a * 1.2, K.ow * 0.85);
};
/** braid: a chain of beads from the side of the head down over the shoulder, swinging with K.swing */
const braid = (K, col, s) => {
  const { H, cx, hc, u, p } = K;
  let x = cx + s * 0.96 * H.a, y = hc + 0.2 * H.b;
  for (let i = 0; i < 6; i++) {
    x += s * (i < 2 ? 4 : -0.4) * u + K.swing * i * 1.4 * u;
    y += 14 * u;
    solid(K, oval(x, y, (13 - i * 0.9) * u, 10.5 * u, s * (i % 2 ? 24 : -24)), col, 12 * u, K.ow * 0.62);
  }
  p.ell(x, y + 9 * u, 5 * u, 4 * u, K.look.accent ?? "#d2453a", 2 * u);
  p.poly([[x - 3 * u, y + 11 * u], [x + 3 * u, y + 11 * u], [x + 5 * u + K.swing * 3 * u, y + 24 * u], [x - 5 * u + K.swing * 3 * u, y + 24 * u]], col, 2.4 * u);
};

/** each style: back (behind the head), front (over the head), over (in front of the body, e.g. braids) */
const HAIR_STYLES = {
  botak: {},
  belah: { front: (K, c) => { hairCap(K, c, 0.36, true); K.p.stroke([[K.cx + K.side * 10 * K.u, K.crown + 6 * K.u], [K.cx + K.side * 4 * K.u, K.crown + 24 * K.u]], 1.4 * K.u); } },
  cepak: { front: (K, c) => hairCap(K, c, 0.27, false) },
  klimis: { front: (K, c) => {
    hairCap(K, c, 0.3, false, 1.05);
    for (const d of [0, 1]) K.p.stroke(curve([K.cx - K.side * (30 - 12 * d) * K.u, K.crown + (20 + 5 * d) * K.u], [K.cx, K.crown + (6 + 7 * d) * K.u], [K.cx + K.side * 34 * K.u, K.crown + (13 + 6 * d) * K.u]), 1.5 * K.u, mix(c, "#ffffff", 0.35));
  } },
  jambul: { front: (K, c) => {
    hairCap(K, c, 0.31, false);
    const { cx, crown: y, u, side: s } = K;
    solid(K, shape([[[cx - s * 26 * u, y + 10 * u], [s * -8 * u, -16 * u]], [[cx + s * 10 * u, y - 22 * u], [s * 6 * u, -8 * u]], [[cx + s * 34 * u, y - 8 * u], [s * -4 * u, 6 * u]], [[cx + s * 20 * u, y + 12 * u], [0, 6 * u]]]), c, 34 * u, K.ow * 0.8);
  } },
  mangkok: { front: (K, c) => hairCap(K, c, 0.43, false, 1.09) },
  acak: { front: (K, c) => {
    const { cx, hc, H, u, p } = K;
    for (let i = -3; i <= 3; i++) {
      const a = rad(-90 + i * 21), bx = cx + Math.cos(a) * H.a * 0.86, by = hc + Math.sin(a) * H.b * 0.86, tip = 1.36 + 0.09 * Math.sin(i * 2.7);
      p.poly([[bx - 11 * u, by + 5 * u], [cx + Math.cos(a + 0.07) * H.a * tip, hc + Math.sin(a + 0.07) * H.b * tip], [bx + 11 * u, by + 5 * u]], c, K.ow * 0.8);
    }
    hairCap(K, c, 0.33, true);
  } },
  keriting: { front: (K, c) => {
    const { cx, hc, H, u } = K, list = [];
    for (let i = 0; i <= 10; i++) { const a = rad(-182 + i * 18.4); list.push([cx + Math.cos(a) * H.a * 0.97, hc + Math.sin(a) * H.b * 0.99, 14 * u]); }
    for (let i = -2; i <= 2; i++) list.push([cx + i * 15 * u, hc - H.b * 0.78 + Math.abs(i) * 3 * u, 13 * u]);
    puffs(K, list, c);
  } },
  undercut: { front: (K, c) => {
    const { cx, hc, H, u, p, side: s } = K;
    hairCap(K, mix(c, K.skin, 0.55), 0.34, false, 1.005);
    solid(K, shape([[[cx - s * 40 * u, hc - 0.62 * H.b], [s * -4 * u, -24 * u]], [[cx + s * 6 * u, K.crown - 18 * u], [s * 14 * u, -6 * u]], [[cx + s * 46 * u, hc - 0.6 * H.b], [s * -2 * u, 2 * u]], [[cx + s * 2 * u, hc - 0.66 * H.b], [0, -4 * u]]]), c, 50 * u, K.ow * 0.85);
    p.stroke(curve([cx - s * 24 * u, hc - 0.72 * H.b], [cx, K.crown - 4 * u], [cx + s * 30 * u, hc - 0.74 * H.b]), 1.3 * u, mix(c, "#ffffff", 0.3));
  } },
  mohawk: { front: (K, c) => {
    const { cx, crown: y, u } = K;
    hairCap(K, mix(c, K.skin, 0.6), 0.3, false, 1.005);
    const pts = [[cx - 24 * u, y + 28 * u]];
    for (let i = 0; i < 5; i++) pts.push([cx - 27 * u + i * 10 * u, y + (-3 - 7 * Math.sin((i + 0.5) / 5 * Math.PI)) * u], [cx - 20 * u + i * 11 * u, y - (16 + 20 * Math.sin((i + 0.5) / 5 * Math.PI)) * u]);
    pts.push([cx + 27 * u, y + 2 * u], [cx + 24 * u, y + 28 * u]);
    K.p.poly(pts, c, K.ow * 0.85);
  } },
  gondrong: { back: (K, c) => bigBack(K, c, 1.13, 1.16, 0.1), front: (K, c) => { hairCap(K, c, 0.34, false, 1.06); K.p.stroke([[K.cx, K.crown - 2 * K.u], [K.cx - 2 * K.u, K.crown + 26 * K.u]], 1.6 * K.u); } },
  // ---- long / women ----
  panjang: { back: (K, c) => bigBack(K, c, 1.16, 1.34, 0.17), front: (K, c) => hairCap(K, c, 0.36, true) },
  poni: { back: (K, c) => bigBack(K, c, 1.15, 1.3, 0.14, 3.4), front: (K, c) => hairCap(K, c, 0.44, false, 1.06) },
  gelombang: {
    back: (K, c) => {
      const { cx, hc, H, u } = K, list = [[cx, hc, H.a * 1.08, H.b * 1.1]];
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) list.push([cx + s * (H.a * (1.02 + 0.1 * Math.sin(i * 1.7))) + K.swing * i * 2 * u, hc + (-6 + i * 19) * u, (17 - i) * u]);
      puffs(K, list, c);
    },
    front: (K, c) => hairCap(K, c, 0.34, true, 1.06),
  },
  bob: { back: (K, c) => bigBack(K, c, 1.2, 1.08, 0.02, 4.0), front: (K, c) => { hairCap(K, c, 0.38, false, 1.07); K.p.stroke([[K.cx + K.side * 14 * K.u, K.crown + 8 * K.u], [K.cx + K.side * 26 * K.u, K.crown + 30 * K.u]], 1.4 * K.u); } },
  pendek: {
    back: (K, c) => { const { cx, hc, H, u } = K; for (const s of [-1, 1]) solid(K, oval(cx + s * 0.95 * H.a, hc + 0.12 * H.b, 14 * u, 27 * u, -s * 14), c, 27 * u, K.ow * 0.8); },
    front: (K, c) => hairCap(K, c, 0.34, true, 1.06),
  },
  kuncir: {
    back: (K, c) => {
      const { cx, hc, H, u, p, side } = K, s = -side;
      solid(K, oval(cx + s * (1.08 * H.a) + K.swing * 7 * u, hc + 0.12 * H.b, 17 * u, 30 * u, -s * 18 - K.swing * 16), c, 30 * u, K.ow * 0.85);
      p.ell(cx + s * 0.93 * H.a, hc - 0.44 * H.b, 7 * u, 7 * u, K.look.accent ?? "#d2453a", 2.4 * u);
    },
    front: (K, c) => hairCap(K, c, 0.36, false),
  },
  ekorkuda: {
    back: (K, c) => {
      const { cx, crown: y, u, side } = K, s = -side, w = K.swing * 12 * u;
      solid(K, shape([[[cx + s * 6 * u, y - 2 * u], [s * 14 * u, -26 * u]], [[cx + s * 62 * u + w, y + 18 * u], [s * 16 * u, 6 * u]], [[cx + s * 68 * u + w * 1.6, y + 92 * u], [s * -12 * u, -6 * u]], [[cx + s * 40 * u, y + 24 * u], [s * -6 * u, -10 * u]]]), c, 50 * u, K.ow * 0.85);
    },
    front: (K, c) => { hairCap(K, c, 0.32, false); K.p.ell(K.cx - K.side * 16 * K.u, K.crown - 1 * K.u, 9 * K.u, 6 * K.u, K.look.accent ?? "#d2453a", 2.4 * K.u); },
  },
  sanggul: {
    back: (K, c) => solid(K, oval(K.cx - K.side * 0.28 * K.H.a, K.crown - 6 * K.u, 21 * K.u, 17 * K.u), c, 21 * K.u, K.ow * 0.85),
    front: (K, c) => hairCap(K, c, 0.34, false),
  },
  cepol: {
    back: (K, c) => { for (const s of [-1, 1]) solid(K, oval(K.cx + s * 0.66 * K.H.a, K.crown + 4 * K.u, 18 * K.u, 17 * K.u), c, 18 * K.u, K.ow * 0.85); },
    front: (K, c) => hairCap(K, c, 0.36, true),
  },
  kepang: { front: (K, c) => hairCap(K, c, 0.36, true), over: (K, c) => braid(K, c, -K.side) },
  kepangdua: { front: (K, c) => { hairCap(K, c, 0.36, false); K.p.stroke([[K.cx, K.crown - 2 * K.u], [K.cx, K.crown + 28 * K.u]], 1.4 * K.u); }, over: (K, c) => { braid(K, c, -1); braid(K, c, 1); } },
};

// ---------------- headwear ----------------
/** half ellipse with a sagging lower edge: the base shape of most caps */
const dome = (cx, yb, rx, ry, sag) => {
  const pts = ellPts(cx, yb, rx, ry, 180, 360, 0, 36);
  for (let i = 11; i >= 1; i--) { const t = i / 12; pts.push([cx - rx + 2 * rx * t, yb + sag * (1 - (2 * t - 1) ** 2)]); }
  return pts;
};
const tails = (K, col, y, long) => {
  const { cx, H, u, side, p } = K, a = H.a, w = K.swing * 6 * u;
  for (const [dx, dy] of long) p.poly([[cx - side * 0.95 * a, y - 4 * u], [cx - side * (a + dx * u) + w, y + dy * u - 8 * u], [cx - side * (a + (dx - 7) * u) + w, y + dy * u]], col, K.ow * 0.7);
};
/** brim: the brows sit 3u lower under it; covers: tall hair on top is left out */
const HATS = {
  peci: { col: "#2b2733", brim: true, draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p } = K, yb = crown + 0.27 * HH;
    solid(K, [[cx - 0.8 * a, yb], [cx - 0.7 * a, yb - 0.44 * HH], [cx - 0.3 * a, yb - 0.5 * HH], [cx + 0.3 * a, yb - 0.5 * HH], [cx + 0.7 * a, yb - 0.44 * HH], [cx + 0.8 * a, yb], ...curve([cx + 0.8 * a, yb], [cx, yb + 4 * u], [cx - 0.8 * a, yb], 12).slice(1, -1)], col, a);
    p.stroke(curve([cx - 0.62 * a, yb - 0.42 * HH], [cx, yb - 0.45 * HH], [cx + 0.62 * a, yb - 0.42 * HH]), 1.4 * u, mul(col, [1.8, 1.8, 1.8]));
  } },
  blangkon: { col: "#5a3420", brim: true, draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p, side } = K, yb = crown + 0.29 * HH, pts = dome(cx, yb, 1.03 * a, yb - crown + 0.1 * HH, 5 * u);
    solid(K, oval(cx - side * 0.98 * a, yb - 0.04 * HH, 15 * u, 11 * u, side * 20), col, 15 * u, K.ow * 0.85);
    p.shadedFill(pts, col, mul(col, SH_FELT), K.light, a, 0.38);
    p.clip(pts, () => {
      for (let j = 0; j < 4; j++) for (let i = -6; i <= 6; i++) p.ell(cx + i * 11 * u + (j % 2) * 5 * u, yb - 6 * u - j * 12 * u, 2.6 * u, 2.6 * u, mix(col, "#ffe9b0", 0.55), 0);
      p.band(curve([cx - 1.1 * a, yb - 2 * u], [cx, yb + 3 * u], [cx + 1.1 * a, yb - 2 * u]), mul(col, [0.72, 0.68, 0.7]), 9 * u, 1.4 * u);
    });
    p.inkRing(pts, K.ow, K.thick);
  } },
  bandana: { col: "#c2453a", brim: true, draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p } = K, yb = crown + 0.3 * HH, pts = dome(cx, yb, 1.03 * a, yb - crown + 0.1 * HH, 5 * u);
    p.shadedFill(pts, col, mul(col, SH_FELT), K.light, a, 0.38);
    p.clip(pts, () => { for (let j = 0; j < 4; j++) for (let i = -6; i <= 6; i++) p.ell(cx + i * 11 * u + (j % 2) * 5 * u, yb - 6 * u - j * 12 * u, 2.6 * u, 2.6 * u, mix(col, "#ffe9b0", 0.55), 0); });
    p.inkRing(pts, K.ow, K.thick);
    tails(K, col, yb - 2 * u, [[17, 14], [9, 24]]);
  } },
  ikat: { col: "#c2453a", draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p } = K, y = crown + 0.27 * HH;
    tails(K, col, y, [[20, 16], [12, 28]]);
    p.band(curve([cx - 0.93 * a, y - 2 * u], [cx, y + 4 * u], [cx + 0.93 * a, y - 2 * u]), col, 11 * u, 2 * u, "round");
  } },
  koki: { col: "#f6f3ea", brim: true, covers: true, draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p } = K, yb = crown + 0.24 * HH;
    puffs(K, [[-0.5, -0.45, 25, 23], [0.5, -0.45, 25, 23], [0, -0.6, 31, 28]].map(([x, y, rx, ry]) => [cx + x * a, yb + y * HH, rx * u, ry * u]), col);
    solid(K, rrect(cx - 0.72 * a, yb - 0.4 * HH, cx + 0.72 * a, yb, 6 * u), col, a);
    for (const x of [-0.34, 0, 0.34]) p.stroke([[cx + x * a, yb - 0.33 * HH], [cx + x * a, yb - 0.1 * HH]], 1.3 * u, mul(col, SH_CLOTH));
  } },
  caping: { col: "#d8a84e", brim: true, covers: true, draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p, side } = K, yb = crown + 0.27 * HH, tip = [cx + 2 * u * side, yb - 0.72 * HH];
    const pts = [...curve([cx - 1.6 * a, yb + 4 * u], [cx - 0.75 * a, yb - 0.42 * HH], tip), ...curve(tip, [cx + 0.75 * a, yb - 0.42 * HH], [cx + 1.6 * a, yb + 4 * u]).slice(1),
      ...curve([cx + 1.6 * a, yb + 4 * u], [cx, yb + 2 * u], [cx - 1.6 * a, yb + 4 * u]).slice(1, -1)];
    p.shadedFill(pts, col, mul(col, SH_FELT), K.light, 1.5 * a, 0.35);
    p.clip(pts, () => { for (let i = -5; i <= 5; i++) p.stroke([tip, [cx + i * 0.34 * a, yb + 8 * u]], 1.2 * u, mul(col, [0.68, 0.6, 0.55])); });
    p.inkRing(pts, K.ow, K.thick);
  } },
  sorban: { col: "#f4efe2", brim: true, covers: true, draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p, side } = K, yb = crown + 0.28 * HH, pts = dome(cx, yb, 1.1 * a, yb - crown + 0.26 * HH, 6 * u);
    solid(K, shape([[[cx - side * 0.8 * a, yb - 6 * u], [-side * 8 * u, 0]], [[cx - side * 1.12 * a, yb + 0.55 * HH], [0, 6 * u]], [[cx - side * 0.82 * a, yb + 0.55 * HH], [side * 6 * u, 0]]]), col, 40 * u, K.ow * 0.75);
    p.shadedFill(pts, col, mul(col, SH_CLOTH), K.light, a * 1.1, 0.4);
    p.clip(pts, () => { for (let i = 0; i < 4; i++) p.stroke(curve([cx - 1.2 * a, yb - i * 15 * u], [cx, yb - (24 + i * 15) * u], [cx + 1.2 * a, yb - (i - 1) * 15 * u]), 1.8 * u, mul(col, [0.7, 0.68, 0.74])); });
    p.inkRing(pts, K.ow, K.thick);
    p.ell(cx + side * 8 * u, yb - 17 * u, 5.5 * u, 7 * u, K.look.accent ?? "#2f8f6a", 1.8 * u);
  } },
  koboi: { col: "#9a6a3c", brim: true, covers: true, draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p } = K, yb = crown + 0.26 * HH;
    solid(K, shape([[[cx - 0.74 * a, yb], [-5 * u, -12 * u]], [[cx - 0.52 * a, yb - 0.46 * HH], [-2 * u, -12 * u]], [[cx, yb - 0.42 * HH], [0, -8 * u]], [[cx + 0.52 * a, yb - 0.46 * HH], [7 * u, -2 * u]], [[cx + 0.74 * a, yb], [0, 8 * u]]]), col, a);
    p.band(curve([cx - 0.68 * a, yb - 0.14 * HH], [cx, yb - 0.1 * HH], [cx + 0.68 * a, yb - 0.14 * HH]), mul(col, [0.55, 0.5, 0.5]), 7 * u, 1.2 * u);
    solid(K, oval(cx, yb + 2 * u, 1.55 * a, 0.085 * HH), col, 1.5 * a);
  } },
  helm: { col: "#f2c230", brim: true, covers: true, draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p } = K, yb = crown + 0.27 * HH;
    solid(K, dome(cx, yb, 1.05 * a, yb - crown + 0.18 * HH, 4 * u), col, a);
    p.band([[cx, yb - 6 * u], [cx, crown - 0.15 * HH]], mix(col, "#ffffff", 0.35), 9 * u, 1.4 * u, "round");
    p.band(curve([cx - 1.16 * a, yb - u], [cx, yb + 6 * u], [cx + 1.16 * a, yb - u]), col, 7 * u, 2 * u, "round");
  } },
  topi: { col: "#3566a8", brim: false, draw: (K, col) => hatOn(K.p, { hat: "cap", cap: col, jacket: col }, K.hp, K.H, K.cx, K.hc, K.light, K.seed, K.facing, false) },
  tophat: { col: "#2e2a36", brim: true, covers: true, draw: (K) => hatOn(K.p, { hat: "tophat", jacket: K.look.accent ?? "#8c3b4a" }, K.hp, K.H, K.cx, K.hc, K.light, K.seed, K.facing, false) },
  shako: { col: "#3a3d47", brim: true, covers: true, draw: (K) => hatOn(K.p, { hat: "shako", jacket: "#357650" }, K.hp, K.H, K.cx, K.hc, K.light, K.seed, K.facing, false) },
  bonnet: { col: "#e9cf8f", covers: true, behind: (K) => hatBehind(K.p, { hat: "bonnet" }, K.H, K.cx, K.hc, K.light, K.thick, K.ow, false), draw: (K) => hatOn(K.p, { hat: "bonnet" }, K.hp, K.H, K.cx, K.hc, K.light, K.seed, K.facing, false) },
  mahkota: { col: "#f2c94c", brim: true, draw: (K) => crownOn(K.p, K.H, K.cx, K.hc, K.light, K.thick, K.ow, K.u) },
  galea: { col: "#aeb6bf", brim: true, covers: true, behind: (K) => galea(K.p, K.H, K.cx, K.hc, K.light, K.thick, K.ow, false, K.u), draw: (K) => {
    const { H, hc, cx, u, p } = K, bandY = hc - H.b * 0.42, bp = ellPts(cx, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
    p.shadedFill(bp, "#aeb6bf", mul("#aeb6bf", [0.62, 0.64, 0.72]), K.light, H.a, 0.4);
    p.poly(bp, null, K.ow * 0.9);
    p.band([[cx - H.a * 1.05, bandY], [cx + H.a * 1.05, bandY]], "#d9a845", 7 * u, 1.8 * u, "round");
    cheeks(p, H, cx, hc, K.light, K.ow, false, u);
  } },
  bajak: { col: "#2b2733", brim: true, covers: true, draw: (K, col) => {
    const { cx, crown, HH, H: { a }, u, p } = K, yb = crown + 0.27 * HH;
    solid(K, [...curve([cx - 1.45 * a, yb - 0.2 * HH], [cx - 0.7 * a, yb - 0.36 * HH], [cx, yb - 0.66 * HH]), ...curve([cx, yb - 0.66 * HH], [cx + 0.7 * a, yb - 0.36 * HH], [cx + 1.45 * a, yb - 0.2 * HH]).slice(1),
      [cx + 0.9 * a, yb + 2 * u], ...curve([cx + 0.9 * a, yb + 2 * u], [cx, yb - 2 * u], [cx - 0.9 * a, yb + 2 * u]).slice(1)], col, 1.3 * a);
    p.stroke(curve([cx - 1.2 * a, yb - 0.17 * HH], [cx, yb - 0.1 * HH], [cx + 1.2 * a, yb - 0.17 * HH]), 3.2 * u, "#e8c45a");
    p.ell(cx, yb - 0.34 * HH, 8 * u, 7 * u, "#f6f1e6", 1.8 * u);
    for (const s of [-1, 1]) p.dot(cx + s * 3 * u, yb - 0.345 * HH, 2 * u);
  } },
  hijab: { col: "#8a3b6e", covers: true,
    behind: (K, col) => cloth(K, blobPts(K.cx, K.hc + 0.2 * K.HH, { a: K.H.a * 1.22, b: K.H.b * 1.5, nTop: 2.0, nBot: 2.8, egg: 0.2, asym: 0, rot: 0, noise: 0.008, seed: K.H.seed + 5 }), col, K.ow * 0.9),
    draw: (K, col) => {
      const { cx, hc, H, HH, p } = K;
      const outer = blobPts(cx, hc - 0.02 * HH, { ...H, a: H.a * 1.09, b: H.b * 1.1, seed: H.seed + 6 });
      const inner = oval(cx, hc + 0.12 * H.b, 0.85 * H.a, 0.87 * H.b);
      const g = p.g;
      g.beginPath();
      for (const ring of [outer, inner]) { ring.forEach(([x0, y0], i) => { const [x, y] = p.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); }
      g.fillStyle = col; g.fill("evenodd");
      p.inkRing(outer, K.ow, K.thick);
      p.inkRing(inner, K.ow * 0.55, K.thick);
    } },
};

// ---------------- tops ----------------
/** pattern of a shirt, drawn inside the clip of the torso (or of a one-piece garment) */
const vneck = (K, col, w) => K.p.stroke([[K.tcx - 0.34 * K.T.a, K.chin + 0.01 * K.HH], [K.tcx, K.chin + 0.2 * K.HH], [K.tcx + 0.34 * K.T.a, K.chin + 0.01 * K.HH]], w, col);
const buttons = (K, dx = 0, n = 4) => { for (let i = 0; i < n; i++) { const x = K.tcx + dx * i * K.T.a, y = K.chin + 0.22 * K.HH + i * 0.2 * K.HH; K.p.dot(x, y, 3 * K.u, INK); K.p.dot(x, y, 2.2 * K.u, K.look.buttons ?? "#e8c45a"); } };
const across = (K, y, col, w, rim = 1.6) => K.p.band([[K.tcx - 1.8 * K.T.a, y], [K.tcx + 1.8 * K.T.a, y]], col, w, rim * K.u);
const stripesV = (K, col, gap, w) => { for (let i = -8; i <= 8; i++) K.p.stroke([[K.tcx + i * gap * K.T.a, K.top], [K.tcx + i * gap * 1.12 * K.T.a, K.bottom]], w * K.u, col); };
const flower = (K, x, y, r, col, core = "#ffe07a") => { for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; K.p.dot(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72, col); } K.p.dot(x, y, r * 0.6, core); };
const scatter = (K, fn, dx, dy) => { for (let j = 0, y = K.chin + 0.02 * K.HH; y < K.bottom; j++, y += dy * K.HH) for (let i = -5; i <= 5; i++) fn(K.tcx + (i + (j % 2) * 0.5) * dx * K.T.a, y); };

const TOPS = {
  polos: (K) => vneck(K, INK, 2 * K.u),
  lurik: (K, col, ac) => { stripesV(K, ac, 0.24, 3.4); vneck(K, INK, 2 * K.u); },
  garis: (K, col, ac) => { for (let y = K.chin + 0.1 * K.HH; y < K.bottom; y += 0.2 * K.HH) K.p.stroke([[K.tcx - 2 * K.T.a, y], [K.tcx + 2 * K.T.a, y]], 7 * K.u, ac); vneck(K, INK, 2 * K.u); },
  kotak: (K, col, ac) => { stripesV(K, ac, 0.32, 2.8); for (let y = K.chin + 0.04 * K.HH; y < K.bottom; y += 0.19 * K.HH) K.p.stroke([[K.tcx - 2 * K.T.a, y], [K.tcx + 2 * K.T.a, y]], 2.8 * K.u, ac); vneck(K, INK, 2 * K.u); buttons(K); },
  polkadot: (K, col, ac) => { scatter(K, (x, y) => K.p.dot(x, y, 3.6 * K.u, ac), 0.42, 0.17); vneck(K, INK, 2 * K.u); },
  bunga: (K, col, ac) => { scatter(K, (x, y) => flower(K, x, y, 3.6 * K.u, ac), 0.56, 0.22); vneck(K, INK, 2 * K.u); },
  kawung: (K, col, ac) => { scatter(K, (x, y) => { for (const r of [45, -45]) K.p.ell(x, y, 9 * K.u, 3.4 * K.u, ac, 0, 0, 360, r); }, 0.46, 0.19); vneck(K, INK, 2 * K.u); },
  batik: (K, col, ac) => {
    for (let i = -7; i <= 7; i++) {
      const x = K.tcx + i * 0.42 * K.T.a, pts = [];
      for (let k = 0; k <= 24; k++) { const y = K.top + ((K.bottom - K.top) * k) / 24; pts.push([x + (y - K.top) * 0.55 - 0.9 * K.T.a + 4 * K.u * Math.sin(k * 1.3), y]); }
      K.p.stroke(pts, 3.2 * K.u, ac);
      for (let k = 2; k < 24; k += 4) K.p.dot(pts[k][0] + 8 * K.u, pts[k][1], 2 * K.u, mix(ac, "#ffffff", 0.4));
    }
    vneck(K, INK, 2.4 * K.u); buttons(K);
  },
  seragam: (K, col, ac) => {
    const { tcx, chin, HH, T, u, p } = K;
    p.stroke([[tcx, chin + 0.04 * HH], [tcx, K.torsoBot]], 1.8 * u);
    for (const s of [-1, 1]) p.poly(rrect(tcx + s * 0.5 * T.a - 11 * u, chin + 0.3 * HH, tcx + s * 0.5 * T.a + 11 * u, chin + 0.45 * HH, 3 * u), mul(col, [0.86, 0.86, 0.9]), 1.8 * u);
    vneck(K, ac, 4 * u); buttons(K);
    across(K, K.torsoBot - 0.2 * HH, K.look.belt ?? "#4a3426", 0.1 * HH);
    p.poly(rrect(tcx - 7 * u, K.torsoBot - 0.26 * HH, tcx + 7 * u, K.torsoBot - 0.14 * HH, 2 * u), "#e8c45a", 1.8 * u);
  },
  kebaya: (K, col, ac) => {
    const { tcx, chin, HH, T, u, p } = K;
    for (const s of [-1, 1]) p.band([[tcx + s * 0.5 * T.a, chin - 0.06 * HH], [tcx + s * 0.07 * T.a, chin + 0.5 * HH], [tcx + s * 0.07 * T.a, K.bottom]], ac, 7 * u, 1.6 * u);
    across(K, K.torsoBot - 0.08 * HH, ac, 0.08 * HH, 1.4);
    for (let i = 0; i < 3; i++) p.ell(tcx, chin + (0.56 + 0.14 * i) * HH, 3.4 * u, 3.4 * u, "#e8c45a", 1.4 * u);
  },
  koko: (K, col, ac) => {
    const { tcx, chin, HH, T, u, p } = K;
    p.band([[tcx, chin], [tcx, chin + 0.62 * HH]], mul(col, [0.9, 0.9, 0.93]), 9 * u, 1.4 * u);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p.ell(tcx + s * 0.22 * T.a, chin + (0.1 + i * 0.1) * HH, 2.6 * u, 3.6 * u, ac, 0, 0, 360, s * 30);
    across(K, chin + 0.015 * HH, ac, 0.07 * HH, 1.4);
    for (let i = 0; i < 4; i++) p.dot(tcx, chin + (0.14 + i * 0.14) * HH, 2.4 * u);
  },
  beskap: (K, col, ac) => {
    const { tcx, chin, HH, T, u, p } = K;
    p.band([[tcx - 0.45 * T.a, chin], [tcx + 0.28 * T.a, chin + 0.34 * HH], [tcx + 0.28 * T.a, K.bottom]], mul(col, [0.82, 0.8, 0.84]), 6 * u, 1.6 * u);
    for (let i = 0; i < 5; i++) p.ell(tcx + 0.4 * T.a, chin + (0.4 + i * 0.14) * HH, 3 * u, 3 * u, "#e8c45a", 1.4 * u);
    across(K, chin + 0.015 * HH, ac, 0.08 * HH, 1.4);
  },
  surjan: (K, col, ac) => { stripesV(K, ac, 0.2, 4.6); K.p.band([[K.tcx - 0.45 * K.T.a, K.chin], [K.tcx + 0.3 * K.T.a, K.chin + 0.4 * K.HH], [K.tcx + 0.3 * K.T.a, K.bottom]], ac, 6 * K.u, 1.6 * K.u); buttons(K, 0.02); },
  celemek: (K) => vneck(K, INK, 2 * K.u),
  sabuk: (K, col, ac) => { vneck(K, ac, 6 * K.u); across(K, K.torsoBot - 0.24 * K.HH, ac, 0.14 * K.HH, 1.8); },
  rompi: (K, col, ac) => {
    const { tcx, chin, HH, T, u, p } = K, vest = K.look.accent ?? "#3d6b45";
    for (const s of [-1, 1]) p.poly([[tcx + s * 0.34 * T.a, K.top], [tcx + s * 1.8 * T.a, K.top], [tcx + s * 1.8 * T.a, K.bottom + 6 * u], [tcx + s * 0.16 * T.a, K.bottom + 6 * u], [tcx + s * 0.2 * T.a, chin + 0.45 * HH]], vest, 2.4 * u);
  },
  jas: (K, col) => {
    const { tcx, chin, HH, T, u, p } = K, shirt = "#f7f5ee", tie = K.look.accent ?? "#b3202c";
    p.poly([[tcx - 0.42 * T.a, chin - 0.1 * HH], [tcx + 0.42 * T.a, chin - 0.1 * HH], [tcx, chin + 0.55 * HH]], shirt, 1.6 * u);
    p.poly([[tcx - 5 * u, chin + 0.02 * HH], [tcx + 5 * u, chin + 0.02 * HH], [tcx + 3 * u, chin + 0.1 * HH], [tcx + 7 * u, chin + 0.42 * HH], [tcx, chin + 0.52 * HH], [tcx - 7 * u, chin + 0.42 * HH], [tcx - 3 * u, chin + 0.1 * HH]], tie, 1.8 * u);
    for (const s of [-1, 1]) p.poly([[tcx + s * 0.36 * T.a, chin - 0.04 * HH], [tcx + s * 0.66 * T.a, chin + 0.2 * HH], [tcx + s * 0.44 * T.a, chin + 0.24 * HH], [tcx + s * 0.56 * T.a, chin + 0.32 * HH], [tcx + s * 0.02 * T.a, chin + 0.56 * HH]], mul(col, [0.82, 0.8, 0.86]), 2 * u);
    for (let i = 0; i < 2; i++) p.dot(tcx, chin + (0.68 + i * 0.17) * HH, 3 * u);
    p.stroke([[tcx - 0.66 * T.a, chin + 0.42 * HH], [tcx - 0.36 * T.a, chin + 0.4 * HH]], 1.8 * u);
  },
  kaos: (K, col, ac) => {
    const { tcx, chin, HH, T, u, p } = K;
    p.stroke(curve([tcx - 0.36 * T.a, chin - 0.02 * HH], [tcx, chin + 0.13 * HH], [tcx + 0.36 * T.a, chin - 0.02 * HH]), 5 * u, mul(col, [0.76, 0.74, 0.8]));
    p.ell(tcx, chin + 0.46 * HH, 13 * u, 13 * u, ac, 1.8 * u);
    flower(K, tcx, chin + 0.46 * HH, 4 * u, "#ffffff", ac);
  },
  jaket: (K, col, ac) => {
    const { tcx, chin, HH, T, u, p } = K;
    p.band([[tcx, chin], [tcx, K.bottom]], ac, 4 * u, 1.4 * u);
    for (const s of [-1, 1]) {
      p.poly([[tcx, chin + 0.04 * HH], [tcx + s * 0.56 * T.a, chin - 0.08 * HH], [tcx + s * 0.42 * T.a, chin + 0.26 * HH]], mul(col, [0.82, 0.8, 0.86]), 2 * u);
      p.stroke([[tcx + s * 0.32 * T.a, K.torsoBot - 0.24 * HH], [tcx + s * 0.62 * T.a, K.torsoBot - 0.34 * HH]], 2.4 * u);
    }
    across(K, K.torsoBot - 0.03 * HH, mul(col, [0.76, 0.74, 0.8]), 0.09 * HH, 1.4);
  },
  hoodie: (K, col) => {
    const { tcx, chin, HH, T, u, p } = K;
    p.poly([[tcx - 0.5 * T.a, K.torsoBot - 0.36 * HH], [tcx + 0.5 * T.a, K.torsoBot - 0.36 * HH], [tcx + 0.68 * T.a, K.torsoBot - 0.08 * HH], [tcx - 0.68 * T.a, K.torsoBot - 0.08 * HH]], mul(col, [0.86, 0.84, 0.9]), 1.8 * u);
    for (const s of [-1, 1]) { p.stroke([[tcx + s * 0.18 * T.a, chin + 0.04 * HH], [tcx + s * 0.22 * T.a, chin + 0.36 * HH]], 2.2 * u, "#f2efe6"); p.dot(tcx + s * 0.22 * T.a, chin + 0.38 * HH, 2.4 * u, "#f2efe6"); }
  },
  zirah: (K) => {
    const { tcx, chin, HH, T, u, p } = K, t = chin - 0.1 * HH, b = K.torsoBot - 0.25 * HH;
    for (let i = 0; i < 5; i++) { const y0 = t + ((b - t) * i) / 5, y1 = t + ((b - t) * (i + 1)) / 5; p.poly([[tcx - 1.8 * T.a, y0], [tcx + 1.8 * T.a, y0 + 3 * u], [tcx + 1.8 * T.a, y1 + 3 * u], [tcx - 1.8 * T.a, y1]], i % 2 ? "#a7b0ba" : "#bcc4cc", 1.8 * u); }
    across(K, K.torsoBot - 0.2 * HH, "#7a4a2a", 0.08 * HH);
    for (let i = -2; i <= 2; i++) p.dot(tcx + i * 0.3 * T.a, K.torsoBot - 0.2 * HH, 2.4 * u, "#d9a845");
  },
};
const APRON = (K) => {
  const { tcx, chin, HH, T, u, p } = K, ap = K.look.accent ?? "#d9a441", y0 = chin + 0.32 * HH, y1 = K.torsoBot + 0.24 * HH;
  for (const s of [-1, 1]) p.stroke([[tcx + s * 0.5 * T.a, chin + 0.02 * HH], [tcx + s * 0.42 * T.a, y0]], 3.2 * u, mul(ap, [0.7, 0.66, 0.66]));
  const apron = shape([[[tcx - 0.46 * T.a, y0]], [[tcx + 0.46 * T.a, y0]], [[tcx + 0.72 * T.a, y1], [0, 4 * u]], [[tcx - 0.72 * T.a, y1]]]);
  cloth(K, apron, ap, K.ow * 0.8);
  p.poly(rrect(tcx - 0.28 * T.a, K.torsoBot - 0.2 * HH, tcx + 0.28 * T.a, K.torsoBot, 4 * u), null, 1.8 * u);
};

// ---------------- bottoms and one-piece garments ----------------
/** hem is measured up from the sole in head heights; w = half width there in torso half widths */
const SKIRTS = {
  rok: { hem: null, drop: 0.36, w: 1.45 },
  rokpanjang: { hem: 0.3, w: 1.5 },
  sarung: { hem: 0.26, w: 1.0, deco: (K, col) => {
    for (let i = -5; i <= 5; i++) K.p.stroke([[K.tcx + i * 0.36 * K.T.a, K.torsoBot - 0.3 * K.HH], [K.tcx + i * 0.38 * K.T.a, K.sole]], 4 * K.u, mul(col, [0.72, 0.7, 0.76]));
    for (let y = K.torsoBot - 0.1 * K.HH; y < K.sole; y += 0.24 * K.HH) K.p.stroke([[K.tcx - 2 * K.T.a, y], [K.tcx + 2 * K.T.a, y]], 4 * K.u, mix(col, "#ffffff", 0.22));
  } },
  kain: { hem: 0.2, w: 0.82, deco: (K, col) => {
    const dot = mix(col, "#ffe9b0", 0.55);
    for (let j = 0, y = K.torsoBot - 0.2 * K.HH; y < K.sole; j++, y += 0.14 * K.HH) for (let i = -4; i <= 4; i++) K.p.ell(K.tcx + (i + (j % 2) * 0.5) * 0.36 * K.T.a, y, 6 * K.u, 2.6 * K.u, dot, 0, 0, 360, -40);
    K.p.stroke([[K.tcx + 0.25 * K.T.a, K.torsoBot - 0.2 * K.HH], [K.tcx - 0.15 * K.T.a, K.sole - 0.24 * K.HH]], 2.6 * K.u);
  } },
};
const skirt = (K, kind, col) => {
  const S = SKIRTS[kind], { tcx, T, u, HH, p, torsoBot, sole, sit } = K, y0 = torsoBot - 0.3 * HH;
  // sitting: the cloth lies over the lap
  const y1 = sit ? torsoBot + 0.12 * HH : S.hem === null ? torsoBot + S.drop * HH : sole - S.hem * HH;
  const w = (sit ? Math.max(1.5, S.w) : S.w) * T.a, sway = K.swing * 5 * u;
  const pts = shape([[[tcx - 0.8 * T.a, y0]], [[tcx + 0.8 * T.a, y0], [6 * u, 0]], [[tcx + w + sway, y1], [0, 7 * u]], [[tcx - w + sway, y1], [-6 * u, 0]]]);
  p.gradFill(pts, col, mul(col, SH_CLOTH), K.light);
  if (S.deco) p.clip(pts, () => S.deco(K, col));
  p.inkRing(pts, K.ow, K.thick);
};
/** one piece from shoulders to hem */
const DRESSES = {
  terusan: { hem: 0.55, w: 1.55 },
  daster: { hem: 0.4, w: 1.4, pattern: "bunga" },
  gamis: { hem: 0.12, w: 1.45 },
  gaun: { hem: 0.1, w: 2.3, trim: true },
  jubah: { hem: 0.12, w: 1.35, placket: true },
};
const dress = (K, style, col, ac) => {
  const D = DRESSES[style], { tcx, chin, T, u, HH, p, torsoBot, sole, sit } = K;
  const y0 = chin + 0.04 * HH, ym = torsoBot - 0.36 * HH, y1 = sit ? torsoBot + 0.14 * HH : sole - D.hem * HH;
  const w = (sit ? Math.max(1.55, D.w) : D.w) * T.a, sway = K.swing * 6 * u;
  const pts = shape([[[tcx - 0.62 * T.a, y0], [0, -9 * u]], [[tcx + 0.62 * T.a, y0], [8 * u, -6 * u]], [[tcx + 0.95 * T.a, ym], [-2 * u, 0]],
    [[tcx + w + sway, y1], [0, 8 * u]], [[tcx - w + sway, y1], [2 * u, 0]], [[tcx - 0.95 * T.a, ym], [-8 * u, -6 * u]]]);
  p.gradFill(pts, col, mul(col, SH_CLOTH), K.light);
  p.clip(pts, () => {
    const G = { ...K, top: chin - 0.1 * HH, bottom: y1 + 12 * u, T: { ...T, a: T.a } };
    if (D.pattern || K.look.shirt) TOPS[K.look.shirt ?? D.pattern](G, col, ac);
    else vneck(K, ac, 4 * u);
    if (D.trim) { p.band(curve([tcx - w, y1 - 18 * u], [tcx, y1 - 8 * u], [tcx + w, y1 - 18 * u]), ac, 10 * u, 1.4 * u); across(K, ym, ac, 0.07 * HH); }
    if (D.placket) { p.band([[tcx, chin], [tcx, y1]], ac, 8 * u, 1.4 * u); buttons(K, 0, 3); }
    if (K.look.sash) across(K, ym, K.look.sash, 0.11 * HH);
  });
  p.inkRing(pts, K.ow, K.thick);
};

const SHOES = ["sandal", "sepatu", "bot", "nyeker"];
/** one foot at the end of a leg; s = -1 left, 1 right */
const foot = (K, x, y, s, lift = 0) => {
  const { u, p } = K, kind = K.look.shoes ?? "sandal", col = kind === "nyeker" ? K.skin : K.look.boots ?? BOOTS;
  const a = [x - s * 3 * u, y], b = [x + s * 13 * u, y + 0.5 * u - lift];
  footStroke(p, a, b, (kind === "sandal" ? 7.5 : kind === "nyeker" ? 6.5 : 8.5) * u, col);
  if (kind === "bot") { p.stroke([[x, y], [x, y - 17 * u]], 9 * u + 3, INK); p.stroke([[x, y], [x, y - 17 * u]], 9 * u, col); }
  else if (kind === "sepatu") p.stroke([[x - s * 1 * u, y + 2.6 * u], [x + s * 14 * u, y + 2.6 * u]], 1.8 * u, "#f4f1ea");
  else if (kind === "sandal") p.stroke([[x + s * u, y - 3.4 * u], [x + s * 6 * u, y + 0.5 * u]], 1.8 * u);
};

// ---------------- accessories ----------------
/** where each is drawn: back (behind the body), body (on the clothes), face, head (over hair) */
const ACCESSORIES = {
  jubah: { back: (K) => {
    const { tcx, chin, HH, W, sole, u } = K, col = K.look.cape ?? "#b3202c", w = K.swing * 9 * u;
    cloth(K, shape([[[tcx - 0.46 * W, chin + 0.05 * HH]], [[tcx + 0.46 * W, chin + 0.05 * HH], [10 * u, 0]], [[tcx + 0.66 * W + w, sole - 0.4 * HH], [0, 12 * u]], [[tcx - 0.66 * W + w, sole - 0.4 * HH], [-10 * u, 0]]]), col, K.ow * 0.8);
  } },
  selendang: { body: (K) => {
    const { tcx, chin, HH, T, u, p, torsoBot } = K, col = K.look.accent ?? "#d9a441", x = tcx - 0.86 * T.a, y = torsoBot - 0.16 * HH;
    p.band([[tcx + 0.62 * T.a, chin + 0.04 * HH], [x, y]], col, 0.13 * HH, 1.8 * u, "round");
    for (const d of [-7, 7]) p.band([[x, y], [x + (d - 4 + K.swing * 8) * u, y + 0.34 * HH]], col, 8 * u, 1.6 * u, "round");
  } },
  tas: { body: (K) => {
    const { tcx, chin, HH, T, u, p, torsoBot, side } = K, col = "#8a5a34", x = tcx - side * 1.12 * T.a, y = torsoBot - 0.02 * HH;
    p.band([[tcx + side * 0.6 * T.a, chin + 0.03 * HH], [x, y - 14 * u]], mul(col, [0.75, 0.7, 0.7]), 4 * u, 1.4 * u);
    solid(K, rrect(x - 17 * u, y - 16 * u, x + 17 * u, y + 16 * u, 7 * u), col, 17 * u, K.ow * 0.7);
    p.stroke([[x - 17 * u, y - 5 * u], [x + 17 * u, y - 5 * u]], 2 * u); p.dot(x, y - 3 * u, 3 * u, "#e8c45a");
  } },
  kalung: { body: (K) => {
    const { tcx, chin, HH, T, u, p } = K;
    p.stroke(curve([tcx - 0.42 * T.a, chin], [tcx, chin + 0.26 * HH], [tcx + 0.42 * T.a, chin]), 3 * u, "#e8c45a");
    p.ell(tcx, chin + 0.27 * HH, 5 * u, 6 * u, K.look.accent ?? "#d62839", 1.8 * u);
  } },
  syal: { head: (K) => {
    const { cx, chin, HH, T, u, p, side } = K, col = K.look.accent ?? "#c2453a";
    p.band([[cx + side * 0.3 * T.a, chin], [cx + side * 0.52 * T.a + K.swing * 8 * u, chin + 0.44 * HH]], col, 11 * u, 2 * u, "round");
    p.band(curve([cx - 0.6 * T.a, chin - 4 * u], [cx, chin + 9 * u], [cx + 0.6 * T.a, chin - 4 * u]), col, 13 * u, 2 * u, "round");
  } },
  dasi: { body: (K) => { const { tcx, chin, HH, u, p } = K; p.poly([[tcx - 5 * u, chin], [tcx + 5 * u, chin], [tcx + 8 * u, chin + 0.42 * HH], [tcx, chin + 0.54 * HH], [tcx - 8 * u, chin + 0.42 * HH]], K.look.accent ?? "#b3202c", 2 * u); } },
  kacamata: { face: (K) => {
    const { fx, fy, u, p } = K;
    for (const s of [-1, 1]) { p.ell(fx + s * 13.5 * u, fy + 0.5 * u, 11 * u, 10 * u, "rgba(190,230,255,0.22)", 2.4 * u); p.stroke([[fx + s * 24.5 * u, fy - u], [K.cx + s * K.H.a * 0.98, fy - 4 * u]], 2 * u); }
    p.stroke([[fx - 3 * u, fy - 2 * u], [fx + 3 * u, fy - 2 * u]], 2.2 * u);
  } },
  anting: { head: (K) => { for (const s of [-1, 1]) K.p.ell(K.cx + s * 0.93 * K.H.a, K.hc + 0.46 * K.H.b, 4.6 * K.u, 5.4 * K.u, "#e8c45a", 2 * K.u); } },
  bunga: { head: (K) => { const x = K.cx + K.side * 0.66 * K.H.a, y = K.crown + 0.2 * K.HH; flower(K, x, y, 9.5 * K.u, INK, INK); flower(K, x, y, 8 * K.u, K.look.accent ?? "#f36a8c"); } },
  pita: { head: (K) => {
    const { cx, crown: y, u, p, side } = K, col = K.look.accent ?? "#e2457a", x = cx + side * 20 * u;
    for (const s of [-1, 1]) p.poly([[x, y + 2 * u], [x + s * 19 * u, y - 9 * u], [x + s * 19 * u, y + 12 * u]], col, K.ow * 0.6);
    p.ell(x, y + 2 * u, 5 * u, 5.5 * u, col, 2.2 * u);
  } },
};

// ---------------- hand props ----------------
const PROPS = {
  gelas: (K, hx, hy) => {
    const { u, p } = K;
    p.poly([[hx - 10 * u, hy - 22 * u], [hx + 10 * u, hy - 22 * u], [hx + 7 * u, hy + 6 * u], [hx - 7 * u, hy + 6 * u]], "#dff2fb", 2.4 * u);
    p.poly([[hx - 8.6 * u, hy - 12 * u], [hx + 8.6 * u, hy - 12 * u], [hx + 7 * u, hy + 6 * u], [hx - 7 * u, hy + 6 * u]], "#b5763a", 1.4 * u);
  },
  obor: (K, hx, hy) => {
    const { u, p, t } = K, k = 1 + 0.12 * Math.sin(t * 23), y = hy - 44 * u;
    p.band([[hx, hy + 22 * u], [hx, hy - 42 * u]], "#8a5a34", 6 * u, 1.6 * u, "round");
    p.poly([...curve([hx - 14 * u, y - 8 * u], [hx - 13 * u, y + 6 * u], [hx, y + 6 * u]), ...curve([hx, y + 6 * u], [hx + 13 * u, y + 6 * u], [hx + 14 * u, y - 10 * u]).slice(1), [hx + 6 * u, y - 16 * u], [hx + 3 * u, y - 44 * u * k], [hx - 6 * u, y - 18 * u]], "#f5852a", 2.6 * u);
    p.ell(hx, y - 6 * u, 6.5 * u, 10 * u * k, "#ffd84a", 0);
  },
  sendok: (K, hx, hy, s) => {
    const { u, p } = K;
    p.band([[hx, hy + 6 * u], [hx + s * 6 * u, hy - 34 * u]], "#c9cfd6", 4 * u, 1.6 * u, "round");
    p.ell(hx + s * 7.5 * u, hy - 43 * u, 8 * u, 11 * u, "#c9cfd6", 2.2 * u, 0, 360, s * 10);
  },
  kertas: (K, hx, hy) => {
    const { u, p } = K;
    p.poly(rrect(hx - 19 * u, hy - 40 * u, hx + 19 * u, hy + 6 * u, 3 * u), "#fbf6e6", 2.4 * u);
    for (let i = 0; i < 4; i++) p.stroke([[hx - 12 * u, hy - 30 * u + i * 8 * u], [hx + (i === 3 ? 2 : 12) * u, hy - 30 * u + i * 8 * u]], 1.6 * u, "#8a8094");
  },
  tongkat: (K, hx, hy, s) => {
    const { u, p, sole } = K;
    p.band([[hx + s * 2 * u, sole - 2], [hx - s * u, hy - 56 * u]], "#8a5a34", 4.6 * u, 1.6 * u, "round");
    p.ell(hx - s * u, hy - 60 * u, 6.5 * u, 6.5 * u, "#e8c45a", 2 * u);
  },
  panci: (K, hx, hy) => {
    const { u, p } = K, y = hy + 2 * u, pot = rrect(hx - 24 * u, y - 24 * u, hx + 24 * u, y + 10 * u, 7 * u);
    for (const s of [-1, 1]) p.ell(hx + s * 26 * u, y - 14 * u, 6 * u, 4 * u, "#8d949c", 2 * u);
    p.gradFill(pot, "#b7c0c8", "#7d848f", rad(-150));
    p.inkRing(pot, K.ow * 0.7, K.thick);
    p.ell(hx, y - 24 * u, 25 * u, 6 * u, "#d5dbe0", 2.2 * u);
    p.ell(hx, y - 31 * u, 4 * u, 3.4 * u, "#4a4652", 1.6 * u);
  },
  pedang: (K, hx, hy, s) => {
    const { u, p } = K;
    p.poly([[hx - 4 * u, hy - 4 * u], [hx + s * 2 * u - 4 * u, hy - 66 * u], [hx + s * 4 * u, hy - 80 * u], [hx + s * 2 * u + 4 * u, hy - 66 * u], [hx + 4 * u, hy - 4 * u]], "#d5dbe0", 2.4 * u);
    p.band([[hx - 12 * u, hy - 5 * u], [hx + 12 * u, hy - 5 * u]], "#e8c45a", 4 * u, 1.4 * u, "round");
  },
  buku: (K, hx, hy, s) => {
    const { u, p } = K;
    p.poly(rrect(hx - 20 * u, hy - 36 * u, hx + 20 * u, hy + 5 * u, 4 * u), "#8c3b4a", 2.6 * u);
    p.stroke([[hx - s * 13 * u, hy - 36 * u], [hx - s * 13 * u, hy + 5 * u]], 2 * u);
    p.ell(hx + s * 4 * u, hy - 18 * u, 7 * u, 7 * u, "#e8c45a", 1.6 * u);
  },
  bunga: (K, hx, hy, s) => {
    const { u, p } = K;
    for (const [dx, dy, c] of [[-12, -40, "#f36a8c"], [2, -52, "#ffd84a"], [14, -38, "#f7f3ea"]]) { p.stroke([[hx, hy], [hx + dx * u, hy + dy * u]], 2.6 * u, "#3d6b45"); flower(K, hx + dx * u, hy + dy * u, 7 * u, c); }
  },
  uang: (K, hx, hy) => {
    const { u, p } = K;
    solid(K, shape([[[hx - 9 * u, hy - 34 * u]], [[hx + 9 * u, hy - 34 * u], [3 * u, 0]], [[hx + 22 * u, hy + 2 * u], [0, 12 * u]], [[hx - 22 * u, hy + 2 * u], [-3 * u, 0]]]), "#b98a4a", 22 * u, K.ow * 0.7);
    p.stroke([[hx - 11 * u, hy - 30 * u], [hx + 11 * u, hy - 30 * u]], 2.6 * u);
    p.ell(hx, hy - 9 * u, 8 * u, 8 * u, "#ffd84a", 1.8 * u);
  },
};

/** every choice a cast entry may use: a wrong name stops the render with the list */
const CHOICES = { shirt: TOPS, bottom: { celana: 1, pendek: 1, kulot: 1, ...SKIRTS }, dressStyle: DRESSES, hair: HAIR_STYLES, hat: HATS,
  shoes: Object.fromEntries(SHOES.map((k) => [k, 1])), gender: { pria: 1, wanita: 1 }, beard: { kumis: 1, jenggot: 1 }, build: BUILD };
const checkLook = (look) => {
  for (const [field, table] of Object.entries(CHOICES)) {
    if (look[field] !== undefined && !(look[field] in table)) throw new Error(`unknown ${field} '${look[field]}': ${Object.keys(table).join(" ")}`);
  }
  for (const a of look.acc ?? []) if (!(a in ACCESSORIES)) throw new Error(`unknown acc '${a}': ${Object.keys(ACCESSORIES).join(" ")}`);
};
