#!/usr/bin/env python3
"""Plays video/story.json in Blender (bpy). Frame i is a pure function of i, so any machine can render any part.

  python3 blender/render.py total
  python3 blender/render.py stills 45,150        -> out/stills/f00045.jpg ...
  python3 blender/render.py frames 0-89          -> out/frames/f00000.jpg ...

story.json (optional): "samples": 8, "scale": 75 (percent of 1080x1920 that is path-traced, then upscaled)."""
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit  # noqa: E402
import char  # noqa: E402
import fx  # noqa: E402
from draw import rnd  # noqa: E402
from kit import P  # noqa: E402
from sets import SETS  # noqa: E402

W, H = 1080, 1920
FONT = os.path.join(HERE, "fonts", "ArchivoBlack-Regular.ttf")


def clamp(x):
    return max(0.0, min(1.0, x))


def ease(k):
    return k * k * (3 - 2 * k)


def smooth(steps, t, default, length):
    """value that changes at the given times: (previous, current, progress 0..1 of the change)"""
    prev = cur = default
    at = -1e9
    for when, value in steps:
        if t >= when and value != cur:
            prev, cur, at = cur, value, when
    return prev, cur, clamp((t - at) / length)


def actor_state(a, t, i, words, T):
    """where an actor is and what it does at shot time t (T = video time). Returns state, position, (sx, sy), roll"""
    beats = sorted(a.get("beats", []), key=lambda b: b["at"])
    s = dict(expr=a.get("expr", "datar"), xray=a.get("xray"), item=a.get("item"), itemL=a.get("itemL"), sit=bool(a.get("sit")), walk=None)
    x, y, z, sy, air = a.get("x", 0.0), a.get("y", 0.0), a.get("z", 0.0), 1.0, 0.0
    gesture = {k: (a[k], 0.0) for k in ("head", "body") if a.get(k)}
    fall = None
    for b in beats:
        if t >= b["at"]:
            s.update({k: v for k, v in b.items() if k in ("expr", "item", "itemL", "sit", "tilt", "xray")})
            for k in ("head", "body"):
                if k in b:
                    gesture[k] = (b[k], b["at"])
            if b.get("fall"):
                fall = b["at"]
        d = t - b["at"]  # anticipation before the beat, squash and stretch after it
        if -0.12 < d < 0:
            sy *= 1 - 0.07 * ((d + 0.12) / 0.12)
        elif 0 <= d < 0.8:
            sy *= 1 + 0.1 * math.sin(d * 17) * math.exp(-d * 7)
            if b.get("jump") and d < 0.4:
                air = math.sin(d / 0.4 * math.pi)
                y += air * 0.32
    prev, pose, mix = smooth([(b["at"], b["pose"]) for b in beats if "pose" in b], t, a.get("pose", "santai"), 0.26)
    s.update(pose=pose)
    if mix < 1:
        s.update({"from": prev, "mix": round(mix, 3)})
    g0, g1, k = smooth([(b["at"], b["look"]) for b in beats if "look" in b], t, a.get("look", 0.0), 0.3)
    s["look"] = g0 + (g1 - g0) * ease(k)
    s["side"] = -1 if a.get("look", a.get("x", 0.0) * -1) < 0 else 1
    if a.get("walk"):
        w = a["walk"]
        k = clamp((t - w["t"][0]) / (w["t"][1] - w["t"][0]))
        x = w["from"][0] + (w["to"][0] - w["from"][0]) * k
        z = w["from"][1] + (w["to"][1] - w["from"][1]) * k
        if 0 < k < 1:
            run = bool(w.get("run"))
            s["walk"] = math.hypot(w["to"][0] - w["from"][0], w["to"][1] - w["from"][1]) * k / (1.4 if run else 0.9)
            s["run"] = run
            s["look"] = math.copysign(0.8, w["to"][0] - w["from"][0])
    s["t"] = math.floor(T * 15 + 1e-6) / 15
    for k, (name, at) in gesture.items():
        if name and name != "none":
            s[k] = dict(name=name, t=round(max(0.0, t - at), 3))
    if air:
        s["air"] = round(air, 3)
    if not s["xray"]:
        del s["xray"]
    talk = a.get("talk")
    if talk and talk[0] <= t < talk[1]:
        speaking = not words or any(wd["s"] <= T < wd["e"] for wd in words)
        s["talk"] = [0.25, 1.0, 0.5, 1.0, 0.0, 0.75][int(T * 10 + i) % 6] if speaking else 0.0
    bl = (T + rnd(i, 5) * 3) % (2.4 + rnd(i, 7))
    s["blink"] = 0.5 if bl < 0.07 else 1.0 if bl < 0.14 else 0.0
    if "tilt" in s:
        s["tilt"] = float(s["tilt"])
    roll = 0.0
    if fall is not None:  # topple like a board, one small bounce
        d = t - fall
        roll = 86 * min(1.0, (d / 0.38) ** 2) - (7 * math.sin((d - 0.38) / 0.22 * math.pi) if 0.38 < d < 0.6 else 0.0)
        roll *= -1 if s["side"] > 0 else 1
    return s, (x, y, z), (1 / math.sqrt(sy), sy), roll


