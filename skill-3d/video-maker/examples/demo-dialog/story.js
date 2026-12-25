export default { style: 'ps2', title: 'Surat di Taman', fps: 30, tail: 1.0,
  cast: { budi: { avatar: 'Male_Adult_09' }, sari: { avatar: 'Female_Adult_08' } },
  worlds: { taman: (W) => {
    W.setSky('day'); W.ground('grass'); W.add('tufts', { n: 500, area: [-30, -30, 30, 30] });
    [[-6, -6], [7, -9], [-9, 4], [10, 3], [0, -14], [-14, -10]].forEach(([x, z], i) => W.add('tree', { at: [x, 0, z], h: 4 + i % 3, seed: i }));
    W.add('bench', { at: [2.2, 0, -2.5], rot: 20 }); W.add('flowers', { at: [-2, 0, 2.5], seed: 3 }); W.add('mountain', { at: [-40, 0, -90], h: 40, w: 70 });
    W.cast('budi', [-.9, 0, 0], 80); W.cast('sari', [.9, 0, 0], -80);
  } },
  shots: [
    { say: 'Sari, kamu tahu tidak? Kemarin aku menemukan sesuatu yang aneh di taman ini.', set: 'taman', on: 'budi', talk: ['budi'], cam: { part: 'head', fill: .72, az: 22, el: 3, move: 'push' }, act: { budi: { clip: 'talk', face: 'happy' }, sari: { clip: 'idle' } } },
    { say: 'Oh ya? Aneh bagaimana maksudmu?', set: 'taman', on: 'sari', talk: ['sari'], cam: { part: 'head', fill: .72, az: -22, el: 3 }, act: { sari: { clip: 'talk', face: 'surprised' }, budi: { clip: 'idle' } } },
    { say: 'Ada kotak kecil di bawah pohon besar itu. Isinya sebuah surat!', set: 'taman', on: 'budi', talk: ['budi'], cam: { part: 'head', fill: .4, az: 35, el: 4, move: 'orbit', sweep: 14 }, act: { budi: { clip: 'talk', face: 'grin' }, sari: { clip: 'idle' } } },
    { say: 'Wah, serius? Cepat, ayo kita buka sekarang juga!', set: 'taman', on: 'sari', talk: ['sari'], cam: { part: 'head', fill: .4, az: -35, el: 4, move: 'push' }, act: { sari: { clip: 'talk', face: 'grin' }, budi: { clip: 'idle' } } },
    { say: 'Tenang dulu, pelan-pelan. Kita baca bersama-sama.', set: 'taman', talk: ['budi'], cam: { from: [1.2, 1.5, 4.6], to: [.4, 1.45, 4.1], look: [0, 1.15, 0], shake: .03 }, act: { budi: { clip: 'talk', face: 'smile' }, sari: { clip: 'idle', face: 'smile' } } },
    { say: 'Baiklah. Aku sudah tidak sabar!', set: 'taman', on: 'sari', talk: ['sari'], cam: { part: 'head', fill: .7, az: -15, el: 2, move: 'push' }, act: { sari: { clip: 'talk', face: 'happy' }, budi: { clip: 'idle' } } },
  ] };
