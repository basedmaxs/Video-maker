// ALAT & BENDA BAWAAN AKSI (v10). Konvensi: asal (0,0,0) = ujung gagang yang digenggam, sumbu +Y menuju kepala/ujung kerja.
// Dipakai oleh engine/motion.js (aksi: chop, hammer, dig, ...). Tinggi/panjang dalam meter untuk tokoh 1,8 m.
import { THREE, M } from './mat.js';

const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
const cyl = (r, l, m, seg = 8) => { const o = mesh(new THREE.CylinderGeometry(r, r, l, seg), m); o.position.y = l / 2; return o; };
const box = (w, h, d, m, y = 0) => { const o = mesh(new THREE.BoxGeometry(w, h, d), m); o.position.y = y; return o; };
const WOOD = () => M('#8a5a2b'), WOOD2 = () => M('#b07a3e'), IRON = () => M('#8d97a3', { flat: true }), DARK = () => M('#3b3f46');

export const TOOLS = {
  // panjang = jarak genggam maksimum yang masuk akal
  axe: () => { const g = new THREE.Group(); g.add(cyl(.022, .9, WOOD())); const h = box(.05, .17, .12, IRON(), .83); h.position.z = .05; g.add(h); const b = box(.03, .1, .02, DARK(), .94); g.add(b); g.userData.len = .9; return g; },
  hammer: () => { const g = new THREE.Group(); g.add(cyl(.02, .36, WOOD())); const h = box(.07, .06, .16, DARK(), .38); g.add(h); g.userData.len = .36; return g; },
  pickaxe: () => { const g = new THREE.Group(); g.add(cyl(.024, 1.0, WOOD())); const h = box(.04, .05, .62, IRON(), .98); g.add(h); g.userData.len = 1.0; return g; },
  shovel: () => { const g = new THREE.Group(); g.add(cyl(.022, 1.15, WOOD())); const h = box(.17, .24, .02, IRON(), 1.28); g.add(h); for (const x of [-.082, .082]) { const sisi = box(.014, .2, .065, IRON(), 1.29); sisi.position.x = x; sisi.position.z = .026; g.add(sisi); } const t = box(.12, .04, .04, WOOD(), .02); g.add(t); g.userData.len = 1.15; return g; },
  broom: () => { const g = new THREE.Group(); g.add(cyl(.02, 1.3, WOOD2())); const h = box(.3, .22, .06, M('#d9b45a'), 1.38); g.add(h); g.userData.len = 1.3; return g; },
  rod: () => { const g = new THREE.Group(); const r = mesh(new THREE.CylinderGeometry(.006, .014, 2.1, 6), M('#3b2f22')); r.position.y = 1.05; g.add(r); const reel = box(.05, .05, .04, DARK(), .25); reel.position.x = .04; g.add(reel); g.userData.len = 2.1; g.userData.tip = [0, 2.1, 0]; return g; },
  torch: () => { const g = new THREE.Group(); g.add(cyl(.025, .6, WOOD())); const f = mesh(new THREE.ConeGeometry(.07, .22, 7), new THREE.MeshBasicMaterial({ color: '#ffb02e', toneMapped: false })); f.position.y = .72; f.name = 'flame'; g.add(f); const f2 = mesh(new THREE.ConeGeometry(.04, .14, 6), new THREE.MeshBasicMaterial({ color: '#fff2a0', toneMapped: false })); f2.position.y = .68; g.add(f2); const l = new THREE.PointLight('#ffa040', 6, 7, 1.6); l.position.y = .75; g.add(l); g.userData.len = .6; g.userData.update = (t) => { const s = 1 + Math.sin(t * 23) * .08 + Math.sin(t * 37) * .05; f.scale.set(1, s, 1); l.intensity = 5 + Math.sin(t * 19) * 1.3; }; return g; },
  // benda yang dibawa dengan dua tangan: pusat (0,0,0), tanpa sumbu gagang
  box: () => { const g = new THREE.Group(); g.add(box(.5, .38, .4, WOOD2(), 0)); const s = box(.52, .05, .42, WOOD(), 0); s.position.y = .1; g.add(s); g.userData.w = .27; return g; },
  log: () => { const g = new THREE.Group(); const l = mesh(new THREE.CylinderGeometry(.1, .1, 1.5, 9), M('#7a4a22')); l.rotation.z = Math.PI / 2; g.add(l); const e = mesh(new THREE.CircleGeometry(.1, 9), M('#d9b07a')); e.position.x = .751; e.rotation.y = Math.PI / 2; g.add(e); g.userData.w = .3; return g; },
  plank: () => { const g = new THREE.Group(); g.add(box(1.6, .04, .22, M('#c8975a'), 0)); g.userData.w = .3; return g; },
  tray: () => { const g = new THREE.Group(); g.add(cyl(.22, .02, M('#e9e6df'), 14)); const st = mesh(new THREE.CylinderGeometry(.09, .09, .035, 9), M('#9c3a30', { flat: true })); st.scale.set(1.2, 1, .8); st.position.set(-.07, .04, 0); g.add(st); const rb = box(.2, .04, .1, M('#c1633c', { flat: true }), .04); rb.position.set(.07, .04, .08); g.add(rb); g.userData.w = .24; return g; },
  sack: () => { const g = new THREE.Group(); const s = mesh(new THREE.SphereGeometry(.24, 8, 6), M('#c9b48a')); s.scale.set(1, 1.2, .9); g.add(s); g.userData.w = .22; return g; },
  bucket: () => { const g = new THREE.Group(); const b = mesh(new THREE.CylinderGeometry(.13, .1, .24, 10), M('#6b8fb5')); g.add(b); g.userData.w = .14; return g; },
};

