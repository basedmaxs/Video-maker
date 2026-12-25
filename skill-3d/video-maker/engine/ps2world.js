// Penata dunia otomatis (v11): tanah berkontur + warna bercak/jalan, buih pantai, sebar benda (instancing), dan preset dunia.
import { THREE, mat, paint, rng } from './ps2paint.js';
import { smooth } from './util.js';
import { canvasTex } from './mat.js';

// ---------- derau halus deterministik ----------
const hash = (x, z, s) => { const v = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
export function noise2(x, z, s = 1) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export const fbm = (x, z, s = 1, o = 3) => { let a = 0, k = .5, f = 1; for (let i = 0; i < o; i++) { a += (noise2(x * f, z * f, s + i * 7) - .5) * 2 * k; k *= .5; f *= 2.03; } return a; };

const mix = (a, b, t) => { t = Math.max(0, Math.min(1, t)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const distSeg = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };

// ---------- tanah ----------
export function makeTerrain(o = {}) {
  const kind = o.kind || 'island', S = o.size || 240, seg = o.seg || 150, seed = o.seed || 3, amp = o.amp ?? 1.8, sea = o.sea ?? -.6;
  const flat = { c: [0, 0], r: 15, ramp: 14, ...(o.flat || {}) }, R = o.R || 34, Wd = o.W || 12, paths = o.paths || [], pw = o.pathWidth || 1.1;
  const C = { sand: hex(o.sand || '#ecd8a2'), wet: hex('#c4aa72'), grass: hex(o.grass || '#69a843'), grass2: hex('#4f9438'), dirt: hex(o.dirt || '#b48c58'), rock: hex('#8f939c'), sea1: hex('#69b8b4'), sea2: hex('#2f7f98'), dune: hex('#e8b668'), dune2: hex('#c98b4a') };
  const heightAt = (x, z) => {
    const d = Math.hypot(x - flat.c[0], z - flat.c[1]), ramp = smooth((d - flat.r) / flat.ramp); let h = 0;
    if (kind === 'island') { const dd = Math.hypot(x, z); h = Math.pow(fbm(x * .06, z * .06, seed) * .5 + .5, 1.3) * amp * ramp * (1 - smooth((dd - R * .8) / (R * .3))) + .25 * ramp * fbm(x * .3, z * .3, seed + 4); h -= (o.drop ?? 3.2) * smooth((dd - R) / Wd); h += Math.max(0, 1 - dd / R) * .0; }
    else if (kind === 'desert') h = (fbm(x * .035, z * .035, seed) * amp * 1.6 + Math.sin(x * .09 + fbm(x * .02, z * .02, seed) * 5) * amp * .25) * ramp;
    else h = (fbm(x * .05, z * .05, seed) * amp + fbm(x * .2, z * .2, seed + 2) * .18) * ramp;
    return h; };
  const g = new THREE.PlaneGeometry(S, S, seg, seg); g.rotateX(-Math.PI / 2); const p = g.attributes.position, n = p.count, cols = new Float32Array(n * 3), cell = S / seg, rj = rng(seed + 9);
  for (let i = 0; i < n; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); const nm = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), z = p.getZ(i), h = p.getY(i), slope = 1 - nm.getY(i), dd = Math.hypot(x, z), patch = fbm(x * .11, z * .11, seed + 11) * .5 + .5, patch2 = noise2(x * .5, z * .5, seed + 5); let c;
    if (kind === 'island') {
      if (h < sea) c = mix(C.sea1, C.sea2, (sea - h) / 2.5);
      else { c = mix(C.wet, C.sand, (h - sea) / .45); const gi = smooth((h - .3) / .45) * .9 + (patch > .62 ? (patch - .62) * 3 : 0) * smooth((dd - 4) / 8) + (patch2 > .8 && dd > 8 ? .5 : 0); c = mix(c, mix(C.grass, C.grass2, patch2 * .8), Math.min(1, gi) * (dd < R * .92 ? 1 : 0)); }
    } else if (kind === 'desert') { c = mix(C.dune, C.dune2, patch * .9 + Math.sin(x * .45 + z * .12 + patch * 4) * .15); c = mix(c, C.dirt, (patch2 > .86 ? .5 : 0)); }
    else { c = mix(C.grass, C.grass2, patch * .9 + patch2 * .2); c = mix(c, C.dirt, patch > .72 ? (patch - .72) * 3.2 : 0); c = mix(c, hex('#8ec654'), smooth((patch2 - .85) * 5) * .6); }
    if (slope > .08 && kind !== 'desert') c = mix(c, C.rock, (slope - .08) * 5);
    for (const path of paths) for (let k = 0; k < path.length - 1; k++) { const dpt = distSeg(x, z, path[k][0], path[k][1], path[k + 1][0], path[k + 1][1]); if (dpt < pw * 2) c = mix(c, mix(C.dirt, C.wet, noise2(x * 1.3, z * 1.3, seed) * .4), 1 - smooth((dpt - pw * .7) / (pw * 1.3))); }
    const j = 1 + (rj() - .5) * .08 + (noise2(x * 2.2, z * 2.2, seed + 1) - .5) * .06; cols[i * 3] = c[0] * j; cols[i * 3 + 1] = c[1] * j; cols[i * 3 + 2] = c[2] * j;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const tex = paint('detail', { repeat: [S / 7, S / 7], size: 128, seed: 5 });
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, vertexColors: true })); m.receiveShadow = true; m.userData.decor = true;
  return { mesh: m, heightAt, kind, R, sea, flat };
}

