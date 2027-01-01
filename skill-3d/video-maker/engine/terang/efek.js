// Efek gaya 'terang': semuanya fungsi waktu murni (tanpa keadaan antar bingkai), aman untuk render per potongan.
import { THREE, V, S, mesh, teksturBulat, clamp, smooth, ramp } from './bahan.js';

const acak = (i, k = 0) => { const x = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), Y = V(0, 1, 0);
let tBulat = null; const bulat = () => (tBulat ||= teksturBulat());

// percikan balistik: sumber(tLahir) -> Vector3 (atau null bila alat tidak menyentuh)
export function percikan(scene, { sumber, arah = V(0, .4, 1), dari, sampai, laju = 90, cepat = 1.8, umur = .42, warna = '#ffd36a', lantai = 0 }) {
  const N = Math.ceil(laju * umur) + 2;
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.006, .045, .006), new THREE.MeshBasicMaterial({ color: new THREE.Color(warna).multiplyScalar(1.6), toneMapped: false }), N); im.frustumCulled = false; scene.add(im);
  const inti = new THREE.Sprite(new THREE.SpriteMaterial({ map: bulat(), color: '#fff2c4', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); scene.add(inti);
  return (t) => {
    let n = 0; const i1 = Math.floor((Math.min(t, sampai) - dari) * laju);
    for (let i = i1; i >= 0 && n < N; i--) {
      const tl = dari + i / laju, a = t - tl; if (a > umur) break; const o = sumber(tl); if (!o) continue;
      _v.copy(arah).normalize(); _v.x += (acak(i, 1) - .5) * 1.3; _v.y += (acak(i, 2) - .35) * 1.2; _v.z += (acak(i, 3) - .5) * 1.1; _v.multiplyScalar(cepat * (.5 + acak(i, 4)));
      _p.copy(o).addScaledVector(_v, a); _p.y -= 4.9 * a * a; if (_p.y < lantai) _p.y = lantai + (lantai - _p.y) * .25;
      _v.y -= 9.8 * a; _q.setFromUnitVectors(Y, _v.clone().normalize()); _s.set(1, 1 - a / umur * .7, 1); im.setMatrixAt(n++, _m.compose(_p, _q, _s));
    }
    im.count = n; im.instanceMatrix.needsUpdate = true;
    const o = t >= dari && t <= sampai ? sumber(t) : null; inti.visible = !!o; if (o) { inti.position.copy(o); inti.scale.setScalar(.12 + .06 * acak(Math.floor(t * 30))); }
  };
}
// asap / uap / debu: butir lembut naik, membesar, memudar. kuat(t) 0..1
export function asap(scene, { asal, kuat, n = 14, tinggi = 1.2, ukuran = .32, laju = .55, warna = '#e9e9ee', gelap = .7, angin = V(.25, 0, .05) }) {
  const list = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bulat(), color: warna, transparent: true, depthWrite: false })); scene.add(s); list.push(s); }
  return (t) => {
    const k = kuat(t); const o = k > 0.01 ? (typeof asal === 'function' ? asal(t) : asal) : null;
    list.forEach((s, i) => { s.visible = !!o; if (!o) return; const u = (t * laju + i / n + acak(i) * .05) % 1;
      s.position.set(o.x + (acak(i, 1) - .5) * .25 + angin.x * u * u + Math.sin(t * 1.7 + i) * .03, o.y + u * tinggi, o.z + (acak(i, 2) - .5) * .18 + angin.z * u);
      s.scale.setScalar(ukuran * (.35 + u * 1.1)); s.material.opacity = k * gelap * Math.sin(Math.PI * clamp(u * 1.05)) * (1 - u * .4); });
  };
}
// api: lidah api bertumpuk yang berkedip
export function api(scene, { asal, kuat, n = 16, lebar = .5, dalam = .18, tinggi = .26 }) {
  const geo = new THREE.ConeGeometry(.5, 1, 7, 3, true); geo.translate(0, .5, 0);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = y > .05 && y < .9 ? 1.25 : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  const warna = ['#ff5a14', '#ff8a1e', '#ffc93a'];
  const list = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: warna[i % 3], transparent: true, opacity: .85, depthWrite: false, toneMapped: false })); scene.add(m); list.push(m); }
  const cahaya = new THREE.PointLight('#ff8a2a', 0, 3.2, 1.6); scene.add(cahaya);
  return (t) => {
    const k = kuat(t); const o = k > .01 ? (typeof asal === 'function' ? asal(t) : asal) : null;
    cahaya.intensity = o ? 1.1 * k * (.85 + .15 * Math.sin(t * 23)) : 0; if (o) cahaya.position.set(o.x, o.y + .48, o.z + .1);
    list.forEach((m, i) => { m.visible = !!o; if (!o) return; const kecil = [1, .72, .45][i % 3];
      const f = .75 + .25 * Math.sin(t * (9 + acak(i, 5) * 8) + i * 2.1) + .12 * Math.sin(t * 27 + i);
      m.position.set(o.x + (acak(i, 1) - .5) * lebar, o.y, o.z + (acak(i, 2) - .5) * dalam);
      m.scale.set(.085 * kecil * (1.2 + acak(i, 3)) * k, tinggi * kecil * f * (.6 + acak(i, 4) * .8) * k, .085 * kecil * k);
      m.rotation.z = Math.sin(t * 6 + i) * .14; });
  };
}
// cincin debu singkat saat benda mendarat
export function debu(scene, { di, pada, n = 10, r = .42 }) {
  const list = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bulat(), color: '#e8dcc2', transparent: true, depthWrite: false })); scene.add(s); list.push(s); }
  return (t) => { const a = t - pada, o = a >= 0 && a < .6 ? (typeof di === 'function' ? di(pada) : di) : null;
    list.forEach((s, i) => { s.visible = !!o; if (!o) return; const sd = i / n * 6.283 + acak(i), k = 1 - (1 - a / .6) ** 3; s.position.set(o.x + Math.cos(sd) * r * k, o.y + .05 + k * .12, o.z + Math.sin(sd) * r * k * .7); s.scale.setScalar(.12 + k * .2); s.material.opacity = .65 * (1 - a / .6); }); };
}
// kilau pendek penanda bagian terpasang
export function kilau(scene, { di, pada, ukuran = .5 }) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bulat(), color: '#fff6cf', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); scene.add(s);
  return (t) => { const a = t - pada; const o = a >= 0 && a < .3 ? (typeof di === 'function' ? di(t) : di) : null; s.visible = !!o; if (!o) return; s.position.copy(o); s.scale.setScalar(ukuran * (.4 + a / .3)); s.material.opacity = .8 * (1 - a / .3); };
}
// panah 3D tebal (menunjuk atau menunjukkan aliran)
export function panah(warna = '#ffd81f', panjang = .34, tebal = .05) {
  const bentuk = new THREE.Shape(), L = panjang, w = tebal, kp = Math.min(L * .45, w * 2.6);
  bentuk.moveTo(-w / 2, 0); bentuk.lineTo(w / 2, 0); bentuk.lineTo(w / 2, L - kp); bentuk.lineTo(w * 1.5, L - kp); bentuk.lineTo(0, L); bentuk.lineTo(-w * 1.5, L - kp); bentuk.lineTo(-w / 2, L - kp); bentuk.closePath();
  const g = new THREE.ExtrudeGeometry(bentuk, { depth: w * .55, bevelEnabled: true, bevelSize: w * .12, bevelThickness: w * .12, bevelSegments: 1 }); g.translate(0, 0, -w * .27);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: warna, toneMapped: false })); return m;
}
// penanda sasaran: lingkaran putus-putus kuning yang berputar, dengan garis bidik. Selalu menghadap kamera.
export function sasaran(scene, camera, { di, dari, sampai, r = .11, warna = '#ffd81f' }) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gambar = () => { g.lineCap = 'round';
    for (const [w, col] of [[22, '#10151f'], [12, warna]]) { g.strokeStyle = col; g.lineWidth = w; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(128, 128, 104, i / 9 * 6.283, (i + .56) / 9 * 6.283); g.stroke(); }
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 30, 128 + Math.sin(a) * 30); g.lineTo(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66); g.stroke(); } } };
  gambar();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.renderOrder = 10; scene.add(s);
  return (t) => {
    const on = t >= dari && t < sampai; s.visible = on; if (!on) return;
    const o = typeof di === 'function' ? di(t) : di; s.position.copy(o);
    const masuk = smooth(ramp(t, dari, dari + .22)), keluar = 1 - ramp(t, sampai - .15, sampai);
    s.scale.setScalar(r * 2 * (1 + 1.2 * (1 - masuk)) * (1 + .05 * Math.sin(t * 9))); s.material.opacity = masuk * keluar; s.material.rotation = t * 1.4;
  };
}
