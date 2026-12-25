import { THREE, PS2 } from './mat.js';
import { parseStyle, enableShaders, crunchTexture } from './ps2.js';
import { buildSky, applyLights, SKIES } from './sky.js';

// Panggung: renderer, adegan, cahaya, bayangan. Satu instance dipakai semua shot.
export class Stage {
  constructor(canvas, W, H, style) {
    this.W = W; this.H = H; const ps = this.ps2 = parseStyle(style); let rw = W, rh = H;
    if (ps) { if (ps.lines) { rh = ps.lines; rw = Math.round(rh * W / H); canvas.style.imageRendering = 'pixelated'; } enableShaders(ps, rw, rh); PS2.on = true; PS2.cfg = ps; PS2.flat = !!ps.flat; PS2.crunch = (t) => crunchTexture(t, ps.tex || 64); }
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !(ps && ps.lines), preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(rw, rh, false);
    r.shadowMap.enabled = !ps; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, W / H, .05, 900);
    const hemi = new THREE.HemisphereLight('#fff', '#888', 1);
    const sun = new THREE.DirectionalLight('#fff', 2); sun.castShadow = !ps;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
    // cahaya potret untuk tokoh (v5): lampu utama hangat dari kiri-atas kamera + lampu tepi dingin dari belakang; keduanya mengikuti kamera
    const key = new THREE.DirectionalLight('#fff0dc', .75), rim = new THREE.DirectionalLight('#cfe3ff', .9);
    this.lights = { hemi, sun, key, rim }; this.scene.add(hemi, sun, sun.target, key, key.target, rim, rim.target);
    this.envCache = new Map();
    this.sets = new Map(); this.active = null;
  }
  // arahkan bayangan matahari agar menutupi area yang dilihat kamera
  fitShadow(center, radius = 22) {
    const { sun } = this.lights; const dir = this.active?.sky?.sunDir; if (!dir) return;
    const sc = sun.shadow.camera; sc.left = -radius; sc.right = radius; sc.top = radius; sc.bottom = -radius; sc.near = 1; sc.far = radius * 6 + 100; sc.updateProjectionMatrix();
    sun.target.position.copy(center); sun.position.copy(center).addScaledVector(dir, radius * 2.6 + 40); sun.target.updateMatrixWorld();
  }
  // lampu potret: dipanggil tiap frame setelah kamera ditempatkan (murni fungsi kamera, aman untuk render paralel)
  portrait(target) {
    const cam = this.camera, { key, rim } = this.lights; const f = new THREE.Vector3(); cam.getWorldDirection(f);
    const r = new THREE.Vector3().crossVectors(f, cam.up).normalize(), u = new THREE.Vector3().crossVectors(r, f).normalize();
    key.position.copy(target).addScaledVector(f, -7).addScaledVector(r, -4.2).addScaledVector(u, 4.6); key.target.position.copy(target);
    rim.position.copy(target).addScaledVector(f, 7).addScaledVector(r, 4.5).addScaledVector(u, 3.6); rim.target.position.copy(target);
    const k = this.active?.sky?.cfg; const lum = k ? Math.min(1.25, .55 + (k.hemi || 1.5) * .3) : 1; key.intensity = .75 * lum; rim.intensity = .9 * lum;
  }
  // peta lingkungan (IBL) untuk kulit, mata, rambut, kain: gradasi langit + matahari + dua softbox; dibuat sekali per langit
  envFor(name, cfg) {
    if (this.envCache.has(name)) return this.envCache.get(name);
    const sc = new THREE.Scene(), C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: C(cfg.top, 1.25) }, mid: { value: C(cfg.mid, 1.1) }, hor: { value: C(cfg.hor, 1.15) }, gnd: { value: C(cfg.hemiGnd, .75) } },
      vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 v; uniform vec3 top,mid,hor,gnd; void main(){ float y=v.y; vec3 c = y>0. ? mix(hor, mix(mid, top, smoothstep(.25,.95,y)), smoothstep(0.,.3,y)) : mix(hor, gnd, smoothstep(0.,.5,-y)); gl_FragColor = vec4(c,1.); }' }));
    sc.add(dome);
    const lamp = (w, h, pos, col, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(col, k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); sc.add(m); };
    const sd = cfg.sun || [35, 38]; const az = sd[0] * Math.PI / 180, el = sd[1] * Math.PI / 180;
    lamp(9, 9, [Math.cos(el) * Math.sin(az) * 32, Math.sin(el) * 32, Math.cos(el) * Math.cos(az) * 32], cfg.sunCol, 9);   // matahari
    lamp(14, 9, [-18, 16, 22], '#fff2e0', 2.6);                                                                     // softbox utama
    lamp(10, 12, [24, 10, -20], '#dbe9ff', 2.2);                                                                    // tepi
    const pm = new THREE.PMREMGenerator(this.renderer); const tex = pm.fromScene(sc, .035).texture; pm.dispose();
    this.envCache.set(name, tex); return tex;
  }
  render() { this.renderer.render(this.scene, this.camera); }
}
export { SKIES };
