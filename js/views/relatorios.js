/* Relatórios: filtros, indicadores, gráficos (SVG próprio), tabelas e exportação CSV/PDF.
   Tudo é calculado no navegador a partir das demandas já carregadas (gestores). */
(function () {
  const { esc, $, $$ } = P3;
  const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const SEM_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0]; // segunda primeiro
  const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  // Paleta categórica fixa (validada para daltonismo), atribuída pela ordem dos tipos — nunca pelo ranking.
  const CORES_TIPO = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#8b5cf6', '#71717a'];
  const DESTAQUE = '#D98A00';

  const ano = new Date().getFullYear();
  const F = { ini: ano + '-01-01', fim: ano + '-12-31', coluna: '', tipo: '', palavra: '', arquivadas: false, etiquetas: [], sisgcop: false, secao: '', naoCumpridas: false };
  let ultimo = null;

  /* ---------- Cálculo ---------- */
  const dIni = d => String(d.Data_Inicio).slice(0, 10);
  const dFim = d => String(d.Data_Fim || d.Data_Inicio).slice(0, 10);

  const ciencia = d => (P3.state.ciencias || {})[d.ID] || {};

  function filtrar() {
    const t = P3.semAcento(F.palavra.trim());
    return (P3.state.demandas || []).filter(d => {
      if (d.Excluido) return false;
      if (d.Arquivado && !F.arquivadas) return false;
      if (!d.Data_Inicio) return false;
      if (F.ini && dFim(d) < F.ini) return false;
      if (F.fim && dIni(d) > F.fim) return false;
      if (F.coluna && d.ID_Coluna !== F.coluna) return false;
      if (F.tipo && d.Tipo_Evento !== F.tipo) return false;
      if (F.sisgcop && !d.Num_SISGCOP) return false;
      if (F.secao && P3.secaoOS(d) !== F.secao) return false;
      if (F.naoCumpridas && !ciencia(d).naoCumpridas) return false;
      if (F.etiquetas.length) {
        const ids = String(d.Modalidades || '').split(',');
        if (!F.etiquetas.some(id => ids.includes(id))) return false;
      }
      if (t) {
        const alvo = P3.semAcento([d.Numero_Sequencial, d.Assunto, d.Local, d.Origem, d.Num_Oficio, d.Num_SISGCOP, d.E_Protocolo,
          d.Descricao, d.Responsavel, d.Tipo_Evento, P3.secaoOS(d), P3.etiquetasDe(d).map(e => e.nome).join(' ')].join(' '));
        if (!alvo.includes(t)) return false;
      }
      return true;
    }).sort((a, b) => String(a.Data_Inicio).localeCompare(String(b.Data_Inicio)));
  }

  /** Conta cada dia do evento (limitado ao período filtrado) no seu dia da semana. */
  function porSemana(lista) {
    const c = [0, 0, 0, 0, 0, 0, 0];
    lista.forEach(d => {
      let a = P3.parse(F.ini && dIni(d) < F.ini ? F.ini : dIni(d));
      const b = P3.parse(F.fim && dFim(d) > F.fim ? F.fim : dFim(d));
      let guarda = 0;
      while (a <= b && guarda++ < 400) { c[a.getDay()]++; a = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1); }
    });
    return c;
  }

  function calcular(lista) {
    const etq = {}, tipo = {};
    (P3.state.etiquetas || []).forEach(e => { etq[e.id] = 0; });
    (P3.state.tipos || []).forEach(t => { tipo[t] = 0; });
    lista.forEach(d => {
      String(d.Modalidades || '').split(',').filter(Boolean).forEach(id => { if (etq[id] !== undefined) etq[id]++; });
      tipo[d.Tipo_Evento] = (tipo[d.Tipo_Evento] || 0) + 1;
    });
    const etiquetas = (P3.state.etiquetas || []).map(e => ({ id: e.id, nome: e.nome, cor: e.cor, ativa: e.ativa, n: etq[e.id] || 0 }))
      .filter(e => e.n || e.ativa !== false).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome));
    const tipos = Object.keys(tipo).map((t, i) => ({ nome: t, n: tipo[t], cor: CORES_TIPO[Math.min(i, CORES_TIPO.length - 1)] }));
    const semana = porSemana(lista);
    const concluidas = lista.filter(P3.concluida).length;
    const CORES_SECAO = ['#D98A00', '#0d9488', '#71717a'];
    const secoes = P3.secoesOS().map((s, i) => ({ nome: s, n: lista.filter(d => P3.secaoOS(d) === s).length, cor: CORES_SECAO[Math.min(i, CORES_SECAO.length - 1)] }));

    // Tipos por mês/ano
    const meses = [];
    if (lista.length) {
      const a = (F.ini || dIni(lista[0])).slice(0, 7), b = (F.fim || dFim(lista[lista.length - 1])).slice(0, 7);
      let [y, m] = a.split('-').map(Number);
      while ((y + '-' + String(m).padStart(2, '0')) <= b && meses.length < 60) {
        meses.push(y + '-' + String(m).padStart(2, '0'));
        m++; if (m > 12) { m = 1; y++; }
      }
    }
    const matriz = tipos.map(t => ({ nome: t.nome, cor: t.cor, porMes: meses.map(mm => lista.filter(d => d.Tipo_Evento === t.nome && dIni(d).slice(0, 7) === mm).length) }));
    const anos = [...new Set(meses.map(m => m.slice(0, 4)))];

    const maxEtq = etiquetas.find(e => e.n);
    const maxTipo = tipos.slice().sort((a, b) => b.n - a.n)[0];
    const maxSem = Math.max(...semana);
    return {
      lista, etiquetas, tipos, semana, concluidas, meses, matriz, anos, secoes,
      comCiencia: lista.filter(d => ciencia(d).cientes).length, naoCumpridas: lista.filter(d => ciencia(d).naoCumpridas).length,
      kpi: {
        total: lista.length,
        concluidas,
        etiqueta: maxEtq ? `${maxEtq.nome} (${maxEtq.n})` : '—',
        tipo: maxTipo && maxTipo.n ? `${maxTipo.nome} (${maxTipo.n})` : '—',
        dia: maxSem ? `${SEMANA[semana.indexOf(maxSem)]} (${maxSem})` : '—'
      }
    };
  }

  /* ---------- Gráficos SVG ---------- */
  function barrasHorizontais(itens, vazio) {
    if (!itens.some(i => i.n)) return `<div class="vazio">${ICON('relatorios', 18)}<span>${vazio}</span></div>`;
    const max = Math.max(...itens.map(i => i.n));
    return `<div class="gb-lista">${itens.map(i => `
      <div class="gb-linha" title="${esc(i.nome)}: ${i.n}">
        <span class="gb-rotulo"><i style="background:${esc(i.cor)}"></i>${esc(i.nome)}</span>
        <span class="gb-trilho"><span class="gb-barra" style="width:${max ? Math.max(i.n ? 2 : 0, i.n / max * 100) : 0}%;background:${esc(i.cor)}"></span></span>
        <span class="gb-valor">${i.n}</span>
      </div>`).join('')}</div>`;
  }

  function rosca(itens) {
    const total = itens.reduce((s, i) => s + i.n, 0);
    if (!total) return `<div class="vazio">${ICON('relatorios', 18)}<span>Sem dados no período.</span></div>`;
    const R = 70, r = 46, cx = 90, cy = 90;
    let ang = -Math.PI / 2, arcos = '';
    const vis = itens.filter(i => i.n);
    vis.forEach(i => {
      const frac = i.n / total;
      const a2 = ang + frac * Math.PI * 2;
      const gap = vis.length > 1 ? 0.012 : 0;
      const p = (rad, raio) => [cx + raio * Math.cos(rad), cy + raio * Math.sin(rad)].map(v => v.toFixed(2)).join(' ');
      const grande = frac > 0.5 ? 1 : 0;
      if (frac >= 0.9999) {
        arcos += `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${i.cor}" stroke-width="${R - r}"><title>${esc(i.nome)}: ${i.n}</title></circle>`;
      } else {
        arcos += `<path d="M ${p(ang + gap, R)} A ${R} ${R} 0 ${grande} 1 ${p(a2 - gap, R)} L ${p(a2 - gap, r)} A ${r} ${r} 0 ${grande} 0 ${p(ang + gap, r)} Z" fill="${i.cor}"><title>${esc(i.nome)}: ${i.n} (${Math.round(frac * 100)}%)</title></path>`;
      }
      ang = a2;
    });
    return `<div class="rosca">
      <svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="Demandas por tipo">${arcos}
        <text x="90" y="88" text-anchor="middle" class="rosca-total">${total}</text>
        <text x="90" y="106" text-anchor="middle" class="rosca-rot">demandas</text></svg>
      <ul class="rosca-legenda">${itens.map(i => `<li class="${i.n ? '' : 'zero'}"><i style="background:${i.cor}"></i><span>${esc(i.nome)}</span><b>${i.n}</b><small>${total ? Math.round(i.n / total * 100) : 0}%</small></li>`).join('')}</ul>
    </div>`;
  }

  function colunasSemana(semana) {
    const max = Math.max(...semana);
    if (!max) return `<div class="vazio">${ICON('relatorios', 18)}<span>Sem dados no período.</span></div>`;
    return `<div class="gc">${ORDEM_SEMANA.map(i => `
      <div class="gc-col${semana[i] === max ? ' maior' : ''}" title="${SEMANA[i]}: ${semana[i]} dia(s) com evento">
        <span class="gc-valor">${semana[i]}</span>
        <span class="gc-trilho"><span class="gc-barra" style="height:${semana[i] / max * 100}%${semana[i] === max ? ';background:' + DESTAQUE : ''}"></span></span>
        <span class="gc-rotulo">${SEM_CURTO[i]}</span>
      </div>`).join('')}</div>`;
  }

  /* ---------- Tabelas ---------- */
  const rotMes = m => MESES[Number(m.slice(5)) - 1] + '/' + m.slice(2, 4);

  function tabelaMeses(r) {
    if (!r.meses.length) return '';
    const totAno = a => r.matriz.map(l => l.porMes.reduce((s, v, i) => s + (r.meses[i].slice(0, 4) === a ? v : 0), 0));
    return `<div class="tabela-rolagem"><table class="tabela tabela-num">
      <thead><tr><th>Tipo</th>${r.meses.map(m => `<th>${rotMes(m)}</th>`).join('')}${r.anos.map(a => `<th class="col-total">Total ${a}</th>`).join('')}</tr></thead>
      <tbody>${r.matriz.map((l, li) => `<tr><td><i class="ponto" style="background:${l.cor}"></i>${esc(l.nome)}</td>${l.porMes.map(v => `<td class="${v ? '' : 'zero'}">${v}</td>`).join('')}${r.anos.map(a => `<td class="col-total">${totAno(a)[li]}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td>${r.meses.map((m, i) => `<td>${r.matriz.reduce((s, l) => s + l.porMes[i], 0)}</td>`).join('')}${r.anos.map(a => `<td class="col-total">${totAno(a).reduce((s, v) => s + v, 0)}</td>`).join('')}</tr></tfoot>
    </table></div>`;
  }

  function linhasDetalhe(lista) {
    return lista.map(d => ({
      num: d.Numero_Sequencial, secao: P3.secaoOS(d), sisgcop: d.Num_SISGCOP || '', assunto: d.Assunto, tipo: d.Tipo_Evento,
      ini: P3.fmtDataHora(d.Data_Inicio), fim: P3.fmtDataHora(d.Data_Fim), local: d.Local || '',
      etiquetas: P3.etiquetasDe(d).map(e => e.nome).join(', '), situacao: ((P3.coluna(d.ID_Coluna) || {}).nome || '') + (d.Arquivado ? ' (arquivada)' : ''),
      efetivo: d.Efetivo_Solicitado || '', estande: d.Estande_Tiro ? 'Sim' : '',
      cientes: ciencia(d).cientes || 0, naoCumprida: ciencia(d).naoCumpridas ? 'Sim' : 'Não'
    }));
  }

  /* ---------- Exportação ---------- */
  function textoFiltros() {
    const p = [];
    p.push('Período: ' + (F.ini ? P3.fmtData(F.ini) : 'início') + ' a ' + (F.fim ? P3.fmtData(F.fim) : 'hoje'));
    if (F.coluna) p.push('Situação: ' + ((P3.coluna(F.coluna) || {}).nome || ''));
    if (F.tipo) p.push('Tipo: ' + F.tipo);
    if (F.etiquetas.length) p.push('Etiquetas: ' + F.etiquetas.map(id => ((P3.state.etiquetas || []).find(e => e.id === id) || {}).nome).join(', '));
    if (F.palavra.trim()) p.push('Palavra: "' + F.palavra.trim() + '"');
    if (F.secao) p.push('OS da ' + F.secao);
    if (F.sisgcop) p.push('Só com Nº SISGCOP');
    if (F.naoCumpridas) p.push('Só não cumpridas');
    p.push(F.arquivadas ? 'Inclui arquivadas' : 'Sem arquivadas');
    return p.join(' · ');
  }

  function nomeArquivo(ext) {
    return `Relatorio_P3_14BPM_${(F.ini || 'inicio').replace(/-/g, '')}-${(F.fim || 'hoje').replace(/-/g, '')}.${ext}`;
  }

  function baixar(blob, nome) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function exportarCSV(r) {
    const q = v => { const s = String(v == null ? '' : v).replace(/\r?\n/g, ' '); return /[;"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const cab = ['Nº', 'Seção da OS', 'Assunto', 'Tipo', 'Início', 'Fim', 'Local', 'Equipes/Unidades', 'Situação', 'Efetivo', 'Estande de tiro',
      'Recebimento', 'Nº Ofício', 'E-protocolo', 'Nº SISGCOP', 'Origem', 'Responsável', 'Prazo', 'Descrição', 'Cientes', 'Não cumprida'];
    const linhas = r.lista.map(d => {
      const x = linhasDetalhe([d])[0];
      return [x.num, x.secao, x.assunto, x.tipo, x.ini, x.fim, x.local, x.etiquetas, x.situacao, x.efetivo, x.estande,
        P3.fmtData(d.Data_Recebimento), d.Num_Oficio, d.E_Protocolo, d.Num_SISGCOP, d.Origem, d.Responsavel, d.Prazo ? P3.fmtData(d.Prazo) : '', d.Descricao, x.cientes, x.naoCumprida];
    });
    const csv = '﻿' + [cab].concat(linhas).map(l => l.map(q).join(';')).join('\r\n');
    baixar(new Blob([csv], { type: 'text/csv;charset=utf-8' }), nomeArquivo('csv'));
    P3.toast('CSV gerado (' + r.lista.length + ' demandas).');
  }

  P3.carregarScript = carregarScript; // também usado pelo relatório do Mapa Força
  function carregarScript(src) {
    return new Promise((ok, falha) => {
      if (document.querySelector(`script[src="${src}"]`)) return ok();
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => falha(new Error('Não foi possível carregar o gerador de PDF.'));
      document.head.appendChild(s);
    });
  }

  async function exportarPDF(r, btn) {
    const orig = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = P3.spinner() + ' Gerando…';
    try {
      if (!(window.jspdf && window.jspdf.jsPDF)) await carregarScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      await carregarScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
      gerarPDF(r);
      P3.toast('PDF gerado.');
    } catch (e) {
      P3.toast('Gerador de PDF indisponível agora. Abrindo a versão para imprimir/salvar em PDF.', 'erro');
      imprimir(r);
    }
    btn.disabled = false; btn.innerHTML = orig;
  }

  function gerarPDF(r) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const AMBAR = [217, 138, 0], ESCURO = [24, 24, 27], CINZA = [113, 113, 122];
    const agora = new Date();
    const emitido = `${P3.fmtData(P3.ymd(agora))} ${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;

    // Cabeçalho
    doc.setFillColor(...AMBAR); doc.rect(0, 0, W, 3, 'F');
    doc.setTextColor(...ESCURO); doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
    doc.text('Relatório de Demandas — P/3 do 14º BPM', 14, 15);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...CINZA);
    doc.text(doc.splitTextToSize(textoFiltros(), W - 28), 14, 21);
    doc.text(`Emitido por ${P3.state.usuario.nome || P3.state.usuario.email} em ${emitido} · ${r.secoes.map(s => s.nome + ': ' + s.n).join(' · ')} · Com ciência: ${r.comCiencia} · Não cumpridas: ${r.naoCumpridas}`, 14, 30);

    // KPIs
    const k = r.kpi, kpis = [['Total de demandas', String(k.total)], ['Concluídas', `${k.concluidas} (${k.total ? Math.round(k.concluidas / k.total * 100) : 0}%)`],
      ['Equipe/Unidade mais empregada', k.etiqueta], ['Tipo mais frequente', k.tipo], ['Dia com mais eventos', k.dia]];
    const kw = (W - 28 - 4 * 4) / 5;
    kpis.forEach(([rot, val], i) => {
      const x = 14 + i * (kw + 4);
      doc.setDrawColor(228, 228, 231); doc.setFillColor(250, 250, 250); doc.roundedRect(x, 35, kw, 18, 2, 2, 'FD');
      doc.setFontSize(7.5); doc.setTextColor(...CINZA); doc.text(rot.toUpperCase(), x + 3, 40);
      doc.setFontSize(11); doc.setTextColor(...ESCURO); doc.setFont('helvetica', 'bold');
      doc.text(doc.splitTextToSize(val, kw - 6)[0], x + 3, 48); doc.setFont('helvetica', 'normal');
    });

    const estilo = { styles: { fontSize: 8, cellPadding: 1.8, textColor: ESCURO, lineColor: [228, 228, 231], lineWidth: 0.1 },
      headStyles: { fillColor: [39, 39, 42], textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [250, 250, 250] },
      margin: { left: 14, right: 14, top: 14, bottom: 14 } };
    const titulo = (t, y) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...ESCURO); doc.text(t, 14, y); doc.setFont('helvetica', 'normal'); return y + 3; };
    const depois = () => doc.lastAutoTable.finalY + 9;

    // Tipos por mês
    let y = titulo('Tipos de evento por mês', 62);
    if (r.meses.length) {
      const blocos = [];
      for (let i = 0; i < r.meses.length; i += 12) blocos.push(r.meses.slice(i, i + 12));
      blocos.forEach(ms => {
        const idx = ms.map(m => r.meses.indexOf(m));
        doc.autoTable(Object.assign({}, estilo, {
          startY: y,
          head: [['Tipo'].concat(ms.map(rotMes)).concat(['Total'])],
          body: r.matriz.map(l => [l.nome].concat(idx.map(i => l.porMes[i])).concat([idx.reduce((s, i) => s + l.porMes[i], 0)]))
            .concat([['Total'].concat(idx.map(i => r.matriz.reduce((s, l) => s + l.porMes[i], 0))).concat([idx.reduce((s, i) => s + r.matriz.reduce((t, l) => t + l.porMes[i], 0), 0)])]),
          columnStyles: { 0: { cellWidth: 46 } },
          didParseCell: c => { if (c.section === 'body' && c.row.index === r.matriz.length) c.cell.styles.fontStyle = 'bold'; if (c.column.index > 0) c.cell.styles.halign = 'center'; }
        }));
        y = depois();
      });
    } else { doc.setFontSize(9); doc.text('Sem demandas no período.', 14, y + 4); y += 12; }

    // Etiquetas e dias da semana lado a lado
    const total = r.lista.length || 1;
    const meio = (W - 28) / 2 - 4;
    const yLado = y + 3;
    titulo('Tipo de Equipes/Unidades', y);
    doc.autoTable(Object.assign({}, estilo, { startY: yLado, margin: Object.assign({}, estilo.margin, { right: W - 14 - meio }),
      head: [['Etiqueta', 'Demandas', '%']], body: r.etiquetas.map(e => [e.nome, e.n, Math.round(e.n / total * 100) + '%']),
      columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' } } }));
    const fimA = doc.lastAutoTable.finalY, pagA = doc.internal.getCurrentPageInfo().pageNumber;
    doc.setPage(pagA);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text('Dias da semana', 14 + meio + 8, y); doc.setFont('helvetica', 'normal');
    const maxS = Math.max(...r.semana);
    doc.autoTable(Object.assign({}, estilo, { startY: yLado, margin: Object.assign({}, estilo.margin, { left: 14 + meio + 8 }),
      head: [['Dia', 'Dias com evento']], body: ORDEM_SEMANA.map(i => [SEMANA[i], r.semana[i]]),
      columnStyles: { 1: { halign: 'center' } },
      didParseCell: c => { if (c.section === 'body' && maxS && r.semana[ORDEM_SEMANA[c.row.index]] === maxS) { c.cell.styles.fillColor = [254, 243, 199]; c.cell.styles.fontStyle = 'bold'; } } }));
    y = Math.max(fimA, doc.lastAutoTable.finalY) + 9;

    // Lista detalhada
    if (y > H - 40) { doc.addPage(); y = 18; }
    titulo(`Lista detalhada (${r.lista.length})`, y);
    doc.autoTable(Object.assign({}, estilo, {
      startY: y + 3,
      head: [['Nº', 'Seção', 'SISGCOP', 'Assunto', 'Tipo', 'Início', 'Fim', 'Local', 'Equipes/Unidades', 'Situação', 'Efetivo']],
      body: linhasDetalhe(r.lista).map(x => [x.num, x.secao, x.sisgcop, x.assunto + (x.estande ? ' (estande)' : ''), x.tipo, x.ini, x.fim, x.local, x.etiquetas, x.situacao + (x.naoCumprida === 'Sim' ? ' · NÃO CUMPRIDA' : ''), x.efetivo]),
      columnStyles: { 0: { cellWidth: 17 }, 1: { cellWidth: 15 }, 2: { cellWidth: 22 }, 3: { cellWidth: 46 }, 5: { cellWidth: 23 }, 6: { cellWidth: 23 } }
    }));

    // Rodapé paginado
    const n = doc.internal.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setFontSize(7.5); doc.setTextColor(...CINZA);
      doc.text(P3.ASSINATURA, 14, H - 7);
      doc.text(`Página ${i} de ${n}`, W - 14, H - 7, { align: 'right' });
    }
    doc.save(nomeArquivo('pdf'));
  }

  /** Alternativa sem internet para o gerador: abre a versão de impressão (Salvar como PDF). */
  function imprimir(r) {
    const w = window.open('', '_blank');
    if (!w) return P3.toast('Permita pop-ups para gerar o PDF.', 'erro');
    const tab = (cab, linhas) => `<table><thead><tr>${cab.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    const k = r.kpi;
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${nomeArquivo('pdf')}</title><style>
      @page{size:A4 landscape;margin:12mm}body{font:11px system-ui,sans-serif;color:#18181b;margin:0}h1{font-size:18px;margin:0 0 4px;border-top:4px solid #D98A00;padding-top:8px}
      .f{color:#71717a;margin:0 0 10px}.k{display:flex;gap:8px;margin:10px 0}.k div{flex:1;border:1px solid #e4e4e7;border-radius:6px;padding:6px 8px}.k small{display:block;color:#71717a;font-size:9px;text-transform:uppercase}
      h2{font-size:13px;margin:14px 0 6px}table{border-collapse:collapse;width:100%;margin-bottom:6px}th{background:#27272a;color:#fff;text-align:left}th,td{padding:3px 5px;border:1px solid #e4e4e7;font-size:9.5px}
      footer{color:#71717a;font-size:9px;margin-top:12px}</style></head><body>
      <h1>Relatório de Demandas — P/3 do 14º BPM</h1><p class="f">${esc(textoFiltros())}</p>
      <div class="k"><div><small>Total</small><b>${k.total}</b></div><div><small>Concluídas</small><b>${k.concluidas}</b></div><div><small>Equipe/Unidade mais empregada</small><b>${esc(k.etiqueta)}</b></div><div><small>Tipo mais frequente</small><b>${esc(k.tipo)}</b></div><div><small>Dia com mais eventos</small><b>${esc(k.dia)}</b></div><div><small>Com ciência</small><b>${r.comCiencia}</b></div><div><small>Não cumpridas</small><b>${r.naoCumpridas}</b></div></div>
      <h2>Tipos por mês</h2>${tab(['Tipo'].concat(r.meses.map(rotMes)).concat(['Total']), r.matriz.map(l => [l.nome].concat(l.porMes).concat([l.porMes.reduce((s, v) => s + v, 0)])))}
      <h2>Etiquetas</h2>${tab(['Etiqueta', 'Demandas'], r.etiquetas.map(e => [e.nome, e.n]))}
      <h2>Dias da semana</h2>${tab(['Dia', 'Dias com evento'], ORDEM_SEMANA.map(i => [SEMANA[i], r.semana[i]]))}
      <h2>Por seção da OS</h2>${tab(['Seção', 'Demandas'], r.secoes.map(s => [s.nome, s.n]))}
      <h2>Lista detalhada (${r.lista.length})</h2>${tab(['Nº', 'Seção', 'SISGCOP', 'Assunto', 'Tipo', 'Início', 'Fim', 'Local', 'Etiquetas', 'Situação', 'Efetivo'], linhasDetalhe(r.lista).map(x => [x.num, x.secao, x.sisgcop, x.assunto, x.tipo, x.ini, x.fim, x.local, x.etiquetas, x.situacao + (x.naoCumprida === 'Sim' ? ' · NÃO CUMPRIDA' : ''), x.efetivo]))}
      <footer>${esc(P3.ASSINATURA)}</footer><script>setTimeout(function(){print()},300)<\/script></body></html>`);
    w.document.close();
  }

  /* ---------- Tela ---------- */
  function desenharResultado(el) {
    const r = ultimo = calcular(filtrar());
    const k = r.kpi;
    const kpi = (rot, val, nota, ico, dest) => `<div class="kpi${dest ? ' kpi-destaque' : ''}"><div class="kpi-topo"><span>${rot}</span>${ICON(ico, 16)}</div>
      <div class="kpi-valor${String(val).length > 8 ? ' kpi-texto' : ''}" title="${esc(val)}">${esc(val)}</div><div class="kpi-nota">${nota}</div></div>`;
    const sem = s => String(s).replace(/ \(\d+\)$/, '');
    const qtd = s => (String(s).match(/\((\d+)\)$/) || [])[1];
    $('#rel-corpo', el).innerHTML = `
      <section class="kpis kpis-5">
        ${kpi('Total', k.total, 'demandas no filtro', 'kanban', true)}
        ${kpi('Concluídas', k.concluidas, k.total ? Math.round(k.concluidas / k.total * 100) + '% do total' : '—', 'check')}
        ${kpi('Equipe/Unidade mais empregada', sem(k.etiqueta), qtd(k.etiqueta) ? qtd(k.etiqueta) + ' demandas' : 'nenhuma informada', 'etiquetas')}
        ${kpi('Tipo mais frequente', sem(k.tipo), qtd(k.tipo) ? qtd(k.tipo) + ' demandas' : '—', 'filtro')}
        ${kpi('Dia com mais eventos', sem(k.dia), qtd(k.dia) ? qtd(k.dia) + ' dias com evento' : '—', 'agenda')}
      </section>
      <div class="rel-graficos">
        <section class="painel"><header class="painel-cab"><h2>Por equipe/unidade</h2><span class="texto-3">demandas com cada tipo</span></header>
          <div class="painel-pad">${barrasHorizontais(r.etiquetas, 'Nenhuma etiqueta usada no período.')}</div></section>
        <section class="painel"><header class="painel-cab"><h2>Por tipo de evento</h2></header>
          <div class="painel-pad">${rosca(r.tipos)}</div></section>
        <section class="painel"><header class="painel-cab"><h2>Por seção da OS</h2><span class="texto-3">quem faz a OS</span></header>
          <div class="painel-pad">${barrasHorizontais(r.secoes, 'Nenhuma demanda no período.')}</div></section>
        <section class="painel"><header class="painel-cab"><h2>Ciência dos Consultores</h2><span class="texto-3">demandas no filtro</span></header>
          <div class="painel-pad rel-ciencia"><div><b>${r.comCiencia}</b><small>com ciência de ao menos um Consultor</small></div>
            <div><b${r.naoCumpridas ? ' style="color:var(--perigo)"' : ''}>${r.naoCumpridas}</b><small>marcadas como não cumpridas</small></div></div></section>
        <section class="painel"><header class="painel-cab"><h2>Por dia da semana</h2><span class="texto-3">cada dia de evento conta</span></header>
          <div class="painel-pad">${colunasSemana(r.semana)}</div></section>
      </div>
      <section class="painel"><header class="painel-cab"><h2>Tipos de evento por mês</h2><span class="texto-3">pelo início do evento</span></header>
        ${r.meses.length ? tabelaMeses(r) : `<div class="vazio">${ICON('relatorios', 18)}<span>Sem demandas no período.</span></div>`}</section>
      <section class="painel"><header class="painel-cab"><h2>Lista detalhada</h2><span class="texto-3">${r.lista.length} ${r.lista.length === 1 ? 'demanda' : 'demandas'}</span></header>
        ${r.lista.length ? `<div class="tabela-rolagem"><table class="tabela tabela-detalhe"><thead><tr><th>Nº</th><th>Assunto</th><th>Tipo</th><th>Período</th><th>Local</th><th>Equipes/Unidades</th><th>Situação</th></tr></thead>
        <tbody>${r.lista.map(d => `<tr data-abrir="${esc(d.ID)}"><td class="num">${esc(d.Numero_Sequencial)}${P3.seloSecao(d) ? ' ' + P3.seloSecao(d) : ''}${ciencia(d).naoCumpridas ? ` <span class="selo selo-vermelho" title="Não cumprida">${ICON('x', 11)}</span>` : ''}</td><td><strong>${esc(d.Assunto)}</strong>${d.Estande_Tiro ? ` <span class="selo selo-ambar" title="Estande de tiro">${ICON('alvo', 11)}</span>` : ''}</td>
          <td>${esc(d.Tipo_Evento)}</td><td class="nowrap">${esc(P3.fmtPeriodo(d.Data_Inicio, d.Data_Fim))}</td><td>${esc(d.Local || '')}</td>
          <td><div class="cartao-etqs">${P3.etiquetasDe(d).map(P3.chipEtiqueta).join('')}</div></td>
          <td class="nowrap"><span class="status-ponto" style="--c:${esc((P3.coluna(d.ID_Coluna) || {}).cor || '#999')}"></span>${esc((P3.coluna(d.ID_Coluna) || {}).nome || '')}${d.Arquivado ? ' <span class="selo">arquivada</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`
          : `<div class="vazio">${ICON('search', 18)}<span>Nenhuma demanda com esses filtros.</span></div>`}</section>`;
    $$('[data-abrir]', el).forEach(t => t.onclick = () => P3.abrirDemanda(t.dataset.abrir));
    const n = r.lista.length;
    $('#rel-csv', el).disabled = !n; $('#rel-pdf', el).disabled = !n;
  }

  function desenhar(el) {
    const atalhos = [['ano', 'Este ano'], ['mes', 'Este mês'], ['30', 'Últimos 30 dias'], ['anoPassado', 'Ano passado'], ['tudo', 'Tudo']];
    el.innerHTML = `
      <section class="painel rel-filtros">
        <div class="rel-linha">
          <label class="campo campo-compacto"><span>De</span><input type="date" id="rel-ini" value="${esc(F.ini)}"></label>
          <label class="campo campo-compacto"><span>Até</span><input type="date" id="rel-fim" value="${esc(F.fim)}"></label>
          <div class="rel-atalhos">${atalhos.map(([id, r]) => `<button class="chip-filtro" data-atalho="${id}">${r}</button>`).join('')}</div>
        </div>
        <div class="rel-linha">
          <label class="campo campo-compacto"><span>Situação</span><select id="rel-coluna"><option value="">Todas</option>${P3.state.colunas.map(c => `<option value="${esc(c.id)}"${F.coluna === c.id ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
          <label class="campo campo-compacto"><span>Seção da OS</span><select id="rel-secao"><option value="">P3 e 2ª CIA</option>${P3.secoesOS().map(s => `<option value="${esc(s)}"${F.secao === s ? ' selected' : ''}>Só ${esc(s)}</option>`).join('')}</select></label>
          <label class="campo campo-compacto"><span>Tipo</span><select id="rel-tipo"><option value="">Todos</option>${P3.state.tipos.map(t => `<option${F.tipo === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
          <label class="campo campo-compacto rel-busca"><span>Palavra-chave</span><input type="search" id="rel-palavra" value="${esc(F.palavra)}" placeholder="Assunto, local, origem, ofício…"></label>
          <label class="interruptor"><input type="checkbox" id="rel-sisgcop"${F.sisgcop ? ' checked' : ''}><span></span>Só com Nº SISGCOP</label>
          <label class="interruptor"><input type="checkbox" id="rel-nc"${F.naoCumpridas ? ' checked' : ''}><span></span>Só não cumpridas</label>
          <label class="interruptor"><input type="checkbox" id="rel-arq"${F.arquivadas ? ' checked' : ''}><span></span>Incluir arquivadas</label>
        </div>
        <div class="rel-linha rel-etqs"><span class="texto-3">Equipes/Unidades:</span>
          ${P3.state.etiquetas.map(e => `<button class="chip-check-btn${F.etiquetas.includes(e.id) ? ' ativo' : ''}" data-etq="${esc(e.id)}"><i style="background:${esc(e.cor)}"></i>${esc(e.nome)}</button>`).join('')}
          ${F.etiquetas.length ? '<button class="link" data-limpar-etq>limpar</button>' : ''}
          <span class="espaco"></span>
          <button class="btn" id="rel-csv">${ICON('download', 16)} CSV</button>
          <button class="btn btn-primario" id="rel-pdf">${ICON('pdf', 16)} PDF</button>
        </div>
      </section>
      <div id="rel-corpo"></div>`;

    const re = () => desenharResultado(el);
    $('#rel-ini', el).onchange = ev => { F.ini = ev.target.value; re(); };
    $('#rel-fim', el).onchange = ev => { F.fim = ev.target.value; re(); };
    $('#rel-coluna', el).onchange = ev => { F.coluna = ev.target.value; re(); };
    $('#rel-tipo', el).onchange = ev => { F.tipo = ev.target.value; re(); };
    $('#rel-secao', el).onchange = ev => { F.secao = ev.target.value; re(); };
    $('#rel-sisgcop', el).onchange = ev => { F.sisgcop = ev.target.checked; re(); };
    $('#rel-arq', el).onchange = ev => { F.arquivadas = ev.target.checked; re(); };
    $('#rel-nc', el).onchange = ev => { F.naoCumpridas = ev.target.checked; re(); };
    let t; $('#rel-palavra', el).oninput = ev => { clearTimeout(t); t = setTimeout(() => { F.palavra = ev.target.value; re(); }, 200); };
    $$('[data-etq]', el).forEach(b => b.onclick = () => {
      const id = b.dataset.etq;
      F.etiquetas = F.etiquetas.includes(id) ? F.etiquetas.filter(x => x !== id) : F.etiquetas.concat(id);
      desenhar(el);
    });
    const lim = $('[data-limpar-etq]', el); if (lim) lim.onclick = () => { F.etiquetas = []; desenhar(el); };
    $$('[data-atalho]', el).forEach(b => b.onclick = () => {
      const h = new Date(), y = h.getFullYear();
      const a = b.dataset.atalho;
      if (a === 'ano') { F.ini = y + '-01-01'; F.fim = y + '-12-31'; }
      if (a === 'mes') { F.ini = P3.ymd(new Date(y, h.getMonth(), 1)); F.fim = P3.ymd(new Date(y, h.getMonth() + 1, 0)); }
      if (a === '30') { F.ini = P3.ymd(new Date(y, h.getMonth(), h.getDate() - 30)); F.fim = P3.hojeYmd(); }
      if (a === 'anoPassado') { F.ini = (y - 1) + '-01-01'; F.fim = (y - 1) + '-12-31'; }
      if (a === 'tudo') {
        const ds = (P3.state.demandas || []).filter(d => d.Data_Inicio).map(d => dIni(d)).sort();
        F.ini = ds[0] || (y + '-01-01'); F.fim = (P3.state.demandas || []).map(d => dFim(d)).sort().pop() || (y + '-12-31');
      }
      desenhar(el);
    });
    $('#rel-csv', el).onclick = () => exportarCSV(ultimo);
    $('#rel-pdf', el).onclick = ev => exportarPDF(ultimo, ev.currentTarget);
    re();
  }

  P3.views.relatorios = function (el) {
    P3.definirTitulo('Relatórios', 'Estatísticas das demandas, com exportação em CSV e PDF');
    desenhar(el);
  };
})();
