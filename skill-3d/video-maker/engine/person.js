import { THREE, M, canvasTex } from './mat.js';
import { clamp, lerp, smooth, rad, shade, noise1 } from './util.js';

export const SKINS = { light: '#f6d2b0', fair: '#efc09a', tan: '#d9a27a', brown: '#a8693f', dark: '#6b4128', deep: '#4a2c1c' };
const DEFAULT = { skin: 'fair', hair: 'short', hairColor: '#4a2e1a', top: '#ffd21e', topStyle: 'sweater', bottom: '#2749a8', bottomStyle: 'long',
  shoes: '#f2f2f2', hat: null, hatColor: '#1c2f6b', glasses: false, tie: null, badge: null, badgeColor: '#ffd21e', build: 'normal', scale: 1,
  female: false, beard: null, eye: '#3a2a1a', cheeks: false, cape: null, backpack: null };

// ------------------------------------------------------------------ wajah
const faceCache = new Map();
function drawFace(g, f) {
  const W = 256; g.clearRect(0, 0, W, W);
  const sk = f.skinHex, dark = '#2a1b14';
  const ex = [88, 168], ey = 118;
  const E = f.eyes, lookX = (f.look?.[0] || 0) * 6, lookY = (f.look?.[1] || 0) * 5;
  const drawEye = (x, side) => {
    if (E === 'closed' || E === 'blink') { g.strokeStyle = dark; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 20, ey + 2); g.quadraticCurveTo(x, ey + (E === 'closed' ? 12 : 6), x + 20, ey + 2); g.stroke(); return; }
    if (E === 'happy') { g.strokeStyle = dark; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.arc(x, ey + 8, 18, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); return; }
    const rw = E === 'wide' ? 25 : 21, rh = E === 'wide' ? 29 : E === 'squint' || E === 'angry' ? 14 : 23;
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, ey, rw, rh, 0, 0, 6.3); g.fill();
    g.strokeStyle = 'rgba(40,25,20,.55)'; g.lineWidth = 3; g.stroke();
    const ir = E === 'wide' ? 12 : 14;
    g.fillStyle = f.eyeHex; g.beginPath(); g.ellipse(x + lookX, ey + lookY, ir, Math.min(ir, rh - 2), 0, 0, 6.3); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(x + lookX, ey + lookY, E === 'wide' ? 4.5 : 7, 0, 6.3); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lookX - 4, ey + lookY - 5, 3.4, 0, 6.3); g.fill();
    // kelopak
    if (E === 'squint' || E === 'angry' || E === 'sleepy') { g.fillStyle = sk; g.beginPath(); g.rect(x - rw - 3, ey - rh - 6, rw * 2 + 6, rh * (E === 'sleepy' ? 1.2 : .65) + 6); g.fill();
      g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.moveTo(x - rw, ey - rh * (E === 'sleepy' ? -.2 : .35)); g.lineTo(x + rw, ey - rh * (E === 'sleepy' ? -.2 : .35)); g.stroke(); }
    if (f.lashes) { g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.moveTo(x - rw, ey - 2); g.lineTo(x - rw - 8, ey - 10); g.moveTo(x + rw, ey - 2); g.lineTo(x + rw + 8, ey - 10); g.stroke(); }
  };
  drawEye(ex[0], -1); drawEye(ex[1], 1);
  // alis
  g.strokeStyle = f.browHex; g.lineWidth = 11; g.lineCap = 'round';
  const B = f.brows; const by = ey - 42;
  const brow = (x, s) => { let a = 0, up = 0; // s = -1 kiri(kita) ... 
    if (B === 'angry') { a = 16 * s; up = 2; } else if (B === 'sad') { a = -14 * s; up = 4; } else if (B === 'up') { a = 0; up = -12; } else if (B === 'worry') { a = -9 * s; up = -4; } else if (B === 'smug') { a = s < 0 ? 8 : -3; up = s < 0 ? 0 : -9; }
    g.beginPath(); g.moveTo(x - 22, by + up + a * -1 * .5 + 0); g.quadraticCurveTo(x, by + up - 6, x + 22, by + up + a * .5); g.stroke(); };
  brow(ex[0], -1); brow(ex[1], 1);
  // hidung (bayangan kecil)
  g.fillStyle = 'rgba(120,60,30,.16)'; g.beginPath(); g.ellipse(128, 152, 11, 8, 0, 0, 6.3); g.fill();
  if (f.cheeks) { g.fillStyle = 'rgba(255,90,90,.28)'; g.beginPath(); g.ellipse(58, 160, 18, 12, 0, 0, 6.3); g.ellipse(198, 160, 18, 12, 0, 0, 6.3); g.fill(); }
  // mulut
  const mx = 128, my = 192, o = f.mouthOpen || 0;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const M_ = f.mouth;
  const open = (w, h, teeth) => { g.fillStyle = '#5a1620'; g.beginPath(); g.ellipse(mx, my + h * .35, w, h, 0, 0, 6.3); g.fill();
    if (teeth) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(mx, my + h * .35 - h * .55, w * .8, h * .32, 0, Math.PI, 0); g.fill(); }
    g.fillStyle = '#e0505f'; g.beginPath(); g.ellipse(mx, my + h * .75, w * .55, h * .38, 0, 0, Math.PI); g.fill();
    g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.ellipse(mx, my + h * .35, w, h, 0, 0, 6.3); g.stroke(); };
  g.strokeStyle = dark; g.lineWidth = 7;
  if (o > .12 && (M_ === 'neutral' || M_ === 'smile' || M_ === 'talk')) open(20 + o * 8, 6 + o * 22, o > .45);
  else if (M_ === 'smile') { g.beginPath(); g.arc(mx, my - 14, 30, rad(30), rad(150)); g.stroke(); }
  else if (M_ === 'grin') open(38, 20, true);
  else if (M_ === 'shock') open(20, 30, false);
  else if (M_ === 'scream') open(34, 40, true);
  else if (M_ === 'o') open(14, 14, false);
  else if (M_ === 'frown') { g.beginPath(); g.arc(mx, my + 34, 28, rad(215), rad(325)); g.stroke(); }
  else if (M_ === 'smirk') { g.beginPath(); g.moveTo(mx - 24, my + 4); g.quadraticCurveTo(mx + 6, my + 14, mx + 30, my - 8); g.stroke(); }
  else if (M_ === 'grit') { g.fillStyle = '#fff'; g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.roundRect(mx - 32, my - 8, 64, 24, 8); g.fill(); g.stroke(); g.lineWidth = 3; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(mx - 32 + i * 12.8, my - 8); g.lineTo(mx - 32 + i * 12.8, my + 16); g.stroke(); } }
  else if (M_ === 'sleep') { g.beginPath(); g.ellipse(mx, my + 6, 10, 7, 0, 0, 6.3); g.stroke(); }
  else { g.beginPath(); g.moveTo(mx - 22, my + 4); g.lineTo(mx + 22, my + 4); g.stroke(); } // netral
  if (f.sweat) { g.fillStyle = '#7fd4ff'; g.strokeStyle = '#3a9bd1'; g.lineWidth = 3; g.beginPath(); g.moveTo(222, 70); g.quadraticCurveTo(236, 100, 222, 106); g.quadraticCurveTo(206, 100, 222, 70); g.fill(); g.stroke(); }
}
export const FACES = {
  neutral: { eyes: 'open', brows: 'flat', mouth: 'neutral' }, happy: { eyes: 'happy', brows: 'up', mouth: 'smile' }, smile: { eyes: 'open', brows: 'flat', mouth: 'smile' },
  grin: { eyes: 'open', brows: 'up', mouth: 'grin' }, shock: { eyes: 'wide', brows: 'up', mouth: 'shock' }, scared: { eyes: 'wide', brows: 'worry', mouth: 'scream', sweat: true },
  sad: { eyes: 'open', brows: 'sad', mouth: 'frown' }, angry: { eyes: 'angry', brows: 'angry', mouth: 'grit' }, smug: { eyes: 'squint', brows: 'smug', mouth: 'smirk' },
  think: { eyes: 'open', brows: 'worry', mouth: 'o', look: [-.6, -.8] }, sleep: { eyes: 'closed', brows: 'flat', mouth: 'sleep' }, worry: { eyes: 'open', brows: 'worry', mouth: 'neutral', sweat: true },
  surprised: { eyes: 'wide', brows: 'up', mouth: 'o' }, determined: { eyes: 'open', brows: 'angry', mouth: 'neutral' }, sleepy: { eyes: 'sleepy', brows: 'flat', mouth: 'neutral' }, cheer: { eyes: 'happy', brows: 'up', mouth: 'grin' },
};
function faceTexture(spec) {
  const key = JSON.stringify(spec);
  if (faceCache.has(key)) return faceCache.get(key);
  const t = canvasTex(256, 256, (g) => drawFace(g, spec), { srgb: true, aniso: 2 });
  faceCache.set(key, t); return t;
}

