const $ = s => document.querySelector(s);
const say = t => { $('#aviso').textContent = t; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(path, method = 'GET', body) {
  const r = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  if (r.status === 401) { location.href = '/entrar.html?area=admin'; throw new Error('Entre novamente.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Não foi possível concluir.');
  return d;
}
const run = async (fn, ok) => { try { say('Aguarde…'); await fn(); say(ok || ''); } catch (e) { say(e.message); } };

/* ---------- editor visual ---------- */
const frame = $('#quadro');
let doc, selected, dirty = new Set();
const load = () => { selected = null; dirty = new Set(); frame.src = `/${$('#pagina').value}.html?editar=1&t=${Date.now()}`; };
window.addEventListener('message', e => {
  if (e.origin !== location.origin || e.data !== 'pronta') return;
  doc = frame.contentDocument;
  doc.body.dataset.editando = '1';
  doc.querySelectorAll('[data-edit]').forEach(r => { r.contentEditable = 'true'; r.addEventListener('input', () => dirty.add(r.dataset.edit)); });
  doc.addEventListener('click', ev => {
    if (ev.target.closest('a,summary')) ev.preventDefault();
    selected?.classList.remove('editor-sel');
    selected = ev.target.closest('[data-edit] *');
    selected?.classList.add('editor-sel');
  }, true);
});
const region = () => selected?.closest('[data-edit]')?.dataset.edit;
const pick = el => { selected?.classList.remove('editor-sel'); selected = el; el?.classList.add('editor-sel'); };
const SECTION = '<section class="py-14 border-b-2 border-on-surface"><div class="max-w-6xl mx-auto px-5 md:px-8 flex flex-col gap-4"><h2 class="font-headline text-headline-lg">Título da nova seção</h2><p class="text-body-lg">Escreva aqui.</p></div></section>';

async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/webp', 0.85);
}
$('#arquivo').onchange = e => run(async () => {
  const file = e.target.files[0]; if (!file) return;
  const alt = prompt('Descreva a foto (ajuda quem usa leitor de tela):', '') || '';
  const { url } = await api('/api/admin?acao=foto', 'POST', { data: await shrink(file) });
  const key = region();
  let img = selected.tagName === 'IMG' ? selected : null;
  if (!img) { img = doc.createElement('img'); img.className = 'w-full max-w-md rounded-lg border-2 border-on-surface'; selected.appendChild(img); }
  img.src = url; img.alt = alt; dirty.add(key); e.target.value = '';
}, 'Foto colocada. Clique em “Salvar e publicar”.');

document.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => {
  const a = b.dataset.ed;
  if (!doc) return say('Aguarde a página carregar.');
  if (a === 'secao') {
    const main = doc.querySelector('main');
    const t = doc.createElement('template'); t.innerHTML = SECTION; main.appendChild(t.content);
    dirty.add(main.dataset.edit); main.lastElementChild.scrollIntoView(); return say('Seção criada no fim da página.');
  }
  if (!selected) return say('Primeiro clique em algo na página.');
  const key = region();
  if (a === 'pai') { const p = selected.parentElement; if (p && !p.dataset.edit) pick(p); return; }
  if (a === 'subir' && selected.previousElementSibling) selected.previousElementSibling.before(selected);
  if (a === 'descer' && selected.nextElementSibling) selected.nextElementSibling.after(selected);
  if (a === 'duplicar') { const c = selected.cloneNode(true); c.classList.remove('editor-sel'); c.removeAttribute('id'); selected.after(c); }
  if (a === 'ocultar') { const off = selected.toggleAttribute('hidden'); say(off ? 'Oculto. Clique em “Ocultar/mostrar” de novo, sem clicar em outra coisa, para desfazer.' : 'Visível.'); }
  if (a === 'excluir') { if (!confirm('Excluir o bloco selecionado?')) return; const s = selected; pick(null); s.remove(); }
  if (a === 'link') {
    let l = selected.closest('a');
    const u = prompt('Endereço do link (https://..., mailto:... ou /pagina.html):', l?.getAttribute('href') || 'https://');
    if (u === null || /^\s*javascript:/i.test(u)) return;
    if (!l) { l = doc.createElement('a'); l.className = 'underline text-primary'; l.innerHTML = selected.innerHTML; selected.innerHTML = ''; selected.appendChild(l); }
    l.setAttribute('href', u);
  }
  if (a === 'foto') return $('#arquivo').click();
  dirty.add(key);
});
function htmlOf(key) {
  const c = doc.querySelector(`[data-edit="${key}"]`).cloneNode(true);
  c.querySelectorAll('.editor-sel').forEach(x => x.classList.remove('editor-sel'));
  c.querySelectorAll('[class=""]').forEach(x => x.removeAttribute('class'));
  return c.innerHTML;
}
$('#salvar').onclick = () => run(async () => {
  if (!dirty.size) throw new Error('Não há mudanças para salvar.');
  for (const key of dirty) await api('/api/site', 'PUT', { slug: key, content: { html: htmlOf(key) } });
  dirty.clear();
}, 'Publicado! Já aparece no site.');
$('#descartar').onclick = () => { if (!dirty.size || confirm('Descartar o que não foi salvo?')) { load(); say(''); } };
$('#original').onclick = () => { if (confirm('Apagar as edições salvas DESTA página e voltar ao original?')) run(async () => { await api('/api/site', 'DELETE', { slug: $('#pagina').value }); load(); }, 'Página original restaurada.'); };
$('#pagina').onchange = load;
document.querySelectorAll('[data-cor]').forEach(i => i.oninput = () => doc?.documentElement.style.setProperty('--' + i.dataset.cor, [1, 3, 5].map(n => parseInt(i.value.slice(n, n + 2), 16)).join(' ')));
$('#salvar-cores').onclick = () => run(() => api('/api/site', 'PUT', { slug: 'theme', content: Object.fromEntries([...document.querySelectorAll('[data-cor]')].map(i => [i.dataset.cor, i.value])) }), 'Cores publicadas.');

