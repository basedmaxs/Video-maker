// Tokoh Microsoft Rocketbox (MIT) lewat library rocketbox-threejs: tubuh semi-realistis, 25 klip gerak,
// 67 bentuk wajah (ekspresi + sinkron bibir). Semua keadaan = fungsi waktu, jadi aman untuk render paralel.
import { THREE } from './mat.js';
import { loadAvatar, AvatarAnimator, loadClipSet, clipSetUrl, clipSkeletonFor, clipInfo } from '../lib/rocketbox.js';
import { clamp, smooth, rad, noise1 } from './util.js';
import { FaceDriver } from './face.js';
import { PS2 } from './mat.js';
import { Motion, ACTIONS, MOVE_ACTIONS } from './motion.js';
import { ps2Material } from './ps2.js';

const ALIAS = { idle: 'idle', breathe: 'idle_breathe', look: 'idle_look_around', yawn: 'yawn', walk: 'walk', stroll: 'stroll', run: 'walk', turn_left: 'turn_left_90', turn_right: 'turn_right_90',
  sit: 'sit_chair_idle', sitdown: 'sit_down_chair', standup: 'stand_up_chair', sit_table: 'sit_table_idle', talk: 'talk', explain: 'talk', listen: 'listen', wave: 'wave',
  phone: 'phone_text', sitphone: 'sit_chair_idle', phone_talk: 'phone_talk', drink: 'drink', newspaper: 'newspaper', read: 'newspaper', knock: 'knock_door', work: 'work_table', type: 'work_table',
  point: 'idle', handsup: 'idle', cheer: 'wave', shock: 'idle', think: 'idle_look_around', hold: 'idle', holdup: 'idle', lie: 'idle', sleep: 'idle', cower: 'idle', shrug: 'idle', jump: 'idle', sneak: 'walk', lean: 'listen', hips: 'idle', crossed: 'idle', salute: 'idle', facepalm: 'idle' };
