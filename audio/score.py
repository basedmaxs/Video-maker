"""Original score generated in code: one chord loop + arrangement per mood. score(sections, total_s, seed) -> stereo."""
import numpy as np
from dsp import SR, ns, tt, rng, lp, bp, pan, place, make_ir, convolve_st, fades
from instruments import pluck, pad, vibes, musicbox, brush, timpani, m2f

#          bpm, root (midi), chords (semitones from root), melody scale, layers
MOODS = {
    "ceria":   (112, 60, [(0, 4, 7), (7, 11, 14), (9, 12, 16), (5, 9, 12)], [0, 2, 4, 7, 9], "pad bass pluck melody brush"),
    "tenang":  (76, 62, [(0, 4, 7, 11), (5, 9, 12, 16), (9, 12, 16, 19), (7, 11, 14)], [0, 2, 4, 7, 9], "pad bass vibes"),
    "misteri": (84, 57, [(0, 3, 7), (-4, 0, 3), (5, 8, 12), (-5, -1, 2)], [0, 3, 5, 7, 10], "pad bass box"),
    "tegang":  (104, 52, [(0, 3, 7), (1, 5, 8), (0, 3, 7), (-2, 2, 5)], [0, 1, 3, 7, 8], "pad bass pulse drum"),
    "sedih":   (66, 57, [(0, 3, 7), (-4, 0, 3), (3, 7, 10), (-2, 2, 5)], [0, 2, 3, 7, 8], "pad bass vibes"),
    "menang":  (120, 62, [(0, 4, 7), (5, 9, 12), (7, 11, 14), (0, 4, 7)], [0, 2, 4, 7, 9, 12], "pad bass pluck melody brush drum"),
}


def _section(mood, dur, r):
    if mood not in MOODS:
        raise SystemExit(f"unknown mood '{mood}': {', '.join(MOODS)}")
    bpm, root, chords, scale, layers = MOODS[mood]
    L = set(layers.split())
    beat = 60 / bpm
    out = np.zeros((2, ns(dur + 3)))
    last = 2
    for bar in range(int(np.ceil(dur / (4 * beat)))):
        t0 = bar * 4 * beat
        ch = [root + s for s in chords[bar % len(chords)]]
        place(out, pad([m2f(n) for n in ch], 4 * beat * 0.95, 0.5, r, att=0.25, rel=0.6, warm=800), t0, 0.55)
        for b in range(4):
            t = t0 + b * beat
            if t >= dur:
                break
            if "bass" in L and b in (0, 2):
                place(out, pan(pluck(m2f(ch[0] - 12 - (5 if b == 2 else 0)), 0.8, r, beat * 1.6, 0.25), 0), t, 0.7)
            if "pluck" in L:
                for k in (0, 1):
                    place(out, pan(pluck(m2f(ch[(b * 2 + k) % len(ch)] + 12), 0.45, r, beat, 0.55), -0.35), t + k * beat / 2, 0.5)
            if "melody" in L and r.random() < 0.75:
                last = int(np.clip(last + r.integers(-2, 3), 0, len(scale) - 1))
                place(out, pan(musicbox(m2f(root + 24 + scale[last]), 0.4, r, beat * 1.8), 0.3), t + (beat / 2 if r.random() < 0.3 else 0), 0.45)
            if "vibes" in L and b in (0, 2):
                place(out, pan(vibes(m2f(ch[int(r.integers(0, len(ch)))] + 12), 0.45, r, beat * 2), 0.25), t, 0.55)
            if "box" in L and r.random() < 0.5:
                place(out, pan(musicbox(m2f(root + 12 + scale[int(r.integers(0, len(scale)))]), 0.4, r, beat * 2), 0.4), t, 0.5)
            if "pulse" in L:
                for k in range(4):
                    place(out, pan(pluck(m2f(ch[0] + (12 if k % 2 else 0)), 0.5, r, beat / 3, 0.35), -0.2), t + k * beat / 4, 0.45)
            if "brush" in L:
                place(out, pan(brush(0.45 if b % 2 else 0.25, r, 0.25), 0.15), t, 0.5)
            if "drum" in L and b == 0 and bar % 2 == 0:
                place(out, pan(timpani(m2f(root - 24), 0.7, r, 1.6), 0), t, 0.6)
    return out[:, : ns(dur + 1.0)]


def score(sections, total, seed=1):
    """sections = [{"a": start_s, "mood": name}, ...]; each runs until the next one (1 s overlap crossfade)"""
    r = rng(seed)
    out = np.zeros((2, ns(total)))
    S = sorted((s for s in sections if s["a"] < total), key=lambda s: s["a"])
    for i, s in enumerate(S):
        end = S[i + 1]["a"] if i + 1 < len(S) else total
        x = _section(s["mood"], end - s["a"], r)
        place(out, fades(x, 0.6 if i else 0.02, 1.0), s["a"])
    wet = convolve_st(out, make_ir(1.4, 7))
    return fades(out + 0.12 * wet, 0.01, 1.2)
