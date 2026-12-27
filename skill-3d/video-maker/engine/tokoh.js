// Tokoh yang bekerja (v24): tokoh berdiri sendiri di tempat yang pas dan tangannya MENGIKUTI benda kerja.
//   act: { budi: { clip: 'pakai' } }                 -> memegang alat fisika shot itu (cam.alat); ujung alat tepat di titik kerja
//   act: { budi: { clip: 'raih', ke: { on:'tutup', p:[x,y,z] } } }  -> tangan ke satu titik (ikut bendanya bergerak)
//   act: { budi: { clip: 'cat', ke: {on:'drum', p:[..]} } }        -> mengecat bolak-balik dengan kuas
//   act: { budi: { clip: 'tuang', ke: {on:'badan', p:[..]} } }     -> menuang isi ember
// Opsi: sisi (arah berdiri dari titik, derajat; 0 = +z), jarak, sampai (detik melepas), tangan 'R'|'LR'.
// Posisi p ditulis dalam koordinat dunia pada keadaan dasar benda. Semuanya fungsi waktu (aman untuk render per potongan).
import { THREE } from './mat.js';
import { clamp, lerp, rad, smooth } from './util.js';
import { SIKAP } from './fisika.js';

export const KERJA = new Set(['pakai', 'raih', 'cat', 'tuang']);
const V = (a) => new THREE.Vector3(...a), ATAS = new THREE.Vector3(0, 1, 0);
// genggaman pada alat (koordinat alat, sebelum skala)
const GENGGAM = { hammer: { R: [0, .06, 0] }, grinder: { R: [0, .04, 0], L: [0, .2, 0] }, welder: { R: [0, .09, 0] }, drill: { R: [0, .05, -.12], L: [0, .13, -.01] } };
const putarSudut = (a, b, k) => a + (((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;

const segKerja = (spec) => (spec?.segs || [{ at: 0, ...spec }]).filter((g) => KERJA.has(g.clip));
const segAktif = (spec, lt) => { const s = spec?.segs || [{ at: 0, ...spec }]; let i = 0; while (i + 1 < s.length && s[i + 1].at <= lt) i++; return s[i]; };

// kotak benda utama di lantai, supaya tokoh tidak berdiri di dalamnya
function kotakBenda(w, lain) {
  const box = new THREE.Box3();
  for (const id of ['drum', 'drumkarat', 'badan', 'kaki', 'rak', 'roda']) { const o = w.items.get(id); if (o && o.visible) { o.updateWorldMatrix(true, true); box.expandByObject(o); } }
  if (lain) box.expandByObject(lain);
  return box;
}
function luarKotak(p, arah, box) {
  if (box.isEmpty()) return p;
  for (let i = 0; i < 30 && p.x > box.min.x - .2 && p.x < box.max.x + .2 && p.z > box.min.z - .2 && p.z < box.max.z + .2; i++) p.addScaledVector(arah, .05);
  return p;
}
const datar = (v, cadangan) => { const h = new THREE.Vector3(v.x, 0, v.z); return h.length() < .3 ? cadangan : h.normalize(); };
const dariSudut = (deg) => new THREE.Vector3(Math.sin(rad(deg)), 0, Math.cos(rad(deg)));

// titik dunia (keadaan dasar) -> fungsi yang mengikuti benda
function jangkar(w, ke) {
  if (Array.isArray(ke)) return { dasar: V(ke), kini: () => V(ke) };
  const o = w.items.get(ke.on); if (!o) throw new Error('tokoh: benda tidak ada: ' + ke.on);
  const node = o.userData.pivot || o; o.updateWorldMatrix(true, true);
  const lokal = node.worldToLocal(V(ke.p));
  return { dasar: V(ke.p), kini: () => { node.updateWorldMatrix(true, false); return node.localToWorld(lokal.clone()); } };
}

// dipanggil sekali per shot saat benda masih di keadaan dasar
export function siapkanTokoh(w, sh, plan) {
  const daftar = []; sh._lompat = []; // detik (dalam shot) saat tokoh pindah jauh: tokoh dan kamera berpindah bersamaan dengan potongan
  for (const [id, p] of w.people) {
    let spec = sh.act?.[id]; const taruh = sh.place?.[id];
    if (spec && typeof spec === 'object' && !spec.segs && KERJA.has(spec.clip)) spec = sh.act[id] = { segs: [{ at: 0, ...spec }] };
    if (!spec) { if (taruh) daftar.push({ id, pos: V([taruh[0], 0, taruh[2]]) }); continue; }
    const segs = segKerja(spec);
    if (!segs.length) {
      let at = taruh ? [taruh[0], taruh[2]] : null;
      if (spec.clip === 'push') continue; // pendorong mengikuti benda: bingkainya diatur cam.az/off shot itu
      if (spec.from && spec.to) at = [(spec.from[0] + spec.to[0]) / 2, (spec.from[1] + spec.to[1]) / 2];
      if (at && Math.hypot(at[0], at[1]) < 12) daftar.push({ id, pos: V([at[0], 0, at[1]]) });
      continue;
    }
    const sk = (p.height || 1.8) / 1.8;
    for (const g of segs) {
      g._titik = []; g._kerja = [];
      if (g.clip === 'pakai') {
        const rig = plan?.rig; if (!rig) throw new Error('clip pakai butuh cam.alat di shot ' + (sh.i + 1));
        rig.dipegang = true; const G = GENGGAM[rig.kind];
        rig.tugas.forEach((d, i) => {
          const P = SIKAP[rig.kind](d, (d.sampai - d.dari) * .45, rig.skala);
          const grip = V(G.R).multiplyScalar(rig.skala).applyQuaternion(P.quat).add(P.pos);
          const belakang = ATAS.clone().applyQuaternion(P.quat).negate();
          const sisi = Array.isArray(g.sisi) ? g.sisi[i] : g.sisi;
          const arah = sisi != null ? dariSudut(sisi) : datar(belakang, datar(d.G, new THREE.Vector3(0, 0, 1)));
          const nh = new THREE.Vector3(d.N.x, 0, d.N.z); // bidang tegak (depan/belakang): berdirinya harus di sisi bidang itu, bukan di seberang benda
          if (sisi == null && nh.length() > .5 && arah.dot(nh.normalize()) < .5) arah.addScaledVector(nh, 1.2).normalize();
          const jarak = (Array.isArray(g.jarak) ? g.jarak[i] : g.jarak) ?? .36 * sk;
          const berdiri = g.diam ? V([g.diam[0], 0, g.diam[1]]) /* satu tempat untuk semua tugas */ : luarKotak(new THREE.Vector3(grip.x, 0, grip.z).addScaledVector(arah, jarak), arah, kotakBenda(w, d.obj));
          const C = P.C || grip;
          g._titik.push({ pos: berdiri, hadap: Math.atan2(C.x - berdiri.x, C.z - berdiri.z), y: grip.y });
          g._kerja.push({ t: d.dari, pos: berdiri, W: C.clone(), N: d.N.clone(), tangan: rig.kind === 'hammer', L: C.clone().sub(kotakBenda(w, d.obj).getCenter(new THREE.Vector3())) });
        });
        for (let i = 1; i < g._titik.length; i++) if (g._titik[i].pos.distanceTo(g._titik[i - 1].pos) > .6) { // terlalu jauh untuk digeser: potong
          const a = rig.tugas[i - 1].sampai, b = rig.tugas[i].dari; sh._lompat.push(g._titik[i].lompat = a + (b - a) * .6);
        }
      } else {
        const J = jangkar(w, g.ke); g._jangkar = J;
        const C = J.dasar, arah = dariSudut(g.sisi ?? 0), jarak = g.jarak ?? (g.clip === 'raih' ? .5 : .62) * sk;
        const berdiri = luarKotak(new THREE.Vector3(C.x, 0, C.z).addScaledVector(arah, jarak), arah, kotakBenda(w, null));
        g._titik.push({ pos: berdiri, hadap: Math.atan2(C.x - berdiri.x, C.z - berdiri.z) });
        g._kerja.push({ t: g.at || 0, pos: berdiri, W: C.clone() });
      }
    }
    daftar.push({ id, pos: segs[0]._titik[0].pos.clone(), kerja: segs.flatMap((g) => g._kerja) });
  }
  sh._tokoh = daftar;
}

// klip yang ditujukan ke penonton: tokoh menoleh badan ke kamera
const KE_KAMERA = new Set(['angkatbahu', 'tolak', 'cheer', 'think', 'ouch']);
export function hadapKamera(w, sh, lt, pos) {
  for (const [id, p] of w.people) {
    const spec = sh.act?.[id]; if (!spec || !p.root.visible) continue;
    const g = segAktif(typeof spec === 'string' ? { clip: spec } : spec, lt); if (!KE_KAMERA.has(g.clip)) continue;
    const k = g.at ? smooth(clamp((lt - g.at) / .5)) : 1, r = p.root;
    r.rotation.y = putarSudut(r.rotation.y, Math.atan2(pos.x - r.position.x, pos.z - r.position.z), k * .9);
    r.updateWorldMatrix(true, true);
  }
}

const badan = (y) => ({ crouch: clamp((.98 - y) * .95, 0, .55), lean: clamp((1.32 - y) * 30, 0, 34) });

// dipanggil tiap bingkai SESUDAH alat diposekan: letakkan tokoh dan kembalikan target tangannya
export function gerakTokoh(w, sh, id, spec, lt, plan, alatObj) {
  const p = w.people.get(id), g = segAktif(spec, lt); if (!p) return null;
  const g0 = segKerja(spec)[0], t0 = g0?._titik?.[0]; if (t0 && !KERJA.has(g.clip)) { p.root.position.set(t0.pos.x, 0, t0.pos.z); p.root.rotation.set(0, t0.hadap, 0); p.root.updateWorldMatrix(true, true); }
  if (!KERJA.has(g.clip)) return null;
  const root = p.root, sk = (p.height || 1.8) / 1.8, ikut = {};
  let t = g._titik?.[0]; if (!t) return null;
  if (g.clip === 'pakai') {
    const rig = plan.rig, L = rig.tugas; let i = 0; while (i < L.length - 1 && lt >= (g._titik[i + 1].lompat ?? L[i + 1].dari)) i++;
    t = g._titik[i]; let pos = t.pos, hadap = t.hadap; const d = L[i], next = L[i + 1];
    if (next && lt > d.sampai && g._titik[i + 1].lompat == null) { const x = smooth(clamp((lt - d.sampai) / Math.max(.15, next.dari - d.sampai))); pos = t.pos.clone().lerp(g._titik[i + 1].pos, x); hadap = putarSudut(t.hadap, g._titik[i + 1].hadap, x); }
    root.position.set(pos.x, 0, pos.z); root.rotation.set(0, hadap, 0);
    if (!alatObj) return null; alatObj.updateWorldMatrix(true, true);
    const G = GENGGAM[rig.kind];
    for (const h of ['R', 'L']) if (G[h]) ikut[h] = alatObj.localToWorld(V(G[h]));
    Object.assign(ikut, badan(ikut.R.y));
    if (rig.kind === 'hammer') { const b = badan(t.y); // dari pose yang dihitung sekali di awal, bukan dari bingkai yang kebetulan dirender dulu
      ikut.crouch = b.crouch; ikut.lean = b.lean; } // ayunan tidak membuat badan naik-turun
    if (rig.kind === 'welder') ikut.topeng = true;
  } else {
    root.position.set(t.pos.x, 0, t.pos.z); root.rotation.set(0, t.hadap, 0);
    const C = g._jangkar.kini(), depan = new THREE.Vector3(Math.sin(t.hadap), 0, Math.cos(t.hadap)), kiri = new THREE.Vector3(depan.z, 0, -depan.x), dt = lt - (g.at || 0);
    if (g.clip === 'raih') {
      const lepas = g.sampai != null ? smooth(clamp((lt - g.sampai) / .35)) : 0; if (lepas >= 1) return { lepas: true };
      const tujuan = C.clone(); if (lepas) tujuan.lerp(root.position.clone().addScaledVector(depan, .2).setY(.95), lepas);
      if (g.tangan === 'LR') { ikut.L = tujuan.clone().addScaledVector(kiri, .17); ikut.R = tujuan.clone().addScaledVector(kiri, -.17); }
      else ikut.R = tujuan;
      Object.assign(ikut, badan(tujuan.y));
      if (g.putar) ikut.R.addScaledVector(kiri, Math.sin(dt * 7) * .05).add(new THREE.Vector3(0, Math.cos(dt * 7) * .05, 0));
    } else if (g.clip === 'cat') { // kuas menyapu naik-turun dan bergeser
      const u = C.clone().addScaledVector(kiri, Math.sin(dt * 2.1) * (g.lebar ?? .26)); u.y += Math.sin(dt * 9) * .09; u.z += 0;
      const dari = root.position.clone().addScaledVector(depan, .16 * sk).addScaledVector(kiri, -.2 * sk).setY(Math.max(u.y + .18, .8));
      const arah = u.clone().sub(dari).normalize(), tangan = u.clone().addScaledVector(arah, -.3);
      ikut.R = tangan; ikut.L = root.position.clone().addScaledVector(depan, .22).addScaledVector(kiri, .24).setY(.95);
      ikut.alat = [{ kind: 'kuas', pos: tangan, arah }];
      Object.assign(ikut, badan(tangan.y));
    } else { // tuang: ember diangkat lalu dimiringkan ke arah benda
      const miring = smooth(clamp((dt - .35) / .5));
      const ember = root.position.clone().addScaledVector(depan, .42 * sk); ember.y = lerp(1.0, Math.max(1.02, C.y + .42), smooth(clamp(dt / .5)));
      const q = new THREE.Quaternion().setFromAxisAngle(kiri, miring * 1.9);
      ikut.L = ember.clone().addScaledVector(kiri, .17); ikut.R = ember.clone().addScaledVector(kiri, -.17);
      ikut.alat = [{ kind: 'ember', pos: ember, quat: q }];
      ikut.curah = { dari: ember.clone().addScaledVector(depan, .16).setY(ember.y - .02), ke: C, mulai: (g.at || 0) + .65, lt };
      ikut.crouch = .03; ikut.lean = 8 + 8 * miring;
    }
  }
  root.updateWorldMatrix(true, true);
  return ikut;
}
