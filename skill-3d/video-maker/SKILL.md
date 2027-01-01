---
name: video-maker
description: Buat video animasi 3D low-poly vertikal 9:16 (YouTube Shorts / TikTok / Reels) bergaya cerita-penjelas ala kanal "Kira" - tokoh 3D semi-realistis modern (Microsoft Rocketbox: 115 manusia + 25 hewan berangka, bahan PBR, cahaya potret) dengan ekspresi wajah & sinkron bibir, dunia 3D low-poly, satu shot kamera dinamis per frasa narasi, teks piksel di tengah layar, label penjelas, efek, musik mengikuti cerita dan SFX dari earshot (tanpa kredit). Masukannya naskah + rekaman suara pengguna; keluarannya MP4 1080x1920. Gunakan saat pengguna minta video animasi 3D, video penjelas/explainer, cerita animasi, shorts dari naskah, "buat video seperti ini", animasi dari voiceover/suara saya, atau memperbaiki hasil animasi yang jelek/sulit dimengerti.
---

# video-maker (v33) — video penjelas 3D, satu gambar untuk setiap frasa

Gaya acuan: cerita-penjelas 3D low-poly (kamera selalu dekat pada hal yang sedang diucapkan, ganti shot tiap 1,5–3 dtk, teks piksel oranye di tengah, label penjelas, efek).
Semua dirender dari kode (three.js di Chromium tanpa GPU) → tidak ada aset berlisensi yang harus dikreditkan, selain yang tertera di `assets/models/LICENSES.md` (Rocketbox MIT, Kenney CC0).
Aturan lama (kartu 2D, diorama PBR, dsb.) **tidak berlaku**; semuanya diganti oleh dokumen ini.

## Gaya 'terang' (v33, dipilih untuk video penjelas "cara membuat")
Pengguna mengirim contoh kanal "Easy Explainer" dan meminta gaya itu diikuti: dunia terang, kamera satu take yang tidak pernah diam, benda merakit sendiri, label dan angka, gelembung sisipan, caption kecil. Untuk permintaan seperti itu baca `references/gaya-terang.md` dan pakai `story.style: 'terang'`; aturan shot/teks di bawah berlaku untuk gaya lama. Aturan pengguna yang tetap berlaku: caption satu baris maks 3 kata, alat berfisika wajar, bunyi tanpa kredit.

## Alur kerja (ikuti berurutan)
`S` = folder skill ini. `P` = folder proyek (mis. `/mnt/user-data/outputs/proyek-x`). Skill bisa read-only; semua keluaran ke `P`.

1. **Persiapan.** `python3 S/scripts/doctor.py` · `python3 S/scripts/init_project.py P`.
   Pastikan ada **naskah** dan **rekaman suara pengguna** (`P/suara.mp3|wav|m4a`). Tidak ada suara? Boleh lanjut dengan perkiraan waktu (`--estimate`), tetapi beri tahu pengguna bahwa video final menunggu suaranya.
2. **Rancang shot** — baca `references/sinematografi.md`. Pecah naskah menjadi shot 4–9 kata; tiap shot = satu gambar yang menunjukkan *persis* kata itu.
3. **Pilih tokoh & dunia.** Lihat gambar `S/assets/avatars/katalog-1.jpg`, `katalog-2.jpg` (dengan *view*) lalu pilih avatar; pilih benda dari `references/katalog.md`.
   7 avatar manusia berkaos polos dan 25 hewan sudah dibundel (**pakai tokoh kaos ini secara default**: Male_Adult_09, Male_Adult_16, Male_Child_02, Female_Adult_08, Female_Adult_17, Female_Party_02, Female_Child_01; warna kaos otomatis, ganti dengan `cast.tee:'#hex'`) (hewan: `S/assets/animals/katalog-hewan.jpg|txt`). Avatar lain (semua 115 tersedia) → `fetch_assets.py avatars P Nama` (default kualitas **high**, tekstur 2048; `--lod mid` lebih ringan; `--all` semuanya). Hewan: `cast: { rex: { animal: 'dog' } }`. Butuh model khusus (GLB Poly/SimReady/0AD dari HuggingFace — **tidak bisa diunduh dari sandbox**) → minta pengguna mengunggah `.glb`, pakai `W.model`.
