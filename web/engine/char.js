// Characters drawn from zero in the reference style: big round white head with a very thick black outline, capsule body with
// patterned clothes, thin black limbs, round black mitts, thick brows, half-lidded eyes. Units: head diameter = 300, origin = between the feet.
export const CW = 900, CH = 1150, FOOT = 1110;
const INK = "#140f12", TAU = Math.PI * 2;

export const POSES = { // hands relative to the shoulders [x out, y down], elbow side (+1 out)
  santai: { L: [20, 215, 1], R: [20, 215, 1] },
  pinggul: { L: [5, 150, 1], R: [5, 150, 1] },
  angkat: { L: [95, -175, 1], R: [95, -175, 1] },
  tunjuk: { L: [25, 205, 1], R: [225, -15, 1] },
  pegang: { L: [-45, 120, 1], R: [-45, 120, 1] },
  sodor: { L: [25, 205, 1], R: [105, 85, 1] },
  lambai: { L: [20, 210, 1], R: [130, -130, 1], wave: true },
  pikir: { L: [-60, 130, 1], R: [-50, -30, 1] },
  kaget: { L: [130, -40, -1], R: [130, -40, -1] },
  sembah: { L: [-80, 80, 1], R: [-80, 80, 1] },
};
// eyes: lid | open | wide | arc | squeeze | shut.  brow: [inner y, outer y] (negative = up).  mouth shape
export const EXPR = {
  datar: { eyes: "lid", brow: [0, -4], mouth: "flat" },
  senyum: { eyes: "lid", brow: [-8, -10], mouth: "smile" },
  girang: { eyes: "arc", brow: [-20, -16], mouth: "laugh" },
  kaget: { eyes: "wide", brow: [-32, -28], mouth: "o", sweat: true },
  marah: { eyes: "lid", brow: [20, -16], mouth: "teeth" },
  cemas: { eyes: "open", brow: [-24, 4], mouth: "wavy", sweat: true },
  sedih: { eyes: "open", brow: [-22, 10], mouth: "frown" },
  licik: { eyes: "lid", brow: [12, -18], mouth: "smirk" },
  pejam: { eyes: "squeeze", brow: [-6, 6], mouth: "wavy", sweat: true },
  tidur: { eyes: "shut", brow: [0, 0], mouth: "o" },
  bicara: { eyes: "open", brow: [-12, -12], mouth: "talk" },
};

const path = (g, fill, lw, fn) => { g.beginPath(); fn(g); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } };
const line = (g, pts, w, color = INK) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.lineWidth = w; g.strokeStyle = color; g.stroke(); };
const disc = (g, x, y, r, fill, lw = 0) => path(g, fill, lw, () => g.arc(x, y, r, 0, TAU));
/** two-bone joint: the elbow / knee between a and b */
const joint = (a, b, len, side) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), len * 2 - 1) || 1, h = Math.sqrt(Math.max(0, len * len - (d / 2) ** 2));
  return [a[0] + dx / 2 + (-dy / d) * h * side, a[1] + dy / 2 + (dx / d) * h * side];
};
function bodyPath(g, x, top, wt, wb, h) {
  const b = top + h;
  g.moveTo(x - wt / 2, top + 70);
  g.bezierCurveTo(x - wt / 2, top - 25, x + wt / 2, top - 25, x + wt / 2, top + 70);
  g.bezierCurveTo(x + wt / 2 + 14, top + h * 0.55, x + wb / 2 + 6, b - 75, x + wb / 2, b - 50);
  g.bezierCurveTo(x + wb / 2, b + 8, x - wb / 2, b + 8, x - wb / 2, b - 50);
  g.bezierCurveTo(x - wb / 2 - 6, b - 75, x - wt / 2 - 14, top + h * 0.55, x - wt / 2, top + 70);
  g.closePath();
}

