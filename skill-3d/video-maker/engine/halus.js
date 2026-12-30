// Kamera "halus" (bawaan, v19): satu gerakan menerus yang meluncur ke benda saat namanya disebut. TIDAK mengikuti musik:
// tanpa potongan beat, tanpa hentakan atau denyut zoom. Potong hanya bila adegan pindah tempat jauh.
// Seluruh jalur kamera dihitung sekali di awal dari keadaan dasar benda, jadi sama di bingkai mana pun.
import { THREE } from './mat.js';
import { subjectInfo } from './camera.js';
import { gerakAlat, ukur, terangi } from './farming.js';
import { clamp, lerp, rad, noise1 } from './util.js';

const RAPAT = { x: 1.02, y: .74, d: .86 }; // seberapa penuh subjek mengisi bingkai (v30: lebih dekat)
const FOV = 50, AWAL = .35, LUNCUR = 1.3, JEDA = 2.0, JAUH = 2.5;
const putar = (a, b) => ((b - a + 540) % 360) - 180; // selisih sudut terpendek
const azimut = (x, z) => Math.atan2(x, z) * 180 / Math.PI;
// tugas tokoh yang sedang/segera dikerjakan pada waktu lt
const tugasKini = (o, lt) => { let k = o.kerja?.[0]; for (const x of o.kerja || []) if (x.t <= lt + .6) k = x; return k; };
// sudut kamera yang memperlihatkan titik kerja DAN tokohnya: dari samping / serong depan tokoh, menghadap bidang yang dikerjakan.
// Dinilai untuk SEMUA tempat kerja di shot itu, karena tokoh bisa berpindah saat kamera tetap.
function pilihSudut(T, c, az) {
  let hasil = az, nilai = Infinity;
  for (let g = -180; g < 180; g += 4) {
    const a = az + g; let n = Math.abs(g) * .25;
    for (const o of T) for (const k of o.kerja?.length ? o.kerja : [null]) {
      const asal = k ? k.W : c, pos = k ? k.pos : o.pos, bagi = o.kerja?.length || 1;
      if (Math.hypot(pos.x - asal.x, pos.z - asal.z) < .2) continue;
      const beta = Math.abs(putar(azimut(pos.x - asal.x, pos.z - asal.z), a));
      if (!k) { n += Math.max(0, 48 - beta) * 2; continue; }
      n += (beta < 85 ? (85 - beta) * 2 : Math.max(0, beta - 130) * 1.4) / bagi;
      if (k.tangan && putar(azimut(pos.x - asal.x, pos.z - asal.z), a) < 0) n += 30 / bagi; // dari sisi kanan tokoh: tangan yang memegang alat tidak tertutup badan
      if (k.L && Math.hypot(k.L.x, k.L.z) > .2) n += Math.max(0, Math.abs(putar(azimut(k.L.x, k.L.z), a)) - 80) * 1.2 / bagi; // titik kerja di sisi benda yang menghadap kamera
      if (k.N && Math.hypot(k.N.x, k.N.z) > .3) n += Math.max(0, Math.abs(putar(azimut(k.N.x, k.N.z), a)) - 55) * 1.6 / bagi;
    }
    if (n < nilai) { nilai = n; hasil = a; }
  }
  return hasil;
}
// bingkai yang memuat benda DAN tokoh: hitung jarak dari semua titik sudut. alat = bidikan dekat alat (cukup badan atas)
function muatTokoh(sh, c, dims, az, el, d, aspect, bobot, lt, alat) {
  const babak = (x) => (sh._lompat || []).filter((v) => v <= x + 1e-6).length, ini = babak(lt); // hanya tempat kerja di antara dua potongan
  const T = (sh._tokoh || []).map((o) => { const kerja = o.kerja?.filter((k) => babak(k.t) === ini); return { ...o, kerja, pos: kerja?.[0]?.pos || o.pos }; }).filter((o) => Math.hypot(o.pos.x - c.x, o.pos.z - c.z) < 4.5); if (!T.length) return { c, az, d };
  az = pilihSudut(T, c, az);
  const titik = [], h = (dims || new THREE.Vector3(.6, .6, .6)).clone().multiplyScalar(.5);
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) titik.push(new THREE.Vector3(c.x + x * Math.min(h.x, .8), c.y + y * Math.min(h.y, .8), c.z + z * Math.min(h.z, .8)));
  const badanT = [];
  for (const o of T) for (const p of o.kerja?.length ? o.kerja.map((k) => k.pos) : [o.pos]) for (const x of [-.26, .26]) for (const y of alat ? [.75, 1.72] : [.35, 1.85]) badanT.push(new THREE.Vector3(p.x + x, y, p.z), new THREE.Vector3(p.x, y, p.z + x)); // SEMUA tempat berdirinya: tokoh bisa berpindah saat kamera tetap
  const tengah = new THREE.Box3().setFromPoints(titik.concat(badanT)).getCenter(new THREE.Vector3());
  const t = c.clone().lerp(tengah, bobot);
  const a = rad(az), l = rad(el), f = new THREE.Vector3(-Math.sin(a) * Math.cos(l), -Math.sin(l), -Math.cos(a) * Math.cos(l)), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  const th = Math.tan(rad(FOV) / 2), tx = th * aspect * RAPAT.x, ty = th * RAPAT.y; let perlu = 0;
  for (const p of titik.concat(badanT)) { const q = p.clone().sub(t); perlu = Math.max(perlu, Math.abs(q.dot(r)) / tx - q.dot(f), Math.abs(q.dot(u)) / ty - q.dot(f)); }
  const jarak = clamp(Math.max(d, perlu), 1.35, 6.4); t.y -= jarak * th * .05; // isi bingkai sedikit di atas teks
  return { c: t, az, d: jarak };
}
// tokoh berpindah tempat di pergantian shot: kamera harus memotong, bukan meluncur (meluncur memperlihatkan tokoh meloncat)
const pindahTokoh = (a, b) => Object.values(b.act || {}).some((x) => x?.clip === 'push' || x?.segs?.some((s) => s.clip === 'dorong')) /* benda didorong: kamera harus sudah di tempatnya, bukan mengejar */ || (b._tokoh || []).some((o) => { const d = (a._tokoh || []).find((x) => x.id === o.id); if (!d) return true; const akhir = d.kerja?.length ? d.kerja[d.kerja.length - 1].pos : d.pos; return Math.hypot(akhir.x - o.pos.x, akhir.z - o.pos.z) > .25; });
const lunak = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };

