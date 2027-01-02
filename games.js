/* Wybór gry: kafelki z animowanym podglądem, rekordem gracza i liderem rankingu każdej z gier */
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

  const ART_KUFLE = '<svg viewBox="0 0 100 100" focusable="false">'
    + '<circle class="gp-d gp-d1" cx="30" cy="6" r="4.2" fill="#ffd45e"/>'
    + '<circle class="gp-d gp-d2" cx="72" cy="6" r="3.4" fill="#ffd45e"/>'
    + '<circle class="gp-d gp-d3" cx="50" cy="6" r="3.8" fill="#ffe9a8"/>'
    + '<g transform="translate(50 88)"><g class="gp-mug">'
    + '<path d="M14 -20h7a7 7 0 0 1 7 7v7a7 7 0 0 1 -7 7h-7" fill="none" stroke="#f6e7c8" stroke-width="4" stroke-linecap="round"/>'
    + '<path d="M-15 -28h29v29a7 7 0 0 1 -7 7h-15a7 7 0 0 1 -7 -7z" fill="#f0b400"/>'
    + '<path d="M-9 -22v26" stroke="#fff6d6" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>'
    + '<circle cx="-8" cy="-31" r="7" fill="#fff6d6"/><circle cx="2" cy="-34" r="8" fill="#fff6d6"/><circle cx="11" cy="-30" r="6" fill="#fff6d6"/>'
    + '</g></g></svg>';

  const ART_CHLOP = '<svg viewBox="0 0 100 100" focusable="false">'
    + '<ellipse cx="50" cy="93" rx="22" ry="4" fill="#000" fill-opacity=".35"/>'
    + '<g class="gp-man">'
    + '<rect x="38" y="64" width="10" height="24" rx="4" fill="#3b4a6b"/><rect x="52" y="64" width="10" height="24" rx="4" fill="#3b4a6b"/>'
    + '<ellipse cx="41" cy="90" rx="8" ry="3.6" fill="#2a1810"/><ellipse cx="59" cy="90" rx="8" ry="3.6" fill="#2a1810"/>'
    + '<ellipse cx="50" cy="56" rx="21" ry="19" fill="#c9493a"/>'
    + '<ellipse cx="43" cy="53" rx="6" ry="9" fill="#fff" fill-opacity=".14"/>'
    + '<path d="M41 40l-2 20M59 40l2 20" stroke="#2a1810" stroke-width="2.4" stroke-linecap="round"/>'
    + '<path d="M30 46l-14 -12M70 46l14 -12" stroke="#a83a2c" stroke-width="7" stroke-linecap="round"/>'
    + '<circle cx="16" cy="34" r="4.6" fill="#f2c29b"/>'
    + '<g class="gp-m"><rect x="77" y="20" width="10" height="13" rx="1.5" fill="#f0b400"/><ellipse cx="82" cy="20" rx="6" ry="3" fill="#fff6d6"/></g>'
    + '<circle cx="84" cy="34" r="4.6" fill="#f2c29b"/>'
    + '<circle cx="50" cy="26" r="13" fill="#f2c29b"/>'
    + '<circle cx="43" cy="30" r="3" fill="#e0504a" fill-opacity=".4"/><circle cx="57" cy="30" r="3" fill="#e0504a" fill-opacity=".4"/>'
    + '<ellipse cx="44.5" cy="24" rx="2.6" ry="2" fill="#fff"/><ellipse cx="55.5" cy="24" rx="2.6" ry="2" fill="#fff"/>'
    + '<circle cx="45" cy="24.4" r="1.1" fill="#2a1810"/><circle cx="56" cy="24.4" r="1.1" fill="#2a1810"/>'
    + '<circle cx="50" cy="29" r="3.2" fill="#e0604f"/>'
    + '<path d="M44 33.5q6 -2.6 12 0" stroke="#5a3216" stroke-width="3" fill="none" stroke-linecap="round"/>'
    + '<path d="M36 19a14 9 0 0 1 28 0z" fill="#6b4226"/><rect x="36" y="17" width="28" height="3.6" rx="1.8" fill="#4a2c18"/>'
    + '</g></svg>';

  const ART_BUB = '<i class="gp-b gp-b1"></i><i class="gp-b gp-b2"></i><i class="gp-b gp-b3"></i><i class="gp-b gp-b4"></i><i class="gp-b gp-b5"></i><i class="gp-bomb"></i>';

  const GAMES = [
    { id: 'bubbles', cls: 'gp-bub', name: 'Bąbelki', desc: 'Zbijaj bąbelki, omijaj bomby', key: 'bpsBest', art: ART_BUB },
    { id: 'kufle', cls: 'gp-kuf', name: 'Łap kufle', desc: 'Łap spadające kufle i nie daj im się stłuc', key: 'bpsKufleBest', art: ART_KUFLE },
    { id: 'chlop', cls: 'gp-chl', name: 'Utrzymaj chłopa', desc: 'Podpieraj pijanego chłopa, żeby nie upadł', key: 'bpsChlopBest', art: ART_CHLOP }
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
    refs.me.textContent = mine > 0 ? nf.format(mine) : '—';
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
    box.append(title, el('p', 'gp-sub', 'Pobij rekord i zapisz się w rankingu'));
    const grid = el('div', 'gp-grid');
    box.appendChild(grid);
    const cancel = el('button', 'gp-cancel', 'Anuluj');
    cancel.type = 'button';
    cancel.addEventListener('click', hide);
    box.appendChild(cancel);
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
      const s1 = el('span', 'gp-stat', 'Twój rekord: ');
      s1.appendChild(me);
      const s2 = el('span', 'gp-stat', 'Lider: ');
      s2.appendChild(lead);
      stats.append(s1, s2);
      txt.append(el('strong', 'gp-name', g.name), el('span', 'gp-desc', g.desc), stats);
      b.append(art, txt, el('span', 'gp-go', 'Graj'));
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
