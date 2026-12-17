---
name: video-maker
description: Buat video cerita pendek vertikal (bahasa Indonesia) dengan Blender lewat repo basedmaxs/Video-maker - karakter 2D kepala bulat bergaris tebal di set 3D, gerak kepala dan badan, x-ray, mode dan efek visual, teks per kata, render paralel 20 bagian di GitHub Actions. Pakai saat diminta membuat video, video animasi, atau Shorts dari naskah atau suara, atau mengubah karakter, set, atau mesin di repo itu.
---

# Video-maker

## Persiapan
1. Sambungkan repo `basedmaxs/Video-maker` dengan akses push, lalu clone. Mesin render ada di repo itu.
   Untuk still lokal perlu Python 3.13 (`pip install -r requirements.txt`) dan Node 22 (`npm ci`).
2. Bila `.claude/skills/video-maker/SKILL.md` di repo lebih baru daripada teks ini, ikuti yang di repo.
3. Untuk acuan gaya, sambungkan `basedmaxs/reference` (baca saja) dan `git pull` dulu: referensi bisa bertambah.

## Setiap kali ada perubahan
Berlaku untuk setiap perbaikan pada karakter, set, mesin, alur, atau panduan:
1. Commit dan push ke repo `basedmaxs/Video-maker` (hasil kerja per video tetap di branch `video/<slug>`, bukan `main`).
2. Bila panduan terpengaruh, perbarui skill ini (`.claude/skills/video-maker/SKILL.md`) dan `docs/story.md`.
3. Jalankan `bash tools/pack-skill.sh`, lalu kirim `out/video-maker.skill` ke pengguna.

## Membuat video

Hasil: MP4 1080x1920, 30 fps, di release `videos`. Yang ditulis per video hanya folder `video/` (dan set baru bila perlu).

## Aturan
- Semua gambar dibuat dari kode di repo ini. Jangan pakai gambar, aset, atau kode gambar dari kit lain (`render-release`, ricksmatch).
- Semua suara disintesis (`audio/`). Tidak ada audio pihak ketiga, tidak ada kredit.
- Repo referensi `basedmaxs/reference` hanya untuk dipelajari (struktur cerita, tempo, komposisi). Jangan menyalin karakter, naskah, atau frame mereka.
- Suara pengguna tidak diedit dan tidak diubah temponya.

## Bentuk karakter
Karakter digambar oleh kerangka milik pengguna, `toon/toon.ts` dan `toon/roman.js`. **Kedua file itu jangan diubah.** Tambahan ditulis di
file kita yang digabung ke lingkup yang sama (`toon/load.mjs`): `cast.js` (tokoh dan pose tangan), `motion.js` (gerak kepala dan badan),
`wardrobe.js` (rambut, topi, baju, sepatu, aksesori, benda), `xray.js`, `fx.js`. Pakai Pen, kontur, wajah, garis tepi, dan cahaya dari kerangka,
jangan membuat gaya gambar sendiri. Di set 3D tiap tokoh adalah kartu 2D yang menghadap kamera.

## Akting
Jangan biarkan tokoh berdiri diam menghadap lensa. Beri tiap aktor `"act"`: `{"role": "bicara", "speaks": true}` untuk yang berbicara dan `"auto"` untuk
yang mendengar; engine menyusun wajah, tangan, kepala, badan, dan arah hadap dari timing kata (detail dan aturan waktu di `references/story.md`).
Pose baru kira-kira tiap 2 detik, wajah baru tiap 1,2 detik, gestur selesai 4 frame sebelum katanya, energi 0,6 serius sampai 1,4 komedi.
Untuk momen penting tulis `beats` sendiri; beat tulisan tangan menang atas yang otomatis. Pemeriksa memberi catatan bila tokoh diam lebih dari 3,2 detik.

## Naskah → aksi
Tokoh harus **melakukan** apa yang diceritakan naskah, bukan hanya berdiri. Sebelum menulis `story.json`, baca naskah kalimat demi kalimat dan catat setiap kata kerja
yang menyentuh benda atau orang. Tulis tiap satu sebagai beat `"do"` pada `at` = detik kata kerjanya diucapkan (dari words.json) dikurangi sekitar 0,6 detik
(mengulur tangan lebih dulu), lengkap dengan benda di `"props"`:

| di naskah | `do` | di naskah | `do` |
|---|---|---|---|
| mengambil, mengangkat, meraih | `ambil` | duduk, bersandar | `duduk` |
| meletakkan, menaruh, menyimpan | `taruh` | berdiri, bangkit | `berdiri` |
| memberi, menyerahkan, menyodorkan | `beri` | mendorong, menggeser | `dorong` |
| melempar, melemparkan | `lempar` | menunjuk, "itu", "di sana" | `tunjuk` |
| berjalan ke, mendekati, menghampiri | `jalan` | melihat, memandang, menoleh | `lihat` |

Aturan:
1. Setiap benda yang disebut naskah dan dipegang atau disentuh harus ada: set tidak punya? Buat di `props` (`meja`, `peti`, `bangku`, gelas, buku...).
   Kata kerja yang belum ada di daftar tetap dibuat langsung, jangan dibuang dari cerita: cari dulu di makro bawaan (`minum makan suap baca tulis lari salam peluk pukul tegur kaget tertawa menangis`, dan `naik`/`turun`),
   lalu susun makro baru dari aksi yang ada, lalu tulis fungsi Python di `video/aksi.py`, dan benda baru lewat `ALIAS`/`BENDA` (urutan dan contoh: `references/aksi-baru.md`).
   Pose lengan atau gerak badan yang belum ada digambar sendiri dari data (`pose_baru`, `gerak_baru`; bawaan: `minum makan suap dorong peluk tulis baca angkat_berat tangkap`, `panjat pukul angkat_beban mengunyah`; aksi `naik` dan `turun`).
   Hanya yang di luar jangkauan (kontak tiga dimensi tepat antar tokoh, gerak kaki selain jalan/lari/duduk/jongkok, jari rumit, benda kecil yang belum digambar) dikerjakan dengan pendekatan terdekat dan disebut terus terang dalam laporan akhir.
2. Aksi tidak berhimpitan: beri jeda cukup untuk berjalan (0,9 m/detik) dan mengulur tangan. Beri-terima sekitar 3 detik bila tokoh berjauhan.
3. Kamera mengikuti aksi: key kamera mendarat pada benda atau tangan sebelum aksinya (`insert` pada benda, lalu `ms` saat diberikan).
4. Bukan semua kalimat butuh aksi; kalimat percakapan tetap memakai `"act"`.

**Pemeriksaan sebelum render penuh:** `python3 blender/stage.py` mencetak tiap aksi dan nomor gambarnya; `python3 blender/render.py stills aksi` merender gambar pada `at` + 0,4 dan + 0,9 detik tiap aksi; lihat contact sheet-nya. Pastikan benda berpindah ke tangan,
tangan menghadap sasaran, tidak ada tokoh menembus meja atau tokoh lain, dan tokoh yang duduk menempel pada dudukan. Cocokkan dengan naskah: apa yang dikatakan harus yang terlihat.

## Kamera
Kamera adalah daftar key di `"cam": {"keys": [...]}`; sintaksis, preset, rack focus, kontinuitas, dan transisi ada di `references/story.md`.
Pegangan saat merancang:
- Satu bingkai berlangsung 1,4-4 detik. Pindahkan lensa (key baru) sebelum memotong; setiap bingkai menunjukkan hal yang sedang disebut.
- Mendarat 0,33 detik sebelum kata (`"word": n`), meluncur minimal 0,5 detik, lalu menahan. Saat payoff dan reaksi lensa diam (`reaction`, `payoff`).
- Ukuran bergantian ws, ms, mcu, insert. Dua potongan di tempat yang sama harus beda satu tingkat ukuran atau 30 derajat, dan tidak melompati sumbu;
  pemeriksaan otomatis menghentikan render (`python3 blender/stage.py` untuk mengeceknya tanpa Blender).
