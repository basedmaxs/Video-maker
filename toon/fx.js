// Flat effects that go on top of the picture, built on the framework's fx functions and Pen. Each is drawn on its own
// canvas: k = progress 0..1 of the effect, t = seconds since it began.

const star5 = (x, y, r, r2 = r * 0.45) => Array.from({ length: 10 }, (_, i) => { const a = rad(i * 36 - 90), q = i % 2 ? r2 : r; return [x + q * Math.cos(a), y + q * Math.sin(a)]; });
const glyph = (p, text, x, y, size, fill) => {
  const g = p.g; g.font = `${size}px "Archivo Black"`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.lineWidth = size * 0.16; g.strokeStyle = INK; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y);
};
const pop = (t) => { const x = clamp(t / 0.22, 0, 1) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };
const zoomed = (p, x, y, s, fn) => { const g = p.g; g.save(); g.translate(x, y); g.scale(s, s); g.translate(-x, -y); fn(); g.restore(); };

// solid wedges flying out (the framework's thin fxBurst rays read as black scratches at video size)
const spikes = (p, c, d, k, s) => {
  const e = 1 - (1 - k) ** 3, wide = 0.2 * (1 - 0.6 * k);
  for (let i = 0; i < 10; i++) {
    const a = rad(i * 36 + 7 * (i % 2)), r1 = (90 + 150 * e * (i % 2 ? 0.8 : 1)) * s, r0 = (30 + 110 * e) * s;
    p.poly([[c + r0 * Math.cos(a - wide), d + r0 * Math.sin(a - wide)], [c + r1 * Math.cos(a), d + r1 * Math.sin(a)], [c + r0 * Math.cos(a + wide), d + r0 * Math.sin(a + wide)]], "#ffe25a", 7);
  }
  if (k < 0.45) p.ell(c, d, 62 * s * (1 - k), 62 * s * (1 - k), "#fff7c2", 9);
};

/** name -> [canvas w, canvas h, size in metres, draw(p, k, t)] */
const EFFECTS = {
  tanya: [300, 340, 0.6, (p, k, t) => zoomed(p, 150, 170, pop(t), () => glyph(p, "?", 150, 170 + 10 * Math.sin(t * 6), 270, "#ffd84a"))],
  seru: [300, 340, 0.6, (p, k, t) => zoomed(p, 150, 170, pop(t), () => glyph(p, "!", 150 + 5 * Math.sin(t * 40) * (1 - k), 170, 280, "#ff5a4a"))],
  marah: [300, 300, 0.52, (p, k, t) => zoomed(p, 150, 150, pop(t) * (1 + 0.1 * Math.sin(t * 14)), () => {
    for (const a of [0, 90, 180, 270]) { const r = rad(a), c = Math.cos(r), s = Math.sin(r), q = (x, y) => [150 + x * c - y * s, 150 + x * s + y * c]; p.line([q(34, 100), q(40, 40), q(100, 34)], "#ff4438", 26); }
  })],
  sakit: [700, 700, 1.25, (p, k, t) => { for (const a of [-160, -125, -90, -55, -20]) { const r = rad(a), d = 250 + 24 * Math.sin(t * 16 + a); p.line([[350 + d * Math.cos(r), 420 + d * Math.sin(r)], [350 + (d + 70) * Math.cos(r), 420 + (d + 70) * Math.sin(r)]], "#ff4438", 18); } }],
  zzz: [600, 800, 1.2, (p, k, t) => fxZ(p, t * 0.5)],
  bintang: [420, 210, 0.85, (p, k, t) => fxStars(p, t * 0.8)],
  nada: [300, 300, 0.45, (p, k, t) => zoomed(p, 150, 150, 0.9 + 0.1 * Math.sin(t * 9), () => fxNote(p, 1))],
  keringat: [200, 260, 0.2, (p, k) => { p.g.translate(-200, -400 + 40 * k - 30); fxDrip(p); }],
  hati: [300, 300, 0.55, (p, k, t) => zoomed(p, 150, 150, pop(t) * (1 + 0.09 * Math.sin(t * 10)), () =>
    p.poly([...curve([150, 100], [205, 40], [255, 105]), ...curve([255, 105], [235, 185], [150, 260]).slice(1), ...curve([150, 260], [65, 185], [45, 105]).slice(1), ...curve([45, 105], [95, 40], [150, 100]).slice(1)], "#ff5a7a", 14))],
  ide: [300, 340, 0.62, (p, k, t) => zoomed(p, 150, 170, pop(t), () => {
    for (const a of [-150, -90, -30, 180, 0]) p.line([[150 + 108 * Math.cos(rad(a)), 140 + 108 * Math.sin(rad(a))], [150 + 138 * Math.cos(rad(a)), 140 + 138 * Math.sin(rad(a))]], "#ffd84a", 10);
    p.ell(150, 140, 76, 76, "#ffe86a", 14); p.poly(rrect(116, 205, 184, 262, 14), "#aeb6bf", 12); p.stroke([[122, 228], [178, 228]], 7); p.stroke([[128, 140], [150, 165], [172, 140]], 9);
  })],
  uang: [300, 300, 0.5, (p, k, t) => zoomed(p, 150, 150, pop(t), () => { p.ell(150, 150 - 20 * Math.sin(t * 5), 100, 100, "#ffd84a", 16); glyph(p, "Rp", 150, 150 - 20 * Math.sin(t * 5), 92, "#fff6c8"); })],
  percikan: [500, 500, 1.1, (p, k) => spikes(p, 250, 250, k, 1)],
  asap: [300, 300, 1.2, (p, k) => fxPuff(p, k)],
  debu: [900, 900, 2.4, (p, k) => { // the framework's dust shape, solid (fx.py fades it as one) and not cut off
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, r = 90 + 150 * k; p.ell(450 + Math.cos(a) * r, 450 + Math.sin(a) * r * 0.6, 90 + 60 * k, 75 + 50 * k, "#e8dcc4", 10); }
    p.ell(450, 450, 130 + 110 * k, 105 + 80 * k, "#e8dcc4", 0);
  }],
  cipratan: [800, 800, 1.8, (p, k) => fxSplash(p, k)],
  riak: [600, 600, 1.8, (p, k) => fxRing(p, k)],
  ledakan: [900, 900, 3.6, (p, k) => {
    const e = 1 - (1 - k) ** 3, g = p.g; // fx.py fades the whole blast out at the end
    g.save();
    const ball = (r, col, n, phase) => {
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + phase, q = r * (0.7 + 0.3 * Math.sin(i * 2.9)); p.ell(450 + Math.cos(a) * r * 0.8, 520 + Math.sin(a) * r * 0.62 - 130 * k, q * 0.55, q * 0.55, col, 10); }
      p.ell(450, 520 - 130 * k, r * 0.82, r * 0.68, col, 0);
    };
    ball(360 * e, "#6b5560", 11, 0.3);
    ball(270 * e, "#f5662a", 9, 0.9);
    ball(175 * e * (1 - 0.35 * k), "#ffc23a", 7, 1.7);
    ball(90 * e * (1 - k), "#fff3b0", 5, 2.2);
    g.restore();
    if (k < 0.3) spikes(p, 450, 450, k / 0.3, 1.8);
  }],
};

const fxSize = (name) => {
  if (!EFFECTS[name]) throw new Error(`unknown fx '${name}': ${Object.keys(EFFECTS).join(" ")}`);
  return EFFECTS[name].slice(0, 3);
};
const drawFx = (p, name, k, t) => EFFECTS[name][3](p, k, t);
