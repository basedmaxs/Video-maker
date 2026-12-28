# Referensi story.js (lengkap)

`story.js` adalah modul ES: `export default { title, fps, tail, style, cast, worlds, shots }`. `style:'ps2'` = tema visual PS2 2000-an dengan gambar bersih (`'ps2-retro'` = piksel kasar); lihat SKILL.md. Tidak boleh `import` apa pun
(supaya `align.py` bisa membaca naskah lewat Node). Semua koordinat dalam **meter**; sumbu +Y atas; tokoh menghadap +Z;
rotasi `rot` dalam **derajat** (0 = menghadap +Z, 90 = menghadap +X).

## cast — tokoh
```js
cast: { budi: { avatar: 'Male_Adult_09' }, bos: { avatar: 'Male_Adult_16', scale: 1.05, tee: '#3a3d44' } }
```
`avatar` = nama berkas Rocketbox (`assets/avatars/katalog.txt`, pratinjau `katalog-1.jpg`/`katalog-2.jpg`). 7 avatar berkaos sudah ada (kualitas mid; lihat `katalog-kaos.txt`). **Pakaian = kaos polos**: ketujuh tokoh itu otomatis berkaos satu warna rata. `tee:'#hex'` = warna sendiri, `tee:false` = baju asli. Avatar lain (seragam, jaket, dll.) tetap berbaju asli kecuali diberi `tee:'#hex'` (hasil kurang rapi untuk jaket/gaun);
semua 115 tersedia: `python3 scripts/fetch_assets.py avatars PROYEK Nama1 Nama2` (masuk `PROYEK/assets/avatars`, default **high**; `--lod mid|low`, `--all`).
`lod: 'high'|'mid'|'low'` memaksa kualitas; tanpa itu mesin memilih high > mid > low yang ada.
**Hewan:** `cast: { rex: { animal: 'dog' }, kuda: { animal: 'horse', scale: 1.1 } }`. Nama pendek: chicken hen rooster duck duckf goose sparrow bull cow camel dromedary deer dog shepherd donkey goat horse saddlehorse pig sheep,
atau id berkas (`assets/animals/katalog-hewan.txt`). Klip: `idle walk run eat peck look wag flap` (walk/run dengan `to:[x,z]` seperti manusia; `eat` hewan besar, `peck` unggas, `flap` kepak sayap, `wag` kibas ekor).
Kamera: `part:'head'` memakai ukuran kepala sebanding badan; untuk hewan sisi-samping di layar vertikal pakai `fill: .45–.5`. Hewan tidak punya klip sit/duduk.
Tanpa `avatar` → tokoh kartun buatan kode (`look: {top, bottom, hair, skin, hat, glasses, ...}`), hanya cadangan.

## worlds — lokasi (dibangun sekali, dipakai ulang banyak shot)
`worlds: { id: (W) => { ... } }`. Metode `W`:
| Metode | Fungsi |
|---|---|
| `W.setSky(nama)` | `day sunset storm night dawn overcast indoor space sea` (mengatur cahaya + kabut juga) |
| `W.ground(jenis, {tint,size,y})` | `grass dirt sand snow asphalt concrete checker wood carpet tile stone water` |
| `W.add(jenis, opsi, id)` | benda buatan kode (lihat katalog.md). opsi umum: `at:[x,y,z]`, `rot`, `s` (skala), `tilt`, `roll` |
| `W.model(url, {fit,height,s,at,rot,retro,tint}, id)` | model **GLB** apa pun. `fit`=ukuran terbesar (m) atau `height`. URL: `skill:models/kenney/kota/building-small-a.glb`, `berkas.glb` (relatif ke folder proyek), atau `https://…` bila jaringan boleh. `retro:true` = tekstur piksel (gaya PSX). Alas model otomatis di y=0 dan di-tengahkan |
| `W.cast(id, at, rotDeg, override)` | tempatkan tokoh dari `cast`. `at:[x,y,z]` (y=.16 bila berdiri di trotoar `road`) |
| `W.crowd(id, {n, area:[x0,z0,x1,z1], ring:[r0,r1], center:[x,z], rows:[kolom,jarak], facing, faceTo:[x,z], look:{top,bottom,hat…}})` | kerumunan murah (instance). Untuk jarak jauh saja |
| `W.scatter(jenis,{n,area,avoid:[[x,z,r]],opts,s:[min,maks],seed})` | sebar banyak benda |
| `W.fogColor='#…'; W.fogOverride=[dekat,jauh]` | kabut khusus (bawah laut, ruang tertutup) |
| `W.skyGroup.visible=false` | sembunyikan kubah langit (bawah laut / interior) |
`id` (argumen ke-3) wajib bila benda akan disorot kamera/label/`do`. Benda animasi (bendera, kincir heli, LED server, gelombang) bergerak sendiri.

