# Gaya 'terang' (v32): meniru video "Easy Explainer" kiriman pengguna

## Temuan dari lima video contoh (banjir, metro, gunung api, seluncuran air, pembangkit listrik)
Diukur dari cuplikan bingkai, bukan ditonton langsung.

| Aspek | Yang dipakai contoh |
|---|---|
| Latar | Dunia 3D penuh sesuai cerita, berlapis depan-tengah-jauh. Untuk penjelasan: lab gelap berkisi, irisan tanah, pandangan luar angkasa. |
| Pencahayaan | Matahari hangat, bayangan jelas, warna pekat. Siang ke malam ikut bercerita; panas = semburat merah. |
| Karakter | Sederhana seperti mainan, hanya untuk aksi/reaksi. Banyak bagian tanpa tokoh. |
| Sudut kamera | Miring dari atas (paling sering), tampak atas untuk skala, dekat untuk alat, irisan samping. Sebagian close-up berlatar buram. |
| Pergerakan objek | Benda merakit sendiri sepotong demi sepotong; gerak terus-menerus (air, konveyor, mobil terapung). |
| Transisi | Umumnya kamera mengalir tanpa putus (metro, gunung api, seluncuran: 0 potongan keras terdeteksi; banjir: 7; pembangkit: lewat awan ke luar angkasa). |
| Efek visual | Cipratan, serpihan tanah, retakan, pijar lava, panah dan lingkaran kuning, gelembung sisipan bulat. |
| Detail animasi | Angka berjalan sambil berubah warna, label bergaris penunjuk, layar alat menyala, jendela berpendar. |
| Kehalusan | 0-1% bingkai diam; gerak median 6,6-34 (v30: 12% diam, gerak 3,6). 30 fps (banjir 60). -12,8 sampai -15,7 LUFS. |
| Caption | 2-3 kata, putih bergaris gelap, satu kata kunci berwarna, di 70-75% tinggi. |

Sejak v33: latar buram pada bidikan dekat (dihitung di setengah resolusi agar tetap ringan di CPU) dan transisi menembus awan. Belum ditiru: kepadatan detail model setinggi contoh.

## Memakai gaya ini
`story.style: 'terang'`, koreografi ditulis di `async build(S)`. Contoh lengkap: `examples/demo-terang/` (suara tidak dibundel). Mesin: `engine/terang/` (`main` sutradara, `dunia` halaman, `tokoh`, `efek`, `bahan`, `kit_pemanggang` benda khusus cerita itu; cerita lain butuh kit bendanya sendiri).

- Waktu: `S.w(n,k)` awal kata ke-k pada shot n (n mulai 1), `S.t0(n)`, `S.t1(n)`. Semua animasi harus fungsi waktu murni.
- Kamera: `S.kamera({t, tg, az, el, d, m, daz, dorong, cut})`. Satu take; tiap kunci diluncurkan selama `m` detik, lalu terus mengorbit pelan (`daz` bawaan 2,8 °/dtk, `dorong` 2%/dtk).
- Latar hidup: `W.kupu`, `W.daunJatuh`, goyang pohon, awan berjalan.
- Penanda: `S.label`, `S.angka`, `E.panah`, `E.sasaran(scene, camera, {di, dari, sampai, r})`.
- Detail: `S.sisipan({t0, t1, tg, az, el, d, di:[x,y], r})` gelembung bulat dari kamera kedua. Arahkan kamera tegak ke muka benda dan cek dengan gambar uji.
- Suasana: `S.rona({t0, t1, warna, kuat})` semburat panas, `S.kilat(t)` kilatan singkat.
- Transisi: `S.awan(t, {dur})` kamera terangkat, awan menutup layar, adegan baru muncul di baliknya. Pakai untuk ganti waktu atau tempat, dengan kunci kamera `cut: true` tepat di `t`. Jangan terlalu sering.
- Latar buram: otomatis saat jarak kamera `d` di bawah ~3; paksa per kunci dengan `{buram: 0..1}` (`0` untuk ruang diagram).
- Busana: `busana(S, tokoh, {celemek_kerja, celemek_masak, sarung, sarung_panas, kacamata, topeng_las, topi_koki: [[t0,t1],...], bukaTopeng})` dari `/engine/terang/busana.js`. Kaos polos tetap; perlengkapan mengikuti kegiatan di narasi (lepas sarung tangan kalau ceritanya jari melepuh). Celemek sengaja sebatas pinggul agar tidak menembus kaki saat jongkok.
- Benda ambien (kupu-kupu, daun) dipasang dengan `S.pascaKamera(...)` supaya hilang bila mendekati lensa; benda kecil di depan lensa tampak seperti gumpalan datar.
- Label dan sisipan tidak boleh menutupi subjek atau caption; cek dengan `render.py still`, lalu `periksa.py`.

Alur render sama dengan biasa: `timeline` → `audio.py` → `periksa.py` → `video` (berulang) → `stitch`.
