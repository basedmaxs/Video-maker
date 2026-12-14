"""Small Blender helpers: coordinates, materials, parametric meshes, ink outlines. Everything is made from code."""
import math
import bpy
import bmesh
import numpy as np
from mathutils import Vector

TAU = math.pi * 2
INK = "#140f12"


def P(x, y, z):
    """story coordinates (y up, camera looks toward -z) -> Blender (z up)"""
    return Vector((x, -z, y))


def lin(c):
    """'#rrggbb' (sRGB) -> linear RGBA"""
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v) + (1.0,)


# ---------------------------------------------------------------- images and materials
def image(name, pil):
    pil = pil.convert("RGBA")
    w, h = pil.size
    im = bpy.data.images.new(name, w, h, alpha=True)
    im.pixels.foreach_set((np.asarray(pil, np.float32)[::-1] / 255.0).ravel())
    im.pack()
    return im


_cache = {}
FOG = {"color": "#000000", "start": 1e6, "end": 2e6}


def clear_cache():
    _cache.clear()


def _new(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    return m, m.node_tree.nodes, m.node_tree.links


def _color_socket(n, l, color, tex, repeat, rot):
    """socket or value giving the base colour: a hex colour or an image"""
    if tex is None:
        return lin(color)
    t = n.new("ShaderNodeTexImage")
    t.image = tex
    uv = n.new("ShaderNodeUVMap")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (repeat[0], repeat[1], 1)
    mp.inputs["Rotation"].default_value = (0, 0, rot)
    l.new(uv.outputs[0], mp.inputs[0])
    l.new(mp.outputs[0], t.inputs[0])
    return t.outputs["Color"]


def _set(l, sock, value):
    if isinstance(value, tuple):
        sock.default_value = value
    else:
        l.new(value, sock)


def _finish(n, l, shader, fog):
    out = n.new("ShaderNodeOutputMaterial")
    if fog and FOG["start"] < 1e5:
        cd = n.new("ShaderNodeCameraData")
        mr = n.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = FOG["start"]
        mr.inputs["From Max"].default_value = FOG["end"]
        l.new(cd.outputs["View Distance"], mr.inputs["Value"])
        lp = n.new("ShaderNodeLightPath")
        mul = n.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        l.new(mr.outputs[0], mul.inputs[0])
        l.new(lp.outputs["Is Camera Ray"], mul.inputs[1])
        em = n.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = lin(FOG["color"])
        mix = n.new("ShaderNodeMixShader")
        l.new(mul.outputs[0], mix.inputs[0])
        l.new(shader, mix.inputs[1])
        l.new(em.outputs[0], mix.inputs[2])
        shader = mix.outputs[0]
    l.new(shader, out.inputs["Surface"])


def pbr(color="#cccccc", tex=None, rough=0.85, metal=0.0, repeat=(1, 1), rot=0.0, fog=True):
    """lit material for sets and props"""
    key = ("pbr", color, tex and tex.name, rough, metal, repeat, rot)
    if key not in _cache:
        m, n, l = _new("pbr")
        b = n.new("ShaderNodeBsdfPrincipled")
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        b.inputs["Specular IOR Level"].default_value = 0.25
        _set(l, b.inputs["Base Color"], _color_socket(n, l, color, tex, repeat, rot))
        _finish(n, l, b.outputs[0], fog)
        _cache[key] = m
    return _cache[key]


def glow(color, strength=1.0, tex=None, fog=False):
    """unlit: ink, flames, lamps, windows"""
    key = ("glow", color, strength, tex and tex.name, fog)
    if key not in _cache:
        m, n, l = _new("glow")
        e = n.new("ShaderNodeEmission")
        e.inputs["Strength"].default_value = strength
        _set(l, e.inputs["Color"], _color_socket(n, l, color, tex, (1, 1), 0))
        _finish(n, l, e.outputs[0], fog)
        _cache[key] = m
    return _cache[key]


LIGHT_DIR = Vector((-0.45, -0.62, 0.64)).normalized()


def toon(color="#ffffff", tex=None, tint="#ffffff", gloss=0.14, shade=0.62, name=None, rim=0.14):
    """characters: flat colour with one soft shadow band and a glossy spot, independent of the set lights (no noise)"""
    key = ("toon", color, tex and tex.name, tint, gloss, shade, name, rim)
    if key not in _cache:
        m, n, l = _new("toon")
        geo = n.new("ShaderNodeNewGeometry")

        def dot(vec):
            d = n.new("ShaderNodeVectorMath")
            d.operation = "DOT_PRODUCT"
            l.new(geo.outputs["Normal"], d.inputs[0])
            d.inputs[1].default_value = vec
            return d.outputs["Value"]

        def ramp(sock, a, b, c, d):
            r = n.new("ShaderNodeMapRange")
            r.interpolation_type = "SMOOTHSTEP"
            r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = a, b
            r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = c, d
            l.new(sock, r.inputs["Value"])
            return r.outputs[0]

        def vec(op, a, b):
            v = n.new("ShaderNodeVectorMath")
            v.operation = op
            for i, x in enumerate((a, b)):
                if isinstance(x, tuple):
                    v.inputs[i].default_value = x[:3]
                else:
                    l.new(x, v.inputs[i])
            return v.outputs[0]

        base = _color_socket(n, l, color, tex, (1, 1), 0)
        s = ramp(dot(LIGHT_DIR), -0.08, 0.3, shade, 1.0)
        sh = n.new("ShaderNodeCombineXYZ")
        for i, mul in enumerate((1.0, 0.96, 1.04)):  # shadows lean a little to violet
            r = n.new("ShaderNodeMath")
            r.operation = "POWER"
            l.new(s, r.inputs[0])
            r.inputs[1].default_value = 1.0 if i == 0 else (1.08 if i == 1 else 0.86)
            l.new(r.outputs[0], sh.inputs[i])
        col = vec("MULTIPLY", base, sh.outputs[0])
        col = vec("MULTIPLY", col, lin(tint))
        half = (LIGHT_DIR + Vector((0, -1, 0.1))).normalized()
        spec = ramp(dot(half), 0.965, 0.99, 0.0, gloss)
        add = n.new("ShaderNodeCombineXYZ")
        for i in range(3):
            l.new(spec, add.inputs[i])
        col = vec("ADD", col, add.outputs[0])
        if rim:  # thin glossy crescent along the upper right edge
            facing = n.new("ShaderNodeVectorMath")
            facing.operation = "DOT_PRODUCT"
            l.new(geo.outputs["Normal"], facing.inputs[0])
            l.new(geo.outputs["Incoming"], facing.inputs[1])
            edge = ramp(facing.outputs["Value"], 0.4, 0.52, 1.0, 0.0)
            side = ramp(dot(Vector((0.72, -0.2, 0.66)).normalized()), 0.72, 0.9, 0.0, rim)
            m2 = n.new("ShaderNodeMath")
            m2.operation = "MULTIPLY"
            l.new(edge, m2.inputs[0])
            l.new(side, m2.inputs[1])
            add2 = n.new("ShaderNodeCombineXYZ")
            for i in range(3):
                l.new(m2.outputs[0], add2.inputs[i])
            col = vec("ADD", col, add2.outputs[0])
        e = n.new("ShaderNodeEmission")
        l.new(col, e.inputs["Color"])
        _finish(n, l, e.outputs[0], False)
        _cache[key] = m
    return _cache[key]


def decal(tex, tint="#ffffff", name=None):
    """unlit image with alpha (faces, paper)"""
    m, n, l = _new(name or "decal")
    t = n.new("ShaderNodeTexImage")
    t.image = tex
    t.extension = "CLIP"
    mul = n.new("ShaderNodeVectorMath")
    mul.operation = "MULTIPLY"
    l.new(t.outputs["Color"], mul.inputs[0])
    mul.inputs[1].default_value = lin(tint)[:3]
    e = n.new("ShaderNodeEmission")
    l.new(mul.outputs[0], e.inputs["Color"])
    tr = n.new("ShaderNodeBsdfTransparent")
    mix = n.new("ShaderNodeMixShader")
    l.new(t.outputs["Alpha"], mix.inputs[0])
    l.new(tr.outputs[0], mix.inputs[1])
    l.new(e.outputs[0], mix.inputs[2])
    _finish(n, l, mix.outputs[0], False)
    return m


def hull_mat():
    if "hull" not in _cache:
        m, n, l = _new("hull")
        g = n.new("ShaderNodeNewGeometry")
        e = n.new("ShaderNodeEmission")
        e.inputs["Color"].default_value = lin(INK)
        tr = n.new("ShaderNodeBsdfTransparent")
        mix = n.new("ShaderNodeMixShader")
        l.new(g.outputs["Backfacing"], mix.inputs[0])
        l.new(tr.outputs[0], mix.inputs[1])  # near side: see through
        l.new(e.outputs[0], mix.inputs[2])  # far side: ink
        out = n.new("ShaderNodeOutputMaterial")
        l.new(mix.outputs[0], out.inputs["Surface"])
        _cache["hull"] = m
    return _cache["hull"]


# ---------------------------------------------------------------- objects
def obj(name, data, parent=None, loc=None, rot=None, scale=None):
    o = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    if loc is not None:
        o.location = loc
    if rot is not None:
        o.rotation_euler = rot
    if scale is not None:
        o.scale = scale
    return o


def empty(name="e", parent=None, loc=None):
    return obj(name, None, parent, loc)


def camera_only(o):
    o.visible_diffuse = o.visible_glossy = o.visible_transmission = o.visible_shadow = o.visible_volume_scatter = False


def mesh(verts, faces, uvs=None, smooth=True, weld=True):
    me = bpy.data.meshes.new("m")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    if uvs is not None:
        layer = me.uv_layers.new(name="UVMap")
        flat = [c for f in faces for i in f for c in uvs[i]]
        layer.data.foreach_set("uv", flat)
    if weld:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bm.to_mesh(me)
        bm.free()
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    return me


def surface(fn, nu, nv, smooth=True, uv=None):
    """grid from fn(u, v) with u, v in 0..1. Normals point along d/du x d/dv."""
    verts, uvs, faces = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu, j / nv
            p = fn(u, v)
            verts.append(p)
            uvs.append(uv(u, v, p) if uv else (u, v))
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            faces.append((a, a + 1, a + nu + 2, a + nu + 1))
    return mesh(verts, faces, uvs, smooth)


def revolve(profile, n=40, depth=1.0, uv=None):
    """profile [(radius, z), ...] from bottom to top, turned around z. u = 0.5 faces the camera (-y)."""
    def fn(u, v):
        k = v * (len(profile) - 1)
        i = min(int(k), len(profile) - 2)
        r = profile[i][0] + (profile[i + 1][0] - profile[i][0]) * (k - i)
        z = profile[i][1] + (profile[i + 1][1] - profile[i][1]) * (k - i)
        a = (u - 0.5) * TAU
        return (r * math.sin(a), -r * math.cos(a) * depth, z)
    return surface(fn, n, (len(profile) - 1) * 3, uv=uv)


def sphere(r, n=32, m=20, sx=1.0, sy=1.0, sz=1.0):
    def fn(u, v):
        a, b = (u - 0.5) * TAU, (v - 0.5) * math.pi
        return (r * sx * math.cos(b) * math.sin(a), -r * sy * math.cos(b) * math.cos(a), r * sz * math.sin(b))
    return surface(fn, n, m)


def box(w, d, h):
    """centred box, w along x, d along y, h along z; every face gets its own 0..1 uv"""
    X, Y, Z = w / 2, d / 2, h / 2
    quads = [[(-X, -Y, -Z), (X, -Y, -Z), (X, -Y, Z), (-X, -Y, Z)], [(X, Y, -Z), (-X, Y, -Z), (-X, Y, Z), (X, Y, Z)],
             [(X, -Y, -Z), (X, Y, -Z), (X, Y, Z), (X, -Y, Z)], [(-X, Y, -Z), (-X, -Y, -Z), (-X, -Y, Z), (-X, Y, Z)],
             [(-X, -Y, Z), (X, -Y, Z), (X, Y, Z), (-X, Y, Z)], [(-X, Y, -Z), (X, Y, -Z), (X, -Y, -Z), (-X, -Y, -Z)]]
    verts = [p for q in quads for p in q]
    faces = [tuple(range(i * 4, i * 4 + 4)) for i in range(6)]
    return mesh(verts, faces, [(0, 0), (1, 0), (1, 1), (0, 1)] * 6, smooth=False, weld=False)


def plane(w, h, nx=1, ny=1):
    """horizontal plane (normal up)"""
    return surface(lambda u, v: ((u - 0.5) * w, (v - 0.5) * h, 0.0), nx, ny, smooth=False)


def wall(w, h, nx=1, ny=1):
    """vertical plane facing the camera (-y)"""
    return surface(lambda u, v: ((u - 0.5) * w, 0.0, (v - 0.5) * h), nx, ny, smooth=False)


def disc(r, n=40):
    verts = [(0, 0, 0)] + [(r * math.cos(i / n * TAU), r * math.sin(i / n * TAU), 0) for i in range(n)]
    faces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    uvs = [(0.5 + x / (2 * r), 0.5 + y / (2 * r)) for x, y, _ in verts]
    return mesh(verts, faces, uvs, smooth=False)


def tube(points, r, sides=8, taper=1.0):
    """round line through the points, with round caps"""
    pts = [Vector(p) for p in points]
    rings, n = [], len(pts)
    dirs = [(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(n)]
    ref = Vector((0, 1, 0)) if abs(dirs[0].y) < 0.9 else Vector((1, 0, 0))
    path = [(pts[0] - dirs[0] * r, dirs[0], 0.05), (pts[0] - dirs[0] * r * 0.7, dirs[0], 0.7)]
    path += [(pts[i], dirs[i], 1.0 + (taper - 1.0) * i / (n - 1)) for i in range(n)]
    path += [(pts[-1] + dirs[-1] * r * taper * 0.7, dirs[-1], 0.7 * taper), (pts[-1] + dirs[-1] * r * taper, dirs[-1], 0.05)]
    side = dirs[0].cross(ref).normalized()
    for p, d, k in path:
        side = (side - d * side.dot(d)).normalized()
        up = d.cross(side)
        rings.append([p + (side * math.cos(a / sides * TAU) + up * math.sin(a / sides * TAU)) * r * k for a in range(sides)])
    verts = [v for ring in rings for v in ring]
    faces = []
    for j in range(len(rings) - 1):
        for i in range(sides):
            a, b = j * sides + i, j * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    return mesh(verts, faces, weld=False)


def bezier(points, steps=14):
    """points of a quadratic or cubic bezier"""
    out = []
    for k in range(steps + 1):
        t = k / steps
        q = [Vector(p) for p in points]
        while len(q) > 1:
            q = [a.lerp(b, t) for a, b in zip(q, q[1:])]
        out.append(q[0])
    return out


def inflate(me, t):
    """copy of a mesh pushed out along its vertex normals (for outlines)"""
    h = me.copy()
    n = np.empty(len(me.vertices) * 3, np.float32)
    co = n.copy()
    me.vertices.foreach_get("co", co)
    me.vertex_normals.foreach_get("vector", n)
    h.vertices.foreach_set("co", co + n * t)
    h.materials.clear()
    h.materials.append(hull_mat())
    h.update()
    return h


def add(name, me, mat, parent=None, loc=None, rot=None, scale=None, ink=0.0, hull="inflate"):
    """object with a material and, when ink > 0, a black outline"""
    me.materials.clear()
    me.materials.append(mat)
    o = obj(name, me, parent, loc, rot, scale)
    if ink:
        if hull == "scale":  # for boxes and other centred convex shapes with hard edges
            h = me.copy()
            h.materials.clear()
            h.materials.append(hull_mat())
            d = [max(c[i] for c in o.bound_box) - min(c[i] for c in o.bound_box) if o.bound_box else 1 for i in range(3)]
            co = np.empty(len(me.vertices) * 3, np.float32)
            me.vertices.foreach_get("co", co)
            co = co.reshape(-1, 3)
            d = co.max(0) - co.min(0)
            c = (co.max(0) + co.min(0)) / 2
            co = (co - c) * (1 + 2 * ink / np.maximum(d, 0.02)) + c
            h.vertices.foreach_set("co", co.astype(np.float32).ravel())
        else:
            h = inflate(me, ink)
        ho = obj(name + "_ink", h, o)
        camera_only(ho)
    return o
