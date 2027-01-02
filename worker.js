const MAX_SCORE = Number.MAX_SAFE_INTEGER;
const TOP_N = 30;

const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f\u007f<>&"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);


const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });

// Lista najlepszych wyników: {s: wynik, n: nick}; migracja ze starych list liczb i klucza "best"
const gameOf = (g) => (g === 'kufle' ? 'kufle' : 'bubbles');
const topKey = (game) => (game === 'kufle' ? 'top:kufle' : 'top'); // osobny ranking i rekord dla kazdej gry
//ólny ranking i rekord dla wszystkich gier

const nickKey = (n) => n.toLocaleLowerCase('pl');

// Ksywy usunięte z rankingu (małymi literami): nie są pokazywane ani zapisywane
const HIDDEN = new Set(['stanek']);

// Jeden wpis na gracza (po ksywie, bez względu na wielkość liter): zostaje jego najwyższy wynik; wpisy bez ksywy zostają bez zmian
const uniqueBest = (list) => {
  const seen = new Set();
  return list
    .slice()
    .sort((a, b) => b.s - a.s)
    .filter((e) => {
      const k = nickKey(e.n);
      if (HIDDEN.has(k)) return false;
      if (!k) return true;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
};

const readTop = async (env, game) => {
  try {
    const top = JSON.parse(await env.RECORDS.get(topKey(game)));
    if (Array.isArray(top)) {
      return uniqueBest(top
        .map((e) => (Number.isInteger(e) ? { s: e, n: '' } : e))
        .filter((e) => e && Number.isInteger(e.s))
        .map((e) => ({ s: e.s, n: typeof e.n === 'string' ? e.n : '' })))
        .slice(0, TOP_N);
    }
  } catch (err) { /* brak listy */ }
  const best = game === 'bubbles' ? parseInt(await env.RECORDS.get('best'), 10) || 0 : 0;
  return best > 0 ? [{ s: best, n: '' }] : [];
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/record') return env.ASSETS.fetch(request);

    if (request.method === 'GET') {
      const game = gameOf(url.searchParams.get('game'));
      const top = await readTop(env, game);
      return json({ best: top[0] ? top[0].s : 0, top, mode: 'normal', game });
    }

    if (request.method === 'POST') {
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) return json({ error: 'forbidden' }, 403);
      let score, name, rawGame;
      try {
        ({ score, name, game: rawGame } = await request.json());
      } catch (err) {
        return json({ error: 'bad request' }, 400);
      }
      // Liczby ponad 2^53-1 tracą w JSON precyzję, więc takich wartości serwer nie przyjmuje
      if (!Number.isSafeInteger(score) || score < 1 || score > MAX_SCORE) return json({ error: 'bad score' }, 400);
      const nick = cleanName(name);
      const game = gameOf(rawGame);
      let top = await readTop(env, game);
      const hidden = HIDDEN.has(nickKey(nick));
      const record = !hidden && score > (top[0] ? top[0].s : 0);
      const own = nick ? top.find((e) => nickKey(e.n) === nickKey(nick)) : null;
      // Gracz z wpisem w rankingu wchodzi ponownie tylko z lepszym wynikiem i wtedy zastępuje stary wpis
      const qualifies = !hidden && (own ? score > own.s : top.length < TOP_N || score > top[top.length - 1].s);
      if (qualifies) {
        if (nick.length < 2) return json({ error: 'name required' }, 400);
        top = uniqueBest([...top, { s: score, n: nick }]).slice(0, TOP_N);
        await env.RECORDS.put(topKey(game), JSON.stringify(top));
        if (game === 'bubbles') await env.RECORDS.put('best', String(top[0].s));
      }
      return json({ best: top[0] ? top[0].s : 0, top, record, saved: qualifies, mode: 'normal', game });
    }

    return json({ error: 'method not allowed' }, 405);
  }
};