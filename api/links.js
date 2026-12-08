// Verificação de links (somente admin). Testa os endereços em lotes pequenos, para caber no tempo da função.
import { session } from './_lib.js';

export function coletar({ weeks = [], forms = [], events = [], settings = null } = {}) {
  const out = [];
  const add = (url, onde) => { if (typeof url === 'string' && /^https:\/\/\S+$/.test(url.trim())) out.push({ url: url.trim(), onde }); };
  for (const w of weeks) {
    const c = w.content || {};
    (c.files || []).forEach(f => add(f.url, `Semana ${w.number}: anexo “${f.label || ''}”`));
    add(c.classroom_url, `Semana ${w.number}: Classroom`);
    add(c.materials_url, `Semana ${w.number}: materiais`);
  }
  for (const f of forms) add(f.url, `Formulário ${f.number} (${f.audience})`);
  for (const e of events) { const c = e.content || {}; add(c.meeting_url, `Encontro: ${c.title || ''}`); add(c.recording_url, `Gravação: ${c.title || ''}`); }
  const s = settings || {};
  add(s.classroom_url, 'Links gerais: Classroom'); add(s.calendar_url, 'Links gerais: calendário'); add(s.contact_url, 'Links gerais: contato');
  const vistos = new Set();
  return out.filter(i => (vistos.has(i.url) ? false : (vistos.add(i.url), true)));
}

async function verificar(i) {
  const tentar = async m => (await fetch(i.url, { method: m, redirect: 'follow', signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'PesquisaParaElas-verificador' } })).status;
  try {
    let st = await tentar('HEAD');
    if ([403, 405, 501].includes(st)) st = await tentar('GET');
    return { ...i, ok: st < 400, status: st };
  } catch { return { ...i, ok: false, status: 'sem resposta' }; }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Método não permitido.' }); }
  const s = await session(req, res);
  if (!s || s.role !== 'admin') return res.status(401).json({ error: 'Acesso restrito ao admin.' });
  const { url, key } = env();
  if (!url || !key) return res.status(503).json({ error: 'Banco não configurado.' });
  const headers = { apikey: key, Authorization: `Bearer ${s.token}` };
  const get = p => fetch(`${url}/rest/v1/${p}`, { headers, signal: AbortSignal.timeout(7000) }).then(r => { if (!r.ok) throw new Error('leitura'); return r.json(); });
  try {
    const [weeks, forms, events, settings] = await Promise.all(['ppe_weeks?select=number,content', 'ppe_form_links?select=number,audience,url', 'ppe_events?select=id,content', 'ppe_settings?select=content&id=eq.program'].map(get));
    const lista = coletar({ weeks, forms, events, settings: settings[0]?.content });
    const pagina = Math.max(0, Number(req.query?.pagina) || 0);
    const TAM = 8;
    const itens = await Promise.all(lista.slice(pagina * TAM, pagina * TAM + TAM).map(verificar));
    return res.status(200).json({ total: lista.length, pagina, itens });
  } catch { return res.status(503).json({ error: 'Não foi possível verificar agora. Tente de novo.' }); }
}
