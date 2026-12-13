"""Every sound effect is computed here (numpy). No recordings, so nothing to credit. synth(name, dur, seed) -> mono or stereo float array."""
import numpy as np
from dsp import SR, ns, tt, rng, lp, hp, bp, colored, smooth_noise, modal, phase, fades, ramp, place

TAU = 2 * np.pi


def _n(d, r, slope=0.0):
    return colored(ns(d), r, slope)


def _env(d, a, tau):
    t = tt(d)
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / tau)


def whoosh(d, r):
    d = d or 0.6
    x, t = _n(d, r, 0.5), tt(d)
    u = t / d
    y = bp(x, 200, 900) * (1 - u) + bp(x, 900, 4000) * u
    return y * np.sin(np.pi * u) ** 2


def boom(d, r):
    d = d or 1.6
    f = 38 + 70 * np.exp(-tt(d) / 0.12)
    return np.sin(phase(f)) * _env(d, 0.002, 0.45) + lp(_n(d, r, 1), 300) * _env(d, 0.001, 0.12) * 0.7


def hit(d, r):
    d = d or 0.5
    return np.sin(phase(70 + 160 * np.exp(-tt(d) / 0.03))) * _env(d, 0.001, 0.09) + bp(_n(d, r), 800, 4000) * _env(d, 0.001, 0.025) * 0.5


def knock(d, r):
    d = d or 0.3
    return modal(d, [(190, 1, 0.05), (430, 0.6, 0.03), (900, 0.3, 0.015)], r) + lp(_n(d, r), 2000) * _env(d, 0.001, 0.008) * 0.3


def wood_drop(d, r):
    d = d or 0.9
    out = np.zeros(ns(d))
    for i, (t0, g) in enumerate([(0, 1), (0.14, 0.55), (0.23, 0.3)]):
        k = knock(0.3, r) * g
        a = ns(t0)
        out[a:a + len(k)] += k[: max(0, len(out) - a)]
    return out


def footstep(d, r):
    d = d or 0.22
    return lp(_n(d, r, 1), 900) * _env(d, 0.004, 0.035) + bp(_n(d, r), 1500, 5000) * _env(d, 0.01, 0.03) * 0.15


def pop(d, r):
    d = d or 0.15
    return np.sin(phase(300 + 700 * tt(d) / d)) * _env(d, 0.003, 0.04)


def ding(d, r):
    d = d or 1.4
    return modal(d, [(1568, 1, 0.45), (3136, 0.35, 0.2), (4704, 0.15, 0.1)], r)


def bell(d, r):
    d = d or 3.0
    f = 440
    return modal(d, [(f * k, a, tau) for k, a, tau in ((0.5, .5, 1.6), (1, 1, 1.2), (1.19, .6, .9), (1.5, .45, .8), (2, .4, .6), (2.74, .25, .4), (4.07, .15, .25))], r)


def magic(d, r):
    d = d or 1.6
    out = np.zeros(ns(d))
    for i in range(14):
        x = modal(0.5, [(1200 * 2 ** (r.integers(0, 18) / 12), 1, 0.12)], r)
        a = ns(i * d / 18)
        out[a:a + len(x)] += x[: max(0, len(out) - a)] * (0.4 + 0.6 * r.random())
    return out


def riser(d, r):
    d = d or 2.0
    u = tt(d) / d
    return (bp(_n(d, r), 500, 6000) * 0.6 + np.sin(phase(150 * 2 ** (u * 3))) * 0.4) * u ** 2.2


def heartbeat(d, r):
    d = d or 3.0
    out = np.zeros(ns(d))
    for beat in np.arange(0, d - 0.4, 0.85):
        for off, g in ((0, 1), (0.22, 0.7)):
            x = np.sin(phase(45 + 40 * np.exp(-tt(0.18) / 0.02))) * _env(0.18, 0.004, 0.05) * g
            a = ns(beat + off)
            out[a:a + len(x)] += x[: max(0, len(out) - a)]
    return out


def splash(d, r):
    d = d or 1.2
    y = bp(_n(d, r), 400, 7000) * _env(d, 0.01, 0.25)
    for _ in range(40):
        x = np.sin(phase(np.linspace(500, 1400, ns(0.04)) * (0.6 + r.random()))) * _env(0.04, 0.002, 0.012)
        a = ns(r.random() * d * 0.7)
        y[a:a + len(x)] += x[: max(0, len(y) - a)] * 0.5
    return y


def creak(d, r):
    d = d or 1.0
    rate = 35 + 40 * smooth_noise(ns(d), r, 3)
    click = np.diff(np.floor(np.cumsum(rate) / SR), prepend=0)
    return bp(click, 300, 2500) * np.sin(np.pi * tt(d) / d)


