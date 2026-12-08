// Painel das mentoradas: percurso, materiais compartilhados, mural autorizado e anotações locais
let D, page = 'inicio', weekSearch = '', materialSearch = '', eventSearch = '', eventKind = 'all', selectedNoteWeek = '', agendaView = 'calendar', agendaRange = 'all', month = '', selectedDay = '';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const copy = (key, fallback) => String(D?.panel_copy?.[key] || fallback);
const today = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date()).reduce((values, part) => {
    if (part.type !== 'literal') values[part.type] = part.value;
    return values;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day}`;
};
month = today().slice(0, 7);
const date = (s, o = { day:'2-digit', month:'short' }) => s ? new Intl.DateTimeFormat('pt-BR', { ...o, timeZone:'America/Fortaleza' }).format(new Date(s + 'T12:00:00')) : 'Data a confirmar';
const safeURL = value => { try { const u = new URL(String(value || ''), location.href); return ['https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
const url = value => {
  const s = String(value || '');
  if (s.startsWith('docs/')) return '/api/file?p=' + encodeURIComponent(s.slice(5));
  if (s.startsWith('/api/file?')) return s;
  return safeURL(s) || '#';
};
const link = (u, label, cls = 'button outline small') => u && url(u) !== '#' ? `<a class="${cls}" href="${esc(url(u))}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : '';
const button = (action, label, cls = 'button small', attrs = '') => `<button class="${cls}" data-action="${action}" ${attrs}>${label}</button>`;
const currentWeek = () => D.weeks.find(w => w.start <= today() && today() <= w.end) || D.weeks.find(w => w.start > today()) || D.weeks[D.weeks.length - 1];
const openWeek = w => w.published === true;
const plainList = value => Array.isArray(value) ? value : value ? [value] : [];

function weekCard(w) {
  const open = openWeek(w);
  return `<article class="card week-card"><div class="topline"><span class="pill ${open ? 'green' : 'gray'}">SEMANA ${Number(w.number)}</span><small>${date(w.start)} a ${date(w.end)}</small></div><h3>${esc(w.title || 'Etapa de pesquisa')}</h3><p>${esc(open ? (w.summary || 'Etapa disponível no percurso.') : 'Em breve.')}</p>${open ? `<button class="button small" data-week="${Number(w.number)}">Ver atividade e materiais</button>` : '<span class="mini-note">Aguarde a liberação desta etapa.</span>'}</article>`;
}
function eventRow(e) {
  const linkTo = e.meeting_url ? link(e.meeting_url, 'Abrir encontro', 'button small') : '';
  return `<article class="event-row"><div class="date-tile"><strong>${date(e.date,{day:'2-digit'})}</strong><span>${date(e.date,{month:'short'})}</span></div><div class="event-summary"><b>${esc(e.title || 'Encontro')}</b><p>${esc(e.time || 'Horário a confirmar')}${e.speaker ? ' · ' + esc(e.speaker) : ''}</p>${linkTo}</div></article>`;
}
function profileCard(person) {
  const photo = person.photo_url && safeURL(person.photo_url)
    ? `<img class="mentee-profile-photo" src="${esc(safeURL(person.photo_url))}" alt="${esc(person.photo_alt || 'Foto de ' + person.name)}" loading="lazy" decoding="async">`
    : '<div class="mentee-profile-placeholder" aria-hidden="true">✦</div>';
  return `<article class="card mentee-profile-card">${photo}<div><h3>${esc(person.name)}</h3>${person.role ? `<p class="profile-role">${esc(person.role)}</p>` : ''}${person.area ? `<p class="profile-area">${esc(person.area)}</p>` : ''}${person.bio ? `<p>${esc(person.bio)}</p>` : ''}</div></article>`;
}
function accessCard(icon, title, desc, href, cta = 'Abrir') {
  const u = href ? safeURL(href) : '';
  const inner = `<span class="access-icon" aria-hidden="true">${icon}</span><span class="access-copy"><b>${esc(title)}</b><small>${esc(desc)}</small></span>`;
  return u
    ? `<a class="access-card" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${inner}<span class="access-cta">${esc(cta)} ↗</span></a>`
    : `<div class="access-card is-pending" aria-disabled="true">${inner}<span class="access-cta">Em breve</span></div>`;
}
function accessGrid() {
  const L = D.mentee_links || {};
  const form1 = (D.form_links || []).find(f => f.audience === 'mentorada' && f.published === true && Number(f.number) === 1);
  return `<div class="access-grid">${[
    accessCard('📚', 'Classroom', 'Atividades, enunciados e entregas', L.classroom || D.classroom_url, 'Abrir Classroom'),
    accessCard('💬', 'Grupo das mentoradas', 'Avisos e conversas da turma', L.group, 'Entrar no grupo'),
    accessCard('📖', 'Guias beta no Drive', 'Guias de apoio à pesquisa', L.guides, 'Abrir pasta'),
    accessCard('☑', 'Formulário 1', form1 ? 'Acompanhamento obrigatório' : 'Aparece aqui quando for liberado', form1?.url, 'Responder'),
    accessCard('📅', 'Calendário do programa', 'Datas e encontros', L.calendar || D.calendar_url, 'Abrir calendário')
  ].join('')}</div>`;
}
const noteKey = n => `ppe-mentorada-caderno-semana-${Number(n)}`;
function savedNote(n) {
  try { return JSON.parse(localStorage.getItem(noteKey(n)) || '{}'); } catch { return {}; }
}
function weekProgress(w) {
  const index = Math.max(0, D.weeks.findIndex(x => x.number === w.number));
  return Math.round(((index + 1) / Math.max(1, D.weeks.length)) * 100);
}
const views = {
  inicio() {
    const w = currentWeek(), upcoming = D.events.filter(e => e.date && e.date >= today()).slice(0, 3);
    const progress = w ? weekProgress(w) : 0;
    return `<section class="hero mentee-hero"><div><div class="eyebrow">ESPAÇO DAS MENTORADAS · TURMA 2026</div><h1>${esc(copy('mentoradas.home.title','Sua pesquisa começa com uma pergunta.'))}</h1><p>${esc(copy('mentoradas.home.intro','Aqui você encontra o percurso, os encontros, os formulários e os materiais do programa.'))}</p><div class="buttons"><a class="button yellow" href="#percurso">Acompanhar percurso</a>${link(D.classroom_url, 'Abrir Classroom', 'button outline')}</div></div><div class="hero-art" aria-hidden="true"><div class="orbit"><span class="star">✦</span><i class="dot"></i></div><span class="note">curiosidade · método · autoria</span></div></section>
      <section class="access-hub" aria-labelledby="acessos-titulo"><div class="access-head"><div><div class="eyebrow">ACESSOS DO PROGRAMA</div><h2 id="acessos-titulo">${esc(copy('mentoradas.home.access_title','Materiais, entregas e comunidade'))}</h2></div><p>${esc(copy('mentoradas.home.access_intro','Os enunciados e as entregas oficiais ficam no Classroom. Use os atalhos para chegar rapidamente ao que precisa.'))}</p></div>${accessGrid()}</section>
      <section class="path-progress card" aria-label="Etapa prevista no calendário"><div class="progress-copy"><div><div class="eyebrow">ETAPA PREVISTA NO CALENDÁRIO</div><h2>${w ? 'Semana ' + Number(w.number) + ' de ' + D.weeks.length : 'Percurso do programa'}</h2><p>Esta indicação acompanha as datas do programa; não mede seu progresso individual.</p></div><strong>${progress}%</strong></div><div class="progress-track" role="progressbar" aria-label="Etapa prevista no calendário" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><span style="width:${progress}%"></span></div></section>
      <div class="section-title"><h2>Para agora</h2><a class="text-button" href="#diario">Abrir caderno de bordo</a></div><div class="grid two home-panels">${w ? weekCard(w) : '<article class="card"><h3>Semana atual</h3><p>Em breve.</p></article>'}<section class="card next-events"><div class="topline"><div><div class="eyebrow">PRÓXIMOS ENCONTROS</div><h3>Agenda do programa</h3></div><a class="text-button" href="#agenda">Ver agenda</a></div>${upcoming.map(eventRow).join('') || '<p class="mini-note">Nenhum encontro futuro está listado no momento.</p>'}</section></div>
      <div class="section-title"><h2>Acesso rápido</h2></div><div class="grid three"><a class="resource quick-link" href="#formularios"><span class="eyebrow">ACOMPANHAMENTO</span><h3>Formulários obrigatórios</h3><p>Veja o que já foi liberado e a data de cada etapa.</p></a><a class="resource quick-link" href="#materiais"><span class="eyebrow">BIBLIOTECA</span><h3>Materiais do programa</h3><p>Encontre anexos por semana e os guias disponíveis.</p></a><a class="resource quick-link" href="#mural"><span class="eyebrow">COMUNIDADE</span><h3>Mural de pesquisadoras</h3><p>Conheça os perfis que têm autorização de publicação.</p></a></div>`;
  },
  percurso() {
    const q = fold(weekSearch);
    const weeks = D.weeks.filter(w => fold(`Semana ${w.number} ${w.title} ${w.summary}`).includes(q));
    return `<div class="eyebrow">PERCURSO DO PROGRAMA</div><h1>${esc(copy('mentoradas.percurso.title','Semanas de pesquisa'))}</h1><p class="muted">${esc(copy('mentoradas.percurso.intro','As semanas são liberadas conforme o calendário. Abra uma etapa disponível para ver orientações e materiais.'))}</p><div class="path-toolbar"><label class="search-label">Buscar no percurso<input id="week-search" class="search" type="search" value="${esc(weekSearch)}" placeholder="Título ou tema"></label><span class="results-count" aria-live="polite">${weeks.length} de ${D.weeks.length} semanas</span></div><div class="grid three">${weeks.map(weekCard).join('') || '<div class="empty">Nenhuma semana encontrada.</div>'}</div>`;
  },
  mural() {
    const people = D.mentees || [];
    return `<div class="eyebrow">COMUNIDADE · TURMA 2026</div><h1>${esc(copy('mentoradas.mural.title','Mural das pesquisadoras'))}</h1><p class="muted">${esc(copy('mentoradas.mural.intro','Este espaço reúne apenas perfis cuja autorização de publicação foi registrada pela equipe.'))}</p>${people.length ? `<div class="grid three">${people.map(profileCard).join('')}</div>` : '<section class="card empty-profile"><div class="eyebrow">EM BREVE</div><h2>O mural está sendo preparado</h2><p>Os perfis serão exibidos quando houver informações e autorização registradas.</p></section>'}`;
  },
  agenda() {
    const [year, monthNumber] = month.split('-').map(Number);
    const first = new Date(year, monthNumber - 1, 1);
    const dayCount = new Date(year, monthNumber, 0).getDate();
    const months = [...new Set([...(D.events || []).map(e => String(e.date || '').slice(0, 7)).filter(Boolean), month])].sort();
    const kinds = [...new Set((D.events || []).map(e => e.kind).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const allMonthEvents = (D.events || []).filter(e => String(e.date || '').startsWith(month) && eventMatches(e));
    const futureCount = (D.events || []).filter(e => e.date >= today()).length;
    const monthName = date(month + '-01', { month:'long', year:'numeric' });
    const monthWeeks = (D.weeks || []).filter(w => w.published === true && w.start.slice(0, 7) <= month && w.end.slice(0, 7) >= month);
    return `<div class="intro-line"><div><div class="eyebrow">DATAS DO PROGRAMA</div><h1>${esc(copy('mentoradas.agenda.title', 'Agenda de encontros'))}</h1><p>${esc(copy('mentoradas.agenda.intro', 'Consulte as datas e abra o link do encontro quando ele estiver disponível.'))}</p></div>${D.calendar_url ? link(D.calendar_url, 'Abrir calendário') : ''}</div>
      <div class="agenda-summary"><div><strong>${futureCount}</strong><span>encontros previstos a partir de hoje</span></div><div><strong>${allMonthEvents.length}</strong><span>eventos no mês selecionado</span></div><div><strong>${(D.events || []).length}</strong><span>eventos listados nesta área</span></div></div>
      <section class="agenda-toolbar" aria-label="Organizar agenda"><div class="agenda-toolbar-top"><div class="segmented" role="group" aria-label="Visualização da agenda">${[['calendar','Calendário mensal'],['list','Lista do programa']].map(([view, label]) => `<button data-agenda-view="${view}" aria-pressed="${agendaView === view}" class="${agendaView === view ? 'active' : ''}">${label}</button>`).join('')}</div><label class="agenda-search-label">Buscar encontro<input id="event-search" type="search" class="search" value="${esc(eventSearch)}" placeholder="Nome, tema ou convidada"></label></div><div class="filterbar agenda-types">${[['all','Todos'], ...kinds.map(kind => [kind, kind])].map(([value, label]) => `<button class="filter ${eventKind === value ? 'active' : ''}" aria-pressed="${eventKind === value}" data-event-kind="${esc(value)}">${esc(label)}</button>`).join('')}</div>${agendaView === 'list' ? `<label class="agenda-period-label">Período<select id="agenda-range"><option value="all" ${agendaRange === 'all' ? 'selected' : ''}>Todo o programa</option><option value="upcoming" ${agendaRange === 'upcoming' ? 'selected' : ''}>A partir de hoje</option><option value="past" ${agendaRange === 'past' ? 'selected' : ''}>Datas anteriores</option></select></label>` : ''}</section>
      ${agendaView === 'calendar' ? `<div class="calendar-layout"><div><section class="calendar"><div class="month-head"><label class="month-select-label">Mês<select id="agenda-month" aria-label="Escolher mês">${months.map(value => `<option value="${value}" ${value === month ? 'selected' : ''}>${date(value + '-01', { month:'long', year:'numeric' })}</option>`).join('')}</select></label><div class="month-nav">${button('prev-month', '‹', '', 'aria-label="Mês anterior"')}${button('next-month', '›', '', 'aria-label="Próximo mês"')}</div></div><div class="cal-grid">${['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(day => `<span class="dayname">${day}</span>`).join('')}${Array.from({ length:first.getDay() }, () => '<span></span>').join('')}${Array.from({ length:dayCount }, (_, index) => { const dateKey = `${month}-${String(index + 1).padStart(2, '0')}`; const entries = (D.events || []).filter(e => e.date === dateKey && eventMatches(e)); return `<button class="day ${entries.length ? 'has-events' : ''} ${dateKey === selectedDay ? 'selected' : ''} ${dateKey === today() ? 'today' : ''}" data-date="${dateKey}" aria-pressed="${dateKey === selectedDay}" aria-label="${date(dateKey, { day:'numeric', month:'long' })}, ${entries.length} evento(s)"><span>${index + 1}</span><span class="dots">${entries.slice(0, 4).map(() => '<i></i>').join('')}</span></button>`; }).join('')}</div><p class="cal-legend">Escolha uma data para consultar os eventos. Os dias destacados têm registros conforme o filtro selecionado.</p><div class="calendar-shortcuts">${button('agenda-today', 'Mês atual', 'text-button')}${button('clear-day', 'Mostrar mês inteiro', 'text-button')}</div></section><div class="calendar-week-context"><h3>Percurso liberado neste mês</h3>${monthWeeks.map(w => `<button data-week="${Number(w.number)}"><span>SEMANA ${Number(w.number)}</span><b>${esc(w.title)}</b><small>${date(w.start)} a ${date(w.end)}</small></button>`).join('') || '<p>Nenhuma semana liberada neste mês.</p>'}</div></div><section><div class="section-title agenda-results-title"><h2>${selectedDay ? date(selectedDay, { day:'numeric', month:'long' }) : esc(monthName)}</h2></div><div id="agenda-results">${agendaResults()}</div></section></div>` : `<section id="agenda-results" class="agenda-full-list">${agendaResults()}</section>`}
      <aside class="notice"><b>Como ler esta agenda:</b> os eventos exibidos foram publicados para as mentoradas. Horários e links aparecem conforme as informações cadastradas pela equipe. Um registro passado não confirma a realização do encontro.</aside>`;
  },
  formularios() {
    const forms = (D.form_links || []).filter(f => f.audience === 'mentorada' && f.published === true).sort((a, b) => Number(a.number) - Number(b.number));
    return `<div class="eyebrow">ACOMPANHAMENTO</div><h1>${esc(copy('mentoradas.formularios.title','Formulários obrigatórios'))}</h1><p class="muted">${esc(copy('mentoradas.formularios.intro','Os formulários aparecem aqui quando a equipe publica o link. A data prevista, quando existe, é apenas uma referência e não libera o formulário.'))}</p><div class="grid two">${forms.map(f => `<article class="card form-card"><div class="topline"><span class="pill green">LIBERADO</span>${f.release_date ? `<strong>Data prevista: ${date(f.release_date,{day:'2-digit',month:'2-digit',year:'numeric'})}</strong>` : ''}</div><h2>Formulário ${Number(f.number)}</h2><p>Abra o formulário oficial e envie as respostas pelo próprio Google Forms.</p>${link(f.url,'Responder formulário','button small')}</article>`).join('') || '<section class="card empty-profile"><div class="eyebrow">AGUARDE</div><h2>Nenhum formulário liberado ainda</h2><p>Quando a equipe publicar um formulário, o botão para responder aparece nesta área.</p></section>'}</div>`;
  },
  materiais() {
    const q = fold(materialSearch);
    const weeks = D.weeks.filter(w => openWeek(w) && (w.files || []).length && fold(`Semana ${w.number} ${w.title} ${(w.files || []).map(f => f.label).join(' ')}`).includes(q));
    const guides = (D.guide_catalog || []).filter(g => fold(g.title).includes(q));
    return `<div class="eyebrow">PARA ESTUDAR</div><h1>${esc(copy('mentoradas.materiais.title','Materiais do programa'))}</h1><p class="muted">${esc(copy('mentoradas.materiais.intro','Os anexos oficiais ficam organizados por semana. Os guias abaixo seguem os links de referência já cadastrados.'))}</p><label class="search-label materials-search">Buscar material<input id="material-search" class="search" type="search" value="${esc(materialSearch)}" placeholder="Semana, título ou guia"></label><div class="grid three">${weeks.map(w => `<article class="resource"><div class="eyebrow">SEMANA ${Number(w.number)}</div><h3>${esc(w.title)}</h3>${(w.files || []).map(f => link(f.url,f.label)).join('')}</article>`).join('') || '<p class="mini-note">Nenhum material corresponde à busca ou está liberado ainda.</p>'}</div><div class="section-title"><h2>Biblioteca de guias</h2></div><div class="grid three">${guides.map(g => `<article class="resource"><h3>${esc(g.title)}</h3>${link(g.url,'Abrir guia no Drive')}</article>`).join('') || '<p class="mini-note">Nenhum guia corresponde à busca.</p>'}</div>`;
  },
  diario() {
    const w = D.weeks.find(x => Number(x.number) === Number(selectedNoteWeek)) || currentWeek();
    if (!w) return `<div class="eyebrow">CADERNO DE BORDO</div><h1>${esc(copy('mentoradas.diario.title','Anotações de pesquisa'))}</h1><p class="muted">${esc(copy('mentoradas.diario.intro','Use este espaço para guardar ideias e dúvidas. As anotações ficam somente neste navegador e neste dispositivo; não são enviadas ao programa.'))}</p>`;
    selectedNoteWeek = String(w.number);
    const note = savedNote(w.number);
    return `<div class="eyebrow">CADERNO DE BORDO</div><h1>${esc(copy('mentoradas.diario.title','Anotações de pesquisa'))}</h1><p class="muted">${esc(copy('mentoradas.diario.intro','Use este espaço para guardar ideias e dúvidas. As anotações ficam somente neste navegador e neste dispositivo; não são enviadas ao programa.'))}</p><div class="diary-toolbar"><label class="select-label">Semana<select id="diary-week">${D.weeks.map(x => `<option value="${Number(x.number)}"${Number(x.number)===Number(w.number)?' selected':''}>Semana ${Number(x.number)} · ${esc(x.title || 'Pesquisa')}</option>`).join('')}</select></label><span class="pill gray">PRIVADO NESTE DISPOSITIVO</span></div><section class="card diary-card"><label>O que descobri ou entendi?<textarea data-note="discovery" rows="4" maxlength="4000">${esc(note.discovery)}</textarea></label><label>Que dúvida ou pergunta apareceu?<textarea data-note="question" rows="4" maxlength="4000">${esc(note.question)}</textarea></label><label>Qual pode ser meu próximo passo?<textarea data-note="next" rows="4" maxlength="4000">${esc(note.next)}</textarea></label><div class="buttons"><button class="button" data-action="save-note">Salvar anotações</button><button class="button outline" data-action="clear-note">Apagar desta semana</button></div><p id="diary-status" class="mini-note" role="status" aria-live="polite"></p></section>`;
  }
};
const labels = () => ({ inicio:copy('mentoradas.menu.inicio','Visão geral'), percurso:copy('mentoradas.menu.percurso','Percurso das semanas'), mural:copy('mentoradas.menu.mural','Mural das pesquisadoras'), agenda:copy('mentoradas.menu.agenda','Agenda de encontros'), formularios:copy('mentoradas.menu.formularios','Formulários obrigatórios'), materiais:copy('mentoradas.menu.materiais','Materiais do programa'), diario:copy('mentoradas.menu.diario','Caderno de bordo') });
const fold = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const eventMatches = e => (eventKind === 'all' || e.kind === eventKind) && fold(`${e.title} ${e.theme || ''} ${e.speaker || ''} ${e.kind || ''}`).includes(fold(eventSearch).trim());
function agendaEvents() {
  return (D.events || []).filter(e => eventMatches(e) && (agendaView === 'calendar'
    ? String(e.date || '').startsWith(month) && (!selectedDay || e.date === selectedDay)
    : agendaRange === 'all' || agendaRange === 'upcoming' && e.date >= today() || agendaRange === 'past' && e.date < today()))
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
}
function eventCard(e) {
  const past = e.date < today();
  return `<article class="agenda-event"><div class="agenda-event-heading"><div class="date-tile"><strong>${date(e.date, { day:'2-digit' })}</strong><span>${date(e.date, { month:'short' })}</span></div><div><span class="eyebrow">${esc(e.kind || 'Encontro')} · ${date(e.date, { year:'numeric' })}</span><h3>${esc(e.title || 'Encontro')}</h3><p class="event-state">${past ? 'Data anterior · realização não confirmada' : 'Encontro previsto'}</p></div></div>${e.theme ? `<p><b>Tema:</b> ${esc(e.theme)}</p>` : ''}${e.description ? `<p>${esc(e.description)}</p>` : ''}<dl class="event-facts"><div><dt>Horário</dt><dd>${esc(e.time || 'A confirmar')}</dd></div>${e.speaker ? `<div><dt>Convidada</dt><dd>${esc(e.speaker)}</dd></div>` : ''}</dl><div class="buttons">${e.meeting_url ? link(e.meeting_url, 'Abrir encontro', 'button small') : '<span class="pill gray">Link a confirmar</span>'}${e.recording_url ? link(e.recording_url, 'Ver gravação', 'button small outline') : ''}</div></article>`;
}
function agendaResults() {
  const events = agendaEvents();
  return `<p class="results-count" role="status">${events.length} ${events.length === 1 ? 'encontro' : 'encontros'}</p>${events.map(eventCard).join('') || '<div class="empty"><h3>Nenhum encontro neste recorte</h3><p>Escolha outro mês ou ajuste os filtros para consultar a agenda.</p>' + button('agenda-reset', 'Limpar filtros', 'button small outline') + '</div>'}`;
}
function renderMain() {
  page = location.hash.slice(1); if (!views[page]) page = 'inicio';
  $('#breadcrumb').textContent = labels()[page];
  document.querySelectorAll('nav [data-page]').forEach(a => { a.classList.toggle('active', a.dataset.page === page); const target = [...a.querySelectorAll('span')].find(s => !s.classList.contains('material-symbols-outlined')); if (target && labels()[a.dataset.page]) target.textContent = labels()[a.dataset.page]; });
  $('#main').innerHTML = views[page]();
}
function detail(w) {
  const block = (title, content) => !content || (Array.isArray(content) && !content.length) ? '' : `<section class="detail-block"><h3>${title}</h3>${Array.isArray(content) ? `<ol>${content.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : `<p style="white-space:pre-line">${esc(content)}</p>`}</section>`;
  return `<div class="eyebrow">SEMANA ${Number(w.number)}</div><h2 id="dialog-title" class="dialog-title">${esc(w.title || 'Etapa de pesquisa')}</h2>${block('Sobre esta semana',w.summary)}${block('Entenda a ideia',w.concept)}${block('Passo a passo',w.steps)}${block('O que entregar',w.delivery)}${block('Material de apoio',w.publication?.support)}<div class="buttons">${(w.files || []).map(f => link(f.url,f.label)).join('')}${link(w.classroom_url || D.classroom_url,'Entregar no Classroom','button small')}</div>`;
}
function refreshSearch(id) { if (!D) return; const before = id ? document.getElementById(id) : null; const caret = before && typeof before.selectionStart === 'number' ? before.selectionStart : null; render(); const after = id ? document.getElementById(id) : null; if (after) { after.focus(); if (caret !== null) after.setSelectionRange(caret, caret); } }
document.addEventListener('input', event => {
  if (event.target.id === 'week-search') { weekSearch = event.target.value; refreshSearch('week-search'); }
  if (event.target.id === 'material-search') { materialSearch = event.target.value; refreshSearch('material-search'); }
  if (event.target.id === 'event-search') { eventSearch = event.target.value; refreshSearch('event-search'); }
});
document.addEventListener('change', event => {
  if (event.target.id === 'event-kind') { eventKind = event.target.value; refreshSearch('event-kind'); }
  if (event.target.id === 'agenda-month') { month = event.target.value; selectedDay = ''; render(); }
  if (event.target.id === 'agenda-range') { agendaRange = event.target.value; render(); }
  if (event.target.id === 'diary-week') { selectedNoteWeek = event.target.value; render(); }
});
document.addEventListener('click', event => {
  if (event.target.closest('.close')) return $('#dialog').close();
  const agendaViewButton = event.target.closest('[data-agenda-view]'); if (agendaViewButton) { agendaView = agendaViewButton.dataset.agendaView; selectedDay = ''; render(); return; }
  const agendaKindButton = event.target.closest('[data-event-kind]'); if (agendaKindButton) { eventKind = agendaKindButton.dataset.eventKind; selectedDay = ''; render(); return; }
  const agendaDateButton = event.target.closest('[data-date]'); if (agendaDateButton) { selectedDay = agendaDateButton.dataset.date; render(); return; }
  const agendaAction = event.target.closest('[data-action="prev-month"],[data-action="next-month"],[data-action="agenda-today"],[data-action="clear-day"],[data-action="agenda-reset"]');
  if (agendaAction) { if (agendaAction.dataset.action === 'agenda-today') { month = today().slice(0, 7); selectedDay = ''; } else if (agendaAction.dataset.action === 'clear-day') selectedDay = ''; else if (agendaAction.dataset.action === 'agenda-reset') { eventKind = 'all'; eventSearch = ''; agendaRange = 'all'; selectedDay = ''; } else { const [year, monthNo] = month.split('-').map(Number); const next = new Date(year, monthNo - 1 + (agendaAction.dataset.action === 'next-month' ? 1 : -1), 1); month = `${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}`; selectedDay = ''; } render(); return; }
  const w = event.target.closest('[data-week]');
  if (w) { const selected = D.weeks.find(x => Number(x.number) === Number(w.dataset.week)); if (selected) { $('#dialog-content').innerHTML = detail(selected); $('#dialog').showModal(); } }
  if (event.target.closest('[data-action="classroom"]') && D?.classroom_url) window.open(url(D.classroom_url),'_blank','noopener');
  if (event.target.closest('[data-action="save-note"]')) {
    const week = D.weeks.find(x => Number(x.number) === Number(selectedNoteWeek));
    if (!week) return;
    const data = Object.fromEntries([...document.querySelectorAll('[data-note]')].map(el => [el.dataset.note, el.value]));
    try { localStorage.setItem(noteKey(week.number), JSON.stringify(data)); $('#diary-status').textContent = 'Anotações salvas somente neste navegador.'; }
    catch { $('#diary-status').textContent = 'Não foi possível salvar neste navegador. Verifique o espaço disponível.'; }
  }
  if (event.target.closest('[data-action="clear-note"]')) {
    const week = D.weeks.find(x => Number(x.number) === Number(selectedNoteWeek));
    if (!week || !confirm('Apagar as anotações salvas para esta semana neste navegador?')) return;
    try { localStorage.removeItem(noteKey(week.number)); render(); } catch { $('#diary-status').textContent = 'Não foi possível apagar as anotações.'; }
  }
});
window.addEventListener('hashchange', () => { if (D) render(); });
async function loadPanel() {
  const main = $('#main');
  main.innerHTML = '<div class="loading" role="status">Preparando o seu percurso…</div>';
  const watchdog=setTimeout(()=>{if(main.querySelector('.loading'))main.innerHTML=`<div class="empty load-error" role="alert"><h2>O percurso está demorando para abrir.</h2><p>Confira sua conexão e tente novamente. Se o problema continuar, avise a coordenação.</p><button class="button small" type="button" data-retry-panel>Tentar novamente</button></div>`},15000);
  try {
    const response = await fetch('/api/content?area=mentorada', { cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(response.status === 401 ? 'O conteúdo não foi liberado pelo servidor.' : 'O servidor não conseguiu carregar o conteúdo.');
    D = await response.json();
    if (!Array.isArray(D.weeks)) D.weeks = [];
    if (!Array.isArray(D.events)) D.events = [];
    render();
  } catch (error) {
    main.innerHTML = `<div class="empty load-error" role="alert"><h2>Não foi possível abrir o painel agora.</h2><p>${esc(error?.name === 'TimeoutError' ? 'A conexão demorou mais do que o esperado.' : 'Confira sua conexão e tente novamente.')}</p><button class="button small" type="button" data-retry-panel>Tentar novamente</button></div>`;
  }
}
document.addEventListener('click', event => {
  if (event.target.closest('[data-retry-panel]')) loadPanel();
});
loadPanel();

// Avisos da coordenação: aparecem no topo de todas as páginas do painel.
function renderAvisos(){
  const main = document.getElementById('main'); if (!main || !D) return;
  let slot = document.getElementById('avisos-slot');
  if (!slot) { slot = document.createElement('section'); slot.id = 'avisos-slot'; slot.setAttribute('aria-live', 'polite'); main.parentNode.insertBefore(slot, main); }
  const hoje = today();
  const lista = (D.avisos || []).filter(a => a && a.active !== false && (!a.from || a.from <= hoje) && (!a.to || a.to >= hoje) && (!a.audience || a.audience === 'todas' || a.audience === 'mentorada'));
  slot.innerHTML = lista.map(a => `<div class="notice aviso-item" role="note"><strong>${esc(a.title || 'Aviso')}</strong>${a.text ? `<p style="white-space:pre-line;margin:6px 0 0">${esc(a.text)}</p>` : ''}</div>`).join('');
}
function renderExtras(){
  const main = document.getElementById('main'); if (!main || !D) return;
  let slot = document.getElementById('extras-slot');
  if (!slot) {
    slot = document.createElement('section'); slot.id = 'extras-slot'; slot.style.cssText = 'max-width:900px;margin:24px auto;padding:0 16px';
    slot.innerHTML = '<div id="extras-content"></div>';
    main.parentNode.insertBefore(slot, main.nextSibling);
  }
  if (!slot.dataset.ligado) {
    slot.dataset.ligado = '1';
    slot.addEventListener('change', e => { const c = e.target.closest('[data-checklist]'); if (!c) return; try { const f = JSON.parse(localStorage.getItem('ppe_checklist') || '{}') || {}; f[c.dataset.checklist] = c.checked; localStorage.setItem('ppe_checklist', JSON.stringify(f)); } catch {} });
    slot.addEventListener('change', e => { const c = e.target.closest('[data-habilidade]'); if (!c) return; try { const f = JSON.parse(localStorage.getItem('ppe_habilidades') || '{}') || {}; f[c.dataset.habilidade] = c.checked; localStorage.setItem('ppe_habilidades', JSON.stringify(f)); } catch {} });
    slot.addEventListener('click', async e => {
      const b = e.target.closest('[data-nota]'); if (!b) return;
      const box = b.closest('#avaliacao-box'), st = box.querySelector('.status');
      st.textContent = 'Enviando…';
      try {
        const r = await fetch('/api/avaliacao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ semana: Number(b.dataset.semana), nota: Number(b.dataset.nota) }) });
        if (r.status === 201) { try { localStorage.setItem('ppe_avaliado_' + b.dataset.semana, '1'); } catch {} box.innerHTML = '<p style="margin:0">Obrigada pela avaliação!</p>'; }
        else { const j = await r.json().catch(() => ({})); st.textContent = j.error || 'Não foi possível enviar.'; }
      } catch { st.textContent = 'Sem conexão. Tente novamente.'; }
    });
  }
  if (!document.getElementById('duvida-form')) {
    const box = document.createElement('div');
    box.innerHTML = `<h2 style="font-size:1.4rem;margin:32px 0 6px">Caixa de dúvidas</h2><p style="margin:0 0 12px">Escreva sua dúvida. A equipe responde por aqui; depois de respondida, ela aparece em “Perguntas respondidas” para todas. Seu nome é opcional.</p><form id="duvida-form" style="display:grid;gap:10px;background:#fff;border:1px solid #e3d6f5;border-radius:12px;padding:14px"><label>Nome (opcional)<input name="nome" maxlength="80" style="width:100%"></label><label>Sua dúvida<textarea name="texto" rows="4" minlength="5" maxlength="1000" required style="width:100%"></textarea></label><input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px"><div><button type="submit" style="background:#4b1e8a;color:#fff;border:0;border-radius:8px;padding:10px 16px;cursor:pointer">Enviar dúvida</button></div><p class="status" aria-live="polite" style="margin:0"></p></form>`;
    slot.appendChild(box);
    box.querySelector('#duvida-form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, st = f.querySelector('.status');
      st.textContent = 'Enviando…';
      try {
        const r = await fetch('/api/duvidas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: f.nome.value.trim(), texto: f.texto.value.trim(), website: f.website.value }) });
        const j = await r.json().catch(() => ({}));
        if (r.status === 201) { f.reset(); st.textContent = 'Dúvida enviada. Obrigada! Quando a equipe responder, ela aparece em “Perguntas respondidas”.'; }
        else st.textContent = j.error || 'Não foi possível enviar. Tente novamente.';
      } catch { st.textContent = 'Sem conexão. Tente novamente.'; }
    });
  }

  const pub = (D.weeks || []).filter(w => w.published === true);
  const ultima = pub.reduce((m, w) => Math.max(m, Number(w.number) || 0), 0);
  let habs = []; try { habs = [...new Set(pub.map(w => w.habilidade).filter(Boolean))]; } catch {}
  let feitas = {}; try { feitas = JSON.parse(localStorage.getItem('ppe_habilidades') || '{}') || {}; } catch {}
  let avaliado = false; try { avaliado = !!ultima && localStorage.getItem('ppe_avaliado_' + ultima) === '1'; } catch {}
  const habilidades = habs.length ? `<div style="${card};margin-bottom:24px"><h2 style="font-size:1.4rem;margin:0 0 8px">Habilidades desta jornada</h2><p style="margin:0 0 8px;color:#555">Marque as que você já praticou. Fica salvo só neste navegador.</p>${habs.map(h => `<label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" data-habilidade="${esc(h)}"${feitas[h] ? ' checked' : ''}> ${esc(h)}</label>`).join('')}</div>` : '';
  const avaliacao = ultima && !avaliado ? `<div style="${card};margin-bottom:24px" id="avaliacao-box"><h2 style="font-size:1.4rem;margin:0 0 8px">Como foi o encontro da semana ${ultima}?</h2><p style="margin:0 0 8px;color:#555">Nota de 1 (pouco) a 5 (muito). É anônimo.</p><div style="display:flex;gap:8px;flex-wrap:wrap">${[1,2,3,4,5].map(n => `<button type="button" data-nota="${n}" data-semana="${ultima}" style="border:1px solid #4b1e8a;background:#fff;color:#4b1e8a;border-radius:8px;padding:8px 14px;cursor:pointer">${n}</button>`).join('')}</div><p class="status" aria-live="polite" style="margin:8px 0 0"></p></div>` : '';
  const card = 'background:#fff;border:1px solid #e3d6f5;border-radius:12px;padding:12px 14px';
  const combinados = D.combinados ? `<div style="${card};margin-bottom:24px"><h2 style="font-size:1.4rem;margin:0 0 8px">Combinados da dupla</h2><div style="white-space:pre-line">${esc(D.combinados)}</div></div>` : '';
  const faq = (D.faq || []).length ? `<h2 style="font-size:1.4rem;margin:0 0 12px">Perguntas respondidas</h2><div style="display:grid;gap:10px;margin-bottom:24px">${D.faq.map(f => `<details style="${card}"><summary><strong>${esc(f.texto)}</strong></summary><p style="white-space:pre-line;margin:8px 0 0">${esc(f.resposta || '')}</p></details>`).join('')}</div>` : '';
  const lista = (D.indicacoes || []).filter(i => i && i.titulo);
  const indicacoes = lista.length ? `<h2 style="font-size:1.4rem;margin:0 0 12px">Indicações e publicações</h2><ul style="list-style:none;padding:0;margin:0 0 24px;display:grid;gap:12px">${lista.map(i => `<li style="${card}"><span style="display:inline-block;font-size:.8rem;background:#f1eaff;color:#4b1e8a;border-radius:999px;padding:2px 10px;margin-bottom:6px">${esc(i.tipo || 'Indicação')}</span><div>${i.link ? `<a href="${esc(i.link)}" target="_blank" rel="noopener"><strong>${esc(i.titulo)}</strong></a>` : `<strong>${esc(i.titulo)}</strong>`}${i.autoria ? ` · ${esc(i.autoria)}` : ''}</div>${i.comentario ? `<p style="margin:6px 0 0">${esc(i.comentario)}</p>` : ''}</li>`).join('')}</ul>` : '';
function checklistHTML(){
  const w = (D.weeks || []).filter(x => x.published === true && Array.isArray(x.steps) && x.steps.length).sort((a, b) => Number(b.number) - Number(a.number))[0];
  if (!w) return '';
  let marc = {}; try { marc = JSON.parse(localStorage.getItem('ppe_checklist') || '{}') || {}; } catch {}
  return `<div style="background:#fff;border:1px solid #e3d6f5;border-radius:12px;padding:12px 14px;margin-bottom:24px"><h2 style="font-size:1.4rem;margin:0 0 8px">Checklist da semana ${esc(w.number)}</h2>${w.steps.map((s, i) => `<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0"><input type="checkbox" data-checklist="${w.number}|${i}"${marc[w.number + '|' + i] ? ' checked' : ''}> <span>${esc(s)}</span></label>`).join('')}</div>`;
}
  document.getElementById('extras-content').innerHTML = proximoEncontro() + checklistHTML() + habilidades + avaliacao + combinados + faq + indicacoes;
}
function proximoEncontro(){
  const hoje = today();
  const e = (D.events || []).filter(x => x && x.kind !== 'Formulário' && x.date >= hoje).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!e) return '';
  const dias = Math.round((new Date(e.date + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 86400000);
  const quando = dias === 0 ? 'Hoje' : dias === 1 ? 'Amanhã' : `Faltam ${dias} dias`;
  return `<div style="background:#4b1e8a;color:#fff;border-radius:12px;padding:14px 16px;margin-bottom:24px"><div style="font-size:.85rem;opacity:.9">Próximo encontro · ${quando}</div><strong style="font-size:1.1rem">${esc(e.title || 'Encontro')}</strong><div>${e.date.split('-').reverse().join('/')}${e.time ? ' · ' + esc(e.time) : ''}</div></div>`;
}
let buscaLigada = false;
function renderBusca(){
  const main = document.getElementById('main'); if (!main) return;
  main.querySelector('#busca-materiais')?.remove();
  const h = main.querySelector('h1');
  if (!h || !/Materiais/i.test(h.textContent)) return;
  const input = document.createElement('input');
  input.id = 'busca-materiais'; input.type = 'search'; input.placeholder = 'Buscar material pelo nome'; input.setAttribute('aria-label', 'Buscar material');
  input.style.cssText = 'width:100%;max-width:420px;margin:12px 0;padding:10px;border:1px solid #bbb;border-radius:8px;font:inherit';
  h.insertAdjacentElement('afterend', input);
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    main.querySelectorAll('.resource, .card').forEach(x => { x.hidden = !!q && !x.textContent.toLowerCase().includes(q); });
  });
}
function render(){ renderMain(); renderBusca(); renderAvisos(); renderExtras(); }
