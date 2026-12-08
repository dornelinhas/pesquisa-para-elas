// Edição dos dados dos painéis (semanas, agenda, links, formulários), propostas e envio de fotos
import { env, session, sameOrigin } from './_lib.js';
const TABLES = {
  semanas: { t: 'ppe_weeks', order: 'number', id: ['number'] },
  agenda: { t: 'ppe_events', order: 'event_date', id: ['id'] },
  geral: { t: 'ppe_settings', order: 'id', id: ['id'] },
  formularios: { t: 'ppe_form_links', order: 'number', id: ['number', 'audience'] },
  pessoas: { t: 'ppe_profiles', order: 'audience.asc,sort_order.asc,name.asc', id: ['id'] },
  propostas: { t: 'ppe_interests', order: 'created_at.desc', id: ['id'], readOnly: true },
  historico: { t: 'ppe_historico', order: 'feito_em.desc', id: ['id'], readOnly: true },
  visitas: { t: 'ppe_visitas', order: 'dia.desc', id: ['dia', 'pagina'], readOnly: true },
  acompanhamento: { t: 'ppe_acompanhamento', order: 'ultimo_contato.asc', id: ['id'] },
  duvidas: { t: 'ppe_duvidas', order: 'created_at.desc', id: ['id'] },
  avaliacoes: { t: 'ppe_avaliacoes', order: 'created_at.desc', id: ['id'], readOnly: true }
};

