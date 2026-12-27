// Latar rumah & bengkel (v24): bengkel beratap seng, pagar papan, jemuran, pot, meja makan, lampu gantung, pohon teduh, tumpukan drum.
// Semua low-poly; depan benda menghadap +z. Dipakai lewat W.add('bengkel', { at:[x,0,z], rot }) dst.
import { THREE, M, bx, cy, cn, sp, ball, grp, mesh, rng } from './pu.js';

const KAYU = '#9a6a3c', KAYU2 = '#7c5230', KAYU3 = '#b98a52', BESI = '#5d646e', SENG = '#aab4bd', SENG2 = '#8d98a3';
const rz = (o, a) => { o.rotation.z = a; return o; }, rx = (o, a) => { o.rotation.x = a; return o; };

function papanAlat() { // papan gantung berisi perkakas
  const g = grp(bx(2.1, 1.05, .05, '#caa06a', 0, 0, 0));
  const t = (o, x, y) => { o.position.x = x; o.position.y = y; o.position.z = .05; g.add(o); return o; };
  t(grp(bx(.05, .42, .03, KAYU2, 0, -.3, 0), bx(.2, .09, .05, BESI, 0, .08, 0)), -.8, .65); // palu
  t(grp(bx(.55, .14, .012, SENG, 0, 0, 0), bx(.13, .2, .03, '#c6402c', -.3, -.04, 0)), -.25, .65); // gergaji
  t(grp(bx(.06, .4, .025, BESI, 0, -.3, 0), mesh(new THREE.TorusGeometry(.07, .025, 6, 10, 4.6), M(BESI), 0, .14, 0)), .35, .62); // kunci
  t(grp(bx(.05, .36, .02, BESI, -.05, -.25, 0), bx(.05, .36, .02, BESI, .05, -.25, 0), bx(.16, .08, .03, '#d9a520', 0, .08, 0)), .72, .6); // tang
  t(rz(grp(bx(.4, .04, .02, '#d9a520', 0, 0, 0), bx(.04, .25, .02, '#d9a520', -.18, 0, 0)), .1), -.55, .18); // siku
  for (let i = 0; i < 4; i++) t(grp(cy(.012, .012, .22, BESI, 0, 0, 0, 5), cy(.026, .026, .1, ['#c6402c', '#2f7fc0', '#e0b020', '#3b8f5a'][i], 0, .22, 0, 6)), .05 + i * .16, .06);
  return g;
}
function kaleng(x, y, z, c) { return grp(cy(.09, .09, .2, c, x, y, z, 10), cy(.095, .095, .02, SENG, x, y + .2, z, 10)); }