// pergeseran benda yang dipindah `do.move`, pada waktu lt di dalam shot
function geserAkhir(w, sh, id, lt) {
  const v = new THREE.Vector3(), o = w.items.get(id); if (!o) return v;
  for (const op of sh.do || []) {
    if (op.id !== id || !op.move) continue;
    const x = clamp((lt - (op.at || 0)) / (op.dur || sh.t1 - sh.t0)), k = op.ease === 'in' ? x ** 2 : op.ease === 'linear' ? x : x * x * (3 - 2 * x), b = o.userData.base.p, from = op.move.from || [b.x, b.y, b.z], to = op.move.to;
    v.set(lerp(from[0], to[0], k) - b.x, lerp(from[1], to[1], k) - b.y, lerp(from[2], to[2], k) - b.z);
  }
  return v;
}

// urutan sasaran satu shot beserta waktunya
function jadwal(sh, plan) {
  const cs = sh.cam || {}, dur = sh.t1 - sh.t0, sama = (a, b) => a && a.on === b.on && a.az === b.az && a.jarak === b.jarak;
  let urut;
  if (cs.benda) {
    const d = plan.daftar.filter((e, i) => !sama(plan.daftar[i - 1], e));
    urut = d.map((e, i) => { const ev = plan.events.find((x) => x.on === e.on); return { e, t: e.t != null ? sh.t0 + e.t : i === 0 ? sh.t0 : ev ? ev.t : sh.t0 + i / d.length * dur }; }); // `t` pada sasaran = waktu pindah yang ditentukan sendiri
  } else {
    const d0 = plan.daftar.find((e) => e.on === sh.on) || plan.daftar[0];
    urut = [{ e: d0, t: sh.t0 }, ...plan.events.map((x) => ({ e: x, t: x.t }))].filter((u, i, a) => !i || u.e.on !== a[i - 1].e.on);
  }
  urut.sort((a, b) => a.t - b.t);
  const pakai = [];
  const jeda = cs.jeda ?? (cs.benda ? 1.5 : JEDA); // sasaran yang dipilih sendiri boleh lebih rapat
  for (const u of urut) if (!pakai.length || (u.t - pakai[pakai.length - 1].t >= jeda && sh.t1 - u.t >= 1.2)) pakai.push(u);
  for (const T of sh._lompat || []) { // tokoh pindah jauh: satu kunci potong tepat di saat itu, tanpa luncuran lain di dekatnya
    const tt = sh.t0 + T, e = (urut.find((u) => u.t >= tt - .3) || urut[urut.length - 1]).e;
    for (let i = pakai.length - 1; i > 0; i--) if (Math.abs(pakai[i].t - tt) < 1.0) pakai.splice(i, 1);
    pakai.push({ e, t: tt, potong: true });
  }
  return pakai.sort((a, b) => a.t - b.t);
}

