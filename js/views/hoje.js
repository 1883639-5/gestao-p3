/* Tela "Hoje": o que acontece hoje, prazos e próximos dias. */
(function () {
  const { esc } = P3;

  function ativas() {
    return (P3.state.demandas || []).filter(d => !d.Arquivado && !d.Excluido);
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

  /** Alertas automáticos para a P/3. Cada um: {nivel: 'perigo'|'atencao'|'info', ico, titulo, texto, abrir?, link?} */
  P3.alertas = function () {
    if (!P3.ehGestor()) return [];
    const hoje = P3.hojeYmd(), lista = ativas(), out = [];
    const amanha = P3.ymd(new Date(Date.now() + 86400000));

    // 1. Conflito no estande de tiro (instruções futuras no mesmo dia, inclusive dias não corridos)
    const est = [];
    lista.filter(d => d.Estande_Tiro).forEach(d => P3.ocorrencias(d).forEach(o => {
      if (o.f.slice(0, 10) >= hoje) est.push({ d, i: o.i.slice(0, 10), f: o.f.slice(0, 10) });
    }));
    const vistos = {};
    est.forEach(x => est.forEach(y => {
      const a = x.d, b = y.d;
      if (a.ID >= b.ID) return;
      const ai = x.i, af = x.f, bi = y.i, bf = y.f;
      if (ai <= bf && bi <= af && !vistos[a.ID + b.ID]) {
        vistos[a.ID + b.ID] = 1;
        out.push({ nivel: 'perigo', ico: 'alvo', titulo: 'Conflito no estande de tiro',
          texto: `${a.Numero_Sequencial} e ${b.Numero_Sequencial} reservam o estande no mesmo período (${P3.fmtDataCurta(ai > bi ? ai : bi)}).`, abrir: a.ID });
      }
    }));

    // 2. Prazos internos vencidos
    const abertas = lista.filter(d => !P3.concluida(d));
    const venc = abertas.filter(d => d.Prazo && d.Prazo < hoje);
    if (venc.length) out.push({ nivel: 'perigo', ico: 'bandeira', titulo: venc.length === 1 ? 'Prazo interno vencido' : venc.length + ' prazos internos vencidos',
      texto: venc.slice(0, 3).map(d => `${d.Numero_Sequencial} — ${d.Assunto}`).join(' · ') + (venc.length > 3 ? ' …' : ''), abrir: venc.length === 1 ? venc[0].ID : null, link: venc.length > 1 ? '#/kanban' : null });

    // 3. Eventos de hoje/amanhã que ainda não foram concluídos
    const proximas = abertas.map(d => P3.comecaEm(d, hoje) || P3.comecaEm(d, amanha)).filter(Boolean);
    proximas.forEach(d => out.push({ nivel: 'atencao', ico: 'relogio', titulo: `Evento ${String(d.Data_Inicio).slice(0, 10) === hoje ? 'hoje' : 'amanhã'} ainda em aberto`,
      texto: `${d.Numero_Sequencial} — ${d.Assunto} (${P3.fmtPeriodo(d.Data_Inicio, d.Data_Fim)}) · ${(P3.coluna(d.ID_Coluna) || {}).nome || ''}`, abrir: d.ID }));

    // 4. Reuniões prévias hoje
    (P3.state.reunioes || []).filter(r => r.dataHora.slice(0, 10) === hoje && lista.some(d => d.ID === r.idDemanda)).forEach(r =>
      out.push({ nivel: 'info', ico: 'reuniao', titulo: `Reunião hoje às ${P3.fmtHora(r.dataHora)}`, texto: r.titulo + (r.formato === 'Online' ? ' · online' : r.local ? ' · ' + r.local : ''), abrir: r.idDemanda, reu: true }));

    // 5. Administração
    if (P3.ehAdmin()) {
      const s = P3.state.solicitacoesPendentes || 0, f = P3.state.feedbackAbertos || 0;
      if (s) out.push({ nivel: 'info', ico: 'usuarios', titulo: s === 1 ? '1 pedido de acesso aguardando' : s + ' pedidos de acesso aguardando', texto: 'Aprove ou recuse na Administração.', link: '#/admin' });
      const esp = P3.state.espaco;   // só no Supabase (v6.6): uso do plano gratuito
      if (esp && esp.limiteArquivos) {
        const pa = esp.arquivos / esp.limiteArquivos * 100, pb = esp.banco / esp.limiteBanco * 100, pm = Math.max(pa, pb);
        if (pm >= 70) out.push({ nivel: pm >= 85 ? 'perigo' : 'atencao', ico: 'banco', titulo: 'Espaço do Supabase em ' + Math.floor(pm) + '%',
          texto: 'Arquivos ' + Math.floor(pa) + '% · Banco ' + Math.floor(pb) + '%. Veja em Administração → Espaço.', link: '#/admin', abaAdmin: 'espaco' });
      }
      if (f) out.push({ nivel: 'info', ico: 'atualizacoes', titulo: f === 1 ? '1 bug/sugestão em aberto' : f + ' bugs/sugestões em aberto', texto: 'Veja em Atualizações.', link: '#/atualizacoes' });
    }
    return out;
  };

  P3.views.hoje = function (el) {
    const agora = new Date();
    P3.definirTitulo(P3.saudacao(), P3.diaExtenso(agora));

    const hoje = P3.hojeYmd();
    const lista = ativas();
    const abertas = lista.filter(d => !P3.concluida(d));
    const deHoje = lista.map(d => P3.naDia(d, hoje)).filter(Boolean).sort((a, b) => a.Data_Inicio < b.Data_Inicio ? -1 : 1);
    const prazos = abertas.filter(d => d.Prazo && P3.diasAte(d.Prazo) <= 3).sort((a, b) => a.Prazo < b.Prazo ? -1 : 1);
    const mes = hoje.slice(0, 7);
    const recebidasMes = (P3.state.demandas || []).filter(d => String(d.Data_Recebimento).slice(0, 7) === mes).length;

    const proximos = [];
    for (let i = 1; i <= 7; i++) {
      const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i);
      const ymd = P3.ymd(d);
      const evs = lista.map(x => P3.comecaEm(x, ymd)).filter(Boolean);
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

    const alertas = P3.alertas();
    const blocoAlertas = alertas.length ? `<section class="alertas">${alertas.map((a, i) => `
      <${a.link ? `a href="${a.link}"` : 'button'} class="alerta alerta-${a.nivel}" data-alerta="${i}">
        <span class="alerta-ico">${ICON(a.ico, 16)}</span>
        <span class="alerta-corpo"><strong>${esc(a.titulo)}</strong><span>${esc(a.texto)}</span></span>
        ${ICON('seta', 14)}</${a.link ? 'a' : 'button'}>`).join('')}</section>` : '';

    el.innerHTML = `${faixa}${blocoAlertas}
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
    P3.$$('button[data-alerta]', el).forEach(b => b.onclick = () => { const a = alertas[b.dataset.alerta]; if (a.reu) P3.abrirEm = 'reunioes'; if (a.abrir) P3.abrirDemanda(a.abrir); });
    P3.$$('a[data-alerta]', el).forEach(a => a.onclick = () => { const x = alertas[a.dataset.alerta]; if (x.abaAdmin) P3.abaAdmin = x.abaAdmin; });
    P3.$$('[data-escala]', el).forEach(b => b.onclick = () => { const e = eh.find(x => x.id === b.dataset.escala); P3.abrirArquivo('escala', e.id, e.nome); });
  };

  function vazio(ico, txt) {
    return `<div class="vazio">${ICON(ico, 20)}<span>${txt}</span></div>`;
  }
})();