export const RUMAH = {
  // bengkel terbuka: dinding papan belakang, tiang, atap seng, meja kerja, rak
  bengkel: (o = {}) => {
    const w = o.w || 5.4, g = new THREE.Group(), r = rng(o.seed || 4);
    g.add(bx(w, .06, 2.3, '#a49d92', 0, 0, .1)); // lantai semen
    for (let x = -w / 2 + .15; x < w / 2; x += .3) g.add(bx(.285, 2.45 + r.range(-.03, .03), .09, r() > .5 ? KAYU : '#8c5f36', x, 0, -1));
    for (const x of [-w / 2 + .1, w / 2 - .1]) { g.add(bx(.14, 2.7, .14, KAYU2, x, 0, -1), bx(.14, 2.3, .14, KAYU2, x, 0, 1.05)); }
    const atap = new THREE.Group(); atap.position.set(0, 2.58, 0); atap.rotation.x = .17; g.add(atap);
    for (let i = 0, x = -w / 2 - .2; x < w / 2 + .2; x += .22, i++) atap.add(bx(.215, i % 2 ? .05 : .09, 2.65, i % 2 ? SENG : SENG2, x + .11, 0, .05));
    // meja kerja + ragum + kotak alat
    g.add(bx(w * .62, .09, .6, KAYU3, -w * .14, .82, -.62));
    for (const x of [-w * .43, -w * .14, w * .15]) g.add(bx(.08, .82, .08, KAYU2, x, 0, -.4), bx(.08, .82, .08, KAYU2, x, 0, -.86));
    g.add(bx(w * .58, .05, .5, KAYU, -w * .14, .28, -.62));
    g.add(bx(.14, .12, .2, '#2f5f9a', w * .08, .91, -.42), bx(.14, .09, .05, BESI, w * .08, 1.0, -.3), cy(.012, .012, .24, SENG, w * .08 - .12, 1.0, -.3, 5).rotateZ(0));
    g.add(bx(.46, .2, .24, '#c6402c', -w * .32, .91, -.66), bx(.2, .04, .05, '#3a3f46', -w * .32, 1.11, -.66));
    for (let i = 0; i < 3; i++) g.add(kaleng(-w * .1 + i * .24, .91, -.74, ['#e0b020', '#2f7fc0', '#3b8f5a'][i]));
    const pa = papanAlat(); pa.position.set(-w * .14, 1.22, -.93); g.add(pa);
    // rak kanan
    for (const y of [.6, 1.25, 1.9]) g.add(bx(1.15, .05, .36, KAYU3, w * .33, y, -.76));
    for (const x of [w * .33 - .55, w * .33 + .55]) g.add(bx(.06, 2.0, .36, KAYU2, x, 0, -.76));
    for (let i = 0; i < 4; i++) g.add(kaleng(w * .33 - .4 + i * .27, .65, -.76, ['#b0392b', '#d8d4c8', '#444b55', '#2f7fc0'][i]));
    g.add(bx(.4, .28, .28, '#c9a46a', w * .33 - .25, 1.3, -.76), bx(.34, .2, .26, '#8d98a3', w * .33 + .28, 1.3, -.76));
    g.add(bx(.04, .34, .04, '#3a3f46', 0, 2.1, -.3), cn(.2, .18, '#2f343c', 0, 1.95, -.3, 10), ball(.07, M('#fff2b0', { glow: true }), 0, 1.95, -.3));
    return g;
  },
  pagarPapan: (o = {}) => {
    const L = o.len || 6, h = o.h || 1.55, g = new THREE.Group(), r = rng(o.seed || 8);
    for (let x = -L / 2; x <= L / 2; x += .24) { const t = h + r.range(-.05, .05), c = r() > .5 ? '#a9784a' : '#97683d'; g.add(bx(.2, t, .045, c, x, 0, 0), cn(.141, .1, c, x, t, 0, 4).rotateY(Math.PI / 4)); }
    for (const y of [.35, h - .35]) g.add(bx(L, .1, .06, KAYU2, 0, y, -.05));
    for (let x = -L / 2; x <= L / 2 + .01; x += L / Math.round(L / 2)) g.add(bx(.12, h + .14, .12, KAYU2, x, 0, -.09));
    return g;
  },
  jemuran: () => {
    const g = new THREE.Group(); for (const x of [-1.3, 1.3]) g.add(cy(.045, .05, 1.85, BESI, x, 0, 0, 7), bx(.06, .06, .5, BESI, x, 1.8, 0));
    g.add(bx(2.6, .015, .015, '#e8e4d8', 0, 1.8, 0));
    const kain = [['#d8584a', .5, .62, -.8], ['#e9e4d6', .72, .8, -.02], ['#4f86c0', .42, .55, .72]];
    for (const [c, w, h, x] of kain) g.add(bx(w, h, .02, c, x, 1.8 - h, 0), bx(.04, .09, .04, KAYU3, x - w * .3, 1.76, 0), bx(.04, .09, .04, KAYU3, x + w * .3, 1.76, 0));
    return g;
  },
  potTanaman: (o = {}) => {
    const g = grp(cy(.22, .16, .34, '#b9603a', 0, 0, 0, 10), cy(.245, .245, .06, '#c96d45', 0, .32, 0, 10)); const r = rng(o.seed || 2);
    for (let i = 0; i < 7; i++) g.add(sp(.12 + r() * .07, i % 2 ? '#3e8f3a' : '#56ab46', r.range(-.14, .14), .48 + r.range(0, .22), r.range(-.14, .14)));
    if (o.bunga !== false) for (let i = 0; i < 5; i++) g.add(sp(.045, o.warna || '#ffd23f', r.range(-.2, .2), .62 + r.range(0, .18), r.range(-.2, .2)));
    return g;
  },
  // meja makan kayu dengan piring, botol, serbet; dua bangku panjang
  mejaMakan: (o = {}) => {
    const g = new THREE.Group(); g.add(bx(1.5, .07, .86, KAYU3, 0, .72, 0));
    for (const x of [-.65, .65]) for (const z of [-.34, .34]) g.add(bx(.08, .72, .08, KAYU2, x, 0, z));
    for (const z of [-.66, .66]) { g.add(bx(1.4, .06, .26, KAYU, 0, .44, z)); for (const x of [-.58, .58]) g.add(bx(.07, .44, .2, KAYU2, x, 0, z)); }
    g.add(bx(.5, .008, .86, '#c6402c', 0, .79, 0));
    for (const [x, z] of [[-.45, -.18], [.45, .18], [-.4, .2]]) g.add(cy(.15, .15, .018, '#f0ede4', x, .79, z, 14), cy(.1, .1, .006, '#dcd8cc', x, .808, z, 14));
    g.add(cy(.05, .05, .24, '#3b8f5a', .12, .79, -.2, 9), cy(.018, .022, .1, '#3b8f5a', .12, 1.03, -.2, 7), cy(.055, .045, .13, '#bfe0ee', -.1, .79, .16, 9));
    return g;
  },
  // untaian lampu di antara dua tiang
  lampuGantung: (o = {}) => {
    const L = o.len || 6, h = o.h || 2.6, g = new THREE.Group(); for (const x of [-L / 2, L / 2]) g.add(cy(.05, .06, h + .1, KAYU2, x, 0, 0, 7));
    const n = Math.round(L / .42), warna = ['#ffd96a', '#ffb457', '#fff0b8'];
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, x = -L / 2 + u * L, y = h - Math.sin(u * Math.PI) * .32; g.add(bx(L / n + .02, .012, .012, '#2b2f36', x, y, 0), ball(.055, M(warna[i % 3], { glow: true }), x, y - .08, 0)); }
    return g;
  },
  // pohon besar rindang + bayangan teduh di tanah
  pohonTeduh: (o = {}) => {
    const g = grp(cy(.2, .34, 2.6, '#6e4a2a', 0, 0, 0, 9)), r = rng(o.seed || 12);
    for (const [a, t] of [[.7, .5], [-.8, -.3], [.2, -.8]]) { const c = cy(.08, .13, 1.3, '#6e4a2a', a * .35, 2.15, t * .35, 6); c.rotation.z = -a * .8; c.rotation.x = t * .8; g.add(c); }
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 2.3; g.add(sp(.55 + r() * .4, ['#3f8f37', '#4fa63f', '#347c31'][i % 3], Math.cos(a) * d, 3.25 + r.range(-.35, .65) - d * .12, Math.sin(a) * d)); }
    const teduh = mesh(new THREE.CircleGeometry(o.r || 2.7, 36), new THREE.MeshBasicMaterial({ color: '#0b2410', transparent: true, opacity: .34, depthWrite: false }), 0, .03, 0); teduh.rotation.x = -Math.PI / 2; g.add(teduh);
    return g;
  },
  // terik: bercak panas di tanah (lawan dari tempat teduh)
  terik: (o = {}) => { const g = new THREE.Group(); const m = mesh(new THREE.CircleGeometry(o.r || 1.6, 30), new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: .2, depthWrite: false }), 0, .025, 0); m.rotation.x = -Math.PI / 2; g.add(m); return g; },
  dekLantai: (o = {}) => { const w = o.w || 5, d = o.d || 4.4, g = new THREE.Group(); let i = 0; for (let z = -d / 2; z < d / 2; z += .24, i++) g.add(bx(w, .03, .225, i % 3 ? '#b08050' : '#9c6f44', (i % 2) * .06, 0, z)); return g; },
  lantaiSemen: (o = {}) => { const w = o.w || 3.6, d = o.d || 2.8; return grp(bx(w, .025, d, '#a9a49a', 0, 0, 0), bx(w - .2, .004, .03, '#8f8a81', 0, .026, d * .1), bx(.03, .004, d - .2, '#8f8a81', w * .18, .026, 0)); },
  // tumpukan drum bekas + papan peringatan
  tumpukDrum: (o = {}) => {
    const g = new THREE.Group(), warna = o.warna || ['#7d4a34', '#3f6f9a', '#8a8f98', '#a8573c', '#4d7a52'];
    const drum = (x, y, z, c, tidur) => { const d = grp(cy(.29, .29, .88, c, 0, -.44, 0, 14), cy(.3, .3, .04, BESI, 0, -.19, 0, 14), cy(.3, .3, .04, BESI, 0, .15, 0, 14), cy(.27, .27, .02, '#3a3f46', 0, .44, 0, 14)); if (tidur) { d.rotation.x = Math.PI / 2; d.position.set(x, y + .29, z); } else d.position.set(x, y + .44, z); g.add(d); };
    drum(-1.5, 0, 0, warna[0]); drum(-.85, 0, .1, warna[1]); drum(-1.18, .88, .05, warna[2]); drum(.85, 0, 0, warna[3], true); drum(1.48, 0, 0, warna[4], true); drum(1.16, .5, 0, warna[0], true);
    return g;
  },
  papanBahaya: () => {
    const g = grp(cy(.035, .035, 1.2, KAYU2, 0, 0, 0, 6));
    const tri = new THREE.Shape(); tri.moveTo(-.42, 0); tri.lineTo(.42, 0); tri.lineTo(0, .72); tri.closePath();
    g.add(mesh(new THREE.ExtrudeGeometry(tri, { depth: .05, bevelEnabled: false }), M('#ffd21e'), 0, 1.05, 0), bx(.08, .28, .03, '#1d1f24', 0, 1.27, .055), bx(.08, .08, .03, '#1d1f24', 0, 1.14, .055));
    return g;
  },
};
