"""Transitions between shots. Plain Python plus numpy and Pillow (no bpy).

A shot says how it is entered: "in": {"kind": ..., ...}. Four ways to leave a place that are not all the same:
  dissolve     "frames": 8        the last picture of the shot before melts into this one (the first frames of this shot hold both)
  wipe         "dir": "kanan|kiri|atas|bawah", "frames": 10, "color"   a bar crosses the lens and uncovers this shot behind it
  match        "from": {who|at3}, "to": {who|at3}, "az", "scale"        hard cut; this shot starts with the object at the same
                                                                          screen place and size it had when the shot before ended
  pushthrough  "through": {who|at3}, "from": {who|at3}, "dur": 0.6, "size1", "az"   the lens falls into a thing, its surface fills
                                                                          the frame for two frames, and the next place pulls out of a thing
  follow       "who", "size", "az", "dir"                                the lens follows the same mover out of one place
                                                                          and into the next, a little smear on both sides of the cut
The planner rewrites the camera keys of both shots, so every frame stays a pure function of its number.
"""
import numpy as np
from PIL import Image

import cams

KINDS = ("cut", "dissolve", "wipe", "match", "pushthrough", "follow")
FRAMES = dict(dissolve=8, wipe=10)
DIRS = dict(kanan=(1, 0), kiri=(-1, 0), atas=(0, -1), bawah=(0, 1))


