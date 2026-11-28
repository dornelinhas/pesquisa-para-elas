(() => {
  const root = document.getElementById('eventos-lista');
  if (!root) return;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const safeUrl = value => { try { const u = new URL(String(value || '')); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
  const dayGap = date => Math.floor((Date.parse(date + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400000);
  const formatDate = date => new Date(date + 'T12:00:00Z').toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const draw = list => {
    const events = (Array.isArray(list) ? list : []).filter(e => e && e.title).sort((a,b) => String(a.date||'').localeCompare(String(b.date||'')));
    root.setAttribute('aria-busy','false');
    if (!events.length) {
      root.innerHTML = '<div class="evento-vazio"><h2 class="font-headline text-headline-md">Nenhum evento aberto divulgado no momento</h2><p>Os encontros exclusivos das participantes continuam nos painéis do programa.</p></div>';
      return;
    }
    root.innerHTML = events.map(e => {
      const date = validDate(e.date) ? e.date : '';
      const gap = date ? dayGap(date) : null;
      const dateLabel = date ? formatDate(date) : 'Data a definir';
      const countdown = gap === null ? '' : gap > 1 ? 'Faltam ' + gap + ' dias' : gap === 1 ? 'Falta 1 dia' : gap === 0 ? 'É hoje' : 'Evento realizado';
      const canJoin = gap !== null && gap >= 0 && safeUrl(e.url);
      const color = ['amarelo', 'lavanda', 'menta', 'rosa', 'branco'].includes(e.color) ? e.color : '';
      return '<article class="evento-card"' + (color ? ' data-color="' + color + '"' : '') + '> ' +
        (countdown ? '<span class="evento-contagem">' + esc(countdown) + '</span>' : '') +
        '<h2 class="font-headline text-headline-md">' + esc(e.title) + '</h2>' +
        '<p class="evento-data">' + esc(dateLabel) + (e.time ? ' · ' + esc(e.time) : '') + '</p>' +
        (e.text ? '<p>' + esc(e.text) + '</p>' : '') +
        '<div class="evento-acoes">' +
        (canJoin ? '<a class="inline-flex items-center justify-center px-5 py-3 rounded-full border-2 border-on-surface ink-shadow-sm bg-primary text-on-primary font-label" href="' + esc(safeUrl(e.url)) + '" target="_blank" rel="noopener noreferrer">Abrir evento</a>' : '') +
        '</div></article>';
    }).join('');
  };
  fetch('/api/site?slugs=conteudos', {cache:'no-store'})
    .then(r => r.ok ? r.json() : Promise.reject(new Error('Não foi possível carregar a agenda.')))
    .then(data => draw(data.public_events))
    .catch(() => { root.setAttribute('aria-busy','false'); root.innerHTML = '<div class="evento-vazio"><h2 class="font-headline text-headline-md">Não foi possível carregar os eventos agora</h2><p>Atualize a página em instantes.</p></div>'; });
})();