// The cast of these videos on the framework in toon.ts / roman.js: same Pen, contours, faces, proportions, ink ring
// and light. Like roman.js it only adds to it: clothes and hair (wardrobe.js), movement (motion.js), arm poses (here).

FACE.marah = { eye: ["lid", "lid"], brow: [6, -4], mouth: "frown" };
FACE.sedih = { eye: ["lid", "lid"], brow: [-6, 3], mouth: "frown" };
FACE.licik = { eye: ["slit", "slit"], brow: [3, -3], mouth: "smirk" };
FACE.pejam = { eye: ["dash", "dash"], brow: [-2, -2], mouth: "smile" };

const STORY_EXPR = { datar: "neutral", senyum: "smile", girang: "grin", kaget: "shock", marah: "marah", cemas: "nervous",
  sedih: "sedih", licik: "licik", pejam: "pejam", tidur: "snore", bicara: "neutral" };

/** the expression to draw, with the mouth moving while talking */
const faceFor = (expr, talk) => {
  const k = STORY_EXPR[expr] ?? (FACE[expr] ? expr : null);
  if (!k) throw new Error(`unknown expr '${expr}': ${Object.keys(STORY_EXPR).join(" ")}`);
  if (talk === undefined || talk === null) return k;
  const loud = k === "marah" ? "teeth" : k === "sedih" || k === "nervous" ? "O" : "laugh";
  const m = talk <= 0 ? FACE[k].mouth : talk <= 0.25 ? "o" : talk <= 0.75 ? "grin" : loud;
  FACE._talk = { ...FACE[k], mouth: m };
  return "_talk";
};

/** pose names of the story -> arm kinds. BOTH moves both arms, ONE the arm on the side the character faces */
const BOTH = { pinggul: "hip", angkat: "up", kaget: "shock", sembah: "pray", silang: "cross", terbuka: "shrug" };
const ONE = { tunjuk: "point", pegang: "hold", sodor: "offer", lambai: "wave", pikir: "think", hormat: "salute", kepal: "fist", jempol: "thumb" };

/** poses and body moves a story defines itself (story.json "pose_baru" / "gerak_baru", see blender/props.py): sent with every job */
let CUSTOM = { pose: {}, body: {} };
const setCustom = (c) => { CUSTOM = { pose: c?.pose ?? {}, body: c?.body ?? {} }; };

const armsOf = (pose, side, item, itemL) => {
  const cp = CUSTOM.pose[pose];
  if (pose !== "santai" && !cp && !(pose in BOTH) && !(pose in ONE)) throw new Error(`unknown pose '${pose}': santai ${Object.keys({ ...BOTH, ...ONE, ...CUSTOM.pose }).join(" ")}`);
  const kinds = { "-1": "hang", 1: "hang" };
  if (cp) Object.assign(kinds, armDef(cp, side));
  if (BOTH[pose]) kinds[-1] = kinds[1] = BOTH[pose];
  if (ONE[pose]) kinds[side] = ONE[pose];
  if (pose === "pikir") kinds[-side] = "cross";
  if (item && kinds[side] === "hang") kinds[side] = item === "tongkat" ? "hang" : "hold";
  if (itemL && kinds[-side] === "hang") kinds[-side] = itemL === "tongkat" ? "hang" : "hold";
  return kinds;
};