4. **Tulis `P/story.js`** sesuai `references/story-api.md` (contoh lengkap: `S/examples/demo-pesan/story.js`; templat: `S/templates/story.template.js`).
5. **Waktu kata (wajib diukur).** Sekali per mesin: `pip install --break-system-packages onnxruntime`. Model pengenal suara diunduh otomatis dari rilis GitHub saat pertama dipakai (±290 MB; bisa juga lebih dulu dengan `align.py --unduh-model`). Lalu `python3 S/scripts/align.py P/story.js P/suara.mp3 -o P/words.json` (±45 detik untuk video 105 detik); harus tercetak "Diukur dari rekaman". Periksa kata yang disebut "perlu dicek". Bila tercetak PERKIRAAN, caption bisa delay sampai beberapa detik: jangan dipakai untuk hasil akhir. Setelah `words.json` berubah, buat ulang timeline dan render ulang (potongan adegan ikut bergeser), dan cek `do`/`act`/`audio.json` yang melewati akhir shot. Alternatif: `--srt subtitle.srt` bila pengguna punya subtitle berwaktu (CapCut/Whisper), atau `--estimate`.
6. **QA gambar (wajib).** `python3 S/scripts/render.py still P --w 540 --at 0.3,0.8 --cols 4` lalu *lihat* `P/build/qa/sheet_*.jpg`; tangani semua `PERINGATAN`. Jalankan juga `python3 S/scripts/seq_check.py P` (bingkai hasil lompat harus sama dengan hasil render berurutan). Ulangi sampai tiap shot jelas. Lalu jalankan `periksa.py` (bagian "Periksa sebelum render"). Setelah render video, **lihat bingkai video aslinya** (`ffmpeg -vf fps=1,scale=360:-1`) dalam lembar kontak: gambar uji tidak selalu sama dengan video. Ringkasan pemeriksaan: `references/qa.md`.
7. **Render.** `python3 S/scripts/render.py video P --w 720 --budget 215 --chunk 90` — jalankan **berulang** sampai "SELESAI" (tiap panggilan <300 dtk). Beri tahu pengguna perkiraan waktu (±0,65 dtk/frame; 40 dtk video ≈ 15 menit di 720p).
8. **Audio + penggabungan.**
   `python3 S/scripts/render.py timeline P` → `python3 S/scripts/audio.py P --voice P/suara.mp3 --mood curious` → `python3 S/scripts/render.py stitch P --w 720 --audio P/build/mix.wav --out P/video.mp4`.
9. **Serahkan** `P/video.mp4` (present_files) + sebutkan: jumlah shot, durasi, bagian yang masih perkiraan, kredit aset. Tawarkan revisi per shot (render ulang hanya perlu bila `story.js` berubah; potongan lama dihapus: `rm -r P/build/seg_*`).

## Periksa sebelum render (v31, wajib)
`python3 S/scripts/periksa.py P` setelah `audio.py`, sebelum `render.py video`. Jangan render penuh selagi ada `GALAT`; lihat `P/build/qa/periksa.jpg` untuk tiap `PERINGATAN`. Rinciannya di `references/qa.md`.

Bila pengguna memberi video contoh, ukur dulu: `python3 S/scripts/bandingkan.py contoh.mp4 hasil.mp4` (potongan per 10 detik, seberapa sering gambar berubah, kekerasan suara), lalu lihat lembar bingkai keduanya berdampingan.

## Kamera halus (bawaan, v19)
- Gaya bawaan video bernarasi (tanpa dialog). **Tidak mengikuti musik**: tanpa potongan beat, hentakan, atau denyut zoom (pengguna menolak semua gaya beat).
- Satu gerakan menerus yang meluncur ke benda saat namanya disebut; luncuran makin lama bila jaraknya jauh. Potong hanya bila adegan pindah tempat.
- Sasaran per shot bisa dipilih lewat `cam.benda` (`{on, az, el, jarak, off}`); sudut yang ditulis sendiri tidak dibatasi. Tokoh tersembunyi kecuali `cam.orang` atau `beat.orang: true` (tokoh tampil di semua shot, lihat bagian karakter).
- `story.beat.bpm` hanya untuk musik (alat bergerak menurut fisikanya sendiri, lihat bagian alat). Setelah mengganti gaya kamera, jalankan ulang `timeline` lalu `audio.py`.

