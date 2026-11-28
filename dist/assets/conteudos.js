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
      { title: 'Por que há poucas mulheres nas áreas STEM?', date: 'Artigo PROA, 2022', text: 'Por que meninas são afastadas das ciências e das exatas ao longo da escola, e o que pode mudar.', url: 'https://www.proa.org.br/por-que-ha-poucas-mulheres-nas-areas-stem/' },
      { title: 'Relatório sobre mulheres em STEM na América Latina', date: 'UNESCO e British Council, 2021', text: 'Análise sobre a desigualdade de gênero em ciência, tecnologia, engenharia e matemática.', url: 'https://www.britishcouncil.org.br/mulheres-na-ciencia/relatorio-unesco-america-latina' },
      { title: 'Estudantes relatam falta de representatividade feminina em exatas', date: 'Educa Mais Brasil, 2023', text: 'Pesquisa com estudantes sobre a percepção de representatividade e a dificuldade em matemática.', url: 'https://www.educamaisbrasil.com.br/educacao/noticias/estudantes-relatam-falta-de-representatividade-feminina-em-exatas-e-dificuldade-em-matematica' }
    ],
    agenda: [
      { title: 'Café com Pesquisa', date: '2026-11-29', time: '19h (Brasília)', text: 'Bate-papo para as participantes do programa, com espaço para dúvidas.', url: '' }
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
  const lista = (C, k) => Array.isArray(C[k]) ? C[k] : PADROES[k];
  const render = (C, L) => {
    document.querySelectorAll('[data-conteudo]').forEach(el => {
      const k = el.dataset.conteudo, itens = lista(C, k);
      const bloco = el.closest('[data-bloco]') || el;
      if (!itens.length) { bloco.hidden = true; return; }
      bloco.hidden = false; el.hidden = false;
      if (k === 'timeline') el.innerHTML = `<ol class="linha-tempo">${itens.map(x => `<li><span class="lt-ano">${esc(x.year)}</span><div><b>${esc(x.title)}</b><p>${esc(x.text)}</p></div></li>`).join('')}</ol>`;
      if (k === 'noticias') el.innerHTML = `<div class="cartoes-conteudo">${itens.map(x => `<a class="cartao-conteudo" href="${esc(safe(x.url) || '#')}" target="_blank" rel="noopener noreferrer"><span class="conheca-tag">${esc(x.date)}</span><b>${esc(x.title)}</b><small>${esc(x.text)}</small><span class="conheca-seta" aria-hidden="true">↗</span></a>`).join('')}</div>`;
      if (k === 'trabalhos') el.innerHTML = `<div class="cartoes-conteudo">${itens.map(x => `<a class="cartao-conteudo c-trab" href="${esc(safe(x.url) || '#')}" target="_blank" rel="noopener noreferrer"><span class="conheca-tag">${esc(x.year)} · ${esc(x.area)}</span><b>${esc(x.title)}</b><small>${esc(x.text)}</small><span class="conheca-seta" aria-hidden="true">↗</span></a>`).join('')}</div>`;
      if (k === 'depoimentos') el.innerHTML = `<div class="depoimentos">${itens.map(x => `<figure class="depoimento"><blockquote>“${esc(x.text)}”</blockquote><figcaption><b>${esc(x.name)}</b><span>${esc(x.role)}</span></figcaption></figure>`).join('')}</div>`;
      if (k === 'areas') el.innerHTML = `<div class="areas-clicaveis">${itens.map((x, i) => `<details class="area-det area-${(i % 5) + 1}"><summary>${esc(x.title)}</summary><p><b>Exemplo de pergunta:</b> ${esc(x.text)}</p></details>`).join('')}</div>`;
      if (k === 'agenda') el.innerHTML = `<div class="agenda-publica">${itens.map((x, i) => `<article class="agenda-item"><div class="agenda-data"><b>${esc((x.date || '').slice(8, 10) || '--')}</b><span>${esc((x.date || '').slice(5, 7) || '')}</span></div><div><h3>${esc(x.title)}</h3><p>${esc(x.time)}${x.time && x.text ? ' · ' : ''}${esc(x.text)}</p><div class="agenda-acoes">${safe(x.url) ? `<a class="sobre-link" href="${esc(safe(x.url))}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>` : ''}<button type="button" class="btn-ics" data-ics="${i}">Adicionar ao calendário</button></div></div></article>`).join('')}</div>`;
    });
    document.querySelectorAll('[data-ics]').forEach(b => b.onclick = () => ics(lista(C, 'agenda')[Number(b.dataset.ics)]));
    document.querySelectorAll('[data-link]').forEach(a => {
      const v = L[a.dataset.link]; if (!v) return;
      if (a.dataset.link === 'email') a.href = 'mailto:' + v.replace(/^mailto:/, '');
      else if (a.dataset.link === 'site') a.textContent = v.replace(/^https?:\/\//, '');
      else a.href = safe(v) || a.href;
    });
    const areasEstaticas = document.querySelector('.sobre-areas');
    if (areasEstaticas && document.querySelector('[data-conteudo="areas"]') && !document.querySelector('[data-conteudo="areas"]').closest('[data-bloco]').hidden) areasEstaticas.hidden = true;
  };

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
  ajuste.innerHTML = '<button type="button" class="acess-btn" aria-expanded="false" aria-label="Opções de acessibilidade">Aa</button><div class="acess-menu" hidden><button type="button" data-acess="fonte">Texto maior</button><button type="button" data-acess="contraste">Alto contraste</button><button type="button" data-acess="reset">Padrão</button></div>';
  document.body.appendChild(ajuste);
  const estado = JSON.parse(localStorage.getItem('ppe-acess') || '{}');
  const aplica = () => { document.documentElement.classList.toggle('acess-fonte', !!estado.fonte); document.documentElement.classList.toggle('acess-contraste', !!estado.contraste); localStorage.setItem('ppe-acess', JSON.stringify(estado)); };
  aplica();
  ajuste.querySelector('.acess-btn').onclick = () => { const m = ajuste.querySelector('.acess-menu'); m.hidden = !m.hidden; ajuste.querySelector('.acess-btn').setAttribute('aria-expanded', String(!m.hidden)); };
  ajuste.querySelectorAll('[data-acess]').forEach(b => b.onclick = () => { const k = b.dataset.acess; if (k === 'reset') { estado.fonte = false; estado.contraste = false; } else estado[k === 'fonte' ? 'fonte' : 'contraste'] = !estado[k === 'fonte' ? 'fonte' : 'contraste']; aplica(); });

  // Carregamento: sem banco, o site usa os padrões
  Promise.all([
    fetch('/api/site?slugs=conteudos,links', { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))
  ]).then(([dados]) => {
    const C = (dados.conteudos && typeof dados.conteudos === 'object') ? dados.conteudos : {};
    const L = (dados.links && typeof dados.links === 'object') ? dados.links : {};
    render(C, L);
  });
})();
