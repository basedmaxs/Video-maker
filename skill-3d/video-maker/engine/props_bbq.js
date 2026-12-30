// Pemanggang dari drum baja (v14). Satu benda, banyak bagian: W.add('bbq', { part:'body', hc:.78 }, 'badan') dst.
// Semua bagian memakai kerangka yang sama (asal = tanah di bawah pusat drum, sumbu drum = sumbu x, panjang L, jari-jari R),
// sehingga bagian-bagian yang ditaruh di posisi yang sama langsung pas. hc = tinggi pusat drum dari tanah.
// Bagian yang menempel pada tutup (lid, handle, thermo, ventTop) membawa userData.pivot (engsel di belakang): `do:[{id, rot:{axis:'x', to:-75}}]`
// memutar tutup membuka ke atas. Pada bagian-bagian itu `rot` dipasang ke pivot, bukan ke benda.
import { THREE, M, bx, cy, grp, mesh, animate } from './pu.js';
import { canvasTex } from './mat.js';

export const L = .88, R = .285;
const BLACK = '#565d6b', STEEL = '#8d949e', DARKIN = '#2b2a2a', WOODC = '#a8713a';
const SEG = 16;
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const hotM = (c, hot) => { const m = new THREE.MeshLambertMaterial({ color: c, flatShading: true, side: THREE.DoubleSide }); if (hot) { m.emissive = new THREE.Color('#c23000'); m.emissiveIntensity = hot; } return m; };
// setengah silinder sepanjang x. up=true → bagian atas (y>0)
const half = (up) => new THREE.CylinderGeometry(R, R, L, SEG, 1, true, up ? 0 : Math.PI, Math.PI).rotateZ(Math.PI / 2);
const cap = (up, sx) => new THREE.CircleGeometry(R, SEG, up ? 0 : Math.PI, Math.PI).rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2).translate(sx * L / 2, 0, 0);
// sabuk drum: penuh untuk drum utuh, setengah (up=true atas, false bawah) untuk badan dan tutup yang terbelah
const ring = (x, y = 0, up) => { const geo = new THREE.TorusGeometry(R + .004, .012, 4, up == null ? SEG * 2 : SEG, up == null ? Math.PI * 2 : Math.PI); if (up === false) geo.rotateZ(Math.PI); return mesh(geo.rotateY(Math.PI / 2), M('#15161a'), x, y, 0); };
// titik di permukaan tutup (kerangka engsel: asal = engsel, +z ke depan): sudut psi dari tepi depan (0) lewat puncak (90) ke engsel (180)
const onLid = (psi, off = 0) => { const a = psi * Math.PI / 180; return [R * Math.sin(a) + off * Math.sin(a), R + R * Math.cos(a) + off * Math.cos(a), Math.sin(a), Math.cos(a)]; };

// tiap bagian dibuat di kerangka drum (pusat drum di y=hc). Bagian tutup: lihat lidWrap.
function lidWrap(hc, build) { // bangun isi di kerangka engsel: asal = engsel (0, hc, -R); sumbu drum di (0, 0, +R)
  const g = new THREE.Group(), p = new THREE.Group(); p.position.set(0, hc, -R); g.add(p); build(p); g.userData.pivot = p; return g; }


function ftongue(h, rad, c0, c1, c2) { const pts = [[0, 0], [.55, .08], [.62, .28], [.46, .55], [.22, .8], [0, 1]].map(([x, yy]) => new THREE.Vector2(x * rad, yy * h)); const geo = new THREE.LatheGeometry(pts, 7).toNonIndexed(), p = geo.attributes.position, nn = p.count, col = new Float32Array(nn * 3); const A = new THREE.Color(c0), B = new THREE.Color(c1), C = new THREE.Color(c2), q = new THREE.Color();
  for (let i = 0; i < nn; i++) { const u = Math.min(1, Math.max(0, p.getY(i) / h)); u < .5 ? q.copy(A).lerp(B, u * 2) : q.copy(B).lerp(C, (u - .5) * 2); col[i * 3] = q.r; col[i * 3 + 1] = q.g; col[i * 3 + 2] = q.b; } geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 2; return m; }
