import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisosFor } from '../api/content.js';

const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
const list = [
  { id: 'a', title: 'Para todas', audience: 'todas', active: true },
  { id: 'b', title: 'Só mentoras', audience: 'mentora', active: true },
  { id: 'c', title: 'Desligado', audience: 'todas', active: false },
  { id: 'd', title: 'Expirado', audience: 'todas', to: '2000-01-01' },
  { id: 'e', title: 'Futuro', audience: 'todas', from: '2999-01-01' },
  { id: 'f', title: 'Vazado?', audience: 'mentora', active: true, secret: 'x' }
];

test('mentorada não recebe aviso de mentora, nem aviso inativo ou fora do período', () => {
  const out = avisosFor(list, 'mentorada').map(a => a.id);
  assert.deepEqual(out, ['a']);
});

test('mentora recebe os dela e os de todas, sem campos extras', () => {
  const out = avisosFor(list, 'mentora');
  assert.deepEqual(out.map(a => a.id), ['a', 'b', 'f']);
  assert.equal(out[2].secret, undefined);
  assert.ok(hoje.length === 10);
});
