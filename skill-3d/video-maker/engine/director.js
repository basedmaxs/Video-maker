import { siapkanTokoh, gerakTokoh, dekatkan, hadapKamera, pandang, KERJA } from './tokoh.js';
import { THREE } from './mat.js';
import { Stage } from './stage.js';
import { World, PROPS } from './world.js';
import { frameCamera, subjectInfo, screenCheck } from './camera.js';
import { rencana, bingkaiNarator } from './narrator.js';
import { rencanaFarm, bingkaiFarm } from './farming.js';
import { kunciHalus, bingkaiHalus } from './halus.js';
import { FX } from './fx.js';
import { bersihAlat, sfxAlat } from './fisika.js';
import { ACTIONS } from './motion.js';
import { sfxAksi } from './fisika_tangan.js';
import { clamp, lerp, smooth, easeOut, backOut, rad } from './util.js';

const norm = (s) => (s || '').trim().split(/\s+/).filter(Boolean);
// teks kata: satu baris, paling banyak 3 kata sekali tampil (v23)
const KATA_MAKS = 3, HURUF_MAKS = 17;
export function potongTeks(toks) { // -> [{a, b}] (indeks kata a..b-1); tidak melewati tanda baca, panjang potongan diratakan
  const out = [];
  for (let a = 0, i = 0; i < toks.length; i++) {
    if (i < toks.length - 1 && !/[.,!?:;]$/.test(toks[i])) continue;
    const n = i + 1 - a, best = [0], cut = [];
    for (let j = 1; j <= n; j++) { best[j] = Infinity; for (let k = Math.max(0, j - KATA_MAKS); k < j; k++) {
      const len = toks.slice(a + k, a + j).join(' ').length; if (j - k > 1 && len > HURUF_MAKS) continue;
      const c = best[k] + 1000 + (HURUF_MAKS - Math.min(len, HURUF_MAKS)) ** 2; if (c < best[j]) { best[j] = c; cut[j] = k; } } }
    const g = []; for (let j = n; j > 0; j = cut[j]) g.unshift({ a: a + cut[j], b: a + j });
    out.push(...g); a = i + 1;
  }
  return out;
}

// gaya farming: SEMUA pergantian gambar jatuh pada satu kisi tetap (tiap `tiap` ketukan); animasi muncul & efek suara pada ketukan
function kunciKisi(shots, f) {
  const G = f.tiap * f.T;
  for (let i = 1; i < shots.length; i++) {
    const o = shots[i], pv = shots[i - 1], akhir = pv.words.length ? pv.words[pv.words.length - 1].e : -1, mulai = o.words.length ? o.words[0].s : o.t0;
    const k = Math.floor((o.t0 - f.off) / G), biaya = (c) => Math.max(0, akhir - c) + Math.max(0, c - mulai) + .01 * Math.abs(c - o.t0);
    const calon = [k, k + 1].map((n) => f.off + n * G).filter((c) => c >= pv.t0 + G - 1e-6);
    o.t0 = calon.length ? calon.sort((a, b) => biaya(a) - biaya(b))[0] : f.off + Math.ceil((pv.t0 + G - f.off) / G - 1e-6) * G;
  }
  shots.forEach((o, i) => {
    const t1 = shots[i + 1] ? shots[i + 1].t0 : o.t1;
    const keKetukan = (at) => Math.max(0, Math.min(f.off + Math.round((o.t0 + at - f.off) / f.T) * f.T - o.t0, t1 - o.t0 - f.T));
    const geser = (e) => (e && typeof e === 'object' && e.at ? { ...e, at: keKetukan(e.at) } : e);
    if (o.do) o.do = o.do.map(geser);
    if (o.sfx) o.sfx = o.sfx.map(geser);
  });
}

