// Pemanggang dari drum baja — gaya 'terang': kamera satu take, benda merakit diri di depan kamera,
// dunia halaman yang ramai, grafik penjelas, caption kecil dengan kata penting berwarna.
import { THREE, V, clamp, lerp, smooth, smoother, backOut, ramp, S as M, mesh, kotak, silinder, bola, batang, grup, kanvas, teksturCat, teksturKayu } from '/engine/terang/bahan.js';
import * as W from '/engine/terang/dunia.js';
import * as K from '/engine/terang/kit_pemanggang.js';
import * as E from '/engine/terang/efek.js';
import { buatTokoh } from '/engine/terang/tokoh.js';
import { busana } from '/engine/terang/busana.js';

const PI = Math.PI, R = K.R, PJ = K.PJ;
const X2 = 2.2, X3 = 2.65; // posisi pemanggang setelah digeser / didorong
// jalur nilai: [[t, v], ...] dengan peralihan halus di antara titik
const jalur = (kunci) => (t) => { if (t <= kunci[0][0]) return kunci[0][1]; for (let i = 1; i < kunci.length; i++) { const [t1, v1] = kunci[i], [t0, v0] = kunci[i - 1]; if (t < t1) return lerp(v0, v1, smoother(ramp(t, t0, t1))); } return kunci[kunci.length - 1][1]; };
const arahHadap = (x, z, tx, tz) => Math.atan2(tx - x, tz - z) * 180 / PI;

const SAY = [
  'Ambil sebuah drum baja, cat hitam, dan jadilah pemanggang.',
  'Masalahnya, drum itu masih tertutup, jadi steik yang kamu lempar cuma memantul.',
  'Maka kamu membelahnya memanjang seperti kaleng sarden.',
  'Itulah tutupnya.',
  'Tapi setiap diangkat, tutup itu harus terus dipegang, dan lama-lama jatuh ke rumput.',
  'Kamu pun memasang dua pelat lipat kecil di belakang.',
  'Itulah engselnya.',
  'Begitu arang panas dituang, rumputmu ikut terbakar.',
  'Jadi kamu mengelas empat pipa baja di bawah drum.',
  'Itulah kakinya.',
  'Lima menit kemudian, logamnya panas membara dan jarimu melepuh saat membuka tutup.',
  'Kamu memasang sepotong kayu yang tetap adem.',
  'Itulah pegangannya.',
  'Lalu arang di dasar mati tercekik abunya sendiri.',
  'Kamu mengangkat arang dengan jeruji, melubangi dasar drum, dan menggantung kaleng logam di bawahnya.',
  'Itulah penampung abu.',
  'Saat tutup dirapatkan, api tetap mati karena arang butuh udara.',
  'Kamu membuat lubang di bawah dan di atas, masing-masing dengan cakram berlubang yang bisa diputar.',
  'Itulah ventilasinya.',
  'Steik yang menempel di bara jadi gosong dan penuh abu.',
  'Kamu mengelas penyangga di bagian dalam dan menaruh batang-batang baja di atasnya.',
  'Itulah jeruji pemanggangnya.',
  'Sekarang pemanggangmu begitu berat sampai butuh tiga teman untuk menggesernya ke tempat teduh.',
  'Kamu memasang poros pada dua kaki, lalu menambahkan sepasang roda.',
  'Itulah rodanya.',
  'Setiap mengangkat daging, kamu kerepotan memegang piring.',
  'Jadi kamu memasang beberapa papan di depan.',
  'Itulah raknya.',
  'Terakhir, saat memanggang iga dengan tutup rapat, kamu tak bisa melihat apa-apa.',
  'Hasilnya kadang kering, kadang masih mentah.',
  'Maka kamu mengebor tutupnya dan memasang pengukur suhu.',
  'Di dalamnya, panas memutar kumparan logam yang menggerakkan jarum.',
  'Terlalu panas, tutup ventilasi bawah.',
  'Terlalu dingin, buka.',
  'Itulah termometernya.',
  'Peringatan: jangan pernah memakai drum galvanis atau drum bekas bahan kimia.',
];

