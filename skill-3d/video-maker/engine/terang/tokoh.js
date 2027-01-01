// Tokoh gaya 'terang': berjalan antar titik tanpa melompat, tangan mengikuti benda kerja (IK), semua fungsi waktu.
import { Actor } from '../actor.js';
import { THREE, V, clamp, smooth, lerp, ramp } from './bahan.js';

const rad = (d) => d * Math.PI / 180;
const sudut = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function buatTokoh(scene, id, { avatar, tee, mulai = [0, 0], hadap = 0 }) {
  const a = new Actor(avatar, { tee, seed: id }); a.nama = id; scene.add(a.root);
  const jalan = [], aksi = [], pegang = [];
  const T = {
    actor: a, id,
    // pindah dari posisi sebelumnya ke (x,z) antara t0..t1; setelah sampai menghadap `deg`
    ke(t0, t1, x, z, deg, { tetap = false } = {}) { jalan.push({ t0, t1, p: [x, z], h: deg == null ? null : rad(deg), tetap }); jalan.sort((p, q) => p.t0 - q.t0); return T; },
    // wajah / klip mulai detik t
    aksi(t, clip, face = 'neutral') { aksi.push({ at: t, clip, face }); aksi.sort((p, q) => p.at - q.at); return T; },
    // tangan menuju titik: fn(t) -> {R?: Vector3, L?: Vector3, lean?, crouch?}
    tangan(t0, t1, fn, masuk = .3, keluar = .3) { pegang.push({ t0, t1, fn, masuk, keluar }); return T; },
    posisi(t) {
      let x = mulai[0], z = mulai[1], h = rad(hadap), berjalan = false, dist = 0;
      for (const j of jalan) {
        if (t <= j.t0) break;
        const dx = j.p[0] - x, dz = j.p[1] - z, L = Math.hypot(dx, dz), arah = j.tetap ? (j.h ?? h) : L > .02 ? Math.atan2(dx, dz) : h, akhir = j.h ?? arah;
        if (t < j.t1) { const k = clamp((t - j.t0) / (j.t1 - j.t0)), e = lerp(k, smooth(k), .5); berjalan = L > .25; dist += L * e;
          const masuk = ramp(t, j.t0, j.t0 + .22), keluar = ramp(t, j.t1 - .28, j.t1); h = sudut(sudut(h, arah, masuk), akhir, keluar); x += dx * e; z += dz * e; return { x, z, h, berjalan, dist }; }
        dist += L; x = j.p[0]; z = j.p[1]; h = akhir;
      }
      return { x, z, h, berjalan, dist };
    },
    update(t) {
      if (!a.avatar) return;
      const p = T.posisi(t); a.root.position.set(p.x, 0, p.z); a.root.rotation.set(0, p.h, 0); a.root.updateMatrixWorld(true);
      let seg = { at: 0, clip: 'idle', face: 'neutral' }; for (const s of aksi) if (s.at <= t) seg = s;
      let g = null, w = 0; for (const q of pegang) if (t >= q.t0 - 1e-6 && t <= q.t1) { g = q; w = Math.min(ramp(t, q.t0, q.t0 + q.masuk), q.keluar ? 1 - ramp(t, q.t1 - q.keluar, q.t1) : 1); }
      const clip = g ? (p.berjalan ? 'dorong' : 'raih') : p.berjalan ? 'walk' : seg.clip;
      const spec = { segs: [{ at: p.berjalan || g ? 0 : seg.at, clip, face: seg.face }], dist: p.berjalan ? p.dist : undefined };
      a._galat = {};
      if (!g) { a.apply(t, spec); return; }
      a.apply(t, { ...spec, coba: true }); a.root.updateMatrixWorld(true);
      const asal = { R: a.R.wr.getWorldPosition(V()), L: a.L.wr.getWorldPosition(V()) };
      const tg = g.fn(t); const ikut = { lean: (tg.lean || 0) * smooth(w), crouch: (tg.crouch || 0) * smooth(w) };
      for (const h of ['R', 'L']) if (tg[h]) ikut[h] = asal[h].clone().lerp(tg[h], smooth(w));
      a.apply(t, { ...spec, ikut });
      // galat hanya berarti saat tangan sudah sepenuhnya di sasaran
      if (w < .999) a._galat = {};
    },
  };
  return T;
}
