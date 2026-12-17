"""Things characters handle, and the actions that make them handle them. Pure Python: no Blender needed.

A shot may list `props`: things that stand in the set, can be picked up, pushed, sat on or thrown.

    "props": [
      {"name": "peti1", "kind": "peti", "x": 1.0, "z": 0.2, "s": 0.6},            # 3D: peti drum guci bangku dingklik meja
      {"name": "cangkir", "kind": "gelas", "on": "meja"},                          # a hand prop lying on a surface (or x, y, z)
      {"name": "koin", "kind": "uang", "x": 0.4, "z": 0.5, "hide": true,           # hidden until shown, then it moves
       "events": [{"at": 2.0, "show": true}], "anim": [{"at": 2.0, "dur": 0.6, "to": [1.0, 0.0, 0.5], "arc": 0.3}]}
    ]

and actors may carry actions among their beats (at = when the action starts; `to` = who or what it is about):

    {"at": 1.0, "do": "jalan", "to": "meja"}        walk up to it            {"at": 2.0, "do": "lihat", "to": "tani"}   look at it
    {"at": 2.0, "do": "tunjuk", "to": "peti1"}      look and point (dur)     {"at": 3.0, "do": "ambil", "to": "cangkir"}  pick up a hand prop
    {"at": 4.0, "do": "taruh", "to": "meja"}        put the held item down   {"at": 5.0, "do": "beri", "to": "tani"}      hand the held item over
    {"at": 6.0, "do": "lempar", "to": "tani"}       throw it                 {"at": 7.0, "do": "duduk", "to": "bangku1"}  walk there and sit
    {"at": 9.0, "do": "berdiri"}                    stand up                 {"at": 9.0, "do": "dorong", "to": "peti1", "dx": 1.2}  push it

Each action walks the actor up to it first if it is too far, turns the body toward it, reaches with the arm, moves the thing
and releases the pose afterwards. The generated beats are ordinary beats (hand-written ones win), and the acting director
leaves the windows these actions use alone."""
import json
import math
import os
import sys

SPEED = 0.9                       # walking speed, m/s (the sprite's stride is drawn for this)
ITEM_NAMES = ("gelas", "obor", "sendok", "kertas", "tongkat", "panci", "pedang", "buku", "bunga", "uang")
KINDS = {   # 3D things at s = 1: height of the top, radius to stand off, half width and depth of the footprint, can be sat on
    "peti": dict(top=1.0, r=0.5, hw=0.5, hd=0.5, seat=True),
    "drum": dict(top=0.9, r=0.4, hw=0.38, hd=0.38, seat=True),
    "guci": dict(top=0.42, r=0.25, hw=0.22, hd=0.22, seat=False),
    "bangku": dict(top=0.46, r=0.8, hw=0.6, hd=0.15, seat=True),
    "dingklik": dict(top=0.4, r=0.25, hw=0.19, hd=0.19, seat=True),
    "meja": dict(top=0.75, r=0.7, hw=0.6, hd=0.35, seat=False),
}
DEFAULT_S = {"peti": 0.6}
HEIGHT = {"adult": 1.63, "stout": 1.6, "kid": 1.21}
SEAT_DROP = 0.38                  # how far below the seat top the actor's origin sits (calibrated on the sprite)
REACH = 0.3


def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def smooth(k):
    k = clamp(k)
    return k * k * (3 - 2 * k)


def lerp(a, b, k):
    return a + (b - a) * k


# ---------------------------------------------------------------- where actors are (also used by stage.actor_state)
def walks_of(a):
    return a.get("walks") or ([a["walk"]] if a.get("walk") else [])


def pos_at(a, t):
    """(x, z) of an actor at shot time t: where it stands, or along its walks"""
    x, z = a.get("x", 0.0), a.get("z", 0.0)
    segs = sorted(walks_of(a), key=lambda w: w["t"][0])
    if segs:
        x, z = segs[0]["from"]
    for w in segs:
        if t >= w["t"][0]:
            k = clamp((t - w["t"][0]) / max(1e-6, w["t"][1] - w["t"][0]))
            x, z = lerp(w["from"][0], w["to"][0], k), lerp(w["from"][1], w["to"][1], k)
    return x, z


def lift_at(a, t):
    """how high the actor is raised (sitting on something)"""
    y = 0.0
    for t0, t1, y0, y1 in sorted(a.get("_lift", [])):
        if t >= t0:
            y = lerp(y0, y1, smooth((t - t0) / max(1e-6, t1 - t0)))
    return y


# ---------------------------------------------------------------- props
ALIAS = {}          # extra names for hand props ("piring": "panci"), filled by video/aksi.py
BUILD = {}          # builders of extra 3D things, filled by video/aksi.py: kind -> fn(x, y, z, s, ry) -> Blender group


