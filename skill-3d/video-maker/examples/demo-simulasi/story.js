// Simulasi: terdampar di pulau kosong. Narasi dari luar layar; tokoh beraksi, banyak shot ilustrasi tanpa tokoh.
const pulau = (sky, o = {}) => (W) => {
  W.setSky(sky);
  // penata otomatis PS2: tanah berkontur, laut + buih, palem, semak, rumput, batu, kerang, kepiting, camar (area kemah dikosongkan)
  W.dress('pantai', { seed: 11, R: 34, flat: 14, sand: o.sand, density: 1, clear: [[3, 3.7, 2.5], [-6, 0, 4], [-1, -3, 3], [2, -4, 3], [-3, 4, 3], [6, 1, 1.5], [0, 0, 3]] });
  W.add('boat', { at: [-17, 17], rot: -30, roll: 7, color: '#d96d4a' }, 'kapal');
  W.add('tree2', { at: [3, 0, 3.7], h: 5.2, seed: 4 }, 'pohon'); W.add('stump', { at: [6, 0, 1] }, 'tunggul');
  W.add('sack', { at: [-3.6, 0, 3.1] }, 'karung'); W.add('pot', { at: [-2.6, 0, 3.4] }, 'panci');
  W.add('leanto', { at: [-6, 0, 0], part: 'poles', rot: 20 }, 'rangka'); W.add('leanto', { at: [-6, 0, 0], part: 'roof', rot: 20 }, 'atap');
  W.add('campfire', { at: [-1, 0, -3], lit: o.fire !== false, light: o.light }, 'api');
  W.add('logs', { at: [2, 0, -4], n: 6, rot: 70 }, 'tumpukan');
  W.cast('budi', o.at || [-2, 0, 5], o.rot ?? 0);
};
export default { style: 'ps2', title: 'Simulasi Terdampar', fps: 30, tail: 1.2,
  cast: { budi: { avatar: 'Male_Adult_09' } },
  worlds: { pulau: pulau('day'), senja: pulau('sunset', { at: [-1, 0, -4.6], rot: 0 }), malam: pulau('night', { sand: '#5b5d78', light: 14, at: [.2, 0, -2.2], rot: -90 }), pagi: pulau('dawn', { at: [0, 0, 21.5], rot: 0 }) },
  shots: [
    { say: 'Bayangkan kamu terdampar di pulau kosong. Tanpa sinyal, tanpa bantuan.', set: 'pulau', cam: { from: [30, 18, 30], to: [20, 8, 22], look: [0, 1, 4], shake: 0 }, hud: [{ counter: { from: 0, to: 1, dur: .1, fmt: 'HARI {n}' }, pos: 'top', at: .6 }], act: { budi: { clip: 'idle', face: 'worry' } }, do: [{ id: 'rangka', at: 0, vis: false }, { id: 'atap', at: 0, vis: false }] },
    { say: 'Hari pertama, cari air bersih dan kayu bakar.', set: 'pulau', on: 'budi', cam: { part: 'body', fill: .5, az: 55, el: 4, move: 'slide' }, act: { budi: { clip: 'carrylog', from: [-10, 12], to: [-3, 4], speed: 1.1 } }, do: [{ id: 'rangka', at: 0, vis: false }, { id: 'atap', at: 0, vis: false }] },
    { say: 'Pohon ditebang untuk bahan tempat berlindung.', set: 'pulau', on: 'budi', cam: { from: [-8.5, 1.2, .6], to: [-7.2, 1.3, .9], look: [3, 1.5, 2.9], shake: .02 }, act: { budi: { segs: [{ at: 0, clip: 'chop' }, { at: 3.0, clip: 'wave', face: 'grin' }] } }, place: { budi: [3, 0, 2.2, 0] }, do: [{ id: 'rangka', at: 0, vis: false }, { id: 'atap', at: 0, vis: false }, { id: 'pohon', at: 2.2, topple: { deg: 86, dir: 'x', dur: .9 } }], sfx: [{ n: 'thud', at: 3.0 }] },
    { say: 'Rangka pondok didirikan, lalu atap dipasang.', set: 'pulau', on: 'budi', cam: { from: [2.2, 1.7, 3.6], to: [1.2, 1.7, 3.2], look: [-5, 1.3, .9], shake: .02 }, place: { budi: [-4.6, 0, 1.2, 90] }, act: { budi: { clip: 'hammer' } }, do: [{ id: 'rangka', at: .2, pop: .6 }, { id: 'atap', at: 2.4, pop: .8 }, { id: 'tumpukan', at: 0, vis: false }] },
    { say: 'Hari ketiga, persediaan air tinggal sepertiga.', set: 'pulau', on: 'panci', cam: { part: 'all', from: [-1.4, 1.1, 5.2], to: [-2.0, .8, 4.6], look: [-2.6, .15, 3.4], shake: 0 }, hud: [{ bar: { label: 'AIR', from: 100, to: 33, dur: 2.5, color: '#4aa3ff' }, pos: 'top', at: .4 }], act: { budi: { clip: 'idle' } }, labels: [{ on: 'panci', text: 'air', dy: .6, at: .8 }] },
    { say: 'Malam tiba, api unggun menjaga tubuh tetap hangat.', set: 'malam', cam: { from: [4.2, 2.4, 1.1], to: [3.4, 2.3, .8], look: [.5, -.4, -3.0], shake: .02 }, act: { budi: { clip: 'sleep', face: 'sleep' } } },
    { say: 'Tanpa makanan, energi terus turun setiap hari.', set: 'pagi', on: 'budi', cam: { part: 'body', fill: .48, az: 70, el: 5, move: 'pull' }, hud: [{ chart: { type: 'line', data: [100, 92, 81, 69, 55, 40, 28], label: 'ENERGI', color: '#ff6b4a', dur: 3, w: 30 }, pos: 'top', at: .3 }], act: { budi: { clip: 'fish', face: 'worry' } } },
    { say: 'Jadi, berapa hari kamu sanggup bertahan?', set: 'senja', on: 'budi', cam: { part: 'body', fill: .5, az: 30, el: 6, move: 'push' }, hud: [{ counter: { from: 1, to: 21, dur: 2.2, fmt: 'HARI {n}' }, pos: 'top', at: .5 }], act: { budi: { clip: 'dance', face: 'determined' } } },
  ] };
