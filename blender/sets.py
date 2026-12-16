"""3D sets built from code. Each set function returns {"update": f(t), "tint": colour the characters pick up, "bloom": strength}.
Coordinates are story coordinates (metres, y up, the camera looks toward -z)."""
import math
import bpy
from mathutils import Vector
import kit
import draw
from draw import rnd
from kit import P, TAU, add, pbr, glow, lin

PI = math.pi


def img(name, fn, *a):
    return bpy.data.images.get(name) or kit.image(name, fn(*a))


def planks(col, seed=1):
    return img(f"planks_{col}_{seed}", draw.planks, col, seed)


def weave(a, b):
    return img(f"weave_{a}_{b}", draw.weave, a, b)


# ---------------------------------------------------------------- building blocks
def box(w, h, d, mat, x, y, z, ry=0.0, rz=0.0, ink=0.022, parent=None):
    return add("box", kit.box(w, d, h), mat, parent, P(x, y, z), (0, -rz, ry), ink=ink, hull="scale")


def cyl(r0, r1, h, mat, x, y, z, n=20, rz=0.0, ry=0.0, rx=0.0, ink=0.02, parent=None):
    """r0 top, r1 bottom, centred at (x, y, z)"""
    me = kit.revolve([(0.0, -h / 2), (r1, -h / 2), (r0, h / 2), (0.0, h / 2)], n)
    for p in me.polygons:
        p.use_smooth = False
    return add("cyl", me, mat, parent, P(x, y, z), (rx, -rz, ry), ink=ink, hull="scale")


