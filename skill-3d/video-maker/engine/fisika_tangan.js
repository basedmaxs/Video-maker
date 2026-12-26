// Alat di TANGAN tokoh dengan fisika (v22). Dipakai engine/motion.js.
// Ayunan pukul (palu, kapak, beliung): pengungkit dengan massa — tangan mengangkat (pegas-redam), mengayun makin cepat (torsi + gravitasi),
// menumbuk, memantul/menancap. Menggali & menyapu: pose kunci diikuti pegas (ada kelembaman dan sedikit kebablasan).
// Serpihan/percikan/bongkah tanah: balistik g = 9,8 m/s2 dan memantul di tanah. Semua dihitung dari lt, jadi aman untuk render per potongan.
// Koordinat = kerangka tokoh 1,8 m (x kiri, y atas, z depan).
import { THREE } from './mat.js';
import { clamp, lerp, noise1 } from './util.js';
import { balistik, baca, DT } from './fisika.js';

// angkat/kena = nomor keyframe di ACTIONS; a = percepatan ayunan (satuan "busur"/dtk2; besar = ringan); e = pantulan; mulai = bagian periode saat ayunan turun
export const PUKUL = {
  hammer: { angkat: 1, kena: 2, a: 62, e: .3, mulai: .6, ujung: [.38, .08], sfx: 'palu', serpih: ['#ffd27a', '#fff3b0'], api: true },
  chop: { angkat: 1, kena: 2, a: 44, e: .06, mulai: .62, ujung: [.83, .11], sfx: 'palu_kayu', serpih: ['#d9a860', '#a8713a', '#efd2a0'] },
  pickaxe: { angkat: 1, kena: 2, a: 34, e: .12, mulai: .6, ujung: [.98, .31], sfx: 'palu', serpih: ['#9aa0a8', '#6f757d', '#c4c8ce'], debu: true },
};
const PEGAS = { dig: { wn: [8, 14, 6.5, 13, 9, 8], zeta: [.9, .72, .8, .55, .9, .85] }, sweep: { wn: [11, 11, 11], zeta: [.7, .7, .7] } };
const simpanan = {};

function simPukul(name, T) {
  if (simpanan[name]) return simpanan[name];
  const c = PUKUL[name], S = [], lama = T * 1.02, turun = c.mulai * T; let s = 0, v = 0, kena = null;
  for (let i = 0; i * DT <= lama; i++) {
    const t = i * DT; let a;
    if (t < turun) { const wn = 6.6 / (turun * .72); a = wn * wn * (1 - s) - 2 * .85 * wn * v; } // mengangkat lalu menahan
    else if (kena == null) a = -c.a * (1 - .25 * s); // ayunan: torsi tangan + gravitasi (makin cepat mendekati bawah)
    else a = -14 - 9 * v; // sesudah tumbukan: beban menahan alat di bawah
    v += a * DT; s += v * DT;
    if (s <= 0) { s = 0; if (kena == null && t >= turun) { kena = { t, v: -v }; v = -v * c.e; } else v = Math.abs(v) > .5 ? Math.abs(v) * .2 : 0; }
    S.push(s);
  }
  return (simpanan[name] = { S, kena: kena || { t: turun + .2, v: 5 } });
}

const campur = (A, B, k) => { const o = {}; for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) { const a = A[key] ?? B[key], b = B[key] ?? a; o[key] = Array.isArray(a) ? a.map((x, j) => lerp(x, b[j], k)) : lerp(a, b, k); } return o; };

// pose kunci diikuti pegas-redam; periode kedua yang direkam (sudah mapan)
function simPegas(name, A) {
  if (simpanan[name]) return simpanan[name];
  const cfg = PEGAS[name], F = A.frames, T = A.period, kunci = Object.keys(F[0][1]), datar = (p) => kunci.flatMap((k) => (Array.isArray(F[0][1][k]) ? p[k] ?? F[0][1][k] : [p[k] ?? F[0][1][k]]));
  const nilai = F.map((f) => datar(f[1])), x = nilai[0].slice(), v = x.map(() => 0), rek = [];
  for (let i = 0; i * DT < T * 3; i++) {
    const u = ((i * DT) / T) % 1; let j = 0; while (j < F.length - 2 && F[j + 1][0] <= u) j++;
    const tuju = nilai[j + 1], wn = cfg.wn[j] ?? 10, z = cfg.zeta[j] ?? .8;
    for (let n = 0; n < x.length; n++) { v[n] += (wn * wn * (tuju[n] - x[n]) - 2 * z * wn * v[n]) * DT; x[n] += v[n] * DT; }
    if (i * DT >= T * 2) rek.push(x.slice());
  }
  return (simpanan[name] = { rek, kunci, F });
}

