#!/bin/bash
# Rebuild every tile image in ../assets from the 3D scene.
#   BLENDER=/path/to/blender ./build.sh          render what is missing, then build the images
#   ./build.sh images                            only rebuild the images from existing renders
# Needs Blender 5.3, Python 3 with numpy and Pillow, and ffmpeg. A full render takes well over an hour on a CPU.
# Renders are kept in out/, lay/, fourth/, week/, board/, missed/ and hundred/ and skipped if present: delete them after changing the scene.
set -e
cd "$(dirname "$0")"; mkdir -p out lay web sprites
B=${BLENDER:-blender}
r() { nice -n 5 "$B" -b --factory-startup -noaudio -P "$1" -- "${@:2}" 2>&1 | grep --line-buffered -E 'RENDER|DONE|Error|Traceback' || true; }
if [ "$1" != images ]; then
  # Streak and hover states, then every tile on its own, raised and pressed.
  (r job.py full1 5; r job.py 0/3 5) & (r job.py full0 5; r job.py 1/3 5) & (r job.py streak 5; r job.py 2/3 5) & wait
  # The streak's tiles lit one at a time, for the onboarding's empty field, then the two loader films.
  r job.py alone 5
  (r intro.py fourth 0 104 2 5; r intro.py week 0 110 3 5) & (r intro.py fourth 1 104 2 5; r intro.py week 1 110 3 5) & r intro.py week 2 110 3 5 & wait
  # The scroll films of the next section.
  (r next.py missed 0 126 1 5) & (r next.py hundred 0 126 1 5) & r next.py board 0 152 1 5 & wait
  # The pictures in between, while the camera moves: quarters for the board, thirds for the missed day.
  (for s in 0.5 0.25 0.75; do r next.py board $s 45.99 1 7; done) & (for s in 0.333333 0.666667; do r next.py missed $s 79.99 1 7; done) & wait
  r layers.py floor up_0_0 up_0_1 up_1_0 up_1_1 & r layers.py dn_0_0 dn_0_1 dn_1_0 dn_1_1 & wait
fi
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
python3 compose.py web/
python3 export.py sprites/
python3 fresh.py sprites/   # after export.py: adds to its tiles.js
python3 film.py fourth web/ & python3 film.py week web/ & wait
for n in board missed hundred; do python3 nextfilm.py $n web/ & done; wait
cp web/field-lit.webp web/field-unlit.webp web/streak.webp web/intro-{fourth,week}.{mp4,webp} web/next-{board,missed,hundred}.{js,webp} sprites/{floor,tiles,spill,floor-fresh,fresh,spill-fresh}.webp sprites/tiles.js ../assets/
