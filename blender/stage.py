"""Who is where and when (no bpy): actor movement, the camera plan of the whole film, transitions and the continuity check.

  python3 blender/stage.py            check video/story.json (camera, continuity, transitions) without Blender
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import act  # noqa: E402
import auto  # noqa: E402
import cams  # noqa: E402
import props  # noqa: E402
from anchors import ANCHORS  # noqa: E402
import trans  # noqa: E402
from draw import rnd  # noqa: E402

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
    if any("look" in b and b["at"] <= t for b in beats) and abs(s["look"]) > 0.15:
        s["side"] = 1 if s["look"] > 0 else -1          # the reaching arm is the one toward where the actor looks
    segs = props.walks_of(a)
    if segs:
        x, z = props.pos_at(a, t)
        for w in segs:
            k = clamp((t - w["t"][0]) / (w["t"][1] - w["t"][0]))
            if 0 < k < 1:
                run = bool(w.get("run"))
                d = math.hypot(w["to"][0] - w["from"][0], w["to"][1] - w["from"][1])
                s["walk"] = d * k / (1.4 if run else 0.9)
                s["run"] = run
                s["look"] = math.copysign(0.8, w["to"][0] - w["from"][0]) if abs(w["to"][0] - w["from"][0]) > 0.05 else s["look"]
    y += props.lift_at(a, t)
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


PART = dict(feet=0.0, body=0.6, chest=0.8, head=0.95)      # of the head height


class Stage:
    """one shot's people: where(who, t, part) in story coordinates, at shot time t. Also the context cameras ask"""

    def __init__(self, story, spec, t0, words):
        self.spec, self.cast, self.t0, self.words, self.prev = spec, story["cast"], t0, words, None
        self.actors = {a["who"]: (i, a) for i, a in enumerate(spec.get("actors", []))}

    def where(self, who, t, part="body"):
        if who not in self.actors:
            raise SystemExit(f"camera: '{who}' is not in this shot (actors: {', '.join(self.actors) or 'none'})")
        i, a = self.actors[who]
        look = self.cast.get(who) or {}
        if part not in PART:
            raise SystemExit(f"unknown part '{part}': {', '.join(PART)}")
        _, (x, y, z), (_, sy), _ = actor_state(a, t, i, self.words, self.t0 + t)
        build = look.get("build") or ("stout" if look.get("wide") else "adult")
        head = {"adult": 666, "stout": 653, "kid": 494}[build] * cams.UNIT * a.get("scale", look.get("scale", 1.0)) * sy
        return (x, y + head * PART[part], z)

    def axis(self):
        """the line between the two people the story is about: the 180 degree line"""
        names = self.spec.get("axis") or [a["who"] for a in self.spec.get("actors", [])[:2]]
        if len(names) < 2:
            return None
        return names, [self.where(n, 0.0, "feet") for n in names]


def handheld(story, spec):
    h = spec.get("handheld", story.get("handheld", True))
    if h is True or h is None:
        return 0.0025
    return min(0.003, float(h)) if h else 0.0       # never more than 0.3 % of the frame


def make_camera(plan, story, words):
    spec = plan["spec"]
    return cams.Camera(plan["keys"], plan["stage"], plan["dur"], plan["start"] / plan["fps"], words, int(story.get("seed", 3)) * 1000 + plan["i"],
                       handheld(story, spec), f"shot {plan['i'] + 1}", spec.get("rack"))


def build(story, words, fps):
    """one plan per shot: timing, camera, focus, how it is entered; raises with every problem found"""
    plans, start = [], 0
    for i, spec in enumerate(story["shots"]):
        for need in ("dur", "set", "cam"):
            if need not in spec:
                raise SystemExit(f"shot {i + 1} needs \"{need}\"")
        n = int(spec["dur"] * fps + 0.5)
        props.expand_shot(spec, story["cast"], n / fps, ANCHORS.get(spec["set"], {}), story.get("aksi"))
        act.expand_shot(spec, words, start / fps, n / fps, int(story.get("seed", 3)) * 1000 + i)
        stage = Stage(story, spec, start / fps, words)
        cam = spec["cam"]
        if isinstance(cam, dict) and "auto" in cam:
            seed = int(story.get("seed", 3)) * 1000 + i
            keys = auto.expand(cam, spec, words, start / fps, n / fps, seed) + [dict(k) for k in cam.get("keys", [])]
        else:
            keys = cams.normalize(cam, n / fps)
        plans.append(dict(i=i, spec=spec, start=start, n=n, dur=n / fps, fps=fps, stage=stage, keys=keys))
        start += n
    make = lambda p: make_camera(p, story, words)  # noqa: E731
    trans.apply(plans, make)
    for p in plans:
        p["camera"] = make(p)
    lint(plans, story)
    return plans