const PATTERN = {
  polos() {},
  lurik(g, c, top, h) { for (let x = -140; x <= 140; x += 26) { line(g, [[x, top - 30], [x * 1.08, top + h + 20]], 7, c.accent); line(g, [[x + 10, top - 30], [(x + 10) * 1.08, top + h + 20]], 2, "rgba(0,0,0,.3)"); } },
  kawung(g, c, top, h) {
    for (let j = 0; j < 8; j++) for (let i = -4; i <= 4; i++) {
      const x = i * 46 + (j % 2) * 23, y = top + j * 44;
      for (let k = 0; k < 4; k++) { g.save(); g.translate(x, y); g.rotate(k * Math.PI / 2 + Math.PI / 4); path(g, null, 0, () => g.ellipse(0, -13, 7, 13, 0, 0, TAU)); g.fillStyle = c.accent; g.fill(); g.restore(); }
      disc(g, x, y, 4, "#2a1a12");
    }
  },
  kotak(g, c, top, h) { g.globalAlpha = 0.55; for (let x = -140; x <= 140; x += 44) line(g, [[x, top - 30], [x, top + h + 20]], 16, c.accent); for (let y = top; y <= top + h; y += 44) line(g, [[-150, y], [150, y]], 16, c.accent); g.globalAlpha = 1; },
  seragam(g, c, top, h) {
    line(g, [[0, top + 40], [0, top + h]], 6);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) disc(g, s * 34, top + 105 + i * 40, 9, c.accent, 5);
    path(g, c.accent, 6, () => g.rect(-150, top + h - 62, 300, 22));
  },
  kebaya(g, c, top, h) {
    path(g, c.accent, 7, () => { g.moveTo(-60, top); g.lineTo(18, top + h * 0.62); g.lineTo(46, top + h * 0.62); g.lineTo(-22, top); g.closePath(); });
    path(g, c.accent, 7, () => { g.moveTo(62, top); g.lineTo(8, top + h * 0.47); g.lineTo(26, top + h * 0.56); g.lineTo(94, top); g.closePath(); });
    path(g, c.sash, 7, () => g.rect(-150, top + h * 0.62, 300, 46));
    for (const s of [-1, 1]) path(g, c.sash, 6, () => g.ellipse(-30 + s * 27, top + h * 0.62 + 22, 26, 17, s * 0.35, 0, TAU));
    disc(g, -30, top + h * 0.62 + 23, 11, c.sash, 6);
  },
  celemek(g, c, top, h) {
    path(g, "#fbf7ee", 7, () => g.roundRect(-72, top + 100, 144, h, 12));
    line(g, [[-72, top + 100], [-35, top + 20]], 7); line(g, [[72, top + 100], [35, top + 20]], 7);
    path(g, null, 5, () => g.roundRect(-45, top + 165, 90, 55, 8));
  },
  sabuk(g, c, top, h) { path(g, "#4a2c1c", 7, () => g.rect(-150, top + h - 90, 300, 36)); path(g, "#e9b949", 6, () => g.rect(-22, top + h - 94, 44, 44)); line(g, [[0, top + 30], [0, top + h - 90]], 5); },
  rompi(g, c, top, h) {
    for (const s of [-1, 1]) path(g, c.accent, 7, () => { g.moveTo(s * 34, top - 10); g.lineTo(s * 160, top - 10); g.lineTo(s * 160, top + h + 10); g.lineTo(s * 22, top + h + 10); g.closePath(); });
    for (let i = 0; i < 3; i++) disc(g, 40, top + 130 + i * 48, 7, "#e9b949", 4);
  },
};

