// Kamera "narator aktif": mulai dari gambar lebar, lalu meluncur ke benda/tokoh tepat saat namanya disebut narasi.
// story.narator = { kata: { steik: 'steik', drum: ['drum','badan'], kamu: { on: 'budi', part: 'torso', fill: .4 } } }
// Nama benda (id) otomatis dikenali. shot.cam.sorot = false mematikan.
import { THREE } from './mat.js';
import { frameCamera, subjectInfo } from './camera.js';
import { clamp, smooth, rad } from './util.js';

const LEAD = .3, GLIDE = .75, GAP = 1.3, MIN = 2.6;
const bersih = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}-]/gu, '');

function cocok(kata, peta) {
  for (const k of [kata, kata.replace(/(nya|mu|ku)$/, '')]) if (k in peta) return peta[k];
  return null;
}
function tampil(world, sh, id) {
  const o = world.items.get(id); if (!o) return false;
  if ((sh.do || []).some((d) => d.id === id && d.vis !== false)) return true;
  return o.userData.person ? true : (o.userData.home ? o.userData.home.v !== false : o.visible);
}
export function rencana(story, world, sh) {
  const peta = {};
  for (const id of world.items.keys()) peta[bersih(id)] = id;
  const orang = [...world.people.keys()][0];
  if (orang) peta.kamu = { on: orang, part: 'torso', fill: .7, lemah: true };
  Object.assign(peta, story.narator?.kata || {});
  const semua = [];
  for (const w of sh.words) {
    const v = cocok(bersih(w.w ?? w.word ?? w.text), peta); if (!v) continue;
    const e = typeof v === 'string' || Array.isArray(v) ? { on: v } : { ...v };
    e.on = [].concat(e.on).find((id) => tampil(world, sh, id)); if (!e.on) continue;
    e.t = Math.max(sh.t0, w.s - LEAD); semua.push(e);
  }
  // benda didahulukan; tokoh ("kamu") hanya mengisi jeda
  const pakai = [];
  for (const e of [...semua.filter((e) => !e.lemah), ...semua.filter((e) => e.lemah)]) if (pakai.every((p) => Math.abs(p.t - e.t) >= GAP)) pakai.push(e);
  pakai.sort((a, b) => a.t - b.t);
  return pakai.filter((e, i) => !i || e.on !== pakai[i - 1].on);
}
export function bingkaiNarator(cam, world, base, events, u, t, aspect) {
  const dasar = frameCamera(cam, world, base, u, t, aspect);
  const pos = dasar.pos.clone(), target = dasar.target.clone();
  const d = pos.clone().sub(target), az = Math.atan2(d.x, d.z) * 180 / Math.PI, el = Math.asin(clamp(d.y / d.length(), -1, 1)) * 180 / Math.PI;
  for (const e of events) {
    if (t < e.t) break;
    const info = subjectInfo(world, e.on, e.part);
    // jarak dari diagonal benda terhadap LEBAR potret, tidak pernah lebih dekat dari MIN
    const diag = info.dims ? info.dims.length() : .9, lebar = 2 * Math.tan(rad(base.fov || 48) / 2) * aspect;
    const dist = Math.min(Math.max(MIN, diag / ((e.fill || .62) * lebar)), Math.max(MIN, d.length()));
    const f = frameCamera(cam, world, { on: e.on, part: e.part, world: true, az: az + (e.az || 0), el: e.el ?? Math.max(18, el), dist, fov: base.fov, fovK: base.fovK, shake: base.shake, move: 'static' }, u, t, aspect);
    f.pos.lerp(f.target, .09 * clamp((t - e.t - GLIDE) / 2.5)); // terus mendekat pelan selama ditahan
    const k = smooth(clamp((t - e.t) / GLIDE)); pos.lerp(f.pos, k); target.lerp(f.target, k);
  }
  target.y = Math.max(target.y, .2); pos.y = Math.max(pos.y, .7); // benda jatuh ke tanah tidak menarik kamera ke bawah tanah
  cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(target); if (base.roll) cam.rotateZ(rad(base.roll));
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return { target, pos };
}
