"""Every picture used by the scene is painted here with Pillow: floors, walls, rug, the cut earth. No image files."""
import math
import numpy as np
from PIL import Image, ImageDraw

INK = "#140f12"


def rnd(i, s=0):
    v = math.sin(i * 127.1 + s * 311.7) * 43758.5453
    return v - math.floor(v)


def rgba(hex_, a=1.0):
    return tuple(int(hex_[i:i + 2], 16) for i in (1, 3, 5)) + (int(a * 255),)


class Pen:
    """draws in drawing units on a supersampled layer"""

    def __init__(self, w, h, k=1.0, ox=0.0, oy=0.0, ss=3, bg=(0, 0, 0, 0)):
        self.k, self.ox, self.oy, self.ss = k * ss, ox, oy, ss
        self.size = (w, h)
        self.im = Image.new("RGBA", (w * ss, h * ss), bg)
        self.d = ImageDraw.Draw(self.im)

    def p(self, pts):
        return [((x + self.ox) * self.k, (y + self.oy) * self.k) for x, y in pts]

    def line(self, pts, w, color=INK, a=1.0, cap=True):
        q, w, c = self.p(pts), max(1, int(w * self.k)), rgba(color, a)
        self.d.line(q, fill=c, width=w, joint="curve")
        if cap:
            for x, y in (q[0], q[-1]):
                self.d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=c)

    def poly(self, pts, fill=None, line=0, color=INK, a=1.0):
        if fill:
            self.d.polygon(self.p(pts), fill=rgba(fill, a))
        if line:
            self.line(list(pts) + [pts[0], pts[1]], line, color, cap=False)

    def ellipse(self, x, y, rx, ry, fill=None, line=0, color=INK, a=1.0, rot=0.0):
        c, s = math.cos(rot), math.sin(rot)
        pts = [(x + rx * math.cos(t) * c - ry * math.sin(t) * s, y + rx * math.cos(t) * s + ry * math.sin(t) * c) for t in np.linspace(0, 2 * math.pi, 48)]
        self.poly(pts, fill, line, color, a)

    def rect(self, x, y, w, h, fill=None, line=0, color=INK, a=1.0):
        self.poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], fill, line, color, a)

    def arc(self, x, y, r, a0, a1, w, color=INK):
        self.line([(x + r * math.cos(t), y + r * math.sin(t)) for t in np.linspace(a0, a1, 24)], w, color)

    def done(self):
        return self.im.resize(self.size, Image.LANCZOS)


def cubic(a, b, c, d, n=24):
    return [tuple((1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i] for i in (0, 1)) for t in np.linspace(0, 1, n)]


# ---------------------------------------------------------------- faces
# eyes: lid | open | wide | arc | squeeze | shut.  brow: (inner y, outer y), negative is up.  mouth shape


# ---------------------------------------------------------------- clothes (wrapped around the torso, front in the middle)


# ---------------------------------------------------------------- surfaces
def _speckle(g, w, h, n, colors, r0, r1, seed):
    for i in range(n):
        c, a = colors[int(rnd(i, seed) * len(colors))]
        r = r0 + rnd(i, seed + 3) * (r1 - r0)
        x, y = rnd(i, seed + 1) * w, rnd(i, seed + 2) * h
        g.d.ellipse((x - r, y - r, x + r, y + r), fill=rgba(c, a))


def _layer(w, h, base):
    return Image.new("RGB", (w, h), rgba(base)[:3])  # RGB base, so translucent strokes blend


class _L:
    def __init__(self, im):
        self.im = im
        self.d = ImageDraw.Draw(im, "RGBA")


def planks(base="#c98a48", seed=1):
    w = h = 512
    g = _L(_layer(w, h, base))
    n, pw = 6, w / 6
    for i in range(n):
        g.d.rectangle((i * pw, 0, (i + 1) * pw, h), fill=rgba("#ffdca0" if rnd(i, seed) > 0.5 else "#3c1905", 0.08 + rnd(i, seed + 1) * 0.14))
        for k in range(26):
            x = i * pw + rnd(k, i + seed) * pw
            pts = cubic((x, 0), (x + 9, h * 0.33), (x - 9, h * 0.66), (x, h))
            g.d.line(pts, fill=rgba("#462008", 0.08 + rnd(k, i) * 0.18), width=int(1 + rnd(k, i + 3) * 3))
        g.d.rectangle((i * pw, 0, i * pw + 5, h), fill=rgba("#3a1d0c"))
        y = rnd(i, seed + 7) * h
        g.d.rectangle((i * pw, y, (i + 1) * pw, y + 5), fill=rgba("#3a1d0c"))
        for dx in (18, pw - 18):
            g.d.ellipse((i * pw + dx - 4, y + 14, i * pw + dx + 4, y + 22), fill=rgba("#3a1d0c"))
    return g.im


