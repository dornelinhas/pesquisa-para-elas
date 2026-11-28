import fs from 'node:fs';
import path from 'node:path';
import { session, protectionOn } from './_lib.js';

const TYPES = { '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.pdf': 'application/pdf', '.md': 'text/markdown; charset=utf-8' };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const p = String(req.query?.p || '');
  if (!/^(semana-\d{1,2}\/[a-z0-9-]+\.(docx|pdf)|publicacoes-classroom\.md)$/.test(p)) return res.status(404).json({ error: 'Arquivo não encontrado.' });
  if (protectionOn()) {
    const s = await session(req, res);
    // O documento com todos os textos inclui orientações exclusivas das mentoras
    const ok = s && (s.role === 'admin' || s.role === 'mentora' || (s.role === 'mentorada' && p.startsWith('semana-')));
    if (!ok) return res.status(401).json({ error: 'Faça login para baixar.' });
  }
  const file = path.join(process.cwd(), 'private', 'docs', p);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Arquivo não encontrado.' });
  res.setHeader('Content-Type', TYPES[path.extname(file)]);
  res.setHeader('Content-Disposition', `attachment; filename="${p.replace('/', '-')}"`);
  return res.status(200).send(fs.readFileSync(file));
}
