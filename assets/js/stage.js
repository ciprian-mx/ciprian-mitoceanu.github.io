/* The hero stage: a painted backdrop, a wooden floor with footlights and a cast of marionettes you can drag and poke. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, M = CST.marionette;
  const stage = doc.querySelector('.stage'); if (!stage || !M) return;
  const cv = stage.querySelector('.stage__canvas'), x = cv.getContext('2d');
  const bill = stage.querySelector('.bill');
  const bubble = stage.querySelector('.stage__bubble'), bubbleP = bubble.querySelector('p'), bubbleBtn = bubble.querySelector('button');
  const castBtns = CST.$$('.cast', stage), trap = stage.querySelector('.stage__trapdoor'), hint = stage.querySelector('.stage__hint');

  const QUIPS = {
    ciprian: [
      { t: "I don't control the AI. I just make very strong suggestions, with strings." },
      { t: 'Every agent on this stage has a string. I hold the other end.' },
      { t: "Go ahead, drag me around. I've survived worse code reviews." },
      { t: 'The little robot is my AI agent. It does the clever part; I keep hold of the strings.' }
    ],
    bot: [
      { t: 'BEEP. I am 98% confident. Historically, I am right 41% of the time.', a: { label: 'Play Risk gate', game: 'riskgate' } },
      { t: 'I wanted to trade everything. A YAML file said no.' },
      { t: "My strings are made of YAML. Please don't ask." }
    ],
    wizard: [
      { t: 'Minodor? Sounds like one of us.' },
      { t: 'You shall not push to main!' },
      { t: "He's watched our films more times than he's opened his lecture notes." }
    ],
    chef: [
      { t: 'Taste, adjust, repeat. Same loop as gradient descent.' },
      { t: "You can't git revert a risotto." },
      { t: 'Second breakfast is served.' }
    ],
    footballer: [
      { t: 'His penalties were predictable, so he built a goalkeeper that learns them.', a: { label: 'Take a penalty', game: 'penalty' } },
      { t: 'Watch the ball. It has its own physics engine. Well, ten lines of one.' },
      { t: 'Number 10, because playmakers pull the strings too.' }
    ]
  };
  const TRICK = { ciprian: 'conduct', bot: 'dance', wizard: 'cast', chef: 'flip', footballer: 'kick' };
  const SOUND = { ciprian: 'tada', bot: 'blip', wizard: 'bell', chef: 'drip', footballer: 'thud' };
  const quipAt = {};

  let W = 0, H = 0, dpr = 1, floorY = 0, backY = 0, frontY = 0, region = null, world = null, ball = null, P = {}, bg = null;
  let pointer = { x: null, y: null }, spot = { x: 0, tx: 0, on: 0 }, ballRest = 0;
  let gus = null, running = false, visible = true, inWorld = false, entered = false;
  const booting = () => doc.documentElement.classList.contains('booting');

  /* ---------------- layout + cast ---------------- */
  function build() {
    W = stage.clientWidth; H = stage.clientHeight;
    dpr = CST.hidpi(cv, W, H, W > 1600 ? 1.35 : 1.6);
    const narrow = W <= 900;
    const cw = narrow ? Math.max(30, W * 0.07) : Math.min(118, Math.max(30, W * 0.07));
    const top = narrow ? bill.offsetTop + bill.offsetHeight + 24 : CST.headerH() + 70;
    floorY = narrow ? H - Math.max(36, H * 0.06) : Math.round(H * 0.875);
    backY = floorY - Math.max(26, H * 0.06); frontY = Math.min(H - 14, floorY + Math.max(20, H * 0.05));
    const x0 = narrow ? cw + 14 : bill.offsetLeft + bill.offsetWidth + Math.max(44, W * 0.035), x1 = W - cw - (narrow ? 14 : 40);
    region = { x0, x1, top };
    const rw = x1 - x0, avail = floorY - top;
    let u = Math.min(avail * 0.5 / 128, rw / 205, 2.9); u = Math.max(1.1, u);
    const SL = (floorY - (4.6 + 3 + 40 + 46) * u + 60) / u; // strings reach just above the top edge
    world = new M.World({ g: 640 });
    const add = (kind, fx, o) => world.add(new M.Puppet(kind, Object.assign({ x: x0 + rw * fx, floor: floorY, u, stringLen: SL, seed: Math.random() * 10 }, o || {})));
    P = {};
    P.wizard = add('wizard', 0.1, { u: u * 0.94 });
    P.ciprian = add('ciprian', 0.38); P.ciprian.holdsBar = true;
    P.bot = world.add(new M.Puppet('bot', { x: 0, floor: floorY, u: u * 0.48, seed: 2, dangle: 6, autoLen: true, parent: { puppet: P.ciprian, point: 'haR', dx: 0, dy: 1 } }));
    P.chef = add('chef', 0.7, { u: u * 0.95 });
    P.footballer = add('footballer', 0.93);
    ball = new M.Ball(P.footballer.home.x - 14 * u, floorY - 5.2 * u, 5.2 * u);
    world.settle(360);
    trapPos();
    paintBackdrop(narrow, cw);
    dropping = [];
    if (booting() && !entered) hideCast();
  }
  // before the curtain opens the cast waits up in the flies; then each puppet is lowered on its strings as a whole
  let dropping = [];
  function hideCast() {
    const dy = -H * 1.1; dropping = [];
    ['wizard', 'ciprian', 'chef', 'footballer'].forEach(k => { const p = P[k]; p.shift(0, dy); if (k === 'ciprian') P.bot.shift(0, dy); p.drag = { x: p.bar.x, y: p.bar.y }; dropping.push({ p, off: -dy, from: -dy, delay: 0, dur: 1 }); });
  }
  function dropIn() {
    entered = true;
    const delays = { wizard: 0.55, ciprian: 0.8, chef: 1.0, footballer: 1.15 };
    dropping.forEach(d => { d.t0 = world.t + delays[d.p.kind]; d.dur = 1.3; });
    setTimeout(() => { if (P.ciprian) P.ciprian.act('hop'); }, 2600);
  }
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  function lower() {
    if (!dropping.length) return;
    dropping = dropping.filter(d => {
      if (d.t0 === undefined) return true;
      const e = Math.max(0, Math.min(1, (world.t - d.t0) / d.dur)), off = d.from * (1 - easeOut(e)), delta = off - d.off;
      if (delta) { d.p.shift(0, -delta); if (d.p.kind === 'ciprian') P.bot.shift(0, -delta); d.off = off; }
      d.p.drag = { x: d.p.bar.x, y: d.p.bar.y };
      if (e >= 1) { d.p.drag = null; d.p.act('nod'); return false; }
      return true;
    });
  }
  function trapPos() {
    const u = P.ciprian.u, tx = region.x0 + (region.x1 - region.x0) * 0.255, ty = floorY + (frontY - floorY) * 0.35;
    region.trap = { x: tx, y: ty, w: 26 * u, h: 7 * u };
    Object.assign(trap.style, { left: tx - 13 * u + 'px', top: ty - 4 * u + 'px', width: 26 * u + 'px', height: 9 * u + 'px' });
  }

  /* ---------------- the painted backdrop (rendered once per resize) ---------------- */
  function paintBackdrop(narrow, cw) {
    bg = CST.px.canvas(cv.width, cv.height); const g = bg.getContext('2d'); g.scale(dpr, dpr);
    const rnd = CST.px.rng(2026);
    const sky = g.createLinearGradient(0, 0, 0, backY);
    sky.addColorStop(0, '#0a0d24'); sky.addColorStop(0.45, '#161d4a'); sky.addColorStop(0.8, '#33285a'); sky.addColorStop(1, '#53304f');
    g.fillStyle = sky; g.fillRect(0, 0, W, backY + 2);
    for (let i = 0; i < 160; i++) { const sx = rnd() * W, sy = rnd() * backY * 0.72, r = rnd() < 0.12 ? 1.6 : 0.9; g.globalAlpha = 0.35 + rnd() * 0.6; g.fillStyle = rnd() < 0.2 ? '#ffe9b0' : '#f3efff'; g.beginPath(); g.arc(sx, sy, r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // the moon
    const mx = narrow ? W * 0.78 : W - cw - Math.max(90, W * 0.1), my = narrow ? region.top + 40 : H * 0.24, mr = Math.max(22, H * 0.045);
    const glow = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 4); glow.addColorStop(0, 'rgba(255,236,190,.28)'); glow.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = glow; g.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
    g.fillStyle = '#f6edd0'; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    g.fillStyle = '#e4d6b2'; [[-0.3, -0.2, 0.22], [0.3, 0.15, 0.16], [-0.05, 0.4, 0.12]].forEach(([a, b, r]) => { g.beginPath(); g.arc(mx + a * mr, my + b * mr, r * mr, 0, 7); g.fill(); });
    // painted mountains (flats), far then near
    const ridge = (base, amp, col, rim, seed, step) => {
      const r2 = CST.px.rng(seed); g.beginPath(); g.moveTo(0, base); let xx = 0; const pts = [];
      while (xx <= W + step) { const y = base - amp * (0.35 + r2() * 0.65); pts.push([xx, y]); xx += step * (0.7 + r2() * 0.6); }
      pts.forEach((p, i) => { if (i === 0) g.lineTo(p[0], p[1]); else { const q = pts[i - 1]; g.quadraticCurveTo(q[0] + (p[0] - q[0]) * 0.5, Math.min(q[1], p[1]) - amp * 0.12, p[0], p[1]); } });
      g.lineTo(W, backY + 2); g.lineTo(0, backY + 2); g.closePath(); g.fillStyle = col; g.fill();
      g.strokeStyle = rim; g.lineWidth = 2; g.stroke();
      return pts;
    };
    ridge(backY - H * 0.08, H * 0.26, '#2e3472', 'rgba(200,200,245,.4)', 7, Math.max(90, W * 0.09));

    // a castle on the near ridge, windows lit
    const cxp = narrow ? W * 0.3 : region.x0 + (region.x1 - region.x0) * 0.56, cb = backY - H * 0.1, cs = Math.max(0.7, H / 900);
    g.fillStyle = '#1a1d42';
    [[-46, 54, 12], [-20, 82, 16], [10, 66, 14], [40, 48, 10]].forEach(([dx, h, w]) => { g.fillRect(cxp + dx * cs, cb - h * cs, w * cs, h * cs); g.beginPath(); g.moveTo(cxp + (dx - 3) * cs, cb - h * cs); g.lineTo(cxp + (dx + w / 2) * cs, cb - (h + 24) * cs); g.lineTo(cxp + (dx + w + 3) * cs, cb - h * cs); g.fill(); });
    g.fillRect(cxp - 40 * cs, cb - 34 * cs, 86 * cs, 34 * cs);
    g.fillStyle = '#ffcf6a'; [[-17, 60], [13, 48], [-42, 40], [-6, 22], [24, 22]].forEach(([dx, h]) => g.fillRect(cxp + dx * cs, cb - h * cs, 3 * cs, 5 * cs));
    ridge(backY - H * 0.02, H * 0.1, '#191c40', 'rgba(150,150,220,.18)', 11, Math.max(140, W * 0.14));
    // pines along the base
    const r3 = CST.px.rng(5); g.fillStyle = '#10132e';
    for (let px0 = -10; px0 < W + 20; px0 += 14 + r3() * 26) { const h = H * (0.03 + r3() * 0.05); g.beginPath(); g.moveTo(px0, backY + 2); g.lineTo(px0 + h * 0.32, backY - h); g.lineTo(px0 + h * 0.64, backY + 2); g.fill(); }
    // it's a painted cloth: soft vertical folds
    for (let fx = 0; fx < W; fx += 110) { const fg = g.createLinearGradient(fx, 0, fx + 110, 0); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(0.5, 'rgba(0,0,0,.13)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fg; g.fillRect(fx, 0, 110, backY); }
    // the stage floor
    const fl = g.createLinearGradient(0, backY, 0, frontY); fl.addColorStop(0, '#3e2715'); fl.addColorStop(1, '#8a5a33');
    g.fillStyle = fl; g.fillRect(0, backY, W, frontY - backY);
    g.strokeStyle = 'rgba(30,16,6,.45)'; g.lineWidth = 1.5;
    const vx = W / 2, vy = backY - (frontY - backY) * 5;
    for (let i = -40; i <= 40; i++) { const xf = vx + i * Math.max(38, W * 0.032); const t = (backY - vy) / (frontY - vy); g.beginPath(); g.moveTo(vx + (xf - vx) * t, backY); g.lineTo(xf, frontY); g.stroke(); }
    g.strokeStyle = 'rgba(30,16,6,.25)'; [0.35, 0.62, 0.84].forEach(t => { const yy = backY + (frontY - backY) * t; g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); });
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, backY, W, 3);
    // the apron and the footlight trough
    g.fillStyle = '#e3ae47'; g.fillRect(0, frontY, W, 3);
    const ap = g.createLinearGradient(0, frontY, 0, H); ap.addColorStop(0, '#2c180b'); ap.addColorStop(1, '#120805');
    g.fillStyle = ap; g.fillRect(0, frontY + 3, W, H - frontY);
    // vignette
    const vg = g.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }

  /* ---------------- frame ---------------- */
  let lastT = 0;
  function frame(t) {
    if (!running) return;
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016; lastT = t;
    step(dt); draw(); requestAnimationFrame(frame);
  }
  function step(dt) {
    world.lookAt(pointer.x, pointer.y);
    lower();
    world.step(dt);
    const u = P.footballer.u, f = P.footballer;
    // kick: the right foot meets the ball
    if (f.action && f.kicked === false) {
      const ft = f.pts.ftR, vxf = (ft.x - ft.px) * 120;
      if (Math.hypot(ft.x - ball.x, ft.y - ball.y) < ball.r + 7 * u && Math.abs(vxf) > 20) { f.kicked = true; ball.vx = -(260 + Math.random() * 160) * u / 2.4; ball.vy = -(300 + Math.random() * 120) * u / 2.4; CST.sfx('thud'); }
    }
    ball.step(dt, 1500 * u / 2.4, floorY - 0.5, region.x0 - 30, region.x1 + 20);
    // gentle pass back when the ball comes to rest far away
    const far = Math.abs(ball.x - (f.home.x - 14 * u)) > 30 * u;
    if (far && Math.abs(ball.vx) < 4 && ball.vy === 0) { ballRest += dt; if (ballRest > 2.5) { ball.vx = Math.sign(f.home.x - 14 * u - ball.x) * 110 * u / 2.4; ballRest = 0; } } else ballRest = 0;
    // puppets get bumped by a fast ball
    if (Math.abs(ball.vx) > 60) ['wizard', 'ciprian', 'chef'].forEach(k => { const p = P[k], b = p.pts; if (!p.action && Math.abs(ball.x - (b.ftL.x + b.ftR.x) / 2) < 12 * p.u && ball.y > b.knL.y) { p.act('hop'); ball.vx *= -0.5; } });
    // the follow-spot drifts toward whoever the pointer is near
    spot.x += (spot.tx - spot.x) * Math.min(1, dt * 4);
    if (gus) gus.t += dt;
  }
  function draw() {
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.drawImage(bg, 0, 0, W, H);
    // spotlight cone and pool
    const sx = spot.x, a = 0.07 + spot.on * 0.05;
    x.save(); x.globalCompositeOperation = 'lighter';
    const cone = x.createLinearGradient(0, 0, 0, floorY);
    cone.addColorStop(0, `rgba(255,230,170,${a * 0.2})`); cone.addColorStop(1, `rgba(255,220,150,${a})`);
    x.fillStyle = cone; x.beginPath(); x.moveTo(sx - 30, 0); x.lineTo(sx + 30, 0); x.lineTo(sx + 120, floorY + 6); x.lineTo(sx - 120, floorY + 6); x.closePath(); x.fill();
    const pool = x.createRadialGradient(sx, floorY, 0, sx, floorY, 130); pool.addColorStop(0, `rgba(255,226,160,${a * 2})`); pool.addColorStop(1, 'rgba(255,226,160,0)');
    x.fillStyle = pool; x.beginPath(); x.ellipse(sx, floorY, 140, 26, 0, 0, 7); x.fill();
    x.restore();
    // trapdoor
    const tr = region.trap, open = gus ? Math.min(1, gus.t / 0.25) * (gus.t < 2.3 ? 1 : Math.max(0, 1 - (gus.t - 2.3) / 0.3)) : 0;
    x.fillStyle = '#1a0d05'; x.fillRect(tr.x - tr.w / 2, tr.y - tr.h / 2, tr.w, tr.h);
    x.fillStyle = '#6b4426'; x.fillRect(tr.x - tr.w / 2, tr.y - tr.h / 2 - open * tr.h * 1.6, tr.w, tr.h * (1 - open * 0.4));
    x.strokeStyle = '#2b1a0e'; x.lineWidth = 1.2; x.strokeRect(tr.x - tr.w / 2, tr.y - tr.h / 2 - open * tr.h * 1.6, tr.w, tr.h * (1 - open * 0.4));
    if (!open) { // hinges and a brass ring
      x.fillStyle = '#c9a46a'; x.fillRect(tr.x - tr.w / 2 + 3, tr.y - tr.h / 2 + 1, 4, 2); x.fillRect(tr.x + tr.w / 2 - 7, tr.y - tr.h / 2 + 1, 4, 2);
      x.strokeStyle = '#e3ae47'; x.lineWidth = 1.4; x.beginPath(); x.ellipse(tr.x, tr.y + tr.h * 0.18, 3.2, 1.8, 0, 0, 7); x.stroke();
    }
    if (gus) {
      const g = gus.t, rise = g < 0.25 ? 0 : g < 0.8 ? (g - 0.25) / 0.55 : g < 2.1 ? 1 : Math.max(0, 1 - (g - 2.1) / 0.3), u = P.ciprian.u * 0.8;
      if (rise > 0) M.drawGus(x, tr.x, tr.y - rise * 26 * u, u, world.t, { string: tr.y + 40 });
      if (g > 2.6) gus = null;
    }
    // shadows
    x.fillStyle = 'rgba(0,0,0,.32)';
    world.puppets.forEach(p => { if (p.parent) return; const b = p.pts, cx = (b.ftL.x + b.ftR.x) / 2, h = Math.max(0, floorY - Math.max(b.ftL.y, b.ftR.y)); const s = Math.max(0.3, 1 - h / 200); x.beginPath(); x.ellipse(cx, floorY + 1, 22 * p.u * s, 4 * p.u * s, 0, 0, 7); x.fill(); });
    x.beginPath(); x.ellipse(ball.x, floorY + 1, ball.r * Math.max(0.3, 1 - (floorY - ball.y) / 200), ball.r * 0.3, 0, 0, 7); x.fill();
    // the cast, back to front
    [P.wizard, P.chef, P.ciprian, P.bot, P.footballer].forEach(p => p.draw(x));
    ball.draw(x, P.footballer.u);
    // footlight wash and bulbs
    x.save(); x.globalCompositeOperation = 'lighter';
    const wash = x.createLinearGradient(0, frontY, 0, floorY - (floorY - region.top) * 0.75);
    wash.addColorStop(0, 'rgba(255,190,110,.16)'); wash.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = wash; x.fillRect(0, region.top, W, frontY - region.top);
    const by = frontY + (H - frontY) * 0.42, n = Math.max(6, Math.round(W / 70)), tt = world.t;
    for (let i = 0; i < n; i++) {
      const bx = (i + 0.5) * W / n, fl = 0.85 + 0.15 * Math.sin(tt * 7 + i * 3.1) * Math.sin(tt * 3.3 + i);
      const gl = x.createRadialGradient(bx, by, 0, bx, by, 26); gl.addColorStop(0, `rgba(255,214,140,${0.55 * fl})`); gl.addColorStop(1, 'rgba(255,214,140,0)');
      x.fillStyle = gl; x.fillRect(bx - 26, by - 26, 52, 52);
      x.fillStyle = `rgba(255,240,200,${fl})`; x.beginPath(); x.arc(bx, by, 3.2, 0, 7); x.fill();
    }
    x.restore();
    placeOverlays();
  }

  /* ---------------- overlays that follow the puppets ---------------- */
  let speaker = null, bubbleT = 0, bubbleHold = false;
  function placeOverlays() {
    castBtns.forEach(b => {
      const p = P[b.dataset.cast]; if (!p) return; const r = p.bbox();
      const t = `translate(${Math.round(r.x)}px,${Math.round(r.y)}px)`; if (b._t !== t) { b._t = t; b.style.transform = t; b.style.width = Math.round(r.w) + 'px'; b.style.height = Math.round(r.h) + 'px'; }
    });
    if (speaker && bubble.classList.contains('is-on')) {
      const h = speaker.pts.head, R = speaker.look.headR * speaker.u, bw = bubble.offsetWidth, bh = bubble.offsetHeight;
      let left = Math.max(10, Math.min(W - bw - 10, h.x - bw * 0.35));
      let top = h.y - R - (speaker.kind === 'wizard' ? 28 * speaker.u : speaker.kind === 'chef' ? 16 * speaker.u : 6 * speaker.u) - bh - 12;
      const minTop = W <= 900 ? region.top - 8 : CST.headerH() + 50;
      const below = top < minTop; if (below) top = h.y + R + 14;
      bubble.classList.toggle('is-below', below);
      bubble.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
      bubble.style.setProperty('--tail', Math.max(14, Math.min(bw - 28, h.x - left - 7)) + 'px');
    }
  }
  function say(kind, quip) {
    const p = P[kind]; if (!p) return;
    const list = QUIPS[kind]; const q = quip || list[(quipAt[kind] = ((quipAt[kind] === undefined ? -1 : quipAt[kind]) + 1) % list.length)];
    speaker = p; p.talk = Math.min(2.2, 0.5 + q.t.length / 40);
    bubbleP.textContent = q.t;
    if (q.a) { bubbleBtn.hidden = false; bubbleBtn.textContent = q.a.label; bubbleBtn.onclick = () => { hideBubble(); if (CST.games) CST.games.open(q.a.game, bubbleBtn); }; }
    else { bubbleBtn.hidden = true; bubbleBtn.onclick = null; }
    bubble.classList.add('is-on'); placeOverlays();
    clearTimeout(bubbleT); bubbleT = setTimeout(() => { if (!bubbleHold) hideBubble(); }, 4200 + q.t.length * 28);
    if (!running) draw();
  }
  function hideBubble() { bubble.classList.remove('is-on'); speaker = null; }
  bubble.addEventListener('pointerenter', () => { bubbleHold = true; });
  bubble.addEventListener('pointerleave', () => { bubbleHold = false; bubbleT = setTimeout(hideBubble, 1800); });
  bubble.addEventListener('focusin', () => { bubbleHold = true; });
  bubble.addEventListener('focusout', () => { bubbleHold = false; bubbleT = setTimeout(hideBubble, 1800); });

  function perform(kind) {
    const p = P[kind]; if (!p) return;
    if (!CST.reduced()) {
      p.act(TRICK[kind]);
      if (kind === 'ciprian') P.bot.act('dance');
      if (kind === 'wizard') { const r = cv.getBoundingClientRect(), h = P.wizard.pts.haR; if (CST.sparks) CST.sparks(r.left + h.x, r.top + h.y - 36 * P.wizard.u, 14, ['#bff7ff', '#ffe08a', '#ffffff']); }
      if (kind === 'footballer' && Math.hypot(ball.x - p.pts.ftR.x, ball.y - p.pts.ftR.y) > 30 * p.u) p.act('juggle');
    }
    CST.sfx(SOUND[kind]);
    spot.tx = (p.pts.hpL.x + p.pts.hpR.x) / 2; spot.on = 1;
    say(kind);
    if (hint) hint.classList.add('is-gone');
  }
  castBtns.forEach(b => {
    b.addEventListener('click', () => perform(b.dataset.cast));
    b.addEventListener('focus', () => { const p = P[b.dataset.cast]; if (p) spot.tx = (p.pts.hpL.x + p.pts.hpR.x) / 2; if (!running) draw(); });
  });

  /* ---------------- pointer: hover, drag, poke ---------------- */
  let drag = null;
  function local(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function pick(pt) {
    if (P.bot && P.bot.hit(pt.x, pt.y)) return P.bot;
    return world.pick(pt.x, pt.y);
  }
  cv.addEventListener('pointermove', e => {
    const pt = local(e); pointer = pt;
    if (drag) {
      const p = drag.p, H0 = p.restBar().y;
      p.drag.x = Math.max(region.x0 - 60, Math.min(region.x1 + 40, pt.x - drag.ox));
      p.drag.y = Math.max(H0 - H * 0.45, Math.min(H0 + 40 * p.u, pt.y - drag.oy));
      if (Math.hypot(pt.x - drag.sx, pt.y - drag.sy) > 6) drag.moved = true;
      spot.tx = p.bar.x;
      return;
    }
    const hit = pick(pt); cv.classList.toggle('is-grab', !!hit);
    if (hit) { spot.tx = (hit.pts.hpL.x + hit.pts.hpR.x) / 2; spot.on = 1; } else spot.on *= 0.98;
  });
  cv.addEventListener('pointerleave', () => { if (!drag) { pointer = { x: null, y: null }; cv.classList.remove('is-grab'); } });
  cv.addEventListener('pointerdown', e => {
    const pt = local(e), hit = pick(pt); if (!hit) return;
    const owner = hit.parent ? hit.parent.puppet : hit;
    drag = { p: owner, who: hit, ox: pt.x - owner.bar.x, oy: pt.y - owner.bar.y, sx: pt.x, sy: pt.y, t: performance.now(), moved: false, touch: e.pointerType === 'touch' };
    if (!drag.touch && !CST.reduced()) { owner.drag = { x: owner.bar.x, y: owner.bar.y }; owner.returning = null; cv.setPointerCapture(e.pointerId); CST.sfx('pluck'); }
    if (hint) hint.classList.add('is-gone');
  });
  const endDrag = e => {
    if (!drag) return;
    const d = drag; drag = null; const p = d.p;
    if (p.drag) { p.returning = { t0: world.t, dur: 1.1, x: p.bar.x, y: p.bar.y }; p.drag = null; }
    if (e.type === 'pointerup' && !d.moved && performance.now() - d.t < 450) perform(d.who.kind);
  };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);

  /* ---------------- Gus under the trapdoor ---------------- */
  trap.addEventListener('click', e => {
    e.stopImmediatePropagation();
    if (gus) return;
    gus = { t: 0 }; CST.sfx('squeak');
    if (!running) { gus = null; doc.dispatchEvent(new CustomEvent('cst:gus')); return; }
    setTimeout(() => doc.dispatchEvent(new CustomEvent('cst:gus')), 1100);
  });

  /* ---------------- run / pause ---------------- */
  function start() { if (running || CST.reduced() || !visible || inWorld || doc.hidden) return; running = true; lastT = 0; requestAnimationFrame(frame); }
  function stop() { running = false; }
  function staticFrame() { world.settle(120); draw(); }
  new IntersectionObserver(en => { visible = en[0].isIntersecting; if (visible) start(); else stop(); }).observe(stage);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) stop(); else start(); });
  doc.addEventListener('cst:world', e => { inWorld = e.detail.on; if (inWorld) stop(); else start(); });
  doc.addEventListener('cst:settings', () => { if (CST.reduced()) { stop(); staticFrame(); } else start(); });
  // rebuild whenever the stage itself changes size (window resize, fonts arriving, the bill reflowing)
  let rt;
  const rebuild = () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.abs(stage.clientWidth - W) < 2 && Math.abs(stage.clientHeight - H) < 2) return; build(); if (!running) staticFrame(); }, 120); };
  if (window.ResizeObserver) new ResizeObserver(rebuild).observe(stage); else addEventListener('resize', rebuild);

  // the curtain opens: the cast drops in on its strings
  doc.addEventListener('cst:curtains', () => {
    if (CST.reduced()) { entered = true; build(); staticFrame(); return; }
    dropIn();
    setTimeout(() => say('wizard', { t: CST.finePointer ? 'Psst. Grab us by the body and drag us around. We are used to it.' : 'Tap any of us. We all have opinions.' }), 2700);
  });

  build();
  spot.x = spot.tx = (P.ciprian.pts.hpL.x + P.ciprian.pts.hpR.x) / 2;
  if (!booting()) entered = true;
  if (CST.reduced()) staticFrame(); else { draw(); start(); }
  CST.stage = { perform, say, get puppets() { return P; } };
})();
