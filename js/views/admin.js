/* Administração: usuários, solicitações de acesso e auditoria. */
(function () {
  const { esc, $, $$ } = P3;
  let aba = 'usuarios';
  let dados = null;

  const PERFIS = ['Administrador', 'Operador', 'Consultor'];
  const DESC = {
    Administrador: 'Tudo, inclusive usuários e configurações',
    Operador: 'Cadastra e gerencia demandas',
    Consultor: 'Só consulta demandas concluídas, escalas e documentos'
  };

  function selectPerfil(atual, attrs) {
    return `<select ${attrs || ''}>${PERFIS.map(p => `<option${p === atual ? ' selected' : ''}>${p}</option>`).join('')}</select>`;
  }

  function abaUsuarios() {
    const eu = P3.state.usuario.email;
    const lista = dados.usuarios.slice().sort((a, b) => (b.ativo - a.ativo) || PERFIS.indexOf(a.perfil) - PERFIS.indexOf(b.perfil) || String(a.nome || a.email).localeCompare(b.nome || b.email));
    const ativos = lista.filter(u => u.ativo).length;
    return `
      <form class="painel form-linha" id="ad-novo">
        <div class="painel-cab"><h2>Liberar acesso</h2><span class="texto-3">A pessoa entra com a própria Conta Google</span></div>
        <div class="grade-novo">
          <label class="campo"><span>E-mail Google</span><input type="email" name="email" required placeholder="nome@gmail.com"></label>
          <label class="campo"><span>Nome de exibição</span><input name="nome" placeholder="Ex.: Sgt. Silva"></label>
          <label class="campo"><span>Perfil</span>${selectPerfil('Operador', 'name="perfil"')}</label>
          <button class="btn btn-primario" type="submit">${ICON('plus', 16)} Adicionar</button>
        </div>
        <p class="texto-3 perfis-ajuda">${PERFIS.map(p => `<b>${p}:</b> ${DESC[p]}`).join(' · ')}</p>
      </form>

      <section class="painel">
        <header class="painel-cab"><h2>Usuários</h2><span class="texto-3">${ativos} ativos de ${lista.length}</span></header>
        <div class="tabela-usuarios">
          ${lista.map(u => `
          <div class="usuario-linha${u.ativo ? '' : ' inativo'}" data-email="${esc(u.email)}">
            ${P3.avatar(u, 36)}
            <div class="usuario-dados"><strong>${esc(u.nome || '—')}${u.email === eu ? ' <span class="selo">você</span>' : ''}</strong><span>${esc(u.email)}</span></div>
            <div class="usuario-acesso texto-3">${u.ultimoAcesso ? 'Último acesso ' + esc(P3.fmtDataHora(u.ultimoAcesso)) : 'Nunca acessou'}</div>
            ${selectPerfil(u.perfil, `class="select-compacto" data-perfil${u.email === eu ? ' disabled' : ''}`)}
            <label class="interruptor" title="${u.ativo ? 'Ativo' : 'Inativo'}"><input type="checkbox" data-ativo${u.ativo ? ' checked' : ''}${u.email === eu ? ' disabled' : ''}><span></span><em>${u.ativo ? 'Ativo' : 'Inativo'}</em></label>
          </div>`).join('')}
        </div>
      </section>`;
  }

  function abaSolicitacoes() {
    if (!dados.solicitacoes.length) {
      return `<div class="vazio vazio-grande"><div class="vazio-ico">${ICON('caixa', 24)}</div><h2>Nenhuma solicitação pendente</h2>
        <p class="texto-2">Quando alguém não cadastrado entra com a Conta Google, o pedido de acesso aparece aqui para você aprovar ou recusar.</p></div>`;
    }
    return `<div class="solicitacoes">${dados.solicitacoes.map(s => `
      <article class="painel solicitacao" data-email="${esc(s.email)}">
        <div class="solicitacao-topo">${P3.avatar(s, 44)}<div><strong>${esc(s.nome || s.email)}</strong><span>${esc(s.email)}</span>
        <span class="texto-3">Pediu acesso em ${esc(P3.fmtDataHora(s.dataHora))}</span></div></div>
        <div class="solicitacao-acoes">
          ${selectPerfil('Consultor', 'class="select-compacto" data-perfil-sol')}
          <button class="btn" data-recusar>Recusar</button>
          <button class="btn btn-primario" data-aprovar>${ICON('check', 16)} Aprovar</button>
        </div>
      </article>`).join('')}</div>`;
  }

  function abaAuditoria() {
    return `<section class="painel"><header class="painel-cab"><h2>Últimas ações</h2><span class="texto-3">${dados.auditoria.length} registros</span></header>
      <div class="auditoria">${dados.auditoria.map(a => `
        <div class="aud-linha"><span class="aud-data">${esc(P3.fmtDataHora(a.dataHora))}</span>
        <span class="aud-acao">${esc(a.acao)}</span><span class="aud-resumo">${esc(a.resumo)}</span>
        <span class="aud-usuario texto-3">${esc(a.usuario)}</span></div>`).join('') || '<div class="vazio">Sem registros.</div>'}
      </div></section>`;
  }

  function desenhar(el) {
    const n = dados.solicitacoes.length;
    P3.state.solicitacoesPendentes = n;
    P3.atualizarBadges();
    const abas = [['usuarios', 'Usuários', 'usuarios'], ['solicitacoes', 'Solicitações', 'caixa'], ['auditoria', 'Auditoria', 'historico']];
    el.innerHTML = `
      <div class="abas">${abas.map(([id, rot, ico]) => `<button class="aba${aba === id ? ' ativa' : ''}" data-aba="${id}">${ICON(ico, 16)} ${rot}${id === 'solicitacoes' && n ? ` <b class="badge">${n}</b>` : ''}</button>`).join('')}</div>
      <div class="admin-corpo">${aba === 'usuarios' ? abaUsuarios() : aba === 'solicitacoes' ? abaSolicitacoes() : abaAuditoria()}</div>`;

    $$('[data-aba]', el).forEach(b => b.onclick = () => { aba = b.dataset.aba; desenhar(el); });

    const novo = $('#ad-novo', el);
    if (novo) novo.onsubmit = async ev => {
      ev.preventDefault();
      const f = novo.elements;
      await executar(el, 'usuario.salvar', { email: f.email.value.trim(), nome: f.nome.value.trim(), perfil: f.perfil.value, ativo: true }, 'Acesso liberado para ' + f.email.value.trim() + '.');
    };

    $$('.usuario-linha', el).forEach(linha => {
      const email = linha.dataset.email;
      const u = dados.usuarios.find(x => x.email === email);
      const sel = $('[data-perfil]', linha), chk = $('[data-ativo]', linha);
      const salvar = () => executar(el, 'usuario.salvar', { email, nome: u.nome, perfil: sel.value, ativo: chk.checked },
        `${u.nome || email}: ${sel.value}${chk.checked ? '' : ' (inativo)'}.`);
      sel.onchange = salvar;
      chk.onchange = salvar;
    });

    $$('.solicitacao', el).forEach(card => {
      const email = card.dataset.email;
      $('[data-aprovar]', card).onclick = () => {
        const perfil = $('[data-perfil-sol]', card).value;
        executar(el, 'solicitacao.aprovar', { email, perfil }, `${email} aprovado como ${perfil}.`);
      };
      $('[data-recusar]', card).onclick = async () => {
        if (await P3.confirmar('Recusar acesso?', `${email} não poderá entrar no sistema. Se tentar de novo, um novo pedido aparecerá aqui.`, 'Recusar', true)) {
          executar(el, 'solicitacao.recusar', { email }, 'Solicitação recusada.');
        }
      };
    });
  }

  async function executar(el, acao, payload, msg) {
    $$('button, select, input', el).forEach(x => { x.disabled = true; });
    try {
      dados = await P3_API.call(acao, payload);
      P3.toast(msg);
    } catch (e) { P3.falha(e); }
    desenhar(el);
  }

  P3.views.admin = async function (el) {
    P3.definirTitulo('Administração', 'Controle de acesso e registros do sistema');
    el.innerHTML = `<div class="abas"><div class="skeleton" style="height:36px;width:320px"></div></div>
      <div class="skeleton" style="height:140px;margin-bottom:16px"></div><div class="skeleton" style="height:320px"></div>`;
    try {
      dados = await P3_API.call('admin.dados');
      if (location.hash.indexOf('#/admin') === 0 || !location.hash) desenhar(el);
    } catch (e) {
      P3.falha(e);
      el.innerHTML = `<div class="vazio vazio-grande"><h2>Não foi possível carregar</h2><p class="texto-2">${esc(e.message)}</p></div>`;
    }
  };
})();
