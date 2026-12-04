/* Tipo de Equipes/Unidades (etiquetas): criar, renomear, mudar cor, ativar/desativar, excluir se não usada. */
(function () {
  const { esc, $, $$ } = P3;
  const PALETA = ['#2563eb', '#0891b2', '#059669', '#65a30d', '#d97706', '#dc2626', '#db2777', '#7c3aed', '#4f46e5', '#475569'];
  let lista = null, editando = null;

  function paleta(nome, atual) {
    const custom = !PALETA.includes(atual);
    return `<div class="paleta">${PALETA.map(c => `<label class="paleta-cor" style="--c:${c}" title="${c}"><input type="radio" name="${nome}" value="${c}"${c === atual ? ' checked' : ''}><span></span></label>`).join('')}
      <label class="paleta-cor paleta-livre" title="Outra cor"><input type="color" value="${custom ? atual : '#64748b'}" data-livre="${nome}"><input type="radio" name="${nome}" value="${custom ? atual : '#64748b'}"${custom ? ' checked' : ''} data-livre-radio><span>${ICON('plus', 12)}</span></label></div>`;
  }
  function ligarPaleta(raiz) {
    $$('[data-livre]', raiz).forEach(inp => {
      const radio = inp.parentNode.querySelector('[data-livre-radio]');
      inp.oninput = () => { radio.value = inp.value; radio.checked = true; inp.parentNode.style.setProperty('--c', inp.value); };
      if (radio.checked) inp.parentNode.style.setProperty('--c', inp.value);
    });
  }
  const corDe = (form, nome) => { const r = form.querySelector(`input[name="${nome}"]:checked`); return r ? r.value : PALETA[0]; };

  /* Mapa Força [v6.6 etapa 6]: a que grupo a etiqueta conta. Sem grupos no bootstrap (demonstração), não aparece. */
  function seletorMapa(atual) {
    const gs = P3.state.gruposMapa;
    if (!gs) return '';
    const opcoes = gs.filter(g => g.ativo || g.id === atual)
      .map(g => `<option value="${esc(g.id)}"${g.id === atual ? ' selected' : ''}>${esc(g.nome)}${g.ativo ? '' : ' (inativo)'}</option>`).join('');
    return `<label class="campo etq-mapa"><span>Conta no Mapa Força como</span><select name="grupoMapa"><option value="">Não conta</option>${opcoes}</select></label>`;
  }
  const nomeGrupo = id => { const g = (P3.state.gruposMapa || []).find(x => x.id === id); return g ? g.nome : ''; };
  const comMapa = (form, dados) => (form.elements.grupoMapa ? Object.assign(dados, { grupoMapa: form.elements.grupoMapa.value }) : dados);

  function linha(e) {
    if (editando === e.id) {
      return `<form class="etq-linha editando" data-id="${esc(e.id)}">
        <input class="etq-nome-inp" name="nome" value="${esc(e.nome)}" maxlength="40" required autofocus>
        ${paleta('cor_' + e.id, e.cor)}
        ${seletorMapa(e.grupoMapa || '')}
        <div class="etq-acoes"><button type="button" class="btn btn-pequeno" data-cancelar>Cancelar</button><button class="btn btn-primario btn-pequeno">Salvar</button></div>
      </form>`;
    }
    return `<div class="etq-linha${e.ativa ? '' : ' inativo'}" data-id="${esc(e.id)}">
      <span class="etq-amostra" style="background:${esc(e.cor)}"></span>
      <span class="etq-nome"><strong>${esc(e.nome)}</strong><span class="texto-3">${e.usos ? `${e.usos} ${e.usos === 1 ? 'demanda' : 'demandas'}` : 'Sem uso'}${e.grupoMapa && nomeGrupo(e.grupoMapa) ? ` · Mapa Força: ${esc(nomeGrupo(e.grupoMapa))}` : ''}</span></span>
      <label class="interruptor" title="Inativa não aparece para novas demandas nem nos filtros"><input type="checkbox" data-ativa${e.ativa ? ' checked' : ''}><span></span><em>${e.ativa ? 'Ativa' : 'Inativa'}</em></label>
      <button class="btn-icone" data-editar title="Editar">${ICON('lapis', 16)}</button>
      <button class="btn-icone" data-excluir title="${e.usos ? 'Em uso: desative em vez de excluir' : 'Excluir'}"${e.usos ? ' disabled' : ''}>${ICON('lixo', 16)}</button>
    </div>`;
  }

  function desenhar(el) {
    const ativas = lista.filter(e => e.ativa).length;
    el.innerHTML = `
      <form class="painel form-linha" id="etq-nova">
        <div class="painel-cab"><h2>Novo tipo de equipe/unidade</h2><span class="texto-3">Usados para classificar as demandas (ex.: RPA, CHOQUE, ROCAM)</span></div>
        <div class="etq-nova-corpo">
          <label class="campo"><span>Nome</span><input name="nome" maxlength="40" required placeholder="Ex.: Canil"></label>
          <div class="campo"><span>Cor</span>${paleta('cor_nova', PALETA[0])}</div>
          ${seletorMapa('')}
          <button class="btn btn-primario" type="submit">${ICON('plus', 16)} Adicionar</button>
        </div>
      </form>
      <section class="painel">
        <header class="painel-cab"><h2>Equipes/Unidades</h2><span class="texto-3">${ativas} ativas de ${lista.length}</span></header>
        <div class="etq-lista">${lista.map(linha).join('') || '<div class="vazio">Nenhum tipo cadastrado.</div>'}</div>
      </section>
      <p class="texto-3 etq-ajuda">${ICON('alerta', 14)}<span>Tipos em uso não podem ser excluídos. Desative-os: as demandas antigas continuam com o tipo, mas ele deixa de aparecer nos novos cadastros.</span></p>`;
    ligarPaleta(el);

    const nova = $('#etq-nova', el);
    nova.onsubmit = ev => {
      ev.preventDefault();
      executar(el, 'etiqueta.salvar', comMapa(nova, { nome: nova.elements.nome.value.trim(), cor: corDe(nova, 'cor_nova') }), `"${nova.elements.nome.value.trim()}" criado.`);
    };

    $$('.etq-linha', el).forEach(l => {
      const e = lista.find(x => x.id === l.dataset.id);
      if (l.tagName === 'FORM') {
        const inp = $('[autofocus]', l); if (inp) inp.focus();
        $('[data-cancelar]', l).onclick = () => { editando = null; desenhar(el); };
        l.onsubmit = ev => {
          ev.preventDefault();
          executar(el, 'etiqueta.salvar', comMapa(l, { id: e.id, nome: l.elements.nome.value.trim(), cor: corDe(l, 'cor_' + e.id), ativa: e.ativa }), 'Tipo atualizado.');
        };
        return;
      }
      $('[data-ativa]', l).onchange = ev => executar(el, 'etiqueta.salvar', { id: e.id, nome: e.nome, cor: e.cor, ativa: ev.target.checked },
        `"${e.nome}" ${ev.target.checked ? 'ativado' : 'desativado'}.`);
      $('[data-editar]', l).onclick = () => { editando = e.id; desenhar(el); };
      $('[data-excluir]', l).onclick = async () => {
        if (await P3.confirmar(`Excluir "${e.nome}"?`, 'Este tipo não está em nenhuma demanda e será removido definitivamente.', 'Excluir', true)) {
          executar(el, 'etiqueta.excluir', { id: e.id }, `"${e.nome}" excluído.`);
        }
      };
    });
  }

  async function executar(el, acao, payload, msg) {
    $$('button, input', el).forEach(x => { x.disabled = true; });
    try {
      lista = await P3_API.call(acao, payload);
      P3.state.etiquetas = lista.map(e => ({ id: e.id, nome: e.nome, cor: e.cor, ativa: e.ativa, grupoMapa: e.grupoMapa || '' }));
      editando = null;
      P3.toast(msg);
    } catch (e) { P3.falha(e); }
    desenhar(el);
  }

  P3.views.etiquetas = async function (el) {
    P3.definirTitulo('Tipo de Equipes/Unidades', 'Equipes e unidades empregadas nas demandas');
    el.innerHTML = '<div class="skeleton" style="height:150px;margin-bottom:16px"></div><div class="skeleton" style="height:300px"></div>';
    try {
      lista = await P3_API.call('etiquetas.listar');
      editando = null;
      if (location.hash.indexOf('#/etiquetas') === 0) desenhar(el);
    } catch (e) {
      P3.falha(e);
      el.innerHTML = `<div class="vazio vazio-grande"><h2>Não foi possível carregar</h2><p class="texto-2">${esc(e.message)}</p></div>`;
    }
  };

  P3.paletaCores = { html: paleta, ligar: ligarPaleta, valor: corDe, PALETA };
})();
