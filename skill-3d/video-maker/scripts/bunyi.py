"""Mesin efek suara memakai earshot (https://github.com/Leonxlnx/earshot): tidak perlu kredit atau lisensi.

Pasang dari GitHub, BUKAN dari PyPI (paket 'earshot' di PyPI adalah proyek lain):
  pip install "earshot @ git+https://github.com/Leonxlnx/earshot@613c86743cc912c1dbbbf7a8c54ac472184b5b05"

sfx(nama, dur) -> array stereo float32 48 kHz. Nama boleh: nama pendek di NAMA / KHUSUS, atau ID earshot
apa pun yang berisi '/' (lihat `earshot sounds --search ...`).
"""
from functools import lru_cache
import numpy as np
from scipy.signal import butter, sosfilt
try:
    from earshot.sounds import registry
except ImportError:
    raise SystemExit('earshot belum terpasang: pip install "earshot @ git+https://github.com/Leonxlnx/earshot" (jangan dari PyPI)')

SR = 48000

# ------------------------------------------------------------------ bahan dasar
@lru_cache(maxsize=512)
def ambil(id, seed=0, pitch=None, lufs=-18.0, loop=None):
    """satu rekaan dari katalog earshot, kekerasan seragam (momentary max = lufs)."""
    kw = {}
    if pitch: kw['pitch'] = pitch
    if loop is not None: kw['loop'] = loop
    y, _ = registry.render(id, seed=seed, lufs=lufs, check=False, **kw)
    y = np.asarray(y, np.float32)
    if y.ndim == 1: y = np.stack([y, y], 1)
    puncak = np.abs(y).max()
    if puncak > .5: y = y * np.float32(.5 / puncak)  # bunyi sangat pendek jadi terlalu tajam bila hanya disamakan kekerasannya
    y.setflags(write=False)
    return y

def fade(x, masuk=.004, keluar=.03):
    x = np.array(x, np.float32); n = len(x)
    a = min(n, max(1, int(masuk * SR))); b = min(n, max(1, int(keluar * SR)))
    x[:a] *= np.linspace(0, 1, a, dtype=np.float32)[:, None]
    x[n - b:] *= np.linspace(1, 0, b, dtype=np.float32)[:, None]
    return x

def potong(x, mulai, lama, masuk=.004, keluar=.04):
    s = int(mulai * SR); return fade(x[s:s + max(1, int(lama * SR))], masuk, keluar)

