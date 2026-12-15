// X-ray mode: the same figure (same head contour, torso bean, arm and leg curves) seen through: a blue glass body with
// a glowing rim, bones, brain and organs, and a nerve signal running from a hand to the brain.

const ORGANS = ["otak", "jantung", "paru", "lambung", "tulang", "saraf"];
const BONE = "#eaf7ff", GLASS = "rgba(60,150,245,0.50)", RIM = "#bdeaff";

const xrayFigure = (K, legs, arms, st, headRot, upper) => {
  const { p, H, hc, cx, tcx, T, chin, torsoBot, hipY, u, HH, t } = K, g = p.g;
  const focus = typeof st.xray === "string" ? st.xray : "otak";
  if (!ORGANS.includes(focus)) throw new Error(`unknown xray '${focus}': ${ORGANS.join(" ")}`);
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  const glow = (color, blur, fn) => { g.save(); g.shadowColor = color; g.shadowBlur = blur * (g.getTransform().a || 1); fn(); g.restore(); };
  const rim = (pts) => glow("#4fb8ff", 22, () => p.poly(pts, null, 3.2 * u));
  const outline = (pts) => { p.path(pts, true); g.fillStyle = GLASS; g.fill(); g.save(); p.path(pts, true); g.strokeStyle = RIM; g.lineWidth = 3 * u; g.shadowColor = "#4fb8ff"; g.shadowBlur = 20; g.stroke(); g.restore(); };
  const bone = (pts, w = 2.6) => p.stroke(pts, w * u, focus === "tulang" ? mix(BONE, "#fff2a0", pulse) : BONE);
  const joint = (q, r = 2.6) => p.dot(q[0], q[1], r * u, BONE);
  const limb = (pts) => { const c = curve(pts[0], pts[1], pts[2]); p.stroke(c, 9 * u, RIM); p.stroke(c, 7 * u, "rgba(40,110,200,0.92)"); bone(c, 2); joint(pts[0]); joint(c[5], 3); joint(pts[2], 3.4); };
  const lit = (name, color) => (focus === name ? mix(color, "#ffffff", 0.35 * pulse) : color);
  const faded = (alpha, fn) => { g.save(); g.globalAlpha *= alpha; fn(); g.restore(); };
  const see = (name, rest) => (focus === name ? 1 : rest);
  const organ = (name, color, fn) => (focus === name ? glow(color, 26 + 22 * pulse, fn) : fn());

  p.rot = null;
  for (const L of legs) { limb([L.h, L.k, L.f]); bone([L.f, [L.f[0] + L.s * 12 * u, L.f[1]]], 3); }
  // torso: spine, ribs, pelvis, organs
  p.rot = upper();
  outline(blobPts(tcx, torsoBot - T.b, T));
  for (let y = chin + 0.06 * HH; y < hipY; y += 0.085 * HH) p.ell(tcx, y, 4.6 * u, 3.6 * u, BONE, 0);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const y = chin + (0.14 + i * 0.12) * HH;
    bone(curve([tcx + s * 4 * u, y], [tcx + s * 0.72 * T.a, y + 0.01 * HH], [tcx + s * 0.66 * T.a, y + 0.1 * HH]), 1.9);
  }
  bone(curve([tcx - 0.55 * T.a, hipY - 0.05 * HH], [tcx, hipY + 0.06 * HH], [tcx + 0.55 * T.a, hipY - 0.05 * HH]), 4);
  const breathe = focus === "paru" ? 1 + 0.1 * Math.sin(t * 4) : 1;
  organ("paru", "#8fd0ff", () => faded(see("paru", 0.4), () => { for (const s of [-1, 1]) p.ell(tcx + s * 0.38 * T.a, chin + 0.36 * HH, 0.3 * T.a * breathe, 0.25 * HH * breathe, lit("paru", "#a6dcff"), focus === "paru" ? 2 * u : 0, 0, 360, -s * 8); }));
  organ("jantung", "#ff4d6a", () => {
    const x = tcx + 0.16 * T.a, y = chin + 0.4 * HH, r = (focus === "jantung" ? 1.5 + 0.22 * Math.max(0, Math.sin(t * 9)) : 1) * 9 * u;
    p.poly([...curve([x, y - 0.4 * r], [x + 0.9 * r, y - 1.4 * r], [x + 1.5 * r, y - 0.1 * r]), ...curve([x + 1.5 * r, y - 0.1 * r], [x + 1.0 * r, y + 0.9 * r], [x, y + 1.6 * r]).slice(1),
      ...curve([x, y + 1.6 * r], [x - 1.0 * r, y + 0.9 * r], [x - 1.5 * r, y - 0.1 * r]).slice(1), ...curve([x - 1.5 * r, y - 0.1 * r], [x - 0.9 * r, y - 1.4 * r], [x, y - 0.4 * r]).slice(1)], lit("jantung", "#e8506a"), 2 * u);
  });
  organ("lambung", "#ffd45a", () => faded(see("lambung", 0.6), () => p.ell(tcx - 0.18 * T.a, chin + 0.7 * HH, (focus === "lambung" ? 0.44 : 0.34) * T.a, (focus === "lambung" ? 0.19 : 0.14) * HH, lit("lambung", "#ffb04a"), 2 * u, 0, 360, -24)));
  // arms over the chest
  p.rot = upper();
  for (const a of arms) limb(a.pts);
  // head: skull, eyes, brain
  p.rot = headRot();
  outline(blobPts(cx, hc, H));
  const bx = (0.64 * H.a) / 47, by = (0.4 * H.b) / 28, top = hc - 0.46 * H.b; // the brain sits inside the skull, above the eyes
  const at = (x, y) => [cx + x * bx, top + (y + 19) * by];
  organ("otak", "#ff9ab0", () => faded(see("otak", 0.6), () => {
    const list = [[-24, -20, 22, 18], [2, -27, 26, 20], [27, -18, 21, 18], [-6, -8, 27, 17], [20, -5, 18, 14]];
    for (const [x, y, rx, ry] of list) p.ell(...at(x, y), rx * bx + 1.6 * u, ry * by + 1.6 * u, "#8a2e52", 0);
    for (const [x, y, rx, ry] of list) p.ell(...at(x, y), rx * bx, ry * by, lit("otak", "#f08aa0"), 0);
    for (const [x, y] of [[-26, -22], [-4, -30], [20, -24], [-10, -10], [16, -6]]) p.stroke(curve(at(x - 9, y), at(x, y - 9), at(x + 9, y + 3)), 1.6 * u, "#8a2e52");
  }));
  for (const s of [-1, 1]) { p.ell(cx + s * 15 * u, hc + 13 * u, 8 * u, 7.5 * u, "#0b2a52", 1.8 * u); p.dot(cx + s * 15 * u, hc + 13 * u, 2.4 * u, "#ffffff"); }
  bone(curve([cx - 26 * u, hc + 24 * u], [cx, hc + 46 * u], [cx + 26 * u, hc + 24 * u]), 2.2);
  for (let i = -3; i <= 3; i++) bone([[cx + i * 5 * u, hc + 30 * u - Math.abs(i) * u], [cx + i * 5 * u, hc + 35 * u - Math.abs(i) * u]], 1.6);
  // the signal: hand -> shoulder -> neck -> brain
  p.rot = upper();
  const a = arms[K.side > 0 ? 1 : 0], path = [...curve(a.pts[0], a.pts[1], a.pts[2]).reverse(), [tcx, chin + 0.12 * HH], [tcx, chin - 0.02 * HH], [cx, top]];
  if (focus === "saraf" || focus === "otak") {
    const k = (t * 0.9) % 1, n = path.length - 1, at = k * n, i = Math.min(n - 1, Math.floor(at));
    const tip = lerp2(path[i], path[i + 1], at - i);
    glow("#fff27a", 30, () => {
      p.stroke([...path.slice(Math.max(0, i - 3), i + 1), tip], 3.6 * u, "#fff6a8");
      p.dot(tip[0], tip[1], 5.5 * u, "#ffffff");
    });
  }
  p.rot = null;
};