## Alat dengan fisika (v20): palu, gerinda, las, bor

`engine/fisika.js` menyimulasikan alat tanpa tangan (gravitasi, torsi tangan, pegas-redam, tumbukan, pantulan, percikan balistik yang memantul di tanah). Palu memukul paku sampai masuk, gerinda membuat alur potong, las membuat manik yang mendingin dan elektrodanya habis, bor membuat lubang dan serpihan. Suaranya dibuat dari waktu simulasi (`timeline.json` > `alat_sfx`), jadi **selalu jalankan `timeline` lalu `audio.py` setelah mengubah alat atau waktu shot**.

- Atur titik kerja sendiri di setiap shot beralat; titik bawaan sering tidak terlihat kamera:
  `cam: { alat: { kind: 'hammer', tugas: [{ on: 'rak', titik: [[x,y,z], [x,y,z]], n: [0,1,0], g: [-1,.1,.25], dari: .05, kayu: true }] } }`
- Opsi: `alat.skala` (ukuran alat), `angkat` (tinggi ayunan palu, bawaan 1), `warna` (warna paku).
- `kind`: `hammer` `grinder` `welder` `drill`. `p` titik kerja (dunia, benda di keadaan dasar), `q` ujung alur potong/las, `titik` paku-paku, `n` arah keluar permukaan, `g` arah ke gagang, `dari`/`sampai` detik di dalam shot.
- Benda sasaran harus sudah muncul saat alat menyentuhnya (`do.pop` sebelum `dari`). Titik di bawah atau di belakang benda tidak terlihat: cek dengan `render.py still` di beberapa waktu per shot.

## Alat di tangan tokoh dengan fisika (v22)

`engine/fisika_tangan.js` menggerakkan aksi `chop` `hammer` `pickaxe` (ayunan: angkat dengan pegas, jatuh dipercepat, memantul), `dig` `sweep` (pegas mengejar pose), `grind` `weld` (getaran dan hentakan balik), lengkap dengan serpihan, tanah, dan percikan yang memantul di tanah. Otomatis lewat `act: { id: { clip: 'hammer' } }`; suaranya masuk `alat_sfx` hanya bila tokohnya terlihat di shot.

## Teks kata (v23)

Satu baris, paling banyak 3 kata sekali tampil, mengikuti ucapan (kata aktif menyala). Huruf Lilita One (U dan V jelas beda), putih bergaris gelap, kata aktif kuning. Dipotong otomatis di tanda baca dan bila lebih dari 17 huruf. Tidak perlu diatur di `story.js`. Teks layar `hud` juga dibuat pendek (paling banyak 3 kata).

## Gambar yang menjelaskan narasi (v30)

- **Dekat.** Kamera halus kini mengisi bingkai lebih penuh. Untuk bidikan benda: `cam.benda: [{ on, az, el, jarak, off, dekat: true, pas: true }]` (`dekat` = tidak diperlebar untuk tokoh, `pas` = jarak dipakai persis). `t: detik` pada sasaran menentukan waktu pindah; `cam.jeda` mengatur jeda minimum antar pindah.
- **Tunjukkan akibatnya, jangan hanya tokoh melihat.** Api tercekik: `ashheap` naik dengan `move`, api mati dengan `do: [{ id, at, dur, padam: true }]`. Benda diseret: `bbq part:'drag'` dengan `do: [{ id, ulur: true }]`. Larangan: `bbq part:'cross'` muncul (`pop`) saat bendanya disebut, `chemlabel`, `spill`.
- **Penutup jangan diam:** pindah bidikan mengikuti kata yang disebut, lalu mundur.
- Bagian yang menempel di tutup (daun engsel) ikut berputar lewat `userData.ikutPivot`.
- Bila lengan kurang panjang, bahu ikut maju (`motion.js`) sehingga tangan tidak melayang.
- Periksa potret kecil: huruf, ukuran subjek, dan apakah gambar terbaca tanpa suara.

