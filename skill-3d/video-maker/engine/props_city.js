import { THREE, M, bx, cy, cn, sp, ball, grp, mesh, rng, shade, rad, surface, animate, pl, prism, windowsTex, signMesh, glow, canvasTex, textTex, rbx } from './pu.js';
const wtc = new Map();
const wtex = (cols, rows, o) => { const k = cols + 'x' + rows + JSON.stringify(o); if (!wtc.has(k)) wtc.set(k, windowsTex(cols, rows, o)); return wtc.get(k); };

export const CITY = {
  building: (o = {}) => { const w = o.w || 8, h = o.h || 18, d = o.d || 8, wall = o.wall || '#9aa3b5';
    const rows = Math.max(1, Math.round(h / 3.2)), cw = Math.max(1, Math.round(w / 2.4)), cd = Math.max(1, Math.round(d / 2.4));
    const mx = M(wtex(cd, rows, { wall, seed: 3, litRate: o.lit ?? .35, lit: o.litColor || '#ffd98a' }) ? '#ffffff' : '#fff'); // placeholder
    const matX = new THREE.MeshLambertMaterial({ map: wtex(cd, rows, { wall, seed: 3, litRate: o.lit ?? .35, lit: o.litColor || '#ffd98a' }) });
    const matZ = new THREE.MeshLambertMaterial({ map: wtex(cw, rows, { wall, seed: 5, litRate: o.lit ?? .35, lit: o.litColor || '#ffd98a' }) });
    const roof = M(shade(wall, -.25));
    const m = mesh(new THREE.BoxGeometry(w, h, d), [matX, matX, roof, roof, matZ, matZ], 0, h / 2, 0); const g = grp(m);
    g.add(bx(w + .3, .35, d + .3, shade(wall, -.35), 0, h, 0));
    const r = rng(o.seed || 9); if (h > 8) { g.add(bx(1.6, 1.0, 1.6, '#c8ccd4', r.range(-w / 4, w / 4), h + .35, r.range(-d / 4, d / 4)), cy(.9, .9, 1.4, '#8a6a4a', w / 4, h + .35, -d / 4, 8)); }
    if (o.antenna) g.add(cy(.06, .06, 4, '#444', 0, h, 0, 5), ball(.14, '#ff3030', 0, h + 4, 0, { glow: true }));
    return g; },
  house: (o = {}) => { const w = o.w || 7, d = o.d || 5.5, h = 3.2, wall = o.wall || '#e9d9b4', roof = o.roof || '#b5513a';
    const g = grp(bx(w, h, d, wall, 0, 0, 0), prism(d + .8, 2.1, w + .9, roof, 0, h, 0).rotateY(Math.PI / 2));
    const glass = (lit) => M(lit ? '#ffe28a' : '#7fb6e6', lit ? { glow: true } : {});
    for (const sx of [-1, 1]) { g.add(bx(1.2, 1.2, .12, '#ffffff', sx * 2.0, 1.2, d / 2 + .02), bx(.95, .95, .14, glass(o.lit), sx * 2.0, 1.32, d / 2 + .03)); }
    g.add(bx(1.1, 2.1, .14, '#8a4b2a', 0, 0, d / 2 + .03), ball(.07, '#ffd23f', .35, 1.0, d / 2 + .13));
    g.add(bx(.9, 1.2, .9, '#a8573c', w / 3, h + 1.0, -d / 5)); g.add(bx(w + .3, .12, 1.6, '#c8c0aa', 0, 0, d / 2 + .9)); return g; },
  shop: (o = {}) => { const w = o.w || 8, h = o.h || 5, d = o.d || 6, wall = o.wall || '#d9a066'; const g = grp(bx(w, h, d, wall, 0, 0, 0), bx(w + .3, .4, d + .3, shade(wall, -.3), 0, h, 0));
    g.add(bx(w - 1.4, 2.2, .1, '#9ad4f2', 0, .5, d / 2 + .03, { glow: false }));
    const aw = bx(w, .15, 1.6, o.awning || '#d8392f', 0, 3.1, d / 2 + .8); aw.rotation.x = .28; g.add(aw);
    for (let i = 0; i < 8; i++) { const s = bx(w / 16, .16, 1.6, '#ffffff', -w / 2 + w / 16 + i * w / 8, 3.1, d / 2 + .8); s.rotation.x = .28; g.add(s); }
    const sg = signMesh(o.sign || 'SHOP', w * .7, 1, { bg: o.signBg || '#ffffff', fg: o.signFg || '#c0302a', font: '700 60px Silkscreen' }); sg.position.set(0, h - .65, d / 2 + .12); g.add(sg);
    g.add(bx(1.3, 2.3, .12, '#5a3b2a', w / 2 - 1.1, 0, d / 2 + .04)); return g; },
  columns: (o = {}) => { const w = o.w || 16, d = o.d || 8, h = o.h || 7; const g = grp(bx(w + 2, .5, d + 2, '#cfc9b8', 0, 0, 0), bx(w + 1, .4, d + 1, '#d9d3c2', 0, .5, 0), bx(w, h, d, '#e8e2cf', 0, .9, -d * .1));
    for (let i = 0; i < 6; i++) g.add(cy(.45, .5, h, '#f4f0e3', -w / 2 + .9 + i * (w - 1.8) / 5, .9, d / 2 - .4, 12));
    g.add(bx(w + .6, 1.0, d * .9, '#dad4c2', 0, h + .9, -d * .05), prism(w + 1, 2.2, d * .95, '#e8e2cf', 0, h + 1.9, -d * .05));
    const sg = signMesh(o.sign || 'GOV', w * .5, 1.5, { bg: '#e8e2cf', fg: '#1d2f6b', font: '700 80px Silkscreen' }); sg.position.set(0, h + .85 + .15, d / 2 + .3 - d * .05); g.add(sg);
    const pole = cy(.07, .07, 6, '#cfd3da', w / 2 - .5, h + 1, -d * .1, 6); g.add(pole);
    const flag = bx(2, 1.2, .04, o.flag || '#c32f3a', w / 2 + .5, h + 5, -d * .1); g.add(flag); animate(flag, (t) => { flag.rotation.y = Math.sin(t * 3) * .12; }); return g; },
  tower: (o = {}) => { const h = o.h || 22, g = new THREE.Group(); for (let i = 0; i < 5; i++) { const y = i * h / 5, r0 = 1.1 * (1 - i / 6) + .25, r1 = 1.1 * (1 - (i + 1) / 6) + .25; const s = cy(r1, r0, h / 5, '#d9dde4', 0, y, 0, 4, { flat: true }); s.rotation.y = Math.PI / 4; g.add(s);
      const br = cy(.07, .07, h / 5 * 1.1, '#e8454b', 0, y, 0, 4); br.rotation.z = .4; br.position.x = r0 * .5; g.add(br); const br2 = br.clone(); br2.rotation.z = -.4; br2.position.x = -r0 * .5; g.add(br2); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const p = bx(.5, 2.2, .18, '#f3f3f6', Math.cos(a) * .6, h - 2.5, Math.sin(a) * .6); p.rotation.y = -a + Math.PI / 2; g.add(p); }
    const beacon = ball(.25, '#ff2a2a', 0, h + .3, 0, { glow: true }); g.add(beacon, cy(.05, .05, 1, '#444', 0, h, 0, 5)); animate(g, (t) => { beacon.visible = Math.sin(t * 5) > -.2; }); return g; },
  dish: (o = {}) => { const g = grp(cy(.12, .16, 1.7, '#777', 0, 0, 0, 6)); const dd = new THREE.Group(); dd.position.set(0, 1.75, 0); dd.rotation.x = -.9; const d = mesh(new THREE.SphereGeometry(1.2, 18, 8, 0, Math.PI * 2, 0, Math.PI * .35), M('#f4f6fa', { side: true }), 0, -1.1, 0); const arm = cy(.04, .04, 1.1, '#999', 0, 0, 0, 5); dd.add(d, arm, ball(.1, '#555', 0, 1.1, 0)); g.add(dd, bx(.3, .12, .3, '#666', 0, 1.65, 0)); return g; },
  datacenter: (o = {}) => { const g = grp(bx(24, 9, 16, '#aeb6c6', 0, 0, 0), bx(24.4, .5, 16.4, '#6d7587', 0, 9, 0));
    for (let i = 0; i < 6; i++) g.add(cy(1.1, 1.1, .5, '#59606f', -9 + i * 3.6, 9.5, 3, 14), cy(.9, .9, .1, '#2a2e38', -9 + i * 3.6, 10, 3, 14));
    for (let i = 0; i < 12; i++) g.add(bx(.7, 5, .12, '#8c95a8', -10.5 + i * 1.9, 1.5, 8.05));
    const sg = signMesh(o.sign || 'DATA CENTER', 12, 1.4, { bg: '#121826', fg: '#4de1ff', glow: true, font: '700 70px Silkscreen' }); sg.position.set(0, 7.3, 8.1); g.add(sg); return g; },
  rack: (o = {}) => { const g = grp(bx(1, 2.2, .9, '#39446a', 0, 0, 0)); const r = rng(o.seed || 1); const leds = [];
    for (let i = 0; i < 12; i++) { g.add(bx(.86, .1, .02, '#1d2540', 0, .15 + i * .17, .46));
      for (let k = 0; k < 4; k++) { const c = ['#38ff7a', '#38ff7a', '#4de1ff', '#ffb347'][k]; const l = bx(.05, .04, .03, M(c, { glow: true }), -.3 + k * .07, .18 + i * .17, .48); leds.push(l); g.add(l); } }
    return animate(g, (t) => leds.forEach((l, i) => { l.visible = ((Math.floor(t * (3 + (i % 5)) + i * 3) * 7 + i) % 5) > 0; })); },
  lamppost: (o = {}) => { const h = o.h || 5.2; return grp(cy(.07, .1, h, '#3a3f4a', 0, 0, 0, 6), bx(.9, .08, .08, '#3a3f4a', .4, h, 0), bx(.4, .12, .3, '#2f343e', .8, h - .08, 0), bx(.3, .05, .2, M('#fff2b0', { glow: true }), .8, h - .14, 0)); },
  trafficlight: () => { const g = grp(cy(.07, .09, 4.5, '#3a3f4a', 0, 0, 0, 6), bx(.4, 1.1, .35, '#23262e', 0, 4.1, 0)); g.add(ball(.12, '#ff3b30', 0, 4.75, .2, { glow: true }), ball(.12, '#5a4a10', 0, 4.4, .2), ball(.12, '#0f4a22', 0, 4.05, .2)); return g; },
  hydrant: () => grp(cy(.18, .2, .7, '#d8352a', 0, 0, 0, 8), cy(.22, .22, .08, '#b0291f', 0, .55, 0, 8), ball(.17, '#d8352a', 0, .8, 0), bx(.5, .12, .12, '#d8352a', 0, .42, 0)),
  mailbox: (o = {}) => { const g = grp(bx(.12, 1.1, .12, '#555c68', 0, 0, 0), bx(.8, .9, .6, o.color || '#2a5db0', 0, 1.0, 0)); const dm = mesh(new THREE.CylinderGeometry(.3, .3, .8, 12, 1, false, 0, Math.PI), M(o.color || '#2a5db0'), 0, 1.9, 0); dm.rotation.z = Math.PI / 2; dm.rotation.y = Math.PI / 2; g.add(dm);
    g.add(bx(.5, .06, .02, '#fff', 0, 1.35, .31), bx(.5, .08, .04, '#d8352a', .4, 1.2, .0)); return g; },
  bench: () => grp(bx(2, .1, .6, '#9a6a3a', 0, .55, 0), bx(2, .5, .08, '#9a6a3a', 0, .8, -.3), bx(.1, .55, .6, '#444', -.9, 0, 0), bx(.1, .55, .6, '#444', .9, 0, 0)),
  fence: (o = {}) => { const n = o.n || 6; const g = new THREE.Group(); for (let i = 0; i < n; i++) g.add(bx(.12, 1.2, .08, o.color || '#f2ede0', i * .5, 0, 0)); g.add(bx(n * .5, .1, .06, o.color || '#f2ede0', (n - 1) * .25, .35, .05), bx(n * .5, .1, .06, o.color || '#f2ede0', (n - 1) * .25, .85, .05)); return g; },
  fuelpump: () => { const g = grp(bx(.9, 1.7, .6, '#d8352a', 0, 0, 0), bx(.7, .45, .05, '#1d2230', 0, 1.0, .31), bx(.8, .12, .66, '#fff', 0, 1.68, 0)); g.add(bx(.28, .5, .22, '#2b2f3a', .55, .5, 0)); return g; },
  trafficcone: () => grp(cn(.22, .65, '#ff7a1a', 0, .05, 0, 10), cy(.3, .3, .06, '#2b2f3a', 0, 0, 0, 4), cy(.14, .15, .12, '#fff', 0, .3, 0, 10)),
  stopsign: (o = {}) => { const g = grp(cy(.05, .05, 2.4, '#8a8f98', 0, 0, 0, 6)); const oct = cy(.5, .5, .06, '#d8352a', 0, 2.1, 0, 8); oct.rotation.x = Math.PI / 2; oct.rotation.y = Math.PI / 8; g.add(oct); const t = signMesh(o.text || 'STOP', .8, .34, { bg: null, fg: '#fff', font: '700 60px Silkscreen' }); t.material.transparent = true; t.position.set(0, 2.1, .04); g.add(t); return g; },
  billboard: (o = {}) => { const w = o.w || 6, h = o.h || 3; const g = grp(cy(.15, .2, 5, '#4a4f5a', -w / 3, 0, 0, 6), cy(.15, .2, 5, '#4a4f5a', w / 3, 0, 0, 6), bx(w + .3, h + .3, .2, '#2a2e38', 0, 5, 0));
    const s = signMesh(o.text || 'HELLO', w, h, { bg: o.bg || '#101522', fg: o.fg || '#ffb347', glow: true, font: '700 90px Silkscreen' }); s.position.set(0, 5 + h / 2, .12); g.add(s); return g; },
  busstop: () => grp(bx(.12, 2.5, .12, '#555', -1.1, 0, 0), bx(.12, 2.5, .12, '#555', 1.1, 0, 0), bx(2.5, .12, 1.2, '#2a5db0', 0, 2.5, 0), bx(2.2, 1.6, .06, '#bfe6f5', 0, .6, -.5), bx(1.8, .1, .5, '#8a8f98', 0, .5, -.2)),
  road: (o = {}) => { const len = o.len || 100, w = o.w || 9, g = new THREE.Group();
    const r = mesh(new THREE.PlaneGeometry(w, len), new THREE.MeshLambertMaterial({ map: surface('asphalt', [w / 4, len / 4]) }), 0, .02, 0); r.rotation.x = -Math.PI / 2; r.castShadow = false; g.add(r);
    for (let z = -len / 2 + 2; z < len / 2; z += 6) g.add(bx(.18, .02, 2.6, '#f2f2f2', 0, .03, z)); for (const sx of [-1, 1]) g.add(bx(.12, .02, len, '#f2f2f2', sx * (w / 2 - .5), .03, 0));
    if (o.walk !== false) for (const sx of [-1, 1]) { const sw = bx(3, .16, len, '#c2c5cb', sx * (w / 2 + 1.5), 0, 0); sw.material = new THREE.MeshLambertMaterial({ map: surface('concrete', [1, len / 3]) }); g.add(sw); g.add(bx(.18, .2, len, '#9ea2aa', sx * (w / 2 + .05), 0, 0)); }
    return g; },
  crosswalk: (o = {}) => { const g = new THREE.Group(); for (let i = 0; i < 9; i++) g.add(bx(.6, .02, 3, '#f4f4f4', -(o.w || 9) / 2 + .8 + i * ((o.w || 9) - 1.6) / 8, .04, 0)); return g; },
  car: (o = {}) => { const t = o.type || 'sedan', c = o.color || '#d8352a'; const g = new THREE.Group();
    const L = t === 'bus' ? 9 : t === 'truck' ? 6.5 : t === 'van' ? 4.8 : 4.3, W = t === 'bus' ? 2.5 : 1.9, H = t === 'bus' ? 2.9 : t === 'van' ? 2.0 : .75;
    g.add(bx(W, H, L, c, 0, .35, 0));
    const glassC = '#6fa6cf';
    if (t === 'sedan' || t === 'taxi' || t === 'police') { g.add(bx(W * .9, .7, L * .5, c, 0, 1.0, -.2), bx(W * .92, .5, L * .46, glassC, 0, 1.08, -.2, { shiny: true, rough: .15 }), bx(W * .94, .08, L * .5, shade(c, -.1), 0, 1.65, -.2)); }
    if (t === 'van') { g.add(bx(W * .96, .75, L * .3, glassC, 0, 1.5, L * .24, { shiny: true, rough: .15 })); g.add(bx(W, .2, L, shade(c, .1), 0, 2.35, 0)); }
    if (t === 'bus') { g.add(bx(W * 1.0, .9, L * .94, glassC, 0, 1.55, 0, { shiny: true, rough: .15 }), bx(W * 1.02, .12, L, shade(c, -.1), 0, 3.25, 0)); }
    if (t === 'truck') { g.add(bx(W, 1.2, 1.7, c, 0, 1.1, L / 2 - .9), bx(W * .96, .6, .1, glassC, 0, 1.5, L / 2 - .03), bx(W + .1, 2.4, L - 2.2, '#e9edf3', 0, .5, -1.1)); }
    const wheels = t === 'bus' ? [-3, 3] : t === 'truck' ? [-2.4, 2.2] : [-L * .3, L * .3];
    for (const z of wheels) for (const sx of [-1, 1]) { const w = cy(.4, .4, .3, '#1c1d22', sx * (W / 2 + .02), .0, z, 14); w.rotation.z = Math.PI / 2; w.position.y = .4; const hub = cy(.2, .2, .32, '#c9ced6', sx * (W / 2 + .02), 0, z, 8); hub.rotation.z = Math.PI / 2; hub.position.y = .4; g.add(w, hub); }
    for (const sx of [-1, 1]) { g.add(bx(.4, .18, .06, M('#fff6b0', { glow: true }), sx * W * .3, .75, L / 2 + .01), bx(.4, .16, .06, '#b01820', sx * W * .3, .75, -L / 2 - .01)); }
    if (t === 'taxi') g.add(bx(.7, .25, .3, '#ffd21e', 0, 1.65, -.2), bx(W, .12, .02, '#222', 0, .55, L / 2 + .005));
    if (t === 'police') { g.add(bx(W * .96, .26, .06, '#f4f4f4', 0, .6, L / 2 - .02).translateY(0)); const a = bx(.5, .2, .3, '#2a6cff', -.3, 1.65, -.2, { glow: true }), b = bx(.5, .2, .3, '#ff2a2a', .3, 1.65, -.2, { glow: true }); g.add(a, b); g.userData.update = (tm) => { const on = Math.floor(tm * 6) % 2 === 0; a.visible = on; b.visible = !on; }; }
    g.userData.len = L; return g; },
  helicopter: (o = {}) => { const g = grp(); const body = ball(1, o.color || '#2d3a55', 0, 0, 0); body.scale.set(1, .9, 1.5); g.add(body, bx(.3, .3, 3.2, o.color || '#2d3a55', 0, -.1, -2.6), bx(.1, 1, .5, o.color || '#2d3a55', 0, .1, -4.1));
    const rot = grp(bx(8, .05, .3, '#222', 0, 0, 0), bx(.3, .05, 8, '#222', 0, 0, 0)); rot.position.y = 1.2; g.add(rot, cy(.08, .08, .4, '#444', 0, .9, 0, 6)); for (const sx of [-1, 1]) g.add(bx(.08, .08, 2.6, '#444', sx * .8, -1, .2), bx(.08, .5, .08, '#444', sx * .8, -1, .8));
    g.add(bx(.9, .5, .05, '#9fd0f2', 0, .15, 1.45));
    return animate(g, (t) => { rot.rotation.y = t * 25; }); },
  boat: (o = {}) => { const g = grp(bx(2.6, .8, 7, o.color || '#e8e8ee', 0, 0, 0), cn(1.3, 2, o.color || '#e8e8ee', 0, .4, 4.2, 4).rotateX(Math.PI / 2).translateY(-.4), bx(1.8, 1.2, 2.4, '#c8ccd6', 0, .8, -.5), bx(1.9, .5, 1, '#6fa6cf', 0, 1.3, .3), cy(.07, .07, 4.5, '#aaa', 0, .8, 1.4, 5));
    g.add(bx(.04, 3.2, 1.8, '#fff', 0, 1.6, .6).translateX(0)); return g; },
  sailboat: () => grp(bx(1.6, .5, 4.2, '#8a5a30', 0, 0, 0), cy(.05, .06, 4.5, '#6a4a2a', 0, .4, .3, 5), mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.6, 0); s.lineTo(0, 3.6); s.closePath(); return s; })()), M('#ffffff', { side: true }), 0, 1.0, .3).rotateY(Math.PI / 2)),
  pier: (o = {}) => { const L = o.len || 14; const g = grp(bx(3, .25, L, '#9a6a3a', 0, 1, 0)); for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) g.add(cy(.12, .12, 2.5, '#6a4a2a', sx * 1.3, -1.2, -L / 2 + 1 + i * (L - 2) / 5, 6)); return g; },
  rocket: (o = {}) => { const g = grp(cy(.9, .9, 5, '#f2f2f6', 0, 0, 0, 14), cn(.9, 1.8, '#d8352a', 0, 5, 0, 14), cy(.5, .8, .6, '#444', 0, -.5, 0, 10)); for (let i = 0; i < 3; i++) { const f = bx(.1, 1.4, 1, '#d8352a', 0, 0, 0); const a = i / 3 * Math.PI * 2; f.position.set(Math.cos(a) * 1, .8, Math.sin(a) * 1); f.rotation.y = -a; g.add(f); } g.add(ball(.35, '#6fb7e9', 0, 3.2, .85)); return g; },
};
