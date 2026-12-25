#!/usr/bin/env python3
"""Pemeriksa otomatis semua benda (props) di mesin: bangun tiap benda di browser, ukur, tandai yang janggal.
  python3 props_check.py [--json hasil.json] [--only nama1,nama2] [--quiet]
Tanda: GALAT (gagal dibangun) · KOSONG · NAN · TERKUBUR (alas di bawah y=0) · MELAYANG (alas di atas y=0) ·
       GESER (pusat jauh dari titik asal) · UKURAN (terlalu besar/kecil) · UV (bahan bertekstur tanpa UV) · WARNA (vertexColors tanpa atribut warna -> hitam) · BERAT (segitiga banyak)
Keluar dengan kode 1 bila ada masalah. Daftar pengecualian yang sah (benda di udara) ada di AIR di bawah."""
import sys, os, json, tempfile, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render import serve, ARGS
from playwright.sync_api import sync_playwright

AIR = {'cloudProp', 'balloon', 'helicopter', 'gull', 'fireflies', 'bird', 'rocket', 'moneyPile', 'coin', 'heart', 'arrow3d', 'megaphone', 'magnifier', 'envelope', 'paper', 'papers', 'paperclip', 'phone', 'bigphone', 'frame', 'clockWall', 'led', 'sign', 'banner', 'billboard', 'curtain', 'window', 'lamp', 'vent', 'outlet', 'whiteboard', 'tv', 'packet', 'waves', 'cable', 'shelf', 'hole', 'sea', 'tufts', 'fish', 'duck', 'snail', 'mouse', 'key', 'trophy', 'gift', 'led', 'stairs', 'ladder'}

# bendera yang disengaja (benda memang menancap di air/tanah, sangat besar, atau memanjang dari titik asal)
EXPECT = {'bbq': ['MELAYANG'], 'hill': 'TERKUBUR', 'pier': 'TERKUBUR', 'beach': 'TERKUBUR', 'dock': 'TERKUBUR,GESER', 'sea': 'UKURAN', 'road': 'UKURAN', 'fence2': 'GESER', 'mountain': 'TERKUBUR'}