## Karakter yang bekerja dan latar sesuai cerita (v24, v25)
Aktifkan dengan `beat: { style: 'halus', orang: true }`. Setiap shot diberi `act` yang cocok dengan narasinya; tokoh berdiri sendiri di dekat titik kerja dan tangannya mengikuti benda.
- `{ clip: 'pakai' }` memegang alat fisika shot itu (`cam.alat`): palu, gerinda, las, bor.
- `{ clip: 'raih', ke: { on: 'tutup', p: [x, y, z] } }` satu atau dua tangan (`tangan: 'LR'`) menyentuh titik, mengikuti bendanya; `sampai` = detik melepas, `putar: true` = memutar kenop.
- `{ clip: 'cat', ke: {...} }` mengecat dengan kuas; `{ clip: 'tuang', ke: {...} }` menuang isi ember.
- Gestur: `angkatbahu`, `lihat`, `tolak`, `think`, `cheer`, `ouch`, `throw`, `carrytray`, `push`, `point`. Gestur ke penonton otomatis menoleh ke kamera.
- Posisi: `sisi` (derajat dari titik, 0 = +z), `jarak`, `diam: [x, z]` (satu tempat untuk semua tugas). Bila dua tugas berjauhan (> 0,6 m) tokoh dan kamera berpindah bersamaan dengan potongan.
- Tulis beberapa aksi berurutan dengan `segs: [{ at, clip, ... }]`.
- Latar per adegan (`W.add`): `bengkel`, `pagarPapan`, `jemuran`, `potTanaman`, `mejaMakan`, `lampuGantung`, `pohonTeduh`, `terik`, `dekLantai`, `lantaiSemen`, `tumpukDrum`, `papanBahaya`. Contoh lengkap: `examples/demo-pemanggang/story.js`.
- Wajib periksa: `render.py still` di beberapa titik per shot; tokoh tidak terpotong tepi layar, tidak menutupi titik kerja, tidak tertutup tiang atau pohon.

### Tangan menyentuh benda (v25)
- `{ clip: 'dorong', ke: { on: 'drum', p: [x, y, z] } }`: kedua telapak menempel pada titik itu dan tokoh ikut bergerak sejauh benda bergeser (mundur bila perlu). Untuk beberapa orang, beri tiap orang titik dan `sisi` sendiri.
- Gestur `sajikan` = satu tangan terbuka mempersilakan; pakai untuk memperkenalkan hasil. `angkatbahu` cukup 1-2 kali per video.
- Setelah tugas terakhir `pakai`, alat otomatis diturunkan ke samping pinggul; `sampai` mengatur kapan.
- Jangkauan diatur otomatis (`dekatkan` di `engine/tokoh.js`). Bila tangan masih tidak sampai, kecilkan `jarak` atau pindahkan `sisi`.
- Alat baru: tambahkan titik genggam di `GENGGAM` dan arah gagang di `GAGANG`, kalau tidak telapak akan melayang di samping alat.

### Periksa cerita dan keterlihatan (v26)
- Benda yang disebut narasi harus terlihat: daging di atas bara pakai `coals` dengan `api: 0`; benda kecil pakai `cam.benda: [{ on, jarak, dekat: true }]`.
- Keadaan benda harus masuk akal: jangan mengelas atau mengebor drum yang arangnya menyala.
- Benda yang dilempar: `hold: { budi: { hand: 'R', prop: 'steak', sampai: 1.0 } }`, lalu `do` memunculkan benda di dunia pada detik yang sama dengan `arc.from` di posisi tangan saat itu.
- Titik kerja diletakkan di sisi benda yang dekat tokoh, supaya alat tidak harus diangkat melewati badan.

