/* Quadro Kanban com filtros, ordenação e arrastar-e-soltar. */
(function () {
  const { esc, $, $$ } = P3;

  const F = P3.filtrosKanban = { busca: '', tipo: '', etiquetas: [], ordem: 'padrao', arquivados: false, compacto: false };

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
      if (F.tipo && d.Tipo_Evento !== F.tipo) return false;
      if (F.etiquetas.length) {
        const ids = String(d.Modalidades || '').split(',');
        if (!F.etiquetas.some(e => ids.includes(e))) return false;
      }
      if (termo) {
        const alvo = P3.semAcento([d.Numero_Sequencial, d.Assunto, d.Num_Oficio, d.Origem, d.Local, d.E_Protocolo, d.Responsavel].join(' '));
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

  function cartao(d) {
    const etqs = P3.etiquetasDe(d);
    return `<article class="cartao${F.compacto ? ' compacto' : ''}${d.Arquivado ? ' arquivado' : ''}" data-id="${esc(d.ID)}" tabindex="0">
      <div class="cartao-topo">
        <span class="num">${esc(d.Numero_Sequencial)}</span>
        <span class="cartao-tipo">${esc(d.Tipo_Evento)}</span>
        ${d.Estande_Tiro ? `<span class="selo selo-ambar" title="Estande de tiro">${ICON('alvo', 12)}</span>` : ''}
        <span class="cartao-clipe" title="Anexos"${(P3.state.anexos || {})[d.ID] ? '' : ' hidden'}>${ICON('clipe', 12)}<b>${(P3.state.anexos || {})[d.ID] || 0}</b></span>
        <span class="cartao-clipe cartao-com" title="Comentários"${(P3.state.comentarios || {})[d.ID] ? '' : ' hidden'}>${ICON('comentario', 12)}<b>${(P3.state.comentarios || {})[d.ID] || 0}</b></span>
        ${(P3.state.reunioes || []).some(r => r.idDemanda === d.ID && r.dataHora >= P3.hojeYmd()) ? `<span class="selo selo-indigo" title="Reunião prévia agendada">${ICON('reuniao', 12)}</span>` : ''}
      </div>
      <h3>${esc(d.Assunto)}</h3>
      ${F.compacto ? '' : `
      <div class="cartao-meta">
        <span>${ICON('relogio', 14)} ${esc(P3.fmtPeriodo(d.Data_Inicio, d.Data_Fim))}</span>
        ${d.Local ? `<span>${ICON('local', 14)} ${esc(d.Local)}</span>` : ''}
      </div>
      ${etqs.length ? `<div class="cartao-etqs">${etqs.map(P3.chipEtiqueta).join('')}</div>` : ''}
      <div class="cartao-rodape">
        ${d.Responsavel ? `<span class="resp">${P3.avatar({ nome: d.Responsavel }, 20)}${esc(d.Responsavel)}</span>` : '<span></span>'}
        ${selo(d)}
      </div>`}
    </article>`;
  }

  function contagemFiltros() {
    return (F.tipo ? 1 : 0) + F.etiquetas.length + (F.arquivados ? 1 : 0);
  }

  function desenharQuadro(el) {
    const lista = filtradas();
    const quadro = $('.quadro', el);
    quadro.innerHTML = P3.state.colunas.map(c => {
      const itens = lista.filter(d => d.ID_Coluna === c.id);
      return `<section class="coluna">
        <header class="coluna-cab"><i style="background:${esc(c.cor)}"></i><h2>${esc(c.nome)}</h2><span class="contagem">${itens.length}</span></header>
        <div class="coluna-corpo" data-coluna="${esc(c.id)}">
          ${itens.map(cartao).join('')}
          <div class="coluna-vazia"${itens.length ? ' hidden' : ''}>${F.arquivados ? 'Nenhuma arquivada' : 'Arraste demandas para cá'}</div>
        </div>
      </section>`;
    }).join('');

    $('#kb-total').textContent = `${lista.length} ${lista.length === 1 ? 'demanda' : 'demandas'}${F.arquivados ? ' arquivadas' : ''}`;
    const n = contagemFiltros();
    const b = $('#kb-filtros-n'); b.hidden = !n; b.textContent = n;

    $$('.cartao', quadro).forEach(c => {
      c.onclick = () => P3.abrirDemanda(c.dataset.id);
      c.onkeydown = ev => { if (ev.key === 'Enter') P3.abrirDemanda(c.dataset.id); };
    });

    if (window.Sortable && !F.arquivados) {
      $$('.coluna-corpo', quadro).forEach(corpo => Sortable.create(corpo, {
        group: 'kanban', sort: false, animation: 160, draggable: '.cartao',
        delay: 180, delayOnTouchOnly: true, ghostClass: 'cartao-fantasma', chosenClass: 'cartao-escolhido',
        onEnd: ev => {
          if (ev.from === ev.to) return;
          mover(ev.item.dataset.id, ev.to.dataset.coluna, el);
        }
      }));
    }
  }

  async function mover(id, colunaId, el) {
    const d = P3.state.demandas.find(x => x.ID === id);
    const anterior = d.ID_Coluna;
    d.ID_Coluna = colunaId;
    desenharQuadro(el);
    try {
      const salvo = await P3_API.call('demanda.mover', { id, colunaId });
      Object.assign(d, salvo);
      P3.toast(`${d.Numero_Sequencial} movida para ${P3.coluna(colunaId).nome}.`);
    } catch (e) {
      d.ID_Coluna = anterior;
      desenharQuadro(el);
      P3.falha(e);
    }
  }

  function abrirFiltros(botao, el) {
    const existente = $('.popover');
    if (existente) { existente.remove(); return; }
    const pop = document.createElement('div');
    pop.className = 'popover';
    pop.innerHTML = `
      <label class="campo"><span>Tipo de evento</span>
        <select id="f-tipo"><option value="">Todos</option>${P3.state.tipos.map(t => `<option${F.tipo === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="campo"><span>Etiquetas</span>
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
        <button class="btn" id="kb-filtros">${ICON('filtro', 16)} Filtros <b class="badge badge-neutro" id="kb-filtros-n" hidden></b></button>
        <select id="kb-ordem" class="select-compacto" title="Ordenar">
          ${Object.keys(ORDENS).map(k => `<option value="${k}"${F.ordem === k ? ' selected' : ''}>${ORDENS[k][0]}</option>`).join('')}
        </select>
        <button class="btn-icone" id="kb-compacto" title="${F.compacto ? 'Expandir cartões' : 'Minimizar cartões'}">${ICON(F.compacto ? 'expandir' : 'minimizar', 18)}</button>
        <span class="texto-3 kb-total" id="kb-total"></span>
      </div>
      <div class="quadro"></div>`;

    let t;
    $('#kb-busca').oninput = ev => { clearTimeout(t); t = setTimeout(() => { F.busca = ev.target.value; desenharQuadro(el); }, 150); };
    $('#kb-ordem').onchange = ev => { F.ordem = ev.target.value; desenharQuadro(el); };
    $('#kb-compacto').onclick = () => { F.compacto = !F.compacto; P3.views.kanban(el); };
    $('#kb-filtros').onclick = ev => { ev.stopPropagation(); abrirFiltros(ev.currentTarget, el); };
    desenharQuadro(el);
  };
})();
