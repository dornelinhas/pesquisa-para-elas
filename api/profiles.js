import { env } from './_lib.js';

const FIELDS = 'id,audience,name,role,area,areas,bio,photo_url,photo_alt,sort_order';
const allowed = new Set(['equipe', 'mentora', 'mentorada']);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Método não permitido.' }); }
  const audience = String(req.query?.audience || '');
  if (!allowed.has(audience)) return res.status(400).json({ error: 'Área inválida.' });
  const { url, key } = env();
  if (!url || !key) return res.status(200).json([]);
  try {
    const q = new URLSearchParams({
      select: FIELDS,
      audience: `eq.${audience}`,
      public_authorized: 'eq.true',
      visible: 'eq.true',
      order: 'sort_order.asc,name.asc'
    });
    const r = await fetch(`${url}/rest/v1/ppe_profiles?${q}`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(7000)
    });
    if (!r.ok) return res.status(200).json([]);
    return res.status(200).json(await r.json());
  } catch {
    return res.status(200).json([]);
  }
}
