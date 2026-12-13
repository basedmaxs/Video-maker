#!/usr/bin/env python3
"""Word times for a voiceover -> <out>/words.json [{"w", "s", "e"}] using the script's own spelling.

  python3 tools/timing.py voice.mp3 script.txt --out DIR [--lang id]

With faster-whisper installed the voice is transcribed and the script words are matched to what was heard.
Without it the script is spread over the voice by syllable count between silences (an estimate, check by ear).
Prints "source=whisper" or "source=estimate".
"""
import argparse, difflib, json, os, re, subprocess


def norm(w):
    return re.sub(r"[^0-9a-z]", "", w.lower())


def syllables(w):
    return max(1, len(re.findall(r"[aeiouAEIOU]", w)))


def speech_spans(path):
    """[(start, end)] of speech, from ffmpeg's silence detector"""
    log = subprocess.run(["ffmpeg", "-i", path, "-af", "silencedetect=noise=-35dB:d=0.18", "-f", "null", "-"], capture_output=True, text=True).stderr
    h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", log).groups()
    total = int(h) * 3600 + int(m) * 60 + float(s)
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    spans, at = [], 0.0
    for i, a in enumerate(starts):
        if a - at > 0.05:
            spans.append((at, a))
        at = ends[i] if i < len(ends) else total
    if total - at > 0.05:
        spans.append((at, total))
    return spans or [(0.0, total)]


def estimate(words, spans):
    """give each word a share of the spoken time by syllables, skipping the silences"""
    voiced = sum(b - a for a, b in spans)
    weight = sum(syllables(w) for w in words)

    def at(x, end):
        for a, b in spans:
            if x < b - a or (end and x <= b - a):
                return a + x
            x -= b - a
        return spans[-1][1]

    out, done = [], 0
    for w in words:
        a = voiced * done / weight
        done += syllables(w)
        out.append({"w": w, "s": round(at(a, False), 3), "e": round(at(voiced * done / weight, True), 3)})
    return out


def whisper(path, words, lang, model):
    from faster_whisper import WhisperModel
    m = WhisperModel(model, compute_type="int8")
    segs, _ = m.transcribe(path, language=lang, word_timestamps=True, initial_prompt=" ".join(words)[:800])
    heard = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words if w.word.strip()]
    times = [None] * len(words)
    for a, b, n in difflib.SequenceMatcher(a=[norm(w) for w in words], b=[norm(h[0]) for h in heard], autojunk=False).get_matching_blocks():
        for k in range(n):
            times[a + k] = [heard[b + k][1], heard[b + k][2]]
    i = 0
    while i < len(words):  # fill the words Whisper heard differently, by syllables between their neighbours
        if times[i]:
            i += 1
            continue
        j = i
        while j < len(words) and not times[j]:
            j += 1
        lo = times[i - 1][1] if i else (heard[0][1] if heard else 0.0)
        hi = times[j][0] if j < len(words) else (heard[-1][2] if heard else lo + 0.3 * (j - i))
        hi = max(hi, lo + 0.08 * (j - i))
        total, done = sum(syllables(w) for w in words[i:j]), 0
        for k in range(i, j):
            s = lo + (hi - lo) * done / total
            done += syllables(words[k])
            times[k] = [s, lo + (hi - lo) * done / total]
        i = j
    matched = sum(1 for w, t in zip(words, times) if t)
    return [{"w": w, "s": round(t[0], 3), "e": round(max(t[1], t[0] + 0.08), 3)} for w, t in zip(words, times)], matched, len(heard)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("voice")
    p.add_argument("script")
    p.add_argument("--out", default="out/timing")
    p.add_argument("--lang", default="id")
    p.add_argument("--model", default="small")
    a = p.parse_args()
    words = [w for w in open(a.script, encoding="utf-8").read().split() if norm(w)]
    try:
        out, _, heard = whisper(a.voice, words, a.lang, a.model)
        if heard < len(words) * 0.5:
            raise RuntimeError(f"Whisper heard only {heard} words for a {len(words)}-word script")
        source = "whisper"
    except Exception as e:
        print(f"whisper not used: {e}")
        out, source = estimate(words, speech_spans(a.voice)), "estimate"
    os.makedirs(a.out, exist_ok=True)
    json.dump(out, open(f"{a.out}/words.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"source={source}\n{len(out)} words, last ends at {out[-1]['e']} s -> {a.out}/words.json")


if __name__ == "__main__":
    main()
