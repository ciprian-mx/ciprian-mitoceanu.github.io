/* Physics for the handmade theatre:
   Cloth    3D Verlet cloth (the felt curtains: pleats, tie-backs, poke and pull)
   Rope     2D Verlet rope (the bunting garland and anything else on a string)
   Flutter  falling paper with plate aerodynamics (confetti and petals flutter, glide and tumble)
   lamp     one light for the whole page; it follows the pointer and every paper piece casts a shadow away from it
   toys     springs and pendulums for DOM pieces: hover, brush, drag, fling, swing, wobble */
(function () {
  'use strict';
  const CST = window.CST, doc = document, win = window;
  const Ph = CST.phys = {};
  const hyp = Math.hypot;

  /* ======================= Cloth ======================= */
  /* A felt curtain hung from a rod. Top-row points are pinned to rings that slide along the rod; when the curtain is
     gathered the rings bunch up and alternate front and back, so the fabric folds like an accordion.
     It runs on a fixed 120 Hz clock, so it behaves the same at 30 or 144 fps. Felt is heavy and stiff: motion is damped
     hard and capped, the pleats run down the whole curtain, and once it has settled it remembers that drape and springs
     back to it after a poke or a tug instead of crumpling into a new shape. */
  function Cloth(o) {
    this.nx = o.cols || 14; this.ny = o.rows || 18; this.side = o.side || -1;
    this.edge = o.edge; this.mid = o.mid; this.top = o.top; this.len = o.length; this.gather = o.gather || 0.2;
    this.tieY = o.tieY === undefined ? 0.64 : o.tieY; this.slackX = o.slack || 1.1; this.floor = o.floor || 0;
    this.open = o.open || 0; this.g = o.g || 1400; this.wind = 0; this.awake = 2; this.grabbed = null;
    this.h = 1 / 120; this.acc = 0; this.iters = o.iters || 6;
    this.damp = o.damp || 0.972;                            // per tick: a swing dies out in about a second
    this.memK = o.memory === undefined ? 0.006 : o.memory;  // how firmly it springs back to its drape (per solver pass)
    this.pleatK = o.pleat === undefined ? 0.03 : o.pleat;   // how firmly each pleat keeps to its side of the fold
    this.vmax = o.vmax || 7;                                // px per tick (840 px/s): no part of it ever moves faster
    this.reach = o.reach || 64;                             // how far a tug can pull the felt
    this.pokeK = o.poke || 1.6;                             // brushing carries the felt along at this share of the hand's speed
    this.dentMax = o.dent || 5;                             // px per tick: how fast a brush can push the felt back
    this.mem = null; this.quiet = 0; this.ga = null;
    this.build();
  }
  Cloth.prototype.build = function () {
    const nx = this.nx, ny = this.ny, W = Math.abs(this.mid - this.edge), dx = W / (nx - 1) * this.slackX, dy = this.len / (ny - 1);
    this.dx = dx; this.dy = dy; this.pts = []; this.cons = [];
    const depth = this.depth();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = this.ringX(i), y = this.top + j * dy, z = this.pleat(i, depth);
      this.pts.push({ x, y, z, px: x, py: y, pz: z, inv: j === 0 ? 0 : 1 });
    }
    const id = (i, j) => j * nx + i, C = this.cons, P = this.pts;
    // k: stiffness against stretching, kc: against squashing (0 = the fabric just buckles)
    const add = (a, b, len, k, kc) => C.push({ a: P[a], b: P[b], len, k, kc });
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (i < nx - 1) add(id(i, j), id(i + 1, j), dx, 1, 0.7);
      if (j < ny - 1) add(id(i, j), id(i, j + 1), dy, 1, 1);
      if (i < nx - 1 && j < ny - 1) { add(id(i, j), id(i + 1, j + 1), hyp(dx, dy), 0.35, 0.35); add(id(i + 1, j), id(i, j + 1), hyp(dx, dy), 0.35, 0.35); }
      if (i < nx - 2) add(id(i, j), id(i + 2, j), dx * 2, 0.12, 0);
      if (j < ny - 2) add(id(i, j), id(i, j + 2), dy * 2, 0.5, 0.5);
    }
    this.tieRow = Math.round((ny - 1) * this.tieY);
    this.settle(this.open > 0.05 ? 1 : 0.5);
  };
  /* where ring i sits on the rod for the current openness, and how deep the accordion folds are */
  Cloth.prototype.ringX = function (i) {
    const W = this.mid - this.edge, span = W * (1 - this.open * (1 - this.gather));
    return this.edge + span * (i / (this.nx - 1));
  };
  Cloth.prototype.depth = function () { const span = Math.abs(this.ringX(1) - this.ringX(0)); return Math.sqrt(Math.max(0, this.dx * this.dx - span * span)) * 0.5; };
  Cloth.prototype.pleat = function (i, depth) { return (i % 2 ? 1 : -1) * depth; };
  Cloth.prototype.setOpen = function (v) {
    v = Math.max(0, Math.min(1, v));
    if (v !== this.open) { this.open = v; this.mem = null; } // a new drape: forget the old one until it settles again
    this.awake = 2; this.quiet = 0;
  };
  Cloth.prototype.wake = function () { this.awake = 2; this.quiet = 0; };
  Cloth.prototype.offRest = function () { let m = 0; const M = this.mem; this.pts.forEach((p, i) => { m = Math.max(m, Math.abs(p.x - M[i][0]) + Math.abs(p.y - M[i][1]) + Math.abs(p.z - M[i][2])); }); return m; };
  Cloth.prototype.remember = function () { this.mem = this.pts.map(p => [p.x, p.y, p.z]); this.memOpen = this.open; };
  // hang it before anyone sees it (fewer solver passes: this runs on load and after a resize)
  Cloth.prototype.settle = function (sec) { const I = this.iters; this.iters = Math.min(I, 4); for (let i = 0, n = Math.round(sec / this.h); i < n; i++) this.tick(); this.iters = I; this.remember(); this.awake = 0; this.quiet = 0; this.acc = 0; };
  Cloth.prototype.step = function (dt) {
    if (this.awake <= 0 && !this.grabbed) return false;
    // fixed ticks; after a very long frame it runs in slow motion for a moment instead of jumping
    this.acc = Math.min(this.acc + Math.min(dt, 0.05), 0.05);
    let n = 0;
    while (this.acc >= this.h && n < 6) { this.acc -= this.h; this.tick(); n++; }
    return n > 0;
  };
  Cloth.prototype.tick = function () {
    const P = this.pts, nx = this.nx, g = this.g * this.h * this.h, damp = this.damp, vmax = this.vmax;
    const depth = this.depth();
    for (let i = 0; i < nx; i++) { const p = P[i]; p.x = p.px = this.ringX(i); p.y = p.py = this.top; p.z = p.pz = this.pleat(i, depth); }
    const gp = this.grabbed, held = gp ? gp.p : null, mem = this.mem, w = this.wind, t = (this.t = (this.t || 0) + this.h);
    if (gp) this.touchT = t;
    // soft while a hand is on it; a moment after the hand leaves, the felt eases firmly back into its creases
    const away = t - (this.touchT === undefined ? -9 : this.touchT), hv = Math.max(0, Math.min(1, (away - 0.3) / 0.9)), mk = this.memK + hv * hv * (3 - 2 * hv) * 0.035;
    let peak = 0;
    for (let k = nx; k < P.length; k++) {
      const p = P[k];
      let vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp, vz = (p.z - p.pz) * damp;
      const s = vx * vx + vy * vy + vz * vz;
      if (s > vmax * vmax) { const f = vmax / Math.sqrt(s); vx *= f; vy *= f; vz *= f; }
      if (s > peak) peak = s;
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.x += vx; p.y += vy + g; p.z += vz;
      if (w) p.z += Math.sin(t * 1.3 + k * 0.7) * w * 0.02;
    }
    // the accordion runs down the whole curtain: every point leans to its column's side of the fold, as deep as the
    // fabric beside it is squeezed, so a pleat can be dented but never flips inside out
    const dx2 = this.dx * this.dx;
    for (let k = nx; k < P.length; k++) {
      const p = P[k], i = k % nx, q = P[i < nx - 1 ? k + 1 : k - 1], sx = p.x - q.x, sy = p.y - q.y;
      const zt = this.pleat(i, Math.sqrt(Math.max(0, dx2 - sx * sx - sy * sy)) * 0.5);
      p.z += (zt - p.z) * this.pleatK;
    }
    // the tie-back only gathers fabric that is already drawn aside: its pull fades in as the curtain opens, so the
    // tie row eases from where it hangs to the hourglass instead of being yanked across the stage
    const sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
    const tieA = sm((this.open - 0.1) / 0.8), tieK = 0.22 * sm(this.open / 0.3), tie = tieK > 0;
    const sg = Math.sign(this.mid - this.edge);
    let gx = 0, gy = 0;
    if (gp) { // you can tug the felt, but it only gives so far
      if (!this.ga || this.ga.p !== held) this.ga = { p: held, x: held.x, y: held.y };
      const ox = gp.x - this.ga.x, oy = gp.y - this.ga.y, d = hyp(ox, oy), r = this.reach, f = d > 0.01 ? r * Math.tanh(d / r) / d : 0;
      gx = this.ga.x + ox * f; gy = this.ga.y + oy * f;
    } else this.ga = null;
    const lim = Math.abs(this.ringX(nx - 1) - this.edge) * 1.9 + 8 + (1 - tieA) * Math.abs(this.mid - this.edge), tieStart = (this.tieRow + 1) * nx;
    for (let it = 0; it < this.iters; it++) {
      for (const c of this.cons) {
        const a = c.a, b = c.b, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
        const k = d < c.len ? c.kc : c.k; if (!k) continue;
        const s = (d - c.len) / d * k / ((a.inv + b.inv) || 1);
        if (a.inv) { a.x += dx * s * a.inv; a.y += dy * s * a.inv; a.z += dz * s * a.inv; }
        if (b.inv) { b.x -= dx * s * b.inv; b.y -= dy * s * b.inv; b.z -= dz * s * b.inv; }
      }
      if (tie) { // the tie-back gathers one row towards the edge, giving the draped hourglass
        const j = this.tieRow;
        for (let i = 0; i < nx; i++) { const p = P[j * nx + i], tx = this.edge + (this.ringX(i) - this.edge) * (1 - 0.4 * tieA); p.x += (tx - p.x) * tieK; }
      }
      if (gp) { held.x += (gx - held.x) * 0.35; held.y += (gy - held.y) * 0.35; }
      else if (tie) { // below the tie-back the fabric falls in folds and does not fan back out across the stage
        for (let k = tieStart; k < P.length; k++) { const p = P[k], d = (p.x - this.edge) * sg; if (d > lim) p.x -= (d - lim) * sg * 0.5; }
      }
      if (mem) for (let k = nx; k < P.length; k++) { // the remembered drape is solved with the other constraints, so a dent
        const p = P[k]; if (p === held) continue;      // or a flipped pleat always finds its way back
        const m = mem[k]; p.x += (m[0] - p.x) * mk; p.y += (m[1] - p.y) * mk; p.z += (m[2] - p.z) * mk;
      }
      if (this.floor) for (let k = nx; k < P.length; k++) { const p = P[k]; if (p.y > this.floor) { p.y = this.floor; p.px = p.x - (p.x - p.px) * 0.5; } }
    }
    // nap once nothing has moved for a moment; the first time it settles into a new drape, it memorises it
    if (peak < 0.0025 && !gp) {
      this.quiet += this.h;
      if (this.quiet > 0.5 && !(mem && this.offRest() > 1.5)) { this.awake = 0; if (!this.mem || this.memOpen !== this.open) this.remember(); }
    }
    else { this.quiet = 0; this.awake = 2; }
  };
  /* brushing the fabric: the hand's speed (px/s) nudges the felt along and dents it back a little. It changes the
     felt's velocity towards a share of the hand's, capped, so even a fast flick only sways the curtain. dtE is the
     time since the last pointer event, so the push per second is the same at any polling rate */
  Cloth.prototype.poke = function (x, y, vx, vy, r, dtE) {
    const h = this.h, sp = hyp(vx, vy), cap = sp > 1200 ? 1200 / sp : 1, K = this.pokeK, tx = vx * cap * K * h, ty = vy * cap * K * 0.5 * h, tz = Math.min(this.dentMax, sp * h * 0.3);
    const grip = 1 - Math.exp(-28 * Math.min(0.1, dtE || 1 / 60)); // same push per second however often the pointer reports
    r = Math.max(r, this.dx * 1.8); // a hand-sized patch of felt, whatever the curtain's size
    let hit = false;
    for (let k = this.nx; k < this.pts.length; k++) {
      const p = this.pts[k], d = hyp(p.x - x, p.y - y);
      if (d < r) {
        const f = (1 - d / r) * (1 - d / r) * grip;
        p.px -= (tx - (p.x - p.px)) * f; p.py -= (ty - (p.y - p.py)) * f; p.pz -= (tz - (p.z - p.pz)) * f;
        hit = true;
      }
    }
    if (hit) { this.wake(); this.touchT = this.t || 0; }
    return hit;
  };
  Cloth.prototype.nearest = function (x, y, r) {
    let best = null, bd = r;
    for (let k = this.nx; k < this.pts.length; k++) { const p = this.pts[k], d = hyp(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  Cloth.prototype.contains = function (x, y) { // rough: inside the hull of the curtain's columns
    const nx = this.nx, P = this.pts, rows = this.ny;
    const yi = Math.max(0, Math.min(rows - 1, Math.round((y - this.top) / this.dy)));
    if (y < this.top || y > P[(rows - 1) * nx].y + 6) return false;
    let x0 = Infinity, x1 = -Infinity;
    for (let i = 0; i < nx; i++) { const px = P[yi * nx + i].x; x0 = Math.min(x0, px); x1 = Math.max(x1, px); }
    return x >= x0 - 4 && x <= x1 + 4;
  };
  /* draw the curtain as shaded vertical strips: each strip's colour comes from the fabric normal, so the folds read */
  Cloth.prototype.draw = function (x, o) {
    const P = this.pts, nx = this.nx, ny = this.ny, L = o.light || [0.3, -0.5, 0.8], base = o.color || [179, 38, 47];
    const ll = hyp(L[0], L[1], L[2]); const lx = L[0] / ll, ly = L[1] / ll, lz = L[2] / ll;
    const shade = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const p = P[j * nx + i], a = P[j * nx + Math.min(nx - 1, i + 1)], b = P[j * nx + Math.max(0, i - 1)], c = P[Math.min(ny - 1, j + 1) * nx + i], d = P[Math.max(0, j - 1) * nx + i];
      const ux = a.x - b.x, uy = a.y - b.y, uz = a.z - b.z, vx = c.x - d.x, vy = c.y - d.y, vz = c.z - d.z;
      let nX = uy * vz - uz * vy, nY = uz * vx - ux * vz, nZ = ux * vy - uy * vx; const nl = hyp(nX, nY, nZ) || 1; nX /= nl; nY /= nl; nZ /= nl;
      if (nZ < 0) { nX = -nX; nY = -nY; nZ = -nZ; }
      shade[j * nx + i] = Math.max(0, nX * lx + nY * ly + nZ * lz);
    }
    const rgb = s => { const k = 0.4 + s * 0.78; return 'rgb(' + (Math.min(255, base[0] * k) | 0) + ',' + (Math.min(255, base[1] * k) | 0) + ',' + (Math.min(255, base[2] * k) | 0) + ')'; };
    // silhouette first, so anti-aliased seams between strips show fabric and not the stage behind
    x.beginPath(); x.moveTo(P[0].x, P[0].y);
    for (let i = 1; i < nx; i++) x.lineTo(P[i].x, P[i].y);
    for (let j = 1; j < ny; j++) x.lineTo(P[j * nx + nx - 1].x, P[j * nx + nx - 1].y);
    for (let i = nx - 2; i >= 0; i--) x.lineTo(P[(ny - 1) * nx + i].x, P[(ny - 1) * nx + i].y);
    for (let j = ny - 2; j > 0; j--) x.lineTo(P[j * nx].x, P[j * nx].y);
    x.closePath(); x.fillStyle = rgb(0.45); x.fill();
    const chunk = o.chunk || 3;
    for (let i = 0; i < nx - 1; i++) {
      for (let j0 = 0; j0 < ny - 1; j0 += chunk) {
        const j1 = Math.min(ny - 1, j0 + chunk);
        x.beginPath();
        for (let j = j0; j <= j1; j++) { const p = P[j * nx + i]; j === j0 ? x.moveTo(p.x, p.y) : x.lineTo(p.x, p.y); }
        for (let j = j1; j >= j0; j--) { const p = P[j * nx + i + 1]; x.lineTo(p.x, p.y); }
        x.closePath();
        const jm = Math.round((j0 + j1) / 2), a = P[jm * nx + i], b = P[jm * nx + i + 1];
        let sa = 0, sb = 0; for (let j = j0; j <= j1; j++) { sa += shade[j * nx + i]; sb += shade[j * nx + i + 1]; }
        sa /= (j1 - j0 + 1); sb /= (j1 - j0 + 1);
        const gr = x.createLinearGradient(a.x, a.y, b.x + 0.01, b.y);
        gr.addColorStop(0, rgb(sa)); gr.addColorStop(1, rgb(sb));
        x.fillStyle = gr; x.fill();
      }
    }
    // a yarn trim along the hem and brass rings on the rod
    if (o.trim) {
      x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = o.trim; x.lineWidth = o.trimW || 3;
      x.beginPath(); for (let i = 0; i < nx; i++) { const p = P[(ny - 1) * nx + i]; i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y); } x.stroke(); x.restore();
    }
    if (o.rings) for (let i = 0; i < nx; i += 1) CST.paper.fastener(x, P[i].x, P[i].y, o.rings);
  };
  Ph.Cloth = Cloth;

  /* ======================= Rope ======================= */
  function Rope(o) {
    this.n = o.segments || 20; this.pts = []; this.g = o.g || 900; this.damp = o.damp || 0.985;
    const L = o.length || hyp(o.x1 - o.x0, o.y1 - o.y0) * 1.05; this.seg = L / this.n;
    for (let i = 0; i <= this.n; i++) {
      const t = i / this.n, x = o.x0 + (o.x1 - o.x0) * t, y = o.y0 + (o.y1 - o.y0) * t + Math.sin(t * Math.PI) * L * 0.08;
      this.pts.push({ x, y, px: x, py: y, pin: i === 0 || i === this.n });
    }
    this.pins = o.pins || null; this.awake = 2;
  }
  Rope.prototype.step = function (dt) {
    dt = Math.min(dt, 1 / 30); const g = this.g * dt * dt, P = this.pts;
    let e = 0;
    for (const p of P) { if (p.pin) continue; const vx = (p.x - p.px) * this.damp, vy = (p.y - p.py) * this.damp; e += vx * vx + vy * vy; p.px = p.x; p.py = p.y; p.x += vx + (p.fx || 0) * dt * dt; p.y += vy + g + (p.fy || 0) * dt * dt; p.fx = 0; p.fy = 0; }
    for (let it = 0; it < 16; it++) for (let i = 0; i < this.n; i++) {
      const a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1e-4, s = (d - this.seg) / d;
      const wa = a.pin ? 0 : 1, wb = b.pin ? 0 : 1, w = wa + wb; if (!w) continue;
      a.x += dx * s * wa / w; a.y += dy * s * wa / w; b.x -= dx * s * wb / w; b.y -= dy * s * wb / w;
    }
    this.awake = e < 0.002 * P.length ? this.awake - dt : 2;
  };
  Rope.prototype.push = function (x, y, vx, vy, r) {
    for (const p of this.pts) { if (p.pin) continue; const d = hyp(p.x - x, p.y - y); if (d < r) { const f = (1 - d / r) * 0.5; p.px -= vx * f * 0.016; p.py -= vy * f * 0.016; } }
    this.awake = 2;
  };
  Rope.prototype.at = function (t) { // point along the rope, t in 0..1
    const f = t * this.n, i = Math.min(this.n - 1, Math.floor(f)), k = f - i, a = this.pts[i], b = this.pts[i + 1];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, ang: Math.atan2(b.y - a.y, b.x - a.x), vx: (a.x - a.px) * (1 - k) + (b.x - b.px) * k, vy: (a.y - a.py) * (1 - k) + (b.y - b.py) * k };
  };
  Ph.Rope = Rope;

  /* ======================= Flutter: falling paper ======================= */
  /* Each piece is a thin plate. Air resists motion across the plate much more than along it, so a tilted piece
     glides sideways; the pressure centre sits ahead of the middle, which twists the plate back broadside. The
     result is the swing-glide-flip of real confetti, without scripting it. */
  function Flutter(o) { this.items = []; this.floor = o.floor; this.left = o.left || -1e9; this.right = o.right || 1e9; this.g = o.g || 900; }
  Flutter.prototype.add = function (p) {
    this.items.push(Object.assign({ vx: 0, vy: 0, a: Math.random() * 6.28, w: (Math.random() - 0.5) * 8, flip: Math.random() * 6.28, fw: 4 + Math.random() * 8, life: 0, rest: 0, size: 8 }, p));
    if (this.items.length > 260) this.items.splice(0, this.items.length - 260);
  };
  Flutter.prototype.step = function (dt, wind) {
    dt = Math.min(dt, 1 / 30);
    const kn = 5.2, kt = 0.5;
    for (const p of this.items) {
      p.life += dt;
      if (p.y >= this.floor - 1) { // resting on the floor: friction, then slowly settle flat
        p.rest += dt; p.vx *= 0.8; p.w *= 0.8; p.vy = 0; p.y = this.floor - 1; p.flip += (Math.round(p.flip / Math.PI) * Math.PI - p.flip) * 0.2; p.x += p.vx * dt;
        continue;
      }
      const nX = -Math.sin(p.a), nY = Math.cos(p.a), tX = Math.cos(p.a), tY = Math.sin(p.a);
      const wv = wind ? wind(p.x, p.y) : null, rx = p.vx - (wv ? wv[0] : 0), ry = p.vy - (wv ? wv[1] : 0);
      const vn = rx * nX + ry * nY, vt = rx * tX + ry * tY, broad = Math.abs(Math.cos(p.flip)) * 0.85 + 0.15;
      const ax = -(kn * broad) * vn * nX - kt * vt * tX, ay = this.g - (kn * broad) * vn * nY - kt * vt * tY;
      p.vx += ax * dt; p.vy += ay * dt;
      p.w += (-0.0045 * vn * vt * broad * (p.spinBias || 1) - p.w * 1.6) * dt * 60 * dt;
      p.a += p.w * dt; p.flip += p.fw * dt * (0.4 + Math.min(1, Math.abs(vt) / 200));
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < this.left) { p.x = this.left; p.vx = Math.abs(p.vx) * 0.4; }
      if (p.x > this.right) { p.x = this.right; p.vx = -Math.abs(p.vx) * 0.4; }
    }
    this.items = this.items.filter(p => p.rest < (p.keep || 14));
  };
  Flutter.prototype.blow = function (x, y, vx, vy, r) {
    for (const p of this.items) { const d = hyp(p.x - x, p.y - y); if (d < r) { const f = 1 - d / r; p.vx += vx * f * 0.6; p.vy += vy * f * 0.6 - 40 * f; p.w += (Math.random() - 0.5) * 8 * f; if (p.rest > 0 && f > 0.2) { p.rest = 0; p.y -= 2; } } }
  };
  Ph.Flutter = Flutter;

  /* ======================= Springs ======================= */
  /* a damped spring, s = {x, v}. Damping is implicit and the step is split up, so it stays stable at any frame rate */
  Ph.spring = function (s, target, k, c, dt) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) { s.v = (s.v - (s.x - target) * k * h) / (1 + c * h); s.x += s.v * h; }
    return s.x;
  };

  /* ======================= The lamp ======================= */
  /* One light for the whole page, about a metre above the desk. With a mouse it hangs over the pointer; on touch
     it sits up and to the right. Everything with a shadow asks the lamp where it is. */
  const lamp = CST.lamp = { x: 0, y: 0, z: 900, tx: 0, ty: 0, moved: true, subs: new Set(), on: (fn) => { lamp.subs.add(fn); fn(lamp); return () => lamp.subs.delete(fn); } };
  function lampHome() { lamp.tx = win.innerWidth * 0.66; lamp.ty = -win.innerHeight * 0.1; }
  lampHome(); lamp.x = lamp.tx; lamp.y = lamp.ty;
  let lampRaf = 0, finePointer = win.matchMedia && win.matchMedia('(pointer: fine)').matches;
  function lampFrame() {
    lampRaf = 0;
    const dx = lamp.tx - lamp.x, dy = lamp.ty - lamp.y;
    lamp.x += dx * 0.22; lamp.y += dy * 0.22;
    lamp.subs.forEach(fn => fn(lamp));
    if (Math.abs(dx) + Math.abs(dy) > 0.5) lampRaf = requestAnimationFrame(lampFrame);
  }
  function lampKick() { if (!lampRaf) lampRaf = requestAnimationFrame(lampFrame); }
  win.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || finePointer) { lamp.tx = e.clientX; lamp.ty = e.clientY; lampKick(); } }, { passive: true });
  win.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { lamp.tx = e.clientX; lamp.ty = Math.min(e.clientY, win.innerHeight * 0.4); lampKick(); } }, { passive: true });
  doc.addEventListener('mouseleave', () => { lampHome(); lampKick(); });
  win.addEventListener('resize', () => { if (!finePointer) { lampHome(); lampKick(); } });
  win.addEventListener('scroll', lampKick, { passive: true });

  /* Shadows for DOM paper: elements with [data-lift] (height in px; default 6) get --sx/--sy/--sb set from the
     lamp. Only elements on screen are updated. */
  const lit = new Map(); let litIO = null;
  function trackLit(el) {
    if (!litIO) litIO = new IntersectionObserver(es => es.forEach(e => { const s = lit.get(e.target); if (s) s.on = e.isIntersecting; if (e.isIntersecting) lampKick(); }), { rootMargin: '80px' });
    if (lit.has(el)) return;
    lit.set(el, { on: false, h: parseFloat(el.dataset.lift) || 6 }); litIO.observe(el);
  }
  let shadedAt = 0, shadedX = -1e9, shadedY = -1e9, shadedS = -1;
  function shadeLit(L, force) {
    if (CST.reduced && CST.reduced()) return;
    // at most 30 times a second, and only when the lamp or the page actually moved
    const now = performance.now(), sy = win.scrollY;
    if (!force && now - shadedAt < 33 && Math.abs(L.x - shadedX) + Math.abs(L.y - shadedY) < 40) return;
    if (!force && Math.abs(L.x - shadedX) + Math.abs(L.y - shadedY) < 2 && sy === shadedS) return;
    shadedAt = now; shadedX = L.x; shadedY = L.y; shadedS = sy;
    const items = []; lit.forEach((s, el) => { if (s.on) items.push([el, s]); });
    const rects = items.map(([el]) => el.getBoundingClientRect());
    items.forEach(([el, s], i) => {
      const r = rects[i], cx = r.left + r.width / 2, cy = r.top + r.height / 2, h = s.h + (s.extra || 0);
      const k = h / Math.max(200, L.z - h);
      let sx = (cx - L.x) * k, sy = (cy - L.y) * k; const m = h * 2.4, d = hyp(sx, sy); if (d > m) { sx *= m / d; sy *= m / d; }
      el.style.setProperty('--sx', sx.toFixed(1) + 'px'); el.style.setProperty('--sy', (sy + h * 0.25).toFixed(1) + 'px'); el.style.setProperty('--sb', (h * 1.3 + 2).toFixed(1) + 'px');
    });
  }
  lamp.on(shadeLit);
  let lampEl = null;
  lamp.on(L => { if (!lampEl) lampEl = doc.querySelector('.lamplight'); if (lampEl) lampEl.style.transform = `translate3d(${L.x.toFixed(1)}px, ${L.y.toFixed(1)}px, 0)`; });
  CST.lit = { add: trackLit, refresh: lampKick };

  /* ======================= Toys: DOM pieces with physics ======================= */
  /* kinds:
     wobble  a loosely glued scrap: brush it and it jiggles, click and it boings
     swing   hangs from a pin at the top: brush it to swing it, drag it to swing it further
     drag    loose on the table: pick it up anywhere, it dangles from where you hold it, let go and it springs back
     lift    a card that rises towards the lamp when you hover and tilts towards the pointer */
  const toys = new Set(); let toyRaf = 0, toyLast = 0;
  const REDUCED = () => CST.reduced && CST.reduced();
  function Toy(el, kind, o) {
    this.el = el; this.kind = kind; this.o = o || {};
    this.x = { x: 0, v: 0 }; this.y = { x: 0, v: 0 }; this.r = { x: 0, v: 0 }; this.l = { x: 0, v: 0 }; this.tx = { x: 0, v: 0 }; this.ty = { x: 0, v: 0 };
    this.hover = false; this.drag = null; this.sleep = 0;
    el.classList.add('toy', 'toy--' + kind);
    if (el.dataset.lift !== undefined || o.lit) trackLit(el);
    this.bind();
  }
  Toy.prototype.wake = function () { this.sleep = 0; toys.add(this); if (!toyRaf) { toyLast = 0; toyRaf = requestAnimationFrame(toyLoop); } };
  Toy.prototype.bind = function () {
    const el = this.el; let lastX = 0, lastY = 0, lastT = 0;
    el.addEventListener('pointerenter', e => { this.hover = true; lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp; this.wake(); });
    el.addEventListener('pointerleave', () => { this.hover = false; this.wake(); });
    el.addEventListener('pointermove', e => {
      if (REDUCED()) return;
      const dt = Math.max(8, e.timeStamp - lastT), vx = (e.clientX - lastX) / dt * 16, vy = (e.clientY - lastY) / dt * 16;
      lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp;
      const r = el.getBoundingClientRect(); this.px = (e.clientX - r.left) / r.width - 0.5; this.py = (e.clientY - r.top) / r.height - 0.5;
      if (this.drag) return;
      const brush = this.o.brush || 1;
      if (this.kind === 'swing') this.r.v += vx * 0.9 * brush * (0.4 + Math.max(0, this.py + 0.5));
      else if (this.kind === 'wobble' || this.kind === 'drag') { this.r.v += (vx * this.py - vy * this.px) * 2.2 * brush; this.y.v += vy * 0.5 * brush; this.x.v += vx * 0.4 * brush; }
      this.wake();
    });
    el.addEventListener('pointerdown', e => {
      if (REDUCED() || e.button !== 0) return;
      if (this.kind === 'lift') return;
      if (this.o.handle && !e.target.closest(this.o.handle)) return;
      if (e.target.closest('input,textarea,select,[contenteditable]')) return;
      const nearCtl = e.target.closest('a,button,label,summary,[data-no-drag]');
      if (nearCtl && nearCtl !== el && !this.o.dragControls) return;
      const r = el.getBoundingClientRect();
      this.drag = { sx: e.clientX, sy: e.clientY, ox: this.x.x, oy: this.y.x, started: false, id: e.pointerId, gx: (e.clientX - r.left) / r.width - 0.5, gy: (e.clientY - r.top) / r.height - 0.5, px: e.clientX, py: e.clientY };
      this.wake();
    });
    const move = e => {
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
      if (!d.started && hyp(dx, dy) > 7) { d.started = true; try { el.setPointerCapture(e.pointerId); } catch (_) {} el.classList.add('is-held'); doc.documentElement.classList.add('is-dragging'); }
      if (!d.started) return;
      e.preventDefault();
      d.vx = e.clientX - d.px; d.vy = e.clientY - d.py; d.px = e.clientX; d.py = e.clientY;
      d.tx = dx; d.ty = dy; this.wake();
    };
    const up = e => {
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      this.drag = null; el.classList.remove('is-held'); doc.documentElement.classList.remove('is-dragging');
      if (d.started) {
        const stop = ev => { ev.stopImmediatePropagation(); ev.preventDefault(); };
        el.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 60);
        this.x.v += (d.vx || 0) * 30; this.y.v += (d.vy || 0) * 30;
        if (CST.sfx) CST.sfx('flap');
      }
      this.wake();
    };
    win.addEventListener('pointermove', move, { passive: false }); win.addEventListener('pointerup', up); win.addEventListener('pointercancel', up);
    el.addEventListener('click', e => { if (REDUCED() || this.kind === 'lift') return; if (e.defaultPrevented) return; this.r.v += (Math.random() < 0.5 ? -1 : 1) * (this.kind === 'swing' ? 60 : 160); this.l.v += 9; this.wake(); });
  };
  Toy.prototype.step = function (dt) {
    const o = this.o, d = this.drag;
    let rest = true;
    if (this.kind === 'swing') {
      const K = o.k || 34, C = o.c || 2.2;
      if (d && d.started) { // drag the bottom of the card: it rotates about its pin towards the pointer
        const el = this.el, hh = el.offsetHeight || 100, ang = Math.atan2(d.tx || 0, hh) * 180 / Math.PI;
        this.r.v += (Math.max(-60, Math.min(60, ang * 1.4)) - this.r.x) * 18 * dt; this.r.v *= Math.pow(0.9, dt * 60);
      }
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let i = 0; i < n; i++) { this.r.v = (this.r.v - Math.sin(this.r.x * Math.PI / 180) * 57.3 * K * h) / (1 + C * h); this.r.x += this.r.v * h; }
      this.r.x = Math.max(-75, Math.min(75, this.r.x));
      Ph.spring(this.l, this.hover || d ? 1 : 0, 120, 14, dt);
      rest = Math.abs(this.r.v) < 0.5 && Math.abs(this.r.x) < 0.15;
    } else {
      const held = d && d.started;
      if (held) {
        Ph.spring(this.x, d.ox + d.tx, 900, 50, dt); Ph.spring(this.y, d.oy + d.ty, 900, 50, dt);
        // held off-centre, the piece hangs from your fingers like a pendulum
        const pend = Math.atan2(-(d.gx || 0) * (this.el.offsetWidth || 1), Math.abs(d.gy - 0.6) * (this.el.offsetHeight || 1) + 20) * 57.3;
        Ph.spring(this.r, Math.max(-50, Math.min(50, pend * 0.6 + (this.x.v / 60) * 0.8)), 260, 18, dt);
        Ph.spring(this.l, 1.4, 160, 16, dt);
      } else {
        const k = o.k || (this.kind === 'drag' ? 120 : 260), c = o.c || (this.kind === 'drag' ? 9 : 11);
        Ph.spring(this.x, 0, k, c, dt); Ph.spring(this.y, 0, k, c, dt); Ph.spring(this.r, 0, k * 0.9, c * 0.85, dt);
        Ph.spring(this.l, this.hover ? (this.kind === 'lift' ? 1 : 0.6) : 0, 140, 13, dt);
      }
      if (this.kind === 'lift') { const tl = o.tilt === undefined ? 1 : o.tilt; Ph.spring(this.tx, this.hover ? -(this.py || 0) * 6 * tl : 0, 120, 14, dt); Ph.spring(this.ty, this.hover ? (this.px || 0) * 8 * tl : 0, 120, 14, dt); }
      rest = !held && Math.abs(this.x.x) + Math.abs(this.y.x) < 0.3 && Math.abs(this.r.x) < 0.1 && Math.abs(this.x.v) + Math.abs(this.y.v) + Math.abs(this.r.v) < 0.8;
    }
    const lift = this.l.x;
    rest = rest && Math.abs(this.l.v) < 0.02 && Math.abs(lift - (this.hover ? (this.kind === 'lift' ? 1 : this.kind === 'swing' ? 1 : 0.6) : 0)) < 0.01 && Math.abs(this.tx.v) + Math.abs(this.ty.v) < 0.02;
    this.write(lift);
    return !rest;
  };
  Toy.prototype.write = function (lift) {
    const el = this.el, s = 1 + lift * (this.o.grow || 0.02);
    let t = '';
    if (this.kind === 'lift') t = `perspective(900px) rotateX(${this.tx.x.toFixed(2)}deg) rotateY(${this.ty.x.toFixed(2)}deg) translateY(${(-lift * 3).toFixed(2)}px) scale(${s.toFixed(4)})`;
    else t = `translate(${this.x.x.toFixed(2)}px, ${(this.y.x - lift * 2).toFixed(2)}px) rotate(${this.r.x.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    el.style.transform = t;
    const ls = lit.get(el); if (ls) { ls.extra = lift * 10; }
    el.style.setProperty('--lift', lift.toFixed(3));
  };
  function toyLoop(t) {
    toyRaf = 0; const dt = toyLast ? Math.min(0.033, (t - toyLast) / 1000) : 1 / 60; toyLast = t;
    let anyLit = false;
    toys.forEach(toy => { const moving = toy.step(dt); if (lit.has(toy.el)) anyLit = true; if (!moving) { toy.sleep += dt; if (toy.sleep > 0.2) { toys.delete(toy); toy.write(toy.l.x); } } });
    if (anyLit) shadeLit(lamp, true);
    if (toys.size) toyRaf = requestAnimationFrame(toyLoop); else toyLast = 0;
  }
  CST.toys = {
    add(el, kind, o) { if (!el || el._toy) return el && el._toy; el._toy = new Toy(el, kind, o); return el._toy; },
    all(sel, kind, o, root) { (root || doc).querySelectorAll(sel).forEach(el => CST.toys.add(el, kind, o)); },
    nudge(el, r, l) { const t = el && el._toy; if (!t) return; t.r.v += r || 0; t.l.v += l || 0; t.wake(); }
  };
})();