## Kamera farming (opsional: `beat.style: 'farming'`)
- Pakai hanya bila pengguna meminta potongan mengikuti musik: kamera fokus ke **benda**. Acuan pengguna: channel Zack D. Films (ditiru dari gaya umumnya; videonya tidak bisa diputar di sini).
- **Satu kisi ketukan untuk seluruh video**: potongan hanya tiap 2 ketukan (`beat.tiap`, naikkan ke 4 bila terasa terlalu cepat), dihitung dari awal lagu. Awal shot digeser ke titik kisi yang paling sedikit memotong ucapan; `do.at` dan `sfx.at` dibulatkan ke ketukan.
- **Gerak selalu sama**: tiga sudut bergiliran, hentakan zoom 0,2 dtk tepat di potongan, lalu maju pelan. Tanpa whip, roll, atau denyut zoom.
- Jarak dan sisi pandang dihitung dari keadaan dasar benda supaya kamera tidak meloncat di tengah potongan saat benda muncul atau bergerak.
- **Tokoh tidak harus tampil**: disembunyikan, dan gerinda/las/palu/nampan bergerak sendiri. `cam.orang:true` menampilkan tokoh untuk shot yang memang tentang orang.
- Sasaran otomatis dari nama benda di narasi (`narator.kata` untuk sinonim). Atur sendiri dengan `cam.benda:['tutup',{on:'vb',az:90,el:5,jarak:1.5}]` bila sebuah shot tertutup benda lain atau terlalu dekat.
- `story.beat={bpm:124,off:0,tiap:2,style:'farming'}` (hanya bila memilih farming); samakan bpm dengan musik (`audio.py --mood playful` = 124). Gaya lain: `'narator'`, `'tenang'`, `'kencang'`. `cam.farm:false` mematikan per shot.
- Selalu lihat `render.py still PROYEK --at .15,.55,.92` sebelum render penuh.

## Pemanggang drum dan sinkron ketukan (v14)
- Musik: `audio.py PROYEK --voice suara.wav --mood playful` (124 bpm). `cam.cuts` hanya dipakai gaya `tenang`/`kencang`; gaya kamera bawaan ada di bagian "Kamera halus" di atas.
- Tanpa transkrip otomatis (host model diblokir), minta naskah dari pengguna lalu `align.py` memetakannya ke jeda suara.
- Benda baru: `bbq` (bagian-bagian drum), `steak`, `ribs`, `dial`, `coil`; alat `welder grinder tray`; op `rot` dan `arc`. Lihat `examples/demo-pemanggang` dan `engine/props_bbq.js`.
- Cek lembar `render.py still --at .1,.5,.9` sebelum render penuh; lebar potret sempit, pakai `dist` 4-5 m untuk tokoh + benda.

## Pemeriksaan visual sebelum menyerahkan video (v13)
- Selalu periksa **video jadi**, bukan hanya gambar uji: lembar kontak 1 bingkai/detik, lalu perbesar bingkai yang mencurigakan. Bug yang terlewat sebelumnya: tokoh perlahan tenggelam ke tanah, kepiting dengan kaki dan mata terlepas, kamera terlalu dekat ke tajuk pohon, tokoh tidur tertutup tumpukan kayu, benda belum dibangun sudah terlihat (rangka pondok).
- Kamera: jangan menaruh benda besar (karung, tumpukan kayu, kayu bulat) di antara kamera dan tokoh; pakai `cam.from/to/look` dari sisi lain. Tokoh harus terlihat utuh (kepala sampai kaki) kecuali sengaja close-up.
- Teks kata: berada di sekitar 68% tinggi layar. Letakkan tokoh/aksi di atas garis itu (turunkan `look` supaya tokoh naik di bingkai).
- Benda yang baru dibangun/ditebang: sembunyikan sebelum waktunya dengan `do:[{id, at:0, vis:false}]` di shot-shot sebelumnya.
- Aset otomatis kini memberi bayangan bulat lembut di bawah batu, semak, peti, dst. (`blob:false` untuk mematikan).

