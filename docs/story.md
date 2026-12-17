# video/story.json

```json
{ "title": "judul", "task": "stills", "fps": 30, "lang": "id", "voice_asset": "", "stills": "30,120",
  "cast": { "sari": { "shirt": "kebaya", "color": "#b3404a", "bottom": "kain", "pants": "#5a3a66", "hair": "sanggul", "gender": "wanita" } },
  "shots": [ { "dur": 3, "set": "desa", "cam": { "keys": [ ... ] }, "rack": [ ... ], "in": { "kind": "dissolve" }, "shake": [1.4],
               "actors": [ ... ], "crowd": { "n": 16, "area": [x0,x1,z0,z1], "mood": "senyum" },
               "mode": "malam", "fx": [ { "fx": "tanya", "who": "sari", "at": 1.2, "dur": 1.0 } ] } ],
  "seed": 3, "handheld": true, "cam_check": "error", "music_level": -15, "samples": 8, "scale": 75,
  "sections": [ { "a": 0, "mood": "ceria" } ], "sfx": [ { "t": 1.4, "sfx": "boom", "level": -9 } ] }
```

Koordinat meter (x kanan, y atas, z ke arah penonton). Bingkai vertikal sempit. Waktu `at`, `t` di aktor, `mode`, dan `fx` dihitung dari awal shot;
`sfx.t` dan `sections.a` dari awal video. Nama yang salah ketik menghentikan render dengan daftar pilihan yang benar.

## Kamera
`"cam"` adalah daftar **key**. Tiap key menyebut satu bingkai (preset) dan kapan lensa **mendarat** di bingkai itu:

```json
"cam": { "keys": [
  { "s": "establish", "who": "sari" },
  { "s": "insert", "at3": [1.0, 0.9, 0.5], "word": 12 },
  { "s": "reaction", "who": "tani", "at": 3.0, "cut": true, "az": -8 } ] }
```
- Waktu: `"word": n` (indeks kata di words.json; lensa mendarat 0,33 detik sebelum kata itu diucapkan) atau `"at": detik` (dari awal shot).
  Key pertama otomatis di detik 0. Satu shot di satu tempat boleh punya beberapa key; itu lebih baik daripada memotong.
- `"dur"` lama meluncur dari bingkai sebelumnya (bawaan 1,0 detik, minimal 0,5). `"ease"`: smooth (bawaan) linear in out inout atau `[x1,y1,x2,y2]`.
  `"cut": true` memotong langsung pada waktu itu.
- Setelah mendarat lensa merayap maju pelan (hanya bingkai diam) dan bergoyang seperti dipegang tangan (sangat kecil, paling besar 0,3 % bingkai,
  berbeda tiap shot, hanya saat menahan). `"still": true` mematikan keduanya; `reaction` dan `payoff` selalu diam.
  Matikan goyang: `"handheld": false` di shot atau di story.
- Sasaran: `"who": nama` (+ `"part"`: feet body chest head), atau `"at3": [x,y,z]`; geser dengan `dx`, `up`, `dz`.
- Cara lama `{"from": [...], "to": [...]}` tetap berjalan (satu gerak lurus selama shot).

**Ukuran** (tinggi yang tampak): `ews` 9 m, `ws` 4,4 (seluruh badan kecil), `ms` 2,4 (seluruh badan besar), `mcu` 1,3 (kepala dan dada),
`cu` 0,75 (wajah), `insert` 0,9 (benda). Angka bebas juga boleh. `az` = sudut sisi lensa (0 lurus dari depan, + ke kanan), `h` tinggi lensa, `fov`.

