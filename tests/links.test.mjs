import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coletar } from '../api/links.js';

test('links: coleta só https, sem repetir, com onde aparece', () => {
  const out = coletar({
    weeks: [{ number: 7, content: { files: [{ label: 'Guia', url: 'https://a.org/x' }, { label: 'ruim', url: 'http://inseguro' }], classroom_url: 'https://a.org/x' } }],
    forms: [{ number: 1, audience: 'mentora', url: 'https://forms.gle/abc' }],
    events: [{ id: 'e', content: { title: 'Encontro', meeting_url: null } }],
    settings: { classroom_url: 'https://classroom.google.com/c/1' }
  });
  assert.deepEqual(out.map(i => i.url), ['https://a.org/x', 'https://forms.gle/abc', 'https://classroom.google.com/c/1']);
  assert.match(out[0].onde, /Semana 7/);
});