def sprite_scale(root, cam_pos, cam_data, size):
    """sprite pixels per design unit so a drawing is about as sharp as the finished 1920 px frame"""
    d = (root.location - cam_pos).length
    s = H / (2 * d * math.tan(cam_data.angle_y / 2)) * char.UNIT * size
    return min(1.6, max(0.4, math.ceil(s * 8) / 8))


def face_camera(root, cam_pos):
    d = cam_pos - root.location
    root.rotation_euler = (0, 0, math.atan2(d.x, -d.y))


CROWD_LOOKS = [
    dict(shirt="lurik", color="#7a5230", accent="#4f321c", hat="blangkon", hatColor="#7a5230"),
    dict(shirt="polos", color="#c8602d", hat="caping", hatColor="#d8a84e"),
    dict(shirt="kebaya", color="#8a3b6e", accent="#f2dfb0", hat="hijab", hatColor="#8a3b6e"),
    dict(shirt="kotak", color="#3566a8", accent="#1d3c6e", hair="cepak"),
    dict(shirt="sabuk", color="#3f8a5a", hat="ikat", hatColor="#3f8a5a"),
    dict(shirt="kawung", color="#7c4a26", accent="#e2b26a", hat="peci", hatColor="#22202a"),
]
MOOD = {"tenang": "datar", "senyum": "senyum", "girang": "girang", "kaget": "kaget", "cemas": "cemas"}


def copy_tree(o, parent=None):
    """instance of an object and its children: new objects, shared mesh data"""
    c = o.copy()
    bpy.context.scene.collection.objects.link(c)
    if parent:
        c.parent = parent
    for ch in o.children:
        copy_tree(ch, c)
    return c