| preset | fungsi | parameter utama |
|---|---|---|
| `ews ws ms mcu cu frame` | bingkai diam | `who/at3, az, h, fov, size, push` |
| `establish` | membuka tempat, miring, sedikit maju | `who/at3, size, az, push` |
| `insert` | dekat pada benda yang baru disebut | `at3/who, az, size` |
| `reaction` | wajah, diam | `who, az` |
| `closeup` | kepala memenuhi bingkai | `who, az` |
| `low` | lensa setinggi lutut menatap ke atas | `who, size, h` |
| `action` | di samping garis dua tokoh, jarak otomatis | `who, to, side, tilt` |
| `payoff` | mundur dari dekat ke lebar sambil miring sedikit, diam | `who, size, size1, roll` |
| `track` | mengikuti tokoh yang bergerak (tertinggal `lag` 0,1 detik) | `who, size, az, lag` |
| `whip` | ayunan cepat (0,3-0,8 detik) ke bingkai baru: bank, lintasan melengkung, kabur gerak | `who/at3, size, az, fov, dur` |
| `swoop` | mendarat rendah dan dekat dengan lensa lebar (tokoh condong ke lensa); luncurannya melengkung dan miring | `who/at3, size, az, h, fov` |
| `lowpass` | merayap di tanah menuju sasaran, mulai menatap tanah lalu mendongak ke sasaran | `who/at3, d0, d1, h, h1, lookh, lookh1, fov, az` |
| `drift` | bingkai yang bergeser pelan ke samping (`dx`) atau naik (`dy`), pecahan bingkai selama menahan | `who/at3, size, az, dx, dy` |
| `reveal` | menjauh dari benda sambil fov melebar | `who/at3, size, size1, fov, fov1, over` |
| `orbit` / `mechanism` | mengelilingi titik (untuk benda dan ruangan, bukan tokoh) | `who/at3, size, a0, a1, h, h1, radius1, roll1` |
| `crane` | lensa naik atau turun sambil menatap | `who/at3, dy, size` |
| `dollyzoom` | vertigo: ukuran tokoh tetap, latar meregang (sekali per film) | `who/at3, d0, d1, size` |
| `pan` | lensa diam, titik tatap berpindah (sendeng bila `dur` 0,3-0,5 + `ease: inout`) | `look1` (tokoh, titik, atau {who}) |
| `move` | luncur lurus antar titik mutlak | `pos, look, fov, pos1, look1, fov1` |
| `path` | terbang menyusuri lengkung | `pts, look` atau `looks`, `fov, fov1` |

**Gaya referensi** (diukur dari empat video contoh): lensa hampir selalu bergerak. Tiap 2-4 detik ada gerakan cepat 0,3-1 detik
(start cepat, mengendap lama, miring ke arah belokan, lintasan melengkung, kabur gerak), lalu melayang pelan sampai gerakan berikutnya.
Potongan keras jarang (4-8 detik sekali), pergantian tempat sering lewat lensa yang terbang atau lewat benda yang melintas di depan lensa
(`pushthrough` dengan benda gelap besar). Sudut rendah dan lensa lebar (fov 55-65) dipakai berulang. Gerakan luncur apa pun bisa diatur dengan
`ease` (`whip` = peluncuran cepat dan pendaratan panjang, `snap`), `bank` (derajat miring di tengah luncuran), `arc` (lengkung lintasan, pecahan jarak),
`kick` (derajat fov melebar di tengah luncuran), dan `blur` (0-1, kabur gerak karena lensa berpindah, bukan hanya berputar).
`whip`, `swoop`, `lowpass` sudah membawa nilai itu; bingkai lain bisa memakainya dengan menulis `"bank": 6, "arc": 0.12, "blur": 1`.

**Sutradara otomatis**: `"cam": {"auto": "kinetik", "who": "sari", "to": "tani"}` menyusun key dari waktu kata: tiap sekitar `every` detik
(bawaan 2,4; paling cepat 1,6, paling lambat 4,2) pada awal frasa lensa mendarat di bingkai baru yang berputar antara swoop, ms, whip ke lawan bicara,
drift, low, ws (dan `insert` untuk tiap titik di `"things": [[x,y,z]]`). Shot lebih dari 5 detik mulai dengan `establish`. `"payoff": true` menjadikan
key terakhir `payoff`. Key tambahan di `"keys"` dalam `cam` yang sama ditambahkan di akhir. Hasil per shot bisa dilihat dengan `python3 blender/stage.py`.

