#!/usr/bin/env bash
# Everything the character artist needs, from official places, nothing that is there already is touched or removed.
#   Blender 5.2 LTS as a Python module: PyPI "bpy", published by the Blender Foundation.
#   The data of MakeHuman (CC0): github.com/makehumancommunity/mpfb2, only its data and its licences.
# Another place than /opt/blender: PLACE=/somewhere bash setup.sh
set -euo pipefail
PLACE="${PLACE:-/opt/blender}"; BPY=5.2.6; PYTHON=3.13
mkdir -p "$PLACE"

if "$PLACE/env/bin/python" -c "import bpy" 2>/dev/null; then echo "Blender: there already"; else
  if command -v uv >/dev/null; then
    [ -d "$PLACE/env" ] || uv venv -q --python "$PYTHON" "$PLACE/env"
    uv pip install -q --python "$PLACE/env/bin/python" "bpy==$BPY" numpy pillow
  else
    [ -d "$PLACE/env" ] || "python$PYTHON" -m venv "$PLACE/env"
    "$PLACE/env/bin/python" -m pip install -q "bpy==$BPY" numpy pillow
  fi
fi
"$PLACE/env/bin/python" -c "import bpy; print('Blender', bpy.app.version_string)"

if [ -f "$PLACE/mpfb/src/mpfb/data/3dobjs/base.obj" ]; then echo "Human base: there already"; else
  GIT_LFS_SKIP_SMUDGE=1 git clone -q --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/mpfb2 "$PLACE/mpfb"
  git -C "$PLACE/mpfb" sparse-checkout set src/mpfb/data
fi
head -1 "$PLACE/mpfb/LICENSE.ASSETS.md"
command -v ffmpeg >/dev/null && ffmpeg -version | head -1 | cut -c1-40 || echo "ffmpeg is missing: needed for the film only"
