// Dunia halaman gaya 'terang': langit berawan + gunung, tanah berumput, pohon berdaun, semak, rumah kayu, pagar, batu, bunga.
import { THREE, V, S, mesh, kotak, silinder, bola, batang, grup, kanvas, teksturRumput, teksturKayu, teksturGenteng, teksturBatu, teksturDaun, clamp } from './bahan.js';
import { rng } from '../util.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
function sebar(geo, mat, daftar, induk, { bayang = true, terima = true } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, daftar.length);
  daftar.forEach((d, i) => { _e.set(d.rx || 0, d.ry || 0, d.rz || 0); _q.setFromEuler(_e); _m.compose(d.p, _q, V(d.sx ?? d.s ?? 1, d.sy ?? d.s ?? 1, d.sz ?? d.s ?? 1)); im.setMatrixAt(i, _m); if (d.c) im.setColorAt(i, _c.set(d.c)); });
  im.castShadow = bayang; im.receiveShadow = terima; im.frustumCulled = false; induk.add(im); return im;
}

// -------------------------------------------------- langit
export function langit(scene) {
  const awan = (() => { const r = rng(91); return kanvas(2048, 512, (g, w, h) => {
    for (let k = 0; k < 38; k++) { const x = r() * w, y = r.range(80, 330), s = r.range(36, 90);
      for (let i = 0; i < 16; i++) { const dx = r.range(-2.2, 2.2) * s, dy = r.range(-.35, .3) * s, rr = s * r.range(.35, .8);
        for (const off of [-w, 0, w]) { const gr = g.createRadialGradient(x + dx + off, y + dy, 0, x + dx + off, y + dy, rr); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(.7, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x + dx + off - rr, y + dy - rr, rr * 2, rr * 2); } } } }); })();
  awan.wrapS = THREE.RepeatWrapping;
  const u = { atas: { value: new THREE.Color('#2f86e8') }, bawah: { value: new THREE.Color('#cdeeff') }, awan: { value: awan }, warnaAwan: { value: new THREE.Color('#ffffff') }, geser: { value: 0 } };
  const kubah = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 atas, bawah, warnaAwan; uniform sampler2D awan; uniform float geser;
      void main(){ float y = max(p.y, 0.); vec3 c = mix(bawah, atas, pow(clamp(y * 1.7, 0., 1.), .8));
        vec2 uv = vec2(atan(p.x, p.z) / 6.2832 * 2. + geser, clamp(p.y * 2.1, 0., 1.));
        float a = texture2D(awan, uv).a * smoothstep(.02, .12, p.y) * (1. - smoothstep(.36, .5, p.y));
        gl_FragColor = vec4(mix(c, warnaAwan, a), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment> }` }));
  kubah.material.toneMapped = false; kubah.frustumCulled = false; scene.add(kubah);
  // dua lapis gunung berpuncak salju
  const r = rng(57);
  const lapis = (jari, t0, t1, warna, salju) => {
    const n = 180, pos = [], col = [], idx = [], c0 = new THREE.Color(warna), c1 = new THREE.Color('#f4f9ff');
    const tinggi = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; tinggi.push(t0 + (t1 - t0) * Math.abs(Math.sin(a * 7 + 1.3) * .55 + Math.sin(a * 17) * .3 + Math.sin(a * 41 + 2) * .15) + r() * 1.2); }
    tinggi[n] = tinggi[0];
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, x = Math.sin(a) * jari, z = Math.cos(a) * jari, H = tinggi[i];
      pos.push(x, -2, z, x, H * .68, z, x, H, z); col.push(c0.r, c0.g, c0.b, c0.r, c0.g, c0.b, ...(salju ? [c1.r, c1.g, c1.b] : [c0.r, c0.g, c0.b])); }
    for (let i = 0; i < n; i++) { const k = i * 3; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; scene.add(m); return m;
  };
  const g1 = lapis(120, 9, 27, '#86abd4', true), g2 = lapis(88, 4, 13, '#5f93a8', false);
  return { u, gunung: [g1, g2] };
}

// -------------------------------------------------- tanah, rumput, batu
export function tanah(scene, bebas) {
  const geo = new THREE.PlaneGeometry(150, 150, 60, 60); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = [], r = rng(5);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const k = .9 + .1 * Math.sin(x * .41 + Math.sin(z * .23) * 2) + .06 * Math.sin(z * .77 + x * .19) + (r() - .5) * .08; col.push(k, k, k * .95); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: teksturRumput(), roughness: .95, vertexColors: true })); m.receiveShadow = true; scene.add(m);
  // rumpun rumput 3D
  const bilah = [], nor = [], rb = rng(9);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + rb() * .5, x = Math.cos(a) * .035 * rb() * 2, z = Math.sin(a) * .035 * rb() * 2, h = rb.range(.06, .13), mx = Math.cos(a) * .045, mz = Math.sin(a) * .045, w = .012;
    bilah.push(x - w, 0, z, x + w, 0, z, x + mx, h, z + mz); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
  const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(bilah, 3)); gb.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const list = [], rr = rng(12), warna = ['#7fc548', '#98d655', '#68ae3c', '#86cc4a'];
  while (list.length < 3600) { const a = rr() * 6.283, d = Math.sqrt(rr()) * 11, x = Math.cos(a) * d, z = Math.sin(a) * d; if (bebas(x, z)) continue; list.push({ p: V(x, 0, z), ry: rr() * 6.283, s: rr.range(.7, 1.35), c: warna[Math.floor(rr() * 4)] }); }
  sebar(gb, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .9, side: THREE.DoubleSide }), list, scene, { bayang: false });
}
export function batuSebar(scene, titik, seed = 3) {
  const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position, r = rng(seed);
  const peta = new Map();
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!peta.has(k)) peta.set(k, r.range(.75, 1.2)); const s = peta.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); }
  geo.computeVertexNormals();
  sebar(geo, new THREE.MeshStandardMaterial({ map: teksturBatu(), roughness: .9, flatShading: true }), titik.map(([x, z, s]) => ({ p: V(x, s * .35, z), ry: r() * 6, s, sy: s * .65, c: ['#d8d2c4', '#bdb6a8', '#e6e0d2'][Math.floor(r() * 3)] })), scene);
}
export function bunga(scene, pusat, seed = 4) {
  const r = rng(seed), kepala = [], tangkai = [];
  for (const [cx, cz, rad, warna] of pusat) for (let i = 0; i < 34; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, h = r.range(.09, .2);
    kepala.push({ p: V(x, h, z), s: r.range(.022, .036), sy: .02, c: warna }); tangkai.push({ p: V(x, h / 2, z), sx: .004, sy: h, sz: .004 }); }
  sebar(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: .6 }), kepala, scene, { bayang: false });
  sebar(new THREE.BoxGeometry(1, 1, 1), S('#3f8f2c'), tangkai, scene, { bayang: false });
}

// -------------------------------------------------- tanaman
let matDaun = null;
function daunMat() {
  if (!matDaun) { const t = teksturDaun(); matDaun = new THREE.MeshStandardMaterial({ map: t, alphaTest: .42, side: THREE.DoubleSide, roughness: .85, emissive: new THREE.Color('#2c5a18'), emissiveMap: t, emissiveIntensity: .55 }); }
  return matDaun;
}
function gumpalan(induk, pusat, jari, n, ukuran, r, tint) {
  const geo = new THREE.PlaneGeometry(1, 1), nor = geo.attributes.normal; for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, .75, .66);
  const list = [];
  for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), d = .62 + r() * .42;
    const x = s * Math.cos(a) * d, y = u * d, z = s * Math.sin(a) * d;
    _c.setHSL(tint[0] + r.range(-.02, .02), tint[1], tint[2] + y * .09 + r.range(-.04, .04));
    list.push({ p: V(pusat.x + x * jari.x, pusat.y + y * jari.y, pusat.z + z * jari.z), rx: r.range(-.5, .2), ry: a + r.range(-.6, .6), rz: r.range(-.6, .6), s: ukuran * r.range(.75, 1.25), c: '#' + _c.getHexString() }); }
  return sebar(geo, daunMat(), list, induk);
}
export function pohon(scene, x, z, { h = 2.6, r: jr = 1.25, seed = 1, n = 420 } = {}) {
  const g = grup(scene, x, 0, z), r = rng(seed), kulit = S('#7a4f2e', { rough: .95 });
  batang(V(0, 0, 0), V(.05, h * .72, 0), .13, kulit, g, 10); batang(V(.02, h * .45, 0), V(-jr * .45, h * .9, .1), .06, kulit, g); batang(V(.04, h * .55, 0), V(jr * .45, h * .98, -.12), .055, kulit, g);
  const tint = [.27, .55, .5];
  gumpalan(g, V(0, h + jr * .2, 0), V(jr, jr * .72, jr), n, jr * .36, r, tint);
  gumpalan(g, V(-jr * .62, h * .92, jr * .15), V(jr * .6, jr * .45, jr * .6), n * .35 | 0, jr * .32, r, tint);
  gumpalan(g, V(jr * .66, h * .98, -jr * .1), V(jr * .58, jr * .45, jr * .58), n * .35 | 0, jr * .32, r, tint);
  return g;
}
export function semak(scene, titik, seed = 8) {
  const r = rng(seed);
  for (const [x, z, s] of titik) gumpalan(scene, V(x, s * .55, z), V(s, s * .72, s), 70, s * .55, r, [.29, .55, .46]);
}
export function cemara(scene, seed = 6) {
  const r = rng(seed);
  const lapis = [[.95, 1.5, .55], [.72, 1.3, 1.45], [.48, 1.1, 2.3]];
  const tempat = []; for (let i = 0; i < 210; i++) { const a = r() * 6.283, d = r.range(15, 34); const x = Math.cos(a) * d, z = Math.sin(a) * d; tempat.push([x, z, r.range(.9, 1.9)]); }
  lapis.forEach(([jr, h, y], k) => sebar(new THREE.ConeGeometry(jr, h, 9), new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true }), tempat.map(([x, z, s]) => ({ p: V(x, y * s + h * s * .35, z), s, c: ['#2f7d4a', '#388a50', '#256e45'][(k + Math.round(s * 7)) % 3] })), scene, { bayang: false }));
  sebar(new THREE.CylinderGeometry(.12, .16, 1, 7), S('#6e4a2c'), tempat.map(([x, z, s]) => ({ p: V(x, .4 * s, z), s })), scene, { bayang: false });
}

// -------------------------------------------------- bangunan
export function pagar(scene, x0, z0, x1, z1, { tinggi = .85 } = {}) {
  const a = V(x0, 0, z0), b = V(x1, 0, z1), d = b.clone().sub(a), L = d.length(), dir = d.normalize(), ry = Math.atan2(-dir.z, dir.x), n = Math.floor(L / .19);
  const kayu = new THREE.MeshStandardMaterial({ map: teksturKayu('#c98a48', '#8a521f', 3), roughness: .85 }), r = rng(Math.round(L * 10) + 3);
  const list = []; for (let i = 0; i <= n; i++) { const p = a.clone().addScaledVector(dir, i * L / n); list.push({ p: V(p.x, tinggi / 2 + r.range(-.015, .015), p.z), ry, sx: .13, sy: tinggi, sz: .035 }); }
  sebar(new THREE.BoxGeometry(1, 1, 1), kayu, list, scene);
  for (const y of [tinggi * .25, tinggi * .72]) batang(V(x0, y, z0), V(x1, y, z1), .028, kayu, scene, 6);
}
export function rumah(scene, x, z, { rot = 0, w = 6, d = 3.6, h = 2.5, atap = '#3f5d7a' } = {}) {
  const g = grup(scene, x, 0, z); g.rotation.y = rot;
  const dinding = new THREE.MeshStandardMaterial({ map: teksturKayu('#c47c37', '#8a4a18', 9, [2, 1]), roughness: .85 });
  const balok = S('#5d3414', { rough: .8 }), genteng = new THREE.MeshStandardMaterial({ map: teksturGenteng(atap, [3, 2]), roughness: .75 });
  kotak(w, h, d, dinding, 0, h / 2 + .25, 0, g); kotak(w + .2, .25, d + .2, S('#a9a294'), 0, .125, 0, g);
  // segitiga atap depan/belakang
  const th = 1.3, bentuk = new THREE.Shape(); bentuk.moveTo(-w / 2, 0); bentuk.lineTo(w / 2, 0); bentuk.lineTo(0, th); bentuk.closePath();
  mesh(new THREE.ExtrudeGeometry(bentuk, { depth: d, bevelEnabled: false }), S('#e2c79b', { rough: .9 }), 0, h + .25, -d / 2, g);
  const L = Math.hypot(w / 2 + .35, th + .1), a = Math.atan2(th + .1, w / 2 + .35);
  for (const s of [-1, 1]) { const k = kotak(L, .12, d + .7, genteng, s * (w / 4 + .14), h + .25 + th / 2 + .08, 0, g); k.rotation.z = -s * a; const t = kotak(L, .09, .09, balok, s * (w / 4 + .14), h + .25 + th / 2 - .01, d / 2 + .36, g); t.rotation.z = -s * a; }
  for (const px of [-w / 2, 0, w / 2]) kotak(.14, h, .12, balok, px, h / 2 + .25, d / 2 + .02, g);
  kotak(w, .12, .12, balok, 0, h + .2, d / 2 + .02, g);
  const jendela = [];
  for (const px of [-w * .3, w * .3]) { const k = kotak(w * .22, 1.05, .08, S('#ffd879', { emissive: '#ffb23c', ei: .55, rough: .3 }), px, 1.55, d / 2 + .03, g); jendela.push(k);
    for (const dx of [-w * .11, 0, w * .11]) kotak(.06, 1.12, .12, balok, px + dx, 1.55, d / 2 + .05, g);
    for (const dy of [-.54, 0, .54]) kotak(w * .24, .06, .12, balok, px, 1.55 + dy, d / 2 + .05, g);
    kotak(w * .26, .1, .2, balok, px, .95, d / 2 + .1, g); }
  const tri = new THREE.Shape(); tri.moveTo(-.75, 0); tri.lineTo(.75, 0); tri.lineTo(0, .62); tri.closePath();
  mesh(new THREE.ShapeGeometry(tri), S('#ffd879', { emissive: '#ffb23c', ei: .55 }), 0, h + .5, d / 2 + .02, g);
  kotak(1.0, 1.75, .08, S('#2f5f74', { rough: .5 }), 0, 1.12, d / 2 + .04, g); bola(.04, S('#e9c04a', { metal: .8, rough: .3 }), .32, 1.1, d / 2 + .11, g);
  // beranda dan lampu gantung
  kotak(w, .18, 1.0, new THREE.MeshStandardMaterial({ map: teksturKayu('#a8642c', '#6d3a12', 6, [3, 1]), roughness: .85 }), 0, .2, d / 2 + .55, g);
  const lampu = [];
  for (let i = 0; i <= 14; i++) { const u = i / 14, px = -w / 2 + u * w, py = h + .08 - Math.sin((u * 2 % 1) * Math.PI) * .22; lampu.push(bola(.04, S('#fff1b8', { emissive: '#ffcf55', ei: 1.6 }), px, py, d / 2 + .42, g, 8)); if (i) batang(lampu[i - 1].position.clone(), V(px, py, d / 2 + .42), .006, S('#222222'), g, 4); }
  return g;
}
export function jalanBatu(scene, titik) {
  const mat = new THREE.MeshStandardMaterial({ map: teksturBatu(), roughness: .9 }), r = rng(66);
  for (const [x, z] of titik) { const m = mesh(new THREE.CylinderGeometry(.34, .36, .05, 9), mat, x + r.range(-.05, .05), .012, z + r.range(-.05, .05), scene); m.scale.set(1.15, 1, .85); m.rotation.y = r() * 3; m.castShadow = false; }
}
export function lantaiBatu(scene, cx, cz, nx, nz, s = .46) {
  const mat = new THREE.MeshStandardMaterial({ map: teksturBatu(), roughness: .9 }), r = rng(71), geo = new THREE.BoxGeometry(s - .03, .04, s - .03);
  const list = []; for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) list.push({ p: V(cx + (i - (nx - 1) / 2) * s, .008 + r() * .006, cz + (k - (nz - 1) / 2) * s), ry: r.range(-.02, .02), c: ['#e4ded0', '#cfc8ba', '#d9d2c3', '#c4bdb0'][Math.floor(r() * 4)] });
  sebar(geo, mat, list, scene, { bayang: false });
}

// -------------------------------------------------- gerak latar: tidak boleh ada bingkai yang benar-benar diam
// Semua fungsi waktu murni. Kembalikan fn(t) untuk S.anim.
export function kupu(scene, titik, seed = 12) {
  const r = rng(seed);
  // sayap bergambar (tepi gelap + bintik) dan badan, supaya terbaca sebagai kupu-kupu, bukan gumpalan warna
  const sayap = (warna) => kanvas(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    const bentuk = () => { g.beginPath(); g.moveTo(4, 62); g.bezierCurveTo(14, 2, 112, -6, 118, 40); g.bezierCurveTo(120, 60, 78, 66, 62, 68); g.bezierCurveTo(112, 76, 104, 126, 66, 122); g.bezierCurveTo(34, 118, 14, 90, 4, 68); g.closePath(); };
    bentuk(); g.fillStyle = warna; g.fill(); g.lineWidth = 11; g.strokeStyle = '#2a1c14'; g.stroke();
    g.lineWidth = 3; g.beginPath(); for (const [x, y] of [[96, 24], [104, 48], [86, 104], [60, 110]]) { g.moveTo(8, 65); g.lineTo(x, y); } g.stroke();
    g.fillStyle = '#fff'; for (const [x, y, rr] of [[98, 30, 7], [100, 50, 5], [76, 106, 6], [54, 108, 4]]) { g.beginPath(); g.arc(x, y, rr, 0, 6.3); g.fill(); }
  });
  const geo = new THREE.PlaneGeometry(.1, .1); geo.rotateX(-Math.PI / 2); geo.translate(.05, 0, 0);
  const badan = new THREE.CapsuleGeometry(.006, .052, 3, 8); badan.rotateX(Math.PI / 2);
  const mBadan = new THREE.MeshBasicMaterial({ color: '#2a1c14' });
  const daftar = titik.map(([x, y, z, warna]) => {
    const g = grup(scene, x, y, z), m = new THREE.MeshBasicMaterial({ map: sayap(warna), side: THREE.DoubleSide, alphaTest: .5 });
    const ka = new THREE.Mesh(geo, m), ki = new THREE.Mesh(geo, m); ki.scale.x = -1; g.add(ka, ki, new THREE.Mesh(badan, mBadan));
    return { g, ka, ki, x, y, z, f: r() * 6.28 };
  });
  const p = V();
  // dipanggil setelah kamera diposisikan: kupu-kupu yang dekat lensa mengecil lalu hilang (tidak pernah menutupi gambar)
  return (t, kamera) => daftar.forEach((k) => {
    const a = t * .55 + k.f, px = k.x + Math.sin(a) * .7 + Math.sin(a * 2.3) * .2, pz = k.z + Math.cos(a * .8) * .6;
    k.g.position.set(px, k.y + Math.sin(a * 3.1) * .14, pz); k.g.rotation.y = Math.atan2(Math.cos(a) * .7, -Math.sin(a * .8) * .48);
    const kepak = Math.sin(t * 17 + k.f) * 1.05; k.ka.rotation.z = kepak; k.ki.rotation.z = -kepak;
    const jauh = kamera ? clamp((p.copy(k.g.position).distanceTo(kamera.position) - 3.2) / 1.2, 0, 1) : 1;
    k.g.visible = jauh > .02; k.g.scale.setScalar(jauh);
  });
}
export function daunJatuh(scene, n = 16, seed = 14) {
  const r = rng(seed), geo = new THREE.CircleGeometry(.028, 5); geo.scale(1, .6, 1);
  const daftar = Array.from({ length: n }, (_, i) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: ['#8fd14f', '#e8c14a', '#6fbf4a'][i % 3], side: THREE.DoubleSide })); scene.add(m);
    return { m, x: r.range(-2.6, 3.6), z: r.range(-2.4, .4), f: r(), v: r.range(.07, .13) };
  });
  return (t, kamera) => daftar.forEach((d, i) => {
    const u = (d.f + t * d.v) % 1;
    d.m.position.set(d.x + Math.sin(t * 1.4 + i) * .16 + u * .5, 2.5 * (1 - u) + .03, d.z + Math.cos(t * 1.1 + i) * .1);
    d.m.rotation.set(t * 2.2 + i, t * 1.3, Math.sin(t * 3 + i));
    // daun di depan lensa disembunyikan
    const jauh = kamera ? clamp((d.m.position.distanceTo(kamera.position) - 2.2) / .8, 0, 1) : 1; d.m.visible = jauh > .02; d.m.scale.setScalar(jauh);
  });
}
