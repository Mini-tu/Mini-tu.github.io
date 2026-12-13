// Посредник для КНОПКИ: хранит ключ OpenAI на сервере, а приложению отдаёт только доступ по коду.
// Настройки (Settings → Variables and Secrets) в Cloudflare:
//   OPENAI_KEY   — ключ OpenAI (Secret)
//   ACCESS_CODES — коды доступа через запятую, например: mama-7Kq2x,ya-9Fw3z (Secret)
//   ALLOWED_ORIGIN — https://mini-tu.github.io (по желанию, это значение по умолчанию)
export default {
  async fetch(req, env) {
    const allowed = env.ALLOWED_ORIGIN || 'https://mini-tu.github.io';
    const cors = {
      'Access-Control-Allow-Origin': allowed,
      'Access-Control-Allow-Headers': 'X-Code, Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Vary': 'Origin',
    };
    const out = (msg, status) => new Response(JSON.stringify({ error: { message: msg } }), {
      status, headers: { ...cors, 'Content-Type': 'application/json' },
    });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return out('method', 405);
    if ((req.headers.get('Origin') || '') !== allowed) return out('origin', 403);
    const codes = (env.ACCESS_CODES || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!codes.includes(req.headers.get('X-Code') || '')) return out('bad code', 401);
    const path = new URL(req.url).pathname;
    if (path !== '/v1/audio/transcriptions' && path !== '/v1/chat/completions') return out('not found', 404);
    if (Number(req.headers.get('Content-Length') || 0) > 12 * 1024 * 1024) return out('too large', 413);
    const up = await fetch('https://api.openai.com' + path, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.OPENAI_KEY, 'Content-Type': req.headers.get('Content-Type') || 'application/json' },
      body: req.body,
    });
    return new Response(up.body, { status: up.status, headers: { ...cors, 'Content-Type': up.headers.get('Content-Type') || 'application/json' } });
  },
};
