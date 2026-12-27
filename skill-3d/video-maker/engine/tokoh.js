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

export const KERJA = new Set(['pakai', 'raih', 'cat', 'tuang', 'dorong']);
const V = (a) => new THREE.Vector3(...a), ATAS = new THREE.Vector3(0, 1, 0);
// genggaman pada alat (koordinat alat, sebelum skala)
const GENGGAM = { hammer: { R: [0, .06, 0] }, grinder: { R: [.12, .29, 0], L: [0, .04, 0] }, welder: { R: [0, .09, 0] }, drill: { R: [0, .05, -.12], L: [0, .13, -.01] } };
// arah gagang di koordinat alat (kelingking -> ibu jari) dan arah hadap telapak: 'kiri' (tokoh), 'atas', 'bawah'
const GAGANG = { hammer: { R: [[0, 1, 0], 'kiri'] }, grinder: { R: [[1, 0, 0], null], L: [[0, 1, 0], 'kanan'] }, welder: { R: [[0, 1, 0], 'kiri'] }, drill: { R: [[0, 0, 1], 'kiri'], L: [[0, 1, 0], 'atas'] } };
const asli_turun = (ikut) => ikut.turun || 0;
// arah alat saat diistirahatkan: [sumbu y alat, sumbu z alat] dalam [kiri, atas, depan] tokoh
const SANTAI = { hammer: [[0, -.5, .87], [0, .87, .5]], grinder: [[1, -.25, .2], [0, .2, 1]], welder: [[0, -.75, .66], [0, .66, .75]], drill: [[0, -.85, .52], [0, .52, .85]] };
const tengahGrip = (G) => G.R.map((v, i) => (v + G.L[i]) / 2);
const putarSudut = (a, b, k) => a + (((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;

const segKerja = (spec) => (spec?.segs || [{ at: 0, ...spec }]).filter((g) => KERJA.has(g.clip));
const segAktif = (spec, lt) => { const s = spec?.segs || [{ at: 0, ...spec }]; let i = 0; while (i + 1 < s.length && s[i + 1].at <= lt) i++; return s[i]; };

// gestur 'lihat': mata dan kepala ke benda shot itu, bukan ke kamera
export function pandang(w, sh, spec, lt) {
  if (segAktif(spec, lt).clip !== 'lihat') return null;
  const o = w.items.get(sh.on); if (!o) return null; o.updateWorldMatrix(true, true);
  const b = new THREE.Box3().setFromObject(o); return b.isEmpty() ? null : b.getCenter(new THREE.Vector3()).toArray();
}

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
          const grip = V(rig.kind === 'grinder' ? tengahGrip(G) : G.R).multiplyScalar(rig.skala).applyQuaternion(P.quat).add(P.pos);
          const belakang = ATAS.clone().applyQuaternion(P.quat).negate();
          const sisi = Array.isArray(g.sisi) ? g.sisi[i] : g.sisi;
          const arah = sisi != null ? dariSudut(sisi) : datar(belakang, datar(d.G, new THREE.Vector3(0, 0, 1)));
          const nh = new THREE.Vector3(d.N.x, 0, d.N.z); // bidang tegak (depan/belakang): berdirinya harus di sisi bidang itu, bukan di seberang benda
          if (sisi == null && nh.length() > .5 && arah.dot(nh.normalize()) < .5) arah.addScaledVector(nh, 1.2).normalize();
          const jarak = (Array.isArray(g.jarak) ? g.jarak[i] : g.jarak) ?? .36 * sk;
          const berdiri = g.diam ? V([g.diam[0], 0, g.diam[1]]) /* satu tempat untuk semua tugas */ : luarKotak(new THREE.Vector3(grip.x, 0, grip.z).addScaledVector(arah, jarak), arah, kotakBenda(w, d.obj));
          const C = P.C || grip;
          g._titik.push({ pos: berdiri, hadap: Math.atan2(C.x - berdiri.x, C.z - berdiri.z), y: grip.y, grip: grip.clone(), C: C.clone() });
          g._kerja.push({ t: d.dari, pos: berdiri, W: C.clone(), N: d.N.clone(), tangan: rig.kind === 'hammer', L: C.clone().sub(kotakBenda(w, d.obj).getCenter(new THREE.Vector3())) });
        });
        for (let i = 1; i < g._titik.length; i++) if (g._titik[i].pos.distanceTo(g._titik[i - 1].pos) > .6) { // terlalu jauh untuk digeser: potong
          const a = rig.tugas[i - 1].sampai, b = rig.tugas[i].dari; sh._lompat.push(g._titik[i].lompat = a + (b - a) * .6);
        }
      } else {
        const J = jangkar(w, g.ke); g._jangkar = J;
        const C = J.dasar, arah = dariSudut(g.sisi ?? 0), jarak = g.jarak ?? (g.clip === 'raih' ? .5 : .62) * sk;
        const titikDiri = new THREE.Vector3(C.x, 0, C.z).addScaledVector(arah, jarak), berdiri = g.clip === 'dorong' ? titikDiri /* menempel pada benda */ : luarKotak(titikDiri, arah, kotakBenda(w, null));
        g._titik.push({ pos: berdiri, hadap: Math.atan2(C.x - berdiri.x, C.z - berdiri.z) });
        g._kerja.push({ t: g.at || 0, pos: berdiri, W: C.clone() });
      }
    }
    if (segs.some((g) => g.clip === 'dorong')) continue; // pendorong mengikuti benda: bingkai kameranya diatur cam.az/off shot itu
    daftar.push({ id, pos: segs[0]._titik[0].pos.clone(), kerja: segs.flatMap((g) => g._kerja) });
  }
  sh._tokoh = daftar;
}