def ulang(x, lama, silang=.15):
    """sambung bahan dengan crossfade sampai sepanjang `lama` detik."""
    n = int(lama * SR); c = int(min(silang * SR, len(x) // 3)); out = np.array(x, np.float32)
    while len(out) < n:
        r = np.linspace(0, 1, c, dtype=np.float32)[:, None]
        out = np.concatenate([out[:-c], out[-c:] * np.sqrt(1 - r) + x[:c] * np.sqrt(r), x[c:]])
    return out[:n].copy()

def saring(x, rendah=None, tinggi=None):
    """rendah = lowpass Hz, tinggi = highpass Hz."""
    if rendah: x = sosfilt(butter(2, rendah, 'lowpass', fs=SR, output='sos'), x, axis=0)
    if tinggi: x = sosfilt(butter(2, tinggi, 'highpass', fs=SR, output='sos'), x, axis=0)
    return x.astype(np.float32)

def db(v): return 10 ** (v / 20)

def campur(*lapis):
    """lapis = (array, offset_detik, gain_db)."""
    n = max(int(o * SR) + len(x) for x, o, _ in lapis); out = np.zeros((n, 2), np.float32)
    for x, o, g in lapis:
        s = int(o * SR); out[s:s + len(x)] += x * db(g)
    return out

# ------------------------------------------------------------------ efek khusus (disusun dari bahan earshot)
_hitung = {}
def _giliran(nama, n):  # pukulan berurutan memakai rekaman yang berbeda
    k = _hitung.get(nama, 0); _hitung[nama] = k + 1; return k % n

def reset(): _hitung.clear()

def palu_logam(dur=None):
    k = _giliran('palu', 3)
    return campur((potong(ambil('pot/clang', k), .08, .45, .002, .2), 0, -2),
                  (ambil('hit/metal', k), 0, -9), (ambil('thump/soft', k), 0, -4))

def palu_kayu(dur=None):
    k = _giliran('palu_kayu', 4)
    return campur((potong(ambil('hammer/nail', 0), (.03, .555, 1.105, 1.70)[k], .32, .002, .08), 0, 1),
                  (ambil('thump/soft', k), 0, -8))

def _mesin(id, mulai, akhir, dur, nama):
    d = max(.1, dur or .5); x = ambil(id, 0)
    bahan = x[int(mulai * SR):int(akhir * SR)]
    geser = _giliran(nama, 4) * .19
    s = int(geser * SR)
    return fade(ulang(bahan[s:], d), .025, .06)

def gerinda(dur=None): return _mesin('grinder/angle', .5, 2.0, dur, 'gerinda')
def bor(dur=None): return _mesin('drill/electric', .4, 3.2, dur, 'bor')

def las(dur=None):
    """earshot tidak punya suara las: desis + letupan logam rapat + dengung trafo, semuanya bahan earshot."""
    d = max(.15, dur or .6); n = int(d * SR)
    desis = saring(ulang(potong(ambil('pan/sizzle', 1, loop=False), .8, 2.4), d), tinggi=2200)
    out = desis * db(-1)
    r = np.random.RandomState(31 + _giliran('las', 16)); butir = [saring(potong(ambil('tick/metal', k), 0, .02, .0005, .008), rendah=7500) for k in range(4)]
    for _ in range(int(d * 75)):
        b = butir[r.randint(4)]; s = r.randint(0, max(1, n - len(b)))
        out[s:s + len(b)] += b[:n - s] * db(r.uniform(-16, 2))
    hum = ulang(potong(ambil('note/reese_bass', 0, pitch='G2'), .1, .7), d)
    out += saring(hum, rendah=600) * db(-16)
    return fade(out, .01, .05)

def arang(dur=None):
    """arang dituang: puluhan bongkah kecil berjatuhan."""
    d = dur or .9; n = int((d + .4) * SR); out = np.zeros((n, 2), np.float32); r = np.random.RandomState(5)
    bahan = [ambil('knock/wood', k) for k in range(4)] + [potong(ambil('step/gravel', k), 0, .14) for k in range(4)]
    for i in range(int(d * 45)):
        b = bahan[r.randint(len(bahan))]; t = d * r.beta(1.6, 2.2); s = int(t * SR)
        out[s:s + len(b)] += b[:n - s] * db(r.uniform(-14, -2))
    return out

def seret(dur=None):
    """benda logam berat digeser di tanah."""
    d = dur or 3.0
    gesek = saring(ulang(potong(ambil('skateboard/roll', 2), 2.0, 2.2), d), rendah=900)
    out = gesek * db(2); n = len(out); r = np.random.RandomState(9)
    t = 0.0
    while t < d - .2:
        b = saring(potong(ambil('step/gravel', r.randint(4)), 0, .2), rendah=2500); s = int(t * SR)
        out[s:s + len(b)] += b[:n - s] * db(r.uniform(-10, -4)); t += r.uniform(.14, .3)
    lfo = (.72 + .28 * np.sin(2 * np.pi * 1.7 * np.arange(n) / SR)).astype(np.float32)[:, None]  # dorongan berirama
    return fade(out * lfo, .12, .25)

def kuas(dur=None):
    return saring(ambil('slide/sweep', _giliran('kuas', 3)), rendah=5000)

def derit(dur=None):  # engsel / tutup logam dibuka
    return potong(ambil('door/creak', 0), .2, dur or .55, .04, .15)

def engkol(dur=None):  # cakram ventilasi diputar
    k = _giliran('engkol', 3)
    return potong(ambil('ratchet/wrench', 0), (.40, 1.11, 1.95)[k], dur or .34, .005, .06)

def dentang(dur=None):  # drum atau tutup baja berbenturan
    return campur((potong(ambil('pot/clang', 1), .08, .9, .002, .3), 0, 0), (ambil('boom/short', 0), 0, -8),
                  (saring(potong(ambil('metal/drop', 0), 0, .5, .002, .2), rendah=4000), .01, -8))

KHUSUS = {'palu': palu_logam, 'palu_kayu': palu_kayu, 'gerinda': gerinda, 'las': las, 'bor': bor, 'arang': arang,
          'seret': seret, 'kuas': kuas, 'derit': derit, 'engkol': engkol, 'dentang': dentang}

# nama lama di story.js tetap berlaku
NAMA = {'pop': 'pop/soft', 'whoosh': 'whoosh/soft', 'boom': 'boom/deep', 'ding': 'notify/single', 'ting': 'note/triangle',
        'tick': 'tick/soft', 'camera': 'success/shutter', 'alarm': 'timer/done', 'siren': 'warning/pulse',
        'cash': 'purchase/chime', 'zap': 'whoosh_fast/crisp', 'sparkle': 'like/twinkle', 'swoosh_up': 'swoosh/in',
        'thud': 'drop/sack', 'blip': 'ui_pop/blip', 'bubble': 'pop/bubble', 'laugh_pop': 'pro_pop/chirp'}

def sfx(nama, dur=None, seed=0, rendah=None, tinggi=None):
    if nama in KHUSUS:
        x = KHUSUS[nama](dur)
    else:
        id = NAMA.get(nama, nama)
        if '/' not in id:
            raise SystemExit('efek tidak dikenal: %s (pilihan: %s, atau ID earshot seperti door/creak)' % (nama, ' '.join(list(KHUSUS) + list(NAMA))))
        x = ambil(id, seed)
        if dur:  # bahan panjang dipotong / disambung sesuai lama adegan
            x = fade(ulang(x, dur), .05, .2) if dur > len(x) / SR else potong(x, 0, dur, .01, min(.2, dur / 3))
    return saring(x, rendah, tinggi) if (rendah or tinggi) else np.asarray(x, np.float32)
