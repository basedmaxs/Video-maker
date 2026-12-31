# QA & pemecahan masalah

## Urutan wajib sebelum render video penuh
1. `python3 scripts/doctor.py` (sekali per sesi).
2. `python3 scripts/render.py still PROYEK --w 540 --at 0.3,0.8 --cols 4` → buka `PROYEK/build/qa/sheet_*.jpg` **dan lihat gambarnya**.
   Ada teks `PERINGATAN`: sasaran terlalu kecil/besar/di luar bingkai/**terhalang** → ubah `cam` (az, el, fill) atau pindahkan benda.
   Sheet berlabel `#nomorShot dunia persen`. Periksa untuk tiap shot:
   - sasaran terbaca dan bukan benda lain yang menonjol; tokoh tidak terpotong kepalanya;
   - teks-layar tidak menutupi wajah/subjek; label tidak keluar bingkai;
   - tidak ada "benda tembus" (kamera di dalam bangunan, kaki tokoh tenggelam di trotoar → naikkan `y` ke .16);
   - warna cukup terang; kesinambungan lokasi antar shot.
2b. `python3 scripts/seq_check.py PROYEK` — semua shot harus "ok". "BEDA" berarti ada keadaan yang menumpuk antar bingkai (mis. tokoh tenggelam hanya di video, tidak di gambar uji).
2c. `python3 scripts/periksa.py PROYEK` — menjalankan **seluruh** linimasa tanpa membuat video (±4 menit untuk 105 detik; `--cepat` melewati pemeriksaan gambar). Jalankan setelah `audio.py` agar suara ikut diperiksa.
   - `GALAT` wajib diperbaiki: kamera/tokoh/benda meloncat, benda berkedip, teks keluar layar atau bertumpuk, caption lebih dari 3 kata atau 1 baris, tangan melayang lebih dari 4 cm, bingkai tidak sama bila urutan diacak, suara di luar -17 s.d. -13 LUFS atau puncak di atas -0,5 dBFS.
   - `PERINGATAN` dinilai dengan mata dari `build/qa/periksa.jpg`: subjek terlalu jauh, gambar diam, teks menutupi wajah, gelap/terang, huruf kurang terbaca, sapuan kamera terlalu cepat, potongan kamera terlalu sering.
   - Lolos pemeriksaan bukan berarti videonya bagus: cerita, kejelasan gambar, dan bunyi tetap harus dilihat dan didengar.
3. Perbaiki → ulangi langkah 2 hanya untuk shot bermasalah: `--shots 3,7`.
4. Render penuh (di bawah). Jangan render penuh sebelum langkah 2 bersih dan `periksa.py` tanpa GALAT.
5. **Setelah render:** buat lembar kontak dari video jadi (`ffmpeg -i video.mp4 -vf fps=1,scale=360:-1 fr/f_%02d.jpg`), lihat semuanya, perbesar bingkai yang aneh (tokoh terpotong/tenggelam, benda menembus, teks menutupi wajah, benda besar di depan kamera).

## Render
Satu CPU: ±0,45 dtk/frame pada 540 px, ±0,65 pada 720 px (video 45 dtk = 1350 frame). Perintah berikut **resumable** dan berhenti sebelum batas 300 detik; ulangi sampai tertulis SELESAI:
```
python3 scripts/render.py video PROYEK --w 720 --budget 215 --chunk 90
```
Draf cepat: `--w 360 --fps 15`. Final: `--w 720` (dinaikkan ke 1080×1920 saat `stitch`); mesin dengan banyak CPU/GPU boleh `--w 1080`.
Bila ada banyak mesin: `--chunk` independen—potongan `cNNNN.mp4` bisa dirender di mesin berbeda lalu disalin ke folder `build/seg_<w>_<fps>/`.

## Audio & finishing
```
python3 scripts/render.py timeline PROYEK
python3 scripts/audio.py PROYEK --voice PROYEK/suara.mp3 --mood curious     # mood: curious playful tense mystery epic chill
python3 scripts/render.py stitch PROYEK --w 720 --audio PROYEK/build/mix.wav --out PROYEK/video.mp4
```
Narasi di depan; musik dan latar otomatis menurun saat bicara (ducking); efek dari earshot menurut `PROYEK/audio.json`, `sfx` shot, dan `alat_sfx`; kekerasan akhir -15 LUFS dengan satu penguatan tetap.

## Masalah umum
| Gejala | Penyebab / solusi |
|---|---|
| `GALAT di story.js` | pesan menyebut baris/benda; cek nama benda di katalog.md, id yang dipakai `on`/`do`/`labels` harus ada |
| `kata kurang di words.json` | `say` diubah setelah `align.py`; jalankan ulang `align.py` |
| Gerak bibir/teks terlambat | `words.json` hasil perkiraan; selaraskan dengan suara asli (`align.py story.js suara.mp3`) atau berikan subtitle `--srt` |
| Layar gelap/hitam | `W.setSky` belum dipanggil di dunia itu; kabut `fogOverride` terlalu dekat |
| Ponsel hitam | layar menghadap ke arah lain: `aim:'camera'` pada `hold` |
| Model GLB putih | tekstur eksternal belum ikut (salin folder `Textures/`) |
| Avatar tidak ada | belum dibundel: `fetch_assets.py avatars PROYEK Nama` |
| Kamera menembus | tambah `dist`/kurangi `fill`, ubah `az`; peringatan TERHALANG membantu |
