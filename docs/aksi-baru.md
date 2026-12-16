# Aksi baru sesuai cerita

Naskah boleh menceritakan apa saja; tokoh harus melakukannya. Bila kata kerja belum ada di daftar `do` (jalan lihat tunjuk ambil taruh beri lempar duduk berdiri dorong),
**buat aksinya langsung saat membuat video**, jangan membuang adegannya. Urutan pilihan, dari yang paling ringan:

1. **Cukup nama lain?** Sudah ada makro bawaan di `blender/aksi_std.json`: `minum baca lari salam peluk tegur kaget tertawa menangis`.
   Contoh: `{"at": 3.0, "do": "minum", "to": "gelas1"}`, `{"at": 5.0, "do": "peluk", "to": "tani"}`, `{"at": 6, "do": "lari", "to": "peti1"}`.
2. **Bisa disusun dari yang ada?** Tulis **makro** di `story.json` (`"aksi"`), di `video/aksi.json` (semua cerita pada video itu), atau di satu shot (`shots[i].aksi`).
3. **Butuh gerak yang tak bisa disusun?** Tulis fungsi **Python** di `video/aksi.py` (contoh `tendang` di bawah).
4. **Butuh benda baru?** Nama lain untuk benda kecil yang ada (`ALIAS`), benda 3D baru (`BENDA` + fungsi pembangun), atau gambar benda kecil baru di `toon/wardrobe.js` (`PROPS`).
5. **Butuh pose atau gambar tangan yang belum ada** (misalnya menyuap, memanjat)? Pakai pose terdekat, lalu katakan terus terang kepada pengguna pose apa yang dipakai sebagai gantinya.

Aksi yang dibuat untuk satu cerita yang berguna lagi disalin ke `blender/aksi_std.json` (makro) atau `blender/props.py` (Python) di repo, supaya cerita berikutnya sudah punya.

## Makro (JSON)
```json
"aksi": {
  "sorak": { "default": { "tahan": 1.0 }, "langkah": [
      { "pose": "angkat", "expr": "girang", "body": "joget", "tahan": "$tahan" },
      { "sesudah": true, "pose": "santai", "body": "none", "tahan": 0.1 } ] },
  "minum": { "default": { "tahan": 1.4 }, "langkah": [
      { "do": "ambil", "to": "$to", "jika": "to" },
      { "sesudah": true, "pose": "angkat", "head": "dongak", "tahan": "$tahan" },
      { "sesudah": true, "pose": "santai", "head": "none", "tahan": 0.2 } ] } }
```
Dipanggil sebagai beat: `{ "at": 4.0, "do": "sorak", "tahan": 1.5 }`.
- `$nama` diganti nilai kunci yang sama pada beat pemanggil (`to`, `tahan`, `dx`, ...), atau nilai `default`. `$who` = tokoh yang memanggil.
- Langkah berisi beat biasa (`expr pose head body look item itemL sit jump fall tilt xray ghost`) **atau** aksi bersarang (`"do": ...`, bawaan, makro lain, atau Python).
- `dt` = jarak waktu dari pemanggilan. `sesudah: true` = tunggu sampai tokoh itu selesai dengan langkah sebelumnya; `sesudah: ["$to"]` = tunggu juga tokoh lain.
  `tahan` = lama tokoh sibuk (akting otomatis tidak mengganggu, aksi berikutnya menunggu). `who` = langkah ini untuk tokoh lain (`"$to"`). `look_ke` = menoleh ke tokoh atau benda. `jika` = lewati langkah bila parameter itu tidak ada.
- `"kamera": "dua"` pada makro (di samping `langkah`) membuat kamera otomatis memingkai kedua tokoh (pemanggil dan `to`) saat aksi berlangsung.
- Gerak kepala dan badan bertahan sampai dilepas: akhiri dengan `head: "none"`, `body: "none"`, dan pose `santai`.

## Python (`video/aksi.py`)
```python
import props
ALIAS = {"piring": "panci"}                                   # benda kecil bernama lain, digambar sebagai yang ada

def tendang(c, a, b):                                        # c = konteks shot, a = tokoh, b = beat {"at", "do", "to", ...}
    tg = c.resolve(b["to"], b["at"], a["who"]); p = tg["prop"]
    ta = c.approach(a, b["at"], tg, 0.7)                     # berjalan sampai 0,7 m; mengembalikan waktu tiba
    c.look(a, ta, tg); c.beat(a, ta, body="condong", pose="silang")
    hit = ta + 0.35; x, y, z, _, _ = props.prop_state(p, hit)
    p["segs"].append(dict(t0=hit, t1=hit + 0.8, frm=(x, y, z), to=(x + 1.4, 0.0, z), arc=0.9, spin=720.0))
    c.beat(a, hit + 0.5, body="none", pose="santai")
    c.mark(ta, "frame", (x + 0.7, 0.5, z), 4.5)              # kamera otomatis mendarat di sini
    c.busy(a, b["at"], hit + 0.7)
AKSI = {"tendang": tendang}

def build_tong(x, y, z, s, ry):                              # dipanggil di Blender; impor bpy/sets di dalamnya saja
    import sets
    return sets.barrel(x, z, s * 1.3)
BENDA = {"tong": dict(top=1.17, r=0.5, hw=0.5, hd=0.5, seat=True, build=build_tong)}   # top = tinggi atas, r = jarak berdiri, hw/hd = setengah lebar/dalam
```
Alat di `c` (`props.Ctx`): `resolve(to, t, who)` (tokoh, benda, atau titik) · `approach(a, t, tg, jarak)` / `approach_front` / `walk(a, t, (x, z))` · `look(a, t, tg)` ·
`beat(a, t, **kunci)` · `busy(a, t0, t1)` · `held(a, t)` · `hand(a, t, arah_x)` · `new_item_prop(kind, (x, y, z))` · `mark(t, "insert"|"frame", (x, y, z), tinggi_m)` · `stand_up(a, t)` · `actors`, `props`, `free_at`.
Benda bergerak lewat `p["segs"]` (`t0 t1 frm to arc spin`) dan muncul/hilang lewat `p["events"]` (`(waktu, tampak)`).

## Memeriksa
`python3 blender/stage.py` mencetak setiap aksi dengan nomor gambarnya; `python3 blender/render.py stills aksi` merender 0,4 dan 0,9 detik setelah tiap aksi. Lihat contact sheet-nya:
benda ada di tangan, tangan menghadap sasaran, tidak menembus meja atau tokoh lain, dan hasilnya cocok dengan kalimat naskah.
