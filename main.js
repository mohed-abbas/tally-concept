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
const cells = TILES.field.map((tile, i) => ({ ...tile, p: 0, bare: TILES.fresh[i]?.up, alone: TILES.fresh[i] }));
cells.filter((cell) => cell.d || cell.alone?.d).forEach((cell) => {
  cell.hit = svg('path', { d: cell.d || cell.alone.d });
  cell.path = !cell.d; // part of the finished streak: only pressable on the empty field
  if (cell.path) cell.hit.style.display = 'none';
  $('#hits').append(cell.hit);
});

const field = (() => {
  const canvas = $('#field');
  const ctx = canvas.getContext('2d');
  const load = (name) => Object.assign(new Image(), { src: `assets/${name}.webp` });
  const [floor, tiles, spill] = ['floor', 'tiles', 'spill'].map(load);
  const fresh = { on: false }; // the empty field, loaded when the onboarding first needs it
  const TOP = 430; // the canvas starts here on the artboard, at 2 pixels per unit

  // Paint a cut-out into a box. A sinking tile goes from its raised box to its pressed one, so its
  // foot stays on the floor and both cut-outs always share one silhouette.
  const paint = (sheet, [ax, ay, w, h], [x0, y0, x1, y1]) =>
    ctx.drawImage(sheet, ax, ay, w, h, x0 * 2, (y0 - TOP) * 2, (x1 - x0) * 2, (y1 - y0) * 2);
  const edges = ([, , w, h, x, y]) => [x, y, x + w / 2, y + h / 2];
  const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  cells.forEach((c) => {
    c.from = edges(c.up || c.bare || c.dn);
    c.to = edges(c.dn || c.up);
    // Everything the tile can touch, its light included.
    c.reach = (c.light || c.alone?.light || []).map(([, , , w, h, x, y]) => [x, y, x + w * 2, y + h * 2]).reduce(union, union(c.from, c.to));
    if (c.bare) c.reach = union(c.reach, edges(c.bare));
  });

  // Light thrown by pressed tiles, kept with whatever it lands on. It fades as the receiver
  // lights up itself.
  const lights = new Map([[-1, []], ...cells.map((_, i) => [i, []])]);
  cells.forEach((from) => (from.light || from.alone?.light || []).forEach(([to, ...box]) => lights.get(to).push({ from, box })));
  const shine = (to) => lights.get(to).forEach(({ from, box: [ax, ay, w, h, x, y] }) => {
    const alpha = from.p * (1 - (to < 0 ? 0 : cells[to].p));
    // Light from a hovered tile onto the streak was made for a violet tile, not the empty field's peach one.
    if (!alpha || (fresh.on && !from.path && cells[to]?.path)) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(from.path ? fresh.spill : spill, ax, ay, w, h, x * 2, (y - TOP) * 2, w * 4, h * 4);
    ctx.globalAlpha = 1;
  });
  const smooth = (t) => { const v = gsap.utils.clamp(0, 1, t); return v * v * (3 - 2 * v); };

  // A sheet of raised tiles once more, in pink.
  const pink = (sheet) => {
    const copy = Object.assign(document.createElement('canvas'), { width: sheet.naturalWidth, height: sheet.naturalHeight });
    const b = copy.getContext('2d');
    b.drawImage(sheet, 0, 0);
    b.globalCompositeOperation = 'source-atop';
    b.fillStyle = 'rgb(240 150 235 / .62)';
    b.fillRect(0, 0, copy.width, copy.height);
    return copy;
  };
  let blush;
  tiles.addEventListener('load', () => (blush = pink(tiles)));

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
    ctx.drawImage(fresh.on ? fresh.floor : floor, 0, 0);
    shine(-1);
    cells.forEach((c, i) => {
      if (c.reach[0] > x1 || c.reach[2] < x0 || c.reach[1] > y1 || c.reach[3] < y0) return;
      if (fresh.on && c.bare && !c.p) { paint(fresh.tiles, c.bare, edges(c.bare)); shine(i); return; }
      const box = c.from.map((v, k) => v + (c.to[k] - v) * c.p);
      if (c.up && c.p < 1) paint(tiles, c.up, box);
      if (fresh.on && c.bare && c.p < 1) paint(fresh.tiles, c.bare, box);
      if (!c.hit || (c.path && !fresh.on)) { if (c.dn) paint(tiles, c.dn, c.to); }
      else if (c.p > 0) {
        // Peach warms to pink before it turns violet.
        ctx.globalAlpha = smooth(c.p / 0.5);
        if (c.p < 1) paint(...(fresh.on && c.bare ? [fresh.blush, c.bare] : [blush, c.up]), box);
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
    // Switch between the finished field and the empty one.
    empty: async (on) => {
      if (on && !fresh.floor) {
        [fresh.floor, fresh.tiles, fresh.spill] = ['floor-fresh', 'fresh', 'spill-fresh'].map(load);
        await Promise.all([fresh.floor, fresh.tiles, fresh.spill].map((i) => i.decode())).catch(() => {});
        fresh.blush = pink(fresh.tiles);
      }
      fresh.on = on;
      cells.forEach((c) => { if (c.path) c.hit.style.display = on ? '' : 'none'; });
      dirty = true;
    },
    tick: () => { if (dirty) { dirty = false; draw(); } },
  };
})();

/* ---------- Motion ---------- */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = (seconds) => (reduced ? 0 : seconds);

// Which opening to play. One week by default, the others by address: ?intro=fourth, first or none.
const OPENINGS = ['week', 'fourth', 'first', 'none'];
const asked = new URLSearchParams(location.search).get('intro');
const opening = OPENINGS.includes(asked) ? asked : 'week';

// Tells whoever asks how much of the hero has arrived.
const loading = (() => {
  const art = [...document.querySelectorAll('#scene img'), ...field.images, Object.assign(new Image(), { src: 'assets/streak.webp' })];
  const jobs = [document.fonts.ready, ...art.map((i) => i.decode().catch(() => {}))];
  const heard = [];
  let got = 0;
  jobs.forEach((job) => job.then(() => { got += 1; heard.forEach((fn) => fn(got / jobs.length)); }));
  const listen = (fn) => { heard.push(fn); fn(got / jobs.length); };
  listen.done = Promise.all(jobs);
  return listen;
})();

if (!window.gsap || !window.ScrollTrigger) {
  // The markup already describes the finished frame.
  $('#unlit').style.display = 'none';
  reveal();
} else {
  gsap.registerPlugin(ScrollTrigger);

  let lenis;
  if (window.Lenis && !reduced) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const glideTo = (y) => (lenis ? lenis.scrollTo(y, { duration: 2.4 }) : window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' }));
  // The openings and the onboarding own the screen while they are up.
  const lock = (on) => {
    document.documentElement.classList.toggle('locked', on);
    $('#copy').inert = on;
    $('#nav').inert = on;
    if (lenis) lenis[on ? 'stop' : 'start']();
  };

  let teams = TEAMS;
  let dayNow = DAY;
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
    .call(() => { setCount(teams - steps.length); day.textContent = dayNow - 1; }, null, 0.001);
  steps.forEach((frames, i) => {
    const at = 0.05 + i * STEP;
    const beat = 0.24 / frames.length;
    frames.forEach((el, j) => streak.to(el, { opacity: 1, duration: beat, ease: 'none' }, at + j * beat));
    streak
      .fromTo(glows[i], { opacity: 0, filter: 'brightness(2.2)' },
        { opacity: 1, filter: 'brightness(1)', duration: 0.7, ease: 'power2.out' }, at)
      .call(() => setCount(teams - steps.length + i + 1), null, at + 0.05);
  });
  streak
    .fromTo('#tooltip-card', { opacity: 0, y: 14, scale: 0.92 },
      { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(1.7)' }, last - 0.35)
    .to(day, { yPercent: -60, opacity: 0, duration: 0.14, ease: 'power1.in' }, last + 0.3)
    .call(() => (day.textContent = dayNow), null, last + 0.45)
    .fromTo(day, { yPercent: 60, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.3, ease: 'power3.out', immediateRender: false }, last + 0.46)
    // Swap the stack for the untouched render, so the resting frame matches the design exactly.
    .to('#lit', { opacity: 1, duration: 0.4, ease: 'none' }, last + 0.4)
    .set('#unlit', { opacity: 0 });

  const intro = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .from('#nav', { y: -130, duration: 0.9 }, 0)
    .from('.word > span', { yPercent: 115, duration: 1, ease: 'power4.out', stagger: 0.08 }, 0.15)
    .from('[data-rise]', { y: 22, opacity: 0, duration: 0.8, stagger: 0.08 }, 0.35)
    .call(() => { if (!intro.reversed()) streak.play(0); }, null, 0.75);

  // A tile a film has already lit stays lit until the streak reaches it.
  const keep = (i) => {
    const copies = steps[i].map((el) => { const c = el.cloneNode(true); c.setAttribute('opacity', 1); c.style.opacity = 1; return c; });
    $('#streak').append(...copies);
    gsap.delayedCall(last + 3, () => copies.forEach((c) => c.remove()));
  };

  // Scroll: the copy lifts away and the next section's camera takes over.
  const next = createNext({ reduced, lenis: () => lenis });
  if (!reduced) {
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '#stage', start: 'top top', end: () => `+=${innerHeight * 0.45}`, scrub: true },
    })
      .to('#copy', { yPercent: -28, autoAlpha: 0, duration: 1 }, 0)
      .to('#tooltip', { y: -60, autoAlpha: 0, duration: 0.4 }, 0);
  }

  /* ---------- Interaction ---------- */
  gsap.ticker.add(field.tick);
  const live = cells.filter((cell) => cell.hit);
  let picking = null; // set while the onboarding waits for a tile
  const move = (cell, p, duration, ease) => {
    gsap.to(cell, { p, duration: T(duration), ease, overwrite: true, onUpdate: field.touch, onComplete: field.touch });
  };
  const press = (cell) => { if (!cell.held) move(cell, 1, 0.24, 'power2.out'); };
  const release = (cell, force) => {
    if (cell.held && !force) return;
    cell.held = false;
    move(cell, 0, 0.6, 'power2.inOut');
  };
  const clear = () => {
    live.forEach((cell) => { gsap.killTweensOf(cell); cell.p = 0; cell.held = false; });
    field.touch();
  };
  const pressIfOpen = (cell) => { if (!hits.style.pointerEvents) press(cell); };

  live.forEach((cell) => {
    cell.hit.addEventListener('pointerenter', () => press(cell));
    cell.hit.addEventListener('pointerleave', () => release(cell));
    // Click: a streak runs outwards along the row.
    cell.hit.addEventListener('click', () => {
      if (picking) return picking(cell);
      live.forEach((o) => {
        if (o === cell || o.r !== cell.r || o.path) return;
        const delay = Math.abs(o.c - cell.c) * 0.07;
        gsap.delayedCall(T(delay), pressIfOpen, [o]);
        gsap.delayedCall(T(delay) + 0.34, release, [o]);
      });
    });
  });

  /* ---------- Openings and onboarding ---------- */
  const enter = () => {
    lock(false);
    document.documentElement.classList.remove('film');
    next.load();
    if (reduced) {
      intro.progress(1, true);
      streak.progress(1, true);
      gsap.set(['#nav', '#copy', '#tooltip'], { autoAlpha: 1 });
      gsap.set(['#lit', '#tooltip-card', glows], { opacity: 1 });
      gsap.set('#unlit', { opacity: 0 });
      setCount(teams);
      day.textContent = dayNow;
      hits.style.pointerEvents = '';
      return;
    }
    intro.timeScale(1).play(0);
  };

  const flow = createOnboarding({
    T, press, release, clear,
    hold: (cell) => { press(cell); cell.held = true; },
    at: (r, c) => live.find((cell) => cell.r === r && cell.c === c),
    // The nearest tile in the same row with room for a second card, on screen.
    beside: (cell) => {
      const scale = $('#scene').offsetWidth / 1440;
      const mid = (o) => (o.from[0] + o.from[2]) / 2;
      const screen = (o) => $('#scene').offsetLeft + mid(o) * scale;
      const fits = (o) => o !== cell && screen(o) > 70 && screen(o) < innerWidth - 70;
      const near = (list) => list.sort((a, b) => Math.abs(mid(a) - mid(cell)) - Math.abs(mid(b) - mid(cell)))[0];
      return near(live.filter((o) => o.r === cell.r && fits(o) && Math.abs(mid(o) - mid(cell)) * scale > 138))
        || live.filter((o) => Math.abs(o.r - cell.r) === 2 && fits(o)).sort((a, b) => Math.abs(mid(b) - mid(cell)) - Math.abs(mid(a) - mid(cell)))[0];
    },
    open: (fn) => { picking = fn; hits.style.pointerEvents = fn ? '' : 'none'; },
  });

  const onboard = async (first) => {
    lock(true);
    hits.style.pointerEvents = 'none';
    clear();
    pulse.pause(0);
    streak.pause();
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true }); else scrollTo(0, 0);
    if (reduced) gsap.set(['#nav', '#copy', '#tooltip'], { autoAlpha: 0 });
    else if (!first) intro.timeScale(2.4).reverse();
    gsap.set('#unlit', { opacity: 1 });
    gsap.to(['#lit', steps.flat(), glows, '#tooltip-card'], { opacity: 0, duration: T(0.45), ease: 'power1.inOut' });
    await Promise.all([field.empty(true), new Promise((done) => setTimeout(done, first || reduced ? 0 : 480))]);
    flow.start((mine) => {
      if (mine) {
        teams = TEAMS + 1;
        dayNow = 1;
        $('#who').textContent = mine.friend.solo ? 'Your first streak' : `You and ${mine.friend.label}`;
        $('#who-face').textContent = 'You';
        $('#what').textContent = `of ${mine.habit}`;
      }
      live.forEach((cell) => release(cell, true));
      gsap.delayedCall(T(0.6), () => field.empty(false));
      enter();
      $('#start').focus({ preventScroll: true });
    });
  };

  $('#start').addEventListener('click', () => onboard(false));
  $('#how').addEventListener('click', () => glideTo(next.first()));

  if (!reduced && matchMedia('(hover: hover)').matches) {
    const x = gsap.quickTo('#tooltip-card', 'x', { duration: 0.9, ease: 'power3' });
    addEventListener('pointermove', (e) => x((e.clientX / innerWidth - 0.5) * -14), { passive: true });
    document.querySelectorAll('.btn').forEach((b) => {
      b.addEventListener('pointerenter', () => gsap.to(b, { scale: 1.04, duration: 0.35, ease: 'back.out(3)' }));
      b.addEventListener('pointerleave', () => gsap.to(b, { scale: 1, duration: 0.35, ease: 'power3.out' }));
    });
  }

  // Set the first frame, then play the chosen opening.
  if (!reduced) {
    streak.progress(0.0001).pause();
    gsap.set([steps.flat(), glows, '#lit', '#tooltip-card'], { opacity: 0 });
    intro.progress(0.0001).pause();
  }
  if (opening !== 'none') { history.scrollRestoration = 'manual'; scrollTo(0, 0); } // an opening always starts at the top
  const settle = () => {
    count.style.minWidth = `${count.offsetWidth / parseFloat(getComputedStyle(count).fontSize)}em`; // keeps the row still while it ticks
    if (!reduced) setCount(teams - steps.length);
  };
  const soon = (promise, ms) => Promise.race([promise, new Promise((r) => setTimeout(r, ms))]);

  if (!reduced && (opening === 'fourth' || opening === 'week')) {
    lock(true);
    gsap.set('#scene', { autoAlpha: 0 });
    const poster = Object.assign(new Image(), { src: `assets/intro-${opening}.webp` });
    soon(Promise.all([poster.decode().catch(() => {}), document.fonts.ready]), 1500).then(() => {
      reveal();
      let entered = false;
      const go = () => { if (!entered) { entered = true; settle(); enter(); } };
      playFilm(opening, { loading, onPull: (length) => gsap.delayedCall(length - 0.8, go) }).then(({ keeps, close }) => {
        if (keeps !== null) keep(keeps);
        gsap.set('#scene', { autoAlpha: 1 });
        go();
        close();
      });
    });
  } else {
    soon(loading.done, 3000).then(() => {
      settle();
      reveal();
      if (opening === 'first') onboard(true);
      else enter();
    });
  }

  window.tally = { intro, streak, pulse };
}
