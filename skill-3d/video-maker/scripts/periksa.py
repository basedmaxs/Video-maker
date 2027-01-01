#!/usr/bin/env python3
"""Pemeriksaan otomatis SEBELUM render penuh: menjalankan seluruh linimasa tanpa membuat video.

  python3 periksa.py PROYEK            # semua pemeriksaan (±3-5 menit untuk video 100 detik)
  python3 periksa.py PROYEK --cepat    # tanpa tangkapan layar (gambar diam, gelap, determinisme dilewati)

GALAT     = harus diperbaiki (kamera/benda meloncat, teks keluar layar atau bertumpuk, tangan melayang,
            hasil tidak sama bila bingkai diacak, suara di luar batas).
PERINGATAN = lihat gambarnya (subjek terlalu jauh, gambar diam, teks menutupi wajah, terlalu gelap/terang).
Laporan: PROYEK/build/qa/periksa.json, lembar gambar momen bermasalah: PROYEK/build/qa/periksa.jpg.
Keluar dengan kode 1 bila ada GALAT.
"""
import argparse, io, json, os, random, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat, ImageDraw

W, FPS = 270, 30
# ambang: dikalibrasi dari demo pemanggang (cacat v28 harus tertangkap, v30 tidak banyak salah lapor) dan
# dari 5 video contoh pengguna: huruf caption ±5% lebar layar, 0-1,9 potongan kamera per 10 detik
AMBANG = dict(kamera_m=.22, kamera_derajat=7.0, orang_m=.22, benda_m=.5, tangan_m=.04,
              subjek_luas=.085, subjek_detik=1.2, diam_beda=1.6, diam_detik=2.6, gelap=45, terang=225,
              kontras=4.5, huruf_min=.045, potongan_10s=2.2)

