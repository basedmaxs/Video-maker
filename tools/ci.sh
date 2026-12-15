#!/usr/bin/env bash
# The pipeline behind .github/workflows/video.yml (also runs on any machine):
#   bash tools/ci.sh prep            time the words (if needed) and mix the sound
#   bash tools/ci.sh stills          contact sheet of the chosen frames -> out/
#   bash tools/ci.sh render a b i    frames a..b -> out/chunks/chunk_i.mp4
#   bash tools/ci.sh stitch          chunks + sound -> out/<slug>.mp4 + QA sheet
set -euo pipefail
cd "$(dirname "$0")/.."
q() { python3 -I -c "$1" "${@:2}"; }
get() { q "import json,sys;v=json.load(open('video/story.json')).get(sys.argv[1]);print(sys.argv[2] if v is None else v)" "$1" "${2:-}"; }
TOTAL="$(q "import json;j=json.load(open('video/story.json'));print(sum(int(s['dur']*j.get('fps',30)+0.5) for s in j['shots']))")"
PY="${PY:-python3}"                      # python that has bpy
TIMING_PY="${TIMING_PY:-python3}"        # python that has faster-whisper
SLUG="$(q "import re,json,unicodedata;t=json.load(open('video/story.json')).get('title','video');t=unicodedata.normalize('NFKD',t).encode('ascii','ignore').decode().lower();print(re.sub(r'[^a-z0-9]+','-',t).strip('-')[:60] or 'video')")"
VOICE="$(ls video/voice.wav video/voice.mp3 video/voice.m4a 2>/dev/null | head -n1 || true)"
mkdir -p out
case "${1:?command}" in
info) echo "total=$TOTAL"; echo "slug=$SLUG" ;;
prep)
  TASK="$(get task stills)"
  if [ -n "$VOICE" ] && [ ! -s video/words.json ]; then
    [ -s video/script.txt ] || { echo "::error::video/script.txt missing"; exit 1; }
    "$TIMING_PY" tools/timing.py "$VOICE" video/script.txt --out out/timing --lang "$(get lang id)" | tee out/timing.log
    grep -q '^source=whisper' out/timing.log || [ "$(get allow_estimate False)" = True ] || { echo "::error::Whisper did not run, word times would only be estimates (allow_estimate: true accepts them)"; exit 1; }
    cp out/timing/words.json video/words.json
  fi
  [ "$TASK" = timing ] || python3 blender/stage.py   # camera, continuity and transitions: stop here instead of in 20 render jobs
  case "$TASK" in
    timing) [ -n "$VOICE" ] || { echo "::error::timing needs a voice file"; exit 1; } ;;
    stills) ;;
    trial|full)
      [ -n "$VOICE" ] || { echo "::error::no voice: add video/voice.mp3, or upload it to the release 'inbox' and set voice_asset"; exit 1; }
      DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VOICE")
      q "import sys;d,t=float(sys.argv[1]),int(sys.argv[2])/30;sys.exit(0 if -0.5<=t-d<=2.5 else 1)" "$DUR" "$TOTAL" || { echo "::error::voice is ${DUR}s but the shots add up to $TOTAL frames: make sum(dur) about voice + 1 s"; exit 1; }
      python3 audio/mix.py video ;;
    *) echo "::error::task must be timing, stills, trial or full"; exit 1 ;;
  esac ;;
stills)
  rm -rf out/stills; "$PY" blender/render.py stills "$(get stills '')"
  q "
import glob,sys
from PIL import Image,ImageDraw
f=sorted(glob.glob('out/stills/*.jpg'));n=min(4,len(f));s=Image.new('RGB',(n*360,((len(f)+n-1)//n)*640))
for i,p in enumerate(f):
    im=Image.open(p).resize((360,640));ImageDraw.Draw(im).text((8,8),p.split('/')[-1][:-4],fill='yellow');s.paste(im,((i%n)*360,(i//n)*640))
s.save(sys.argv[1],quality=90)" "out/${SLUG}_stills.jpg" ;;
render)
  A="$2"; B="$3"; I=$(printf %03d "$4"); mkdir -p out/chunks
  "$PY" blender/render.py frames "$A-$B"
  ffmpeg -v error -y -framerate 30 -start_number "$A" -i out/frames/f%05d.jpg -frames:v $((B - A + 1)) -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -an "out/chunks/chunk_$I.mp4" ;;
stitch)
  [ "$(get task)" = trial ] && TOTAL=$((TOTAL < 60 ? TOTAL : 60))
  for f in out/chunks/chunk_*.mp4; do echo "file '$PWD/$f'"; done > out/list.txt
  F="out/$SLUG.mp4"
  ffmpeg -v error -y -f concat -safe 0 -i out/list.txt -i out/mix_final.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$F"
  N=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$F")
  echo "frames: $N expected: $TOTAL" | tee "out/${SLUG}_qa.txt"; [ "$N" = "$TOTAL" ]
  ffmpeg -v error -y -i "$F" -vf "fps=2,scale=180:-1,tile=10x$(( (N + 149) / 150 ))" -frames:v 1 "out/${SLUG}_qa.jpg" ;;
*) echo "unknown command"; exit 2 ;;
esac
