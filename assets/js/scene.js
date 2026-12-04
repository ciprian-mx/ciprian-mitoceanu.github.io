/* Pixel scene kit for the machines (pixel play, games, cauldron): sky, terrain, trees, buildings, a tiny font. */
(function () {
  'use strict';
  const CST = window.CST, px = CST.px;
  const C = {
    ink: '#1d1a2b', star: '#fff6d8', starDim: '#8f93c9', moon: '#f6efd2', moonShade: '#d2c9a6',
    mtn: '#1e2250', mtnLit: '#2c3168', snow: '#cdd2ee', snowShade: '#8e95c6',
    hillFar: '#1d3a3e', hillFarLit: '#25484a', hillMid: '#22452f', hillMidLit: '#2c5739', ground: '#2f5f37', grass: '#3f7a3f', grassHi: '#5f9b4c',
    dirt: '#5b4030', dirtHi: '#7a5a3e', wood: '#7a5638', woodDark: '#553a24', woodHi: '#93694a',
    stone: '#7b7a8e', stoneDark: '#56566b', stoneHi: '#9897aa', roof: '#7a2f2a', roofDark: '#571f1b', roofHi: '#97413a',
    slate: '#3e4a72', slateDark: '#2c3456', glow: '#ffc65c', glowHi: '#fff0b0', glowDim: '#b07a26',
    pine: '#183826', pineHi: '#25523a', leaf: '#2b6236', leafHi: '#468a45', trunk: '#4a2f1d', smoke: '#a7a3bd',
    white: '#f1f3f8', red: '#d8453a', blue: '#3f78c9', pink: '#ff5fa2', cyan: '#5ff2e8', green: '#55d16b', brass: '#d9a441'
  };
  const SKY = [[0, '#0a0d26'], [0.35, '#141a45'], [0.62, '#251f55'], [0.8, '#3f2a63'], [1, '#6b3f6a']];
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const bayer = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16;

  /* ---- primitives ---- */
  const R = (x, X, Y, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(X), Math.round(Y), Math.round(w), Math.round(h)); };
  const P = (x, X, Y, c) => R(x, X, Y, 1, 1, c);
  function box(x, X, Y, w, h, fill, line) { R(x, X, Y, w, h, line || C.ink); R(x, X + 1, Y + 1, w - 2, h - 2, fill); }
  function tri(x, X0, X1, yBase, ax, ay, c) { // filled triangle from base [X0,X1] to apex
    const H = yBase - ay;
    for (let i = 0; i <= H; i++) { const t = i / H; const l = Math.round(ax + (X0 - ax) * t), r = Math.round(ax + (X1 - ax) * t); R(x, l, ay + i, r - l + 1, 1, c); }
  }
  function circ(x, cx, cy, r, c) { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); R(x, cx - w, cy + dy, w * 2 + 1, 1, c); } }
  function dith(x, X, Y, w, h, c, d) { x.fillStyle = c; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (bayer(X + i, Y + j) < d) x.fillRect(X + i, Y + j, 1, 1); }

  /* ---- tiny 3x5 font ---- */
  const FONT = {
    A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5],
    I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2], K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2], P: [6, 5, 6, 4, 4],
    Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2], U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5],
    Y: [5, 5, 2, 2, 2], Z: [7, 1, 2, 4, 7], 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [6, 1, 2, 4, 7], 3: [6, 1, 2, 1, 6], 4: [5, 5, 7, 1, 1], 5: [7, 4, 6, 1, 6],
    6: [3, 4, 6, 5, 2], 7: [7, 1, 2, 2, 2], 8: [2, 5, 2, 5, 2], 9: [2, 5, 3, 1, 6], ' ': [0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 2], '!': [2, 2, 2, 0, 2], '?': [6, 1, 2, 0, 2],
    '-': [0, 0, 7, 0, 0], ':': [0, 2, 0, 2, 0], '/': [1, 1, 2, 4, 4], "'": [2, 2, 0, 0, 0], '&': [2, 5, 2, 5, 3], '+': [0, 2, 7, 2, 0], '>': [4, 2, 1, 2, 4], '<': [1, 2, 4, 2, 1],
    '%': [5, 1, 2, 4, 5], '$': [3, 6, 2, 3, 6], '=': [0, 7, 0, 7, 0], '(': [1, 2, 2, 2, 1], ')': [4, 2, 2, 2, 4], ',': [0, 0, 0, 2, 4], '#': [5, 7, 5, 7, 5], '*': [0, 5, 2, 5, 0]
  };
  function text(x, s, X, Y, c) { s = String(s).toUpperCase(); let cx = Math.round(X); for (const ch of s) { const g = FONT[ch] || FONT['?']; for (let r = 0; r < 5; r++) for (let b = 0; b < 3; b++) if (g[r] & (4 >> b)) P(x, cx + b, Y + r, c); cx += 4; } }
  const textW = s => String(s).length * 4 - 1;
  function sign(x, s, cx, Y, opts) { // wooden sign centered at cx, top Y
    const w = textW(s) + 6; const X = Math.round(cx - w / 2);
    box(x, X, Y, w, 9, (opts && opts.bg) || C.woodHi); text(x, s, X + 3, Y + 2, (opts && opts.fg) || C.ink);
    if (!opts || !opts.hang) { R(x, X + 2, Y + 9, 1, 3, C.woodDark); R(x, X + w - 3, Y + 9, 1, 3, C.woodDark); }
    return { x: X, w };
  }

  /* ---- sky, stars, moon ---- */
  function makeSky(w, h, stops) {
    stops = stops || SKY;
    const c = px.canvas(w, h), x = c.getContext('2d'), img = x.createImageData(w, h), d = img.data;
    const cols = stops.map(s => px.rgb(s[1]));
    for (let y = 0; y < h; y++) {
      const t = y / Math.max(1, h - 1); let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
      const f = Math.min(1, Math.max(0, (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0])));
      for (let X = 0; X < w; X++) { const col = bayer(X, y) < f ? cols[i + 1] : cols[i]; const o = (y * w + X) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
    }
    x.putImageData(img, 0, 0); return c;
  }
  function makeStars(w, h, n, seed) { const r = px.rng(seed); const s = []; for (let i = 0; i < n; i++) s.push({ x: Math.floor(r() * w), y: Math.floor(r() * h), p: r() * 6.28, big: r() < 0.12, sp: 0.6 + r() * 1.6 }); return s; }
  function drawStars(x, stars, t, ox) {
    stars.forEach(s => {
      const v = Math.sin(t * 0.0015 * s.sp + s.p); const X = ((s.x - (ox || 0)) % x.canvas.width + x.canvas.width) % x.canvas.width;
      if (v > -0.35) P(x, X, s.y, v > 0.55 ? C.star : C.starDim);
      if (s.big && v > 0.6) { P(x, X - 1, s.y, C.starDim); P(x, X + 1, s.y, C.starDim); P(x, X, s.y - 1, C.starDim); P(x, X, s.y + 1, C.starDim); }
    });
  }
  function moon(x, cx, cy, r) {
    for (let k = 3; k >= 1; k--) dith(x, cx - r - k * 2, cy - r - k * 2, (r + k * 2) * 2 + 1, (r + k * 2) * 2 + 1, '#3b3570', 0.18 / k);
    circ(x, cx, cy, r, C.moon); circ(x, cx + Math.round(r * 0.35), cy - Math.round(r * 0.1), Math.max(1, Math.round(r * 0.75)), C.moon);
    for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); for (let i = 0; i < 2; i++) P(x, cx - w + i, cy + dy, C.moonShade); }
    P(x, cx - 2, cy - 1, C.moonShade); P(x, cx + 2, cy + 2, C.moonShade); P(x, cx + 1, cy + 2, C.moonShade); P(x, cx - 3, cy + 3, C.moonShade);
  }

  /* ---- terrain ---- */
  function mountainHeights(w, seed, maxH, peaks) {
    const r = px.rng(seed), ps = [];
    for (let i = 0; i < peaks; i++) ps.push({ x: r() * w, h: maxH * (0.45 + r() * 0.55), s: 0.55 + r() * 0.5 });
    const hs = new Float32Array(w), ph = r() * 6;
    for (let X = 0; X < w; X++) { let m = 0; ps.forEach(p => { m = Math.max(m, p.h - Math.abs(X - p.x) * p.s); }); hs[X] = Math.max(0, m + Math.sin(X * 0.31 + ph) * 0.7 + Math.sin(X * 0.13 + ph * 2) * 1.1); }
    return hs;
  }
  function drawMountains(x, hs, baseY, ox, snowline) {
    const W = x.canvas.width;
    for (let X = 0; X < W; X++) {
      const n = hs.length, i = Math.floor(((X + ox) % n + n) % n), h = hs[i], top = Math.round(baseY - h);
      const lit = hs[(i + 2) % n] < hs[(i - 1 + n) % n];
      R(x, X, top, 1, baseY - top + 1, lit ? C.mtnLit : C.mtn);
      if (h > snowline) { const sl = Math.round((h - snowline) * 0.7) + 1; R(x, X, top, 1, sl, lit ? C.snow : C.snowShade); }
    }
  }
  function hillHeights(w, seed, amp) { const r = px.rng(seed), a = r() * 6, b = r() * 6, f1 = 0.012 + r() * 0.01, f2 = 0.035 + r() * 0.02; const hs = new Float32Array(w); for (let X = 0; X < w; X++) hs[X] = amp * (0.62 * Math.sin(X * f1 + a) + 0.38 * Math.sin(X * f2 + b)); return hs; }
  function drawHills(x, hs, baseY, ox, col, lit) {
    const W = x.canvas.width, H = x.canvas.height;
    for (let X = 0; X < W; X++) { const i = Math.floor(((X + ox) % hs.length + hs.length) % hs.length); const top = Math.round(baseY - hs[i]); const isLit = hs[(i + 1) % hs.length] < hs[i]; R(x, X, top, 1, H - top, col); if (lit && isLit) R(x, X, top, 1, 2, lit); }
  }
  function pine(x, cx, by, h) {
    R(x, cx, by - 2, 1, 3, C.trunk);
    for (let i = 0; i < h; i++) { const w = Math.floor(i * 0.45) + ((i % 4 === 3) ? 0 : 1); R(x, cx - w, by - 2 - h + i, w * 2 + 1, 1, C.pine); if (w > 1) R(x, cx + 1, by - 2 - h + i, Math.max(1, w - 1), 1, C.pineHi); }
  }
  function roundTree(x, cx, by, r) {
    R(x, cx - 1, by - r - 2, 2, r + 3, C.trunk); circ(x, cx, by - r * 2 - 1, r, C.leaf); circ(x, cx + Math.round(r * 0.3), by - r * 2 - Math.round(r * 0.3) - 1, Math.max(1, Math.round(r * 0.55)), C.leafHi);
  }
  function grassStrip(x, X, Y, w, seed) { const r = px.rng(seed); for (let i = 0; i < w; i++) { if (r() < 0.35) P(x, X + i, Y - 1, C.grassHi); if (r() < 0.08) P(x, X + i, Y - 2, C.grassHi); } }

  /* ---- buildings ---- */
  function lightWindow(x, X, Y, w, h, lit) { box(x, X, Y, w, h, lit === false ? '#2b2f52' : C.glow); if (lit !== false) { R(x, X + 1, Y + 1, w - 2, 1, C.glowHi); R(x, X + Math.floor(w / 2), Y + 1, 1, h - 2, C.ink); R(x, X + 1, Y + Math.floor(h / 2), w - 2, 1, C.ink); } }
  function door(x, X, gy, w, h, col) { box(x, X, gy - h, w, h, col || C.woodDark); R(x, X + 1, gy - h, w - 2, 1, C.ink); R(x, X + w - 3, gy - Math.floor(h / 2), 1, 1, C.glow); }
  function gableRoof(x, X, Y, w, h, col, colDark) { tri(x, X - 3, X + w + 2, Y, X + Math.floor(w / 2), Y - h, C.ink); tri(x, X - 1, X + w, Y - 1, X + Math.floor(w / 2), Y - h + 2, col); for (let r = Y - h + 5; r < Y - 1; r += 3) { const t = (r - (Y - h + 2)) / (h - 3); const half = Math.round((w / 2 + 1) * t); R(x, X + Math.floor(w / 2) - half, r, half * 2, 1, colDark); } }
  function planks(x, X, Y, w, h) { for (let r = Y + 3; r < Y + h - 1; r += 3) R(x, X + 1, r, w - 2, 1, C.woodDark); }
  function stones(x, X, Y, w, h, seed) { const r = px.rng(seed); for (let j = Y + 2; j < Y + h - 1; j += 3) for (let i = X + 1 + ((j / 3) % 2 ? 2 : 0); i < X + w - 2; i += 5) { R(x, i, j, 3, 1, r() < 0.5 ? C.stoneDark : C.stoneHi); } }

  function cottage(x, X, gy) {
    const w = 42, h = 22;
    box(x, X, gy - h, w, h, C.wood); planks(x, X, gy - h, w, h);
    // chimney (behind roof edge)
    box(x, X + 29, gy - h - 17, 7, 13, C.stone); R(x, X + 30, gy - h - 15, 5, 1, C.stoneDark); R(x, X + 30, gy - h - 11, 5, 1, C.stoneDark);
    gableRoof(x, X, gy - h, w, 17, C.roof, C.roofDark);
    // round window with flower box
    circ(x, X + 11, gy - 12, 5, C.ink); circ(x, X + 11, gy - 12, 4, C.glow); R(x, X + 11, gy - 16, 1, 9, C.ink); R(x, X + 7, gy - 12, 9, 1, C.ink); P(x, X + 9, gy - 14, C.glowHi); P(x, X + 13, gy - 14, C.glowHi);
    box(x, X + 5, gy - 6, 13, 3, C.woodDark); [7, 9, 12, 14, 16].forEach((i, k) => P(x, X + i - 1, gy - 7, ['#ff7aa8', '#ffd36e', '#9ec1f0', '#ff7aa8', '#ffd36e'][k]));
    // door
    door(x, X + 24, gy, 9, 15, '#3f2a1a'); R(x, X + 25, gy - 15, 7, 1, C.ink);
    // hamster hole
    R(x, X - 7, gy - 3, 5, 3, C.ink); R(x, X - 8, gy - 2, 7, 2, C.ink); P(x, X - 6, gy - 4, C.ink); P(x, X - 4, gy - 4, C.ink);
    // lantern post
    R(x, X + 38, gy - 14, 1, 14, C.ink); R(x, X + 36, gy - 17, 5, 4, C.ink); R(x, X + 37, gy - 16, 3, 2, C.glow);
    return { door: { x: X + 28, y: gy }, chimney: { x: X + 32, y: gy - h - 18 }, window: { x: X + 11, y: gy - 12 }, lantern: { x: X + 38, y: gy - 15 }, hole: { x: X - 5, y: gy - 2 }, w };
  }

  const BUILD = {
    school(x, cx, gy) { // olympiad tower
      const X = cx - 13; box(x, X, gy - 54, 26, 54, C.stone); stones(x, X, gy - 54, 26, 54, 3);
      tri(x, X - 3, X + 28, gy - 54, X + 12, gy - 76, C.ink); tri(x, X - 1, X + 26, gy - 55, X + 12, gy - 74, C.slate); R(x, X + 12, gy - 80, 1, 6, C.ink); R(x, X + 13, gy - 80, 5, 3, C.red);
      lightWindow(x, X + 8, gy - 46, 10, 9); lightWindow(x, X + 8, gy - 32, 10, 9, false); door(x, X + 8, gy, 10, 14);
      // trophy
      R(x, X + 28, gy - 9, 9, 9, C.woodDark); R(x, X + 29, gy - 17, 7, 5, C.brass); R(x, X + 31, gy - 12, 3, 3, C.brass); R(x, X + 30, gy - 10, 5, 1, C.brass); P(x, X + 28, gy - 16, C.brass); P(x, X + 36, gy - 16, C.brass);
      return 'SCHOOL';
    },
    workshop(x, cx, gy) {
      const X = cx - 25; box(x, X, gy - 26, 50, 26, C.wood); planks(x, X, gy - 26, 50, 26);
      tri(x, X - 3, X + 52, gy - 26, X - 3, gy - 34, C.ink); R(x, X - 3, gy - 34, 56, 8, C.ink); R(x, X - 2, gy - 33, 54, 6, C.slate); for (let i = 0; i < 54; i += 4) R(x, X - 2 + i, gy - 33, 1, 6, C.slateDark);
      box(x, X + 6, gy - 18, 18, 18, '#2a1a10'); R(x, X + 9, gy - 8, 12, 6, '#e8642c'); R(x, X + 11, gy - 9, 8, 2, C.glow);
      lightWindow(x, X + 32, gy - 19, 10, 8);
      R(x, X + 30, gy - 5, 10, 2, C.ink); R(x, X + 33, gy - 3, 4, 3, C.ink); R(x, X + 28, gy - 6, 14, 2, '#3a3b4f');
      return 'WORKSHOP';
    },
    lab(x, cx, gy) { // research hut with cauldron
      const X = cx - 20; box(x, X, gy - 24, 30, 24, C.stone); stones(x, X, gy - 24, 30, 24, 9);
      for (let i = 0; i < 12; i++) R(x, X - 2 + i, gy - 24 - i, 34 - i * 2, 1, i % 3 ? '#4b3a7a' : '#3a2c5c'); R(x, X + 14, gy - 40, 2, 4, C.ink);
      lightWindow(x, X + 4, gy - 17, 8, 7); door(x, X + 17, gy, 8, 13);
      R(x, X + 32, gy - 9, 14, 8, C.ink); R(x, X + 33, gy - 10, 12, 2, '#3c3d52'); R(x, X + 34, gy - 8, 10, 6, '#2a2b3c'); R(x, X + 34, gy - 10, 10, 1, '#6cf08a');
      R(x, X + 34, gy - 1, 2, 1, C.ink); R(x, X + 42, gy - 1, 2, 1, C.ink); R(x, X + 36, gy - 1, 6, 1, '#e8642c');
      return 'LAB';
    },
    arcade(x, cx, gy) {
      const X = cx - 28; box(x, X, gy - 40, 56, 40, '#5b3d55'); for (let i = X + 4; i < X + 54; i += 8) R(x, i, gy - 39, 1, 38, '#3b2738'); R(x, X + 1, gy - 21, 54, 1, '#3b2738');
      gableRoof(x, X, gy - 40, 56, 14, '#4a2f6e', '#352154');
      lightWindow(x, X + 5, gy - 35, 9, 9); lightWindow(x, X + 42, gy - 35, 9, 9); lightWindow(x, X + 5, gy - 16, 9, 9); lightWindow(x, X + 42, gy - 16, 9, 9);
      door(x, X + 23, gy, 10, 16, '#2a1a10');
      box(x, X + 15, gy - 33, 26, 11, '#1a1430');
      return 'ARCADE';
    },
    tvshop(x, cx, gy) {
      const X = cx - 25; box(x, X, gy - 30, 50, 30, '#3d5a6e'); R(x, X + 1, gy - 30, 48, 4, '#2c4354');
      R(x, X - 2, gy - 34, 54, 5, C.ink); R(x, X - 1, gy - 33, 52, 3, '#c94f4f'); for (let i = 0; i < 52; i += 6) R(x, X - 1 + i, gy - 33, 3, 3, C.white);
      box(x, X + 4, gy - 24, 26, 18, '#1a1a24'); door(x, X + 35, gy, 10, 17, '#20303c');
      R(x, X + 38, gy - 42, 1, 8, C.ink); R(x, X + 34, gy - 44, 1, 3, C.ink); R(x, X + 42, gy - 44, 1, 3, C.ink); P(x, X + 35, gy - 42, C.ink); P(x, X + 41, gy - 42, C.ink);
      return 'TV';
    },
    kitchen(x, cx, gy) {
      const X = cx - 22; box(x, X, gy - 22, 22, 22, '#8a4b3a'); for (let j = gy - 20; j < gy - 1; j += 3) for (let i = X + 1 + (j % 2 ? 0 : 2); i < X + 20; i += 4) R(x, i, j, 3, 1, '#6a3528');
      circ(x, X + 11, gy - 9, 5, C.ink); R(x, X + 6, gy - 9, 11, 9, C.ink); circ(x, X + 11, gy - 9, 4, '#e8642c'); R(x, X + 7, gy - 9, 9, 8, '#e8642c'); R(x, X + 8, gy - 6, 7, 3, C.glow);
      R(x, X + 16, gy - 32, 5, 10, C.ink); R(x, X + 17, gy - 31, 3, 9, '#6a3528');
      box(x, X + 26, gy - 10, 20, 3, C.woodHi); R(x, X + 28, gy - 7, 2, 7, C.woodDark); R(x, X + 42, gy - 7, 2, 7, C.woodDark);
      box(x, X + 31, gy - 16, 9, 6, '#3c3d52'); R(x, X + 30, gy - 16, 11, 1, C.ink);
      return 'KITCHEN';
    },
    pitch(x, cx, gy) {
      const X = cx - 24; R(x, X - 8, gy - 1, 64, 1, '#8fd17f');
      for (let j = gy - 22; j < gy; j++) for (let i = X + 1; i < X + 47; i++) if ((i + j) % 3 === 0) P(x, i, j, '#c9d3e8');
      R(x, X, gy - 24, 48, 2, C.white); R(x, X, gy - 24, 2, 24, C.white); R(x, X + 46, gy - 24, 2, 24, C.white);
      R(x, X + 56, gy - 14, 1, 14, C.white); R(x, X + 57, gy - 14, 4, 3, C.red);
      circ(x, X + 22, gy - 3, 2, C.white); P(x, X + 22, gy - 3, C.ink); P(x, X + 21, gy - 4, C.ink);
      return 'PITCH';
    },
    post(x, cx, gy) {
      const X = cx - 18; box(x, X, gy - 22, 30, 22, '#c7b48a'); gableRoof(x, X, gy - 22, 30, 12, '#2f5f8a', '#234a6e');
      lightWindow(x, X + 4, gy - 16, 8, 7); door(x, X + 17, gy, 8, 13, '#2f5f8a');
      R(x, X + 36, gy - 12, 1, 12, C.ink); box(x, X + 33, gy - 18, 9, 7, C.red); R(x, X + 34, gy - 16, 7, 1, C.ink); R(x, X + 42, gy - 20, 1, 4, C.ink); R(x, X + 43, gy - 20, 3, 2, C.glow);
      return 'POST';
    },
    burrow(x, cx, gy) {
      for (let i = 0; i < 14; i++) R(x, cx - 22 + i, gy - i, 44 - i * 2, 1, i < 2 ? C.grass : C.ground);
      grassStrip(x, cx - 14, gy - 13, 28, 4);
      circ(x, cx, gy - 4, 4, C.ink); R(x, cx - 4, gy - 4, 9, 4, C.ink); P(x, cx - 6, gy - 1, C.dirtHi); P(x, cx + 6, gy - 1, C.dirtHi); P(x, cx + 7, gy - 2, C.dirtHi);
      R(x, cx + 9, gy - 3, 3, 3, C.red); P(x, cx + 10, gy - 4, '#4c9a3f');
      return 'GUS?';
    },
    peaks(x, cx, gy) {
      tri(x, cx - 30, cx + 40, gy, cx + 6, gy - 70, C.mtn); tri(x, cx - 6, cx + 20, gy - 44, cx + 6, gy - 70, C.snow);
      tri(x, cx + 10, cx + 70, gy, cx + 42, gy - 52, C.mtnLit); tri(x, cx + 32, cx + 52, gy - 36, cx + 42, gy - 52, C.snow);
      return "MASTER'S";
    }
  };

  /* ---- particles ---- */
  function Smoke(seed) { this.p = []; this.r = px.rng(seed || 7); this.t = 0; }
  Smoke.prototype.step = function (x, sx, sy, dt) {
    this.t += dt; if (this.t > 420) { this.t = 0; this.p.push({ x: sx, y: sy, a: 0, life: 1 }); }
    this.p.forEach(q => { q.y -= 0.35 * dt / 83; q.x += (Math.sin(q.a += 0.25) * 0.25 + 0.18) * dt / 83; q.life -= 0.012 * dt / 83; });
    this.p = this.p.filter(q => q.life > 0 && q.y > 0);
    this.p.forEach(q => { const s = q.life > 0.66 ? 2 : q.life > 0.33 ? 3 : 4; x.globalAlpha = Math.min(0.85, q.life); R(x, q.x - s / 2, q.y - s / 2, s, s, C.smoke); });
    x.globalAlpha = 1;
  };
  function Fireflies(n, seed, area) { const r = px.rng(seed); this.f = []; for (let i = 0; i < n; i++) this.f.push({ x: area.x + r() * area.w, y: area.y + r() * area.h, ph: r() * 6, sp: 0.4 + r() * 0.6, area }); }
  Fireflies.prototype.draw = function (x, t) {
    this.f.forEach(f => {
      const X = f.x + Math.sin(t * 0.0006 * f.sp + f.ph) * 9, Y = f.y + Math.cos(t * 0.0009 * f.sp + f.ph * 2) * 5, on = Math.sin(t * 0.004 * f.sp + f.ph) > 0.1;
      if (on) { P(x, X, Y, '#fff2a0'); x.globalAlpha = 0.45; P(x, X - 1, Y, C.glow); P(x, X + 1, Y, C.glow); P(x, X, Y - 1, C.glow); P(x, X, Y + 1, C.glow); x.globalAlpha = 1; }
    });
  };
  function glow(x, cx, cy, r, a) { for (let k = r; k > 0; k -= 2) { x.globalAlpha = a * (1 - k / r) * 0.5; circ(x, cx, cy, k, C.glow); } x.globalAlpha = 1; }

  CST.scene = { C, R, P, box, tri, circ, dith, text, textW, sign, makeSky, makeStars, drawStars, moon, mountainHeights, drawMountains, hillHeights, drawHills, pine, roundTree, grassStrip, cottage, BUILD, Smoke, Fireflies, glow, lightWindow };
})();