export function poseFisika(name, A, lt, biasa) {
  const T = A.period;
  if (PUKUL[name]) {
    const c = PUKUL[name], sim = simPukul(name, T), u = ((lt % T) + T) % T, s = baca(sim.S, u);
    const k = campur(A.frames[c.kena][1], A.frames[c.angkat][1], s);
    const x = u - sim.kena.t; // hentakan di badan dan alat sesaat setelah tumbukan
    if (x > 0 && x < .3) { const g = Math.exp(-x * 14); k.crouch = (k.crouch || 0) + .03 * g; k.lean = (k.lean || 0) + 4 * g; k.phi += Math.sin(x * 75) * 4.5 * Math.exp(-x * 20); }
    return k;
  }
  if (PEGAS[name]) {
    const sim = simPegas(name, A), f = (((lt % T) + T) % T) / DT, i = Math.floor(f) % sim.rek.length, a = sim.rek[i], b = sim.rek[(i + 1) % sim.rek.length], w = f - Math.floor(f);
    const out = {}; let n = 0; for (const key of sim.kunci) { const v0 = sim.F[0][1][key]; if (Array.isArray(v0)) { out[key] = v0.map(() => { const y = lerp(a[n], b[n], w); n++; return y; }); } else { out[key] = lerp(a[n], b[n], w); n++; } }
    return out;
  }
  if (name === 'grind' && biasa.p) { // motor bergetar dan sesekali menendang balik
    const x = ((lt % .9) + .9) % .9, tendang = lt > .9 ? Math.exp(-x * 9) * Math.sin(Math.min(x * 18, Math.PI)) : 0;
    return { ...biasa, p: [biasa.p[0] + noise1(lt * 41, 1) * .005, biasa.p[1] + tendang * .06 + noise1(lt * 47, 2) * .005, biasa.p[2] - tendang * .03], phi: biasa.phi - tendang * 9 };
  }
  if (name === 'weld' && biasa.p) return { ...biasa, p: [biasa.p[0] + noise1(lt * 23, 3) * .004, biasa.p[1] + noise1(lt * 29, 4) * .004, biasa.p[2]] };
  return biasa;
}

// ---------------------------------------------------------------- serpihan, percikan, bongkah (koordinat akar tokoh)
const ATAS = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
const acak = (i, k = 0) => { const x = Math.sin(i * 12.9898 + k * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); };
const antara = (a, b, i, k) => a + (b - a) * acak(i, k);
// titik di alat (y sepanjang gagang, z tebal kepala) untuk pose k
const titik = (k, y, z, s) => { const f = k.phi * Math.PI / 180, c = Math.cos(f), n = Math.sin(f); return new THREE.Vector3(k.p[0], k.p[1] + c * y - n * z, k.p[2] + n * y + c * z).multiplyScalar(s); };

