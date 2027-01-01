// Bahan dan tekstur gaya 'terang' (v32): permukaan bertekstur, warna cerah, semua dibuat dari kode dan deterministik.
import * as THREE from '../../lib/three.module.js';
import { rng } from '../util.js';
export { THREE };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const smoother = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const backOut = (x) => { x = clamp(x); const c = 1.6; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export const ramp = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function kanvas(w, h, gambar, { ulang, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); gambar(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (ulang) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ulang[0], ulang[1]); }
  return t;
}
// gambar berulang tanpa sambungan: bentuk di tepi digambar juga di sisi seberang
const bungkus = (g, w, h, x, y, gbr) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.save(); g.translate(x + dx, y + dy); gbr(); g.restore(); } };
const bercak = (g, w, h, r, n, warna, r0, r1, alfa) => { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = r.range(r0, r1), c = warna[Math.floor(r() * warna.length)];
  bungkus(g, w, h, x, y, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, s); gr.addColorStop(0, `rgba(${c},${alfa})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(-s, -s, s * 2, s * 2); }); } };

export function teksturRumput() {
  const r = rng(11);
  return kanvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#5fa53c'; g.fillRect(0, 0, w, h);
    bercak(g, w, h, r, 260, ['120,190,60', '70,135,40', '150,200,70', '55,115,45'], 30, 110, .5);
    g.lineCap = 'round';
    for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h, L = r.range(8, 20), a = r.range(-.7, .7);
      g.strokeStyle = ['#7cc24a', '#4f9234', '#96d158', '#69ad40', '#3f7d2e'][Math.floor(r() * 5)]; g.lineWidth = r.range(1.6, 3.4);
      bungkus(g, w, h, x, y, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(a * 4, -L * .6, a * 11, -L); g.stroke(); }); }
  }, { ulang: [22, 22] });
}
export function teksturKayu(dasar = '#b5702f', gelap = '#7c4418', papan = 8, ulang = [1, 1]) {
  const r = rng(23 + papan);
  return kanvas(512, 512, (g, w, h) => {
    const s = h / papan;
    for (let i = 0; i < papan; i++) {
      g.fillStyle = dasar; g.fillRect(0, i * s, w, s);
      g.globalAlpha = r.range(0, .35); g.fillStyle = r() < .5 ? '#e09a52' : gelap; g.fillRect(0, i * s, w, s); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(80,40,10,.38)'; g.lineWidth = 1.6;
      for (let k = 0; k < 9; k++) { const y = i * s + r.range(5, s - 5); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + r.range(-7, 7), w * .65, y + r.range(-7, 7), w, y); g.stroke(); }
      g.fillStyle = 'rgba(60,28,6,.75)'; g.fillRect(0, i * s, w, 4); g.fillStyle = 'rgba(255,215,160,.35)'; g.fillRect(0, i * s + 4, w, 3);
    }
  }, { ulang });
}
export function teksturGenteng(warna = '#3f5d7a', ulang = [3, 3]) {
  const r = rng(31);
  return kanvas(512, 512, (g, w, h) => {
    g.fillStyle = warna; g.fillRect(0, 0, w, h); const n = 8, s = h / n;
    for (let i = 0; i < n; i++) for (let k = -1; k < 9; k++) { const x = k * w / 8 + (i % 2) * w / 16;
      g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},${r.range(.02, .16)})`; g.beginPath(); g.roundRect(x + 2, i * s, w / 8 - 4, s - 3, [0, 0, 14, 14]); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3; g.stroke(); }
  }, { ulang });
}
export function teksturBatu(ulang = [1, 1]) {
  const r = rng(41);
  return kanvas(512, 512, (g, w, h) => { g.fillStyle = '#b9b4a8'; g.fillRect(0, 0, w, h); bercak(g, w, h, r, 220, ['150,143,130', '215,208,194', '120,115,105'], 14, 70, .55);
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${r() < .5 ? '70,65,58' : '235,230,220'},.5)`; g.fillRect(r() * w, r() * h, 3, 3); } }, { ulang });
}
// cat drum: warna rata + goresan, noda, dan tepi aus agar terasa logam bekas
export function teksturCat(dasar, { karat = 0, seed = 5 } = {}) {
  const r = rng(seed);
  return kanvas(1024, 512, (g, w, h) => {
    g.fillStyle = dasar; g.fillRect(0, 0, w, h);
    bercak(g, w, h, r, 160, ['255,255,255', '0,0,0'], 30, 120, .09);
    if (karat) { bercak(g, w, h, r, Math.round(260 * karat), ['150,70,22', '190,100,35', '105,45,18'], 8, 60, .75);
      for (let i = 0; i < 90 * karat; i++) { const x = r() * w; g.fillStyle = `rgba(120,55,20,${r.range(.15, .4)})`; g.fillRect(x, r() * h * .5, r.range(2, 7), r.range(40, 190)); } }
    g.lineCap = 'round';
    for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(230,235,240,${r.range(.05, .28)})`; g.lineWidth = r.range(.6, 1.8); const x = r() * w, y = r() * h, a = r.range(-.5, .5), L = r.range(6, 46); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  });
}
export function teksturDaun(warna = ['#5cae34', '#7ccb42', '#3f8f2c', '#9bdb52'], seed = 7) {
  const r = rng(seed);
  return kanvas(256, 256, (g) => {
    for (let i = 0; i < 95; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 96, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      g.save(); g.translate(x, y); g.rotate(r() * 6.283); g.fillStyle = warna[Math.floor(r() * warna.length)]; g.beginPath(); g.moveTo(-22, 0); g.quadraticCurveTo(0, -14, 24, 0); g.quadraticCurveTo(0, 14, -22, 0); g.fill();
      g.strokeStyle = 'rgba(255,255,220,.35)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.stroke(); g.restore(); }
  });
}
export function teksturBulat(isi = '255,255,255', tajam = .1) {
  return kanvas(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 64 * tajam, 64, 64, 64); gr.addColorStop(0, `rgba(${isi},1)`); gr.addColorStop(.6, `rgba(${isi},.55)`); gr.addColorStop(1, `rgba(${isi},0)`); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
}

const cache = new Map();
export function S(color, { rough = .75, metal = 0, map = null, emissive = null, ei = 1, side = null, flat = false } = {}) {
  const kunci = [color, rough, metal, map?.uuid, emissive, ei, side, flat].join('|');
  let m = cache.get(kunci);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map, flatShading: flat }); if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = ei; } if (side != null) m.side = side; cache.set(kunci, m); }
  return m;
}
export function mesh(geo, mat, x = 0, y = 0, z = 0, induk = null) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (induk) induk.add(m); return m;
}
export const kotak = (w, h, d, mat, x, y, z, induk) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, induk);
export const silinder = (r, h, mat, x, y, z, induk, seg = 16) => mesh(new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z, induk);
export const bola = (r, mat, x, y, z, induk, seg = 14) => mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)), mat, x, y, z, induk);
// pipa dari titik a ke titik b
export function batang(a, b, r, mat, induk, seg = 10) {
  const d = b.clone().sub(a), m = silinder(r, d.length(), mat, 0, 0, 0, induk, seg);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
}
export const grup = (induk, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (induk) induk.add(g); return g; };
