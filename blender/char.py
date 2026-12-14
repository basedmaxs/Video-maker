"""3D characters in the reference style: big white ball head with a thick ink outline, glossy capsule body,
long thin black limbs, small round hands, painted face. Built from code. An adult is about 1.75 m.

Proportions measured on the reference frames, in head diameters: body 0.65 wide and 0.9 tall, legs 1.3."""
import math
import bpy
from mathutils import Vector
import kit
import draw
from kit import TAU, add, tube, bezier, sphere, surface, revolve, box

R = 0.31                 # head radius
FIT = 0.92               # overall size of a character in the sets
NECK = 1.32              # pivot of the head
HEAD = 1.595             # head centre
FORWARD = -0.1           # the head sits a little in front of the shoulders, so its outline stays whole
U = 0.0023               # metres per pose unit
HIP = 0.82
SHOULDER = 1.19
BODY = [(0.0, 0.79), (0.1, 0.797), (0.155, 0.82), (0.181, 0.865), (0.187, 0.93), (0.197, 1.08), (0.205, 1.18), (0.199, 1.25), (0.171, 1.30), (0.115, 1.332), (0.0, 1.343)]
POSES = {  # hands relative to the shoulder (x out, y down, pose units), elbow side, hand depth towards camera (m)
    "santai": ((30, 215, 1, 0.02), (30, 215, 1, 0.02)), "pinggul": ((12, 150, 1, 0.15), (12, 150, 1, 0.15)),
    "angkat": ((95, -175, 1, 0.05), (95, -175, 1, 0.05)), "tunjuk": ((25, 205, 1, 0.02), (225, -15, 1, 0.14)),
    "pegang": ((-45, 120, 1, 0.22), (-45, 120, 1, 0.22)), "sodor": ((25, 205, 1, 0.02), (105, 85, 1, 0.24)),
    "lambai": ((20, 210, 1, 0.02), (130, -130, 1, 0.08)), "pikir": ((-60, 130, 1, 0.2), (-55, -55, 1, 0.34)),
    "kaget": ((130, -40, -1, 0.1), (130, -40, -1, 0.1)), "sembah": ((-84, 80, 1, 0.25), (-84, 80, 1, 0.25)),
}


def on_head(phi, el, r=R):
    """point on the head: phi around (0 = front), el up from the equator"""
    return Vector((r * math.cos(el) * math.sin(phi), -r * math.cos(el) * math.cos(phi), r * math.sin(el)))


def lerp_keys(keys, x):
    for (a, va), (b, vb) in zip(keys, keys[1:]):
        if x <= b:
            k = max(0.0, (x - a) / (b - a))
            k = k * k * (3 - 2 * k)
            return va + (vb - va) * k
    return keys[-1][1]


def cap(parent, mat, line, r, ink=0.014, rim=0.009, name="cap"):
    """shell covering the top of the head. line(phi in -pi..pi) = lowest elevation in degrees at that direction."""
    def fn(u, v):
        phi = (u - 0.5) * TAU
        low = math.radians(line(phi))
        return on_head(phi, low + (math.pi / 2 - low) * v, r)
    o = add(name, surface(fn, 72, 16), mat, parent, ink=ink)
    add(name + "_rim", tube([fn(i / 72, 0) for i in range(73)], rim), kit.glow(kit.INK), parent)
    return o


def hairline(front, side, back, part=0.0):
    def line(phi):
        a = abs(math.degrees(phi))
        v = lerp_keys([(0, front), (45, front - 2), (80, side), (100, side - 8), (135, back), (180, back)], a)
        if part and a < 70:
            v += part * math.sin(math.radians(math.degrees(phi) * 2.6 + 30))
        return v
    return line


