/* Game: Risk gate (Synthetix Alpha). Three AI agents on strings pitch trades. The deterministic gate (YAML rules plus an
   idempotent engine) stamps out rule-breakers; you approve or veto the rest. Each agent's "says" vs "is" bars evolve
   as trades resolve, and your equity races a no-rules YOLO bot. */
(function () {
  'use strict';
  const CST = window.CST, S = CST.scene;
  const W = 256, H = 144, ROUNDS = 12, START = 10000, UNIT = 100, MAX_SIZE = 3, HALT_AT = START * 0.92;
  const AGENTS = [
    { id: 'momo', name: 'MOMO', col: '#4fc3a8', dark: '#2a7a6a', acc: 0.64, conf: [66, 74], size: [1, 3], x: 34 },
    { id: 'contra', name: 'CONTRA', col: '#a58be8', dark: '#5d4a9a', acc: 0.66, conf: [56, 64], size: [1, 2], x: 98 },
    { id: 'hype', name: 'HYPE', col: '#ff6a7d', dark: '#a8344a', acc: 0.36, conf: [95, 99], size: [2, 5], x: 162 }
  ];
  const GATE = { x0: 204, x1: 250, top: 45, bottom: 86 };
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const money = v => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US');

  // a schedule with the lesson baked in: Hype pitches often, oversizes and retries; the honest agents are right more often
  function schedule() {
    for (let tries = 0; tries < 400; tries++) {
      const rows = [], hits = { momo: [0, 0], contra: [0, 0], hype: [0, 0] }; let prev = null, oversize = 0, dupes = 0;
      for (let i = 0; i < ROUNDS; i++) {
        const r = Math.random(), a = r < 0.42 ? AGENTS[2] : r < 0.71 ? AGENTS[0] : AGENTS[1];
        const move = (Math.random() < 0.5 ? 1 : -1) * ri(1, 3);
        if (a.id === 'hype' && prev && prev.agent.id === 'hype' && Math.random() < 0.55) { rows.push(Object.assign({}, prev, { move, dupe: true })); dupes++; continue; }
        const right = Math.random() < a.acc, dir = right ? Math.sign(move) : -Math.sign(move), size = ri(a.size[0], a.size[1]);
        if (size > MAX_SIZE) oversize++;
        const row = { agent: a, dir, size, conf: ri(a.conf[0], a.conf[1]), move, id: '#' + ri(10, 99), dupe: false };
        rows.push(row); prev = row; hits[a.id][0] += right ? 1 : 0; hits[a.id][1]++;
      }
      const rate = k => hits[k][1] ? hits[k][0] / hits[k][1] : 0;
      if (hits.hype[1] >= 3 && oversize >= 1 && dupes >= 1 && rate('hype') <= 0.4 && hits.momo[1] >= 2 && hits.contra[1] >= 2 && rate('momo') >= 0.5 && rate('contra') >= 0.5 && rows[0].agent.id !== 'hype') return rows;
    }
    return null;
  }

  function drawBot(x, a, cx, top, t, mood, pitching, rec) {
    const bob = Math.round(Math.sin(t / 260 + cx) * 1.2) - (pitching ? 3 : 0), y = top + bob;
    S.R(x, cx - 5, 38, 1, y - 38 + 2, 'rgba(255,236,200,.5)'); S.R(x, cx + 4, 38, 1, y - 38 + 2, 'rgba(255,236,200,.5)');
    S.R(x, cx, y - 4, 1, 4, '#1d1a2b'); S.P(x, cx, y - 5, Math.floor(t / 300) % 2 ? a.col : '#ffe08a');
    S.box(x, cx - 6, y, 13, 9, a.col); S.R(x, cx - 4, y + 2, 9, 5, '#11292e');
    if (mood > 0) { S.P(x, cx - 3, y + 3, '#79ffb4'); S.P(x, cx - 2, y + 2, '#79ffb4'); S.P(x, cx - 1, y + 3, '#79ffb4'); S.P(x, cx + 1, y + 3, '#79ffb4'); S.P(x, cx + 2, y + 2, '#79ffb4'); S.P(x, cx + 3, y + 3, '#79ffb4'); }
    else if (mood < 0) { S.R(x, cx - 3, y + 4, 3, 1, '#ff8a6a'); S.R(x, cx + 1, y + 4, 3, 1, '#ff8a6a'); }
    else { S.R(x, cx - 3, y + 3, 2, 2, '#79ffb4'); S.R(x, cx + 2, y + 3, 2, 2, '#79ffb4'); }
    S.box(x, cx - 5, y + 9, 11, 8, a.dark); S.P(x, cx, y + 12, '#ffe08a');
    S.R(x, cx - 7, y + 10, 2, 1, '#1d1a2b'); S.R(x, cx + 6, y + 10 - (pitching ? 3 : 0), 2, 1, '#1d1a2b'); if (pitching) S.R(x, cx + 7, y + 7, 1, 3, '#1d1a2b');
    S.R(x, cx - 3, y + 17, 1, 4, '#1d1a2b'); S.R(x, cx + 3, y + 17, 1, 4, '#1d1a2b');
    // label + calibration: SAYS (claimed confidence) vs IS (how often it has been right)
    S.text(x, a.name, cx - S.textW(a.name) / 2, 88, a.col);
    const says = rec.n ? rec.conf / rec.n : (a.conf[0] + a.conf[1]) / 200 * 100, is = rec.n ? rec.hits / rec.n * 100 : null;
    S.text(x, 'SAYS', cx - 26, 96, '#9aa0c8'); S.R(x, cx - 9, 96, 30, 5, '#1d1a2b'); S.R(x, cx - 8, 97, Math.round(28 * says / 100), 3, '#9aa0c8');
    S.text(x, 'IS', cx - 26, 103, '#e8e2c8');
    S.R(x, cx - 9, 103, 30, 5, '#1d1a2b');
    if (is === null) S.text(x, '?', cx + 3, 103, '#e8e2c8');
    else S.R(x, cx - 8, 104, Math.max(1, Math.round(28 * rec.shown / 100)), 3, is >= 50 ? '#3fbf6a' : '#e05a4e');
    S.R(x, cx + 6, 102, 1, 7, 'rgba(255,255,255,.35)'); // the 50% mark
  }
  function drawTicket(x, tk, X, Y, a) {
    S.box(x, X, Y, 32, 19, '#f5e6c4');
    S.R(x, X, Y, 32, 2, a.col);
    if (tk.dir > 0) { S.R(x, X + 5, Y + 5, 1, 1, '#2f8a4a'); S.R(x, X + 4, Y + 6, 3, 1, '#2f8a4a'); S.R(x, X + 3, Y + 7, 5, 1, '#2f8a4a'); S.R(x, X + 5, Y + 8, 1, 4, '#2f8a4a'); }
    else { S.R(x, X + 5, Y + 5, 1, 4, '#c0392b'); S.R(x, X + 3, Y + 9, 5, 1, '#c0392b'); S.R(x, X + 4, Y + 10, 3, 1, '#c0392b'); S.R(x, X + 5, Y + 11, 1, 1, '#c0392b'); }
    for (let i = 0; i < tk.size; i++) S.R(x, X + 11 + i * 4, Y + 5, 3, 3, i >= MAX_SIZE ? '#e05a4e' : '#e09a2b');
    S.text(x, tk.conf + '%', X + 11, Y + 11, '#2a1e17');
    S.text(x, tk.id, X + 22, Y + 11, '#8c7a5b');
  }

  (CST.gameDefs = CST.gameDefs || {}).riskgate = {
    title: 'Risk gate', size: 'wide',
    mount(body) {
      body.innerHTML = `
        <div class="game">
          <p class="game__intro">Twelve trades from three AI agents. The gate stops rule-breakers. You approve or veto the rest.</p>
          <div class="game__hud"><span>Trade <output data-n>1</output> of ${ROUNDS}</span><span>You <output data-you>${money(START)}</output></span><span>YOLO bot <output data-yolo>${money(START)}</output></span><span>Gate blocked <output data-blocked>0</output></span></div>
          <div class="game__screen"><canvas class="px" width="${W}" height="${H}"></canvas></div>
          <p class="game__msg" role="status" aria-live="polite"></p>
          <div class="game__keys">
            <button class="btn btn--primary" type="button" data-approve disabled>Approve <kbd>A</kbd></button>
            <button class="btn btn--velvet" type="button" data-veto disabled>Veto <kbd>V</kbd></button>
            <button class="btn" type="button" data-again hidden>Play again</button>
          </div>
          <p class="game__note">Synthetix Alpha keeps language models away from the trade button: YAML risk rules and an idempotent engine stop the rule-breakers, an operator approves the rest. Under each agent, SAYS is how sure it claims to be and IS is how often it has actually been right.</p>
        </div>`;
      const cv = body.querySelector('canvas'), x = cv.getContext('2d'), msg = body.querySelector('.game__msg');
      const q = k => body.querySelector('[data-' + k + ']'), approveB = q('approve'), vetoB = q('veto'), again = q('again');
      let rows, i, eq, yolo, eqHist, yoloHist, price, recs, blocked, phase, tk, anim, gate, stamp, pops, halt, trust, mood, timer;
      const tick = CST.tick((dt, t) => draw(t), 30);

      function reset() {
        rows = schedule() || []; i = -1; eq = yolo = START; eqHist = [START]; yoloHist = [START]; blocked = 0; halt = 0; pops = []; stamp = null; gate = 1;
        price = [100]; for (let k = 0; k < 40; k++) price.push(price[price.length - 1] + (Math.random() - 0.5) * 1.2);
        recs = {}; mood = {}; AGENTS.forEach(a => { recs[a.id] = { n: 0, hits: 0, conf: 0, shown: 0 }; mood[a.id] = 0; });
        trust = { hype: [0, 0] }; again.hidden = true; hud(); tick.start(); next();
      }
      function hud() { q('n').textContent = Math.min(ROUNDS, i + 1); q('you').textContent = money(eq); q('yolo').textContent = money(yolo); q('blocked').textContent = blocked; }
      function buttons(on) { approveB.disabled = vetoB.disabled = !on; }
      function next() {
        i++; tk = null; stamp = null; gate = 1;
        if (i >= ROUNDS) return end();
        hud();
        tk = Object.assign({}, rows[i]); const a = tk.agent;
        anim = { k: 'fly', t0: performance.now(), from: { x: a.x - 16, y: 60 }, to: { x: GATE.x0 - 34, y: 58 } };
        msg.textContent = `${cap(a.id)} wants to ${tk.dir > 0 ? 'buy' : 'sell'} ${tk.size} at ${tk.conf}% confidence.`;
        CST.sfx('blip');
        timer = setTimeout(check, CST.reduced() ? 50 : 520);
      }
      const cap = s => s[0].toUpperCase() + s.slice(1);
      function check() {
        anim = null;
        const reason = halt > 0 ? 'HALT' : tk.dupe ? 'DUPLICATE' : tk.size > MAX_SIZE ? 'SIZE>' + MAX_SIZE : null;
        // the YOLO bot runs with no rules: oversize goes through, a duplicate executes twice
        const pnl = tk.size * (tk.dir === Math.sign(tk.move) ? 1 : -1) * Math.abs(tk.move) * UNIT;
        if (reason) {
          blocked++; halt = Math.max(0, halt - 1); gate = 1; stamp = { text: reason, t0: performance.now() }; CST.sfx('gavel');
          msg.textContent = reason === 'HALT' ? 'Trading is halted: you are more than 8% down.' : reason === 'DUPLICATE' ? `Duplicate of ${tk.id}. The idempotent engine drops it.` : `Size ${tk.size} breaks the limit of ${MAX_SIZE}. Blocked.`;
          settle(null, pnl * (tk.dupe ? 2 : 1)); return;
        }
        msg.textContent += ' Approve or veto?'; buttons(true); approveB.focus({ preventScroll: true });
      }
      function decide(ok) {
        if (approveB.disabled) return; buttons(false);
        const pnl = tk.size * (tk.dir === Math.sign(tk.move) ? 1 : -1) * Math.abs(tk.move) * UNIT;
        if (tk.agent.id === 'hype' && ok) trust.hype[0]++, trust.hype[1] += pnl > 0 ? 1 : 0;
        if (ok) { gate = 0; anim = { k: 'through', t0: performance.now() }; CST.sfx('pluck'); }
        else { anim = { k: 'back', t0: performance.now() }; CST.sfx('click'); }
        setTimeout(() => settle(ok ? pnl : 0, pnl, !ok), CST.reduced() ? 60 : 420);
      }
      function settle(mine, theirs, vetoed) {
        // the market moves; everyone learns who was right
        const m = tk.move, a = tk.agent, rec = recs[a.id], right = tk.dir === Math.sign(m);
        const base = price[price.length - 1]; for (let k = 1; k <= 8; k++) price.push(base + m * 1.5 * (k / 8) + (Math.random() - 0.5) * 0.8);
        if (!tk.dupe) { rec.n++; rec.hits += right ? 1 : 0; rec.conf += tk.conf; }
        mood[a.id] = right ? 1 : -1;
        if (mine !== null) { eq += mine; if (mine) pops.push({ v: mine, t0: performance.now(), x: 222, y: 64 }); }
        yolo += theirs; eqHist.push(eq); yoloHist.push(yolo);
        if (eq < HALT_AT && halt === 0) halt = 2;
        if (mine === null) msg.textContent += ` (The YOLO bot took it: ${theirs >= 0 ? '+' : ''}${money(theirs)}.)`;
        else if (vetoed) msg.textContent = `Vetoed. It would have ${theirs >= 0 ? 'made' : 'lost'} ${money(Math.abs(theirs))}.`;
        else msg.textContent = `Approved. ${mine >= 0 ? '+' : ''}${money(mine)}.`;
        if (mine) CST.sfx(mine > 0 ? 'coin' : 'error');
        hud();
        timer = setTimeout(next, CST.reduced() ? 900 : 1500);
      }
      function end() {
        tick.start(); buttons(false); hud();
        const beat = eq - yolo, h = trust.hype;
        msg.textContent = `Final: you ${money(eq)}, the YOLO bot ${money(yolo)}. ${beat >= 0 ? 'You beat it by ' + money(beat) + '.' : 'It beat you by ' + money(-beat) + '. Lucky bot.'} ${h[0] ? `You trusted Hype ${h[0]} time${h[0] > 1 ? 's' : ''}; it was right ${h[1]}.` : 'You never trusted Hype. Wise.'}`;
        again.hidden = false; again.focus({ preventScroll: true });
      }
      function draw(t) {
        S.R(x, 0, 0, W, H, '#0e1129');
        // price panel
        S.box(x, 3, 3, W - 6, 34, '#0b0f22', '#2a3166');
        for (let gx = 8; gx < W - 6; gx += 8) for (let gy = 8; gy < 36; gy += 6) S.P(x, gx, gy, '#1b2148');
        const pts = price.slice(-62), lo = Math.min(...pts), hi = Math.max(...pts), sy = v => 33 - (v - lo) / Math.max(0.01, hi - lo) * 26;
        for (let k = 1; k < pts.length; k++) { const x0 = 6 + (k - 1) * 4, x1 = 6 + k * 4, y0 = sy(pts[k - 1]), y1 = sy(pts[k]); const n = Math.max(4, Math.abs(y1 - y0)); for (let s = 0; s <= n; s++) S.P(x, Math.round(x0 + (x1 - x0) * s / n), Math.round(y0 + (y1 - y0) * s / n), '#ffb000'); }
        S.text(x, 'MARKET', 8, 6, '#6f7398');
        // the rail the agents hang from
        S.R(x, 8, 37, 180, 2, '#5b3a21');
        AGENTS.forEach(a => { const r = recs[a.id]; const target = r.n ? r.hits / r.n * 100 : 0; r.shown += (target - r.shown) * 0.2; drawBot(x, a, a.x, 54, t, mood[a.id], tk && tk.agent === a && anim && anim.k === 'fly', r); });
        // the gate
        S.R(x, GATE.x0 - 2, GATE.top - 4, GATE.x1 - GATE.x0 + 4, 4, '#5b3a21'); S.R(x, GATE.x0 - 3, GATE.top, 3, GATE.bottom - GATE.top, '#3a2414'); S.R(x, GATE.x1, GATE.top, 3, GATE.bottom - GATE.top, '#3a2414');
        const open = anim && anim.k === 'through' ? Math.min(1, (performance.now() - anim.t0) / 200) : 0, by = GATE.bottom - (GATE.bottom - GATE.top - 4) * open;
        for (let gx = GATE.x0 + 3; gx < GATE.x1; gx += 6) S.R(x, gx, GATE.top, 2, by - GATE.top, '#9aa0b4');
        S.R(x, GATE.x0, by - 3, GATE.x1 - GATE.x0, 2, '#9aa0b4');
        S.box(x, GATE.x0 + 2, GATE.top - 12, GATE.x1 - GATE.x0 - 4, 8, '#ffb000'); S.text(x, 'RISK.YAML', GATE.x0 + 5, GATE.top - 10, '#170f07');
        // ticket
        if (tk) {
          const a = tk.agent, now = performance.now();
          let X = GATE.x0 - 34, Y = 58;
          if (anim && anim.k === 'fly') { const e = Math.min(1, (now - anim.t0) / 480), k = 1 - Math.pow(1 - e, 3); X = anim.from.x + (anim.to.x - anim.from.x) * k; Y = anim.from.y + (anim.to.y - anim.from.y) * k - Math.sin(Math.PI * e) * 14; }
          if (anim && anim.k === 'through') { const e = Math.min(1, (now - anim.t0) / 400); X += e * 60; }
          if (anim && anim.k === 'back') { const e = Math.min(1, (now - anim.t0) / 400); Y += e * 40; X -= e * 30; }
          if (stamp) { const e = Math.min(1, (now - stamp.t0) / 900); Y += e * e * 30; }
          if (!(anim && (anim.k === 'through' || anim.k === 'back') && now - anim.t0 > 420)) drawTicket(x, tk, Math.round(X), Math.round(Y), a);
          if (stamp) { const w = S.textW(stamp.text) + 6, sx = GATE.x0 - 36 + 16 - w / 2; S.box(x, Math.round(sx), 66, w, 9, '#c0392b', '#5a0d12'); S.text(x, stamp.text, Math.round(sx) + 3, 68, '#fff3d6'); }
        }
        // the exchange behind the gate
        S.text(x, 'MKT', 233, 92, '#6f7398');
        // pops
        pops = pops.filter(p => performance.now() - p.t0 < 1200);
        pops.forEach(p => { const e = (performance.now() - p.t0) / 1200, s = (p.v > 0 ? '+' : '-') + '$' + Math.abs(p.v); S.text(x, s, p.x - S.textW(s) / 2, Math.round(p.y - e * 16), p.v > 0 ? '#8dffa0' : '#ff8a6a'); });
        // equity race: you vs the YOLO bot
        S.box(x, 3, 112, W - 6, 29, '#0b0f22', '#2a3166');
        const all = eqHist.concat(yoloHist), elo = Math.min(...all, START - 200), ehi = Math.max(...all, START + 200), ey = v => 137 - (v - elo) / (ehi - elo) * 20;
        const line = (hist, col) => { for (let k = 1; k < hist.length; k++) { const x0 = 30 + (k - 1) * 17, x1 = 30 + k * 17, y0 = ey(hist[k - 1]), y1 = ey(hist[k]); const n = Math.max(17, Math.abs(y1 - y0)); for (let s = 0; s <= n; s++) S.P(x, Math.round(x0 + (x1 - x0) * s / n), Math.round(y0 + (y1 - y0) * s / n), col); } };
        S.R(x, 30, Math.round(ey(START)), 205, 1, '#1b2148');
        line(yoloHist, '#e05a4e'); line(eqHist, '#ffe08a');
        S.text(x, 'YOU', 8, 116, '#ffe08a'); S.text(x, 'YOLO', 6, 130, '#e05a4e');
      }
      approveB.addEventListener('click', () => decide(true));
      vetoB.addEventListener('click', () => decide(false));
      const unkey = CST.games.keys(body, e => { if (e.key === 'a' || e.key === 'A') { e.preventDefault(); decide(true); } else if (e.key === 'v' || e.key === 'V' || e.key === 'r' || e.key === 'R') { e.preventDefault(); decide(false); } });
      again.addEventListener('click', () => { clearTimeout(timer); reset(); });
      reset();
      return () => { clearTimeout(timer); tick.destroy(); unkey(); };
    }
  };
})();
