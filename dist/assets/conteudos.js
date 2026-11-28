// Blocos editáveis pelo admin (chave "conteudos") e links do site (chave "links").
// Sem conteúdo salvo, valem os padrões abaixo. Lista vazia no admin = bloco oculto.
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PADROES = {
    timeline: [
      { year: '2021', title: 'Criação do programa', text: 'O Pesquisa para Elas nasce no STEM para as Minas, como programa gratuito e online.' },
      { year: '2024', title: 'Edição 2024', text: 'Trabalhos publicados na página da edição 2024.' },
      { year: '2025', title: 'Edição 2025', text: 'Trabalhos publicados na página da edição 2025.' },
      { year: '2026', title: 'Edição 2026', text: 'Turma atual, em andamento.' }
    ],
    noticias: [
      { title: 'Mulheres nos grupos de pesquisa do Brasil', date: 'CNPq · dados de 2023', text: 'O Diretório dos Grupos de Pesquisa registrou 52% de mulheres entre pesquisadores vinculados a grupos cadastrados.', url: 'https://www.gov.br/cnpq/pt-br/assuntos/noticias/destaque-em-cti/levantamentos-mostram-ampliacao-e-diversificacao-de-temas-de-interesse-de-pesquisadores-no-brasil/' },
      { title: 'Participação de mulheres nas bolsas do CNPq', date: 'RASEAM 2026 · dados de 2024', text: 'As mulheres receberam 35,7% das bolsas de produtividade em pesquisa; o indicador se refere a essa modalidade específica.', url: 'https://www.gov.br/mulheres/pt-br/central-de-conteudos/publicacoes-defeso/raseam-2026_versao_defeso_eleitoral.pdf/@@display-file/file' }
    ],
    agenda: [],
    science_stats: [
      { value: '52%', title: 'Mulheres nos grupos de pesquisa', text: 'Proporção de mulheres entre pesquisadores vinculados a grupos cadastrados no Diretório dos Grupos de Pesquisa do CNPq, em 2023.', source: 'CNPq · DGP 2023', url: 'https://www.gov.br/cnpq/pt-br/assuntos/noticias/destaque-em-cti/levantamentos-mostram-ampliacao-e-diversificacao-de-temas-de-interesse-de-pesquisadores-no-brasil/' },
      { value: '35,7%', title: 'Bolsas de produtividade em pesquisa', text: 'Proporção das bolsas de produtividade em pesquisa concedidas a mulheres em 2024. O dado mede bolsas desta modalidade, não a participação total na ciência.', source: 'RASEAM 2026 · dados de 2024', url: 'https://www.gov.br/mulheres/pt-br/central-de-conteudos/publicacoes-defeso/raseam-2026_versao_defeso_eleitoral.pdf/@@display-file/file' }
    ],
    edition2025: [
      { title: 'Meninas e Mulheres na Ciência: publicações Pesquisa para Elas 2025 – Volume 2', publisher: 'Wissen Editora', text: 'Publicação de trabalhos de estudantes do ensino médio e da graduação, desenvolvidos em colaboração com suas orientadoras.', url: 'https://www.bio10editora.com.br/bio10ed/catalog/book/210', applications: '', participants: '', published_participants: '' }
    ],
    areas: [
      { title: 'Tecnologia e Engenharias', text: 'Como um aplicativo poderia ajudar a organizar o trânsito da minha escola?' },
      { title: 'Ciências Biológicas', text: 'Plantas crescem melhor com música ou com outro tipo de estímulo?' },
      { title: 'Ciências Exatas', text: 'Quais padrões aparecem nos preços de produtos do meu bairro ao longo do mês?' },
      { title: 'Ciências da Natureza e da Terra', text: 'A chuva muda a qualidade da água de um riacho perto de casa?' },
      { title: 'Ciências Humanas e Sociais', text: 'Como as pessoas do meu bairro usam a biblioteca comunitária?' }
    ],
    trabalhos: [],
    depoimentos: []
  };
  const dataBr = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (s || ''); };
  const ics = e => {
    const d = (e.date || '').replace(/-/g, ''); if (!/^\d{8}$/.test(d)) return;
    const fim = new Date(e.date + 'T12:00:00'); fim.setDate(fim.getDate() + 1);
    const fimS = fim.toISOString().slice(0, 10).replace(/-/g, '');
    const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pesquisa para Elas//Site//PT', 'BEGIN:VEVENT', `UID:${d}-${encodeURIComponent(e.title)}@pesquisaparaelas`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${fimS}`, `SUMMARY:${String(e.title).replace(/,/g, '\\,')}`, `DESCRIPTION:${String(e.text || '').replace(/,/g, '\\,')}${e.time ? ' Horário: ' + String(e.time).replace(/,/g, '\\,') : ''}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([txt], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `pesquisa-para-elas-${d}.ics`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const safe = u => { try { const x = new URL(String(u || ''), location.href); return ['https:', 'mailto:'].includes(x.protocol) ? x.href : ''; } catch { return ''; } };
  const lista = (C, k) => Array.isArray(C[k]) ? C[k] : Array.isArray(PADROES[k]) ? PADROES[k] : [];
  const daysUntil = iso => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return null;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
    return Math.floor((Date.parse(iso + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
  };
  const render = (C, L) => {
    document.querySelectorAll('[data-conteudo]').forEach(el => {
      const k = el.dataset.conteudo, itens = lista(C, k);
      const bloco = el.closest('[data-bloco]') || el;
      if (!itens.length) { bloco.hidden = true; return; }
      bloco.hidden = false; el.hidden = false;
      if (k === 'timeline') el.innerHTML = `<ol class="linha-tempo">${itens.map(x => `<li><span class="lt-ano">${esc(x.year)}</span><div><b>${esc(x.title)}</b><p>${esc(x.text)}</p></div></li>`).join('')}</ol>`;
      if (k === 'noticias') el.innerHTML = `<div class="cartoes-conteudo">${itens.map(x => `<a class="cartao-conteudo" href="${esc(safe(x.url) || '#')}" target="_blank" rel="noopener noreferrer"><span class="conheca-tag">${esc(x.date)}</span><b>${esc(x.title)}</b><small>${esc(x.text)}</small><span class="conheca-seta" aria-hidden="true">↗</span></a>`).join('')}</div>`;
      if (k === 'trabalhos') el.innerHTML = `<div class="cartoes-conteudo">${itens.map(x => `<a class="cartao-conteudo c-trab" href="${esc(safe(x.url) || '#')}" target="_blank" rel="noopener noreferrer"><span class="conheca-tag">${esc(x.year)} · ${esc(x.area)}</span><b>${esc(x.title)}</b><small>${esc(x.text)}</small><span class="conheca-seta" aria-hidden="true">↗</span></a>`).join('')}</div>`;
      if (k === 'edition2025') {
        const x = itens[0] || {};
        const metrics = [['Inscrições', x.applications], ['Participantes', x.participants], ['Participantes com publicação', x.published_participants]].filter(([, v]) => String(v ?? '').trim());
        el.innerHTML = `<article class="edicao-publicacao bg-primary text-on-primary border-2 border-on-surface ink-shadow rounded-xl p-6 md:p-8 flex flex-col items-start gap-4"><span class="px-3 py-1 rounded-full bg-accent text-on-accent text-label-sm">${esc(x.publisher || 'Publicação da edição')}</span><h3 class="font-headline text-headline-md">${esc(x.title || '')}</h3><p class="text-primary-container max-w-prose">${esc(x.text || '')}</p>${metrics.length ? `<dl class="edicao-metricas">${metrics.map(([label,value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>` : ''}${safe(x.url) ? `<a href="${esc(safe(x.url))}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full border-2 border-on-surface ink-shadow-sm font-label text-label-lg bg-accent text-on-accent">Ler a publicação ↗</a>` : ''}</article>`;
      }
      if (k === 'science_stats') el.innerHTML = `<div class="science-metrics">${itens.map(x => `<article class="science-metric"><strong>${esc(x.value)}</strong><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p><small>${esc(x.source)}</small>${safe(x.url) ? `<a class="sobre-link" href="${esc(safe(x.url))}" target="_blank" rel="noopener noreferrer">Consultar fonte ↗</a>` : ''}</article>`).join('')}</div><p class="science-context">Os indicadores usam bases e denominadores diferentes; servem como recortes complementares, não como comparação direta. O programa atua na formação inicial e no acesso de meninas à experiência de pesquisa.</p>`;
      if (k === 'depoimentos') el.innerHTML = `<div class="depoimentos">${itens.map(x => `<figure class="depoimento"><blockquote>“${esc(x.text)}”</blockquote><figcaption><b>${esc(x.name)}</b><span>${esc(x.role)}</span></figcaption></figure>`).join('')}</div>`;
      if (k === 'areas') el.innerHTML = `<div class="areas-clicaveis">${itens.map((x, i) => `<details class="area-det area-${(i % 5) + 1}"><summary>${esc(x.title)}</summary><p><b>Exemplo de pergunta:</b> ${esc(x.text)}</p></details>`).join('')}</div>`;
      if (k === 'agenda') {
        const futuros = itens.filter(x => daysUntil(x.date) !== null && daysUntil(x.date) >= 0);
        if (!futuros.length) { bloco.hidden = true; return; }
        el.innerHTML = `<div class="agenda-publica">${futuros.map((x, i) => { const dias = daysUntil(x.date); const data = new Date(x.date + 'T12:00:00Z').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' }); return `<article class="agenda-item"><div class="agenda-data"><b>${esc((x.date || '').slice(8, 10) || '--')}</b><span>${esc((x.date || '').slice(5, 7) || '')}</span></div><div class="agenda-item-conteudo"><span class="agenda-contagem">${dias === 0 ? 'É hoje' : dias === 1 ? 'Falta 1 dia' : `Faltam ${dias} dias`}</span><h3>${esc(x.title)}</h3><p class="agenda-data-legenda">${esc(data)}${x.time ? ' · ' + esc(x.time) : ''}</p><p>${esc(x.text)}</p><div class="agenda-acoes">${safe(x.url) ? `<a class="sobre-link" href="${esc(safe(x.url))}" target="_blank" rel="noopener noreferrer">Entrar na videochamada ↗</a>` : ''}<button type="button" class="btn-ics" data-ics="${i}">Adicionar ao calendário</button></div></div></article>`; }).join('')}</div>`;
      }
    });
    const accessNote = document.querySelector('[data-access-note]');
    if (accessNote) accessNote.textContent = C.access_note || 'Informações de acesso são enviadas às participantes pelos canais do programa.';
    document.querySelectorAll('[data-ics]').forEach(b => b.onclick = () => ics(lista(C, 'agenda').filter(x => daysUntil(x.date) !== null && daysUntil(x.date) >= 0)[Number(b.dataset.ics)]));
    document.querySelectorAll('[data-link]').forEach(a => {
      const v = L[a.dataset.link]; if (!v) return;
      if (a.dataset.link === 'email') a.href = 'mailto:' + v.replace(/^mailto:/, '');
      else if (a.dataset.link === 'site') a.textContent = v.replace(/^https?:\/\//, '');
      else a.href = safe(v) || a.href;
    });
    const areasEstaticas = document.querySelector('.sobre-areas');
    if (areasEstaticas && document.querySelector('[data-conteudo="areas"]') && !document.querySelector('[data-conteudo="areas"]').closest('[data-bloco]').hidden) areasEstaticas.hidden = true;
  };


  // Etapas de mentoria: indica visualmente o destino escolhido.
  const passosTrilha = [...document.querySelectorAll('.trilha-passo')];
  const marcaEtapa = () => {
    const id = location.hash.slice(1);
    passosTrilha.forEach(a => {
      const ativa = a.getAttribute('href') === '#' + id;
      a.classList.toggle('is-active', !!id && ativa);
      if (ativa) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
  };
  passosTrilha.forEach(a => a.addEventListener('click', () => {
    passosTrilha.forEach(x => { x.classList.remove('is-active'); x.removeAttribute('aria-current'); });
    a.classList.add('is-active'); a.setAttribute('aria-current', 'step');
  }));
  window.addEventListener('hashchange', marcaEtapa);
  marcaEtapa();

    // Quiz (sobre): leva a uma etapa do percurso
  const quiz = document.querySelector('[data-quiz]');
  if (quiz) {
    const perguntas = [
      { q: 'Quando você tem uma dúvida, o que costuma fazer?', o: [['Anoto para pensar melhor', 'perguntar'], ['Procuro uma resposta na internet', 'investigar'], ['Converso com alguém', 'criar'], ['Mostro para outras pessoas', 'compartilhar']] },
      { q: 'O que mais te atrai em uma pesquisa?', o: [['Imaginar algo que ninguém testou', 'perguntar'], ['Separar dados e comparar resultados', 'investigar'], ['Construir algo junto com um grupo', 'criar'], ['Contar o que descobri', 'compartilhar']] },
      { q: 'Qual parte do trabalho você sente que faria melhor?', o: [['Escolher o tema', 'perguntar'], ['Planejar como medir', 'investigar'], ['Organizar as ideias', 'criar'], ['Apresentar para a turma', 'compartilhar']] }
    ];
    const nomes = { perguntar: 'Perguntar', investigar: 'Investigar', criar: 'Criar', compartilhar: 'Compartilhar' };
    const textos = { perguntar: 'Sua etapa é perguntar: transformar uma curiosidade em uma pergunta que pode ser investigada.', investigar: 'Sua etapa é investigar: montar o plano, escolher o método e registrar o que acontece.', criar: 'Sua etapa é criar: analisar o que foi coletado e construir o resultado em companhia.', compartilhar: 'Sua etapa é compartilhar: apresentar o que descobriu para que o conhecimento circule.' };
    let resp = [];
    const desenha = () => {
      const p = perguntas[resp.length];
      if (!p) {
        const cont = resp.reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {});
        const top = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0];
        quiz.innerHTML = `<div class="quiz-final"><span class="sobre-num">Resultado</span><h3 class="font-headline text-headline-md">${esc(nomes[top])}</h3><p>${esc(textos[top])}</p><div class="quiz-acoes"><a class="sobre-botao" href="#${top}">Ver a etapa no percurso</a><button type="button" class="btn-ics" data-refazer>Refazer</button></div></div>`;
        quiz.querySelector('[data-refazer]').onclick = () => { resp = []; desenha(); };
        return;
      }
      quiz.innerHTML = `<div class="quiz-passo"><span class="sobre-num">Pergunta ${resp.length + 1} de ${perguntas.length}</span><h3 class="font-headline text-headline-md">${esc(p.q)}</h3><div class="quiz-opcoes">${p.o.map(([t, k]) => `<button type="button" class="quiz-opcao" data-k="${k}">${esc(t)}</button>`).join('')}</div></div>`;
      quiz.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { resp.push(b.dataset.k); desenha(); });
    };
    desenha();
  }

  // Acessibilidade: tamanho de fonte e contraste (preferência guardada neste navegador)
  const ajuste = document.createElement('div');
  ajuste.className = 'acess-painel';
  ajuste.innerHTML = '<button type="button" class="acess-btn" aria-expanded="false" aria-controls="ppe-acess-menu" aria-label="Opções de acessibilidade">Aa</button><div class="acess-menu" id="ppe-acess-menu" hidden><button type="button" data-acess="fonte">Texto maior</button><button type="button" data-acess="contraste">Alto contraste</button><button type="button" data-acess="reset">Padrão</button></div>';
  document.body.appendChild(ajuste);
  const estado = JSON.parse(localStorage.getItem('ppe-acess') || '{}');
  const aplica = () => { document.documentElement.classList.toggle('acess-fonte', !!estado.fonte); document.documentElement.classList.toggle('acess-contraste', !!estado.contraste); localStorage.setItem('ppe-acess', JSON.stringify(estado)); };
  aplica();
  ajuste.querySelector('.acess-btn').onclick = () => { const m = ajuste.querySelector('.acess-menu'); m.hidden = !m.hidden; ajuste.querySelector('.acess-btn').setAttribute('aria-expanded', String(!m.hidden)); if (!m.hidden) m.querySelector('button')?.focus(); };
  document.addEventListener('click', e => { if (!ajuste.contains(e.target)) { ajuste.querySelector('.acess-menu').hidden = true; ajuste.querySelector('.acess-btn').setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ajuste.querySelector('.acess-menu').hidden) { ajuste.querySelector('.acess-menu').hidden = true; ajuste.querySelector('.acess-btn').setAttribute('aria-expanded', 'false'); ajuste.querySelector('.acess-btn').focus(); } });
  ajuste.querySelectorAll('[data-acess]').forEach(b => b.onclick = () => { const k = b.dataset.acess; if (k === 'reset') { estado.fonte = false; estado.contraste = false; } else estado[k === 'fonte' ? 'fonte' : 'contraste'] = !estado[k === 'fonte' ? 'fonte' : 'contraste']; aplica(); });

  // Carregamento: sem banco, o site usa os padrões
  Promise.all([
    fetch('/api/site?slugs=conteudos,links', { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))
  ]).then(([dados]) => {
    const C = (dados.conteudos && typeof dados.conteudos === 'object') ? dados.conteudos : {};
    C.agenda = Array.isArray(dados.public_events) ? dados.public_events : [];
    const L = (dados.links && typeof dados.links === 'object') ? dados.links : {};
    render(C, L);
  });
})();