def ball(r, mat, x, y, z, n=20, ink=0.022, parent=None, smooth=True, **k):
    me = kit.sphere(r, n, max(6, n * 2 // 3), **k)
    if not smooth:
        for p in me.polygons:
            p.use_smooth = False
    return add("ball", me, mat, parent, P(x, y, z), ink=ink)


def rope(a, b, r, mat, sag=0.0, parent=None):
    a, b = P(*a), P(*b)
    mid = (a + b) / 2 - Vector((0, 0, sag))
    return add("rope", kit.tube(kit.bezier([a, mid, b], 12), r, 6), mat, parent)


def ground(size, tex, repeat, y=0.0, x=0.0, z=0.0):
    return add("ground", kit.plane(size, size), pbr(tex=tex, repeat=(repeat, repeat)), loc=P(x, y, z))


def group(x, y, z, ry=0.0, s=1.0):
    g = kit.empty("g", loc=P(x, y, z))
    g.rotation_euler = (0, 0, ry)
    g.scale = (s, s, s)
    return g


# ---------------------------------------------------------------- sky and light
def world(stops, ambient, strength, clouds=None, stars=False, fog=None):
    """gradient sky seen by the camera, separate even ambient light for everything else"""
    w = bpy.data.worlds.new("world")
    bpy.context.scene.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    n.clear()
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(tc.outputs["Generated"], sep.inputs[0])
    ramp = n.new("ShaderNodeValToRGB")
    el = ramp.color_ramp.elements
    while len(el) < len(stops):
        el.new(0.5)
    for e, (pos, col) in zip(el, stops):
        e.position, e.color = pos, lin(col)
    l.new(sep.outputs["Z"], ramp.inputs[0])
    col = ramp.outputs["Color"]

    def math_(op, a, b):
        m = n.new("ShaderNodeMath")
        m.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                l.new(v, m.inputs[i])
        return m.outputs[0]

    def rng(v, a, b, c=0.0, d=1.0):
        m = n.new("ShaderNodeMapRange")
        m.interpolation_type = "SMOOTHSTEP"
        m.inputs["From Min"].default_value, m.inputs["From Max"].default_value = a, b
        m.inputs["To Min"].default_value, m.inputs["To Max"].default_value = c, d
        l.new(v, m.inputs["Value"])
        return m.outputs[0]

    def mix(f, a, color):
        m = n.new("ShaderNodeMix")
        m.data_type = "RGBA"
        l.new(f, m.inputs[0])
        l.new(a, m.inputs[6])
        m.inputs[7].default_value = lin(color)
        return m.outputs[2]

    if stars:
        v = n.new("ShaderNodeTexVoronoi")
        v.inputs["Scale"].default_value = 90
        l.new(tc.outputs["Generated"], v.inputs["Vector"])
        dot = rng(v.outputs["Distance"], 0.05, 0.13, 1.0, 0.0)
        col = mix(math_("MULTIPLY", dot, rng(sep.outputs["Z"], 0.04, 0.2)), col, "#ffffff")
    if clouds:
        mp = n.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1.0, 1.0, 3.2)
        l.new(tc.outputs["Generated"], mp.inputs[0])
        no = n.new("ShaderNodeTexNoise")
        no.inputs["Scale"].default_value = 2.6
        no.inputs["Detail"].default_value = 6
        no.inputs["Roughness"].default_value = 0.62
        l.new(mp.outputs[0], no.inputs["Vector"])
        band = math_("MULTIPLY", rng(sep.outputs["Z"], 0.01, 0.07), rng(sep.outputs["Z"], 0.25, 0.55, 1.0, 0.0))
        col = mix(math_("MULTIPLY", rng(no.outputs["Fac"], 0.5, 0.66), band), col, clouds)
    lp = n.new("ShaderNodeLightPath")
    sky = n.new("ShaderNodeBackground")
    l.new(col, sky.inputs["Color"])
    amb = n.new("ShaderNodeBackground")
    amb.inputs["Color"].default_value = lin(ambient)
    amb.inputs["Strength"].default_value = strength
    ms = n.new("ShaderNodeMixShader")
    l.new(lp.outputs["Is Camera Ray"], ms.inputs[0])
    l.new(amb.outputs[0], ms.inputs[1])
    l.new(sky.outputs[0], ms.inputs[2])
    out = n.new("ShaderNodeOutputWorld")
    l.new(ms.outputs[0], out.inputs["Surface"])


def sun(color, energy, frm, soft=0.06):
    d = bpy.data.lights.new("sun", "SUN")
    d.color, d.energy, d.angle = lin(color)[:3], energy, soft
    kit.obj("sun", d, rot=(-P(*frm)).to_track_quat("-Z", "Y").to_euler())


def lamp(color, watts, x, y, z, size=0.12):
    d = bpy.data.lights.new("lamp", "POINT")
    d.color, d.energy, d.shadow_soft_size = lin(color)[:3], watts, size
    return kit.obj("lamp", d, loc=P(x, y, z))


def fog(color, start, end):
    kit.FOG.update(color=color, start=start, end=end)


# ---------------------------------------------------------------- props
def fire(x, y, z, size=1.0, watts=120):
    g = group(x, y, z)
    layers = []
    for col, r, h, s in [("#ff5a12", 0.28, 0.85, 1.3), ("#ffa022", 0.2, 0.62, 1.5), ("#ffe78a", 0.11, 0.38, 1.8)]:
        me = kit.revolve([(0.0, 0.0), (r * size, h * size * 0.2), (r * 0.62 * size, h * size * 0.55), (0.0, h * size)], 11)
        o = add("flame", me, glow(col, s), g, (0, -len(layers) * 0.09 * size, 0.02))
        kit.camera_only(o)
        layers.append(o)
    lm = lamp("#ff9a3c", watts, x, y + 0.75 * size, z, 0.25)
    sparks = [add("spark", kit.sphere(0.016 * size, 6, 4), glow("#ffd27a", 2.0), g) for _ in range(12)]
    for i in range(9):
        a = i / 9 * TAU
        ball(0.17 * size, pbr("#7d6b5e"), x + math.cos(a) * 0.52 * size, 0.08, z + math.sin(a) * 0.52 * size, n=7, smooth=False, ink=0.014)
    for a in (0.4, 2.5, 4.4):
        cyl(0.07 * size, 0.07 * size, 0.85 * size, pbr("#5a371f"), x, 0.1, z, n=8, rz=PI / 2, ry=a, ink=0.012)

    def update(t):
        for i, o in enumerate(layers):
            k = 1 + 0.16 * math.sin(t * (11 + i * 5) + i) + 0.09 * math.sin(t * 23 + i * 2)
            o.scale = (1, 1, k)
            o.rotation_euler = (0, 0.08 * math.sin(t * 7 + i), 0)
        lm.data.energy = watts * (1 + 0.12 * math.sin(t * 17) + 0.07 * math.sin(t * 31))
        for i, s in enumerate(sparks):
            p = (t * (0.5 + rnd(i, 1) * 0.5) + rnd(i, 2)) % 1
            s.location = ((rnd(i, 3) - 0.5) * size * p, (rnd(i, 4) - 0.5) * size * p, p * 1.9 * size + 0.3)
            s.hide_render = p > 0.9
    return update


def barrel(x, z, s=1.0, wood="#c5894a"):
    g = group(x, 0, z, s=s)
    prof = [(0.0, 0.0), (0.3, 0.0), (0.37, 0.22), (0.39, 0.45), (0.37, 0.68), (0.3, 0.9), (0.0, 0.9)]
    add("barrel", kit.revolve(prof, 24, uv=lambda u, v, p: (u * 3, p[2] / 0.9)), pbr(tex=planks(wood, 4)), g, ink=0.018)
    add("lid", kit.disc(0.27), pbr(tex=planks("#a86f38")), g, (0, 0, 0.904))
    for y, r in ((0.17, 0.362), (0.73, 0.367), (0.9, 0.303)):
        add("hoop", kit.tube([(r * math.sin(i / 32 * TAU), -r * math.cos(i / 32 * TAU), y) for i in range(33)], 0.024, 6), pbr("#2c211e"), g)
    return g


def crate(x, z, s=0.6, ry=0.0, y=0.0):
    g = group(x, y, z, ry)
    add("crate", kit.box(s, s, s), pbr(tex=planks("#b97c3e", 8)), g, (0, 0, s / 2), ink=0.02, hull="scale")
    for k in (-1, 1):
        add("batten", kit.box(s * 1.05, s * 1.05, s * 0.11), pbr("#6e4324"), g, (0, 0, s / 2 + k * s * 0.39))
    return g


def lantern(x, y, z, watts=30, cord=0.0):
    cyl(0.1, 0.12, 0.26, glow("#ffd980", 1.3), x, y, z, n=10, ink=0.012)
    cyl(0.05, 0.16, 0.07, pbr("#3b2a1e"), x, y + 0.16, z, n=10, ink=0.01)
    cyl(0.14, 0.1, 0.07, pbr("#3b2a1e"), x, y - 0.16, z, n=10, ink=0.01)
    if cord:
        rope((x, y + 0.19, z), (x, y + 0.19 + cord, z), 0.012, pbr("#2a1c14"))
    lamp("#ffb257", watts, x, y - 0.05, z + 0.3)


def house(x, z, ry, wall, roof, s=1.0):
    g = group(x, 0, z, ry, s)
    add("walls", kit.box(3.6, 2.8, 2.3), pbr(tex=weave(wall, "#7a5a38"), repeat=(3, 2)), g, (0, 0, 1.15), ink=0.03, hull="scale")
    w, d, h, y0 = 2.35, 1.75, 1.5, 2.25
    v = [(-w, -d, y0), (w, -d, y0), (0, -d, y0 + h), (-w, d, y0), (w, d, y0), (0, d, y0 + h)]
    faces = [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)]
    uvs = [(0, 0), (2, 0), (1, 1), (0, 2), (2, 2), (1, 3)]
    add("roof", kit.mesh(v, faces, uvs, smooth=False, weld=False), pbr(tex=img("thatch", draw.thatch)), g, ink=0.045, hull="scale")
    for k in (-1, 1):
        add("eave", kit.tube([(0, k * d, y0 + h + 0.03), (k * 0 + w * 1.02, k * d, y0)], 0.06), pbr(roof), g)
        add("eave", kit.tube([(0, k * d, y0 + h + 0.03), (-w * 1.02, k * d, y0)], 0.06), pbr(roof), g)
    add("door", kit.box(0.8, 0.08, 1.5), pbr(tex=planks("#7a4a28", 2)), g, (-0.7, -1.43, 0.75), ink=0.03, hull="scale")
    add("frame", kit.box(1.0, 0.1, 0.85), pbr("#8a5a32"), g, (0.9, -1.42, 1.35), ink=0.02, hull="scale")
    add("window", kit.box(0.78, 0.04, 0.63), pbr("#2b3a55", rough=0.3), g, (0.9, -1.49, 1.35))
    add("bar", kit.box(0.05, 0.03, 0.63), pbr("#8a5a32"), g, (0.9, -1.52, 1.35))


