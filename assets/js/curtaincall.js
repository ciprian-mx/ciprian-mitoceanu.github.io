/* The curtain call: the cast bows when the footer comes on stage. Applaud and roses land on the boards. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, M = CST.marionette;
  const foot = doc.querySelector('.curtaincall'); if (!foot || !M) return;
  const stg = foot.querySelector('.curtaincall__stage'), cv = stg.querySelector('canvas'), x = cv.getContext('2d');
  const btn = foot.querySelector('[data-applaud]'), countEl = foot.querySelector('[data-roses]');
  let W = 0, H = 0, dpr = 1, floorY = 0, world = null, cast = [], roses = [], running = false, visible = false, bowed = false, gusSpin = 0;
  let total = CST.store.get('roses', 0); countEl.textContent = total;

  function build() {
    W = stg.clientWidth; H = stg.clientHeight; dpr = CST.hidpi(cv, W, H, 1.75);
    floorY = H - Math.max(64, H * 0.19);
    const u = Math.max(0.95, Math.min(2.1, (floorY - 40) * 0.68 / 128, W / 480));
    const SL = (floorY + 50) / u - 94;
    world = new M.World({ g: 640 });
    const xs = W < 640 ? [0.16, 0.42, 0.68, 0.88] : [0.24, 0.42, 0.6, 0.76];
    cast = ['wizard', 'ciprian', 'chef', 'footballer'].map((k, i) => world.add(new M.Puppet(k, { x: W * xs[i], floor: floorY, u, stringLen: SL, seed: i * 3 })));
    cast[1].holdsBar = true;
    cast.push(world.add(new M.Puppet('bot', { x: 0, floor: floorY, u: u * 0.48, dangle: 6, autoLen: true, parent: { puppet: cast[1], point: 'haR', dx: 0, dy: 1 } })));
    world.settle(300);
    roses = roses.filter(r => r.landed).map(r => Object.assign(r, { x: r.fx * W, y: floorY + r.fy })).slice(-80);
  }
  function bowAll(withSound) {
    cast.forEach((p, i) => setTimeout(() => p.act('bow'), i * 160));
    gusSpin = 1.2; bowed = true;
    if (withSound) CST.sfx('applause');
  }
  function throwRoses(n) {
    for (let i = 0; i < n; i++) {
      const tx = W * (0.15 + Math.random() * 0.7), sx = tx + (Math.random() - 0.5) * W * 0.4;
      roses.push({ x: sx, y: H + 20, vx: (tx - sx) / 0.9, vy: -(H * 1.35 + Math.random() * 60), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, landed: false, delay: i * 0.12, fx: 0, fy: 0 });
    }
  }
  function drawRose(r) {
    x.save(); x.translate(r.x, r.y); x.rotate(r.rot); x.scale(1.5, 1.5);
    x.strokeStyle = '#2f6b2f'; x.lineWidth = 2; x.beginPath(); x.moveTo(-10, 0); x.lineTo(6, 0); x.stroke();
    x.fillStyle = '#3f8a3a'; x.beginPath(); x.ellipse(-3, -3, 3.5, 1.6, -0.6, 0, 7); x.fill();
    x.fillStyle = '#c21f35'; x.beginPath(); x.arc(9, 0, 5, 0, 7); x.fill(); x.fillStyle = '#8e1426'; x.beginPath(); x.arc(9, 0, 2.4, 0, 7); x.fill();
    x.restore();
  }
  function draw(dt) {
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bgr = x.createLinearGradient(0, 0, 0, floorY); bgr.addColorStop(0, '#1a0609'); bgr.addColorStop(1, '#3a0d16');
    x.fillStyle = bgr; x.fillRect(0, 0, W, floorY);
    for (let fx = 0; fx < W; fx += 46) { const g = x.createLinearGradient(fx, 0, fx + 46, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(fx, 0, 46, floorY); }
    const sp = x.createRadialGradient(W / 2, floorY, 10, W / 2, floorY - 40, W * 0.5); sp.addColorStop(0, 'rgba(255,214,150,.22)'); sp.addColorStop(1, 'rgba(255,214,150,0)');
    x.fillStyle = sp; x.fillRect(0, 0, W, floorY);
    const fl = x.createLinearGradient(0, floorY, 0, H); fl.addColorStop(0, '#5b3a21'); fl.addColorStop(1, '#2b180b');
    x.fillStyle = fl; x.fillRect(0, floorY, W, H - floorY);
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1; for (let i = 0; i < W; i += 60) { x.beginPath(); x.moveTo(i, floorY); x.lineTo(i - (i - W / 2) * 0.3, H); x.stroke(); }
    x.fillStyle = '#e3ae47'; x.fillRect(0, floorY, W, 2);
    // shadows + cast
    x.fillStyle = 'rgba(0,0,0,.35)';
    cast.forEach(p => { if (p.parent) return; const b = p.pts; x.beginPath(); x.ellipse((b.ftL.x + b.ftR.x) / 2, floorY + 2, 20 * p.u, 3.6 * p.u, 0, 0, 7); x.fill(); });
    cast.forEach(p => p.draw(x));
    // Gus takes his own bow on the right
    const u = cast[0].u * 0.85, gx = W * (W < 640 ? 0.95 : 0.88), gy = floorY - 10 * u;
    if (gusSpin > 0) { gusSpin = Math.max(0, gusSpin - dt); }
    x.save(); x.translate(gx, gy); x.scale(gusSpin > 0 ? Math.cos((1.2 - gusSpin) * 10) : 1, 1); M.drawGus(x, 0, 0, u, world.t, { tomato: true }); x.restore();
    // roses
    roses.forEach(r => {
      if (r.delay > 0) { r.delay -= dt; return; }
      if (!r.landed) {
        r.vy += H * 2.9 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt;
        if (r.vy > 0 && r.y >= floorY + 6) { r.landed = true; r.y = floorY + 4 + Math.random() * (H - floorY - 14); r.rot = (Math.random() - 0.5) * 0.8; r.fx = r.x / W; r.fy = r.y - floorY; }
      }
      drawRose(r);
    });
    if (roses.length > 90) roses.splice(0, roses.length - 90);
  }
  let lastT = 0;
  function frame(t) {
    if (!running) return;
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016; lastT = t;
    world.step(dt); draw(dt); requestAnimationFrame(frame);
  }
  function start() { if (running || !visible || doc.hidden) return; if (CST.reduced()) { world.settle(60); draw(0); return; } running = true; lastT = 0; requestAnimationFrame(frame); }
  function stop() { running = false; }

  btn.addEventListener('click', () => {
    total += 3; CST.store.set('roses', total); countEl.textContent = total;
    if (CST.reduced()) { CST.sfx('applause'); return; }
    throwRoses(3); bowAll(true);
  });
  new IntersectionObserver(en => {
    visible = en[0].isIntersecting;
    if (visible) { start(); if (!bowed && en[0].intersectionRatio > 0.35 && !CST.reduced()) setTimeout(() => bowAll(false), 300); }
    else stop();
  }, { threshold: [0, 0.4] }).observe(stg);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) stop(); else start(); });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { build(); if (!running) { world.settle(30); draw(0); } }, 150); });
  build(); world.settle(30); draw(0);
})();
