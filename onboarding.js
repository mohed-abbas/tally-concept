// The first streak: what, with whom, then press a tile. Plays on the hero's own field, emptied.
// `stage` is what the hero lends it: see main.js.
const HABITS = [{ label: 'Running' }, { label: 'Reading' }, { label: 'Drinking water' }, { label: 'Something else', own: true }];
const FRIENDS = [
  { label: 'Maya', initials: 'MC', tint: 'bg-lilac' }, { label: 'Jo', initials: 'JO', tint: 'bg-mint' },
  { label: 'Aki', initials: 'AK', tint: 'bg-butter' }, { label: 'Just me', solo: true },
];
const SPOTS = [-4, -2, 0, 2]; // the tiles in row 3 that hold the answers

function createOnboarding(stage) {
  const root = $('#flow');
  const title = $('#ask');
  const sub = $('#ask-sub');
  const pins = $('#pins');
  const back = $('#back');
  const marks = [...document.querySelectorAll('#steps i')];
  const { T, press, release, hold } = stage;
  let answers = {};
  let step = 0;
  let turn = 0; // cancels whatever an earlier step still had scheduled
  let onEnd;

  const node = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const face = ({ initials, tint }) => node('span', `face ${tint}`, initials);
  const later = (s, fn) => { const mine = turn; gsap.delayedCall(T(s), () => mine === turn && fn()); };

  // A card standing on a tile.
  const pin = (cell, card) => {
    const el = node('div', 'pin');
    el.style.setProperty('--ax', (cell.from[0] + cell.from[2]) / 2);
    el.style.setProperty('--ay', cell.from[1]);
    el.append(card);
    pins.append(el);
    return el;
  };

  const say = (question, line) => {
    title.textContent = question;
    sub.textContent = line;
    gsap.fromTo([title, sub], { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: T(0.6), ease: 'power4.out', stagger: T(0.06) });
  };

  const choose = (options, onChoose) => {
    const cards = options.map((option, i) => {
      const cell = stage.at(3, SPOTS[i]);
      const card = node('button', 'card');
      card.type = 'button';
      if (option.initials) card.append(face(option));
      card.append(node('span', '', option.label));
      const down = () => press(cell);
      const up = () => release(cell);
      card.addEventListener('pointerenter', down);
      card.addEventListener('pointerleave', up);
      card.addEventListener('focus', down);
      card.addEventListener('blur', up);
      card.addEventListener('click', () => {
        if (option.own) return write(card, cell, onChoose);
        settle(cell, () => onChoose(option));
      });
      return pin(cell, card);
    });
    gsap.fromTo(cards.map((c) => c.firstChild), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: T(0.55), ease: 'power4.out', stagger: T(0.05), delay: T(0.12) });
  };

  // Keep the chosen tile down for a beat, then move on.
  const settle = (cell, next) => {
    pins.inert = true;
    hold(cell);
    later(0.45, () => { release(cell, true); next(); });
  };

  const write = (card, cell, onChoose) => {
    const form = node('form', 'card write');
    const input = Object.assign(node('input'), { type: 'text', maxLength: 22, placeholder: 'Practising piano', required: true });
    input.setAttribute('aria-label', 'Your habit');
    const go = node('button', 'go', 'Next');
    form.append(input, go);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const label = input.value.trim();
      if (!label) return input.focus();
      settle(cell, () => onChoose({ label }));
    });
    card.replaceWith(form);
    press(cell);
    input.focus();
  };

  const habit = () => (/^[A-Z][a-z]/.test(answers.habit) ? answers.habit[0].toLowerCase() + answers.habit.slice(1) : answers.habit);

  const pick = (cell) => {
    if (step !== 2) return;
    step = 3;
    turn++;
    stage.open(null);
    back.hidden = true;
    $('#skip').hidden = true;
    marks.forEach((m) => m.classList.add('on'));
    pins.replaceChildren();
    const friend = answers.friend;
    const show = (where, who) => {
      hold(where);
      const card = node('div', 'card');
      card.append(face(who), node('span', '', 'Day 1'));
      gsap.fromTo(pin(where, card).firstChild, { y: 14, opacity: 0, scale: 0.92 }, { y: 0, opacity: 1, scale: 1, duration: T(0.5), ease: 'back.out(1.7)' });
    };
    show(cell, { initials: 'You', tint: 'bg-peach' });
    const wrap = () => {
      say('That’s day 1.', friend.solo ? 'Come back tomorrow to keep it going.' : `${friend.label} is in too. Come back tomorrow to keep it going.`);
      const done = node('button', 'btn-ink', 'Done');
      done.type = 'button';
      done.addEventListener('click', () => close(true));
      $('#flow-end').replaceChildren(done);
      gsap.fromTo(done, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: T(0.5), ease: 'power4.out', delay: T(0.15) });
      done.focus({ preventScroll: true });
    };
    if (friend.solo) return later(0.6, wrap);
    later(0.75, () => { show(stage.beside(cell), friend); later(0.5, wrap); });
  };

  const STEPS = [
    () => { say('What do you want to keep up?', 'Pick one. You can add more later.'); choose(HABITS, (o) => { answers.habit = o.label; go(1); }); },
    () => { say('Who’s doing it with you?', 'You’ll see each other’s days.'); choose(FRIENDS, (o) => { answers.friend = o; go(2); }); },
    () => {
      say('Press your first tile.', `Any one you like. It starts day 1 of ${habit()}.`);
      const cell = stage.at(5, 0);
      const card = node('button', 'card');
      card.type = 'button';
      card.append(face({ initials: 'You', tint: 'bg-peach' }), node('span', '', 'Press me'));
      card.addEventListener('pointerenter', () => press(cell));
      card.addEventListener('pointerleave', () => release(cell));
      card.addEventListener('click', () => pick(cell));
      gsap.fromTo(pin(cell, card).firstChild, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: T(0.55), ease: 'power4.out', delay: T(0.3) });
      stage.open(pick);
    },
  ];

  function go(to) {
    turn++;
    step = to;
    stage.open(null);
    stage.clear();
    pins.inert = false;
    pins.replaceChildren();
    $('#flow-end').replaceChildren();
    pins.classList.toggle('answers', to < 2);
    back.hidden = to === 0;
    $('#skip').hidden = false;
    marks.forEach((m, i) => m.classList.toggle('on', i < to));
    $('#steps').setAttribute('aria-label', `Step ${to + 1} of 3`);
    STEPS[to]();
    title.focus({ preventScroll: true });
  }

  function close(done) {
    turn++;
    step = -1;
    stage.open(null);
    root.inert = true;
    gsap.to(root, { opacity: 0, duration: T(0.35), ease: 'power2.in', onComplete: () => { root.hidden = true; pins.replaceChildren(); } });
    onEnd(done ? { habit: habit(), friend: answers.friend } : null);
  }

  back.addEventListener('click', () => go(step - 1));
  $('#skip').addEventListener('click', () => close(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !root.hidden && step >= 0) close(false); });

  return {
    start(end) {
      onEnd = end;
      answers = {};
      root.hidden = false;
      root.inert = false;
      gsap.fromTo(root, { opacity: 0 }, { opacity: 1, duration: T(0.4), ease: 'none' });
      go(0);
    },
  };
}
