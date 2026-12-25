// Kamera "farming" (bawaan): fokus ke benda, potong tepat tiap 2 ketukan pada kisi tetap, gerak tiap potongan sama.
// Tokoh disembunyikan (cam.orang = true menampilkannya); alat kerja tetap bergerak sendiri di dekat benda.
// cam.benda: ['tutup','engsel', {on:'vb', el:5}] memilih sasaran; tanpa itu dipakai kata narasi, cam.on, dan benda di `do`.
import { THREE } from './mat.js';
import { subjectInfo } from './camera.js';
import { makeTool } from './tools.js';
import { rencana } from './narrator.js';
import { clamp, lerp, rad, noise1 } from './util.js';

const MIN = 1.0, FOV = 50;
const orang = (w, id) => w.people.has(id);
const keluar = (x) => 1 - (1 - clamp(x)) ** 3;
const ALAT = { grind: 'grinder', weld: 'welder', hammer: 'hammer', carrytray: 'tray' };

export function rencanaFarm(story, w, sh, bt) {
  const cs = sh.cam || {}, T = bt.T, tiap = bt.tiap;
  const sembunyiOp = (id) => (sh.do || []).some((d) => d.id === id && d.vis === false);
  const ada = (id) => { const o = w.items.get(id); if (!o || orang(w, id) || sembunyiOp(id)) return false; return (sh.do || []).some((d) => d.id === id) || o.userData.home?.v !== false; };
  const obj = (e) => (typeof e === 'string' ? { on: e } : { ...e });
  const act = Object.entries(sh.act || {}).map(([, a]) => (typeof a === 'string' ? a : a.clip)).find((c) => ALAT[c]);
  const alat = cs.alat === false ? null : cs.alat || (act && !cs.orang ? { kind: ALAT[act] } : null);
  const sah = (e) => e.on === 'alat' ? !!alat : ada(e.on);
  const events = rencana(story, w, sh).filter((e) => !orang(w, e.on));
  let daftar = (cs.benda || []).map(obj).filter(sah);
  if (!daftar.length) daftar = [...new Set([sh.on, ...events.map((e) => e.on), ...(sh.do || []).map((d) => d.id)])].filter((id) => id && ada(id)).map(obj);
  if (!daftar.length) return { segs: [], alat };
  // kisi tetap: potongan hanya tiap `tiap` ketukan, dihitung dari nol lagu (bukan dari awal shot)
  const G = tiap * T, batas = [sh.t0];
  for (let n = Math.round((sh.t0 - bt.off) / G) + 1; bt.off + n * G < sh.t1 - G * .5; n++) batas.push(bt.off + n * G);
  const segs = batas.map((t, i) => {
    let e;
    if (cs.benda) e = daftar[batas.length >= daftar.length ? Math.floor(i * daftar.length / batas.length) : i];
    else { for (const x of events) if (x.t <= t + G * .6) e = x; e = e || daftar[i % daftar.length]; }
    return { ...e, t, t1: batas[i + 1] ?? sh.t1, sudut: ((Math.round((t - bt.off) / G) % 3) + 3) % 3 };
  });
  // induk = benda terbesar: dipakai untuk memilih sisi & tinggi pandang tiap bagian
  let induk = null, besar = 0;
  for (const id of new Set([...daftar.map((d) => d.on), sh.on])) { if (!id || id === 'alat' || !ada(id)) continue; const d = subjectInfo(w, id).dims?.length() || 0; if (d > besar) { besar = d; induk = id; } }
  for (const e of segs) ukur(w, sh, e, induk);
  const bid = induk ? subjectInfo(w, induk).dims?.length() || 0 : 0;
  return { segs, alat, induk, bid, daftar, events };
}

// sisi, tinggi, ukuran, dan bentuk sasaran dari keadaan dasar: kamera tidak meloncat atau maju-mundur saat benda muncul/bergerak
export function ukur(w, sh, e, induk) {
  if (e.on === 'alat') return e;
  const info = subjectInfo(w, e.on, e.part), d = info.dims, c = info.c;
  if (induk && e.on !== induk) { const p = subjectInfo(w, induk).c, dx = c.x - p.x, dz = c.z - p.z, h = Math.hypot(dx, dz); if (h > .18 && h < 1.6) e.sisi = Math.atan2(dx, dz) * 180 / Math.PI; e.rendah = c.y < p.y - .2; e.tinggi = c.y > p.y + .2; }
  e.diag = d ? d.length() : .9; e.memanjang = !!d && d.x > d.z * 1.25;
  if (induk && e.on !== induk && e.sisi == null) { const q = subjectInfo(w, induk).dims; if (q && q.x > q.z * 1.25) e.memanjang = true; } // bagian di tengah benda memanjang ikut aturan induknya e.diam = (sh.do || []).some((o) => o.id === e.on && o.pop != null) ? c.clone() : null;
  return e;
}

