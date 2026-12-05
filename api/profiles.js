import { env } from './_lib.js';

const FIELDS = 'id,audience,name,role,area,areas,bio,linkedin_description,linkedin_url,contact_email,contact_social,contact_social_url,research_project,research_project_url,experience,message,external_url,external_label,photo_url,photo_alt,editions,include_future_editions,sort_order';
const allowed = new Set(['equipe', 'mentora', 'mentorada']);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Método não permitido.' }); }
  const audience = String(req.query?.audience || '');
  if (!allowed.has(audience)) return res.status(400).json({ error: 'Área inválida.' });
  const edition = String(req.query?.edition || '');
  if (edition && !/^20\d{2}$/.test(edition)) return res.status(400).json({ error: 'Edição inválida.' });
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
    const profiles = await r.json();
    const visible = edition
      ? profiles.filter(profile => (profile.editions || []).includes(edition) || (profile.include_future_editions && Number(edition) > 2026))
      : profiles;
    return res.status(200).json(visible);
  } catch {
    return res.status(200).json([]);
  }
}
