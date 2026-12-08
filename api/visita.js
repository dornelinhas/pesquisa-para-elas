// Contagem anônima de visitas: só guarda página e dia, sem IP, cookie ou identificador de pessoa.
import { env } from './_lib.js';
const PAGINA = /^\/[a-z0-9\/._-]{0,80}$/;
export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end(); }
  const pagina = String(req.body?.pagina || '').split('?')[0].split('#')[0];
  if (!PAGINA.test(pagina) || pagina.startsWith('/api') || pagina.startsWith('/admin')) return res.status(204).end();
  const { url, key } = env();
  try {
    await fetch(`${url}/rest/v1/rpc/registrar_visita`, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_pagina: pagina }), signal: AbortSignal.timeout(4000)
    });
  } catch { /* a contagem é auxiliar */ }
  return res.status(204).end();
}
