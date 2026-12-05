const $ = s => document.querySelector(s);
const say = t => { const el = $('#aviso'); if (el) el.textContent = t; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(path, method = 'GET', body) {
  let r;
  try { r = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) }); }
  catch (error) { console.error('[Admin] Falha de rede na requisição', { path, method, error }); throw new Error(`Erro ao conectar com o servidor: ${error.message || 'verifique sua internet e tente novamente.'}`); }
  if (r.status === 401) { location.href = '/entrar.html?area=admin'; throw new Error('Sua sessão expirou. Entre novamente.'); }
  const raw = await r.text(); let d = {};
  try { d = raw ? JSON.parse(raw) : {}; } catch { d = {}; }
  if (!r.ok) {
    const detail = d.error || raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
    const error = new Error(detail || `Erro HTTP ${r.status} ao salvar.`); error.status = r.status; error.path = path;
    console.error('[Admin] Requisição recusada pelo servidor', { path, method, status: r.status, detail: raw }); throw error;
  }
  return d;
}
const run = async (fn, ok, statusEl = null) => {
  const paint = (message, state = 'info') => { say(message); if (statusEl) { statusEl.textContent = message; statusEl.dataset.state = state; } };
  try { paint('Salvando…', 'pending'); await fn(); paint(ok ?? 'Salvo no banco.', 'success'); }
  catch (error) { console.error('[Admin] Falha na operação de salvamento', error); paint(error.message || 'Erro ao salvar. Consulte o console para ver os detalhes.', 'error'); }
};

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
  let img, objectUrl;
  try {
    if (typeof createImageBitmap === 'function') {
      try { img = await createImageBitmap(file); } catch {}
    }
    if (!img) {
      objectUrl = URL.createObjectURL(file);
      img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Não consegui abrir esta imagem. Tente uma foto em JPG, PNG ou WEBP.'));
        image.src = objectUrl;
      });
    }
    const k = Math.min(1, 1200 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('Este navegador não conseguiu preparar a imagem.');
    ctx.drawImage(img, 0, 0, c.width, c.height);
    let data = c.toDataURL('image/webp', 0.78);
    if (data.length > 3_500_000) data = c.toDataURL('image/webp', 0.62);
    if (data.length > 3_500_000) throw new Error('A foto ainda ficou muito grande. Escolha uma imagem menor e tente novamente.');
    return data;
  } finally {
    img?.close?.();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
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
const NAMES = { title: 'Título', summary: 'Resumo', concept: 'Conceito', steps: 'Passos (um por linha)', delivery: 'Entrega', support: 'Como a mentora apoia', published: 'Ativar publicação programada', date: 'Data (AAAA-MM-DD)', start: 'Início', end: 'Fim', time: 'Horário', speaker: 'Convidada', meeting_url: 'Link do encontro', url: 'Link', release_date: 'Data de liberação', audience: 'Público (mentora ou mentorada)', description: 'Descrição', classroom_url: 'Link do Classroom', mentors: 'Mural de mentoras' };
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
  semanas: ['title', 'summary', 'concept', 'learn', 'steps', 'delivery', 'support', 'start', 'end', 'published', 'classroom_url', 'materials_url', 'publication_title', 'publication_activity', 'publication_support', 'publication_mentor'],
  agenda: ['title', 'kind', 'date', 'time', 'speaker', 'speaker_status', 'theme', 'description', 'audience', 'visible', 'card_color', 'meeting_url', 'accept_interest'],
  formularios: ['number', 'audience', 'release_date', 'close_date', 'url', 'published']
};
const ROTULOS = Object.assign({}, NAMES, { kind: 'Tipo de encontro', description: 'Descrição', accept_interest: 'Aceitar propostas de mentoras neste encontro', speaker_status: 'Status da convidada', audience: 'Onde o evento aparece', visible: 'Publicado nos painéis', card_color: 'Cor do card público', theme: 'Tema', time: 'Horário (ex.: 19h (Brasília))', date: 'Data', meeting_url: 'Link do encontro', classroom_url: 'Link do Classroom desta semana', materials_url: 'Link dos materiais desta semana', summary: 'Resumo', concept: 'Conceito', steps: 'Passos (um por linha)', delivery: 'Entrega', support: 'Como a mentora apoia', learn: 'O que a participante deve compreender', publication_title: 'Título da atividade do Classroom', publication_activity: 'Texto da atividade para publicar', publication_support: 'Material de apoio da atividade', publication_mentor: 'Orientação exclusiva da mentora', published: 'Ativar publicação programada', close_date: 'Data de encerramento', start: 'Início (AAAA-MM-DD)', end: 'Fim (AAAA-MM-DD)', release_date: 'Data de liberação', url: 'Link oficial do formulário (forms.gle)' });
function nice(name, value) {
  const label = esc(ROTULOS[name] || name);
  const tipo = name === 'audience' ? 'audience' : name === 'card_color' ? 'color' : typeof value === 'boolean' ? 'bool' : Array.isArray(value) && value.every(x => typeof x === 'string') ? 'list' : value && typeof value === 'object' ? 'json' : typeof value === 'number' ? 'num' : /(^start$|^end$|release_date|close_date|^date$)/.test(name) ? 'date' : /url$/.test(name) ? 'url' : 'text';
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
  const editions = Array.isArray(row.editions) ? row.editions : [];
  const editionOptions = row.audience === 'equipe' ? '' : `<fieldset class="edition-options wide"><legend>Em quais edições este perfil pode aparecer?</legend><label><input type="checkbox" name="editions" value="2026"${editions.includes('2026') ? ' checked' : ''}> Edição 2026</label><label><input type="checkbox" name="include_future_editions"${row.include_future_editions ? ' checked' : ''}> Próximas edições (a partir de 2027)</label><small>O perfil só aparece se a autorização e a opção de exibição também estiverem ativadas.</small></fieldset>`;
  const publicStatus = row.public_authorized && row.visible ? 'Visível ao público' : 'Privado até autorização e publicação';
  return `<details class="person-card"${open ? ' open' : ''} data-profile-card>
    <summary><span>${esc(row.name || 'Novo perfil')}</span><small>${esc(publicStatus)} · ${esc(PEOPLE[row.audience])}</small></summary>
    <form data-audience="${esc(row.audience)}" data-id="${esc(row.id)}">
      <div class="person-fields">
        <label>Nome<input name="name" maxlength="120" required value="${esc(val('name'))}"></label>
        <label>Função ou vínculo<input name="role" maxlength="160" value="${esc(val('role', row.audience === 'mentora' ? 'Mentora' : ''))}" placeholder="Ex.: Mentora"></label>
        <label>Área ou tema<input name="area" maxlength="200" value="${esc(val('area'))}" placeholder="Ex.: Ciências biológicas"></label>
        <label class="wide">Áreas adicionais<textarea name="areas" rows="2" placeholder="Separe por vírgulas">${esc(areas)}</textarea></label>
        <label class="wide">Mini bio<textarea name="bio" maxlength="2000" rows="4" placeholder="Apresente a pessoa em poucas linhas">${esc(val('bio'))}</textarea></label>
        ${editionOptions}
        <label class="wide">Descrição para o LinkedIn<textarea name="linkedin_description" maxlength="1000" rows="3" placeholder="Como ela gostaria de apresentar sua trajetória profissional">${esc(val('linkedin_description'))}</textarea></label>
        <label>Perfil no LinkedIn<input name="linkedin_url" type="url" maxlength="1000" value="${esc(val('linkedin_url'))}" placeholder="https://www.linkedin.com/in/..."></label>
        <label>E-mail para contato<input name="contact_email" type="email" maxlength="254" value="${esc(val('contact_email'))}" placeholder="nome@email.com"></label>
        <label>Rede social ou perfil<input name="contact_social" maxlength="160" value="${esc(val('contact_social'))}" placeholder="Ex.: @perfil no Instagram"></label>
        <label>Link da rede social<input name="contact_social_url" type="url" maxlength="1000" value="${esc(val('contact_social_url'))}" placeholder="https://..."></label>
        <label class="wide">Projeto de pesquisa já escrito<textarea name="research_project" maxlength="2000" rows="3" placeholder="Título e breve apresentação do projeto, se quiser compartilhar">${esc(val('research_project'))}</textarea></label>
        <label>Link do projeto de pesquisa<input name="research_project_url" type="url" maxlength="1000" value="${esc(val('research_project_url'))}" placeholder="https://..."></label>
        <label class="wide">Experiência como mentora<textarea name="experience" maxlength="2000" rows="3" placeholder="Como foi ou está sendo a experiência dela como mentora">${esc(val('experience'))}</textarea></label>
        <label class="wide">Mensagem para quem está chegando<textarea name="message" maxlength="1500" rows="3" placeholder="Uma mensagem para as novas participantes">${esc(val('message'))}</textarea></label>
        <label>Outro link que deseja compartilhar<input name="external_url" type="url" maxlength="1000" value="${esc(val('external_url'))}" placeholder="https://..."></label>
        <label>Nome do outro link<input name="external_label" maxlength="120" value="${esc(val('external_label'))}" placeholder="Ex.: Portfólio, artigo ou site"></label>
        <div class="foto-bloco wide"><div class="profile-image-preview" data-profile-preview aria-live="polite">${String(val('photo_url')||'').startsWith('https://') ? `<img src="${esc(val('photo_url'))}" alt="" loading="lazy">` : '<span>A prévia da foto aparece aqui.</span>'}</div><div><label class="dropzone" data-dropzone tabindex="0"><strong>Enviar foto</strong><small>Arraste uma imagem para cá ou clique para escolher (JPG, PNG, WEBP ou imagem da galeria)</small><input type="file" accept="image/*" data-profile-photo></label><label>Descrição da foto (texto alternativo)<input name="photo_alt" maxlength="240" value="${esc(val('photo_alt'))}" placeholder="Descreva a imagem para leitores de tela"></label><label>Ou cole um endereço de imagem (https://)<input name="photo_url" type="url" maxlength="1000" value="${esc(val('photo_url'))}" placeholder="https://..."></label></div></div>
        <label>Ordem no mural<input name="sort_order" type="number" min="0" step="1" value="${esc(val('sort_order', 0))}"></label>
      </div>
      <div class="person-flags">
        <label><input name="public_authorized" type="checkbox"${check('public_authorized', false)}> Autorização registrada para publicar estes dados no site: nome, bio, foto, contato, projeto e mensagem</label>
        <label><input name="visible" type="checkbox"${check('visible', false)}> Mostrar no site e no mural do grupo</label>
      </div>
      <p class="profile-save-status wide" data-profile-status role="status" aria-live="polite"></p>
      <div class="person-actions"><button class="forte" type="submit">Salvar perfil</button><button type="button" data-person-delete>Excluir perfil</button></div>
    </form>
  </details>`;
}
function newProfile(audience) {
  const id = crypto.randomUUID();
  const host = document.querySelector(`[data-people-list="${audience}"]`);
  if (!host) { say(`Não encontrei a lista de ${PEOPLE[audience] || 'perfis'}. Atualize a tela e tente novamente.`); return; }
  const maxOrder = [...host.querySelectorAll('[name="sort_order"]')].reduce((max, input) => Math.max(max, Number(input.value) || 0), 0);
  host.insertAdjacentHTML('afterbegin', profileCard({ id, audience, visible: false, public_authorized: false, editions: ['2026'], include_future_editions: false, sort_order: maxOrder + 1 }, true));
  const card = host.querySelector('[data-profile-card]');
  bindProfileCards(card);
  card?.querySelector('input[name="name"]')?.focus();
}
function bindProfileCards(root = document) {
  const forms = new Set();
  if (root?.matches?.('[data-profile-card]')) { const form = root.querySelector('form'); if (form) forms.add(form); }
  root?.querySelectorAll('[data-profile-card] form').forEach(form => forms.add(form));
  forms.forEach(form => {
    if (form.dataset.profileEventsBound === '1') return;
    form.dataset.profileEventsBound = '1';
    form.onsubmit = event => {
      event.preventDefault();
      const status = form.querySelector('[data-profile-status]');
      const report = (message, state = 'error') => { if (status) { status.textContent = message; status.dataset.state = state; } say(message); };
      const field = name => form.querySelector(`[name="${name}"]`);
      const areas = field('areas').value.split(/[;,\n]+/).map(x => x.trim()).filter(Boolean);
      const row = {
        id: form.dataset.id,
        audience: form.dataset.audience,
        name: field('name').value.trim(),
        role: field('role').value.trim() || null,
        area: field('area').value.trim() || null,
        areas,
        editions: [...form.querySelectorAll('[name="editions"]:checked')].map(input => input.value),
        include_future_editions: field('include_future_editions')?.checked || false,
        bio: field('bio').value.trim() || null,
        linkedin_description: field('linkedin_description').value.trim() || null,
        linkedin_url: field('linkedin_url').value.trim() || null,
        contact_email: field('contact_email').value.trim() || null,
        contact_social: field('contact_social').value.trim() || null,
        contact_social_url: field('contact_social_url').value.trim() || null,
        research_project: field('research_project').value.trim() || null,
        research_project_url: field('research_project_url').value.trim() || null,
        experience: field('experience').value.trim() || null,
        message: field('message').value.trim() || null,
        external_url: field('external_url').value.trim() || null,
        external_label: field('external_label').value.trim() || null,
        photo_url: field('photo_url').value.trim() || null,
        photo_alt: field('photo_alt').value.trim() || null,
        public_authorized: field('public_authorized').checked,
        visible: field('visible').checked,
        sort_order: Math.max(0, Number(field('sort_order').value) || 0)
      };
      if (!row.name) { report('O campo Nome é obrigatório.'); field('name').focus(); return; }
      if (row.photo_url && !row.photo_url.toLowerCase().startsWith('https://')) return report('A foto precisa usar um endereço seguro https://.');
      if (row.photo_url && !row.photo_alt) return report('Descreva a foto para que ela seja acessível.');
      if (row.visible && !row.public_authorized) return report('Marque a autorização antes de mostrar o perfil ao público.');
      run(async () => { await api('/api/admin?tabela=pessoas', 'PUT', { row }); await showPeople(await api('/api/admin?tabela=pessoas')); }, 'Perfil salvo. A gravação foi confirmada no Supabase.', status);
    };
    form.addEventListener('invalid', event => { const label = event.target.labels?.[0]?.textContent?.trim() || 'campo obrigatório'; const status = form.querySelector('[data-profile-status]'); const message = `O campo ${label} precisa ser preenchido ou corrigido.`; if (status) { status.textContent = message; status.dataset.state = 'error'; } say(message); }, true);
    form.querySelector('[data-person-delete]')?.addEventListener('click', () => {
      if (!confirm('Excluir este perfil? Essa ação remove somente o card de perfil.')) return;
      run(async () => { await api('/api/admin?tabela=pessoas', 'DELETE', { row: { id: form.dataset.id } }); await showPeople(await api('/api/admin?tabela=pessoas')); }, 'Perfil excluído.');
    });
    const preview = form.querySelector('[data-profile-preview]');
    const updatePreview = () => {
      const value = form.querySelector('[name="photo_url"]').value.trim();
      preview.innerHTML = value.startsWith('https://') ? `<img src="${esc(value)}" alt="" loading="lazy">` : '<span>A prévia da imagem aparece aqui.</span>';
      if (preview.dataset.objectUrl) { URL.revokeObjectURL(preview.dataset.objectUrl); delete preview.dataset.objectUrl; }
    };
    form.querySelector('[name="photo_url"]').addEventListener('input', updatePreview);
    const drop = form.querySelector('[data-dropzone]');
    if (drop) { ['dragenter','dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('sobre'); })); ['dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('sobre'); })); drop.addEventListener('drop', e => { const input = drop.querySelector('input'); if (e.dataTransfer.files[0]) { input.files = e.dataTransfer.files; input.dispatchEvent(new Event('change')); } }); }
    form.querySelector('[data-profile-photo]')?.addEventListener('change', event => run(async () => {
      const file = event.target.files[0];
      if (!file) return;
      const alt = form.querySelector('[name="photo_alt"]');
      if (!alt.value.trim()) alt.value = `Foto de ${form.querySelector('[name="name"]').value.trim() || (form.dataset.audience === 'mentora' ? 'mentora' : 'participante')}`;
      const previewUrl = URL.createObjectURL(file);
      if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl);
      preview.dataset.objectUrl = previewUrl;
      preview.innerHTML = `<img src="${esc(previewUrl)}" alt="Prévia da foto selecionada">`;
      try {
        const { url } = await api('/api/admin?acao=foto', 'POST', { data: await shrink(file) });
        form.querySelector('[name="photo_url"]').value = url;
        updatePreview();
        say('Foto enviada. Agora salve o perfil para aplicar.');
      } finally {
        event.target.value = '';
      }
    }, 'Foto enviada. Salve o perfil para aplicar.'));
  });
}
const CSV_IMPORT_FIELDS = [
  ['siteName','Nome para o site'], ['fullName','Nome completo'], ['email','E-mail de contato'],
  ['participation','Forma de participação'], ['photo','Link da foto'], ['bio','Mini bio'],
  ['area','Áreas principais'], ['additionalAreas','Áreas adicionais'], ['lattes','Lattes'],
  ['research','Tema da pesquisa'], ['edition','Edição'], ['experience','Experiência no programa'], ['message','Mensagem para quem está chegando']
];
const normalizeCSVHeader = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function parseCSV(text) {
  const input = String(text || '').replace(/^\uFEFF/, '');
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.length === 0) quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(value => String(value).trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (quoted) throw new Error('O CSV tem aspas sem fechamento. Exporte novamente como CSV UTF-8.');
  if (cell.length || row.length) { row.push(cell); if (row.some(value => String(value).trim() !== '')) rows.push(row); }
  if (rows.length < 2) throw new Error('O CSV precisa ter cabeçalho e ao menos uma linha de dados.');
  return rows;
}
const headerCandidates = (key, h) => {
  if (key === 'siteName') return h.includes('nome') && (h.includes('site') || h.includes('apareca')) && !h.includes('completo');
  if (key === 'fullName') return h.includes('nome completo');
  if (key === 'email') return h.includes('email') && h.includes('contato');
  if (key === 'participation') return h.includes('participa') && h.includes('pesquisa para elas');
  if (key === 'photo') return h.includes('foto') && (h.includes('site') || h.includes('envie'));
  if (key === 'bio') return h.includes('mini bio');
  if (key === 'area') return h.includes('principais areas de interesse') || (h.includes('area principal') && !h.includes('adicionais'));
  if (key === 'additionalAreas') return h.includes('areas adicionais') || h.includes('outras areas de interesse');
  if (key === 'lattes') return h.includes('lattes');
  if (key === 'research') return h.includes('pesquisa') && (h.includes('tema') || h.includes('titulo'));
  if (key === 'edition') return h.includes('edicao') && h.includes('pesquisa');
  if (key === 'experience') return h.includes('experiencia') && (h.includes('no pesquisa para elas') || h.includes('como mentora'));
  if (key === 'message') return h.includes('mensagem') && (h.includes('deixaria') || h.includes('quem esta chegando'));
  return false;
};
function detectCSVMapping(headers) {
  const normalized = headers.map(normalizeCSVHeader), mapping = {}, ambiguities = [];
  for (const [key] of CSV_IMPORT_FIELDS) {
    const candidates = normalized.map((h,i) => headerCandidates(key,h) ? i : -1).filter(i => i >= 0);
    if (candidates.length === 1) mapping[key] = candidates[0];
    else if (candidates.length > 1) { mapping[key] = null; ambiguities.push({key,candidates}); }
    else mapping[key] = null;
  }
  if (mapping.siteName == null && mapping.fullName != null) mapping.name = mapping.fullName;
  else mapping.name = mapping.siteName;
  const requiredMissing = !Number.isInteger(mapping.name) || !Number.isInteger(mapping.email) || !Number.isInteger(mapping.participation);
  return { mapping, ambiguities, requiredMissing, normalized };
}
const readCSVCell = (row,index) => Number.isInteger(index) ? String(row[index] ?? '').trim() : '';
const emailIsValid = value => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(String(value || '').trim());
const normalizeImportEmail = value => String(value || '').trim().toLowerCase();
const extractDriveFileId = value => {
  try {
    const url = new URL(String(value || '').trim());
    if (!/(^|\.)drive\.google\.com$/.test(url.hostname) && !/(^|\.)docs\.google\.com$/.test(url.hostname)) return '';
    return url.searchParams.get('id') || url.pathname.match(/\/file\/d\/([^/]+)/)?.[1] || '';
  } catch { return ''; }
};
const splitAreas = value => String(value || '').split(/[;,\n]+/).map(v => v.trim()).filter(Boolean);
const importIsProDai = name => {
  const normalizedName = normalizeCSVHeader(name);
  return normalizedName === 'pro dai' || normalizedName.includes('pro dai');
};
function csvMappingPanel(headers, mapping) {
  return `<div class="csv-map-panel"><h3>Confirme as colunas da planilha</h3><p>Há cabeçalhos ambíguos ou campos essenciais sem correspondência. Confira cada campo abaixo; a importação fica pausada até você confirmar.</p><div class="csv-map-grid">${CSV_IMPORT_FIELDS.map(([key,label]) => `<label>${esc(label)}<select data-csv-map-key="${key}"><option value="">Não mapear</option>${headers.map((header,index) => `<option value="${index}"${mapping[key] === index ? ' selected' : ''}>${esc(header || `Coluna ${index + 1}`)}</option>`).join('')}</select></label>`).join('')}</div><button class="forte" type="button" data-csv-confirm-map>Confirmar colunas</button><p class="csv-import-status" data-csv-map-status role="status" aria-live="polite"></p></div>`;
}
function makeImportItems(rows, headers, mapping, existingProfiles) {
  const seen = new Set(), existingMentors = existingProfiles.filter(person => person.audience === 'mentora');
  const items = rows.slice(1).map((row,index) => {
    const get = key => readCSVCell(row,mapping[key]);
    const preferred = get('siteName'), full = get('fullName');
    const name = preferred || full;
    const email = normalizeImportEmail(get('email'));
    const participation = normalizeCSVHeader(get('participation'));
    const edition = get('edition');
    const photo = get('photo');
    const photoId = extractDriveFileId(photo);
    const rowItem = { line:index+2,name,email,edition,photo,photoId,photoStatus:photoId?'Foto no Drive — aguardando envio':photo?'Link de foto não reconhecido':'Sem foto',selected:true,error:'',warning:'',existing:null,record:null };
    if (!name) rowItem.error = 'Nome ausente.';
    else if (importIsProDai(name)) rowItem.error = 'Perfil protegido: Pró Dai não será alterado sem confirmação.';
    else if (!emailIsValid(email)) rowItem.error = 'Informe um único e-mail válido para deduplicação.';
    else if (!participation.includes('mentora')) rowItem.error = 'A linha não está identificada como Mentora.';
    if (email && seen.has(email) && !rowItem.error) rowItem.error = 'E-mail repetido nesta planilha; apenas a primeira linha pode ser importada.';
    if (email) seen.add(email);
    const matches = existingMentors.filter(person => String(person.contact_email || '').toLowerCase().split(/[\s,;]+/).includes(email));
    if (!rowItem.error && matches.some(person => normalizeCSVHeader(person.name) === 'pro dai')) rowItem.error = 'Perfil protegido: Pró Dai não será alterado sem confirmação.';
    else if (!rowItem.error && matches.length > 1) rowItem.error = 'Há mais de um perfil com este e-mail no banco; revise a duplicidade manualmente.';
    else if (!rowItem.error && matches.length === 1) rowItem.existing = matches[0];
    const areaParts = splitAreas(get('area'));
    const additional = splitAreas(get('additionalAreas'));
    const lattesRaw = get('lattes').match(/https?:\/\/[^\s,;]+/i)?.[0]?.replace(/[.)]+$/,'') || '';
    let lattesUrl = '';
    if (lattesRaw) {
      try { const u = new URL(lattesRaw); if (u.protocol === 'https:') lattesUrl = u.href; else if (u.protocol === 'http:' && u.hostname === 'lattes.cnpq.br') { u.protocol = 'https:'; lattesUrl = u.href; } else rowItem.warning = 'Link do Lattes não está em HTTPS e não será salvo.'; } catch { rowItem.warning = 'Link do Lattes inválido; será ignorado.'; }
    }
    const editionText = normalizeCSVHeader(edition);
    const editions = /pesquisa para elas.*2026|2026.*pesquisa para elas/.test(editionText) ? ['2026'] : [];
    const record = {
      name, contact_email:email, role:'Mentora', area:areaParts[0] || '',
      areas:[...areaParts.slice(1),...additional], bio:get('bio'),
      research_project:get('research'), experience:get('experience'), message:get('message'),
      editions, include_future_editions:/2027|proximas edicoes|futuras/.test(editionText),
      lattes_url:lattesUrl
    };
    rowItem.record = record;
    rowItem.editionLabel = editions.includes('2026') ? 'Edição 2026' : edition || 'Sem edição identificada';
    rowItem.selected = !rowItem.error;
    return rowItem;
  });
  const mapped = new Set(Object.values(mapping).filter(Number.isInteger));
  const ignored = headers.map((header,index)=>({header,index})).filter(x=>!mapped.has(x.index)).map(x=>x.header || `Coluna ${x.index+1}`);
  return {items,ignored};
}
function renderImportPreview(tool, state) {
  const preview=tool.querySelector('[data-csv-preview]');
  const ignored = state.ignored.length ? `<div class="csv-import-note"><strong>Colunas detectadas, mas não mapeadas:</strong> ${state.ignored.map(esc).join(' · ')}. A coluna de autorização, se existir, é sempre ignorada; a autorização será marcada manualmente.</div>` : '<div class="csv-import-note">A autorização nunca é importada: todos os perfis serão salvos como rascunho, sem publicação.</div>';
  const rows = state.items.map((item,index)=>`<tr data-csv-row="${index}" class="${item.error?'csv-row-error':''}"><td><input type="checkbox" data-csv-select="${index}"${item.selected?' checked':''}${item.error?' disabled':''} aria-label="Selecionar ${esc(item.name || `linha ${item.line}`)}"></td><td>${esc(item.name || 'Nome ausente')}</td><td>${esc(item.email || 'E-mail ausente')}</td><td>${esc(item.editionLabel || item.edition || 'Sem edição identificada')}</td><td data-csv-photo-status>${esc(item.photoStatus)}${item.warning?`<small>${esc(item.warning)}</small>`:''}</td><td data-csv-row-status>${esc(item.error || (item.existing?'Atualizar perfil existente':'Criar rascunho'))}</td></tr>`).join('');
  tool._csvState = state;
  preview.innerHTML = `<div class="csv-import-head"><h3>Prévia da planilha</h3><p>${state.items.length} linhas. Revise e desmarque as que não quer importar. Nada será publicado automaticamente.</p></div>${ignored}<div class="csv-preview-table-wrap"><table class="csv-preview-table"><thead><tr><th>Importar</th><th>Nome</th><th>E-mail</th><th>Edição</th><th>Foto</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div><div class="csv-import-actions"><button type="button" class="forte" data-csv-import-selected${state.items.some(x=>x.selected&&!x.error)?'':' disabled'}>Importar selecionadas</button><button type="button" data-csv-cancel>Cancelar</button></div><p class="csv-import-status" data-csv-status role="status" aria-live="polite"></p>`;
  preview.hidden = false;
  preview.querySelectorAll('[data-csv-select]').forEach(input => input.addEventListener('change',()=>{
    state.items[Number(input.dataset.csvSelect)].selected = input.checked;
    const button=preview.querySelector('[data-csv-import-selected]');
    if(button)button.disabled=!state.items.some(x=>x.selected&&!x.error);
  }));
  preview.querySelector('[data-csv-cancel]')?.addEventListener('click',()=>{preview.hidden=true;preview.innerHTML='';});
  preview.querySelector('[data-csv-import-selected]')?.addEventListener('click',()=>runCSVImport(tool,state));
}
async function runCSVImport(tool,state) {
  const preview=tool.querySelector('[data-csv-preview]');
  const status=preview.querySelector('[data-csv-status]'), button=preview.querySelector('[data-csv-import-selected]');
  const selected=state.items.filter(item=>item.selected&&!item.error);
  if(!selected.length){status.textContent='Selecione ao menos uma linha válida.';return;}
  button.disabled=true;
  const existingMentors=state.existingProfiles.filter(person=>person.audience==='mentora');
  let nextOrder=Math.max(0,...existingMentors.map(p=>Number(p.sort_order)||0))+1;
  const report={created:0,updated:0,errors:[],photoWarnings:[]};
  for(let n=0;n<selected.length;n++){
    const item=selected[n], rowEl=preview.querySelector(`[data-csv-row="${state.items.indexOf(item)}"]`), rowStatus=rowEl?.querySelector('[data-csv-row-status]'), photoStatus=rowEl?.querySelector('[data-csv-photo-status]');
    status.textContent=`Importando linha ${n+1} de ${selected.length}: ${item.name}…`;
    if(rowStatus)rowStatus.textContent='Salvando rascunho…';
    const old=item.existing;
    const id=old?.id||crypto.randomUUID();
    let photoUrl=old?.photo_url||null;
    if(item.photoId){
      if(photoStatus)photoStatus.textContent='Enviando foto do Drive…';
      try{
        const uploaded=await api('/api/admin?acao=foto-drive','POST',{drive_url:item.photo,profile_id:id});
        photoUrl=uploaded.url;
        if(photoStatus)photoStatus.textContent='Foto enviada ao armazenamento.';
      }catch(error){
        const message=error.message||'Não foi possível baixar a foto.';
        if(photoStatus)photoStatus.textContent=`Falha na foto; perfil seguirá sem nova foto. ${message}`;
        report.photoWarnings.push(`${item.name}: ${message}`);
      }
    }else if(item.photo && /^https:\/\//i.test(item.photo)) photoUrl=item.photo;
    else if(item.photo){ if(photoStatus)photoStatus.textContent='Link de foto inválido; perfil será salvo sem nova foto.'; report.photoWarnings.push(`${item.name}: link de foto não reconhecido.`); }
    const r=item.record;
    const row={
      ...(old||{}),id,audience:'mentora',name:r.name,role:r.role,
      area:r.area||old?.area||null,areas:r.areas.length?r.areas:(old?.areas||[]),
      bio:r.bio||old?.bio||null,
      contact_email:r.contact_email,
      research_project:r.research_project||old?.research_project||null,
      experience:r.experience||old?.experience||null,
      message:r.message||old?.message||null,
      external_url:r.lattes_url||old?.external_url||null,
      external_label:r.lattes_url?'Lattes':(old?.external_label||null),
      editions:r.editions.length?r.editions:(old?.editions||[]),
      include_future_editions:r.include_future_editions||old?.include_future_editions||false,
      photo_url:photoUrl,photo_alt:photoUrl?`Foto de ${r.name}`:(old?.photo_alt||`Foto de ${r.name}`),
      sort_order:nextOrder,public_authorized:false,visible:false
    };
    try{
      await api('/api/admin?tabela=pessoas','PUT',{row});
      if(old)report.updated++;else report.created++;
      nextOrder++;
      item.result=old?'Atualizado como rascunho':'Criado como rascunho';
      if(rowStatus)rowStatus.textContent=item.result;
    }catch(error){
      const message=error.message||'Falha ao gravar no banco.';
      report.errors.push(`Linha ${item.line} (${item.name}): ${message}`);
      if(rowStatus)rowStatus.textContent=`Erro: ${message}`;
    }
  }
  status.textContent='Importação concluída. Atualizando a lista…';
  try{
    const fresh=await api('/api/admin?tabela=pessoas');
    await showPeople(fresh,report);
  }catch(error){
    console.error('[Pessoas e murais] Não foi possível atualizar a lista após importar.',error);
    const errors=report.errors;
    preview.innerHTML=`<div class="csv-import-report"><h3>Importação concluída</h3><p>Criados: ${report.created} · Atualizados: ${report.updated} · Com erro: ${errors.length}</p>${errors.length?`<ul>${errors.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${report.photoWarnings.length?`<h4>Fotos com aviso</h4><ul>${report.photoWarnings.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}<p>A lista atual não recarregou: ${esc(error.message)}</p></div>`;
  }
}
function bindCSVImporters(root, allProfiles) {
  root.querySelectorAll('[data-csv-tool]').forEach(tool=>{
    const trigger=tool.closest('.people-group')?.querySelector('[data-csv-trigger]'), fileInput=tool.querySelector('[data-csv-file]');
    trigger?.addEventListener('click',()=>fileInput?.click());
    fileInput?.addEventListener('change',async event=>{
      const file=event.target.files?.[0]; event.target.value='';
      if(!file)return;
      if(!/\.csv$/i.test(file.name)&&file.type!=='text/csv'){const preview=tool.querySelector('[data-csv-preview]');preview.hidden=false;preview.innerHTML='<p class="csv-import-status" role="alert">Escolha um arquivo CSV exportado da planilha.</p>';return;}
      if(file.size>10*1024*1024){const preview=tool.querySelector('[data-csv-preview]');preview.hidden=false;preview.innerHTML='<p class="csv-import-status" role="alert">O CSV excede 10 MB. Exporte uma planilha menor.</p>';return;}
      let parsed;
      try{parsed=parseCSV(await file.text());}catch(error){const preview=tool.querySelector('[data-csv-preview]');preview.hidden=false;preview.innerHTML=`<p class="csv-import-status" role="alert">${esc(error.message)}</p>`;return;}
      const headers=parsed[0].map(value=>String(value||'').trim());
      const detected=detectCSVMapping(headers);
      const state={headers,rows:parsed,mapping:detected.mapping,existingProfiles:allProfiles.filter(person=>person.audience==='mentora'),ignored:[],items:[]};
      const needsConfirmation=detected.ambiguities.length>0||detected.requiredMissing;
      if(needsConfirmation){
        const preview=tool.querySelector('[data-csv-preview]');preview.innerHTML=csvMappingPanel(headers,detected.mapping);preview.hidden=false;
        const panel=preview.querySelector('.csv-map-panel');
        const notes=detected.ambiguities.map(a=>`${CSV_IMPORT_FIELDS.find(x=>x[0]===a.key)?.[1]}: ${a.candidates.map(i=>headers[i]).join(' / ')}`);
        if(detected.requiredMissing)notes.push('Campos obrigatórios para importar: nome, e-mail e forma de participação.');
        panel.querySelector('p').insertAdjacentHTML('afterend',`<p class="csv-map-warning">${notes.map(esc).join('<br>')}</p>`);
        panel.querySelector('[data-csv-confirm-map]').addEventListener('click',()=>{
          const map={};panel.querySelectorAll('[data-csv-map-key]').forEach(select=>{const value=select.value;map[select.dataset.csvMapKey]=value===''?null:Number(value);});
          map.name=map.siteName!=null?map.siteName:map.fullName;
          if(map.name==null||map.email==null||map.participation==null){panel.querySelector('[data-csv-map-status]').textContent='Selecione uma coluna de nome, e-mail e participação.';return;}
          state.mapping=map;
          const result=makeImportItems(parsed,headers,map,state.existingProfiles);state.items=result.items;state.ignored=result.ignored;
          renderImportPreview(tool,state);
        });
        return;
      }
      const result=makeImportItems(parsed,headers,detected.mapping,state.existingProfiles);
      state.items=result.items;state.ignored=result.ignored;
      renderImportPreview(tool,state);
    });
  });
}
function importReportHTML(report) {
  if(!report)return '';
  return `<div class="csv-import-report" role="status"><h3>Relatório da importação</h3><p>Criados: <strong>${report.created}</strong> · Atualizados: <strong>${report.updated}</strong> · Com erro: <strong>${report.errors.length}</strong></p>${report.errors.length?`<h4>Erros</h4><ul>${report.errors.map(error=>`<li>${esc(error)}</li>`).join('')}</ul>`:''}${report.photoWarnings.length?`<h4>Fotos com falha ou aviso</h4><ul>${report.photoWarnings.map(error=>`<li>${esc(error)}</li>`).join('')}</ul>`:''}<p>Os perfis importados ficaram como rascunho, sem autorização e sem exibição pública.</p></div>`;
}

async function showPeople(rows, importReport = null) {
  const box = $('#dados');
  const groups = Object.fromEntries(Object.keys(PEOPLE).map(a => [a, rows.filter(r => r.audience === a).sort((x,y) => (x.sort_order||0)-(y.sort_order||0)||String(x.name).localeCompare(String(y.name),'pt-BR'))]));
  box.innerHTML = `<div class="people-intro"><h1>Pessoas e murais</h1><p>Cadastre a equipe, as mentoras e as mentoradas individualmente. Preencha os dados que cada pessoa quiser compartilhar; a foto mostra uma prévia logo após a seleção. O perfil público só aparece quando a autorização está marcada e a opção de exibição está ligada.</p><p class="people-note">Os dados de contato, projetos e mensagens também serão exibidos no perfil público quando você autorizar e publicar.</p></div>${importReportHTML(importReport)}${Object.entries(PEOPLE).map(([audience,title]) => `<section class="people-group"><div class="people-group-head"><div><h2>${esc(title)}</h2><p>${groups[audience].length ? `${groups[audience].length} perfis cadastrados` : 'Nenhum perfil cadastrado. Adicione cada pessoa individualmente.'}</p></div><div class="people-group-actions">${audience === 'mentora' ? '<button class="csv-import-trigger" type="button" data-csv-trigger>Importar planilha (CSV)</button>' : ''}<button class="forte" type="button" data-profile-add="${audience}">Adicionar perfil</button></div></div>${audience === 'mentora' ? '<div class="csv-import-tool" data-csv-tool><input type="file" accept=".csv,text/csv" data-csv-file hidden><div class="csv-import-preview" data-csv-preview hidden></div></div>' : ''}<div data-people-list="${audience}">${groups[audience].map(row => profileCard(row)).join('')}</div></section>`).join('')}`;
  box.querySelectorAll('[data-profile-add]').forEach(button => button.onclick = () => newProfile(button.dataset.profileAdd));
  bindProfileCards();
  bindCSVImporters(box, rows);
}

const PANEL_COPY_FIELDS = [{"group":"Visão geral","fields":[["mentoras.menu.inicio","Texto do menu: visão geral","Visão geral"],["mentoras.home.title","Título da página inicial das mentoras","Uma jornada de pesquisa. Muitas formas de apoiar."],["mentoras.home.intro","Texto de abertura das mentoras","Veja o que as meninas já conheceram, o que vem pela frente e como sua presença pode fazer diferença em cada etapa."],["mentoradas.menu.inicio","Texto do menu: visão geral","Visão geral"],["mentoradas.home.title","Título da página inicial das mentoradas","Sua pesquisa começa com uma pergunta."],["mentoradas.home.intro","Texto de abertura das mentoradas","Aqui você encontra o percurso, os encontros, os formulários e os materiais do programa."],["mentoradas.home.access_title","Título dos atalhos das mentoradas","Materiais, entregas e comunidade"],["mentoradas.home.access_intro","Explicação dos atalhos das mentoradas","Os enunciados e as entregas oficiais ficam no Classroom. Use os atalhos para chegar rapidamente ao que precisa."]]},{"group":"Percurso das semanas","fields":[["mentoras.menu.percurso","Texto do menu: percurso das mentoras","Percurso das semanas"],["mentoras.percurso.title","Título do percurso das mentoras","Percurso das semanas"],["mentoras.percurso.intro","Introdução do percurso das mentoras","Acompanhe o que já foi publicado e o que vem pela frente."],["mentoradas.menu.percurso","Texto do menu: percurso das mentoradas","Percurso das semanas"],["mentoradas.percurso.title","Título do percurso das mentoradas","Semanas de pesquisa"],["mentoradas.percurso.intro","Introdução do percurso das mentoradas","As semanas são liberadas conforme o calendário. Abra uma etapa disponível para ver orientações e materiais."],["mentoras.percurso.intro","Introdução do percurso das mentoras","Veja o que foi apresentado, o que foi pedido para entregar e como apoiar cada etapa. Nas semanas seguintes, acompanhe como o mesmo Plano de Pesquisa vai se desenvolvendo."]]},{"group":"Mural","fields":[["mentoras.menu.mural","Texto do menu: mural das mentoras","Mural de mentoras"],["mentoras.mural.title","Título do mural das mentoras","Nossa rede de mentoras"],["mentoras.mural.intro","Introdução do mural das mentoras","Vamos conhecer melhor cada trajetória."],["mentoradas.menu.mural","Texto do menu: mural das pesquisadoras","Mural das pesquisadoras"],["mentoradas.mural.title","Título do mural das mentoradas","Mural das pesquisadoras"],["mentoradas.mural.intro","Introdução do mural das mentoradas","Este espaço reúne apenas perfis cuja autorização de publicação foi registrada pela equipe."],["mentoras.mural.intro","Introdução do mural das mentoras","Um espaço para conhecer quem faz parte desta edição e as áreas de estudo que se encontram no programa."]]},{"group":"Agenda","fields":[["mentoras.menu.agenda","Texto do menu: agenda das mentoras","Agenda de encontros"],["mentoras.agenda.intro","Introdução da agenda das mentoras","Consulte os eventos, as datas e os links disponíveis para a turma."],["mentoradas.menu.agenda","Texto do menu: agenda das mentoradas","Agenda de encontros"],["mentoradas.agenda.title","Título da agenda das mentoradas","Agenda de encontros"],["mentoradas.agenda.intro","Introdução da agenda das mentoradas","Consulte as datas e abra o link do encontro quando ele estiver disponível."]]},{"group":"Formulários","fields":[["mentoras.menu.formularios","Texto do menu: formulários das mentoras","Formulários obrigatórios"],["mentoras.formularios.title","Título dos formulários das mentoras","Formulários das mentoras"],["mentoras.formularios.intro","Introdução dos formulários das mentoras","Esta área reúne os formulários de acompanhamento das mentoras. A data é uma referência; a publicação pela equipe controla quando o link aparece."],["mentoras.formularios.notice","Orientação destacada dos formulários das mentoras","Uma pausa para contar como está o percurso. Reserve um momento para responder com sinceridade sobre avanços, dificuldades e apoio necessário. As datas informadas são apenas referências."],["mentoradas.menu.formularios","Texto do menu: formulários das mentoradas","Formulários obrigatórios"],["mentoradas.formularios.title","Título dos formulários das mentoradas","Formulários obrigatórios"],["mentoradas.formularios.intro","Introdução dos formulários das mentoradas","Os formulários aparecem aqui quando a equipe publica o link. A data prevista, quando existe, é apenas uma referência e não libera o formulário."]]},{"group":"Apoio e materiais das mentoras","fields":[["mentoras.menu.apoio","Texto do menu: como posso apoiar?","Como posso apoiar?"],["mentoras.apoio.title","Título da página de apoio","Como posso apoiar?"],["mentoras.apoio.intro","Introdução da página de apoio","Sua experiência pode tornar a pesquisa mais compreensível e menos solitária."],["mentoras.apoio.step1","Passo 1: título","Entenda a etapa"],["mentoras.apoio.step1_text","Passo 1: texto","Abra a semana para conhecer o objetivo, a atividade e o que a menina está construindo. Ela não precisa dominar tudo antes da conversa."],["mentoras.apoio.step2","Passo 2: título","Comece pelo que ela entendeu"],["mentoras.apoio.step2_text","Passo 2: texto","Peça que explique a ideia com suas palavras. Escute o que desperta interesse e onde apareceu dificuldade."],["mentoras.apoio.step3","Passo 3: título","Escolham um próximo passo possível"],["mentoras.apoio.step3_text","Passo 3: texto","Uma pergunta de esclarecimento, uma fonte para explorar ou um ajuste na rotina pode destravar o trabalho."],["mentoras.apoio.step4","Passo 4: título","Registrem o combinado"],["mentoras.apoio.step4_text","Passo 4: texto","A menina pode anotar decisões e dúvidas no diário de bordo. O envio das atividades continua no Classroom."],["mentoras.apoio.support_title","Título do card de apoio","A mentoria é um apoio"],["mentoras.apoio.support_text","Texto do card de apoio","Você não precisa dar notas, corrigir cada texto, reescrever o projeto ou autorizar a entrega. A menina preserva sua autoria."],["mentoras.apoio.support_context","Texto complementar do card de apoio","Os materiais antigos usam “validação”. A orientação atual da coordenação é apoiar a compreensão, sem transformar a mentora em uma etapa obrigatória de aprovação."],["mentoras.apoio.team_title","Título do card: quando procurar a equipe","Quando levar a dúvida à equipe"],["mentoras.apoio.team_text","Texto do card: quando procurar a equipe","Quando faltar material, houver dificuldade persistente de acesso ou a dúvida ultrapassar sua área. Coleta com pessoas exige conversar sobre ética, autorizações e viabilidade antes de começar."],["mentoras.apoio.questions_title","Título das frases para conversa","Frases para começar a conversa"],["mentoras.apoio.question1","Frase de conversa 1","Qual parte da atividade fez sentido para você?"],["mentoras.apoio.question2","Frase de conversa 2","O que está mais difícil neste momento?"],["mentoras.apoio.question3","Frase de conversa 3","Qual é o menor próximo passo que cabe na sua semana?"],["mentoras.apoio.notice","Aviso de limites e acolhimento","Acolher não significa exigir que a menina conte questões pessoais. Combinem disponibilidade e respeitem os limites da dupla."]]},{"group":"Materiais","fields":[["mentoras.menu.materiais","Texto do menu: materiais das mentoras","Materiais do programa"],["mentoras.materiais.title","Título dos materiais das mentoras","Materiais do programa"],["mentoras.materiais.intro","Introdução dos materiais das mentoras","Consulte os roteiros e os cartões preparados. As versões oficiais das atividades, anexos e entregas devem ficar no Classroom."],["mentoradas.menu.materiais","Texto do menu: materiais das mentoradas","Materiais do programa"],["mentoradas.materiais.title","Título dos materiais das mentoradas","Materiais do programa"],["mentoradas.materiais.intro","Introdução dos materiais das mentoradas","Os anexos oficiais ficam organizados por semana. Os guias abaixo seguem os links de referência já cadastrados."],["mentoradas.menu.diario","Texto do menu: caderno de bordo","Caderno de bordo"],["mentoradas.diario.title","Título do caderno de bordo","Anotações de pesquisa"],["mentoradas.diario.intro","Introdução do caderno de bordo","Use este espaço para guardar ideias e dúvidas. As anotações ficam somente neste navegador e neste dispositivo; não são enviadas ao programa."]]}];
PANEL_COPY_FIELDS.push({ group: 'FAQ das mentoras', fields: [["mentoras.faq.title","Título do FAQ das mentoras","Perguntas frequentes"],["mentoras.faq.intro","Introdução do FAQ","Respostas rápidas sobre o painel, a mentoria, o calendário e as atividades."],["mentoras.faq.q1","Pergunta 1","Quando será o próximo tira-dúvidas?"],["mentoras.faq.a1","Resposta 1","O encontro ao vivo será no sábado, 5 de dezembro, às 19h (horário de Brasília), e será gravado. Depois, a equipe compartilhará a gravação."],["mentoras.faq.q2","Pergunta 2","Qual é o papel da mentora?"],["mentoras.faq.a2","Resposta 2","A mentoria é um espaço de confiança, conversa e apoio. Vocês podem dialogar sobre as atividades, ajudar a pensar adaptações possíveis, acolher dúvidas e conversar sobre carreira. Não é necessário transformar todo encontro em uma aula ou dedicar a conversa apenas à atividade da semana."],["mentoras.faq.q3","Pergunta 3","Quem corrige as atividades?"],["mentoras.faq.a3","Resposta 3","A equipe do programa acompanha e corrige as entregas. A mentora pode ajudar a participante a compreender a proposta e pensar próximos passos, sem precisar corrigir ou aprovar o trabalho."],["mentoras.faq.q4","Pergunta 4","O que fazer no primeiro encontro com a mentorada?"],["mentoras.faq.a4","Resposta 4","Use o primeiro encontro para se conhecerem, conversar sobre interesses e expectativas, combinar uma forma de comunicação confortável e entender que tipo de apoio seria útil. Não é preciso começar cobrando uma atividade."],["mentoras.faq.q5","Pergunta 5","Como conciliar o calendário com os encontros?"],["mentoras.faq.a5","Resposta 5","O percurso do painel ajuda a localizar a etapa atual; as instruções e entregas oficiais ficam no Classroom e nos avisos da coordenação. Se as datas parecerem apertadas ou conflitantes, conversem com a equipe antes de acelerar ou mudar o cronograma."],["mentoras.faq.q6","Pergunta 6","Haverá formulários semanais após cada encontro?"],["mentoras.faq.a6","Resposta 6","Os formulários de acompanhamento são liberados pela equipe nas datas indicadas no painel. Eles não correspondem necessariamente a um formulário após cada encontro de mentoria. A equipe avisará quando cada formulário estiver disponível."],["mentoras.faq.q7","Pergunta 7","Haverá capacitações para as mentoras?"],["mentoras.faq.a7","Resposta 7","Podemos planejar encontros de capacitação para apoiar a organização dos projetos. A equipe ainda vai avaliar formato e datas; por enquanto, não há uma agenda confirmada."],["mentoras.faq.q8","Pergunta 8","Como agir em pesquisas sobre saúde mental ou outros temas sensíveis?"],["mentoras.faq.a8","Resposta 8","Antes de aplicar questionários ou coletar dados com pessoas, especialmente sobre saúde mental, levem a ideia à coordenação. Pesquisas destinadas à publicação devem considerar avaliação por um Comitê de Ética em Pesquisa. Para o exercício do programa, priorizem recortes simples e viáveis, e aguardem orientação antes de iniciar uma coleta sensível."]] });
async function showPanelCopy() {
  const box = $('#dados');
  const rows = await api('/api/admin?tabela=geral');
  const current = rows.find(r => r.id === 'program') || { id: 'program', content: {} };
  const content = current.content || {};
  const saved = content.panel_copy || {};
  box.innerHTML = '<div class="people-intro"><h1>Textos dos painéis</h1><p>Edite títulos, orientações e textos de cada aba para mentoras e mentoradas. Semanas, atividades, anexos, formulários, encontros, links e perfis são editados nas abas próprias. Um campo vazio mantém o texto padrão. As anotações pessoais do caderno de bordo das mentoradas continuam privadas no dispositivo delas.</p></div>' +
    PANEL_COPY_FIELDS.map(group => '<details open><summary>' + esc(group.group) + '</summary><div class="campos">' + group.fields.map(([key,label,fallback]) => '<label>' + esc(label) + '<textarea rows="2" data-copy="' + esc(key) + '" placeholder="' + esc(fallback) + '">' + esc(saved[key] || '') + '</textarea></label>').join('') + '</div></details>').join('') +
    '<div class="acoes"><button id="salvar-paineis" class="forte">Salvar textos dos painéis</button><span class="status" id="status-paineis" aria-live="polite"></span></div>';
  $('#salvar-paineis').onclick = async () => {
    const next = { ...saved };
    box.querySelectorAll('[data-copy]').forEach(el => { const value = el.value.trim(); if (value) next[el.dataset.copy] = value; else delete next[el.dataset.copy]; });
    await run(async () => { await api('/api/admin?tabela=geral', 'PUT', { row: { id: 'program', content: { ...content, panel_copy: next } } }); }, 'Textos salvos. Os painéis atualizam após recarregar.');
  };
}
async function showFormsAdmin(rows) {
  const box = $('#dados');
  const byKey = new Map(rows.map(r => [`${r.number}:${r.audience}`, r]));
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
  const status = row => {
    if (!row?.published) return ['Rascunho · oculto', 'neutral'];
    if (row.release_date && row.release_date > today) return ['Programado', 'planned'];
    if (row.close_date && row.close_date < today) return ['Encerrado', 'neutral'];
    return ['Liberado', 'active'];
  };
  box.innerHTML = `<div class="people-intro"><h1>Formulários obrigatórios</h1><p>Cadastre cada formulário separadamente para mentoras e mentoradas. Ative a publicação programada, informe quando abre e quando fecha; o link aparece apenas no período definido. Sem data de liberação, ficará disponível assim que ativado. Formulário em rascunho pode ser salvo sem link.</p><p class="people-note">O calendário dos formulários não depende da publicação: alterar a data não libera o formulário. Para ocultar, desative a publicação. A equipe pode atualizar link e datas sem alterar o número ou o público desta entrada.</p></div>` +
  ['mentora','mentorada'].map(audience => `<section class="form-audience"><h2>${audience === 'mentora' ? 'Mentoras' : 'Mentoradas'}</h2><div class="form-admin-grid">` +
  Array.from({length:6}, (_,idx) => {
    const number = idx+1;
    const key = `${number}:${audience}`;
    const original = byKey.get(key);
    const row = original || { number, audience, release_date:'', close_date:'', url:'', published:false };
    const [label, state] = status(row);
    const fields = [
      nice('release_date', row.release_date || ''),
      nice('close_date', row.close_date || ''),
      nice('url', row.url || '')
    ].join('');
    return `<article class="form-admin-card"><header><div><h3>Formulário ${number}</h3><span class="form-status ${state}">${label}</span></div><small>${original ? 'Cadastro existente' : 'Ainda não cadastrado'}</small></header><form data-form-number="${number}" data-form-audience="${audience}"><div class="form-admin-fields">${fields}<label class="check form-publish"><input type="checkbox" name="published" ${row.published ? 'checked' : ''}> Ativar publicação programada no painel de ${audience === 'mentora' ? 'mentoras' : 'mentoradas'}</label></div><div class="acoes"><button class="forte" type="submit">Salvar ${original ? 'alterações' : 'cadastro'}</button><span class="status" aria-live="polite"></span></div></form></article>`;
  }).join('') + `</div></section>`).join('');
  box.querySelectorAll('form[data-form-number]').forEach(form => {
    form.onsubmit = async event => {
      event.preventDefault();
      const statusEl = form.querySelector('.status');
      const row = {
        number: Number(form.dataset.formNumber),
        audience: form.dataset.formAudience,
        release_date: form.querySelector('[name="release_date"]').value || null,
        close_date: form.querySelector('[name="close_date"]').value || null,
        url: form.querySelector('[name="url"]').value.trim() || null,
        published: form.querySelector('[name="published"]').checked
      };
      statusEl.textContent = 'Salvando…';
      try {
        await api('/api/admin?tabela=formularios', 'PUT', { row });
        const savedRows = await api('/api/admin?tabela=formularios');
        await showFormsAdmin(savedRows);
        say(`Formulário ${row.number} de ${row.audience === 'mentora' ? 'mentoras' : 'mentoradas'} salvo.`);
      } catch (error) {
        statusEl.textContent = error.message || 'Não foi possível salvar.';
        say(statusEl.textContent);
      }
    };
  });
}
async function showData(tab) {
  const box = $('#dados'); box.innerHTML = '';
  const rows = await api(`/api/admin?tabela=${tab}`);
  if (tab === 'pessoas') return showPeople(rows);
  if (tab === 'formularios') return showFormsAdmin(rows);
  if (tab === 'semanas') box.innerHTML = '<div class="people-intro"><h1>Semanas e atividades</h1><p>Edite o conteúdo exibido em cada semana, a entrega, os textos do Classroom e os links. A opção “Liberada nos painéis” é manual: as datas organizam o percurso, mas não liberam uma atividade automaticamente.</p></div>';
  
  if (tab === 'agenda') box.innerHTML = '<div class="people-intro"><h1>Eventos e agenda</h1><p>Cadastre, edite, oculte ou remova os eventos nesta aba. Para o encontro aparecer na página pública <a href="/eventos.html" target="_blank" rel="noopener">Eventos</a>, marque “Público geral” e mantenha “Publicado nos painéis” ativado. Eventos do programa podem ficar só para mentoras, só para mentoradas ou para os dois grupos.</p><p class="people-note">A data informa quando o encontro acontece; a opção de publicação controla se ele aparece no site ou nos painéis.</p></div>';
  if (tab === 'propostas') { box.innerHTML = rows.map(r => `<details><summary>${esc(r.name)} · ${esc(r.kind)} · ${esc(r.created_at?.slice(0, 10))}</summary><p>${esc(r.email)}</p><p>${esc(r.message)}</p></details>`).join('') || '<p>Nenhuma proposta.</p>'; return; }
  if (tab === 'agenda') rows.push({ _novo: true, content: { id: 'evento-' + Date.now(), date: '', title: '', kind: 'Encontro', week: null, description: '', time: null, speaker: null, speaker_status: 'nao_se_aplica', theme: null, suggested_theme: null, audience: 'todas', card_color: '', meeting_url: null, recording_url: null, accept_interest: false } });

  rows.forEach(row => {
    const flat = tab === 'formularios';
    const data = flat ? Object.fromEntries(Object.entries(row).filter(([k]) => k !== '_novo')) : { ...row.content, ...(tab === 'semanas' ? { publication_title: row.content?.publication?.title || '', publication_activity: row.content?.publication?.activity || '', publication_support: row.content?.publication?.support || '', publication_mentor: row.content?.publication?.mentor || '' } : {}), ...(tab === 'agenda' ? { id: row.content?.id || row.id, date: row.content?.date || row.event_date || '', visible: row.visible !== false } : {}) };
    const title = row._novo ? '+ Adicionar novo' : tab === 'semanas' ? `Semana ${data.number}: ${data.title}` : tab === 'agenda' ? `${data.title || 'Encontro sem título'}` : flat ? `Formulário ${data.number} · ${data.audience}` : `Configurações: ${row.id}`;
    const d = document.createElement('details');
    const keys = CAMPOS[tab] ? CAMPOS[tab].filter(k => k in data || row._novo || (tab === 'semanas' && k.startsWith('publication_') || tab === 'agenda' && ['audience', 'card_color'].includes(k))) : Object.keys(data).filter(k => !FIXED.includes(k));
    const resumo = tab === 'agenda' && !row._novo ? `<span class="resumo-data">${esc(data.date || 'sem data')}</span>` : '';
    d.innerHTML = `<summary><span>${resumo}${esc(title)}</span></summary><form><div class="campos">${keys.map(k => nice(k, data[k] ?? (k === 'audience' ? 'todas' : k === 'published' || k === 'accept_interest' ? false : k === 'visible' ? true : ''))).join('')}</div><div class="acoes"><button class="forte">Salvar</button>${['agenda', 'formularios'].includes(tab) && !row._novo ? '<button type="button" class="apagar">Excluir</button>' : ''}<span class="status" aria-live="polite"></span></div></form>`;
    const build = () => {
      const next = { ...data };
      d.querySelectorAll('[name]').forEach(el => { next[el.name] = read(el); });
      if (flat) { next.number = Number(next.number); next.release_date = next.release_date || null; next.close_date = next.close_date || null; next.url = next.url || null; return next; }
      if (tab === 'semanas') { const content = { ...next }; const publication = { ...(row.content?.publication || {}) }; for (const [field, key] of [['publication_title','title'],['publication_activity','activity'],['publication_support','support'],['publication_mentor','mentor']]) { const value = String(content[field] || '').trim(); delete content[field]; if (value) publication[key] = value; else delete publication[key]; } if (Object.keys(publication).length) content.publication = publication; else delete content.publication; return { number: row.number, content, visible: row.visible ?? true }; }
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
  say(''); if (tab === 'pessoas') run(async () => showPeople(await api('/api/admin?tabela=pessoas')), ''); else if (tab === 'materiais') run(() => showMateriais(), ''); else if (tab === 'conteudos') run(() => showConteudos(), ''); else if (tab === 'paineis') run(() => showPanelCopy(), ''); else if (tab !== 'site') run(() => showData(tab), '');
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
