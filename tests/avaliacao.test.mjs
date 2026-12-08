import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../api/avaliacao.js';

test('avaliação: aceita semana 1 a 15 e nota 1 a 5', () => {
  assert.equal(validate({ semana: 7, nota: 5 }), null);
  assert.equal(validate({ semana: '3', nota: '1' }), null);
});

test('avaliação: recusa semana fora do intervalo, nota inválida e honeypot', () => {
  assert.ok(validate({ semana: 0, nota: 3 }));
  assert.ok(validate({ semana: 16, nota: 3 }));
  assert.ok(validate({ semana: 2, nota: 6 }));
  assert.ok(validate({ semana: 2, nota: 3, website: 'x' }));
});