## Aturan membuat dan memakai benda (v12) — hindari benda melayang, terkubur, atau salah ukuran
- **Alas di y=0.** Setiap benda dibangun dengan titik asal di tengah alasnya (tidak melayang, tidak terkubur). Pengecualian yang sah ada di daftar `props_check.py`; benda berasal-tengah (coin, frame, window, tv, curtain, magnifier, paper, phone, ...) ditaruh dengan `at:[x, tinggi, z]`.
- **Menempel ke tanah otomatis:** `W.add('boat', { at:[-17, 17] })` (dua angka) atau `at:[x, null, z]` mengambil tinggi tanah dari `W.terrain`/`W.dress`. `at:[x,y,z]` memakai y apa adanya.
- **Ukuran lewat `s` saja:** `W.add` yang menskalakan. Benda yang mengatur `s` sendiri tercatat di `NO_SCALE` (world.js). Jangan menskalakan dua kali; pemeriksa menandai `S-GANDA`.
- **Nama benda unik.** Nama sama di dua berkas diam-diam saling menimpa; pemeriksa menandai `DUPLIKAT`.
- **Bahan:** bahan `vertexColors` wajib punya atribut warna, bahan bertekstur wajib punya UV; kartu transparan memakai `ClampToEdge`. Gunakan `mat()`, `vtint()`, `merge()` dari `engine/ps2paint.js`.
- **Periksa sebelum dipakai:** `python3 scripts/props_check.py` (otomatis juga di `doctor.py`) dan `python3 scripts/assets.py all` (lembar visual semua benda, kamera otomatis).

## Aset PS2 otomatis dan penata dunia (v11) — dunia tidak lagi polos
Dunia dibuat dari satu panggilan: `W.setSky('day'); W.dress('pantai', { seed:11, R:34, flat:14, clear:[[x,z,r],...] });` lalu tambahkan benda cerita dan tokoh. Preset: **pantai** (pulau berkontur, laut + buih, palem, semak, rumput, bunga, batu, kerang, kayu hanyut, kepiting, camar), **hutan** (pohon rapat, pakis, jamur, batu berlumut, kayu tumbang), **gurun** (bukit pasir, kaktus, pohon mati, batu).
- `clear` = lingkaran yang dikosongkan (tempat tokoh/benda cerita). `flat` = jari-jari area datar (tokoh berdiri di y=0, jadi taruh aksi di area ini). `density` 0.5–2. `paths:[[[x,z],[x,z]...]]` = jalan setapak di tanah. Tinggi tanah: `W.heightAt(x,z)`.
- Tanpa preset: `W.terrain({kind:'island'|'grass'|'desert'})`, `W.shoreline()` (buih), `W.scatter('palm2', {n:20, area:{c:[0,0],r:30,r0:10}, cluster:{k:4,r:6}, hMin:.1, s:[.8,1.3], variants:3, avoid:['api',[x,z,r]]})` — menyebar **apa saja** dari katalog dengan instancing (ratusan benda tetap ringan).
- Aset baru (bertekstur lukis 128 px + warna vertex): palm2 tree2 bush2 fern grass flower2 mushroom rock2 rocks2 driftwood log2 stump2 shell starfish coconut crab(gerak) gull(terbang) crate2 barrel2 rope lantern signpost fence2 tent hut tiki ruin deadtree dock. Benda simulasi (kemah, pondok, panci, karung, kayu) ikut bertekstur.
- Lihat semuanya: `python3 scripts/assets.py sheet` (lembar katalog) dan `python3 scripts/assets.py dress hutan` (pratinjau preset). Aset sendiri: tambah fungsi di `engine/ps2assets.js` (objek `KIT`) memakai `mat()`, `vtint()`, `merge()`, `tube()`, `lump()` dari `engine/ps2paint.js`.

