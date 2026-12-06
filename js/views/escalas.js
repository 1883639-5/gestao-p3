/* Escalas de serviço: Diária e Mensal, com vários PDFs por dia/mês
   (Ordinária, Extrajornada, Grupo tático, Evento específico, Outra). */
(function () {
  const { esc, $, $$ } = P3;
  const CATS = [
    ['Ordinária', '#475569'], ['Extrajornada', '#d97706'], ['Grupo tático', '#7c3aed'],
    ['Evento específico', '#0891b2'], ['Outra', '#71717a']
  ];
  const corCat = c => (CATS.find(x => x[0] === c) || CATS[4])[1];
  const E = { aba: 'Diária', periodo: 'futuro', ano: new Date().getFullYear() };
  let lista = null;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const nomeEscala = e => e.titulo ? `${e.categoria} · ${e.titulo}` : e.categoria;
  const rotRef = (tipo, ref) => tipo === 'Diária' ? P3.fmtData(ref) : cap(P3.mesNome(Number(ref.slice(5)) - 1)) + '/' + ref.slice(0, 4);

  function itemPdf(e) {
    const gestor = P3.ehGestor();
    return `<div class="esc-pdf" data-id="${esc(e.id)}">
      <button class="esc-pdf-nome" data-abrir title="Abrir PDF">
        <span class="esc-cat" style="--c:${corCat(e.categoria)}">${esc(e.categoria)}</span>
        <span class="esc-pdf-tit">${e.titulo ? `<strong>${esc(e.titulo)}</strong>` : ''}<span class="texto-3">${esc(e.nome)} · ${P3.tamanhoArq(e.tamanho)}</span></span>
      </button>
      <button class="btn btn-pequeno esc-abrir" data-abrir>${ICON('externo', 14)} Abrir</button>
      ${gestor ? `<button class="btn-icone" data-substituir title="Substituir PDF">${ICON('upload', 16)}</button>
      <button class="btn-icone" data-excluir title="Excluir">${ICON('lixo', 16)}</button>` : ''}
    </div>`;
  }

  /* ---------- Diária ---------- */
  function cartaoDia(ref, itens, hoje) {
    const d = P3.parse(ref), ehHoje = ref === hoje;
    return `<article class="esc-item${ehHoje ? ' hoje' : ''}${ref < hoje ? ' passada' : ''}${itens.length ? '' : ' esc-pendente'}">
      <div class="esc-data"><span>${SEM[d.getDay()]}</span><b>${d.getDate()}</b><span>${P3.mesNome(d.getMonth()).slice(0, 3)}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}</span></div>
      <div class="esc-dia-corpo">
        <div class="esc-dia-cab"><strong>${cap(P3.diaExtenso(d))}</strong>${ehHoje ? '<span class="selo selo-destaque">HOJE</span>' : ''}
          <span class="texto-3">${itens.length ? `${itens.length} ${itens.length === 1 ? 'escala' : 'escalas'}` : 'Nenhuma escala publicada'}</span>
          ${P3.ehGestor() ? `<button class="btn btn-pequeno esc-add" data-publicar-dia="${ref}">${ICON('plus', 14)} Adicionar</button>` : ''}</div>
        ${itens.length ? `<div class="esc-pdfs">${itens.map(itemPdf).join('')}</div>` : ''}
      </div>
    </article>`;
  }

  function vistaDiaria() {
    const hoje = P3.hojeYmd();
    let ds = lista.filter(e => e.tipo === 'Diária');
    if (E.periodo === 'futuro') ds = ds.filter(e => e.referencia >= hoje);
    if (E.periodo === 'passado') ds = ds.filter(e => e.referencia < hoje);
    const refs = [...new Set(ds.map(e => e.referencia))];
    if (E.periodo !== 'passado' && !refs.includes(hoje)) refs.push(hoje);
    refs.sort();
    if (E.periodo === 'passado') refs.reverse();
    if (!refs.length) return vazio('Nenhuma escala anterior.');
    return `<div class="esc-lista">${refs.map(r => cartaoDia(r, ds.filter(e => e.referencia === r), hoje)).join('')}</div>`;
  }

  /* ---------- Mensal ---------- */
  function vistaMensal() {
    const atual = P3.hojeYmd().slice(0, 7);
    const gestor = P3.ehGestor();
    let html = '<div class="esc-meses">';
    for (let m = 0; m < 12; m++) {
      const ref = `${E.ano}-${String(m + 1).padStart(2, '0')}`;
      const itens = lista.filter(x => x.tipo === 'Mensal' && x.referencia === ref);
      html += `<article class="esc-mes${ref === atual ? ' atual' : ''}${itens.length ? ' publicada' : ''}">
        <header><h3>${cap(P3.mesNome(m))}</h3>${ref === atual ? '<span class="selo selo-destaque">MÊS ATUAL</span>' : itens.length ? `<span class="texto-3">${itens.length}</span>` : ''}</header>
        ${itens.length ? `<div class="esc-pdfs">${itens.map(itemPdf).join('')}</div>` : '<div class="esc-mes-vazio texto-3">Não publicada</div>'}
        ${gestor ? `<button class="btn btn-pequeno esc-add" data-publicar-mes="${ref}">${ICON('plus', 14)} Adicionar</button>` : ''}
      </article>`;
    }
    return html + '</div>';
  }

  const vazio = t => `<div class="vazio vazio-grande"><div class="vazio-ico">${ICON('escalas', 24)}</div><h2>${t}</h2>
    <p class="texto-2">${P3.ehGestor() ? 'Use “Publicar escala” para enviar o PDF.' : 'Quando a P/3 publicar, a escala aparece aqui.'}</p></div>`;

  /* ---------- Publicar / substituir ---------- */
  function publicar(el, pre) {
    pre = pre || {};
    const subst = !!pre.id;
    let tipo = pre.tipo || E.aba, cat = pre.categoria || 'Ordinária', arquivo = null, enviando = false;
    const hoje = P3.hojeYmd();
    const c = P3.abrirCamada({
      classe: 'modal-medio', titulo: subst ? 'Substituir escala' : 'Publicar escala',
      antesDeFechar: () => !enviando,
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">${subst ? 'Substituir escala' : 'Publicar escala'}</h2>
          ${subst ? `<span class="texto-3">${esc(pre.tipo)} · ${esc(rotRef(pre.tipo, pre.ref))}</span>` : ''}</div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <form class="modal-corpo form" id="esc-form" novalidate>
          ${subst ? '' : `<div class="campo"><span>Escala</span><div class="segmentado esc-tipo">
            <button type="button" data-tipo="Diária">Diária</button><button type="button" data-tipo="Mensal">Mensal</button></div></div>
          <label class="campo" id="esc-c-data"><span>Data *</span><input type="date" name="data" value="${esc(pre.tipo === 'Diária' && pre.ref ? pre.ref : hoje)}"></label>
          <label class="campo" id="esc-c-mes"><span>Mês *</span><input type="month" name="mes" value="${esc(pre.tipo === 'Mensal' && pre.ref ? pre.ref : hoje.slice(0, 7))}"></label>`}
          <div class="campo"><span>Tipo de escala *</span><div class="chips-escolha esc-cats">${CATS.map(([k, cor]) => `
            <label class="chip-check"><input type="radio" name="cat" value="${k}"${k === cat ? ' checked' : ''}><i style="background:${cor}"></i>${k}</label>`).join('')}</div></div>
          <label class="campo"><span>Descrição <em class="texto-3">(opcional)</em></span><input name="titulo" maxlength="120" value="${esc(pre.titulo || '')}" placeholder="Ex.: ROCAM, Réveillon, Operação Verão"></label>
          <div class="campo"><span>Arquivo PDF *</span>${P3.areaSoltar('esc-soltar', subst ? 'Selecionar o novo PDF' : 'Selecionar PDF', false, true)}<div id="esc-arq"></div></div>
          <p class="texto-3 esc-dica">${subst ? (P3_API.supabase ? 'O PDF atual será apagado.' : 'O PDF atual vai para a lixeira do Drive.') : 'Você pode publicar várias escalas no mesmo dia ou mês (ordinária, extrajornada, grupos táticos, eventos).'}</p>
          <div id="esc-erro"></div>
        </form>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button>
          <button type="submit" form="esc-form" class="btn btn-primario" id="esc-ok">${ICON('upload', 16)} ${subst ? 'Substituir' : 'Publicar'}</button></footer>`
    });
    const raiz = c.el, form = $('#esc-form', raiz);
    const rotuloBtn = ICON('upload', 16) + (subst ? ' Substituir' : ' Publicar');
    const atualizarTipo = () => {
      $$('[data-tipo]', raiz).forEach(b => b.classList.toggle('ativo', b.dataset.tipo === tipo));
      if (!subst) { $('#esc-c-data', raiz).hidden = tipo !== 'Diária'; $('#esc-c-mes', raiz).hidden = tipo !== 'Mensal'; }
    };
    $$('[data-tipo]', raiz).forEach(b => b.onclick = () => { tipo = b.dataset.tipo; atualizarTipo(); });
    atualizarTipo();
    $$('input[name=cat]', raiz).forEach(r => r.onchange = () => { cat = r.value; });
    P3.ligarSoltar($('#esc-soltar', raiz), async files => {
      try {
        arquivo = await P3.lerArquivo(files[0], true);
        $('#esc-arq', raiz).innerHTML = `<div class="anexo">${P3.iconeArq('application/pdf')}<span class="anexo-nome"><strong>${esc(arquivo.nomeArquivo)}</strong><span class="texto-3">${P3.tamanhoArq(arquivo.tamanho)}</span></span></div>`;
        $('#esc-soltar b', raiz).textContent = 'Trocar arquivo';
      } catch (e) { P3.falha(e); }
    });

    const erro = m => { $('#esc-erro', raiz).innerHTML = m ? `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(m)}</span></div>` : ''; };
    form.onsubmit = async ev => {
      ev.preventDefault();
      erro('');
      const ref = subst ? pre.ref : tipo === 'Diária' ? form.elements.data.value : form.elements.mes.value;
      if (!ref) return erro(tipo === 'Diária' ? 'Informe a data.' : 'Informe o mês.');
      if (!arquivo) return erro('Selecione o arquivo PDF.');
      const btn = $('#esc-ok', raiz);
      const dados = Object.assign({ tipo, referencia: ref, categoria: cat, titulo: form.elements.titulo.value.trim() }, arquivo);
      if (subst) dados.id = pre.id;
      let substituiu = subst;
      enviando = true; btn.disabled = true; btn.innerHTML = P3.spinner() + ' Enviando…';
      try {
        try {
          lista = await P3_API.call('escala.enviar', dados);
        } catch (e) {
          if (e.code !== 'EXISTE') throw e;
          enviando = false;
          if (!await P3.confirmar('Substituir escala?', `${e.message} Deseja substituir? O PDF anterior ${P3_API.supabase ? 'será apagado' : 'será enviado para a lixeira do Drive'}.`, 'Substituir', true)) {
            btn.disabled = false; btn.innerHTML = rotuloBtn;
            return;
          }
          enviando = true; substituiu = true;
          lista = await P3_API.call('escala.enviar', Object.assign(dados, { substituir: true }));
        }
        enviando = false;
        c.fechar();
        P3.toast(substituiu ? 'Escala substituída.' : 'Escala publicada.');
        P3.state.escalasHoje = lista.filter(x => x.tipo === 'Diária' && x.referencia === P3.hojeYmd());
        E.aba = tipo;
        if (tipo === 'Mensal') E.ano = Number(ref.slice(0, 4));
        desenhar(el);
      } catch (e) {
        enviando = false; btn.disabled = false; btn.innerHTML = rotuloBtn;
        erro(e.message);
      }
    };
  }

  async function excluir(el, e) {
    if (!await P3.confirmar('Excluir escala?', `"${nomeEscala(e)}" (${e.tipo.toLowerCase()} de ${rotRef(e.tipo, e.referencia)}) será removida e o PDF ${P3_API.supabase ? 'apagado' : 'enviado para a lixeira do Drive'}. As outras escalas da mesma data continuam.`, 'Excluir', true)) return;
    try {
      lista = await P3_API.call('escala.excluir', { id: e.id });
      P3.state.escalasHoje = lista.filter(x => x.tipo === 'Diária' && x.referencia === P3.hojeYmd());
      P3.toast('Escala excluída.');
      desenhar(el);
    } catch (err) { P3.falha(err); }
  }

  /* ---------- Tela ---------- */
  function desenhar(el) {
    const gestor = P3.ehGestor();
    el.innerHTML = `
      <div class="agenda-barra">
        <div class="segmentado"><button data-aba="Diária" class="${E.aba === 'Diária' ? 'ativo' : ''}">Escala Diária</button><button data-aba="Mensal" class="${E.aba === 'Mensal' ? 'ativo' : ''}">Escala Mensal</button></div>
        ${E.aba === 'Diária' ? `<select class="select-compacto" id="esc-periodo">
            ${[['futuro', 'A partir de hoje'], ['todos', 'Todas as datas'], ['passado', 'Datas anteriores']].map(([v, r]) => `<option value="${v}"${E.periodo === v ? ' selected' : ''}>${r}</option>`).join('')}</select>`
        : `<div class="agenda-nav"><button class="btn-icone" data-ano="-1" title="Ano anterior">${ICON('esquerda', 18)}</button><h2 class="agenda-titulo">${E.ano}</h2><button class="btn-icone" data-ano="1" title="Próximo ano">${ICON('seta', 18)}</button></div>`}
        ${gestor ? `<button class="btn btn-primario esc-publicar" id="esc-novo">${ICON('upload', 16)} Publicar escala</button>` : ''}
      </div>
      <div class="agenda-legenda texto-3">${CATS.map(([k, c]) => `<span><i style="background:${c}"></i>${k}</span>`).join('')}</div>
      ${E.aba === 'Diária' ? vistaDiaria() : vistaMensal()}`;

    $$('[data-aba]', el).forEach(b => b.onclick = () => { E.aba = b.dataset.aba; desenhar(el); });
    const per = $('#esc-periodo', el); if (per) per.onchange = () => { E.periodo = per.value; desenhar(el); };
    $$('[data-ano]', el).forEach(b => b.onclick = () => { E.ano += Number(b.dataset.ano); desenhar(el); });
    const novo = $('#esc-novo', el); if (novo) novo.onclick = () => publicar(el, { tipo: E.aba });
    $$('[data-publicar-dia]', el).forEach(b => b.onclick = () => publicar(el, { tipo: 'Diária', ref: b.dataset.publicarDia }));
    $$('[data-publicar-mes]', el).forEach(b => b.onclick = () => publicar(el, { tipo: 'Mensal', ref: b.dataset.publicarMes }));
    $$('.esc-pdf', el).forEach(row => {
      const e = lista.find(x => x.id === row.dataset.id);
      $$('[data-abrir]', row).forEach(b => b.onclick = () => P3.abrirArquivo('escala', e.id, e.nome));
      const s = $('[data-substituir]', row); if (s) s.onclick = () => publicar(el, { id: e.id, tipo: e.tipo, ref: e.referencia, categoria: e.categoria, titulo: e.titulo });
      const x = $('[data-excluir]', row); if (x) x.onclick = () => excluir(el, e);
    });
  }

  P3.views.escalas = async function (el) {
    P3.definirTitulo('Escalas', 'Escalas de serviço diárias e mensais');
    el.innerHTML = '<div class="skeleton" style="height:40px;width:340px;margin-bottom:16px"></div><div class="skeleton" style="height:120px;margin-bottom:10px"></div><div class="skeleton" style="height:84px"></div>';
    try {
      lista = await P3_API.call('escalas.listar');
      if (location.hash.indexOf('#/escalas') === 0) desenhar(el);
    } catch (e) {
      P3.falha(e);
      el.innerHTML = `<div class="vazio vazio-grande"><h2>Não foi possível carregar</h2><p class="texto-2">${esc(e.message)}</p></div>`;
    }
  };
  P3.abrirEscalas = aba => { if (aba) E.aba = aba; P3.ir('escalas'); };
  P3.nomeEscala = nomeEscala;
})();
