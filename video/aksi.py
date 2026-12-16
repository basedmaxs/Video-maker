"""Aksi dan benda baru khusus video ini (contoh): tendang, tong."""
import math
import props

ALIAS = {"piring": "panci"}          # "piring" digambar seperti panci


def tendang(c, a, b):
    """tokoh menendang benda kecil atau besar: berjalan ke sisinya, menendang, benda melayang melengkung sambil berputar"""
    t = b["at"]
    tg = c.resolve(b["to"], t, a["who"])
    p = tg["prop"]
    if p is None or p["anchor"]:
        raise SystemExit(f"aksi 'tendang': '{b['to']}' harus benda dari \"props\"")
    ta = c.approach(a, t, tg, 0.7)
    tg = c.resolve(b["to"], ta, a["who"])
    dx, dz = float(b.get("dx", 1.0)), float(b.get("dz", 0.0))
    c.look(a, ta, tg)
    c.beat(a, ta, body="condong", pose="silang")
    hit = ta + 0.35
    x, y, z, _, _ = props.prop_state(p, hit)
    p["segs"].append(dict(t0=hit, t1=hit + 0.8, frm=(x, y, z), to=(x + dx, 0.0, z + dz), arc=0.9, spin=720.0))
    c.beat(a, hit + 0.5, body="none", pose=a.get("pose", "santai"))
    c.mark(ta, "frame", (x + dx / 2, 0.5, z), max(3.4, (abs(dx) + 1.6) * 1.78))
    c.busy(a, t, hit + 0.7)


AKSI = {"tendang": tendang}


def build_tong(x, y, z, s, ry):
    import sets
    return sets.barrel(x, z, s * 1.3)


BENDA = {"tong": dict(top=1.17, r=0.5, hw=0.5, hd=0.5, seat=True, build=build_tong)}
