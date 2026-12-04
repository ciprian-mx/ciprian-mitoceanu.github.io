/* Game: Sort race. Four algorithms, same data, one CPU budget per tick. Bet on the winner (from the team's C++ benchmark). */
(function () {
  'use strict';
  const CST = window.CST;
  const N = 48;
  const DATASETS = {
    random: ['Random', a => a.sort(() => Math.random() - 0.5)],
    nearly: ['Nearly sorted', a => { for (let i = 0; i < 4; i++) { const j = Math.floor(Math.random() * (N - 3)); [a[j], a[j + 2]] = [a[j + 2], a[j]]; } return a; }],
    reversed: ['Reversed', a => a.reverse()],
    few: ['Few distinct', a => a.map(() => 1 + Math.floor(Math.random() * 4) * 12 + 6)],
    saw: ['Sawtooth', a => a.map((v, i) => 1 + ((i * 7) % 24) * 2)]
  };
  function* bubble(a) { for (let n = a.length; n > 1; n--) { let sw = false; for (let i = 1; i < n; i++) { yield { c: [i - 1, i] }; if (a[i - 1] > a[i]) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; sw = true; yield { s: [i - 1, i] }; } } if (!sw) return; } }
  function* insertion(a) { for (let i = 1; i < a.length; i++) { let j = i; while (j > 0) { yield { c: [j - 1, j] }; if (a[j - 1] > a[j]) { [a[j - 1], a[j]] = [a[j], a[j - 1]]; yield { s: [j - 1, j] }; j--; } else break; } } }
  function* quick(a) {
    const st = [[0, a.length - 1]];
    while (st.length) {
      const [lo, hi] = st.pop(); if (lo >= hi) continue;
      const mid = (lo + hi) >> 1; yield { c: [lo, mid] }; if (a[mid] < a[lo]) [a[mid], a[lo]] = [a[lo], a[mid]]; yield { c: [lo, hi] }; if (a[hi] < a[lo]) [a[hi], a[lo]] = [a[lo], a[hi]]; yield { c: [mid, hi] }; if (a[mid] < a[hi]) [a[mid], a[hi]] = [a[hi], a[mid]];
      const p = a[hi]; let i = lo;
      for (let j = lo; j < hi; j++) { yield { c: [j, hi] }; if (a[j] < p) { [a[i], a[j]] = [a[j], a[i]]; yield { s: [i, j] }; i++; } }
      [a[i], a[hi]] = [a[hi], a[i]]; yield { s: [i, hi] };
      st.push([lo, i - 1], [i + 1, hi]);
    }
  }
  function* radix(a) {
    for (let shift = 0; shift < 6; shift += 2) {
      const buckets = [[], [], [], []];
      for (let i = 0; i < a.length; i++) { buckets[(a[i] >> shift) & 3].push(a[i]); yield { c: [i, i] }; }
      let k = 0; for (const b of buckets) for (const v of b) { a[k] = v; yield { s: [k, k] }; k++; }
    }
  }
  const ALGOS = { bubble: ['Bubble sort', bubble], insertion: ['Insertion sort', insertion], quick: ['Quicksort', quick], radix: ['Radix sort', radix] };

  (CST.gameDefs = CST.gameDefs || {}).sortrace = {
    title: 'Sort race', size: 'wide',
    mount(body) {
      body.innerHTML = `
        <div class="game">
          <p class="game__intro">Same shuffled numbers, same budget of operations per tick. Pick the data, bet on a winner, start the race.</p>
          <div class="game__row"><span style="font-family:var(--f-ui);font-weight:700">Data</span><div class="seg" role="radiogroup" aria-label="Data">${Object.entries(DATASETS).map(([k, v], i) => `<label><input type="radio" name="sr-data" value="${k}" ${i === 0 ? 'checked' : ''}>${v[0]}</label>`).join('')}</div></div>
          <div class="game__row"><span style="font-family:var(--f-ui);font-weight:700">Your bet</span><div class="seg" role="radiogroup" aria-label="Your bet">${Object.entries(ALGOS).map(([k, v], i) => `<label><input type="radio" name="sr-bet" value="${k}" ${i === 2 ? 'checked' : ''}>${v[0]}</label>`).join('')}</div></div>
          <div class="sr__lanes">${Object.entries(ALGOS).map(([k, v]) => `<div class="sr__lane" data-lane="${k}"><p>${v[0]}: <span data-ops>0</span> ops</p><canvas width="96" height="40"></canvas></div>`).join('')}</div>
          <div class="game__row"><button class="btn btn--primary" type="button" data-go>Start the race</button><span class="game__hud">Coins <output data-coins>0</output></span></div>
          <p class="game__msg" role="status" aria-live="polite"></p>
          <p class="game__note">Our real benchmark (C++, nine algorithms, nine data families, up to ten million numbers) agreed: radix sort won the big runs, insertion sort won the small and nearly sorted ones, heapsort came last among the fast ones. Bubble sort never won anything, but it tried.</p>
        </div>`;
      const q = s => body.querySelector(s), msg = q('.game__msg'), go = q('[data-go]');
      const lanes = CST.$$('.sr__lane', body).map(el => ({ el, key: el.dataset.lane, cv: el.querySelector('canvas'), ops: el.querySelector('[data-ops]') }));
      let tick = null, running = false;
      q('[data-coins]').textContent = CST.store.get('coins', 0);
      function base() { const kind = (q('input[name=sr-data]:checked') || {}).value || 'random'; const a = Array.from({ length: N }, (_, i) => 1 + Math.round(i * 46 / (N - 1))); return DATASETS[kind][1](a); }
      function paint(l, hl) {
        const x = l.cv.getContext('2d'), W = l.cv.width, H = l.cv.height; x.fillStyle = '#0c0f24'; x.fillRect(0, 0, W, H);
        l.arr.forEach((v, i) => { x.fillStyle = hl && hl.includes(i) ? '#ffc65c' : l.done ? '#55d16b' : '#9ec1f0'; x.fillRect(i * 2, H - Math.round(v * (H - 12) / 47) - 1, 1, H); });
      }
      function prep() { const b = base(); lanes.forEach(l => { l.arr = b.slice(); l.gen = ALGOS[l.key][1](l.arr); l.n = 0; l.done = false; l.el.classList.remove('is-win'); l.ops.textContent = 0; paint(l); }); }
      function start() {
        if (running) return; running = true; prep(); go.disabled = true; msg.textContent = 'And they are off!'; CST.sfx('power');
        let winner = null; const bet = (q('input[name=sr-bet]:checked') || {}).value;
        const per = CST.reduced() ? 400 : 6;
        tick = CST.tick(() => {
          lanes.forEach(l => {
            if (l.done) return; let last = null;
            for (let k = 0; k < per; k++) { const r = l.gen.next(); if (r.done) { l.done = true; break; } l.n++; last = r.value; }
            l.ops.textContent = l.n; paint(l, last && (last.c || last.s));
            if (l.done && !winner) { winner = l; l.el.classList.add('is-win'); }
          });
          if (lanes.every(l => l.done)) {
            tick.destroy(); running = false; go.disabled = false; go.textContent = 'Race again';
            lanes.forEach(l => paint(l));
            const won = winner.key === bet;
            if (won) { const c = CST.store.get('coins', 0) + 10; CST.store.set('coins', c); q('[data-coins]').textContent = c; CST.sfx('coin'); }
            else CST.sfx('error');
            const order = lanes.slice().sort((a, b) => a.n - b.n).map(l => `${ALGOS[l.key][0]} ${l.n}`).join(', ');
            msg.textContent = `${ALGOS[winner.key][0]} wins! ${won ? 'Your bet paid out 10 coins.' : 'Your bet lost.'} Operations used: ${order}.`;
          }
        }, 30);
        tick.start();
      }
      go.addEventListener('click', start);
      body.addEventListener('change', e => { if (!running && e.target.name === 'sr-data') prep(); });
      prep();
      return () => { if (tick) tick.destroy(); };
    }
  };
})();
