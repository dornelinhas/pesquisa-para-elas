import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liberada, mergeWeeks } from '../api/content.js';
import { pendentes } from '../api/avisos.js';

test('liberada: publicada, ou data de liberação já chegada; "segurar" sempre vence', () => {
  assert.equal(liberada({ published: true }, '2026-12-07'), true);
  assert.equal(liberada({ published: false }, '2026-12-07'), false);
  assert.equal(liberada({ release_on: '2026-12-06' }, '2026-12-07'), true);
  assert.equal(liberada({ release_on: '2026-12-08' }, '2026-12-07'), false);
  assert.equal(liberada({ published: true, hold: true }, '2026-12-07'), false);
  assert.equal(liberada({ release_on: '2026-12-01', hold: true }, '2026-12-07'), false);
});

test('mergeWeeks aplica a liberação automática no published', () => {
  const out = mergeWeeks([{ number: 1, title: 'A', release_on: '2000-01-01' }, { number: 2, title: 'B' }], []);
  assert.equal(out[0].published, true);
  assert.equal(out[1].published, false);
});

test('pendentes: só o que foi liberado e ainda não foi avisado', () => {
  const semanas = [{ number: 1, title: 'A', published: true }, { number: 2, title: 'B', published: false }, { number: 3, title: 'C', release_on: '2026-12-01' }];
  const formularios = [{ number: 1, audience: 'mentorada', published: true, release_date: '2026-11-30' }, { number: 2, audience: 'mentorada', published: true, release_date: '2999-01-01' }];
  const lista = pendentes({ semanas, formularios, notificados: ['semana-1'], hoje: '2026-12-07' });
  assert.deepEqual(lista.map(i => i.chave), ['semana-3', 'formulario-1-mentorada']);
});