export function kunciHalus(w, sh, plan, aspect, bt, kunci) {
  if (!plan.daftar?.length) return;
  const cs = sh.cam || {}, lebar = 2 * Math.tan(rad(FOV) / 2) * aspect;
  const bawah = Math.max(1.3, Math.min(2, (plan.bid || 0) * 1.55));
  let azShot = null;
  jadwal(sh, plan).forEach((u, urutan) => {
    const s = ukur(w, sh, { ...u.e }, plan.induk), n = kunci.length;
    let az = s.az ?? s.sisi ?? cs.az ?? 30;
    az += [-22, 16, -4][n % 3] * (s.az == null ? 1 : .4);
    // jangan berputar jauh dalam satu luncuran: itu terasa seperti sentakan
    if (n) { const batas = s.az != null ? 180 : s.sisi == null ? 65 : 85; az = kunci[n - 1].az + clamp(putar(kunci[n - 1].az, az), -batas, batas); } // 180 = sudut pilihan sendiri tidak dibatasi
    // diperiksa TERAKHIR: benda memanjang tidak dilihat dari ujungnya
    if (s.az == null && s.memanjang) { const q = Math.sin(rad(az)); if (Math.abs(q) > .86) az = (q >= 0 ? 1 : -1) * (Math.cos(rad(az)) >= 0 ? 52 : 128); }
    let el = [19, 27, 14][n % 3]; if (s.rendah) el = clamp(el, 2, 12); if (s.tinggi) el = clamp(el, 24, 50); if (s.el != null) el = s.el;
    let info;
    if (s.on === 'alat') { const g = gerakAlat(w, plan, sh, sh.t0, bt, azShot ?? az); info = subjectInfo(w, g); s.diag = info.dims.length(); g.visible = false; }
    else info = subjectInfo(w, s.on, s.part);
    const c = info.c.clone(); c.y = Math.max(c.y, .15); if (s.off) c.add(new THREE.Vector3(...s.off));
    let d = (s.jarak ? s.jarak : Math.max(bawah * .9, clamp((s.diag || .9) / ((s.fill || .8) * lebar), bawah, 4.6))) * 1.06 * (s.pas ? 1 / 1.06 : RAPAT.d);
    const alat = s.on === 'alat';
    if (sh._tokoh?.length && !s.dekat) { const m = muatTokoh(sh, c, info.dims, az, el, d, aspect, s.bobot ?? (alat ? .4 : .55), u.t - sh.t0, alat); c.copy(m.c); az = m.az; d = m.d; }
    const ikut = s.on !== 'alat' && (sh.do || []).some((o) => o.id === s.on && o.move) ? s.on : null;
    if (azShot == null) azShot = az;
    kunci.push({ sh, t: u.t, awalShot: urutan === 0, potong: u.potong, c, az, el, d, ikut, awal: ikut ? geserAkhir(w, sh, ikut, u.t - sh.t0) : new THREE.Vector3(), akhir: ikut ? geserAkhir(w, sh, ikut, sh.t1 - sh.t0) : new THREE.Vector3() });
  });
  plan.azAlat = azShot ?? 30;
}

export function bingkaiHalus(cam, w, kunci, plan, sh, t, aspect, bt) {
  gerakAlat(w, plan, sh, t, bt, plan.azAlat ?? 30);
  const mulai = (k) => k.t - (k.awalShot || k.potong ? 0 : AWAL);
  let i = 0; while (i < kunci.length - 1 && t >= mulai(kunci[i + 1])) i++;
  const k = kunci[i], p = i ? kunci[i - 1] : k;
  const hidup = (x) => { const v = new THREE.Vector3(); if (x.ikut && x.sh === sh) { const o = w.items.get(x.ikut); if (o?.userData.base) v.subVectors(o.position, o.userData.base.p); } else v.copy(x.akhir); return v; };
  const tujuan = k.c.clone().add(hidup(k)), asal = p === k ? tujuan.clone() : p.c.clone().add(p.sh === sh ? hidup(p) : p.akhir);
  // potong bila pindah tempat, atau benda melompat kembali ke awal di pergantian shot (meluncur ke sana malah menyorot tanah kosong)
  const potong = k.potong || p.c.clone().add(p.akhir).distanceTo(k.c.clone().add(k.awal)) > (p.sh === k.sh ? JAUH : 1.4) || (p.sh !== k.sh && pindahTokoh(p.sh, k.sh));
  const beda = putar(p.az, k.az);
  // makin jauh jalannya makin lama, tapi selalu selesai sebelum luncuran berikutnya mulai
  const jalan = p.d * Math.abs(beda) * Math.PI / 180 + p.c.distanceTo(k.c) + Math.abs(k.d - p.d);
  const lama = Math.min(clamp(LUNCUR + jalan * .28, LUNCUR, 2.4), kunci[i + 1] ? mulai(kunci[i + 1]) - mulai(k) : 9);
  const u = p === k || potong ? 1 : lunak((t - mulai(k)) / lama);
  const target = asal.lerp(tujuan, u);
  let az = p.az + beda * u, el = lerp(p.el, k.el, u), d = lerp(p.d, k.d, u) * (1 + .14 * Math.sin(Math.PI * u) * Math.min(1, Math.abs(beda) / 90));
  // gerak napas yang menerus (tidak terikat musik) supaya gambar tidak pernah diam
  az += 6 * Math.sin(t * .43) + 2 * Math.sin(t * .97 + 1); d *= 1 + .045 * Math.sin(t * .31 + .6);
  const a = rad(az), l = rad(el);
  const pos = target.clone().add(new THREE.Vector3(Math.sin(a) * Math.cos(l), Math.sin(l), Math.cos(a) * Math.cos(l)).multiplyScalar(d));
  pos.y = Math.max(pos.y, .38);
  const g = .003; pos.x += noise1(t * .9, 1) * g; pos.y += noise1(t * 1.1, 2) * g;
  cam.fov = FOV; cam.aspect = aspect; cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(target);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  terangi(w, pos, target);
  return { target, pos };
}
