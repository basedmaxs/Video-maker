#!/usr/bin/env python3
"""Campur suara Anda + musik latar buatan kode + efek suara -> mix.wav (tanpa lisensi yang perlu dikreditkan).

  python3 audio.py PROYEK --voice suara.mp3 --mood curious
  python3 audio.py PROYEK --mood tense            (tanpa suara: hanya musik + efek)
Butuh build/timeline.json (render.py timeline PROYEK). Mood: curious, tense, epic, chill, playful, mystery.
"""
import sys, os, json, subprocess, argparse
import numpy as np
SR = 44100
rs = np.random.RandomState(7)

def env_ad(n, a=.005, d=.3):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(d, 1e-4))
def sine(f, n, ph=0): return np.sin(2 * np.pi * f * np.arange(n) / SR + ph)
def lp(x, fc):  # lowpass satu kutub
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
    return y
def lp_fast(x, fc):
    from scipy.signal import lfilter
    a = np.exp(-2 * np.pi * fc / SR); return lfilter([1 - a], [1, -a], x)
def hp_fast(x, fc): return x - lp_fast(x, fc)
def noise(n): return rs.uniform(-1, 1, n)
def midi(m): return 440 * 2 ** ((m - 69) / 12)

# ------------------------------------------------------------------ efek suara
def sfx(name, vol=1.0, dur=None):
    if name in ('palu', 'palu_kayu'):  # logam dipukul: dentang bernada tak selaras + hentakan; kayu: hentakan tumpul + klik
        n = int(.5 * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(190 * np.exp(-t * 30) + 70) / SR) * np.exp(-t * 26) + hp_fast(noise(n), 2500) * env_ad(n, .0003, .006) * .8
        for f, a, d in (((2140, .5, 11), (3310, .35, 15), (5230, .2, 22), (1370, .22, 9)) if name == 'palu' else ((620, .6, 38), (1180, .3, 55))): x = x + sine(f, n) * a * np.exp(-t * d)
        return (x / (np.max(np.abs(x)) + 1e-9) * vol * .8).astype(np.float32)
    if name in ('gerinda', 'las', 'bor'):  # sepanjang alat menyentuh benda
        d = max(.08, dur or .5); n = int(d * SR); t = np.arange(n) / SR
        if name == 'gerinda':
            x = hp_fast(noise(n), 2200) * (.75 + .25 * np.sin(2 * np.pi * 31 * t)) * .7 + lp_fast(hp_fast(noise(n), 900), 3200) * .5 + sine(1870, n) * .12 + sine(233, n) * .18
        elif name == 'las':  # derak busur: letupan acak rapat
            k = (rs.uniform(0, 1, n) > .994).astype(float); x = np.convolve(k * noise(n) * 3, np.exp(-np.arange(int(.002 * SR)) / (.0004 * SR)), 'same') + hp_fast(noise(n), 3500) * .22 + np.sign(sine(100, n)) * .05
        else:
            f = 310 * np.minimum(1, .45 + t * 3) * (1 + .025 * np.sin(2 * np.pi * 9 * t)); ph = np.cumsum(f) / SR; x = (2 * (ph % 1) - 1) * .35 + np.sin(2 * np.pi * ph * 7.1) * .18 + hp_fast(noise(n), 1800) * .2
        x = x * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .05)
        return (x / (np.max(np.abs(x)) + 1e-9) * vol * .55).astype(np.float32)
    if name == 'pop':
        n = int(.12 * SR); t = np.arange(n) / SR; f = 700 * np.exp(-t * 18) + 180; x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(n, .001, .05)
    elif name == 'whoosh':
        n = int(.45 * SR); t = np.arange(n) / SR; x = noise(n); fc = 400 + 5000 * np.sin(np.pi * t / .45) ** 2
        y = np.zeros(n); 
        for k in range(0, n, 441):
            seg = slice(k, min(n, k + 441)); y[seg] = lp_fast(x[seg], max(200, fc[k]))
        x = y * np.sin(np.pi * t / .45) ** 1.5 * 1.8
    elif name == 'boom':
        n = int(1.4 * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(70 * np.exp(-t * 2.5) + 28) / SR) * np.exp(-t * 3.2) + lp_fast(noise(n), 500) * np.exp(-t * 6) * .8
    elif name == 'ding':
        n = int(1.0 * SR); x = (sine(1318.5, n) + .5 * sine(1976, n) + .25 * sine(2637, n)) * env_ad(n, .002, .35) * .6
    elif name == 'ting':
        n = int(.8 * SR); x = (sine(1568, n) + .4 * sine(2349, n)) * env_ad(n, .002, .22) * .7 + .0
    elif name == 'tick':
        n = int(.05 * SR); x = hp_fast(noise(n), 2000) * env_ad(n, .0005, .01) * .9
    elif name == 'camera':
        n = int(.25 * SR); x = (hp_fast(noise(n), 1500) * (env_ad(n, .0005, .012) + np.roll(env_ad(n, .0005, .02), int(.08 * SR)) * .8)) * .9
    elif name == 'alarm':
        n = int(1.2 * SR); t = np.arange(n) / SR; f = np.where((t * 4) % 1 < .5, 880, 660); x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .25 * np.minimum(1, (1.2 - t) * 4)
    elif name == 'siren':
        n = int(1.6 * SR); t = np.arange(n) / SR; f = 700 + 300 * np.sin(2 * np.pi * 1.2 * t); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * .35 * np.minimum(1, (1.6 - t) * 3)
    elif name == 'cash':
        n = int(.7 * SR); x = hp_fast(noise(n), 4000) * (env_ad(n, .001, .03) + np.roll(env_ad(n, .001, .04), int(.07 * SR))) * .6 + (sine(2093, n) * env_ad(n, .002, .25) * .4)
        x = x[:n]
    elif name == 'zap':
        n = int(.35 * SR); t = np.arange(n) / SR; f = 2500 * np.exp(-t * 9) + 120; x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .35 * env_ad(n, .001, .12)
    elif name == 'sparkle':
        n = int(.9 * SR); x = np.zeros(n)
        for k, m in enumerate([84, 88, 91, 96, 100]): s = int(k * .07 * SR); L = n - s; x[s:] += sine(midi(m), L) * env_ad(L, .002, .18) * .35
    elif name == 'swoosh_up':
        n = int(.5 * SR); t = np.arange(n) / SR; f = 300 + 2400 * (t / .5) ** 2; x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / .5) * .4
    elif name == 'thud':
        n = int(.35 * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(110 * np.exp(-t * 14) + 45) / SR) * np.exp(-t * 11)
    elif name == 'blip':
        n = int(.09 * SR); x = np.sign(sine(1200, n)) * env_ad(n, .001, .04) * .25
    elif name == 'bubble':
        n = int(.2 * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(300 + 1500 * t) / SR) * np.exp(-t * 20) * .6
    elif name == 'laugh_pop':
        n = int(.3 * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(500 + 700 * np.sin(t * 40)) / SR) * env_ad(n, .003, .1) * .5
    else:
        raise SystemExit('efek tidak dikenal: ' + name + ' (pilihan: pop whoosh boom ding ting tick camera alarm siren cash zap sparkle swoosh_up thud blip bubble laugh_pop)')
    return (x / (np.max(np.abs(x)) + 1e-9) * vol * .8).astype(np.float32)

