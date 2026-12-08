// Caixa de dúvidas: recebe a dúvida de uma participante pelo painel. Não lê nem devolve nada.
export function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Dados inválidos.';
  if (body.website) return 'Solicitação inválida.';
  if (typeof body.texto !== 'string') return 'Escreva sua dúvida.';
  const texto = body.texto.trim();
  if (texto.length < 5 || body.texto.length > 1000) return 'Escreva a dúvida entre 5 e 1.000 caracteres.';
  if (body.nome !== undefined && body.nome !== null && (typeof body.nome !== 'string' || body.nome.length > 80)) return 'Confira o nome (até 80 caracteres).';
  return null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Método não permitido.' }); }
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) return res.status(415).json({ error: 'Formato inválido.' });
  const origin = req.headers.origin;
  if (origin) { try { if (new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Origem não permitida.' }); } catch { return res.status(403).json({ error: 'Origem inválida.' }); } }
  const b = req.body;
  const err = validate(b);
  if (err) return res.status(400).json({ error: err });
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return res.status(503).json({ error: 'O envio ainda não está ativo. Nada foi registrado.' });
  try {
    const data = { nome: String(b.nome || '').trim() || null, texto: b.texto.trim(), status: 'nova' };
    const r = await fetch(`${url}/rest/v1/ppe_duvidas`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(data), signal: AbortSignal.timeout(10000) });
    if (!r.ok) return res.status(503).json({ error: 'Não foi possível enviar agora. Tente novamente em instantes.' });
    return res.status(201).json({ status: 'registered' });
  } catch { return res.status(503).json({ error: 'O envio não foi confirmado. Tente novamente em instantes.' }); }
}
