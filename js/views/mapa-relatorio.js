/* Mapa Força: relatório de equipes disponíveis e empregadas em ordens de serviço, por grupo, turno e mês. [v6.7]
   Só Administrador (o banco também recusa os outros perfis). Contagem em equipes-turno, como o Mapa guarda. */
(function () {
  const { esc, $, $$ } = P3;
  const TURNOS = ['Madrugada', 'Manhã', 'Tarde', 'Noite'];
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const ATALHOS = [['mes', 'Este mês'], ['passado', 'Mês passado'], ['3', 'Últimos 3 meses'], ['4', 'Últimos 4 meses'], ['6', 'Últimos 6 meses'], ['ano', 'Este ano']];
  const MAX_DIAS = 366;
  const NOTA = 'Contagem em equipes-turno: uma equipe em serviço nos turnos da manhã e da tarde conta 2.';

  const R = { atalho: 'mes', de: '', ate: '', grupo: '', dados: null };
  const pct = (e, d) => d ? (e / d * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%' : '—';
  const num = n => Number(n).toLocaleString('pt-BR');
  const dma = k => k ? k.slice(8, 10) + '/' + k.slice(5, 7) + '/' + k.slice(0, 4) : '';
  const rotMes = m => MESES[Number(m.slice(5, 7)) - 1] + '/' + m.slice(0, 4);
  const nomeGrupo = g => g.nome + (g.ativo ? '' : ' (inativo)');

  /** [de, ate] de um atalho; "últimos N meses" = do 1º dia de N−1 meses atrás até hoje. */
  function periodo(atalho) {
    const hoje = P3.hojeYmd(), h = P3.parse(hoje), y = h.getFullYear(), m = h.getMonth();
    if (atalho === 'passado') return [P3.ymd(new Date(y, m - 1, 1)), P3.ymd(new Date(y, m, 0))];
    if (atalho === 'ano') return [P3.ymd(new Date(y, 0, 1)), hoje];
    const n = { mes: 1, 3: 3, 4: 4, 6: 6 }[atalho] || 1;
    return [P3.ymd(new Date(y, m - n + 1, 1)), hoje];
  }
  const diasEntre = (a, b) => Math.round((P3.parse(b) - P3.parse(a)) / 864e5) + 1;

  /* ---------- Tabelas (as mesmas na tela e no PDF) ---------- */
  function tabelas(d) {
    const todos = !R.grupo, gs = d.grupos;
    const linhaGrupo = (nome, x) => [nome, num(x.ordinaria), num(x.extrajornada), num(x.disponiveis), num(x.empregadas),
      num(x.disponiveis - x.empregadas)];
    /* Por turno: como as equipes lançadas do grupo se dividem entre os turnos (a linha soma 100%). [v6.7.1] */
    const linhaTurno = (nome, x) => {
      const tot = x.porTurno.reduce((s, t) => s + t.disponiveis, 0);
      const maior = Math.max(...x.porTurno.map(t => t.disponiveis));
      return [nome].concat(x.porTurno.map(t =>
        `${pct(t.disponiveis, tot)} (${num(t.disponiveis)})${maior > 0 && t.disponiveis === maior ? ' ▲ maior' : ''}`), [num(tot)]);
    };
    const escopo = todos ? d.total : gs[0] || d.total;
    return {
      grupo: { head: ['Grupo', 'Ordinária', 'Extrajornada', 'Disponíveis', 'Empregadas em OS', 'Livres'],
        body: gs.map(g => linhaGrupo(nomeGrupo(g), g)).concat(todos && gs.length > 1 ? [linhaGrupo('Total', d.total)] : []),
        total: todos && gs.length > 1 },
      turno: { head: ['Grupo'].concat(TURNOS, ['Total']),
        body: gs.map(g => linhaTurno(nomeGrupo(g), g)).concat(todos && gs.length > 1 ? [linhaTurno('Total', d.total)] : []),
        total: todos && gs.length > 1 },
      mes: { head: ['Mês', 'Disponíveis', 'Empregadas em OS'],
        body: escopo.porMes.map(m => [rotMes(m.mes), num(m.disponiveis), num(m.empregadas)]) }
    };
  }

  function avisos(d) {
    const lista = [];
    if (!d.primeiroRegistro) lista.push('O Mapa Força ainda não tem nenhum lançamento.');
    else if (d.de < d.primeiroRegistro) lista.push(`O Mapa Força tem registros a partir de ${dma(d.primeiroRegistro)}; antes disso não há dados.`);
    d.grupos.forEach(g => {
      if (g.acimaDoLancado) lista.push(`${g.nome}: ${num(g.acimaDoLancado)} ${g.acimaDoLancado === 1 ? 'turno' : 'turnos'} com mais equipes em OS do que lançadas. Confira os lançamentos desses dias.`);
      if (g.diasSemLancamento) lista.push(`${g.nome}: ${num(g.diasSemLancamento)} ${g.diasSemLancamento === 1 ? 'dia' : 'dias'} sem nenhum lançamento no período.`);
    });
    return lista;
  }

  function textoFiltros() {
    const g = R.grupo && (P3.state.gruposMapa || []).find(x => x.id === R.grupo);
    return `Período: ${dma(R.dados.de)} a ${dma(R.dados.ate)} · Grupo: ${g ? g.nome : 'Todos'}`;
  }

  /* ---------- Tela ---------- */
  function htmlTabela(t, classe) {
    return `<div class="tabela-rolagem"><table class="tabela tabela-num ${classe || ''}">
      <thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${t.body.map((l, i) => `<tr${t.total && i === t.body.length - 1 ? ' class="mr-total"' : ''}>${l.map((c, j) => {
        const s = String(c);
        return `<td>${j > 0 && s.endsWith(' ▲ maior') ? `<span class="mr-maior">${esc(s.replace(' ▲ maior', ''))} <b title="Turno com mais equipes" aria-label="turno com mais equipes">▲</b></span>` : esc(s)}</td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  function htmlResultado(d) {
    const t = d.total;
    if (!t.disponiveis && !t.empregadas) {
      return `<div class="vazio">${ICON('usuarios', 20)}<span>Nenhum lançamento no período escolhido.</span></div>` +
        avisos(d).map(a => `<p class="nota-icone texto-2">${ICON('alerta', 14)}<span>${esc(a)}</span></p>`).join('');
    }
    const escopo = R.grupo ? d.grupos[0] || t : t;
    const tb = tabelas(d);
    const kpi = (rot, val, nota, dest) => `<div class="kpi${dest ? ' kpi-destaque' : ''}"><div class="kpi-topo"><span>${rot}</span></div>
      <div class="kpi-valor">${esc(val)}</div><div class="kpi-nota">${nota}</div></div>`;
    const av = avisos(d);
    return `<section class="kpis kpis-3 mr-kpis">
        ${kpi('Disponíveis', num(escopo.disponiveis), 'equipes-turno lançadas')}
        ${kpi('Empregadas em OS', num(escopo.empregadas), 'equipes-turno em ordens de serviço')}
        ${kpi('% empregada', pct(escopo.empregadas, escopo.disponiveis), 'das disponíveis', true)}
      </section>
      <h3 class="mf-sub">Por grupo</h3>${htmlTabela(tb.grupo)}
      <h3 class="mf-sub">Por turno <span class="texto-3">divisão das equipes lançadas entre os turnos · ▲ turno com mais equipes</span></h3>${htmlTabela(tb.turno, 'mr-turnos')}
      <h3 class="mf-sub">Por mês${R.grupo ? '' : ' <span class="texto-3">todos os grupos</span>'}</h3>${htmlTabela(tb.mes)}
      ${av.length ? `<div class="aviso aviso-alerta mr-avisos">${ICON('alerta', 16)}<ul>${av.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
      <p class="texto-3 mr-nota">${esc(NOTA)}</p>`;
  }

  P3.mapaRelatorio = function () {
    if (!P3.ehAdmin()) return;
    if (!R.de) [R.de, R.ate] = periodo(R.atalho);
    const grupos = P3.state.gruposMapa || [];
    let carregando = false;
    const camada = P3.abrirCamada({
      classe: 'modal-grande mr-modal', titulo: 'Relatório do Mapa Força',
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">Relatório do Mapa Força</h2>
          <span class="num-previsto">Equipes disponíveis e empregadas em ordens de serviço</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar" aria-label="Fechar">${ICON('x', 20)}</button></header>
        <div class="modal-corpo">
          <form id="mr-form" class="mr-filtros">
            <div class="rel-atalhos" role="group" aria-label="Período">${ATALHOS.map(([id, rot]) =>
              `<button type="button" class="chip-filtro${R.atalho === id ? ' ativo' : ''}" data-atalho="${id}" aria-pressed="${R.atalho === id}">${rot}</button>`).join('')}</div>
            <div class="mr-linha">
              <label class="campo campo-compacto"><span>De</span><input type="date" name="de" value="${R.de}" required></label>
              <label class="campo campo-compacto"><span>Até</span><input type="date" name="ate" value="${R.ate}" required></label>
              <label class="campo campo-compacto"><span>Grupo</span><select name="grupo"><option value="">Todos</option>${grupos.map(g =>
                `<option value="${esc(g.id)}"${R.grupo === g.id ? ' selected' : ''}>${esc(nomeGrupo(g))}</option>`).join('')}</select></label>
              <button class="btn btn-primario" type="submit" id="mr-gerar">Gerar</button>
            </div>
          </form>
          <div id="mr-erro"></div>
          <div id="mr-corpo" aria-live="polite">${R.dados ? htmlResultado(R.dados) : '<p class="texto-3">Escolha o período e toque em Gerar.</p>'}</div>
        </div>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Fechar</button>
          <button type="button" class="btn btn-primario" id="mr-pdf"${R.dados ? '' : ' disabled'}>${ICON('pdf', 16)} PDF</button></footer>`
    });
    const raiz = camada.el, form = $('#mr-form', raiz);
    const erro = m => { $('#mr-erro', raiz).innerHTML = m ? `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(m)}</span></div>` : ''; };

    $$('[data-atalho]', raiz).forEach(b => b.onclick = () => {
      R.atalho = b.dataset.atalho;
      [R.de, R.ate] = periodo(R.atalho);
      form.elements.de.value = R.de; form.elements.ate.value = R.ate;
      $$('[data-atalho]', raiz).forEach(x => { x.classList.toggle('ativo', x === b); x.setAttribute('aria-pressed', x === b); });
    });
    [form.elements.de, form.elements.ate].forEach(i => i.onchange = () => {
      R.atalho = '';
      $$('[data-atalho]', raiz).forEach(x => { x.classList.remove('ativo'); x.setAttribute('aria-pressed', 'false'); });
    });

    form.onsubmit = async ev => {
      ev.preventDefault();
      if (carregando) return;
      const de = form.elements.de.value, ate = form.elements.ate.value;
      if (!de || !ate || ate < de) return erro('Escolha um período válido: a data final não pode ser antes da inicial.');
      if (diasEntre(de, ate) > MAX_DIAS) return erro('Escolha no máximo 366 dias (um ano).');
      erro('');
      R.de = de; R.ate = ate; R.grupo = form.elements.grupo.value;
      carregando = true;
      const btn = $('#mr-gerar', raiz);
      btn.disabled = true;
      $('#mr-corpo', raiz).innerHTML = '<div class="skeleton" style="height:220px"></div>';
      try {
        R.dados = await P3_API.call('mapa.relatorio', { de, ate, grupo: R.grupo });
        $('#mr-corpo', raiz).innerHTML = htmlResultado(R.dados);
        $('#mr-pdf', raiz).disabled = false;
      } catch (e) {
        $('#mr-corpo', raiz).innerHTML = '';
        erro(e.message || 'Não foi possível gerar o relatório. Confira a conexão e tente de novo.');
      }
      carregando = false;
      btn.disabled = false;
    };
    $('#mr-pdf', raiz).onclick = ev => exportarPDF(ev.currentTarget);
  };

  /* ---------- PDF ---------- */
  const nomeArquivo = () => `relatorio-mapa-forca-${R.dados.de}-a-${R.dados.ate}.pdf`;
  function emitido() {
    const a = new Date();
    return `Emitido em ${P3.fmtData(P3.ymd(a))} ${String(a.getHours()).padStart(2, '0')}:${String(a.getMinutes()).padStart(2, '0')} por ${P3.state.usuario.nome || P3.state.usuario.email}`;
  }

  async function exportarPDF(btn) {
    if (!R.dados) return;
    const orig = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = P3.spinner() + ' Gerando…';
    try {
      if (!(window.jspdf && window.jspdf.jsPDF)) await P3.carregarScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      await P3.carregarScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
      gerarPDF(R.dados);
      P3.toast('PDF gerado.');
    } catch (e) {
      P3.toast('Gerador de PDF indisponível agora. Abrindo a versão para imprimir/salvar em PDF.', 'erro');
      imprimir(R.dados);
    }
    btn.disabled = false; btn.innerHTML = orig;
  }

  function gerarPDF(d) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const AMBAR = [217, 138, 0], ESCURO = [24, 24, 27], CINZA = [113, 113, 122];
    const tb = tabelas(d), escopo = R.grupo ? d.grupos[0] || d.total : d.total;

    doc.setFillColor(...AMBAR); doc.rect(0, 0, W, 3, 'F');
    doc.setTextColor(...ESCURO); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
    doc.text('Relatório do Mapa Força · 14º BPM', 14, 15);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...CINZA);
    doc.text(textoFiltros(), 14, 21);
    doc.text(emitido(), 14, 26);

    const kpis = [['Disponíveis', num(escopo.disponiveis)], ['Empregadas em OS', num(escopo.empregadas)], ['% empregada', pct(escopo.empregadas, escopo.disponiveis)]];
    const kw = (W - 28 - 2 * 4) / 3;
    kpis.forEach(([rot, val], i) => {
      const x = 14 + i * (kw + 4);
      doc.setDrawColor(228, 228, 231); doc.setFillColor(250, 250, 250); doc.roundedRect(x, 31, kw, 17, 2, 2, 'FD');
      doc.setFontSize(7.5); doc.setTextColor(...CINZA); doc.text(rot.toUpperCase(), x + 3, 36);
      doc.setFontSize(13); doc.setTextColor(...ESCURO); doc.setFont('helvetica', 'bold'); doc.text(val, x + 3, 44); doc.setFont('helvetica', 'normal');
    });

    const estilo = { styles: { fontSize: 8.5, cellPadding: 1.8, textColor: ESCURO, lineColor: [228, 228, 231], lineWidth: 0.1 },
      headStyles: { fillColor: [39, 39, 42], textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [250, 250, 250] },
      margin: { left: 14, right: 14, top: 14, bottom: 16 } };
    let y = 57;
    const secao = (titulo, t) => {
      if (y > H - 40) { doc.addPage(); y = 18; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...ESCURO); doc.text(titulo, 14, y); doc.setFont('helvetica', 'normal');
      doc.autoTable(Object.assign({}, estilo, { startY: y + 3, head: [t.head], body: t.body,
        didParseCell: c => {
          if (c.column.index > 0) c.cell.styles.halign = 'center';
          if (c.section !== 'body') return;
          if (t.total && c.row.index === t.body.length - 1) c.cell.styles.fontStyle = 'bold';
          const s = String(c.cell.raw);
          if (s.endsWith(' ▲ maior')) { // a fonte do PDF não tem o ▲: o destaque fica no fundo e no "(maior)"
            c.cell.text = [s.replace(' ▲ maior', ' (maior)')];
            c.cell.styles.fillColor = [254, 243, 199]; c.cell.styles.fontStyle = 'bold';
          }
        } }));
      y = doc.lastAutoTable.finalY + 9;
    };
    secao('Por grupo', tb.grupo);
    secao('Por turno — divisão das equipes lançadas entre os turnos', tb.turno);
    secao('Por mês' + (R.grupo ? '' : ' (todos os grupos)'), tb.mes);

    const linhas = avisos(d).map(a => '• ' + a).concat(['', NOTA]);
    doc.setFontSize(8.5); doc.setTextColor(...CINZA);
    linhas.forEach(l => {
      doc.splitTextToSize(l, W - 28).forEach(p => { if (y > H - 20) { doc.addPage(); y = 18; } doc.text(p, 14, y); y += 4.5; });
    });

    const n = doc.internal.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(...CINZA);
      doc.text(P3.ASSINATURA, 14, H - 7);
      doc.text(`Página ${i} de ${n}`, W - 14, H - 7, { align: 'right' });
    }
    doc.save(nomeArquivo());
  }

  /** Sem o gerador (sem internet para o cdnjs): versão de impressão, que o navegador salva em PDF. */
  function imprimir(d) {
    const w = window.open('', '_blank');
    if (!w) return P3.toast('Permita pop-ups para gerar o PDF.', 'erro');
    const tb = tabelas(d), escopo = R.grupo ? d.grupos[0] || d.total : d.total;
    const tab = t => `<table><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.body.map(l => `<tr>${l.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${nomeArquivo()}</title><style>
      @page{size:A4;margin:12mm}body{font:11px system-ui,sans-serif;color:#18181b;margin:0}h1{font-size:18px;margin:0 0 4px;border-top:4px solid #D98A00;padding-top:8px}
      .f{color:#71717a;margin:0 0 2px}.k{display:flex;gap:8px;margin:10px 0}.k div{flex:1;border:1px solid #e4e4e7;border-radius:6px;padding:6px 8px}.k small{display:block;color:#71717a;font-size:9px;text-transform:uppercase}
      h2{font-size:13px;margin:14px 0 6px}table{border-collapse:collapse;width:100%;margin-bottom:6px}th{background:#27272a;color:#fff;text-align:left}th,td{padding:3px 5px;border:1px solid #e4e4e7;font-size:9.5px}
      ul,p.n{color:#52525b;font-size:9.5px}footer{color:#71717a;font-size:9px;margin-top:12px}</style></head><body>
      <h1>Relatório do Mapa Força · 14º BPM</h1><p class="f">${esc(textoFiltros())}</p><p class="f">${esc(emitido())}</p>
      <div class="k"><div><small>Disponíveis</small><b>${num(escopo.disponiveis)}</b></div><div><small>Empregadas em OS</small><b>${num(escopo.empregadas)}</b></div><div><small>% empregada</small><b>${pct(escopo.empregadas, escopo.disponiveis)}</b></div></div>
      <h2>Por grupo</h2>${tab(tb.grupo)}<h2>Por turno — divisão das equipes lançadas entre os turnos</h2>${tab(tb.turno)}<h2>Por mês</h2>${tab(tb.mes)}
      <ul>${avisos(d).map(a => `<li>${esc(a)}</li>`).join('')}</ul><p class="n">${esc(NOTA)}</p>
      <footer>${esc(P3.ASSINATURA)}</footer><script>setTimeout(function(){print()},300)<\/script></body></html>`);
    w.document.close();
  }
})();
