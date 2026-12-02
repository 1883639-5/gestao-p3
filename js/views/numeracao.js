/* Numeração: livro de registro anual (001/AAAA), com exclusão lógica e restauração. */
(function () {
  const { esc, $, $$ } = P3;
  const F = { ano: '', mes: '', status: 'todos', busca: '', vagos: false };
  let dados = null;

  const status = d => d.Excluido ? 'excluida' : d.Arquivado ? 'arquivada' : 'ativa';
  const SELO = {
    ativa: d => { const c = P3.coluna(d.ID_Coluna); return `<span class="chip-etq"><i style="background:${esc(c ? c.cor : '#71717a')}"></i>${esc(c ? c.nome : '—')}</span>`; },
    arquivada: () => `<span class="selo">${ICON('arquivo', 12)} Arquivada</span>`,
    excluida: () => `<span class="selo selo-vermelho">${ICON('lixo', 12)} Excluída (oculta)</span>`
  };

  function filtradas() {
    const termo = P3.semAcento(F.busca.trim());
    return dados.demandas.filter(d => {
      if (F.mes !== '' && String(d.Data_Recebimento).slice(5, 7) !== F.mes) return false;
      if (F.status !== 'todos' && status(d) !== F.status) return false;
      if (termo && !P3.semAcento([d.Numero_Sequencial, d.Assunto, d.Num_Oficio, d.Num_SISGCOP, d.Origem, d.E_Protocolo].join(' ')).includes(termo)) return false;
      return true;
    }).sort((a, b) => Number(b.Seq) - Number(a.Seq));
  }

  function vagos() {
    const usados = new Set(dados.demandas.map(d => Number(d.Seq)));
    const max = Math.max(0, ...usados);
    const v = [];
    for (let i = 1; i < max; i++) if (!usados.has(i)) v.push(i);
    return v;
  }
  const fmtNum = n => `${String(n).padStart(3, '0')}/${dados.ano}`;

  function resumo() {
    const ds = dados.demandas;
    const n = s => ds.filter(d => status(d) === s).length;
    const max = Math.max(0, ...ds.map(d => Number(d.Seq)));
    const anoAtual = String(new Date().getFullYear()) === String(dados.ano);
    const prox = (P3.state.proximos && P3.state.proximos[dados.ano]) || max + 1;
    return `<div class="num-resumo">
      <div class="painel num-card${anoAtual ? ' num-card-destaque' : ''}"><span class="texto-3">${anoAtual ? 'Próximo número' : 'Último número de ' + esc(dados.ano)}</span>
        <strong class="num-gigante">${anoAtual ? fmtNum(Math.max(prox, max + 1)) : max ? fmtNum(max) : '—'}</strong></div>
      <div class="painel num-card"><span class="texto-3">Registradas</span><strong>${ds.length}</strong></div>
      <div class="painel num-card"><span class="texto-3">Ativas</span><strong>${n('ativa')}</strong></div>
      <div class="painel num-card"><span class="texto-3">Arquivadas</span><strong>${n('arquivada')}</strong></div>
      <div class="painel num-card"><span class="texto-3">Excluídas</span><strong>${n('excluida')}</strong></div>
    </div>`;
  }

  function linhaHtml(d) {
    const s = status(d);
    return `<div class="num-linha ${s}" data-id="${esc(d.ID)}">
      <span class="num num-col">${esc(d.Numero_Sequencial)}</span>
      <span class="num-receb">${esc(P3.fmtData(d.Data_Recebimento))}</span>
      <span class="num-assunto"><strong>${esc(d.Assunto)}</strong><span class="texto-3">${esc(d.Tipo_Evento)}${d.Origem ? ' · ' + esc(d.Origem) : ''}</span></span>
      <span class="num-oficio texto-2">${esc(d.Num_Oficio || '—')}${d.E_Protocolo ? `<small class="texto-3">e-Prot. ${esc(d.E_Protocolo)}</small>` : ''}</span>
      <span class="num-status">${SELO[s](d)}</span>
      ${P3.ehGestor() ? `<button class="btn-icone num-menu" data-menu title="Ações">${ICON('pontos', 18)}</button>` : '<span></span>'}
    </div>`;
  }

  function corpoHtml() {
    const lista = filtradas();
    const linhas = lista.map(d => ({ seq: Number(d.Seq), html: linhaHtml(d) }));
    if (F.vagos && F.status === 'todos' && !F.busca && F.mes === '') {
      vagos().forEach(n => linhas.push({ seq: n, html: `<div class="num-linha vago"><span class="num num-col">${fmtNum(n)}</span><span class="num-receb">—</span><span class="num-assunto texto-3">Número vago (sem registro)</span><span></span><span></span><span></span></div>` }));
      linhas.sort((a, b) => b.seq - a.seq);
    }
    if (!linhas.length) return `<div class="vazio">${ICON('numeracao', 18)}<span>Nenhum registro encontrado.</span></div>`;
    return `<div class="num-tabela"><div class="num-linha num-titulos texto-3"><span>Número</span><span>Recebido</span><span>Assunto</span><span>Ofício</span><span>Situação</span><span></span></div>
      ${linhas.map(l => l.html).join('')}</div>`;
  }

  function desenharLista(el) {
    $('#nm-corpo', el).innerHTML = corpoHtml();
    $('#nm-qtd', el).textContent = `${filtradas().length} de ${dados.demandas.length}`;
    $$('.num-linha[data-id]', el).forEach(l => {
      const d = dados.demandas.find(x => x.ID === l.dataset.id);
      l.onclick = ev => {
        if (ev.target.closest('[data-menu]')) { ev.stopPropagation(); menu(ev.target.closest('[data-menu]'), d, el); return; }
        if (!d.Excluido) P3.abrirDemanda(d.ID);
      };
    });
  }

  function menu(botao, d, el) {
    const ant = $('.popover'); if (ant) ant.remove();
    const pop = document.createElement('div');
    pop.className = 'popover popover-menu';
    pop.innerHTML = d.Excluido
      ? `<button data-a="restaurar">${ICON('restaurar', 16)} Restaurar</button>`
      : `<button data-a="ver">${ICON('arquivo', 16)} Ver detalhes</button>
         <button data-a="editar">${ICON('lapis', 16)} Editar</button>
         <button data-a="excluir" class="perigo">${ICON('lixo', 16)} Excluir</button>`;
    document.body.appendChild(pop);
    const r = botao.getBoundingClientRect();
    pop.style.top = (r.bottom + 4 + window.scrollY) + 'px';
    pop.style.left = Math.max(12, r.right - 200) + 'px';
    const fechar = () => { pop.remove(); document.removeEventListener('click', fora); };
    const fora = ev => { if (!pop.contains(ev.target)) fechar(); };
    setTimeout(() => document.addEventListener('click', fora), 0);
    $$('[data-a]', pop).forEach(b => b.onclick = () => {
      fechar();
      const a = b.dataset.a;
      const noEstado = (P3.state.demandas || []).find(x => x.ID === d.ID);
      if (a === 'ver') P3.abrirDemanda(d.ID);
      if (a === 'editar') P3.formDemanda(noEstado || d);
      if (a === 'excluir') excluir(d, el);
      if (a === 'restaurar') restaurar(d, el);
    });
  }

  function excluir(d, el) {
    const c = P3.abrirCamada({
      classe: 'modal-pequeno', titulo: `Excluir ${d.Numero_Sequencial}?`,
      html: `<div class="modal-corpo"><h3 class="modal-titulo">Excluir ${esc(d.Numero_Sequencial)}?</h3><p class="texto-2" style="margin:0 0 14px">A demanda some do Kanban, da Agenda e das listas, mas o número <b>${esc(d.Numero_Sequencial)}</b> continua reservado aqui e pode ser restaurado a qualquer momento.</p>
        <label class="campo"><span>Motivo (opcional)</span><input id="ex-motivo" maxlength="200" placeholder="Ex.: cadastrada em duplicidade"></label></div>
        <div class="modal-rodape"><button class="btn" data-fechar>Cancelar</button><button class="btn btn-perigo" data-ok>${ICON('lixo', 16)} Excluir</button></div>`
    });
    const ok = $('[data-ok]', c.el);
    ok.onclick = async () => {
      ok.disabled = true;
      try {
        const salvo = await P3_API.call('demanda.excluir', { id: d.ID, excluir: true, motivo: $('#ex-motivo', c.el).value.trim() });
        Object.assign(d, salvo, { Excluido: true });
        P3.state.demandas = (P3.state.demandas || []).filter(x => x.ID !== d.ID);
        c.fechar();
        P3.toast(`${d.Numero_Sequencial} excluída. Você pode restaurá-la aqui.`);
        desenhar(el);
      } catch (e) { ok.disabled = false; P3.falha(e); }
    };
  }

  async function restaurar(d, el) {
    if (!await P3.confirmar(`Restaurar ${d.Numero_Sequencial}?`, 'A demanda volta a aparecer no Kanban, na Agenda e nas listas, na mesma coluna em que estava.', 'Restaurar')) return;
    try {
      const salvo = await P3_API.call('demanda.excluir', { id: d.ID, excluir: false });
      Object.assign(d, salvo, { Excluido: false });
      if (!(P3.state.demandas || []).some(x => x.ID === d.ID)) P3.state.demandas.push(Object.assign({}, d));
      P3.toast(`${d.Numero_Sequencial} restaurada.`);
      desenhar(el);
    } catch (e) { P3.falha(e); }
  }

  function desenhar(el) {
    const MESES = Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, '0'), P3.mesNome(i).charAt(0).toUpperCase() + P3.mesNome(i).slice(1)]);
    el.innerHTML = `${resumo()}
      <div class="barra-filtros">
        <label class="busca">${ICON('search', 16)}<input type="search" id="nm-busca" placeholder="Buscar nº, assunto, ofício, origem…" value="${esc(F.busca)}"></label>
        <select class="select-compacto" id="nm-ano" title="Ano">${dados.anos.map(a => `<option${String(a) === String(dados.ano) ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select>
        <select class="select-compacto" id="nm-mes" title="Mês de recebimento"><option value="">Todos os meses</option>${MESES.map(([v, n]) => `<option value="${v}"${F.mes === v ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <select class="select-compacto" id="nm-status" title="Situação">
          ${[['todos', 'Todas'], ['ativa', 'Ativas'], ['arquivada', 'Arquivadas'], ['excluida', 'Excluídas']].map(([v, n]) => `<option value="${v}"${F.status === v ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <label class="interruptor" title="Mostra números sem registro na sequência do ano"><input type="checkbox" id="nm-vagos"${F.vagos ? ' checked' : ''}><span></span>Números vagos</label>
        <span class="texto-3 kb-total" id="nm-qtd"></span>
      </div>
      <section class="painel" id="nm-corpo"></section>`;
    desenharLista(el);
    let t;
    $('#nm-busca', el).oninput = ev => { clearTimeout(t); t = setTimeout(() => { F.busca = ev.target.value; desenharLista(el); }, 150); };
    $('#nm-mes', el).onchange = ev => { F.mes = ev.target.value; desenharLista(el); };
    $('#nm-status', el).onchange = ev => { F.status = ev.target.value; desenharLista(el); };
    $('#nm-vagos', el).onchange = ev => { F.vagos = ev.target.checked; desenharLista(el); };
    $('#nm-ano', el).onchange = ev => { F.ano = ev.target.value; carregar(el); };
  }

  async function carregar(el) {
    el.innerHTML = `<div class="num-resumo">${'<div class="skeleton" style="height:78px"></div>'.repeat(5)}</div><div class="skeleton" style="height:380px"></div>`;
    try {
      dados = await P3_API.call('numeracao.listar', { ano: F.ano || String(new Date().getFullYear()) });
      if (location.hash.indexOf('#/numeracao') === 0) desenhar(el);
    } catch (e) {
      P3.falha(e);
      el.innerHTML = `<div class="vazio vazio-grande"><h2>Não foi possível carregar</h2><p class="texto-2">${esc(e.message)}</p></div>`;
    }
  }

  P3.views.numeracao = function (el) {
    P3.definirTitulo('Numeração', 'Registro anual das demandas recebidas');
    carregar(el);
  };
})();