export const BBQ_PARTS = {
  drum(o) { const g = new THREE.Group(), hc = o.hc, hot = o.hot || 0, m = hotM(o.color || BLACK, hot);
    g.add(sh(mesh(new THREE.CylinderGeometry(R, R, L, SEG).rotateZ(Math.PI / 2), m, 0, hc, 0)));
    g.add(ring(-.26, hc), ring(.26, hc));
    g.add(sh(mesh(new THREE.CylinderGeometry(.04, .04, .02, 8).rotateZ(Math.PI / 2), M('#6a6f78'), L / 2 + .005, hc + .12, .0)));
    g.add(sh(mesh(new THREE.CylinderGeometry(.025, .025, .02, 8).rotateZ(Math.PI / 2), M('#6a6f78'), L / 2 + .005, hc - .1, .1)));
    return g; },
  body(o) { const g = new THREE.Group(), hc = o.hc, hot = o.hot || 0, m = hotM(o.color || BLACK, hot), inn = hotM(DARKIN, hot * .6);
    g.add(sh(mesh(half(false), m, 0, hc, 0)));
    for (const sx of [-1, 1]) g.add(sh(mesh(cap(false, sx), m, 0, hc, 0)));
    const l = sh(mesh(new THREE.CylinderGeometry(R - .012, R - .012, L - .02, SEG, 1, true, Math.PI, Math.PI).rotateZ(Math.PI / 2), inn, 0, hc + .002, 0)); g.add(l);
    for (const z of [-R, R]) g.add(sh(mesh(new THREE.BoxGeometry(L, .014, .03), M(STEEL, { flat: true }), 0, hc, z)));
    g.add(ring(-.26, hc, false), ring(.26, hc, false));
    return g; },
  lid(o) { const hc = o.hc, hot = o.hot || 0, m = hotM(o.color || BLACK, hot);
    return lidWrap(hc, (p) => {
      const c = new THREE.Group(); c.position.set(0, 0, R); p.add(c);
      c.add(sh(mesh(half(true), m)));
      for (const sx of [-1, 1]) c.add(sh(mesh(cap(true, sx), m)));
      c.add(sh(mesh(new THREE.CylinderGeometry(R - .012, R - .012, L - .02, SEG, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), hotM(DARKIN, hot * .6))));
      for (const z of [-R, R]) c.add(sh(mesh(new THREE.BoxGeometry(L, .014, .03), M(STEEL, { flat: true }), 0, 0, z)));
      for (const x of [-.26, .26]) c.add(ring(x, 0, true)); }); },
  hinge(o) { const g = new THREE.Group(), hc = o.hc, atas = new THREE.Group(), pivot = new THREE.Group(); pivot.position.set(0, hc, -R); g.add(pivot); pivot.add(atas); atas.position.set(0, -hc, R);
    for (const x of [-.27, .27]) { for (const s of [1, -1]) { const daun = s > 0 ? atas : g; daun.add(sh(mesh(new THREE.BoxGeometry(.14, .085, .014), M('#d3d8df', { flat: true }), x, hc + s * .052, -R - .006)));
        for (const bx_ of [-.045, .045]) daun.add(mesh(new THREE.CylinderGeometry(.012, .012, .012, 6).rotateX(Math.PI / 2), M('#3a3f47', { flat: true }), x + bx_, hc + s * .06, -R - .016)); } // sekrup
      g.add(sh(mesh(new THREE.CylinderGeometry(.03, .03, .15, 9).rotateZ(Math.PI / 2), M('#e0a23a', { flat: true }), x, hc, -R - .026))); }
    g.userData.pivot = pivot; g.userData.ikutPivot = 'tutup'; return g; }, // daun atas menempel di tutup: ikut berputar bersamanya
  legs(o) { const g = new THREE.Group(), hc = o.hc, top = hc - R + .02, mm = M('#3c4048', { flat: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * .34, z = sz * .17, len = top; const l = sh(mesh(new THREE.CylinderGeometry(.026, .026, len, 8), mm, x, top / 2, z)); g.add(l);
      g.add(sh(mesh(new THREE.BoxGeometry(.09, .018, .09), mm, x, .01, z)));
      g.add(sh(mesh(new THREE.BoxGeometry(.09, .018, .09), mm, x, top - .01, z))); }
    for (const sz of [-1, 1]) g.add(sh(mesh(new THREE.CylinderGeometry(.014, .014, .68, 6).rotateZ(Math.PI / 2), mm, 0, .22, sz * .17)));
    return g; },
  handle(o) { const hc = o.hc; return lidWrap(hc, (p) => { const [y, z, ny, nz] = onLid(14), wood = M(WOODC, { flat: true });
    for (const x of [-.14, .14]) p.add(sh(mesh(new THREE.CylinderGeometry(.01, .01, .09, 6).rotateX(Math.PI / 2 - Math.atan2(ny, nz)), M(STEEL, { flat: true }), x, y + ny * .04, z + nz * .04)));
    p.add(sh(mesh(new THREE.CylinderGeometry(.021, .021, .36, 8).rotateZ(Math.PI / 2), wood, 0, y + ny * .085, z + nz * .085))); }); },
  ash(o) { const g = new THREE.Group(), hc = o.hc, y0 = hc - R; const mm = M('#575d66', { flat: true });
    g.add(sh(mesh(new THREE.CylinderGeometry(.1, .085, .15, 10), mm, 0, y0 - .095, 0)));
    g.add(sh(mesh(new THREE.CylinderGeometry(.115, .115, .012, 10), mm, 0, y0 - .016, 0)));
    for (const sx of [-1, 1]) g.add(sh(mesh(new THREE.BoxGeometry(.02, .09, .02), mm, sx * .1, y0 - .04, 0)));
    g.add(sh(mesh(new THREE.CylinderGeometry(.085, .085, .01, 10), M('#8c8a86'), 0, y0 - .03, 0)));
    return g; },
  ventBottom(o) { const g = new THREE.Group(), hc = o.hc; const d = sh(mesh(new THREE.CylinderGeometry(.065, .065, .012, 12).rotateZ(Math.PI / 2), M('#6a707a', { flat: true }), -L / 2 - .008, hc - .17, 0));
    for (let i = 0; i < 3; i++) { const a = i * 2.094; d.add(mesh(new THREE.CylinderGeometry(.016, .016, .016, 8).rotateZ(Math.PI / 2), M('#08090b'), 0, Math.cos(a) * .035, Math.sin(a) * .035)); }
    g.add(d); g.add(sh(mesh(new THREE.CylinderGeometry(.075, .075, .006, 12).rotateZ(Math.PI / 2), M('#2a2d33'), -L / 2 - .001, hc - .17, 0)));
    g.add(sh(mesh(new THREE.CylinderGeometry(.01, .01, .03, 6).rotateZ(Math.PI / 2), M('#c9c9c9'), -L / 2 - .02, hc - .17, 0)));
    animate(g, (t) => { d.rotation.x = Math.sin(t * 1.4) * .9; }); return g; },
  ventTop(o) { const hc = o.hc; const g = lidWrap(hc, (p) => { const [y, z, ny, nz] = onLid(90, 0), grp_ = new THREE.Group(); const x = o.x ?? .3; grp_.position.set(x, y + .004, z);
      const d = sh(mesh(new THREE.CylinderGeometry(.07, .07, .012, 12), M('#6a707a', { flat: true }))); grp_.add(d);
      for (let i = 0; i < 3; i++) { const a = i * 2.094; d.add(mesh(new THREE.CylinderGeometry(.018, .018, .014, 8), M('#08090b'), Math.cos(a) * .04, 0, Math.sin(a) * .04)); }
      p.add(sh(mesh(new THREE.CylinderGeometry(.08, .08, .006, 12), M('#2a2d33'), x, y, z))); p.add(grp_); p.userData.disc = d; });
    g.userData.update = (t) => { g.userData.pivot.userData.disc.rotation.y = Math.sin(t * 1.4) * .9; }; return g; },
  grate(o) { const g = new THREE.Group(), hc = o.hc, y = hc - .12, mm = M('#9aa1ab', { flat: true });
    for (const sx of [-1, 1]) g.add(sh(mesh(new THREE.BoxGeometry(.03, .1, .26), M('#4a4f58', { flat: true }), sx * .36, y - .05, 0)));
    for (let i = 0; i < 12; i++) g.add(sh(mesh(new THREE.CylinderGeometry(.008, .008, .42, 5).rotateX(Math.PI / 2), mm, -.33 + i * .06, y + .006, 0)));
    for (const z of [-.2, .2]) g.add(sh(mesh(new THREE.CylinderGeometry(.01, .01, .72, 5).rotateZ(Math.PI / 2), mm, 0, y, z)));
    return g; },
  wheels(o) { const g = new THREE.Group(), r = .14, y = r, z = -.22; const mm = M('#2b2d31', { flat: true });
    g.add(sh(mesh(new THREE.CylinderGeometry(.012, .012, .96, 6).rotateZ(Math.PI / 2), M(STEEL, { flat: true }), 0, y, z)));
    for (const sx of [-1, 1]) { const w = new THREE.Group(); w.position.set(sx * .45, y, z); w.add(sh(mesh(new THREE.CylinderGeometry(r, r, .06, 14).rotateZ(Math.PI / 2), M('#17181b', { flat: true })))); w.add(sh(mesh(new THREE.CylinderGeometry(.06, .06, .068, 8).rotateZ(Math.PI / 2), M('#b8bec7', { flat: true })))); w.add(mesh(new THREE.CylinderGeometry(.015, .015, .075, 6).rotateZ(Math.PI / 2), mm)); g.add(w); }
    for (const sx of [-1, 1]) g.add(sh(mesh(new THREE.CylinderGeometry(.03, .03, .06, 8).rotateZ(Math.PI / 2), M('#3c4048'), sx * .37, y, z)));
    return g; },
  rack(o) { const g = new THREE.Group(), hc = o.hc, y = hc - .06, z0 = R + .06, w = M(WOODC, { flat: true }); for (let i = 0; i < 4; i++) g.add(sh(mesh(new THREE.BoxGeometry(.74, .022, .1), M(i % 2 ? '#b4803f' : WOODC, { flat: true }), 0, y, z0 + .06 + i * .11)));
    for (const sx of [-1, 1]) { g.add(sh(mesh(new THREE.BoxGeometry(.03, .03, .56), M('#3c4048', { flat: true }), sx * .3, y - .03, z0 + .22))); g.add(sh(mesh(new THREE.CylinderGeometry(.012, .012, .26, 5).rotateX(.5), M('#3c4048', { flat: true }), sx * .3, y - .13, z0 + .08))); }
    return g; },
  thermo(o) { const hc = o.hc, v = o.val ?? .6; return lidWrap(hc, (p) => { const [y, z, ny, nz] = onLid(60), tilt = Math.PI / 2 - 60 * Math.PI / 180, gg = new THREE.Group(); gg.position.set(.0, y, z); gg.rotation.x = tilt; p.add(gg);
      gg.add(sh(mesh(new THREE.CylinderGeometry(.062, .062, .03, 14), M('#262a30', { flat: true }), 0, .015, 0)));
      const face = mesh(new THREE.CircleGeometry(.052, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dialTex(), toneMapped: false }), 0, .0312, 0); gg.add(face);
      const needle = new THREE.Group(); needle.position.y = .033; gg.add(needle); const nd = mesh(new THREE.BoxGeometry(.006, .002, .045), new THREE.MeshBasicMaterial({ color: '#e0201a', toneMapped: false }), 0, 0, -.02); needle.add(nd); p.userData.needle = needle; needle.rotation.y = 2.2 - v * 4.4; }); },
  // timbunan abu yang menelan bara: `do:[{move:{from:[0,-.1,0], to:[0,0,0]}}]` = abu menumpuk dari bawah
  ashheap(o) { const g = new THREE.Group(), hc = o.hc, y = hc - .075;
    const dome = sh(mesh(new THREE.SphereGeometry(1, 11, 4, 0, Math.PI * 2, 0, Math.PI / 2), M('#8f8c87', { flat: true }), 0, y - .045, 0)); dome.scale.set(.36, .075, .2); g.add(dome);
    for (let i = 0; i < 110; i++) { const a = i * 2.399, r = Math.sqrt((i + .5) / 110), m = sh(mesh(new THREE.IcosahedronGeometry(.016 + (i % 5) * .007, 0), M(['#cbc8c2', '#a9a6a0', '#85827d', '#b9b3a8'][i % 4], { flat: true }), Math.cos(a) * r * .34, y - .045 + Math.sqrt(Math.max(0, 1 - r * r)) * .072 + (i % 7) * .004, Math.sin(a) * r * .19)); m.scale.y = .55; m.rotation.set(i, i * 2, i * .7); g.add(m); }
    const asap = [0, 1, 2, 3, 4].map((i) => { const p = mesh(new THREE.IcosahedronGeometry(.028, 1), new THREE.MeshBasicMaterial({ color: '#d9d7d2', transparent: true, opacity: .3, depthWrite: false })); g.add(p); return p; });
    animate(g, (t) => { asap.forEach((p, i) => { const k = (t * .55 + i / 5) % 1; p.position.set(-.22 + i * .11 + Math.sin(k * 5 + i) * .04, y + .02 + k * .42, ((i * 3) % 5 - 2) * .035); p.scale.setScalar(.45 + k * 1.3); p.material.opacity = .24 * Math.sin(Math.PI * k); }); });
    return g; },
  // bekas seretan di tanah (dari titik asal ke arah +z, panjang o.len): pakai `do:[{ulur:true}]`
  drag(o) { const g = new THREE.Group(), len = o.len || 3; const mm = new THREE.MeshBasicMaterial({ color: o.color || '#4a3418', transparent: true, opacity: .8, depthWrite: false });
    for (const x of [-.34, .34]) g.add(mesh(new THREE.PlaneGeometry(.075, len).rotateX(-Math.PI / 2).translate(0, 0, len / 2), mm, x, o.y ?? .02, 0));
    return g; },
  // silang merah besar menghadap +z, ukuran o.s
  cross(o) { const g = new THREE.Group(), s = o.s || .5, m = new THREE.MeshBasicMaterial({ color: '#ff1f1f', toneMapped: false }), e = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    for (const a of [Math.PI / 4, -Math.PI / 4]) { const x = mesh(new THREE.BoxGeometry(s, s * .17, .03), m); x.rotation.z = a; x.position.z = .012; g.add(x); const t = mesh(new THREE.BoxGeometry(s * 1.08, s * .25, .02), e); t.rotation.z = a; t.position.z = -.012; g.add(t); }
    return g; },
  // label bahan kimia: belah ketupat kuning bergambar tanda seru, dengan tetesan hijau
  chemlabel(o) { const g = new THREE.Group(), s = o.s || .3; const tex = canvasTex(128, 128, (c) => { c.translate(64, 64); c.rotate(Math.PI / 4); c.fillStyle = '#111'; c.fillRect(-45, -45, 90, 90); c.fillStyle = '#ffd21f'; c.fillRect(-38, -38, 76, 76); c.rotate(-Math.PI / 4); c.fillStyle = '#111'; c.fillRect(-7, -30, 14, 38); c.beginPath(); c.arc(0, 24, 8, 0, 7); c.fill(); });
    g.add(mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })));
    return g; },
  // genangan cairan hijau dengan tetesan jatuh dari ketinggian o.h
  spill(o) { const g = new THREE.Group(), h = o.h || .3, m = new THREE.MeshBasicMaterial({ color: '#63e02a', toneMapped: false, transparent: true, opacity: .9 });
    const p = mesh(new THREE.CircleGeometry(.2, 12).rotateX(-Math.PI / 2), m, 0, .022, 0); p.scale.set(1.3, 1, .8); g.add(p);
    const tetes = [0, 1, 2].map((i) => { const d = mesh(new THREE.IcosahedronGeometry(.028, 0), m); d.scale.y = 1.6; g.add(d); return d; });
    animate(g, (t) => { tetes.forEach((d, i) => { const k = (t * 1.1 + i / 3) % 1; d.position.set((i - 1) * .05, h * (1 - k * k) + .03, 0); }); p.scale.set(1.3 + .08 * Math.sin(t * 3), 1, .8 + .05 * Math.sin(t * 2.3)); }); return g; },
  grassfire(o) { const g = new THREE.Group(), T = [], sc = new THREE.Mesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1a1208', transparent: true, opacity: .75, depthWrite: false })); sc.scale.set(.95, 1, .6); sc.position.y = .03; g.add(sc);
    for (let i = 0; i < 16; i++) { const a = i * 2.399, r = Math.sqrt(i / 16), f = ftongue(.18 + (i % 4) * .07, .07 + (i % 3) * .015, '#ff3a08', '#ff8a1e', '#ffd25a'); f.position.set(Math.cos(a) * r * .9, .02, Math.sin(a) * r * .55); g.add(f); T.push(f); }
    const l = new THREE.PointLight('#ff7a30', 5, 5, 1.7); l.position.y = .6; g.add(l);
    animate(g, (t) => { T.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 11 + i) * .1, 1 + Math.sin(t * 17 + i * 2) * .22 + Math.sin(t * 29 + i) * .08, 1); f.rotation.y = t * 2 + i; }); l.intensity = 4.5 + Math.sin(t * 19) * 1 + Math.sin(t * 7) * .6; }); return g; },
  coals(o) { const g = new THREE.Group(), hc = o.hc, y = hc - .13, n = 34; const lit = o.lit ?? 1;
    const base = new THREE.Mesh(new THREE.BoxGeometry(.7, .03, .4), new THREE.MeshLambertMaterial({ color: lit ? '#2a0e08' : '#2f2f31', emissive: lit ? '#c23205' : '#000', emissiveIntensity: lit ? .45 : 0 })); base.position.y = y - .02; g.add(base);
    for (let i = 0; i < n; i++) { const a = i * 2.399, r = Math.sqrt(i / n); const m = new THREE.MeshLambertMaterial({ color: lit ? '#3b1c12' : '#46464a', flatShading: true, emissive: lit ? '#e04008' : '#000', emissiveIntensity: lit ? .15 + (i % 5) * .08 : 0 });
      const c = sh(mesh(new THREE.IcosahedronGeometry(.045 + (i % 4) * .008, 0), m, Math.cos(a) * r * .3, y + .02 + (i % 3) * .016, Math.sin(a) * r * .17)); c.rotation.set(i, i * 2, i * 3); c.scale.y = .7; g.add(c); }
    const tinggi = o.api ?? 1; // 0 = bara tanpa lidah api (daging dan jeruji di atasnya tetap terlihat)
    if (lit) { const l = new THREE.PointLight('#ff7a30', o.light ?? 3, 4, 1.8); l.position.y = y + .3; g.add(l);
      const T = [], tongue = (h, rad, c0, c1, c2) => { const pts = [[0, 0], [.55, .08], [.62, .28], [.46, .55], [.22, .8], [0, 1]].map(([x, yy]) => new THREE.Vector2(x * rad, yy * h)); const geo = new THREE.LatheGeometry(pts, 7).toNonIndexed(), p = geo.attributes.position, nn = p.count, col = new Float32Array(nn * 3); const A = new THREE.Color(c0), B = new THREE.Color(c1), C = new THREE.Color(c2), q = new THREE.Color();
        for (let i = 0; i < nn; i++) { const u = Math.min(1, Math.max(0, p.getY(i) / h)); u < .5 ? q.copy(A).lerp(B, u * 2) : q.copy(B).lerp(C, (u - .5) * 2); col[i * 3] = q.r; col[i * 3 + 1] = q.g; col[i * 3 + 2] = q.b; } geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 2; return m; };
      for (let i = 0; i < (tinggi > 0 ? 7 : 0); i++) { const f = tongue(.15 + (i % 3) * .06, .06 + (i % 2) * .015, '#ff3a08', '#ff8a1e', '#ffd25a'); f.position.set(-.27 + i * .09, y + .03, ((i * 7) % 5 - 2) * .04); f.userData.ph = i; g.add(f); T.push(f); }
      animate(g, (t) => { T.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 11 + i) * .08, tinggi * (1 + Math.sin(t * 17 + i * 2) * .16 + Math.sin(t * 29 + i) * .06), 1); f.rotation.y = t * 2 + i; }); l.intensity = (o.light ?? 3) * (.85 + Math.sin(t * 21) * .1 + Math.sin(t * 9) * .08); }); }
    return g; },
};
function dialTex() { return canvasTex(128, 128, (c) => { c.fillStyle = '#f2efe4'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#222'; c.lineWidth = 3; for (let i = 0; i <= 10; i++) { const a = (-130 + i * 26) * Math.PI / 180; c.beginPath(); c.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50); c.lineTo(64 + Math.sin(a) * 60, 64 - Math.cos(a) * 60); c.stroke(); }
  c.fillStyle = '#3a7de0'; c.fillRect(20, 96, 25, 7); c.fillStyle = '#35b04a'; c.fillRect(52, 96, 25, 7); c.fillStyle = '#e03a3a'; c.fillRect(84, 96, 25, 7); }); }

