/* The batten: dropdowns, actions, sound, the Bucharest clock, and nav signs that swing on their strings. */
(function () {
  'use strict';
  const CST = window.CST, doc = document;
  const bar = doc.querySelector('.marquee'); if (!bar) return;

  /* ---------- dropdowns ---------- */
  CST.$$('[data-menu]', bar).forEach(btn => {
    const menu = doc.getElementById(btn.getAttribute('aria-controls')); if (!menu) return;
    const close = () => { menu.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const open = !menu.classList.contains('is-open');
      CST.$$('.drop.is-open', bar).forEach(m => m.classList.remove('is-open'));
      CST.$$('[data-menu]', bar).forEach(b => b.setAttribute('aria-expanded', 'false'));
      if (open) { menu.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); const f = CST.$('button,a', menu); f && f.focus(); CST.sfx('pluck'); }
    });
    menu.addEventListener('keydown', e => {
      const items = CST.$$('button,a', menu), i = items.indexOf(doc.activeElement);
      if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Tab') close();
    });
    menu.addEventListener('click', e => { if (e.target.closest('button,a')) close(); });
    doc.addEventListener('click', e => { if (!menu.contains(e.target) && e.target !== btn) close(); });
  });

  /* ---------- actions (shared with buttons elsewhere on the page) ---------- */
  doc.addEventListener('click', e => {
    const a = e.target.closest('[data-action]'); if (!a) return;
    const act = a.dataset.action;
    if (act === 'control-panel') CST.openControlPanel();
    else if (act === 'about-theatre') CST.openAbout();
    else if (act === 'replay') { if (CST.replayIntro) CST.replayIntro(); else location.href = 'index.html?replay'; }
    else doc.dispatchEvent(new CustomEvent('cst:' + act, { detail: { from: a } }));
  });

  /* ---------- sound ---------- */
  const snd = CST.$('[data-sound]', bar);
  const syncSnd = () => { if (!snd) return; snd.setAttribute('aria-pressed', String(CST.settings.sound)); snd.querySelector('.sr-only').textContent = CST.settings.sound ? 'Sound on' : 'Sound off'; };
  if (snd) snd.addEventListener('click', () => { CST.settings.sound = !CST.settings.sound; CST.save(); syncSnd(); CST.sfx('bell'); });
  doc.addEventListener('cst:settings', syncSnd); syncSnd();

  /* ---------- clock ---------- */
  const clock = CST.$('[data-clock]', bar);
  if (clock) {
    let fmt; try { fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit' }); } catch (e) { fmt = null; }
    const upd = () => { clock.textContent = fmt ? fmt.format(new Date()) : new Date().toTimeString().slice(0, 5); };
    upd(); setInterval(upd, 20000);
  }

  /* ---------- the hanging signs ---------- */
  const signs = CST.$$('.sign', bar).map((el, i) => ({ el, th: 0, w: 0, x: 0, seed: i * 1.7 }));
  let running = false, lastT = 0, lastScroll = scrollY;
  const K = 38, C = 3.4; // spring and damping of the pendulum
  function kickAll(amount) { signs.forEach((s, i) => { s.w += amount * (0.7 + 0.6 * Math.sin(s.seed + i)); }); wake(); }
  function wake() { if (!running && !CST.reduced()) { running = true; lastT = 0; requestAnimationFrame(frame); } }
  function frame(t) {
    const dt = lastT ? Math.min(0.033, (t - lastT) / 1000) : 0.016; lastT = t;
    let moving = false;
    signs.forEach(s => {
      s.w += (-K * s.th - C * s.w) * dt; s.th += s.w * dt; if (Math.abs(s.th) > 0.26) { s.th = Math.sign(s.th) * 0.26; s.w *= -0.4; }
      if (Math.abs(s.th) > 0.0015 || Math.abs(s.w) > 0.003) moving = true; else { s.th = 0; s.w = 0; }
      s.el.style.transform = s.th ? `rotate(${s.th}rad)` : '';
    });
    if (moving) requestAnimationFrame(frame); else running = false;
  }
  signs.forEach(s => {
    const r = () => s.el.getBoundingClientRect();
    s.el.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; const b = r(); s.w += (e.clientX < b.left + b.width / 2 ? 1 : -1) * 1.4; wake(); });
    s.el.addEventListener('click', () => { s.el.classList.remove('is-yank'); void s.el.offsetWidth; s.el.classList.add('is-yank'); s.w += 1.8; wake(); CST.sfx('pluck'); });
    s.el.addEventListener('animationend', () => s.el.classList.remove('is-yank'));
  });
  // brushing past the signs with the mouse nudges them like a breeze
  let px = null, pt = 0;
  bar.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || CST.reduced()) return;
    const now = performance.now();
    if (px !== null && now - pt < 80) {
      const vx = (e.clientX - px) / Math.max(8, now - pt); // px per ms
      signs.forEach(s => { const b = s.el.getBoundingClientRect(), d = Math.abs(e.clientX - (b.left + b.width / 2)); if (d < 90) s.w += vx * 0.9 * (1 - d / 90); });
      wake();
    }
    px = e.clientX; pt = now;
  });
  bar.addEventListener('pointerleave', () => { px = null; });
  // a scroll jolts the batten a little
  addEventListener('scroll', () => {
    const d = scrollY - lastScroll; lastScroll = scrollY;
    if (Math.abs(d) > 2) kickAll(Math.max(-0.32, Math.min(0.32, d * 0.0016)));
  }, { passive: true });

  /* ---------- light up the sign of the act on stage ---------- */
  const byId = {};
  signs.forEach(s => { const h = s.el.getAttribute('href'); if (h && h.startsWith('#')) byId[h.slice(1)] = s; });
  const ids = Object.keys(byId), targets = ids.map(id => doc.getElementById(id)).filter(Boolean);
  if (targets.length && 'IntersectionObserver' in window) {
    const vis = new Map();
    const io = new IntersectionObserver(en => {
      en.forEach(e => vis.set(e.target.id, e.isIntersecting));
      let cur = null; ids.forEach(id => { if (vis.get(id)) cur = cur || id; });
      signs.forEach(s => { s.el.classList.remove('is-lit'); s.el.removeAttribute('aria-current'); });
      if (cur) { byId[cur].el.classList.add('is-lit'); byId[cur].el.setAttribute('aria-current', 'location'); }
    }, { rootMargin: '-45% 0px -50% 0px' });
    targets.forEach(t => io.observe(t));
  }
  // the marquee logo glows on click
  const logo = CST.$('.marquee__logo', bar);
  if (logo) logo.addEventListener('click', () => CST.sfx('tada'));
})();