def make_prop(d, anchors):
    name, kind = d.get("name"), d.get("kind")
    kind = ALIAS.get(kind, kind)
    if not name:
        raise SystemExit(f'props: every entry needs a "name": {d}')
    if kind not in KINDS and kind not in ITEM_NAMES:
        raise SystemExit(f"prop '{name}': unknown kind '{kind}'. Things: {', '.join(KINDS)}; hand props: {', '.join(ITEM_NAMES)}. "
                         "Benda baru: ALIAS (nama lain untuk benda kecil) atau BENDA (3D) di video/aksi.py, lihat docs/aksi-baru.md")
    s = float(d.get("s", DEFAULT_S.get(kind, 1.0)))
    p = dict(name=name, kind=kind, x=float(d.get("x", 0.0)), y=float(d.get("y", 0.0)), z=float(d.get("z", 0.0)), s=s,
             ry=float(d.get("ry", 0.0)), item=kind in ITEM_NAMES, hide=bool(d.get("hide")), segs=[], events=[], anchor=False)
    if kind in KINDS:
        k = KINDS[kind]
        p.update(top=k["top"] * s, r=k["r"] * s + 0.1, seat=k["seat"], hw=k["hw"] * s, hd=k["hd"] * s)
    else:
        p.update(top=0.0, r=0.15, seat=False, hw=0.1, hd=0.1)
    if d.get("on"):
        ref = anchors.get(d["on"])
        if ref is None:
            raise SystemExit(f"prop '{name}': on '{d['on']}' is not a prop (known: {', '.join(anchors) or 'none'})")
        p["x"] += ref["x"]
        p["z"] += ref["z"]
        p["y"] += ref["y"] + ref["top"]
    for e in d.get("events", []):
        p["events"].append((float(e["at"]), bool(e.get("show", True))))
    for g in d.get("anim", []):
        t0 = float(g["at"])
        p["segs"].append(dict(t0=t0, t1=t0 + float(g.get("dur", 0.6)), to=tuple(g["to"]) if len(g["to"]) == 3 else (g["to"][0], p["y"], g["to"][1]),
                              arc=float(g.get("arc", 0.0)), spin=float(g.get("spin", 0.0))))
    return p


def prop_state(p, t):
    """(x, y, z, visible, spin degrees) of a prop at shot time t"""
    pos, spin = (p["x"], p["y"], p["z"]), 0.0
    for g in sorted(p["segs"], key=lambda g: g["t0"]):
        if t >= g["t0"]:
            k = clamp((t - g["t0"]) / max(1e-6, g["t1"] - g["t0"]))
            frm = g.get("frm") or pos
            pos = (lerp(frm[0], g["to"][0], k), lerp(frm[1], g["to"][1], k) + g["arc"] * 4 * k * (1 - k), lerp(frm[2], g["to"][2], k))
            spin = g["spin"] * k
            if k >= 1:
                pos = tuple(g["to"])
    vis = not p["hide"]
    for at, v in sorted(p["events"]):
        if t >= at:
            vis = v
    return pos[0], pos[1], pos[2], vis, spin