/** front / three-quarter view. look = cast entry, st = state at this instant (see blender/render.py actor_state) */
const person = (p, look, st, seed) => {
  checkLook(look);
  const { pose = "santai", blink = 0, t = 0, sit = false, item = null, itemL = null, walk = null, run = false } = st;
  for (const i of [item, itemL]) if (i && !(i in PROPS)) throw new Error(`unknown item '${i}': ${Object.keys(PROPS).join(" ")}`);
  const gaze = clamp(st.look ?? 0, -1, 1), side = gaze < -0.2 ? -1 : gaze > 0.2 ? 1 : (st.side ?? 1);
  const M = motionOf(st, side, seed);
  const female = look.gender === "wanita", stout = !!look.wide || look.build === "stout";
  const Bd = BUILD[look.build ?? (stout ? "stout" : "adult")], skin = look.skin ?? SKINS[look.tone ?? 0];
  const light = DEF_LIGHT, thick = thickAngle(light), two = Math.PI * 2;
  const H = headBlob(seed, Bd.a, side), W = 2 * H.a, HH = 2 * H.b, u = W / 100, ow = 5 * u, sole = 975;
  const phase = walk === null ? 0 : ((walk % 1) + 1) % 1;
  const bob = walk === null ? 0 : (run ? 0.03 : 0.015) * (1 + Bd.torso + Bd.legs) * HH * Math.cos(2 * two * phase);
  const legLen = Bd.legs * HH, drop = sit ? 0 : M.drop * legLen;
  const torsoBot = sit ? sole - 0.2 * HH : sole - legLen + drop + bob;
  const torsoL = Bd.torso * (1 - M.squat);
  const chin = torsoBot - torsoL * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH;
  const color = look.color ?? "#3566a8", pants = look.pants ?? PANTS;
  const bottom = look.dress ? null : look.bottom ?? "celana";
  const swing = clamp((walk === null ? 0 : Math.sin(two * phase - 0.9) * (run ? 1 : 0.6)) + 0.14 * Math.sin(t * 2.1 + seed) - (M.lean * 0.05 + M.dx * 0.02 + M.headDx * 0.05), -1.4, 1.4);
  const cx = 300 + M.dx;
  const tilt = (st.tilt ?? 0) * 0.4 + M.lean + (walk === null ? 0 : Math.sin(two * phase) + (run ? 9 * side : 0));
  const headTilt = (st.tilt ?? 0) * 0.8 + M.headTilt;
  const T = { a: (Bd.tw / 2) * W / 1.06 * (female ? 0.95 : 1), b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: stout ? 0.17 : 0.12,
    asym: 0.04 * gaze, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = cx + 3 * u * gaze, tcy = torsoBot - T.b;
  const K = { p, look, light, thick, H, HH, W, u, ow, seed, skin, T, tcx, chin, torsoBot, hipY, sole, sit, t, side, swing, cx, hc,
    crown: hc - H.b, facing: side, top: chin - 0.2 * HH, bottom: torsoBot };
  const hairStyle = look.hair ?? (look.hat ? null : "belah");
  const HS = hairStyle ? HAIR_STYLES[hairStyle] : {};
  const hatDef = look.hat ? HATS[look.hat] : null;
  const hairCol = look.hairColor ?? HAIR, hatCol = look.hatColor ?? hatDef?.col;
  const acc = (slot, G = K) => { for (const a of look.acc ?? []) ACCESSORIES[a][slot]?.(G); };
  /** head transform: with the body about the hips, then its own tilt about the chin and its own offsets */
  const headRot = () => {
    const [px, py] = rotAbout([cx, chin], rad(tilt), [cx, hipY]), a = tilt + headTilt;
    return [rad(a), cx, chin, px - cx + M.headDx, py - chin + M.headDy];
  };
  const upper = () => (tilt ? [rad(tilt), cx, hipY] : null);

  // ---- upper body ----
  const S = (s) => [tcx + s * 0.85 * T.a, chin + 0.12 * HH - (M.arms?.[s] === "shrug" ? 6 * u : 0)];
  const arm = (s, kind) => {
    const o = S(s), X = (k) => tcx + s * (T.a * 1.1 + k * u), sw = walk === null ? 0 : s * Math.sin(two * phase);
    const A = (pts, extra) => ({ s, pts: [o, ...pts], ...extra });
    if (kind && typeof kind === "object") {          // an arm a story drew itself: elbow and hand points, each from the shoulder, the head or the torso
      const pt = (P) => {
        let x, y;
        if (P.kepala) { x = cx + s * P.kepala[0] * H.a; y = hc + P.kepala[1] * H.b; }
        else if (P.badan) { x = tcx + s * P.badan[0] * T.a; y = chin + P.badan[1] * HH; }
        else { x = X(P.x ?? 0); y = o[1] + (P.y ?? 0) * HH; }
        if (P.osc) { const [ax, ay, hz, ph = 0] = P.osc, w = Math.sin(t * hz * two + ph); x += s * ax * u * w; y += ay * u * w; }
        return [x, y];
      };
      return A(kind.titik.map(pt), { front: kind.lapis === "depan", top: kind.lapis === "atas", finger: !!kind.jari, fist: !!kind.kepal, palm: !!kind.telapak, thumb: !!kind.jempol, splay: !!kind.sebar });
    }
    switch (kind) {
      case "hip": return A([[X(22), o[1] + 0.3 * HH], [tcx + s * 0.95 * T.a, torsoBot - 0.3 * HH]]);
      case "up": return A([[X(16), o[1] - 0.28 * HH], [X(26 + 3 * Math.sin(t * 11)), o[1] - 0.72 * HH]]);
      case "point": return A([[X(28), o[1] - 0.02 * HH], [X(62), o[1] - 0.1 * HH]], { finger: true });
      case "wave": return A([[X(16), o[1] - 0.2 * HH], [X(30 + 10 * Math.sin(t * 9)), o[1] - 0.62 * HH]]);
      case "hold": return A([[X(8), o[1] + 0.45 * HH], [tcx + s * 0.62 * T.a, o[1] + 0.4 * HH]], { front: true });
      case "offer": return A([[X(16), o[1] + 0.34 * HH], [X(46), o[1] + 0.22 * HH]], { front: true });
      case "think": return A([[X(4), o[1] + 0.46 * HH], [cx + s * 0.5 * H.a, chin + 0.01 * HH]], { top: true });
      case "cross": return A([[X(2), o[1] + 0.42 * HH], [tcx - s * 0.4 * T.a, o[1] + (s > 0 ? 0.34 : 0.4) * HH]], { front: true });
      case "shock": return A([[X(24), o[1] - 0.02 * HH], [X(40), o[1] - 0.42 * HH]], { splay: true });
      case "pray": return A([[X(8), o[1] + 0.44 * HH], [tcx + s * 4 * u, o[1] + 0.24 * HH]], { front: true });
      case "shrug": return A([[X(14), o[1] + 0.32 * HH], [X(42), o[1] + 0.14 * HH]], { splay: true });
      case "clap": return A([[X(8), o[1] + 0.42 * HH], [tcx + s * (4 + 26 * M.clap) * u, o[1] + 0.22 * HH]], { front: true });
      case "salute": return A([[X(30), o[1] + 0.06 * HH], [cx + s * 0.98 * H.a, hc - 0.3 * H.b]], { top: true });
      case "facepalm": return A([[X(8), o[1] + 0.24 * HH], [cx + s * 0.34 * H.a, hc - 0.3 * H.b]], { top: true, palm: true });
      case "face": return A([[X(14), o[1] + 0.34 * HH], [cx + s * 0.46 * H.a, hc + 0.66 * H.b]], { top: true });
      case "scratch": return A([[X(28), o[1] - 0.02 * HH], [cx + s * (0.82 * H.a + 5 * u * M.scratch), hc - 0.66 * H.b + 3 * u * M.scratch]], { top: true });
      case "fist": return A([[X(24), o[1] + 0.2 * HH], [X(30), o[1] - 0.34 * HH + 5 * u * Math.sin(t * 16)]], { fist: true });
      case "thumb": return A([[X(20), o[1] + 0.26 * HH], [X(34), o[1] + 0.06 * HH]], { thumb: true, front: true });
      case "run": return A([[X(10) - s * 4 * u, o[1] + 0.34 * HH], [X(16) + side * sw * 30 * u, o[1] + 0.3 * HH - sw * 24 * u]]);
      default:
        if (sit) return A([[X(6), o[1] + 0.4 * HH], [X(12), torsoBot + 0.04 * HH]]);
        return A([[X(4), o[1] + 0.48 * HH], [X(3) - s * 6 * u * Math.max(0, sw) + s * 4 * u * Math.max(0, -sw) - swing * 2 * u, chin + 1.04 * HH - Math.abs(sw) * 9 * u]]);
    }
  };
  const kindsFor = (name) => {
    const k = armsOf(name, side, item, itemL);
    if (M.arms) return { ...k, ...M.arms };
    if (run && walk !== null) return { "-1": k[-1] === "hang" ? "run" : k[-1], 1: k[1] === "hang" ? "run" : k[1] };
    return k;
  };
  // the arms travel from the previous pose to the new one, with a little overshoot
  const now = kindsFor(pose), before = st.from !== undefined && st.from !== pose ? kindsFor(st.from) : null;
  const mixK = before ? backOut(st.mix ?? 1) : 1;
  const arms = [-1, 1].map((s) => {
    const a = arm(s, now[s]);
    if (!before || before[s] === now[s]) return a;
    const b = arm(s, before[s]);
    return { ...((st.mix ?? 1) < 0.5 ? b : a), pts: a.pts.map((q, i) => lerp2(b.pts[i], q, mixK)) };
  });
  // ---- legs + feet (stay on the ground) ----
  p.rot = null;
  const shorts = bottom === "pendek", loose = bottom === "kulot", bare = bottom in SKIRTS || !!look.dress || shorts;
  const legCol = mix(bare ? skin : pants, INK, bare ? 0.3 : 0.55), armCol = mix(color, INK, 0.5), legW = 5.8 * u;
  const legs = [];
  if (sit) {
    for (const s of [-1, 1]) legs.push({ s, h: [cx + s * 15 * u, hipY], k: [cx + s * 36 * u, hipY + 0.2 * HH], f: [300 + s * 44 * u, sole - 8 * u], up: 0 });
  } else {
    for (const [s, ph] of [[-1, 0], [1, 0.5]]) {
      const step = walk === null ? 0 : Math.max(0, Math.sin(two * (phase + ph))) * (run ? 72 : 33);
      const up = step + M.air * 46;
      const hx = cx + s * 15 * u, fx = 300 + s * (22 * u + drop * 0.12), fy = sole - 4 * u - up;
      const k = [(hx + fx) / 2 + s * (1.5 * u + up * 0.16 + drop * 0.42), (hipY + fy) / 2 - up * 0.08 + drop * 0.08];
      legs.push({ s, h: [hx, hipY], k, f: [fx, fy], up });
    }
  }
  if (st.xray) return xrayFigure(K, legs, arms, st, headRot, upper);
  for (const L of legs) {
    const c = curve(L.h, L.k, L.f);
    p.stroke(c, legW, legCol);
    if (shorts) { p.stroke(c.slice(0, 6), 11 * u + 3, INK); p.stroke(c.slice(0, 6), 11 * u, pants); }
    if (loose) { p.stroke(c.slice(0, 10), 11 * u + 3, INK); p.stroke(c.slice(0, 10), 11 * u, pants); }
    foot(K, L.f[0], L.f[1], L.s, L.up > 4 ? -3 * u : 0);
  }

  const held = { [side]: item, [-side]: itemL };
  const drawArm = (a) => {
    p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol);
    const [hx, hy] = a.pts[2], dx = hx - a.pts[1][0], dy = hy - a.pts[1][1], l = Math.hypot(dx, dy) || 1;
    p.dot(hx, hy, (a.palm ? 7.5 : a.fist ? 7.5 : 5.5) * u);
    if (a.finger) p.stroke([[hx, hy], [hx + (dx / l) * 14 * u, hy + (dy / l) * 14 * u]], 2.6 * u);
    if (a.thumb) p.stroke([[hx, hy], [hx + a.s * 3 * u, hy - 14 * u]], 3.4 * u);
    if (a.splay) for (const d of [-0.6, 0, 0.6]) { const g = Math.atan2(dy, dx) + d; p.stroke([[hx, hy], [hx + Math.cos(g) * 12 * u, hy + Math.sin(g) * 12 * u]], 2.6 * u); }
    if (held[a.s]) { PROPS[held[a.s]](K, hx, hy, a.s); p.dot(hx, hy, 5.5 * u); }
  };

  // behind everything on the upper body: cape, hood or veil, long hair
  p.rot = upper();
  acc("back");
  p.rot = headRot();
  if (look.shirt === "hoodie") cloth(K, oval(cx, chin - 0.12 * HH, 0.86 * H.a, 0.42 * HH), color, ow * 0.85);
  hatDef?.behind?.(K, hatCol);
  if (look.hat !== "hijab") HS.back?.(K, hairCol);
  p.rot = upper();
  for (const a of arms) if (!a.front && !a.top) drawArm(a);
  // clothes
  if (look.dress) {
    dress(K, look.dressStyle ?? "terusan", look.dress, look.accent ?? mul(look.dress, [0.7, 0.7, 0.76]));
  } else {
    const tp = blobPts(tcx, tcy, T), ac = look.accent ?? mul(color, [0.66, 0.66, 0.72]);
    if (bottom in SKIRTS) skirt(K, bottom, pants);
    p.gradFill(tp, color, mul(color, SH_CLOTH), light);
    p.clip(tp, () => {
      TOPS[look.shirt ?? "polos"](K, color, ac);
      if (look.sash) across(K, torsoBot - 0.3 * HH, look.sash, 0.13 * HH, 1.8);
    });
    p.inkRing(tp, ow, thick);
    if (look.shirt === "celemek") APRON(K);
  }
  acc("body");
  p.rot = headRot();
  if (look.hat !== "hijab") HS.over?.(K, hairCol);
  p.rot = upper();
  for (const a of arms) if (a.front) drawArm(a);

  // ---- head ----
  p.rot = headRot();
  const hp = blobPts(cx, hc, H);
  K.hp = hp;
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  if (look.hat !== "hijab") {
    // under a tall hat only the hair that shows below it is drawn
    if (hatDef?.covers && HS.front) hairCap(K, hairCol, 0.3, false, 1.02);
    else HS.front?.(K, hairCol);
  }
  hatDef?.draw(K, hatCol);
  // face: slides sideways with the gaze and up or down with the nod
  const turn = clamp(gaze + M.turn, -1.5, 1.5), fy = hc + clamp(M.pitch, -0.7, 1.1) * 9 * u;
  const brim = !!hatDef?.brim, expr = faceFor(st.expr ?? "datar", st.talk);
  const beardCol = look.beardColor ?? "#3a2a20";
  faceFront(p, cx, fy, W, expr, turn, turn * 0.8, lidOf(blink), brim, skin, look.beard === "kumis" ? beardCol : undefined, stout);
  const fx = cx + 7 * u * turn, mx = cx + 8 * u * turn;
  if (female && !["happy", "squeeze", "shock", "spiral"].includes(FACE[expr].eye[0])) {
    for (const s of [-1, 1]) p.stroke([[fx + s * 20 * u, fy - 1.5 * u], [fx + s * 25.5 * u, fy - 6 * u]], 2.4 * u);
  }
  if (look.beard === "jenggot") {
    const bb = 0.42 * H.b, bd = blobPts(mx - 2 * u * turn, fy + 0.66 * H.b + bb * 0.8, { a: 0.5 * H.a, b: bb, nTop: 2.4, nBot: 1.6, egg: -0.35, asym: 0, rot: 0, noise: 0.02, seed: seed + 4 });
    p.shadedFill(bd, beardCol, mul(beardCol, SH_FELT), light, 0.6 * H.a, 0.3);
    p.inkRing(bd, ow * 0.8, thick);
    for (const s of [-1, 1]) taper(p, [mx + s * 1.5 * u, fy + 12.5 * u], [mx + s * 17 * u, fy + 15 * u], 5 * u, 1.8 * u, beardCol);
  }
  if (st.body?.name === "menangis") for (const s of [-1, 1]) for (const k of [0, 0.5]) {
    const q = (st.body.t * 1.6 + k + (s > 0 ? 0.25 : 0)) % 1;
    p.ell(fx + s * (15 + 10 * q) * u, fy + (6 + 30 * q) * u, 3.2 * u, 4.6 * u, "#9fd4ff", 1.8 * u);
  }
  acc("face", { ...K, fx, fy });
  acc("head");
  // hands that come in front of the face
  p.rot = upper();
  for (const a of arms) if (a.top) drawArm(a);
  p.rot = null;
};

