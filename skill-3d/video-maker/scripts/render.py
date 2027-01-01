#!/usr/bin/env python3
"""Render video dari story.js. Semua frame murni fungsi waktu, jadi aman dipecah/dilanjutkan.

  python3 render.py still  PROYEK [--shots 1,5,9] [--w 540]     -> kontak sheet QA (build/qa/*.jpg)
  python3 render.py video  PROYEK [--w 720] [--fps 30] [--budget 240]  -> potongan mp4; jalankan ulang sampai selesai
  python3 render.py stitch PROYEK [--audio mix.wav] [--out video.mp4]   -> gabung + naikkan ke 1080x1920 + suara
PROYEK = folder berisi story.js dan words.json
"""
import sys, os, json, time, argparse, threading, subprocess, http.server, socketserver, functools, shutil
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage', '--enable-features=SharedArrayBuffer']

class H(http.server.SimpleHTTPRequestHandler):
    proj = '.'
    def log_message(self, *a): pass
    def translate_path(self, path):
        path = path.split('?')[0]
        from urllib.parse import unquote
        path = unquote(path)
        if path.startswith('/proj/'): return os.path.join(self.proj, path[6:])
        # aset tambahan di folder proyek (proyek/assets/...) menimpa aset bawaan skill (skill bisa read-only)
        over = os.path.join(self.proj, path.lstrip('/'))
        if path.startswith('/assets/') and os.path.exists(over): return over
        return os.path.join(ROOT, path.lstrip('/'))
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()

def serve(proj):
    H.proj = os.path.abspath(proj); socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv, srv.server_address[1]

