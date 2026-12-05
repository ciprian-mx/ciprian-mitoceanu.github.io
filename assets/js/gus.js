/* Easter egg: Gus the hamster. Type "gus", use the Konami code, knock on the trapdoor in the stage floor, or find his burrow in the pixel play. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, px = CST.px;
  const runner = CST.el('canvas', { class: 'gus-runner', 'aria-hidden': 'true' });
  const RW = 56, RH = 44, rdpr = Math.min(2, window.devicePixelRatio || 1);
  runner.width = RW * rdpr; runner.height = RH * rdpr; runner.style.width = RW + 'px'; runner.style.height = RH + 'px';
  runner.style.display = 'none';
  doc.body.appendChild(runner);
  const rx = runner.getContext('2d');
  let pos = { x: -60, y: innerHeight - 120 }, goal = null, mode = 'idle', following = false, ptr = { x: innerWidth / 2, y: innerHeight / 2 }, dir = 1, eatT = 0, onArrive = null;
  const tomatoes = () => CST.store.get('tomatoes', 0);

  /* a paper Gus with googly eyes: he hops while he runs and holds a tomato while he eats */
  function frame(kind, t) {
    const M = CST.marionette; rx.setTransform(rdpr, 0, 0, rdpr, 0, 0); rx.clearRect(0, 0, RW, RH);
    if (!M) { px.draw(rx, kind === 'run' ? (Math.floor(t / 90) % 2 ? 'GUS_A' : 'GUS_B') : 'GUS_A', 21, 17, dir < 0); return; }
    const hop = kind === 'run' ? Math.abs(Math.sin(t / 70)) * 5 : 0;
    rx.save(); rx.translate(RW / 2, RH / 2 + 5 - hop); if (dir < 0) rx.scale(-1, 1); rx.rotate(kind === 'run' ? Math.sin(t / 70) * 0.14 : 0);
    M.drawGus(rx, 0, 0, 1.5, t / 1000, { tomato: kind === 'eat' }); rx.restore();
  }
  function place() { runner.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y)}px)`; }
  const tick = CST.tick(function (dt, t) {
    if (following) goal = { x: ptr.x - 28, y: ptr.y + 18 };
    if (goal) {
      const dx = goal.x - pos.x, dy = goal.y - pos.y, d = Math.hypot(dx, dy);
      if (d > 6) {
        const sp = Math.min(d, (following ? 0.42 : 0.55) * dt);
        pos.x += (dx / d) * sp; pos.y += (dy / d) * sp; dir = dx >= 0 ? 1 : -1;
        frame('run', t); place(); return;
      }
      if (!following) { goal = null; const cb = onArrive; onArrive = null; if (cb) cb(); }
    }
    eatT -= dt;
    frame(eatT > 0 ? 'eat' : 'idle', t); place();
    if (!following && !goal && eatT <= 0 && mode === 'leaving') { runner.style.display = 'none'; tick.stop(); mode = 'idle'; }
  }, 30);

  function show(from) {
    runner.style.display = 'block';
    if (from) { pos = { x: from.x, y: from.y }; } else { pos = { x: -60, y: innerHeight - 140 }; }
    place(); tick.start();
  }
  function startPoint() {
    const hole = doc.querySelector('.stage__trapdoor');
    if (hole) { const r = hole.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight && r.width) return { x: r.left - 8, y: r.top - 6 }; }
    return { x: -60, y: innerHeight - 140 };
  }
  function runTo(x, y, cb) { goal = { x, y }; onArrive = cb; mode = 'running'; }

  function feed() {
    const n = tomatoes() + 1; CST.store.set('tomatoes', n);
    const out = doc.querySelector('[data-gus-count]'); if (out) out.textContent = n;
    eatT = 1600; CST.sfx('squeak');
    const lines = ['Gus approves.', 'Om nom. Compute restored.', 'Gus is now 3% faster on the wheel.', 'That tomato has been fine-tuned into a happy hamster.', 'Gus: "more."'];
    CST.toast(lines[(n - 1) % lines.length], 'assets/img/icons/gus.png');
    if (runner.style.display === 'none') { show(startPoint()); runTo(innerWidth * 0.5 - 28, innerHeight - 150); }
  }
  function setFollow(v) {
    following = v; doc.documentElement.classList.toggle('gus-follow', v);
    if (v) { if (runner.style.display === 'none') show(startPoint()); mode = 'following'; CST.toast('Gus is following you. Type "gus" again to send him home.', 'assets/img/icons/gus.png'); }
    else { mode = 'leaving'; runTo(-80, pos.y); }
    const b = doc.querySelector('[data-gus-follow]'); if (b) { b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Send Gus home' : 'Let Gus follow me'; }
  }
  addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
  addEventListener('pointerdown', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });

  function openApp() {
    const first = !CST.store.get('foundGus', false);
    CST.store.set('foundGus', true);
    const body = CST.el('div', { class: 'gus-app' });
    body.innerHTML = `
      <figure><img src="assets/img/photos/gus.webp" alt="Gus, a small grey and white hamster, holding a piece of red tomato" width="225" height="246"><figcaption>Gus, mid-snack</figcaption></figure>
      <div>
        <h2>Gus</h2>
        <dl>
          <dt>Billing</dt><dd>Understudy and Chief Compute Officer</dd>
          <dt>Role</dt><dd>Powers the strings: one wheel, about three rpm</dd>
          <dt>Diet</dt><dd>Tomatoes, sunflower seeds, attention</dd>
          <dt>Known for</dt><dd>The "1x hamster" in the rehearsal log. That's him.</dd>
          <dt>Tomatoes from you</dt><dd><span data-gus-count>${tomatoes()}</span></dd>
        </dl>
        <div class="btn-row">
          <button class="btn btn--primary" type="button" data-gus-feed>Give Gus a tomato</button>
          <button class="btn" type="button" data-gus-follow aria-pressed="${following}">${following ? 'Send Gus home' : 'Let Gus follow me'}</button>
        </div>
      </div>`;
    body.querySelector('[data-gus-feed]').addEventListener('click', feed);
    body.querySelector('[data-gus-follow]').addEventListener('click', () => setFollow(!following));
    CST.win.open({ title: "Gus's dressing room", body, focus: '[data-gus-feed]', onClose: () => { if (!following && runner.style.display !== 'none') { mode = 'leaving'; runTo(-80, pos.y); } } });
    if (first) setTimeout(() => CST.toast('Achievement unlocked: you found Gus.', 'assets/img/icons/gus.png'), 400);
  }
  function summon() {
    if (CST.win.stack.length) { openApp(); return; }
    if (following) { setFollow(false); return; }
    CST.sfx('squeak');
    if (CST.reduced()) { openApp(); return; }
    show(startPoint());
    runTo(innerWidth * 0.5 - 28, innerHeight - 160, () => { eatT = 900; setTimeout(openApp, 650); });
  }
  CST.gus = { open: summon, app: openApp, feed, follow: setFollow };
  CST.onSecret('gus', summon);
  CST.onSecret('konami', () => { CST.toast('Konami code accepted. Releasing the hamster.', 'assets/img/icons/gus.png'); summon(); });
  doc.addEventListener('click', e => { if (e.target.closest('[data-gus]')) { e.preventDefault(); summon(); } });
  doc.addEventListener('cst:gus', summon);
})();
