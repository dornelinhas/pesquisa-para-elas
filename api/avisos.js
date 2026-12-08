// Avisos de liberação por e-mail. O envio usa o serviço configurado nas variáveis da Vercel:
// RESEND_API_KEY (chave), AVISOS_PARA (destinatários, separados por vírgula) e AVISOS_DE (remetente verificado).
// Sem essas variáveis o admin mostra as pendências, mas não envia nada.
import { env, session, sameOrigin } from './_lib.js';
import { liberada } from './content.js';

const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());

// Lista o que foi liberado e ainda não foi avisado. Função pura: testável sem banco.
export function pendentes({ semanas = [], formularios = [], notificados = [], hoje = hojeSP() }) {
  const feitos = new Set(notificados);
  const itens = [];
  for (const w of semanas) {
    if (!liberada(w, hoje)) continue;
    const chave = `semana-${w.number}`;
    if (!feitos.has(chave)) itens.push({ chave, tipo: 'semana', titulo: `Semana ${w.number}: ${w.title || ''}`.trim() });
  }
  for (const f of formularios) {
    if (f.published !== true || !f.release_date || String(f.release_date) > hoje) continue;
    const chave = `formulario-${f.number}-${f.audience}`;
    if (!feitos.has(chave)) itens.push({ chave, tipo: 'formulario', titulo: `Formulário ${f.number} (${f.audience === 'mentora' ? 'mentoras' : 'mentoradas'})` });
  }
  return itens;
}

export function configurado() {
  return { envio: !!(process.env.RESEND_API_KEY && process.env.AVISOS_PARA && process.env.AVISOS_DE) };
}

async function lerBanco(headers, url) {
  const get = async p => { const r = await fetch(`${url}/rest/v1/${p}`, { headers, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw Error(p); return r.json(); };
  const [semanas, formularios, settings] = await Promise.all([
    get('ppe_weeks?select=number,content,visible'),
    get('ppe_form_links?select=number,audience,release_date,published'),
    get('ppe_settings?select=content&id=eq.program')
  ]);
  return {
    semanas: semanas.filter(r => r.visible !== false && r.content).map(r => ({ ...r.content, number: Number(r.number) })),
    formularios: formularios.map(f => ({ ...f, number: Number(f.number) })),
    notificados: settings[0]?.content?.notificados || [],
    settings: settings[0]?.content || {}
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origem não permitida.' });
  const s = await session(req, res);
  if (s?.role !== 'admin') return res.status(401).json({ error: 'Entre como admin.' });
  const { url, key } = env();
  const headers = { apikey: key, Authorization: `Bearer ${s.token}`, 'Content-Type': 'application/json' };
  let banco;
  try { banco = await lerBanco(headers, url); } catch { return res.status(502).json({ error: 'Não foi possível ler as liberações agora. Tente novamente.' }); }
  const lista = pendentes(banco);

  if (req.method === 'GET') return res.status(200).json({ ...configurado(), pendentes: lista });
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Método não permitido.' }); }

  if (!configurado().envio) return res.status(400).json({ error: 'O envio ainda não está configurado. Peça para configurar RESEND_API_KEY, AVISOS_PARA e AVISOS_DE na Vercel.' });
  if (!lista.length) return res.status(200).json({ ok: true, enviados: 0 });

  const linhas = lista.map(i => `• ${i.titulo}`).join('\n');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.AVISOS_DE,
      to: process.env.AVISOS_PARA.split(',').map(x => x.trim()).filter(Boolean),
      subject: 'Pesquisa para Elas: novidades liberadas no painel',
      text: `Olá! Estas novidades já estão liberadas no painel:\n\n${linhas}\n\nAcesse o painel para ver os detalhes.`
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!r.ok) return res.status(502).json({ error: 'O serviço de e-mail recusou o envio. Os avisos não foram marcados como enviados.' });

  // marca como enviado só depois que o envio deu certo
  const content = { ...banco.settings, notificados: [...banco.notificados, ...lista.map(i => i.chave)] };
  const save = await fetch(`${url}/rest/v1/ppe_settings?on_conflict=id`, {
    method: 'POST', headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: 'program', content }), signal: AbortSignal.timeout(8000)
  });
  if (!save.ok) return res.status(502).json({ error: 'O e-mail foi enviado, mas não foi possível marcar como enviado. Pode haver aviso repetido.' });
  return res.status(200).json({ ok: true, enviados: lista.length });
}