// Registro das alterações feitas no admin. Falha ao registrar não desfaz a alteração já confirmada.
async function registrar(headers, url, tabela, acao, row) {
  const resumo = String(row?.content?.title || row?.content?.name || row?.content?.program || row?.id || row?.number || tabela).slice(0, 200);
  const chave = JSON.stringify(row?.id ?? row?.number ?? row?.audience ?? '').slice(0, 200);
  try {
    await fetch(`${url}/rest/v1/ppe_historico`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ tabela, acao, chave, resumo }),
      signal: AbortSignal.timeout(5000)
    });
  } catch { /* o histórico é auxiliar */ }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origem não permitida.' });
  const s = await session(req, res);
  if (s?.role !== 'admin') return res.status(401).json({ error: 'Entre como admin.' });
  const { url, key } = env();
  const headers = { apikey: key, Authorization: `Bearer ${s.token}`, 'Content-Type': 'application/json' };
  const fail = async (response = null) => {
    let detail = '';
    try { const body = await response?.json(); detail = body?.message || body?.details || body?.hint || ''; } catch {}
    return res.status(502).json({ error: detail ? `O banco recusou: ${detail}` : 'O banco recusou a alteração. Revise os campos e tente novamente.' });
  };

  // Backup completo: baixa todas as tabelas de conteúdo em um arquivo JSON
  if (req.method === 'GET' && req.query?.tabela === 'exportar') {
    const tabelas = ['ppe_weeks', 'ppe_events', 'ppe_settings', 'ppe_form_links', 'ppe_profiles', 'ppe_site', 'ppe_interests', 'ppe_historico'];
    const resultados = await Promise.allSettled(tabelas.map(async t => {
      const r = await fetch(`${url}/rest/v1/${t}?select=*`, { headers, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw Error(t);
      return r.json();
    }));
    const dados = {}, faltou = [];
    resultados.forEach((x, i) => { if (x.status === 'fulfilled') dados[tabelas[i]] = x.value; else faltou.push(tabelas[i]); });
    res.setHeader('Content-Disposition', `attachment; filename="backup-pesquisa-para-elas-${new Date().toISOString().slice(0, 10)}.json"`);
    return res.status(200).json({ gerado_em: new Date().toISOString(), tabelas_nao_lidas: faltou, ...dados });
  }

  if (req.method === 'POST' && req.query?.acao === 'foto') {
    const m = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.data || ''));
    if (!m || m[2].length > 3_600_000) return res.status(400).json({ error: 'Imagem inválida ou grande demais. Escolha uma foto menor e tente novamente.' });
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${m[1]}`;
    let r;
    try {
      r = await fetch(`${url}/storage/v1/object/site/${name}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${s.token}`, 'Content-Type': `image/${m[1]}`, 'Cache-Control': '3600' }, body: Buffer.from(m[2], 'base64'), signal: AbortSignal.timeout(15000) });
    } catch {
      return res.status(502).json({ error: 'Não foi possível conectar ao armazenamento da foto. Verifique a internet e tente novamente.' });
    }
    return r.ok ? res.status(201).json({ url: `${url}/storage/v1/object/public/site/${name}` }) : fail(r);
  }

  const cfg = TABLES[req.query?.tabela];
  if (!cfg) return res.status(404).json({ error: 'Tabela desconhecida.' });
  if (req.method === 'GET') {
    const r = await fetch(`${url}/rest/v1/${cfg.t}?select=*&order=${cfg.order}`, { headers });
    return r.ok ? res.status(200).json(await r.json()) : fail(r);
  }
  if (cfg.readOnly) return res.status(405).json({ error: 'Somente leitura.' });
  let row = req.body?.row;
  if (!row || cfg.id.some(k => row[k] === undefined || row[k] === '')) return res.status(400).json({ error: 'Faltam campos.' });
  if (cfg.t === 'ppe_form_links') {
    if (!Number.isInteger(Number(row.number)) || Number(row.number) < 1 || Number(row.number) > 6 || !['mentora', 'mentorada'].includes(row.audience)) return res.status(400).json({ error: 'Confira o número e o público do formulário.' });
    const formUrl = String(row.url || '').trim();
    if (row.published === true && !formUrl) return res.status(400).json({ error: 'Inclua o link do Google Forms antes de ativar a publicação programada.' });
    if (formUrl && !/^https:\/\/(forms\.gle|docs\.google\.com\/forms\.d)\//.test(formUrl)) return res.status(400).json({ error: 'Use um link oficial do Google Forms.' });
    const releaseDate = row.release_date == null || row.release_date === '' ? null : String(row.release_date);
    const closeDate = row.close_date == null || row.close_date === '' ? null : String(row.close_date);
    if (releaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) return res.status(400).json({ error: 'Informe a data de liberação no formato AAAA-MM-DD.' });
    if (closeDate && !/^\d{4}-\d{2}-\d{2}$/.test(closeDate)) return res.status(400).json({ error: 'Informe a data de encerramento no formato AAAA-MM-DD.' });
    if (releaseDate && closeDate && closeDate < releaseDate) return res.status(400).json({ error: 'A data de encerramento precisa ser igual ou posterior à data de liberação.' });
    row = { number: Number(row.number), audience: row.audience, release_date: releaseDate, close_date: closeDate, url: formUrl || null, published: row.published === true };
  }
  if (cfg.t === 'ppe_profiles') {
    if (!['equipe','mentora','mentorada'].includes(row.audience) || typeof row.name !== 'string' || row.name.trim().length < 2 || row.name.trim().length > 120) return res.status(400).json({ error: 'Informe a categoria e o nome do perfil.' });
    if (typeof row.public_authorized !== 'boolean' || typeof row.visible !== 'boolean' || (row.visible && !row.public_authorized)) return res.status(400).json({ error: 'Registre a autorização antes de mostrar o perfil.' });
    if (row.photo_url && !String(row.photo_url).toLowerCase().startsWith('https://')) return res.status(400).json({ error: 'A foto deve usar um endereço seguro https://.' });
    if (row.photo_url && !String(row.photo_alt || '').trim()) return res.status(400).json({ error: 'Descreva a foto para acessibilidade.' });
    const limits = { full_name: 160, bio: 2000, linkedin_description: 1000, contact_social: 160, research_project: 2000, experience: 2000, message: 1500, external_label: 120, photo_alt: 240 };
    if (Object.entries(limits).some(([key, limit]) => String(row[key] || '').length > limit)) return res.status(400).json({ error: 'Um dos campos ultrapassou o limite de caracteres.' });
    const urls = ['linkedin_url', 'contact_social_url', 'research_project_url', 'external_url'];
    if (urls.some(key => row[key] && !/^https:\/\//i.test(String(row[key]).trim()))) return res.status(400).json({ error: 'Os links do perfil precisam começar com https://.' });
    if (row.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(row.contact_email).trim())) return res.status(400).json({ error: 'Confira o e-mail de contato.' });
    row = {
      id: row.id, audience: row.audience, name: row.name.trim(),
      full_name: String(row.full_name || '').trim() || null,
      role: String(row.role || '').trim() || null, area: String(row.area || '').trim() || null,
      areas: Array.isArray(row.areas) ? row.areas.map(x => String(x).trim()).filter(Boolean).slice(0,20) : [],
      editions: Array.isArray(row.editions) ? [...new Set(row.editions.map(x => String(x).trim()).filter(x => /^20\d{2}$/.test(x)))].slice(0,20) : [],
      include_future_editions: row.include_future_editions === true,
      bio: String(row.bio || '').trim() || null, photo_url: String(row.photo_url || '').trim() || null,
      linkedin_description: String(row.linkedin_description || '').trim() || null,
      linkedin_url: String(row.linkedin_url || '').trim() || null,
      contact_email: String(row.contact_email || '').trim() || null,
      contact_social: String(row.contact_social || '').trim() || null,
      contact_social_url: String(row.contact_social_url || '').trim() || null,
      research_project: String(row.research_project || '').trim() || null,
      research_project_url: String(row.research_project_url || '').trim() || null,
      experience: String(row.experience || '').trim() || null,
      message: String(row.message || '').trim() || null,
      external_url: String(row.external_url || '').trim() || null,
      external_label: String(row.external_label || '').trim() || null,
      photo_alt: String(row.photo_alt || '').trim() || null, public_authorized: row.public_authorized,
      visible: row.visible, sort_order: Math.max(0, Math.min(10000, Number(row.sort_order) || 0))
    };
  }
  if (cfg.t === 'ppe_profiles' && req.method === 'PUT') {
    const params = new URLSearchParams({ select: 'id', audience: `eq.${row.audience}`, sort_order: `eq.${row.sort_order}`, id: `neq.${row.id}` });
    let duplicate;
    try { duplicate = await fetch(`${url}/rest/v1/ppe_profiles?${params}`, { headers, signal: AbortSignal.timeout(7000) }); }
    catch (error) { console.error('[Admin] Falha ao conferir a ordem do perfil', error); return res.status(502).json({ error: `Não foi possível conferir a ordem no mural: ${error.message}` }); }
    if (!duplicate.ok) return fail(duplicate);
    const sameOrder = await duplicate.json().catch(() => []);
    if (sameOrder.length) return res.status(409).json({ error: `A ordem ${row.sort_order} já está em uso na seção ${row.audience}. Escolha outra ordem.` });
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
  const readBack = async () => {
    const check = await fetch(`${url}/rest/v1/${cfg.t}?select=*&${where}`, {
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
  let r;
  if (req.method === 'PUT') {
    r = await fetch(`${url}/rest/v1/${cfg.t}?on_conflict=${cfg.id.join(',')}`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(10000)
    });
    if (!r.ok) return fail(r);
    let returned;
    try { returned = await r.json(); } catch { returned = null; }
    if (!Array.isArray(returned) || returned.length !== 1 || !same(row, returned[0])) {
      return res.status(502).json({ error: 'O Supabase não confirmou a gravação. Confira se você entrou como ADM e tente novamente.' });
    }
    const saved = await readBack();
    if (!Array.isArray(saved) || saved.length !== 1 || !same(row, saved[0])) {
      return res.status(502).json({ error: 'A alteração não foi confirmada na releitura do Supabase. Nada foi sinalizado como salvo; recarregue e tente novamente.' });
    }
    await registrar(headers, url, req.query.tabela, 'salvou', row);
    return res.status(200).json({ ok: true, row: saved[0] });
  }
  if (req.method === 'DELETE' && ['agenda', 'formularios', 'pessoas'].includes(req.query.tabela)) {
    r = await fetch(`${url}/rest/v1/${cfg.t}?${where}`, { method: 'DELETE', headers, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return fail(r);
    const remaining = await readBack();
    if (!Array.isArray(remaining) || remaining.length !== 0) {
      return res.status(502).json({ error: 'O Supabase não confirmou a exclusão. Recarregue a lista antes de tentar novamente.' });
    }
    await registrar(headers, url, req.query.tabela, 'excluiu', row);
    return res.status(200).json({ ok: true });
  }
  return res.status(405).json({ error: 'Método não permitido.' });
}