## Video simulasi: tokoh beraksi, narasi dari luar layar (v10)
Pola untuk "simulasi bertahan hidup / membangun / eksperimen": tokoh **melakukan**, bukan bicara; narator di luar layar; banyak bidikan **tanpa tokoh** yang menggambarkan narasi.
- **Aksi** (`act:{budi:{clip:'chop'}}`): chop pickaxe hammer dig sweep throw carry carrylog carrysack push lift fish torch clap dance fall. Alat otomatis di tangan; yang berjalan (carry*, push, torch) pakai `from/to/speed` seperti `walk`. Rinci di `references/story-api.md`.
- **Bidikan ilustrasi** tanpa tokoh: kamera `from/to/look` ke benda (`on:'panci'`), `labels`, dan HUD `counter` (HARI 1→21), `bar` (air/energi), `chart` (garis/batang). Tanpa `say` pun boleh.
- **Benda simulasi**: campfire stump plank pole logs leanto(part) raft sack pot beach. `do:[{id,pop}]` memunculkan bangunan bertahap, `do:[{id,topple}]` merobohkan pohon.
- Alur: tulis narasi per shot -> suara -> `align.py` -> susun aksi per shot (satu aksi jelas per shot) -> `render.py still` cek (peringatan TERHALANG!) -> video. Contoh lengkap: `examples/demo-simulasi/`.
- Selang aksi dalam satu shot: `act:{budi:{segs:[{at:0,clip:'chop'},{at:3,clip:'wave'}]}}`. Jaga waktu `do`/`segs` lebih kecil dari panjang shot (shot mengikuti panjang narasi).

## Gaya PS2 tahun 2000-an (v7/v8)
- `style: 'ps2'` di `export default {…}` pada story.js = **tema visual PS2 dengan gambar tetap bersih** (resolusi penuh, antialias, tidak pecah). Tanpa `style` tampilan tetap modern.
- Yang berubah: bahan dunia dibuat **low-poly bersegi** (flat shading), tekstur lantai/dinding kecil (128 px) tapi halus, warna lebih jenuh dan kontras, **kabut dekat**, **bayangan bulat (blob)** di bawah tokoh pengganti bayangan peta, bahan tokoh disederhanakan (tanpa normal map/IBL, tekstur 256 px).
- Opsi: `style:{ name:'ps2', fog:[22,120], sat:1.12, tex:128, flat:true, blob:true, scan:false }`.
- **`style:'ps2-retro'`** = versi konsol asli yang sengaja kasar: render 480 garis dibesarkan tanpa penghalusan, warna 15-bit + dither, vertex bergoyang, tekstur 64 px. Opsi: `lines`, `levels`, `snap`, `scan` (garis TV tabung). Pakai hanya bila ingin efek nostalgia ekstrem.

## Lip-sync dari suara asli (v9)
- `align.py P/story.js P/suara.mp3 -o P/words.json` kini juga menulis `P/env.json` (selubung amplitudo suara). Mesin memakainya otomatis: bukaan mulut naik-turun mengikuti suku kata sebenarnya dan menutup di lembah suara (korelasi mulut-suara naik dari 0,39 ke 0,56 pada uji; waktu tepat, tanpa selisih frame). Tanpa suara (`--estimate`) lip-sync tetap jalan dari ejaan.
- Contoh dialog dua tokoh gaya PS2: `examples/demo-dialog/story.js` (siapkan suara sendiri). Untuk shot bicara setengah badan pakai `part:'head'` dengan `fill:.4` (bukan `torso`, kepala bisa terpotong). Bidikan dua tokoh: pakai `cam:{ from, to, look }` eksplisit.
- Render referensi: video 25 detik (755 frame) 540 px selesai ±100 detik; `stitch` menaikkan ke 1080×1920 (CRF 20, ±22 MB).

## Wajah hidup (v6)
- Rocketbox punya 15 visem + 52 bentuk wajah; `engine/face.js` memakainya: lip-sync ejaan Indonesia dari `words.json`, kedip acak, alis/anggukan pada kata penting, tatapan mata + kepala (ke lawan bicara atau kamera), tokoh pendengar bereaksi. Semua otomatis; cukup beri `talk:'id'` pada shot. Opsi: `act.look`, `act.face` (ekspresi), `segs` untuk ganti ekspresi di tengah shot.
- Untuk close-up bicara: `cam:{ part:'head', fill:.7 }`, `act:{ id:{ clip:'talk', face:'happy', look:'camera' } }`.

