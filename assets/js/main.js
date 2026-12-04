/* Home page wiring: games (tickets and booths), the T shortcut, the puppet headshot, kitchen, cauldron and the TV teaser. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, S = CST.scene;

  /* ---------- Games: a ticket gets torn, the booth flies in ---------- */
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
      const body = CST.el('div'); let cleanup = null;
      const w = CST.win.open({ title: def.title, body, size: def.size, from, dismissable: false, onClose: () => { if (typeof cleanup === 'function') cleanup(); } });
      cleanup = def.mount(body, w);
      w.place();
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

  /* ---------- T: play as pixel me ---------- */
  doc.addEventListener('keydown', e => {
    if (e.key !== 't' && e.key !== 'T') return;
    if (e.ctrlKey || e.metaKey || e.altKey || CST.win.stack.length || (CST.world && CST.world.on)) return;
    const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (doc.documentElement.classList.contains('booting')) return;
    e.preventDefault(); e.stopPropagation(); doc.dispatchEvent(new CustomEvent('cst:transform'));
  });

  /* ---------- Headshot: real me / puppet me ---------- */
  const shot = doc.querySelector('.headshot');
  if (shot && CST.marionette) {
    const cv = shot.querySelector('canvas'), btn = shot.querySelector('[data-puppet-toggle]'), M = CST.marionette;
    let world = null, p = null, tk = null, sz = 0;
    function setup() {
      sz = cv.clientWidth || 320; const dpr = CST.hidpi(cv, sz, sz, 2);
      const u = sz / 74; world = new M.World({ g: 640 });
      p = world.add(new M.Puppet('ciprian', { x: sz / 2, floor: sz * 0.4 + 110.6 * u, u, stringLen: 40, seed: 3 }));
      world.settle(300); cv._dpr = dpr;
    }
    function draw() {
      const x = cv.getContext('2d'), d = cv._dpr; x.setTransform(d, 0, 0, d, 0, 0);
      const g = x.createRadialGradient(sz / 2, sz * 0.35, 10, sz / 2, sz * 0.5, sz * 0.8); g.addColorStop(0, '#5a1f2a'); g.addColorStop(1, '#1b0a10');
      x.fillStyle = g; x.fillRect(0, 0, sz, sz);
      x.fillStyle = 'rgba(255,230,170,.10)'; x.beginPath(); x.moveTo(sz * 0.38, 0); x.lineTo(sz * 0.62, 0); x.lineTo(sz * 0.9, sz); x.lineTo(sz * 0.1, sz); x.fill();
      p.draw(x);
    }
    const loop = (dt) => { world.step(dt / 1000); draw(); };
    btn.addEventListener('click', () => {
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

  /* ---------- The cauldron (In rehearsal) ---------- */
  const pot = doc.querySelector('.cauldron canvas');
  if (pot) {
    const x = pot.getContext('2d'); pot.width = 72; pot.height = 72;
    const bubbles = [];
    const draw = (dt, t) => {
      x.clearRect(0, 0, 72, 72);
      for (let i = 0; i < 6; i++) { const f = Math.sin(t / 90 + i) > 0; S.R(x, 18 + i * 6, 60 - (f ? 4 : 2), 4, f ? 8 : 6, f ? '#ffc65c' : '#e8642c'); }
      S.R(x, 14, 66, 44, 4, '#3a2a20'); S.R(x, 16, 62, 3, 6, '#1d1a2b'); S.R(x, 53, 62, 3, 6, '#1d1a2b');
      S.circ(x, 36, 44, 19, '#1d1a2b'); S.circ(x, 36, 44, 17, '#2b2c3e'); S.R(x, 15, 26, 43, 5, '#1d1a2b'); S.R(x, 17, 27, 39, 3, '#3c3d52');
      S.R(x, 19, 30, 35, 3, '#55d16b'); S.R(x, 21, 30, 10, 1, '#a6f5b4');
      S.R(x, 26, 44, 6, 1, '#3c3d52'); S.R(x, 41, 50, 6, 1, '#3c3d52');
      if (!CST.reduced() && Math.random() < 0.3) bubbles.push({ x: 20 + Math.random() * 32, y: 30, r: Math.random() < 0.3 ? 2 : 1, l: 40 });
      bubbles.forEach(b => { b.y -= 0.6; b.x += Math.sin((b.y + t / 100)) * 0.3; b.l--; S.circ(x, Math.round(b.x), Math.round(b.y), b.r, b.l > 10 ? '#6cf08a' : '#c6ffd4'); });
      for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].l <= 0) bubbles.splice(i, 1);
      S.text(x, '2027', 28, 46, '#6f7398');
    };
    const tk = CST.tick(draw, 12); draw(0, 0);
    new IntersectionObserver(en => { if (en[0].isIntersecting && !CST.reduced()) tk.start(); else tk.stop(); }).observe(pot);
  }

  /* ---------- TV teaser: flips channels ---------- */
  const teaser = doc.querySelector('[data-teaser]');
  if (teaser && window.CST_SITES) {
    const live = window.CST_SITES.map((s, i) => Object.assign({ ch: i + 1 }, s));
    const noise = teaser.parentNode.querySelector('.crt__noise'), nx = noise.getContext('2d'), osd = teaser.parentNode.querySelector('[data-teaser-ch]');
    let k = 0, timer = null;
    const flip = () => {
      k = (k + 1) % live.length; const s = live[k];
      if (!CST.reduced()) { noise.classList.add('is-on'); const img = nx.createImageData(80, 50); for (let i = 0; i < img.data.length; i += 4) { const v = 60 + Math.random() * 150; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; } nx.putImageData(img, 0, 0); }
      setTimeout(() => { teaser.src = 'assets/img/sites/' + s.slug + '.webp'; osd.textContent = 'CH ' + String(s.ch).padStart(2, '0'); noise.classList.remove('is-on'); }, 160);
    };
    new IntersectionObserver(en => { clearInterval(timer); if (en[0].isIntersecting && !CST.reduced()) timer = setInterval(flip, 2600); }).observe(teaser);
  }
})();
