// Kamera "halus" (bawaan, v19): satu gerakan menerus yang meluncur ke benda saat namanya disebut. TIDAK mengikuti musik:
// tanpa potongan beat, tanpa hentakan atau denyut zoom. Potong hanya bila adegan pindah tempat jauh.
// Seluruh jalur kamera dihitung sekali di awal dari keadaan dasar benda, jadi sama di bingkai mana pun.
import { THREE } from './mat.js';
import { subjectInfo } from './camera.js';
import { gerakAlat, ukur, terangi } from './farming.js';
import { clamp, lerp, rad, noise1 } from './util.js';

const FOV = 50, AWAL = .35, LUNCUR = 1.3, JEDA = 2.0, JAUH = 2.5;
const putar = (a, b) => ((b - a + 540) % 360) - 180; // selisih sudut terpendek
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
    urut = d.map((e, i) => { const ev = plan.events.find((x) => x.on === e.on); return { e, t: i === 0 ? sh.t0 : ev ? ev.t : sh.t0 + i / d.length * dur }; });
  } else {
    const d0 = plan.daftar.find((e) => e.on === sh.on) || plan.daftar[0];
    urut = [{ e: d0, t: sh.t0 }, ...plan.events.map((x) => ({ e: x, t: x.t }))].filter((u, i, a) => !i || u.e.on !== a[i - 1].e.on);
  }
  urut.sort((a, b) => a.t - b.t);
  const pakai = [];
  const jeda = cs.benda ? 1.5 : JEDA; // sasaran yang dipilih sendiri boleh lebih rapat
  for (const u of urut) if (!pakai.length || (u.t - pakai[pakai.length - 1].t >= jeda && sh.t1 - u.t >= 1.2)) pakai.push(u);
  return pakai;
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
    const d = (s.jarak ? s.jarak : Math.max(bawah * .9, clamp((s.diag || .9) / ((s.fill || .8) * lebar), bawah, 4.6))) * 1.06;
    const ikut = s.on !== 'alat' && (sh.do || []).some((o) => o.id === s.on && o.move) ? s.on : null;
    if (azShot == null) azShot = az;
    kunci.push({ sh, t: u.t, awalShot: urutan === 0, c, az, el, d, ikut, awal: ikut ? geserAkhir(w, sh, ikut, u.t - sh.t0) : new THREE.Vector3(), akhir: ikut ? geserAkhir(w, sh, ikut, sh.t1 - sh.t0) : new THREE.Vector3() });
  });
  plan.azAlat = azShot ?? 30;
}

export function bingkaiHalus(cam, w, kunci, plan, sh, t, aspect, bt) {
  gerakAlat(w, plan, sh, t, bt, plan.azAlat ?? 30);
  const mulai = (k) => k.t - (k.awalShot ? 0 : AWAL);
  let i = 0; while (i < kunci.length - 1 && t >= mulai(kunci[i + 1])) i++;
  const k = kunci[i], p = i ? kunci[i - 1] : k;
  const hidup = (x) => { const v = new THREE.Vector3(); if (x.ikut && x.sh === sh) { const o = w.items.get(x.ikut); if (o?.userData.base) v.subVectors(o.position, o.userData.base.p); } else v.copy(x.akhir); return v; };
  const tujuan = k.c.clone().add(hidup(k)), asal = p === k ? tujuan.clone() : p.c.clone().add(p.sh === sh ? hidup(p) : p.akhir);
  // potong bila pindah tempat, atau benda melompat kembali ke awal di pergantian shot (meluncur ke sana malah menyorot tanah kosong)
  const potong = p.c.clone().add(p.akhir).distanceTo(k.c.clone().add(k.awal)) > (p.sh === k.sh ? JAUH : 1.4);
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
