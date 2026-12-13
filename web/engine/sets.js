// 3D sets built from zero in code. Each set: (scene) => { update(t), tint, exposure, bloom }. 1 unit = 1 metre, camera looks toward -z.
import * as THREE from "three";
import { rnd, planks, sand, grass, stone, weave, thatch, rug } from "./tex.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...(typeof o === "string" ? { color: o } : o) });
const inkMat = new THREE.MeshBasicMaterial({ color: "#1a0f10", side: THREE.BackSide });
/** add a mesh with a black ink edge (inverted hull, for centred convex shapes) */
function add(parent, geo, m, x = 0, y = 0, z = 0, { ink = 0.022, ry = 0, rx = 0, rz = 0, cast = true, receive = true } = {}) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = cast; o.receiveShadow = receive; parent.add(o);
  if (ink) { geo.computeBoundingBox(); const s = geo.boundingBox.getSize(V(0, 0, 0)), h = new THREE.Mesh(geo, inkMat); h.scale.set(1 + (2 * ink) / Math.max(s.x, 0.02), 1 + (2 * ink) / Math.max(s.y, 0.02), 1 + (2 * ink) / Math.max(s.z, 0.02)); o.add(h); }
  return o;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, n = 20) => new THREE.CylinderGeometry(r0, r1, h, n);
const ball = (r, n = 18) => new THREE.SphereGeometry(r, n, n);
const ground = (scene, map, size = 80, color = "#ffffff") => add(scene, new THREE.PlaneGeometry(size, size), mat({ map, color }), 0, 0, 0, { ink: 0, rx: -Math.PI / 2, cast: false });

