/* The hero: a shoebox theatre made at the kitchen table. Cardboard proscenium, a pencil for a curtain rod, felt
   curtains, a paper moon and stars on threads, cotton clouds, a castle, pine trees on popsicle sticks, bottle-cap
   footlights and a cast of paper marionettes you can drag, poke and pluck. Rendered by PaperStage (shaders). */
(function () {
  'use strict';
  const CST = window.CST, doc = document, M = CST.marionette, Pp = CST.paper, Sc = CST.scenery;
  const stage = doc.querySelector('.stage'); if (!stage || !M || !CST.paperStage) return;
  const cv = stage.querySelector('.stage__canvas'), bill = stage.querySelector('.bill');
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
      { t: 'I am a tissue box with ambitions.' }
    ],
    duck: [
      { t: "Explain your code to me, line by line. I won't interrupt. I'm rubber." },
      { t: 'Quack. Translation: did you check for an off-by-one?' },
      { t: 'Half his bugs got fixed while he was explaining them to me. I take full credit.' },
      { t: "I'm the most senior engineer in this theatre. I just never say anything in meetings." }
    ],
    pc: [
      { t: 'Loading a witty remark... 99%... 99%... 99%...' },
      { t: 'I ran his first Hello, World. Proudest moment of my career.' },
      { t: 'Every time he trains a model on me, my fan sounds like a hairdryer.' },
      { t: 'Want to race some sorting algorithms? I promise not to overheat.', a: { label: 'Play Sort race', game: 'sortrace' } }
    ],
    bug: [
      { t: "I'm not a bug. I'm an undocumented feature." },
      { t: 'Works on my machine.' },
      { t: 'My great-great-grandma got stuck in a relay in 1947. Computers have had bugs ever since.' },
      { t: 'I kick bits around all day. Think you can get a ball past a goalkeeper that learns?', a: { label: 'Take a penalty', game: 'penalty' } }
    ]
  };
  const TRICK = { ciprian: 'conduct', bot: 'dance', duck: 'quack', pc: 'boot', bug: 'kick' };
  const SOUND = { ciprian: 'tada', bot: 'blip', duck: 'quack', pc: 'boot', bug: 'scuttle' };
  const quipAt = {};

  let world = null, ball = null, P = {}, region = null, floorY = 0, backY = 0, frontY = 0, cw = 0, topY = 0, rodY = 0;
  let gus = null, inWorld = false, entered = false, ballRest = 0, drag = null, curtainsAt = 0, opening = null;
  const booting = () => doc.documentElement.classList.contains('booting');

  /* ======================= building the set ======================= */
  function build(S, W, H) {
    const narrow = W <= 900, hh = CST.headerH();
    cw = narrow ? Math.max(12, W * 0.035) : Math.min(36, Math.max(18, W * 0.022));
    topY = hh + (narrow ? 4 : 8); rodY = topY + 14;
    floorY = narrow ? H - Math.max(40, H * 0.065) : Math.round(H * 0.865);
    backY = floorY - Math.max(26, H * 0.06); frontY = Math.min(H - 16, floorY + Math.max(22, H * 0.05));
    const top = narrow ? bill.offsetTop + bill.offsetHeight + 24 : hh + 80;
    const gatherK = narrow ? 0.1 : 0.12, curtW = (W / 2 - cw) * gatherK * 1.9 + 10;
    const x0 = narrow ? cw + curtW * 0.7 : bill.offsetLeft + bill.offsetWidth + Math.max(44, W * 0.035), x1 = W - cw - curtW - (narrow ? 8 : 26);
    region = { x0, x1, top, W, H };
    const r = Pp.rng(2026), C = Pp.C;

    /* -- the back wall: a sheet of navy construction paper with crayon stars -- */
    S.paint('sky', (x) => {
      x.fillStyle = '#26336e'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < Math.round(W * H / 9000); i++) {
        const sx = r() * W, sy = topY + r() * (backY - topY) * 0.7, s = 2 + r() * 3.5, col = r() < 0.7 ? '#f6e7a0' : '#fbfaf6', a0 = r() * Math.PI;
        if (r() < 0.35) { x.fillStyle = col; x.globalAlpha = 0.75; x.beginPath(); x.arc(sx, sy, 1.2 + r(), 0, 7); x.fill(); x.globalAlpha = 1; continue; }
        for (let k = 0; k < 3; k++) { const a = a0 + k * Math.PI / 3; Pp.crayon(x, [[sx - Math.cos(a) * s, sy - Math.sin(a) * s], [sx + Math.cos(a) * s, sy + Math.sin(a) * s]], col, 1.2, { seed: i * 3 + k, alpha: 0.8, passes: 1 }); }
      }
      const gx = narrow ? W * 0.22 : W * 0.6, gy = topY + (backY - topY) * 0.16; // a crayon swirl, because every kid draws one
      const sw = []; for (let i = 0; i < 40; i++) { const a = i * 0.42, rr = 3 + i * 0.9; sw.push([gx + Math.cos(a) * rr * 1.5, gy + Math.sin(a) * rr * 0.6]); }
      Pp.crayon(x, sw, 'rgba(160,170,255,.55)', 1.6, { seed: 7, alpha: 0.5, passes: 1 });
    });

    /* -- far: purple hills, and things hanging from the rod: moon, stars, clouds -- */
    S.paint('far', x => { Sc.hills(x, W, backY - H * 0.05, H * 0.2, '#5a4a9c', 31, Math.max(110, W * 0.1)); });
    const moonR = Math.max(24, Math.min(46, H * 0.05)), moonX = narrow ? W * 0.74 : x1 - moonR * 1.4;
    const moon = S.sprite(moonR * 2 + 12, moonR * 2 + 12, moonR + 6, moonR + 6, x => {
      Pp.piece(x, Pp.oval(0, 0, moonR, moonR, { step: 3, amp: 0.9, seed: 41 }), '#f5dd7e', { grain: 0.7 });
      [[-0.35, -0.25, 0.2], [0.32, 0.28, 0.14], [-0.1, 0.45, 0.1], [0.42, -0.35, 0.09]].forEach(([a, b, rr], i) => Pp.scribble(x, a * moonR, b * moonR, rr * moonR, rr * moonR * 0.8, '#e3b552', { seed: 42 + i, alpha: 0.55 }));
      Pp.marker(x, [[-moonR * 0.5, -moonR * 0.02], [-moonR * 0.32, moonR * 0.06], [-moonR * 0.14, -moonR * 0.02]], '#7a5520', 1.6);
      Pp.marker(x, [[moonR * 0.14, -moonR * 0.02], [moonR * 0.32, moonR * 0.06], [moonR * 0.5, -moonR * 0.02]], '#7a5520', 1.6);
      Pp.marker(x, [[-moonR * 0.22, moonR * 0.34], [0, moonR * 0.46], [moonR * 0.22, moonR * 0.34]], '#7a5520', 1.6);
      Pp.scribble(x, -moonR * 0.56, moonR * 0.26, moonR * 0.13, moonR * 0.08, '#ee8a82', { seed: 46, alpha: 0.6 }); Pp.scribble(x, moonR * 0.56, moonR * 0.26, moonR * 0.13, moonR * 0.08, '#ee8a82', { seed: 47, alpha: 0.6 });
    });
    const moonLen = Math.max(40, H * 0.24 - rodY);
    const moonIt = S.item({ layer: 'far', kind: 'hang', x: moonX, y: rodY, len: moonLen, spr: { c: moon.c, ax: moon.ax, ay: moon.ay - moonR, w: moon.w, h: moon.h }, cy: moonR, r: moonR + 6, c: 0.9, turn: 0.5,
      onTap: it => { it.flip = S.t; CST.sfx('bell'); },
      draw: (x, p, it) => { const s = moon; let sx = 1; if (it.flip !== undefined) { const e = (S.t - it.flip) / 0.9; if (e >= 1) it.flip = undefined; else { sx = Math.cos(e * Math.PI * 2); it.layer.dirty = true; } } x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.scale(Math.abs(sx) < 0.05 ? 0.05 : sx, 1); x.drawImage(sx < 0 ? moonBack.c : s.c, -s.ax, -s.ay + moonR, s.w, s.h); x.restore(); } });
    const moonBack = S.sprite(moonR * 2 + 12, moonR * 2 + 12, moonR + 6, moonR + 6, x => { Pp.piece(x, Pp.oval(0, 0, moonR, moonR, { step: 3, amp: 0.9, seed: 41 }), '#efe4cc', { grain: 0.9 }); Pp.tape(x, 0, -moonR * 0.6, moonR * 0.9, moonR * 0.3, 0.2, 5); Pp.crayon(x, [[-moonR * 0.4, moonR * 0.2], [moonR * 0.4, moonR * 0.24]], '#9a8a70', 1.2, { seed: 3 }); });
    void moonIt;
    const starCols = ['#f6c445', '#fbfaf6', '#f2a0b8', '#f6c445', '#9fd3d6', '#f6c445'];
    const nStars = narrow ? 3 : 6;
    for (let i = 0; i < nStars; i++) {
      const sr = 9 + r() * 7, sx = narrow ? W * (0.18 + i * 0.22) : (region.x0 - W * 0.05) + (moonX - region.x0) * (i / nStars) + r() * 30;
      if (Math.abs(sx - moonX) < moonR * 2) continue;
      const spr = S.sprite(sr * 2 + 10, sr * 2 + 10, sr + 5, sr + 5, x => Pp.piece(x, Pp.cut(Sc.star(0, 0, sr), { amp: 0.4, step: 3, seed: 60 + i }), starCols[i], { grain: 0.5, edgeW: 1 }));
      S.item({ layer: 'far', kind: 'hang', x: sx, y: rodY, len: 30 + r() * (H * 0.2), spr: { c: spr.c, ax: spr.ax, ay: spr.ay - sr, w: spr.w, h: spr.h }, cy: sr, r: sr + 10, c: 0.7, onTap: () => CST.sfx('pluck') });
    }
    const nClouds = narrow ? 1 : 2;
    for (let i = 0; i < nClouds; i++) {
      const s = Math.max(30, Math.min(56, W * 0.035)), cx = narrow ? W * 0.32 : region.x0 + (region.x1 - region.x0) * (0.22 + i * 0.4);
      const spr = S.sprite(s * 3.6, s * 1.8, s * 1.8, s * 0.9, x => Sc.cloud(x, 0, 0, s, 80 + i));
      S.item({ layer: 'far', kind: 'hang', x: cx, y: rodY, len: H * (0.12 + i * 0.05), spr: { c: spr.c, ax: spr.ax, ay: spr.ay - s * 0.45, w: spr.w, h: spr.h }, cy: s * 0.45, r: s * 1.2, c: 1.1, turn: 0.4 });
    }

    /* -- mid: castle, green hills, pines on popsicle sticks -- */
    const cs = Math.max(0.7, Math.min(1.3, H / 820)), cxp = narrow ? W * 0.28 : region.x0 + (region.x1 - region.x0) * 0.58, cb = backY - H * 0.06;
    S.paint('mid', x => {
      const tower = (dx, h, w, seed) => {
        Pp.piece(x, Pp.rect(cxp + dx * cs, cb - h * cs, w * cs, h * cs + 30, { amp: 0.6, step: 6, seed }), '#9496ad', { grain: 0.6, shadow: { x: 1, y: 2, blur: 3, a: 0.3 } });
        Pp.piece(x, Pp.cut([[cxp + (dx - 4) * cs, cb - h * cs + 2], [cxp + (dx + w / 2) * cs, cb - (h + 30) * cs], [cxp + (dx + w + 4) * cs, cb - h * cs + 2]], { amp: 0.6, step: 5, seed: seed + 1 }), '#6a4f9a', { grain: 0.6, shadow: { x: 1, y: 2, blur: 3, a: 0.3 } });
      };
      tower(-52, 60, 16, 90); tower(-24, 92, 20, 92); tower(12, 74, 18, 94); tower(42, 52, 14, 96);
      Pp.piece(x, Pp.rect(cxp - 46 * cs, cb - 40 * cs, 96 * cs, 40 * cs + 30, { amp: 0.6, step: 6, seed: 98 }), '#a6a8bd', { grain: 0.6, shadow: { x: 1, y: 2, blur: 3, a: 0.3 } });
      for (let i = 0; i < 8; i++) Pp.piece(x, Pp.rect(cxp + (-46 + i * 12.6) * cs, cb - 47 * cs, 7 * cs, 8 * cs, { amp: 0.3, step: 3, seed: 100 + i }), '#a6a8bd', { grain: 0.5 });
      [[-19, 66], [17, 54], [-47, 44], [-6, 24], [28, 22], [46, 34]].forEach(([dx, h], i) => Pp.piece(x, Pp.rect(cxp + dx * cs, cb - h * cs, 5 * cs, 7 * cs, { amp: 0.3, step: 3, seed: 110 + i }), '#f6c445', { grain: 0.3, shadow: { x: 0.6, y: 1, blur: 1.5, a: 0.3 } }));
      Pp.piece(x, Pp.cut([[cxp - 6 * cs, cb], [cxp - 6 * cs, cb - 16 * cs], [cxp, cb - 22 * cs], [cxp + 6 * cs, cb - 16 * cs], [cxp + 6 * cs, cb]], { amp: 0.3, step: 3, seed: 120 }), '#6b4426', { grain: 0.5 });
      Sc.hills(x, W, backY - H * 0.012, H * 0.075, '#3f8a6e', 37, Math.max(150, W * 0.15));
    });
    S.item({ layer: 'mid', kind: 'wobble', x: cxp - 14 * cs, y: cb - 120 * cs, r: 22 * cs, cy: -14 * cs, k: 30, c: 1.4, breeze: 0, draw: (x, p) => {
      x.save(); x.translate(p.x, p.y); x.rotate(p.rot);
      Pp.stick(x, 0, 2, 0, -26 * cs, 2 * cs, '#e0b77c');
      const wv = Math.sin(S.t * 5) * 2 * cs;
      Pp.piece(x, [[1 * cs, -26 * cs], [18 * cs, -22 * cs + wv], [1 * cs, -16 * cs]], '#d8483e', { grain: 0.4 });
      x.restore(); S.L.mid.dirty = true;
    } });
    const nPines = narrow ? 3 : 6;
    for (let i = 0; i < nPines; i++) {
      const ph = Math.max(46, H * (0.08 + r() * 0.05)), px = narrow ? W * (0.1 + i * 0.36) : (i < 2 ? region.x0 + i * 46 : region.x0 + (region.x1 - region.x0) * (0.12 + (i - 2) * 0.24)) + r() * 24;
      const spr = S.sprite(ph * 0.75, ph * 1.12, ph * 0.375, ph * 1.06, x => Sc.pine(x, ph, 130 + i * 5, i % 2 ? '#3d8a4b' : '#4c9a56'));
      S.item({ layer: 'mid', kind: 'wobble', x: px, y: backY - H * 0.006 + r() * 6, spr, r: ph * 0.4, cy: -ph * 0.55, k: 26 + r() * 10, c: 1.2, onTap: () => CST.sfx('pluck') });
    }

    /* -- floor: corrugated cardboard planks with a paper-grass fringe at the back -- */
    S.paint('floor', x => {
      Pp.piece(x, Pp.cut([[-20, backY], [W + 20, backY], [W + 20, H + 20], [-20, H + 20]], { amp: 1, step: 10, seed: 140 }), '#c99f6e', { grain: 0.9 });
      const vx = W / 2, vy = backY - (frontY - backY) * 5;
      for (let i = -40; i <= 40; i++) { const xf = vx + i * Math.max(42, W * 0.036), t = (backY - vy) / (frontY - vy); Pp.crayon(x, [[vx + (xf - vx) * t, backY + 2], [xf, frontY + 6]], 'rgba(110,72,38,.45)', 1.4, { seed: 150 + i, passes: 1 }); }
      [0.38, 0.66].forEach((t, i) => Pp.crayon(x, [[0, backY + (frontY - backY) * t], [W, backY + (frontY - backY) * t + 1]], 'rgba(110,72,38,.32)', 1.2, { seed: 160 + i, passes: 1 }));
      const fr = []; for (let xx = -10; xx <= W + 10; xx += 7) { fr.push([xx, backY + 4]); fr.push([xx + 3.5, backY - 6 - r() * 9]); }
      fr.push([W + 10, backY + 8], [-10, backY + 8]);
      Pp.piece(x, fr, '#5aa858', { grain: 0.5, shadow: { x: 0, y: 2, blur: 3, a: 0.3 } });
    });

    /* -- curtains: a pencil rod and two felt curtains -- */
    S.paint('curtain', x => { Sc.pencil(x, cw - 6, W - cw + 6, rodY, narrow ? 9 : 12); });
    const len = frontY - rodY + 4, rows = 20, cols = narrow ? 11 : 15, open = entered || !booting() ? 1 : 0;
    const L = S.cloth({ side: -1, edge: cw + 2, mid: W / 2 + 10, top: rodY + 2, length: len, cols, rows, gather: gatherK, open, color: [196, 44, 54], trim: '#f6c445', trimW: 2.6, rings: 2.6, floor: frontY + 2 });
    const R = S.cloth({ side: 1, edge: W - cw - 2, mid: W / 2 - 10, top: rodY + 2, length: len, cols, rows, gather: gatherK, open, color: [196, 44, 54], trim: '#f6c445', trimW: 2.6, rings: 2.6, floor: frontY + 2 });
    for (let i = 0; i < 110; i++) { L.step(1 / 60); R.step(1 / 60); }

    /* -- the front: a cardboard proscenium with a cut-out window, and bottle-cap footlights -- */
    S.paint('front', x => {
      const hole = Pp.cut([[cw, topY], [W - cw, topY], [W - cw, frontY], [cw, frontY]], { amp: 1.4, step: 8, seed: 170 });
      x.save(); x.beginPath(); x.rect(-10, -10, W + 20, H + 20);
      x.moveTo(hole[0][0], hole[0][1]); for (let i = hole.length - 1; i > 0; i--) x.lineTo(hole[i][0], hole[i][1]); x.closePath();
      x.fillStyle = '#c49a6c'; x.fill('evenodd');
      x.fillStyle = Pp.grain(x); x.fill('evenodd'); x.restore();
      x.save(); x.lineWidth = 3; x.strokeStyle = 'rgba(120,82,44,.55)'; Pp.trace(x, hole); x.stroke(); x.restore();
      for (let yy = topY + 6; yy < frontY - 4; yy += 4.2) { Pp.marker(x, [[cw - 2, yy], [cw + 1.2, yy + 1]], 'rgba(150,110,60,.5)', 1.2); Pp.marker(x, [[W - cw + 2, yy], [W - cw - 1.2, yy + 1]], 'rgba(150,110,60,.5)', 1.2); }
      const zig = []; for (let xx = cw; xx < W - cw; xx += 14) zig.push([xx, topY - 7 + ((xx / 14) % 2 ? 4 : -2)]);
      Pp.crayon(x, zig, '#d8483e', 2.2, { seed: 171, passes: 1 });
      const n = Math.max(5, Math.round(W / 120)), capCols = ['#d8483e', '#3d6fbf', '#f6c445', '#5aa858', '#ee8a3a'], by = frontY + (H - frontY) * 0.48;
      for (let i = 0; i < n; i++) { const bx = (i + 0.5) * W / n; Sc.flame(x, bx, by - 2, Math.max(14, (H - frontY) * 0.55), 180 + i); Sc.bottlecap(x, bx, by + 2, Math.max(8, Math.min(14, W / 110)), capCols[i % capCols.length], i); }
      if (!narrow) { [[cw * 0.5, H * 0.3], [cw * 0.5, H * 0.62], [W - cw * 0.5, H * 0.4], [W - cw * 0.5, H * 0.72]].forEach(([sx, sy], i) => Pp.piece(x, Pp.cut(Sc.star(sx, sy, cw * 0.32), { amp: 0.3, step: 2, seed: 190 + i }), i % 2 ? '#f6c445' : '#fbf6ea', { grain: 0.4, shadow: { x: 1, y: 1.5, blur: 2, a: 0.3 } })); }
    });

    /* -- the cast -- */
    const rw = x1 - x0, avail = floorY - top;
    let u = Math.min(avail * 0.5 / 128, rw / 205, 2.9); u = Math.max(1.1, u);
    const SL = (floorY - (4.6 + 3 + 40 + 46) * u + 60) / u;
    world = new M.World({ g: 640 });
    const add = (kind, fx, o) => world.add(new M.Puppet(kind, Object.assign({ x: x0 + rw * fx, floor: floorY, u, stringLen: SL, seed: Math.random() * 10 }, o || {})));
    P = {};
    P.duck = add('duck', 0.1, { u: u * 0.92 });
    P.ciprian = add('ciprian', 0.38); P.ciprian.holdsBar = true;
    P.bot = world.add(new M.Puppet('bot', { x: 0, floor: floorY, u: u * 0.48, seed: 2, dangle: 6, autoLen: true, parent: { puppet: P.ciprian, point: 'haR', dx: 0, dy: 1 } }));
    P.pc = add('pc', 0.7, { u: u * 0.95 });
    P.bug = add('bug', 0.93, { u: u * 0.92 });
    ball = new M.Ball(P.bug.home.x - 14 * u, floorY - 5.2 * u, 5.2 * u);
    world.settle(360);
    trapPos();
    // only this band of the cast layer ever changes, so only this band is re-uploaded to the GPU each frame
    const bx = Math.max(0, x0 - 170), bw = Math.min(W, x1 + 150) - bx; S.L.cast.rect = { x: bx, y: 0, w: bw, h: H };
    dropping = [];
    if (booting() && !entered) hideCast();
  }

  /* ======================= the cast arrives ======================= */
  let dropping = [];
  // intro beats run on the puppets' own clock, so a slow machine can't make them talk before they've landed
  let cues = [];
  const cue = (delay, fn) => cues.push({ left: delay, fn });
  function runCues(adv) {
    if (!cues.length || !(adv > 0)) return;
    const due = [];
    cues = cues.filter(c => (c.left -= adv) > 0 || (due.push(c.fn), false));
    due.forEach(fn => fn());
  }
  function hideCast() {
    const dy = -region.H * 1.1; dropping = [];
    ['duck', 'ciprian', 'pc', 'bug'].forEach(k => { const p = P[k]; p.shift(0, dy); if (k === 'ciprian') P.bot.shift(0, dy); p.drag = { x: p.bar.x, y: p.bar.y }; dropping.push({ p, off: -dy, from: -dy, delay: 0, dur: 1 }); });
  }
  function dropIn() {
    entered = true;
    const delays = { duck: 1.1, ciprian: 1.35, pc: 1.55, bug: 1.7 };
    dropping.forEach(d => { d.t0 = world.t + delays[d.p.kind]; d.dur = 1.3; });
    cue(3.1, () => { if (P.ciprian) P.ciprian.act('hop'); });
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
    const u = P.ciprian.u, tx = region.x0 + (region.x1 - region.x0) * 0.255, ty = floorY + (frontY - floorY) * 0.3;
    region.trap = { x: tx, y: ty, w: 26 * u, h: 7 * u };
    Object.assign(trap.style, { left: tx - 13 * u + 'px', top: ty - 4 * u + 'px', width: 26 * u + 'px', height: 9 * u + 'px' });
  }

  /* ======================= per frame ======================= */
  function step(S, dt) {
    if (opening) { // the curtains part
      const e = Math.min(1, (S.t - opening.t0) / opening.dur), k = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
      S.cloths.forEach(c => c.setOpen(k)); if (e >= 1) opening = null;
    }
    lower();
    const wt = world.t; world.step(dt); runCues(world.t - wt);
    const u = P.bug.u, f = P.bug;
    if (f.action && f.kicked === false) {
      const ft = f.pts.ftR, vxf = (ft.x - ft.px) * 120;
      if (Math.hypot(ft.x - ball.x, ft.y - ball.y) < ball.r + 7 * u && Math.abs(vxf) > 20) { f.kicked = true; ball.vx = -(260 + Math.random() * 160) * u / 2.4; ball.vy = -(300 + Math.random() * 120) * u / 2.4; ball.flip(); CST.sfx('coin'); }
    }
    ball.step(dt, 1500 * u / 2.4, floorY - 0.5, region.x0 - 30, region.x1 + 20);
    const far = Math.abs(ball.x - (f.home.x - 14 * u)) > 30 * u;
    if (far && Math.abs(ball.vx) < 4 && ball.vy === 0) { ballRest += dt; if (ballRest > 2.5) { ball.vx = Math.sign(f.home.x - 14 * u - ball.x) * 110 * u / 2.4; ballRest = 0; } } else ballRest = 0;
    if (Math.abs(ball.vx) > 60) ['duck', 'ciprian', 'pc'].forEach(k => { const p = P[k], b = p.pts; if (!p.action && Math.abs(ball.x - (b.ftL.x + b.ftR.x) / 2) < 12 * p.u && ball.y > b.knL.y) { p.act('hop'); ball.vx *= -0.5; } });
    // a hard ball knocks the scenery about
    if (Math.abs(ball.vx) > 80 && ball.y < floorY - 20) S.items.forEach(it => { if (it.kind === 'wobble' && Math.abs(it.x - ball.x) < 30) it.w += ball.vx * 0.004; });
    if (gus) gus.t += dt;
  }
  function drawLayer(S, name, x) {
    if (name !== 'cast') return;
    const tr = region.trap, open = gus ? Math.min(1, gus.t / 0.25) * (gus.t < 2.3 ? 1 : Math.max(0, 1 - (gus.t - 2.3) / 0.3)) : 0;
    Pp.piece(x, Pp.rect(tr.x - tr.w / 2, tr.y - tr.h / 2, tr.w, tr.h, { amp: 0.3, step: 4, seed: 7 }), '#3a2414', { grain: 0.4, edge: 0 });
    x.save(); x.translate(0, -open * tr.h * 1.5); x.transform(1, 0, 0, 1 - open * 0.45, 0, 0);
    Pp.piece(x, Pp.rect(tr.x - tr.w / 2, tr.y - tr.h / 2, tr.w, tr.h, { amp: 0.3, step: 4, seed: 8 }), '#a87a4c', { grain: 0.8 });
    if (!open) { Pp.fastener(x, tr.x - tr.w / 2 + 4, tr.y, 1.6); Pp.fastener(x, tr.x + tr.w / 2 - 4, tr.y, 1.6); x.strokeStyle = '#d8a640'; x.lineWidth = 1.4; x.beginPath(); x.ellipse(tr.x, tr.y + tr.h * 0.12, 3.4, 2, 0, 0, 7); x.stroke(); }
    x.restore();
    if (gus) {
      const g = gus.t, rise = g < 0.25 ? 0 : g < 0.8 ? (g - 0.25) / 0.55 : g < 2.1 ? 1 : Math.max(0, 1 - (g - 2.1) / 0.3), u = P.ciprian.u * 0.8;
      if (rise > 0) M.drawGus(x, tr.x, tr.y - rise * 26 * u, u, world.t, { string: tr.y + 40 });
      if (g > 2.6) gus = null;
    }
    if (!S.gl) { // without shaders, at least a soft contact shadow on the floor
      x.fillStyle = 'rgba(40,20,10,.25)';
      world.puppets.forEach(p => { if (p.parent) return; const b = p.pts, cx = (b.ftL.x + b.ftR.x) / 2; x.beginPath(); x.ellipse(cx, floorY + 1, 20 * p.u, 3.5 * p.u, 0, 0, 7); x.fill(); });
    }
    const L = CST.lamp, rr = S.rect, so = { x: 0, y: 0 };
    if (rr) { const cxm = region.W / 2, dx = cxm - (L.x - rr.left), dy = region.H * 0.6 - (L.y - rr.top), d = Math.hypot(dx, dy) || 1; so.x = dx / d * 1.6 * P.ciprian.u; so.y = Math.max(0.6, dy / d) * 1.8 * P.ciprian.u; }
    [P.duck, P.pc, P.ciprian, P.bot, P.bug].forEach(p => p.draw(x, { shadow: so, atop: !!S.gl }));
    ball.draw(x);
  }
  function after() { placeOverlays(); }

  /* ======================= speech, tricks, overlays ======================= */
  let speaker = null, bubbleT = 0, bubbleHold = false;
  function placeOverlays() {
    castBtns.forEach(b => {
      const p = P[b.dataset.cast]; if (!p) return; const r = p.bbox();
      const t = `translate(${Math.round(r.x)}px,${Math.round(r.y)}px)`; if (b._t !== t) { b._t = t; b.style.transform = t; b.style.width = Math.round(r.w) + 'px'; b.style.height = Math.round(r.h) + 'px'; }
    });
    if (speaker && bubble.classList.contains('is-on')) {
      const h = speaker.pts.head, R = speaker.look.headR * speaker.u, bw = bubble.offsetWidth, bh = bubble.offsetHeight;
      let left = Math.max(10, Math.min(region.W - bw - 10, h.x - bw * 0.35));
      let top = h.y - R - (speaker.kind === 'bug' ? 22 * speaker.u : speaker.kind === 'duck' ? 8 * speaker.u : 6 * speaker.u) - bh - 12;
      const minTop = region.W <= 900 ? region.top - 8 : CST.headerH() + 50;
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
    if (!S.running) S.still();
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
      const r = cv.getBoundingClientRect(), hd = p.pts.head;
      if (kind === 'duck' && CST.sparks) CST.sparks(r.left + hd.x, r.top + hd.y, 12, ['#f6c445', '#fde9a6', '#fbf6ea']);
      if (kind === 'pc' && CST.sparks) CST.sparks(r.left + hd.x, r.top + hd.y, 14, ['#79ffb4', '#3d6fbf', '#fbf6ea']);
      if (kind === 'bug' && Math.hypot(ball.x - p.pts.ftR.x, ball.y - p.pts.ftR.y) > 30 * p.u) p.act('scuttle');
      if (p.eyes) p.eyes.forEach(e => e.kick((Math.random() - 0.5) * 300, -200));
    }
    CST.sfx(SOUND[kind]);
    say(kind);
    if (hint) hint.classList.add('is-gone');
  }
  castBtns.forEach(b => { b.addEventListener('click', () => perform(b.dataset.cast)); });

  /* ======================= pointer: drag puppets, pluck strings ======================= */
  function pick(pt) { if (P.bot && P.bot.hit(pt.x, pt.y)) return P.bot; return world.pick(pt.x, pt.y); }
  function down(S, pt, e) {
    if (inCurtainFront(pt)) return false;
    if (Math.hypot(pt.x - ball.x, pt.y - ball.y) < ball.r + 8) { // flip the bit
      ball.flip(); ball.vy = -(240 + Math.random() * 80) * ball.r / 5.2; ball.vx += (Math.random() - 0.5) * 120; CST.sfx('coin');
      if (hint) hint.classList.add('is-gone'); return true;
    }
    const hit = pick(pt);
    if (!hit) {
      if (S.hitItem(pt.x, pt.y)) return false; // scenery first: let the stage grab the moon or the star
      const plucked = !CST.reduced() && world.pluck(pt.x, pt.y);
      if (plucked) { CST.sfx('pluck'); if (hint) hint.classList.add('is-gone'); return true; }
      return false;
    }
    const owner = hit.parent ? hit.parent.puppet : hit;
    drag = { p: owner, who: hit, ox: pt.x - owner.bar.x, oy: pt.y - owner.bar.y, sx: pt.x, sy: pt.y, t: performance.now(), moved: false, touch: e.pointerType === 'touch' };
    if (!drag.touch && !CST.reduced()) { owner.drag = { x: owner.bar.x, y: owner.bar.y }; owner.returning = null; S.cv.setPointerCapture(e.pointerId); CST.sfx('pluck'); }
    if (hint) hint.classList.add('is-gone');
    return true;
  }
  function inCurtainFront(pt) { return S.cloths.some(c => c.open < 0.95 && c.contains(pt.x, pt.y)); }
  function move(S, pt) {
    if (drag) {
      const p = drag.p, H0 = p.restBar().y;
      if (p.drag) { p.drag.x = Math.max(region.x0 - 60, Math.min(region.x1 + 40, pt.x - drag.ox)); p.drag.y = Math.max(H0 - region.H * 0.45, Math.min(H0 + 40 * p.u, pt.y - drag.oy)); }
      if (Math.hypot(pt.x - drag.sx, pt.y - drag.sy) > 6) drag.moved = true;
      return;
    }
    const hot = !!pick(pt) || !!S.hitItem(pt.x, pt.y) || S.cloths.some(c => c.contains(pt.x, pt.y)) || Math.hypot(pt.x - ball.x, pt.y - ball.y) < ball.r + 8;
    S.cv.classList.toggle('is-grab', hot);
  }
  function up(S, pt, e) {
    if (!drag) return;
    const d = drag; drag = null; const p = d.p;
    if (p.drag) { p.returning = { t0: world.t, dur: 1.1, x: p.bar.x, y: p.bar.y }; p.drag = null; }
    if (e.type === 'pointerup' && !d.moved && performance.now() - d.t < 450) perform(d.who.kind);
  }

  /* ======================= the stage itself ======================= */
  const S = CST.paperStage(cv, {
    layers: [{ name: 'sky', z: 0 }, { name: 'far', z: 18 }, { name: 'mid', z: 34 }, { name: 'floor', z: 42, mat: 2 }, { name: 'cast', z: 70, every: true }, { name: 'curtain', z: 100, mat: 1 }, { name: 'front', z: 120, mat: 2 }],
    dprCap: 1.5, lampZ: 640, lampR: 70, amb: [0.47, 0.46, 0.58], lightCol: [1.0, 0.93, 0.8], bg: [0.12, 0.1, 0.16], vig: 0.42,
    build, step, drawLayer, after, down, move, up,
    leave: S => S.cv.classList.remove('is-grab')
  });

  trap.addEventListener('click', e => {
    e.stopImmediatePropagation();
    if (gus) return;
    gus = { t: 0 }; CST.sfx('squeak');
    if (!S.running) { gus = null; doc.dispatchEvent(new CustomEvent('cst:gus')); return; }
    setTimeout(() => doc.dispatchEvent(new CustomEvent('cst:gus')), 1100);
  });

  new IntersectionObserver(en => { S.visible = en[0].isIntersecting; if (S.visible) S.start(); else S.stop(); }).observe(stage);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) S.stop(); else S.start(); });
  doc.addEventListener('cst:world', e => { inWorld = e.detail.on; S.paused = inWorld; if (inWorld) S.stop(); else S.start(); });
  doc.addEventListener('cst:settings', () => { if (CST.reduced()) { S.stop(); world.settle(120); S.cloths.forEach(c => c.setOpen(1)); S.still(); } else S.start(); });
  let rt;
  const rebuild = () => { clearTimeout(rt); rt = setTimeout(() => { if (S.resize()) { if (!S.running) S.still(); } }, 120); };
  if (window.ResizeObserver) new ResizeObserver(rebuild).observe(stage); else addEventListener('resize', rebuild);

  // after rehearsal: the felt curtains part, then the cast is lowered on its strings
  doc.addEventListener('cst:curtains', () => {
    curtainsAt = S.t;
    if (CST.reduced()) { entered = true; S.resize(true); S.cloths.forEach(c => c.setOpen(1)); world.settle(120); S.still(); return; }
    opening = { t0: S.t + 0.15, dur: 1.9 }; CST.sfx('whoosh');
    dropIn();
    cue(3.3, () => say('duck', { t: CST.finePointer ? 'Psst. Grab us by the body and drag us around. Pluck our strings, poke the curtains, swing the moon.' : 'Tap any of us. We all have opinions. The moon has one too.' }));
  });

  S.resize(true);
  if (!booting()) entered = true;
  if (CST.reduced()) { world.settle(120); S.cloths.forEach(c => c.setOpen(1)); S.still(); } else S.start();
  CST.stage = { perform, say, get puppets() { return P; }, get bit() { return ball; }, engine: S };
  void curtainsAt;
})();
