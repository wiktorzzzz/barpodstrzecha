(() => {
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
    const wrap = document.createElement('div');
    wrap.className = 'bubbles';
    wrap.setAttribute('aria-hidden', 'true');
    const count = window.innerWidth < 640 ? 10 : window.innerWidth > 1400 ? 28 : 18;
    for (let i = 0; i < count; i++) {
      const b = document.createElement('span');
      b.className = 'bubble';
      const s = 8 + Math.random() * 26;
      b.style.setProperty('--x', (Math.random() * 100).toFixed(1) + '%');
      b.style.setProperty('--s', s.toFixed(0) + 'px');
      b.style.setProperty('--d', (9 + Math.random() * 9).toFixed(1) + 's');
      b.style.setProperty('--delay', (-Math.random() * 14).toFixed(1) + 's');
      b.style.setProperty('--sway', ((Math.random() - 0.5) * 60).toFixed(0) + 'px');
      wrap.appendChild(b);
    }
    hero.insertBefore(wrap, hero.firstChild);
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
