// Alat dasar "aset PS2 otomatis" (v11): tekstur lukis kecil (128 px, mulus), bahan, warna vertex, geometri pembantu.
// Gaya konsol 2000-an: bentuk sederhana + tekstur lukis ber-detail + warna vertex (pencahayaan "baked").
import { THREE, M, canvasTex, PS2 } from './mat.js';
import { rng, shade } from './util.js';
export { THREE, rng, shade, M };

// ---------- tekstur lukis ----------
const wrapAt = (w, h, fn) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) fn(dx, dy); }; // ubin tanpa sambungan
const col = (g, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.strokeStyle = c; };
const PAINT = {
  grass: (g, w, h, r) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#68aa42'); gr.addColorStop(1, '#559a37'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { col(g, r.pick(['#4a8a2e', '#78bd50', '#5da23c']), .35); const x = r() * w, y = r() * h, s = r.range(8, 22); wrapAt(w, h, (dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, s, s * .6, r() * 3, 0, 6.3); g.fill(); }); }
    g.lineWidth = 1.2; for (let i = 0; i < 700; i++) { col(g, r.pick(['#3f7a2a', '#86cc5a', '#6bb046', '#99d968']), .9); const x = r() * w, y = r() * h, a = -1.57 + r.range(-.6, .6), l = r.range(3, 7); wrapAt(w, h, (dx, dy) => { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); }); }
    for (let i = 0; i < 7; i++) { col(g, r.pick(['#fff6a8', '#ffffff', '#ffb4d0']), 1); g.fillRect(r() * w, r() * h, 2, 2); } g.globalAlpha = 1; },
  sand: (g, w, h, r) => {
    g.fillStyle = '#ead29a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { col(g, r.pick(['#f3e0ae', '#dcc080']), .3); const x = r() * w, y = r() * h, s = r.range(8, 20); wrapAt(w, h, (dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, s, s * .5, 0, 0, 6.3); g.fill(); }); }
    g.lineWidth = 1.4; for (let i = 0; i < 7; i++) { col(g, '#c9aa6a', .35); const y0 = (i + .5) * h / 7 + r.range(-4, 4); g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x / w * 6.283 * 2 + i) * 2.4); g.stroke(); }
    for (let i = 0; i < 1100; i++) { col(g, r() < .5 ? '#cfb072' : '#f6e8c0', .8); g.fillRect(r() * w, r() * h, 1, 1); }
    for (let i = 0; i < 8; i++) { col(g, r.pick(['#b8a07a', '#d8c8a8', '#a89070']), 1); const x = r() * w, y = r() * h; g.beginPath(); g.ellipse(x, y, r.range(1.2, 2.4), r.range(1, 1.8), r() * 3, 0, 6.3); g.fill(); } g.globalAlpha = 1; },
  detail: (g, w, h, r) => { // pola halus netral (dikalikan warna vertex)
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { col(g, r() < .5 ? '#ffffff' : '#c8c8c8', .35); const x = r() * w, y = r() * h, s = r.range(5, 16); wrapAt(w, h, (dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, s, s * .6, r() * 3, 0, 6.3); g.fill(); }); }
    for (let i = 0; i < 900; i++) { col(g, r() < .5 ? '#ffffff' : '#bdbdbd', .55); g.fillRect(r() * w, r() * h, 1 + (r() < .3), 1); }
    for (let i = 0; i < 10; i++) { col(g, '#9a9a9a', .8); g.beginPath(); g.ellipse(r() * w, r() * h, r.range(1.2, 2.6), r.range(1, 1.8), r() * 3, 0, 6.3); g.fill(); } g.globalAlpha = 1; },
  rock: (g, w, h, r) => {
    g.fillStyle = '#8f939c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { col(g, r.pick(['#a9adb6', '#757982', '#9a9ea7']), .4); const x = r() * w, y = r() * h, s = r.range(8, 24); wrapAt(w, h, (dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, s, s * .7, r() * 3, 0, 6.3); g.fill(); }); }
    g.lineWidth = 1.3; for (let i = 0; i < 8; i++) { col(g, '#4d5058', .7); let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += r.range(-10, 10); y += r.range(4, 14); g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 8; i++) { col(g, '#6f9a4a', .35); g.beginPath(); g.ellipse(r() * w, r() * h, r.range(3, 9), r.range(2, 5), 0, 0, 6.3); g.fill(); } g.globalAlpha = 1; },
  bark: (g, w, h, r) => {
    g.fillStyle = '#704b2d'; g.fillRect(0, 0, w, h);
    g.lineWidth = 2; for (let i = 0; i < 46; i++) { col(g, r.pick(['#4e321c', '#8a6038', '#5c3d22', '#9a7048']), .75); const x = r() * w; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * .1 + i) * 2.2, y); g.stroke(); }
    g.globalAlpha = 1; },
  palmbark: (g, w, h, r) => { // cincin melintang khas batang kelapa
    g.fillStyle = '#a98558'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) { col(g, '#6e4f2c', .75); g.fillRect(0, y, w, 2.5); col(g, '#c8a56e', .6); g.fillRect(0, y + 3, w, 2); }
    g.lineWidth = 1; for (let i = 0; i < 30; i++) { col(g, '#7a5a34', .45); const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + r.range(-3, 3), h); g.stroke(); } g.globalAlpha = 1; },
  wood: (g, w, h, r) => {
    const n = 4, s = h / n; for (let i = 0; i < n; i++) { g.fillStyle = shade('#a8703c', r.range(-.14, .1)); g.fillRect(0, i * s, w, s);
      g.lineWidth = 1; for (let k = 0; k < 7; k++) { col(g, r() < .5 ? '#6e4420' : '#c48d55', .5); const y = i * s + r.range(3, s - 3); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + r.range(-2, 2), w * .65, y + r.range(-2, 2), w, y); g.stroke(); }
      col(g, '#4a2c12', .85); g.fillRect(0, i * s, w, 2); col(g, '#33221a', .9); g.fillRect(4, i * s + s / 2 - 1, 2, 2); g.fillRect(w - 6, i * s + s / 2 - 1, 2, 2); } g.globalAlpha = 1; },
  leaf: (g, w, h, r) => {
    g.fillStyle = '#2f6e2a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 190; i++) { const t = r(); col(g, t < .25 ? '#3d8a33' : t < .6 ? '#4fa141' : t < .85 ? '#67b84f' : '#8fd464', 1); const x = r() * w, y = r() * h, a = r() * 6.3; wrapAt(w, h, (dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, 5.5, 2.6, a, 0, 6.3); g.fill(); }); }
    for (let i = 0; i < 28; i++) { col(g, '#1f4f1e', .55); g.beginPath(); g.ellipse(r() * w, r() * h, 4, 2, r() * 3, 0, 6.3); g.fill(); } g.globalAlpha = 1; },
  frond: (g, w, h, r) => { // daun kelapa: tulang di tengah (sumbu x), anak daun miring ke bawah; transparan
    g.clearRect(0, 0, w, h); const cy = h / 2; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const x = 4 + i * (w - 10) / 26, len = (h * .46) * Math.sin(Math.min(1, (i + 2) / 26 * 1.1) * 3.14 * .85 + .25) * (1 - i / 38);
      for (const sg of [-1, 1]) { const g2 = g.createLinearGradient(x, cy, x + 8, cy + sg * len); g2.addColorStop(0, '#2f7a2c'); g2.addColorStop(1, i % 2 ? '#7cc24d' : '#5fae3f'); g.strokeStyle = g2; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, cy); g.quadraticCurveTo(x + 4, cy + sg * len * .55, x + 11, cy + sg * len); g.stroke(); } }
    g.strokeStyle = '#6a4f22'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, cy); g.lineTo(w, cy); g.stroke(); },
  blades: (g, w, h, r) => { g.clearRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { const x = (i + .5) * w / 9 + r.range(-4, 4), bh = h * r.range(.55, 1), lean = r.range(-14, 14), bw = r.range(3.5, 6);
      const gr = g.createLinearGradient(0, h, 0, h - bh); gr.addColorStop(0, '#3a7a2a'); gr.addColorStop(1, r.pick(['#8bd05a', '#a6e068', '#7cc24d'])); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - bw, h); g.quadraticCurveTo(x - bw * .3 + lean * .3, h - bh * .5, x + lean, h - bh); g.quadraticCurveTo(x + bw * .3 + lean * .3, h - bh * .5, x + bw, h); g.closePath(); g.fill(); } },
  thatch: (g, w, h, r) => { g.fillStyle = '#c8a24c'; g.fillRect(0, 0, w, h); g.lineWidth = 1.5;
    for (let i = 0; i < 160; i++) { col(g, r.pick(['#a88434', '#e0bd6c', '#8f6e28', '#d4af58']), .8); const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + r.range(-6, 6), h); g.stroke(); }
    for (let y = 0; y < h; y += 16) { col(g, '#6b4f1c', .55); g.fillRect(0, y, w, 2); } g.globalAlpha = 1; },
  cloth: (g, w, h, r) => { g.fillStyle = '#dccfa8'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { col(g, y % 8 ? '#cdbf94' : '#ebdfbc', .7); g.fillRect(0, y, w, 2); } for (let x = 0; x < w; x += 4) { col(g, '#b8aa80', .25); g.fillRect(x, 0, 1, h); } g.globalAlpha = 1; },
  foam: (g, w, h, r) => { g.clearRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(.6, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) { col(g, '#ffffff', .8); const x = r() * w, y = h * r.range(.35, .75), s = r.range(2, 6); wrapAt(w, h, (dx) => { g.beginPath(); g.ellipse(x + dx, y, s * 1.6, s * .7, 0, 0, 6.3); g.fill(); }); }
    for (let i = 0; i < 24; i++) { g.globalAlpha = 1; g.fillStyle = 'rgba(160,215,235,.55)'; const x = r() * w, y = h * r.range(.15, .4); g.fillRect(x, y, r.range(4, 12), 1.5); } g.globalAlpha = 1; },
};
export const PAINTS = Object.keys(PAINT);
const TC = new Map(), CLAMP = new Set(['blades', 'frond']); // kartu transparan: jangan ulang tepi (menghilangkan bintik di pucuk)
export function paint(kind, { repeat = [1, 1], size = 128, seed = 7, nearest = false } = {}) {
  const key = kind + size + seed + repeat.join('x') + nearest;
  if (TC.has(key)) return TC.get(key);
  const t = canvasTex(size, size, (g, w, h) => PAINT[kind](g, w, h, rng(seed + kind.length * 31)), { nearest });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = CLAMP.has(kind) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; if (CLAMP.has(kind)) t.wrapS = THREE.ClampToEdgeWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 4; TC.set(key, t); return t;
}