const EMI = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
// percikan: titik-titik berlintasan parabola dari ujung kerja, murni fungsi waktu
function sparkSet(n, col, size, spread, up) { const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, size, toneMapped: false, transparent: true, opacity: 1, depthWrite: false })); pts.frustumCulled = false;
  const seed = Array.from({ length: n }, (_, i) => { const a = i * 2.399, r = ((i * 7919) % 97) / 97; return [Math.cos(a) * spread * (.4 + r), up * (.5 + r), Math.sin(a) * spread * (.4 + r), ((i * 31) % 13) / 13]; });
  pts.userData.step = (t, ox = 0, oy = 0, oz = 0) => { const P = geo.attributes.position; seed.forEach((s, i) => { const k = (t * 2.4 + s[3]) % 1; P.setXYZ(i, ox + s[0] * k, oy + s[1] * k - 1.8 * k * k * .5, oz + s[2] * k); }); P.needsUpdate = true; }; return pts; }
TOOLS.kuas = () => { const g = new THREE.Group(); g.add(cyl(.016, .2, WOOD())); const f = box(.075, .05, .022, M('#c9ced6'), .215); g.add(f); const b = box(.07, .07, .02, M('#14161a'), .27); g.add(b); g.userData.len = .3; return g; };
TOOLS.ember = () => { const g = new THREE.Group(); const b = mesh(new THREE.CylinderGeometry(.16, .12, .26, 12, 1, true), M('#6b8fb5', { side: true })); g.add(b); const alas = mesh(new THREE.CylinderGeometry(.12, .12, .02, 12), M('#557391')); alas.position.y = -.12; g.add(alas); const isi = mesh(new THREE.CylinderGeometry(.14, .14, .03, 9), M('#24211f', { flat: true })); isi.position.y = .09; g.add(isi); g.userData.w = .16; return g; };
TOOLS.perisai = () => { const g = new THREE.Group(); const p = box(.24, .28, .03, M('#23262c'), 0); g.add(p); const j = box(.12, .06, .036, M('#2f7a58', { flat: true }), .03); g.add(j); const h = box(.035, .12, .035, DARK(), -.17); g.add(h); return g; };
TOOLS.welder = () => { const g = new THREE.Group(); g.add(cyl(.02, .24, DARK())); const rod = mesh(new THREE.CylinderGeometry(.005, .005, .32, 5), M('#b0b6bf')); rod.position.y = .4; g.add(rod); rod.name = 'elektroda'; const tip = mesh(new THREE.SphereGeometry(.03, 6, 5), EMI('#e8f4ff')); tip.name = 'ujung'; tip.position.y = .565; g.add(tip);
  const l = new THREE.PointLight('#bcd8ff', 3, 2.6, 1.8); l.position.y = .6; g.add(l); const sp = sparkSet(34, '#ffc04a', .028, .55, .35); sp.position.y = .565; sp.name = 'percik'; g.add(sp); g.userData.light = l;
  g.userData.len = .24; g.userData.update = (t) => { const f = .6 + .4 * Math.abs(Math.sin(t * 41) * Math.sin(t * 13 + 1)); tip.scale.setScalar(.7 + f * .8); l.intensity = 1.5 + f * 4; sp.userData.step(t); }; return g; };