Gerak bebas (`orbit`, `reveal`, `crane`, `move`, `pan`, `path`, `dollyzoom`, `payoff`) berjalan selama key itu menahan; ubah lamanya dengan `"over": detik`
dan kurvanya dengan `"curve"`. Pan dan whip yang cepat otomatis diberi kabur gerak.

**Rack focus** (fokus berpindah): `"rack": [{"to": {"who": "tani"}, "word": 12, "dur": 0.4}]` di shot, atau `"focus": {"who": "tani"}` di dalam key
(fokus berpindah tepat ketika key itu mendarat). `to`: nama tokoh, `{who}`, `{at3}`, atau `"subject"` untuk kembali ke titik tatap. Tanpa rack,
fokus ada di titik tatap. `"fstop"` (bawaan 1.4) mengatur seberapa kabur latar, `"dof": false` mematikannya.

**Kontinuitas** (diperiksa sebelum render, dan oleh `python3 blender/stage.py`): dua potongan berurutan di tempat yang sama (shot ke shot, atau key `cut`)
harus berbeda satu tingkat ukuran (rasio tinggi tampak 1,6x) **atau** sudut pandang 30 derajat; dan lensa tidak boleh pindah sisi garis antara dua
tokoh utama (`"axis": ["a","b"]` mengganti pasangan bawaan, dua aktor pertama). Kalau sengaja: `"cross": "alasan"` di shot atau key itu.
`"cam_check": "warn"` di story hanya mencetak masalahnya. Shot lebih dari 6 detik di satu bingkai juga diperingatkan.

## Transisi antar shot
Ditulis di shot yang **dimasuki**: `"in": {"kind": ...}`. Tanpa `in` = potong langsung. Jumlah frame shot tidak berubah.

| kind | hasil | opsi |
|---|---|---|
| `dissolve` | shot sebelumnya melebur ke shot ini (6-8 frame) | `frames` (2-20, bawaan 8) |
| `wipe` | bilah melintas di depan lensa dan membuka shot ini | `dir` kanan kiri atas bawah, `frames` 10, `color` |
| `match` | potong; benda yang sama berada di tempat dan ukuran layar yang sama | `from` {who/at3} di shot sebelumnya, `to` {who/at3} di shot ini, `az`, `scale` |
| `pushthrough` | lensa jatuh ke dalam benda, permukaannya memenuhi layar 2 frame, tempat baru keluar dari benda | `through` {who/at3}, `from` {who/at3}, `dur` 0,6, `size1` |
| `follow` | lensa mengikuti tokoh yang sama keluar dari tempat lama ke tempat baru, sedikit kabur di kedua sisi | `who`, `size`, `az`, `dir`, `dur` |

Pakai dissolve atau wipe untuk pergantian tempat; satu jenis saja untuk semua pergantian terasa membosankan, jadi campur. `match`, `pushthrough`,
dan `follow` mengubah key kamera di dua shot sekaligus; shot sebelumnya perlu sisa `dur` setelah key terakhirnya.

## Set
`desa` (siang), `kemah` (malam, api), `kapal` (dek, laut), `dalam` (ruangan kayu), `penampang` (tanah dibelah: desa di atas, rongga di bawah).

`penampang` menerima `"set_opts"`:
`{"rooms": [{"x": -0.9, "y": -3.1, "w": 2.5, "h": 2.0}], "tunnels": [[[-1.5, 0], [-1.6, -1.3]]], "lanterns": true, "surface": true}`
(`x` tengah rongga, `y` lantai, di bawah 0). Tanpa `set_opts` ada dua rongga: lantai di y -3,1 (x -0,9) dan y -5,9 (x 0,9).
Aktor di dalam rongga: `"y"` = lantai rongga, `"z": 0.3`. Kamera jauh dan rendah, misalnya `[0,-1.6,15, 0,-2.4,0, 40]`.

