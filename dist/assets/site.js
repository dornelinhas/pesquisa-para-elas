// Menu, abas, contato e aplicação das edições feitas no /admin
(() => {
  const editing = new URLSearchParams(location.search).has('editar') && window.parent !== window;
  const slug = document.body.dataset.slug;
  // links antigos do painel (ex.: /#mural) continuam funcionando
  if (slug === 'index' && ['#mural', '#percurso', '#agenda', '#formularios', '#apoio', '#materiais', '#publicacoes'].includes(location.hash)) location.replace('/mentoras/' + location.hash);

  const $ = s => document.querySelector(s);
  document.addEventListener('click', e => {
    const t = e.target.closest('#menu-btn,[data-tabbtn],[data-orbit],[data-open],[data-close]');
    if (!t) return;
    if (t.id === 'menu-btn') { const m = $('#menu'); const hidden = m.classList.toggle('hidden'); m.classList.toggle('flex', !hidden); t.setAttribute('aria-expanded', String(!hidden)); }
    if (t.dataset.tabbtn) {
      document.querySelectorAll('[data-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.panel !== t.dataset.tabbtn));
      document.querySelectorAll('[data-tabbtn]').forEach(b => { const on = b === t; b.classList.toggle('bg-surface-container-lowest', on); b.classList.toggle('text-primary', on); });
    }
    if (t.dataset.orbit) {
      document.querySelectorAll('[data-orbit-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.orbitPanel !== t.dataset.orbit));
      document.querySelectorAll('[data-orbit]').forEach(b => { const on = b === t; b.classList.toggle('bg-primary', on); b.classList.toggle('text-on-primary', on); b.classList.toggle('bg-primary-container', !on); b.classList.toggle('text-on-primary-container', !on); });
    }
    if (t.dataset.open === 'contato') $('#contact-modal')?.classList.remove('hidden');
    if (t.dataset.close === 'contato') $('#contact-modal')?.classList.add('hidden');
  });
  document.addEventListener('submit', e => {
    if (!e.target.closest('#contact-modal')) return;
    e.preventDefault();
    const v = id => document.getElementById(id).value;
    location.href = 'mailto:pesquisaparaelasoficial@gmail.com?subject=' + encodeURIComponent('Dúvida pelo site - ' + v('msg-nome')) + '&body=' + encodeURIComponent(v('msg-texto') + '\n\nResponder para: ' + v('msg-email'));
    $('#contact-modal').classList.add('hidden');
  });

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(' ');
  const markNav = () => document.querySelectorAll('[data-nav]').forEach(a => {
    const on = new URL(a.href).pathname === (location.pathname === '/' ? '/index.html' : location.pathname);
    ['text-primary', 'underline', 'decoration-accent', 'decoration-2', 'underline-offset-4'].forEach(c => a.classList.toggle(c, on));
  });
  async function apply() {
    if (!slug) return markNav();
    try {
      const r = await fetch(`/api/site?slugs=${slug},header,footer,theme`);
      if (r.ok) {
        const saved = await r.json();
        for (const key of ['header', 'footer', slug]) {
          const el = document.querySelector(`[data-edit="${key}"]`);
          if (el && saved[key]?.html) el.innerHTML = saved[key].html;
        }
        Object.entries(saved.theme || {}).forEach(([k, v]) => document.documentElement.style.setProperty('--' + k, rgb(v)));
      }
    } catch { /* sem banco: mostra o conteúdo original */ }
    const menu = $('#menu');
    if (menu && !menu.querySelector('a[href="/eventos.html"]')) {
      const link = document.createElement('a'); link.href = '/eventos.html'; link.dataset.nav = ''; link.className = 'font-label text-label-lg hover:text-primary'; link.textContent = 'Eventos';
      const edicoes = menu.querySelector('#edicoes');
      if (edicoes) edicoes.before(link); else menu.appendChild(link);
    }
    markNav();
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    if (editing) window.parent.postMessage('pronta', location.origin);
  }
  apply();
  const progress = document.createElement('div');
  progress.className = 'reading-progress';
  progress.setAttribute('aria-hidden', 'true');
  progress.innerHTML = '<span></span>';
  document.body.prepend(progress);
  const updateProgress = () => {
    const span = progress.firstElementChild;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    span.style.width = (max > 0 ? Math.min(100, Math.max(0, window.scrollY / max * 100)) : 0) + '%';
  };
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);
  updateProgress();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const targets = document.querySelectorAll('#atualizacoes .update-card, #duvidas details');
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), { threshold: 0.12 });
    targets.forEach((target, index) => { target.classList.add('scroll-reveal'); target.style.transitionDelay = (Math.min(index, 4) * 55) + 'ms'; observer.observe(target); });
  }
})();

// Contagem anônima de visitas: sem cookies e sem identificar a pessoa. Respeita "Não rastrear" do navegador.
(function () {
  if (navigator.doNotTrack === '1' || !navigator.sendBeacon || location.pathname.indexOf('/admin') === 0) return;
  navigator.sendBeacon('/api/visita', new Blob([JSON.stringify({ pagina: location.pathname })], { type: 'application/json' }));
})();
