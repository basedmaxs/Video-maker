#!/usr/bin/env python3
"""Bandingkan video jadi dengan video contoh: irama potongan, seberapa sering gambar berubah, kekerasan suara.

  python3 bandingkan.py contoh1.mp4 [contoh2.mkv ...] hasil.mp4

potongan/10d  = potongan keras per 10 detik (gerak kamera yang mulus tidak dihitung)
ubah          = median perubahan gambar tiap 0,5 detik (makin besar = kamera/benda makin banyak bergerak)
ubah p10      = bagian paling sepi; rendah berarti ada rentang yang terasa diam
"""
import subprocess, sys
import numpy as np

W, H, FPS = 108, 192, 30

def bingkai(p):
    q = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-vf', f'fps={FPS},scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(q, np.uint8).reshape(-1, H, W).astype(np.float32)

def lufs(p):
    r = subprocess.run(['ffmpeg', '-nostats', '-i', p, '-vn', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = r[r.rfind('Summary:'):]
    return float(s.split('I:')[1].split()[0]) if 'I:' in s else float('nan')

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    print(f"{'video':40s} {'detik':>6s} {'potongan/10d':>12s} {'ubah':>5s} {'ubah p10':>8s} {'LUFS':>6s}")
    for p in sys.argv[1:]:
        f = bingkai(p); n = len(f)
        d = np.abs(np.diff(f, axis=0)).mean(axis=(1, 2))
        pot = sum(d[i] > 18 and d[i] > 2.8 * np.median(np.r_[d[max(0, i - 6):i], d[i + 1:i + 7]]) for i in range(2, len(d) - 2))
        u = [np.abs(f[i + 15] - f[i]).mean() for i in range(0, n - 15, 15)]
        print(f"{p.split('/')[-1][-40:]:40s} {n / FPS:6.1f} {pot / (n / FPS) * 10:12.1f} {np.median(u):5.1f} {np.percentile(u, 10):8.1f} {lufs(p):6.1f}")

if __name__ == '__main__': main()