def tree(x, z, s=1.0, seed=0):
    cyl(0.14 * s, 0.26 * s, 2 * s, pbr(tex=planks("#8a5a33", 5)), x, s, z, n=10)
    blobs = [(0, 2.5, 0, 1.05), (-0.7, 2.1, 0.2, 0.72), (0.75, 2.2, -0.1, 0.77), (0.1, 3.2, -0.1, 0.72)]
    for i, (dx, dy, dz, r) in enumerate(blobs):
        col = ["#4f9a3c", "#3f8434", "#5aa844", "#68b64a"][(i + seed) % 4]
        ball(r * s, pbr(col), x + dx * s, dy * s, z + dz * s, n=14, smooth=False, ink=0.035)


def banner(x, z, col, phase=0.0, trim="#d9a84a"):
    cyl(0.045, 0.06, 3.6, pbr("#4a3220"), x, 1.8, z, n=8, ink=0.012)
    ball(0.07, pbr("#d9a84a", metal=0.6, rough=0.4), x, 3.65, z, n=10, ink=0.012)
    me = kit.wall(0.75, 1.9, 8, 14)
    add("flag", me, pbr(tex=weave(col, trim), rough=0.9), loc=P(x + 0.43, 2.55, z))
    base = [Vector(v.co) for v in me.vertices]

    def update(t):
        for v, b in zip(me.vertices, base):
            v.co.y = math.sin(t * 2.6 + b.x * 5 + b.z * 2 + phase) * 0.09 * (b.x + 0.4)
        me.update()
    return update


