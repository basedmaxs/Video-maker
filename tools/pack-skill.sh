#!/usr/bin/env bash
# Build the skill file to hand to the user:  bash tools/pack-skill.sh  ->  out/video-maker.skill
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p out
python3 -I - <<'PY'
import zipfile
with zipfile.ZipFile("out/video-maker.skill", "w", zipfile.ZIP_DEFLATED) as z:
    z.write(".claude/skills/video-maker/SKILL.md", "video-maker/SKILL.md")
    z.write("docs/story.md", "video-maker/references/story.md")
    z.write("docs/aksi-baru.md", "video-maker/references/aksi-baru.md")
print("out/video-maker.skill")
PY
