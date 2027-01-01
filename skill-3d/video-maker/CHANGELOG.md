# Perubahan

## v33 (latar buram, transisi awan, busana cerita)
- Latar buram (depth of field) pada bidikan dekat (`engine/terang/lensa.js`).
- `S.awan(t)`: transisi menembus awan.
- Busana sesuai adegan (`engine/terang/busana.js`): celemek kerja dan masak, sarung tangan, kacamata pelindung, topeng las yang turun saat mengelas, topi koki.
- Perbaikan: "gumpalan biru datar" di depan kamera ternyata kupu-kupu yang terlalu dekat lensa. Kupu-kupu kini bergambar sayap dan berbadan; kupu-kupu dan daun hilang bila mendekati kamera.

## v32 (gaya 'terang' mengikuti video contoh)
- Mesin baru `engine/terang/`: dunia halaman, kamera satu take, benda merakit diri, label penunjuk, angka berjalan, diagram termometer, suasana sore, empat tokoh.
- Dari analisis lima video contoh: latar selalu bergerak, penanda sasaran kuning, gelembung sisipan bulat, semburat panas, label memudar. Rincian di `references/gaya-terang.md`.
- Termometer tutup kini menghadap keluar, tidak tenggelam ke drum.
- `render.py video` ikut memeriksa perubahan di subfolder mesin (potongan lama tidak terpakai lagi diam-diam).
- `periksa.py` tidak menggambar saat hanya butuh keadaan adegan (jauh lebih cepat).
- Contoh `examples/demo-terang/`.

## v31 (periksa otomatis sebelum render)
- `scripts/periksa.py`: menjalankan seluruh linimasa tanpa membuat video dan melaporkan loncatan kamera/benda, kedipan, teks bermasalah, tangan melayang, subjek terlalu jauh, gambar diam, hasil yang tidak deterministik, dan suara di luar batas. Idenya meniru pemeriksaan pra-render di Bloodshot; kodenya ditulis sendiri.
- Pada demo versi lama ia menangkap tangan melayang 5-7 cm, teks tanpa garis tepi, dan subjek hanya 3-6% layar; pada v30: 0 galat, 2 peringatan.
- `scripts/bandingkan.py`: membandingkan video jadi dengan video contoh. Ambang huruf dan potongan dikalibrasi dari lima video contoh pengguna.

## v30 (kamera lebih dekat, gambar menjelaskan narasi)
- Kamera halus mengisi bingkai lebih penuh; sasaran `cam.benda` bisa diberi `t`, `pas`, dan `cam.jeda`.
- Teks layar memakai Lilita One yang lebih besar: huruf U tidak lagi terbaca V, kata belum diucapkan tidak lagi pudar.
- Demo pemanggang: abu menimbun arang dan api padam, engsel dari dekat, bekas seretan, silang merah saat drum terlarang disebut, bidikan roda dan piring.
- Aksi baru `padam` dan `ulur`; bagian `ashheap` `drag` `cross` `chemlabel` `spill`; daun engsel ikut tutup; `vis:false` kini menghormati `at`.
- Tangan tidak melayang: bahu ikut menjulur (galat terbesar turun dari 7 cm ke di bawah 1,2 cm).

## v29 (model diunduh otomatis)
- `align.py` mengunduh sendiri model pengenal suara dari GitHub bila belum ada, dan memeriksa sidik SHA-256 arsipnya. Diuji dari folder kosong.

## v28 (caption tidak delay)
- Penyebab: waktu kata diperkirakan dari jeda napas; pada demo pemanggang jeda salah pasang sehingga caption dan pergantian adegan terlambat sampai 2,3 detik (detik 7-56).
- `scripts/align_ai.py`: waktu tiap kata kini diukur dari rekaman (forced alignment CTC, Omnilingual ASR, CPU). `align.py --unduh-model` mengambil model sekali; tanpa model tercetak peringatan.
- Demo pemanggang: `words.json` diukur ulang, render ulang, dua bunyi/gerak disesuaikan dengan lama shot baru.

