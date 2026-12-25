#!/usr/bin/env python3
"""Cek 'keadaan menumpuk antar bingkai': render video selalu berurutan, jadi pose tokoh dan posisi benda pada waktu t harus
SAMA entah dicapai dengan melompat langsung ke t atau dengan melangkah bingkai demi bingkai. Bila beda, ada keadaan yang menumpuk
(mis. tokoh perlahan tenggelam hanya di video). Dibandingkan: posisi dunia pinggul, kepala, kedua kaki dan semua benda (tangan tidak: tangan yang 'menghadap kamera' sah bergantung pada riwayat kamera). Ambang 0,3 m: bug tenggelam bernilai >1 m.
Pakai: python3 seq_check.py <proyek> [--tol 0.3]. Keluar 1 bila ada yang beda."""
import sys, os, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R
from playwright.sync_api import sync_playwright

SNAP = '''() => { const D = window.api.D, w = D.curWorld, out = {}; const P = (o) => { const v = o.getWorldPosition(new o.position.constructor()); return [v.x, v.y, v.z]; };
  for (const [id, p] of w.people) { const av = p.avatar; if (!av) continue; for (const n of ['Bip01 Pelvis', 'Bip01 Head', 'Bip01 L Foot', 'Bip01 R Foot']) { const b = av.getBone(n); if (b) { b.updateWorldMatrix(true, false); out[id + ':' + n] = P(b); } } }
  w.items.forEach((o, id) => { o.updateWorldMatrix(true, false); out['item:' + id] = P(o); }); return out; }'''

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('proj'); ap.add_argument('--tol', type=float, default=.3); ap.add_argument('--at', default='.2,.5,.8')
    a = ap.parse_args(); srv, port = R.serve(a.proj); bad = 0
    with sync_playwright() as p:
        b, pg, logs = R.open_page(p, port, a.proj, 270)
        shots = pg.evaluate('window.api.shots')
        for i, s in enumerate(shots):
            worst = (0, '')
            for f in [float(x) for x in a.at.split(',')]:
                t = s['t0'] + (s['t1'] - s['t0']) * f
                pg.evaluate(f'window.api.seek({t})'); J = pg.evaluate(SNAP)
                t0 = max(0, s['t0'] - .3)
                for k in range(int((t - t0) * 30) + 1): pg.evaluate(f'window.api.seek({t0 + k / 30})')
                pg.evaluate(f'window.api.seek({t})'); Q = pg.evaluate(SNAP)
                for key, v in J.items():
                    d = max(abs(x - y) for x, y in zip(v, Q.get(key, v)))
                    if d > worst[0]: worst = (d, key)
            ok = worst[0] <= a.tol; bad += not ok
            print(f"shot {i + 1}: selisih terbesar {worst[0]:.3f} m {'ok' if ok else 'BEDA pada ' + worst[1] + ' (keadaan menumpuk antar bingkai)'}")
        b.close()
    sys.exit(1 if bad else 0)
main()