def open_page(p, port, proj, w):
    b = p.chromium.launch(args=ARGS)
    pg = b.new_page(viewport={'width': w, 'height': round(w * 16 / 9)})
    logs = []; pg.on('console', lambda m: logs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: logs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/engine/index.html?w={w}&story=/proj/story.js&words=/proj/words.json')
    try: pg.wait_for_function('window.api && (window.api.ready || window.api.err)', timeout=60000)
    except Exception: print('\n'.join(logs)); raise
    err = pg.evaluate('window.api.err')
    if err: print('GALAT di story.js / mesin:\n', err); sys.exit(1)
    return b, pg, logs

def shot_jpg(pg, w, q=92): return pg.screenshot(type='jpeg', quality=q, clip={'x': 0, 'y': 0, 'width': w, 'height': round(w * 16 / 9)})

def cmd_still(a):
    out = os.path.join(a.proj, 'build', 'qa'); os.makedirs(out, exist_ok=True)
    srv, port = serve(a.proj)
    with sync_playwright() as p:
        b, pg, logs = open_page(p, port, a.proj, a.w)
        shots = pg.evaluate('window.api.shots'); sel = [int(x) - 1 for x in a.shots.split(',')] if a.shots else range(len(shots))
        from PIL import Image, ImageDraw
        frames = []; warns = []
        for i in sel:
            s = shots[i]
            for k in a.at:
                t = s['t0'] + (s['t1'] - s['t0']) * k; pg.evaluate(f'window.api.seek({t})')
                png = f'{out}/s{i + 1:02d}_{int(k * 100):02d}.jpg'; open(png, 'wb').write(shot_jpg(pg, a.w)); frames.append((i, k, png))
            for k in (.1, .5, .9):
                try: c = pg.evaluate(f'window.api.check({i},{k})')
                except Exception as e: c = None
                if c:
                    if c.get('occluded'): warns.append(f"shot {i + 1} @{k}: sasaran TERHALANG oleh '{c['occluded']}' (geser az/el/dist kamera)")
                    if c['behind'] or not c['inFrame']: warns.append(f"shot {i + 1} @{k}: sasaran di luar bingkai")
                    elif c['fill'] < .1: warns.append(f"shot {i + 1} @{k}: sasaran terlalu kecil ({c['fill']:.2f} tinggi layar)")
                    elif c['fill'] > 1.7: warns.append(f"shot {i + 1} @{k}: sasaran terlalu besar ({c['fill']:.2f})")
        cols = a.cols or len(a.at); cw = 270; ch = 480
        rows_per = 4; sheet_idx = 0
        groups = [frames[x:x + rows_per * cols] for x in range(0, len(frames), rows_per * cols)]
        for gi, grp in enumerate(groups):
            rows = (len(grp) + cols - 1) // cols; sh = Image.new('RGB', (cols * cw, rows * ch), (20, 20, 20))
            for n, (i, k, png) in enumerate(grp):
                im = Image.open(png).resize((cw, ch)); d = ImageDraw.Draw(im); d.rectangle([0, 0, 120, 16], fill='black'); d.text((3, 2), f"#{i + 1} {shots[i]['set']} {int(k * 100)}%", fill='white'); sh.paste(im, ((n % cols) * cw, (n // cols) * ch))
            sh.save(f'{out}/sheet_{gi + 1}.jpg', quality=88)
        print(f'{len(frames)} gambar, {len(groups)} lembar -> {out}/sheet_*.jpg'); [print('PERINGATAN', x) for x in warns]
        if logs: print('log browser:', *logs[:8], sep='\n  ')
        b.close()

def cmd_video(a):
    out = os.path.join(a.proj, 'build', f'seg_{a.w}_{a.fps}'); os.makedirs(out, exist_ok=True)
    # sidik jari: potongan lama dibuang bila cerita, kata, suara, atau mesin berubah
    import hashlib; hh = hashlib.sha1(); eng = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'engine')
    mesin = sorted(os.path.relpath(os.path.join(akar, nm), eng) for akar, _, files in os.walk(eng) for nm in files)  # termasuk engine/terang/
    for d, names in ((a.proj, ('story.js', 'words.json', 'env.json')), (eng, mesin)):
        for nm in names:
            fp = os.path.join(d, nm)
            if os.path.isfile(fp): hh.update(nm.encode()); hh.update(open(fp, 'rb').read())
    sig = hh.hexdigest(); sf = os.path.join(out, '.sig')
    if (open(sf).read() if os.path.exists(sf) else None) != sig:
        for x in os.listdir(out):
            if x.startswith('c') and x.endswith('.mp4'): os.remove(os.path.join(out, x))
        open(sf, 'w').write(sig)
    srv, port = serve(a.proj); t_start = time.time()
    with sync_playwright() as p:
        b, pg, logs = open_page(p, port, a.proj, a.w)
        dur = pg.evaluate('window.api.duration'); total = int(dur * a.fps + .999); CH = a.chunk
        n = (total + CH - 1) // CH; done = 0
        for c in range(n):
            f = f'{out}/c{c:04d}.mp4'
            if os.path.exists(f): done += 1; continue
            if time.time() - t_start > a.budget: break
            f0, f1 = c * CH, min(total, (c + 1) * CH)
            ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(a.fps), '-vcodec', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', f + '.part.mp4'], stdin=subprocess.PIPE)
            for fr in range(f0, f1):
                pg.evaluate(f'window.api.seek({fr / a.fps:.5f})'); ff.stdin.write(shot_jpg(pg, a.w, 94))
            ff.stdin.close(); ff.wait(); os.replace(f + '.part.mp4', f); done += 1
        print(f'potongan selesai {done}/{n} | {time.time() - t_start:.0f}s | durasi video {dur:.1f}s ({total} frame)')
        if done < n: print('BELUM SELESAI: jalankan perintah yang sama lagi untuk melanjutkan.')
        else: print('SELESAI render. Lanjut: render.py stitch')
        b.close()

def cmd_timeline(a):
    srv, port = serve(a.proj)
    with sync_playwright() as p:
        b, pg, logs = open_page(p, port, a.proj, 270)
        tl = {'duration': pg.evaluate('window.api.duration'), 'fps': pg.evaluate('window.api.fps'), 'shots': pg.evaluate('window.api.shots'), 'alat_sfx': pg.evaluate('window.api.alatSfx()')}
        os.makedirs(os.path.join(a.proj, 'build'), exist_ok=True); json.dump(tl, open(os.path.join(a.proj, 'build', 'timeline.json'), 'w'), ensure_ascii=False, indent=1)
        print('timeline.json: %d shot, %.1f detik' % (len(tl['shots']), tl['duration'])); b.close()

def cmd_stitch(a):
    out = os.path.join(a.proj, 'build', f'seg_{a.w}_{a.fps}'); segs = sorted(x for x in os.listdir(out) if x.endswith('.mp4') and not x.endswith('.part.mp4'))
    lst = os.path.join(out, 'list.txt'); open(lst, 'w').write(''.join(f"file '{os.path.join(os.path.abspath(out), s)}'\n" for s in segs))
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst]
    if a.audio: cmd += ['-i', a.audio]
    cmd += ['-vf', 'scale=1080:1920:flags=lanczos,unsharp=3:3:.5', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', '-r', str(a.fps)]
    if a.audio: cmd += ['-c:a', 'aac', '-b:a', '192k', '-shortest']
    cmd += ['-movflags', '+faststart', a.out]; subprocess.run(cmd, check=True); print('tersimpan', a.out)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['still', 'video', 'stitch', 'timeline']); ap.add_argument('proj')
    ap.add_argument('--w', type=int, default=720); ap.add_argument('--fps', type=int, default=30); ap.add_argument('--budget', type=float, default=200); ap.add_argument('--chunk', type=int, default=60)
    ap.add_argument('--shots'); ap.add_argument('--at', type=lambda s: [float(x) for x in s.split(',')], default=[.2, .8]); ap.add_argument('--audio'); ap.add_argument('--out', default=None); ap.add_argument('--cols', type=int, default=0)
    a = ap.parse_args()
    if a.out is None: a.out = os.path.join(a.proj, 'video.mp4')
    {'still': cmd_still, 'video': cmd_video, 'stitch': cmd_stitch, 'timeline': cmd_timeline}[a.cmd](a)