class Trans:
    def __init__(self, spec, label):
        if not isinstance(spec, dict) or spec.get("kind") not in KINDS:
            raise SystemExit(f"{label}: \"in\" needs {{\"kind\": one of {', '.join(KINDS)}}}")
        self.p, self.kind, self.label = dict(spec), spec["kind"], label
        self.frames = int(spec.get("frames", FRAMES.get(self.kind, 0)))
        if self.kind in FRAMES and not 2 <= self.frames <= 20:
            raise SystemExit(f"{label}: \"frames\" of a {self.kind} must be 2-20 (6-10 reads best)")
        if self.kind == "wipe" and self.p.get("dir", "kanan") not in DIRS:
            raise SystemExit(f"{label}: wipe dir must be one of {', '.join(DIRS)}")
        if self.kind == "follow" and self.p.get("dir", "kanan") not in DIRS:
            raise SystemExit(f"{label}: follow dir must be one of {', '.join(DIRS)}")
        self.fill = self.kind == "pushthrough"
        self.out_fill = False

    # ---- dissolve and wipe: both pictures are needed, so the renderer draws the shot before too
    def blend(self, a, b, j):
        """a: the shot before, b: this shot, j: frame of the transition (0-based)"""
        k = cams.EASES["smooth"]((j + 1) / (self.frames + 1))
        if self.kind == "dissolve":
            return Image.blend(a, b, k)
        W, H = b.size
        dx, dy = DIRS[self.p.get("dir", "kanan")]
        along = np.linspace(0, 1, W)[None, :] if dx else np.linspace(0, 1, H)[:, None]
        if dx < 0 or dy < 0:
            along = 1 - along
        edge, soft = k * 1.12 - 0.06, 0.012
        shown = np.clip((edge - along) / soft + 0.5, 0, 1)         # 1 where the new shot is already uncovered
        bar = np.clip(1 - np.abs(along - edge) / 0.045, 0, 1) ** 0.6
        mask = np.broadcast_to(shown, (H, W))
        out = np.asarray(a, np.float32) * (1 - mask[..., None]) + np.asarray(b, np.float32) * mask[..., None]
        col = np.array(Image.new("RGB", (1, 1), self.p.get("color", "#15110f")).getpixel((0, 0)), np.float32)
        bar = np.broadcast_to(bar, (H, W))[..., None]
        out = out * (1 - bar) + col * bar
        return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def fill(im, alpha):
    """the surface of the thing the lens is inside of: the colour of the middle of the picture, flat"""
    a = np.asarray(im, np.float32)
    h, w = a.shape[:2]
    mid = a[h * 2 // 5:h * 3 // 5, w * 2 // 5:w * 3 // 5].reshape(-1, 3).mean(0)
    return Image.fromarray(np.clip(a * (1 - alpha) + mid * alpha, 0, 255).astype(np.uint8))


def smear(im, dx, dy):
    """a straight blur of dx, dy pixels (the motion blur of a fast move)"""
    n = int(max(abs(dx), abs(dy)))
    if n < 3:
        return im
    a = np.asarray(im, np.float32)
    acc = np.zeros_like(a)
    steps = min(33, max(9, n // 3))
    pad = int(max(abs(dx), abs(dy)) / 2) + 2
    e = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode="edge")       # edges repeat instead of wrapping round
    h, w = a.shape[:2]
    for s in np.linspace(-0.5, 0.5, steps):
        oy, ox = int(round(dy * s)), int(round(dx * s))
        acc += e[pad - oy:pad - oy + h, pad - ox:pad - ox + w]
    return Image.fromarray(np.clip(acc / steps, 0, 255).astype(np.uint8))


def edge_effect(tr_in, tr_next, j, n):
    """what to do to frame j of a shot with n frames because of how it is entered (tr_in) or left (tr_next):
    ("fill", alpha) or ("smear", dx, dy), or None"""
    if tr_in is not None and tr_in.kind == "pushthrough" and j < 2:
        return ("fill", (1.0, 0.55)[j])
    if tr_next is not None and tr_next.kind == "pushthrough" and j >= n - 2:
        return ("fill", (0.55, 1.0)[j - (n - 2)])
    if tr_in is not None and tr_in.kind == "follow" and j < 3:
        dx, dy = DIRS[tr_in.p.get("dir", "kanan")]
        return ("smear", dx * (36, 20, 8)[j], dy * (36, 20, 8)[j])
    if tr_next is not None and tr_next.kind == "follow" and j >= n - 3:
        dx, dy = DIRS[tr_next.p.get("dir", "kanan")]
        return ("smear", dx * (8, 20, 36)[j - (n - 3)], dy * (8, 20, 36)[j - (n - 3)])
    return None


# ---------------------------------------------------------------- the planner
def apply(plans, make_camera):
    """read every shot's "in", store the Trans in plans[i]["trans"] and rewrite camera keys where a transition needs the lens
    of both shots to agree. plans: dicts with spec, dur, keys, stage. make_camera(plan) -> cams.Camera"""
    for i in range(1, len(plans)):
        cur, prev = plans[i], plans[i - 1]
        spec = cur["spec"].get("in")
        cur["trans"] = None
        if not spec:
            continue
        label = f"shot {i + 1} \"in\""
        tr = Trans(spec, label)
        cur["trans"] = tr
        if tr.kind == "cut":
            continue
        if tr.kind in FRAMES:
            if tr.frames > cur["n"]:
                raise SystemExit(f"{label}: the shot is shorter than its {tr.frames} frame {tr.kind}")
            continue
        p = tr.p
        if tr.kind == "match":
            for need in ("from", "to"):
                if not isinstance(p.get(need), dict):
                    raise SystemExit(f"{label}: match needs \"from\" (the thing in shot {i}) and \"to\" (the same thing in this shot) as {{\"who\"|\"at3\": ...}}")
            end = make_camera(prev).base(prev["dur"])
            where = point_fn(prev["stage"], p["from"])
            x, y, d = end.screen(where(prev["dur"]))
            key = dict(s="match", az=p.get("az", 0.0), _ndc=(x, y), _depth=d * p.get("scale", 1.0), _fov=end.fov, **{k: v for k, v in p["to"].items()})
            replace_first(cur, key, label)
        elif tr.kind == "pushthrough":
            for need in ("through", "from"):
                if not isinstance(p.get(need), dict):
                    raise SystemExit(f"{label}: pushthrough needs \"through\" (a thing in shot {i}) and \"from\" (a thing in this shot) as {{\"who\"|\"at3\": ...}}")
            dur = float(p.get("dur", 0.6))
            last = make_camera(prev).keys[-1]
            if prev["dur"] - dur < last.L - 1e-6:
                raise SystemExit(f"{label}: shot {i} needs {dur:.1f} s after its last camera key for the push through (its last key lands at {last.L:.2f} s of {prev['dur']:.2f} s)")
            prev["keys"].append(dict(s="approach", at=prev["dur"], dur=dur, ease="in", still=True, close=p.get("close", 0.25), **p["through"]))
            replace_first(cur, dict(s="reveal", size=p.get("size0", 0.6), size1=p.get("size1", "ws"), over=p.get("over", 0.8), curve="out", az=p.get("az", 20.0),
                                    fov=p.get("fov", 36.0), fov1=p.get("fov1", 40.0), **p["from"]), label)
        elif tr.kind == "follow":
            who = p.get("who")
            if not who:
                raise SystemExit(f"{label}: follow needs \"who\": the mover the lens follows into the next place")
            dur = float(p.get("dur", 0.6))
            last = make_camera(prev).keys[-1]
            if prev["dur"] - dur < last.L - 1e-6:
                raise SystemExit(f"{label}: shot {i} needs {dur:.1f} s after its last camera key to turn to {who}")
            tk = dict(s="track", who=who, size=p.get("size", "ms"), az=p.get("az", 15.0), lag=p.get("lag", 0.1))
            prev["keys"].append(dict(tk, at=prev["dur"], dur=dur, ease="inout"))
            replace_first(cur, dict(tk), label)
    for i, plan in enumerate(plans):
        nxt = plans[i + 1].get("trans") if i + 1 < len(plans) else None
        plan["out_trans"] = nxt


def replace_first(plan, key, label):
    old = plan["keys"][0]
    keep = {k: old[k] for k in ("focus",) if k in old}
    plan["keys"][0] = dict(key, **keep)


def point_fn(stage, spec):
    def where(t):
        if spec.get("at3") is not None:
            return tuple(spec["at3"])
        return stage.where(spec["who"], t, spec.get("part", "chest"))
    return where
