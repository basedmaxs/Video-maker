// GAYA PS2 (tahun 2000-an). Aktif dengan story.style = 'ps2' atau { name:'ps2', lines:480, levels:32, fog:[12,70], blob:true, snap:true, scan:false }.
//  - render resolusi rendah (lines = tinggi garis; lebar mengikuti 9:16), diperbesar tanpa penghalusan (piksel kasar, tepi bergerigi tanpa antialias)
//  - warna 15-bit (32 level per kanal) + dither Bayer 4x4, sedikit lebih jenuh dan kontras
//  - vertex dibulatkan ke grid piksel (poligon "bergoyang" khas PS2), tekstur lantai kecil & buram, kabut dekat (jarak pandang pendek)
//  - tanpa bayangan peta; tokoh diberi bayangan bulat (blob); bahan tokoh disederhanakan (tanpa normal map/IBL)
import { THREE, PS2 } from './mat.js';

export function parseStyle(s) {
  if (!s) return null; const o = typeof s === 'string' ? { name: s } : { ...s };
  if (o.name !== 'ps2' && o.name !== 'ps2-retro') return null;
  const retro = o.name === 'ps2-retro' || !!o.retro;
  // bersih (default): resolusi penuh + antialias, tema PS2 lewat arah seni (low-poly facet, tekstur kecil halus, kabut, blob, warna jenuh)
  // retro: tambahan efek konsol asli (piksel kasar, dither 15-bit, vertex goyang)
  return retro ? { lines: 480, levels: 32, fog: [18, 100], blob: true, snap: true, scan: false, sat: 1.14, tex: 64, flat: false, retro: true, ...o }
    : { lines: 0, levels: 0, fog: [22, 120], blob: true, snap: false, scan: false, sat: 1.12, tex: 128, flat: true, retro: false, ...o };
}

// Menyuntik potongan shader global (harus dipanggil SEBELUM render pertama). W,H = ukuran render internal.
export function enableShaders(cfg, W, H) {
  const C = THREE.ShaderChunk, def = `#define PS2_RES vec2(${W.toFixed(1)},${H.toFixed(1)})\n`;
  if (!C.__ps2) {
    C.__ps2 = true;
    if (cfg.snap) C.project_vertex += `
#ifdef PS2_RES_OFF
#else
${def}
  if (gl_Position.w > 0.01) { vec2 ndc = gl_Position.xy / gl_Position.w; ndc = (floor(ndc * PS2_RES * .5) + .5) / (PS2_RES * .5); gl_Position.xy = ndc * gl_Position.w; }
#endif
`;
    C.premultiplied_alpha_fragment += cfg.levels ? `
{
  vec2 q = mod(floor(gl_FragCoord.xy), 4.);
  vec2 a = mod(q, 2.), b = floor(q / 2.);
  float b2a = mod(a.x * 2. + a.y * 3., 4.), b2b = mod(b.x * 2. + b.y * 3., 4.);
  float bayer = (b2a * 4. + b2b) / 16.;
  vec3 c = gl_FragColor.rgb;
  c = (c - .5) * 1.07 + .5;
  float lum = dot(c, vec3(.299, .587, .114)); c = mix(vec3(lum), c, ${cfg.sat.toFixed(3)});
  float L = ${(cfg.levels - 1).toFixed(1)};
  gl_FragColor.rgb = clamp(floor(c * L + bayer) / L, 0., 1.);
}
` : `
{
  vec3 c = gl_FragColor.rgb; c = (c - .5) * 1.05 + .5; float lum = dot(c, vec3(.299, .587, .114));
  gl_FragColor.rgb = clamp(mix(vec3(lum), c, ${cfg.sat.toFixed(3)}), 0., 1.);
}
`;
  }
}

// kode GLSL yang sama untuk ShaderMaterial buatan sendiri (langit)
export const SKY_QUANT = (cfg) => !cfg.levels ? '' : `
  { vec2 q = mod(floor(gl_FragCoord.xy), 4.); vec2 a = mod(q, 2.), b = floor(q / 2.);
    float bayer = (mod(a.x * 2. + a.y * 3., 4.) * 4. + mod(b.x * 2. + b.y * 3., 4.)) / 16.; float L = ${(cfg.levels - 1).toFixed(1)};
    gl_FragColor.rgb = clamp(floor(gl_FragColor.rgb * L + bayer) / L, 0., 1.); }`;

// bayangan bulat di tanah (pengganti bayangan peta)
let blobTex = null;
export function blobShadow(radius = .5) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,.8)'); gr.addColorStop(.55, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(c); blobTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = .015; m.renderOrder = 1; m.name = 'blob'; return m;
}

// tekstur lantai/dinding: kecilkan lalu tampilkan tanpa mipmap (berkilau & buram seperti konsol lama)
export function crunchTexture(t, size = 64) {
  const src = t.image; if (!src || !src.width) return t; const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(src, 0, 0, size, size);
  const n = new THREE.CanvasTexture(c); n.colorSpace = t.colorSpace; n.wrapS = t.wrapS; n.wrapT = t.wrapT; n.repeat.copy(t.repeat); n.flipY = t.flipY; n.generateMipmaps = false; n.minFilter = THREE.LinearFilter; n.magFilter = THREE.LinearFilter; return n;
}

// sederhanakan bahan tokoh agar serasi dengan dunia (tanpa normal map / IBL / kilap)
export function ps2Material(m, size = 512) {
  m.normalMap = null; m.roughnessMap = null; m.metalnessMap = null; m.envMap = null; m.envMapIntensity = 0; m.roughness = 1; m.metalness = 0;
  if (m.emissiveMap) m.emissiveIntensity = .05; m.alphaToCoverage = false; if (m.map && !m.userData.hair && !m.alphaTest) { const n = crunchTexture(m.map, size); if (n !== m.map) { m.map = n; if (m.emissiveMap) m.emissiveMap = n; } } m.needsUpdate = true;
}
export { PS2 };