## Cast (rupa tokoh)
| kunci | pilihan |
|---|---|
| `shirt` | polos lurik garis kotak polkadot bunga kawung batik seragam kebaya koko beskap surjan celemek sabuk rompi jas kaos jaket hoodie zirah |
| `bottom` | celana pendek kulot rok rokpanjang sarung kain |
| `dress` + `dressStyle` | `dress` = warna; gaya: terusan daster gamis gaun jubah (menggantikan shirt dan bottom) |
| `hair` | botak belah cepak klimis jambul mangkok acak keriting undercut mohawk gondrong panjang poni gelombang bob pendek kuncir ekorkuda sanggul cepol kepang kepangdua |
| `hat` | peci blangkon bandana ikat koki caping sorban koboi helm topi tophat shako bonnet mahkota galea bajak hijab |
| `shoes` | sandal sepatu bot nyeker |
| `acc` (daftar) | jubah selendang tas kalung syal dasi kacamata anting bunga pita |

Lainnya: `gender: "wanita"` (bulu mata), `beard: kumis|jenggot`, `build: adult|stout|kid`, `wide`, `tone` 0-3, `scale`,
warna `color pants accent sash belt hatColor hairColor beardColor skin cape boots buttons`.

Tokoh bawaan kerangka: `{"preset": "rifleman|officer|kid|parent|soldier|townsfolk", "v": 0}` atau
`{"roman": "legion|old|king|toga|civA|civB|civC|workA|workB"}` (gerak badan dan x-ray tidak berlaku untuk mereka).

## Aktor
`who`, `x`, `y`, `z`, `look` (-1..1 arah wajah), `expr`, `pose`, `head`, `body`, `item`, `itemL`, `sit`, `scale`, `talk: [mulai, selesai]`,
`xray`, `ghost` (0..1, tembus pandang), `walk: {from: [x,z], to: [x,z], t: [mulai, selesai], run: true}`,
`beats: [{at, expr, pose, head, body, look, item, itemL, sit, tilt, xray, ghost, jump, fall}]`.

- **expr**: datar senyum girang kaget marah cemas sedih licik pejam tidur bicara
- **pose** (tangan): santai pinggul angkat kaget sembah silang terbuka tunjuk pegang sodor lambai pikir hormat kepal jempol
- **head** (gerak kepala): angguk geleng miring dongak tunduk putar sentak celingak; `"none"` menghentikan
- **body** (gerak badan): diam bungkuk jongkok joget gemetar condong mundur lemas bangga tepuk tertawa menangis hormat angkat_bahu
  tepuk_jidat silang garuk meringkuk; `"none"` menghentikan
- **item**: gelas obor sendok kertas tongkat panci pedang buku bunga uang
- **xray** (badan biru tembus, organ menyala): otak jantung paru lambung tulang saraf
- **jump** (lompat kecil di beat itu), **fall** (roboh)
- **crowd.mood**: tenang senyum girang kaget cemas

## Akting otomatis
Tokoh yang berdiri diam menghadap lensa terlihat mati. `"act"` pada aktor menyusun `beats` (wajah, tangan, kepala, badan, lompat) dan arah hadap dari
timing kata di words.json:

```json
{ "who": "sari", "x": -0.75, "act": { "role": "bicara", "speaks": true, "energy": 1.2 } },
{ "who": "tani", "x": 0.75, "act": "auto" }
```
- `role`: `bicara` (gestur penuh, bawaan untuk aktor pertama) atau `dengar` (bereaksi: wajah, angguk, sesekali ganti pose; bawaan untuk aktor lain).
  `speaks: true` (atau `[mulai, selesai]`) menggerakkan mulut selama kata terdengar. `energy` 0,6 serius, 1 normal, 1,4 komedi.
  `to` tokoh lawan bicara; `look: false` mematikan hadap ke lawan bicara.
- Aturan waktu: gestur selesai 4 frame sebelum katanya, kepala menyusul tangan 3 frame, wajah baru mendarat 2 frame sebelum kata; wajah baru kira-kira tiap
  1,2 detik, pose baru tiap 2 detik (tidak satu pose sepanjang kalimat), gestur kepala dan badan yang menetap (miring, condong, lemas) dilepas setelah selesai.
