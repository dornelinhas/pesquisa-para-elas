(() => {
  if (new URLSearchParams(location.search).has('editar') && window.parent !== window) return;

  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const imageURL = value => {
    try { const url = new URL(String(value || ''), location.href); return url.protocol === 'https:' ? url.href : ''; } catch { return ''; }
  };
  const link = (url, label) => {
    const safe = imageURL(url);
    return safe ? `<a href="${escapeHTML(safe)}" target="_blank" rel="noopener noreferrer">${escapeHTML(label)}</a>` : '';
  };
  const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '')) ? String(value) : '';
  const photoMarkup = (person, large = false) => {
    const src = imageURL(person.photo_url);
    const alt = escapeHTML(person.photo_alt || `Foto de ${person.name}`);
    const className = large ? 'profile-modal-photo' : 'profile-photo';
    return src
      ? `<img class="${className}" src="${escapeHTML(src)}" alt="${alt}" loading="lazy" decoding="async">`
      : `<div class="${large ? 'profile-modal-photo-placeholder' : 'profile-photo-placeholder'}" aria-hidden="true">✦</div>`;
  };

  const card = (person, index) => {
    const areas = Array.isArray(person.areas) ? person.areas.filter(Boolean) : [];
    const label = `Abrir perfil de ${person.name}`;
    return `<div class="profile-card-shell" role="listitem"><button type="button" class="public-profile-card" data-profile-index="${index}" aria-label="${escapeHTML(label)}" aria-haspopup="dialog" aria-controls="mentor-profile-modal">${photoMarkup(person)}<span class="public-profile-copy"><span class="profile-card-name">${escapeHTML(person.name)}</span>${person.role ? `<span class="profile-role">${escapeHTML(person.role)}</span>` : ''}${person.area ? `<span class="profile-area">${escapeHTML(person.area)}</span>` : ''}${areas.length ? `<span class="profile-area">Também atua em: ${areas.map(escapeHTML).join(', ')}</span>` : ''}${person.bio ? `<span class="profile-bio">${escapeHTML(person.bio)}</span>` : ''}</span></button></div>`;
  };

  const modal = document.createElement('div');
  modal.id = 'mentor-profile-modal';
  modal.className = 'profile-modal-overlay';
  modal.hidden = true;
  modal.innerHTML = `<div class="profile-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="mentor-modal-title" tabindex="-1"><button class="profile-modal-close" type="button" aria-label="Fechar janela">×</button><div class="profile-modal-content"></div></div>`;
  document.body.append(modal);

  const dialog = modal.querySelector('.profile-modal-dialog');
  const modalContent = modal.querySelector('.profile-modal-content');
  const closeButton = modal.querySelector('.profile-modal-close');
  const state = { view: '', returnFocus: null, listTrigger: null, profileIndex: -1, profileFromList: false, previousOverflow: '' };
  let allMentors = [];

  const bindGrid = (grid, profiles) => { grid._profiles = profiles; };

  const extrasMarkup = person => {
    const items = [
      person.linkedin_description ? `<p><strong>LinkedIn:</strong> ${escapeHTML(person.linkedin_description)} ${link(person.linkedin_url, 'Ver perfil')}</p>` : (person.linkedin_url ? `<p><strong>LinkedIn:</strong> ${link(person.linkedin_url, 'Ver perfil')}</p>` : ''),
      validEmail(person.contact_email) ? `<p><strong>E-mail:</strong> <a href="mailto:${escapeHTML(validEmail(person.contact_email))}">${escapeHTML(validEmail(person.contact_email))}</a></p>` : '',
      person.contact_social ? `<p><strong>Rede social:</strong> ${person.contact_social_url ? link(person.contact_social_url, person.contact_social) : escapeHTML(person.contact_social)}</p>` : '',
      person.research_project ? `<p><strong>Projeto de pesquisa:</strong> ${escapeHTML(person.research_project)} ${link(person.research_project_url, 'Acessar projeto')}</p>` : '',
      person.experience ? `<p><strong>Experiência como mentora:</strong> ${escapeHTML(person.experience)}</p>` : '',
      person.message ? `<blockquote class="profile-message">${escapeHTML(person.message)}</blockquote>` : '',
      person.external_url ? `<p><strong>${escapeHTML(person.external_label || 'Outro link')}:</strong> ${link(person.external_url, person.external_label || 'Acessar link')}</p>` : ''
    ].filter(Boolean);
    return items.length ? `<div class="profile-modal-extras">${items.join('')}</div>` : '';
  };

  const renderProfile = person => {
    const areas = Array.isArray(person.areas) ? person.areas.filter(Boolean) : [];
    modalContent.innerHTML = `<div class="profile-modal-person">${photoMarkup(person, true)}<h2 id="mentor-modal-title">${escapeHTML(person.name)}</h2>${person.role ? `<p class="profile-role">${escapeHTML(person.role)}</p>` : ''}${person.area ? `<p class="profile-area">${escapeHTML(person.area)}</p>` : ''}${areas.length ? `<p class="profile-area">Também atua em: ${areas.map(escapeHTML).join(', ')}</p>` : ''}<div class="profile-modal-bio">${person.bio ? escapeHTML(person.bio) : 'Bio não informada.'}</div>${extrasMarkup(person)}</div>`;
    dialog.setAttribute('aria-labelledby', 'mentor-modal-title');
  };

  const renderAllMentors = focusIndex => {
    const cards = allMentors.map(card).join('');
    modalContent.innerHTML = `<div class="profile-modal-all"><h2 id="mentor-modal-title">Todas as mentoras</h2><p class="profile-modal-intro">Selecione um card para conhecer o perfil completo.</p>${cards ? `<div class="profile-grid profile-modal-grid" role="list" aria-label="Todas as mentoras">${cards}</div>` : '<p class="profile-modal-empty">Nenhuma mentora está disponível nesta edição.</p>'}</div>`;
    dialog.setAttribute('aria-labelledby', 'mentor-modal-title');
    const grid = modalContent.querySelector('.profile-modal-grid');
    if (grid) {
      bindGrid(grid, allMentors, true);
      if (Number.isInteger(focusIndex) && focusIndex >= 0) requestAnimationFrame(() => grid.querySelector(`[data-profile-index="${focusIndex}"]`)?.focus());
    }
  };

  const showModal = () => {
    if (modal.hidden) {
      state.previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      modal.hidden = false;
      requestAnimationFrame(() => closeButton.focus());
    } else {
      closeButton.focus();
    }
  };

  const openProfile = (person, opener, fromList = false, index = -1) => {
    if (modal.hidden) state.returnFocus = opener;
    state.view = 'profile';
    state.profileFromList = fromList;
    state.profileIndex = index;
    renderProfile(person);
    showModal();
  };

  document.addEventListener('click', event => {
    const button = event.target.closest?.('.public-profile-card[data-profile-index]');
    if (!button) return;
    const grid = button.closest('.profile-grid');
    const profiles = grid?._profiles;
    const index = Number(button.dataset.profileIndex);
    const person = Array.isArray(profiles) ? profiles[index] : null;
    if (!person) return;
    openProfile(person, button, Boolean(grid.classList.contains('profile-modal-grid')), index);
  });

  const fetchMentorsIfNeeded = async () => {
    if (allMentors.length) return;
    const response = await fetch('/api/profiles?audience=mentora&edition=2026', { headers: { Accept: 'application/json' } });
    if (response.ok) {
      const rows = await response.json();
      allMentors = Array.isArray(rows) ? rows.filter(row => row && row.name) : [];
    }
  };

  const openAllMentors = async trigger => {
    if (!modal.hidden) return;
    state.returnFocus = trigger;
    state.listTrigger = trigger;
    try { await fetchMentorsIfNeeded(); } catch { allMentors = []; }
    state.view = 'all';
    state.profileFromList = false;
    state.profileIndex = -1;
    renderAllMentors();
    showModal();
  };

  const closeModal = () => {
    const focusTarget = state.view === 'all' ? state.listTrigger : state.returnFocus;
    modal.hidden = true;
    document.body.style.overflow = state.previousOverflow;
    const profileIndex = state.profileIndex;
    state.view = '';
    state.profileFromList = false;
    state.profileIndex = -1;
    state.returnFocus = null;
    state.listTrigger = null;
    if (focusTarget?.isConnected) requestAnimationFrame(() => focusTarget.focus());
    return profileIndex;
  };

  const closeOrBack = () => {
    if (state.view === 'profile' && state.profileFromList) {
      const index = state.profileIndex;
      state.view = 'all';
      state.profileFromList = false;
      state.profileIndex = -1;
      renderAllMentors(index);
      return;
    }
    closeModal();
  };

  closeButton.addEventListener('click', closeOrBack);
  modal.addEventListener('click', event => { if (event.target === modal) closeOrBack(); });
  document.addEventListener('click', event => {
    const seeAll = event.target.closest('a[href*="mural-2026.html#mentoras"]');
    if (!seeAll) return;
    event.preventDefault();
    openAllMentors(seeAll);
  });
  document.addEventListener('keydown', event => {
    if (modal.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeOrBack();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('button:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null);
    if (!focusable.length) { event.preventDefault(); dialog.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  });

  const load = async (audience, targetId, emptyId, edition = '') => {
    const target = document.getElementById(targetId), empty = document.getElementById(emptyId);
    if (!target) return;
    try {
      const query = new URLSearchParams({ audience });
      if (edition) query.set('edition', edition);
      const response = await fetch(`/api/profiles?${query}`, { headers: { Accept: 'application/json' } });
      const rows = response.ok ? await response.json() : [];
      const visible = Array.isArray(rows) ? rows.filter(row => row && row.name) : [];
      target.innerHTML = visible.map(card).join('');
      target.setAttribute('role', 'list');
      target.setAttribute('aria-label', `Perfis autorizados: ${audience}`);
      bindGrid(target, visible);
      if (audience === 'mentora' && edition === '2026') allMentors = visible;
      if (empty) empty.hidden = visible.length > 0;
      target.hidden = visible.length === 0;
    } catch {
      target.hidden = true;
      if (empty) empty.hidden = false;
    }
  };

  load('equipe', 'team-profiles', 'team-profiles-empty');
  load('mentorada', 'mentees-profiles', 'mentees-profiles-empty', '2026');
  load('mentora', 'mentors-profiles', 'mentors-profiles-empty', '2026');
  load('mentorada', 'edition-mentees-profiles', 'edition-mentees-empty', '2026');
  load('mentora', 'edition-mentors-profiles', 'edition-mentors-empty', '2026');
})();
