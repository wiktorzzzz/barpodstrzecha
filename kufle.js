/* Łap kufle – druga mini-gra: przesuwaj kufel i łap spadające piwa, omijaj puste szklanki */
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

  const START_LIVES = 3;
  const MAX_LIVES = 5;
  let top = [];
  let best = parseInt(LS('bpsKufleBest'), 10) || 0;

  const loadTop = () => {
    const req = fetch('/api/record', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { top = norm(d.top); if (top[0] && top[0].s > best) { best = top[0].s; if (hudBest) paintHud(); } return true; })
      .catch(() => false);
    return Promise.race([req, new Promise((res) => setTimeout(() => res(false), 3500))]);
  };
  const postScore = (score, name) => fetch('/api/record', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ score, name })
  }).then((r) => (r.ok ? r.json() : Promise.reject()));

  /* ---------- DOM ---------- */
  let root, canvas, ctx, hudScore, hudLives, hudBest, hint, card, cardBox, rankEl, pickEl;

  const build = () => {
    root = el('div', 'kf-root');
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Gra Łap kufle');
    canvas = el('canvas', 'kf-canvas');
    canvas.setAttribute('aria-hidden', 'true');
    ctx = canvas.getContext('2d');
    const hud = el('div', 'kf-hud');
    const c1 = el('span', 'kf-chip');
    c1.append(el('small', '', 'WYNIK '), (hudScore = el('b', '', '0')));
    hudLives = el('span', 'kf-chip kf-lives');
    const c3 = el('span', 'kf-chip');
    c3.append(el('small', '', 'REKORD '), (hudBest = el('b', '', '0')));
    const x = el('button', 'kf-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', 'Pauza');
    x.addEventListener('click', pause);
    hud.append(c1, hudLives, c3, x);
    hint = el('div', 'kf-hint');
    card = el('div', 'pop-pause kf-card');
    card.hidden = true;
    cardBox = el('div', 'pp-box');
    card.appendChild(cardBox);
    root.append(canvas, hud, hint, card);
    document.body.appendChild(root);

    rankEl = el('div', 'pop-pause pop-rank');
    rankEl.hidden = true;
    rankEl.setAttribute('role', 'dialog');
    rankEl.setAttribute('aria-label', 'Ranking');
    const rb = el('div', 'pp-box rk-box');
    const rl = el('ol', 'rk-list');
    const rc = el('button', 'rk-close', 'Zamknij');
    rc.type = 'button';
    rb.append(el('div', 'pp-title', 'Ranking'), rl, rc);
    rankEl.appendChild(rb);
    rankEl.addEventListener('click', (e) => { if (e.target === rankEl) rankEl.hidden = true; });
    rc.addEventListener('click', () => { rankEl.hidden = true; });
    document.body.appendChild(rankEl);

    canvas.addEventListener('pointerdown', (e) => { setTarget(e); begin(); });
    canvas.addEventListener('pointermove', setTarget);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 150));
    document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') pause(); });
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', (e) => keys.delete(e.key));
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
  let x = 0, tx = 0, items = [], fx = [], score = 0, lives = START_LIVES, combo = 0, t = 0, spawnT = 0;
  let state = 'off'; // off | ready | run | pause | over
  let raf = 0, last = 0;
  const keys = new Set();

  const multOf = () => Math.min(10, 1 + Math.floor(combo / 5));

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
    x = Math.max(mugW / 2, Math.min(W - mugW / 2, x || W / 2));
    tx = Math.max(mugW / 2, Math.min(W - mugW / 2, tx || x));
    if (state !== 'run') draw();
  };

  const setTarget = (e) => {
    const r = canvas.getBoundingClientRect();
    tx = Math.max(mugW / 2, Math.min(W - mugW / 2, e.clientX - r.left));
  };

  const paintHud = () => {
    hudScore.textContent = nf.format(score);
    hudBest.textContent = nf.format(Math.max(best, score));
    hudLives.textContent = '♥'.repeat(lives) + '♡'.repeat(Math.max(0, START_LIVES - lives));
    hudLives.setAttribute('aria-label', 'Życia: ' + lives);
  };

  const reset = () => {
    items = []; fx = []; score = 0; lives = START_LIVES; combo = 0; t = 0; spawnT = 0.6;
    x = tx = W / 2;
    keys.clear();
    paintHud();
  };

  const open = () => {
    if (!root) build();
    root.hidden = false;
    html.classList.add('rank-open', 'game-lock');
    resize();
    loadTop();
    start();
  };

  const start = () => {
    card.hidden = true;
    reset();
    state = 'ready';
    hint.textContent = 'Przesuwaj palcem lub myszą i łap pełne piwa. Omijaj puste szklanki. Dotknij, aby zacząć.';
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

  const spawn = () => {
    const r = Math.random();
    const goldP = 0.06;
    const emptyP = Math.min(0.38, 0.2 + t * 0.003);
    const kind = r < goldP ? 'gold' : r < goldP + emptyP ? 'empty' : 'beer';
    const base = H * (0.3 + Math.min(t, 120) * 0.005);
    items.push({
      x: iw + Math.random() * Math.max(1, W - iw * 2),
      y: -ih,
      vy: Math.min(H * 0.95, base) * (0.85 + Math.random() * 0.3),
      kind
    });
    spawnT = Math.max(0.38, 1.05 - t * 0.008) * (0.8 + Math.random() * 0.4);
  };

  const float = (px, py, text, color) => fx.push({ x: px, y: py, text, color, life: 0.9 });

  const loseLife = () => {
    lives--;
    combo = 0;
    root.classList.remove('kf-hit');
    void root.offsetWidth;
    root.classList.add('kf-hit');
    paintHud();
    if (lives <= 0) over();
  };

  const update = (dt) => {
    t += dt;
    const dir = (keys.has('ArrowRight') || keys.has('d') || keys.has('D') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') || keys.has('A') ? 1 : 0);
    if (dir) tx = Math.max(mugW / 2, Math.min(W - mugW / 2, tx + dir * W * 0.9 * dt));
    x += (tx - x) * Math.min(1, dt * 18);
    spawnT -= dt;
    if (spawnT <= 0) spawn();
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.y += it.vy * dt;
      const bottom = it.y + ih / 2;
      const topEdge = it.y - ih / 2;
      if (bottom >= mugY + mugH * 0.1 && topEdge <= mugY + mugH * 0.55 && Math.abs(it.x - x) <= mugW / 2 - 4) {
        items.splice(i, 1);
        if (it.kind === 'empty') {
          float(it.x, mugY, '−♥', '#ff7b72');
          loseLife();
          if (state === 'over') return;
        } else {
          combo++;
          const gain = (it.kind === 'gold' ? 50 : 10) * multOf();
          score += gain;
          float(it.x, mugY, '+' + gain, it.kind === 'gold' ? '#ffe27a' : '#fff1c2');
          if (it.kind === 'gold' && lives < MAX_LIVES && combo % 3 === 0) { lives++; float(it.x, mugY - 24, '+♥', '#ff9aa8'); }
          paintHud();
        }
      } else if (topEdge > H) {
        items.splice(i, 1);
        if (it.kind !== 'empty' && it.kind !== 'gold') {
          float(it.x, H - 30, 'Uciekło!', '#ff7b72');
          loseLife();
          if (state === 'over') return;
        }
      }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      fx[i].life -= dt;
      fx[i].y -= 40 * dt;
      if (fx[i].life <= 0) fx.splice(i, 1);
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
  const glass = (cx, cy, w, h, kind) => {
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
      else { g.addColorStop(0, '#ffd45e'); g.addColorStop(1, '#d98a12'); }
      ctx.fillStyle = g;
      ctx.fillRect(l, lvl, w, bt - lvl);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fffaf0';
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

  const draw = () => {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect(0, mugY + mugH + 4, W, H - (mugY + mugH + 4));
    items.forEach((it) => glass(it.x, it.y, iw, ih, it.kind));
    glass(x, mugY + mugH / 2, mugW, mugH, 'player');
    ctx.textAlign = 'center';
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
      ctx.fillText('Seria ' + combo + ' · ×' + multOf(), W / 2, Math.max(90, H * 0.14));
    }
  };

  /* ---------- koniec gry ---------- */
  function over() {
    cancelAnimationFrame(raf);
    state = 'over';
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
    const lines = ['Wynik: ' + nf.format(score) + ' pkt', (record ? 'Nowy rekord: ' : 'Twój rekord: ') + nf.format(best) + ' pkt'];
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