KUMPUL = r'''async ([dari, sampai, fps]) => {
  const D = window.api.D, THREE = await import('three'), out = [];
  window.__tanpaGambar = true;
  const V = () => new THREE.Vector3(), kotak = new THREE.Box3();
  const st = document.getElementById('st').getBoundingClientRect(), Wd = st.width, Ht = st.height;
  const rel = (r) => [(r.left - st.left) / Wd, (r.top - st.top) / Ht, (r.right - st.left) / Wd, (r.bottom - st.top) / Ht];
  const tampak = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  for (let f = dari; f < sampai; f++) {
    const t = f / fps; D.seek(t);
    const sh = D.cur, cam = D.stage.camera, w = D.curWorld; cam.updateMatrixWorld(); w.items.forEach((o) => o.updateMatrixWorld());
    const proj = (p) => { const q = p.clone().applyMatrix4(cam.matrixWorldInverse); if (q.z > -.05) return null; q.applyMatrix4(cam.projectionMatrix); return [(q.x + 1) / 2, (1 - q.y) / 2]; };
    const r = { f, i: sh.i, p: cam.position.toArray(), q: cam.quaternion.toArray(), orang: {}, benda: {}, teks: [], cap: [], galat: 0, galatNama: '' };
    const wajah = [];
    w.people.forEach((o, id) => {
      if (!tampak(o.root)) return;
      o.root.updateWorldMatrix(true, true);
      const kaki = o.root.getWorldPosition(V()), kepala = o.head.getWorldPosition(V());
      r.orang[id] = kaki.toArray().concat(kepala.toArray());
      if (o._galat) for (const k in o._galat) if (o._galat[k] > r.galat) { r.galat = o._galat[k]; r.galatNama = id + ' ' + k; }
      const h = proj(kepala.clone().add(V().set(0, .06, 0))); if (h && h[0] > 0 && h[0] < 1 && h[1] > 0 && h[1] < 1) { const d = cam.position.distanceTo(kepala), rad = .13 / (d * Math.tan(cam.fov * Math.PI / 360) * 2); wajah.push([h[0] - rad * Ht / Wd, h[1] - rad, h[0] + rad * Ht / Wd, h[1] + rad]); }
    });
    r.wajah = wajah;
    // benda bernama yang tampak: posisi (untuk loncatan) dan, tiap 3 bingkai, luas terbesar di layar (untuk "terlalu jauh")
    w.items.forEach((o, id) => { if (!w.people.has(id) && tampak(o)) r.benda[id] = o.getWorldPosition(V()).toArray(); });
    if (f % 3 === 0) {
      let luas = 0, siapa = '';
      const ukur = (id, box) => { let x0 = 9, y0 = 9, x1 = -9, y1 = -9, n = 0; for (let k = 0; k < 8; k++) { const s = proj(V().set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z)); if (!s) return; n++; x0 = Math.min(x0, s[0]); y0 = Math.min(y0, s[1]); x1 = Math.max(x1, s[0]); y1 = Math.max(y1, s[1]); }
        const a = Math.max(0, Math.min(1, x1) - Math.max(0, x0)) * Math.max(0, Math.min(1, y1) - Math.max(0, y0)); if (a > luas) { luas = a; siapa = id; } };
      w.items.forEach((o, id) => { if (w.people.has(id) || !tampak(o)) return; kotak.setFromObject(o); if (kotak.isEmpty()) return; const s = kotak.getSize(V()); if (Math.max(s.x, s.y, s.z) > 3.5) return; ukur(id, kotak); });
      w.people.forEach((o, id) => { if (!tampak(o.root)) return; const k = o.root.getWorldPosition(V()), h = o.head.getWorldPosition(V()); kotak.min.set(Math.min(k.x, h.x) - .25, Math.min(k.y, h.y), Math.min(k.z, h.z) - .25); kotak.max.set(Math.max(k.x, h.x) + .25, Math.max(k.y, h.y) + .15, Math.max(k.z, h.z) + .25); ukur(id, kotak); });
      r.luas = luas; r.siapa = siapa;
    }
    for (const el of document.querySelectorAll('#hud > *, #labels > *')) if (el.style.display !== 'none' && el.offsetParent !== null && el.textContent.trim()) {
      const range = document.createRange(); range.selectNodeContents(el); const b = range.getBoundingClientRect(); const s = el.style.transform.match(/scale\(([\d.]+)\)/); if (b.width && (!s || +s[1] > .97)) r.teks.push({ t: el.textContent.trim(), jenis: el.parentElement.id, r: rel(b) }); }
    for (const el of document.querySelectorAll('#cap span')) if (el.offsetWidth && getComputedStyle(el).display !== 'none') r.cap.push({ t: el.textContent, r: rel(el.getBoundingClientRect()), on: el.className === 'on' });
    if (f % 15 === 0) { // gaya teks untuk pemeriksaan kontras
      r.gaya = [...document.querySelectorAll('#cap span, #hud > *')].filter((e) => e.offsetWidth).map((e) => { const c = getComputedStyle(e); return { fill: c.color, garis: c.webkitTextStrokeColor, tebal: parseFloat(c.webkitTextStrokeWidth) || 0, px: parseFloat(c.fontSize) / Wd, jenis: e.parentElement.id }; }); }
    out.push(r);
  }
  window.__tanpaGambar = false;
  return out;
}'''

temuan = []
def lapor(tingkat, jenis, t0, t1, shot, pesan):
    temuan.append(dict(tingkat=tingkat, jenis=jenis, t0=round(t0, 2), t1=round(t1, 2), shot=shot + 1, pesan=pesan))

def rentang(rows, syarat, min_detik=0, sela=2):
    """gabungkan bingkai berurutan (shot sama) yang memenuhi syarat"""
    mulai = akhir = None; isi = []
    for r in rows:
        ok = syarat(r)
        if ok and mulai is not None and r['f'] - akhir['f'] <= sela + 1 and r['i'] == mulai['i']:
            akhir = r; isi.append(r); continue
        if mulai is not None and (ok or r['f'] - akhir['f'] > sela or r['i'] != mulai['i']):
            if (akhir['f'] - mulai['f'] + 1) / FPS >= min_detik: yield mulai, akhir, isi
            mulai = None
        if ok and mulai is None: mulai = akhir = r; isi = [r]
    if mulai is not None and (akhir['f'] - mulai['f'] + 1) / FPS >= min_detik: yield mulai, akhir, isi

