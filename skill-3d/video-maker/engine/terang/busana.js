// Busana tambahan sesuai adegan: celemek kerja/masak, sarung tangan, kacamata pelindung, topeng las, topi koki.
// Kaos polos tetap; perlengkapan dipasang di atasnya. Celemek dan sarung tangan ikut kulit tulang (SkinnedMesh),
// jadi menekuk bersama badan; benda di kepala menempel kaku pada tulang kepala. Tampil = fungsi waktu.
import { THREE, clamp, lerp } from './bahan.js';

// kain/kulit: serat halus + jahitan tepi
function motif(dasar, jahit, serat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = dasar; g.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${.07 * serat})` : `rgba(255,255,255,${.07 * serat})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 5, 2); }
  g.strokeStyle = jahit; g.lineWidth = 5; g.setLineDash([12, 8]); g.strokeRect(13, 9, 230, 238);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const lambert = (o) => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o });

// ---------- data badan (pose ikat)
function badan(av) {
  let body; av.scene.traverse((o) => { if (!body && o.isSkinnedMesh && [].concat(o.material).some((m) => /body/i.test(m.name || ''))) body = o; });
  const g = body.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index;
  const nama = body.skeleton.bones.map((b) => b.name), n = pos.count;
  const P = [], W = [], dom = [];
  for (let i = 0; i < n; i++) {
    P.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
    const w = []; for (let k = 0; k < 4; k++) { const v = sw.getComponent(i, k); if (v > 0) w.push([si.getComponent(i, k), v]); }
    W.push(w); dom.push(nama[w.reduce((a, b) => (b[1] > a[1] ? b : a), [0, -1])[0]] || '');
  }
  const lengan = (i) => /Arm|Hand|Finger/.test(dom[i]) && !/Clavicle/.test(dom[i]);
  // badan + kaki tanpa lengan, untuk menembak sinar mencari permukaan
  const vt = [], torso = [];
  for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); if (lengan(a) || lengan(b) || lengan(c)) continue; for (const i of [a, b, c]) vt.push(P[i].x, P[i].y, P[i].z); }
  for (let i = 0; i < n; i++) if (!lengan(i)) torso.push(i);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(vt, 3));
  const sasar = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); const ray = new THREE.Raycaster();
  const tembak = (asal, arah) => { ray.set(asal, arah); const h = ray.intersectObject(sasar, false); return h.length ? h[0].point : null; };
  // bobot tulang sebuah titik = rata-rata bobot verteks terdekat (jarak terbalik)
  const bobot = (p, datar = false) => {
    const dekat = []; for (const i of torso) { const q = P[i]; if (datar && q.z < -.02) continue; const dx = q.x - p.x, dy = q.y - p.y, dz = datar ? 0 : q.z - p.z, d = dx * dx + dy * dy + dz * dz;
      if (dekat.length < 10 || d < dekat[dekat.length - 1][0]) { dekat.push([d, i]); dekat.sort((a, b) => a[0] - b[0]); if (dekat.length > 10) dekat.pop(); } }
    const jml = new Map(); for (const [d, i] of dekat) { const k = 1 / (d + .0009); for (const [b, v] of W[i]) jml.set(b, (jml.get(b) || 0) + v * k); }
    const top = [...jml].sort((a, b) => b[1] - a[1]).slice(0, 4); const tot = top.reduce((a, [, v]) => a + v, 0) || 1;
    while (top.length < 4) top.push([0, 0]); return [top.map((t) => t[0]), top.map((t) => t[1] / tot)];
  };
  const tulang = (re) => { const i = body.skeleton.bones.findIndex((b) => re.test(b.name)); return new THREE.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[i].clone().invert()); };
  const panggul = tulang(/Pelvis$/).y, leher = tulang(/Neck$/).y, lutut = tulang(/R_Calf$|R Calf$/).y;
  return { body, av, P, W, dom, ix, nor, tembak, bobot, panggul, leher, lutut, s: leher - panggul };
}