// ---------- bahan ----------
const MC = new Map();
export function mat(kind, { vc = true, cut = false, tint = '#ffffff', repeat = [1, 1], seed = 7, side = false, size = 128 } = {}) {
  const key = [kind, vc, cut, tint, repeat.join('x'), seed, side, size, PS2.flat].join('|');
  if (MC.has(key)) return MC.get(key);
  const m = new THREE.MeshLambertMaterial({ map: kind ? paint(kind, { repeat, seed, size }) : null, color: tint, vertexColors: vc, flatShading: !!PS2.flat, alphaTest: cut ? .45 : 0, side: (cut || side) ? THREE.DoubleSide : THREE.FrontSide });
  MC.set(key, m); return m;
}

// ---------- geometri pembantu ----------
// warna vertex: bawah lebih gelap (AO palsu), puncak lebih terang, jitter acak per titik
export function vtint(geo, { c = '#ffffff', dark = .3, lift = .08, jit = .06, seed = 1, warm = 0, upTint = null, upK = .5 } = {}) {
  const g = geo.index ? geo : geo; const p = g.attributes.position, r = rng(seed); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, span = Math.max(1e-4, y1 - y0);
  const base = new THREE.Color(c), up = upTint ? new THREE.Color(upTint) : null, arr = new Float32Array(p.count * 3), col = new THREE.Color();
  if (up) g.computeVertexNormals(); const nrm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const t = (p.getY(i) - y0) / span; let k = 1 - dark * (1 - t) + lift * t + (r() - .5) * jit * 2; col.copy(base).multiplyScalar(k);
    if (warm) { col.r *= 1 + warm * t; col.b *= 1 - warm * t; }
    if (up && nrm) { const u = Math.max(0, nrm.getY(i)); col.lerp(up, Math.min(1, u * upK * 2) * (u > .55 ? 1 : 0)); }
    arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
}
// unduh geometri tanpa warna vertex -> beri putih agar bahan vertexColors tetap benar
export function white(geo) { if (!geo.attributes.color) { const n = geo.attributes.position.count, a = new Float32Array(n * 3).fill(1); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); } return geo; }
export function merge(list) { // gabung geometri (posisi, normal, uv, warna) menjadi satu
  const gs = list.map((g) => { const n = g.index ? g.toNonIndexed() : g.clone(); if (!n.attributes.normal) n.computeVertexNormals(); if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); return white(n); });
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'color']) { const size = gs[0].attributes[k].itemSize, tot = gs.reduce((s, g) => s + g.attributes[k].count, 0), a = new Float32Array(tot * size); let o = 0; for (const g of gs) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, size)); }
  return out;
}
export const place = (geo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx, sy, sz } = {}) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx ?? s, sy ?? s, sz ?? s)); geo.applyMatrix4(m); return geo; };
export const mk = (geo, material, { shadow = false } = {}) => { const m = new THREE.Mesh(geo, material); m.castShadow = shadow; m.receiveShadow = false; return m; };
// tabung mengikuti lengkung: path(t)->[x,y,z], rad(t)->radius; v mengulang sepanjang batang
export function tube(path, rad, { seg = 8, side = 7, vRep = 3, cap = true } = {}) {
  const pos = [], uv = [], idx = [], up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= seg; i++) { const t = i / seg, p = new THREE.Vector3(...path(t)), q = new THREE.Vector3(...path(Math.min(1, t + .01))), q0 = new THREE.Vector3(...path(Math.max(0, t - .01))); const d = q.sub(q0).normalize();
    const a = Math.abs(d.y) > .95 ? new THREE.Vector3(1, 0, 0) : up.clone(); const n1 = new THREE.Vector3().crossVectors(d, a).normalize(), n2 = new THREE.Vector3().crossVectors(d, n1).normalize(), r = rad(t);
    for (let j = 0; j <= side; j++) { const ang = j / side * Math.PI * 2; pos.push(p.x + (n1.x * Math.cos(ang) + n2.x * Math.sin(ang)) * r, p.y + (n1.y * Math.cos(ang) + n2.y * Math.sin(ang)) * r, p.z + (n1.z * Math.cos(ang) + n2.z * Math.sin(ang)) * r); uv.push(j / side, t * vRep); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < side; j++) { const a = i * (side + 1) + j, b = a + side + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// permukaan bergelombang halus (untuk batu/semak): geser titik dengan fungsi mulus agar tidak retak
export function lump(geo, { amp = .2, f = 1.6, seed = 1, sy = 1 } = {}) {
  const p = geo.attributes.position, s = seed * 1.7;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1; const d = 1 + amp * (Math.sin(x * f * 2.1 + s) * Math.cos(y * f * 1.7 + s * 1.3) + Math.sin(z * f * 2.9 + s * .7) * Math.cos(x * f * 1.3 + s * 2.1)) * .5; p.setXYZ(i, x * d, y * d * sy, z * d); }
  geo.computeVertexNormals(); return geo;
}
