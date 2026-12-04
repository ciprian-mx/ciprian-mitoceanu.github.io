/* Marionettes: jointed wooden puppets on strings (Verlet physics), their costumes, tricks and a tiny stage world.
   Used by the hero stage, the journey walk, the curtain call and the guide. */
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
  const INK = '#1a110c', WOOD = '#9a6a3e', STRING = 'rgba(255,238,206,.5)';

  /* ---------------- Characters ---------------- */
  const LOOKS = {
    ciprian: { skin: '#f2c8a6', cheek: '#e8907c', hair: '#4a2a1a', hairHi: '#6d4029', shirt: '#eef1f7', stripe: '#7c93c6', pants: '#2c3352', shoes: '#3b2416', eyes: '#2a1a12', headR: 12.5 },
    wizard: { skin: '#f0c9aa', cheek: '#e59680', robe: '#2f4195', robeHi: '#4257b5', star: '#ffe08a', beard: '#ecebe6', shoes: '#4b2c1a', pants: '#2f4195', eyes: '#1a1a2a', headR: 12 },
    chef: { skin: '#eebf9c', cheek: '#e38672', shirt: '#f6f3ec', pants: '#3a3a3a', check: '#d8d4cc', scarf: '#c8323a', shoes: '#262222', hair: '#7a4b2a', eyes: '#2a1a12', headR: 12.5 },
    footballer: { skin: '#e7b892', cheek: '#dc8670', shirt: '#f5c518', trim: '#1f3f8f', pants: '#1f3f8f', socks: '#f5c518', shoes: '#151515', hair: '#2b1a10', eyes: '#1d140e', headR: 12.5 },
    bot: { metal: '#a3acbd', metalHi: '#c9d0dc', metalLo: '#5f6678', screen: '#11292e', led: '#79ffb4', pants: '#7d8597', shoes: '#4a5060', headR: 13 }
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

  /* ---------------- Drawing ---------------- */
  function line(x, a, b) { x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }
  function chain(x, pts, w, col, u) {
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = INK; x.lineWidth = (w + 2.4) * u; x.beginPath(); x.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i].x, pts[i].y); x.stroke();
    x.strokeStyle = col; x.lineWidth = w * u; x.beginPath(); x.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i].x, pts[i].y); x.stroke();
  }
  function joint(x, p, u, r) { x.fillStyle = WOOD; x.beginPath(); x.arc(p.x, p.y, (r || 2.1) * u, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 0.9 * u; x.stroke(); }
  function dot(x, cx, cy, r, col, outline, u) { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); if (outline) { x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.stroke(); } }
  function poly(x, pts, fill, u, stroke) {
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.closePath();
    x.fillStyle = fill; x.fill(); if (stroke !== false) { x.strokeStyle = INK; x.lineWidth = 1.3 * u; x.lineJoin = 'round'; x.stroke(); }
  }
  function torsoPts(P, u, flare) {
    const f = flare || 0;
    return [[P.shL.x - 1.5 * u, P.shL.y - 1 * u], [P.neck.x, P.neck.y - 1.5 * u], [P.shR.x + 1.5 * u, P.shR.y - 1 * u], [P.hpR.x + (2 + f) * u, P.hpR.y + 3 * u], [P.hpL.x - (2 + f) * u, P.hpL.y + 3 * u]];
  }

  Puppet.prototype.draw = function (x, opt) {
    const P = this.pts, u = this.u, L = this.look, kind = this.kind;
    opt = opt || {};
    // strings first (behind)
    if (opt.strings !== false) {
      x.save(); x.strokeStyle = opt.stringColor || STRING; x.lineWidth = Math.max(1, 0.45 * u);
      this.strings.forEach(s => { x.beginPath(); x.moveTo(s.ax, s.ay); x.lineTo(s.to.x, s.to.y); x.stroke(); });
      x.restore();
    }
    x.save();
    const cx = (P.hpL.x + P.hpR.x) / 2;
    if (this.spin !== 1) { x.translate(cx, 0); x.scale(this.spin || 0.001, 1); x.translate(-cx, 0); }
    const back = this.spin < 0;
    // legs
    const legCol = L.pants || '#333';
    if (kind === 'footballer') {
      chain(x, [P.hpL, P.knL], 9, L.skin, u); chain(x, [P.hpR, P.knR], 9, L.skin, u);
      chain(x, [P.knL, P.ftL], 8, L.socks, u); chain(x, [P.knR, P.ftR], 8, L.socks, u);
    } else if (kind === 'bot') {
      chain(x, [P.hpL, P.knL, P.ftL], 7, L.metalLo, u); chain(x, [P.hpR, P.knR, P.ftR], 7, L.metalLo, u);
    } else { chain(x, [P.hpL, P.knL, P.ftL], 9, legCol, u); chain(x, [P.hpR, P.knR, P.ftR], 9, legCol, u); }
    if (kind === 'chef') { x.save(); x.strokeStyle = L.check; x.lineWidth = 1.2 * u; x.setLineDash([2 * u, 2.4 * u]); line(x, P.hpL, P.ftL); line(x, P.hpR, P.ftR); x.restore(); }
    joint(x, P.knL, u); joint(x, P.knR, u);
    // shoes
    [['ftL', 'knL'], ['ftR', 'knR']].forEach(([f, k]) => {
      const a = P[f], dir = (this.facing || 1) * (f === 'ftL' ? -1 : 1) * 0.4 + (this.facing || 0) * 0.6;
      x.fillStyle = L.shoes; x.beginPath(); x.ellipse(a.x + dir * 2.5 * u, a.y + 1 * u, 6.2 * u, 3.6 * u, 0, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.stroke();
    });
    // robe (wizard) hangs over the legs
    if (kind === 'wizard') {
      const hem = Math.max(P.knL.y, P.knR.y) + 9 * u;
      poly(x, [[P.shL.x - 2 * u, P.shL.y], [P.neck.x, P.neck.y - 1 * u], [P.shR.x + 2 * u, P.shR.y], [P.knR.x + 9 * u, hem], [(P.knL.x + P.knR.x) / 2, hem + 2 * u], [P.knL.x - 9 * u, hem]], L.robe, u);
      x.fillStyle = L.star; [[-4, -36], [5, -24], [-6, -12], [6, 2], [-2, 10]].forEach(([sx, sy], i) => { const px = cx + sx * u, py = (P.hpL.y + P.hpR.y) / 2 + sy * u; x.beginPath(); for (let k = 0; k < 10; k++) { const r = (k % 2 ? 0.9 : 2.2) * u, a = k * Math.PI / 5 - Math.PI / 2; x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } x.fill(); });
      x.strokeStyle = L.star; x.lineWidth = 1.6 * u; line(x, { x: P.knL.x - 9 * u, y: hem }, { x: P.knR.x + 9 * u, y: hem });
    }
    // torso
    if (kind === 'bot') {
      const t = torsoPts(P, u, -1); poly(x, t, L.metal, u);
      dot(x, cx, (P.shL.y + P.hpL.y) / 2, 4 * u, L.metalHi, true, u);
      x.strokeStyle = '#e24c4c'; x.lineWidth = 1.2 * u; line(x, { x: cx, y: (P.shL.y + P.hpL.y) / 2 }, { x: cx + 2.6 * u * Math.cos(this.now * 3), y: (P.shL.y + P.hpL.y) / 2 + 2.6 * u * Math.sin(this.now * 3) });
    } else if (kind !== 'wizard') {
      const t = torsoPts(P, u); poly(x, t, L.shirt, u);
      if (kind === 'ciprian') { // striped shirt, like the photo
        x.save(); x.beginPath(); x.moveTo(t[0][0], t[0][1]); t.forEach(q => x.lineTo(q[0], q[1])); x.closePath(); x.clip();
        x.strokeStyle = L.stripe; x.lineWidth = 1.4 * u;
        let vx = cx - P.neck.x, vy = (P.hpL.y + P.hpR.y) / 2 - P.neck.y; const vl = hyp(vx, vy) || 1; vx /= vl; vy /= vl;
        for (let i = -6; i <= 6; i++) { const ox = P.neck.x - vy * i * 3.4 * u, oy = P.neck.y + vx * i * 3.4 * u; x.beginPath(); x.moveTo(ox - vx * 12 * u, oy - vy * 12 * u); x.lineTo(ox + vx * 64 * u, oy + vy * 64 * u); x.stroke(); }
        x.restore(); poly(x, t, 'rgba(0,0,0,0)', u);
        x.fillStyle = L.shirt; x.strokeStyle = INK; x.lineWidth = 1.1 * u; // collar
        [[-1, P.shL], [1, P.shR]].forEach(([s]) => { x.beginPath(); x.moveTo(P.neck.x, P.neck.y + 4 * u); x.lineTo(P.neck.x + s * 5.5 * u, P.neck.y - 1.5 * u); x.lineTo(P.neck.x + s * 1.5 * u, P.neck.y - 1.5 * u); x.closePath(); x.fill(); x.stroke(); });
      }
      if (kind === 'chef') { x.fillStyle = INK; [-1, 1].forEach(s => [0, 1, 2].forEach(i => dot(x, cx + s * 3.2 * u, P.neck.y + (7 + i * 7) * u, 0.9 * u, INK))); poly(x, [[P.neck.x - 6 * u, P.neck.y - 1 * u], [P.neck.x + 6 * u, P.neck.y - 1 * u], [P.neck.x + 2 * u, P.neck.y + 6 * u], [P.neck.x - 2 * u, P.neck.y + 6 * u]], L.scarf, u); }
      if (kind === 'footballer') {
        x.strokeStyle = L.trim; x.lineWidth = 2 * u; line(x, { x: P.shL.x, y: P.shL.y + 1 * u }, { x: P.neck.x, y: P.neck.y + 3 * u }); line(x, { x: P.shR.x, y: P.shR.y + 1 * u }, { x: P.neck.x, y: P.neck.y + 3 * u });
        x.fillStyle = L.trim; x.font = `700 ${11 * u}px Alegreya, Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; if (!back) x.fillText('10', cx, (P.shL.y + P.hpL.y) / 2 + 1 * u);
        poly(x, [[P.hpL.x - 3 * u, P.hpL.y - 1 * u], [P.hpR.x + 3 * u, P.hpR.y - 1 * u], [P.hpR.x + 4 * u, P.hpR.y + 8 * u], [P.hpL.x - 4 * u, P.hpL.y + 8 * u]], L.pants, u);
      }
    }
    // arms (upper + fore), with costume sleeves
    const sleeve = kind === 'wizard' ? L.robeHi : kind === 'bot' ? L.metalLo : kind === 'ciprian' ? L.shirt : L.shirt;
    chain(x, [P.shL, P.elL, P.haL], kind === 'bot' ? 5.5 : 6.6, sleeve, u); chain(x, [P.shR, P.elR, P.haR], kind === 'bot' ? 5.5 : 6.6, sleeve, u);
    if (kind === 'ciprian') { x.save(); x.strokeStyle = L.stripe; x.lineWidth = 1 * u; x.setLineDash([1.2 * u, 2.2 * u]); line(x, P.shL, P.elL); line(x, P.shR, P.elR); line(x, P.elL, P.haL); line(x, P.elR, P.haR); x.restore(); }
    joint(x, P.elL, u, 1.7); joint(x, P.elR, u, 1.7);
    const hand = kind === 'bot' ? L.metalHi : L.skin;
    dot(x, P.haL.x, P.haL.y, 3.4 * u, hand, true, u); dot(x, P.haR.x, P.haR.y, 3.4 * u, hand, true, u);
    // held props
    this.drawProps(x, opt);
    // head
    this.drawHead(x, opt);
    x.restore();
  };

  Puppet.prototype.drawProps = function (x) {
    const P = this.pts, u = this.u, L = this.look, k = this.kind;
    if (k === 'ciprian' && this.holdsBar) { // the little control bar for the robot
      const h = P.haR; x.save(); x.translate(h.x, h.y - 2 * u); x.rotate(Math.sin((this.now || 0) * 2.2 + this.seed) * 0.12);
      x.fillStyle = '#b98249'; x.strokeStyle = INK; x.lineWidth = 1 * u;
      x.fillRect(-10 * u, -1.4 * u, 20 * u, 2.8 * u); x.strokeRect(-10 * u, -1.4 * u, 20 * u, 2.8 * u);
      x.fillRect(-1.4 * u, -6 * u, 2.8 * u, 12 * u); x.strokeRect(-1.4 * u, -6 * u, 2.8 * u, 12 * u);
      x.restore();
    }
    if (k === 'wizard') { // staff with a glowing gem
      const h = P.haR, e = P.elR, ang = Math.atan2(h.y - e.y, h.x - e.x) * 0.05 - Math.PI / 2 - 0.02;
      const top = { x: h.x + Math.cos(ang) * 34 * u, y: h.y + Math.sin(ang) * 34 * u }, bot = { x: h.x - Math.cos(ang) * 22 * u, y: h.y - Math.sin(ang) * 22 * u };
      x.lineCap = 'round'; x.strokeStyle = INK; x.lineWidth = 4.4 * u; line(x, bot, top); x.strokeStyle = '#7a4a26'; x.lineWidth = 2.6 * u; line(x, bot, top);
      const glow = 0.6 + 0.4 * Math.sin((this.now || 0) * 3 + this.seed) + (this.action ? 0.6 : 0);
      const gr = x.createRadialGradient(top.x, top.y, 0, top.x, top.y, 14 * u * glow); gr.addColorStop(0, 'rgba(170,245,255,.9)'); gr.addColorStop(1, 'rgba(170,245,255,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(top.x, top.y, 14 * u * glow, 0, 7); x.fill(); dot(x, top.x, top.y, 3.2 * u, '#bff7ff', true, u);
      if (this.action) for (let i = 0; i < 6; i++) { const a = (this.now * 4 + i) % 6.28, r = (6 + i * 3) * u; x.fillStyle = '#ffe08a'; x.fillRect(top.x + Math.cos(a * 3) * r, top.y + Math.sin(a * 2) * r, 1.6 * u, 1.6 * u); }
    }
    if (k === 'chef') { // frying pan (+ pancake when flipping)
      const h = P.haR; const px = h.x + 13 * u, py = h.y + 1 * u;
      x.strokeStyle = INK; x.lineWidth = 3.4 * u; line(x, h, { x: px - 6 * u, y: py }); x.strokeStyle = '#5a3a22'; x.lineWidth = 2 * u; line(x, h, { x: px - 6 * u, y: py });
      x.fillStyle = '#2b2b2b'; x.beginPath(); x.ellipse(px, py, 8 * u, 2.6 * u, 0, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.stroke();
      const pc = this.props.pancake;
      let cx = px, cy = py - 1.6 * u, rot = 0, show = true;
      if (pc) { const e = ((this.now || 0) - pc.t0) / pc.dur; if (e >= 1) this.props.pancake = null; else { cy = py - 1.6 * u - Math.sin(Math.PI * e) * 46 * u; rot = e * Math.PI * 2; } }
      if (show) { x.save(); x.translate(cx, cy); x.scale(1, Math.cos(rot) || 0.05); x.fillStyle = '#f0bf62'; x.beginPath(); x.ellipse(0, 0, 6 * u, 2.2 * u, 0, 0, 7); x.fill(); x.strokeStyle = '#a86a22'; x.lineWidth = 0.9 * u; x.stroke(); x.restore(); }
    }
  };

  Puppet.prototype.drawHead = function (x, opt) {
    const P = this.pts, u = this.u, L = this.look, k = this.kind, h = P.head, R = L.headR * u;
    const ang = Math.atan2(h.y - P.neck.y, h.x - P.neck.x) + Math.PI / 2;
    const back = this.spin < 0;
    x.save(); x.translate(h.x, h.y); x.rotate(ang);
    // neck
    x.fillStyle = k === 'bot' ? L.metalLo : L.skin; x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.fillRect(-2.6 * u, R * 0.6, 5.2 * u, 6 * u); x.strokeRect(-2.6 * u, R * 0.6, 5.2 * u, 6 * u);
    if (k === 'bot') {
      x.fillStyle = L.metal; x.beginPath(); x.roundRect ? x.roundRect(-R, -R * 0.85, 2 * R, 1.7 * R, 4 * u) : x.rect(-R, -R * 0.85, 2 * R, 1.7 * R); x.fill(); x.stroke();
      x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.beginPath(); x.moveTo(0, -R * 0.85); x.lineTo(0, -R * 1.35); x.stroke();
      const on = Math.sin((this.now || 0) * 5 + this.seed) > 0; dot(x, 0, -R * 1.45, 2.4 * u, on ? '#ff5a5a' : '#8a2b2b', true, u);
      if (!back) {
        x.fillStyle = L.screen; x.fillRect(-R * 0.72, -R * 0.55, R * 1.44, R * 1.05);
        x.fillStyle = L.led; const lx = this.look2.x * 1.5 * u, ly = this.look2.y * 1.2 * u;
        if (this.blink > 0) { x.fillRect(-R * 0.45 + lx, -0.4 * u + ly, R * 0.3, 1 * u); x.fillRect(R * 0.15 + lx, -0.4 * u + ly, R * 0.3, 1 * u); }
        else { x.fillRect(-R * 0.42 + lx, -R * 0.25 + ly, R * 0.24, R * 0.34); x.fillRect(R * 0.18 + lx, -R * 0.25 + ly, R * 0.24, R * 0.34); }
        x.fillRect(-R * 0.3, R * 0.25 + (this.talk > 0 ? Math.abs(Math.sin(this.now * 18)) * 1.5 * u : 0), R * 0.6, 1.2 * u);
      }
      x.restore(); return;
    }
    // hair behind / hat brim behind
    x.fillStyle = L.skin; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 1.3 * u; x.stroke();
    if (!back) {
      // cheeks
      x.fillStyle = L.cheek; x.globalAlpha = 0.45; x.beginPath(); x.arc(-R * 0.55, R * 0.25, R * 0.2, 0, 7); x.arc(R * 0.55, R * 0.25, R * 0.2, 0, 7); x.fill(); x.globalAlpha = 1;
      // eyes follow the pointer a little
      const ex = this.look2.x * 1.3 * u, ey = this.look2.y * 1 * u;
      x.fillStyle = L.eyes;
      if (this.blink > 0) { x.fillRect(-R * 0.45 - 1.6 * u + ex, -R * 0.08 + ey, 3.2 * u, 0.9 * u); x.fillRect(R * 0.45 - 1.6 * u + ex, -R * 0.08 + ey, 3.2 * u, 0.9 * u); }
      else { x.beginPath(); x.ellipse(-R * 0.4 + ex, -R * 0.08 + ey, 1.5 * u, 2 * u, 0, 0, 7); x.ellipse(R * 0.4 + ex, -R * 0.08 + ey, 1.5 * u, 2 * u, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(-R * 0.4 + ex - 0.2 * u, -R * 0.08 + ey - 1.2 * u, 0.7 * u, 0.7 * u); x.fillRect(R * 0.4 + ex - 0.2 * u, -R * 0.08 + ey - 1.2 * u, 0.7 * u, 0.7 * u); }
      // nose + mouth (the jaw moves while talking)
      x.strokeStyle = INK; x.lineWidth = 1 * u; x.beginPath(); x.moveTo(0, R * 0.02); x.quadraticCurveTo(1.6 * u, R * 0.2, 0, R * 0.27); x.stroke();
      const open = this.talk > 0 ? Math.abs(Math.sin((this.now || 0) * 16)) * 2.2 * u : 0;
      if (k !== 'wizard') {
        x.fillStyle = '#7a2b25'; x.beginPath(); x.moveTo(-R * 0.3, R * 0.45); x.quadraticCurveTo(0, R * 0.62 + open * 1.4, R * 0.3, R * 0.45); x.quadraticCurveTo(0, R * 0.5 + open * 0.5, -R * 0.3, R * 0.45); x.fill();
      }
    }
    if (k === 'ciprian') { // swept-up quiff, dark brown
      x.fillStyle = L.hair; x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.beginPath();
      x.moveTo(-R * 1.02, -R * 0.05); x.quadraticCurveTo(-R * 1.1, -R * 0.95, -R * 0.2, -R * 1.18); x.quadraticCurveTo(R * 0.55, -R * 1.55, R * 1.05, -R * 0.95);
      x.quadraticCurveTo(R * 1.2, -R * 0.4, R * 0.98, -R * 0.15); x.quadraticCurveTo(R * 0.6, -R * 0.62, R * 0.05, -R * 0.55); x.quadraticCurveTo(-R * 0.6, -R * 0.62, -R * 0.82, -R * 0.1); x.closePath(); x.fill(); x.stroke();
      x.strokeStyle = L.hairHi; x.lineWidth = 1.2 * u; x.beginPath(); x.moveTo(-R * 0.3, -R * 1.02); x.quadraticCurveTo(R * 0.3, -R * 1.3, R * 0.8, -R * 0.95); x.stroke();
    }
    if (k === 'chef') {
      x.fillStyle = L.hair; x.beginPath(); x.ellipse(0, -R * 0.55, R * 0.95, R * 0.45, 0, Math.PI, 0); x.fill();
      x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 1.2 * u;
      x.fillRect(-R * 0.75, -R * 1.35, R * 1.5, R * 0.6); x.strokeRect(-R * 0.75, -R * 1.35, R * 1.5, R * 0.6);
      x.beginPath(); x.arc(-R * 0.45, -R * 1.55, R * 0.45, 0, 7); x.arc(R * 0.05, -R * 1.75, R * 0.55, 0, 7); x.arc(R * 0.5, -R * 1.5, R * 0.45, 0, 7); x.fill(); x.stroke();
      x.fillRect(-R * 0.72, -R * 1.5, R * 1.44, R * 0.4);
      if (!back) { x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.beginPath(); x.moveTo(-R * 0.5, R * 0.32); x.quadraticCurveTo(-R * 0.25, R * 0.22, 0, R * 0.32); x.quadraticCurveTo(R * 0.25, R * 0.22, R * 0.5, R * 0.32); x.stroke(); }
    }
    if (k === 'footballer') {
      x.fillStyle = L.hair; x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.beginPath(); x.arc(0, -R * 0.1, R * 1.02, Math.PI * 1.02, Math.PI * 1.98); x.quadraticCurveTo(R * 0.2, -R * 0.65, -R * 1.0, -R * 0.2); x.closePath(); x.fill(); x.stroke();
      x.strokeStyle = '#e8e8e8'; x.lineWidth = 2.2 * u; x.beginPath(); x.arc(0, -R * 0.1, R * 1.0, Math.PI * 1.08, Math.PI * 1.92); x.stroke();
    }
    if (k === 'wizard') {
      if (!back) { // beard
        x.fillStyle = L.beard; x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.beginPath(); x.moveTo(-R * 0.85, R * 0.15); x.quadraticCurveTo(-R * 0.6, R * 1.9, 0, R * 2.4); x.quadraticCurveTo(R * 0.6, R * 1.9, R * 0.85, R * 0.15); x.quadraticCurveTo(0, R * 0.7, -R * 0.85, R * 0.15); x.fill(); x.stroke();
        x.fillStyle = '#7a2b25'; const open = this.talk > 0 ? Math.abs(Math.sin((this.now || 0) * 16)) * 2 * u : 0; x.beginPath(); x.ellipse(0, R * 0.52, R * 0.22, 0.6 * u + open, 0, 0, 7); x.fill();
        x.strokeStyle = L.beard; x.lineWidth = 2.2 * u; x.beginPath(); x.moveTo(-R * 0.4, R * 0.38); x.quadraticCurveTo(0, R * 0.26, R * 0.4, R * 0.38); x.stroke();
      }
      x.fillStyle = L.robe; x.strokeStyle = INK; x.lineWidth = 1.3 * u; // hat
      x.beginPath(); x.ellipse(0, -R * 0.62, R * 1.45, R * 0.32, 0, 0, 7); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(-R * 0.82, -R * 0.7); x.quadraticCurveTo(-R * 0.2, -R * 1.6, R * 0.25, -R * 2.9); x.quadraticCurveTo(R * 0.55, -R * 1.5, R * 0.82, -R * 0.7); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = L.star; x.fillRect(-R * 0.78, -R * 0.92, R * 1.56, R * 0.2);
      x.beginPath(); for (let i = 0; i < 10; i++) { const r = (i % 2 ? 1 : 2.4) * u, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(R * 0.12 + Math.cos(a) * r, -R * 1.65 + Math.sin(a) * r); } x.fill();
    }
    x.restore();
  };

  /* ---------------- Gus (a hamster puppet on one string) ---------------- */
  function drawGus(x, cx, cy, u, t, opts) {
    opts = opts || {};
    const wob = Math.sin(t * 9) * 0.06;
    x.save(); x.translate(cx, cy); x.rotate(wob);
    if (opts.string) { x.strokeStyle = STRING; x.lineWidth = Math.max(1, 0.45 * u); x.beginPath(); x.moveTo(0, -11 * u); x.lineTo(0, -11 * u - opts.string); x.stroke(); }
    x.strokeStyle = INK; x.lineWidth = 1.2 * u;
    x.fillStyle = '#f3a6b4'; x.beginPath(); x.arc(-6 * u, -8 * u, 3 * u, 0, 7); x.arc(6 * u, -8 * u, 3 * u, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#9b98a8'; x.beginPath(); x.ellipse(0, 0, 11 * u, 10 * u, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#f4f2f8'; x.beginPath(); x.ellipse(0, 3 * u, 7 * u, 6.5 * u, 0, 0, 7); x.fill();
    x.fillStyle = '#6f6c7e'; x.beginPath(); x.ellipse(0, -6 * u, 4 * u, 2.4 * u, 0, 0, 7); x.fill();
    x.fillStyle = INK; x.beginPath(); x.arc(-3.6 * u, -2.5 * u, 1.3 * u, 0, 7); x.arc(3.6 * u, -2.5 * u, 1.3 * u, 0, 7); x.fill();
    x.fillStyle = '#e2557a'; x.beginPath(); x.arc(0, 0, 1 * u, 0, 7); x.fill();
    if (opts.tomato !== false) { x.fillStyle = '#e2483a'; x.beginPath(); x.arc(0, 6 * u, 3.6 * u, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#4c9a3f'; x.fillRect(-1 * u, 2 * u, 2 * u, 1.4 * u); }
    x.restore();
  }

  /* ---------------- Ball (for the footballer) ---------------- */
  function Ball(x, y, r) { this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.r = r; this.rot = 0; }
  Ball.prototype.step = function (dt, g, floor, x0, x1) {
    this.vy += g * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.rot += this.vx * dt / this.r;
    if (this.y > floor - this.r) { this.y = floor - this.r; this.vy *= -0.55; this.vx *= 0.92; if (Math.abs(this.vy) < 30) this.vy = 0; }
    if (this.x < x0 + this.r) { this.x = x0 + this.r; this.vx = Math.abs(this.vx) * 0.6; }
    if (this.x > x1 - this.r) { this.x = x1 - this.r; this.vx = -Math.abs(this.vx) * 0.6; }
    if (this.y >= floor - this.r - 0.5) this.vx *= 0.985;
  };
  Ball.prototype.draw = function (x, u) {
    x.save(); x.translate(this.x, this.y); x.rotate(this.rot);
    x.fillStyle = '#f6f6f2'; x.beginPath(); x.arc(0, 0, this.r, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 1.2 * u; x.stroke();
    x.fillStyle = '#1b1b1b';
    const pent = (px, py, r) => { x.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.5708; x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } x.fill(); };
    pent(0, 0, this.r * 0.36); [0, 1, 2, 3, 4].forEach(i => { const a = i * 1.2566 - 1.5708; pent(Math.cos(a) * this.r * 0.82, Math.sin(a) * this.r * 0.82, this.r * 0.22); });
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

  CST.marionette = { Puppet, World, Ball, drawGus, LOOKS };
})();