function kulit(B, verteks, uv, idx, bobot, mat) {
  const g = new THREE.BufferGeometry(); const p = [], si = [], sw = [];
  verteks.forEach((v, i) => { p.push(v.x, v.y, v.z); si.push(...bobot[i][0]); sw.push(...bobot[i][1]); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.SkinnedMesh(g, mat), b = B.body;
  m.position.copy(b.position); m.quaternion.copy(b.quaternion); m.scale.copy(b.scale); b.parent.add(m); m.bind(b.skeleton, b.bindMatrix);
  m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; return m;
}
const kisi = (nx, ny) => { const idx = []; for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { const a = y * nx + x; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); } return idx; };

// ---------- celemek: lembaran yang mengikuti permukaan depan badan dan menggantung di depan paha
function celemek(B, { warna, jahit, tali }) {
  const sk = B.s, pinggang = B.panggul + .17 * sk, atas = B.panggul + .68 * sk, bawah = B.panggul - .14 * sk;
  // sebatas pinggul: rok panjang yang ikut tulang paha tertarik dan menembus kaki saat jongkok.
  // Di bawah pinggang kain ikut panggul saja, di atasnya berangsur ikut tulang punggung.
  const iP = B.body.skeleton.bones.findIndex((b) => /Pelvis$/.test(b.name));
  const ikat = (p, datar) => {
    const k = clamp((p.y - pinggang) / (.18 * sk)); if (k <= 0) return [[iP, 0, 0, 0], [1, 0, 0, 0]];
    const [bi, bw] = B.bobot(p, datar); const jml = new Map([[iP, 1 - k]]); bi.forEach((b, i) => jml.set(b, (jml.get(b) || 0) + bw[i] * k));
    const top = [...jml].sort((a, b) => b[1] - a[1]).slice(0, 4); const tot = top.reduce((a, [, v]) => a + v, 0) || 1;
    while (top.length < 4) top.push([0, 0]); return [top.map((t) => t[0]), top.map((t) => t[1] / tot)];
  };
  const nx = 15, ny = 28, dada = B.panggul + .46 * sk;
  const lebar = (y) => sk * (y > dada ? .19 : y > pinggang ? lerp(.29, .19, (y - pinggang) / (dada - pinggang)) : lerp(.33, .29, clamp((y - bawah) / (pinggang - bawah))));
  const Z = [], Y = [];
  for (let r = 0; r < ny; r++) {
    const y = lerp(atas, bawah, r / (ny - 1)); Y.push(y); const w = lebar(y), baris = [];
    for (let c = 0; c < nx; c++) { const x = lerp(-w, w, c / (nx - 1)); const h = B.tembak(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1)); baris.push(h ? h.z : null); }
    const ada = baris.filter((z) => z != null); const maks = ada.length ? Math.max(...ada) : .08;
    Z.push(baris.map((z, c) => { const atasnya = r ? Z[r - 1][c] - .009 * sk : -1; return Math.max(z ?? maks - .03 * sk, atasnya); }));
  }
  for (let it = 0; it < 3; it++) for (const baris of Z) for (let c = 1; c < nx - 1; c++) baris[c] = Math.max(baris[c], (baris[c - 1] + baris[c + 1]) / 2);
  const zDi = (x, y) => { const r = clamp((atas - y) / (atas - bawah) * (ny - 1), 0, ny - 1.001), r0 = Math.floor(r), w = lebar(y), c = clamp((x + w) / (2 * w) * (nx - 1), 0, nx - 1.001), c0 = Math.floor(c);
    return lerp(lerp(Z[r0][c0], Z[r0][c0 + 1], c - c0), lerp(Z[r0 + 1][c0], Z[r0 + 1][c0 + 1], c - c0), r - r0); };
  const bagian = [];
  const lembar = (bx, by, titik, mat, uvKe = (u, v) => [u, v]) => { const v = [], uv = [], bb = [];
    for (let r = 0; r < by; r++) for (let c = 0; c < bx; c++) { const p = titik(c / (bx - 1), r / (by - 1)); v.push(p); uv.push(...uvKe(c / (bx - 1), 1 - r / (by - 1))); bb.push(ikat(p, p.z > 0)); }
    bagian.push(kulit(B, v, uv, kisi(bx, by), bb, mat)); };
  const kain = lambert({ map: motif(warna, jahit) }), mTali = lambert({ color: tali });
  lembar(nx, ny, (u, v) => { const y = lerp(atas, bawah, v), w = lebar(y), x = lerp(-w, w, u); return new THREE.Vector3(x, y, zDi(x, y) + .036 * sk - Math.pow(x / w, 4) * .015 * sk); }, kain);
  // saku
  lembar(9, 5, (u, v) => { const x = lerp(-.17, .17, u) * sk, y = B.panggul + lerp(.12, -.07, v) * sk; return new THREE.Vector3(x, y, zDi(x, y) + .05 * sk); }, lambert({ map: motif(warna, jahit, 1.4), color: '#d6d0c8' }));
  // tali leher (kiri/kanan) dari sudut dada ke belakang leher
  for (const sisiX of [-1, 1]) {
    const jalur = [[.17, atas - .012 * sk, 1], [.16, atas + .09 * sk, 1], [.14, atas + .18 * sk, 1], [.11, B.leher - .04 * sk, 1], [.1, B.leher + .01 * sk, 0], [0, B.leher + .02 * sk, -1]];
    const pts = jalur.map(([x, y, sisi]) => { const px = sisiX * x * sk; const h = sisi ? B.tembak(new THREE.Vector3(px, y, sisi), new THREE.Vector3(0, 0, -sisi)) : null; return new THREE.Vector3(px, y, h ? h.z + sisi * .024 * sk : sisi > 0 ? .1 * sk : sisi < 0 ? -.14 * sk : -.04 * sk); });
    const kurva = new THREE.CatmullRomCurve3(pts);
    lembar(2, 16, (u, v) => { const p = kurva.getPoint(v); p.x += (u - .5) * .045 * sk; return p; }, mTali);
  }
  // tali pinggang melingkar
  lembar(41, 2, (u, v) => { const a = u * Math.PI * 2, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), y = pinggang - v * .045 * sk;
    const h = B.tembak(new THREE.Vector3(d.x, y, d.z), d.clone().negate()) || new THREE.Vector3(d.x * .2 * sk, y, d.z * .15 * sk);
    const p = h.clone().addScaledVector(d, .028 * sk); if (d.z > .6 && Math.abs(p.x) < lebar(y)) p.z = Math.max(p.z, zDi(p.x, y) + .044 * sk); return p; }, mTali);
  return bagian;
}