// garis pantai: cincin buih mengikuti kontur h=sea (dicari dari sinar dari tengah)
export function makeShoreline(heightAt, { sea = -.6, R = 34, width = 1.6, rays = 96, y, cx = 0, cz = 0, color = '#ffffff' } = {}) {
  const pts = []; for (let i = 0; i < rays; i++) { const a = i / rays * 6.2832, dx = Math.cos(a), dz = Math.sin(a); let rr = R * 1.7, found = null; for (; rr > 1; rr -= .25) if (heightAt(cx + dx * rr, cz + dz * rr) >= sea) { found = rr; break; } pts.push(found ?? R); }
  const rings = new THREE.Group(); const mats = [];
  for (let layer = 0; layer < 2; layer++) {
    const pos = [], uv = [], idx = [], w = width * (layer ? 1.7 : 1), off = layer ? .45 : 0;
    for (let i = 0; i <= rays; i++) { const a = (i % rays) / rays * 6.2832, rr = pts[i % rays] + off; pos.push(cx + Math.cos(a) * (rr - w * .35), 0, cz + Math.sin(a) * (rr - w * .35), cx + Math.cos(a) * (rr + w * .65), 0, cz + Math.sin(a) * (rr + w * .65)); uv.push(i / rays * 14, 0, i / rays * 14, 1); }
    for (let i = 0; i < rays; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const t = paint('foam', { repeat: [1, 1], size: 128, seed: 3 }); const mt = new THREE.MeshBasicMaterial({ map: t, color, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .85 }); mats.push(mt);
    const m = new THREE.Mesh(g, mt); m.position.y = (y ?? sea) + .03 + layer * .005; rings.add(m); }
  rings.userData.decor = true;
  rings.userData.update = (t) => { rings.children.forEach((m, i) => { const k = Math.sin(t * .9 + i * 2.2); m.scale.set(1 + k * .012, 1, 1 + k * .012); mats[i].opacity = .62 + .3 * Math.sin(t * 1.1 + i * 1.9); }); };
  return rings;
}

// ---------- sebar benda (instancing) ----------
const BLOB = new Set(['rock2', 'rocks2', 'bush2', 'crate2', 'barrel2', 'log2', 'stump2', 'tent2', 'hut', 'driftwood', 'mushroom']);
let _bg, _bm; const blobGeo = () => _bg ||= new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
const blobMat = () => _bm ||= new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(.6, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
export function scatterImpl(W, PROPS, kind, o = {}) {
  const make = PROPS[kind]; if (!make) throw new Error('scatter: benda tidak dikenal: ' + kind);
  const r = rng(o.seed || 21), n = o.n || 20, area = o.area || [-30, -30, 30, 30], avoid = (o.avoid || []).concat(W._clear || []).map((a) => typeof a === 'string' ? (() => { const it = W.items.get(a); return it ? [it.position.x, it.position.z, 1.6] : null; })() : a).filter(Boolean);
  const hAt = W.heightAt || (() => 0), sc = o.s == null ? [1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s], hMin = o.hMin ?? -1e9, hMax = o.hMax ?? 1e9, slopeMax = o.slopeMax ?? 1e9, minD = o.min || 0;
  const inArea = (x, z) => Array.isArray(area) ? (x >= area[0] && x <= area[2] && z >= area[1] && z <= area[3]) : (() => { const d = Math.hypot(x - area.c[0], z - area.c[1]); return d <= area.r && d >= (area.r0 || 0); })();
  const sample = () => { if (Array.isArray(area)) return [r.range(area[0], area[2]), r.range(area[1], area[3])]; const a = r() * 6.2832, d = Math.sqrt(r.range((area.r0 || 0) ** 2, area.r ** 2)); return [area.c[0] + Math.cos(a) * d, area.c[1] + Math.sin(a) * d]; };
  const centers = []; if (o.cluster) for (let i = 0; i < (o.cluster.k || 4); i++) centers.push(sample());
  const pts = [];
  for (let i = 0, guard = 0; pts.length < n && guard < n * 40; guard++) {
    let [x, z] = sample(); if (centers.length) { const c = r.pick(centers), cr = o.cluster.r || 4, a = r() * 6.2832, d = Math.abs((r() + r() + r()) / 3 - .5) * 2 * cr; x = c[0] + Math.cos(a) * d; z = c[1] + Math.sin(a) * d; if (!inArea(x, z)) continue; }
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
    const h = hAt(x, z); if (h < hMin || h > hMax) continue; if (slopeMax < 1e8) { const e = .6, dx = hAt(x + e, z) - hAt(x - e, z), dz = hAt(x, z + e) - hAt(x, z - e); if (Math.hypot(dx, dz) / (2 * e) > slopeMax) continue; }
    if (o.where && !o.where(x, z, h)) continue; if (minD && pts.some((q) => Math.hypot(q.x - x, q.z - z) < minD)) continue;
    pts.push({ x, z, h, rot: o.rot === false ? 0 : r() * 6.2832, s: r.range(sc[0], sc[1]), tx: (o.tilt ? r.range(-o.tilt, o.tilt) : 0) * Math.PI / 180, tz: (o.tilt ? r.range(-o.tilt, o.tilt) : 0) * Math.PI / 180, v: 0 }); i++;
  }
  const nv = Math.max(1, o.variants || 3), variants = [];
  for (let v = 0; v < nv; v++) variants.push(make({ ...(o.opts || {}), seed: (o.seed || 21) * 13 + v * 5 + 1 }));
  const root = new THREE.Group(); root.userData.decor = !o.solid; const animated = variants.some((g) => { let a = !!g.userData.update; g.traverse((c) => { if (c.userData.update) a = true; }); return a; });
  if (animated || o.instance === false) { pts.forEach((p, i) => { const g = make({ ...(o.opts || {}), seed: (o.seed || 21) + i }); g.position.set(p.x, p.h + (o.y || 0), p.z); g.rotation.y = p.rot; g.scale.setScalar(p.s); root.add(g); if (g.userData.update) W.updaters.push({ obj: g, fn: g.userData.update }); g.traverse((c) => { if (c !== g && c.userData.update) W.updaters.push({ obj: c, fn: c.userData.update }); }); }); return root; }
  pts.forEach((p, i) => { p.v = i % nv; });
  const T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), Vp = new THREE.Vector3(), Vs = new THREE.Vector3(), col = new THREE.Color();
  variants.forEach((vg, v) => { vg.updateMatrixWorld(true); const mine = pts.filter((p) => p.v === v); if (!mine.length) return;
    vg.traverse((m) => { if (!m.isMesh) return; const im = new THREE.InstancedMesh(m.geometry, m.material, mine.length); const rel = m.matrixWorld;
      mine.forEach((p, k) => { E.set(p.tx, p.rot, p.tz, 'YXZ'); Q.setFromEuler(E); Vp.set(p.x, p.h + (o.y || 0), p.z); Vs.setScalar(p.s); T.compose(Vp, Q, Vs).multiply(rel); im.setMatrixAt(k, T); if (o.jitter) { const j = 1 + (hash(p.x, p.z, 3) - .5) * o.jitter * 2; col.setRGB(j, j, j); im.setColorAt(k, col); } });
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; root.add(im); }); });
  // bayangan bulat lembut di bawah benda besar supaya tidak tampak melayang (bayangan peta jauh dari kamera tidak ada)
  if (o.blob ?? BLOB.has(kind)) variants.forEach((vg, v) => { const mine = pts.filter((p) => p.v === v); if (!mine.length) return; const bb = new THREE.Box3().setFromObject(vg), rad = Math.max(.15, Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * .5 * (o.blobK || 1));
    const im = new THREE.InstancedMesh(blobGeo(), blobMat(), mine.length); mine.forEach((p, k) => { Vp.set(p.x, p.h + (o.y || 0) + .03, p.z); Vs.setScalar(rad * p.s * 1.25); T.compose(Vp, Q.identity(), Vs); im.setMatrixAt(k, T); }); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.renderOrder = 1; root.add(im); });
  root.userData.count = pts.length; root.userData.points = pts.map((p) => [p.x, p.z]); return root;
}

// ---------- preset dunia ----------
// o: { seed, density (1), flat (jari-jari area datar, 15), clear:[[x,z,r]...] area bebas, sea:true, R, paths:[[[x,z],...]] }
export function dressImpl(W, PROPS, preset, o = {}) {
  const d = o.density ?? 1, seed = o.seed || 7, fl = o.flat ?? 15, nn = (k) => Math.max(1, Math.round(k * d)); W._clear = (o.clear || []).slice(); const added = [];
  const S = (kind, opt) => { const g = scatterImpl(W, PROPS, kind, { seed: seed + added.length * 3, ...opt }); const id = (o.id || 'dress') + ':' + kind + '#' + (added.length); W.group.add(g); W._reg(id, g); added.push(id); return g; };
  const disc = (r0, r1) => ({ c: [0, 0], r: r1, r0 });
  if (preset === 'pantai') {
    const R = o.R || 34, T = W.terrain({ kind: 'island', R, seed, flat: { r: fl, ramp: 13 }, amp: o.amp ?? 1.7, paths: o.paths, sand: o.sand, size: Math.max(220, R * 7) });
    if (o.sea !== false) { W.add('sea', { size: 600, at: [0, T.sea, 0] }, 'laut'); W.shoreline({ R }); }
    S('palm2', { n: nn(22), area: disc(fl - 5, R * .85), cluster: { k: 5, r: 8 }, hMin: -.05, s: [.85, 1.3], variants: 4, opts: { h: 5.5 }, min: 3 });
    S('bush2', { n: nn(14), area: disc(fl - 3, R * .85), hMin: .1, s: [.8, 1.4], variants: 3, jitter: .06, opts: { flower: '#ff7aa0' }, cluster: { k: 4, r: 5 } });
    S('fern', { n: nn(18), area: disc(fl, R * .8), hMin: .2, s: [.8, 1.3], variants: 2 });
    S('grass', { n: nn(260), area: disc(3, R * .86), hMin: -.05, s: [.7, 1.4], variants: 3, jitter: .08, cluster: { k: 14, r: 5 } });
    S('flower2', { n: nn(26), area: disc(5, R * .8), hMin: .1, s: [.9, 1.3], variants: 3, cluster: { k: 5, r: 3.5 } });
    S('rocks2', { n: nn(9), area: disc(fl - 4, R * 1.02), hMin: -.4, s: [.8, 1.6], variants: 4, min: 4 });
    S('rock2', { n: nn(14), area: disc(5, R * 1.0), hMin: -.4, s: [.18, .45], variants: 4, opts: { s: 1 } });
    S('shell', { n: nn(40), area: disc(R * .5, R * 1.02), hMin: -.4, hMax: .35, s: [.8, 1.6], variants: 2, rot: true, jitter: .05 });
    S('starfish', { n: nn(8), area: disc(R * .55, R * 1.02), hMin: -.5, hMax: .1, variants: 2 });
    S('driftwood', { n: nn(5), area: disc(R * .55, R * 1.0), hMin: -.3, hMax: .3, s: [.7, 1.3], variants: 3 });
    S('coconut', { n: nn(8), area: disc(fl + 1, R * .8), hMin: .1, variants: 1 });
    W.add('crab', { at: [8, -7], seed: 2 }, 'kepiting1'); W.add('crab', { at: [-9, 9], seed: 5, rot: 90 }, 'kepiting2');
    W.add('gull', { n: 4, r: 16, h: 10, seed: seed }, 'camar');
  } else if (preset === 'hutan') {
    const T = W.terrain({ kind: 'grass', seed, flat: { r: fl, ramp: 12 }, amp: o.amp ?? 4, paths: o.paths, size: 260, seg: 150 }); const R = o.R || 56;
    S('tree2', { n: nn(150), area: disc(fl + 1, R), cluster: { k: 16, r: 11 }, s: [.8, 1.6], variants: 5, opts: { h: 5.5 }, min: 2.8, jitter: .06 });
    S('tree2', { n: nn(12), area: disc(fl - 2, fl + 12), s: [.7, 1.1], variants: 3, opts: { h: 4.2, autumn: !!o.autumn }, min: 4 });
    S('bush2', { n: nn(70), area: disc(fl - 4, R), s: [.8, 1.5], variants: 3, jitter: .06, opts: { flower: '#ffd23f' }, cluster: { k: 12, r: 6 } });
    S('fern', { n: nn(140), area: disc(fl - 6, R), s: [.8, 1.5], variants: 2, cluster: { k: 14, r: 7 } });
    S('grass', { n: nn(520), area: disc(2, R * .9), s: [.8, 1.5], variants: 3, jitter: .1, cluster: { k: 24, r: 5 } });
    S('flower2', { n: nn(70), area: disc(4, R * .8), s: [.9, 1.3], variants: 3, cluster: { k: 10, r: 3 } });
    S('rocks2', { n: nn(22), area: disc(fl - 4, R), s: [.7, 1.5], variants: 4, opts: { moss: true }, min: 4 });
    S('mushroom', { n: nn(36), area: disc(fl - 6, R * .8), variants: 3, s: [.9, 1.6], cluster: { k: 8, r: 3 } });
    S('log2', { n: nn(10), area: disc(fl - 2, R * .8), variants: 2, s: [.8, 1.3] }); S('stump2', { n: nn(10), area: disc(fl - 2, R * .8), variants: 1, s: [.8, 1.3] });
    W.add('gull', { n: 3, r: 20, h: 13, seed }, 'burung');
  } else throw new Error("dress: preset tidak dikenal '" + preset + "' (pantai | hutan | gurun)");
  return added;
}