export default {
  style: 'terang', title: 'Pemanggang Drum', fps: 30, tail: 1.5,
  warna: {
    kuning: ['drum', 'baja', 'pemanggang', 'tutupnya', 'engsel', 'engselnya', 'kaki', 'kakinya', 'pegangannya', 'penampung', 'ventilasinya', 'jeruji', 'roda', 'rodanya', 'poros', 'raknya', 'papan', 'termometernya', 'pengukur', 'kumparan', 'jarum'],
    panas: ['panas', 'membara', 'melepuh', 'terbakar', 'gosong', 'api'],
    air: ['udara', 'adem', 'dingin', 'buka'],
    bahaya: ['peringatan', 'jangan', 'galvanis', 'kimia', 'masalahnya', 'mati', 'tercekik'],
    hijau: ['teduh'],
  },
  shots: SAY.map((say, i) => ({ say, set: i === 31 ? 'lab' : i >= 26 ? 'sore' : 'halaman' })),

  async build(S) {
    const { scene, sun, hemi } = S;
    const w = (n, k) => S.w(n, k), t0 = (n) => S.t0(n), t1 = (n) => S.t1(n), T = S.duration;
    const hook = w(1, 7) - .05;

    // ================================================================ dunia
    const langit = W.langit(scene);
    const teras = (x, z) => (Math.abs(x) < 1.45 && Math.abs(z) < 1.0) || (z < -6.2 && Math.abs(x) < 4.2);
    W.tanah(scene, teras);
    W.lantaiBatu(scene, 0, 0, 6, 4);
    W.rumah(scene, -.3, -8.6, { w: 7.2, d: 3.4, h: 2.5 });
    W.jalanBatu(scene, [[.1, -1.4], [-.1, -2.2], [.15, -3.0], [-.05, -3.8], [.1, -4.6], [-.1, -5.4], [0, -6.2]]);
    W.pagar(scene, -9, -7, -4.2, -7); W.pagar(scene, 3.6, -7, 9, -7); W.pagar(scene, -9, -7, -9, 8); W.pagar(scene, 9, -7, 9, 8); W.pagar(scene, -9, 8, 9, 8);
    W.pohon(scene, -4.3, -4.4, { h: 2.7, r: 1.4, seed: 3 }); W.pohon(scene, 4.3, -5.2, { h: 2.4, r: 1.2, seed: 5 });
    W.pohon(scene, 4.75, -1.25, { h: 2.85, r: 1.6, seed: 9, n: 520 }); // pohon teduh
    W.pohon(scene, -6.4, 1.6, { h: 2.6, r: 1.35, seed: 11 }); W.pohon(scene, -3.2, 6.6, { h: 2.5, r: 1.3, seed: 13 }); W.pohon(scene, 3.6, 7.0, { h: 2.6, r: 1.3, seed: 15 }); W.pohon(scene, 7.2, 3.4, { h: 2.3, r: 1.2, seed: 17 });
    W.semak(scene, [[-2.9, -3.4, .42], [-3.5, -2.9, .3], [2.7, -3.9, .45], [3.4, -3.5, .3], [-5.2, -6.2, .55], [5.6, -6.1, .55], [-7.8, -2, .6], [8, -1, .55], [-2.2, -6.4, .36], [2.4, -6.3, .36], [-6, 4.5, .5], [5.8, 5.2, .5], [.9, 6.9, .45], [-1.4, 7.2, .4]]);
    W.bunga(scene, [[-2.3, -2.6, .6, '#ffd23f'], [2.2, -2.9, .55, '#ff6f91'], [-1.9, -5.3, .5, '#ffffff'], [1.9, -5.5, .5, '#ff8a3d'], [-3.7, -.9, .5, '#ff6f91'], [-2.4, 2.4, .55, '#ffffff'], [1.9, 3.3, .6, '#ffd23f'], [4.9, 1.3, .5, '#ff8a3d'], [-4.6, 3.1, .5, '#b98cff']]);
    W.batuSebar(scene, [[-1.75, -1.35, .14], [1.72, 1.25, .1], [-1.6, 1.3, .08], [-3.1, -1.9, .2], [3.0, -2.2, .16], [-2.2, -4.2, .12], [1.3, -4.1, .1], [5.3, .2, .22], [-4.9, -1.9, .24], [.4, 2.6, .07], [2.9, 2.1, .12]]);
    W.cemara(scene);
    // latar selalu hidup: pohon bergoyang, kupu-kupu, daun jatuh
    const pohonGoyang = scene.children.filter((o) => o.isGroup && o.children.some((c) => c.isInstancedMesh));
    S.anim((t) => pohonGoyang.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.25 + i * 1.7) * .014; g.rotation.x = Math.sin(t * .9 + i) * .008; }));
    S.pascaKamera(W.kupu(scene, [[-1.7, 1.05, -1.5, '#ffb02e'], [1.9, .8, -1.9, '#ffffff'], [3.2, 1.2, .4, '#ff7ab0'], [-2.6, .9, .9, '#7fd4ff']]));
    S.pascaKamera(W.daunJatuh(scene));
    // sudut kerja: tumpukan papan dan drum bekas berkarat
    { const karat = new THREE.MeshStandardMaterial({ map: teksturCat('#9a5a34', { karat: 1, seed: 31 }), roughness: .7, metalness: .35 });
      const papan = new THREE.MeshStandardMaterial({ map: teksturKayu('#d9a05a', '#8a521f', 4), roughness: .8 });
      for (let i = 0; i < 7; i++) { const b = kotak(1.5, .05, .17, papan, -2.55 + (i % 2) * .05, .06 + Math.floor(i / 3) * .055, -1.75 + (i % 3) * .19, scene); b.rotation.y = .28 + (i % 4) * .03; }
      for (const [x, z, ry] of [[-3.5, -3.1, .5], [-2.7, -3.6, -.2]]) { const d = silinder(.3, .88, karat, x, .3, z, scene, 32); d.rotation.set(0, ry, PI / 2); }
      const d3 = silinder(.3, .88, karat, -3.9, .44, -2.2, scene, 32); }

    // ================================================================ pemanggang
    const G = K.buatPemanggang(scene), P = G.P; S.nama('pemanggang', P);
    const A = K.alat(scene);
    for (const k of ['kuas', 'gerinda', 'palu', 'bor', 'las', 'ember', 'piring']) S.nama('alat_' + k, A[k]);
    const sinar = (p, t, uk = .55) => S.anim(E.kilau(scene, { di: p, pada: t, ukuran: uk }));
    const dbu = (p, t, r = .45) => S.anim(E.debu(scene, { di: p, pada: t, r }));

    // ---- posisi badan pemanggang sepanjang waktu
    const tAngkat = w(9, 2) - .15;
    const tGeser0 = w(23, 9) - .1, tGeser1 = Math.min(t1(23) - .05, w(23, 12) + .5);
    const tDorong0 = t0(25) + .35, tDorong1 = t1(25) - .05;
    const XP = (t) => t < tGeser0 ? 0 : t < tDorong0 ? lerp(0, X2, smooth(ramp(t, tGeser0, tGeser1))) : lerp(X2, X3, smooth(ramp(t, tDorong0, tDorong1)));
    const YP = (t) => {
      if (t < hook) return PJ / 2 + 1.5 * (1 - Math.min(1, ramp(t, .02, .42)) ** 2) + .03 * Math.sin(ramp(t, .42, .6) * PI);
      if (t < t0(2)) return lerp(PJ / 2, G.tinggiSumbu, backOut(ramp(t, hook, hook + .34)));
      return lerp(R, G.tinggiSumbu, backOut(ramp(t, tAngkat, tAngkat + .75)));
    };
    const posisiP = (t) => V(XP(t), YP(t), 0);
    S.daftar(P);
    S.anim((t) => {
      P.position.copy(posisiP(t));
      let rz = 0; if (t < hook) rz = PI / 2; else if (t < t0(2)) rz = PI / 2 * (1 - smoother(ramp(t, hook, hook + .3)));
      // saat didorong, ujung kiri diangkat sedikit dengan roda sebagai tumpuan
      const miring = -.07 * smooth(ramp(t, tDorong0 - .25, tDorong0)) * (1 - smooth(ramp(t, tDorong1, tDorong1 + .2)));
      if (miring) { const px = .394, py = -G.tinggiSumbu + .11, c = Math.cos(miring), s = Math.sin(miring); P.position.x += px - (c * px - s * py); P.position.y += py - (s * px + c * py); rz = miring; }
      P.rotation.set(0, 0, rz);
      // getar kecil ketika digeser
      if (t > tGeser0 && t < tGeser1) { P.rotation.x = Math.sin(t * 31) * .008; P.position.y += Math.abs(Math.sin(t * 23)) * .006; }
    });
    const dunia = (x, y, z, t) => V(XP(t) + x, YP(t) + y, z); // titik pada drum (koordinat sumbu)

    // ---- tampak per rentang waktu dan datang merakit
    const tampak = (o, ...rent) => { S.daftar(o); S.anim((t) => { o.visible = rent.some(([a, b]) => t >= a && t < b); }); };
    const datang = (o, t, { dari = [0, .7, 0], dur = .42, putar = [0, 0, 0], skala = .35, bunyi = 'pop', keras = -12 } = {}) => {
      S.daftar(o);
      S.anim((tt) => { const k = (tt - t) / dur; if (k < 0 || k >= 1) return; const e = backOut(k);
        o.position.x += dari[0] * (1 - e); o.position.y += dari[1] * (1 - e); o.position.z += dari[2] * (1 - e);
        o.rotation.x += putar[0] * (1 - e); o.rotation.y += putar[1] * (1 - e); o.rotation.z += putar[2] * (1 - e);
        o.scale.multiplyScalar(lerp(skala, 1, smoother(Math.min(1, k * 1.6)))); });
      if (bunyi) S.sfx(bunyi, t + dur * .7, keras);
    };
    // bagian pemanggang: muncul sebentar di pratinjau pembuka, lalu dirakit sungguhan pada waktunya
    let urut = 0;
    const bagian = (o, mulai, opsi = {}, { pratinjau = true, sampai = 1e9 } = {}) => {
      tampak(o, ...(pratinjau ? [[hook, t0(2)]] : []), [mulai, sampai]);
      if (pratinjau) datang(o, hook + .04 + (urut++ % 9) * .045, { ...opsi, dur: .36, bunyi: null });
      datang(o, mulai, opsi);
    };
    const takTerhingga = 1e9;
    bagian(G.engsel[0].bawah, w(6, 4) - .1, { dari: [-.3, .5, -.6], putar: [1.5, 0, 0] });
    bagian(G.engsel[0].atas, w(6, 4) - .02, { dari: [-.3, .5, -.6], bunyi: null });
    bagian(G.engsel[1].bawah, w(6, 5) + .05, { dari: [.3, .5, -.6], putar: [1.5, 0, 0] });
    bagian(G.engsel[1].atas, w(6, 5) + .13, { dari: [.3, .5, -.6], bunyi: null });
    G.kaki.forEach((k, i) => {
      const t = w(9, 3) - .15 + i * .26, sx = i % 2 ? 1 : -1, sz = i < 2 ? 1 : -1;
      bagian(k.g, t, { dari: [sx * .5, -.25, sz * .5], putar: [sz * .7, 0, sx * .5], dur: .38, bunyi: 'dentang', keras: -20 });
      if (k.sepatu) tampak(k.sepatu, [t0(2), w(24, 8) + .05]);
      S.anim((tt) => { k.las.material.emissiveIntensity = 1.6 * (tt > t + .3 ? 1 - ramp(tt, t + .9, t + 2.2) : 0); });
      sinar((tt) => dunia(k.atas.x, k.atas.y, k.atas.z, tt), t + .34, .4);
    });
    bagian(G.palang, w(9, 7), { dari: [0, -.4, .5] });
    bagian(G.pegangan, w(12, 3) - .12, { dari: [0, .35, .7], putar: [0, 0, .8], dur: .5, bunyi: 'palu_kayu', keras: -12 });
    bagian(G.kaleng, w(15, 9) - .05, { dari: [0, -.3, .65], putar: [0, 2, 0], dur: .55, bunyi: 'dentang', keras: -18 });
    bagian(G.as, w(24, 2) - .1, { dari: [.8, .1, 0], dur: .5, bunyi: 'dentang', keras: -18 });
    G.roda.forEach((r, i) => bagian(r.g, w(24, 8) - .2 + i * .22, { dari: [.15, .15, i ? -.7 : .7], putar: [0, 0, 6], dur: .5, bunyi: 'ratchet/wrench', keras: -16 }));
    bagian(G.rakBraket, w(27, 1), { dari: [0, -.2, .5] });
    G.rak.forEach((r, i) => bagian(r, w(27, 3) - .05 + i * .34, { dari: [i % 2 ? .9 : -.9, .25, .4], putar: [0, i % 2 ? .6 : -.6, 0], dur: .4, bunyi: 'knock/wood', keras: -12 }));
    bagian(G.termo, w(31, 6) - .15, { dari: [.05, .4, .45], putar: [0, 0, 5], skala: 1.8, dur: .5, bunyi: 'ding', keras: -16 });
    bagian(G.ventBawah.dasar, w(18, 4) + .05, { dari: [-.55, .1, .2], putar: [4, 0, 0], dur: .45, bunyi: 'engkol' });
    bagian(G.ventAtas.dasar, w(18, 7) + .1, { dari: [0, .55, .25], putar: [0, 4, 0], dur: .45, bunyi: 'engkol' });
    G.penyangga.forEach((p, i) => bagian(p, w(21, 2) - .1 + i * .28, { dari: [0, .5, i ? .2 : -.2], dur: .38, bunyi: 'dentang', keras: -22 }));
    G.jeruji.forEach((j, i) => bagian(j, w(21, 8) - .1 + i * .095, { dari: [0, .55 + (i % 3) * .05, .1], dur: .32, bunyi: i % 3 ? null : 'ting', keras: -20 }, { pratinjau: true }));
    tampak(G.jarArang, [hook, t0(2)], [w(15, 3) - .2, takTerhingga]); datang(G.jarArang, w(15, 3) - .2, { dari: [0, .75, .1], dur: .5 });
    G.lubang.forEach((l, i) => tampak(l, [w(15, 5) + i * .1, takTerhingga]));
    tampak(G.arang, [hook, t0(2)], [w(8, 3) - .35, takTerhingga]);
    tampak(G.abu, [w(14, 3) - .2, w(15, 11)]);
    { const gb = new THREE.DodecahedronGeometry(.02, 0), ab = [M('#a39e95', { rough: 1, flat: true }), M('#77726b', { rough: 1, flat: true })];
      for (let i = 0; i < 90; i++) { const m = mesh(gb, ab[i % 2], ((i * 37) % 83) / 83 * .84 - .42, .006 + ((i * 11) % 7) * .002, ((i * 53) % 61) / 61 * .34 - .17, G.abu); m.rotation.set(i, i * 2, i * 3); m.scale.setScalar(.45 + ((i * 17) % 10) / 18); } }
    S.daftar(G.abu); S.daftar(G.isiKaleng); S.daftar(G.arang);
    S.anim((t) => {
      const k = smooth(ramp(t, w(14, 3), w(14, 6) + .2)); G.abu.position.y = -R + .02 + .14 * k; G.abu.scale.set(1, 1, 1);
      if (t > w(15, 10)) G.abu.position.y -= .2 * smooth(ramp(t, w(15, 10), w(15, 11)));
      const isi = ramp(t, w(15, 10), t1(15)); G.isiKaleng.scale.y = 1 + 7 * isi; G.isiKaleng.position.y = -.062 + .035 * isi;
      // arang diangkat oleh jeruji
      G.arang.position.y = .07 * smoother(ramp(t, w(15, 4) - .1, w(15, 4) + .35));
    });

    // ---- warna: cat naik menutup karat di pembuka
    const catAwal = w(1, 4) - .15, catAkhir = hook - .05;
    S.anim((t) => { G.u.catY.value = t < hook ? lerp(-.06, 1.04, ramp(t, catAwal, catAkhir)) : 99; });
    // ---- panas membara
    const bara1 = jalur([[w(11, 3) - .2, 0], [w(11, 6), .42], [t0(12), .42], [w(12, 6), .22], [t1(13), 0]]);
    S.anim((t) => { const v = t < w(11, 3) - .2 ? 0 : bara1(t) * (1 + .07 * Math.sin(t * 9)); for (const m of G.matLuar) m.emissiveIntensity = v; });
    // ---- tembus pandang
    const xr = jalur([[t0(14), 0], [t0(14) + .5, 1], [t0(18) - .1, 1], [t0(18) + .4, 0], [t0(19), 0], [t0(19) + .4, 1], [t0(20) - .3, 1], [t0(20), 0]]);
    S.anim((t) => G.xray(t < t0(14) ? 0 : xr(t)));
    // ---- nyala arang
    const nyala = jalur([[0, .9], [t0(2), .9], [w(8, 3), 1], [t0(14), 1], [w(14, 4), .85], [w(14, 6) + .3, .04], [t0(17), .25], [w(17, 3), .25], [w(17, 6), .03], [w(18, 4), .05], [t0(19) + .5, 1], [t0(29), 1], [T, .9]]);
    S.anim((t) => G.nyala(nyala(t), Math.sin(t * 5.3)));

    // ---- tutup: sudut engsel dan posisi saat belum berengsel
    const sudutTutup = jalur([
      [0, 0], [w(4, 0) - .05, 0], [w(4, 1) + .25, -1.8], [t0(5), -1.8], [t0(5) + .35, 0],
      [w(7, 0), 0], [w(7, 0) + .35, -.95], [w(7, 1) + .15, 0], [w(7, 1) + .55, -.55], [t0(8), -.55], [t0(8) + .5, -1.8], [t0(9), -1.8], [t0(9) + .4, 0],
      [w(11, 10) - .1, 0], [w(11, 11), -.35], [t0(12), -.35], [t0(12) + .4, 0], [w(13, 1) - .15, 0], [w(13, 1) + .55, -.46], [t1(13) - .1, -.46], [t0(14) + .35, 0],
      [t0(15), 0], [t0(15) + .5, -1.9], [w(17, 1), -1.9], [w(17, 2) + .25, 0],
      [t0(20), 0], [t0(20) + .5, -1.9], [t0(23), -1.9], [t0(23) + .5, 0],
      [t0(26), 0], [t0(26) + .5, -1.9], [t0(27), -1.9], [t0(27) + .5, 0],
      [t0(29), 0], [t0(29) + .45, -1.9], [w(29, 4), -1.9], [w(29, 6), 0],
    ]);
    S.daftar(G.poros); S.daftar(G.tutup);
    const pegangT = V(0, .74, -.04), jatuhT = V(-.2, -.3, -1.3);
    const geserTutup = (t) => {
      if (t < t0(5) || t >= t0(6) + .7) return null;
      if (t < w(5, 9) - .05) { const k = smoother(ramp(t, w(5, 2) - .25, w(5, 2) + .3)); return { p: pegangT.clone().multiplyScalar(k), r: .12 * k + .035 * k * Math.sin(t * 7) * ramp(t, w(5, 6), w(5, 9)) }; }
      if (t < t0(6)) { const k = ramp(t, w(5, 9) - .05, w(5, 12) - .05), p = pegangT.clone().lerp(jatuhT, k); p.y = lerp(pegangT.y, jatuhT.y, k * k) + .12 * Math.sin(PI * k); const m = ramp(t, w(5, 12) - .05, w(5, 12) + .25); p.y += .09 * Math.sin(PI * m) * (1 - m); return { p, r: lerp(.12, -.3, k) }; }
      const k = smoother(ramp(t, t0(6), t0(6) + .7)); const p = jatuhT.clone().multiplyScalar(1 - k); p.y += .7 * Math.sin(PI * k); return { p, r: -.3 * (1 - k) };
    };
    S.anim((t) => {
      G.poros.rotation.x = sudutTutup(t);
      const g = geserTutup(t); if (g) { G.tutup.position.set(g.p.x, g.p.y, R + g.p.z); G.tutup.rotation.x = g.r; }
    });
    S.sfx('derit', w(4, 0), -10); S.sfx('dentang', w(5, 12) - .02, -8); S.sfx('derit', w(7, 0), -10); S.sfx('derit', w(7, 1) + .15, -12);
    S.sfx('derit', t0(8), -12); S.sfx('dentang', t0(9) + .38, -18); S.sfx('derit', w(13, 1) - .1, -10); S.sfx('derit', t0(15), -12); S.sfx('dentang', w(17, 2) + .22, -8);
    S.sfx('derit', t0(20), -12); S.sfx('dentang', w(29, 6) - .02, -10); S.sfx('derit', t0(29), -12);
    dbu(V(-.2, .02, -1.3), w(5, 12) - .03, .55);

    // ================================================================ tokoh
    const budi = S.tokoh(buatTokoh(scene, 'budi', { avatar: 'Male_Adult_09', mulai: [-.82, -.13], hadap: 80 }));
    const tia = S.tokoh(buatTokoh(scene, 'tia', { avatar: 'Female_Adult_08', mulai: [-3.4, -1.4], hadap: 80 }));
    const dedi = S.tokoh(buatTokoh(scene, 'dedi', { avatar: 'Male_Adult_16', mulai: [-3.6, .5], hadap: 90 }));
    const sari = S.tokoh(buatTokoh(scene, 'sari', { avatar: 'Female_Adult_17', mulai: [-4.1, -.7], hadap: 85 }));
    for (const o of [tia, dedi, sari]) S.akhir((t) => { o.actor.root.visible = t >= t0(23) - .02 && t < t0(24) + 1.6; });
    const tangan = (o) => new THREE.Vector3();
    const genggam = (alat, sisi = ['R', 'L'], extra = {}) => () => { alat.updateMatrixWorld(true); const o = { ...extra }; for (const s of sisi) if (alat.userData.pegang[s]) o[s] = alat.localToWorld(alat.userData.pegang[s].clone()); return o; };
    const alatTampak = (alat, ...rent) => tampak(alat, ...rent);
    const arahkan = (alat, titik, arahGagang) => { alat.position.copy(titik); alat.quaternion.setFromUnitVectors(V(0, 0, 1), arahGagang.clone().normalize()); };
    // palu dan sejenisnya: muka memukul ke arah `pukul`, gagang ke arah `gagang`
    const orientasi = (pukul, gagang) => { const y = pukul.clone().negate().normalize(), z = gagang.clone(); z.addScaledVector(y, -z.dot(y)).normalize(); const x = y.clone().cross(z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };

    // ---------------- 1. ambil drum, cat, jadi pemanggang
    const phi = (t) => -1.38 + .26 * Math.sin(t * 8.5);
    const kuasY = (t) => clamp(lerp(.42, .98, ramp(t, catAwal, catAkhir)), .42, .96);
    alatTampak(A.kuas, [.3, hook]);
    S.anim((t) => { const f = phi(t), n = V(Math.sin(f), 0, Math.cos(f)); arahkan(A.kuas, V(n.x * R, kuasY(t), n.z * R), n); });
    budi.tangan(.35, hook - .02, (t) => ({ R: A.kuas.localToWorld(V(0, 0, .22)), crouch: .45 * (1 - ramp(t, catAwal, catAkhir)) + .05, lean: .28 }), .3, .15);
    for (let k = 0; k < 3; k++) S.sfx('kuas', catAwal + k * .3, -10, .28);
    budi.aksi(0, 'idle', 'determined').aksi(hook + .3, 'cheer', 'grin').aksi(t0(2), 'idle', 'worry');
    budi.ke(hook - .08, hook + .42, -.92, -.66, 40, { tetap: true });
    S.sfx('dentang', .42, -6); dbu(V(0, .02, 0), .42, .5);
    S.sfx('whoosh', hook - .1, -8); S.sfx('boom', hook + .05, -12); S.kilat(hook + .02, .7); S.sfx('sparkle', hook + .35, -14);
    const apiBuka = E.api(scene, { asal: V(0, .86, 0), kuat: (t) => t >= hook + .2 && t < t0(2) ? ramp(t, hook + .2, hook + .55) : 0, n: 16, lebar: .7, dalam: .2, tinggi: .3 }); S.anim(apiBuka);

    // ---------------- 2. drum tertutup, steik memantul
    budi.ke(t0(2), t0(2) + .5, -.52, -.7, 26);
    const lempar = w(2, 9) - .02, pantul = w(2, 11) - .05, mendarat = pantul + .6;
    const titikLempar = V(-.28, 1.22, -.32);
    budi.tangan(t0(2) + .3, lempar + .2, (t) => { const k = smoother(ramp(t, lempar - .38, lempar - .16)), j = smoother(ramp(t, lempar - .15, lempar)); const p = V(-.56, 1.08, -.4).lerp(V(-.78, 1.42, -.72), k).lerp(titikLempar, j); return { R: p, lean: .2 * j }; }, .25, .18);
    budi.aksi(lempar + .25, 'idle', 'surprised').aksi(w(2, 11) + .35, 'angkatbahu', 'sad');
    const steik = S.nama('steik', K.steak(scene, 'mentah', 1.75)); tampak(steik, [t0(2) + .25, t0(3)]);
    const puncak = V(.02, 2 * R + .045, .02), tanah = V(.42, .035, .74);
    S.anim((t) => {
      if (t < lempar) { steik.position.copy(t > t0(2) + .55 ? V().copy(titikLempar).set(0, 0, 0) : V()); budi.actor.R.wr.getWorldPosition(steik.position); steik.position.y += .02; steik.rotation.set(0, 0, 0); }
      else if (t < pantul) { const k = ramp(t, lempar, pantul); steik.position.copy(titikLempar).lerp(puncak, k); steik.position.y += .42 * Math.sin(PI * k); steik.rotation.set(k * 6, k * 2, k * 4); }
      else if (t < mendarat) { const k = ramp(t, pantul, mendarat); steik.position.copy(puncak).lerp(tanah, k); steik.position.y = lerp(puncak.y, tanah.y, k * k) + .5 * Math.sin(PI * k) * (1 - k * .35); steik.rotation.set(6 + k * 6.57, 2, 4 + k * 2.28); }
      else { steik.position.copy(tanah); steik.rotation.set(0, .5, 0); }
    });
    S.akhir((t) => { if (t < lempar && steik.visible) { budi.actor.R.wr.getWorldPosition(steik.position); steik.position.y += .03; steik.position.x += .04; } });
    S.sfx('whoosh', lempar, -10); S.sfx('thud', pantul, -4); S.sfx('dentang', pantul, -14); S.sfx('thud', mendarat, -10);
    sinar(puncak, pantul, .5); dbu(tanah, mendarat, .2);
    S.label({ t0: w(2, 4) - .1, t1: t0(3), teks: 'TERTUTUP', warna: 'bahaya', di: [.2, 2 * R, .1], geser: [.16, -.3] });

    // ---------------- 3. gerinda membelah memanjang
    const g0 = w(3, 2) - .15, g1 = t1(3) - .12;
    const gx = (t) => lerp(-.47, .47, smooth(ramp(t, g0, g1)) * .5 + ramp(t, g0, g1) * .5);
    const arahG = V(-.62, .42, .66);
    alatTampak(A.gerinda, [w(3, 1) - .2, g1 + .1]);
    S.anim((t) => { arahkan(A.gerinda, V(gx(t), R + .004 + Math.sin(t * 47) * .004, R + .008), arahG); const c = A.gerinda.getObjectByName('putar'); if (c) c.rotation.x = t * 38; });
    budi.ke(t0(3), g0 - .1, -.88, .66, 124).ke(g0, g1, .06, .66, 124, { tetap: true });
    budi.tangan(t0(3) + .25, g1, genggam(A.gerinda, ['R', 'L'], { crouch: .68, lean: .45 }), .35, .2);
    budi.aksi(t0(3), 'idle', 'determined');
    const garis = mesh(new THREE.BoxGeometry(1, .016, .012), new THREE.MeshBasicMaterial({ color: '#ffb13b', toneMapped: false }), 0, R, R + .006, scene); garis.castShadow = false;
    tampak(garis, [g0, w(4, 0)]); S.anim((t) => { const x = gx(t); garis.scale.x = Math.max(.001, x + .49); garis.position.x = (-.49 + x) / 2; garis.material.color.set('#ffb13b').lerp(new THREE.Color('#2a1a10'), ramp(t, g1, w(4, 0))); });
    S.anim(E.percikan(scene, { sumber: (tl) => V(gx(tl), R, R + .02), arah: V(.5, .35, .8), dari: g0, sampai: g1, laju: 150, cepat: 2.1 }));
    S.sfx('gerinda', g0, -8, g1 - g0);
    const panahCut = E.panah('#ffd81f', .3, .045); scene.add(panahCut); panahCut.rotation.z = -PI / 2; tampak(panahCut, [t0(3) + .15, g0 + .25]); S.daftar(panahCut); S.anim((t) => panahCut.position.set(-.5 + Math.sin(t * 9) * .03, R + .14, R + .06));

    // ---------------- 4-5. tutup lepas, dipegang, jatuh
    budi.ke(t0(4), t0(4) + .6, -1.08, .5, 118);
    budi.aksi(t0(4), 'sajikan', 'smile');
    S.label({ t0: w(4, 0) + .2, t1: t0(5), teks: 'TUTUP', di: (t) => G.tutup.localToWorld(V(.1, R, 0)), geser: [.18, -.12] });
    budi.ke(t0(5), t0(5) + .55, -.86, -.06, 90);
    budi.tangan(t0(5) + .3, w(5, 9) - .08, (t) => { const g = geserTutup(t) || { p: V() }; const y = R + g.p.y, z = g.p.z; return { R: V(-.53 + g.p.x, y + .08, z + .2), L: V(-.53 + g.p.x, y + .08, z - .2), crouch: .35 * (1 - ramp(t, w(5, 2) - .25, w(5, 2) + .3)) }; }, .35, .1);
    budi.aksi(t0(5), 'idle', 'worry').aksi(w(5, 9), 'idle', 'shock').aksi(w(5, 10) + .5, 'angkatbahu', 'sad');
    S.label({ t0: w(5, 6), t1: w(5, 9), teks: 'PEGAL!', warna: 'panas', di: [-.8, 1.45, 0], geser: [.22, -.16] });

    // ---------------- 6-7. engsel
    budi.ke(t0(6), t0(6) + .4, -.95, -.78).ke(t0(6) + .4, t0(6) + 1.1, .93, -.62, -74);
    const pukul = V(0, 0, 1), qPalu = orientasi(pukul, V(.85, .45, -.3));
    const ketuk = [w(6, 6) - .05, w(6, 6) + .27, w(6, 8) - .02];
    alatTampak(A.palu, [t0(6) + 1.0, t0(7) + .15]);
    S.anim((t) => { let dekat = 0; for (const k of ketuk) dekat = Math.max(dekat, t < k ? ramp(t, k - .12, k) ** 2 : 1 - ramp(t, k, k + .18)); A.palu.position.set(.27, R + .02, -R - .03 - .15 * (1 - dekat)); A.palu.quaternion.copy(qPalu); A.palu.rotateX(.5 * (1 - dekat)); });
    budi.tangan(t0(6) + 1.0, t0(7) + .1, genggam(A.palu, ['R'], { crouch: .7, lean: .3 }), .2, .2);
    budi.aksi(t0(6), 'idle', 'determined').aksi(t0(7) + .2, 'idle', 'happy');
    for (const k of ketuk) { S.sfx('palu', k, -6); sinar(V(.27, R, -R - .04), k, .3); }
    S.label({ t0: w(7, 0), t1: t0(8), teks: 'ENGSEL', di: [-.27, R + .01, -R - .03], geser: [.2, -.22] });

    // ---------------- 8. arang dituang, rumput terbakar
    budi.ke(t0(7), t0(7) + .7, -.85, -.82).ke(t0(7) + .7, w(8, 1) - .1, -.7, .02, 90);
    const tuang0 = w(8, 2) - .05, tuang1 = w(8, 4) + .1;
    const emberP = (t) => V(-.28, 1.06 - .06 * ramp(t, tuang0, tuang0 + .4), 0);
    const emberQ = (t) => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -1.45 * smoother(ramp(t, tuang0 - .25, tuang0 + .25)) * (1 - smoother(ramp(t, tuang1, tuang1 + .35)))).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -PI / 2));
    alatTampak(A.ember, [t0(8) + .15, w(8, 6) + .15]);
    const isiEmber = A.ember.getObjectByName('isi'); S.daftar(isiEmber);
    S.anim((t) => { A.ember.position.copy(emberP(t)); A.ember.quaternion.copy(emberQ(t)); isiEmber.scale.setScalar(Math.max(.01, 1 - ramp(t, tuang0, tuang1))); });
    budi.tangan(t0(8) + .15, w(8, 6) + .1, genggam(A.ember, ['R', 'L'], { lean: .15 }), .25, .25);
    budi.aksi(t0(8), 'idle', 'smile').aksi(w(8, 6) + .1, 'ouch', 'scared').aksi(t0(9), 'idle', 'determined');
    G.butirArang.forEach((b, i) => {
      S.daftar(b); const ts = tuang0 + .12 + (i / 96) * (tuang1 - tuang0 - .1), d = .34;
      const x0 = -.2 + ((i * 37) % 11 - 5) * .012, y0 = .5, z0 = ((i * 53) % 9 - 4) * .012;
      S.anim((t) => { if (t < w(8, 3) - .35 || t >= tuang1 + d + .1) return; if (t < ts) { b.visible = false; return; } const k = ramp(t, ts, ts + d); if (k >= 1) return; const tx = b.position.x, ty = b.position.y, tz = b.position.z; b.position.set(lerp(x0, tx, k), lerp(y0, ty, k * k), lerp(z0, tz, k)); b.rotation.x += (1 - k) * 4; });
    });
    S.sfx('arang', tuang0 + .2, -5, tuang1 - tuang0);
    const bakar = (t) => t >= w(8, 4) && t < t0(9) + .3 ? ramp(t, w(8, 4), w(8, 6) + .3) * (1 - ramp(t, t0(9), t0(9) + .3)) : 0;
    for (const [x, z, lb] of [[.1, .42, .9], [-.3, -.42, .5], [.55, .35, .25]]) S.anim(E.api(scene, { asal: V(x, .02, z), kuat: bakar, n: 12, lebar: lb * .7, dalam: .14, tinggi: .24 }));
    S.anim(E.asap(scene, { asal: V(.1, .25, .4), kuat: (t) => bakar(t) * .9, tinggi: 1.3, ukuran: .36, warna: '#8a8f96', gelap: .6 }));
    const gosong = mesh(new THREE.CircleGeometry(.75, 40), new THREE.MeshBasicMaterial({ color: '#1b140e', transparent: true, opacity: 0, depthWrite: false }), .05, .045, .05, scene); gosong.rotation.x = -PI / 2; gosong.castShadow = false;
    S.anim((t) => { gosong.material.opacity = .62 * ramp(t, w(8, 4), w(8, 6) + .4); gosong.visible = gosong.material.opacity > .01 && t < t0(23); });
    S.sfx('fire/whoosh', w(8, 4), -8);
    S.label({ t0: w(8, 4) + .25, t1: t0(9), teks: 'RUMPUT TERBAKAR!', warna: 'bahaya', di: [.1, .2, .45], geser: [.12, .32] });

    // ---------------- 9-10. kaki dilas
    budi.ke(t0(9), t0(9) + .35, -.75, .82).ke(t0(9) + .35, t0(9) + .95, .8, .66, -138);
    const lasTitik = (t) => { const k = G.kaki[1]; return dunia(k.atas.x + Math.sin(t * 13) * .012, k.atas.y, k.atas.z + .03, t); };
    const l0 = w(9, 3) + .15, l1 = w(9, 8) + .1;
    alatTampak(A.las, [t0(9) + .85, t1(9) - .05]);
    S.anim((t) => { if (t < t0(10)) arahkan(A.las, lasTitik(t), V(.55, .25, .8)); });
    budi.tangan(t0(9) + .9, t1(9) - .05, genggam(A.las, ['R'], { crouch: .75, lean: .25 }), .2, .25);
    
    for (const [i, k] of G.kaki.entries()) { const t = w(9, 3) - .15 + i * .26 + .3; S.anim(E.percikan(scene, { sumber: (tl) => dunia(k.atas.x, k.atas.y, k.atas.z + .02, tl), arah: V(k.atas.x > 0 ? .6 : -.6, .5, .7), dari: t, sampai: t + .5, laju: 120, cepat: 1.6, warna: '#bfe4ff' })); S.sfx('las', t, -12, .4); }
    S.anim((t) => {}); dbu(V(0, .02, 0), tAngkat + .1, .65); S.sfx('swoosh_up', tAngkat, -10);
    budi.ke(t0(10), t0(10) + .6, .74, -.5, -30); budi.aksi(t0(10), 'sajikan', 'grin');
    S.label({ t0: w(10, 0) + .15, t1: t0(11), teks: 'KAKI', di: (t) => dunia(-.39, -.52, .2, t), geser: [-.14, -.1] });

    // ---------------- 11. panas, jari melepuh
    budi.ke(t0(11), t0(11) + 1.3, .3, .68, -162);
    const sentuh = w(11, 9) - .15, kaget = w(11, 11) + .05;
    budi.tangan(sentuh - .2, kaget, (t) => ({ R: V(.14, .84 + .2 * ramp(t, w(11, 10) - .1, w(11, 11)), R + .02), lean: .35, crouch: .12 }), .35, .12);
    budi.aksi(t0(11), 'idle', 'neutral').aksi(kaget, 'ouch', 'scared');
    S.angka({ t0: w(11, 3) - .3, t1: t0(12), dari: 40, ke: 380, dur: w(11, 6) - w(11, 3) + .3, fmt: '{n} °C', ubahWarna: ['#ffffff', '#ff5a2a'] });
    S.anim(E.asap(scene, { asal: V(0, 1.1, 0), kuat: (t) => t >= w(11, 4) && t < t0(12) ? ramp(t, w(11, 4), w(11, 6)) * .8 : 0, tinggi: .9, ukuran: .26, gelap: .35 }));
    S.anim(E.asap(scene, { asal: (t) => budi.actor.R.wr.getWorldPosition(V()), kuat: (t) => t >= w(11, 10) && t < w(11, 11) + 1 ? 1 - ramp(t, w(11, 11) + .5, w(11, 11) + 1) : 0, n: 8, tinggi: .5, ukuran: .16, laju: 1.4 }));
    S.sfx('pan/sizzle', w(11, 4), -12); S.sfx('alarm', w(11, 11), -16); sinar(V(.14, .86, R + .05), w(11, 10) - .02, .45);
    S.label({ t0: w(11, 8), t1: t0(12), teks: 'AUW!', warna: 'panas', di: (t) => budi.actor.R.wr.getWorldPosition(V()), geser: [-.24, -.16] });

    // ---------------- 12-13. pegangan kayu
    budi.ke(t0(12), t0(12) + .7, -.5, .555, 126);
    budi.aksi(t0(12), 'lihat', 'smile');
    S.label({ t0: w(12, 3) + .15, t1: t0(13), teks: 'KAYU', kecil: 'tetap adem', warna: 'air', di: (t) => G.gagang.getWorldPosition(V()), geser: [-.16, -.2] });
    S.sfx('sparkle', w(12, 6), -12);
    budi.tangan(w(13, 0) - .1, t1(13) - .05, () => { const p = G.gagang.getWorldPosition(V()); return { R: p.add(V(-.15, -.01, .02)), lean: .3 }; }, .3, .25);
    budi.aksi(t0(13), 'idle', 'happy');
    S.label({ t0: w(13, 1) + .25, t1: t0(14), teks: 'PEGANGAN', di: (t) => G.gagang.getWorldPosition(V()).add(V(.14, 0, 0)), geser: [.12, -.2] });

    // ---------------- 14. abu mencekik arang
    budi.ke(t0(14), t0(14) + .8, -1.25, -.2, 72); budi.aksi(t0(14), 'lihat', 'worry');
    S.angka({ t0: w(14, 1), t1: t0(15), dari: 320, ke: 60, dur: w(14, 6) - w(14, 1), fmt: '{n} °C', ubahWarna: ['#7fe0ff', '#ff5a2a'] });
    S.label({ t0: w(14, 5), t1: t0(15), teks: 'ABU', kecil: 'menutup arang', di: (t) => dunia(.2, -.16, .22, t), geser: [.18, .3] });
    const abuJatuh = E.asap(scene, { asal: (t) => dunia(0, -.2, .05, t), kuat: (t) => t >= w(14, 3) && t < w(14, 6) + .4 ? .8 : 0, n: 12, tinggi: -.05, ukuran: .2, warna: '#cfc9c0', angin: V(0, 0, 0) }); S.anim(abuJatuh);

    // ---------------- 15-16. jeruji arang, lubang, kaleng
    budi.ke(t0(15), t0(15) + .9, -.54, .46, 122);
    const lb0 = w(15, 5) - .1, lb1 = w(15, 7) + .3;
    const borX = (t) => lerp(-.07, .07, ramp(t, lb0, lb1));
    alatTampak(A.bor, [w(15, 4) + .3, lb1 + .2]);
    budi.tangan(lb0 - .25, lb1, genggam(A.bor, ['R'], { lean: .55, crouch: .6 }), .3, .25);
    S.anim((t) => { if (t > w(15, 4) && t < lb1 + .25) { arahkan(A.bor, V(borX(t), G.tinggiSumbu - R + .02 + .1 * (1 - ramp(t, lb0 - .35, lb0)) + Math.abs(Math.sin(t * 9)) * .012, .02), V(-.62, .7, .36)); const m = A.bor.getObjectByName('putar'); if (m) m.rotation.z = t * 45; } });
    S.anim(E.percikan(scene, { sumber: (tl) => V(borX(tl), G.tinggiSumbu - R + .01, .02), arah: V(0, .8, .3), dari: lb0, sampai: lb1, laju: 70, cepat: 1.0, lantai: .48 }));
    S.sfx('bor', lb0, -10, lb1 - lb0);
    budi.ke(t0(16), t0(16) + .6, -.86, .56, 128); budi.aksi(t0(15), 'idle', 'determined').aksi(t0(16), 'sajikan', 'smile');
    // butir abu jatuh lewat lubang ke kaleng
    { const abuB = []; const gb = new THREE.DodecahedronGeometry(.009, 0), mb = M('#bbb6ae', { rough: 1 });
      for (let i = 0; i < 40; i++) { const m = mesh(gb, mb, 0, 0, 0, scene); m.castShadow = false; abuB.push(m); }
      const a0 = w(15, 10), a1 = t1(15) + .5;
      S.anim((t) => abuB.forEach((m, i) => { const u = (t * 2.3 + i * .137) % 1; m.visible = t >= a0 && t < a1; m.position.set(XP(t) + ((i % 5) - 2) * .035, YP(t) - R - .14 * u * u, (i % 2 ? .022 : -.022)); })); }
    S.label({ t0: w(16, 1) - .1, t1: t0(17), teks: 'PENAMPUNG ABU', di: (t) => dunia(.05, -R - .1, .08, t), geser: [.1, .26] });
    S.label({ t0: w(15, 4) - .1, t1: w(15, 5) - .1, teks: 'JERUJI ARANG', di: (t) => dunia(.25, -.2, .15, t), geser: [.1, -.36] });

    // ---------------- 17. tutup rapat, api mati
    budi.aksi(t0(17), 'think', 'worry');
    S.anim(E.api(scene, { asal: (t) => dunia(0, -.14, 0, t), kuat: (t) => t >= t0(17) && t < w(17, 6) ? 1 - ramp(t, w(17, 2), w(17, 5) + .1) : 0, n: 14, lebar: .65, dalam: .2, tinggi: .2 }));
    S.anim(E.asap(scene, { asal: (t) => dunia(0, .05, 0, t), kuat: (t) => t >= w(17, 4) && t < t0(18) ? ramp(t, w(17, 4), w(17, 5)) * .8 : 0, n: 8, tinggi: .2, ukuran: .24, warna: '#8a8f96' }));
    S.label({ t0: w(17, 8) - .1, t1: t0(18), teks: 'BUTUH UDARA', warna: 'air', di: (t) => dunia(0, -.1, .25, t), geser: [.05, -.42] });

    // ---------------- 18-19. ventilasi
    budi.ke(t0(18), w(18, 3) - .2, -1.0, .06, 94);
    const v0 = w(18, 1), v1 = w(18, 4), v2 = w(18, 5) + .2, v3 = w(18, 7) + .05;
    alatTampak(A.bor, [w(15, 4) + .3, lb1 + .2], [v0 - .1, v1], [v2, v3 + .05], [w(31, 2) - .35, w(31, 5)]);
    const titikBawah = V(-PJ / 2 - .004, G.tinggiSumbu - R * .48, 0), titikAtas = V(-.27, G.tinggiSumbu + R + .008, 0);
    S.anim((t) => { let ti = null, ar = null; if (t >= v0 - .15 && t < v1) { ti = titikBawah.clone(); ar = V(-1, 0, 0); } else if (t >= v2 - .05 && t < v3 + .1) { ti = titikAtas.clone(); ar = V(0, .96, -.28); }
      if (!ti) return; ti.addScaledVector(ar, .012 * Math.abs(Math.sin(t * 9))); arahkan(A.bor, ti, ar); const m = A.bor.getObjectByName('putar'); if (m) m.rotation.z = t * 45; });
    budi.tangan(v0, v1 - .02, genggam(A.bor, ['R', 'L'], { crouch: .6, lean: .2 }), .3, .2);
    budi.ke(v1 + .05, v2 - .1, -.3, -.66, 2);
    budi.tangan(v2 + .05, v3, genggam(A.bor, ['R', 'L'], { lean: .4 }), .25, .2);
    budi.aksi(t0(18), 'idle', 'determined').aksi(t0(19), 'cheer', 'grin');
    S.anim(E.percikan(scene, { sumber: () => titikBawah, arah: V(-1, .3, .3), dari: v0 + .2, sampai: v1, laju: 80, cepat: 1.4 }));
    S.anim(E.percikan(scene, { sumber: () => titikAtas, arah: V(0, 1, .4), dari: v2 + .15, sampai: v3, laju: 80, cepat: 1.2 }));
    S.sfx('bor', v0 + .2, -11, v1 - v0 - .2); S.sfx('bor', v2 + .15, -11, v3 - v2 - .15);
    S.daftar(G.ventBawah.putar); S.daftar(G.ventAtas.putar);
    const putarBawah = jalur([[w(18, 12), 0], [w(18, 14) + .35, PI * 1.25], [w(33, 2) - .1, PI * 1.25], [w(33, 4) + .2, PI * 2], [w(34, 2) - .15, PI * 2], [w(34, 2) + .45, PI * 1.25]]);
    const putarAtas = jalur([[w(18, 13), 0], [w(18, 14) + .5, PI * 1.5]]);
    S.anim((t) => { G.ventBawah.putar.rotation.y = putarBawah(t); G.ventAtas.putar.rotation.y = putarAtas(t); });
    S.sfx('engkol', w(18, 13), -8); S.sfx('engkol', w(18, 14) + .1, -10);
    S.label({ t0: w(18, 4) + .35, t1: t0(19), teks: 'BAWAH', di: (t) => dunia(-PJ / 2 - .02, -R * .48, 0, t), geser: [.02, .3] });
    S.label({ t0: w(18, 7) + .4, t1: t0(19), teks: 'ATAS', di: (t) => dunia(-.27, R + .02, 0, t), geser: [.2, -.14] });
    // panah aliran udara
    const aliran = (warna, n, asal, ujung, t0a, t1a, kuat = () => 1) => {
      const list = []; const d = ujung.clone().sub(asal), arah = d.clone().normalize();
      for (let i = 0; i < n; i++) { const p = E.panah(warna, .17, .034); scene.add(p); p.quaternion.setFromUnitVectors(V(0, 1, 0), arah); list.push(p); }
      S.anim((t) => list.forEach((p, i) => { const on = t >= t0a && t < t1a; const k = kuat(t); p.visible = on && k > .05; if (!p.visible) return; const u = (t * 1.1 + i / n) % 1; p.position.copy(asal).addScaledVector(d, u); p.position.x += XP(t); p.scale.setScalar(Math.sin(PI * clamp(u * .9 + .05)) * ramp(t, t0a, t0a + .3) * k); }));
    };
    aliran('#35c8ff', 3, V(-1.0, .65, 0), V(-.56, .65, 0), t0(19), t0(20));
    aliran('#ff8a1e', 3, V(-.27, 1.14, 0), V(-.27, 1.62, 0), t0(19) + .2, t0(20));
    S.anim(E.api(scene, { asal: (t) => dunia(0, -.14, 0, t), kuat: (t) => t >= t0(19) && t < t0(20) ? ramp(t, t0(19) + .2, t0(19) + .8) : 0, n: 18, lebar: .7, dalam: .22, tinggi: .3 }));
    S.sfx('fire/whoosh', t0(19) + .2, -8);
    S.label({ t0: w(19, 1) - .2, t1: t0(20), teks: 'VENTILASI', di: (t) => dunia(.15, R - .02, .06, t), geser: [.08, -.18] });

    // ---------------- 20. steik gosong
    budi.ke(t0(20), t0(20) + .6, -1.1, .3, 100); budi.aksi(t0(20), 'lihat', 'worry').aksi(w(20, 6), 'tolak', 'sad');
    const steik2 = S.nama('steik_bara', K.steak(scene, 'mentah', 1.6)); tampak(steik2, [w(20, 0) - .15, t0(21) + .5]);
    const yBara = G.tinggiSumbu - R + .2;
    S.anim((t) => { const k = ramp(t, w(20, 0) - .15, w(20, 2) + .1); steik2.position.set(.02, lerp(1.55, yBara, k * k) + .05 * Math.sin(PI * ramp(t, w(20, 2) + .1, w(20, 2) + .35)), .04); steik2.rotation.set(0, .4, 0);
      if (t > t0(21)) { const u = smooth(ramp(t, t0(21), t0(21) + .5)); steik2.position.y += u * .9; steik2.position.x += u * .8; steik2.rotation.z = u * 5; }
      K.ubahDaging(steik2, t < w(20, 5) ? 'mentah' : t < w(20, 6) ? 'matang' : 'gosong'); });
    S.sfx('pan/sizzle', w(20, 2), -8); S.sfx('thud', w(20, 2) + .08, -16);
    S.anim(E.asap(scene, { asal: V(.02, yBara + .05, .04), kuat: (t) => t >= w(20, 2) && t < t0(21) ? ramp(t, w(20, 2), w(20, 6)) : 0, n: 12, tinggi: .7, ukuran: .24, warna: '#55585e', gelap: .75 }));
    S.anim(E.api(scene, { asal: (t) => dunia(0, -.17, 0, t), kuat: (t) => t >= w(20, 4) && t < t0(21) + .2 ? .8 * ramp(t, w(20, 4), w(20, 6)) * (1 - ramp(t, t0(21), t0(21) + .2)) : 0, n: 12, lebar: .55, dalam: .2, tinggi: .17 }));
    { const abuB = []; const gb = new THREE.DodecahedronGeometry(.008, 0), mb = M('#c9c4bb', { rough: 1 });
      for (let i = 0; i < 26; i++) { const m = mesh(gb, mb, 0, 0, 0, scene); m.castShadow = false; abuB.push(m); }
      S.anim((t) => abuB.forEach((m, i) => { m.visible = t >= w(20, 8) + i * .012 && t < t0(21); m.position.set(.02 + ((i * 37) % 17 - 8) * .011, yBara + .03 + .02 * ((i * 13) % 3) / 3, .04 + ((i * 53) % 11 - 5) * .009); })); }
    S.label({ t0: w(20, 6), t1: t0(21), teks: 'GOSONG', warna: 'panas', di: [.06, yBara + .03, .08], geser: [.16, -.3] });
    S.label({ t0: w(20, 9) - .15, t1: t0(21), teks: 'PENUH ABU', kecil: 'menempel di bara', di: [-.08, yBara, .1], geser: [-.14, .26] });

    // ---------------- 21-22. penyangga dan jeruji masak
    budi.ke(t0(21), t0(21) + .6, -.84, -.18, 88); budi.aksi(t0(21), 'idle', 'determined').aksi(t0(22), 'sajikan', 'grin');
    const s0 = w(21, 2) - .1, s1 = w(21, 5) + .4;
    const lasS = (t) => V(-.43 + .04 * Math.sin(t * 6), G.tinggiSumbu - .045, -(R - .045));
    alatTampak(A.las, [t0(9) + .85, t1(9) - .05], [s0 - .35, s1]);
    S.anim((t) => { if (t >= s0 - .4 && t < s1 + .1) arahkan(A.las, lasS(t), V(-.72, .62, .2)); });
    budi.tangan(s0 - .1, s1 - .05, genggam(A.las, ['R'], { lean: .4, crouch: .15 }), .3, .2);
    for (const x of [-.44, .44]) S.anim(E.percikan(scene, { sumber: (tl) => V(x, G.tinggiSumbu - .045, -(R - .04)), arah: V(x > 0 ? -.3 : .3, .7, .7), dari: s0 + (x > 0 ? .35 : .05), sampai: s1, laju: 110, cepat: 1.3, warna: '#bfe4ff', lantai: .5 }));
    S.sfx('las', s0 + .1, -10, s1 - s0 - .1);
    S.label({ t0: w(21, 2) + .15, t1: w(21, 7), teks: 'PENYANGGA', di: [.2, G.tinggiSumbu - .04, -(R - .03)], geser: [.1, -.26] });
    const daging = S.nama('steik_panggang', K.steak(scene, 'mentah', 1.5)); tampak(daging, [w(22, 0) - .1, t0(23) + .45], [t0(26), w(26, 8) + 1.2]);
    const igaG = S.nama('iga', K.iga(scene, 'mentah', 1.15)); tampak(igaG, [w(22, 1) - .1, t0(23) + .45], [w(29, 3) - .25, t0(30)]);
    const yJ = G.tinggiSumbu - .028 + .03;
    S.anim((t) => {
      let y = yJ; if (t < t0(26)) { const k = ramp(t, w(22, 0) - .1, w(22, 1)); y = lerp(1.6, yJ, k * k) + .05 * Math.sin(PI * ramp(t, w(22, 1), w(22, 1) + .25)); daging.position.set(XP(t) - .22, y, .02); daging.rotation.set(0, .3, 0); K.ubahDaging(daging, 'matang'); }
      const k2 = t < t0(29) ? ramp(t, w(22, 1) - .1, w(22, 2)) : ramp(t, w(29, 3) - .25, w(29, 3) + .1); igaG.position.set(XP(t) + .2, lerp(1.65, yJ, k2 * k2), .0); igaG.rotation.set(0, -.2, 0); K.ubahDaging(igaG, t < t0(29) ? 'mentah' : 'matang');
    });
    S.sfx('pan/sizzle', w(22, 1), -10); S.sfx('thud', w(22, 1), -18); S.sfx('pan/sizzle', w(29, 3) + .1, -12);
    S.anim(E.asap(scene, { asal: (t) => V(XP(t), yJ, 0), kuat: (t) => t >= w(22, 1) && t < t0(23) ? .8 : 0, n: 9, tinggi: .5, ukuran: .2, gelap: .45 }));
    S.label({ t0: w(22, 1) - .15, t1: t0(23), teks: 'JERUJI', di: [-.38, yJ - .02, .2], geser: [.02, .36] });

    // ---------------- 23. berat: digeser ke tempat teduh
    const tiba = w(23, 8) - .1;
    budi.ke(t0(23), w(23, 4), -.86, .27, 90);
    dedi.ke(t0(23) + .2, tiba, -.86, -.3, 90);
    tia.ke(t0(23) + .3, tiba, -.14, -.66, 90); sari.ke(t0(23) + .45, tiba, .42, -.66, 90);
    budi.ke(tGeser0, tGeser1, -.86 + X2, .27, 90, { tetap: true }); dedi.ke(tGeser0, tGeser1, -.86 + X2, -.3, 90, { tetap: true });
    tia.ke(tGeser0, tGeser1, -.14 + X2, -.66, 90, { tetap: true }); sari.ke(tGeser0, tGeser1, .42 + X2, -.66, 90, { tetap: true });
    const pegangUjung = (z) => (t) => ({ R: dunia(-PJ / 2 - .03, .06, z + .12, t), L: dunia(-PJ / 2 - .03, .06, z - .12, t), lean: .3 * ramp(t, tGeser0 - .3, tGeser0), crouch: .25 });
    budi.tangan(tiba, tGeser1 + .2, pegangUjung(.14), .3, .25); dedi.tangan(tiba, tGeser1 + .2, pegangUjung(-.16), .3, .25);
    tia.tangan(tiba, tGeser1 + .2, (t) => ({ R: dunia(-.14, .2, -.22, t), lean: .2 }), .3, .25); sari.tangan(tiba, tGeser1 + .2, (t) => ({ R: dunia(.34, .2, -.22, t), lean: .2 }), .3, .25);
    budi.aksi(t0(23), 'idle', 'determined'); dedi.aksi(0, 'idle', 'determined').aksi(tGeser1, 'cheer', 'grin'); tia.aksi(0, 'idle', 'smile').aksi(tGeser1 + .15, 'cheer', 'cheer'); sari.aksi(0, 'idle', 'determined').aksi(tGeser1 + .3, 'sajikan', 'happy');
    S.sfx('seret', tGeser0, -6, tGeser1 - tGeser0); S.sfx('thud', tGeser1, -8);
    for (let k = 0; k < 5; k++) for (const x of [-.38, .38]) dbu(V(lerp(0, X2, smooth(k / 5)) + x, .02, .25), lerp(tGeser0, tGeser1, k / 5), .22);
    S.label({ t0: w(23, 3) - .1, t1: tGeser0 + .2, teks: 'BERAT!', warna: 'panas', di: (t) => dunia(.1, R, 0, t), geser: [.04, -.2] });
    S.label({ t0: w(23, 11), t1: t0(24), teks: 'TEMPAT TEDUH', warna: 'hijau', di: (t) => dunia(.3, R, 0, t), geser: [.02, -.34] });

    // ---------------- 24-25. poros dan roda
    for (const o of [tia, dedi, sari]) o.ke(t0(24), t0(24) + 2.6, -1.8 + (o === sari ? -.5 : 0), -2.6 - (o === dedi ? .6 : 0), -30);
    budi.ke(t0(24), t0(24) + .9, X2 - .9, .62, 68); budi.aksi(t0(24), 'lihat', 'determined');
    S.label({ t0: w(24, 2) + .1, t1: w(24, 7) + .2, teks: 'POROS', di: (t) => dunia(.394, -G.tinggiSumbu + .11, .24, t), geser: [-.14, -.3] });
    for (const z of [.285, -.285]) sinar((t) => dunia(.394, -G.tinggiSumbu + .11, z, t), w(24, 8) + (z > 0 ? .15 : .37), .45);
    budi.ke(t0(25) - .25, t0(25) + .1, X2 - .9, .02, 90);
    budi.tangan(t0(25), t0(26) - .05, pegangUjung(0), .25, .2); budi.ke(tDorong0, tDorong1, X3 - .86, .02, 90, { tetap: true });
    budi.aksi(t0(25), 'idle', 'happy');
    S.daftar(G.roda[0].putar); S.daftar(G.roda[1].putar);
    S.anim((t) => { for (const r of G.roda) r.putar.rotation.z = -(XP(t) - X2) / .11 * (t > tDorong0 ? 1 : 0); });
    S.sfx('seret', tDorong0, -16, tDorong1 - tDorong0); S.sfx('ratchet/wrench', tDorong0 + .1, -14);
    S.label({ t0: w(25, 1) - .25, t1: t0(26), teks: 'RODA', di: (t) => dunia(.394, -G.tinggiSumbu + .11, .3, t), geser: [-.05, -.34] });

    // ---------------- 26. repot memegang piring
    budi.ke(t0(26), t0(26) + .9, X3 - .9, .6, 70); budi.aksi(t0(26), 'idle', 'worry').aksi(w(26, 7), 'idle', 'shock').aksi(t1(26) - .5, 'angkatbahu', 'sad');
    const lepas = w(26, 6) + .1;
    const goyang = (t) => Math.sin(t * 8.5) * ramp(t, w(26, 3), w(26, 4) + .2) * (1 - ramp(t, lepas + .4, lepas + .9));
    const piringP = (t) => V(X3 - .48 + goyang(t) * .035, 1.08 + Math.abs(goyang(t)) * .02, .7);
    const dasarPiring = M('#f3f0e9', { rough: .35 });
    // piring saji di tangan, lalu diletakkan di rak
    const taruhRak = V(X3 - .36, .79, R + .135), angkatRak = V(X3 - .48, 1.08, .7);
    tampak(A.piring, [t0(26) + .4, t0(27)], [t0(28) - .2, t0(30)]);
    const piringKini = (t) => t < t0(28) - .2 ? piringP(t) : angkatRak.clone().lerp(taruhRak, smoother(ramp(t, w(28, 0) - .1, w(28, 1) + .1)));
    S.anim((t) => { A.piring.position.copy(piringKini(t)); A.piring.rotation.set(0, 0, t < t0(27) ? goyang(t) * .25 + .5 * smooth(ramp(t, lepas - .2, lepas)) * (1 - ramp(t, lepas + .3, lepas + .8)) : 0); });
    const taruh = (t) => t < t0(28) - .2 ? 0 : smoother(ramp(t, w(28, 0) - .15, w(28, 1)));
    const pegangPiring = (t) => { const p = piringKini(t); return { R: p.clone().add(V(-.05, -.03, .13)), L: p.clone().add(V(-.02, -.03, -.13)), lean: .12 + .4 * taruh(t), crouch: .42 * taruh(t) }; };
    budi.tangan(t0(26) + .5, t0(27) + .1, pegangPiring, .35, .25);
    S.anim((t) => { if (t < t0(26)) return; const awal = piringP(t).add(V(0, .035, 0));
      if (t < lepas) { daging.position.copy(awal); daging.rotation.set(0, .3, goyang(t) * .25 + .45 * smooth(ramp(t, lepas - .25, lepas))); K.ubahDaging(daging, 'matang'); }
      else { const k = ramp(t, lepas, lepas + .5); daging.position.copy(piringP(lepas)).add(V(-.22 * k, 0, .16 * k)); daging.position.y = lerp(1.1, .04, k * k); daging.rotation.set(k * 4, .3, .45 + k * 2.7); } });
    S.sfx('whoosh', lepas, -14); S.sfx('thud', lepas + .5, -6); dbu(V(X3 - .58, .02, .59), lepas + .5, .24);
    S.label({ t0: lepas + .45, t1: t0(27), teks: 'JATUH!', warna: 'bahaya', di: [X3 - .58, .08, .59], geser: [.24, -.22] });

    // ---------------- 27-28. rak
    budi.ke(t0(27), t0(27) + .7, X3 - 1.08, .3, 98); budi.aksi(t0(27), 'lihat', 'smile');
    budi.ke(t0(28) - .2, t0(28) + .3, X3 - .84, .66, 112);
    budi.tangan(t0(28) - .1, w(28, 1) + .35, pegangPiring, .25, .35);
    budi.aksi(w(28, 1) + .2, 'sajikan', 'grin');
    S.sfx('pot/clang', w(28, 1) + .05, -20);
    S.label({ t0: w(28, 1) - .15, t1: t0(29), teks: 'RAK', di: [X3 + .3, .8, R + .2], geser: [.02, -.34] });

    // ---------------- 29. tidak bisa melihat
    budi.ke(t0(29), t0(29) + .6, X3 - .98, .46, 112); budi.aksi(t0(29), 'idle', 'neutral').aksi(w(29, 7), 'think', 'worry');
    S.anim(E.asap(scene, { asal: (t) => V(XP(t) - .27, 1.14, 0), kuat: (t) => t >= w(29, 6) && t < t0(30) + .4 ? ramp(t, w(29, 6), w(29, 7)) : 0, n: 10, tinggi: .8, ukuran: .22, gelap: .55 }));
    S.label({ t0: w(29, 8) - .1, t1: t0(30), teks: '?', warna: 'besar', di: [X3 + .1, G.tinggiSumbu + R, 0], geser: [.05, -.24] });
    S.sfx('ui_pop/blip', w(29, 8), -10);

    // ---------------- 30. kering vs mentah
    const mejaG = K.meja(scene, X3, 1.75); tampak(mejaG, [t0(30) - .15, t0(31) + .35]); datang(mejaG, t0(30) - .15, { dari: [0, -.8, 0], dur: .45, bunyi: 'knock/wood' });
    const hidangan = (dx, jenis, t) => { const g = grup(scene, X3 + dx, .8, 1.75); silinder(.2, .018, dasarPiring, 0, 0, 0, g, 32); const d = K.iga(g, jenis, 1.05); d.position.y = .04; tampak(g, [t, t0(31) + .35]); datang(g, t, { dari: [0, .55, 0], dur: .4, bunyi: 'thud', keras: -14 }); return S.nama('iga_' + jenis, g); };
    hidangan(-.23, 'kering', w(30, 2) - .25); hidangan(.23, 'mentah', w(30, 5) - .25);
    S.label({ t0: w(30, 2), t1: t0(31), teks: 'KERING', warna: 'panas', di: [X3 - .23, .86, 1.75], geser: [-.04, -.26] });
    S.label({ t0: w(30, 5), t1: t0(31), teks: 'MENTAH', warna: 'bahaya', di: [X3 + .23, .86, 1.75], geser: [.04, -.26] });
    budi.ke(t0(30), t0(30) + .8, X3 - .95, -.25, 52); budi.aksi(t0(30), 'think', 'worry').aksi(w(30, 4), 'angkatbahu', 'sad');

    // ---------------- 31. bor tutup, pasang pengukur suhu
    budi.ke(t0(30) + .85, t0(30) + 1.8, X3 + .55, -.72).ke(t0(30) + 1.8, w(31, 2) - .25, X3 + .58, .3, -102);
    const titikTermo = V(X3 + .12, G.tinggiSumbu + R * .866 + .004, R * .5 + .004), nT = V(0, .866, .5);
    const b0 = w(31, 2) - .05, b1 = w(31, 5) - .1;
    S.anim((t) => { if (t < w(31, 2) - .4 || t >= w(31, 5)) return; const p = titikTermo.clone().addScaledVector(nT, .1 * (1 - ramp(t, b0 - .25, b0)) + .012 * Math.abs(Math.sin(t * 9))); arahkan(A.bor, p, nT); const m = A.bor.getObjectByName('putar'); if (m) m.rotation.z = t * 45; });
    budi.tangan(b0 - .1, b1 + .15, genggam(A.bor, ['R', 'L'], { lean: .35 }), .3, .25);
    budi.aksi(t0(31), 'idle', 'determined').aksi(w(31, 6), 'sajikan', 'happy');
    S.anim(E.percikan(scene, { sumber: () => titikTermo, arah: V(0, .8, .7), dari: b0, sampai: b1, laju: 90, cepat: 1.3 }));
    S.sfx('bor', b0, -10, b1 - b0);
    const suhu = jalur([[w(31, 6) + .2, 0], [w(31, 7) + .4, .42], [t0(33), .42], [t0(33) + .3, .86], [w(33, 2), .86], [t0(34) - .1, .55], [t0(34), .12], [w(34, 2), .12], [t1(34), .5]]);
    S.anim((t) => G.suhu(suhu(t)));
    S.label({ t0: w(31, 7) - .1, t1: t0(32), teks: 'PENGUKUR SUHU', di: (t) => G.termo.getWorldPosition(V()), geser: [-.04, -.34] });

    // ---------------- 32. isi termometer (ruang diagram)
    const L0 = V(60, 0, 0);
    { const lab = grup(scene, L0.x, 0, 0); tampak(lab, [t0(32), t0(33)]);
      const kisi = kanvas(1024, 1024, (c, W2, H2) => { c.fillStyle = '#0d1b33'; c.fillRect(0, 0, W2, H2); c.strokeStyle = 'rgba(120,180,255,.22)'; c.lineWidth = 3; for (let i = 0; i <= 16; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, H2); c.moveTo(0, i * 64); c.lineTo(W2, i * 64); c.stroke(); } }, { ulang: [6, 3] });
      const bulat = new THREE.Mesh(new THREE.SphereGeometry(9, 40, 24), new THREE.MeshBasicMaterial({ map: kisi, side: THREE.BackSide, fog: false, toneMapped: false })); bulat.position.y = 1; lab.add(bulat);
      const alas = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: '#0a1429', fog: false, toneMapped: false })); alas.rotation.x = -PI / 2; alas.position.y = .02; lab.add(alas);
      // kumparan bimetal: spiral pipih
      const titik = []; for (let i = 0; i <= 260; i++) { const u = i / 260, a = u * PI * 2 * 3.6, r = .045 + u * .24; titik.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); }
      const spiral = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik), 400, .019, 10), new THREE.MeshStandardMaterial({ color: '#e7b15c', roughness: .3, metalness: .7, emissive: '#ff5a10', emissiveIntensity: 0 }));
      spiral.position.set(0, .82, 0); spiral.scale.z = 1.8; lab.add(spiral); S.nama('kumparan', spiral);
      const poros = silinder(.022, .26, M('#cfd5dc', { rough: .25, metal: .85 }), 0, .82, .1, lab, 16); poros.rotation.x = PI / 2;
      batang(V(0, .82, .2), V(0, 1.36, .2), .012, M('#cfd5dc', { rough: .25, metal: .85 }), lab);
      const muka = kanvas(512, 512, (c) => { c.fillStyle = '#f7f4ec'; c.beginPath(); c.arc(256, 256, 252, 0, 6.3); c.fill();
        for (let i = 0; i <= 20; i++) { const a = PI * .75 + i / 20 * PI * 1.5; c.strokeStyle = i > 14 ? '#e2352b' : i > 6 ? '#2e9e45' : '#2f6fd6'; c.lineWidth = i % 5 ? 14 : 22; c.beginPath(); c.moveTo(256 + Math.cos(a) * 178, 256 + Math.sin(a) * 178); c.lineTo(256 + Math.cos(a) * 226, 256 + Math.sin(a) * 226); c.stroke(); }
        c.fillStyle = '#222'; c.font = '700 76px Poppins, sans-serif'; c.textAlign = 'center'; c.fillText('°C', 256, 390); });
      silinder(.25, .04, M('#dfe3e8', { rough: .25, metal: .85 }), 0, 1.42, .18, lab, 48).rotation.x = PI / 2;
      const m = new THREE.Mesh(new THREE.CircleGeometry(.23, 48), new THREE.MeshBasicMaterial({ map: muka, toneMapped: false })); m.position.set(0, 1.42, .205); lab.add(m);
      const jarum = grup(lab, 0, 1.42, .215); kotak(.21, .024, .01, M('#d42a20', { rough: .4, emissive: '#d42a20', ei: .4 }), .09, 0, 0, jarum); bola(.028, M('#53585f', { metal: .7 }), 0, 0, 0, jarum);
      const panasN = (t) => smooth(ramp(t, w(32, 2) - .1, w(32, 8) + .2));
      S.daftar(spiral); S.daftar(jarum);
      S.anim((t) => { const k = panasN(t); spiral.rotation.z = -1.9 * k; spiral.scale.set(1 - .1 * k, 1 - .1 * k, 1.8); spiral.material.emissiveIntensity = .75 * k; jarum.rotation.z = -(PI * .75 + lerp(.06, .8, k) * PI * 1.5); });
      const naik = []; for (let i = 0; i < 6; i++) { const p = E.panah('#ff7a1e', .14, .028); lab.add(p); naik.push(p); }
      S.anim((t) => naik.forEach((p, i) => { const u = (t * .8 + i / 6) % 1; p.visible = t >= w(32, 2) - .15; p.position.set((i % 3 - 1) * .19, .2 + u * .36, .02 + (i % 2) * .08); p.scale.setScalar(Math.sin(PI * u)); }));
      S.sfx('ratchet/wrench', w(32, 3), -18); S.sfx('ratchet/wrench', w(32, 7), -16); S.sfx('ding', w(32, 8) + .2, -14);
      S.label({ t0: w(32, 2) - .1, t1: w(32, 3), teks: 'PANAS', warna: 'panas', di: [L0.x - .15, .42, .05], geser: [-.16, .06] });
      S.label({ t0: w(32, 4), t1: t0(33), teks: 'KUMPARAN LOGAM', di: [L0.x + .18, .68, .03], geser: [.06, .3] });
      S.label({ t0: w(32, 8) - .15, t1: t0(33), teks: 'JARUM', di: [L0.x + .09, 1.48, .22], geser: [.2, -.24] });
    }
    S.awan(t0(32), { dur: .62 }); S.awan(t0(33), { dur: .62 });

    // ---------------- 33-34. atur ventilasi
    budi.ke(t0(32), t0(32) + 1.6, X3 + .6, .8).ke(t0(32) + 1.6, t0(32) + 2.4, X3 - .9, .76).ke(t0(32) + 2.4, t0(33) - .2, X3 - .95, .02, 92);
    budi.tangan(t0(33) - .1, t1(34), (t) => ({ R: dunia(-PJ / 2 - .05, -R * .48 + .03 * Math.sin(putarBawah(t) * 3), .09, t), crouch: .7, lean: .2 }), .2, .3);
    budi.aksi(t0(33), 'idle', 'worry').aksi(t0(34), 'idle', 'smile').aksi(t0(35), 'cheer', 'grin');
    S.sfx('engkol', w(33, 2), -6); S.sfx('engkol', w(33, 3) + .1, -8); S.sfx('engkol', w(34, 2), -6);
    S.angka({ t0: t0(33) + .1, t1: t0(34), dari: 320, ke: 220, dur: t1(33) - t0(33) - .3, fmt: '{n} °C', ubahWarna: ['#ffd23f', '#ff5a2a'] });
    S.angka({ t0: t0(34), t1: t0(35), dari: 110, ke: 210, dur: t1(34) - t0(34) - .2, fmt: '{n} °C', ubahWarna: ['#7fe0ff', '#ffd23f'] });
    aliran('#35c8ff', 3, V(-1.0, .65, 0), V(-.56, .65, 0), t0(33), t0(35), (t) => t < t0(34) ? 1 - ramp(t, w(33, 2), w(33, 4) + .2) : ramp(t, w(34, 2), w(34, 2) + .5));
    S.label({ t0: w(33, 2), t1: t0(34), teks: 'TUTUP', warna: 'panas', di: (t) => dunia(-PJ / 2 - .02, -R * .48, 0, t), geser: [.2, .3] });
    S.label({ t0: w(34, 2) - .1, t1: t0(35), teks: 'BUKA', warna: 'air', di: (t) => dunia(-PJ / 2 - .02, -R * .48, 0, t), geser: [.2, .3] });

    // ---------------- 35. termometer
    S.label({ t0: w(35, 1) - .25, t1: t0(36), teks: 'TERMOMETER', di: (t) => G.termo.getWorldPosition(V()), geser: [-.04, -.34] });
    S.sfx('sparkle', w(35, 1), -12);

    // ---------------- 36. peringatan drum berbahaya (di lantai kerja yang sudah kosong)
    const DX = -.55;
    budi.ke(t0(35), t0(36) + .3, DX, -.82, 0); budi.aksi(t0(36), 'tolak', 'worry');
    const galv = S.nama('galvanis', K.drumBahaya(scene, 'galvanis')); galv.position.set(DX - .39, 0, 0);
    const kim = S.nama('kimia', K.drumBahaya(scene, 'kimia')); kim.position.set(DX + .39, 0, 0); kim.rotation.y = -PI / 4;
    const dg = w(36, 4) - .2, dk = w(36, 7) - .1;
    tampak(galv, [dg, 1e9]); datang(galv, dg, { dari: [0, 1.6, 0], skala: 1, dur: .5, bunyi: 'dentang', keras: -8 });
    tampak(kim, [dk, 1e9]); datang(kim, dk, { dari: [0, 1.6, 0], skala: 1, dur: .5, bunyi: 'dentang', keras: -8 });
    dbu(V(DX - .39, .02, 0), dg + .34, .5); dbu(V(DX + .39, .02, 0), dk + .34, .5);
    for (const [x, t] of [[DX - .39, w(36, 5) + .2], [DX + .39, w(36, 10) - .1]]) {
      const c = K.tandaSilang(scene, .42); c.position.set(x + (x < DX ? .07 : -.03), .5, .36); tampak(c, [t, 1e9]); S.daftar(c);
      S.anim((tt) => { const k = ramp(tt, t, t + .25); c.scale.setScalar(lerp(2.2, 1, backOut(k))); });
      S.sfx('boom', t + .05, -10); S.sfx('alarm', t + .1, -20);
    }
    S.anim(E.asap(scene, { asal: V(DX - .39, .92, 0), kuat: (t) => ramp(t, w(36, 5) + .3, w(36, 6) + .4), n: 10, tinggi: .8, ukuran: .28, warna: '#f4f4ee', gelap: .65 }));
    S.anim(E.asap(scene, { asal: V(DX + .39, .92, 0), kuat: (t) => ramp(t, w(36, 9), w(36, 10)), n: 10, tinggi: .8, ukuran: .28, warna: '#9ed64a', gelap: .75 }));
    S.label({ t0: w(36, 5), t1: T + 1, teks: 'GALVANIS', warna: 'bahaya', di: [DX - .39, .9, 0], geser: [-.02, -.3] });
    S.label({ t0: w(36, 9), t1: T + 1, teks: 'BEKAS KIMIA', warna: 'bahaya', di: [DX + .39, .9, 0], geser: [.02, -.46] });

    // ================================================================ transisi awan: pergantian waktu dan tempat
    S.awan(t0(29)); S.awan(t0(36));

    // ================================================================ busana sesuai cerita (kaos polos tetap)
    const ujung = 1e9, masak = [[t0(20), t0(21)], [t0(26), t0(27)], [t0(29), t0(31)], [t0(32), t0(36)]];
    const kerja = [[0, t0(20)], [t0(21), t0(26)], [t0(27), t0(29)], [t0(31), t0(32)], [t0(36), ujung]];
    const las9 = [t0(9), t1(9)], las21 = [t0(21), s1 + .25];
    const buka = (t) => 1 - Math.max(smooth(ramp(t, t0(9) + .45, t0(9) + .8)) * (1 - smooth(ramp(t, t1(9) - .25, t1(9) - .02))), smooth(ramp(t, s0 - .35, s0 - .05)) * (1 - smooth(ramp(t, s1, s1 + .2))));
    busana(S, budi, {
      celemek_kerja: kerja, celemek_masak: masak, topi_koki: masak,
      sarung: [[0, t0(11)], [t0(14), t0(20)], [t0(21), t0(26)], [t0(27), t0(29)], [t0(31), t0(32)], [t0(36), ujung]],
      sarung_panas: [[t0(33), t0(35)]],
      kacamata: [[t0(3) - .1, t1(3)], [t0(6), t0(8)], [t0(15), t0(16)], [t0(18), t0(19)], [t0(31), t0(32)], [t0(36), ujung]],
      topeng_las: [las9, las21], bukaTopeng: buka,
    });
    for (const o of [tia, dedi, sari]) busana(S, o, { sarung: [[t0(23), t0(24) + 2]] });
    // kilau kecil saat ganti perlengkapan di layar
    for (const t of [t0(20), t0(21), t0(26), t0(27), t0(31)]) { sinar(() => budi.actor.head.getWorldPosition(V()).add(V(0, -.35, .12)), t + .02, .65); S.sfx('ui_pop/blip', t + .02, -16); }

    // ================================================================ penanda sasaran, gelembung sisipan, semburat panas
    const bidik = (di, dari, sampai, r) => S.anim(E.sasaran(scene, S.camera, { di, dari, sampai, r }));
    bidik(V(.27, R, -R - .04), w(6, 6) - .6, ketuk[0] - .05, .1);
    bidik(titikBawah, v0 - .35, v0 + .25, .1);
    bidik(titikAtas, v2 - .35, v2 + .2, .1);
    bidik(titikTermo, w(31, 2) - .55, b0 + .1, .11);
    S.sisipan({ t0: ketuk[0] - .15, t1: t0(7) - .05, tg: [.27, R, -R - .05], az: 150, el: 28, d: .85, di: [.76, .19] });
    S.sisipan({ t0: w(18, 12) - .15, t1: t0(19) - .05, tg: (t) => dunia(-PJ / 2 - .02, -R * .48, 0, t), az: -90, el: 10, d: .75, di: [.24, .2] });
    S.sisipan({ t0: w(33, 2) - .1, t1: t1(34) - .05, tg: (t) => G.termo.getWorldPosition(V()), az: 0, el: 52, d: .48, di: [.76, .3] });
    S.rona({ t0: w(11, 3) - .2, t1: t0(12), warna: '#ff8a66', kuat: .3 });

    // ================================================================ suasana sore
    const sore = (t) => smooth(ramp(t, t0(27), t0(29) + 1.5));
    const c2 = (a, b) => { const A0 = new THREE.Color(a), B0 = new THREE.Color(b); return (k, out) => out.copy(A0).lerp(B0, k); };
    const wMat = c2('#fff0d2', '#ffc078'), wAtas = c2('#2f86e8', '#4c6fd0'), wBawah = c2('#cdeeff', '#ffd2a0'), wAwan = c2('#ffffff', '#ffdcc4'), wKabut = c2('#cdeaff', '#f1cdb4'), wHemi = c2('#d9efff', '#ffe0c8');
    const m0 = V(.45, .75, .5).normalize(), mTeduh = V(.6, .72, -.35).normalize(), mSore = V(.66, .52, .54).normalize(), arahM = V();
    S.arahMatahari = arahM;
    S.anim((t) => {
      const k = sore(t); wMat(k, sun.color); wAtas(k, langit.u.atas.value); wBawah(k, langit.u.bawah.value); wAwan(k, langit.u.warnaAwan.value); wKabut(k, scene.fog.color); wHemi(k, hemi.color);
      langit.u.geser.value = t * .0022;
      arahM.copy(m0).lerp(mTeduh, smooth(ramp(t, t0(23), t0(23) + 1.5))).lerp(mSore, k).normalize();
    });

    // ================================================================ kamera: satu take
    const kam = (t, tg, az, el, d, o = {}) => S.kamera({ t, tg, az, el, d, ...o });
    const ikutDrum = (dx, y, z = 0) => (t) => V(XP(t) + dx, y, z);
    kam(0, [-.14, .66, 0], 12, 11, 3.5, { dorong: .03 });
    kam(hook - .12, [-.08, .74, 0], 27, 15, 3.7, { m: .6 });
    kam(t0(2), [-.12, .5, .1], 14, 17, 3.3, { m: .9 });
    kam(w(2, 9), [0, .48, .15], 8, 20, 2.9, { m: .8 });
    kam(t0(3), (t) => V(gx(t) * .55 - .14, .46, .25), 8, 27, 3.0, { m: 1.0 });
    kam(t0(4), [-.05, .55, -.05], 26, 22, 3.0, { m: .8 });
    kam(t0(5), [-.3, .9, -.1], 32, 11, 4.1, { m: .9 });
    kam(w(5, 9) - .1, [-.25, .5, -.6], 40, 19, 3.9, { m: .9 });
    kam(t0(6), [.14, .5, -.36], 160, 22, 3.4, { m: 2.1, daz: 2 });
    kam(t0(7), [-.14, .34, -.32], 152, 22, 1.75, { m: .9, daz: 3 });
    kam(t0(8), [-.18, .78, 0], 30, 22, 3.5, { m: 2.4, daz: 1 });
    kam(w(8, 4), [-.08, .55, .1], 22, 24, 3.4, { m: .8 });
    kam(t0(9), [.16, .6, .05], 0, 11, 3.6, { m: 1.0 });
    kam(t0(10), [.1, .58, 0], 14, 10, 3.5, { m: .8 });
    kam(t0(11), [.05, .82, .15], -28, 13, 3.4, { m: 1.0 });
    kam(w(11, 9) - .5, [.12, .9, .28], -34, 16, 2.4, { m: .8 });
    kam(t0(12), [0, .96, .3], 14, 22, 2.1, { m: 1.1 });
    kam(t0(13), [-.2, 1.02, .2], -18, 15, 3.2, { m: .9 });
    kam(t0(14), [0, .72, 0], 6, 17, 2.5, { m: 1.1, dorong: .02 });
    kam(t0(15), [0, .72, 0], -12, 25, 3.0, { m: 1.0 });
    kam(w(15, 9) - .3, [0, .55, 0], -18, 6, 2.6, { m: .8 });
    kam(t0(16), [0, .48, 0], -4, 9, 1.75, { m: .8 });
    kam(t0(17), [0, .76, 0], 14, 17, 2.8, { m: 1.0 });
    kam(t0(18), [-.3, .72, 0], -58, 14, 2.7, { m: 1.1 });
    kam(w(18, 6) - .3, [-.3, .95, -.05], -46, 25, 2.5, { m: .9 });
    kam(t0(19), [-.2, .98, 0], -30, 12, 3.3, { m: .9 });
    kam(t0(20), [0, .76, .02], 8, 46, 2.1, { m: 1.2 });
    kam(t0(21), [0, .77, -.04], 24, 44, 2.4, { m: .9, daz: -2 });
    kam(t0(22), [0, .79, .02], 8, 36, 2.2, { m: .9 });
    kam(t0(23), [-.15, .75, -.1], -20, 17, 4.5, { m: 1.2 });
    kam(tGeser0 - .2, ikutDrum(-.1, .75, -.1), -10, 16, 4.6, { m: .6 });
    kam(t0(24), ikutDrum(.3, .25), 52, 12, 2.3, { m: 1.3 });
    kam(w(24, 8) - .5, ikutDrum(.3, .24), 62, 12, 2.4, { m: .8 });
    kam(t0(25), ikutDrum(-.1, .6), 24, 11, 3.4, { m: .8 });
    kam(t0(26), [X3 - .42, .9, .4], 2, 15, 3.4, { m: 1.0 });
    kam(t0(27), [X3 - .05, .68, .4], 28, 20, 2.8, { m: 1.0 });
    kam(t0(28), [X3 - .3, .86, .42], -4, 22, 3.1, { m: .9 });
    kam(t0(29), [X3 - .05, .98, 0], 18, 17, 3.3, { cut: true });
    kam(t0(30), [X3, .84, 1.72], 2, 32, 2.5, { m: 1.1, daz: 1 });
    kam(t0(31), [X3 + .2, 1.08, .2], 32, 24, 2.7, { m: 1.1 });
    kam(w(31, 6) - .2, [X3 + .12, 1.06, .16], 16, 30, 1.7, { m: .9 });
    kam(t0(32), [L0.x, .98, 0], -10, 5, 3.0, { buram: 0, cut: true, daz: 5, dorong: .02, fov: 40 });
    kam(t0(33), [X3 - .48, .72, .02], -64, 12, 2.3, { cut: true });
    kam(t0(34), [X3 - .48, .72, .02], -56, 15, 2.1, { m: .6 });
    kam(t0(35), [X3 + .12, 1.06, .14], 18, 32, 1.35, { m: 1.0 });
    kam(t0(36), [DX, .66, -.1], 6, 13, 4.1, { cut: true, dorong: .02 });
  },
};