def jarak(a, b): return sum((x - y) ** 2 for x, y in zip(a, b)) ** .5
def sudut(a, b):
    import math
    return math.degrees(2 * math.acos(min(1, abs(sum(x * y for x, y in zip(a, b))))))
def tumpang(a, b): return max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
def luas_r(a): return max(1e-9, (a[2] - a[0]) * (a[3] - a[1]))
def warna(s): return [float(x) for x in re.findall(r'[\d.]+', s)[:3]]
def terang_rel(c):
    f = lambda v: v / 255 / 12.92 if v / 255 <= .03928 else ((v / 255 + .055) / 1.055) ** 2.4
    return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2])
def kontras(a, b):
    x, y = sorted((terang_rel(a), terang_rel(b)), reverse=True); return (x + .05) / (y + .05)

def periksa_keadaan(rows):
    A = AMBANG
    # 1) kamera dan benda meloncat di tengah shot
    # loncatan = lonjakan sendirian (jauh lebih besar daripada langkah di kiri-kanannya); gerak cepat yang mulus = peringatan
    langkah = [(jarak(a['p'], b['p']), sudut(a['q'], b['q'])) if a['i'] == b['i'] else (0, 0) for a, b in zip(rows, rows[1:])]
    cepat = set()
    for k, (a, b) in enumerate(zip(rows, rows[1:])):
        if a['i'] != b['i']: continue
        t, i = b['f'] / FPS, b['i']
        d, s = langkah[k]; kiri = langkah[k - 1] if k else (0, 0); kanan = langkah[k + 1] if k + 1 < len(langkah) else (0, 0)
        if (d > A['kamera_m'] and d > 2.5 * max(kiri[0], kanan[0])) or (s > A['kamera_derajat'] and s > 2.5 * max(kiri[1], kanan[1])):
            lapor('GALAT', 'kamera meloncat', t, t, i, f'kamera berpindah {d:.2f} m / {s:.0f} derajat dalam satu bingkai')
        elif d > A['kamera_m'] or s > A['kamera_derajat']: cepat.add(b['f'])
        for k, v in b['orang'].items():
            if k in a['orang'] and jarak(v[:3], a['orang'][k][:3]) > A['orang_m']: lapor('GALAT', 'tokoh meloncat', t, t, i, f'{k} berpindah {jarak(v[:3], a["orang"][k][:3]):.2f} m dalam satu bingkai')
        for k, v in b['benda'].items():
            if k in a['benda'] and jarak(v, a['benda'][k]) > A['benda_m']: lapor('GALAT', 'benda meloncat', t, t, i, f'{k} berpindah {jarak(v, a["benda"][k]):.2f} m dalam satu bingkai')
    for m, z, isi in rentang(rows, lambda r: r['f'] in cepat, .15):
        v = max(langkah[r['f'] - 1][0] for r in isi) * FPS
        lapor('PERINGATAN', 'kamera terlalu cepat', m['f'] / FPS, z['f'] / FPS, m['i'], f'sapuan kamera sampai {v:.0f} m per detik')
    # potongan = kamera pindah mendadak di pergantian shot (video contoh hampir satu take)
    pot = sum(a['i'] != b['i'] and (jarak(a['p'], b['p']) > .35 or sudut(a['q'], b['q']) > 12) for a, b in zip(rows, rows[1:]))
    per10 = pot / max(1, len(rows) / FPS) * 10
    if per10 > A['potongan_10s']: lapor('PERINGATAN', 'banyak potongan', 0, len(rows) / FPS, 0, f'{pot} potongan kamera ({per10:.1f} per 10 detik; video contoh 0-1,9)')
    # 2) tampak-hilang-tampak dalam satu bingkai (kedipan)
    for a, b, c in zip(rows, rows[1:], rows[2:]):
        if not (a['i'] == b['i'] == c['i']): continue
        for k in set(a['benda']) & set(c['benda']):
            if k not in b['benda']: lapor('GALAT', 'benda berkedip', b['f'] / FPS, b['f'] / FPS, b['i'], f'{k} hilang satu bingkai')
    # 3) teks layar
    def keluar(r): return [x['t'] for x in r['teks'] + r['cap'] if x['r'][0] < .004 or x['r'][2] > .996 or x['r'][1] < .004 or x['r'][3] > .996]
    for m, z, isi in rentang(rows, keluar, .15): lapor('GALAT', 'teks keluar layar', m['f'] / FPS, z['f'] / FPS, m['i'], 'terpotong tepi: ' + ', '.join(keluar(m)))
    def tabrak(r):
        h = r['teks']; out = []
        for k, a in enumerate(h):
            for b in h[k + 1:]:
                if tumpang(a['r'], b['r']) > .12 * min(luas_r(a['r']), luas_r(b['r'])): out.append(f"'{a['t']}' x '{b['t']}'")
            for c in r['cap']:
                if tumpang(a['r'], c['r']) > .12 * min(luas_r(a['r']), luas_r(c['r'])): out.append(f"'{a['t']}' x caption '{c['t']}'")
        return out
    for m, z, isi in rentang(rows, tabrak, .25): lapor('GALAT', 'teks bertumpuk', m['f'] / FPS, z['f'] / FPS, m['i'], '; '.join(tabrak(m)[:3]))
    def salah_cap(r):
        if len(r['cap']) > 3: return f"{len(r['cap'])} kata sekaligus"
        ys = [(c['r'][1] + c['r'][3]) / 2 for c in r['cap']]
        if ys and max(ys) - min(ys) > .025: return 'caption lebih dari satu baris'
        return ''
    for m, z, isi in rentang(rows, salah_cap, .1): lapor('GALAT', 'caption', m['f'] / FPS, z['f'] / FPS, m['i'], salah_cap(m))
    def wajah(r): return [x['t'] for x in r['teks'] for w in r['wajah'] if tumpang(x['r'], w) > .3 * luas_r(w)]
    for m, z, isi in rentang(rows, wajah, .6): lapor('PERINGATAN', 'teks menutupi wajah', m['f'] / FPS, z['f'] / FPS, m['i'], 'teks: ' + ', '.join(sorted(set(wajah(m)))))
    buruk = {}
    for r in rows:
        for g in r.get('gaya', []):
            fill = warna(g['fill'])
            if g['tebal'] > 0 and kontras(fill, warna(g['garis'])) < A['kontras']: buruk.setdefault('garis tepi teks hampir sewarna hurufnya', r)
            if g['tebal'] == 0: buruk.setdefault(f"teks {g['jenis']} tanpa garis tepi (bisa hilang di latar terang)", r)
            if g['jenis'] == 'cap' and g['px'] < A['huruf_min']: buruk.setdefault(f"huruf caption kecil ({g['px'] * 100:.1f}% lebar layar)", r)
    for pesan, r in buruk.items(): lapor('PERINGATAN', 'keterbacaan', r['f'] / FPS, r['f'] / FPS, r['i'], pesan)
    # 4) tangan melayang dari benda yang dikerjakan (0.3 dtk awal shot = masih menjangkau)
    awal = {}
    for r in rows: awal.setdefault(r['i'], r['f'])
    for m, z, isi in rentang(rows, lambda r: r['galat'] > A['tangan_m'] and r['f'] - awal[r['i']] > .3 * FPS, .2):
        r = max(isi, key=lambda x: x['galat']); lapor('GALAT', 'tangan melayang', m['f'] / FPS, z['f'] / FPS, m['i'], f"{r['galatNama']}: {r['galat'] * 100:.0f} cm dari sasaran")
    # 5) subjek terlalu jauh / kecil
    contoh = [r for r in rows if 'luas' in r]
    for m, z, isi in rentang(contoh, lambda r: r['luas'] < A['subjek_luas'], A['subjek_detik'], sela=4):
        r = min(isi, key=lambda x: x['luas']); lapor('PERINGATAN', 'subjek terlalu jauh', m['f'] / FPS, z['f'] / FPS, m['i'], f"subjek terbesar ({r['siapa'] or '-'}) hanya {r['luas'] * 100:.0f}% layar")