- Kata bermakna punya wajah dan gestur sendiri: kaget/terkejut/tiba-tiba, marah, sedih/menangis, senang/tertawa, menang/hebat, takut/gemetar,
  licik/rahasia, bingung/mungkin, mengapa/bagaimana (dan tanda tanya), ya/benar, tidak/jangan, lihat/itu (tunjuk), halo/selamat, maaf/tolong (sembah),
  beri, berani, tidur, lompat. Kata dengan "!" tanpa makna lain mengangkat tangan dan condong.
- `beats` tulisan tangan tetap dipakai dan menang: tidak ada beat otomatis dalam 0,3 detik darinya pada saluran yang sama.
- `python3 blender/stage.py` memberi catatan bila tokoh tidak berbuat apa pun lebih dari 3,2 detik di shot yang lebih dari 3,5 detik.

## Benda dan aksi (`"props"` dan `"do"`)
Tokoh bekerja dengan benda: melihat, menunjuk, berjalan ke, mengambil, menaruh, memberi, melempar, duduk, berdiri, mendorong. Aksi ditulis sebagai beat
dengan `"do"`; `at` adalah kapan aksi **mulai**, `"to"` sasarannya (nama tokoh, nama benda, atau titik `[x, z]` / `[x, y, z]`). Engine menjalankan tokoh ke sana
lebih dulu bila terlalu jauh (0,9 m/detik, berdiri di depan meja bukan menembusnya), menghadapkan badan, mengulurkan tangan, memindahkan bendanya, lalu melepas pose.
Hasilnya beat biasa; beat tulisan tangan menang, dan akting otomatis tidak menyentuh jendela yang dipakai aksi.

```json
"props": [
  { "name": "meja1", "kind": "meja", "x": 0.0, "z": -0.3 },
  { "name": "gelas1", "kind": "gelas", "on": "meja1" },
  { "name": "bangku1", "kind": "bangku", "x": -1.0, "z": -0.2 } ],
"actors": [
  { "who": "sari", "x": -1.2, "z": 0.3, "beats": [
      { "at": 0.5, "do": "tunjuk", "to": "meja1" }, { "at": 2.5, "do": "ambil", "to": "gelas1" },
      { "at": 5.0, "do": "beri", "to": "tani" }, { "at": 11.0, "do": "duduk", "to": "bangku1" } ] },
  { "who": "tani", "x": 1.2, "z": 0.3, "beats": [ { "at": 1.0, "do": "lihat", "to": "gelas1" }, { "at": 9.5, "do": "taruh", "to": "meja1" } ] } ]
```
- **Benda 3D** (`kind`): `peti` (s = sisi, 0,6), `drum` (s = skala), `guci`, `bangku`, `dingklik`, `meja`; `x y z s ry`. Bisa diduduki: peti drum bangku dingklik. Bisa didorong: semuanya yang ada di `props`.
- **Benda kecil** (`kind`): gelas obor sendok kertas tongkat panci pedang buku bunga uang. `"on": "meja1"` meletakkannya di atas benda lain (`x`, `z` jadi geseran), atau beri `x y z`.
  `"hide": true` menyembunyikannya sampai `"events": [{"at": 2.0, "show": true}]`; `"anim": [{"at": 2.0, "dur": 0.6, "to": [x, y, z], "arc": 0.3, "spin": 360}]` menggerakkannya.
- **Benda di set** yang sudah ada (tetap, tak bisa dipindah, tapi bisa ditunjuk, dituju, diduduki, dan jadi alas): kemah `api drum drum2 drum3 peti peti2 meja`, desa `sumur drum peti`,
  kapal `drum drum2 drum3 peti peti2`, dalam `meja drum peti guci`. Posisinya ada di `blender/anchors.py`.