class Char:
    def __init__(self, look, tint="#ffffff", ink=1.0):
        c = dict(shirt="polos", color="#e0862f", accent="#f6d27a", sash="#c8303a", hat="", hatColor="#25201f", hair="", hairColor="#1d1718", beard="", wide=1.0)
        c.update(look)
        self.c, self.tint, self.ink = c, tint, ink
        self.root = kit.empty("char")
        fit = kit.empty("fit", self.root)
        fit.scale = (FIT, FIT, FIT)
        self.body = kit.empty("body", fit)
        self.faces, self.limbs, self.items, self.key = {}, [], {}, None
        self.mink = kit.glow(kit.INK)
        self._torso()
        self._head()

    def mat(self, color, tex=None, **kw):
        return kit.toon(color, tex, self.tint, **kw)

    def _torso(self):
        c = self.c
        key = f"shirt_{c['shirt']}_{c['color']}_{c['accent']}_{c['sash']}"
        tex = bpy.data.images.get(key) or kit.image(key, draw.shirt(c["shirt"], c["color"], c["accent"], c["sash"]))
        w = c["wide"]
        prof = [(r * w, z) for r, z in BODY]
        me = revolve(prof, 48, 0.75, uv=lambda u, v, p: (u, (p[2] - BODY[0][1]) / (BODY[-1][1] - BODY[0][1])))
        add("torso", me, self.mat(c["color"], tex, gloss=0.1), self.body, ink=0.019 * self.ink)

    def _head(self):
        c = self.c
        h = self.head = kit.empty("head", self.body, (0, FORWARD, NECK))
        top = self.top = kit.empty("top", h, (0, 0, HEAD - NECK))
        add("skull", sphere(R, 48, 32), self.mat("#f1ebe8", gloss=0.2, shade=0.7, rim=0.3), top, ink=0.022 * self.ink)
        if c["hat"] != "hijab":  # chin line where the head lies over the body (the hull alone is hidden there)
            d, rr = 0.075, math.sqrt(R * R - 0.075 ** 2) + 0.006
            arc = [(rr * math.cos(a), -d, rr * math.sin(a)) for a in [math.radians(212 + i * 116 / 30) for i in range(31)]]
            add("chin", tube(arc, 0.0105 * self.ink), self.mink, self.body, (0, FORWARD, HEAD))

        def fn(u, v):
            return on_head((u - 0.5) * math.radians(150), math.radians(-72 + 134 * v), R * 1.004)
        me = surface(fn, 40, 40, uv=lambda u, v, p: (p[0] / (2 * R) + 0.5, p[2] / (2 * R) + 0.5))
        self.face = add("face", me, self.face_mat("datar", 0, 0, 0), top)
        kit.camera_only(self.face)
        if c["hat"] == "hijab":
            self._hijab()
        else:
            if c["hair"] and c["hair"] != "botak":
                self._hair()
            if c["hat"]:
                self._hat()
        self.sweat = None

    def face_mat(self, expr, blink, talk, dx):
        key = (expr, blink, talk, dx)
        if key not in self.faces:
            name = f"face_{expr}_{blink}_{talk}_{dx}_{self.c['beard']}_{self.c['hairColor']}"
            tex = bpy.data.images.get(name) or kit.image(name, draw.face(expr, blink, talk, dx, self.c["beard"], self.c["hairColor"]))
            self.faces[key] = kit.decal(tex, self.tint)
        return self.faces[key]

    def _hair(self):
        c, t = self.c, self.top
        style, m = c["hair"], self.mat(c["hairColor"], gloss=0.22)
        covered = c["hat"] in ("blangkon", "bandana", "mahkota", "bajak", "koki", "peci", "caping", "ikat")
        r = R * (1.012 if covered else 1.04)
        lines = {"cepak": hairline(46, 24, -8), "jambul": hairline(44, 22, -8), "panjang": hairline(50, -22, -52, 9),
                 "belah": hairline(47, 8, -24, 10), "kuncir": hairline(48, 10, -22, 10), "sanggul": hairline(50, 12, -18, 6)}
        cap(t, m, lines.get(style, lines["belah"]), r, 0.014 * self.ink, name="hair")
        if style == "kuncir":
            pts = bezier([(0.2, 0.16, 0.12), (0.46, 0.12, 0.14), (0.5, 0.05, -0.12), (0.36, 0.02, -0.24)])
            add("tail", tube(pts, 0.095, 16, taper=0.15), m, t, ink=0.013 * self.ink)
        if style == "sanggul":
            add("bun", sphere(0.14), m, t, on_head(math.radians(165), math.radians(52), R + 0.07), ink=0.013 * self.ink)
        if style == "jambul" and not covered:
            pts = bezier([(-0.03, -0.14, 0.29), (-0.02, -0.2, 0.43), (0.12, -0.14, 0.43)])
            add("tuft", tube(pts, 0.075, 16, taper=0.2), m, t, ink=0.012 * self.ink)
        if style == "panjang":
            for s in (-1, 1):
                pts = bezier([(s * 0.27, 0.05, -0.02), (s * 0.36, 0.06, -0.24), (s * 0.27, 0.06, -0.4)])
                add("lock", tube(pts, 0.085, 14, taper=0.55), m, t, ink=0.012 * self.ink)

    def _hat(self):
        c, t = self.c, self.top
        kind, col, ink = c["hat"], c["hatColor"], 0.015 * self.ink
        m = self.mat(col, gloss=0.18)
        gold = self.mat("#e9b949", gloss=0.35)
        if kind == "peci":
            h = kit.empty("peci", t, (0, 0.01, 0.2))
            h.rotation_euler = (math.radians(-6), 0, 0)
            add("peci", revolve([(0.232, 0.0), (0.228, 0.08), (0.218, 0.16), (0.19, 0.19), (0.0, 0.175)], 40, 0.92), m, h, ink=ink)
        elif kind == "blangkon":
            line = hairline(40, 16, 2)
            cap(t, m, line, R * 1.065, ink, 0.012, "blangkon")
            add("knot", sphere(0.085), m, t, on_head(math.radians(-118), math.radians(14), R * 1.16), ink=ink)
            for i in range(-3, 4):
                add("dot", sphere(0.017, 10, 8), gold, t, on_head(i * 0.3, math.radians(52 + (i % 2) * 9), R * 1.07))
            add("fold", tube([on_head((i / 30 - 0.5) * 2.6, math.radians(46 + 20 * math.sin(i / 30 * math.pi)), R * 1.072) for i in range(31)], 0.008), self.mink, t)
        elif kind == "bandana":
            tex = kit.image("bandana_" + col, draw.dots(col))
            cap(t, self.mat(col, tex), hairline(40, 20, -4), R * 1.06, ink, 0.011, "bandana")
            add("knot", sphere(0.06), m, t, on_head(math.radians(-100), math.radians(20), R * 1.13), ink=ink)
        elif kind == "ikat":
            line = hairline(38, 24, 10)
            pts = [on_head((i / 60 - 0.5) * TAU, math.radians(line((i / 60 - 0.5) * TAU) + 7), R * 1.06) for i in range(61)]
            add("band_ink", tube(pts, 0.05), self.mink, t, scale=(0.985, 0.985, 1))
            add("band", tube(pts, 0.042), m, t, scale=(1.01, 1.01, 1))
            for d in (0, 1):
                a = on_head(math.radians(-105), math.radians(26), R * 1.08)
                add("tie", tube(bezier([a, a + Vector((-0.12, 0, 0.0 - d * 0.04)), a + Vector((-0.14 + d * 0.04, 0, -0.14 - d * 0.08))]), 0.032, 10, taper=0.4), m, t, ink=0.01)
        elif kind == "koki":
            h = kit.empty("koki", t, (0, 0.015, 0.2))
            h.rotation_euler = (0, math.radians(7), 0)
            add("toque", revolve([(0.215, 0.0), (0.2, 0.09), (0.205, 0.17), (0.285, 0.215), (0.315, 0.3), (0.29, 0.38), (0.18, 0.43), (0.0, 0.445)], 40, 0.9), self.mat("#fffdf8", gloss=0.1, shade=0.74), h, ink=ink)
            add("band", tube([(0.217 * math.sin(i / 40 * TAU), -0.196 * math.cos(i / 40 * TAU), 0.085) for i in range(41)], 0.008), self.mink, h)
            for k in range(-4, 5):
                a = k * 0.27
                add("pleat", tube([(0.214 * math.sin(a), -0.196 * math.cos(a), 0.1), (0.212 * math.sin(a), -0.19 * math.cos(a), 0.19)], 0.004), kit.glow("#a9a3a6"), h)
        elif kind == "caping":
            h = kit.empty("caping", t, (0, 0.01, 0.17))
            h.rotation_euler = (math.radians(-7), 0, 0)
            tex = kit.image("caping_" + col, draw.weave(col, "#8a5a22"))
            add("cone", revolve([(0.47, 0.0), (0.33, 0.085), (0.18, 0.18), (0.0, 0.3)], 48, 1.0, uv=lambda u, v, p: (u * 6, v)), self.mat(col, tex), h, ink=ink)
            add("rim", tube([(0.47 * math.sin(i / 60 * TAU), -0.47 * math.cos(i / 60 * TAU), 0.0) for i in range(61)], 0.014), self.mink, h)
            add("under", kit.disc(0.465), self.mat("#8a5a22"), h, (0, 0, 0.002), (math.pi, 0, 0))
        elif kind == "mahkota":
            def fn(u, v):
                a = (u - 0.5) * TAU
                tip = 0.09 + 0.12 * max(0.0, math.cos(a * 6)) ** 2
                rr = 0.215 + 0.03 * v
                return (rr * math.sin(a), -rr * math.cos(a), tip * v)
            h = kit.empty("crown", t, (0, 0, 0.21))
            add("crown", surface(fn, 72, 4), gold, h, ink=ink)
            add("edge", tube([fn(i / 72, 1) for i in range(73)], 0.009), self.mink, h)
            for k in (-1, 0, 1):
                add("gem", sphere(0.028), self.mat("#d7263d", gloss=0.5), h, (0.228 * math.sin(k * 0.55), -0.228 * math.cos(k * 0.55), 0.055), ink=0.008)
        elif kind == "bajak":
            def brim(u, v):
                a = (u - 0.5) * TAU
                lift = (0.5 - 0.5 * math.cos(3 * a)) * 0.14  # three upturned sides
                rr = 0.21 + (0.27 - lift * 0.55) * v
                return (rr * math.sin(a), -rr * math.cos(a), lift * v)
            h = kit.empty("tricorn", t, (0, 0.01, 0.19))
            add("brim", surface(brim, 72, 6), m, h)
            add("edge", tube([brim(i / 72, 1) for i in range(73)], 0.017), gold, h)
            add("dome", revolve([(0.225, 0.0), (0.215, 0.09), (0.16, 0.16), (0.0, 0.19)], 40), m, h, ink=ink)
            add("badge", sphere(0.045), self.mat("#f4f1ea"), h, (0.11, -0.2, 0.09), ink=0.008)
            add("badge2", sphere(0.022), self.mat("#d7263d"), h, (0.12, -0.242, 0.09))

    def _hijab(self):
        t, col, ink = self.top, self.c["hatColor"], 0.015 * self.ink
        m = self.mat(col, gloss=0.12)
        r, open_ = R * 1.075, math.radians(60)

        def fn(u, v):  # everything on a sphere around the head except a round window at the front
            a = (u - 0.5) * TAU
            th = open_ + (math.pi - open_) * v
            return (r * math.sin(th) * math.sin(a), -r * math.cos(th), r * math.sin(th) * math.cos(a) * 1.02)
        me = surface(lambda u, v: fn(1 - u, v), 64, 24)
        add("hood", me, m, t, ink=ink)
        add("edge", tube([fn(i / 64, 0) for i in range(65)], 0.013), self.mink, t)
        add("drape", revolve([(0.335, -0.42), (0.3, -0.33), (0.25, -0.24), (0.2, -0.14)], 40, 0.82), m, t, ink=ink)
        add("hem", tube([(0.335 * math.sin(i / 40 * TAU), -0.275 * math.cos(i / 40 * TAU), -0.42) for i in range(41)], 0.011), self.mink, t)

    # ------------------------------------------------------------ pose
    def _limb(self, pts, r):
        o = add("limb", tube(pts, r, 8), self.mink, self.body)
        self.limbs.append(o)

    @staticmethod
    def _joint(a, b, length, pole):
        """elbow or knee between a and b, bulging towards `pole`"""
        d = b - a
        dist = min(d.length, length * 2 - 0.004) or 0.001
        mid = a + d * 0.5
        side = pole - d.normalized() * pole.dot(d.normalized())
        return mid + side.normalized() * math.sqrt(max(0.0, length ** 2 - (dist / 2) ** 2))

    def _item(self, name):
        if name in self.items:
            return self.items[name]
        g = kit.empty("item_" + name, self.body)
        wood = self.mat("#a9743f")
        ink = 0.01 * self.ink
        if name == "gelas":
            add("cup", revolve([(0.0, -0.08), (0.062, -0.08), (0.07, 0.09), (0.0, 0.09)], 24), self.mat("#c9d3da", gloss=0.4), g, ink=ink)
            add("handle", tube([(0.062 + 0.045 * math.sin(a), 0, 0.045 * math.cos(a)) for a in [i / 12 * math.pi for i in range(13)]], 0.012), self.mink, g)
            for x, z, s in [(-0.035, 0.11, 0.038), (0.012, 0.135, 0.047), (0.048, 0.105, 0.033)]:
                add("foam", sphere(s), self.mat("#ffffff"), g, (x, 0, z), ink=0.007)
        elif name == "obor":
            add("stick", tube([(0, 0, -0.14), (0, 0, 0.18)], 0.022), wood, g, ink=ink)
            for col, rr, hh, y in [("#ff8c1a", 0.075, 0.24, 0.0), ("#ffe066", 0.04, 0.13, -0.05)]:
                add("flame", revolve([(0.0, 0.0), (rr, hh * 0.25), (rr * 0.6, hh * 0.6), (0.0, hh)], 20), kit.glow(col, 1.6), g, (0, y, 0.19), ink=ink if col == "#ff8c1a" else 0)
        elif name == "sendok":
            add("stick", tube([(0, 0, -0.04), (0.14, 0, 0.21)], 0.018), wood, g, ink=ink)
            add("bowl", sphere(0.055, sy=0.5), wood, g, (0.165, 0, 0.255), ink=ink)
        elif name == "kertas":
            tex = bpy.data.images.get("paper") or kit.image("paper", draw.paper())
            add("sheet", kit.wall(0.22, 0.26), kit.glow("#ffffff", 0.95, tex), g, (0.01, -0.02, 0.1))
            add("frame", tube([(-0.1, -0.02, -0.03), (0.12, -0.02, -0.03), (0.12, -0.02, 0.23), (-0.1, -0.02, 0.23), (-0.1, -0.02, -0.03)], 0.008), self.mink, g)
        elif name == "tongkat":
            add("stick", tube([(0.015, 0, 0.26), (-0.012, 0, -0.38)], 0.026), wood, g, ink=ink)
        elif name == "panci":
            add("pot", revolve([(0.0, -0.13), (0.11, -0.11), (0.17, -0.02), (0.18, 0.08), (0.17, 0.085)], 32), self.mat("#c8702d", gloss=0.35), g, ink=ink)
            add("soup", kit.disc(0.168), self.mat("#f4c04a"), g, (0, 0, 0.075))
            add("lip", tube([(0.178 * math.sin(i / 40 * TAU), -0.178 * math.cos(i / 40 * TAU), 0.082) for i in range(41)], 0.011), self.mink, g)
        self.items[name] = g
        return g

    def pose(self, s):
        """s: expr, pose, look, blink, talk, walk, sit, item, itemL, t, tilt"""
        expr = s.get("expr", "datar")
        look, t, walk, sit = s.get("look", 0.0), s.get("t", 0.0), s.get("walk"), s.get("sit", False)
        blink = 1.0 if s.get("blink", 0) > 0.6 else (0.5 if s.get("blink", 0) > 0 else 0.0)
        talk = round(s.get("talk", 0.0) * 4) / 4
        self.face.data.materials[0] = self.face_mat(expr, blink, talk, round(look * 5))
        self.head.rotation_euler = (0, math.radians(s.get("tilt", 0.0)), look * 0.5)
        if draw.EXPR.get(expr, draw.EXPR["datar"])[3]:
            if not self.sweat:
                prof = [(0.0, -0.05), (0.035, -0.035), (0.042, -0.008), (0.028, 0.025), (0.0, 0.075)]
                self.sweat = add("sweat", revolve(prof, 20), self.mat("#8fd3f4", gloss=0.5), self.top, ink=0.009)
            self.sweat.location = (0.235, -0.27, 0.13 - (t * 0.09) % 0.05)
            self.sweat.hide_render = False
        elif self.sweat:
            self.sweat.hide_render = True
        for ch in (self.sweat.children if self.sweat else []):
            ch.hide_render = self.sweat.hide_render

        key = (s.get("pose"), round(look, 2), None if walk is None else round(walk % 1, 3), sit, s.get("item"), s.get("itemL"), round(t, 2) if s.get("pose") == "lambai" else 0)
        if key == self.key:
            return
        self.key = key
        for o in self.limbs:
            me = o.data
            bpy.data.objects.remove(o)
            bpy.data.meshes.remove(me)
        self.limbs = []
        bob = 0 if walk is None else abs(math.sin(walk * TAU)) * 0.035
        drop = 0.25 if sit else 0.0
        self.body.location = (0, 0, bob - drop)
        w = self.c["wide"]
        hip_z = HIP
        for k in (-1, 1):  # long, nearly straight stick legs with short feet turned out
            hip = Vector((k * 0.078, 0.0, hip_z + 0.02))
            foot = Vector((k * 0.105, -0.01, 0.022 + drop - bob))
            turn = 1 if look >= 0 else -1
            if walk is not None:
                a = walk * TAU + (math.pi if k > 0 else 0)
                foot = Vector((k * 0.06 + math.sin(a) * 0.27 * turn, -0.01, 0.022 + max(0.0, math.cos(a)) * 0.13 - bob))
            if sit:
                knee = Vector((k * 0.15, -0.36, hip_z - 0.02))
                foot = Vector((k * 0.19, -0.34, 0.022 + drop))
                leg = bezier([hip, hip.lerp(knee, 0.9) + Vector((0, -0.04, 0.03)), knee], 8) + bezier([knee, knee.lerp(foot, 0.5) + Vector((0, -0.03, 0)), foot], 8)[1:]
            else:
                bow = Vector((turn * 0.07 if walk is not None else k * 0.012, -0.02, 0))
                leg = bezier([hip, hip.lerp(foot, 0.5) + bow, foot], 12)
            toe = foot + Vector(((turn if walk is not None or abs(look) > 0.25 else k) * 0.085, -0.03, -0.002))
            self._limb(leg + bezier([foot, foot.lerp(toe, 0.5), toe], 4)[1:], 0.019)
        spec = POSES.get(s.get("pose"), POSES["santai"])
        used = set()
        for k, (ox, oy, side, depth), item in ((-1, spec[0], s.get("itemL")), (1, spec[1], s.get("item"))):
            sh = Vector((k * 0.175 * w, 0.0, SHOULDER))
            if s.get("pose") == "lambai" and k > 0:
                ox += math.sin(t * 11) * 45
            swing = 0.0
            if walk is not None and s.get("pose", "santai") == "santai":
                swing = math.sin(walk * TAU) * k * 0.09
            hand = sh + Vector((k * ox * U + swing, -depth, -oy * U))
            pole = Vector((k * side * 1.0, 0.25 if depth < 0.15 else 0.1, -0.35 if oy > -60 else -0.2))
            elbow = self._joint(sh, hand, 0.3, pole)
            bend = elbow * 2 - (sh + hand) / 2  # one soft curve through the elbow, like a rubber hose
            self._limb(bezier([sh, sh.lerp(bend, 0.8), hand.lerp(bend, 0.8), hand], 16), 0.018)
            self.limbs.append(add("mitt", sphere(0.043, 20, 14), self.mink, self.body, hand))
            if item:
                g = self._item(item)
                off = {"gelas": (-0.1, -0.02, 0.0), "panci": (-0.13, -0.05, -0.05)}.get(item, (0, 0, 0))
                g.location = hand + Vector((off[0] * k, off[1], off[2]))
                g.scale = (k if item == "sendok" else 1, 1, 1)
                used.add(item)
        for name, g in self.items.items():
            for o in g.children_recursive:
                o.hide_render = name not in used
