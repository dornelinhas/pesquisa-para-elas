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
  const card = person => {
    const src = imageURL(person.photo_url);
    const photo = src
      ? `<img class="profile-photo" src="${escapeHTML(src)}" alt="${escapeHTML(person.photo_alt || `Foto de ${person.name}`)}" loading="lazy" decoding="async">`
      : '<div class="profile-photo-placeholder" aria-hidden="true">✦</div>';
    const areas = Array.isArray(person.areas) ? person.areas.filter(Boolean) : [];
    const email = person.contact_email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.contact_email) ? person.contact_email : '';
    const details = [
      person.linkedin_description ? `<p><strong>LinkedIn:</strong> ${escapeHTML(person.linkedin_description)} ${link(person.linkedin_url, 'Ver perfil')}</p>` : (person.linkedin_url ? `<p>${link(person.linkedin_url, 'LinkedIn')}</p>` : ''),
      person.contact_social ? `<p><strong>Rede social:</strong> ${person.contact_social_url ? link(person.contact_social_url, person.contact_social) : escapeHTML(person.contact_social)}</p>` : '',
      person.research_project ? `<p><strong>Projeto de pesquisa:</strong> ${escapeHTML(person.research_project)} ${link(person.research_project_url, 'Acessar projeto')}</p>` : '',
      person.experience ? `<p><strong>Experiência como mentora:</strong> ${escapeHTML(person.experience)}</p>` : '',
      person.message ? `<blockquote class="profile-message">${escapeHTML(person.message)}</blockquote>` : '',
      person.external_url ? `<p>${link(person.external_url, person.external_label || 'Outro link')}</p>` : ''
    ].filter(Boolean).join('');
    const more = details ? `<details class="profile-extra"><summary>Mais sobre a mentora</summary><div class="profile-extra-content">${details}</div></details>` : '';
    const footer = email ? `<footer class="profile-card-footer"><a class="profile-email" href="mailto:${escapeHTML(email)}" aria-label="Enviar e-mail para ${escapeHTML(person.name)}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.75 6.75h16.5v10.5H3.75z"/><path d="m4.5 7.5 7.5 6 7.5-6"/></svg><span>${escapeHTML(email)}</span></a></footer>` : '';
    return `<article class="public-profile-card" role="listitem">${photo}<div class="public-profile-copy"><h3>${escapeHTML(person.name)}</h3>${person.role ? `<p class="profile-role">${escapeHTML(person.role)}</p>` : ''}${person.area ? `<p class="profile-area">${escapeHTML(person.area)}</p>` : ''}${areas.length ? `<p class="profile-area">Também atua em: ${areas.map(escapeHTML).join(', ')}</p>` : ''}${person.bio ? `<p class="profile-bio">${escapeHTML(person.bio)}</p>` : ''}${more}${footer}</div></article>`;
  };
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
      target.setAttribute('role','list');
      target.setAttribute('aria-label',`Perfis autorizados: ${audience}`);
      if (empty) empty.hidden = visible.length > 0;
      target.hidden = visible.length === 0;
    } catch {
      target.hidden = true;
      if (empty) empty.hidden = false;
    }
  };
  load('equipe','team-profiles','team-profiles-empty');
  load('mentorada','mentees-profiles','mentees-profiles-empty','2026');
  load('mentora','mentors-profiles','mentors-profiles-empty','2026');
  load('mentorada','edition-mentees-profiles','edition-mentees-empty','2026');
  load('mentora','edition-mentors-profiles','edition-mentors-empty','2026');
})();
