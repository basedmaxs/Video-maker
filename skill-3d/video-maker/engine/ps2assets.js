// Aset PS2 berdetail (v11): dibuat otomatis dari parameter. Tekstur lukis 128 px + warna vertex + bentuk lengkung.
// Semua: alas di y=0, ukuran meter, opsi {h, s, seed, color, ...}. Dipakai lewat W.add('palm2', {...}) atau W.scatter('grass', {...}).
import { THREE, M, mat, vtint, white, merge, place, mk, tube, lump, rng, shade } from './ps2paint.js';
import { textTex, canvasTex } from './mat.js';
import { animate } from './pu.js';

let _halo; const haloTex = () => _halo ||= canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const grp = (...k) => { const g = new THREE.Group(); k.flat().forEach((x) => x && g.add(x)); return g; };
const V = (c) => mat(null, { vc: true, tint: c || '#ffffff' });          // warna polos lewat vertex
const col3 = (geo, c, k = 1) => { const n = geo.attributes.position.count, a = new Float32Array(n * 3), cc = new THREE.Color(c).multiplyScalar(k); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);

// daun bentuk lengkung: panjang L, lebar w, terkulai droop; sumbu +x, tulang di tengah
function frondGeo(L = 2.4, w = .55, droop = 1.2, lift = .5, seg = 7) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, x = L * t, y = Math.sin(t * 1.4) * lift - t * t * droop, hw = w * (1 - t * .5) * (t < .08 ? t / .08 : 1) * .5 + .02;
    pos.push(x, y, -hw, x, y, hw); uv.push(t, 0, t, 1); }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return white(g);
}