function sky(scene, stops, { clouds = 0, cloudColor = "255,255,255", stars = 0, moon } = {}) {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 1024); stops.forEach(([p, col]) => gr.addColorStop(p, col)); g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < stars; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd(i, 3) * 0.6})`; g.fillRect(rnd(i, 1) * 2048, rnd(i, 2) * 420, 2, 2); }
  for (let i = 0; i < clouds; i++) {
    const cx = rnd(i, 11) * 2048, cy = 250 + rnd(i, 12) * 230, s = 40 + rnd(i, 13) * 80;
    for (let k = 0; k < 14; k++) { const x = cx + (rnd(k, i) - 0.5) * s * 4, y = cy + (rnd(k, i + 1) - 0.5) * s * 0.6, r = s * (0.3 + rnd(k, i + 2) * 0.55); const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${cloudColor},.5)`); rg.addColorStop(1, `rgba(${cloudColor},0)`); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(150, 40, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })));
  if (moon) { const m = new THREE.Mesh(ball(moon[3] ?? 2.6, 32), new THREE.MeshBasicMaterial({ color: "#fff6dc", fog: false })); m.position.set(moon[0], moon[1], moon[2]); scene.add(m); }
}
function lights(scene, { sun, sunI, sunPos, hemi, ground: gc, hemiI, shadow = 14 }) {
  scene.add(new THREE.HemisphereLight(hemi, gc, hemiI));
  const d = new THREE.DirectionalLight(sun, sunI); d.position.set(...sunPos); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  Object.assign(d.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 80 }); d.shadow.bias = -0.0005; d.shadow.normalBias = 0.03; scene.add(d);
}
/** flickering flame + warm light */
function fire(scene, x, y, z, size = 1, power = 14) {
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  const layers = [["#ff5a12", 0.3, 0.8], ["#ffa022", 0.22, 0.62], ["#ffe78a", 0.12, 0.4]].map(([c, r, h], i) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r * size, h * size, 9, 4, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.y = (h * size) / 2 + i * 0.02; g.add(m); return m; });
  const l = new THREE.PointLight("#ff9a3c", power, 12 * size, 1.6); l.position.y = 0.7 * size; g.add(l);
  const sparks = Array.from({ length: 14 }, (_, i) => { const s = new THREE.Mesh(ball(0.015 * size, 6), new THREE.MeshBasicMaterial({ color: "#ffd27a", fog: false })); g.add(s); return s; });
  return (t) => {
    layers.forEach((m, i) => { const k = 1 + 0.16 * Math.sin(t * (11 + i * 5) + i) + 0.09 * Math.sin(t * 23 + i * 2); m.scale.set(1, k, 1); m.position.y = (m.geometry.parameters.height * k) / 2; m.rotation.z = 0.08 * Math.sin(t * 7 + i); });
    l.intensity = power * (1 + 0.12 * Math.sin(t * 17) + 0.07 * Math.sin(t * 31));
    sparks.forEach((s, i) => { const p = (t * (0.5 + rnd(i, 1) * 0.5) + rnd(i, 2)) % 1; s.position.set((rnd(i, 3) - 0.5) * size * p, p * 1.9 * size + 0.3, (rnd(i, 4) - 0.5) * size * p); s.visible = p < 0.9; });
  };
}
function barrel(p, x, z, s = 1, wood = "#c5894a") {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); p.add(g);
  const pts = [[0.3, 0], [0.37, 0.22], [0.39, 0.45], [0.37, 0.68], [0.3, 0.9]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.LatheGeometry(pts, 20); body.translate(0, -0.45, 0);
  add(g, body, mat({ map: planks(wood, 3, 1, 4) }), 0, 0.45, 0, { ink: 0.02 });
  add(g, new THREE.CircleGeometry(0.3, 20), mat({ map: planks("#a86f38") }), 0, 0.9, 0, { ink: 0, rx: -Math.PI / 2 });
  for (const y of [0.18, 0.72]) add(g, new THREE.TorusGeometry(0.372, 0.028, 8, 24), mat("#2c211e"), 0, y, 0, { ink: 0, rx: Math.PI / 2 });
}
const crate = (p, x, z, s = 0.6, ry = 0, y = 0) => { const o = add(p, box(s, s, s), mat({ map: planks("#b97c3e", 1, 1, 8) }), x, y + s / 2, z, { ry }); for (const k of [-1, 1]) add(o, box(s * 1.04, s * 0.11, s * 1.04), mat("#6e4324"), 0, k * s * 0.39, 0, { ink: 0 }); };
function lantern(p, x, y, z, power = 6) {
  add(p, cyl(0.1, 0.12, 0.26, 8), new THREE.MeshBasicMaterial({ color: "#ffd980" }), x, y, z, { cast: false });
  for (const dy of [-0.16, 0.16]) add(p, cyl(dy > 0 ? 0.05 : 0.14, dy > 0 ? 0.16 : 0.1, 0.07, 8), mat("#3b2a1e"), x, y + dy, z, { cast: false });
  const l = new THREE.PointLight("#ffb257", power, 9, 1.7); l.position.set(x, y, z + 0.15); p.add(l);
}
/** a simple far-away house with a gable roof */
function house(p, x, z, ry, wall, roof, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); p.add(g);
  add(g, box(3.6, 2.3, 2.8), mat({ map: weave(wall, "#7a5a38", 3, 2) }), 0, 1.15, 0);
  const tri = new THREE.Shape([new THREE.Vector2(-2.3, 0), new THREE.Vector2(2.3, 0), new THREE.Vector2(0, 1.5)]);
  const gable = new THREE.ExtrudeGeometry(tri, { depth: 3.5, bevelEnabled: false }); gable.translate(0, -0.75, -1.75);
  add(g, gable, mat({ map: thatch(0.5, 0.5), color: roof }), 0, 3.0, 0, { ink: 0.04 });
  add(g, box(0.8, 1.5, 0.08), mat({ map: planks("#7a4a28") }), -0.7, 0.75, 1.42);
  add(g, box(0.8, 0.7, 0.08), mat("#2b3a55"), 0.9, 1.35, 1.42);
}
function tree(p, x, z, s = 1) {
  add(p, cyl(0.16 * s, 0.26 * s, 2 * s, 9), mat({ map: planks("#8a5a33") }), x, s, z);
  [[0, 2.5, 0, 1.05], [-0.7, 2.1, 0.2, 0.7], [0.75, 2.2, -0.1, 0.75], [0.1, 3.2, -0.1, 0.7]].forEach(([dx, dy, dz, r], i) => add(p, new THREE.IcosahedronGeometry(r * s, 2), mat({ color: ["#4f9a3c", "#3f8434", "#5aa844", "#68b64a"][i], flatShading: true }), x + dx * s, dy * s, z + dz * s, { ink: 0.035 }));
}