def bunting(y, z, x0=-7.0, n=26, sag=0.7):
    pts = []
    for i in range(n):
        x = x0 + i * 0.56
        yy = y + (x * x / 49) * sag - sag
        col = ["#d7263d", "#f4f1e8", "#1f6fc0", "#f2b134", "#2f9e5f"][i % 5]
        me = kit.mesh([(-0.17, 0, 0), (0.17, 0, 0), (0, 0, -0.36)], [(0, 2, 1)], smooth=False, weld=False)
        o = add("pennant", me, pbr(col), loc=P(x, yy, z))
        pts.append((x, yy, z))
        yield o
    add("string", kit.tube([P(*p) for p in pts], 0.012, 5), pbr("#3a2a20"))


def pot(x, y, z, s=1.0, col="#b8663a"):
    g = group(x, y, z, s=s)
    add("pot", kit.revolve([(0.0, 0.0), (0.13, 0.0), (0.22, 0.14), (0.2, 0.28), (0.11, 0.36), (0.13, 0.42), (0.0, 0.41)], 24), pbr(col, rough=0.4), g, ink=0.016)
    return g


def bangku(x, y, z, s=1.0, ry=0.0):
    """long wooden bench: seat at 0.46 m"""
    g = group(x, y, z, ry, s)
    wood = pbr(tex=planks("#a9794a", 3))
    box(1.2, 0.05, 0.3, wood, 0, 0.435, 0, parent=g)
    for sx in (-0.5, 0.5):
        box(0.07, 0.41, 0.26, pbr("#6b4a2c"), sx, 0.205, 0, parent=g)
    return g


def dingklik(x, y, z, s=1.0, ry=0.0):
    """small round stool: seat at 0.4 m"""
    g = group(x, y, z, ry, s)
    cyl(0.19, 0.19, 0.05, pbr(tex=planks("#b98a52", 5)), 0, 0.375, 0, parent=g)
    for k in range(3):
        a = k / 3 * TAU + 0.5
        cyl(0.025, 0.03, 0.35, pbr("#6b4a2c"), 0.12 * math.sin(a), 0.175, 0.12 * math.cos(a), n=8, ink=0.01, parent=g)
    return g


def meja(x, y, z, s=1.0, ry=0.0):
    """plain table: top at 0.75 m"""
    g = group(x, y, z, ry, s)
    box(1.2, 0.06, 0.7, pbr(tex=planks("#a9794a", 6)), 0, 0.72, 0, parent=g)
    for sx in (-0.52, 0.52):
        for sz in (-0.28, 0.28):
            box(0.06, 0.69, 0.06, pbr("#6b4a2c"), sx, 0.345, sz, parent=g)
    return g


def thing(kind, x, y, z, s, ry=0.0):
    """a movable 3D thing of the props list (peti drum guci bangku dingklik meja) standing at ground height y"""
    import props
    if kind in props.BUILD:                       # a 3D thing added by video/aksi.py
        g = props.BUILD[kind](x, y, z, s, ry)
        g.rotation_euler = (0, 0, ry)
        return g
    g = dict(peti=lambda: crate(x, z, s, ry, y), drum=lambda: barrel(x, z, s), guci=lambda: pot(x, y, z, s),
             bangku=lambda: bangku(x, y, z, s, ry), dingklik=lambda: dingklik(x, y, z, s, ry), meja=lambda: meja(x, y, z, s, ry))[kind]()
    g.rotation_euler = (0, 0, ry)
    return g


def tufts(n, seed, x0, x1, z0, z1, col="#4c8c33"):
    for i in range(n):
        x, z = x0 + rnd(i, seed) * (x1 - x0), z0 + rnd(i, seed + 1) * (z1 - z0)
        g = group(x, 0, z, rnd(i, seed + 2) * TAU, 0.6 + rnd(i, seed + 3) * 0.7)
        for k in (-1, 0, 1):
            add("blade", kit.tube([(k * 0.04, 0, 0), (k * 0.1, 0, 0.16 - abs(k) * 0.04)], 0.014, 5, taper=0.1), pbr(col), g)


