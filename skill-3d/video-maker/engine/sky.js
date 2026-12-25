import { THREE, M, PS2 } from './mat.js';
import { SKY_QUANT } from './ps2.js';
import { rng, rad } from './util.js';

// Langit lengkung dengan gradasi + matahari/bulan, awan bergumpal, dan cahaya yang cocok.
export const SKIES = {
  day:     { top: '#2f7de1', mid: '#7fc0ff', hor: '#e6f4ff', sun: [35, 38], sunCol: '#fff3c4', hemiSky: '#bfe0ff', hemiGnd: '#7a6a45', hemi: 1.9, sunI: 2.6, fog: '#cfe6fa', fogN: 40, fogF: 220, cloud: '#ffffff', clouds: 22, exp: 1.0 },
  sunset:  { top: '#3b3f8f', mid: '#f08a6b', hor: '#ffd08a', sun: [150, 20], sunCol: '#ffb866', hemiSky: '#ffb490', hemiGnd: '#5a3a4a', hemi: 1.7, sunI: 2.8, fog: '#f4b08a', fogN: 30, fogF: 180, cloud: '#ffb2a0', clouds: 26, exp: 1.0 },
  storm:   { top: '#222a3a', mid: '#4a566c', hor: '#8794a8', sun: [30, 30], sunCol: '#b8c4d8', hemiSky: '#8a98b2', hemiGnd: '#3a3d45', hemi: 1.5, sunI: 1.3, fog: '#6c788c', fogN: 25, fogF: 150, cloud: '#444c5c', clouds: 40, exp: .95 },
  night:   { top: '#0a1030', mid: '#1c2c66', hor: '#3d56a0', sun: [60, 42], sunCol: '#cfe0ff', hemiSky: '#8fa6ff', hemiGnd: '#4a528a', hemi: 2.7, sunI: 2.0, fog: '#18214a', fogN: 25, fogF: 160, cloud: '#2a3566', clouds: 10, exp: 1.1, stars: true, moon: true },
  dawn:    { top: '#5a63b8', mid: '#f3a6b6', hor: '#ffe3b0', sun: [120, 6], sunCol: '#ffd9a0', hemiSky: '#ffd1c4', hemiGnd: '#6b5a58', hemi: 1.7, sunI: 2.4, fog: '#f7cdb7', fogN: 30, fogF: 190, cloud: '#ffd0cf', clouds: 18, exp: 1.0 },
  overcast:{ top: '#7d8796', mid: '#a9b2bf', hor: '#d6dce4', sun: [40, 50], sunCol: '#e8edf5', hemiSky: '#cdd6e2', hemiGnd: '#7b7f86', hemi: 2.0, sunI: 1.2, fog: '#c8d0da', fogN: 30, fogF: 170, cloud: '#c3cad6', clouds: 34, exp: 1.0 },
  indoor:  { top: '#1b2547', mid: '#1b2547', hor: '#1b2547', sun: [40, 70], sunCol: '#e8f0ff', hemiSky: '#dfe8ff', hemiGnd: '#8a93b8', hemi: 2.6, sunI: 1.8, fog: '#1b2547', fogN: 40, fogF: 140, cloud: '#26262c', clouds: 0, exp: 1.0 },
  space:   { top: '#02030a', mid: '#05081a', hor: '#0a1030', sun: [50, 30], sunCol: '#fff8e0', hemiSky: '#6070a0', hemiGnd: '#101018', hemi: .8, sunI: 2.6, fog: '#02030a', fogN: 200, fogF: 900, cloud: '#02030a', clouds: 0, exp: 1.0, stars: true },
  sea:     { top: '#1f78d6', mid: '#7ec8f0', hor: '#f1fbff', sun: [60, 30], sunCol: '#fff6d0', hemiSky: '#c4e6ff', hemiGnd: '#2a6e8a', hemi: 1.9, sunI: 2.5, fog: '#d7effb', fogN: 60, fogF: 320, cloud: '#ffffff', clouds: 16, exp: 1.0 },
};

const skyMat = (c) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(c.top) }, mid: { value: new THREE.Color(c.mid) }, hor: { value: new THREE.Color(c.hor) },
    sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color(c.sunCol) }, stars: { value: c.stars ? 1 : 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vP; uniform vec3 top,mid,hor,sunCol,sunDir; uniform float stars;
    float h(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
    void main(){ float y = clamp(vP.y,-0.2,1.0);
      vec3 c = mix(hor, mid, smoothstep(0.0,0.28,y)); c = mix(c, top, smoothstep(0.22,0.9,y));
      float d = max(dot(normalize(vP), normalize(sunDir)),0.0);
      c += sunCol*(pow(d,900.)*3.0 + pow(d,40.)*0.35 + pow(d,6.)*0.12);
      if(stars>0.5 && y>0.05){ vec3 q = floor(normalize(vP)*180.); float s = step(0.9965,h(q)); c += vec3(s)*smoothstep(0.05,0.4,y); }
      gl_FragColor = vec4(c,1.);${PS2.on ? SKY_QUANT(PS2.cfg) : ''} }`,
});

export function buildSky(name, scene) {
  const c = SKIES[name] || SKIES.day;
  const g = new THREE.Group(); g.name = 'sky';
  const sun = new THREE.Vector3(Math.cos(rad(c.sun[1])) * Math.sin(rad(c.sun[0])), Math.sin(rad(c.sun[1])), Math.cos(rad(c.sun[1])) * Math.cos(rad(c.sun[0]))).normalize();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), skyMat(c));
  dome.material.uniforms.sunDir.value.copy(sun); dome.renderOrder = -10; dome.frustumCulled = false; g.add(dome);
  const r = rng(name.length * 31 + 7);
  const cm = new THREE.MeshLambertMaterial({ color: c.cloud, fog: false, emissive: c.cloud, emissiveIntensity: name === 'night' ? .15 : .55 });
  for (let i = 0; i < c.clouds; i++) {
    const cl = new THREE.Group(); const az = r() * Math.PI * 2, el = rad(r.range(6, 38)), R = r.range(250, 420);
    const n = r.int(4, 8);
    for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r.range(14, 30), 1), cm); s.position.set(k * r.range(16, 26) - n * 10, r.range(-3, 6), r.range(-8, 8)); s.scale.y = .55; cl.add(s); }
    cl.position.set(Math.cos(el) * Math.sin(az) * R, Math.sin(el) * R, Math.cos(el) * Math.cos(az) * R); cl.lookAt(0, 0, 0); cl.userData.drift = r.range(.4, 1.2); g.add(cl);
  }
  if (c.moon) { const m = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 14), new THREE.MeshBasicMaterial({ color: '#f4f1d8', fog: false })); m.position.copy(sun).multiplyScalar(480); g.add(m); }
  scene.add(g);
  return { cfg: c, sunDir: sun, group: g };
}
export function applyLights(sky, lights, scene, renderer) {
  const c = sky.cfg;
  lights.hemi.color.set(c.hemiSky); lights.hemi.groundColor.set(c.hemiGnd); lights.hemi.intensity = c.hemi;
  lights.sun.color.set(c.sunCol); lights.sun.intensity = c.sunI; lights.sunDir = sky.sunDir;
  scene.fog = new THREE.Fog(c.fog, c.fogN, c.fogF); scene.background = new THREE.Color(c.fog);
  renderer.toneMappingExposure = c.exp;
}
