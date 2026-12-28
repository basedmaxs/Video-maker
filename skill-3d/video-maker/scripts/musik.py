"""Musik latar yang mengikuti alur cerita. Disusun di sini (komposisi sendiri), dibunyikan dengan
instrumen earshot (note/*, drum). Bebas dipakai, tanpa kredit.

susun(bagian, durasi, bpm) dengan bagian = [(mulai, selesai, jenis, lapis, cap)]:
  jenis : buka kerja masalah misteri berat teliti panas dingin selesai peringatan
  lapis : 1..5, instrumen bertambah seiring benda yang dirakit makin lengkap (untuk 'kerja')
  cap   : True = nada "berhasil" di awal bagian (dipakai saat narasi menyebut "Itulah ...")
"""
import numpy as np
from bunyi import SR, ambil, fade, saring, db

_NAMA = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def nada(m): return _NAMA[m % 12] + str(m // 12 - 1)

# akor: (bas, nada-nada)
C = (36, [60, 64, 67]); G = (43, [59, 62, 67]); Am = (45, [60, 64, 69]); F = (41, [60, 65, 69])
Dm = (38, [57, 62, 65]); E = (40, [56, 59, 64]); Bb = (46, [58, 62, 65]); A = (45, [57, 61, 64])
AKOR = {'buka': [C, F], 'kerja': [C, G, Am, F], 'masalah': [Am, E], 'misteri': [Am, F], 'berat': [Am, G, F, G],
        'teliti': [F, G], 'panas': [Am, E], 'dingin': [F, C], 'selesai': [F, G, C], 'peringatan': [Dm, Bb, A, Dm]}

# tema pemanggang: (ketukan, nada) per birama; muncul di pembuka, saat merakit, dan di akhir
TEMA = [[(0, 76), (1, 79), (1.5, 81), (2.5, 79), (3, 76)], [(0, 74), (1, 76), (1.5, 79), (2.5, 76), (3, 74)],
        [(0, 72), (1, 76), (1.5, 81), (2.5, 79), (3, 76)], [(0, 77), (1, 81), (1.5, 79), (2.5, 76), (3, 74)]]

class Trek:
    def __init__(self, n): self.x = np.zeros((n, 2), np.float32)
    def add(self, t, x, g=0.0, pan=0.0, lama=None, lepas=.12):
        s = int(round(t * SR))
        if lama is not None and int(lama * SR) < len(x): x = fade(x[:int(lama * SR)], .002, min(lepas, lama * .6))
        if s >= len(self.x) or s < 0: return
        e = min(len(self.x), s + len(x))
        self.x[s:e, 0] += x[:e - s, 0] * db(g) * min(1, 1 - pan); self.x[s:e, 1] += x[:e - s, 1] * db(g) * min(1, 1 + pan)

def susun(bagian, durasi, bpm=108):
    n = int((durasi + 1.5) * SR); T = 60 / bpm
    total = Trek(n); birama_kerja = 0; cap_ke = 0
    for mulai, selesai, jenis, lapis, cap in bagian:
        if jenis not in AKOR: raise SystemExit('jenis musik tidak dikenal: ' + jenis)
        lama = selesai - mulai; tr = Trek(int((lama + 1.6) * SR))

        def main(beat, inst, m=None, g=0.0, panjang=None, pan=0.0):
            t = beat * T
            if t >= lama - .03: return
            if m is not None and inst != 'note/upright_bass' and m < 48: m += 12  # earshot salah membaca nada di bawah C3
            x = ambil(inst, 0, pitch=nada(m)) if m is not None else ambil(inst, 0)
            tr.add(t, x, g, pan, None if panjang is None else panjang * T)

        nbar = int(np.ceil(lama / (4 * T)))
        awal = birama_kerja if jenis == 'kerja' else 0
        for b in range(nbar):
            bas, akor = AKOR[jenis][(awal + b) % len(AKOR[jenis])]; o = 4 * b
            if jenis == 'buka':
                main(o, 'note/upright_bass', bas, -2, 2); main(o + 2, 'note/upright_bass', bas + 7, -4, 2)
                for q, m in TEMA[b % 4]: main(o + q, 'note/marimba', m, -3, 1)
                for q in (1, 3): main(o + q, 'snap/finger', g=-10)
                for q in range(8): main(o + q / 2, 'note/muted_guitar', akor[q % 3], -12, .5, -.4)
            elif jenis == 'kerja':
                pola = [0, 2, 1, 2, 0, 2, 1, 2]
                for q in range(8): main(o + q / 2, 'note/pizzicato', akor[pola[q]], -8 - 3 * (q % 2), .55, -.3)
                main(o, 'note/upright_bass', bas, -2, 1.6); main(o + 2, 'note/upright_bass', bas + 7, -4, 1.6)
                if lapis >= 2:
                    for q in range(8): main(o + q / 2, 'shaker/tick', g=-16 - 5 * (q % 2 == 0), panjang=.45, pan=.45)
                if lapis >= 3:
                    main(o, 'kick/soft', g=-6); main(o + 2, 'kick/soft', g=-8); main(o + 1, 'rim/click', g=-12, pan=.2); main(o + 3, 'rim/click', g=-12, pan=.2)
                if lapis >= 4:
                    for q, m in TEMA[(awal + b) % 4]: main(o + q, 'note/marimba', m, -8, 1, .15)
                if lapis >= 5:
                    for k, m in enumerate(akor): main(o + k * .03, 'note/electric_piano', m, -15, 3.8, (k - 1) * .3)
            elif jenis == 'masalah':
                for q, m in ((0, akor[2]), (.5, akor[2] - 1), (1, akor[1]), (2, akor[0])): main(o + q, 'note/pizzicato', m, -6, .7, -.15)
                main(o, 'note/upright_bass', bas, -3, 1.5); main(o + 2.5, 'note/upright_bass', bas - 1, -6, 1)
                for q in range(4): main(o + q, 'note/wood_block', 79 if q % 2 else 74, -15, pan=.35)
            elif jenis == 'misteri':
                for k, m in enumerate(akor): main(o + k * .75, 'note/felt_piano', m, -8, 3.5, (k - 1) * .35)
                main(o, 'note/upright_bass', bas, -5, 3.5); main(o + 2.5, 'note/vibraphone', akor[2] + 14, -13, 1.5, .4)
            elif jenis == 'berat':
                for q in range(4):
                    main(o + q, 'note/upright_bass', bas if q % 2 == 0 else bas + 7, -1, .9)
                    main(o + q, 'tom/floor' if q % 2 == 0 else 'frame_drum/deep', g=-5 if q % 2 == 0 else -8)
                    main(o + q + .75, 'note/pizzicato', akor[q % 3] - 12, -9, .5)
                main(o + 3.5, 'tom/floor', g=-9)
            elif jenis == 'teliti':
                for q in range(8): main(o + q / 2, 'note/music_box' if q % 2 == 0 else 'note/wood_block', akor[(q // 2) % 3] + 12 if q % 2 == 0 else 81, -12 if q % 2 == 0 else -17, .6, -.3 if q % 2 == 0 else .3)
                main(o, 'note/felt_piano', bas + 12, -10, 3.5)
            elif jenis == 'panas':
                for q in range(16): main(o + q / 4, 'note/pizzicato', akor[q % 3] + 12 * (q // 8), -12 + q * .45, .3, -.2)
                for q in range(8): main(o + q / 2, 'kick/soft', g=-10)
            elif jenis == 'dingin':
                for q in range(6): main(o + q * .5, 'note/glockenspiel', akor[2 - q % 3] + 24 - 12 * (q // 3), -15, 1.2, .3)
                main(o, 'note/electric_piano', bas + 12, -12, 3.5)
            elif jenis == 'selesai':
                if b == 0:
                    for k, m in enumerate([60, 64, 67, 72, 76, 79]): main(k * .25, 'note/marimba', m, -5, 2)
                    for k, m in enumerate([72, 76, 79, 84]): main(1.5 + k * .12, 'note/glockenspiel', m, -13, 2.5, .3)
                    main(0, 'note/upright_bass', 36, -1, 3); main(0, 'kick/soft', g=-5); main(1.5, 'clap/group', g=-9)
            elif jenis == 'peringatan':
                for k, m in enumerate(akor): main(o + k * .04, 'note/felt_piano', m - 12, -6, 3.9, (k - 1) * .3)
                main(o, 'note/upright_bass', bas - 12 if bas > 43 else bas, -2, 3.5)
                main(o, 'note/tubular_bell', akor[0] + 12, -15, 3.8)
                for q in (0, .5, 2, 2.5): main(o + q, 'kick/soft', g=-7 if q % 2 == 0 else -11)  # degup
        if jenis == 'kerja': birama_kerja += nbar
        if cap:  # "Itulah ...": nada berhasil, makin tinggi tiap benda baru
            naik = [0, 2, 4, 5, 7][min(cap_ke // 2, 4)]; cap_ke += 1
            for k, m in enumerate([72, 76, 79]):
                tr.add(.05 + k * .11, ambil('note/glockenspiel', 0, pitch=nada(m + naik)), -12, .2, 1.4)
                tr.add(.05 + k * .11, ambil('note/marimba', 0, pitch=nada(m + naik - 12)), -9, -.2, 1.0)
        # ekor pendek supaya pergantian suasana mulus
        x = tr.x; ekor = .28 if jenis != 'peringatan' else 1.4
        x = fade(x[:int((lama + ekor) * SR)], .01, ekor + .05)
        s = int(mulai * SR); e = min(n, s + len(x)); total.x[s:e] += x[:e - s]
    return fade(total.x, .05, 1.2)

# mood untuk proyek tanpa audio.json: satu jenis untuk seluruh video
MOODS = {'curious': ('teliti', 3, 104), 'playful': ('kerja', 4, 112), 'tense': ('panas', 3, 96),
         'mystery': ('misteri', 2, 80), 'epic': ('berat', 4, 112), 'chill': ('misteri', 2, 88)}