export class Director {
  constructor(canvas, ui, W, H, style) { this.stage = new Stage(canvas, W, H, style); this.ui = ui; this.W = W; this.H = H; this.worlds = new Map(); this.fx = new FX(this.stage); this.cur = null; this.curWorld = null; }
  // ---- timeline dari kata-kata bertanda waktu
  load(story, words) {
    this.story = story; this.fps = story.fps || 30;
    let wi = 0; const shots = []; let tcur = 0;
    story.shots.forEach((sh, i) => {
      const toks = norm(sh.say || ''); const ws = words.slice(wi, wi + toks.length); wi += toks.length;
      if (toks.length && ws.length < toks.length) throw new Error(`shot ${i + 1}: kata kurang di words.json (${ws.length}/${toks.length})`);
      const o = { ...sh, i, toks, words: ws };
      o.t0 = i === 0 ? 0 : Math.max(tcur, (ws.length ? ws[0].s : tcur) - (sh.lead ?? .1));
      if (!toks.length) { o.t0 = tcur; o.dur = sh.dur || 1.2; }
      shots.push(o); tcur = o.t0;
    });
    shots.forEach((o, i) => { const nxt = shots[i + 1]; o.t1 = nxt ? nxt.t0 : Math.max(o.t0 + (o.dur || 1), (o.words.length ? o.words[o.words.length - 1].e : o.t0) + (story.tail ?? .9)); if (!o.toks.length) { o.t1 = o.t0 + (o.dur || 1.2); if (nxt) nxt.t0 = Math.max(nxt.t0, o.t1); } });
    const B = story.beat;
    // gaya kamera: 'halus' (bawaan, lihat halus.js); 'farming' = potong tiap ketukan ke benda; 'narator'; 'tenang' = potongan jarang, denyut halus di awal birama; 'kencang' = potong & zoom tiap beat
    const dialog = (story.shots || []).some((s) => s.talk || Object.values(s.act || {}).some((a) => a && a.talk));
    const gaya = B?.style || (dialog || story.narator === false ? 'tenang' : 'halus'); this.narator = gaya === 'narator' && story.narator !== false;
    this.farm = gaya === 'farming' ? { T: 60 / (B?.bpm || 124), off: B?.off || 0, tiap: B?.tiap || 2 } : null;
    this.halus = gaya === 'halus' ? { T: 60 / (B?.bpm || 124), off: B?.off || 0, tiap: 2 } : null; this._jalur = null; // bpm hanya untuk ayunan palu, kamera tidak mengikutinya
    const P = gaya === 'narator' || gaya === 'farming' ? { punch: 0, bob: 0, minEvery: 0, azK: 0, fillK: 0, decay: 3.5, weak: 0, strong: 0 }
      : gaya === 'kencang' ? { punch: .07, bob: .012, minEvery: 0, azK: 1, fillK: 1, decay: 6.5, weak: 1, strong: 1.7 }
      : { punch: .025, bob: .002, minEvery: 8, azK: .55, fillK: .45, decay: 3.5, weak: 0, strong: 1 };
    this.beat = B && !this.halus ? { ...P, bpm: B.bpm, T: 60 / B.bpm, off: B.off || 0, punch: B.punch ?? P.punch, bar: B.bar ?? 4, bob: B.bob ?? P.bob } : null;
    if (this.farm) kunciKisi(shots, this.farm);
    else if (this.beat && B.snap !== false) for (let i = 1; i < shots.length; i++) { // potongan jatuh tepat di ketukan, tapi tidak memotong kata
      const o = shots[i], pv = shots[i - 1], T = this.beat.T, lo = (pv.words.length ? pv.words[pv.words.length - 1].e + .03 : pv.t0 + .5), hi = (o.words.length ? o.words[0].s + .06 : o.t0 + .3);
      if (!o.toks.length) continue; const k = Math.round((o.t0 - this.beat.off) / T); let best = null;
      for (const kk of [k, k - 1, k + 1, k - 2]) { const tb = this.beat.off + kk * T; if (tb >= lo && tb <= hi && tb >= pv.t0 + .5 && (best === null || Math.abs(tb - o.t0) < Math.abs(best - o.t0))) best = tb; }
      if (best !== null) o.t0 = best;
    }
    for (let i = 1; i < shots.length; i++) if (shots[i].t0 < shots[i - 1].t0 + .5 && shots[i - 1].toks.length) shots[i].t0 = shots[i - 1].t0 + .5; // jaga durasi minimal
    shots.forEach((o, i) => { const nxt = shots[i + 1]; if (nxt) o.t1 = nxt.t0; });
    this.shots = shots; this.duration = shots[shots.length - 1].t1;
    // jendela bicara tiap kata (relatif terhadap awal shot)
    shots.forEach((o) => { o.talkWin = o.words.map((w) => [w.s - o.t0 - .02, w.e - o.t0 + .06]); o.capWords = o.words.map((w) => ({ t: w.s, e: w.e })); });
    return this;
  }
  world(id) {
    if (this.worlds.has(id)) return this.worlds.get(id);
    const fn = this.story.worlds[id]; if (!fn) throw new Error('dunia tidak ada: ' + id);
    const W = new World(this.stage, id); W.cast = (cid, at, rot, over = {}) => { const def = { ...(this.story.cast?.[cid] || {}), ...over }; const seed = [...cid].reduce((a, c) => a + c.charCodeAt(0), 0); return def.animal ? W.critter(cid, def.animal, { ...def, seed: cid }, at, rot) : def.avatar ? W.actor(cid, def.avatar, { ...def, seed: cid }, at, rot) : W.person(cid, { ...def, seed }, at, rot); };
    fn(W); if (!W.sky) W.setSky('day'); this.worlds.set(id, W); return W;
  }
  async buildAll() { for (const id of Object.keys(this.story.worlds)) { const w = this.world(id); await Promise.all(w.pending); w.pending = []; w.deactivate(); } return this; }
  shotAt(t) { const s = this.shots; for (let i = s.length - 1; i >= 0; i--) if (t >= s[i].t0) return s[i]; return s[0]; }

