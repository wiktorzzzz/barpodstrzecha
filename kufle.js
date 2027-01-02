/* Łap kufle – druga mini-gra: przesuwaj kufel i łap spadające piwa, omijaj puste szklanki i bomby */
(() => {
  'use strict';
  const html = document.documentElement;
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
  const nf = new Intl.NumberFormat('pl-PL');
  const norm = (a) => (Array.isArray(a) ? a.filter((e) => e && Number.isInteger(e.s)).map((e) => ({ s: e.s, n: typeof e.n === 'string' ? e.n : '' })) : []);
  const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f\u007f<>&"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);

  const MODES = {
    easy: { n: 'Łatwy', lives: 5, k: 0.8, sc: 0.5, bomb: 0.5, empty: 0.8 },
    normal: { n: 'Normalny', lives: 3, k: 1, sc: 1, bomb: 1, empty: 1 },
    hard: { n: 'Trudny', lives: 2, k: 1.25, sc: 1.5, bomb: 1.5, empty: 1.2 }
  };
  const PU = {
    magnet: { n: 'Magnes', ms: 8, c: '#4da3ff', t: 'M' },
    wide: { n: 'Szeroki kufel', ms: 10, c: '#5ad17a', t: '↔' },
    slow: { n: 'Slow', ms: 8, c: '#7fe3f0', t: 'S' },
    x2: { n: '×2', ms: 10, c: '#c77dff', t: '×2' }
  };
  const ACH = {
    c10: '10 piw z rzędu',
    c30: '30 piw z rzędu',
    nl60: 'Minuta bez straty życia',
    g5: '5 złotych piw w jednej grze',
    l5: 'Poziom 5',
    s5k: '5 000 punktów',
    pu4: 'Wszystkie bonusy w jednej grze',
    boss: 'Pokonany boss'
  };
  const MS = [[1000, 'Stały bywalec'], [5000, 'Mistrz kufla'], [10000, 'Legenda baru']];
  const EVT = {
    happy: { n: 'Happy hour ×3', s: 10, m: 'Happy hour! Punkty ×3' },
    gold: { n: 'Deszcz złota', s: 8, m: 'Deszcz złota!' },
    storm: { n: 'Burza', s: 8, m: 'Burza! Uważaj na wiatr' }
  };
  const BOSS_S = 15;

  let top = [];
  let best = parseInt(LS('bpsKufleBest'), 10) || 0;
  let modeKey = LS('bpsKMode');
  if (!MODES[modeKey]) modeKey = 'normal';
  let achDone = [];
  try { achDone = JSON.parse(LS('bpsKAch')) || []; } catch (e) { achDone = []; }

  /* ---------- dźwięk i wibracje (wspólne ustawienia z bąbelkami) ---------- */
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
    catch: (c) => tone(520 + Math.min(c, 20) * 25, 0.12, 'triangle', 0.14),
    gold: () => { tone(880, 0.1, 'sine', 0.16); tone(1320, 0.18, 'sine', 0.14, 0, 0.08); },
    bad: () => tone(180, 0.25, 'sawtooth', 0.13, -90),
    bomb: () => tone(90, 0.4, 'square', 0.15, -50),
    miss: () => tone(240, 0.18, 'sine', 0.12, -100),
    power: () => { tone(440, 0.08, 'square', 0.09); tone(660, 0.08, 'square', 0.09, 0, 0.08); tone(880, 0.12, 'square', 0.09, 0, 0.16); },
    level: () => { tone(523, 0.1, 'triangle', 0.14); tone(659, 0.1, 'triangle', 0.14, 0, 0.1); tone(784, 0.2, 'triangle', 0.14, 0, 0.2); },
    ach: () => { tone(988, 0.1, 'sine', 0.13); tone(1319, 0.25, 'sine', 0.13, 0, 0.1); },
    over: () => { tone(330, 0.2, 'triangle', 0.14); tone(247, 0.2, 'triangle', 0.14, 0, 0.2); tone(196, 0.4, 'triangle', 0.14, 0, 0.4); }
  };

  /* ---------- sieć ---------- */
  const loadTop = () => {
    const req = fetch('/api/record?game=kufle', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { top = norm(d.top); if (top[0] && top[0].s > best) { best = top[0].s; if (hudBest) paintHud(); } return true; })
      .catch(() => false);
    return Promise.race([req, new Promise((res) => setTimeout(() => res(false), 3500))]);
  };
  const postScore = (score, name) => fetch('/api/record', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ score, name, game: 'kufle' })
  }).then((r) => (r.ok ? r.json() : Promise.reject()));

  /* ---------- DOM ---------- */
  let root, canvas, ctx, bgCan, hudScore, hudLives, hudBest, hudLevel, hudPu, hint, card, cardBox, rankEl, pickEl, toast, muteBtn;
  let toastT = 0;

  const say = (text) => {
    clearTimeout(toastT);
    toast.textContent = text;
    toast.classList.add('show');
    toastT = setTimeout(() => toast.classList.remove('show'), 1800);
  };

  const build = () => {
    root = el('div', 'kf-root');
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Gra Łap kufle');
    canvas = el('canvas', 'kf-canvas');
    canvas.setAttribute('aria-hidden', 'true');
    ctx = canvas.getContext('2d');
    bgCan = document.createElement('canvas');
    const hud = el('div', 'kf-hud');
    const row = el('div', 'kf-row');
    const c1 = el('span', 'kf-chip');
    c1.append(el('small', '', 'WYNIK '), (hudScore = el('b', '', '0')));
    hudLives = el('span', 'kf-chip kf-lives');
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
    x.addEventListener('click', pause);
    row.append(c1, hudLives, c3, muteBtn, x);
    const sub = el('div', 'kf-sub');
    hudLevel = el('span', 'kf-chip kf-level', 'POZIOM 1');
    hudPu = el('span', 'kf-chip kf-pu');
    hudPu.hidden = true;
    sub.append(hudLevel, hudPu);
    hud.append(row, sub);
    toast = el('div', 'kf-toast');
    toast.setAttribute('aria-live', 'polite');
    hint = el('div', 'kf-hint');
    card = el('div', 'pop-pause kf-card');
    card.hidden = true;
    cardBox = el('div', 'pp-box');
    card.appendChild(cardBox);
    root.append(canvas, hud, toast, hint, card);
    document.body.appendChild(root);
    paintMute();

    rankEl = el('div', 'pop-pause pop-rank');
    rankEl.hidden = true;
    rankEl.setAttribute('role', 'dialog');
    rankEl.setAttribute('aria-label', 'Ranking Łap kufle');
    const rb = el('div', 'pp-box rk-box');
    const rl = el('ol', 'rk-list');
    const rc = el('button', 'rk-close', 'Zamknij');
    rc.type = 'button';
    rb.append(el('div', 'pp-title', 'Ranking – Łap kufle'), rl, rc);
    rankEl.appendChild(rb);
    rankEl.addEventListener('click', (e) => { if (e.target === rankEl) rankEl.hidden = true; });
    rc.addEventListener('click', () => { rankEl.hidden = true; });
    document.body.appendChild(rankEl);

    canvas.addEventListener('pointerdown', (e) => { initAudio(); setTarget(e); begin(); });
    canvas.addEventListener('pointermove', setTarget);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 150));
    document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') pause(); });
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', (e) => keys.delete(e.key));
  };

  const paintMute = () => {
    const m = muted();
    muteBtn.classList.toggle('off', m);
    muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
    muteBtn.setAttribute('aria-label', m ? 'Włącz dźwięk' : 'Wycisz dźwięk');
  };

  const showCard = (title, lines, btns, form) => {
    cardBox.textContent = '';
    cardBox.appendChild(el('div', 'pp-title', title));
    lines.forEach((l) => cardBox.appendChild(el('p', 'kf-line', l)));
    if (form) cardBox.appendChild(form);
    btns.forEach(([label, fn, primary]) => {
      const b = el('button', primary ? 'pp-go' : '', label);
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
  let W = 0, H = 0, dpr = 1, mugW = 90, mugH = 76, mugY = 0, iw = 34, ih = 40;
  let x = 0, tx = 0, items = [], fx = [], parts = [];
  let score = 0, lives = 3, combo = 0, t = 0, spawnT = 0, level = 1, noLose = 0, golds = 0, shake = 0;
  let puEnd = {}, puUsed = new Set(), newAch = [];
  let boss = null, ev = null, evNext = 30, msDone = new Set(), lvTxt = '';
  let mode = MODES.normal;
  let state = 'off'; // off | ready | run | pause | over
  let raf = 0, last = 0, puTxt = '';
  const keys = new Set();

  const multOf = () => Math.min(10, 1 + Math.floor(combo / 5));
  const puOn = (k) => (puEnd[k] || 0) > t;
  const levelOf = (s) => Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * s) / 150)) / 2));
  const curW = () => mugW * (puOn('wide') ? 1.5 : 1);
  const clampX = (v) => Math.max(curW() / 2, Math.min(W - curW() / 2, v));

  const paintBg = () => {
    bgCan.width = Math.round(W * dpr);
    bgCan.height = Math.round(H * dpr);
    const c = bgCan.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const wall = c.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#1b0f09');
    wall.addColorStop(1, '#3a2213');
    c.fillStyle = wall;
    c.fillRect(0, 0, W, H);
    // lampy
    [0.2, 0.5, 0.8].forEach((f) => {
      const lx = W * f;
      c.strokeStyle = 'rgba(0,0,0,.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(lx, 0); c.lineTo(lx, H * 0.1);
      c.stroke();
      const g = c.createRadialGradient(lx, H * 0.1, 2, lx, H * 0.1, Math.max(W, H) * 0.32);
      g.addColorStop(0, 'rgba(255,214,120,.38)');
      g.addColorStop(1, 'rgba(255,214,120,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#f6c453';
      c.beginPath();
      c.arc(lx, H * 0.1, 7, 0, Math.PI * 2);
      c.fill();
    });
    // blat stołu z deskami
    const ty = mugY + mugH + 4;
    const tg = c.createLinearGradient(0, ty, 0, H);
    tg.addColorStop(0, '#6b4226');
    tg.addColorStop(1, '#3b2212');
    c.fillStyle = tg;
    c.fillRect(0, ty, W, H - ty);
    c.strokeStyle = 'rgba(0,0,0,.3)';
    c.lineWidth = 2;
    for (let px = 0; px < W; px += Math.max(70, W / 6)) {
      c.beginPath();
      c.moveTo(px, ty); c.lineTo(px, H);
      c.stroke();
    }
    c.fillStyle = 'rgba(255,214,120,.18)';
    c.fillRect(0, ty, W, 3);
  };

  const resize = () => {
    if (!root || root.hidden) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = root.clientWidth;
    H = root.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mugW = Math.max(84, Math.min(150, W * 0.24));
    mugH = mugW * 0.85;
    mugY = H - mugH - Math.max(28, H * 0.06);
    iw = Math.max(28, Math.min(46, W * 0.08));
    ih = iw * 1.15;
    x = clampX(x || W / 2);
    tx = clampX(tx || x);
    paintBg();
    if (state !== 'run') draw();
  };

  const setTarget = (e) => {
    const r = canvas.getBoundingClientRect();
    tx = clampX(e.clientX - r.left);
  };

  const paintHud = () => {
    hudScore.textContent = nf.format(score);
    hudBest.textContent = nf.format(Math.max(best, score));
    hudLives.textContent = '♥'.repeat(lives) + '♡'.repeat(Math.max(0, mode.lives - lives));
    hudLives.setAttribute('aria-label', 'Życia: ' + lives);
    hudLevel.textContent = 'POZIOM ' + level;
  };

  const reset = () => {
    mode = MODES[modeKey];
    items = []; fx = []; parts = [];
    score = 0; lives = mode.lives; combo = 0; t = 0; spawnT = 0.6; level = 1; noLose = 0; golds = 0; shake = 0;
    puEnd = {}; puUsed = new Set(); newAch = []; puTxt = '';
    boss = null; ev = null; evNext = 25 + Math.random() * 15; msDone = new Set(); lvTxt = '';
    hudPu.hidden = true;
    x = tx = W / 2;
    keys.clear();
    paintHud();
  };

  const open = () => {
    if (!root) build();
    root.hidden = false;
    html.classList.add('rank-open', 'game-lock');
    initAudio();
    resize();
    loadTop();
    start();
  };

  const start = () => {
    card.hidden = true;
    reset();
    state = 'ready';
    hint.textContent = '';
    hint.appendChild(el('p', '', 'Przesuwaj palcem lub myszą i łap pełne piwa. Omijaj puste szklanki i bomby. Dotknij, aby zacząć.'));
    const modes = el('div', 'kf-modes');
    modes.setAttribute('role', 'radiogroup');
    modes.setAttribute('aria-label', 'Poziom trudności');
    Object.keys(MODES).forEach((k) => {
      const b = el('button', 'kf-mode' + (k === modeKey ? ' on' : ''), MODES[k].n);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', k === modeKey ? 'true' : 'false');
      b.addEventListener('click', () => {
        modeKey = k;
        LS('bpsKMode', k);
        mode = MODES[k];
        lives = mode.lives;
        paintHud();
        modes.querySelectorAll('.kf-mode').forEach((o) => {
          const on = o === b;
          o.classList.toggle('on', on);
          o.setAttribute('aria-checked', on ? 'true' : 'false');
        });
      });
      modes.appendChild(b);
    });
    hint.appendChild(modes);
    hint.hidden = false;
    draw();
  };

  const begin = () => {
    if (state === 'ready') {
      state = 'run';
      hint.hidden = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };

  const closeGame = () => {
    cancelAnimationFrame(raf);
    state = 'off';
    root.hidden = true;
    rankEl.hidden = true;
    html.classList.remove('rank-open', 'game-lock');
  };

  function pause() {
    if (state !== 'run') return;
    cancelAnimationFrame(raf);
    state = 'pause';
    showCard('Pauza', [], [
      ['Wznów', resume, true],
      ['Zakończ grę', closeGame]
    ]);
  }

  const resume = () => {
    card.hidden = true;
    state = 'run';
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  function onKey(e) {
    if (!root || root.hidden) return;
    if (e.key === 'Escape') {
      if (!rankEl.hidden) rankEl.hidden = true;
      else if (state === 'run') pause();
      else if (state === 'pause') resume();
      else closeGame();
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D'].includes(e.key)) {
      keys.add(e.key);
      begin();
      e.preventDefault();
    }
  }

  /* ---------- osiągnięcia ---------- */
  const grant = (id) => {
    if (achDone.includes(id)) return;
    achDone.push(id);
    LS('bpsKAch', JSON.stringify(achDone));
    newAch.push(ACH[id]);
    sfx.ach();
    say('★ Osiągnięcie: ' + ACH[id]);
  };
  const checkAch = () => {
    if (combo >= 10) grant('c10');
    if (combo >= 30) grant('c30');
    if (noLose >= 60) grant('nl60');
    if (golds >= 5) grant('g5');
    if (level >= 5) grant('l5');
    if (score >= 5000) grant('s5k');
    if (puUsed.size >= 4) grant('pu4');
  };

  /* ---------- logika ---------- */
  const spawn = () => {
    const r = Math.random();
    const goldP = 0.06;
    const puP = 0.04;
    const bombP = level >= 3 ? Math.min(0.14, 0.04 + (level - 3) * 0.02) * mode.bomb : 0;
    const emptyP = Math.min(0.36, 0.18 + level * 0.02) * mode.empty;
    let kind = 'beer';
    let acc = goldP;
    if (r < acc) kind = 'gold';
    else if (r < (acc += puP)) kind = 'pu';
    else if (r < (acc += bombP)) kind = 'bomb';
    else if (r < (acc += emptyP)) kind = 'empty';
    if (boss) {
      const bp = Math.min(0.45, 0.3 * mode.bomb);
      kind = r < bp ? 'bomb' : r < bp + 0.32 ? 'empty' : Math.random() < 0.15 ? 'gold' : 'beer';
    } else if (ev && ev.k === 'gold') kind = r < 0.75 ? 'gold' : 'beer';
    const base = H * 0.3 * Math.min(2.6, 1 + (level - 1) * 0.1) * mode.k * (boss ? 1.1 : ev && ev.k === 'storm' ? 1.15 : 1);
    const it = {
      x: iw + Math.random() * Math.max(1, W - iw * 2),
      y: -ih,
      vy: base * (0.85 + Math.random() * 0.3),
      kind,
      dark: Math.random() < 0.3
    };
    if (kind === 'pu') it.pu = Object.keys(PU)[Math.floor(Math.random() * 4)];
    if (ev && ev.k === 'storm') it.vx = (Math.random() - 0.5) * W * 0.5;
    items.push(it);
    spawnT = Math.max(0.3, 1.05 - (level - 1) * 0.05) * (0.8 + Math.random() * 0.4);
    if (boss) spawnT = 0.3 + Math.random() * 0.15;
    else if (ev && ev.k === 'gold') spawnT = 0.4;
  };

  const float = (px, py, text, color) => fx.push({ x: px, y: py, text, color, life: 0.9 });
  const burst = (px, py, color, n) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 140;
      parts.push({ x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, life: 0.5 + Math.random() * 0.3, c: color, r: 2 + Math.random() * 3 });
    }
  };

  const loseLife = (heavy) => {
    lives--;
    combo = 0;
    noLose = 0;
    shake = heavy ? 1 : 0.6;
    root.classList.remove('kf-hit');
    void root.offsetWidth;
    root.classList.add('kf-hit');
    vib(heavy ? [60, 40, 60] : 40);
    paintHud();
    if (lives <= 0) over();
  };

  const confetti = () => {
    const cols = ['#ffd45e', '#ff7b72', '#7fe3f0', '#5ad17a', '#c77dff', '#fffaf0'];
    for (let i = 0; i < 70; i++) {
      parts.push({ x: Math.random() * W, y: -10 - Math.random() * 40, vx: (Math.random() - 0.5) * 140, vy: Math.random() * 120, life: 1.4 + Math.random() * 0.6, c: cols[i % cols.length], r: 3 + Math.random() * 3 });
    }
  };

  const startBoss = () => {
    boss = { end: t + BOSS_S };
    ev = null;
    shake = 0.5;
    sfx.bad();
    vib([40, 30, 40]);
    say('BOSS: Wściekły klient! Przetrwaj ' + BOSS_S + ' s');
  };

  const endBoss = () => {
    const bonus = Math.round(300 * level * mode.sc);
    score += bonus;
    if (lives < mode.lives + 2) lives++;
    boss = null;
    evNext = t + 20;
    grant('boss');
    confetti();
    sfx.level();
    float(W / 2, H * 0.4, '+' + nf.format(bonus), '#ffe27a');
    say('Boss pokonany! +' + nf.format(bonus) + ' pkt i +♥');
    paintHud();
  };

  const startEvent = () => {
    const ks = Object.keys(EVT);
    const k = ks[Math.floor(Math.random() * ks.length)];
    ev = { k, end: t + EVT[k].s };
    sfx.power();
    say(EVT[k].m);
  };

  const award = (base, px) => {
    const g = Math.max(1, Math.round(base * multOf() * mode.sc * (puOn('x2') ? 2 : 1) * (ev && ev.k === 'happy' ? 3 : 1)));
    score += g;
    const lv = levelOf(score);
    if (lv > level) {
      level = lv;
      sfx.level();
      say('Poziom ' + level);
      float(W / 2, H * 0.4, 'POZIOM ' + level, '#ffd45e');
      if (level % 5 === 0 && !boss) startBoss();
    }
    MS.forEach(([v, n]) => {
      if (score >= v && !msDone.has(v)) {
        msDone.add(v);
        confetti();
        sfx.ach();
        vib([30, 30, 30]);
        say('🎉 ' + nf.format(v) + ' pkt – ' + n);
      }
    });
    float(px, mugY, '+' + nf.format(g), base >= 50 ? '#ffe27a' : '#fff1c2');
    return g;
  };

  const catchItem = (it) => {
    if (it.kind === 'empty') {
      float(it.x, mugY, '−♥', '#ff7b72');
      sfx.bad();
      loseLife(false);
    } else if (it.kind === 'bomb') {
      float(it.x, mugY, 'BUM!', '#ff7b72');
      burst(it.x, mugY, '#ff9a3c', 18);
      sfx.bomb();
      loseLife(true);
    } else if (it.kind === 'pu') {
      puEnd[it.pu] = t + PU[it.pu].ms;
      puUsed.add(it.pu);
      float(it.x, mugY, PU[it.pu].n, PU[it.pu].c);
      sfx.power();
      vib(20);
      tx = clampX(tx);
    } else {
      combo++;
      const gold = it.kind === 'gold';
      if (gold) {
        golds++;
        sfx.gold();
        if (lives < mode.lives + 2 && combo % 3 === 0) { lives++; float(it.x, mugY - 24, '+♥', '#ff9aa8'); }
      } else sfx.catch(combo);
      burst(it.x, mugY, gold ? '#ffd45e' : '#fffaf0', gold ? 14 : 8);
      award(gold ? 50 : 10, it.x);
      paintHud();
    }
    if (state === 'run') checkAch();
  };

  const update = (dt) => {
    t += dt;
    noLose += dt;
    const dir = (keys.has('ArrowRight') || keys.has('d') || keys.has('D') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') || keys.has('A') ? 1 : 0);
    if (dir) tx = clampX(tx + dir * W * 0.9 * dt);
    tx = clampX(tx);
    x += (tx - x) * Math.min(1, dt * 18);
    x = clampX(x);
    if (boss) {
      if (t >= boss.end) endBoss();
    } else if (ev) {
      if (t >= ev.end) { ev = null; evNext = t + 25 + Math.random() * 15; }
    } else if (t >= evNext) startEvent();
    spawnT -= dt;
    if (spawnT <= 0) spawn();
    const idt = dt * (puOn('slow') ? 0.55 : 1);
    const half = curW() / 2 - 4;
    const mag = puOn('magnet');
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.y += it.vy * idt;
      if (it.vx) {
        it.x += it.vx * idt;
        if (it.x < iw / 2 || it.x > W - iw / 2) { it.vx = -it.vx; it.x = Math.max(iw / 2, Math.min(W - iw / 2, it.x)); }
      }
      if (mag && (it.kind === 'beer' || it.kind === 'gold' || it.kind === 'pu')) it.x += (x - it.x) * Math.min(1, dt * 2.5);
      const bottom = it.y + ih / 2;
      const topEdge = it.y - ih / 2;
      if (bottom >= mugY + mugH * 0.1 && topEdge <= mugY + mugH * 0.55 && Math.abs(it.x - x) <= half) {
        items.splice(i, 1);
        catchItem(it);
        if (state !== 'run') return;
      } else if (topEdge > H) {
        items.splice(i, 1);
        if (it.kind === 'beer' && !boss) {
          float(it.x, H - 30, 'Uciekło!', '#ff7b72');
          sfx.miss();
          loseLife(false);
          if (state !== 'run') return;
        }
      }
    }
    if (noLose >= 60) checkAch();
    for (let i = fx.length - 1; i >= 0; i--) {
      fx[i].life -= dt;
      fx[i].y -= 40 * dt;
      if (fx[i].life <= 0) fx.splice(i, 1);
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) parts.splice(i, 1);
    }
    shake = Math.max(0, shake - dt * 2.5);
    const act = Object.keys(PU).filter(puOn).map((k) => PU[k].n + ' ' + Math.ceil(puEnd[k] - t) + 's').concat(ev ? [EVT[ev.k].n + ' ' + Math.ceil(ev.end - t) + 's'] : []).join(' · ');
    const lt = boss ? 'BOSS ' + Math.ceil(boss.end - t) + ' s' : 'POZIOM ' + level;
    if (lt !== lvTxt) {
      lvTxt = lt;
      hudLevel.textContent = lt;
      hudLevel.classList.toggle('kf-boss', !!boss);
    }
    if (act !== puTxt) {
      puTxt = act;
      hudPu.hidden = !act;
      hudPu.textContent = act;
    }
  };

  function loop(now) {
    if (state !== 'run') return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    if (state !== 'run') return;
    draw();
    raf = requestAnimationFrame(loop);
  }

  /* ---------- rysowanie ---------- */
  const glass = (cx, cy, w, h, kind, dark) => {
    const tp = cy - h / 2, bt = cy + h / 2, l = cx - w / 2, r = cx + w / 2;
    const bl = cx - w * 0.4, br = cx + w * 0.4, rad = w * 0.12;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, w * 0.09);
    ctx.strokeStyle = kind === 'empty' ? 'rgba(220,235,245,.75)' : kind === 'gold' ? '#f0b400' : '#e9e2d0';
    ctx.beginPath();
    ctx.ellipse(r - w * 0.04, cy, w * 0.2, h * 0.24, 0, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(l, tp); ctx.lineTo(r, tp); ctx.lineTo(br, bt - rad);
    ctx.quadraticCurveTo(br, bt, br - rad, bt);
    ctx.lineTo(bl + rad, bt);
    ctx.quadraticCurveTo(bl, bt, bl, bt - rad);
    ctx.closePath();
    if (kind === 'empty') {
      ctx.fillStyle = 'rgba(200,220,235,.16)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.22, cy - h * 0.16); ctx.lineTo(cx + w * 0.22, cy + h * 0.2);
      ctx.moveTo(cx + w * 0.22, cy - h * 0.16); ctx.lineTo(cx - w * 0.22, cy + h * 0.2);
      ctx.strokeStyle = 'rgba(255,123,114,.9)';
      ctx.lineWidth = Math.max(2, w * 0.07);
      ctx.stroke();
    } else {
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.fillRect(l, tp, w, h);
      const lvl = kind === 'player' ? tp + h * 0.2 : tp + h * 0.12;
      const g = ctx.createLinearGradient(0, lvl, 0, bt);
      if (kind === 'gold') { g.addColorStop(0, '#fff2a8'); g.addColorStop(1, '#f0b400'); ctx.shadowColor = '#ffd45e'; ctx.shadowBlur = 16; }
      else if (dark) { g.addColorStop(0, '#7a4a1e'); g.addColorStop(1, '#2e1608'); }
      else { g.addColorStop(0, '#ffd45e'); g.addColorStop(1, '#d98a12'); }
      ctx.fillStyle = g;
      ctx.fillRect(l, lvl, w, bt - lvl);
      ctx.shadowBlur = 0;
      ctx.fillStyle = dark ? '#e8d2a8' : '#fffaf0';
      const fr = w * 0.13;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.arc(l + fr + k * ((w - fr * 2) / 3), lvl, fr * (k % 2 ? 0.9 : 1.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(l + w * 0.1, tp + h * 0.18, w * 0.07, h * 0.6);
    }
    ctx.restore();
  };

  const bomb = (cx, cy, r) => {
    ctx.save();
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#666');
    g.addColorStop(1, '#111');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.1, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9a36a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.9); ctx.quadraticCurveTo(cx + r * 0.4, cy - r * 1.4, cx + r * 0.8, cy - r * 1.2);
    ctx.stroke();
    ctx.fillStyle = Math.floor(performance.now() / 120) % 2 ? '#ff4b3a' : '#ffb13a';
    ctx.beginPath();
    ctx.arc(cx + r * 0.85, cy - r * 1.2, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const puBadge = (cx, cy, r, k) => {
    ctx.save();
    ctx.shadowColor = PU[k].c;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PU[k].c;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.fillStyle = '#1b0f09';
    ctx.font = '800 ' + Math.round(r * 1.05) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(PU[k].t, cx, cy + 1);
    ctx.restore();
  };

  const draw = () => {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 14 * shake, (Math.random() - 0.5) * 14 * shake);
    ctx.drawImage(bgCan, 0, 0, W, H);
    if (boss) {
      ctx.fillStyle = 'rgba(170,20,20,' + (0.14 + 0.07 * Math.sin(performance.now() / 150)) + ')';
      ctx.fillRect(0, 0, W, H);
    } else if (ev) {
      ctx.fillStyle = ev.k === 'storm' ? 'rgba(40,70,120,.24)' : 'rgba(255,200,60,.11)';
      ctx.fillRect(0, 0, W, H);
    }
    items.forEach((it) => {
      if (it.kind === 'bomb') bomb(it.x, it.y, iw * 0.5);
      else if (it.kind === 'pu') puBadge(it.x, it.y, iw * 0.55, it.pu);
      else glass(it.x, it.y, iw, ih, it.kind, it.dark);
    });
    const w = curW();
    const tilt = Math.max(-0.28, Math.min(0.28, (tx - x) * 0.012));
    ctx.save();
    ctx.translate(x, mugY + mugH / 2);
    ctx.rotate(tilt);
    if (puOn('magnet')) {
      ctx.strokeStyle = 'rgba(77,163,255,.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -mugH * 0.5, w * 0.62, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    glass(0, 0, w, mugH, 'player', false);
    ctx.restore();
    parts.forEach((p) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 ' + Math.round(Math.max(16, W * 0.04)) + 'px system-ui, sans-serif';
    fx.forEach((f) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.5));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;
    if (combo >= 5 && state === 'run') {
      ctx.fillStyle = 'rgba(255,241,194,.85)';
      ctx.font = '700 ' + Math.round(Math.max(14, W * 0.03)) + 'px system-ui, sans-serif';
      ctx.fillText('Seria ' + combo + ' · ×' + multOf(), W / 2, Math.max(110, H * 0.16));
    }
    ctx.restore();
  };

  /* ---------- koniec gry ---------- */
  function over() {
    cancelAnimationFrame(raf);
    state = 'over';
    sfx.over();
    draw();
    const record = score > best;
    if (record) { best = score; LS('bpsKufleBest', String(best)); }
    paintHud();
    showCard('Koniec gry', ['Wynik: ' + nf.format(score) + ' pkt'], []);
    loadTop().then((ok) => {
      const qualifies = ok && score > 0 && (top.length < 30 || score > top[top.length - 1].s);
      if (qualifies) nameStep(record);
      else results(record);
    });
  }

  const results = (record) => {
    const lines = [
      'Wynik: ' + nf.format(score) + ' pkt · poziom ' + level + ' · ' + mode.n,
      (record ? 'Nowy rekord: ' : 'Twój rekord: ') + nf.format(best) + ' pkt'
    ];
    if (newAch.length) lines.push('★ Nowe osiągnięcia: ' + newAch.join(', '));
    lines.push('Osiągnięcia: ' + achDone.length + '/' + Object.keys(ACH).length);
    showCard('Koniec gry', lines, [
      ['Ranking', showRank],
      ['Jeszcze raz', start, true],
      ['Zamknij', closeGame]
    ]);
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
      postScore(score, nick)
        .then((d) => { LS('bpsName', nick); top = norm(d.top); results(record); })
        .catch(() => { err.textContent = 'Nie udało się zapisać. Spróbuj ponownie.'; ok.disabled = false; });
    });
    showCard(record ? 'Nowy rekord!' : 'TOP 30!', ['Wynik: ' + nf.format(score) + ' pkt', 'Podaj ksywę, aby zapisać wynik'], [['Pomiń', () => results(record)]], form);
    input.focus();
  };

  /* ---------- wybór gry po dotknięciu bąbelka ---------- */
  const choose = (onBubbles) => {
    if (!pickEl) {
      pickEl = el('div', 'pop-pause pop-rank');
      pickEl.hidden = true;
      pickEl.setAttribute('role', 'dialog');
      pickEl.setAttribute('aria-label', 'Wybór gry');
      document.body.appendChild(pickEl);
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pickEl.hidden) hidePick(); });
      pickEl.addEventListener('click', (e) => { if (e.target === pickEl) hidePick(); });
    }
    const box = el('div', 'pp-box');
    box.appendChild(el('div', 'pp-title', 'Wybierz grę'));
    const add = (label, fn, primary) => {
      const b = el('button', primary ? 'pp-go' : '', label);
      b.type = 'button';
      b.addEventListener('click', fn);
      box.appendChild(b);
      return b;
    };
    const first = add('Bąbelki', () => { hidePick(); onBubbles(); }, true);
    add('Łap kufle', () => { hidePick(); open(); });
    add('Anuluj', hidePick);
    pickEl.textContent = '';
    pickEl.appendChild(box);
    pickEl.hidden = false;
    html.classList.add('rank-open');
    first.focus();
  };
  const hidePick = () => { pickEl.hidden = true; html.classList.remove('rank-open'); };

  window.bpsKufle = { choose };
})();