def sand(base="#b98a5c"):
    g = _L(_layer(512, 512, base))
    _speckle(g, 512, 512, 90, [("#5a371e", 0.10), ("#ffdcaa", 0.10)], 18, 60, 3)
    _speckle(g, 512, 512, 2600, [("#462d19", 0.35), ("#ffe6be", 0.28)], 0.6, 2.6, 9)
    return g.im


def grass():
    g = _L(_layer(512, 512, "#6fae45"))
    _speckle(g, 512, 512, 80, [("#1e5a1e", 0.16), ("#d2f078", 0.14)], 20, 60, 5)
    for i in range(2200):
        x, y = rnd(i, 2) * 512, rnd(i, 3) * 512
        g.d.line((x, y, x + (rnd(i, 4) - 0.5) * 8, y - 6 - rnd(i, 5) * 8), fill=rgba("#4c8c33" if rnd(i, 1) > 0.5 else "#93cc5a"), width=2)
    return g.im


def stone(base="#a59d92"):
    g = _L(_layer(512, 512, "#5d564f"))
    for j in range(6):
        for i in range(-1, 4):
            x, y = i * 170 + (j % 2) * 85, j * 512 / 6
            g.d.rounded_rectangle((x + 5, y + 5, x + 165, y + 512 / 6 - 4), 14, fill=rgba(base))
            g.d.rounded_rectangle((x + 5, y + 5, x + 165, y + 512 / 6 - 4), 14, fill=rgba("#fffaeb" if rnd(i + 2, j) > 0.5 else "#281e14", 0.06 + rnd(j, i + 2) * 0.14))
    _speckle(g, 512, 512, 1500, [("#281e19", 0.25), ("#ffffff", 0.18)], 0.6, 2.4, 4)
    return g.im


def weave(base="#d8c49a", stripe="#8c6b45"):
    g = _L(_layer(256, 256, base))
    for y in range(0, 256, 8):
        g.d.rectangle((0, y, 256, y + 3), fill=rgba("#3c230a", 0.16))
    for x in range(0, 256, 8):
        g.d.rectangle((x, 0, x + 3, 256), fill=rgba("#fff5d7", 0.14))
    for x in range(0, 256, 64):
        g.d.rectangle((x, 0, x + 7, 256), fill=rgba(stripe))
    return g.im


def thatch():
    g = _L(_layer(512, 512, "#8a5f2c"))
    for i in range(2400):
        x, y = rnd(i, 2) * 512, rnd(i, 3) * 512
        g.d.line((x, y, x + (rnd(i, 4) - 0.5) * 10, y + 40 + rnd(i, 5) * 50), fill=rgba(["#caa04f", "#a87a36", "#e0bd6b", "#6d481f"][i % 4]), width=int(2 + rnd(i, 1) * 2))
    for y in range(0, 512, 128):
        g.d.rectangle((0, y, 512, y + 12), fill=rgba("#321c08", 0.45))
    return g.im


def rug():
    w, h = 512, 768
    g = _L(_layer(w, h, "#a62230"))
    for m, c, lw in [(14, "#232750", 28), (34, "#e3a93c", 8), (62, "#232750", 14), (80, "#e3a93c", 4)]:
        g.d.rectangle((m - lw / 2, m - lw / 2, w - m + lw / 2, h - m + lw / 2), outline=rgba(c), width=lw)
    for y in range(110, h - 90, 46):
        for x in range(110, w - 90, 46):
            g.d.rectangle((x, y, x + 6, y + 6), fill=rgba("#f0be5a", 0.55))
    p = Pen(w, h, 1.0, ss=2)
    for r, c in [(150, "#232750"), (108, "#e3a93c"), (68, "#a62230"), (30, "#f4e3b0")]:
        for i in range(12):
            a = i * math.pi / 6
            p.ellipse(w / 2 + r * 0.62 * math.sin(a), h / 2 - r * 0.62 * math.cos(a), r * 0.24, r * 0.42, c, rot=a)
        p.ellipse(w / 2, h / 2, r * 0.45, r * 0.45, c)
    top = p.done()
    g.im.paste(top, (0, 0), top)
    return g.im


def _blob(cx, cy, rx, ry, seed, wob=0.05, n=80, power=3.0):
    """rounded, slightly uneven outline (a squircle), in drawing units"""
    pts = []
    for i in range(n):
        a = i / n * 2 * math.pi
        c, s = math.cos(a), math.sin(a)
        k = 1 + wob * (math.sin(3 * a + seed) + 0.6 * math.sin(7 * a + seed * 2.3))
        pts.append((cx + rx * math.copysign(abs(c) ** (2 / power), c) * k, cy + ry * math.copysign(abs(s) ** (2 / power), s) * k))
    return pts