- Rack focus (`rack` atau `focus`) saat perhatian pindah ke benda yang disebut. Gerak spesial (`orbit`, `dollyzoom`, `crane`, `low`) secukupnya, bukan tiap shot.
- Gaya referensi (empat video contoh): lensa hampir tidak pernah diam. Tiap 2-4 detik satu gerakan cepat (`whip`, `swoop`, `lowpass`; 0,3-1 detik,
  bank, lengkung, kabur) lalu melayang pelan (`drift`); sudut rendah dan lensa lebar; potongan keras jarang. Untuk cepat: `"cam": {"auto": "kinetik", "who": "a", "to": "b"}`
  menyusun key dari timing kata; tulis key sendiri bila perlu kendali.
- Pergantian tempat: dissolve atau wipe; `match`, `pushthrough`, dan `follow` bila ada benda atau tokoh yang bisa disambungkan. Jangan memakai satu jenis untuk semua.

## Gerak, efek, dan mode
Daftar lengkap ada di `docs/story.md` (di paket skill: `references/story.md`). Cara memakainya:
- Tiap shot, tokoh utama bergerak: `head`, `body`, `pose`, atau `talk`, dan berubah lewat `beats` pada kata kuncinya.
- `xray` untuk menjelaskan isi tubuh atau pikiran; set `penampang` untuk hal di bawah tanah; `ukur`, `label`, `lingkaran`, `panah` untuk menunjuk.
- `mode` menandai pergantian keadaan: `kilasbalik` (masa lalu), `mimpi` (khayalan), `bahaya`, `cctv`, `teropong`, `sorot`, `lup`.
- Satu penekanan per kalimat. Efek yang menumpuk membuat gambar sulit dibaca.

## Sebelum mendesain
Lihat 2-3 `analysis/contact_sheet.jpg` dan beberapa keyframe penuh di repo referensi yang tipe ceritanya mirip. Bandingkan still kamu dengan frame itu sebelum render penuh.

## Langkah
1. `bash tools/new-video.sh <slug>` (branch `video/<slug>`).
2. Isi `video/script.txt` (naskah persis seperti dibacakan) dan suara: `video/voice.mp3`, atau pengguna mengunggah file ke release `inbox` lalu set `"voice_asset": "namafile.mp3"`. Tanpa suara: tulis naskah dulu (sekitar 2,8 kata per detik, 45-75 detik) dan minta disetujui.
3. Waktu kata: `"task": "timing"`, commit, push. Workflow menjalankan Whisper; ambil `work/<slug>_<run>_words.json`, simpan sebagai `video/words.json`.
4. Tulis `video/story.json` (lihat `docs/story.md`; di paket skill: `references/story.md`). Ganti gambar tiap 1,5-3,5 detik, reaksi (`beats`) tepat pada kata kuncinya, jumlah `dur` sekitar suara + 1 detik.
5. `"task": "stills"`, push, lihat contact sheet. Atau lokal bila `bpy` terpasang: `python3 blender/render.py stills 30,120`. Periksa: semua karakter di dalam bingkai, teks tidak menutup wajah, tidak ada benda menembus karakter. Tunjukkan ke pengguna.
6. `"task": "trial"` (60 frame), lalu `"task": "full"`.
7. Periksa `<slug>_qa.jpg` dan `_qa.txt`, berikan tautan unduh MP4, sebutkan apa yang tidak diperiksa (kamu tidak bisa mendengar audio).

Push ke branch `video/**` sudah memicu workflow; tidak perlu akses Actions API. Jangan push hasil kerja video ke `main`. Repo publik: naskah dan suara terlihat siapa saja, beri tahu pengguna.

## Render
Mesinnya Blender Cycles di CPU. Push `"task": "full"` memecah frame menjadi 20 bagian paralel. `samples` (bawaan 8) dan `scale` (bawaan 75 persen, lalu diperbesar) di story.json menaikkan mutu dengan waktu lebih lama.

## Menambah set, kostum, atau efek
- Set: fungsi baru di `blender/sets.py` (gambar dataran di `blender/draw.py`).
- Rambut, topi, baju, benda: tabel di `toon/wardrobe.js`. Pose: `toon/cast.js`. Gerak: `toon/motion.js`.
- Efek gambar: `toon/fx.js` (daftarkan juga ukurannya di `SPRITES` pada `blender/fx.py`). Mode dan efek layar: `blender/fx.py`.
Buat di `main` bila berguna untuk video berikutnya, dan cek dengan still.
