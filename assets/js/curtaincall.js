/* The curtain call: the paper cast takes a bow on a second shoebox stage. Applaud and paper roses arc onto the
   boards while confetti flutters down (real falling-paper physics: it glides, tumbles and settles). */
(function () {
  'use strict';
  const CST = window.CST, doc = document, M = CST.marionette, Pp = CST.paper, Sc = CST.scenery, Ph = CST.phys;
  const foot = doc.querySelector('.curtaincall'); if (!foot || !M || !CST.paperStage) return;
  const stg = foot.querySelector('.curtaincall__stage'), cv = stg.querySelector('canvas');
  const btn = foot.querySelector('[data-applaud]'), countEl = foot.querySelector('[data-roses]');
  let world = null, cast = [], roses = [], confetti = null, floorY = 0, frontY = 0, W = 0, H = 0, cw = 0, bowed = false, gusSpin = 0, roseSpr = null;
  let total = CST.store.get('roses', 0); countEl.textContent = total;
  const COLORS = ['#d8483e', '#f6c445', '#3d6fbf', '#5aa858', '#f2a0b8', '#ee8a3a', '#9d82d1', '#fbf6ea'];

  function build(S, w, h) {
    W = w; H = h; const narrow = W < 640;
    cw = narrow ? 12 : Math.min(30, Math.max(16, W * 0.02));
    floorY = H - Math.max(70, H * 0.22); frontY = Math.min(H - 12, floorY + Math.max(20, H * 0.07));
    const backY = floorY - Math.max(18, H * 0.05), r = Pp.rng(77);
    S.paint('sky', x => {
      x.fillStyle = '#5a1f33'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { const sx = r() * W, sy = 20 + r() * (backY - 40) * 0.8; Pp.piece(x, Pp.cut(Sc.star(sx, sy, 3 + r() * 4), { amp: 0.2, step: 2, seed: i }), r() < 0.6 ? '#f6c445' : '#fbf6ea', { grain: 0.4, edge: 0 }); }
      const g = []; for (let xx = -10; xx <= W + 10; xx += 24) g.push([xx, 0], [xx + 12, 22 + (Math.floor(xx / 24) % 2) * 6]);
      g.push([W + 10, 0]); Pp.piece(x, g, '#f6c445', { grain: 0.5, shadow: { x: 0, y: 3, blur: 4, a: 0.35 } });
    });
    S.paint('floor', x => {
      Pp.piece(x, Pp.cut([[-20, backY], [W + 20, backY], [W + 20, H + 20], [-20, H + 20]], { amp: 1, step: 10, seed: 5 }), '#c99f6e', { grain: 0.9 });
      for (let i = -30; i <= 30; i++) { const xf = W / 2 + i * 58; Pp.crayon(x, [[W / 2 + (xf - W / 2) * 0.62, backY + 2], [xf, frontY + 4]], 'rgba(110,72,38,.42)', 1.3, { seed: i + 60, passes: 1 }); }
    });
    S.paint('curtain', x => Sc.pencil(x, cw - 6, W - cw + 6, 10, narrow ? 8 : 10));
    const len = frontY - 10, cols = narrow ? 9 : 12, gather = narrow ? 0.1 : 0.12;
    const L = S.cloth({ side: -1, edge: cw + 2, mid: W / 2 + 8, top: 12, length: len, cols, rows: 16, gather, open: 1, color: [196, 44, 54], trim: '#f6c445', trimW: 2.4, rings: 2.2 });
    const R = S.cloth({ side: 1, edge: W - cw - 2, mid: W / 2 - 8, top: 12, length: len, cols, rows: 16, gather, open: 1, color: [196, 44, 54], trim: '#f6c445', trimW: 2.4, rings: 2.2 });
    L.floor = R.floor = frontY + 2;
    for (let i = 0; i < 90; i++) { L.step(1 / 60); R.step(1 / 60); }
    S.paint('front', x => {
      const hole = Pp.cut([[cw, 0], [W - cw, 0], [W - cw, frontY], [cw, frontY]], { amp: 1.2, step: 8, seed: 9 });
      x.save(); x.beginPath(); x.rect(-10, -10, W + 20, H + 20); x.moveTo(hole[0][0], hole[0][1]); for (let i = hole.length - 1; i > 0; i--) x.lineTo(hole[i][0], hole[i][1]); x.closePath();
      x.fillStyle = '#c49a6c'; x.fill('evenodd'); x.fillStyle = Pp.grain(x); x.fill('evenodd'); x.restore();
      const n = Math.max(4, Math.round(W / 130)), caps = ['#d8483e', '#3d6fbf', '#f6c445', '#5aa858'], by = frontY + (H - frontY) * 0.5;
      for (let i = 0; i < n; i++) { const bx = (i + 0.5) * W / n; Sc.flame(x, bx, by - 1, Math.max(10, (H - frontY) * 0.55), 40 + i); Sc.bottlecap(x, bx, by + 2, Math.max(6, Math.min(11, W / 120)), caps[i % caps.length], i); }
    });
    const u = Math.max(0.95, Math.min(2.1, (floorY - 40) * 0.62 / 128, W / 480));
    const SL = (floorY + 50) / u - 94;
    world = new M.World({ g: 640 });
    const xs = narrow ? [0.18, 0.43, 0.67, 0.86] : [0.25, 0.42, 0.58, 0.74];
    cast = ['wizard', 'ciprian', 'chef', 'footballer'].map((k, i) => world.add(new M.Puppet(k, { x: W * xs[i], floor: floorY, u, stringLen: SL, seed: i * 3 + 1 })));
    cast[1].holdsBar = true;
    cast.push(world.add(new M.Puppet('bot', { x: 0, floor: floorY, u: u * 0.48, dangle: 6, autoLen: true, parent: { puppet: cast[1], point: 'haR', dx: 0, dy: 1 } })));
    world.settle(300);
    confetti = new Ph.Flutter({ floor: floorY + (frontY - floorY) * 0.7, left: cw, right: W - cw, g: 520 });
    roses = roses.filter(q => q.landed).map(q => Object.assign(q, { x: q.fx * W, y: floorY + q.fy })).slice(-60);
    roseSpr = null;
  }
  function roseSprite(px) {
    if (roseSpr && roseSpr.px === px) return roseSpr;
    const s = 26, c = Pp.canvas(s * 2 * px, s * px), x = c.getContext('2d'); x.scale(px, px);
    Pp.crayon(x, [[4, s / 2], [s + 6, s / 2 + 1]], '#3d8a4b', 2.4, { seed: 3 });
    Pp.piece(x, Pp.oval(s * 0.55, s / 2 - 4, 5, 2.4, { amp: 0.2, seed: 4 }), '#5aa858', { grain: 0.4 });
    Pp.piece(x, Pp.oval(s + 12, s / 2, 9, 8.5, { step: 2, amp: 0.5, seed: 5 }), '#d8483e', { grain: 0.5, shadow: { x: 1, y: 1.5, blur: 2, a: 0.3 } });
    const sp = []; for (let i = 0; i < 26; i++) { const a = i * 0.5, rr = 1 + i * 0.27; sp.push([s + 12 + Math.cos(a) * rr, s / 2 + Math.sin(a) * rr]); }
    Pp.marker(x, sp, '#8e1f26', 1.1);
    return (roseSpr = { c, px, w: s * 2, h: s });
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
  function confettiBurst(n) {
    for (let i = 0; i < n; i++) confetti.add({ x: cw + Math.random() * (W - cw * 2), y: -10 - Math.random() * 120, vx: (Math.random() - 0.5) * 60, vy: 20 + Math.random() * 40, c: COLORS[i % COLORS.length], size: 6 + Math.random() * 6, shape: Math.random() < 0.3 ? 1 : 0, keep: 12 + Math.random() * 8 });
  }
  function step(S, dt) {
    world.step(dt);
    if (gusSpin > 0) gusSpin = Math.max(0, gusSpin - dt);
    roses.forEach(r => {
      if (r.delay > 0) { r.delay -= dt; return; }
      if (!r.landed) {
        r.vy += H * 2.9 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt;
        if (r.vy > 0 && r.y >= floorY + 6) { r.landed = true; r.y = floorY + 4 + Math.random() * (frontY - floorY - 8); r.rot = (Math.random() - 0.5) * 0.8; r.fx = r.x / W; r.fy = r.y - floorY; CST.sfx('thud'); }
      }
    });
    if (roses.length > 80) roses.splice(0, roses.length - 80);
    const pt = S.pointer;
    if (pt.inside && Math.abs(pt.vx) + Math.abs(pt.vy) > 1) confetti.blow(pt.x, pt.y, pt.vx * 40, pt.vy * 40, 60);
    confetti.step(dt);
  }
  function drawLayer(S, name, x) {
    if (name !== 'cast') return;
    const L = CST.lamp, rr = S.rect, so = { x: 1.6 * cast[0].u, y: 1.8 * cast[0].u };
    if (rr) { const dx = W / 2 - (L.x - rr.left), dy = H * 0.6 - (L.y - rr.top), d = Math.hypot(dx, dy) || 1; so.x = dx / d * 1.6 * cast[0].u; so.y = Math.max(0.6, dy / d) * 1.8 * cast[0].u; }
    if (!S.gl) { x.fillStyle = 'rgba(40,20,10,.25)'; cast.forEach(p => { if (p.parent) return; const b = p.pts; x.beginPath(); x.ellipse((b.ftL.x + b.ftR.x) / 2, floorY + 2, 20 * p.u, 3.6 * p.u, 0, 0, 7); x.fill(); }); }
    cast.forEach(p => p.draw(x, { shadow: so, atop: !!S.gl }));
    const u = cast[0].u * 0.85, gx = W * (W < 640 ? 0.94 : 0.86), gy = floorY - 10 * u;
    x.save(); x.translate(gx, gy); x.scale(gusSpin > 0 ? Math.cos((1.2 - gusSpin) * 10) || 0.05 : 1, 1); M.drawGus(x, 0, 0, u, world.t, { tomato: true }); x.restore();
    const px = S.dpr, spr = roseSprite(px);
    roses.forEach(r => { if (r.delay > 0) return; x.save(); x.translate(r.x, r.y); x.rotate(r.rot); x.scale(1.25, 1.25); x.drawImage(spr.c, -spr.w * 0.7, -spr.h / 2, spr.w, spr.h); x.restore(); });
    confetti.items.forEach(p => {
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.cos(p.flip) || 0.06);
      x.fillStyle = p.c; const s = p.size;
      if (p.shape === 1) { x.beginPath(); x.moveTo(-s / 2, -s / 3); x.lineTo(s / 2, -s / 4); x.lineTo(0, s / 2); x.closePath(); x.fill(); } else x.fillRect(-s / 2, -s / 4, s, s / 2);
      x.restore();
    });
  }
  function down(S, pt) {
    const p = world.pick(pt.x, pt.y);
    if (p) { p.act(Math.random() < 0.5 ? 'bow' : 'wave'); p.talk = 0.8; CST.sfx('pluck'); return true; }
    if (!CST.reduced() && world.pluck(pt.x, pt.y)) { CST.sfx('pluck'); return true; }
    if (pt.y > floorY - 30) { const i = roses.findIndex(r => r.landed && Math.hypot(r.x - pt.x, r.y - pt.y) < 22); if (i >= 0) { const r = roses[i]; r.landed = false; r.vy = -H * 1.1; r.vx = (Math.random() - 0.5) * 200; r.vr = (Math.random() - 0.5) * 16; CST.sfx('blip'); return true; } }
    return false;
  }

  const S = CST.paperStage(cv, {
    layers: [{ name: 'sky', z: 0 }, { name: 'floor', z: 20, mat: 2 }, { name: 'cast', z: 50, every: true }, { name: 'curtain', z: 80, mat: 1 }, { name: 'front', z: 98, mat: 2 }],
    dprCap: 1.4, lampZ: 620, lampR: 60, amb: [0.5, 0.45, 0.48], lightCol: [1, 0.92, 0.78], bg: [0.15, 0.06, 0.08], vig: 0.4,
    build, step, drawLayer, down,
    move: (S, pt) => { S.cv.classList.toggle('is-grab', !!world.pick(pt.x, pt.y)); }
  });

  btn.addEventListener('click', () => {
    total += 3; CST.store.set('roses', total); countEl.textContent = total;
    if (CST.reduced()) { CST.sfx('applause'); return; }
    throwRoses(3); confettiBurst(70); bowAll(true); S.start();
  });
  new IntersectionObserver(en => {
    S.visible = en[0].isIntersecting;
    if (S.visible) { S.start(); if (!bowed && en[0].intersectionRatio > 0.35 && !CST.reduced()) setTimeout(() => bowAll(false), 300); }
    else S.stop();
  }, { threshold: [0, 0.4] }).observe(stg);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) S.stop(); else S.start(); });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (S.resize()) { world.settle(30); S.still(); } }, 150); });
  S.visible = false;
  S.resize(true); world.settle(30); S.still();
  CST.curtainCall = { engine: S };
})();
