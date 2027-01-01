// Sutradara gaya 'terang' (v32): satu dunia, satu kamera yang tidak pernah dipotong (kecuali diagram), benda merakit diri,
// label penjelas, angka, caption kecil dengan kata penting berwarna. Cerita menulis koreografinya di story.build(S).
// Seluruh keadaan adalah fungsi waktu, jadi render per potongan dan urutan acak menghasilkan gambar yang sama.
import { THREE, V, clamp, lerp, smooth, smoother, ramp, backOut } from './bahan.js';
import { potongTeks } from '../director.js';
import { lensaBuram, lapisAwan } from './lensa.js';

const norm = (s) => (s || '').trim().split(/\s+/).filter(Boolean);
const polos = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, '');

// Render memakai CPU (SwiftShader): bahan dunia yang bukan logam diganti Lambert. Tampilannya hampir sama,
// biaya per pikselnya jauh lebih murah. Logam, kulit tokoh, dan bahan ber-shader khusus tetap apa adanya.
function ringankan(scene) {
  const cache = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return; const m = o.material;
    if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.userData.tetap || m.metalness > .05 || Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) return;
    let l = cache.get(m);
    if (!l) { l = new THREE.MeshLambertMaterial({ color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, side: m.side, alphaTest: m.alphaTest, vertexColors: m.vertexColors, flatShading: m.flatShading, transparent: m.transparent, opacity: m.opacity }); cache.set(m, l); }
    o.material = l;
  });
}

function linimasa(story, words) {
  let wi = 0, lalu = 0; const shots = [];
  story.shots.forEach((sh, i) => {
    const toks = norm(sh.say), ws = words.slice(wi, wi + toks.length); wi += toks.length;
    if (ws.length < toks.length) throw new Error(`shot ${i + 1}: kata kurang di words.json (${ws.length}/${toks.length})`);
    const o = { ...sh, i, toks, words: ws }; o.t0 = i === 0 ? 0 : Math.max(lalu, ws[0].s - (sh.lead ?? .1)); if (i && o.t0 < shots[i - 1].t0 + .5) o.t0 = shots[i - 1].t0 + .5; shots.push(o); lalu = o.t0;
  });
  shots.forEach((o, i) => { o.t1 = shots[i + 1] ? shots[i + 1].t0 : o.words[o.words.length - 1].e + (story.tail ?? .9); });
  return shots;
}