function hairBack(g, c, hx, hy) {
  if (c.hat === "hijab") path(g, c.hatColor, 15, () => { g.moveTo(hx - 172, hy - 20); g.bezierCurveTo(hx - 190, hy - 245, hx + 190, hy - 245, hx + 172, hy - 20); g.bezierCurveTo(hx + 190, hy + 130, hx + 165, hy + 245, hx + 110, hy + 255); g.lineTo(hx - 110, hy + 255); g.bezierCurveTo(hx - 165, hy + 245, hx - 190, hy + 130, hx - 172, hy - 20); g.closePath(); });
  if (c.hair === "kuncir") path(g, c.hairColor, 13, () => { g.moveTo(hx - 105, hy - 80); g.bezierCurveTo(hx - 280, hy - 90, hx - 235, hy + 130, hx - 175, hy + 150); g.bezierCurveTo(hx - 195, hy + 45, hx - 160, hy - 5, hx - 105, hy + 5); g.closePath(); });
  if (c.hair === "sanggul") disc(g, hx - 40, hy - 160, 68, c.hairColor, 13);
  if (c.hair === "panjang") path(g, c.hairColor, 13, () => { g.moveTo(hx - 150, hy); g.bezierCurveTo(hx - 175, hy + 130, hx - 160, hy + 200, hx - 110, hy + 215); g.lineTo(hx + 110, hy + 215); g.bezierCurveTo(hx + 160, hy + 200, hx + 175, hy + 130, hx + 150, hy); g.closePath(); });
}
function hairFront(g, c, hx, hy) {
  const cap = (pts) => path(g, c.hairColor, 12, pts);
  const h = c.hair;
  if (h === "belah" || h === "kuncir" || h === "sanggul" || h === "panjang") cap(() => {
    g.moveTo(hx - 150, hy + 2); g.bezierCurveTo(hx - 165, hy - 205, hx + 165, hy - 205, hx + 150, hy + 2);
    g.bezierCurveTo(hx + 135, hy - 55, hx + 105, hy - 80, hx + 75, hy - 82); g.bezierCurveTo(hx + 40, hy - 115, hx + 5, hy - 115, hx - 20, hy - 108); g.bezierCurveTo(hx - 55, hy - 65, hx - 115, hy - 60, hx - 150, hy + 2); g.closePath();
  });
  if (h === "cepak") cap(() => { g.moveTo(hx - 141, hy - 52); g.bezierCurveTo(hx - 110, hy - 180, hx + 110, hy - 180, hx + 141, hy - 52); g.quadraticCurveTo(hx, hy - 112, hx - 141, hy - 52); g.closePath(); });
  if (h === "jambul") { cap(() => { g.moveTo(hx - 140, hy - 55); g.bezierCurveTo(hx - 120, hy - 190, hx - 10, hy - 150, hx + 25, hy - 215); g.bezierCurveTo(hx + 50, hy - 175, hx + 140, hy - 165, hx + 140, hy - 55); g.quadraticCurveTo(hx, hy - 118, hx - 140, hy - 55); g.closePath(); }); }
  if (h && h !== "botak") line(g, [[hx - 70, hy - 137], [hx + 10, hy - 148]], 7, "rgba(255,255,255,.28)");
}
function hat(g, c, hx, hy) {
  const col = c.hatColor;
  if (c.hat === "peci") { path(g, col, 14, () => { g.moveTo(hx - 120, hy - 88); g.bezierCurveTo(hx - 112, hy - 190, hx - 100, hy - 205, hx - 60, hy - 208); g.quadraticCurveTo(hx, hy - 188, hx + 62, hy - 210); g.bezierCurveTo(hx + 105, hy - 205, hx + 112, hy - 185, hx + 122, hy - 88); g.quadraticCurveTo(hx, hy - 120, hx - 120, hy - 88); g.closePath(); }); line(g, [[hx - 92, hy - 180], [hx - 96, hy - 120]], 9, "rgba(255,255,255,.25)"); }
  if (c.hat === "blangkon") {
    disc(g, hx - 140, hy - 60, 34, col, 12);
    path(g, col, 14, () => { g.moveTo(hx - 148, hy - 45); g.bezierCurveTo(hx - 150, hy - 225, hx + 150, hy - 225, hx + 148, hy - 45); g.quadraticCurveTo(hx + 75, hy - 92, hx, hy - 72); g.quadraticCurveTo(hx - 75, hy - 92, hx - 148, hy - 45); g.closePath(); });
    for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) disc(g, hx + i * 48 + j * 20, hy - 140 + j * 34, 8, "#e9c46a");
    line(g, [[hx - 118, hy - 105], [hx, hy - 135], [hx + 118, hy - 105]], 8);
  }
  if (c.hat === "koki") {
    path(g, "#fffdf8", 14, () => { g.moveTo(hx - 105, hy - 112); g.lineTo(hx - 112, hy - 235); g.bezierCurveTo(hx - 215, hy - 240, hx - 190, hy - 355, hx - 95, hy - 330); g.bezierCurveTo(hx - 70, hy - 405, hx + 75, hy - 405, hx + 98, hy - 330); g.bezierCurveTo(hx + 195, hy - 355, hx + 215, hy - 240, hx + 112, hy - 235); g.lineTo(hx + 105, hy - 112); g.quadraticCurveTo(hx, hy - 140, hx - 105, hy - 112); g.closePath(); });
    for (let i = -3; i <= 3; i++) line(g, [[hx + i * 28, hy - 138], [hx + i * 30, hy - 220]], 4, "#b9b4b0");
    path(g, null, 7, () => { g.moveTo(hx - 108, hy - 160); g.quadraticCurveTo(hx, hy - 188, hx + 108, hy - 160); });
  }
  if (c.hat === "caping") {
    path(g, col, 14, () => { g.moveTo(hx - 215, hy - 72); g.lineTo(hx, hy - 255); g.lineTo(hx + 215, hy - 72); g.quadraticCurveTo(hx, hy - 122, hx - 215, hy - 72); g.closePath(); });
    for (let i = -3; i <= 3; i++) line(g, [[hx, hy - 242], [hx + i * 55, hy - 94 - (9 - i * i) * 2]], 4, "rgba(70,40,10,.55)");
  }
  if (c.hat === "ikat") { path(g, col, 11, () => { g.moveTo(hx - 148, hy - 62); g.quadraticCurveTo(hx, hy - 118, hx + 148, hy - 62); g.lineTo(hx + 138, hy - 100); g.quadraticCurveTo(hx, hy - 158, hx - 138, hy - 100); g.closePath(); }); for (const d of [0, 1]) path(g, col, 9, () => { g.moveTo(hx - 145, hy - 85); g.lineTo(hx - 225 + d * 20, hy - 60 + d * 62); g.lineTo(hx - 195 + d * 20, hy - 25 + d * 55); g.closePath(); }); }
  if (c.hat === "bandana") {
    path(g, col, 13, () => { g.moveTo(hx - 148, hy - 48); g.bezierCurveTo(hx - 150, hy - 215, hx + 150, hy - 215, hx + 148, hy - 48); g.quadraticCurveTo(hx, hy - 125, hx - 148, hy - 48); g.closePath(); });
    for (const [x, y] of [[-85, -115], [-40, -150], [10, -125], [60, -155], [95, -105], [-5, -175]]) disc(g, hx + x, hy + y, 9, "#fff");
    disc(g, hx - 150, hy - 62, 25, col, 10);
  }
  if (c.hat === "mahkota") { path(g, "#f2bf3c", 13, () => { g.moveTo(hx - 112, hy - 98); g.lineTo(hx - 130, hy - 235); g.lineTo(hx - 62, hy - 178); g.lineTo(hx, hy - 265); g.lineTo(hx + 62, hy - 178); g.lineTo(hx + 130, hy - 235); g.lineTo(hx + 112, hy - 98); g.quadraticCurveTo(hx, hy - 132, hx - 112, hy - 98); g.closePath(); }); for (const [x, y] of [[0, -165], [-68, -145], [68, -145]]) disc(g, hx + x, hy + y, 15, "#d7263d", 7); }
  if (c.hat === "bajak") {
    path(g, col, 14, () => { g.moveTo(hx - 235, hy - 90); g.quadraticCurveTo(hx - 130, hy - 130, hx - 105, hy - 205); g.quadraticCurveTo(hx, hy - 265, hx + 105, hy - 205); g.quadraticCurveTo(hx + 130, hy - 130, hx + 235, hy - 90); g.quadraticCurveTo(hx, hy - 150, hx - 235, hy - 90); g.closePath(); });
    line(g, [[hx - 205, hy - 102], [hx - 100, hy - 138], [hx, hy - 147], [hx + 100, hy - 138], [hx + 205, hy - 102]], 7, "#e9b949");
    disc(g, hx + 70, hy - 175, 24, "#fff", 6); disc(g, hx + 70, hy - 175, 12, "#d7263d");
  }
  if (c.hat === "hijab") { path(g, c.hatColor, 14, () => { g.moveTo(hx - 150, hy + 40); g.bezierCurveTo(hx - 200, hy - 235, hx + 200, hy - 235, hx + 150, hy + 40); g.bezierCurveTo(hx + 128, hy - 60, hx + 85, hy - 98, hx, hy - 100); g.bezierCurveTo(hx - 85, hy - 98, hx - 128, hy - 60, hx - 150, hy + 40); g.closePath(); }); line(g, [[hx - 110, hy - 140], [hx - 30, hy - 168]], 8, "rgba(255,255,255,.3)"); }
}

