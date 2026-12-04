/* Quadro Kanban com filtros, ordenação e arrastar-e-soltar. */
(function () {
  const { esc, $, $$ } = P3;

  const F = P3.filtrosKanban = { busca: '', secao: '', tipo: '', etiquetas: [], ordem: 'padrao', arquivados: false, compacto: false };

  const SOBRESTADO = '__sobrestado', DIAS_SOBRESTADO = 60, DIAS_ARQUIVAR = 30;
  const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) || padrao; } catch (e) { return padrao; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: só nesta sessão */ } };
  let tamCartao = ler('p3_kb_cartoes', {});          // {idDemanda: 'min' | 'max'} — sobrepõe o padrão global
  let colOcultas = ler('p3_kb_col_ocultas', []);     // ids das colunas com as demandas escondidas

  const diaMais = n => { const d = new Date(); d.setDate(d.getDate() + n); return P3.ymd(d); };
  /** Sobrestado: ainda não concluída e o evento começa daqui a mais de 60 dias. */
  const sobrestada = d => !d.Arquivado && !P3.concluida(d) && P3.primeiraData(d).slice(0, 10) > diaMais(DIAS_SOBRESTADO);
  /** Encerrada há mais de 30 dias e ainda não arquivada. */
  P3.encerradasAntigas = () => (P3.state.demandas || []).filter(d => !d.Arquivado && !d.Excluido && d.Data_Inicio &&
    P3.ultimaData(d).slice(0, 10) < diaMais(-DIAS_ARQUIVAR));
  const compacto = d => tamCartao[d.ID] ? tamCartao[d.ID] === 'min' : F.compacto;

  const ORDENS = {
    padrao: ['Padrão (numeração)', (a, b) => (Number(a.Ano) - Number(b.Ano)) || (Number(a.Seq) - Number(b.Seq))],
    inicio_asc: ['Início mais próximo', (a, b) => String(a.Data_Inicio).localeCompare(String(b.Data_Inicio))],
    inicio_desc: ['Início mais distante', (a, b) => String(b.Data_Inicio).localeCompare(String(a.Data_Inicio))],
    prazo: ['Prazo mais urgente', (a, b) => (a.Prazo || '9999').localeCompare(b.Prazo || '9999')],
    num_desc: ['Numeração decrescente', (a, b) => (Number(b.Ano) - Number(a.Ano)) || (Number(b.Seq) - Number(a.Seq))]
  };

  function filtradas() {
    const termo = P3.semAcento(F.busca.trim());
    return (P3.state.demandas || []).filter(d => {
      if (!!d.Arquivado !== F.arquivados) return false;
      if (F.secao && P3.secaoOS(d) !== F.secao) return false;
      if (F.tipo && d.Tipo_Evento !== F.tipo) return false;
      if (F.etiquetas.length) {
        const ids = String(d.Modalidades || '').split(',');
        if (!F.etiquetas.some(e => ids.includes(e))) return false;
      }
      if (termo) {
        const alvo = P3.semAcento([d.Numero_Sequencial, d.Assunto, d.Num_Oficio, d.Num_SISGCOP, d.Origem, d.Local, d.E_Protocolo, d.Responsavel, P3.secaoOS(d)].join(' '));
        if (!alvo.includes(termo)) return false;
      }
      return true;
    }).sort(ORDENS[F.ordem][1]);
  }

  function selo(d) {
    if (!d.Prazo || P3.concluida(d)) return '';
    const dias = P3.diasAte(d.Prazo);
    if (dias > 3) return `<span class="selo" title="Prazo interno">${ICON('bandeira', 12)} ${P3.fmtDataCurta(d.Prazo)}</span>`;
    const cls = dias < 0 ? 'selo-vermelho' : 'selo-ambar';
    const txt = dias < 0 ? 'atrasado' : dias === 0 ? 'prazo hoje' : dias === 1 ? 'prazo amanhã' : `prazo em ${dias}d`;
    return `<span class="selo ${cls}">${ICON('bandeira', 12)} ${txt}</span>`;
  }

  function cartao(d, noSobrestado) {
    const etqs = P3.etiquetasDe(d);
    const min = compacto(d);
    const col = P3.coluna(d.ID_Coluna) || {};
    return `<article class="cartao${min ? ' compacto' : ''}${d.Arquivado ? ' arquivado' : ''}${noSobrestado ? ' fixo' : ''}" data-id="${esc(d.ID)}" tabindex="0">
      <div class="cartao-topo">
        <span class="num">${esc(d.Numero_Sequencial)}</span>
        <span class="cartao-tipo">${esc(d.Tipo_Evento)}</span>
        ${P3.seloSecao(d)}
        ${d.Estande_Tiro ? `<span class="selo selo-ambar" title="Estande de tiro">${ICON('alvo', 12)}</span>` : ''}
        ${d.Num_SISGCOP ? `<span class="selo selo-ambar" title="Nº SISGCOP ${esc(d.Num_SISGCOP)}">SISGCOP</span>` : ''}
        <span class="cartao-clipe" title="Anexos"${(P3.state.anexos || {})[d.ID] ? '' : ' hidden'}>${ICON('clipe', 12)}<b>${(P3.state.anexos || {})[d.ID] || 0}</b></span>
        <span class="cartao-clipe cartao-com" title="Comentários"${(P3.state.comentarios || {})[d.ID] ? '' : ' hidden'}>${ICON('comentario', 12)}<b>${(P3.state.comentarios || {})[d.ID] || 0}</b></span>
        ${(P3.state.reunioes || []).some(r => r.idDemanda === d.ID && r.dataHora >= P3.hojeYmd()) ? `<span class="selo selo-indigo" title="Reunião prévia agendada">${ICON('reuniao', 12)}</span>` : ''}
        <button class="cartao-tam" data-tam title="${min ? 'Ampliar este cartão' : 'Minimizar este cartão'}" aria-label="${min ? 'Ampliar' : 'Minimizar'}">${ICON(min ? 'expandir' : 'minimizar', 14)}</button>
      </div>
      <h3>${esc(d.Assunto)}</h3>
      ${noSobrestado ? `<div class="cartao-sob"><span class="status-ponto" style="--c:${esc(col.cor || '#999')}"></span>${esc(col.nome || '')}<span class="texto-3">· em ${P3.diasAte(P3.primeiraData(d))} dias</span></div>` : ''}
      ${min ? '' : `
      <div class="cartao-meta">
        <span>${ICON('relogio', 14)} ${esc(P3.fmtPeriodo(d.Data_Inicio, d.Data_Fim))}${P3.datasExtras(d).length ? ` <b class="cartao-datas" title="Dias não corridos">+${P3.datasExtras(d).length} ${P3.datasExtras(d).length === 1 ? 'dia' : 'dias'}</b>` : ''}</span>
        ${d.Local ? `<span>${ICON('local', 14)} ${esc(d.Local)}</span>` : ''}
      </div>
      ${etqs.length ? `<div class="cartao-etqs">${etqs.map(P3.chipEtiqueta).join('')}</div>` : ''}
      <div class="cartao-rodape">
        ${d.Responsavel ? `<span class="resp">${P3.avatar({ nome: d.Responsavel }, 20)}${esc(d.Responsavel)}</span>` : '<span></span>'}
        ${P3.ehGestor() && P3.seloCiencia(d) ? `<span class="selos-ciencia">${P3.seloCiencia(d)}</span>` : ''}
        ${selo(d)}
      </div>`}
    </article>`;
  }

  function contagemFiltros() {
    return (F.tipo ? 1 : 0) + F.etiquetas.length + (F.arquivados ? 1 : 0);
  }

  function colunaHtml(c, itens, extra) {
    const oculta = colOcultas.includes(c.id);
    return `<section class="coluna${oculta ? ' oculta' : ''}${extra ? ' ' + extra : ''}" data-col="${esc(c.id)}">
        <header class="coluna-cab">
          <i style="background:${esc(c.cor)}"></i><h2>${esc(c.nome)}</h2><span class="contagem">${itens.length}</span>
          <button class="btn-icone coluna-olho" data-ocultar title="${oculta ? 'Mostrar as demandas desta coluna' : 'Esconder as demandas desta coluna'}">${ICON(oculta ? 'olhoOff' : 'olho', 16)}</button>
        </header>
        ${c.nota && !oculta ? `<p class="coluna-nota">${c.nota}</p>` : ''}
        <div class="coluna-corpo" data-coluna="${esc(c.id)}"${oculta ? ' hidden' : ''}>
          ${itens.map(d => cartao(d, c.id === SOBRESTADO)).join('')}
          <div class="coluna-vazia"${itens.length ? ' hidden' : ''}>${c.id === SOBRESTADO ? 'Nenhuma demanda para daqui a mais de 60 dias' : F.arquivados ? 'Nenhuma arquivada' : 'Arraste demandas para cá'}</div>
        </div>
      </section>`;
  }

  function desenharQuadro(el) {
    const lista = filtradas();
    const quadro = $('.quadro', el);
    const sob = F.arquivados ? [] : lista.filter(sobrestada);
    const normais = lista.filter(d => !sob.includes(d));
    quadro.innerHTML = P3.state.colunas.map(c => colunaHtml(c, normais.filter(d => d.ID_Coluna === c.id))).join('') +
      (F.arquivados ? '' : colunaHtml({ id: SOBRESTADO, nome: 'Sobrestado (+60 dias)', cor: '#71717a',
        nota: 'Eventos daqui a mais de 60 dias. Voltam sozinhos para a coluna de origem quando faltarem 60 dias. Aparecem normalmente na Agenda.' }, sob, 'coluna-sobrestado'));

    $('#kb-total').textContent = `${lista.length} ${lista.length === 1 ? 'demanda' : 'demandas'}${F.arquivados ? ' arquivadas' : ''}`;
    const n = contagemFiltros();
    const b = $('#kb-filtros-n'); b.hidden = !n; b.textContent = n;
    const velhas = P3.encerradasAntigas().length;
    const bv = $('#kb-arq-velhas');
    bv.hidden = !velhas || F.arquivados;
    $('b', bv).textContent = velhas;

    $$('.cartao', quadro).forEach(c => {
      c.onclick = ev => { if (ev.target.closest('[data-tam]')) return; P3.abrirDemanda(c.dataset.id); };
      c.onkeydown = ev => { if (ev.key === 'Enter' && ev.target === c) P3.abrirDemanda(c.dataset.id); };
      $('[data-tam]', c).onclick = ev => {
        ev.stopPropagation();
        const d = P3.state.demandas.find(x => x.ID === c.dataset.id);
        const novo = compacto(d) ? 'max' : 'min';
        if ((novo === 'min') === F.compacto) delete tamCartao[d.ID]; else tamCartao[d.ID] = novo;
        gravar('p3_kb_cartoes', tamCartao);
        c.outerHTML = cartao(d, !!c.closest('.coluna-sobrestado'));
        desenharQuadro(el);
      };
    });
    $$('[data-ocultar]', quadro).forEach(btn => btn.onclick = () => {
      const id = btn.closest('.coluna').dataset.col;
      colOcultas = colOcultas.includes(id) ? colOcultas.filter(x => x !== id) : colOcultas.concat(id);
      gravar('p3_kb_col_ocultas', colOcultas);
      desenharQuadro(el);
    });

    if (window.Sortable && !F.arquivados) {
      $$('.coluna:not(.coluna-sobrestado) .coluna-corpo', quadro).forEach(corpo => Sortable.create(corpo, {
        group: 'kanban', sort: false, animation: 160, draggable: '.cartao', filter: '[data-tam]', preventOnFilter: false,
        delay: 180, delayOnTouchOnly: true, ghostClass: 'cartao-fantasma', chosenClass: 'cartao-escolhido',
        onEnd: ev => {
          if (ev.from === ev.to) return;
          mover(ev.item.dataset.id, ev.to.dataset.coluna, el);
        }
      }));
    }
  }

  /** Arquivar de uma vez as demandas cujo evento terminou há mais de 30 dias. */
  function arquivarAntigas(el) {
    const lista = P3.encerradasAntigas().sort((a, b) => P3.ultimaData(a).localeCompare(P3.ultimaData(b)));
    let enviando = false;
    const c = P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Arquivar demandas encerradas', antesDeFechar: () => !enviando,
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">Arquivar encerradas</h2>
          <span class="num-previsto">Eventos que terminaram há mais de ${DIAS_ARQUIVAR} dias</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <div class="modal-corpo">
          <label class="check arq-todas"><input type="checkbox" id="arq-todas" checked> <b>Selecionar todas (${lista.length})</b></label>
          <div class="arq-lista">${lista.map(d => {
            const col = P3.coluna(d.ID_Coluna) || {};
            return `<label class="arq-item"><input type="checkbox" value="${esc(d.ID)}" checked>
              <span class="num">${esc(d.Numero_Sequencial)}</span>
              <span class="arq-item-corpo"><strong>${esc(d.Assunto)}</strong><span class="texto-3">Terminou em ${esc(P3.fmtData(P3.ultimaData(d).slice(0, 10)))}</span></span>
              <span class="arq-col${col.conclusao ? '' : ' aberta'}" title="${col.conclusao ? '' : 'Ainda não está na coluna de conclusão'}"><span class="status-ponto" style="--c:${esc(col.cor || '#999')}"></span>${esc(col.nome || '')}</span></label>`;
          }).join('')}</div>
          <p class="texto-3 nota-icone">${ICON('arquivo', 14)} Arquivadas saem do Kanban e da Agenda, mas continuam nos Relatórios (opção "incluir arquivadas"), na Numeração e podem ser restauradas.</p>
        </div>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button>
          <button class="btn btn-primario" id="arq-ok">${ICON('arquivo', 16)} Arquivar <span id="arq-n">${lista.length}</span></button></footer>`
    });
    const raiz = c.el;
    const marcadas = () => $$('.arq-item input:checked', raiz).map(i => i.value);
    const atualizar = () => { const n = marcadas().length; $('#arq-n', raiz).textContent = n; $('#arq-ok', raiz).disabled = !n; $('#arq-todas', raiz).checked = n === lista.length; };
    $$('.arq-item input', raiz).forEach(i => i.onchange = atualizar);
    $('#arq-todas', raiz).onchange = ev => { $$('.arq-item input', raiz).forEach(i => { i.checked = ev.target.checked; }); atualizar(); };
    $('#arq-ok', raiz).onclick = async () => {
      const ids = marcadas();
      const btn = $('#arq-ok', raiz);
      enviando = true; btn.disabled = true; btn.innerHTML = P3.spinner() + ' Arquivando…';
      try {
        const feitas = await P3_API.call('demandas.arquivarLote', { ids });
        feitas.forEach(f => Object.assign(P3.state.demandas.find(d => d.ID === f.ID) || {}, f));
        enviando = false; c.fechar();
        P3.toast(feitas.length === 1 ? '1 demanda arquivada.' : `${feitas.length} demandas arquivadas.`);
        desenharQuadro(el);
      } catch (e) {
        enviando = false; btn.disabled = false; btn.innerHTML = ICON('arquivo', 16) + ' Arquivar';
        P3.falha(e);
      }
    };
  }

  /* Movimentações vão ao servidor uma de cada vez (fila). Na tela o cartão muda na hora.
     Se o mesmo cartão for movido de novo antes de sair da fila, só a última posição é enviada. [v6.5.5] */
  const fila = [];
  let processando = false;

  function mover(id, colunaId, el) {
    const d = P3.state.demandas.find(x => x.ID === id);
    const pendente = fila.find(f => f.id === id && !f.enviando);
    if (pendente) pendente.colunaId = colunaId;
    else fila.push({ id, colunaId, anterior: d.ID_Coluna });
    d.ID_Coluna = colunaId;
    desenharQuadro(el);
    processarFila(el);
  }

  async function processarFila(el) {
    if (processando) return;
    processando = true;
    while (fila.length) {
      const item = fila[0];
      const d = P3.state.demandas.find(x => x.ID === item.id);
      item.enviando = true;
      const destino = item.colunaId;
      try {
        if (destino !== item.anterior) {
          const salvo = await P3_API.call('demanda.mover', { id: item.id, colunaId: destino });
          if (d && d.ID_Coluna === destino) Object.assign(d, salvo);
          if (d) P3.toast(`${d.Numero_Sequencial} movida para ${P3.coluna(destino).nome}.`);
        }
      } catch (e) {
        if (d && d.ID_Coluna === destino) d.ID_Coluna = item.anterior;
        if (location.hash.indexOf('#/kanban') === 0) desenharQuadro(el);
        P3.falha(e);
      }
      fila.shift();
    }
    processando = false;
  }

  function abrirFiltros(botao, el) {
    const existente = $('.popover');
    if (existente) { existente.remove(); return; }
    const pop = document.createElement('div');
    pop.className = 'popover';
    pop.innerHTML = `
      <label class="campo"><span>Tipo de evento</span>
        <select id="f-tipo"><option value="">Todos</option>${P3.state.tipos.map(t => `<option${F.tipo === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="campo"><span>Tipo de Equipes/Unidades</span>
        <div class="chips-escolha">${P3.etiquetasAtivas().map(e => `
          <label class="chip-check"><input type="checkbox" value="${esc(e.id)}"${F.etiquetas.includes(e.id) ? ' checked' : ''}><i style="background:${esc(e.cor)}"></i>${esc(e.nome)}</label>`).join('')}</div></div>
      <label class="interruptor"><input type="checkbox" id="f-arq"${F.arquivados ? ' checked' : ''}><span></span>Mostrar arquivadas</label>
      <div class="popover-rodape"><button class="btn btn-pequeno" id="f-limpar">Limpar filtros</button></div>`;
    document.body.appendChild(pop);
    const r = botao.getBoundingClientRect();
    if (window.innerWidth > 640) {
      pop.style.top = (r.bottom + 6 + window.scrollY) + 'px';
      pop.style.left = Math.max(12, Math.min(r.left, window.innerWidth - 312)) + 'px';
    } else pop.classList.add('popover-mobile');

    const aplicar = () => {
      F.tipo = $('#f-tipo').value;
      F.etiquetas = $$('.chip-check input:checked', pop).map(i => i.value);
      F.arquivados = $('#f-arq').checked;
      desenharQuadro(el);
    };
    pop.addEventListener('change', aplicar);
    $('#f-limpar').onclick = () => { F.tipo = ''; F.etiquetas = []; F.arquivados = false; pop.remove(); desenharQuadro(el); };
    setTimeout(() => document.addEventListener('click', function fora(ev) {
      if (!pop.contains(ev.target) && ev.target !== botao && !botao.contains(ev.target)) { pop.remove(); document.removeEventListener('click', fora); }
    }), 0);
  }

  P3.views.kanban = function (el) {
    P3.definirTitulo('Kanban', 'Fluxo das demandas da P/3');
    el.innerHTML = `
      <div class="barra-filtros">
        <label class="busca">${ICON('search', 16)}<input type="search" id="kb-busca" placeholder="Buscar nº, assunto, ofício, origem…" value="${esc(F.busca)}"></label>
        <div class="segmentado" id="kb-secao" title="Seção da OS">${[['', 'Todas']].concat(P3.secoesOS().map(s => [s, s])).map(([v, r]) => `<button class="${F.secao === v ? 'ativo' : ''}" data-secao="${esc(v)}">${esc(r)}</button>`).join('')}</div>
        <button class="btn" id="kb-filtros">${ICON('filtro', 16)} Filtros <b class="badge badge-neutro" id="kb-filtros-n" hidden></b></button>
        <select id="kb-ordem" class="select-compacto" title="Ordenar">
          ${Object.keys(ORDENS).map(k => `<option value="${k}"${F.ordem === k ? ' selected' : ''}>${ORDENS[k][0]}</option>`).join('')}
        </select>
        <button class="btn-icone" id="kb-compacto" title="${F.compacto ? 'Ampliar todos os cartões' : 'Minimizar todos os cartões'}">${ICON(F.compacto ? 'expandir' : 'minimizar', 18)}</button>
        <span class="texto-3 kb-total" id="kb-total"></span>
        <button class="btn" id="kb-arq-velhas" hidden title="Arquivar demandas cujo evento terminou há mais de 30 dias">${ICON('arquivo', 16)} Arquivar encerradas <b class="badge badge-neutro"></b></button>
      </div>
      <div class="quadro"></div>`;

    let t;
    $('#kb-busca').oninput = ev => { clearTimeout(t); t = setTimeout(() => { F.busca = ev.target.value; desenharQuadro(el); }, 150); };
    $('#kb-ordem').onchange = ev => { F.ordem = ev.target.value; desenharQuadro(el); };
    $('#kb-compacto').onclick = () => { F.compacto = !F.compacto; tamCartao = {}; gravar('p3_kb_cartoes', tamCartao); P3.views.kanban(el); };
    $('#kb-arq-velhas').onclick = () => arquivarAntigas(el);
    $$('[data-secao]', el).forEach(b => b.onclick = () => {
      F.secao = b.dataset.secao;
      $$('[data-secao]', el).forEach(x => x.classList.toggle('ativo', x === b));
      desenharQuadro(el);
    });
    $('#kb-filtros').onclick = ev => { ev.stopPropagation(); abrirFiltros(ev.currentTarget, el); };
    desenharQuadro(el);
  };
})();
