#!/usr/bin/env python3
"""Katalog aset PS2 otomatis (v11).
  assets.py list                      daftar aset generator + preset dunia
  assets.py sheet [DIR] [--w 300]     render lembar katalog semua aset (DIR/build/qa/sheet_*.jpg)
  assets.py all [DIR] [--w 200]       lembar SEMUA benda (framing otomatis dari props_check) untuk memeriksa bug visual
  assets.py dress PRESET [DIR]        render lembar pratinjau satu preset dunia: pantai | hutan | gurun
Aset baru: tambah fungsi di engine/ps2assets.js (objek KIT) lalu jalankan `sheet` untuk melihat hasilnya."""
import os, sys, re, subprocess, json
HERE = os.path.dirname(os.path.abspath(__file__)); SK = os.path.dirname(HERE)

# (nama[:opsi], tinggi benda m) — kamera memutar 3/4 sesuai tinggi
ITEMS = [('palm2', 6), ('palm2:seed=3,h=4', 4.2), ('tree2', 5.5), ('tree2:seed=4,autumn=1', 5), ('deadtree', 3.5), ('hut', 3.6), ('bush2', 1), ('bush2:flower=#ff7aa0,seed=3', 1), ('fern', .6), ('grass', .5), ('flower2', .5),
         ('mushroom:big=2.5', .5), ('rock2', 1.2), ('rocks2', 1.4), ('driftwood', .5), ('log2', .5), ('stump2', .5), ('shell:s=3', .3), ('starfish:s=3', .3), ('coconut:s=2', .35), ('crab:s=2,range=0', .35), ('rope:s=1.5', .4),
         ('crate2', .9), ('barrel2', 1), ('lantern:s=1.5', .45), ('signpost', 1.6), ('tiki', 1.7), ('tent2', 1.5), ('ruin', 2.6), ('fence2', 1.1), ('dock', 1.2), ('campfire', .8)]

def story(items):
    return """// otomatis dari assets.py: satu bidikan per aset (tiap aset di petak sendiri, jarak 60 m)
const ITEMS = %s;
const parse = (s) => { const [n, q] = s.split(':'); const o = {}; (q || '').split(',').filter(Boolean).forEach((kv) => { const [k, v] = kv.split('='); o[k] = isNaN(+v) ? v : +v; }); return [n, o]; };
const pos = (i) => [(i %% 6) * 60, 0, Math.floor(i / 6) * 60];
export default { style: 'ps2', title: 'Katalog aset', fps: 30, tail: .2,
  worlds: { k: (W) => { W.setSky('day'); W.terrain({ kind: 'grass', flat: { r: 600, ramp: 10 }, size: 1100, seg: 140 });
    ITEMS.forEach(([s], i) => { const [k, o] = parse(s); const [x, , z] = pos(i); W.add(k, { ...o, at: [x, 0, z] }); }); } },
  shots: ITEMS.map(([s, h], i) => { const [x, , z] = pos(i), d = Math.max(h * 2.1, 1.5); return { set: 'k', dur: 1, cam: { from: [x + d * .65, h * .5 + .4, z + d * .8], to: [x + d * .65, h * .5 + .4, z + d * .8], look: [x, h * .45, z], shake: 0 }, hud: [{ text: s.split(':')[0], pos: 'top' }] }; }) };
""" % json.dumps(items)

def preset_story(preset, extra=''):
    return """// otomatis dari assets.py
const mk = (sky) => (W) => { W.setSky(sky); W.dress('%s', { seed: 5, clear: [[0, 0, 3]] }); W.cast('budi', [0, 0, 0], 20); };
export default { style: 'ps2', title: 'Preset %s', fps: 30, tail: .2, cast: { budi: { avatar: 'Male_Adult_09' } },
  worlds: { a: mk('day'), b: mk('sunset') },
  shots: [
    { set: 'a', dur: 1, on: 'budi', cam: { part: 'body', fill: .5, az: 40, el: 5 } },
    { set: 'a', dur: 1, cam: { from: [14, 3.5, 16], to: [14, 3.5, 16], look: [0, 1.3, 0], shake: 0 } },
    { set: 'a', dur: 1, cam: { from: [-9, 1.4, 10], to: [-9, 1.4, 10], look: [4, 1.8, -6], shake: 0 } },
    { set: 'a', dur: 1, cam: { from: [0, 24, 30], to: [0, 24, 30], look: [0, 0, 0], shake: 0 } },
    { set: 'b', dur: 1, on: 'budi', cam: { part: 'body', fill: .5, az: 140, el: 4 } },
    { set: 'b', dur: 1, cam: { from: [-16, 2.4, -14], to: [-16, 2.4, -14], look: [0, 1.5, 0], shake: 0 } },
  ] };
""" % (preset, preset)

