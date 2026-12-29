#!/usr/bin/env python3
"""Buat words.json (waktu tiap kata) dari naskah di story.js + rekaman suara Anda.

  python3 align.py proyek/story.js proyek/suara.mp3 -o proyek/words.json
  python3 align.py proyek/story.js --estimate -o proyek/words.json      # tanpa suara (perkiraan)
  python3 align.py proyek/story.js suara.mp3 --srt subtitle.srt         # pakai subtitle (SRT) dari CapCut/Whisper

Cara kerja: tiap kata DIUKUR dari rekaman dengan model pengenal suara (align_ai.py), yang diunduh
otomatis dari GitHub saat pertama dipakai. Bila unduhan gagal atau memakai --tanpa-model, waktu hanya DIPERKIRAKAN dari jeda napas dan jumlah suku kata,
dan bisa meleset sampai lebih dari setengah detik (caption terlihat delay).
"""
import sys, os, re, json, subprocess, argparse, wave
import numpy as np
import align_ai

HERE = os.path.dirname(os.path.abspath(__file__))

def load_says(story):
    out = subprocess.run(['node', os.path.join(HERE, 'say.mjs'), story], capture_output=True, text=True)
    if out.returncode: sys.exit('Gagal membaca story.js:\n' + out.stderr)
    return json.loads(out.stdout)

def syll(w):
    w = re.sub(r'[^A-Za-z0-9]', '', w).lower()
    if not w: return 1.0
    if w.isdigit(): return max(1.0, len(w) * 1.6)
    n = len(re.findall(r'[aeiou]+', w))
    return max(1.0, n + 0.15 * max(0, len(w) - 6) * 0.3)

def pause_after(tok, last_in_shot):
    p = 0.0
    if re.search(r'[.!?…]["\')]*$', tok): p = 0.38
    elif re.search(r'[,;:—–-]["\')]*$', tok): p = 0.18
    if last_in_shot: p = max(p, 0.12)
    return p

def tokens(says):
    toks, shot_end = [], []
    for s in says:
        ws = s['say'].split()
        for k, w in enumerate(ws):
            toks.append(w); shot_end.append(k == len(ws) - 1)
    return toks, shot_end

def estimate(toks, shot_end, rate=3.9):  # suku kata per detik
    t = 0.25; out = []
    for w, se in zip(toks, shot_end):
        d = syll(w) / rate; out.append({'w': w, 's': round(t, 3), 'e': round(t + d, 3)}); t += d + pause_after(w, se)
    return out

def read_audio(path, sr=16000):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32), sr

def envelope(x, sr, hop=0.01):
    h = int(sr * hop); n = len(x) // h
    f = x[:n * h].reshape(n, h); rms = np.sqrt((f ** 2).mean(axis=1) + 1e-12)
    db = 20 * np.log10(rms + 1e-9)
    k = np.ones(3) / 3; return np.convolve(db, k, mode='same'), hop

def speech_gaps(db, hop, min_gap=0.11):
    peak = np.percentile(db, 95); floor = np.percentile(db, 8)
    thr = max(floor + 7, peak - 30)
    voiced = db > thr
    idx = np.where(voiced)[0]
    if len(idx) == 0: sys.exit('Tidak ada suara terdeteksi di rekaman.')
    a, b = idx[0], idx[-1]
    gaps = []; i = a
    while i <= b:
        if not voiced[i]:
            j = i
            while j <= b and not voiced[j]: j += 1
            if (j - i) * hop >= min_gap: gaps.append((i * hop, j * hop))
            i = j
        else: i += 1
    return a * hop, (b + 1) * hop, gaps

def align(toks, shot_end, audio):
    x, sr = read_audio(audio); db, hop = envelope(x, sr)
    s0, s1, gaps = speech_gaps(db, hop)
    w = [syll(t) for t in toks]; pa = [pause_after(t, se) for t, se in zip(toks, shot_end)]
    # satuan: suku kata; jeda dikonversi ke suku kata dengan laju rata-rata
    total_syl = sum(w); total_pause_s = sum(pa)
    rate = total_syl / max(0.5, (s1 - s0) - total_pause_s)  # suku/detik
    pw = [p * rate for p in pa]
    cum = np.cumsum([0] + [a + b for a, b in zip(w, pw)])  # batas kata (setelah jeda)
    tot = cum[-1] - pw[-1]
    pred = lambda k: s0 + (cum[k] - pw[k - 1] if k > 0 else 0) / max(1e-6, tot) * (s1 - s0)  # akhir ucapan kata k-1
    # batas yang diharapkan ada jeda: setelah kata i bila pa[i] > 0.1
    bnd = [i for i in range(len(toks) - 1) if pa[i] >= 0.17]
    P = [pred(i + 1) for i in bnd]; G = gaps
    INF = 1e9; m, k = len(bnd), len(G)
    sigma = 0.7
    dp = np.full((m + 1, k + 1), INF); bt = {}
    dp[0, :] = 0
    for j in range(1, m + 1):
        for l in range(0, k + 1):
            # lewati batas j (tidak cocok dengan jeda mana pun)
            best = dp[j - 1, l] + 1.2; arg = ('skip', l)
            if l > 0:
                c = (G[l - 1][0] + G[l - 1][1]) / 2; ln = G[l - 1][1] - G[l - 1][0]
                cost = abs(c - P[j - 1]) / sigma - min(ln, .6) * 1.2
                for l2 in range(0, l):
                    v = dp[j - 1, l2] + cost
                    if v < best: best = v; arg = ('match', l2)
            dp[j, l] = best; bt[(j, l)] = arg
    l = int(np.argmin(dp[m])); assign = {}
    for j in range(m, 0, -1):
        kind, l2 = bt[(j, l)]
        if kind == 'match': assign[j - 1] = G[l - 1]
        l = l2 if kind == 'match' else l
    # susun segmen: [kata a..b] berada di antara dua jeda terpasang
    cuts = [(-1, (s0, s0))] + [(bnd[j], assign[j]) for j in sorted(assign)] + [(len(toks) - 1, (s1, s1))]
    out = [None] * len(toks)
    for (i0, g0), (i1, g1) in zip(cuts[:-1], cuts[1:]):
        a, b = g0[1], g1[0]; ids = list(range(i0 + 1, i1 + 1))
        if not ids: continue
        ww = [w[i] for i in ids]; inner = [pw[i] if i != ids[-1] else 0 for i in ids]
        tt = sum(ww) + sum(inner); t = a
        for i, wi, pi in zip(ids, ww, inner):
            d = wi / tt * (b - a); out[i] = {'w': toks[i], 's': round(t, 3), 'e': round(t + d - 0.02, 3)}; t += d + pi / tt * (b - a)
    return out, (s0, s1, len(assign), len(bnd))

