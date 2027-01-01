// Lensa: latar buram (depth of field) untuk bidikan dekat dan lapisan awan untuk transisi menembus awan.
// Buram dihitung di setengah resolusi (murah untuk render CPU); piksel tajam tidak ikut "meleber" ke latar
// karena tiap sampel dibobot oleh tingkat buramnya sendiri.
import { THREE, clamp, smooth, ramp } from './bahan.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const KEDALAMAN = `uniform sampler2D tDalam; uniform float dekat, jauh, fokus, jarak, rentang;
  float buram(vec2 uv){ float d = texture2D(tDalam, uv).x; float z = (dekat * jauh) / (jauh - d * (jauh - dekat)); return clamp((z - fokus - jarak) / rentang, 0., 1.); }`;

export function lensaBuram(r, W, H) {
  const dalam = new THREE.DepthTexture(W, H); dalam.type = THREE.UnsignedIntType;
  const utama = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthTexture: dalam });
  const w2 = W >> 1, h2 = H >> 1, opsi = { type: THREE.HalfFloatType, depthBuffer: false };
  const a = new THREE.WebGLRenderTarget(w2, h2, opsi), b = new THREE.WebGLRenderTarget(w2, h2, opsi);
  const u = { tDalam: { value: dalam }, dekat: { value: .05 }, jauh: { value: 600 }, fokus: { value: 2 }, jarak: { value: .5 }, rentang: { value: 2.2 } };
  const bahan = (fragmentShader, lain, tone = false) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: { ...u, ...lain }, depthTest: false, depthWrite: false, toneMapped: tone });
  const kecil = bahan(`varying vec2 vUv; uniform sampler2D tWarna; ${KEDALAMAN}
    void main(){ float k = buram(vUv) + 1e-4; gl_FragColor = vec4(texture2D(tWarna, vUv).rgb * k, k); }`, { tWarna: { value: utama.texture } });
  const kabur = bahan(`varying vec2 vUv; uniform sampler2D tIn; uniform vec2 arah;
    void main(){ vec4 s = texture2D(tIn, vUv) * .2;
      s += (texture2D(tIn, vUv + arah) + texture2D(tIn, vUv - arah)) * .17;
      s += (texture2D(tIn, vUv + arah * 2.) + texture2D(tIn, vUv - arah * 2.)) * .13;
      s += (texture2D(tIn, vUv + arah * 3.) + texture2D(tIn, vUv - arah * 3.)) * .1;
      gl_FragColor = s; }`, { tIn: { value: null }, arah: { value: new THREE.Vector2() } });
  const akhir = bahan(`varying vec2 vUv; uniform sampler2D tWarna, tKabur; uniform float kuat; ${KEDALAMAN}
    void main(){ vec3 c = texture2D(tWarna, vUv).rgb;
      if (kuat > .001) { float k = smoothstep(0., .55, buram(vUv)) * kuat; if (k > .004) { vec4 s = texture2D(tKabur, vUv); if (s.a > 2e-4) c = mix(c, s.rgb / s.a, k); } }
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment> }`, { tWarna: { value: utama.texture }, tKabur: { value: a.texture }, kuat: { value: 0 } }, true);
  const adegan = new THREE.Scene(), kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), bidang = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), akhir);
  bidang.frustumCulled = false; adegan.add(bidang);
  const lewat = (m, tujuan) => { bidang.material = m; r.setRenderTarget(tujuan); r.render(adegan, kam); };
  return (scene, camera, fokus, kuat) => {
    r.setRenderTarget(utama); r.render(scene, camera);
    u.dekat.value = camera.near; u.jauh.value = camera.far; u.fokus.value = fokus; akhir.uniforms.kuat.value = kuat;
    if (kuat > .001) {
      const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
      const langkah = 1.7 * W / 720;
      lewat(kecil, a);
      for (const [dari, ke, dx, dy] of [[a, b, 1, 0], [b, a, 0, 1]]) { kabur.uniforms.tIn.value = dari.texture; kabur.uniforms.arah.value.set(dx * langkah / w2, dy * langkah / h2); lewat(kabur, ke); }
      r.shadowMap.autoUpdate = sh;
    }
    lewat(akhir, null);
  };
}

// awan: gumpalan menyerbu dari tengah ke luar lalu menutup layar tepat di titik potong
export function lapisAwan(W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;display:none';
  const g = c.getContext('2d');
  let s = 12345; const acak = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const gumpal = [0, 1, 2].map(() => { const p = document.createElement('canvas'); p.width = p.height = 256; const x = p.getContext('2d');
    const bola = (cx, cy, rr, warna, a) => { const gr = x.createRadialGradient(cx, cy, rr * .2, cx, cy, rr); gr.addColorStop(0, `rgba(${warna},${a})`); gr.addColorStop(.65, `rgba(${warna},${a * .8})`); gr.addColorStop(1, `rgba(${warna},0)`); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rr, 0, 6.3); x.fill(); };
    for (let i = 0; i < 16; i++) { const cx = 128 + (acak() - .5) * 130, cy = 140 + (acak() - .5) * 60, rr = 26 + acak() * 34; bola(cx, cy + 9, rr, '176,204,236', .8); bola(cx - 4, cy - 7, rr * .9, '255,255,255', .95); }
    return p; });
  const butir = Array.from({ length: 34 }, (_, i) => ({ a: i * 2.39996 + acak() * .5, r: .1 + Math.sqrt((i + .5) / 34) * .68, s: .55 + acak() * .55, p: i % 3, putar: (acak() - .5) * .6 }));
  const gambar = (t, daftar) => {
    let u = -1; for (const e of daftar) { const v = (t - e.t) / e.dur + .5; if (v > 0 && v < 1) u = v; }
    if (u < 0) { c.style.display = 'none'; return; }
    c.style.display = 'block'; g.clearRect(0, 0, W, H);
    const kabut = smooth(ramp(u, .2, .47)) * (1 - smooth(ramp(u, .55, .85)));
    g.globalAlpha = kabut; g.fillStyle = '#e4f1ff'; g.fillRect(0, 0, W, H);
    const alfa = smooth(ramp(u, 0, .3)) * (1 - smooth(ramp(u, .68, 1)));
    for (const b of butir) {
      const lari = .42 + 1.25 * u * u + .2 * u, x = W / 2 + Math.cos(b.a) * b.r * H * .62 * lari, y = H / 2 + Math.sin(b.a) * b.r * H * .68 * lari, ukuran = W * b.s * (.35 + 1.35 * u);
      g.globalAlpha = alfa; g.save(); g.translate(x, y); g.rotate(b.putar * u); g.drawImage(gumpal[b.p], -ukuran / 2, -ukuran / 2, ukuran, ukuran); g.restore();
    }
    g.globalAlpha = 1;
  };
  // 0..1: seberapa jauh kamera terangkat ke awan (puncak tepat di titik potong)
  const naik = (t, daftar) => { let k = 0; for (const e of daftar) { const d = Math.abs(t - e.t) / (e.dur * .55); if (d < 1) k = Math.max(k, smooth(clamp(1 - d))); } return k; };
  return { kanvas: c, gambar, naik };
}
