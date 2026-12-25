import { THREE } from './mat.js';
import { clamp, lerp, smooth, easeInOut, easeOut, rad, noise1 } from './util.js';

const tmpBox = new THREE.Box3(), tmpV = new THREE.Vector3();
// Ukuran + pusat sasaran: orang -> tinggi tubuh; benda -> kotak pembatas
export function subjectInfo(world, on, part) {
  if (Array.isArray(on)) return { c: new THREE.Vector3(...on), size: 1, yaw: 0, obj: null };
  const obj = typeof on === 'string' ? world.items.get(on) : on;
  if (!obj) throw new Error('kamera: sasaran tidak ada: ' + on);
  obj.updateWorldMatrix(true, true);
  const p = obj.userData.person;
  if (p) {
    const h = p.height, pos = obj.getWorldPosition(new THREE.Vector3());
    const yaw = obj.rotation.y; const hp = p.head.getWorldPosition(new THREE.Vector3());
    if (part === 'head' || part === 'face') return { c: hp.clone().add(new THREE.Vector3(0, .02, 0)), size: .5 * p.look.scale, yaw: yaw + (p.head.rotation.y || 0), obj, person: p };
    if (part === 'hands') { const hd = p.R.wr.getWorldPosition(new THREE.Vector3()); return { c: hd, size: .5, yaw, obj, person: p }; }
    if (part === 'feet') return { c: pos.clone().add(new THREE.Vector3(0, .15, 0)), size: .6, yaw, obj, person: p };
    if (part === 'torso') return { c: pos.clone().add(new THREE.Vector3(0, p.midY ?? h * .6, 0)), size: p.camSize ? p.camSize * .6 : h * .5, yaw, obj, person: p };
    return { c: pos.clone().add(new THREE.Vector3(0, p.midY ?? h * .5, 0)), size: p.camSize ?? h, yaw, obj, person: p };
  }
  tmpBox.setFromObject(obj); const size = tmpBox.getSize(new THREE.Vector3()), c = tmpBox.getCenter(new THREE.Vector3());
  const vis = Math.max(size.y, Math.max(size.x, size.z) * .9);
  return { c, size: Math.max(.05, vis), dims: size, yaw: obj.rotation.y, obj };
}

// spec: {on, part, fill, az, el, dist, move, sweep, shake, roll, fov, from, to, look, off:[x,y,z], slide}
export function frameCamera(cam, world, spec, u, t, aspect) {
  const fov = (spec.fov || 48) * (spec.fovK || 1); cam.fov = fov; cam.aspect = aspect;
  let target, pos;
  const shake = spec.shake ?? .12;
  if (spec.from) { // terbang dari titik A ke B
    const k = easeInOut(u); const f = new THREE.Vector3(...spec.from), to = new THREE.Vector3(...spec.to);
    pos = f.lerp(to, k);
    if (spec.look) { target = Array.isArray(spec.look) ? new THREE.Vector3(...spec.look) : subjectInfo(world, spec.look, spec.part).c; }
    else target = pos.clone().add(new THREE.Vector3(0, 0, -10));
    if (spec.lookTo) { const lt = new THREE.Vector3(...spec.lookTo); target = target.clone().lerp(lt, k); }
  } else {
    const info = subjectInfo(world, spec.on, spec.part);
    const fill = spec.fill || .6; const tanH = Math.tan(rad(fov) / 2);
    let size = spec.size || info.size;
    let d = spec.dist || (size / (fill * 2 * tanH));
    const mv = spec.move || 'static', e = smooth(u);
    let az = (spec.az ?? 20), el = (spec.el ?? 6);
    if (mv === 'push') d *= lerp(1.3, .86, e); else if (mv === 'pull') d *= lerp(.82, 1.28, e);
    else if (mv === 'orbit') az += (spec.sweep ?? 50) * (e - .5); else if (mv === 'arc') { az += (spec.sweep ?? 40) * (e - .5); d *= lerp(1.15, .9, e); }
    else if (mv === 'crane') el += (spec.sweep ?? 35) * (e - .5) * -1; else if (mv === 'rise') { el = lerp(spec.el ?? 4, (spec.el ?? 4) + (spec.sweep ?? 40), e); d *= lerp(1, 1.15, e); }
    else if (mv === 'drop') { el = lerp((spec.el ?? 40), (spec.el ?? 40) - (spec.sweep ?? 40), e); }
    else if (mv === 'slide') { az += 0; }
    const baseYaw = spec.world ? 0 : (info.person ? info.yaw : (spec.rel ? info.yaw : 0));
    const a = baseYaw + rad(az), l = rad(el);
    target = info.c.clone(); if (spec.off) target.add(new THREE.Vector3(...spec.off));
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(l), Math.sin(l), Math.cos(a) * Math.cos(l));
    pos = target.clone().addScaledVector(dir, d);
    if (mv === 'slide') { const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); const s = (spec.slide ?? .8) * size; pos.addScaledVector(right, lerp(-s, s, e)); target.addScaledVector(right, lerp(-s, s, e) * .6); }
    // bidik sedikit di bawah tengah supaya subjek mengisi layar dengan nyaman di atas teks
    if (spec.lift !== 0) target.y += size * (spec.lift ?? 0);
  }
  // guncangan genggam deterministik
  if (shake > 0) { const s = shake * .06; pos.x += noise1(t * 1.3, 1) * s; pos.y += noise1(t * 1.7, 2) * s; pos.z += noise1(t * 1.1, 3) * s; target.x += noise1(t * 1.5, 4) * s * .8; target.y += noise1(t * 1.9, 5) * s * .8; }
  if (spec.bobK) { const dy = spec.bobK * pos.distanceTo(target); pos.y += dy; target.y += dy * .4; }
  pos.y = Math.max(pos.y, .12);
  cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(target);
  const roll = rad((spec.roll || 0) + (spec.rollTo != null ? lerp(0, spec.rollTo, smooth(u)) : 0)); if (roll) cam.rotateZ(roll);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return { target, pos };
}
// seberapa besar subjek tampak di layar (0..1 tinggi frame) dan apakah di dalam bingkai
export function screenCheck(cam, world, on, part) {
  const info = subjectInfo(world, on, part); const c = info.c.clone().project(cam);
  const dist = cam.position.distanceTo(info.c); const h = info.size / (2 * Math.tan(rad(cam.fov) / 2) * dist);
  return { x: c.x, y: c.y, behind: c.z > 1, fill: h, inFrame: Math.abs(c.x) < 1 && Math.abs(c.y) < 1 && c.z < 1 };
}
