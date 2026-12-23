// Streak tiles from the nearest to the horizon.
// t = lit tile patch, g = glow slice, both [x, y, w, h] on the 1440x900 artboard.
const STREAK = [{"t":[96,766,348,134],"g":[122,770,322,130]},{"t":[156,682,320,206],"g":[174,692,296,194]},{"t":[356,682,278,206],"g":[348,678,294,214]},{"t":[530,682,294,206],"g":[528,686,296,206]},{"t":[548,616,264,174],"g":[550,620,266,168]},{"t":[564,562,238,152],"g":[562,560,238,152]},{"t":[708,562,238,154],"g":[712,558,234,160]},{"t":[848,566,248,150],"g":[854,566,242,152]},{"t":[838,516,222,136],"g":[834,522,230,128]},{"t":[828,480,198,120],"g":[824,476,206,122]},{"t":[946,480,208,120],"g":[950,484,208,120]},{"t":[930,454,166,102],"g":[926,444,192,112]},{"t":[1038,454,194,102],"g":[1044,448,182,112]},{"t":[1018,454,176,56],"g":[1016,430,176,88]}];

// Tile grid, measured from the render. Per row: top edge, then spacing = a * y + b
// (2x pixels). Columns converge on x = 720.
const ROWS = [
  [454.5, 0.1162, 96.7746], [484.5, 0.1736, 46.863], [519.5, 0.1871, 36.5715], [560.5, 0.1781, 51.4357],
  [609.5, 0.215, 11.8917], [667.5, 0.2269, -4.1706], [739.5, 0.2263, 0.6089], [830.5, 0.2208, 12.3416], [935],
];
const LIT = ['7,-3', '6,-3', '6,-2', '6,-1', '5,-1', '4,-1', '4,0', '4,1', '3,1', '2,1', '2,2', '1,2', '1,3', '0,3'];
// Lit tile sprites for the hover, one set per row, drawn at column 0 and sheared into place:
// "p" has a peach tile behind it, "l" a lit one, "h" is the light it spills. [x, y, w, h]
const SPRITES = {"0h": [687, 439, 228, 74], "0p": [737, 453, 125, 46], "1h": [684, 467, 251, 85], "1p": [738, 483, 138, 54], "2h": [680, 499, 275, 100], "2l": [739, 518, 150, 63], "2p": [739, 518, 150, 63], "3h": [677, 536, 300, 120], "3l": [741, 559, 164, 75], "3p": [741, 559, 164, 75], "4h": [671, 580, 340, 142], "4p": [743, 608, 184, 88], "5h": [665, 631, 381, 176], "5l": [745, 666, 207, 109], "5p": [745, 666, 207, 109], "6h": [658, 694, 430, 206], "6p": [748, 737, 237, 139], "7h": [658, 778, 431, 122], "7l": [752, 828, 241, 72], "7p": [752, 828, 241, 72]};
// How far down its cell a pressed tile starts, per row.
const PRESSED = [0.47, 0.43, 0.385, 0.36, 0.32, 0.29, 0.25, 0.235];
const TEAMS = 12400;
const DAY = 19;

const $ = (s) => document.querySelector(s);
const reveal = () => document.documentElement.classList.add('ready');

/* ---------- Build the scene ---------- */
const pct = ([x, y, w, h]) =>
  `left:${(x / 14.4).toFixed(4)}%;top:${(y / 9).toFixed(4)}%;width:${(w / 14.4).toFixed(4)}%;height:${(h / 9).toFixed(4)}%`;

function layer(kind, box, i) {
  const img = new Image();
  img.alt = '';
  img.style.cssText = pct(box);
  img.src = `assets/${kind}-${String(i + 1).padStart(2, '0')}.webp`;
  return img;
}
const patches = STREAK.map((s, i) => layer('tile', s.t, i));
const glows = STREAK.map((s, i) => layer('glow', s.g, i));
$('#patches').append(...patches);
$('#glows').append(...glows);

// Invisible tile shapes that take the pointer, each with a lit tile waiting on top.
const cells = [];
const svg = (tag, attrs) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
};
const isLit = (r, c) => LIT.includes(`${r},${c}`);