/* ---------- dados dos painéis ---------- */
const FIXED = ['number', 'id', 'updated_at', 'created_at'];
const NAMES = { title: 'Título', summary: 'Resumo', concept: 'Conceito', steps: 'Passos (um por linha)', delivery: 'Entrega', support: 'Como a mentora apoia', published: 'Liberada', date: 'Data (AAAA-MM-DD)', start: 'Início', end: 'Fim', time: 'Horário', speaker: 'Convidada', meeting_url: 'Link do encontro', url: 'Link', release_date: 'Data de liberação', audience: 'Público (mentora ou mentorada)', description: 'Descrição', classroom_url: 'Link do Classroom', mentors: 'Mural de mentoras' };
function field(name, value) {
  const label = esc(NAMES[name] || name);
  const type = typeof value === 'boolean' ? 'bool' : Array.isArray(value) && value.every(x => typeof x === 'string') ? 'list' : value && typeof value === 'object' ? 'json' : typeof value === 'number' ? 'num' : 'text';
  const attr = `name="${esc(name)}" data-tipo="${type}"`;
  if (type === 'bool') return `<label>${label}<select ${attr}><option value="true"${value ? ' selected' : ''}>sim</option><option value="false"${value ? '' : ' selected'}>não</option></select></label>`;
  const text = type === 'list' ? value.join('\n') : type === 'json' ? JSON.stringify(value, null, 2) : value ?? '';
  return `<label>${label}<textarea ${attr} rows="${String(text).length > 90 || type !== 'text' ? 5 : 1}">${esc(text)}</textarea></label>`;
}
const read = el => { const t = el.dataset.tipo, v = el.value; if (t === 'bool') return v === 'true'; if (t === 'list') return v.split('\n').map(x => x.trim()).filter(Boolean); if (t === 'json') return JSON.parse(v); if (t === 'num') return Number(v); return v === '' ? null : v; };
async function showData(tab) {
  const box = $('#dados'); box.innerHTML = '';
  const rows = await api(`/api/admin?tabela=${tab}`);
  if (tab === 'propostas') { box.innerHTML = rows.map(r => `<details><summary>${esc(r.name)} · ${esc(r.kind)} · ${esc(r.created_at?.slice(0, 10))}</summary><p>${esc(r.email)}</p><p>${esc(r.message)}</p></details>`).join('') || '<p>Nenhuma proposta.</p>'; return; }
  if (tab === 'agenda') rows.push({ _novo: true, content: { id: 'evento-' + Date.now(), date: '', title: '', kind: 'Encontro', week: null, description: '', time: null, speaker: null, speaker_status: 'nao_se_aplica', theme: null, suggested_theme: null, meeting_url: null, recording_url: null, accept_interest: false } });
  if (tab === 'formularios') rows.push({ _novo: true, number: 1, audience: 'mentorada', release_date: '', url: '' });
  rows.forEach(row => {
    const flat = tab === 'formularios';
    const data = flat ? Object.fromEntries(Object.entries(row).filter(([k]) => k !== '_novo')) : row.content;
    const title = row._novo ? '+ Adicionar novo' : tab === 'semanas' ? `Semana ${data.number}: ${data.title}` : tab === 'agenda' ? `${data.date} · ${data.title}` : flat ? `Formulário ${data.number} · ${data.audience}` : `Configurações: ${row.id}`;
    const d = document.createElement('details');
    d.innerHTML = `<summary>${esc(title)}</summary><form>${Object.entries(data).filter(([k]) => flat ? (row._novo || !['number', 'audience'].includes(k)) : !FIXED.includes(k)).map(([k, v]) => field(k, v)).join('')}<button class="forte">Salvar</button> ${['agenda', 'formularios'].includes(tab) && !row._novo ? '<button type="button" class="apagar">Excluir</button>' : ''}</form>`;
    const build = () => {
      const next = { ...data };
      d.querySelectorAll('[name]').forEach(el => { next[el.name] = read(el); });
      if (flat) { next.number = Number(next.number); return next; }
      if (tab === 'semanas') return { number: row.number, content: next, visible: row.visible ?? true };
      if (tab === 'agenda') return { id: next.id, event_date: next.date, content: next, visible: row.visible ?? true };
      return { id: row.id, content: next };
    };
    d.querySelector('form').onsubmit = e => { e.preventDefault(); run(async () => { await api(`/api/admin?tabela=${tab}`, 'PUT', { row: build() }); }, 'Salvo. O painel atualiza em instantes.'); };
    d.querySelector('.apagar')?.addEventListener('click', () => { if (confirm('Excluir este item?')) run(async () => { await api(`/api/admin?tabela=${tab}`, 'DELETE', { row }); d.remove(); }, 'Excluído.'); });
    box.appendChild(d);
  });
}
document.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => {
  const tab = b.dataset.aba;
  document.querySelectorAll('[data-aba]').forEach(x => x.classList.toggle('ativa', x === b));
  $('#site').hidden = tab !== 'site'; $('#dados').hidden = tab === 'site';
  say(''); if (tab !== 'site') run(() => showData(tab));
});
(async () => {
  const { role } = await api('/api/session');
  if (role !== 'admin') { location.href = '/entrar.html?area=admin'; return; }
  const { theme } = await api('/api/site?slugs=theme');
  Object.entries(theme || {}).forEach(([k, v]) => { const i = document.querySelector(`[data-cor="${k}"]`); if (i) i.value = v.toLowerCase(); });
  load();
})();
