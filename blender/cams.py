"""Camera library. Plain Python (no bpy), story coordinates: x right, y up, z towards the viewer, metres.

A shot's "cam" is a list of KEYS. Each key names a framing (a preset) and when the lens has landed on it:
  "cam": {"keys": [ {"s": "ws", "who": "a"},
                    {"s": "insert", "at3": [1, 0.8, 0.5], "word": 12},        # lands LEAD s before word 12 of words.json
                    {"s": "reaction", "who": "b", "at": 3.0, "cut": true} ]}   # hard cut at 3.0 s
The old {"from": [...], "to": [...]} still works (one straight move over the whole shot).

A key glides from the previous framing to its own over "dur" seconds (default 1.0, never under 0.5) through "ease",
or cuts (cut: true). After landing the lens creeps in slowly and, unless "still", sways like a hand (tiny, per shot).
Rack focus: "rack": [{"to": {"who": "b"}, "word": 12}] on the shot, or "focus": {...} on a key (lands with the key).
"""
import math
import random

CREEPS = {"frame", "ews", "ws", "ms", "mcu", "cu", "insert", "low", "action", "track"}   # framings that hold still and so creep
LEAD = 0.33        # seconds between landing and the word
MOVE = 1.0         # default glide
MIN_MOVE = 0.5     # a glide shorter than this looks like a jump
CREEP = 0.045      # push per second while holding (0.15 % per frame at 30 fps)
CREEP_MAX = 0.12
ASPECT = 1080 / 1920
SIZES = dict(ews=9.0, ws=4.4, ms=2.4, mcu=1.3, cu=0.75, insert=0.9)   # metres of height that fit the frame
STEP = 1.6         # one size step (ws -> ms) is at least this ratio of visible height
PART_Y = dict(feet=0.0, body=1.0, chest=1.3, head=1.55)
BUILD_HEAD = {"adult": 666, "stout": 653, "kid": 494}
UNIT = 0.00245
ABOVE = dict(ews=0.9, ws=0.5, ms=0.3, mcu=0.15, cu=0.1, insert=0.25)   # lens height above the look point


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def vsub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def vadd(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def vmul(a, k):
    return (a[0] * k, a[1] * k, a[2] * k)


def vdot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def vcross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def vlen(a):
    return math.sqrt(vdot(a, a))


def vnorm(a):
    n = vlen(a)
    return (a[0] / n, a[1] / n, a[2] / n) if n > 1e-9 else (0.0, 0.0, -1.0)


def lerp(a, b, k):
    return a + (b - a) * k


# ---------------------------------------------------------------- easing
def _bezier(x1, y1, x2, y2):
    def f(k):
        lo, hi = 0.0, 1.0
        for _ in range(28):
            m = (lo + hi) / 2
            x = 3 * (1 - m) ** 2 * m * x1 + 3 * (1 - m) * m * m * x2 + m ** 3
            lo, hi = (m, hi) if x < k else (lo, m)
        m = (lo + hi) / 2
        return 3 * (1 - m) ** 2 * m * y1 + 3 * (1 - m) * m * m * y2 + m ** 3
    return f


EASES = {
    "smooth": lambda k: k * k * k * (k * (6 * k - 15) + 10),       # smootherstep: soft start, soft landing
    "linear": lambda k: k,
    "in": lambda k: k ** 3,
    "out": lambda k: 1 - (1 - k) ** 3,
    "inout": lambda k: 4 * k ** 3 if k < 0.5 else 1 - (-2 * k + 2) ** 3 / 2,
}


def ease_fn(spec):
    if isinstance(spec, (list, tuple)) and len(spec) == 4:
        return _bezier(*spec)
    if spec is None:
        spec = "smooth"
    if spec not in EASES:
        raise SystemExit(f"unknown ease '{spec}': {', '.join(EASES)} or a bezier [x1, y1, x2, y2]")
    return EASES[spec]


# ---------------------------------------------------------------- a framing
class Cam:
    __slots__ = ("pos", "look", "fov", "roll")

    def __init__(self, pos, look, fov=40.0, roll=0.0):
        self.pos, self.look, self.fov, self.roll = tuple(map(float, pos)), tuple(map(float, look)), float(fov), float(roll)

    def forward(self):
        return vnorm(vsub(self.look, self.pos))

    def basis(self):
        f = self.forward()
        r = vnorm(vcross(f, (0.0, 1.0, 0.0)))
        return f, r, vcross(r, f)

    def visible(self):
        """metres of height that fit the frame at the look point"""
        return 2 * max(0.05, vlen(vsub(self.look, self.pos))) * math.tan(math.radians(self.fov) / 2)

    def yaw(self):
        f = self.forward()
        return math.degrees(math.atan2(f[0], -f[2]))

    def depth(self, p):
        return max(0.05, vdot(vsub(p, self.pos), self.forward()))

    def screen(self, p):
        """(x, y) in -1..1 (right, up) and the depth of a world point"""
        f, r, u = self.basis()
        rel = vsub(p, self.pos)
        d = max(0.05, vdot(rel, f))
        h = math.tan(math.radians(self.fov) / 2)
        return vdot(rel, r) / (d * h * ASPECT), vdot(rel, u) / (d * h), d

    def shifted(self, d):
        return Cam(vadd(self.pos, d), vadd(self.look, d), self.fov, self.roll)


def mix(a, b, k):
    return Cam([lerp(x, y, k) for x, y in zip(a.pos, b.pos)], [lerp(x, y, k) for x, y in zip(a.look, b.look)], lerp(a.fov, b.fov, k), lerp(a.roll, b.roll, k))


# ---------------------------------------------------------------- presets
PRESETS = {}


def preset(*names, still=False):
    def deco(fn):
        for n in names:
            PRESETS[n] = (fn, still)
        return fn
    return deco


def point(ctx, p, t, part=None):
    if p.get("at3") is not None:
        b = tuple(p["at3"])
    elif p.get("who"):
        b = ctx.where(p["who"], t, part or p.get("part") or "body")
    else:
        raise SystemExit(f"camera '{p.get('s')}' needs \"who\" or \"at3\"")
    return (b[0] + p.get("dx", 0.0), b[1] + p.get("up", 0.0), b[2] + p.get("dz", 0.0))


def where_or_xyz(ctx, v, t, part="chest"):
    """a point as [x, y, z], an actor's name or {"who"|"at3": ...}"""
    if isinstance(v, str):
        return ctx.where(v, t, part)
    if isinstance(v, dict):
        return point(ctx, dict(v, s="look"), t, part)
    return tuple(v)


def size_of(size):
    if isinstance(size, str):
        if size not in SIZES:
            raise SystemExit(f"unknown size '{size}': {', '.join(SIZES)} or metres of visible height")
        return SIZES[size]
    return float(size)


def part_for(size):
    return {"ews": "body", "ws": "body", "ms": "chest", "mcu": "head", "cu": "head", "insert": "chest"}.get(size, "chest") if isinstance(size, str) else "chest"


def _frame(ctx, p, t, u, size, az, fov, h=None, part=None, vh=None):
    c = point(ctx, p, t - p.get("lag", 0.0) if p.get("who") else t, part or part_for(size))
    vh = vh if vh is not None else size_of(size)
    d = vh / (2 * math.tan(math.radians(fov) / 2)) * (1 - p.get("push", 0.0) * u)
    a = math.radians(az)
    if h is None:
        h = c[1] + ABOVE.get(size, 0.3) if isinstance(size, str) else c[1] + 0.3
    return Cam((c[0] + d * math.sin(a), h, c[2] + d * math.cos(a)), c, fov, math.radians(p.get("roll", 0.0)))


@preset("frame", "ews", "ws", "ms", "mcu", "cu")
def frame(ctx, p, t, u):
    size = p.get("size", p["s"] if p["s"] in SIZES else "ms")
    return _frame(ctx, p, t, u, size, p.get("az", 0.0), p.get("fov", 40.0), p.get("h"), p.get("part"))


@preset("track")
def track(ctx, p, t, u):
    """follow a mover: the lens trails the actor by "lag" seconds, so it eases after it"""
    q = dict(p, lag=p.get("lag", 0.1))
    size = q.get("size", "ms")
    return _frame(ctx, q, t, u, size, q.get("az", 0.0), q.get("fov", 40.0), q.get("h"), q.get("part"))


@preset("establish")
def establish(ctx, p, t, u):
    return _frame(ctx, dict(p, push=p.get("push", 0.06)), t, u, p.get("size", "ws"), p.get("az", 40.0), p.get("fov", 44.0), p.get("h", 1.5), p.get("part", "body"))


@preset("insert")
def insert(ctx, p, t, u):
    return _frame(ctx, p, t, u, p.get("size", "insert"), p.get("az", 25.0), p.get("fov", 36.0), p.get("h"), p.get("part", "chest"))


@preset("reaction", still=True)
def reaction(ctx, p, t, u):
    return _frame(ctx, p, t, u, p.get("size", "mcu"), p.get("az", 8.0), p.get("fov", 34.0), p.get("h"), p.get("part", "head"))


@preset("closeup")
def closeup(ctx, p, t, u):
    return _frame(ctx, dict(p, push=p.get("push", 0.05)), t, u, p.get("size", "cu"), p.get("az", 20.0), p.get("fov", 28.0), p.get("h"), p.get("part", "head"))


@preset("low")
def low(ctx, p, t, u):
    """worm's eye: the lens at knee height looks up and the figure towers"""
    return _frame(ctx, p, t, u, p.get("size", "ws"), p.get("az", 15.0), p.get("fov", 52.0), p.get("h", 0.3), p.get("part", "chest"))


@preset("action")
def action(ctx, p, t, u):
    """beside the line who -> to, far enough to hold both in the portrait frame"""
    a, b = ctx.where(p["who"], t, "chest"), ctx.where(p["to"], t, "chest")
    sep = math.hypot(b[0] - a[0], b[2] - a[2])
    mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    vh = max(SIZES["ms"], (sep * 1.5 + 0.9) / ASPECT)
    if p.get("maxvh"):
        vh = min(vh, p["maxvh"])
    fov = p.get("fov", 40.0)
    d = vh / (2 * math.tan(math.radians(fov) / 2))
    nx, nz = -(b[2] - a[2]), (b[0] - a[0])            # a normal of the line, turned to face the viewer
    if nz < 0 or (abs(nz) < 1e-6 and nx < 0):
        nx, nz = -nx, -nz
    side = 1 if p.get("side", 1) >= 0 else -1
    ang = math.atan2(side * nx, side * nz) if sep > 0.05 else 0.0
    ang += math.radians(p.get("tilt", 12.0)) * side
    pos = (mid[0] + d * math.sin(ang), p.get("h", mid[1] + 0.3), mid[2] + d * math.cos(ang))
    return Cam(pos, mid, fov)


@preset("payoff", still=True)
def payoff(ctx, p, t, u):
    """pull back from tight to wide while the horizon rolls a little; use it on the last beat"""
    k = EASES["smooth"](u)
    vh = lerp(size_of(p.get("size", "ms")), size_of(p.get("size1", "ws")), k)
    cam = _frame(ctx, p, t, u, p.get("size", "ms"), p.get("az", 10.0), p.get("fov", 40.0), p.get("h"), p.get("part", "chest"), vh=vh)
    cam.roll = math.radians(p.get("roll", 4.0)) * k
    return cam


@preset("orbit", "mechanism")
def orbit(ctx, p, t, u):
    """circle around a point (use it on objects and rooms; a figure's card turns with the lens)"""
    k = ease_fn(p.get("curve"))(u)
    c = point(ctx, p, t, p.get("part", "chest"))
    fov = lerp(p.get("fov", 40.0), p.get("fov1", p.get("fov", 40.0)), k)
    r0 = p.get("radius") or size_of(p.get("size", "ws")) / (2 * math.tan(math.radians(p.get("fov", 40.0)) / 2))
    r = lerp(r0, p.get("radius1") or r0 * (0.9 if p["s"] == "mechanism" else 1.0), k)
    a0 = p.get("a0", -30.0)
    a = math.radians(lerp(a0, p.get("a1", a0 + p.get("sweep", 60.0)), k))
    h = lerp(p.get("h", c[1] + 0.5), p.get("h1", p.get("h", c[1] + 0.5)), k)
    look = (c[0], c[1] + p.get("lookh", 0.0), c[2])
    roll = math.radians(lerp(p.get("roll", 0.0), p.get("roll1", p.get("roll", 0.0)), k))
    return Cam((c[0] + r * math.sin(a), h, c[2] + r * math.cos(a)), look, fov, roll)


def need_prev(ctx, p, what):
    if ctx.prev is None and not all(k in p for k in what):
        raise SystemExit(f"camera '{p['s']}' as the first key needs {', '.join(what)}")


@preset("move")
def move(ctx, p, t, u):
    """straight truck / boom between absolute points: pos -> pos1, look -> look1, fov -> fov1 (the old from / to)"""
    need_prev(ctx, p, ("pos", "look"))
    k = ease_fn(p.get("curve"))(u)
    pos = tuple(p["pos"]) if "pos" in p else ctx.prev.pos
    look = where_or_xyz(ctx, p["look"], t) if "look" in p else ctx.prev.look
    pos1, look1 = tuple(p.get("pos1", pos)), where_or_xyz(ctx, p.get("look1", p["look"] if "look" in p else look), t)
    fov = p.get("fov", ctx.prev.fov if ctx.prev else 40.0)
    return Cam([lerp(a, b, k) for a, b in zip(pos, pos1)], [lerp(a, b, k) for a, b in zip(look, look1)], lerp(fov, p.get("fov1", fov), k),
               math.radians(lerp(p.get("roll", 0.0), p.get("roll1", p.get("roll", 0.0)), k)))


@preset("pan")
def pan(ctx, p, t, u):
    """lens fixed, the look point turns to a new target (pan / tilt); short and strong it is a whip"""
    need_prev(ctx, p, ("pos", "look", "fov"))
    k = ease_fn(p.get("curve"))(u)
    pos = tuple(p["pos"]) if "pos" in p else ctx.prev.pos
    a = where_or_xyz(ctx, p["look"], t) if "look" in p else ctx.prev.look
    b = where_or_xyz(ctx, p["look1"], t)
    return Cam(pos, [lerp(x, y, k) for x, y in zip(a, b)], p.get("fov", ctx.prev.fov if ctx.prev else 40.0), ctx.prev.roll if ctx.prev else 0.0)


@preset("reveal")
def reveal(ctx, p, t, u):
    """pull away from the subject along the line of sight while the fov widens"""
    k = ease_fn(p.get("curve"))(u)
    fov = lerp(p.get("fov", 36.0), p.get("fov1", 46.0), k)
    vh = lerp(size_of(p.get("size", "mcu")), size_of(p.get("size1", "ws")), k)
    return _frame(ctx, p, t, u, p.get("size", "mcu"), p.get("az", 12.0), fov, p.get("h"), p.get("part"), vh=vh)


@preset("crane")
def crane(ctx, p, t, u):
    """the lens rises (dy > 0) or sinks while it keeps looking at the subject"""
    k = ease_fn(p.get("curve"))(u)
    size = p.get("size", "ws")
    cam = _frame(ctx, p, t, u, size, p.get("az", 20.0), p.get("fov", 40.0), p.get("h", ctx.prev.pos[1] if ctx.prev else 1.5), p.get("part"))
    return Cam((cam.pos[0], cam.pos[1] + p.get("dy", 2.5) * k, cam.pos[2]), cam.look, cam.fov)


@preset("dollyzoom")
def dollyzoom(ctx, p, t, u):
    """vertigo: the lens moves, the fov compensates, the subject keeps its size and the background stretches"""
    k = ease_fn(p.get("curve"))(u)
    c = point(ctx, p, t, p.get("part", "chest"))
    vh = size_of(p.get("size", "ms"))
    d = lerp(p.get("d0", 6.0), p.get("d1", 2.2), k)
    fov = math.degrees(2 * math.atan(vh / (2 * d)))
    a = math.radians(p.get("az", 0.0))
    return Cam((c[0] + d * math.sin(a), p.get("h", c[1] + 0.3), c[2] + d * math.cos(a)), c, fov)


@preset("path")
def path(ctx, p, t, u):
    """fly along a spline through "pts" (Catmull-Rom), looking at "look" (a point, an actor or a list "looks")"""
    k = ease_fn(p.get("curve"))(u)
    pts = [tuple(q) for q in p["pts"]]
    if len(pts) < 2:
        raise SystemExit("path needs at least 2 pts")
    seg = k * (len(pts) - 1)
    i = min(len(pts) - 2, int(seg))
    f = seg - i
    q0, q1, q2, q3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
    pos = tuple(0.5 * (2 * q1[j] + (-q0[j] + q2[j]) * f + (2 * q0[j] - 5 * q1[j] + 4 * q2[j] - q3[j]) * f * f + (-q0[j] + 3 * q1[j] - 3 * q2[j] + q3[j]) * f ** 3) for j in range(3))
    looks = p.get("looks")
    if looks:
        a, b = where_or_xyz(ctx, looks[min(len(looks) - 1, i)], t), where_or_xyz(ctx, looks[min(len(looks) - 1, i + 1)], t)
        look = tuple(lerp(x, y, f) for x, y in zip(a, b))
    else:
        look = where_or_xyz(ctx, p["look"], t)
    return Cam(pos, look, lerp(p.get("fov", 40.0), p.get("fov1", p.get("fov", 40.0)), k), math.radians(lerp(p.get("roll", 0.0), p.get("roll1", p.get("roll", 0.0)), k)))


@preset("approach", still=True)
def approach(ctx, p, t, u):
    """planner only: the lens ends "close" metres from a thing, on the line it was looking along (push through)"""
    c = point(ctx, p, t, p.get("part", "chest"))
    d = vnorm(vsub(c, ctx.prev.pos))
    return Cam(vsub(c, vmul(d, p.get("close", 0.25))), c, ctx.prev.fov)


@preset("match")
def match(ctx, p, t, u):
    """planner only: puts "at3" / "who" on the same screen place and size as in the shot before"""
    c = point(ctx, p, t, p.get("part", "chest"))
    x, y, d = p["_ndc"][0], p["_ndc"][1], p["_depth"]
    fov, a = p["_fov"], math.radians(p.get("az", 0.0))
    f = (-math.sin(a), 0.0, -math.cos(a))
    r, up = (math.cos(a), 0.0, -math.sin(a)), (0.0, 1.0, 0.0)
    hh = d * math.tan(math.radians(fov) / 2)
    pos = vsub(vsub(vsub(c, vmul(f, d)), vmul(r, x * hh * ASPECT)), vmul(up, y * hh))
    return Cam(pos, vadd(pos, vmul(f, d)), fov)


def list_presets():
    return ", ".join(sorted(PRESETS))


# ---------------------------------------------------------------- keys
class Key:
    __slots__ = ("p", "fn", "L", "G", "D", "cut", "ease", "still", "creep", "over", "prev", "span", "t1", "focus")


def normalize(cam, dur):
    """the key list of a shot's "cam" (the old from / to becomes one move key)"""
    if isinstance(cam, dict) and "keys" in cam:
        keys = [dict(k) for k in cam["keys"]]
    elif isinstance(cam, dict) and "from" in cam:
        a, b = cam["from"], cam.get("to", cam["from"])
        keys = [dict(s="move", pos=a[:3], look=a[3:6], fov=a[6] if len(a) > 6 else 40, pos1=b[:3], look1=b[3:6], fov1=b[6] if len(b) > 6 else 40,
                     over=dur, creep=False)]
    else:
        raise SystemExit('shot "cam" needs {"keys": [...]} or {"from": [x,y,z, lx,ly,lz, fov], "to": [...]}')
    if not keys:
        raise SystemExit('shot "cam": "keys" is empty')
    return keys


class Camera:
    """the lens of one shot: Camera.at(t) -> Cam at shot time t (seconds)"""

    def __init__(self, keys, ctx, dur, t0, words, seed, handheld=0.0025, label="shot", rack=None):
        self.ctx, self.dur, self.label = ctx, dur, label
        self.keys = []
        for i, spec in enumerate(keys):
            p = dict(spec)
            name = p.get("s")
            if name not in PRESETS:
                raise SystemExit(f"{label}: unknown camera '{name}': {list_presets()}")
            fn, still = PRESETS[name]
            k = Key()
            k.p, k.fn = p, fn
            k.cut = bool(p.get("cut")) and i > 0
            k.D = 0.0 if k.cut else max(MIN_MOVE, float(p.get("dur", MOVE)))
            k.ease = ease_fn(p.get("ease"))
            k.still = bool(p.get("still", still))
            k.creep = bool(p.get("creep", name in CREEPS and not k.still))
            k.over = p.get("over")
            k.focus = p.get("focus")
            if i == 0:
                k.L = k.G = 0.0
            else:
                if "word" in p:
                    if not words or not 0 <= p["word"] < len(words):
                        raise SystemExit(f"{label}: key {i + 1} word {p['word']} is not in words.json ({len(words)} words)")
                    k.L = words[p["word"]]["s"] - LEAD - t0
                elif "at" in p:
                    k.L = float(p["at"])
                else:
                    raise SystemExit(f"{label}: key {i + 1} needs \"at\" (seconds) or \"word\" (index)")
                k.G = k.L if k.cut else k.L - k.D
            self.keys.append(k)
        for i in range(1, len(self.keys)):
            k, q = self.keys[i], self.keys[i - 1]
            if not 0 < k.L <= dur + 1e-6:
                raise SystemExit(f"{label}: key {i + 1} lands at {k.L:.2f} s, outside the shot (0-{dur:.2f} s)")
            if k.G < q.L - 1e-6:
                raise SystemExit(f"{label}: key {i + 1} starts to move at {k.G:.2f} s, before key {i} has landed ({q.L:.2f} s): shorten its \"dur\" or land it later")
        for i, k in enumerate(self.keys):
            k.t1 = self.keys[i + 1].G if i + 1 < len(self.keys) else dur
            k.span = max(0.05, k.t1 - k.L)
            k.prev = None
        self._glide_cache = {}
        self.handheld = handheld
        rng = random.Random(seed)
        self._hh = [[(rng.uniform(1.6, 3.4), rng.uniform(0, 6.283), w) for w in (0.65, 0.35)] for _ in range(2)]
        self.racks = []
        self.focus_events(rack, words, t0)

    # the framing of key i at time t, gliding from the key before it
    def _own(self, i, t):
        k = self.keys[i]
        u = clamp((t - k.L) / (k.over or k.span))
        ctx = self.ctx
        ctx.prev = self._start(i) if i else None
        cam = k.fn(ctx, k.p, t, u)
        if k.creep and t > k.L:
            c = min(CREEP_MAX, (t - k.L) * CREEP)
            cam = Cam(vadd(cam.look, vmul(vsub(cam.pos, cam.look), 1 - c)), cam.look, cam.fov, cam.roll)
        return cam

    def _start(self, i):
        """what the key before was showing when this key began to move"""
        if i not in self._glide_cache:
            self._glide_cache[i] = self._eval(i - 1, self.keys[i].G)
        return self._glide_cache[i]

    def _eval(self, i, t):
        k = self.keys[i]
        cam = self._own(i, t)
        if i and not k.cut and t < k.L:
            prev = self._eval(i - 1, t)
            cam = mix(prev, cam, k.ease(clamp((t - k.G) / k.D)))
        return cam

    def index(self, t):
        i = 0
        for j, k in enumerate(self.keys):
            if t >= k.G:
                i = j
        return i

    def base(self, t):
        """without the hand"""
        return self._eval(self.index(t), t)

    def weight(self, t):
        """how much of the hand sways the lens now: none while it moves, none on a still key"""
        i = self.index(t)
        k = self.keys[i]
        if k.still or t < k.L:
            return 0.0
        w = EASES["smooth"](clamp((t - k.L) / 0.5))
        if i + 1 < len(self.keys):
            w *= 1 - EASES["smooth"](clamp((t - (k.t1 - 0.4)) / 0.4))
        return w

    def at(self, t):
        cam = self.base(t)
        w = self.weight(t) * self.handheld
        if w <= 0:
            return cam
        f, r, up = cam.basis()
        vh = cam.visible()
        ox = sum(a * math.sin(6.283 * t / per + ph) for per, ph, a in self._hh[0])
        oy = sum(a * math.sin(6.283 * t / per + ph) for per, ph, a in self._hh[1])
        return cam.shifted(vadd(vmul(r, ox * w * vh * ASPECT), vmul(up, oy * w * vh)))

    def speed(self, t, fps=30):
        """how far the lens turned during one frame: (pixels right, pixels up) at 1080 x 1920, for motion blur.
        Only a turn counts (a pan, a whip): a lens that travels alongside its subject leaves the subject sharp"""
        if t <= 0:
            return 0.0, 0.0
        a, b = self.base(t - 1 / fps), self.base(t)
        far = vadd(a.pos, vmul(b.forward(), 1000.0))
        sx, sy, _ = a.screen(far)
        sx0, sy0, _ = a.screen(vadd(a.pos, vmul(a.forward(), 1000.0)))
        return (sx - sx0) * 540, (sy - sy0) * 960

    # ---- rack focus
    def focus_events(self, rack, words, t0):
        ev = []
        for i, k in enumerate(self.keys):
            if k.focus:
                ev.append(dict(to=k.focus, L=k.L, D=float(k.focus.get("dur", 0.4)) if isinstance(k.focus, dict) else 0.4))
        for r in rack or []:
            if "word" in r:
                if not words or not 0 <= r["word"] < len(words):
                    raise SystemExit(f"{self.label}: rack word {r['word']} is not in words.json")
                L = words[r["word"]]["s"] - LEAD - t0
            elif "at" in r:
                L = float(r["at"])
            else:
                raise SystemExit(f"{self.label}: rack needs \"at\" or \"word\"")
            ev.append(dict(to=r["to"], L=L, D=float(r.get("dur", 0.4)), ease=r.get("ease")))
        ev.sort(key=lambda e: e["L"])
        for e in ev:
            if not 0 < e["L"] <= self.dur + 1e-6:
                raise SystemExit(f"{self.label}: rack lands at {e['L']:.2f} s, outside the shot (0-{self.dur:.2f} s)")
            e["G"] = max(0.0, e["L"] - e["D"])
            e["fn"] = ease_fn(e.get("ease"))
        self.racks = ev
        return ev

    def focus_distance(self, t, cam, override=None):
        """depth (m) of the plane that is sharp. Before any rack it is the look point"""
        ctx = self.ctx

        def depth(to):
            if to is None or to in ("subject", "look"):
                return cam.depth(cam.look)
            tt = to if isinstance(to, dict) else dict(who=to) if isinstance(to, str) else dict(at3=to)
            return cam.depth(point(ctx, dict(tt, s="rack"), t, tt.get("part", "head")))

        racks = self.racks
        j = -1
        for n, e in enumerate(racks):
            if t >= e["G"]:
                j = n
        if j < 0:
            return depth(None)
        e = racks[j]
        if t >= e["L"]:
            return depth(e["to"])
        a = depth(racks[j - 1]["to"] if j else None)
        return lerp(a, depth(e["to"]), e["fn"](clamp((t - e["G"]) / e["D"])))


# ---------------------------------------------------------------- continuity
def same_place(a, b):
    import json
    return a.get("set") == b.get("set") and json.dumps(a.get("set_opts", {}), sort_keys=True) == json.dumps(b.get("set_opts", {}), sort_keys=True)


def axis_side(cam, a, b):
    """which side of the line a-b the lens stands on: +1, -1 or 0 (on the line)"""
    ab = (b[0] - a[0], b[2] - a[2])
    n = math.hypot(*ab)
    if n < 0.3:
        return 0
    cr = (ab[0] * (cam.pos[2] - a[2]) - ab[1] * (cam.pos[0] - a[0])) / n
    return 0 if abs(cr) < 0.3 else (1 if cr > 0 else -1)


def cut_problem(a, b, sa, sb, who=None, cross=False):
    """why a cut from framing a to framing b (same place) would jar, or None"""
    out = []
    ratio = max(a.visible(), b.visible()) / max(1e-6, min(a.visible(), b.visible()))
    yaw = abs((a.yaw() - b.yaw() + 180) % 360 - 180)
    same_look = vlen(vsub(a.look, b.look)) < 1.2
    if same_look and ratio < STEP and yaw < 30:
        out.append(f"size changes only {ratio:.2f}x (needs one step, {STEP}x) and the angle {yaw:.0f} deg (needs 30): jump cut; change the size by a step (ws > ms > mcu) or move the lens 30 deg")
    if sa and sb and sa != sb and not cross:
        out.append(f"the lens jumps across the axis {who}: stay on one side or give the cut \"cross\": \"reason\"")
    return out
