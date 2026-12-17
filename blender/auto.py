"""Camera director: turns a shot and the timing of its words into camera keys in the style of the reference videos.

    "cam": {"auto": "kinetik", "who": "sari", "to": "tani", "things": [[x, y, z]], "every": 2.8, "payoff": false}

The lens lands on a new framing at the start of a phrase about every `every` seconds (never sooner than 1.6 s, never later
than 4.2 s), each time by a travelling glide (whip, swoop, lowpass) or a settled framing (ms, drift, establish). Between
landings it only drifts. Pure Python: no Blender needed."""
import random

MIN_HOLD, MAX_HOLD = 1.6, 4.2
LEAD = 0.33


def landings(words, t0, dur, every, rng):
    """times (shot seconds) and word indexes where a new framing may land: phrase starts, spaced about `every` seconds apart"""
    own = [(i, w) for i, w in enumerate(words) if t0 <= w["s"] < t0 + dur - 0.2]
    starts = []
    prev_end = None
    for i, w in own:
        gap = (w["s"] - prev_end) if prev_end is not None else 9.0
        if gap >= 0.2 and w["s"] - LEAD - t0 > 0.4:
            starts.append((w["s"] - LEAD - t0, i))
        prev_end = w["e"]
    out, last = [], 0.0
    while True:
        want = last + every * rng.uniform(0.85, 1.15)
        if want > dur - 1.0:
            break
        ok = [c for c in starts if last + MIN_HOLD <= c[0] <= last + MAX_HOLD and c[0] <= dur - 0.9]
        if ok:
            c = min(ok, key=lambda c: abs(c[0] - want))
            out.append(("word", c[1], c[0]))
            last = c[0]
        else:
            t = min(want, last + MAX_HOLD)
            if t > dur - 0.9:
                break
            out.append(("at", round(t, 2), t))
            last = t
    return out


def pattern(who, to, things, rng):
    """the framings the director rotates through; no two neighbours are alike"""
    az = rng.choice((-1, 1))
    P = [
        dict(s="swoop", who=who, size="mcu", az=18 * az),
        dict(s="drift", who=who, size="ms", az=-22 * az, dx=0.22),
        dict(s="whip", who=to or who, size="ms", az=20 * az),
        dict(s="drift", who=who, size="ms", az=-15 * az, dx=-0.22),
        dict(s="low", who=to or who, size="ws", az=-12 * az),
        dict(s="drift", who=who, size="ws", az=25 * az, dx=0.2),
    ]
    for th in things or []:
        P.insert(2, dict(s="insert", at3=list(th), az=25 * az))
    return P


def follow_actions(keys, spec, words, t0, dur, auto):
    """the lens lands on what the characters do (props.py marks): a glass picked up, a handover, a throw, a seat taken, a push.
    Marks closer than 1.2 s to an earlier one are dropped; framings of the director that would land within 1.3 s of one give way."""
    if auto.get("actions", True) is False or not spec.get("_marks"):
        return keys
    lead, picked = 0.5, []
    for m in spec["_marks"]:
        t = m["at"] - lead
        if t < 0.8 and not picked and m["at"] < 1.6 and m["kind"] != "insert":       # an action right at the start: the shot opens on it
            keys = [dict(s=m["kind"], at3=m["at3"], size=m["size"], az=14)] + keys[1:]
            picked.append((0.0, None))
            continue
        t = max(t, 0.9) if m["kind"] == "insert" and not picked else t
        if t < 0.8 or t > dur - 0.8 or any(abs(t - u) < 1.2 for u, _ in picked):
            continue
        picked.append((t, dict(s=m["kind"], at3=m["at3"], size=m["size"], az=14 if len(picked) % 2 else -14, at=round(t, 2), dur=0.6)))

    def when(k):
        return words[k["word"]]["s"] - LEAD - t0 if "word" in k else k.get("at", 0.0)
    kept = [k for i, k in enumerate(keys) if i == 0 or all(abs(when(k) - u) >= 1.3 for u, _ in picked)]
    out = sorted(kept[1:] + [k for _, k in picked if k], key=when)
    return [kept[0]] + out


def expand(auto, spec, words, t0, dur, seed):
    """the key list for a shot with "cam": {"auto": ...}"""
    style = auto.get("auto")
    if style not in ("kinetik", True):
        raise SystemExit(f"cam.auto: unknown style '{style}' (kinetik)")
    who = auto.get("who") or (spec.get("actors") or [{}])[0].get("who")
    if not who:
        raise SystemExit('cam.auto needs "who" (or actors in the shot)')
    to = auto.get("to") or ((spec.get("actors") or [{}, {}])[1].get("who") if len(spec.get("actors") or []) > 1 else None)
    rng = random.Random(seed)
    pat = pattern(who, to, auto.get("things"), rng)
    first = dict(s="establish", who=who, size="ws", az=rng.choice((-30, 30)), push=0.14) if dur >= 5 and auto.get("open", "establish") == "establish" else dict(s="ms", who=who, az=rng.choice((-15, 15)))
    keys = [first]
    n = rng.randrange(len(pat))
    for kind, ref, t in landings(words, t0, dur, float(auto.get("every", 2.4)), rng):
        k = dict(pat[n % len(pat)])
        n += 1
        k["word" if kind == "word" else "at"] = ref
        if len(keys) > 1 and keys[-1].get("s") == k["s"] and keys[-1].get("who") == k.get("who"):
            k = dict(pat[n % len(pat)])
            n += 1
            k["word" if kind == "word" else "at"] = ref
        keys.append(k)
    keys = follow_actions(keys, spec, words, t0, dur, auto)
    if auto.get("payoff") and len(keys) > 1:
        keys[-1] = dict(s="payoff", who=who, size="ms", size1="ws", **{key: keys[-1][key] for key in ("word", "at") if key in keys[-1]})
    return keys
