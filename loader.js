// The two loaders. Each is a film rendered from the same 3D scene as the hero: tiles press as the
// page really loads, then the camera pulls back until the last frame is the hero itself.
// Frames are at 30 per second. `at` and `width` say what to centre and fit, on the 1440x900 artboard.
const FILMS = {
  fourth: { stops: [10, 20, 30], press: 32, pull: 50, end: 104, at: [720, 450], width: 300, keeps: 0, waits: true },
  week: { stops: [8, 15, 22, 29, 36, 43], press: 43, pull: 60, end: 110, at: [720, 478], width: 900, keeps: 7, days: [355, 477, 598, 720, 842, 963, 1085] },
};
const FPS = 30;

// `loading` calls back with 0..1 as the hero's files arrive. Resolves when the hero may take over;
// `onPull` fires as the camera starts to move and gets the length of the move in seconds.
function playFilm(kind, { loading, onPull }) {
  const film = FILMS[kind];
  const root = $('#loader');
  const frame = $('#film');
  const video = Object.assign(document.createElement('video'), {
    src: `assets/intro-${kind}.mp4`, poster: `assets/intro-${kind}.webp`, muted: true, playsInline: true, preload: 'auto',
  });
  video.setAttribute('aria-hidden', 'true');
  frame.prepend(video);
  root.dataset.kind = kind;
  root.hidden = false;

  // Fit the opening shot to the viewport. The pull takes it back to where the hero's tiles are.
  const fit = () => {
    const box = root.getBoundingClientRect();
    const unit = frame.offsetWidth / 1440;
    const scale = Math.min(1, (box.width * 0.88) / (film.width * unit));
    frame.style.setProperty('--k', scale);
    // At full size it stays level with the hero, so no edge shows when the camera moves.
    return { x: box.width / 2 - frame.offsetLeft - film.at[0] * unit * scale, y: scale === 1 ? 0 : box.height * 0.48 - frame.offsetTop - film.at[1] * unit * scale, scale };
  };
  gsap.set(frame, { ...fit(), transformOrigin: '0 0' });
  const refit = () => gsap.set(frame, fit());
  addEventListener('resize', refit);

  const days = (film.days || []).map((x, i) => {
    const el = document.createElement('span');
    el.className = 'day';
    el.textContent = 'MTWTFSS'[i];
    el.style.left = `${x / 14.4}%`;
    frame.append(el);
    return el;
  });

  return new Promise((resolve) => {
    let target = 0;
    let pressed = !film.waits;
    let loaded = 0;
    let over = false;
    let timer;
    const button = $('#fourth');
    const ask = $('#press');

    const finish = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      clearTimeout(rescue);
      gsap.ticker.remove(watch);
      removeEventListener('resize', refit);
      removeEventListener('keydown', skip);
      resolve({ keeps: video.currentTime * FPS > film.press ? film.keeps : null, close: () => gsap.to(root, { opacity: 0, duration: 0.35, ease: 'none', onComplete: () => root.remove() }) });
    };
    const skip = (e) => {
      if (e.key === 'Escape' && loaded >= 1) finish();
      if ((e.key === 'Enter' || e.key === ' ') && !button.disabled && document.activeElement === document.body) press();
    };
    addEventListener('keydown', skip);

    const runTo = (f) => {
      if (f <= target) return;
      target = f;
      if (video.paused) video.play().catch(() => loading.done.then(finish)); // autoplay refused: go straight in
    };

    const press = () => {
      if (pressed) return;
      pressed = true;
      clearTimeout(timer);
      gsap.to(ask, { opacity: 0, y: 8, duration: 0.25, ease: 'power2.in' });
      runTo(film.end);
    };
    button.addEventListener('click', press);

    const invite = () => {
      button.disabled = false;
      gsap.fromTo(ask, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' });
      timer = setTimeout(press, 2600);
    };

    let pulling = false;
    const watch = () => {
      const now = video.currentTime * FPS;
      days.forEach((el, i) => el.classList.toggle('on', now > (film.stops[i] ? film.stops[i] - 6 : film.press + 4)));
      if (!pulling && now >= film.pull) {
        pulling = true;
        const length = (film.end - film.pull) / FPS;
        removeEventListener('resize', refit);
        // A shrunken film has to fill the screen before the tiles reach its edges.
        const small = gsap.getProperty(frame, 'scaleX') < 1;
        gsap.to(frame, { x: 0, y: 0, scale: 1, duration: length * (small ? 0.6 : 1), ease: small ? 'power2.inOut' : 'power3.inOut' });
        gsap.to(frame, { '--f': 0, duration: small ? length * 0.6 : 0.2, ease: 'power1.in' });
        gsap.to('#ground', { opacity: 0, duration: length * 0.6, ease: 'power1.inOut' });
        gsap.to(days, { opacity: 0, duration: 0.3 });
        onPull(length);
      }
      if (video.ended || now >= film.end - 1.5) finish();
      else if (now >= target - 0.5 && !video.paused) {
        video.pause();
        if (film.waits && loaded >= 1 && button.disabled && !pressed) invite();
      }
    };
    gsap.ticker.add(watch);

    loading((share) => {
      loaded = share;
      const n = Math.floor(share * film.stops.length + 0.001);
      if (n) runTo(film.stops[n - 1]);
      if (share >= 1) {
        if (pressed) runTo(film.end);
        else if (video.paused && video.currentTime * FPS >= film.stops.at(-1) - 1) invite();
      }
    });

    // A film that cannot play must never hold the page.
    const rescue = setTimeout(() => { if (video.currentTime === 0) loading.done.then(finish); }, 6000);
    video.addEventListener('error', () => loading.done.then(finish));
  });
}