/** one character at one instant. A cast entry is either this file's person, or one of the framework's own characters:
 *  {"preset": "rifleman" | "officer" | "kid" | "parent" | "soldier" | "townsfolk", "v": 0} or {"roman": "king" | ...} */
const drawFigure = (p, look, st, seed) => {
  if (!look.preset && !look.roman) return person(p, look, st, seed);
  const gaze = st.look ?? 0, facing = gaze > 0.2 ? 1 : gaze < -0.2 ? -1 : 0, walking = st.walk !== null && st.walk !== undefined;
  const expr = faceFor(st.expr ?? "datar", st.talk), pose = st.pose ?? "santai";
  const M = motionOf(st, facing || 1, seed), headTilt = (st.tilt ?? 0) + M.headTilt;
  if (look.roman) {
    const O = OUTFITS[look.roman];
    if (!O) throw new Error(`unknown roman '${look.roman}': ${Object.keys(OUTFITS).join(" ")}`);
    const ARM = { pinggul: "hip", angkat: "up", tunjuk: "point", lambai: "wave", pikir: "cheek", kaget: "up", sodor: "reach", pegang: "belly", sembah: "cross", silang: "cross", jempol: "thumb" };
    const g = ARM[pose], both = ["pinggul", "angkat", "kaget", "sembah", "silang"].includes(pose);
    return romanFront(p, look.roman, { expr, blink: st.blink, look: gaze, facing, seed, L: both ? g : "hang",
      ...(g ? { R: g } : {}), wv: (st.t ?? 0) * 9, step: walking ? st.walk : 0, headTilt, tilt: M.lean });
  }
  const table = { rifleman: RIFLEMAN, officer: OFFICER, kid: KID, parent: PARENT };
  const o = look.preset === "soldier" ? soldier(look.v ?? 0) : look.preset === "townsfolk" ? townsfolk(look.v ?? 0) : table[look.preset];
  if (!o) throw new Error(`unknown preset '${look.preset}': ${[...Object.keys(table), "soldier", "townsfolk"].join(" ")}`);
  return bodyFront(p, o, { expr, blink: st.blink, look: gaze, facing, seed, headTilt, tilt: M.lean,
    mode: st.sit ? "sit" : walking ? "stroll" : "stand", phase: walking ? st.walk : 0, wave: pose === "lambai" ? Math.sin((st.t ?? 0) * 9) : undefined });
};

/** a hand prop on its own (lying on a table, thrown through the air): drawn with its base at (ITEM.x, ITEM.y) of a ITEM.w x ITEM.h sheet */
const ITEM = { w: 200, h: 380, x: 100, y: 310 };
const drawItem = (p, name, t = 0) => {
  if (!(name in PROPS)) throw new Error(`unknown item '${name}': ${Object.keys(PROPS).join(" ")}`);
  const u = 2.4, K = { p, u, ow: 5 * u, light: DEF_LIGHT, thick: thickAngle(DEF_LIGHT), t, sole: ITEM.y, skin: "#f1c9a5", look: {} };
  PROPS[name](K, ITEM.x, ITEM.y, 1);
};
const itemNames = () => Object.keys(PROPS);
