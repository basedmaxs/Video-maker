#!/usr/bin/env python3
"""Campur suara Anda + musik latar (mengikuti cerita) + efek suara earshot -> mix.wav. Tanpa kredit.

  python3 audio.py PROYEK --voice suara.mp3 --mood curious
  python3 audio.py PROYEK --mood tense            (tanpa suara: hanya musik + efek)
Butuh build/timeline.json (render.py timeline PROYEK) dan earshot (lihat bunyi.py).

PROYEK/audio.json (opsional, disarankan) mengatur suara menurut cerita:
  {"bpm": 108,
   "musik":  [[shot, jenis, lapis, "cap"?], ...]   # berlaku mulai shot itu sampai entri berikutnya
   "ambien": {"nama_set": ["ID earshot", dB], ...},
   "efek":   [[shot, detik, nama, dB, {"dur":..,"rendah":..,"tinggi":..,"seed":..}?], ...],
   "whoosh_potongan": false}
Nomor shot mulai dari 1; detik dihitung dari awal shot (boleh negatif).
"""
import os, re, json, subprocess, argparse
import numpy as np
import bunyi, musik
from bunyi import SR, db

def load_voice(path, n):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, dtype=np.float32).copy(); return np.pad(v, (0, max(0, n - len(v))))[:n]

def taruh(trek, x, t, gain):
    s = int(round(t * SR))
    if s < 0: x = x[-s:]; s = 0
    e = min(len(trek), s + len(x))
    if s < e: trek[s:e] += x[:e - s] * db(gain)

def bagian_musik(desain, shots, durasi):
    """entri per shot -> rentang waktu; entri berurutan dengan jenis sama digabung (kecuali bertanda cap)."""
    out = []
    for i, e in enumerate(desain):
        t0 = shots[e[0] - 1]['t0']; t1 = shots[desain[i + 1][0] - 1]['t0'] if i + 1 < len(desain) else durasi
        jenis, lapis, cap = e[1], e[2] if len(e) > 2 else 1, len(e) > 3 and e[3] == 'cap'
        if out and not cap and out[-1][2] == jenis and out[-1][3] == lapis: out[-1][1] = t1
        else: out.append([t0, t1, jenis, lapis, cap])
    return out

def ambien(n, shots, peta):
    """latar per set (burung, jangkrik, kota jauh), menyambung dan memudar saat tempat berganti."""
    trek = np.zeros((n, 2), np.float32); rentang = []
    for sh in shots:
        a = peta.get(sh.get('set'))
        a = tuple(a) if a else None
        if rentang and rentang[-1][2] == a: rentang[-1][1] = sh['t1']
        else: rentang.append([sh['t0'], sh['t1'], a])
    for t0, t1, a in rentang:
        if not a: continue
        d = t1 - t0 + .4; x = bunyi.fade(bunyi.ulang(bunyi.ambil(a[0], 0), d), .4, .4)
        taruh(trek, x, t0 - .2, a[1])
    return trek

TRIM_ALAT = {'gerinda': 4, 'bor': 4, 'las': -3}  # alat yang bunyinya terlalu lemah / terlalu tajam

def kekerasan(f):
    r = subprocess.run(['ffmpeg', '-nostats', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True)
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr)[-1])