TOOLS.grinder = () => { const g = new THREE.Group(); g.add(cyl(.047, .22, M('#e06a1c'))); const pantat = box(.072, .07, .072, DARK(), -.13); g.add(pantat); const head = box(.11, .085, .1, M('#aab1bb', { flat: true }), .3); g.add(head);
  const gagang = mesh(new THREE.CylinderGeometry(.022, .022, .15, 8), DARK()); gagang.rotation.z = Math.PI / 2; gagang.position.set(-.12, .29, 0); g.add(gagang);
  const disc = mesh(new THREE.CylinderGeometry(.13, .13, .008, 16), M('#8d929b')); disc.rotation.z = Math.PI / 2; disc.position.set(.0, .32, .0); disc.name = 'putar'; for (const s of [1, -1]) { const t1 = box(.008, .05, .022, M('#e8e8e8'), 0); t1.position.set(0, s * .006, s * .075); t1.rotation.x = Math.PI / 2; disc.add(t1); t1.rotation.set(0, 0, Math.PI / 2); } g.add(disc);
  const tutup = mesh(new THREE.CylinderGeometry(.14, .14, .04, 14, 1, false, Math.PI, Math.PI), M('#3a3f47', { flat: true })); tutup.rotation.z = Math.PI / 2; tutup.position.set(0, .32, 0); g.add(tutup);
  const sp = sparkSet(30, '#ffb030', .026, .5, .3); sp.position.set(0, .32, .1); sp.name = 'percik'; g.add(sp); g.userData.len = .22; g.userData.update = (t) => { disc.rotation.x = t * 40; sp.userData.step(t * 1.3, 0, 0, 0); }; return g; };
// bor listrik: sumbu +Y = arah mata bor (ujung di y = .36), pegangan pistol ke -Z
TOOLS.drill = () => { const g = new THREE.Group(); const badan = mesh(new THREE.CylinderGeometry(.058, .05, .19, 10), M('#1f8a8a', { flat: true })); badan.position.y = .105; g.add(badan);
  const belakang = mesh(new THREE.CylinderGeometry(.045, .045, .03, 10), DARK()); g.add(belakang); const cincin = mesh(new THREE.CylinderGeometry(.038, .044, .035, 10), DARK()); cincin.position.y = .215; g.add(cincin);
  const gag = box(.045, .055, .15, DARK(), .06); gag.position.z = -.11; gag.rotation.x = -.18; g.add(gag); const bat = box(.07, .09, .055, M('#1f8a8a', { flat: true }), .045); bat.position.z = -.195; g.add(bat); const pic = box(.014, .02, .035, M('#d64028'), .105); pic.position.z = -.055; g.add(pic);
  const putar = new THREE.Group(); putar.name = 'putar'; g.add(putar); const chuck = mesh(new THREE.CylinderGeometry(.018, .028, .05, 6), M('#c9ced6', { flat: true })); chuck.position.y = .257; putar.add(chuck);
  const mata = mesh(new THREE.CylinderGeometry(.009, .009, .085, 6), M('#aab1bb', { flat: true })); mata.position.y = .322; putar.add(mata);
  for (let i = 0; i < 7; i++) { const u = box(.026, .006, .007, M('#5d636d'), .29 + i * .01); u.rotation.y = i * .9; putar.add(u); }
  const lancip = mesh(new THREE.ConeGeometry(.009, .02, 6), M('#e4e8ee', { flat: true })); lancip.position.y = .372; putar.add(lancip); g.userData.len = .2; return g; };
export function makeTool(kind, scale = 1) { const f = TOOLS[kind]; if (!f) throw new Error('alat tidak dikenal: ' + kind + ' (pilihan: ' + Object.keys(TOOLS).join(' ') + ')'); const g = f(); g.scale.setScalar(scale); g.userData.kind = kind; return g; }
