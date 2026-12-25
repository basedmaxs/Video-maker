// DEMO: "Perjalanan satu pesan" — cerita penjelas 3D low-poly (contoh bawaan skill video-maker)
const PKT = { color: '#2fd07a' };
export default {
  title: 'Perjalanan Satu Pesan', fps: 30, tail: 1.0,
  cast: {
    budi: { avatar: 'Male_Adult_09' },
    sari: { avatar: 'Female_Adult_08' },
  },
  worlds: {
    kamar: (W) => {
      W.setSky('day'); W.ground('wood', { tint: '#e8d2b0' });
      W.add('room', { w: 8, d: 7, h: 3.2, wall: '#9fd0ee', floor: 'wood' }, 'ruang');
      W.add('bed', { at: [-2.3, 0, -2.4], color: '#e8663a' }, 'kasur'); W.add('window', { at: [1.6, 1.2, -3.4], night: false }); W.add('shelf', { at: [3.1, 0, -3.2], h: 2.1 });
      W.add('rug', { at: [.4, .01, .6], w: 3.6, d: 2.4, color: '#ffb347' }); W.add('plant', { at: [3.4, 0, -1.2], s: 1.4 }); W.add('frame', { at: [-2.3, 1.6, -3.38], duck: true });
      W.add('desk', { at: [2.6, 0, 1.6], rot: -90 }); W.add('lamp', { at: [-3.4, 0, -.8] });
      W.cast('budi', [-.4, 0, .2], 0);
    },
    kota: (W) => {
      W.setSky('day'); W.ground('grass');
      W.add('road', { len: 160, w: 8 }, 'jalan'); W.add('tufts', { n: 900, area: [-50, -40, 50, 50] });
      [[-11, 6], [-11, -10], [-11, 22], [11, 2], [11, -14], [11, 18]].forEach(([x, z], i) => W.add('house', { at: [x, 0, z], rot: x < 0 ? 90 : -90, wall: ['#f4d9a0', '#bfe0b0', '#f2b9a0', '#cfd8f2'][i % 4], roof: ['#c0453a', '#2a5db0', '#8a4bbf'][i % 3], lit: i % 2 === 0 }));
      W.add('tower', { at: [-20, 0, -12], h: 24 }, 'menara'); W.add('dish', { at: [-20, 0, -9], s: 1.3 });
      [[-16, 10], [16, -6], [-27, -24], [18, 12], [-6, -30], [7, 34]].forEach(([x, z], i) => W.add('tree', { at: [x, 0, z], h: 4 + i % 3, seed: i }));
      W.add('lamppost', { at: [-4.8, 0, 3] }); W.add('lamppost', { at: [4.8, 0, -8], rot: 180 }); W.add('car', { color: '#d8352a', at: [2, 0, -6] }); W.add('mountain', { at: [-60, 0, -120], h: 50, w: 70 }); W.add('mountain', { at: [40, 0, -140], h: 40, w: 60, color: '#6f86b3' });
      W.add('cable', { len: 40, at: [-18, 0, -28], r: .2 }, 'kabel'); W.add('crate', { at: [-18, 0, -9.5], s: 1.2, color: '#4a6fb0' });
      W.cast('budi', [-5.2, .16, 5], 70);
      W.add('waves', { at: [-5.2, 2.0, 5], r: 1.9, flat: true }, 'sinyalHp'); W.add('waves', { at: [-20, 24.5, -12], r: 4.5, rate: .7, flat: true }, 'sinyalMenara');
      W.add('packet', { color: '#2fd07a', at: [-5.2, 2.0, 5], s: 1.7 }, 'paket');
    },
    dasar: (W) => {
      W.setSky('sea'); W.skyGroup.visible = false; W.ground('sand'); W.fogColor = '#1583b0'; W.fogOverride = [4, 46];
      W.add('cable', { len: 140, at: [0, 0, -30], r: .3 }, 'kabel');
      for (let i = 0; i < 16; i++) W.add(i % 3 ? 'coral' : 'seaweed', { at: [(i % 2 ? 1 : -1) * (3 + (i * 7) % 9), 0, 20 - i * 9], seed: i });
      W.scatter('rock', { n: 10, area: [-18, -90, 18, 30], avoid: [[0, 0, 3]], opts: {}, s: [.6, 1.8] });
      for (let i = 0; i < 12; i++) W.add('fish', { at: [-5 + (i % 4) * 2.4, 1.5 + (i % 3), 8 - i * 6], color: ['#ff9a3c', '#ffd23f', '#ff6f91', '#7bd0ff'][i % 4], s: 1.2, seed: i, rot: 90 + (i % 5) * 20 });
      W.add('packet', { color: '#2fd07a', at: [0, .7, 30], s: 1.8 }, 'paket'); W.add('chest', { at: [5, 0, -12], rot: 30 });
      W.add('boat', { at: [0, 18, -20], s: .8 }, 'kapal');
    },
    pusat: (W) => {
      W.setSky('indoor'); W.ground('tile', { tint: '#7a86a6' }); W.fogColor = '#22305e'; W.fogOverride = [20, 90];
      [-2.5, -3.7, 2.5, 3.7].forEach((x, r) => { for (let i = 0; i < 12; i++) W.add('rack', { at: [x, 0, -i * 1.15 + 10], seed: r * 10 + i, rot: x < 0 ? 90 : -90 }); });
      W.add('led', { at: [0, 3.6, -10], text: 'PUSAT DATA', w: 4.4, h: 1.1, fg: '#4de1ff' }, 'papan');
      [-3, 3].forEach((x) => { for (let z = 8; z > -14; z -= 3) W.add('rug', { at: [x, .015, z], w: .25, d: 1.6, color: '#2fe6ff' }); });
      W.add('magnifier', { at: [0, 0, -4.5], s: 2.2 }, 'lup'); W.add('packet', { color: '#2fd07a', at: [0, 1.4, 4], s: 1.7 }, 'paket');
    },
    kota2: (W) => {
      W.setSky('night'); W.ground('asphalt'); W.add('road', { len: 140, w: 8 });
      [[-14, 6, 28], [-14, -12, 20], [14, 2, 32], [14, -16, 24]].forEach(([x, z, h], i) => W.add('building', { at: [x, 0, z], w: 9, d: 9, h, wall: ['#7a86a8', '#9a7aa8', '#7aa8a0', '#a8967a'][i], lit: .55, seed: i + 4 }));
      W.add('shop', { at: [-11, 0, 18], rot: 90, sign: 'KAFE', awning: '#2a5db0', w: 8, h: 4.5 }); W.add('tower', { at: [-22, 0, -4], h: 26 }, 'menara'); W.add('waves', { at: [-22, 26.5, -4], r: 4.5, rate: .7, flat: true }, 'sinyalMenara');
      [-8, 6, 20, -22].forEach((z, i) => W.add('lamppost', { at: [(i % 2 ? 5 : -5), 0, z], rot: i % 2 ? 180 : 0 }));
      W.cast('sari', [3.6, .16, 6], -70); W.add('packet', { color: '#2fd07a', at: [-22, 26, -4], s: 1.8 }, 'paket'); W.add('car', { type: 'taxi', color: '#ffd21e', at: [1.5, 0, -14] });
      W.add('led', { at: [-11.2, 6.2, 18], text: '<1 DETIK', w: 4.6, h: 1.2 }, 'jam').rotation.y = Math.PI / 2;
    },
  },
  shots: [
    { say: 'Kamu kirim satu pesan ke temanmu di kota lain.', set: 'kamar', on: 'budi', cam: { move: 'push', fill: .85, az: 22, el: 4 }, act: { budi: { clip: 'phone', face: 'smile' } }, hold: { budi: { hand: 'R', prop: 'phone', opts: { s: 1.3, screen: { title: 'Sari', msgs: [{ t: 'Halo Sari!', me: true }] } }, off: [0, -.07, .03], rot: [0, 0, 0] } }, sfx: ['pop'] },
    { say: 'Cuma sedetik, pesannya sudah sampai.', set: 'kamar', on: 'budi', cam: { on: 'budi', part: 'hands', move: 'push', fill: .34, az: 30, el: 14 }, act: { budi: { clip: 'phone', face: 'grin' } }, hold: { budi: { hand: 'R', prop: 'phone', opts: { s: 1.3, screen: { title: 'Sari', msgs: [{ t: 'Halo Sari!', me: true }, { t: 'Terkirim', me: true }] } }, off: [0, -.07, .03], rot: [0, 0, 0], aim: 'camera' } }, hud: [{ text: '< 1 DETIK', pos: 'top', at: .4 }], sfx: [{ n: 'ding', at: .3 }] },
    { say: 'Tapi tahukah kamu, jalannya sejauh apa?', set: 'kota', cam: { from: [-36, 28, 46], to: [-14, 15, 24], look: 'menara', shake: .05 }, sfx: ['swoosh_up'] },
    { say: 'Pertama, ponselmu mengubah pesan jadi sinyal radio.', set: 'kota', on: 'budi', cam: { move: 'orbit', fill: .7, az: 40, el: 6, sweep: 40 }, act: { budi: { clip: 'phone', face: 'smile' } }, hold: { budi: { hand: 'R', prop: 'phone', opts: { s: 1.3, screen: { title: 'Sari', msgs: [{ t: 'Halo Sari!', me: true }] } }, off: [0, -.07, .03], rot: [0, 0, 0] } }, labels: [{ on: 'sinyalHp', text: 'SINYAL RADIO', dy: 1.6, at: .8, style: 'blue' }], do: [{ id: 'paket', vis: false }] },
    { say: 'Sinyalnya melesat ke menara seluler terdekat.', set: 'kota', on: 'paket', cam: { fill: .16, az: 70, el: 14, shake: .08 }, do: [{ id: 'paket', move: { from: [-5.2, 2, 5], to: [-19.5, 24.5, -12] }, ease: 'in', dur: 2.6 }], labels: [{ on: 'menara', text: 'MENARA SELULER', dy: 3, at: 1.2 }], sfx: [{ n: 'zap', at: .1 }] },
    { say: 'Dari menara, pesan turun ke kabel serat optik.', set: 'kota', on: 'paket', cam: { fill: .22, az: 14, el: 12 }, do: [{ id: 'paket', move: { from: [-18, 1.2, -9], to: [-18, .8, -44] }, ease: 'linear', dur: 3 }], labels: [{ on: 'paket', text: 'KABEL SERAT OPTIK', dy: 1.8, at: .5, style: 'green' }] },
    { say: 'Kabelnya menyeberangi lautan, lewat dasar laut.', set: 'dasar', on: 'paket', cam: { fill: .24, az: 35, el: 6, shake: .1 }, do: [{ id: 'paket', move: { from: [0, .9, 26], to: [0, .9, -50] }, ease: 'linear', dur: 3.5 }], fx: [{ type: 'bubbles', at: [0, 0, 0], r: 24, follow: false }], labels: [{ on: 'paket', text: 'DASAR LAUT', dy: 1.8, at: .4, style: 'blue' }], sfx: [{ n: 'bubble', at: .3 }] },
    { say: 'Sampailah di pusat data, rumah ribuan server.', set: 'pusat', cam: { from: [0, 2.0, 15], to: [0, 2.2, 2], look: [0, 1.6, -14], shake: .05 }, do: [{ id: 'paket', move: { from: [0, 1.5, 3], to: [0, 1.5, -12] }, ease: 'linear' }], labels: [{ on: [-2.5, 2.5, 0], text: 'SERVER', at: 1.3, style: 'blue' }] },
    { say: 'Di sana, komputer mencari ponsel temanmu.', set: 'pusat', on: 'lup', cam: { move: 'push', fill: .6, az: 4, el: 8 }, do: [{ id: 'lup', bob: .25, rate: 3 }, { id: 'lup', spinZ: 0 }], hud: [{ text: 'MENCARI...', pos: 'top', at: .3 }], sfx: [{ n: 'blip', at: .2 }, { n: 'blip', at: .7 }, { n: 'blip', at: 1.2 }] },
    { say: 'Lalu pesan terbang lewat menara lain di kotanya.', set: 'kota2', on: 'paket', cam: { fill: .16, az: 150, el: 14, shake: .08 }, do: [{ id: 'paket', move: { from: [-22, 26, -4], to: [3.4, 2.4, 6] }, ease: 'in', dur: 3 }], labels: [{ on: 'menara', text: 'MENARA KOTA SARI', dy: 3, at: .2 }] },
    { say: 'Ting! Pesanmu sudah sampai di ponsel Sari.', set: 'kota2', on: 'sari', cam: { move: 'push', fill: .8, az: 18, el: 3 }, act: { sari: { clip: 'phone', face: 'cheer' } }, hold: { sari: { hand: 'R', prop: 'phone', opts: { s: 1.3, screen: { title: 'Budi', msgs: [{ t: 'Halo Sari!' }] } }, off: [0, -.07, .03], rot: [0, 0, 0], aim: 'camera' } }, do: [{ id: 'paket', vis: false }], fx: [{ type: 'confetti', at: [3.6, 0, 6], w: 6, h0: 6 }], sfx: [{ n: 'ting', at: 0 }, { n: 'sparkle', at: .15 }], in: 'flash' },
    { say: 'Semuanya terjadi dalam waktu kurang dari satu detik.', set: 'kota2', on: 'jam', cam: { fill: .45, az: 0, el: 2, rel: true, move: 'push' }, do: [{ id: 'paket', vis: false }], hud: [{ text: 'WOW!', pos: 'top', at: .5 }], sfx: ['pop'] },
  ],
};
