/* Página inicial do Consultor: eventos de hoje, escalas de hoje e próximos 7 dias.
   O servidor só envia ao Consultor as demandas na coluna de conclusão do Kanban. */
(function () {
  const { esc, $$ } = P3;

  const visiveis = () => (P3.state.demandas || []).filter(d => !d.Arquivado && !d.Excluido && P3.concluida(d));
  const ini = d => String(d.Data_Inicio).slice(0, 10);
  const fim = d => String(d.Data_Fim || d.Data_Inicio).slice(0, 10);
  const ordem = (a, b) => String(a.Data_Inicio).localeCompare(String(b.Data_Inicio));

  function linha(d) {
    const multi = ini(d) !== fim(d);
    return `<button class="linha-evento" data-abrir="${esc(d.ID)}">
      <span class="linha-hora">${multi ? `${P3.fmtDataCurta(d.Data_Inicio)}<small>até ${P3.fmtDataCurta(d.Data_Fim)}</small>` : `${P3.fmtHora(d.Data_Inicio)}<small>${P3.fmtHora(d.Data_Fim)}</small>`}</span>
      <span class="linha-barra" style="background:var(--sucesso)"></span>
      <span class="linha-corpo"><strong>${esc(d.Assunto)}</strong>
        <span class="texto-3">${esc(d.Tipo_Evento)}${d.Local ? ' · ' + esc(d.Local) : ''}</span></span>
      ${(P3.state.anexos || {})[d.ID] ? `<span class="selo" title="Possui anexos">${ICON('clipe', 13)}</span>` : ''}
      <span class="num">${esc(d.Numero_Sequencial)}</span>
    </button>`;
  }
  const vazio = (ico, txt) => `<div class="vazio">${ICON(ico, 20)}<span>${txt}</span></div>`;

  P3.views.inicio = function (el) {
    const u = P3.state.usuario, agora = new Date(), h = agora.getHours();
    const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const primeiro = String(u.nome || '').replace(/^(\d+º\s*)?(Sd|Cb|Sgt|Ten|Cap|Maj|Cel)\.?\s+/i, '').split(' ')[0];
    P3.definirTitulo(`${saud}, ${primeiro}`, P3.diaExtenso(agora));

    const hoje = P3.hojeYmd(), lista = visiveis();
    const deHoje = lista.filter(d => ini(d) <= hoje && hoje <= fim(d)).sort(ordem);
    const proximos = [];
    let totalProx = 0;
    for (let i = 1; i <= 7; i++) {
      const dt = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i);
      const evs = lista.filter(x => ini(x) === P3.ymd(dt)).sort(ordem);
      totalProx += evs.length;
      if (evs.length) proximos.push({ dt, evs });
    }
    const eh = P3.state.escalasHoje || [];

    el.innerHTML = `
      <section class="kpis kpis-3">
        <div class="kpi${deHoje.length ? ' kpi-destaque' : ''}"><div class="kpi-topo"><span>Eventos hoje</span>${ICON('agenda', 16)}</div>
          <div class="kpi-valor">${deHoje.length}</div><div class="kpi-nota">${deHoje.length ? 'acontecendo hoje' : 'nenhum evento hoje'}</div></div>
        <div class="kpi"><div class="kpi-topo"><span>Escalas de hoje</span>${ICON('escalas', 16)}</div>
          <div class="kpi-valor">${eh.length}</div><div class="kpi-nota">${eh.length ? 'publicadas' : 'ainda não publicada'}</div></div>
        <div class="kpi"><div class="kpi-topo"><span>Próximos 7 dias</span>${ICON('relogio', 16)}</div>
          <div class="kpi-valor">${totalProx}</div><div class="kpi-nota">${totalProx === 1 ? 'evento programado' : 'eventos programados'}</div></div>
      </section>

      <div class="grade-hoje">
        <section class="painel">
          <header class="painel-cab"><h2>Eventos de hoje</h2><span class="texto-3">${P3.fmtData(hoje)}</span></header>
          <div class="lista">${deHoje.length ? deHoje.map(linha).join('') : vazio('agenda', 'Nenhum evento programado para hoje.')}</div>
        </section>

        <section class="painel">
          <header class="painel-cab"><h2>Escalas de hoje</h2><a href="#/escalas" class="link">Todas ${ICON('seta', 14)}</a></header>
          <div class="lista">${eh.length ? eh.map(e => `
            <button class="linha-evento" data-escala="${esc(e.id)}">
              <span class="linha-ico">${ICON('pdf', 18)}</span>
              <span class="linha-corpo"><strong>${esc(P3.nomeEscala ? P3.nomeEscala(e) : e.categoria)}</strong>
                <span class="texto-3">Escala diária · ${P3.fmtData(e.referencia)}</span></span>
              ${ICON('externo', 15)}
            </button>`).join('') : vazio('escalas', 'A escala de hoje ainda não foi publicada.')}</div>
        </section>

        <section class="painel painel-largo">
          <header class="painel-cab"><h2>Próximos 7 dias</h2><a href="#/agenda" class="link">Ver Agenda ${ICON('seta', 14)}</a></header>
          <div class="lista">${proximos.length ? proximos.map(p => `
            <div class="dia-grupo"><div class="dia-rotulo">${P3.diaCurto(p.dt)}</div>
            <div>${p.evs.map(linha).join('')}</div></div>`).join('') : vazio('agenda', 'Nada programado para a próxima semana.')}</div>
        </section>
      </div>`;

    $$('[data-abrir]', el).forEach(b => b.onclick = () => P3.abrirDemanda(b.dataset.abrir));
    $$('[data-escala]', el).forEach(b => b.onclick = () => { const e = eh.find(x => x.id === b.dataset.escala); P3.abrirArquivo('escala', e.id, e.nome); });
  };
})();