def earth(rooms, tunnels, seed=3, width=16.0, depth=14.0, px=128):
    """the cut face of the ground. Story metres: x right, y up, the surface at y = 0 (drawn downwards here)"""
    g = Pen(int(width * px), int(depth * px), px, width / 2, 0.0, ss=2, bg=rgba("#3a2620"))

    def wave(y, i, amp=0.16):
        return [(x, y + amp * math.sin(x * 0.9 + i * 2) + amp * 0.5 * math.sin(x * 2.3 + i)) for x in np.linspace(-width / 2 - 0.2, width / 2 + 0.2, 90)]

    for i, (top, col) in enumerate([(0.0, "#8a5a34"), (1.1, "#b4703c"), (3.0, "#96583a"), (4.9, "#76503f"), (7.2, "#5a4a4e"), (9.8, "#40343c")]):
        band = wave(top, i) if top else [(-width / 2 - 0.2, 0.0), (width / 2 + 0.2, 0.0)]
        g.poly(band + [(width / 2 + 0.2, depth), (-width / 2 - 0.2, depth)], col)
        if top:
            g.line(band, 0.07, "#2c1b17", 0.55, cap=False)
    for i in range(420):  # pebbles and crumbs
        x, y = (rnd(i, seed) - 0.5) * width, 0.35 + rnd(i, seed + 1) * (depth - 0.4)
        r = 0.02 + 0.13 * rnd(i, seed + 2) ** 4
        stone = rnd(i, seed + 3) > 0.45
        g.ellipse(x, y, r * 1.4, r, "#c9b29a" if stone else "#3a241c", 0.028 if r > 0.07 else 0, a=0.9 if stone else 0.55, rot=rnd(i, seed + 4) * 3)
    for i in range(14):  # roots
        x, y = (i + rnd(i, seed + 5)) / 14 * width - width / 2, 0.1
        pts = [(x, y)]
        for k in range(6):
            x += (rnd(i, k) - 0.5) * 0.32
            y += 0.1 + 0.16 * rnd(i + 9, k)
            pts.append((x, y))
            if k == 2:
                g.line([(x, y), (x + (rnd(i, 8) - 0.5) * 0.9, y + 0.32)], 0.025, "#d9b98a", 0.8)
        g.line(pts[:4], 0.06, "#d9b98a", 0.85)
        g.line(pts[3:], 0.03, "#d9b98a", 0.85)
    for x, y, a in [(-2.9, 2.2, 0.5), (3.4, 4.1, -0.7), (-3.6, 7.6, 2.2)]:  # old bones
        c, s = math.cos(a) * 0.34, math.sin(a) * 0.34
        g.line([(x - c, y - s), (x + c, y + s)], 0.14)
        for e in (-1, 1):
            for side in (-1, 1):
                g.ellipse(x + e * c - side * s * 0.2, y + e * s + side * c * 0.2, 0.09, 0.09, "#eadfc6", 0.035)
        g.line([(x - c, y - s), (x + c, y + s)], 0.075, "#eadfc6")

    shapes = [(r, _blob(r["x"], -(r["y"] + r["h"] / 2 - 0.08), r["w"] / 2, r["h"] / 2 + 0.08, i * 1.7 + seed, 0.028)) for i, r in enumerate(rooms)]
    paths = [[(x, -y) for x, y in t] for t in tunnels]
    for t in paths:  # rims first so that chambers and tunnels open into one another
        g.line(t, 0.82, "#1c100e")
        g.line(t, 0.7, "#d99a5c")
    for _, outline in shapes:
        g.line(outline + outline[:2], 0.26, "#1c100e", cap=False)
        g.line(outline + outline[:2], 0.15, "#d99a5c", cap=False)
    for t in paths:
        g.line(t, 0.54, "#2e1a16")
    for r, outline in shapes:
        g.poly(outline, "#2e1a16")
        cx, floor, w, h = r["x"], -r["y"], r["w"], r["h"]
        for k, col in enumerate(("#3d241b", "#4d2e1f", "#5e3a24")):
            g.ellipse(cx, floor - h * 0.52, w * (0.4 - 0.1 * k), h * (0.42 - 0.1 * k), col)
        g.poly(_blob(cx, floor - 0.04, w * 0.46, 0.2, 2.0, 0.02), "#8b5a36", 0.04, "#1c100e")
        for j in range(9):
            g.ellipse(cx + (rnd(j, 61) - 0.5) * w * 0.8, floor - 0.04 + (rnd(j, 62) - 0.5) * 0.2, 0.045, 0.028, "#c79a68")
    grass = [(-width / 2, 0.0)] + [(x, 0.16 + 0.1 * rnd(int(i), 71)) for i, x in enumerate(np.linspace(-width / 2, width / 2, 130))] + [(width / 2, 0.0)]
    g.poly(grass, "#4f9a3c")
    g.line(grass[1:-1], 0.05, "#20401a")
    g.line([(-width / 2, 0.02), (width / 2, 0.02)], 0.09, "#7ac24e", cap=False)
    return g.done()
