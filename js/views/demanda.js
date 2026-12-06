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
    const box = $('#det-anexos .anexos-lista, #fm-anexos .anexos-lista', raiz);
    if (!box) return;
    raiz._anexos = lista;
    const n = $('#det-anexos-n, #fm-anexos-n', raiz);
    if (n) n.textContent = lista.length ? lista.length : '';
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
        if (!await P3.confirmar('Excluir anexo?', `"${a.nome}" será removido da demanda e ${P3_API.supabase ? 'apagado' : 'enviado para a lixeira do Drive'}.`, 'Excluir', true)) return;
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
    if (area) P3.ligarSoltar(area, async files => {
      const salvos = raiz._anexos || [], novos = [];
      for (const f of files) {
        if (salvos.some(x => x.nome === f.name) &&
          !await P3.confirmar('Arquivo já anexado', `Esta demanda já tem um anexo chamado "${f.name}". Anexar outra cópia?`, 'Anexar mesmo assim')) continue;
        novos.push(f);
      }
      if (novos.length) enviarAnexos(d, novos.map(f => ({ file: f, visivel: false })), raiz);
    });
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


  /* ---------- Links clicáveis ---------- */
  P3.linkificar = function (txt) {
    return esc(txt).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/gi, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  };

  /* ---------- Reuniões prévias (somente P/3) ---------- */
  function reunioesDe(id) {
    return (P3.state.reunioes || []).filter(r => r.idDemanda === id).sort((a, b) => a.dataHora.localeCompare(b.dataHora));
  }

  function desenharReunioes(raiz, d) {
    const box = $('#det-reunioes .reunioes-lista', raiz);
    if (!box) return;
    const lista = reunioesDe(d.ID);
    const agora = P3.hojeYmd() + 'T' + new Date().toTimeString().slice(0, 5);
    $('#det-reunioes-n', raiz).textContent = lista.length || '';
    box.innerHTML = lista.length ? lista.map(r => `
      <div class="reuniao${r.dataHora < agora ? ' passada' : ''}" data-id="${esc(r.id)}">
        <div class="reuniao-data"><b>${esc(P3.fmtDataCurta(r.dataHora))}</b><span>${esc(P3.fmtHora(r.dataHora))}</span></div>
        <div class="reuniao-corpo">
          <strong>${esc(r.titulo)}</strong>
          <span class="reuniao-local">${ICON(r.formato === 'Online' ? 'link' : 'local', 13)}
            ${r.local ? (r.formato === 'Online' ? P3.linkificar(r.local) : esc(r.local)) : `<em class="texto-3">${r.formato === 'Online' ? 'Link não informado' : 'Local não informado'}</em>`}</span>
          ${r.descricao ? `<p class="reuniao-pauta">${P3.linkificar(r.descricao)}</p>` : ''}
        </div>
        <span class="selo ${r.formato === 'Online' ? 'selo-indigo' : ''}">${esc(r.formato)}</span>
        <button class="btn-icone" data-editar-reu title="Editar">${ICON('lapis', 15)}</button>
        <button class="btn-icone" data-excluir-reu title="Excluir">${ICON('lixo', 15)}</button>
      </div>`).join('') : '<p class="texto-3 anexos-vazio">Nenhuma reunião prévia agendada.</p>';
    $$('.reuniao', box).forEach(el => {
      const r = lista.find(x => x.id === el.dataset.id);
      $('[data-editar-reu]', el).onclick = () => P3.formReuniao(d, r, () => desenharReunioes(raiz, d));
      $('[data-excluir-reu]', el).onclick = async () => {
        if (!await P3.confirmar('Excluir reunião?', `"${r.titulo}" será removida da demanda e do Google Agenda.`, 'Excluir', true)) return;
        try {
          P3.state.reunioes = await P3_API.call('reuniao.excluir', { id: r.id });
          P3.toast('Reunião excluída.');
          desenharReunioes(raiz, d);
        } catch (e) { P3.falha(e); }
      };
    });
  }

  function camposReuniao(r, prefixo) {
    r = r || {};
    const online = r.formato === 'Online';
    return `<div class="grade-campos">
        <label class="campo campo-largo"><span>Título da reunião *</span><input name="${prefixo}titulo" maxlength="200" value="${esc(r.titulo || '')}" placeholder="Ex.: Alinhamento com a organização do evento"></label>
        <label class="campo"><span>Data e hora *</span><input type="datetime-local" name="${prefixo}dataHora" value="${esc(r.dataHora || '')}"></label>
        <div class="campo"><span>Formato</span><div class="segmentado" data-formato>
          <button type="button" data-f="Presencial" class="${online ? '' : 'ativo'}">${ICON('local', 14)} Presencial</button>
          <button type="button" data-f="Online" class="${online ? 'ativo' : ''}">${ICON('link', 14)} Online</button></div></div>
        <label class="campo campo-largo"><span data-rotulo-local>${online ? 'Link da reunião (Meet, Teams, Zoom…)' : 'Local'}</span><input name="${prefixo}local" maxlength="500" value="${esc(r.local || '')}" placeholder="${online ? 'https://meet.google.com/…' : 'Ex.: Sala de reuniões do BPM'}"></label>
      </div>
      <label class="campo"><span>Pauta / descrição</span><textarea name="${prefixo}descricao" rows="3" maxlength="3000">${esc(r.descricao || '')}</textarea></label>`;
  }

  function ligarFormato(raiz, prefixo) {
    let formato = $('[data-formato] .ativo', raiz).dataset.f;
    $$('[data-formato] [data-f]', raiz).forEach(b => b.onclick = () => {
      formato = b.dataset.f;
      $$('[data-formato] [data-f]', raiz).forEach(x => x.classList.toggle('ativo', x === b));
      const on = formato === 'Online';
      $('[data-rotulo-local]', raiz).textContent = on ? 'Link da reunião (Meet, Teams, Zoom…)' : 'Local';
      raiz.querySelector(`[name="${prefixo}local"]`).placeholder = on ? 'https://meet.google.com/…' : 'Ex.: Sala de reuniões do BPM';
    });
    return () => formato;
  }

  function lerReuniao(raiz, prefixo, formato) {
    const v = n => raiz.querySelector(`[name="${prefixo}${n}"]`).value.trim();
    const r = { titulo: v('titulo'), dataHora: v('dataHora'), formato, local: v('local'), descricao: v('descricao') };
    if (!r.titulo) return { erro: 'Informe o título da reunião.' };
    if (!r.dataHora) return { erro: 'Informe a data e a hora da reunião.' };
    if (r.formato === 'Online' && r.local && !/^https?:\/\//i.test(r.local)) return { erro: 'O link da reunião online deve começar com https://' };
    return r;
  }

  /** Modal para agendar/editar reunião prévia. */
  P3.formReuniao = function (d, r, depois) {
    let salvando = false;
    const c = P3.abrirCamada({
      classe: 'modal-medio', titulo: r ? 'Editar reunião' : 'Agendar reunião prévia',
      antesDeFechar: () => !salvando,
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">${r ? 'Editar reunião' : 'Agendar reunião prévia'}</h2>
          <span class="num-previsto">${esc(d.Numero_Sequencial)} · ${esc(d.Assunto)}</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <form class="modal-corpo form" id="reu-form" novalidate>
          ${camposReuniao(r, 'r_')}
          <p class="texto-3 nota-icone">${ICON('admin', 14)} Visível somente para a P/3 — Consultores não veem reuniões.</p>
          <div id="reu-erro"></div>
        </form>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button>
          <button type="submit" form="reu-form" class="btn btn-primario" id="reu-ok">${ICON('check', 16)} ${r ? 'Salvar' : 'Agendar'}</button></footer>`
    });
    const raiz = c.el, form = $('#reu-form', raiz);
    const formato = ligarFormato(raiz, 'r_');
    form.onsubmit = async ev => {
      ev.preventDefault();
      const dados = lerReuniao(raiz, 'r_', formato());
      const erro = $('#reu-erro', raiz);
      if (dados.erro) { erro.innerHTML = `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(dados.erro)}</span></div>`; return; }
      const btn = $('#reu-ok', raiz);
      salvando = true; btn.disabled = true; btn.innerHTML = P3.spinner() + ' Salvando…';
      try {
        P3.state.reunioes = await P3_API.call('reuniao.salvar', Object.assign(dados, { id: r ? r.id : undefined, idDemanda: d.ID }));
        salvando = false; c.fechar();
        P3.toast(r ? 'Reunião atualizada.' : 'Reunião agendada.');
        if (depois) depois();
      } catch (e) {
        salvando = false; btn.disabled = false; btn.innerHTML = ICON('check', 16) + (r ? ' Salvar' : ' Agendar');
        erro.innerHTML = `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(e.message)}</span></div>`;
      }
    };
  };

  /* ---------- Ciência do Consultor (v6.6) ---------- */
  /** Consultor: botões "Estou ciente" e "Não foi possível cumprir" (ou o que já marcou, com Desfazer).
      Gestores: quem deu ciência e quando. A lista vem de comentarios.listar e das próprias ações. */
  function desenharCiencia(raiz, d, lista) {
    const box = $('#det-ciencia .ciencia-corpo', raiz);
    if (!box) return;
    const quando = c => esc(P3.fmtDataHora(c.dataHora));
    if (P3.ehGestor()) {
      box.innerHTML = lista.length ? `<ul class="ciencia-lista">${lista.map(c => `<li class="${c.tipo === 'ciente' ? 'ok' : 'nao'}">${ICON(c.tipo === 'ciente' ? 'check' : 'x', 15)}
        <span><strong>${esc(c.nome)}</strong>${c.secao ? ' – ' + esc(c.secao) : ''}<small>${c.tipo === 'ciente' ? 'Ciente' : 'Não foi possível cumprir (justificativa nos comentários)'} · ${quando(c)}</small></span></li>`).join('')}</ul>`
        : '<p class="texto-3">Nenhum Consultor registrou ciência.</p>';
      return;
    }
    const meu = t => lista.find(c => c.meu && c.tipo === t);
    const ci = meu('ciente'), nc = meu('nao_cumprida');
    box.innerHTML = (ci ? `<div class="ciencia-feita ok">${ICON('check', 16)}<span>Você deu ciência em ${quando(ci)}</span><button class="link" data-desfazer="ciente">Desfazer</button></div>`
        : `<button class="btn btn-bloco" data-ciente>${ICON('check', 16)} Estou ciente das missões desta demanda</button>`) +
      (nc ? `<div class="ciencia-feita nao">${ICON('x', 16)}<span>Você marcou como não cumprida em ${quando(nc)}</span><button class="link" data-desfazer="nao_cumprida">Desfazer</button></div>`
        : `<button class="btn btn-bloco" data-nao>${ICON('alerta', 16)} Não foi possível cumprir</button>`);
    const aplicar = r => {
      desenharCiencia(raiz, d, r.ciencias);
      desenharComentarios(raiz, d, r.comentarios);
      contarComentarios(d, r.comentarios.length);
      P3.state.ciencias = P3.state.ciencias || {};
      const eu = r.ciencias.filter(c => c.meu).map(c => c.tipo).sort();
      if (eu.length) P3.state.ciencias[d.ID] = { eu }; else delete P3.state.ciencias[d.ID];
      P3.renderRota();
    };
    const ciente = $('[data-ciente]', box);
    if (ciente) ciente.onclick = async () => {
      ciente.disabled = true;
      try { aplicar(await P3_API.call('ciencia.registrar', { idDemanda: d.ID, tipo: 'ciente' })); P3.toast('Ciência registrada.'); }
      catch (e) { ciente.disabled = false; P3.falha(e); }
    };
    const nao = $('[data-nao]', box);
    if (nao) nao.onclick = () => formNaoCumprida(d, aplicar);
    $$('[data-desfazer]', box).forEach(b => b.onclick = async () => {
      const t = b.dataset.desfazer;
      const sim = await P3.confirmar(t === 'ciente' ? 'Desfazer a ciência?' : 'Desfazer "não foi possível cumprir"?',
        t === 'ciente' ? 'A P/3 deixará de ver a sua ciência nesta demanda.' : 'A marcação e o comentário com a justificativa serão apagados.',
        'Desfazer', t !== 'ciente');
      if (!sim) return;
      b.disabled = true;
      try { aplicar(await P3_API.call('ciencia.desfazer', { idDemanda: d.ID, tipo: t })); P3.toast('Marcação desfeita.'); }
      catch (e) { b.disabled = false; P3.falha(e); }
    });
  }

  function formNaoCumprida(d, depois) {
    let salvando = false;
    const c = P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Não foi possível cumprir', antesDeFechar: () => !salvando,
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">Não foi possível cumprir</h2>
          <span class="num-previsto">${esc(d.Numero_Sequencial)} · ${esc(d.Assunto)}</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <form class="modal-corpo form" id="nc-form" novalidate>
          <label class="campo"><span>Justificativa *</span><textarea name="justificativa" rows="4" maxlength="3000" required
            placeholder="Explique por que a missão não pôde ser cumprida."></textarea></label>
          <p class="texto-3 nota-icone">${ICON('comentario', 14)} O texto vira um comentário desta demanda, visível para todos que veem a demanda.</p>
          <div id="nc-erro"></div>
        </form>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button>
          <button type="submit" form="nc-form" class="btn btn-perigo" id="nc-ok">${ICON('check', 16)} Registrar</button></footer>`
    });
    const form = $('#nc-form', c.el), ta = form.elements.justificativa;
    setTimeout(() => ta.focus(), 50);
    form.onsubmit = async ev => {
      ev.preventDefault();
      const erro = $('#nc-erro', c.el);
      if (!ta.value.trim()) { erro.innerHTML = `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>Escreva a justificativa.</span></div>`; ta.focus(); return; }
      const btn = $('#nc-ok', c.el);
      salvando = true; btn.disabled = true; btn.innerHTML = P3.spinner() + ' Registrando…';
      try {
        const r = await P3_API.call('ciencia.registrar', { idDemanda: d.ID, tipo: 'nao_cumprida', justificativa: ta.value });
        salvando = false; c.fechar();
        P3.toast('Registrado: não foi possível cumprir.');
        depois(r);
      } catch (e) {
        salvando = false; btn.disabled = false; btn.innerHTML = ICON('check', 16) + ' Registrar';
        erro.innerHTML = `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(e.message)}</span></div>`;
      }
    };
  }

  /* ---------- Comentários e histórico ---------- */
  function contarComentarios(d, n) {
    P3.state.comentarios = P3.state.comentarios || {};
    P3.state.comentarios[d.ID] = n;
    const c = document.querySelector(`.cartao[data-id="${CSS.escape(d.ID)}"] .cartao-com`);
    if (c) { c.hidden = !n; c.lastChild.textContent = n; }
  }

  function desenharComentarios(raiz, d, lista) {
    const box = $('#det-comentarios .comentarios-lista', raiz);
    if (!box) return;
    $('#det-comentarios-n', raiz).textContent = lista.length || '';
    box.innerHTML = lista.length ? lista.map(c => `
      <div class="comentario${c.meu ? ' meu' : ''}" data-id="${esc(c.id)}">
        ${P3.avatar({ nome: c.autor }, 28)}
        <div class="comentario-corpo">
          <div class="comentario-cab"><strong>${esc(c.autor)}</strong>
            <span class="texto-3">${esc(P3.fmtDataHora(c.dataHora))}${c.editadoEm ? ` · <em title="Editado em ${esc(P3.fmtDataHora(c.editadoEm))}">(editado)</em>` : ''}</span>
            ${c.podeAlterar ? `<span class="comentario-acoes"><button class="btn-icone" data-editar-com title="Editar">${ICON('lapis', 14)}</button><button class="btn-icone" data-excluir-com title="Excluir">${ICON('lixo', 14)}</button></span>` : ''}</div>
          <div class="comentario-texto">${P3.linkificar(c.texto)}</div>
        </div>
      </div>`).join('') : '<p class="texto-3 anexos-vazio">Nenhum comentário ainda.</p>';

    $$('.comentario', box).forEach(el => {
      const c = lista.find(x => x.id === el.dataset.id);
      const ed = $('[data-editar-com]', el), ex = $('[data-excluir-com]', el);
      if (ed) ed.onclick = () => {
        const alvo = $('.comentario-texto', el);
        alvo.innerHTML = `<textarea rows="3" maxlength="3000">${esc(c.texto)}</textarea>
          <div class="comentario-edicao"><button class="btn btn-pequeno" data-cancelar>Cancelar</button><button class="btn btn-pequeno btn-primario" data-salvar>Salvar</button></div>`;
        const ta = $('textarea', alvo); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
        $('[data-cancelar]', alvo).onclick = () => desenharComentarios(raiz, d, lista);
        $('[data-salvar]', alvo).onclick = async ev => {
          const btn = ev.currentTarget;
          if (!ta.value.trim()) return P3.toast('O comentário não pode ficar vazio.', 'erro');
          btn.disabled = true;
          try {
            const nova = await P3_API.call('comentario.salvar', { id: c.id, texto: ta.value });
            P3.toast('Comentário editado.');
            desenharComentarios(raiz, d, nova);
            recarregarHistorico(raiz, d);
          } catch (e) { btn.disabled = false; P3.falha(e); }
        };
      };
      if (ex) ex.onclick = async () => {
        if (!await P3.confirmar('Excluir comentário?', 'O comentário será removido. A exclusão fica registrada no histórico da demanda.', 'Excluir', true)) return;
        try {
          const nova = await P3_API.call('comentario.excluir', { id: c.id });
          P3.toast('Comentário excluído.');
          contarComentarios(d, nova.length);
          desenharComentarios(raiz, d, nova);
          recarregarHistorico(raiz, d);
        } catch (e) { P3.falha(e); }
      };
    });
  }

  function desenharHistorico(raiz, hist) {
    const box = $('#det-historico .historico-lista', raiz);
    if (!box) return;
    $('#det-historico-n', raiz).textContent = hist.length || '';
    box.innerHTML = hist.length ? hist.map(h => `
      <li><span class="hist-ponto"></span><div>
        <div><strong>${esc(h.acao)}</strong> <span class="texto-3">· ${esc(h.usuario)}</span></div>
        ${h.resumo ? `<div class="hist-resumo">${esc(h.resumo)}</div>` : ''}
        <div class="texto-3 hist-data">${esc(P3.fmtDataHora(h.dataHora))}</div></div></li>`).join('')
      : '<li class="texto-3">Sem registros.</li>';
  }

  async function recarregarHistorico(raiz, d) {
    if (!P3.ehGestor() || !$('#det-historico', raiz)) return;
    try { const r = await P3_API.call('comentarios.listar', { idDemanda: d.ID }); desenharHistorico(raiz, r.historico || []); }
    catch (e) { /* silencioso */ }
  }

  async function carregarComentarios(raiz, d) {
    try {
      const r = await P3_API.call('comentarios.listar', { idDemanda: d.ID });
      desenharComentarios(raiz, d, r.comentarios);
      desenharCiencia(raiz, d, r.ciencias || []);
      if (r.historico) desenharHistorico(raiz, r.historico);
    } catch (e) {
      const box = $('#det-comentarios .comentarios-lista', raiz);
      if (box) box.innerHTML = `<p class="texto-3">Não foi possível carregar os comentários.</p>`;
      const ci = $('#det-ciencia .ciencia-corpo', raiz);
      if (ci) ci.innerHTML = `<p class="texto-3">Não foi possível carregar a ciência.</p>`;
    }
    const form = $('#det-novo-com', raiz);
    if (!form) return;
    const ta = $('textarea', form), btn = $('button', form);
    ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; btn.disabled = !ta.value.trim(); };
    ta.onkeydown = ev => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) form.requestSubmit(); };
    form.onsubmit = async ev => {
      ev.preventDefault();
      if (!ta.value.trim()) return;
      btn.disabled = true; ta.disabled = true;
      try {
        const nova = await P3_API.call('comentario.salvar', { idDemanda: d.ID, texto: ta.value });
        ta.value = ''; ta.style.height = '';
        contarComentarios(d, nova.length);
        desenharComentarios(raiz, d, nova);
        recarregarHistorico(raiz, d);
        const ult = $('#det-comentarios .comentario:last-child', raiz);
        if (ult) ult.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } catch (e) { P3.falha(e); btn.disabled = false; }
      ta.disabled = false;
    };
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
          ${P3.seloSecao(d)}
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
        ${d.Num_SISGCOP ? `<div class="det-sisgcop"><div><span>Nº SISGCOP</span><strong>${esc(d.Num_SISGCOP)}</strong></div>
          <button type="button" class="btn btn-pequeno" id="det-copiar-sisgcop">Copiar</button></div>` : ''}
        <section class="det-secao">
          <h3>Evento</h3>
          ${campo('Período', esc(P3.fmtDataHora(d.Data_Inicio)) + ' → ' + esc(P3.fmtDataHora(d.Data_Fim)), 'relogio')}
          ${P3.datasExtras(d).length ? `<div class="det-campo">${ICON('agenda', 15)}<div><span>Dias não corridos (${P3.datasExtras(d).length})</span>
            <ul class="det-datas">${P3.datasExtras(d).map(x => `<li><b>${esc(P3.diaCurto(P3.parse(x.i)))}</b> ${esc(P3.fmtHora(x.i))}–${esc(P3.fmtHora(x.f))}${x.f.slice(0, 10) !== x.i.slice(0, 10) ? ' <span class="texto-3">(termina ' + esc(P3.fmtDataCurta(x.f)) + ')</span>' : ''}</li>`).join('')}</ul></div></div>` : ''}
          ${campo('Local', esc(d.Local), 'local')}
          ${campo('Efetivo solicitado', esc(d.Efetivo_Solicitado), 'usuarios')}
          ${d.Estande_Tiro ? campo('Estande de tiro', 'Reservado para esta instrução', 'alvo') : ''}
          ${etqs.length ? `<div class="det-campo">${ICON('etiquetas', 15)}<div><span>Tipo de Equipes/Unidades</span><div class="cartao-etqs">${etqs.map(e => { const n = Number(P3.equipesMapa(d)[e.id]) || 0; return n > 1 ? P3.chipEtiqueta(e).replace(/<\/span>$/, ` <b class="chip-qtd" title="${n} equipes no Mapa Força">×${n}</b></span>`) : P3.chipEtiqueta(e); }).join('')}</div></div></div>` : ''}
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

        ${gestor ? `<section class="det-secao" id="det-reunioes">
          <h3>Reuniões prévias <span class="texto-3" id="det-reunioes-n"></span>
            <button class="btn btn-pequeno det-h3-acao" id="det-nova-reu">${ICON('plus', 14)} Agendar</button></h3>
          <div class="reunioes-lista"></div>
        </section>` : ''}

        <section class="det-secao" id="det-ciencia">
          <h3>${gestor ? 'Ciência dos Consultores' : 'Ciência'}</h3>
          <div class="ciencia-corpo"><div class="skeleton" style="height:40px"></div></div>
        </section>

        <section class="det-secao" id="det-comentarios">
          <h3>Comentários <span class="texto-3" id="det-comentarios-n"></span></h3>
          <div class="comentarios-lista"><div class="skeleton" style="height:44px"></div></div>
          <form class="comentario-novo" id="det-novo-com">
            <textarea rows="1" maxlength="3000" placeholder="Escreva um comentário…"></textarea>
            <button type="submit" class="btn-icone btn-enviar" title="Enviar (Ctrl+Enter)" disabled>${ICON('enviar', 17)}</button>
          </form>
        </section>

        ${gestor ? `<details class="det-secao det-historico" id="det-historico">
          <summary><h3>${ICON('historico', 15)} Histórico da demanda <span class="texto-3" id="det-historico-n"></span></h3></summary>
          <ul class="historico-lista"><li class="texto-3">Carregando…</li></ul>
        </details>` : ''}

        ${gestor ? `<p class="det-rodape texto-3">Criada por ${esc(d.Criado_Por)} em ${esc(P3.fmtDataHora(d.Criado_Em))}${d.Atualizado_Em ? `<br>Última alteração por ${esc(d.Atualizado_Por)} em ${esc(P3.fmtDataHora(d.Atualizado_Em))}` : ''}</p>` : ''}
      </div>

      ${gestor ? `<footer class="painel-acoes">
        <button class="btn" id="det-arquivar">${ICON('arquivo', 16)} ${d.Arquivado ? 'Restaurar' : 'Arquivar'}</button>
        <button class="btn btn-primario" id="det-editar">${ICON('lapis', 16)} Editar</button>
      </footer>` : ''}`;

    const camada = P3.abrirCamada({ tipo: 'painel', classe: 'painel-lateral', titulo: d.Assunto, html });
    if ($('#det-anexos', camada.el)) carregarAnexos(camada.el, d);
    carregarComentarios(camada.el, d);
    const copiar = $('#det-copiar-sisgcop', camada.el);
    if (copiar) copiar.onclick = async () => {
      try { await navigator.clipboard.writeText(d.Num_SISGCOP); P3.toast('Nº SISGCOP copiado.'); }
      catch (e) { P3.toast('Não foi possível copiar. Selecione o número e copie.', 'erro'); }
    };

    if (!gestor) return;
    desenharReunioes(camada.el, d);
    $('#det-nova-reu', camada.el).onclick = () => P3.formReuniao(d, null, () => desenharReunioes(camada.el, d));
    if (P3.abrirEm === 'reunioes') { const r = $('#det-reunioes', camada.el); setTimeout(() => r.scrollIntoView({ block: 'start' }), 60); }
    P3.abrirEm = null;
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

  /** Outras reservas do estande que caem em algum dos dias informados (inclusive dias não corridos). */
  function conflitosEstande(id, periodos) {
    const p = periodos.filter(o => o.i && o.f);
    if (!p.length) return [];
    return (P3.state.demandas || []).filter(x => x.ID !== id && x.Estande_Tiro && !x.Arquivado && !x.Excluido &&
      P3.ocorrencias(x).some(o => p.some(q => o.i.slice(0, 10) <= q.f.slice(0, 10) && q.i.slice(0, 10) <= o.f.slice(0, 10))));
  }

  /* ---------- Dias não corridos no formulário [v6.5.3] ---------- */
  const hm = s => String(s || '').slice(11, 16);
  function linhaExtra(x, n) {
    return `<div class="fm-extra" data-n="${n}">
      <label class="campo"><span>Data</span><input type="date" data-x="data" value="${esc(x.data || '')}"></label>
      <label class="campo"><span>Início</span><input type="time" data-x="hi" value="${esc(x.hi || '')}"></label>
      <label class="campo"><span>Fim</span><input type="time" data-x="hf" value="${esc(x.hf || '')}"></label>
      <button type="button" class="btn-icone" data-tirar-extra title="Remover este dia">${ICON('x', 16)}</button>
      <small class="texto-3 fm-extra-nota"${x.hf && x.hi && x.hf <= x.hi ? '' : ' hidden'}>termina no dia seguinte</small>
    </div>`;
  }
  /** Converte as linhas do formulário em [{i, f}] (fim antes do início = termina no dia seguinte). */
  /** Equipes por etiqueta no Mapa Força ({"etq_2": 2}); texto vazio ou inválido → {}. [v6.6 etapa 6] */
  P3.equipesMapa = d => {
    try { const o = JSON.parse((d && d.Equipes_Mapa) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
  };
  /** Etiqueta conta no Mapa Força? (só com os grupos no bootstrap, isto é, fora da demonstração) */
  const contaNoMapa = e => !!(P3.state.gruposMapa && e && e.grupoMapa && P3.state.gruposMapa.some(g => g.id === e.grupoMapa && g.ativo));

  function lerExtras(box) {
    return $$('.fm-extra', box).map(l => {
      const data = $('[data-x=data]', l).value, hi = $('[data-x=hi]', l).value, hf = $('[data-x=hf]', l).value;
      if (!data && !hi && !hf) return null;
      if (!data || !hi || !hf) return { erro: true };
      let fimDia = data;
      if (hf <= hi) { const t = P3.parse(data); t.setDate(t.getDate() + 1); fimDia = P3.ymd(t); }
      return { i: data + 'T' + hi, f: fimDia + 'T' + hf };
    }).filter(Boolean);
  }

  P3.formDemanda = function (d) {
    const novo = !d;
    d = d || { Data_Recebimento: P3.hojeYmd(), ID_Coluna: P3.state.colunas[0].id, Modalidades: '',
      Secao_OS: (P3.state.usuario || {}).secao === '2ª CIA' ? '2ª CIA' : 'P3' };
    const selecionadas = String(d.Modalidades || '').split(',').filter(Boolean);
    const f = (n) => esc(d[n] || '');

    const html = `
      <header class="modal-cab">
        <div><h2 class="modal-titulo">${novo ? 'Nova demanda' : 'Editar demanda'}</h2>
        <span class="num-previsto" id="fm-numero"></span>
        <label class="fm-secao">OS da <select name="Secao_OS" form="fm" class="select-compacto">${P3.secoesOS().map(s => `<option${P3.secaoOS(d) === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></label></div>
        <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button>
      </header>
      <form class="modal-corpo form" id="fm" novalidate>
        <fieldset>
          <legend>Documento</legend>
          <div class="grade-campos">
            <label class="campo"><span>Data de recebimento *</span><input type="date" name="Data_Recebimento" value="${f('Data_Recebimento')}" required></label>
            <label class="campo"><span>Nº do ofício</span><input name="Num_Oficio" value="${f('Num_Oficio')}" autofocus placeholder="Opcional — ex.: Of. 123/2026"></label>
            <label class="campo"><span>Nº SISGCOP</span><input name="Num_SISGCOP" value="${f('Num_SISGCOP')}" maxlength="300" placeholder="Opcional"></label>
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
          <div class="fm-extras">
            <div class="fm-extras-cab"><strong>Dias não corridos</strong><span class="texto-3">Use quando o mesmo evento acontece em datas espalhadas (ex.: operação de trânsito em 07, 11 e 15/12). Cada dia pode ter o próprio horário.</span></div>
            <div id="fm-extras-lista">${P3.datasExtras(d).map((x, n) => linhaExtra({ data: x.i.slice(0, 10), hi: hm(x.i), hf: hm(x.f) }, n)).join('')}</div>
            <button type="button" class="btn btn-pequeno" id="fm-extra-add">${ICON('plus', 15)} Acrescentar dia não corrido</button>
          </div>
          <div class="campo"><span>Tipo de Equipes/Unidades</span>
            <div class="chips-escolha">${P3.state.etiquetas.filter(e => e.ativa !== false || selecionadas.includes(e.id)).map(e => `
              <label class="chip-check"><input type="checkbox" name="etq" value="${esc(e.id)}"${selecionadas.includes(e.id) ? ' checked' : ''}><i style="background:${esc(e.cor)}"></i>${esc(e.nome)}</label>`).join('')}</div>
            <div class="fm-mapa-eq" id="fm-mapa-eq" hidden></div>
          </div>
          <div id="fm-mapa" aria-live="polite"></div>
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
        <fieldset class="fm-reuniao">
          <legend>Reunião prévia <span class="texto-3">(opcional · só a P/3 vê)</span></legend>
          <label class="interruptor"><input type="checkbox" id="fm-tem-reu"><span></span>${novo ? 'Agendar uma reunião prévia para esta demanda' : 'Agendar mais uma reunião prévia'}</label>
          <div id="fm-reu" hidden>${camposReuniao(null, 'reu_')}</div>
        </fieldset>
        <fieldset>
          <legend>Anexos</legend>
          ${novo ? '' : `<div id="fm-anexos" class="fm-anexos-salvos"><p class="fm-sub">Já anexados <span class="texto-3" id="fm-anexos-n"></span></p>
            <div class="anexos-lista"><div class="skeleton" style="height:44px"></div></div></div>
            <p class="fm-sub">Adicionar novos</p>`}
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
    if (!novo) {
      P3_API.call('anexos.listar', { idDemanda: d.ID })
        .then(lista => { contarAnexos(d, lista.length); desenharAnexos(camada.el, d, lista); })
        .catch(e => { const b = $('#fm-anexos .anexos-lista', camada.el); if (b) b.innerHTML = `<p class="texto-3 anexos-vazio">Não foi possível carregar os anexos: ${esc(e.message)}</p>`; });
    }
    P3.ligarSoltar($('#fm-soltar', camada.el), async files => {
      const salvos = camada.el._anexos || [];
      for (const file of files) {
        if (salvos.some(x => x.nome === file.name) &&
          !await P3.confirmar('Arquivo já anexado', `Esta demanda já tem um anexo chamado "${file.name}". Anexar outra cópia?`, 'Anexar mesmo assim')) continue;
        if (fila.some(it => it.file.name === file.name && it.file.size === file.size)) continue;
        try { await P3.lerArquivo(file); fila.push({ file, visivel: false }); sujo = true; }
        catch (e) { P3.falha(e); }
      }
      desenharFila();
    });
    const val = n => form.elements[n].value;
    const boxExtras = $('#fm-extras-lista', camada.el);
    const ligarExtras = () => {
      $$('[data-tirar-extra]', boxExtras).forEach(b => b.onclick = () => { b.closest('.fm-extra').remove(); sujo = true; atualizarEstande(); conferirMapa(); });
      $$('.fm-extra', boxExtras).forEach(l => l.oninput = () => {
        const hi = $('[data-x=hi]', l).value, hf = $('[data-x=hf]', l).value;
        $('.fm-extra-nota', l).hidden = !(hi && hf && hf <= hi);
      });
    };
    $('#fm-extra-add', camada.el).onclick = () => {
      const n = $$('.fm-extra', boxExtras).length;
      boxExtras.insertAdjacentHTML('beforeend', linhaExtra({ hi: hm(val('Data_Inicio')), hf: hm(val('Data_Fim')) }, n));
      ligarExtras();
      const novoCampo = $$('.fm-extra', boxExtras).pop();
      $('[data-x=data]', novoCampo).focus();
      sujo = true;
    };
    ligarExtras();
    const formatoReu = ligarFormato($('#fm-reu', camada.el), 'reu_');
    $('#fm-tem-reu', camada.el).onchange = ev => {
      $('#fm-reu', camada.el).hidden = !ev.target.checked;
      if (ev.target.checked && !form.elements.reu_titulo.value) form.elements.reu_titulo.value = 'Reunião prévia — ' + (val('Assunto') || 'demanda');
    };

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
      const cs = conflitosEstande(d.ID, [{ i: val('Data_Inicio'), f: val('Data_Fim') }].concat(lerExtras(boxExtras).filter(x => !x.erro)));
      box.innerHTML = cs.length ? `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<div>
        <strong>Estande já reservado nessas datas</strong>
        <ul>${cs.map(c => `<li>${esc(c.Numero_Sequencial)} — ${esc(c.Assunto)} (${esc(P3.fmtPeriodo(c.Data_Inicio, c.Data_Fim))})</li>`).join('')}</ul>
        <label class="check"><input type="checkbox" id="fm-ciente"> Estou ciente do conflito e quero salvar mesmo assim</label></div></div>` : '';
    }

    /* ---------- Mapa Força [v6.6 etapa 6]: equipes por etiqueta e conferência dos turnos ---------- */
    const eqVals = Object.assign({}, P3.equipesMapa(d));
    const etqMarcadas = () => $$('input[name=etq]:checked', form).map(i => i.value);
    const etqConta = () => etqMarcadas().map(id => P3.state.etiquetas.find(e => e.id === id)).filter(contaNoMapa);
    function desenharEquipes() {
      const box = $('#fm-mapa-eq', camada.el), lista = etqConta();
      $$('[data-eq]', box).forEach(i => { eqVals[i.dataset.eq] = i.value; });
      box.hidden = !lista.length;
      box.innerHTML = lista.length ? `<span class="texto-3">Equipes no Mapa Força</span>${lista.map(e => `<label class="fm-eq"><i style="background:${esc(e.cor)}"></i>${esc(e.nome)}
        <input type="number" min="1" max="99" inputmode="numeric" data-eq="${esc(e.id)}" value="${esc(String(eqVals[e.id] || 1))}" aria-label="Equipes de ${esc(e.nome)}"></label>`).join('')}` : '';
    }
    const lerEquipes = () => {
      const o = {};
      $$('#fm-mapa-eq [data-eq]', camada.el).forEach(i => { o[i.dataset.eq] = Number(i.value); });
      return o;
    };
    let mapaTimer = null, mapaSeq = 0, mapaPromessa = null;
    function conferirMapa() {
      clearTimeout(mapaTimer);
      mapaTimer = setTimeout(() => { mapaTimer = null; mapaPromessa = rodarConferencia(); }, 400);
    }
    async function rodarConferencia() {
      const box = $('#fm-mapa', camada.el), seq = ++mapaSeq;
      const ini = val('Data_Inicio'), fim = val('Data_Fim');
      if (!P3.state.gruposMapa || !etqConta().length || !ini || !fim || fim < ini) { box.innerHTML = ''; return; }
      let linhas;
      try {
        linhas = await P3_API.call('mapa.conferir', { ID: novo ? '' : d.ID, Data_Inicio: ini, Data_Fim: fim,
          Datas_Extras: lerExtras(boxExtras).filter(x => !x.erro), Modalidades: etqMarcadas().join(','), Equipes_Mapa: lerEquipes() });
      } catch (e) {
        if (seq === mapaSeq) box.innerHTML = `<p class="texto-3 fm-mapa-falha">${ICON('alerta', 14)} Não foi possível conferir o Mapa Força agora. Você pode salvar mesmo assim.</p>`;
        return;
      }
      if (seq !== mapaSeq || !Array.isArray(linhas)) return; // resposta velha
      const ruins = linhas.filter(l => l.conflito), boas = linhas.filter(l => !l.conflito);
      const quando = l => `${l.data.slice(8, 10)}/${l.data.slice(5, 7)} ${l.nomeTurno}`;
      const LIM = 6;
      box.innerHTML = !linhas.length ? '' : `<div class="fm-mapa ${ruins.length ? 'aviso aviso-perigo' : 'fm-mapa-ok'}">${ICON(ruins.length ? 'alerta' : 'check', 16)}<div>
        <strong>${ruins.length ? 'Conflito no Mapa Força' : 'Mapa Força: há equipes livres'}</strong>
        <ul>${ruins.map(l => `<li class="ruim">${esc(l.mensagem)}</li>`).join('')}${boas.slice(0, LIM).map(l => `<li class="bom">${esc(l.nomeGrupo)} · ${esc(quando(l))}: lançadas ${l.lancadas}, empenhadas ${l.empenhadas}, livres ${Math.max(l.livres, 0)}</li>`).join('')}${boas.length > LIM ? `<li class="texto-3">+${boas.length - LIM} turno(s) sem conflito</li>` : ''}</ul>
        ${ruins.length ? '<label class="check"><input type="checkbox" id="fm-ciente-mapa"> Estou ciente e quero salvar mesmo assim</label>' : ''}</div></div>`;
    }
    desenharEquipes();
    if (P3.state.gruposMapa) mapaPromessa = rodarConferencia();
    form.addEventListener('input', ev => { if (ev.target.dataset.eq || ev.target.dataset.x) conferirMapa(); });

    form.addEventListener('input', () => { sujo = true; });
    form.elements.Secao_OS.addEventListener('change', () => { sujo = true; });
    form.addEventListener('change', ev => {
      sujo = true;
      const n = ev.target.name;
      if (n === 'Data_Recebimento') atualizarNumero();
      if (['Tipo_Evento', 'Estande_Tiro', 'Data_Inicio', 'Data_Fim'].includes(n) || ev.target.dataset.x) atualizarEstande();
      if (n === 'etq') desenharEquipes();
      if (['Data_Inicio', 'Data_Fim', 'etq'].includes(n) || ev.target.dataset.x || ev.target.dataset.eq) conferirMapa();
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
      if (salvando) return; // já salvando ou esperando a conferência: o segundo clique não grava outra vez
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
      const extras = lerExtras(boxExtras);
      if (!msg && extras.some(x => x.erro)) msg = 'Dias não corridos: preencha data, início e fim de cada dia (ou remova a linha).';
      const ciente = $('#fm-ciente', camada.el);
      if (!msg && ciente && !ciente.checked) msg = 'Confirme que está ciente do conflito no estande de tiro.';
      const equipes = lerEquipes();
      if (!msg && Object.values(equipes).some(n => !Number.isInteger(n) || n < 1 || n > 99)) msg = 'Número de equipes inválido.';
      // Conferência ainda pendente: espera o resultado antes de decidir (o aviso pode pedir confirmação).
      if (!msg && mapaTimer) { clearTimeout(mapaTimer); mapaTimer = null; mapaPromessa = rodarConferencia(); }
      if (!msg && mapaPromessa) {
        // Enquanto espera: botão travado e o formulário não fecha (salvando), para não gravar duas vezes nem depois de cancelar.
        const bt = $('#fm-salvar', camada.el), rotulo = bt.innerHTML;
        salvando = true; bt.disabled = true; bt.innerHTML = P3.spinner() + ' Conferindo o Mapa Força…';
        try { await mapaPromessa; } catch (e) {}
        salvando = false; bt.disabled = false; bt.innerHTML = rotulo;
      }
      const cienteMapa = $('#fm-ciente-mapa', camada.el);
      if (!msg && cienteMapa && !cienteMapa.checked) msg = 'Confirme que está ciente do conflito no Mapa Força.';
      const temReu = $('#fm-tem-reu', camada.el).checked;
      const reu = temReu ? lerReuniao($('#fm-reu', camada.el), 'reu_', formatoReu()) : null;
      if (!msg && reu && reu.erro) msg = 'Reunião prévia: ' + reu.erro;
      if (msg) {
        erro.innerHTML = `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(msg)}</span></div>`;
        const primeiro = $('.invalido input, .invalido select', form) || erro;
        primeiro.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }

      const dados = {};
      ['Data_Recebimento', 'Num_Oficio', 'Num_SISGCOP', 'E_Protocolo', 'Data_Oficio', 'Origem', 'Assunto', 'Tipo_Evento',
        'Efetivo_Solicitado', 'Data_Inicio', 'Data_Fim', 'Local', 'ID_Coluna', 'Responsavel', 'Prazo', 'Descricao', 'Secao_OS']
        .forEach(n => { dados[n] = val(n).trim(); });
      dados.Modalidades = $$('input[name=etq]:checked', form).map(i => i.value).join(',');
      dados.Estande_Tiro = dados.Tipo_Evento === 'Instrução' && form.elements.Estande_Tiro.checked;
      dados.Datas_Extras = extras;
      if (P3.state.gruposMapa) dados.Equipes_Mapa = equipes;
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
        if (reu) {
          btn.innerHTML = P3.spinner() + ' Agendando reunião…';
          try { P3.state.reunioes = await P3_API.call('reuniao.salvar', Object.assign({ idDemanda: salvo.ID }, reu)); }
          catch (e) { P3.toast('A demanda foi salva, mas a reunião não: ' + e.message, 'erro'); }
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
