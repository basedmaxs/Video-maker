"""Acting director: gives every character something to do, timed to the words.

    {"who": "sari", "act": "auto"}
    {"who": "sari", "act": {"role": "bicara", "energy": 1.2, "speaks": true, "to": "tani"}}
    {"who": "tani", "act": {"role": "dengar"}}

It writes the actor's `beats` (expr, pose, head, body, jump, look) and, when the character speaks, `talk`. Hand-written beats
stay and win: nothing is generated within 0.3 s of one on the same channel. Rules (taken from the acting notes of the
other kit, adapted to this engine's vocabulary):

- a gesture is complete 4 frames before the word it belongs to (the arms take 0.26 s to settle, so the beat is 0.39 s early)
- the head follows the hand by 3 frames; a new face lands 2 frames before the word
- a new face about every 1.2 s, a new pose about every 2 s, never one pose for a whole sentence
- a head or body gesture that would stay on (miring, condong, lemas...) is released when it is over
- characters turn to the one they talk with (look)
- energy 0.6 serious, 1 normal, 1.4 comedy

Words with a meaning (kaget, marah, sedih, senang, takut, ya, tidak, lihat, halo...) get their own face and gesture.
Pure Python: no Blender needed."""
import random

F = 1 / 30
POSE_LEAD = 0.26 + 4 * F          # the arms settle in 0.26 s and must be done 4 frames before the word
EXPR_LEAD = 2 * F
HEAD_AFTER = 3 * F                # the head follows the hand
PHRASE_GAP = 0.2

HEAD_LEN = dict(angguk=1.1, geleng=1.2, sentak=0.7, miring=1.3, dongak=1.3, tunduk=1.6, putar=1.0, celingak=1.6)
BODY_LEN = dict(condong=1.5, mundur=1.2, lemas=2.2, bangga=1.6, tertawa=1.4, menangis=2.2, gemetar=1.6, hormat=1.0, angkat_bahu=1.2,
                tepuk_jidat=1.2, silang=1.8, garuk=1.4, joget=1.6, tepuk=1.2, bungkuk=1.5, meringkuk=2.0, jongkok=1.5)
HEADS, BODIES = set(HEAD_LEN), set(BODY_LEN) | {"diam"}
POSES = {"santai", "pinggul", "angkat", "kaget", "sembah", "silang", "terbuka", "tunjuk", "pegang", "sodor", "lambai", "pikir", "hormat", "kepal", "jempol"}
EXPRS = {"datar", "senyum", "girang", "kaget", "marah", "cemas", "sedih", "licik", "pejam", "tidur", "bicara"}

# words with a meaning: stem -> what the character does. hold: seconds the face and pose stay before they ease back
LEX = [
    (("kaget", "terkejut", "tiba", "mendadak", "astaga", "menjerit", "teriak", "meledak", "ledak", "petir", "guntur", "ternyata"),
     dict(expr="kaget", pose="kaget", head="sentak", body="mundur", hold=1.3)),
    (("marah", "geram", "benci", "murka", "bentak", "kesal", "dendam", "amarah"),
     dict(expr="marah", pose="kepal", body="condong", hold=1.6)),
    (("sedih", "menangis", "tangis", "pilu", "kehilangan", "duka", "kecewa", "meninggal", "hilang"),
     dict(expr="sedih", pose="santai", head="tunduk", body="lemas", hold=2.2)),
    (("senang", "gembira", "bahagia", "tertawa", "tawa", "riang", "hore", "bersorak", "pesta", "meriah"),
     dict(expr="girang", pose="angkat", body="tertawa", hold=1.5)),
    (("menang", "juara", "berhasil", "hebat", "sukses", "luar biasa", "bangga"),
     dict(expr="girang", pose="jempol", body="bangga", hold=1.6)),
    (("takut", "cemas", "khawatir", "gemetar", "ngeri", "seram", "bahaya", "ancam", "gelap", "badai"),
     dict(expr="cemas", pose="pegang", head="celingak", body="gemetar", hold=1.6)),
    (("licik", "rencana", "rahasia", "curang", "diam-diam", "bisik", "siasat", "akal", "mencuri", "curi"),
     dict(expr="licik", pose="silang", head="miring", hold=1.6)),
    (("bingung", "entah", "mungkin", "ragu", "misteri", "aneh", "heran"),
     dict(expr="cemas", pose="terbuka", head="miring", body="angkat_bahu", hold=1.4)),
    (("pikir", "berpikir", "memikirkan", "ingat", "teringat", "bagaimana", "mengapa", "kenapa"),
     dict(expr="datar", pose="pikir", head="miring", hold=1.6)),
    (("benar", "setuju", "baik", "tentu", "oke", "sepakat", "betul", "yakin"),
     dict(head="angguk")),
    (("tidak", "bukan", "jangan", "tak", "belum", "mustahil", "menolak", "tolak"),
     dict(head="geleng", pose="angkat", hold=1.0)),
    (("lihat", "melihat", "perhatikan", "tunjuk", "menunjuk", "sana", "itu", "arah", "tampak"),
     dict(pose="tunjuk", head="putar", hold=1.4)),
    (("halo", "hai", "selamat", "sambut", "menyambut", "salam", "pamit", "perpisahan", "datang"),
     dict(expr="senyum", pose="lambai", hold=1.4)),
    (("hormat", "maaf", "terima", "mohon", "tolong", "sembah", "menghormati"),
     dict(pose="sembah", body="hormat", hold=1.3)),
    (("beri", "memberi", "berikan", "tawar", "hadiah", "serahkan", "persembahkan"),
     dict(pose="sodor", expr="senyum", hold=1.3)),
    (("berani", "kuat", "tekad", "bertekad", "semangat", "berjuang", "lawan", "melawan", "bangkit"),
     dict(expr="datar", pose="kepal", body="bangga", hold=1.6)),
    (("tidur", "ngantuk", "lelah", "capek", "letih"),
     dict(expr="pejam", body="lemas", head="tunduk", hold=2.0)),
    (("lompat", "melompat", "meloncat"),
     dict(expr="girang", jump=True, hold=1.0)),
]
SPEAK_POSE = ["terbuka", "pinggul", "santai", "angkat", "silang", "terbuka", "pinggul"]
LISTEN_POSE = ["santai", "silang", "pinggul", "santai", "pikir"]
SPEAK_HEAD = ["angguk", "miring", "angguk", "dongak", "miring"]
LISTEN_HEAD = ["angguk", "miring", "angguk"]
SPEAK_BODY = ["condong", "angkat_bahu", "condong", "bangga"]
SPEAK_EXPR = ["senyum", "datar", "senyum", "girang", "datar"]
LISTEN_EXPR = ["datar", "senyum", "datar"]


