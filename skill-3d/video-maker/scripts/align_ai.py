"""Waktu tiap kata yang diukur dari rekaman: forced alignment CTC dengan model pengenal suara
Omnilingual ASR (Meta, 300M CTC int8, lewat rilis GitHub sherpa-onnx). Jalan di CPU, butuh onnxruntime.
Dipakai oleh align.py. Model (~290 MB unduhan) diambil sekali:  python3 align.py --unduh-model
"""
import hashlib, os, re, subprocess, sys, tarfile
import numpy as np

NAMA = 'sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12'
URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/' + NAMA + '.tar.bz2'
SHA256 = 'cdcd0559c7c73efed54209a926e321afc914d046c5fdbf3665f00dc78180e5ed'  # arsip yang sudah diuji
FRAME = .02

def folder_model():
    for d in (os.environ.get('VIDEO_MAKER_ASR'), os.path.join(os.path.expanduser('~'), '.cache', 'video-maker', NAMA)):
        if d and os.path.exists(os.path.join(d, 'model.int8.onnx')): return d
    return None

def unduh():
    d = os.path.join(os.path.expanduser('~'), '.cache', 'video-maker'); os.makedirs(d, exist_ok=True); f = os.path.join(d, 'asr.tar.bz2')
    subprocess.run(['curl', '-fL', '--retry', '3', '-o', f, URL], check=True)
    h = hashlib.sha256()
    with open(f, 'rb') as g:
        for b in iter(lambda: g.read(1 << 20), b''): h.update(b)
    if h.hexdigest() != SHA256: os.remove(f); raise RuntimeError('isi unduhan model tidak cocok dengan sidik yang diharapkan')
    with tarfile.open(f) as t: t.extractall(d, filter='data')
    os.remove(f); print('model ada di', os.path.join(d, NAMA))

ANGKA = 'nol satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas'.split()
def terbilang(n):
    if n < 12: return ANGKA[n]
    if n < 20: return ANGKA[n - 10] + 'belas'
    for batas, satuan, se in ((100, 10, 'puluh'), (1000, 100, 'ratus'), (10**6, 1000, 'ribu'), (10**9, 10**6, 'juta')):
        if n < batas:
            a, b = divmod(n, satuan)
            depan = ('se' + se) if a == 1 and se != 'juta' else terbilang(a) + se
            return depan + (terbilang(b) if b else '')
    return str(n)

def ejaan(w):
    w = re.sub(r'\d+', lambda m: terbilang(int(m.group())), w.lower().replace('%', 'persen'))
    return ''.join(c for c in w if c.isalpha())

def logprob(x, model, gaps):
    """log-probabilitas per 20 ms; rekaman panjang dipotong di jeda napas (<= 28 detik per potongan)."""
    import onnxruntime as ort
    s = ort.InferenceSession(os.path.join(model, 'model.int8.onnx'), providers=['CPUExecutionProvider'])
    n = len(x); potong = [0]; tengah = [int((a + b) / 2 * 16000) for a, b in gaps]
    while n - potong[-1] > 28 * 16000:
        c = [t for t in tengah if potong[-1] + 8 * 16000 < t <= potong[-1] + 28 * 16000]
        potong.append(c[-1] if c else potong[-1] + 28 * 16000)
    potong.append(n); hasil = []
    for a, b in zip(potong[:-1], potong[1:]):
        a = a // 320 * 320; b = n if b == n else b // 320 * 320
        y = x[a:b]; y = (y - y.mean()) / np.sqrt(y.var() + 1e-5)
        z = s.run(None, {s.get_inputs()[0].name: y[None].astype(np.float32)})[0][0]
        m = (b - a) // 320
        z = z[:m] if len(z) >= m else np.concatenate([z, np.repeat(z[-1:], m - len(z), 0)])
        z = z - z.max(1, keepdims=True); hasil.append(z - np.log(np.exp(z).sum(1, keepdims=True)))
    return np.concatenate(hasil)

