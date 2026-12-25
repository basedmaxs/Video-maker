import { THREE, M, bx, cy, cn, sp, ball, grp, mesh, rng, shade, rad, surface, animate, pl, lathe } from './pu.js';
const G = ['#4f9a3a', '#5fae45', '#3f8a35', '#6bbd4c'];
export const NATURE = {
  tree: (o = {}) => { const h = o.h || 4, r = rng(o.seed || 1), c = o.color || r.pick(G); const g = grp(cy(.18, .26, h * .45, '#7a5232', 0, 0, 0, 7));
    g.add(sp(h * .3, c, 0, h * .62, 0), sp(h * .22, shade(c, .1), h * .12, h * .88, h * .05), sp(h * .2, shade(c, -.08), -h * .14, h * .5, h * .08)); return g; },
  pine: (o = {}) => { const h = o.h || 6, snow = o.snow, c = snow ? '#5d8a74' : '#2f7a4a'; const g = grp(cy(.14, .2, h * .22, '#6a4528', 0, 0, 0, 6));
    for (let i = 0; i < 4; i++) { g.add(cn(h * (.26 - i * .045), h * .34, c, 0, h * (.16 + i * .2), 0, 7)); if (snow) g.add(cn(h * (.2 - i * .04), h * .13, '#f5faff', 0, h * (.33 + i * .2), 0, 7)); } return g; },
  palm: (o = {}) => { const h = o.h || 5; const g = new THREE.Group(); let x = 0, y = 0;
    for (let i = 0; i < 6; i++) { const s = cy(.15 - i * .01, .17 - i * .01, h / 6, '#a07548', x, y, 0, 6); s.rotation.z = -.05 * i; g.add(s); x += Math.sin(.05 * i) * h / 6 * .9; y += h / 6 * .98; }
    for (let i = 0; i < 7; i++) { const l = cn(.35, 2.2, '#3fa34d', x, y, 0, 4); l.scale.z = .25; const a = i / 7 * Math.PI * 2; l.position.set(x + Math.cos(a) * .9, y + .1, Math.sin(a) * .9); l.rotation.set(Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3); g.add(l); }
    g.add(ball(.2, '#6b4a2a', x + .1, y - .1, .1), ball(.2, '#6b4a2a', x - .12, y - .1, -.05)); return g; },
  bush: (o = {}) => { const c = o.color || '#4a9a3c'; return grp(sp(.7, c, 0, .5, 0), sp(.5, shade(c, .12), .6, .38, .2), sp(.45, shade(c, -.08), -.55, .35, -.1)); },
  rock: (o = {}) => { const s = o.s || 1, c = o.color || '#8e949e'; const m = sp(s, c, 0, s * .45, 0, { flat: true }, 0); m.scale.set(1.3, .8, 1); m.rotation.set(.3, o.seed || 1, .2); return grp(m); },
  flowers: (o = {}) => { const r = rng(o.seed || 2), g = new THREE.Group(); const cols = o.colors || ['#ff5a7a', '#ffd23f', '#ffffff', '#b46bff', '#ff9a3c'];
    for (let i = 0; i < (o.n || 24); i++) { const x = r.range(-1.2, 1.2), z = r.range(-1.2, 1.2); g.add(cy(.015, .015, .3, '#3f8a35', x, 0, z, 4)); g.add(ball(.07, r.pick(cols), x, .32, z)); } return g; },
  haystack: () => grp(cy(1.2, 1.3, 1.6, '#d9b24a', 0, 0, 0, 12), cn(1.35, 1.1, '#c9a23c', 0, 1.6, 0, 12)),
  cactus: (o = {}) => { const g = grp(cy(.3, .32, 2.2, '#3e9b55', 0, 0, 0, 8), sp(.3, '#3e9b55', 0, 2.2, 0)); const a = cy(.16, .16, .8, '#3e9b55', .5, 1.0, 0, 8); g.add(a, cy(.16, .16, .6, '#3e9b55', .5, 1.2, 0, 8).translateX(.0)); return g; },
  mountain: (o = {}) => { const h = o.h || 30, w = o.w || 40; const g = grp(cn(w / 2, h, o.color || '#7d8aa3', 0, 0, 0, 6, { flat: true })); g.add(cn(w / 2 * .38, h * .36, '#ffffff', 0, h * .64, 0, 6, { flat: true })); return g; },
  hill: (o = {}) => { const s = o.s || 12; const m = sp(s, o.color || '#5e9a45', 0, 0, 0, { flat: true }, 1); m.scale.y = .35; return grp(m); },
  cloudProp: (o = {}) => { const g = new THREE.Group(); const c = o.color || '#ffffff'; [[0, 0, 0, 1.6], [1.5, -.2, .3, 1.2], [-1.5, -.2, -.2, 1.3], [.4, .7, 0, 1.2]].forEach(([x, y, z, r]) => g.add(sp(r, M(c, { flat: true }), x, y, z, null, 1))); return g; },
  tufts: (o = {}) => { const r = rng(o.seed || 4), n = o.n || 600, area = o.area || [-30, -30, 30, 30]; const geo = new THREE.ConeGeometry(.045, .3, 4); const im = new THREE.InstancedMesh(geo, M('#ffffff'), n);
    const d = new THREE.Object3D(); const col = new THREE.Color(); const base = o.color || '#5fae45';
    for (let i = 0; i < n; i++) { d.position.set(r.range(area[0], area[2]), .12, r.range(area[1], area[3])); d.rotation.set(r.range(-.2, .2), r() * 6, r.range(-.2, .2)); d.scale.setScalar(r.range(.7, 1.6)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); col.set(shade(base, r.range(-.2, .15))); im.setColorAt(i, col); }
    return im; },
  sea: (o = {}) => { const S = o.size || 400; const geo = new THREE.PlaneGeometry(S, S, 64, 64); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: surface('water', [S / 14, S / 14]), roughness: .28, metalness: .05, color: o.color || '#ffffff', transparent: !!o.alpha, opacity: o.alpha || 1 });
    const m = mesh(geo, mat); m.castShadow = false; const p0 = geo.attributes.position.array.slice();
    return animate(grp(m), (t) => { const p = geo.attributes.position.array; for (let i = 0; i < p.length; i += 3) { const x = p0[i], z = p0[i + 2]; p[i + 1] = Math.sin(x * .18 + t * 1.6) * .22 + Math.cos(z * .15 + t * 1.2) * .2; } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); m.material.map.offset.set(t * .01, t * .006); }); },
  pond: (o = {}) => { const r = o.r || 3; const m = cy(r, r, .06, o.color || '#2aa5cf', 0, .02, 0, 24); m.material = new THREE.MeshStandardMaterial({ color: o.color || '#2aa5cf', roughness: .2, metalness: .1 }); const rim = new THREE.Mesh(new THREE.RingGeometry(r * .98, r + .45, 24, 1), M('#8a8f98', { side: true })); rim.rotation.x = -Math.PI / 2; rim.position.y = .045; m.position.y = .025; m.scale.set(1, .5, 1); return grp(m, rim); },
  coral: (o = {}) => { const r = rng(o.seed || 5), g = new THREE.Group(); const cols = ['#ff6f91', '#ff9a3c', '#c36bff', '#ffd23f']; for (let i = 0; i < 7; i++) { const c = cn(.12 + r() * .1, 1 + r() * 1.2, r.pick(cols), r.range(-.9, .9), 0, r.range(-.9, .9), 5); c.rotation.set(r.range(-.3, .3), 0, r.range(-.3, .3)); g.add(c); } return g; },
  seaweed: (o = {}) => { const r = rng(o.seed || 6), g = new THREE.Group(); for (let i = 0; i < 6; i++) { const c = cy(.04, .09, 2.2 + r() * 1.5, '#2fae6a', r.range(-.7, .7), 0, r.range(-.7, .7), 5); c.rotation.z = r.range(-.2, .2); g.add(c); } return animate(g, (t) => g.children.forEach((c, i) => c.rotation.z = Math.sin(t * 1.5 + i) * .15)); },
};