def foto(pg, t):
    pg.evaluate(f'window.api.seek({t})'); return Image.open(io.BytesIO(render.shot_jpg(pg, W, 88))).convert('RGB')

def periksa_gambar(pg, shots, dur):
    A = AMBANG
    ts = [k * .5 + .1 for k in range(int((dur - .1) / .5))]
    shot_di = lambda t: max((s for s in shots if t >= s['t0']), key=lambda s: s['t0'])['i']
    imgs = {t: foto(pg, t) for t in ts}
    # caption (baris ~68%) ditutup supaya pergantian kata tidak dianggap gerak
    def tanpa_cap(im):
        g = im.convert('L').resize((72, 128)); ImageDraw.Draw(g).rectangle([0, 84, 72, 101], fill=0); return g
    kecil = {t: tanpa_cap(imgs[t]) for t in ts}
    mulai = None
    for a, b in zip(ts, ts[1:]):
        diam = ImageStat.Stat(ImageChops.difference(kecil[a], kecil[b])).mean[0] < A['diam_beda']
        if diam and mulai is None: mulai = a
        if (not diam or b == ts[-1]) and mulai is not None:
            akhir = b if diam else a
            if akhir - mulai >= A['diam_detik']: lapor('PERINGATAN', 'gambar diam', mulai, akhir, shot_di(mulai), f'hampir tidak berubah selama {akhir - mulai:.1f} detik')
            mulai = None
    for t in ts:
        if t < .6 or t > dur - 1: continue  # pudar masuk/keluar
        l = ImageStat.Stat(imgs[t].convert('L')).mean[0]
        if l < A['gelap'] or l > A['terang']: lapor('PERINGATAN', 'terlalu gelap/terang', t, t, shot_di(t), f'kecerahan rata-rata {l:.0f} dari 255')
    return imgs, shot_di

