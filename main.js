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

// Invisible tile shapes that take the pointer and tint the peach tile underneath.
const cells = [];
for (let r = 0; r < ROWS.length - 1; r++) {
  const [top, a, b] = ROWS[r];
  const height = (ROWS[r + 1][0] - top) * 0.98;
  for (let c = -9; c < 9; c++) {
    if (LIT.includes(`${r},${c}`)) continue;
    const pts = [];
    for (let k = 0; k < 40; k++) {
      const t = (k / 40) * Math.PI * 2;
      const round = (v) => Math.sign(v) * Math.abs(v) ** 0.45; // superellipse
      const y = top + height * (0.5 + 0.5 * round(Math.sin(t)));
      const x = 720 + (c + 0.75 + 0.44 * round(Math.cos(t))) * ((a * 2 * y + b) / 2);
      pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    const x = 720 + (c + 0.75) * ((a * 2 * top + b) / 2);
    if (x < -120 || x > 1560) continue;
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.setAttribute('d', `M${pts.join('L')}Z`);
    $('#tiles').append(el);
    cells.push({ el, r, c });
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
  const glint = (el, peak, delay = 0) => gsap.timeline({ delay })
    .to(el, { fillOpacity: peak, duration: 0.12, ease: 'power2.out', overwrite: true })
    .to(el, { fillOpacity: 0, duration: 1.3, ease: 'power2.inOut' });

  cells.forEach((cell) => {
    cell.el.addEventListener('pointerenter', () => glint(cell.el, 0.85));
    cell.el.addEventListener('click', () => cells.forEach((o) => {
      const d = Math.hypot(o.r - cell.r, o.c - cell.c);
      if (d < 4.5) glint(o.el, 0.9 - d * 0.16, d * 0.07);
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
