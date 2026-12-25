import * as THREE from '../lib/three.module.js';
import { rng, shade } from './util.js';
export { THREE };
export const PS2 = { on: false, cfg: null }; // diisi oleh Stage bila story.style = 'ps2'

const cache = new Map();
// Bahan murah dan konsisten: Lambert (cepat di CPU), warna bersih.
export function M(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (cache.has(key)) return cache.get(key);
  const m = o.basic ? new THREE.MeshBasicMaterial({ color, ...o.extra })
    : o.glow ? new THREE.MeshBasicMaterial({ color, toneMapped: false })
    : o.shiny ? new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? .35, metalness: o.metal ?? .1 })
    : new THREE.MeshLambertMaterial({ color, flatShading: !!o.flat || PS2.flat });
  if (o.alpha != null) { m.transparent = true; m.opacity = o.alpha; m.depthWrite = o.alpha > .9; }
  if (o.side) m.side = THREE.DoubleSide;
  cache.set(key, m); return m;
}

export function canvasTex(w, h, draw, { repeat, nearest = false, srgb = true, aniso = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; }
  t.anisotropy = aniso; t.needsUpdate = true; return t;
}

// ---- tekstur permukaan buatan kode ----
const texCache = new Map();
const SURF = {
  grass: (g, w, h, r) => { g.fillStyle = '#6aa84a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? '#5c9a3e' : '#7ab957'; const s = r.range(2, 7); g.fillRect(r() * w, r() * h, s, s); }
    for (let i = 0; i < 160; i++) { g.fillStyle = r() < .5 ? '#fff4a8' : '#ffffff'; g.fillRect(r() * w, r() * h, 3, 3); } },
  dirt: (g, w, h, r) => { g.fillStyle = '#9a7449'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) { g.fillStyle = r() < .5 ? '#86643d' : '#ad8658'; const s = r.range(3, 10); g.fillRect(r() * w, r() * h, s, s * .7); }
    for (let i = 0; i < 120; i++) { g.fillStyle = '#6f5333'; g.beginPath(); g.arc(r() * w, r() * h, r.range(3, 7), 0, 6.3); g.fill(); } },
  sand: (g, w, h, r) => { g.fillStyle = '#e6c88a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? '#d9b974' : '#f1d9a1'; g.fillRect(r() * w, r() * h, 3, 2); } },
  snow: (g, w, h, r) => { g.fillStyle = '#f2f7ff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() < .5 ? '#dfe9f7' : '#ffffff'; const s = r.range(3, 9); g.fillRect(r() * w, r() * h, s, s * .6); } },
  asphalt: (g, w, h, r) => { g.fillStyle = '#4a4d55'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { const v = r.int(60, 105); g.fillStyle = `rgb(${v},${v + 2},${v + 8})`; g.fillRect(r() * w, r() * h, 3, 3); } },
  concrete: (g, w, h, r) => { g.fillStyle = '#b9bcc2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { const v = r.int(160, 205); g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(r() * w, r() * h, 4, 4); }
    g.strokeStyle = '#8f939a'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); },
  checker: (g, w, h) => { const n = 4, s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? '#2a2c33' : '#e9e9ee'; g.fillRect(x * s, y * s, s, s); } },
  wood: (g, w, h, r) => { const n = 6, s = h / n; for (let i = 0; i < n; i++) { g.fillStyle = shade('#a9703a', r.range(-.12, .12)); g.fillRect(0, i * s, w, s - 2);
      g.strokeStyle = 'rgba(70,40,15,.25)'; g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); const y = i * s + r.range(4, s - 6); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + r.range(-4, 4), w * .6, y + r.range(-4, 4), w, y); g.stroke(); } } },
  carpet: (g, w, h, r) => { g.fillStyle = '#7a5a8c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = r() < .5 ? '#6d4f7e' : '#86679a'; g.fillRect(r() * w, r() * h, 2, 2); } },
  tile: (g, w, h) => { g.fillStyle = '#e8e4da'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9b3a3'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); },
  stone: (g, w, h, r) => { g.fillStyle = '#8b8f98'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = shade('#8b8f98', r.range(-.15, .15)); g.beginPath(); g.ellipse(r() * w, r() * h, r.range(14, 34), r.range(10, 22), r() * 3, 0, 6.3); g.fill(); } },
  water: (g, w, h, r) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1fa3c6'); gr.addColorStop(1, '#1587ad'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 6, x + 28, y); g.stroke(); } },
};
export function surface(kind, repeat = [1, 1]) {
  const key = kind + repeat.join('x');
  if (texCache.has(key)) return texCache.get(key);
  const r = rng(kind.length * 977 + 13);
  const t = canvasTex(256, 256, (g, w, h) => SURF[kind](g, w, h, r), { repeat });
  const out = PS2.on && PS2.crunch ? PS2.crunch(t) : t;
  texCache.set(key, out); return out;
}
export const SURFACES = Object.keys(SURF);

// papan teks piksel/LED/papan nama di dalam dunia 3D
export function textTex(text, { w = 512, h = 128, bg = '#101522', fg = '#ffb347', font = '700 64px Silkscreen', border = null, pad = 14, glow = false, align = 'center' } = {}) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); }
    let px = parseInt(font.match(/(\d+)px/)[1]);
    const setf = () => g.font = font.replace(/\d+px/, px + 'px');
    setf(); while (g.measureText(text).width > w - pad * 2 && px > 10) { px -= 2; setf(); }
    g.textBaseline = 'middle'; g.textAlign = align;
    const x = align === 'center' ? w / 2 : pad;
    if (glow) { g.shadowColor = fg; g.shadowBlur = 18; }
    g.fillStyle = fg; g.fillText(text, x, h / 2 + 3);
  }, { nearest: false });
}
export function signMesh(text, w = 3, h = .8, opts = {}) {
  const ratio = w / h, cw = 512, ch = Math.round(512 / ratio);
  const t = textTex(text, { w: cw, h: ch, font: `700 ${Math.round(ch * .6)}px Silkscreen`, ...opts });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  return m;
}
