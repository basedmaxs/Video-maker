import { THREE } from './mat.js';
import { rng, clamp, lerp, smooth, rad } from './util.js';

const dot = (() => { let t; return () => t || (t = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); const tx = new THREE.CanvasTexture(c); return tx; })()); })();
const streak = (() => { let t; return () => t || (t = (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 64; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(3, 0, 2, 64); const tx = new THREE.CanvasTexture(c); return tx; })()); })();

// Partikel deterministik: posisi = fungsi waktu. type: rain snow dust sparks confetti money bubbles smoke embers stars waves
export class FX {
  constructor(stage) { this.stage = stage; this.group = new THREE.Group(); stage.scene.add(this.group); this.active = []; }
  clear() { this.active.forEach((a) => { this.group.remove(a.obj); a.obj.geometry.dispose(); }); this.active = []; }
  add(spec, shotSeed) {
    const type = spec.type, n = spec.n || ({ rain: 700, snow: 500, dust: 160, sparks: 90, confetti: 220, money: 160, bubbles: 70, smoke: 40, embers: 120 }[type] || 120);
    const r = rng((spec.seed || 1) * 977 + shotSeed);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const cols = new Float32Array(n * 3); const colors = spec.colors || ({ confetti: ['#ff5a7a', '#ffd23f', '#4de1ff', '#7bff6a', '#c36bff'], money: ['#7fe08a', '#a8f0b0'], sparks: ['#ffd27a', '#ffb347', '#fff1c0'], embers: ['#ff8a1f', '#ffd27a'], bubbles: ['#bfeaff'], rain: ['#cfe6ff'], snow: ['#ffffff'], dust: ['#fff2d0'], smoke: ['#d0d0d8'] }[type] || ['#fff']);
    const cc = new THREE.Color(); for (let i = 0; i < n; i++) { cc.set(colors[i % colors.length]); cols.set([cc.r, cc.g, cc.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const size = spec.size || ({ rain: .5, snow: .16, dust: .1, sparks: .12, confetti: .2, money: .38, bubbles: .22, smoke: 1.2, embers: .12 }[type] || .15);
    const mat = new THREE.PointsMaterial({ size, vertexColors: true, map: type === 'rain' ? streak() : dot(), transparent: true, depthWrite: false, sizeAttenuation: true, opacity: spec.opacity ?? (type === 'smoke' ? .35 : .95), fog: false, blending: (type === 'sparks' || type === 'embers') ? THREE.AdditiveBlending : THREE.NormalBlending });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; this.group.add(pts);
    const seeds = Array.from({ length: n }, () => [r(), r(), r(), r(), r()]);
    this.active.push({ obj: pts, type, n, seeds, spec });
  }
  update(t, cam, t0 = 0) {
    for (const a of this.active) {
      const p = a.obj.geometry.attributes.position.array, S = a.seeds, sp = a.spec, at = sp.at || [0, 0, 0], R = sp.r || 14, H = sp.h || 14, lt = t - t0, ctr = sp.follow === false ? new THREE.Vector3(...at) : cam.position;
      for (let i = 0; i < a.n; i++) {
        const s = S[i]; let x, y, z;
        switch (a.type) {
          case 'rain': { const v = 18 + s[3] * 6; y = ((s[1] * H * 1.4 - (t * v)) % (H * 1.4) + H * 1.4) % (H * 1.4) - 1; x = (s[0] - .5) * R * 2 + (H * 1.4 - y) * .08; z = (s[2] - .5) * R * 2; p[i * 3] = ctr.x + x; p[i * 3 + 1] = ctr.y - 3 + y; p[i * 3 + 2] = ctr.z + z - R * .4; break; }
          case 'snow': { const v = 1.1 + s[3]; y = ((s[1] * H - t * v) % H + H) % H; x = (s[0] - .5) * R * 2 + Math.sin(t * .9 + s[4] * 9) * .6; z = (s[2] - .5) * R * 2 + Math.cos(t * .8 + s[3] * 9) * .6; p[i * 3] = ctr.x + x; p[i * 3 + 1] = ctr.y - 3 + y; p[i * 3 + 2] = ctr.z + z - R * .3; break; }
          case 'dust': { x = (s[0] - .5) * R + Math.sin(t * .3 + s[4] * 9) * 1.2; y = s[1] * R * .5 + Math.sin(t * .5 + s[3] * 9) * .4; z = (s[2] - .5) * R; p[i * 3] = ctr.x + x; p[i * 3 + 1] = ctr.y - 1 + y; p[i * 3 + 2] = ctr.z + z - R * .3; break; }
          case 'sparks': case 'embers': { const sp0 = a.type === 'sparks' ? 4 + s[3] * 6 : 1 + s[3] * 2; const ang = s[0] * 6.283, el = (s[1] - .2) * 1.4; const life = (sp.life || (a.type === 'sparks' ? .9 : 3)) * (.5 + s[4]); const tt = ((lt * (sp.rate || 1)) + s[2] * life) % life; const g = a.type === 'sparks' ? 9 : -1.2; x = Math.cos(ang) * Math.cos(el) * sp0 * tt; z = Math.sin(ang) * Math.cos(el) * sp0 * tt; y = Math.sin(el) * sp0 * tt - .5 * g * tt * tt; p[i * 3] = at[0] + x; p[i * 3 + 1] = at[1] + y; p[i * 3 + 2] = at[2] + z; if (a.type === 'sparks' && lt < 0) p[i * 3 + 1] = -99; break; }
          case 'confetti': case 'money': { const w = sp.w || 10; const tt = ((lt * (sp.rate || 1)) + s[2] * 6) % 6; x = (s[0] - .5) * w + Math.sin(lt * 2 + s[4] * 9) * .8; y = (sp.h0 ?? 9) - tt * (1.5 + s[3] * 1.5); z = (s[1] - .5) * w; p[i * 3] = at[0] + x; p[i * 3 + 1] = at[1] + y; p[i * 3 + 2] = at[2] + z; break; }
          case 'bubbles': { const tt = (lt * (.6 + s[3] * .6) + s[2] * 8) % 8; x = (s[0] - .5) * R + Math.sin(tt * 2 + s[4] * 9) * .3; y = tt; z = (s[1] - .5) * R; p[i * 3] = at[0] + x; p[i * 3 + 1] = at[1] + y; p[i * 3 + 2] = at[2] + z; break; }
          case 'smoke': { const tt = (lt * .5 + s[2] * 4) % 4; x = Math.sin(s[0] * 9 + tt) * .5 + tt * (sp.drift || .4); y = tt * 1.6; z = (s[1] - .5) * .6; p[i * 3] = at[0] + x; p[i * 3 + 1] = at[1] + y; p[i * 3 + 2] = at[2] + z; break; }
        }
      }
      a.obj.geometry.attributes.position.needsUpdate = true;
    }
  }
}