export const SETS = {
  /** night camp: campfire, tents, banners, barrels, moon */
  kemah(scene) {
    scene.fog = new THREE.Fog("#323d63", 9, 48);
    sky(scene, [[0, "#0c1230"], [0.42, "#27335c"], [0.52, "#4a5a86"], [1, "#4a5a86"]], { clouds: 26, cloudColor: "120,140,190", stars: 260, moon: [-9, 15, -80, 2.8] });
    lights(scene, { sun: "#9db4ff", sunI: 1.0, sunPos: [-8, 12, 6], hemi: "#8595d0", ground: "#4a3424", hemiI: 1.0 });
    ground(scene, sand("#a97c52", 30, 30));
    const flames = [fire(scene, 1.35, 0.05, -2.0, 1, 20), fire(scene, -5.5, 0.05, -7, 0.8, 12)];
    for (const [fx, fz, s] of [[1.35, -2.0, 1], [-5.5, -7, 0.8]]) {
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; add(scene, new THREE.DodecahedronGeometry(0.17 * s), mat({ color: "#7d6b5e", flatShading: true }), fx + Math.cos(a) * 0.55 * s, 0.09, fz + Math.sin(a) * 0.55 * s); }
      for (const a of [0.4, 2.5, 4.4]) add(scene, cyl(0.07 * s, 0.07 * s, 0.85 * s, 8), mat("#5a371f"), fx, 0.1, fz, { rz: Math.PI / 2, ry: a });
    }
    [[-3.4, -9, 2.0], [3.3, -8, 1.8], [0.5, -14, 2.6], [-11, -4, 2.0], [11, -13, 2.4]].forEach(([x, z, s], i) => {
      add(scene, new THREE.ConeGeometry(s * 1.25, s * 1.45, 8), mat({ map: weave(i % 2 ? "#cdb592" : "#e2d0ab", "#7c3a30", 6, 2) }), x, s * 0.72, z, { ink: 0.05, ry: i });
      add(scene, new THREE.ConeGeometry(s * 0.34, s * 0.75, 3), mat("#2a1c1c"), x, s * 0.37, z + s * 1.0, { ink: 0 });
    });
    const flags = [[-2.2, -5, "#8e2430"], [2.0, -5.6, "#26315f"], [7, -3, "#8e2430"], [-8, -10, "#26315f"]].map(([x, z, col]) => {
      add(scene, cyl(0.045, 0.06, 3.6, 8), mat("#4a3220"), x, 1.8, z);
      const f = add(scene, new THREE.PlaneGeometry(0.75, 1.9, 8, 10), mat({ map: weave(col, "#d9a84a", 1, 1), side: THREE.DoubleSide }), x + 0.43, 2.55, z, { ink: 0 });
      return { f, base: f.geometry.attributes.position.array.slice(), ph: x };
    });
    barrel(scene, -1.9, -2.8); barrel(scene, -2.5, -2.3, 0.85); barrel(scene, 2.5, -2.9); crate(scene, -1.3, -3.4, 0.7, 0.4); crate(scene, 2.0, -3.6, 0.6, -0.3);
    add(scene, box(1.9, 0.12, 0.42), mat({ map: planks("#9a6434", 3, 1) }), -1.6, 0.42, -2.0); for (const k of [-0.75, 0.75]) add(scene, box(0.14, 0.38, 0.34), mat("#6e4324"), -1.6 + k, 0.19, -2.0);
    for (let i = 0; i < 14; i++) add(scene, cyl(0.02, 0.02, 2.4, 5), mat("#4a3522"), -13 + rnd(i, 1) * 26, 1.2, -9 - rnd(i, 2) * 10, { rz: (rnd(i, 3) - 0.5) * 0.14 });
    for (let i = 0; i < 9; i++) add(scene, ball(6 + rnd(i, 5) * 6, 14), mat("#232c4a"), -56 + i * 14, -3, -55 - rnd(i, 6) * 12, { ink: 0, cast: false, receive: false });
    return { tint: "#e9dcd8", exposure: 1.05, bloom: 0.9, update(t) { flames.forEach((f, i) => f(t + i * 3)); for (const { f, base, ph } of flags) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 2.6 + base[i * 3] * 5 + base[i * 3 + 1] * 2 + ph) * 0.09 * (base[i * 3] + 0.4)); p.needsUpdate = true; } } };
  },
  /** ship deck by day: planks, red bulwark, mast with ropes, sea */
  kapal(scene) {
    scene.fog = new THREE.Fog("#a9d6f5", 30, 140);
    sky(scene, [[0, "#1f62c4"], [0.4, "#4d9be6"], [0.5, "#bfe3fa"], [1, "#bfe3fa"]], { clouds: 22 });
    lights(scene, { sun: "#fff1d0", sunI: 2.3, sunPos: [7, 11, 8], hemi: "#bcdcff", ground: "#8a5a38", hemiI: 1.0 });
    ground(scene, planks("#d69a52", 9, 3, 2), 16);
    const sea = add(scene, new THREE.PlaneGeometry(320, 320, 160, 160), mat({ color: "#1f78b8", roughness: 0.25, metalness: 0.1, flatShading: true }), 0, -2.2, 0, { ink: 0, rx: -Math.PI / 2, cast: false });
    const wall = (w, x, z, ry) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
      add(g, box(w, 0.62, 0.22), mat({ map: planks("#b92f27", w / 2, 1, 5) }), 0, 0.31, 0);
      add(g, box(w, 0.34, 0.2), mat({ map: planks("#1f6f6a", w / 2, 1, 6) }), 0, 0.79, 0);
      add(g, box(w + 0.1, 0.13, 0.34), mat({ map: planks("#e2ad5c", w / 2, 1, 7) }), 0, 1.02, 0);
      for (let i = -w / 2 + 0.3; i < w / 2; i += 1.3) add(g, box(0.16, 1.0, 0.3), mat("#7a4a26"), i, 0.5, 0);
    };
    wall(14, 0, -6.4, 0); wall(14, -6.2, 0, Math.PI / 2); wall(14, 6.2, 0, -Math.PI / 2);
    const mast = (x, z) => {
      add(scene, cyl(0.19, 0.25, 9, 16), mat({ map: planks("#c08a45", 2, 3, 9) }), x, 4.5, z);
      for (const y of [1.3, 3.4]) add(scene, cyl(0.265, 0.265, 0.16, 16), mat("#2c211e"), x, y, z, { ink: 0 });
      const sail = add(scene, new THREE.PlaneGeometry(5.2, 3.0, 24, 2), mat({ map: weave("#f4ead2", "#c23a2e", 4, 1), side: THREE.DoubleSide }), x, 6.4, z + 0.3, { ink: 0 });
      const p = sail.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos((p.getX(i) / 5.2) * Math.PI) * 0.55); sail.geometry.computeVertexNormals();
      add(scene, cyl(0.08, 0.08, 5.6, 10), mat("#8a5a30"), x, 7.95, z, { rz: Math.PI / 2 });
      for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { const a = V(x, 7.4, z), b = V(x + sx * (2.6 + k * 1.1), 1.0, z - 0.4), d = b.clone().sub(a), o = add(scene, cyl(0.022, 0.022, d.length(), 6), mat("#3a2a20"), 0, 0, 0, { ink: 0 }); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }
    };
    mast(-1.55, -4.2);
    barrel(scene, 1.9, -4.8); barrel(scene, 2.6, -4.3, 0.9); barrel(scene, -3.0, -2.4); crate(scene, 1.1, -5.4, 0.75, 0.2); crate(scene, -2.8, -4.9, 0.85, -0.4); crate(scene, -2.75, -4.85, 0.5, 0.3, 0.85);
    for (let i = 0; i < 4; i++) add(scene, ball(0.17), mat({ color: "#24232a", roughness: 0.35, metalness: 0.6 }), 4.8 + (i % 2) * 0.33, 0.17 + (i === 3 ? 0.26 : 0), -1.8 - Math.floor(i / 2) * 0.33);
    for (const [x, z, s] of [[-22, -90, 1], [30, -110, 1.6]]) add(scene, new THREE.DodecahedronGeometry(11 * s, 1), mat({ color: "#5d7f6c", flatShading: true }), x, -4, z, { ink: 0, cast: false });
    return { tint: "#ffffff", exposure: 1.0, bloom: 0.25, update(t) { const p = sea.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 0.35 + t * 1.6) * 0.3 + Math.sin(y * 0.5 - t * 1.2) * 0.25 + Math.sin((x + y) * 0.9 + t * 2.4) * 0.09); } p.needsUpdate = true; } };
  },
  /** warm wooden interior: window, lantern, rug, table, shelves */
  dalam(scene) {
    scene.background = new THREE.Color("#1d0f0a");
    lights(scene, { sun: "#ffd9a8", sunI: 0.9, sunPos: [3, 7, 6], hemi: "#ffd9b0", ground: "#5a2f1a", hemiI: 0.75, shadow: 8 });
    ground(scene, planks("#b2743c", 5, 2, 3), 14);
    add(scene, new THREE.PlaneGeometry(14, 6), mat({ map: planks("#d9a566", 5, 2, 11), color: "#ffffff" }), 0, 3, -3.6, { ink: 0 }).material.map.rotation = Math.PI / 2;
    for (const s of [-1, 1]) add(scene, new THREE.PlaneGeometry(9, 6), mat({ map: planks("#c48c50", 3, 2, 12) }), s * 4.6, 3, 0.8, { ink: 0, ry: -s * Math.PI / 2 });
    add(scene, box(9.2, 1.0, 0.16), mat({ map: planks("#2f6a4e", 6, 1, 13) }), 0, 0.5, -3.52);
    add(scene, box(9.2, 0.12, 0.24), mat("#7a4a26"), 0, 1.05, -3.5);
    for (const x of [-4.4, -1.55, 1.55, 4.4]) add(scene, box(0.24, 5, 0.24), mat({ map: planks("#8a5028", 1, 3, 14) }), x, 2.5, -3.45);
    add(scene, box(9.2, 0.3, 0.3), mat("#6e3d1f"), 0, 3.75, -3.4);
    // round window with the night outside
    add(scene, new THREE.CircleGeometry(0.62, 32), new THREE.MeshBasicMaterial({ color: "#2c3f8f" }), -1.15, 2.3, -3.5, { ink: 0 });
    add(scene, new THREE.CircleGeometry(0.13, 20), new THREE.MeshBasicMaterial({ color: "#fdf3cf" }), -0.98, 2.5, -3.49, { ink: 0 });
    add(scene, new THREE.TorusGeometry(0.66, 0.1, 12, 36), mat({ color: "#d69a3a", metalness: 0.5, roughness: 0.4 }), -1.15, 2.3, -3.46, { ink: 0 });
    lantern(scene, 0.55, 2.85, -2.9, 9); lantern(scene, -2.4, 2.9, -1.4, 6);
    add(scene, new THREE.PlaneGeometry(2.6, 3.9), mat({ map: rug() }), 0, 0.012, -0.1, { ink: 0, rx: -Math.PI / 2, cast: false });
    for (const y of [1.75, 2.45]) { add(scene, box(1.3, 0.09, 0.34), mat("#7a4a26"), 1.55, y, -3.35); for (let i = 0; i < 5; i++) add(scene, cyl(0.1, 0.12, 0.22 + rnd(i, y) * 0.22, 12), mat({ color: ["#c8702d", "#2f7d74", "#b03a34", "#e0b04a", "#5a62a8"][(i + Math.round(y)) % 5], roughness: 0.35 }), 1.05 + i * 0.25, y + 0.2, -3.33); }
    add(scene, box(1.1, 0.82, 0.6), mat({ map: planks("#9a5a2a", 2, 1, 15) }), 1.7, 0.41, -2.5); add(scene, box(1.22, 0.09, 0.7), mat({ map: planks("#d29a58", 2, 1, 16) }), 1.7, 0.86, -2.5);
    add(scene, cyl(0.25, 0.2, 0.34, 20), mat({ color: "#c8702d", roughness: 0.35, metalness: 0.4 }), 1.55, 1.07, -2.5);
    barrel(scene, -1.75, -2.9); crate(scene, -1.15, -3.1, 0.55, 0.3);
    return { tint: "#fff2e2", exposure: 1.0, bloom: 0.55, update() {} };
  },
  /** village square by day: joglo-like houses, trees, kentongan, bunting */
  desa(scene) {
    scene.fog = new THREE.Fog("#cfe6f2", 22, 90);
    sky(scene, [[0, "#3f86d8"], [0.42, "#8cc5ee"], [0.5, "#e4f3f8"], [1, "#e4f3f8"]], { clouds: 20 });
    lights(scene, { sun: "#ffeac2", sunI: 2.2, sunPos: [-7, 10, 7], hemi: "#c8e2ff", ground: "#8a6a45", hemiI: 0.95 });
    ground(scene, grass(26, 26));
    add(scene, new THREE.CircleGeometry(6.5, 40), mat({ map: sand("#cfa06c", 7, 7) }), 0, 0.008, -0.5, { ink: 0, rx: -Math.PI / 2, cast: false });
    house(scene, -4.2, -7.5, 0.35, "#e6cfa0", "#e9a06a"); house(scene, 4.3, -8, -0.4, "#d9b98a", "#d7805a"); house(scene, 0.2, -13, 0, "#eedfb8", "#c96a4a", 1.35);
    house(scene, -11, -3, 0.9, "#d3b183", "#d99465"); house(scene, 11, -3.5, -0.9, "#e6cfa0", "#c98052");
    for (const [x, z, s] of [[-8.5, -10, 1.3], [8.8, -11, 1.5], [-3.4, -10.5, 0.9], [13, -8, 1.2], [-13, -9, 1.4], [3.8, -15, 1.3]]) tree(scene, x, z, s);
    add(scene, box(1.2, 0.45, 1.2), mat({ map: stone() }), -2.3, 0.22, -2.8); add(scene, cyl(0.2, 0.2, 1.1, 14), mat({ map: planks("#a5672f") }), -2.3, 1.0, -2.8); add(scene, box(0.07, 0.6, 0.45), mat("#2b1a10"), -2.3, 1.0, -2.6, { ink: 0 });
    barrel(scene, 2.3, -3.1); crate(scene, 2.9, -2.4, 0.6, 0.4);
    const flags = [];
    for (const [y, z] of [[3.5, -4.5], [4.2, -8]]) for (let i = 0; i < 26; i++) { const x = -7 + i * 0.56, f = add(scene, new THREE.ConeGeometry(0.17, 0.34, 3), mat(["#d7263d", "#f4f1e8", "#1f6fc0", "#f2b134", "#2f9e5f"][i % 5]), x, y + ((x * x) / 49) * 0.7 - 0.7, z, { rx: Math.PI, ink: 0.012 }); f.scale.z = 0.15; flags.push(f); }
    return { tint: "#ffffff", exposure: 1.0, bloom: 0.2, update(t) { flags.forEach((f, i) => { f.rotation.z = Math.sin(t * 3 + i * 0.7) * 0.18; }); } };
  },
};
