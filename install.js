(() => {
  const buttons = document.querySelectorAll('[data-install]');
  const hint = document.getElementById('installHint');
  if (!buttons.length) return;

  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const mobile = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (standalone || !mobile) return;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  const setVisible = (on) => buttons.forEach((b) => { b.hidden = !on; });
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferred = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    setVisible(true);
  });

  window.addEventListener('appinstalled', () => {
    deferred = null;
    setVisible(false);
    if (hint) hint.hidden = true;
  });

  const steps = isIOS
    ? 'iPhone: stuknij przycisk Udostępnij (kwadrat ze strzałką) w Safari, wybierz „Dodaj do ekranu początkowego”, a potem „Dodaj”.'
    : 'Android: otwórz stronę w Chrome, stuknij menu (trzy kropki) i wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”.';
  setVisible(true);

  buttons.forEach((b) => b.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice.catch(() => {});
      deferred = null;
      setVisible(false);
    } else if (hint) {
      hint.textContent = steps;
      hint.hidden = false;
      const toggle = document.getElementById('menuToggle');
      if (toggle && toggle.getAttribute('aria-expanded') === 'true') toggle.click();
      hint.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }));
})();
