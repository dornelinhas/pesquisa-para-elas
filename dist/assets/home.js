// Interações da página inicial e de Sobre: contagem do Café, busca nas dúvidas e etapa ativa da trilha
(() => {
  // Contagem regressiva para o Café com Pesquisa (horário de Brasília, UTC-3)
  const contagens = [...document.querySelectorAll('[data-countdown]')];
  const atualizar = () => contagens.forEach(el => {
    const alvo = new Date(el.dataset.countdown).getTime();
    const diff = alvo - Date.now();
    let txt;
    if (diff > 0) {
      const d = Math.floor(diff / 864e5), h = Math.floor(diff % 864e5 / 36e5), m = Math.floor(diff % 36e5 / 6e4);
      txt = d > 0 ? `Faltam ${d} dia${d > 1 ? 's' : ''}, ${h} h e ${m} min` : `Começa em ${h} h e ${m} min`;
    } else if (diff > -3 * 36e5) {
      txt = 'Acontecendo agora';
    } else {
      txt = 'Este encontro já aconteceu. Confira as próximas novidades.';
    }
    el.textContent = txt;
  });
  if (contagens.length) { atualizar(); setInterval(atualizar, 30000); }

  // Busca nas perguntas frequentes
  const duvidas = document.getElementById('duvidas');
  const grupo = document.getElementById('accordion-group') || duvidas?.querySelector('details')?.parentElement;
  if (duvidas && grupo && !duvidas.querySelector('.faq-search')) {
    const itens = [...grupo.querySelectorAll(':scope > details, details')];
    const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const wrap = document.createElement('label');
    wrap.className = 'faq-search';
    wrap.innerHTML = '<span>Buscar nas perguntas</span><input type="search" placeholder="Ex.: custo, inscrição, mentoria" autocomplete="off">';
    const vazio = document.createElement('p');
    vazio.className = 'faq-empty';
    vazio.hidden = true;
    vazio.textContent = 'Nenhuma pergunta encontrada. Escreva para a equipe pelo botão abaixo.';
    grupo.before(wrap);
    grupo.after(vazio);
    wrap.querySelector('input').addEventListener('input', e => {
      const q = norm(e.target.value.trim());
      let visiveis = 0;
      itens.forEach(d => { const ok = !q || norm(d.textContent).includes(q); d.hidden = !ok; if (ok) visiveis++; });
      vazio.hidden = visiveis > 0;
    });
  }

  // Etapa ativa da trilha conforme a rolagem (Sobre)
  const passos = [...document.querySelectorAll('.trilha-passo')];
  const ids = ['perguntar', 'investigar', 'criar', 'compartilhar'];
  if (passos.length && 'IntersectionObserver' in window) {
    const observador = new IntersectionObserver(entradas => entradas.forEach(en => {
      if (en.isIntersecting) passos.forEach(p => p.classList.toggle('is-active', p.getAttribute('href') === '#' + en.target.id));
    }), { rootMargin: '-35% 0px -55% 0px' });
    ids.forEach(id => { const el = document.getElementById(id); if (el) observador.observe(el); });
  }
})();
