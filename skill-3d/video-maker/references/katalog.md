# Katalog (cari nama di sini sebelum menulis shot)

## Tokoh (Rocketbox, MIT)
Lihat gambar `assets/avatars/katalog-1.jpg` & `katalog-2.jpg` (semua 115) dan daftar `assets/avatars/katalog.txt` (`id|gender|usia|profesi|tulang`).
**Sudah dibundel (siap pakai, semua berkaos polos):** Male_Adult_09, Male_Adult_16, Male_Child_02 (anak), Female_Adult_08, Female_Adult_17, Female_Party_02, Female_Child_01 (anak). Daftar + keterangan: `assets/avatars/katalog-kaos.txt`.
Kaos polos otomatis hanya untuk 7 tokoh ini. Avatar lain berbaju asli (seragam, jaket, kemeja, gaun, hoodie yang tidak bisa dijadikan kaos); `tee:'#hex'` memaksa warna rata pada badan bila perlu.
Lainnya (Military, Pilot, Medical, Security, Sports, Gardener, Wood, Male_Adult_02…21, Female_Adult_02…17 …): `scripts/fetch_assets.py avatars PROYEK Nama`.
Opsi `cast`: `scale` (anak: pakai Female_Child_01/Male_Child_01, jangan diperkecil), `lod:'low'|'mid'`.

## Benda buatan kode — `W.add('nama', opsi, id)`
- **Alam:** tree pine palm bush rock flowers haystack cactus mountain hill cloudProp tufts sea pond coral seaweed
- **Kota/bangunan:** building(w,h,d,wall,lit) house(wall,roof,lit) shop(sign,awning) columns(sign) tower dish datacenter rack lamppost trafficlight hydrant mailbox bench fence fuelpump trafficcone stopsign billboard(text) busstop road(len,w) crosswalk
- **Kendaraan:** car(type:sedan|taxi|police|van|truck|bus, color) helicopter boat sailboat pier rocket
- **Dalam ruangan:** room(w,d,wall,floor) table chair stool desk sofa bed shelf lamp tv fridge counter register door window curtain rug plant frame(duck) outlet whiteboard bookstack stairs ladder vent hole tent podium
- **Benda kecil:** phone(screen) bigphone laptop envelope paper papers coin cash moneyPile(r,h) paperclip key mug popcorn crate barrel chest trophy gift balloon magnifier megaphone briefcase clockWall led(text,w,h,fg) sign(text) banner(text) heart arrow3d packet waves cable
- **Simulasi (v10):** campfire(lit,light) stump plank pole logs(n) leanto(part:poles|roof|both) raft sack pot beach(r,color) — dan alat di tangan: axe hammer pickaxe shovel broom rod torch box log plank sack bucket (otomatis lewat aksi). `beach` = pulau pasir; turunkan laut `W.add('sea',{size:500,at:[0,-.6,0]})`.
- **Aset PS2 berdetail (v11, ps2assets.js):** palm2(h,lean,coconuts) tree2(h,autumn,color) bush2(flower,color) fern grass(dry) flower2 mushroom(big) rock2(s,moss,color) rocks2(n) driftwood log2 stump2 shell starfish coconut crab(range) gull(n,r,h) crate2 barrel2 rope lantern(light) signpost(text) fence2(n) tent2(color) hut tiki ruin deadtree dock(n)
- **Hewan:** quad(kind:dog|cat|cow|horse|moose|deer|pig|sheep) mouse fish duck bird snail penguin fireflies
Teks pada `led/sign/banner/billboard/shop` memakai font piksel. Pakai `W.model` untuk benda yang tidak ada di sini.

## Model GLB bawaan (Kenney, CC0) — `W.model('skill:models/kenney/…')`
- `skill:models/kenney/balap/NAMA.glb` → decoration-empty, decoration-forest, decoration-tents, track-bump, track-corner, track-finish, track-straight, track-tents, vehicle-motorcycle, vehicle-truck-green, vehicle-truck-purple, vehicle-truck-red, vehicle-truck-yellow
- `skill:models/kenney/kota/NAMA.glb` → building-garage, building-small-a, building-small-b, building-small-c, building-small-d, grass-trees-tall, grass-trees, grass, pavement-fountain, pavement, road-corner, road-intersection, road-split, road-straight-lightposts, road-straight
- `skill:models/kenney/umum/NAMA.glb` → brick, cloud, coin, flag, platform-grass-large-round
## Model GLB lain (opsional)
Dataset HuggingFace (`codepawl/simready-glb`, `codepawl/google-poly-glb`, `codepawl/0ad-art-glb`) tidak bisa diunduh dari sandbox Claude.
Unduh berkas `.glb` yang dibutuhkan di komputer Anda, unggah ke chat (atau taruh di folder proyek), lalu:
`W.model('berkas.glb', { fit: 3, retro: false }, 'id')`. Mesin memuat GLB dengan dekoder Meshopt (berkas `web.glb` kompresi Meshopt didukung) dan
memakai filter tekstur LinearMipmap (halus). `retro:true` = Nearest (piksel ala PSX) untuk gaya retro.
Kenney memakai warna dari `Textures/colormap.png` di sebelah berkas; bila model punya tekstur eksternal, salin foldernya juga.

## Langit & cahaya
`day sunset storm night dawn overcast indoor space sea`. Malam sengaja terang agar tokoh terbaca.

## Gerak kamera
`static push pull orbit arc crane rise drop slide` + `from/to/look` (terbang). Variasikan: jangan 2 shot berurutan dengan gerak & sudut sama.