// ------------------------------------------------------------------ pose
const J = ['hy', 'hx', 'hz', 'hry', 'hrx', 'hrz', 'sx', 'sy', 'sz', 'nx', 'ny', 'nz', 'Llx', 'Llz', 'Lly', 'Lex', 'Rlx', 'Rlz', 'Rly', 'Rex',
  'Lhx', 'Lhz', 'Lkx', 'Lax', 'Rhx', 'Rhz', 'Rkx', 'Rax'];
const Z = () => Object.fromEntries(J.map((k) => [k, 0]));
const D = (o) => ({ ...Z(), ...o });
const d = rad;
// Rotasi: tokoh menghadap +Z. Lengan kiri tokoh ada di +X. Rotasi x NEGATIF = angkat ke depan.
const POSES = {
  idle: D({ Llz: d(7), Rlz: -d(7), Lex: -d(8), Rex: -d(8), Lhz: d(2), Rhz: -d(2) }),
  hold: D({ Llx: -d(42), Rlx: -d(42), Llz: d(10), Rlz: -d(10), Lex: -d(60), Rex: -d(60), sx: d(2) }),
  holdup: D({ Rlx: -d(25), Rlz: -d(18), Rex: -d(120), Rly: d(10), Llz: d(6), Lex: -d(10), ny: d(-.1) }),
  phone: D({ Llx: -d(55), Rlx: -d(55), Llz: d(6), Rlz: -d(6), Lex: -d(78), Rex: -d(78), nx: d(26), sx: d(6) }),
  point: D({ Rlx: -d(88), Rlz: -d(4), Rex: -d(3), Llz: d(7), Lex: -d(10), sy: d(-.12) }),
  pointup: D({ Rlx: -d(160), Rlz: -d(6), Llz: d(7), Lex: -d(10) }),
  wave: D({ Rlx: -d(20), Rlz: -d(105), Rex: -d(70), Llz: d(7), Lex: -d(8) }),
  handsup: D({ Llz: d(150), Rlz: -d(150), Llx: -d(10), Rlx: -d(10), Lex: -d(25), Rex: -d(25), hy: .02 }),
  cheer: D({ Llz: d(160), Rlz: -d(160), Lex: -d(15), Rex: -d(15), nx: -d(10) }),
  shock: D({ Llx: -d(50), Rlx: -d(50), Llz: d(40), Rlz: -d(40), Lex: -d(90), Rex: -d(90), sx: -d(8), nx: -d(10), hz: -.12, Lhx: -d(8), Rhx: -d(8) }),
  cower: D({ Llx: -d(80), Rlx: -d(80), Lex: -d(125), Rex: -d(125), sx: d(24), nx: d(14), hy: -.2, Lhx: -d(40), Rhx: -d(40), Lkx: d(70), Rkx: d(70), Lax: -d(30), Rax: -d(30), hz: .0 }),
  think: D({ Rlx: -d(50), Rlz: -d(10), Rex: -d(135), Llx: -d(40), Lex: -d(95), Llz: d(5), nz: d(6), ny: d(-.2), nx: d(4) }),
  shrug: D({ Llz: d(30), Rlz: -d(30), Lex: -d(85), Rex: -d(85), Llx: -d(10), Rlx: -d(10), nz: d(8) }),
  facepalm: D({ Rlx: -d(70), Rex: -d(125), Rlz: -d(14), nx: d(18), Llz: d(7), Lex: -d(10) }),
  hips: D({ Llz: d(30), Rlz: -d(30), Lex: -d(100), Rex: -d(100), Llx: d(10), Rlx: d(10), sx: -d(3) }),
  crossed: D({ Llx: -d(40), Rlx: -d(40), Lex: -d(115), Rex: -d(115), Llz: -d(30), Rlz: d(30), Lly: d(40), Rly: -d(40) }),
  salute: D({ Rlx: -d(70), Rlz: -d(60), Rex: -d(125), Rly: d(10), Llz: d(5), Lex: -d(5), nx: -d(3) }),
  carry: D({ Llx: -d(65), Rlx: -d(65), Llz: d(10), Rlz: -d(10), Lex: -d(55), Rex: -d(55), sx: -d(6) }),
  throw_: D({ Rlx: -d(150), Rex: -d(30), Llx: -d(30), sx: -d(10), sy: d(.3) }),
  lean: D({ sx: d(22), nx: -d(14), Llz: d(8), Rlz: -d(8), Lex: -d(18), Rex: -d(18), Lhx: -d(4), Rhx: -d(4), hz: .06 }),
  sit: D({ hy: -.5, hz: -.12, Lhx: -d(90), Rhx: -d(90), Lkx: d(92), Rkx: d(92), Lax: -d(2), Rax: -d(2), Llx: -d(25), Rlx: -d(25), Lex: -d(55), Rex: -d(55), Llz: d(6), Rlz: -d(6) }),
  sitdesk: D({ hy: -.5, hz: -.12, Lhx: -d(90), Rhx: -d(90), Lkx: d(92), Rkx: d(92), Llx: -d(62), Rlx: -d(62), Lex: -d(40), Rex: -d(40), Llz: d(12), Rlz: -d(12), sx: d(8) }),
  drive: D({ hy: -.5, hz: -.12, Lhx: -d(85), Rhx: -d(85), Lkx: d(85), Rkx: d(85), Llx: -d(52), Rlx: -d(52), Lex: -d(38), Rex: -d(38), Llz: d(12), Rlz: -d(12), sx: -d(4) }),
  sitphone: D({ hy: -.5, hz: -.12, Lhx: -d(90), Rhx: -d(90), Lkx: d(92), Rkx: d(92), Llx: -d(52), Rlx: -d(52), Lex: -d(80), Rex: -d(80), Llz: d(6), Rlz: -d(6), nx: d(24), sx: d(6) }),
  lie: D({ hy: -.84, hz: -.05, hrx: -Math.PI / 2, Llz: d(10), Rlz: -d(10), Lex: -d(14), Rex: -d(14), Lhz: d(4), Rhz: -d(4) }),
  sleepside: D({ hy: -.84, hrx: -Math.PI / 2, hrz: d(40), Lhx: -d(40), Lkx: d(60), Llx: -d(30), Lex: -d(80) }),
  kneel: D({ hy: -.45, Lhx: -d(70), Lkx: d(120), Rhx: d(20), Rkx: d(125), sx: d(10), Llx: -d(30), Rlx: -d(30), Lex: -d(40), Rex: -d(40) }),
  sneak: D({ hy: -.18, sx: d(18), Lhx: -d(30), Rhx: -d(30), Lkx: d(60), Rkx: d(60), Lax: d(10), Rax: d(10), Llx: -d(30), Rlx: -d(30), Lex: -d(60), Rex: -d(60), nx: -d(14) }),
  dance: D({ Llz: d(70), Rlz: -d(70), Lex: -d(60), Rex: -d(60) }),
  climb: D({ Llx: -d(150), Rlx: -d(30), Lex: -d(20), Rex: -d(100), Lhx: -d(70), Lkx: d(80), Rhx: d(5), Rkx: d(10), sx: d(5) }),
};
const FINGER = new Set(['point', 'pointup']);

