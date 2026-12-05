/* Paper: the craft box. Hand-cut shapes, construction paper, crayon, marker, tape, brass fasteners, googly eyes
   and yarn. Everything drawn on a canvas in the theatre goes through these, so it all looks cut out at the
   same kitchen table. */
(function () {
  'use strict';
  const CST = window.CST, doc = document;
  const P = CST.paper = {};

  /* construction paper, card and crayon colours */
  P.C = {
    paper: '#fbf6ea', cream: '#f3e9d2', kraft: '#c49a6c', kraftLo: '#a07548', kraftHi: '#dcb78a', card: '#d9b98f',
    ink: '#2b2420', inkSoft: '#5d4f45', red: '#d8483e', redLo: '#a8302c', felt: '#b3262f', yellow: '#f6c445',
    orange: '#ee8a3a', pink: '#f2a0b8', green: '#5aa858', leaf: '#3d8a4b', moss: '#2f6b3f', sky: '#79b1e0',
    blue: '#3d6fbf', navy: '#283e7c', night: '#1d2453', dusk: '#3b3f86', lilac: '#9d82d1', plum: '#5c4a9a',
    brass: '#d8a640', gray: '#a9abb6', foil: '#c7ccd6', stick: '#e0b77c', thread: '#f6efe0'
  };

  /* ---------------- randomness ---------------- */
  P.rng = function (seed) {
    let a = (seed * 2654435761) >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  function h1(i, s) { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
  P.n1 = function (x, s) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (h1(i, s) * (1 - u) + h1(i + 1, s) * u) * 2 - 1; };

  /* ---------------- hand-cut outlines ----------------
     Points are walked edge by edge; every few pixels the scissors wander a little off the line, and now and then
     there is a tiny nick where the blade was re-positioned. */
  P.cut = function (pts, o) {
    o = o || {};
    const amp = o.amp === undefined ? 1 : o.amp, step = o.step || 7, seed = o.seed || 1, nick = o.nick === undefined ? 0.05 : o.nick;
    const r = P.rng(seed), out = [], n = pts.length, closed = o.closed !== false;
    let walked = 0;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L, k = Math.max(1, Math.round(L / step));
      for (let j = 0; j < k; j++) {
        const t = j / k, w = (walked + t * L) / 23;
        let off = P.n1(w, seed) * amp + (r() - 0.5) * amp * 0.35;
        if (j > 0 && r() < nick) off += (r() < 0.5 ? -1 : 1) * amp * 1.4;
        out.push([a[0] + dx * t + nx * off, a[1] + dy * t + ny * off]);
      }
      walked += L;
    }
    if (!closed) out.push(pts[n - 1].slice());
    return out;
  };
  P.rect = (x, y, w, h, o) => P.cut([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o);
  P.oval = function (cx, cy, rx, ry, o) {
    o = o || {};
    const n = Math.max(10, Math.round((Math.PI * (rx + ry)) / (o.step || 5))), seed = o.seed || 1, amp = o.amp === undefined ? 0.8 : o.amp, pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, w = P.n1(i / n * 7.3, seed) * amp + P.n1(i / n * 23, seed + 3) * amp * 0.3;
      pts.push([cx + Math.cos(a) * (rx + w), cy + Math.sin(a) * (ry + w)]);
    }
    return pts;
  };
  /* a limb: a strip with rounded ends from (0,0) to (len,0), half-width r0 at the start and r1 at the end */
  P.capsule = function (len, r0, r1, o) {
    o = o || {}; const seed = o.seed || 1, amp = o.amp === undefined ? 0.6 : o.amp, pts = [], n = 9;
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 - i / n * Math.PI; pts.push([Math.cos(a) * r0, Math.sin(a) * r0]); }
    for (let i = 0; i <= n; i++) { const a = Math.PI / 2 - i / n * Math.PI; pts.push([len + Math.cos(a) * r1, Math.sin(a) * r1]); }
    return P.cut(pts, { amp, step: o.step || 5, seed, nick: 0.03 });
  };
  P.trace = function (x, pts, close) {
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]);
    if (close !== false) x.closePath();
  };

  /* ---------------- textures made at runtime ---------------- */
  P.canvas = function (w, h) { const c = doc.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  let grainC = null;
  function grainCanvas() {
    if (grainC) return grainC;
    const n = 160, c = P.canvas(n, n), x = c.getContext('2d'), r = P.rng(7);
    for (let i = 0; i < 140; i++) { // fibres
      const px = r() * n, py = r() * n, a = r() * Math.PI, L = 4 + r() * 12, light = r() < 0.55;
      x.strokeStyle = light ? 'rgba(255,255,255,' + (0.12 + r() * 0.16) + ')' : 'rgba(60,40,20,' + (0.06 + r() * 0.08) + ')';
      x.lineWidth = 0.6 + r() * 0.5;
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
        x.beginPath(); x.moveTo(px + ox - Math.cos(a) * L / 2, py + oy - Math.sin(a) * L / 2);
        x.quadraticCurveTo(px + ox + (r() - 0.5) * 3, py + oy + (r() - 0.5) * 3, px + ox + Math.cos(a) * L / 2, py + oy + Math.sin(a) * L / 2); x.stroke();
      }
    }
    for (let i = 0; i < 220; i++) { x.fillStyle = 'rgba(70,45,25,' + (0.05 + r() * 0.12) + ')'; x.fillRect(r() * n, r() * n, 0.6 + r(), 0.6 + r()); }
    return (grainC = c);
  }
  /* patterns are pinned to device pixels, whatever the current transform, so grain never gets blown up */
  P.sc = function (x) { if (!x.getTransform) return 1; const m = x.getTransform(); return Math.hypot(m.a, m.b) || 1; };
  function devicePattern(x, c) { const pat = x.createPattern(c, 'repeat'); if (pat.setTransform && x.getTransform) { try { pat.setTransform(x.getTransform().inverse()); } catch (e) {} } return pat; }
  P.grain = function (x) { return devicePattern(x, grainCanvas()); };
  const crayonCache = {};
  /* crayon wax: the colour with little holes where the paper's tooth shows through */
  P.crayonPattern = function (x, col) {
    if (crayonCache[col]) return devicePattern(x, crayonCache[col]);
    const n = 48, c = P.canvas(n, n), g = c.getContext('2d'), r = P.rng(col.length * 31 + col.charCodeAt(1));
    g.fillStyle = col; g.fillRect(0, 0, n, n);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(0,0,0,' + (0.25 + r() * 0.65) + ')'; g.fillRect(r() * n, r() * n, 0.7 + r() * 1.4, 0.5 + r() * 0.8); }
    crayonCache[col] = c;
    return devicePattern(x, c);
  };

  /* ---------------- paper pieces ---------------- */
  /* fill a cut shape with construction paper. o.grain (0..1), o.edge (paper core showing at the cut),
     o.shadow {x, y, blur, a} for pieces glued onto pieces */
  P.piece = function (x, pts, fill, o) {
    o = o || {};
    x.save();
    P.trace(x, pts);
    if (o.shadow) { const s = o.shadow; x.shadowColor = 'rgba(48,26,10,' + (s.a || 0.35) + ')'; x.shadowBlur = s.blur || 3; x.shadowOffsetX = s.x || 1; x.shadowOffsetY = s.y || 2; }
    x.fillStyle = fill; x.fill();
    x.shadowColor = 'transparent';
    if (o.grain !== 0) { x.globalAlpha = o.grain || 0.8; x.fillStyle = P.grain(x); x.fill(); x.globalAlpha = 1; }
    if (o.edge !== 0) { x.lineJoin = 'round'; x.lineWidth = (o.edgeW || 1) / P.sc(x); x.strokeStyle = 'rgba(255,252,240,' + (o.edge || 0.38) + ')'; x.stroke(); }
    x.restore();
  };

  /* ---------------- drawing tools ---------------- */
  P.crayon = function (x, pts, col, w, o) {
    o = o || {};
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = P.crayonPattern(x, col); x.globalAlpha = o.alpha || 0.95;
    const r = P.rng(o.seed || 3);
    for (let pass = 0; pass < (o.passes || 2); pass++) {
      x.lineWidth = w * (pass ? 0.7 : 1);
      x.beginPath();
      pts.forEach((p, i) => { const jx = (r() - 0.5) * w * 0.35, jy = (r() - 0.5) * w * 0.35; i ? x.lineTo(p[0] + jx, p[1] + jy) : x.moveTo(p[0] + jx, p[1] + jy); });
      x.stroke();
    }
    x.restore();
  };
  P.marker = function (x, pts, col, w, close) {
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = col; x.lineWidth = w;
    P.trace(x, pts, !!close); x.stroke(); x.restore();
  };
  /* scribbled crayon fill: cheeks, shading, colouring-in */
  P.scribble = function (x, cx, cy, rx, ry, col, o) {
    o = o || {}; const r = P.rng(o.seed || 5), pts = [], n = o.n || 9;
    for (let i = 0; i <= n; i++) { const t = i / n, yy = cy - ry + t * ry * 2, half = rx * Math.sqrt(Math.max(0, 1 - Math.pow((yy - cy) / ry, 2))); pts.push([cx + (i % 2 ? half : -half) + (r() - 0.5) * rx * 0.3, yy]); }
    P.crayon(x, pts, col, o.w || Math.max(1, ry * 0.45), { alpha: o.alpha || 0.7, passes: 1, seed: o.seed });
  };
  /* a brass split-pin, the joint of every puppet */
  P.fastener = function (x, cx, cy, r) {
    const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#fff0b8'); g.addColorStop(0.45, '#e1b04e'); g.addColorStop(1, '#8d6321');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.strokeStyle = 'rgba(70,45,10,.55)'; x.lineWidth = Math.max(0.6, r * 0.18); x.stroke();
    x.strokeStyle = 'rgba(70,45,10,.45)'; x.lineWidth = Math.max(0.5, r * 0.16);
    x.beginPath(); x.moveTo(cx - r * 0.42, cy + r * 0.1); x.lineTo(cx + r * 0.42, cy - r * 0.1); x.stroke();
  };
  /* sticky tape: translucent, with torn ends */
  P.tape = function (x, cx, cy, w, h, rot, seed) {
    const r = P.rng(seed || 9), pts = [];
    const ends = side => { const out = []; for (let i = 0; i <= 5; i++) out.push([side * w / 2 + (r() - 0.5) * h * 0.35, -h / 2 + i / 5 * h]); return side > 0 ? out : out.reverse(); };
    pts.push(...ends(1)); pts.push(...ends(-1));
    x.save(); x.translate(cx, cy); x.rotate(rot || 0);
    P.trace(x, pts); x.fillStyle = 'rgba(250,246,226,.62)'; x.fill();
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 0.8; x.stroke();
    x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(-w / 2 + h * 0.3, -h * 0.32, w - h * 0.6, h * 0.16);
    x.restore();
  };
  /* a popsicle stick */
  P.stick = function (x, x1, y1, x2, y2, w, col) {
    const L = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1);
    x.save(); x.translate(x1, y1); x.rotate(a);
    x.fillStyle = col || P.C.stick; x.beginPath();
    if (x.roundRect) x.roundRect(0, -w / 2, L, w, w / 2); else x.rect(0, -w / 2, L, w);
    x.fill(); x.strokeStyle = 'rgba(120,80,40,.45)'; x.lineWidth = Math.max(0.6, w * 0.08); x.stroke();
    x.strokeStyle = 'rgba(150,100,50,.25)'; x.lineWidth = Math.max(0.5, w * 0.06);
    for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(w * 0.6, -w / 2 + i * w / 3); x.lineTo(L - w * 0.6, -w / 2 + i * w / 3 + (i - 1.5) * w * 0.12); x.stroke(); }
    x.restore();
  };
  /* thread or yarn between two points; sags when it is slack, vibrates when plucked */
  P.thread = function (x, x1, y1, x2, y2, o) {
    o = o || {};
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, L = Math.hypot(x2 - x1, y2 - y1) || 1;
    let cx = mx, cy = my + (o.sag || 0);
    if (o.wiggle) { cx += (-(y2 - y1) / L) * o.wiggle; cy += ((x2 - x1) / L) * o.wiggle; }
    x.save(); x.lineCap = 'round';
    x.strokeStyle = o.shade || 'rgba(60,40,25,.18)'; x.lineWidth = (o.w || 1) * 2.1;
    x.beginPath(); x.moveTo(x1, y1); x.quadraticCurveTo(cx, cy, x2, y2); x.stroke();
    x.strokeStyle = o.col || P.C.thread; x.lineWidth = o.w || 1;
    x.beginPath(); x.moveTo(x1, y1); x.quadraticCurveTo(cx, cy, x2, y2); x.stroke();
    x.restore();
  };

  /* ---------------- googly eyes ----------------
     A plastic dome with a loose black pupil inside. The pupil is a little ball that feels gravity and the eye's
     own acceleration, so it rattles whenever the puppet moves and settles at the bottom when it is still. */
  P.googly = function (x, cx, cy, R, ox, oy, o) {
    o = o || {};
    const pr = R * (o.pupil || 0.56);
    x.save();
    x.fillStyle = 'rgba(40,25,15,.28)'; x.beginPath(); x.arc(cx + R * 0.12, cy + R * 0.18, R * 1.02, 0, 7); x.fill();
    x.fillStyle = '#fffdf8'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
    x.strokeStyle = 'rgba(40,30,25,.55)'; x.lineWidth = Math.max(0.7, R * 0.11); x.stroke();
    if (o.blink) { x.fillStyle = o.lid || '#e9b894'; x.beginPath(); x.arc(cx, cy, R * 0.98, Math.PI, 0); x.lineTo(cx + R, cy + R * 0.12); x.lineTo(cx - R, cy + R * 0.12); x.fill(); }
    else { x.fillStyle = '#1d1a18'; x.beginPath(); x.arc(cx + ox, cy + oy, pr, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(cx - R * 0.38, cy - R * 0.42, R * 0.26, R * 0.16, -0.6, 0, 7); x.fill();
    x.restore();
  };
  function Googly(R, pupil) { this.R = R; this.free = R * (1 - (pupil || 0.56)); this.ox = 0; this.oy = this.free; this.vx = 0; this.vy = 0; this.ex = null; }
  /* ex, ey: the eye's centre this frame; g: gravity in px/s^2 */
  Googly.prototype.step = function (ex, ey, dt, g) {
    if (this.ex === null || dt <= 0) { this.ex = ex; this.ey = ey; this.evx = 0; this.evy = 0; return; }
    const vx = (ex - this.ex) / dt, vy = (ey - this.ey) / dt;
    let ax = (vx - this.evx) / dt, ay = (vy - this.evy) / dt;
    const am = Math.hypot(ax, ay), cap = 9000; if (am > cap) { ax *= cap / am; ay *= cap / am; }
    this.ex = ex; this.ey = ey; this.evx = vx; this.evy = vy;
    const n = 3, h = dt / n;
    for (let i = 0; i < n; i++) {
      this.vx += (-ax - this.vx * 2.2) * h; this.vy += (g - ay - this.vy * 2.2) * h;
      this.ox += this.vx * h; this.oy += this.vy * h;
      const d = Math.hypot(this.ox, this.oy);
      if (d > this.free) {
        const nx = this.ox / d, ny = this.oy / d; this.ox = nx * this.free; this.oy = ny * this.free;
        const vn = this.vx * nx + this.vy * ny;
        if (vn > 0) { this.vx -= (1.38) * vn * nx; this.vy -= (1.38) * vn * ny; this.vx *= 0.93; this.vy *= 0.93; }
      }
    }
  };
  Googly.prototype.kick = function (ix, iy) { this.vx += ix; this.vy += iy; };
  P.Googly = Googly;

  /* ---------------- sprites: draw once, stamp many times ---------------- */
  P.sprite = function (w, h, draw) { const c = P.canvas(w, h); draw(c.getContext('2d'), c); return c; };
  /* a soft shadow made from a sprite's silhouette (works without canvas filters) */
  P.shadowOf = function (sprite, blur, a) {
    const b = Math.ceil(blur * 1.5), c = P.canvas(sprite.width + b * 2, sprite.height + b * 2), x = c.getContext('2d');
    x.shadowColor = 'rgba(40,20,8,' + (a || 0.45) + ')'; x.shadowBlur = blur; x.shadowOffsetX = 4000;
    x.drawImage(sprite, b - 4000, b);
    c.pad = b; return c;
  };
  /* draw a sprite so its local point (ax, ay) lands on (px, py), rotated by rot, scaled by sx in x */
  P.stamp = function (x, spr, px, py, ax, ay, rot, sx) {
    x.save(); x.translate(px, py); if (rot) x.rotate(rot); if (sx !== undefined && sx !== 1) x.scale(sx, 1);
    x.drawImage(spr, -ax, -ay); x.restore();
  };

  /* ---------- Cut-out letters: each letter is a scrap of construction paper ---------- */
  const CUT = { light: ['#d8483e', '#3d6fbf', '#3d8a4b', '#5c4a9a', '#a8302c', '#1f6f78', '#b4561c'], dark: ['#f6c445', '#f2a0b8', '#fbf6ea', '#8fc0ea', '#a6d99a', '#f3a868'] };
  CST.cutLetters = function (root) {
    CST.$$('[data-cut]', root).forEach((el, k) => {
      if (el.dataset.cutDone) return; el.dataset.cutDone = '1';
      const text = el.textContent.trim(), pal = CUT[el.dataset.cut] || CUT.light, r = P.rng(31 + k * 17 + text.length * 7);
      el.textContent = '';
      const sr = CST.el('span', { class: 'sr-only' }); sr.textContent = text;
      const vis = CST.el('span', { class: 'cut', 'aria-hidden': 'true' });
      let last = -1;
      text.split(/(\s+)/).forEach(chunk => {
        if (!chunk) return;
        if (/^\s+$/.test(chunk)) { vis.appendChild(doc.createTextNode(' ')); return; }
        chunk.split(/(?<=-)/).forEach((word, wi) => {
        if (wi) vis.appendChild(doc.createTextNode('\u200b')); // a hyphenated name may wrap after its hyphen
        const w = CST.el('span', { class: 'cut__w' });
        for (const ch of word) {
          let ci; do { ci = Math.floor(r() * pal.length); } while (ci === last && pal.length > 1); last = ci;
          const l = CST.el('span', { class: 'cut__l' }); l.textContent = ch;
          l.style.setProperty('--c', pal[ci]); l.style.setProperty('--r', ((r() - 0.5) * 11).toFixed(1) + 'deg'); l.style.setProperty('--y', ((r() - 0.5) * 0.09).toFixed(3) + 'em');
          w.appendChild(l);
        }
        vis.appendChild(w);
        });
      });
      el.append(sr, vis);
    });
  };
    // brush a letter and it hops; click a heading and the whole word does a wave
  doc.addEventListener('pointerover', e => {
    const l = e.target.closest && e.target.closest('.cut__l'); if (!l || CST.reduced() || l.classList.contains('is-hop')) return;
    l.classList.add('is-hop'); setTimeout(() => l.classList.remove('is-hop'), 160);
  });
  doc.addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('.cut'); if (!c || CST.reduced()) return;
    CST.$$('.cut__l', c).forEach((l, i) => setTimeout(() => { l.classList.add('is-hop'); setTimeout(() => l.classList.remove('is-hop'), 170); }, i * 35));
    CST.sfx('pluck');
  });

  /* little helpers */
  P.lerp = (a, b, t) => a + (b - a) * t;
  P.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  P.mix = function (c1, c2, t) {
    const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
    const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t), g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t), bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  };
})();