# ---------------------------------------------------------------- actions
class Ctx:
    def __init__(self, spec, cast, dur, anchors):
        self.spec, self.cast, self.dur = spec, cast, dur
        self.actors = {a["who"]: a for a in spec.get("actors", [])}
        self.anchor = {n: dict(name=n, kind=None, x=v["x"], y=0.0, z=v["z"], top=v["top"], r=v["r"], seat=v.get("seat", False),
                               s=1.0, item=False, hide=False, segs=[], events=[], anchor=True, hw=v.get("hw", v["r"] * 0.5), hd=v.get("hd", v["r"] * 0.5))
                       for n, v in anchors.items()}
        self.props = dict(self.anchor)
        for d in spec.get("props", []):
            if d.get("name") in self.props:
                raise SystemExit(f"props: '{d['name']}' already exists (a set thing or another prop)")
            self.props[d["name"]] = make_prop(d, self.props)
        self.free_at = {w: 0.0 for w in self.actors}
        self.sitting = {w: bool(a.get("sit")) for w, a in self.actors.items()}
        self.n = 0
        self.running = False
        self.marks = []     # (time, kind, focus point, visible height): where the camera should be when it happens

    def mark(self, t, kind, focus, size):
        self.marks.append(dict(at=round(max(0.0, t), 3), kind=kind, at3=[round(v, 3) for v in focus], size=size))

    # ---- facts
    def height(self, a):
        look = self.cast.get(a["who"], {})
        build = look.get("build") or ("stout" if look.get("wide") else "adult")
        return HEIGHT.get(build, 1.63) * a.get("scale", look.get("scale", 1.0))

    def ground(self, a, t):
        return a.get("y", 0.0) + lift_at(a, t)

    def held(self, a, t):
        item, itemL = a.get("item"), a.get("itemL")
        for b in sorted(a.get("beats", []), key=lambda b: b["at"]):
            if b["at"] <= t + 1e-9:
                if "item" in b:
                    item = b["item"]
                if "itemL" in b:
                    itemL = b["itemL"]
        return item, itemL

    def hand(self, a, t, toward_x, reach=True):
        x, z = pos_at(a, t)
        side = 1 if toward_x >= x else -1
        h = self.height(a) * (0.45 if self.sitting[a["who"]] else 1.0)
        return (x + side * (0.45 if reach else 0.25), self.ground(a, t) + 0.58 * h, z)

    def resolve(self, to, t, who=None):
        """what an action is about: an actor, a prop or a point -> dict(x, y, z, top, r, name, prop, actor)"""
        if isinstance(to, (list, tuple)):
            x, z = (to[0], to[-1]) if len(to) == 2 else (to[0], to[2])
            y = to[1] if len(to) == 3 else 0.0
            return dict(x=x, y=y, z=z, top=y, r=0.0, name=None, prop=None, actor=None)
        if to in self.actors:
            a = self.actors[to]
            x, z = pos_at(a, t)
            return dict(x=x, y=self.ground(a, t), z=z, top=self.ground(a, t) + self.height(a), r=0.45, name=to, prop=None, actor=a)
        if to in self.props:
            p = self.props[to]
            x, y, z, vis, _ = prop_state(p, t)
            return dict(x=x, y=y, z=z, top=y + p["top"], r=p["r"], name=to, prop=p, actor=None)
        raise SystemExit(f"aksi '{who or '?'}': '{to}' tidak ada. Tokoh: {', '.join(self.actors) or '-'}; benda: {', '.join(self.props) or '-'} "
                         "(atau titik [x, z] / [x, y, z])")

    # ---- writing
    def beat(self, a, at, **kv):
        at = round(max(0.0, at), 3)
        for b in a.setdefault("beats", []):
            if abs(b["at"] - at) < 1e-6:
                b.update(kv)
                return
        a["beats"].append(dict(at=at, **kv))

    def busy(self, a, t0, t1):
        a.setdefault("_busy", []).append((round(max(0.0, t0), 3), round(t1, 3)))
        self.free_at[a["who"]] = max(self.free_at[a["who"]], t1)

    def look(self, a, t, target):
        x, _ = pos_at(a, t)
        dx = target["x"] - x
        v = 0.0 if abs(dx) < 0.25 else clamp(dx / 1.0, -1, 1) * 0.9
        self.beat(a, t, look=round(v, 2))
        return v

    def walk(self, a, t0, goal, run=False):
        """walk to goal (x, z) starting at t0; returns the arrival time"""
        x, z = pos_at(a, t0)
        run = run or self.running
        t_end = t0 + math.hypot(goal[0] - x, goal[1] - z) / (1.4 if run else SPEED)
        for o in self.actors.values():       # do not stand inside somebody else
            if o is a:
                continue
            ox, oz = pos_at(o, t_end)
            if abs(goal[0] - ox) < 0.5 and abs(goal[1] - oz) < 0.3:
                goal = (ox + (0.55 if goal[0] >= ox else -0.55), goal[1])
        d = math.hypot(goal[0] - x, goal[1] - z)
        if d < 0.05:
            return t0
        t1 = t0 + d / (1.4 if run else SPEED)
        a.setdefault("walks", list(walks_of(a))).append(dict({"from": [x, z], "to": [goal[0], goal[1]], "t": [t0, t1]}, **({"run": True} if run else {})))
        a.pop("walk", None)
        return t1

    def stand_up(self, a, t):
        if self.sitting[a["who"]]:
            self.beat(a, t, sit=False)
            y = lift_at(a, t)
            a.setdefault("_lift", []).append((t, t + 0.3, y, 0.0))
            self.sitting[a["who"]] = False
            return t + 0.3
        return t

    def approach(self, a, t, target, stand):
        """walk until `stand` metres from the target (on the side the actor comes from); returns the arrival time"""
        t = self.stand_up(a, max(t, self.free_at[a["who"]]))
        x, z = pos_at(a, t)
        dx, dz = target["x"] - x, target["z"] - z
        d = math.hypot(dx, dz)
        if d <= stand + 0.2:
            return t
        k = (d - stand) / d
        return self.walk(a, t, (x + dx * k, z + dz * k))

    def host(self, tg, t):
        """the thing a target lies on or stands for (a table under a glass), or None"""
        if tg["prop"] is not None and not tg["prop"]["item"]:
            return tg["prop"]
        best = None
        for p in self.props.values():
            if p["item"] or p["top"] <= 0.2:
                continue
            x, y, z, vis, _ = prop_state(p, t)
            if abs(tg["x"] - x) <= p["hw"] + 0.1 and abs(tg["z"] - z) <= p["hd"] + 0.1 and tg["y"] >= y + p["top"] - 0.1:
                best = p
        return best

    def front(self, a, t, tg):
        """where to stand to work on something that lies on a table or crate: in front of it, a hand's reach to the side"""
        h = self.host(tg, t)
        if h is None:
            return None
        x, _ = pos_at(a, t)
        hx, _, hz, _, _ = prop_state(h, t)
        side = 1 if x >= tg["x"] else -1
        return (tg["x"] + side * 0.45, hz + h["hd"] + 0.3)

    def approach_front(self, a, t, tg, stand):
        """approach(), but in front of a table when the target lies on one"""
        t = self.stand_up(a, max(t, self.free_at[a["who"]]))
        goal = self.front(a, t, tg)
        if goal is None:
            return self.approach(a, t, tg, stand)
        return self.walk(a, t, goal)

    def new_item_prop(self, kind, pos, hide=True, name=None):
        self.n += 1
        d = dict(name=name or f"_{kind}{self.n}", kind=kind, x=pos[0], y=pos[1], z=pos[2], hide=hide)
        p = make_prop(d, self.props)
        self.props[p["name"]] = p
        return p


def _need(b, key, act):
    if b.get(key) is None:
        raise SystemExit(f"aksi '{act}' perlu \"{key}\": {b}")
    return b[key]


def do_jalan(c, a, b):
    t = b["at"]
    tg = c.resolve(_need(b, "to", "jalan"), t, a["who"])
    stand = float(b.get("jarak", 0.0 if tg["prop"] is None and tg["actor"] is None else tg["r"] + 0.3))
    c.running = bool(b.get("lari"))
    try:
        ta = c.approach(a, t, tg, stand)
    finally:
        c.running = False
    c.look(a, ta, tg)
    c.busy(a, t, ta)


