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
  semanas: ['title', 'start', 'end', 'published', 'release_on', 'hold', 'summary', 'habilidade', 'preparacao_mentora', 'concept', 'learn', 'steps', 'materials', 'files_text', 'guide_refs_text', 'delivery', 'classroom_url', 'materials_url', 'publication_title', 'publication_activity', 'publication_support', 'publication_mentor', 'support', 'questions', 'action', 'welcome', 'exchange', 'note'],
  agenda: ['title', 'kind', 'date', 'time', 'speaker', 'speaker_status', 'theme', 'description', 'audience', 'visible', 'card_color', 'meeting_url', 'accept_interest'],
  formularios: ['number', 'audience', 'release_date', 'close_date', 'url', 'published']
};
const ROTULOS = Object.assign({}, NAMES, { habilidade: 'Habilidade trabalhada nesta semana (ex.: comunicação, metas)', preparacao_mentora: 'Preparação de 15 minutos para a mentora (aparece só no painel das mentoras)', release_on: 'Liberar sozinha nesta data (opcional)', hold: 'Segurar: não liberar mesmo na data', files_text: 'Anexos desta semana (Nome | link https, um por linha)', guide_refs_text: 'Guias da biblioteca (números separados por vírgula, ex.: 3, 7)', materials: 'Materiais de apoio (um por linha)', questions: 'Perguntas para conduzir a reunião (uma por linha)', action: 'O que fazer nesta semana', welcome: 'Acolhimento', exchange: 'Momento de troca', note: 'Lembrete sobre a atividade',  kind: 'Tipo de encontro', description: 'Descrição', accept_interest: 'Aceitar propostas de mentoras neste encontro', speaker_status: 'Status da convidada', audience: 'Onde o evento aparece', visible: 'Publicado nos painéis', card_color: 'Cor do card público', theme: 'Tema', time: 'Horário (ex.: 19h (Brasília))', date: 'Data', meeting_url: 'Link do encontro', classroom_url: 'Link do Classroom desta semana', materials_url: 'Link dos materiais desta semana', summary: 'Resumo', concept: 'Conceito', steps: 'Passos (um por linha)', delivery: 'Entrega', support: 'Como a mentora apoia', learn: 'O que a participante deve compreender', publication_title: 'Título da atividade do Classroom', publication_activity: 'Texto da atividade para publicar', publication_support: 'Material de apoio da atividade', publication_mentor: 'Orientação exclusiva da mentora', published: 'Ativar publicação programada', close_date: 'Data de encerramento', start: 'Início (AAAA-MM-DD)', end: 'Fim (AAAA-MM-DD)', release_date: 'Data de liberação', url: 'Link oficial do formulário (forms.gle)' });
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
  if (tipo === 'list' || String(text).length > 90 || ['description', 'summary', 'concept', 'files_text', 'questions', 'action', 'welcome', 'exchange', 'note', 'support', 'publication_activity', 'publication_support', 'publication_mentor'].includes(name)) return `<label class="largo">${label}<textarea ${attr} rows="${tipo === 'list' ? 5 : 4}">${esc(text)}</textarea></label>`;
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
        <label>Nome completo<input name="full_name" maxlength="160" value="${esc(val('full_name'))}" placeholder="Nome informado no formulário"></label>
        <label>Nome no site<input name="name" maxlength="120" required value="${esc(val('name'))}"></label>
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
        full_name: field('full_name').value.trim() || null,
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
async function showPeople(rows) {
  const box = $('#dados');
  const groups = Object.fromEntries(Object.keys(PEOPLE).map(a => [a, rows.filter(r => r.audience === a).sort((x,y) => (x.sort_order||0)-(y.sort_order||0)||String(x.name).localeCompare(String(y.name),'pt-BR'))]));
  box.innerHTML = `<div class="people-intro"><h1>Pessoas e murais</h1><p>Cadastre a equipe, as mentoras e as mentoradas individualmente. Preencha os dados que cada pessoa quiser compartilhar; a foto mostra uma prévia logo após a seleção. O perfil público só aparece quando a autorização está marcada e a opção de exibição está ligada.</p><p class="people-note">Os dados de contato, projetos e mensagens também serão exibidos no perfil público quando você autorizar e publicar.</p></div>${Object.entries(PEOPLE).map(([audience,title]) => `<section class="people-group"><div class="people-group-head"><div><h2>${esc(title)}</h2><p>${groups[audience].length ? `${groups[audience].length} perfis cadastrados` : 'Nenhum perfil cadastrado. Adicione cada pessoa individualmente.'}</p></div><div class="people-group-actions"><button class="forte" type="button" data-profile-add="${audience}">Adicionar perfil</button></div></div><div data-people-list="${audience}">${groups[audience].map(row => profileCard(row)).join('')}</div></section>`).join('')}`;
  box.querySelectorAll('[data-profile-add]').forEach(button => button.onclick = () => newProfile(button.dataset.profileAdd));
  bindProfileCards();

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
const MODELO_CAMPOS = ['summary', 'concept', 'learn', 'steps', 'delivery', 'support', 'questions', 'action', 'welcome', 'exchange', 'note'];
function previaSemana(d) {
  const f = d.querySelector('form'), v = n => (f.elements[n]?.value ?? '').trim();
  const passos = v('steps').split('\n').filter(Boolean);
  const arquivos = v('files_text').split('\n').filter(Boolean).map(l => l.split('|')[0].trim());
  let dlg = document.getElementById('previa');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'previa'; document.body.appendChild(dlg); }
  dlg.innerHTML = `<div class="previa-topo"><b>Prévia · como a mentorada vê</b><button type="button" class="ghost" id="fechar-previa">Fechar</button></div><article class="previa"><h1>${esc(v('title'))}</h1>${v('summary') ? `<p style="white-space:pre-line">${esc(v('summary'))}</p>` : ''}${v('concept') ? `<h3>Apresentação</h3><p style="white-space:pre-line">${esc(v('concept'))}</p>` : ''}${passos.length ? `<h3>Passo a passo</h3><ol>${passos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}${v('delivery') ? `<h3>Entrega</h3><p style="white-space:pre-line">${esc(v('delivery'))}</p>` : ''}${arquivos.length ? `<h3>Materiais</h3><ul>${arquivos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}</article>`;
  dlg.querySelector('#fechar-previa').onclick = () => dlg.close();
  dlg.showModal();
}
// Anexos: uma linha por item, no formato "Nome | https://endereço".
function parseFiles(text) {
  return String(text ?? '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const [label = '', url = '', tipo = ''] = l.split('|').map(x => x.trim());
    if (!url) throw new Error(`Anexo sem link: “${label}”. Use o formato Nome | https://… | tipo`);
    if (!/^https:\/\//.test(url)) throw new Error(`O link de “${label}” precisa começar com https://`);
    return { label: label || 'Material', url, ...(tipo ? { type: tipo } : {}) };
  });
}
function parseNums(text) {
  return String(text ?? '').split(/[,\s]+/).filter(Boolean).map(Number).filter(n => Number.isInteger(n) && n > 0);
}
const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());

