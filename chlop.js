/* Utrzymaj chłopa – trzecia mini-gra: podpieraj chwiejącego się, pijanego jegomościa, żeby nie upadł */
(() => {
  'use strict';
  const html = document.documentElement;
  const TAU = Math.PI * 2;
  const LIM = 1.2; // przechył (rad), po którym chłop upada (ok. 69°)
  const PUSH = 5; // siła podparcia (rad/s²)
  const LS = (k, v) => {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* brak dostępu do pamięci */ }
    return null;
  };
  const el = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };
  const anim = (n, c) => { n.classList.remove(c); void n.offsetWidth; n.classList.add(c); };
  const nf = new Intl.NumberFormat('pl-PL');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73;
  const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const norm = (a) => (Array.isArray(a) ? a.filter((e) => e && Number.isInteger(e.s)).map((e) => ({ s: e.s, n: typeof e.n === 'string' ? e.n : '' })) : []);
  const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f\u007f<>&"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  // Ranking ma jeden wpis na gracza: wynik nie wchodzi, jeśli ta ksywa ma już taki sam lub lepszy
  const hasBetter = (nick, value) => { const k = String(nick || '').toLocaleLowerCase('pl'); return !!k && top.some((e) => e.n && e.n.toLocaleLowerCase('pl') === k && e.s >= value); };
  const medalOf = (s) => (s >= 6000 ? ['m3', 'Złoto', 'Złoty medal'] : s >= 3000 ? ['m2', 'Srebro', 'Srebrny medal'] : s >= 1000 ? ['m1', 'Brąz', 'Brązowy medal'] : null);
  const QUIPS = ['Jeszcze jeden kufelek!', 'Idzie jak burza!', 'Chyba trzeba było wziąć taksówkę', 'Droga do domu jest kręta', 'Ktoś tu miał ósme piwo', 'Ulica się kołysze!', 'Trzymaj się, chłopie!', 'Do domu już blisko'];

  let top = [];
  let best = parseInt(LS('bpsChlopBest'), 10) || 0;

  /* ---------- dźwięk i wibracje (wspólne ustawienia z pozostałymi grami) ---------- */
  let ac = null;
  const muted = () => LS('bpsMute') === '1';
  const vib = (p) => { if (LS('bpsVib') !== '0' && navigator.vibrate) navigator.vibrate(p); };
  const initAudio = () => {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
    }
    if (ac && ac.state === 'suspended') ac.resume();
  };
  const tone = (f, d, type, vol, slide, delay) => {
    if (!ac || muted()) return;
    const t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + d);
    g.gain.setValueAtTime(vol || 0.14, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t0);
    o.stop(t0 + d + 0.02);
  };
  const sfx = {
    push: () => tone(170, 0.06, 'square', 0.04, -50),
    hik: () => { tone(900, 0.06, 'square', 0.07); tone(1300, 0.08, 'square', 0.06, 0, 0.07); },
    warn: () => tone(320, 0.09, 'sawtooth', 0.05),
    save: () => { tone(660, 0.08, 'triangle', 0.12); tone(990, 0.14, 'triangle', 0.12, 0, 0.08); },
    ok: () => { tone(988, 0.1, 'sine', 0.13); tone(1319, 0.25, 'sine', 0.13, 0, 0.1); },
    level: () => { tone(523, 0.1, 'triangle', 0.14); tone(659, 0.1, 'triangle', 0.14, 0, 0.1); tone(784, 0.2, 'triangle', 0.14, 0, 0.2); },
    tick: (go) => tone(go ? 988 : 660, go ? 0.18 : 0.09, 'square', 0.08),
    fall: () => tone(300, 0.5, 'sawtooth', 0.14, -220),
    bum: () => tone(90, 0.35, 'square', 0.16, -50),
    over: () => { tone(392, 0.22, 'triangle', 0.14); tone(370, 0.22, 'triangle', 0.14, 0, 0.24); tone(349, 0.22, 'triangle', 0.14, 0, 0.48); tone(311, 0.6, 'triangle', 0.14, -25, 0.72); }
  };

  /* ---------- sieć ---------- */
  const loadTop = () => {
    const req = fetch('/api/record?game=chlop', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { top = norm(d.top); if (top[0] && top[0].s > best) { best = top[0].s; if (hudBest) paintHud(); } return true; })
      .catch(() => false);
    return Promise.race([req, new Promise((res) => setTimeout(() => res(false), 3500))]);
  };
  const postScore = (score, name) => fetch('/api/record', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ score, name, game: 'chlop' })
  }).then((r) => (r.ok ? r.json() : Promise.reject()));

  /* ---------- DOM ---------- */
  let root, canvas, ctx, stage, hudEl, chipScore, hudScore, hudTime, hudBest, hudLevel, hudEvt, cbarI, hint, card, cardBox, rankEl, toast, banner, bTitle, bSub, cntEl, muteBtn;
  let toastT = 0, bannerT = 0, cntT = 0;

  const say = (text) => {
    clearTimeout(toastT);
    toast.textContent = text;
    toast.classList.add('show');
    toastT = setTimeout(() => toast.classList.remove('show'), 1800);
  };

  const big = (text, sub, cls) => {
    bTitle.textContent = text;
    bSub.textContent = sub || '';
    banner.className = 'kf-banner';
    void banner.offsetWidth;
    banner.className = 'kf-banner show' + (cls ? ' ' + cls : '');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => { banner.className = 'kf-banner'; }, 1800);
  };

  const build = () => {
    root = el('div', 'kf-root ch-root');
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Gra Utrzymaj chłopa');
    root.addEventListener('animationend', (e) => { if (e.animationName === 'kfIn') root.classList.remove('kf-in'); });
    canvas = el('canvas', 'kf-canvas ch-canvas');
    canvas.setAttribute('aria-hidden', 'true');
    ctx = canvas.getContext('2d');
    hudEl = el('div', 'kf-hud');
    const row = el('div', 'kf-row');
    chipScore = el('span', 'kf-chip');
    chipScore.append(el('small', '', 'WYNIK '), (hudScore = el('b', '', '0')));
    const c2 = el('span', 'kf-chip');
    c2.append(el('small', '', 'CZAS '), (hudTime = el('b', '', '0:00')));
    const c3 = el('span', 'kf-chip');
    c3.append(el('small', '', 'REKORD '), (hudBest = el('b', '', '0')));
    muteBtn = el('button', 'kf-x kf-m', '♪');
    muteBtn.type = 'button';
    muteBtn.addEventListener('click', () => {
      LS('bpsMute', muted() ? '0' : '1');
      paintMute();
      initAudio();
    });
    const x = el('button', 'kf-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', 'Pauza');
    x.addEventListener('click', () => { if (state === 'ready') closeGame(); else pause(); });
    row.append(chipScore, c2, c3, muteBtn, x);
    const sub = el('div', 'kf-sub');
    hudLevel = el('span', 'kf-chip kf-level', 'POZIOM 1');
    hudEvt = el('span', 'kf-chip kf-pu');
    hudEvt.hidden = true;
    sub.append(hudLevel, hudEvt);
    const cbar = el('div', 'kf-cbar');
    cbar.setAttribute('aria-hidden', 'true');
    cbar.appendChild((cbarI = el('i')));
    hudEl.append(row, sub, cbar);
    chipScore.addEventListener('animationend', () => chipScore.classList.remove('kf-bump'));
    toast = el('div', 'kf-toast');
    toast.setAttribute('aria-live', 'polite');
    banner = el('div', 'kf-banner');
    banner.setAttribute('aria-live', 'polite');
    banner.append((bTitle = el('strong')), (bSub = el('small')));
    cntEl = el('div', 'kf-count');
    cntEl.hidden = true;
    cntEl.setAttribute('role', 'status');
    hint = el('div', 'kf-hint');
    card = el('div', 'pop-pause kf-card');
    card.hidden = true;
    cardBox = el('div', 'pp-box');
    card.appendChild(cardBox);
    root.append(canvas, hudEl, toast, banner, cntEl, hint, card);
    stage = window.bpsScena(root, canvas);
    document.body.appendChild(root);
    paintMute();

    rankEl = el('div', 'pop-pause pop-rank');
    rankEl.hidden = true;
    rankEl.setAttribute('role', 'dialog');
    rankEl.setAttribute('aria-label', 'Ranking Utrzymaj chłopa');
    const rb = el('div', 'pp-box rk-box');
    const rl = el('ol', 'rk-list');
    const rc = el('button', 'rk-close', 'Zamknij');
    rc.type = 'button';
    rb.append(el('div', 'pp-title', 'Ranking – Utrzymaj chłopa'), rl, rc);
    rankEl.appendChild(rb);
    rankEl.addEventListener('click', (e) => { if (e.target === rankEl) rankEl.hidden = true; });
    rc.addEventListener('click', () => { rankEl.hidden = true; });
    document.body.appendChild(rankEl);

    // Dotyk lewej lub prawej połowy ekranu (przytrzymanie) podpiera chłopa z tej strony
    const sideOf = (e) => (e.clientX < canvas.getBoundingClientRect().left + W / 2 ? -1 : 1);
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      initAudio();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* brak przechwytu */ }
      ptr.set(e.pointerId, sideOf(e));
      begin();
    });
    canvas.addEventListener('pointermove', (e) => { if (ptr.has(e.pointerId)) ptr.set(e.pointerId, sideOf(e)); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => canvas.addEventListener(n, (e) => ptr.delete(e.pointerId)));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 150));
    document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'run' || state === 'count')) pause(); });
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', (e) => keys.delete(keyOf(e)));
  };

  const paintMute = () => {
    const m = muted();
    muteBtn.classList.toggle('off', m);
    muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
    muteBtn.setAttribute('aria-label', m ? 'Włącz dźwięk' : 'Wycisz dźwięk');
  };

  const showCard = (title, lines, btns, form, medal) => {
    cardBox.textContent = '';
    cardBox.appendChild(el('div', 'pp-title', title));
    if (medal) {
      const m = el('div', 'kf-medal ' + medal[0]);
      m.setAttribute('role', 'img');
      m.setAttribute('aria-label', medal[2]);
      m.append(el('span', '', '★'), el('small', '', medal[1]));
      cardBox.appendChild(m);
    }
    lines.forEach((l) => cardBox.appendChild(el('p', 'kf-line', l)));
    if (form) cardBox.appendChild(form);
    btns.forEach(([label, fn, primary]) => {
      const b = el('button', primary ? 'pp-go' + (primary === 'again' ? ' kf-again' : '') : '', label);
      b.type = 'button';
      b.addEventListener('click', fn);
      cardBox.appendChild(b);
    });
    card.hidden = false;
    const f = cardBox.querySelector('input, button');
    if (f) f.focus();
  };

  const showRank = () => {
    const list = rankEl.querySelector('.rk-list');
    list.textContent = '';
    if (!top.length) list.appendChild(el('li', 'rkl', 'Brak wyników'));
    top.slice(0, 30).forEach((v, i) => {
      const li = el('li', 'rkl' + (i < 3 ? ' rkl' + (i + 1) : ''));
      li.append(el('span', 'rkn', (i + 1) + '.'), el('span', 'rkm', v.n || '—'), el('em', '', nf.format(v.s)));
      list.appendChild(li);
    });
    rankEl.hidden = false;
    rankEl.querySelector('.rk-close').focus();
  };

  /* ---------- stan gry ---------- */
  let W = 0, H = 0, dpr = 1, hy = 0, gy = 0, CH = 200, hudH = 90;
  let Hc = 3, windS = 0; // wysokość kamery (m), przy której chłop ma 1,7 m; wygładzony wiatr
  let dist = 0; // przebyta droga (m)
  let th = 0, om = 0, nz = 0; // przechył (+ w prawo), prędkość kątowa, losowy szum
  let t = 0, clock = 0, score = 0, final = 0, level = 1, lastLevel = 1, walk = 0, shake = 0, danger = 0;
  let tele = null, nextHik = 2, burst = 0, evNext = 15, windDir = 0, windA = 0, windEnd = 0;
  let scare = false, calm = 0, inp = 0, prevInp = 0, fallT = 0, fallDir = 1, fallA0 = LIM, landed = false;
  let shownScore = -1, shownTime = -1, evTxt = '';
  let fx = [], parts = [];
  let gx = 0, gyo = 0; // przesunięcie chłopa podczas upadku, żeby leżał w kadrze
  let lite = false, rm = false;
  let state = 'off'; // off | ready | count | run | fall | pause | over
  let raf = 0, last = 0;
  const keys = new Set();
  const ptr = new Map();

  const lv = () => Math.min(level, 14);
  const keyOf = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const inpNow = () => {
    let l = keys.has('ArrowLeft') || keys.has('a');
    let r = keys.has('ArrowRight') || keys.has('d');
    ptr.forEach((s) => { if (s < 0) l = true; else r = true; });
    return (r ? 1 : 0) - (l ? 1 : 0);
  };

  /* ---------- rozmiar ---------- */
  const resize = () => {
    if (!root || root.hidden) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = root.clientWidth;
    H = root.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hudH = hudEl.offsetHeight || 90;
    root.style.setProperty('--kf-hud', hudH + 'px');
    hy = Math.max(hudH + 34, H * 0.36);
    gy = H - Math.max(24, H * 0.07);
    CH = Math.max(110, Math.min(gy - hudH - 24, W * 0.62, H * 0.46));
    const ug = clamp((gy - hy) / (H - hy), 0.3, 1);
    Hc = Math.max(0.8, (1.7 * (H - hy) * ug) / CH);
    stage.resize({ W, H, hy, gy, Hc, CH });
    if (state !== 'run') draw();
  };

  /* ---------- HUD ---------- */
  const paintHud = () => {
    const sc = Math.floor(score);
    hudScore.textContent = nf.format(sc);
    hudBest.textContent = nf.format(Math.max(best, sc));
    hudTime.textContent = fmt(t);
    hudLevel.textContent = 'POZIOM ' + level;
    shownScore = sc;
    shownTime = Math.floor(t);
  };

  const reset = () => {
    th = (Math.random() < 0.5 ? -1 : 1) * 0.05;
    om = 0; nz = 0; gx = 0; gyo = 0;
    t = 0; score = 0; level = 1; lastLevel = 1; walk = 0; dist = 0; shake = 0; danger = 0;
    tele = null; nextHik = 2.4; burst = 0; evNext = 14 + Math.random() * 6; windDir = 0; windA = 0; windEnd = 0;
    scare = false; calm = 0; inp = 0; prevInp = 0; fallT = 0; landed = false;
    shownScore = -1; shownTime = -1; evTxt = '';
    fx = []; parts = [];
    hudEvt.hidden = true;
    cbarI.style.width = '0%';
    banner.className = 'kf-banner';
    clearTimeout(cntT);
    cntEl.hidden = true;
    keys.clear();
    ptr.clear();
    paintHud();
  };

  const open = () => {
    if (!root) build();
    root.hidden = false;
    anim(root, 'kf-in');
    html.classList.add('rank-open', 'game-lock');
    initAudio();
    try { rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { rm = false; }
    lite = rm || (navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2;
    stage.open({ lite, calm: rm });
    resize();
    loadTop();
    start();
  };

  const startLoop = () => {
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  const buildHint = () => {
    hint.textContent = '';
    hint.appendChild(el('h2', 'kf-title', 'Utrzymaj chłopa'));
    hint.appendChild(el('div', 'kf-brand', 'Bar Pod Strzechą'));
    if (best > 0) hint.appendChild(el('p', 'kf-rec', 'Rekord: ' + nf.format(best) + ' pkt'));
    hint.appendChild(el('p', 'kf-how', 'Chłop wraca z baru i się chwieje! Dotknij i przytrzymaj tę stronę ekranu, w którą się przechyla, aby go podeprzeć (klawisze ← → lub A D). Dotknij, aby zacząć.'));
  };

  const start = () => {
    card.hidden = true;
    reset();
    state = 'ready';
    buildHint();
    hint.hidden = false;
    startLoop();
  };

  const countdown = () => {
    clearTimeout(cntT);
    state = 'count';
    hint.hidden = true;
    card.hidden = true;
    startLoop();
    let n = 3;
    const step = () => {
      if (state !== 'count') return;
      if (n === 0) {
        cntEl.hidden = true;
        sfx.tick(true);
        state = 'run';
        last = performance.now();
        return;
      }
      cntEl.textContent = String(n);
      cntEl.hidden = false;
      anim(cntEl, 'kf-pop');
      sfx.tick(false);
      n--;
      cntT = setTimeout(step, 700);
    };
    step();
  };

  const begin = () => {
    if (state === 'ready') countdown();
  };

  const closeGame = () => {
    cancelAnimationFrame(raf);
    clearTimeout(cntT);
    cntEl.hidden = true;
    state = 'off';
    stage.close();
    root.hidden = true;
    rankEl.hidden = true;
    keys.clear();
    ptr.clear();
    html.classList.remove('rank-open', 'game-lock');
  };

  function pause() {
    if (state !== 'run' && state !== 'count') return;
    clearTimeout(cntT);
    cntEl.hidden = true;
    cancelAnimationFrame(raf);
    state = 'pause';
    keys.clear();
    ptr.clear();
    showCard('Pauza', [], [
      ['▶ Wznów', resume, true],
      ['✕ Zakończ grę', closeGame]
    ]);
  }

  const resume = () => {
    card.hidden = true;
    countdown();
  };

  function onKey(e) {
    if (!root || root.hidden) return;
    if (e.key === 'Escape') {
      if (!rankEl.hidden) rankEl.hidden = true;
      else if (state === 'run' || state === 'count') pause();
      else if (state === 'pause') resume();
      else closeGame();
      return;
    }
    const k = keyOf(e);
    if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(k)) {
      keys.add(k);
      begin();
      e.preventDefault();
    }
  }

  /* ---------- efekty ---------- */
  const toWorld = (lx, ly) => {
    const s = Math.sin(th);
    const c = Math.cos(th);
    return [W / 2 + gx + lx * c - ly * s, gy + gyo + lx * s + ly * c];
  };
  const float = (px, py, text, color) => fx.push({ x: px, y: py, text, color, life: 1.2 });
  const addP = (p) => { if (parts.length < (lite ? 50 : 140)) parts.push(p); };
  const droplets = (n, dirX) => {
    const [mx, my] = toWorld(0.24 * CH + 0.3 * CH * Math.sin(0.32), -0.66 * CH + 0.3 * CH * Math.cos(0.32));
    for (let i = 0; i < n; i++) {
      addP({ x: mx, y: my - CH * 0.08, vx: dirX * (40 + Math.random() * 120) + (Math.random() - 0.5) * 80, vy: -120 - Math.random() * 160, life: 0.7 + Math.random() * 0.4, c: '#f0b400', r: 2 + Math.random() * 2.6 });
    }
  };
  const dust = () => {
    const px = W / 2 + gx + Math.sin(th) * CH * 0.5;
    for (let i = 0; i < (lite ? 8 : 18); i++) {
      addP({ x: px, y: gy, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 120, life: 0.6 + Math.random() * 0.4, c: '#b8aab8', r: 6 + Math.random() * 8, puff: 1 });
    }
  };
  const stepFx = (dt) => {
    shake = Math.max(0, shake - dt * 2.4);
    for (let i = fx.length - 1; i >= 0; i--) {
      fx[i].life -= dt;
      fx[i].y -= 42 * dt;
      if (fx[i].life <= 0) fx.splice(i, 1);
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      p.vy += 700 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) parts.splice(i, 1);
    }
  };
  const award = (pts, label) => {
    score += pts;
    anim(chipScore, 'kf-bump');
    const [hx, hyy] = toWorld(0, -CH * 1.0);
    float(hx, hyy - CH * 0.05, label + ' +' + pts, '#8dffb0');
  };

  /* ---------- logika ---------- */
  const startEvent = () => {
    if (Math.random() < 0.5) {
      windDir = Math.random() < 0.5 ? -1 : 1;
      windA = windDir * (0.7 + 0.13 * lv());
      windEnd = t + 4;
      big('Wiatr!', windDir > 0 ? 'Wieje w prawo' : 'Wieje w lewo', 'boss');
      sfx.warn();
    } else {
      burst = 3;
      nextHik = t;
      big('Czkawka!', 'Trzymaj się!', 'boss');
    }
    evNext = t + 14 + Math.random() * 8;
  };

  const fall = () => {
    state = 'fall';
    fallT = 0;
    landed = false;
    fallDir = th >= 0 ? 1 : -1;
    fallA0 = Math.abs(th);
    inp = 0;
    tele = null;
    keys.clear();
    ptr.clear();
    hudEvt.hidden = true;
    shake = 0.8;
    sfx.fall();
    vib([40, 30, 60]);
  };

  const fallStep = (dt) => {
    fallT += dt;
    const p = Math.min(1, fallT / 0.55);
    th = fallDir * (fallA0 + (1.53 - fallA0) * p * p);
    gx = -fallDir * Math.max(0, CH * 1.02 + 16 - W / 2) * p;
    gyo = -0.27 * CH * p;
    if (p >= 1 && !landed) {
      landed = true;
      shake = 1;
      dust();
      sfx.bum();
      big('GLEBA!', '', 'boss');
    }
    if (fallT >= 1.6) over();
  };

  const update = (dt) => {
    t += dt;
    const L = lv();
    level = 1 + Math.floor(t / 15);
    if (level !== lastLevel) {
      lastLevel = level;
      big('Poziom ' + level, QUIPS[(level - 2) % QUIPS.length]);
      sfx.level();
    }
    walk += dt * (5 + 0.35 * L);
    dist += dt * (1 + 0.08 * L);

    // Odwrócone wahadło: grawitacja przewraca chłopa, szum i czkawka go szarpią, gracz podpiera
    const ramp = Math.min(1, 0.3 + t / 20);
    const k = 2.4 + 0.2 * (L - 1);
    nz += -1.6 * nz * dt + 1.6 * (0.4 + 0.09 * L) * ramp * Math.sqrt(dt) * gauss();
    inp = inpNow();
    if (inp !== 0 && inp !== prevInp) sfx.push();
    prevInp = inp;
    let acc = k * Math.sin(th) + nz - 0.35 * om - PUSH * inp;
    if (windEnd > t) acc += windA;
    om += acc * dt;
    th += om * dt;

    if (!tele && t >= nextHik) {
      tele = { dir: Math.random() < 0.5 ? -1 : 1, at: t + 0.35, mag: Math.min(2.4, (0.45 + 0.08 * L) * (0.8 + Math.random() * 0.4)) };
      sfx.hik();
      const [hx, hyy] = toWorld(0, -CH * 1.0);
      float(hx, hyy - CH * 0.05, 'hik!', '#ffe9a8');
    }
    if (tele && t >= tele.at) {
      om += tele.dir * tele.mag;
      shake = 0.5;
      droplets(lite ? 3 : 7, tele.dir);
      vib(12);
      tele = null;
      burst = Math.max(0, burst - 1);
      nextHik = t + (burst > 0 ? 0.7 : Math.max(0.9, 3.2 - 0.2 * L) * (0.7 + Math.random() * 0.6));
    }
    if (windEnd && t >= windEnd) { windEnd = 0; windDir = 0; }
    if (t >= evNext && !windEnd && burst === 0) startEvent();

    const a = Math.abs(th);
    danger = a / LIM;
    score += (10 + 22 * Math.pow(Math.max(0, 1 - a / 0.6), 2)) * (1 + 0.2 * (L - 1)) * dt;
    if (a > 0.85) {
      if (!scare) sfx.warn();
      scare = true;
    } else if (scare && a < 0.4) {
      scare = false;
      award(75, 'Cudem!');
      sfx.save();
    }
    calm = a < 0.09 ? calm + dt : Math.min(0, calm);
    if (calm >= 4) {
      calm = -2;
      award(100, 'Idealnie!');
      sfx.ok();
    }
    if (a >= LIM) { fall(); return; }

    const sc = Math.floor(score);
    if (sc !== shownScore || Math.floor(t) !== shownTime) paintHud();
    cbarI.style.width = Math.min(100, danger * 100).toFixed(0) + '%';
    cbarI.style.backgroundColor = 'hsl(' + Math.round(120 - 120 * Math.min(1, danger * 1.15)) + ',80%,50%)';
    const et = windEnd > t ? 'Wiatr ' + (windDir > 0 ? '→ ' : '← ') + Math.ceil(windEnd - t) + 's' : '';
    if (et !== evTxt) {
      evTxt = et;
      hudEvt.hidden = !et;
      hudEvt.textContent = et;
    }
  };

  function loop(now) {
    if (state !== 'run' && state !== 'count' && state !== 'ready' && state !== 'fall') return;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    clock += dt;
    if (state === 'run') update(dt);
    else if (state === 'fall') {
      fallStep(dt);
      if (state === 'over') return;
    }
    stepFx(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  /* ---------- rysowanie ---------- */
  const rrect = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  const star = (cx, cy, r, rot) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const an = rot + (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr);
    }
    ctx.closePath();
  };

  const drawWind = () => {
    if (windEnd <= t || rm || state !== 'run') return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.24)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const y = hy * 0.3 + ((i * 0.37) % 1) * (gy - hy * 0.3);
      const len = 60 + (i % 3) * 40;
      const x = ((((i * 0.173 + t * 0.9 * windDir) % 1) + 1) % 1) * (W + len * 2) - len;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - windDir * len, y);
      ctx.stroke();
    }
    ctx.restore();
  };

  /* ---------- chłop ---------- */
  // Tkaniny malowane raz na rozmiar; ubranie rysowane jest w jednostkach wzrostu (1 = CH)
  let cloth = null;
  const makeCloth = () => {
    const k = CH * dpr;
    const tile = (u, paint) => {
      const c = document.createElement('canvas');
      const n = (c.width = c.height = Math.max(8, Math.round(u * k)));
      paint(c.getContext('2d'), n);
      const p = ctx.createPattern(c, 'repeat');
      if (!p || !p.setTransform || !window.DOMMatrix) return null;
      p.setTransform(new DOMMatrix([u / n, 0, 0, u / n, 0, 0]));
      return p;
    };
    const grain = (g, n, a) => {
      for (let i = 0; i < n * n * 0.25; i++) {
        g.fillStyle = (Math.random() < 0.5 ? 'rgba(255,255,255,' : 'rgba(0,0,0,') + (Math.random() * a).toFixed(3) + ')';
        g.fillRect(Math.random() * n, Math.random() * n, 1, 1);
      }
    };
    const tartan = tile(0.135, (g, n) => {
      g.fillStyle = '#b3291f';
      g.fillRect(0, 0, n, n);
      const band = (o, w, c) => {
        g.fillStyle = c;
        g.fillRect(o * n, 0, w * n, n);
        g.fillRect(0, o * n, n, w * n);
      };
      band(0.06, 0.36, 'rgba(38,8,14,.48)');
      band(0.2, 0.08, 'rgba(12,4,10,.5)');
      band(0.68, 0.045, 'rgba(255,226,170,.5)');
      band(0.79, 0.03, 'rgba(20,40,30,.55)');
      // splot skośny
      g.strokeStyle = 'rgba(0,0,0,.13)';
      g.lineWidth = 1;
      for (let i = -n; i < n; i += 3) { g.beginPath(); g.moveTo(i, n); g.lineTo(i + n, 0); g.stroke(); }
      grain(g, n, 0.14);
    });
    const denim = tile(0.1, (g, n) => {
      g.fillStyle = '#3d5180';
      g.fillRect(0, 0, n, n);
      g.lineWidth = 1;
      for (let i = -n; i < n; i += 2.5) {
        g.strokeStyle = i % 5 ? 'rgba(190,210,250,.15)' : 'rgba(8,12,34,.26)';
        g.beginPath(); g.moveTo(i, n); g.lineTo(i + n * 0.5, 0); g.stroke();
        g.beginPath(); g.moveTo(i + n * 0.5, n); g.lineTo(i + n, 0); g.stroke();
      }
      grain(g, n, 0.2);
    });
    const tweed = tile(0.05, (g, n) => {
      g.fillStyle = '#6e6a70';
      g.fillRect(0, 0, n, n);
      const st = n / 6;
      g.lineWidth = Math.max(1, st * 0.42);
      for (let i = -2; i < 9; i++) {
        g.strokeStyle = i % 2 ? 'rgba(226,218,206,.5)' : 'rgba(26,24,34,.5)';
        g.beginPath(); g.moveTo(0, i * st); g.lineTo(n / 2, (i + 1.5) * st); g.lineTo(n, i * st); g.stroke();
      }
      grain(g, n, 0.2);
    });
    cloth = { tartan: tartan || '#b3291f', denim: denim || '#3d5180', tweed: tweed || '#6e6a70', key: k };
  };

  const INK = 'rgba(26,12,12,.72)';
  const edge = (w) => { ctx.lineWidth = w || 0.0085; ctx.strokeStyle = INK; ctx.stroke(); };
  const oval = (x, y, rx, ry, rot, a0, a1) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, a0 || 0, a1 === undefined ? TAU : a1); };
  const paint = (c) => { ctx.fillStyle = c; ctx.fill(); };
  const line = (c, w, pts) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    if (pts.length === 4) ctx.lineTo(pts[2], pts[3]);
    else ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    ctx.stroke();
  };
  const linG = (x0, y0, x1, y1, st) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < st.length; i += 2) g.addColorStop(st[i], st[i + 1]);
    return g;
  };
  const radG = (x0, y0, r0, x1, y1, r1, st) => {
    const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (let i = 0; i < st.length; i += 2) g.addColorStop(st[i], st[i + 1]);
    return g;
  };
  const DARK = 'rgba(12,6,22,';

  const drawLeg = (sd) => {
    // krok w stronę kamery: stopa z przodu jest większa i niżej, tylna unosi się i cofa
    const ph = walk + (sd > 0 ? Math.PI : 0);
    const up = Math.max(0, Math.sin(ph));
    const fw = -Math.cos(ph) * (walk ? 1 : 0);
    const k = 1 + fw * 0.07 - up * 0.02;
    const fy = -0.005 + fw * 0.012 - up * 0.036;
    const x = sd * 0.1;
    const fx0 = x + sd * 0.018;
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(x - 0.088, -0.37);
      ctx.quadraticCurveTo(x - 0.083 * k, -0.2, fx0 - 0.072 * k, fy - 0.07);
      ctx.lineTo(fx0 + 0.072 * k, fy - 0.07);
      ctx.quadraticCurveTo(x + 0.083 * k, -0.2, x + 0.088, -0.37);
      ctx.closePath();
    };
    shape();
    paint(cloth.denim);
    paint(linG(x - 0.09, 0, x + 0.09, 0, [0, DARK + '.58)', 0.34, 'rgba(190,210,255,.16)', 0.6, DARK + '.05)', 1, DARK + '.6)']));
    paint(linG(0, -0.36, 0, fy - 0.07, [0, DARK + '.6)', 0.35, DARK + '0)', 0.8, DARK + '.02)', 1, DARK + '.4)']));
    edge();
    // przetarte kolano, zagniecenia i szew
    oval(x, -0.2 + fy * 0.5, 0.036, 0.042);
    paint(radG(x, -0.2 + fy * 0.5, 0, x, -0.2 + fy * 0.5, 0.042, [0, 'rgba(206,220,255,.26)', 1, 'rgba(206,220,255,0)']));
    for (let i = 0; i < 3; i++) {
      const y = -0.155 + i * 0.026 + fy * 0.7;
      line(DARK + '.34)', 0.006, [x - 0.068, y, x - 0.02, y + 0.016, x + 0.026 - i * 0.012, y + 0.004]);
      line('rgba(200,215,255,.14)', 0.004, [x - 0.064, y + 0.008, x - 0.02, y + 0.023, x + 0.022 - i * 0.012, y + 0.011]);
    }
    ctx.setLineDash([0.012, 0.009]);
    line('rgba(240,186,96,.6)', 0.0045, [x + sd * 0.07, -0.33, fx0 + sd * 0.062, fy - 0.12]);
    ctx.setLineDash([]);
    // podwinięta nogawka
    rrect(fx0 - 0.081 * k, fy - 0.1, 0.162 * k, 0.036, 0.011);
    paint('#8496bd');
    paint(linG(fx0 - 0.08, 0, fx0 + 0.08, 0, [0, DARK + '.55)', 0.4, DARK + '0)', 1, DARK + '.55)']));
    edge(0.007);
    // but: cholewka, nosek, sznurówki i podeszwa
    ctx.save();
    ctx.translate(fx0 + sd * 0.008, fy);
    ctx.scale(k, k);
    rrect(-0.096, -0.021, 0.192, 0.03, 0.013);
    paint('#1a1113');
    edge(0.007);
    for (let i = -4; i < 5; i++) line('rgba(150,120,110,.3)', 0.004, [i * 0.019, -0.008, i * 0.019, 0.005]);
    ctx.beginPath();
    ctx.moveTo(-0.091, -0.016);
    ctx.bezierCurveTo(-0.108, -0.085, -0.055, -0.1, 0, -0.1);
    ctx.bezierCurveTo(0.055, -0.1, 0.108, -0.085, 0.091, -0.016);
    ctx.closePath();
    paint(linG(0, -0.1, 0, -0.01, [0, '#7c4a28', 0.5, '#57301a', 1, '#28130b']));
    paint(radG(-0.03, -0.055, 0, -0.03, -0.055, 0.06, [0, 'rgba(255,218,170,.5)', 0.35, 'rgba(255,200,140,.13)', 1, 'rgba(255,200,140,0)']));
    edge();
    line(DARK + '.5)', 0.006, [-0.07, -0.05, 0, -0.082, 0.07, -0.05]);
    for (let i = 0; i < 3; i++) line('#d9b98a', 0.0075, [-0.026, -0.094 + i * 0.011, 0.026, -0.09 + i * 0.011]);
    ctx.restore();
  };

  const drawTorso = (wob) => {
    // biodra
    oval(0, -0.35, 0.192, 0.072);
    paint(cloth.denim);
    paint(linG(-0.21, 0, 0.21, 0, [0, DARK + '.6)', 0.5, DARK + '.25)', 1, DARK + '.6)']));
    edge();
    line(DARK + '.5)', 0.008, [0, -0.34, 0.006, -0.3, 0, -0.275]);
    ctx.save();
    ctx.translate(wob * 0.4, Math.abs(wob));
    ctx.scale(1 + wob * 0.5, 1 - wob * 0.5);
    // brzuch wystający spod koszuli
    oval(0, -0.41, 0.222, 0.118);
    paint(radG(-0.04, -0.37, 0.02, 0, -0.4, 0.23, [0, '#f3bd94', 0.6, '#dd9a72', 1, '#9c5a42']));
    edge();
    oval(0.004, -0.322, 0.012, 0.007);
    paint('rgba(110,48,34,.75)');
    for (let i = -3; i < 4; i++) line('rgba(70,36,22,.4)', 0.0035, [i * 0.016, -0.304, i * 0.018, -0.298]);
    // koszula
    const shirt = () => {
      ctx.beginPath();
      ctx.moveTo(-0.09, -0.765);
      ctx.bezierCurveTo(-0.235, -0.75, -0.285, -0.62, -0.272, -0.5);
      ctx.bezierCurveTo(-0.265, -0.41, -0.215, -0.345, -0.15, -0.332);
      ctx.quadraticCurveTo(-0.03, -0.372, 0, -0.366);
      ctx.quadraticCurveTo(0.03, -0.372, 0.15, -0.332);
      ctx.bezierCurveTo(0.215, -0.345, 0.265, -0.41, 0.272, -0.5);
      ctx.bezierCurveTo(0.285, -0.62, 0.235, -0.75, 0.09, -0.765);
      ctx.closePath();
    };
    shirt();
    ctx.save();
    ctx.clip();
    // krata wybrzuszona na brzuchu: pasy tkaniny rozszerzają się w środku
    ctx.translate(0, -0.53);
    for (let i = 0; i < 12; i++) {
      const y0 = -0.25 + i * 0.042;
      const m = 1 - Math.pow((y0 + 0.02) / 0.34, 2) * 0.24;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-0.3, y0, 0.6, 0.0435);
      ctx.clip();
      ctx.scale(m * 1.12, 1);
      ctx.fillStyle = cloth.tartan;
      ctx.fillRect(-0.36, -0.3, 0.72, 0.6);
      ctx.restore();
    }
    ctx.translate(0, 0.53);
    ctx.fillStyle = radG(-0.07, -0.6, 0.03, -0.01, -0.54, 0.3, [0, 'rgba(255,226,190,.36)', 0.3, 'rgba(255,200,160,.1)', 0.62, DARK + '.1)', 1, DARK + '.78)']);
    ctx.fillRect(-0.3, -0.8, 0.6, 0.5);
    ctx.fillStyle = linG(0, -0.48, 0, -0.33, [0, DARK + '0)', 1, DARK + '.58)']);
    ctx.fillRect(-0.3, -0.5, 0.6, 0.2);
    // cień głowy
    oval(0.01, -0.752, 0.15, 0.062);
    paint(DARK + '.5)');
    // naprężony materiał przy guzikach
    for (let i = 0; i < 3; i++) {
      const y = -0.64 + i * 0.09;
      [-1, 1].forEach((sd) => {
        line(DARK + '.34)', 0.006, [sd * 0.016, y, sd * 0.07, y - 0.012, sd * (0.115 - i * 0.008), y - 0.034]);
        line(DARK + '.28)', 0.005, [sd * 0.016, y + 0.006, sd * 0.06, y + 0.014, sd * 0.1, y + 0.036]);
      });
    }
    [-1, 1].forEach((sd) => {
      line(DARK + '.36)', 0.009, [sd * 0.262, -0.57, sd * 0.215, -0.56, sd * 0.19, -0.6]);
      line(DARK + '.3)', 0.008, [sd * 0.268, -0.5, sd * 0.225, -0.48, sd * 0.2, -0.5]);
    });
    ctx.restore();
    shirt();
    edge(0.01);
    // plisa, prześwity i guziki
    line(DARK + '.55)', 0.007, [0.022, -0.76, 0.03, -0.55, 0.02, -0.37]);
    line('rgba(255,210,180,.2)', 0.004, [0.016, -0.76, 0.024, -0.55, 0.014, -0.37]);
    [-0.595, -0.505].forEach((y) => {
      oval(0.009, y, 0.009, 0.024);
      paint('#d99a74');
      edge(0.005);
    });
    for (let i = 0; i < 4; i++) {
      const y = -0.64 + i * 0.09 - (i === 3 ? 0.012 : 0);
      oval(0.006, y + 0.004, 0.0165, 0.0165);
      paint(DARK + '.55)');
      oval(0.006, y, 0.0155, 0.0155);
      paint(radG(0, y - 0.006, 0, 0.006, y, 0.017, [0, '#fffbee', 0.6, '#e9d6ae', 1, '#a98d5e']));
      ctx.fillStyle = '#5b4020';
      ctx.fillRect(0.0015, y - 0.0035, 0.003, 0.003);
      ctx.fillRect(0.0085, y - 0.0035, 0.003, 0.003);
      ctx.fillRect(0.0015, y + 0.0025, 0.003, 0.003);
      ctx.fillRect(0.0085, y + 0.0025, 0.003, 0.003);
    }
    // szelki ze skóry
    [-1, 1].forEach((sd) => {
      const p = [sd * 0.12, -0.752, sd * 0.212, -0.55, sd * 0.158, -0.352];
      line(DARK + '.42)', 0.046, [p[0] + 0.008, p[1], p[2] + 0.008, p[3], p[4] + 0.006, p[5] + 0.006]);
      line('#2b170c', 0.041, p);
      line('#8a5427', 0.032, p);
      line('rgba(255,206,140,.34)', 0.007, [p[0] - 0.006, p[1], p[2] - 0.006, p[3], p[4] - 0.006, p[5]]);
      ctx.setLineDash([0.009, 0.008]);
      line('rgba(246,214,150,.75)', 0.003, [p[0] + 0.011, p[1], p[2] + 0.011, p[3], p[4] + 0.011, p[5]]);
      ctx.setLineDash([]);
      rrect(sd * 0.178 - 0.027, -0.44, 0.054, 0.036, 0.007);
      paint(linG(0, -0.44, 0, -0.404, [0, '#fff0b8', 0.45, '#d9a53a', 1, '#7f5512']));
      edge(0.006);
      rrect(sd * 0.178 - 0.014, -0.43, 0.028, 0.016, 0.003);
      paint('#4a2c12');
    });
    ctx.restore();
  };

  const drawHand = (sd, grip) => {
    const skin = radG(-0.012, 0.012, 0, 0, 0.026, 0.066, [0, '#ffd3ac', 0.6, '#eaa67c', 1, '#b06a4b']);
    if (!grip) {
      // kciuk do środka, cztery lekko rozstawione palce
      ctx.save();
      ctx.rotate(sd * 0.75);
      rrect(-0.014, 0.012, 0.028, 0.06, 0.014);
      paint(skin);
      edge(0.007);
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate((i - 1.5) * 0.0225, 0.042);
        ctx.rotate(-(i - 1.5) * 0.15);
        rrect(-0.0125, 0, 0.025, 0.05 - Math.abs(i - 1.4) * 0.006, 0.0125);
        paint(skin);
        edge(0.007);
        ctx.restore();
      }
    }
    oval(0, 0.022, 0.05, 0.044);
    paint(skin);
    edge(0.007);
    if (!grip) for (let i = 0; i < 3; i++) line('rgba(130,64,44,.4)', 0.004, [(i - 1) * 0.022, 0.042, (i - 1) * 0.022, 0.054]);
  };

  const drawArm = (sd, ang) => {
    ctx.save();
    ctx.translate(sd * 0.235, -0.66);
    ctx.rotate(-ang);
    ctx.save();
    ctx.translate(0, 0.285);
    drawHand(sd, sd > 0);
    ctx.restore();
    const sleeve = () => {
      ctx.beginPath();
      ctx.moveTo(-0.064, 0.005);
      ctx.bezierCurveTo(-0.066, -0.082, 0.066, -0.082, 0.064, 0.005);
      ctx.bezierCurveTo(0.068, 0.1, 0.052, 0.13, 0.055, 0.262);
      ctx.lineTo(-0.055, 0.262);
      ctx.bezierCurveTo(-0.052, 0.13, -0.068, 0.1, -0.064, 0.005);
      ctx.closePath();
    };
    sleeve();
    ctx.save();
    ctx.rotate(0.12 * sd);
    paint(cloth.tartan);
    ctx.restore();
    paint(linG(-0.066, 0, 0.066, 0, [0, DARK + '.66)', 0.32, 'rgba(255,220,180,.24)', 0.55, DARK + '.05)', 1, DARK + '.68)']));
    paint(linG(0, 0.14, 0, 0.262, [0, DARK + '0)', 1, DARK + '.3)']));
    edge(0.01);
    // zagniecenia w łokciu
    for (let i = 0; i < 3; i++) {
      const y = 0.09 + i * 0.027;
      line(DARK + '.4)', 0.007, [-sd * 0.058, y, -sd * 0.01, y + 0.016, sd * (0.03 - i * 0.008), y + 0.002]);
      line('rgba(255,214,180,.2)', 0.004, [-sd * 0.054, y + 0.009, -sd * 0.01, y + 0.025, sd * 0.02, y + 0.012]);
    }
    rrect(-0.059, 0.24, 0.118, 0.04, 0.012);
    paint(cloth.tartan);
    paint(linG(-0.06, 0, 0.06, 0, [0, DARK + '.55)', 0.4, 'rgba(255,230,200,.3)', 1, DARK + '.55)']));
    edge(0.008);
    oval(sd * 0.03, 0.26, 0.0075, 0.0075);
    paint('#efe0bd');
    ctx.restore();
    return [sd * 0.235 + Math.sin(ang) * 0.3, -0.66 + Math.cos(ang) * 0.3];
  };

  const drawMug = (mx, my, a) => {
    ctx.save();
    ctx.translate(mx, my - 0.01);
    ctx.rotate(-a);
    // ucho ze szkła
    oval(0.062, -0.062, 0.034, 0.045);
    ctx.lineWidth = 0.021; ctx.strokeStyle = 'rgba(20,16,26,.6)'; ctx.stroke();
    ctx.lineWidth = 0.014; ctx.strokeStyle = '#cfd6dc'; ctx.stroke();
    oval(0.06, -0.065, 0.034, 0.045, 0, 3.6, 5.6);
    ctx.lineWidth = 0.005; ctx.strokeStyle = '#fff'; ctx.stroke();
    const glass = () => rrect(-0.063, -0.145, 0.126, 0.172, 0.018);
    glass();
    paint('rgba(206,220,232,.34)');
    ctx.save();
    ctx.clip();
    // piwo trzyma poziom, a faluje razem z chwianiem
    ctx.rotate(clamp(om * 0.07, -0.16, 0.16));
    ctx.fillStyle = linG(-0.06, 0, 0.06, 0, [0, '#a85c00', 0.22, '#f0a30c', 0.5, '#ffd24a', 0.8, '#e59a08', 1, '#8f4c00']);
    ctx.fillRect(-0.09, -0.115, 0.18, 0.126);
    ctx.fillStyle = linG(0, -0.11, 0, 0.01, [0, 'rgba(255,246,190,.5)', 0.4, 'rgba(255,240,170,0)', 1, 'rgba(90,40,0,.4)']);
    ctx.fillRect(-0.09, -0.115, 0.18, 0.126);
    ctx.fillStyle = 'rgba(255,252,226,.85)';
    for (let i = 0; i < 9; i++) {
      const f = (clock * (0.22 + (i % 3) * 0.08) + i * 0.37) % 1;
      ctx.beginPath();
      ctx.arc(-0.045 + ((i * 0.618) % 1) * 0.09 + Math.sin(f * 9 + i) * 0.002, 0.005 - f * 0.11, 0.0022 + (i % 3) * 0.0008, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // szlif szkła
    for (let i = -1; i < 2; i++) {
      oval(i * 0.037, -0.045, 0.0145, 0.044);
      paint(linG(i * 0.037 - 0.015, 0, i * 0.037 + 0.015, 0, [0, 'rgba(255,255,255,.42)', 0.4, 'rgba(255,255,255,.04)', 1, 'rgba(90,40,0,.26)']));
    }
    glass();
    ctx.lineWidth = 0.007; ctx.strokeStyle = 'rgba(240,246,250,.8)'; ctx.stroke();
    line('rgba(255,255,255,.85)', 0.007, [-0.052, -0.12, -0.052, 0.005]);
    // piana
    const puff = 0.006 + Math.min(0.016, Math.abs(om) * 0.006);
    const foam = radG(-0.02, -0.18, 0.01, 0, -0.15, 0.09, [0, '#fffef6', 0.6, '#fbecc6', 1, '#d8b97c']);
    ctx.beginPath();
    [[-0.05, -0.148, 0.027], [-0.02, -0.16, 0.031], [0.016, -0.163, 0.032], [0.05, -0.149, 0.026], [0, -0.142, 0.036], [-0.058, -0.12, 0.012], [0.03, -0.122, 0.016]].forEach(([x, y, r]) => {
      ctx.moveTo(x + r + puff, y);
      ctx.arc(x, y - puff * 0.5, r + puff * 0.5, 0, TAU);
    });
    paint(foam);
    ctx.fillStyle = 'rgba(160,120,60,.35)';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-0.045 + i * 0.015, -0.143 - ((i * 7) % 4) * 0.007, 0.003, 0, TAU); ctx.fill(); }
    // palce na kuflu
    for (let i = 0; i < 4; i++) {
      rrect(-0.07, -0.054 + i * 0.0215, 0.074 - (i === 3 ? 0.012 : 0), 0.0235, 0.0115);
      paint(linG(-0.07, 0, 0.005, 0, [0, '#b56f50', 0.45, '#f4b88e', 1, '#dc956c']));
      edge(0.006);
    }
    ctx.restore();
  };

  const drawHead = (a, dg, dead) => {
    const wide = dg > 0.5;
    const R = 0.135;
    ctx.save();
    ctx.translate(0, -0.83);
    ctx.rotate(a * 0.3 + Math.sin(clock * 2.4) * 0.05);
    ctx.scale(R, R);
    ctx.lineJoin = ctx.lineCap = 'round';
    const ew = 0.065;
    // uszy i siwiejące włosy po bokach
    [-1, 1].forEach((sd) => {
      oval(sd * 1.02, 0.08, 0.23, 0.3, sd * 0.2);
      paint(linG(sd * 0.85, 0, sd * 1.25, 0, [0, '#b9694e', 1, '#eba47d']));
      edge(ew);
      oval(sd * 1.05, 0.09, 0.1, 0.17, sd * 0.2);
      paint('rgba(150,62,46,.6)');
    });
    // twarz: szersza w policzkach, podwójny podbródek
    const face = () => {
      ctx.beginPath();
      ctx.moveTo(-0.93, -0.35);
      ctx.bezierCurveTo(-1.02, 0.1, -1.06, 0.62, -0.68, 0.9);
      ctx.bezierCurveTo(-0.36, 1.13, 0.36, 1.13, 0.68, 0.9);
      ctx.bezierCurveTo(1.06, 0.62, 1.02, 0.1, 0.93, -0.35);
      ctx.bezierCurveTo(0.8, -1.05, -0.8, -1.05, -0.93, -0.35);
      ctx.closePath();
    };
    face();
    paint(radG(-0.3, -0.15, 0.1, 0, 0.1, 1.25, [0, '#ffdcb8', 0.45, '#f3b88e', 0.8, '#d68b66', 1, '#98563f']));
    ctx.save();
    ctx.clip();
    // rumieńce, cień daszka, zarost
    [-1, 1].forEach((sd) => {
      oval(sd * 0.6, 0.34, 0.36, 0.3);
      paint(radG(sd * 0.6, 0.34, 0, sd * 0.6, 0.34, 0.36, [0, 'rgba(222,58,48,.62)', 0.55, 'rgba(222,58,48,.28)', 1, 'rgba(222,58,48,0)']));
      for (let i = 0; i < 4; i++) line('rgba(170,26,34,.34)', 0.018, [sd * (0.5 + i * 0.07), 0.26 + (i % 2) * 0.1, sd * (0.55 + i * 0.07), 0.3 + (i % 2) * 0.1, sd * (0.53 + i * 0.08), 0.38 + (i % 2) * 0.08]);
    });
    ctx.fillStyle = linG(0, 0.35, 0, 1.05, [0, 'rgba(58,40,40,0)', 0.6, 'rgba(58,40,44,.34)', 1, 'rgba(44,28,36,.55)']);
    ctx.fillRect(-1.1, 0.35, 2.2, 0.8);
    ctx.fillStyle = 'rgba(44,28,26,.5)';
    for (let i = 0; i < 70; i++) {
      const q = ((i * 0.618) % 1) * 2 - 1;
      const y = 0.56 + ((i * 0.377) % 1) * 0.46;
      if (Math.abs(q) * 0.95 < 1.02) ctx.fillRect(q * 0.9, y, 0.022, 0.034);
    }
    ctx.fillStyle = linG(0, -0.5, 0, 0.05, [0, DARK + '.6)', 1, DARK + '0)']);
    ctx.fillRect(-1.1, -0.9, 2.2, 0.95);
    ctx.restore();
    face();
    edge(0.075);
    line('rgba(120,56,42,.5)', 0.035, [-0.34, 0.97, 0, 1.06, 0.34, 0.97]);

    // oczy
    [-1, 1].forEach((sd) => {
      const ex = sd * 0.38, ey = -0.04;
      line('rgba(140,70,70,.5)', 0.045, [ex - 0.2, ey + 0.16, ex, ey + 0.27, ex + 0.2, ey + 0.15]);
      if (dead) {
        line('#24120e', 0.1, [ex - 0.15, ey - 0.13, ex + 0.15, ey + 0.13]);
        line('#24120e', 0.1, [ex + 0.15, ey - 0.13, ex - 0.15, ey + 0.13]);
      } else {
        const ry = wide ? 0.21 : 0.15;
        oval(ex, ey, 0.205, ry);
        paint(radG(ex, ey + 0.03, 0.03, ex, ey, 0.22, [0, '#fff', 0.6, '#f6ece2', 1, '#c9aea4']));
        edge(0.035);
        line('rgba(205,40,44,.55)', 0.018, [ex + sd * 0.19, ey - 0.02, ex + sd * 0.1, ey + 0.03]);
        line('rgba(205,40,44,.5)', 0.016, [ex + sd * 0.16, ey + 0.08, ex + sd * 0.09, ey + 0.06]);
        line('rgba(205,40,44,.45)', 0.016, [ex - sd * 0.18, ey + 0.03, ex - sd * 0.1, ey + 0.05]);
        // źrenice uciekają każda w swoją stronę
        const px = wide ? ex + Math.sign(a) * 0.05 : ex + Math.sin(clock * 1.7 + sd) * 0.05 + sd * -0.02;
        const py = ey + (wide ? 0 : 0.035);
        oval(px, py, 0.1, 0.1);
        paint(radG(px, py + 0.03, 0, px, py, 0.1, [0, '#7fa8b8', 0.7, '#3c6277', 1, '#1c3040']));
        oval(px, py, 0.048, 0.048);
        paint('#0c0a10');
        oval(px - 0.035, py - 0.04, 0.024, 0.024);
        paint('#fff');
        if (!wide) {
          // ciężkie powieki, od czasu do czasu mrugnięcie
          const bl = (clock * 0.31 + (sd > 0 ? 0.01 : 0)) % 1 > 0.965 ? 1 : 0;
          ctx.save();
          oval(ex, ey, 0.222, ry + 0.018);
          ctx.clip();
          ctx.fillStyle = linG(0, ey - ry, 0, ey + 0.04, [0, '#b5745a', 1, '#e6a582']);
          ctx.fillRect(ex - 0.25, ey - 0.25, 0.5, bl ? 0.5 : 0.235);
          ctx.restore();
          if (!bl) line('#3c1c14', 0.036, [ex - 0.2, ey - 0.012, ex, ey - 0.03, ex + 0.2, ey - 0.012]);
        }
      }
      // krzaczaste brwi
      const by = ey - (wide ? 0.36 : 0.26) + (dead ? 0.02 : 0);
      for (let i = 0; i < 9; i++) {
        const q = i / 8 - 0.5;
        const x = ex + q * 0.46;
        const y = by + q * sd * (wide ? 0.16 : -0.08) + q * q * 0.16;
        line(i % 3 ? '#4a2a14' : '#7a4a24', 0.062, [x, y + 0.045, x + sd * 0.045, y - 0.05]);
      }
    });

    // usta pod wąsem
    if (dead || wide) {
      oval(0, 0.8, 0.2, dead ? 0.12 : 0.18);
      paint('#4a100f');
      edge(0.04);
      oval(0.02, 0.87, 0.12, 0.06);
      paint('#c4564e');
      if (!dead) { ctx.fillStyle = '#f4ead2'; ctx.fillRect(-0.11, 0.655, 0.085, 0.055); ctx.fillRect(0.02, 0.655, 0.085, 0.055); }
    } else line('#5a1a14', 0.07, [-0.2, 0.79, 0.02, 0.88 + Math.sin(clock * 3) * 0.04, 0.24, 0.75]);
    // wąsy: bryła i pojedyncze włosy
    [-1, 1].forEach((sd) => {
      ctx.beginPath();
      ctx.moveTo(0, 0.4);
      ctx.bezierCurveTo(sd * 0.26, 0.36, sd * 0.5, 0.5, sd * 0.68, 0.5);
      ctx.bezierCurveTo(sd * 0.8, 0.49, sd * 0.8, 0.36, sd * 0.7, 0.33);
      ctx.bezierCurveTo(sd * 0.96, 0.3, sd * 0.96, 0.62, sd * 0.7, 0.66);
      ctx.bezierCurveTo(sd * 0.44, 0.76, sd * 0.16, 0.74, 0, 0.6);
      ctx.closePath();
      paint(linG(0, 0.36, 0, 0.74, [0, '#8d5930', 0.45, '#5e3517', 1, '#2c150a']));
      edge(0.04);
      for (let i = 0; i < 7; i++) {
        const q = i / 6;
        line(i % 2 ? 'rgba(206,146,86,.55)' : 'rgba(26,10,4,.5)', 0.022, [sd * (0.04 + q * 0.3), 0.44 + q * 0.03, sd * (0.2 + q * 0.3), 0.52 + q * 0.05, sd * (0.3 + q * 0.38), 0.63 - q * 0.05]);
      }
    });
    // czerwony nos
    oval(0, 0.24, 0.235, 0.215);
    paint(radG(-0.07, 0.15, 0.02, 0, 0.24, 0.25, [0, '#ff9a80', 0.45, '#e2503f', 1, '#9a2420']));
    edge(0.045);
    oval(-0.075, 0.15, 0.062, 0.045, -0.5);
    paint('rgba(255,255,255,.75)');
    [-1, 1].forEach((sd) => { oval(sd * 0.09, 0.39, 0.045, 0.026, sd * 0.3); paint('rgba(74,12,14,.65)'); });

    // pot
    if (dg > 0.45 && !dead) {
      const sw = (clock * 1.4) % 1;
      [-1, 1].forEach((sd, i) => {
        const f = (sw + i * 0.5) % 1;
        const dx = sd * (1.12 + f * 0.2), dy = -0.5 + f * 1.1;
        ctx.beginPath();
        ctx.moveTo(dx, dy - 0.19);
        ctx.quadraticCurveTo(dx + 0.14, dy + 0.02, dx, dy + 0.09);
        ctx.quadraticCurveTo(dx - 0.14, dy + 0.02, dx, dy - 0.19);
        paint('rgba(140,208,255,.9)');
        oval(dx - 0.02, dy + 0.02, 0.02, 0.03);
        paint('#fff');
      });
    }

    // kaszkiet w jodełkę
    ctx.rotate(-0.07);
    const cap = () => {
      ctx.beginPath();
      ctx.moveTo(-1.03, -0.36);
      ctx.bezierCurveTo(-1.34, -0.72, -1, -1.24, -0.1, -1.24);
      ctx.bezierCurveTo(0.86, -1.26, 1.3, -0.76, 1.02, -0.38);
      ctx.quadraticCurveTo(0, -0.64, -1.03, -0.36);
      ctx.closePath();
    };
    cap();
    ctx.save();
    ctx.clip();
    ctx.scale(1 / R, 1 / R);
    ctx.fillStyle = cloth.tweed;
    ctx.fillRect(-0.2, -0.2, 0.4, 0.2);
    ctx.scale(R, R);
    ctx.fillStyle = radG(-0.35, -1, 0.05, 0, -0.7, 1.2, [0, 'rgba(255,244,224,.34)', 0.5, DARK + '.12)', 1, DARK + '.72)']);
    ctx.fillRect(-1.4, -1.4, 2.8, 1.2);
    [-0.62, -0.2, 0.24, 0.66].forEach((x) => line(DARK + '.5)', 0.03, [x * 1.35, -0.42, x * 1.3, -0.9, 0, -1.22]));
    ctx.restore();
    cap();
    edge(0.075);
    oval(-0.05, -1.235, 0.1, 0.06);
    paint('#57545c');
    edge(0.04);
    // daszek
    const peak = () => {
      ctx.beginPath();
      ctx.moveTo(-0.9, -0.42);
      ctx.bezierCurveTo(-0.5, -0.72, 0.62, -0.74, 0.98, -0.43);
      ctx.bezierCurveTo(1.14, -0.24, 0.86, -0.2, 0.68, -0.26);
      ctx.bezierCurveTo(0.24, -0.42, -0.3, -0.4, -0.68, -0.24);
      ctx.bezierCurveTo(-0.92, -0.18, -1.02, -0.3, -0.9, -0.42);
      ctx.closePath();
    };
    peak();
    paint(linG(0, -0.68, 0, -0.22, [0, '#77737b', 0.5, '#4b4850', 1, '#232028']));
    edge(0.065);
    ctx.setLineDash([0.07, 0.05]);
    line('rgba(230,222,210,.45)', 0.02, [-0.78, -0.36, 0.04, -0.66, 0.9, -0.36]);
    ctx.setLineDash([]);
    ctx.restore();
  };

  const drawGuy = (a, dg) => {
    const s = CH;
    const cx = W / 2 + gx;
    const dead = (state === 'fall' && landed) || state === 'over';
    const down = state === 'fall' || state === 'over' ? clamp(fallT / 0.55, 0, 1) : 0;
    if (!cloth || Math.abs(cloth.key - s * dpr) > 1) makeCloth();
    ctx.save();
    ctx.translate(cx, gy + gyo);
    ctx.rotate(a);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // noga z przodu zasłania tylną
    const front = Math.cos(walk) < 0 ? -1 : 1;
    drawLeg(-front);
    drawLeg(front);
    const wob = state === 'run' ? Math.sin(walk * 2) * 0.006 + clamp(om * 0.006, -0.01, 0.01) : Math.sin(clock * 2) * 0.003;
    drawTorso(wob);
    // szyja i kołnierzyk
    oval(0, -0.735, 0.082, 0.045);
    paint('#a9634a');
    [-1, 1].forEach((sd) => {
      ctx.beginPath();
      ctx.moveTo(sd * 0.004, -0.722);
      ctx.lineTo(sd * 0.085, -0.775);
      ctx.lineTo(sd * 0.135, -0.742);
      ctx.lineTo(sd * 0.072, -0.668);
      ctx.closePath();
      paint(linG(0, -0.775, 0, -0.67, [0, '#a8967c', 0.6, '#f0e2c4', 1, '#fff6de']));
      edge(0.008);
    });
    // Ręce: im bliżej upadku, tym szerzej; ta pod spodem układa się na ziemi wzdłuż ciała
    const flap = Math.sin(clock * 9) * 0.1 * dg * (1 - down);
    const spread = (sd) => {
      const v = 0.32 + 1.05 * dg;
      return sd * (sd === fallDir ? v + (0.1 - v) * down * down : v + (sd > 0 ? flap : -flap));
    };
    drawArm(-1, spread(-1));
    const [mx, my] = drawArm(1, spread(1));
    drawMug(mx, my, a * (1 - down * 0.35));
    drawHead(a, dg, dead);
    ctx.restore();

    // Światło ulicy: chłodny półmrok, a z boków ciepły blask mijanych latarni
    const L = stage.lamp;
    const bx = cx - s * 1.3, by = gy + gyo - s * 1.3, bw = s * 2.6, bh = s * 1.7;
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(12,14,46,' + (0.34 - 0.24 * clamp((L.l + L.r) * 0.5, 0, 1)).toFixed(3) + ')';
    ctx.fillRect(bx, by, bw, bh);
    const mid = cx + Math.sin(a) * s * 0.5;
    const hw = s * (0.36 + 0.2 * Math.abs(Math.sin(a)));
    ctx.fillStyle = linG(mid - hw, 0, mid + hw, 0, [0, 'rgba(255,184,96,' + (0.42 * clamp(L.l, 0, 1)).toFixed(3) + ')', 0.4, 'rgba(255,184,96,0)', 0.6, 'rgba(255,184,96,0)', 1, 'rgba(255,184,96,' + (0.42 * clamp(L.r, 0, 1)).toFixed(3) + ')']);
    ctx.fillRect(bx, by, bw, bh);
    ctx.restore();
    // gwiazdki nad leżącym
    if (state === 'fall' && landed) {
      const px = W / 2 + gx + Math.sin(a) * s * 0.82;
      const py = gy + gyo - s * 0.18;
      ctx.fillStyle = '#ffd45e';
      for (let i = 0; i < 3; i++) {
        const an = clock * 3 + (i * TAU) / 3;
        star(px + Math.cos(an) * s * 0.16, py - s * 0.12 + Math.sin(an) * s * 0.05, s * 0.045, an);
        ctx.fill();
      }
    }
  };

  const drawInput = () => {
    if (!inp || state !== 'run') return;
    const g = ctx.createLinearGradient(inp > 0 ? W : 0, 0, W / 2, 0);
    g.addColorStop(0, 'rgba(255,212,94,.2)');
    g.addColorStop(1, 'rgba(255,212,94,0)');
    ctx.fillStyle = g;
    ctx.fillRect(inp > 0 ? W / 2 : 0, 0, W / 2, H);
    const d = -inp;
    const u = clamp(CH * 0.06, 10, 26);
    const x = clamp(W / 2 + inp * (0.44 * CH + u * 2), u * 3, W - u * 3);
    const y = gy - CH * 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,212,94,.85)';
    ctx.lineWidth = u * 0.45;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 2; i++) {
      const ox = x + d * i * u * 1.1;
      ctx.beginPath();
      ctx.moveTo(ox - d * u * 0.6, y - u);
      ctx.lineTo(ox + d * u * 0.6, y);
      ctx.lineTo(ox - d * u * 0.6, y + u);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawTele = () => {
    if (!tele || state !== 'run') return;
    const u = clamp(CH * 0.07, 12, 30);
    const x = clamp(W / 2 - tele.dir * 0.55 * CH, u * 3, W - u * 3);
    const y = gy - CH * 0.62;
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(clock * 30);
    ctx.strokeStyle = '#ff6a5a';
    ctx.lineWidth = u * 0.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 2; i++) {
      const ox = x + tele.dir * i * u * 1.2;
      ctx.beginPath();
      ctx.moveTo(ox - tele.dir * u * 0.6, y - u);
      ctx.lineTo(ox + tele.dir * u * 0.6, y);
      ctx.lineTo(ox - tele.dir * u * 0.6, y + u);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawFx = () => {
    parts.forEach((p) => {
      if (p.puff) {
        const r = p.r * (1 + Math.max(0, 1 - p.life) * 2.4);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, 'rgba(190,176,178,' + Math.min(0.5, p.life * 0.6).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(190,176,178,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        return;
      }
      ctx.globalAlpha = Math.min(1, p.life * 2.5);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (!fx.length) return;
    ctx.save();
    ctx.font = '800 ' + Math.round(clamp(CH * 0.09, 16, 30)) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,12,8,.85)';
    fx.forEach((f) => {
      ctx.globalAlpha = Math.min(1, f.life / 0.4);
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.restore();
  };

  const drawVignette = () => {
    if (danger <= 0.55 || state !== 'run') return;
    const a = clamp((danger - 0.55) / 0.45, 0, 1) * 0.5;
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(200,30,30,0)');
    g.addColorStop(1, 'rgba(200,30,30,' + a.toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  const draw = () => {
    if (!ctx || !W) return;
    const moving = state === 'run' || state === 'fall' || state === 'over';
    const vth = moving ? th : 0.09 * Math.sin(clock * 1.7);
    const dg = moving ? clamp(Math.abs(vth) / LIM, 0, 1) : 0.04;
    const shk = shake > 0.01 && !rm ? shake * 9 : 0;
    const sx = (Math.random() - 0.5) * shk;
    const sy = (Math.random() - 0.5) * shk;
    windS += ((windEnd > t && state === 'run' ? windDir : 0) - windS) * 0.05;
    stage.draw({ dist, th: vth, gx, gyo, sx, sy, wind: windS, live: state !== 'over' && state !== 'pause', busy: state === 'run' || state === 'fall', crack: landed ? clamp((fallT - 0.55) / 0.1, 0, 1) : 0 });
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(sx, sy);
    drawGuy(vth, dg);
    drawWind();
    drawInput();
    drawTele();
    drawFx();
    ctx.restore();
    drawVignette();
  };

  /* ---------- koniec gry ---------- */
  function over() {
    cancelAnimationFrame(raf);
    state = 'over';
    sfx.over();
    draw();
    final = Math.floor(score);
    const record = final > best;
    if (record) { best = final; LS('bpsChlopBest', String(best)); }
    paintHud();
    showCard('Koniec gry', ['Wynik: ' + nf.format(final) + ' pkt'], [], null, medalOf(final));
    loadTop().then((ok) => {
      const qualifies = ok && final > 0 && (top.length < 30 || final > top[top.length - 1].s) && !hasBetter(cleanName(LS('bpsName')), final);
      if (qualifies) nameStep(record);
      else results(record);
    });
  }

  const results = (record, dup) => {
    const lines = [
      'Wynik: ' + nf.format(final) + ' pkt · ' + fmt(t) + ' · poziom ' + level,
      (record ? 'Nowy rekord: ' : 'Twój rekord: ') + nf.format(best) + ' pkt'
    ];
    if (dup) lines.push('Ta ksywa ma już w rankingu lepszy wynik.');
    showCard('Chłop leży!', lines, [
      ['★ Ranking', showRank],
      ['↻ Jeszcze raz', start, 'again'],
      ['✕ Zamknij', closeGame]
    ], null, medalOf(final));
  };

  const nameStep = (record) => {
    const form = el('form', 'kf-form');
    form.autocomplete = 'off';
    const input = el('input', 'kf-nick');
    input.name = 'nick'; input.maxLength = 16; input.minLength = 2; input.required = true;
    input.placeholder = 'Twoja ksywa';
    input.setAttribute('aria-label', 'Ksywa');
    input.value = cleanName(LS('bpsName'));
    const err = el('small', 'kf-err');
    const ok = el('button', 'pp-go', 'Zapisz wynik');
    ok.type = 'submit';
    form.append(input, ok, err);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const nick = cleanName(input.value);
      if (nick.length < 2) { err.textContent = 'Ksywa musi mieć min. 2 znaki.'; return; }
      ok.disabled = true;
      err.textContent = '';
      postScore(final, nick)
        .then((d) => { LS('bpsName', nick); top = norm(d.top); results(record, d.saved === false); })
        .catch(() => { err.textContent = 'Nie udało się zapisać. Spróbuj ponownie.'; ok.disabled = false; });
    });
    showCard(record ? 'Nowy rekord!' : 'TOP 30!', ['Wynik: ' + nf.format(final) + ' pkt', 'Podaj ksywę, aby zapisać wynik'], [['Pomiń', () => results(record)]], form, medalOf(final));
    input.focus();
  };

  window.bpsChlop = { open };
})();
