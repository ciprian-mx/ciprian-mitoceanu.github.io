/* Websites page: a TV with a remote. Arrow keys, number keys, the remote or the channel guide change the channel. */
(function () {
  'use strict';
  const CST = window.CST, doc = document, SITES = (window.CST_SITES || []).slice();
  const $ = s => doc.querySelector(s);
  const screen = $('[data-screen]'); if (!screen) return;
  const img = $('[data-shot]'), test = $('[data-testcard]'), testNote = $('[data-testcard-note]'), gustv = $('[data-gustv]');
  const noise = screen.querySelector('.crt__noise'), nx = noise.getContext('2d'), osd = $('[data-osd]'), lower = $('[data-lower]'), off = $('[data-off]');
  const phone = $('[data-phone]'), phoneImg = $('[data-phone-shot]'), grid = $('[data-grid]'), entry = $('[data-entry]');
  const L = { slot: $('[data-slot]'), title: $('[data-title]'), genre: $('[data-genre]'), blurb: $('[data-blurb]'), quip: $('[data-quip]'), visit: $('[data-visit]') };
  const GUS = { slug: 'gus', name: 'Gus TV', live: true, gus: true, genre: 'Nature documentary', url: null,
    blurb: 'A live feed from the burrow, around the clock. Tonight: a hamster eats a tomato. Critics are calling it riveting.',
    quip: 'You found the secret channel. Gus would like a tomato now.' };
  const ALL = SITES.concat([GUS]);
  const pad = n => String(n).padStart(2, '0');
  const domain = u => (u || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  let ch = -1, power = true, osdT, lowerT, entryBuf = '', entryT, gusTick = null;

  /* ---- channel guide grid ---- */
  SITES.forEach((s, i) => {
    const li = doc.createElement('li');
    const shot = s.live ? `<img src="assets/img/sites/${s.slug}-t.webp" alt="" width="400" height="250" loading="lazy">` : '<span class="testcard"><span class="testcard__bars"></span><p>OFF AIR</p></span>';
    li.innerHTML = `<button class="chan" type="button" data-ch="${i}">
      <span class="chan__tv"><span class="chan__screen">${shot}<span class="chan__num">CH ${pad(i + 1)}</span></span></span>
      <span class="chan__meta">${s.name}<small>${s.genre}</small></span></button>`;
    grid.appendChild(li);
  });
  grid.addEventListener('click', e => { const b = e.target.closest('[data-ch]'); if (!b) return; tune(+b.dataset.ch); $('.tvstage').scrollIntoView({ behavior: CST.reduced() ? 'auto' : 'smooth', block: 'start' }); });

  /* ---- static noise ---- */
  let noiseRun = 0;
  function staticBurst(ms) {
    if (CST.reduced()) return;
    const id = ++noiseRun, t0 = performance.now(); noise.classList.add('is-on'); CST.sfx('noise');
    (function f(now) {
      if (id !== noiseRun) return;
      const im = nx.createImageData(160, 100), d = im.data;
      for (let i = 0; i < d.length; i += 4) { const v = 40 + Math.random() * 180; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      nx.putImageData(im, 0, 0);
      if (now - t0 < ms) requestAnimationFrame(f); else noise.classList.remove('is-on');
    })(t0);
  }

  /* ---- browsing animation ---- */
  function browse() {
    img.classList.remove('is-browsing'); img.style.removeProperty('--dist');
    const box = img.parentNode.clientHeight, h = img.offsetHeight;
    if (!CST.reduced() && h - box > 12) {
      const dist = -(h - box); img.style.setProperty('--dist', dist + 'px'); img.style.setProperty('--dur', Math.max(8, Math.min(22, -dist / 34)) + 's');
      void img.offsetWidth; img.classList.add('is-browsing');
    }
  }
  img.addEventListener('load', browse);
  addEventListener('resize', () => { if (!img.hidden) browse(); });

  /* ---- Gus TV ---- */
  function gusLoop(on) {
    if (gusTick) { gusTick.destroy(); gusTick = null; }
    if (!on) return;
    const c = gustv.querySelector('canvas'), x = c.getContext('2d'); let gx = -14;
    gusTick = CST.tick((dt, t) => { x.clearRect(0, 0, c.width, c.height); gx += 0.7; if (gx > c.width + 4) gx = -14; CST.px.draw(x, Math.floor(t / 110) % 2 ? 'GUS_A' : 'GUS_B', gx, 1); }, 20);
    gusTick.start();
  }

  /* ---- tune ---- */
  function tune(i, quiet) {
    if (!power) setPower(true);
    i = ((i % ALL.length) + ALL.length) % ALL.length;
    ch = i; const s = ALL[i];
    if (!quiet) { staticBurst(280); screen.classList.remove('is-switching'); void screen.offsetWidth; if (!CST.reduced()) screen.classList.add('is-switching'); }
    setTimeout(() => {
      img.hidden = test.hidden = gustv.hidden = true; gusLoop(false);
      if (s.gus) { gustv.hidden = false; gusLoop(true); phone.hidden = true; }
      else if (!s.live) { test.hidden = false; testNote.textContent = s.genre === 'Off air' ? 'This channel is off the air' : 'Off the air right now'; phone.hidden = true; }
      else {
        img.hidden = false; img.classList.remove('is-browsing');
        img.src = 'assets/img/sites/' + s.slug + (s.long ? '-long' : '') + '.webp';
        img.alt = 'Screenshot of ' + s.name + (s.long ? ', scrolling through the homepage' : '');
        phone.hidden = false; phoneImg.src = 'assets/img/sites/' + s.slug + '-m.webp';
      }
    }, quiet ? 0 : 140);
    osd.textContent = 'CH ' + (s.gus ? '10' : pad(i + 1)); osd.classList.remove('is-dim'); clearTimeout(osdT); osdT = setTimeout(() => osd.classList.add('is-dim'), 2600);
    lower.innerHTML = ''; lower.append(s.name); if (s.url) { const sm = doc.createElement('small'); sm.textContent = domain(s.url); lower.appendChild(sm); }
    lower.classList.add('is-on'); clearTimeout(lowerT); lowerT = setTimeout(() => lower.classList.remove('is-on'), 3600);
    L.slot.textContent = s.gus ? 'Channel 10, the secret one' : `Channel ${pad(i + 1)}, ${s.live ? 'on air now' : 'off air'}`;
    L.title.textContent = s.name; L.genre.textContent = s.genre; L.blurb.textContent = s.blurb; L.quip.textContent = 'Little me says: ' + s.quip;
    if (s.url) { L.visit.hidden = false; L.visit.href = s.url; L.visit.textContent = s.live ? 'Visit ' + domain(s.url) : 'Try ' + domain(s.url) + ' (offline)'; L.visit.classList.toggle('btn--primary', !!s.live); }
    else L.visit.hidden = true;
    CST.$$('.chan', grid).forEach(b => b.setAttribute('aria-current', String(+b.dataset.ch === i)));
    try { history.replaceState(null, '', '#ch-' + (s.gus ? 10 : i + 1)); } catch (e) { /* file:// */ }
    if (!quiet && CST.guideSay) CST.guideSay(s.quip, 4200);
  }

  /* ---- power & sound ---- */
  const powerBtn = $('[data-r=power]'), muteBtn = $('[data-r=mute]');
  function setPower(on) {
    power = on; off.hidden = on; powerBtn.setAttribute('aria-pressed', String(on));
    if (!on) { gusLoop(false); img.classList.remove('is-browsing'); CST.sfx('close'); } else { CST.sfx('power'); if (ch >= 0 && !img.hidden) browse(); if (ch === ALL.length - 1) gusLoop(true); }
  }
  const syncMute = () => { muteBtn.textContent = CST.settings.sound ? 'Mute' : 'Unmute'; };
  doc.addEventListener('cst:settings', syncMute); syncMute();

  /* ---- number entry (two digits; 10 or 00 is the secret channel) ---- */
  function digit(d) {
    entryBuf += d; entry.textContent = 'CH ' + entryBuf.padEnd(2, '-');
    clearTimeout(entryT);
    const commit = () => {
      const n = parseInt(entryBuf, 10); entryBuf = '';
      if (n === 10 || n === 0) { tune(ALL.length - 1); entry.textContent = 'Secret channel!'; }
      else if (n >= 1 && n <= SITES.length) { tune(n - 1); entry.textContent = ''; }
      else { entry.textContent = 'No channel ' + n; CST.sfx('error'); }
      setTimeout(() => { if (!entryBuf) entry.textContent = ''; }, 1600);
    };
    if (entryBuf.length >= 2 || (entryBuf !== '1' && entryBuf !== '0')) commit(); else entryT = setTimeout(commit, 1000);
  }

  /* ---- remote ---- */
  $('.remote').addEventListener('click', e => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    const r = b.dataset.r; CST.sfx('click');
    if (r === 'power') setPower(!power);
    else if (r === 'mute') { CST.settings.sound = !CST.settings.sound; CST.save(); syncMute(); }
    else if (r === 'up') tune(ch + 1 >= SITES.length ? 0 : ch + 1);
    else if (r === 'down') tune(ch - 1 < 0 || ch >= SITES.length ? SITES.length - 1 : ch - 1);
    else if (r === 'guide') $('#grid').scrollIntoView({ behavior: CST.reduced() ? 'auto' : 'smooth' });
    else if (r === 'ok') { if (!L.visit.hidden) L.visit.click(); }
    else if (/^\d$/.test(r)) digit(r);
  });
  doc.addEventListener('keydown', e => {
    const t = e.target; if (CST.win.stack.length || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === '+') { e.preventDefault(); tune(ch + 1 >= SITES.length ? 0 : ch + 1); }
    else if (e.key === 'ArrowLeft' || e.key === '-') { e.preventDefault(); tune(ch - 1 < 0 || ch >= SITES.length ? SITES.length - 1 : ch - 1); }
    else if (/^\d$/.test(e.key) && !(t && t.closest && t.closest('.remote'))) digit(e.key);
  });

  /* ---- start ---- */
  const m = location.hash.match(/ch-(\d+)/);
  let start = 0;
  if (m) { const n = parseInt(m[1], 10); start = n === 10 ? ALL.length - 1 : Math.max(0, Math.min(SITES.length - 1, n - 1)); }
  tune(start, true);
  if (!CST.reduced()) setTimeout(() => staticBurst(380), 60);
})();

/* Everything in the TV room is cardboard, so it all wobbles when you brush it */
(function () {
  'use strict';
  const CST = window.CST; if (!CST || !CST.toys) return;
  CST.toys.add(document.querySelector('.crt--big'), 'wobble', { lit: true, brush: 0.25, k: 320 });
  CST.toys.add(document.querySelector('.listing'), 'swing', { lit: true, k: 60, brush: 0.5 });
  CST.toys.add(document.querySelector('.remote'), 'drag', { lit: true });
  CST.toys.add(document.querySelector('.phone'), 'wobble', { lit: true });
  CST.toys.add(document.querySelector('.agency__card'), 'lift', { lit: true, tilt: 0.4 });
  CST.toys.all('.chan', 'wobble', { lit: true, brush: 1.2 });
  CST.$$('.btn').forEach(b => { if (!b.dataset.lift) b.dataset.lift = '3'; CST.lit.add(b); });
})();