// Avisos e comunicados: ficam em "Links e mentoras" no banco (campo avisos) e aparecem nos dois painéis.
const PUBLICOS = [['todas', 'Mentoras e mentoradas'], ['mentora', 'Só mentoras'], ['mentorada', 'Só mentoradas']];
function avisoCard(a = {}, i = 0) {
  const id = a.id || 'aviso-' + Date.now() + '-' + i;
  return `<fieldset class="aviso-card" data-id="${esc(id)}"><legend>Aviso ${i + 1}${a.active === false ? ' · desligado' : ''}</legend>
    <label>Título<input name="title" maxlength="120" value="${esc(a.title || '')}"></label>
    <label>Texto (opcional)<textarea name="text" rows="3" maxlength="600">${esc(a.text || '')}</textarea></label>
    <div class="dois"><label>Para quem<select name="audience">${PUBLICOS.map(([v, l]) => `<option value="${v}"${(a.audience || 'todas') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="checkbox"><input type="checkbox" name="active"${a.active !== false ? ' checked' : ''}> Ativo (aparece nos painéis)</label></div>
    <div class="dois"><label>Mostrar a partir de<input type="date" name="from" value="${esc(a.from || '')}"></label><label>Mostrar até<input type="date" name="to" value="${esc(a.to || '')}"></label></div>
    <button type="button" class="ghost apagar-aviso">Remover este aviso</button></fieldset>`;
}
async function showAvisos() {
  const box = $('#dados');
  const [{ content }] = await api('/api/admin?tabela=geral');
  const lista = Array.isArray(content.avisos) ? content.avisos : [];
  box.innerHTML = `<div class="people-intro"><h1>Avisos e comunicados</h1><p>Os avisos ativos aparecem no topo dos painéis. Escolha para quem é, o período de exibição e desligue quando não precisar mais. Não escreva dados pessoais nem links de grupos privados.</p></div>
    <form id="avisos-form">${lista.map(avisoCard).join('') || '<p class="ajuda">Nenhum aviso cadastrado.</p>'}<div class="acoes"><button type="button" id="novo-aviso" class="ghost">+ Novo aviso</button> <button class="forte">Salvar avisos</button><span class="status" aria-live="polite"></span></div></form>`;
  const form = box.querySelector('#avisos-form');
  form.addEventListener('click', e => {
    if (e.target.closest('.apagar-aviso')) { e.target.closest('.aviso-card').remove(); sujo = true; }
    if (e.target.closest('#novo-aviso')) { form.querySelector('.acoes').insertAdjacentHTML('beforebegin', avisoCard({}, form.querySelectorAll('.aviso-card').length)); sujo = true; }
  });
  form.onsubmit = e => { e.preventDefault(); run(async () => {
    const [{ content: atual }] = await api('/api/admin?tabela=geral'); // relê para não sobrescrever outros campos
    const avisos = [...form.querySelectorAll('.aviso-card')].map((c, i) => {
      const v = n => c.querySelector(`[name=${n}]`);
      const title = v('title').value.trim();
      if (!title) throw new Error(`O aviso ${i + 1} precisa de título.`);
      const from = v('from').value, to = v('to').value;
      if (from && to && to < from) throw new Error(`O aviso “${title}” termina antes de começar.`);
      return { id: c.dataset.id, title, text: v('text').value.trim(), audience: v('audience').value, active: v('active').checked, from: from || null, to: to || null };
    });
    await api('/api/admin?tabela=geral', 'PUT', { row: { id: 'program', content: { ...atual, avisos } } });
    await showAvisos();
  }, 'Avisos salvos no banco. Os painéis mostram ao recarregar.', form.querySelector('.status')); };
}

// Indicações e publicações: ficam em "Links e mentoras" no banco (campo indicacoes) e aparecem nos dois painéis.
const TIPOS_INDICACAO = ['Livro', 'Artigo', 'Publicação', 'Podcast', 'Vídeo', 'Outro'];
function indicacaoCard(a = {}, i = 0) {
  const id = a.id || 'indicacao-' + Date.now() + '-' + i;
  return `<fieldset class="aviso-card indicacao-card" data-id="${esc(id)}"><legend>${esc(a.titulo || 'Nova indicação')}${a.active === false ? ' · desligada' : ''}</legend>
    <div class="dois"><label>Tipo<select name="tipo">${TIPOS_INDICACAO.map(t => `<option${(a.tipo || 'Livro') === t ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="checkbox"><input type="checkbox" name="active"${a.active !== false ? ' checked' : ''}> Ativa (aparece nos painéis)</label></div>
    <label>Título<input name="titulo" maxlength="160" value="${esc(a.titulo || '')}"></label>
    <div class="dois"><label>Autoria<input name="autoria" maxlength="160" value="${esc(a.autoria || '')}"></label><label>Quem indicou (só no admin)<input name="indicado_por" maxlength="80" value="${esc(a.indicado_por || '')}"></label></div>
    <label>Link (começa com https://, opcional)<input name="link" maxlength="400" value="${esc(a.link || '')}"></label>
    <label>Comentário (opcional)<textarea name="comentario" rows="2" maxlength="400">${esc(a.comentario || '')}</textarea></label>
    <button type="button" class="ghost apagar-aviso">Remover esta indicação</button></fieldset>`;
}
async function showIndicacoes() {
  sujo = false;
  const box = $('#dados');
  const [{ content }] = await api('/api/admin?tabela=geral');
  const lista = Array.isArray(content.indicacoes) ? content.indicacoes : [];
  box.innerHTML = `<div class="people-intro"><h1>Indicações e publicações</h1><p>Livros, artigos, publicações, podcasts e vídeos indicados pelas mentoradas ou pela equipe. Os itens ativos aparecem nos dois painéis, na seção “Indicações e publicações”. O campo “Quem indicou” fica só aqui no admin e não aparece nos painéis.</p></div>
    <form id="indicacoes-form">${lista.map(indicacaoCard).join('') || '<p class="ajuda">Nenhuma indicação cadastrada.</p>'}<div class="acoes"><button type="button" id="nova-indicacao" class="ghost">+ Nova indicação</button> <button class="forte">Salvar indicações</button><span class="status" aria-live="polite"></span></div></form>`;
  const form = box.querySelector('#indicacoes-form');
  form.addEventListener('click', e => {
    if (e.target.closest('.apagar-aviso')) { e.target.closest('.indicacao-card').remove(); sujo = true; }
    if (e.target.closest('#nova-indicacao')) { form.querySelector('.acoes').insertAdjacentHTML('beforebegin', indicacaoCard({}, form.querySelectorAll('.indicacao-card').length)); sujo = true; }
  });
  form.addEventListener('input', () => { sujo = true; });
  form.onsubmit = e => { e.preventDefault(); run(async () => {
    const [{ content: atual }] = await api('/api/admin?tabela=geral'); // relê para não sobrescrever outros campos
    const indicacoes = [...form.querySelectorAll('.indicacao-card')].map((c, i) => {
      const v = n => c.querySelector(`[name=${n}]`);
      const titulo = v('titulo').value.trim();
      if (!titulo) throw new Error(`A indicação ${i + 1} precisa de título.`);
      const link = v('link').value.trim();
      if (link && !/^https:\/\/\S+$/.test(link)) throw new Error(`O link de “${titulo}” precisa começar com https://`);
      return { id: c.dataset.id, tipo: v('tipo').value, titulo, autoria: v('autoria').value.trim(), indicado_por: v('indicado_por').value.trim(), link: link || null, comentario: v('comentario').value.trim(), active: v('active').checked };
    });
    await api('/api/admin?tabela=geral', 'PUT', { row: { id: 'program', content: { ...atual, indicacoes } } });
    await showIndicacoes();
  }, 'Indicações salvas no banco. Os painéis mostram ao recarregar.', form.querySelector('.status')); };
}

// Caixa de dúvidas, acompanhamento das duplas e combinados. Dúvidas e acompanhamento ficam em tabelas só do admin.
function duvidaCard(r) {
  return `<details class="duvida-card" data-id="${esc(r.id)}"><summary>${esc(r.status)} · ${esc(String(r.created_at || '').slice(0, 10))} · ${esc(r.nome || 'sem nome')}</summary>
    <p style="white-space:pre-line">${esc(r.texto)}</p>
    <form><label>Resposta (aparece para todas quando “respondida”)<textarea name="resposta" rows="3" maxlength="2000">${esc(r.resposta || '')}</textarea></label>
    <label>Situação<select name="status">${['nova', 'respondida', 'arquivada'].map(s => `<option${s === r.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
    <div class="acoes"><button class="forte">Salvar</button><span class="status" aria-live="polite"></span></div></form></details>`;
}
async function showDuvidas() {
  sujo = false;
  const box = $('#dados');
  const rows = await api('/api/admin?tabela=duvidas');
  const novas = rows.filter(r => r.status === 'nova').length;
  box.innerHTML = `<div class="people-intro"><h1>Caixa de dúvidas</h1><p>Dúvidas enviadas pelas mentoradas pelo painel. ${novas} nova(s) para responder.</p><p class="people-note">Ao marcar como “respondida”, a pergunta e a resposta aparecem para todas nos painéis, sem nome. Use “arquivada” para não publicar. Só você vê os nomes.</p></div><div id="duvidas"></div>`;
  const lista = box.querySelector('#duvidas');
  lista.innerHTML = rows.map(duvidaCard).join('') || '<p class="ajuda">Nenhuma dúvida recebida.</p>';
  lista.querySelectorAll('.duvida-card').forEach(d => {
    const r = rows.find(x => String(x.id) === d.dataset.id);
    d.querySelector('form').onsubmit = e => { e.preventDefault(); const f = e.target; run(async () => {
      const resposta = f.resposta.value.trim(), status = f.status.value;
      if (status === 'respondida' && !resposta) throw new Error('Escreva a resposta antes de marcar como respondida.');
      await api('/api/admin?tabela=duvidas', 'PUT', { row: { ...r, resposta: resposta || null, status, respondida_em: status === 'respondida' ? (r.respondida_em || new Date().toISOString()) : null } });
      await showDuvidas();
    }, 'Resposta salva.', f.querySelector('.status')); };
  });
}
function duplaCard(a = {}) {
  const id = a.id || 'dupla-' + Date.now();
  return `<details class="dupla-card" data-id="${esc(id)}"${a.id ? '' : ' open'}><summary>${esc(a.dupla || 'Nova dupla')}${a.ultimo_contato ? ' · último contato ' + esc(a.ultimo_contato) : ' · sem contato registrado'}</summary>
    <form><div class="dois"><label>Dupla (identificação)<input name="dupla" maxlength="120" value="${esc(a.dupla || '')}"></label><label>Mentora<input name="mentora" maxlength="120" value="${esc(a.mentora || '')}"></label></div>
    <div class="dois"><label>Mentorada<input name="mentorada" maxlength="120" value="${esc(a.mentorada || '')}"></label><label>Observação curta (só admin)<input name="observacao" maxlength="1000" value="${esc(a.observacao || '')}"></label></div>
    <div class="dois"><label>Último contato<input type="date" name="ultimo_contato" value="${esc(a.ultimo_contato || '')}"></label><label>Próximo encontro<input type="date" name="proximo_encontro" value="${esc(a.proximo_encontro || '')}"></label></div>
    <div class="acoes"><button class="forte">Salvar</button><button type="button" class="ghost apagar-dupla">Excluir</button><span class="status" aria-live="polite"></span></div></form></details>`;
}
function ligarDupla(d) {
  d.querySelector('form').onsubmit = e => { e.preventDefault(); const f = e.target; run(async () => {
    const dupla = f.dupla.value.trim();
    if (dupla.length < 2) throw new Error('Informe a identificação da dupla.');
    const row = { id: d.dataset.id, dupla, mentora: f.mentora.value.trim() || null, mentorada: f.mentorada.value.trim() || null, observacao: f.observacao.value.trim() || null, ultimo_contato: f.ultimo_contato.value || null, proximo_encontro: f.proximo_encontro.value || null };
    await api('/api/admin?tabela=acompanhamento', 'PUT', { row });
    await showAcompanhamento();
  }, 'Dupla salva no banco.', f.querySelector('.status')); };
  d.querySelector('.apagar-dupla').onclick = () => { if (confirm('Excluir o acompanhamento desta dupla?')) run(async () => { await api('/api/admin?tabela=acompanhamento', 'DELETE', { row: { id: d.dataset.id } }); d.remove(); }, 'Excluído.'); };
}
async function showAcompanhamento() {
  sujo = false;
  const box = $('#dados');
  const rows = await api('/api/admin?tabela=acompanhamento');
  box.innerHTML = `<div class="people-intro"><h1>Acompanhamento das duplas</h1><p>Registre o último contato e o próximo encontro de cada dupla. O Resumo avisa quando uma dupla passa de 14 dias sem contato. Guarde só datas e observações curtas, sem conteúdo das conversas. Esta aba não aparece para mentoras nem mentoradas.</p></div><div class="acoes"><button id="nova-dupla" class="ghost">+ Nova dupla</button></div><div id="duplas"></div>`;
  const lista = box.querySelector('#duplas');
  lista.innerHTML = rows.map(duplaCard).join('') || '<p class="ajuda">Nenhuma dupla cadastrada.</p>';
  lista.querySelectorAll('.dupla-card').forEach(ligarDupla);
  box.querySelector('#nova-dupla').onclick = () => { lista.insertAdjacentHTML('afterbegin', duplaCard({})); ligarDupla(lista.firstElementChild); };
}
async function showCombinados() {
  sujo = false;
  const box = $('#dados');
  const [{ content }] = await api('/api/admin?tabela=geral');
  box.innerHTML = `<div class="people-intro"><h1>Combinados da dupla</h1><p>Texto único que aparece nos dois painéis, na seção “Combinados da dupla”: como combinar a comunicação, os limites e o que não compartilhar. Escreva em parágrafos curtos e sem dados pessoais.</p></div>
    <form id="combinados-form"><label>Texto dos combinados<textarea name="combinados" rows="12" maxlength="4000">${esc(content.combinados || '')}</textarea></label><div class="acoes"><button class="forte">Salvar combinados</button><span class="status" aria-live="polite"></span></div></form>`;
  const form = box.querySelector('#combinados-form');
  form.addEventListener('input', () => { sujo = true; });
  form.onsubmit = e => { e.preventDefault(); run(async () => {
    const [{ content: atual }] = await api('/api/admin?tabela=geral'); // relê para não sobrescrever outros campos
    await api('/api/admin?tabela=geral', 'PUT', { row: { id: 'program', content: { ...atual, combinados: form.combinados.value.trim() } } });
    await showCombinados();
  }, 'Combinados salvos no banco. Os painéis mostram ao recarregar.', form.querySelector('.status')); };
}

// Semana: situação para a lista (cores) e busca
function statusSemana(row) {
  const c = row.content || {};
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  if (row.visible === false) return { cls: 'oculta', txt: 'Oculta' };
  if (c.hold === true) return { cls: 'segurada', txt: 'Segurada' };
  if (c.published === true || (c.release_on && String(c.release_on) <= hoje)) return { cls: 'liberada', txt: 'Liberada' };
  return { cls: 'rascunho', txt: 'Rascunho' };
}

// Verificar links: testa em lotes e mostra só os que falham.
async function showLinks() {
  sujo = false;
  const box = $('#dados');
  box.innerHTML = `<div class="people-intro"><h1>Verificar links</h1><p>Testa os links de anexos, formulários, Classroom, encontros e gravações. Pode levar alguns segundos. Os que falham precisam ser corrigidos na aba correspondente.</p></div><div class="acoes"><button class="forte" id="verificar-links">Verificar agora</button><span class="status" id="status-links" aria-live="polite"></span></div><div id="resultado-links"></div>`;
  box.querySelector('#verificar-links').onclick = async () => {
    const st = $('#status-links'), res = $('#resultado-links');
    res.innerHTML = '';
    let pagina = 0, total = Infinity, todos = [];
    try {
      while (pagina * 8 < total) {
        const r = await api(`/api/links?pagina=${pagina}`);
        total = r.total; todos = todos.concat(r.itens); pagina++;
        st.textContent = `Verificados ${Math.min(pagina * 8, total)} de ${total}…`;
      }
      const ruins = todos.filter(i => !i.ok);
      st.textContent = `${todos.length} links verificados. ${ruins.length} com problema.`;
      res.innerHTML = ruins.length ? `<table class="tabela"><thead><tr><th>Onde</th><th>Endereço</th><th>Resultado</th></tr></thead><tbody>${ruins.map(i => `<tr><td>${esc(i.onde)}</td><td style="word-break:break-all">${esc(i.url)}</td><td>${esc(String(i.status))}</td></tr>`).join('')}</tbody></table>` : '<p>Todos os links responderam.</p>';
    } catch (e) { st.textContent = e.message || 'Não foi possível verificar.'; }
  };
}

// Imprimir semanas: monta uma versão só de texto e abre a janela de impressão.
function imprimirSemanas(rows) {
  const div = document.createElement('div');
  div.id = 'impressao';
  div.innerHTML = '<h1>Semanas do programa</h1>' + rows.map(r => {
    const c = r.content || {};
    return `<section><h2>Semana ${esc(r.number)}: ${esc(c.title || '')}</h2><p>${esc(c.summary || '')}</p>${(c.steps || []).length ? `<ol>${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}</section>`;
  }).join('');
  document.body.appendChild(div);
  const fim = () => { div.remove(); window.removeEventListener('afterprint', fim); };
  window.addEventListener('afterprint', fim);
  window.print();
}

// Gráficos simples (barras) e planilhas CSV no Resumo.
function baixarCSV(nome, linhas) {
  if (!linhas.length) { alert('Ainda não há dados para baixar.'); return; }
  const cel = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const cols = Object.keys(linhas[0]);
  const txt = '﻿' + [cols.join(','), ...linhas.map(l => cols.map(c => cel(l[c])).join(','))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function resumoGraficos(extra, visitas, respostas) {
  const dias = {};
  (visitas || []).forEach(v => { dias[v.dia] = (dias[v.dia] || 0) + v.total; });
  const ultimos = Object.keys(dias).sort().slice(-30);
  const maxDia = Math.max(1, ...ultimos.map(d => dias[d]));
  const barras = (itens, max) => itens.map(([rotulo, valor]) => `<div class="barra-linha"><span>${esc(rotulo)}</span><div class="barra" style="width:${Math.round(valor / max * 100)}%"></div><b>${valor}</b></div>`).join('');
  const formsResp = Object.entries(respostas || {}).filter(([, v]) => Number(v) > 0).map(([n, v]) => [`Formulário ${n}`, Number(v)]);
  const maxForm = Math.max(1, ...formsResp.map(x => x[1]));
  const dois = extra.querySelector('.dois');
  if (!dois) return;
  dois.insertAdjacentHTML('beforeend', `<article class="caixa"><h3>Visitas por dia</h3>${ultimos.length ? barras(ultimos.map(d => [d.slice(5).split('-').reverse().join('/'), dias[d]]), maxDia) : '<p>Ainda sem visitas registradas.</p>'}</article>
    <article class="caixa"><h3>Respostas por formulário</h3>${formsResp.length ? barras(formsResp, maxForm) : '<p>Nenhuma resposta anotada ainda.</p>'}</article>
    <article class="caixa"><h3>Planilhas</h3><p class="ajuda">Baixe para abrir no Excel ou Google Planilhas.</p><div class="acoes"><button class="ghost" data-csv="propostas">Propostas (CSV)</button><button class="ghost" data-csv="avaliacoes">Avaliações (CSV)</button><button class="ghost" data-csv="respostas">Respostas dos formulários (CSV)</button></div></article>`);
  extra.addEventListener('click', async e => {
    const b = e.target.closest('[data-csv]'); if (!b) return;
    const quem = b.dataset.csv;
    if (quem === 'respostas') return baixarCSV('respostas-formularios.csv', Object.entries(respostas || {}).map(([n, v]) => ({ formulario: n, respostas: v })));
    const linhas = await api(`/api/admin?tabela=${quem}`).catch(() => []);
    const limpas = linhas.map(l => { const { id, ...rest } = l; return rest; });
    baixarCSV(`${quem}.csv`, limpas);
  });
}

// Rascunho automático: o texto em edição fica salvo neste navegador até você salvar ou descartar.
const PREFIXO_RASCUNHO = 'ppe_rascunho|';
function chaveRascunho(el) { const cont = el.closest('[data-id]'); return `${PREFIXO_RASCUNHO}${window.abaAtual || ''}|${cont?.dataset.id || 'geral'}|${el.name}`; }
function limparRascunhos(tab) { try { Object.keys(localStorage).filter(k => k.startsWith(`${PREFIXO_RASCUNHO}${tab}|`)).forEach(k => localStorage.removeItem(k)); } catch {} }
function bannerRascunhos() {
  const box = document.getElementById('dados');
  if (!box || box.querySelector('#rascunhos-banner')) return;
  const tab = window.abaAtual || '';
  let ks = [];
  try { ks = Object.keys(localStorage).filter(k => k.startsWith(`${PREFIXO_RASCUNHO}${tab}|`)); } catch {}
  if (!ks.length) return;
  const div = document.createElement('div');
  div.id = 'rascunhos-banner'; div.className = 'rascunho-aviso';
  div.innerHTML = '<p><strong>Há um rascunho não salvo nesta aba.</strong> Quer recuperar o que estava escrito?</p><button type="button" class="forte" id="restaurar-rascunho">Restaurar rascunho</button> <button type="button" class="ghost" id="descartar-rascunho">Descartar</button>';
  box.prepend(div);
  div.querySelector('#restaurar-rascunho').onclick = () => {
    ks.forEach(k => {
      const partes = k.split('|'); const nome = partes.pop(); const id = partes.pop();
      let v; try { v = JSON.parse(localStorage.getItem(k) || '{}').v; } catch { return; }
      const cont = id === 'geral' ? box.querySelector('form') : box.querySelector(`[data-id="${CSS.escape(id)}"]`);
      const el = cont?.querySelector(`[name="${CSS.escape(nome)}"]`);
      if (el && el.type !== 'checkbox' && v !== undefined) { el.value = v; sujo = true; }
    });
    div.remove();
  };
  div.querySelector('#descartar-rascunho').onclick = () => { limparRascunhos(tab); div.remove(); };
}
document.addEventListener('input', e => {
  const el = e.target;
  if (!el.name || !el.closest || !el.closest('#dados') || el.type === 'file' || el.type === 'checkbox') return;
  try { localStorage.setItem(chaveRascunho(el), JSON.stringify({ v: el.value, t: Date.now() })); } catch {}
});
(() => { const alvo = document.getElementById('dados'); if (alvo) new MutationObserver(bannerRascunhos).observe(alvo, { childList: true }); })();

// Resumo: visão geral do que está publicado e do que falta.
async function showResumo() {
  const box = $('#dados');
  const [semanas, formularios, agenda, propostas] = await Promise.all(['semanas', 'formularios', 'agenda', 'propostas'].map(t => api(`/api/admin?tabela=${t}`)));
  const hoje = hojeSP();
  const publicadas = semanas.filter(s => s.content.published);
  const rascunhos = semanas.filter(s => !s.content.published);
  const semResumo = semanas.filter(s => !s.content.summary).map(s => s.content.number);
  const formsLiberados = formularios.filter(f => f.published && f.release_date && f.release_date <= hoje).length;
  const proximos = agenda.map(a => a.content).filter(e => e.date >= hoje).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const card = (titulo, corpo, aba) => `<article class="caixa"><h3>${titulo}</h3>${corpo}${aba ? `<button class="ghost" data-ir="${aba}">Abrir</button>` : ''}</article>`;
  box.innerHTML = `<div class="people-intro"><h1>Resumo</h1><p>Uma visão rápida do que está no ar e do que falta preparar.</p></div>
    <div class="dois">
      ${card('Semanas', `<p><b>${publicadas.length}</b> publicadas · <b>${rascunhos.length}</b> em preparação</p>${semResumo.length ? `<p class="ajuda">Sem resumo: semanas ${semResumo.join(', ')}</p>` : ''}`, 'semanas')}
      ${card('Formulários', `<p><b>${formsLiberados}</b> links já liberados (com data de hoje ou antes)</p>`, 'formularios')}
      ${card('Próximos encontros', proximos.length ? proximos.map(e => `<p>${e.date.split('-').reverse().join('/')} · ${esc(e.title)}</p>`).join('') : '<p>Nenhum encontro futuro cadastrado.</p>', 'agenda')}
      ${card('Propostas recebidas', `<p><b>${propostas.length}</b> no total</p>`, 'propostas')}
    </div>`;
  box.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) document.querySelector(`[data-aba="${b.dataset.ir}"]`)?.click(); });
  await resumoExtras(box);
}

// Cria uma semana nova em rascunho. Não substitui uma semana que já exista.
function novaSemana(rows) {
  const d = document.createElement('details');
  d.innerHTML = `<summary><span>+ Criar nova semana (rascunho)</span></summary><form><div class="campos"><label>Número da semana (1 a 15)<input type="number" name="numero" min="1" max="15" required></label><label>Título<input type="text" name="titulo" required></label><label>Início<input type="date" name="start" required></label><label>Fim<input type="date" name="end" required></label></div><label class="check"><input type="checkbox" name="usar_modelo" checked> Começar com o modelo salvo (se houver)</label><p class="people-note">A semana começa como rascunho (não liberada). Depois de criar, abra-a na lista, preencha as abas e marque “Publicada”.</p><div class="acoes"><button class="forte">Criar rascunho</button><span class="status" aria-live="polite"></span></div></form>`;
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const f = e.target, numero = Number(f.numero.value);
    if (!Number.isInteger(numero) || numero < 1 || numero > 15) return say('Use um número de 1 a 15.');
    if (rows.some(r => Number(r.number) === numero)) return say(`A Semana ${numero} já existe. Edite-a na lista abaixo.`);
    run(async () => {
      const [{ content: cfg }] = await api('/api/admin?tabela=geral');
      const modelo = f.usar_modelo?.checked && cfg?.modelo_semana ? cfg.modelo_semana : {};
      const content = { summary: '', concept: '', learn: '', steps: [], delivery: '', ...modelo, number: numero, title: f.titulo.value.trim(), start: f.start.value, end: f.end.value, published: false, release_on: '', hold: false, materials: [], files: [], guide_refs: [], posted: [], publication: { title: '', activity: '', support: '' } };
      await api('/api/admin?tabela=semanas', 'PUT', { row: { number: numero, content, visible: true } });
      await showData('semanas', true);
    }, `Semana ${numero} criada como rascunho.`);
  };
  return d;
}
let sujo = false; // há alterações digitadas que ainda não foram salvas
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('#dados')) sujo = true; });
window.addEventListener('beforeunload', e => { if (sujo) { e.preventDefault(); e.returnValue = ''; } });
// Copia o conteúdo de uma semana para outra vaga livre, como rascunho. A original não muda.
async function duplicarSemana(rows, row) {
  const usados = new Set(rows.map(r => Number(r.number)));
  const livres = Array.from({ length: 15 }, (_, i) => i + 1).filter(n => !usados.has(n));
  if (!livres.length) return say('Não há vaga livre entre 1 e 15. Libere uma vaga antes de duplicar.');
  const escolha = prompt(`Duplicar a Semana ${row.number} como rascunho. Vagas livres: ${livres.join(', ')}.\nDigite o número da nova semana:`);
  if (escolha === null) return;
  const numero = Number(escolha);
  if (!livres.includes(numero)) return say('Escolha um dos números livres mostrados.');
  run(async () => {
    const copia = JSON.parse(JSON.stringify(row.content));
    copia.number = numero;
    copia.title = `${row.content.title} (cópia)`;
    copia.published = false;
    delete copia.sort_order;
    await api('/api/admin?tabela=semanas', 'PUT', { row: { number: numero, content: copia, visible: true } });
    await showData('semanas', true);
  }, `Semana ${numero} criada como cópia em rascunho.`);
}

