/* PaperStage: a shoebox diorama. Flat layers of paper sit at different heights; the lamp (your pointer) lights them
   through the stage shader, so every layer casts a soft shadow on the ones behind it. Scenery pieces hang on
   threads or are glued on wobbly stalks and swing, flick and spring back with their own physics; the curtains are
   simulated felt. The hero stage and the curtain call both run on this.

   const S = CST.paperStage(canvas, { layers, build(S), step(S, dt), drawCast(S, ctx), ... }) */
(function () {
  'use strict';
  const CST = window.CST, doc = document, Pp = CST.paper, Ph = CST.phys;
  const hyp = Math.hypot;

  function PaperStage(canvas, o) {
    this.cv = canvas; this.o = o; this.items = []; this.cloths = []; this.running = false; this.visible = true; this.paused = false;
    this.W = 0; this.H = 0; this.dpr = 1; this.quality = 1; this.t = 0; this.pointer = { x: null, y: null, vx: 0, vy: 0, inside: false };
    this.layers = o.layers.map((l, i) => Object.assign({ i, c: null, x: null, base: null, dirty: true, every: !!l.every, items: [] }, l));
    this.L = {}; this.layers.forEach(l => { this.L[l.name] = l; });
    this.gl = CST.gl && CST.gl.ok ? CST.gl.stage(canvas, this.layers.map(l => ({ z: l.z, mat: l.mat || 0 }))) : null;
    if (!this.gl) { this.ctx2d = canvas.getContext('2d'); if (!this.ctx2d) { const c2 = canvas.cloneNode(false); canvas.parentNode.replaceChild(c2, canvas); this.cv = c2; this.ctx2d = c2.getContext('2d'); } }
    if (this.gl) this.gl.onlost = () => { this.gl = null; this.fallback(); };
    this.frame = this.frame.bind(this);
    this.bindPointer();
  }
  PaperStage.prototype.fallback = function () { // swap the WebGL canvas for a 2D one after a context loss
    const c2 = this.cv.cloneNode(false); this.cv.parentNode.replaceChild(c2, this.cv); this.cv = c2; this.ctx2d = c2.getContext('2d'); this.bindPointer(); this.resize(true);
  };
  PaperStage.prototype.resize = function (force) {
    const W = this.cv.clientWidth, H = this.cv.clientHeight; if (!W || !H) return false;
    if (!force && Math.abs(W - this.W) < 2 && Math.abs(H - this.H) < 2) return false;
    this.W = W; this.H = H;
    const cap = (this.o.dprCap || 1.5) * this.quality;
    this.dpr = Math.max(0.6, Math.min(cap, window.devicePixelRatio || 1));
    const cw = Math.round(W * this.dpr), ch = Math.round(H * this.dpr);
    this.cv.width = cw; this.cv.height = ch;
    this.layers.forEach(l => {
      if (!l.c || l.c.width !== cw || l.c.height !== ch) { l.c = Pp.canvas(cw, ch); l.x = l.c.getContext('2d'); }
      l.base = null; l.items = []; l.dirty = true; l.rect = null;
    });
    if (this.gl) this.gl.sz = [];
    this.items = []; this.cloths = [];
    if (this.o.build) this.o.build(this, W, H);
    this.layers.forEach(l => { l.dirty = true; });
    this.render(0);
    return true;
  };
  /* paint a layer's static artwork (in CSS px) */
  PaperStage.prototype.paint = function (name, fn) {
    const l = this.L[name]; const b = l.base || (l.base = Pp.canvas(l.c.width, l.c.height)); const x = b.getContext('2d');
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); x.lineCap = 'round'; x.lineJoin = 'round'; fn(x, this.W, this.H); l.dirty = true;
  };
  /* a sprite drawn at device resolution; fn draws in CSS px with the origin at the sprite's anchor */
  PaperStage.prototype.sprite = function (w, h, ax, ay, fn) {
    const d = this.dpr, c = Pp.canvas(w * d, h * d), x = c.getContext('2d');
    x.setTransform(d, 0, 0, d, ax * d, ay * d); x.lineCap = 'round'; x.lineJoin = 'round'; fn(x);
    return { c, ax, ay, w, h };
  };
  /* scenery pieces:
     kind 'hang'   hangs on a thread of length len from a pin at (x, y); swings, can be grabbed
     kind 'wobble' glued at its base (x, y) on a springy stalk; brush it or click it and it rocks
     kind 'still'  just sits there */
  PaperStage.prototype.item = function (o) {
    const it = Object.assign({ kind: 'still', a: 0, w: 0, k: 40, c: 1.6, len: 0, r: 30, hits: true }, o);
    it.layer = this.L[o.layer]; it.layer.items.push(it); this.items.push(it); it.layer.dirty = true;
    return it;
  };
  PaperStage.prototype.cloth = function (o) {
    const cl = new Ph.Cloth(Object.assign({ g: 1500 }, o)); cl.style = o; this.cloths.push(cl); this.L[o.layer || 'curtain'].dirty = true; return cl;
  };
  PaperStage.prototype.itemPos = function (it) { // where the sprite's anchor is right now
    if (it.kind === 'hang') return { x: it.x + Math.sin(it.a) * it.len, y: it.y + Math.cos(it.a) * it.len, rot: it.a * (it.turn === undefined ? 1 : it.turn) };
    return { x: it.x, y: it.y, rot: it.a };
  };
  PaperStage.prototype.hitItem = function (px, py) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; if (!it.hits || it.kind === 'still') continue;
      const p = this.itemPos(it), cx = p.x + Math.sin(p.rot) * (it.cy || 0), cy = p.y + Math.cos(p.rot) * (it.cy || 0);
      if (hyp(px - cx, py - cy) < it.r) return it;
    }
    return null;
  };
  PaperStage.prototype.stepItems = function (dt) {
    const pt = this.pointer;
    for (const it of this.items) {
      if (it.kind === 'still') continue;
      if (it.held) {
        const tgt = Math.atan2(pt.x - it.x, pt.y - it.y);
        if (it.kind === 'hang') { it.w += (Math.max(-1.3, Math.min(1.3, tgt)) - it.a) * 60 * dt; it.w *= 0.86; }
        else { it.w += (Math.max(-0.6, Math.min(0.6, -(pt.x - it.x) / 300)) - it.a) * 50 * dt; it.w *= 0.85; }
      } else if (it.kind === 'hang') {
        const g = 900 / Math.max(30, it.len);
        it.w += (-g * Math.sin(it.a) - it.c * it.w + (it.breeze ? Math.sin(this.t * 0.9 + it.x * 0.01) * it.breeze : 0)) * dt;
      } else {
        it.w += (-it.k * it.a - it.c * it.w) * dt;
      }
      it.a += it.w * dt;
      const moving = Math.abs(it.w) > 0.002 || Math.abs(it.a) > 0.002 || it.held || it.breeze;
      if (moving || it.wasMoving) it.layer.dirty = true;
      it.wasMoving = moving;
    }
  };
  PaperStage.prototype.drawItems = function (l) {
    const x = l.x;
    for (const it of l.items) {
      const p = this.itemPos(it);
      if (it.kind === 'hang' && it.thread !== false) Pp.thread(x, it.x, it.y, p.x, p.y, { w: it.threadW || 1, col: it.threadCol });
      if (it.draw) { it.draw(x, p, it); continue; }
      const s = it.spr; x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); x.restore();
    }
  };
  PaperStage.prototype.redraw = function (l) {
    const x = l.x; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, l.c.width, l.c.height);
    if (l.base) x.drawImage(l.base, 0, 0);
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); x.lineCap = 'round'; x.lineJoin = 'round';
    this.drawItems(l);
    if (l.name === (this.o.clothLayer || 'curtain')) this.drawCloths(x);
    if (this.o.drawLayer) this.o.drawLayer(this, l.name, x);
  };
  PaperStage.prototype.drawCloths = function (x) {
    const lamp = this.lamp();
    for (const cl of this.cloths) {
      const lx = (lamp.x - (cl.edge + cl.mid) / 2) / 600, ly = (lamp.y - this.H * 0.4) / 600;
      cl.draw(x, { light: [lx, ly, 0.9], color: cl.style.color || [184, 40, 48], trim: cl.style.trim, trimW: cl.style.trimW, rings: cl.style.rings, chunk: 3 });
    }
  };
  PaperStage.prototype.lamp = function () {
    const r = this.rect || (this.rect = this.cv.getBoundingClientRect()), L = CST.lamp;
    const lx = L.x - r.left, ly = L.y - r.top;
    return { x: lx, y: ly, z: this.o.lampZ || 720 };
  };
  PaperStage.prototype.render = function (dt) {
    this.rect = this.cv.getBoundingClientRect();
    const dirty = [];
    this.layers.forEach(l => {
      // when texture uploads are slow on this device, the always-moving layers drop to 30 fps (stop-motion style)
      if (l.every && !l.dirty && this.slowUpload && this.t < (l.nextT || 0)) return;
      if (l.every || l.dirty) { this.redraw(l); l.dirty = false; dirty.push(l); l.nextT = this.t + 1 / 30; }
    });
    const lamp = this.lamp(), d = this.dpr, o = this.o;
    if (this.gl) {
      const t0 = performance.now();
      dirty.forEach(l => {
        let r = null;
        if (l.rect) { const k = this.dpr, x0 = Math.max(0, Math.floor(l.rect.x * k)), y0 = Math.max(0, Math.floor(l.rect.y * k)); r = { x: x0, y: y0, w: Math.min(l.c.width - x0, Math.ceil(l.rect.w * k)), h: Math.min(l.c.height - y0, Math.ceil(l.rect.h * k)) }; }
        this.gl.upload(l.i, l.c, r);
      });
      const up = performance.now() - t0; this.upT = this.upT === undefined ? up : this.upT * 0.92 + up * 0.08;
      if (this.upT > 6) this.slowUpload = true; else if (this.upT < 2.5) this.slowUpload = false;
      this.gl.render({ light: { x: lamp.x * d, y: lamp.y * d, z: lamp.z * d, r: (o.lampR || 70) * d }, spot: (o.spot || Math.max(this.W, this.H) * 0.62) * d, scale: d, amb: o.amb, lightCol: o.lightCol, bg: o.bg, vig: o.vig });
    } else {
      const x = this.ctx2d; x.setTransform(1, 0, 0, 1, 0, 0);
      const bg = o.bg || [0.1, 0.08, 0.1]; x.fillStyle = 'rgb(' + bg.map(v => v * 255 | 0).join(',') + ')'; x.fillRect(0, 0, this.cv.width, this.cv.height);
      this.layers.forEach((l, i) => {
        if (i > 0 && l.shadow2d !== false) {
          const dz = l.z - (this.layers[i - 1].z || 0), sx = Math.max(-1, Math.min(1, (this.W / 2 - lamp.x) / this.W)) * dz * 0.25 * d, sy = Math.max(0.3, (this.H / 2 - lamp.y) / this.H + 0.6) * dz * 0.25 * d;
          x.save(); x.shadowColor = 'rgba(20,10,20,.4)'; x.shadowBlur = dz * 0.35 * d; x.shadowOffsetX = sx; x.shadowOffsetY = sy; x.drawImage(l.c, 0, 0); x.restore();
        } else x.drawImage(l.c, 0, 0);
      });
    }
  };
  PaperStage.prototype.frame = function (t) {
    if (!this.running) return;
    const dt = this.lastT ? Math.min(0.05, (t - this.lastT) / 1000) : 1 / 60; this.lastT = t; this.t += dt;
    // a frame-time governor: if the device struggles, render at a lower resolution
    this.ft = this.ft === undefined ? dt : this.ft * 0.95 + dt * 0.05; this.fn = (this.fn || 0) + 1;
    if (this.fn > 90 && this.ft > 0.026 && this.quality > 0.55) { this.quality *= 0.8; this.fn = 0; this.ft = 1 / 60; this.resize(true); }
    if (this.o.step) this.o.step(this, dt);
    this.stepItems(dt);
    const cl = this.L[this.o.clothLayer || 'curtain'];
    this.cloths.forEach(c => { if (c.step(dt)) cl.dirty = true; });
    this.render(dt);
    if (this.o.after) this.o.after(this, dt);
    requestAnimationFrame(this.frame);
  };
  PaperStage.prototype.start = function () { if (this.running || this.paused || !this.visible || doc.hidden) return; if (CST.reduced()) { this.still(); return; } this.running = true; this.lastT = 0; requestAnimationFrame(this.frame); };
  PaperStage.prototype.stop = function () { this.running = false; };
  PaperStage.prototype.still = function () { this.layers.forEach(l => { l.dirty = true; }); this.render(0); };

  /* ---------------- pointer: brush the scenery, poke the curtains, grab things ---------------- */
  PaperStage.prototype.bindPointer = function () {
    const cv = this.cv, S = this;
    const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    let last = null, lastT = 0, grab = null, curtainGrab = null;
    cv.addEventListener('pointermove', e => {
      const p = local(e), pt = S.pointer, now = e.timeStamp || performance.now();
      // per-event deltas for the light touches, and a real speed in px/s for the felt, whatever the mouse's polling rate
      const dtE = lastT ? Math.max(0.004, Math.min(0.1, (now - lastT) / 1000)) : 1 / 60; lastT = now;
      if (last) { pt.vx = (p.x - last.x); pt.vy = (p.y - last.y); pt.sx = Math.max(-4000, Math.min(4000, pt.vx / dtE)); pt.sy = Math.max(-4000, Math.min(4000, pt.vy / dtE)); }
      last = p; pt.x = p.x; pt.y = p.y; pt.inside = true;
      if (CST.reduced()) return;
      if (curtainGrab) { curtainGrab.cl.grabbed = { p: curtainGrab.p, x: p.x, y: p.y }; curtainGrab.cl.wake(); }
      else if (!grab && Math.abs(pt.vx) + Math.abs(pt.vy) > 0.5) {
        for (const it of S.items) { // brushing past a hanging piece gives it a push
          if (it.kind === 'still' || it.held) continue;
          const q = S.itemPos(it), cx = q.x + Math.sin(q.rot) * (it.cy || 0), cy = q.y + Math.cos(q.rot) * (it.cy || 0);
          if (hyp(p.x - cx, p.y - cy) < it.r) { it.w += pt.vx * (it.kind === 'hang' ? 0.022 : -0.03) * (it.brush || 1); it.layer.dirty = true; }
        }
        S.cloths.forEach(cl => { if (cl.contains(p.x, p.y)) cl.poke(p.x, p.y, pt.sx || 0, pt.sy || 0, 46, dtE); });
      }
      if (S.o.move) S.o.move(S, p, e);
      if (!S.running && !CST.reduced()) S.start();
    });
    cv.addEventListener('pointerleave', () => { S.pointer.inside = false; last = null; lastT = 0; if (S.o.leave) S.o.leave(S); });
    cv.addEventListener('pointerdown', e => {
      const p = local(e); last = p; lastT = e.timeStamp || performance.now(); S.pointer.x = p.x; S.pointer.y = p.y;
      if (S.o.down && S.o.down(S, p, e)) return; // the client (puppets) gets first refusal
      if (CST.reduced()) return;
      for (const cl of S.cloths) if (cl.contains(p.x, p.y)) { const q = cl.nearest(p.x, p.y, 60); if (q) { curtainGrab = { cl, p: q }; cl.grabbed = { p: q, x: p.x, y: p.y }; cv.setPointerCapture(e.pointerId); if (CST.sfx) CST.sfx('flap'); return; } }
      const it = S.hitItem(p.x, p.y);
      if (it) { grab = { it, x: p.x, y: p.y, t: performance.now(), moved: false }; it.held = true; cv.setPointerCapture(e.pointerId); }
    });
    const end = e => {
      if (curtainGrab) { curtainGrab.cl.grabbed = null; curtainGrab.cl.wake(); curtainGrab = null; }
      if (grab) {
        const g = grab; grab = null; g.it.held = false;
        const p = local(e), tap = hyp(p.x - g.x, p.y - g.y) < 6 && performance.now() - g.t < 400;
        if (tap) { g.it.w += (Math.random() < 0.5 ? -1 : 1) * (g.it.kind === 'hang' ? 2.4 : 3.2); if (g.it.onTap) g.it.onTap(g.it); }
        else if (CST.sfx) CST.sfx('flap');
        g.it.layer.dirty = true;
      }
      if (S.o.up) S.o.up(S, local(e), e);
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  };

  CST.paperStage = function (canvas, o) { return new PaperStage(canvas, o); };

  /* ---------------- shared scenery makers ---------------- */
  const Sc = CST.scenery = {};
  /* a range of hills cut from one sheet, spanning the stage */
  Sc.hills = function (x, W, base, amp, col, seed, step) {
    const r = Pp.rng(seed), pts = [[-30, base + 400]]; let xx = -30;
    while (xx < W + 60) { pts.push([xx, base - amp * (0.3 + r() * 0.7)]); xx += step * (0.6 + r() * 0.8); }
    pts.push([W + 60, base + 400]);
    const smooth = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; for (let k = 0; k < 6; k++) { const t = k / 6, e = (1 - Math.cos(t * Math.PI)) / 2; smooth.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * e]); } }
    smooth.push(pts[pts.length - 1]);
    Pp.piece(x, Pp.cut(smooth, { amp: 1.6, step: 9, seed: seed + 1 }), col, { grain: 0.5, edgeW: 1.2 });
    return smooth;
  };
  Sc.star = function (cx, cy, r, inner) { const pts = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * (inner || 0.45) : r; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } return pts; };
  Sc.cloud = function (x, cx, cy, s, seed) { // a cotton-wool cloud: soft overlapping tufts
    const r = Pp.rng(seed);
    x.save(); x.shadowColor = 'rgba(30,30,60,.28)'; x.shadowBlur = 4; x.shadowOffsetY = 2;
    for (let i = 0; i < 11; i++) { const a = r() * Math.PI * 2, d = r() * s * 0.55; x.fillStyle = i % 3 ? '#fbfaf6' : '#eeeeee'; x.beginPath(); x.ellipse(cx + Math.cos(a) * d * 1.6, cy + Math.sin(a) * d * 0.5, s * (0.32 + r() * 0.2), s * (0.26 + r() * 0.16), 0, 0, 7); x.fill(); }
    x.restore();
    x.save(); x.globalAlpha = 0.6; x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 0.6;
    for (let i = 0; i < 24; i++) { const a = r() * Math.PI * 2, d = r() * s * 0.9; x.beginPath(); x.moveTo(cx + Math.cos(a) * d * 1.4, cy + Math.sin(a) * d * 0.5); x.lineTo(cx + Math.cos(a) * d * 1.4 + (r() - 0.5) * 6, cy + Math.sin(a) * d * 0.5 + (r() - 0.5) * 4); x.stroke(); }
    x.restore();
  };
  Sc.pine = function (x, h, seed, col) { // a pine from three stacked paper triangles on a popsicle trunk, base at (0,0)
    Pp.stick(x, 0, 2, 0, -h * 0.4, Math.max(3, h * 0.09), '#9a6a3e');
    const c = col || '#3d8a4b';
    [[0.95, 0.55, 0], [0.78, 0.4, 1], [0.6, 0.26, 2]].forEach(([y, w, i]) => {
      const top = -h * (0.42 + i * 0.22) - h * 0.32, bot = -h * (y * 0.25 + 0.15 + i * 0.18);
      Pp.piece(x, Pp.cut([[-h * w * 0.5, bot], [0, top], [h * w * 0.5, bot]], { amp: 0.8, step: 5, seed: seed + i }), Pp.mix(c, '#2a5d34', i * 0.15), { grain: 0.6, shadow: { x: 1, y: 1.6, blur: 3, a: 0.3 } });
    });
  };
  Sc.pencil = function (x, x0, x1, y, w) { // a yellow pencil used as the curtain rod
    const h = w, L = x1 - x0;
    x.save(); x.translate(x0, y);
    x.fillStyle = '#f2b5b5'; x.beginPath(); if (x.roundRect) x.roundRect(-h * 1.4, -h / 2, h * 1.6, h, h * 0.3); else x.rect(-h * 1.4, -h / 2, h * 1.6, h); x.fill();
    x.fillStyle = '#c9cbd2'; x.fillRect(0, -h / 2, h * 0.9, h);
    x.fillStyle = '#f6c445'; x.fillRect(h * 0.9, -h / 2, L - h * 2.6, h);
    x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(h * 0.9, -h / 2 + h * 0.12, L - h * 2.6, h * 0.22);
    x.fillStyle = 'rgba(160,110,20,.35)'; x.fillRect(h * 0.9, h * 0.18, L - h * 2.6, h * 0.12);
    x.fillStyle = '#e9c99a'; x.beginPath(); x.moveTo(L - h * 1.7, -h / 2); x.lineTo(L, 0); x.lineTo(L - h * 1.7, h / 2); x.closePath(); x.fill();
    x.fillStyle = '#3a3532'; x.beginPath(); x.moveTo(L - h * 0.55, -h * 0.16); x.lineTo(L, 0); x.lineTo(L - h * 0.55, h * 0.16); x.closePath(); x.fill();
    x.restore();
  };
  Sc.bottlecap = function (x, cx, cy, r, col, seed) {
    const pts = []; for (let i = 0; i < 42; i++) { const a = i / 42 * Math.PI * 2, rr = r * (i % 2 ? 0.93 : 1.0); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.62]); }
    x.save(); x.shadowColor = 'rgba(30,15,5,.45)'; x.shadowBlur = 4; x.shadowOffsetY = 2; Pp.trace(x, pts); x.fillStyle = col; x.fill(); x.restore();
    x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.ellipse(cx - r * 0.2, cy - r * 0.18, r * 0.55, r * 0.22, -0.1, 0, 7); x.fill();
    void seed;
  };
  Sc.flame = function (x, cx, cy, h, seed) { // tissue paper flame
    const r = Pp.rng(seed);
    [['#f6c445', 1], ['#ee8a3a', 0.62]].forEach(([c, s], i) => {
      const hh = h * s, pts = [[cx - hh * 0.38, cy], [cx - hh * 0.3, cy - hh * 0.45], [cx - hh * 0.05 + (r() - 0.5) * hh * 0.2, cy - hh], [cx + hh * 0.18, cy - hh * 0.55], [cx + hh * 0.36, cy - hh * 0.3], [cx + hh * 0.34, cy]];
      x.save(); x.globalAlpha = 0.86; Pp.piece(x, Pp.cut(pts, { amp: hh * 0.03, step: hh * 0.15, seed: seed + i }), c, { grain: 0.3, edge: 0.5 }); x.restore();
    });
  };
})();