  enter(sh) {
    if (this.curWorld) this.curWorld.deactivate();
    const w = this.world(sh.set); w.reset(); w.activate(); this.curWorld = w; this.cur = sh; this.fx.clear();
    // tempat & arah tokoh/benda
    for (const [id, p] of Object.entries(sh.place || {})) { const o = w.items.get(id); if (!o) throw new Error('place: tidak ada ' + id); o.position.set(p[0], p[1] ?? o.position.y, p[2]); if (p[3] != null) o.rotation.y = rad(p[3]); }
    w.items.forEach((o) => { o.userData.base = { p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }; }); // keadaan dasar per shot, termasuk `place` (dulu tertahan di shot pertama dunia itu)
    // benda sementara di tangan
    sh._held = [];
    for (const [id, h] of Object.entries(sh.hold || {})) { const p = w.people.get(id); if (!p) throw new Error('hold: bukan tokoh ' + id); const ob = PROPS[h.prop](h.opts || {}); if (h.s) ob.scale.setScalar(h.s); ob.traverse((c) => { if (c.userData.update) w.updaters.push({ obj: c, fn: c.userData.update, temp: sh }); }); if (ob.userData.update) w.updaters.push({ obj: ob, fn: ob.userData.update, temp: sh }); ob.userData.sampai = h.sampai; p.hold(h.hand || 'R', ob, h.off || [0, -.07, .03], (h.rot || [0, 0, 0]).map(rad), h.aim ?? (h.prop === 'phone' && p.aimHeld ? 'face' : undefined)); sh._held.push(ob); }
    w.updaters = w.updaters.filter((u) => !u.temp || u.temp === sh);
    (sh.fx || []).forEach((f) => this.fx.add(f, sh.i * 13 + 1));
    // label penunjuk
    this.ui.labels.innerHTML = ''; sh._labels = (sh.labels || []).map((l) => { const el = document.createElement('div'); el.className = 'lab ' + (l.style || ''); el.textContent = l.text; this.ui.labels.appendChild(el); return { ...l, el }; });
    this.ui.hud.innerHTML = ''; sh._hud = (sh.hud || []).map((h) => { const el = document.createElement('div'); el.className = 'hudt ' + (h.pos || 'top'); this.ui.hud.appendChild(el); const o = { ...h, el };
      if (h.counter) { el.textContent = ''; }
      else if (h.bar) { el.innerHTML = `<div class="hl"></div><div class="hb"><i style="background:${h.bar.color || '#4ad07a'}"></i></div>`; o.hl = el.querySelector('.hl'); o.hf = el.querySelector('i'); }
      else if (h.chart) { el.innerHTML = '<svg viewBox="0 0 100 62" class="hc"></svg><div class="hl"></div>'; o.svg = el.querySelector('svg'); o.hl = el.querySelector('.hl'); }
      else el.textContent = h.text;
      return o; });
    this.ui.canvas.style.filter = sh.filter === 'thermal' ? 'grayscale(1) contrast(1.25) brightness(1.15) sepia(1) hue-rotate(235deg) saturate(5)' : sh.filter === 'night' ? 'brightness(.9) saturate(1.1) hue-rotate(-8deg)' : sh.filter === 'sepia' ? 'sepia(.7) saturate(1.2)' : sh.filter === 'mono' ? 'grayscale(1) contrast(1.1)' : '';
    this.ui.frame.style.display = sh.frame ? 'block' : 'none';
    this.ui.cap.innerHTML = '';
    const text = sh.cap != null ? sh.cap : (sh.say || ''); const toks = norm(text);
    sh._capEls = toks.map((tk, k) => { const s = document.createElement('span'); s.textContent = tk.toUpperCase(); this.ui.cap.appendChild(s); this.ui.cap.appendChild(document.createTextNode(' ')); return s; });
    this.ui.cap.style.display = text && sh.cap !== '' ? 'block' : 'none';
    const pas = sh.words.length === toks.length; // `cap` buatan sendiri: waktu dibagi rata
    sh._potong = potongTeks(toks).map((g) => ({ ...g, t: pas ? sh.words[g.a].s - .02 : sh.t0 + (sh.t1 - sh.t0) * g.a / toks.length }));
    sh._potong.forEach((g) => { const len = toks.slice(g.a, g.b).join(' ').length; if (len > HURUF_MAKS) for (let k = g.a; k < g.b; k++) sh._capEls[k].style.fontSize = (HURUF_MAKS / len) + 'em'; });
  }

