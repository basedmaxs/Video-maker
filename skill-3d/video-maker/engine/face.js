// WAJAH HIDUP (v6): kedip acak, lip-sync berbasis ejaan Indonesia (visem Oculus), ekspresi yang meluruh halus,
// alis & anggukan pada kata penting, tatapan (ke lawan bicara / kamera + lirikan + sakadik), gerak kepala saat bicara/mendengar.
// Semua murni fungsi waktu t (aman untuk seek / render paralel). Rocketbox punya 15 visem (AA_VI_*) + 52 bentuk ARKit (AK_*).
import * as THREE from 'three';
import { clamp, smooth, rad } from './util.js';

const hh = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
const bump = (x) => (Math.abs(x) < 1 ? (1 + Math.cos(Math.PI * x)) / 2 : 0); // jendela cos² -1..1
const lerp = (a, b, k) => a + (b - a) * k;

// ---------- ejaan Indonesia -> unit visem ----------
// v = nama visem, w = bobot durasi, j = bukaan rahang, a = kekuatan bentuk
const VOW = { a: { v: 'aa', j: .36, a: .72 }, e: { v: 'E', j: .26, a: .65 }, i: { v: 'I', j: .14, a: .6 }, o: { v: 'O', j: .24, a: .8 }, u: { v: 'U', j: .16, a: .85 } };
const CON = {
  b: { v: 'PP', j: 0, a: 1, w: .6 }, p: { v: 'PP', j: 0, a: 1, w: .6 }, m: { v: 'PP', j: 0, a: .9, w: .6 },
  f: { v: 'FF', j: .05, a: .9, w: .6 }, v: { v: 'FF', j: .05, a: .9, w: .6 },
  d: { v: 'DD', j: .1, a: .7, w: .5 }, t: { v: 'DD', j: .1, a: .7, w: .5 }, l: { v: 'nn', j: .12, a: .6, w: .5 }, n: { v: 'nn', j: .1, a: .6, w: .5 },
  k: { v: 'KK', j: .12, a: .6, w: .5 }, g: { v: 'KK', j: .12, a: .6, w: .5 }, h: { v: 'KK', j: .12, a: .35, w: .45 }, q: { v: 'KK', j: .1, a: .6, w: .5 }, x: { v: 'SS', j: .08, a: .7, w: .5 },
  s: { v: 'SS', j: .06, a: .8, w: .55 }, z: { v: 'SS', j: .06, a: .8, w: .55 }, c: { v: 'CH', j: .08, a: .8, w: .55 }, j: { v: 'CH', j: .08, a: .8, w: .55 },
  r: { v: 'RR', j: .12, a: .7, w: .45 }, w: { v: 'U', j: .08, a: .7, w: .4 }, y: { v: 'I', j: .08, a: .6, w: .4 },
};
const DIG = { v: 'aa', j: .3, a: .6, w: 1 };
function phonemes(word) {
  const s = (word || '').toLowerCase().replace(/[^a-z0-9]/g, ''); const out = []; let i = 0;
  while (i < s.length) {
    const c = s[i], d = s.slice(i, i + 2);
    if (d === 'ng') { out.push({ ...CON.k, w: .5 }); i += 2; if (s[i] === 'g') i++; continue; }
    if (d === 'ny') { out.push({ ...CON.n, w: .55 }); i += 2; continue; }
    if (d === 'sy') { out.push({ ...CON.c, w: .55 }); i += 2; continue; }
    if (d === 'kh') { out.push({ ...CON.k, w: .5 }); i += 2; continue; }
    if (VOW[c]) out.push({ ...VOW[c], w: 1.1 });
    else if (CON[c]) out.push({ ...CON[c] });
    else if (/[0-9]/.test(c)) out.push({ ...DIG });
    i++;
  }
  if (!out.length) return out;
  // vokal terakhir sedikit lebih panjang, vokal pertama sedikit lebih kuat
  for (let k = out.length - 1; k >= 0; k--) if (out[k].w > 1) { out[k] = { ...out[k], w: out[k].w + .3 }; break; }
  return out;
}
const phCache = new Map();
const phOf = (w) => { let p = phCache.get(w); if (!p) { p = phonemes(w); phCache.set(w, p); } return p; };

export class FaceDriver {
  constructor(actor, EXPR) { this.a = actor; this.EXPR = EXPR; this.W = {}; this.seed = actor.seed || 0; this.hq = null; }

  add(name, w) { if (w > 0.0005) this.W[name] = (this.W[name] || 0) + w; }
  flush() { const a = this.a, av = a.avatar; av.resetMorphs(); for (const [n, w] of Object.entries(this.W)) { const k = a.mk[n]; if (k) av.setMorph(k, Math.min(1, w)); } }

