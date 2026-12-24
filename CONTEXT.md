# Tally concept: context & handoff

Where the work stands, what was decided and why, and how to pick it up again.
Last updated: 2026-12-24.

## The job

A portfolio concept: the hero for **Tally**, a habit tracker you share with friends, built around streaks. The design comes from a 1440x900 Figma frame. The hero is built. It opens with the One week loader.

## What's here

| File | What it is |
|---|---|
| `index.html` | Markup, Tailwind theme, the scaling rules |
| `main.js` | Which opening plays, intro, streak, hover, click, scroll |
| `loader.js` | Plays the loader films in step with the real loading |
| `onboarding.js` | The three-step first streak |
| `next.js` | The section after the hero: its three versions, words and scroll |
| `assets/` | Images, plus `tiles.js`, the map of every tile (generated, don't edit by hand) |
| `tools/` | The 3D scene and the scripts that generate the tile images |

Plain HTML, no build step. It must keep working when `index.html` is opened straight from disk. That rules out WebGL textures, CSS image masks and reading canvas pixels.

## How it behaves

- **Openings:** One week was chosen. The others stay in the code, reachable by address: `?intro=fourth`, `first`, or `none` for the hero alone.
  - **Fourth tile** (`?intro=fourth`): the logo as four tiles. Three press as the page loads, the fourth waits for you ("Press to start day 1") and presses itself after 2.6 s. Then the camera pulls back into the hero.
  - **One week** (default): seven tiles, Monday to Sunday, press as the page loads, then the same pull back.
  - **First streak** (`?intro=first`): goes straight into the onboarding.
- **Start a streak** opens the onboarding in every version: what to keep up, with whom, press a tile. Your friend's tile lights next to yours, and Maya's card in the hero becomes yours. Back, Skip and Escape work throughout.
- **Intro:** nav and copy rise in, then 14 tiles light up one by one. The team count ticks from 12,386 to 12,400 and Maya's card moves from day 18 to day 19.
- **Idle:** a pulse of light travels up the streak every few seconds.
- **Hover:** a tile sinks and goes peach, pink, violet. It reverses from wherever it is when the pointer leaves.
- **Click:** a streak runs outwards along that row.
- **See how it works** glides to the first words of the next section.
- **Next section:** being compared, nothing is chosen yet. One shot that starts on the hero's own frame, so there is no seam. The switch at the bottom changes version, or use `?next=`. `&clean` hides it, `?intro=none` skips the loader.
  - **The board** (`board`, default): the camera rises until the tiles are a week, one row per friend. Everyone has checked in on Thursday but you. Press the tile and the week fills up.
  - **The missed day** (`missed`): the streak runs to day 30, evening falls and tile 31 is still up. Jo sends a message. Press it and the light comes back.
  - **Day 1 to 100** (`hundred`): one tile, then the days stack up, with a note from a friend at 7, 30 and 100. The friends' own stacks appear at the end.
  - `createFilm` in `next.js` decodes the pictures ahead of the scroll with `VideoDecoder` and draws them on a canvas. Don't go back to jumping inside a `<video>`: that takes longer than one screen refresh and the camera stutters. `VideoDecoder` needs https, localhost or a file opened from disk; elsewhere, and in browsers without it, the still picture shows.
  - The film sticks to the page's scroll. Lenis already smooths it, a second smoothing makes the picture trail behind the words.
  - Where you press a tile, the film waits. Scroll on and it presses itself. Scroll back and it comes up again.
  - `SECTIONS` in `next.js` holds the words, the timing and the positions. Positions are on the 1440x900 artboard.
- **Reduced motion:** the finished frame, no loader, and a still picture with its words for the next section. The same still shows if its film can't load. The onboarding still works, without animation.

## How the tiles are made

1. `tools/scene.py` is the 3D field, with its settings in `final.json`. They were fitted to the original render, so it is a very close rebuild, not the original file. The groove around the peach tiles is slightly darker.
2. `job.py` renders the unlit field, the lit field, each streak step and each hovered tile. `layers.py` renders the floor and the tiles on their own, raised and pressed.
3. `compose.py` builds the field images and the streak frames. `export.py` (with `sprites.py`) builds the hover cut-outs and the light they throw.
4. `fresh.py` adds the empty field used by the onboarding.
5. `intro.py` renders the loader films with the same scene, `film.py` puts them together. The last frame of each film is the hero, so the page can take over without a jump. If you change the scene, render them again.

6. `next.py` renders the films of the next section, `nextfilm.py` puts them together. While the camera moves there are four pictures per frame (board) or three (missed), otherwise a slow scroll shows steps. `hundred` still has one: render its in-between pictures if it is chosen. Each film is saved as `assets/next-*.js`, its H.264 pictures one by one, with a complete one every six.

```bash
BLENDER=/path/to/blender tools/build.sh   # full render, well over an hour on a CPU
tools/build.sh images                     # only rebuild the images from existing renders
```

Renders aren't committed. Delete `out`, `lay`, `fourth`, `week`, `board`, `missed` and `hundred` in `tools/` after changing the scene, or the old ones are reused.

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

Chrome only: hover on 77 of 78 tiles (the last is a sliver at the screen edge), moves between neighbours, fast sweeps, click, replay, scroll, 390px wide, reduced motion, opened from disk.

Openings, also Chrome only: both loaders at 390, 1440 and (One week) 1920 wide, pressing by click and Enter, leaving with Escape, a slow connection, a missing film, reduced motion. The onboarding with a friend, alone and with your own habit, on desktop and at 390.

Next section, also Chrome only: all three versions at 390 and 1440 wide, slow, normal and very fast scrolling both ways, pressing by click and Enter, scrolling past the press, a missing film, reduced motion. A very fast flick can still skip a few pictures.

**Not tested:** Safari, Firefox, a real phone.

Known: on the empty field, pressing a tile next to where the streak runs doesn't tint those neighbours violet. It would need another render.

## Open

1. More design changes are coming. Hover was the first on the list.
2. The hero says "teams", the onboarding and the next section say "friends". Not decided.
3. Placeholders: nav links, Sign in, Start free, the Slack announcement. There is no mobile menu.
4. Pick a version of the next section, then remove the switch and the other two. The sections after it.
