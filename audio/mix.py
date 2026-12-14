"""One command for the whole soundtrack:  python3 audio/mix.py [video]
voice (gain only) + generated score (ducked under words) + synthesized effects -> out/mix_final.wav at -14 LUFS.
Reads video/story.json: "seed", "sections": [{"a": 0, "mood": "misteri"}], "sfx": [{"t": 1.2, "sfx": "whoosh", "level": -12, "pan": 0, "dur": null}],
"music_level": -14 (levels are LU relative to the voice). Length = sum of the shot durations."""
import glob, json, os, re, subprocess, sys
import numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ns, dbg, pan, place, integrated, momentary_max, true_peak, fades, write_wav, st, hp
from synth import synth, BEDS
from score import score

V = sys.argv[1] if len(sys.argv) > 1 else "video"
plan = json.load(open(f"{V}/story.json", encoding="utf-8"))
voice_file = next((f"{V}/{f}" for f in ("voice.wav", "voice.mp3", "voice.m4a") if os.path.exists(f"{V}/{f}")), None)
total = sum(round(sh["dur"] * 30) for sh in plan["shots"]) / 30
os.makedirs("out", exist_ok=True)
N = ns(total)
v = np.zeros((2, N))
if voice_file:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", voice_file, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    voice = np.frombuffer(raw, "<f4").reshape(-1, 2).T.astype(float)
    v[:, : min(N, voice.shape[1])] = voice[:, :N]
    v *= dbg(-16 - integrated(v))
v_ref = -16.0

# duck envelope from the word timings: -5 dB while a word is spoken
duck = np.ones(N)
if os.path.exists(f"{V}/words.json"):
    for w in json.load(open(f"{V}/words.json", encoding="utf-8")):
        duck[ns(max(0, w["s"] - 0.08)): ns(min(total, w["e"] + 0.12))] = dbg(-5)
    duck = ndimage.uniform_filter1d(duck, ns(0.18))

music = score(plan.get("sections") or [{"a": 0, "mood": "tenang"}], total, plan.get("seed", 1))[:, :N]
music *= dbg(v_ref + plan.get("music_level", -14) - integrated(music)) * duck[None, :]

fx = np.zeros((2, N))
for i, c in enumerate(x for x in plan.get("sfx", []) if x["t"] < total):
    bed = c["sfx"] in BEDS and (c.get("kind") == "bed" or c["sfx"] not in ("sizzle",))
    d = c.get("dur") or (total - c["t"] if bed else None)
    x = st(synth(c["sfx"], d, plan.get("seed", 1) * 100 + i))
    if bed:
        x = fades(x, 0.5, 0.6)
    if c.get("pan"):
        x = pan(x.mean(0), c["pan"])
    level = v_ref + c.get("level", -24 if bed else -10)
    pad_x = np.pad(x, ((0, 0), (0, max(0, ns(0.4) - x.shape[1]))))
    x = x * dbg(level - (integrated(x) if bed else momentary_max(pad_x)))
    place(fx, x, c["t"])
fx = hp(fx, 25, 2)


def limit(x, ceil_db=-2.3):
    """4x-free look-ahead limiter: gain from the peak envelope, smoothed both ways"""
    peak = np.abs(x).max(0)
    need = np.minimum(1.0, dbg(ceil_db) / (peak + 1e-12))
    g = ndimage.minimum_filter1d(need, ns(0.006))
    g = ndimage.uniform_filter1d(g, ns(0.004))
    return x * np.minimum(g, need)[None, :]


mix = v + music + fx
G = -14 - integrated(mix)
for _ in range(6):
    y = limit(mix * dbg(G))
    L = integrated(y)
    if abs(L + 14) < 0.1:
        break
    G += -14 - L
y = fades(y, 0.0, 0.05)
write_wav("out/mix_final.wav", y)
print(f"mix_final.wav: {total:.2f} s, {integrated(y):.2f} LUFS, true peak {true_peak(y):.2f} dBTP, {len(plan.get('sfx', []))} effects (all synthesized)")
