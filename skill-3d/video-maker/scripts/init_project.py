#!/usr/bin/env python3
"""Buat folder proyek baru dari templat.   python3 init_project.py PROYEK"""
import sys, os, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
if len(sys.argv) < 2: sys.exit(__doc__)
p = sys.argv[1]; os.makedirs(p, exist_ok=True)
dst = os.path.join(p, 'story.js')
if os.path.exists(dst): sys.exit('story.js sudah ada di ' + p)
shutil.copy(os.path.join(ROOT, 'templates', 'story.template.js'), dst)
print('Proyek dibuat:', p, '\nSelanjutnya: edit story.js, taruh suara di', os.path.join(p, 'suara.mp3'), '\nlalu: python3 %s/align.py %s/story.js %s/suara.mp3 -o %s/words.json' % (HERE, p, p, p))