def viterbi(lp, ids, boleh_lewat):
    """CTC forced alignment. Mengembalikan, per token, daftar bingkai yang memancarkannya.
    Token bertanda boleh_lewat (spasi antar kata) tidak wajib diucapkan."""
    lab = [0]
    for i in ids: lab += [i, 0]
    S = len(lab); T = len(lp); lab = np.array(lab)
    lompat = np.zeros(S, bool); lewati = np.zeros(S, bool)
    for k in range(1, len(ids)):  # dari token sebelumnya langsung (tanpa blank) bila hurufnya beda
        if ids[k] != ids[k - 1]: lompat[2 * k + 1] = True
    for k in range(1, len(ids)):  # melewati spasi: dari token k-2 / blank sebelum spasi
        if boleh_lewat[k - 1]: lewati[2 * k + 1] = True
    D = np.full(S, -np.inf); D[0] = lp[0, 0]; D[1] = lp[0, ids[0]]; B = np.zeros((T, S), np.int8)
    for t in range(1, T):
        c = np.full((5, S), -np.inf)
        c[0] = D; c[1, 1:] = D[:-1]
        c[2, 2:] = np.where(lompat[2:], D[:-2], -np.inf)
        c[3, 3:] = np.where(lewati[3:], D[:-3], -np.inf)   # dari blank sebelum spasi
        c[4, 4:] = np.where(lewati[4:], D[:-4], -np.inf)   # dari huruf sebelum spasi
        B[t] = c.argmax(0); D = c.max(0) + lp[t, lab]
    s = S - 1 if D[S - 1] >= D[S - 2] else S - 2
    mundur = (0, 1, 2, 3, 4); bingkai = [[] for _ in ids]
    for t in range(T - 1, -1, -1):
        if s % 2: bingkai[s // 2].append(t)
        s -= mundur[B[t, s]]
    return [f[::-1] for f in bingkai]

def selaraskan(toks, x, model, db, hop, gaps):
    """toks = kata naskah, x = suara 16 kHz mono, db/hop/gaps = selubung dari align.py."""
    kamus = {}
    for l in open(os.path.join(model, 'tokens.txt'), encoding='utf-8'):
        t, i = l.rstrip('\n').rsplit(' ', 1); kamus[t] = int(i)
    lp = logprob(x, model, gaps)
    ids, lewat, milik = [], [], []
    for k, w in enumerate(toks):
        huruf = [kamus[c] for c in ejaan(w) if c in kamus]
        if not huruf: continue
        if ids: ids.append(kamus[' ']); lewat.append(True); milik.append(-1)
        ids += huruf; lewat += [False] * len(huruf); milik += [k] * len(huruf)
    bingkai = viterbi(lp, ids, lewat)
    rentang = [None] * len(toks); yakin = [[] for _ in toks]
    for i, f, k in zip(ids, bingkai, milik):
        if k < 0 or not f: continue
        r = rentang[k]; rentang[k] = (f[0], f[-1]) if r is None else (r[0], f[-1])
        yakin[k].append(float(np.exp(lp[f, i].max())))
    peak = np.percentile(db, 95); thr = max(np.percentile(db, 8) + 7, peak - 30); suara = db > thr
    out = []
    for k, w in enumerate(toks):
        if rentang[k] is None:  # tanpa huruf yang dikenal: sisipkan setelah kata sebelumnya
            s = out[-1]['e'] if out else 0.0; out.append({'w': w, 's': s, 'e': s + .2}); continue
        s, e = rentang[k][0] * FRAME, (rentang[k][1] + 1) * FRAME
        # awal kata sesudah jeda: rapatkan ke saat suara benar-benar mulai
        i = int(round(s / hop))
        for j in range(max(1, i - 6), min(len(suara) - 3, i + 7)):
            if not suara[j - 1] and suara[j:j + 3].all() and (not out or j * hop >= out[-1]['e'] - .03): s = j * hop; break
        out.append({'w': w, 's': s, 'e': max(e, s + .06), 'p': round(float(np.mean(yakin[k])), 2)})
    for k, o in enumerate(out):  # akhir kata: teruskan selama suara masih ada, paling jauh ke kata berikutnya
        batas = out[k + 1]['s'] if k + 1 < len(out) else len(db) * hop
        j = int(o['e'] / hop)
        while j < len(suara) and suara[j] and j * hop < batas and j * hop < o['e'] + .25: j += 1
        o['e'] = round(min(max(o['e'], j * hop), batas), 3); o['s'] = round(o['s'], 3)
    return out
