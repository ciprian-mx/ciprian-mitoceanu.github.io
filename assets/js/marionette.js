/* Marionettes: paper cut-out puppets on strings. Each limb is a separate piece of construction paper joined to the
   next with a brass split pin, the skeleton is simulated with Verlet physics, the eyes are googly eyes whose pupils
   have their own physics, and the strings are thread that sags when slack and twangs when plucked.
   Used by the stage, the journey walk, the curtain call, the guide and the headshot. */
(function () {
  'use strict';
  const CST = window.CST;

  /* ---------------- Skeleton (units: a puppet is ~120 units tall, origin at the pelvis) ---------------- */
  const BONES = {
    head: [0, -63], neck: [0, -50], shL: [-11, -46], shR: [11, -46], elL: [-14, -31], elR: [14, -31],
    haL: [-15, -17], haR: [15, -17], hpL: [-6, -1], hpR: [6, -1], knL: [-7, 20], knR: [7, 20], ftL: [-7, 40], ftR: [7, 40]
  };
  const MASS = { head: 1.4, neck: 1, shL: 1, shR: 1, elL: 0.6, elR: 0.6, haL: 0.45, haR: 0.45, hpL: 1.2, hpR: 1.2, knL: 0.8, knR: 0.8, ftL: 1.1, ftR: 1.1 };
  // string anchors on the control bar (units, relative to the bar centre) and the body point they hold
  const STRINGS = [
    { id: 'shL', at: [-11, 0], to: 'shL', slack: 0 }, { id: 'shR', at: [11, 0], to: 'shR', slack: 0 },
    { id: 'haL', at: [-24, 8], to: 'haL', slack: 5 }, { id: 'haR', at: [24, 8], to: 'haR', slack: 5 },
    { id: 'knL', at: [-7, 4], to: 'knL', slack: 7 }, { id: 'knR', at: [7, 4], to: 'knR', slack: 7 }
  ];
  const INK = '#2b2420';

  /* ---------------- Characters ---------------- */
  const LOOKS = {
    ciprian: { skin: '#f3c9a5', cheek: '#ee8a82', hair: '#4b2c1c', hairHi: '#8b5a37', shirt: '#fbf6ea', stripe: '#5d7fcc', pants: '#2f3a6e', shoes: '#4a2c1c', headR: 12.5 },
    wizard: { skin: '#f1caa8', cheek: '#ef9988', robe: '#3d56b0', robeHi: '#5671cc', star: '#f6c445', beard: '#fdfcf8', shoes: '#5a3420', pants: '#33489a', headR: 12 },
    chef: { skin: '#f0c29e', cheek: '#ee8a82', shirt: '#fbf6ea', pants: '#a7a9b4', check: '#3a3d48', scarf: '#d8483e', shoes: '#2b2420', hair: '#7a4b2a', mous: '#5a3420', headR: 12.5 },
    footballer: { skin: '#e9b993', cheek: '#e88d78', shirt: '#f6c445', trim: '#2c55b0', pants: '#2c55b0', socks: '#f6c445', shoes: '#2b2420', hair: '#2b1a10', headR: 12.5 },
    bot: { box: '#c9a06e', boxLo: '#9c7346', panel: '#9fd3d6', straw: '#fbf6ea', stripe: '#d8483e', screen: '#1d2453', pompom: '#f6c445', pipe: '#d8483e', shoes: '#d8483e', skin: '#c7ccd6', headR: 13 }
  };

  /* ---------------- Utilities ---------------- */
  const hyp = Math.hypot;
  function easeIO(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function bump(t) { return t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t); }

  /* ---------------- Puppet ---------------- */
  function Puppet(kind, o) {
    this.kind = kind; this.look = LOOKS[kind] || LOOKS.ciprian;
    this.u = o.u || 2.4;                      // pixels per unit
    this.home = { x: o.x, y: o.floor };       // feet rest on the floor at home.x
    this.floor = o.floor;
    this.stringLen = o.stringLen || 150;      // units from bar to shoulders
    this.seed = o.seed || Math.random() * 100;
    this.flip = !!o.flip;
    this.idle = o.idle !== false;
    this.dangle = o.dangle || 3;              // units the feet hang above the floor
    this.bar = { x: 0, y: 0, rot: 0 }; this.pull = {}; this.look2 = { x: 0, y: 0 };
    this.action = null; this.talk = 0; this.blinkAt = 2 + Math.random() * 4; this.blink = 0;
    this.spin = 1; this.drag = null; this.props = {};
    this.parent = o.parent || null;           // { puppet, point } to hang from another puppet's hand
    if (this.parent && o.autoLen) { const hy = this.restBar().y; this.stringLen = Math.max(8, (this.floor - hy) / this.u - (4.6 + this.dangle + 40 + 46)); }
    this.build();
  }
  Puppet.prototype.restBar = function () {
    if (this.parent) { const p = this.parent.puppet.pts[this.parent.point]; return { x: p.x + (this.parent.dx || 0) * this.parent.puppet.u, y: p.y + (this.parent.dy || 0) * this.parent.puppet.u, rot: 0 }; }
    const u = this.u; // shoe soles rest `dangle` units above the floor line
    return { x: this.home.x, y: this.floor - (4.6 + this.dangle + 40 + 46 + this.stringLen) * u, rot: 0 };
  };
  Puppet.prototype.build = function () {
    const u = this.u, rb = this.restBar();
    this.bar = { x: rb.x, y: rb.y, rot: 0 };
    const pelvisY = this.bar.y + (this.stringLen + 46) * u; // shoulders sit stringLen below the bar
    this.pts = {}; this.list = [];
    for (const k in BONES) {
      const b = BONES[k], p = { k, x: this.bar.x + b[0] * u, y: pelvisY + b[1] * u, m: MASS[k] };
      p.px = p.x; p.py = p.y; this.pts[k] = p; this.list.push(p);
    }
    const P = this.pts, C = this.cons = [];
    const stick = (a, b, k) => C.push({ a: P[a], b: P[b], len: hyp(P[a].x - P[b].x, P[a].y - P[b].y), k: k || 1 });
    [['neck', 'shL'], ['neck', 'shR'], ['shL', 'shR'], ['shL', 'hpL'], ['shR', 'hpR'], ['hpL', 'hpR'], ['shL', 'hpR'], ['shR', 'hpL'], ['neck', 'hpL'], ['neck', 'hpR'],
      ['head', 'neck'], ['head', 'shL', 0.6], ['head', 'shR', 0.6],
      ['shL', 'elL'], ['elL', 'haL'], ['shR', 'elR'], ['elR', 'haR'],
      ['hpL', 'knL'], ['knL', 'ftL'], ['hpR', 'knR'], ['knR', 'ftR']].forEach(s => stick(s[0], s[1], s[2]));
    // soft limits: keep elbows/knees from folding through the body
    C.push({ a: P.shL, b: P.haL, min: 12 * u, soft: 0.4 }, { a: P.shR, b: P.haR, min: 12 * u, soft: 0.4 });
    C.push({ a: P.hpL, b: P.ftL, min: 22 * u, soft: 0.5 }, { a: P.hpR, b: P.ftR, min: 22 * u, soft: 0.5 });
    C.push({ a: P.haL, b: P.haR, min: 6 * u, soft: 0.3 }, { a: P.ftL, b: P.ftR, min: 6 * u, soft: 0.5 });
    this.strings = STRINGS.map(s => {
      const ax = this.bar.x + s.at[0] * u, ay = this.bar.y + s.at[1] * u, t = P[s.to];
      return { id: s.id, at: s.at, to: t, len: hyp(t.x - ax, t.y - ay) + s.slack * u, ax, ay };
    });
  };
  Puppet.prototype.anchor = function (s) {
    const u = this.u, c = Math.cos(this.bar.rot), sn = Math.sin(this.bar.rot), pl = this.pull[s.id] || [0, 0];
    const lx = (s.at[0] + pl[0]) * u, ly = (s.at[1] + pl[1]) * u;
    s.ax = this.bar.x + lx * c - ly * sn; s.ay = this.bar.y + lx * sn + ly * c;
  };
  /* scripted motion: returns bar offset + string pulls for time t (seconds) */
  Puppet.prototype.pose = function (t) {
    const u = this.u, rest = this.restBar(), sd = this.seed;
    let dx = 0, dy = 0, rot = 0; const pull = this.pull;
    for (const k in pull) { pull[k][0] = 0; pull[k][1] = 0; }
    const P = (id, x, y) => { const p = pull[id] || (pull[id] = [0, 0]); p[0] += x; p[1] += y; };
    if (this.idle && !CST.reduced()) {
      dy += Math.sin(t * 1.6 + sd) * 1.6 * u * 0.5; dx += Math.sin(t * 0.55 + sd * 2) * 2.2 * u; rot += Math.sin(t * 0.8 + sd) * 0.02;
      if (this.kind === 'ciprian') { const c = Math.sin(t * 2.2 + sd); P('haR', 0, -6 - c * 5); P('haL', 0, -2 + c * 3); }
      if (this.kind === 'bot') { const s = t * 4 + sd; P('knL', 0, -Math.max(0, Math.sin(s)) * 8); P('knR', 0, -Math.max(0, -Math.sin(s)) * 8); dy += Math.abs(Math.sin(s)) * -2 * u; }
      if (this.kind === 'wizard') { P('haR', 0, -10 + Math.sin(t * 1.1 + sd) * 2); }
      if (this.kind === 'chef') { P('haR', 0, -9 + Math.sin(t * 1.7 + sd) * 2); }
      if (this.kind === 'footballer') { const s = t * 3 + sd; dy += -Math.abs(Math.sin(s)) * 2.4 * u; P('knL', 0, -Math.max(0, Math.sin(s)) * 4); P('knR', 0, -Math.max(0, -Math.sin(s)) * 4); }
    } else if (this.kind === 'wizard' || this.kind === 'chef') P('haR', 0, -10);
    if (this.extra) { const r = this.extra(P, u, t) || {}; dx += r.dx || 0; dy += r.dy || 0; rot += r.rot || 0; }
    const a = this.action;
    if (a) {
      const e = (t - a.t0) / a.dur;
      if (e >= 1) { this.action = null; if (a.done) a.done(); }
      else {
        const r = a.fn(e, P, u, t - a.t0) || {};
        dx += r.dx || 0; dy += r.dy || 0; rot += r.rot || 0; if (r.spin !== undefined) this.spin = r.spin;
      }
    }
    if (!this.action) this.spin = 1;
    if (this.walkTo !== undefined && !this.drag) { // walking: knee strings alternate while the bar travels
      const d = this.walkTo - this.home.x, step = Math.sign(d) * Math.min(Math.abs(d), this.walkSpeed * this.dtLast);
      this.home.x += step; this.facing = d < 0 ? -1 : 1;
      if (Math.abs(d) > 0.5) { this.phase = (this.phase || 0) + this.dtLast * 9; const s = Math.sin(this.phase); P('knL', 0, -Math.max(0, s) * 13); P('knR', 0, -Math.max(0, -s) * 13); dy += -Math.abs(s) * 2 * u; P('haL', 0, Math.max(0, -s) * 4); P('haR', 0, Math.max(0, s) * 4); }
      else this.walkTo = undefined;
    }
    return { x: rest.x + dx, y: rest.y + dy, rot };
  };
  Puppet.prototype.step = function (dt, t, g) {
    this.dtLast = dt;
    const u = this.u;
    const target = this.pose(t);
    if (this.drag) { target.x = this.drag.x; target.y = this.drag.y; }
    else if (this.returning) { // ease back to the mark after being dragged
      const r = this.returning, e = Math.max(0, Math.min(1, (t - r.t0) / r.dur)), k = r.ease ? r.ease(e) : easeIO(e);
      target.x = r.x + (target.x - r.x) * k; target.y = r.y + (target.y - r.y) * k; if (e >= 1) this.returning = null;
    }
    this.bar.x = target.x; this.bar.y = target.y; this.bar.rot = target.rot;
    this.strings.forEach(s => this.anchor(s));
    const damp = 0.985, gg = g * u * dt * dt, fF = this.floor - 4.6 * u, fB = this.floor - 3 * u;
    for (const p of this.list) {
      const vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp;
      p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + gg;
    }
    for (let it = 0; it < 7; it++) {
      for (const c of this.cons) {
        const a = c.a, b = c.b, dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 0.0001;
        let diff;
        if (c.min !== undefined) { if (d >= c.min) continue; diff = (d - c.min) / d * c.soft; }
        else diff = (d - c.len) / d * c.k;
        const wa = 1 / a.m, wb = 1 / b.m, s = diff / (wa + wb);
        a.x += dx * s * wa; a.y += dy * s * wa; b.x -= dx * s * wb; b.y -= dy * s * wb;
      }
      for (const s of this.strings) {
        const p = s.to, dx = p.x - s.ax, dy = p.y - s.ay, d = hyp(dx, dy);
        if (d > s.len) { const k = (d - s.len) / d; p.x -= dx * k; p.y -= dy * k; }
      }
      for (const p of this.list) { const fl = p.k === 'ftL' || p.k === 'ftR' ? fF : fB; if (p.y > fl) { p.y = fl; p.py = fl; p.px += (p.x - p.px) * 0.35; } }
    }
  };
  Puppet.prototype.act = function (name, done) {
    const fn = (TRICKS[this.kind] && TRICKS[this.kind][name]) || TRICKS.any[name];
    if (!fn) return;
    this.action = { fn: fn.f, dur: fn.d, t0: this.now || 0, done };
    if (fn.onStart) fn.onStart(this);
  };
  Puppet.prototype.shift = function (dx, dy) { this.list.forEach(p => { p.x += dx; p.px += dx; p.y += dy; p.py += dy; }); this.bar.x += dx; this.bar.y += dy; };
  Puppet.prototype.bbox = function () {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    this.list.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
    const r = (this.look.headR + 4) * this.u;
    return { x: x0 - 8 * this.u, y: y0 - r, w: x1 - x0 + 16 * this.u, h: y1 - y0 + r };
  };
  Puppet.prototype.hit = function (x, y) {
    const u = this.u, P = this.pts;
    if (hyp(x - P.head.x, y - P.head.y) < (this.look.headR + 5) * u) return true;
    const cx = (P.shL.x + P.shR.x + P.hpL.x + P.hpR.x) / 4, cy = (P.shL.y + P.hpL.y) / 2;
    if (Math.abs(x - cx) < 16 * u && Math.abs(y - cy) < 30 * u) return true;
    return ['haL', 'haR', 'ftL', 'ftR', 'knL', 'knR', 'elL', 'elR'].some(k => hyp(x - P[k].x, y - P[k].y) < 9 * u);
  };

  /* ---------------- Tricks: f(e in 0..1, pull, u, seconds) -> bar offsets ---------------- */
  const TRICKS = {
    any: {
      wave: { d: 1.6, f: (e, P, u) => { const k = bump(Math.min(1, e * 1.2)); P('haR', 6 * k + Math.sin(e * 22) * 5 * k, -30 * k); return { dy: -2 * u * k }; } },
      hop: { d: 0.9, f: (e, P, u) => { const k = bump(e); P('knL', 0, -10 * k); P('knR', 0, -10 * k); return { dy: -26 * u * k }; } },
      bow: { d: 1.8, f: (e, P, u) => { const k = bump(e); P('haL', 4 * k, 12 * k); P('haR', -4 * k, 12 * k); return { dy: 13 * u * k, rot: 0 }; } },
      nod: { d: 0.8, f: (e, P, u) => ({ dy: Math.sin(e * Math.PI * 2) * 3 * u }) },
      spin: { d: 1.4, f: (e, P, u) => { const k = bump(e); P('haL', -6 * k, -18 * k); P('haR', 6 * k, -18 * k); return { dy: -12 * u * k, spin: Math.cos(e * Math.PI * 4) }; } },
      cheer: { d: 1.3, f: (e, P, u) => { const k = bump(Math.min(1, e * 1.1)), w = Math.sin(e * 30) * 4 * k; P('haL', -4 * k + w, -34 * k); P('haR', 4 * k - w, -34 * k); return { dy: -Math.abs(Math.sin(e * Math.PI * 3)) * 12 * u }; } },
      shrug: { d: 1.1, f: (e, P, u) => { const k = bump(e); P('haL', -8 * k, -12 * k); P('haR', 8 * k, -12 * k); P('shL', 0, -3 * k); P('shR', 0, -3 * k); return {}; } }
    },
    ciprian: {
      conduct: { d: 2.4, f: (e, P, u) => { const k = bump(Math.min(1, e * 1.05)), s = Math.sin(e * 26); P('haL', -4 * k + s * 4 * k, -24 * k - s * 8 * k); P('haR', 6 * k - s * 5 * k, -26 * k + s * 9 * k); return { dy: -Math.abs(s) * 2 * u * k }; } }
    },
    bot: {
      dance: { d: 2, f: (e, P, u) => { const s = Math.sin(e * 28); P('haL', -6, -20 * Math.max(0, s)); P('haR', 6, -20 * Math.max(0, -s)); P('knL', 0, -12 * Math.max(0, -s)); P('knR', 0, -12 * Math.max(0, s)); return { dx: s * 3 * u, dy: -Math.abs(s) * 6 * u }; } }
    },
    wizard: {
      cast: { d: 2, f: (e, P, u) => { const k = bump(Math.min(1, e * 1.1)); P('haR', 4 * k, -38 * k); P('haL', -10 * k, -14 * k); return { dy: -8 * u * k, spin: e < 0.5 ? 1 : Math.cos((e - 0.5) * Math.PI * 4) }; } }
    },
    chef: {
      flip: { d: 1.5, onStart: p => { p.props.pancake = { t0: p.now, dur: 1.15 }; }, f: (e, P, u) => { const k = e < 0.25 ? e / 0.25 : e < 0.4 ? 1 : Math.max(0, 1 - (e - 0.4) / 0.5); P('haR', 2 * k, -10 - 22 * Math.min(1, e / 0.12) * (e < 0.3 ? 1 : 0.4)); return { dy: -4 * u * bump(e) }; } }
    },
    footballer: {
      kick: { d: 1.2, onStart: p => { p.kicked = false; }, f: (e, P, u) => { const back = e < 0.35 ? e / 0.35 : e < 0.5 ? 1 - (e - 0.35) / 0.15 : 0; const fwd = e >= 0.35 && e < 0.7 ? bump((e - 0.35) / 0.35) : 0; P('knR', -10 * back + 14 * fwd, -8 * back - 20 * fwd); P('haL', -6 * fwd, -10 * fwd); P('haR', 0, -6 * back); return {}; } },
      juggle: { d: 2.4, f: (e, P, u) => { const s = Math.sin(e * Math.PI * 8); P('knR', 4, -16 * Math.max(0, s)); P('knL', -4, -16 * Math.max(0, -s)); return { dy: -Math.abs(s) * 3 * u }; } }
    }
  };

  /* ---------------- Paper costumes ----------------
     Every piece is drawn once (per size and pixel ratio) into a small sprite with its own soft shadow and a plain
     paper back, then stamped onto the stage each frame. That keeps five puppets cheap enough for sixty frames. */
  const Pp = CST.paper, PC = Pp.C;
  const LEN = {};
  [['shL', 'elL'], ['elL', 'haL'], ['hpL', 'knL'], ['knL', 'ftL']].forEach(([a, b]) => { LEN[a + b] = hyp(BONES[a][0] - BONES[b][0], BONES[a][1] - BONES[b][1]); });
  const DIM = { bot: { ua: 2.2, fa: 2.1, th: 2.5, sh: 2.4 }, wizard: { ua: 4.2, fa: 4.4, th: 4.2, sh: 3.7 }, any: { ua: 3.4, fa: 3.0, th: 4.4, sh: 3.8 } };

  function backOf(c) {
    const b = Pp.canvas(c.width, c.height), x = b.getContext('2d');
    x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-atop';
    x.fillStyle = '#eadfc6'; x.fillRect(0, 0, b.width, b.height);
    x.globalAlpha = 0.9; x.fillStyle = Pp.grain(x); x.fillRect(0, 0, b.width, b.height); x.globalAlpha = 1;
    x.fillStyle = 'rgba(120,90,60,.12)'; for (let i = 0; i < 3; i++) x.fillRect(b.width * (0.2 + i * 0.25), 0, Math.max(1, b.width * 0.06), b.height); // dried glue streaks
    return b;
  }

  function kit(p, px) {
    const u = p.u, k = u * px, L = p.look, kind = p.kind, sd = 1 + (Math.floor(p.seed * 7919) % 997);
    const D = DIM[kind] || DIM.any, K = { u, px };
    function mk(x0, y0, x1, y1, draw, noShadow) {
      const pad = 4, c = Pp.canvas((x1 - x0) * k + pad * 2, (y1 - y0) * k + pad * 2), x = c.getContext('2d');
      x.translate(pad - x0 * k, pad - y0 * k); x.scale(k, k); x.lineCap = 'round'; x.lineJoin = 'round';
      draw(x);
      const spr = { c, ax: (pad - x0 * k) / px, ay: (pad - y0 * k) / px };
      if (!noShadow) spr.sh = Pp.shadowOf(c, Math.max(1.5, 1.5 * k), 0.5);
      spr.back = backOf(c);
      return spr;
    }
    const cut = (pts, s, amp) => Pp.cut(pts, { amp: amp || 0.26, step: 2.2, seed: sd + (s || 0), nick: 0.04 });
    const fill = (x, pts, col, o) => Pp.piece(x, pts, col, Object.assign({ grain: 0.6, edgeW: 0.9, edge: 0.4 }, o || {}));
    const glued = (x, pts, col) => fill(x, pts, col, { shadow: { x: 0.6 * px, y: 0.9 * px, blur: 1.6 * px, a: 0.38 } });
    const crayon = (x, pts, col, w, s, a) => Pp.crayon(x, pts, col, w, { seed: sd + (s || 0), alpha: a || 0.85, passes: 1 });
    const marker = (x, pts, col, w) => Pp.marker(x, pts, col, w);
    const star = (x, cx, cy, r, col, s) => { const pts = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } glued(x, cut(pts, s, 0.12), col); };
    function limb(len, r0, r1, col, deco, s) {
      const R = Math.max(r0, r1) + 1.2;
      return mk(-r0 - 1.2, -R, len + r1 + 1.2, R, x => {
        const pts = Pp.capsule(len, r0, r1, { amp: 0.22, step: 2, seed: sd + (s || 0) });
        fill(x, pts, col);
        if (deco) { x.save(); Pp.trace(x, pts); x.clip(); deco(x, len, r0, r1); x.restore(); }
      });
    }
    const stripesAlong = (col, n, gap) => (x, len, r0) => { for (let i = -n; i <= n; i++) crayon(x, [[-r0, i * gap], [len * 0.5, i * gap + 0.2], [len + r0, i * gap]], col, 0.75, i + 9, 0.75); };
    const strawDeco = (x, len) => { for (let t = -3; t < len + 3; t += 3.2) crayon(x, [[t, -4], [t + 3, 4]], L.stripe, 1.1, t, 0.9); };

    /* ---- limbs ---- */
    const arm = kind === 'bot' ? L.straw : kind === 'wizard' ? L.robeHi : L.shirt;
    const armDeco = kind === 'ciprian' ? stripesAlong(L.stripe, 1, 1.35) : kind === 'bot' ? strawDeco : kind === 'wizard' ? (x, len) => { star(x, len * 0.55, 0.4, 1.4, L.star, 3); } : null;
    K.ua = limb(LEN.shLelL, D.ua, D.ua * 0.92, arm, armDeco, 1);
    const fore = kind === 'footballer' ? L.skin : arm;
    K.fa = limb(LEN.elLhaL, D.fa, D.fa * (kind === 'wizard' ? 1.15 : 0.9), fore, kind === 'footballer' ? null : armDeco, 2);
    const thigh = kind === 'footballer' ? L.skin : kind === 'bot' ? L.straw : L.pants;
    const legDeco = kind === 'chef' ? (x, len, r0) => { for (let t = -r0; t < len + r0; t += 2.6) crayon(x, [[t, -5], [t, 5]], L.check, 0.5, t, 0.55); for (let yy = -4; yy <= 4; yy += 2.6) crayon(x, [[-r0, yy], [len + r0, yy]], L.check, 0.5, yy + 30, 0.55); }
      : kind === 'bot' ? strawDeco : (x, len) => crayon(x, [[1, 1.2], [len - 1, 0.9]], 'rgba(0,0,0,.25)', 0.5, 4, 0.5);
    K.th = limb(LEN.hpLknL, D.th, D.th * 0.92, thigh, legDeco, 3);
    const shin = kind === 'footballer' ? L.socks : kind === 'bot' ? L.straw : L.pants;
    const shinDeco = kind === 'footballer' ? (x) => { crayon(x, [[1.2, -4], [1.2, 4]], L.trim, 1.3, 5); crayon(x, [[3.6, -4], [3.6, 4]], L.trim, 1.3, 6); } : legDeco;
    K.sh = limb(LEN.knLftL, D.sh, D.sh * 0.9, shin, shinDeco, 4);
    /* ---- hands and shoes ---- */
    const hand = kind === 'bot' ? PC.gray : L.skin;
    K.hand = mk(-4.4, -4.4, 4.4, 4.4, x => { fill(x, cut(Pp.oval(0, 0, kind === 'bot' ? 2.6 : 3.4, kind === 'bot' ? 2.6 : 3.1, { step: 1.4, amp: 0.15, seed: sd + 5 }), 5), hand); if (kind === 'bot') marker(x, Pp.oval(0, 0, 1.4, 1.4, { amp: 0 }), 'rgba(0,0,0,.35)', 0.4, true); });
    K.shoe = mk(-4, -4.2, 8.8, 4.2, x => {
      if (kind === 'bot') { fill(x, cut(Pp.oval(1.8, 0.6, 4.6, 2.6, { step: 1.5, amp: 0.15, seed: sd + 6 }), 6), L.shoes); marker(x, [[-1.6, -0.2], [5.2, -0.2]], 'rgba(255,255,255,.55)', 0.5); return; }
      fill(x, cut([[-3.2, -2.6], [2.4, -3.2], [5.6, -1.2], [7.6, 1.2], [7.4, 3.2], [-3.4, 3.4]], 6), L.shoes);
      if (kind === 'footballer') { marker(x, [[-1, 3.4], [-1, 4.4]], '#fbf6ea', 0.6); marker(x, [[2, 3.4], [2, 4.4]], '#fbf6ea', 0.6); marker(x, [[5, 3.2], [5, 4.2]], '#fbf6ea', 0.6); }
      crayon(x, [[0, -1.6], [3, -2.2]], 'rgba(255,255,255,.5)', 0.6, 7, 0.6);
    });

    /* ---- torso (anchored at the pelvis, neck straight up at y = -49) ---- */
    K.torso = (function () {
      if (kind === 'wizard') return mk(-19, -54, 19, 28, x => {
        const robe = cut([[-13.5, -48.5], [-4.5, -52.5], [4.5, -52.5], [13.5, -48.5], [18, 26], [6, 27.5], [-6, 27], [-18, 25.5]], 10, 0.35);
        fill(x, robe, L.robe);
        crayon(x, [[-17, 24.5], [-12, 22.5], [-6, 25], [0, 22.6], [6, 25], [12, 22.6], [17, 24.6]], L.star, 1.4, 11);
        [[-6, -30, 2.4], [6, -14, 2.1], [-8, 4, 2.6], [8, 14, 2], [-1, 18, 1.7], [4, -38, 1.6]].forEach(([sx, sy, r], i) => star(x, sx, sy, r, L.star, 12 + i));
        glued(x, cut([[-4, -52.5], [0, -46], [4, -52.5]], 19, 0.1), PC.cream);
      });
      if (kind === 'bot') return mk(-13, -53, 13, 4, x => {
        const box = cut([[-11, -50], [11, -50], [10.5, 1.5], [-10.5, 1.5]], 10, 0.2);
        fill(x, box, L.box, { grain: 0.8 });
        for (let i = -9; i <= 9; i += 2.2) crayon(x, [[i, -49.5], [i + 0.3, 1]], 'rgba(120,80,40,.22)', 0.4, i + 40, 0.5);
        glued(x, cut([[-7.5, -44], [7.5, -44], [7.5, -27], [-7.5, -27]], 11, 0.15), L.panel);
        [[-4, -39, '#d8483e'], [0, -39, '#f6c445'], [4, -39, '#5aa858']].forEach(([bx, by, c], i) => fill(x, Pp.oval(bx, by, 1.4, 1.4, { amp: 0.05, seed: i + 3 }), c, { grain: 0 }));
        marker(x, [[-5.5, -32], [-2.5, -34], [0.5, -31], [3.5, -33.5], [5.5, -31.5]], '#2b2420', 0.5);
        const heart = []; for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2; heart.push([Math.pow(Math.sin(t), 3) * 3.4, -18 - (3.25 * Math.cos(t) - 1.25 * Math.cos(2 * t) - 0.5 * Math.cos(3 * t) - 0.25 * Math.cos(4 * t)) * 1.05]); }
        glued(x, heart, PC.red);
        Pp.tape(x, -8, -50, 7, 2.6, -0.3, sd + 2); Pp.tape(x, 8.5, -50, 7, 2.6, 0.25, sd + 3);
      });
      const shirt = kind === 'chef' ? L.shirt : L.shirt;
      return mk(-15, -54, 15, kind === 'footballer' ? 11 : 4, x => {
        const body = cut([[-13.2, -47.6], [-5, -51.6], [5, -51.6], [13.2, -47.6], [9.8, 2], [-9.8, 2]], 10, 0.3);
        fill(x, body, shirt);
        if (kind === 'ciprian') {
          x.save(); Pp.trace(x, body); x.clip();
          for (let i = -12; i <= 12; i += 2.7) crayon(x, [[i, -54], [i - 0.4, -20], [i * 0.78, 4]], L.stripe, 0.85, i + 50, 0.78);
          x.restore();
          marker(x, [[0, -46], [0.2, 0.5]], 'rgba(43,36,32,.35)', 0.4);
          [-38, -28, -18, -8].forEach(y => fill(x, Pp.oval(1.2, y, 0.7, 0.7, { amp: 0 }), '#e9e2d0', { grain: 0, edge: 0 }));
          glued(x, cut([[-0.5, -51.5], [-7, -49.8], [-4.2, -44.5]], 21, 0.12), PC.paper); glued(x, cut([[0.5, -51.5], [7, -49.8], [4.2, -44.5]], 22, 0.12), PC.paper);
        }
        if (kind === 'chef') {
          [-1, 1].forEach(sg => [0, 1, 2, 3].forEach(i => fill(x, Pp.oval(sg * 3.4, -40 + i * 8, 0.95, 0.95, { amp: 0 }), INK, { grain: 0, edge: 0 })));
          crayon(x, [[-8, -18], [-2, -18]], 'rgba(43,36,32,.4)', 0.5, 23);
          glued(x, cut([[-6.5, -51], [6.5, -51], [1.5, -41], [-1.5, -41]], 24, 0.15), L.scarf);
          glued(x, cut([[1, -43], [4, -37], [-0.5, -38.5]], 25, 0.1), L.scarf);
        }
        if (kind === 'footballer') {
          marker(x, [[-5, -51], [0, -44.5], [5, -51]], L.trim, 1.5);
          x.save(); x.fillStyle = L.trim; x.font = '800 11px Sniglet, Mali, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = 0.92; x.fillText('10', 0, -24); x.restore();
          crayon(x, [[-12.5, -46], [-9.5, -45]], L.trim, 1.1, 26);
          crayon(x, [[12.5, -46], [9.5, -45]], L.trim, 1.1, 27);
          glued(x, cut([[-10.5, -3], [10.5, -3], [11.5, 9.5], [1.2, 10], [0, 4], [-1.2, 10], [-11.5, 9.5]], 28, 0.2), L.pants);
          crayon(x, [[-10.5, 8.6], [-2, 8.8]], PC.paper, 0.6, 29, 0.6);
        }
      });
    })();

    /* ---- head (anchored at its centre, chin down) ---- */
    const R = L.headR;
    K.head = mk(-R * 1.6, -R * 3.2, R * 1.6, R * 2.6, x => {
      const skin = kind === 'bot' ? L.box : L.skin;
      if (kind !== 'bot') fill(x, cut([[-2.6, R * 0.5], [2.6, R * 0.5], [2.8, R * 0.62 + 6], [-2.8, R * 0.62 + 6]], 30, 0.1), L.skin);
      if (kind === 'bot') {
        fill(x, cut([[-2, R * 0.6], [2, R * 0.6], [2, R * 0.6 + 6], [-2, R * 0.6 + 6]], 31, 0.1), L.straw);
        crayon(x, [[0, -R * 0.85], [0.8, -R * 1.2], [-0.6, -R * 1.45], [0.4, -R * 1.7]], L.pipe, 1.5, 32, 0.95);
        const pom = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, r = 2.6 + (i % 2) * 0.7; pom.push([Math.cos(a) * r, -R * 1.92 + Math.sin(a) * r]); }
        glued(x, pom, L.pompom);
        fill(x, cut([[-R, -R * 0.86], [R, -R * 0.86], [R * 0.96, R * 0.82], [-R * 0.96, R * 0.82]], 33, 0.2), skin, { grain: 0.8 });
        glued(x, cut([[-R * 0.74, -R * 0.56], [R * 0.74, -R * 0.56], [R * 0.74, R * 0.5], [-R * 0.74, R * 0.5]], 34, 0.15), L.screen);
        Pp.tape(x, -R * 0.9, -R * 0.82, 5, 2, -0.6, sd + 9);
        return;
      }
      const face = Pp.oval(0, 0, R, R * 1.04, { step: 1.6, amp: 0.2, seed: sd + 35 });
      if (kind === 'ciprian' || kind === 'chef' || kind === 'footballer') { [-1, 1].forEach(sg => glued(x, Pp.oval(sg * R * 0.98, R * 0.08, R * 0.2, R * 0.28, { amp: 0.05, seed: sd + 36 }), skin)); }
      fill(x, face, skin);
      Pp.scribble(x, -R * 0.55, R * 0.32, R * 0.2, R * 0.13, L.cheek, { seed: sd + 37, alpha: 0.55 });
      Pp.scribble(x, R * 0.55, R * 0.32, R * 0.2, R * 0.13, L.cheek, { seed: sd + 38, alpha: 0.55 });
      if (kind === 'ciprian') {
        const quiff = cut([[-R * 1.04, -R * 0.02], [-R * 1.12, -R * 0.6], [-R * 0.7, -R * 1.08], [-R * 0.1, -R * 1.22], [R * 0.5, -R * 1.5], [R * 0.95, -R * 1.18], [R * 1.12, -R * 0.62], [R * 1.0, -R * 0.12], [R * 0.72, -R * 0.52], [R * 0.2, -R * 0.6], [-R * 0.42, -R * 0.62], [-R * 0.82, -R * 0.12]], 40, 0.3);
        glued(x, quiff, L.hair);
        for (let i = 0; i < 4; i++) crayon(x, [[-R * 0.55 + i * R * 0.32, -R * 0.75], [-R * 0.2 + i * R * 0.34, -R * 1.12], [R * 0.2 + i * R * 0.28, -R * 1.28]], L.hairHi, 0.7, 41 + i, 0.7);
        marker(x, [[-R * 0.62, -R * 0.42], [-R * 0.22, -R * 0.48]], L.hair, 0.9); marker(x, [[R * 0.22, -R * 0.48], [R * 0.62, -R * 0.42]], L.hair, 0.9);
      }
      if (kind === 'chef') {
        [-1, 1].forEach(sg => glued(x, cut([[sg * R * 0.98, -R * 0.55], [sg * R * 0.62, -R * 0.75], [sg * R * 0.7, -R * 0.1], [sg * R * 1.02, -R * 0.05]], 42, 0.1), L.hair));
        const puff = []; for (let i = 0; i <= 28; i++) { const t = i / 28, a = Math.PI + t * Math.PI, r = R * (0.95 + 0.2 * Math.abs(Math.sin(t * Math.PI * 3))); puff.push([Math.cos(a) * r * 1.02, -R * 1.42 + Math.sin(a) * r * 0.82]); }
        puff.push([R * 0.78, -R * 0.62], [-R * 0.78, -R * 0.62]);
        glued(x, cut(puff, 43, 0.22), PC.paper);
        glued(x, cut([[-R * 0.82, -R * 0.98], [R * 0.82, -R * 0.98], [R * 0.82, -R * 0.62], [-R * 0.82, -R * 0.62]], 44, 0.12), PC.cream);
        const m = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = (t - 0.5) * 2; m.push([a * R * 0.66, R * 0.24 + Math.abs(a) * -R * 0.12 + Math.sin(t * Math.PI) * R * 0.05]); }
        for (let i = 16; i >= 0; i--) { const t = i / 16, a = (t - 0.5) * 2; m.push([a * R * 0.66, R * 0.36 - Math.sin(t * Math.PI) * R * 0.02 + Math.abs(a) * -R * 0.22]); }
        glued(x, m, L.mous);
      }
      if (kind === 'footballer') {
        const hair = cut([[-R * 1.02, -R * 0.1], [-R * 0.92, -R * 0.75], [-R * 0.3, -R * 1.1], [R * 0.4, -R * 1.08], [R * 0.95, -R * 0.7], [R * 1.03, -R * 0.12], [R * 0.6, -R * 0.55], [-R * 0.5, -R * 0.62]], 45, 0.3);
        glued(x, hair, L.hair);
        glued(x, cut([[-R * 1.02, -R * 0.62], [-R * 0.2, -R * 0.86], [R * 0.6, -R * 0.82], [R * 1.04, -R * 0.56], [R * 1.02, -R * 0.32], [R * 0.4, -R * 0.55], [-R * 0.4, -R * 0.6], [-R * 1.04, -R * 0.36]], 46, 0.12), PC.paper);
      }
      if (kind === 'wizard') {
        const beard = [];
        for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 2.2 + ((i * 7) % 5) * 0.35; const bx = Math.sin(i * 2.3) * R * 0.55, by = R * 0.55 + Math.abs(Math.cos(i * 1.7)) * R * 1.2; beard.push([bx + Math.cos(a) * r, by + Math.sin(a) * r]); }
        x.save(); x.shadowColor = 'rgba(40,30,30,.3)'; x.shadowBlur = 2 * px; x.shadowOffsetY = 0.8 * px;
        for (let i = 0; i < 26; i++) { const bx = Math.sin(i * 2.3) * R * 0.62, by = R * 0.42 + Math.abs(Math.cos(i * 1.7)) * R * (1.25 - Math.abs(bx) / R * 0.5); x.fillStyle = i % 3 ? L.beard : '#ecebe4'; x.beginPath(); x.arc(bx, by, R * (0.26 + ((i * 5) % 4) * 0.04), 0, 7); x.fill(); }
        x.restore();
        x.fillStyle = Pp.grain(x); x.globalAlpha = 0.5; x.beginPath(); x.arc(0, R, R * 0.9, 0, 7); x.fill(); x.globalAlpha = 1;
        void beard;
        glued(x, Pp.oval(0, -R * 0.62, R * 1.5, R * 0.34, { step: 1.8, amp: 0.15, seed: sd + 47 }), L.robe);
        const cone = cut([[-R * 0.86, -R * 0.7], [-R * 0.42, -R * 1.6], [R * 0.05, -R * 2.5], [R * 0.55, -R * 2.95], [R * 0.9, -R * 2.8], [R * 0.32, -R * 2.3], [R * 0.6, -R * 1.5], [R * 0.86, -R * 0.7]], 48, 0.25);
        glued(x, cone, L.robe);
        glued(x, cut([[-R * 0.82, -R * 0.98], [R * 0.82, -R * 0.98], [R * 0.84, -R * 0.74], [-R * 0.84, -R * 0.74]], 49, 0.1), L.star);
        star(x, R * 0.1, -R * 1.6, R * 0.24, L.star, 50); star(x, -R * 0.25, -R * 2.05, R * 0.14, PC.paper, 51);
        marker(x, [[-R * 0.66, -R * 0.4], [-R * 0.2, -R * 0.5]], '#fdfcf8', 1.3); marker(x, [[R * 0.2, -R * 0.5], [R * 0.66, -R * 0.4]], '#fdfcf8', 1.3);
      }
    });
    K.eyeR = kind === 'bot' ? R * 0.26 : R * 0.3;
    K.eyeY = kind === 'bot' ? -R * 0.12 : -R * 0.1;
    K.eyeX = kind === 'bot' ? R * 0.36 : R * 0.4;
    return K;
  }

  /* ---------------- Drawing a puppet ---------------- */
  Puppet.prototype.drawStrings = function (x, opt) {
    const u = this.u, now = this.now || 0, col = opt.stringColor || PC.thread;
    this.strings.forEach(s => {
      const p = s.to, d = hyp(p.x - s.ax, p.y - s.ay), slack = Math.max(0, s.len - d);
      const sag = Math.min(30 * u, Math.sqrt(slack * s.len) * 0.45);
      let wig = 0;
      if (s.vib) { const t = now - s.vib.t0; if (t > 1.4 || t < 0) s.vib = null; else wig = s.vib.a * Math.exp(-t * 3.6) * Math.sin(t * 52); }
      Pp.thread(x, s.ax, s.ay, p.x, p.y, { sag, wiggle: wig, w: Math.max(0.7, 0.38 * u), col });
    });
  };
  /* twang the string nearest (x, y); returns true if one was close enough */
  Puppet.prototype.pluck = function (x, y) {
    let best = null, bd = 7 + this.u * 2;
    this.strings.forEach(s => {
      const p = s.to, vx = p.x - s.ax, vy = p.y - s.ay, l2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((x - s.ax) * vx + (y - s.ay) * vy) / l2));
      const d = hyp(x - (s.ax + vx * t), y - (s.ay + vy * t)); if (d < bd && t > 0.04 && t < 0.97) { bd = d; best = s; }
    });
    if (!best) return false;
    best.vib = { t0: this.now || 0, a: (5 + Math.random() * 3) * this.u * 0.6 };
    const q = best.to; q.px -= (Math.random() - 0.5) * 6 * this.u; q.py += 3 * this.u;
    return true;
  };

  Puppet.prototype.draw = function (x, opt) {
    opt = opt || {};
    const P = this.pts, u = this.u, L = this.look, kind = this.kind, px = opt.px || Pp.sc(x);
    if (!this.kit || this.kit.u !== u || this.kit.px !== px) this.kit = kit(this, px);
    const K = this.kit, now = this.now || 0;
    if (opt.strings !== false) this.drawStrings(x, opt);
    const back = this.spin < 0, sx = this.spin === 1 ? 1 : (Math.sign(this.spin || 1) * Math.max(0.06, Math.abs(this.spin)));
    const cx = (P.hpL.x + P.hpR.x) / 2;
    const so = opt.shadow || { x: 1.1 * u, y: 1.7 * u }, atop = opt.atop !== false;
    x.save();
    if (sx !== 1) { x.translate(cx, 0); x.scale(sx, 1); x.translate(-cx, 0); }
    const stamp = (spr, ax, ay, ang, flip) => {
      const c = back ? spr.back : spr.c;
      if (spr.sh) {
        x.save(); x.globalCompositeOperation = atop ? 'source-atop' : 'source-over';
        x.translate(ax + so.x, ay + so.y); x.rotate(ang); if (flip) x.scale(-1, 1);
        const sp = spr.sh.pad / px; x.drawImage(spr.sh, -spr.ax - sp, -spr.ay - sp, spr.sh.width / px, spr.sh.height / px);
        x.restore();
      }
      x.save(); x.translate(ax, ay); x.rotate(ang); if (flip) x.scale(-1, 1);
      x.drawImage(c, -spr.ax, -spr.ay, c.width / px, c.height / px);
      x.restore();
    };
    const ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    const pin = (p, r) => { if (!back) Pp.fastener(x, p.x, p.y, (r || 1.45) * u); };
    const face = this.facing || 0;
    /* legs, behind everything */
    ['L', 'R'].forEach(s => { stamp(K.th, P['hp' + s].x, P['hp' + s].y, ang(P['hp' + s], P['kn' + s])); });
    ['L', 'R'].forEach(s => {
      stamp(K.sh, P['kn' + s].x, P['kn' + s].y, ang(P['kn' + s], P['ft' + s]));
      const out = face || (s === 'L' ? -1 : 1);
      stamp(K.shoe, P['ft' + s].x + out * 0.6 * u, P['ft' + s].y + 1.2 * u, 0, out < 0);
      if (kind !== 'wizard') pin(P['kn' + s]);
    });
    /* torso */
    const pm = { x: cx, y: (P.hpL.y + P.hpR.y) / 2 };
    stamp(K.torso, pm.x, pm.y, ang(pm, P.neck) + Math.PI / 2);
    if (kind !== 'wizard') { pin(P.hpL); pin(P.hpR); }
    /* arms */
    ['L', 'R'].forEach(s => {
      stamp(K.ua, P['sh' + s].x, P['sh' + s].y, ang(P['sh' + s], P['el' + s]));
      stamp(K.fa, P['el' + s].x, P['el' + s].y, ang(P['el' + s], P['ha' + s]));
      stamp(K.hand, P['ha' + s].x, P['ha' + s].y, ang(P['el' + s], P['ha' + s]));
      pin(P['sh' + s], 1.6); pin(P['el' + s], 1.3);
    });
    this.drawProps(x, opt);
    /* head and face */
    const h = P.head, ha = ang(P.neck, h) + Math.PI / 2;
    stamp(K.head, h.x, h.y, ha);
    if (!back) this.drawFace(x, h, ha, sx, cx, now);
    x.restore();
  };

  Puppet.prototype.drawFace = function (x, h, ha, sx, cx, now) {
    const K = this.kit, u = this.u, L = this.look, kind = this.kind, R = L.headR * u;
    const c = Math.cos(ha), s = Math.sin(ha), er = K.eyeR * u;
    if (!this.eyes) this.eyes = [new Pp.Googly(er, 0.56), new Pp.Googly(er, 0.56)];
    const dt = this._eyeT === undefined ? 0 : now - this._eyeT; this._eyeT = now;
    const g = 1200 * Math.max(0.6, u * 0.55);
    [-1, 1].forEach((sg, i) => {
      const lx = sg * K.eyeX * u, ly = K.eyeY * u;
      const wx = h.x + lx * c - ly * s, wy = h.y + lx * s + ly * c, scx = cx + (wx - cx) * sx;
      const e = this.eyes[i]; e.R = er; e.free = er * 0.44;
      if (dt > 0 && dt < 0.12) e.step(scx, wy, dt, g); else { e.ex = scx; e.ey = wy; e.evx = 0; e.evy = 0; }
      const ox = (e.ox * c + e.oy * s) / sx, oy = -e.ox * s + e.oy * c;
      x.save(); x.translate(h.x, h.y); x.rotate(ha);
      Pp.googly(x, lx, ly, er, ox, oy, { blink: this.blink > 0, lid: kind === 'bot' ? L.screen : L.skin });
      x.restore();
    });
    x.save(); x.translate(h.x, h.y); x.rotate(ha);
    const open = this.talk > 0 ? Math.abs(Math.sin(now * 16)) : 0;
    if (kind === 'bot') {
      const pts = []; for (let i = 0; i <= 6; i++) pts.push([-R * 0.34 + i * R * 0.113, R * 0.3 + (i % 2 ? -1 : 1) * (0.4 + open * 1.6) * u * 0.6]);
      Pp.marker(x, pts, '#79ffb4', 0.9 * u);
    } else if (kind === 'wizard') {
      x.fillStyle = '#5a1f1c'; x.beginPath(); x.ellipse(0, R * 0.5, R * 0.2, (0.5 + open * 2) * u, 0, 0, 7); x.fill();
      Pp.marker(x, [[-R * 0.42, R * 0.34], [-R * 0.1, R * 0.26], [R * 0.1, R * 0.26], [R * 0.42, R * 0.34]], '#fdfcf8', 1.6 * u);
    } else {
      Pp.marker(x, [[-R * 0.06, R * 0.04], [R * 0.08, R * 0.2], [-R * 0.04, R * 0.24]], 'rgba(120,60,40,.55)', 0.7 * u);
      if (open > 0.05) { x.fillStyle = '#5a1f1c'; x.beginPath(); x.ellipse(0, R * 0.52, R * 0.26, (0.6 + open * 2.2) * u, 0, 0, 7); x.fill(); x.fillStyle = '#e8737a'; x.beginPath(); x.ellipse(0, R * 0.52 + (0.4 + open) * u, R * 0.14, (0.3 + open * 0.8) * u, 0, 0, 7); x.fill(); }
      else Pp.marker(x, [[-R * 0.32, R * 0.44], [-R * 0.1, R * 0.56], [R * 0.12, R * 0.56], [R * 0.32, R * 0.44]], INK, 0.9 * u);
    }
    x.restore();
  };

  Puppet.prototype.drawProps = function (x) {
    const P = this.pts, u = this.u, k = this.kind, now = this.now || 0;
    if (k === 'ciprian' && this.holdsBar) { // the popsicle-stick control bar for the robot
      const h = P.haR; x.save(); x.translate(h.x, h.y - 2 * u); x.rotate(Math.sin(now * 2.2 + this.seed) * 0.12);
      Pp.stick(x, -11 * u, 0, 11 * u, 0, 2.6 * u); Pp.stick(x, 0, -7 * u, 0, 7 * u, 2.4 * u);
      x.fillStyle = 'rgba(255,255,240,.55)'; x.beginPath(); x.arc(0, 0, 1.4 * u, 0, 7); x.fill();
      x.restore();
    }
    if (k === 'wizard') { // a twig staff with a tissue-paper gem
      const h = P.haR, e = P.elR, a = Math.atan2(h.y - e.y, h.x - e.x) * 0.05 - Math.PI / 2 - 0.02;
      const top = { x: h.x + Math.cos(a) * 34 * u, y: h.y + Math.sin(a) * 34 * u }, bot = { x: h.x - Math.cos(a) * 22 * u, y: h.y - Math.sin(a) * 22 * u };
      Pp.stick(x, bot.x, bot.y, top.x, top.y, 2.6 * u, '#9a6a3e');
      const glow = 0.6 + 0.4 * Math.sin(now * 3 + this.seed) + (this.action ? 0.7 : 0);
      const gr = x.createRadialGradient(top.x, top.y, 0, top.x, top.y, 13 * u * glow); gr.addColorStop(0, 'rgba(190,245,255,.75)'); gr.addColorStop(1, 'rgba(190,245,255,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(top.x, top.y, 13 * u * glow, 0, 7); x.fill();
      Pp.piece(x, Pp.oval(top.x, top.y, 3.6 * u, 3.4 * u, { step: 2, amp: 0.5 * u, seed: 7 }), '#9fe3f0', { grain: 0.4 });
      Pp.marker(x, [[top.x - 1.6 * u, top.y - 0.4 * u], [top.x + 0.4 * u, top.y + 1.2 * u], [top.x + 1.4 * u, top.y - 1 * u]], 'rgba(255,255,255,.7)', 0.5 * u);
      if (this.action) for (let i = 0; i < 7; i++) { const t = (now * 3 + i * 0.9) % 6.28, r = (6 + i * 3) * u; const sx = top.x + Math.cos(t * 2) * r, sy = top.y + Math.sin(t * 3) * r * 0.7; Pp.piece(x, [[sx, sy - 1.6 * u], [sx + 0.6 * u, sy - 0.5 * u], [sx + 1.8 * u, sy], [sx + 0.6 * u, sy + 0.5 * u], [sx, sy + 1.6 * u], [sx - 0.6 * u, sy + 0.5 * u], [sx - 1.8 * u, sy], [sx - 0.6 * u, sy - 0.5 * u]], '#f6c445', { grain: 0, edge: 0 }); }
    }
    if (k === 'chef') { // a paper frying pan on a popsicle handle, and the pancake
      const h = P.haR, px = h.x + 13 * u, py = h.y + 1 * u;
      Pp.stick(x, h.x - 1 * u, h.y, px - 6 * u, py, 2.2 * u, '#6b4426');
      Pp.piece(x, Pp.oval(px, py, 8 * u, 2.8 * u, { step: 2, amp: 0.25 * u, seed: 4 }), '#2b2a30', { grain: 0.5 });
      Pp.marker(x, [[px - 5 * u, py - 0.6 * u], [px + 3 * u, py - 1.2 * u]], 'rgba(255,255,255,.25)', 0.6 * u);
      const pc = this.props.pancake;
      let cy = py - 1.7 * u, rot = 0;
      if (pc) { const e = (now - pc.t0) / pc.dur; if (e >= 1) this.props.pancake = null; else { cy = py - 1.7 * u - Math.sin(Math.PI * e) * 46 * u; rot = e * Math.PI * 2; } }
      x.save(); x.translate(px, cy); x.scale(1, Math.cos(rot) || 0.05);
      Pp.piece(x, Pp.oval(0, 0, 6 * u, 2.2 * u, { step: 2, amp: 0.2 * u, seed: 5 }), '#f1bf63', { grain: 0.5 });
      [[-2.2, -0.3], [1.4, 0.4], [3.2, -0.5]].forEach(([dx, dy]) => { x.fillStyle = 'rgba(160,90,30,.6)'; x.beginPath(); x.arc(dx * u, dy * u, 0.55 * u, 0, 7); x.fill(); });
      x.restore();
    }
  };

  /* ---------------- Gus: a paper hamster on one string ---------------- */
  const gusCache = {};
  function gusSprite(u, px) {
    const key = u.toFixed(2) + '|' + px; if (gusCache[key]) return gusCache[key];
    const k = u * px, pad = 4, c = Pp.canvas(26 * k + pad * 2, 26 * k + pad * 2), x = c.getContext('2d');
    x.translate(pad + 13 * k, pad + 13 * k); x.scale(k, k); x.lineCap = 'round';
    const glued = (pts, col) => Pp.piece(x, pts, col, { grain: 0.6, shadow: { x: 0.6 * px, y: 0.9 * px, blur: 1.5 * px, a: 0.35 } });
    [-1, 1].forEach(s => { glued(Pp.oval(s * 6.4, -8.2, 3.3, 3.1, { amp: 0.2, seed: 60 + s }), '#b0a8a0'); Pp.piece(x, Pp.oval(s * 6.4, -8.2, 1.8, 1.6, { amp: 0.1, seed: 62 + s }), '#f2a0b8', { grain: 0 }); });
    glued(Pp.cut(Pp.oval(0, 0, 11.2, 10.2, { step: 1.6, amp: 0.4, seed: 63 }), { amp: 0.2, step: 2, seed: 64 }), '#a59a92');
    Pp.piece(x, Pp.oval(0, 3.2, 7.2, 6.4, { step: 1.5, amp: 0.3, seed: 65 }), '#fbf6ea', { grain: 0.4 });
    Pp.scribble(x, -6.4, 0.6, 1.8, 1.1, '#f2a0b8', { seed: 66, alpha: 0.6 }); Pp.scribble(x, 6.4, 0.6, 1.8, 1.1, '#f2a0b8', { seed: 67, alpha: 0.6 });
    x.fillStyle = '#e2557a'; x.beginPath(); x.arc(0, -0.4, 1.1, 0, 7); x.fill();
    Pp.marker(x, [[-1.6, 1.2], [0, 1.9], [1.6, 1.2]], '#2b2420', 0.5);
    glued(Pp.oval(0, 6.4, 3.8, 3.6, { step: 1.2, amp: 0.15, seed: 68 }), '#d8483e');
    glued([[-1.4, 2.6], [0, 3.6], [1.4, 2.6], [0.6, 3.1], [0, 1.8], [-0.6, 3.1]], '#4c9a3f');
    return (gusCache[key] = { c, a: (pad + 13 * k) / px });
  }
  const gusEyes = [new Pp.Googly(2.6, 0.56), new Pp.Googly(2.6, 0.56)]; let gusT = null;
  function drawGus(x, cx, cy, u, t, opts) {
    opts = opts || {};
    const px = Pp.sc(x), spr = gusSprite(u, px), wob = Math.sin(t * 9) * 0.06;
    if (opts.string) Pp.thread(x, cx, cy - 11 * u, cx, cy - 11 * u - opts.string, { w: Math.max(0.7, 0.38 * u) });
    x.save(); x.translate(cx, cy); x.rotate(wob);
    x.drawImage(spr.c, -spr.a, -spr.a, spr.c.width / px, spr.c.height / px);
    const dt = gusT === null ? 0 : Math.max(0, Math.min(0.1, t - gusT)); gusT = t;
    [-1, 1].forEach((s, i) => {
      const e = gusEyes[i], R = 2.6 * u; e.R = R; e.free = R * 0.44;
      if (dt > 0) e.step(cx + s * 3.8 * u, cy - 3 * u, dt, 1100 * u * 0.5);
      Pp.googly(x, s * 3.8 * u, -3 * u, R, e.ox, e.oy, { lid: '#a59a92' });
    });
    x.restore();
  }

  /* ---------------- Ball (for the footballer): a paper ball with marker patches ---------------- */
  function Ball(x, y, r) { this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.r = r; this.rot = 0; }
  Ball.prototype.step = function (dt, g, floor, x0, x1) {
    this.vy += g * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.rot += this.vx * dt / this.r;
    if (this.y > floor - this.r) { this.y = floor - this.r; this.vy *= -0.55; this.vx *= 0.92; if (Math.abs(this.vy) < 30) this.vy = 0; }
    if (this.x < x0 + this.r) { this.x = x0 + this.r; this.vx = Math.abs(this.vx) * 0.6; }
    if (this.x > x1 - this.r) { this.x = x1 - this.r; this.vx = -Math.abs(this.vx) * 0.6; }
    if (this.y >= floor - this.r - 0.5) this.vx *= 0.985;
  };
  Ball.prototype.draw = function (x) {
    const px = Pp.sc(x), key = this.r.toFixed(2) + '|' + px;
    if (this._k !== key) {
      this._k = key; const r = this.r * px, pad = 4;
      this._spr = Pp.sprite(r * 2 + pad * 2, r * 2 + pad * 2, (g) => {
        g.translate(r + pad, r + pad);
        Pp.piece(g, Pp.oval(0, 0, r, r, { step: Math.max(1.5, r / 8), amp: r * 0.02, seed: 70 }), '#fbf6ea', { grain: 0.6 });
        const pent = (cx, cy, rr) => { const pts = []; for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.5708; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } g.fillStyle = '#2b2420'; Pp.trace(g, pts); g.fill(); };
        g.save(); g.beginPath(); g.arc(0, 0, r * 0.98, 0, 7); g.clip();
        pent(0, 0, r * 0.34); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.5708; pent(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84, r * 0.24); }
        g.restore();
      });
    }
    x.save(); x.translate(this.x, this.y); x.rotate(this.rot);
    const s = this._spr; x.drawImage(s, -s.width / px / 2, -s.height / px / 2, s.width / px, s.height / px);
    x.restore();
  };

  /* ---------------- World: steps all puppets on one clock ---------------- */
  function World(o) {
    this.puppets = []; this.g = o && o.g || 640; this.t = 0; this.acc = 0;
  }
  World.prototype.add = function (p) { this.puppets.push(p); return p; };
  World.prototype.step = function (dt) {
    dt = Math.min(dt, 0.05); this.acc += dt; const h = 1 / 120;
    let n = 0;
    while (this.acc >= h && n < 8) {
      this.acc -= h; this.t += h; n++;
      for (const p of this.puppets) { p.now = this.t; p.step(h, this.t, this.g); }
    }
    for (const p of this.puppets) {
      p.blinkAt -= dt; if (p.blinkAt <= 0) { p.blink = 0.13; p.blinkAt = 2.5 + Math.random() * 4; }
      if (p.blink > 0) p.blink -= dt; if (p.talk > 0) p.talk -= dt;
    }
  };
  World.prototype.settle = function (n) { for (let i = 0; i < (n || 240); i++) { this.t += 1 / 120; for (const p of this.puppets) { p.now = this.t; p.step(1 / 120, this.t, this.g); } } };
  World.prototype.lookAt = function (px, py) {
    for (const p of this.puppets) {
      const h = p.pts.head; if (px === null) { p.look2.x *= 0.9; p.look2.y *= 0.9; continue; }
      const dx = px - h.x, dy = py - h.y, d = Math.hypot(dx, dy) || 1;
      p.look2.x += (dx / d - p.look2.x) * 0.15; p.look2.y += (dy / d - p.look2.y) * 0.15;
    }
  };
  World.prototype.pick = function (x, y) { for (let i = this.puppets.length - 1; i >= 0; i--) { const p = this.puppets[i]; if (!p.parent && p.hit(x, y)) return p; } return null; };
  World.prototype.pluck = function (x, y) { for (let i = this.puppets.length - 1; i >= 0; i--) if (this.puppets[i].pluck(x, y)) return this.puppets[i]; return null; };

  CST.marionette = { Puppet, World, Ball, drawGus, LOOKS };
})();