export function bbq(o = {}) { const part = o.part || 'body', f = BBQ_PARTS[part]; if (!f) throw new Error('bagian bbq tidak dikenal: ' + part + ' (pilihan: ' + Object.keys(BBQ_PARTS).join(' ') + ')'); return f({ hc: .78, ...o }); }

// steik dan iga
const meatTex = (kind) => canvasTex(128, 128, (c) => { if (kind === 'steak') { c.fillStyle = '#b03a34'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#e8c9b0'; c.fillRect(0, 0, 128, 8); c.fillRect(0, 120, 128, 8); c.strokeStyle = '#4a1a12'; c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-10, 20 + i * 30); c.lineTo(140, 50 + i * 30 - 40); c.stroke(); }
  } else { c.fillStyle = '#c1633c'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#e9d3b6'; for (let i = 0; i < 5; i++) c.fillRect(0, 12 + i * 24, 128, 7); c.strokeStyle = '#6a2c14'; c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(i * 24 + 6, 0); c.lineTo(i * 24 + 6, 128); c.stroke(); } } });
export function steak(o = {}) { const g = new THREE.Group(), seared = o.seared ?? false; const m = new THREE.MeshLambertMaterial({ map: meatTex('steak'), color: seared ? '#3a2a24' : '#ffffff', flatShading: true });
  const geo = new THREE.CylinderGeometry(.13, .13, .04, 10); geo.scale(1.25, 1, .85); const b = sh(new THREE.Mesh(geo, m)); b.position.y = .02; g.add(b);
  const bone = sh(new THREE.Mesh(new THREE.BoxGeometry(.05, .03, .07), M('#efe6d2', { flat: true }))); bone.position.set(.12, .03, .04); g.add(bone); g.userData.height = .045;
  if (o.abu) for (let i = 0; i < 14; i++) { const a = i * 2.399, r = Math.sqrt((i + .5) / 14), f = new THREE.Mesh(new THREE.IcosahedronGeometry(.012 + (i % 3) * .004, 0), M('#b9b9b6', { flat: true })); f.position.set(Math.cos(a) * r * .12, .042, Math.sin(a) * r * .08); f.scale.y = .35; g.add(f); } // serpihan abu yang menempel
  return g; }
export function ribs(o = {}) { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ map: meatTex('ribs'), flatShading: true, color: o.tone === 'burnt' ? '#4a2c20' : o.tone === 'raw' ? '#ff9aa8' : '#ffffff' }); const b = sh(new THREE.Mesh(new THREE.BoxGeometry(.5, .055, .22), m)); b.position.y = .028; g.add(b);
  for (let i = 0; i < 6; i++) { const e = sh(new THREE.Mesh(new THREE.BoxGeometry(.03, .03, .06), M('#efe6d2', { flat: true }))); e.position.set(-.22 + i * .088, .03, .13); g.add(e); } return g; }

// jam suhu besar untuk penjelasan (muka .6 m), jarum bergerak: o.from..o.to (0..1) lalu ayun kecil
export function dial(o = {}) { const g = new THREE.Group(), r = .3; g.add(sh(mesh(new THREE.CylinderGeometry(r + .03, r + .03, .06, 20).rotateX(Math.PI / 2), M('#2d3138', { flat: true }), 0, r + .05, 0)));
  const face = mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ map: dialTex(), toneMapped: false }), 0, r + .05, .032); g.add(face);
  const needle = new THREE.Group(); needle.position.set(0, r + .05, .04); g.add(needle); needle.add(mesh(new THREE.BoxGeometry(.018, r * .85, .008), new THREE.MeshBasicMaterial({ color: '#e0201a', toneMapped: false }), 0, r * .4, 0)); needle.add(mesh(new THREE.CylinderGeometry(.03, .03, .012, 8).rotateX(Math.PI / 2), M('#222')));
  const a = o.from ?? .2, b = o.to ?? .8, rate = o.rate ?? .6; animate(g, (t) => { const k = o.sweep === false ? 1 : (.5 - .5 * Math.cos(t * rate)); needle.rotation.z = -(((-130 + (a + (b - a) * k) * 260) * Math.PI) / 180) + Math.sin(t * 9) * .02; }); return g; }