// ---------- sarung tangan: salinan segitiga tangan yang sedikit digembungkan
function sarung(B, warna) {
  const { P, dom, ix, nor, W, body } = B; const peta = new Map(), v = [], bb = [], uv = [], idx = [];
  const tangan = (i) => /Hand|Finger/.test(dom[i]);
  const ambil = (i) => { let k = peta.get(i); if (k === undefined) { k = v.length; peta.set(i, k); const n = new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)).normalize(); v.push(P[i].clone().addScaledVector(n, .0085));
      const w = W[i].slice(0, 4); while (w.length < 4) w.push([0, 0]); bb.push([w.map((x) => x[0]), w.map((x) => x[1])]); uv.push(P[i].x * 5 % 1, P[i].y * 5 % 1); } return k; };
  for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); if ((tangan(a) ? 1 : 0) + (tangan(b) ? 1 : 0) + (tangan(c) ? 1 : 0) >= 2) idx.push(ambil(a), ambil(b), ambil(c)); }
  return idx.length ? [kulit(B, v, uv, idx, bb, lambert({ color: warna }))] : [];
}

// ---------- benda kaku di kepala (koordinat pose ikat: mata y .855, hidung z .168, puncak kepala y 1.0)
function diKepala(B) {
  let mesh; B.av.scene.traverse((o) => { if (!mesh && o.isSkinnedMesh && [].concat(o.material).some((m) => /head/i.test(m.name || ''))) mesh = o; });
  const sk = mesh.skeleton, i = sk.bones.findIndex((b) => /Head$/.test(b.name)), mata = sk.bones.findIndex((b) => /LEye$/.test(b.name)), g = new THREE.Group(), geser = new THREE.Group();
  sk.boneInverses[i].clone().multiply(mesh.bindMatrix).decompose(g.position, g.quaternion, g.scale); sk.bones[i].add(g); g.add(geser);
  if (mata >= 0) { const m = new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[mata].clone().invert()); geser.position.set(0, m.y - .855, m.z - .117); }
  return geser;
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .1, ...o });
const taruh = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = false; g.add(o); return o; };

function kacamata(B) {
  const g = diKepala(B), bingkai = mat('#ffb020', { roughness: .4 }), kaca = mat('#bfeaff', { transparent: true, opacity: .34, roughness: .05, metalness: .3 }), tali = mat('#2b2f36');
  for (const s of [-1, 1]) { taruh(g, new THREE.TorusGeometry(.031, .008, 8, 24), bingkai, s * .038, .856, .172, 0, s * .2); taruh(g, new THREE.CircleGeometry(.03, 24), kaca, s * .038, .856, .172, 0, s * .2); }
  taruh(g, new THREE.BoxGeometry(.018, .01, .012), bingkai, 0, .864, .178);
  const t = taruh(g, new THREE.TorusGeometry(.115, .008, 6, 40), tali, 0, .862, .038, Math.PI / 2); t.scale.set(1, 1.16, 1);
  return [g];
}

