// Plays video/story.json: one call of frame(i) draws frame i (pure function of i).
import * as THREE from "three";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, SMAAEffect, DepthOfFieldEffect } from "postprocessing";
import { drawCharacter, CW, CH, FOOT } from "./char.js";
import { SETS } from "./sets.js";
import { rnd } from "./tex.js";

const W = 1080, H = 1920, U = 0.00205;   // metres per drawing unit (an adult is about 1.65 m)
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x) => Math.max(0, Math.min(1, x)), ease = (k) => k * k * (3 - 2 * k);

function sprite(tex, w, h, footY) {
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 - footY, 0);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
}
const blobTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 8, 64, 64, 62); r.addColorStop(0, "rgba(25,10,15,.6)"); r.addColorStop(1, "rgba(25,10,15,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const blob = (s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.85 * s, 0.5 * s), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; return m; };

class Actor {
  constructor(scene, look, scale) {
    this.look = look; this.scale = scale; this.key = "";
    this.c = document.createElement("canvas"); this.c.width = CW; this.c.height = CH; this.g = this.c.getContext("2d");
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mesh = sprite(this.tex, CW * U, CH * U, (CH - FOOT) * U); this.shadow = blob(scale); scene.add(this.mesh, this.shadow);
  }
  draw(state) {
    const key = JSON.stringify(state, (k, v) => (typeof v === "number" ? Math.round(v * 40) / 40 : v));
    if (key === this.key) return; this.key = key;
    this.g.clearRect(0, 0, CW, CH); drawCharacter(this.g, this.look, state); this.tex.needsUpdate = true;
  }
}

/** where an actor is and what it does at shot time t */
function actorState(a, t, i, words, T) {
  let s = { expr: a.expr || "datar", pose: a.pose || "santai", look: a.look || 0, item: a.item, itemL: a.itemL, sit: !!a.sit };
  let x = a.x || 0, z = a.z || 0, y = a.y || 0, sx = 1, sy = 1, lastBeat = null;
  for (const b of a.beats || []) if (t >= b.at) { Object.assign(s, Object.fromEntries(Object.entries(b).filter(([k]) => ["expr", "pose", "look", "item", "itemL", "sit", "tilt"].includes(k)))); lastBeat = b; }
  for (const b of a.beats || []) {   // anticipation before a jump, squash and stretch after a beat
    const d = t - b.at;
    if (d > -0.12 && d < 0) { sy *= 1 - 0.07 * ((d + 0.12) / 0.12); }
    else if (d >= 0 && d < 0.8) { sy *= 1 + 0.1 * Math.sin(d * 17) * Math.exp(-d * 7); if (b.jump && d < 0.4) y += Math.sin((d / 0.4) * Math.PI) * 0.3; }
  }
  if (a.walk) {
    const [t0, t1] = a.walk.t, k = clamp((t - t0) / (t1 - t0)); x = lerp(a.walk.from[0], a.walk.to[0], k); z = lerp(a.walk.from[1], a.walk.to[1], k);
    if (k > 0 && k < 1) { const dist = Math.hypot(a.walk.to[0] - a.walk.from[0], a.walk.to[1] - a.walk.from[1]); s.walk = (dist * k) / 0.9; s.look = Math.sign(a.walk.to[0] - a.walk.from[0]) * 0.6; }
  }
  if (s.pose === "lambai" || s.item === "obor") s.t = Math.floor(T * 15) / 15; else if (["cemas", "kaget", "pejam"].includes(s.expr)) s.t = Math.floor(T * 10) / 10;
  if (a.talk && t >= a.talk[0] && t < a.talk[1]) { const speaking = !words.length || words.some((w) => T >= w.s && T < w.e); s.talk = speaking ? [0.2, 0.9, 0.5, 1, 0.1, 0.7][Math.floor(T * 10 + i) % 6] : 0; if (s.expr !== "girang" && s.expr !== "kaget") s.expr = "bicara"; }
  const bl = (T + rnd(i, 5) * 3) % (2.4 + rnd(i, 7)); s.blink = bl < 0.07 ? 0.5 : bl < 0.14 ? 1 : 0;
  sy *= 1 + 0.012 * Math.sin(T * 2.6 + i * 1.7); sx /= Math.sqrt(sy); if (s.walk == null) s.tilt = (s.tilt || 0) + Math.sin(T * 1.3 + i * 2.1) * 1.4;
  return { s, x, y, z, sx, sy };
}

const CROWD_LOOKS = [["lurik", "#7a5230", "#4f321c", "blangkon"], ["polos", "#c8602d", "", "caping"], ["kebaya", "#8a3b6e", "#f2dfb0", "hijab"], ["kotak", "#3566a8", "#1d3c6e", ""], ["sabuk", "#3f8a5a", "", "ikat"], ["kawung", "#7c4a26", "#e2b26a", "peci"]];
class Crowd {
  constructor(scene, spec) {
    this.spec = spec; this.members = [];
    const texes = {};
    const tex = (v, expr) => texes[v + expr] ||= (() => {
      const [shirt, color, accent, hat] = CROWD_LOOKS[v], c = document.createElement("canvas"); c.width = CW / 2; c.height = CH / 2;
      const g = c.getContext("2d"); g.scale(0.5, 0.5);
      drawCharacter(g, { shirt, color, accent, hat, hatColor: hat === "caping" ? "#d8a84e" : hat === "peci" ? "#22202a" : color, hair: hat ? "" : v % 2 ? "cepak" : "belah" }, { expr, pose: expr === "girang" ? "angkat" : "santai", look: (rnd(v, 2) - 0.5) * 0.7 });
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    })();
    const [x0, x1, z0, z1] = spec.area, expr = { tenang: "datar", senyum: "senyum", girang: "girang", kaget: "kaget", cemas: "cemas" }[spec.mood] || "datar";
    for (let i = 0; i < spec.n; i++) {
      const cols = Math.ceil(Math.sqrt(spec.n * (x1 - x0) / Math.max(0.5, z1 - z0))), rows = Math.ceil(spec.n / cols);
      const x = x0 + ((i % cols) + 0.2 + rnd(i, 1) * 0.6) * (x1 - x0) / cols, z = z0 + (Math.floor(i / cols) + 0.2 + rnd(i, 2) * 0.6) * (z1 - z0) / rows;
      const s = 0.78 + rnd(i, 4) * 0.16, m = sprite(tex(i % CROWD_LOOKS.length, i % 5 === 0 ? "senyum" : expr), CW * U, CH * U, (CH - FOOT) * U), sh = blob(s);
      m.scale.set(rnd(i, 6) < 0.5 ? -s : s, s, s); m.position.set(x, 0, z); sh.position.set(x, 0.015, z); scene.add(m, sh); this.members.push({ m, i });
    }
  }
  update(T, cam) {
    for (const { m, i } of this.members) {
      m.rotation.y = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z);
      m.position.y = this.spec.mood === "girang" ? Math.abs(Math.sin(T * (6 + rnd(i, 8) * 2) + i)) * 0.14 : Math.max(0, Math.sin(T * 2 + i)) * 0.01;
    }
  }
}