def periksa_acak(p, port, proj, shots):
    """bingkai yang sama harus identik walau diminta berurutan atau acak (render per potongan bergantung pada ini)"""
    ts = [s['t0'] + (s['t1'] - s['t0']) * k for s in shots for k in (.15, .65)]
    hasil = []
    for acak in (False, True):
        b, pg, _ = render.open_page(p, port, proj, W)
        urut = list(range(len(ts)))
        if acak: random.Random(3).shuffle(urut)
        got = {k: foto(pg, ts[k]) for k in urut}; hasil.append(got); b.close()
    for k, t in enumerate(ts):
        d = sum(ImageStat.Stat(ImageChops.difference(hasil[0][k], hasil[1][k])).mean) / 3
        if d > .6: lapor('GALAT', 'tidak deterministik', t, t, shots[k // 2]['i'], f'bingkai berbeda ({d:.1f}) bila urutan render diacak')

def periksa_suara(proj, dur):
    mix = os.path.join(proj, 'build', 'mix.wav')
    if not os.path.exists(mix):
        print('  (suara dilewati: build/mix.wav belum ada; jalankan audio.py lalu periksa lagi)'); return
    r = subprocess.run(['ffmpeg', '-nostats', '-i', mix, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = r[r.rfind('Summary:'):]
    I = float(re.search(r'I:\s+(-?[\d.]+) LUFS', s).group(1)); tp = float(re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', s).group(1))
    if not -17 <= I <= -13: lapor('GALAT', 'kekerasan suara', 0, dur, 0, f'{I:.1f} LUFS (harus -17 s.d. -13)')
    if tp > -.5: lapor('GALAT', 'puncak suara', 0, dur, 0, f'puncak {tp:.1f} dBFS (bisa pecah; batas -0.5)')
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mix], capture_output=True, text=True).stdout)
    if abs(d - dur) > 1: lapor('GALAT', 'panjang suara', 0, dur, 0, f'mix.wav {d:.1f} dtk, video {dur:.1f} dtk: jalankan ulang audio.py')

def lembar(imgs, pg, out):
    pilih = []
    for x in temuan:
        if x['jenis'].startswith(('kekerasan', 'puncak', 'panjang', 'banyak')): continue
        t = (x['t0'] + x['t1']) / 2
        if all(abs(t - u) > .4 for u, _ in pilih): pilih.append((t, x))
    pilih = sorted(pilih, key=lambda z: (z[1]['tingkat'] != 'GALAT', z[0]))[:30]
    if not pilih:
        if os.path.exists(out): os.remove(out)
        return
    h = round(W * 16 / 9); cols = min(6, len(pilih)); S = Image.new('RGB', (W * cols, (h + 34) * ((len(pilih) + cols - 1) // cols)), (20, 20, 20)); d = ImageDraw.Draw(S)
    for k, (t, x) in enumerate(pilih):
        cx, cy = k % cols * W, k // cols * (h + 34)
        S.paste(foto(pg, t), (cx, cy + 34)); d.text((cx + 4, cy + 3), f"{x['tingkat']} #{x['shot']} {t:.1f}s", fill=(255, 90, 90) if x['tingkat'] == 'GALAT' else (255, 210, 60)); d.text((cx + 4, cy + 18), x['jenis'], fill=(230, 230, 230))
    S.save(out, quality=88)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('proj'); ap.add_argument('--cepat', action='store_true', help='tanpa tangkapan layar'); a = ap.parse_args()
    qa = os.path.join(a.proj, 'build', 'qa'); os.makedirs(qa, exist_ok=True)
    srv, port = render.serve(a.proj)
    with sync_playwright() as p:
        b, pg, logs = render.open_page(p, port, a.proj, W)
        shots = pg.evaluate('window.api.shots'); dur = pg.evaluate('window.api.duration'); n = int(dur * FPS)
        print(f'memeriksa {len(shots)} shot, {dur:.1f} detik ...', flush=True)
        rows = []
        for k in range(0, n, 300): rows += pg.evaluate(KUMPUL, [k, min(n, k + 300), FPS])
        periksa_keadaan(rows)
        imgs = {}
        if not a.cepat:
            print('  gambar ...', flush=True); imgs, _ = periksa_gambar(pg, shots, dur)
            print('  urutan acak ...', flush=True); periksa_acak(p, port, a.proj, shots)
        periksa_suara(a.proj, dur)
        lembar(imgs, pg, os.path.join(qa, 'periksa.jpg'))
        b.close()
    temuan.sort(key=lambda x: (x['tingkat'] != 'GALAT', x['t0']))
    json.dump(temuan, open(os.path.join(qa, 'periksa.json'), 'w'), indent=1, ensure_ascii=False)
    g = sum(x['tingkat'] == 'GALAT' for x in temuan)
    for x in temuan[:60]:
        print(f"{x['tingkat']:10s} shot {x['shot']:>2} {x['t0']:6.1f}-{x['t1']:<6.1f} {x['jenis']}: {x['pesan']}")
    if len(temuan) > 60: print(f'... {len(temuan) - 60} lagi di build/qa/periksa.json')
    print(f'SELESAI: {g} galat, {len(temuan) - g} peringatan.' + (f' Lihat {qa}/periksa.jpg' if temuan else ''))
    sys.exit(1 if g else 0)

if __name__ == '__main__': main()
