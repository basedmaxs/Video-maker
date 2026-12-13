"""Synthesized instruments for the score. Every note is computed, nothing is sampled."""
import numpy as np
from dsp import SR, TAU, ns, tt, lp, bp, modal, fades


def m2f(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


def pluck(f, vel, r, dur=1.0, bright=0.5):
    """plucked string: harmonics that die faster the higher they are"""
    t = tt(dur)
    y = sum((bright ** (k - 1)) * np.sin(TAU * f * k * t) * np.exp(-t * (2.5 + 2.2 * k) / max(dur, 0.2)) for k in range(1, 9) if f * k < SR * 0.45)
    y = y * np.minimum(1, t / 0.003)
    return fades(y, 0, min(0.05, dur / 3)) * vel * 0.5


def pad(freqs, dur, vel, r, att=0.3, rel=0.6, warm=900):
    """soft chord: three slightly detuned voices per note, low-passed"""
    total = dur + rel
    t = tt(total)
    y = np.zeros((2, len(t)))
    for f in freqs:
        for c, det in enumerate((-0.004, 0.0035, 0.0005)):
            ph = r.uniform(0, TAU)
            v = sum(np.sin(TAU * f * (1 + det) * k * t + ph * k) / k ** 1.6 for k in range(1, 6))
            if c < 2:
                y[c] += v
            else:
                y += 0.6 * v
    env = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, total - t) / rel)
    return lp(y, warm * 2) * env * vel / (2.2 * len(freqs))


def vibes(f, vel, r, dur=1.5):
    y = modal(dur, [(f, 1, dur * 0.45), (f * 4.0, 0.25, dur * 0.12), (f * 9.9, 0.06, 0.05)], r)
    y = y * (1 + 0.18 * np.sin(TAU * 5.5 * tt(dur)))
    return fades(y, 0, 0.05) * vel * 0.5


def musicbox(f, vel, r, dur=1.2):
    y = modal(dur, [(f, 1, dur * 0.3), (f * 2.0, 0.3, dur * 0.18), (f * 5.4, 0.12, 0.08)], r)
    return fades(y, 0, 0.04) * vel * 0.5


def brush(vel, r, dur=0.25):
    t = tt(dur)
    return bp(r.standard_normal(len(t)), 2500, 9000) * np.minimum(1, t / 0.02) * np.exp(-t / 0.07) * vel * 0.3


def timpani(f, vel, r, dur=1.6):
    y = modal(dur, [(f, 1, 0.5), (f * 1.5, 0.5, 0.35), (f * 1.99, 0.3, 0.25), (f * 2.44, 0.15, 0.15)], r)
    y += bp(r.standard_normal(ns(dur)), 60, 400) * np.exp(-tt(dur) / 0.03) * 0.3
    return fades(y, 0, 0.1) * vel * 0.6
