// Funções compartilhadas (arquivos com _ não viram endereço público)
import fs from 'node:fs';
import path from 'node:path';

export const ACCOUNTS = {
  mentora: 'pesquisaparaelasoficial+mentora@gmail.com',
  mentorada: 'pesquisaparaelasoficial+mentorada@gmail.com',
  admin: 'pesquisaparaelasoficial+admin@gmail.com'
};
export const env = () => ({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_PUBLISHABLE_KEY });
// Enquanto PROTECAO não for "on", os painéis ficam abertos (como antes). O admin sempre exige login.
export const protectionOn = () => process.env.PROTECAO === 'on';

export function cookies(req) {
  return Object.fromEntries(String(req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(c => c.length === 2));
}
export function setSession(res, s) {
  const base = 'Path=/; HttpOnly; Secure; SameSite=Lax';
  res.setHeader('Set-Cookie', s
    ? [`ppe_s=${s.access_token}; ${base}; Max-Age=3600`, `ppe_r=${s.refresh_token}; ${base}; Max-Age=604800`]
    : [`ppe_s=; ${base}; Max-Age=0`, `ppe_r=; ${base}; Max-Age=0`]);
}
export const roleOf = email => Object.keys(ACCOUNTS).find(r => ACCOUNTS[r] === String(email || '').toLowerCase()) || null;

export async function session(req, res) {
  const { url, key } = env();
  if (!url || !key) return null;
  const c = cookies(req);
  const check = async token => {
    const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(7000) });
    if (!r.ok) return null;
    const role = roleOf((await r.json()).email);
    return role ? { role, token } : null;
  };
  try {
    if (c.ppe_s) { const s = await check(c.ppe_s); if (s) return s; }
    if (c.ppe_r) {
      const r = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: c.ppe_r }), signal: AbortSignal.timeout(7000) });
      if (r.ok) { const t = await r.json(); setSession(res, t); return check(t.access_token); }
    }
  } catch { return null; }
  return null;
}
export async function allowed(req, res, area) {
  if (!protectionOn()) return true;
  const s = await session(req, res);
  return !!s && (s.role === 'admin' || s.role === area);
}
export function sameOrigin(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
}
export const readData = () => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'private', 'data.json'), 'utf8'));
