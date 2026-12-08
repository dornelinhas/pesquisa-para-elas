import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../api/duvidas.js';

test('dúvidas: aceita texto curto válido e nome opcional', () => {
  assert.equal(validate({ texto: 'Como cito um site?' }), null);
  assert.equal(validate({ texto: 'Como cito um site?', nome: '' }), null);
});

test('dúvidas: recusa vazio, honeypot e nome longo', () => {
  assert.ok(validate({ texto: 'oi' }));
  assert.ok(validate({ texto: 'Pergunta válida', website: 'x' }));
  assert.ok(validate({ texto: 'Pergunta válida', nome: 'a'.repeat(81) }));
  assert.ok(validate(null));
});
