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
const run = async (fn, ok) => { try { say('Aguarde…'); await fn(); say(ok ?? 'Salvo no banco. O site atualiza em instantes.'); } catch (e) { say(e.message); } };

/* ---------- editor visual ---------- */
const frame = $('#quadro');
let doc, selected, dirty = new Set();
const load = () => { selected = null; dirty = new Set(); frame.src = `/${$('#pagina').value}.html?editar=1&t=${Date.now()}`; };
window.addEventListener('message', e => {
  if (e.origin !== location.origin || e.data !== 'pronta') return;
  doc = frame.contentDocument;
  doc.body.dataset.editando = '1';
  doc.querySelectorAll('[data-edit]').forEach(r => { r.contentEditable = 'true'; r.addEventListener('input', () => dirty.add(r.dataset.edit)); });
  doc.querySelectorAll('[data-profile-managed]').forEach(r => { r.contentEditable = 'false'; r.setAttribute('aria-label', 'Perfis editados na aba Pessoas e murais do admin'); });
  doc.addEventListener('click', ev => {
    if (ev.target.closest('a,summary')) ev.preventDefault();
    if (ev.target.closest('[data-profile-managed]')) { ev.preventDefault(); say('Edite estes perfis na aba “Pessoas e murais”.'); return; }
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
  if (selected.closest('[data-profile-managed]')) return say('Edite estes perfis na aba “Pessoas e murais”.');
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
const PEOPLE = { equipe: 'Equipe', mentora: 'Mentoras', mentorada: 'Mentoradas' };
const NAMES = { title: 'Título', summary: 'Resumo', concept: 'Conceito', steps: 'Passos (um por linha)', delivery: 'Entrega', support: 'Como a mentora apoia', published: 'Publicar formulário nesta área', date: 'Data (AAAA-MM-DD)', start: 'Início', end: 'Fim', time: 'Horário', speaker: 'Convidada', meeting_url: 'Link do encontro', url: 'Link', release_date: 'Data prevista (não publica sozinho)', audience: 'Público (mentora ou mentorada)', description: 'Descrição', classroom_url: 'Link do Classroom', mentors: 'Mural de mentoras' };
function field(name, value) {
  const label = esc(NAMES[name] || name);
  const type = typeof value === 'boolean' ? 'bool' : Array.isArray(value) && value.every(x => typeof x === 'string') ? 'list' : value && typeof value === 'object' ? 'json' : typeof value === 'number' ? 'num' : name === 'release_date' ? 'date' : name === 'url' ? 'url' : 'text';
  const attr = `name="${esc(name)}" data-tipo="${type}"`;
  if (type === 'bool') return `<label>${label}<select ${attr}><option value="true"${value ? ' selected' : ''}>sim</option><option value="false"${value ? '' : ' selected'}>não</option></select></label>`;
  const text = type === 'list' ? value.join('\n') : type === 'json' ? JSON.stringify(value, null, 2) : value ?? '';
  if (type === 'date' || type === 'url') return `<label>${label}<input type="${type}" ${attr} value="${esc(text)}"></label>`;
  return `<label>${label}<textarea ${attr} rows="${String(text).length > 90 || type !== 'text' ? 5 : 1}">${esc(text)}</textarea></label>`;
}

const CAMPOS = {
  semanas: ['title', 'summary', 'concept', 'steps', 'delivery', 'support', 'start', 'end', 'published', 'classroom_url', 'materials_url'],
  agenda: ['title', 'kind', 'date', 'time', 'speaker', 'speaker_status', 'theme', 'description', 'audience', 'visible', 'card_color', 'meeting_url', 'accept_interest'],
  formularios: ['release_date', 'url', 'published']
};
const ROTULOS = Object.assign({}, NAMES, { kind: 'Tipo de encontro', description: 'Descrição', accept_interest: 'Aceitar propostas de mentoras neste encontro', speaker_status: 'Status da convidada', audience: 'Onde o evento aparece', visible: 'Publicado nos painéis', card_color: 'Cor do card público', theme: 'Tema', time: 'Horário (ex.: 19h (Brasília))', date: 'Data', meeting_url: 'Link do encontro', classroom_url: 'Link do Classroom desta semana', materials_url: 'Link dos materiais desta semana', summary: 'Resumo', concept: 'Conceito', steps: 'Passos (um por linha)', delivery: 'Entrega', support: 'Como a mentora apoia', published: 'Publicada no painel', start: 'Início (AAAA-MM-DD)', end: 'Fim (AAAA-MM-DD)', release_date: 'Data prevista (só informativa)', url: 'Link oficial do formulário (forms.gle)' });
function nice(name, value) {
  const label = esc(ROTULOS[name] || name);
  const tipo = name === 'audience' ? 'audience' : name === 'card_color' ? 'color' : typeof value === 'boolean' ? 'bool' : Array.isArray(value) && value.every(x => typeof x === 'string') ? 'list' : value && typeof value === 'object' ? 'json' : typeof value === 'number' ? 'num' : /(^start$|^end$|release_date|^date$)/.test(name) ? 'date' : /url$/.test(name) ? 'url' : 'text';
  const attr = `name="${esc(name)}" data-tipo="${tipo}"`;
  if (tipo === 'json') return '';
  if (tipo === 'audience') return `<label>${label}<select ${attr}><option value="todas"${value === 'todas' || !value ? ' selected' : ''}>Todas as participantes (privado)</option><option value="publico"${value === 'publico' ? ' selected' : ''}>Público geral</option><option value="mentora"${value === 'mentora' ? ' selected' : ''}>Somente mentoras</option><option value="mentorada"${value === 'mentorada' ? ' selected' : ''}>Somente mentoradas</option></select></label>`;
  if (tipo === 'color') return `<label>${label}<select ${attr}><option value=""${!value ? ' selected' : ''}>Automática (alternada)</option><option value="amarelo"${value === 'amarelo' ? ' selected' : ''}>Amarelo</option><option value="lavanda"${value === 'lavanda' ? ' selected' : ''}>Lavanda</option><option value="menta"${value === 'menta' ? ' selected' : ''}>Verde-água</option><option value="rosa"${value === 'rosa' ? ' selected' : ''}>Rosa</option><option value="branco"${value === 'branco' ? ' selected' : ''}>Branco</option></select></label>`;
  if (tipo === 'bool') return `<label class="check"><input type="checkbox" ${attr}${value ? ' checked' : ''}> ${label}</label>`;
  const text = tipo === 'list' ? value.join('\n') : value ?? '';
  if (tipo === 'date') return `<label>${label}<input type="date" ${attr} value="${esc(text)}"></label>`;
  if (tipo === 'url') return `<label>${label}<input type="url" ${attr} value="${esc(text)}"></label>`;
  if (tipo === 'num') return `<label>${label}<input type="number" ${attr} value="${esc(text)}"></label>`;
  if (tipo === 'list' || String(text).length > 90 || name === 'description' || name === 'summary' || name === 'concept') return `<label class="largo">${label}<textarea ${attr} rows="${tipo === 'list' ? 5 : 4}">${esc(text)}</textarea></label>`;
  return `<label>${label}<input type="text" ${attr} value="${esc(text)}"></label>`;
}
const read = el => { const t = el.dataset.tipo, v = el.value; if (t === 'bool') return el.type === 'checkbox' ? el.checked : v === 'true'; if (t === 'list') return v.split('\n').map(x => x.trim()).filter(Boolean); if (t === 'json') return JSON.parse(v); if (t === 'num') return Number(v); return v === '' ? null : v; };

function profileCard(row, open = false) {
  const val = (key, fallback = '') => row[key] ?? fallback;
  const check = (key, fallback) => (row[key] ?? fallback) ? ' checked' : '';
  const areas = Array.isArray(row.areas) ? row.areas.join(', ') : '';
  const publicStatus = row.public_authorized && row.visible ? 'Visível ao público' : 'Privado até autorização e publicação';
  return `<details class="person-card"${open ? ' open' : ''} data-profile-card>
    <summary><span>${esc(row.name || 'Novo perfil')}</span><small>${esc(publicStatus)} · ${esc(PEOPLE[row.audience])}</small></summary>
    <form data-audience="${esc(row.audience)}" data-id="${esc(row.id)}">
      <div class="person-fields">
        <label>Nome<input name="name" maxlength="120" required value="${esc(val('name'))}"></label>
        <label>Função ou vínculo<input name="role" maxlength="160" value="${esc(val('role'))}" placeholder="Ex.: Coordenação"></label>
        <label>Área ou tema<input name="area" maxlength="200" value="${esc(val('area'))}" placeholder="Ex.: Ciências biológicas"></label>
        <label class="wide">Áreas adicionais<textarea name="areas" rows="2" placeholder="Separe por vírgulas">${esc(areas)}</textarea></label>
        <label class="wide">Mini bio<textarea name="bio" maxlength="2000" rows="4" placeholder="Apresente a pessoa em poucas linhas">${esc(val('bio'))}</textarea></label>
        <div class="foto-bloco wide"><div class="profile-image-preview" data-profile-preview aria-live="polite">${String(val('photo_url')||'').startsWith('https://') ? `<img src="${esc(val('photo_url'))}" alt="" loading="lazy">` : '<span>A prévia da foto aparece aqui.</span>'}</div><div><label class="dropzone" data-dropzone tabindex="0"><strong>Enviar foto</strong><small>Arraste uma imagem para cá ou clique para escolher (PNG, JPG ou WEBP)</small><input type="file" accept="image/png,image/jpeg,image/webp" data-profile-photo></label><label>Descrição da foto (texto alternativo)<input name="photo_alt" maxlength="240" value="${esc(val('photo_alt'))}" placeholder="Descreva a imagem para leitores de tela"></label><label>Ou cole um endereço de imagem (https://)<input name="photo_url" type="url" maxlength="1000" value="${esc(val('photo_url'))}" placeholder="https://..."></label></div></div>
        <label>Ordem no mural<input name="sort_order" type="number" min="0" step="1" value="${esc(val('sort_order', 0))}"></label>
      </div>
      <div class="person-flags">
        <label><input name="public_authorized" type="checkbox"${check('public_authorized', false)}> Autorização de publicação registrada para nome, bio e foto</label>
        <label><input name="visible" type="checkbox"${check('visible', false)}> Mostrar no site e no mural do grupo</label>
      </div>
      <div class="person-actions"><button class="forte" type="submit">Salvar perfil</button><button type="button" data-person-delete>Excluir perfil</button></div>
    </form>
  </details>`;
}
function newProfile(audience) {
  const id = crypto.randomUUID();
  const host = document.querySelector(`[data-people-list="${audience}"]`);
  host.insertAdjacentHTML('afterbegin', profileCard({ id, audience, visible: false, public_authorized: false, sort_order: 0 }, true));
  host.querySelector('input[name="name"]')?.focus();
}
function bindProfileCards() {
  document.querySelectorAll('[data-profile-card] form').forEach(form => {
    form.onsubmit = event => {
      event.preventDefault();
      const field = name => form.querySelector(`[name="${name}"]`);
      const areas = field('areas').value.split(/[;,\\n]/).map(x => x.trim()).filter(Boolean);
      const row = {
        id: form.dataset.id,
        audience: form.dataset.audience,
        name: field('name').value.trim(),
        role: field('role').value.trim() || null,
        area: field('area').value.trim() || null,
        areas,
        bio: field('bio').value.trim() || null,
        photo_url: field('photo_url').value.trim() || null,
        photo_alt: field('photo_alt').value.trim() || null,
        public_authorized: field('public_authorized').checked,
        visible: field('visible').checked,
        sort_order: Math.max(0, Number(field('sort_order').value) || 0)
      };
      if (row.photo_url && !row.photo_url.toLowerCase().startsWith('https://')) return say('A foto precisa usar um endereço seguro https://.');
      if (row.photo_url && !row.photo_alt) return say('Descreva a foto para que ela seja acessível.');
      if (row.visible && !row.public_authorized) return say('Marque a autorização antes de mostrar o perfil ao público.');
      run(async () => { await api('/api/admin?tabela=pessoas', 'PUT', { row }); await showPeople(await api('/api/admin?tabela=pessoas')); }, 'Perfil salvo.');
    };
    form.querySelector('[data-person-delete]')?.addEventListener('click', () => {
      if (!confirm('Excluir este perfil? Essa ação remove somente o card de perfil.')) return;
      run(async () => { await api('/api/admin?tabela=pessoas', 'DELETE', { row: { id: form.dataset.id } }); await showPeople(await api('/api/admin?tabela=pessoas')); }, 'Perfil excluído.');
    });
    const preview = form.querySelector('[data-profile-preview]');
    const updatePreview = () => { const value = form.querySelector('[name="photo_url"]').value.trim(); preview.innerHTML = value.startsWith('https://') ? `<img src="${esc(value)}" alt="" loading="lazy">` : '<span>A prévia da imagem aparece aqui.</span>'; };
    form.querySelector('[name="photo_url"]').addEventListener('input', updatePreview);
    const drop = form.querySelector('[data-dropzone]');
    if (drop) { ['dragenter','dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('sobre'); })); ['dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('sobre'); })); drop.addEventListener('drop', e => { const input = drop.querySelector('input'); if (e.dataTransfer.files[0]) { input.files = e.dataTransfer.files; input.dispatchEvent(new Event('change')); } }); }
    form.querySelector('[data-profile-photo]')?.addEventListener('change', event => run(async () => {
      const file = event.target.files[0];
      if (!file) return;
      const alt = form.querySelector('[name="photo_alt"]');
      if (!alt.value.trim()) return say('Escreva a descrição da foto antes de enviar a imagem.');
      const { url } = await api('/api/admin?acao=foto', 'POST', { data: await shrink(file) });
      form.querySelector('[name="photo_url"]').value = url;
      updatePreview();
      event.target.value = '';
    }, 'Foto enviada. Salve o perfil para aplicar.'));
  });
}
async function showPeople(rows) {
  const box = $('#dados');
  const groups = Object.fromEntries(Object.keys(PEOPLE).map(a => [a, rows.filter(r => r.audience === a).sort((x,y) => (x.sort_order||0)-(y.sort_order||0)||String(x.name).localeCompare(String(y.name),'pt-BR'))]));
  box.innerHTML = `<div class="people-intro"><h1>Pessoas e murais</h1><p>Edite os cards da equipe, das mentoras e das mentoradas aqui. Um perfil só aparece publicamente quando a autorização está marcada e a opção de exibição está ligada.</p><p class="people-note">Os 30 perfis de mentoras já existentes foram preservados para revisão nesta área. Como a autorização individual não estava registrada no painel, os perfis ficam privados até a equipe marcar a autorização.</p></div>${Object.entries(PEOPLE).map(([audience,title]) => `<section class="people-group"><div class="people-group-head"><div><h2>${esc(title)}</h2><p>${groups[audience].length ? `${groups[audience].length} perfis cadastrados` : 'Em breve: adicione perfis quando tiver os dados e a autorização.'}</p></div><button class="forte" type="button" data-profile-add="${audience}">Adicionar perfil</button></div><div data-people-list="${audience}">${groups[audience].map(row => profileCard(row)).join('')}</div></section>`).join('')}`;
  box.querySelectorAll('[data-profile-add]').forEach(button => button.onclick = () => newProfile(button.dataset.profileAdd));
  bindProfileCards();
}

async function showData(tab) {
  const box = $('#dados'); box.innerHTML = '';
  const rows = await api(`/api/admin?tabela=${tab}`);
  if (tab === 'pessoas') return showPeople(rows);
  if (tab === 'agenda') box.innerHTML = '<div class="people-intro"><h1>Eventos e agenda</h1><p>Cadastre, edite, oculte ou remova os eventos nesta aba. Para o encontro aparecer na página pública <a href="/eventos.html" target="_blank" rel="noopener">Eventos</a>, marque “Público geral” e mantenha “Publicado nos painéis” ativado. Eventos do programa podem ficar só para mentoras, só para mentoradas ou para os dois grupos.</p><p class="people-note">A data informa quando o encontro acontece; a opção de publicação controla se ele aparece no site ou nos painéis.</p></div>';
  if (tab === 'propostas') { box.innerHTML = rows.map(r => `<details><summary>${esc(r.name)} · ${esc(r.kind)} · ${esc(r.created_at?.slice(0, 10))}</summary><p>${esc(r.email)}</p><p>${esc(r.message)}</p></details>`).join('') || '<p>Nenhuma proposta.</p>'; return; }
  if (tab === 'agenda') rows.push({ _novo: true, content: { id: 'evento-' + Date.now(), date: '', title: '', kind: 'Encontro', week: null, description: '', time: null, speaker: null, speaker_status: 'nao_se_aplica', theme: null, suggested_theme: null, audience: 'todas', card_color: '', meeting_url: null, recording_url: null, accept_interest: false } });
  if (tab === 'formularios') rows.push({ _novo: true, number: 1, audience: 'mentorada', release_date: '', url: '', published: false });
  rows.forEach(row => {
    const flat = tab === 'formularios';
    const data = flat ? Object.fromEntries(Object.entries(row).filter(([k]) => k !== '_novo')) : { ...row.content, ...(tab === 'agenda' ? { id: row.content?.id || row.id, date: row.content?.date || row.event_date || '', visible: row.visible !== false } : {}) };
    const title = row._novo ? '+ Adicionar novo' : tab === 'semanas' ? `Semana ${data.number}: ${data.title}` : tab === 'agenda' ? `${data.title || 'Encontro sem título'}` : flat ? `Formulário ${data.number} · ${data.audience}` : `Configurações: ${row.id}`;
    const d = document.createElement('details');
    const keys = CAMPOS[tab] ? CAMPOS[tab].filter(k => k in data || row._novo || (tab === 'agenda' && ['audience', 'card_color'].includes(k))) : Object.keys(data).filter(k => !FIXED.includes(k));
    const resumo = tab === 'agenda' && !row._novo ? `<span class="resumo-data">${esc(data.date || 'sem data')}</span>` : '';
    d.innerHTML = `<summary><span>${resumo}${esc(title)}</span></summary><form><div class="campos">${keys.map(k => nice(k, data[k] ?? (k === 'audience' ? 'todas' : k === 'published' || k === 'accept_interest' ? false : k === 'visible' ? true : ''))).join('')}</div><div class="acoes"><button class="forte">Salvar</button>${['agenda', 'formularios'].includes(tab) && !row._novo ? '<button type="button" class="apagar">Excluir</button>' : ''}<span class="status" aria-live="polite"></span></div></form>`;
    const build = () => {
      const next = { ...data };
      d.querySelectorAll('[name]').forEach(el => { next[el.name] = read(el); });
      if (flat) { next.number = Number(next.number); next.release_date = next.release_date || null; next.url = next.url || null; return next; }
      if (tab === 'semanas') return { number: row.number, content: next, visible: row.visible ?? true };
      if (tab === 'agenda') { const { visible, ...content } = next; return { id: next.id, event_date: next.date, content, visible: visible !== false }; }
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
  say(''); if (tab === 'pessoas') run(async () => showPeople(await api('/api/admin?tabela=pessoas')), ''); else if (tab === 'materiais') run(() => showMateriais(), ''); else if (tab === 'conteudos') run(() => showConteudos(), ''); else if (tab !== 'site') run(() => showData(tab), '');
});
(async () => {
  const { role } = await api('/api/session');
  if (role !== 'admin') { location.href = '/entrar.html?area=admin'; return; }
  const { theme } = await api('/api/site?slugs=theme');
  Object.entries(theme || {}).forEach(([k, v]) => { const i = document.querySelector(`[data-cor="${k}"]`); if (i) i.value = v.toLowerCase(); });
  load();
})();

/* ---------- Materiais: guias da biblioteca e anexos por semana ---------- */
const https = v => /^https:\/\/\S+$/i.test(String(v || '').trim()) || /^docs\/\S+$/.test(String(v || '').trim());
async function showMateriais() {
  const box = $('#dados');
  const [semanas, geral, cont] = await Promise.all([api('/api/admin?tabela=semanas'), api('/api/admin?tabela=geral'), api('/api/content?area=mentora')]);
  const linha = geral.find(r => r.id === 'program') || { id: 'program', content: {} };
  const guias = [...(linha.content?.guide_catalog || cont.guide_catalog || [])];
  const opcoes = semanas.map(x => `<option value="${Number(x.number)}">Semana ${Number(x.number)} · ${esc(x.content?.title || '')}</option>`).join('');
  box.innerHTML = `<div class="people-intro"><h1>Materiais do programa</h1><p>Adicione, edite ou remova guias da biblioteca e os anexos de cada semana. As mudanças aparecem nos painéis das mentoras e das mentoradas depois de salvas.</p><p class="people-note">Links de anexos precisam começar com https://. Os anexos já existentes em arquivos privados (docs/...) podem ser mantidos como estão.</p></div>
  <details open><summary>Biblioteca de guias <small id="guias-total"></small></summary><div id="guias-lista"></div>
    <form id="guia-novo" class="campos" style="padding-top:12px"><label>Título do guia<input name="title" required maxlength="200" placeholder="Ex.: Guia 5 · Título"></label><label>Link do guia (https://)<input name="url" type="url" required placeholder="https://drive.google.com/..."></label><div class="acoes" style="grid-column:1/-1"><button class="forte" type="submit">Adicionar guia</button><span class="status"></span></div></form></details>
  <details open><summary>Anexos por semana <small>Adicione um anexo a uma semana</small></summary>
    <form id="anexo-novo" class="campos" style="padding-top:12px"><label>Semana<select name="semana">${opcoes}</select></label><label>Nome do anexo<input name="label" required maxlength="160" placeholder="Ex.: Cartão de entrega"></label><label class="largo">Link do anexo (https://)<input name="url" type="url" required placeholder="https://..."></label><div class="acoes" style="grid-column:1/-1"><button class="forte" type="submit">Adicionar anexo</button><span class="status"></span></div></form>
    <div id="anexos-lista"></div></details>`;

  const salvarGuias = (lista, msg) => run(async () => {
    await api('/api/admin?tabela=geral', 'PUT', { row: { id: 'program', content: { ...(linha.content || {}), guide_catalog: lista } } });
    linha.content = { ...(linha.content || {}), guide_catalog: lista };
    guias.splice(0, guias.length, ...lista);
    renderGuias();
  }, msg);
  const renderGuias = () => {
    $('#guias-total').textContent = `${guias.length} ${guias.length === 1 ? 'guia' : 'guias'}`;
    $('#guias-lista').innerHTML = guias.map((g, i) => `<div class="linha-mat"><label>Título<input value="${esc(g.title)}" data-g="${i}" data-campo="title"></label><label>Link<input value="${esc(g.url)}" data-g="${i}" data-campo="url"></label><div class="acoes"><button type="button" data-acao="salvar-guia" data-i="${i}">Salvar</button><button type="button" class="apagar" data-acao="apagar-guia" data-i="${i}">Excluir</button></div></div>`).join('') || '<p class="people-note">Nenhum guia cadastrado ainda.</p>';
  };
  const renderAnexos = () => {
    $('#anexos-lista').innerHTML = semanas.filter(x => (x.content?.files || []).length).map(x => `<details><summary>Semana ${Number(x.number)} · ${esc(x.content.title || '')} <small>${x.content.files.length} anexos</small></summary>${x.content.files.map((f, i) => `<div class="linha-mat"><label>Nome<input value="${esc(f.label)}" data-s="${Number(x.number)}" data-i="${i}" data-campo="label"></label><label>Link<input value="${esc(f.url)}" data-s="${Number(x.number)}" data-i="${i}" data-campo="url"></label><div class="acoes"><button type="button" data-acao="salvar-anexo" data-s="${Number(x.number)}" data-i="${i}">Salvar</button><button type="button" class="apagar" data-acao="apagar-anexo" data-s="${Number(x.number)}" data-i="${i}">Excluir</button></div></div>`).join('')}</details>`).join('') || '<p class="people-note">Nenhum anexo cadastrado.</p>';
  };
  const salvarSemana = (x, files) => api('/api/admin?tabela=semanas', 'PUT', { row: { number: Number(x.number), content: { ...(x.content || {}), files }, visible: x.visible ?? true } });

  $('#guia-novo').onsubmit = e => { e.preventDefault(); const f = e.target; const title = f.title.value.trim(), url = f.url.value.trim();
    if (!https(url)) return say('O link do guia precisa começar com https://.');
    const number = Math.max(0, ...guias.map(g => Number(g.number) || 0)) + 1;
    salvarGuias([...guias, { number, title, url }], 'Guia adicionado à biblioteca.').then(() => f.reset()); };
  $('#anexo-novo').onsubmit = e => { e.preventDefault(); const f = e.target; const x = semanas.find(w => Number(w.number) === Number(f.semana.value)); const label = f.label.value.trim(), url = f.url.value.trim();
    if (!https(url)) return say('O link do anexo precisa começar com https://.');
    run(async () => { const files = [...(x.content?.files || []), { label, url }]; await salvarSemana(x, files); x.content = { ...(x.content || {}), files }; renderAnexos(); f.reset(); }, 'Anexo adicionado à semana.'); };
  box.dataset.materiais = '1';
  window._materiais = { guias, semanas, salvarGuias, salvarSemana, renderGuias, renderAnexos, linha };
  renderGuias(); renderAnexos();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-acao]'); if (!b || !window._materiais) return;
  const M = window._materiais, a = b.dataset.acao;
  if (a === 'salvar-guia' || a === 'apagar-guia') {
    const i = Number(b.dataset.i);
    if (a === 'apagar-guia') { if (!confirm('Excluir este guia da biblioteca?')) return; return M.salvarGuias(M.guias.filter((_, k) => k !== i), 'Guia excluído.'); }
    const cur = [...M.guias]; const title = document.querySelector(`[data-g="${i}"][data-campo="title"]`).value.trim(), url = document.querySelector(`[data-g="${i}"][data-campo="url"]`).value.trim();
    if (!title || !https(url)) return say('Preencha o título e um link https://.');
    cur[i] = { ...cur[i], title, url }; return M.salvarGuias(cur, 'Guia salvo.');
  }
  if (a === 'salvar-anexo' || a === 'apagar-anexo') {
    const x = M.semanas.find(w => Number(w.number) === Number(b.dataset.s)); const i = Number(b.dataset.i);
    if (a === 'apagar-anexo') { if (!confirm('Excluir este anexo?')) return; return run(async () => { const files = (x.content.files || []).filter((_, k) => k !== i); await M.salvarSemana(x, files); x.content.files = files; M.renderAnexos(); }, 'Anexo excluído.'); }
    const label = document.querySelector(`[data-s="${x.number}"][data-i="${i}"][data-campo="label"]`).value.trim(), url = document.querySelector(`[data-s="${x.number}"][data-i="${i}"][data-campo="url"]`).value.trim();
    if (!label || !https(url)) return say('Preencha o nome e um link https:// para o anexo.');
    return run(async () => { const files = [...(x.content.files || [])]; files[i] = { ...files[i], label, url }; await M.salvarSemana(x, files); x.content.files = files; M.renderAnexos(); }, 'Anexo salvo.');
  }
});

/* ---------- Conteúdos do site: blocos editáveis e links ---------- */
const CONT_CAMPOS = {
  timeline: { t: 'Linha do tempo', item: 'Marco', campos: [['year', 'Ano'], ['title', 'Título'], ['text', 'Texto', 1]] },
  noticias: { t: 'Notícias sobre mulheres na ciência', item: 'Notícia', campos: [['title', 'Título'], ['date', 'Fonte e data'], ['text', 'Resumo', 1], ['url', 'Link (https://)']] },
  depoimentos: { t: 'Depoimentos', item: 'Depoimento', campos: [['name', 'Nome'], ['role', 'Função ou vínculo'], ['text', 'Depoimento', 1]] },
  trabalhos: { t: 'Trabalhos publicados', item: 'Trabalho', campos: [['title', 'Título'], ['year', 'Ano'], ['area', 'Área'], ['text', 'Resumo', 1], ['url', 'Link do trabalho (https://)']] },
  areas: { t: 'Áreas de pesquisa (com exemplo de pergunta)', item: 'Área', campos: [['title', 'Área'], ['text', 'Exemplo de pergunta', 1]] },
  science_stats: { t: 'Dados atuais sobre mulheres na ciência', item: 'Indicador', campos: [['value', 'Percentual ou valor'], ['title', 'Título'], ['text', 'Contexto e relação com o programa', 1], ['source', 'Fonte e ano'], ['url', 'Link oficial (https://)']] },
  edition2025: { t: 'Edição 2025 · publicação e indicadores', item: 'Informação da edição', campos: [['title', 'Título da publicação'], ['publisher', 'Editora'], ['text', 'Descrição', 1], ['url', 'Link da publicação (https://)'], ['applications', 'Número de inscrições (deixe em branco até confirmar)'], ['participants', 'Número de participantes (deixe em branco até confirmar)'], ['published_participants', 'Participantes com publicação (deixe em branco até confirmar)']] }
};
const LINK_CAMPOS = [['site', 'Endereço do site (ex.: pesquisaparaelas.org.br)'], ['email', 'E-mail de contato'], ['instagram', 'Link do Instagram'], ['mentoras_url', 'Endereço do painel das mentoras'], ['mentoradas_url', 'Endereço do painel das mentoradas']];
const itemCont = (k, vals) => `<div class="cont-item" data-c="${k}"><div class="cont-cab"><b class="cont-tit">${esc(vals[CONT_CAMPOS[k].campos[0][0]] || 'Novo item')}</b><span class="cont-botoes"><button type="button" data-cacao="cima" aria-label="Mover para cima">↑</button><button type="button" data-cacao="baixo" aria-label="Mover para baixo">↓</button><button type="button" class="apagar" data-cacao="excluir">Excluir</button></span></div><div class="campos">${CONT_CAMPOS[k].campos.map(([c, rot, grande]) => grande ? `<label class="largo">${esc(rot)}<textarea rows="3" data-campo="${c}">${esc(vals[c] || '')}</textarea></label>` : `<label>${esc(rot)}<input type="text" data-campo="${c}" value="${esc(vals[c] || '')}"></label>`).join('')}</div></div>`;
async function showConteudos() {
  const box = $('#dados');
  const r = await api('/api/site?slugs=conteudos,links');
  const C = r.conteudos && typeof r.conteudos === 'object' ? r.conteudos : {};
  if (!Array.isArray(C.science_stats)) C.science_stats = [
    { value: '52%', title: 'Mulheres nos grupos de pesquisa', text: 'Proporção de mulheres entre pesquisadores vinculados a grupos registrados no Diretório dos Grupos de Pesquisa do CNPq, em 2023.', source: 'CNPq · DGP 2023', url: 'https://www.gov.br/cnpq/pt-br/assuntos/noticias/destaque-em-cti/levantamentos-mostram-ampliacao-e-diversificacao-de-temas-de-interesse-de-pesquisadores-no-brasil/' },
    { value: '35,7%', title: 'Bolsas de produtividade em pesquisa', text: 'Proporção das bolsas de produtividade em pesquisa concedidas a mulheres em 2024. Este indicador mede bolsas, não a participação total na ciência.', source: 'RASEAM 2026 · dados de 2024', url: 'https://www.gov.br/mulheres/pt-br/central-de-conteudos/publicacoes-defeso/raseam-2026_versao_defeso_eleitoral.pdf/@@display-file/file' }
  ];
  if (!Array.isArray(C.edition2025)) C.edition2025 = [
    { title: 'Meninas e Mulheres na Ciência: publicações Pesquisa para Elas 2025 – Volume 2', publisher: 'Wissen Editora', text: 'A publicação reúne trabalhos de estudantes do ensino médio e da graduação, desenvolvidos em colaboração com suas orientadoras.', url: 'https://www.bio10editora.com.br/bio10ed/catalog/book/210', applications: '', participants: '', published_participants: '' }
  ];
  const L = r.links && typeof r.links === 'object' ? r.links : {};
  const blocos = Object.keys(CONT_CAMPOS).map(k => {
    const itens = Array.isArray(C[k]) ? C[k] : [];
    return `<details open data-bloco-admin="${k}"><summary>${esc(CONT_CAMPOS[k].t)} <small>${itens.length} ${itens.length === 1 ? 'item' : 'itens'}${itens.length ? '' : ' · oculto no site'}</small></summary><div class="cont-lista">${itens.map(v => itemCont(k, v)).join('')}</div><div class="acoes"><button type="button" data-cadd="${k}">+ Adicionar ${esc(CONT_CAMPOS[k].item.toLowerCase())}</button></div></details>`;
  }).join('');
  box.innerHTML = `<div class="people-intro"><h1>Conteúdos do site</h1><p>Edite as seções que aparecem no site público. Use ↑ e ↓ para ordenar, Excluir para remover e "Salvar conteúdos" para publicar. Eventos são editados na aba Agenda, onde você define se são públicos ou restritos às participantes. Uma lista vazia some do site.</p><p class="people-note">Os padrões do site continuam valendo enquanto nenhum conteúdo for salvo para uma seção. Indicadores em branco ficam ocultos no site.</p></div>
  <details open><summary>Mensagem sobre acesso às atividades</summary><label class="largo">Texto mostrado no card do Café com Pesquisa<textarea rows="3" data-acesso-conteudo>${esc(C.access_note || 'Informações de acesso são enviadas às participantes pelos canais do programa.')}</textarea></label></details>
  <details open><summary>Endereços e contatos <small>usados pelo rodapé e pelos botões</small></summary><div class="campos" id="links-form" style="padding-top:12px">${LINK_CAMPOS.map(([k, rot]) => `<label>${esc(rot)}<input type="text" data-link-campo="${k}" value="${esc(L[k] || '')}"></label>`).join('')}</div></details>
  ${blocos}
  <div class="barra-salvar"><button class="forte" id="cont-salvar" type="button">Salvar conteúdos</button><span class="status" id="cont-status" aria-live="polite"></span></div>`;
  box.querySelectorAll('[data-cadd]').forEach(b => b.onclick = () => {
    const k = b.dataset.cadd; const vazio = Object.fromEntries(CONT_CAMPOS[k].campos.map(([c]) => [c, '']));
    const det = b.closest('details').querySelector('.cont-lista'); det.insertAdjacentHTML('beforeend', itemCont(k, vazio));
    det.lastElementChild.querySelector('input,textarea')?.focus();
  });
  const coletar = () => {
    const out = {};
    for (const k of Object.keys(CONT_CAMPOS)) {
      out[k] = [...box.querySelectorAll(`.cont-item[data-c="${k}"]`)].map(el => Object.fromEntries([...el.querySelectorAll('[data-campo]')].map(x => [x.dataset.campo, x.value.trim()]))).filter(v => Object.values(v).some(x => x !== ''));
    }
    out.access_note = box.querySelector('[data-acesso-conteudo]')?.value.trim() || '';
    return out;
  };
  box.onclick = e => {
    const b = e.target.closest('[data-cacao]'); if (!b) return;
    const el = b.closest('.cont-item'); const a = b.dataset.cacao;
    if (a === 'excluir') { if (confirm('Excluir este item? Ele sai do site após salvar.')) el.remove(); }
    if (a === 'cima' && el.previousElementSibling) el.previousElementSibling.before(el);
    if (a === 'baixo' && el.nextElementSibling) el.nextElementSibling.after(el);
  };
  box.addEventListener('input', e => { if (e.target.dataset.campo === undefined) return; const it = e.target.closest('.cont-item'); const primeiro = it.querySelector('[data-campo]'); if (e.target === primeiro) it.querySelector('.cont-tit').textContent = e.target.value || 'Novo item'; });
  $('#cont-salvar').onclick = () => run(async () => {
    const conteudos = coletar();
    const links = Object.fromEntries([...box.querySelectorAll('[data-link-campo]')].map(x => [x.dataset.linkCampo, x.value.trim()]));
    for (const k of Object.keys(CONT_CAMPOS)) for (const it of conteudos[k]) { if (Object.values(it).some(v => /^javascript:/i.test(v))) throw new Error('Links javascript: não são permitidos.'); }
    await api('/api/site', 'PUT', { slug: 'conteudos', content: conteudos });
    await api('/api/site', 'PUT', { slug: 'links', content: links });
  }, 'Conteúdos publicados. O site atualiza em instantes.');
}
