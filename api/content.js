import { env, readData } from './_lib.js';

const pick = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));
const PROFILE_FIELDS = ['id', 'name', 'role', 'area', 'areas', 'bio', 'photo_url', 'photo_alt', 'sort_order'];
const eventAudience = e => { const a = e?.audience || 'todas'; return a === 'programa' || a === 'participantes' ? 'todas' : a === 'mentoras' ? 'mentora' : a === 'mentoradas' ? 'mentorada' : a; };
const visibleTo = (e, audience) => {
  const scope = eventAudience(e);
  return scope === 'todas' || scope === 'publico' || scope === audience;
};
const visibleProfiles = rows => (rows || [])
  .filter(p => p && p.public_authorized === true && p.visible === true)
  .map(p => pick(p, PROFILE_FIELDS))
  .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || String(a.name).localeCompare(String(b.name), 'pt-BR'));

const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
// Avisos ativos, dentro do período e do público. Filtrado no servidor: aviso de mentora não chega às mentoradas.
export function avisosFor(list, audience) {
  const hoje = hojeSP();
  return (Array.isArray(list) ? list : [])
    .filter(a => a && a.active !== false && (!a.from || a.from <= hoje) && (!a.to || a.to >= hoje) && (!a.audience || a.audience === 'todas' || a.audience === audience))
    .map(a => pick(a, ['id', 'title', 'text', 'audience', 'from', 'to']));
}

// Indicações e publicações: ativas, sem o nome de quem indicou (nome só aparece no admin) e só com link https.
export function indicacoesAtivas(list) {
  return (Array.isArray(list) ? list : [])
    .filter(i => i && i.active !== false && String(i.titulo || '').trim())
    .map(i => ({
      id: String(i.id || ''),
      tipo: String(i.tipo || 'Indicação'),
      titulo: String(i.titulo),
      autoria: String(i.autoria || ''),
      comentario: String(i.comentario || ''),
      link: /^https:\/\/\S+$/.test(String(i.link || '')) ? String(i.link) : null
    }));
}

// Mentoradas recebem somente os campos abaixo (nada das orientações das mentoras).
export function forMentees(d) {
  return {
    ...pick(d, ['updated', 'program', 'classroom_url', 'calendar_url', 'guide_catalog', 'mentee_links', 'panel_copy', 'combinados']),
    faq: Array.isArray(d.faq) ? d.faq.map(f => pick(f, ['texto', 'resposta', 'respondida_em'])) : [],
    avisos: avisosFor(d.avisos, 'mentorada'),
    indicacoes: indicacoesAtivas(d.indicacoes),
    mentees: visibleProfiles(d.mentees),
    weeks: d.weeks.map(w => ({
      ...pick(w, ['number', 'sort_order', 'title', 'start', 'end', 'published', 'release_on', 'hold', 'summary', 'concept', 'learn', 'steps', 'delivery', 'files', 'guide_refs', 'classroom_url', 'materials_url', 'habilidade']),
      ...(w.publication ? { publication: pick(w.publication, ['title', 'activity', 'support']) } : {})
    })),
    events: d.events.filter(e => e.kind !== 'Formulário' && visibleTo(e, 'mentorada')).map(e => pick(e, ['id', 'date', 'title', 'kind', 'time', 'speaker', 'theme', 'description', 'meeting_url', 'recording_url'])),
    forms: (d.form_links || []).filter(f => f.audience === 'mentorada' && f.published === true).map(f => ({ number: Number(f.number), date: f.release_date || null })),
    form_links: (d.form_links || []).filter(f => f.audience === 'mentorada' && f.published === true).map(f => pick(f, ['number', 'audience', 'release_date', 'close_date', 'url', 'published']))
  };
}

// Cada semana vem do banco quando existe. Semana ocultada no admin (visible = false) some dos painéis.
// Semana que ainda não existe no banco usa a versão do arquivo, para nada desaparecer.
// Semana liberada: marcada como publicada, ou com data de liberação já chegada. "Segurar" sempre vence.
export function liberada(w, hoje = hojeSP()) {
  if (w.hold === true) return false;
  return w.published === true || (!!w.release_on && String(w.release_on) <= hoje);
}

export function mergeWeeks(fileWeeks = [], dbRows = []) {
  const byNumber = new Map(fileWeeks.map(w => [Number(w.number), w]));
  for (const row of dbRows) {
    const n = Number(row.number);
    if (row.visible === false) byNumber.delete(n);
    else if (row.content) byNumber.set(n, { ...row.content, number: n });
  }
  // ordem de exibição: sort_order quando existe; senão, o número da semana
  const key = w => Number(w.sort_order ?? w.number);
  return [...byNumber.values()].sort((a, b) => key(a) - key(b) || Number(a.number) - Number(b.number)).map(w => ({ ...w, published: liberada(w) }));
}

async function live() {
  const { url, key } = env();
  if (!url || !key) return null;
  const headers = { apikey: key };
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
  const paths = ['ppe_weeks?select=number,content,visible&order=number', 'ppe_events?select=content&visible=eq.true&order=event_date', 'ppe_settings?select=content&id=eq.program', `ppe_form_links?select=number,audience,release_date,close_date,url,published&published=eq.true&order=number`, 'ppe_profiles?select=id,audience,name,role,area,areas,bio,photo_url,photo_alt,sort_order,public_authorized,visible&public_authorized=eq.true&visible=eq.true&order=sort_order.asc,name.asc'];
  const replies = await Promise.all(paths.map(p => fetch(`${url}/rest/v1/${p}`, { headers, signal: AbortSignal.timeout(7000) })));
  if (replies.some(r => !r.ok)) throw Error('read failed');
  const [weeks, events, settings, form_links, profiles] = await Promise.all(replies.map(r => r.json()));
  const faq = await fetch(`${url}/rest/v1/ppe_duvidas?select=texto,resposta,respondida_em&status=eq.respondida&order=respondida_em.desc&limit=50`, { headers, signal: AbortSignal.timeout(7000) }).then(r => (r.ok ? r.json() : [])).catch(() => []);
  return { ...settings[0]?.content, weeks, events: events.map(x => x.content), form_links, faq, mentors: visibleProfiles(profiles.filter(p => p.audience === 'mentora')), mentees: visibleProfiles(profiles.filter(p => p.audience === 'mentorada')), accepts_interests: true };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Método não permitido.' }); }
  const area = req.query?.area === 'mentorada' ? 'mentorada' : 'mentora';
  let data = { ...readData(), mentors: [], mentees: [] };
  try {
    const v = await live();
    if (v) data = { ...data, ...v, weeks: mergeWeeks(data.weeks, v.weeks) };
  } catch { data = { ...data, mentors: [], mentees: [] }; }
  if (area === 'mentorada') return res.status(200).json(forMentees(data));
  data.avisos = avisosFor(data.avisos, 'mentora');
  data.indicacoes = indicacoesAtivas(data.indicacoes);
  data.form_links = (data.form_links || []).filter(f => f.audience === 'mentora' && f.published === true).map(f => pick(f, ['number', 'audience', 'release_date', 'close_date', 'url', 'published']));
  data.events = (data.events || []).filter(e => e.kind !== 'Formulário' && visibleTo(e, 'mentora'));
  return res.status(200).json(data);
}
