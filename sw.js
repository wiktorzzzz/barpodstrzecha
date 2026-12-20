const CACHE = 'bps-offline-v1';

// Zasoby z HTML i CSS są dopisywane do pamięci podczas instalacji, więc strona działa bez sieci
const collect = async (cache) => {
  const base = self.registration.scope;
  const page = await fetch(base, { cache: 'reload' });
  await cache.put(base, page.clone());
  const html = await page.text();
  const urls = new Set(['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.ico']);
  for (const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    const u = new URL(m[1], base);
    if (u.origin === location.origin && /\.(css|js|webp|jpg|png|svg|woff2|ico|webmanifest)$/.test(u.pathname)) urls.add(u.pathname.slice(1) + u.search);
  }
  const css = [...urls].find((u) => u.startsWith('style.css'));
  if (css) {
    const text = await (await fetch(css)).text();
    for (const m of text.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) {
      if (!m[1].startsWith('data:')) urls.add(new URL(m[1], base + css).pathname.slice(1));
    }
  }
  await Promise.all([...urls].map((u) => cache.add(u).catch(() => { /* brak pliku nie blokuje instalacji */ })));
};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(collect).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  // Strona: najpierw sieć (świeża treść), bez sieci kopia z pamięci
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(self.registration.scope, copy));
          return res;
        })
        .catch(() => caches.match(self.registration.scope))
    );
    return;
  }

  // Zasoby: z pamięci, a w tle odświeżane
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