JS = r"""
async (only) => {
  const W = await import('/engine/world.js'); const T = (await import('/engine/mat.js')).THREE; const P = W.PROPS; const out = [];
  const mods = { nature: 'props_nature.js', city: 'props_city.js', misc: 'props_misc.js', indoor: 'props_indoor.js', sim: 'props_sim.js', kit: 'ps2assets.js' }, seen = {}, dups = [];
  for (const [mn, f] of Object.entries(mods)) { const m = await import('/engine/' + f); const tab = m.NATURE || m.CITY || m.MISC || m.INDOOR || m.SIM || m.KIT; for (const k of Object.keys(tab)) { if (seen[k]) dups.push(k + ' (' + seen[k] + ' & ' + mn + ')'); seen[k] = mn; } }
  const box = (g) => { g.updateMatrixWorld(true); const b = new T.Box3(); g.traverse((c) => { if (c.isMesh) { c.geometry.computeBoundingBox(); const bb = c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld); if (isFinite(bb.min.x + bb.max.x)) b.union(bb); } }); return b; };
  const names = only && only.length ? only : Object.keys(P);
  for (const k of names) {
    const r = { name: k, flags: [] };
    try {
      const g = P[k]({ seed: 1 }); g.updateMatrixWorld(true);
      if (g.userData.update) { try { g.userData.update(0, g); g.userData.update(3.7, g); } catch (e) { r.flags.push('GALAT update: ' + e.message); } }
      g.traverse((c) => { if (c.userData && c.userData.update && c !== g) { try { c.userData.update(1.3, c); } catch (e) { r.flags.push('GALAT update: ' + e.message); } } });
      g.updateMatrixWorld(true);
      let meshes = 0, tris = 0, bad = 0, noUV = 0, noCol = 0; const b = new T.Box3();
      g.traverse((c) => {
        if (c.isMesh || c.isInstancedMesh) { meshes++; const geo = c.geometry, pos = geo.attributes.position; if (!pos || !pos.count) return; tris += (geo.index ? geo.index.count : pos.count) / 3;
          for (let i = 0; i < Math.min(pos.count, 4000); i++) if (!isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i))) { bad++; break; }
          const m = [].concat(c.material || []); for (const mt of m) { if (mt.map && !geo.attributes.uv) noUV++; if (mt.vertexColors && !geo.attributes.color) noCol++; }
          geo.computeBoundingBox(); const bb = geo.boundingBox.clone().applyMatrix4(c.matrixWorld); if (isFinite(bb.min.x + bb.max.x)) b.union(bb); }
        else if (c.isSprite) { meshes++; }
      });
      if (!meshes) r.flags.push('KOSONG'); else {
        const s = b.getSize(new T.Vector3()), ct = b.getCenter(new T.Vector3());
        r.min = [b.min.x, b.min.y, b.min.z].map((v) => +v.toFixed(2)); r.size = [s.x, s.y, s.z].map((v) => +v.toFixed(2)); r.center = [ct.x, ct.y, ct.z].map((v) => +v.toFixed(2)); r.tris = Math.round(tris);
        const mx = Math.max(s.x, s.y, s.z);
        if (bad) r.flags.push('NAN'); if (noUV) r.flags.push('UV'); if (noCol) r.flags.push('WARNA');
        if (b.min.y < -Math.max(.15, .35 * s.y)) r.flags.push('TERKUBUR ' + b.min.y.toFixed(2));
        if (b.min.y > 0.12 * Math.max(1, mx * .2)) r.flags.push('MELAYANG ' + b.min.y.toFixed(2));
        if (Math.hypot(ct.x, ct.z) > Math.max(.8, .45 * Math.max(s.x, s.z))) r.flags.push('GESER ' + ct.x.toFixed(1) + ',' + ct.z.toFixed(1));
        if (mx > 60 || mx < .04) r.flags.push('UKURAN ' + mx.toFixed(2));
        try { const g2 = P[k]({ seed: 1, s: 2 }), b2 = box(g2), s2 = b2.getSize(new T.Vector3()), m2 = Math.max(s2.x, s2.y, s2.z), eff = (m2 / mx) * (W.NO_SCALE.includes(k) ? 1 : 2); if (eff > 3.2 && !k.startsWith('sea')) r.flags.push('S-GANDA x' + eff.toFixed(1)); } catch (e) { } if (tris > 40000) r.flags.push('BERAT ' + Math.round(tris));
      }
    } catch (e) { r.flags.push('GALAT ' + e.message); }
    out.push(r);
  }
  out.push({ name: '(duplikat nama)', flags: dups.map((d) => 'DUPLIKAT ' + d) }); return out;
}
"""

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--json'); ap.add_argument('--only'); ap.add_argument('--quiet', action='store_true'); a = ap.parse_args()
    tmp = tempfile.mkdtemp(); open(os.path.join(tmp, 'story.js'), 'w').write("export default { worlds: { a: (W) => { W.setSky('day'); } }, shots: [{ set: 'a', dur: 1 }] };")
    open(os.path.join(tmp, 'words.json'), 'w').write(json.dumps({'words': [], 'duration': 1}))
    srv, port = serve(tmp)
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS); pg = b.new_page(viewport={'width': 270, 'height': 480}); logs = []
        pg.on('pageerror', lambda e: logs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{port}/engine/index.html?w=270&story=/proj/story.js&words=/proj/words.json')
        try: pg.wait_for_function('window.api && (window.api.ready || window.api.err)', timeout=60000)
        except Exception: print('\n'.join(logs)); raise
        res = pg.evaluate(JS, a.only.split(',') if a.only else None); b.close()
    srv.shutdown()
    for r in res:
        if r['name'] in AIR: r['flags'] = [f for f in r['flags'] if not f.startswith(('MELAYANG', 'TERKUBUR', 'GESER'))]
    for r in res:
        ex = EXPECT.get(r['name'], '').split(',')
        r['flags'] = [f for f in r['flags'] if not f.split(' ')[0] in ex]
    if a.json: json.dump(res, open(a.json, 'w'), indent=1)
    bad = [r for r in res if r['flags']]
    for r in bad: print(f"{r['name']:<14} {' | '.join(r['flags'])}   ukuran={r.get('size')}")
    if not a.quiet: print(f"\n{len(res)} benda diperiksa, {len(bad)} bermasalah.")
    return 1 if bad else 0

if __name__ == '__main__': sys.exit(main())
