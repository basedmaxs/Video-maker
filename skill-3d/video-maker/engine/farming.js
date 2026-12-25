// Kamera "farming" (bawaan): fokus ke benda, gerak baru tiap 2 ketukan, meluncur cepat saat ganti, denyut zoom tiap ketukan.
// Tokoh disembunyikan (cam.orang = true menampilkannya); alat kerja tetap bergerak sendiri di dekat benda.
// cam.benda: ['tutup','engsel', {on:'vb', el:5}] memilih sasaran; tanpa itu dipakai kata narasi, cam.on, dan benda di `do`.
import { THREE } from './mat.js';
import { subjectInfo } from './camera.js';
import { makeTool } from './tools.js';
import { rencana } from './narrator.js';
import { clamp, lerp, smooth, rad, noise1 } from './util.js';

const WHIP = .2, MIN = 1.0, FOV = 50;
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
  // batas potongan: kisi ketukan, digeser ke saat nama benda disebut
  const snap = (t) => bt.off + Math.round((t - bt.off) / T) * T;
  const ev = cs.benda ? [] : events.map((e) => ({ ...e, t: Math.max(sh.t0, snap(e.t)) }));
  const batas = [sh.t0];
  const cocok = (t) => t > sh.t0 + .5 && t < sh.t1 - .45 && batas.every((b) => Math.abs(b - t) >= 1.4 * T);
  ev.forEach((e) => { if (cocok(e.t)) batas.push(e.t); });
  for (let t = bt.off + Math.ceil((sh.t0 + .5 - bt.off) / T) * T; t < sh.t1; t += tiap * T) if (cocok(t)) batas.push(t);
  batas.sort((a, b) => a - b);
  const segs = batas.map((t, i) => {
    let e; if (cs.benda) e = daftar[i % daftar.length]; else { for (const x of ev) if (x.t <= t + .05) e = x; e = e || daftar[i % daftar.length]; }
    return { ...e, t, t1: batas[i + 1] ?? sh.t1, gerak: e.gerak ?? (sh.i * 2 + i) % 5 };
  });
  // induk = benda terbesar: dipakai untuk memilih sisi & tinggi pandang tiap bagian
  let induk = null, besar = 0;
  for (const id of new Set([...daftar.map((d) => d.on), sh.on])) { if (!id || id === 'alat' || !ada(id)) continue; const d = subjectInfo(w, id).dims?.length() || 0; if (d > besar) { besar = d; induk = id; } }
  return { segs, alat, induk };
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
  const info = subjectInfo(w, tool ? alatObj : s.on, s.part), c = info.c.clone(), diag = info.dims ? info.dims.length() : .9;
  const x = clamp((t - s.t) / Math.max(.3, s.t1 - s.t)), e = smooth(x);
  let az = s.az ?? cs.az ?? 30, el = 16, k = 1, geser = 0;
  if (plan.induk && s.on !== plan.induk && !tool && s.az == null) { // lihat dari sisi tempat bagian itu menonjol
    const p = subjectInfo(w, plan.induk).c, dx = c.x - p.x, dz = c.z - p.z;
    if (Math.hypot(dx, dz) > .18 && Math.hypot(dx, dz) < 1.6) az = Math.atan2(dx, dz) * 180 / Math.PI;
  }
  let rendah = false, tinggi = false;
  if (plan.induk && s.on !== plan.induk && !tool) { const p = subjectInfo(w, plan.induk).c; rendah = c.y < p.y - .2; tinggi = c.y > p.y + .2; }
  switch (s.gerak % 5) {
    case 0: k = lerp(1.9, 1, keluar((t - s.t) / .35)) * lerp(1, .9, x); az += 8; el = 16; break;            // tusukan
    case 1: az += lerp(-34, 30, e); el = 14; k = lerp(1.15, .95, e); break;                                 // memutar
    case 2: az += lerp(18, -8, e); el = lerp(52, 44, e); k = lerp(1.12, .95, e); break;                     // dari atas
    case 3: az += -16; el = 20; k = lerp(.86, .78, x); geser = lerp(-.12, .12, e) * Math.min(1, diag); break; // makro geser
    default: az += lerp(34, 16, e); el = lerp(3, 15, e); k = lerp(1.2, .95, e);                              // dari bawah
  }
  if (rendah) el = clamp(el, 2, 12); if (tinggi) el = clamp(el, 24, 58);
  if (s.el != null) el = s.el;
  const lebar = 2 * Math.tan(rad(FOV) / 2) * aspect;
  const bid = plan.induk ? subjectInfo(w, plan.induk).dims?.length() || 0 : 0; // jangan menempel ke dinding benda induk
  const bawah = Math.max(1.3, Math.min(2, bid * 1.55));
  const d = s.jarak ? s.jarak * k : Math.max(bawah * .9, clamp(diag / ((s.fill || .85) * lebar), bawah, 4.6) * k);
  const a = rad(az), l = rad(el), target = c; target.y = Math.max(target.y, .15);
  const kanan = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); target.addScaledVector(kanan, geser);
  const pos = target.clone().add(new THREE.Vector3(Math.sin(a) * Math.cos(l), Math.sin(l), Math.cos(a) * Math.cos(l)).multiplyScalar(d));
  pos.y = Math.max(pos.y, .38);
  return { pos, target, az };
}

export function bingkaiFarm(cam, w, plan, sh, t, aspect, bt) {
  const cs = sh.cam || {}, segs = plan.segs; let i = 0; while (i < segs.length - 1 && t >= segs[i + 1].t) i++;
  const s = segs[i];
  const alatObj = gerakAlat(w, plan, sh, t, bt, s.az ?? cs.az ?? 30);
  const cur = pose(w, plan, s, t, cs, aspect, alatObj);
  const x = (t - s.t) / WHIP; let swish = 0;
  if (i > 0 && x < 1) { const prev = pose(w, plan, segs[i - 1], s.t, cs, aspect, alatObj), m = keluar(x); cur.pos.lerpVectors(prev.pos, cur.pos, m); cur.target.lerpVectors(prev.target, cur.target, m); swish = Math.sin(Math.PI * clamp(x)) * 7; }
  const ph = (((t - bt.off) / bt.T) % 1 + 1) % 1, kuat = ((Math.floor((t - bt.off) / bt.T) % 4) + 4) % 4 === 0 ? 1 : .6;
  const { pos, target } = cur; const g = .006;
  pos.x += noise1(t * 1.3, 1) * g; pos.y += noise1(t * 1.7, 2) * g; target.x += noise1(t * 1.5, 4) * g;
  cam.fov = FOV * (1 - .06 * kuat * Math.exp(-ph * 6)) + swish; cam.aspect = aspect;
  cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(target);
  const roll = [0, 2.5, -2, 0, -3][s.gerak % 5] * (1 - .5 * clamp((t - s.t) / 1.2)); if (roll) cam.rotateZ(rad(roll));
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // lampu pengisi dari arah kamera supaya detail benda gelap tetap terbaca
  if (!w._lampu) { w._lampu = new THREE.DirectionalLight('#fff2dc', 1.5); w.group.add(w._lampu, w._lampu.target); }
  w._lampu.visible = true; w._lampu.position.copy(pos).add(new THREE.Vector3(.8, 1.2, 0)); w._lampu.target.position.copy(target);
  return { target, pos };
}