export const CLIPS = Object.keys(POSES).concat(['walk', 'run', 'explain', 'jump', 'wobble']);

function breathing(p, t, k = 1) {
  p.sx += Math.sin(t * 1.7) * .012 * k; p.nx -= Math.sin(t * 1.7) * .006 * k;
  p.Llz += Math.sin(t * 1.7 + .5) * .015 * k; p.Rlz -= Math.sin(t * 1.7 + .5) * .015 * k;
  p.hx += Math.sin(t * .8) * .006 * k; p.hrz += Math.sin(t * .8) * .012 * k;
}
export function evalClip(name, t, o = {}) {
  const base = POSES[name];
  let p;
  if (base) { p = { ...base }; breathing(p, t + (o.seed || 0), o.calm ? .4 : 1); }
  else p = { ...POSES.idle };
  const s = o.speed || 1;
  switch (name) {
    case 'walk': case 'run': {
      const run = name === 'run';
      const dist = o.dist != null ? o.dist : t * (run ? 4.2 : 1.45) * s;
      const ph = dist / (run ? 2.5 : 1.5) * Math.PI * 2;
      const A = run ? .95 : .52, K = run ? 1.45 : .95, ar = run ? 1.0 : .62;
      const sL = Math.sin(ph), sR = Math.sin(ph + Math.PI);
      p.Lhx = -sL * A; p.Rhx = -sR * A;
      p.Lkx = K * Math.max(0, Math.cos(ph)) + .08; p.Rkx = K * Math.max(0, Math.cos(ph + Math.PI)) + .08;
      p.Lax = sL * .15; p.Rax = sR * .15;
      p.Llx = -sR * ar; p.Rlx = -sL * ar; // lengan berlawanan dengan kaki
      p.Lex = -(run ? 1.25 : .35) - Math.max(0, -sR) * .2; p.Rex = -(run ? 1.25 : .35) - Math.max(0, -sL) * .2;
      p.Llz = .06; p.Rlz = -.06;
      p.hy = -Math.abs(Math.cos(ph)) * (run ? .06 : .035) + (run ? .02 : 0);
      p.sy = sL * (run ? .22 : .12); p.sx = run ? .26 : .05; p.hry = -sL * .1; p.ny = -p.sy * .6; p.nx = run ? -.14 : -.02;
      break; }
    case 'explain': {
      const a = Math.sin(t * 3.1), b = Math.sin(t * 2.3 + 1);
      p = { ...POSES.idle }; breathing(p, t, 1);
      p.Rlx = -.9 + a * .25; p.Rlz = -.35 + b * .15; p.Rex = -1.0 + a * .3; p.Llx = -.6 + b * .2; p.Llz = .25; p.Lex = -1.1 + a * .25; p.ny = Math.sin(t * 1.3) * .12; p.sy = Math.sin(t * 1.1) * .08;
      break; }
    case 'jump': {
      const u = ((t * s) % 1.2) / 1.2, air = Math.sin(Math.PI * clamp(u * 1.35)) ;
      p = { ...POSES.cheer }; p.hy = air * .42 - (u < .12 || u > .92 ? .14 : 0); p.Lkx = .5 * air + .3; p.Rkx = .5 * air + .3; p.Lhx = -.2 * air; p.Rhx = -.2 * air;
      break; }
    case 'wobble': {
      p = { ...POSES.cower }; p.hz += Math.sin(t * 9) * .03; p.hrz = Math.sin(t * 7) * .06; break; }
    case 'wave': p.Rlx = -d(10); p.Rex = -d(80) + Math.sin(t * 9) * .45; p.Rlz = -d(100) + Math.sin(t * 9) * .08; break;
    case 'dance': { const b = Math.sin(t * 6); p.Llz = d(80) + b * .5; p.Rlz = -d(80) + b * .5; p.Lex = -d(70) - b * .5; p.Rex = -d(70) + b * .5; p.hy = -Math.abs(b) * .07; p.hrz = b * .12; p.sy = b * .25; p.Lkx = Math.abs(b) * .5; p.Rkx = Math.abs(b) * .5; p.Lhx = -Math.abs(b) * .3; p.Rhx = -Math.abs(b) * .3; break; }
    case 'cheer': case 'handsup': { const b = Math.sin(t * 7); p.Llz += b * .12; p.Rlz -= b * .12; p.Lex -= Math.abs(b) * .2; p.Rex -= Math.abs(b) * .2; break; }
    case 'shock': p.hz -= Math.min(1, t * 6) * .0; p.Llz += Math.sin(t * 14) * .02; break;
    case 'cower': p.hrz = Math.sin(t * 11) * .02; break;
    case 'think': p.Rex += Math.sin(t * 2) * .05; break;
    case 'carry': p.hy -= Math.abs(Math.sin(t * s * 4)) * .0; break;
    case 'drive': p.Llx += Math.sin(t * 2.2) * .03; p.Rlx += Math.sin(t * 2.2) * .03; p.hrz = Math.sin(t * 3.3) * .015; break;
    case 'climb': { const ph = t * s * 4; p.Llx = -d(110) - Math.sin(ph) * .9; p.Rlx = -d(110) + Math.sin(ph) * .9; p.Lhx = -d(30) - Math.max(0, Math.sin(ph)) * 1.2; p.Rhx = -d(30) - Math.max(0, -Math.sin(ph)) * 1.2; p.Lkx = d(30) + Math.max(0, Math.sin(ph)) * 1.4; p.Rkx = d(30) + Math.max(0, -Math.sin(ph)) * 1.4; p.sx = d(8); p.hy = Math.sin(ph) * .02; break; }
    case 'sneak': { const ph = t * s * 4.5; p.Lhx = -d(30) + Math.sin(ph) * .4; p.Rhx = -d(30) - Math.sin(ph) * .4; break; }
  }
  return p;
}
function mix(a, b, k) { const o = {}; for (const j of J) o[j] = a[j] + (b[j] - a[j]) * k; return o; }

