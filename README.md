# Video-maker

Video cerita pendek vertikal (1080x1920, 30 fps) yang seluruhnya dibuat dari kode: karakter, set 3D, teks, musik, dan efek suara.

## Cara pakai
1. Unggah rekaman suara sebagai lampiran release **inbox** (bisa file besar).
2. Di Claude, sambungkan repo ini dan tulis: "Buat video dari naskah ini" (panduannya: `.claude/skills/video-maker/SKILL.md`).
3. Claude membuat branch `video/<nama>`; GitHub Actions merender otomatis.
4. Unduh MP4 dari release **videos**.

Isi `video/story.json`: lihat `docs/story.md`. Lokal: `node render.mjs stills` (butuh Playwright + Chromium).

## Isi
`web/engine/` gambar dan set - `audio/` suara sintesis - `tools/` alur - `video/` cerita yang sedang dibuat.

## Lisensi pihak ketiga
Hanya three.js (MIT), postprocessing (Zlib), dan font Archivo Black (OFL), lihat `web/vendor/` dan `web/fonts/`. Gambar, musik,
dan efek suara dibuat oleh kode repo ini, jadi tidak ada kredit yang wajib dicantumkan di video.