def do_lihat(c, a, b):
    t = max(b["at"], c.free_at[a["who"]])
    tg = c.resolve(_need(b, "to", "lihat"), t, a["who"])
    c.look(a, t, tg)
    gy = c.ground(a, t) + c.height(a) * 0.9
    if tg["top"] > gy + 0.5:
        c.beat(a, t, head="dongak")
        c.beat(a, t + 1.4, head="none")
    elif tg["top"] < gy - 1.1:
        c.beat(a, t, head="tunduk")
        c.beat(a, t + 1.4, head="none")


def do_tunjuk(c, a, b):
    t0 = max(b["at"], c.free_at[a["who"]])
    tg = c.resolve(_need(b, "to", "tunjuk"), t0, a["who"])
    dur = float(b.get("dur", 1.5))
    c.look(a, max(0.0, t0 - 0.3), tg)
    c.beat(a, max(0.0, t0 - 0.3), pose="tunjuk")
    c.beat(a, t0 + dur, pose=a.get("pose", "santai"))
    c.busy(a, t0 - 0.3, t0 + dur + 0.1)


def _reach(c, a, t, tg, hold=0.8):
    """face the thing and reach for it so that the arm is out at t"""
    c.look(a, max(0.0, t - 0.3), tg)
    c.beat(a, max(0.0, t - 0.3), pose="sodor")
    c.beat(a, t + hold, pose=a.get("pose", "santai"))


def do_ambil(c, a, b):
    t = b["at"]
    tg = c.resolve(_need(b, "to", "ambil"), t, a["who"])
    p = tg["prop"]
    if p is None or not p["item"]:
        raise SystemExit(f"aksi 'ambil' ({a['who']}): '{b['to']}' bukan benda kecil. Yang bisa diambil: {', '.join(n for n, v in c.props.items() if v['item']) or '-'}")
    ta = c.approach_front(a, t, tg, 0.5)
    hand = "itemL" if c.held(a, ta)[0] else "item"
    if c.held(a, ta)[1] and hand == "itemL":
        raise SystemExit(f"aksi 'ambil' ({a['who']}, t={ta:.1f}): kedua tangan sudah penuh (taruh atau beri dulu)")
    tg = c.resolve(b["to"], ta, a["who"])
    _reach(c, a, ta + 0.3, tg)
    tgrab = ta + 0.4
    c.beat(a, tgrab, **{hand: p["kind"]})
    c.mark(ta, "insert", ((tg["x"] + pos_at(a, ta)[0]) / 2, tg["y"] + 0.35, tg["z"]), max(2.6, (abs(tg["x"] - pos_at(a, ta)[0]) + 0.9) * 1.78))
    p["events"].append((tgrab, False))
    c.busy(a, t, tgrab + 0.8)


def do_taruh(c, a, b):
    t = b["at"]
    item, itemL = c.held(a, t)
    hand = "item" if item else "itemL"
    kind = item or itemL
    if not kind:
        raise SystemExit(f"aksi 'taruh' ({a['who']}, t={t:.1f}): tokoh tidak memegang apa pun")
    to = b.get("to")
    tg = c.resolve(to, t, a["who"]) if to is not None else None
    if tg is None:
        x, z = pos_at(a, t)
        tg = dict(x=x + 0.5, y=0.0, z=z + 0.1, top=0.0, r=0.0, prop=None, actor=None)
    stand = 0.5 if tg["prop"] is not None and tg["prop"]["top"] > 0 else max(0.35, tg["r"] * 0.5)
    ta = c.approach_front(a, t, tg, min(stand + (tg["r"] if tg["prop"] else 0.0), 1.1))
    tg = c.resolve(to, ta, a["who"]) if to is not None else tg
    _reach(c, a, ta + 0.3, tg)
    tp = ta + 0.4
    c.mark(ta, "insert", ((tg["x"] + pos_at(a, ta)[0]) / 2, (tg["top"] if tg["prop"] else tg["y"]) + 0.35, tg["z"]), max(2.6, (abs(tg["x"] - pos_at(a, ta)[0]) + 0.9) * 1.78))
    c.beat(a, tp, **{hand: None})
    off = float(b.get("dx", 0.0))
    p = c.new_item_prop(kind, (tg["x"] + off, tg["top"] if tg["prop"] else tg["y"], tg["z"]), hide=True, name=b.get("as"))
    p["events"].append((tp, True))
    c.busy(a, t, tp + 0.8)


def _flight(c, kind, t0, t1, frm, to, arc, spin=0.0, stay=True):
    p = c.new_item_prop(kind, frm)
    p["events"].append((t0, True))
    if not stay:
        p["events"].append((t1, False))
    p["segs"].append(dict(t0=t0, t1=t1, frm=tuple(frm), to=tuple(to), arc=arc, spin=spin))
    return p


