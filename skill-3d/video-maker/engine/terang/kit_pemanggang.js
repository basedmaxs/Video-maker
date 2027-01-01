// Kit benda: pemanggang dari drum baja, alat kerja, makanan, dan drum berbahaya. Tiap bagian grup sendiri
// supaya bisa dirakit satu per satu. Koordinat bagian relatif terhadap SUMBU drum (drum mendatar sepanjang X).
import { THREE, V, S, mesh, kotak, silinder, bola, batang, grup, kanvas, teksturCat, teksturKayu, teksturBulat, clamp } from './bahan.js';
import { rng } from '../util.js';

export const R = .31, PJ = .98;
const PI = Math.PI;

export function buatPemanggang(scene) {
  const P = grup(scene); P.name = 'pemanggang';
  const hitam = teksturCat('#2b2f36', { seed: 5 }), karat = teksturCat('#9a5a34', { karat: 1, seed: 8 }), dalam = teksturCat('#3a3531', { karat: .5, seed: 13 });
  const u = { catY: { value: 99 }, karatMap: { value: karat } };
  const catMat = () => {
    const m = new THREE.MeshStandardMaterial({ map: hitam, roughness: .42, metalness: .35, emissive: new THREE.Color('#ff3b0a'), emissiveIntensity: 0, side: THREE.FrontSide, transparent: false });
    m.onBeforeCompile = (sh) => { sh.uniforms.catY = u.catY; sh.uniforms.karatMap = u.karatMap;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vYDunia;').replace('#include <project_vertex>', '#include <project_vertex>\nvYDunia = (modelMatrix * vec4(transformed, 1.)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vYDunia; uniform float catY; uniform sampler2D karatMap;').replace('#include <map_fragment>', `#include <map_fragment>
        if (vYDunia > catY) diffuseColor.rgb = texture2D(karatMap, vMapUv).rgb;
        else if (vYDunia > catY - .025) diffuseColor.rgb = vec3(.012);`); };
    return m;
  };
  const luar = catMat(), luarDepan = catMat(), luarTutup = catMat();
  const isiMat = () => new THREE.MeshStandardMaterial({ map: dalam, roughness: .85, metalness: .2, side: THREE.BackSide });
  const isi = isiMat(), isiDepan = isiMat(), isiTutup = isiMat();
  const tepi = S('#c9ced6', { rough: .35, metal: .75 });

  // cangkang: theta -> y = r sin, z = r cos
  const cangkang = (g, t0, tl, matL, matD) => {
    for (const [r, m] of [[R, matL], [R - .006, matD]]) { const c = mesh(new THREE.CylinderGeometry(r, r, PJ, 48, 1, true, t0, tl), m, 0, 0, 0, g); c.rotation.z = PI / 2; }
  };
  const ujung = (g, t0, tl, matL, matD) => { for (const x of [-PJ / 2, PJ / 2]) { const a = mesh(new THREE.CircleGeometry(R, 40, t0, tl), matL, x, 0, 0, g); a.rotation.y = x > 0 ? PI / 2 : PI / 2; a.material.side = THREE.DoubleSide; } };
  const gelang = (g, a0, arc, mat) => { for (const x of [-PJ / 2 + .012, -PJ / 6, PJ / 6, PJ / 2 - .012]) { const geo = new THREE.TorusGeometry(R + .004, .014, 10, 36, arc); geo.rotateZ(a0); const t = mesh(geo, mat, x, 0, 0, g); t.rotation.y = PI / 2; } };

  // ---- badan (belahan bawah), dibagi depan/belakang agar bisa ditembus pandang
  const badan = grup(P), badanBlk = grup(badan), badanDpn = grup(badan);
  cangkang(badanBlk, PI, PI / 2, luar, isi); cangkang(badanDpn, PI * 1.5, PI / 2, luarDepan, isiDepan);
  ujung(badanBlk, PI * 1.5, PI / 2, luar, isi); ujung(badanDpn, PI, PI / 2, luarDepan, isiDepan);
  gelang(badanBlk, PI * 1.5, PI / 2, luar); gelang(badanDpn, PI, PI / 2, luarDepan);
  for (const z of [-R + .004, R - .004]) kotak(PJ, .012, .016, tepi, 0, -.004, z, z > 0 ? badanDpn : badanBlk);
  const xray = (k) => { for (const m of [luarDepan, isiDepan]) { const t = k > .001; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = 1 - .84 * k; m.depthWrite = k < .5; } };

  // ---- tutup (belahan atas), berengsel di belakang
  const poros = grup(P, 0, 0, -R), tutup = grup(poros, 0, 0, R);
  cangkang(tutup, 0, PI, luarTutup, isiTutup); ujung(tutup, 0, PI, luarTutup, isiTutup); gelang(tutup, 0, PI, luarTutup);
  for (const z of [-R + .004, R - .004]) kotak(PJ, .012, .016, tepi, 0, .004, z, tutup);

  // ---- engsel
  const baja = S('#b9c0c9', { rough: .3, metal: .8 }), sekrup = S('#53585f', { rough: .4, metal: .7 });
  const engsel = [-.27, .27].map((x) => {
    const g = grup(P, x, 0, -R - .012), atas = grup(tutup, x, 0, -R - .012);
    silinder(.017, .13, sekrup, 0, 0, 0, g, 12).rotation.z = PI / 2;
    kotak(.11, .075, .008, baja, 0, -.042, .002, g); kotak(.11, .075, .008, baja, 0, .042, .002, atas);
    for (const dx of [-.032, .032]) { bola(.011, sekrup, dx, -.055, -.006, g, 8); bola(.011, sekrup, dx, .055, -.006, atas, 8); }
    return { bawah: g, atas };
  });

  // ---- pegangan kayu di depan tutup
  const pegangan = grup(tutup, 0, .135, R * .9);
  const kayuPg = new THREE.MeshStandardMaterial({ map: teksturKayu('#d9964e', '#8a521f', 2), roughness: .6 });
  const gagang = silinder(.027, .42, kayuPg, 0, .012, .085, pegangan, 14); gagang.rotation.z = PI / 2;
  const braket = [-.16, .16].map((x) => { const g = grup(pegangan); batang(V(x, -.005, .005), V(x, .012, .085), .012, sekrup, g); bola(.017, sekrup, x, -.005, .005, g, 8); return g; });

  // ---- kaki pipa baja, lasnya
  const tinggiSumbu = .80, pipaMat = S('#8e959f', { rough: .35, metal: .75 });
  const kaki = [[-.36, .17], [.36, .17], [-.36, -.17], [.36, -.17]].map(([x, z]) => {
    const g = grup(P), atas = V(x, -Math.sqrt(R * R - z * z) + .005, z), bawah = V(x * 1.09, -tinggiSumbu + (x > 0 ? .12 : .012), z * 1.35);
    batang(atas, bawah, .024, pipaMat, g, 10); if (x < 0) silinder(.04, .022, sekrup, bawah.x, bawah.y, bawah.z, g, 14);
    const las = mesh(new THREE.TorusGeometry(.027, .011, 8, 16), new THREE.MeshStandardMaterial({ color: '#a7a29a', roughness: .5, metalness: .6, emissive: '#ff7a1a', emissiveIntensity: 0 }), atas.x, atas.y - .006, atas.z, g); las.rotation.x = PI / 2;
    // sambungan sementara: kaki kanan lebih pendek (untuk roda); sebelum roda dipasang diberi sepatu penyangga
    let sepatu = null; if (x > 0) { sepatu = grup(g); batang(bawah, V(bawah.x + .006, -tinggiSumbu + .014, bawah.z * 1.02), .024, pipaMat, sepatu, 10); silinder(.04, .022, sekrup, bawah.x + .006, -tinggiSumbu + .012, bawah.z * 1.02, sepatu, 14); }
    return { g, atas, bawah, las, sepatu };
  });
  // palang antar kaki
  const palang = grup(P); for (const x of [-.385, .385]) batang(V(x, -.58, .215), V(x, -.58, -.215), .015, pipaMat, palang);
  batang(V(-.385, -.58, 0), V(.385, -.58, 0), .015, pipaMat, palang);

  // ---- roda + poros (di ujung kanan)
  const as = grup(P); batang(V(.394, -tinggiSumbu + .11, .27), V(.394, -tinggiSumbu + .11, -.27), .016, sekrup, as);
  const karet = S('#1d1f23', { rough: .9 }), pelek = S('#e2463b', { rough: .45, metal: .3 });
  const roda = [.285, -.285].map((z) => { const g = grup(P, .394, -tinggiSumbu + .11, z), putar = grup(g);
    mesh(new THREE.TorusGeometry(.085, .027, 12, 30), karet, 0, 0, 0, putar); silinder(.062, .026, pelek, 0, 0, 0, putar, 24).rotation.x = PI / 2;
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; bola(.011, baja, Math.cos(a) * .036, Math.sin(a) * .036, z > 0 ? .016 : -.016, putar, 8); }
    silinder(.018, .05, baja, 0, 0, 0, putar, 12).rotation.x = PI / 2; return { g, putar }; });

  // ---- kaleng penampung abu
  const kaleng = grup(P, 0, -R - .1, 0);
  const timah = S('#b7bcc2', { rough: .3, metal: .7 });
  mesh(new THREE.CylinderGeometry(.085, .08, .12, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#c8ccd2', roughness: .3, metalness: .7, side: THREE.DoubleSide }), 0, -.01, 0, kaleng);
  silinder(.08, .006, timah, 0, -.07, 0, kaleng, 28); for (const y of [-.05, -.02, .045]) mesh(new THREE.TorusGeometry(.085, .004, 6, 32), timah, 0, y, 0, kaleng).rotation.x = PI / 2;
  mesh(new THREE.CylinderGeometry(.0865, .0855, .055, 28, 1, true), S('#d8473d', { rough: .5 }), 0, -.02, 0, kaleng);
  for (const x of [-.075, .075]) batang(V(x, .045, 0), V(x * .5, .11, 0), .005, sekrup, kaleng, 6);
  const isiKaleng = silinder(.074, .01, S('#9d9a94', { rough: 1, flat: true }), 0, -.062, 0, kaleng, 20);

  // ---- lubang bor di dasar (untuk abu jatuh)
  const lubang = []; for (let i = 0; i < 10; i++) { const x = ((i % 5) - 2) * .035, z = (i < 5 ? -.022 : .022); const m = mesh(new THREE.CircleGeometry(.012, 14), new THREE.MeshBasicMaterial({ color: '#050505' }), x, -Math.sqrt(R * R - z * z) + .0075, z, P); m.rotation.x = -PI / 2 - Math.asin(z / R) * .9; m.castShadow = false; lubang.push(m); }

  // ---- arang (butir tak beraturan) + abu
  const butir = new THREE.DodecahedronGeometry(.037, 0), ra = rng(21);
  const bara = new THREE.MeshStandardMaterial({ color: '#2a2422', roughness: .95, flatShading: true, emissive: '#ff5212', emissiveIntensity: 0 });
  const baraPanas = new THREE.MeshStandardMaterial({ color: '#2a120a', roughness: .9, flatShading: true, emissive: '#ff5208', emissiveIntensity: 0 });
  bara.userData.tetap = baraPanas.userData.tetap = true; // cahayanya dianimasikan
  const arang = grup(P), butirArang = [];
  for (let i = 0; i < 96; i++) { const x = ra.range(-.4, .4), z = ra.range(-.17, .17), lapis = i < 60 ? 0 : 1; const y = -R + .05 + z * z * 1.6 + lapis * .042 + ra.range(-.008, .012);
    const m = mesh(butir, i % 7 === 0 || i % 4 === 1 ? baraPanas : bara, x, y, z, arang); m.rotation.set(ra() * 6, ra() * 6, ra() * 6); m.scale.set(ra.range(.8, 1.25), ra.range(.6, 1), ra.range(.8, 1.2)); butirArang.push(m); }
  const nyala = (k, denyut = 0) => { baraPanas.emissiveIntensity = 1.05 * k * (1 + .18 * denyut); bara.emissiveIntensity = .28 * k * (1 - .12 * denyut); };
  const geoAbu = new THREE.PlaneGeometry(.86, .4, 40, 20); geoAbu.rotateX(-PI / 2); const pa = geoAbu.attributes.position, rb = rng(33);
  for (let i = 0; i < pa.count; i++) pa.setY(i, rb.range(-.012, .014) - (pa.getZ(i) / .2) ** 2 * .04); geoAbu.computeVertexNormals();
  const abu = mesh(geoAbu, new THREE.MeshStandardMaterial({ color: '#8d8881', roughness: 1, flatShading: true }), 0, -R + .1, 0, P);

  // ---- jeruji arang (dasar) dan jeruji masak
  const jarArang = grup(P, 0, -R + .045, 0); for (let i = 0; i <= 12; i++) batang(V(-.43 + i * .0717, 0, -.165), V(-.43 + i * .0717, 0, .165), .007, sekrup, jarArang, 6); for (const z of [-.165, .165]) batang(V(-.44, 0, z), V(.44, 0, z), .008, sekrup, jarArang, 6);
  const penyangga = [-1, 1].map((s) => { const g = grup(P); batang(V(-.46, -.045, s * (R - .022)), V(.46, -.045, s * (R - .022)), .012, pipaMat, g); return g; });
  const krom = S('#dfe3e8', { rough: .25, metal: .85 });
  const jeruji = []; for (let i = 0; i < 15; i++) { const g = grup(P, -.44 + i * .0629, -.028, 0); batang(V(0, 0, -(R - .02)), V(0, 0, R - .02), .0085, krom, g, 8); jeruji.push(g); }

  // ---- rak papan di depan
  const kayuRak = new THREE.MeshStandardMaterial({ map: teksturKayu('#d9964e', '#8a521f', 2), roughness: .7 });
  const rak = [0, 1, 2].map((i) => { const g = grup(P, 0, -.05, R + .055 + i * .083); kotak(1.0, .028, .074, kayuRak, 0, 0, 0, g); return g; });
  const rakBraket = grup(P); for (const x of [-.42, .42]) { batang(V(x, -.07, R * .96), V(x, -.07, R + .25), .012, sekrup, rakBraket); batang(V(x, -.21, R * .73), V(x, -.075, R + .2), .01, sekrup, rakBraket); }

  // ---- pengukur suhu di tutup
  const termo = grup(tutup, .12, R * .86, R * .52); termo.rotation.x = -Math.atan2(R * .86, R * .52); // muka menghadap keluar (radial), tidak tenggelam ke drum
  const putaran = grup(termo); putaran.rotation.x = -.05;
  const muka = kanvas(256, 256, (g) => { g.fillStyle = '#f7f4ec'; g.beginPath(); g.arc(128, 128, 126, 0, 6.3); g.fill();
    for (let i = 0; i <= 20; i++) { const a = PI * .75 + i / 20 * PI * 1.5; g.strokeStyle = i > 14 ? '#e2352b' : i > 6 ? '#2e9e45' : '#2f6fd6'; g.lineWidth = i % 5 ? 6 : 10; g.beginPath(); g.moveTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88); g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); g.stroke(); }
    g.fillStyle = '#222'; g.font = '700 40px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('°C', 128, 190); });
  silinder(.066, .03, krom, 0, 0, .012, putaran, 32).rotation.x = PI / 2;
  mesh(new THREE.CircleGeometry(.058, 40), new THREE.MeshStandardMaterial({ map: muka, roughness: .5 }), 0, 0, .0285, putaran);
  const jarum = grup(putaran, 0, 0, .033); kotak(.052, .008, .004, S('#d42a20', { rough: .4 }), .022, 0, 0, jarum); bola(.009, sekrup, 0, 0, 0, jarum, 8);
  const suhu = (v) => { jarum.rotation.z = -(PI * .75 + clamp(v) * PI * 1.5); };

  // ---- ventilasi: cakram berlubang yang bisa diputar
  const cakram = (induk) => { const dasar = grup(induk), putar = grup(dasar);
    silinder(.082, .012, S('#c9ced6', { rough: .3, metal: .8 }), 0, 0, 0, putar, 32);
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; silinder(.021, .003, new THREE.MeshBasicMaterial({ color: '#08090b' }), Math.cos(a) * .047, .0075, Math.sin(a) * .047, putar, 16); }
    silinder(.011, .02, pelek, 0, .012, 0, putar, 10); kotak(.02, .014, .05, pelek, 0, .012, .09, putar); return { dasar, putar }; };
  const ventBawah = cakram(P); ventBawah.dasar.position.set(-PJ / 2 - .012, -R * .48, 0); ventBawah.dasar.rotation.z = PI / 2;
  const ventAtas = cakram(tutup); ventAtas.dasar.position.set(-.27, R + .012, 0);

  // ---- percikan las pada kaki dipakai cerita
  return { P, tinggiSumbu, u, badan, badanDpn, badanBlk, tutup, poros, xray, engsel, pegangan, gagang, braket, kaki, palang, as, roda, kaleng, isiKaleng, lubang, arang, butirArang, bara, baraPanas, nyala, abu, jarArang, penyangga, jeruji, rak, rakBraket, termo, putaran, suhu, ventBawah, ventAtas, matLuar: [luar, luarDepan, luarTutup], hitam, karat };
}

// ---------------------------------------------------------------- alat (titik pegang dalam koordinat alat)
export function alat(scene) {
  const gelap = S('#2a2d33', { rough: .5, metal: .5 }), baja = S('#c3c9d1', { rough: .28, metal: .85 }), kayu = new THREE.MeshStandardMaterial({ map: teksturKayu('#d9964e', '#8a521f', 2), roughness: .6 });
  const hijau = S('#1f8a5b', { rough: .45 }), biru = S('#2463c9', { rough: .4 }), kuning = S('#f0b31c', { rough: .45 });
  const buat = (nama, isi) => { const g = grup(scene); g.name = 'alat_' + nama; const pegang = isi(g); g.userData.pegang = pegang; g.visible = false; return g; };
  return {
    // kuas: ujung bulu di titik asal, gagang ke +z
    kuas: buat('kuas', (g) => { kotak(.15, .022, .028, S('#141519', { rough: .5 }), 0, 0, .014, g); kotak(.145, .02, .055, S('#e8c67a', { rough: .85 }), 0, 0, .055, g); for (let i = -6; i <= 6; i++) kotak(.003, .023, .05, S('#b08c48', { rough: .9 }), i * .011, 0, .057, g); kotak(.155, .032, .035, baja, 0, 0, .1, g); kotak(.045, .024, .08, kayu, 0, 0, .155, g); silinder(.015, .08, kayu, 0, 0, .23, g).rotation.x = PI / 2; return { R: V(0, 0, .22) }; }),
    // gerinda: tepi cakram di titik asal, badan ke +z
    gerinda: buat('gerinda', (g) => { const c = grup(g, 0, .062, .0); c.name = 'putar'; silinder(.062, .008, gelap, 0, 0, 0, c, 30).rotation.z = PI / 2; silinder(.012, .014, baja, 0, 0, 0, c, 10).rotation.z = PI / 2; kotak(.005, .1, .012, baja, .006, 0, 0, c);
      mesh(new THREE.CylinderGeometry(.075, .075, .04, 24, 1, false, PI * .5, PI), hijau, 0, .062, 0, g).rotation.z = PI / 2;
      silinder(.04, .24, hijau, .045, .075, .12, g, 20).rotation.x = PI / 2; silinder(.042, .07, gelap, .045, .075, .275, g, 20).rotation.x = PI / 2; silinder(.015, .1, gelap, .045, .15, .06, g, 10); return { R: V(.045, .075, .24), L: V(.045, .17, .06) }; }),
    // palu: muka palu di titik asal saat memukul ke -y, gagang ke +z
    palu: buat('palu', (g) => { silinder(.03, .1, baja, 0, .05, 0, g, 16); silinder(.033, .025, gelap, 0, .012, 0, g, 16); silinder(.016, .3, kayu, 0, .06, .16, g).rotation.x = PI / 2; silinder(.02, .09, gelap, 0, .06, .28, g).rotation.x = PI / 2; return { R: V(0, .06, .27) }; }),
    // bor: ujung mata di titik asal, mengarah ke -z
    bor: buat('bor', (g) => { const m = grup(g, 0, 0, .05); m.name = 'putar'; silinder(.007, .1, baja, 0, 0, 0, m, 8).rotation.x = PI / 2; kotak(.016, .003, .08, gelap, 0, 0, 0, m); silinder(.022, .045, gelap, 0, 0, .12, g, 14).rotation.x = PI / 2; silinder(.042, .15, biru, 0, 0, .215, g, 20).rotation.x = PI / 2; kotak(.04, .13, .055, biru, 0, -.075, .23, g); kotak(.06, .045, .085, gelap, 0, -.15, .235, g); return { R: V(0, -.08, .235), L: V(0, -.03, .17) }; }),
    // obor las: ujung kawat di titik asal, gagang ke +z
    las: buat('las', (g) => { silinder(.004, .08, baja, 0, 0, .04, g, 6).rotation.x = PI / 2; silinder(.02, .07, S('#c9743a', { rough: .3, metal: .8 }), 0, 0, .11, g, 14).rotation.x = PI / 2; silinder(.026, .14, gelap, 0, 0, .21, g, 14).rotation.x = PI / 2; kotak(.03, .09, .04, gelap, 0, -.055, .24, g); return { R: V(0, -.04, .24) }; }),
    // ember arang: asal di pusat ember
    ember: buat('ember', (g) => { mesh(new THREE.CylinderGeometry(.14, .11, .22, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#7d848d', roughness: .4, metalness: .6, side: THREE.DoubleSide }), 0, 0, 0, g); silinder(.11, .008, gelap, 0, -.11, 0, g, 24); mesh(new THREE.TorusGeometry(.14, .008, 6, 32), baja, 0, .11, 0, g).rotation.x = PI / 2;
      const bara = new THREE.MeshStandardMaterial({ color: '#3a2015', emissive: '#ff6a18', emissiveIntensity: 1.6, flatShading: true }), r = rng(61); const isi = grup(g); isi.name = 'isi'; for (let i = 0; i < 22; i++) mesh(new THREE.DodecahedronGeometry(.038, 0), bara, r.range(-.08, .08), .07 + r.range(-.02, .03), r.range(-.08, .08), isi);
      return { R: V(.15, .02, 0), L: V(-.15, .02, 0) }; }),
    // nampan berisi piring daging
    nampan: buat('nampan', (g) => { kotak(.48, .02, .3, kayu, 0, 0, 0, g); silinder(.13, .014, S('#f3f0e9', { rough: .35 }), 0, .018, 0, g, 30); return { R: V(-.23, 0, 0), L: V(.23, 0, 0) }; }),
    // piring lepas
    piring: buat('piring', (g) => { silinder(.15, .014, S('#f3f0e9', { rough: .35 }), 0, 0, 0, g, 30); return { R: V(0, 0, 0) }; }),
    kuning,
  };
}

// ---------------------------------------------------------------- makanan
const teksturDaging = (dasar, bakar, garis, seed) => { const r = rng(seed); return kanvas(256, 256, (g) => { g.fillStyle = dasar; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(255,225,210,${r.range(.05, bakar ? .06 : .4)})`; g.lineWidth = r.range(1, 5); const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r.range(-30, 30), y + r.range(-30, 30), x + r.range(-50, 50), y + r.range(-50, 50)); g.stroke(); }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${r.range(.05, bakar ? .5 : .15)})`; g.beginPath(); g.arc(r() * 256, r() * 256, r.range(2, 9), 0, 6.3); g.fill(); }
  if (garis) { g.strokeStyle = 'rgba(30,12,4,.75)'; g.lineWidth = 13; for (let x = -200; x < 300; x += 58) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 150, 256); g.stroke(); } } }); };
export const DAGING = {};
export function matDaging(jenis) {
  const def = { mentah: ['#c9535a', false, false, .35], matang: ['#8a4220', false, true, .45], gosong: ['#231a16', true, false, .9], kering: ['#4a2614', true, true, .95] }[jenis];
  return (DAGING[jenis] ||= Object.assign(new THREE.MeshStandardMaterial({ map: teksturDaging(def[0], def[1], def[2], jenis.length * 7), roughness: def[3] }), { userData: { tetap: true } }));
}
export function steak(scene, jenis = 'mentah', s = 1) {
  const b = new THREE.Shape(); b.moveTo(-.09, -.02); b.bezierCurveTo(-.1, .06, -.02, .075, .04, .055); b.bezierCurveTo(.11, .05, .11, -.04, .05, -.06); b.bezierCurveTo(0, -.075, -.08, -.07, -.09, -.02);
  const geo = new THREE.ExtrudeGeometry(b, { depth: .026, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 3, curveSegments: 20 }); geo.rotateX(-PI / 2); geo.translate(0, -.013, 0);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4.6 + .5, uv.getY(i) * 4.6 + .5);
  const g = grup(scene); const m = mesh(geo, matDaging(jenis), 0, 0, 0, g); g.userData.daging = m; g.scale.setScalar(s); return g;
}
export function iga(scene, jenis = 'mentah', s = 1) {
  const g = grup(scene), tulang = S('#f1e6cf', { rough: .5 }), daging = [];
  const alas = mesh(new THREE.CapsuleGeometry(.045, .2, 4, 12), matDaging(jenis), 0, 0, 0, g); alas.rotation.z = PI / 2; alas.scale.set(.6, 1, 1.9); daging.push(alas);
  for (let i = 0; i < 5; i++) { const x = -.11 + i * .055; batang(V(x, 0, -.135), V(x, 0, .135), .011, tulang, g, 8); const d = mesh(new THREE.CapsuleGeometry(.022, .13, 3, 8), matDaging(jenis), x, .012, 0, g); d.rotation.x = PI / 2; daging.push(d); }
  g.userData.daging = daging; g.scale.setScalar(s); return g;
}
export const ubahDaging = (g, jenis) => { for (const m of [].concat(g.userData.daging)) m.material = matDaging(jenis); };

export function meja(scene, x, z) {
  const g = grup(scene, x, 0, z), kayu = new THREE.MeshStandardMaterial({ map: teksturKayu('#c4823f', '#7c4418', 5), roughness: .7 });
  kotak(1.05, .06, .62, kayu, 0, .76, 0, g); for (const [a, b] of [[-.46, -.24], [.46, -.24], [-.46, .24], [.46, .24]]) kotak(.07, .73, .07, kayu, a, .365, b, g);
  return g;
}

// ---------------------------------------------------------------- drum berbahaya (peringatan)
export function drumBahaya(scene, jenis) {
  const g = grup(scene), r = rng(jenis === 'galvanis' ? 77 : 88);
  const t = jenis === 'galvanis' ? kanvas(1024, 512, (c, w, h) => { c.fillStyle = '#b9c2cc'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '110,125,140'},${r.range(.12, .45)})`; const x = r() * w, y = r() * h; c.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + r(), d = r.range(8, 34); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill(); } })
    : kanvas(1024, 512, (c, w, h) => { c.fillStyle = '#e6b81e'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(90,60,10,.3)'; for (let i = 0; i < 90; i++) c.fillRect(r() * w, r() * h, r.range(2, 8), r.range(20, 120));
      for (const x of [w * .25, w * .75]) { c.save(); c.translate(x, h / 2); c.rotate(PI / 4); c.fillStyle = '#fff'; c.fillRect(-92, -92, 184, 184); c.strokeStyle = '#111'; c.lineWidth = 14; c.strokeRect(-80, -80, 160, 160); c.restore();
        c.fillStyle = '#111'; c.beginPath(); c.arc(x, h / 2 - 16, 42, 0, 6.3); c.fill(); c.fillRect(x - 24, h / 2 + 8, 48, 36); c.fillStyle = '#fff'; for (const dx of [-17, 17]) { c.beginPath(); c.arc(x + dx, h / 2 - 16, 11, 0, 6.3); c.fill(); } for (const dx of [-12, 0, 12]) c.fillRect(x + dx - 2, h / 2 + 26, 4, 18); } });
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: jenis === 'galvanis' ? .3 : .55, metalness: jenis === 'galvanis' ? .7 : .2 });
  const tutup = S(jenis === 'galvanis' ? '#aab4bf' : '#caa016', { rough: .35, metal: .6 });
  silinder(.3, .88, mat, 0, .44, 0, g, 40); silinder(.29, .006, tutup, 0, .885, 0, g, 40); silinder(.04, .03, S('#555b63', { metal: .7, rough: .4 }), .14, .9, .05, g, 16);
  for (const y of [.02, .3, .58, .86]) mesh(new THREE.TorusGeometry(.302, .016, 10, 48), tutup, 0, y, 0, g).rotation.x = PI / 2;
  return g;
}
export function tandaSilang(scene, s = .5) {
  const g = grup(scene), m = new THREE.MeshBasicMaterial({ color: '#ff2d2d', toneMapped: false, depthTest: false }), tepi = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, depthTest: false });
  for (const a of [PI / 4, -PI / 4]) { const w = kotak(s * 1.06, s * .2, .02, tepi, 0, 0, 0, g); w.rotation.z = a; w.renderOrder = 10; const k = kotak(s, s * .14, .025, m, 0, 0, .01, g); k.rotation.z = a; k.renderOrder = 11; w.castShadow = k.castShadow = false; }
  return g;
}
