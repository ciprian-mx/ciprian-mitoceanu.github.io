/* Ciprian's String Theatre, core: settings, pixel helpers, ticker, sound, windows (booths on ropes), toasts, cursor fx, secrets, curtain transitions. */
(function () {
  'use strict';
  const CST = (window.CST = window.CST || {});
  const doc = document, root = doc.documentElement;

  /* ---------------- Settings ---------------- */
  const KEY = 'cst.settings.v1';
  const defaults = { sound: false, motion: 'auto', trail: true, guide: true };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { /* private mode */ }
  CST.settings = Object.assign({}, defaults, saved);
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  CST.reduced = () => CST.settings.motion === 'reduced' || (CST.settings.motion === 'auto' && mq.matches);
  CST.finePointer = window.matchMedia('(pointer: fine)').matches;
  function applySettings() {
    root.classList.toggle('reduce-motion', CST.reduced());
    if (doc.body) doc.body.classList.toggle('no-guide', !CST.settings.guide);
  }
  CST.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(CST.settings)); } catch (e) { /* ignore */ }
    applySettings();
    doc.dispatchEvent(new CustomEvent('cst:settings'));
  };
  if (mq.addEventListener) mq.addEventListener('change', CST.save);
  applySettings();
  if (!doc.body) doc.addEventListener('DOMContentLoaded', applySettings);
  CST.store = {
    get(k, d) { try { const v = localStorage.getItem('cst.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cst.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  CST.$ = (s, el) => (el || doc).querySelector(s);
  CST.$$ = (s, el) => Array.from((el || doc).querySelectorAll(s));
  CST.el = function (tag, attrs, html) {
    const e = doc.createElement(tag);
    if (attrs) for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k in e && k !== 'list' && typeof attrs[k] !== 'string') e[k] = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (html !== undefined) e.innerHTML = html;
    return e;
  };
  CST.headerH = () => { const h = doc.querySelector('.marquee'); return h ? h.offsetHeight : 0; };

  /* ---------------- Pixel helpers (the machines draw in pixels) ---------------- */
  const SP = window.CST_SPRITES || { pal: {}, sprites: {} };
  const cache = {};
  function rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  CST.px = {
    pal: SP.pal,
    rgb,
    canvas(w, h) { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; },
    grid(name) { return SP.sprites[name]; },
    sprite(name, flip) {
      const key = name + (flip ? ':f' : '');
      if (cache[key]) return cache[key];
      const g = SP.sprites[name];
      if (!g) return null;
      const c = this.canvas(g[0].length, g.length), x = c.getContext('2d');
      const img = x.createImageData(c.width, c.height);
      for (let y = 0; y < g.length; y++) for (let i = 0; i < g[y].length; i++) {
        const ch = g[y][i]; if (ch === '.') continue;
        const col = rgb(SP.pal[ch] || '#ff00ff'), xx = flip ? c.width - 1 - i : i, o = (y * c.width + xx) * 4;
        img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      cache[key] = c;
      return c;
    },
    draw(ctx, name, x, y, flip) { const s = this.sprite(name, flip); if (s) ctx.drawImage(s, Math.round(x), Math.round(y)); },
    rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
    /* Fit a low-res canvas to an element with an integer device-pixel scale. */
    fit(canvas, box, targetH, minScale) {
      const dpr = window.devicePixelRatio || 1;
      const w = box.clientWidth, h = box.clientHeight;
      let s = Math.max(minScale || 1, Math.round((h * dpr) / targetH));
      const lw = Math.ceil((w * dpr) / s), lh = Math.ceil((h * dpr) / s);
      if (canvas.width !== lw || canvas.height !== lh) { canvas.width = lw; canvas.height = lh; }
      canvas.style.width = (lw * s) / dpr + 'px'; canvas.style.height = (lh * s) / dpr + 'px';
      return { w: lw, h: lh, scale: s / dpr };
    }
  };
  /* Size a smooth (non-pixel) canvas to its box at a capped device-pixel ratio. */
  CST.hidpi = function (canvas, w, h, cap) {
    const dpr = Math.min(cap || 2, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    return dpr;
  };

  /* ---------------- Ticker: one RAF, per-subscriber fps ---------------- */
  const subs = new Set(); let rafId = 0, last = 0;
  function loop(t) {
    rafId = 0;
    const dt = last ? Math.min(100, t - last) : 16; last = t;
    subs.forEach(s => { if (!s.on) return; s.acc += dt; if (s.acc >= s.step) { const d = s.acc; s.acc = s.step ? s.acc % s.step : 0; s.fn(d, t); } });
    if ([...subs].some(s => s.on)) rafId = requestAnimationFrame(loop); else last = 0;
  }
  CST.tick = function (fn, fps) {
    const s = { fn, step: fps ? 1000 / fps : 0, acc: 0, on: false };
    subs.add(s);
    return {
      start() { if (!s.on) { s.on = true; if (!rafId) rafId = requestAnimationFrame(loop); } },
      stop() { s.on = false; },
      get running() { return s.on; },
      destroy() { s.on = false; subs.delete(s); }
    };
  };

  /* ---------------- Sound (a tiny synth; off by default) ---------------- */
  let ac = null;
  // [type, f0, f1, start, dur, vol]; for noise, f0/f1 sweep a low-pass filter
  const SND = {
    blip: [['square', 880, 880, 0, 0.05, 0.035]],
    click: [['square', 620, 480, 0, 0.04, 0.03]],
    open: [['triangle', 392, 392, 0, 0.09, 0.05], ['triangle', 587, 587, 0.08, 0.12, 0.05]],
    close: [['triangle', 587, 587, 0, 0.07, 0.045], ['triangle', 392, 392, 0.07, 0.1, 0.045]],
    coin: [['square', 988, 988, 0, 0.07, 0.035], ['square', 1319, 1319, 0.07, 0.22, 0.035]],
    error: [['sawtooth', 220, 110, 0, 0.25, 0.035]],
    jump: [['square', 280, 720, 0, 0.12, 0.03]],
    goal: [['square', 523, 523, 0, 0.08, 0.035], ['square', 659, 659, 0.08, 0.08, 0.035], ['square', 784, 784, 0.16, 0.22, 0.035]],
    save: [['triangle', 300, 120, 0, 0.2, 0.06]],
    power: [['sawtooth', 70, 520, 0, 0.35, 0.03]],
    noise: [['noise', 0, 0, 0, 0.22, 0.05]],
    squeak: [['sine', 1800, 2700, 0, 0.07, 0.05], ['sine', 2100, 3100, 0.1, 0.06, 0.04]],
    step: [['noise', 0, 0, 0, 0.03, 0.02]],
    whoosh: [['noise', 200, 2200, 0, 0.8, 0.06], ['noise', 2200, 300, 0.55, 0.9, 0.05]],
    pluck: [['triangle', 392, 386, 0, 0.3, 0.06], ['sine', 784, 780, 0, 0.15, 0.02]],
    tada: [['square', 523, 523, 0, 0.1, 0.03], ['square', 659, 659, 0.1, 0.1, 0.03], ['square', 784, 784, 0.2, 0.1, 0.03], ['square', 1047, 1047, 0.3, 0.45, 0.035]],
    bell: [['sine', 1320, 1300, 0, 0.7, 0.05], ['sine', 2640, 2600, 0, 0.3, 0.02]],
    gavel: [['square', 160, 80, 0, 0.09, 0.06], ['noise', 900, 200, 0, 0.07, 0.05]],
    ring: [['sine', 880, 880, 0, 0.1, 0.04], ['sine', 1100, 1100, 0.1, 0.1, 0.04], ['sine', 880, 880, 0.2, 0.1, 0.04], ['sine', 1100, 1100, 0.3, 0.1, 0.04]],
    drip: [['sine', 700, 1500, 0, 0.09, 0.05]],
    zap: [['sawtooth', 1400, 180, 0, 0.16, 0.03]],
    thud: [['sine', 150, 55, 0, 0.14, 0.08]],
    boo: [['sawtooth', 180, 120, 0, 0.35, 0.03], ['sawtooth', 150, 100, 0.05, 0.35, 0.025]]
  };
  CST.sfx = function (name) {
    if (!CST.settings.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + 0.01;
    const noise = (st, dur, vol, f0, f1) => {
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t0 + st); g.gain.exponentialRampToValueAtTime(vol, t0 + st + Math.min(0.05, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + st + dur);
      const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(); src.buffer = b;
      if (f0) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t0 + st); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + st + dur); src.connect(f); f.connect(g); }
      else src.connect(g);
      g.connect(ac.destination); src.start(t0 + st);
    };
    if (name === 'applause') { // many little claps
      for (let i = 0; i < 46; i++) { const st = Math.random() * 1.5; noise(st, 0.03 + Math.random() * 0.03, 0.02 + Math.random() * 0.03, 2600 + Math.random() * 1800, 900); }
      return;
    }
    (SND[name] || SND.blip).forEach(([type, f0, f1, st, dur, vol]) => {
      if (type === 'noise') return noise(st, dur, vol, f0, f1);
      const g = ac.createGain(); g.gain.setValueAtTime(vol, t0 + st); g.gain.exponentialRampToValueAtTime(0.0001, t0 + st + dur); g.connect(ac.destination);
      const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0 + st);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + st + dur); o.connect(g); o.start(t0 + st); o.stop(t0 + st + dur + 0.02);
    });
  };

  /* ---------------- Toast ---------------- */
  let toastEl, toastTimer;
  CST.toast = function (text, icon) {
    if (!toastEl) { toastEl = CST.el('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }); toastEl.hidden = true; doc.body.appendChild(toastEl); }
    toastEl.innerHTML = (icon ? '<img src="' + icon + '" alt="">' : '') + '<span></span>';
    toastEl.querySelector('span').textContent = text;
    toastEl.hidden = false; clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3800);
  };

  /* ---------------- Curtain transition (full screen) ---------------- */
  CST.curtain = function (shut, cb) {
    const fx = doc.querySelector('.curtain-fx');
    if (!fx || CST.reduced()) { if (fx && !shut) fx.classList.remove('is-on', 'is-shut'); if (cb) cb(); return; }
    if (shut) {
      fx.classList.add('is-on'); fx.getBoundingClientRect(); fx.classList.add('is-shut'); CST.sfx('whoosh');
      setTimeout(() => cb && cb(), 520);
    } else {
      fx.classList.remove('is-shut'); setTimeout(() => { fx.classList.remove('is-on'); cb && cb(); }, 520);
    }
  };

  /* ---------------- Windows: booths that fly in on ropes ---------------- */
  const stack = []; let layer, uid = 0;
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
  function setInert(on) {
    Array.from(doc.body.children).forEach(c => {
      if (c === layer || c.classList.contains('toast') || c.classList.contains('fx-canvas') || c.classList.contains('gus-runner')) return;
      if (on) { if (!c.hasAttribute('inert')) { c.setAttribute('inert', ''); c.dataset.cstInert = '1'; } }
      else if (c.dataset.cstInert) { c.removeAttribute('inert'); delete c.dataset.cstInert; }
    });
  }
  CST.win = {
    get stack() { return stack; },
    open(o) {
      if (!layer) { layer = CST.el('div', { class: 'win-layer' }); doc.body.appendChild(layer); }
      const id = 'win-' + (++uid);
      const opener = doc.activeElement;
      const backdrop = CST.el('div', { class: 'win-backdrop' });
      const w = CST.el('div', { class: 'win' + (o.size ? ' win--' + o.size : '') + (o.className ? ' ' + o.className : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id + '-t', tabindex: '-1' });
      w.innerHTML = `<div class="win__bar"><span class="win__title" id="${id}-t"></span><button class="win__close" type="button" aria-label="Close"></button></div><div class="win__body"></div>`;
      w.querySelector('.win__title').textContent = o.title || 'Window';
      const body = w.querySelector('.win__body');
      if (typeof o.body === 'string') body.innerHTML = o.body; else if (o.body) body.appendChild(o.body);
      layer.appendChild(backdrop); layer.appendChild(w);
      let dragged = false;
      const place = () => {
        if (innerWidth <= 640 || dragged) return;
        const ww = w.offsetWidth, wh = w.offsetHeight, top = CST.headerH() + 22;
        w.style.left = Math.max(12, (innerWidth - ww) / 2) + 'px';
        w.style.top = Math.max(top, Math.min((innerHeight - wh) / 2 + 16, innerHeight - wh - 12)) + 'px';
      };
      place();
      if (window.ResizeObserver) new ResizeObserver(() => place()).observe(w);
      const api = { el: w, body, close, place, id };
      stack.push(api);
      setInert(true); root.classList.add('win-open');
      // drag by the valance
      const bar = w.querySelector('.win__bar');
      bar.addEventListener('pointerdown', e => {
        if (e.target.closest('.win__close') || innerWidth <= 640) return;
        const sx = e.clientX, sy = e.clientY, ox = w.offsetLeft, oy = w.offsetTop; dragged = true; w.classList.add('is-free');
        bar.setPointerCapture(e.pointerId);
        const mv = ev => {
          w.style.left = Math.min(innerWidth - 80, Math.max(-w.offsetWidth + 80, ox + ev.clientX - sx)) + 'px';
          w.style.top = Math.min(innerHeight - 40, Math.max(CST.headerH(), oy + ev.clientY - sy)) + 'px';
        };
        const up = () => { bar.removeEventListener('pointermove', mv); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); };
        bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
      });
      w.querySelector('.win__close').addEventListener('click', () => close());
      if (o.dismissable !== false) backdrop.addEventListener('click', () => close());
      w.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.stopPropagation(); close(); }
        else if (e.key === 'Tab') {
          const f = CST.$$(FOCUSABLE, w).filter(x => x.offsetParent !== null);
          if (!f.length) { e.preventDefault(); return; }
          const first = f[0], lastF = f[f.length - 1];
          if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); lastF.focus(); }
          else if (!e.shiftKey && doc.activeElement === lastF) { e.preventDefault(); first.focus(); }
        }
      });
      const focusIn = () => { const target = o.focus ? CST.$(o.focus, w) : null; (target || CST.$(FOCUSABLE, body) || w).focus({ preventScroll: true }); if (o.onOpen) o.onOpen(api); };
      if (!CST.reduced() && w.animate && innerWidth > 640) {
        w.animate([{ transform: 'translateY(-115vh)' }, { transform: 'translateY(14px)', offset: 0.72 }, { transform: 'translateY(-5px)', offset: 0.86 }, { transform: 'none' }], { duration: 640, easing: 'cubic-bezier(.3,.7,.4,1)' });
        backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
        setTimeout(focusIn, 60);
      } else focusIn();
      CST.sfx('open');
      let closed = false;
      function close() {
        if (closed) return; closed = true;
        if (o.onClose) try { o.onClose(); } catch (e) { console.error(e); }
        const finish = () => {
          backdrop.remove(); w.remove();
          stack.splice(stack.indexOf(api), 1);
          if (!stack.length) { setInert(false); root.classList.remove('win-open'); }
          if (opener && opener.focus && doc.contains(opener)) opener.focus({ preventScroll: true });
        };
        CST.sfx('close');
        if (!CST.reduced() && w.animate && innerWidth > 640) {
          w.animate([{ transform: 'none' }, { transform: 'translateY(-115vh)' }], { duration: 340, easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards' });
          backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 340, fill: 'forwards' });
          setTimeout(finish, 330);
        } else finish();
      }
      return api;
    },
    closeAll() { while (stack.length) stack[stack.length - 1].close(); }
  };
  addEventListener('resize', () => stack.forEach(s => s.place && s.place()));
  doc.addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) { e.preventDefault(); stack[stack.length - 1].close(); } });
  doc.addEventListener('focusout', () => setTimeout(() => {
    const top = stack[stack.length - 1]; if (!top) return;
    if (!doc.activeElement || doc.activeElement === doc.body) { const f = CST.$(FOCUSABLE, top.body); (f || top.el).focus({ preventScroll: true }); }
  }, 0));

  /* ---------------- Secrets: typed words & Konami ---------------- */
  const secrets = []; let buf = '';
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let kpos = 0;
  CST.onSecret = (word, fn) => secrets.push([word, fn]);
  doc.addEventListener('keydown', e => {
    const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    kpos = (k === KONAMI[kpos]) ? kpos + 1 : (k === KONAMI[0] ? 1 : 0);
    if (kpos === KONAMI.length) { kpos = 0; secrets.filter(s => s[0] === 'konami').forEach(s => s[1]()); }
    if (e.key.length === 1) { buf = (buf + k).slice(-16); secrets.forEach(([w, fn]) => { if (w !== 'konami' && buf.endsWith(w)) { buf = ''; fn(); } }); }
  });

  /* ---------------- Cursor FX: click sparks + a binary trail ---------------- */
  (function () {
    if (!CST.finePointer) return;
    const c = CST.el('canvas', { class: 'fx-canvas', 'aria-hidden': 'true' });
    const add = () => doc.body.appendChild(c); if (doc.body) add(); else doc.addEventListener('DOMContentLoaded', add);
    const x = c.getContext('2d'); let parts = [], lx = 0, ly = 0, dist = 0, running = false;
    const dpr = () => Math.min(2, window.devicePixelRatio || 1);
    function size() { c.width = innerWidth * dpr(); c.height = innerHeight * dpr(); c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px'; }
    size(); addEventListener('resize', size);
    const COLORS = ['#ffe39a', '#f3e5c7', '#e3ae47', '#b3303a'];
    function kick() { if (!running) { running = true; requestAnimationFrame(step); } }
    function step() {
      const d = dpr(); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
      x.font = '14px VT323, monospace';
      parts = parts.filter(p => (p.life -= 1) > 0);
      parts.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.vy += p.g; const a = p.life / p.max;
        x.globalAlpha = a; x.fillStyle = p.c;
        if (p.ch) x.fillText(p.ch, p.x, p.y); else x.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      });
      x.globalAlpha = 1;
      if (parts.length) requestAnimationFrame(step); else { running = false; x.clearRect(0, 0, innerWidth, innerHeight); }
    }
    CST.sparks = function (cx, cy, n, colors) {
      if (CST.reduced()) return;
      for (let i = 0; i < (n || 10); i++) { const a = (i / (n || 10)) * Math.PI * 2; parts.push({ x: cx, y: cy, vx: Math.cos(a) * 2.4, vy: Math.sin(a) * 2.4 - 0.8, g: 0.12, s: 3, c: (colors || COLORS)[i % (colors || COLORS).length], life: 24, max: 24 }); }
      kick();
    };
    addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') CST.sparks(e.clientX, e.clientY, 10); }, { passive: true });
    addEventListener('pointermove', e => {
      if (CST.reduced() || !CST.settings.trail || e.pointerType !== 'mouse') return;
      dist += Math.hypot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY;
      if (dist > 46) { dist = 0; parts.push({ x: e.clientX + 10, y: e.clientY + 22, vx: 0, vy: 0.35, g: 0, ch: Math.random() < 0.5 ? '0' : '1', c: '#ffe39a', life: 34, max: 34 }); kick(); }
    }, { passive: true });
  })();

  /* ---------------- System windows ---------------- */
  CST.openControlPanel = function () {
    const s = CST.settings;
    const body = CST.el('form', { class: 'cpanel' });
    body.innerHTML = `
      <p>Tune the theatre to taste. Settings stay in this browser.</p>
      <div class="field"><label for="cp-sound">Sound effects<small>Curtains, applause and the odd squeak. Off by default.</small></label><input class="switch" type="checkbox" id="cp-sound" ${s.sound ? 'checked' : ''}></div>
      <div class="field"><span id="cp-motion-l">Animation<small>Auto follows your system setting.</small></span>
        <div class="seg" role="radiogroup" aria-labelledby="cp-motion-l">
          ${['auto', 'full', 'reduced'].map(v => `<label><input type="radio" name="motion" value="${v}" ${s.motion === v ? 'checked' : ''}>${v[0].toUpperCase() + v.slice(1)}</label>`).join('')}
        </div></div>
      <div class="field"><label for="cp-trail">Cursor trail<small>Little ones and zeros behind your mouse.</small></label><input class="switch" type="checkbox" id="cp-trail" ${s.trail ? 'checked' : ''}></div>
      <div class="field"><label for="cp-guide">Little me<small>The marionette who hangs by the right edge and comments.</small></label><input class="switch" type="checkbox" id="cp-guide" ${s.guide ? 'checked' : ''}></div>`;
    body.addEventListener('change', () => {
      s.sound = CST.$('#cp-sound', body).checked; s.trail = CST.$('#cp-trail', body).checked; s.guide = CST.$('#cp-guide', body).checked;
      s.motion = (CST.$('input[name=motion]:checked', body) || {}).value || 'auto';
      CST.save(); CST.sfx('click');
    });
    body.addEventListener('submit', e => e.preventDefault());
    CST.win.open({ title: 'Settings', body, size: 'narrow' });
  };
  CST.openAbout = function () {
    CST.win.open({
      title: 'About this theatre', size: 'narrow',
      body: `<h2>Ciprian's String Theatre</h2><p style="margin-top:-.2rem;font-style:italic">Machines and AI agents, performing on strings. Open every night.</p>
      <dl class="sysinfo">
        <dt>Venue</dt><dd>Your browser, front row</dd>
        <dt>Cast</dt><dd>Four marionettes, one AI agent, one hamster</dd>
        <dt>Strings</dt><dd>Six per puppet, solved 840 times a second</dd>
        <dt>Rehearsal</dt><dd>100 epochs before every show</dd>
        <dt>Built with</dt><dd>HTML, CSS and plain JavaScript. No frameworks were harmed.</dd>
        <dt>Fonts</dt><dd>Rye, Alegreya, VT323 and Pixelify Sans (SIL Open Font License)</dd>
      </dl>`
    });
  };
})();