def do_beri(c, a, b):
    t = b["at"]
    B = c.actors.get(b.get("to"))
    if B is None:
        raise SystemExit(f"aksi 'beri' ({a['who']}): \"to\" harus tokoh ({', '.join(c.actors)})")
    kind = b.get("item")
    item, itemL = c.held(a, t)
    hand = "item" if item else "itemL"
    kind = kind or item or itemL
    if not kind:
        raise SystemExit(f"aksi 'beri' ({a['who']}, t={t:.1f}): tidak memegang apa pun")
    ta = c.approach(a, t, c.resolve(B["who"], t), 0.9)
    ta = max(ta, c.free_at[B["who"]]) if c.free_at[B["who"]] <= ta + 1.0 else ta
    tgB = c.resolve(B["who"], ta)
    tgA = c.resolve(a["who"], ta)
    c.look(a, max(0.0, ta - 0.3), tgB)
    c.look(B, max(0.0, ta - 0.2), tgA)
    c.beat(a, max(0.0, ta - 0.3), pose="sodor")
    c.beat(B, ta, pose="sodor")
    tf0, tf1 = ta + 0.35, ta + 0.35 + float(b.get("dur", 0.45))
    handB = "itemL" if c.held(B, tf1)[0] else "item"
    c.mark(ta, "frame", ((tgA["x"] + tgB["x"]) / 2, 0.95, (tgA["z"] + tgB["z"]) / 2), max(2.8, (abs(tgA["x"] - tgB["x"]) + 1.0) * 1.78))
    c.beat(a, tf0, **{hand: None})
    _flight(c, kind, tf0, tf1, c.hand(a, tf0, tgB["x"]), c.hand(B, tf1, tgA["x"]), 0.12, stay=False)
    c.beat(B, tf1, **{handB: kind})
    c.beat(a, tf1 + 0.3, pose=a.get("pose", "santai"))
    c.beat(B, tf1 + 0.3, pose=B.get("pose", "santai"))
    c.busy(a, t, tf1 + 0.4)
    c.busy(B, ta - 0.1, tf1 + 0.4)


def do_lempar(c, a, b):
    t = b["at"]
    item, itemL = c.held(a, t)
    hand = "item" if item else "itemL"
    kind = item or itemL
    if not kind:
        raise SystemExit(f"aksi 'lempar' ({a['who']}, t={t:.1f}): tidak memegang apa pun")
    tg = c.resolve(_need(b, "to", "lempar"), t, a["who"])
    t = max(t, c.free_at[a["who"]])
    c.look(a, max(0.0, t - 0.3), tg)
    c.beat(a, max(0.0, t - 0.3), pose="angkat")
    tf0 = t + 0.25
    c.mark(t, "frame", ((pos_at(a, t)[0] + tg["x"]) / 2, 1.1, tg["z"]), max(3.4, (abs(pos_at(a, t)[0] - tg["x"]) + 1.0) * 1.78))
    d = math.hypot(tg["x"] - pos_at(a, t)[0], tg["z"] - pos_at(a, t)[1])
    dur = max(0.4, 0.3 + d * 0.16)
    tf1 = tf0 + dur
    c.beat(a, tf0, **{hand: None})
    c.beat(a, tf0 + 0.3, pose=a.get("pose", "santai"))
    start = c.hand(a, tf0, tg["x"])
    if tg["actor"] is not None:
        B = tg["actor"]
        end = c.hand(B, tf1, start[0])
        _flight(c, kind, tf0, tf1, start, end, 0.45 + 0.1 * d, spin=540.0, stay=False)
        handB = "itemL" if c.held(B, tf1)[0] else "item"
        c.beat(B, tf1 - 0.25, pose="angkat")
        c.beat(B, tf1, **{handB: kind})
        c.beat(B, tf1 + 0.4, pose=B.get("pose", "santai"))
        c.busy(B, tf1 - 0.3, tf1 + 0.5)
    else:
        end = (tg["x"], tg["top"] if tg["prop"] else tg["y"], tg["z"])
        _flight(c, kind, tf0, tf1, start, end, 0.45 + 0.1 * d, spin=540.0, stay=True)
    c.busy(a, t - 0.3, tf0 + 0.4)


def do_duduk(c, a, b):
    t = b["at"]
    tg = c.resolve(_need(b, "to", "duduk"), t, a["who"])
    p = tg["prop"]
    if p is None or not p["seat"]:
        seats = ", ".join(n for n, v in c.props.items() if v["seat"]) or "-"
        raise SystemExit(f"aksi 'duduk' ({a['who']}): '{b['to']}' tidak bisa diduduki. Yang bisa: {seats}")
    t = c.stand_up(a, max(t, c.free_at[a["who"]]))
    goal = (tg["x"] + float(b.get("dx", 0.0)), tg["z"] + p["hd"] + float(b.get("front", 0.12)))
    ta = c.walk(a, t, goal)
    c.mark(ta - 0.3, "frame", (tg["x"], 0.7, tg["z"]), 2.8)
    c.beat(a, ta, sit=True, look=float(b.get("look", 0.0)))
    a.setdefault("_lift", []).append((ta, ta + 0.3, 0.0, max(0.0, tg["top"] - SEAT_DROP)))
    c.sitting[a["who"]] = True
    c.busy(a, t, ta + 0.4)


def do_berdiri(c, a, b):
    t = max(b["at"], c.free_at[a["who"]])
    c.busy(a, t, c.stand_up(a, t))