def parse_srt(p):
    cues = []
    for blk in re.split(r'\n\s*\n', open(p, encoding='utf-8').read().strip()):
        ls = blk.strip().splitlines()
        m = next((re.match(r'(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)', l) for l in ls if '-->' in l), None)
        if not m: continue
        g = list(map(int, m.groups())); s = g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000; e = g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000
        txt = ' '.join(l for l in ls if '-->' not in l and not l.strip().isdigit()); cues.append((s, e, txt.split()))
    return cues

def from_srt(toks, cues):
    out = []; ti = 0
    for s, e, ws in cues:
        n = len(ws); ww = [syll(x) for x in ws]; tt = sum(ww); t = s
        for x, wi in zip(ws, ww):
            if ti >= len(toks): break
            d = wi / tt * (e - s); out.append({'w': toks[ti], 's': round(t, 3), 'e': round(t + d - .02, 3)}); t += d; ti += 1
    if ti != len(toks): print(f'PERINGATAN: subtitle {ti} kata vs naskah {len(toks)} kata'); 
    return out

if __name__ == '__main__':
    if '--unduh-model' in sys.argv: align_ai.unduh(); sys.exit()
    ap = argparse.ArgumentParser(); ap.add_argument('story'); ap.add_argument('audio', nargs='?'); ap.add_argument('-o', default='words.json')
    ap.add_argument('--estimate', action='store_true'); ap.add_argument('--srt'); ap.add_argument('--rate', type=float, default=3.9)
    ap.add_argument('--tanpa-model', action='store_true', help='pakai perkiraan jeda walau model ada')
    a = ap.parse_args()
    says = load_says(a.story); toks, se = tokens(says)
    if a.srt: words = from_srt(toks, parse_srt(a.srt))
    elif a.estimate or not a.audio:
        words = estimate(toks, se, a.rate) if toks else []; print('Mode PERKIRAAN (tanpa suara). Durasi ~%.1fs' % (words[-1]['e'] if words else 0))
    else:
        model = None if a.tanpa_model else align_ai.folder_model()
        if not model and not a.tanpa_model:  # unduh sekali dari GitHub
            print('Model waktu kata belum ada, mengunduh dari GitHub (sekali saja, +-290 MB)...', flush=True)
            try: align_ai.unduh(); model = align_ai.folder_model()
            except Exception as e: print('Unduhan gagal:', e)
        if model:
            x16, sr16 = read_audio(a.audio); db, hop = envelope(x16, sr16)
            words = align_ai.selaraskan(toks, x16, model, db, hop, speech_gaps(db, hop)[2])
            ragu = [f"{w['w']}@{w['s']:.1f}s" for w in words if w.get('p', 0) < .4]
            print('Diukur dari rekaman: %d kata, %d perlu dicek%s' % (len(words), len(ragu), (': ' + ', '.join(ragu)) if ragu else ''))
        else:
            words, info = align(toks, se, a.audio); print('PERINGATAN: waktu kata hanya PERKIRAAN (jeda cocok %d/%d). Caption bisa delay; cek koneksi ke github.com lalu jalankan lagi.' % (info[2], info[3]))
        # selubung amplitudo suara (untuk lip-sync yang mengikuti suku kata asli): env.json di sebelah words.json
        x, sr = read_audio(a.audio); h = int(sr * .02); n = len(x) // h; rms = np.sqrt((x[:n * h].reshape(n, h) ** 2).mean(axis=1) + 1e-12)
        rms = np.convolve(rms, np.ones(3) / 3, mode='same'); rms = rms / (np.percentile(rms, 95) + 1e-9)
        json.dump({'hop': .02, 'v': [round(float(v), 3) for v in np.clip(rms, 0, 1.5)]}, open(os.path.join(os.path.dirname(os.path.abspath(a.o)), 'env.json'), 'w')); print('tersimpan env.json')
    json.dump(words, open(a.o, 'w'), ensure_ascii=False); print('tersimpan', a.o, len(words), 'kata')
