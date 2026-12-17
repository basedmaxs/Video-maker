"""Characters are flat drawings made by toon/ (the framework in toon/toon.ts + roman.js, cast in cast.js), shown as
cards that face the camera inside the 3D set, with the framework's contact shadow under the feet.

  c = Char(look, tint); c.pose(state, scale)   state: see actor_state in render.py; scale: sprite pixels per unit"""
import json
import os
import subprocess
import zlib

import bpy
import numpy as np

import kit

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UNIT = 0.00245                      # metres per design unit: an adult is about 1.9 m tall
SHEET_W, SHEET_H, BELOW = 1000, 1150, 25   # sprite sheet in design units; BELOW = sheet under the soles
_server = None
_serial = 0


def server():
    global _server
    if _server is None or _server.poll() is not None:
        _server = subprocess.Popen([os.environ.get("NODE", "node"), "--no-warnings", os.path.join(ROOT, "toon", "server.mjs")],
                                   stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    return _server


def custom_of(job):
    """the story's own poses and body moves that this figure needs (props.CUSTOM)"""
    import props
    st = job.get("state") or {}
    pose = {n: props.CUSTOM["pose"][n] for n in (st.get("pose"), st.get("from")) if n in props.CUSTOM["pose"]}
    body = {n: props.CUSTOM["body"][n] for n in [(st.get("body") or {}).get("name")] if n in props.CUSTOM["body"]}
    return {"pose": pose, "body": body} if pose or body else None


def sprite(job):
    """RGBA array (h, w, 4) drawn by the toon server"""
    c = custom_of(job) if "state" in job else None
    if c:
        job = dict(job, custom=c)
    p = server()
    p.stdin.write((json.dumps(job) + "\n").encode())
    p.stdin.flush()
    head = p.stdout.readline().decode()
    if not head or head.startswith("ERR"):
        raise RuntimeError(f"toon: {head[4:].strip() or 'server stopped (is Node 22+ installed and `npm ci` run?)'}")
    w, h, n = (int(v) for v in head.split())
    buf = p.stdout.read(n)
    return np.frombuffer(buf, np.uint8).reshape(h, w, 4)


def upload(name, rgba):
    """a new image every time: with persistent data Cycles keeps the pixels of an image it has already loaded"""
    global _serial
    _serial += 1
    h, w = rgba.shape[:2]
    im = bpy.data.images.new(f"{name}_{_serial}", w, h, alpha=True)
    im.pixels.foreach_set((rgba[::-1].astype(np.float32) / 255.0).ravel())
    im.pack()
    return im


def quad(name, corners):
    m = bpy.data.meshes.new(name)
    m.from_pydata(corners, [], [(0, 1, 2, 3)])
    uv = m.uv_layers.new(name="UVMap")
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    return m


def card(name, mesh, mat, parent):
    mesh.materials.append(mat)
    o = kit.obj(name, mesh, parent=parent)
    o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    return o


def shadow_mat():
    """the framework's contact shadow as black with alpha"""
    if "contact" not in kit._cache:
        grey = sprite(dict(kind="shadow", color="#000000"))[..., 0].astype(np.float32)
        rgba = np.zeros((*grey.shape, 4), np.uint8)
        rgba[..., 3] = ((255 - grey) * 0.62).astype(np.uint8)
        kit._cache["contact"] = kit.decal(upload("contact", rgba), name="contact")
    return kit._cache["contact"]


class Char:
    count = 0

    def __init__(self, look, tint="#ffffff", name=None):
        Char.count += 1
        self.look = look
        self.seed = look.get("seed") or zlib.crc32(json.dumps(look, sort_keys=True).encode()) % 997 + 1
        self.uid = uid = f"toon{Char.count}"
        blank = upload(uid, np.zeros((8, 8, 4), np.uint8))
        mat = kit.decal(blank, tint, uid)
        self.texture = next(n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE")
        self.root = kit.obj(uid, None)
        w, lo, hi = SHEET_W / 2 * UNIT, -BELOW * UNIT, (SHEET_H - BELOW) * UNIT
        self.card = card(uid + "_card", quad(uid, [(-w, 0, lo), (w, 0, lo), (w, 0, hi), (-w, 0, hi)]), mat, self.root)
        self.shadow = card(uid + "_shadow", quad(uid + "_s", [(-0.5, -0.2, 0.006), (0.5, -0.2, 0.006), (0.5, 0.2, 0.006), (-0.5, 0.2, 0.006)]),
                           shadow_mat(), self.root)
        self.last = None

    def pose(self, state, scale=1.0, ghost=1.0):
        job = dict(look=self.look, seed=self.seed, state=state, s=scale)
        key = json.dumps([job, ghost], sort_keys=True)
        if key != self.last:
            old = self.texture.image
            rgba = sprite(job)
            if ghost < 1:
                rgba = rgba.copy()
                rgba[..., 3] = (rgba[..., 3] * ghost).astype(np.uint8)
            self.texture.image = upload(self.uid, rgba)
            bpy.data.images.remove(old)
            self.last = key


class Item:
    """a hand prop on its own (a glass on a table, a book flying through the air): a card drawn by toon like the characters.
    root = where its base is; spin turns it in the picture plane around its middle."""
    ITEM_W, ITEM_H, BASE_X, BASE_Y = 200, 380, 100, 310     # sheet in design units and where the base is on it (toon/cast.js ITEM)
    PIVOT = 100 * UNIT
    count = 0

    def __init__(self, kind, tint="#ffffff", scale=1.0):
        Item.count += 1
        self.kind = kind
        uid = f"item{Item.count}"
        if ("item", kind) not in kit._cache:
            kit._cache["item", kind] = upload(f"item_{kind}", sprite(dict(kind="item", name=kind, s=1.0)))
        mat = kit.decal(kit._cache["item", kind], tint, uid)
        self.root = kit.obj(uid, None)
        self.spin = kit.obj(uid + "_spin", None, parent=self.root, loc=(0, 0, self.PIVOT))
        self.spin.rotation_mode = "XYZ"
        u = UNIT * scale
        lo, hi = -(self.ITEM_H - self.BASE_Y) * u - self.PIVOT, self.BASE_Y * u - self.PIVOT
        w = self.ITEM_W / 2 * u
        self.card = card(uid + "_card", quad(uid, [(-w, 0, lo), (w, 0, lo), (w, 0, hi), (-w, 0, hi)]), mat, self.spin)
        self.shadow = card(uid + "_shadow", quad(uid + "_s", [(-0.15, -0.06, 0.006), (0.15, -0.06, 0.006), (0.15, 0.06, 0.006), (-0.15, 0.06, 0.006)]),
                           shadow_mat(), self.root)
