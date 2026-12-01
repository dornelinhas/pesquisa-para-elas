// Textos, fotos e cores editados no /admin
import { env, session, sameOrigin } from './_lib.js';
const SLUG = /^(index|pesquisa-2026|edicao-2024|edicao-2025|mural-2024|mural-2025|mural-2026|equipe|sobre|parceiros|eventos|header|footer|theme|conteudos|links)$/;
// Blocos estruturados (conteudos, links): só texto simples, com limites de tamanho
const deep = (v, d = 0) => {
  if (d > 4) return null;
  if (typeof v === 'string') return v.replace(/<[^>]*>/g, '').replace(/javascript:/gi, '').slice(0, 2000);
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (Array.isArray(v)) return v.slice(0, 200).map(x => deep(x, d + 1));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).slice(0, 50).map(([k, x]) => [String(k).slice(0, 40), deep(x, d + 1)]));
  return null;
};
const clean = h => String(h).replace(/<(script|iframe|object|embed|meta|link|base)\b[\s\S]*?(<\/\1>|>)/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/javascript:/gi, '');

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const { url, key } = env();
  if (!url || !key) return req.method === 'GET' ? res.status(200).json({}) : res.status(503).json({ error: 'Banco não configurado.' });
  if (req.method === 'GET') {
    const slugs = String(req.query?.slugs || '').split(',').filter(s => SLUG.test(s));
    if (!slugs.length) return res.status(200).json({});
    try {
      const r = await fetch(`${url}/rest/v1/ppe_site?select=slug,content&slug=in.(${slugs.join(',')})`, { headers: { apikey: key }, signal: AbortSignal.timeout(5000) });
      if (!r.ok) return res.status(200).json({});
      const pages = Object.fromEntries((await r.json()).map(x => [x.slug, x.content]));
      if (slugs.includes('conteudos')) {
        try {
          const er = await fetch(`${url}/rest/v1/ppe_events?select=id,event_date,content&visible=eq.true&order=event_date.asc`, { headers: { apikey: key }, signal: AbortSignal.timeout(5000) });
          if (er.ok) pages.public_events = (await er.json()).filter(x => x.content?.audience === 'publico').map(x => ({
            id: x.id, title: x.content?.title || 'Encontro', date: x.event_date || x.content?.date || '', time: x.content?.time || '',
            text: x.content?.description || x.content?.theme || '', url: x.content?.meeting_url || '', kind: x.content?.kind || 'Evento aberto',
            color: ['amarelo', 'lavanda', 'menta', 'rosa', 'branco'].includes(x.content?.card_color) ? x.content.card_color : ''
          }));
        } catch { pages.public_events = []; }
      }
      return res.status(200).json(pages);
    } catch { return res.status(200).json({}); }
  }
  if (!['PUT', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Método não permitido.' });
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origem não permitida.' });
  const s = await session(req, res);
  if (s?.role !== 'admin') return res.status(401).json({ error: 'Entre como admin.' });
  const slug = String(req.body?.slug || '');
  if (!SLUG.test(slug)) return res.status(400).json({ error: 'Página inválida.' });
  const headers = { apikey: key, Authorization: `Bearer ${s.token}`, 'Content-Type': 'application/json' };
  const readBack = async () => {
    const check = await fetch(`${url}/rest/v1/ppe_site?select=slug,content&slug=eq.${encodeURIComponent(slug)}`, {
      headers, signal: AbortSignal.timeout(7000)
    });
    if (!check.ok) return null;
    try { return await check.json(); } catch { return null; }
  };
  const same = (expected, actual) => {
    if (expected === actual) return true;
    if (expected === null || actual === null || typeof expected !== typeof actual) return false;
    if (Array.isArray(expected)) return Array.isArray(actual) && expected.length === actual.length && expected.every((v, i) => same(v, actual[i]));
    if (typeof expected === 'object') return !Array.isArray(actual) && Object.keys(expected).every(k => same(expected[k], actual[k]));
    return false;
  };
  if (req.method === 'DELETE') {
    const r = await fetch(`${url}/rest/v1/ppe_site?slug=eq.${encodeURIComponent(slug)}`, { method: 'DELETE', headers, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return res.status(502).json({ error: 'O Supabase recusou a restauração desta página.' });
    const remaining = await readBack();
    if (!Array.isArray(remaining) || remaining.length !== 0) return res.status(502).json({ error: 'A restauração não foi confirmada na releitura do Supabase.' });
    return res.status(200).json({ ok: true });
  }
  const c = req.body.content || {};
  const content = ['conteudos', 'links'].includes(slug) ? deep(c) : slug === 'theme'
    ? Object.fromEntries(Object.entries(c).filter(([k, v]) => /^[a-z-]+$/.test(k) && /^#[0-9a-f]{6}$/i.test(v)))
    : { html: clean(c.html || '') };
  const row = { slug, content, updated_at: new Date().toISOString() };
  const r = await fetch(`${url}/rest/v1/ppe_site?on_conflict=slug`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(row),
    signal: AbortSignal.timeout(10000)
  });
  if (!r.ok) {
    let detail = '';
    try { const body = await r.json(); detail = body?.message || body?.details || ''; } catch {}
    return res.status(502).json({ error: detail ? `O Supabase recusou a alteração: ${detail}` : 'O Supabase recusou a alteração. Confira o acesso do admin e tente novamente.' });
  }
  let returned;
  try { returned = await r.json(); } catch { returned = null; }
  if (!Array.isArray(returned) || returned.length !== 1 || returned[0].slug !== slug || !same(content, returned[0].content)) {
    return res.status(502).json({ error: 'O Supabase não confirmou a gravação desta página. Ela não foi sinalizada como salva.' });
  }
  const saved = await readBack();
  if (!Array.isArray(saved) || saved.length !== 1 || saved[0].slug !== slug || !same(content, saved[0].content)) {
    return res.status(502).json({ error: 'A alteração não foi confirmada na releitura do Supabase. Recarregue e tente novamente.' });
  }
  return res.status(200).json({ ok: true, row: saved[0] });
}