// alat tanpa tangan: menyentuh sasaran, palu memukul tepat di ketukan
export function gerakAlat(w, plan, sh, t, bt, az) {
  const cache = (w._alat = w._alat || {}); Object.values(cache).forEach((g) => { g.visible = false; });
  const a = plan.alat; if (!a) return null;
  const g = cache[a.kind] || (cache[a.kind] = makeTool(a.kind, a.skala || 1.3)); if (!g.parent) w.group.add(g);
  const id = a.on || plan.induk || sh.on; if (!id || !w.items.get(id)) return null;
  g.visible = true; g.quaternion.identity();
  const info = subjectInfo(w, id), dims = info.dims || new THREE.Vector3(.6, .6, .6), lt = t - sh.t0;
  const depan = new THREE.Vector3(Math.sin(rad(az)), 0, Math.cos(rad(az))), samping = new THREE.Vector3(depan.z, 0, -depan.x);
  if (a.kind === 'tray') { g.position.copy(info.c).addScaledVector(depan, dims.x * .5 + .35); g.position.y = info.c.y + dims.y * .5 + .12 + Math.sin(lt * 7) * .035; g.rotation.z = Math.sin(lt * 5) * .08; return g; }
  const rendah = info.c.y + dims.y / 2 < .55;
  const kena = info.c.clone().addScaledVector(samping, Math.sin(lt * 2.2) * Math.min(.22, dims.length() * .18));
  kena.y = info.c.y + dims.y * (rendah ? .5 : .46);
  const arah = samping.clone().multiplyScalar(-.55).add(new THREE.Vector3(0, -.75, 0)).addScaledVector(depan, -.35).normalize();
  if (a.kind === 'hammer') { const ph = (((t - bt.off) / bt.T) % 1 + 1) % 1; const sumbu = new THREE.Vector3().crossVectors(arah, new THREE.Vector3(0, 1, 0)).normalize(); arah.applyAxisAngle(sumbu, -Math.sin(Math.PI * ph) * .95); }
  const jangkau = { grinder: .32, welder: .565, hammer: .38 }[a.kind] * g.scale.y;
  const pangkal = kena.clone().addScaledVector(samping, .55 * jangkau).add(new THREE.Vector3(0, .75 * jangkau, 0)).addScaledVector(depan, .35 * jangkau);
  if (a.kind !== 'hammer') pangkal.copy(kena).addScaledVector(arah, -jangkau);
  g.position.copy(pangkal); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah);
  g.userData.update?.(t);
  return g;
}

function pose(w, plan, s, t, cs, aspect, alatObj) {
  const tool = s.on === 'alat' && alatObj;
  const info = subjectInfo(w, tool ? alatObj : s.on, s.part), c = (s.diam || info.c).clone(), diag = s.diag ?? (info.dims ? info.dims.length() : .9);
  const x = clamp((t - s.t) / Math.max(.3, s.t1 - s.t));
  let az = s.az ?? s.sisi ?? cs.az ?? 30, el = 16; // sisi = tempat bagian itu menonjol dari induknya
  const rendah = !!s.rendah, tinggi = !!s.tinggi;
  // tiga sudut bergiliran; setiap potongan bergerak SAMA: hentakan zoom .2 dtk lalu maju pelan
  const lebarSudut = s.az == null ? 1 : .5;
  az += [-28, 6, 32][s.sudut] * lebarSudut; el = [16, 32, 9][s.sudut];
  const k = [1, .84, 1.08][s.sudut] * lerp(1.14, 1, keluar((t - s.t) / .2)) * lerp(1, .95, x);
  if (s.az == null && s.memanjang) { // benda memanjang jangan dilihat lurus dari ujungnya: hasilnya cuma lingkaran polos
    const q = Math.sin(rad(az)), r = Math.cos(rad(az)), sq = q >= 0 ? 1 : -1;
    if (Math.abs(q) > .93) az = sq * (r >= 0 ? 60 : 120);
  }
  az += lerp(-3, 3, x); // geser pelan ditambahkan SETELAH aturan di atas, supaya tidak meloncat di tengah potongan
  if (rendah) el = clamp(el, 2, 12); if (tinggi) el = clamp(el, 24, 58);
  if (s.el != null) el = s.el;
  const lebar = 2 * Math.tan(rad(FOV) / 2) * aspect;
  const bawah = Math.max(1.3, Math.min(2, (plan.bid || 0) * 1.55)); // jangan menempel ke dinding benda induk
  const d = s.jarak ? s.jarak * k : Math.max(bawah * .9, clamp(diag / ((s.fill || .85) * lebar), bawah, 4.6) * k);
  const a = rad(az), l = rad(el), target = c; target.y = Math.max(target.y, .15);
  const pos = target.clone().add(new THREE.Vector3(Math.sin(a) * Math.cos(l), Math.sin(l), Math.cos(a) * Math.cos(l)).multiplyScalar(d));
  pos.y = Math.max(pos.y, .38);
  return { pos, target, az };
}

export function terangi(w, pos, target) {
  if (!w._lampu) { w._lampu = new THREE.DirectionalLight('#fff2dc', 1.5); w.group.add(w._lampu, w._lampu.target); }
  w._lampu.visible = true; w._lampu.position.copy(pos).add(new THREE.Vector3(.8, 1.2, 0)); w._lampu.target.position.copy(target);
}

export function bingkaiFarm(cam, w, plan, sh, t, aspect, bt) {
  const cs = sh.cam || {}, segs = plan.segs; let i = 0; while (i < segs.length - 1 && t >= segs[i + 1].t) i++;
  const s = segs[i];
  const alatObj = gerakAlat(w, plan, sh, t, bt, s.az ?? cs.az ?? 30);
  const { pos, target } = pose(w, plan, s, t, cs, aspect, alatObj), g = .004;
  pos.x += noise1(t * 1.3, 1) * g; pos.y += noise1(t * 1.7, 2) * g;
  cam.fov = FOV; cam.aspect = aspect;
  cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(target);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // lampu pengisi dari arah kamera supaya detail benda gelap tetap terbaca
  terangi(w, pos, target);
  return { target, pos };
}
