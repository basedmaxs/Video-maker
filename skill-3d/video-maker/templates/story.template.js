// story.js — satu berkas mendefinisikan DUNIA (lokasi 3D) dan SHOT (satu shot = satu frasa narasi).
// Jalankan:  python3 scripts/align.py PROYEK/story.js PROYEK/suara.mp3 -o PROYEK/words.json
//            python3 scripts/render.py still PROYEK            (cek gambar dulu!)
// Aturan emas: apa yang DIUCAPKAN harus terlihat PERSIS di layar pada saat yang sama.
export default {
  title: 'Judul Video', fps: 30,
  // style: 'ps2',   // tema visual PS2 2000-an, gambar tetap bersih. 'ps2-retro' = versi piksel kasar + dither
  // Tokoh: avatar = nama berkas di assets/avatars/katalog.txt (lihat katalog-1.jpg / katalog-2.jpg)
  cast: {
    budi: { avatar: 'Male_Adult_09' },
    sari: { avatar: 'Female_Adult_08' },
  },
  worlds: {
    jalan: (W) => {
      W.setSky('day'); W.ground('grass');
      W.add('road', { len: 120, w: 8 }, 'jalan');
      W.add('house', { at: [-11, 0, 4], rot: 90, wall: '#f4d9a0', roof: '#c0453a' });
      W.add('house', { at: [11, 0, -6], rot: -90, wall: '#cfd8f2', roof: '#2a5db0' });
      W.add('tree', { at: [-14, 0, -8], h: 5 }); W.add('lamppost', { at: [-4.8, 0, 2] });
      W.model('skill:models/kenney/balap/vehicle-truck-yellow.glb', { fit: 4.2, at: [2, 0, -8], rot: 180 }, 'truk'); // model GLB
      W.cast('budi', [-5, .16, 4], 70);                 // .16 = tinggi trotoar bawaan 'road'
    },
  },
  shots: [
    // say: kalimat yang diucapkan (kalimat gabungan seluruh shot = naskah). set: dunia. on: sasaran kamera.
    { say: 'Ini Budi, dia sedang menunggu sesuatu.', set: 'jalan', on: 'budi',
      cam: { move: 'push', fill: .85, az: 20, el: 4 },            // fill = berapa tinggi layar diisi sasaran
      act: { budi: { clip: 'idle', face: 'smile' } }, talk: [], sfx: ['pop'] },
    { say: 'Lalu datanglah truk kuning itu.', set: 'jalan', on: 'truk',
      cam: { move: 'orbit', fill: .6, az: 35, el: 8, sweep: 50 },
      do: [{ id: 'truk', move: { from: [2, 0, -30], to: [2, 0, -6] }, ease: 'in' }],
      labels: [{ on: 'truk', text: 'TRUK KUNING', dy: 3, at: .5 }], fx: [{ type: 'dust', r: 14 }] },
    { say: 'Budi pun melambai.', set: 'jalan', on: 'budi', cam: { part: 'torso', fill: .6, az: 25, el: 3 },
      act: { budi: { clip: 'wave', face: 'happy' } }, in: 'flash' },
  ],
};