# ---------------------------------------------------------------- sets
def kemah():
    """night camp: campfire, tents, banners, barrels, moon"""
    fog("#2b3760", 9, 55)
    world([(0.0, "#46557f"), (0.04, "#4a5a86"), (0.16, "#27335c"), (0.6, "#0c1230")], "#7c8ccc", 0.55, clouds="#64749f", stars=True)
    sun("#9db4ff", 1.3, (-8, 12, 6))
    ball(2.6, glow("#fff6dc", 1.1), -9, 15, -80, ink=0)
    ground(60, img("sand_night", draw.sand, "#a97c52"), 22)
    flames = [fire(1.35, 0.05, -2.0, 1.0, 140), fire(-5.5, 0.05, -7, 0.8, 90)]
    for i, (x, z, s) in enumerate([(-3.4, -9, 2.0), (3.3, -8, 1.8), (0.5, -14, 2.6), (-9, -5, 2.0), (10, -13, 2.4)]):
        me = kit.revolve([(s * 1.3, 0.0), (0.06, s * 1.5)], 8, uv=lambda u, v, p: (u * 6, v * 2))
        for p in me.polygons:
            p.use_smooth = False
        add("tent", me, pbr(tex=weave("#cdb592" if i % 2 else "#e2d0ab", "#7c3a30")), loc=P(x, 0, z), ink=0.05)
        add("door", kit.mesh([(-s * 0.38, 0, 0), (s * 0.38, 0, 0), (0, s * 0.42, s * 0.82)], [(0, 1, 2)], smooth=False, weld=False), glow("#2a1c1c"), loc=P(x, 0.01, z + s * 1.24))
        rope((x, s * 1.5, z), (x, s * 1.5 + 0.35, z), 0.03, pbr("#4a3220"))
        lantern(x + s * 0.55, s * 0.62, z + s * 1.2, 14)
    flags = [banner(x, z, col, x) for x, z, col in [(-2.2, -5, "#8e2430"), (2.0, -5.6, "#26315f"), (7, -3, "#8e2430"), (-8, -10, "#26315f")]]
    barrel(-1.9, -2.8)
    barrel(-2.5, -2.3, 0.85)
    barrel(2.5, -2.9)
    crate(-1.3, -3.6, 0.7, 0.4)
    crate(2.0, -3.6, 0.6, -0.3)
    box(1.9, 0.12, 0.42, pbr(tex=planks("#9a6434", 3)), -1.6, 0.42, -2.0)
    for k in (-0.75, 0.75):
        box(0.14, 0.38, 0.34, pbr("#6e4324"), -1.6 + k, 0.19, -2.0)
    pot(-0.95, 0.48, -2.0, 0.55)
    for i in range(18):
        x = -14 + i * 1.65
        cyl(0.05, 0.06, 2.0 + rnd(i, 1), pbr("#4a3522"), x, 0.9, -19 - rnd(i, 2) * 3, n=6, rz=(rnd(i, 3) - 0.5) * 0.14, ink=0)
    for i in range(9):
        r = 6 + rnd(i, 5) * 6
        ball(r, pbr("#1f2845"), -56 + i * 14, -3, -55 - rnd(i, 6) * 12, n=16, ink=0, smooth=False)
    tufts(60, 21, -7, 7, -9, 1.5, "#6d6a3a")

    def update(t):
        for i, f in enumerate(flames):
            f(t + i * 3)
        for f in flags:
            f(t)
    return {"update": update, "tint": "#f0e2e4", "bloom": 0.75}


