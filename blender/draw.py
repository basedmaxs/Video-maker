"""Every picture used by the scene is painted here with Pillow: faces, clothes, floors, walls, rug. No image files."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageChops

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


def quad(a, b, c, n=20):
    return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1]) for t in np.linspace(0, 1, n)]


def cubic(a, b, c, d, n=24):
    return [tuple((1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i] for i in (0, 1)) for t in np.linspace(0, 1, n)]


# ---------------------------------------------------------------- faces
# eyes: lid | open | wide | arc | squeeze | shut.  brow: (inner y, outer y), negative is up.  mouth shape
EXPR = {
    "datar": ("lid", (0, -4), "flat", False), "senyum": ("lid", (-8, -10), "smile", False), "girang": ("arc", (-20, -16), "laugh", False),
    "kaget": ("wide", (-32, -28), "o", True), "marah": ("lid", (20, -16), "teeth", False), "cemas": ("open", (-24, 4), "wavy", True),
    "sedih": ("open", (-22, 10), "frown", False), "licik": ("lid", (12, -18), "smirk", False), "pejam": ("squeeze", (-6, 6), "wavy", True),
    "tidur": ("shut", (0, 0), "o", False), "bicara": ("open", (-12, -12), "talk", False),
}


def face(expr, blink=0.0, talk=0.0, dx=0.0, beard=None, hair="#1d1718"):
    """512 px square covering the head (300 x 300 units, centre in the middle)"""
    eyes, (bin_, bout), mouth, _ = EXPR.get(expr, EXPR["datar"])
    g = Pen(512, 512, 512 / 300, 150, 150)
    for k in (-1, 1):
        x, y = k * 47, 6
        if eyes == "arc":
            g.arc(x, y + 16, 24, math.pi * 1.13, math.pi * 1.87, 13)
        elif eyes == "shut" or blink > 0.6:
            g.arc(x, y - 16, 28, math.pi * 0.27, math.pi * 0.73, 12)
        elif eyes == "squeeze":
            s = -k
            g.line([(x - 20 * s, y - 16), (x + 14 * s, y), (x - 20 * s, y + 16)], 11)
        elif eyes == "wide":
            g.ellipse(k * 40, y, 34, 34, "#ffffff", 11)
            g.ellipse(k * 40 + dx, y, 10, 10, INK)
        elif eyes == "open":
            g.ellipse(x + dx, y, 13, 17, INK)
            g.ellipse(x + dx - 5, y - 7, 4, 4, "#ffffff")
        else:  # half-lidded: lower half of the pupil under a straight lid
            lid = y - 5 + blink * 14
            g.poly([(x + dx + 15 * math.cos(t), max(lid, y - 1 + 18 * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 40)], INK)
            g.line([(x - 23, lid - 1), (x + 23, lid - 1)], 10)
        bx = k * 50
        g.line(quad((bx - k * 24, -37 + bin_ * 0.85), (bx, -40 + (bin_ + bout) * 0.425), (bx + k * 22, -37 + bout * 0.85)), 14)
        g.ellipse(k * 86, 50, 20, 11, "#e08a8a", a=0.18)
    mx, my = 0, 62
    if mouth == "talk" or (talk > 0 and mouth == "flat"):
        mouth = "talk"
    if mouth == "flat":
        g.line([(mx - 20, my), (mx + 18, my + 2)], 11)
    elif mouth == "smile":
        g.arc(mx, my - 38, 52, math.pi * 0.3, math.pi * 0.7, 11)
    elif mouth == "frown":
        g.arc(mx, my + 45, 48, math.pi * 1.33, math.pi * 1.67, 11)
    elif mouth == "smirk":
        g.line(quad((mx - 30, my + 4), (mx + 10, my + 18), (mx + 36, my - 14)), 11)
    elif mouth == "wavy":
        g.line(quad((mx - 36, my + 6), (mx - 18, my - 16), (mx, my + 2)) + quad((mx, my + 2), (mx + 18, my + 20), (mx + 36, my - 4)), 10)
    elif mouth == "o":
        g.ellipse(mx, my + 8, 21, 26, "#4a1018", 10)
    elif mouth == "teeth":
        g.rect(mx - 40, my - 16, 80, 38, "#ffffff", 11)
        g.line([(mx - 38, my + 3), (mx + 38, my + 3)], 5)
    else:
        o = talk if mouth == "talk" else 1.0
        if o < 0.15:
            g.line([(mx - 22, my), (mx + 22, my)], 11)
        else:
            w = 44 * (0.7 + o * 0.3)
            shape = quad((mx - w, my - 14), (mx, my - 26), (mx + w, my - 14)) + cubic((mx + w, my - 14), (mx + 38, my - 14 + 75 * o), (mx - 38, my - 14 + 75 * o), (mx - w, my - 14))
            mask = Image.new("L", g.im.size, 0)
            ImageDraw.Draw(mask).polygon(g.p(shape), fill=255)
            inner = Image.new("RGBA", g.im.size, rgba("#4a1018"))
            d = ImageDraw.Draw(inner)
            (x0, y0), (x1, y1) = g.p([(mx - 70, my - 40), (mx + 70, my - 4)])
            d.rectangle((x0, y0, x1, y1), fill=(255, 255, 255, 255))
            (x0, y0), (x1, y1) = g.p([(mx - 32, my + 16), (mx + 32, my + 80)])
            d.ellipse((x0, y0, x1, y1), fill=rgba("#e8636f"))
            g.im.paste(inner, (0, 0), mask)
            g.d = ImageDraw.Draw(g.im)
            g.line(shape + [shape[1]], 11, cap=False)
    if beard == "kumis":
        for k in (-1, 1):
            g.poly(quad((0, 40), (k * 35, 28), (k * 72, 62)) + quad((k * 72, 62), (k * 35, 52), (0, 56)), hair, 6)
    if beard == "jenggot":
        g.poly(quad((-62, 98), (0, 118), (62, 98)) + quad((62, 98), (35, 190), (0, 196)) + quad((0, 196), (-35, 190), (-62, 98)), hair, 10)
    return g.done()


# ---------------------------------------------------------------- clothes (wrapped around the torso, front in the middle)
def shirt(kind, color, accent, sash):
    """1024 x 512: x goes once around the body, y from the shoulders down. Units: 1.7 px, origin top centre."""
    g = Pen(1024, 512, 1.7, 512 / 1.7, 0, bg=rgba(color))
    L, H = 310, 301
    if kind == "lurik":
        for i in range(-12, 13):
            x = i * 26
            g.line([(x, -10), (x, H + 10)], 7, accent, cap=False)
            g.line([(x + 10, -10), (x + 10, H + 10)], 2, "#000000", 0.35, cap=False)
    elif kind == "kawung":
        for j in range(8):
            for i in range(-7, 8):
                x, y = i * 46 + (j % 2) * 23, 20 + j * 44
                for k in range(4):
                    a = k * math.pi / 2 + math.pi / 4
                    g.ellipse(x + 13 * math.sin(a), y - 13 * math.cos(a), 7, 13, accent, rot=a)
                g.ellipse(x, y, 4, 4, "#2a1a12")
    elif kind == "kotak":
        for x in range(-308, 320, 44):
            g.rect(x - 8, 0, 16, H, accent, a=0.6)
        for y in range(22, H, 44):
            g.rect(-L, y - 8, 2 * L, 16, accent, a=0.6)
    elif kind == "seragam":
        g.line([(0, 30), (0, H)], 6)
        for i in range(4):
            for s in (-1, 1):
                g.ellipse(s * 34, 105 + i * 40, 9, 9, accent, 4)
        g.rect(-L, H - 84, 2 * L, 24, accent, 5)
    elif kind == "kebaya":
        g.poly([(-60, 0), (18, H * 0.62), (46, H * 0.62), (-22, 0)], accent, 6)
        g.poly([(62, 0), (8, H * 0.47), (26, H * 0.56), (94, 0)], accent, 6)
        g.rect(-L, H * 0.62, 2 * L, 46, sash, 6)
        for s in (-1, 1):
            g.ellipse(-30 + s * 27, H * 0.62 + 22, 26, 17, sash, 6, rot=s * 0.35)
        g.ellipse(-30, H * 0.62 + 23, 11, 11, sash, 5)
    elif kind == "celemek":
        g.rect(-72, 115, 144, H, "#fbf7ee", 6)
        g.line([(-72, 115), (-35, 20)], 7)
        g.line([(72, 115), (35, 20)], 7)
        g.rect(-45, 175, 90, 55, None, 5)
    elif kind == "sabuk":
        g.line([(0, 30), (0, H - 100)], 5)
        g.rect(-L, H - 100, 2 * L, 36, "#4a2c1c", 6)
        g.rect(-22, H - 104, 44, 44, "#e9b949", 5)
    elif kind == "rompi":
        for s in (-1, 1):
            g.poly([(s * 34, -10), (s * 318, -10), (s * 318, H + 10), (s * 22, H + 10)], accent, 6)
        for i in range(3):
            g.ellipse(40, 130 + i * 48, 7, 7, "#e9b949", 4)
    return g.done()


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


def paper():
    g = Pen(256, 300, 1.0, bg=rgba("#f3e3bd"))
    for i in range(6):
        g.line([(40, 50 + i * 40), (216 - (i % 3) * 30, 50 + i * 40)], 12, "#7a6248")
    return g.done()


def dots(base, dot="#ffffff", n=8, r=16):
    g = Pen(512, 256, 1.0, bg=rgba(base), ss=2)
    for j in range(4):
        for i in range(n):
            g.ellipse(i * 512 / n + (j % 2) * 256 / n, 30 + j * 62, r, r, dot)
    return g.done()
