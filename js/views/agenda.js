/* Agenda: calendário (mês, semana, dia) e lista cronológica.
   Consultor vê apenas o que o servidor libera (demandas concluídas, sem reuniões). */
(function () {
  const { esc, $, $$ } = P3;
  const SEM = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const SEM_MIN = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  const COR_ESTANDE = '#d97706', COR_REUNIAO = '#4f46e5';

  const A = { modo: 'mes', ref: new Date(), filtro: 'tudo', secao: '', periodo: 'futuro' };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const pad = n => String(n).padStart(2, '0');
  const ymd = P3.ymd;
  const addDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const inicioSemana = d => addDias(d, -((d.getDay() + 6) % 7)); // segunda-feira
  const movel = () => window.innerWidth <= 768;

  /** Reuniões prévias viram eventos de 1 hora (só a P/3 recebe essa lista). */
  function eventosReuniao() {
    const dem = {};
    (P3.state.demandas || []).forEach(d => { dem[d.ID] = d; });
    return (P3.state.reunioes || []).filter(r => dem[r.idDemanda] && !dem[r.idDemanda].Excluido).map(r => {
      const f = P3.parse(r.dataHora); f.setHours(f.getHours() + 1);
      return {
        ID: r.idDemanda, _reuniao: r, Assunto: r.titulo, Tipo_Evento: 'Reunião prévia',
        Numero_Sequencial: dem[r.idDemanda].Numero_Sequencial, Secao_OS: dem[r.idDemanda].Secao_OS, Data_Inicio: r.dataHora,
        Data_Fim: P3.ymd(f) + 'T' + pad(f.getHours()) + ':' + pad(f.getMinutes()),
        Local: r.formato === 'Online' ? 'Online' : r.local
      };
    });
  }
  const ehReuniao = d => !!d._reuniao || d.Tipo_Evento === 'Reunião';

  /** Cada dia da demanda vira um evento (período principal + dias não corridos).
      Para o Consultor, só aparece o trecho entre hoje − 7 e hoje + 7 dias. [v6.5.3] */
  function instancias(d) {
    let lista = P3.ocorrencias(d);
    if (!P3.ehGestor()) {
      const j = P3.state.janelaConsultor || 7;
      const a = P3.diaRelativo(-j) + 'T00:00', b = P3.diaRelativo(j) + 'T23:59';
      lista = lista.filter(o => o.i <= b && o.f >= a).map(o => ({ i: o.i < a ? a : o.i, f: o.f > b ? b : o.f, extra: o.extra, cortado: o.i < a || o.f > b }));
    }
    const varias = P3.ocorrencias(d).length > 1;
    return lista.map(o => Object.assign({}, d, { Data_Inicio: o.i, Data_Fim: o.f, _varias: varias, _cortado: !!o.cortado }));
  }

  function eventos() {
    const dem = [].concat(...(P3.state.demandas || []).filter(d => !d.Arquivado && !d.Excluido && d.Data_Inicio).map(instancias));
    return dem.concat(eventosReuniao()).filter(d => {
      if (A.secao && P3.secaoOS(d) !== A.secao) return false;
      if (A.filtro === 'reunioes') return ehReuniao(d);
      if (A.filtro === 'demandas') return !ehReuniao(d);
      return true;
    }).sort((a, b) => String(a.Data_Inicio).localeCompare(String(b.Data_Inicio)));
  }
  const ini = d => String(d.Data_Inicio).slice(0, 10);
  const fim = d => String(d.Data_Fim || d.Data_Inicio).slice(0, 10);
  const noDia = (d, dia) => ini(d) <= dia && dia <= fim(d);

  function cor(d) {
    if (d.Estande_Tiro) return COR_ESTANDE;
    if (ehReuniao(d)) return COR_REUNIAO;
    const c = P3.coluna(d.ID_Coluna);
    return c ? c.cor : '#71717a';
  }
  function icone(d) {
    if (d.Estande_Tiro) return ICON('alvo', 12);
    if (ehReuniao(d)) return ICON('reuniao', 12);
    return '';
  }
  /** Símbolo e nome da situação, para o calendário não depender só da cor (o símbolo aparece no celular). */
  function situacao(d) {
    if (d.Estande_Tiro) return ['◎', 'Estande de tiro'];
    if (ehReuniao(d)) return ['◆', 'Reunião'];
    const c = P3.coluna(d.ID_Coluna);
    if (!c) return ['○', 'Sem situação'];
    if (c.conclusao) return ['✓', c.nome];
    const primeira = P3.state.colunas.find(x => !x.conclusao);
    return [primeira && primeira.id === c.id ? '○' : '◐', c.nome];
  }
  function marca(d) {
    const [simbolo, nome] = situacao(d);
    return `<span class="cal-marca" role="img" aria-label="${esc(nome)}">${simbolo}</span>`;
  }
  function horaNoDia(d, dia) {
    if (ini(d) === dia) return P3.fmtHora(d.Data_Inicio);
    return 'cont.';
  }

  /* ---------- Mês ---------- */
  function vistaMes() {
    const ref = A.ref, hoje = P3.hojeYmd();
    const primeiro = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const comeco = inicioSemana(primeiro);
    const ultimo = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
    const semanas = Math.ceil((((primeiro.getDay() + 6) % 7) + ultimo.getDate()) / 7);
    const evs = eventos();
    const lim = movel() ? 2 : 3;
    let html = `<div class="cal-mes"><div class="cal-cab">${(movel() ? SEM_MIN : SEM).map(s => `<div>${s}</div>`).join('')}</div><div class="cal-grade" style="grid-template-rows:repeat(${semanas},1fr)">`;
    for (let i = 0; i < semanas * 7; i++) {
      const dia = addDias(comeco, i), k = ymd(dia);
      const doDia = evs.filter(e => noDia(e, k));
      const fora = dia.getMonth() !== ref.getMonth();
      html += `<div class="cal-dia${fora ? ' fora' : ''}${k === hoje ? ' hoje' : ''}">
        <button class="cal-num" data-dia="${k}" title="Ver o dia">${dia.getDate()}</button>
        <div class="cal-evs">
          ${doDia.slice(0, lim).map(e => `<button class="cal-ev" data-abrir="${esc(e.ID)}"${e._reuniao ? ' data-reu="1"' : ''} style="--c:${esc(cor(e))}" title="${esc((e._reuniao ? '[Reunião] ' : '') + (P3.secaoOS(e) === 'P3' ? '' : '[' + P3.secaoOS(e) + '] ') + e.Assunto)}">
            <i></i>${marca(e)}<span class="cal-ev-hora">${horaNoDia(e, k)}</span><span class="cal-ev-tit">${esc(e.Assunto)}</span></button>`).join('')}
          ${doDia.length > lim ? `<button class="cal-mais" data-dia="${k}">+${doDia.length - lim}</button>` : ''}
        </div></div>`;
    }
    return html + '</div></div>';
  }

  /* ---------- Semana ---------- */
  function vistaSemana() {
    const com = inicioSemana(A.ref), hoje = P3.hojeYmd(), evs = eventos();
    let html = '<div class="cal-semana">';
    for (let i = 0; i < 7; i++) {
      const dia = addDias(com, i), k = ymd(dia);
      const doDia = evs.filter(e => noDia(e, k));
      html += `<section class="sem-dia${k === hoje ? ' hoje' : ''}">
        <button class="sem-cab" data-dia="${k}"><span>${SEM[i]}</span><b>${dia.getDate()}</b></button>
        <div class="sem-evs">${doDia.length ? doDia.map(e => `
          <button class="sem-ev" data-abrir="${esc(e.ID)}"${e._reuniao ? ' data-reu="1"' : ''} style="--c:${esc(cor(e))}">
            <span class="sem-ev-hora">${marca(e)}${icone(e)}${ini(e) === k ? P3.fmtHora(e.Data_Inicio) + (fim(e) === k ? '–' + P3.fmtHora(e.Data_Fim) : '') : 'continua'}</span>
            <strong>${esc(e.Assunto)}</strong>${P3.seloSecao(e)}
            ${e.Local ? `<span class="texto-3">${esc(e.Local)}</span>` : ''}
          </button>`).join('') : '<div class="sem-vazio">—</div>'}</div>
      </section>`;
    }
    return html + '</div>';
  }

  /* ---------- Dia e lista ---------- */
  function linha(e, dia) {
    const varios = ini(e) !== fim(e);
    return `<button class="linha-evento" data-abrir="${esc(e.ID)}"${e._reuniao ? ' data-reu="1"' : ''}>
      <span class="linha-hora">${varios && ini(e) !== dia ? '<small>continua</small>' : P3.fmtHora(e.Data_Inicio)}<small>${varios ? 'até ' + P3.fmtDataCurta(e.Data_Fim) : P3.fmtHora(e.Data_Fim)}</small></span>
      <span class="linha-barra" style="background:${esc(cor(e))}"></span>
      <span class="linha-corpo"><strong>${marca(e)}${esc(e.Assunto)}</strong>
        <span class="texto-3">${P3.seloSecao(e)}${e._reuniao ? 'Reunião prévia · ' + esc(e.Numero_Sequencial) : esc(e.Tipo_Evento)}${e.Local ? ' · ' + esc(e.Local) : ''}</span></span>
      ${e.Estande_Tiro ? `<span class="selo selo-ambar" title="Estande de tiro">${ICON('alvo', 14)}</span>` : ''}
      ${ehReuniao(e) ? `<span class="selo selo-indigo" title="${e._reuniao ? 'Reunião prévia da demanda' : 'Reunião'}">${ICON('reuniao', 14)}</span>` : ''}
      <span class="num">${esc(e.Numero_Sequencial)}</span>
    </button>`;
  }

  function vistaDia() {
    const k = ymd(A.ref);
    const doDia = eventos().filter(e => noDia(e, k));
    return `<section class="painel"><header class="painel-cab"><h2>${cap(P3.diaExtenso(A.ref))}</h2>
      ${k === P3.hojeYmd() ? '<span class="selo selo-destaque">HOJE</span>' : `<span class="texto-3">${doDia.length} ${doDia.length === 1 ? 'evento' : 'eventos'}</span>`}</header>
      <div class="lista">${doDia.length ? doDia.map(e => linha(e, k)).join('') : `<div class="vazio">${ICON('agenda', 20)}<span>Nenhum evento neste dia.</span></div>`}</div></section>`;
  }

  function vistaLista() {
    const hoje = P3.hojeYmd();
    let evs = eventos();
    if (A.periodo === 'futuro') evs = evs.filter(e => fim(e) >= hoje);
    if (A.periodo === 'passado') evs = evs.filter(e => fim(e) < hoje).reverse();
    if (!evs.length) return `<div class="vazio vazio-grande"><div class="vazio-ico">${ICON('agenda', 24)}</div><h2>Nada por aqui</h2><p class="texto-2">Nenhum evento para o período escolhido.</p></div>`;
    const grupos = [];
    evs.forEach(e => {
      const k = A.periodo !== 'passado' && ini(e) < hoje && fim(e) >= hoje ? hoje : ini(e);
      let g = grupos.find(x => x.k === k);
      if (!g) grupos.push(g = { k, evs: [] });
      g.evs.push(e);
    });
    if (A.periodo !== 'passado') grupos.sort((a, b) => a.k.localeCompare(b.k));
    return grupos.map(g => {
      const d = P3.parse(g.k);
      return `<section class="painel lista-dia${g.k === hoje ? ' hoje' : ''}"><header class="painel-cab">
        <h2>${cap(P3.diaExtenso(d))}${d.getFullYear() !== new Date().getFullYear() ? ' de ' + d.getFullYear() : ''}</h2>
        ${g.k === hoje ? '<span class="selo selo-destaque">HOJE</span>' : ''}</header>
        <div class="lista">${g.evs.map(e => linha(e, g.k)).join('')}</div></section>`;
    }).join('');
  }

  /* ---------- Cabeçalho e navegação ---------- */
  function titulo() {
    const r = A.ref;
    if (A.modo === 'mes') return `${cap(P3.mesNome(r.getMonth()))} de ${r.getFullYear()}`;
    if (A.modo === 'semana') {
      const a = inicioSemana(r), b = addDias(a, 6);
      return a.getMonth() === b.getMonth()
        ? `${a.getDate()} a ${b.getDate()} de ${P3.mesNome(b.getMonth())}`
        : `${a.getDate()} ${P3.mesNome(a.getMonth()).slice(0, 3)} a ${b.getDate()} ${P3.mesNome(b.getMonth()).slice(0, 3)} ${b.getFullYear()}`;
    }
    if (A.modo === 'dia') return `${pad(r.getDate())}/${pad(r.getMonth() + 1)}/${r.getFullYear()}`;
    return { futuro: 'A partir de hoje', todos: 'Todos os registros', passado: 'Somente encerrados' }[A.periodo];
  }

  function mover(passo) {
    const r = A.ref;
    if (A.modo === 'mes') A.ref = new Date(r.getFullYear(), r.getMonth() + passo, 1);
    else if (A.modo === 'semana') A.ref = addDias(r, 7 * passo);
    else A.ref = addDias(r, passo);
  }

  function desenhar(el) {
    const gestor = P3.ehGestor();
    const MODOS = [['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia'], ['lista', 'Lista']];
    el.innerHTML = `
      <div class="agenda-barra">
        <div class="segmentado">${MODOS.map(([id, r]) => `<button class="${A.modo === id ? 'ativo' : ''}" data-modo="${id}">${r}</button>`).join('')}</div>
        ${A.modo !== 'lista' ? `<div class="agenda-nav">
          <button class="btn-icone" data-passo="-1" title="Anterior">${ICON('esquerda', 18)}</button>
          <button class="btn btn-pequeno" data-hoje>Hoje</button>
          <button class="btn-icone" data-passo="1" title="Próximo">${ICON('seta', 18)}</button>
          <h2 class="agenda-titulo">${cap(titulo())}</h2></div>`
        : `<select class="select-compacto" id="ag-periodo">
            <option value="futuro"${A.periodo === 'futuro' ? ' selected' : ''}>A partir de hoje</option>
            <option value="todos"${A.periodo === 'todos' ? ' selected' : ''}>Todos os registros</option>
            <option value="passado"${A.periodo === 'passado' ? ' selected' : ''}>Somente encerrados</option></select>`}
        ${gestor ? `<select class="select-compacto agenda-filtro" id="ag-filtro" title="Mostrar">
          <option value="tudo"${A.filtro === 'tudo' ? ' selected' : ''}>Tudo</option>
          <option value="demandas"${A.filtro === 'demandas' ? ' selected' : ''}>Somente demandas</option>
          <option value="reunioes"${A.filtro === 'reunioes' ? ' selected' : ''}>Somente reuniões</option></select>` : ''}
        <select class="select-compacto agenda-filtro" id="ag-secao" title="Seção da OS">
          <option value="">P3 e 2ª CIA</option>${P3.secoesOS().map(s => `<option value="${esc(s)}"${A.secao === s ? ' selected' : ''}>Só ${esc(s)}</option>`).join('')}</select>
      </div>
      <div class="agenda-legenda texto-3">
        ${P3.state.colunas.filter(c => !gestor ? c.conclusao : true).map(c => `<span><i style="background:${esc(c.cor)}"></i>${marca({ ID_Coluna: c.id })}${esc(c.nome)}</span>`).join('')}
        <span><i style="background:${COR_ESTANDE}"></i>${marca({ Estande_Tiro: true })}Estande de tiro</span>
        ${gestor ? `<span><i style="background:${COR_REUNIAO}"></i>${marca({ Tipo_Evento: 'Reunião' })}Reunião</span>` : ''}
      </div>
      <div class="agenda-corpo">${A.modo === 'mes' ? vistaMes() : A.modo === 'semana' ? vistaSemana() : A.modo === 'dia' ? vistaDia() : vistaLista()}</div>`;

    $$('[data-modo]', el).forEach(b => b.onclick = () => { A.modo = b.dataset.modo; salvar(); desenhar(el); });
    $$('[data-passo]', el).forEach(b => b.onclick = () => { mover(Number(b.dataset.passo)); desenhar(el); });
    const h = $('[data-hoje]', el); if (h) h.onclick = () => { A.ref = new Date(); desenhar(el); };
    const p = $('#ag-periodo', el); if (p) p.onchange = () => { A.periodo = p.value; desenhar(el); };
    const f = $('#ag-filtro', el); if (f) f.onchange = () => { A.filtro = f.value; desenhar(el); };
    $('#ag-secao', el).onchange = ev => { A.secao = ev.target.value; desenhar(el); };
    $$('[data-dia]', el).forEach(b => b.onclick = () => { A.ref = P3.parse(b.dataset.dia); A.modo = 'dia'; desenhar(el); });
    $$('[data-abrir]', el).forEach(b => b.onclick = ev => { ev.stopPropagation(); if (b.dataset.reu) P3.abrirEm = 'reunioes'; P3.abrirDemanda(b.dataset.abrir); });
  }

  function salvar() { try { localStorage.setItem('p3_agenda_modo', A.modo); } catch (e) {} }
  try { const m = localStorage.getItem('p3_agenda_modo'); if (m) A.modo = m; } catch (e) {}

  P3.views.agenda = function (el) {
    P3.definirTitulo('Agenda', P3.ehGestor() ? 'Programação das demandas e reuniões' : 'Eventos concluídos pela P/3');
    desenhar(el);
  };
})();