def kapal():
    """ship deck by day: planks, red bulwark, mast with ropes and sail, sea"""
    fog("#b9dcf5", 40, 220)
    world([(0.0, "#cfeafc"), (0.06, "#bfe3fa"), (0.2, "#4d9be6"), (0.6, "#1f62c4")], "#bcd9ff", 0.75, clouds="#ffffff")
    sun("#fff1d0", 3.0, (7, 11, 8))
    add("deck", kit.plane(12.6, 16), pbr(tex=planks("#d69a52", 2), repeat=(6, 3)), loc=P(0, 0, 1.6))
    sea = add("sea", kit.plane(360, 360, 110, 110), pbr("#1f78b8", rough=0.28, metal=0.1), loc=P(0, -2.2, 0))
    for p in sea.data.polygons:
        p.use_smooth = False
    base = [(v.co.x, v.co.y) for v in sea.data.vertices]

    def rail(w, x, z, ry):
        g = group(x, 0, z, ry)
        for y, h, d, col, seed in [(0.31, 0.62, 0.22, "#b92f27", 5), (0.79, 0.34, 0.2, "#1f6f6a", 6), (1.02, 0.13, 0.34, "#e2ad5c", 7)]:
            add("rail", kit.box(w, d, h), pbr(tex=planks(col, seed), repeat=(w / 2, 1)), g, (0, 0, y), ink=0.022, hull="scale")
        i = -w / 2 + 0.3
        while i < w / 2:
            add("post", kit.box(0.16, 0.3, 1.0), pbr("#7a4a26"), g, (i, 0, 0.5), ink=0.018, hull="scale")
            add("cap", kit.sphere(0.075, 10, 8), pbr("#d9a84a", metal=0.6, rough=0.35), g, (i, 0, 1.14), ink=0.012)
            i += 1.3
    rail(12.8, 0, -6.4, 0)
    rail(14, -6.3, 0.6, PI / 2)
    rail(14, 6.3, 0.6, -PI / 2)
    mx, mz = -1.55, -4.2
    cyl(0.19, 0.25, 9, pbr(tex=planks("#c08a45", 9)), mx, 4.5, mz)
    for y in (1.3, 3.4):
        cyl(0.265, 0.265, 0.16, pbr("#2c211e"), mx, y, mz, ink=0.012)

    def sail_fn(u, v):
        x = (u - 0.5) * 5.2
        return (x, -math.cos(x / 5.2 * PI) * 0.6, (v - 0.5) * 3.0)
    add("sail", kit.surface(sail_fn, 24, 8), pbr(tex=weave("#f4ead2", "#c23a2e"), repeat=(4, 1)), loc=P(mx, 6.4, mz + 0.35), ink=0.03)
    cyl(0.08, 0.08, 5.6, pbr("#8a5a30"), mx, 7.95, mz, n=10, rz=PI / 2)
    cyl(0.07, 0.07, 5.4, pbr("#8a5a30"), mx, 4.9, mz + 0.05, n=10, rz=PI / 2)
    for sx in (-1, 1):
        for k in range(2):
            rope((mx, 7.4, mz), (mx + sx * (2.6 + k * 1.1), 1.0, mz - 0.4), 0.022, pbr("#3a2a20"), sag=0.12)
    barrel(1.9, -4.8)
    barrel(2.6, -4.3, 0.9)
    barrel(-3.0, -2.4)
    crate(1.1, -5.4, 0.75, 0.2)
    crate(-2.8, -4.9, 0.85, -0.4)
    crate(-2.75, -4.85, 0.5, 0.3, 0.85)
    for i in range(3):
        add("coil", kit.tube([((0.34 - i * 0.02) * math.cos(a / 24 * TAU), (0.34 - i * 0.02) * math.sin(a / 24 * TAU), 0.05 + i * 0.08) for a in range(25)], 0.045, 8), pbr("#c9a46a"), loc=P(3.4, 0, -2.6))
    cyl(0.14, 0.2, 0.9, pbr("#2b2a31", metal=0.6, rough=0.35), 4.2, 0.55, -5.6, rx=PI / 2.15)
    box(0.55, 0.3, 0.7, pbr(tex=planks("#8a4a28", 3)), 4.2, 0.2, -5.4)
    for i in range(4):
        ball(0.15, pbr("#24232a", metal=0.6, rough=0.3), 4.6 + (i % 2) * 0.3, 0.15 + (0.24 if i == 3 else 0), -3.6 - i // 2 * 0.3, ink=0.012)
    for x, z, s in [(-22, -90, 1), (30, -110, 1.6)]:
        ball(11 * s, pbr("#5d7f6c"), x, -4, z, n=9, smooth=False, ink=0)

    def update(t):
        for v, (x, y) in zip(sea.data.vertices, base):
            v.co.z = math.sin(x * 0.35 + t * 1.6) * 0.3 + math.sin(y * 0.5 - t * 1.2) * 0.25 + math.sin((x + y) * 0.9 + t * 2.4) * 0.09
        sea.data.update()
    return {"update": update, "tint": "#f6f8ff", "bloom": 0.2}


def dalam():
    """warm wooden room: window, lanterns, rug, table, shelves"""
    fog("#000000", 1e6, 2e6)
    world([(0.0, "#1d0f0a"), (1.0, "#1d0f0a")], "#ffd9b0", 0.42)
    sun("#ffd9a8", 1.1, (3, 7, 6), 0.25)
    ground(14, planks("#b2743c", 3), 3)
    add("back", kit.wall(14, 6), pbr(tex=planks("#d9a566", 11), repeat=(2, 5), rot=PI / 2), loc=P(0, 3, -3.6))
    for s in (-1, 1):
        add("side", kit.wall(9, 6), pbr(tex=planks("#c48c50", 12), repeat=(3, 2)), loc=P(s * 4.6, 3, 0.8), rot=(0, 0, -s * PI / 2))
    box(9.2, 1.0, 0.16, pbr(tex=planks("#2f6a4e", 13), repeat=(6, 1)), 0, 0.5, -3.52)
    box(9.2, 0.12, 0.24, pbr("#7a4a26"), 0, 1.05, -3.5)
    for x in (-4.4, -1.95, 1.95, 4.4):
        box(0.24, 5, 0.24, pbr(tex=planks("#8a5028", 14)), x, 2.5, -3.45)
    box(9.2, 0.3, 0.3, pbr("#6e3d1f"), 0, 3.75, -3.4)
    for x in (-3.0, 0.0, 3.0):
        box(0.22, 0.2, 7, pbr("#5c3319"), x, 4.6, -0.2)
    wx, wy = -0.95, 2.35  # round window with the night outside
    g = group(wx, wy, -3.5)
    add("night", kit.disc(0.62), glow("#2c3f8f"), g, rot=(PI / 2, 0, 0))
    add("moon", kit.disc(0.13), glow("#fdf3cf", 1.4), g, (0.18, -0.01, 0.2), (PI / 2, 0, 0))
    add("frame", kit.tube([(0.66 * math.cos(i / 48 * TAU), -0.05, 0.66 * math.sin(i / 48 * TAU)) for i in range(49)], 0.09, 10), pbr("#d69a3a", metal=0.5, rough=0.4), g, ink=0.016)
    add("mullion", kit.box(0.05, 0.04, 1.24), pbr("#8a5a28"), g, (0, -0.04, 0))
    add("mullion", kit.box(1.24, 0.04, 0.05), pbr("#8a5a28"), g, (0, -0.04, 0))
    lantern(0.45, 2.95, -2.9, 45, cord=0.8)
    lantern(-2.4, 2.9, -1.4, 30, cord=0.8)
    add("rug", kit.plane(2.6, 3.9), pbr(tex=img("rug", draw.rug), rough=0.95), loc=P(0, 0.012, -0.3))
    for k, y in enumerate((1.75, 2.45)):
        box(1.3, 0.09, 0.34, pbr("#7a4a26"), 1.35, y, -3.35)
        for i in range(5):
            h = 0.2 + rnd(i, y) * 0.22
            col = ["#c8702d", "#2f7d74", "#b03a34", "#e0b04a", "#5a62a8"][(i + k * 2) % 5]
            cyl(0.085, 0.11, h, pbr(col, rough=0.35), 0.85 + i * 0.25, y + 0.05 + h / 2, -3.33, n=14, ink=0.012)
    box(1.1, 0.82, 0.6, pbr(tex=planks("#9a5a2a", 15)), 1.7, 0.41, -2.5)
    box(1.22, 0.09, 0.7, pbr(tex=planks("#d29a58", 16)), 1.7, 0.86, -2.5)
    cyl(0.25, 0.2, 0.34, pbr("#c8702d", rough=0.35, metal=0.4), 1.5, 1.08, -2.5)
    cyl(0.035, 0.035, 0.22, pbr("#f4ead2"), 2.05, 1.02, -2.4, n=10, ink=0.01)
    ball(0.035, glow("#ffd27a", 3.0), 2.05, 1.19, -2.4, n=10, ink=0, sz=1.8)
    lamp("#ffb257", 8, 2.05, 1.3, -2.3)
    barrel(-1.75, -2.9)
    crate(-1.1, -3.1, 0.55, 0.3)
    pot(-1.75, 0.9, -2.9, 0.75, "#2f7d74")
    pot(-2.6, 0, -2.0, 1.5)
    return {"update": lambda t: None, "tint": "#ffe3c0", "bloom": 0.45}


def desa():
    """village square by day: houses, trees, kentongan, bunting"""
    fog("#d3e8f3", 20, 90)
    world([(0.0, "#e4f3f8"), (0.05, "#e4f3f8"), (0.18, "#8cc5ee"), (0.6, "#3f86d8")], "#c4dcff", 0.72, clouds="#ffffff")
    sun("#ffeac2", 3.0, (-7, 10, 7))
    ground(90, img("grass", draw.grass), 30)
    add("yard", kit.disc(6.5, 48), pbr(tex=img("sand_day", draw.sand, "#cfa06c"), repeat=(5, 5)), loc=P(0, 0.008, -0.5))
    house(-4.2, -7.5, 0.35, "#e6cfa0", "#c2663f")
    house(4.3, -8, -0.4, "#d9b98a", "#a9503a")
    house(0.2, -13, 0, "#eedfb8", "#9c4634", 1.35)
    house(-11, -3, 0.9, "#d3b183", "#b25c3c")
    house(11, -3.5, -0.9, "#e6cfa0", "#a9503a")
    for i, (x, z, s) in enumerate([(-8.5, -10, 1.3), (8.8, -11, 1.5), (-3.4, -10.5, 0.9), (13, -8, 1.2), (-13, -9, 1.4), (3.8, -16, 1.3)]):
        tree(x, z, s, i)
    box(1.2, 0.45, 1.2, pbr(tex=img("stone", draw.stone)), -2.3, 0.22, -2.8)
    cyl(0.2, 0.2, 1.1, pbr(tex=planks("#a5672f", 3)), -2.3, 1.0, -2.8, n=16)  # kentongan
    box(0.07, 0.6, 0.05, glow("#2b1a10"), -2.3, 1.0, -2.59, ink=0)
    ball(0.21, pbr("#8a5028"), -2.3, 1.56, -2.8, ink=0.016, sz=0.6)
    barrel(2.3, -3.1)
    crate(2.9, -2.4, 0.6, 0.4)
    pot(2.3, 0.9, -3.1, 0.7)
    for side in (-1, 1):
        for i in range(7):
            x, z = side * (3.6 + i * 0.12), -1.2 - i * 0.65
            cyl(0.05, 0.06, 0.8, pbr("#9a6a3c"), x, 0.4, z, n=8, ink=0.014)
        rope((side * 3.6, 0.62, -1.2), (side * 4.32, 0.62, -5.1), 0.035, pbr("#9a6a3c"))
    tufts(90, 3, -8, 8, -11, 1.5)
    flags = list(bunting(3.5, -4.5)) + list(bunting(4.2, -8))
    for i in range(7):
        ball(7 + rnd(i, 5) * 5, pbr("#6f9a6a"), -48 + i * 16, -4, -52 - rnd(i, 6) * 10, n=12, ink=0, smooth=False)

    def update(t):
        for i, f in enumerate(flags):
            f.rotation_euler = (math.sin(t * 3 + i * 0.7) * 0.25, 0, 0)
    return {"update": update, "tint": "#fff3e0", "bloom": 0.15}


def penampang(rooms=None, tunnels=None, lanterns=True, surface=True):
    """the ground cut open: a village on top, soil layers below with hollow chambers where actors can stand.
    rooms: [{"x": centre, "y": floor (below 0), "w": width, "h": height}], tunnels: [[[x, y], ...], ...]"""
    if rooms is None:
        rooms = [dict(x=-0.9, y=-3.1, w=2.5, h=2.0), dict(x=0.9, y=-5.9, w=2.7, h=2.0)]
        if tunnels is None:
            tunnels = [[[-1.5, 0.0], [-1.6, -1.3]], [[0.0, -2.7], [0.75, -3.4], [0.55, -4.2]]]
    tunnels = tunnels or []
    for r in rooms:
        missing = {"x", "y", "w", "h"} - set(r)
        if missing:
            raise SystemExit(f"penampang room needs {sorted(missing)}")
        if r["y"] + r["h"] > -0.2:
            raise SystemExit(f"penampang room must stay under the ground: y + h <= -0.2, got {r}")
    fog("#d3e8f3", 40, 140)
    world([(0.0, "#e4f3f8"), (0.05, "#e4f3f8"), (0.18, "#8cc5ee"), (0.6, "#3f86d8")], "#c4dcff", 0.72, clouds="#ffffff")
    sun("#ffeac2", 3.0, (-7, 10, 7))
    add("face", kit.wall(16, 14), glow("#ffffff", tex=kit.image("earth", draw.earth(rooms, tunnels))), loc=P(0, -7, 0))
    if surface:
        add("top", kit.plane(40, 40), pbr(tex=img("grass", draw.grass), repeat=(14, 14)), loc=P(0, -0.01, -20))
        house(-2.6, -6.5, 0.3, "#e6cfa0", "#c2663f", 0.8)
        house(2.9, -8.5, -0.35, "#d9b98a", "#a9503a", 0.85)
        house(0.1, -13, 0, "#eedfb8", "#9c4634", 1.1)
        for i, (x, z, sc) in enumerate([(-6, -10, 1.2), (6.2, -11, 1.3), (1.4, -3.4, 0.55), (-3.9, -2.6, 0.5), (-2.0, -15, 1.4), (4.4, -16, 1.2)]):
            tree(x, z, sc, i)
        tufts(50, 3, -5, 5, -6, -0.3)
    if lanterns:
        for r in rooms:
            lantern(r["x"] - r["w"] * 0.36, r["y"] + r["h"] - 0.55, 0.12, 6, cord=0.4)

    def floor(x, y):
        under = [r["y"] for r in rooms if abs(x - r["x"]) <= r["w"] / 2 and r["y"] - 0.05 <= y <= r["y"] + r["h"]]
        return max(under) if under else (0.0 if y >= -0.05 else y)
    return {"update": lambda t: None, "tint": "#ffead4", "bloom": 0.15, "floor": floor}


SETS = {"kemah": kemah, "kapal": kapal, "dalam": dalam, "desa": desa, "penampang": penampang}