// klip yang ditujukan ke penonton: tokoh menoleh badan ke kamera
const KE_KAMERA = new Set(['sajikan', 'angkatbahu', 'tolak', 'cheer', 'think', 'ouch']);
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

// jangkauan lengan: pose dicoba, lalu badan diputar, didekatkan, membungkuk, atau berjongkok sampai pergelangan benar-benar sampai.
// Semuanya dihitung ulang tiap bingkai dari sasaran saat itu (fungsi waktu), tanpa menyimpan apa pun antar bingkai.
export function dekatkan(w, p, spec, lt, ikut) {
  const av = p.avatar, root = p.root, sk = (p.height || 1.8) / 1.8; if (!av) return;
  const tangan = ['R', 'L'].filter((h) => ikut[h] && !(h === 'L' && (ikut.topeng || ikut.kiriBebas))); if (!tangan.length) return;
  const t0 = asli_turun(ikut); if (t0 >= .999) { ikut.crouch = 0; ikut.lean = 0; return; }
  const awal = root.position.clone(), yaw0 = root.rotation.y;
  const asli = ikut; if (asli.patokan) ikut = { ...asli, ...asli.patokan }; // ayunan palu: posisi badan dihitung dari titik pukul, bukan dari ayunan yang sedang berjalan
  const tengah = tangan.reduce((a, h) => a.add(ikut[h]), new THREE.Vector3()).multiplyScalar(1 / tangan.length);
  const jauh = Math.hypot(tengah.x - root.position.x, tengah.z - root.position.z);
  const geser = tangan.length > 1 ? 0 : tangan[0] === 'R' ? .13 : -.13; // satu tangan: sasaran diletakkan di depan bahunya, bukan di tengah dada
  const putar = smooth(clamp((jauh - .12) / .22)); // sasaran nyaris di bawah badan: arah hadap semula dipertahankan
  if (putar > 0) { root.rotation.y = putarSudut(root.rotation.y, Math.atan2(tengah.x - root.position.x, tengah.z - root.position.z) + Math.asin(clamp(geser * sk / Math.max(jauh, .3), -.6, .6)), putar); root.updateWorldMatrix(true, true); }
  const box = kotakBenda(w, null), S = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3();
  const dalam = (x, z) => !box.isEmpty() && x > box.min.x - .12 && x < box.max.x + .12 && z > box.min.z - .12 && z < box.max.z + .12;
  const depanX = Math.sin(root.rotation.y), depanZ = Math.cos(root.rotation.y);
  const muka = Math.min(...tangan.map((h) => (ikut[h].x - root.position.x) * depanX + (ikut[h].z - root.position.z) * depanZ));
  if (muka < .24 * sk && !ikut.bebas) { const m = .24 * sk - muka; root.position.x -= depanX * m; root.position.z -= depanZ * m; root.updateWorldMatrix(true, true); } // sasaran harus di depan badan, supaya lengan tidak menembus perut
  for (let it = 0; it < 5; it++) {
    p.apply(lt, { ...spec, ikut, coba: true }); root.updateWorldMatrix(true, true);
    let gx = 0, gz = 0, g = 0, turun = 0, kurang = 0;
    for (const h of tangan) {
      av.getBone('Bip01 ' + h + ' UpperArm').getWorldPosition(S); av.getBone('Bip01 ' + h + ' Forearm').getWorldPosition(E); av.getBone('Bip01 ' + h + ' Hand').getWorldPosition(H);
      const R = (S.distanceTo(E) + E.distanceTo(H)) * (asli.patokan ? .9 : .955) /* sisakan ruang untuk getar dan majunya alat */, T = ikut[h], d = S.distanceTo(T); if (d <= R) continue;
      const v = T.y - S.y, dx = T.x - S.x, dz = T.z - S.z, hz = Math.hypot(dx, dz);
      if (v < -R * .8) turun = Math.max(turun, -v - R * .8);
      const lebih = hz - Math.sqrt(Math.max(.01, R * R - v * v)); kurang = Math.max(kurang, d - R);
      if (lebih > g && hz > 1e-3) { g = lebih; gx = dx / hz; gz = dz / hz; }
    }
    if (kurang < .005) break;
    if (turun > 0) { ikut.crouch = Math.min(.62, (ikut.crouch || 0) + turun); ikut.lean = Math.min(52, (ikut.lean || 0) + turun * 40); }
    if (g > 0) {
      let x = root.position.x, z = root.position.z, langkah = 0; // melangkah mendekat, tetapi tidak menembus benda
      while (langkah < g && !(dalam(x + gx * .02, z + gz * .02) && !dalam(x, z))) { x += gx * .02; z += gz * .02; langkah += .02; }
      root.position.x = x; root.position.z = z; root.updateWorldMatrix(true, true);
      if (langkah < g) ikut.lean = Math.min(52, (ikut.lean || 0) + (g - langkah) * 110);
    } else if (turun <= 0) ikut.lean = Math.min(52, (ikut.lean || 0) + kurang * 110);
  }
  if (ikut !== asli) { asli.crouch = ikut.crouch; asli.lean = ikut.lean; }
  if (t0 > 0) { // alat sedang diturunkan: koreksi jangkauan memudar bersamanya
    root.position.lerp(awal, t0); root.rotation.y = putarSudut(root.rotation.y, yaw0, t0); asli.crouch *= 1 - t0; asli.lean *= 1 - t0; root.updateWorldMatrix(true, true);
  }
}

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
    // pindah dari satu titik kerja ke titik berikutnya pelan-pelan (mulai sedikit sebelum selesai, selesai sedikit sesudah mulai lagi), bukan menyentak
    let patokan = t.grip && { R: t.grip }, pindah = 0; // pindah: 0..1..0 selama berganti titik kerja
    const geserKe = (a, b, da, db) => { const x = smooth(clamp((lt - (da.sampai - .2)) / Math.max(.4, db.dari - da.sampai + .45))); pos = a.pos.clone().lerp(b.pos, x); hadap = putarSudut(a.hadap, b.hadap, x); patokan = { R: a.grip.clone().lerp(b.grip, x) }; pindah = Math.abs(b.grip.y - a.grip.y) > .4 ? Math.sin(Math.PI * x) : 0; }; // hanya bila tinggi titik kerja jauh berbeda
    if (next && g._titik[i + 1].lompat == null && lt > d.sampai - .2) geserKe(t, g._titik[i + 1], d, next);
    else if (i > 0 && g._titik[i].lompat == null && lt < d.dari + .25) geserKe(g._titik[i - 1], t, L[i - 1], d);
    root.position.set(pos.x, 0, pos.z); root.rotation.set(0, hadap, 0);
    if (!alatObj) return null; alatObj.updateWorldMatrix(true, true);
    const G = GENGGAM[rig.kind];
    if (rig.kind === 'grinder') { // gerinda bergeser di sepanjang garis potong: tokoh ikut bergeser, tidak memelintir lengan
      const kini = alatObj.localToWorld(V(tengahGrip(G))); root.position.x += kini.x - t.grip.x; root.position.z += kini.z - t.grip.z;
    }
    // tugas terakhir selesai: alat diturunkan ke samping pinggul, badan kembali tegak (tidak diam terangkat di udara)
    const turun = i === L.length - 1 ? smooth(clamp((lt - d.sampai - .1) / .7)) : 0;
    const kiriB = new THREE.Vector3(Math.cos(hadap), 0, -Math.sin(hadap)), depanB = new THREE.Vector3(Math.sin(hadap), 0, Math.cos(hadap));
    const samping = (kanan, y, depan) => new THREE.Vector3(root.position.x, y * sk, root.position.z).addScaledVector(kiriB, -kanan * sk).addScaledVector(depanB, depan * sk);
    let kerja = null;
    if (turun > 0) {
      kerja = {}; for (const h of ['R', 'L']) if (G[h]) kerja[h] = alatObj.localToWorld(V(G[h]));
      const arahT = (v) => new THREE.Vector3(0, v[1], 0).addScaledVector(kiriB, v[0]).addScaledVector(depanB, v[2]).normalize();
      const [vy, vz] = SANTAI[rig.kind], Y = arahT(vy), Z = arahT(vz); Z.addScaledVector(Y, -Y.dot(Z)).normalize();
      const rest = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z));
      const gripT = kerja.R.clone().lerp(samping(.3, .88, .14), turun);
      alatObj.quaternion.slerp(rest, turun); alatObj.position.copy(gripT).sub(V(G.R).multiply(alatObj.scale).applyQuaternion(alatObj.quaternion)); alatObj.updateWorldMatrix(true, true);
    }
    for (const h of ['R', 'L']) if (G[h]) ikut[h] = alatObj.localToWorld(V(G[h]));
    if (turun > 0 && G.L) ikut.L = kerja.L.clone().lerp(samping(-.28, .86, .06), turun); // tangan kiri lepas
    const qa = alatObj.getWorldQuaternion(new THREE.Quaternion()), kiriT = new THREE.Vector3(Math.cos(hadap), 0, -Math.sin(hadap)), telapak = { kiri: kiriT, kanan: kiriT.clone().negate(), atas: ATAS, bawah: ATAS.clone().negate() };
    ikut.genggam = {};
    for (const h in GAGANG[rig.kind]) { const [a, pn] = GAGANG[rig.kind][h]; ikut.genggam[h] = { a: V(a).applyQuaternion(qa), pn: telapak[pn] }; }
    if (turun > 0 && ikut.genggam.L) { const g2 = ikut.genggam.L; ikut.genggam.L = { a: g2.a.lerp(depanB, turun).normalize(), pn: (g2.pn || kiriT.clone().negate()).clone().lerp(kiriT.clone().negate(), turun).normalize(), kuat: 1 - .8 * turun }; }
    Object.assign(ikut, badan((kerja || ikut).R.y));
    if (rig.kind === 'hammer') { const b = badan(t.y); // dari pose yang dihitung sekali di awal, bukan dari bingkai yang kebetulan dirender dulu
      ikut.crouch = b.crouch; ikut.lean = b.lean; } // ayunan tidak membuat badan naik-turun
    if (rig.kind === 'welder') { ikut.topeng = true; ikut.perisaiTurun = samping(-.3, .9, .12); }
    if (rig.kind !== 'grinder') { if (pindah > 0) patokan.R.lerp(ikut.R, Math.min(1, pindah * 1.6)); ikut.patokan = patokan; } // saat pindah titik, badan mengikuti alat yang sebenarnya supaya alat tidak menembus badan // badan diatur dari titik kerja yang tenang; hanya lengan yang mengikuti getar dan ayunan alat
    if (turun > 0) { ikut.turun = turun; if (rig.kind === 'grinder') ikut.patokan = kerja; }
    else ikut.lihat = t.C.toArray();
  } else {
    root.position.set(t.pos.x, 0, t.pos.z); root.rotation.set(0, t.hadap, 0);
    const C = g._jangkar.kini(), depan = new THREE.Vector3(Math.sin(t.hadap), 0, Math.cos(t.hadap)), kiri = new THREE.Vector3(depan.z, 0, -depan.x), dt = lt - (g.at || 0);
    if (g.clip === 'dorong') { // telapak menempel pada benda; tokoh bergerak persis sejauh bendanya dan langkah kakinya mengikuti jarak itu
      const geser = C.clone().sub(g._jangkar.dasar), jalan = geser.x * depan.x + geser.z * depan.z; // negatif = melangkah mundur (menarik)
      root.position.x += geser.x; root.position.z += geser.z;
      ikut.L = C.clone().addScaledVector(kiri, .13); ikut.R = C.clone().addScaledVector(kiri, -.13);
      ikut.genggam = { R: { a: kiri.clone(), pn: depan.clone(), kuat: .14 }, L: { a: kiri.clone().negate(), pn: depan.clone(), kuat: .14 } };
      const mendorong = smooth(clamp(dt / .6));
      ikut.crouch = .06 + .05 * mendorong; ikut.lean = 16 + 18 * mendorong; ikut.jalan = jalan;
      ikut.lihat = C.clone().addScaledVector(depan, .8).toArray();
    } else if (g.clip === 'raih') {
      const lepas = g.sampai != null ? smooth(clamp((lt - g.sampai) / .35)) : 0; if (lepas >= 1) return { lepas: true };
      const tujuan = C.clone(); if (lepas) tujuan.lerp(root.position.clone().addScaledVector(depan, .2).setY(.95), lepas);
      if (g.tangan === 'LR') { ikut.L = tujuan.clone().addScaledVector(kiri, .17); ikut.R = tujuan.clone().addScaledVector(kiri, -.17); }
      else ikut.R = tujuan;
      const bawah = ATAS.clone().negate(), kuat = .6 * (1 - lepas); // telapak menghadap bawah, jari mengait bibir benda
      ikut.genggam = { R: { a: kiri.clone(), pn: bawah, kuat }, L: { a: kiri.clone().negate(), pn: bawah, kuat } };
      Object.assign(ikut, badan(tujuan.y)); if (!lepas) ikut.lihat = C.toArray();
      if (g.putar) ikut.R.addScaledVector(kiri, Math.sin(dt * 7) * .05).add(new THREE.Vector3(0, Math.cos(dt * 7) * .05, 0));
    } else if (g.clip === 'cat') { // kuas menyapu naik-turun dan bergeser
      const u = C.clone().addScaledVector(kiri, Math.sin(dt * 2.1) * (g.lebar ?? .15)); u.y += Math.sin(dt * 9) * .07; // sapuan pendek supaya kuas tidak lepas dari genggaman u.z += 0;
      const dari = root.position.clone().addScaledVector(depan, .16 * sk).addScaledVector(kiri, -.2 * sk).setY(Math.max(u.y + .18, .8));
      const arah = u.clone().sub(dari).normalize(), tangan = u.clone().addScaledVector(arah, -.3);
      ikut.R = tangan; ikut.L = root.position.clone().addScaledVector(depan, .3).addScaledVector(kiri, .17).setY(.6 * sk); ikut.kiriBebas = true; // tangan bebas bertumpu di lutut, tidak ikut menentukan posisi badan
      ikut.alat = [{ kind: 'kuas', pos: tangan, arah }];
      const C0 = g._jangkar.dasar, diam = C0.clone().sub(dari).normalize(); ikut.patokan = { R: C0.clone().addScaledVector(diam, -.3), L: ikut.L }; // badan tidak ikut maju-mundur tiap sapuan atau saat bendanya diganti
      ikut.genggam = { R: { a: arah, pn: kiri } }; ikut.lihat = u.toArray();
      Object.assign(ikut, badan(tangan.y));
    } else { // tuang: ember diangkat lalu dimiringkan ke arah benda
      const miring = smooth(clamp((dt - .35) / .5));
      const ember = root.position.clone().addScaledVector(depan, .42 * sk); ember.y = lerp(1.0, Math.max(1.02, C.y + .42), smooth(clamp(dt / .5)));
      const q = new THREE.Quaternion().setFromAxisAngle(kiri, miring * 1.9);
      ikut.L = ember.clone().addScaledVector(kiri, .17); ikut.R = ember.clone().addScaledVector(kiri, -.17);
      ikut.alat = [{ kind: 'ember', pos: ember, quat: q }];
      ikut.genggam = { L: { a: depan.clone().applyQuaternion(q), pn: kiri.clone().negate(), kuat: .7 }, R: { a: depan.clone().applyQuaternion(q), pn: kiri, kuat: .7 } };
      ikut.curah = { dari: ember.clone().addScaledVector(depan, .16).setY(ember.y - .02), ke: C, mulai: (g.at || 0) + .65, lt };
      ikut.crouch = .03; ikut.lean = 8 + 8 * miring; ikut.lihat = C.toArray();
    }
  }
  root.updateWorldMatrix(true, true);
  return ikut;
}