| `do` | arti | parameter |
|---|---|---|
| `lihat` | menoleh ke sasaran (kepala dongak/tunduk sesuai tinggi) | `to` |
| `tunjuk` | menoleh dan menunjuk | `to`, `dur` (1,5) |
| `jalan` | berjalan sampai di dekat sasaran lalu menghadapnya | `to`, `jarak` |
| `ambil` | berjalan, mengulurkan tangan, benda kecil pindah ke tangan (tangan lain bila satu sudah penuh) | `to` |
| `taruh` | berjalan ke sasaran, benda di tangan diletakkan di atasnya (atau di lantai bila tanpa `to`) | `to`, `dx`, `as` (nama benda yang terbentuk) |
| `beri` | mendekat, kedua tangan mengulur, benda terbang pendek dari tangan ke tangan | `to` (tokoh), `item`, `dur` |
| `lempar` | benda di tangan dilempar melengkung dan berputar; tokoh sasaran menangkap, benda sasaran jatuh di atasnya | `to` |
| `duduk` | berjalan ke tempat duduk, naik setinggi dudukan, `sit` menyala | `to`, `dx`, `look`, `front` |
| `berdiri` | bangkit | - |
| `dorong` | tokoh di belakang benda, condong, benda ikut bergeser | `to`, `dx`, `dz` (meter), `dur` |

Aksi diproses berurutan menurut `at`; waktu sesungguhnya mundur bila tokoh masih berjalan atau sibuk. Karena itu beri jarak (beri butuh sekitar 3 detik bila tokoh berjauhan).
Aksi lain (`minum makan suap baca tulis lari salam peluk pukul tegur kaget tertawa menangis naik turun`) adalah makro bawaan; aksi yang belum ada dibuat sendiri: lihat `docs/aksi-baru.md` (di paket skill: `references/aksi-baru.md`).
Kesalahan (benda tidak ada, tangan kosong, kursi tidak bisa diduduki) menghentikan render dengan daftar nama yang benar dalam bahasa Indonesia.

## Mode (seluruh gambar)
`"mode": "malam"`, atau `{"name": "lup", "who": "sari", "at": 1, "dur": 2}`, atau daftar.

| nama | hasil | opsi |
|---|---|---|
| kilasbalik | sepia berbintik | |
| hitamputih | hitam putih kontras | |
| malam | biru gelap | |
| mimpi | lembut, tepi berkabut | |
| bahaya | tepi merah berdenyut | |
| cctv | rekaman kamera pengawas | `text` |
| teropong | dua lubang teropong | |
| sorot | gelap kecuali satu titik | `who` atau `at3`, `radius` (m) |
| lup | kaca pembesar | `who` atau `at3`, `zoom`, `radius` (m) |

## Efek (`"fx": [...]`)
Setiap butir: `{"fx": nama, "at": detik, "dur": detik, ...}`. Tempatnya `"who": nama` (kepala tokoh) atau `"at3": [x,y,z]`.
`up` (m), `dx` (m), `size` (pengali) menggeser dan mengubah ukuran.

- **Tanda di kepala**: tanya seru marah zzz bintang nada keringat hati ide uang sakit
- **Aksi**: percikan asap debu cipratan riak ledakan
- **Cuaca**: hujan salju konfeti (`density`)
- **Penekanan**: kilat (`color`), fokus (garis cepat), lingkaran (lingkari merah, `radius`), panah
- **Tulisan**: label (`text`, menempel pada tokoh), judul (`text`, `y`, `color`), ukur (`text`, `from3`, `to3`)
- **Sisipan layar**: koran (`text`, `name`), ponsel (`text`, `name`), papan (`text`, `from`, `to`, angka berjalan)

Teks kata demi kata berada di bagian bawah; sisipan dan judul jangan menimpanya. Ganti adegan, jangan menumpuk banyak efek sekaligus.

## Suara
- **musik**: ceria tenang misteri tegang sedih menang
- **efek**: whoosh boom hit knock wood_drop footstep pop ding bell magic riser heartbeat splash creak sizzle drumroll cheer laugh;
  latar (pakai `dur`): wind rain crickets murmur