// kumparan logam (bimetal) yang memuntir mengikuti suhu: o.turns
export function coil(o = {}) { const g = new THREE.Group(), n = o.turns ?? 4, R = o.r ?? .24, cy = R + .09, pts = []; for (let i = 0; i <= 120; i++) { const k = i / 120, a = k * n * Math.PI * 2 - Math.PI / 2, r = .035 + k * (R - .035); pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
  const putar = new THREE.Group(); putar.position.y = cy; g.add(putar); // bidang kumparan menghadap penonton (sumbu z), sumbu yang sama dengan jarum
  const bahan = new THREE.MeshLambertMaterial({ color: '#c4cad3', flatShading: true }); putar.add(sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, .016, 5, false), bahan)));
  putar.add(mesh(new THREE.CylinderGeometry(.038, .038, .07, 10).rotateX(Math.PI / 2), M('#e0201a', { flat: true })));
  putar.add(mesh(new THREE.BoxGeometry(.018, .075, .03), M('#e0201a', { flat: true }), 0, .05, .01)); // penanda supaya putaran sumbunya terlihat
  g.add(sh(mesh(new THREE.BoxGeometry(.05, .07, .06), M('#2d3138', { flat: true }), 0, cy - R, 0))); // ujung luar dijepit diam
  g.add(sh(mesh(new THREE.BoxGeometry(.04, cy - R, .04), M('#2d3138', { flat: true }), 0, (cy - R) / 2, 0)));
  g.add(sh(mesh(new THREE.BoxGeometry(.42, .025, .18), M('#4a5058', { flat: true }), 0, .012, 0)));
  if (o.sumbu) g.add(sh(mesh(new THREE.CylinderGeometry(.016, .016, o.sumbu, 8), M('#8a929c', { flat: true }), 0, cy + o.sumbu / 2, -.06))); // batang dari sumbu kumparan ke jarum
  const api = []; if (o.api) for (const x of [-.14, 0, .14]) { const f = mesh(new THREE.ConeGeometry(.04, .13, 6).translate(0, .065, 0), new THREE.MeshBasicMaterial({ color: x ? '#ff8a1e' : '#ffc83a', toneMapped: false }), x, .02, .07); g.add(f); api.push(f); }
  const dingin = new THREE.Color('#c4cad3'), panas = new THREE.Color('#e8743a');
  animate(g, (t) => { const k = (.5 - .5 * Math.cos(t * (o.rate ?? .7))); putar.rotation.z = -k * 2.2; putar.scale.setScalar(1 - k * .09); bahan.color.copy(dingin).lerp(panas, k * .8); api.forEach((f, i) => f.scale.set(1, .6 + k * .5 + .18 * Math.sin(t * 17 + i * 2.1), 1)); }); return g; }

export const BBQ = { bbq, steak, ribs, dial, coil };
