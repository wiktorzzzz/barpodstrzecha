const MAX_SCORE = Number.MAX_SAFE_INTEGER;
const TOP_N = 5;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });

// Lista najlepszych wyników (same liczby, bez danych osób); migracja ze starego klucza "best"
const readTop = async (env) => {
  try {
    const top = JSON.parse(await env.RECORDS.get('top'));
    if (Array.isArray(top)) return top.filter(Number.isInteger).slice(0, TOP_N);
  } catch (err) { /* brak listy */ }
  const best = parseInt(await env.RECORDS.get('best'), 10) || 0;
  return best > 0 ? [best] : [];
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/record') return env.ASSETS.fetch(request);

    if (request.method === 'GET') {
      const top = await readTop(env);
      return json({ best: top[0] || 0, top });
    }

    if (request.method === 'POST') {
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) return json({ error: 'forbidden' }, 403);
      let score;
      try {
        ({ score } = await request.json());
      } catch (err) {
        return json({ error: 'bad request' }, 400);
      }
      if (!Number.isInteger(score) || score < 1 || score > MAX_SCORE) return json({ error: 'bad score' }, 400);
      const top = await readTop(env);
      const record = score > (top[0] || 0);
      if (top.length < TOP_N || score > top[top.length - 1]) {
        top.push(score);
        top.sort((a, b) => b - a);
        top.length = Math.min(top.length, TOP_N);
        await env.RECORDS.put('top', JSON.stringify(top));
        await env.RECORDS.put('best', String(top[0]));
      }
      return json({ best: top[0] || 0, top, record });
    }

    return json({ error: 'method not allowed' }, 405);
  }
};