  // teks angka / batang / grafik di layar (penjelas narasi)
  _hudValue(h, lt) {
    const p = (d) => smooth(clamp((lt - (h.at || 0) - .15) / (d || 2)));
    if (h.counter) { const c = h.counter, v = lerp(c.from ?? 0, c.to ?? 100, p(c.dur)), n = c.dec ? v.toFixed(c.dec) : Math.round(v).toLocaleString('id-ID'); h.el.textContent = (c.fmt || '{n}').replace('{n}', n); }
    else if (h.bar) { const b = h.bar, mx = b.max ?? 100, v = lerp(b.from ?? 0, b.to ?? mx, p(b.dur)); h.hf.style.width = clamp(v / mx * 100, 0, 100) + '%'; h.hl.textContent = (b.label || '') + ' ' + Math.round(v) + (b.unit ?? '%'); }
    else if (h.chart) {
      const c = h.chart, d = c.data || [], n = d.length; if (!n) return; const mx = c.max ?? Math.max(...d, 1), mn = c.min ?? 0, k = p(c.dur), col = c.color || '#ffd23f'; let s = '<rect x="0" y="0" width="100" height="62" fill="rgba(8,12,24,.55)" rx="3"/>';
      if (c.type === 'bar') { const w = 100 / n; d.forEach((v, i) => { const kk = clamp(k * n - i); const hh = (v - mn) / (mx - mn) * 50 * kk; s += `<rect x="${i * w + w * .15}" y="${56 - hh}" width="${w * .7}" height="${hh}" fill="${(c.colors && c.colors[i]) || col}"/>`; }); }
      else { const pts = d.map((v, i) => [4 + i / Math.max(1, n - 1) * 92, 56 - (v - mn) / (mx - mn) * 48]); const m = Math.max(1, Math.floor(k * (n - 1)) + 1); const fr = k * (n - 1) - Math.floor(k * (n - 1)); let pl = pts.slice(0, m).map((q) => q.join(',')).join(' '); if (m < n) { const a = pts[m - 1], b = pts[m]; pl += ` ${a[0] + (b[0] - a[0]) * fr},${a[1] + (b[1] - a[1]) * fr}`; } s += `<polyline points="${pl}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="round"/>`; }
      h.svg.innerHTML = s; h.svg.style.width = (c.w || 78) + '%'; h.hl.textContent = c.label || '';
    }
  }

  // jalur kamera halus: seluruh shot dibaca sekali, berurutan, dari keadaan dasar
  _buatJalur() {
    const kunci = [], rencanaShot = new Map();
    for (const sh of this.shots) {
      if ((sh.cam || {}).from || sh.cam?.farm === false || [].concat(sh.talk || []).length) continue;
      this.enter(sh); const w = this.curWorld; this._dasar(w, sh.t0);
      const plan = rencanaFarm(this.story, w, sh, this.halus); rencanaShot.set(sh, plan); siapkanTokoh(w, sh, plan); kunciHalus(w, sh, plan, this.W / this.H, this.halus, kunci);
    }
    this.cur = null; this._jalur = { kunci, rencanaShot };
  }
  _dasar(w, t) { // benda kembali ke keadaan dasar tiap bingkai: operasi `do` dari shot sebelumnya tidak boleh tertinggal
    w.items.forEach((o) => { const b = o.userData.base; if (!b) return; o.position.copy(b.p); o.rotation.set(b.r.x, b.r.y, b.r.z); o.scale.copy(b.s); if (o.userData.pivot) o.userData.pivot.rotation.set(0, 0, 0); o.visible = o.userData.home ? o.userData.home.v : true;
      if (o.userData.redup) o.traverse((c) => { if (c.userData.ph != null) c.visible = true; const m = c.material; if (m?.userData.e0 != null) m.emissiveIntensity = m.userData.e0; }); });
    w.update(t);
  }

