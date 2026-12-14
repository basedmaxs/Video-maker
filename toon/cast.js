// The cast of these videos, built on the framework in toon.ts / roman.js (same Pen, contours, faces, proportions,
// ink ring and light). Like roman.js it adds outfits, hats, props and arm poses; the construction is not changed.

FACE.marah = { eye: ["lid", "lid"], brow: [6, -4], mouth: "frown" };
FACE.sedih = { eye: ["lid", "lid"], brow: [-6, 3], mouth: "frown" };
FACE.licik = { eye: ["slit", "slit"], brow: [3, -3], mouth: "smirk" };
FACE.pejam = { eye: ["dash", "dash"], brow: [-2, -2], mouth: "smile" };

const STORY_EXPR = { datar: "neutral", senyum: "smile", girang: "grin", kaget: "shock", marah: "marah", cemas: "nervous",
  sedih: "sedih", licik: "licik", pejam: "pejam", tidur: "snore", bicara: "neutral" };
const HATS = ["peci", "blangkon", "koki", "caping", "ikat", "bandana", "mahkota", "bajak", "hijab"];
const PANTS = "#3b3f52", BOOTS = "#4a3426";

/** the expression to draw, with the mouth moving while talking */
const faceFor = (expr, talk) => {
  const k = STORY_EXPR[expr] ?? (FACE[expr] ? expr : "neutral");
  if (talk === undefined || talk === null) return k;
  const loud = k === "marah" ? "teeth" : k === "sedih" || k === "nervous" ? "O" : "laugh";
  const m = talk <= 0 ? FACE[k].mouth : talk <= 0.25 ? "o" : talk <= 0.75 ? "grin" : loud;
  FACE._talk = { ...FACE[k], mouth: m };
  return "_talk";
};

// ---------------- hair and hats ----------------
/** a cap of hair cut from the head contour above crown + frac * HH */
const hairCap = (p, H, cx, hc, light, ow, col, frac, scallop) => {
  const hp = blobPts(cx, hc, H), cut = hc - H.b + frac * 2 * H.b, u = H.a / 50, n = hp.length;
  const keep = ([, y]) => y < cut;
  const start = Math.max(0, hp.findIndex((q, i) => keep(q) && !keep(hp[(i + n - 1) % n])));
  const arc = [...hp.slice(start), ...hp.slice(0, start)].filter(keep).map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03]);
  if (arc.length < 3) return;
  if (scallop) {
    const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
    for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
  }
  p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
  p.poly(arc, null, ow);
};

const hairBack = (p, look, H, cx, hc, light, thick, ow, side) => {
  const col = look.hairColor ?? "#3b2a22", u = H.a / 50, HH = 2 * H.b, sh = mul(col, SH_FELT);
  const puff = (x, y, rx, ry, rot = 0) => {
    const pts = ellPts(x, y, rx, ry, 0, 360, rot).slice(0, -1);
    p.shadedFill(pts, col, sh, light, Math.max(rx, ry), 0.35);
    p.inkRing(pts, ow * 0.85, thick);
  };
  if (look.hair === "panjang") {
    const b = blobPts(cx, hc + 0.16 * HH, { ...H, a: H.a * 1.16, b: H.b * 1.3, egg: 0.1, asym: 0, nTop: 2, nBot: 2.6, seed: H.seed + 2 });
    p.shadedFill(b, col, sh, light, H.a * 1.2);
    p.inkRing(b, ow * 0.85, thick);
  } else if (look.hair === "kuncir") {
    puff(cx + side * 1.08 * H.a, hc + 0.06 * HH, 17 * u, 30 * u, -side * 18);
    p.ell(cx + side * 0.92 * H.a, hc - 0.22 * HH, 7 * u, 7 * u, look.accent ?? "#d2453a", 2.4 * u);
  } else if (look.hair === "sanggul") {
    puff(cx + side * 0.28 * H.a, hc - H.b - 6 * u, 21 * u, 17 * u);
  }
};

const hairFront = (p, look, H, cx, hc, light, ow, side) => {
  const h = look.hair;
  if (!h || h === "botak") return;
  const col = look.hairColor ?? "#3b2a22", u = H.a / 50;
  hairCap(p, H, cx, hc, light, ow, col, h === "cepak" ? 0.27 : 0.36, h === "belah" || h === "panjang");
  if (h === "belah") p.stroke([[cx + side * 10 * u, hc - H.b + 6 * u], [cx + side * 4 * u, hc - H.b + 24 * u]], 1.4 * u);
  if (h === "jambul") {
    const y = hc - H.b;
    p.poly([[cx - 22 * u, y + 8 * u], [cx - 6 * u, y - 16 * u], [cx + 18 * u, y - 22 * u], [cx + 30 * u, y - 10 * u], [cx + 18 * u, y - 10 * u], [cx + 22 * u, y + 10 * u]], col, ow);
  }
};