## v27 (suara earshot, musik mengikuti cerita)
- Efek suara lama (sintesis numpy) diganti **earshot** (`scripts/bunyi.py`); nama lama (`pop`, `whoosh`, `palu`, dst.) tetap berlaku.
- `scripts/musik.py`: musik baru berinstrumen earshot dengan suasana per adegan, tema yang berulang, lapisan bertambah seiring pemanggang dirakit, nada "berhasil", dan penutup peringatan.
- `PROYEK/audio.json`: desain suara per shot (musik, efek kejadian, latar tempat).
- Campuran: 48 kHz, motor gerinda/bor terdengar di antara sentuhan, kekerasan akhir tanpa normalisasi yang memompa.
- `doctor.py` memeriksa earshot; `props_check.py` tidak lagi galat pada pengecualian `bbq`.

## v26 (kesalahan cerita dan benda yang tidak terlihat)
- Steik lemparan dipegang di tangan sampai dilepas (`hold` dengan `sampai`), lalu memantul di drum.
- `coals` punya `api` (0 = bara tanpa lidah api); steik gosong dengan abu dan daging di jeruji sekarang terlihat.
- `steak` punya `abu`; `bbq` `ventTop` punya `x` supaya lubang atas bisa dekat tokoh.
- Drum tidak lagi menyala saat dilas atau dibor.
- Tokoh melihat titik kerjanya, bukan kamera; gestur `lihat` memandang benda shot itu; gestur `think` tidak menutupi muka.
- Saat berpindah titik kerja yang tingginya jauh berbeda, badan mengikuti alat sehingga alat tidak menembus badan.
- Sapuan kuas lebih pendek dan tangan bebas bertumpu di lutut.
- Demo pemanggang: bidikan dekat untuk penampung abu dan ventilasi.

## v25 (tangan benar-benar menyentuh benda)
- `engine/tokoh.js`: pemecah jangkauan (badan memutar, jongkok, condong, atau melangkah) supaya tangan sampai ke benda; genggaman per alat; alat diturunkan setelah selesai dipakai; aksi `dorong` dengan kedua telapak menempel pada benda yang digeser.
- `engine/motion.js`: tangan mengikuti gagang dan jari menggenggam; gestur `angkatbahu` diperbaiki (telapak ke atas); gestur baru `sajikan`.
- `engine/actor.js`: pose klip ditulis ulang tiap bingkai (dulu kaki bisa membeku dan lengan diam kembali ke pose awal).
- `engine/props_bbq.js`: `coil` digambar ulang (spiral menghadap kamera, batang jarum, api); gagang samping gerinda dipindah.
- Demo pemanggang: tutup dipegang dengan dua tangan, gestur angkat bahu dikurangi, adegan jarum suhu dibuat lebih besar.

## v24 (karakter bekerja, latar sesuai cerita)
- `engine/tokoh.js`: tokoh tampil di tiap adegan dan tangannya mengikuti benda (`pakai`, `raih`, `cat`, `tuang`); gestur baru `angkatbahu`, `lihat`, `tolak`.
- `engine/props_rumah.js`: latar bengkel, halaman rumah, teras makan, tempat teduh, gudang drum.
- Kamera memilih sudut yang memperlihatkan tokoh dan titik kerja sekaligus, dan memotong saat tokoh berpindah tempat.
- Gerinda digambar ulang supaya tidak terlihat seperti palu; alat baru `kuas`, `ember`, `perisai`.
- Diperbaiki: `place` untuk tokoh diabaikan setelah shot pertama di dunia yang sama.

## v23 (caption pendek)
- Teks kata: satu baris, paling banyak 3 kata sekali tampil, mengikuti ucapan; jarak antarkata direnggangkan.
- Demo pemanggang: judul peringatan di layar dipendekkan.

