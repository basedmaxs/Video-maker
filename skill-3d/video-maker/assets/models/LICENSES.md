# Lisensi aset bawaan

- **Avatar & klip animasi** (assets/avatars, assets/animations): Microsoft Rocketbox, MIT. Dikonversi ke glTF oleh
  https://github.com/ch-bas/rocketbox-threejs (MIT). Lihat assets/avatars/LICENSE-ROCKETBOX.md dan CREDITS.md.
- **Hewan** (assets/animals): Microsoft Rocketbox Animals, MIT (https://github.com/microsoft/Microsoft-Rocketbox, Assets/Animals). Dikonversi dari FBX ke GLB di sini (FBX2glTF, tekstur warna 2048 -> JPEG 1024, bahan PBR sederhana); rangka asli dipertahankan. Isinya sama dengan hewan di dataset codepawl/rocketbox-avatars-glb.
- **Model dunia** (assets/models/kenney): Kenney (kenney.nl) lewat repo Starter Kit di https://github.com/KenneyNL, model 3D berlisensi **CC0** (domain publik).
- **Font** (assets/fonts): Lilita One (teks layar; lihat assets/fonts/LICENSE-lilita-one.txt), Silkscreen, dan Press Start 2P, SIL OFL 1.1.
- Model waktu kata (diunduh terpisah, tidak ikut di paket): Omnilingual ASR 300M CTC (Meta), lewat rilis `asr-models` https://github.com/k2-fsa/sherpa-onnx ; lisensinya ada di dalam unduhan. Hanya dipakai untuk mengukur waktu, tidak masuk ke video.
- Efek suara dan instrumen dari earshot (https://github.com/Leonxlnx/earshot, kode MIT; menurut dokumentasinya hasil suara bebas dipakai tanpa kredit). Komposisi musik dibuat di `scripts/musik.py`: bebas dipakai, tanpa kredit.
