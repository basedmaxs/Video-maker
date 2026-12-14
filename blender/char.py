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
from kit import P

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UNIT = 0.00245                      # metres per design unit: an adult is about 1.9 m tall
SHEET_W, SHEET_H, BELOW = 1000, 1150, 25   # sprite sheet in design units; BELOW = sheet under the soles
_server = None


def server():
    global _server
    if _server is None or _server.poll() is not None:
        _server = subprocess.Popen([os.environ.get("NODE", "node"), "--no-warnings", os.path.join(ROOT, "toon", "server.mjs")],
                                   stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    return _server


def sprite(job):
    """RGBA array (h, w, 4) drawn by the toon server"""
    p = server()
    p.stdin.write((json.dumps(job) + "\n").encode())
    p.stdin.flush()
    head = p.stdout.readline().decode()
    if not head or head.startswith("ERR"):
        raise RuntimeError(f"toon: {head[4:].strip() or 'server stopped (is Node 22+ installed and `npm ci` run?)'}")
    w, h, n = (int(v) for v in head.split())
    buf = p.stdout.read(n)
    return np.frombuffer(buf, np.uint8).reshape(h, w, 4)


def upload(im, rgba):
    h, w = rgba.shape[:2]
    if tuple(im.size) != (w, h):
        im.scale(w, h)
    im.pixels.foreach_set((rgba[::-1].astype(np.float32) / 255.0).ravel())
    im.update()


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
        im = bpy.data.images.new("contact", grey.shape[1], grey.shape[0], alpha=True)
        upload(im, rgba)
        im.pack()
        kit._cache["contact"] = kit.decal(im, name="contact")
    return kit._cache["contact"]


class Char:
    count = 0

    def __init__(self, look, tint="#ffffff", name=None):
        Char.count += 1
        self.look = look
        self.seed = look.get("seed") or zlib.crc32(json.dumps(look, sort_keys=True).encode()) % 997 + 1
        uid = f"toon{Char.count}"
        self.image = bpy.data.images.new(uid, 8, 8, alpha=True)
        self.root = kit.obj(uid, None)
        w, lo, hi = SHEET_W / 2 * UNIT, -BELOW * UNIT, (SHEET_H - BELOW) * UNIT
        self.card = card(uid + "_card", quad(uid, [(-w, 0, lo), (w, 0, lo), (w, 0, hi), (-w, 0, hi)]), kit.decal(self.image, tint, uid), self.root)
        self.shadow = card(uid + "_shadow", quad(uid + "_s", [(-0.5, -0.2, 0.006), (0.5, -0.2, 0.006), (0.5, 0.2, 0.006), (-0.5, 0.2, 0.006)]),
                           shadow_mat(), self.root)
        self.last = None

    def pose(self, state, scale=1.0):
        job = dict(look=self.look, seed=self.seed, state=state, s=scale)
        key = json.dumps(job, sort_keys=True)
        if key != self.last:
            upload(self.image, sprite(job))
            self.last = key
