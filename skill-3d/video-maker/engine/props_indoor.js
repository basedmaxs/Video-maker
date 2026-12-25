import { THREE, M, bx, cy, cn, sp, ball, grp, mesh, rng, shade, rad, surface, animate, pl, prism, signMesh, glow, canvasTex, textTex, rbx, lathe } from './pu.js';

const mat = (kind, rep) => new THREE.MeshLambertMaterial({ map: surface(kind, rep) });
export const INDOOR = {
  // ruangan terbuka di sisi depan (+z). pusat lantai di (0,0,0)
  room: (o = {}) => { const w = o.w || 8, d = o.d || 7, h = o.h || 3.2, wall = o.wall || '#e8d6b4', fl = o.floor || 'wood'; const g = new THREE.Group();
    const f = mesh(new THREE.PlaneGeometry(w, d), mat(fl, [w / 2.5, d / 2.5]), 0, 0, 0); f.rotation.x = -Math.PI / 2; f.castShadow = false; g.add(f);
    const wm = M(wall, { side: true });
    g.add(bx(w, h, .15, wall, 0, 0, -d / 2), bx(.15, h, d, wall, -w / 2, 0, 0), bx(.15, h, d, shade(wall, -.04), w / 2, 0, 0));
    g.add(bx(w, .14, .06, shade(wall, -.3), 0, 0, -d / 2 + .1), bx(.06, .14, d, shade(wall, -.3), -w / 2 + .1, 0, 0), bx(.06, .14, d, shade(wall, -.3), w / 2 - .1, 0, 0));
    if (o.ceiling) g.add(bx(w, .15, d, shade(wall, .08), 0, h, 0)); g.userData.size = [w, d, h]; return g; },
  table: (o = {}) => { const w = o.w || 2.2, d = o.d || 1.1, h = o.h || .78, c = o.color || '#a9703a'; const g = grp(bx(w, .08, d, c, 0, h - .08, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(.1, h - .08, .1, shade(c, -.2), sx * (w / 2 - .12), 0, sz * (d / 2 - .12))); return g; },
  chair: (o = {}) => { const c = o.color || '#b3824a'; const g = grp(bx(.5, .06, .5, c, 0, .46, 0), bx(.5, .6, .06, c, 0, .5, -.22)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(.06, .46, .06, shade(c, -.2), sx * .2, 0, sz * .2)); return g; },
  stool: (o = {}) => grp(cy(.25, .25, .07, o.color || '#b3824a', 0, .55, 0, 12), cy(.04, .04, .55, '#555', 0, 0, 0, 6), cy(.22, .22, .04, '#555', 0, 0, 0, 10)),
  desk: (o = {}) => { const g = INDOOR.table({ w: 1.8, d: .8, h: .76, color: o.color || '#8a6a4a' }); g.add(bx(.55, .35, .04, '#1c2230', 0, .86, -.15), bx(.5, .3, .02, M('#59b8ff', { glow: true }), 0, .88, -.12), bx(.1, .12, .08, '#333', 0, .78, -.15), bx(.5, .02, .18, '#2a2e38', 0, .78, .15)); return g; },
  sofa: (o = {}) => { const c = o.color || '#c0453a'; return grp(bx(2.2, .45, .95, c, 0, .0, 0), bx(2.2, .55, .22, c, 0, .4, -.38), bx(.25, .35, .9, shade(c, -.1), -1.12, .0, 0).translateY(.2), bx(.25, .35, .9, shade(c, -.1), 1.12, .0, 0).translateY(.2), bx(.9, .2, .8, shade(c, .12), -.5, .45, .05), bx(.9, .2, .8, shade(c, .12), .5, .45, .05)); },
  bed: (o = {}) => { const g = grp(bx(1.6, .35, 2.1, '#7a5230', 0, 0, 0), bx(1.5, .22, 2.0, '#f4f4f6', 0, .35, 0), bx(1.52, .12, 1.3, o.color || '#4a7bd8', 0, .5, .35), bx(1.6, .9, .1, '#7a5230', 0, 0, -1.05), bx(.6, .12, .35, '#fff', -.35, .56, -.7), bx(.6, .12, .35, '#fff', .35, .56, -.7)); return g; },
  shelf: (o = {}) => { const w = o.w || 1.6, h = o.h || 2, g = grp(bx(w, h, .35, '#8a6a4a', 0, 0, 0)); const r = rng(o.seed || 4); const cols = ['#d8352a', '#2a5db0', '#e8b92a', '#3fa35a', '#8a4bbf', '#ff8a1f'];
    for (let s = 0; s < 4; s++) { g.add(bx(w - .1, .04, .34, '#6a4a2a', 0, .1 + s * h / 4, .02)); let x = -w / 2 + .12; while (x < w / 2 - .15) { const bw = r.range(.05, .1), bh = r.range(.22, .36); g.add(bx(bw, bh, .22, r.pick(cols), x, .14 + s * h / 4, .05)); x += bw + .01; } } return g; },
  lamp: (o = {}) => grp(cy(.14, .16, .04, '#333', 0, 0, 0, 10), cy(.02, .02, 1.3, '#555', 0, 0, 0, 5), cn(.25, .3, M('#fff2c8', { side: true }), 0, 1.25, 0, 12), ball(.08, M('#fff2b0', { glow: true }), 0, 1.3, 0)),
  tv: (o = {}) => { const w = o.w || 1.4, h = w * .56; const g = grp(bx(w + .08, h + .08, .06, '#16181e', 0, 0, 0)); const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: o.color || '#4de1ff', toneMapped: false })); s.position.set(0, h / 2 + .0, .04); g.children[0].position.y = h / 2; g.add(s); g.userData.screen = s; return g; },
  fridge: (o = {}) => grp(bx(.9, 1.9, .8, o.color || '#e6eaf0', 0, 0, 0), bx(.04, .5, .04, '#999', .35, 1.1, .42), bx(.04, .4, .04, '#999', .35, .4, .42), bx(.88, .02, .02, '#aab', 0, 1.25, .41)),
  counter: (o = {}) => { const w = o.w || 3; return grp(bx(w, .9, .75, o.color || '#9a6a3a', 0, 0, 0), bx(w + .1, .08, .85, '#e9e4d8', 0, .9, 0)); },
  register: () => grp(bx(.55, .22, .45, '#d8d4c8', 0, 0, 0), bx(.45, .22, .08, '#b9b5a8', 0, .22, -.15).translateY(.0), bx(.4, .02, .26, '#2a2e38', 0, .44, .05), bx(.5, .15, .03, '#2a2e38', 0, .3, .22), bx(.5, .25, .06, '#1c2230', 0, .35, -.12), bx(.4, .16, .02, M('#9dffb0', { glow: true }), 0, .39, -.085)),
  door: (o = {}) => grp(bx(1.1, 2.1, .1, o.color || '#8a4b2a', 0, 0, 0), bx(1.3, .1, .14, '#f4f0e6', 0, 2.1, 0), ball(.05, '#ffd23f', .4, 1.0, .08)),
  window: (o = {}) => { const w = o.w || 1.4, h = o.h || 1.3; const g = grp(bx(w + .2, h + .2, .12, '#f4f0e6', 0, 0, 0), bx(w, h, .14, M(o.night ? '#16224a' : '#9fd8ff', { glow: !o.night }), 0, .1, 0)); g.add(bx(.06, h, .16, '#f4f0e6', 0, .1, 0), bx(w, .06, .16, '#f4f0e6', 0, h / 2 + .07, 0)); return g; },
  curtain: (o = {}) => grp(bx(.5, 1.9, .1, o.color || '#a62a3a', -.8, 0, 0), bx(.5, 1.9, .1, o.color || '#a62a3a', .8, 0, 0)),
  rug: (o = {}) => { const w = o.w || 3, d = o.d || 2; const m = bx(w, .02, d, o.color || '#c0453a', 0, 0, 0); m.castShadow = false; return grp(m, bx(w - .4, .025, d - .4, shade(o.color || '#c0453a', .2), 0, 0, 0)); },
  plant: (o = {}) => grp(cy(.2, .15, .35, '#b5653a', 0, 0, 0, 10), sp(.3, '#3f9a4a', 0, .6, 0), sp(.22, '#58b85a', .15, .85, .05), sp(.2, '#2f8a3f', -.15, .75, -.05)),
  frame: (o = {}) => { const w = o.w || .8, h = o.h || .6; const g = grp(bx(w + .08, h + .08, .05, '#6a4a2a', 0, 0, 0)); g.children[0].position.y = h / 2; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: o.color || '#ffd21e' })); m.position.set(0, h / 2, .03); g.add(m); if (o.duck) { g.add(ball(.14, '#ffd21e', 0, h / 2, .06), ball(.08, '#ffd21e', .1, h / 2 + .14, .06), bx(.07, .03, .02, '#ff8a1f', .2, h / 2 + .14, .07)); } return g; },
  outlet: () => { const g = grp(bx(.14, .22, .02, '#e8e4da', 0, 0, 0), bx(.16, .24, .015, '#2a5db0', 0, -.01, -.005)); for (const y of [.05, .16]) { g.add(bx(.012, .03, .005, '#222', -.025, y, .015), bx(.012, .03, .005, '#222', .025, y, .015), ball(.012, '#222', 0, y - .015, .015)); } return g; },
  whiteboard: (o = {}) => { const g = grp(bx(2.4, 1.3, .06, '#f8f8fa', 0, 0, 0), bx(2.5, .06, .08, '#888', 0, 0, 0), bx(2.5, .06, .08, '#888', 0, 1.3, 0)); return g; },
  bookstack: () => grp(bx(.3, .06, .22, '#d8352a', 0, 0, 0), bx(.28, .05, .2, '#2a5db0', .01, .06, 0), bx(.3, .06, .22, '#3fa35a', -.01, .11, 0)),
  stairs: (o = {}) => { const g = new THREE.Group(); for (let i = 0; i < (o.n || 8); i++) g.add(bx(1.4, .18, .3, '#c9a36a', 0, i * .18, -i * .3)); return g; },
  ladder: (o = {}) => { const h = o.h || 3, g = grp(bx(.06, h, .06, '#c9a36a', -.3, 0, 0), bx(.06, h, .06, '#c9a36a', .3, 0, 0)); for (let i = 1; i < h / .3; i++) g.add(bx(.6, .04, .04, '#c9a36a', 0, i * .3, 0)); return g; },
  floorlamp: () => INDOOR.lamp(),
  vent: () => grp(bx(.6, .4, .06, '#aab0bb', 0, 0, 0), ...Array.from({ length: 5 }, (_, i) => bx(.5, .02, .03, '#6a707c', 0, .06 + i * .07, .04))),
  hole: (o = {}) => { const r = o.r || .5; const m = cy(r, r, .02, '#0a0a0e', 0, 0, 0, 20); m.castShadow = false; return grp(m); },
  tent: (o = {}) => grp(prism(3, 2, 3, o.color || '#e8e8ee', 0, 0, 0), prism(3.05, 2.05, .1, o.stripe || '#d8352a', 0, 0, 1.5)),
  podium: () => grp(bx(1.2, 1.2, .7, '#7a5230', 0, 0, 0), bx(1.3, .08, .8, '#5a3a22', 0, 1.2, 0)),
  tree_indoor: () => INDOOR.plant(),
};
