import { THREE, M, surface } from './mat.js';
import { rng, shade } from './util.js';
import { buildSky, applyLights, SKIES } from './sky.js';
import { Person } from './person.js';
import { Critter } from './critter.js';
import { Actor } from './actor.js';
import { blobShadow } from './ps2.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { NATURE } from './props_nature.js';
import { CITY } from './props_city.js';
import { MISC } from './props_misc.js';
import { INDOOR } from './props_indoor.js';
import { SIM } from './props_sim.js';
import { KIT } from './ps2assets.js';
import { BBQ } from './props_bbq.js';
import { RUMAH } from './props_rumah.js';
import { makeTerrain, makeShoreline, scatterImpl, dressImpl } from './ps2world.js';

// benda yang mengatur ukuran `s` sendiri (jangan diskalakan lagi oleh W.add)
export const NO_SCALE = ['coin', 'phone', 'envelope', 'paper', 'duck', 'bird', 'fish', 'snail', 'paperclip', 'rock', 'rock2', 'rocks2', 'crate'];
export const PROPS = { ...NATURE, ...CITY, ...MISC, ...INDOOR, ...SIM, ...KIT, ...BBQ, ...RUMAH };
const FLOORS = { grass: ['grass', 18], dirt: ['dirt', 14], sand: ['sand', 14], snow: ['snow', 14], asphalt: ['asphalt', 8], concrete: ['concrete', 6], checker: ['checker', 1.6], wood: ['wood', 3], carpet: ['carpet', 3], tile: ['tile', 1], stone: ['stone', 6], water: ['water', 14] };