function eye(g, kind, x, y, blink, look) {
  g.strokeStyle = INK;
  if (kind === "arc") return path(g, null, 13, () => g.arc(x, y + 16, 24, Math.PI * 1.13, Math.PI * 1.87));
  if (kind === "shut" || blink > 0.6) return path(g, null, 12, () => g.arc(x, y - 16, 28, Math.PI * 0.27, Math.PI * 0.73));
  if (kind === "squeeze") { const s = x < look.cx ? 1 : -1; return line(g, [[x - 20 * s, y - 16], [x + 14 * s, y], [x - 20 * s, y + 16]], 11); }
  if (kind === "wide") { disc(g, x, y, 29, "#fff", 8); disc(g, x + look.dx, y, 9, INK); return; }
  if (kind === "open") { path(g, INK, 0, () => g.ellipse(x + look.dx, y, 15, 20, 0, 0, TAU)); disc(g, x + look.dx - 5, y - 7, 4, "#fff"); return; }
  g.save(); g.beginPath(); g.rect(x - 40, y - 5 + blink * 14, 80, 60); g.clip(); path(g, INK, 0, () => g.ellipse(x + look.dx, y - 1, 18, 21, 0, 0, TAU)); g.restore();
  line(g, [[x - 25, y - 6 + blink * 14], [x + 25, y - 6 + blink * 14]], 11);
}
function mouth(g, kind, x, y, open) {
  const inner = (fn) => { g.save(); g.beginPath(); fn(); g.fillStyle = "#4a1018"; g.fill(); g.clip(); path(g, "#fff", 0, () => g.rect(x - 70, y - 40, 140, 36)); disc(g, x, y + 48, 32, "#e8636f"); g.restore(); path(g, null, 11, fn); };
  if (kind === "flat") return line(g, [[x - 20, y], [x + 18, y + 2]], 11);
  if (kind === "smile") return path(g, null, 11, () => g.arc(x, y - 38, 52, Math.PI * 0.3, Math.PI * 0.7));
  if (kind === "frown") return path(g, null, 11, () => g.arc(x, y + 45, 48, Math.PI * 1.33, Math.PI * 1.67));
  if (kind === "smirk") return path(g, null, 11, () => { g.moveTo(x - 30, y + 4); g.quadraticCurveTo(x + 10, y + 18, x + 36, y - 14); });
  if (kind === "wavy") return path(g, null, 10, () => { g.moveTo(x - 36, y + 6); g.quadraticCurveTo(x - 18, y - 16, x, y + 2); g.quadraticCurveTo(x + 18, y + 20, x + 36, y - 4); });
  if (kind === "o") return path(g, "#4a1018", 10, () => g.ellipse(x, y + 8, 21, 26, 0, 0, TAU));
  if (kind === "teeth") { path(g, "#fff", 11, () => g.roundRect(x - 40, y - 16, 80, 38, 14)); line(g, [[x - 38, y + 3], [x + 38, y + 3]], 5); return; }
  const o = kind === "talk" ? open : 1;
  if (o < 0.15) return line(g, [[x - 22, y], [x + 22, y]], 11);
  inner(() => { g.moveTo(x - 44 * (0.7 + o * 0.3), y - 14); g.quadraticCurveTo(x, y - 26, x + 44 * (0.7 + o * 0.3), y - 14); g.bezierCurveTo(x + 38, y - 14 + 75 * o, x - 38, y - 14 + 75 * o, x - 44 * (0.7 + o * 0.3), y - 14); g.closePath(); });
}

