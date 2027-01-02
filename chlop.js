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
  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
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
  let root, canvas, ctx, bgCan, hudEl, chipScore, hudScore, hudTime, hudBest, hudLevel, hudEvt, cbarI, hint, card, cardBox, rankEl, toast, banner, bTitle, bSub, cntEl, muteBtn;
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
    bgCan = document.createElement('canvas');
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
  let th = 0, om = 0, nz = 0; // przechył (+ w prawo), prędkość kątowa, losowy szum
  let t = 0, clock = 0, score = 0, final = 0, level = 1, lastLevel = 1, walk = 0, scroll = 0, shake = 0, danger = 0;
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

  /* ---------- tło ---------- */
  const paintBg = () => {
    if (!W) return;
    bgCan.width = Math.round(W * dpr);
    bgCan.height = Math.round(H * dpr);
    const g = bgCan.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#070a1c');
    sky.addColorStop(0.65, '#172048');
    sky.addColorStop(1, '#40305f');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, hy + 1);
    const r = rng(7);
    g.fillStyle = '#fff';
    for (let i = 0; i < (lite ? 30 : 70); i++) {
      g.globalAlpha = 0.3 + r() * 0.6;
      g.fillRect(r() * W, r() * hy * 0.85, 1.5, 1.5);
    }
    g.globalAlpha = 1;
    // księżyc
    const mr = clamp(W * 0.05, 14, 34);
    const mx = W * 0.82;
    const my = hy * 0.34;
    const mg = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3.2);
    mg.addColorStop(0, 'rgba(255,246,214,.35)');
    mg.addColorStop(1, 'rgba(255,246,214,0)');
    g.fillStyle = mg;
    g.fillRect(mx - mr * 3.2, my - mr * 3.2, mr * 6.4, mr * 6.4);
    g.fillStyle = '#fff6d6';
    g.beginPath();
    g.arc(mx, my, mr, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(200,180,140,.35)';
    g.beginPath();
    g.arc(mx - mr * 0.3, my - mr * 0.15, mr * 0.22, 0, TAU);
    g.arc(mx + mr * 0.35, my + mr * 0.3, mr * 0.16, 0, TAU);
    g.fill();
    // miasto w oddali
    let x = 0;
    while (x < W) {
      const bw = 16 + r() * 36;
      const bh = hy * 0.07 + r() * hy * 0.2;
      g.fillStyle = '#120f26';
      g.fillRect(x, hy - bh, bw, bh);
      g.fillStyle = 'rgba(255,212,94,.65)';
      for (let wy = hy - bh + 5; wy < hy - 6; wy += 9) {
        for (let wx = x + 4; wx < x + bw - 5; wx += 8) if (r() < 0.28) g.fillRect(wx, wy, 3, 4);
      }
      x += bw + 1;
    }
    // knajpa ze strzechą na końcu ulicy
    const pw = clamp(W * 0.3, 90, 210);
    const ph = pw * 0.42;
    const bx = W / 2 - pw / 2;
    const by = hy - ph;
    g.fillStyle = '#3a2416';
    g.fillRect(bx, by, pw, ph);
    const rh = pw * 0.3;
    const rg = g.createLinearGradient(0, by - rh, 0, by);
    rg.addColorStop(0, '#dcaa48');
    rg.addColorStop(1, '#8a5a1e');
    g.fillStyle = rg;
    g.beginPath();
    g.moveTo(bx - pw * 0.06, by + 2);
    g.lineTo(W / 2, by - rh);
    g.lineTo(bx + pw * 1.06, by + 2);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(90,50,10,.45)';
    g.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const yy = by - rh + (rh * i) / 5;
      const half = ((pw * 0.56) * i) / 5 + pw * 0.02;
      g.beginPath();
      g.moveTo(W / 2 - half, yy);
      g.lineTo(W / 2 + half, yy);
      g.stroke();
    }
    const wg = g.createRadialGradient(W / 2, hy - ph * 0.45, 2, W / 2, hy - ph * 0.45, pw * 0.7);
    wg.addColorStop(0, 'rgba(255,200,90,.32)');
    wg.addColorStop(1, 'rgba(255,200,90,0)');
    g.fillStyle = wg;
    g.fillRect(bx - pw * 0.3, by - ph * 0.3, pw * 1.6, ph * 1.6);
    g.fillStyle = '#ffd45e';
    g.fillRect(bx + pw * 0.1, by + ph * 0.28, pw * 0.2, ph * 0.3);
    g.fillRect(bx + pw * 0.7, by + ph * 0.28, pw * 0.2, ph * 0.3);
    g.fillStyle = '#ffb347';
    g.fillRect(W / 2 - pw * 0.07, hy - ph * 0.62, pw * 0.14, ph * 0.62);
    if (pw >= 110) {
      g.fillStyle = '#ffd45e';
      g.font = '800 ' + Math.round(pw * 0.1) + 'px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('BAR', W / 2, by - rh * 0.22);
    }
    // chodnik
    const gr = g.createLinearGradient(0, hy, 0, H);
    gr.addColorStop(0, '#3e3548');
    gr.addColorStop(1, '#1c1521');
    g.fillStyle = gr;
    g.fillRect(0, hy, W, H - hy);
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
    paintBg();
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
    t = 0; score = 0; level = 1; lastLevel = 1; walk = 0; shake = 0; danger = 0;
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
    paintBg();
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
      addP({ x: px, y: gy, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 120, life: 0.6 + Math.random() * 0.4, c: '#b8aab8', r: 3 + Math.random() * 4 });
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
    scroll = (scroll + dt * (0.2 + 0.018 * L)) % 1;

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

  const drawGround = () => {
    const gh = H - hy;
    ctx.save();
    ctx.strokeStyle = '#a99bb8';
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 1;
    for (let i = -7; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + i * W * 0.02, hy);
      ctx.lineTo(W / 2 + i * W * 0.26, H);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const z = (i / 10 + scroll / 10 * 10) % 1;
      const y = hy + gh * z * z;
      ctx.globalAlpha = 0.08 + 0.3 * z;
      ctx.lineWidth = 1 + z * 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawLamps = () => {
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 4; i++) {
        const z = (i / 4 + scroll * 0.5 + (side > 0 ? 0.125 : 0)) % 1;
        const d = z * z;
        const y = hy + (H - hy) * d;
        const x = W / 2 + side * (W * 0.16 + W * 0.56 * d);
        const ph = H * 0.5 * d + 8;
        const pw = Math.max(1.5, 7 * d);
        ctx.fillStyle = '#17121c';
        ctx.fillRect(x - pw / 2, y - ph, pw, ph);
        const r = 3 + 16 * d;
        if (!lite) {
          const g = ctx.createRadialGradient(x, y - ph, 0, x, y - ph, r * 4);
          g.addColorStop(0, 'rgba(255,214,120,' + (0.55 * Math.min(1, 0.4 + d)).toFixed(2) + ')');
          g.addColorStop(1, 'rgba(255,214,120,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - r * 4, y - ph - r * 4, r * 8, r * 8);
        }
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath();
        ctx.arc(x, y - ph, r, 0, TAU);
        ctx.fill();
      }
    }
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

  const drawGuy = (a, dg) => {
    const s = CH;
    const sa = Math.sin(a);
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(W / 2 + gx + sa * s * 0.12, gy + s * 0.015, s * (0.26 + Math.abs(sa) * 0.16), s * 0.05, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(W / 2 + gx, gy + gyo);
    ctx.rotate(a);
    // nogi
    const lift = (ph) => Math.max(0, Math.sin(ph)) * s * 0.055;
    [[-0.095, lift(walk)], [0.095, lift(walk + Math.PI)]].forEach(([lx, lf]) => {
      ctx.fillStyle = '#3b4a6b';
      rrect(lx * s - s * 0.065, -0.34 * s - lf, s * 0.13, 0.3 * s, s * 0.05);
      ctx.fill();
      ctx.fillStyle = '#2a1810';
      ctx.beginPath();
      ctx.ellipse(lx * s + Math.sign(lx) * s * 0.015, -0.035 * s - lf, s * 0.095, s * 0.042, 0, 0, TAU);
      ctx.fill();
    });
    // pas i brzuch
    ctx.fillStyle = '#3b4a6b';
    ctx.beginPath();
    ctx.ellipse(0, -0.34 * s, 0.21 * s, 0.07 * s, 0, 0, TAU);
    ctx.fill();
    const belly = ctx.createLinearGradient(-0.27 * s, 0, 0.27 * s, 0);
    belly.addColorStop(0, '#8f2f24');
    belly.addColorStop(0.45, '#c9493a');
    belly.addColorStop(1, '#8f2f24');
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(0, -0.53 * s, 0.27 * s, 0.24 * s, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#2a1810';
    ctx.lineWidth = s * 0.026;
    ctx.lineCap = 'round';
    [-1, 1].forEach((sd) => {
      ctx.beginPath();
      ctx.moveTo(sd * 0.13 * s, -0.72 * s);
      ctx.lineTo(sd * 0.15 * s, -0.36 * s);
      ctx.stroke();
    });
    ctx.fillStyle = '#f6e7c8';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, (-0.66 + i * 0.09) * s, s * 0.015, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath();
    ctx.ellipse(-0.09 * s, -0.56 * s, 0.07 * s, 0.11 * s, 0.3, 0, TAU);
    ctx.fill();

    // ręce: im bliżej upadku, tym szerzej się rozkładają; w prawej kufel
    const spread = 0.32 + 1.05 * dg;
    const wob = Math.sin(clock * 9) * 0.1 * dg;
    const arm = (sd) => {
      const ang = sd * (spread + (sd > 0 ? wob : -wob));
      const sx = sd * 0.235 * s;
      const sy = -0.66 * s;
      const hx = sx + Math.sin(ang) * 0.3 * s;
      const hy2 = sy + Math.cos(ang) * 0.3 * s;
      ctx.strokeStyle = '#a83a2c';
      ctx.lineWidth = s * 0.095;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(hx, hy2);
      ctx.stroke();
      ctx.fillStyle = '#f2c29b';
      ctx.beginPath();
      ctx.arc(hx, hy2, s * 0.055, 0, TAU);
      ctx.fill();
      return [hx, hy2];
    };
    arm(-1);
    const [mx, my] = arm(1);
    ctx.save();
    ctx.translate(mx, my - s * 0.02);
    ctx.rotate(-a);
    ctx.fillStyle = '#f0b400';
    rrect(-0.05 * s, -0.12 * s, 0.1 * s, 0.13 * s, s * 0.015);
    ctx.fill();
    ctx.strokeStyle = '#f6e7c8';
    ctx.lineWidth = s * 0.014;
    ctx.beginPath();
    ctx.arc(0.05 * s, -0.055 * s, s * 0.038, -1.2, 1.2);
    ctx.stroke();
    ctx.fillStyle = '#fff6d6';
    ctx.beginPath();
    ctx.ellipse(0, -0.12 * s, 0.056 * s, (0.024 + Math.min(0.03, Math.abs(om) * 0.012)) * s, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // głowa
    const hr = s * 0.135;
    ctx.save();
    ctx.translate(0, -0.83 * s);
    ctx.rotate(a * 0.3 + Math.sin(clock * 2.4) * 0.05);
    ctx.fillStyle = '#e8b088';
    ctx.beginPath();
    ctx.arc(-hr, hr * 0.1, hr * 0.26, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hr, hr * 0.1, hr * 0.26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2c29b';
    ctx.beginPath();
    ctx.arc(0, 0, hr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(224,80,70,.38)';
    ctx.beginPath();
    ctx.arc(-hr * 0.62, hr * 0.3, hr * 0.22, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hr * 0.62, hr * 0.3, hr * 0.22, 0, TAU);
    ctx.fill();
    const wide = dg > 0.5;
    [-1, 1].forEach((sd) => {
      const ex = sd * hr * 0.38;
      const ey = -hr * 0.05;
      if (wide) {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ex, ey, hr * 0.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#2a1810';
        ctx.beginPath();
        ctx.arc(ex + Math.sign(a) * hr * 0.05, ey, hr * 0.08, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#5a3216';
        ctx.lineWidth = hr * 0.09;
        ctx.beginPath();
        ctx.moveTo(ex - hr * 0.18, ey - hr * 0.3 + sd * hr * 0.04);
        ctx.lineTo(ex + hr * 0.18, ey - hr * 0.36 - sd * hr * 0.04);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(ex, ey, hr * 0.17, hr * 0.12, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#2a1810';
        ctx.beginPath();
        ctx.arc(ex + Math.sin(clock * 1.7 + sd) * hr * 0.05, ey + hr * 0.02, hr * 0.06, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#d9a47c';
        ctx.beginPath();
        ctx.ellipse(ex, ey - hr * 0.02, hr * 0.19, hr * 0.13, 0, Math.PI, TAU);
        ctx.fill();
      }
    });
    ctx.fillStyle = '#e0604f';
    ctx.beginPath();
    ctx.arc(0, hr * 0.22, hr * 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath();
    ctx.arc(-hr * 0.06, hr * 0.16, hr * 0.06, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5a3216';
    [-1, 1].forEach((sd) => {
      ctx.beginPath();
      ctx.ellipse(sd * hr * 0.22, hr * 0.5, hr * 0.32, hr * 0.13, sd * 0.35, 0, TAU);
      ctx.fill();
    });
    if (wide) {
      ctx.fillStyle = '#5a1a14';
      ctx.beginPath();
      ctx.ellipse(0, hr * 0.74, hr * 0.16, hr * 0.2, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#5a1a14';
      ctx.lineWidth = hr * 0.07;
      ctx.beginPath();
      ctx.moveTo(-hr * 0.2, hr * 0.72);
      ctx.quadraticCurveTo(0, hr * 0.82 + Math.sin(clock * 3) * hr * 0.05, hr * 0.22, hr * 0.68);
      ctx.stroke();
    }
    // czapka
    ctx.fillStyle = '#6b4226';
    ctx.beginPath();
    ctx.ellipse(0, -hr * 0.5, hr * 1.04, hr * 0.62, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a2c18';
    rrect(-hr * 0.25, -hr * 0.58, hr * 1.4, hr * 0.2, hr * 0.1);
    ctx.fill();
    ctx.restore();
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
    ctx.save();
    if (shake > 0.01 && !rm) ctx.translate((Math.random() - 0.5) * shake * 9, (Math.random() - 0.5) * shake * 9);
    ctx.drawImage(bgCan, 0, 0, W, H);
    drawGround();
    drawLamps();
    drawWind();
    drawGuy(vth, dg);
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