  // ---- bagian 1: ekspresi + kedip + mulut + alis (dipanggil dari Actor.apply) ----
  update(t, spec, faceA, faceB, kBlend) {
    this.W = {}; const E = this.EXPR; const A = E[faceA] || E.neutral, B = E[faceB] || E.neutral;
    this.t = t; this.spec = spec;
    const words = spec.talkWords || null;
    const talking = !!(words && words.some((w) => t >= w.s - .05 && t <= w.e + .05)) || !!(!words && spec.talk && spec.talk.some(([a, b]) => t >= a && t <= b));
    this.talking = talking;
    // ekspresi (meluruh antar-segmen); saat bicara bukaan mulut ekspresi dikurangi agar tidak bertabrakan dengan lip-sync
    const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
    for (const k of keys) { let v = lerp(A[k] || 0, B[k] || 0, kBlend); if (talking && (k === 'JawOpen' || k === 'MouthFunnel')) v *= .35; this.add(k, v); }
    const exOpen = (this.W.EyeBlinkLeft || 0) > .9;
    // napas wajah: variasi mikro lambat supaya wajah tidak membeku
    const n1 = Math.sin(t * .9 + this.seed * 3) * .5 + .5, n2 = Math.sin(t * 1.3 + this.seed * 7 + 1) * .5 + .5;
    this.add('BrowInnerUp', .05 * n1); this.add('BrowOuterUpLeft', .04 * n2); this.add('BrowOuterUpRight', .04 * (1 - n2)); this.add('MouthSmileLeft', .04 * n2); this.add('MouthSmileRight', .04 * n1);
    // kedip
    if (!exOpen) { const b = this.blink(t); this.add('EyeBlinkLeft', b); this.add('EyeBlinkRight', b * .98); }
    // bicara
    this.emph = 0; this.nod = 0;
    if (words) { this.lip(t, words); this.emphasis(t, words); }
    else if (talking) { const o = .3 + .3 * Math.sin(t * 17 + this.seed) * Math.sin(t * 5.1); this.add('JawOpen', o); this.add('aa', o * .6); }
    // mendengarkan: alis naik tipis, senyum tipis, kedip lebih sering sudah tercakup
    if (spec.listen && !talking) { const p = Math.sin(t * .7 + this.seed) * .5 + .5; this.add('BrowInnerUp', .12 * p); this.add('MouthSmileLeft', .08); this.add('MouthSmileRight', .08); }
    this.flush();
  }

  // kedip: tiap slot 2.6 dtk punya kedip (85%) pada posisi acak; 22% kedip ganda; menutup cepat, membuka lebih lambat
  blink(t) {
    const S = 2.6, tt = t + this.seed * 1.7; let v = 0;
    for (let n = Math.floor(tt / S) - 1; n <= Math.floor(tt / S); n++) {
      if (hh(n, this.seed) > .85) continue; const t0 = n * S + hh(n, this.seed + 5) * (S - .5); const dbl = hh(n, this.seed + 9) < .22;
      for (let q = 0; q < (dbl ? 2 : 1); q++) { const x = tt - (t0 + q * .3); if (x < 0 || x > .2) continue; v = Math.max(v, x < .06 ? x / .06 : 1 - (x - .06) / .14); }
    }
    return smooth(clamp(v));
  }

  // lip-sync: tiap kata dipecah jadi unit ejaan; unit saling tumpang (koartikulasi) dengan jendela cos²
  lip(t, words) {
    let wi = -1; for (let i = 0; i < words.length; i++) { const w = words[i]; if (t >= w.s - .06 && t <= w.e + .08) { wi = i; break; } }
    if (wi < 0) { if (this.talkingSoon(t, words)) this.add('MouthClose', .05); return; }
    const w = words[wi], ph = phOf(w.w); if (!ph.length) return;
    const s0 = w.s - .02, e0 = w.e + .03, span = Math.max(.08, e0 - s0), tot = ph.reduce((a, p) => a + p.w, 0);
    let c = s0; const vis = {}; let jaw = 0, round = 0;
    const energy = clamp(.7 + Math.min(.35, ph.length * .04) + this.emphOf(wi, words) * .2, .6, 1.1);
    for (const p of ph) {
      const d = p.w / tot * span, ctr = c + d / 2; c += d;
      const x = (t - ctr) / (d * .5 * 1.7); const k = bump(x); if (k <= 0) continue;
      vis[p.v] = Math.max(vis[p.v] || 0, k * p.a * energy); jaw = Math.max(jaw, k * p.j * energy);
      if (p.v === 'O' || p.v === 'U') round = Math.max(round, k * .35);
      if (p.v === 'PP') jaw *= .3;
    }
    // bila ada selubung suara asli (env.json): amplitudo mulut mengikuti suku kata sebenarnya; mulut menutup pada lembah suara
    let k = 1; const ea = this.spec && this.spec.envAt; if (ea) { const e = clamp(ea(t) / .55); k = .12 + .95 * Math.pow(e, .8); }
    for (const [n, v] of Object.entries(vis)) this.add(n, v * k);
    this.add('JawOpen', Math.min(.45, jaw * .9 * k + .02)); this.add('MouthFunnel', round * .5);
    if (vis.PP > .5) this.add('MouthClose', vis.PP * .45);
  }
  talkingSoon(t, words) { return words.some((w) => Math.abs(t - w.s) < .5 || Math.abs(t - w.e) < .5); }

