// The section after the hero: one shot that starts on the hero's own frame and moves with the scroll.
// Three versions are being compared: ?next=board (default), missed or hundred.
// Moments in a film are counted in frames of 1/30 s. `dense` is [until, n]: up to that moment the film
// holds n pictures per frame, so it stays smooth under a slow scroll. `track` maps the scroll, in hundredths of a screen, to a frame.
// `hold` is where the film waits for you to press a tile; past `pass` it presses itself.
const PEOPLE = {
  maya: { name: 'Maya', initials: 'MC', tint: 'bg-peach', habit: 'Running' },
  jo: { name: 'Jo', initials: 'JO', tint: 'bg-lilac', habit: 'Reading' },
  aki: { name: 'Aki', initials: 'AK', tint: 'bg-mint', habit: 'Water' },
  you: { name: 'You', initials: 'Y', tint: 'bg-violet text-white', habit: 'Your habit' },
};
const ease3 = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const soft = (t) => clamp01(t) ** 2 * (3 - 2 * clamp01(t));
const along = (keys, x) => {
  const i = keys.findIndex(([at]) => at > x);
  if (i < 1) return i ? keys.at(-1)[1] : keys[0][1];
  const [[a, from], [b, to]] = [keys[i - 1], keys[i]];
  return from + (to - from) * ((x - a) / (b - a));
};
// The board's camera eases on its own; undo part of that, so it answers the first bit of scroll and never rushes.
const rise = Array.from({ length: 21 }, (_, i) => {
  const e = (1 - Math.cos(Math.PI * i / 20)) / 2;
  const u = e < 0.5 ? Math.cbrt(e / 4) : 1 - Math.cbrt((1 - e) / 4);
  return [i * 5, 46 * u];
});
const DAYS = [[0, 1], [30, 1], [33, 2], [51, 7.999], [56, 8], [72, 30.999], [77, 31], [96, 100.999]]; // the same as in tools/next.py

