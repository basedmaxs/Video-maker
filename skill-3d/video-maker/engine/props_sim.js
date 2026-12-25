// Benda simulasi (v10, bertekstur lukis di v11): api unggun, tunggul, papan, tumpukan kayu, kerangka & atap pondok darurat, rakit, karung, panci.
import { THREE, M, bx, cy, cn, sp, grp, mesh, rng, animate } from './pu.js';
import { canvasTex } from './mat.js';
import { mat, vtint, merge, place, lump } from './ps2paint.js';

const WOOD = '#8a5a2b', WOOD2 = '#b07a3e', BARK = '#6b4423';
const gm = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; return o; };
const barkM = () => mat('bark'), colV = (geo, c, k = 1) => { const n = geo.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(c).multiplyScalar(k); for (let i = 0; i < n; i++) { a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
// batang kayu rebah sepanjang sumbu x, alas di y=0, dengan penampang terpotong
const logY = (r, l) => { const g = new THREE.Group(); const body = vtint(new THREE.CylinderGeometry(r, r * 1.02, l, 9).rotateZ(Math.PI / 2).translate(0, r, 0), { dark: .25, jit: .05, seed: Math.round(l * 10) });
  g.add(gm(body, barkM())); const ends = [-1, 1].map((s) => colV(new THREE.CylinderGeometry(r * .96, r * .96, .02, 9).rotateZ(Math.PI / 2).translate(s * l / 2, r, 0), '#d9b27a')); g.add(gm(merge(ends), mat(null, { vc: true }))); return g; };
const stoneG = (r, seed) => vtint(lump(new THREE.IcosahedronGeometry(r, 1), { amp: .3, seed, f: 1.6 }), { dark: .35, jit: .08, seed });
const rockM = () => mat('rock', { repeat: [2, 1] });

export const SIM = {
  // pulau pasir: piringan datar dengan tepi landai ke bawah laut (laut diturunkan ~ -0.6). o.r radius, o.color pasir.
  beach: (o = {}) => { const r = o.r || 24; const g = new THREE.Group(); g.add(cy(r, r + 5, .9, o.wet || '#c9b27d', 0, -.9, 0, 28)); g.add(cy(r - 3, r - 3, .05, o.color || '#ead7a4', 0, -.03, 0, 28)); return g; },
  campfire: (o = {}) => {
    const g = new THREE.Group(); const r = rng(5), lit = o.lit !== false;
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const st = gm(stoneG(.17, i + 1), rockM()); st.position.set(Math.cos(a) * .55, .1, Math.sin(a) * .55); st.scale.set(1.1, .8, 1); st.rotation.y = i; g.add(st); }
    g.add(gm(colV(new THREE.CylinderGeometry(.5, .5, .015, 12).translate(0, .01, 0), '#2a2522'), mat(null, { vc: true })));
    for (let i = 0; i < 4; i++) { const l = logY(.07, .8, BARK); l.rotation.y = i * Math.PI / 4 + .2; l.position.y = i % 2 ? .1 : 0; g.add(l); }
    if (lit) {
      // lidah api: tetesan terbalik berwarna gradasi (merah di pangkal, kuning di ujung), bergoyang tiap bingkai
      const tongue = (h, rad, c0, c1, c2) => { const pts = [[0, 0], [.55, .08], [.62, .28], [.46, .55], [.22, .8], [0, 1]].map(([x, y]) => new THREE.Vector2(x * rad, y * h)); const geo = new THREE.LatheGeometry(pts, 7).toNonIndexed(), p = geo.attributes.position, n = p.count, col = new Float32Array(n * 3); const A = new THREE.Color(c0), B = new THREE.Color(c1), C = new THREE.Color(c2), q = new THREE.Color();
        for (let i = 0; i < n; i++) { const u = Math.min(1, Math.max(0, p.getY(i) / h)); u < .5 ? q.copy(A).lerp(B, u * 2) : q.copy(B).lerp(C, (u - .5) * 2); col[i * 3] = q.r; col[i * 3 + 1] = q.g; col[i * 3 + 2] = q.b; } geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: .93, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 2; return m; };
      const T = [], add = (x, z, h, rad, c0, c1, c2, ph) => { const f = tongue(h, rad, c0, c1, c2); f.position.set(x, .1, z); f.userData = { h, ph, x, z }; g.add(f); T.push(f); };
      add(0, 0, .85, .2, '#ff4a10', '#ff9a24', '#ffe27a', 0);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .4; add(Math.cos(a) * .15, Math.sin(a) * .15, .42 + (i % 3) * .08, .13, '#ff3a08', '#ff8a1e', '#ffd25a', i + 1); }
      add(0, 0, .5, .11, '#ffb02e', '#ffe27a', '#fffbe0', 7);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.3)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }), color: '#ff8a2a', transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(2.2, 2.2, 1); halo.position.y = .45; g.add(halo);
      const em = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3)), new THREE.PointsMaterial({ color: '#ffb040', size: .05, toneMapped: false, transparent: true, opacity: .9, depthWrite: false })); em.frustumCulled = false; g.add(em);
      const l = new THREE.PointLight('#ff9a40', o.light ?? 9, 10, 1.5); l.position.y = .6; g.add(l);
      animate(g, (t) => { for (const f of T) { const u = f.userData; f.scale.set(1 + Math.sin(t * 11 + u.ph) * .08, 1 + Math.sin(t * 17 + u.ph * 2) * .14 + Math.sin(t * 29 + u.ph) * .06, 1 + Math.cos(t * 13 + u.ph) * .08); f.rotation.z = Math.sin(t * 7 + u.ph) * .08; f.rotation.x = Math.cos(t * 6 + u.ph * 1.7) * .08; f.rotation.y = t * 2 + u.ph; }
        halo.material.opacity = .36 + Math.sin(t * 19) * .05 + Math.sin(t * 8) * .04; l.intensity = (o.light ?? 9) * (.85 + Math.sin(t * 21) * .1 + Math.sin(t * 9) * .08);
        const P = em.geometry.attributes.position; for (let i = 0; i < 24; i++) { const k = (t * .55 + i / 24) % 1, a = i * 2.4; P.setXYZ(i, Math.cos(a) * (.1 + k * .18) + Math.sin(t * 3 + i) * .04, .3 + k * 1.3, Math.sin(a) * (.1 + k * .18)); } P.needsUpdate = true; em.material.opacity = .9; });
    } else g.add(cy(.3, .3, .03, '#2b2b2b', 0, 0, 0, 10));
    return g;
  },
  stump: (o = {}) => { const h = o.h || .45; const g = new THREE.Group(); g.add(gm(vtint(new THREE.CylinderGeometry(.26, .33, h, 10).translate(0, h / 2, 0), { dark: .3, seed: 3 }), barkM())); g.add(gm(merge([colV(new THREE.CylinderGeometry(.25, .25, .02, 10).translate(0, h + .005, 0), '#d6ad78'), colV(new THREE.CylinderGeometry(.16, .16, .022, 10).translate(0, h + .006, 0), '#bf935a'), colV(new THREE.CylinderGeometry(.07, .07, .024, 10).translate(0, h + .007, 0), '#d6ad78')]), mat(null, { vc: true }))); return g; },
  plank: (o = {}) => { const g = vtint(new THREE.BoxGeometry(o.len || 1.6, .045, o.w || .2).translate(0, .0225, 0), { dark: .1, seed: 2 }); return gm(g, mat('wood', { tint: '#d8b080' })); },
  pole: (o = {}) => gm(vtint(new THREE.CylinderGeometry(.05, .06, o.h || 2, 7).translate(0, (o.h || 2) / 2, 0), { dark: .25, seed: 4 }), barkM()),
  logs: (o = {}) => { const g = new THREE.Group(); const n = o.n || 6; let k = 0; for (let row = 0; row < 3 && k < n; row++) for (let i = 0; i < 3 - row && k < n; i++, k++) { const l = logY(.1 + (k % 3) * .006, 1.3 - (k % 2) * .08); l.position.set((k % 2) * .05, row * .17, (i - (2 - row) / 2) * .21); g.add(l); } return g; },
  leanto: (o = {}) => {
    const g = new THREE.Group(), part = o.part || 'both', w = o.w || 2.4, d = o.d || 1.8, h = o.h || 1.7;
    if (part !== 'roof') {
      [[-w / 2, -d / 2], [w / 2, -d / 2]].forEach(([x, z]) => { const p = gm(vtint(new THREE.CylinderGeometry(.05, .06, h, 7).translate(x, h / 2, z), { dark: .25, seed: 3 }), barkM()); g.add(p); });
      [[-w / 2, d / 2], [w / 2, d / 2]].forEach(([x, z]) => { const p = gm(vtint(new THREE.CylinderGeometry(.05, .06, h * .45, 7).translate(x, h * .225, z), { dark: .25, seed: 4 }), barkM()); g.add(p); });
      const rid = gm(vtint(new THREE.CylinderGeometry(.05, .05, w + .2, 7), { dark: .2, seed: 5 }), barkM()); rid.rotation.z = Math.PI / 2; rid.position.set(0, h, -d / 2); g.add(rid);
      const low = gm(vtint(new THREE.CylinderGeometry(.04, .04, w + .2, 7), { dark: .2, seed: 6 }), barkM()); low.rotation.z = Math.PI / 2; low.position.set(0, h * .45, d / 2); g.add(low);
    }
    if (part !== 'poles') {
      const L = Math.hypot(d, h * .55), a = Math.atan2(h * .55, d); const n = 8;
      for (let i = 0; i < n; i++) { const pl = gm(vtint(new THREE.BoxGeometry(w / n * .98, .06, L), { dark: .25, jit: .08, seed: i + 1 }), mat('thatch', { tint: i % 2 ? '#c6e08a' : '#dff0a8', repeat: [1, 2] })); pl.position.set(-w / 2 + (i + .5) * w / n, h * .72, 0); pl.rotation.x = a; pl.position.z = 0; g.add(pl); }
    }
    return g;
  },
  raft: (o = {}) => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const l = logY(.09, 1.8); l.rotation.y = Math.PI / 2; l.position.set((i - 2.5) * .2, 0, 0); g.add(l); } for (const z of [.4, -.4]) g.add(gm(vtint(new THREE.BoxGeometry(1.3, .04, .15).translate(0, .22, z), { dark: .1 }), mat('wood'))); return g; },
  sack: (o = {}) => { const c = o.color || '#d2b27a'; const body = lump(new THREE.IcosahedronGeometry(.3, 2), { amp: .2, seed: 6, f: 2 }); body.scale(1.05, 1.05, .9); const P = body.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < -.24) P.setY(i, -.24); body.computeVertexNormals(); body.translate(0, .24, 0); vtint(body, { c, dark: .35, jit: .04, seed: 5 });
    const neck = vtint(new THREE.CylinderGeometry(.06, .12, .18, 7, 1, true).translate(0, .62, 0), { c, dark: .2 }), frill = vtint(new THREE.CylinderGeometry(.13, .06, .1, 7, 1, true).translate(0, .76, 0), { c, dark: .15 }), rope = colV(new THREE.TorusGeometry(.072, .016, 4, 8).rotateX(Math.PI / 2).translate(0, .69, 0), '#6a4a2a'); const g = new THREE.Group();
    g.add(gm(merge([body, neck, frill]), mat('cloth', { repeat: [2, 2], side: true })), gm(rope, mat(null, { vc: true }))); return g; },
  pot: (o = {}) => { const g = new THREE.Group(); const pts = [[.17, 0], [.24, .06], [.27, .17], [.26, .3]].map(([r, y]) => new THREE.Vector2(r, y)); const body = vtint(new THREE.LatheGeometry(pts, 12).toNonIndexed(), { c: '#4a4e57', dark: .35, jit: .03, seed: 2 }); g.add(gm(body, mat(null, { vc: true, side: true })));
    g.add(gm(colV(new THREE.TorusGeometry(.265, .02, 4, 14).rotateX(Math.PI / 2).translate(0, .3, 0), '#8a909a'), mat(null, { vc: true })), gm(colV(new THREE.TorusGeometry(.28, .014, 4, 10, Math.PI).translate(0, .3, 0), '#2e3036'), mat(null, { vc: true })));
    g.add(gm(colV(new THREE.CylinderGeometry(.245, .245, .02, 12).translate(0, .27, 0), '#58b4ff'), mat(null, { vc: true }))); return g; },
};