# ------------------------------------------------------------------ musik
MOODS = {
  'curious': dict(bpm=108, root=57, scale=[0, 2, 4, 7, 9], prog=[0, 5, 3, 4], minor=False, beat=1, arp=True),
  'playful': dict(bpm=124, root=60, scale=[0, 2, 4, 7, 9], prog=[0, 3, 4, 3], minor=False, beat=2, arp=True),
  'tense':   dict(bpm=96,  root=50, scale=[0, 3, 5, 7, 10], prog=[0, 0, 5, 3], minor=True, beat=1, arp=False),
  'mystery': dict(bpm=84,  root=52, scale=[0, 2, 3, 7, 8], prog=[0, 5, 3, 6], minor=True, beat=0, arp=True),
  'epic':    dict(bpm=120, root=48, scale=[0, 2, 3, 5, 7, 8, 10], prog=[0, 5, 6, 4], minor=True, beat=2, arp=False),
  'chill':   dict(bpm=88,  root=55, scale=[0, 2, 4, 7, 9], prog=[0, 4, 5, 3], minor=False, beat=0, arp=True),
}
def pluck(f, dur, amp=.3):
    n = int(dur * SR); t = np.arange(n) / SR
    x = (sine(f, n) + .45 * sine(2 * f, n) + .2 * sine(3 * f, n)) * np.exp(-t * 7)
    return x * amp
def pad(f, dur, amp=.12):
    n = int(dur * SR); t = np.arange(n) / SR; x = 0
    for d in (-.004, 0, .004): x = x + sine(f * (1 + d), n) + .3 * sine(2 * f * (1 + d), n)
    return x * amp * np.minimum(1, t / .4) * np.minimum(1, (dur - t) / .5)