function held(g, item, x, y, t) {
  if (item === "gelas") { x -= 52; y += 6; }
  if (item === "panci") { x -= 62; y += 30; }
  if (item === "gelas") { path(g, "#c9d3da", 9, () => g.roundRect(x - 34, y - 58, 68, 84, 10)); path(g, null, 9, () => g.arc(x + 40, y - 18, 22, -1.4, 1.4)); for (const [a, b, r] of [[-20, -62, 20], [8, -74, 25], [28, -60, 17]]) disc(g, x + a, y + b, r, "#fff", 6); }
  if (item === "obor") { line(g, [[x, y + 40], [x, y - 90]], 24); line(g, [[x, y + 38], [x, y - 88]], 12, "#8a5a32"); const f = Math.sin(t * 23) * 9; path(g, "#ff8c1a", 9, () => { g.moveTo(x - 30, y - 92); g.quadraticCurveTo(x - 45, y - 140, x + f, y - 195); g.quadraticCurveTo(x + 48, y - 135, x + 30, y - 92); g.closePath(); }); path(g, "#ffe066", 0, () => g.ellipse(x + f * 0.4, y - 118, 14, 28, 0, 0, TAU)); }
  if (item === "sendok") { line(g, [[x, y], [x + 75, y - 110]], 16); disc(g, x + 88, y - 128, 26, "#b9854a", 10); }
  if (item === "kertas") { path(g, "#f3e3bd", 9, () => g.rect(x - 45, y - 100, 104, 122)); for (let i = 0; i < 4; i++) line(g, [[x - 26, y - 70 + i * 22], [x + 38, y - 70 + i * 22]], 6, "#7a6248"); }
  if (item === "tongkat") { line(g, [[x + 8, y - 130], [x - 6, y + 180]], 26); line(g, [[x + 8, y - 128], [x - 6, y + 178]], 13, "#a9743f"); }
  if (item === "panci") { path(g, "#c8702d", 11, () => { g.moveTo(x - 90, y - 55); g.lineTo(x + 90, y - 55); g.bezierCurveTo(x + 85, y + 85, x - 85, y + 85, x - 90, y - 55); g.closePath(); }); path(g, "#f4c04a", 11, () => g.ellipse(x, y - 55, 90, 24, 0, 0, TAU)); }
}