export const KIT = {
  // ---------- tumbuhan ----------
  palm2: (o = {}) => { const h = o.h || 5.5, r = rng(o.seed || 1), lean = o.lean ?? r.range(.12, .3), dir = r() * 6.28; const tx = (t) => Math.cos(dir) * lean * t * t * h, tz = (t) => Math.sin(dir) * lean * t * t * h;
    const trunk = vtint(tube((t) => [tx(t), t * h, tz(t)], (t) => .2 - .085 * t, { seg: 9, side: 7, vRep: h * .9 }), { dark: .3, lift: .12, jit: .05, seed: 3 });
    const g = grp(mk(trunk, mat('palmbark', { tint: '#ffffff' })), mk(vtint(cyl(.3, .36, .25, 7).translate(0, .12, 0), { c: '#8a6a3c', dark: .2 }), V()));
    const cx = tx(1), cz = tz(1), n = o.n || 9, fr = [], L = o.frond || 2.7;
    for (let i = 0; i < n; i++) { const f = frondGeo(L * r.range(.85, 1.1), .9, r.range(1.1, 1.8), r.range(.35, .7)); fr.push(place(f, { x: cx, y: h - .05, z: cz, ry: i / n * 6.283 + r.range(-.2, .2), rz: r.range(-.15, .15) })); }
    for (let i = 0; i < 3; i++) { const f = frondGeo(L * .6, .7, .2, 1.1); fr.push(place(f, { x: cx, y: h, z: cz, ry: r() * 6.28, rz: .5 })); }
    g.add(mk(merge(fr), mat('frond', { cut: true, tint: o.color || '#ffffff' })));
    if (o.coconuts !== false) { const cs = []; for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(); cs.push(col3(place(ico(.16, 1), { x: cx + Math.cos(a) * .22, y: h - .3, z: cz + Math.sin(a) * .22 }), '#5e4325', 1 - i * .08)); } g.add(mk(merge(cs), V())); }
    return g; },
  tree2: (o = {}) => { const h = o.h || 5, r = rng(o.seed || 1), tint = o.color || '#ffffff', lean = r.range(-.25, .25), dir = r() * 6.28;
    const trunk = vtint(tube((t) => [Math.cos(dir) * lean * t * t * 2, t * h * .55, Math.sin(dir) * lean * t * t * 2], (t) => .3 - .15 * t + (t < .12 ? (.12 - t) * 1.1 : 0), { seg: 6, side: 7, vRep: 2 }), { dark: .3, jit: .05, seed: 5 });
    const g = grp(mk(trunk, mat('bark')));
    const bl = [], n = o.blobs || 5; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(), rr = h * (i ? r.range(.1, .22) : 0), rad = h * r.range(.2, .3) * (i ? .85 : 1.05); const b = lump(ico(rad, 1), { amp: .3, seed: r() * 9 + i, f: 1.5 }); bl.push(vtint(place(b, { x: Math.cos(a) * rr + Math.cos(dir) * lean, y: h * .62 + (i ? r.range(-.1, .35) : .25) * h * .5, z: Math.sin(a) * rr + Math.sin(dir) * lean, ry: r() * 6 }), { dark: .5, lift: .18, jit: .07, seed: i * 7 + 2, upTint: o.autumn ? '#f0b040' : '#d8f080', upK: .45 })); }
    g.add(mk(merge(bl), mat('leaf', { tint, repeat: [2, 2] }))); return g; },
  bush2: (o = {}) => { const r = rng(o.seed || 1), bl = [];
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + r(), rr = i ? r.range(.25, .5) : 0; bl.push(vtint(place(lump(ico(r.range(.32, .55), 1), { amp: .28, seed: i + (o.seed || 1) }), { x: Math.cos(a) * rr, y: .3, z: Math.sin(a) * rr, sy: .8 }), { dark: .5, lift: .12, jit: .07, seed: i + 11 })); }
    const g = grp(mk(merge(bl), mat('leaf', { tint: o.color || '#ffffff', repeat: [2, 1] })));
    if (o.flower) { const d = []; for (let i = 0; i < 9; i++) { const a = r() * 6.28, e = r.range(.1, 1.1); d.push(col3(place(ico(.06, 0), { x: Math.cos(a) * .55 * Math.cos(e), y: .25 + Math.sin(e) * .35, z: Math.sin(a) * .55 * Math.cos(e) }), o.flower)); } g.add(mk(merge(d), V())); }
    return g; },
  fern: (o = {}) => { const r = rng(o.seed || 1), fr = [], n = o.n || 7; for (let i = 0; i < n; i++) fr.push(place(frondGeo(1.1, .42, .55, .5, 5), { y: .08, ry: i / n * 6.283 + r(), rz: r.range(.05, .35) }));
    return grp(mk(vtint(merge(fr), { c: o.color || '#ffffff', dark: .25, jit: .04, seed: 3 }), mat('frond', { cut: true, tint: o.color || '#9be06a' }))); },
  grass: (o = {}) => { const r = rng(o.seed || 1), h = o.h || .55, w = o.w || .8, ps = [];
    for (let i = 0; i < 3; i++) { const p = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0); ps.push(place(p, { ry: i * 1.047 + r() * .3 })); }
    const g = merge(ps); vtint(g, { dark: .3, lift: .15, jit: .04, seed: 2 }); return grp(mk(g, mat('blades', { cut: true, tint: o.dry ? '#e0c870' : (o.color || '#ffffff') }))); },
  flower2: (o = {}) => { const r = rng(o.seed || 1), cols = o.colors || ['#ff6a8a', '#ffd23f', '#ffffff', '#b48aff', '#ff9a3c'], st = [], bl = [], n = o.n || 7;
    for (let i = 0; i < n; i++) { const a = r() * 6.28, d = r.range(.05, .45), hh = r.range(.28, .55); st.push(col3(place(cyl(.012, .012, hh, 3).translate(0, hh / 2, 0), { x: Math.cos(a) * d, z: Math.sin(a) * d }), '#3f8a35')); bl.push(col3(place(ico(r.range(.06, .09), 0), { x: Math.cos(a) * d, y: hh + .02, z: Math.sin(a) * d }), r.pick(cols))); }
    return grp(KIT.grass({ seed: o.seed, h: .35, w: .7 }), mk(merge([...st, ...bl]), V())); },
  mushroom: (o = {}) => { const r = rng(o.seed || 1), c = o.color || '#d83a2e', g = []; const k = 1;
    const stem = col3(cyl(.06, .09, .22, 6).translate(0, .11, 0), '#f1e6cf'), cap = col3(place(new THREE.SphereGeometry(.2, 8, 5, 0, 6.283, 0, 1.4).toNonIndexed(), { y: .2, sy: .7 }), c);
    const dots = []; for (let i = 0; i < 5; i++) { const a = r() * 6.28, e = r.range(.3, 1.1); dots.push(col3(place(ico(.03, 0), { x: Math.cos(a) * .19 * Math.sin(e), y: .2 + Math.cos(e) * .14, z: Math.sin(a) * .19 * Math.sin(e) }), '#fff6e8')); }
    const m = mk(merge([stem, cap, ...dots]), V()); m.scale.setScalar(k * (o.big || 1)); return grp(m); },
  // ---------- batu, kayu, pantai ----------
  rock2: (o = {}) => { const s = o.s || 1, r = rng(o.seed || 1); let g = lump(ico(s, 1), { amp: .4, seed: (o.seed || 1) * 3.3, f: 1.3 }); g = place(g, { sx: r.range(1.1, 1.5), sy: r.range(.65, .9), sz: r.range(.9, 1.2), ry: r() * 6 }); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y - .08 * s, 0);
    vtint(g, { c: o.color || '#ffffff', dark: .4, lift: .1, jit: .08, seed: (o.seed || 1) + 4, upTint: o.moss ? '#7aa84f' : null, upK: .5 }); return grp(mk(g, mat('rock', { repeat: [2, 1], tint: o.color || '#ffffff' }))); },
  rocks2: (o = {}) => { const r = rng(o.seed || 1), g = grp(); const n = o.n || 4; for (let i = 0; i < n; i++) { const k = KIT.rock2({ s: (o.s || 1) * (i ? r.range(.35, .7) : 1), seed: (o.seed || 1) * 9 + i, moss: o.moss }); k.position.set(i ? r.range(-1.1, 1.1) * (o.s || 1) : 0, 0, i ? r.range(-1, 1) * (o.s || 1) : 0); g.add(k); } return g; },
  driftwood: (o = {}) => { const L = o.L || 2.6, r = rng(o.seed || 1), bz = r.range(-.35, .35), tw = [];
    const main = vtint(tube((t) => [(t - .5) * L, .13 + Math.sin(t * 3) * .05 + t * .05, bz * Math.sin(t * Math.PI)], (t) => .13 - .06 * t + .015 * Math.sin(t * 12), { seg: 8, side: 6, vRep: 2 }), { c: '#ddd0b4', dark: .25, jit: .06, seed: 3 });
    const g = grp(mk(main, mat('bark', { tint: '#d8ccb0' })));
    for (let i = 0; i < 2; i++) { const t0 = r.range(.2, .7), br = tube((t) => [(t0 - .5) * L + t * .5, .15 + t * .3, bz * Math.sin(t0 * 3.14) + t * r.range(-.3, .3)], (t) => .05 - .03 * t, { seg: 3, side: 5, vRep: 1 }); tw.push(vtint(br, { c: '#d8ccb0', dark: .2, seed: i })); }
    g.add(mk(merge(tw), mat('bark', { tint: '#d8ccb0' }))); return g; },
  shell: (o = {}) => { const c = o.color || '#f2d6c8', g = new THREE.SphereGeometry(.1, 14, 6, 0, 3.1416, 0, 1.57).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .1 * Math.sin(a * 9); p.setXYZ(i, x * k, p.getY(i) * k * .75, z * k * .9); } g.computeVertexNormals(); vtint(g, { c, dark: .25, jit: .04, seed: 2, warm: .08 });
    const m = mk(g, V()); m.rotation.y = (o.seed || 1) * 1.3; return grp(m); },
  starfish: (o = {}) => { const sh = new THREE.Shape(), n = 5; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 6.283, rr = i % 2 ? .05 : .15; (i ? sh.lineTo : sh.moveTo).call(sh, Math.cos(a) * rr, Math.sin(a) * rr); } sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: .035, bevelEnabled: false }).toNonIndexed(); g.rotateX(-Math.PI / 2); g.translate(0, .01, 0); col3(g, o.color || '#f08a3c'); const m = mk(g, V()); m.rotation.y = (o.seed || 1) * 1.7; return grp(m); },
  coconut: (o = {}) => grp(mk(col3(ico(.17, 1).translate(0, .15, 0), '#5e4325'), V())),
  crab: (o = {}) => { const r = rng(o.seed || 1), c = o.color || '#e0562d', R = o.range ?? .7, body = new THREE.Group(), legs = [], K = .62, inner = new THREE.Group(); inner.scale.setScalar(K); inner.add(body);
    body.add(mk(col3(place(ico(.15, 1), { y: .13, sy: .55, sx: 1.25 }), c), V()));
    for (const sx of [-1, 1]) {
      // capit: lengan pendek yang menempel ke badan, lalu penjepit di ujungnya
      const arm = mk(col3(box(.05, .035, .12).translate(0, 0, .06), c, .85), V()); arm.position.set(sx * .13, .15, .1); arm.rotation.y = sx * .45; body.add(arm);
      body.add(mk(col3(place(ico(.07, 0), { x: sx * .21, y: .16, z: .24, sy: .8, sz: 1.2 }), c, .98), V()));
      // mata di tangkai tegak yang menempel di atas badan
      body.add(mk(col3(cyl(.012, .012, .08, 4).translate(sx * .06, .2, .1), c, .8), V())); body.add(mk(col3(place(ico(.03, 0), { x: sx * .06, y: .27, z: .1 }), '#111'), V()));
      // kaki: tiga pasang, miring keluar lalu turun menapak tanah
      for (let i = 0; i < 3; i++) { const l = mk(col3(box(.17, .02, .02).translate(sx * .085, 0, 0), c, .8), V()); l.position.set(sx * .17, .11, -.07 + i * .06); l.rotation.set(0, sx * (-.35 + i * .3), -sx * .85); body.add(l); legs.push(l); } }
    const g = grp(inner); return animate(g, (t) => { const ph = (o.seed || 1) * 2.3, u = t * .5 + ph, k = Math.sin(u * 6.283); body.position.x = Math.sin(u * 3.14) * R / K; body.rotation.y = Math.sin(u * 2) * .2; body.position.y = 0; legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 22 + i) * .22 * (Math.abs(k) > .15 ? 1 : 0); }); }); },
  gull: (o = {}) => { const n = o.n || 3, R = o.r || 14, H = o.h || 9, r = rng(o.seed || 1), birds = []; const root = new THREE.Group();
    for (let i = 0; i < n; i++) { const b = new THREE.Group(), body = mk(col3(place(ico(.1, 1), { sz: 2.2, sy: .8 }), '#f4f4f4'), V()), wl = new THREE.Group(), wr = new THREE.Group();
      const wing = col3(new THREE.PlaneGeometry(.7, .22).translate(.35, 0, 0).toNonIndexed(), '#e6e8ee'); const wm = mat(null, { vc: true, side: true });
      const a = mk(wing, wm), c = mk(wing.clone().applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)), wm); wl.add(a); wr.add(c); wl.position.set(.06, .03, 0); wr.position.set(-.06, .03, 0); b.add(body, wl, wr, mk(col3(place(ico(.04, 0), { z: .22, y: .02 }), '#f0a030'), V()));
      b.userData = { ph: r() * 6.28, rad: R * r.range(.75, 1.2), hh: H * r.range(.85, 1.2), sp: r.range(.12, .2) * (r() < .5 ? 1 : -1), wl, wr }; birds.push(b); root.add(b); }
    return animate(root, (t) => { for (const b of birds) { const u = b.userData, a = u.ph + t * u.sp; b.position.set(Math.cos(a) * u.rad, u.hh + Math.sin(t * .7 + u.ph) * .5, Math.sin(a) * u.rad); b.rotation.y = -a + (u.sp > 0 ? Math.PI : 0) * 0 + Math.PI / 2 * Math.sign(u.sp) - (u.sp > 0 ? 0 : Math.PI); const f = Math.sin(t * 8 + u.ph) * .45; u.wl.rotation.z = f; u.wr.rotation.z = -f; b.rotation.z = Math.sin(t * .7 + u.ph) * .15; } }); },
  // ---------- buatan manusia ----------
  crate2: (o = {}) => { const s = 1, w = .8, g = [place(box(w, w, w).translate(0, w / 2, 0), {})]; const e = .06 * s;
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.push(col3(place(box(e, w * 1.01, e).translate(0, w / 2, 0), { x: x * (w / 2 - e / 2 + .002), z: z * (w / 2 - e / 2 + .002) }), '#5b3a1c'));
    const body = vtint(g[0], { dark: .15, jit: .04, seed: 5 }); const fr = merge(g.slice(1)); const gr = grp(mk(body, mat('wood', { tint: o.color || '#ffffff' })), mk(fr, V())); gr.rotation.y = (o.seed || 0) * .7; return gr; },
  barrel2: (o = {}) => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(.28 + Math.sin(t * 3.14) * .08, t * .9)); }
    const body = vtint(new THREE.LatheGeometry(pts, 10).toNonIndexed(), { dark: .25, seed: 4 }); const bands = [.2, .7].map((y) => col3(place(new THREE.CylinderGeometry(.375 - Math.abs(y - .45) * .1, .375 - Math.abs(y - .45) * .1, .05, 10, 1, true).toNonIndexed(), { y }), '#464a52'));
    const g = grp(mk(body, mat('wood', { tint: o.color || '#b88550', repeat: [2, 1] })), mk(merge(bands), mat(null, { vc: true, side: true })), mk(col3(place(cyl(.3, .3, .02, 10), { y: .9 }), '#8a6034'), V())); return g; },
  rope: (o = {}) => { const g = []; for (let i = 0; i < 3; i++) g.push(col3(new THREE.TorusGeometry(.28 - i * .02, .055, 4, 12).toNonIndexed().rotateX(Math.PI / 2).translate(0, .06 + i * .09, 0), '#c8a96a', 1 - i * .06)); return grp(mk(merge(g), V())); },
  lantern: (o = {}) => { const c = o.color || '#ffcf6a', g = grp(); g.add(mk(col3(cyl(.1, .1, .02, 6).translate(0, 0, 0), '#3a3d44'), V()), mk(col3(cyl(.1, .1, .02, 6).translate(0, .34, 0), '#3a3d44'), V()), mk(col3(cyl(.12, .1, .06, 6).translate(0, .36, 0), '#2e3036'), V()));
    g.add(mk(merge([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => col3(place(box(.015, .34, .015), { x: x * .08, y: .17, z: z * .08 }), '#2e3036'))), V()));
    g.add(mk(new THREE.SphereGeometry(.09, 8, 6).translate(0, .18, 0), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: c, transparent: true, opacity: .35, depthWrite: false })); halo.scale.set(.7, .7, 1); halo.position.y = .18; g.add(halo);
    if (o.light) { const L = new THREE.PointLight(c, o.light, 9, 1.6); L.position.y = .2; g.add(L); } return animate(g, (t) => { halo.material.opacity = .32 + Math.sin(t * 7) * .05; }); },
  signpost: (o = {}) => { const g = grp(mk(vtint(cyl(.06, .07, 1.5, 6).translate(0, .75, 0), { dark: .25 }), mat('bark', { tint: '#c8a070' }))), r = rng(o.seed || 1); const T = o.text || ['PANTAI', 'HUTAN'];
    (Array.isArray(T) ? T : [T]).forEach((txt, i) => { const b = grp(mk(vtint(box(.9, .22, .05), { dark: .1 }), mat('wood')));
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(.82, .17), new THREE.MeshBasicMaterial({ map: textTex(txt, { w: 256, h: 54, bg: null, fg: '#3a2412', font: '700 40px Silkscreen' }), transparent: true })); lab.position.z = .03; const lb = lab.clone(); lb.position.z = -.03; lb.rotation.y = Math.PI; b.add(lab, lb);
      b.position.set(.38 * (i % 2 ? -1 : 1), 1.3 - i * .3, 0); b.rotation.y = r.range(-.12, .12); b.rotation.z = r.range(-.05, .05); g.add(b); }); return g; },
  fence2: (o = {}) => { const n = o.n || 6, gap = o.gap || 1.1, r = rng(o.seed || 1), posts = [], rails = []; for (let i = 0; i <= n; i++) posts.push(place(cyl(.05, .06, 1 + r.range(-.05, .08), 6).translate(0, .5, 0), { x: i * gap, rz: r.range(-.05, .05) }));
    for (const y of [.45, .8]) rails.push(place(box(n * gap + .1, .07, .04).translate(n * gap / 2, y, .05), { rz: r.range(-.015, .015) })); const g = grp(mk(vtint(merge(posts), { dark: .25, seed: 3 }), mat('bark', { tint: '#c8a070' })), mk(vtint(merge(rails), { dark: .1, seed: 4 }), mat('wood'))); return g; },
  tent2: (o = {}) => { const c = o.color || '#d0553a', W = 2, L = 2.4, Hh = 1.4, sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(0, Hh); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }).toNonIndexed(); g.translate(0, 0, -L / 2); vtint(g, { dark: .3, jit: .03, seed: 2 });
    const door = col3(new THREE.PlaneGeometry(.8, 1.0).translate(0, .5, L / 2 + .01).toNonIndexed(), '#2a2224'); const stripe = col3(box(.08, .02, L + .05).translate(0, Hh - .01, 0), '#f0e6c8');
    return grp(mk(g, mat('cloth', { tint: c, side: true })), mk(merge([door]), V()), mk(stripe, V())); },
  hut: (o = {}) => { const g = grp(), r = rng(o.seed || 1), W = 2.4, walls = vtint(box(W, 1.5, W).translate(0, .75 + .35, 0), { dark: .3, jit: .02 });
    g.add(mk(walls, mat('wood', { repeat: [2, 1] })));
    const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => place(cyl(.1, .12, .4, 6).translate(0, .2, 0), { x: x * (W / 2 - .1), z: z * (W / 2 - .1) })); g.add(mk(vtint(merge(posts), { dark: .2 }), mat('bark')));
    const roof = vtint(new THREE.ConeGeometry(W * .95, 1.5, 4, 1, true).toNonIndexed().rotateY(Math.PI / 4).translate(0, 1.85 + .75, 0), { dark: .35, jit: .04, seed: 6 }); g.add(mk(roof, mat('thatch', { repeat: [3, 2], side: true })));
    g.add(mk(col3(place(box(.7, 1.1, .05), { x: .3, y: .35 + .55, z: W / 2 + .005 }), '#2a1c14'), V()), mk(col3(place(box(.5, .4, .05), { x: -.7, y: 1.3, z: W / 2 + .005 }), '#3a4a58'), V())); return g; },
  tiki: (o = {}) => { const r = rng(o.seed || 1), cs = ['#b8452e', '#3e9b8a', '#e0a63a'], parts = [], eyes = []; for (let i = 0; i < 3; i++) { const w = .55 - i * .06; parts.push(col3(place(box(w, .5, w), { y: i * .5 + .25 }), cs[i % 3], 1 - i * .05)); eyes.push(col3(place(box(.12, .1, .02), { x: -.12, y: i * .5 + .32, z: w / 2 + .01 }), '#fff6dc'), col3(place(box(.12, .1, .02), { x: .12, y: i * .5 + .32, z: w / 2 + .01 }), '#fff6dc'), col3(place(box(.2, .07, .02), { y: i * .5 + .12, z: w / 2 + .01 }), '#2a1a12')); }
    parts.push(col3(place(new THREE.ConeGeometry(.3, .35, 4).toNonIndexed(), { y: 1.5 + .17, ry: .78 }), '#8a4a28')); return grp(mk(merge([...parts, ...eyes]), V())); },
  log2: (o = {}) => { const L = o.L || 1.6, g = vtint(tube((t) => [(t - .5) * L, .16, 0], () => .16, { seg: 2, side: 8, vRep: 2 }), { dark: .3 }); const end = [-1, 1].map((s) => col3(place(cyl(.15, .15, .02, 8), { x: s * L / 2, y: .16, rz: 1.5708 }), '#d9b27a')); return grp(mk(g, mat('bark')), mk(merge(end), V())); },
  stump2: (o = {}) => { const g = vtint(cyl(.3, .38, .45, 9).translate(0, .225, 0), { dark: .3, seed: 3 }); const top = col3(cyl(.29, .29, .02, 9).translate(0, .46, 0), '#d6a96a'), ring = col3(cyl(.19, .19, .025, 9).translate(0, .465, 0), '#b98a4e'), ring2 = col3(cyl(.09, .09, .03, 9).translate(0, .47, 0), '#d6a96a'); return grp(mk(g, mat('bark')), mk(merge([top, ring, ring2]), V())); },
  ruin: (o = {}) => { const r = rng(o.seed || 1), h = o.h || 2.4, g = grp(), b = vtint(place(box(.9, .25, .9), { y: .125 }), { dark: .3 }), shaft = vtint(cyl(.3, .34, h, 8).translate(0, .25 + h / 2, 0), { dark: .35, jit: .05, seed: 3 }), cap = vtint(place(box(.75, .2, .75), { y: h + .35 }), { dark: .1 }); g.add(mk(merge([b, shaft, cap]), mat('rock', { tint: '#e8e0d0', repeat: [2, 2] })));
    const fall = vtint(cyl(.3, .3, 1.1, 8).rotateZ(1.45).translate(1.1, .32, .4), { dark: .3 }); g.add(mk(fall, mat('rock', { tint: '#e8e0d0' }))); return g; },
  deadtree: (o = {}) => { const r = rng(o.seed || 1), h = o.h || 3.5, ts = []; const mainT = tube((t) => [Math.sin(t * 3) * .25, t * h, Math.cos(t * 2) * .15], (t) => .2 * (1 - t) + .04, { seg: 6, side: 6, vRep: 2 }); ts.push(mainT);
    for (let i = 0; i < 4; i++) { const y0 = h * r.range(.4, .85), a = r() * 6.28, len = r.range(.7, 1.3); ts.push(tube((t) => [Math.cos(a) * len * t, y0 + t * len * .7 + t * t * .2, Math.sin(a) * len * t], (t) => .07 * (1 - t) + .015, { seg: 3, side: 5, vRep: 1 })); }
    return grp(mk(vtint(merge(ts), { c: '#e0d6c0', dark: .3, jit: .05 }), mat('bark', { tint: '#d8ccb4' }))); },
  dock: (o = {}) => { const n = o.n || 8, w = 1.6, g = [], posts = []; for (let i = 0; i < n; i++) g.push(place(box(w, .08, .32).translate(0, 0, 0), { z: i * .36, y: .45, ry: (Math.sin(i * 3.1)) * .02 }));
    for (let i = 0; i <= Math.ceil(n / 3); i++) for (const sx of [-1, 1]) posts.push(place(cyl(.08, .09, 1.2, 6).translate(0, -.15, 0), { x: sx * (w / 2 + .02), z: i * 1.08 }));
    return grp(mk(vtint(merge(g), { dark: .1, jit: .05, seed: 8 }), mat('wood', { repeat: [1, 1] })), mk(vtint(merge(posts), { dark: .3 }), mat('bark'))); },
};
export const KIT_NAMES = Object.keys(KIT);
