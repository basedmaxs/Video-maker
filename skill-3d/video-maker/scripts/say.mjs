// Ambil naskah per shot dari story.js (tanpa menjalankan dunia 3D). Cetak JSON: [{i, say, dur}]
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const f = path.resolve(process.argv[2]);
const m = await import(pathToFileURL(f).href);
const s = m.default;
console.log(JSON.stringify(s.shots.map((x, i) => ({ i, say: x.say || '', dur: x.dur || 0 }))));
