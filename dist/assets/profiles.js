(() => {
  if (new URLSearchParams(location.search).has('editar') && window.parent !== window) return;
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const imageURL = value => {
    try { const url = new URL(String(value || ''), location.href); return url.protocol === 'https:' ? url.href : ''; } catch { return ''; }
  };
  const card = person => {
    const src = imageURL(person.photo_url);
    const photo = src
      ? `<img class="profile-photo" src="${escapeHTML(src)}" alt="${escapeHTML(person.photo_alt || `Foto de ${person.name}`)}" loading="lazy" decoding="async">`
      : '<div class="profile-photo-placeholder" aria-hidden="true">✦</div>';
    return `<article class="public-profile-card" role="listitem">${photo}<div class="public-profile-copy"><h3>${escapeHTML(person.name)}</h3>${person.role ? `<p class="profile-role">${escapeHTML(person.role)}</p>` : ''}${person.area ? `<p class="profile-area">${escapeHTML(person.area)}</p>` : ''}${person.bio ? `<p>${escapeHTML(person.bio)}</p>` : ''}</div></article>`;
  };
  const load = async (audience, targetId, emptyId) => {
    const target = document.getElementById(targetId), empty = document.getElementById(emptyId);
    if (!target) return;
    try {
      const response = await fetch(`/api/profiles?audience=${encodeURIComponent(audience)}`, { headers: { Accept: 'application/json' } });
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
  load('mentorada','mentees-profiles','mentees-profiles-empty');
  load('mentora','mentors-profiles','mentors-profiles-empty');
})();
