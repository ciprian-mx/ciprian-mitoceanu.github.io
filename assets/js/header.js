/* The header: a strip of cardboard with a bunting garland. The garland is a rope (Verlet), the little flags flap
   on it, and the nav tags hang from it on threads as pendulums: brush them, scroll, or click and they swing.
   Also: dropdowns, page actions, sound, and a paper clock showing the time in Bucharest. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, Pp = CST.paper, Ph = CST.phys;
  const bar = doc.querySelector('.marquee'); if (!bar) return;
  if (CST.cutLetters) CST.cutLetters();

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

  /* ---------- the paper clock: Bucharest time, hands that spring into place ---------- */
  const clock = CST.$('[data-clock]', bar), hh = CST.$('.hand--h', bar), mm = CST.$('.hand--m', bar);
  if (clock) {
    let fmt; try { fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) { fmt = null; }
    const upd = () => {
      const s = fmt ? fmt.format(new Date()) : new Date().toTimeString().slice(0, 5); clock.textContent = s;
      const [h, m] = s.split(':').map(Number);
      if (hh) hh.style.transform = `rotate(${((h % 12) + m / 60) * 30}deg)`; if (mm) mm.style.transform = `rotate(${m * 6}deg)`;
    };
    upd(); setInterval(upd, 20000);
    const face = CST.$('.showtime', bar);
    if (face) face.addEventListener('click', () => { if (CST.reduced()) return; if (mm) mm.style.transform = `rotate(${720 + Math.random() * 360}deg)`; CST.sfx('ring'); setTimeout(upd, 700); });
  }

  /* ---------- loose header pieces: the logo and the tools hang from brass pins ---------- */
  if (CST.toys) {
    CST.toys.add(CST.$('.marquee__logo', bar), 'swing', { lit: true, k: 60, c: 3, brush: 0.6 });
    CST.$$('.tool, .showtime', bar).forEach(t => CST.toys.add(t, 'swing', { lit: true, k: 70, c: 3.4, brush: 0.7 }));
  }
  const logo = CST.$('.marquee__logo', bar);
  if (logo) logo.addEventListener('click', () => CST.sfx('tada'));

  /* ---------- the bunting: a rope, flags and hanging tags ---------- */
  const cv = CST.$('.bunting', bar), tags = CST.$$('.tag', bar).map((el, i) => ({ el, li: el.parentNode, a: 0, w: 0, seed: i * 1.7, ax: 0, ay: 0, vx: 0 }));
  if (!cv || !Ph) return;
  const FLAGS = ['#d8483e', '#f6c445', '#3d6fbf', '#5aa858', '#f2a0b8', '#ee8a3a', '#9d82d1'];
  let rope = null, W = 0, H = 0, dpr = 1, flags = [], running = false, lastT = 0, navOn = true;
  const nav = CST.$('.rigging', bar);
  function build() {
    W = bar.clientWidth; H = cv.clientHeight; dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const n = Math.max(24, Math.round(W / 26));
    rope = new Ph.Rope({ x0: -6, y0: 9, x1: W + 6, y1: 9, segments: n, length: (W + 12) * 1.005, g: 900, damp: 0.975 });
    const step = (W + 12) / n;
    rope.pts.forEach((p, i) => { const x = -6 + i * step; if (i === 0 || i === n || i % Math.max(6, Math.round(260 / step)) === 0) { p.pin = true; p.x = x; p.y = 7; p.px = x; p.py = 7; } });
    for (let i = 0; i < 400; i++) rope.step(1 / 60);
    flags = [];
    const r = Pp.rng(3);
    for (let i = 0; i < n; i++) if (i % 2 === 0) flags.push({ i, c: FLAGS[(i / 2) % FLAGS.length], a: 0, w: 0, len: 13 + r() * 5 });
    navOn = !!nav && getComputedStyle(nav).visibility !== 'hidden';
    tags.forEach(t => { const lr = t.li.getBoundingClientRect(), br = bar.getBoundingClientRect(); t.x = lr.left - br.left + lr.width / 2; });
    draw();
  }
  function ropeAt(x) { const n = rope.n, f = Math.max(0, Math.min(n - 0.001, (x + 6) / ((W + 12) / n))), i = Math.floor(f), k = f - i, a = rope.pts[i], b = rope.pts[i + 1]; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, vx: (a.x - a.px) * (1 - k) + (b.x - b.px) * k, vy: (a.y - a.py) * (1 - k) + (b.y - b.py) * k }; }
  function step(dt) {
    rope.step(dt);
    flags.forEach(f => { const a = rope.pts[f.i], b = rope.pts[f.i + 1]; const vx = ((a.x - a.px) + (b.x - b.px)) * 30; f.w += (-30 * f.a - 3 * f.w - vx * 0.08) * dt; f.a += f.w * dt; });
    let moving = rope.awake > 0;
    tags.forEach(t => {
      const p = ropeAt(t.x), ax = (p.vx * 60 - t.vx) / Math.max(dt, 0.008); t.vx = p.vx * 60;
      t.w += (-26 * Math.sin(t.a) - 2.6 * t.w - ax * 0.0009) * dt; t.a += t.w * dt; t.a = Math.max(-0.7, Math.min(0.7, t.a));
      t.ay = p.y - 9;
      if (Math.abs(t.w) > 0.004 || Math.abs(t.a) > 0.003) moving = true;
      const tf = `translate(${(p.x - t.x).toFixed(2)}px, ${t.ay.toFixed(2)}px) rotate(${t.a.toFixed(4)}rad)`;
      if (t.el._tf !== tf) { t.el._tf = tf; t.el.style.transform = tf; }
    });
    flags.forEach(f => { if (Math.abs(f.w) > 0.004) moving = true; });
    return moving;
  }
  function draw() {
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const P = rope.pts;
    // threads from the rope down to each tag
    if (navOn) tags.forEach(t => { const p = ropeAt(t.x), top = 24 + t.ay; Pp.thread(x, p.x, p.y, p.x + Math.sin(t.a) * 4, top, { w: 1.1 }); });
    // flags
    flags.forEach((f, k) => {
      const a = P[f.i], b = P[f.i + 1], ang = Math.atan2(b.y - a.y, b.x - a.x) + f.a, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (navOn && tags.some(t => Math.abs(t.x - mx) < 40)) return;
      x.save(); x.translate(mx, my); x.rotate(ang);
      const w = Math.hypot(b.x - a.x, b.y - a.y) * 0.95;
      Pp.piece(x, [[-w / 2, 0], [w / 2, 0], [0, f.len]], f.c, { grain: 0.5, edgeW: 1, shadow: { x: 1, y: 2, blur: 2, a: 0.3 } });
      x.restore();
    });
    // the rope itself, and a brass pin wherever it is nailed up
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = 'rgba(60,40,25,.25)'; x.lineWidth = 3.4; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p.x, p.y + 1.5) : x.moveTo(p.x, p.y + 1.5)); x.stroke();
    x.strokeStyle = '#efe3c8'; x.lineWidth = 2.2; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.stroke();
    x.strokeStyle = 'rgba(160,130,90,.6)'; x.lineWidth = 1; x.setLineDash([2, 3]); x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.stroke();
    x.restore();
    P.forEach(p => { if (p.pin && p.x > 0 && p.x < W) Pp.fastener(x, p.x, p.y, 3.6); });
  }
  function frame(t) {
    const dt = lastT ? Math.min(0.033, (t - lastT) / 1000) : 1 / 60; lastT = t;
    const moving = step(dt); draw();
    if (moving) requestAnimationFrame(frame); else { running = false; }
  }
  function wake() { if (!running && !CST.reduced() && rope) { running = true; lastT = 0; requestAnimationFrame(frame); } }
  // brushing past with the mouse is a breeze; a click yanks a tag; a scroll jolts the whole garland
  let px = null, pt = 0;
  bar.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || CST.reduced() || !rope) return;
    const now = performance.now(), br = bar.getBoundingClientRect(), lx = e.clientX - br.left, ly = e.clientY - br.top;
    if (px !== null && now - pt < 90) {
      const vx = (e.clientX - px) / Math.max(8, now - pt) * 16;
      rope.push(lx, ly, -vx * 40, 0, 70);
      tags.forEach(t => { const d = Math.abs(lx - t.x); if (d < 70) t.w += vx * 0.07 * (1 - d / 70); });
      wake();
    }
    px = e.clientX; pt = now;
  });
  bar.addEventListener('pointerleave', () => { px = null; });
  tags.forEach(t => t.el.addEventListener('click', () => {
    if (CST.reduced() || !rope) return; t.w += (Math.random() < 0.5 ? -1 : 1) * 3.2; const i = Math.round((t.x + 6) / ((W + 12) / rope.n)); const p = rope.pts[i]; if (p && !p.pin) p.py -= 7; CST.sfx('pluck'); wake();
  }));
  let lastScroll = scrollY;
  addEventListener('scroll', () => {
    const d = scrollY - lastScroll; lastScroll = scrollY;
    if (!rope || Math.abs(d) < 3 || CST.reduced()) return;
    const k = Math.max(-5, Math.min(5, d * 0.06));
    rope.pts.forEach((p, i) => { if (!p.pin) p.py += k * Math.sin(i * 0.37); });
    tags.forEach((t, i) => { t.w += k * 0.12 * (i % 2 ? 1 : -1); });
    wake();
  }, { passive: true });
  let rt; const rebuild = () => { clearTimeout(rt); rt = setTimeout(() => { tags.forEach(t => { t.el.style.transform = ''; t.el._tf = ''; t.a = 0; t.w = 0; }); build(); wake(); }, 120); };
  addEventListener('resize', rebuild);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(rebuild);
  build();
  doc.addEventListener('cst:booted', () => { if (!rope) return; rope.pts.forEach((p, i) => { if (!p.pin) p.py -= 6 * Math.sin(i * 0.5); }); tags.forEach((t, i) => { t.w += (i % 2 ? 2 : -2); }); wake(); });

  /* ---------- the tag of the act on stage stands out ---------- */
  const byId = {};
  tags.forEach(t => { const h = t.el.getAttribute('href'); if (h && h.startsWith('#')) byId[h.slice(1)] = t; });
  const ids = Object.keys(byId), targets = ids.map(id => doc.getElementById(id)).filter(Boolean);
  if (targets.length && 'IntersectionObserver' in window) {
    const vis = new Map();
    const io = new IntersectionObserver(en => {
      en.forEach(e => vis.set(e.target.id, e.isIntersecting));
      let cur = null; ids.forEach(id => { if (vis.get(id)) cur = cur || id; });
      tags.forEach(t => t.el.removeAttribute('aria-current'));
      if (cur) { byId[cur].el.setAttribute('aria-current', 'location'); byId[cur].w += 1.5; wake(); }
    }, { rootMargin: '-45% 0px -50% 0px' });
    targets.forEach(t => io.observe(t));
  }
})();
