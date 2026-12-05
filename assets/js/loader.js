/* Rehearsal: the show "trains" for 100 epochs on a cardboard laptop hung in front of the closed curtains, while a
   diffusion-style sample of the lead actor denoises out of static (shown as a mosaic of glued paper squares by the
   pixel-paper shader) and the loss curve is drawn in crayon. Then the board flies out and the felt curtains part. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, root = doc.documentElement;
  const box = doc.getElementById('rehearsal');
  CST.replayIntro = function () { location.href = location.pathname + '?replay#top'; };
  function finish() {
    try { sessionStorage.setItem('cst.booted', '1'); } catch (e) { /* ignore */ }
    if (/[?&]replay\b/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
    doc.dispatchEvent(new CustomEvent('cst:booted'));
  }
  if (!box || !root.classList.contains('booting')) { setTimeout(() => doc.dispatchEvent(new CustomEvent('cst:booted')), 0); return; }

  const $ = s => box.querySelector(s);
  const log = $('.rehearsal__log'), sample = $('.rehearsal__sample canvas'), lossC = $('.rehearsal__loss');
  const elLeft = $('[data-left]'), elEp = $('[data-ep]'), bar = $('.rehearsal__bar span'), skipBtn = $('.rehearsal__skip');
  const M = { loss: $('[data-m=loss]'), val: $('[data-m=val]'), acc: $('[data-m=acc]') };

  function line(text, cls) {
    const d = doc.createElement('div'); if (cls) d.className = cls; d.textContent = text; log.appendChild(d);
    while (log.children.length > 14) log.removeChild(log.firstChild);
  }
  const BOOT_LINES = [
    ["Ciprian's String Theatre (c) 2026 Ciprian-Minodor Mitoceanu", 'hi'],
    ['Checking the strings: 31 strings, 0 knots. OK', ''],
    ['Cutting out the cast: 62 paper pieces, 24 brass split pins, 10 googly eyes. OK', ''],
    ['Detecting compute: 1x hamster (Gus), wheel at 3 rpm. OK', ''],
    ['Mounting dataset: life_so_far/ (Botoșani -> Bucharest, mostly unlabeled)', ''],
    ['Optimizer: AdamW. Glue stick: enabled. Rehearsing for 100 epochs.', 'hi']
  ];
  const JOKES = {
    8: "epoch 8: model thinks Prolog is a fantasy language. It isn't wrong.",
    17: 'epoch 17: learned Python, learned C++, learned to stop arguing with the compiler.',
    26: 'epoch 26: gradient exploded. Gus put it out.',
    35: 'epoch 35: overfitting on olympiad problems. Applying dropout (went outside).',
    44: 'epoch 44: started a web agency mid-epoch, as one does.',
    50: 'epoch 50: halfway there. The puppets are stretching.',
    61: 'epoch 61: val_loss went up. Panicked. It went back down.',
    72: 'epoch 72: fine-tuning on fantasy movie marathons. Wizard probability rising.',
    83: 'epoch 83: learned to cook. Validation loss: delicious.',
    91: 'epoch 91: early stopping suggested. Ignored. Stubbornness is a feature.',
    97: 'epoch 97: tangled strings detected. Untangling. Do not touch the hamster.'
  };

  /* ---- metrics ---- */
  const r = CST.px.rng(1403);
  const hist = [];
  function metrics(e) {
    const noise = (r() - 0.5) * 0.05 * (1 - e / 110);
    const loss = 2.36 * Math.exp(-e / 17) + 0.055 + noise;
    const val = loss + 0.07 * Math.exp(-e / 38) + 0.018 + 0.06 * Math.exp(-((e - 61) * (e - 61)) / 26);
    const acc = e >= 100 ? 0.997 : 0.09 + 0.9 * (1 - Math.exp(-e / 19));
    return { loss, val, acc };
  }
  const pad = n => String(n).padStart(3, '0');

  /* ---- loss curve: crayon on graph paper ---- */
  const lx = lossC.getContext('2d'); let LW = 0, LH = 0, ldpr = 1;
  function sizeLoss() { LW = Math.max(60, lossC.clientWidth); LH = Math.max(30, lossC.clientHeight); ldpr = CST.hidpi(lossC, LW, LH, 2); }
  function drawLoss() {
    const Pp = CST.paper, W = LW, H = LH; lx.setTransform(ldpr, 0, 0, ldpr, 0, 0);
    lx.fillStyle = '#fbf6ea'; lx.fillRect(0, 0, W, H);
    lx.strokeStyle = 'rgba(61,111,191,.22)'; lx.lineWidth = 1;
    for (let x = 6; x < W; x += 8) { lx.beginPath(); lx.moveTo(x + 0.5, 0); lx.lineTo(x + 0.5, H); lx.stroke(); }
    for (let y = 6; y < H; y += 8) { lx.beginPath(); lx.moveTo(0, y + 0.5); lx.lineTo(W, y + 0.5); lx.stroke(); }
    const yv = v => H - 5 - Math.min(H - 10, (Math.log(v + 0.02) - Math.log(0.05)) / (Math.log(2.6) - Math.log(0.05)) * (H - 10));
    const xs = e => 4 + (e / 100) * (W - 9);
    [['val', '#3d6fbf'], ['loss', '#d8483e']].forEach(([k, c], j) => {
      const pts = hist.map(h => [xs(h.e), yv(h[k])]); if (pts.length < 2) return;
      if (Pp) Pp.crayon(lx, pts, c, 2.2, { seed: 5 + j, passes: 1, alpha: 0.9 }); else { lx.strokeStyle = c; lx.lineWidth = 2; lx.beginPath(); pts.forEach((p, i) => i ? lx.lineTo(p[0], p[1]) : lx.moveTo(p[0], p[1])); lx.stroke(); }
    });
  }

  /* ---- the denoising sample: the lead actor emerges from noise ---- */
  const sx = sample.getContext('2d');
  const base = (function () {
    const c = CST.px.canvas(32, 32), x = c.getContext('2d'); x.fillStyle = '#efe4cc'; x.fillRect(0, 0, 32, 32);
    CST.px.draw(x, 'CIP_FACE', 0, 0); return x.getImageData(0, 0, 32, 32);
  })();
  const out = sx.createImageData(32, 32);
  function drawSample(sigma) {
    const b = base.data, o = out.data, amp = 255 * 1.25;
    for (let i = 0; i < b.length; i += 4) {
      for (let k = 0; k < 3; k++) { const n = (Math.random() + Math.random() + Math.random() - 1.5) * amp; const v = b[i + k] * (1 - sigma) + (b[i + k] + n) * sigma; o[i + k] = v < 0 ? 0 : v > 255 ? 255 : v; }
      o[i + 3] = 255;
    }
    sx.putImageData(out, 0, 0);
  }

  /* ---- sequence ---- */
  let ep = 0, raf = 0, done = false, t0 = 0;
  const T = 4300;
  const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function setEpoch(e) {
    for (let k = ep + 1; k <= e; k++) {
      const m = metrics(k); hist.push({ e: k, loss: m.loss, val: m.val });
      if (JOKES[k]) line(JOKES[k], 'hi');
      else if (k % 5 === 0 || k === 1) { const fill = Math.round(k / 10); line(`Epoch ${pad(k)}/100 [${'='.repeat(fill)}${k < 100 ? '>' : ''}${' '.repeat(10 - fill)}] loss ${m.loss.toFixed(4)}`, ''); }
    }
    ep = e;
    const m = metrics(e);
    elLeft.textContent = 100 - e; elEp.textContent = e; bar.style.width = e + '%';
    M.loss.textContent = m.loss.toFixed(3); M.val.textContent = m.val.toFixed(3); M.acc.textContent = m.acc.toFixed(3);
    drawLoss();
  }
  function frame(now) {
    if (done) return;
    if (!t0) t0 = now;
    const p = Math.min(1, (now - t0) / T);
    const e = Math.min(100, Math.floor(ease(p) * 100));
    if (e !== ep) setEpoch(e);
    drawSample(Math.pow((100 - e) / 100, 1.15));
    if (p >= 1) return converge();
    raf = requestAnimationFrame(frame);
  }
  let paper = null;
  function converge(fast) {
    if (done) return; done = true; cancelAnimationFrame(raf);
    if (ep < 100) setEpoch(100);
    drawSample(0);
    line('Converged. val_acc 0.997 (suspiciously high, performing anyway).', 'hi');
    line('Saving checkpoint: ciprian-final.ckpt ... OK', '');
    line('Places, please! Raising the curtain ...', 'hi');
    elLeft.parentNode.textContent = 'Places, please!';
    CST.sfx('power');
    const reduced = CST.reduced();
    setTimeout(() => {
      if (reduced) { root.classList.remove('booting'); doc.dispatchEvent(new CustomEvent('cst:curtains')); finish(); return; }
      box.classList.add('is-flying'); CST.sfx('pluck');
      setTimeout(() => {
        root.classList.remove('booting'); CST.sfx('whoosh');
        doc.dispatchEvent(new CustomEvent('cst:curtains'));
        setTimeout(() => { box.classList.remove('is-flying'); finish(); CST.sfx('tada'); if (paper) { paper.destroy(); paper = null; } }, 1400);
      }, 560);
    }, fast ? 300 : 800);
  }
  function skip(e) { if (done) return; if (e) e.preventDefault(); converge(true); }
  skipBtn.addEventListener('click', skip);
  doc.addEventListener('keydown', function onKey(e) {
    if (done) { doc.removeEventListener('keydown', onKey); return; }
    if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') skip(e);
  });

  function start() {
    sizeLoss(); drawLoss(); drawSample(1);
    if (CST.gl && CST.gl.pixels) { paper = CST.gl.pixels(sample, { seed: 2.3 }); if (paper) paper.start(); }
    skipBtn.focus({ preventScroll: true });
    if (CST.reduced()) { BOOT_LINES.forEach(l => line(l[0], l[1])); setEpoch(100); return converge(); }
    let i = 0;
    (function bootLine() {
      if (done) return;
      if (i < BOOT_LINES.length) { line(BOOT_LINES[i][0], BOOT_LINES[i][1]); i++; drawSample(1); setTimeout(bootLine, 110); }
      else raf = requestAnimationFrame(frame);
    })();
  }
  if (doc.fonts && doc.fonts.ready) Promise.race([doc.fonts.ready, new Promise(r2 => setTimeout(r2, 600))]).then(start); else start();
})();