// Rounded tile outline in cell units (u across, v down), projected onto the artboard.
function outline(r, c, { u = 0.495, v, ru = 0.44, rv = 0.5, power = 2.6 }) {
  const [top, a, b] = ROWS[r];
  const height = ROWS[r + 1][0] - top;
  const round = (n) => Math.sign(n) * Math.abs(n) ** (2 / power);
  const pts = [];
  for (let k = 0; k < 64; k++) {
    const t = (k / 64) * Math.PI * 2;
    const y = top + height * (v + rv * round(Math.sin(t)));
    const x = 720 + (c + 0.25 + u + ru * round(Math.cos(t))) * ((a * 2 * y + b) / 2);
    pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

for (let r = 0; r < ROWS.length - 1; r++) {
  const [top, a, b] = ROWS[r];
  for (let c = -9; c < 9; c++) {
    const x = 720 + (c + 0.75) * ((a * 2 * top + b) / 2);
    if (isLit(r, c) || x < -120 || x > 1560) continue;

    // Moving along a row is a shear: every scanline shifts by c * spacing(y).
    const transform = `matrix(1 0 ${c * a} 1 ${(c * b) / 2} 0)`;
    const sprite = (key, file) => {
      const [sx, sy, width, height] = SPRITES[key];
      return svg('image', { href: `assets/${file}.webp`, x: sx, y: sy, width, height, transform, preserveAspectRatio: 'none' });
    };
    const key = r + (isLit(r - 1, c) ? 'l' : 'p');
    const lit = svg('g', { opacity: 0 });
    const tile = svg('g', {});
    tile.append(sprite(key, `hover-${key}`));

    // The tile in front still overlaps the lit one.
    if (r < ROWS.length - 2) {
      const front = isLit(r + 1, c)
        ? { u: 0.4925, v: PRESSED[r + 1] + 0.55, ru: 0.415, rv: 0.55, power: 4.2 }
        : { v: 0.5 };
      const clip = svg('clipPath', { id: `front-${r}-${c}` });
      clip.append(svg('path', { d: `M-400 0H1840V900H-400Z${outline(r + 1, c, front)}`, 'clip-rule': 'evenodd' }));
      lit.append(clip);
      tile.setAttribute('clip-path', `url(#front-${r}-${c})`);
    }
    lit.append(sprite(`${r}h`, `halo-${r}`), tile);

    const el = svg('path', { d: outline(r, c, { v: 0.5, ru: 0.47, power: 4 }) });
    $('#hits').append(el);
    $('#hovers').append(lit);
    cells.push({ el, lit, r, c });
  }
}

/* ---------- Motion ---------- */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!window.gsap || !window.ScrollTrigger || reduced) {
  // The markup already describes the finished frame.
  $('#unlit').style.display = 'none';
  $('#stage').style.height = 'auto';
  reveal();
} else {
  gsap.registerPlugin(ScrollTrigger);

  let lenis;
  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const glideTo = (y) => (lenis ? lenis.scrollTo(y, { duration: 1.6 }) : window.scrollTo({ top: y, behavior: 'smooth' }));

  const count = $('#count');
  const day = $('#day');
  const setCount = (n) => (count.textContent = n.toLocaleString('en-US'));

  // Idle: a pulse of light travels up the path every few seconds.
  const pulse = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 2.4 })
    .to(glows, { opacity: 0.25, duration: 0.7, ease: 'sine.inOut', stagger: 0.09 })
    .to(glows, { opacity: 1, duration: 0.9, ease: 'sine.inOut', stagger: 0.09 }, 0.55);

  // The streak: tiles light one by one, the team count ticks with each of them,
  // and Maya's run lights the last one.
  const STEP = 0.14;
  const last = (STREAK.length - 1) * STEP;
  const streak = gsap.timeline({ paused: true, onComplete: () => pulse.restart(true) });
  streak
    .set('#unlit', { opacity: 1 }, 0)
    .set('#lit', { opacity: 0 }, 0)
    .set([patches, glows], { opacity: 0 }, 0)
    .call(() => { setCount(TEAMS - STREAK.length); day.textContent = DAY - 1; }, null, 0.001);
  STREAK.forEach((_, i) => {
    const at = 0.05 + i * STEP;
    streak
      .to(patches[i], { opacity: 1, duration: 0.3, ease: 'power2.out' }, at)
      .fromTo(glows[i], { opacity: 0, filter: 'brightness(2.2)' },
        { opacity: 1, filter: 'brightness(1)', duration: 0.7, ease: 'power2.out' }, at)
      .call(() => setCount(TEAMS - STREAK.length + i + 1), null, at + 0.05);
  });
  streak
    .fromTo('#tooltip-card', { opacity: 0, y: 14, scale: 0.92 },
      { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(1.7)' }, last - 0.35)
    .to(day, { yPercent: -60, opacity: 0, duration: 0.14, ease: 'power1.in' }, last + 0.3)
    .call(() => (day.textContent = DAY), null, last + 0.45)
    .fromTo(day, { yPercent: 60, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.3, ease: 'power3.out', immediateRender: false }, last + 0.46)
    // Swap the stack for the untouched render, so the resting frame matches the design exactly.
    .to('#lit', { opacity: 1, duration: 0.4, ease: 'none' }, last + 0.4)
    .set('#unlit', { opacity: 0 });

  const intro = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .from('#nav', { y: -90, duration: 0.9 }, 0)
    .from('.word > span', { yPercent: 115, duration: 1, ease: 'power4.out', stagger: 0.08 }, 0.15)
    .from('[data-rise]', { y: 22, opacity: 0, duration: 0.8, stagger: 0.08, clearProps: 'transform,opacity' }, 0.35)
    .call(() => streak.play(0), null, 0.75);

  // Scroll: the copy lifts away and the camera pushes into the tiles.
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '#stage', start: 'top top', end: 'bottom bottom', scrub: true },
  })
    .to('#scene', { scale: 1.6, duration: 1 }, 0)
    .to('#copy', { yPercent: -28, autoAlpha: 0, duration: 0.55 }, 0)
    .to('#tooltip', { y: -80, autoAlpha: 0, duration: 0.4 }, 0);

  /* ---------- Interaction ---------- */
  const light = (cell, vars) => gsap.to(cell.lit, { overwrite: true, ...vars });
  const on = (cell) => light(cell, { opacity: 1, duration: 0.18, ease: 'power2.out' });
  const off = (cell) => light(cell, { opacity: 0, duration: 0.9, ease: 'power2.inOut' });

  cells.forEach((cell) => {
    cell.el.addEventListener('pointerenter', () => on(cell));
    cell.el.addEventListener('pointerleave', () => off(cell));
    // Click: a streak runs outwards along the row.
    cell.el.addEventListener('click', () => cells.forEach((o) => {
      const d = Math.abs(o.c - cell.c);
      if (o === cell || o.r !== cell.r) return;
      light(o, { keyframes: [
        { opacity: 1, duration: 0.16, ease: 'power2.out' },
        { opacity: 0, duration: 0.55, ease: 'power2.inOut' },
      ], delay: d * 0.07 });
    }));
  });

  $('#start').addEventListener('click', () => { pulse.pause(0); streak.restart(); });
  $('#how').addEventListener('click', () => glideTo($('#stage').offsetHeight - innerHeight));

  if (matchMedia('(hover: hover)').matches) {
    const x = gsap.quickTo('#tooltip-card', 'x', { duration: 0.9, ease: 'power3' });
    addEventListener('pointermove', (e) => x((e.clientX / innerWidth - 0.5) * -14), { passive: true });
    document.querySelectorAll('.btn').forEach((b) => {
      b.addEventListener('pointerenter', () => gsap.to(b, { scale: 1.04, duration: 0.35, ease: 'back.out(3)' }));
      b.addEventListener('pointerleave', () => gsap.to(b, { scale: 1, duration: 0.35, ease: 'power3.out' }));
    });
  }

  // Set the first frame, then wait for fonts and images before playing.
  streak.progress(0.0001).pause();
  gsap.set([patches, glows, '#lit', '#tooltip-card'], { opacity: 0 });
  const ready = Promise.all([
    document.fonts.ready,
    ...[...document.querySelectorAll('#scene img')].map((i) => i.decode().catch(() => {})),
  ]);
  Promise.race([ready, new Promise((r) => setTimeout(r, 3000))]).then(() => {
    count.style.minWidth = `${count.offsetWidth / parseFloat(getComputedStyle(count).fontSize)}em`; // keeps the row still while it ticks
    setCount(TEAMS - STREAK.length);
    intro.progress(0);
    reveal();
    intro.play();
  });

  window.tally = { intro, streak, pulse };
}
