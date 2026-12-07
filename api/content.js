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

// Mentoradas recebem somente os campos abaixo (nada das orientações das mentoras).
export function forMentees(d) {
  return {
    ...pick(d, ['updated', 'program', 'classroom_url', 'calendar_url', 'guide_catalog', 'mentee_links', 'panel_copy']),
    mentees: visibleProfiles(d.mentees),
    weeks: d.weeks.map(w => ({
      ...pick(w, ['number', 'title', 'start', 'end', 'published', 'summary', 'concept', 'learn', 'steps', 'delivery', 'files', 'guide_refs', 'classroom_url', 'materials_url']),
      ...(w.publication ? { publication: pick(w.publication, ['title', 'activity', 'support']) } : {})
    })),
    events: d.events.filter(e => e.kind !== 'Formulário' && visibleTo(e, 'mentorada')).map(e => pick(e, ['id', 'date', 'title', 'kind', 'time', 'speaker', 'theme', 'description', 'meeting_url', 'recording_url'])),
    forms: (d.form_links || []).filter(f => f.audience === 'mentorada' && f.published === true).map(f => ({ number: Number(f.number), date: f.release_date || null })),
    form_links: (d.form_links || []).filter(f => f.audience === 'mentorada' && f.published === true).map(f => pick(f, ['number', 'audience', 'release_date', 'close_date', 'url', 'published']))
  };
}

// Cada semana vem do banco quando existe. Semana ocultada no admin (visible = false) some dos painéis.
// Semana que ainda não existe no banco usa a versão do arquivo, para nada desaparecer.
export function mergeWeeks(fileWeeks = [], dbRows = []) {
  const byNumber = new Map(fileWeeks.map(w => [Number(w.number), w]));
  for (const row of dbRows) {
    const n = Number(row.number);
    if (row.visible === false) byNumber.delete(n);
    else if (row.content) byNumber.set(n, { ...row.content, number: n });
  }
  return [...byNumber.values()].sort((a, b) => Number(a.number) - Number(b.number));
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
  return { ...settings[0]?.content, weeks, events: events.map(x => x.content), form_links, mentors: visibleProfiles(profiles.filter(p => p.audience === 'mentora')), mentees: visibleProfiles(profiles.filter(p => p.audience === 'mentorada')), accepts_interests: true };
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
  data.form_links = (data.form_links || []).filter(f => f.audience === 'mentora' && f.published === true).map(f => pick(f, ['number', 'audience', 'release_date', 'close_date', 'url', 'published']));
  data.events = (data.events || []).filter(e => e.kind !== 'Formulário' && visibleTo(e, 'mentora'));
  return res.status(200).json(data);
}
