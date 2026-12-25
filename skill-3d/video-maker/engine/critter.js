// Hewan Rocketbox (MIT) berangka: 25 model (anjing, kuda, sapi, babi, domba, kambing, unta, rusa, keledai, ayam, bebek, angsa, burung pipit).
// Gerak dibuat dari kode (berjalan diagonal, lari, makan, patuk, kepak sayap, ekor, telinga). Semua keadaan = fungsi waktu/jarak, jadi aman untuk render paralel.
// Antarmuka sama dengan Actor, jadi W.cast / act / cam / do berlaku seperti pada manusia.
import { THREE } from './mat.js';
import { GLTFLoader } from '../lib/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../lib/addons/utils/SkeletonUtils.js';
import { clamp, smooth } from './util.js';

const loader = new GLTFLoader(); const cache = new Map();
const load = (url) => { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); };
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export const ANIMAL_IDS = ['Bird_Chicken_Brown_01', 'Bird_Chicken_White_01', 'Bird_Duck_Female_01', 'Bird_Duck_Male_01', 'Bird_Goose_Grey_01', 'Bird_Goose_White_01', 'Bird_Rooster_Brown_01', 'Bird_Sparrow_01',
  'Bull_Brown_01', 'Camel_OneHump_01', 'Camel_TwoHump_01', 'Cow_Black_01', 'Cow_Brown_01', 'Deer_Roe_Tabby_01', 'Dog_Beagle_01', 'Dog_GermanShepard_01', 'Donkey_Grey_01', 'Goat_Brown_01', 'Goat_White_01',
  'Horse_Brown_01', 'Horse_Brown_Saddle_01', 'Horse_LightBrown_01', 'Horse_LightBrown_Saddle_01', 'Pig_Pink_01', 'Sheep_White_01'];
// nama pendek -> id berkas (mis. 'dog' -> Dog_Beagle_01)
const SHORT = { chicken: 'Bird_Chicken_Brown_01', hen: 'Bird_Chicken_White_01', rooster: 'Bird_Rooster_Brown_01', duck: 'Bird_Duck_Male_01', duckf: 'Bird_Duck_Female_01', goose: 'Bird_Goose_White_01', sparrow: 'Bird_Sparrow_01', bird: 'Bird_Sparrow_01',
  bull: 'Bull_Brown_01', camel: 'Camel_TwoHump_01', dromedary: 'Camel_OneHump_01', cow: 'Cow_Black_01', deer: 'Deer_Roe_Tabby_01', dog: 'Dog_Beagle_01', shepherd: 'Dog_GermanShepard_01', donkey: 'Donkey_Grey_01', goat: 'Goat_White_01',
  horse: 'Horse_Brown_01', saddlehorse: 'Horse_Brown_Saddle_01', pig: 'Pig_Pink_01', sheep: 'Sheep_White_01' };
export const animalId = (n) => SHORT[n] || n;

// three.js mengganti spasi nama simpul dengan '_': 'beagle_L_Thigh' -> 'L Thigh', 'beagle_Xtra_Mouth' -> 'Xtra Mouth'
const BASES = { bone: (n) => n.replace(/^[A-Za-z0-9]+[ _](?=(Pelvis|Spine|Neck|Head|Ear|Tail|Mouth|Xtra|[LR][ _]))/, '').replace(/_/g, ' ') };
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const ALIAS = { idle: 'idle', stand: 'idle', breathe: 'idle', walk: 'walk', stroll: 'walk', run: 'run', trot: 'run', eat: 'eat', graze: 'eat', peck: 'peck', wag: 'wag', look: 'look', flap: 'flap', fly: 'flap', sniff: 'eat', sit: 'idle', talk: 'idle', cheer: 'wag', wave: 'wag', shock: 'idle' };
export const CRITTER_CLIPS = Object.keys(ALIAS);

