const MAX_SCORE = 100000;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/record') return env.ASSETS.fetch(request);

    if (request.method === 'GET') {
      const best = parseInt(await env.RECORDS.get('best'), 10) || 0;
      return json({ best });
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
      if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return json({ error: 'bad score' }, 400);
      const best = parseInt(await env.RECORDS.get('best'), 10) || 0;
      if (score > best) {
        await env.RECORDS.put('best', String(score));
        return json({ best: score, record: true });
      }
      return json({ best, record: false });
    }

    return json({ error: 'method not allowed' }, 405);
  }
};