const shade = (g, cx, cy, r, inner, outer) => { const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r * 1.08); gr.addColorStop(0, inner); gr.addColorStop(0.68, inner); gr.addColorStop(1, outer); return gr; };

/**
 * Draw one character. c: {shirt, color, accent, sash, hat, hatColor, hair, hairColor, beard, wide}
 * s: {expr, pose, look (-1..1 head turn), blink 0..1, talk 0..1, walk (phase in cycles, or null), sit, item, itemL, t}
 */
export function drawCharacter(g, c, s) {
  c = { shirt: "polos", color: "#e0862f", accent: "#f6d27a", sash: "#c8303a", hatColor: "#25201f", hairColor: "#1d1718", wide: 1, ...c };
  const e = EXPR[s.expr] || EXPR.datar, P = POSES[s.pose] || POSES.santai, t = s.t || 0, look = s.look || 0, walking = s.walk != null;
  g.save(); g.translate(CW / 2, FOOT); g.lineCap = "round"; g.lineJoin = "round";
  const bob = walking ? -Math.abs(Math.sin(s.walk * TAU)) * 16 : 0, sitDrop = s.sit ? 105 : 0;
  const hipY = -255 + bob + sitDrop, H = 285, top = hipY - H + 30, hx = look * 14, hy = top - 108;
  const wt = 188 * c.wide, wb = 228 * c.wide;
  // legs
  for (const k of [-1, 1]) {
    const hip = [k * 46, hipY + 6];
    let foot = [k * 62 + look * 8, -8], knee;
    if (walking) { const a = s.walk * TAU + (k > 0 ? Math.PI : 0); foot = [k * 25 + Math.sin(a) * 95, -8 - Math.max(0, Math.cos(a)) * 55]; }
    if (s.sit) knee = [k * 105, hipY + 40]; else knee = joint(hip, foot, Math.hypot(foot[0] - hip[0], foot[1] - hip[1]) / 2 + 6, walking ? (look >= 0 ? -1 : 1) : -k);
    if (s.sit) foot = [k * 100, -8];
    line(g, [hip, knee, foot, [foot[0] + (walking || Math.abs(look) > 0.25 ? Math.sign(look || 1) : k) * 40, foot[1] + 2]], 22);
  }
  hairBack(g, c, hx, hy);
  const hands = [];
  const arm = (k, spec, item) => {
    const sh = [k * wt * 0.44, top + 92];
    let [ox, oy, side] = spec;
    if (P.wave && k > 0) ox += Math.sin(t * 11) * 45;
    if (walking && spec === POSES.santai.L) ox += Math.sin(s.walk * TAU) * k * 35;
    const hand = [sh[0] + k * ox, sh[1] + oy], el = joint(sh, hand, 125, k * side * (hand[1] < sh[1] ? 1 : -1));
    line(g, [sh, el, hand], 20);
    if (item) held(g, item, hand[0], hand[1], t);
    disc(g, hand[0], hand[1], 25, INK);
  };
  // the arm on the far side goes behind the body when the hand stays outside it
  const frontK = look >= 0 ? 1 : -1;
  const behind = (spec) => spec[0] > 0;
  for (const k of [-frontK, frontK]) { const spec = k < 0 ? P.L : P.R; if (behind(spec) && k !== frontK) arm(k, spec, k < 0 ? s.itemL : s.item); }
  // body
  g.save(); g.beginPath(); bodyPath(g, 0, top, wt, wb, H); g.fillStyle = c.color; g.fill(); g.clip();
  (PATTERN[c.shirt] || PATTERN.polos)(g, c, top, H);
  let gr = g.createLinearGradient(-wb / 2, 0, wb / 2, 0);
  gr.addColorStop(0, "rgba(20,5,30,.42)"); gr.addColorStop(0.24, "rgba(20,5,30,0)"); gr.addColorStop(0.72, "rgba(20,5,30,0)"); gr.addColorStop(1, "rgba(20,5,30,.36)");
  g.fillStyle = gr; g.fillRect(-160, top - 40, 320, H + 60);
  line(g, [[-wt * 0.31, top + 105], [-wb * 0.33, top + H - 62]], 17, "rgba(255,255,255,.22)");
  g.restore();
  path(g, null, 16, () => bodyPath(g, 0, top, wt, wb, H));
  for (const k of [-frontK, frontK]) { const spec = k < 0 ? P.L : P.R; if (!(behind(spec) && k !== frontK)) hands.push([k, spec]); }
  // head
  const tilt = (s.tilt || 0) * Math.PI / 180;
  g.save(); g.translate(hx, hy + 140); g.rotate(tilt); g.translate(-hx, -(hy + 140));
  disc(g, hx, hy, 150, shade(g, hx, hy, 150, "#fffdfb", "#d5c9cc"));
  disc(g, hx, hy, 150, null, 17);
  const fx = hx + look * 55, narrow = 1 - Math.abs(look) * 0.22, open = s.talk || 0, blink = s.blink || 0;
  const eyes = { cx: fx, dx: look * 5 };
  for (const k of [-1, 1]) {
    const ex = fx + k * 54 * narrow;
    eye(g, e.eyes, ex, hy + 8, blink, eyes);
    const [inY, outY] = e.brow, bx = fx + k * 58 * narrow, by = hy - 40;
    line(g, [[bx - k * 30 * narrow, by + inY], [bx + k * 28 * narrow, by + outY]], 19);
  }
  g.globalAlpha = 0.28; path(g, "#d88a8a", 0, () => g.ellipse(fx - 92 * narrow, hy + 52, 22, 12, 0, 0, TAU)); path(g, "#d88a8a", 0, () => g.ellipse(fx + 92 * narrow, hy + 52, 22, 12, 0, 0, TAU)); g.globalAlpha = 1;
  mouth(g, e.mouth === "talk" || (open > 0 && e.mouth === "flat") ? "talk" : e.mouth, fx + look * 6, hy + 72, open);
  if (c.beard === "kumis") for (const k of [-1, 1]) path(g, c.hairColor, 7, () => { g.moveTo(fx, hy + 40); g.quadraticCurveTo(fx + k * 35, hy + 28, fx + k * 72, hy + 62); g.quadraticCurveTo(fx + k * 35, hy + 52, fx, hy + 56); g.closePath(); });
  if (c.beard === "jenggot") path(g, c.hairColor, 11, () => { g.moveTo(fx - 62, hy + 98); g.quadraticCurveTo(fx, hy + 118, fx + 62, hy + 98); g.quadraticCurveTo(fx + 35, hy + 190, fx, hy + 196); g.quadraticCurveTo(fx - 35, hy + 190, fx - 62, hy + 98); g.closePath(); });
  if (c.hat !== "hijab") hairFront(g, c, hx, hy);
  if (c.hat) hat(g, c, hx, hy);
  if (e.sweat) path(g, "#8fd3f4", 8, () => { const x = hx + 112, y = hy - 45 + ((t * 40) % 24); g.moveTo(x, y - 36); g.bezierCurveTo(x + 8, y - 12, x + 28, y, x + 20, y + 18); g.bezierCurveTo(x + 6, y + 36, x - 20, y + 24, x - 17, y + 6); g.bezierCurveTo(x - 14, y - 8, x - 4, y - 20, x, y - 36); g.closePath(); });
  g.restore();
  for (const [k, spec] of hands) arm(k, spec, k < 0 ? s.itemL : s.item);
  g.restore();
}