function topiKoki(B) {
  const g = diKepala(B), putih = mat('#fbfaf6', { roughness: .85, emissive: '#fbfaf6', emissiveIntensity: .12 });
  const isi = new THREE.Group(); isi.position.set(0, .93, .028); isi.rotation.x = -.14; g.add(isi);
  const pita = taruh(isi, new THREE.CylinderGeometry(.106, .108, .085, 32, 1, true), putih, 0, .015, 0); pita.material = putih.clone(); pita.material.side = THREE.DoubleSide; pita.scale.z = 1.1;
  taruh(isi, new THREE.SphereGeometry(.1, 24, 16), putih, 0, .105, 0).scale.set(1.05, .72, 1.05);
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; taruh(isi, new THREE.SphereGeometry(.058, 16, 12), putih, Math.sin(a) * .085, .11, Math.cos(a) * .085); }
  return [g];
}

function topengLas(B) {
  const g = diKepala(B), sendi = new THREE.Group(); sendi.position.set(0, .9, .038); g.add(sendi);
  const hitam = mat('#3a4250', { roughness: .38, metalness: .45, side: THREE.DoubleSide }), tepi = mat('#d9a520', { roughness: .4, metalness: .5 });
  const isi = new THREE.Group(); isi.position.set(0, -.9, -.038); sendi.add(isi);
  const cangkang = taruh(isi, new THREE.CylinderGeometry(.128, .112, .235, 28, 1, true, -1.45, 2.9), hitam, 0, .85, .04); cangkang.scale.z = 1.42;
  const tutup = taruh(isi, new THREE.TorusGeometry(.128, .009, 6, 32, 2.9), tepi, 0, .967, .04, Math.PI / 2, 0, Math.PI / 2 - 1.45); tutup.scale.set(1, 1.42, 1);
  taruh(isi, new THREE.BoxGeometry(.108, .058, .01), tepi, 0, .868, .222);
  taruh(isi, new THREE.BoxGeometry(.09, .042, .012), mat('#0c2f26', { roughness: .08, metalness: .6, emissive: '#1d7a5c', emissiveIntensity: .35 }), 0, .868, .224);
  for (const s of [-1, 1]) taruh(isi, new THREE.CylinderGeometry(.018, .018, .018, 12), tepi, s * .128, .9, .04, 0, 0, Math.PI / 2);
  const ikat = taruh(g, new THREE.TorusGeometry(.108, .01, 6, 40), hitam, 0, .91, .036, Math.PI / 2); ikat.scale.set(1, 1.15, 1);
  const a = [g]; a.sendi = sendi; return a;
}

const BUAT = {
  celemek_kerja: (B) => celemek(B, { warna: '#8b5a2b', jahit: '#e8c27a', tali: '#4a2f17' }),
  celemek_masak: (B) => celemek(B, { warna: '#f1e9d6', jahit: '#c0392b', tali: '#c0392b' }),
  sarung: (B) => sarung(B, '#c9903f'),
  sarung_panas: (B) => sarung(B, '#c8372d'),
  kacamata, topi_koki: topiKoki, topeng_las: topengLas,
};

// busana(S, tokoh, { celemek_kerja: [[t0,t1],...], ..., bukaTopeng: fn(t) -> 0 (turun) .. 1 (terangkat) })
export function busana(S, tokoh, jadwal) {
  const pasang = [];
  S.tunggu(tokoh.actor.ready.then(() => {
    const B = badan(tokoh.actor.avatar);
    for (const [nama, rentang] of Object.entries(jadwal)) { if (!BUAT[nama]) continue; const benda = BUAT[nama](B); pasang.push({ nama, benda, rentang }); }
  }));
  S.anim((t) => { for (const p of pasang) { const on = p.rentang.some(([a, b]) => t >= a && t < b); for (const o of p.benda) o.visible = on; if (p.benda.sendi && jadwal.bukaTopeng) p.benda.sendi.rotation.x = -1.75 * jadwal.bukaTopeng(t); } });
}