## v22 (alat di tangan tokoh, bug kedipan)
- `engine/fisika_tangan.js`: kapak, palu, beliung, sekop, sapu, gerinda, dan las di tangan tokoh bergerak dengan fisika, dengan serpihan/percikan dan suara.
- Sekop diberi bibir samping supaya terbaca sebagai sekop dari samping.
- Diperbaiki: bola putih sekitar 1 m tampak satu bingkai pada pemakaian alat pertama di tiap dunia.
- Diperbaiki: putaran seketika (`rot.dur` <= .02) tampil di posisi awal satu bingkai di awal shot (tutup drum berkedip tertutup).
- Demo pemanggang: kepala palu di adegan papan depan tidak lagi keluar bingkai.

## v21 (perbaikan alat)
- Titik kerja alat tidak lagi melompat saat benda sasaran masih muncul (pop); paku baru tampil setelah bendanya utuh.
- Palu dibawa pergi setelah pukulan terakhir, tidak menggantung diam; alat datang dan pergi lebih cepat.
- Kilat tumbukan diperkecil (sebelumnya seperti piring putih).
- Opsi per tugas: `angkat` (tinggi ayunan palu), `warna` (warna paku).
- Demo pemanggang: pembingkaian dan waktu kerja adegan palu, las, dan bor dirapikan.

## v20 (alat dengan fisika asli)
- `engine/fisika.js`: palu, gerinda, las, dan bor (baru) digerakkan simulasi fisika deterministik; `cam.alat.tugas` mengatur titik kerja per shot.
- Efek suara alat disintesis sendiri dan tepat pada tumbukan/sentuhan (tanpa lisensi/kredit).
- Sabuk badan dan tutup drum jadi setengah lingkaran (sebelumnya melayang sebagai lingkaran penuh saat tutup dibuka).

## v19 (kamera halus, tanpa beat)
- Gaya bawaan baru `halus` (`engine/halus.js`): kamera meluncur ke benda mengikuti narasi, tidak mengikuti musik; potong hanya saat pindah tempat.
- `farming` tetap ada sebagai pilihan.

## v18 (beat kamera teratur)
- Potongan kamera memakai satu kisi tetap tiap `beat.tiap` ketukan; awal shot, `do.at`, dan `sfx.at` ikut dikunci ke ketukan.
- Gerak tiap potongan seragam; whip, roll, dan denyut zoom dibuang.
- Perbaikan loncatan kamera di luar ketukan (benda muncul membesar, ambang sudut, sasaran berpindah).
- Perbaikan `do.fall`: benda tidak lagi berguling sebelum waktunya dan berhenti setelah mendarat.
- Benda memanjang tidak lagi dilihat lurus dari ujungnya.

