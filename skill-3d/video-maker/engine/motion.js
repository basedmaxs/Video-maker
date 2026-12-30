// AKSI TOKOH (v10): menebang, memalu, menggali, mengangkat, mendorong, melempar, jatuh, memancing, menari, dll.
// Cara kerja (tanpa mocap, tanpa bergantung pada sumbu tulang): klip dasar (idle/walk) -> badan turun/condong -> kaki dikunci di tanah (IK)
// -> tangan mengikuti genggaman alat lewat IK dua-tulang. Semuanya fungsi waktu lokal lt (aman untuk seek/render paralel).
// Kerangka koordinat tokoh: x = kiri tokoh, y = atas, z = depan; meter untuk tokoh 1,8 m (otomatis diskalakan ke tinggi tokoh).
import { THREE } from './mat.js';
import { clamp, smooth, rad } from './util.js';
import { makeTool } from './tools.js';
import { poseFisika, efekTangan } from './fisika_tangan.js';

const V = THREE.Vector3, Q = THREE.Quaternion;
const _a = new V(), _b = new V(), _c = new V(), _dq = new Q(), _wq = new Q(), _pq = new Q();

// putar tulang (dunia) agar ruas bone->child menunjuk ke arah dir
function aim(bone, child, dir) {
  bone.getWorldPosition(_a); child.getWorldPosition(_b); _c.copy(_b).sub(_a); if (_c.lengthSq() < 1e-8) return; _c.normalize();
  _dq.setFromUnitVectors(_c, dir); bone.getWorldQuaternion(_wq); _wq.premultiply(_dq);
  bone.parent.getWorldQuaternion(_pq); _pq.invert(); bone.quaternion.copy(_pq.multiply(_wq)); bone.updateMatrixWorld(true);
}
// IK dua-tulang analitik (upper->fore->end) menuju target dunia, siku menghadap pole (arah dunia)
function ik2(upper, fore, end, target, pole) {
  const sp = upper.getWorldPosition(new V()), ep = fore.getWorldPosition(new V()), hp = end.getWorldPosition(new V());
  const L1 = sp.distanceTo(ep), L2 = ep.distanceTo(hp); const d = target.clone().sub(sp); let dist = d.length(); if (dist < 1e-5) return;
  const dn = d.clone().divideScalar(dist); dist = clamp(dist, Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
  const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  let perp = pole.clone().sub(dn.clone().multiplyScalar(pole.dot(dn))); if (perp.lengthSq() < 1e-6) perp.set(0, -1, 0); perp.normalize();
  const elbow = sp.clone().add(dn.clone().multiplyScalar(a)).add(perp.multiplyScalar(h));
  aim(upper, fore, elbow.clone().sub(sp).normalize());
  const e2 = fore.getWorldPosition(new V()); aim(fore, end, sp.clone().add(dn.clone().multiplyScalar(dist)).sub(e2).normalize());
}
// putar tulang di sumbu dunia (premultiply), mis. membungkuk/memutar badan
function rotW(bone, axis, ang) {
  if (!ang) return; _dq.setFromAxisAngle(axis, ang); bone.getWorldQuaternion(_wq); _wq.premultiply(_dq);
  bone.parent.getWorldQuaternion(_pq); _pq.invert(); bone.quaternion.copy(_pq.multiply(_wq)); bone.updateMatrixWorld(true);
}

// ---- interpolasi keyframe: frames = [[u, {kunci: angka|[x,y,z]}], ...] u 0..1 (frame terakhir = pertama untuk loop)
function kf(frames, u) {
  let i = 0; while (i < frames.length - 2 && frames[i + 1][0] <= u) i++;
  const [u0, A] = frames[i], [u1, B] = frames[Math.min(i + 1, frames.length - 1)]; const k = u1 > u0 ? smooth(clamp((u - u0) / (u1 - u0))) : 0;
  const out = {}; const keys = new Set([...Object.keys(frames[0][1]), ...Object.keys(A), ...Object.keys(B)]);
  for (const key of keys) {
    const a = A[key] ?? frames[0][1][key], b = B[key] ?? a;
    if (a == null) continue;
    out[key] = Array.isArray(a) ? a.map((v, j) => v + ((b[j] ?? v) - v) * k) : a + ((b ?? a) - a) * k;
  }
  return out;
}

// ---- pustaka aksi. p = posisi ujung gagang alat; phi = sudut alat di bidang depan-atas (0 = kepala ke atas, 90 = ke depan, 180 = ke bawah)
//      lean = membungkuk ke depan (derajat), crouch = pinggul turun (m), twist = putar badan ke kiri (derajat)
//      R/L = target tangan bebas; grips = jarak genggam dari ujung gagang
export const ACTIONS = {
  chop: { period: 1.3, tool: 'axe', grips: { R: .14, L: .52 }, frames: [
    [0, { p: [-.10, 1.10, .28], phi: 15, lean: 6, crouch: 0, twist: 0 }], [.42, { p: [-.14, 1.55, .02], phi: -35, lean: -6, crouch: 0, twist: 8 }],
    [.56, { p: [-.10, .95, .52], phi: 100, lean: 24, crouch: .07, twist: -6 }], [.72, { p: [-.10, .95, .52], phi: 100, lean: 24, crouch: .07, twist: -6 }], [1, { p: [-.10, 1.10, .28], phi: 15, lean: 6, crouch: 0, twist: 0 }]] },
  pickaxe: { period: 1.6, tool: 'pickaxe', grips: { R: .16, L: .66 }, frames: [
    [0, { p: [-.08, 1.15, .25], phi: 15, lean: 6, crouch: .02, twist: 0 }], [.45, { p: [-.05, 1.75, .0], phi: -25, lean: -10, crouch: 0, twist: 6 }],
    [.58, { p: [-.05, .9, .5], phi: 125, lean: 28, crouch: .12, twist: -6 }], [.76, { p: [-.05, .9, .5], phi: 125, lean: 28, crouch: .12, twist: -6 }], [1, { p: [-.08, 1.15, .25], phi: 15, lean: 6, crouch: .02, twist: 0 }]] },
  hammer: { period: .85, tool: 'hammer', grips: { R: .1 }, frames: [
    [0, { p: [-.22, 1.15, .45], phi: 20, lean: 8, crouch: 0, L: [.12, 1.0, .62] }], [.4, { p: [-.22, 1.38, .40], phi: -40, lean: 6, crouch: 0, L: [.12, 1.0, .62] }],
    [.55, { p: [-.2, 1.02, .56], phi: 100, lean: 10, crouch: 0, L: [.12, 1.0, .62] }], [.68, { p: [-.2, 1.02, .56], phi: 100, lean: 10, crouch: 0, L: [.12, 1.0, .62] }], [1, { p: [-.22, 1.15, .45], phi: 20, lean: 8, crouch: 0, L: [.12, 1.0, .62] }]] },
  dig: { period: 2.4, tool: 'shovel', grips: { R: .98, L: .52 }, frames: [
    [0, { p: [-.05, 1.0, .12], phi: 170, lean: 20, crouch: .1, twist: 0 }], [.3, { p: [-.05, .8, .18], phi: 172, lean: 32, crouch: .22, twist: 0 }],
    [.55, { p: [-.05, 1.0, .0], phi: 125, lean: 14, crouch: .1, twist: 0 }], [.75, { p: [-.28, 1.25, .22], phi: 60, lean: 6, crouch: .04, twist: 40 }],
    [.86, { p: [-.28, 1.25, .22], phi: 60, lean: 6, crouch: .04, twist: 40 }], [1, { p: [-.05, 1.0, .12], phi: 170, lean: 20, crouch: .1, twist: 0 }]] },
  sweep: { period: 1.6, tool: 'broom', grips: { R: .12, L: .52 }, frames: [
    [0, { p: [-.1, 1.28, .2], phi: 150, lean: 12, crouch: 0, twist: 6 }], [.5, { p: [-.1, 1.26, .42], phi: 140, lean: 16, crouch: 0, twist: -6 }], [1, { p: [-.1, 1.28, .2], phi: 150, lean: 12, crouch: 0, twist: 6 }]] },
  throw: { period: 2.0, frames: [
    [0, { R: [-.25, 1.1, .15], L: [.3, 1.3, .45], lean: 0, twist: 0 }], [.35, { R: [-.4, 1.5, -.45], L: [.3, 1.3, .45], lean: -8, twist: -30 }],
    [.5, { R: [-.2, 1.7, .55], L: [.25, 1.1, .35], lean: 16, twist: 25 }], [.62, { R: [-.15, 1.3, .8], L: [.25, 1.1, .35], lean: 20, twist: 30 }], [1, { R: [-.25, 1.1, .15], L: [.3, 1.3, .45], lean: 0, twist: 0 }]] },
  carry: { period: 1, tool: 'box', moves: true, frames: [[0, { c: [0, 1.08, .4], lean: -4, crouch: 0 }], [1, { c: [0, 1.08, .4], lean: -4, crouch: 0 }]], sides: true },
  carrylog: { period: 1, tool: 'log', moves: true, frames: [[0, { c: [-.25, 1.5, .05], R: [-.22, 1.64, .2], lean: 0, crouch: 0 }], [1, { c: [-.25, 1.5, .05], R: [-.22, 1.64, .2], lean: 0, crouch: 0 }]], axis: [0, 0, 1] },
  carrytray: { period: 1, tool: 'tray', moves: true, frames: [[0, { c: [0, 1.06, .38], lean: -3, crouch: 0 }], [1, { c: [0, 1.06, .38], lean: -3, crouch: 0 }]], sides: true },
  carrysack: { period: 1, tool: 'sack', moves: true, frames: [[0, { c: [-.18, 1.5, -.16], R: [-.22, 1.64, -.02], lean: 6, crouch: 0 }], [1, { c: [-.18, 1.5, -.16], R: [-.22, 1.64, -.02], lean: 6, crouch: 0 }]] },
  push: { period: 1, moves: true, frames: [[0, { R: [-.22, 1.02, .6], L: [.22, 1.02, .6], lean: 18, crouch: 0 }], [1, { R: [-.22, 1.02, .6], L: [.22, 1.02, .6], lean: 18, crouch: 0 }]] },
  dorong: { period: 1, moves: true, frames: [[0, {}], [1, {}]] }, // pose lengan dan badan dari tokoh.js (menempel pada benda)
  lift: { period: 3.4, tool: 'box', sides: true, frames: [
    [0, { c: [0, .3, .42], lean: 42, crouch: .5 }], [.28, { c: [0, .3, .42], lean: 42, crouch: .5 }], [.62, { c: [0, 1.05, .38], lean: -3, crouch: 0 }], [.86, { c: [0, 1.05, .38], lean: -3, crouch: 0 }], [1, { c: [0, .3, .42], lean: 42, crouch: .5 }]] },
  fish: { period: 4, tool: 'rod', grips: { R: .12, L: .5 }, line: [0, 0, 3.4], frames: [
    [0, { p: [-.12, 1.0, .12], phi: 62, lean: 0, crouch: 0 }], [.55, { p: [-.12, 1.0, .12], phi: 62, lean: 0, crouch: 0 }], [.62, { p: [-.12, 1.04, .1], phi: 45, lean: -3, crouch: 0 }], [.72, { p: [-.12, 1.0, .12], phi: 63, lean: 0, crouch: 0 }], [1, { p: [-.12, 1.0, .12], phi: 62, lean: 0, crouch: 0 }]] },
  torch: { period: 1, tool: 'torch', moves: true, grips: { R: .12 }, frames: [[0, { p: [-.24, 1.12, .3], phi: 14, lean: 0, crouch: 0 }], [1, { p: [-.24, 1.12, .3], phi: 14, lean: 0, crouch: 0 }]] },
  weld: { period: 2.6, tool: 'welder', moves: false, grips: { R: .1 }, frames: [
    [0, { p: [-.16, .98, .5], phi: 128, lean: 20, crouch: .1, twist: 0 }], [.5, { p: [.06, .96, .53], phi: 126, lean: 22, crouch: .12, twist: -4 }], [1, { p: [-.16, .98, .5], phi: 128, lean: 20, crouch: .1, twist: 0 }]] },
  grind: { period: 1.4, tool: 'grinder', grips: { R: .04, L: .17 }, frames: [
    [0, { p: [-.12, .98, .5], phi: 108, lean: 22, crouch: .1, twist: 4 }], [.5, { p: [.12, .96, .5], phi: 108, lean: 22, crouch: .1, twist: -4 }], [1, { p: [-.12, .98, .5], phi: 108, lean: 22, crouch: .1, twist: 4 }]] },
  ouch: { period: .32, frames: [
    [0, { R: [-.12, 1.32, .4], L: [.1, 1.12, .34], lean: 8, twist: 6 }], [.5, { R: [-.18, 1.44, .36], L: [.1, 1.12, .34], lean: 8, twist: -6 }], [1, { R: [-.12, 1.32, .4], L: [.1, 1.12, .34], lean: 8, twist: 6 }]] },
  cheer: { period: .7, frames: [
    [0, { R: [-.42, 1.78, .1], L: [.42, 1.78, .1], crouch: .06, lean: -2, twist: 0 }], [.5, { R: [-.36, 1.9, .05], L: [.36, 1.9, .05], crouch: 0, lean: -4, twist: 0 }], [1, { R: [-.42, 1.78, .1], L: [.42, 1.78, .1], crouch: .06, lean: -2, twist: 0 }]] },
  point: { period: 1.5, frames: [
    [0, { R: [-.25, 1.4, .62], L: [.2, 1.0, .2], lean: 3, twist: -8 }], [.5, { R: [-.22, 1.46, .68], L: [.2, 1.0, .2], lean: 3, twist: -10 }], [1, { R: [-.25, 1.4, .62], L: [.2, 1.0, .2], lean: 3, twist: -8 }]] },
  think: { period: 2.4, frames: [
    [0, { R: [-.07, 1.43, .24], L: [.2, 1.05, .3], lean: 2, twist: 4 }], [.5, { R: [-.07, 1.45, .24], L: [.2, 1.05, .3], lean: 3, twist: -2 }], [1, { R: [-.07, 1.43, .24], L: [.2, 1.05, .3], lean: 2, twist: 4 }]] }, // tangan di dagu, tidak menutupi muka
  clap: { period: .5, frames: [
    [0, { R: [-.05, 1.25, .38], L: [.05, 1.25, .38], lean: 0 }], [.5, { R: [-.3, 1.3, .3], L: [.3, 1.3, .3], lean: 0 }], [1, { R: [-.05, 1.25, .38], L: [.05, 1.25, .38], lean: 0 }]] },
  dance: { period: 1.0, frames: [
    [0, { R: [-.38, 1.62, .15], L: [.36, .95, .2], crouch: .07, twist: 14, lean: 2 }], [.25, { R: [-.4, 1.3, .2], L: [.4, 1.3, .2], crouch: 0, twist: 0, lean: 0 }],
    [.5, { R: [-.36, .95, .2], L: [.38, 1.62, .15], crouch: .07, twist: -14, lean: 2 }], [.75, { R: [-.4, 1.3, .2], L: [.4, 1.3, .2], crouch: 0, twist: 0, lean: 0 }], [1, { R: [-.38, 1.62, .15], L: [.36, .95, .2], crouch: .07, twist: 14, lean: 2 }]] },
  pakai: { period: 1, frames: [[0, {}], [1, {}]] }, raih: { period: 1, frames: [[0, {}], [1, {}]] }, cat: { period: 1, frames: [[0, {}], [1, {}]] }, tuang: { period: 1, frames: [[0, {}], [1, {}]] },
  angkatbahu: { period: 2.2, bahu: 15, telapak: true, frames: [ // siku menempel di rusuk, lengan bawah ke depan, telapak ke atas, bahu naik
    [0, { R: [-.3, 1.04, .22], L: [.3, 1.04, .22], lean: 0, crouch: 0 }], [.3, { R: [-.38, 1.14, .24], L: [.38, 1.14, .24], lean: -3, crouch: 0 }], [.75, { R: [-.38, 1.14, .24], L: [.38, 1.14, .24], lean: -3, crouch: 0 }], [1, { R: [-.3, 1.04, .22], L: [.3, 1.04, .22], lean: 0, crouch: 0 }]] },
  sajikan: { period: 2.6, telapak: true, frames: [ // satu tangan terbuka menunjukkan hasil kerja
    [0, { R: [-.46, 1.14, .32], lean: 2, crouch: 0 }], [.5, { R: [-.52, 1.18, .34], lean: 0, crouch: 0 }], [1, { R: [-.46, 1.14, .32], lean: 2, crouch: 0 }]] },
  lihat: { period: 2.6, frames: [
    [0, { R: [-.22, .78, .3], L: [.22, .78, .3], lean: 24, crouch: .14, twist: 3 }], [.5, { R: [-.22, .76, .32], L: [.22, .76, .32], lean: 30, crouch: .17, twist: -3 }], [1, { R: [-.22, .78, .3], L: [.22, .78, .3], lean: 24, crouch: .14, twist: 3 }]] },
  tolak: { period: 1.1, frames: [
    [0, { R: [.16, 1.34, .36], L: [-.16, 1.2, .38], twist: 7, lean: 0 }], [.5, { R: [.14, 1.36, .37], L: [-.14, 1.22, .39], twist: -7, lean: 0 }], [1, { R: [.16, 1.34, .36], L: [-.16, 1.2, .38], twist: 7, lean: 0 }]] },
  piring: { period: 2.4, tool: 'tray', sides: true, frames: [[0, { c: [0, 1.06, .34], lean: 6, crouch: 0 }], [.5, { c: [0, 1.02, .34], lean: 10, crouch: .02 }], [1, { c: [0, 1.06, .34], lean: 6, crouch: 0 }]] },
  fall: { once: true, period: 1.0, frames: [
    [0, { R: [-.2, 1.0, .1], L: [.2, 1.0, .1], lean: 0, crouch: 0 }], [.5, { R: [-.4, 1.2, .5], L: [.4, 1.2, .5], lean: 12, crouch: .05 }], [1, { R: [-.5, .5, .6], L: [.5, .5, .6], lean: 6, crouch: 0 }]] },
};
export const ACTION_NAMES = Object.keys(ACTIONS);
export const MOVE_ACTIONS = new Set(Object.keys(ACTIONS).filter((k) => ACTIONS[k].moves));

// isi ember tumpah: butiran arang jatuh dari bibir ember ke sasaran (fungsi waktu)
const _cm = new THREE.Matrix4(), _cq = new Q(), _cs = new V();
function curahkan(mot, c, root) {
  let m = mot.curah; if (!m) { m = mot.curah = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#2a2624', flatShading: true }), 90); m.frustumCulled = false; root.add(m); }
  let n = 0; const acak = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const jatuh = Math.sqrt(2 * Math.max(.15, c.dari.y - c.ke.y) / 9.8);
  for (let i = 0; i < 90; i++) {
    const te = c.mulai + i * .012, umur = c.lt - te; if (umur < 0) continue;
    const u = Math.min(1, umur / jatuh), p = c.dari.clone().lerp(c.ke, u); p.y = c.dari.y - (c.dari.y - c.ke.y) * u * u;
    p.x += (acak(i, 1) - .5) * (.06 + .18 * u); p.z += (acak(i, 2) - .5) * (.06 + .12 * u); p.y += (acak(i, 3) - .5) * .03;
    const r = .018 + acak(i, 4) * .022; _cq.setFromEuler(new THREE.Euler(i, i * 2.1 + u * 4, 0)); _cm.compose(root.worldToLocal(p), _cq, _cs.set(r, r * .7, r)); m.setMatrixAt(n++, _cm);
  }
  m.count = n; m.visible = true; m.instanceMatrix.needsUpdate = true;
}

// genggaman: pergelangan mundur dari gagang, telapak diputar supaya gagang melintang di dalamnya, jari menekuk melingkarinya.
// g = { a: arah gagang (kelingking -> ibu jari, dunia), pn: arah hadap telapak (opsional), kuat: 0..1 }
function bingkaiTangan(g, h, lengan) {
  const a = g.a.clone().normalize(); let f, pn = g.pn ? g.pn.clone().addScaledVector(a, -g.pn.dot(a)) : null;
  if (pn && pn.lengthSq() > .04) { pn.normalize(); f = h === 'R' ? pn.clone().cross(a) : a.clone().cross(pn); }
  else { f = lengan.clone().addScaledVector(a, -lengan.dot(a)); if (f.lengthSq() < 1e-4) f.set(0, -1, 0).addScaledVector(a, a.y); f.normalize(); pn = h === 'R' ? a.clone().cross(f) : f.clone().cross(a); }
  return { a, f: f.normalize(), pn };
}
function putarTangan(B, h, hand, F, kuat) {
  const n = (s) => B('Bip01 ' + h + ' ' + s), tengah = n('Finger2'), telunjuk = n('Finger1'), kelingking = n('Finger4') || n('Finger3'); if (!tengah || !telunjuk || !kelingking) return;
  hand.updateWorldMatrix(true, true);
  const p0 = hand.getWorldPosition(new V()), f = tengah.getWorldPosition(new V()).sub(p0).normalize();
  const a = telunjuk.getWorldPosition(new V()).sub(kelingking.getWorldPosition(new V())); a.addScaledVector(f, -a.dot(f)).normalize();
  const basis = (x, y) => new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  const putar = basis(F.f, F.a).multiply(basis(f, a).invert()), dunia = putar.multiply(hand.getWorldQuaternion(new Q()));
  hand.quaternion.copy(hand.parent.getWorldQuaternion(new Q()).invert().multiply(dunia)); hand.updateMatrixWorld(true);
  const poros = F.f.clone().cross(F.pn).normalize(); // memutar jari ke arah telapak
  for (const jari of ['Finger1', 'Finger2', 'Finger3', 'Finger4']) [['', 48], ['1', 62], ['2', 45]].forEach(([r, d]) => { const b = n(jari + r); if (b) rotW(b, poros, rad(d) * kuat); });
  [['', 14], ['1', 22], ['2', 24]].forEach(([r, d]) => { const b = n('Finger0' + r); if (b) rotW(b, poros, rad(d) * kuat); });
}

export class Motion {
  constructor(actor) { this.a = actor; this.tools = {}; this.cur = null; this.lineObj = null; }
  _tool(kind) {
    const a = this.a; let t = this.tools[kind];
    if (!t) { t = this.tools[kind] = makeTool(kind, 1); t.visible = false; a.root.add(t); }
    return t;
  }
  hideAll() { if (this.curah) this.curah.visible = false; if (this.efek) { this.efek.bara.count = 0; this.efek.butir.count = 0; } for (const t of Object.values(this.tools)) t.visible = false; if (this.lineObj) this.lineObj.visible = false; }

  // dipanggil Actor sesudah klip dasar diposekan
  apply(name, lt, spec) {
    const ikut = spec && spec.ikut; const A = ikut ? { frames: [[0, {}], [1, {}]], period: 1 } : ACTIONS[name]; const act = this.a, av = act.avatar; if (!A || !av) { this.hideAll(); return; }
    const B = (n) => av.getBone(n); const pel = B('Bip01 Pelvis');
    const rb = { sp: B('Bip01 Spine'), s1: B('Bip01 Spine1'), s2: B('Bip01 Spine2') };
    const hand = { R: B('Bip01 R Hand'), L: B('Bip01 L Hand') }, fore = { R: B('Bip01 R Forearm'), L: B('Bip01 L Forearm') }, up = { R: B('Bip01 R UpperArm'), L: B('Bip01 L UpperArm') };
    const leg = { R: [B('Bip01 R Thigh'), B('Bip01 R Calf'), B('Bip01 R Foot')], L: [B('Bip01 L Thigh'), B('Bip01 L Calf'), B('Bip01 L Foot')] };
    if (!pel || !rb.sp || !hand.R || !hand.L || !leg.R[2]) return;
    const moving = spec && spec.dist != null && A.moves;
    const root = act.root; root.updateWorldMatrix(true, true);
    const rq = root.getWorldQuaternion(new Q()), rp = root.getWorldPosition(new V()); const s = (act.height || 1.8) / 1.8;
    const W = (p) => new V(p[0], p[1], p[2]).multiplyScalar(s).applyQuaternion(rq).add(rp); // koordinat tokoh -> dunia
    const D = (p) => new V(p[0], p[1], p[2]).applyQuaternion(rq).normalize();
    const up_ = new V(0, 1, 0).applyQuaternion(rq), left_ = new V(1, 0, 0).applyQuaternion(rq), fwd_ = new V(0, 0, 1).applyQuaternion(rq);
    const u = A.once ? clamp(lt / A.period) : ((lt / A.period) % 1 + 1) % 1; const biasa = (t) => kf(A.frames, ((t / A.period) % 1 + 1) % 1); const k = ikut ? { crouch: ikut.crouch, lean: ikut.lean } : A.once ? kf(A.frames, u) : poseFisika(name, A, lt, biasa(lt)); const ramp = ikut ? 1 : smooth(clamp(lt / .3));
    // pose klip untuk blend masuk
    const clipHand = { R: hand.R.getWorldPosition(new V()), L: hand.L.getWorldPosition(new V()) };
    const feet = { R: leg.R[2].getWorldPosition(new V()), L: leg.L[2].getWorldPosition(new V()) }, feetQ = { R: leg.R[2].getWorldQuaternion(new Q()), L: leg.L[2].getWorldQuaternion(new Q()) };
    // --- badan jatuh (khusus fall)
    if (name === 'fall') { const th = lt < .0 ? 0 : (lt < .6 ? Math.pow(lt / .6, 2.1) : 1) * Math.PI / 2 * .97 + (lt >= .6 ? Math.sin(clamp((lt - .6) / .3) * Math.PI) * .05 : 0); act.inner.rotation.x = th; act.inner.position.set(0, .14 * Math.sin(th), .0); act.inner.updateMatrixWorld(true); }
    // --- pinggul turun + kaki dikunci
    const crouch = (k.crouch || 0) * s * ramp;
    if (crouch > 1e-4 && !moving) {
      const pw = pel.getWorldPosition(new V()).add(up_.clone().multiplyScalar(-crouch)); pel.position.copy(pel.parent.worldToLocal(pw)); pel.updateMatrixWorld(true);
      for (const h of ['R', 'L']) { const [th, ca, ft] = leg[h]; const pole = fwd_.clone().add(left_.clone().multiplyScalar(h === 'L' ? .25 : -.25)); ik2(th, ca, ft, feet[h], pole); const pq = ft.parent.getWorldQuaternion(new Q()).invert(); ft.quaternion.copy(pq.multiply(feetQ[h])); ft.updateMatrixWorld(true); }
    }
    // --- membungkuk & memutar badan
    const lean = rad((k.lean || 0) * ramp), twist = rad((k.twist || 0) * ramp);
    if (lean) { rotW(rb.sp, left_, lean * .3); rotW(rb.s1, left_, lean * .35); rotW(rb.s2, left_, lean * .35); }
    if (twist) { rotW(rb.sp, up_, twist * .3); rotW(rb.s1, up_, twist * .35); rotW(rb.s2, up_, twist * .35); }
    if (A.bahu) for (const [h, sd] of [['L', 1], ['R', -1]]) { const b = B('Bip01 ' + h + ' Clavicle'); if (b) rotW(b, fwd_, sd * rad(A.bahu) * ramp); }
    // --- alat + target tangan
    const tgt = { R: null, L: null }; let tool = null, topeng = null;
    if (ikut) {
      tgt.R = ikut.R ? ikut.R.clone() : null; tgt.L = ikut.L ? ikut.L.clone() : null;
      if (ikut.topeng) { // perisai las di tangan kiri, di depan wajah
        const kepala = B('Bip01 Head'); const h = (kepala ? kepala.getWorldPosition(new V()) : rp.clone().add(new V(0, 1.6 * s, 0))).addScaledVector(fwd_, .2 * s).add(up_.clone().multiplyScalar(.03));
        if (ikut.turun && ikut.perisaiTurun) h.lerp(ikut.perisaiTurun.clone().add(up_.clone().multiplyScalar(.17 * s)), ikut.turun);
        topeng = h; tgt.L = h.clone().add(up_.clone().multiplyScalar(-.17 * s));
      }
    } else if (A.tool) {
      tool = this._tool(A.tool); const sc = s; tool.scale.setScalar(sc);
      if (A.grips && k.p) {
        const P = k.p, phi = rad(k.phi || 0), d = [0, Math.cos(phi), Math.sin(phi)]; const Pw = W(P), Dw = D(d);
        tool.userData.pose = { p: Pw, q: new Q().setFromUnitVectors(new V(0, 1, 0), Dw) };
        for (const h of ['R', 'L']) if (A.grips[h] != null) tgt[h] = Pw.clone().add(Dw.clone().multiplyScalar(A.grips[h] * sc));
      } else if (k.c) { // benda dibawa (pusat c)
        const Cw = W(k.c); const qq = A.axis ? new Q().setFromUnitVectors(new V(1, 0, 0), D(A.axis)) : new Q().setFromAxisAngle(new V(0, 1, 0), Math.atan2(fwd_.x, fwd_.z));
        tool.userData.pose = { p: Cw, q: qq };
        const w = (tool.userData.w || .25) * sc; if (A.sides) { tgt.L = Cw.clone().add(left_.clone().multiplyScalar(w)); tgt.R = Cw.clone().add(left_.clone().multiplyScalar(-w)); }
      }
      if (k.L && !tgt.L) tgt.L = W(k.L); if (k.R && !tgt.R) tgt.R = W(k.R);
    } else { if (k.L) tgt.L = W(k.L); if (k.R) tgt.R = W(k.R); }
    // lengan kurang panjang: bahu (clavicle) ikut maju ke sasaran, seperti orang yang menjulurkan tangan, supaya tangan tidak melayang
    const jangkau = (h, pole) => {
      const cl = B('Bip01 ' + h + ' Clavicle'); if (!cl) return;
      for (let i = 0; i < 2; i++) {
        const gap = hand[h].getWorldPosition(new V()).distanceTo(tgt[h]); if (gap < .006) return;
        const c = cl.getWorldPosition(new V()), a = up[h].getWorldPosition(new V()).sub(c), b = tgt[h].clone().sub(c);
        const poros = a.clone().cross(b); if (poros.lengthSq() < 1e-8) return;
        rotW(cl, poros.normalize(), Math.min(a.angleTo(b), rad(i ? 14 : 22), gap / Math.max(.05, a.length()) * 1.2)); ik2(up[h], fore[h], hand[h], tgt[h], pole);
      }
    };
    // blend masuk dari pose klip
    for (const h of ['R', 'L']) if (tgt[h]) tgt[h] = clipHand[h].clone().lerp(tgt[h], ramp);
    for (const h of ['R', 'L']) if (tgt[h]) {
      const sd = h === 'L' ? 1 : -1; const pole = left_.clone().multiplyScalar(sd * (A.telapak ? .25 : .7)).add(up_.clone().multiplyScalar(-1)).add(fwd_.clone().multiplyScalar(-.25)); ik2(up[h], fore[h], hand[h], tgt[h], pole);
      if (!ikut?.genggam?.[h]) jangkau(h, pole);
      let G = ikut?.genggam?.[h]; if (!ikut && A.telapak) G = { a: left_.clone().multiplyScalar(sd), pn: up_.clone(), kuat: .12, mundur: 0 }; if (h === 'L' && topeng) G = { a: up_.clone(), pn: left_.clone().negate(), kuat: 1 };
      if (G) {
        const lengan = hand[h].getWorldPosition(new V()).sub(fore[h].getWorldPosition(new V())).normalize(), F = bingkaiTangan(G, h, lengan);
        tgt[h] = tgt[h].clone().addScaledVector(F.f, -(G.mundur ?? .072) * s).addScaledVector(F.pn, -.026 * s); ik2(up[h], fore[h], hand[h], tgt[h], pole); jangkau(h, pole);
        putarTangan(B, h, hand[h], F, G.kuat ?? 1);
      }
    }
    act._galat = {}; if (ikut) for (const h of ['R', 'L']) if (tgt[h]) act._galat[h] = hand[h].getWorldPosition(new V()).distanceTo(tgt[h]);
    // pasang alat
    this.hideAll();
    if (ikut) {
      const taruh = (kind, pos, q) => { const t = this._tool(kind); t.scale.setScalar(s); t.position.copy(root.worldToLocal(pos.clone())); t.quaternion.copy(rq.clone().invert().multiply(q)); t.visible = true; return t; };
      const qBadan = rq.clone();
      if (topeng) taruh('perisai', topeng, qBadan);
      for (const a of ikut.alat || []) taruh(a.kind, a.pos, a.arah ? new Q().setFromUnitVectors(new V(0, 1, 0), a.arah) : a.quat.clone().multiply(qBadan));
      if (ikut.curah) curahkan(this, ikut.curah, root);
    }
    if (tool && !A.once && k.p) efekTangan(this, name, A, lt, s, biasa);
    if (tool) {
      const pose = tool.userData.pose; if (pose) {
        const gotoRoot = (p) => root.worldToLocal(p.clone());
        const hand0 = clipHand.R; const pw = hand0.clone().lerp(pose.p, ramp);
        tool.position.copy(gotoRoot(pw)); const rqi = rq.clone().invert(); tool.quaternion.copy(rqi.multiply(pose.q)); tool.visible = ramp > .02;
        if (tool.userData.update) tool.userData.update(lt);
        const percik = tool.getObjectByName('percik'); if (percik) percik.visible = false; // diganti percikan balistik
        if (A.line && tool.visible) { this._line(A, tool, rq, rp, s); }
      }
    }
  }
  _line(A, tool, rq, rp, s) {
    if (!this.lineObj) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); this.lineObj = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#eef3f8' })); this.lineObj.frustumCulled = false; this.a.root.add(this.lineObj); }
    const tip = tool.localToWorld(new V(...tool.userData.tip).divideScalar(1)); const end = new V(...A.line).multiplyScalar(s).applyQuaternion(rq).add(rp);
    const l = this.a.root.worldToLocal(tip), e = this.a.root.worldToLocal(end); const arr = this.lineObj.geometry.attributes.position.array; arr.set([l.x, l.y, l.z, e.x, e.y, e.z]); this.lineObj.geometry.attributes.position.needsUpdate = true; this.lineObj.visible = true;
  }
}
