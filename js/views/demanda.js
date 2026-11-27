/* Detalhes (painel lateral) e formulário (cadastro/edição) de demandas. */
(function () {
  const { esc, $, $$ } = P3;

  function acharDemanda(id) { return (P3.state.demandas || []).find(d => d.ID === id); }

  function campo(rotulo, valor, ico) {
    if (!valor) return '';
    return `<div class="det-campo">${ico ? ICON(ico, 15) : ''}<div><span>${rotulo}</span><strong>${valor}</strong></div></div>`;
  }

  /* ---------- Anexos ---------- */
  function contarAnexos(d, n) {
    P3.state.anexos = P3.state.anexos || {};
    P3.state.anexos[d.ID] = n;
    const c = document.querySelector(`.cartao[data-id="${CSS.escape(d.ID)}"] .cartao-clipe`);
    if (c) { c.hidden = !n; c.lastChild.textContent = n; }
  }

  function desenharAnexos(raiz, d, lista) {
    const gestor = P3.ehGestor();
    const box = $('#det-anexos .anexos-lista', raiz);
    if (!box) return;
    $('#det-anexos-n', raiz).textContent = lista.length ? lista.length : '';
    box.innerHTML = lista.length ? lista.map(a => `
      <div class="anexo" data-id="${esc(a.id)}">
        ${P3.iconeArq(a.mime, a.nome)}
        <button class="anexo-nome" data-abrir-anexo title="Abrir em nova guia"><strong>${esc(a.nome)}</strong><span class="texto-3">${P3.tamanhoArq(a.tamanho)}${gestor ? ' · ' + esc(P3.fmtData(a.criadoEm)) : ''}</span></button>
        ${gestor ? `<button class="anexo-vis${a.visivel ? ' ligado' : ''}" data-vis title="${a.visivel ? 'Visível para Consultores (clique para ocultar)' : 'Oculto para Consultores (clique para exibir)'}">${ICON(a.visivel ? 'olho' : 'olhoOff', 15)}<span>${a.visivel ? 'Consultor vê' : 'Só P/3'}</span></button>
        <button class="btn-icone" data-excluir-anexo title="Excluir anexo">${ICON('lixo', 16)}</button>` : `<button class="btn-icone" data-abrir-anexo title="Abrir">${ICON('externo', 16)}</button>`}
      </div>`).join('') : `<p class="texto-3 anexos-vazio">Nenhum anexo.${gestor ? ' Novos anexos ficam ocultos para Consultores até você liberar (ícone do olho).' : ''}</p>`;

    $$('.anexo', box).forEach(el => {
      const a = lista.find(x => x.id === el.dataset.id);
      $$('[data-abrir-anexo]', el).forEach(b => b.onclick = () => P3.abrirArquivo('anexo', a.id, a.nome));
      if (!gestor) return;
      $('[data-vis]', el).onclick = async ev => {
        ev.currentTarget.disabled = true;
        try {
          const nova = await P3_API.call('anexo.alterar', { id: a.id, visivel: !a.visivel });
          P3.toast(!a.visivel ? 'Anexo liberado para Consultores.' : 'Anexo oculto para Consultores.');
          desenharAnexos(raiz, d, nova);
        } catch (e) { P3.falha(e); desenharAnexos(raiz, d, lista); }
      };
      $('[data-excluir-anexo]', el).onclick = async () => {
        if (!await P3.confirmar('Excluir anexo?', `"${a.nome}" será removido da demanda e enviado para a lixeira do Drive.`, 'Excluir', true)) return;
        try {
          const nova = await P3_API.call('anexo.excluir', { id: a.id });
          P3.toast('Anexo excluído.');
          contarAnexos(d, nova.length);
          desenharAnexos(raiz, d, nova);
        } catch (e) { P3.falha(e); }
      };
    });
  }

  async function carregarAnexos(raiz, d) {
    let lista = [];
    try { lista = await P3_API.call('anexos.listar', { idDemanda: d.ID }); }
    catch (e) { P3.falha(e); }
    desenharAnexos(raiz, d, lista);
    const area = $('#det-soltar', raiz);
    if (area) P3.ligarSoltar(area, files => enviarAnexos(d, files.map(f => ({ file: f, visivel: false })), raiz));
  }

  /** Envia arquivos um a um. itens = [{file, visivel}]. Atualiza o painel se aberto. */
  async function enviarAnexos(d, itens, raiz) {
    const area = raiz && $('#det-soltar', raiz);
    let ok = 0, ultima = null;
    for (let i = 0; i < itens.length; i++) {
      if (area) { area.classList.add('enviando'); $('b', area).textContent = `Enviando ${i + 1} de ${itens.length}…`; }
      try {
        const dados = await P3.lerArquivo(itens[i].file);
        ultima = await P3_API.call('anexo.enviar', Object.assign(dados, { idDemanda: d.ID, visivel: itens[i].visivel }));
        ok++;
      } catch (e) { P3.falha(e); }
    }
    if (area) { area.classList.remove('enviando'); $('b', area).textContent = 'Adicionar anexos'; }
    if (ultima) {
      contarAnexos(d, ultima.length);
      if (raiz) desenharAnexos(raiz, d, ultima);
    }
    if (ok) P3.toast(ok === 1 ? '1 anexo enviado.' : `${ok} anexos enviados.`);
    return ok;
  }

  /* ---------- Painel de detalhes ---------- */
  P3.abrirDemanda = function (id) {
    const d = acharDemanda(id);
    if (!d) return P3.toast('Demanda não encontrada.', 'erro');
    const gestor = P3.ehGestor();
    const col = P3.coluna(d.ID_Coluna) || {};
    const etqs = P3.etiquetasDe(d);

    const html = `
      <header class="painel-topo">
        <div class="painel-topo-linha">
          <span class="num num-grande">${esc(d.Numero_Sequencial)}</span>
          ${d.Arquivado ? '<span class="selo">Arquivada</span>' : ''}
          <span class="espaco"></span>
          <button class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button>
        </div>
        <h2>${esc(d.Assunto)}</h2>
        <div class="painel-topo-linha">
          ${gestor ? `<label class="status-select"><i style="background:${esc(col.cor)}"></i>
            <select id="det-coluna">${P3.state.colunas.map(c => `<option value="${esc(c.id)}"${c.id === d.ID_Coluna ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>`
            : `<span class="status-select"><i style="background:${esc(col.cor)}"></i>${esc(col.nome || '')}</span>`}
          <span class="texto-3">${esc(d.Tipo_Evento)}</span>
        </div>
      </header>

      <div class="painel-rolagem">
        <section class="det-secao">
          <h3>Evento</h3>
          ${campo('Período', esc(P3.fmtDataHora(d.Data_Inicio)) + ' → ' + esc(P3.fmtDataHora(d.Data_Fim)), 'relogio')}
          ${campo('Local', esc(d.Local), 'local')}
          ${campo('Efetivo solicitado', esc(d.Efetivo_Solicitado), 'usuarios')}
          ${d.Estande_Tiro ? campo('Estande de tiro', 'Reservado para esta instrução', 'alvo') : ''}
          ${etqs.length ? `<div class="det-campo">${ICON('etiquetas', 15)}<div><span>Etiquetas</span><div class="cartao-etqs">${etqs.map(P3.chipEtiqueta).join('')}</div></div></div>` : ''}
        </section>

        ${gestor ? `
        <section class="det-secao">
          <h3>Documento</h3>
          ${campo('Origem / solicitante', esc(d.Origem), 'predio')}
          ${campo('Nº do ofício', esc(d.Num_Oficio), 'documentos')}
          ${campo('E-protocolo', esc(d.E_Protocolo), 'numeracao')}
          ${campo('Data do documento', d.Data_Oficio ? esc(P3.fmtData(d.Data_Oficio)) : '', 'agenda')}
          ${campo('Recebido em', esc(P3.fmtData(d.Data_Recebimento)), 'caixa')}
        </section>
        <section class="det-secao">
          <h3>Gestão P/3</h3>
          ${campo('Responsável', esc(d.Responsavel), 'usuario')}
          ${campo('Prazo interno', d.Prazo ? esc(P3.fmtData(d.Prazo)) : '', 'bandeira')}
          ${!d.Responsavel && !d.Prazo ? '<p class="texto-3">Sem responsável ou prazo definidos.</p>' : ''}
        </section>` : ''}

        ${d.Descricao ? `<section class="det-secao"><h3>Descrição</h3><p class="det-texto">${esc(d.Descricao)}</p></section>` : ''}

        ${gestor || (P3.state.anexos || {})[d.ID] ? `<section class="det-secao" id="det-anexos">
          <h3>Anexos <span class="texto-3" id="det-anexos-n"></span></h3>
          <div class="anexos-lista"><div class="skeleton" style="height:44px"></div></div>
          ${gestor ? P3.areaSoltar('det-soltar', 'Adicionar anexos', true) : ''}
        </section>` : ''}

        ${gestor ? `<p class="det-rodape texto-3">Criada por ${esc(d.Criado_Por)} em ${esc(P3.fmtDataHora(d.Criado_Em))}${d.Atualizado_Em ? `<br>Última alteração por ${esc(d.Atualizado_Por)} em ${esc(P3.fmtDataHora(d.Atualizado_Em))}` : ''}</p>` : ''}
      </div>

      ${gestor ? `<footer class="painel-acoes">
        <button class="btn" id="det-arquivar">${ICON('arquivo', 16)} ${d.Arquivado ? 'Restaurar' : 'Arquivar'}</button>
        <button class="btn btn-primario" id="det-editar">${ICON('lapis', 16)} Editar</button>
      </footer>` : ''}`;

    const camada = P3.abrirCamada({ tipo: 'painel', classe: 'painel-lateral', titulo: d.Assunto, html });
    if ($('#det-anexos', camada.el)) carregarAnexos(camada.el, d);

    if (!gestor) return;
    $('#det-editar', camada.el).onclick = () => { camada.fechar(); P3.formDemanda(d); };
    $('#det-arquivar', camada.el).onclick = async ev => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      try {
        const salvo = await P3_API.call('demanda.arquivar', { id: d.ID, arquivar: !d.Arquivado });
        Object.assign(d, salvo);
        P3.toast(d.Arquivado ? `${d.Numero_Sequencial} arquivada.` : `${d.Numero_Sequencial} restaurada.`);
        camada.fechar();
        P3.renderRota();
      } catch (e) { btn.disabled = false; P3.falha(e); }
    };
    $('#det-coluna', camada.el).onchange = async ev => {
      const sel = ev.target, anterior = d.ID_Coluna;
      sel.disabled = true;
      try {
        const salvo = await P3_API.call('demanda.mover', { id: d.ID, colunaId: sel.value });
        Object.assign(d, salvo);
        const c = P3.coluna(d.ID_Coluna);
        $('.status-select i', camada.el).style.background = c.cor;
        P3.toast(`Movida para ${c.nome}.`);
        P3.renderRota();
      } catch (e) { sel.value = anterior; P3.falha(e); }
      sel.disabled = false;
    };
  };

  /* ---------- Formulário ---------- */
  P3.novaDemanda = function () { P3.formDemanda(null); };

  function conflitosEstande(id, ini, fim) {
    if (!ini || !fim) return [];
    const a = ini.slice(0, 10), b = fim.slice(0, 10);
    return (P3.state.demandas || []).filter(x => x.ID !== id && x.Estande_Tiro && !x.Arquivado && !x.Excluido &&
      String(x.Data_Inicio).slice(0, 10) <= b && a <= String(x.Data_Fim).slice(0, 10));
  }

  P3.formDemanda = function (d) {
    const novo = !d;
    d = d || { Data_Recebimento: P3.hojeYmd(), ID_Coluna: P3.state.colunas[0].id, Modalidades: '' };
    const selecionadas = String(d.Modalidades || '').split(',').filter(Boolean);
    const f = (n) => esc(d[n] || '');

    const html = `
      <header class="modal-cab">
        <div><h2 class="modal-titulo">${novo ? 'Nova demanda' : 'Editar demanda'}</h2>
        <span class="num-previsto" id="fm-numero"></span></div>
        <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button>
      </header>
      <form class="modal-corpo form" id="fm" novalidate>
        <fieldset>
          <legend>Documento</legend>
          <div class="grade-campos">
            <label class="campo"><span>Data de recebimento *</span><input type="date" name="Data_Recebimento" value="${f('Data_Recebimento')}" required></label>
            <label class="campo"><span>Nº do ofício *</span><input name="Num_Oficio" value="${f('Num_Oficio')}" required autofocus placeholder="Ex.: Of. 123/2026"></label>
            <label class="campo"><span>E-protocolo</span><input name="E_Protocolo" value="${f('E_Protocolo')}" placeholder="Opcional"></label>
            <label class="campo"><span>Data do documento</span><input type="date" name="Data_Oficio" value="${f('Data_Oficio')}"></label>
            <label class="campo campo-largo"><span>Origem / solicitante *</span><input name="Origem" value="${f('Origem')}" required placeholder="Ex.: Prefeitura Municipal"></label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Evento</legend>
          <div class="grade-campos">
            <label class="campo campo-largo"><span>Assunto / nome do evento *</span><input name="Assunto" value="${f('Assunto')}" required></label>
            <label class="campo"><span>Tipo de evento *</span><select name="Tipo_Evento" required>
              <option value="">Selecione…</option>${P3.state.tipos.map(t => `<option${d.Tipo_Evento === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
            <label class="campo"><span>Efetivo solicitado</span><input name="Efetivo_Solicitado" value="${f('Efetivo_Solicitado')}" placeholder="Ex.: 12 policiais"></label>
            <label class="campo"><span>Início *</span><input type="datetime-local" name="Data_Inicio" value="${f('Data_Inicio')}" required></label>
            <label class="campo"><span>Fim *</span><input type="datetime-local" name="Data_Fim" value="${f('Data_Fim')}" required></label>
            <label class="campo campo-largo"><span>Local</span><input name="Local" value="${f('Local')}"></label>
          </div>
          <div class="campo"><span>Etiquetas (modalidades)</span>
            <div class="chips-escolha">${P3.state.etiquetas.filter(e => e.ativa !== false || selecionadas.includes(e.id)).map(e => `
              <label class="chip-check"><input type="checkbox" name="etq" value="${esc(e.id)}"${selecionadas.includes(e.id) ? ' checked' : ''}><i style="background:${esc(e.cor)}"></i>${esc(e.nome)}</label>`).join('')}</div>
          </div>
          <div id="fm-estande" hidden>
            <label class="interruptor"><input type="checkbox" name="Estande_Tiro"${d.Estande_Tiro ? ' checked' : ''}><span></span>Usará o estande de tiro</label>
            <div id="fm-conflito"></div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Gestão P/3</legend>
          <div class="grade-campos">
            <label class="campo"><span>Situação</span><select name="ID_Coluna">${P3.state.colunas.map(c => `<option value="${esc(c.id)}"${c.id === d.ID_Coluna ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
            <label class="campo"><span>Responsável</span><input name="Responsavel" value="${f('Responsavel')}" list="fm-resp" placeholder="Selecione ou digite"></label>
            <datalist id="fm-resp">${(P3.state.responsaveis || []).map(r => `<option value="${esc(r)}">`).join('')}</datalist>
            <label class="campo"><span>Prazo interno</span><input type="date" name="Prazo" value="${f('Prazo')}"></label>
          </div>
          <label class="campo"><span>Descrição / informações complementares</span><textarea name="Descricao" rows="4">${f('Descricao')}</textarea></label>
        </fieldset>
        <fieldset>
          <legend>Anexos</legend>
          ${novo ? '' : '<p class="texto-3 fm-anexos-nota">Os anexos já enviados ficam nos detalhes da demanda. Aqui você pode acrescentar novos.</p>'}
          <div class="fila-anexos" id="fm-fila"></div>
          ${P3.areaSoltar('fm-soltar', 'Selecionar arquivos', true)}
        </fieldset>
        <div id="fm-erro"></div>
      </form>
      <footer class="modal-rodape">
        <button type="button" class="btn" data-fechar>Cancelar</button>
        <button type="submit" form="fm" class="btn btn-primario" id="fm-salvar">${ICON('check', 16)} ${novo ? 'Cadastrar demanda' : 'Salvar alterações'}</button>
      </footer>`;

    let sujo = false;
    const fila = [];
    let salvando = false;
    const camada = P3.abrirCamada({
      classe: 'modal-grande', titulo: novo ? 'Nova demanda' : 'Editar demanda', html,
      antesDeFechar: () => salvando ? false : (!sujo || confirm('Descartar as alterações?'))
    });
    const form = $('#fm', camada.el);
    const desenharFila = () => {
      const box = $('#fm-fila', camada.el);
      box.innerHTML = fila.map((it, i) => `<div class="anexo">${P3.iconeArq(it.file.type, it.file.name)}
        <span class="anexo-nome"><strong>${esc(it.file.name)}</strong><span class="texto-3">${P3.tamanhoArq(it.file.size)}</span></span>
        <label class="chip-check" title="Desmarcado: só a P/3 vê"><input type="checkbox" data-i="${i}"${it.visivel ? ' checked' : ''}>Exibir p/ Consultores</label>
        <button type="button" class="btn-icone" data-tirar="${i}" title="Remover">${ICON('x', 16)}</button></div>`).join('');
      $$('[data-i]', box).forEach(c => c.onchange = () => { fila[c.dataset.i].visivel = c.checked; });
      $$('[data-tirar]', box).forEach(b => b.onclick = () => { fila.splice(Number(b.dataset.tirar), 1); desenharFila(); });
    };
    P3.ligarSoltar($('#fm-soltar', camada.el), async files => {
      for (const file of files) {
        try { await P3.lerArquivo(file); fila.push({ file, visivel: false }); sujo = true; }
        catch (e) { P3.falha(e); }
      }
      desenharFila();
    });
    const val = n => form.elements[n].value;

    function atualizarNumero() {
      const ano = (val('Data_Recebimento') || '').slice(0, 4);
      const alvo = $('#fm-numero', camada.el);
      if (!/^\d{4}$/.test(ano)) { alvo.textContent = ''; return; }
      if (!novo && String(d.Ano) === ano) { alvo.innerHTML = `Nº <b>${esc(d.Numero_Sequencial)}</b>`; return; }
      const seq = (P3.state.proximos || {})[ano] || 1;
      const prev = String(seq).padStart(3, '0') + '/' + ano;
      alvo.innerHTML = novo ? `Previsto: <b>${prev}</b>` : `Nº ${esc(d.Numero_Sequencial)} passará para <b>${prev}</b>`;
    }

    function atualizarEstande() {
      const inst = val('Tipo_Evento') === 'Instrução';
      $('#fm-estande', camada.el).hidden = !inst;
      const box = $('#fm-conflito', camada.el);
      if (!inst || !form.elements.Estande_Tiro.checked) { box.innerHTML = ''; return; }
      const cs = conflitosEstande(d.ID, val('Data_Inicio'), val('Data_Fim'));
      box.innerHTML = cs.length ? `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<div>
        <strong>Estande já reservado nessas datas</strong>
        <ul>${cs.map(c => `<li>${esc(c.Numero_Sequencial)} — ${esc(c.Assunto)} (${esc(P3.fmtPeriodo(c.Data_Inicio, c.Data_Fim))})</li>`).join('')}</ul>
        <label class="check"><input type="checkbox" id="fm-ciente"> Estou ciente do conflito e quero salvar mesmo assim</label></div></div>` : '';
    }

    form.addEventListener('input', () => { sujo = true; });
    form.addEventListener('change', ev => {
      sujo = true;
      const n = ev.target.name;
      if (n === 'Data_Recebimento') atualizarNumero();
      if (['Tipo_Evento', 'Estande_Tiro', 'Data_Inicio', 'Data_Fim'].includes(n)) atualizarEstande();
      if (n === 'Data_Inicio' && !val('Data_Fim') && val('Data_Inicio')) {
        const ini = P3.parse(val('Data_Inicio'));
        ini.setHours(ini.getHours() + 4);
        form.elements.Data_Fim.value = P3.ymd(ini) + 'T' + String(ini.getHours()).padStart(2, '0') + ':' + String(ini.getMinutes()).padStart(2, '0');
      }
    });
    atualizarNumero();
    atualizarEstande();

    form.onsubmit = async ev => {
      ev.preventDefault();
      const erro = $('#fm-erro', camada.el);
      erro.innerHTML = '';
      $$('.invalido', form).forEach(x => x.classList.remove('invalido'));

      const faltando = $$('[required]', form).filter(i => !i.value.trim());
      faltando.forEach(i => i.closest('.campo').classList.add('invalido'));
      let msg = faltando.length ? 'Preencha os campos obrigatórios destacados.' : '';
      if (!msg && val('Data_Fim') < val('Data_Inicio')) {
        msg = 'O fim do evento não pode ser antes do início.';
        form.elements.Data_Fim.closest('.campo').classList.add('invalido');
      }
      const ciente = $('#fm-ciente', camada.el);
      if (!msg && ciente && !ciente.checked) msg = 'Confirme que está ciente do conflito no estande de tiro.';
      if (msg) {
        erro.innerHTML = `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(msg)}</span></div>`;
        const primeiro = $('.invalido input, .invalido select', form) || erro;
        primeiro.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }

      const dados = {};
      ['Data_Recebimento', 'Num_Oficio', 'E_Protocolo', 'Data_Oficio', 'Origem', 'Assunto', 'Tipo_Evento',
        'Efetivo_Solicitado', 'Data_Inicio', 'Data_Fim', 'Local', 'ID_Coluna', 'Responsavel', 'Prazo', 'Descricao']
        .forEach(n => { dados[n] = val(n).trim(); });
      dados.Modalidades = $$('input[name=etq]:checked', form).map(i => i.value).join(',');
      dados.Estande_Tiro = dados.Tipo_Evento === 'Instrução' && form.elements.Estande_Tiro.checked;
      if (!novo) dados.ID = d.ID;

      const btn = $('#fm-salvar', camada.el);
      btn.disabled = true;
      btn.innerHTML = P3.spinner() + ' Salvando…';
      salvando = true;
      try {
        const salvo = await P3_API.call('demanda.salvar', dados);
        if (novo) {
          P3.state.demandas.push(salvo);
          P3.state.proximos = P3.state.proximos || {};
          P3.state.proximos[salvo.Ano] = Math.max(P3.state.proximos[salvo.Ano] || 1, Number(salvo.Seq) + 1);
        } else Object.assign(acharDemanda(d.ID), salvo);
        if (fila.length) {
          btn.innerHTML = P3.spinner() + ' Enviando anexos…';
          const alvo = novo ? salvo : acharDemanda(d.ID);
          const enviados = await enviarAnexos(alvo, fila.slice(), null);
          if (enviados < fila.length) P3.toast('Alguns anexos não foram enviados. Tente de novo nos detalhes da demanda.', 'erro');
        }
        salvando = false; sujo = false;
        camada.fechar();
        P3.toast(novo ? `Demanda ${salvo.Numero_Sequencial} cadastrada.` : `Demanda ${salvo.Numero_Sequencial} atualizada.`);
        P3.renderRota();
      } catch (e) {
        salvando = false;
        btn.disabled = false;
        btn.innerHTML = ICON('check', 16) + (novo ? ' Cadastrar demanda' : ' Salvar alterações');
        erro.innerHTML = `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(e.message)}</span></div>`;
      }
    };
  };
})();
