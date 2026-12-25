// Pembantu kecil untuk merakit benda dari bentuk dasar. y = alas benda (bukan pusat).
import { THREE, M, canvasTex, textTex, surface, signMesh } from './mat.js';
import { rng, shade, rad } from './util.js';
export { THREE, M, canvasTex, textTex, surface, signMesh, rng, shade, rad };
const sh = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; return m; };
export const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return sh(m); };
export const bx = (w, h, d, c, x = 0, y = 0, z = 0, o) => mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? M(c, o) : c, x, y + h / 2, z);
export const cy = (rt, rb, h, c, x = 0, y = 0, z = 0, seg = 12, o) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof c === 'string' ? M(c, o) : c, x, y + h / 2, z);
export const cn = (r, h, c, x = 0, y = 0, z = 0, seg = 8, o) => mesh(new THREE.ConeGeometry(r, h, seg), typeof c === 'string' ? M(c, o) : c, x, y + h / 2, z);
export const sp = (r, c, x = 0, y = 0, z = 0, o, det = 1) => mesh(det < 0 ? new THREE.SphereGeometry(r, 16, 12) : new THREE.IcosahedronGeometry(r, det), typeof c === 'string' ? M(c, { flat: true, ...o }) : c, x, y, z);
export const ball = (r, c, x = 0, y = 0, z = 0, o) => mesh(new THREE.SphereGeometry(r, 16, 12), typeof c === 'string' ? M(c, o) : c, x, y, z);
export const pl = (w, h, c, x = 0, y = 0, z = 0, o = {}) => { const m = mesh(new THREE.PlaneGeometry(w, h), typeof c === 'string' ? M(c, { side: true, ...o }) : c, x, y, z); return m; };
export const grp = (...kids) => { const g = new THREE.Group(); kids.flat().forEach((k) => k && g.add(k)); return g; };
export const glow = (c) => M(c, { glow: true });
export const rbx = (w, h, d, c, x = 0, y = 0, z = 0, r = .03, o) => { // kotak membulat sederhana
  const s = new THREE.Shape(); const hw = w / 2 - r, hd = d / 2 - r;
  s.moveTo(-hw, -d / 2); s.lineTo(hw, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -hd); s.lineTo(w / 2, hd); s.quadraticCurveTo(w / 2, d / 2, hw, d / 2); s.lineTo(-hw, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, hd); s.lineTo(-w / 2, -hd); s.quadraticCurveTo(-w / 2, -d / 2, -hw, -d / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
  return mesh(g, typeof c === 'string' ? M(c, o) : c, x, y, z);
};
export const prism = (w, h, d, c, x = 0, y = 0, z = 0) => { // atap pelana: alas w, tinggi h, panjang d
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  return mesh(g, typeof c === 'string' ? M(c) : c, x, y, z);
};
export const lathe = (pts, c, x = 0, y = 0, z = 0, seg = 16) => mesh(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), typeof c === 'string' ? M(c, { side: true }) : c, x, y, z);
export const merge = (g) => g;
// tekstur jendela gedung
export function windowsTex(cols, rows, { wall = '#9aa3b5', lit = '#ffd98a', dark = '#2c3a55', litRate = .35, seed = 3, frame = true } = {}) {
  const r = rng(seed);
  return canvasTex(cols * 32, rows * 32, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const on = r() < litRate; g.fillStyle = frame ? shade(wall, -.25) : wall; g.fillRect(x * 32 + 5, y * 32 + 5, 22, 22);
      g.fillStyle = on ? lit : dark; g.fillRect(x * 32 + 7, y * 32 + 7, 18, 18);
      if (!on) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x * 32 + 7, y * 32 + 7, 18, 6); } }
  }, { nearest: false });
}
// benda yang bergerak sendiri: daftarkan fungsi update(t) pada userData
export const animate = (obj, fn) => { obj.userData.update = fn; return obj; };