## v17 (kamera farming ke benda)
- Gaya bawaan baru `farming` (`engine/farming.js`): fokus benda, potong/meluncur di ketukan, denyut zoom, tokoh disembunyikan, alat bergerak sendiri, lampu pengisi dari arah kamera.
- `cam.benda`, `cam.orang`, `cam.farm:false`, `beat.tiap`.
- Drum pemanggang diterangkan (#565d6b) agar detailnya terbaca.

## v16 (kamera narator aktif)
- Gaya bawaan baru `narator` (`engine/narrator.js`): gambar lebar, lalu meluncur ke benda/tokoh tepat saat namanya disebut; tanpa potongan beat dan denyut zoom. Kamera tetap di sisi pandang yang sama.
- `story.narator.kata` untuk sinonim; `cam.sorot:false` mematikan per shot.

## v15 (kamera beat lebih tenang)
- Gaya bawaan `beat.style:'tenang'`: potongan minimal tiap 8 ketukan, variasi sudut dan zoom diperkecil, denyut zoom halus hanya di awal birama.
- `beat.style:'kencang'` mengembalikan gaya v14.

## v14 (kamera "beat farming" ala Shorts, pemanggang drum)
- **Kamera mengikuti ketukan:** `story.beat={bpm,off,snap,punch,bar,bob}`. Awal shot dikunci ke ketukan terdekat di antara kata terakhir shot sebelumnya dan kata pertama shot ini; tiap ketukan ada denyut fov (lebih kuat di ketukan pertama birama) dan sedikit loncatan tinggi.
- `cam.cuts:{every,az:[],el:[],fill:[],move:[],phase}`: tiap N ketukan potong ke sudut/zoom/gerak baru. `cam.beat:false` mematikan, `cam.punch` mengubah kekuatan. Cocokkan `beat.bpm` dengan musik: `audio.py --mood playful` = 124 bpm.
- Tiap bingkai, semua benda dikembalikan ke keadaan dasar (posisi, skala, putaran pivot, `visible`) sebelum `w.update(t)`, jadi tutup/engsel tidak "ingat" shot sebelumnya. Benda yang disembunyikan pembangun dunia harus juga `userData.home.v=false`; op `vis:true` menampilkannya.
- Op `do` baru: `rot:{axis,from,to,dur,ease:'back',wobble}` (memutar `userData.pivot` bila ada) dan `arc:{from,to,h,dur,tumble,spinY}` (lemparan parabola).
- `engine/props_bbq.js`: pemanggang drum modular (`bbq`: drum, badan, tutup, engsel, kaki, pegangan, penampung abu, ventilasi, jeruji, roda, rak, termometer, api rumput, bara) plus `steak`, `ribs`, `dial`, `coil`.
- Alat baru: `welder`, `grinder`, `tray`; aksi baru: `weld grind ouch cheer point think carrytray`.
- Kamera: `spec.fovK` dan `spec.bobK`. Lebar pandang potret hanya sekitar .5 x jarak, jadi tokoh + benda berdampingan butuh jarak 4-5 m.
- Video panjang (100 dtk+) di 1080x1920 CRF 23 bisa >80 MB; encode ulang `-b:v 1850k` agar <30 MB.

## v13 (periksa video jadi, perbaikan bug gambar)
- **Bug mesin:** tokoh tenggelam ke tanah/jongkok menumpuk saat video dirender berurutan (pinggul tidak dikembalikan sebelum `crouch` motion.js; gambar uji tidak menampakkan). Diperbaiki di actor.js.
- `scripts/seq_check.py`: membandingkan bingkai hasil lompat dengan hasil render berurutan per shot; mendeteksi keadaan yang menumpuk.
- Kepiting digambar ulang (kaki menempel, capit berlengan, mata bertangkai, lebih kecil); api unggun berlidah gradasi dengan bara dan cahaya; karung berbentuk kantong dengan leher terikat dan mulut; teks kata dipindah ke 68% dan kata berikutnya lebih terang.
- Bayangan bulat otomatis di bawah batu, semak, peti, dll. pada `W.scatter`/`W.dress`.
- Contoh simulasi: kamera shot pohon, pondok, dan malam diperbaiki; rangka/atap disembunyikan sebelum dibangun; kapal tidak melayang.

## v12 (perbaikan benda)
- `scripts/props_check.py`: membangun semua 150 benda di browser dan menandai GALAT, KOSONG, NAN, TERKUBUR, MELAYANG, GESER, UKURAN, UV, WARNA, BERAT, S-GANDA, DUPLIKAT. `doctor.py` menjalankannya.
- `scripts/assets.py all`: lembar visual semua benda dengan kamera otomatis dari ukuran asli.
- W.add: `at:[x,z]` menempel ke tanah; pesan galat menyebut nama benda; daftar `NO_SCALE` tunggal.
- Bug diperbaiki: skala ganda `s` (shell, starfish, mushroom, bush2, crate2, barrel2, crate), nama `tent` yang menimpa tenda lama (aset baru jadi `tent2`), pond (cincin menutupi air), stopsign (tulisan di atas papan), dish (tiang terpisah dari piringan), columns (atap segitiga terputar), bigphone (layar tersembunyi di dalam badan), bintik di pucuk rumput/pakis, "wajah" pada kulit kayu/tunggul, ujung karung runcing, bahaya `bush2` dll yang menggeser tanpa tanah.

## v11 (dunia PS2 berdetail)
- ps2paint.js: tekstur lukis kecil (rumput, pasir, batu, kulit kayu, papan, daun, daun kelapa, ilalang, jerami, kain, buih), warna vertex (AO palsu), tabung lengkung, geometri bergelombang.
- ps2assets.js: 28 aset otomatis (palem, pohon, semak, pakis, rumput, bunga, jamur, batu, kayu hanyut, kerang, kepiting, camar, peti, tong, lentera, rambu, pagar, tenda, pondok, tiki, reruntuhan, dermaga, dll).
- ps2world.js: tanah berkontur berwarna (pulau/rumput/gurun, jalan setapak), buih pantai beranimasi, `W.scatter` dengan instancing, `W.dress('pantai'|'hutan'|'gurun')`.
- Benda simulasi v10 (api unggun, pondok, panci, karung, kayu) diberi tekstur. `scripts/assets.py` membuat lembar katalog dan pratinjau preset. Kamera tidak lagi menganggap tanah/rumput/buih sebagai penghalang. Video akhir CRF 23 (file lebih kecil).

## v10 (simulasi)
- engine/motion.js + tools.js: 16 aksi prosedural (chop, pickaxe, hammer, dig, sweep, throw, carry, carrylog, carrysack, push, lift, fish, torch, clap, dance, fall) dengan IK dua-tulang, jongkok dengan kaki terkunci, dan 12 alat di tangan.
- props_sim.js: campfire berapi + cahaya, stump, plank, pole, logs, leanto (rangka/atap), raft, sack, pot, beach (pulau pasir).
- Director: HUD `counter`, `bar`, `chart`; `do:{topple}` pohon tumbang; shot tanpa narasi/tanpa tokoh.
- render.py: potongan render lama otomatis dibuang bila story/words/mesin berubah (sebelumnya bisa memakai potongan basi).
- 

## v9 (uji video penuh)
- align.py menulis env.json (selubung suara); lip-sync mengikuti suku kata nyata. Hasil uji: korelasi 0,39 -> 0,56, tanpa selisih waktu.
- PS2: tekstur rambut tidak lagi dikecilkan (tepi bergerigi hilang), tekstur kulit/baju 512 px.
- stitch: CRF 20 (file lebih kecil). Contoh `examples/demo-dialog`.

## v8 (gaya PS2 bersih)
- `style:'ps2'` kini resolusi penuh + antialias: low-poly facet, tekstur kecil halus, warna jenuh, kabut, bayangan blob. Efek kasar dipindah ke `style:'ps2-retro'` (piksel kasar, dither 15-bit, vertex goyang, scanline).

## v6 (wajah hidup)
- engine/face.js: lip-sync per suku ejaan Indonesia (15 visem Oculus + koartikulasi; memperbaiki visem k/g/h yang sebelumnya tidak bergerak), kedip acak/ganda, ekspresi meluruh antar-segmen, alis naik dan anggukan di kata penting.
- Tatapan: ke lawan bicara terdekat atau kamera, lirikan, sakadik; kepala menoleh/bergoyang (`act.look`). Pendengar otomatis bereaksi.

## v5
- Tampilan modern untuk tokoh: PBR penuh, IBL per langit, lampu potret mengikuti kamera, kulit hangat, rambut/bulu mata halus, mata mengilap, bayangan di wajah.
- Kualitas tekstur otomatis high > mid > low; `fetch_assets.py` default high, unduhan parsial (HTTP Range), `--all` untuk semua 115 tokoh.
- Kaos polos: tekstur badan tokoh kaos diwarnai satu warna rata (corak, garis, kerah polo dihapus; bayangan lipatan dipertahankan). Otomatis untuk 7 tokoh berkaos; `cast.tee` hex / false.
- 7 avatar berkaos dibundel (mid); avatar lain lewat fetch_assets.py. Katalog tetap 115.
- 25 hewan Rocketbox berangka (engine/critter.js, assets/animals): jalan, lari, makan, patuk, kepak, ekor, telinga.
