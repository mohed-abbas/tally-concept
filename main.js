// The field comes from one 3D scene. TILES (assets/tiles.js) holds the frames of the streak
// and a cut-out of every tile, raised and pressed.

// Glow slices for the streak, nearest tile first: [x, y, w, h] on the 1440x900 artboard.
const GLOWS = [[122,770,322,130],[174,692,296,194],[348,678,294,214],[528,686,296,206],[550,620,266,168],[562,560,238,152],[712,558,234,160],[854,566,242,152],[834,522,230,128],[824,476,206,122],[950,484,208,120],[926,444,192,112],[1044,448,182,112],[1016,430,176,88]];
const TEAMS = 12400;
const DAY = 19;

const $ = (s) => document.querySelector(s);
const reveal = () => document.documentElement.classList.add('ready');
const svg = (tag, attrs) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
};

/* ---------- Build the scene ---------- */
const pct = ([x, y, w, h]) =>
  `left:${(x / 14.4).toFixed(4)}%;top:${(y / 9).toFixed(4)}%;width:${(w / 14.4).toFixed(4)}%;height:${(h / 9).toFixed(4)}%`;

// One frame: a window onto its atlas, placed on the artboard.
function frame(file, [aw, ah], [ax, ay, width, height, x, y]) {
  const el = svg('svg', { x, y, width, height, viewBox: `${ax} ${ay} ${width} ${height}`, opacity: 0 });
  el.append(svg('image', { href: `assets/${file}.webp`, width: aw, height: ah }));
  return el;
}

const steps = TILES.streak.tiles.map((frames) => {
  const els = frames.map((f) => frame('streak', TILES.streak.size, f));
  $('#streak').append(...els);
  return els;
});

const glows = GLOWS.map((box, i) => {
  const img = new Image();
  img.alt = '';
  img.style.cssText = pct(box);
  img.src = `assets/glow-${String(i + 1).padStart(2, '0')}.webp`;
  return img;
});
$('#glows').append(...glows);

// The interactive field. Every tile is its own cut-out, painted back to front, so a tile that
// sinks uncovers the tile behind it as it is at that moment. `p` is how far a tile is pressed.
const cells = TILES.field.map((tile) => ({ ...tile, p: 0 }));
cells.filter((cell) => cell.d).forEach((cell) => {
  cell.hit = svg('path', { d: cell.d });
  $('#hits').append(cell.hit);
});

