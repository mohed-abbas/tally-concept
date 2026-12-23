# Tally

Concept hero for a shared habit tracker. Small wins, counted together.

Plain HTML, no build step. Open `index.html` in a browser (an internet connection is needed for the CDN libraries and the font).

- **Tailwind CSS 4** (browser build) for layout and type
- **GSAP + ScrollTrigger** for the intro, the streak and the scroll push-in
- **Lenis** for smooth scrolling

## How the tiles work

The field is one 3D scene (Blender, Cycles) rendered in every state it can be in: unlit, each step of the streak, and each tile pressed on its own. `assets/tiles.js` maps the frames, and each frame only stores what changed since the one before, including the light a tile throws on its neighbours. GSAP plays a tile by fading its frames in, in order.

Everything sits on a 1440x900 artboard that scales around the horizon line.

Hover a tile to press it, click one to send a streak along its row, press "Start a streak" to replay the path.
