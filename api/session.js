import { env, ACCOUNTS, roleOf, session, setSession, sameOrigin, cookies } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    if (req.query?.sair) { setSession(res, null); res.setHeader('Location', '/entrar.html'); return res.status(302).end(); }
    const s = await session(req, res);
    return res.status(200).json({ role: s?.role || null });
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Método não permitido.' }); }
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origem não permitida.' });
  const { url, key } = env();
  if (!url || !key) return res.status(503).json({ error: 'O login ainda não está configurado.' });
  const user = String(req.body?.usuario || '').trim().toLowerCase();
  const password = String(req.body?.senha || '');
  const email = ACCOUNTS[user] || (roleOf(user) ? user : null);
  if (!email || !password) return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
  try {
    const r = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
    setSession(res, await r.json());
    return res.status(200).json({ role: roleOf(email) });
  } catch { return res.status(503).json({ error: 'Não foi possível entrar agora. Tente novamente.' }); }
}
