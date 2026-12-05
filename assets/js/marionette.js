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
    duck: { body: '#f6c445', feather: 'rgba(186,118,24,.5)', belly: '#fde9a6', beak: '#ee8a3a', beakLo: '#c9601c', feet: '#ee8a3a', tie: '#3d6fbf', tieLo: '#2a4f97', skin: '#f6c445', cheek: '#f08a6e', headR: 13 },
    pc: { case: '#e8dfc8', caseLo: '#cdbf9e', screen: '#1d2453', glow: '#79ffb4', cable: '#c5c9d1', cableEdge: '#d8483e', cord: '#5c606b', key: '#f3eddf', keyLo: '#c9bd9f', led: '#5aa858', led2: '#ee8a3a', skin: '#e8dfc8', lid: '#1d2453', cheek: '#ee8a82', headR: 13 },
    bug: { shell: '#d8483e', spot: '#2b2420', head: '#3b3542', leg: '#2e2a33', pom: '#f6c445', skin: '#3b3542', cheek: '#e86f7d', headR: 11.5 },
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
      if (this.kind === 'duck') { rot += Math.sin(t * 2.6 + sd) * 0.03; P('haR', 0, -9 + Math.sin(t * 1.2 + sd) * 2); P('haL', 0, Math.sin(t * 2.6 + sd) * 1.5); }
      if (this.kind === 'pc') { P('haR', 0, -6 + Math.sin(t * 1.4 + sd) * 1.5); }
      if (this.kind === 'bug') { const s = t * 5.5 + sd; dx += Math.sin(s * 0.37) * 1.4 * u; P('knL', 0, -Math.max(0, Math.sin(s)) * 3.5); P('knR', 0, -Math.max(0, -Math.sin(s)) * 3.5); P('haL', 0, Math.sin(s * 1.3) * 2.5); P('haR', 0, -Math.sin(s * 1.3) * 2.5); }
    } else if (this.kind === 'duck') P('haR', 0, -9);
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
    if (this.kind === 'pc') this.swingMouse(dt, g);
  };
  /* the computer's mouse hangs from its hand on the cable: a pendulum driven by how the hand accelerates */
  Puppet.prototype.swingMouse = function (h, g) {
    const p = this.pts.haR, u = this.u, m = this.props.mouse || (this.props.mouse = { a: 0, w: 0, vx: 0, vy: 0 });
    const vx = (p.x - p.px) / h, vy = (p.y - p.py) / h, lim = 3000 * u;
    const ax = Math.max(-lim, Math.min(lim, (vx - m.vx) / h)), ay = Math.max(-lim, Math.min(lim, (vy - m.vy) / h));
    m.vx = vx; m.vy = vy;
    const len = 16 * u, G = g * u;
    m.w += -(ax * Math.cos(m.a) + (G - ay) * Math.sin(m.a)) / len * h;
    m.w *= 1 - Math.min(0.5, 1.6 * h); m.w = Math.max(-14, Math.min(14, m.w)); m.a += m.w * h;
    // a cable can't hold the mouse up above the hand: past ~125 degrees it goes slack and the mouse drops back
    if (Math.abs(m.a) > 2.2) { m.a = Math.sign(m.a) * 2.2; if (m.w * m.a > 0) m.w *= -0.25; }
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
    duck: {
      quack: { d: 1.3, onStart: p => { p.talk = Math.max(p.talk, 1.1); }, f: (e, P, u) => { const k = bump(Math.min(1, e * 1.15)), s = Math.sin(e * 34); P('haL', -5 * k, -15 * k * (0.6 + 0.4 * s)); P('haR', 5 * k, -15 * k * (0.6 - 0.4 * s)); return { dy: -Math.abs(Math.sin(e * Math.PI * 2)) * 7 * u * k, rot: Math.sin(e * 12) * 0.06 * k }; } }
    },
    pc: {
      boot: { d: 2.1, onStart: p => { p.props.boot = { t0: p.now || 0, dur: 2.1 }; }, f: (e, P, u) => { const sq = e < 0.2 ? bump(e / 0.2) : 0, pop = e > 0.62 ? bump((e - 0.62) / 0.38) : 0; P('haL', -6 * pop, -24 * pop); P('haR', 6 * pop, -24 * pop); return { dy: 4 * u * sq - 11 * u * pop + (e < 0.62 ? Math.sin(e * 90) * 0.5 * u : 0) }; } }
    },
    bug: {
      kick: { d: 1.2, onStart: p => { p.kicked = false; }, f: (e, P, u) => { const back = e < 0.35 ? e / 0.35 : e < 0.5 ? 1 - (e - 0.35) / 0.15 : 0; const fwd = e >= 0.35 && e < 0.7 ? bump((e - 0.35) / 0.35) : 0; P('knR', -10 * back + 14 * fwd, -8 * back - 20 * fwd); P('haL', -6 * fwd, -10 * fwd); P('haR', 0, -6 * back); return {}; } },
      scuttle: { d: 1.6, f: (e, P, u) => { const s = Math.sin(e * 60), k = bump(e); P('knL', 0, -9 * Math.max(0, s)); P('knR', 0, -9 * Math.max(0, -s)); P('haL', -3, -7 * Math.max(0, -s)); P('haR', 3, -7 * Math.max(0, s)); return { dx: Math.sin(e * Math.PI * 2) * 9 * u * k, dy: -Math.abs(s) * 2 * u }; } }
    }
  };

  /* ---------------- Paper costumes ----------------
     Every piece is drawn once (per size and pixel ratio) into a small sprite with its own soft shadow and a plain
     paper back, then stamped onto the stage each frame. That keeps five puppets cheap enough for sixty frames. */
  const Pp = CST.paper, PC = Pp.C;
  const LEN = {};
  [['shL', 'elL'], ['elL', 'haL'], ['hpL', 'knL'], ['knL', 'ftL']].forEach(([a, b]) => { LEN[a + b] = hyp(BONES[a][0] - BONES[b][0], BONES[a][1] - BONES[b][1]); });
  const DIM = { bot: { ua: 2.2, fa: 2.1, th: 2.5, sh: 2.4 }, duck: { ua: 3.8, fa: 3.6, th: 1.5, sh: 1.35 }, pc: { ua: 2.5, fa: 2.4, th: 2.6, sh: 2.5 }, bug: { ua: 1.7, fa: 1.6, th: 1.8, sh: 1.7 }, any: { ua: 3.4, fa: 3.0, th: 4.4, sh: 3.8 } };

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
    const marker = (x, pts, col, w, close) => Pp.marker(x, pts, col, w, close);
    // rough: a pipe cleaner, fuzzy all round
    function limb(len, r0, r1, col, deco, s, rough) {
      const e = rough ? 0.7 : 0, R = Math.max(r0, r1) + 1.2 + e;
      return mk(-r0 - 1.2 - e, -R, len + r1 + 1.2 + e, R, x => {
        const pts = Pp.capsule(len, r0, r1, rough ? { amp: 0.42, step: 0.7, seed: sd + (s || 0) } : { amp: 0.22, step: 2, seed: sd + (s || 0) });
        fill(x, pts, col, rough ? { edge: 0.2 } : null);
        if (deco) { x.save(); Pp.trace(x, pts); x.clip(); deco(x, len, r0, r1); x.restore(); }
      });
    }
    const stripesAlong = (col, n, gap) => (x, len, r0) => { for (let i = -n; i <= n; i++) crayon(x, [[-r0, i * gap], [len * 0.5, i * gap + 0.2], [len + r0, i * gap]], col, 0.75, i + 9, 0.75); };
    const strawDeco = (x, len) => { for (let t = -3; t < len + 3; t += 3.2) crayon(x, [[t, -4], [t + 3, 4]], L.stripe, 1.1, t, 0.9); };
    const feathers = (x, len, r0) => { for (let t = r0 * 0.3; t < len + r0 * 0.5; t += 2.8) crayon(x, [[t + 1.1, -r0 * 0.95], [t - 0.5, 0], [t + 1.1, r0 * 0.95]], L.feather, 0.6, Math.round(t * 7) + 3, 0.9); };
    const ribbon = (x, len, r0) => { // a grey ribbon cable, red stripe on wire one
      for (let i = -2; i <= 2; i++) if (i) crayon(x, [[-r0, i * r0 * 0.36], [len + r0, i * r0 * 0.36]], 'rgba(80,86,98,.38)', 0.32, 60 + i, 0.6);
      crayon(x, [[-r0, -r0 * 0.78], [len + r0, -r0 * 0.78]], L.cableEdge, 0.7, 66, 0.9);
    };
    const shine = (x, len, r0) => crayon(x, [[0, -r0 * 0.3], [len, -r0 * 0.25]], 'rgba(255,255,255,.22)', 0.45, 67, 0.8);
    const shade = (x, len) => crayon(x, [[1, 1.2], [len - 1, 0.9]], 'rgba(0,0,0,.25)', 0.5, 4, 0.5);

    /* ---- limbs ---- */
    const rough = kind === 'bug';
    const arm = { bot: L.straw, duck: L.body, pc: L.cable, bug: L.leg }[kind] || L.shirt;
    const armDeco = { ciprian: stripesAlong(L.stripe, 1, 1.35), bot: strawDeco, duck: feathers, pc: ribbon, bug: shine }[kind] || null;
    K.ua = limb(LEN.shLelL, D.ua, D.ua * 0.92, arm, armDeco, 1, rough);
    K.fa = limb(LEN.elLhaL, D.fa, D.fa * (kind === 'duck' ? 0.6 : 0.9), arm, armDeco, 2, rough);
    const leg = { bot: L.straw, duck: L.feet, pc: L.cord, bug: L.leg }[kind] || L.pants;
    const legDeco = { bot: strawDeco, duck: null, pc: shine, bug: shine }[kind];
    K.th = limb(LEN.hpLknL, D.th, D.th * 0.92, leg, legDeco === undefined ? shade : legDeco, 3, rough);
    K.sh = limb(LEN.knLftL, D.sh, D.sh * 0.9, leg, legDeco === undefined ? shade : legDeco, 4, rough);

    /* ---- hands and shoes ---- */
    K.hand = mk(-5.4, -5.4, 5.4, 5.4, x => {
      if (kind === 'duck') { // a wing tip: three feathers
        [[1.2, -1.7], [2, 0], [1.2, 1.7]].forEach(([cx, cy], i) => { fill(x, cut(Pp.oval(cx, cy, 2.8, 1.3, { step: 1.2, amp: 0.1, seed: sd + 5 + i }), 5 + i, 0.1), L.body); crayon(x, [[cx - 1.6, cy], [cx + 2, cy]], L.feather, 0.4, 80 + i); });
        return;
      }
      const col = { bot: PC.gray, pc: L.case, bug: L.leg }[kind] || L.skin, r = kind === 'bot' ? 2.6 : kind === 'bug' ? 2 : 3.4;
      fill(x, cut(Pp.oval(0, 0, r, kind === 'bot' ? 2.6 : kind === 'bug' ? 1.8 : 3.1, { step: 1.4, amp: kind === 'bug' ? 0.35 : 0.15, seed: sd + 5 }), 5), col);
      if (kind === 'bot') marker(x, Pp.oval(0, 0, 1.4, 1.4, { amp: 0 }), 'rgba(0,0,0,.35)', 0.4, true);
    });
    K.shoe = mk(-4.4, -4.6, 10.4, 5, x => {
      if (kind === 'bot') { fill(x, cut(Pp.oval(1.8, 0.6, 4.6, 2.6, { step: 1.5, amp: 0.15, seed: sd + 6 }), 6), L.shoes); marker(x, [[-1.6, -0.2], [5.2, -0.2]], 'rgba(255,255,255,.55)', 0.5); return; }
      if (kind === 'duck') { // a webbed foot
        fill(x, cut([[-2.6, -1.9], [1.6, -2.5], [5.4, -1.7], [9.2, -0.6], [7.8, 0.7], [9.4, 1.9], [7, 2.4], [7.6, 3.7], [4.4, 3.2], [3.2, 4], [-2.8, 3.4]], 6, 0.12), L.feet);
        crayon(x, [[0.5, 0.2], [8, 0.6]], L.beakLo, 0.5, 81, 0.6); crayon(x, [[0.5, 1.4], [6.6, 2.8]], L.beakLo, 0.5, 82, 0.6);
        return;
      }
      if (kind === 'pc') { // a keycap
        fill(x, cut(Pp.rect(-3.4, -2.2, 10.6, 6.2, { amp: 0.1, step: 2, seed: sd + 6 }), 6, 0.1), L.keyLo);
        fill(x, cut(Pp.rect(-2.6, -2.8, 9, 5, { amp: 0.1, step: 2, seed: sd + 7 }), 7, 0.1), L.key);
        crayon(x, [[-0.6, 0.6], [4.8, 0.6]], 'rgba(70,58,44,.3)', 0.5, 83, 0.6);
        return;
      }
      if (kind === 'bug') { fill(x, cut(Pp.oval(1.6, 0.6, 4, 2.2, { step: 1.2, amp: 0.25, seed: sd + 6 }), 6), L.leg, { edge: 0.2 }); return; }
      fill(x, cut([[-3.2, -2.6], [2.4, -3.2], [5.6, -1.2], [7.6, 1.2], [7.4, 3.2], [-3.4, 3.4]], 6), L.shoes);
      crayon(x, [[0, -1.6], [3, -2.2]], 'rgba(255,255,255,.5)', 0.6, 7, 0.6);
    });

    /* ---- torso (anchored at the pelvis, neck straight up at y = -49) ---- */
    K.torso = (function () {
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
      if (kind === 'duck') return mk(-19, -56, 19, 20, x => {
        const body = cut([[-6.5, -51.5], [6.5, -51.5], [11.5, -44], [13.8, -32], [16.6, -16], [17.6, -2], [15.6, 9], [9.2, 15.4], [0, 17.4], [-9.2, 15.4], [-15.6, 9], [-17.6, -2], [-16.6, -16], [-13.8, -32], [-11.5, -44]], 10, 0.35);
        fill(x, body, L.body);
        glued(x, cut(Pp.oval(0, -5, 10.5, 15.5, { step: 2, amp: 0.2, seed: sd + 11 }), 11, 0.2), L.belly);
        for (let i = 0; i < 4; i++) { const yy = -36 + i * 9.5; crayon(x, [[-15.2 + i * 0.6, yy], [-12.6, yy + 2.4], [-10.2, yy + 0.4]], L.feather, 0.7, 13 + i); crayon(x, [[15.2 - i * 0.6, yy], [12.6, yy + 2.4], [10.2, yy + 0.4]], L.feather, 0.7, 17 + i); }
        // a bow tie: it is the most senior engineer in the building
        [-1, 1].forEach((sg, i) => glued(x, cut([[0, -48.6], [sg * 7.4, -52.4], [sg * 7.8, -44.6]], 21 + i, 0.12), L.tie));
        glued(x, cut(Pp.oval(0, -48.6, 2.1, 2.5, { amp: 0.1, seed: sd + 23 }), 23, 0.08), L.tieLo);
        [[-4.6, -50], [-3.8, -46.6], [4.6, -50.2], [5.4, -46.8]].forEach(([dx, dy]) => fill(x, Pp.oval(dx, dy, 0.6, 0.6, { amp: 0 }), PC.paper, { grain: 0, edge: 0 }));
      });
      if (kind === 'pc') return mk(-15, -56, 15, 8, x => { // a beige tower
        fill(x, cut([[-12, -51.6], [12, -51.6], [12.6, 5.2], [-12.6, 5.2]], 10, 0.22), L.case, { grain: 0.75 });
        crayon(x, [[11.2, -50], [11.6, 4]], 'rgba(120,100,70,.35)', 1.4, 12, 0.6);
        glued(x, cut(Pp.rect(-9.2, -48, 18.4, 6.4, { amp: 0.1, step: 2, seed: sd + 13 }), 13, 0.1), L.caseLo);
        marker(x, [[-7, -44.6], [7, -44.6]], INK, 0.7);
        fill(x, Pp.oval(6.8, -46.6, 0.7, 0.5, { amp: 0 }), L.led2, { grain: 0, edge: 0 });
        glued(x, cut(Pp.rect(-9.2, -39.4, 18.4, 5.2, { amp: 0.1, step: 2, seed: sd + 14 }), 14, 0.1), L.caseLo);
        marker(x, [[-6.6, -36.8], [3.6, -36.8]], INK, 0.9);
        fill(x, Pp.rect(5.2, -37.8, 2.6, 1.6, { amp: 0 }), L.case, { grain: 0, edge: 0.6 });
        glued(x, Pp.oval(0, -24, 3.6, 3.6, { step: 1.2, amp: 0.1, seed: sd + 15 }), L.caseLo);
        x.save(); x.strokeStyle = INK; x.lineWidth = 0.7; x.lineCap = 'round'; x.beginPath(); x.arc(0, -24, 1.9, -Math.PI * 0.32, Math.PI * 1.32); x.stroke(); x.beginPath(); x.moveTo(0, -26.6); x.lineTo(0, -24.2); x.stroke(); x.restore();
        fill(x, Pp.oval(-7, -30.4, 0.95, 0.95, { amp: 0 }), L.led, { grain: 0, edge: 0 });
        fill(x, Pp.oval(-4, -30.4, 0.95, 0.95, { amp: 0 }), L.led2, { grain: 0, edge: 0 });
        glued(x, cut(Pp.rect(4.2, -31.6, 5.2, 2.6, { amp: 0.05, step: 2, seed: sd + 16 }), 16, 0.06), PC.paper);
        x.save(); x.fillStyle = INK; x.font = '800 1.9px Sniglet, Mali, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TURBO', 6.8, -30.2); x.restore();
        for (let i = 0; i < 5; i++) marker(x, [[-8, -12 + i * 3.2], [8, -12 + i * 3.2]], 'rgba(70,58,44,.4)', 0.65);
        Pp.tape(x, -9, -51.4, 7, 2.6, -0.3, sd + 2); Pp.tape(x, 9.5, -51.4, 7, 2.6, 0.25, sd + 3);
      });
      if (kind === 'bug') return mk(-28, -57, 28, 18, x => { // a beetle shell
        [-1, 1].forEach((sg, i) => fill(x, Pp.cut([[sg * 9, -25], [sg * 19.5, -20], [sg * 24, -9], [sg * 25.6, 1.5], [sg * 23.6, 2], [sg * 21.6, -8], [sg * 18, -16.6], [sg * 9, -20.5]], { amp: 0.4, step: 0.8, seed: sd + 24 + i }), L.leg, { edge: 0.2 }));
        fill(x, cut(Pp.oval(0, -47, 9.6, 5.8, { step: 1.6, amp: 0.2, seed: sd + 26 }), 26, 0.15), L.head);
        const shell = cut(Pp.oval(0, -18, 15.6, 33.4, { step: 2, amp: 0.25, seed: sd + 10 }), 10, 0.3);
        fill(x, shell, L.shell);
        x.save(); Pp.trace(x, shell); x.clip();
        crayon(x, [[-8.6, -42], [-12.4, -28], [-13.2, -10]], 'rgba(255,255,255,.3)', 1.6, 27, 0.7);
        crayon(x, [[13.2, -6], [12, 6], [7, 13]], 'rgba(90,20,20,.35)', 1.8, 28, 0.6);
        x.restore();
        marker(x, [[0, -50.5], [0.3, -18], [0, 14.6]], INK, 0.8);
        // its spots are binary digits, in black marker
        const one = (cx, cy, z) => { marker(x, [[cx - 1.3 * z, cy - 2.2 * z], [cx + 0.3 * z, cy - 3.4 * z], [cx + 0.3 * z, cy + 3.2 * z]], L.spot, 1.25 * z); marker(x, [[cx - 1.5 * z, cy + 3.2 * z], [cx + 2.1 * z, cy + 3.2 * z]], L.spot, 1.25 * z); };
        const zero = (cx, cy, z) => marker(x, Pp.oval(cx, cy, 1.9 * z, 3.2 * z, { amp: 0.08, seed: sd + 29 }), L.spot, 1.25 * z, true);
        [[one, -7.4, -36, 1], [zero, 7.4, -33, 1], [zero, -8.4, -15.5, 1.1], [one, 8.4, -12, 1.05], [one, -6.4, 3, 0.9], [zero, 6.2, 4.6, 0.9]].forEach(([f, cx, cy, z]) => f(cx, cy, z));
      });
      return mk(-15, -54, 15, 4, x => {
        const body = cut([[-13.2, -47.6], [-5, -51.6], [5, -51.6], [13.2, -47.6], [9.8, 2], [-9.8, 2]], 10, 0.3);
        fill(x, body, L.shirt);
        if (kind === 'ciprian') {
          x.save(); Pp.trace(x, body); x.clip();
          for (let i = -12; i <= 12; i += 2.7) crayon(x, [[i, -54], [i - 0.4, -20], [i * 0.78, 4]], L.stripe, 0.85, i + 50, 0.78);
          x.restore();
          marker(x, [[0, -46], [0.2, 0.5]], 'rgba(43,36,32,.35)', 0.4);
          [-38, -28, -18, -8].forEach(y => fill(x, Pp.oval(1.2, y, 0.7, 0.7, { amp: 0 }), '#e9e2d0', { grain: 0, edge: 0 }));
          glued(x, cut([[-0.5, -51.5], [-7, -49.8], [-4.2, -44.5]], 21, 0.12), PC.paper); glued(x, cut([[0.5, -51.5], [7, -49.8], [4.2, -44.5]], 22, 0.12), PC.paper);
        }
      });
    })();

    /* ---- head (anchored at its centre, chin down) ---- */
    const R = L.headR;
    K.head = mk(-R * 1.6, -R * 3.2, R * 1.6, R * 2.6, x => {
      if (kind === 'bot') {
        fill(x, cut([[-2, R * 0.6], [2, R * 0.6], [2, R * 0.6 + 6], [-2, R * 0.6 + 6]], 31, 0.1), L.straw);
        crayon(x, [[0, -R * 0.85], [0.8, -R * 1.2], [-0.6, -R * 1.45], [0.4, -R * 1.7]], L.pipe, 1.5, 32, 0.95);
        const pom = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, r = 2.6 + (i % 2) * 0.7; pom.push([Math.cos(a) * r, -R * 1.92 + Math.sin(a) * r]); }
        glued(x, pom, L.pompom);
        fill(x, cut([[-R, -R * 0.86], [R, -R * 0.86], [R * 0.96, R * 0.82], [-R * 0.96, R * 0.82]], 33, 0.2), L.box, { grain: 0.8 });
        glued(x, cut([[-R * 0.74, -R * 0.56], [R * 0.74, -R * 0.56], [R * 0.74, R * 0.5], [-R * 0.74, R * 0.5]], 34, 0.15), L.screen);
        Pp.tape(x, -R * 0.9, -R * 0.82, 5, 2, -0.6, sd + 9);
        return;
      }
      if (kind === 'pc') { // a CRT monitor on a little stand; its face lives on the screen
        fill(x, cut([[-4.4, R * 0.78], [4.4, R * 0.78], [7.2, R * 1.32], [-7.2, R * 1.32]], 30, 0.1), L.caseLo);
        fill(x, cut(Pp.rect(-R * 0.98, -R * 1.04, R * 1.96, R * 1.74, { amp: 0.12, step: 2, seed: sd + 31 }), 31, 0.2), L.caseLo);
        fill(x, cut(Pp.rect(-R * 1.22, -R * 0.94, R * 2.44, R * 1.86, { amp: 0.12, step: 2, seed: sd + 32 }), 32, 0.22), L.case, { grain: 0.75 });
        glued(x, cut(Pp.rect(-R * 0.96, -R * 0.72, R * 1.92, R * 1.32, { amp: 0.1, step: 2, seed: sd + 33 }), 33, 0.14), L.screen);
        marker(x, [[-R * 0.84, -R * 0.36], [-R * 0.56, -R * 0.6]], 'rgba(255,255,255,.26)', 0.9);
        marker(x, [[-R * 0.84, R * 0.36], [-R * 0.72, R * 0.42], [-R * 0.84, R * 0.48]], L.glow, 0.5); marker(x, [[-R * 0.66, R * 0.52], [-R * 0.52, R * 0.52]], L.glow, 0.5);
        fill(x, Pp.oval(R * 0.96, R * 0.74, 0.85, 0.85, { amp: 0 }), L.led, { grain: 0, edge: 0 });
        crayon(x, [[-R * 0.7, R * 0.76], [R * 0.5, R * 0.76]], 'rgba(70,58,44,.35)', 0.6, 34, 0.6);
        Pp.tape(x, R * 1.02, -R * 0.92, 5, 2, 0.55, sd + 9);
        return;
      }
      const skin = L.skin;
      fill(x, cut([[-2.6, R * 0.5], [2.6, R * 0.5], [2.8, R * 0.62 + 6], [-2.8, R * 0.62 + 6]], 30, 0.1), skin);
      if (kind === 'duck') { // a tuft of three feathers
        [[-0.32, -1.0, -0.45], [0.04, -1.14, 0.05], [0.4, -0.98, 0.5]].forEach(([fx, fy, a], i) => {
          const c = Math.cos(a), sn = Math.sin(a), tip = [[0, 0], [1.6, -3], [0, -6.5], [-1.6, -3]].map(([qx, qy]) => [fx * R + qx * c - qy * sn, fy * R + qx * sn + qy * c + 3]);
          glued(x, cut(tip, 90 + i, 0.1), L.body);
        });
      }
      if (kind === 'bug') { // pipe-cleaner antennae with pompoms
        [-1, 1].forEach(sg => {
          marker(x, [[sg * R * 0.3, -R * 0.82], [sg * R * 0.55, -R * 1.35], [sg * R * 0.42, -R * 1.85], [sg * R * 0.7, -R * 2.2]], L.leg, 1.4);
          const pom = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = 2.3 + (i % 2) * 0.6; pom.push([sg * R * 0.74 + Math.cos(a) * r, -R * 2.3 + Math.sin(a) * r]); }
          glued(x, pom, L.pom);
        });
      }
      const face = Pp.oval(0, 0, R, R * 1.04, { step: 1.6, amp: 0.2, seed: sd + 35 });
      if (kind === 'ciprian') { [-1, 1].forEach(sg => glued(x, Pp.oval(sg * R * 0.98, R * 0.08, R * 0.2, R * 0.28, { amp: 0.05, seed: sd + 36 }), skin)); }
      fill(x, face, skin);
      if (kind === 'bug') crayon(x, [[-R * 0.66, -R * 0.5], [-R * 0.25, -R * 0.8]], 'rgba(255,255,255,.22)', 1.2, 39, 0.8);
      const chx = kind === 'duck' ? 0.74 : 0.55, chy = kind === 'duck' ? 0.16 : 0.32;
      Pp.scribble(x, -R * chx, R * chy, R * 0.2, R * 0.13, L.cheek, { seed: sd + 37, alpha: kind === 'bug' ? 0.45 : 0.55 });
      Pp.scribble(x, R * chx, R * chy, R * 0.2, R * 0.13, L.cheek, { seed: sd + 38, alpha: kind === 'bug' ? 0.45 : 0.55 });
      if (kind === 'ciprian') {
        const quiff = cut([[-R * 1.04, -R * 0.02], [-R * 1.12, -R * 0.6], [-R * 0.7, -R * 1.08], [-R * 0.1, -R * 1.22], [R * 0.5, -R * 1.5], [R * 0.95, -R * 1.18], [R * 1.12, -R * 0.62], [R * 1.0, -R * 0.12], [R * 0.72, -R * 0.52], [R * 0.2, -R * 0.6], [-R * 0.42, -R * 0.62], [-R * 0.82, -R * 0.12]], 40, 0.3);
        glued(x, quiff, L.hair);
        for (let i = 0; i < 4; i++) crayon(x, [[-R * 0.55 + i * R * 0.32, -R * 0.75], [-R * 0.2 + i * R * 0.34, -R * 1.12], [R * 0.2 + i * R * 0.28, -R * 1.28]], L.hairHi, 0.7, 41 + i, 0.7);
        marker(x, [[-R * 0.62, -R * 0.42], [-R * 0.22, -R * 0.48]], L.hair, 0.9); marker(x, [[R * 0.22, -R * 0.48], [R * 0.62, -R * 0.42]], L.hair, 0.9);
      }
    });
    /* ---- moving parts and props ---- */
    if (kind === 'duck') {
      K.beakTop = mk(-R * 0.8, -R * 0.42, R * 0.8, R * 0.42, x => { fill(x, cut(Pp.oval(0, 0, R * 0.64, R * 0.27, { step: 1.4, amp: 0.12, seed: sd + 91 }), 91, 0.1), L.beak); [-1, 1].forEach(sg => fill(x, Pp.oval(sg * R * 0.16, -R * 0.07, 0.65, 0.42, { amp: 0 }), L.beakLo, { grain: 0, edge: 0 })); }, true);
      K.beakBot = mk(-R * 0.7, -R * 0.32, R * 0.7, R * 0.32, x => fill(x, cut(Pp.oval(0, 0, R * 0.5, R * 0.2, { step: 1.4, amp: 0.1, seed: sd + 92 }), 92, 0.1), L.beakLo), true);
      K.glass = mk(-9, -25, 9, 5, x => { // a magnifying glass for bug hunting: popsicle handle, tissue-paper lens
        Pp.stick(x, 0, 3.5, 0, -11, 2.4, '#9a6a3e');
        x.save(); x.globalAlpha = 0.55; fill(x, Pp.oval(0, -17, 6.2, 6.2, { step: 1.6, amp: 0.25, seed: sd + 93 }), '#bfe8f5', { grain: 0.3, edge: 0 }); x.restore();
        x.save(); x.strokeStyle = INK; x.lineWidth = 1.5; x.beginPath(); x.arc(0, -17, 6.2, 0, 7); x.stroke(); x.restore();
        marker(x, [[-3.2, -19.4], [-1.4, -21.2]], 'rgba(255,255,255,.85)', 0.75);
      });
    }
    if (kind === 'pc') K.mouse = mk(-4.4, -1.5, 4.4, 10.4, x => {
      fill(x, cut(Pp.oval(0, 4.6, 3.3, 4.7, { step: 1.2, amp: 0.12, seed: sd + 94 }), 94, 0.12), L.case, { grain: 0.6 });
      marker(x, [[-3, 3.2], [3, 3.2]], 'rgba(70,58,44,.45)', 0.45); marker(x, [[0, 0.2], [0, 3.2]], 'rgba(70,58,44,.45)', 0.45);
    });
    K.eyeR = { bot: 0.26, pc: 0.25, bug: 0.36 }[kind] * R || R * 0.3;
    K.eyeY = { bot: -0.12, pc: -0.2, duck: -0.2 }[kind] * R || -R * 0.1;
    K.eyeX = { bot: 0.36, pc: 0.42, bug: 0.42 }[kind] * R || R * 0.4;
    return K;
  }

  /* a prop sprite with its soft shadow, the same way the puppet's own pieces are stamped */
  function put(x, spr, px, X, Y, ang, opt) {
    const so = opt && opt.shadow;
    if (spr.sh && so) {
      x.save(); x.globalCompositeOperation = opt.atop ? 'source-atop' : 'source-over';
      x.translate(X + so.x, Y + so.y); x.rotate(ang);
      const sp = spr.sh.pad / px; x.drawImage(spr.sh, -spr.ax - sp, -spr.ay - sp, spr.sh.width / px, spr.sh.height / px);
      x.restore();
    }
    x.save(); x.translate(X, Y); x.rotate(ang); x.drawImage(spr.c, -spr.ax, -spr.ay, spr.c.width / px, spr.c.height / px); x.restore();
  }

  /* ---------------- Drawing a puppet ---------------- */
  let fontGen = 0;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fontGen++; });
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
    if (!this.kit || this.kit.u !== u || this.kit.px !== px || this.kit.fg !== fontGen) { this.kit = kit(this, px); this.kit.fg = fontGen; }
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
      if (kind !== 'duck' && kind !== 'bug') pin(P['kn' + s]);
    });
    /* torso */
    const pm = { x: cx, y: (P.hpL.y + P.hpR.y) / 2 };
    stamp(K.torso, pm.x, pm.y, ang(pm, P.neck) + Math.PI / 2);
    if (kind !== 'duck' && kind !== 'bug') { pin(P.hpL); pin(P.hpR); }
    /* arms */
    ['L', 'R'].forEach(s => {
      stamp(K.ua, P['sh' + s].x, P['sh' + s].y, ang(P['sh' + s], P['el' + s]));
      stamp(K.fa, P['el' + s].x, P['el' + s].y, ang(P['el' + s], P['ha' + s]));
      stamp(K.hand, P['ha' + s].x, P['ha' + s].y, ang(P['el' + s], P['ha' + s]));
      if (kind !== 'bug') { pin(P['sh' + s], 1.6); pin(P['el' + s], 1.3); }
    });
    this.drawProps(x, { shadow: so, atop });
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
    const boot = this.props.boot, be = boot ? (now - boot.t0) / boot.dur : 1;
    if (boot && be >= 1) this.props.boot = null;
    const booting = kind === 'pc' && be < 0.62; // the screen is busy with a progress bar
    [-1, 1].forEach((sg, i) => {
      const lx = sg * K.eyeX * u, ly = K.eyeY * u;
      const wx = h.x + lx * c - ly * s, wy = h.y + lx * s + ly * c, scx = cx + (wx - cx) * sx;
      const e = this.eyes[i]; e.R = er; e.free = er * 0.44;
      if (dt > 0 && dt < 0.12) e.step(scx, wy, dt, g); else { e.ex = scx; e.ey = wy; e.evx = 0; e.evy = 0; }
      if (booting) return;
      const ox = (e.ox * c + e.oy * s) / sx, oy = -e.ox * s + e.oy * c;
      x.save(); x.translate(h.x, h.y); x.rotate(ha);
      Pp.googly(x, lx, ly, er, ox, oy, { blink: this.blink > 0, lid: L.lid || (kind === 'bot' ? L.screen : L.skin) });
      x.restore();
    });
    x.save(); x.translate(h.x, h.y); x.rotate(ha);
    const open = this.talk > 0 ? Math.abs(Math.sin(now * 16)) : 0;
    if (kind === 'bot') {
      const pts = []; for (let i = 0; i <= 6; i++) pts.push([-R * 0.34 + i * R * 0.113, R * 0.3 + (i % 2 ? -1 : 1) * (0.4 + open * 1.6) * u * 0.6]);
      Pp.marker(x, pts, '#79ffb4', 0.9 * u);
    } else if (kind === 'duck') { // the lower beak drops as it quacks
      const px = K.px, b = K.beakBot, t = K.beakTop;
      x.drawImage(b.c, -b.ax, R * (0.25 + open * 0.24) - b.ay, b.c.width / px, b.c.height / px);
      x.drawImage(t.c, -t.ax, R * 0.15 - t.ay, t.c.width / px, t.c.height / px);
    } else if (kind === 'pc') { // green pixels: a smile, an equaliser while it talks, a progress bar while it boots
      const q = R * 0.11; x.fillStyle = L.glow;
      if (booting) {
        x.strokeStyle = L.glow; x.lineWidth = Math.max(0.8, 0.5 * u); x.strokeRect(-R * 0.62, -R * 0.16, R * 1.24, R * 0.28);
        const n = Math.floor(Math.min(1, be / 0.58) * 10); for (let i = 0; i < n; i++) x.fillRect(-R * 0.575 + i * R * 0.117, -R * 0.11, R * 0.1, R * 0.18);
      } else {
        [[-3, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, -1]].forEach(([i, j], n) => {
          const hg = open > 0.05 ? q * (0.8 + Math.abs(Math.sin(now * 14 + n * 1.7)) * 2.2) : q;
          x.fillRect(i * q * 1.15 - q * 0.45, R * 0.3 + j * q - hg + q, q * 0.9, hg);
        });
      }
    } else if (kind === 'bug') { // a cheeky grin with one fang
      if (open > 0.05) {
        const mh = (0.6 + open * 2.2) * u;
        x.fillStyle = '#5a1f1c'; x.beginPath(); x.ellipse(0, R * 0.45, R * 0.3, mh, 0, 0, 7); x.fill();
        x.fillStyle = '#fbf6ea'; x.fillRect(-R * 0.17, R * 0.45 - mh, R * 0.12, R * 0.13); x.fillRect(R * 0.05, R * 0.45 - mh, R * 0.12, R * 0.13);
      } else {
        Pp.marker(x, [[-R * 0.42, R * 0.28], [-R * 0.16, R * 0.5], [R * 0.16, R * 0.5], [R * 0.44, R * 0.26]], '#fbf6ea', 0.9 * u);
        Pp.marker(x, [[R * 0.08, R * 0.5], [R * 0.13, R * 0.64], [R * 0.2, R * 0.49]], '#fbf6ea', 0.6 * u);
      }
    } else {
      Pp.marker(x, [[-R * 0.06, R * 0.04], [R * 0.08, R * 0.2], [-R * 0.04, R * 0.24]], 'rgba(120,60,40,.55)', 0.7 * u);
      if (open > 0.05) { x.fillStyle = '#5a1f1c'; x.beginPath(); x.ellipse(0, R * 0.52, R * 0.26, (0.6 + open * 2.2) * u, 0, 0, 7); x.fill(); x.fillStyle = '#e8737a'; x.beginPath(); x.ellipse(0, R * 0.52 + (0.4 + open) * u, R * 0.14, (0.3 + open * 0.8) * u, 0, 0, 7); x.fill(); }
      else Pp.marker(x, [[-R * 0.32, R * 0.44], [-R * 0.1, R * 0.56], [R * 0.12, R * 0.56], [R * 0.32, R * 0.44]], INK, 0.9 * u);
    }
    x.restore();
  };

  Puppet.prototype.drawProps = function (x, opt) {
    const P = this.pts, u = this.u, k = this.kind, now = this.now || 0, K = this.kit;
    if (k === 'ciprian' && this.holdsBar) { // the popsicle-stick control bar for the robot
      const h = P.haR; x.save(); x.translate(h.x, h.y - 2 * u); x.rotate(Math.sin(now * 2.2 + this.seed) * 0.12);
      Pp.stick(x, -11 * u, 0, 11 * u, 0, 2.6 * u); Pp.stick(x, 0, -7 * u, 0, 7 * u, 2.4 * u);
      x.fillStyle = 'rgba(255,255,240,.55)'; x.beginPath(); x.arc(0, 0, 1.4 * u, 0, 7); x.fill();
      x.restore();
    }
    if (k === 'duck') { // the magnifying glass, held up and leaning with the wing
      const h = P.haR, e = P.elR, a = Math.atan2(h.y - e.y, h.x - e.x) * 0.25 + 0.42 + Math.sin(now * 1.1 + this.seed) * 0.05;
      put(x, K.glass, K.px, h.x, h.y, a, opt);
    }
    if (k === 'pc' && this.props.mouse) { // the mouse on its cable
      const h = P.haR, m = this.props.mouse, len = 16 * u, bx = h.x + Math.sin(m.a) * len, by = h.y + 1.2 * u + Math.cos(m.a) * len;
      Pp.thread(x, h.x, h.y + 1.2 * u, bx, by, { sag: 1.5 * u, w: Math.max(0.9, 0.75 * u), col: '#8d929c', shade: 'rgba(40,30,20,.2)' });
      put(x, K.mouse, K.px, bx, by, -m.a, opt);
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

  /* ---------------- Bit: the bug's paper token. It rolls like a coin and flips between 1 and 0 when kicked ---------------- */
  function Ball(x, y, r) { this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.r = r; this.rot = 0; this.value = 1; this.spr = {}; }
  Ball.prototype.flip = function () { this.value = 1 - this.value; };
  Ball.prototype.step = function (dt, g, floor, x0, x1) {
    this.vy += g * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.rot += this.vx * dt / this.r;
    if (this.y > floor - this.r) { this.y = floor - this.r; this.vy *= -0.55; this.vx *= 0.92; if (Math.abs(this.vy) < 30) this.vy = 0; }
    if (this.x < x0 + this.r) { this.x = x0 + this.r; this.vx = Math.abs(this.vx) * 0.6; }
    if (this.x > x1 - this.r) { this.x = x1 - this.r; this.vx = -Math.abs(this.vx) * 0.6; }
    if (this.y >= floor - this.r - 0.5) this.vx *= 0.985;
  };
  Ball.prototype.draw = function (x) {
    const px = Pp.sc(x), key = this.r.toFixed(2) + '|' + px + '|' + this.value;
    if (!this.spr[key]) {
      const r = this.r * px, pad = 4, col = this.value ? '#3d6fbf' : '#d8483e', one = this.value;
      this.spr[key] = Pp.sprite(r * 2 + pad * 2, r * 2 + pad * 2, g => {
        g.translate(r + pad, r + pad);
        Pp.piece(g, Pp.oval(0, 0, r, r, { step: Math.max(1.5, r / 8), amp: r * 0.02, seed: 70 }), '#fbf6ea', { grain: 0.6, shadow: { x: 0, y: px, blur: 1.5 * px, a: 0.3 } });
        Pp.marker(g, Pp.oval(0, 0, r * 0.8, r * 0.8, { amp: r * 0.02, seed: 71 }), col, r * 0.09, true);
        if (one) { Pp.crayon(g, [[-r * 0.2, -r * 0.3], [r * 0.06, -r * 0.48], [r * 0.06, r * 0.46]], col, r * 0.2, { seed: 72, passes: 2 }); Pp.crayon(g, [[-r * 0.22, r * 0.46], [r * 0.32, r * 0.46]], col, r * 0.18, { seed: 73, passes: 2 }); }
        else Pp.crayon(g, Pp.oval(0, 0, r * 0.26, r * 0.42, { amp: 0, seed: 74 }).concat([[r * 0.26, 0.01]]), col, r * 0.18, { seed: 75, passes: 2 });
      });
    }
    x.save(); x.translate(this.x, this.y); x.rotate(this.rot);
    const s = this.spr[key]; x.drawImage(s, -s.width / px / 2, -s.height / px / 2, s.width / px, s.height / px);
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