def do_dorong(c, a, b):
    t = b["at"]
    tg = c.resolve(_need(b, "to", "dorong"), t, a["who"])
    p = tg["prop"]
    if p is None or p["anchor"] or p["item"]:
        raise SystemExit(f"aksi 'dorong' ({a['who']}): '{b['to']}' harus benda besar dari \"props\" (bukan benda set atau benda kecil)")
    dx, dz = float(b.get("dx", 0.0)), float(b.get("dz", 0.0))
    d = math.hypot(dx, dz)
    if d < 0.05:
        raise SystemExit("aksi 'dorong' perlu dx atau dz (jarak dorong, meter)")
    ux, uz = dx / d, dz / d
    stand = p["r"] + 0.25
    goal = (tg["x"] - ux * stand, tg["z"] - uz * stand)
    t = c.stand_up(a, max(t, c.free_at[a["who"]]))
    ta = c.walk(a, t, goal)
    dur = float(b.get("dur", d / 0.6))
    c.beat(a, ta - 0.3, pose="dorong", body="condong", look=round(0.9 * (1 if ux >= 0 else -1), 2))
    tx, ty, tz, _, _ = prop_state(p, ta)
    c.mark(ta - 0.2, "frame", (tx + dx / 2 - ux * 0.3, 0.6, tz + dz / 2), max(3.4, (abs(dx) + 1.8) * 1.78))
    p["segs"].append(dict(t0=ta, t1=ta + dur, frm=(tx, ty, tz), to=(tx + dx, ty, tz + dz), arc=0.0, spin=0.0))
    a.setdefault("walks", list(walks_of(a))).append({"from": [goal[0], goal[1]], "to": [goal[0] + dx, goal[1] + dz], "t": [ta, ta + dur], "push": True})
    a.pop("walk", None)
    c.beat(a, ta + dur, pose=a.get("pose", "santai"), body="none")
    c.busy(a, t, ta + dur + 0.2)


def do_naik(c, a, b):
    """climb onto a big thing and stand on it (arms over the edge, legs lifted)"""
    t = b["at"]
    tg = c.resolve(_need(b, "to", "naik"), t, a["who"])
    p = tg["prop"]
    if p is None or p["item"] or p["top"] < 0.1:
        raise SystemExit(f"aksi 'naik' ({a['who']}): '{b['to']}' harus benda besar. Yang bisa: {', '.join(n for n, v in c.props.items() if not v['item'] and v['top'] >= 0.1) or '-'}")
    ta = c.approach_front(a, t, tg, 0.5)
    dur = float(b.get("dur", 0.6 + tg["top"] * 0.9))
    c.look(a, ta, tg)
    c.beat(a, ta, body="panjat", pose="santai")
    a.setdefault("_lift", []).append((ta, ta + dur, lift_at(a, ta), tg["top"]))
    x, z = pos_at(a, ta + dur)
    t1 = c.walk(a, ta + dur - 0.15, (tg["x"] + (0.0 if p["hw"] < 0.3 else 0.25 * (1 if x >= tg["x"] else -1)), tg["z"] + p["hd"] * 0.4))
    c.beat(a, ta + dur, body="none", pose=b.get("pose", "santai"))
    c.mark(ta, "frame", (tg["x"], tg["top"] / 2 + 0.4, tg["z"]), max(3.4, tg["top"] * 3 + 2.0))
    c.busy(a, t, max(t1, ta + dur) + 0.2)


def do_turun(c, a, b):
    """climb down to the ground in front of what the actor stands on"""
    t = max(b["at"], c.free_at[a["who"]])
    y = lift_at(a, t)
    if y < 0.05:
        return
    x, z = pos_at(a, t)
    dur = float(b.get("dur", 0.4 + y * 0.5))
    t1 = c.walk(a, t, (x + float(b.get("dx", 0.5)), z + 0.2))
    a.setdefault("_lift", []).append((t, t + dur, y, 0.0))
    c.beat(a, t, body="panjat")
    c.beat(a, t + dur, body="none")
    c.busy(a, t, max(t1, t + dur) + 0.1)


DO = dict(naik=do_naik, turun=do_turun, jalan=do_jalan, lihat=do_lihat, tunjuk=do_tunjuk, ambil=do_ambil, taruh=do_taruh, beri=do_beri, lempar=do_lempar,
          duduk=do_duduk, berdiri=do_berdiri, dorong=do_dorong)
BASE_DO = tuple(DO)


# ---------------------------------------------------------------- new actions: macros (json) and plugin (python)
# A macro is a list of steps made from what already exists. In story.json ("aksi": {...}), video/aksi.json or blender/aksi_std.json:
#   "minum": {"default": {"tahan": 1.4}, "langkah": [
#       {"do": "ambil", "to": "$to", "jika": "to"},                       nested action (any `do`, built in or new); skipped when `to` is not given
#       {"sesudah": true, "pose": "angkat", "head": "dongak", "tahan": "$tahan"},   a beat; `sesudah` waits until the actor is free, `tahan` keeps it busy
#       {"dt": 0.3, "who": "$to", "look_ke": "$who", "serentak": true} ] }   `dt` offset from the call (or from the previous step with `serentak`), `who` another actor, `look_ke` turn toward something
# $name is replaced by the field of the same name in the calling beat ({"at": 3, "do": "minum", "to": "gelas1", "tahan": 2}); $who = the actor.
# A plugin video/aksi.py adds Python actions (AKSI = {"tendang": fn(c, a, b)}), 3D things (BENDA) and hand-prop names (ALIAS).
CUSTOM = {"pose": {}, "body": {}}      # poses and body moves defined by blender/pose_std.json, video/pose.json and the story ("pose_baru", "gerak_baru")
ARM_KINDS = ("hang", "hip", "up", "point", "wave", "hold", "offer", "think", "cross", "shock", "pray", "shrug", "clap", "salute", "facepalm", "face", "scratch", "fist", "thumb", "run")
POSES = ("santai", "pinggul", "angkat", "kaget", "sembah", "silang", "terbuka", "tunjuk", "pegang", "sodor", "lambai", "pikir", "hormat", "kepal", "jempol")
HEADS = ("none", "angguk", "geleng", "miring", "dongak", "tunduk", "putar", "sentak", "celingak")
BODIES = ("none", "diam", "bungkuk", "jongkok", "joget", "gemetar", "condong", "mundur", "lemas", "bangga", "tepuk", "tertawa", "menangis", "hormat", "angkat_bahu",
          "tepuk_jidat", "silang", "garuk", "meringkuk")
