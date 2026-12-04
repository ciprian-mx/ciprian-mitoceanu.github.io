/* Game: Call grader (VerbaScore). Sell a website to a busy baker in six moves. A live VerbaScore panel grows with the call:
   waveforms, talk-time ratio, the baker's sentiment, off-topic detours and how well you follow the sales script. */
(function () {
  'use strict';
  const CST = window.CST, S = CST.scene;
  const W = 256, H = 144, TURNS = 6;
  const STAGES = ['OPEN', 'ASK', 'PITCH', 'OBJECTION', 'CLOSE'];
  const MOVES = [
    { id: 'ask', label: 'Ask', icon: '?', you: 3, them: 7 },
    { id: 'listen', label: 'Listen', icon: '...', you: 1, them: 9 },
    { id: 'pitch', label: 'Pitch', icon: '!', you: 10, them: 2 },
    { id: 'chat', label: 'Small talk', icon: '~', you: 4, them: 4 },
    { id: 'close', label: 'Close', icon: '$', you: 3, them: 2 }
  ];
  const OBJ = [
    { says: 'Sounds expensive.', fix: 'Fair. It pays for itself if it saves me ten calls a day.' },
    { says: 'My nephew does websites.', fix: 'He did promise me one in 2019. Still waiting, actually.' },
    { says: "I don't have time to manage a website.", fix: 'If it runs itself and takes orders, I can live with that.' }
  ];
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function drawBaker(x, X, Y, t, mood, talking) {
    const k = Math.sin(t / 140) > 0 ? 1 : 0; // kneading
    S.R(x, X - 6, Y - 22, 13, 4, '#ffffff'); S.R(x, X - 7, Y - 26, 6, 5, '#ffffff'); S.R(x, X - 1, Y - 28, 6, 6, '#ffffff'); S.R(x, X + 4, Y - 26, 4, 5, '#ffffff'); // toque
    S.R(x, X - 6, Y - 22, 13, 1, '#cfd6e4');
    S.box(x, X - 6, Y - 18, 13, 11, '#f0c9aa');
    S.P(x, X - 3, Y - 14, '#1d1a2b'); S.P(x, X + 3, Y - 14, '#1d1a2b');
    if (mood < -0.2) { S.R(x, X - 4, Y - 16, 3, 1, '#1d1a2b'); S.R(x, X + 2, Y - 16, 3, 1, '#1d1a2b'); }
    S.R(x, X - 3, Y - 11, 7, 1, '#5a3423'); // moustache
    if (talking && Math.floor(t / 90) % 2) S.R(x, X - 1, Y - 10, 3, 2, '#7a2b25');
    else if (mood > 0.3) { S.P(x, X - 2, Y - 10, '#7a2b25'); S.R(x, X - 1, Y - 9, 3, 1, '#7a2b25'); S.P(x, X + 2, Y - 10, '#7a2b25'); }
    else if (mood < -0.2) { S.P(x, X - 2, Y - 9, '#7a2b25'); S.R(x, X - 1, Y - 10, 3, 1, '#7a2b25'); S.P(x, X + 2, Y - 9, '#7a2b25'); }
    else S.R(x, X - 1, Y - 10, 3, 1, '#7a2b25');
    S.box(x, X - 8, Y - 7, 17, 13, '#f6f3ec'); S.R(x, X - 5, Y - 4, 11, 9, '#e8d6b0'); // apron
    S.R(x, X - 10, Y - 5 + k, 3, 7, '#f6f3ec'); S.R(x, X + 8, Y - 5 + (1 - k), 3, 7, '#f6f3ec');
    S.R(x, X - 12, Y + 3 + k, 6, 3, '#f0c9aa'); S.R(x, X + 7, Y + 3 + (1 - k), 6, 3, '#f0c9aa');
    S.R(x, X - 12, Y + 6, 25, 4, '#f3e0b0'); S.R(x, X - 10, Y + 5, 21, 1, '#fff3d6'); // dough
    S.R(x, X - 16, Y + 10, 33, 3, '#7a4a26');
  }
  function drawCaller(x, X, Y, t, talking) {
    CST.px.draw(x, 'CIP_STAND', X - 8, Y - 23, false);
    S.R(x, X - 7, Y - 22, 1, 7, '#1d1a2b'); S.R(x, X - 7, Y - 23, 14, 1, '#1d1a2b'); S.R(x, X + 6, Y - 22, 1, 7, '#1d1a2b'); // headset
    S.R(x, X + 6, Y - 15, 3, 1, '#1d1a2b'); S.P(x, X + 9, Y - 14, talking && Math.floor(t / 90) % 2 ? '#ffb000' : '#555555');
  }

  (CST.gameDefs = CST.gameDefs || {}).callgrade = {
    title: 'Call grader', size: 'wide',
    mount(body) {
      body.innerHTML = `
        <div class="game cg">
          <p class="game__intro">Sell a website to a busy baker in ${TURNS} moves. VerbaScore grades the call while it happens.</p>
          <div class="game__hud"><span>Move <output data-n>1</output> of ${TURNS}</span><span>Talk ratio <output data-ratio>-</output></span><span>Mood <output data-mood>meh</output></span></div>
          <div class="game__screen cg__screen">
            <canvas class="px" width="${W}" height="${H}"></canvas>
            <p class="cg__say cg__say--you" data-you hidden></p>
            <p class="cg__say cg__say--them" data-them></p>
          </div>
          <p class="sr-only" role="status" aria-live="polite" data-live></p>
          <div class="cg__moves" role="group" aria-label="Your move">
            ${MOVES.map((m, k) => `<button class="btn cg__move" type="button" data-move="${m.id}"><span class="cg__icon" aria-hidden="true">${m.icon}</span>${m.label} <kbd>${k + 1}</kbd></button>`).join('')}
          </div>
          <div class="cg__report" data-report hidden></div>
          <p class="game__note">VerbaScore transcribes every sales call, splits it into script stages and tracks talk-time ratio, sentiment and off-topic detours. This panel does the same, live, for one very busy baker.</p>
        </div>`;
      const cv = body.querySelector('canvas'), x = cv.getContext('2d');
      const q = k => body.querySelector('[data-' + k + ']');
      const youB = q('you'), themB = q('them'), live = q('live'), report = q('report'), moveBtns = Array.from(body.querySelectorAll('[data-move]'));
      let st, timer, busy = false;
      const setBusy = v => { busy = v; body.querySelector('.cg__moves').classList.toggle('is-busy', v); moveBtns.forEach(b => b.setAttribute('aria-disabled', String(v))); };
      const tick = CST.tick((dt, t) => draw(t), 30);

      function reset() {
        st = { turn: 0, mood: 0.1, moods: [0.1], you: 2, them: 3, wave: [{ who: 'you', d: 2 }, { who: 'them', d: 3 }], stages: { OPEN: true }, order: ['OPEN'], early: false,
          obj: null, objRaised: false, handled: false, chats: 0, offtopic: 0, done: false, deal: false, talking: 'them', talkT: performance.now(), lastMove: null };
        report.hidden = true; moveBtns.forEach(b => { b.disabled = false; b.hidden = false; }); setBusy(false);
        say('them', 'Bakery! Quick, I\'m elbow-deep in dough.'); say('you', "Hi! Ciprian from Enkidu Media. Two minutes?");
        hud(); tick.start();
      }
      function say(who, text) {
        const el = who === 'you' ? youB : themB; el.hidden = false; el.textContent = text;
        el.classList.remove('is-pop'); void el.offsetWidth; el.classList.add('is-pop');
        st.talking = who; st.talkT = performance.now();
        live.textContent = (who === 'you' ? 'You: ' : 'Baker: ') + text;
      }
      function hud() {
        q('n').textContent = Math.min(TURNS, st.turn + 1);
        const r = Math.round(st.you / (st.you + st.them) * 100); q('ratio').textContent = 'you ' + r + '%';
        q('mood').textContent = st.mood > 0.55 ? 'warm' : st.mood > 0.15 ? 'okay' : st.mood > -0.2 ? 'meh' : 'annoyed';
      }
      function hit(stage) { if (!st.stages[stage]) { st.stages[stage] = true; st.order.push(stage); } }
      function play(id) {
        if (st.done || busy) return;
        const m = MOVES.find(mm => mm.id === id); if (!m) return;
        st.turn++; st.lastMove = id;
        let you = m.you, them = m.them, d = 0, line = '', mine = '';
        const discovered = st.stages.ASK;
        if (id === 'ask') {
          mine = pick(['How do people order from you today?', 'What eats most of your morning?', 'What do customers ask you most?']);
          if (st.objRaised && !st.handled) { st.handled = true; d = 0.3; line = st.obj.fix; }
          else if (!discovered) { hit('ASK'); d = 0.25; line = pick(['Phones ring all morning. People just want to pre-order.', 'We sell out by ten. Folks call to ask what\'s left.']); }
          else { d = 0.05; line = 'Like I said: phones, phones, phones.'; }
        } else if (id === 'listen') {
          mine = 'Mm-hm. Go on.';
          if (st.objRaised && !st.handled) { st.handled = true; d = 0.35; line = st.obj.fix; }
          else if (!discovered) { hit('ASK'); d = 0.3; line = "Honestly? I miss half the calls when the oven's on."; }
          else { d = 0.1; line = 'And Tuesdays are chaos. Don\'t get me started on Tuesdays.'; }
        } else if (id === 'pitch') {
          mine = 'A site where people pre-order and see what\'s left. No more calls.';
          if (!discovered) { st.early = true; d = -0.35; line = 'Is this a sales call? I have bread to bake.'; }
          else { hit('PITCH'); d = 0.2; line = 'Pre-orders online? Go on...'; }
          if (!st.objRaised && st.stages.PITCH) { st.objRaised = true; st.obj = pick(OBJ); hit('OBJECTION'); line += ' But. ' + st.obj.says; them += 4; d -= 0.1; }
        } else if (id === 'chat') {
          st.chats++; st.offtopic++;
          mine = pick(['What smells so good?', 'Sourdough or rye, what do you bake best?']);
          if (st.chats === 1) { d = 0.2; line = 'Sourdough. Always sourdough.'; } else { d = -0.3; line = 'Lovely chat. The croissants are burning.'; }
        } else if (id === 'close') {
          mine = 'Shall I set it up for you this week?';
          if (st.stages.PITCH && st.handled && st.mood > 0.2) { hit('CLOSE'); st.deal = true; d = 0.3; line = 'Deal. Come by, the croissants are on me.'; }
          else { d = -0.3; line = st.objRaised && !st.handled ? 'You didn\'t answer my question.' : 'Slow down. I don\'t even know what I\'d get.'; }
        }
        st.mood = Math.max(-1, Math.min(1, st.mood + d)); st.moods.push(st.mood);
        st.you += you; st.them += them; st.wave.push({ who: 'you', d: you }, { who: 'them', d: them });
        say('you', mine); CST.sfx('blip');
        setBusy(true);
        timer = setTimeout(() => {
          say('them', line); CST.sfx(d >= 0 ? 'drip' : 'error'); hud();
          const over = st.deal || st.mood <= -0.6 || st.turn >= TURNS;
          if (over) timer = setTimeout(end, 1100); else setBusy(false);
        }, CST.reduced() ? 150 : 700);
      }
      function grade() {
        const order = ['OPEN', 'ASK', 'PITCH', 'OBJECTION', 'CLOSE'];
        let script = order.filter(s => st.stages[s]).length; if (st.early) script -= 1;
        const ratio = st.you / (st.you + st.them), ratioOk = ratio >= 0.35 && ratio <= 0.55;
        let score = script * 14 + (ratioOk ? 14 : 4) + Math.round(st.mood * 12) + (st.deal ? 12 : 0) - st.offtopic * 3 + (st.handled ? 6 : 0);
        score = Math.max(0, Math.min(100, score));
        const letter = score >= 86 ? 'A' : score >= 72 ? 'B' : score >= 58 ? 'C' : score >= 44 ? 'D' : 'F';
        return { script: Math.max(0, script), ratio: Math.round(ratio * 100), ratioOk, score, letter };
      }
      function end() {
        st.done = true; setBusy(false); moveBtns.forEach(b => { b.disabled = true; });
        if (!st.deal && st.mood <= -0.6) say('them', 'I have to go. Bye!');
        const g = grade();
        report.hidden = false;
        report.innerHTML = `<div class="cg__grade" aria-hidden="true">${g.letter}</div>
          <div><h3>${st.deal ? 'Deal closed.' : 'No deal this time.'} Grade ${g.letter} (${g.score}/100)</h3>
          <ul class="cg__facts">
            <li>Script stages hit: ${g.script} of 5${st.early ? ' (pitched before asking)' : ''}</li>
            <li>You talked ${g.ratio}% of the time ${g.ratioOk ? '(right in the 35 to 55% zone)' : g.ratio > 55 ? '(talk less, ask more)' : '(say a bit more)'}</li>
            <li>Off-topic detours: ${st.offtopic}${st.offtopic > 1 ? ' (the croissants noticed)' : ''}</li>
          </ul>
          <button class="btn btn--primary btn--small" type="button" data-again>Call again</button></div>`;
        live.textContent = `Call over. Grade ${g.letter}, ${g.score} out of 100. ${st.deal ? 'Deal closed.' : 'No deal.'}`;
        report.querySelector('[data-again]').addEventListener('click', () => { clearTimeout(timer); reset(); });
        report.querySelector('[data-again]').focus({ preventScroll: true });
        CST.sfx(st.deal ? 'goal' : 'close');
      }
      function draw(t) {
        // the two rooms
        S.R(x, 0, 0, 128, 92, '#1f2a4a'); S.R(x, 128, 0, 128, 92, '#4a2a1e');
        for (let i = 0; i < 128; i += 16) S.R(x, i, 0, 1, 92, '#243256');
        S.R(x, 128, 0, 1, 92, '#120d18');
        // office: window with city night, desk
        S.box(x, 14, 10, 40, 26, '#0e1530'); for (let i = 0; i < 8; i++) S.P(x, 18 + i * 4, 30 - (i * 7) % 12, '#ffcf6a'); S.R(x, 33, 10, 1, 26, '#1d1a2b');
        S.R(x, 6, 72, 116, 4, '#7a4a26'); S.R(x, 10, 76, 3, 16, '#5a3a22'); S.R(x, 114, 76, 3, 16, '#5a3a22');
        S.box(x, 78, 60, 26, 12, '#2a2f44'); S.R(x, 81, 63, 20, 6, '#7fd1c3');
        drawCaller(x, 52, 72, t, st && st.talking === 'you' && performance.now() - st.talkT < 1400);
        // bakery: oven glow, shelves of bread
        S.box(x, 196, 14, 50, 46, '#6a3b2a'); S.R(x, 202, 30, 38, 22, '#2a1208'); const fl = 0.5 + 0.5 * Math.sin(t / 120);
        S.R(x, 204, 44, 34, 6, fl > 0.5 ? '#ff8a2a' : '#ffb000'); S.R(x, 210, 40, 22, 4, '#e8642c');
        for (let i = 0; i < 4; i++) { S.R(x, 140 + i * 13, 22, 10, 5, '#d9a256'); S.R(x, 141 + i * 13, 21, 8, 1, '#f0c27a'); }
        S.R(x, 136, 28, 56, 2, '#7a4a26');
        drawBaker(x, 176, 72, t, st ? st.mood : 0, st && st.talking === 'them' && performance.now() - st.talkT < 1600);
        // phone line between the rooms
        for (let i = 0; i < 40; i++) S.P(x, 108 + i, 46 + Math.round(Math.sin(i / 3 + t / 200) * 2), '#e8e2c8');
        // ---- the live VerbaScore panel ----
        S.R(x, 0, 92, W, H - 92, '#170f07'); S.R(x, 0, 92, W, 1, '#9a6a00');
        S.text(x, 'VERBASCORE LIVE', 4, 95, '#ffb000');
        // stage pips (script adherence)
        let sx = 76; STAGES.forEach(s => { const on = st && st.stages[s], w = S.textW(s) + 5; S.R(x, sx, 94, w, 8, on ? '#ffb000' : '#3a2a10'); S.text(x, s, sx + 3, 95, on ? '#170f07' : '#9a6a00'); sx += w + 3; });
        // waveforms: you on top, the baker below
        const total = st ? st.you + st.them : 1, scale = Math.min(1.5, 170 / Math.max(1, total));
        let wx = 4; S.text(x, 'YOU', 4, 106, '#ffb000'); S.text(x, 'BAKER', 4, 118, '#7fd1c3');
        wx = 28;
        if (st) st.wave.forEach((seg, k) => {
          const w = Math.max(1, Math.round(seg.d * scale)), yb = seg.who === 'you' ? 109 : 121, col = seg.who === 'you' ? '#ffb000' : '#7fd1c3';
          for (let i = 0; i < w; i++) { const hgt = 1 + Math.round(Math.abs(Math.sin((wx + i) * 1.7 + k)) * 4); S.R(x, wx + i, yb - hgt, 1, hgt * 2, col); }
          wx += w;
        });
        // talk-ratio meter with the 35 to 55% target zone
        const rx = 202, rw = 50; S.text(x, 'TALK', rx, 104, '#9a6a00');
        S.R(x, rx, 111, rw, 4, '#3a2a10'); S.R(x, rx + Math.round(rw * 0.35), 111, Math.round(rw * 0.2), 4, '#2f7a3c');
        if (st) { const r = st.you / (st.you + st.them); S.R(x, rx + Math.round(rw * r), 109, 1, 8, '#ffe08a'); }
        // sentiment sparkline
        S.text(x, 'MOOD', rx, 120, '#9a6a00');
        S.R(x, rx, 133, rw, 1, '#3a2a10');
        if (st) st.moods.forEach((m, k) => { if (!k) return; const x0 = rx + (k - 1) * (rw / TURNS), x1 = rx + k * (rw / TURNS), y0 = 133 - (st.moods[k - 1] + 1) * 5, y1 = 133 - (m + 1) * 5, n = Math.max(2, Math.abs(y1 - y0)); for (let s = 0; s <= n; s++) S.P(x, Math.round(x0 + (x1 - x0) * s / n), Math.round(y0 + (y1 - y0) * s / n), m >= st.moods[k - 1] ? '#8dffa0' : '#ff8a6a'); });
        if (st && st.offtopic) S.text(x, 'OFF-TOPIC X' + st.offtopic, 28, 132, '#ff8a6a');
      }
      moveBtns.forEach(b => b.addEventListener('click', () => play(b.dataset.move)));
      const unkey = CST.games.keys(body, e => { if (/^[1-5]$/.test(e.key) && !st.done && !busy) { e.preventDefault(); play(moveBtns[+e.key - 1].dataset.move); } });
      reset();
      return () => { clearTimeout(timer); tick.destroy(); unkey(); };
    }
  };
})();
