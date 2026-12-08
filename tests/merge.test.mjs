import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeWeeks } from '../api/content.js';

test('banco sobrepõe o arquivo, semana oculta some, semana ausente usa o arquivo', () => {
  const file = [{ number: 1, title: 'A' }, { number: 2, title: 'B' }, { number: 3, title: 'C' }];
  const db = [{ number: 1, content: { title: 'A novo' }, visible: true }, { number: 2, content: { title: 'B' }, visible: false }];
  const out = mergeWeeks(file, db);
  assert.deepEqual(out.map(w => w.number), [1, 3]);
  assert.equal(out[0].title, 'A novo');
});

test('semana só existente no banco aparece', () => {
  const out = mergeWeeks([], [{ number: 7, content: { title: 'Sete' }, visible: true }]);
  assert.equal(out[0].number, 7);
});

test('sort_order define a ordem de exibição sem renumerar', () => {
  const file = [{ number: 1, title: 'A' }, { number: 2, title: 'B' }, { number: 3, title: 'C' }];
  const db = [{ number: 1, content: { title: 'A', sort_order: 3 }, visible: true }, { number: 3, content: { title: 'C', sort_order: 1 }, visible: true }];
  const out = mergeWeeks(file, db);
  assert.deepEqual(out.map(w => w.title), ['C', 'B', 'A']);
  assert.deepEqual(out.map(w => w.number), [3, 2, 1]);
});
