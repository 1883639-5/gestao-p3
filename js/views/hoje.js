/* Tela "Hoje": o que acontece hoje, prazos e próximos dias. */
(function () {
  const { esc } = P3;

  function ativas() {
    return (P3.state.demandas || []).filter(d => !d.Arquivado && !d.Excluido);
  }

  function noDia(d, ymd) {
    const ini = String(d.Data_Inicio).slice(0, 10), fim = String(d.Data_Fim || d.Data_Inicio).slice(0, 10);
    return ini <= ymd && ymd <= fim;
  }

  function linhaEvento(d) {
    const col = P3.coluna(d.ID_Coluna) || {};
    const multi = String(d.Data_Inicio).slice(0, 10) !== String(d.Data_Fim).slice(0, 10);
    return `<button class="linha-evento" data-abrir="${esc(d.ID)}">
      <span class="linha-hora">${multi ? '<small>vários dias</small>' : `${P3.fmtHora(d.Data_Inicio)}<small>${P3.fmtHora(d.Data_Fim)}</small>`}</span>
      <span class="linha-barra" style="background:${esc(col.cor || '#999')}"></span>
      <span class="linha-corpo">
        <strong>${esc(d.Assunto)}</strong>
        <span class="texto-3">${esc(d.Tipo_Evento)}${d.Local ? ' · ' + esc(d.Local) : ''}</span>
      </span>
      ${d.Estande_Tiro ? `<span class="selo selo-ambar" title="Estande de tiro">${ICON('alvo', 14)}</span>` : ''}
      <span class="num">${esc(d.Numero_Sequencial)}</span>
    </button>`;
  }

  function linhaPrazo(d) {
    const dias = P3.diasAte(d.Prazo);
    const cls = dias < 0 ? 'selo-vermelho' : dias <= 1 ? 'selo-ambar' : '';
    const txt = dias < 0 ? `atrasado ${-dias}d` : dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`;
    return `<button class="linha-prazo" data-abrir="${esc(d.ID)}">
      <span class="linha-corpo"><strong>${esc(d.Assunto)}</strong>
      <span class="texto-3">${esc(d.Numero_Sequencial)} · ${esc(d.Responsavel || 'sem responsável')}</span></span>
      <span class="selo ${cls}">${txt}</span>
    </button>`;
  }

  P3.views.hoje = function (el) {
    const u = P3.state.usuario;
    const agora = new Date();
    const hora = agora.getHours();
    const saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    const primeiro = String(u.nome || '').replace(/^(\d+º\s*)?(Sd|Cb|Sgt|Ten|Cap|Maj|Cel)\.?\s+/i, '').split(' ')[0];
    P3.definirTitulo(`${saud}, ${primeiro}`, P3.diaExtenso(agora));

    const hoje = P3.hojeYmd();
    const lista = ativas();
    const abertas = lista.filter(d => !P3.concluida(d));
    const deHoje = lista.filter(d => noDia(d, hoje)).sort((a, b) => a.Data_Inicio < b.Data_Inicio ? -1 : 1);
    const prazos = abertas.filter(d => d.Prazo && P3.diasAte(d.Prazo) <= 3).sort((a, b) => a.Prazo < b.Prazo ? -1 : 1);
    const mes = hoje.slice(0, 7);
    const recebidasMes = (P3.state.demandas || []).filter(d => String(d.Data_Recebimento).slice(0, 7) === mes).length;

    const proximos = [];
    for (let i = 1; i <= 7; i++) {
      const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i);
      const ymd = P3.ymd(d);
      const evs = lista.filter(x => String(x.Data_Inicio).slice(0, 10) === ymd);
      if (evs.length) proximos.push({ d, evs });
    }

    const kpi = (rot, val, nota, ico, destaque) => `<div class="kpi${destaque ? ' kpi-destaque' : ''}">
      <div class="kpi-topo"><span>${rot}</span>${ICON(ico, 16)}</div>
      <div class="kpi-valor">${val}</div><div class="kpi-nota">${nota}</div></div>`;

    const eh = P3.state.escalasHoje || [];
    const faixa = eh.length
      ? `<div class="faixa-escala">${ICON('escalas', 18)}<span><strong>${eh.length === 1 ? 'Escala de hoje publicada' : eh.length + ' escalas de hoje publicadas'}</strong>
          <span class="faixa-pdfs">${eh.map(e => `<button class="chip-etq" data-escala="${esc(e.id)}" title="Abrir PDF"><i style="background:currentColor"></i>${esc(P3.nomeEscala ? P3.nomeEscala(e) : e.categoria)}</button>`).join('')}</span></span>
          <a href="#/escalas"><em>Ver escalas ${ICON('seta', 14)}</em></a></div>`
      : `<a class="faixa-escala pendente" href="#/escalas">${ICON('escalas', 18)}<span><strong>Escala de hoje ainda não publicada</strong><span class="texto-3">Publique o PDF na tela Escalas</span></span><em>Ir para Escalas ${ICON('seta', 14)}</em></a>`;

    el.innerHTML = `${faixa}
      <section class="kpis">
        ${kpi('Em aberto', abertas.length, 'demandas não concluídas', 'kanban')}
        ${kpi('Eventos hoje', deHoje.length, deHoje.length ? 'acontecendo hoje' : 'nenhum evento hoje', 'agenda', deHoje.length > 0)}
        ${kpi('Prazos', prazos.length, 'vencidos ou em até 3 dias', 'bandeira')}
        ${kpi('Recebidas', recebidasMes, 'em ' + P3.mesNome(agora.getMonth()), 'caixa')}
      </section>

      <div class="grade-hoje">
        <section class="painel">
          <header class="painel-cab"><h2>Agenda de hoje</h2><span class="texto-3">${deHoje.length} ${deHoje.length === 1 ? 'evento' : 'eventos'}</span></header>
          <div class="lista">${deHoje.length ? deHoje.map(linhaEvento).join('') : vazio('agenda', 'Nenhum evento programado para hoje.')}</div>
        </section>

        <section class="painel">
          <header class="painel-cab"><h2>Prazos internos</h2><span class="texto-3">próximos 3 dias</span></header>
          <div class="lista">${prazos.length ? prazos.map(linhaPrazo).join('') : vazio('check', 'Nenhum prazo vencendo.')}</div>
        </section>

        <section class="painel painel-largo">
          <header class="painel-cab"><h2>Próximos 7 dias</h2><a href="#/kanban" class="link">Ver Kanban ${ICON('seta', 14)}</a></header>
          <div class="lista">${proximos.length ? proximos.map(p => `
            <div class="dia-grupo"><div class="dia-rotulo">${P3.diaCurto(p.d)}</div>
            <div>${p.evs.map(linhaEvento).join('')}</div></div>`).join('') : vazio('agenda', 'Nada programado para a próxima semana.')}</div>
        </section>
      </div>`;

    P3.$$('[data-abrir]', el).forEach(b => b.onclick = () => P3.abrirDemanda(b.dataset.abrir));
    P3.$$('[data-escala]', el).forEach(b => b.onclick = () => { const e = eh.find(x => x.id === b.dataset.escala); P3.abrirArquivo('escala', e.id, e.nome); });
  };

  function vazio(ico, txt) {
    return `<div class="vazio">${ICON(ico, 20)}<span>${txt}</span></div>`;
  }
})();
