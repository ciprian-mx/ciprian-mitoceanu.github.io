/* Game: Distillery (LunarAI). A big teacher model drips synthetic examples. Catch the golden ones in your student flask,
   dodge the hallucinations, call the LLM judge to zap bad drops, and bottle a small model. Quality vs cost is plotted
   for every run, so you can see your students improve. */
(function () {
  'use strict';
  const CST = window.CST, S = CST.scene;
  const W = 256, H = 144, TIME = 30, FLOOR = 118;
  const SIZES = {
    '1.5B': { w: 12, cap: 0.84, cost: 0.2, col: '#4fc3a8' },
    '3B': { w: 18, cap: 0.91, cost: 0.28, col: '#9fd3ff' },
    '8B': { w: 26, cap: 0.96, cost: 0.4, col: '#ffd45c' }
  };
  const runs = []; // quality/cost of every run this visit

  (CST.gameDefs = CST.gameDefs || {}).distill = {
    title: 'Distillery', size: 'wide',
    mount(body) {
      body.innerHTML = `
        <div class="game ds">
          <p class="game__intro">Catch the teacher's good examples, dodge the hallucinations, then bottle a small model.</p>
          <div class="ds__pick" role="radiogroup" aria-label="Student size">
            ${Object.keys(SIZES).map((k, i) => `<label class="ds__size"><input type="radio" name="ds-size" value="${k}" ${i === 1 ? 'checked' : ''}><span class="ds__flask" style="--w:${SIZES[k].w}px;--c:${SIZES[k].col}"></span><strong>${k}</strong><small>${k === '1.5B' ? 'cheapest, learns least' : k === '3B' ? 'the sensible one' : 'smartest, costs most'}</small></label>`).join('')}
          </div>
          <div class="game__hud"><span>Quality <output data-q>0%</output></span><span>Time <output data-t>${TIME}s</output></span><span>Judge <output data-j>ready</output></span></div>
          <div class="game__screen ds__screen"><canvas class="px" width="${W}" height="${H}"></canvas></div>
          <p class="game__msg" role="status" aria-live="polite">Pick a student size, then start.</p>
          <div class="game__keys">
            <button class="btn btn--primary" type="button" data-start>Start distilling</button>
            <button class="btn" type="button" data-left aria-label="Move left" hidden>&#9664;</button>
            <button class="btn btn--velvet" type="button" data-judge hidden>Call the judge <kbd>Space</kbd></button>
            <button class="btn" type="button" data-right aria-label="Move right" hidden>&#9654;</button>
          </div>
          <p class="game__note">LunarAI distills a small model for one task from a frontier LLM: synthetic examples, an LLM-as-a-judge to throw out the bad ones, then a package that runs locally. Bigger students learn more but cost more to run. Move with the arrow keys, or drag on the screen.</p>
        </div>`;
      const cv = body.querySelector('canvas'), x = cv.getContext('2d'), msg = body.querySelector('.game__msg');
      const q = k => body.querySelector('[data-' + k + ']'), startB = q('start'), judgeB = q('judge'), leftB = q('left'), rightB = q('right');
      let st = null, keys = { l: false, r: false };
      const tick = CST.tick((dt, t) => { step(Math.min(0.05, dt / 1000), t); draw(t); }, 60);

      function size() { return (body.querySelector('input[name=ds-size]:checked') || {}).value || '3B'; }
      function start() {
        const sz = size(), spec = SIZES[sz];
        st = { sz, spec, pops: [], x: 96, q: 0.08, curve: [0.08], drops: [], sparks: [], time: TIME, judge: 0, caught: 0, bad: 0, zapped: 0, spawn: 0, teacherX: W / 2, over: false, bottle: 0, t0: performance.now() };
        startB.hidden = true; judgeB.hidden = false; leftB.hidden = rightB.hidden = !matchMedia('(pointer: coarse)').matches;
        body.querySelectorAll('input[name=ds-size]').forEach(i => { i.disabled = true; });
        msg.textContent = `Distilling a ${sz} student. Catch the gold, dodge the purple.`;
        tick.start(); judgeB.focus({ preventScroll: true });
        CST.sfx('pluck');
      }
      function hud() {
        if (!st) return;
        q('q').textContent = Math.round(st.q * 100) + '%'; q('t').textContent = Math.ceil(st.time) + 's';
        q('j').textContent = st.judge > 0 ? 'in ' + Math.ceil(st.judge) + 's' : 'ready';
        judgeB.disabled = st.judge > 0 || st.over;
      }
      function judge() {
        if (!st || st.over || st.judge > 0) return;
        st.judge = 5; let n = 0;
        st.drops.forEach(d => { if (d.bad && !d.dead) { d.dead = true; n++; for (let i = 0; i < 6; i++) st.sparks.push({ x: d.x, y: d.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, l: 0.5, c: '#ffe08a' }); } });
        st.zapped += n; st.gavel = 0.4; CST.sfx('gavel');
        msg.textContent = n ? `The judge threw out ${n} hallucination${n > 1 ? 's' : ''}.` : 'The judge found nothing to throw out. Yet.';
        hud();
      }
      function step(dt) {
        if (!st) return;
        if (st.over) { st.bottle = Math.min(1, st.bottle + dt * 0.8); st.sparks.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.l -= dt; }); st.sparks = st.sparks.filter(s => s.l > 0); return; }
        st.time -= dt; st.judge = Math.max(0, st.judge - dt); if (st.gavel) st.gavel = Math.max(0, st.gavel - dt);
        // the teacher wanders and drips; it hallucinates more as it heats up
        const el = TIME - st.time; st.teacherX = 100 + Math.sin(el * 0.9) * 56 + Math.sin(el * 2.3) * 12;
        st.spawn -= dt;
        if (st.spawn <= 0) { st.spawn = 0.42 - Math.min(0.18, el * 0.005); const bad = Math.random() < 0.26 + el * 0.008; st.drops.push({ x: st.teacherX + (Math.random() - 0.5) * 10, y: 34, vy: 28 + Math.random() * 14, bad }); }
        const sp = 150 * dt; if (keys.l) st.x -= sp; if (keys.r) st.x += sp; st.x = Math.max(st.spec.w / 2 + 4, Math.min(182 - st.spec.w / 2, st.x));
        const half = st.spec.w / 2 + 2;
        st.drops.forEach(d => {
          if (d.dead) return; d.vy += 40 * dt; d.y += d.vy * dt;
          if (d.y >= FLOOR - 14 && d.y <= FLOOR - 6 && Math.abs(d.x - st.x) <= half) {
            d.dead = true;
            if (d.bad) { st.bad++; st.q = Math.max(0.02, st.q - 0.05); CST.sfx('error'); st.pops.push({ x: d.x, y: d.y - 8, s: '-5', c: '#c58bff', l: 0.8 }); for (let i = 0; i < 5; i++) st.sparks.push({ x: d.x, y: d.y, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, l: 0.5, c: '#a35bd6' }); }
            else { const g = (st.spec.cap - st.q) * 0.07; st.caught++; st.q += g; CST.sfx('drip'); st.pops.push({ x: d.x, y: d.y - 8, s: '+' + Math.max(1, Math.round(g * 100)), c: '#ffe08a', l: 0.8 }); st.sparks.push({ x: d.x, y: d.y, vx: 0, vy: -20, l: 0.4, c: '#ffe08a' }); }
          } else if (d.y > FLOOR) d.dead = true;
        });
        st.drops = st.drops.filter(d => !d.dead);
        st.sparks.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.l -= dt; }); st.sparks = st.sparks.filter(s => s.l > 0);
        st.pops.forEach(p => { p.y -= 14 * dt; p.l -= dt; }); st.pops = st.pops.filter(p => p.l > 0);
        if (Math.floor(el * 2) > st.curve.length - 1) st.curve.push(st.q);
        hud();
        if (st.time <= 0) finish();
      }
      function finish() {
        st.over = true; st.time = 0; st.drops = []; hud(); judgeB.hidden = leftB.hidden = rightB.hidden = true;
        const quality = Math.round(st.q * 100), saved = Math.round((1 - st.spec.cost) * 100);
        runs.push({ q: st.q, cost: st.spec.cost, sz: st.sz });
        const best = runs.reduce((b, r) => (!b || r.q / (0.3 + r.cost) > b.q / (0.3 + b.cost) ? r : b), null);
        msg.textContent = `Bottled! Your ${st.sz} student reached ${quality}% of the teacher's quality and costs about ${saved}% less to run than the teacher. It learned from ${st.caught} good examples and swallowed ${st.bad} hallucinations.${runs.length > 1 ? ` Best run so far: the ${best.sz} one.` : ''}`;
        startB.hidden = false; startB.textContent = 'Distill another';
        body.querySelectorAll('input[name=ds-size]').forEach(i => { i.disabled = false; });
        CST.sfx('tada'); setTimeout(() => startB.focus({ preventScroll: true }), 50);
      }
      function draw(t) {
        S.R(x, 0, 0, W, H, '#140f22');
        for (let yy = 8; yy < FLOOR; yy += 12) for (let xx = (yy / 12) % 2 ? 0 : 12; xx < 216; xx += 24) S.R(x, xx, yy, 23, 11, '#181229');
        [[20, 64], [176, 52]].forEach(([sx, sy]) => { S.R(x, sx - 4, sy + 10, 36, 2, '#3a2414'); for (let k = 0; k < 4; k++) { S.R(x, sx + k * 8, sy + 2 + (k % 2) * 2, 6, 8 - (k % 2) * 2, ['#3d5a5a', '#4a3a6a', '#5a4a2a', '#2a4a3a'][k]); S.R(x, sx + k * 8 + 1, sy + 1 + (k % 2) * 2, 4, 1, '#6a7a8a'); } });
        // the teacher: a big bubbling flask on a burner, wandering along a rail
        const tx = Math.round(st ? st.teacherX : 100), glow = 0.5 + 0.5 * Math.sin(t / 200);
        S.R(x, 6, 3, 204, 2, '#5b3a21');
        S.R(x, tx - 1, 5, 2, 4, 'rgba(255,236,200,.6)');
        S.box(x, tx - 17, 9, 34, 24, '#d9ccf0'); S.R(x, tx - 15, 18, 30, 14, glow > 0.5 ? '#9b6be0' : '#8e5cc9'); S.R(x, tx - 15, 18, 30, 1, '#c9a8ff');
        for (let k = 0; k < 3; k++) { const by = 31 - ((t / 40 + k * 5) % 12); S.P(x, tx - 9 + k * 8, Math.round(by), '#e6d4ff'); }
        S.R(x, tx - 3, 33, 6, 3, '#c3cad8'); S.P(x, tx - 1, 36 + (Math.floor(t / 120) % 2), '#ffd45c');
        S.box(x, tx - 16, 10, 32, 8, '#f5e6c4'); S.text(x, 'TEACHER', tx - 13, 11, '#2a1e17');
        // drops
        if (st) st.drops.forEach(d => {
          const X = Math.round(d.x), Y = Math.round(d.y);
          if (d.bad) { S.R(x, X - 2, Y - 2, 5, 5, '#6b3a8e'); S.R(x, X - 1, Y - 3, 3, 1, '#6b3a8e'); S.P(x, X - 1, Y - 1, '#1d1a2b'); S.P(x, X + 1, Y - 1, '#1d1a2b'); S.R(x, X - 1, Y + 1, 3, 1, '#1d1a2b'); }
          else { S.R(x, X - 2, Y - 1, 5, 4, '#ffd45c'); S.R(x, X - 1, Y - 3, 3, 2, '#ffd45c'); S.P(x, X - 1, Y - 1, '#fff6c8'); }
        });
        // floor + the student flask
        S.R(x, 0, FLOOR, 216, H - FLOOR, '#2a1b12'); S.R(x, 0, FLOOR, 216, 1, '#5b3a21');
        if (st) {
          const spec = st.spec, X = Math.round(st.x), w = spec.w, top = FLOOR - 16, lvl = Math.round(st.q * 12);
          if (!st.over || st.bottle < 1) {
            S.box(x, X - w / 2, top, w, 16, '#e6f7f2'); S.R(x, X - w / 2 + 1, FLOOR - 1 - lvl, w - 2, lvl, spec.col);
            S.R(x, X - 3, top - 4, 6, 5, '#e6f7f2'); S.R(x, X - 3, top - 4, 6, 1, '#1d1a2b');
            const happy = st.q > 0.6; S.P(x, X - 2, top + 5, '#1d1a2b'); S.P(x, X + 2, top + 5, '#1d1a2b'); if (happy) { S.P(x, X - 1, top + 8, '#1d1a2b'); S.P(x, X, top + 9, '#1d1a2b'); S.P(x, X + 1, top + 8, '#1d1a2b'); } else S.R(x, X - 1, top + 8, 3, 1, '#1d1a2b');
            if (st.q > 0.8) { S.R(x, X - 4, top + 4, 3, 3, 'rgba(0,0,0,0)'); S.R(x, X - 4, top + 4, 3, 1, '#1d1a2b'); S.R(x, X + 1, top + 4, 3, 1, '#1d1a2b'); }
            S.text(x, st.sz, X - S.textW(st.sz) / 2, FLOOR + 4, '#f5e6c4');
          }
          if (st.over) { // corked, labelled, crated: ready to run locally
            const e = st.bottle, cy = Math.round(FLOOR - 16 - 10 * (1 - e));
            S.R(x, X - 3, cy - 4, 6, 3, '#a8703a');
            if (e > 0.5) { S.box(x, X - 14, FLOOR - 6, 28, 12, '#a8703a'); S.R(x, X - 12, FLOOR - 3, 24, 1, '#7a4a26'); S.text(x, 'LOCAL', X - 10, FLOOR - 1, '#2a1e17'); }
          }
          // the judge, with a gavel
          const gx = 196, gy = 98, hit = st.gavel > 0;
          S.box(x, gx - 6, gy - 14, 12, 12, '#f0c9aa'); S.R(x, gx - 7, gy - 16, 14, 4, '#eceae4'); S.P(x, gx - 2, gy - 9, '#1d1a2b'); S.P(x, gx + 2, gy - 9, '#1d1a2b');
          S.box(x, gx - 8, gy - 2, 16, 14, '#1d1a2b'); S.R(x, gx - 1, gy, 2, 8, '#ffffff');
          S.R(x, gx + 8, gy - (hit ? 2 : 8), 8, 3, '#7a4a26'); S.R(x, gx + 11, gy - (hit ? 2 : 8), 2, 8, '#5a3a22');
          S.text(x, st.judge > 0 ? Math.ceil(st.judge) + 'S' : 'JUDGE', gx - 10, gy + 14, st.judge > 0 ? '#9a6a00' : '#ffe08a');
          st.sparks.forEach(s => S.P(x, Math.round(s.x), Math.round(s.y), s.c));
          st.pops.forEach(p => S.text(x, p.s, Math.round(p.x - S.textW(p.s) / 2), Math.round(p.y), p.c));
        }
        // quality gauge (right) with the student's ceiling
        const gx0 = 222; S.box(x, gx0, 8, 10, 106, '#1d1a2b', '#5b3a21');
        if (st) { const h = Math.round(st.q * 104), cap = Math.round(st.spec.cap * 104); S.R(x, gx0 + 1, 113 - h, 8, h, '#ffd45c'); S.R(x, gx0 - 2, 113 - cap, 14, 1, '#e05a4e'); }
        S.text(x, 'Q', gx0 + 3, 117, '#f5e6c4');
        // learning curve + runs so far (quality vs cost)
        const px0 = 236; S.text(x, 'RUNS', px0 - 2, 4, '#9a6a00');
        S.box(x, px0 - 2, 10, 20, 40, '#1d1a2b', '#3a2a10');
        runs.forEach((r, k) => { const rx = px0 + Math.round((r.cost - 0.15) / 0.3 * 15), ry = 48 - Math.round(r.q * 36); S.R(x, rx, ry, 2, 2, k === runs.length - 1 ? '#ffe08a' : '#9a6a00'); });
        if (st) { S.box(x, px0 - 2, 56, 20, 30, '#1d1a2b', '#3a2a10'); st.curve.forEach((v, k) => { if (k) S.P(x, px0 + Math.min(16, Math.round(k * 16 / (TIME * 2))), 84 - Math.round(v * 26), '#8dffa0'); }); S.text(x, 'LEARN', px0 - 3, 88, '#9a6a00'); }
        if (!st) { S.text(x, 'PICK A STUDENT', 60, 70, '#f5e6c4'); S.text(x, 'AND PRESS START', 58, 78, '#9a6a00'); }
      }
      // controls
      const down = e => {
        if (!st || st.over) return;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.l = true; e.preventDefault(); }
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.r = true; e.preventDefault(); }
        else if (e.key === ' ') { e.preventDefault(); judge(); }
      };
      const up = e => { if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = false; if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = false; };
      const unkey = CST.games.keys(body, down, up);
      const screen = body.querySelector('.ds__screen');
      const toX = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; };
      screen.addEventListener('pointerdown', e => { if (st && !st.over) { st.x = toX(e); screen.setPointerCapture(e.pointerId); } });
      screen.addEventListener('pointermove', e => { if (st && !st.over && (e.buttons || e.pointerType === 'mouse')) st.x = toX(e); });
      const hold = (b, k) => { b.addEventListener('pointerdown', e => { e.preventDefault(); keys[k] = true; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => { keys[k] = false; })); };
      hold(leftB, 'l'); hold(rightB, 'r');
      startB.addEventListener('click', start); judgeB.addEventListener('click', judge);
      tick.start(); draw(0); tick.stop();
      return () => { tick.destroy(); unkey(); };
    }
  };
})();