const SECTIONS = {
  board: {
    name: 'The board', end: 152, hold: 98, pass: 330, length: 420, first: 112, dense: [46, 4],
    still: ['Everyone gets a row.', 'Your habit, their habits, one shared week. Check in, your tile goes down, and friends see it land.'],
    track: [...rise, [135, 50], [255, 98]],
    titles: [
      { at: [42, 60], text: 'Everyone gets a row.' },
      { at: [60, 94], text: 'Check in, and your tile goes down.' },
      { at: [94, 101], text: 'Today’s tile is yours.' },
      { at: [126, 999], text: 'That’s a full week, all of you.' },
    ],
    subs: [
      { at: [42, 60], text: 'Your habit, their habits, one shared week.' },
      { at: [60, 94], text: 'Friends see it the moment it lands.' },
      { at: [94, 101], text: 'Maya, Jo and Aki are in. Press it to finish the day together.' },
      { at: [126, 999], text: 'Four habits, twenty-eight small wins.' },
    ],
    tap: { x: 988, y: 621.7, w: 98, h: 98, label: 'Press to check in for today', hint: 'Press to check in' },
    labels: [
      ...[[316, 'maya'], [416.5, 'jo'], [518.4, 'aki'], [621.7, 'you']].map(([y, who]) => ({ at: [40, 999], x: 616, y, who, kind: 'row' })),
      ...[679, 782, 885, 988, 1091, 1194, 1297].map((x, i) => ({ at: [40, 999], x, y: 262, text: 'MTWTFSS'[i], kind: 'weekday', on: [50, 61, 72, 83, 109, 116, 123][i] })),
    ],
    // On tall screens the board shrinks to fit, below the words.
    tall: (f, { W, H, h, unit }) => {
      const k = Math.min(1, (W * 0.9) / (800 * unit));
      return { t: ease3(clamp01(f / 46)), k, cx: 957, y: H * 0.62 - 470 * unit * k };
    },
    ground: ['#f5ded6', (f) => 1 - soft((1 - f / 46) / 0.7)],
  },
  missed: {
    name: 'The missed day', end: 126, hold: 80, pass: 300, length: 390, first: 78, dense: [80, 3],
    still: ['Miss a day, and a friend notices.', 'One nudge, one tile, and the streak goes on. Nobody has to start over.'],
    track: [[0, 0], [195, 74], [222, 80]],
    titles: [
      { at: [20, 54], text: (f) => `Day ${19 + Math.max(0, Math.min(11, Math.floor((f - 6) / 5.2) + 1))}`, read: 'Thirty days in a row' },
      { at: [66, 83], text: 'Then a day gets away from you.', light: true },
      { at: [104, 999], text: 'Day 31. Still going.' },
    ],
    subs: [
      { at: [20, 54], text: 'You and your friends, one tile at a time.' },
      { at: [66, 77], text: 'It’s late, and tile 31 is still up.', light: true },
      { at: [77, 83], text: 'Jo noticed. Press the tile to keep the streak.', light: true },
      { at: [104, 999], text: 'Nobody had to start over.' },
    ],
    tap: { x: 720, y: 702, w: 144, h: 80, label: 'Press to keep the streak' },
    notes: [{ at: [77, 82], x: 720, y: 640, who: 'jo', text: 'Still time for a short one?', small: 'Jo, 9:41 pm' }],
    tall: (f) => ({ t: soft(f / 70), k: 1, cx: 720, y: null }),
    ground: ['linear-gradient(#1f1836, #3a2a5c 50%, #4a3468)', (f) => soft((f - 50) / 26) * (1 - soft((f - 86) / 28))],
  },
  hundred: {
    name: 'Day 1 to 100', end: 126, length: 520, first: 100,
    still: ['You were never counting alone.', 'Every day is one more tile, stacked next to your friends’.'],
    track: [[0, 0], [90, 30], [125, 32], [190, 52], [235, 56], [290, 74], [335, 77], [395, 98], [435, 101], [490, 126]],
    titles: [
      { at: [24, 104], text: (f) => `Day ${Math.floor(along(DAYS, f))}`, read: 'Day 1 to day 100' },
      { at: [112, 999], text: 'You were never counting alone.' },
    ],
    subs: [
      { at: [24, 46], text: 'It looks like nothing. Put it down anyway.' },
      { at: [48, 68], text: 'The first week is the hard one.' },
      { at: [72, 92], text: 'By now it’s just what you do.' },
      { at: [96, 104], text: 'A hundred small wins, one on top of the other.' },
      { at: [112, 999], text: 'Four friends, 367 days between them.' },
    ],
    notes: [
      { at: [51, 57], x: 910, y: 385, who: 'maya', text: 'A whole week. Look at you.', small: 'Maya, day 7' },
      { at: [73, 78], x: 910, y: 385, who: 'jo', text: 'Thirty! Lunch is on me.', small: 'Jo, day 30' },
      { at: [96, 102], x: 910, y: 385, who: 'aki', text: 'Save me a spot at 200.', small: 'Aki, day 100' },
    ],
    labels: [[713, 386, 'maya', 94], [846, 624, 'jo', 83], [975, 474, 'aki', 90], [1110, 238, 'you', 100]].map(([x, y, who, days]) => ({ at: [121, 999], x, y: y - 14, who, days, kind: 'top' })),
    tall: (f, { W, h, unit }) => {
      const k = 1 + (Math.min(1, (W * 0.92) / (560 * unit)) - 1) * ease3(clamp01((f - 100) / 24));
      return { t: ease3(clamp01(f / 30)), k, cx: 911, y: h * (1 - k) };
    },
  },
};

