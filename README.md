# Tally

Concept hero for a shared habit tracker. Small wins, counted together.

Plain HTML, no build step. Open `index.html` in a browser (an internet connection is needed for the CDN libraries and the font).

- **Tailwind CSS 4** (browser build) for layout and type
- **GSAP + ScrollTrigger** for the intro, the streak and the scroll push-in
- **Lenis** for smooth scrolling

## How the tiles work

Everything comes from one 3D scene (Blender, Cycles), on a 1440x900 artboard that scales around the horizon line.

- **Streak:** the frames of each tile pressing down, in order. Each frame only stores what changed since the one before. GSAP fades them in.
- **Hover and click:** every tile is its own cut-out, raised and pressed, painted back to front on a canvas. A sinking tile uncovers whatever is behind it at that moment. The light it throws is stored per tile it lands on.

`assets/tiles.js` maps all of it. Hover a tile to press it, click one to send a streak along its row, press "Start a streak" to replay the path.

The scene and its scripts are in `tools/`. Decisions and open points are in `CONTEXT.md`.
