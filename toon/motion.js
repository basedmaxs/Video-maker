// Head and body movement. Everything here is a pure function of the state at one instant, so any machine can draw any
// frame. motionOf() returns offsets on top of the framework's standing figure; cast.js applies them.

const ease01 = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
/** 0 -> 1 with a small overshoot: arms arrive, pass the pose a little and settle */
const backOut = (x) => { const k = clamp(x, 0, 1) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };
/** rises in `a`, holds, falls in `r` (for gestures with a fixed length) */
const envelope = (t, len, a = 0.12, r = 0.25) => (t < 0 || t > len ? 0 : Math.min(ease01(t / a), ease01((len - t) / r)));

const HEAD_MOVES = {
  angguk: (M, t) => { const e = envelope(t, 1.1); M.pitch += e * 0.75 * Math.abs(Math.sin(t * 9)); M.headDy += e * 9 * Math.abs(Math.sin(t * 9)); },
  geleng: (M, t) => { const e = envelope(t, 1.2); M.turn += e * 1.1 * Math.sin(t * 13); M.headTilt += e * 3 * Math.sin(t * 13); },
  miring: (M, t) => { M.headTilt += 13 * backOut(t / 0.3); },
  dongak: (M, t) => { const k = backOut(t / 0.3); M.pitch -= 0.6 * k; M.headTilt -= 4 * k; M.headDy -= 4 * k; },
  tunduk: (M, t) => { const k = ease01(t / 0.4); M.pitch += 1.0 * k; M.headDy += 16 * k; M.headTilt += 5 * k; },
  putar: (M, t) => { M.headTilt += 11 * Math.sin(t * 6); M.headDx += 9 * Math.sin(t * 6); M.headDy += 5 * Math.cos(t * 6); },
  sentak: (M, t) => { const e = envelope(t, 0.7, 0.06, 0.45); M.headDy -= 26 * e; M.headTilt -= 7 * e; M.pitch -= 0.3 * e; },
  celingak: (M, t) => { const s = Math.sin(t * 3.2); M.turn += 1.25 * Math.tanh(3 * s); M.headTilt += 4 * s; },
};

const BODY_MOVES = {
  diam: () => {},
  bungkuk: (M, t) => { const k = backOut(t / 0.35); M.squat += 0.3 * k; M.headDy += 58 * k; M.pitch += 1.1 * k; M.drop += 0.04 * k; },
  jongkok: (M, t) => { M.drop += 0.55 * backOut(t / 0.3); },
  joget: (M, t) => {
    const s = Math.sin(t * 7.5);
    M.dx += 36 * s; M.lean += 8 * s; M.headTilt -= 14 * s; M.drop += 0.11 * Math.abs(Math.cos(t * 7.5));
    M.arms = { "-1": s > 0 ? "up" : "hip", 1: s > 0 ? "hip" : "up" };
  },
  gemetar: (M, t) => { M.dx += 3.6 * Math.sin(t * 70); M.headDx += 2.6 * Math.sin(t * 61 + 1); M.drop += 0.05; },
  condong: (M, t, side) => { M.lean += 9 * side * backOut(t / 0.35); },
  mundur: (M, t, side) => { M.lean -= 10 * side * backOut(t / 0.25); M.headTilt -= 4 * side; },
  lemas: (M, t) => { const k = ease01(t / 0.6); M.drop += 0.1 * k; M.squat += 0.07 * k; M.headDy += 20 * k; M.pitch += 0.7 * k; M.lean += 3 * k; },
  bangga: (M, t) => { const k = backOut(t / 0.35); M.squat -= 0.05 * k; M.pitch -= 0.35 * k; M.arms = { "-1": "hip", 1: "hip" }; },
  tepuk: (M, t) => { const c = Math.abs(Math.sin(t * 11)); M.arms = { "-1": "clap", 1: "clap" }; M.clap = c; M.drop += 0.02 * c; },
  tertawa: (M, t) => { M.headDy += 7 * Math.sin(t * 22); M.drop += 0.03 * Math.abs(Math.sin(t * 11)); M.headTilt += 4 * Math.sin(t * 5); M.pitch -= 0.25; },
  menangis: (M, t) => { M.headDy += 14 + 4 * Math.sin(t * 9); M.pitch += 0.7; M.dx += 1.5 * Math.sin(t * 30); M.arms = { "-1": "face", 1: "face" }; },
  hormat: (M, t, side) => { M.arms = { [side]: "salute", [-side]: "hang" }; M.squat -= 0.03 * backOut(t / 0.3); },
  angkat_bahu: (M, t) => { const e = envelope(t, 1.2, 0.15, 0.35); M.arms = { "-1": "shrug", 1: "shrug" }; M.headDy += 12 * e; M.headTilt += 9 * e; },
  tepuk_jidat: (M, t, side) => { M.arms = { [side]: "facepalm", [-side]: "hang" }; M.headDy += 10 * ease01(t / 0.3); M.pitch += 0.5 * ease01(t / 0.3); },
  silang: (M) => { M.arms = { "-1": "cross", 1: "cross" }; },
  garuk: (M, t, side) => { M.arms = { [side]: "scratch", [-side]: "hang" }; M.scratch = Math.sin(t * 20); M.headTilt -= 7 * side; },
  meringkuk: (M, t) => { M.drop += 0.42; M.headDy += 14; M.arms = { "-1": "cross", 1: "cross" }; M.dx += 2 * Math.sin(t * 55); },
};

