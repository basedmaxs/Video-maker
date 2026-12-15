"""Everything laid over the finished 1080x1920 frame: modes (colour looks, CCTV, binoculars, magnifier, spotlight),
effects anchored to actors or places, weather, labels and full-screen inserts. All are pure functions of the time."""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

import char
from draw import rnd

W, H = 1080, 1920
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts", "ArchivoBlack-Regular.ttf")
INK = (36, 23, 38)


def font(size):
    return ImageFont.truetype(FONT, max(4, int(size)))


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def back(x):
    x = clamp(x) - 1
    return 1 + 2.7 * x ** 3 + 1.7 * x ** 2


# ---------------- modes ----------------
def _grey(a):
    return (a @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]


def _tint(a, dark, light):
    k = _grey(a)
    return np.array(dark, np.float32) / 255 * (1 - k) + np.array(light, np.float32) / 255 * k


def _radial(cx, cy, rx, ry):
    y, x = np.ogrid[0:H, 0:W]
    return np.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2).astype(np.float32)


def kilasbalik(a, m, t):
    out = _tint(a, (44, 24, 18), (255, 232, 190))
    out *= (1 - 0.55 * np.clip((_radial(W / 2, H / 2, W * 0.62, H * 0.58) - 0.6) / 0.6, 0, 1))[..., None]
    grain = np.random.default_rng(int(t * 12)).normal(0, 0.035, (H // 4, W // 4)).astype(np.float32)
    return out + np.kron(grain, np.ones((4, 4), np.float32))[..., None]


def hitamputih(a, m, t):
    return np.clip((np.repeat(_grey(a), 3, 2) - 0.5) * 1.3 + 0.5, 0, 1)


def malam(a, m, t):
    return _tint(a, (6, 10, 34), (150, 186, 255)) * 0.55 + a * np.array([0.22, 0.3, 0.52], np.float32)


def mimpi(a, m, t):
    soft = Image.fromarray((a * 255).astype(np.uint8)).resize((W // 6, H // 6)).filter(ImageFilter.GaussianBlur(5)).resize((W, H))
    soft = np.asarray(soft, np.float32) / 255
    out = 1 - (1 - a * 0.85) * (1 - soft * 0.55)
    out = out * np.array([1.02, 0.94, 1.08], np.float32)
    edge = np.clip((_radial(W / 2, H * 0.48, W * 0.55, H * 0.46) - 0.7) / 0.5, 0, 1)[..., None]
    return out * (1 - edge) + (soft * 0.6 + np.array([0.45, 0.36, 0.62], np.float32) * 0.6) * edge


def bahaya(a, m, t):
    beat = 0.5 + 0.5 * math.sin(t * 9)
    edge = np.clip((_radial(W / 2, H / 2, W * 0.65, H * 0.6) - 0.35) / 0.65, 0, 1)[..., None]
    k = edge * (0.45 + 0.4 * beat)
    return (a * (1 - k) + np.array([0.85, 0.05, 0.05], np.float32) * k) * np.array([1.05, 0.9, 0.9], np.float32)


def cctv(a, m, t):
    small = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((W // 2, H // 2)).resize((W, H), Image.NEAREST)
    out = _tint(np.asarray(small, np.float32) / 255, (8, 20, 14), (205, 240, 215))
    out[::6] *= 0.62
    out[1::6] *= 0.78
    bar = int((t * 420) % (H + 300)) - 150
    out[max(0, bar):max(0, min(H, bar + 110))] += 0.07
    out += np.random.default_rng(int(t * 30)).normal(0, 0.03, (H, W, 1)).astype(np.float32)
    im = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    d.text((60, 250), m.get("text", "CAM 2"), font=font(52), fill="#eafff0", stroke_width=3, stroke_fill="#04140a")
    s = int(t)
    d.text((60, 318), f"00:{s // 60:02d}:{s % 60:02d}:{int(t * 30) % 30:02d}", font=font(40), fill="#eafff0", stroke_width=3, stroke_fill="#04140a")
    if int(t * 2) % 2 == 0:
        d.ellipse((W - 250, 262, W - 214, 298), fill="#ff3a30")
    d.text((W - 196, 252), "REC", font=font(48), fill="#eafff0", stroke_width=3, stroke_fill="#04140a")
    for x, y, dx, dy in ((40, 200, 1, 1), (W - 40, 200, -1, 1), (40, H - 200, 1, -1), (W - 40, H - 200, -1, -1)):
        d.line([(x, y + 90 * dy), (x, y), (x + 90 * dx, y)], fill="#eafff0", width=7)
    return np.asarray(im, np.float32) / 255


def teropong(a, m, t):
    cx, cy = W / 2 + math.sin(t * 1.3) * 14, H * 0.47 + math.cos(t * 1.7) * 12
    d = np.minimum(_radial(cx - 215, cy, 430, 430), _radial(cx + 215, cy, 430, 430))
    mask = np.clip((1.0 - d) * 30, 0, 1)[..., None]
    lens = a * (1 - 0.35 * np.clip((d - 0.75) / 0.25, 0, 1))[..., None]
    return lens * mask + np.array([0.02, 0.015, 0.02], np.float32) * (1 - mask)


def sorot(a, m, t):
    x, y, ppm = m["at_px"]
    r = m.get("radius", 0.85) * ppm * back(m["age"] / 0.35) + 1
    d = _radial(x, y, r, r * 1.35)
    mask = np.clip((1.12 - d) / 0.24, 0, 1)[..., None]
    return a * (0.14 + 0.92 * mask)


def lup(a, m, t):
    x, y, ppm = m["at_px"]
    zoom, R = m.get("zoom", 2.2), m.get("radius", 0.42) * ppm
    R = clamp(R, 180, 430) * back(m["age"] / 0.3) + 1
    tx, ty = clamp(x, R + 30, W - R - 30), clamp(y - R * 0.2, R + 120, H - R - 520)
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    r = R / zoom
    glass = im.crop((int(x - r), int(y - r), int(x + r), int(y + r))).resize((int(2 * R), int(2 * R)), Image.LANCZOS)
    mask = Image.new("L", glass.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, glass.width - 1, glass.height - 1), fill=255)
    hx, hy = tx + R * 0.7, ty + R * 0.7
    d = ImageDraw.Draw(im)
    d.line([(hx, hy), (hx + R * 0.55, hy + R * 0.55)], fill=INK, width=int(R * 0.22))
    d.line([(hx, hy), (hx + R * 0.53, hy + R * 0.53)], fill=(150, 96, 52), width=int(R * 0.14))
    im.paste(glass, (int(tx - R), int(ty - R)), mask)
    for w, c in ((R * 0.12, INK), (R * 0.07, (222, 176, 84))):
        d.ellipse((tx - R - w / 2, ty - R - w / 2, tx + R + w / 2, ty + R + w / 2), outline=c, width=int(w))
    d.arc((tx - R * 0.78, ty - R * 0.78, tx + R * 0.78, ty + R * 0.78), 200, 250, fill=(255, 255, 255), width=int(R * 0.06))
    return np.asarray(im, np.float32) / 255


MODES = dict(kilasbalik=kilasbalik, hitamputih=hitamputih, malam=malam, mimpi=mimpi, bahaya=bahaya, cctv=cctv, teropong=teropong, sorot=sorot, lup=lup)


# ---------------- effects ----------------
# flat drawings from toon/fx.js: name -> (size in metres, default offset from the actor's head: right, up)
SPRITES = dict(tanya=(.6, 0, .55), seru=(.6, 0, .55), marah=(.45, .15, .34), sakit=(1.25, 0, 0), zzz=(1.2, .05, .55), bintang=(.85, 0, .3),
               nada=(.45, .12, .48), keringat=(.2, .19, .03), hati=(.5, 0, .58), ide=(.62, 0, .6), uang=(.5, 0, .55), percikan=(1.1, 0, 0),
               asap=(1.2, 0, 0), debu=(2.4, 0, 0), cipratan=(1.8, 0, 0), riak=(1.8, 0, 0), ledakan=(3.6, 0, 0))
FADE_FROM = dict(ledakan=0.62, debu=0.3)


def sprite_fx(im, fx, anchor, age, dur):
    """a flat drawing from toon/fx.js at an anchor (screen x, y, pixels per metre)"""
    x, y, ppm = anchor
    name, k = fx["fx"], clamp(age / dur)
    if name not in SPRITES:
        raise SystemExit(f"unknown fx '{name}': {', '.join([*SPRITES, *SCREEN])}")
    metres, right, _ = SPRITES[name]
    if fx.get("who"):
        x += fx.get("dx", right) * ppm
    rgba = char.sprite(dict(kind="fx", name=name, k=round(k, 3), t=round(age, 3), s=1))
    w = metres * ppm * fx.get("size", 1.0)
    sp = Image.fromarray(rgba.copy(), "RGBA")
    sp = sp.resize((max(1, int(w)), max(1, int(w * sp.height / sp.width))), Image.LANCZOS)
    start = FADE_FROM.get(name)
    if start is not None and k > start:
        sp.putalpha(sp.getchannel("A").point(lambda v: int(v * (1 - k) / (1 - start))))
    im.paste(sp, (int(x - sp.width / 2), int(y - sp.height / 2)), sp)


def hujan(im, fx, anchor, age, dur):
    d = ImageDraw.Draw(im, "RGBA")
    for i in range(int(260 * fx.get("density", 1))):
        x = (rnd(i, 1) * (W + 300) - age * 320) % (W + 300) - 150
        y = (rnd(i, 2) * H + age * (1900 + 700 * rnd(i, 3))) % H
        d.line([(x, y), (x - 11, y + 66)], fill=(220, 236, 255, 175), width=5)


def salju(im, fx, anchor, age, dur):
    d = ImageDraw.Draw(im, "RGBA")
    for i in range(int(220 * fx.get("density", 1))):
        r = 3 + 9 * rnd(i, 3) ** 2
        x = (rnd(i, 1) * W + math.sin(age * 1.4 + i) * 40) % W
        y = (rnd(i, 2) * H + age * (90 + 170 * rnd(i, 4))) % H
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 215))


def konfeti(im, fx, anchor, age, dur):
    d = ImageDraw.Draw(im, "RGBA")
    cols = ["#e2453c", "#f2c230", "#3566a8", "#3f8a5a", "#f36a8c", "#ffffff"]
    for i in range(int(170 * fx.get("density", 1))):
        x = (rnd(i, 1) * W + math.sin(age * 3 + i) * 50) % W
        y = H * 0.3 - rnd(i, 2) * H * 1.3 + age * (520 + 420 * rnd(i, 4))
        if -30 < y < H:
            a, s = age * (3 + 6 * rnd(i, 5)) + i, 11 + 10 * rnd(i, 3)
            pts = [(x + math.cos(a + k * math.pi / 2) * s * (1 if k % 2 else 0.45), y + math.sin(a + k * math.pi / 2) * s * (1 if k % 2 else 0.45)) for k in range(4)]
            d.polygon(pts, fill=cols[i % len(cols)])


def kilat(im, fx, anchor, age, dur):
    k = 1 - clamp(age / dur)
    im.paste(Image.blend(im, Image.new("RGB", im.size, fx.get("color", "#ffffff")), 0.92 * k * k))


def fokus(im, fx, anchor, age, dur):
    x, y, _ = anchor
    d = ImageDraw.Draw(im, "RGBA")
    step = int(age * 15)
    for i in range(70):
        a = (i + rnd(i, step) * 0.7) / 70 * 2 * math.pi
        r0, r1, wid = 470 + 240 * rnd(i, step + 3), 2300, 0.008 + 0.016 * rnd(i, 9)
        d.polygon([(x + r0 * math.cos(a), y + r0 * math.sin(a) * 1.25), (x + r1 * math.cos(a - wid), y + r1 * math.sin(a - wid)),
                   (x + r1 * math.cos(a + wid), y + r1 * math.sin(a + wid))], fill=(255, 255, 255, 190))


def _wobbly(cx, cy, rx, ry, k, seed):
    n = 60
    return [(cx + rx * math.cos(a) * (1 + 0.04 * math.sin(3 * a + seed)), cy + ry * math.sin(a) * (1 + 0.04 * math.cos(2 * a + seed)))
            for a in [-1.9 + 6.7 * k * i / n for i in range(n + 1)]]


def lingkaran(im, fx, anchor, age, dur):
    x, y, ppm = anchor
    r = fx.get("radius", 0.42) * ppm
    pts = _wobbly(x, y, r, r * 1.08, clamp(age / 0.35), 2)
    d = ImageDraw.Draw(im)
    for w, c in ((30, "#ffffff"), (18, "#e5322b")):
        d.line(pts, fill=c, width=w, joint="curve")


def panah(im, fx, anchor, age, dur):
    x, y, ppm = anchor
    side = fx.get("side", -1 if x > W / 2 else 1)
    bob = math.sin(age * 9) * 14
    tip = (x + side * (0.36 * ppm + bob), y - 0.16 * ppm)
    k = back(age / 0.3)
    tail = (tip[0] + side * 250 * k, tip[1] - 190 * k)
    ang = math.atan2(tip[1] - tail[1], tip[0] - tail[0])
    head = [(tip[0], tip[1])] + [(tip[0] - 86 * math.cos(ang + s * 0.52), tip[1] - 86 * math.sin(ang + s * 0.52)) for s in (-1, 1)]
    d = ImageDraw.Draw(im)
    d.line([tail, tip], fill=INK, width=50)
    d.polygon(head, fill="#e5322b", outline=INK, width=10)
    d.line([tail, (tip[0] - 56 * math.cos(ang), tip[1] - 56 * math.sin(ang))], fill="#e5322b", width=30)


def label(im, fx, anchor, age, dur):
    x, y, ppm = anchor
    text = str(fx["text"])
    f = font(54)
    tw = f.getlength(text)
    k = back(age / 0.28)
    lx = clamp(x + fx.get("dx", -0.35 if x > W / 2 else 0.35) * ppm, tw / 2 + 60, W - tw / 2 - 60)
    ly = clamp(y - fx.get("dy", 0.62) * ppm, 180, 1250)
    d = ImageDraw.Draw(im)
    d.line([(x, y - 0.24 * ppm), (lx, ly)], fill=INK, width=12)
    d.ellipse((x - 14, y - 0.24 * ppm - 14, x + 14, y - 0.24 * ppm + 14), fill="#ffffff", outline=INK, width=7)
    w, h = (tw + 56) * k, 96 * k
    d.rounded_rectangle((lx - w / 2, ly - h / 2, lx + w / 2, ly + h / 2), 22, fill="#fdf6e3", outline=INK, width=9)
    if k > 0.8:
        d.text((lx, ly), text, font=f, anchor="mm", fill=INK)


def judul(im, fx, anchor, age, dur):
    text = str(fx["text"]).upper()
    size = 150 * back(age / 0.3) + 1
    f = font(size)
    if f.getlength(text) > 960:
        size *= 960 / f.getlength(text)
        f = font(size)
    ImageDraw.Draw(im).text((W / 2, fx.get("y", 360)), text, font=f, anchor="mm", fill=fx.get("color", "#ffffff"),
                            stroke_width=max(1, int(size * 0.1)), stroke_fill=INK)


def ukur(im, fx, anchor, age, dur):
    """measuring line with arrow heads between two places"""
    (x0, y0, _), (x1, y1, _) = anchor
    k = clamp(age / 0.4)
    ex, ey = x0 + (x1 - x0) * k, y0 + (y1 - y0) * k
    d = ImageDraw.Draw(im)
    ang = math.atan2(y1 - y0, x1 - x0)
    for w, c in ((20, INK), (9, "#ffffff")):
        d.line([(x0, y0), (ex, ey)], fill=c, width=w)
    for (px, py), s in (((x0, y0), 1), ((ex, ey), -1)):
        d.polygon([(px, py)] + [(px + s * 44 * math.cos(ang + q), py + s * 44 * math.sin(ang + q)) for q in (-0.5, 0.5)], fill="#ffffff", outline=INK, width=6)
    f, text = font(72), str(fx["text"])
    tx = (x0 + x1) / 2 + 30
    if tx + f.getlength(text) > W - 30:  # keep the words on screen: other side of the line
        tx = max(30, (x0 + x1) / 2 - 30 - f.getlength(text))
    d.text((tx, (y0 + y1) / 2 - (60 if abs(x1 - x0) > abs(y1 - y0) else 0)), text, font=f, anchor="lm", fill="#ffffff", stroke_width=8, stroke_fill=INK)


def _card(w, h, color, angle, draw_on):
    card = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    d.rounded_rectangle((0, 0, w - 1, h - 1), 18, fill=color, outline=INK, width=10)
    draw_on(card, d)
    return card.rotate(angle, expand=True, resample=Image.BICUBIC)


def _drop(im, card, age, cy):
    """the card flies in, the scene behind it dims"""
    k = back(age / 0.34)
    im.paste(Image.blend(im, Image.new("RGB", im.size, "#120c14"), 0.55 * clamp(age / 0.2)))
    card = card.resize((max(1, int(card.width * (0.5 + 0.5 * k))), max(1, int(card.height * (0.5 + 0.5 * k)))), Image.LANCZOS)
    im.paste(card, (int(W / 2 - card.width / 2), int(cy - card.height / 2 + (1 - clamp(age / 0.25)) * 260)), card)


def _lines(d, text, f, width):
    out, cur = [], ""
    for word in str(text).split():
        if cur and f.getlength(cur + " " + word) > width:
            out.append(cur)
            cur = word
        else:
            cur = f"{cur} {word}".strip()
    return out + [cur]


def koran(im, fx, anchor, age, dur):
    def body(card, d):
        d.text((450, 70), fx.get("name", "KABAR DESA"), font=font(52), anchor="mm", fill=INK)
        d.line([(40, 118), (860, 118)], fill=INK, width=6)
        y = 190
        f = font(84)
        for line in _lines(d, fx["text"], f, 800)[:3]:
            d.text((450, y), line, font=f, anchor="mm", fill=INK)
            y += 98
        d.rectangle((60, y, 420, y + 300), fill="#c9bfa8", outline=INK, width=7)
        d.ellipse((180, y + 50, 300, y + 170), fill="#8f857a")
        d.pieslice((130, y + 170, 350, y + 420), 180, 360, fill="#8f857a")
        for j in range(11):
            d.line([(470, y + 12 + j * 28), (840 - int(rnd(j, 4) * 110), y + 12 + j * 28)], fill="#8a8094", width=10)
    _drop(im, _card(900, 960, "#f4ecd8", -4 + 1.5 * math.sin(age), body), age, 800)


def ponsel(im, fx, anchor, age, dur):
    def body(card, d):
        d.rounded_rectangle((34, 34, 605, 1165), 56, fill="#eef1f6")
        d.rounded_rectangle((220, 54, 420, 98), 22, fill=INK)
        d.text((320, 180), fx.get("name", "09:41"), font=font(64), anchor="mm", fill=INK)
        k = back((age - 0.3) / 0.3)
        if age > 0.3:
            top = 300 - (1 - k) * 90
            d.rounded_rectangle((64, top, 576, top + 560), 40, fill="#ffffff", outline=INK, width=7)
            d.ellipse((96, top + 36, 176, top + 116), fill="#e5322b", outline=INK, width=6)
            y = top + 190
            for line in _lines(d, fx["text"], font(46), 440)[:6]:
                d.text((104, y), line, font=font(46), anchor="ls", fill=INK)
                y += 64
    _drop(im, _card(640, 1200, "#3a3442", 3, body), age, 820)


def papan(im, fx, anchor, age, dur):
    """flip board counting from one number to another"""
    a, b = fx.get("from", 0), fx.get("to", fx.get("from", 0))
    value = round(a + (b - a) * clamp((age - 0.25) / max(0.1, fx.get("count", dur - 0.6))))
    text = f"{value:,}".replace(",", ".")

    def body(card, d):
        d.text((450, 84), str(fx.get("text", "")).upper(), font=font(56), anchor="mm", fill="#ffffff")
        cell = min(150, 800 // max(1, len(text)))
        x = 450 - cell * len(text) / 2
        for c in text:
            d.rounded_rectangle((x + 6, 160, x + cell - 6, 430), 16, fill="#1d1b22", outline=INK, width=6)
            d.text((x + cell / 2, 295), c, font=font(cell * 1.15), anchor="mm", fill="#f6f1e6")
            d.line([(x + 6, 295), (x + cell - 6, 295)], fill="#000000", width=5)
            x += cell
    _drop(im, _card(900, 480, "#2f7a52", -2, body), age, 760)


SCREEN = dict(hujan=hujan, salju=salju, konfeti=konfeti, kilat=kilat, fokus=fokus, lingkaran=lingkaran, panah=panah, label=label,
              judul=judul, ukur=ukur, koran=koran, ponsel=ponsel, papan=papan)
DEFAULT_DUR = dict(kilat=0.3, ledakan=1.1, percikan=0.45, asap=0.7, debu=0.9, cipratan=0.9, riak=1.2, keringat=1.0)


def active(items, key, t, shot_dur):
    """(item, seconds since it began, its length) for those running at shot time t"""
    for it in items:
        at = it.get("at", 0.0)
        dur = it.get("dur", DEFAULT_DUR.get(it[key], shot_dur - at))
        if at <= t < at + dur:
            yield it, t - at, dur


def apply(im, spec, t, anchor_of):
    """modes first (they recolour the picture), then effects. anchor_of(dict) -> screen x, y, pixels per metre"""
    modes = spec.get("mode") or []
    modes = [dict(name=modes)] if isinstance(modes, str) else [modes] if isinstance(modes, dict) else modes
    for m, age, _ in active(modes, "name", t, spec["dur"]):
        if m["name"] not in MODES:
            raise SystemExit(f"unknown mode '{m['name']}': {', '.join(MODES)}")
        data = dict(m, age=age)
        if m["name"] in ("sorot", "lup"):
            data["at_px"] = anchor_of(m)
        a = MODES[m["name"]](np.asarray(im, np.float32) / 255, data, t)
        im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    for f, age, dur in active(spec.get("fx", []), "fx", t, spec["dur"]):
        if f["fx"] == "ukur":
            anchor = (anchor_of(dict(at3=f["from3"])), anchor_of(dict(at3=f["to3"])))
        else:
            if f["fx"] in SPRITES and f.get("who"):
                f = dict(dict(up=SPRITES[f["fx"]][2]), **f)
            anchor = anchor_of(f)
        if f["fx"] in SCREEN:
            SCREEN[f["fx"]](im, f, anchor, age, dur)
        else:
            sprite_fx(im, f, anchor, age, dur)
    return im
