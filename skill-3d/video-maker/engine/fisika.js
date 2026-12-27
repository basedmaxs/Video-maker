// Alat tanpa tangan dengan FISIKA (v20): palu, gerinda, las, bor.
// Semua gerak disimulasikan sekali di awal shot (langkah tetap 1/480 dtk: gravitasi, torsi tangan, pegas-redam, tumbukan, pantulan),
// hasilnya direkam, lalu setiap bingkai tinggal dibaca: bingkai mana pun selalu sama (render per potongan aman).
// Percikan/serpihan: lintasan balistik g = 9,8 m/s2 dan memantul di tanah. Titik sentuh ditempel ke permukaan benda dengan raycast.
//
// cam.alat = { kind: 'hammer'|'grinder'|'welder'|'drill', tugas: [ { on, p:[x,y,z], n:[x,y,z], g:[x,y,z], dari, sampai, ... } ] }
//   p = titik kerja (koordinat dunia saat benda di keadaan dasar), n = arah keluar permukaan, g = arah dari titik kerja ke gagang,
//   dari/sampai = detik di dalam shot. palu: titik:[p1,p2] = beberapa paku. gerinda/las: q = ujung lintasan potong/las.
// Tanpa `tugas`, dipakai satu titik di sisi atas-depan benda.
import { THREE, M } from './mat.js';
import { clamp, lerp, noise1 } from './util.js';

export const DT = 1 / 480;
const GRAV = 9.8, ATAS = new THREE.Vector3(0, 1, 0);
const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a));
const acak = (i, k = 0) => { const x = Math.sin(i * 12.9898 + k * 78.233 + 3.17) * 43758.5453; return x - Math.floor(x); };
const antara = (a, b, i, k) => a + (b - a) * acak(i, k);
const lunak = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const ALAT_FISIKA = ['hammer', 'grinder', 'welder', 'drill'];

// ---------------------------------------------------------------- persiapan (dipanggil saat benda di keadaan dasar)
function tempel(obj, p, n) { // titik p digeser sepanjang n sampai tepat di permukaan benda
  const rc = new THREE.Raycaster(p.clone().addScaledVector(n, .25), n.clone().negate(), 0, .5);
  const hit = rc.intersectObject(obj, true).find((h) => h.object.isMesh);
  return hit ? hit.point.clone() : p.clone();
}

export function siapkanAlat(w, alat, sh, induk, az) {
  if (!alat || !ALAT_FISIKA.includes(alat.kind)) return null;
  const dur = sh.t1 - sh.t0;
  let tugas = alat.tugas;
  if (!tugas) { // bawaan: sisi atas-depan benda
    const id = alat.on || induk || sh.on, o = w.items.get(id); if (!o) return null;
    o.updateWorldMatrix(true, true);
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    const depan = new THREE.Vector3(Math.sin(az * Math.PI / 180), 0, Math.cos(az * Math.PI / 180));
    const n = depan.clone().multiplyScalar(.45).add(new THREE.Vector3(0, .9, 0)).normalize();
    const p = c.clone().addScaledVector(n, 1.5), rc = new THREE.Raycaster(p, n.clone().negate(), 0, 3), hit = rc.intersectObject(o, true).find((h) => h.object.isMesh);
    const titik = hit ? hit.point : c, samping = new THREE.Vector3(depan.z, 0, -depan.x);
    tugas = [{ on: id, p: titik.toArray(), q: titik.clone().addScaledVector(samping, .3).toArray(), n: n.toArray(), g: [samping.x, .3, samping.z] }];
  }
  const daftar = tugas.map((T, i) => {
    const o = w.items.get(T.on || induk || sh.on); if (!o) throw new Error('alat: benda tidak ada: ' + T.on);
    o.updateWorldMatrix(true, true);
    const N = V(T.n || [0, 1, 0]).normalize(), G = V(T.g || [1, .3, .3]).normalize();
    const titik = (T.titik || [T.p]).map((p) => tempel(o, V(p), N));
    const lintas = []; // lintasan potong/las mengikuti permukaan
    if (T.q) for (let k = 0; k <= 32; k++) lintas.push(tempel(o, V(T.p).lerp(V(T.q), k / 32), N));
    const lokal = (v) => o.worldToLocal(v.clone());
    const dari = T.dari ?? .1, sampai = Math.min(T.sampai ?? dur - .1, dur);
    const d = { obj: o, angkat: T.angkat ?? 1, skala0: o.scale.clone(), warna: T.warna || '#d7dde4', N, G, titik: titik.map(lokal), lintas: lintas.map(lokal), dari, sampai, i: i + 1, kayu: !!T.kayu, amp: T.amp ?? 1 };
    d.sim = SIM[alat.kind](d, sh.i ?? 0);
    if (alat.kind === 'hammer') { const t = d.sim.tumbuk.filter((k) => k.t <= d.sampai - d.dari - .05).pop(); if (t) d.sampai = Math.min(d.sampai, d.dari + t.t + .28); } // selesai memukul: palu dibawa pergi, tidak menggantung diam
    return d;
  });
  return { kind: alat.kind, tugas: daftar, skala: alat.skala || 1.25 };
}