// Troca a posição de uma semana com a vizinha. Grava uma ordem explícita (sort_order) só nas semanas que mudaram.
async function moverSemana(rows, row, direcao) {
  const ordem = [...rows].sort((a, b) => Number(a.content.sort_order ?? a.content.number) - Number(b.content.sort_order ?? b.content.number) || Number(a.content.number) - Number(b.content.number));
  const i = ordem.findIndex(r => r.content.number === row.content.number), j = i + direcao;
  if (i < 0 || j < 0 || j >= ordem.length) return say('Esta semana já está no limite da lista.');
  const nova = ordem.map((r, k) => ({ r, pos: k + 1 }));
  [nova[i].pos, nova[j].pos] = [nova[j].pos, nova[i].pos];
  const mudou = nova.filter(({ r, pos }) => Number(r.content.sort_order) !== pos);
  run(async () => {
    for (const { r, pos } of mudou) {
      await api('/api/admin?tabela=semanas', 'PUT', { row: { number: r.number, content: { ...r.content, sort_order: pos }, visible: r.visible ?? true } });
    }
    await showData('semanas', true);
  }, 'Ordem atualizada no banco. Os painéis mostram ao recarregar.');
}

async function showHistorico(rows) {
  const box = $('#dados');
  box.innerHTML = `<div class="people-intro"><h1>Histórico de alterações</h1><p>Registro das últimas alterações salvas pelo admin: quem salvou, quando e o que foi alterado. Este registro não pode ser apagado pelo site.</p></div>` +
    (rows.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Quando (Fortaleza)</th><th>Quem</th><th>Ação</th><th>Onde</th><th>O que</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(new Date(r.feito_em).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' }))}</td><td>${esc(r.quem || '')}</td><td>${r.acao === 'excluiu' ? 'Excluiu' : 'Salvou'}</td><td>${esc(r.tabela)}</td><td>${esc(r.resumo || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p>Nenhuma alteração registrada ainda.</p>');
}

async function showData(tab, salvou = false) {
  if (!salvou && sujo && !confirm('Há alterações não salvas nesta aba. Trocar de aba mesmo assim?')) return;
  sujo = false;
  if (salvou) limparRascunhos(tab);
  const box = $('#dados'); box.innerHTML = '';
  if (tab === 'avisos') return showAvisos();
  if (tab === 'indicacoes') return showIndicacoes();
  if (tab === 'duvidas') return showDuvidas();
  if (tab === 'acompanhamento') return showAcompanhamento();
  if (tab === 'combinados') return showCombinados();
  if (tab === 'links') return showLinks();
  if (tab === 'resumo') return showResumo();
  const rows = await api(`/api/admin?tabela=${tab}`);
  if (tab === 'historico') return showHistorico(rows);
  if (tab === 'pessoas') return showPeople(rows);
  if (tab === 'formularios') return showFormsAdmin(rows);
  if (tab === 'semanas') box.innerHTML = '<div class="people-intro"><h1>Semanas e atividades</h1><p>Edite o conteúdo exibido em cada semana, a entrega, os textos do Classroom e os links. A opção “Liberada nos painéis” é manual: as datas organizam o percurso, mas não liberam uma atividade automaticamente.</p></div>';
  
  if (tab === 'agenda') box.innerHTML = '<div class="people-intro"><h1>Eventos e agenda</h1><p>Cadastre, edite, oculte ou remova os eventos nesta aba. Para o encontro aparecer na página pública <a href="/eventos.html" target="_blank" rel="noopener">Eventos</a>, marque “Público geral” e mantenha “Publicado nos painéis” ativado. Eventos do programa podem ficar só para mentoras, só para mentoradas ou para os dois grupos.</p><p class="people-note">A data informa quando o encontro acontece; a opção de publicação controla se ele aparece no site ou nos painéis.</p></div>';
  if (tab === 'propostas') { box.innerHTML = rows.map(r => `<details><summary>${esc(r.name)} · ${esc(r.kind)} · ${esc(r.created_at?.slice(0, 10))}</summary><p>${esc(r.email)}</p><p>${esc(r.message)}</p></details>`).join('') || '<p>Nenhuma proposta.</p>'; return; }
  if (tab === 'agenda') rows.push({ _novo: true, content: { id: 'evento-' + Date.now(), date: '', title: '', kind: 'Encontro', week: null, description: '', time: null, speaker: null, speaker_status: 'nao_se_aplica', theme: null, suggested_theme: null, audience: 'todas', card_color: '', meeting_url: null, recording_url: null, accept_interest: false } });

  if (tab === 'semanas') { box.appendChild(novaSemana(rows)); box.insertAdjacentHTML('afterbegin', '<div class="acoes"><input type="search" id="busca-semanas" class="busca" placeholder="Buscar semana pelo número ou título" aria-label="Buscar semana"><button type="button" class="ghost" id="imprimir-semanas">Imprimir semanas</button></div>'); }
  rows.forEach(row => {
    const flat = tab === 'formularios';
    const data = flat ? Object.fromEntries(Object.entries(row).filter(([k]) => k !== '_novo')) : { ...row.content, ...(tab === 'semanas' ? { habilidade: row.content?.habilidade || '', preparacao_mentora: row.content?.preparacao_mentora || '', files_text: (row.content?.files || []).map(x => `${x.label} | ${x.url}${x.type ? ' | ' + x.type : ''}`).join('\n'), guide_refs_text: (row.content?.guide_refs || []).join(', '), publication_title: row.content?.publication?.title || '', publication_activity: row.content?.publication?.activity || '', publication_support: row.content?.publication?.support || '', publication_mentor: row.content?.publication?.mentor || '' } : {}), ...(tab === 'agenda' ? { id: row.content?.id || row.id, date: row.content?.date || row.event_date || '', visible: row.visible !== false } : {}) };
    const title = row._novo ? '+ Adicionar novo' : tab === 'semanas' ? `Semana ${data.number}: ${data.title}` : tab === 'agenda' ? `${data.title || 'Encontro sem título'}` : flat ? `Formulário ${data.number} · ${data.audience}` : `Configurações: ${row.id}`;
    const d = document.createElement('details');
    if (tab === 'semanas') d.dataset.semana = `${data.number} ${data.title || ''}`.toLowerCase();
    const keys = CAMPOS[tab] ? CAMPOS[tab].filter(k => k in data || row._novo || (tab === 'semanas' && k.startsWith('publication_') || tab === 'agenda' && ['audience', 'card_color'].includes(k))) : Object.keys(data).filter(k => !FIXED.includes(k));
    const st = tab === 'semanas' && !row._novo ? statusSemana(row) : null;
    const resumo = tab === 'agenda' && !row._novo ? `<span class="resumo-data">${esc(data.date || 'sem data')}</span>` : st ? `<span class="badge ${st.cls}">${st.txt}</span>` : '';
    d.innerHTML = `<summary><span>${resumo}${esc(title)}</span></summary><form><div class="campos">${keys.map(k => nice(k, data[k] ?? (k === 'audience' ? 'todas' : k === 'published' || k === 'accept_interest' ? false : k === 'visible' ? true : ''))).join('')}</div><div class="acoes"><button class="forte">Salvar</button>${['agenda', 'formularios'].includes(tab) && !row._novo ? '<button type="button" class="apagar">Excluir</button>' : ''}<span class="status" aria-live="polite"></span></div></form>`;
    const build = () => {
      const next = { ...data };
      d.querySelectorAll('[name]').forEach(el => { next[el.name] = read(el); });
      if (flat) { next.number = Number(next.number); next.release_date = next.release_date || null; next.close_date = next.close_date || null; next.url = next.url || null; return next; }
      if (tab === 'semanas') { const content = { ...next }; content.files = parseFiles(content.files_text); delete content.files_text; content.guide_refs = parseNums(content.guide_refs_text); delete content.guide_refs_text; const publication = { ...(row.content?.publication || {}) }; for (const [field, key] of [['publication_title','title'],['publication_activity','activity'],['publication_support','support'],['publication_mentor','mentor']]) { const value = String(content[field] || '').trim(); delete content[field]; if (value) publication[key] = value; else delete publication[key]; } if (Object.keys(publication).length) content.publication = publication; else delete content.publication; return { number: row.number, content, visible: row.visible ?? true }; }
      if (tab === 'agenda') { const { visible, ...content } = next; return { id: next.id, event_date: next.date, content, visible: visible !== false }; }
      return { id: row.id, content: next };
    };
    if (tab === 'semanas' && !row._novo) {
      d.querySelector('form').insertAdjacentHTML('beforebegin', `<div class="acoes ordem"><button type="button" class="ghost" data-mover="-1">↑ Subir na ordem</button><button type="button" class="ghost" data-mover="1">↓ Descer na ordem</button><button type="button" class="ghost" data-duplicar="1">Duplicar em rascunho</button><a href="/mentoradas/#percurso" target="_blank" rel="noopener">Ver no painel das mentoradas</a><a href="/mentoras/#percurso" target="_blank" rel="noopener">Ver no painel das mentoras</a></div>`);
      d.querySelector('.ordem').insertAdjacentHTML('beforeend', '<button type="button" class="ghost" data-acao="previa">Ver prévia</button><button type="button" class="ghost" data-acao="modelo">Salvar como modelo</button>');
      d.addEventListener('click', e => {
        const b = e.target.closest('[data-mover]'); if (b) moverSemana(rows, row, Number(b.dataset.mover));
        if (e.target.closest('[data-duplicar]')) duplicarSemana(rows, row);
        const a = e.target.closest('[data-acao]'); if (!a) return;
        if (a.dataset.acao === 'previa') previaSemana(d);
        if (a.dataset.acao === 'modelo') { const c = build().content, modelo = {}; for (const k of MODELO_CAMPOS) if (c[k] !== undefined) modelo[k] = c[k]; run(async () => { const [{ content: atual }] = await api('/api/admin?tabela=geral'); await api('/api/admin?tabela=geral', 'PUT', { row: { id: 'program', content: { ...atual, modelo_semana: modelo } } }); }, 'Modelo salvo. Novas semanas podem começar com ele.'); }
      });
    }
    d.querySelector('form').onsubmit = e => { e.preventDefault(); run(async () => { await api(`/api/admin?tabela=${tab}`, 'PUT', { row: build() }); await showData(tab, true); }, 'Salvo no banco. Os painéis mostram a alteração ao recarregar.'); };
    d.querySelector('.apagar')?.addEventListener('click', () => { if (confirm('Excluir este item?')) run(async () => { await api(`/api/admin?tabela=${tab}`, 'DELETE', { row }); d.remove(); }, 'Excluído.'); });
    box.appendChild(d);
  });
  if (tab === 'semanas') $('#imprimir-semanas').addEventListener('click', () => imprimirSemanas(rows));
  if (tab === 'semanas') $('#busca-semanas').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); box.querySelectorAll('details[data-semana]').forEach(x => { x.hidden = !!q && !x.dataset.semana.includes(q); }); });
}
document.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => {
  const tab = b.dataset.aba;
  window.abaAtual = tab;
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

// Menu: no celular abre e fecha; ao escolher uma área, fecha sozinho.
document.querySelector('.menu-toggle')?.addEventListener('click', e => {
  const aberto = $('#menu').classList.toggle('aberto');
  e.currentTarget.setAttribute('aria-expanded', String(aberto));
});
document.querySelectorAll('#menu [data-aba]').forEach(b => b.addEventListener('click', () => {
  $('#menu').classList.remove('aberto');
  document.querySelector('.menu-toggle')?.setAttribute('aria-expanded', 'false');
}));

// Blocos extras do Resumo: avisos pendentes, visitas, respostas dos formulários e backup.
async function resumoExtras(box) {
  const extra = document.createElement('div');
  extra.className = 'resumo-extra';
  extra.innerHTML = '<p class="ajuda">Carregando…</p>';
  box.appendChild(extra);
  const [avisos, geral, visitas] = await Promise.all([
    api('/api/avisos').catch(() => null),
    api('/api/admin?tabela=geral').catch(() => [{ content: {} }]),
    api('/api/admin?tabela=visitas').catch(() => [])
  ]);
  const cfg = geral[0]?.content || {};
  const respostas = cfg.respostas || {};
  const limite = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const porPagina = {};
  (visitas || []).filter(v => v.dia >= limite).forEach(v => { porPagina[v.pagina] = (porPagina[v.pagina] || 0) + v.total; });
  const topo = Object.entries(porPagina).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const pendentes = avisos?.pendentes || [];
  extra.innerHTML = `
    <div class="dois">
      <article class="caixa"><h3>Liberações sem aviso</h3>
        ${pendentes.length ? `<ul>${pendentes.map(p => `<li>${esc(p.titulo)}</li>`).join('')}</ul>` : '<p>Tudo avisado.</p>'}
        ${avisos?.envio ? `<button class="forte" id="enviar-avisos" ${pendentes.length ? '' : 'disabled'}>Enviar avisos agora</button>` : '<p class="ajuda">Envio por e-mail não configurado. Na Vercel, configure RESEND_API_KEY, AVISOS_PARA (destinatários separados por vírgula) e AVISOS_DE (remetente verificado).</p>'}
        <span class="status" id="status-avisos" aria-live="polite"></span>
      </article>
      <article class="caixa"><h3>Visitas nos últimos 30 dias</h3>
        ${topo.length ? `<table class="tabela"><thead><tr><th>Página</th><th>Visitas</th></tr></thead><tbody>${topo.map(([p, t]) => `<tr><td>${esc(p)}</td><td>${t}</td></tr>`).join('')}</tbody></table>` : '<p>Ainda sem visitas registradas. A contagem começa depois do SQL de visitas.</p>'}
        <p class="ajuda">Contagem anônima: não guardamos quem visitou, nem IP ou cookies.</p>
      </article>
      <article class="caixa"><h3>Respostas recebidas</h3>
        <p class="ajuda">Anote quantas pessoas já responderam cada formulário. Atualize quando quiser.</p>
        <form id="respostas-form" class="dois">${[1, 2, 3, 4, 5, 6].map(n => `<label>Formulário ${n}<input type="number" min="0" name="r${n}" value="${esc(respostas[n] ?? '')}"></label>`).join('')}<div class="acoes"><button class="forte">Salvar respostas</button><span class="status" aria-live="polite"></span></div></form>
      </article>
      <article class="caixa"><h3>Backup</h3>
        <p>Baixa todo o conteúdo do banco em um arquivo JSON. Guarde esse arquivo em um lugar seguro.</p>
        <button class="forte" id="baixar-backup">Baixar backup completo</button>
        <span class="status" id="status-backup" aria-live="polite"></span>
      </article>
    </div>`;
  Promise.all([api('/api/admin?tabela=duvidas').catch(() => []), api('/api/admin?tabela=acompanhamento').catch(() => [])]).then(async ([duvidas, duplas]) => {
    const novas = duvidas.filter(d => d.status === 'nova').length;
    const avaliacoes = await api('/api/admin?tabela=avaliacoes').catch(() => []);
    const porSemana = {};
    avaliacoes.forEach(a => { (porSemana[a.semana] ||= []).push(a.nota); });
    const linhasAval = Object.keys(porSemana).map(Number).sort((a, b) => b - a).slice(0, 8).map(n => { const v = porSemana[n]; return `<li>Semana ${n}: média ${(v.reduce((x, y) => x + y, 0) / v.length).toFixed(1)} (${v.length} resposta${v.length > 1 ? 's' : ''})</li>`; }).join('');
    const limite14 = new Date(Date.now() - 14 * 86400e3).toISOString().slice(0, 10);
    const paradas = duplas.filter(a => !a.ultimo_contato || a.ultimo_contato < limite14);
    extra.querySelector('.dois')?.insertAdjacentHTML('beforeend', `<article class="caixa"><h3>Caixa e acompanhamento</h3><p>${novas} dúvida(s) nova(s) para responder.</p><p>Avaliação dos encontros:</p>${linhasAval ? `<ul>${linhasAval}</ul>` : '<p class="ajuda">Ainda sem avaliações.</p>'}${paradas.length ? `<p>Duplas sem contato há mais de 14 dias:</p><ul>${paradas.map(a => `<li>${esc(a.dupla)}${a.ultimo_contato ? ' · último contato ' + esc(a.ultimo_contato) : ' · sem contato registrado'}</li>`).join('')}</ul>` : '<p>Todas as duplas com contato recente.</p>'}</article>`);
  });
  resumoGraficos(extra, visitas, respostas);
  extra.querySelector('#enviar-avisos')?.addEventListener('click', () => run(async () => {
    const r = await api('/api/avisos', 'POST', {});
    if (r.enviados === 0) throw new Error('Nada novo para enviar.');
    await showResumo();
  }, 'Avisos enviados e marcados.', extra.querySelector('#status-avisos')));
  extra.querySelector('#respostas-form').onsubmit = e => { e.preventDefault(); const f = e.target; const respostasNovas = {}; for (let n = 1; n <= 6; n++) { const v = f.elements['r' + n].value; if (v !== '') respostasNovas[n] = Math.max(0, Math.floor(Number(v))); } run(async () => {
    const [{ content: atual }] = await api('/api/admin?tabela=geral');
    await api('/api/admin?tabela=geral', 'PUT', { row: { id: 'program', content: { ...atual, respostas: respostasNovas } } });
  }, 'Respostas salvas no banco.', f.querySelector('.status')); };
  extra.querySelector('#baixar-backup').onclick = () => run(async () => {
    const r = await fetch('/api/admin?tabela=exportar', { credentials: 'same-origin' });
    if (!r.ok) throw new Error('Não foi possível gerar o backup. Tente novamente.');
    const blob = await r.blob(); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `backup-pesquisa-para-elas-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'Backup baixado.', extra.querySelector('#status-backup'));
}
