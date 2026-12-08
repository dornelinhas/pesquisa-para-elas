// Avaliação do encontro: nota de 1 a 5 por semana. Anônima; não guarda nome, IP nem cookie.
export function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Dados inválidos.';
  if (body.website) return 'Solicitação inválida.';
  const semana = Number(body.semana), nota = Number(body.nota);
  if (!Number.isInteger(semana) || semana < 1 || semana > 15) return 'Semana inválida.';
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) return 'Escolha uma nota de 1 a 5.';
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
    const r = await fetch(`${url}/rest/v1/ppe_avaliacoes`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ semana: Number(b.semana), nota: Number(b.nota) }), signal: AbortSignal.timeout(10000) });
    if (!r.ok) return res.status(503).json({ error: 'Não foi possível registrar agora. Tente novamente em instantes.' });
    return res.status(201).json({ status: 'registered' });
  } catch { return res.status(503).json({ error: 'O envio não foi confirmado. Tente novamente em instantes.' }); }
}