export async function mulai(story, words, ui, Wd, Ht) {
  const shots = linimasa(story, words), duration = shots[shots.length - 1].t1, fps = story.fps || 30;
  const st = document.getElementById('st'); st.classList.add('terang');
  const garis = document.createElement('div'); garis.id = 'garis'; garis.style.inset = '0'; st.insertBefore(garis, ui.labels);
  await Promise.all(['600', '700', '800'].map((w) => document.fonts.load(`${w} 40px Poppins`)));
  ui.cap.style.fontSize = Wd * .056 + 'px'; ui.labels.style.fontSize = Wd * .044 + 'px'; ui.hud.style.fontSize = Wd * .072 + 'px';

  const r = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  r.setPixelRatio(1); r.setSize(Wd, Ht, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#cdeaff', 34, 130);
  const camera = new THREE.PerspectiveCamera(42, Wd / Ht, .05, 600);
  const hemi = new THREE.HemisphereLight('#d9efff', '#6f8a45', 1.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d2', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0003; sun.shadow.normalBias = .02; sun.shadow.radius = 3; scene.add(sun, sun.target);
  const isi = new THREE.DirectionalLight('#bfd8ff', .55); isi.position.set(-5, 3, 4); scene.add(isi);
  // peta lingkungan sederhana untuk pantulan logam
  { const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; void main(){ float y = p.y; vec3 c = y > 0. ? mix(vec3(.82,.9,1.), vec3(.25,.5,.95), y) : mix(vec3(.55,.6,.4), vec3(.2,.25,.12), -y); c += vec3(1.6,1.5,1.3) * pow(max(dot(p, normalize(vec3(.5,.7,.5))), 0.), 24.); gl_FragColor = vec4(c,1.); }' })));
    const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(es, .03).texture; pm.dispose(); scene.environmentIntensity = .55; }

  const anim = [], akhir = [], pascaKamera = [], dasar = new Map(), items = new Map(), people = new Map(), tokoh = [], kunci = [], label = [], angka = [], sfx = [], kilat = [], sisip = [], rona = [], siap = [], awan = [];
  const catat = (o) => { if (!dasar.has(o)) dasar.set(o, { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), v: o.visible }); return o; };
  const waktu = (n, k = 0) => { const s = shots[n - 1]; const w = s.words[Math.min(k, s.words.length - 1)]; return w.s; };

  const S = {
    THREE, scene, camera, renderer: r, sun, hemi, shots, duration, items, people,
    shot: (n) => shots[n - 1], w: waktu, t0: (n) => shots[n - 1].t0, t1: (n) => shots[n - 1].t1,
    nama: (id, o) => (items.set(id, o), o),
    daftar: catat,
    anim: (fn) => anim.push(fn), akhir: (fn) => akhir.push(fn), tunggu: (p) => siap.push(p),
    pascaKamera: (fn) => pascaKamera.push(fn), // fn(t, kamera) setelah kamera diposisikan
    // bagian datang merakit diri: terbang dari `dari` (offset), berputar, lalu mengunci dengan sedikit lewat batas
    muncul(o, t, { dari = [0, .7, 0], dur = .42, putar = [0, 0, 0], skala = .25, bunyi = null, keras = -12 } = {}) {
      catat(o);
      anim.push((tt) => {
        const k = (tt - t) / dur; if (k < 0) { o.visible = false; return; }
        if (k >= 1) return;
        const e = backOut(k), s = smoother(Math.min(1, k * 1.6));
        o.position.x += dari[0] * (1 - e); o.position.y += dari[1] * (1 - e); o.position.z += dari[2] * (1 - e);
        o.rotation.x += putar[0] * (1 - e); o.rotation.y += putar[1] * (1 - e); o.rotation.z += putar[2] * (1 - e);
        o.scale.multiplyScalar(lerp(skala, 1, s));
      });
      if (bunyi) sfx.push({ n: bunyi, t: t + dur * .72, gain: keras });
    },
    hilang(o, t) { catat(o); anim.push((tt) => { if (tt >= t) o.visible = false; }); },
    tampil(o, t0, t1 = 1e9) { catat(o); anim.push((tt) => { o.visible = tt >= t0 && tt < t1; }); },
    sfx: (n, t, gain = -10, dur) => sfx.push({ n, t, gain, dur }),
    kilat: (t, kuat = .85) => kilat.push({ t, kuat }),
    kamera: (k) => kunci.push(k),
    label: (l) => label.push(l),
    angka: (a) => angka.push(a),
    // gelembung sisipan bulat: kamera kedua yang memperlihatkan detail. di = [x, y] pecahan layar (pusat), r = jari-jari pecahan lebar
    sisipan: (s) => sisip.push(s),
    // semburat warna sesaat (mis. merah saat panas)
    rona: (x) => rona.push(x),
    // transisi menembus awan di waktu t: kamera terangkat, awan menutup layar, adegan baru muncul di baliknya
    awan: (t, o = {}) => { awan.push({ t, dur: o.dur ?? .8 }); sfx.push({ n: 'whoosh', t: t - (o.dur ?? .8) * .45, gain: o.gain ?? -10 }); },
    tokoh(t) { tokoh.push(t); people.set(t.id, t.actor); siap.push(t.actor.ready); return t; },
  };
  await story.build(S);
  await Promise.all(siap);
  ringankan(scene);
  for (const t of tokoh) t.actor.mats?.forEach((m) => { m.envMap = scene.environment; m.envMapIntensity *= 1.3; m.needsUpdate = true; });
  kunci.sort((a, b) => a.t - b.t);
  kunci.forEach((k, i) => { const nx = kunci[i + 1]; k.m = Math.min(k.m ?? 1.1, nx ? nx.t - k.t : 1e9); });

  // ---- label penunjuk
  for (const l of label) {
    l.el = document.createElement('div'); l.el.className = 'lab2 ' + (l.warna || ''); if (l.kecil) { const k = document.createElement('small'); k.textContent = l.kecil; l.el.appendChild(k); } const b = document.createElement('b'); b.textContent = l.teks; l.el.appendChild(b); ui.labels.appendChild(l.el);
    l.gr = document.createElement('div'); l.gr.className = 'gr'; l.tk = document.createElement('div'); l.tk.className = 'tk'; garis.append(l.gr, l.tk);
  }
  for (const a of angka) { a.el = document.createElement('div'); a.el.className = 'hudt ang ' + (a.warna || ''); ui.hud.appendChild(a.el); }

  // ---- gelembung sisipan dan semburat
  const kam2 = new THREE.PerspectiveCamera(36, 1, .03, 600);
  for (const s of sisip) {
    const px = Math.round((s.r ?? .19) * Wd * 2); s.px = px;
    const c = document.createElement('canvas'); c.width = c.height = px; c.className = 'sisip'; ui.labels.appendChild(c); s.kanvas = c; s.g = c.getContext('2d');
    c.style.width = c.style.height = px + 'px';
  }
  const lapisRona = document.createElement('div'); lapisRona.style.cssText = 'inset:0;mix-blend-mode:multiply;opacity:0'; st.insertBefore(lapisRona, garis);
  const gambarSisipan = (t, s) => {
    const k = backOut(ramp(t, s.t0, s.t0 + .28)) * (1 - ramp(t, s.t1 - .16, s.t1));
    const tg = typeof s.tg === 'function' ? s.tg(t) : V(...s.tg), az = (s.az + 6 * (t - s.t0)) * Math.PI / 180, el = s.el * Math.PI / 180;
    kam2.fov = s.fov ?? 36; kam2.updateProjectionMatrix();
    kam2.position.set(tg.x + s.d * Math.cos(el) * Math.sin(az), tg.y + s.d * Math.sin(el), tg.z + s.d * Math.cos(el) * Math.cos(az)); kam2.lookAt(tg);
    r.setScissorTest(true); r.setViewport(0, 0, s.px, s.px); r.setScissor(0, 0, s.px, s.px); r.render(scene, kam2);
    const g = s.g, h = s.px / 2; g.clearRect(0, 0, s.px, s.px); g.save(); g.beginPath(); g.arc(h, h, h - 2, 0, 6.2832); g.clip(); g.drawImage(r.domElement, 0, Ht - s.px, s.px, s.px, 0, 0, s.px, s.px); g.restore();
    r.setScissorTest(false); r.setViewport(0, 0, Wd, Ht);
    s.kanvas.style.left = s.di[0] * Wd - h + 'px'; s.kanvas.style.top = s.di[1] * Ht - h + 'px'; s.kanvas.style.transform = `scale(${k.toFixed(3)})`;
  };

  // ---- caption
  const warnaKata = new Map(Object.entries(story.warna || {}).flatMap(([w, daftar]) => daftar.map((k) => [k, w])));
  const caps = [];
  shots.forEach((s) => { for (const g of potongTeks(s.toks)) caps.push({ t: s.words[g.a].s - .03, akhir: s.words[g.b - 1].e, kata: s.toks.slice(g.a, g.b) }); });
  let capKini = -2;
  const pasangCap = (i) => { if (i === capKini) return; capKini = i; ui.cap.innerHTML = ''; if (i < 0) return;
    for (const tk of caps[i].kata) { const sp = document.createElement('span'); sp.textContent = tk; const w = warnaKata.get(polos(tk)); if (w) sp.className = 'c-' + w; ui.cap.append(sp, document.createTextNode(' ')); }
    ui.cap.style.fontSize = Wd * .056 * Math.min(1, 19 / caps[i].kata.join(' ').length) + 'px'; };

  const lensa = lensaBuram(r, Wd, Ht), mega = lapisAwan(Wd, Ht); st.insertBefore(mega.kanvas, ui.cap);
  const D = { cur: { i: 0 }, stage: { camera }, curWorld: { items, people } };
  const pos = (k, t) => {
    const u = t - k.t, tg = typeof k.tg === 'function' ? k.tg(t) : V(...k.tg);
    return { tg, az: (k.az + (k.daz ?? 2.8) * u) * Math.PI / 180, el: (k.el + (k.del ?? 0) * u) * Math.PI / 180, d: k.d * Math.max(.75, 1 - (k.dorong ?? .02) * u), fov: k.fov ?? 42 };
  };
  const kameraDi = (t) => {
    let i = 0; while (i + 1 < kunci.length && kunci[i + 1].t <= t) i++;
    const k = kunci[i]; let c = pos(k, t);
    if (i > 0 && !k.cut && t < k.t + k.m) {
      const a = pos(kunci[i - 1], t), e = smoother((t - k.t) / k.m);
      const daz = Math.atan2(Math.sin(c.az - a.az), Math.cos(c.az - a.az));
      c = { tg: a.tg.clone().lerp(c.tg, e), az: a.az + daz * e, el: lerp(a.el, c.el, e), d: lerp(a.d, c.d, e), fov: lerp(a.fov, c.fov, e) };
    }
    return c;
  };

  const proj = V();
  const seek = (t) => {
    t = clamp(t, 0, duration - 1e-3);
    let si = 0; while (si + 1 < shots.length && shots[si + 1].t0 <= t) si++; D.cur = { i: si };
    for (const [o, b] of dasar) { o.position.copy(b.p); o.quaternion.copy(b.q); o.scale.copy(b.s); o.visible = b.v; }
    for (const f of anim) f(t);
    for (const k of tokoh) k.update(t);
    for (const f of akhir) f(t);
    // kamera + sedikit napas tangan
    const c = kameraDi(t);
    const terbang = mega.naik(t, awan); if (terbang) { c.tg = c.tg.clone(); c.tg.y += .55 * terbang; c.el += .3 * terbang; c.d *= 1 + .5 * terbang; }
    camera.fov = c.fov; camera.updateProjectionMatrix();
    camera.position.set(c.tg.x + c.d * Math.cos(c.el) * Math.sin(c.az), c.tg.y + c.d * Math.sin(c.el), c.tg.z + c.d * Math.cos(c.el) * Math.cos(c.az));
    camera.position.x += Math.sin(t * 1.9) * .006 + Math.sin(t * 3.7) * .002; camera.position.y += Math.sin(t * 2.3 + 1) * .005;
    camera.lookAt(c.tg); camera.updateMatrixWorld(true);
    for (const f of pascaKamera) f(t, camera);
    // bayangan matahari mengikuti area yang dilihat
    const sc = sun.shadow.camera, rad = clamp(c.d * 1.25, 2.4, 9); sc.left = -rad; sc.right = rad; sc.top = rad; sc.bottom = -rad; sc.near = 1; sc.far = 60; sc.updateProjectionMatrix();
    const langkah = rad * 2 / 1024; const px = Math.round(c.tg.x / langkah) * langkah, pz = Math.round(c.tg.z / langkah) * langkah;
    sun.target.position.set(px, 0, pz); sun.position.set(px, 0, pz).addScaledVector(S.arahMatahari || V(.45, .75, .5).normalize(), 25); sun.target.updateMatrixWorld();
    for (const k of tokoh) k.actor.postFace?.(camera.position, []);
    // label
    const layar = (p) => { proj.copy(p).project(camera); return proj.z < 1 ? [(proj.x + 1) / 2 * Wd, (1 - proj.y) / 2 * Ht] : null; };
    for (const l of label) {
      const hidup = t >= l.t0 && t < l.t1; const p = hidup && layar(typeof l.di === 'function' ? l.di(t) : V(...l.di));
      if (!p) { l.el.style.display = l.gr.style.display = l.tk.style.display = 'none'; continue; }
      l.el.style.display = 'block'; l.el.style.opacity = 1 - ramp(t, l.t1 - .2, l.t1); const k = backOut(ramp(t, l.t0, l.t0 + .25)) * (1 - ramp(t, l.t1 - .12, l.t1));
      const w = l.el.offsetWidth, h = l.el.offsetHeight;
      let cx = clamp(p[0] + l.geser[0] * Wd, w / 2 + Wd * .03, Wd * .97 - w / 2), cy = clamp(p[1] + l.geser[1] * Wd, h / 2 + Ht * .04, Ht * .64 - h / 2);
      l.el.style.left = cx - w / 2 + 'px'; l.el.style.top = cy - h / 2 + 'px'; l.el.style.transform = `scale(${k.toFixed(3)})`;
      const ax = cx, ay = cy + (cy < p[1] ? h / 2 : -h / 2), dx = p[0] - ax, dy = p[1] - ay, L = Math.hypot(dx, dy);
      l.gr.style.display = l.tk.style.display = k > .6 ? 'block' : 'none';
      l.gr.style.left = ax + 'px'; l.gr.style.top = ay + 'px'; l.gr.style.width = L + 'px'; l.gr.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      l.tk.style.left = p[0] + 'px'; l.tk.style.top = p[1] + 'px';
    }
    for (const a of angka) {
      const hidup = t >= a.t0 && t < a.t1; a.el.style.display = hidup ? 'block' : 'none'; if (!hidup) continue;
      const v = lerp(a.dari, a.ke, smooth(ramp(t, a.t0 + .1, a.t0 + .1 + a.dur))); a.el.textContent = a.fmt.replace('{n}', Math.round(v));
      a.el.style.transform = `scale(${backOut(ramp(t, a.t0, a.t0 + .22)).toFixed(3)})`;
      a.el.style.color = a.ubahWarna ? '#' + new THREE.Color(a.ubahWarna[0]).lerp(new THREE.Color(a.ubahWarna[1]), ramp(v, Math.min(a.dari, a.ke), Math.max(a.dari, a.ke))).getHexString() : '';
    }
    let ci = -1; while (ci + 1 < caps.length && caps[ci + 1].t <= t) ci++; pasangCap(ci);
    let f = 0; for (const k of kilat) if (t >= k.t - .08 && t < k.t + .22) f = Math.max(f, k.kuat * (t < k.t ? ramp(t, k.t - .08, k.t) : 1 - ramp(t, k.t, k.t + .22)));
    ui.flash.style.background = '#fff'; ui.flash.style.opacity = f;
    let sr = 0, wr = null; for (const x of rona) if (t >= x.t0 && t < x.t1) { const v = (x.kuat ?? .25) * ramp(t, x.t0, x.t0 + .4) * (1 - ramp(t, x.t1 - .3, x.t1)); if (v > sr) { sr = v; wr = x.warna || '#ff5a30'; } }
    lapisRona.style.background = wr || 'none'; lapisRona.style.opacity = sr;
    let aktif = null; for (const s of sisip) { const on = t >= s.t0 && t < s.t1; s.kanvas.style.display = on ? 'block' : 'none'; if (on) aktif = s; }
    if (window.__tanpaGambar) scene.updateMatrixWorld(); // periksa.py hanya butuh keadaan adegan
    else {
      r.shadowMap.autoUpdate = true;
      if (aktif) { gambarSisipan(t, aktif); r.shadowMap.autoUpdate = false; }
      // latar buram hanya pada bidikan dekat; bisa dipaksa lewat kunci kamera { buram: 0..1 }
      let i = 0; while (i + 1 < kunci.length && kunci[i + 1].t <= t) i++;
      const kuat = kunci[i].buram ?? smooth(ramp(c.d, 3.25, 2.45));
      lensa(scene, camera, camera.position.distanceTo(c.tg), kuat * (1 - terbang));
      mega.gambar(t, awan);
    }
  };
  D.seek = seek;
  const alatSfx = () => sfx.map((e) => ({ n: e.n, t: Math.max(0, e.t), dur: e.dur, vol: Math.pow(10, (e.gain + 5) / 20) })).sort((a, b) => a.t - b.t);
  seek(0);
  window.api = { ready: true, D, seek, duration, fps, shots: shots.map((s) => ({ i: s.i, t0: s.t0, t1: s.t1, say: s.say, sfx: [], set: s.set || 'halaman' })), alatSfx, check: () => null, err: null };
}