def still_for(a, dur):
    """the longest stretch (s) in which the actor does nothing: no beat, no walk, no gesture"""
    marks = [0.0, dur]
    for b in a.get("beats", []):
        if any(k in b for k in ("expr", "pose", "head", "body", "jump", "item", "itemL", "fall")):
            marks.append(b["at"])
    for w in props.walks_of(a):
        marks += [w["t"][0], w["t"][1]]
        if w["t"][0] <= 0 and w["t"][1] >= dur:
            return 0.0
    if a.get("head") or a.get("body"):
        marks.append(0.0)
    marks = sorted(marks)
    return max(y - x for x, y in zip(marks, marks[1:]))


def lint(plans, story):
    problems, notes = [], []
    for p in plans:
        cam, lab = p["camera"], f"shot {p['i'] + 1}"
        for t in (0.0, p["dur"] / 2, p["dur"]):          # every actor named by a camera must exist
            cam.base(t)
        if p["dur"] > 6 and len(cam.keys) == 1:
            notes.append(f"{lab} lasts {p['dur']:.1f} s on one framing: add a camera key (a framing lasts 1.4-4 s, never over 6)")
        for a in p["spec"].get("actors", []):
            gap = still_for(a, p["dur"])
            if p["dur"] > 3.5 and gap > 3.2:
                notes.append(f"{lab}: '{a['who']}' stays still for {gap:.1f} s (a new pose or face about every 2 s): add \"act\": \"auto\" to the actor or beats")
        for j, k in enumerate(cam.keys):
            if k.span > 5.0 and not k.over and k.p.get("s") not in ("move", "path", "orbit", "mechanism", "lowpass"):
                notes.append(f"{lab}, key {j + 1} holds {k.span:.1f} s without moving: the reference lens travels or drifts every 2-4 s")
        for j, k in enumerate(cam.keys):
            if j and k.cut:
                a, b = cam.base(k.L - 1e-3), cam.base(k.L)
                axis = p["stage"].axis()
                sa, sb = (cams.axis_side(a, *axis[1]), cams.axis_side(b, *axis[1])) if axis else (0, 0)
                for why in cams.cut_problem(a, b, sa, sb, "-".join(axis[0]) if axis else "", k.p.get("cross")):
                    problems.append(f"{lab}, cut at {k.L:.2f} s: {why}")
        if p["i"]:
            q = plans[p["i"] - 1]
            tr = p.get("trans")
            if (tr is None or tr.kind == "cut") and cams.same_place(q["spec"], p["spec"]):
                a, b = q["camera"].base(q["dur"]), cam.base(0.0)
                aa, ab = q["stage"].axis(), p["stage"].axis()
                sa = sb = 0
                if aa and ab and aa[0] == ab[0]:
                    sa, sb = cams.axis_side(a, *aa[1]), cams.axis_side(b, *ab[1])
                for why in cams.cut_problem(a, b, sa, sb, "-".join(ab[0]) if ab else "", p["spec"].get("cross")):
                    problems.append(f"shot {p['i']} to {p['i'] + 1} (same place): {why}")
    for n in notes:
        print("camera:", n)
    if problems:
        msg = "camera continuity:\n  - " + "\n  - ".join(problems)
        if story.get("cam_check") == "warn":
            print(msg)
        else:
            raise SystemExit(msg + "\n(\"cam_check\": \"warn\" in story.json only prints these)")


def qa_frames(plans, fps):
    """frames to look at for every action: 0.4 s and 0.9 s after it starts -> [(frame, who, do)]"""
    out = []
    for p in plans:
        for at, who, do in p["spec"].get("_qa", []):
            for d in (0.4, 0.9):
                f = p["start"] + int((at + d) * fps)
                if f < p["start"] + p["n"]:
                    out.append((f, who, do))
    return sorted(out)


if __name__ == "__main__":
    video = os.environ.get("VIDEO", "video")
    story = json.load(open(f"{video}/story.json", encoding="utf-8"))
    words = json.load(open(f"{video}/words.json", encoding="utf-8")) if os.path.exists(f"{video}/words.json") else []
    plans = build(story, words, story.get("fps", 30))
    for p in plans:
        tr = p["trans"].kind if p.get("trans") else "-"
        print(f"shot {p['i'] + 1}: {p['n']} frames, {len(p['camera'].keys)} camera keys, in: {tr}")
    qa = qa_frames(plans, story.get("fps", 30))
    if qa:
        print("aksi: " + ", ".join(f"{who} {do} @{f}" for f, who, do in qa))
        print("periksa dengan: python3 blender/render.py stills aksi")
    print("camera: ok")
