---
name: video-maker
description: Buat video cerita pendek vertikal (animasi, bahasa Indonesia) dengan repo Video-maker - Blender, karakter 3D kepala bulat bergaris tebal, set 3D, teks per kata, render paralel 20 bagian di GitHub Actions. Pakai saat diminta membuat video di repo ini.
---

# Membuat video dengan repo ini

Hasil: MP4 1080x1920, 30 fps, di release `videos`. Yang ditulis per video hanya folder `video/` (dan set baru bila perlu).

## Aturan
- Semua gambar dibuat dari kode di repo ini. Jangan pakai gambar, aset, atau kode gambar dari kit lain (`render-release`, ricksmatch).
- Semua suara disintesis (`audio/`). Tidak ada audio pihak ketiga, tidak ada kredit.
- Repo referensi `basedmaxs/reference` hanya untuk dipelajari (struktur cerita, tempo, komposisi). Jangan menyalin karakter, naskah, atau frame mereka.
- Suara pengguna tidak diedit dan tidak diubah temponya.

## Sebelum mendesain
Lihat 2-3 `analysis/contact_sheet.jpg` dan beberapa keyframe penuh di repo referensi yang tipe ceritanya mirip. Bandingkan still kamu dengan frame itu sebelum render penuh.

## Langkah
1. `bash tools/new-video.sh <slug>` (branch `video/<slug>`).
2. Isi `video/script.txt` (naskah persis seperti dibacakan) dan suara: `video/voice.mp3`, atau pengguna mengunggah file ke release `inbox` lalu set `"voice_asset": "namafile.mp3"`. Tanpa suara: tulis naskah dulu (sekitar 2,8 kata per detik, 45-75 detik) dan minta disetujui.
3. Waktu kata: `"task": "timing"`, commit, push. Workflow menjalankan Whisper; ambil `work/<slug>_<run>_words.json`, simpan sebagai `video/words.json`.
4. Tulis `video/story.json` (lihat `docs/story.md`). Ganti gambar tiap 1,5-3,5 detik, reaksi (`beats`) tepat pada kata kuncinya, jumlah `dur` sekitar suara + 1 detik.
5. `"task": "stills"`, push, lihat contact sheet. Atau lokal bila `bpy` terpasang: `python3 blender/render.py stills 30,120`. Periksa: semua karakter di dalam bingkai, teks tidak menutup wajah, tidak ada benda menembus karakter. Tunjukkan ke pengguna.
6. `"task": "trial"` (60 frame), lalu `"task": "full"`.
7. Periksa `<slug>_qa.jpg` dan `_qa.txt`, berikan tautan unduh MP4, sebutkan apa yang tidak diperiksa (kamu tidak bisa mendengar audio).

Push ke branch `video/**` sudah memicu workflow; tidak perlu akses Actions API. Jangan push hasil kerja video ke `main`. Repo publik: naskah dan suara terlihat siapa saja, beri tahu pengguna.

## Render
Mesinnya Blender Cycles di CPU. Push `"task": "full"` memecah frame menjadi 20 bagian paralel. `samples` (bawaan 8) dan `scale` (bawaan 75 persen, lalu diperbesar) di story.json menaikkan mutu dengan waktu lebih lama.

## Menambah set atau kostum
Set baru: fungsi baru di `blender/sets.py`. Topi, pakaian, pose: `blender/char.py`; wajah dan motif kain: `blender/draw.py`. Buat di `main` bila berguna untuk video berikutnya, dan cek dengan still.
