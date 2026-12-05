/* Home page wiring: cut-paper headings, hand-cut sheet edges, physics on every loose piece, games (tickets and
   booths), the T shortcut, the puppet headshot, the kitchen, the paper cauldron, the stage door and the TV teaser. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, Pp = CST.paper;

  if (CST.cutLetters) CST.cutLetters();

  /* ---------- Hand-cut edges for every sheet, with a soft shadow underneath ---------- */
  function edge(seed, amp, n, sides) {
    const r = Pp.rng(seed), pts = [], nz = (i, s) => ((Pp.n1(i * 0.7, s) * 0.5 + 0.5) * amp * 0.75 + r() * amp * 0.35).toFixed(1);
    for (let i = 0; i <= n; i++) pts.push(`${(i / n * 100).toFixed(2)}% ${nz(i, seed)}px`);
    if (sides) for (let i = 1; i < n; i++) pts.push(`calc(100% - ${nz(i, seed + 1)}px) ${(i / n * 100).toFixed(2)}%`);
    for (let i = n; i >= 0; i--) pts.push(`${(i / n * 100).toFixed(2)}% calc(100% - ${nz(i, seed + 2)}px)`);
    if (sides) for (let i = n - 1; i > 0; i--) pts.push(`${nz(i, seed + 3)}px ${(i / n * 100).toFixed(2)}%`);
    return `polygon(${pts.join(',')})`;
  }
  function shadowUnder(host, poly) {
    const sh = CST.el('div', { class: 'paper-shadow', 'aria-hidden': 'true' }), i = CST.el('i'); i.style.clipPath = poly; sh.appendChild(i); host.insertBefore(sh, host.firstChild);
  }
  CST.$$('.sheet').forEach((s, k) => { const poly = edge(101 + k * 13, 7, 44, true); s.style.clipPath = poly; shadowUnder(s.parentNode, poly); });
  CST.$$('.journey, .stagedoor').forEach((s, k) => { const poly = edge(301 + k * 7, 12, 60, false); s.style.setProperty('--edge', poly); shadowUnder(s, poly); });

  /* ---------- Toys: physics on every loose piece of paper ---------- */
  if (CST.toys) {
    CST.toys.all('[data-toy="swing"]', 'swing', { lit: true });
    CST.toys.all('[data-toy="drag"]', 'drag', { lit: true });
    CST.toys.all('[data-toy="wobble"]', 'wobble', { lit: true });
    CST.toys.all('[data-toy="lift"]', 'lift', { lit: true, tilt: 0.5 });
    CST.toys.all('.tricks li', 'wobble', { lit: true, brush: 1.4 });
    CST.toys.all('.playbill__icon img, .prop img', 'wobble', { brush: 2 });
    CST.toys.add(doc.querySelector('.bill'), 'lift', { lit: true, tilt: 0.35 });
    CST.toys.add(doc.querySelector('.tricks__notes'), 'wobble', { lit: true, brush: 0.4 });
    CST.$$('.btn').forEach(b => { if (!b.dataset.lift) b.dataset.lift = '3'; CST.lit.add(b); });
  }

  /* ---------- Games: a ticket gets torn, the booth drops in ---------- */
  CST.games = {
    /* keyboard for a game: listens on the document while its booth is the top window, so keys keep working
       even when a button the player just pressed gets disabled and focus falls back to the booth */
    keys(body, down, up) {
      const mine = e => { const top = CST.win.stack[CST.win.stack.length - 1]; const t = e.target; return top && top.body.contains(body) && !(t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'radio'); };
      const d = e => { if (mine(e)) down(e); }, u = e => { if (up && mine(e)) up(e); };
      doc.addEventListener('keydown', d); if (up) doc.addEventListener('keyup', u);
      return () => { doc.removeEventListener('keydown', d); doc.removeEventListener('keyup', u); };
    },
    open(id, from) {
      const def = CST.gameDefs && CST.gameDefs[id]; if (!def) return null;
      const body = CST.el('div'); let cleanup = null; const papers = [];
      const w = CST.win.open({ title: def.title, body, size: def.size, from, dismissable: false, onClose: () => { papers.forEach(p => p.destroy()); if (typeof cleanup === 'function') cleanup(); } });
      cleanup = def.mount(body, w);
      w.place();
      // the machines' pixel screens are shown as mosaics of glued paper squares
      if (CST.gl && CST.gl.pixels) setTimeout(() => CST.$$('.game__screen canvas, .sr__lane canvas', body).forEach((c, i) => { const p = CST.gl.pixels(c, { seed: 1.7 + i * 2.3 }); if (p) { papers.push(p); p.start(); } }), 30);
      setTimeout(() => { if (doc.activeElement === w.el || !w.el.contains(doc.activeElement)) { const f = CST.$('button:not([disabled]), [href], input', body); if (f) f.focus({ preventScroll: true }); } }, 80);
      return w;
    }
  };
  doc.addEventListener('click', e => {
    const b = e.target.closest('[data-game]'); if (!b) return;
    e.preventDefault();
    const id = b.dataset.game;
    if (b.classList.contains('ticket') && !CST.reduced()) {
      b.classList.add('is-torn'); CST.sfx('pluck');
      setTimeout(() => { CST.games.open(id, b); setTimeout(() => b.classList.remove('is-torn'), 400); }, 380);
    } else CST.games.open(id, b);
  });

  /* ---------- T: play as me ---------- */
  doc.addEventListener('keydown', e => {
    if (e.key !== 't' && e.key !== 'T') return;
    if (e.ctrlKey || e.metaKey || e.altKey || CST.win.stack.length || (CST.world && CST.world.on)) return;
    const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (doc.documentElement.classList.contains('booting')) return;
    e.preventDefault(); e.stopPropagation(); doc.dispatchEvent(new CustomEvent('cst:transform'));
  });

  /* ---------- Headshot: real me / paper me ---------- */
  const shot = doc.querySelector('.headshot');
  if (shot && CST.marionette) {
    const cv = shot.querySelector('canvas'), btn = shot.querySelector('[data-puppet-toggle]'), M = CST.marionette;
    let world = null, p = null, tk = null, sz = 0, bg = null;
    function setup() {
      sz = cv.clientWidth || 320; const dpr = CST.hidpi(cv, sz, sz, 2);
      const u = sz / 74; world = new M.World({ g: 640 });
      p = world.add(new M.Puppet('ciprian', { x: sz / 2, floor: sz * 0.4 + 110.6 * u, u, stringLen: 40, seed: 3 }));
      world.settle(300); cv._dpr = dpr;
      bg = Pp.canvas(sz * dpr, sz * dpr); const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = '#26336e'; g.fillRect(0, 0, sz, sz); g.fillStyle = Pp.grain(g); g.fillRect(0, 0, sz, sz);
      const r = Pp.rng(5); for (let i = 0; i < 18; i++) { const sx = r() * sz, sy = r() * sz * 0.5, s = 2 + r() * 3; Pp.crayon(g, [[sx - s, sy], [sx + s, sy]], '#f6e7a0', 1.2, { seed: i }); Pp.crayon(g, [[sx, sy - s], [sx, sy + s]], '#f6e7a0', 1.2, { seed: i + 40 }); }
      Pp.piece(g, Pp.cut([[-10, sz * 0.86], [sz * 0.3, sz * 0.8], [sz * 0.7, sz * 0.84], [sz + 10, sz * 0.79], [sz + 10, sz + 10], [-10, sz + 10]], { amp: 2, step: 8, seed: 9 }), '#c99f6e', { grain: 0.8 });
    }
    function draw() {
      const x = cv.getContext('2d'), d = cv._dpr; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(bg, 0, 0); x.setTransform(d, 0, 0, d, 0, 0);
      p.draw(x, { atop: false });
    }
    const loop = (dt) => { world.step(dt / 1000); draw(); };
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const on = !shot.classList.contains('is-puppet'); shot.classList.toggle('is-puppet', on);
      btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'Real me' : 'Puppet me'; CST.sfx('pluck');
      if (on) {
        if (!world) setup(); draw();
        if (!CST.reduced()) { p.act('wave'); p.talk = 1.2; tk = tk || CST.tick(loop, 40); tk.start(); }
      } else if (tk) tk.stop();
    });
  }

  /* ---------- Kitchen ---------- */
  const COOK = ['Added salt. Validation loss: delicious.', 'Stirred clockwise, then counter-clockwise, for balance.', 'Tasted it. Needs garlic. Everything needs garlic.', 'Simmering. Like my research, only faster.', 'Burned the onions. Rolling back to the last checkpoint.', 'Plated it and took a photo. Ate it before the photo loaded.', 'Second breakfast is served.'];
  let ci = 0;
  CST.cook = () => { CST.toast(COOK[ci++ % COOK.length], 'assets/img/icons/pot.png'); CST.sfx('drip'); if (CST.stage && CST.stage.puppets.chef) CST.stage.puppets.chef.act('flip'); };
  doc.addEventListener('click', e => { if (e.target.closest('[data-cook]')) CST.cook(); });

  /* ---------- Copy email ---------- */
  doc.addEventListener('click', async e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); CST.toast('Address copied. Gus is stretching his legs.', 'assets/img/icons/mail.png'); }
    catch (err) { CST.toast('Copy failed. The address is right there, though.', 'assets/img/icons/mail.png'); }
  });

  /* ---------- The stage door: knock and it creaks open ---------- */
  const door = doc.querySelector('.stagedoor__door');
  if (door) door.addEventListener('click', () => { door.classList.toggle('is-open'); CST.sfx(door.classList.contains('is-open') ? 'thud' : 'close'); });

  /* ---------- The cauldron: black paper pot, tissue-paper fire, bubbles you can pop ---------- */
  const pot = doc.querySelector('.cauldron canvas');
  if (pot) {
    let S = 0, dpr = 1, bubbles = [], pops = [], last = 0;
    const size = () => { S = pot.clientWidth || 300; dpr = CST.hidpi(pot, S, S, 2); };
    const draw = (dt, t) => {
      if (!S) size();
      const x = pot.getContext('2d'), k = S / 300; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, S, S);
      const sec = t / 1000, d = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
      x.save(); x.scale(k, k);
      // fire: tissue-paper flames that flicker
      for (let i = 0; i < 5; i++) { const fx = 98 + i * 26, fl = 0.8 + 0.25 * Math.sin(sec * 9 + i * 2.1) * Math.sin(sec * 5.3 + i); CST.scenery.flame(x, fx, 262, 40 * fl, i * 7 + Math.floor(sec * 6) % 3); }
      Pp.piece(x, Pp.rect(80, 258, 140, 16, { amp: 1, step: 8, seed: 3 }), '#6b4426', { grain: 0.7 });
      // the pot
      Pp.piece(x, Pp.cut([[52, 116], [248, 116], [240, 150], [236, 196], [212, 236], [150, 252], [88, 236], [64, 196], [60, 150]], { amp: 1.4, step: 9, seed: 5 }), '#2d2b33', { grain: 0.6, shadow: { x: 2, y: 4, blur: 6, a: 0.4 } });
      Pp.crayon(x, [[88, 168], [110, 160]], 'rgba(255,255,255,.25)', 3, { seed: 2 });
      Pp.piece(x, Pp.cut([[42, 104], [258, 104], [258, 124], [42, 124]], { amp: 1, step: 8, seed: 6 }), '#3e3c47', { grain: 0.6 });
      [[38, 118], [262, 118]].forEach(([hx, hy]) => Pp.fastener(x, hx, hy, 9));
      // the brew
      const wob = Math.sin(sec * 2.2) * 2;
      Pp.piece(x, Pp.cut([[50, 112 + wob], [100, 104 - wob], [150, 110 + wob], [200, 103 - wob], [250, 112 + wob], [250, 120], [50, 120]], { amp: 1.2, step: 8, seed: 7 }), '#5bd26f', { grain: 0.5 });
      x.save(); x.fillStyle = '#f6e7a0'; x.globalAlpha = 0.9; x.font = '800 30px Sniglet, Mali, sans-serif'; x.textAlign = 'center'; x.fillText('2027', 150, 196); x.restore();
      // bubbles: paper circles that rise, wobble and pop
      if (!CST.reduced() && Math.random() < 0.06) bubbles.push({ x: 70 + Math.random() * 160, y: 108, r: 6 + Math.random() * 12, v: 24 + Math.random() * 30, ph: Math.random() * 6, life: 0 });
      bubbles.forEach(b => { b.life += d; b.y -= b.v * d; b.x += Math.sin(sec * 3 + b.ph) * 0.4; });
      bubbles = bubbles.filter(b => { if (b.y < 18 || b.life > 4) { pops.push({ x: b.x, y: b.y, t: 0 }); return false; } return true; });
      bubbles.forEach((b, i) => { Pp.piece(x, Pp.oval(b.x, b.y, b.r, b.r * 0.95, { step: 3, amp: 0.5, seed: i + 30 }), i % 3 ? '#7fe08e' : '#b8f2c2', { grain: 0.3, shadow: { x: 1, y: 2, blur: 3, a: 0.3 } }); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, 0, 7); x.fill(); });
      pops = pops.filter(p => (p.t += d) < 0.35);
      pops.forEach(p => { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, rr = 6 + p.t * 60; Pp.marker(x, [[p.x + Math.cos(a) * rr * 0.6, p.y + Math.sin(a) * rr * 0.6], [p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr]], '#b8f2c2', 2.2); } });
      x.restore();
    };
    const tk = CST.tick(draw, 30);
    pot.addEventListener('pointerdown', e => {
      const r = pot.getBoundingClientRect(), k = S / 300, px = (e.clientX - r.left) / k, py = (e.clientY - r.top) / k;
      const hit = bubbles.findIndex(b => Math.hypot(b.x - px, b.y - py) < b.r + 8);
      if (hit >= 0) { const b = bubbles.splice(hit, 1)[0]; pops.push({ x: b.x, y: b.y, t: 0 }); CST.sfx('blip'); }
      else { for (let i = 0; i < 5; i++) bubbles.push({ x: px + (Math.random() - 0.5) * 30, y: Math.min(108, py), r: 5 + Math.random() * 9, v: 40 + Math.random() * 40, ph: Math.random() * 6, life: 0 }); CST.sfx('drip'); }
      if (!tk.running) draw(0, performance.now());
    });
    pot.classList.add('is-clickable');
    addEventListener('resize', () => { S = 0; });
    new IntersectionObserver(en => { if (en[0].isIntersecting && !CST.reduced()) tk.start(); else { tk.stop(); draw(0, performance.now()); } }).observe(pot);
  }

  /* ---------- TV teaser: flips channels ---------- */
  const teaser = doc.querySelector('[data-teaser]');
  if (teaser && window.CST_SITES) {
    const live = window.CST_SITES.map((s, i) => Object.assign({ ch: i + 1 }, s));
    const noise = teaser.parentNode.querySelector('.crt__noise'), nx = noise.getContext('2d'), osd = teaser.parentNode.querySelector('[data-teaser-ch]');
    let k = 0, timer = null;
    const flip = () => {
      k = (k + 1) % live.length; const s = live[k];
      if (!CST.reduced()) { noise.style.opacity = '1'; const img = nx.createImageData(80, 50); for (let i = 0; i < img.data.length; i += 4) { const v = 60 + Math.random() * 150; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; } nx.putImageData(img, 0, 0); }
      setTimeout(() => { teaser.src = 'assets/img/sites/' + s.slug + '.webp'; osd.textContent = 'CH ' + String(s.ch).padStart(2, '0'); noise.style.opacity = ''; }, 160);
    };
    new IntersectionObserver(en => { clearInterval(timer); if (en[0].isIntersecting && !CST.reduced()) timer = setInterval(flip, 2600); }).observe(teaser);
  }
})();