// ------------------------------------------------------------------ badan
const BUILD = { slim: [.92, 1.0], normal: [1, 1], stocky: [1.18, .98], kid: [.8, .62], tall: [1, 1.08], big: [1.35, 1.03] };
export class Person {
  constructor(look = {}) {
    const L = this.look = { ...DEFAULT, ...look };
    if (L.hairColor == null) L.hairColor = DEFAULT.hairColor;
    const skin = SKINS[L.skin] || L.skin; this.skinHex = skin;
    const [bw, bh] = BUILD[L.build] || BUILD.normal;
    const kid = L.build === 'kid';
    const root = this.root = new THREE.Group(); root.name = 'person';
    const inner = this.inner = new THREE.Group(); inner.scale.set(bw * L.scale, bh * L.scale, bw * L.scale); root.add(inner);
    const sm = M(skin), topM = M(L.top), botM = M(L.bottom), shoeM = M(L.shoes);
    const J_ = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const cap = (r, len, mat, seg = 10) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(.001, len), 4, seg), mat); m.castShadow = true; return m; };
    const sph = (r, mat, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat); m.scale.set(sx, sy, sz); m.castShadow = true; return m; };

    const hips = this.hips = J_(inner, 0, .93, 0);
    const pel = sph(.17, botM, 1.1, .7, .75); pel.position.y = .0; hips.add(pel);
    const spine = this.spine = J_(hips, 0, 0, 0);
    const wide = L.female ? .9 : 1;
    const torso = cap(.185 * wide, .30, topM, 12); torso.scale.set(1.12, 1, .78); torso.position.y = .29; spine.add(torso);
    const chest = this.chest = J_(spine, 0, .52, 0);
    const neck = cap(.05, .05, sm, 8); neck.position.y = .05; chest.add(neck);
    const headJ = this.head = J_(chest, 0, .10, 0);
    const hr = kid ? .215 : .185;
    this.hr = hr;
    const head = sph(hr, sm, 1, 1.06, 1); head.position.y = hr * 1.0; headJ.add(head);
    this.headMesh = head;
    // wajah: tutup bola di depan kepala (tekstur kanvas)
    const faceGeo = new THREE.SphereGeometry(hr * 1.012, 32, 24, Math.PI / 2 - .95, 1.9, Math.PI / 2 - .78, 1.5);
    this.faceMat = new THREE.MeshLambertMaterial({ transparent: true, alphaTest: .02, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const face = new THREE.Mesh(faceGeo, this.faceMat); face.scale.set(1, 1.06, 1); face.position.y = hr; headJ.add(face);
    const nose = sph(hr * .13, sm, 1, 1, 1.1); nose.position.set(0, hr * .93, hr * 1.0); headJ.add(nose);
    for (const sx of [-1, 1]) { const e = sph(hr * .2, sm, .5, 1, .8); e.position.set(sx * hr * .98, hr * 1.0, 0); headJ.add(e); }
    this.hairG = J_(headJ, 0, hr, 0); this._hair(L, hr);
    if (L.hat) this._hat(L, hr, headJ);
    if (L.glasses) { const gm = M(typeof L.glasses === 'string' ? L.glasses : '#161616'); for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(hr * .26, hr * .035, 6, 18), gm); r.position.set(sx * hr * .38, hr * 1.06, hr * 1.01); headJ.add(r); }
      const br = new THREE.Mesh(new THREE.BoxGeometry(hr * .2, hr * .03, hr * .03), gm); br.position.set(0, hr * 1.08, hr * 1.02); headJ.add(br); }
    if (L.beard) { const bm = M(L.beard === true ? L.hairColor : L.beard); const b = sph(hr * 1.04, bm, 1, .62, 1); b.position.set(0, hr * .45, hr * .1); headJ.add(b); this.beard = b; }

    // pakaian atas
    const style = L.topStyle;
    if (style === 'suit') {
      torso.material = M(L.top);
      const shirt = new THREE.Mesh(new THREE.BoxGeometry(.13, .34, .02), M('#f4f4f4')); shirt.position.set(0, .34, .125); spine.add(shirt);
      if (L.tie) { const tie = new THREE.Mesh(new THREE.BoxGeometry(.045, .26, .02), M(L.tie)); tie.position.set(0, .3, .137); spine.add(tie); }
      for (const sx of [-1, 1]) { const lap = new THREE.Mesh(new THREE.BoxGeometry(.07, .3, .02), M(shade(L.top, .08))); lap.position.set(sx * .09, .36, .13); lap.rotation.z = -sx * .35; spine.add(lap); }
    }
    if (style === 'hoodie') { const hood = sph(.16, topM, 1.2, .8, .9); hood.position.set(0, .56, -.1); spine.add(hood); const pk = new THREE.Mesh(new THREE.BoxGeometry(.22, .1, .02), M(shade(L.top, -.12))); pk.position.set(0, .12, .135); spine.add(pk); }
    if (L.badge) {
      const mk = (w, h, fs, col) => { const t = canvasTex(256, Math.round(256 * h / w), (g, cw, ch) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, cw, ch); g.font = `900 ${Math.round(ch * .8)}px "Archivo Black", Arial Black, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(L.badge, cw / 2, ch / 2 + 4); }, { srgb: true }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); };
      const back = mk(.24, .1, 1, L.badgeColor); back.position.set(0, .36, -.125); back.rotation.y = Math.PI; spine.add(back);
      const front = mk(.1, .045, 1, L.badgeColor); front.position.set(.07, .38, .137); spine.add(front);
    }
    if (L.backpack) { const bp = new THREE.Mesh(new THREE.BoxGeometry(.26, .34, .14), M(L.backpack)); bp.position.set(0, .32, -.17); bp.castShadow = true; spine.add(bp); }
    if (L.cape) { const cp = new THREE.Mesh(new THREE.BoxGeometry(.36, .75, .02), M(L.cape, { side: true })); cp.position.set(0, .12, -.15); cp.rotation.x = .12; spine.add(cp); }

    // lengan
    const sleeve = style === 'tshirt' ? 'short' : style === 'tank' ? 'none' : 'long';
    const mkArm = (sx) => {
      const sh = J_(chest, sx * .225, -.03, 0); const ar = .062;
      const up = cap(ar, .30 - ar * 2 + .02, sleeve === 'none' ? sm : topM); up.position.y = -.15; sh.add(up);
      const el = J_(sh, 0, -.30, 0);
      const fo = cap(ar * .92, .27 - ar * 2 + .02, sleeve === 'long' ? topM : sm); fo.position.y = -.135; el.add(fo);
      if (sleeve === 'short') { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(ar * 1.12, ar * 1.12, .07, 10), topM); cuff.position.y = -.2; sh.add(cuff); }
      const wr = J_(el, 0, -.27, 0);
      const hand = sph(.05, sm, 1, 1.15, .8); hand.position.y = -.04; wr.add(hand);
      const th = sph(.02, sm); th.position.set(sx * -.035, -.03, .03); wr.add(th);
      const fing = cap(.014, .06, sm, 6); fing.position.set(0, -.1, .02); fing.rotation.x = -1.4; fing.visible = false; wr.add(fing);
      return { sh, el, wr, fing };
    };
    this.L = mkArm(1); this.R = mkArm(-1);
    // kaki
    const mkLeg = (sx) => {
      const hp = J_(hips, sx * .105, -.03, 0); const lr = .088;
      const lm = L.bottomStyle === 'shorts' ? sm : botM;
      const th = cap(lr, .43 - lr * 2 + .03, botM); th.position.y = -.215; hp.add(th);
      const kn = J_(hp, 0, -.43, 0);
      const sh = cap(lr * .86, .41 - lr * 2 + .03, lm); sh.position.y = -.205; kn.add(sh);
      const an = J_(kn, 0, -.41, 0);
      const ft = new THREE.Mesh(new THREE.BoxGeometry(.105, .075, .24), shoeM); ft.position.set(0, -.03, .05); ft.castShadow = true; an.add(ft);
      const toe = sph(.052, shoeM, 1, .75, 1); toe.position.set(0, -.026, .17); an.add(toe);
      return { hp, kn, an };
    };
    this.LL = mkLeg(1); this.RL = mkLeg(-1);
    if (L.bottomStyle === 'skirt') { const sk = new THREE.Mesh(new THREE.CylinderGeometry(.15, .26, .3, 14, 1, true), M(L.bottom, { side: true })); sk.position.y = -.12; hips.add(sk); }

    this.state = { face: 'neutral', blinkSeed: (L.seed || 0) * 7.3 };
    this.faceKey = '';
    this.setFace('neutral', 0, 0);
    this.joints();
  }
  _hair(L, hr) {
    // koordinat relatif terhadap PUSAT kepala; depan = +Z
    const hm = M(L.hairColor); const g = this.hairG; const s = L.hair;
    const part = (geo, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, hm); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    if (s === 'bald' || L.hat === 'hood') return;
    const capGeo = new THREE.SphereGeometry(hr * 1.075, 24, 16, 0, Math.PI * 2, 0, Math.PI * .56);
    const cap = () => { const c = part(capGeo, 0, hr * .03, -hr * .05); c.scale.y = 1.06; c.rotation.x = -.38; return c; };
    const fringe = (side = 0) => { const f = part(new THREE.SphereGeometry(hr * .5, 12, 8), hr * side, hr * .62, hr * .62); f.scale.set(1.7, .5, .55); f.rotation.x = .5; return f; };
    if (s === 'short') { cap(); fringe(0); }
    else if (s === 'side') { cap(); fringe(.35); }
    else if (s === 'spiky') { cap(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const c = part(new THREE.ConeGeometry(hr * .26, hr * .6, 5), Math.cos(a) * hr * .6, hr * .95, Math.sin(a) * hr * .6 - hr * .1); c.rotation.set(Math.sin(a) * .7, 0, -Math.cos(a) * .7); } part(new THREE.ConeGeometry(hr * .3, hr * .7, 5), 0, hr * 1.15, -hr * .05); }
    else if (s === 'long' || s === 'bob') { cap(); const long = s === 'long'; const back = part(new THREE.SphereGeometry(hr * 1.1, 18, 12), 0, long ? -hr * .75 : -hr * .35, -hr * .32); back.scale.set(1, long ? 1.8 : 1.15, .72);
      for (const sx of [-1, 1]) part(new THREE.CapsuleGeometry(hr * .17, hr * (long ? 1.5 : .7), 3, 8), sx * hr * .96, long ? -hr * .6 : -hr * .15, -hr * .08);
      fringe(.2); }
    else if (s === 'bun') { cap(); part(new THREE.SphereGeometry(hr * .42, 12, 10), 0, hr * 1.1, -hr * .5); fringe(0); }
    else if (s === 'afro') { part(new THREE.SphereGeometry(hr * 1.28, 18, 14), 0, hr * .42, -hr * .3); }
    else if (s === 'mohawk') { for (let i = 0; i < 6; i++) part(new THREE.ConeGeometry(hr * .2, hr * .6, 5), 0, hr * (1.0 - i * .05), hr * (.55 - i * .24)); }
    else cap();
  }
  _hat(L, hr, headJ) {
    const h = L.hat, hc = M(L.hatColor); const g = new THREE.Group(); g.position.y = hr * 1.62; headJ.add(g);
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    if (h === 'cap' || h === 'fbicap') { add(new THREE.SphereGeometry(hr * 1.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * .5), hc, 0, -hr * .38, -hr * .02); const br = add(new THREE.BoxGeometry(hr * 1.5, hr * .08, hr * .8), hc, 0, -hr * .4, hr * .95); br.rotation.x = .12;
      if (h === 'fbicap') { const b = add(new THREE.BoxGeometry(hr * .32, hr * .26, hr * .03), M('#ffd21e'), 0, -hr * .22, hr * 1.1); b.rotation.x = -.15; } }
    else if (h === 'hardhat') { add(new THREE.SphereGeometry(hr * 1.14, 20, 12, 0, Math.PI * 2, 0, Math.PI * .5), hc, 0, -hr * .4, 0); add(new THREE.CylinderGeometry(hr * 1.3, hr * 1.3, hr * .08, 20), hc, 0, -hr * .42, 0); add(new THREE.BoxGeometry(hr * .2, hr * .1, hr * 2.2), hc, 0, hr * .18, 0); }
    else if (h === 'beanie') { add(new THREE.SphereGeometry(hr * 1.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * .5), hc, 0, -hr * .36, 0); add(new THREE.SphereGeometry(hr * .2, 8, 8), M('#fff'), 0, hr * .78, 0); const r = add(new THREE.TorusGeometry(hr * 1.08, hr * .1, 8, 20), M(shade(L.hatColor, -.15)), 0, -hr * .38, 0); r.rotation.x = Math.PI / 2; }
    else if (h === 'cowboy') { add(new THREE.CylinderGeometry(hr * .8, hr * .95, hr * .75, 14), hc, 0, -hr * .1, 0); add(new THREE.CylinderGeometry(hr * 1.9, hr * 1.9, hr * .07, 20), hc, 0, -hr * .48, 0); }
    else if (h === 'tophat') { add(new THREE.CylinderGeometry(hr * .85, hr * .85, hr * 1.2, 16), hc, 0, hr * .05, 0); add(new THREE.CylinderGeometry(hr * 1.5, hr * 1.5, hr * .08, 18), hc, 0, -hr * .55, 0); }
    else if (h === 'helmet') { add(new THREE.SphereGeometry(hr * 1.15, 18, 12), hc, 0, -hr * .6, 0).scale.set(1, .95, 1.05); }
    else if (h === 'crown') { add(new THREE.CylinderGeometry(hr * .8, hr * .7, hr * .45, 5, 1, true), M('#ffd21e', { side: true }), 0, -hr * .25, 0); }
    else if (h === 'chef') { add(new THREE.CylinderGeometry(hr * .85, hr * .8, hr * .5, 14), M('#fff'), 0, -hr * .3, 0); add(new THREE.SphereGeometry(hr * 1.0, 14, 10), M('#fff'), 0, hr * .15, 0); }
    else if (h === 'hood') { const hd = add(new THREE.SphereGeometry(hr * 1.2, 18, 14), hc, 0, -hr * .65, -hr * .1); hd.scale.set(1, 1.05, 1.0); }
  }
  joints() { return this; }
  // ---- animasi
  setFace(name, mouthOpen = 0, blink = 0) {
    const base = FACES[name] || FACES.neutral;
    const q = Math.round(mouthOpen * 4) / 4;
    const spec = { ...base, skinHex: this.skinHex, eyeHex: this.look.eye, browHex: shade(this.look.hairColor || '#3a2a1a', -.2), mouthOpen: q, lashes: this.look.female, cheeks: this.look.cheeks, look: this.state.look };
    if (blink > .5 && spec.eyes === 'open') spec.eyes = 'blink';
    const key = JSON.stringify(spec);
    if (key === this.faceKey) return; this.faceKey = key;
    this.faceMat.map = faceTexture(spec); this.faceMat.needsUpdate = true;
  }
  // spec: {segs:[{at,clip,face,speed,...}], talk:[[a,b]], walk:{from,to,t0,t1}, look:[x,y]}
  apply(t, spec = {}) {
    const segs = spec.segs || [{ at: 0, clip: spec.clip || 'idle', face: spec.face }];
    let i = 0; while (i + 1 < segs.length && segs[i + 1].at <= t) i++;
    const cur = segs[i], prev = i > 0 ? segs[i - 1] : null;
    const tc = t - cur.at, seed = (this.look.seed || 0) * 1.7;
    const o = { speed: cur.speed, seed, dist: cur.dist != null ? cur.dist : spec.dist, calm: cur.calm };
    let p = evalClip(cur.clip || 'idle', t + seed * 0, { ...o });
    const bl = cur.blend ?? .25;
    if (prev && tc < bl) p = mix(evalClip(prev.clip || 'idle', t, { speed: prev.speed, seed, dist: spec.dist }), p, smooth(tc / bl));
    this.pose(p, spec.talk && spec.talk.some(([a, b]) => t >= a && t <= b));
    // wajah
    const faceName = cur.face || spec.face || 'neutral';
    const talking = spec.talk && spec.talk.some(([a, b]) => t >= a && t <= b);
    const mouth = talking ? clamp(.5 + .5 * Math.sin(t * 17 + seed) * Math.sin(t * 5.3 + 1)) * .95 : 0;
    const bt = (t + seed) % 3.4; const blink = bt < .13 ? 1 : 0;
    this.state.look = spec.look || FACES[faceName]?.look || null;
    this.setFace(faceName, mouth, blink);
    const fing = FINGER.has(cur.clip); this.R.fing.visible = fing;
    if (spec.look3) { /* kepala menoleh ke titik dunia: dipakai Director */ }
  }
  pose(p, talking) {
    const q = (k) => p[k] || 0;
    this.hips.position.set(q('hx'), .93 + q('hy'), q('hz')); this.hips.rotation.set(q('hrx'), q('hry'), q('hrz'));
    this.spine.rotation.set(q('sx'), q('sy'), q('sz')); this.head.rotation.set(q('nx'), q('ny'), q('nz'));
    const arm = (A, k) => { A.sh.rotation.set(q(k + 'lx'), q(k + 'ly'), q(k + 'lz')); A.el.rotation.set(q(k + 'ex'), 0, 0); };
    arm(this.L, 'L'); arm(this.R, 'R');
    const leg = (Lg, k) => { Lg.hp.rotation.set(q(k + 'hx'), 0, q(k + 'hz')); Lg.kn.rotation.set(q(k + 'kx'), 0, 0); Lg.an.rotation.set(q(k + 'ax'), 0, 0); };
    leg(this.LL, 'L'); leg(this.RL, 'R');
    // kaki menapak: turunkan pinggul bila kaki ditekuk saat duduk sudah ditangani oleh hy
  }
  // pegang benda di tangan
  hold(side, obj, off = [0, -.06, .03], rot = [0, 0, 0]) {
    const a = side === 'L' ? this.L : this.R; a.wr.add(obj); obj.position.set(...off); obj.rotation.set(...rot); this.held = this.held || []; this.held.push(obj);
  }
  releaseAll() { (this.held || []).forEach((o) => o.parent && o.parent.remove(o)); this.held = []; }
  get height() { return 1.96 * this.look.scale * (BUILD[this.look.build] || BUILD.normal)[1]; }
}
