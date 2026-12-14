# video/story.json

```json
{ "title": "judul", "task": "stills", "fps": 30, "lang": "id", "voice_asset": "", "stills": "30,120",
  "cast": { "sari": { "shirt": "lurik", "color": "#2f9e8f", "accent": "#1f7268", "hair": "kuncir", "scale": 0.92 } },
  "shots": [ { "dur": 3, "set": "desa", "cam": { "from": [x,y,z, lx,ly,lz, fov], "to": [...] }, "shake": [1.4],
               "actors": [ ... ], "crowd": { "n": 16, "area": [x0,x1,z0,z1], "mood": "senyum" } } ],
  "seed": 3, "music_level": -15, "samples": 8, "scale": 75,
  "sections": [ { "a": 0, "mood": "ceria" } ], "sfx": [ { "t": 1.4, "sfx": "boom", "level": -9 } ] }
```

Koordinat meter; kamera menghadap -z. Bingkai vertikal sempit: setengah lebar yang terlihat kira-kira 0,2 x jarak kamera (fov 40),
jadi dua tokoh berjarak 1,2 m butuh kamera sekitar 6-7 m. Waktu `at`, `t` di aktor dihitung dari awal shot; `sfx.t` dan `sections.a` dari awal video.

- **set**: `desa` (siang), `kemah` (malam, api), `kapal` (dek, laut), `dalam` (ruangan kayu)
- **aktor**: `who`, `x`, `z`, `look` (-1..1 arah wajah), `expr`, `pose`, `item`, `itemL`, `sit`, `scale`, `talk: [mulai, selesai]`,
  `beats: [{at, expr, pose, jump}]`, `walk: {from: [x,z], to: [x,z], t: [mulai, selesai]}`
- **expr**: datar senyum girang kaget marah cemas sedih licik pejam tidur bicara
- **pose**: santai pinggul angkat tunjuk pegang sodor lambai pikir kaget sembah
- **item**: gelas obor sendok kertas tongkat panci
- **shirt**: polos lurik kawung kotak seragam kebaya celemek sabuk rompi  -  **hat**: peci blangkon koki caping ikat bandana mahkota bajak hijab
- **hair**: belah cepak jambul kuncir sanggul panjang botak  -  **beard**: kumis jenggot  -  juga `color accent sash hatColor hairColor wide`
- **crowd.mood**: tenang senyum girang kaget cemas
- **musik**: ceria tenang misteri tegang sedih menang
- **efek**: whoosh boom hit knock wood_drop footstep pop ding bell magic riser heartbeat splash creak sizzle drumroll cheer laugh;
  latar (pakai `dur`): wind rain crickets murmur