  seek(t) {
    t = clamp(t, 0, this.duration - 1e-3);
    if (this.halus && !this._jalur) this._buatJalur();
    const sh = this.shotAt(t); if (sh !== this.cur) this.enter(sh);
    const w = this.curWorld, lt = t - sh.t0, dur = sh.t1 - sh.t0, u = clamp(lt / dur);
    this._dasar(w, t);
    if (this.farm && this._farm?.sh !== sh && !(sh.cam || {}).from) this._farm = { sh, plan: rencanaFarm(this.story, w, sh, this.farm) }; // rencana dibuat saat benda masih di keadaan dasar: sama di bingkai mana pun
    // benda: gerak/putar/muncul
    for (const op of sh.do || []) {
      const o = w.items.get(op.id); if (!o) throw new Error('do: tidak ada ' + op.id); const b = o.userData.base; const l = lt - (op.at || 0); if (l < 0 && op.pop == null && op.vis !== true) { if (op.hide !== false && (op.pop != null || op.appear)) (o.visible = false, o._dh = true); }
      if (op.vis === false && l >= -1e-6) { (o.visible = false, o._dh = true); continue; }
      if (op.pop != null) { if (l < 0) { (o.visible = false, o._dh = true); continue; } o.visible = true; const k = backOut(clamp(l / (op.pop || .35))); o.scale.copy(b.s).multiplyScalar(Math.max(.001, k)); }
      if (op.move) { const k = op.ease === 'in' ? clamp(l / (op.dur || dur)) ** 2 : op.ease === 'linear' ? clamp(l / (op.dur || dur)) : smooth(clamp(l / (op.dur || dur))); const from = op.move.from || [b.p.x, b.p.y, b.p.z], to = op.move.to; o.position.set(lerp(from[0], to[0], k), lerp(from[1], to[1], k), lerp(from[2], to[2], k)); if (op.face) o.rotation.y = Math.atan2(to[0] - from[0], to[2] - from[2]) + (op.faceOff || 0); }
      if (op.topple) { const T = op.topple, d = T.dur || 1.4, x = clamp(l / d), kk = x < 1 ? x * x * (1.2 - .2 * x) : 1 + Math.sin(clamp((l - d) / .5) * Math.PI) * .03 * (1 - clamp((l - d) / .5)); const ang = rad(T.deg ?? 88) * Math.min(1.03, kk) * (l < 0 ? 0 : 1); const ax = T.dir || 'x'; if (ax === 'x') o.rotation.x = b.r.x + ang; else if (ax === '-x') o.rotation.x = b.r.x - ang; else if (ax === 'z') o.rotation.z = b.r.z - ang; else o.rotation.z = b.r.z + ang; }
      if (op.rot && l >= 0) { const R = op.rot, ax = R.axis || 'x', k = (R.dur != null && R.dur <= .02) ? 1 : (R.ease === 'back' ? backOut : smooth)(clamp(l / (R.dur || .5))); /* dur .01 = langsung, tanpa satu bingkai di posisi awal */ const v = rad(lerp(R.from ?? 0, R.to ?? 0, k)) + (R.wobble ? Math.sin(l * 30) * rad(R.wobble) * Math.exp(-l * 4) : 0); if (o.userData.pivot) o.userData.pivot.rotation[ax] = v; else o.rotation[ax] = b.r[ax] + v; }
      if (op.ulur) { const k = clamp(l / (op.dur || dur)); o.visible = l > 0; o.scale.z = b.s.z * Math.max(.001, k); } // memanjang dari titik asalnya (bekas seretan)
      if (op.padam && l >= 0) { const k = clamp(l / (op.dur || dur)); o.traverse((c) => { if (c.userData.ph != null) { c.scale.y *= Math.max(.001, 1 - k); c.scale.x *= 1 - .6 * k; c.visible = k < .97; } if (c.isLight) c.intensity *= 1 - k; const m = c.material; if (m?.emissiveIntensity != null) { m.userData.e0 ??= m.emissiveIntensity; m.emissiveIntensity = m.userData.e0 * (1 - .85 * k); o.userData.redup = true; } }); } // bara/api mati perlahan
      if (op.arc && l >= 0) { const A = op.arc, d = A.dur || 1, x = clamp(l / d), f = A.from || [b.p.x, b.p.y, b.p.z]; o.position.set(lerp(f[0], A.to[0], x), lerp(f[1], A.to[1], x) + 4 * (A.h ?? 1) * x * (1 - x), lerp(f[2], A.to[2], x)); if (A.tumble) o.rotation.x = b.r.x + l * A.tumble; if (A.spinY) o.rotation.y = b.r.y + l * A.spinY; }
      if (op.spin) o.rotation.y = b.r.y + rad(op.spin) * Math.max(0, l); if (op.spinX) o.rotation.x = b.r.x + rad(op.spinX) * Math.max(0, l); if (op.spinZ) o.rotation.z = b.r.z + rad(op.spinZ) * Math.max(0, l);
      if (op.bob) o.position.y = b.p.y + Math.sin(l * (op.rate || 3)) * op.bob; if (op.scaleTo) { const k = smooth(clamp(l / (op.dur || dur))); o.scale.copy(b.s).multiplyScalar(lerp(1, op.scaleTo, k)); }
      if (op.fall && l >= 0) { const floor = op.floor ?? 0, tDarat = Math.max(.25, Math.sqrt(2 * Math.max(0, b.p.y - floor) / 9.8)); o.position.y = Math.max(floor, b.p.y - 9.8 * l * l / 2); if (op.tumble) o.rotation.x = b.r.x + Math.min(l, tDarat) * op.tumble; } // tidak bergerak sebelum `at`, berhenti berguling setelah mendarat
      if (op.rock) o.rotation.z = b.r.z + Math.sin(l * 8) * rad(op.rock); if (op.shakeObj) { o.position.x = b.p.x + Math.sin(l * 60) * op.shakeObj; }
      if (op.vis === true) o.visible = l >= 0;
    }
    w.items.forEach((o) => { const src = o.userData.ikutPivot && w.items.get(o.userData.ikutPivot); if (src?.userData.pivot) o.userData.pivot.rotation.copy(src.userData.pivot.rotation); }); // bagian yang menempel di tutup ikut berputar
    for (const o of sh._held || []) o.visible = o.userData.sampai == null || lt < o.userData.sampai; // benda di tangan yang dilepas/dilempar
    // tokoh
    const talkIds = [].concat(sh.talk || []);
    for (const [id, p] of w.people) {
      let a = sh.act?.[id]; if (!a) a = { clip: 'idle' }; if (typeof a === 'string') a = { clip: a };
      const b = p.root.userData.base; let dist; const root = p.root;
      if (a.to) { const from = a.from || [b.p.x, b.p.z], to = a.to; const dx = to[0] - from[0], dz = to[1] - from[1], L = Math.hypot(dx, dz) || 1e-3; const lw = Math.max(0, lt - (a.at || 0)); const sp = a.speed ? a.speed : L / Math.max(.2, (a.dur || dur - (a.at || 0))); const d = Math.min(L, sp * lw); root.position.x = from[0] + dx / L * d; root.position.z = from[1] + dz / L * d; root.rotation.y = Math.atan2(dx, dz); dist = d; if (d >= L && a.arrive) a = { ...a, clip: a.arrive, to: null }; }
      if (a.faceTo) { const tp = Array.isArray(a.faceTo) ? a.faceTo : (() => { const o = w.items.get(a.faceTo); return [o.position.x, o.position.z]; })(); root.rotation.y = Math.atan2(tp[0] - root.position.x, tp[1] - root.position.z); }
      if (a.yawSpin) root.rotation.y = b.r.y + rad(a.yawSpin) * lt;
      if (a.hop) root.position.y = b.p.y + Math.abs(Math.sin(lt * (a.hop.rate || 6))) * (a.hop.h || .25);
      const talk = (a.talk || talkIds.includes(id)) ? sh.talkWin : null;
      const talkWords = talk ? sh.words.map((w) => ({ s: w.s - sh.t0, e: w.e - sh.t0, w: w.w })) : null;
      const venv = this.voiceEnv, envAt = venv ? ((lt2) => { const f = (sh.t0 + lt2) / venv.hop, i = Math.floor(f), k = f - i; return (venv.v[i] ?? 0) * (1 - k) + (venv.v[i + 1] ?? 0) * k; }) : null;
      const listen = !talk && talkIds.length > 0 && !talkIds.includes(id);
      const spec = a.segs ? { segs: a.segs, talk, talkWords, dist, look: a.look, face: a.face, listen, envAt } : { segs: [{ at: 0, clip: a.clip || 'idle', face: a.face, speed: a.speed, calm: a.calm }], talk, talkWords, dist, look: a.look, listen, envAt };
      if ((a.segs || [a]).some((g) => KERJA.has(g.clip))) { p._tunda = spec; continue; } // tangan mengikuti benda: dipasang setelah alat diposekan
      const arah = pandang(w, sh, spec, lt); p._tunda = null; p.apply(lt, arah ? { ...spec, look: arah } : spec);
    }
    // kamera
    const cs = sh.cam || {}; const cam = this.stage.camera;
    let spec = { on: sh.on, ...cs }; if (!spec.on && !spec.from) throw new Error(`shot ${sh.i + 1}: butuh cam.on (sasaran kamera)`);
    const bt = this.beat && cs.beat !== false ? this.beat : null; let uu = u;
    if (bt && cs.cuts && !spec.from && !this.narator) { // potong sudut tiap N ketukan (urutan sudut diulang), tiap potongan punya gerak kamera sendiri
      const c = cs.cuts, per = Math.max(c.every || 2, bt.minEvery) * bt.T, x = (t - sh.t0 + (c.phase || 0) * bt.T) / per, k = Math.max(0, Math.floor(x)), pick = (a, d) => (a ? a[k % a.length] : d);
      spec = { ...spec, az: (spec.az ?? 20) + pick(c.az, 0) * bt.azK, el: (spec.el ?? 6) + pick(c.el, 0) * bt.azK, fill: (spec.fill || .6) * (1 + (pick(c.fill, 1) - 1) * bt.fillK), move: pick(c.move, spec.move || 'push') };
      uu = clamp(x - k); this._cutK = k;
    }
    if (bt) { // denyut zoom di tiap ketukan (lebih kuat di ketukan pertama birama) + hentakan kecil naik-turun
      const ph = (((t - bt.off) / bt.T) % 1 + 1) % 1, idx = Math.floor((t - bt.off) / bt.T), strong = ((idx % bt.bar) + bt.bar) % bt.bar === 0 ? bt.strong : bt.weak, pu = Math.exp(-ph * bt.decay) * (cs.punch ?? bt.punch) * strong;
      spec = { ...spec, fovK: 1 - pu, bobK: Math.exp(-ph * 9) * bt.bob * strong };
    }
    const sorot = this.narator && !spec.from && cs.sorot !== false ? (this._plan?.sh === sh ? this._plan.ev : (this._plan = { sh, ev: rencana(this.story, w, sh) }).ev) : [];
    Object.values(w._alat || {}).forEach((g) => { g.visible = false; }); bersihAlat(w); if (w._lampu) w._lampu.visible = false;
    let farm = null;
    if (this.farm && !spec.from && cs.farm !== false && !talkIds.length) { if (this._farm.plan.segs.length) farm = this._farm.plan; }
    const halus = this.halus && this._jalur.rencanaShot.get(sh)?.daftar?.length ? this._jalur.rencanaShot.get(sh) : null;
    if ((farm || halus) && !cs.orang && !this.story.beat?.orang) for (const p of w.people.values()) p.root.visible = false;
    const { target, pos } = halus ? bingkaiHalus(cam, w, this._jalur.kunci, halus, sh, t, this.W / this.H, this.halus) : farm ? bingkaiFarm(cam, w, farm, sh, t, this.W / this.H, this.farm) : bingkaiNarator(cam, w, spec, sorot, uu, t, this.W / this.H);
    const rencanaKini = halus || farm, alatObj = rencanaKini?.alat ? w._alat?.[rencanaKini.alat.kind] : null;
    for (const [id, p] of w.people) if (p._tunda) {
      const ikut = gerakTokoh(w, sh, id, sh.act[id], lt, rencanaKini, alatObj); const s = ikut?.jalan != null ? { ...p._tunda, dist: ikut.jalan } : p._tunda;
      if (ikut && !ikut.lepas) dekatkan(w, p, s, lt, ikut);
      const arah = ikut?.lihat || pandang(w, sh, p._tunda, lt), s2 = arah ? { ...s, look: arah } : s;
      p.apply(lt, ikut && !ikut.lepas ? { ...s2, ikut } : ikut?.lepas ? { ...s2, segs: [{ at: 0, clip: 'idle' }] } : s2);
    }
    if (this.story.beat?.orang) hadapKamera(w, sh, lt, pos);
    for (const p of w.people.values()) if (p.aimHeld) p.aimHeld(pos);
    for (const p of w.people.values()) if (p.postFace) p.postFace(pos, w.people);
    const rr = clamp(pos.distanceTo(target) * 1.25 + 4, 9, 46); this.stage.fitShadow(target, rr); this.stage.portrait(target);
    this.fx.update(t, cam, sh.t0);
    this.stage.render();
    this.overlay(sh, t, lt, dur, cam);
  }
  overlay(sh, t, lt, dur, cam) {
    const { cap, flash, labels, hud, frame } = this.ui; const H = this.H;
    // teks: hanya potongan yang sedang diucapkan; kata aktif menyala
    let g = sh._potong[0]; for (const x of sh._potong) if (t >= x.t) g = x;
    sh._capEls.forEach((el, k) => { el.style.display = g && k >= g.a && k < g.b ? '' : 'none'; });
    sh._capEls.forEach((el, k) => { const w = sh.words[k]; const on = w && t >= w.s - .02 && t < w.e + .1; const past = w && t >= w.e + .1; el.className = on ? 'on' : (past || !w ? 'past' : 'future'); });
    // kilat/pudar
    let f = 0; const inn = sh.in; if (inn === 'flash') f = Math.max(f, 1 - clamp(lt / .28)); if (inn === 'fade') f = Math.max(f, 1 - clamp(lt / .5));
    if (sh.out === 'fade') f = Math.max(f, clamp((lt - (dur - .5)) / .5)); if (sh.i === 0) f = Math.max(f, 1 - clamp(lt / .35)); if (sh.i === this.shots.length - 1) f = Math.max(f, clamp((lt - (dur - .6)) / .6) * .98);
    flash.style.opacity = f; flash.style.background = (inn === 'flash' && lt < .28) ? '#fff' : '#000';
    // label
    for (const l of sh._labels) { const o = typeof l.on === 'string' ? this.curWorld.items.get(l.on) : null; const p = o ? subjectInfo(this.curWorld, l.on, l.part).c.clone() : new THREE.Vector3(...l.on); if (l.dy) p.y += l.dy; p.project(cam); const k = backOut(clamp((lt - (l.at || 0)) / .35)); const vis = lt >= (l.at || 0) && p.z < 1 && (l.until == null || lt < l.until);
      l.el.style.display = vis ? 'block' : 'none'; const lw = l.el.offsetWidth || 0, mg = this.W * .03; const px = Math.min(this.W - lw / 2 - mg, Math.max(lw / 2 + mg, (p.x * .5 + .5) * this.W)); l.el.style.left = px.toFixed(1) + 'px'; l.el.style.top = ((-p.y * .5 + .5) * 100).toFixed(2) + '%'; l.el.style.transform = `translate(-50%,-100%) scale(${k.toFixed(3)})`; }
    for (const h of sh._hud) { this._hudValue(h, lt); const k = backOut(clamp((lt - (h.at || 0)) / .3)); h.el.style.display = lt >= (h.at || 0) && (h.until == null || lt < h.until) ? 'block' : 'none'; h.el.style.transform = `scale(${k.toFixed(3)})`; }
  }
  // efek suara alat yang sinkron dengan simulasi fisika (dipakai audio.py lewat timeline.json)
  alatSfx() {
    this.seek(0); const out = [];
    this.shots.forEach((sh) => { if ((sh.cam || {}).from) return; this.seek(sh.t0 + .01); const plan = this.halus ? this._jalur.rencanaShot.get(sh) : this.farm && this._farm?.sh === sh ? this._farm.plan : null; if (plan?.rig && !(sh.cam || {}).orang) out.push(...sfxAlat(plan.rig, sh)); });
    // alat di tangan tokoh: hanya kalau tokohnya tampil di shot itu
    this.shots.forEach((sh) => {
      const c = sh.cam || {}, rencana = this.halus ? this._jalur.rencanaShot.get(sh) : null; if (!c.orang && !c.from && (this.farm || rencana?.daftar?.length)) return; const dur = sh.t1 - sh.t0;
      for (const spec of Object.values(sh.act || {})) { const segs = spec.segs || [{ at: 0, clip: spec.clip }]; segs.forEach((g, i) => {
        const at = g.at || 0, A = ACTIONS[g.clip]; if (!A || A.once) return;
        for (const e of sfxAksi(g.clip, A, (segs[i + 1]?.at ?? dur) - at)) out.push({ ...e, t: sh.t0 + at + e.t });
      }); }
    });
    return out;
  }
  // untuk QA: seberapa besar sasaran tampak
  checkShot(sh, tm) {
    this.seek(sh.t0 + (sh.t1 - sh.t0) * tm); const cs = sh.cam || {}; const cam = this.stage.camera; const w = this.curWorld;
    // sinar dari kamera ke sasaran: apakah ada benda yang menghalangi?
    const tgt = cs.from ? (Array.isArray(cs.look) ? new THREE.Vector3(...cs.look) : (cs.look ? subjectInfo(w, cs.look).c : null)) : subjectInfo(w, sh.on || cs.on, cs.part).c;
    let occ = null;
    if (tgt) { const dir = tgt.clone().sub(cam.position); const dist = dir.length(); dir.normalize(); const rc = new THREE.Raycaster(cam.position.clone(), dir, .05, dist - .3);
      const vis = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
      const hits = rc.intersectObjects(w.group.children.filter((c) => c.name !== 'sky' && c !== w.groundMesh && !c.userData.decor), true).filter((h) => vis(h.object) && h.object.material && !h.object.material.transparent && !(h.object.isPoints));
      const own = cs.from ? (typeof cs.look === 'string' ? w.items.get(cs.look) : null) : subjectInfo(w, sh.on || cs.on, cs.part).obj;
      const bad = hits.find((h) => { let o = h.object; while (o) { if (own && o === own) return false; o = o.parent; } let top = h.object; while (top.parent && top.parent !== w.group) top = top.parent; const bb = new THREE.Box3().setFromObject(top).getSize(new THREE.Vector3()); return Math.max(bb.x, bb.y, bb.z) > 2.2; });
      if (bad) { let o = bad.object; while (o.parent && o.parent !== w.group) o = o.parent; occ = o.name || bad.object.type; } }
    // kamera di dalam benda padat?
    if (cs.from) return { occluded: occ, fill: 1, inFrame: true, behind: false };
    return { ...screenCheck(cam, w, sh.on || cs.on, cs.part), occluded: occ };
  }
}