export class Critter {
  constructor(animal, look = {}) {
    this.id = animalId(animal); this.userScale = look.scale || 1; this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner);
    this.look = { ...look, scale: 1 }; this.bird = /^Bird_/.test(this.id); this.height = 1; this.seed = (hash(this.id + (look.seed || '')) % 1000) / 100;
    this.head = new THREE.Object3D(); this.root.add(this.head); this.R = { wr: this.head }; this.L = { wr: this.head }; this.held = []; this.cur = null;
    this.ready = this._load();
  }
  async _load() {
    const g = await load('/assets/animals/' + this.id + '.glb'); const scene = cloneSkinned(g.scene); this.inner.add(scene); this.inner.scale.setScalar(this.userScale); this.model = scene;
    this.bones = new Map(); this.order = []; this.mats = [];
    scene.traverse((o) => {
      if (o.isBone) { const k = BASES.bone(o.name.replace(/^MESH_.*/, '')); this.bones.set(k, o); this.order.push(o); o.userData.rest = o.quaternion.clone(); o.userData.restP = o.position.clone(); }
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; for (const m of [].concat(o.material)) { if (m.map) m.map.anisotropy = 8; m.roughness = .78; m.metalness = 0; m.envMapIntensity = .6; m.needsUpdate = true; this.mats.push(m); } }
    });
    scene.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(scene), sz = bb.getSize(new THREE.Vector3());
    this.len = Math.max(sz.x, sz.z); this.size = sz; this.height = sz.y * this.userScale; this.midY = sz.y * .5 * this.userScale; this.camSize = Math.max(sz.y, this.len * 1.05) * this.userScale;
    // ukuran kepala untuk kamera (part:'head'): sebanding dengan badan
    this.look.scale = clamp(this.len * this.userScale / 1.3, .1, 1.4);
    const hb = this.bones.get('Head'); if (hb) { this.head = hb; } const mb = this.bones.get('Xtra Mouth') || this.bones.get('Mouth') || hb; this.R.wr = this.L.wr = mb || this.head;
    this.stride = this.bird ? this.len * 1.15 : this.len * .8;
    this.root.userData.person = this; return this;
  }
  setEnv(tex) { if (!this.mats || this.envTex === tex) return; this.envTex = tex; for (const m of this.mats) { m.envMap = tex; m.needsUpdate = true; } }
  // ---- animasi
  apply(t, spec = {}) {
    if (!this.model) return;
    const segs = spec.segs || [{ at: 0, clip: spec.clip || 'idle' }]; let i = 0; while (i + 1 < segs.length && segs[i + 1].at <= t) i++;
    const cur = segs[i]; const name = ALIAS[cur.clip || 'idle'] || 'idle'; const lt = Math.max(0, t - cur.at), s = this.seed, sp = cur.speed || 1;
    const D = new Map(); const add = (bone, axis, ang) => { if (!ang) return; const q = new THREE.Quaternion().setFromAxisAngle(AX[axis], ang); D.set(bone, (D.get(bone) || new THREE.Quaternion()).premultiply(q)); };
    const moving = (name === 'walk' || name === 'run');
    const T = t * sp + s;
    this.inner.position.set(0, 0, 0); this.inner.rotation.set(0, 0, 0);
    // --- ekor, telinga, napas: selalu hidup
    const wagA = name === 'wag' ? .7 : .22, wagF = name === 'wag' ? 11 : 2.2;
    ['Tail', 'Tail1', 'Tail2', 'Tail3'].forEach((b, k) => add(b, 'y', Math.sin(T * wagF - k * .5) * wagA * (this.bird ? .25 : 1) * (1 - k * .1)));
    if (/^(Horse|Donkey|Cow|Bull|Camel|Deer)/.test(this.id)) { add('Tail', 'x', -.55); add('Tail1', 'x', -.3); }  // ekor jatuh alami (pose dasar lurus)
    add('Spine', 'x', Math.sin(T * 1.6) * .012); add('Neck', 'x', Math.sin(T * 1.6 + 1) * .01);
    const tw = Math.max(0, Math.sin(T * .7)) ** 12; add('Ear L', 'z', tw * .3); add('Ear R', 'z', -tw * .3); add('EarR', 'z', -tw * .3);
    // --- kepala: menoleh pelan
    let yaw = Math.sin(T * .5) * .12, pitch = Math.sin(T * .37 + 1) * .05;
    if (name === 'look') { yaw = Math.sin(T * 1.1) * .5; pitch = -.05; }
    if (name === 'eat') { pitch = .6 + Math.sin(T * 5) * .08; yaw *= .3; }
    if (name === 'peck') { const k = Math.max(0, Math.sin(T * 7)); pitch = .7 * k; }
    ['Neck', 'Neck1', 'Neck2'].forEach((b) => { if (this.bones.has(b)) { add(b, 'y', yaw * .4); add(b, 'x', pitch * .4); } }); add('Head', 'y', yaw * .3); add('Head', 'x', pitch * .3);
    if (!this.bones.has('Neck1')) { add('Neck', 'x', pitch * .4); }
    // --- langkah
    if (moving) {
      const run = name === 'run'; const dist = spec.dist != null ? spec.dist : t * (run ? 3.2 : 1.1) * sp * Math.max(.5, this.len);
      const ph = dist / (this.stride * (run ? 1.55 : 1)) * Math.PI * 2; const A = this.bird ? .5 : (run ? .62 : .4), K = this.bird ? .9 : (run ? 1.0 : .6);
      const pairs = this.bird ? [['L', 0], ['R', Math.PI]] : [['L', 0], ['R', Math.PI]];
      for (const [side, off] of pairs) {
        const hind = Math.sin(ph + off), hl = Math.max(0, Math.cos(ph + off));
        add(side + ' Thigh', 'x', -A * hind); add(side + ' Calf', 'x', K * hl * (this.bird ? .8 : 1)); if (this.bird) add(side + ' Foot', 'x', -K * hl * .5);
        if (!this.bird) { const fo = off + Math.PI; const fs = Math.sin(ph + fo), fl = Math.max(0, Math.cos(ph + fo)); add(side + ' UpperArm', 'x', -A * 1.05 * fs); add(side + ' Forearm', 'x', K * 1.15 * fl); add(side + ' Hand', 'x', -K * .35 * fl); }
      }
      this.inner.position.y = Math.abs(Math.sin(ph)) * (this.bird ? .012 : .014) * (run ? 2 : 1) * this.len * this.userScale;
      add('Spine', 'y', Math.sin(ph) * (this.bird ? .08 : .04)); add('Spine1', 'y', -Math.sin(ph) * .03); add('Pelvis', 'y', -Math.sin(ph) * .04);
      if (this.bird) { add('Neck', 'x', Math.sin(ph * 2 + .6) * .18); add('Neck1', 'x', Math.sin(ph * 2) * .14); } else if (run) { add('Spine', 'x', Math.sin(ph * 2) * .05); add('Neck', 'x', -Math.sin(ph * 2) * .06); }
    }
    if (name === 'flap') { const a = Math.sin(T * 22) * 1.0 + .2; add('L UpperArm', 'z', a); add('R UpperArm', 'z', -a); add('L Forearm', 'z', a * .5); add('R Forearm', 'z', -a * .5); this.inner.position.y = (.15 + Math.sin(T * 22) * .02) * this.len; }
    this._pose(D);
  }
  _pose(D) {
    const inner = this.inner, q = new THREE.Quaternion(), pq = new THREE.Quaternion();
    for (const b of this.order) {
      b.quaternion.copy(b.userData.rest); const key = BASES.bone(b.name); const d = D.get(key);
      if (!d) continue;
      pq.identity(); for (let n = b.parent; n && n !== inner; n = n.parent) pq.premultiply(n.quaternion);
      // q_local = pq^-1 * delta * pq * rest   (delta definido pada kerangka tubuh: x samping, y atas, z depan)
      q.copy(pq).invert().multiply(d).multiply(pq).multiply(b.userData.rest); b.quaternion.copy(q);
    }
  }
  hold(side, obj, off = [0, 0, 0], rot = [0, 0, 0]) { this.R.wr.add(obj); obj.position.set(...off); obj.rotation.set(...rot); this.held.push(obj); }
  releaseAll() { this.held.forEach((o) => o.parent && o.parent.remove(o)); this.held = []; }
  aimHeld() {}
}