def music(dur, mood, seed=0):
    m = MOODS.get(mood, MOODS['curious']); beat = 60 / m['bpm']; n = int((dur + 1) * SR); L = np.zeros(n); R = np.zeros(n)
    r = np.random.RandomState(seed + 3)
    deg = m['scale']; bar = 4 * beat; nb = int((dur + 1) / bar) + 1
    def add(buf, x, s):
        s = int(s * SR); e = min(n, s + len(x))
        if s < n: buf[s:e] += x[:e - s]
    chords = []
    for b in range(nb):
        root_deg = m['prog'][b % len(m['prog'])]; r0 = m['root'] + (0 if m['minor'] else 0)
        base = r0 + [0, 2, 3, 5, 7, 8, 10][root_deg % 7] if m['minor'] else r0 + [0, 2, 4, 5, 7, 9, 11][root_deg % 7]
        third = 3 if m['minor'] else 4
        chords.append([base, base + third, base + 7])
        t0 = b * bar
        for k, nt in enumerate(chords[-1]):
            p = pad(midi(nt + 12), bar + .3); add(L, p * (1 if k != 2 else .7), t0); add(R, p * (1 if k != 0 else .7), t0)
        bs = np.sin(2 * np.pi * midi(base - 12) * np.arange(int(bar * SR)) / SR) * .22 * np.minimum(1, np.arange(int(bar * SR)) / (.02 * SR)) * np.minimum(1, (bar * SR - np.arange(int(bar * SR))) / (.1 * SR))
        add(L, bs, t0); add(R, bs, t0)
        if m['arp']:
            for q in range(8):
                nt = chords[-1][[0, 1, 2, 1, 2, 1, 0, 2][q]] + 12 + (12 if q % 4 == 3 else 0)
                x = pluck(midi(nt), beat * .6, .2); add(L, x * (.6 + .4 * (q % 2)), t0 + q * beat / 2); add(R, x * (1 - .4 * (q % 2)), t0 + q * beat / 2 + .006)
        if m['beat']:
            for q in range(4):
                tq = t0 + q * beat; k = int(.25 * SR); tt = np.arange(k) / SR; kick = np.sin(2 * np.pi * np.cumsum(120 * np.exp(-tt * 28) + 42) / SR) * np.exp(-tt * 12) * .55
                if q % 2 == 0 or m['beat'] == 2: add(L, kick, tq); add(R, kick, tq)
                hh = hp_fast(noise(int(.05 * SR)), 6000) * env_ad(int(.05 * SR), .0005, .012) * .12
                add(L, hh, tq + beat / 2); add(R, hh, tq + beat / 2)
    out = np.stack([L, R], 1)
    fade = np.minimum(1, np.arange(n) / (1.2 * SR)) * np.minimum(1, (n - np.arange(n)) / (1.5 * SR)); out *= fade[:, None]
    return out[: int((dur + .5) * SR)].astype(np.float32)

def load_voice(path, n):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    v = np.frombuffer(raw, dtype=np.float32).copy(); v = np.pad(v, (0, max(0, n - len(v))))[:n]; return v

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('proj'); ap.add_argument('--voice'); ap.add_argument('--mood', default='curious')
    ap.add_argument('--music-db', type=float, default=-20); ap.add_argument('--no-auto-sfx', action='store_true'); ap.add_argument('--out')
    a = ap.parse_args(); tl = json.load(open(os.path.join(a.proj, 'build', 'timeline.json')))
    dur = tl['duration']; n = int((dur + .3) * SR)
    mus = music(dur, a.mood); mus = np.pad(mus, ((0, max(0, n - len(mus))), (0, 0)))[:n]
    mus *= 10 ** (a.music_db / 20) / (np.sqrt((mus ** 2).mean()) + 1e-9) * .12 / .12
    fx = np.zeros((n, 2), np.float32)
    def put(name, t, vol=1.0, dur_=None):
        x = sfx(name, vol, dur_); s = int(t * SR); e = min(n, s + len(x))
        if 0 <= s < n: fx[s:e] += x[:e - s, None]
    for sh in tl['shots']:
        if not a.no_auto_sfx and sh['i'] > 0: put('whoosh', max(0, sh['t0'] - .12), .35)
        for e in sh['sfx']:
            nm, at, vol = (e, 0, 1.0) if isinstance(e, str) else (e['n'], e.get('at', 0), e.get('vol', 1.0))
            put(nm, sh['t0'] + at, vol)
    for e in tl.get('alat_sfx', []): put(e['n'], e['t'], e.get('vol', 1.0), e.get('dur'))  # sinkron dengan simulasi fisika
    voice = None
    if a.voice:
        voice = load_voice(a.voice, n); win = int(.05 * SR); e = np.sqrt(np.convolve(voice ** 2, np.ones(win) / win, 'same'))
        e = np.convolve(e / (e.max() + 1e-9), np.ones(int(.25 * SR)) / int(.25 * SR), 'same'); duck = 1 - .7 * np.clip(e * 4, 0, 1)
        mus *= duck[:, None]
    mix = mus + fx * (10 ** (-8 / 20))
    if voice is not None: mix = mix + np.stack([voice, voice], 1) * (10 ** (-3 / 20))
    mix = np.tanh(mix * 1.1) * .95
    out = a.out or os.path.join(a.proj, 'build', 'mix.wav'); raw = (mix * 32767).astype('<i2').tobytes()
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=9', out], input=raw); print('tersimpan', out, '(%.1f detik)' % (n / SR))
