import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indicacoesAtivas } from '../api/content.js';

test('indicações: só ativas, sem quem indicou, só links https', () => {
  const out = indicacoesAtivas([
    { id: '1', tipo: 'Livro', titulo: 'A', autoria: 'X', indicado_por: 'Maria', link: 'https://exemplo.org/a', active: true },
    { id: '2', titulo: 'B', link: 'http://inseguro.org', active: false },
    { id: '3', titulo: 'C', link: 'javascript:alert(1)' },
    { id: '4', titulo: '', active: true }
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].indicado_por, undefined);
  assert.equal(out[0].link, 'https://exemplo.org/a');
  assert.equal(out[1].id, '3');
  assert.equal(out[1].link, null);
});
