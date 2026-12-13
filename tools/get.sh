#!/usr/bin/env bash
# Download a result (public repo, no token):  bash tools/get.sh <videos|work|inbox> <file name>
set -euo pipefail
mkdir -p out; curl -fL --retry 3 -o "out/${2:?file}" "https://github.com/${REPO:-basedmaxs/video-maker}/releases/download/${1:?release}/$2"
