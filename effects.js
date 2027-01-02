(() => {
  // Wysokość nagłówka: pierwsza sekcja wypełnia dokładnie resztę ekranu
  const siteHeader = document.querySelector('.site-header');
  if (siteHeader) {
    const setHeaderH = () => document.documentElement.style.setProperty('--header-real', siteHeader.offsetHeight + 'px');
    setHeaderH();
    // Największa widziana wysokość okna (pasek adresu schowany) – baner pokrywa ją na każdym telefonie
    let appH = 0, lastW = innerWidth;
    const setAppH = () => {
      if (innerWidth !== lastW) { appH = 0; lastW = innerWidth; }
      appH = Math.max(appH, innerHeight, document.documentElement.clientHeight);
      document.documentElement.style.setProperty('--app-h', appH + 'px');
    };
    setAppH();
    window.addEventListener('resize', setAppH, { passive: true });
    window.addEventListener('orientationchange', () => { appH = 0; setTimeout(setAppH, 250); });    window.addEventListener('resize', setHeaderH, { passive: true });
    window.addEventListener('orientationchange', setHeaderH);
  }
  // Blokada przybliżania: iOS (gesty), pinch, Ctrl+kółko, Ctrl +/-/0, podwójne dotknięcie
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) =>
    document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '_', '0'].includes(e.key)) e.preventDefault();
  });
  const doc0 = document.documentElement;
  let lastTap = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTap < 300 && !doc0.classList.contains('game-lock')) e.preventDefault();
    lastTap = now;
  }, { passive: false });

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document.documentElement;

  const header = document.querySelector('.site-header');
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  const top = document.createElement('button');
  top.type = 'button';
  top.className = 'to-top';
  top.setAttribute('aria-label', 'Wróć na górę strony');
  top.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-up"/></svg>';
  top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));
  document.body.appendChild(top);

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const max = doc.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
      if (header) header.classList.toggle('scrolled', y > 10);
      top.classList.toggle('show', y > 700);
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const hero = document.querySelector('.hero');
  if (hero && !reduce) {
    const heroEl = hero;
    let pt = false;
    const onHeroScroll = () => {
      if (pt) return;
      pt = true;
      requestAnimationFrame(() => {
        const y = window.scrollY, h = heroEl.offsetHeight;
        if (y <= h) {
          heroEl.style.setProperty('--py', (y * 0.22).toFixed(1) + 'px');
          heroEl.style.setProperty('--pf', Math.max(0, 1 - y / (h * 0.85)).toFixed(3));
        }
        pt = false;
      });
    };
    window.addEventListener('scroll', onHeroScroll, { passive: true });
  }

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (finePointer && !reduce) {
    const glow = document.createElement('div');
    glow.className = 'cursor-glow';
    glow.setAttribute('aria-hidden', 'true');
    document.body.appendChild(glow);
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const loop = () => {
      cx += (tx - cx) * 0.14; cy += (ty - cy) * 0.14;
      glow.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      glow.classList.add('on');
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => glow.classList.remove('on'));

    const grid = document.getElementById('menuGrid') || document.querySelector('.menu-grid');
    if (grid) {
      let active = null;
      const reset = (c) => { c.classList.remove('tilting'); c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); };
      grid.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const card = e.target.closest('.menu-card');
        if (active && active !== card) reset(active);
        active = card;
        if (!card) return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.classList.add('tilting');
        card.style.setProperty('--rx', ((0.5 - py) * 7).toFixed(2) + 'deg');
        card.style.setProperty('--ry', ((px - 0.5) * 9).toFixed(2) + 'deg');
        card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      }, { passive: true });
      grid.addEventListener('pointerleave', () => { if (active) { reset(active); active = null; } });
    }
  }

  if (hero) {
    const wrap = document.createElement('div');
    wrap.className = 'bubbles';
    wrap.setAttribute('aria-hidden', 'true');
    const count = window.innerWidth < 640 ? 10 : window.innerWidth > 1400 ? 28 : 18;
    const slowK = window.innerWidth < 640 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const b = document.createElement('span');
      b.className = 'bubble';
      let tier = i % 3, kind = '';
      if (i === count - 1) kind = 'bonus';
      else if (i === count - 2 || (count > 12 && i === count - 5)) kind = 'bomb';
      else if (i === count - 3 || (count > 12 && i === count - 4)) kind = 'decoy';
      let s = [34 + Math.random() * 8, 22 + Math.random() * 8, 10 + Math.random() * 7][tier];
      let dur = [11 + Math.random() * 8, 6 + Math.random() * 4, 2.5 + Math.random() * 2.5][tier];
      b.dataset.pts = [1, 3, 8][tier];
      b.classList.add(['b-slow', 'b-mid', 'b-fast'][tier]);
      if (kind) {
        b.dataset.kind = kind;
        b.classList.add(kind === 'decoy' ? 'b-bonus' : 'b-' + kind);
        s = kind === 'bomb' ? 30 : 22;
        dur = kind === 'bomb' ? 7 + Math.random() * 3 : 9 + Math.random() * 5;
      }
      const nd = 9 + Math.random() * 9;
      b.style.setProperty('--x', (Math.random() * 100).toFixed(1) + '%');
      b.style.setProperty('--s', (8 + Math.random() * 26).toFixed(0) + 'px');
      b.style.setProperty('--d', nd.toFixed(1) + 's');
      b.style.setProperty('--delay', (-Math.random() * nd).toFixed(1) + 's');
      b.style.setProperty('--gs', s.toFixed(0) + 'px');
      b.style.setProperty('--gd', (dur * slowK).toFixed(1) + 's');
      b.style.setProperty('--sway', ((Math.random() - 0.5) * 60).toFixed(0) + 'px');
      wrap.appendChild(b);
    }
    // Bomby lecą tuż obok zwykłych bąbelków: trudniej je ominąć i łatwiej w nie trafić
    const others = Array.from(wrap.children).filter((el) => !el.dataset.kind);
    wrap.querySelectorAll('[data-kind=bomb]').forEach((bm) => {
      const nb = others[Math.floor(Math.random() * others.length)];
      if (!nb) return;
      const nx = parseFloat(nb.style.getPropertyValue('--x')) + (Math.random() - 0.5) * 10;
      bm.style.setProperty('--x', Math.min(96, Math.max(2, nx)).toFixed(1) + '%');
      bm.style.setProperty('--gd', nb.style.getPropertyValue('--gd'));
      bm.style.setProperty('--delay', nb.style.getPropertyValue('--delay'));
      bm.style.setProperty('--sway', nb.style.getPropertyValue('--sway'));
    });
    const upAnim = (el) => el.getAnimations().find((an) => an.animationName === 'bubbleUp');
    const regroupBombs = () => {
      wrap.querySelectorAll('[data-kind=bomb]').forEach((bm) => {
        const live = others.filter((o) => !o.classList.contains('popped') && parseFloat(getComputedStyle(o).opacity) > 0.3);
        const nb = live[Math.floor(Math.random() * live.length)];
        const ba = upAnim(bm), na = nb && upAnim(nb);
        if (!nb || !ba || !na) return;
        const nx = parseFloat(nb.style.getPropertyValue('--x')) + (Math.random() - 0.5) * 10;
        bm.style.setProperty('--x', Math.min(96, Math.max(2, nx)).toFixed(1) + '%');
        bm.style.setProperty('--gd', nb.style.getPropertyValue('--gd'));
        bm.style.setProperty('--sway', nb.style.getPropertyValue('--sway'));
        bm.style.setProperty('--delay', nb.style.getPropertyValue('--delay'));
        ba.currentTime = na.currentTime;
      });
    };
    const fire = document.createElement('span');
    fire.className = 'bubble b-fire';
    fire.dataset.kind = 'fire';
    fire.dataset.pts = '100';
    fire.style.setProperty('--gs', '26px');
    fire.style.setProperty('--gd', (3.2 * slowK).toFixed(1) + 's');
    wrap.appendChild(fire);
    // Niebieski bąbelek: mały i bardzo szybki, usuwa wszystkie widoczne bomby i atrapy
    const ice = document.createElement('span');
    ice.className = 'bubble b-ice';
    ice.dataset.kind = 'ice';
    ice.dataset.pts = '50';
    ice.style.setProperty('--gs', '14px');
    ice.style.setProperty('--gd', (1.7 * slowK).toFixed(1) + 's');
    wrap.appendChild(ice);
    hero.insertBefore(wrap, hero.firstChild);
    // Poziomy trudności: tempo, moment pojawienia się bomb i zasięg pomocy w celowaniu; każdy ma własną tablicę rekordów
    const DIFFS = {
      easy: { n: 'Spokojny', k: 0.75, bomb: [30, 120, 250], assist: 32 },
      normal: { n: 'Normalny', k: 1, bomb: [10, 50, 100], assist: 24 },
      hard: { n: 'Hardcore', k: 1.3, bomb: [0, 10, 30], assist: 14 }
    };
    // Tryb zmienia się sam wraz z poziomem: 1-4 Spokojny, 5-9 Normalny, od 10 Hardcore
    const diffOf = (lv) => (lv >= 10 ? 'hard' : lv >= 5 ? 'normal' : 'easy');
    let diff = 'easy';
    const rk = (name) => name; // jeden wspólny rekord dla wszystkich trybów
    // Bonusy czasowe: podwójne punkty, spowolnienie, magnes (większy zasięg trafień)
    const PU = { x2: { n: '×2', ms: 10000 }, slow: { n: 'Slow', ms: 8000 }, magnet: { n: 'Magnes', ms: 8000 } };
    const puEnd = { x2: 0, slow: 0, magnet: 0 };
    let puSeen = 0, puTimer = 0;
    const puOn = (k) => puEnd[k] > Date.now();
    // Latający bąbelek Slow: wlatuje z lewej, prawej lub dołu; zbity zwalnia wszystkie bąbelki
    let nextSlow = 50000;
    const slowFly = document.createElement('span');
    slowFly.className = 'bubble b-pu b-p-slow b-sfly';
    slowFly.dataset.kind = 'slow';
    slowFly.dataset.lbl = '⏱';
    slowFly.dataset.pts = '20';
    slowFly.style.setProperty('--gs', '38px');
    wrap.appendChild(slowFly);
    const hideSlowFly = () => slowFly.classList.remove('on', 'popped');
    const spawnSlowFly = () => {
      if (slowFly.classList.contains('on')) return;
      const W = wrap.offsetWidth, H = wrap.offsetHeight;
      const side = ['left', 'right', 'bottom'][Math.floor(Math.random() * 3)];
      let sx, sb, dx, rise;
      if (side === 'bottom') {
        sx = W * (0.1 + Math.random() * 0.8);
        dx = Math.max(-sx + 20, Math.min(W - sx - 20, (Math.random() - 0.5) * W * 0.6));
        sb = -50;
        rise = H + 60;
      } else {
        sb = H * (0.15 + Math.random() * 0.6);
        sx = side === 'left' ? -50 : W + 10;
        dx = side === 'left' ? W + 90 : -(W + 90);
        rise = Math.max(-sb + 20, Math.min(H - sb - 20, (Math.random() - 0.3) * H * 0.9));
      }
      slowFly.style.setProperty('--sx', sx.toFixed(0) + 'px');
      slowFly.style.setProperty('--sb', sb.toFixed(0) + 'px');
      slowFly.style.setProperty('--run', dx.toFixed(0) + 'px');
      slowFly.style.setProperty('--rise', rise.toFixed(0) + 'px');
      slowFly.style.setProperty('--ft', (side === 'bottom' ? 7 : 9) * (slowK > 1 ? 1.4 : 1) + 's');
      slowFly.classList.remove('popped');
      slowFly.classList.add('on');
    };    let nextFire = 1000;
    let fireBase = 500;
    // Każdy zbity bąbelek rodzi jeden nowy; jest jednorazowy i znika po jednym przelocie
    const spawnExtras = (n = 1) => {
      for (let k = 0; k < n && wrap.querySelectorAll('[data-extra]').length < (slowK > 1 ? 36 : 60); k++) {
        const tier = Math.floor(Math.random() * 3);
        const b = document.createElement('span');
        const isShield = playing && !shield && score >= 80 && Date.now() - shieldSeen > 45000 && Math.random() < 0.03;
        if (isShield) { shieldSeen = Date.now(); b.dataset.kind = 'shield'; }
        let pu = '';
        if (!isShield && playing && score >= 60 && Date.now() - puSeen > 30000 && Math.random() < 0.04) {
          puSeen = Date.now();
          pu = ['x2', 'slow', 'magnet'][Math.floor(Math.random() * 3)];
          b.dataset.kind = pu;
          b.dataset.lbl = { x2: '×2', slow: '⏱', magnet: '⌖' }[pu];
        }
        b.className = 'bubble ' + (isShield ? 'b-shield b-mid' : pu ? 'b-pu b-p-' + pu + ' b-mid' : ['b-slow', 'b-mid', 'b-fast'][tier]);
        b.dataset.extra = '1';
        b.dataset.pts = isShield || pu ? 20 : [1, 3, 8][tier];
        const s = [34 + Math.random() * 8, 22 + Math.random() * 8, 10 + Math.random() * 7][tier];
        const dur = [11 + Math.random() * 8, 6 + Math.random() * 4, 2.5 + Math.random() * 2.5][tier];
        b.style.setProperty('--x', (3 + Math.random() * 94).toFixed(1) + '%');
        b.style.setProperty('--gs', (s * Math.max(0.7, 1 - (level - 1) * 0.003)).toFixed(0) + 'px');
        b.style.setProperty('--gd', (dur * slowK).toFixed(1) + 's');
        b.style.setProperty('--d', '10s');
        b.style.setProperty('--delay', (-Math.random() * 0.8).toFixed(2) + 's');
        b.style.setProperty('--sway', ((Math.random() - 0.5) * 60).toFixed(0) + 'px');
        wrap.appendChild(b);
      }
    };
    // Bomby pojawiają się stopniowo, żeby pierwsze punkty były czystą zabawą: przy 10, 50 i 100 pkt
    const bombs = Array.from(wrap.querySelectorAll('[data-kind=bomb]'));
    const unlockBombs = () => bombs.forEach((bm, i) => bm.classList.toggle('b-off', score < DIFFS[diff].bomb[Math.min(i, 2)]));
    // Złote bąbelki wyglądają tak samo, ale tylko jeden jest prawdziwy; reszta to atrapy (reset serii)
    const golds = Array.from(wrap.querySelectorAll('.b-bonus'));
    const shuffleGold = () => {
      const real = Math.floor(Math.random() * golds.length);
      golds.forEach((g, i) => { g.dataset.kind = i === real ? 'bonus' : 'decoy'; });
    };
    shuffleGold();
    const clearExtras = () => wrap.querySelectorAll('[data-extra], .b-flame').forEach((el) => el.remove());
    // Fala bonusowa co 500 pkt: bomby znikają na 6 s, a z dołu leci gęsty rój bąbelków
    const bonusWave = () => {
      say('🌊 Fala bonusowa!');
      unlock('wave');
      wrap.classList.add('wave');
      clearTimeout(waveT);
      waveT = setTimeout(() => wrap.classList.remove('wave'), 6000);
      for (let k = 0; k < 6; k++) setTimeout(() => { if (playing) spawnExtras(3); }, k * 350);
    };
    const hideFire = () => { fire.classList.remove('on', 'popped'); };
    const spawnFire = () => {
      if (fire.classList.contains('on')) return;
      // Losowa krawędź startu (lewa, prawa lub dół) i losowy kierunek lotu przez baner
      const W = wrap.offsetWidth, H = wrap.offsetHeight;
      const side = ['left', 'right', 'bottom'][Math.floor(Math.random() * 3)];
      let sx, sb, dx, rise;
      if (side === 'bottom') {
        sx = W * (0.06 + Math.random() * 0.88);
        dx = Math.max(-sx, Math.min(W - sx, -sx + Math.random() * W));
        if (Math.abs(dx) < W * 0.15) dx = Math.max(-sx, Math.min(W - sx, (Math.random() < 0.5 ? -1 : 1) * W * 0.15));
        sb = -40;
        rise = H + 40;
      } else {
        sb = H * (0.15 + Math.random() * 0.6);
        sx = side === 'left' ? -30 : W + 10;
        dx = side === 'left' ? W + 40 : -(W + 40);
        rise = (Math.random() - 0.3) * H * 0.9;
        rise = Math.max(-sb + 20, Math.min(H - sb - 20, rise));
      }
      fire.style.setProperty('--sx', sx.toFixed(0) + 'px');
      fire.style.setProperty('--sb', sb.toFixed(0) + 'px');
      fire.style.setProperty('--run', dx.toFixed(0) + 'px');
      fire.style.setProperty('--rise', rise.toFixed(0) + 'px');
      fire.style.setProperty('--ang', (180 - Math.atan2(rise, -dx) * 180 / Math.PI).toFixed(1) + 'deg');      fire.classList.remove('popped');
      fire.classList.add('on');
    };
    // Płonący bąbelek topi lód na swoim torze lotu: w zamrożonym ekranie zostaje wytopiona ścieżka
    let trail = [], trailRaf = 0;
    let holes = [];
    const applyMelt = () => {
      const g = (p, r) => 'radial-gradient(circle ' + r + 'px at ' + p[0].toFixed(0) + 'px ' + p[1].toFixed(0) + 'px, transparent 0 62%, #000 100%)';
      const all = trail.map((p) => g(p, 46)).concat(holes.map((h) => g(h, h[2])));
      if (all.length) wrap.style.setProperty('--melt', all.join(','));
      else wrap.style.removeProperty('--melt');
    };
    const clearTrail = () => { trail = []; holes = []; wrap.style.removeProperty('--melt'); };
    const trailStep = () => {
      trailRaf = 0;
      if (!wrap.classList.contains('freeze')) { clearTrail(); return; }
      if (fire.classList.contains('on') && !fire.classList.contains('popped')) {
        const fr = fire.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
        const x = fr.left + fr.width / 2 - wr.left, y = fr.top + fr.height / 2 - wr.top;
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(x - last[0], y - last[1]) > 22) {
          trail.push([x, y]);
          if (trail.length > 36) trail.shift();
          applyMelt();
        }
      }
      trailRaf = requestAnimationFrame(trailStep);
    };
    const startTrail = () => { if (!trailRaf) { trail = []; trailRaf = requestAnimationFrame(trailStep); } };
    // Latająca gwiazdka co 100 000 pkt: po zbiciu wyskakuje z niej kilka płonących bąbelków
    const STAR_STEP = 100000;
    let nextStar = STAR_STEP;
    const star = document.createElement('span');
    star.className = 'bubble b-star';
    star.dataset.kind = 'star';
    star.dataset.pts = '0';
    star.style.setProperty('--gs', '42px');
    star.style.setProperty('--gd', (slowK > 1 ? 12 : 9) + 's');
    wrap.appendChild(star);
    const hideStar = () => { star.classList.remove('on', 'popped'); };
    const spawnStar = () => {
      if (star.classList.contains('on')) return;
      const W = wrap.offsetWidth, H = wrap.offsetHeight;
      const amp = Math.min(W * 0.3, 220);
      const sx = amp + 10 + Math.random() * Math.max(0, W - 2 * amp - 62);
      star.style.setProperty('--sx', sx.toFixed(0) + 'px');
      star.style.setProperty('--run', amp.toFixed(0) + 'px');
      star.style.setProperty('--rise', (H + 120) + 'px');
      star.classList.remove('popped');
      star.classList.add('on');
      say('⭐ Gwiazdka! Zbij ją!');
    };
    // Płonące bąbelki z gwiazdki wlatują kolejno z losowej krawędzi: lewej, prawej lub dołu
    const spawnFlames = () => {
      const n = slowK > 1 ? 5 : 7;
      const W = wrap.offsetWidth, H = wrap.offsetHeight;
      const dur = 3.4 * slowK;
      for (let i = 0; i < n; i++) {
        setTimeout(() => {
          if (!playing) return;
          const side = ['left', 'right', 'bottom'][Math.floor(Math.random() * 3)];
          let sx, sb, dx, rise;
          if (side === 'bottom') {
            sx = W * (0.08 + Math.random() * 0.84);
            dx = Math.max(-sx + 20, Math.min(W - sx - 20, (Math.random() - 0.5) * W * 0.6));
            sb = -40;
            rise = H + 60;
          } else {
            sb = H * (0.15 + Math.random() * 0.6);
            sx = side === 'left' ? -40 : W + 10;
            dx = side === 'left' ? W + 80 : -(W + 80);
            rise = Math.max(-sb + 20, Math.min(H - sb - 20, (Math.random() - 0.3) * H * 0.9));
          }
          const f = document.createElement('span');
          f.className = 'bubble b-flame';
          f.dataset.kind = 'flame';
          f.dataset.pts = '200';
          f.style.setProperty('--gs', (24 + Math.random() * 8).toFixed(0) + 'px');
          f.style.setProperty('--sx', sx.toFixed(0) + 'px');
          f.style.setProperty('--sb', sb.toFixed(0) + 'px');
          f.style.setProperty('--run', dx.toFixed(0) + 'px');
          f.style.setProperty('--rise', rise.toFixed(0) + 'px');
          f.style.setProperty('--ft', dur.toFixed(1) + 's');
          wrap.appendChild(f);
          setTimeout(() => f.remove(), dur * 1000 + 100);
        }, i * 280);
      }
    };    let iceT = 0;
    const hideIce = () => { clearTimeout(iceT); ice.classList.remove('on', 'popped'); };
    const spawnIce = () => {
      if (ice.classList.contains('on')) return;
      ice.style.setProperty('--run', (wrap.offsetWidth + 80) + 'px');
      ice.style.setProperty('--rise', wrap.offsetHeight + 'px');
      ice.classList.remove('popped');
      ice.classList.add('on');
      clearTimeout(iceT);
      iceT = setTimeout(hideIce, 3000 + Math.random() * 1000);
    };
    const multOf = (s) => Math.min(10, 1 + Math.floor(s / 4));
    let shield = false, shieldSeen = 0, newAch = [], achDone = [];
    try { achDone = JSON.parse(localStorage.getItem('bpsAch')) || []; } catch (err) { achDone = []; }
    const ACH = {
      s100: 'Pierwsza setka', s500: '500 pkt', s1000: 'Tysiąc!', st10: 'Seria 10', st25: 'Seria 25', m5: 'Mnożnik ×5',
      l5: 'Poziom 5', fire: 'Płomień', ice: 'Lód', wave: 'Fala bonusowa', shield: 'Tarcza uratowała'
    };
    const unlock = (id) => {
      if (achDone.includes(id)) return;
      achDone.push(id);
      newAch.push(ACH[id]);
      try { localStorage.setItem('bpsAch', JSON.stringify(achDone)); } catch (err) { /* brak dostępu do pamięci */ }
      setTimeout(() => { if (playing) say('🏆 ' + ACH[id]); }, 1400);
    };
    const checkAch = () => {
      if (score >= 100) unlock('s100');
      if (score >= 500) unlock('s500');
      if (score >= 1000) unlock('s1000');
      if (streak >= 10) unlock('st10');
      if (streak >= 25) unlock('st25');
      if (multOf(streak) >= 5) unlock('m5');
      if (level >= 5) unlock('l5');
    };
    const lvlFx = document.createElement('div');
    lvlFx.className = 'lvl-fx';
    lvlFx.setAttribute('aria-hidden', 'true');
    hero.insertBefore(lvlFx, hero.firstChild);
    const setLvlFx = () => hero.style.setProperty('--gl', Math.min(1, (level - 1) / 99).toFixed(2));
    let streak = 0, score = 0, level = 1, hideT = 0, freezeT = 0, toastT = 0, playing = false, paused = false, pausedAt = 0, freezeEnd = 0;
    let best = 0, hits = 0, maxStreak = 0, maxLevel = 1, mine = 0, top = [], nextWave = 500, waveT = 0;
    // Numer resetu rekordów: po zmianie lokalne rekordy z poprzedniej tablicy są kasowane i nie wracają do nowej
    try {
      if (localStorage.getItem('bpsEpoch') !== '2') {
        ['bpsBest', 'bpsMine', 'bpsAch'].forEach((k) => localStorage.removeItem(k));
        localStorage.setItem('bpsEpoch', '2');
      }
    } catch (err) { /* brak dostępu do pamięci */ }
    try { mine = parseInt(localStorage.getItem(rk('bpsMine')), 10) || 0; } catch (err) { /* brak dostępu do pamięci */ }
    try { best = parseInt(localStorage.getItem(rk('bpsBest')), 10) || 0; } catch (err) { /* brak dostępu do pamięci */ }
    // Wspólny rekord wszystkich graczy (tylko wynik, bez danych osób) z /api/record
    // Punkty nie mają limitu gry, ale liczby całkowite w JS są dokładne do 2^53-1, więc na tej granicy wynik się zatrzymuje (bez utraty precyzji)
    const MAX_PTS = Number.MAX_SAFE_INTEGER;
    const nf = new Intl.NumberFormat('pl-PL');
    const cf = new Intl.NumberFormat('pl-PL', { notation: 'compact', maximumFractionDigits: 2 });
    const fmt = (n) => nf.format(n);
    const fmtHud = (n) => (n >= 1e6 ? cf.format(n) : nf.format(n));
    // Dźwięki syntezowane w przeglądarce (bez plików); włączane dopiero po pierwszym dotknięciu, z przyciskiem wyciszenia
    let muted = false;
    try { muted = localStorage.getItem('bpsMute') === '1'; } catch (err) { /* brak dostępu do pamięci */ }
    let vibOn = true;
    try { vibOn = localStorage.getItem('bpsVib') !== '0'; } catch (err) { /* brak dostępu do pamięci */ }
    const vib = (p) => { if (vibOn && navigator.vibrate) navigator.vibrate(p); };
    const restartFx = (r) => {
      const fx = document.createElement('div');
      fx.className = 'restart-fx';
      fx.setAttribute('aria-hidden', 'true');
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const cols = ['#ffd24a', '#f5b700', '#fff3c4', '#ffffff', '#e8a317'];
      for (let i = 0; i < 28; i++) {
        const p = document.createElement('i');
        const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 150;
        const s = 6 + Math.random() * 10;
        p.style.cssText = 'left:' + cx + 'px;top:' + cy + 'px;width:' + s + 'px;height:' + s + 'px;background:' + cols[i % cols.length] +
          ';--dx:' + Math.cos(a) * d + 'px;--dy:' + (Math.sin(a) * d - 40) + 'px;animation-delay:' + Math.random() * 60 + 'ms' +
          (i % 3 === 0 ? ';border-radius:50%' : '');
        fx.appendChild(p);
      }
      document.body.appendChild(fx);
      setTimeout(() => fx.remove(), 1100);
      if (!reduce) {
        document.documentElement.classList.add('restart-shake');
        setTimeout(() => document.documentElement.classList.remove('restart-shake'), 400);
      }
    };
    let actx = null;
    const tone = (freq, dur, type, vol, delay, slide) => {
      if (muted || !actx) return;
      const t0 = actx.currentTime + (delay || 0);
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(actx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    };
    const sfx = (name, n) => {
      if (name === 'pop') tone(420 * Math.pow(1.06, Math.min(n || 0, 18)), 0.12, 'triangle', 0.1, 0, 900 * Math.pow(1.06, Math.min(n || 0, 18)));
      else if (name === 'bomb') { tone(160, 0.5, 'sawtooth', 0.18, 0, 40); tone(90, 0.6, 'square', 0.1, 0, 30); }
      else if (name === 'decoy') tone(220, 0.25, 'square', 0.08, 0, 110);
      else if (name === 'shield') { tone(520, 0.12, 'sine', 0.12); tone(780, 0.2, 'sine', 0.12, 0.1); }
      else if (name === 'level') [523, 659, 784, 1046].forEach((fq, i) => tone(fq, 0.16, 'triangle', 0.11, i * 0.08));
      else if (name === 'fire') tone(200, 0.45, 'sawtooth', 0.12, 0, 900);
      else if (name === 'ice') { tone(1200, 0.3, 'sine', 0.1, 0, 600); tone(1800, 0.3, 'sine', 0.06, 0.05, 900); }
      else if (name === 'power') [660, 880, 1320].forEach((fq, i) => tone(fq, 0.14, 'sine', 0.11, i * 0.07));
      else if (name === 'record') [392, 523, 659, 784, 1046].forEach((fq, i) => tone(fq, 0.22, 'triangle', 0.12, i * 0.1));
    };
    const sndBtn = document.createElement('button');
    sndBtn.type = 'button';
    sndBtn.className = 'snd-btn';
    const SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
    const SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';
    const paintSnd = () => {
      sndBtn.innerHTML = muted ? SND_OFF : SND_ON;
      sndBtn.setAttribute('aria-label', muted ? 'Włącz dźwięk gry' : 'Wycisz dźwięk gry');
      sndBtn.setAttribute('aria-pressed', String(muted));
    };
    paintSnd();
    sndBtn.addEventListener('click', () => {
      muted = !muted;
      try { localStorage.setItem('bpsMute', muted ? '1' : '0'); } catch (err) { /* brak dostępu do pamięci */ }
      paintSnd();
    });
    hero.appendChild(sndBtn);
    const initAudio = () => {
      if (!actx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) { try { actx = new AC(); } catch (err) { actx = null; } }
      }
      if (actx && actx.state === 'suspended') actx.resume();
    };
    let globalOk = false;
    let pendingSave = false;
    const normTop = (a) => a.map((e) => (typeof e === 'number' ? { s: e, n: '' } : e)).filter((e) => e && typeof e.s === 'number');
    const getName = () => { try { return (localStorage.getItem('bpsName') || '').trim(); } catch (err) { return ''; } };
    // Ranking ma jeden wpis na gracza: wynik nie wchodzi, jeśli ta ksywa ma już taki sam lub lepszy
    const hasBetter = (nick, value) => { const k = nick.toLocaleLowerCase('pl'); return !!k && top.some((e) => e.n && e.n.toLocaleLowerCase('pl') === k && e.s >= value); };
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const loadRecord = () => fetch('/api/record', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (typeof d.best !== 'number') return;
        globalOk = true;
        best = d.best;
        if (Array.isArray(d.top)) top = normTop(d.top);
        // Wynik zdobyty wcześniej na tym urządzeniu, a nieujęty we wspólnej tablicy (np. powyżej dawnego limitu), trafia do niej teraz
        let own = mine;
        try { own = Math.max(mine, parseInt(localStorage.getItem(rk('bpsBest')), 10) || 0); } catch (err) { /* brak dostępu do pamięci */ }
        if (own > 0 && !top.some((e) => e.s === own) && !hasBetter(getName(), own) && (top.length < 30 || own > top[top.length - 1].s) && !playing && !pendingSave) {
          let nick = getName();
          if (!nick) {
            // Wynik zdobyty bez sieci trafia do TOP 30 dopiero z ksywą
            nick = (window.prompt('Twój wynik ' + own + ' pkt załapał się do TOP 30! Podaj ksywę, aby go zapisać:') || '').replace(/\s+/g, ' ').trim().slice(0, 16);
            if (nick.length >= 2) { try { localStorage.setItem('bpsName', nick); } catch (err) { /* brak dostępu do pamięci */ } } else nick = '';
          }
          if (nick) sendRecord(own, nick);
        }
        if (!playing) hudEl('best').textContent = fmtHud(best);
      })
      .catch(() => { /* bez sieci zostaje rekord lokalny */ });
    const sendRecord = (value, name) => { return fetch('/api/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score: value, name: name || '' })
    }).then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (Array.isArray(d.top) ) { top = normTop(d.top); renderTop(); } return d; })
      .catch(() => { /* ignoruj */ }); };
    const rankEl = document.createElement('div');
    rankEl.className = 'pop-pause pop-rank';
    rankEl.hidden = true;
    rankEl.setAttribute('role', 'dialog');
    rankEl.setAttribute('aria-label', 'Ranking');
    rankEl.innerHTML = '<div class="pp-box rk-box"><div class="pp-title">Ranking – Bąbelki</div><ol class="rk-list"></ol><button type="button" class="rk-close">Zamknij</button></div>';
    document.body.appendChild(rankEl);
    const closeRank = () => { rankEl.hidden = true; document.documentElement.classList.remove('rank-open'); };
    rankEl.querySelector('.rk-close').addEventListener('click', closeRank);
    rankEl.addEventListener('click', (e) => { if (e.target === rankEl) closeRank(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !rankEl.hidden) closeRank(); });
    const renderTop = () => {
      const el = result.querySelector('.res-top');
      const row = (v, i) => '<span class="rk rk' + (i + 1) + '">' + (i ? ICON.medal : ICON.trophy) + ' ' + (v.n ? esc(v.n) + ' ' : '') + '<em>' + fmt(v.s) + '</em></span>';
      if (el && top.length) el.innerHTML = '<b>TOP 3</b>' + top.slice(0, 3).map(row).join('');
      const list = rankEl.querySelector('.rk-list');
      list.innerHTML = top.length ? top.slice(0, 30).map((v, i) => '<li class="rkl' + (i < 3 ? ' rkl' + (i + 1) : '') + '"><span class="rkn">' + (i + 1) + '.</span><span class="rkm">' + (v.n ? esc(v.n) : '—') + '</span><em>' + fmt(v.s) + '</em></li>').join('') : '<li class="rkl">Brak wyników</li>';
    };
    const svg = (p) => '<svg class="hud-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
    const ICON = {
      star: svg('<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>'),
      flame: svg('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'),
      zap: svg('<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>'),
      trophy: svg('<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>'),
      shield: svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
      medal: svg('<circle cx="12" cy="15" r="6"/><path d="M8.5 9.5 7 2h4l1 4M15.5 9.5 17 2h-4l-1 4"/>'),
      target: svg('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>')
    };
    const hud = document.createElement('div');
    hud.className = 'pop-hud';
    hud.setAttribute('aria-hidden', 'true');
    hud.innerHTML =
      '<div class="hud-row">' +
      '<span class="hud-chip hud-score">' + ICON.star + '<b data-k="score">0</b></span>' +
      '<span class="hud-chip hud-combo">' + ICON.flame + '<b data-k="streak">0</b><em data-k="mult"></em></span>' +
      '<span class="hud-chip hud-shield" hidden>' + ICON.shield + '</span>' +
      '<span class="hud-chip hud-pu" hidden><b data-k="pu"></b></span>' +
      '<span class="hud-chip hud-level">' + ICON.zap + '<b data-k="level">1</b></span>' +
      '<span class="hud-chip hud-best" title="REKORD">' + ICON.trophy + '<small class="hud-lbl">REKORD</small><b data-k="best">0</b></span>' +
      '</div><div class="hud-bar"><i></i></div>';
    hero.appendChild(hud);
    const hudEl = (k) => hud.querySelector('[data-k="' + k + '"]');
    const hudBar = hud.querySelector('.hud-bar i');
    loadRecord();
    // Po powrocie sieci wynik zdobyty offline jest wysyłany i tablica odświeżana
    window.addEventListener('online', () => { setTimeout(loadRecord, 500); });
    const hudCombo = hud.querySelector('.hud-combo');
    const hudShield = hud.querySelector('.hud-shield');
    const result = document.createElement('div');
    result.className = 'pop-result';
    result.setAttribute('aria-hidden', 'true');
    hero.appendChild(result);
    const toast = document.createElement('div');
    toast.className = 'pop-toast';
    toast.setAttribute('aria-hidden', 'true');
    hero.appendChild(toast);
    const say = (text) => {
      clearTimeout(toastT);
      toast.textContent = text;
      toast.className = 'pop-toast';
      void toast.offsetWidth;
      toast.className = 'pop-toast show';
      toastT = setTimeout(() => { toast.className = 'pop-toast'; }, 1300);
    };
    // Co 100 pkt nowy poziom (do 100): tempo, szybkość płomienia, liczba bąbelków i ich rozmiar rosną z poziomem
    const MAX_LVL = 100;
    const LVL_CAP = 500;
    // Progi rosną (100, 250, 450, 700 ... pkt) do poziomu 100 (252 450 pkt), dalej każdy poziom co 100 000 pkt, aż do MAX 500
    const lvlStart = (lv) => (lv <= MAX_LVL ? 25 * (lv - 1) * (lv + 2) : lvlStart(MAX_LVL) + (lv - MAX_LVL) * 100000);
    const lvlOf = (s) => (s >= lvlStart(MAX_LVL) ? Math.min(LVL_CAP, MAX_LVL + Math.floor((s - lvlStart(MAX_LVL)) / 100000)) : Math.max(1, Math.floor((-1 + Math.sqrt(9 + (4 * s) / 25)) / 2 + 1e-9)));
    // Tempo rośnie etapami: co 5 poziomów nowy etap (poziomy 1–5 etap 0, 6–10 etap 1 itd.)
    const stageOf = (lv) => Math.floor((lv - 1) / 5);
    const speed = () => {
      const nd = diffOf(level);
      if (nd !== diff) {
        diff = nd;
        unlockBombs();
        if (playing) say('Tryb: ' + DIFFS[diff].n);
      }
      const f = Math.min(12, 1 + stageOf(level) * 0.6) * DIFFS[diff].k * (puOn('slow') ? 0.5 : 1);
      wrap.style.setProperty('--spd', f.toFixed(2));
      wrap.style.setProperty('--fspd', (Math.min(2, 1 + stageOf(level) * 0.1) * DIFFS[diff].k).toFixed(2));
      wrap.classList.toggle('hard', level >= 4);
      wrap.classList.toggle('hard2', level >= 7);
    };
    const showHud = () => {
      clearTimeout(hideT);
      result.className = 'pop-result';
      const mult = multOf(streak);
      hudEl('score').textContent = fmtHud(score);
      hudEl('streak').textContent = streak;
      hudEl('mult').textContent = '×' + mult + ' · ' + (mult >= 10 ? 'MAX' : (streak % 4) + '/4');
      hudEl('level').textContent = level >= LVL_CAP ? 'MAX' : level;
      hudEl('best').textContent = fmtHud(Math.max(best, score));
      hudBar.style.setProperty('width', (level >= LVL_CAP ? 100 : Math.max(0, Math.min(100, (score - lvlStart(level)) / (lvlStart(level + 1) - lvlStart(level)) * 100))).toFixed(1) + '%');
      hudCombo.classList.toggle('hot', streak >= 4);
      hudShield.hidden = !shield;
      hud.className = 'pop-hud live';
      speed();
      void hud.offsetWidth;
      hud.classList.add('bump');
    };
    const hudPu = hud.querySelector('.hud-pu');
    const puPaint = () => {
      if (paused) return;
      const act = Object.keys(PU).filter(puOn);
      hudPu.hidden = !act.length;
      hudEl('pu').textContent = act.map((k) => PU[k].n + ' ' + Math.ceil((puEnd[k] - Date.now()) / 1000) + 's').join(' · ');
      if (!act.length) { clearInterval(puTimer); puTimer = 0; speed(); }
    };
    const resetPu = () => {
      Object.keys(puEnd).forEach((k) => { puEnd[k] = 0; });
      puPaint();
    };
    const activatePu = (k) => {
      puEnd[k] = Date.now() + PU[k].ms;
      if (!puTimer) puTimer = setInterval(puPaint, 250);
      puPaint();
      speed();
      sfx('power');
      say(k === 'x2' ? '×2 punkty przez 10 s!' : k === 'slow' ? 'Spowolnienie czasu na 8 s!' : 'Magnes: większy zasięg trafień przez 8 s!');
    };
    const endGame = () => {
      if (!playing) return;
      setPaused(false);
      const record = score > best;
      const prevBest = best;
      if (record) {
        best = score;
        try { localStorage.setItem(rk('bpsBest'), String(best)); } catch (err) { /* brak dostępu do pamięci */ }
      }
      const isMine = score > mine;
      if (isMine) {
        mine = score;
        try { localStorage.setItem(rk('bpsMine'), String(mine)); } catch (err) { /* brak dostępu do pamięci */ }
      }
      const inTop = score > 0 && (top.length < 30 || score > top[top.length - 1].s) && !hasBetter(getName(), score);
      const needName = inTop && globalOk;
      if (score > 0 && !needName && inTop) sendRecord(score, getName());
      const finalScore = score;
      if (record) { setTimeout(() => sfx('record'), 500); vib([60, 40, 60, 40, 140]); }
      const gap = prevBest - score;
      const bestLine = record
        ? 'Nowy REKORD: ' + fmt(best)
        : 'Brakło ' + fmt(gap) + ' pkt do rekordu (' + fmt(prevBest) + ')';
      result.innerHTML =
        '<div class="res-title">Koniec gry' + (diff === 'normal' ? '' : ' · ' + DIFFS[diff].n) + '</div>' +
        '<div class="res-score' + (score >= 1e9 ? ' long' : '') + '">' + ICON.star + '<span>' + fmt(score) + '</span><small>pkt</small></div>' +
        '<div class="res-stats">' +
        '<span>' + ICON.flame + 'Seria <b>' + maxStreak + '</b></span>' +
        '<span>' + ICON.zap + 'Poziom <b>' + maxLevel + '</b></span>' +
        '<span>' + ICON.target + 'Trafienia <b>' + hits + '</b></span></div>' +
        '<div class="res-best' + (record ? ' new' : '') + '">' + ICON.trophy + bestLine + '</div>' +
        '<div class="res-mine">Twój najlepszy: <b>' + fmt(mine) + '</b>' + (isMine && !record ? ' · nowy!' : '') + '</div>' +
        (newAch.length ? '<div class="res-ach">🏆 Nowe: ' + newAch.join(', ') + '</div>' : '') +
        '<div class="res-mine">Osiągnięcia: <b>' + achDone.length + '/' + Object.keys(ACH).length + '</b></div>' +
        (needName ? '<form class="res-name" autocomplete="off"><label>' + (record ? 'Nowy rekord!' : 'TOP 30!') + ' Podaj ksywę, aby zapisać wynik</label><input name="nick" maxlength="16" minlength="2" required placeholder="Twoja ksywa" value="' + esc(getName()) + '"><button type="submit">Zapisz wynik</button><small class="res-err"></small></form>' : '') +
        '<div class="res-top"></div>' +
        '<button type="button" class="res-rank"' + (needName ? ' hidden' : '') + '>Ranking</button>' +
        '<button type="button" class="res-again"' + (needName ? ' hidden' : '') + '>Jeszcze raz</button>' +
        '<button type="button" class="res-close"' + (needName ? ' hidden' : '') + '>Zamknij</button>';
      renderTop();
      const again = result.querySelector('.res-again');
      result.querySelector('.res-rank').addEventListener('click', () => { renderTop(); rankEl.hidden = false; document.documentElement.classList.add('rank-open'); rankEl.querySelector('.rk-close').focus(); });
      const closeBtn = result.querySelector('.res-close');
      closeBtn.addEventListener('click', () => {
        sfx('bomb');
        vib([40, 30, 40]);
        blastAll();
        clearTimeout(hideT);
        result.className = 'pop-result';
        document.documentElement.classList.remove('game-show');
      });
      again.addEventListener('click', () => {
        restartFx(again.getBoundingClientRect());
        clearTimeout(hideT);
        result.className = 'pop-result';
        document.documentElement.classList.remove('game-show');
        playing = true;
        document.documentElement.classList.add('game-lock');
        wrap.classList.add('playing');
        unlockBombs();
        speed();
        showHud();
        say('Zbijaj bąbelki, omijaj bomby');
      });
      const form = result.querySelector('.res-name');
      if (form) {
        form.addEventListener('submit', (ev) => {
          ev.preventDefault();
          const nick = form.nick.value.replace(/\s+/g, ' ').trim();
          const err = form.querySelector('.res-err');
          if (nick.length < 2) { err.textContent = 'Min. 2 znaki'; return; }
          form.querySelector('button').disabled = true;
          err.textContent = '';
          sendRecord(finalScore, nick).then((d) => {
            if (!d) { form.querySelector('button').disabled = false; err.textContent = 'Nie udało się zapisać, spróbuj ponownie'; return; }
            try { localStorage.setItem('bpsName', nick); } catch (e2) { /* brak dostępu do pamięci */ }
            form.innerHTML = d.saved === false
              ? '<div class="res-saved"><b>' + esc(nick) + '</b> ma już w rankingu lepszy wynik</div>'
              : '<div class="res-saved">✔ Zapisano jako <b>' + esc(nick) + '</b></div>';
            pendingSave = false;
            document.documentElement.classList.remove('game-lock');
            again.hidden = false;
            result.querySelector('.res-rank').hidden = false;
            closeBtn.hidden = false;
            clearTimeout(hideT);
            hideT = setTimeout(() => { result.className = 'pop-result'; document.documentElement.classList.remove('game-show'); }, 15000);
          });
        });
      }
      hud.className = 'pop-hud';
      result.className = 'pop-result show';
      document.documentElement.classList.add('game-show');
      streak = 0;
      shield = false;
      newAch = [];
      score = 0;
      level = 1;
      setLvlFx();
      hits = 0;
      maxStreak = 0;
      maxLevel = 1;
      playing = false;
      nextFire = 1000;
      nextSlow = 50000;
      hideSlowFly();
      nextStar = STAR_STEP;
      hideStar();
      nextWave = 500;
      clearTimeout(waveT);
      wrap.classList.remove('wave');
      resetPu();
      fireBase = 500;
      hideFire();
      hideIce();
      clearExtras();
      bombs.forEach((bm) => bm.classList.remove('b-off'));
      shuffleGold();
      pendingSave = needName;
      if (!needName) document.documentElement.classList.remove('game-lock');
      wrap.classList.remove('playing');
      clearTimeout(freezeT);
      wrap.classList.remove('freeze');
      speed();
      if (!needName) hideT = setTimeout(() => {
        result.className = 'pop-result';
        document.documentElement.classList.remove('game-show');
      }, 15000);
    };
    const registerMiss = (x, y) => {
      if (!playing) return;
      const hr = hero.getBoundingClientRect();
      const miss = document.createElement('span');
      miss.className = 'pop-miss';
      miss.textContent = '✕ Nie trafiłeś!!!!!';
      miss.style.setProperty('left', (x - hr.left).toFixed(0) + 'px');
      miss.style.setProperty('top', (y - hr.top).toFixed(0) + 'px');
      hero.appendChild(miss);
      setTimeout(() => miss.remove(), 800);
      vib([25, 30, 25]);
      endGame();
    };
    window.addEventListener('beforeunload', (e) => { if (pendingSave) { e.preventDefault(); e.returnValue = ''; } });
    const isFree = (t) => !t.closest('.bubble, a, button, p, .plank, .hero-badge, .open-status, .pop-pause');
    // Pomoc przy celowaniu: dotyk tuż obok najbliższego bąbelka (zasięg zależy od poziomu trudności i magnesu) liczy się jako trafienie.
    // Gdy najbliższy jest bomba lub atrapa, pomocy nie ma, więc nie da się trafić jej przypadkiem.
    const assistR = () => (puOn('magnet') ? 80 : DIFFS[diff].assist);
    const nearestBubble = (x, y, safeOnly) => {
      let best = null, bd = assistR() + (safeOnly ? 12 : 0);
      wrap.querySelectorAll('.bubble:not(.popped)').forEach((o) => {
        const r = o.getBoundingClientRect();
        if (!r.width) return;
        const cs = getComputedStyle(o);
        if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.15) return;
        if (safeOnly && (o.dataset.kind === 'bomb' || o.dataset.kind === 'decoy')) return;
        const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) - r.width / 2;
        if (d < bd) { bd = d; best = o; }
      });
      return best;
    };
    hero.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!isFree(e.target)) return;
      const near = nearestBubble(e.clientX, e.clientY);
      if (near && near.dataset.kind !== 'bomb' && near.dataset.kind !== 'decoy') {
        near.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: e.isPrimary, clientX: e.clientX, clientY: e.clientY }));
        return;
      }
      if (!playing || paused) return;
      registerMiss(e.clientX, e.clientY);
    });
    // W trakcie gry ekran jest zablokowany: brak przewijania, więc dotyk w puste miejsce to zawsze pudło
    hero.addEventListener('touchmove', (e) => { if (playing) e.preventDefault(); }, { passive: false });
    window.addEventListener('wheel', (e) => { if (playing) e.preventDefault(); }, { passive: false });
    // Wyjście z gry na komputerze: przycisk i klawisz Esc kończą grę i pokazują wynik
    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'exit-btn';
    exitBtn.setAttribute('aria-label', 'Zakończ grę (Esc)');
    exitBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg><span>Zakończ</span>';
    exitBtn.addEventListener('click', () => { if (playing) endGame(); });
    hero.appendChild(exitBtn);
    // Pauza i ustawienia: zatrzymuje animacje i czas bonusów, pozwala przełączyć dźwięk i wibracje
    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'pause-btn';
    pauseBtn.setAttribute('aria-label', 'Pauza i ustawienia (P)');
    pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
    hero.appendChild(pauseBtn);
    const pauseEl = document.createElement('div');
    pauseEl.className = 'pop-pause';
    pauseEl.hidden = true;
    pauseEl.setAttribute('role', 'dialog');
    pauseEl.setAttribute('aria-label', 'Pauza');
    pauseEl.innerHTML = '<div class="pp-box"><div class="pp-title">Pauza</div>' +
      '<button type="button" class="pp-go">Wznów</button>' +
      '<button type="button" class="pp-snd"></button>' +
      '<button type="button" class="pp-vib"></button>' +
      '<button type="button" class="pp-end">Zakończ grę</button></div>';
    hero.appendChild(pauseEl);
    const ppSnd = pauseEl.querySelector('.pp-snd');
    const ppVib = pauseEl.querySelector('.pp-vib');
    const paintPause = () => {
      ppSnd.textContent = 'Dźwięk: ' + (muted ? 'wyłączony' : 'włączony');
      ppVib.textContent = 'Wibracje: ' + (vibOn ? 'włączone' : 'wyłączone');
      ppVib.hidden = !navigator.vibrate;
    };
    function setPaused(on) {
      if (on === paused || (on && !playing)) return;
      paused = on;
      pauseEl.hidden = !on;
      wrap.classList.toggle('paused', on);
      if (on) {
        pausedAt = Date.now();
        clearTimeout(freezeT);
        paintPause();
        ppSnd.focus();
      } else {
        const d = Date.now() - pausedAt;
        Object.keys(puEnd).forEach((k) => { if (puEnd[k]) puEnd[k] += d; });
        if (wrap.classList.contains('freeze')) {
          freezeEnd += d;
          freezeT = setTimeout(() => wrap.classList.remove('freeze'), Math.max(0, freezeEnd - Date.now()));
        }
        puPaint();
      }
    }
    pauseBtn.addEventListener('click', () => setPaused(true));
    pauseEl.querySelector('.pp-go').addEventListener('click', () => setPaused(false));
    pauseEl.querySelector('.pp-end').addEventListener('click', () => endGame());
    ppSnd.addEventListener('click', () => { sndBtn.click(); paintPause(); });
    ppVib.addEventListener('click', () => {
      vibOn = !vibOn;
      try { localStorage.setItem('bpsVib', vibOn ? '1' : '0'); } catch (err) { /* brak dostępu do pamięci */ }
      paintPause();
      vib(30);
    });
    window.addEventListener('keydown', (e) => {
      if (playing && (e.key === 'p' || e.key === 'P')) { e.preventDefault(); setPaused(!paused); return; }
      if (playing && paused && e.key === 'Escape') { e.preventDefault(); setPaused(false); return; }
      if (playing && e.key === 'Escape') { e.preventDefault(); endGame(); return; }
      if (playing && [' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home'].includes(e.key)) e.preventDefault();
    });
    document.addEventListener('visibilitychange', () => wrap.classList.toggle('idle', document.hidden));
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting && playing) endGame();
        wrap.classList.toggle('idle', !entries[0].isIntersecting);
      }, { threshold: 0.1 }).observe(hero);
    }
    wrap.addEventListener('animationiteration', (e) => {
      if (e.target.dataset && e.target.dataset.extra) { e.target.remove(); return; }
      if (e.target === ice) { if (e.animationName === 'iceAcross') hideIce(); return; }
      if (e.target === slowFly) { if (e.animationName === 'fireAcross') hideSlowFly(); return; }
      if (e.target === fire) { if (e.animationName === 'fireAcross') hideFire(); return; }
      if (e.target === star) { if (e.animationName === 'starFall') hideStar(); return; }
      if (e.target.classList && e.target.classList.contains('bubble')) e.target.classList.remove('popped');
    });
    const burst = (b) => {
      const br = b.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      const size = br.width;
      const pop = document.createElement('span');
      pop.className = 'pop';
      pop.style.setProperty('left', (br.left - wr.left + size / 2).toFixed(1) + 'px');
      pop.style.setProperty('top', (br.top - wr.top + size / 2).toFixed(1) + 'px');
      const ring = document.createElement('span');
      ring.className = 'pop-ring';
      ring.style.setProperty('--ps', Math.max(2.5, size / 5).toFixed(1));
      pop.appendChild(ring);
      const n = 7 + Math.round(size / 8);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
        const dist = size * 0.6 + 14 + Math.random() * 26;
        const d = document.createElement('span');
        d.className = 'pop-drop';
        d.style.setProperty('--dx', (Math.cos(a) * dist).toFixed(1) + 'px');
        d.style.setProperty('--dy', (Math.sin(a) * dist + 8).toFixed(1) + 'px');
        pop.appendChild(d);
      }
      const plus = document.createElement('span');
      plus.className = 'pop-plus';
      plus.textContent = '+1';
      pop.appendChild(plus);
      wrap.appendChild(pop);
      b.classList.add('popped');
      if (b.dataset.extra || b.dataset.kind === 'flame') b.remove();
      return { pop, plus };
    };
    const blastAll = () => {
      const wr = wrap.getBoundingClientRect();
      wrap.querySelectorAll('.bubble:not(.popped)').forEach((o) => {
        const r = o.getBoundingClientRect();
        if (r.right < wr.left || r.left > wr.right || r.bottom < wr.top || r.top > wr.bottom) return;
        if (parseFloat(getComputedStyle(o).opacity) < 0.05) return;
        const s = burst(o);
        s.plus.textContent = '';
        setTimeout(() => s.pop.remove(), 950);
      });
      const flash = document.createElement('span');
      flash.className = 'pop-flash';
      hero.appendChild(flash);
      hero.classList.add('boom');
      setTimeout(() => { flash.remove(); hero.classList.remove('boom'); }, 700);
    };

    // Kruszenie lodu przy trafieniu podczas zamrożenia: pęknięcia + odłamki
    const iceShatter = (pop) => {
      const crack = document.createElement('span');
      crack.className = 'ice-crack';
      pop.appendChild(crack);
      // Po rozbiciu bąbelka w lodzie zostaje dziura (kilka nachodzących kół daje nierówny brzeg)
      const hx = parseFloat(pop.style.left), hy = parseFloat(pop.style.top);
      holes.push([hx, hy, 38 + Math.random() * 12]);
      for (let k = 0; k < 3; k++) holes.push([hx + (Math.random() - 0.5) * 44, hy + (Math.random() - 0.5) * 44, 18 + Math.random() * 14]);
      if (holes.length > 60) holes.splice(0, holes.length - 60);
      applyMelt();
      const n = slowK > 1 ? 9 : 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 50 + Math.random() * 70;
        const s = document.createElement('span');
        s.className = 'ice-shard';
        s.style.setProperty('--dx', (Math.cos(a) * dist).toFixed(0) + 'px');
        s.style.setProperty('--dy', (Math.sin(a) * dist).toFixed(0) + 'px');
        s.style.setProperty('--rot', (Math.random() * 540 - 270).toFixed(0) + 'deg');
        s.style.setProperty('--sz', (16 + Math.random() * 22).toFixed(0) + 'px');
        pop.appendChild(s);
      }
    };
    let bubblesPicked = false;
    wrap.addEventListener('contextmenu', (e) => e.preventDefault());
    wrap.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      initAudio();
      const b = e.target.closest('.bubble');
      if (paused || pendingSave || !b || b.classList.contains('popped')) return;
      // Niewidoczny bąbelek (jeszcze nie pojawiony lub znikający) nie reaguje na dotyk
      if (parseFloat(getComputedStyle(b).opacity) < 0.15) return;
      // Pierwsze dotknięcie bąbelka (przed startem) pozwala wybrać grę
      if (!playing && !bubblesPicked && window.bpsGames) {
        window.bpsGames.choose(() => {
          bubblesPicked = true;
          b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, clientX: e.clientX, clientY: e.clientY }));
        });
        return;
      }
      // Dotyk w marginesie bomby lub atrapy (poza jej kołem) trafia w najbliższy zwykły bąbelek, jeśli taki jest obok
      if (playing && (b.dataset.kind === 'bomb' || b.dataset.kind === 'decoy')) {
        const br = b.getBoundingClientRect();
        if (Math.hypot(e.clientX - (br.left + br.width / 2), e.clientY - (br.top + br.height / 2)) > br.width / 2 + 3) {
          const alt = nearestBubble(e.clientX, e.clientY, true);
          if (alt) {
            alt.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: e.isPrimary, clientX: e.clientX, clientY: e.clientY }));
            return;
          }
        }
      }
      const { pop, plus } = burst(b);
      if (playing && wrap.classList.contains('freeze')) iceShatter(pop);
      const kind = playing ? b.dataset.kind : '';
      if (!playing) {
        playing = true;
        bubblesPicked = false;
        document.documentElement.classList.add('game-lock');
        wrap.classList.add('playing');
        unlockBombs();
        say('Zbijaj bąbelki, omijaj bomby');
      }
      if (kind === 'bomb' && shield) {
        shield = false;
        unlock('shield');
        sfx('shield');
        plus.textContent = '🛡 Uratowany!';
        say('🛡 Tarcza zablokowała bombę');
        vib([20, 30, 60]);
        showHud();
        setTimeout(() => pop.remove(), 950);
        return;
      }
      if (kind === 'bomb') {
        sfx('bomb');
        plus.textContent = '💣 Bomba!';
        vib([40, 30, 40]);
        setTimeout(() => pop.remove(), 950);
        hideFire();
        blastAll();
        endGame();
        return;
      }
      if (kind === 'decoy') {
        sfx('decoy');
        plus.textContent = '✕ Atrapa!';
        streak = Math.floor(streak / 2);
        say('Atrapa! Seria o połowę mniej');
        showHud();
        vib([30, 40, 30]);
        setTimeout(() => pop.remove(), 950);
        return;
      }
      // Każdy bąbelek (także zbity wybuchem) zwiększa serię; co 4 zbite mnożnik rośnie o 1 (max ×10)
      const prevMult = multOf(streak);
      const award = (base) => {
        const g = base * multOf(streak) * (puOn('x2') ? 2 : 1);
        streak++;
        hits++;
        score = Math.min(MAX_PTS, score + g);
        return g;
      };
      let gain = 0;
      if (kind === 'fire') {
        unlock('fire');
        sfx('fire');
        gain = award(fireBase);
        fireBase = Math.min(MAX_PTS / 16, fireBase * 2);
        hideFire();
        const wr = wrap.getBoundingClientRect();
        wrap.querySelectorAll('.bubble:not(.popped)').forEach((o) => {
          if (o === b || o === fire || o === ice || o === star || o.dataset.kind === 'flame' || o.dataset.kind === 'bomb' || o.dataset.kind === 'decoy' || o.dataset.kind === 'shield' || o.classList.contains('b-pu')) return;
          const r = o.getBoundingClientRect();
          if (r.right < wr.left || r.left > wr.right || r.bottom < wr.top || r.top > wr.bottom) return;
          if (parseFloat(getComputedStyle(o).opacity) < 0.05) return;
          const s = burst(o);
          const g = award(parseInt(o.dataset.pts, 10) || 1);
          s.plus.textContent = '+' + g;
          gain += g;
          setTimeout(() => s.pop.remove(), 950);
        });
        say('🔥 Wybuch! +' + gain + ' (następny ×2)');
      } else if (kind === 'star') {
        sfx('fire');
        gain = award(500);
        const sr = b.getBoundingClientRect(), swr = wrap.getBoundingClientRect();
        hideStar();
        spawnFlames();
        say('⭐ Płonące bąbelki!');
      } else if (kind === 'shield') {
        gain = award(20);
        shield = true;
        say('🛡 Tarcza! Chroni przed jedną bombą');
      } else if (kind === 'x2' || kind === 'slow' || kind === 'magnet') {
        gain = award(20);
        if (b === slowFly) hideSlowFly();
        activatePu(kind);
      } else if (kind === 'ice') {
        unlock('ice');
        sfx('ice');
        gain = award(50);
        hideIce();
        const wr = wrap.getBoundingClientRect();
        let cleared = 0;
        wrap.querySelectorAll('[data-kind=bomb]:not(.popped), [data-kind=decoy]:not(.popped)').forEach((o) => {
          const r = o.getBoundingClientRect();
          if (r.right < wr.left || r.left > wr.right || r.bottom < wr.top || r.top > wr.bottom) return;
          if (parseFloat(getComputedStyle(o).opacity) < 0.05) return;
          const s = burst(o);
          s.plus.textContent = '';
          setTimeout(() => s.pop.remove(), 950);
          cleared++;
        });
        say('❄ Bomby usunięte: ' + cleared);
      } else if (kind === 'bonus') {
        gain = award(50);
        wrap.classList.add('freeze');
        startTrail();
        clearTimeout(freezeT);
        freezeEnd = Date.now() + 3000;
        freezeT = setTimeout(() => wrap.classList.remove('freeze'), 3000);
        say('❄ Zamrożenie!');
      } else {
        gain = award(parseInt(b.dataset.pts, 10) || 1);
      }
      const prevLevel = level;
      maxStreak = Math.max(maxStreak, streak);
      level = lvlOf(score);
      maxLevel = Math.max(maxLevel, level);
      setLvlFx();
      plus.textContent = '+' + fmtHud(gain) + (multOf(streak - 1) > 1 ? ' ×' + multOf(streak - 1) : '');
      unlockBombs();
      checkAch();
      if (kind !== 'fire' && kind !== 'bonus' && kind !== 'ice' && kind !== 'star' && kind !== 'flame') spawnExtras(1 + Math.min(4, Math.floor((level - 1) / 25)));
      if (score >= nextWave) {
        nextWave += 500;
        bonusWave();
      }
      if (score >= nextStar) {
        nextStar = (Math.floor(score / STAR_STEP) + 1) * STAR_STEP;
        spawnStar();
      }
      if (score >= nextSlow && playing && !puOn('slow')) {
        nextSlow = (Math.floor(score / 10000) + 1) * 10000;
        spawnSlowFly();
      }
      if (score >= nextFire) {
        nextFire = (Math.floor(score / 1000) + 1) * 1000;
        spawnFire();
      }
      showHud();
      if (level > prevLevel) sfx('level');
      else if (kind !== 'fire' && kind !== 'ice') sfx('pop', streak);
      if (level > prevLevel) say(level >= LVL_CAP ? 'MAX poziom 500! 🔥' : level === MAX_LVL ? 'Poziom 100! Dalej co 100 000 pkt 🔥' : 'Poziom ' + level + (stageOf(level) > stageOf(prevLevel) ? '! Szybciej ⚡' : '!'));
      else if (multOf(streak) > prevMult) say(streak + ' z rzędu! Mnożnik ×' + (multOf(streak)));
      if (multOf(streak) > prevMult) { hudCombo.classList.remove('up'); void hudCombo.offsetWidth; hudCombo.classList.add('up'); }
      vib(level > prevLevel ? [30, 40, 30, 40, 90] : multOf(streak) > prevMult ? [15, 25, 25] : kind ? 25 : 12);
      setTimeout(() => pop.remove(), 950);
    });
    // Gra kończy się, gdy użytkownik wychodzi z karty lub obraca telefon
    document.addEventListener('visibilitychange', () => { if (document.hidden) endGame(); });
    window.addEventListener('orientationchange', endGame);
    // Bomba przeskakuje do losowego sąsiada w nieregularnych odstępach (0,8–2,2 s)
    // Niebieski bąbelek pojawia się co 40–70 s, gdy gracz ma już kilka punktów
    const iceLoop = () => {
      if (playing && !paused && score >= 20 && !document.hidden && !wrap.classList.contains('freeze')) spawnIce();
      setTimeout(iceLoop, 40000 + Math.random() * 30000);
    };
    setTimeout(iceLoop, 30000);
    const bounceBombs = () => {
      if (playing && !paused && !document.hidden && !wrap.classList.contains('freeze')) regroupBombs();
      setTimeout(bounceBombs, 800 + Math.random() * 1400);
    };
    setTimeout(bounceBombs, 1500);
    const setRise = () => wrap.style.setProperty('--rise', hero.offsetHeight + 'px');
    setRise();
    window.addEventListener('resize', setRise, { passive: true });
  }

  if (reduce || !('IntersectionObserver' in window)) return;
  const targets = document.querySelectorAll(
    '.section-header, .section-divider, .about-text-box, .feature-box, .contact-info, .contact-grid > *, .gallery-item'
  );
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

  targets.forEach((el, i) => {
    if (el.closest('.hero') || el.closest('.site-header')) return;
    el.classList.add('reveal');
    el.style.setProperty('--rd', ((i % 4) * 0.07).toFixed(2) + 's');
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.9 && r.bottom > 0) el.classList.add('in');
    else io.observe(el);
  });
})();