const field = (() => {
  const canvas = $('#field');
  const ctx = canvas.getContext('2d');
  const load = (name) => Object.assign(new Image(), { src: `assets/${name}.webp` });
  const [floor, tiles, spill] = ['floor', 'tiles', 'spill'].map(load);
  const TOP = 430; // the canvas starts here on the artboard, at 2 pixels per unit

  // Paint a cut-out into a box. A sinking tile goes from its raised box to its pressed one, so its
  // foot stays on the floor and both cut-outs always share one silhouette.
  const paint = (sheet, [ax, ay, w, h], [x0, y0, x1, y1]) =>
    ctx.drawImage(sheet, ax, ay, w, h, x0 * 2, (y0 - TOP) * 2, (x1 - x0) * 2, (y1 - y0) * 2);
  const edges = ([, , w, h, x, y]) => [x, y, x + w / 2, y + h / 2];
  const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  cells.forEach((c) => {
    c.from = edges(c.up || c.dn);
    c.to = edges(c.dn || c.up);
    // Everything the tile can touch, its light included.
    c.reach = (c.light || []).map(([, , , w, h, x, y]) => [x, y, x + w * 2, y + h * 2]).reduce(union, union(c.from, c.to));
  });

  // Light thrown by pressed tiles, kept with whatever it lands on. It fades as the receiver
  // lights up itself.
  const lights = new Map([[-1, []], ...cells.map((_, i) => [i, []])]);
  cells.forEach((from) => (from.light || []).forEach(([to, ...box]) => lights.get(to).push({ from, box })));
  const shine = (to) => lights.get(to).forEach(({ from, box: [ax, ay, w, h, x, y] }) => {
    const alpha = from.p * (1 - (to < 0 ? 0 : cells[to].p));
    if (!alpha) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(spill, ax, ay, w, h, x * 2, (y - TOP) * 2, w * 4, h * 4);
    ctx.globalAlpha = 1;
  });
  const smooth = (t) => { const v = gsap.utils.clamp(0, 1, t); return v * v * (3 - 2 * v); };

  // The raised tiles once more, in pink.
  const blush = document.createElement('canvas');
  tiles.addEventListener('load', () => {
    blush.width = tiles.naturalWidth;
    blush.height = tiles.naturalHeight;
    const b = blush.getContext('2d');
    b.drawImage(tiles, 0, 0);
    b.globalCompositeOperation = 'source-atop';
    b.fillStyle = 'rgb(240 150 235 / .62)';
    b.fillRect(0, 0, blush.width, blush.height);
  });

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const active = cells.filter((c) => c.p > 0);
    if (!active.length) return; // at rest the finished render shows through

    // Only repaint around the tiles that are moving.
    const [x0, y0, x1, y1] = active.map((c) => c.reach).reduce(union);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 * 2, (y0 - TOP) * 2, (x1 - x0) * 2, (y1 - y0) * 2);
    ctx.clip();
    ctx.drawImage(floor, 0, 0);
    shine(-1);
    cells.forEach((c, i) => {
      if (c.reach[0] > x1 || c.reach[2] < x0 || c.reach[1] > y1 || c.reach[3] < y0) return;
      const box = c.from.map((v, k) => v + (c.to[k] - v) * c.p);
      if (c.up && c.p < 1) paint(tiles, c.up, box);
      if (!c.hit) { if (c.dn) paint(tiles, c.dn, box); }
      else if (c.p > 0) {
        // Peach warms to pink before it turns violet.
        ctx.globalAlpha = smooth(c.p / 0.5);
        if (c.p < 1) paint(blush, c.up, box);
        ctx.globalAlpha = smooth((c.p - 0.25) / 0.75);
        paint(tiles, c.dn, box);
        ctx.globalAlpha = 1;
      }
      shine(i);
    });
    ctx.restore();
  }

  let dirty = false;
  return {
    images: [floor, tiles, spill],
    touch: () => (dirty = true),
    tick: () => { if (dirty) { dirty = false; draw(); } },
  };
})();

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

  // Tiles only take the pointer once the streak has settled.
  const hits = $('#hits');
  hits.style.pointerEvents = 'none';

  // The streak: tiles light one by one, the team count ticks with each of them,
  // and Maya's run lights the last one.
  const STEP = 0.14;
  const last = (steps.length - 1) * STEP;
  const streak = gsap.timeline({ paused: true, onComplete: () => { pulse.restart(true); hits.style.pointerEvents = ''; } });
  streak
    .set('#unlit', { opacity: 1 }, 0)
    .set('#lit', { opacity: 0 }, 0)
    .set([steps.flat(), glows], { opacity: 0 }, 0)
    .call(() => { setCount(TEAMS - steps.length); day.textContent = DAY - 1; }, null, 0.001);
  steps.forEach((frames, i) => {
    const at = 0.05 + i * STEP;
    const beat = 0.24 / frames.length;
    frames.forEach((el, j) => streak.to(el, { opacity: 1, duration: beat, ease: 'none' }, at + j * beat));
    streak
      .fromTo(glows[i], { opacity: 0, filter: 'brightness(2.2)' },
        { opacity: 1, filter: 'brightness(1)', duration: 0.7, ease: 'power2.out' }, at)
      .call(() => setCount(TEAMS - steps.length + i + 1), null, at + 0.05);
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
  gsap.ticker.add(field.tick);
  const move = (cell, p, duration, ease) => gsap.to(cell, { p, duration, ease, overwrite: true, onUpdate: field.touch });
  const press = (cell) => { if (!hits.style.pointerEvents) move(cell, 1, 0.24, 'power2.out'); };
  const release = (cell) => move(cell, 0, 0.6, 'power2.inOut');
  const live = cells.filter((cell) => cell.hit);

  live.forEach((cell) => {
    cell.hit.addEventListener('pointerenter', () => press(cell));
    cell.hit.addEventListener('pointerleave', () => release(cell));
    // Click: a streak runs outwards along the row.
    cell.hit.addEventListener('click', () => live.forEach((o) => {
      if (o === cell || o.r !== cell.r) return;
      const delay = Math.abs(o.c - cell.c) * 0.07;
      gsap.delayedCall(delay, press, [o]);
      gsap.delayedCall(delay + 0.34, release, [o]);
    }));
  });

  $('#start').addEventListener('click', () => {
    hits.style.pointerEvents = 'none';
    live.forEach((cell) => { gsap.killTweensOf(cell); cell.p = 0; });
    field.touch();
    pulse.pause(0);
    streak.restart();
  });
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
  gsap.set([steps.flat(), glows, '#lit', '#tooltip-card'], { opacity: 0 });
  const ready = Promise.all([
    document.fonts.ready,
    ...[...document.querySelectorAll('#scene img'), ...field.images].map((i) => i.decode().catch(() => {})),
  ]);
  Promise.race([ready, new Promise((r) => setTimeout(r, 3000))]).then(() => {
    count.style.minWidth = `${count.offsetWidth / parseFloat(getComputedStyle(count).fontSize)}em`; // keeps the row still while it ticks
    setCount(TEAMS - steps.length);
    intro.progress(0);
    reveal();
    intro.play();
  });

  window.tally = { intro, streak, pulse };
}
