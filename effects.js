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
  let lastTap = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTap < 300) e.preventDefault();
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

  if (hero && !reduce) {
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
      let s = [34 + Math.random() * 8, 22 + Math.random() * 8, 10 + Math.random() * 7][tier];
      let dur = [11 + Math.random() * 8, 6 + Math.random() * 4, 2.5 + Math.random() * 2.5][tier];
      b.dataset.pts = [1, 3, 8][tier];
      b.classList.add(['b-slow', 'b-mid', 'b-fast'][tier]);
      if (kind) {
        b.dataset.kind = kind;
        b.classList.add('b-' + kind);
        s = kind === 'bonus' ? 22 : 30;
        dur = kind === 'bonus' ? 9 + Math.random() * 5 : 7 + Math.random() * 3;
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
    hero.insertBefore(wrap, hero.firstChild);
    let streak = 0, score = 0, level = 1, hideT = 0, freezeT = 0, toastT = 0, playing = false;
    let best = 0;
    try { best = parseInt(localStorage.getItem('bpsBest'), 10) || 0; } catch (err) { /* brak dostępu do pamięci */ }
    const hud = document.createElement('div');
    hud.className = 'pop-hud';
    hud.setAttribute('aria-hidden', 'true');
    hero.appendChild(hud);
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
    // Do 100 pkt tempo rośnie z poziomem; od 100 do 1000 pkt płynnie od ×2 do ×6
    const speed = () => {
      const f = score > 100 ? 2 + 4 * (Math.min(score, 1000) - 100) / 900 : 1 + (level - 1) * 0.15;
      wrap.style.setProperty('--spd', f.toFixed(2));
    };
    const showHud = (mult) => {
      clearTimeout(hideT);
      hud.className = 'pop-hud live';
      hud.textContent = 'Poziom ' + level + ' · Punkty: ' + score + (mult > 1 ? '  ×' + mult : '') + (score > 100 ? '  ⚡' : '') + (best ? ' · Rekord: ' + best : '');
      speed();
      void hud.offsetWidth;
      hud.classList.add('bump');
    };
    const endGame = () => {
      if (!playing) return;
      const record = score > best;
      if (record) {
        best = score;
        try { localStorage.setItem('bpsBest', String(best)); } catch (err) { /* brak dostępu do pamięci */ }
      }
      hud.className = 'pop-hud result';
      hud.textContent = 'Wynik: ' + score + ' pkt' + (record ? ' · Nowy rekord!' : ' · Rekord: ' + best);
      streak = 0;
      score = 0;
      level = 1;
      playing = false;
      document.documentElement.classList.remove('game-lock');
      wrap.classList.remove('playing');
      clearTimeout(freezeT);
      wrap.classList.remove('freeze');
      speed();
      hideT = setTimeout(() => { hud.className = 'pop-hud'; }, 3000);
    };
    const registerMiss = (x, y) => {
      if (!playing) return;
      const hr = hero.getBoundingClientRect();
      const miss = document.createElement('span');
      miss.className = 'pop-miss';
      miss.textContent = '✕ Skucha!';
      miss.style.setProperty('left', (x - hr.left).toFixed(0) + 'px');
      miss.style.setProperty('top', (y - hr.top).toFixed(0) + 'px');
      hero.appendChild(miss);
      setTimeout(() => miss.remove(), 800);
      if (navigator.vibrate) navigator.vibrate([25, 30, 25]);
      endGame();
    };
    const isFree = (t) => !t.closest('.bubble, a, button, p, .plank, .hero-badge, .open-status');
    hero.addEventListener('pointerdown', (e) => {
      if (!playing || !isFree(e.target)) return;
      registerMiss(e.clientX, e.clientY);
    });
    // W trakcie gry ekran jest zablokowany: brak przewijania, więc dotyk w puste miejsce to zawsze pudło
    hero.addEventListener('touchmove', (e) => { if (playing) e.preventDefault(); }, { passive: false });
    window.addEventListener('wheel', (e) => { if (playing) e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (playing && [' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home'].includes(e.key)) e.preventDefault();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting && playing) endGame();
      }, { threshold: 0.1 }).observe(hero);
    }
    wrap.addEventListener('animationiteration', (e) => {
      if (e.target.classList && e.target.classList.contains('bubble')) e.target.classList.remove('popped');
    });
    wrap.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.bubble');
      if (!b || b.classList.contains('popped')) return;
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
      const kind = playing ? b.dataset.kind : '';
      if (!playing) {
        playing = true;
        document.documentElement.classList.add('game-lock');
        wrap.classList.add('playing');
      }
      if (kind === 'bomb') {
        plus.textContent = '💣 Bomba!';
        if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
        setTimeout(() => pop.remove(), 950);
        endGame();
        return;
      }
      const mult = 1 + Math.floor(streak / 5);
      let gain = (parseInt(b.dataset.pts, 10) || 1) * mult;
      if (kind === 'bonus') {
        gain = 50;
        wrap.classList.add('freeze');
        clearTimeout(freezeT);
        freezeT = setTimeout(() => wrap.classList.remove('freeze'), 3000);
        say('❄ Zamrożenie!');
      }
      const prevLevel = level;
      streak++;
      score += gain;
      level = 1 + Math.floor(score / 50);
      plus.textContent = '+' + gain;
      showHud(mult);
      if (level > prevLevel) say('Poziom ' + level + '!');
      else if (streak % 5 === 0) say(streak + ' z rzędu! ×' + (1 + Math.floor(streak / 5)));
      if (navigator.vibrate) navigator.vibrate(12);
      setTimeout(() => pop.remove(), 950);
    });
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