BODY_NUM = ("drop", "squat", "pitch", "air", "headDy", "lean", "dx", "headTilt", "headDx")


def check_arm(where, a):
    if isinstance(a, str):
        if a not in ARM_KINDS:
            raise SystemExit(f"{where}: lengan '{a}' tidak dikenal. Bawaan: {', '.join(ARM_KINDS)}; atau {{\"titik\": [siku, tangan], ...}}")
        return
    if not isinstance(a, dict) or not isinstance(a.get("titik"), list) or len(a["titik"]) != 2:
        raise SystemExit(f"{where}: lengan harus berisi \"titik\": [siku, tangan] (dua titik)")
    for P in a["titik"]:
        if not isinstance(P, dict) or not any(k in P for k in ("x", "y", "kepala", "badan")):
            raise SystemExit(f"{where}: titik {P} harus punya x/y (dari bahu), \"kepala\": [fx, fy] atau \"badan\": [fx, fy]")
        bad = [k for k in P if k not in ("x", "y", "kepala", "badan", "osc")]
        if bad:
            raise SystemExit(f"{where}: titik punya kunci tak dikenal {bad} (boleh: x y kepala badan osc)")
    bad = [k for k in a if k not in ("titik", "lapis", "jari", "kepal", "telapak", "jempol", "sebar")]
    if bad:
        raise SystemExit(f"{where}: lengan punya kunci tak dikenal {bad} (boleh: titik lapis jari kepal telapak jempol sebar)")


def check_arms(where, d):
    got = [k for k in ("dua", "sisi", "lawan") if k in d]
    if not got:
        raise SystemExit(f"{where}: perlu \"dua\", \"sisi\" atau \"lawan\" (lengan di kedua sisi / sisi yang dihadapi / sisi lain)")
    for k in got:
        check_arm(f"{where}.{k}", d[k])


def check_custom(kind, name, d):
    where = f"{'pose_baru' if kind == 'pose' else 'gerak_baru'}.{name}"
    if kind == "pose":
        if name in POSES:
            raise SystemExit(f"{where}: nama itu sudah dipakai pose bawaan")
        check_arms(where, d)
        return
    if name in BODIES:
        raise SystemExit(f"{where}: nama itu sudah dipakai gerak badan bawaan")
    bad = [k for k in d if k not in BODY_NUM + ("osc", "naik", "lengan")]
    if bad:
        raise SystemExit(f"{where}: kunci tak dikenal {bad} (boleh: {', '.join(BODY_NUM)}, osc, naik, lengan)")
    for k, v in d.get("osc", {}).items():
        if k not in BODY_NUM or not isinstance(v, list) or len(v) < 2:
            raise SystemExit(f"{where}.osc.{k}: bentuknya [amplitudo, hertz, fase] dengan kunci dari {', '.join(BODY_NUM)}")
    if "lengan" in d:
        check_arms(where + ".lengan", d["lengan"])


def known_poses():
    return POSES + tuple(CUSTOM["pose"])


def check_names(spec):
    """pose, head and body names of every beat exist (a typo stops here, not after twenty minutes of rendering)"""
    for a in spec.get("actors", []):
        for src in [a] + a.get("beats", []):
            for key, ok in (("pose", known_poses()), ("head", HEADS), ("body", BODIES + tuple(CUSTOM["body"]))):
                v = src.get(key)
                if v is not None and v not in ok:
                    raise SystemExit(f"{a['who']}: {key} '{v}' tidak dikenal. Yang ada: {', '.join(ok)}. Yang baru: pose_baru / gerak_baru (docs/aksi-baru.md)")


LIB = {}
_loaded = {}
BEAT_KEYS = ("expr", "pose", "head", "body", "look", "item", "itemL", "sit", "jump", "fall", "tilt", "xray", "ghost")


def _read(path):
    if os.path.exists(path):
        try:
            return json.load(open(path, encoding="utf-8"))
        except ValueError as e:
            raise SystemExit(f"{path}: JSON rusak ({e})")
    return {}


def load_library(story=None, spec_macros=None):
    """built-in macros, poses and body moves, then the video's own, then the story's; and the video's Python plugin"""
    story = story or {}
    video = os.environ.get("VIDEO", "video")
    key = (video, json.dumps([story.get("aksi"), story.get("pose_baru"), story.get("gerak_baru"), spec_macros], sort_keys=True))
    if _loaded.get("key") == key:
        return
    _loaded["key"] = key
    here = os.path.dirname(os.path.abspath(__file__))
    LIB.clear()
    LIB.update(_read(os.path.join(here, "aksi_std.json")))
    LIB.update(_read(os.path.join(video, "aksi.json")))
    LIB.update(story.get("aksi") or {})
    LIB.update(spec_macros or {})
    CUSTOM["pose"].clear()
    CUSTOM["body"].clear()
    for src in (_read(os.path.join(here, "pose_std.json")), _read(os.path.join(video, "pose.json")),
                {"pose": story.get("pose_baru") or {}, "body": story.get("gerak_baru") or {}}):
        for kind in ("pose", "body"):
            for name, d in (src.get(kind) or {}).items():
                if not name.startswith("_"):
                    check_custom(kind, name, d)
                    CUSTOM[kind][name] = d
    for k in [k for k in DO if k not in BASE_DO]:
        del DO[k]
    path = os.path.join(video, "aksi.py")
    if os.path.exists(path):
        import importlib.util
        spec = importlib.util.spec_from_file_location("aksi_video", path)
        mod = importlib.util.module_from_spec(spec)
        sys.path.insert(0, here)
        try:
            spec.loader.exec_module(mod)
        finally:
            sys.path.pop(0)
        DO.update(getattr(mod, "AKSI", {}))
        ALIAS.update(getattr(mod, "ALIAS", {}))
        for kind, d in getattr(mod, "BENDA", {}).items():
            KINDS[kind] = {k: d[k] for k in ("top", "r", "hw", "hd", "seat")}
            if "build" in d:
                BUILD[kind] = d["build"]