/** arms of a story-defined pose or body move: {"dua": arm, "sisi": arm, "lawan": arm}, an arm is a built-in kind ("up", "hold", ...) or {titik, lapis, ...} */
const armDef = (d, side) => {
  const k = {};
  if (d.dua) k[-1] = k[1] = d.dua;
  if (d.sisi) k[side] = d.sisi;
  if (d.lawan) k[-side] = d.lawan;
  return k;
};
/** a body move a story defines itself: numbers are offsets that arrive over `naik` seconds; lean, dx, headTilt, headDx lean toward the side faced;
 *  osc {key: [amplitude, hertz, phase]} adds a swing; lengan sets the arms */
const customBody = (d) => (M, t, side) => {
  const k = backOut(t / (d.naik ?? 0.35));
  for (const key of ["drop", "squat", "pitch", "air", "headDy"]) if (d[key]) M[key] += d[key] * k;
  for (const key of ["lean", "dx", "headTilt", "headDx"]) if (d[key]) M[key] += d[key] * side * k;
  for (const [key, [amp, hz, ph = 0]] of Object.entries(d.osc ?? {})) {
    const v = amp * Math.sin(t * hz * 6.2832 + ph);
    M[key] += ["lean", "dx", "headTilt", "headDx"].includes(key) ? v * side : v;
  }
  if (d.lengan) M.arms = armDef(d.lengan, side);
};

/** offsets for one instant. st: t, talk, walk, run, air, head {name,t}, body {name,t} */
const motionOf = (st, side, seed) => {
  const t = st.t ?? 0;
  const M = { dx: 0, drop: 0, lean: 0, squat: 0, headTilt: 0, headDx: 0, headDy: 0, pitch: 0, turn: 0, arms: null, clap: 0, scratch: 0, air: st.air ?? 0 };
  // breathing, and the head riding on it a beat later
  M.squat += 0.008 * Math.sin(t * 2.4 + seed);
  M.headDy += 2.2 * Math.sin(t * 2.4 + seed - 0.7);
  M.headTilt += 1.2 * Math.sin(t * 1.1 + seed * 1.7);
  if (st.talk !== undefined && st.talk !== null) {
    M.pitch += 0.16 * Math.sin(t * 8.5 + seed);
    M.headTilt += 2.6 * Math.sin(t * 3.3 + seed);
    M.headDy += 3.5 * Math.sin(t * 8.5 + seed);
    M.lean += 1.2 * Math.sin(t * 2.2 + seed);
  }
  if (st.body) {
    const f = BODY_MOVES[st.body.name] ?? (CUSTOM.body[st.body.name] ? customBody(CUSTOM.body[st.body.name]) : null);
    if (!f) throw new Error(`unknown body '${st.body.name}': ${[...Object.keys(BODY_MOVES), ...Object.keys(CUSTOM.body)].join(", ")}`);
    f(M, st.body.t, side);
  }
  if (st.head) {
    const f = HEAD_MOVES[st.head.name];
    if (!f) throw new Error(`unknown head '${st.head.name}': ${Object.keys(HEAD_MOVES).join(", ")}`);
    f(M, st.head.t, side);
  }
  return M;
};