// Shows any picture of a film on a canvas. Asking a <video> to jump takes longer than one screen refresh, so the
// pictures are decoded here instead, in groups, a little ahead of the scroll and on both sides when it rests.
// The film is a script rather than an .mp4 so that the page also works opened straight from disk.
function createFilm(name, canvas, { moving, onReady, onFail }) {
  const paint = canvas.getContext('2d', { alpha: false });
  const config = { codec: 'avc1.640032', codedWidth: canvas.width, codedHeight: canvas.height, optimizeForLatency: true };
  const held = new Map(); // picture number: decoded picture
  const kept = new Map(); // a few pictures along the camera move (`moving` pictures long), always at hand for a quick flick
  const asked = new Map(); // group on its way or here: true for all of it, false for only its first picture
  let chunks;
  let size; // pictures in a group; each group starts with a complete one
  let decoder;
  let failures = 0;
  let drawn = -1;
  let way = 1;

  const group = (n) => Math.floor(n / size);
  const keep = (n) => n < moving && n % (size * 2) === 0;
  const clear = () => { [held, kept].forEach((some) => { some.forEach((p) => p.close()); some.clear(); }); asked.clear(); };
  const start = () => {
    decoder = new VideoDecoder({
      output: (p) => {
        const n = p.timestamp;
        if (keep(n) && !kept.has(n)) { kept.set(n, p); return; }
        if (!asked.has(group(n)) || kept.has(n)) { p.close(); return; }
        held.get(n)?.close();
        held.set(n, p);
      },
      // A browser may take the decoder back from a tab left in the background: start again a few times.
      error: () => { decoder = null; clear(); if (++failures > 5) onFail(); },
    });
    decoder.configure(config);
    chunks.filter((c, n) => keep(n)).forEach((c) => decoder.decode(c));
  };
  const load = async () => {
    if (!window.VideoDecoder) throw new Error('No picture decoder');
    config.hardwareAcceleration = 'prefer-software';
    if (!(await VideoDecoder.isConfigSupported(config)).supported) config.hardwareAcceleration = 'no-preference';
    const film = await new Promise((resolve, reject) => {
      window.tallyFilm = resolve;
      document.head.append(Object.assign(document.createElement('script'), { src: `assets/next-${name}.js`, async: true, onerror: reject }));
    });
    const data = new Uint8Array(await (await fetch(`data:application/octet-stream;base64,${film.data}`)).arrayBuffer());
    let from = 0;
    size = film.group;
    chunks = film.sizes.map((length, n) => {
      const chunk = new EncodedVideoChunk({ type: n % size ? 'delta' : 'key', timestamp: n, data: data.subarray(from, from + length) });
      from += length;
      return chunk;
    });
  };

  return {
    load: () => load().catch(onFail),
    // Show picture `now` (may be fractional); `speed` is how many pictures it moves per screen refresh.
    show(now, speed) {
      if (!chunks || failures > 5) return;
      if (!decoder) start();
      let best = drawn;
      [held, kept].forEach((some) => some.forEach((p, n) => { if (best < 0 || Math.abs(n - now) < Math.abs(best - now)) best = n; }));
      if (best !== drawn) {
        paint.drawImage(held.get(best) || kept.get(best), 0, 0, canvas.width, canvas.height);
        if (drawn < 0) onReady();
        drawn = best;
      }

      if (speed) way = Math.sign(speed);
      const here = group(Math.min(chunks.length - 1, Math.round(now)));
      const last = group(chunks.length - 1);
      const pace = Math.abs(speed);
      const all = pace < 4.5; // a quick flick skips pictures anyway: then only the complete ones, further ahead
      const ahead = Math.max(1, Math.min(all ? 4 : 12, Math.ceil(pace * 7 / size)));
      const wanted = [here];
      for (let i = 1; i <= ahead; i++) wanted.push(here + way * i);
      if (ahead < 3) wanted.push(here - way);
      asked.forEach((_, g) => { if (!wanted.includes(g)) asked.delete(g); });
      held.forEach((p, n) => { if (!asked.has(group(n))) { p.close(); held.delete(n); } });
      wanted.forEach((g) => {
        if (g < 0 || g > last || asked.get(g) || (!all && asked.has(g)) || decoder.decodeQueueSize > size * 3) return;
        asked.set(g, all);
        chunks.slice(g * size, all ? (g + 1) * size : g * size + 1).forEach((c) => decoder.decode(c));
      });
    },
  };
}