for (const n of Object.keys(ACTIONS)) ALIAS[n] = 'idle'; // aksi v10 (engine/motion.js) di atas klip idle/walk
export const CLIP_NAMES = Object.keys(ALIAS);
// Karakter yang aslinya memakai kaos oblong berlengan pendek (hasil seleksi visual dari 115 avatar)
export const TEE_SET = new Set(['Male_Adult_09', 'Male_Adult_16', 'Male_Child_02', 'Female_Adult_08', 'Female_Adult_17', 'Female_Party_02', 'Female_Child_01']);
const TEES = ['#3f6fb5', '#c0453b', '#2f8f6b', '#e0b13e', '#7a5ca8', '#3a3d44', '#e9e5dc', '#d9742b', '#2b8c9c', '#d96d8f', '#5b7f3a', '#8a5a3c'];
const hashS = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function boxBlur3(src, W, H, r) { // 3 kali kotak = hampir Gauss; pisah horizontal/vertikal
  let a = Float32Array.from(src), b = new Float32Array(W * H);
  for (let it = 0; it < 3; it++) {
    for (let y = 0; y < H; y++) { let s = 0; const o = y * W; for (let x = -r; x <= r; x++) s += a[o + Math.min(W - 1, Math.max(0, x))]; for (let x = 0; x < W; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(W - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(H - 1, Math.max(0, y)) * W + x]; for (let y = 0; y < H; y++) { a[y * W + x] = s / (2 * r + 1); s += b[Math.min(H - 1, y + r + 1) * W + x] - b[Math.max(0, y - r) * W + x]; } }
  }
  return a;
}

const EXPR = {
  neutral: {}, smile: { MouthSmileLeft: .55, MouthSmileRight: .55 }, happy: { MouthSmileLeft: .85, MouthSmileRight: .85, CheekSquintLeft: .55, CheekSquintRight: .55, EyeSquintLeft: .25, EyeSquintRight: .25 },
  grin: { MouthSmileLeft: 1, MouthSmileRight: 1, CheekSquintLeft: .7, CheekSquintRight: .7, JawOpen: .22, BrowOuterUpLeft: .25, BrowOuterUpRight: .25 },
  cheer: { MouthSmileLeft: 1, MouthSmileRight: 1, CheekSquintLeft: .8, CheekSquintRight: .8, JawOpen: .45, BrowInnerUp: .4, BrowOuterUpLeft: .5, BrowOuterUpRight: .5 },
  shock: { BrowInnerUp: .9, BrowOuterUpLeft: .85, BrowOuterUpRight: .85, EyeWideLeft: .95, EyeWideRight: .95, JawOpen: .5, MouthFunnel: .2 },
  surprised: { BrowInnerUp: .7, BrowOuterUpLeft: .6, BrowOuterUpRight: .6, EyeWideLeft: .6, EyeWideRight: .6, JawOpen: .3, MouthFunnel: .45 },
  scared: { EyeWideLeft: .9, EyeWideRight: .9, BrowInnerUp: 1, MouthStretchLeft: .7, MouthStretchRight: .7, JawOpen: .38, MouthFrownLeft: .3, MouthFrownRight: .3 },
  sad: { BrowInnerUp: .85, MouthFrownLeft: .75, MouthFrownRight: .75, EyeSquintLeft: .2, EyeSquintRight: .2, MouthPucker: .15, MouthLowerDownLeft: .1 },
  angry: { BrowDownLeft: .95, BrowDownRight: .95, NoseSneerLeft: .55, NoseSneerRight: .55, MouthFrownLeft: .35, MouthFrownRight: .35, EyeSquintLeft: .45, EyeSquintRight: .45, MouthPressLeft: .5, MouthPressRight: .5 },
  smug: { MouthSmileLeft: .9, MouthSmileRight: .2, BrowOuterUpLeft: .7, EyeSquintRight: .4, CheekSquintLeft: .3 },
  think: { BrowInnerUp: .4, BrowOuterUpRight: .6, MouthPucker: .35, EyeLookUpLeft: .35, EyeLookUpRight: .35, MouthRight: .3 },
  worry: { BrowInnerUp: .9, MouthFrownLeft: .35, MouthFrownRight: .35, MouthPressLeft: .3, MouthPressRight: .3 },
  determined: { BrowDownLeft: .6, BrowDownRight: .6, MouthPressLeft: .45, MouthPressRight: .45, JawForward: .2 },
  sleep: { EyeBlinkLeft: 1, EyeBlinkRight: 1, MouthClose: .2 }, sleepy: { EyeBlinkLeft: .65, EyeBlinkRight: .65, BrowDownLeft: .2, BrowDownRight: .2 },
};

let clipPromise = {};
const clipSet = (sk) => (clipPromise[sk] ||= loadClipSet(clipSetUrl(sk, '/assets/animations/')));
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export class Actor {
  constructor(avatarId, look = {}) {
    this.id = avatarId; this.look = { scale: 1, ...look }; this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner);
    this.height = 1.78 * this.look.scale; this.head = new THREE.Object3D(); this.root.add(this.head); this.R = { wr: new THREE.Object3D() }; this.L = { wr: new THREE.Object3D() }; this.root.add(this.R.wr, this.L.wr);
    this.seed = (hash(avatarId + (look.seed || '')) % 1000) / 100; this.cur = null; this.held = [];
    this.ready = this._load();
  }
  async _load() {
    // kualitas: 'high' (tekstur 2048) bila berkasnya ada, jatuh ke 'mid' lalu 'low'; paksa dengan cast.lod
    const order = this.look.lod ? [this.look.lod] : ['high', 'mid', 'low']; let av = null, err;
    for (const lod of order) { try { av = await loadAvatar({ id: this.id, lod, baseUrl: '/assets/avatars/' }, { castShadow: true, receiveShadow: true, hair: { alphaTest: .3 } }); this.lod = lod; break; } catch (e) { err = e; } }
    if (!av) throw err; this.avatar = av; try { this._tee(av); } catch (e) { console.warn('kaos polos gagal:', e.message); } this._modernize(av);
    this.inner.add(av.scene); this.inner.scale.setScalar(this.look.scale);
    const sk = clipSkeletonFor(av) ?? (/Female/.test(this.id) ? 'female' : 'male');
    this.clips = await clipSet(sk); this.animator = new AvatarAnimator(av, { fade: 0, inPlace: true }); this._rest = []; av.scene.traverse((b) => { if (b.isBone) this._rest.push([b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]); });
    this.head = av.getBone('Bip01 Head') || this.head; this.R.wr = av.getBone('Bip01 R Hand') || this.R.wr; this.L.wr = av.getBone('Bip01 L Hand') || this.L.wr;
    const bb = new THREE.Box3().setFromObject(av.scene); const h = bb.max.y - bb.min.y; if (h > 1) this.height = h * this.look.scale;
    // peta nama morph -> kunci
    this.mk = {}; for (const k of av.morphs.keys()) { const m = k.match(/^(?:AK|AA_VI)_\d+_(.+)$/); if (m) this.mk[m[1]] = k; }
    this.face = new FaceDriver(this, EXPR);
    if (this.look.tint) av.scene.traverse((o) => { if (o.isMesh && o.material && o.name.match(/body|shirt|top/i)) o.material.color.set(this.look.tint); });
    this.root.userData.person = this; return this;
  }
  // KAOS POLOS: baju di tekstur badan (garis, kerah, kancing, manset, motif) diganti satu warna rata; bayangan lipatan kain dipertahankan.
  // cast: { tee: '#3f6fb5' } warna sendiri · tee: false = baju asli · tanpa tee = warna polos dipilih otomatis dari id tokoh.
  // Pulau UV dipilih dari tulang dominan (badan/lengan) + tinggi + bukan warna kulit, jadi celana, sepatu, kulit, rambut tidak ikut.
  _tee(av) {
    const opt = this.look.tee; if (opt === false || opt === 'off') return;
    if (opt === undefined && !TEE_SET.has(this.id)) return; // bukan karakter kaos: pakaian asli dibiarkan (kecuali cast.tee diisi)
    const col = new THREE.Color(typeof opt === 'string' ? opt : TEES[hashS(this.id) % TEES.length]);
    let body = null; av.scene.traverse((o) => { if (!body && o.isSkinnedMesh && [].concat(o.material).some((m) => /body/i.test(m.name || '') && m.map)) body = o; }); if (!body) return;
    const mat = [].concat(body.material).find((m) => /body/i.test(m.name || '') && m.map), img = mat.map.image; if (!img || !img.width) return;
    const W = img.width, H = img.height, g = body.geometry, uv = g.attributes.uv, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index; if (!uv || !si || !ix) return;
    const bn = body.skeleton.bones.map((b) => b.name), n = pos.count, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, W, H);
    const src = cx.getImageData(0, 0, W, H); const par = new Int32Array(n).map((_, i) => i); const find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
    const T = ix.count / 3; for (let t = 0; t < T; t++) { const a = ix.getX(t * 3), b = ix.getX(t * 3 + 1), c = ix.getX(t * 3 + 2); par[find(b)] = find(a); par[find(c)] = find(a); }
    let miny = 1e9, maxy = -1e9; for (let i = 0; i < n; i++) { const y = pos.getY(i); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
    const dom = new Array(n); for (let i = 0; i < n; i++) { let bj = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bj = si.getComponent(i, k); } } dom[i] = bn[bj] || ''; }
    const isl = new Map(); // akar -> {v, torso, y, r,g,b, tris, t}
    const px = (u, v) => { const x = Math.min(W - 1, Math.max(0, Math.round(u * W))), y = Math.min(H - 1, Math.max(0, Math.round(v * H))); const o = (y * W + x) * 4; return [src.data[o], src.data[o + 1], src.data[o + 2]]; };
    for (let t = 0; t < T; t++) {
      const a = ix.getX(t * 3), b = ix.getX(t * 3 + 1), c = ix.getX(t * 3 + 2), k = find(a); let e = isl.get(k); if (!e) isl.set(k, e = { v: 0, tor: 0, y: 0, r: 0, g: 0, b: 0, tris: [] });
      for (const i of [a, b, c]) { e.v++; if (/Spine|Clavicle|UpperArm|Forearm|Pelvis/.test(dom[i])) e.tor++; e.y += pos.getY(i); }
      const cu = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3, cvv = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3, [r, gg, bb] = px(cu, cvv); e.r += r; e.g += gg; e.b += bb; e.tris.push(t);
    }
    const skin = (r, gg, b) => { const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (r + gg + b) / 765, sat = mx ? (mx - mn) / mx : 0, h = (r - b) > 25 ? (gg - b) / (r - b) : -1; return r >= gg && gg >= b && l > .3 && l < .88 && sat > .12 && sat < .6 && h > .2 && h < .62; };
    const mk = document.createElement('canvas'); mk.width = W; mk.height = H; const mc = mk.getContext('2d', { willReadFrequently: true }); mc.fillStyle = '#fff'; mc.strokeStyle = '#fff'; mc.lineWidth = 2.5; mc.lineJoin = 'round'; let used = 0;
    for (const e of isl.values()) {
      const nt = e.tris.length; const yc = (e.y / e.v - miny) / (maxy - miny); const r = e.r / nt, gg = e.g / nt, b = e.b / nt;
      if (e.tor / e.v < .6 || yc < .55 || nt < 6 || skin(r, gg, b)) continue; used += nt;
      for (const t of e.tris) { mc.beginPath(); for (let k = 0; k < 3; k++) { const i = ix.getX(t * 3 + k); const x = uv.getX(i) * W, y = uv.getY(i) * H; k ? mc.lineTo(x, y) : mc.moveTo(x, y); } mc.closePath(); mc.fill(); mc.stroke(); }
    }
    if (!used) return;
    const M = new Float32Array(W * H), Y = new Float32Array(W * H), md = mc.getImageData(0, 0, W, H).data; for (let i = 0; i < W * H; i++) { M[i] = md[i * 4] > 127 ? 1 : 0; Y[i] = M[i] * (.299 * src.data[i * 4] + .587 * src.data[i * 4 + 1] + .114 * src.data[i * 4 + 2]); }
    const rad = Math.max(8, Math.round(W / 48)), A = boxBlur3(Y, W, H, rad), B = boxBlur3(M, W, H, rad); let sum = 0, cnt = 0; const L = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) if (M[i]) { L[i] = B[i] > 1e-3 ? A[i] / B[i] : 128; sum += L[i]; cnt++; } const mean = sum / cnt || 128, c3 = [col.r, col.g, col.b].map((x) => Math.round(255 * (x <= .0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - .055)));
    const out = cx.createImageData(W, H); out.data.set(src.data);
    for (let i = 0; i < W * H; i++) if (M[i]) { const k = Math.min(1.3, Math.max(.55, L[i] / mean)); out.data[i * 4] = Math.min(255, c3[0] * k); out.data[i * 4 + 1] = Math.min(255, c3[1] * k); out.data[i * 4 + 2] = Math.min(255, c3[2] * k); }
    cx.putImageData(out, 0, 0); const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = mat.map.wrapS; tex.wrapT = mat.map.wrapT; tex.anisotropy = 8;
    const nm = mat.clone(); nm.map = tex; body.material = Array.isArray(body.material) ? body.material.map((m) => (m === mat ? nm : m)) : nm; this.teeColor = '#' + col.getHexString();
  }
  // tampilan modern: PBR penuh (normal + kekasaran), IBL, kulit hangat (pantulan bawah permukaan palsu), rambut/bulu mata bertepi halus, mata mengilap
  _modernize(av) {
    this.mats = [];
    av.scene.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; o.receiveShadow = true; o.castShadow = true;
      for (const m of [].concat(o.material)) {
        if (!m || this.mats.includes(m)) continue; this.mats.push(m);
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (m[k]) m[k].anisotropy = 8;
        const nm = (m.name || '').toLowerCase();
        if (m.transparent || /opacity|hair|lash/.test(nm)) { m.alphaTest = .32; m.transparent = false; m.depthWrite = true; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.roughness = Math.max(.55, m.roughness ?? .6); m.userData.hair = true; }
        else if (/head|body|skin/.test(nm) && m.map) { m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = .075; m.userData.skin = true; m.roughness = Math.min(1, (m.roughness ?? .6) * 1.05); }
        if (/eye/.test(nm)) { m.roughness = .12; }
        m.envMapIntensity = m.userData.hair ? .55 : m.userData.skin ? .62 : .75; m.needsUpdate = true;
        if (PS2.on) ps2Material(m);
      } });
  }
  setEnv(tex) { if (PS2.on) return; if (!this.mats || this.envTex === tex) return; this.envTex = tex; for (const m of this.mats) { m.envMap = tex; m.needsUpdate = true; } }
  _morph(name, w) { const k = this.mk[name]; if (k && w > 0.001) this.avatar.setMorph(k, Math.min(1, w)); }
  // mixer three.js tidak menulis ulang nilai yang sama dengan panggilan sebelumnya, padahal tulang baru saja dikembalikan ke pose diam
  // (terjadi saat satu bingkai diposekan dua kali atau jalurnya konstan): tulis semua jalur klip langsung, hasilnya hanya bergantung pada waktu
  _tulisPose(clip, t) {
    let jalur = (this._jalurKlip ||= new Map()).get(clip);
    if (!jalur) {
      const root = this.animator.root; jalur = [];
      for (const tr of this.animator.bind(clip, true).tracks) {
        const u = THREE.PropertyBinding.parseTrackName(tr.name), node = u.nodeName ? THREE.PropertyBinding.findNode(root, u.nodeName) : root;
        if (node && u.propertyIndex === undefined && node[u.propertyName]?.fromArray) jalur.push([node, u.propertyName, tr.createInterpolant()]);
      }
      this._jalurKlip.set(clip, jalur);
    }
    for (const [node, sifat, ip] of jalur) node[sifat].fromArray(ip.evaluate(t));
  }
  apply(t, spec = {}) {
    if (!this.avatar) return;
    const segs = spec.segs || [{ at: 0, clip: spec.clip || 'idle', face: spec.face }];
    let i = 0; while (i + 1 < segs.length && segs[i + 1].at <= t) i++;
    const cur = segs[i]; const name = cur.clip || 'idle'; let rb = ALIAS[name] || name; if (MOVE_ACTIONS.has(name) && spec.dist != null) rb = 'walk';
    const clip = this.clips.clipFor(rb, this.avatar) || this.clips.clipFor('idle', this.avatar);
    const info = clipInfo(clip) || {}; const dur = clip.duration;
    if (this.cur !== clip) { this.animator.play(clip, { inPlace: true, fade: 0, loop: info.loop !== false, restart: true }); this.cur = clip; this.action = this.animator.current; }
    const spd = (name === 'run' ? 2.1 : name === 'sneak' ? .7 : 1) * (cur.speed || 1);
    let tc;
    if (info.rootMotion === 'xy' && spec.dist != null && info.speed) tc = spec.dist / (info.speed * (name === 'run' ? 2.1 : 1)) ; else tc = Math.max(0, t - cur.at) * spd + (info.loop !== false ? this.seed : 0);
    this.action.time = info.loop !== false ? ((tc % dur) + dur) % dur : Math.min(dur - 1e-3, tc);
    // semua tulang kembali ke pose diam sebelum klip dipasang: tulang yang tidak punya jalur di klip tidak ditimpa mixer, sehingga koreksi motion.js (crouch, lean, twist, IK) akan menumpuk antar bingkai (tokoh perlahan tenggelam saat video dirender berurutan)
    for (const [b, p, q, sc] of this._rest) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(sc); }
    this.animator.update(0); this._tulisPose(clip, this.action.time);
    this._spec = spec; this._overlay(name, t - cur.at, cur);
    if (spec.coba) return; // percobaan jangkauan (tokoh.js): badan saja, wajah dipasang di panggilan terakhir
    // wajah hidup (engine/face.js): ekspresi meluruh antar-segmen, kedip acak, lip-sync ejaan, alis/anggukan pada kata penting
    this.face.snapshot();
    const fCur = cur.face || spec.face || 'neutral', fPrev = i > 0 ? (segs[i - 1].face || spec.face || 'neutral') : fCur;
    this.face.update(t, spec, fPrev, fCur, i > 0 ? smooth(clamp((t - cur.at) / .3)) : 1);
  }
  // dipanggil sutradara setelah posisi kamera diketahui: tatapan mata + kepala menoleh/mengangguk
  postFace(camPos, peers) { if (this.face && this.avatar) { try { this.face.gaze(camPos, peers); } catch (e) { if (!this._fw) { this._fw = 1; console.warn('tatapan gagal:', e.message); } } } }
  // gerak tambahan di atas klip (frame-pure): menunjuk, tangan ke atas, kaget, berbaring
  _overlay(name, lt, seg) {
    const av = this.avatar, B = (n) => av.getBone(n); const q = new THREE.Quaternion(), e = new THREE.Euler();
    const rot = (bone, x = 0, y = 0, z = 0) => { const b = B(bone); if (!b) return; e.set(rad(x), rad(y), rad(z), 'XYZ'); q.setFromEuler(e); b.quaternion.multiply(q); };
    const k = smooth(clamp(lt / .25));
    this.inner.rotation.set(0, 0, 0); this.inner.position.set(0, 0, 0);
    if (name === 'point') { rot('Bip01 R UpperArm', 0, -62 * k, -10 * k); rot('Bip01 R Forearm', 0, -8 * k, 0); }
    else if (name === 'handsup' || name === 'cheer') { const w = name === 'cheer' ? Math.sin(lt * 9) * 6 : 0; rot('Bip01 R UpperArm', 0, -150 * k + w, 0); rot('Bip01 L UpperArm', 0, 150 * k - w, 0); }
    else if (name === 'lie' || name === 'sleep') { this.inner.rotation.x = -Math.PI / 2 * k; this.inner.position.set(0, .22 * k, .0); }
    else if (name === 'jump') { this.inner.position.y = Math.abs(Math.sin(lt * 6)) * .35; }
    else if (name === 'shock') { rot('Bip01 Spine1', 0, 0, -10 * k); this.inner.position.z = -.12 * k; }
    if (!this.motion) this.motion = new Motion(this);
    if (ACTIONS[name]) this.motion.apply(name, lt, this._spec || {}); else this.motion.hideAll();
  }
  hold(side, obj, off = [0, 0, 0], rot = [0, 0, 0], aim) { const b = side === 'L' ? this.L.wr : this.R.wr; b.add(obj); obj.position.set(...off); obj.rotation.set(...rot); this.held.push(obj); if (aim) { obj.userData.aim = aim; obj.userData.side = side; } }
  releaseAll() { this.held.forEach((o) => o.parent && o.parent.remove(o)); this.held = []; }
  // benda di tangan diarahkan dari ruang dunia: layar menghadap kepala ('face') atau kamera ('camera'); sama untuk semua rangka
  aimHeld(camPos) {
    if (!this.avatar) return; const V = THREE.Vector3;
    for (const o of this.held) { const aim = o.userData.aim; if (!aim) continue;
      const hand = o.userData.side === 'L' ? this.L.wr : this.R.wr; hand.updateWorldMatrix(true, false);
      const wp = hand.getWorldPosition(new V()); const fb = this.avatar.getBone(o.userData.side === 'L' ? 'Bip01 L Finger2' : 'Bip01 R Finger2'); const pc = fb ? wp.clone().lerp(fb.getWorldPosition(new V()), .75) : wp;
      const target = aim === 'camera' ? camPos : this.head.getWorldPosition(new V()).add(new V(0, .02, 0));
      const n = target.clone().sub(pc).normalize(); const up = new V(0, 1, 0); const l = up.clone().addScaledVector(n, -up.dot(n)); if (l.lengthSq() < 1e-4) l.set(0, 0, 1); l.normalize();
      const x = new V().crossVectors(n, l).normalize(); const m = new THREE.Matrix4().makeBasis(x, n, l); const q = new THREE.Quaternion().setFromRotationMatrix(m);
      const pq = hand.getWorldQuaternion(new THREE.Quaternion()); o.quaternion.copy(pq.invert().multiply(q));
      o.position.copy(hand.worldToLocal(pc.clone().addScaledVector(n, .015)));
    }
  }
}
