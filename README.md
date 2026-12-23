# Tally

Concept hero for a shared habit tracker. Small wins, counted together.

Plain HTML, no build step. Open `index.html` in a browser (an internet connection is needed for the CDN libraries and the font).

- **Tailwind CSS 4** (browser build) for layout and type
- **GSAP + ScrollTrigger** for the intro, the streak and the scroll push-in
- **Lenis** for smooth scrolling

## How the tiles work

The 3D render is split into an unlit field, one patch per streak tile and one glow slice per streak tile (`assets/`). GSAP fades them in along the path, then swaps in the full render so the resting frame matches the design. Everything is laid out on a 1440x900 artboard that scales around the horizon line.

Hover a tile to light it, click one to send a streak along its row, press "Start a streak" to replay the path.