  emphOf(i, words) {
    const w = words[i]; const len = (w.w || '').length; const gap = i === 0 ? 1 : words[i].s - words[i - 1].e;
    return (i === 0 || gap > .28 ? .8 : 0) + (len >= 7 ? .7 : 0) + (hh(i, this.seed + 3) < .26 ? .6 : 0);
  }
  // alis naik + anggukan kepala pada kata penting
  emphasis(t, words) {
    let brow = 0, nod = 0;
    for (let i = 0; i < words.length; i++) {
      const w = words[i]; const x = t - w.s; if (x < -.05 || x > .7) continue; const em = clamp(this.emphOf(i, words)); if (em <= 0) continue;
      const env = x < .08 ? clamp((x + .05) / .13) : Math.exp(-(x - .08) * 4.5);
      brow = Math.max(brow, em * env); nod = Math.max(nod, em * (x < .05 ? 0 : Math.sin(clamp((x - .05) / .45) * Math.PI)));
    }
    this.add('BrowInnerUp', brow * .3); this.add('BrowOuterUpLeft', brow * .3); this.add('BrowOuterUpRight', brow * .3);
    this.emph = brow; this.nod = nod;
  }

  // ---- bagian 2: tatapan + kepala (dipanggil setelah kamera diketahui) ----
  // peers: Map id->Actor; camPos: THREE.Vector3; spec.look: 'camera' | id | [x,y,z] | false
  gaze(camPos, peers) {
    const a = this.a, av = a.avatar, t = this.t, spec = this.spec || {}; if (!av || t == null) return;
    const head = a.headBone || (a.headBone = av.getBone('Bip01 Head')), neck = a.neckBone || (a.neckBone = av.getBone('Bip01 Neck'));
    if (!head) return;
    if (spec.look === false || spec.look === 'off') return;
    const V = THREE.Vector3, Q = THREE.Quaternion;
    a.root.updateWorldMatrix(true, true); const rq = a.root.getWorldQuaternion(new Q()), riq = rq.clone().invert();
    const hp = head.getWorldPosition(new V()); hp.y += .06;
    // sasaran dasar
    let tgt = null, kind = 'camera';
    const look = spec.look;
    if (Array.isArray(look)) { tgt = new V(...look); kind = 'point'; }
    else if (look && look !== 'camera' && peers && peers.get(look)) { tgt = peers.get(look).root.getWorldPosition(new V()).add(new V(0, peers.get(look).height * .9, 0)); kind = 'peer'; }
    else if (!look && peers) {
      let best = 1e9; for (const [id, p] of peers) { if (p === a || !p.avatar) continue; const pp = p.root.getWorldPosition(new V()).add(new V(0, p.height * .9, 0)); const dl = pp.clone().sub(hp).applyQuaternion(riq); const d = dl.length(); if (d < 5.5 && dl.z > 0 && d < best) { best = d; tgt = pp; kind = 'peer'; } }
    }
    if (!tgt) { tgt = camPos; kind = 'camera'; }
    const dl = tgt.clone().sub(hp).applyQuaternion(riq); // x kiri tokoh, y atas, z depan
    let yaw = Math.atan2(dl.x, dl.z), pitch = -Math.atan2(dl.y, Math.hypot(dl.x, dl.z));
    // bobot: tidak memaksa menoleh bila sasaran di belakang
    const ay = Math.abs(yaw); const wgt = (this.talking ? 1 : .8) * (1 - smooth(clamp((ay - rad(65)) / rad(35))));
    yaw *= wgt; pitch *= wgt;
    // lirikan acak (slot 3.4 dtk) + sakadik kecil
    const S = 3.4, tt = t + this.seed; const n = Math.floor(tt / S), r = hh(n, this.seed + 21);
    let gy = 0, gp = 0;
    if (r < (this.talking ? .6 : .4)) { const st = hh(n, this.seed + 22) * (S - 1.4), du = .5 + hh(n, this.seed + 23) * .8, x = tt - n * S - st; const env = x < 0 || x > du ? 0 : smooth(clamp(x / .14)) * smooth(clamp((du - x) / .18)); const sg = hh(n, this.seed + 24) < .5 ? -1 : 1; gy = env * sg * rad(14 + hh(n, this.seed + 25) * 14); gp = env * rad(this.talking ? -8 : 10); }
    const sn = Math.floor(tt / .55); const sac = smooth(clamp((tt - sn * .55) / .05)); const sy = lerp(hh(sn - 1, this.seed + 31) - .5, hh(sn, this.seed + 31) - .5, sac) * rad(3.2), sp = lerp(hh(sn - 1, this.seed + 32) - .5, hh(sn, this.seed + 32) - .5, sac) * rad(2);
    let eyeYaw = yaw + gy + sy, eyePitch = pitch + gp + sp;
    // kepala mengikuti sebagian; sisanya mata
    const amp = this.talking ? 1 : (spec.listen ? .7 : .45);
    const swayY = (Math.sin(t * .8 + this.seed * 2) * .6 + Math.sin(t * 1.9 + this.seed) * .4) * rad(2.4) * amp, swayP = Math.sin(t * 1.1 + this.seed * 4) * rad(1.6) * amp, swayR = Math.sin(t * .6 + this.seed * 5) * rad(2) * amp;
    // anggukan: pembicara pada kata penting; pendengar tiap ±2.8 dtk
    let nod = this.nod * rad(6.5);
    if (spec.listen && !this.talking) { const tl = (t + this.seed * 2) % 2.8; nod = Math.sin(clamp(tl / .5) * Math.PI) * rad(4.5) * (hh(Math.floor((t + this.seed * 2) / 2.8), this.seed) < .7 ? 1 : 0); }
    const headYaw = clamp((yaw + gy * .35) * .55 + swayY, -rad(45), rad(45)), headPitch = clamp((pitch + gp * .3) * .5 + swayP + nod, -rad(20), rad(24));
    this.pose(head, neck, headYaw, headPitch, swayR, rq);
    // mata: sisa sudut yang belum diambil kepala
    const ry = clamp(eyeYaw - headYaw, -rad(26), rad(26)) / rad(26), rp = clamp(eyePitch - headPitch, -rad(20), rad(20)) / rad(20);
    this.eye(ry, rp);
  }
  eye(ry, rp) {
    // yaw positif = ke kiri tokoh: mata kiri "keluar", mata kanan "masuk"
    const A = (n, w) => { this.add(n, w); };
    if (ry > 0) { A('EyeLookOutLeft', ry); A('EyeLookInRight', ry); } else { A('EyeLookInLeft', -ry); A('EyeLookOutRight', -ry); }
    if (rp > 0) { A('EyeLookDownLeft', rp * .8); A('EyeLookDownRight', rp * .8); } else { A('EyeLookUpLeft', -rp); A('EyeLookUpRight', -rp); }
    this.flush();
  }
  // rotasi kepala/leher pada sumbu dunia (sumbu tulang Rocketbox tidak seragam): yaw di sumbu atas, pitch di sumbu kiri tokoh, roll di sumbu depan
  pose(head, neck, yaw, pitch, roll, rq) {
    const V = THREE.Vector3, Q = THREE.Quaternion; const up = new V(0, 1, 0).applyQuaternion(rq), left = new V(1, 0, 0).applyQuaternion(rq), fwd = new V(0, 0, 1).applyQuaternion(rq);
    const dq = (k) => new Q().setFromAxisAngle(up, yaw * k).multiply(new Q().setFromAxisAngle(left, pitch * k)).multiply(new Q().setFromAxisAngle(fwd, roll * k));
    const apply = (b, base, k) => { if (!b || !b.parent) return; b.parent.updateWorldMatrix(true, false); const pq = b.parent.getWorldQuaternion(new Q()); const wq = pq.clone().multiply(base); const nq = dq(k).multiply(wq); b.quaternion.copy(pq.invert().multiply(nq)); };
    // leher 35%, kepala 65% (neck dulu agar world matrix kepala ikut)
    if (neck) { apply(neck, this.nq, .35); }
    apply(head, this.hq, .65);
  }
  // simpan pose dasar dari klip (dipanggil tepat setelah animator.update)
  snapshot() { const a = this.a, av = a.avatar; const head = a.headBone || (a.headBone = av.getBone('Bip01 Head')), neck = a.neckBone || (a.neckBone = av.getBone('Bip01 Neck')); if (head) this.hq = head.quaternion.clone(); if (neck) this.nq = neck.quaternion.clone(); }
}