CENTER = {'coin', 'clockWall', 'frame', 'window', 'curtain', 'tv', 'led', 'heart', 'arrow3d', 'magnifier', 'banner', 'billboard', 'sign', 'outlet', 'vent', 'whiteboard', 'envelope', 'paper', 'papers', 'phone', 'bigphone', 'paperclip', 'key', 'waves', 'cable', 'hole', 'rug'}
def story_all(rep):
    items = []
    for r in rep:
        if 'size' not in r: continue
        sx, sy, sz = r['size']; c = r['center']; m = max(sx, sz, sy * .6, .2)
        lift = max(0, -r['min'][1]) if r['name'] in CENTER else 0
        items.append([r['name'], c[0], c[1] + lift, c[2], round(m * 2.1 + .25, 2), lift])
    return """// otomatis dari assets.py all: satu bidikan per benda (petak 80 m), kamera 3/4 dari ukuran asli benda
const ITEMS = %s;
const pos = (i) => [(i %% 12) * 60, 0, Math.floor(i / 12) * 60];
export default { style: 'ps2', title: 'Semua benda', fps: 30, tail: .2,
  worlds: { k: (W) => { W.setSky('day'); W.terrain({ kind: 'grass', flat: { r: 2000, ramp: 10 }, size: 2400, seg: 80 });
    ITEMS.forEach(([n, , , , , lift], i) => { const [x, , z] = pos(i); if (n === 'sea') return; try { W.add(n, { at: [x, lift, z] }); } catch (e) { console.error('gagal', n, e.message); } }); } },
  shots: ITEMS.map(([n, cx, cy, cz, d], i) => { if (n === 'sea') return null; const [x, , z] = pos(i); return { set: 'k', dur: 1, cam: { from: [x + cx + d * .62, cy + d * .38, z + cz + d * .78], to: [x + cx + d * .62, cy + d * .38, z + cz + d * .78], look: [x + cx, cy, z + cz], shake: 0 }, hud: [{ text: n, pos: 'top' }] }; }).filter(Boolean) };
""" % json.dumps(items)

def run(args):
    r = subprocess.run(args, capture_output=True, text=True); out = (r.stdout + r.stderr)
    return '\n'.join(l for l in out.splitlines() if 'GL Driver' not in l and '404' not in l)

def make(d, text, w, cols):
    os.makedirs(d, exist_ok=True); open(os.path.join(d, 'story.js'), 'w').write(text)
    print(run([sys.executable, os.path.join(HERE, 'align.py'), os.path.join(d, 'story.js'), '--estimate', '-o', os.path.join(d, 'words.json')]).strip().splitlines()[-1:])
    print(run([sys.executable, os.path.join(HERE, 'render.py'), 'still', d, '--w', str(w), '--at', '.5', '--cols', str(cols)]).strip())
    print('lembar:', os.path.join(d, 'build', 'qa', 'sheet_1.jpg'))

def main():
    a = sys.argv[1:]
    if not a or a[0] == 'list':
        js = "import {KIT_NAMES} from '%s/engine/ps2assets.js'; console.log(KIT_NAMES.join(' '))" % SK
        try: print('aset:', subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True).stdout.strip())
        except Exception: pass
        print('preset dunia: pantai hutan gurun   (W.dress)'); return
    w = 300
    if '--w' in a: i = a.index('--w'); w = int(a[i + 1]); del a[i:i + 2]
    if a[0] == 'all':
        d = a[1] if len(a) > 1 else 'semua-benda'; os.makedirs(d, exist_ok=True); rj = os.path.join(d, 'props.json')
        subprocess.run([sys.executable, os.path.join(HERE, 'props_check.py'), '--json', rj, '--quiet'], capture_output=True)
        make(d, story_all(json.load(open(rj))), w, 8)
    elif a[0] == 'sheet':
        d = a[1] if len(a) > 1 else 'katalog-aset'; make(d, story(ITEMS), w, 8)
    elif a[0] == 'dress':
        d = a[2] if len(a) > 2 else 'preset-' + a[1]; make(d, preset_story(a[1]), w, 3)
    else: print(__doc__)

if __name__ == '__main__': main()