def _clean(w):
    return "".join(c for c in w.lower() if c.isalpha() or c == "-")


def cue_of(word):
    """what a word makes a character do, or None"""
    text = word["w"]
    c = _clean(text)
    out = None
    if c:
        for stems, cue in LEX:
            if any(c == s or (len(s) >= 4 and c.startswith(s)) for s in stems):
                out = dict(cue)
                break
    if text.rstrip("\"')").endswith("?"):
        out = out or dict(head="miring", pose="terbuka", body="angkat_bahu", hold=1.2)
    elif text.rstrip("\"')").endswith("!") and out is None:
        out = dict(pose="angkat", body="condong", hold=1.0)
    return out


def phrases(words, t0, dur):
    """phrase starts (shot seconds): the first word, and any word after a pause or a full stop"""
    out, prev = [], None
    for w in words:
        if not t0 <= w["s"] < t0 + dur - 0.15:
            prev = w
            continue
        new = prev is None or w["s"] - prev["e"] >= PHRASE_GAP or prev["w"].rstrip("\"')")[-1:] in ".,!?;:"
        if new:
            out.append(w["s"] - t0)
        prev = w
    return out


def _spec(act):
    if act in ("auto", True):
        return {}
    if isinstance(act, dict):
        return dict(act)
    raise SystemExit('"act" is "auto" or an object {"role", "energy", "speaks", "to", "look"}')


