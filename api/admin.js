// Edição dos dados dos painéis (semanas, agenda, links, formulários), propostas e envio de fotos
import { env, session, sameOrigin } from './_lib.js';
const TABLES = {
  semanas: { t: 'ppe_weeks', order: 'number', id: ['number'] },
  agenda: { t: 'ppe_events', order: 'event_date', id: ['id'] },
  geral: { t: 'ppe_settings', order: 'id', id: ['id'] },
  formularios: { t: 'ppe_form_links', order: 'number', id: ['number', 'audience'] },
  pessoas: { t: 'ppe_profiles', order: 'audience.asc,sort_order.asc,name.asc', id: ['id'] },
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
  let row = req.body?.row;
  if (!row || cfg.id.some(k => row[k] === undefined || row[k] === '')) return res.status(400).json({ error: 'Faltam campos.' });
  if (cfg.t === 'ppe_form_links') {
    if (!Number.isInteger(Number(row.number)) || Number(row.number) < 1 || Number(row.number) > 6 || !['mentora', 'mentorada'].includes(row.audience)) return res.status(400).json({ error: 'Confira o número e o público do formulário.' });
    const formUrl = String(row.url || '').trim();
    if (row.published === true && !formUrl) return res.status(400).json({ error: 'Informe o link antes de publicar o formulário.' });
    if (formUrl && !/^https:\/\/(forms\.gle|docs\.google\.com\/forms\.d)\//.test(formUrl)) return res.status(400).json({ error: 'Use um link oficial do Google Forms.' });
    const releaseDate = row.release_date == null || row.release_date === '' ? null : String(row.release_date);
    if (releaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) return res.status(400).json({ error: 'Informe a data prevista no formato AAAA-MM-DD.' });
    row = { number: Number(row.number), audience: row.audience, release_date: releaseDate, url: formUrl || null, published: row.published === true };
  }
  if (cfg.t === 'ppe_profiles') {
    if (!['equipe','mentora','mentorada'].includes(row.audience) || typeof row.name !== 'string' || row.name.trim().length < 2 || row.name.trim().length > 120) return res.status(400).json({ error: 'Informe a categoria e o nome do perfil.' });
    if (typeof row.public_authorized !== 'boolean' || typeof row.visible !== 'boolean' || (row.visible && !row.public_authorized)) return res.status(400).json({ error: 'Registre a autorização antes de mostrar o perfil.' });
    if (row.photo_url && !String(row.photo_url).toLowerCase().startsWith('https://')) return res.status(400).json({ error: 'A foto deve usar um endereço seguro https://.' });
    if (row.photo_url && !String(row.photo_alt || '').trim()) return res.status(400).json({ error: 'Descreva a foto para acessibilidade.' });
    if (String(row.bio || '').length > 2000 || String(row.photo_alt || '').length > 240) return res.status(400).json({ error: 'Um dos campos ultrapassou o limite de caracteres.' });
    row = {
      id: row.id, audience: row.audience, name: row.name.trim(),
      role: String(row.role || '').trim() || null, area: String(row.area || '').trim() || null,
      areas: Array.isArray(row.areas) ? row.areas.map(x => String(x).trim()).filter(Boolean).slice(0,20) : [],
      bio: String(row.bio || '').trim() || null, photo_url: String(row.photo_url || '').trim() || null,
      photo_alt: String(row.photo_alt || '').trim() || null, public_authorized: row.public_authorized,
      visible: row.visible, sort_order: Math.max(0, Math.min(10000, Number(row.sort_order) || 0))
    };
  }
  if (cfg.t === 'ppe_events') {
    if (!row.content || typeof row.content !== 'object' || Array.isArray(row.content)) return res.status(400).json({ error: 'Confira os dados do evento.' });
    const content = { ...row.content };
    const audience = content.audience || 'todas';
    if (!['publico', 'todas', 'mentora', 'mentorada'].includes(audience)) return res.status(400).json({ error: 'Escolha onde o evento será divulgado.' });
    content.audience = audience;
    const validCardColors = ['amarelo', 'lavanda', 'menta', 'rosa', 'branco'];
    if (content.card_color && !validCardColors.includes(content.card_color)) return res.status(400).json({ error: 'Escolha uma cor disponível para o card.' });
    const eventDate = row.event_date == null || row.event_date === '' ? null : String(row.event_date);
    if (eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return res.status(400).json({ error: 'Informe a data do evento no formato AAAA-MM-DD.' });
    const meetingUrl = String(content.meeting_url || '').trim();
    if (meetingUrl && !/^https:\/\//i.test(meetingUrl)) return res.status(400).json({ error: 'O link do encontro precisa começar com https://.' });
    row = { id: row.id, event_date: eventDate, content, visible: row.visible !== false };
  }
  const where = cfg.id.map(k => `${k}=eq.${encodeURIComponent(row[k])}`).join('&');
  let r;
  if (req.method === 'PUT') r = await fetch(`${url}/rest/v1/${cfg.t}?on_conflict=${cfg.id.join(',')}`, { method: 'POST', headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) });
  else if (req.method === 'DELETE' && ['agenda', 'formularios', 'pessoas'].includes(req.query.tabela)) r = await fetch(`${url}/rest/v1/${cfg.t}?${where}`, { method: 'DELETE', headers });
  else return res.status(405).json({ error: 'Método não permitido.' });
  return r.ok ? res.status(200).json({ ok: true }) : fail();
}
