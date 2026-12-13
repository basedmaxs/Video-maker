#!/usr/bin/env bash
# Start a new video:  bash tools/new-video.sh <slug>   -> branch video/<slug> from main; then rewrite video/ and push.
set -euo pipefail
S="${1:?slug}"; [[ "$S" =~ ^[a-z0-9-]+$ ]] || { echo "slug: a-z 0-9 - only"; exit 1; }
cd "$(git rev-parse --show-toplevel)"
git switch -c "video/$S"
rm -f video/words.json video/voice.*
python3 -I -c "import json,sys;p='video/story.json';j=json.load(open(p));j['title']=sys.argv[1];j['task']='stills';json.dump(j,open(p,'w'),indent=1)" "$S"
echo "edit video/, then: git add -A video && git commit -m '$S' && git push -u origin video/$S"