// ---------------------------------------------------------------- simulasi (waktu relatif terhadap tugas)
const PAKU = .07;
const SIM = {
  // palu: lengan = pengungkit kaku berporos di genggaman. Tangan mengangkat (pegas-redam), mengayun (torsi + gravitasi), tumbukan memantul.
  hammer(d, seed) {
    const lama = d.sampai - d.dari, ag = (GRAV / .45) * d.N.y, th = [], sp = [], tumbuk = [];
    let q = 1.25, om = 0, fase = 'tahan', jam = 0, titik = 0, geser = 0, pindah = false, ke = 0;
    let dalam = PAKU, target = 1.6;
    for (let s = 0; s * DT <= lama + 2; s++) {
      const t = s * DT; let al = 0; jam += DT;
      if (fase === 'tahan') { al = -30 * om; if (jam > .07 && !pindah && t < lama - .25) { fase = 'pukul'; jam = 0; } }
      else if (fase === 'pukul') al = -(62 + 8 * acak(ke, seed)) - ag * Math.cos(q);
      else if (fase === 'pantul') { al = -38 - ag * Math.cos(q); if (jam > .17) { fase = 'angkat'; jam = 0; target = antara(1.4, 1.85, ke, seed + 1) * d.angkat; if (dalam <= .004 && titik < d.titik.length - 1) { pindah = true; geser = 0; } } }
      else if (fase === 'angkat') { const wn = 12.5; al = clamp(wn * wn * (target - q) - 2 * .82 * wn * om, -150, 150); if ((q > target - .08 && Math.abs(om) < 1.6) || jam > .5) { fase = 'tahan'; jam = 0; } }
      om += al * DT; q += om * DT;
      if (pindah) { geser += DT / .34; if (geser >= 1) { pindah = false; geser = 0; titik++; dalam = PAKU; } }
      if (q <= 0) {
        const v = -om; q = 0;
        if (fase === 'pukul') { const turun = Math.min(dalam, .037 * clamp(v / 16, .4, 1.25) ** 2); tumbuk.push({ t, v, titik, turun }); dalam -= turun; ke++; om = v * .3; fase = 'pantul'; jam = 0; }
        else om = v > 1.2 ? v * .22 : 0;
      }
      th.push(q); sp.push(titik + (pindah ? lunak(geser) : 0));
    }
    return { th, sp, tumbuk };
  },
  // gerinda: turun dengan pegas ke permukaan (sempat bergetar memantul), maju hanya saat menyentuh, sesekali menendang balik.
  grinder(d, seed) {
    const lama = d.sampai - d.dari, H = [], S = [], K = [];
    let h = .13, vh = 0, s = 0, tendang = antara(.85, 1.15, 1, seed);
    for (let i = 0; i * DT <= lama + 1; i++) {
      const t = i * DT;
      vh += (-120 * (h + .012) - 11 * vh) * DT;
      if (t > tendang && t < lama - .4) { vh += antara(.45, .7, i, seed); tendang += antara(.8, 1.2, i, seed + 2); }
      h += vh * DT;
      if (h < 0) { h = 0; vh = vh < -.12 ? -vh * .38 : 0; }
      const sentuh = h < .006 && t < lama;
      if (sentuh) s = Math.min(1, s + DT / Math.max(.5, lama - .45));
      H.push(h); S.push(s); K.push(sentuh ? 1 : 0);
    }
    return { H, S, K };
  },
  // las: ketuk untuk menyalakan busur, tahan celah kecil sambil berayun zigzag; elektroda habis sehingga tangan ikut mendekat.
  welder(d) {
    const lama = d.sampai - d.dari, H = [], S = [], K = [], P = [];
    let h = .1, vh = 0, s = 0, habis = 0, nyala = false, celah = 0;
    for (let i = 0; i * DT <= lama + 1; i++) {
      const t = i * DT;
      vh += ((nyala ? 260 : 150) * (celah - h) - (nyala ? 26 : 12) * vh) * DT; h += vh * DT;
      if (h <= 0) { h = 0; vh = Math.abs(vh) * .25; if (!nyala) { nyala = true; celah = .012; vh = .22; } }
      if (!nyala) celah = -.02;
      const aktif = nyala && t < lama - .08;
      if (aktif) { s = Math.min(1, s + DT / Math.max(.4, lama - .35)); habis += DT / lama; }
      H.push(h); S.push(s); K.push(aktif ? 1 : 0); P.push(Math.min(1, habis));
    }
    return { H, S, K, P };
  },
  // bor: menekan sambil berputar; makan pelan, tembus tiba-tiba (terdorong lalu ditahan pegas), lalu ditarik.
  drill(d) {
    const lama = d.sampai - d.dari, D = [], K = [], tarik = lama - .3, tembusPada = Math.max(.5, tarik - .25);
    let x = -.09, v = 0, tembus = -1;
    for (let i = 0; i * DT <= lama + 1; i++) {
      const t = i * DT;
      if (t > tarik) { v += (160 * (-.13 - x) - 22 * v) * DT; x += v * DT; }
      else if (x < 0 && tembus < 0) { v += (220 * (.004 - x) - 24 * v) * DT; x += v * DT; }
      else if (tembus < 0) { v = .045 / Math.max(.2, tembusPada - .3) * (1 + .35 * Math.sin(t * 17)); x += v * DT; if (x >= .045) { tembus = t; v = .55; } }
      else { v += (420 * (.06 - x) - 20 * v) * DT; x += v * DT; }
      D.push(x); K.push(x >= 0 && t <= tarik ? 1 : 0);
    }
    return { D, K, tembus, tarik };
  },
};
export const baca = (A, tau) => { const f = clamp(tau / DT, 0, A.length - 1), i = Math.floor(f); return i + 1 < A.length ? A[i] + (A[i + 1] - A[i]) * (f - i) : A[i]; };