def rms(x): return float(np.sqrt(np.mean(np.square(x)) + 1e-12))

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('proj'); ap.add_argument('--voice'); ap.add_argument('--mood', default='curious')
    ap.add_argument('--music-db', type=float, default=0, help='geser kekerasan musik (dB)'); ap.add_argument('--sfx-db', type=float, default=0)
    ap.add_argument('--no-auto-sfx', action='store_true'); ap.add_argument('--out'); ap.add_argument('--stem', action='store_true', help='simpan juga trek musik dan efek terpisah')
    a = ap.parse_args(); tl = json.load(open(os.path.join(a.proj, 'build', 'timeline.json')))
    pj = os.path.join(a.proj, 'audio.json'); desain = json.load(open(pj)) if os.path.exists(pj) else {}
    shots = tl['shots']; dur = tl['duration']; n = int((dur + .3) * SR); bunyi.reset()

    # ---- musik
    if desain.get('musik'):
        bagian = bagian_musik(desain['musik'], shots, dur); bpm = desain.get('bpm', 108)
    else:
        jenis, lapis, bpm = musik.MOODS.get(a.mood, musik.MOODS['curious']); bagian = [[0, dur, jenis, lapis, False]]
    mus = musik.susun(bagian, dur, bpm)[:n]; mus = np.pad(mus, ((0, n - len(mus)), (0, 0)))

    # ---- efek
    fx = np.zeros((n, 2), np.float32)
    ganti = desain.get('whoosh_potongan', not desain)
    for sh in shots:
        if ganti and not a.no_auto_sfx and sh['i'] > 0: taruh(fx, bunyi.sfx('whoosh'), sh['t0'] - .12, -12)
        for e in sh['sfx']:
            nm, at, vol = (e, 0, 1.0) if isinstance(e, str) else (e['n'], e.get('at', 0), e.get('vol', 1.0))
            taruh(fx, bunyi.sfx(nm), sh['t0'] + at, -6 + 20 * np.log10(max(vol, .01)))
    for e in desain.get('efek', []):
        o = e[4] if len(e) > 4 else {}
        taruh(fx, bunyi.sfx(e[2], o.get('dur'), o.get('seed', 0), o.get('rendah'), o.get('tinggi')), shots[e[0] - 1]['t0'] + e[1], e[3])
    motor = {}  # bunyi alat: sinkron dengan simulasi fisika
    for e in tl.get('alat_sfx', []):
        taruh(fx, bunyi.sfx(e['n'], e.get('dur')), e['t'], -5 + TRIM_ALAT.get(e['n'], 0) + 20 * np.log10(max(e.get('vol', 1.0), .01)))
        if e['n'] in ('gerinda', 'bor'):
            sh = max(i for i, s in enumerate(shots) if s['t0'] <= e['t'])
            r = motor.setdefault((e['n'], sh), [e['t'], e['t']]); r[1] = max(r[1], e['t'] + e.get('dur', .3))
    for (nm, _), (t0, t1) in motor.items():  # motor tetap berputar di antara dua sentuhan, lalu melambat
        id = 'grinder/angle' if nm == 'gerinda' else 'drill/electric'; x = bunyi.ambil(id, 0)
        taruh(fx, bunyi.potong(x, 0, .5, .05, .08), t0 - .42, -17)
        taruh(fx, bunyi.fade(bunyi.ulang(x[int(.6 * SR):int(1.9 * SR)], t1 - t0 + .1), .05, .1), t0, -20)
        if nm == 'gerinda': taruh(fx, bunyi.potong(x, 2.1, .9, .05, .4), t1, -12)
    amb = ambien(n, shots, desain.get('ambien', {}))

    # ---- campur: suara narator di depan, musik dan latar mengalah saat ia bicara
    voice = None; acuan = .08
    mus *= db(-30) / rms(mus[np.abs(mus).max(1) > 1e-4])
    if a.voice:
        voice = load_voice(a.voice, n); win = int(.02 * SR)
        e = np.sqrt(np.convolve(voice ** 2, np.ones(win) / win, 'same')); bicara = e > .12 * np.percentile(e, 98)
        acuan = rms(voice[bicara])
        from scipy.ndimage import maximum_filter1d, uniform_filter1d
        tahan = uniform_filter1d(maximum_filter1d(bicara.astype(np.float32), int(.35 * SR)), int(.25 * SR))  # tidak "memompa" di jeda pendek
        mus *= (acuan / .08 * db(4 - 7 * tahan))[:, None]
        amb *= (acuan / .08 * db(-4 * tahan))[:, None]
        fx *= acuan / .08 * db(-4)
    mus *= db(a.music_db); fx *= db(a.sfx_db)
    mix = mus + fx + amb
    if voice is not None: mix = mix + voice[:, None]

    out = a.out or os.path.join(a.proj, 'build', 'mix.wav')
    def tulis(x, f, af=None):
        cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-'] + (['-af', af] if af else []) + ['-ar', str(SR), '-c:a', 'pcm_s16le', f]
        subprocess.run(cmd, input=x.astype('<f4').tobytes(), check=True)
    # keras akhir -15 LUFS dengan satu penguatan tetap (tidak mengubah imbangan), puncak ditahan di -1,5 dB
    tulis(mix * .5, out); naik = -15 - kekerasan(out)
    tulis(mix * .5, out, 'volume=%.2fdB,alimiter=limit=0.84:level=false:attack=3:release=60' % naik)
    if a.stem:
        for nama, x in (('musik', mus), ('efek', fx + amb)): tulis(np.clip(x, -1, 1), os.path.join(a.proj, 'build', 'stem_%s.wav' % nama))
    print('tersimpan', out, '(%.1f detik, %d bagian musik, %d efek cerita, %d bunyi alat)' % (n / SR, len(bagian), len(desain.get('efek', [])), len(tl.get('alat_sfx', []))))
