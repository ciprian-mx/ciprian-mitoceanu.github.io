/* Game: Penalty kick against a keeper that learns your habits (online frequency + order-1/2 Markov model). */
(function () {
  'use strict';
  const CST = window.CST, S = CST.scene;
  const ZN = ['top left', 'top middle', 'top right', 'bottom left', 'bottom middle', 'bottom right'];
  const G = { x0: 46, x1: 146, top: 30, bottom: 78 }; // goal mouth in canvas pixels
  const zc = z => ({ x: G.x0 + ((z % 3) + 0.5) * (G.x1 - G.x0) / 3, y: G.top + (Math.floor(z / 3) + 0.5) * (G.bottom - G.top) / 2 });

  function Model() {
    this.freq = Array(6).fill(1); this.b1 = {}; this.b2 = {}; this.hist = [];
  }
  Model.prototype.predict = function () {
    const norm = a => { const s = a.reduce((x, y) => x + y, 0); return a.map(v => v / s); };
    const parts = [[norm(this.freq), 0.3]];
    const h = this.hist, n = h.length;
    if (n >= 1 && this.b1[h[n - 1]]) parts.push([norm(this.b1[h[n - 1]]), 0.35]);
    if (n >= 2 && this.b2[h[n - 2] + ',' + h[n - 1]]) parts.push([norm(this.b2[h[n - 2] + ',' + h[n - 1]]), 0.45]);
    const w = parts.reduce((s, p) => s + p[1], 0), out = Array(6).fill(0);
    parts.forEach(([p, k]) => p.forEach((v, i) => { out[i] += v * k / w; }));
    return out;
  };
  Model.prototype.learn = function (z) {
    const h = this.hist, n = h.length;
    this.freq[z]++;
    if (n >= 1) { const k = h[n - 1]; (this.b1[k] = this.b1[k] || Array(6).fill(0.5))[z]++; }
    if (n >= 2) { const k = h[n - 2] + ',' + h[n - 1]; (this.b2[k] = this.b2[k] || Array(6).fill(0.5))[z]++; }
    h.push(z);
  };

  function drawKeeper(x, X, Y, dive) { // feet at (X,Y); dive: {dx,dy,arms}
    const c = { shirt: '#ffd23f', shirtD: '#c99a12', glove: '#56d06b', skin: '#f2c4a0', short: '#222433', hair: '#3e2318', ink: '#1d1a2b' };
    const bx = Math.round(X + (dive ? dive.dx : 0)), by = Math.round(Y + (dive ? dive.dy : 0));
    S.R(x, bx - 3, by - 18, 7, 1, c.ink); S.R(x, bx - 3, by - 17, 7, 4, c.skin); S.R(x, bx - 3, by - 18, 7, 2, c.hair); S.P(x, bx + 1, by - 16, c.ink); S.P(x, bx - 1, by - 16, c.ink);
    S.R(x, bx - 4, by - 13, 9, 7, c.shirt); S.R(x, bx - 4, by - 7, 9, 1, c.shirtD); S.R(x, bx - 4, by - 6, 9, 3, c.short); S.R(x, bx - 3, by - 3, 2, 3, c.skin); S.R(x, bx + 2, by - 3, 2, 3, c.skin);
    if (!dive || !dive.arms) { S.R(x, bx - 6, by - 13, 2, 5, c.shirt); S.R(x, bx + 5, by - 13, 2, 5, c.shirt); S.R(x, bx - 6, by - 8, 2, 2, c.glove); S.R(x, bx + 5, by - 8, 2, 2, c.glove); }
    else { const s = dive.arms; S.R(x, bx + (s > 0 ? 5 : -12), by - 15, 8, 2, c.shirt); S.R(x, bx + (s > 0 ? 12 : -14), by - 16, 3, 3, c.glove); S.R(x, bx + (s > 0 ? -6 : 5), by - 12, 2, 4, c.shirt); }
  }

  (CST.gameDefs = CST.gameDefs || {}).penalty = {
    title: 'Penalty kick', size: 'wide',
    mount(body) {
      body.innerHTML = `
        <div class="game">
          <p class="game__intro">Ten shots. The goalkeeper starts clueless and learns your habits as you go. Click a corner, or press <kbd>1</kbd> to <kbd>6</kbd>.</p>
          <div class="game__hud"><span>Shot <output data-shot>1</output> of 10</span><span>You <output data-you>0</output> : <output data-gk>0</output> Keeper</span></div>
          <div class="game__screen"><canvas class="px" width="192" height="112"></canvas><div class="pk__zones" role="group" aria-label="Pick a corner"></div></div>
          <p class="game__msg" role="status" aria-live="polite">Pick a corner.</p>
          <div class="game__row"><button class="btn btn--small" type="button" data-again hidden>Play again</button><label class="check"><input type="checkbox" data-mind> Show what the keeper believes</label></div>
          <p class="game__note">The keeper is a tiny online model. It counts where you shoot and what you tend to do after your last one and two shots (frequency plus first and second-order Markov chains, with smoothing), then dives where you are most likely to go. Nothing is pre-trained: you are the dataset.</p>
        </div>`;
      const cv = body.querySelector('canvas'), x = cv.getContext('2d'), zones = body.querySelector('.pk__zones');
      const out = k => body.querySelector('[data-' + k + ']'), msg = body.querySelector('.game__msg'), again = out('again'), mind = out('mind');
      let model, shot, you, gk, anim = null, last = null, saves = 0;
      // zone buttons positioned over the goal
      ZN.forEach((n, i) => { const b = CST.el('button', { type: 'button', 'aria-label': 'Shoot ' + n, 'data-z': String(i) }); zones.appendChild(b); });
      Object.assign(zones.style, { left: (G.x0 / 192 * 100) + '%', top: (G.top / 112 * 100) + '%', width: ((G.x1 - G.x0) / 192 * 100) + '%', height: ((G.bottom - G.top) / 112 * 100) + '%' });
      function reset() { model = new Model(); shot = 0; you = 0; gk = 0; saves = 0; last = null; again.hidden = true; zones.classList.remove('is-locked'); hud(); msg.textContent = 'Pick a corner.'; draw(); belief(); }
      function hud() { out('shot').textContent = Math.min(10, shot + 1); out('you').textContent = you; out('gk').textContent = gk; }
      function belief() {
        const p = model.predict();
        zones.querySelectorAll('button').forEach((b, i) => { if (mind.checked) b.dataset.p = Math.round(p[i] * 100) + '%'; else delete b.dataset.p; });
      }
      mind.addEventListener('change', belief);
      function draw(t) {
        S.R(x, 0, 0, 192, 112, '#10142f');
        for (let i = 0; i < 192; i += 3) { const h = 6 + ((i * 7) % 5); S.R(x, i, 18 - h, 2, h, '#1b2048'); if ((i * 13) % 7 === 0) S.P(x, i, 18 - h - 1, '#ffc65c'); }
        S.R(x, 0, 18, 192, 3, '#262c5c');
        S.R(x, 0, 21, 192, 1, '#2e3568');
        for (let j = 78; j < 112; j++) S.R(x, 0, j, 192, 1, Math.floor((j - 78) / 6) % 2 ? '#2f6b36' : '#357a3c');
        S.R(x, 0, 21, 192, 57, '#2a5d34');
        for (let j = G.top + 2; j < G.bottom; j += 3) for (let i = G.x0 + 2; i < G.x1 - 1; i += 3) S.P(x, i + (j % 2), j, '#b9c3dc');
        S.R(x, G.x0 - 2, G.top - 2, G.x1 - G.x0 + 4, 2, '#f1f3f8'); S.R(x, G.x0 - 2, G.top, 2, G.bottom - G.top, '#f1f3f8'); S.R(x, G.x1, G.top, 2, G.bottom - G.top, '#f1f3f8');
        S.R(x, 20, 78, 152, 1, '#e9efe2'); S.R(x, 95, 101, 3, 1, '#e9efe2');
        S.glow(x, 12, 4, 10, 0.4); S.glow(x, 180, 4, 10, 0.4);
        const k = anim ? anim.k : 0;
        if (anim) {
          const kp = Math.min(1, k / 14), dz = zc(anim.dive), ox = (dz.x - 96) * kp, oy = (dz.y - 74) * kp * 0.8;
          drawKeeper(x, 96, 78, { dx: ox, dy: Math.min(0, oy), arms: kp > 0.2 ? Math.sign(ox || 1) : 0 });
          const bp = Math.min(1, k / 12), tz = zc(anim.zone), bx = 96 + (tz.x - 96) * bp, by = 104 + (tz.y - 104) * bp - Math.sin(bp * Math.PI) * 10, r = Math.round(3 - bp);
          S.circ(x, Math.round(bx), Math.round(by), Math.max(1, r), '#f1f3f8'); S.P(x, Math.round(bx), Math.round(by), '#1d1a2b');
        } else {
          drawKeeper(x, 96, 78, null); S.circ(x, 96, 104, 3, '#f1f3f8'); S.P(x, 96, 104, '#1d1a2b'); S.P(x, 95, 103, '#1d1a2b');
        }
        CST.px.draw(x, anim && k < 6 ? 'CIP_WALK1' : 'CIP_STAND', 70 + (anim ? Math.min(14, k * 3) : 0), 86, false);
      }
      function shoot(z) {
        if (anim || shot >= 10) return;
        const p = model.predict(); let dive = p.indexOf(Math.max(...p));
        if (Math.random() > 0.82) { let r = Math.random(), i = 0; while (i < 5 && (r -= p[i]) > 0) i++; dive = i; }
        if (model.hist.length === 0) dive = Math.floor(Math.random() * 6);
        const sameCol = dive % 3 === z % 3;
        const saved = dive === z || (sameCol && Math.random() < 0.25);
        if (dive === z) saves++;
        zones.classList.add('is-locked'); CST.sfx('click');
        anim = { k: 0, zone: z, dive };
        const tick = CST.tick(() => {
          anim.k++; draw();
          if (anim.k >= 18) {
            tick.destroy();
            model.learn(z); shot++;
            if (saved) { gk++; msg.textContent = `Saved! The keeper went ${ZN[dive]}.`; CST.sfx('save'); }
            else { you++; msg.textContent = `Goal! The keeper dived ${ZN[dive]}.`; CST.sfx('goal'); }
            hud(); belief();
            setTimeout(() => {
              anim = null; draw();
              if (shot >= 10) return end();
              zones.classList.remove('is-locked');
            }, CST.reduced() ? 200 : 900);
          }
        }, CST.reduced() ? 120 : 30);
        tick.start();
      }
      function end() {
        const verdict = you >= 8 ? 'Unpredictable. Have you considered becoming a random number generator?' : you >= 6 ? 'Solid. The keeper read you a few times, but not enough.' : 'The keeper figured you out. Humans are bad at being random, and models notice.';
        msg.textContent = `Final score: you ${you}, keeper ${gk}. It guessed your exact corner ${saves} times out of 10. ${verdict}`;
        again.hidden = false; again.focus();
      }
      zones.addEventListener('click', e => { const b = e.target.closest('button'); if (b) shoot(+b.dataset.z); });
      body.addEventListener('keydown', e => { if (/^[1-6]$/.test(e.key)) { e.preventDefault(); shoot(+e.key - 1); } });
      again.addEventListener('click', reset);
      reset();
      return () => {};
    }
  };
})();
