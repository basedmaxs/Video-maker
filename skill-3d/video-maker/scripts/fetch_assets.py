#!/usr/bin/env python3
"""Unduh aset tambahan ke folder PROYEK/assets (skill bisa read-only).

  python3 fetch_assets.py avatars PROYEK Business_Male_03 Police_Female_01      # avatar tertentu, kualitas HIGH (tekstur 2048)
  python3 fetch_assets.py avatars PROYEK Male_Adult_02 --lod mid                # kualitas lebih ringan (1024) / low (512, 50% segitiga)
  python3 fetch_assets.py avatars PROYEK --all [--lod mid]                      # semua 115 tokoh (high ~376 MB, mid ~100 MB)
  python3 fetch_assets.py url PROYEK https://.../model.glb [nama.glb]           # model GLB dari URL mana pun
Avatar = Microsoft Rocketbox (MIT) lewat rilis GitHub ch-bas/rocketbox-threejs; hanya berkas yang diminta yang diunduh (HTTP Range), bukan seluruh zip.
Daftar nama: assets/avatars/katalog.txt. Mesin otomatis memakai `high` bila ada, lalu `mid`, lalu `low` (atau paksa lewat cast.lod).
Hewan (25 model) sudah dibundel di assets/animals. huggingface.co tidak bisa diakses dari sandbox Claude: kalau ingin GLB dari sana, unduh sendiri dan unggah ke chat.
"""
import sys, os, zipfile, io, urllib.request, argparse
REL = 'https://github.com/ch-bas/rocketbox-threejs/releases/download/v0.1.0/rocketbox-threejs-%s.zip'
UA = {'User-Agent': 'video-maker'}
def get(url):
    print('unduh', url); return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300).read()
class RangeFile(io.RawIOBase):
    """Berkas baca-saja di atas HTTP Range: zipfile hanya menarik daftar isi + berkas yang diminta."""
    def __init__(self, url):
        r = urllib.request.urlopen(urllib.request.Request(url, headers={**UA, 'Range': 'bytes=0-0'}), timeout=120)
        self.url = r.geturl(); cr = r.headers.get('Content-Range'); self.size = int(cr.split('/')[-1]) if cr else int(r.headers['Content-Length']); self.pos = 0; self.ranged = bool(cr)
    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos
    def seek(self, off, whence=0): self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off; return self.pos
    def read(self, n=-1):
        if n is None or n < 0: n = self.size - self.pos
        n = min(n, self.size - self.pos)
        if n <= 0: return b''
        for k in range(3):
            try:
                d = urllib.request.urlopen(urllib.request.Request(self.url, headers={**UA, 'Range': 'bytes=%d-%d' % (self.pos, self.pos + n - 1)}), timeout=300).read(); break
            except Exception as e:
                if k == 2: raise
        self.pos += len(d); return d
    def readinto(self, b): d = self.read(len(b)); b[:len(d)] = d; return len(d)
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('kind', choices=['avatars', 'url']); ap.add_argument('proj'); ap.add_argument('items', nargs='*'); ap.add_argument('--all', action='store_true'); ap.add_argument('--lod', default='high', choices=['high', 'mid', 'low', 'full'])
    a = ap.parse_args()
    if a.kind == 'url':
        d = os.path.join(a.proj, 'assets', 'models'); os.makedirs(d, exist_ok=True); name = a.items[1] if len(a.items) > 1 else a.items[0].split('/')[-1].split('?')[0]
        open(os.path.join(d, name), 'wb').write(get(a.items[0])); print('tersimpan', os.path.join(d, name), "-> pakai W.model('assets/models/%s')" % name); sys.exit()
    d = os.path.join(a.proj, 'assets', 'avatars'); os.makedirs(d, exist_ok=True)
    print('buka', REL % a.lod); rf = RangeFile(REL % a.lod); z = zipfile.ZipFile(rf) if rf.ranged else zipfile.ZipFile(io.BytesIO(get(REL % a.lod)))
    names = [n for n in z.namelist() if n.endswith('.glb')]
    want = names if a.all else [n for n in names if any(n.startswith(i + '.') for i in a.items)]
    if not want: sys.exit('Avatar tidak ditemukan. Cek assets/avatars/katalog.txt')
    tot = 0
    for n in want:
        b = z.read(n); tot += len(b); open(os.path.join(d, os.path.basename(n)), 'wb').write(b)
    print('tersimpan %d avatar (%.1f MB) di %s' % (len(want), tot / 1e6, d))
