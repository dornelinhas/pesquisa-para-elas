// Interações: etapa ativa da trilha em Sobre (sem contagem automática, sem busca nas dúvidas)
(() => {
  const passos = [...document.querySelectorAll('.trilha-passo')];
  const ids = ['perguntar', 'investigar', 'criar', 'compartilhar'];
  if (passos.length && 'IntersectionObserver' in window) {
    const observador = new IntersectionObserver(entradas => entradas.forEach(en => {
      if (en.isIntersecting) passos.forEach(p => p.classList.toggle('is-active', p.getAttribute('href') === '#' + en.target.id));
    }), { rootMargin: '-35% 0px -55% 0px' });
    ids.forEach(id => { const el = document.getElementById(id); if (el) observador.observe(el); });
  }
})();
