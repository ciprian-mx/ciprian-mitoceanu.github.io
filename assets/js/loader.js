/* Before the show: the ticket is a punched card. It drops in on two strings in front of the closed curtains and a
   keypunch works across it column by column. Every hole is the real IBM 029 card code for the line it spells, the
   holes show the felt curtain behind, and every chad flutters to the floor. A rubber stamp admits you, the card is
   flown out and the curtains part. About three and a half seconds; Enter, Escape or the button skips it. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, root = doc.documentElement, win = window;
  const box = doc.getElementById('rehearsal');
  CST.replayIntro = function () { location.href = location.pathname + '?replay#top'; };
  function finish() {
    try { sessionStorage.setItem('cst.booted', '1'); } catch (e) { /* ignore */ }
    if (/[?&]replay\b/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
    doc.dispatchEvent(new CustomEvent('cst:booted'));
  }
  if (!box || !root.classList.contains('booting')) { setTimeout(() => doc.dispatchEvent(new CustomEvent('cst:booted')), 0); return; }

  const Pp = CST.paper, Ph = CST.phys;
  const card = box.querySelector('.rehearsal__card'), cv = box.querySelector('.rehearsal__canvas'), stampC = box.querySelector('.rehearsal__stamp');
  const fx = box.querySelector('.rehearsal__chads'), skipBtn = box.querySelector('.rehearsal__skip'), status = box.querySelector('.rehearsal__status');
  const x = cv.getContext('2d'), fxx = fx.getContext('2d');
  const LINE = '10 PRINT "PLACES, PLEASE!"';

  /* ---- IBM 029 card code: the rows punched for each character. Rows from the top edge: 12, 11, 0, 1 ... 9 ---- */
  const ROWS = ['12', '11', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const SPECIAL = { '&': '12', '-': '11', '/': '0 1', '.': '12 8 3', '<': '12 8 4', '(': '12 8 5', '+': '12 8 6', '!': '11 8 2', $: '11 8 3', '*': '11 8 4', ')': '11 8 5', ';': '11 8 6', ',': '0 8 3', '%': '0 8 4', _: '0 8 5', '>': '0 8 6', '?': '0 8 7', ':': '8 2', '#': '8 3', '@': '8 4', "'": '8 5', '=': '8 6', '"': '8 7' };
  function rowsFor(ch) {
    const c = ch.charCodeAt(0); let k = '';
    if (ch >= '0' && ch <= '9') k = ch;
    else if (ch >= 'A' && ch <= 'I') k = '12 ' + (c - 64);
    else if (ch >= 'J' && ch <= 'R') k = '11 ' + (c - 73);
    else if (ch >= 'S' && ch <= 'Z') k = '0 ' + (c - 81);
    else k = SPECIAL[ch] || '';
    return k ? k.split(' ').map(r => ROWS.indexOf(r)) : [];
  }
  CST.cardCode = rowsFor;

  /* ---- the card: manila, one corner cut off, the digits 0-9 printed down every column ---- */
  let W = 0, H = 0, dpr = 1, N = 40, G = null, punched = 0, stamped = false;
  function layout() {
    W = card.clientWidth; H = card.clientHeight; N = W < 560 ? 30 : 40;
    dpr = CST.hidpi(cv, W, H, 2);
    const x0 = W * 0.045, x1 = W * 0.955, y0 = H * 0.2, y1 = H * 0.92;
    G = { x0, x1, y0, y1, cw: (x1 - x0) / N, rh: (y1 - y0) / 12 };
  }
  const hole = (c, r) => ({ x: G.x0 + (c + 0.5) * G.cw, y: G.y0 + (r + 0.5) * G.rh, w: G.cw * 0.42, h: G.rh * 0.6 });
  function rr(c, px, py, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(px, py, w, h, r); else c.rect(px, py, w, h); }
  function drawCard() {
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const k = H * 0.15, shape = Pp.cut([[k, 1.5], [W - 1.5, 1.5], [W - 1.5, H - 1.5], [1.5, H - 1.5], [1.5, k]], { amp: 0.8, step: 8, seed: 11, nick: 0.02 });
    Pp.piece(x, shape, '#f3e6c4', { grain: 0.75, edge: 0.55 });
    x.save(); Pp.trace(x, shape); x.clip();
    x.fillStyle = 'rgba(216,72,62,.9)'; x.fillRect(0, 0, W, Math.max(3, H * 0.03));
    const ink = 'rgba(64,74,150,', fs = Math.max(5.5, Math.min(G.cw * 0.56, G.rh * 0.64));
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `600 ${fs}px Mali, sans-serif`; x.fillStyle = ink + '.55)';
    for (let c = 0; c < N; c++) for (let d = 0; d <= 9; d++) { const h = hole(c, d + 2); x.fillText(String(d), h.x, h.y + fs * 0.06); }
    x.font = `600 ${fs * 0.48}px Mali, sans-serif`; x.fillStyle = ink + '.42)';
    for (let c = 0; c < N; c++) { const h = hole(c, 2); x.fillText(String(c + 1), h.x, h.y + G.rh * 0.52); }
    x.strokeStyle = ink + '.22)'; x.lineWidth = 1; x.beginPath(); x.moveTo(G.x0, G.y0 - 1.5); x.lineTo(G.x1, G.y0 - 1.5); x.stroke();
    x.font = `700 ${Math.max(7, H * 0.036)}px Mali, sans-serif`; x.textAlign = 'right'; x.fillStyle = ink + '.62)';
    x.fillText("Ciprian's String Theatre", W * 0.97, H * 0.962);
    x.restore();
  }
  /* punch one column: real holes (the curtain shows through), the character printed above, chads set loose */
  function punch(c, quiet) {
    const ch = LINE[c], rows = rowsFor(ch);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    rows.forEach(r => {
      const h = hole(c, r), rad = Math.min(h.w, h.h) * 0.28;
      x.save(); x.globalCompositeOperation = 'destination-out'; rr(x, h.x - h.w / 2, h.y - h.h / 2, h.w, h.h, rad); x.fill(); x.restore();
      x.strokeStyle = 'rgba(110,78,40,.5)'; x.lineWidth = 1; rr(x, h.x - h.w / 2 - 0.6, h.y - h.h / 2 - 0.6, h.w + 1.2, h.h + 1.2, rad); x.stroke();
      if (!quiet) chad(h);
    });
    if (ch !== ' ') {
      const h = hole(c, 0), fs = Math.min(G.cw * 0.95, H * 0.085), j = Pp.rng(31 + c);
      x.save(); x.translate(h.x, H * 0.115 + (j() - 0.5) * fs * 0.12); x.rotate((j() - 0.5) * 0.12);
      x.font = `700 ${fs}px Mali, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2b2420'; x.fillText(ch, 0, 0);
      x.restore();
    }
    return rows.length;
  }

  /* ---- the rubber stamp: red ink that never quite covers ---- */
  function drawStamp() {
    const sw = stampC.clientWidth, sh = stampC.clientHeight, d = CST.hidpi(stampC, sw, sh, 2), s = stampC.getContext('2d');
    s.setTransform(d, 0, 0, d, 0, 0); s.clearRect(0, 0, sw, sh);
    const red = '#c9303a', lw = Math.max(2, sh * 0.06);
    s.strokeStyle = red; s.lineWidth = lw; rr(s, lw, lw, sw - lw * 2, sh - lw * 2, sh * 0.16); s.stroke();
    s.lineWidth = lw * 0.45; rr(s, lw * 2.6, lw * 2.6, sw - lw * 5.2, sh - lw * 5.2, sh * 0.1); s.stroke();
    s.fillStyle = red; s.font = `800 ${sh * 0.42}px Sniglet, Mali, sans-serif`; s.textAlign = 'center'; s.textBaseline = 'middle'; s.fillText('ADMIT ONE', sw / 2, sh * 0.54, sw * 0.8);
    s.globalCompositeOperation = 'destination-out'; s.globalAlpha = 0.5; s.fillStyle = Pp.grain(s); s.fillRect(0, 0, sw, sh);
    const r = Pp.rng(77); s.globalAlpha = 0.85; s.fillStyle = '#000'; for (let i = 0; i < 26; i++) { s.beginPath(); s.arc(r() * sw, r() * sh, 0.6 + r() * 1.8, 0, 7); s.fill(); }
    s.globalCompositeOperation = 'source-over'; s.globalAlpha = 1;
  }

  /* ---- chads: the little rectangles of card, falling like paper does ---- */
  const chads = new Ph.Flutter({ floor: 1e9, g: 760 });
  let fxW = 0, fxH = 0, fxd = 1;
  function sizeFx() { fxW = win.innerWidth; fxH = win.innerHeight; fxd = CST.hidpi(fx, fxW, fxH, 2); chads.floor = fxH - 8; chads.left = 0; chads.right = fxW; }
  function chad(h) {
    const r = card.getBoundingClientRect(), sx = r.width / W, sy = r.height / H;
    chads.add({ x: r.left + h.x * sx, y: r.top + h.y * sy, vx: (Math.random() - 0.5) * 80, vy: 30 + Math.random() * 70, cw: h.w * sx, ch: h.h * sy, keep: 5 });
  }
  function drawChads() {
    fxx.setTransform(fxd, 0, 0, fxd, 0, 0); fxx.clearRect(0, 0, fxW, fxH);
    for (const p of chads.items) {
      fxx.save(); fxx.translate(p.x, p.y); fxx.rotate(p.a); fxx.scale(1, Math.max(0.12, Math.abs(Math.cos(p.flip))));
      fxx.fillStyle = '#f3e6c4'; fxx.fillRect(-p.cw / 2, -p.ch / 2, p.cw, p.ch);
      fxx.strokeStyle = 'rgba(110,78,40,.45)'; fxx.lineWidth = 0.8; fxx.strokeRect(-p.cw / 2, -p.ch / 2, p.cw, p.ch);
      fxx.restore();
    }
  }

  /* ---- the card hangs on two strings: it drops in on a spring, swings like a pendulum, jolts at every punch ---- */
  const drop = { x: -1.3 * win.innerHeight, v: 0 }, swing = { x: 0, v: 0 };
  let target = 0, flying = false, done = false, raf = 0, last = 0, t0 = 0;
  function moveCard(dt) {
    Ph.spring(drop, target, flying ? 70 : 85, flying ? 3 : 10, dt);
    Ph.spring(swing, 0, 5.5, 0.9, dt);
    card.style.transform = `translate3d(0,${drop.x.toFixed(1)}px,0) rotate(${swing.x.toFixed(4)}rad)`;
  }
  card.addEventListener('pointerdown', e => { // give it a push
    const r = card.getBoundingClientRect(); swing.v += (e.clientX < r.left + r.width / 2 ? 1 : -1) * 0.12; drop.v += 40; CST.sfx('pluck');
  });

  const START = 0.62, GAP = 0.064; // seconds: when the keypunch starts, and how long each column takes
  function frame(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    if (!done) {
      const due = Math.min(LINE.length, Math.max(0, Math.floor((t - START) / GAP) + 1));
      while (punched < due) { if (punch(punched)) { CST.sfx('click'); swing.v += (Math.random() - 0.5) * 0.035; drop.v += 26; } punched++; }
      if (punched >= LINE.length && t > START + LINE.length * GAP + 0.12) converge();
    }
    moveCard(dt); chads.step(dt); drawChads();
    raf = requestAnimationFrame(frame);
  }
  function stamp() {
    if (stamped) return; stamped = true; drawStamp(); stampC.classList.add('is-on');
    setTimeout(() => { drop.v += 120; swing.v += 0.04; CST.sfx('gavel'); }, 120);
    status.textContent = 'Ticket stamped. The curtain is going up.';
  }
  function converge(fast) { // every column punched: stamp it, then fly it out
    if (done) return; done = true;
    while (punched < LINE.length) punch(punched++, fast);
    setTimeout(stamp, fast ? 40 : 100);
    setTimeout(flyOut, fast ? 480 : 760);
  }
  function flyOut() {
    flying = true; target = -1.6 * win.innerHeight; box.classList.add('is-flying', 'is-lingering'); CST.sfx('pluck');
    setTimeout(() => {
      root.classList.remove('booting'); CST.sfx('whoosh');
      doc.dispatchEvent(new CustomEvent('cst:curtains'));
      setTimeout(() => { finish(); CST.sfx('tada'); cancelAnimationFrame(raf); box.classList.remove('is-flying', 'is-lingering'); }, 1400);
    }, 560);
  }
  function skip(e) { if (e) e.preventDefault(); if (!done) converge(true); }
  skipBtn.addEventListener('click', skip);
  doc.addEventListener('keydown', function onKey(e) {
    if (flying) { doc.removeEventListener('keydown', onKey); return; }
    if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') skip(e);
  });
  addEventListener('resize', () => { if (flying || !G) return; layout(); drawCard(); for (let c = 0; c < punched; c++) punch(c, true); sizeFx(); if (stamped) drawStamp(); });

  function start() {
    layout(); drawCard(); sizeFx();
    card.style.transformOrigin = '50% ' + Math.round(-win.innerHeight * 0.6) + 'px';
    skipBtn.focus({ preventScroll: true });
    if (CST.reduced()) { // no motion: show the finished ticket, then go straight to the stage
      done = true; for (let c = 0; c < LINE.length; c++) punch(c, true); punched = LINE.length;
      drop.x = 0; card.style.transform = 'none'; drawStamp(); stampC.classList.add('is-on'); stamped = true;
      status.textContent = 'Ticket stamped. The curtain is going up.';
      setTimeout(() => { root.classList.remove('booting'); doc.dispatchEvent(new CustomEvent('cst:curtains')); finish(); }, 900);
      return;
    }
    swing.v = 0.16;
    raf = requestAnimationFrame(frame);
  }
  if (doc.fonts && doc.fonts.ready) Promise.race([doc.fonts.ready, new Promise(r2 => setTimeout(r2, 600))]).then(start); else start();
})();