// Satu "dunia" = satu lokasi yang dibangun sekali dan dipakai ulang oleh banyak shot.
export class World {
  constructor(stage, name) {
    this.stage = stage; this.name = name; this.group = new THREE.Group(); this.group.visible = false; stage.scene.add(this.group);
    this.items = new Map(); this.people = new Map(); this.updaters = []; this.skyName = 'day'; this.sky = null; this.skyGroup = null;
    this.focus = new THREE.Vector3(0, 1, 0); this.counter = 0; this.pending = [];
  }
  setSky(name) { if (this.skyGroup) this.group.remove(this.skyGroup); this.skyName = name; this.sky = buildSky(name, this.group); this.skyGroup = this.sky.group; return this; }
  ground(kind = 'grass', o = {}) {
    const [tex, scale] = FLOORS[kind] || FLOORS.grass; const S = o.size || 600;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshLambertMaterial({ map: surface(tex, [S / scale, S / scale]), color: o.tint || '#ffffff' }));
    m.rotation.x = -Math.PI / 2; m.position.y = o.y || 0; m.receiveShadow = true; this.group.add(m); this.groundMesh = m; return m;
  }
  // tambah benda: kind dari PROPS, o: {at:[x,y,z], rot:derajat, s, ...opsi benda}
  add(kind, o = {}, id) {
    const fn = PROPS[kind]; if (!fn) throw new Error('benda tidak dikenal: ' + kind + ' (lihat references/katalog.md)');
    let obj; try { obj = fn(o); } catch (e) { throw new Error("benda '" + kind + "' gagal dibuat: " + e.message); }
    // at:[x,z] atau at:[x,null,z] -> otomatis menempel ke tanah (W.terrain/W.dress); at:[x,y,z] memakai y apa adanya
    let at = o.at || [0, 0, 0]; if (at.length === 2) at = [at[0], null, at[1]];
    const gy = at[1] == null ? (this.heightAt ? this.heightAt(at[0], at[2]) : 0) : at[1] + (o.snap && this.heightAt ? this.heightAt(at[0], at[2]) : 0);
    obj.position.set(at[0], gy, at[2]); obj.rotation.y = (o.rot || 0) * Math.PI / 180;
    if (o.tilt) obj.rotation.x = o.tilt * Math.PI / 180; if (o.roll) obj.rotation.z = o.roll * Math.PI / 180;
    if (o.s && typeof o.s === 'number' && !NO_SCALE.includes(kind)) obj.scale.setScalar(o.s);
    if (o.sx) obj.scale.set(o.sx[0], o.sx[1], o.sx[2]);
    this.group.add(obj); const name = id || kind + '#' + (++this.counter);
    this._reg(name, obj); if (obj.userData.update) this.updaters.push({ obj, fn: obj.userData.update }); obj.traverse((c) => { if (c !== obj && c.userData.update) this.updaters.push({ obj: c, fn: c.userData.update }); });
    return obj;
  }
  _reg(id, obj) { obj.name = id; obj.userData.id = id; obj.userData.home = { p: obj.position.clone(), r: obj.rotation.clone(), s: obj.scale.clone(), v: true }; this.items.set(id, obj); }
  _blob(a) { if (this.stage.ps2?.blob && a.ready) a.ready.then(() => { const r = Math.max(.38, (a.height || 1.7) * (a.avatar ? .26 : .55)); a.root.add(blobShadow(r)); }).catch(() => {}); }
  person(id, look = {}, at = [0, 0, 0], rotDeg = 0) {
    const p = new Person(look); p.root.position.set(at[0], at[1] || 0, at[2]); p.root.rotation.y = rotDeg * Math.PI / 180; this.group.add(p.root); this.people.set(id, p);
    this._reg(id, p.root); p.root.userData.person = p; return p;
  }
  // tokoh Rocketbox: avatar id dari assets/avatars/katalog.txt
  actor(id, avatarId, look = {}, at = [0, 0, 0], rotDeg = 0) {
    const a = new Actor(avatarId, look); a.root.position.set(at[0], at[1] || 0, at[2]); a.root.rotation.y = rotDeg * Math.PI / 180; this.group.add(a.root); this.people.set(id, a); this._reg(id, a.root); this._blob(a);
    a.root.userData.person = a; this.pending.push(a.ready); return a;
  }
  // hewan Rocketbox berangka: nama pendek (dog, horse, cow, pig, sheep, goat, duck, chicken ...) atau id berkas (assets/animals/katalog-hewan.txt)
  critter(id, animal, look = {}, at = [0, 0, 0], rotDeg = 0) {
    const a = new Critter(animal, look); a.root.position.set(at[0], at[1] || 0, at[2]); a.root.rotation.y = rotDeg * Math.PI / 180; this.group.add(a.root); this.people.set(id, a); this._reg(id, a.root); this._blob(a);
    a.root.userData.person = a; this.pending.push(a.ready); return a;
  }
  // model GLB apa pun (aset Anda sendiri / Kenney / Poly / SimReady): o.fit = ukuran terbesar (m) atau o.height
  model(url, o = {}, id) {
    const holder = new THREE.Group(); const at = o.at || [0, 0, 0]; holder.position.set(at[0], at[1] || 0, at[2]); holder.rotation.y = (o.rot || 0) * Math.PI / 180; this.group.add(holder);
    const name = id || 'model#' + (++this.counter); this._reg(name, holder);
    const full = url.startsWith('http') || url.startsWith('/') ? url : (url.startsWith('skill:') ? '/assets/' + url.slice(6) : '/proj/' + url);
    this.pending.push(modelLoader().loadAsync(full).then((gltf) => {
      const s = gltf.scene; s.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; const mats = [].concat(m.material || []); mats.forEach((mt) => { if (mt.map) { mt.map.magFilter = o.retro ? THREE.NearestFilter : THREE.LinearFilter; mt.map.minFilter = o.retro ? THREE.NearestMipmapLinearFilter : THREE.LinearMipmapLinearFilter; mt.map.anisotropy = 4; } if (o.flat && mt.flatShading !== undefined) mt.flatShading = true; if (o.tint && mt.color) mt.color.set(o.tint); }); } });
      const bb = new THREE.Box3().setFromObject(s); const sz = bb.getSize(new THREE.Vector3()); const k = o.height ? o.height / sz.y : (o.fit ? o.fit / Math.max(sz.x, sz.y, sz.z) : (o.s || 1));
      s.scale.setScalar(k); const bb2 = new THREE.Box3().setFromObject(s); const c = bb2.getCenter(new THREE.Vector3()); s.position.set(-c.x, -bb2.min.y, -c.z); holder.add(s); holder.userData.model = s;
      holder.userData.home.p.copy(holder.position); return holder; }).catch((e) => { console.error('GLB gagal dimuat:', full, e.message); }));
    return holder;
  }
  // kerumunan berbaris/melingkar/acak memakai instance (murah): tiap agen = badan sederhana + kepala
  crowd(id, o = {}) {
    const n = o.n || 40, r = rng(o.seed || 11), look = { top: '#1c2f6b', bottom: '#14224f', shoes: '#111', hat: 'fbicap', hatColor: '#1c2f6b', tie: '#111', topStyle: 'suit', ...(o.look || {}) };
    const area = o.area || [-10, -10, 10, 10], ring = o.ring, g = new THREE.Group();
    const palettes = o.skins || ['fair', 'tan', 'brown', 'light', 'dark'];
    const parts = {};
    const sk = (c) => M(c);
    const mk = (geo, mat) => { const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = true; im.receiveShadow = false; return im; };
    const legs = mk(new THREE.CylinderGeometry(.13, .11, .9, 8), M(look.bottom)), torso = mk(new THREE.CapsuleGeometry(.2, .45, 3, 8), M(look.top)), head = mk(new THREE.SphereGeometry(.16, 12, 9), M('#ffffff')),
      hat = mk(new THREE.SphereGeometry(.18, 12, 6, 0, 6.3, 0, 1.6), M(look.hatColor)), arms = mk(new THREE.CapsuleGeometry(.055, .5, 3, 6), M(look.top)), shoes = mk(new THREE.BoxGeometry(.28, .08, .3), M(look.shoes));
    const d = new THREE.Object3D(); const col = new THREE.Color(); const tones = palettes.map((p) => ({ light: '#f6d2b0', fair: '#efc09a', tan: '#d9a27a', brown: '#a8693f', dark: '#6b4128' }[p] || p));
    const pts = [];
    for (let i = 0; i < n; i++) {
      let x, z, face;
      if (ring) { const a = r() * 6.283, rr = r.range(ring[0], ring[1]); x = (o.center?.[0] || 0) + Math.cos(a) * rr; z = (o.center?.[1] || 0) + Math.sin(a) * rr; face = Math.atan2((o.center?.[0] || 0) - x, (o.center?.[1] || 0) - z); }
      else if (o.rows) { const [cols, gap] = o.rows; const cx = i % cols, cz = Math.floor(i / cols); x = area[0] + cx * gap + r.range(-.12, .12); z = area[1] + cz * gap + r.range(-.12, .12); face = (o.facing || 0) * Math.PI / 180 + r.range(-.06, .06); }
      else { x = r.range(area[0], area[2]); z = r.range(area[1], area[3]); face = o.faceTo ? Math.atan2(o.faceTo[0] - x, o.faceTo[1] - z) : r() * 6.283; }
      const sc = r.range(.93, 1.07); pts.push([x, z, face, sc]);
      const put = (im, y, ox = 0, oz = 0, rx = 0, rz = 0) => { d.position.set(x + Math.cos(face) * ox + Math.sin(face) * oz, y * sc, z - Math.sin(face) * ox + Math.cos(face) * oz); d.rotation.set(rx, face, rz); d.scale.setScalar(sc); d.updateMatrix(); im.setMatrixAt(i, d.matrix); };
      put(legs, .55); put(torso, 1.25); put(head, 1.72); put(hat, 1.78); put(shoes, .04, 0, .05); d.rotation.order = 'YXZ';
      put(arms, 1.25, .26, 0, 0, .06); // satu lengan per agen cukup dari jauh
      col.set(tones[i % tones.length]); head.setColorAt(i, col);
    }
    [legs, torso, head, hat, arms, shoes].forEach((im) => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; g.add(im); });
    if (o.bob) this.updaters.push({ obj: g, fn: (t) => { g.position.y = Math.abs(Math.sin(t * 2)) * .0; } });
    this.group.add(g); this._reg(id, g); return g;
  }
  // tanah berkontur (v11): kind 'island'|'grass'|'desert'; mengatur this.heightAt agar scatter menempel ke tanah
  terrain(o = {}) { const T = makeTerrain(o); if (this.groundMesh) this.group.remove(this.groundMesh); this.group.add(T.mesh); this.groundMesh = T.mesh; this.heightAt = T.heightAt; this.terr = T; this._reg('tanah', T.mesh); return T; }
  shoreline(o = {}) { const T = this.terr || {}; const s = makeShoreline(this.heightAt || (() => 0), { sea: T.sea ?? -.6, R: T.R || 34, ...o }); this.group.add(s); this._reg('buih', s); this.updaters.push({ obj: s, fn: s.userData.update }); return s; }
  // sebar benda (instancing, murah): W.scatter('palm2', { n, area:[x0,z0,x1,z1]|{c,r,r0}, avoid, s:[a,b], cluster:{k,r}, hMin, hMax, variants, opts })
  scatter(kind, o = {}) { const g = scatterImpl(this, PROPS, kind, o); this.group.add(g); this._reg(o.id || 'sebar:' + kind + '#' + (++this.counter), g); return g; }
  // penata otomatis: W.dress('pantai'|'hutan'|'gurun', { seed, density, flat, clear:[[x,z,r]], R, paths })
  dress(preset, o = {}) { return dressImpl(this, PROPS, preset, o); }
  update(t) { for (const u of this.updaters) u.fn(t, u.obj); for (const p of this.people.values()) { /* tokoh diperbarui oleh Director */ } }
  reset() { this.items.forEach((o) => { const h = o.userData.home; o.position.copy(h.p); o.rotation.copy(h.r); o.scale.copy(h.s); o.visible = h.v; }); this.people.forEach((p) => p.releaseAll()); }
  activate() { this.group.visible = true; const st = this.stage; if (this.sky) { st.active = this; applyLights(this.sky, st.lights, st.scene, st.renderer); if (st.ps2) { st.scene.fog.near = st.ps2.fog[0]; st.scene.fog.far = st.ps2.fog[1]; } const env = st.envFor(this.skyName, this.sky.cfg); this.people.forEach((p) => p.setEnv && p.setEnv(env)); } if (this.fogOverride) { st.scene.fog.near = this.fogOverride[0]; st.scene.fog.far = this.fogOverride[1]; } if (this.fogColor) { st.scene.fog.color.set(this.fogColor); st.scene.background = new THREE.Color(this.fogColor); } }
  deactivate() { this.group.visible = false; }
}
let _ml; const modelLoader = () => (_ml ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
export { SKIES };