function createNext({ reduced, lenis }) {
  const stage = $('#stage');
  const hero = $('#hero');
  const root = $('#next');
  const shot = $('#shot');
  const scene = $('#scene');
  const words = $('#words');
  const asked = new URLSearchParams(location.search).get('next');
  const kind = SECTIONS[asked] ? asked : 'board';
  const s = SECTIONS[kind];
  const node = (tag, className, text, parent) => {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    if (parent) parent.append(el);
    return el;
  };
  const face = (who, parent) => node('span', `face ${PEOPLE[who].tint}`, PEOPLE[who].initials, parent);
  root.dataset.kind = words.dataset.kind = kind;

  // The finished picture with its words, for reduced motion or when the film can't load.
  const still = () => {
    root.remove();
    words.remove();
    stage.style.height = 'auto';
    const box = node('section', 'px-5 pt-24 pb-28 text-center');
    node('h2', 'mx-auto max-w-[48rem] text-[min(9.6vw,4rem)] leading-[1.08] font-bold tracking-[-.035em] text-balance', s.still[0], box);
    node('p', 'mx-auto mt-4 max-w-[34rem] text-[1.0625rem] leading-7 text-ink/72 md:text-xl/[1.875rem]', s.still[1], box);
    box.append(Object.assign(new Image(), { src: `assets/next-${kind}.webp`, alt: '', className: 'mx-auto mt-10 w-full max-w-[72rem] rounded-3xl', loading: 'lazy' }));
    stage.after(box);
    return box;
  };
  if (reduced) {
    const box = still();
    return { load() {}, first: () => box.offsetTop };
  }

  stage.style.height = `${s.length + 100}svh`;
  const parts = []; // everything that comes and goes with the film
  const show = (el, { at, light }) => { if (light) el.classList.add('light'); parts.push({ el, at }); return el; };
  const place = (el, { x, y }) => { el.style.left = `${x / 14.4}%`; el.style.top = `${y / 9}%`; return el; };

  const live = [];
  s.titles.forEach((t) => {
    const el = show(node('h2', 'line', typeof t.text === 'string' ? t.text : t.read, $('#titles')), t);
    if (typeof t.text !== 'string') { el.setAttribute('aria-label', t.read); live.push([el, t.text]); }
  });
  s.subs.forEach((t) => show(node('p', 'line', t.text, $('#subs')), t));
  const days = [];
  (s.labels || []).forEach((l) => {
    const el = place(show(node('div', `label ${l.kind}`, l.text, shot), l), l);
    if (l.on) days.push([el, l.on]);
    if (l.kind === 'row') {
      const text = node('span', 'who', '', el);
      node('b', '', PEOPLE[l.who].name, text);
      node('span', '', PEOPLE[l.who].habit, text);
      face(l.who, el);
    }
    if (l.kind === 'top') { node('b', '', String(l.days), el); node('span', '', PEOPLE[l.who].name, el); }
  });
  (s.notes || []).forEach((n) => {
    const el = place(show(node('div', 'label note', '', shot), n), n);
    const card = node('div', 'card', '', el);
    face(n.who, card);
    const text = node('span', '', '', card);
    node('b', '', n.text, text);
    node('small', '', n.small, text);
  });

  let done = false;
  const press = () => { done = true; };
  let tap;
  if (s.tap) {
    tap = place(node('button', 'label tap', '', shot), s.tap);
    tap.type = 'button';
    tap.disabled = true;
    tap.setAttribute('aria-label', s.tap.label);
    tap.style.width = `${s.tap.w / 14.4}%`;
    tap.style.height = `${s.tap.h / 9}%`;
    if (s.tap.hint) node('span', 'hint', s.tap.hint, tap);
    tap.addEventListener('click', press);
  }
  const ground = $('#under');
  if (s.ground) ground.style.background = s.ground[0];

  /* ---------- The film follows the scroll ---------- */
  const canvas = Object.assign(document.createElement('canvas'), { width: 1920, height: 1200 });
  canvas.setAttribute('aria-hidden', 'true');
  shot.prepend(canvas);
  const [until, per] = s.dense || [0, 1];
  const picture = (f) => Math.min(f, until) * per + Math.max(0, f - until);
  let ready = false;
  const film = createFilm(kind, canvas, {
    moving: until * per,
    onReady: () => { ready = true; },
    onFail: () => {
      gsap.ticker.remove(tick);
      gsap.set(scene, { autoAlpha: 1 });
      still();
      ScrollTrigger.refresh();
    },
  });

  let size;
  const measure = () => {
    const box = { W: hero.clientWidth, H: hero.clientHeight, w: shot.offsetWidth, h: shot.offsetHeight, x: shot.offsetLeft, y: shot.offsetTop };
    size = { ...box, unit: box.w / 1440, tall: box.W / box.H < 1.15 };
    [root, words].forEach((el) => el.classList.toggle('tall', size.tall));
    last = -1;
  };
  let shown = 0;
  let last = -1;
  let before = 0;
  let since = 0;
  let rests = false;
  const at = () => (scrollY - stage.offsetTop) / innerHeight * 100;

  const layout = (f) => {
    let [x, y, k, t] = [0, 0, 1, 0];
    if (size.tall) {
      const v = s.tall(f, size);
      t = v.t;
      k = 1 + (v.k - 1) * t;
      x = (size.W / 2 - size.x - v.cx * size.unit * v.k) * t;
      y = v.y === null ? 0 : (v.y - (kind === 'board' ? size.y : 0)) * t;
    }
    shot.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    shot.style.setProperty('--k', k);
    shot.style.setProperty('--f', size.tall && kind === 'board' ? t : 0);
  };

  const tick = (time, delta) => {
    const pos = at();
    const dt = Math.min(delta, 100) / 1000;
    if (s.hold) {
      const start = s.track.at(-1)[0];
      if (!done && pos > s.pass) done = true;
      if (done && pos < start - 4) done = false;
    }
    const target = done ? s.end : along(s.track, Math.max(0, pos));
    const hold = s.hold ?? s.end;
    // Up to the pause the film sticks to the scroll. After it, it plays at its own speed.
    if (shown > hold) shown = target > hold ? Math.min(s.end, shown + dt * 30) : Math.max(hold - 0.01, shown - dt * 150);
    else {
      const to = Math.min(target, hold);
      // Lenis has already smoothed the scroll; smoothing it again would leave the film trailing behind the words.
      shown = lenis() ? to : shown + (to - shown) * (1 - Math.exp(-dt * 30));
      if (Math.abs(to - shown) < 0.02) shown = to;
      if (target > hold && shown > hold - 0.6) shown = hold + 0.01;
    }

    const now = picture(Math.min(s.end, shown));
    film.show(now, now - before);
    before = now;
    // The first picture is the hero's own view, so the film can fade in before anything has moved.
    const on = shown > 0.3 && ready;
    root.classList.toggle('on', on);
    if (!on) since = time;
    const covered = time - since > 0.25; // faded in: the hero's tiles can rest
    if (covered !== rests) { rests = covered; gsap.set(scene, { visibility: rests ? 'hidden' : '' }); }
    if (Math.abs(shown - last) < 0.001) return;
    last = shown;
    layout(shown);
    if (s.ground) ground.style.opacity = s.ground[1](shown);
    hero.classList.toggle('night', on && kind === 'missed' && s.ground[1](shown) > 0.4);
    parts.forEach((p) => p.el.classList.toggle('on', shown >= p.at[0] && shown < p.at[1]));
    live.forEach(([el, text]) => { const now = text(shown); if (el.textContent !== now) el.textContent = now; });
    days.forEach(([el, from]) => el.classList.toggle('now', shown >= from));
    if (tap) {
      const wait = shown > hold - 1.5 && !done;
      tap.classList.toggle('on', wait);
      if (tap.disabled === wait) tap.disabled = !wait;
    }
  };

  measure();
  addEventListener('resize', measure);
  gsap.ticker.add(tick);
  const top = (v) => stage.offsetTop + (v / 100) * innerHeight;

  // Test switch: compare the three versions.
  const bar = $('#versions');
  Object.entries(SECTIONS).forEach(([key, { name }]) => {
    const a = node('a', '', name, bar);
    a.href = `?intro=none&next=${key}#next`;
    if (key === kind) a.setAttribute('aria-current', 'true');
  });
  if (!new URLSearchParams(location.search).has('clean')) {
    ScrollTrigger.create({ trigger: stage, start: () => `top+=${innerHeight * 0.2} top`, end: 'max', onToggle: (e) => { bar.hidden = !e.isActive && e.progress < 1; } });
  }

  return {
    // Fetched once the hero is up, so it never slows the opening.
    load: () => {
      film.load();
      if (location.hash === '#next') {
        if (lenis()) { lenis().resize(); lenis().scrollTo(top(s.first), { immediate: true, force: true }); } else scrollTo(0, top(s.first));
      }
    },
    first: () => top(s.first),
  };
}