def sizzle(d, r):
    d = d or 2.0
    am = np.clip(smooth_noise(ns(d), r, 30, 400), 0, 1)
    return hp(_n(d, r), 3000) * (0.25 + am)


def drumroll(d, r):
    d = d or 1.5
    out = np.zeros(ns(d))
    for i, t0 in enumerate(np.arange(0, d - 0.06, 1 / 24)):
        x = bp(_n(0.06, r), 180, 6000) * _env(0.06, 0.001, 0.014) * (0.35 + 0.65 * t0 / d)
        a = ns(t0)
        out[a:a + len(x)] += x[: max(0, len(out) - a)]
    return out


# ---- beds (ambiences)
def wind(d, r):
    g = 0.55 + 0.45 * smooth_noise(ns(d), r, 0.35)
    return (lp(_n(d, r, 1), 700) + bp(_n(d, r, 0.5), 500, 1600) * np.clip(g, 0, 1) * 0.5) * g


def rain(d, r):
    y = bp(_n(d, r), 800, 9000) * 0.5
    for _ in range(int(d * 90)):
        a = int(r.integers(0, max(1, len(y) - 200)))
        y[a:a + 200] += np.sin(TAU * (1500 + 3000 * r.random()) * np.arange(200) / SR) * np.exp(-np.arange(200) / 40) * r.random() * 1.5
    return y


def crickets(d, r):
    t = tt(d)
    out = np.zeros_like(t)
    for f, rate, off in ((4300, 2.1, 0), (4800, 1.7, 0.3), (3900, 2.6, 0.55)):
        gate = (((t * rate + off) % 1) < 0.35) * (np.sin(TAU * 32 * t) > 0)
        out += np.sin(TAU * f * t) * lp(gate.astype(float), 200) * (0.4 + 0.3 * r.random())
    return out + lp(_n(d, r, 1), 400) * 0.05


def _voices(d, r, rate, f_lo, f_hi, length):
    """many short vowel-like syllables: a murmuring, cheering or laughing crowd"""
    out = np.zeros(ns(d))
    for _ in range(int(d * rate)):
        ln = length * (0.6 + r.random())
        t = tt(ln)
        f0 = f_lo + (f_hi - f_lo) * r.random()
        src = sum(np.sin(TAU * f0 * k * t * (1 + 0.02 * np.sin(TAU * 5 * t))) / k for k in range(1, 12))
        v = bp(src, 350 + 500 * r.random(), 1100 + 1400 * r.random()) * np.sin(np.pi * t / ln) ** 1.5
        a = int(r.integers(0, max(1, len(out) - len(v))))
        out[a:a + len(v)] += v[: len(out) - a] * (0.3 + 0.7 * r.random())
    return out


def murmur(d, r):
    return lp(_voices(d, r, 45, 100, 240, 0.2), 1800) + lp(_n(d, r, 1), 500) * 0.3


def cheer(d, r):
    d = d or 2.5
    return (_voices(d, r, 70, 220, 520, 0.6) + bp(_n(d, r), 700, 3500) * 1.2) * np.minimum(1, tt(d) / 0.25) * np.minimum(1, (d - tt(d)) / 0.6)


def laugh(d, r):
    d = d or 2.0
    t = tt(d)
    gate = 0.25 + 0.75 * (np.sin(TAU * 5.2 * t) > 0)
    return _voices(d, r, 40, 180, 420, 0.16) * lp(gate, 30) * np.minimum(1, (d - t) / 0.5)


EVENTS = dict(whoosh=whoosh, boom=boom, hit=hit, knock=knock, wood_drop=wood_drop, footstep=footstep, pop=pop, ding=ding, bell=bell, magic=magic,
              riser=riser, heartbeat=heartbeat, splash=splash, creak=creak, sizzle=sizzle, drumroll=drumroll, cheer=cheer, laugh=laugh)
BEDS = dict(wind=wind, rain=rain, crickets=crickets, murmur=murmur, sizzle=sizzle)


def synth(name, dur=None, seed=0):
    r = rng(seed)
    if name in EVENTS:
        x = EVENTS[name](dur, r)
    elif name in BEDS:
        x = BEDS[name](dur or 8.0, r)
    else:
        raise SystemExit(f"unknown sound '{name}'. Events: {', '.join(EVENTS)}. Beds: {', '.join(BEDS)}")
    x = fades(x, 0.002, min(0.08, len(x) / SR / 4))
    return x / (np.abs(x).max() + 1e-9)
