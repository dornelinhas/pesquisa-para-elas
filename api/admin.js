// Edição dos dados dos painéis (semanas, agenda, links, formulários), propostas e envio de fotos
import { env, session, sameOrigin } from './_lib.js';
const TABLES = {
  semanas: { t: 'ppe_weeks', order: 'number', id: ['number'] },
  agenda: { t: 'ppe_events', order: 'event_date', id: ['id'] },
  geral: { t: 'ppe_settings', order: 'id', id: ['id'] },
  formularios: { t: 'ppe_form_links', order: 'number', id: ['number', 'audience'] },
  propostas: { t: 'ppe_interests', order: 'created_at.desc', id: ['id'], readOnly: true }
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origem não permitida.' });
  const s = await session(req, res);
  if (s?.role !== 'admin') return res.status(401).json({ error: 'Entre como admin.' });
  const { url, key } = env();
  const headers = { apikey: key, Authorization: `Bearer ${s.token}`, 'Content-Type': 'application/json' };
  const fail = () => res.status(502).json({ error: 'O banco recusou. Confira se o arquivo SQL do admin foi executado e se os campos estão corretos.' });

  if (req.method === 'POST' && req.query?.acao === 'foto') {
    const m = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.data || ''));
    if (!m || m[2].length > 4_000_000) return res.status(400).json({ error: 'Imagem inválida ou grande demais.' });
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${m[1]}`;
    const r = await fetch(`${url}/storage/v1/object/site/${name}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${s.token}`, 'Content-Type': `image/${m[1]}` }, body: Buffer.from(m[2], 'base64') });
    return r.ok ? res.status(201).json({ url: `${url}/storage/v1/object/public/site/${name}` }) : fail();
  }

  const cfg = TABLES[req.query?.tabela];
  if (!cfg) return res.status(404).json({ error: 'Tabela desconhecida.' });
  if (req.method === 'GET') {
    const r = await fetch(`${url}/rest/v1/${cfg.t}?select=*&order=${cfg.order}`, { headers });
    return r.ok ? res.status(200).json(await r.json()) : fail();
  }
  if (cfg.readOnly) return res.status(405).json({ error: 'Somente leitura.' });
  const row = req.body?.row;
  if (!row || cfg.id.some(k => row[k] === undefined || row[k] === '')) return res.status(400).json({ error: 'Faltam campos.' });
  const where = cfg.id.map(k => `${k}=eq.${encodeURIComponent(row[k])}`).join('&');
  let r;
  if (req.method === 'PUT') r = await fetch(`${url}/rest/v1/${cfg.t}?on_conflict=${cfg.id.join(',')}`, { method: 'POST', headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) });
  else if (req.method === 'DELETE' && ['agenda', 'formularios'].includes(req.query.tabela)) r = await fetch(`${url}/rest/v1/${cfg.t}?${where}`, { method: 'DELETE', headers });
  else return res.status(405).json({ error: 'Método não permitido.' });
  return r.ok ? res.status(200).json({ ok: true }) : fail();
}
