(() => {
  const el = document.getElementById('preloaderText');
  if (!el) return;
  const texts = ['Nalewa się', 'Piecze się', 'Smaży się'];
  el.textContent = texts[Math.floor(Math.random() * texts.length)];
})();
