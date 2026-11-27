/* Documentos PMPR: repositório de memorandos, normas e informativos em PDF. */
(function () {
  const { esc, $, $$ } = P3;
  const CATS = ['Memorando', 'Norma', 'Informativo', 'Outro'];
  const F = { busca: '', cat: '' };
  let lista = null;

  function filtrados() {
    const t = P3.semAcento(F.busca.trim());
    return lista.filter(d => (!F.cat || d.categoria === F.cat) && (!t || P3.semAcento(d.nome + ' ' + d.arquivo).includes(t)));
  }

  function desenharLista(el) {
    const gestor = P3.ehGestor();
    const ds = filtrados();
    $('#doc-qtd', el).textContent = `${ds.length} de ${lista.length}`;
    $('#doc-corpo', el).innerHTML = ds.length ? `<div class="doc-lista">${ds.map(d => `
      <div class="doc-linha" data-id="${esc(d.id)}">
        ${P3.iconeArq('application/pdf')}
        <button class="doc-nome" data-abrir title="Abrir PDF"><strong>${esc(d.nome)}</strong><span class="texto-3">${esc(d.arquivo)} · ${P3.tamanhoArq(d.tamanho)}</span></button>
        <span class="selo doc-cat">${esc(d.categoria)}</span>
        <span class="doc-data texto-2">${esc(P3.fmtData(d.data))}</span>
        <button class="btn-icone" data-abrir title="Abrir">${ICON('externo', 16)}</button>
        ${gestor ? `<button class="btn-icone" data-excluir title="Excluir">${ICON('lixo', 16)}</button>` : ''}
      </div>`).join('')}</div>`
      : `<div class="vazio">${ICON('documentos', 18)}<span>${lista.length ? 'Nenhum documento encontrado.' : 'Nenhum documento publicado ainda.'}</span></div>`;

    $$('.doc-linha', el).forEach(l => {
      const d = lista.find(x => x.id === l.dataset.id);
      $$('[data-abrir]', l).forEach(b => b.onclick = () => P3.abrirArquivo('documento', d.id, d.arquivo));
      const x = $('[data-excluir]', l);
      if (x) x.onclick = async () => {
        if (!await P3.confirmar('Excluir documento?', `"${d.nome}" será removido do repositório e o PDF enviado para a lixeira do Drive.`, 'Excluir', true)) return;
        try { lista = await P3_API.call('documento.excluir', { id: d.id }); P3.toast('Documento excluído.'); desenhar(el); }
        catch (e) { P3.falha(e); }
      };
    });
  }

  function adicionar(el) {
    let arquivo = null, enviando = false;
    const c = P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Adicionar documento',
      antesDeFechar: () => !enviando,
      html: `<header class="modal-cab"><h2 class="modal-titulo">Adicionar documento</h2>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <form class="modal-corpo form" id="doc-form" novalidate>
          <div class="campo"><span>Arquivo PDF *</span>${P3.areaSoltar('doc-soltar', 'Selecionar PDF', false, true)}<div id="doc-arq"></div></div>
          <label class="campo"><span>Nome do documento *</span><input name="nome" maxlength="150" placeholder="Ex.: Memorando 045/2026 — Uniformes"></label>
          <div class="campo"><span>Categoria</span><div class="segmentado doc-cats">${CATS.map(k => `<button type="button" data-cat="${k}" class="${k === 'Memorando' ? 'ativo' : ''}">${k}</button>`).join('')}</div></div>
          <div id="doc-erro"></div>
        </form>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button>
          <button type="submit" form="doc-form" class="btn btn-primario" id="doc-ok">${ICON('upload', 16)} Adicionar</button></footer>`
    });
    const raiz = c.el, form = $('#doc-form', raiz);
    let cat = 'Memorando';
    $$('[data-cat]', raiz).forEach(b => b.onclick = () => { cat = b.dataset.cat; $$('[data-cat]', raiz).forEach(x => x.classList.toggle('ativo', x === b)); });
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
      ev.preventDefault();
      erro('');
      const nome = form.elements.nome.value.trim();
      if (!arquivo) return erro('Selecione o arquivo PDF.');
      if (!nome) return erro('Informe o nome do documento.');
      const btn = $('#doc-ok', raiz);
      enviando = true; btn.disabled = true; btn.innerHTML = P3.spinner() + ' Enviando…';
      try {
        lista = await P3_API.call('documento.enviar', Object.assign({ nome, categoria: cat }, arquivo));
        enviando = false; c.fechar();
        P3.toast('Documento adicionado.');
        desenhar(el);
      } catch (e) {
        enviando = false; btn.disabled = false; btn.innerHTML = ICON('upload', 16) + ' Adicionar';
        erro(e.message);
      }
    };
  }

  function desenhar(el) {
    const n = k => lista.filter(d => d.categoria === k).length;
    el.innerHTML = `
      <div class="barra-filtros">
        <label class="busca">${ICON('search', 16)}<input type="search" id="doc-busca" placeholder="Buscar documento…" value="${esc(F.busca)}"></label>
        <div class="chips-filtro">
          <button class="chip-filtro${!F.cat ? ' ativo' : ''}" data-cat="">Todos <b>${lista.length}</b></button>
          ${CATS.filter(k => n(k)).map(k => `<button class="chip-filtro${F.cat === k ? ' ativo' : ''}" data-cat="${k}">${k} <b>${n(k)}</b></button>`).join('')}
        </div>
        <span class="texto-3 kb-total" id="doc-qtd"></span>
        ${P3.ehGestor() ? `<button class="btn btn-primario" id="doc-novo">${ICON('plus', 16)} Adicionar documento</button>` : ''}
      </div>
      <section class="painel" id="doc-corpo"></section>`;
    desenharLista(el);
    let t;
    $('#doc-busca', el).oninput = ev => { clearTimeout(t); t = setTimeout(() => { F.busca = ev.target.value; desenharLista(el); }, 120); };
    $$('[data-cat]', el).forEach(b => b.onclick = () => { F.cat = b.dataset.cat; desenhar(el); });
    const novo = $('#doc-novo', el); if (novo) novo.onclick = () => adicionar(el);
  }

  P3.views.documentos = async function (el) {
    P3.definirTitulo('Documentos', 'Memorandos, normas e informativos da PMPR');
    el.innerHTML = '<div class="skeleton" style="height:40px;margin-bottom:16px"></div><div class="skeleton" style="height:320px"></div>';
    try {
      lista = await P3_API.call('documentos.listar');
      if (location.hash.indexOf('#/documentos') === 0) desenhar(el);
    } catch (e) {
      P3.falha(e);
      el.innerHTML = `<div class="vazio vazio-grande"><h2>Não foi possível carregar</h2><p class="texto-2">${esc(e.message)}</p></div>`;
    }
  };
})();
