/* The journey: scrolling pulls nine painted scenes past the stage while a marionette of me walks through them.
   At the end, a little more scrolling makes him climb the mountain to the flag. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, M = CST.marionette;
  const sec = doc.getElementById('journey'); if (!sec || !M) return;
  const pin = sec.querySelector('.journey__pin'), view = sec.querySelector('.journey__view'), track = sec.querySelector('.journey__track');
  const scenes = CST.$$('.scene', track), knotList = sec.querySelector('.knots');
  const N = scenes.length;
  // the mountain path in the last scene, in its SVG's viewBox units (400 x 240)
  const PATH = [[52, 232], [110, 214], [170, 182], [214, 128], [234, 84], [240, 46]];

  const knots = scenes.map((s, i) => {
    const li = doc.createElement('li'), b = doc.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', 'Scene ' + (i + 1) + ': ' + s.querySelector('h3').textContent);
    b.addEventListener('click', () => go(i)); li.appendChild(b); knotList.appendChild(li); return b;
  });
  const cv = doc.createElement('canvas'); cv.className = 'journey__puppet'; cv.setAttribute('aria-hidden', 'true'); view.appendChild(cv);
  const x = cv.getContext('2d');

  let on = false, dist = 0, extra = 0, W = 0, H = 0, dpr = 1, baseFloor = 0, world = null, pup = null, homeX = 0;
  let lastShift = 0, lastClimb = 0, climb = 0, vel = 0, phase = 0, cur = -1, running = false, visible = false, scaleNow = 1;

  function measure() {
    on = !CST.reduced();
    if (!on) { sec.style.height = ''; track.style.transform = ''; track.style.paddingLeft = track.style.paddingRight = ''; scenes.forEach(s => s.classList.remove('is-far')); return; }
    W = view.clientWidth; H = view.clientHeight; dpr = CST.hidpi(cv, W, H, 1.75);
    homeX = W * (W < 760 ? 0.26 : 0.3);
    const sw = scenes[0].offsetWidth;
    track.style.paddingLeft = Math.max(16, homeX - sw / 2) + 'px';
    track.style.paddingRight = Math.max(40, W - homeX - sw / 2) + 'px';
    dist = Math.max(0, track.scrollWidth - W);
    extra = Math.round(innerHeight * 0.55);
    sec.style.height = (pin.offsetHeight + dist + extra + Math.round(innerHeight * 0.12)) + 'px';
    const floorPx = Math.min(74, Math.max(46, innerHeight * 0.08));
    baseFloor = H - floorPx * 0.42;
    const u = Math.max(0.95, Math.min(2.1, H * 0.36 / 128));
    world = new M.World({ g: 640 });
    pup = world.add(new M.Puppet('ciprian', { x: homeX, floor: baseFloor, u, stringLen: (baseFloor + 40) / u - 94, seed: 7 }));
    pup.extra = walk;
    world.settle(240);
    update(true);
  }
  function walk(P, u) {
    const sp = Math.min(1, Math.abs(vel) / 6);
    if (sp < 0.05) return {};
    const s = Math.sin(phase);
    P('knL', 0, -Math.max(0, s) * 13 * sp); P('knR', 0, -Math.max(0, -s) * 13 * sp);
    P('haL', 0, Math.max(0, -s) * 5 * sp); P('haR', 0, Math.max(0, s) * 5 * sp);
    return { dy: -Math.abs(s) * 2.2 * u * sp };
  }
  function scrolled() { return -(sec.getBoundingClientRect().top - CST.headerH()); }
  function update(force) {
    if (!on) return;
    const s = scrolled(), sh = Math.max(0, Math.min(dist, s));
    climb = Math.max(0, Math.min(1, (s - dist) / extra));
    if (sh !== lastShift || force) { track.style.transform = `translate3d(${-sh}px,0,0)`; vel += (sh - lastShift) * 0.6; lastShift = sh; }
    if (climb !== lastClimb) { vel += (climb - lastClimb) * 260; lastClimb = climb; }
    // the scene whose middle is nearest the puppet is the one on stage
    const vl = view.getBoundingClientRect().left;
    let best = 0, bd = 1e9;
    scenes.forEach((sc, i) => { const r = sc.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - (vl + homeX)); if (d < bd) { bd = d; best = i; } });
    if (best !== cur || force) {
      cur = best;
      knots.forEach((k, i) => { k.classList.toggle('is-past', i < cur); if (i === cur) k.setAttribute('aria-current', 'step'); else k.removeAttribute('aria-current'); });
      scenes.forEach((sc, i) => sc.classList.toggle('is-far', i !== cur));
    }
  }
  // where the mountain path is on screen right now
  function pathPoint(t) {
    const svg = scenes[N - 1].querySelector('svg'); if (!svg) return null;
    const r = svg.getBoundingClientRect(), vr = view.getBoundingClientRect();
    const k = Math.min(r.width / 400, r.height / 240), ox = r.left - vr.left + (r.width - 400 * k) / 2, oy = r.top - vr.top + (r.height - 240 * k);
    const segs = PATH.length - 1, f = t * segs, i = Math.min(segs - 1, Math.floor(f)), q = f - i;
    const a = PATH[i], b = PATH[i + 1];
    return { x: ox + (a[0] + (b[0] - a[0]) * q) * k, y: oy + (a[1] + (b[1] - a[1]) * q) * k };
  }
  function frame() {
    if (!running) return;
    update();
    vel *= 0.86; phase += Math.min(0.5, Math.abs(vel) * 0.045);
    if (Math.abs(vel) > 0.3) pup.facing = vel < 0 ? -1 : 1;
    // targets for the marks; the puppet glides toward them so a jumpy scroll never yanks him
    let tx = homeX, ty = baseFloor, ts = 1;
    if (climb > 0) {
      const e = climb * climb * (3 - 2 * climb), p = pathPoint(e);
      if (p) { const ent = Math.min(1, climb * 4); tx = homeX + (p.x - homeX) * ent; ty = baseFloor + (p.y - baseFloor) * ent; ts = 1 - 0.62 * e; }
    }
    pup.home.x += (tx - pup.home.x) * 0.12; pup.floor += (ty - pup.floor) * 0.12; scaleNow += (ts - scaleNow) * 0.12;
    const scale = scaleNow;
    world.step(1 / 60);
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const b = pup.pts, fx = (b.ftL.x + b.ftR.x) / 2, fy = pup.floor;
    const T = q => ({ x: fx + (q.x - fx) * scale, y: fy + (q.y - fy) * scale });
    x.strokeStyle = 'rgba(255,238,206,.42)'; x.lineWidth = Math.max(1, 0.45 * pup.u);
    pup.strings.forEach(s => { const t = T(s.to); x.beginPath(); x.moveTo(s.ax, s.ay); x.lineTo(t.x, t.y); x.stroke(); });
    if (scale > 0.97) { x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(fx, fy + 1, 20 * pup.u, 3.5 * pup.u, 0, 0, 7); x.fill(); }
    x.save(); x.translate(fx, fy); x.scale(scale, scale); x.translate(-fx, -fy);
    pup.draw(x, { strings: false });
    x.restore();
    requestAnimationFrame(frame);
  }
  function start() { if (running || !on || !visible || doc.hidden) return; running = true; requestAnimationFrame(frame); }
  function stop() { running = false; }

  function go(i) {
    const sc = scenes[i]; if (!sc) return;
    if (!on) { sc.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const target = Math.max(0, Math.min(dist, sc.offsetLeft + sc.offsetWidth / 2 - homeX));
    const secTop = sec.getBoundingClientRect().top + scrollY;
    scrollTo({ top: secTop - CST.headerH() + target + (i === N - 1 ? extra : 0), behavior: 'smooth' });
  }
  scenes.forEach((sc, i) => sc.addEventListener('focusin', () => { if (on && cur !== i) go(i); }));

  addEventListener('scroll', () => { if (on && visible) update(); }, { passive: true });
  new IntersectionObserver(en => { visible = en[0].isIntersecting; if (visible) start(); else stop(); }, { rootMargin: '100px 0px' }).observe(sec);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) stop(); else start(); });
  doc.addEventListener('cst:settings', () => { measure(); if (on) start(); else stop(); });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 150); });
  const init = () => { measure(); start(); };
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(init); else init();
  doc.addEventListener('cst:booted', () => setTimeout(measure, 50));
  CST.journey = { go, metrics: () => ({ dist, extra }) };
})();
