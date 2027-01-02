/* Wybór gry: plakaty z grafiką z gier, rekordem gracza i liderem rankingu każdej z gier */
(() => {
  'use strict';
  const html = document.documentElement;
  const LS = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const nf = new Intl.NumberFormat('pl-PL');
  const el = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };

  const layers = (...names) => names.map((n) => '<i class="' + n + '"></i>').join('');
  const ART_BUB = layers('gp-b gp-b1', 'gp-b gp-b2', 'gp-b gp-b3', 'gp-b gp-b4', 'gp-fig gp-bigb', 'gp-fig gp-bomb');
  const ART_KUFLE = layers('gp-d gp-d1', 'gp-d gp-d2', 'gp-d gp-d3', 'gp-fig gp-mug');
  const ART_CHLOP = layers('gp-fig gp-man');

  const GAMES = [
    { id: 'bubbles', cls: 'gp-bub', name: 'Bąbelki', desc: 'Zbijaj bąbelki, omijaj bomby.', key: 'bpsBest', art: ART_BUB },
    { id: 'kufle', cls: 'gp-kuf', name: 'Łap kufle', desc: 'Łap spadające piwo, zanim się stłucze.', key: 'bpsKufleBest', art: ART_KUFLE },
    { id: 'chlop', cls: 'gp-chl', name: 'Utrzymaj chłopa', desc: 'Wraca z baru. Nie daj mu upaść.', key: 'bpsChlopBest', art: ART_CHLOP }
  ];

  let pickEl = null;
  let box = null;
  let tiles = [];
  const cache = {};
  const CACHE_MS = 30000;

  const leader = (id) => {
    const c = cache[id];
    if (c && Date.now() - c.at < CACHE_MS) return Promise.resolve(c.top);
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctl) ctl.abort(); }, 3500);
    return fetch('/api/record?game=' + id, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const e = Array.isArray(d.top) ? d.top[0] : null;
        const top = e && Number.isInteger(e.s) && e.s > 0 ? { s: e.s, n: typeof e.n === 'string' ? e.n : '' } : null;
        cache[id] = { at: Date.now(), top };
        return top;
      })
      .catch(() => undefined)
      .then((v) => { clearTimeout(timer); return v; });
  };

  const paintStats = (g, refs) => {
    const mine = parseInt(LS(g.key), 10) || 0;
    refs.me.textContent = mine > 0 ? nf.format(mine) : 'brak';
    if (!cache[g.id] || Date.now() - cache[g.id].at >= CACHE_MS) refs.lead.textContent = '…';
    leader(g.id).then((top) => {
      if (top === undefined) refs.lead.textContent = '—';
      else if (top === null) refs.lead.textContent = 'brak wyników';
      else refs.lead.textContent = (top.n ? top.n + ' · ' : '') + nf.format(top.s);
    });
  };

  const hide = () => {
    if (!pickEl || pickEl.hidden) return;
    pickEl.hidden = true;
    html.classList.remove('rank-open');
  };

  const build = () => {
    pickEl = el('div', 'pop-pause pop-rank gp-pick');
    pickEl.hidden = true;
    pickEl.setAttribute('role', 'dialog');
    pickEl.setAttribute('aria-modal', 'true');
    pickEl.setAttribute('aria-labelledby', 'gp-title');
    box = el('div', 'gp-box');
    const title = el('h2', 'gp-title', 'Wybierz grę');
    title.id = 'gp-title';
    const cancel = el('button', 'gp-cancel');
    cancel.type = 'button';
    cancel.setAttribute('aria-label', 'Zamknij');
    cancel.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
    cancel.addEventListener('click', hide);
    const head = el('div', 'gp-head');
    head.append(title, cancel);
    box.appendChild(head);
    const grid = el('div', 'gp-grid');
    box.appendChild(grid);
    pickEl.appendChild(box);
    document.body.appendChild(pickEl);
    pickEl.addEventListener('click', (e) => { if (e.target === pickEl) hide(); });
    document.addEventListener('keydown', (e) => {
      if (pickEl.hidden) return;
      if (e.key === 'Escape') { hide(); return; }
      const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      const i = tiles.indexOf(document.activeElement);
      if (dir && i >= 0) {
        e.preventDefault();
        tiles[(i + dir + tiles.length) % tiles.length].focus();
      }
    });
  };

  const choose = (onBubbles) => {
    if (!pickEl) build();
    const grid = box.querySelector('.gp-grid');
    grid.textContent = '';
    tiles = [];
    GAMES.forEach((g, i) => {
      const b = el('button', 'gp-tile ' + g.cls + ' gp-t' + (i + 1));
      b.type = 'button';
      const art = el('span', 'gp-art');
      art.setAttribute('aria-hidden', 'true');
      art.innerHTML = g.art;
      const txt = el('span', 'gp-txt');
      const me = el('b', '', '—');
      const lead = el('b', '', '…');
      const stats = el('span', 'gp-stats');
      const s1 = el('span', 'gp-stat', 'Twój rekord ');
      s1.appendChild(me);
      const s2 = el('span', 'gp-stat', 'Lider ');
      s2.appendChild(lead);
      stats.append(s1, s2);
      txt.append(el('strong', 'gp-name', g.name), el('span', 'gp-desc', g.desc), stats, el('span', 'gp-go', 'Graj'));
      b.append(art, txt);
      b.addEventListener('click', () => {
        hide();
        if (g.id === 'bubbles') onBubbles();
        else if (g.id === 'kufle' && window.bpsKufle) window.bpsKufle.open();
        else if (g.id === 'chlop' && window.bpsChlop) window.bpsChlop.open();
      });
      grid.appendChild(b);
      tiles.push(b);
      paintStats(g, { me, lead });
    });
    pickEl.hidden = false;
    html.classList.add('rank-open');
    box.scrollTop = 0;
    tiles[0].focus();
  };

  window.bpsGames = { choose };
})();