/** half ellipse with a sagging lower edge: the base shape of most caps */
const dome = (cx, yb, rx, ry, sag) => {
  const pts = ellPts(cx, yb, rx, ry, 180, 360, 0, 36);
  for (let i = 11; i >= 1; i--) { const t = i / 12; pts.push([cx - rx + 2 * rx * t, yb + sag * (1 - (2 * t - 1) ** 2)]); }
  return pts;
};

const hijabBack = (p, look, H, cx, hc, light, thick, ow) => {
  const col = look.hatColor ?? "#8a3b6e", HH = 2 * H.b;
  const drape = blobPts(cx, hc + 0.2 * HH, { a: H.a * 1.22, b: H.b * 1.5, nTop: 2.0, nBot: 2.8, egg: 0.2, asym: 0, rot: 0, noise: 0.008, seed: H.seed + 5 });
  p.gradFill(drape, col, mul(col, SH_CLOTH), light);
  p.inkRing(drape, ow * 0.9, thick);
};

const hatFront = (p, look, H, cx, hc, light, thick, ow, side, t) => {
  const hat = look.hat;
  if (!HATS.includes(hat)) return;
  const u = H.a / 50, HH = 2 * H.b, crown = hc - H.b, a = H.a;
  const col = look.hatColor ?? { peci: "#2b2733", blangkon: "#5a3420", koki: "#f6f3ea", caping: "#d8a84e", bajak: "#2b2733" }[hat] ?? "#c2453a";
  const fill = (pts, c = col, R = a, w = ow) => { p.shadedFill(pts, c, mul(c, SH_FELT), light, R, 0.38); p.inkRing(pts, w, thick); };
  if (hat === "peci") {
    const yb = crown + 0.27 * HH;
    const pts = [[cx - 0.8 * a, yb], [cx - 0.7 * a, yb - 0.44 * HH], [cx - 0.3 * a, yb - 0.5 * HH], [cx + 0.3 * a, yb - 0.5 * HH], [cx + 0.7 * a, yb - 0.44 * HH], [cx + 0.8 * a, yb], ...curve([cx + 0.8 * a, yb], [cx, yb + 4 * u], [cx - 0.8 * a, yb], 12).slice(1, -1)];
    fill(pts);
    p.stroke(curve([cx - 0.62 * a, yb - 0.42 * HH], [cx, yb - 0.45 * HH], [cx + 0.62 * a, yb - 0.42 * HH]), 1.4 * u, mul(col, [1.8, 1.8, 1.8]));
  } else if (hat === "blangkon" || hat === "bandana") {
    const yb = crown + (hat === "blangkon" ? 0.29 : 0.3) * HH, pts = dome(cx, yb, 1.03 * a, yb - crown + 0.1 * HH, 5 * u);
    if (hat === "blangkon") {
      const knot = ellPts(cx - side * 0.98 * a, yb - 0.04 * HH, 15 * u, 11 * u, 0, 360, side * 20).slice(0, -1);
      fill(knot, col, 15 * u, ow * 0.85);
    }
    p.shadedFill(pts, col, mul(col, SH_FELT), light, a, 0.38);
    p.clip(pts, () => {
      const dot = mix(col, "#ffe9b0", 0.55);
      for (let j = 0; j < 4; j++) for (let i = -6; i <= 6; i++) p.ell(cx + i * 11 * u + (j % 2) * 5 * u, yb - 6 * u - j * 12 * u, 2.6 * u, 2.6 * u, dot, 0);
      if (hat === "blangkon") p.band(curve([cx - 1.1 * a, yb - 2 * u], [cx, yb + 3 * u], [cx + 1.1 * a, yb - 2 * u]), mul(col, [0.72, 0.68, 0.7]), 9 * u, 1.4 * u);
    });
    p.inkRing(pts, ow, thick);
    if (hat === "bandana") for (const [dx, dy] of [[17, 14], [9, 24]]) {
      p.poly([[cx - side * 0.96 * a, yb - 6 * u], [cx - side * (a + dx * u), yb + dy * u - 8 * u], [cx - side * (a + (dx - 7) * u), yb + dy * u]], col, ow * 0.7);
    }
  } else if (hat === "ikat") {
    const y = crown + 0.27 * HH;
    for (const [dx, dy] of [[20, 16], [12, 28]]) p.poly([[cx - side * 0.95 * a, y - 4 * u], [cx - side * (a + dx * u), y + dy * u - 8 * u], [cx - side * (a + (dx - 7) * u), y + dy * u]], col, ow * 0.7);
    p.band(curve([cx - 0.93 * a, y - 2 * u], [cx, y + 4 * u], [cx + 0.93 * a, y - 2 * u]), col, 11 * u, 2 * u, "round");
  } else if (hat === "koki") {
    const yb = crown + 0.24 * HH;
    const puffs = [[-0.5, -0.45, 25, 23], [0.5, -0.45, 25, 23], [0, -0.6, 31, 28]];
    for (const [x, y, rx, ry] of puffs) p.ell(cx + x * a, yb + y * HH, rx * u + ow * 0.5, ry * u + ow * 0.5, INK, 0);
    for (const [x, y, rx, ry] of puffs) p.ell(cx + x * a, yb + y * HH, rx * u - ow * 0.4, ry * u - ow * 0.4, col, 0);
    const band = rrect(cx - 0.72 * a, yb - 0.4 * HH, cx + 0.72 * a, yb, 6 * u);
    fill(band);
    for (const x of [-0.34, 0, 0.34]) p.stroke([[cx + x * a, yb - 0.33 * HH], [cx + x * a, yb - 0.1 * HH]], 1.3 * u, mul(col, SH_CLOTH));
  } else if (hat === "caping") {
    const yb = crown + 0.27 * HH, tip = [cx + 2 * u * side, yb - 0.72 * HH];
    const pts = [...curve([cx - 1.6 * a, yb + 4 * u], [cx - 0.75 * a, yb - 0.42 * HH], tip), ...curve(tip, [cx + 0.75 * a, yb - 0.42 * HH], [cx + 1.6 * a, yb + 4 * u]).slice(1),
      ...curve([cx + 1.6 * a, yb + 4 * u], [cx, yb + 2 * u], [cx - 1.6 * a, yb + 4 * u]).slice(1, -1)];
    p.shadedFill(pts, col, mul(col, SH_FELT), light, 1.5 * a, 0.35);
    p.clip(pts, () => { for (let i = -5; i <= 5; i++) p.stroke([tip, [cx + i * 0.34 * a, yb + 8 * u]], 1.2 * u, mul(col, [0.68, 0.6, 0.55])); });
    p.inkRing(pts, ow, thick);
  } else if (hat === "mahkota") {
    crownOn(p, H, cx, hc, light, thick, ow, u);
  } else if (hat === "bajak") {
    const yb = crown + 0.27 * HH;
    const pts = [...curve([cx - 1.45 * a, yb - 0.2 * HH], [cx - 0.7 * a, yb - 0.36 * HH], [cx, yb - 0.66 * HH]), ...curve([cx, yb - 0.66 * HH], [cx + 0.7 * a, yb - 0.36 * HH], [cx + 1.45 * a, yb - 0.2 * HH]).slice(1),
      [cx + 0.9 * a, yb + 2 * u], ...curve([cx + 0.9 * a, yb + 2 * u], [cx, yb - 2 * u], [cx - 0.9 * a, yb + 2 * u]).slice(1)];
    fill(pts, col, 1.3 * a);
    p.stroke(curve([cx - 1.2 * a, yb - 0.17 * HH], [cx, yb - 0.1 * HH], [cx + 1.2 * a, yb - 0.17 * HH]), 3.2 * u, "#e8c45a");
    p.ell(cx, yb - 0.34 * HH, 8 * u, 7 * u, "#f6f1e6", 1.8 * u);
    for (const s of [-1, 1]) p.dot(cx + s * 3 * u, yb - 0.345 * HH, 2 * u);
  } else if (hat === "hijab") {
    const outer = blobPts(cx, hc - 0.02 * HH, { ...H, a: a * 1.09, b: H.b * 1.1, seed: H.seed + 6 });
    const inner = ellPts(cx, hc + 0.12 * H.b, 0.84 * a, 0.86 * H.b, 0, 360, 0, 60).slice(0, -1);
    const g = p.g;
    g.beginPath();
    for (const ring of [outer, inner]) { ring.forEach(([x0, y0], i) => { const [x, y] = p.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); }
    g.fillStyle = col; g.fill("evenodd");
    p.inkRing(outer, ow, thick);
    p.inkRing(inner, ow * 0.55, thick);
  }
};

// ---------------- clothes ----------------
/** pattern of a shirt, drawn inside the torso clip */
const shirt = (p, look, K) => {
  const { tcx, chin, torsoBot, HH, T, u } = K, col = look.color ?? "#3566a8", ac = look.accent ?? mul(col, [0.66, 0.66, 0.72]);
  const top = chin - 0.2 * HH, x0 = tcx - 1.4 * T.a, x1 = tcx + 1.4 * T.a, kind = look.shirt ?? "polos";
  const neck = (c, w) => p.stroke([[tcx - 0.34 * T.a, chin + 0.01 * HH], [tcx, chin + 0.2 * HH], [tcx + 0.34 * T.a, chin + 0.01 * HH]], w, c);
  const buttons = () => { for (let i = 0; i < 4; i++) { const y = chin + 0.22 * HH + i * 0.2 * HH; p.dot(tcx, y, 3 * u, INK); p.dot(tcx, y, 2.2 * u, look.buttons ?? "#e8c45a"); } };
  if (kind === "lurik") {
    for (let i = -6; i <= 6; i++) p.stroke([[tcx + i * 0.24 * T.a, top], [tcx + i * 0.27 * T.a, torsoBot]], 3.4 * u, ac);
    neck(INK, 2 * u);
  } else if (kind === "kotak") {
    for (let i = -5; i <= 5; i++) p.stroke([[tcx + i * 0.32 * T.a, top], [tcx + i * 0.32 * T.a, torsoBot]], 2.8 * u, ac);
    for (let y = chin + 0.04 * HH; y < torsoBot; y += 0.19 * HH) p.stroke([[x0, y], [x1, y]], 2.8 * u, ac);
    neck(INK, 2 * u); buttons();
  } else if (kind === "kawung") {
    for (let j = 0; j < 7; j++) for (let i = -3; i <= 3; i++) {
      const x = tcx + i * 0.46 * T.a + (j % 2) * 0.23 * T.a, y = chin + j * 0.19 * HH;
      for (const r of [45, -45]) p.ell(x, y, 9 * u, 3.4 * u, ac, 0, 0, 360, r);
    }
    neck(INK, 2 * u);
  } else if (kind === "seragam") {
    p.stroke([[tcx, chin + 0.04 * HH], [tcx, torsoBot]], 1.8 * u);
    for (const s of [-1, 1]) p.poly(rrect(tcx + s * 0.5 * T.a - 11 * u, chin + 0.3 * HH, tcx + s * 0.5 * T.a + 11 * u, chin + 0.45 * HH, 3 * u), mul(col, [0.86, 0.86, 0.9]), 1.8 * u);
    neck(ac, 4 * u); buttons();
    p.band([[x0, torsoBot - 0.2 * HH], [x1, torsoBot - 0.2 * HH]], look.belt ?? "#4a3426", 0.1 * HH, 1.6 * u);
    p.poly(rrect(tcx - 7 * u, torsoBot - 0.26 * HH, tcx + 7 * u, torsoBot - 0.14 * HH, 2 * u), "#e8c45a", 1.8 * u);
  } else if (kind === "kebaya") {
    for (const s of [-1, 1]) p.band([[tcx + s * 0.5 * T.a, chin - 0.06 * HH], [tcx + s * 0.07 * T.a, chin + 0.5 * HH], [tcx + s * 0.07 * T.a, torsoBot + 0.05 * HH]], ac, 7 * u, 1.6 * u);
    p.band([[x0, torsoBot - 0.08 * HH], [x1, torsoBot - 0.08 * HH]], ac, 0.08 * HH, 1.4 * u);
    for (let i = 0; i < 3; i++) p.ell(tcx, chin + (0.56 + 0.14 * i) * HH, 3.4 * u, 3.4 * u, "#e8c45a", 1.4 * u);
  } else if (kind === "sabuk") {
    neck(ac, 6 * u);
    p.band([[x0, torsoBot - 0.24 * HH], [x1, torsoBot - 0.24 * HH]], ac, 0.14 * HH, 1.8 * u);
  } else if (kind === "rompi") {
    const vest = look.accent ?? "#3d6b45";
    for (const s of [-1, 1]) p.poly([[tcx + s * 0.34 * T.a, top], [tcx + s * 1.5 * T.a, top], [tcx + s * 1.5 * T.a, torsoBot + 6 * u], [tcx + s * 0.16 * T.a, torsoBot + 6 * u], [tcx + s * 0.2 * T.a, chin + 0.45 * HH]], vest, 2.4 * u);
  } else {
    neck(INK, 2 * u);
  }
  if (look.sash) p.band([[x0, torsoBot - 0.3 * HH], [x1, torsoBot - 0.3 * HH]], look.sash, 0.13 * HH, 1.8 * u);
};

// ---------------- props ----------------
const prop = (p, name, hx, hy, u, t, side, ow, thick) => {
  if (name === "gelas") {
    const g = [[hx - 10 * u, hy - 22 * u], [hx + 10 * u, hy - 22 * u], [hx + 7 * u, hy + 6 * u], [hx - 7 * u, hy + 6 * u]];
    p.poly(g, "#dff2fb", 2.4 * u);
    p.poly([[hx - 8.6 * u, hy - 12 * u], [hx + 8.6 * u, hy - 12 * u], [hx + 7 * u, hy + 6 * u], [hx - 7 * u, hy + 6 * u]], "#b5763a", 1.4 * u);
  } else if (name === "obor") {
    p.band([[hx, hy + 22 * u], [hx, hy - 42 * u]], "#8a5a34", 6 * u, 1.6 * u, "round");
    const k = 1 + 0.12 * Math.sin(t * 23), y = hy - 44 * u;
    p.poly([...curve([hx - 14 * u, y - 8 * u], [hx - 13 * u, y + 6 * u], [hx, y + 6 * u]), ...curve([hx, y + 6 * u], [hx + 13 * u, y + 6 * u], [hx + 14 * u, y - 10 * u]).slice(1), [hx + 6 * u, y - 16 * u], [hx + 3 * u, y - 44 * u * k], [hx - 6 * u, y - 18 * u]], "#f5852a", 2.6 * u);
    p.ell(hx, y - 6 * u, 6.5 * u, 10 * u * k, "#ffd84a", 0);
  } else if (name === "sendok") {
    p.band([[hx, hy + 6 * u], [hx + side * 6 * u, hy - 34 * u]], "#c9cfd6", 4 * u, 1.6 * u, "round");
    p.ell(hx + side * 7.5 * u, hy - 43 * u, 8 * u, 11 * u, "#c9cfd6", 2.2 * u, 0, 360, side * 10);
  } else if (name === "kertas") {
    const s = rrect(hx - 19 * u, hy - 40 * u, hx + 19 * u, hy + 6 * u, 3 * u);
    p.poly(s, "#fbf6e6", 2.4 * u);
    for (let i = 0; i < 4; i++) p.stroke([[hx - 12 * u, hy - 30 * u + i * 8 * u], [hx + (i === 3 ? 2 : 12) * u, hy - 30 * u + i * 8 * u]], 1.6 * u, "#8a8094");
  } else if (name === "tongkat") {
    p.band([[hx + side * 2 * u, 973], [hx - side * u, hy - 56 * u]], "#8a5a34", 4.6 * u, 1.6 * u, "round");
    p.ell(hx - side * u, hy - 60 * u, 6.5 * u, 6.5 * u, "#e8c45a", 2 * u);
  } else if (name === "panci") {
    const y = hy + 2 * u, pot = rrect(hx - 24 * u, y - 24 * u, hx + 24 * u, y + 10 * u, 7 * u);
    for (const s of [-1, 1]) p.ell(hx + s * 26 * u, y - 14 * u, 6 * u, 4 * u, "#8d949c", 2 * u);
    p.gradFill(pot, "#b7c0c8", "#7d848f", rad(-150));
    p.inkRing(pot, ow * 0.7, thick);
    p.ell(hx, y - 24 * u, 25 * u, 6 * u, "#d5dbe0", 2.2 * u);
    p.ell(hx, y - 31 * u, 4 * u, 3.4 * u, "#4a4652", 1.6 * u);
  }
  p.dot(hx, hy, 5.5 * u);
};

// ---------------- the figure ----------------
/** front / three-quarter view. look = cast entry, st = state at this instant (see blender/render.py actor_state) */
const person = (p, look, st, seed) => {
  const { pose = "santai", blink = 0, t = 0, sit = false, item = null, itemL = null, walk = null } = st;
  const gaze = st.look ?? 0, facing = gaze > 0.2 ? 1 : gaze < -0.2 ? -1 : 0, side = facing || 1;
  const stout = !!look.wide || look.build === "stout";
  const Bd = BUILD[look.build ?? (stout ? "stout" : "adult")], skin = look.skin ?? SKINS[look.tone ?? 0];
  const light = DEF_LIGHT, thick = thickAngle(light), two = Math.PI * 2;
  const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100, ow = 5 * u, sole = 975;
  const phase = walk === null ? 0 : ((walk % 1) + 1) % 1;
  const bob = walk === null ? 0 : 0.015 * (1 + Bd.torso + Bd.legs) * HH * Math.cos(2 * two * phase);
  const torsoBot = sit ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
  const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH, cx = 300;
  const color = look.color ?? "#3566a8", pants = look.pants ?? PANTS, boots = look.boots ?? BOOTS;
  const legCol = mix(pants, INK, 0.55), armCol = mix(color, INK, 0.5), legW = 5.8 * u, footW = 7.5 * u;
  const dress = !!look.dress && !sit;
  // ---- legs + feet ----
  p.rot = null;
  if (sit) {
    for (const s of [-1, 1]) {
      const h = [cx + s * 15 * u, hipY], k = [cx + s * 36 * u, hipY + 0.2 * HH], f = [cx + s * 44 * u, sole - 8 * u];
      p.stroke(curve(h, k, f), legW, legCol);
      footStroke(p, [f[0] - s * 2 * u, f[1]], [f[0] + s * 12 * u, f[1] - 5 * u], footW, boots);
    }
  } else {
    for (const [s, ph] of [[-1, 0], [1, 0.5]]) {
      const up = walk === null ? 0 : Math.max(0, Math.sin(two * (phase + ph))) * 33;
      const hx = cx + s * 15 * u, fx = cx + s * 22 * u, fy = sole - 4 * u - up;
      p.stroke(curve([hx, hipY], [(hx + fx) / 2 + s * (1.5 * u + up * 0.16), (hipY + fy) / 2 - up * 0.08], [fx, fy]), legW, legCol);
      footStroke(p, [fx - s * 3 * u, fy], [fx + s * 13 * u, fy + 0.5 * u], footW, boots);
    }
  }
  // ---- upper body ----
  const tilt = (st.tilt ?? 0) * 0.4 + (walk === null ? 0 : Math.sin(two * phase)), headTilt = (st.tilt ?? 0) * 0.8;
  p.rot = tilt ? [rad(tilt), cx, hipY] : null;
  const T = { a: (Bd.tw / 2) * W / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: stout ? 0.17 : 0.12, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = cx + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const S = (s) => [tcx + s * 0.85 * T.a, chin + 0.12 * HH];
  const arm = (s, kind) => {
    const o = S(s), X = (k) => tcx + s * (T.a * 1.1 + k * u), sw = walk === null ? 0 : s * Math.sin(two * phase);
    switch (kind) {
      case "hip": return { s, pts: [o, [X(22), o[1] + 0.3 * HH], [tcx + s * 0.95 * T.a, torsoBot - 0.3 * HH]] };
      case "up": return { s, pts: [o, [X(16), o[1] - 0.28 * HH], [X(26 + 3 * Math.sin(t * 11)), o[1] - 0.72 * HH]] };
      case "point": return { s, pts: [o, [X(28), o[1] - 0.02 * HH], [X(62), o[1] - 0.1 * HH]], finger: true };
      case "wave": return { s, pts: [o, [X(16), o[1] - 0.2 * HH], [X(30 + 10 * Math.sin(t * 9)), o[1] - 0.62 * HH]] };
      case "hold": return { s, pts: [o, [X(8), o[1] + 0.45 * HH], [tcx + s * 0.62 * T.a, o[1] + 0.4 * HH]], front: true };
      case "offer": return { s, pts: [o, [X(16), o[1] + 0.34 * HH], [X(46), o[1] + 0.22 * HH]], front: true };
      case "think": return { s, pts: [o, [X(4), o[1] + 0.46 * HH], [cx + s * 0.5 * H.a, chin + 0.01 * HH]], top: true };
      case "cross": return { s, pts: [o, [X(2), o[1] + 0.42 * HH], [tcx - s * 0.35 * T.a, o[1] + 0.38 * HH]], front: true };
      case "shock": return { s, pts: [o, [X(24), o[1] - 0.02 * HH], [X(40), o[1] - 0.42 * HH]], splay: true };
      case "pray": return { s, pts: [o, [X(8), o[1] + 0.44 * HH], [tcx + s * 4 * u, o[1] + 0.24 * HH]], front: true };
      default:
        if (sit) return { s, pts: [o, [X(6), o[1] + 0.4 * HH], [X(12), torsoBot + 0.04 * HH]] };
        return { s, pts: [o, [X(4), o[1] + 0.48 * HH], [X(3) - s * 6 * u * Math.max(0, sw) + s * 4 * u * Math.max(0, -sw), chin + 1.04 * HH - Math.abs(sw) * 9 * u]] };
    }
  };
  // which arm does what: the gesture and the item go to the side the character faces
  const BOTH = { pinggul: "hip", angkat: "up", kaget: "shock", sembah: "pray" };
  const ONE = { tunjuk: "point", pegang: "hold", sodor: "offer", lambai: "wave", pikir: "think" };
  const kinds = { "-1": "hang", 1: "hang" };
  if (BOTH[pose]) kinds[-1] = kinds[1] = BOTH[pose];
  if (ONE[pose]) kinds[side] = ONE[pose];
  if (pose === "pikir") kinds[-side] = "cross";
  if (item && kinds[side] === "hang") kinds[side] = item === "tongkat" ? "hang" : "hold";
  if (itemL && kinds[-side] === "hang") kinds[-side] = itemL === "tongkat" ? "hang" : "hold";
  const arms = [arm(-1, kinds[-1]), arm(1, kinds[1])];
  const held = { [side]: item, [-side]: itemL };
  const drawArm = (a) => {
    p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol);
    const [hx, hy] = a.pts[2], dx = hx - a.pts[1][0], dy = hy - a.pts[1][1], l = Math.hypot(dx, dy) || 1;
    p.dot(hx, hy, 5.5 * u);
    if (a.finger) p.stroke([[hx, hy], [hx + (dx / l) * 14 * u, hy + (dy / l) * 14 * u]], 2.6 * u);
    if (a.splay) for (const d of [-0.6, 0, 0.6]) { const g = Math.atan2(dy, dx) + d; p.stroke([[hx, hy], [hx + Math.cos(g) * 12 * u, hy + Math.sin(g) * 12 * u]], 2.6 * u); }
    if (held[a.s]) prop(p, held[a.s], hx, hy, u, t, a.s, ow, thick);
  };
  if (look.hair && look.hair !== "botak") hairBackBehindBody();
  function hairBackBehindBody() {
    const keep = p.rot;
    p.rot = headRot();
    if (look.hair === "panjang") hairBack(p, look, H, cx, hc, light, thick, ow, -side);
    p.rot = keep;
  }
  function headRot() {
    const [cpx, cpy] = rotAbout([cx, chin], rad(tilt), [cx, hipY]), a = tilt + headTilt;
    return a ? [rad(a), cx, chin, cpx - cx, cpy - chin] : null;
  }
  if (look.hat === "hijab") { const keep = p.rot; p.rot = headRot(); hijabBack(p, look, H, cx, hc, light, thick, ow); p.rot = keep; }
  for (const a of arms) if (!a.front && !a.top) drawArm(a);
  if (dress) {
    const D = { a: 0.49 * W, b: 0.5 * (sole - 0.35 * HH - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(cx, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, look.dress, mul(look.dress, SH_CLOTH), light);
    p.inkRing(dp, ow, thick);
  }
  p.gradFill(tp, color, mul(color, SH_CLOTH), light);
  p.clip(tp, () => shirt(p, look, { tcx, chin, torsoBot, HH, T, u }));
  p.inkRing(tp, ow, thick);
  if (look.shirt === "celemek") {
    const ap = look.accent ?? "#d9a441", y0 = chin + 0.32 * HH, y1 = torsoBot + 0.24 * HH;
    for (const s of [-1, 1]) p.stroke([[tcx + s * 0.5 * T.a, chin + 0.02 * HH], [tcx + s * 0.42 * T.a, y0]], 3.2 * u, mul(ap, [0.7, 0.66, 0.66]));
    const apron = [[tcx - 0.46 * T.a, y0], [tcx + 0.46 * T.a, y0], [tcx + 0.72 * T.a, y1], [tcx - 0.72 * T.a, y1]];
    p.gradFill(apron, ap, mul(ap, SH_CLOTH), light);
    p.poly(apron, null, ow * 0.8);
    p.poly(rrect(tcx - 0.28 * T.a, torsoBot - 0.2 * HH, tcx + 0.28 * T.a, torsoBot, 4 * u), null, 1.8 * u);
  }
  for (const a of arms) if (a.front) drawArm(a);
  // ---- head ----
  p.rot = headRot();
  if (look.hair !== "panjang") hairBack(p, look, H, cx, hc, light, thick, ow, -side);
  const hp = blobPts(cx, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  if (look.hat !== "hijab") hairFront(p, look, H, cx, hc, light, ow, side);
  hatFront(p, look, H, cx, hc, light, thick, ow, side, t);
  const hatColor = look.hatColor ?? "#5a3b2a";
  if (["cap", "tophat", "bonnet", "shako"].includes(look.hat)) hatOn(p, { hat: look.hat, cap: hatColor, jacket: color }, hp, H, cx, hc, light, seed, facing, false);
  const brim = !!look.hat && !["hijab", "ikat", "bonnet", "cap"].includes(look.hat);
  const expr = faceFor(st.expr ?? "datar", st.talk);
  const hairCol = look.beardColor ?? "#3a2a20";
  faceFront(p, cx, hc, W, expr, facing, gaze, lidOf(blink), brim, skin, look.beard === "kumis" ? hairCol : undefined, stout);
  if (look.beard === "jenggot") {
    const bb = 0.5 * H.b, bd = blobPts(cx + 6 * u * facing, hc + 0.62 * H.b + bb * 0.9, { a: 0.55 * H.a, b: bb, nTop: 2.4, nBot: 1.6, egg: -0.35, asym: 0, rot: 0, noise: 0.02, seed: seed + 4 });
    p.shadedFill(bd, hairCol, mul(hairCol, SH_FELT), light, 0.6 * H.a, 0.3);
    p.inkRing(bd, ow * 0.8, thick);
    for (const s of [-1, 1]) taper(p, [cx + 8 * u * facing + s * 1.5 * u, hc + 12.5 * u], [cx + 8 * u * facing + s * 17 * u, hc + 15 * u], 5 * u, 1.8 * u, hairCol);
  }
  for (const a of arms) if (a.top) { p.rot = tilt ? [rad(tilt), cx, hipY] : null; drawArm(a); }
  p.rot = null;
};

/** one character at one instant. A cast entry is either this file's person, or one of the framework's own characters:
 *  {"preset": "rifleman" | "officer" | "kid" | "parent" | "soldier" | "townsfolk", "v": 0} or {"roman": "king" | ...} */
const drawFigure = (p, look, st, seed) => {
  if (!look.preset && !look.roman) return person(p, look, st, seed);
  const gaze = st.look ?? 0, facing = gaze > 0.2 ? 1 : gaze < -0.2 ? -1 : 0, walking = st.walk !== null && st.walk !== undefined;
  const expr = faceFor(st.expr ?? "datar", st.talk), pose = st.pose ?? "santai";
  if (look.roman) {
    const O = OUTFITS[look.roman];
    if (!O) throw new Error(`unknown roman '${look.roman}': ${Object.keys(OUTFITS).join(", ")}`);
    const ARM = { pinggul: "hip", angkat: "up", tunjuk: "point", lambai: "wave", pikir: "cheek", kaget: "up", sodor: "reach", pegang: "belly", sembah: "cross" };
    const g = ARM[pose], both = ["pinggul", "angkat", "kaget", "sembah"].includes(pose);
    return romanFront(p, look.roman, { expr, blink: st.blink, look: gaze, facing, seed, L: both ? g : "hang",
      ...(g ? { R: g } : {}), wv: (st.t ?? 0) * 9, step: walking ? st.walk : 0, headTilt: st.tilt ?? 0 });
  }
  const table = { rifleman: RIFLEMAN, officer: OFFICER, kid: KID, parent: PARENT };
  const o = look.preset === "soldier" ? soldier(look.v ?? 0) : look.preset === "townsfolk" ? townsfolk(look.v ?? 0) : table[look.preset];
  if (!o) throw new Error(`unknown preset '${look.preset}': ${[...Object.keys(table), "soldier", "townsfolk"].join(", ")}`);
  return bodyFront(p, o, { expr, blink: st.blink, look: gaze, facing, seed, headTilt: st.tilt ?? 0,
    mode: st.sit ? "sit" : walking ? "stroll" : "stand", phase: walking ? st.walk : 0, wave: pose === "lambai" ? Math.sin((st.t ?? 0) * 9) : undefined });
};