## Tampilan modern (v5)
- Tokoh memakai PBR penuh (peta normal + kekasaran), pencahayaan berbasis gambar (IBL) per langit, **lampu potret** yang mengikuti kamera (utama hangat + tepi dingin), kulit hangat, rambut/bulu mata bertepi halus, mata mengilap, bayangan jatuh ke wajah dan baju.
- Kualitas tekstur otomatis: `high` (2048) bila `P/assets/avatars/Nama.high.glb` ada, lalu `mid`, lalu `low`. Untuk close-up wajah, ambil `high` dengan `fetch_assets.py`. Paksa dengan `cast: { x: { avatar, lod: 'mid' } }`.
- Hewan (`engine/critter.js`): berjalan diagonal, lari, makan/merumput, patuk, kepak sayap, ekor, telinga; antarmuka sama dengan manusia (`act`, `cam on`, `do`).

## Aturan penting (ringkas)
- **Gambar = kata.** Shot yang tidak memperlihatkan hal yang sedang diucapkan harus diganti.
- Satu `set` (dunia) boleh dipakai banyak shot; tokoh yang sama muncul di banyak dunia lewat `W.cast` yang sama. Dunia dibangun sekali (render sangat cepat setelahnya).
- Selalu beri `id` pada benda yang disorot. Selalu periksa sheet QA sebelum render panjang; perbaikan setelah render mahal.
- Teks-layar berada di 64–76% tinggi; sasaran jangan di sana. Label penjelas ≤3 kata, hanya untuk istilah baru.
- Malam hari tetap terang (`night` sudah dikoreksi). Interior: `setSky('indoor')` atau `ground('wood')` + `room`.
- Bahasa: teks mengikuti naskah (Indonesia/Inggris); font piksel mendukung huruf Latin dasar (tanpa aksen khusus).
- Jangan menaruh tokoh nyata/figur publik atau merek berhak cipta; gunakan tokoh generik.

## Suara mengikuti cerita (v27)
- Efek suara berasal dari **earshot** (MIT, hasil suaranya bebas dipakai tanpa kredit). Pasang sekali: `pip install --break-system-packages "earshot @ git+https://github.com/Leonxlnx/earshot@613c86743cc912c1dbbbf7a8c54ac472184b5b05"`. **Jangan** `pip install earshot`: paket PyPI itu proyek lain. Panggilan pertama agak lama (kompilasi numba).
- Tulis `P/audio.json` untuk tiap video (contoh: `examples/demo-pemanggang/audio.json`, format di atas `scripts/audio.py`):
  - `musik`: per shot pilih suasana `buka kerja masalah misteri berat teliti panas dingin selesai peringatan`; `lapis` 1–5 dinaikkan seiring benda makin lengkap; `"cap"` untuk momen berhasil ("Itulah ...").
  - `efek`: satu bunyi untuk tiap kejadian yang **terlihat** (lempar, memantul, tumpah, terbakar, diseret, roda, langkah), waktunya diambil dari `do`/`act` shot itu. Cari bunyi: `earshot sounds --search KATA`.
  - `ambien`: latar per tempat (burung, jangkrik, kota jauh), pelan.
- Bunyi alat (palu, gerinda, las, bor) tetap otomatis dari simulasi (`alat_sfx`). Las disusun dari bahan earshot karena katalognya tidak punya las. earshot tidak membuat musik; musik disusun `scripts/musik.py` dengan instrumen earshot.
- Tanpa `audio.json`: satu suasana sesuai `--mood` + whoosh tiap potongan.
- Ukur imbangan dengan `--stem` (`build/stem_musik.wav`, `stem_efek.wav`). Asisten tidak bisa mendengar: katakan itu kepada pengguna dan minta mereka mendengarkan.

## Isi skill
`engine/` mesin 3D (browser) · `lib/` three.js + Rocketbox loader · `assets/` avatar, hewan, klip gerak, model Kenney, font · `scripts/` doctor, init_project, align, render, audio, fetch_assets, periksa, bandingkan ·
`references/` story-api, katalog, sinematografi, qa · `templates/` · `examples/demo-pesan` (cerita 12 shot "Perjalanan satu pesan").
