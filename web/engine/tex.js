// Every texture is painted here on a canvas: no image files.
import * as THREE from "three";
export const rnd = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const canvas = (w, h, fn) => { const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d"), w, h); return c; };
const texture = (c, rx = 1, ry = 1) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const speckle = (g, w, h, n, colors, r0, r1, seed) => { for (let i = 0; i < n; i++) { g.fillStyle = colors[Math.floor(rnd(i, seed) * colors.length)]; g.beginPath(); g.arc(rnd(i, seed + 1) * w, rnd(i, seed + 2) * h, r0 + rnd(i, seed + 3) * (r1 - r0), 0, 7); g.fill(); } };

export const planks = (base = "#c98a48", rx = 1, ry = 1, seed = 1) => texture(canvas(512, 512, (g, w, h) => {
  const n = 6, pw = w / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = base; g.fillRect(i * pw, 0, pw, h);
    g.fillStyle = `rgba(${rnd(i, seed) > 0.5 ? "255,220,160" : "60,25,5"},${0.08 + rnd(i, seed + 1) * 0.14})`; g.fillRect(i * pw, 0, pw, h);
    for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(70,32,8,${0.08 + rnd(k, i) * 0.18})`; g.lineWidth = 1 + rnd(k, i + 3) * 3; g.beginPath(); const x = i * pw + rnd(k, i + seed) * pw; g.moveTo(x, 0); g.bezierCurveTo(x + 9, h * 0.33, x - 9, h * 0.66, x, h); g.stroke(); }
    g.fillStyle = "#3a1d0c"; g.fillRect(i * pw, 0, 5, h);
    const y = rnd(i, seed + 7) * h; g.fillRect(i * pw, y, pw, 5);
    for (const dx of [18, pw - 18]) { g.beginPath(); g.arc(i * pw + dx, y + 18, 4, 0, 7); g.fill(); }
  }
}), rx, ry);
export const sand = (base = "#b98a5c", rx = 8, ry = 8) => texture(canvas(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 90, ["rgba(90,55,30,.10)", "rgba(255,220,170,.10)"], 18, 60, 3);
  speckle(g, w, h, 2600, ["rgba(70,45,25,.35)", "rgba(255,230,190,.28)"], 0.6, 2.6, 9);
}), rx, ry);
export const grass = (rx = 8, ry = 8) => texture(canvas(512, 512, (g, w, h) => {
  g.fillStyle = "#6fae45"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 80, ["rgba(30,90,30,.16)", "rgba(210,240,120,.14)"], 20, 60, 5);
  for (let i = 0; i < 2200; i++) { g.strokeStyle = rnd(i, 1) > 0.5 ? "#4c8c33" : "#93cc5a"; g.lineWidth = 2; const x = rnd(i, 2) * w, y = rnd(i, 3) * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd(i, 4) - 0.5) * 8, y - 6 - rnd(i, 5) * 8); g.stroke(); }
}), rx, ry);
export const stone = (base = "#a59d92", rx = 1, ry = 1) => texture(canvas(512, 512, (g, w, h) => {
  g.fillStyle = "#5d564f"; g.fillRect(0, 0, w, h);
  for (let j = 0; j < 6; j++) for (let i = -1; i < 4; i++) {
    const x = i * 170 + (j % 2) * 85, y = j * (h / 6);
    g.fillStyle = base; g.beginPath(); g.roundRect(x + 5, y + 5, 160, h / 6 - 9, 14); g.fill();
    g.fillStyle = `rgba(${rnd(i + 2, j) > 0.5 ? "255,250,235" : "40,30,20"},${0.06 + rnd(j, i + 2) * 0.14})`; g.fill();
  }
  speckle(g, w, h, 1500, ["rgba(40,30,25,.25)", "rgba(255,255,255,.18)"], 0.6, 2.4, 4);
}), rx, ry);
export const weave = (base = "#d8c49a", stripe = "#8c6b45", rx = 1, ry = 1) => texture(canvas(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) { g.fillStyle = "rgba(60,35,10,.16)"; g.fillRect(0, y, w, 3); }
  for (let x = 0; x < w; x += 8) { g.fillStyle = "rgba(255,245,215,.14)"; g.fillRect(x, 0, 3, h); }
  g.fillStyle = stripe; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 7, h);
}), rx, ry);
export const thatch = (rx = 3, ry = 2) => texture(canvas(512, 512, (g, w, h) => {
  g.fillStyle = "#8a5f2c"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2400; i++) { g.strokeStyle = ["#caa04f", "#a87a36", "#e0bd6b", "#6d481f"][i % 4]; g.lineWidth = 2 + rnd(i, 1) * 2; const x = rnd(i, 2) * w, y = rnd(i, 3) * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd(i, 4) - 0.5) * 10, y + 40 + rnd(i, 5) * 50); g.stroke(); }
  for (let y = 0; y < h; y += 128) { g.fillStyle = "rgba(50,28,8,.45)"; g.fillRect(0, y, w, 12); }
}), rx, ry);
export const rug = () => texture(canvas(512, 768, (g, w, h) => {
  g.fillStyle = "#a62230"; g.fillRect(0, 0, w, h);
  for (const [m, c, lw] of [[14, "#232750", 28], [34, "#e3a93c", 8], [62, "#232750", 14], [80, "#e3a93c", 4]]) { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(m, m, w - 2 * m, h - 2 * m); }
  for (let y = 110; y < h - 90; y += 46) for (let x = 110; x < w - 90; x += 46) { g.fillStyle = "rgba(240,190,90,.55)"; g.fillRect(x, y, 6, 6); }
  const petals = (r, col) => { g.fillStyle = col; for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(i * Math.PI / 6); g.beginPath(); g.ellipse(0, -r * 0.62, r * 0.24, r * 0.42, 0, 0, 7); g.fill(); g.restore(); } g.beginPath(); g.arc(w / 2, h / 2, r * 0.45, 0, 7); g.fill(); };
  petals(150, "#232750"); petals(108, "#e3a93c"); petals(68, "#a62230"); petals(30, "#f4e3b0");
}));
