# Membuat penjelasan yang mudah dimengerti (resep sutradara)

Video acuan (gaya "Kira") membuat topik rumit gampang dipahami karena **setiap frasa narasi punya gambar sendiri yang menjelaskan persis kata itu**,
berganti tiap 1,5–3 detik, dengan kamera selalu dekat pada hal yang sedang dibicarakan.

## 1. Menulis naskah per shot
- Satu ide per shot, **4–9 kata** (1,5–3,5 detik suara). Kalimat panjang dipecah menjadi 2–3 shot; sambung dengan kata hubung ("lalu", "tapi", "karena").
- Kalimat pertama = pertanyaan/janji aneh + gambar besar (hook, 3 detik). Kalimat terakhir = hasil/jawaban + gambar penutup yang bisa diingat.
- Kata benda di naskah = benda yang **terlihat jelas** di layar. Kata kerja = aksi tokoh/benda (`act`, `do`).
- Konsep abstrak → jadikan benda/tempat:
  | Konsep | Visual |
  |---|---|
  | proses A→B→C | benda kecil bercahaya (`packet`) berpindah antar lokasi, kamera mengikutinya, tiap tempat diberi `labels` |
  | jumlah besar | tumpukan (`moneyPile`, `crowd` ratusan), angka besar `hud` |
  | perbandingan | dua shot bergantian dengan sudut sama; benda raksasa di samping tokoh untuk skala |
  | sebab → akibat | aksi dulu (tokoh menekan/menjatuhkan), lalu akibatnya dengan `fx`+`sfx` |
  | istilah baru | `labels` menempel pada benda saat kata itu diucapkan (maks. 3 kata) |
  | rahasia/pencarian | `magnifier`, `filter:'thermal'`, `frame:true`, hud "MENCARI..." |
  | waktu | `clockWall`, `led` hitung mundur, matahari terbenam (`setSky('sunset')`) |

## 2. Bahasa kamera (jangan acak)
- Pola: **wide (di mana?) → medium (siapa melakukan apa) → close-up detail (kata kuncinya)**. Ulangi tiap bagian cerita.
- Dua shot berurutan tidak boleh punya sasaran+sudut+gerak yang sama. Selang-seling `push`, `orbit`, `crane/rise`, `slide`, `from/to` (terbang).
- Tokoh bicara/bereaksi: `part:'head'`, `fill:.4`. Aksi tubuh: `fill:.75–.9`. Lokasi: `fill:.25–.4` dengan sasaran benda besar.
- Teks-layar berada di 64–76% tinggi layar; taruh sasaran di bagian atas (`off:[0,0.3,0]` / `lift`) bila tertutup.
- Gerakan cepat (`shake:.2`, `run`, `from/to` cepat) untuk momen panik; tenang (`shake:.05`) untuk penjelasan.
- Potongan keras (hard cut) adalah default. `in:'flash'` hanya untuk kejutan/hasil; `in:'fade'` untuk lompatan waktu.

## 3. Hal yang membuat penonton bingung (hindari)
- Shot tanpa sasaran yang jelas / hanya pemandangan kosong.
- Tokoh membelakangi kamera saat berbicara; wajah terlalu kecil saat berekspresi.
- Label kecil, banyak, atau menutupi subjek; teks lebih dari 3 kata.
- Pindah lokasi tanpa tanda (beri `label`, papan `led/sign`, atau terbang `from/to` yang memperlihatkan perjalanan).
- Mengganti banyak tokoh/lokasi tanpa kembali ke "jangkar" (tokoh utama + satu lokasi utama).

## 4. Rangka cerita 35–60 detik yang aman
1. Hook (pertanyaan + gambar mencolok) 2. Tokoh & situasi 3–4. Langkah/bagian penjelasan, masing-masing: wide → medium → detail
5. Puncak/kejutan (angka besar, benda raksasa, `fx`) 6. Jawaban satu kalimat + gambar penutup.
