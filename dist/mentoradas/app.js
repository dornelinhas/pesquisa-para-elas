// Painel das mentoradas: mesmo visual do painel das mentoras, só com conteúdo para elas
let D, page = 'inicio';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
const date = (s, o = { day: '2-digit', month: 'short' }) => new Intl.DateTimeFormat('pt-BR', o).format(new Date(s + 'T12:00:00'));
const url = s => { s = String(s || ''); if (s.startsWith('docs/')) s = '/api/file?p=' + encodeURIComponent(s.slice(5)); try { const u = new URL(s, location.href); return ['https:', 'http:'].includes(u.protocol) ? u.href : '#'; } catch { return '#'; } };
const link = (u, label, cls = 'button outline small') => u ? `<a class="${cls}" href="${esc(url(u))}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : '';
const current = () => D.weeks.find(w => w.start <= today() && today() <= w.end) || D.weeks.find(w => w.start > today()) || D.weeks[D.weeks.length - 1];
const open_ = w => w.published || w.start <= today();

function weekCard(w) {
  return `<article class="card"><div class="topline"><span class="pill ${open_(w) ? 'green' : 'gray'}">SEMANA ${w.number}</span><small>${date(w.start)} a ${date(w.end)}</small></div><h3>${esc(w.title)}</h3><p>${esc(open_(w) ? w.summary : 'Em breve.')}</p>${open_(w) ? `<button class="button small" data-week="${w.number}">Abrir semana</button>` : ''}</article>`;
}
function eventRow(e) {
  return `<div class="event-row"><div class="date-tile"><strong>${date(e.date, { day: '2-digit' })}</strong><span>${date(e.date, { month: 'short' })}</span></div><div class="event-summary"><b>${esc(e.title)}</b><p>${esc(e.time || 'Horário a confirmar')}${e.speaker ? ' · ' + esc(e.speaker) : ''}</p>${link(e.meeting_url, 'Entrar no encontro')}</div></div>`;
}
const views = {
  inicio() {
    const w = current(), next = D.events.filter(e => e.date >= today()).slice(0, 4);
    return `<section class="hero"><div><div class="eyebrow">ESPAÇO DAS MENTORADAS · TURMA 2026</div><h1>Sua jornada de pesquisa.<br>Um passo de cada <em>vez.</em></h1><p>Acompanhe as semanas, suas atividades e os próximos encontros.</p><div class="buttons"><a class="button yellow" href="#percurso">Ver o percurso</a>${link(D.classroom_url, 'Abrir Classroom')}</div></div><div class="hero-art" aria-hidden="true"><div class="orbit"><span class="star">✦</span><i class="dot"></i></div><span class="note">curiosidade · método · autoria</span></div></section><div class="section-title"><h2>Um olhar para agora</h2></div><div class="grid two">${weekCard(w)}<div class="card">${next.map(eventRow).join('') || '<p>Nenhum encontro futuro no calendário.</p>'}</div></div>`;
  },
  percurso() { return `<div class="eyebrow">15 SEMANAS</div><h1>Percurso das semanas</h1><div class="grid three">${D.weeks.map(weekCard).join('')}</div>`; },
  agenda() { return `<div class="eyebrow">DATAS DO PROGRAMA</div><h1>Agenda de encontros</h1><div class="card">${D.events.map(eventRow).join('')}</div>`; },
  formularios() {
    return `<div class="eyebrow">ACOMPANHAMENTO</div><h1>Formulários das mentoradas</h1><div class="grid two">${(D.forms || []).map(f => { const l = D.form_links.find(x => x.number === f.number); return `<article class="card"><div class="topline"><span class="pill ${f.date <= today() ? 'green' : 'gray'}">${f.date <= today() ? 'DATA LIBERADA' : 'PRÓXIMA LIBERAÇÃO'}</span><strong>${date(f.date, { day: '2-digit', month: '2-digit', year: 'numeric' })}</strong></div><h2>Acompanhamento ${f.number}</h2>${l && f.date <= today() ? link(l.url, 'Responder formulário', 'button small') : '<p class="mini-note">Link em breve.</p>'}</article>`; }).join('')}</div>`;
  },
  materiais() {
    return `<div class="eyebrow">PARA ESTUDAR</div><h1>Materiais do programa</h1><div class="grid three">${D.weeks.filter(w => w.files && open_(w)).map(w => `<div class="resource"><div class="eyebrow">SEMANA ${w.number}</div><h3>${esc(w.title)}</h3>${w.files.map(f => link(f.url, f.label)).join('')}</div>`).join('') || '<p>Em breve.</p>'}</div><div class="section-title"><h2>Biblioteca de guias</h2></div><div class="grid three">${(D.guide_catalog || []).map(g => `<article class="resource"><h3>${esc(g.title)}</h3>${link(g.url, 'Abrir guia no Drive')}</article>`).join('')}</div>`;
  }
};
const labels = { inicio: 'Visão geral', percurso: 'Percurso das semanas', agenda: 'Agenda de encontros', formularios: 'Formulários obrigatórios', materiais: 'Materiais do programa' };
function render() {
  page = location.hash.slice(1); if (!views[page]) page = 'inicio';
  $('#breadcrumb').textContent = labels[page];
  document.querySelectorAll('nav [data-page]').forEach(a => a.classList.toggle('active', a.dataset.page === page));
  $('#main').innerHTML = views[page]();
}
function detail(w) {
  const block = (t, c) => c ? `<section class="detail-block"><h3>${t}</h3>${Array.isArray(c) ? `<ol>${c.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : `<p style="white-space:pre-line">${esc(c)}</p>`}</section>` : '';
  return `<div class="eyebrow">SEMANA ${w.number}</div><h2 id="dialog-title" class="dialog-title">${esc(w.title)}</h2>${block('Sobre esta semana', w.summary)}${block('Entenda a ideia', w.concept)}${block('Passo a passo', w.steps)}${block('O que entregar', w.delivery)}${block('Material de apoio', w.publication?.support)}<div class="buttons">${(w.files || []).map(f => link(f.url, f.label)).join('')}${link(w.classroom_url || D.classroom_url, 'Entregar no Classroom', 'button small')}</div>`;
}
document.addEventListener('click', e => {
  if (e.target.closest('.close')) return $('#dialog').close();
  const w = e.target.closest('[data-week]');
  if (w) { $('#dialog-content').innerHTML = detail(D.weeks.find(x => x.number === +w.dataset.week)); $('#dialog').showModal(); }
  if (e.target.closest('[data-action="classroom"]') && D?.classroom_url) window.open(url(D.classroom_url), '_blank', 'noopener');
});
window.addEventListener('hashchange', () => { if (D) { render(); window.scrollTo(0, 0); } });
(async () => {
  try {
    const r = await fetch('/api/content?area=mentorada');
    if (r.status === 401) { location.href = '/entrar.html?area=mentorada'; return; }
    if (!r.ok) throw new Error();
    D = await r.json(); render();
  } catch { $('#main').innerHTML = '<div class="empty">Não foi possível carregar. Atualize a página.</div>'; }
})();