## shots — satu shot per frasa
```js
{ say:'kalimat yang diucapkan', set:'idDunia', on:'idSasaran',
  cam:{...}, act:{...}, talk:'id'|[ids], place:{...}, hold:{...}, do:[...], labels:[...], hud:[...], fx:[...],
  filter:'thermal'|'night'|'sepia'|'mono', frame:true, in:'flash'|'fade', out:'fade', sfx:[...], cap:'teks lain' | '' , lead:.1 }
```
* `say`: gabungan semua `say` = naskah. Waktu shot dari `words.json` (otomatis). `say:''` + `dur:1.5` = jeda tanpa suara.
* `cap`: ganti teks teks-layar (`''` sembunyikan). Teks otomatis HURUF BESAR, kata yang sedang diucapkan menyala.

### cam
| Kunci | Arti |
|---|---|
| `on`, `part` | sasaran (id atau `[x,y,z]`). `part`: `head`,`torso`,`hands`,`feet` untuk tokoh |
| `fill` | tinggi layar yang diisi sasaran (0.3 jauh … 0.9 dekat; kepala utuh ≈ .4) |
| `az`, `el` | sudut mengitari (derajat) & ketinggian. Tokoh: az 0 = depan. Benda: az dunia kecuali `rel:true` |
| `move` | `static push pull orbit arc crane rise drop slide`; `sweep` = besar gerak (derajat) |
| `dist`, `size` | paksa jarak / ukuran sasaran |
| `shake` | guncangan genggam (0–.3; default .12) · `roll`,`rollTo` = miring (dutch) · `fov` |
| `from`,`to`,`look`,`lookTo` | terbang dari titik A ke B menatap `look` (id/titik) |
| `off:[x,y,z]`, `lift` | geser titik bidik |
Kamera memeriksa dirinya sendiri di `render.py still`: sasaran terlalu kecil/besar, di luar bingkai, **terhalang benda**.

### act (per tokoh)
`act:{ budi:'wave' }` atau `{ clip, face, to:[x,z], from, speed, dur, at, arrive:'idle', faceTo:[x,z]|id, segs:[{at,clip,face}], talk:true, hop:{rate,h}, yawSpin:deg/s }`
* **clip** (Rocketbox): `idle breathe look yawn walk stroll run turn_left turn_right sit sitdown standup sit_table talk listen wave phone phone_talk drink newspaper knock work` +
  tambahan buatan kode: `point handsup cheer shock lie jump` (di atas klip `idle`).
* **face**: `neutral smile happy grin cheer shock surprised scared sad angry smug think worry determined sleep sleepy`.
* `talk:'id'` (atau `['id1','id2']`) di tingkat shot → bibir bergerak mengikuti kata `say`: lip-sync per suku ejaan Indonesia (ng, ny, sy, kh; b/p/m bibir menutup; f/v gigi-bibir; vokal membuka rahang) dengan koartikulasi. Alis naik + kepala mengangguk pada kata penting (awal kalimat, kata panjang, setelah jeda).
* **Wajah hidup (otomatis, v6):** kedip acak (kadang ganda), napas wajah, ekspresi `face` meluruh halus saat ganti `segs`, tatapan ke lawan bicara terdekat di depannya (bila tak ada → kamera), lirikan acak + sakadik mata, kepala menoleh dan bergoyang halus. Tokoh yang tidak bicara saat ada pembicara lain otomatis **mendengarkan** (anggukan tipis, alis, senyum tipis).
* `act.look`: `'camera'` | id tokoh | `[x,y,z]` titik dunia | `false` (mati). Contoh: `act:{ budi:{ clip:'talk', look:'camera' } }` saat bicara langsung ke penonton; tanpa `look`, dua tokoh yang berhadapan saling menatap.
* `to` + `speed` → tokoh berjalan; kaki otomatis tidak "meluncur". `run` = jalan 2x.
* duduk: tempatkan kursi/kasur, lalu `clip:'sit'` dengan `place` ±0,45 m di depan kursi (klip duduk tidak membawa kursi).

