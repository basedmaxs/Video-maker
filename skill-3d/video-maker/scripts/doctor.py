#!/usr/bin/env python3
"""Cek apakah lingkungan siap: ffmpeg, node, python (numpy/scipy/PIL/playwright), Chromium + WebGL."""
import shutil, subprocess, sys
ok = True
def chk(name, cond, hint=''):
    global ok; print(('OK   ' if cond else 'GAGAL'), name, '' if cond else '-> ' + hint); ok &= bool(cond)
chk('ffmpeg', shutil.which('ffmpeg'), 'apt install ffmpeg')
chk('node', shutil.which('node'), 'dibutuhkan align.py (membaca story.js)')
for m in ['numpy', 'scipy', 'PIL', 'playwright']:
    try: __import__(m); chk('python ' + m, True)
    except Exception: chk('python ' + m, False, 'pip install ' + {'PIL': 'pillow'}.get(m, m) + ' --break-system-packages')
try:
    from earshot.sounds import registry; chk('earshot (efek suara)', True)
except Exception: chk('earshot (efek suara)', False, 'pip install --break-system-packages "earshot @ git+https://github.com/Leonxlnx/earshot@613c86743cc912c1dbbbf7a8c54ac472184b5b05" (jangan dari PyPI)')
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page()
        r = pg.evaluate("(()=>{const g=document.createElement('canvas').getContext('webgl2');return g?g.getParameter(g.VERSION):null})()"); b.close()
    chk('Chromium + WebGL2', r, 'playwright install chromium')
except Exception as e: chk('Chromium + WebGL2', False, str(e)[:120])
try:  # setiap avatar yang dipakai contoh/templat harus ada di paket
    import re, glob, os
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); have = {os.path.basename(f).split('.')[0] for f in glob.glob(root + '/assets/avatars/*.glb')}
    used = set(); [used.update(re.findall(r"avatar: *'([A-Za-z_0-9]+)'", open(f, errors='ignore').read())) for f in glob.glob(root + '/examples/*/story.js') + glob.glob(root + '/templates/*.js')]
    chk('avatar contoh tersedia', used <= have, 'hilang: ' + ', '.join(sorted(used - have)))
except Exception as e: chk('avatar contoh tersedia', False, str(e)[:100])
try:  # semua benda harus lolos pemeriksa (alas, skala, UV, warna, nama ganda)
    import subprocess, os
    r = subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'props_check.py'), '--quiet'], capture_output=True, text=True, timeout=180)
    chk('benda (props_check)', r.returncode == 0, 'jalankan scripts/props_check.py:\n' + r.stdout[-600:])
except Exception as e: chk('benda (props_check)', False, str(e)[:120])
try:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import align_ai, onnxruntime
    print(('OK    model waktu kata' if align_ai.folder_model() else 'CATATAN model waktu kata belum ada -> python3 scripts/align.py --unduh-model (tanpa ini caption bisa delay)'))
except Exception: print('CATATAN onnxruntime belum ada -> pip install onnxruntime --break-system-packages')
print('\nSiap.' if ok else '\nAda yang kurang, perbaiki dulu.'); sys.exit(0 if ok else 1)
