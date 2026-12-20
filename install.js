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

  if (isIOS) setVisible(true);

  buttons.forEach((b) => b.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice.catch(() => {});
      deferred = null;
      setVisible(false);
    } else if (hint) {
      hint.hidden = !hint.hidden;
    }
  }));
})();