def crowd(spec, tint):
    x0, x1, z0, z1 = spec["area"]
    n, mood = spec["n"], spec.get("mood", "tenang")
    cols = max(1, math.ceil(math.sqrt(n * (x1 - x0) / max(0.5, z1 - z0))))
    rows = math.ceil(n / cols)
    templates, members = {}, []
    for i in range(n):
        v = i % len(CROWD_LOOKS)
        expr = "senyum" if i % 5 == 0 else MOOD.get(mood, "datar")
        if (v, expr) not in templates:
            c = char.Char(CROWD_LOOKS[v], tint)
            c.pose(dict(expr=expr, pose="angkat" if expr == "girang" else "santai", look=(rnd(v, 2) - 0.5) * 1.4), 0.6)
            templates[v, expr] = c
        root = copy_tree(templates[v, expr].root)
        x = x0 + (i % cols + 0.2 + rnd(i, 1) * 0.6) * (x1 - x0) / cols
        z = z0 + (i // cols + 0.2 + rnd(i, 2) * 0.6) * (z1 - z0) / rows
        s = 0.78 + rnd(i, 4) * 0.16
        root.location, root.scale = P(x, 0, z), (s, s, s)
        members.append((i, root))
    for c in templates.values():  # the originals only serve as patterns
        for o in [c.root, *c.root.children_recursive]:
            o.hide_render = True

    def update(T, cam_pos):
        for i, r in members:
            face_camera(r, cam_pos)
            r.location.z = abs(math.sin(T * (6 + rnd(i, 8) * 2) + i)) * 0.14 if mood == "girang" else max(0.0, math.sin(T * 2 + i)) * 0.01
    return update


def setup_render(story):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.resolution_percentage = int(story.get("scale", 75))
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.compression = 0
    sc.render.use_persistent_data = False  # True keeps old sprite textures on the wrong characters
    sc.view_settings.view_transform = "Standard"
    cy = sc.cycles
    cy.device = "CPU"
    cy.samples = int(story.get("samples", 8))
    cy.use_adaptive_sampling, cy.adaptive_threshold, cy.adaptive_min_samples = True, 0.1, 2
    cy.use_light_tree = False  # few lights: building the tree costs more than it saves
    cy.use_denoising, cy.denoising_prefilter, cy.denoising_quality = True, "FAST", "FAST"
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.transparent_max_bounces = 2, 1, 1, 48
    cy.seed = 0


class Shot:
    def __init__(self, story, spec):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        kit.clear_cache()
        setup_render(story)
        self.spec = spec
        if spec["set"] not in SETS:
            raise SystemExit(f"unknown set '{spec['set']}': {', '.join(SETS)}")
        self.env = SETS[spec["set"]](**spec.get("set_opts", {}))
        tint = self.env["tint"]
        self.actors = []
        for a in spec.get("actors", []):
            look = story["cast"].get(a["who"])
            if look is None:
                raise SystemExit(f"no '{a['who']}' in cast")
            self.actors.append((a, char.Char(look, tint), a.get("scale", look.get("scale", 1.0))))
        self.crowd = crowd(spec["crowd"], tint) if spec.get("crowd") else None
        data = bpy.data.cameras.new("cam")
        data.sensor_fit = "VERTICAL"
        data.clip_end = 600
        self.cam = kit.obj("cam", data)
        bpy.context.scene.camera = self.cam

    def anchor(self, what):
        """screen (x, y, pixels per metre) of an actor's head, a place in the set ("at3": [x,y,z]) or the middle"""
        sc = bpy.context.scene
        if what.get("who"):
            found = [(a, c, s) for a, c, s in self.actors if a["who"] == what["who"]]
            if not found:
                raise SystemExit(f"fx/mode: '{what['who']}' is not in this shot")
            a, c, s = found[0]
            look = c.look
            build = look.get("build") or ("stout" if look.get("wide") else "adult")
            head = {"adult": 666, "stout": 653, "kid": 494}[build] * char.UNIT * s
            point = c.root.location + Vector((0, 0, head * c.root.scale.z / s + what.get("up", 0.0)))
        elif what.get("at3"):
            point = P(*what["at3"])
        else:
            return W / 2, H * 0.42, H / 6.0
        u = world_to_camera_view(sc, self.cam, point)
        dist = max(0.1, u.z)
        return u.x * W, (1 - u.y) * H, H / (2 * dist * math.tan(self.cam.data.angle_y / 2))

    def pose(self, t, T, words):
        spec, data = self.spec, self.cam.data
        A = spec["cam"]["from"]
        B = spec["cam"].get("to", A)
        k = ease(clamp(t / spec["dur"]))
        p = [a + (b - a) * k for a, b in zip(A, B)]
        shake = 0.0
        for s in spec.get("shake", []):
            if s <= t < s + 0.5:
                shake = 0.09 * math.exp(-(t - s) * 9)
        pos = P(p[0] + math.sin(T * 1.1) * 0.012 + math.sin(t * 90) * shake, p[1] + math.sin(T * 1.7) * 0.008 + math.cos(t * 77) * shake, p[2])
        target = P(p[3], p[4], p[5])
        self.cam.location = pos
        self.cam.rotation_euler = (target - pos).to_track_quat("-Z", "Y").to_euler()
        data.angle_y = math.radians(p[6] if len(p) > 6 else 40)
        data.dof.use_dof = True
        data.dof.focus_distance = spec.get("focus") or (target - pos).length
        data.dof.aperture_fstop = spec.get("fstop", 1.4)
        self.env["update"](T)
        for i, (a, c, s) in enumerate(self.actors):
            state, (x, y, z), (sx, sy), roll = actor_state(a, t, i, words, T)
            c.root.location = P(x, y, z)
            c.root.scale = (s * sx, s * sx, s * sy)
            face_camera(c.root, pos)
            ghost = a.get("ghost", 1.0)
            for b in a.get("beats", []):
                if t >= b["at"] and "ghost" in b:
                    ghost = b["ghost"]
            c.pose(state, sprite_scale(c.root, pos, data, s), ghost)
            c.shadow.hide_render = ghost < 0.99
            floor = self.env.get("floor")
            base = floor(x, a.get("y", 0.0)) if floor else 0.0  # the surface the shadow lies on
            c.shadow.location.z = (base - y) / max(0.1, s * sy)
            c.card.rotation_euler = (0, math.radians(roll), 0)
        if self.crowd:
            self.crowd(T, pos)


def captions(words):
    """one word at a time (two when both are short)"""
    groups, i = [], 0
    while i < len(words):
        w = words[i]
        text, e = w["w"], w["e"]
        if i + 1 < len(words):
            n = words[i + 1]
            if len(w["w"]) + len(n["w"]) <= 9 and w["w"][-1] not in ".,!?" and n["s"] - w["e"] < 0.15:
                text, e, i = text + " " + n["w"], n["e"], i + 1
        groups.append((text, w["s"], e))
        i += 1
    return groups


def post(path, bloom, groups, T, out, shot=None, t=0.0):
    """bloom, vignette and the caption, at full size"""
    im = Image.open(path).convert("RGB").resize((W, H), Image.LANCZOS)
    a = np.asarray(im, np.float32) / 255
    small = np.asarray(im.resize((W // 8, H // 8), Image.BILINEAR), np.float32) / 255
    hot = np.clip((small.max(2, keepdims=True) - 0.82) / 0.18, 0, 1) * small
    hot = Image.fromarray((hot * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7)).resize((W, H), Image.BILINEAR)
    a = 1 - (1 - a) * (1 - np.asarray(hot, np.float32) / 255 * bloom)
    y, x = np.ogrid[0:H, 0:W]
    r = np.sqrt(((x - W / 2) / W) ** 2 + ((y - H / 2) / H) ** 2) / 0.707
    a *= (1 - 0.3 * np.clip((r - 0.45) / 0.55, 0, 1) ** 1.5)[..., None].astype(np.float32)
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    if shot is not None:
        bpy.context.view_layer.update()
        im = fx.apply(im, shot.spec, t, shot.anchor)
    for k, (text, s, e) in enumerate(groups):
        if s <= T < min(e + 0.35, groups[k + 1][1] if k + 1 < len(groups) else 1e9):
            size = 82
            font = ImageFont.truetype(FONT, size)
            wide = font.getlength(text)
            if wide > 940:
                size = int(size * 940 / wide)
                font = ImageFont.truetype(FONT, size)
            ImageDraw.Draw(im).text((W / 2, 1375), text, font=font, anchor="ms", fill="#ffffff", stroke_width=round(size * 0.11), stroke_fill="#0b0708")
            break
    im.save(out, quality=93)


def main():
    video = os.environ.get("VIDEO", "video")
    story = json.load(open(f"{video}/story.json", encoding="utf-8"))
    words = json.load(open(f"{video}/words.json", encoding="utf-8")) if os.path.exists(f"{video}/words.json") else []
    fps = story.get("fps", 30)
    shots, start = [], 0
    for spec in story["shots"]:
        n = int(spec["dur"] * fps + 0.5)
        shots.append((start, n, spec))
        start += n
    total = start
    mode = sys.argv[1] if len(sys.argv) > 1 else "total"
    if mode == "total":
        print(total)
        return
    if mode == "stills":
        want = [int(x) for x in sys.argv[2].split(",") if x] if len(sys.argv) > 2 and sys.argv[2] else [a + n // 2 for a, n, _ in shots]
    else:
        a, b = (int(x) for x in sys.argv[2].split("-"))
        want = list(range(a, b + 1))
    outdir = f"out/{'stills' if mode == 'stills' else 'frames'}"
    os.makedirs(outdir, exist_ok=True)
    tmp = os.path.abspath(f"out/_render_{os.getpid()}.png")
    groups = captions(words)
    cur, key, t0 = None, None, time.time()
    for done, f in enumerate(want, 1):
        if not 0 <= f < total:
            raise SystemExit(f"frame {f} outside 0-{total - 1}")
        k = max(i for i, (a, _, _) in enumerate(shots) if f >= a)
        a, _, spec = shots[k]
        if key != k:
            cur, key = Shot(story, spec), k
        cur.pose((f - a) / fps, f / fps, words)
        bpy.context.scene.render.filepath = tmp
        bpy.ops.render.render(write_still=True)
        post(tmp, cur.env["bloom"], groups, f / fps, f"{outdir}/f{f:05d}.jpg", cur, (f - a) / fps)
        print(f"FRAME {f} ({done}/{len(want)}) {(time.time() - t0) / done:.2f} s/frame", flush=True)
    os.remove(tmp)


if __name__ == "__main__":
    main()