def expand(actor, idx, spec, words, t0, dur, seed):
    """add generated beats (and look, talk) to this actor of a shot; returns the number of beats made"""
    if actor.get("_acted"):
        return 0
    actor["_acted"] = True
    cfg = _spec(actor["act"])
    role = cfg.get("role") or ("bicara" if idx == 0 else "dengar")
    if role not in ("bicara", "dengar"):
        raise SystemExit(f"act role '{role}': bicara or dengar")
    energy = max(0.3, min(2.0, float(cfg.get("energy", 1.0))))
    speaker = role == "bicara"
    rng = random.Random(seed)
    others = [a for a in spec.get("actors", []) if a is not actor]
    partner = next((a for a in others if a["who"] == cfg.get("to")), others[0] if others else None)
    if cfg.get("look", True) and "look" not in actor and not actor.get("walk") and not actor.get("walks") and partner is not None:
        actor["look"] = round(0.5 * (1 if partner.get("x", 0.0) > actor.get("x", 0.0) else -1), 2)
    if cfg.get("speaks") and "talk" not in actor:
        actor["talk"] = [0.0, dur] if cfg["speaks"] is True else list(cfg["speaks"])
    manual = {k: [b["at"] for b in actor.get("beats", []) if k in b] for k in ("expr", "pose", "head", "body")}

    def free(ch, at):
        if any(a <= at <= b for a, b in actor.get("_busy", [])):     # an action (props.py) is using the body
            return False
        return all(abs(at - m) >= 0.3 for m in manual[ch])

    base_expr, base_pose = actor.get("expr", "datar"), actor.get("pose", "santai")
    gap = dict(expr=1.2 / energy, pose=2.0 / energy, head=1.5 / energy, body=3.2 / energy)
    if not speaker:
        gap = {k: v * 1.7 for k, v in gap.items()}
    last = dict(expr=-9.0, pose=-9.0, head=-9.0, body=-9.0)
    cyc = dict(expr=rng.randrange(9), pose=rng.randrange(9), head=rng.randrange(9), body=rng.randrange(9))
    ev = dict(expr=[], pose=[], head=[], body=[])       # (at, value, length)
    jumps = []

    def put(ch, at, value, length, force=False):
        at = max(0.0, at)
        if not force and (at - last[ch] < (0.5 if ch != "expr" else 0.6) or not free(ch, at)):
            return False
        if at - last[ch] < 0.25:
            return False
        ev[ch].append((at, value, length))
        last[ch] = at
        if ch in cur:
            cur[ch] = value
        return True

    cur = dict(expr=base_expr, pose=base_pose)

    def rotate(ch, names):
        for _ in range(len(names)):
            cyc[ch] += 1
            v = names[cyc[ch] % len(names)]
            if v != cur.get(ch):
                break
        return v

    cues = []
    for w in words:
        if t0 <= w["s"] < t0 + dur - 0.2:
            c = cue_of(w)
            if c:
                cues.append((w["s"] - t0, c))
    starts = phrases(words, t0, dur) or []
    fill = []
    pts = sorted(set([0.0] + starts + [dur]))
    for a, b in zip(pts, pts[1:]):
        n = int((b - a) // 1.4)
        fill += [a + (b - a) * (j + 1) / (n + 1) for j in range(n)]
    rhythm = [(t, None) for t in sorted(starts + fill) if 0.3 < t < dur - 0.5]
    for t, cue in sorted(cues + rhythm, key=lambda e: e[0]):
        if cue is not None:
            hold = cue.get("hold", 1.2)
            if cue.get("expr") and (speaker or cue["expr"] in ("kaget", "marah", "sedih", "cemas", "girang")):
                put("expr", t - EXPR_LEAD, cue["expr"], hold)
            if cue.get("pose") and (speaker or cue["pose"] in ("kaget", "pegang", "kepal")):
                put("pose", t - POSE_LEAD, cue["pose"], hold)
            if cue.get("head"):
                put("head", t - POSE_LEAD + HEAD_AFTER if cue.get("pose") else t - 0.1, cue["head"], HEAD_LEN[cue["head"]])
            if cue.get("body") and (speaker or cue["body"] in ("mundur", "gemetar", "lemas", "meringkuk")):
                put("body", t - 0.1, cue["body"], BODY_LEN[cue["body"]])
            if cue.get("jump"):
                jumps.append(t - 0.1)
            continue
        if t - last["expr"] >= gap["expr"]:
            put("expr", t - EXPR_LEAD, rotate("expr", SPEAK_EXPR if speaker else LISTEN_EXPR), gap["expr"])
        if t - last["pose"] >= gap["pose"]:
            if put("pose", t - POSE_LEAD, rotate("pose", SPEAK_POSE if speaker else LISTEN_POSE), gap["pose"]):
                if speaker and t - last["head"] >= 0.8:
                    put("head", t - POSE_LEAD + HEAD_AFTER, rotate("head", SPEAK_HEAD), 1.2)
        if t - last["head"] >= gap["head"]:
            put("head", t - 0.1, rotate("head", SPEAK_HEAD if speaker else LISTEN_HEAD), 1.2)
        if speaker and t - last["body"] >= gap["body"]:
            put("body", t - 0.1, rotate("body", SPEAK_BODY), 1.5)
    beats = {}

    def beat(at, **kv):
        beats.setdefault(round(at, 3), {"at": round(at, 3)}).update(kv)

    for ch, items in ev.items():
        items.sort()
        for j, (at, v, length) in enumerate(items):
            beat(at, **{ch: v})
            nxt = items[j + 1][0] if j + 1 < len(items) else 1e9
            end = at + length
            if end + 0.3 < nxt and end < dur - 0.2:       # nothing follows soon: ease back to rest
                if ch == "expr":
                    beat(end, expr=base_expr)
                elif ch == "pose":
                    beat(end, pose=base_pose)
                elif ch == "head" and v not in ("angguk", "geleng", "sentak"):
                    beat(end, head="none")
                elif ch == "body" and v != "angkat_bahu":
                    beat(end, body="none")
    for at in jumps:
        beat(max(0.0, at), jump=True)
    old = actor.get("beats", [])
    actor["beats"] = sorted(old + list(beats.values()), key=lambda b: b["at"])
    return len(beats)


def expand_shot(spec, words, t0, dur, seed):
    n = 0
    for i, a in enumerate(spec.get("actors", [])):
        if a.get("act"):
            n += expand(a, i, spec, words, t0, dur, seed * 10 + i)
    return n
