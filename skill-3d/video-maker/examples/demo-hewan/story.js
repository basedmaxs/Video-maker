export default { title: 'tes hewan', fps: 30, tail: .6,
  cast: { rex: { animal: 'dog' }, kuda: { animal: 'horse' }, ayam: { animal: 'chicken' }, sapi: { animal: 'cow' }, babi: { animal: 'pig' }, bebek: { animal: 'duck' }, orang: { avatar: 'Male_Adult_16' } },
  worlds: { ladang: (W) => { W.setSky('day'); W.ground('grass');
    W.cast('rex', [-2, 0, 0], 20); W.cast('kuda', [2.5, 0, 1], -30); W.cast('ayam', [0, 0, 3], 160); W.cast('sapi', [-4, 0, 3], 60); W.cast('babi', [4, 0, 4], -120); W.cast('bebek', [1, 0, 5], 200); W.cast('orang', [0, 0, -2.5], 0); } },
  shots: [
    { say: 'anjing berjalan di ladang yang luas', set: 'ladang', on: 'rex', cam: { fill: .5, az: 70, el: 6 }, act: { rex: { clip: 'walk', to: [2, 4], speed: 1.1 } } },
    { say: 'kuda berlari kencang sekali', set: 'ladang', on: 'kuda', cam: { fill: .5, az: 80, el: 5 }, act: { kuda: { clip: 'run', to: [-3, 6], speed: 3 } } },
    { say: 'ayam mematuk tanah dengan sabar', set: 'ladang', on: 'ayam', cam: { fill: .5, az: 60, el: 10 }, act: { ayam: 'peck' } },
    { say: 'sapi dan babi berdiri diam', set: 'ladang', on: 'sapi', cam: { fill: .5, az: 30, el: 5 }, act: { sapi: 'look', babi: 'eat' } },
    { say: 'wajah anjing dari dekat sekali', set: 'ladang', on: 'rex', cam: { part: 'head', fill: .7, az: 30, el: 5 }, act: { rex: 'wag' } },
  ] };
