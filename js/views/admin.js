/* Administração: usuários, solicitações de acesso, colunas do Kanban e auditoria. */
(function () {
  const { esc, $, $$ } = P3;
  let aba = 'usuarios';
  let dados = null;
  let colunas = null, editCol = null;

  const PERFIS = ['Administrador', 'Operador', 'Consultor'];
  const DESC = {};
  (P3.PERFIS || []).forEach(p => { DESC[p.id] = `${p.quem} — ${p.faz.charAt(0).toLowerCase() + p.faz.slice(1)}`; });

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
        <ul class="texto-3 perfis-ajuda">${PERFIS.map(p => `<li><b>${p}:</b> ${esc(DESC[p] || '')}</li>`).join('')}</ul>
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

  function abaColunas() {
    if (!colunas) return '<div class="skeleton" style="height:320px"></div>';
    const PAL = P3.paletaCores;
    const linha = (c, i) => editCol === c.id ? `
      <form class="col-linha editando" data-id="${esc(c.id)}">
        <input class="etq-nome-inp" name="nome" value="${esc(c.nome)}" maxlength="40" required autofocus>
        ${PAL.html('cor_' + c.id, c.cor)}
        <div class="etq-acoes"><button type="button" class="btn btn-pequeno" data-cancelar>Cancelar</button><button class="btn btn-primario btn-pequeno">Salvar</button></div>
      </form>` : `
      <div class="col-linha${c.ativa ? '' : ' inativo'}" data-id="${esc(c.id)}">
        <div class="col-ordem">
          <button class="btn-icone" data-subir title="Subir"${i === 0 ? ' disabled' : ''}>${ICON('cima', 16)}</button>
          <button class="btn-icone" data-descer title="Descer"${i === colunas.length - 1 ? ' disabled' : ''}>${ICON('baixo', 16)}</button>
        </div>
        <span class="etq-amostra" style="background:${esc(c.cor)}"></span>
        <span class="etq-nome"><strong>${esc(c.nome)}</strong><span class="texto-3">${c.qtd ? `${c.qtd} ${c.qtd === 1 ? 'demanda' : 'demandas'}` : 'Vazia'}</span></span>
        <label class="interruptor" title="Demandas nesta coluna contam como concluídas e ficam visíveis ao Consultor"><input type="checkbox" data-conclusao${c.conclusao ? ' checked' : ''}><span></span><em>Conclusão</em></label>
        <label class="interruptor" title="${c.ativa ? 'Ativa' : 'Inativa'}"><input type="checkbox" data-ativa${c.ativa ? ' checked' : ''}><span></span><em>${c.ativa ? 'Ativa' : 'Inativa'}</em></label>
        <button class="btn-icone" data-editar title="Renomear / cor">${ICON('lapis', 16)}</button>
      </div>`;
    return `
      <form class="painel form-linha" id="col-nova">
        <div class="painel-cab"><h2>Nova coluna</h2><span class="texto-3">Entra no fim do quadro; depois ajuste a posição</span></div>
        <div class="etq-nova-corpo">
          <label class="campo"><span>Nome</span><input name="nome" maxlength="40" required placeholder="Ex.: Aguardando efetivo"></label>
          <div class="campo"><span>Cor</span>${PAL.html('cor_col_nova', '#0891b2')}</div>
          <button class="btn btn-primario" type="submit">${ICON('plus', 16)} Adicionar</button>
        </div>
      </form>
      <section class="painel">
        <header class="painel-cab"><h2>Colunas do Kanban</h2><span class="texto-3">Ordem da esquerda para a direita</span></header>
        <div class="etq-lista">${colunas.map(linha).join('')}</div>
      </section>
      <p class="texto-3 etq-ajuda">${ICON('alerta', 14)}<span>Para desativar uma coluna, mova antes as demandas dela. Mantenha pelo menos uma coluna de <b>conclusão</b> ativa: é por ela que o Consultor vê as demandas concluídas.</span></p>`;
  }

  function ligarColunas(el) {
    const PAL = P3.paletaCores;
    if (!colunas) {
      P3_API.call('colunas.listar').then(r => { colunas = r; if (aba === 'colunas') desenhar(el); }).catch(P3.falha);
      return;
    }
    PAL.ligar(el);
    const nova = $('#col-nova', el);
    nova.onsubmit = ev => {
      ev.preventDefault();
      const nome = nova.elements.nome.value.trim();
      executarCol(el, 'coluna.salvar', { nome, cor: PAL.valor(nova, 'cor_col_nova'), ativa: true, conclusao: false }, `Coluna "${nome}" criada.`);
    };
    $$('.col-linha', el).forEach(l => {
      const c = colunas.find(x => x.id === l.dataset.id);
      const i = colunas.indexOf(c);
      if (l.tagName === 'FORM') {
        $('[autofocus]', l).focus();
        $('[data-cancelar]', l).onclick = () => { editCol = null; desenhar(el); };
        l.onsubmit = ev => {
          ev.preventDefault();
          executarCol(el, 'coluna.salvar', Object.assign({}, c, { nome: l.elements.nome.value.trim(), cor: PAL.valor(l, 'cor_' + c.id) }), 'Coluna atualizada.');
        };
        return;
      }
      const reordenar = passo => {
        const ids = colunas.map(x => x.id);
        ids.splice(i, 1); ids.splice(i + passo, 0, c.id);
        executarCol(el, 'colunas.reordenar', { ids }, 'Ordem das colunas atualizada.');
      };
      $('[data-subir]', l).onclick = () => reordenar(-1);
      $('[data-descer]', l).onclick = () => reordenar(1);
      $('[data-editar]', l).onclick = () => { editCol = c.id; desenhar(el); };
      $('[data-ativa]', l).onchange = ev => executarCol(el, 'coluna.salvar', Object.assign({}, c, { ativa: ev.target.checked }),
        `"${c.nome}" ${ev.target.checked ? 'ativada' : 'desativada'}.`);
      $('[data-conclusao]', l).onchange = ev => executarCol(el, 'coluna.salvar', Object.assign({}, c, { conclusao: ev.target.checked }),
        `"${c.nome}" ${ev.target.checked ? 'agora é' : 'deixou de ser'} coluna de conclusão.`);
    });
  }

  async function executarCol(el, acao, payload, msg) {
    $$('button, select, input', $('.admin-corpo', el)).forEach(x => { x.disabled = true; });
    try {
      colunas = await P3_API.call(acao, payload);
      P3.state.colunas = colunas.filter(c => c.ativa).map(c => ({ id: c.id, nome: c.nome, ordem: c.ordem, cor: c.cor, conclusao: c.conclusao }));
      editCol = null;
      P3.toast(msg);
    } catch (e) { P3.falha(e); }
    desenhar(el);
  }

  /* ---------- Sistema: backup e Google Agenda ---------- */
  let sistema = null;
  function abaSistema() {
    if (!sistema) return '<div class="skeleton" style="height:120px;margin-bottom:16px"></div><div class="skeleton" style="height:220px"></div>';
    const s = sistema;
    if (!s.instalado && !s.backups.length) {
      return `<div class="aviso">${ICON('alerta', 16)}<div><strong>Integrações ainda não instaladas</strong><br>
        No editor do Apps Script, execute a função <b>instalarFase4</b> uma vez e autorize o acesso ao Google Agenda.
        Ela cria a agenda “Agenda - Sistema P/3 14º BPM”, a pasta de backups e o backup diário automático.</div></div>`;
    }
    return `<div class="sis-cards">
        <section class="painel sis-card">
          <header class="painel-cab"><h2>${ICON('banco', 16)} Backup da planilha</h2>
            <span class="selo ${s.automatico ? 'selo-verde' : 'selo-ambar'}">${s.automatico ? 'Automático ligado' : 'Automático desligado'}</span></header>
          <div class="painel-pad">
            <p class="texto-2">${s.automatico ? `Uma cópia completa da planilha é feita todo dia entre ${s.hora}h e ${s.hora + 1}h.` : 'O backup diário não está agendado. Execute instalarFase4 no editor para ligar.'}
              Cópias com mais de ${s.dias} dias vão para a lixeira automaticamente.</p>
            <div class="sis-linha"><span class="texto-3">Último backup</span><strong>${s.ultimo ? esc(P3.fmtDataHora(s.ultimo)) : '—'}</strong></div>
            <div class="sis-acoes"><button class="btn btn-primario" id="sis-backup">${ICON('banco', 16)} Fazer backup agora</button>
              ${s.pastaUrl ? `<a class="btn" href="${esc(s.pastaUrl)}" target="_blank" rel="noopener">${ICON('externo', 16)} Abrir pasta no Drive</a>` : ''}</div>
          </div>
        </section>
        <section class="painel sis-card">
          <header class="painel-cab"><h2>${ICON('agenda', 16)} Google Agenda</h2>
            <span class="selo ${s.agenda ? 'selo-verde' : 'selo-ambar'}">${s.agenda ? 'Sincronizando' : 'Desligado'}</span></header>
          <div class="painel-pad">
            ${s.agenda ? `<p class="texto-2">Demandas e reuniões prévias são enviadas automaticamente para a agenda <b>${esc(s.agenda.nome)}</b> ao cadastrar, editar, mover, excluir ou restaurar.</p>
              <p class="texto-3">Para a equipe ver no celular, compartilhe essa agenda no Google Agenda (Configurações da agenda → Compartilhar com pessoas específicas).</p>
              <div class="sis-acoes"><a class="btn" href="${esc(s.agenda.url)}" target="_blank" rel="noopener">${ICON('externo', 16)} Abrir no Google Agenda</a></div>`
              : '<p class="texto-2">Execute <b>instalarFase4</b> no editor do Apps Script para criar a agenda.</p>'}
          </div>
        </section>
      </div>
      <section class="painel">
        <header class="painel-cab"><h2>Backups recentes</h2><span class="texto-3">${s.backups.length} ${s.backups.length === 1 ? 'cópia' : 'cópias'}</span></header>
        ${s.backups.length ? `<div class="doc-lista">${s.backups.map(b => `<div class="doc-linha">
          <span class="arq-ico arq-planilha">${ICON('banco', 18)}</span>
          <span class="doc-nome"><strong>${esc(b.nome)}</strong><span class="texto-3">${esc(P3.fmtDataHora(b.data))}</span></span>
          <a class="btn-icone" href="${esc(b.url)}" target="_blank" rel="noopener" title="Abrir cópia no Google Planilhas">${ICON('externo', 16)}</a></div>`).join('')}</div>`
          : `<div class="vazio">${ICON('banco', 18)}<span>Nenhum backup ainda.</span></div>`}
      </section>
      <p class="texto-3 etq-ajuda">${ICON('alerta', 14)}<span>Para restaurar, abra a cópia desejada, confira os dados e copie as abas para a planilha principal (ou peça ajuda à P/3 antes).</span></p>`;
  }

  function ligarSistema(el) {
    if (!sistema) {
      P3_API.call('sistema.dados').then(r => { sistema = r; if (aba === 'sistema') desenhar(el); })
        .catch(e => { P3.falha(e); sistema = { instalado: false, backups: [] }; if (aba === 'sistema') desenhar(el); });
      return;
    }
    const b = $('#sis-backup', el);
    if (b) b.onclick = async () => {
      b.disabled = true; b.innerHTML = P3.spinner() + ' Copiando planilha…';
      try { sistema = await P3_API.call('backup.agora'); P3.toast('Backup concluído.'); }
      catch (e) { P3.falha(e); }
      desenhar(el);
    };
  }

  function desenhar(el) {
    const n = dados.solicitacoes.length;
    P3.state.solicitacoesPendentes = n;
    P3.atualizarBadges();
    const abas = [['usuarios', 'Usuários', 'usuarios'], ['solicitacoes', 'Solicitações', 'caixa'], ['colunas', 'Colunas', 'colunas'], ['auditoria', 'Auditoria', 'historico'], ['sistema', 'Backup e agenda', 'banco']];
    el.innerHTML = `
      <div class="abas">${abas.map(([id, rot, ico]) => `<button class="aba${aba === id ? ' ativa' : ''}" data-aba="${id}">${ICON(ico, 16)} ${rot}${id === 'solicitacoes' && n ? ` <b class="badge">${n}</b>` : ''}</button>`).join('')}</div>
      <div class="admin-corpo">${aba === 'usuarios' ? abaUsuarios() : aba === 'solicitacoes' ? abaSolicitacoes() : aba === 'colunas' ? abaColunas() : aba === 'sistema' ? abaSistema() : abaAuditoria()}</div>`;

    $$('[data-aba]', el).forEach(b => b.onclick = () => { aba = b.dataset.aba; desenhar(el); });
    if (aba === 'colunas') ligarColunas(el);
    if (aba === 'sistema') ligarSistema(el);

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
      colunas = null; editCol = null; sistema = null;
      dados = await P3_API.call('admin.dados');
      if (location.hash.indexOf('#/admin') === 0 || !location.hash) desenhar(el);
    } catch (e) {
      P3.falha(e);
      el.innerHTML = `<div class="vazio vazio-grande"><h2>Não foi possível carregar</h2><p class="texto-2">${esc(e.message)}</p></div>`;
    }
  };
})();
