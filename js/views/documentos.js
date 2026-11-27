/* Documentos PMPR organizados em pastas.
   Administrador: gerencia pastas (criar, renomear, ordenar, excluir vazias).
   Operador/Administrador: adiciona e exclui documentos nas pastas.
   Consultor: apenas abre os documentos. */
(function () {
  const { esc, $, $$ } = P3;
  let dados = null;          // {pastas:[{id,nome,ordem,qtd}], documentos:[...]}
  let atual = '';            // id da pasta aberta ('' = visão das pastas)
  let busca = '';

  const pasta = id => dados.pastas.find(p => p.id === id);
  const docsDe = id => dados.documentos.filter(d => d.pasta === id);

  function linhaDoc(d, mostrarPasta) {
    const p = pasta(d.pasta);
    return `<div class="doc-linha" data-id="${esc(d.id)}">
        ${P3.iconeArq('application/pdf')}
        <button class="doc-nome" data-abrir title="Abrir PDF"><strong>${esc(d.nome)}</strong><span class="texto-3">${esc(d.arquivo)} · ${P3.tamanhoArq(d.tamanho)}</span></button>
        ${mostrarPasta && p ? `<button class="selo doc-cat" data-ir="${esc(p.id)}" title="Abrir a pasta">${ICON('documentos', 12)} ${esc(p.nome)}</button>` : ''}
        <span class="doc-data texto-2">${esc(P3.fmtData(d.data))}</span>
        <button class="btn-icone" data-abrir title="Abrir">${ICON('externo', 16)}</button>
        ${P3.ehGestor() ? `<button class="btn-icone" data-excluir title="Excluir">${ICON('lixo', 16)}</button>` : ''}
      </div>`;
  }

  function ligarDocs(el) {
    $$('.doc-linha', el).forEach(l => {
      const d = dados.documentos.find(x => x.id === l.dataset.id);
      $$('[data-abrir]', l).forEach(b => b.onclick = () => P3.abrirArquivo('documento', d.id, d.arquivo));
      const ir = $('[data-ir]', l); if (ir) ir.onclick = () => { atual = ir.dataset.ir; busca = ''; desenhar(el); };
      const x = $('[data-excluir]', l);
      if (x) x.onclick = async () => {
        if (!await P3.confirmar('Excluir documento?', `"${d.nome}" será removido da pasta e o PDF enviado para a lixeira do Drive.`, 'Excluir', true)) return;
        try { dados = await P3_API.call('documento.excluir', { id: d.id }); P3.toast('Documento excluído.'); desenhar(el); }
        catch (e) { P3.falha(e); }
      };
    });
  }

  function desenhar(el) {
    if (atual && !pasta(atual)) atual = '';
    const gestor = P3.ehGestor(), admin = P3.ehAdmin();
    const p = atual && pasta(atual);
    const termo = P3.semAcento(busca.trim());
    const total = dados.documentos.length;

    let corpo;
    if (termo) {
      const achados = dados.documentos.filter(d => (!p || d.pasta === p.id) && P3.semAcento(d.nome + ' ' + d.arquivo).includes(termo));
      corpo = `<section class="painel"><header class="painel-cab"><h2>Resultados${p ? ' em ' + esc(p.nome) : ''}</h2><span class="texto-3">${achados.length}</span></header>
        ${achados.length ? `<div class="doc-lista">${achados.map(d => linhaDoc(d, !p)).join('')}</div>` : `<div class="vazio">${ICON('search', 18)}<span>Nenhum documento encontrado.</span></div>`}</section>`;
    } else if (p) {
      const ds = docsDe(p.id);
      corpo = `<section class="painel"><header class="painel-cab"><h2>${esc(p.nome)}</h2><span class="texto-3">${ds.length} ${ds.length === 1 ? 'documento' : 'documentos'}</span></header>
        ${ds.length ? `<div class="doc-lista">${ds.map(d => linhaDoc(d, false)).join('')}</div>`
          : `<div class="vazio">${ICON('documentos', 18)}<span>Pasta vazia.${gestor ? ' Use “Adicionar documento”.' : ''}</span></div>`}</section>`;
    } else {
      const recentes = dados.documentos.slice(0, 5);
      corpo = `<div class="pastas-grade">${dados.pastas.map(x => `
          <button class="pasta-card" data-pasta="${esc(x.id)}">
            <span class="pasta-ico">${ICON('documentos', 22)}</span>
            <span class="pasta-txt"><strong>${esc(x.nome)}</strong><span class="texto-3">${x.qtd} ${x.qtd === 1 ? 'documento' : 'documentos'}</span></span>
          </button>`).join('')}</div>
        ${recentes.length ? `<section class="painel"><header class="painel-cab"><h2>Adicionados recentemente</h2></header>
          <div class="doc-lista">${recentes.map(d => linhaDoc(d, true)).join('')}</div></section>` : ''}`;
    }

    el.innerHTML = `
      <div class="barra-filtros">
        ${p ? `<nav class="trilha"><button class="link" data-raiz>${ICON('esquerda', 14)} Pastas</button><span class="texto-3">/</span><strong>${esc(p.nome)}</strong></nav>` : ''}
        <label class="busca">${ICON('search', 16)}<input type="search" id="doc-busca" placeholder="${p ? 'Buscar nesta pasta…' : 'Buscar em todas as pastas…'}" value="${esc(busca)}"></label>
        <span class="texto-3 kb-total">${dados.pastas.length} pastas · ${total} ${total === 1 ? 'documento' : 'documentos'}</span>
        ${admin && !p ? `<button class="btn" id="doc-pastas">${ICON('lapis', 16)} Gerenciar pastas</button>` : ''}
        ${gestor ? `<button class="btn btn-primario" id="doc-novo">${ICON('plus', 16)} Adicionar documento</button>` : ''}
      </div>
      <div id="doc-corpo">${corpo}</div>`;

    ligarDocs(el);
    $$('[data-pasta]', el).forEach(b => b.onclick = () => { atual = b.dataset.pasta; desenhar(el); });
    const raiz = $('[data-raiz]', el); if (raiz) raiz.onclick = () => { atual = ''; busca = ''; desenhar(el); };
    const inp = $('#doc-busca', el);
    let t;
    inp.oninput = ev => { clearTimeout(t); t = setTimeout(() => { busca = ev.target.value; desenhar(el); const i = $('#doc-busca', el); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 180); };
    const novo = $('#doc-novo', el); if (novo) novo.onclick = () => adicionar(el);
    const gp = $('#doc-pastas', el); if (gp) gp.onclick = () => gerenciarPastas(el);
  }

  function adicionar(el) {
    let arquivo = null, enviando = false;
    const c = P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Adicionar documento', antesDeFechar: () => !enviando,
      html: `<header class="modal-cab"><h2 class="modal-titulo">Adicionar documento</h2>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <form class="modal-corpo form" id="doc-form" novalidate>
          <label class="campo"><span>Pasta *</span><select name="pasta">${dados.pastas.map(x => `<option value="${esc(x.id)}"${x.id === atual ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
          <div class="campo"><span>Arquivo PDF *</span>${P3.areaSoltar('doc-soltar', 'Selecionar PDF', false, true)}<div id="doc-arq"></div></div>
          <label class="campo"><span>Nome do documento *</span><input name="nome" maxlength="150" placeholder="Ex.: Memorando 045/2026 — Uniformes"></label>
          <div id="doc-erro"></div>
        </form>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button>
          <button type="submit" form="doc-form" class="btn btn-primario" id="doc-ok">${ICON('upload', 16)} Adicionar</button></footer>`
    });
    const raiz = c.el, form = $('#doc-form', raiz);
    P3.ligarSoltar($('#doc-soltar', raiz), async files => {
      try {
        arquivo = await P3.lerArquivo(files[0], true);
        $('#doc-arq', raiz).innerHTML = `<div class="anexo">${P3.iconeArq('application/pdf')}<span class="anexo-nome"><strong>${esc(arquivo.nomeArquivo)}</strong><span class="texto-3">${P3.tamanhoArq(arquivo.tamanho)}</span></span></div>`;
        $('#doc-soltar b', raiz).textContent = 'Trocar arquivo';
        if (!form.elements.nome.value) form.elements.nome.value = arquivo.nomeArquivo.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ');
      } catch (e) { P3.falha(e); }
    });
    const erro = m => { $('#doc-erro', raiz).innerHTML = m ? `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(m)}</span></div>` : ''; };
    form.onsubmit = async ev => {
      ev.preventDefault(); erro('');
      const nome = form.elements.nome.value.trim(), idPasta = form.elements.pasta.value;
      if (!arquivo) return erro('Selecione o arquivo PDF.');
      if (!nome) return erro('Informe o nome do documento.');
      const btn = $('#doc-ok', raiz);
      enviando = true; btn.disabled = true; btn.innerHTML = P3.spinner() + ' Enviando…';
      try {
        dados = await P3_API.call('documento.enviar', Object.assign({ nome, idPasta }, arquivo));
        enviando = false; c.fechar();
        atual = idPasta; busca = '';
        P3.toast('Documento adicionado em ' + (pasta(idPasta) || {}).nome + '.');
        desenhar(el);
      } catch (e) {
        enviando = false; btn.disabled = false; btn.innerHTML = ICON('upload', 16) + ' Adicionar';
        erro(e.message);
      }
    };
  }

  /** Somente Administrador: criar, renomear, reordenar e excluir pastas vazias. */
  function gerenciarPastas(el) {
    let ocupado = false;
    const c = P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Gerenciar pastas', antesDeFechar: () => !ocupado,
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">Gerenciar pastas</h2><span class="num-previsto">Arraste para reordenar · só é possível excluir pastas vazias</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <div class="modal-corpo">
          <form class="pasta-nova" id="gp-nova"><input name="nome" maxlength="60" placeholder="Nome da nova pasta"><button class="btn btn-primario">${ICON('plus', 16)} Criar</button></form>
          <div id="gp-erro"></div>
          <ul class="gp-lista" id="gp-lista"></ul>
        </div>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Concluir</button></footer>`
    });
    const raiz = c.el;
    const erro = m => { $('#gp-erro', raiz).innerHTML = m ? `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(m)}</span></div>` : ''; };
    const chamar = async (acao, d, ok) => {
      if (ocupado) return; ocupado = true; erro('');
      try { dados = await P3_API.call(acao, d); if (ok) P3.toast(ok); lista(); desenhar(el); }
      catch (e) { erro(e.message); }
      ocupado = false;
    };
    function lista() {
      const ul = $('#gp-lista', raiz);
      ul.innerHTML = dados.pastas.map(p => `<li class="gp-item" data-id="${esc(p.id)}">
          <span class="gp-alca" title="Arraste para reordenar">${ICON('pontos', 16)}</span>
          <input class="gp-nome" value="${esc(p.nome)}" maxlength="60" aria-label="Nome da pasta">
          <span class="texto-3 gp-qtd">${p.qtd}</span>
          <button class="btn-icone" data-del title="${p.qtd ? 'Só é possível excluir pastas vazias' : 'Excluir pasta'}"${p.qtd ? ' disabled' : ''}>${ICON('lixo', 16)}</button>
        </li>`).join('');
      $$('.gp-item', ul).forEach(li => {
        const p = pasta(li.dataset.id), inp = $('.gp-nome', li);
        const salvar = () => { const n = inp.value.trim(); if (!n) { inp.value = p.nome; return; } if (n !== p.nome) chamar('pasta.salvar', { id: p.id, nome: n }, 'Pasta renomeada.'); };
        inp.onblur = salvar;
        inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } if (ev.key === 'Escape') { inp.value = p.nome; inp.blur(); } };
        $('[data-del]', li).onclick = async () => {
          if (!await P3.confirmar('Excluir pasta?', `A pasta "${p.nome}" será removida.`, 'Excluir', true)) return;
          chamar('pasta.excluir', { id: p.id }, 'Pasta excluída.');
        };
      });
      if (window.Sortable) Sortable.create(ul, {
        handle: '.gp-alca', animation: 150,
        onEnd: () => chamar('pastas.reordenar', { ids: $$('.gp-item', ul).map(li => li.dataset.id) }, 'Ordem salva.')
      });
    }
    $('#gp-nova', raiz).onsubmit = ev => {
      ev.preventDefault();
      const n = ev.target.elements.nome.value.trim();
      if (!n) return erro('Informe o nome da pasta.');
      ev.target.reset();
      chamar('pasta.salvar', { nome: n }, 'Pasta criada.');
    };
    lista();
  }

  P3.views.documentos = async function (el) {
    P3.definirTitulo('Documentos', 'Documentos da PMPR organizados por pasta');
    el.innerHTML = '<div class="skeleton" style="height:40px;margin-bottom:16px"></div><div class="skeleton" style="height:320px"></div>';
    try {
      dados = await P3_API.call('documentos.listar');
      if (location.hash.indexOf('#/documentos') === 0) desenhar(el);
    } catch (e) {
      P3.falha(e);
      el.innerHTML = `<div class="vazio vazio-grande"><h2>Não foi possível carregar</h2><p class="texto-2">${esc(e.message)}</p></div>`;
    }
  };
})();