### hold — benda di tangan
`hold:{ budi:{ hand:'R', prop:'phone', opts:{s:1.3, screen:{title:'Sari', msgs:[{t:'Halo!',me:true}]}}, aim:'camera' } }`
`prop` = nama benda mana pun. Ponsel otomatis `aim:'face'` (layar menghadap wajah); `aim:'camera'` = layar menghadap kamera (agar penonton bisa membaca).
Benda lain: `off:[x,y,z]` dan `rot:[derajat]` relatif terhadap tulang tangan.

### do — gerak benda
`do:[{ id, at:0.5, pop:.35, move:{from,to}, ease:'in'|'linear'|'out', dur, face:true, spin:90, spinX, spinZ, bob:.3, rate:3, scaleTo:2, fall:true, floor:0, tumble:3, rock:10, shakeObj:.05, vis:false }]`
`place:{ id:[x,y,z,rotDeg] }` memindah benda/tokoh khusus di shot itu (dikembalikan di shot berikutnya).

### Menaruh benda (v12)
`W.add(kind, { at:[x,y,z] | [x,z], rot, s, tilt, roll, snap, ...opsi }, id)`. `at` dua angka (atau y `null`) = menempel ke tanah. `snap:true` menambah tinggi tanah ke y yang diberikan. Gagal membuat benda melempar pesan yang menyebut nama bendanya.

### Penata dunia dan aset PS2 (v11)
Di dalam fungsi dunia `(W) => {...}`: `W.dress(preset, o)` (pantai|hutan|gurun; o: seed, density, flat, R, clear, paths, sand, sea) · `W.terrain({kind,size,seg,flat:{c,r,ramp},amp,R,paths,seed})` · `W.shoreline()` · `W.scatter(kind, {n, area:[x0,z0,x1,z1]|{c:[x,z],r,r0}, avoid, s:[a,b], cluster:{k,r}, hMin,hMax,slopeMax, min, variants, jitter, opts, tilt, y, instance:false})` · `W.heightAt(x,z)`. Benda yang bergerak sendiri (crab, gull) otomatis tidak di-instance. Katalog aset: `references/katalog.md`; lembar visual: `scripts/assets.py sheet`.

### Aksi tokoh (v10)
`act:{budi:{clip:'<aksi>', face:'worry'}}` — aksi: chop pickaxe hammer dig sweep throw (ayun berulang) · lift (angkat dari tanah) · fish (joran + tali) · clap dance fall(sekali) · carry(kotak) carrylog carrysack push torch (**berjalan**: beri `from:[x,z], to:[x,z], speed`). Alat dipegang otomatis; tokoh perlu berdiri dekat sasaran (`place`). Kamera sisi (bukan di balik sasaran) paling jelas; periksa peringatan TERHALANG.
`do:[{ id, at, pop:.6 }]` benda muncul membesar · `do:[{ id, at, topple:{deg:86, dir:'x'|'-x'|'z'|'-z', dur:1.2} }]` pohon tumbang. Waktu `at` dihitung dari awal shot.

### labels, hud, fx
* HUD angka/grafik (v10): `hud:[{counter:{from:1,to:21,dur:2,fmt:'HARI {n}',dec:0}, pos:'top', at:.5}]` · `{bar:{label:'AIR',from:100,to:33,dur:2.5,color:'#4aa3ff',max:100}}` · `{chart:{type:'line'|'bar', data:[100,92,81], label:'ENERGI', color:'#ff6b4a', dur:3, w:34}}` (w = lebar % layar; pos 'top' di atas kepala, jaga agar tidak menutup wajah).
* `labels:[{ on:id|[x,y,z], part, text, dy:1.5, at:detik, until, style:'red'|'blue'|'green' }]` — papan penunjuk menempel pada benda (untuk **menjelaskan istilah**).
* `hud:[{ text, pos:'top'|'center'|'big', at, until }]` — teks besar di layar (angka, "MENCARI...").
* `fx:[{ type, at:[x,y,z], r, h, n, w, h0, rate, follow:false }]`, `type`: `rain snow dust sparks confetti money bubbles smoke embers`. Hujan/salju/debu mengikuti kamera kecuali `follow:false`.
* `sfx:['pop', {n:'ding', at:.3, vol:.8}]` — pilihan: pop whoosh boom ding ting tick camera alarm siren cash zap sparkle swoosh_up thud blip bubble laugh_pop. ID earshot apa pun juga boleh (`door/creak`). Desain suara lengkap ditaruh di `audio.json` (lihat SKILL.md). Whoosh tiap pergantian shot otomatis hanya bila tidak ada `audio.json`.