def known():
    return sorted(k for k in set(DO) | set(LIB) if not k.startswith("_"))


def _subst(v, params, where):
    if isinstance(v, str) and v.startswith("$"):
        if v[1:] not in params:
            raise SystemExit(f"aksi '{where}': parameter {v} tidak diberikan (tulis \"{v[1:]}\": ... pada beat pemanggil atau di \"default\")")
        return params[v[1:]]
    if isinstance(v, dict):
        return {k: _subst(x, params, where) for k, x in v.items()}
    if isinstance(v, list):
        return [_subst(x, params, where) for x in v]
    return v


def run(c, a, b, depth=0):
    """carry out one `do` beat: a built-in or plugin action, or a macro"""
    name = b["do"]
    if depth > 6:
        raise SystemExit(f"aksi '{name}': makro memanggil dirinya sendiri terlalu dalam")
    if name in DO:
        return DO[name](c, a, b)
    if name not in LIB:
        raise SystemExit(f"aksi '{name}' ({a['who']}) belum ada. Yang ada: {', '.join(known())}. "
                         "Aksi baru: tulis makro di \"aksi\" (story.json) dari aksi yang ada, atau fungsi Python di video/aksi.py (lihat docs/aksi-baru.md)")
    macro = LIB[name]
    params = dict(macro.get("default", {}))
    params.update({k: v for k, v in b.items() if k not in ("at", "do")})
    params["who"] = a["who"]
    first_end, last_t = None, b["at"]
    for st in macro.get("langkah", []):
        st = dict(st)
        cond = st.pop("jika", None)
        if cond and params.get(cond) is None:
            continue
        st = _subst(st, params, name)
        who = st.pop("who", a["who"])
        if who not in c.actors:
            raise SystemExit(f"aksi '{name}': tokoh '{who}' tidak ada ({', '.join(c.actors)})")
        t = (last_t if st.pop("serentak", False) else b["at"]) + float(st.pop("dt", 0.0))
        after = st.pop("sesudah", False)
        if after:                                    # true: wait for this actor; a list of names: wait for all of them
            t = max([t, c.free_at[who]] + [c.free_at[n] for n in (after if isinstance(after, list) else []) if n in c.free_at])
        tahan = float(st.pop("tahan", 0.0))
        last_t = t
        actor = c.actors[who]
        if "do" in st:
            run(c, actor, dict(st, at=t), depth + 1)
            if first_end is None:
                first_end = c.free_at[a["who"]]
            continue
        look_ke = st.pop("look_ke", None)
        if look_ke is not None:
            c.look(actor, t, c.resolve(look_ke, t, who))
        bad = [k for k in st if k not in BEAT_KEYS]
        if bad:
            raise SystemExit(f"aksi '{name}': langkah punya kunci tak dikenal {bad} (boleh: do, dt, who, sesudah, tahan, jika, look_ke, {', '.join(BEAT_KEYS)})")
        if st:
            c.beat(actor, t, **st)
        if tahan:
            c.busy(actor, t, t + tahan)
    to = params.get("to")
    if macro.get("kamera") == "dua" and to in c.actors:      # "kamera": "dua" -> the auto camera frames both actors when it starts
        t = max((first_end if first_end is not None else b["at"]) - 0.1, b["at"])
        A, B = c.resolve(a["who"], t), c.resolve(to, t)
        c.mark(t, "frame", ((A["x"] + B["x"]) / 2, 0.95, (A["z"] + B["z"]) / 2), max(2.8, (abs(A["x"] - B["x"]) + 1.0) * 1.78))


def expand_shot(spec, cast, dur, anchors, story=None):
    """turn the `do` beats of a shot into ordinary beats, walks, lifts and prop movements; spec["_props"] = what to draw"""
    if spec.get("_props") is not None:
        return
    load_library(story, spec.get("aksi"))
    ctx = Ctx(spec, cast, dur, anchors)
    todo = []
    for a in spec.get("actors", []):
        keep = []
        for b in a.get("beats", []):
            if "do" in b:
                todo.append((b["at"], a, b))
            else:
                keep.append(b)
        a["beats"] = keep
    for _, a, b in sorted(todo, key=lambda e: e[0]):
        spec.setdefault("_qa", []).append((round(b["at"], 2), a["who"], b["do"]))
        run(ctx, a, b)
    for a in spec.get("actors", []):
        if "beats" in a:
            a["beats"].sort(key=lambda b: b["at"])
    spec["_props"] = [p for p in ctx.props.values() if not p["anchor"]]
    check_names(spec)
    spec["_marks"] = sorted(ctx.marks, key=lambda m: m["at"])
