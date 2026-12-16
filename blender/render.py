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
from mathutils import Quaternion, Vector
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit  # noqa: E402
import props  # noqa: E402
import char  # noqa: E402
import fx  # noqa: E402
import stage  # noqa: E402
import trans  # noqa: E402
from draw import rnd  # noqa: E402
from kit import P  # noqa: E402
from sets import SETS, thing  # noqa: E402
from stage import actor_state  # noqa: E402

W, H = 1080, 1920
FONT = os.path.join(HERE, "fonts", "ArchivoBlack-Regular.ttf")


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
    def __init__(self, story, plan):
        spec = plan["spec"]
        self.plan = plan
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
        self.things = []                  # (prop, 3D group or Item, hidden now)
        for p in spec.get("_props", []):
            if p["item"]:
                o = char.Item(p["kind"], tint, p["s"])
                self.things.append([p, o, None])
            else:
                self.things.append([p, thing(p["kind"], p["x"], p["y"], p["z"], p["s"], p["ry"]), None])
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
        cam = self.plan["camera"].at(t)
        shake = 0.0
        for s0 in spec.get("shake", []):
            if s0 <= t < s0 + 0.5:
                shake = 0.09 * math.exp(-(t - s0) * 9)
        pos = P(cam.pos[0] + math.sin(t * 90) * shake, cam.pos[1] + math.cos(t * 77) * shake, cam.pos[2])
        target = P(*cam.look)
        self.cam.location = pos
        q = (target - pos).to_track_quat("-Z", "Y")
        if cam.roll:
            q = q @ Quaternion(Vector((0, 0, 1)), cam.roll)
        self.cam.rotation_euler = q.to_euler()
        data.angle_y = math.radians(cam.fov)
        data.dof.use_dof = spec.get("dof", True) is not False
        data.dof.focus_distance = spec.get("focus") or self.plan["camera"].focus_distance(t, cam)
        fstop = spec.get("fstop", 1.4)
        tr = self.plan.get("trans")
        if tr is not None and tr.kind == "pushthrough" and t < 0.3:
            fstop = 6.0  # coming out of a surface at a hand's breadth: a wide aperture would only smear it
        data.dof.aperture_fstop = fstop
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
        for th in self.things:
            p, o, hidden = th
            x, y, z, vis, spin = props.prop_state(p, t)
            root = o.root if p["item"] else o
            root.location = P(x, y, z)
            if hidden != (not vis):
                th[2] = not vis
                for ob in [root, *root.children_recursive]:
                    ob.hide_render = not vis
            if p["item"]:
                face_camera(root, pos)
                o.spin.rotation_euler = (0, math.radians(spin), 0)
                if vis:
                    o.shadow.hide_render = any(g["t0"] <= t < g["t1"] for g in p["segs"])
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


def finish(path, bloom, shot, t, fps=30):
    """bloom, vignette, motion blur of a fast camera, then the shot's modes and effects, at full size (no caption yet)"""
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
    sx, sy = shot.plan["camera"].speed(t, fps)
    mag = max(abs(sx), abs(sy))
    if mag > 20:     # only a fast turn (a whip) smears; an ordinary pan or orbit stays sharp
        k = min(90.0, (mag - 20) * 0.8) / mag
        im = trans.smear(im, -sx * k, sy * k)
    bpy.context.view_layer.update()
    return fx.apply(im, shot.spec, t, shot.anchor)


def caption(im, groups, T, out):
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


def picture(shot, t, T, words, tmp):
    shot.pose(t, T, words)
    bpy.context.scene.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    return finish(tmp, shot.env["bloom"], shot, t)


def main():
    video = os.environ.get("VIDEO", "video")
    story = json.load(open(f"{video}/story.json", encoding="utf-8"))
    words = json.load(open(f"{video}/words.json", encoding="utf-8")) if os.path.exists(f"{video}/words.json") else []
    fps = story.get("fps", 30)
    plans = stage.build(story, words, fps)
    total = sum(p["n"] for p in plans)
    mode = sys.argv[1] if len(sys.argv) > 1 else "total"
    if mode == "total":
        print(total)
        return
    if mode == "stills" and len(sys.argv) > 2 and sys.argv[2] == "aksi":       # every action, 0.4 s and 0.9 s after it starts
        want = sorted({f for f, _, _ in stage.qa_frames(plans, fps)})
        print("aksi stills:", ",".join(map(str, want)))
    elif mode == "stills":
        want = [int(x) for x in sys.argv[2].split(",") if x] if len(sys.argv) > 2 and sys.argv[2] else [p["start"] + p["n"] // 2 for p in plans]
    else:
        a, b = (int(x) for x in sys.argv[2].split("-"))
        want = list(range(a, b + 1))
    outdir = f"out/{'stills' if mode == 'stills' else 'frames'}"
    os.makedirs(outdir, exist_ok=True)
    tmp = os.path.abspath(f"out/_render_{os.getpid()}.png")
    groups = captions(words)
    cur, t0 = None, time.time()
    for done, f in enumerate(want, 1):
        if not 0 <= f < total:
            raise SystemExit(f"frame {f} outside 0-{total - 1}")
        k = max(i for i, p in enumerate(plans) if f >= p["start"])
        plan = plans[k]
        j, t = f - plan["start"], (f - plan["start"]) / fps
        tr = plan.get("trans")
        if tr is not None and tr.kind in trans.FRAMES and j < tr.frames:
            before = plans[k - 1]                              # the shot before carries on under the transition
            cur = Shot(story, before)
            a_im = picture(cur, before["dur"] + j / fps, f / fps, words, tmp)
            cur = Shot(story, plan)
            im = tr.blend(a_im, picture(cur, t, f / fps, words, tmp), j)
        else:
            if cur is None or cur.plan is not plan:
                cur = Shot(story, plan)
            im = picture(cur, t, f / fps, words, tmp)
            eff = trans.edge_effect(tr, plan.get("out_trans"), j, plan["n"])
            if eff and eff[0] == "fill":
                im = trans.fill(im, eff[1])
            elif eff:
                im = trans.smear(im, eff[1], eff[2])
        caption(im, groups, f / fps, f"{outdir}/f{f:05d}.jpg")
        print(f"FRAME {f} ({done}/{len(want)}) {(time.time() - t0) / done:.2f} s/frame", flush=True)
    os.remove(tmp)


if __name__ == "__main__":
    main()
