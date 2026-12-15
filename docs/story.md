# video/story.json

```json
{ "title": "judul", "task": "stills", "fps": 30, "lang": "id", "voice_asset": "", "stills": "30,120",
  "cast": { "sari": { "shirt": "kebaya", "color": "#b3404a", "bottom": "kain", "pants": "#5a3a66", "hair": "sanggul", "gender": "wanita" } },
  "shots": [ { "dur": 3, "set": "desa", "cam": { "from": [x,y,z, lx,ly,lz, fov], "to": [...] }, "shake": [1.4],
               "actors": [ ... ], "crowd": { "n": 16, "area": [x0,x1,z0,z1], "mood": "senyum" },
               "mode": "malam", "fx": [ { "fx": "tanya", "who": "sari", "at": 1.2, "dur": 1.0 } ] } ],
  "seed": 3, "music_level": -15, "samples": 8, "scale": 75,
  "sections": [ { "a": 0, "mood": "ceria" } ], "sfx": [ { "t": 1.4, "sfx": "boom", "level": -9 } ] }
```

Koordinat meter; kamera menghadap -z. Bingkai vertikal sempit: setengah lebar yang terlihat kira-kira 0,2 x jarak kamera (fov 40),
jadi dua tokoh berjarak 1,2 m butuh kamera sekitar 6-7 m. Waktu `at`, `t` di aktor, `mode`, dan `fx` dihitung dari awal shot;
`sfx.t` dan `sections.a` dari awal video. Nama yang salah ketik menghentikan render dengan daftar pilihan yang benar.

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