export function efekTangan(mot, name, A, lt, s, biasa) {
  const E = mot.efek || (mot.efek = buat(mot.a.root)); E.bara.count = 0; E.butir.count = 0;
  const pose = (t) => poseFisika(name, A, t, biasa(t));
  const taruh = (mesh, p, q, sx, sy, sz, warna) => { const i = mesh.count; if (i >= mesh.instanceMatrix.count) return; _m.compose(p, q, _s.set(sx, sy, sz)); mesh.setMatrixAt(i, _m); mesh.setColorAt(i, _c.set(warna)); mesh.count = i + 1; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; };
  const api = (p0, v0, umur, hidup) => { if (umur < 0 || umur > hidup) return; const b = balistik(p0, v0, umur), laju = b.v.length(), x = umur / hidup; _q.setFromUnitVectors(ATAS, laju > .05 ? b.v.clone().divideScalar(laju) : ATAS); const w = .008 * (1 - .5 * x); taruh(E.bara, b.p, _q, w, Math.max(w, Math.min(.08, laju * .02)), w, x < .3 ? '#fff3b0' : x < .65 ? '#ffb22e' : '#e0561a'); };
  const butir = (p0, v0, umur, hidup, r, warna, i) => { if (umur < 0 || umur > hidup) return; const b = balistik(p0, v0, umur, .22), jalan = b.v.lengthSq() > 0; _q.setFromEuler(new THREE.Euler(jalan ? umur * 11 + i : 0, i * 1.7, jalan ? umur * 8 : 0)); taruh(E.butir, b.p, _q, r, r * .55, r * .75, warna); };
  const T = A.period;
  if (PUKUL[name]) {
    const c = PUKUL[name], tk = simPukul(name, T).kena.t;
    for (let n = Math.max(0, Math.floor((lt - tk - 1.4) / T)); n * T + tk <= lt; n++) {
      const te = n * T + tk, umur = lt - te, C = titik(pose(te), c.ujung[0], c.ujung[1], s);
      for (let i = 0; i < 14; i++) {
        const a = acak(i, n) * Math.PI * 2, r = antara(.5, 1.6, i, n + 3), v = new THREE.Vector3(Math.cos(a) * r, antara(.6, 2.2, i, n + 5), Math.sin(a) * r);
        if (c.api) api(C, v, umur, antara(.15, .45, i, n + 7)); else butir(C, v, umur, 1.3, antara(.018, .045, i, n + 9) * s, c.serpih[i % c.serpih.length], i);
      }
      if (c.debu && umur < .6) for (let i = 0; i < 6; i++) { const a = i * 1.05, x = umur / .6, r = (.05 * (1 - x) + .012) * s; butir(C.clone().add(new THREE.Vector3(Math.cos(a) * x * .28, x * .1, Math.sin(a) * x * .28)), new THREE.Vector3(), 0, 1, r, '#cdbfa4', i); }
    }
  } else if (name === 'dig') { // tanah tercongkel saat ditancap, lalu terlempar dari mata sekop saat diayun
    for (let n = Math.max(0, Math.floor(lt / T) - 1); n * T <= lt; n++) {
      for (let i = 0; i < 12; i++) { const te = (n + .3) * T + i * .006, C = titik(pose(te), 1.38, 0, s); butir(C, new THREE.Vector3(antara(-.7, .7, i, n), antara(.4, 1.4, i, n + 1), antara(-.7, .7, i, n + 2)), lt - te, 1.2, antara(.02, .045, i, n) * s, i % 2 ? '#6b4a2b' : '#8a623a', i); }
      for (let i = 0; i < 34; i++) { const te = (n + .7) * T + i * .006; if (lt < te) continue; const C = titik(pose(te), 1.36, antara(-.05, .05, i, n), s), D = titik(pose(te - .03), 1.36, 0, s), v = C.clone().sub(D).divideScalar(.03).clampLength(0, 2.3); v.x += antara(-.45, .45, i, n + 3); v.y += antara(.2, .9, i, n + 4); v.z += antara(-.3, .3, i, n + 5); butir(C, v, lt - te, 2.2, antara(.028, .065, i, n + 6) * s, i % 3 ? '#6b4a2b' : '#8a623a', i); }
    }
  } else if (name === 'grind' || name === 'weld') {
    const las = name === 'weld', laju = las ? 120 : 170, hidup = .6;
    for (let n = Math.max(0, Math.floor((lt - hidup) * laju)); n <= Math.floor(lt * laju); n++) {
      const te = n / laju; if (te < .3) continue; // alat baru menyala setelah tangan sampai
      const k = pose(te), C = las ? titik(k, .57, 0, s) : titik(k, .32, .11, s);
      const v = las ? new THREE.Vector3(antara(-1.1, 1.1, n, 1), antara(.2, 1.7, n, 2), antara(-1.1, 1.1, n, 3)) : new THREE.Vector3(antara(-.5, .5, n, 1), antara(-.1, 1.4, n, 2), antara(1.2, 3, n, 3));
      api(C, v, lt - te, antara(.2, hidup, n, 4));
    }
  }
}
function buat(root) {
  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); const c = new THREE.Color('#fff'); for (let i = 0; i < n; i++) m.setColorAt(i, c); m.count = 0; m.frustumCulled = false; root.add(m); return m; };
  return { bara: inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 220), butir: inst(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), 220) };
}

// waktu tumbukan untuk efek suara: detik sejak aksi mulai
export function sfxAksi(name, A, lama) {
  const out = [];
  if (PUKUL[name]) { const tk = simPukul(name, A.period).kena.t; for (let t = tk; t < lama; t += A.period) out.push({ t, n: PUKUL[name].sfx, vol: name === 'hammer' ? .6 : .8 }); }
  else if (name === 'dig') for (let t = .3 * A.period; t < lama; t += A.period) out.push({ t, n: 'palu_kayu', vol: .45 });
  else if (name === 'grind' || name === 'weld') { if (lama > .4) out.push({ t: .3, n: name === 'grind' ? 'gerinda' : 'las', vol: .6, dur: lama - .3 }); }
  return out;
}
