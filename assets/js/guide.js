/* The guide: a little Ciprian marionette hanging from the batten on the right. Scrolling swings him; each act gets a line. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, M = CST.marionette;
  const box = doc.querySelector('.guide'); if (!box || !M) return;
  const cv = box.querySelector('.guide__canvas'), x = cv.getContext('2d'), bubble = box.querySelector('.guide__bubble'), hit = box.querySelector('.guide__hit');
  const QUIPS = [
    "I'm the small one. The big one is on stage.",
    "Hanging around. It's what I do best.",
    'My strings get solved 840 times a second. I feel very supported.',
    'Press T to play as pixel me. That makes three of me now.',
    'Recruiters: the resume is on the bill at the top of the page. Gus says hi.'
  ];
  let world = null, pup = null, W = 150, H = 330, dpr = 1, running = false, sway = 0, swayV = 0, lastY = scrollY, qi = 0, bubbleT;
  const shown = () => getComputedStyle(box).display !== 'none';
  const margin = () => (innerWidth - Math.min(innerWidth - 40, 1140)) / 2;
  const roomy = () => margin() - 24 >= 190;   // room for a bubble beside the content

  function build() {
    dpr = CST.hidpi(cv, W, H, 2);
    const u = 1.25, SL = 110, barY = -10, dangle = 30;
    world = new M.World({ g: 640 });
    pup = world.add(new M.Puppet('ciprian', { x: 84, floor: barY + (4.6 + dangle + 40 + 46 + SL) * u, u, stringLen: SL, dangle, seed: 4 }));
    pup.extra = () => ({ dx: sway });
    world.settle(240);
  }
  function draw() {
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    pup.draw(x, { stringColor: 'rgba(255,236,200,.55)' });
    const b = pup.pts; hit.style.transform = `translate(${Math.round(b.head.x - 35)}px,${Math.round(b.head.y - 30)}px)`;
  }
  let lastT = 0;
  function frame(t) {
    if (!running) return;
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016; lastT = t;
    swayV += (-60 * sway - 7 * swayV) * dt; sway += swayV * dt;
    world.step(dt); draw();
    requestAnimationFrame(frame);
  }
  function start() { if (running || CST.reduced() || doc.hidden || !shown()) return; running = true; lastT = 0; requestAnimationFrame(frame); }
  function stop() { running = false; }
  function say(text, ms, asked) {
    if (!shown() || !text || box.classList.contains('is-away')) return;
    if (!asked && !roomy()) return;           // never cover the content uninvited
    bubble.style.maxWidth = (roomy() ? Math.min(300, margin() - 24) : 280) + 'px';
    bubble.textContent = text; bubble.classList.add('is-on');
    if (pup) { pup.talk = 1.4; if (!CST.reduced()) pup.act('wave'); }
    clearTimeout(bubbleT); bubbleT = setTimeout(() => bubble.classList.remove('is-on'), ms || 5200);
    if (!running && pup) { world.settle(30); draw(); }
  }
  CST.guideSay = say;

  addEventListener('scroll', () => {
    const d = scrollY - lastY; lastY = scrollY;
    if (Math.abs(d) > 1 && running) swayV += Math.max(-60, Math.min(60, d)) * -0.9;
  }, { passive: true });
  hit.addEventListener('click', () => { say(QUIPS[qi++ % QUIPS.length], 5200, true); if (!CST.reduced()) pup.act('hop'); CST.sfx('blip'); });

  // a line for every act as it comes on stage
  const acts = CST.$$('[data-guide]');
  let lastAct = null;
  const io = new IntersectionObserver(en => {
    en.forEach(e => {
      if (!e.isIntersecting || e.target === lastAct) return;
      lastAct = e.target;
      if (doc.documentElement.classList.contains('booting') || e.target.id === 'top') return;
      say(e.target.dataset.guide);
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  acts.forEach(a => io.observe(a));

  // he steps aside while the main stage is in view (it has its own cast)
  const stageEl = doc.querySelector('.stage');
  if (stageEl) new IntersectionObserver(en => { const away = en[0].intersectionRatio > 0.3; box.classList.toggle('is-away', away); if (away) bubble.classList.remove('is-on'); }, { threshold: [0, 0.3, 0.6] }).observe(stageEl);

  build(); draw();
  doc.addEventListener('cst:booted', () => start());
  doc.addEventListener('cst:settings', () => { if (CST.reduced() || !CST.settings.guide) stop(); else start(); });
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) stop(); else start(); });
  addEventListener('resize', () => { if (shown()) start(); else stop(); });
})();
