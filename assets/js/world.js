/* The pixel play: a play within the play. Walk a 24-pixel marionette of me through a valley where every building is an act of the site. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, S = CST.scene, C = S.C, px = CST.px;
  const root = doc.getElementById('world'); if (!root) return;
  const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  const prompt = root.querySelector('.world__prompt');
  const VH = 180, GY = 148, WORLD_W = 2010;
  const LOC = [
    { x: 80, kind: 'home', label: 'About me', act: 'section:about' },
    { x: 280, kind: 'school', label: 'The journey so far', act: 'section:journey' },
    { x: 470, kind: 'workshop', label: 'The repertoire (projects)', act: 'section:projects' },
    { x: 660, kind: 'lab', label: 'In rehearsal (research)', act: 'section:brewing' },
    { x: 860, kind: 'arcade', label: 'Intermission games', act: 'section:arcade' },
    { x: 1060, kind: 'tvshop', label: 'Nine websites on TV', act: 'nav:websites.html' },
    { x: 1250, kind: 'kitchen', label: 'Cook something', act: 'cook' },
    { x: 1450, kind: 'pitch', label: 'Take a penalty', act: 'game:penalty' },
    { x: 1640, kind: 'post', label: 'The stage door', act: 'section:contact' },
    { x: 1800, kind: 'burrow', label: 'Knock on the burrow', act: 'gus' },
    { x: 1925, kind: 'peaks', label: 'The next quest', act: 'next' }
  ];
  let enteredAt = 0;
  let on = false, W = 0, H = 0, yOff = 0, cam = 0, ground = null, sky = null, stars = null, mtn = null, hills = null, near = null;
  const P = { x: 60, y: GY, vx: 0, vy: 0, onGround: true, dir: 1, t: 0 };
  const keys = { left: false, right: false };
  const smoke = new S.Smoke(5), steam = new S.Smoke(9);
  const flies = new S.Fireflies(26, 4, { x: 0, y: GY - 30, w: WORLD_W, h: 26 });
  const dust = [];
  let gusPeek = 0, tvT = 0, tvCh = 0, lastNear = null;
  const TV_COLORS = [['#5d7a4a', '#e9efe2'], ['#4b2f6b', '#9bd36a'], ['#111111', '#d8c08a'], ['#1f8a4c', '#f28c28'], ['#18324f', '#f4c95d'], ['#0e0e0e', '#3ccf6e'], ['#1d1d1f', '#c9c9c9'], ['#2a8fd6', '#ffffff']];

  function buildGround() {
    ground = px.canvas(WORLD_W, VH); const g = ground.getContext('2d');
    // back hedge band
    for (let x = 0; x < WORLD_W; x += 9) S.roundTree(g, x + ((x * 7) % 5), GY - 2, 4 + ((x * 13) % 3));
    S.R(g, 0, GY, WORLD_W, VH - GY, C.ground); S.R(g, 0, GY, WORLD_W, 2, C.grass); S.grassStrip(g, 0, GY, WORLD_W, 3);
    S.dith(g, 0, GY + 18, WORLD_W, VH - GY - 18, '#28522f', 0.5);
    for (let x = 0; x < WORLD_W; x++) { S.R(g, x, GY + 6, 1, 5, C.dirt); if ((x * 31) % 17 === 0) S.P(g, x, GY + 7 + (x % 3), C.dirtHi); }
    const r = px.rng(99);
    const taken = LOC.map(l => [l.x - 42, l.x + 48]);
    for (let x = 10; x < WORLD_W - 60; x += 14 + Math.floor(r() * 18)) {
      if (taken.some(([a, b]) => x > a && x < b)) continue;
      if (r() < 0.55) S.pine(g, x, GY, 12 + Math.floor(r() * 12)); else S.roundTree(g, x, GY, 5 + Math.floor(r() * 4));
    }
    LOC.forEach(l => {
      if (l.kind === 'home') { const c = S.cottage(g, l.x - 21, GY); l.chimney = c.chimney; l.lantern = c.lantern; l.window = c.window; l.name = 'HOME'; }
      else l.name = S.BUILD[l.kind](g, l.x, GY);
      const sx = l.kind === 'peaks' ? l.x - 34 : l.x - (l.kind === 'school' ? 30 : l.kind === 'burrow' ? 30 : 38);
      S.sign(g, l.name, sx, GY - 13);
    });
    // lamps
    for (let x = 180; x < WORLD_W - 100; x += 380) { S.R(g, x, GY - 22, 1, 22, C.ink); S.R(g, x - 2, GY - 25, 5, 4, C.ink); S.R(g, x - 1, GY - 24, 3, 2, C.glow); }
  }
  function build() {
    const target = Math.max(VH, Math.ceil(root.clientHeight * 175 / Math.max(1, root.clientWidth)));
    const f = px.fit(cv, root, target, 2); W = f.w; H = Math.max(f.h, VH); yOff = H - VH;
    sky = S.makeSky(W, H); stars = S.makeStars(W, Math.round(H * 0.5), Math.round((W * H) / 600), 7);
    mtn = S.mountainHeights(Math.round(WORLD_W * 0.25) + W + 40, 31, 64, 16);
    hills = S.hillHeights(Math.round(WORLD_W * 0.55) + W + 40, 17, 7);
    if (!ground) buildGround();
  }

  function draw(t) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sky, 0, 0);
    S.drawStars(ctx, stars, t, Math.round(cam * 0.04));
    S.moon(ctx, W - 40, 26, 8);
    S.drawMountains(ctx, mtn, yOff + 112, Math.round(cam * 0.25), 44);
    S.drawHills(ctx, hills, yOff + 128, Math.round(cam * 0.5), C.hillFar, C.hillFarLit);
    ctx.drawImage(ground, Math.round(-cam), yOff);
    const ox = -Math.round(cam), oy = yOff;
    ctx.save(); ctx.translate(ox, oy);
    const home = LOC[0];
    smoke.step(ctx, home.chimney.x, home.chimney.y, 16);
    S.glow(ctx, home.lantern.x, home.lantern.y, 9, 0.6); S.glow(ctx, home.window.x, home.window.y, 8, 0.4);
    for (let x = 180; x < WORLD_W - 100; x += 380) S.glow(ctx, x, GY - 23, 10, 0.55);
    // lab bubbles
    const lab = LOC[3]; for (let i = 0; i < 4; i++) { const ph = (t / 600 + i * 0.27) % 1; S.P(ctx, lab.x + 15 + i * 3, GY - 11 - Math.round(ph * 9), ph < 0.8 ? '#6cf08a' : '#bfffd0'); }
    // arcade neon
    const ar = LOC[4], neon = Math.floor(t / 400) % 7 === 0 ? '#5ff2e8' : '#ff5fa2';
    S.text(ctx, 'ARCADE', ar.x - 11, GY - 30, neon); S.glow(ctx, ar.x, GY - 28, 14, 0.12);
    // tv shop screen
    tvT += 16; if (tvT > 1400) { tvT = 0; tvCh = (tvCh + 1) % TV_COLORS.length; }
    const tv = LOC[5], [bg, fg] = TV_COLORS[tvCh], X0 = tv.x - 20, Y0 = GY - 23;
    if (tvT < 140) { for (let j = 0; j < 16; j++) for (let i = 0; i < 24; i++) S.P(ctx, X0 + i, Y0 + j, Math.random() < 0.5 ? '#ddd' : '#333'); }
    else { S.R(ctx, X0, Y0, 24, 16, bg); S.R(ctx, X0 + 2, Y0 + 2, 10, 2, fg); S.R(ctx, X0 + 2, Y0 + 6, 20, 1, fg); S.R(ctx, X0 + 2, Y0 + 9, 14, 1, fg); S.R(ctx, X0 + 14, Y0 + 11, 8, 3, fg); for (let j = 0; j < 16; j += 2) S.R(ctx, X0, Y0 + j, 24, 1, 'rgba(0,0,0,.18)'); }
    // kitchen steam
    steam.step(ctx, LOC[6].x + 13, GY - 17, 16);
    flies.draw(ctx, t);
    // Gus peeks out of the burrow when you're near
    const bur = LOC[9];
    if (Math.abs(P.x - bur.x) < 70) gusPeek = Math.min(1, gusPeek + 0.05); else gusPeek = Math.max(0, gusPeek - 0.05);
    if (gusPeek > 0) {
      const gy = GY - 3 - Math.round(gusPeek * 6);
      ctx.save(); ctx.beginPath(); ctx.rect(bur.x - 10, GY - 20, 20, 17); ctx.clip();
      px.draw(ctx, Math.floor(t / 500) % 4 === 0 ? 'GUS_EAT' : 'GUS_A', bur.x - 7, gy, P.x < bur.x);
      ctx.restore();
    }
    // dust
    dust.forEach(d => { d.x += d.vx; d.y += d.vy; d.vy += 0.05; d.l--; ctx.globalAlpha = d.l / 20; S.P(ctx, d.x, d.y, C.dirtHi); }); ctx.globalAlpha = 1;
    for (let i = dust.length - 1; i >= 0; i--) if (dust[i].l <= 0) dust.splice(i, 1);
    // player
    let fr = 'CIP_STAND';
    if (!P.onGround) fr = 'CIP_WALK1';
    else if (Math.abs(P.vx) > 5) fr = ['CIP_WALK1', 'CIP_WALK2', 'CIP_WALK3', 'CIP_WALK2'][Math.floor(t / 110) % 4];
    else if (t % 3600 < 140) fr = 'CIP_BLINK';
    px.draw(ctx, fr, Math.round(P.x - 8), Math.round(P.y - 23), P.dir < 0);
    // he is a marionette: three strings up into the flies
    ctx.fillStyle = 'rgba(255,236,200,.55)';
    const hx = Math.round(P.x), hy = Math.round(P.y - 23), sw = Math.round(Math.sin(t / 260) * 2), top0 = -oy;
    [[hx, hy + 1, -3], [hx - 6, hy + 13, -9], [hx + 5, hy + 13, 7]].forEach(([ax, ay, off]) => {
      const tx = ax + off + sw, len = Math.max(1, ay - top0);
      for (let yy = top0; yy < ay; yy++) ctx.fillRect(Math.round(tx + (ax - tx) * ((yy - top0) / len)), yy, 1, 1);
    });
    ctx.restore();
  }

  let lastT = 0;
  const loop = CST.tick(function (dt, t) {
    if (!on) return;
    const d = Math.min(0.05, dt / 1000);
    const paused = CST.win.stack.length > 0;
    if (!paused) {
      const want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      P.vx += (want * 78 - P.vx) * Math.min(1, d * 12);
      if (want) P.dir = want;
      P.vy += 430 * d; P.x += P.vx * d; P.y += P.vy * d;
      if (P.y >= GY) { if (!P.onGround && P.vy > 80) for (let i = 0; i < 5; i++) dust.push({ x: P.x, y: GY, vx: (Math.random() - 0.5) * 1.4, vy: -Math.random(), l: 18 }); P.y = GY; P.vy = 0; P.onGround = true; }
      P.x = Math.max(8, Math.min(WORLD_W - 12, P.x));
      if (P.onGround && Math.abs(P.vx) > 20 && Math.random() < 0.15) dust.push({ x: P.x - P.dir * 4, y: GY - 1, vx: -P.dir * 0.3, vy: -0.3, l: 14 });
      cam += ((Math.max(0, Math.min(WORLD_W - W, P.x - W * 0.42))) - cam) * Math.min(1, d * 6);
      near = LOC.find(l => Math.abs(P.x - l.x) < 30) || null;
      if (near !== lastNear) {
        lastNear = near;
        if (near) { prompt.textContent = (matchMedia('(pointer: coarse)').matches ? 'Tap E: ' : 'Press E: ') + near.label; prompt.classList.add('is-on'); CST.sfx('blip'); }
        else prompt.classList.remove('is-on');
      }
    }
    draw(t); lastT = t;
  }, 0);

  function jump() { if (P.onGround && !CST.win.stack.length) { P.vy = -150; P.onGround = false; CST.sfx('jump'); } }
  function act() {
    if (!near || CST.win.stack.length) return;
    const a = near.act;
    if (a.startsWith('section:')) openSection(a.slice(8), near.label);
    else if (a.startsWith('game:')) CST.games && CST.games.open(a.slice(5));
    else if (a.startsWith('nav:')) { const url = a.slice(4); exit(() => { location.href = url; }); }
    else if (a === 'gus') CST.gus && CST.gus.open();
    else if (a === 'cook') CST.cook && CST.cook();
    else if (a === 'next') CST.win.open({ title: 'The next quest', size: 'narrow', body: '<h2>Over the mountains</h2><p>The next quest is a research master\'s in machine learning, ideally somewhere with real mountains.</p><p>If you run a lab, a programme or a team that needs a stubborn person who ships, I would love to hear from you.</p><p><a class="btn btn--primary" href="#contact" data-close-world>Write to me</a></p>' });
  }
  function openSection(id, label) {
    const src = doc.getElementById(id); if (!src) return;
    const wrap = CST.el('div', { class: 'content-clone' });
    const clone = src.cloneNode(true);
    clone.removeAttribute('id'); clone.removeAttribute('data-guide'); clone.removeAttribute('style');
    CST.$$('[style]', clone).forEach(n => { if (!n.matches('.ticket')) n.removeAttribute('style'); });   // drop scroll-walk sizing
    CST.$$('.scene.is-far', clone).forEach(n => n.classList.remove('is-far'));
    CST.$$('[id]', clone).forEach(n => n.removeAttribute('id'));
    CST.$$('[aria-labelledby]', clone).forEach(n => n.removeAttribute('aria-labelledby'));
    CST.$$('canvas', clone).forEach(n => n.remove());
    wrap.appendChild(clone);
    CST.win.open({ title: label, body: wrap, size: 'wide' });
  }

  function onKey(e, down) {
    if (!on) return;
    if (CST.win.stack.length) return;
    const k = e.key.toLowerCase();
    if (['arrowleft', 'a'].includes(k)) { keys.left = down; e.preventDefault(); }
    else if (['arrowright', 'd'].includes(k)) { keys.right = down; e.preventDefault(); }
    else if (down && [' ', 'arrowup', 'w'].includes(k)) { jump(); e.preventDefault(); }
    else if (down && ['e', 'enter', 'arrowdown', 's'].includes(k)) { act(); e.preventDefault(); }
    else if (down && (k === 'escape' || (k === 't' && performance.now() - enteredAt > 400))) { exit(); e.preventDefault(); }
  }
  addEventListener('keydown', e => onKey(e, true));
  addEventListener('keyup', e => onKey(e, false));
  CST.$$('.world__pad [data-k]', root).forEach(b => {
    const k = b.dataset.k;
    const dn = e => { e.preventDefault(); b.classList.add('is-down'); if (k === 'left' || k === 'right') keys[k] = true; else if (k === 'jump') jump(); else act(); };
    const up = e => { e.preventDefault(); b.classList.remove('is-down'); if (k === 'left' || k === 'right') keys[k] = false; };
    b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  });
  root.querySelector('[data-world-exit]').addEventListener('click', () => exit());
  doc.addEventListener('click', e => { if (on && e.target.closest('[data-close-world]')) { CST.win.closeAll(); exit(); } });

  // the curtain closes, the scenery changes, the curtain opens
  const irisTo = (shut, cb) => CST.curtain(shut, cb);
  let paper = null; // the paper-mosaic shader over the pixel canvas
  const inertEls = () => [doc.querySelector('main'), doc.querySelector('.marquee'), doc.querySelector('footer'), doc.querySelector('.skip-link'), doc.querySelector('.guide')].filter(Boolean);
  CST.world = {
    get on() { return on; },
    enter() {
      if (on) return;
      CST.sfx('power');
      irisTo(true, () => {
        on = true; enteredAt = performance.now(); doc.documentElement.classList.add('world-on'); root.classList.add('is-on');
        inertEls().forEach(el => el.setAttribute('inert', ''));
        build(); P.x = 60; P.y = GY; P.vx = 0; cam = 0; lastNear = undefined;
        if (CST.gl && CST.gl.pixels && !paper) { paper = CST.gl.pixels(cv, { seed: 4.1, depth: 1.9 }); if (paper) paper.start(); }
        root.setAttribute('tabindex', '-1'); root.focus({ preventScroll: true });
        doc.dispatchEvent(new CustomEvent('cst:world', { detail: { on: true } }));
        loop.start();
        irisTo(false);
        CST.toast("You're a tiny paper marionette now, cut out square by square. Walk with the arrow keys and press E at a door.", 'assets/img/icons/control.png');
      });
    }
  };
  function exit(cb) {
    if (!on) return;
    irisTo(true, () => {
      on = false; loop.stop(); keys.left = keys.right = false; prompt.classList.remove('is-on');
      if (paper) { paper.destroy(); paper = null; }
      root.classList.remove('is-on'); doc.documentElement.classList.remove('world-on');
      inertEls().forEach(el => el.removeAttribute('inert'));
      doc.dispatchEvent(new CustomEvent('cst:world', { detail: { on: false } }));
      if (cb) cb(); else { irisTo(false); const btn = doc.querySelector('.tool--strings'); btn && btn.focus({ preventScroll: true }); }
    });
  }
  CST.world.exit = exit;
  addEventListener('resize', () => { if (on) build(); });
  doc.addEventListener('cst:transform', () => (on ? exit() : CST.world.enter()));
})();
