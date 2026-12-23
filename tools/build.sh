#!/bin/bash
# Rebuild every tile image in ../assets from the 3D scene.
#   BLENDER=/path/to/blender ./build.sh          render what is missing, then build the images
#   ./build.sh images                            only rebuild the images from existing renders
# Needs Blender 5.3, Python 3 with numpy and Pillow. A full render takes about 30 minutes on a CPU.
# Renders are kept in out/ and lay/ and skipped if present: delete them after changing the scene.
set -e
cd "$(dirname "$0")"; mkdir -p out lay web sprites
B=${BLENDER:-blender}
r() { nice -n 5 "$B" -b --factory-startup -noaudio -P "$1" -- "${@:2}" 2>&1 | grep --line-buffered -E 'RENDER|DONE|Error|Traceback' || true; }
if [ "$1" != images ]; then
  # Streak and hover states, then every tile on its own, raised and pressed.
  (r job.py full1 5; r job.py 0/3 5) & (r job.py full0 5; r job.py 1/3 5) & (r job.py streak 5; r job.py 2/3 5) & wait
  r layers.py floor up_0_0 up_0_1 up_1_0 up_1_1 & r layers.py dn_0_0 dn_0_1 dn_1_0 dn_1_1 & wait
fi
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
python3 compose.py web/
python3 export.py sprites/
cp web/field-lit.webp web/field-unlit.webp web/streak.webp sprites/{floor,tiles,spill}.webp sprites/tiles.js ../assets/