// ---------------------------------------------------------------- benda efek (dipakai ulang tiap bingkai)
function efek(w) {
  if (w._fis) return w._fis;
  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); const c = new THREE.Color('#fff'); for (let i = 0; i < n; i++) m.setColorAt(i, c); m.count = 0; m.frustumCulled = false; w.group.add(m); return m; };
  const basic = (o = {}) => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, ...o });
  const F = {
    bara: inst(new THREE.BoxGeometry(1, 1, 1), basic(), 700),
    serpih: inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), 300),
    asap: inst(new THREE.IcosahedronGeometry(1, 1), basic({ transparent: true, opacity: .2, depthWrite: false }), 90),
    manik: inst(new THREE.IcosahedronGeometry(1, 0), basic(), 200),
    garis: inst(new THREE.BoxGeometry(1, 1, 1), basic(), 80),
    lubang: inst(new THREE.CylinderGeometry(1, 1, 1, 10), basic(), 24),
    paku: [], sinar: new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), basic({ color: '#bfe0ff', transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false })), lampu: new THREE.PointLight('#bcd8ff', 0, 2.4, 1.8),
  };
  F.sinar.visible = false; // bila tidak, bola putih 1 m tampak pada bingkai pertama tiap dunia
  w.group.add(F.sinar, F.lampu);
  return (w._fis = F);
}
export function bersihAlat(w) {
  const F = w._fis; if (!F) return;
  for (const k of ['bara', 'serpih', 'asap', 'manik', 'garis', 'lubang']) F[k].count = 0;
  F.paku.forEach((p) => { p.visible = false; }); F.sinar.visible = false; F.lampu.intensity = 0;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
function isi(mesh, pos, quat, sx, sy, sz, warna) {
  const i = mesh.count; if (i >= mesh.instanceMatrix.count) return;
  _m.compose(pos, quat, _s.set(sx, sy, sz)); mesh.setMatrixAt(i, _m); mesh.setColorAt(i, _c.set(warna)); mesh.count = i + 1;
  mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
}
// lintasan balistik dengan pantulan di tanah
export function balistik(p0, v0, t, e = .38) {
  const p = p0.clone(), v = v0.clone();
  for (let k = 0; k < 4; k++) {
    const kena = (v.y + Math.sqrt(v.y * v.y + 2 * GRAV * Math.max(0, p.y - .006))) / GRAV;
    if (t < kena) { p.addScaledVector(v, t); p.y -= GRAV * t * t / 2; v.y -= GRAV * t; return { p, v }; }
    p.x += v.x * kena; p.z += v.z * kena; p.y = .006; t -= kena;
    v.y = (GRAV * kena - v.y) * e; v.x *= .62; v.z *= .62;
  }
  return { p, v: v.set(0, 0, 0) };
}
function percik(F, asal, vel, umur, hidup, tebal = .006, panas = true) {
  if (umur < 0 || umur > hidup) return;
  const b = balistik(asal, vel, umur), laju = b.v.length(), k = umur / hidup;
  _q.setFromUnitVectors(ATAS, laju > .05 ? b.v.clone().divideScalar(laju) : ATAS);
  const warna = !panas ? '#ffe9a8' : k < .25 ? '#fff3b0' : k < .6 ? '#ffb22e' : '#e0561a';
  const w = tebal * (1 - .5 * k);
  isi(F.bara, b.p, _q, w, Math.max(w, Math.min(.07, laju * .018)), w, warna);
}
function tegak(N) { const a = Math.abs(N.y) < .9 ? ATAS : new THREE.Vector3(1, 0, 0); const u = new THREE.Vector3().crossVectors(N, a).normalize(); return [u, new THREE.Vector3().crossVectors(N, u)]; }
const basis = (X, Y, Z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
const _mw = new THREE.Matrix4();
const dunia = (d, v) => { _mw.compose(d.obj.position, d.obj.quaternion, d.skala0); if (d.obj.parent) _mw.premultiply(d.obj.parent.matrixWorld); return v.clone().applyMatrix4(_mw); }; // pakai skala dasar: titik kerja tidak ikut melompat saat benda muncul (pop)
const muncul = (d) => d.obj.visible && d.obj.scale.y >= d.skala0.y * .9;
const lintasan = (d, s) => { const L = d.lintas.length ? d.lintas : [d.titik[0], d.titik[0]], f = clamp(s) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(f)); return dunia(d, L[i].clone().lerp(L[i + 1], f - i)); };
// arah gagang (tegak lurus n)
function arahKepala(d) { const h = d.G.clone().negate(); h.addScaledVector(d.N, -h.dot(d.N)); if (h.lengthSq() < 1e-4) h.copy(tegak(d.N)[0]); return h.normalize(); }

// ---------------------------------------------------------------- sikap alat pada waktu tau (detik sejak tugas mulai)
export const SIKAP = {
  hammer(d, tau, sk) {
    const q = baca(d.sim.th, tau), sp = baca(d.sim.sp, tau), i = Math.min(d.titik.length - 1, Math.floor(sp)), u = sp - i;
    const tinggi = (j) => { let h = PAKU; for (const k of d.sim.tumbuk) if (k.titik === j && k.t <= tau) h -= k.turun * clamp((tau - k.t) / .025 + .4); return Math.max(.004, h); };
    const C = dunia(d, d.titik[i]).addScaledVector(d.N, tinggi(i));
    if (u > 0) C.lerp(dunia(d, d.titik[i + 1]).addScaledVector(d.N, PAKU), u).addScaledVector(d.N, Math.sin(Math.PI * u) * .1);
    const N = d.N, h0 = arahKepala(d), Y = h0.clone().multiplyScalar(Math.cos(q)).addScaledVector(N, Math.sin(q)), Z = N.clone().multiplyScalar(-Math.cos(q)).addScaledVector(h0, Math.sin(q));
    const pos = C.clone().addScaledVector(h0, -.38 * sk).addScaledVector(N, .08 * sk + .035 * q); // lengan ikut terangkat
    return { pos, quat: basis(new THREE.Vector3().crossVectors(Y, Z), Y, Z), C };
  },
  grinder(d, tau, sk) {
    const h = baca(d.sim.H, tau), s = baca(d.sim.S, tau), k = baca(d.sim.K, tau), C = lintasan(d, s), N = d.N, h0 = arahKepala(d);
    const al = .5 + h * .9 + noise1(tau * 31, 4) * .012 * k, Y = h0.clone().multiplyScalar(Math.cos(al)).addScaledVector(N, -Math.sin(al)), Z = N.clone().multiplyScalar(-Math.cos(al)).addScaledVector(h0, -Math.sin(al));
    const pusat = C.clone().addScaledVector(N, .11 * sk + h + noise1(tau * 47, 1) * .0035 * k).addScaledVector(h0, noise1(tau * 39, 2) * .004 * k);
    return { pos: pusat.addScaledVector(Y, -.32 * sk), quat: basis(new THREE.Vector3().crossVectors(Y, Z), Y, Z), C, k };
  },
  welder(d, tau, sk) {
    const h = baca(d.sim.H, tau), s = baca(d.sim.S, tau), k = baca(d.sim.K, tau), habis = baca(d.sim.P, tau), N = d.N;
    const C = lintasan(d, s), [u, v] = tegak(N), ayun = k * .011 * (2 * Math.abs(((tau * 4.5) % 1) - .5) * 2 - 1);
    C.addScaledVector(v, ayun);
    const Y = d.G.clone().addScaledVector(N, Math.max(0, .55 - d.G.dot(N))).normalize().negate(), L = .32 - .15 * habis;
    const gemetar = new THREE.Vector3(noise1(tau * 23, 5), noise1(tau * 29, 6), noise1(tau * 19, 7)).multiplyScalar(.004);
    const ujung = C.clone().addScaledVector(N, h), pos = ujung.clone().addScaledVector(Y, -(.24 + L + .005) * sk).add(gemetar.multiplyScalar(k));
    return { pos, quat: _q.setFromUnitVectors(ATAS, Y).clone(), C: ujung, k, L };
  },
  drill(d, tau, sk) {
    const x = baca(d.sim.D, tau), k = baca(d.sim.K, tau), N = d.N, Y = N.clone().negate();
    let turun = new THREE.Vector3(0, -1, 0); turun.addScaledVector(Y, -turun.dot(Y)); if (turun.lengthSq() < .04) turun = d.G.clone().addScaledVector(Y, -d.G.dot(Y)); turun.normalize();
    const reaksi = k * (.09 + noise1(tau * 33, 8) * .05); // torsi balik: badan bor memuntir melawan putaran
    const Z = turun.clone().negate().applyAxisAngle(Y, -reaksi), C = dunia(d, d.titik[0]);
    const pos = C.clone().addScaledVector(Y, x - .36 * sk).addScaledVector(Z, noise1(tau * 41, 9) * .0035 * k);
    return { pos, quat: basis(new THREE.Vector3().crossVectors(Y, Z), Y, Z), C, k, x };
  },
};

// ---------------------------------------------------------------- efek tiap tugas (terus ada setelah tugas selesai)
const EFEK = {
  hammer(F, d, tau, seed, ke, sk) {
    d.titik.forEach((tp, j) => {
      let h = PAKU; for (const k of d.sim.tumbuk) if (k.titik === j && k.t <= tau) h -= k.turun * clamp((tau - k.t) / .025 + .4); h = Math.max(.004, h);
      const id = ke * 6 + j;
      if (!F.paku[id]) { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: d.warna, flatShading: true }); const b = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, PAKU, 6), m); b.name = 'batang'; const kp = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .008, 8), m); kp.name = 'kepala'; g.add(b, kp); F.paku[id] = g; d.obj.parent.add(g); }
      const g = F.paku[id]; g.visible = muncul(d); g.children.forEach((c) => c.material.color.set(d.warna)); g.position.copy(dunia(d, tp)); g.quaternion.setFromUnitVectors(ATAS, d.N);
      const b = g.getObjectByName('batang'); b.scale.y = h / PAKU; b.position.y = h / 2; g.getObjectByName('kepala').position.y = h - .004;
    });
    const [u, v] = tegak(d.N);
    d.sim.tumbuk.forEach((k, n) => {
      const umur = tau - k.t; if (umur < 0 || umur > 1.4) return;
      const C = dunia(d, d.titik[k.titik]).addScaledVector(d.N, .02), kuat = clamp(k.v / 15, .4, 1.3);
      for (let i = 0; i < 14; i++) { // bunga api (logam) atau serpihan kayu
        const a = acak(i, n + seed) * Math.PI * 2, r = antara(.5, 1.7, i, n + 7) * kuat, vel = u.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).addScaledVector(d.N, antara(.3, 1.5, i, n + 9) * kuat);
        if (!d.kayu) percik(F, C, vel, umur, antara(.18, .5, i, n + 11), .007);
        else if (umur < 1.3) { const b = balistik(C, vel, umur, .25); _q.setFromEuler(new THREE.Euler(umur * 9 + i, umur * 7, i)); if (b.v.lengthSq() === 0) _q.setFromEuler(new THREE.Euler(0, i, 0)); isi(F.serpih, b.p, _q, .02, .005, .009, i % 2 ? '#d9a860' : '#a8713a'); }
      }
      if (umur < .09) { const x = umur / .09; _q.setFromUnitVectors(ATAS, d.N); const r = (.022 + x * .028 * kuat) * (1 - x * .5); isi(F.lubang, C, _q, r, .002, r, '#fff6d8'); } // kilat tumbukan
      if (umur < .5) for (let i = 0; i < 5; i++) { const a = i * 1.257 + n, x = umur / .5, p = C.clone().addScaledVector(u, Math.cos(a) * x * .13).addScaledVector(v, Math.sin(a) * x * .13).addScaledVector(d.N, x * .05); isi(F.asap, p, _q.identity(), .02 * (1 - x) + x * .012, .02 * (1 - x) + x * .012, .02 * (1 - x) + x * .012, '#d8cbb0'); }
    });
  },
  grinder(F, d, tau, seed) {
    const s = baca(d.sim.S, tau), N = d.N, h0 = arahKepala(d), sisi = new THREE.Vector3().crossVectors(h0, N);
    // alur potong: hitam, ujungnya masih membara
    for (let i = 0; i < 40; i++) {
      const a = i / 40, b = Math.min(s, (i + 1) / 40); if (b <= a) break;
      const A = lintasan(d, a).addScaledVector(N, .003), B = lintasan(d, b).addScaledVector(N, .003), arah = B.clone().sub(A), L = arah.length(); if (L < 1e-4) continue;
      _q.setFromUnitVectors(ATAS, arah.divideScalar(L)); const baru = s - b < .05 ? '#ffd070' : s - b < .13 ? '#d8501a' : '#0b0b0c';
      isi(F.garis, A.add(B).multiplyScalar(.5), _q, .016, L * 1.15, .016, baru);
    }
    const laju = 260, hidup = .62;
    for (let n = Math.max(0, Math.floor((tau - hidup) * laju)); n <= Math.floor(tau * laju); n++) {
      const te = n / laju; if (te < 0 || !baca(d.sim.K, te)) continue;
      const C = lintasan(d, baca(d.sim.S, te)).addScaledVector(N, .012);
      const vel = h0.clone().multiplyScalar(antara(1.1, 3.1, n, seed)).addScaledVector(N, antara(.1, 1.5, n, seed + 1)).addScaledVector(sisi, antara(-.55, .55, n, seed + 2));
      percik(F, C, vel, tau - te, antara(.25, hidup, n, seed + 3), .0075);
    }
    if (baca(d.sim.K, tau)) { const C = lintasan(d, s).addScaledVector(N, .015), r = .022 + .012 * Math.abs(noise1(tau * 53, 3)); F.sinar.visible = true; F.sinar.material.color.set('#ffb347'); F.sinar.position.copy(C); F.sinar.scale.setScalar(r); F.lampu.color.set('#ff9a3c'); F.lampu.position.copy(C).addScaledVector(N, .08); F.lampu.intensity = 1.6; }
  },
  welder(F, d, tau, seed) {
    const N = d.N, [u, v] = tegak(N), s = baca(d.sim.S, tau), nyala = baca(d.sim.K, tau);
    // manik las: menumpuk di sepanjang lintasan, putih -> jingga -> abu gelap
    const waktu = (x) => { const S = d.sim.S; let lo = 0, hi = S.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (S[m] < x) lo = m + 1; else hi = m; } return lo * DT; };
    for (let i = 0; i <= 26; i++) {
      const x = i / 26; if (x > s || (s <= 0 && i > 0) || d.sim.S[0] === s) break;
      const umur = tau - waktu(x), p = lintasan(d, x).addScaledVector(N, .004).addScaledVector(v, (acak(i, seed) - .5) * .008);
      _q.setFromUnitVectors(ATAS, N); const warna = umur < .12 ? '#fff2c0' : umur < .5 ? '#ff9a30' : umur < 1.1 ? '#b8431a' : '#8b9099';
      isi(F.manik, p, _q, .017, .009, .017, warna);
    }
    const laju = 150, hidup = .75;
    for (let n = Math.max(0, Math.floor((tau - hidup) * laju)); n <= Math.floor(tau * laju); n++) {
      const te = n / laju; if (te < 0 || !baca(d.sim.K, te)) continue;
      const C = lintasan(d, baca(d.sim.S, te)).addScaledVector(N, .014), a = acak(n, seed) * Math.PI * 2, r = antara(.2, 1.5, n, seed + 1);
      const vel = u.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).addScaledVector(N, antara(.3, 1.6, n, seed + 2));
      percik(F, C, vel, tau - te, antara(.2, hidup, n, seed + 3), .0065);
    }
    for (let n = Math.max(0, Math.floor((tau - 1) * 9)); n <= Math.floor(tau * 9); n++) { // asap: naik karena panas, melambat karena udara
      const te = n / 9, x = tau - te; if (te < 0 || x < 0 || x > 1 || !baca(d.sim.K, te)) continue;
      const p = lintasan(d, baca(d.sim.S, te)).addScaledVector(N, .03 + .05 * (1 - Math.exp(-x * 4))); p.y += .26 * x + .05 * (1 - Math.exp(-x * 3)); p.x += noise1(x * 3 + n, 2) * .03;
      const r = .012 + .035 * x - .025 * x * x; isi(F.asap, p, _q.identity(), r, r, r, '#c9ccd2');
    }
    if (nyala) { const C = lintasan(d, s).addScaledVector(N, .014), f = .45 + .55 * Math.abs(noise1(tau * 61, 11)); F.sinar.visible = true; F.sinar.material.color.set('#bfe0ff'); F.sinar.position.copy(C); F.sinar.scale.setScalar(.022 + .035 * f); F.lampu.color.set('#bcd8ff'); F.lampu.position.copy(C).addScaledVector(N, .09); F.lampu.intensity = 1 + f * 4.5; }
  },
  drill(F, d, tau, seed) {
    const N = d.N, [u, v] = tegak(N), C = dunia(d, d.titik[0]), dalam = Math.max(...d.sim.D.slice(0, Math.floor(clamp(tau / DT, 0, d.sim.D.length - 1)) + 1));
    if (dalam > 0) { const r = .007 + .019 * clamp(dalam / .045); _q.setFromUnitVectors(ATAS, N); isi(F.lubang, C.clone().addScaledVector(N, .003), _q, r * 1.45, .004, r * 1.45, '#c9ced6'); isi(F.lubang, C.clone().addScaledVector(N, .005), _q, r, .004, r, '#050506'); }
    const laju = 46, hidup = 1.3;
    for (let n = Math.max(0, Math.floor((tau - hidup) * laju)); n <= Math.floor(tau * laju); n++) {
      const te = n / laju; if (te < 0 || !baca(d.sim.K, te)) continue;
      const a = te * 38 + acak(n, seed), r = antara(.25, .8, n, seed + 1), rad = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      const b = balistik(C.clone().addScaledVector(rad, .025).addScaledVector(N, .01), rad.clone().multiplyScalar(r).addScaledVector(N, antara(.2, .9, n, seed + 2)), tau - te, .3);
      const jalan = b.v.lengthSq() > 0; _q.setFromEuler(new THREE.Euler(jalan ? (tau - te) * 14 + n : 0, n, jalan ? (tau - te) * 9 : Math.PI / 2));
      isi(F.serpih, b.p, _q, .022, .0045, .006, n % 3 ? '#cfd5dd' : '#8e959f');
      const b2 = b.p.clone(); b2.y += .007; _q.multiply(new THREE.Quaternion().setFromAxisAngle(ATAS, 1.1)); isi(F.serpih, b2, _q, .015, .004, .006, '#e8edf3'); // serpihan melengkung
    }
    if (tau >= d.sim.tembus && d.sim.tembus >= 0 && tau - d.sim.tembus < .2) { const x = (tau - d.sim.tembus) / .2; for (let i = 0; i < 10; i++) { const a = i * .628, p = C.clone().addScaledVector(u, Math.cos(a) * (.03 + x * .09)).addScaledVector(v, Math.sin(a) * (.03 + x * .09)).addScaledVector(N, .02); isi(F.asap, p, _q.identity(), .014, .014, .014, '#ffffff'); } }
  },
};

