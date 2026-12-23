# Tally concept: context & handoff

Where the work stands, what was decided and why, and how to pick it up again.
Last updated: 2026-12-23.

## The job

A portfolio concept: the hero for **Tally**, a habit tracker you share with friends, built around streaks. The design comes from a 1440x900 Figma frame. Only the hero is built so far.

## What's here

| File | What it is |
|---|---|
| `index.html` | Markup, Tailwind theme, the scaling rules |
| `main.js` | Intro, streak, hover, click, scroll |
| `assets/` | Images, plus `tiles.js`, the map of every tile (generated, don't edit by hand) |
| `tools/` | The 3D scene and the scripts that generate the tile images |

Plain HTML, no build step. It must keep working when `index.html` is opened straight from disk. That rules out WebGL textures, CSS image masks and reading canvas pixels.

## How it behaves

- **Intro:** nav and copy rise in, then 14 tiles light up one by one. The team count ticks from 12,386 to 12,400 and Maya's card moves from day 18 to day 19.
- **Idle:** a pulse of light travels up the streak every few seconds.
- **Hover:** a tile sinks and goes peach, pink, violet. It reverses from wherever it is when the pointer leaves.
- **Click:** a streak runs outwards along that row.
- **Start a streak** replays the path. **See how it works** glides to the end of the scroll push-in.
- **Reduced motion:** the finished frame, no animation.

## How the tiles are made

1. `tools/scene.py` is the 3D field, with its settings in `final.json`. They were fitted to the original render, so it is a very close rebuild, not the original file. The groove around the peach tiles is slightly darker.
2. `job.py` renders the unlit field, the lit field, each streak step and each hovered tile. `layers.py` renders the floor and the tiles on their own, raised and pressed.
3. `compose.py` builds the field images and the streak frames. `export.py` (with `sprites.py`) builds the hover cut-outs and the light they throw.

```bash
BLENDER=/path/to/blender tools/build.sh   # full render, about 30 minutes on a CPU
tools/build.sh images                     # only rebuild the images from existing renders
```

Renders aren't committed. Delete `tools/out` and `tools/lay` after changing the scene, or the old ones are reused.

## Decisions & feedback so far

- **Hover must look like the translucent streak tiles**, never flat purple.
- **No halo** around a hovered tile, and **no cut-out looking peach tiles** in the intro. Both came from faking tiles out of one flat picture, which is why everything is now rendered.
- **Pre-rendered was chosen over live 3D.**
- **No peach base left behind on un-hover.** Whole-crop hover images contained a strip of the neighbouring tile, so moving between tiles painted it over a violet one. Rules that keep this fixed:
  - Every tile is its own cut-out, painted far rows first and each row from the outside in.
  - A sinking tile keeps its foot on the floor. Only its top moves.
  - Pressed tiles are rendered with the floor cutting them off.
  - Light is stored per tile it lands on, and fades when that tile lights up too.
- When testing hover, **test moving between neighbours**, not only one tile at a time.

## Tested

Chrome only: hover on 77 of 78 tiles (the last is a sliver at the screen edge), moves between neighbours, fast sweeps, click, replay, scroll, 390px wide, reduced motion, opened from disk. **Not tested:** Safari, Firefox, a real phone.

## Open

1. More design changes are coming. Hover was the first on the list.
2. Copy says "teams"; the product idea is "friends". Not decided.
3. Placeholders: nav links, Sign in, Start free, the Slack announcement. There is no mobile menu.
4. Sections below the hero.
