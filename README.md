# Video-maker

Video cerita pendek vertikal (1080x1920, 30 fps) yang seluruhnya dibuat dari kode: karakter 2D di set 3D, gerak, efek visual, teks, musik, dan efek suara. Mesinnya **Blender** (Cycles), dirender paralel dalam **20 bagian** di GitHub Actions.

## Cara pakai
1. Unggah rekaman suara sebagai lampiran release **inbox** (bisa file besar).
2. Di Claude, sambungkan repo ini dan tulis: "Buat video dari naskah ini" (panduannya: `.claude/skills/video-maker/SKILL.md`).
3. Claude membuat branch `video/<nama>`; GitHub Actions merender otomatis.
4. Unduh MP4 dari release **videos**.

Isi `video/story.json`: lihat `docs/story.md`. Lokal (Python 3.13 dan Node 22): `pip install -r requirements.txt`, `npm ci`, lalu
`python3 blender/render.py stills`.

## Isi
`toon/` penggambar karakter (kerangka `toon.ts` / `roman.js` dan tambahannya) - `blender/` set, renderer, kamera (`cams.py`), transisi (`trans.py`), perencana dan pemeriksa kontinuitas (`stage.py`), akting (`act.py`), kamera otomatis (`auto.py`), benda dan aksi tokoh (`props.py`, `anchors.py`), mode dan efek - `audio/` suara sintesis - `tools/` alur - `video/` cerita yang sedang dibuat.

## Waktu render
Runner GitHub tidak punya GPU, jadi Cycles berjalan di CPU. Tiap bagian merender 1/20 dari jumlah frame.

## Lisensi pihak ketiga
Font Archivo Black (OFL, lihat `blender/fonts/`). Blender (GPL) dipakai sebagai alat: video hasil render bebas dipakai. Skrip di
`blender/` memakai API Blender, jadi kalau dibagikan sebagai program, Blender Foundation mensyaratkan lisensi yang kompatibel GPL.
Gambar, musik, dan efek suara dibuat oleh kode repo ini, jadi tidak ada kredit yang wajib dicantumkan di video.