// sentakan kecil pada benda yang dipukul (pegas teredam). Aman: posisi benda diatur ulang tiap bingkai.
function sentak(kind, d, tau) {
  if (kind === 'hammer') for (const k of d.sim.tumbuk) { const x = tau - k.t; if (x > 0 && x < .25) d.obj.position.addScaledVector(d.N, -.014 * d.amp * clamp(k.v / 16, .4, 1.2) * Math.exp(-x * 22) * Math.sin(x * 70)); }
  if ((kind === 'grinder' || kind === 'welder') && kind === 'grinder' && baca(d.sim.K, tau)) d.obj.position.addScaledVector(d.N, noise1(tau * 57, 12) * .0022 * d.amp);
  if (kind === 'drill' && baca(d.sim.K, tau)) d.obj.position.addScaledVector(d.N, noise1(tau * 63, 13) * .0018 * d.amp);
}

// ---------------------------------------------------------------- dijalankan tiap bingkai
export function jalankanAlat(w, rig, g, sh, t) {
  const F = efek(w), lt = t - sh.t0, sk = rig.skala, L = rig.tugas, kind = rig.kind;
  g.scale.setScalar(sk);
  L.forEach((d) => { if (lt >= d.dari) sentak(kind, d, lt - d.dari); });
  L.forEach((d) => d.obj.updateWorldMatrix(true, true));
  const pose = (d, tau) => SIKAP[kind](d, tau, sk);
  let i = 0; while (i < L.length - 1 && lt >= L[i + 1].dari) i++;
  const d = L[i], akhir = d.sampai - d.dari;
  let P = pose(d, clamp(lt - d.dari, 0, akhir));
  if (lt > d.sampai) {
    const next = L[i + 1];
    if (next) { // pindah ke titik kerja berikutnya lewat lintasan melengkung
      const x = lunak((lt - d.sampai) / Math.max(.15, next.dari - d.sampai)), Q = pose(next, 0);
      const pos = P.pos.clone().lerp(Q.pos, x); pos.addScaledVector(d.N.clone().add(next.N).add(ATAS).normalize(), Math.sin(Math.PI * x) * .22);
      P = { pos, quat: P.quat.clone().slerp(Q.quat, x), C: P.C.clone().lerp(Q.C, x), L: lerp(P.L ?? .32, Q.L ?? .32, x) };
    } else { // selesai: diangkat menjauh
      const lewat = lt - d.sampai, x = lunak(lewat / .45), pergi = rig.dipegang ? 0 : 3.2 * Math.max(0, lewat - .15) ** 2; // lalu dibawa keluar gambar (dipercepat, bukan menghilang mendadak)
      P = { ...P, pos: P.pos.clone().addScaledVector(d.N, x * .16).addScaledVector(d.G, x * .1).addScaledVector(d.N.clone().add(d.G).add(ATAS).normalize(), pergi), k: 0 };
    }
  }
  if (lt < d.dari && i === 0 && !rig.dipegang) { // belum mulai: dibawa masuk dari luar gambar, bukan sudah menempel (dan menembus benda yang masih bergerak)
    const sisa = d.dari - lt; P = { ...P, pos: P.pos.clone().addScaledVector(d.N.clone().add(d.G).add(ATAS).normalize(), sisa * .6 + 6 * sisa ** 2), k: 0 };
  }
  g.visible = true; g.position.copy(P.pos); g.quaternion.copy(P.quat);
  const spark = g.getObjectByName('percik'); if (spark) spark.visible = false;
  if (kind === 'welder') { const rod = g.getObjectByName('elektroda'), tip = g.getObjectByName('ujung'), len = P.L ?? .32; rod.scale.y = len / .32; rod.position.y = .24 + len / 2; tip.position.y = .24 + len + .005; tip.scale.setScalar(P.k ? .55 : .3); tip.material.color.set(P.k ? '#e8f4ff' : '#7a7f87'); g.userData.light.intensity = 0; }
  if (kind === 'grinder' || kind === 'drill') { // motor: percepatan lalu kecepatan penuh
    const tau = Math.max(0, lt - L[0].dari + .1), sudut = 46 * (tau - (1 - Math.exp(-6 * tau)) / 6); const r = g.getObjectByName('putar');
    if (kind === 'grinder') r.rotation.x = sudut; else r.rotation.y = sudut * .83;
  }
  L.forEach((d2, j) => { if (lt >= d2.dari) EFEK[kind](F, d2, lt - d2.dari, (sh.i ?? 0) + j * 17, j, sk); else if (kind === 'hammer') EFEK.hammer(F, d2, 0, 0, j, sk); });
  return g;
}

// daftar efek suara yang sinkron dengan fisika: {t (detik video), n, vol, dur}
export function sfxAlat(rig, sh) {
  const out = [];
  for (const d of rig.tugas) {
    const t0 = sh.t0 + d.dari, lama = d.sampai - d.dari;
    if (rig.kind === 'hammer') for (const k of d.sim.tumbuk) { if (k.t <= lama + .1) out.push({ t: t0 + k.t, n: d.kayu ? 'palu_kayu' : 'palu', vol: clamp(.55 + k.v / 40, .5, 1) }); }
    else { // rentang saat alat menyentuh
      const K = d.sim.K, nama = { grinder: 'gerinda', welder: 'las', drill: 'bor' }[rig.kind]; let a = -1;
      for (let i = 0; i <= K.length; i++) { const on = i < K.length && K[i] && i * DT <= lama; if (on && a < 0) a = i; else if (!on && a >= 0) { if ((i - a) * DT > .05) out.push({ t: t0 + a * DT, n: nama, vol: .7, dur: (i - a) * DT }); a = -1; } }
    }
  }
  return out;
}