export async function load() {
  const story = await (await fetch("/video/story.json")).json();
  const words = await fetch("/video/words.json").then((r) => (r.ok ? r.json() : [])).catch(() => []);
  await document.fonts.load('72px "Archivo"');
  const fps = story.fps || 30;
  const renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const out = document.getElementById("out"), g = out.getContext("2d");

  let start = 0;
  const shots = story.shots.map((s, i) => { const o = { ...s, i, a: start, frames: Math.round(s.dur * fps) }; start += o.frames; return o; });
  const total = start;
  let cur = null;
  function build(shot) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(shot.cam.fov || 40, W / H, 0.1, 400);
    const set = SETS[shot.set]; if (!set) throw new Error(`unknown set "${shot.set}": ${Object.keys(SETS).join(", ")}`);
    const env = set(scene), tint = new THREE.Color(env.tint);
    const actors = (shot.actors || []).map((a) => { const look = story.cast[a.who]; if (!look) throw new Error(`no "${a.who}" in cast`); const ac = new Actor(scene, look, a.scale || look.scale || 1); ac.mesh.material.color.copy(tint); ac.spec = a; return ac; });
    const crowd = shot.crowd ? new Crowd(scene, shot.crowd) : null;
    crowd?.members.forEach(({ m }) => { m.material.color.copy(tint).multiplyScalar(0.92); });
    const composer = new EffectComposer(renderer, { multisampling: 4 });
    composer.addPass(new RenderPass(scene, cam));
    const dof = new DepthOfFieldEffect(cam, { focusDistance: 0.02, focusRange: 6, bokehScale: 2.2, height: 640 });
    composer.addPass(new EffectPass(cam, dof));
    composer.addPass(new EffectPass(cam, new BloomEffect({ intensity: env.bloom, luminanceThreshold: 0.82, mipmapBlur: true }), new VignetteEffect({ darkness: 0.45, offset: 0.25 }), new SMAAEffect()));
    renderer.toneMappingExposure = env.exposure;
    return { shot, scene, cam, env, actors, crowd, composer, dof };
  }

  // captions: one word at a time (two when both are short), white with a thick black outline at 70 % height
  const groups = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i]; let text = w.w, e = w.e; const n = words[i + 1];
    if (n && w.w.length + n.w.length <= 9 && !/[.,!?]$/.test(w.w) && n.s - w.e < 0.15) { text += " " + n.w; e = n.e; i++; }
    groups.push({ text, s: w.s, e });
  }
  function caption(T) {
    const k = groups.findIndex((c, i) => T >= c.s && T < Math.min(c.e + 0.35, groups[i + 1]?.s ?? 1e9)); if (k < 0) return;
    let size = 76; g.font = `${size}px "Archivo"`;
    const text = groups[k].text, wid = g.measureText(text).width; if (wid > 940) { size *= 940 / wid; g.font = `${size}px "Archivo"`; }
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
    g.lineWidth = size * 0.2; g.strokeStyle = "#0b0708"; g.strokeText(text, W / 2, 1375); g.fillStyle = "#fff"; g.fillText(text, W / 2, 1375);
  }

  function frame(f) {
    const shot = shots.findLast((s) => f >= s.a) || shots[0];
    if (cur?.shot !== shot) { cur?.composer.dispose(); cur = build(shot); }
    const { scene, cam, env, actors, crowd, composer, dof } = cur, t = (f - shot.a) / fps, T = f / fps;
    const k = ease(clamp(t / shot.dur)), A = shot.cam.from, B = shot.cam.to || A;
    const p = A.map((v, i) => lerp(v, B[i], k));
    cam.position.set(p[0] + Math.sin(T * 1.1) * 0.012, p[1] + Math.sin(T * 1.7) * 0.008, p[2]);
    let shake = 0; for (const s of shot.shake || []) if (t >= s && t < s + 0.5) shake = 0.09 * Math.exp(-(t - s) * 9);
    cam.position.x += Math.sin(t * 90) * shake; cam.position.y += Math.cos(t * 77) * shake;
    cam.lookAt(p[3], p[4], p[5]);
    env.update(T);
    actors.forEach((ac, i) => {
      const st = actorState(ac.spec, t, i, words, T), s = ac.scale;
      ac.draw(st.s);
      ac.mesh.position.set(st.x, st.y, st.z); ac.mesh.rotation.y = Math.atan2(cam.position.x - st.x, cam.position.z - st.z); ac.mesh.scale.set(s * st.sx, s * st.sy, s);
      ac.shadow.position.set(st.x, 0.02, st.z);
    });
    crowd?.update(T, cam);
    const focus = shot.focus ?? Math.hypot(p[3] - cam.position.x, p[4] - cam.position.y, p[5] - cam.position.z);
    dof.cocMaterial.focusDistance = focus; dof.cocMaterial.focusRange = Math.max(3, focus * 0.9);
    composer.render(1 / fps);
    g.drawImage(renderer.domElement, 0, 0); caption(T);
    return out.toDataURL("image/jpeg", 0.93);
  }
  return { total, fps, shots: shots.map((s) => [s.a, s.frames]), frame };
}
