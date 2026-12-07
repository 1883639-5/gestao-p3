/* Administração: usuários, solicitações de acesso, colunas do Kanban, auditoria, backup, desempenho e espaço (Supabase). */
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

  /* Seção do usuário (v6.6): só aparece quando o servidor manda a lista (Supabase). */
  const secoes = () => (dados && dados.secoes) || null;
  function selectSecao(atual, attrs, vazio) {
    return `<select ${attrs || ''}>${vazio ? `<option value="">${vazio}</option>` : ''}${secoes().map(s => `<option${s === atual ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
  }
  const comSecao = (nome, secao) => secao ? `${nome} – ${secao}` : nome;

  function abaUsuarios() {
    const eu = P3.state.usuario.email;
    const lista = dados.usuarios.slice().sort((a, b) => (b.ativo - a.ativo) || PERFIS.indexOf(a.perfil) - PERFIS.indexOf(b.perfil) || String(a.nome || a.email).localeCompare(b.nome || b.email));
    const ativos = lista.filter(u => u.ativo).length;
    return `
      <form class="painel form-linha" id="ad-novo">
        <div class="painel-cab"><h2>Liberar acesso</h2><span class="texto-3">A pessoa entra com o próprio e-mail (de preferência o institucional)</span></div>
        <div class="grade-novo grade-novo-4${secoes() ? ' grade-novo-5' : ''}">
          <label class="campo"><span>Nome completo</span><input name="nome" maxlength="120" placeholder="Ex.: João da Silva Santos"></label>
          <label class="campo"><span>E-mail</span><input type="email" name="email" required placeholder="usuario@pm.pr.gov.br"></label>
          <label class="campo"><span>Nome de guerra</span><input name="nomeGuerra" maxlength="40" placeholder="Ex.: Silva"></label>
          <label class="campo"><span>Tipo de usuário</span>${selectPerfil('Operador', 'name="perfil"')}</label>
          ${secoes() ? `<label class="campo"><span>Seção</span>${selectSecao('', 'name="secao" required', 'Escolha…')}</label>` : ''}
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
            <div class="usuario-dados"><strong>${esc(comSecao(P3.nomeExibicao(u) || '—', u.secao))}${secoes() && !u.secao ? ' <span class="selo selo-ambar" title="Defina a seção em Editar">sem seção</span>' : ''}${u.nomeGuerra ? '' : ' <span class="selo selo-ambar" title="Sem nome de guerra: a saudação usa o primeiro nome">sem nome de guerra</span>'}${u.email === eu ? ' <span class="selo">você</span>' : ''}</strong>
              <span>${esc(u.nome || '—')}</span><span class="texto-3">${esc(u.email)}</span></div>
            <div class="usuario-acesso texto-3">${u.ultimoAcesso ? 'Último acesso ' + esc(P3.fmtDataHora(u.ultimoAcesso)) : 'Nunca acessou'}${u.termosEm ? '<br>Termos aceitos ' + esc(P3.fmtData(u.termosEm)) : '<br>Termos ainda não aceitos'}</div>
            <button class="btn-icone" data-editar-u title="Editar nome, nome de guerra${secoes() ? ' e seção' : ''}">${ICON('lapis', 16)}</button>
            <button class="btn-icone" data-hist title="Histórico deste usuário">${ICON('historico', 16)}</button>
            ${selectPerfil(u.perfil, `class="select-compacto" data-perfil${u.email === eu ? ' disabled' : ''}`)}
            <label class="interruptor" title="${u.ativo ? 'Ativo' : 'Inativo'}"><input type="checkbox" data-ativo${u.ativo ? ' checked' : ''}${u.email === eu ? ' disabled' : ''}><span></span><em>${u.ativo ? 'Ativo' : 'Inativo'}</em></label>
          </div>`).join('')}
        </div>
      </section>`;
  }

  function abaSolicitacoes() {
    if (!dados.solicitacoes.length) {
      return `<div class="vazio vazio-grande"><div class="vazio-ico">${ICON('caixa', 24)}</div><h2>Nenhuma solicitação pendente</h2>
        <p class="texto-2">Quando alguém sem acesso entra com o e-mail e preenche o pedido (nome completo, nome de guerra e função), ele aparece aqui. Você mantém a função pedida ou escolhe outra antes de aprovar.</p></div>`;
    }
    return `<div class="solicitacoes">${dados.solicitacoes.map(s => `
      <article class="painel solicitacao" data-email="${esc(s.email)}">
        <div class="solicitacao-topo">${P3.avatar(s, 44)}<div><strong>${esc(s.nomeGuerra || s.nome || s.email)}</strong><span>${esc(s.nome || '')}</span><span>${esc(s.email)}</span>
        <span class="texto-3">Pediu acesso em ${esc(P3.fmtDataHora(s.dataHora))} · função pedida: <b>${esc(s.perfilSolicitado || '—')}</b>${s.secaoSolicitada ? ` · seção: <b>${esc(s.secaoSolicitada)}</b>` : ''}</span></div></div>
        <div class="solicitacao-acoes">
          <label class="sol-perfil"><span class="texto-3">Liberar como</span>${selectPerfil(s.perfilSolicitado || 'Consultor', 'class="select-compacto" data-perfil-sol')}</label>
          ${secoes() ? `<label class="sol-perfil"><span class="texto-3">Seção</span>${selectSecao(s.secaoSolicitada, 'class="select-compacto" data-secao-sol', s.secaoSolicitada ? '' : 'Escolha…')}</label>` : ''}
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

  /* ---------- Sistema: backup ---------- */
  let sistema = null;
  function abaSistema() {
    if (!sistema) return '<div class="skeleton" style="height:120px;margin-bottom:16px"></div><div class="skeleton" style="height:220px"></div>';
    const s = sistema, sup = P3_API.supabase;
    if (s.erro) {
      return `<div class="aviso">${ICON('alerta', 16)}<div><strong>Não foi possível abrir o backup</strong><br>${esc(s.erro)}</div></div>
        <div class="sis-acoes" style="margin-top:12px"><button class="btn" id="sis-tentar">Tentar de novo</button></div>`;
    }
    if (!s.instalado && !s.backups.length) {
      return `<div class="aviso">${ICON('alerta', 16)}<div><strong>Backup automático ainda não instalado</strong><br>
        ${sup ? 'No editor do Apps Script da ponte, execute a função <b>instalarPonte</b> uma vez. Ela cria as pastas no Drive e o backup diário automático.'
          : 'No editor do Apps Script, execute a função <b>instalarFase4</b> uma vez. Ela cria a pasta de backups e o backup diário automático.'}</div></div>`;
    }
    return `<section class="painel sis-card">
          <header class="painel-cab"><h2>${ICON('banco', 16)} ${sup ? 'Backup dos dados' : 'Backup da planilha'}</h2>
            <span class="selo ${s.automatico ? 'selo-verde' : 'selo-ambar'}">${s.automatico ? 'Automático ligado' : 'Automático desligado'}</span></header>
          <div class="painel-pad">
            <p class="texto-2">${s.automatico ? (sup ? `Uma cópia das tabelas é feita todo dia entre ${s.hora}h e ${s.hora + 1}h numa planilha no Google Drive, e os arquivos novos também são copiados.` : `Uma cópia completa da planilha é feita todo dia entre ${s.hora}h e ${s.hora + 1}h.`) : `O backup diário não está agendado. Execute ${sup ? 'instalarPonte' : 'instalarFase4'} no editor para ligar.`}
              Cópias com mais de ${s.dias} dias vão para a lixeira automaticamente.</p>
            <div class="sis-linha"><span class="texto-3">Último backup</span><strong>${s.ultimo ? esc(P3.fmtDataHora(s.ultimo)) : '—'}</strong></div>
            <div class="sis-acoes"><button class="btn btn-primario" id="sis-backup">${ICON('banco', 16)} Fazer backup agora</button>
              ${s.pastaUrl ? `<a class="btn" href="${esc(s.pastaUrl)}" target="_blank" rel="noopener">${ICON('externo', 16)} Abrir pasta no Drive</a>` : ''}</div>
          </div>
        </section>
      <section class="painel">
        <header class="painel-cab"><h2>Backups recentes</h2><span class="texto-3">${s.backups.length} ${s.backups.length === 1 ? 'cópia' : 'cópias'}</span></header>
        ${s.backups.length ? `<div class="doc-lista">${s.backups.map(b => `<div class="doc-linha">
          <span class="arq-ico arq-planilha">${ICON('banco', 18)}</span>
          <span class="doc-nome"><strong>${esc(b.nome)}</strong><span class="texto-3">${esc(P3.fmtDataHora(b.data))}</span></span>
          <a class="btn-icone" href="${esc(b.url)}" target="_blank" rel="noopener" title="Abrir cópia no Google Planilhas">${ICON('externo', 16)}</a></div>`).join('')}</div>`
          : `<div class="vazio">${ICON('banco', 18)}<span>Nenhum backup ainda.</span></div>`}
      </section>
      <p class="texto-3 etq-ajuda">${ICON('alerta', 14)}<span>${sup ? 'Para restaurar, abra a cópia desejada e confira os dados. Peça ajuda à P/3 antes de restaurar qualquer coisa: a restauração é feita no banco, não pelo site.' : 'Para restaurar, abra a cópia desejada, confira os dados e copie as abas para a planilha principal (ou peça ajuda à P/3 antes). Depois de mexer na planilha à mão, execute <b>limparCacheSistema</b> no editor.'}</span></p>`;
  }

  /* ---------- Espaço (Supabase, v6.6 etapa 7a) ---------- */
  let espaco = null, mesesEspaco = 12, zero12 = false, relogioEspaco = null;
  let demo = null;   // {teste, permitido} — só no ambiente de teste (v6.6 etapa 8)
  const corUso = p => p <= 70 ? 'verde' : p <= 85 ? 'ambar' : 'vermelho';
  const fmtBytes = b => b >= 1073741824 ? (b / 1073741824).toFixed(2).replace('.', ',') + ' GB' : P3.tamanhoArq(b);
  const fmtPct = p => p.toFixed(1).replace('.', ',') + '%';

  function barraUso(rotulo, usados, limite) {
    const pct = limite ? usados / limite * 100 : 0;
    return `<div class="uso">
      <div class="uso-topo"><span>${rotulo}</span><strong>${fmtBytes(usados)} de ${fmtBytes(limite)} · ${fmtPct(pct)}</strong></div>
      <div class="uso-barra" role="progressbar" aria-label="${rotulo}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span class="uso-${corUso(pct)}" style="width:${Math.min(100, pct)}%"></span></div>
    </div>`;
  }

  function abaEspaco() {
    if (!espaco) return '<div class="skeleton" style="height:140px;margin-bottom:16px"></div><div class="skeleton" style="height:220px"></div>';
    if (espaco.erro) return `<div class="vazio vazio-grande"><h2>Não foi possível medir o espaço</h2><p class="texto-2">${esc(espaco.erro)}</p>
      <button class="btn" id="esp-tentar">Tentar de novo</button></div>`;
    const e = espaco, a = e.antigos, tr = e.trafego;
    let ref = '';
    try { ref = new URL(window.P3_CONFIG.SUPABASE_URL).host.split('.')[0]; } catch (x) { ref = ''; }
    const totalAntigos = a.anexos.n + a.escalas.n;
    const tf = e.transferencia, cp = e.copias;
    const andando = !!tf && !tf.terminadoEm;
    const blocoTransferencia = andando
      ? `<div class="uso" id="esp-andamento">
          <div class="uso-topo"><span>Transferindo para o Google Drive</span><strong>${tf.feitos} de ${tf.feitos + tf.restantes} arquivos</strong></div>
          <div class="uso-barra" role="progressbar" aria-label="Transferência para o Google Drive" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(tf.feitos / Math.max(1, tf.feitos + tf.restantes) * 100)}"><span class="uso-verde" style="width:${Math.min(100, tf.feitos / Math.max(1, tf.feitos + tf.restantes) * 100)}%"></span></div>
        </div>
        <p class="texto-3">Continua sozinha, mesmo que você feche a página. Esta tela se atualiza a cada poucos segundos.</p>
        <div class="sis-acoes"><button class="btn" id="esp-atualizar">Atualizar</button>
          <button class="btn" id="esp-continuar" title="Use se o andamento parou: retoma a transferência de onde ficou">Continuar agora</button></div>`
      : (totalAntigos ? `<button class="btn btn-primario" id="esp-transferir">${ICON('externo', 16)} Transferir para o Google Drive</button>` : '');
    const ultimaTransferencia = tf && tf.terminadoEm
      ? `<p class="texto-2">Última transferência em ${esc(P3.fmtDataHora(tf.terminadoEm))}: ${tf.feitos} ${tf.feitos === 1 ? 'arquivo' : 'arquivos'} (${fmtBytes(tf.bytes)}).${tf.falhas ? ` <strong>${tf.falhas} ${tf.falhas === 1 ? 'não foi transferido' : 'não foram transferidos'}</strong>${tf.ultimoErro ? ': ' + esc(tf.ultimoErro) : ''}.` : ''}</p>` : '';
    const prazos = zero12 || a.meses !== 12
      ? `<div class="uso-prazos"><span class="texto-3">Prazo:</span>${[12, 9, 6].filter(m => m === 12 || zero12).map(m => `<button class="btn btn-pequeno${a.meses === m ? ' btn-primario' : ''}" data-meses="${m}">${m} meses</button>`).join('')}</div>` : '';
    return `
      <section class="painel sis-card">
        <header class="painel-cab"><h2>${ICON('banco', 16)} Espaço no Supabase</h2><span class="texto-3">plano gratuito</span></header>
        <div class="painel-pad">
          ${barraUso('Arquivos', e.arquivos.usados, e.arquivos.limite)}
          ${barraUso('Banco de dados', e.banco.usados, e.banco.limite)}
          <p class="texto-3 etq-ajuda">${ICON('alerta', 14)}<span>Verde até 70%, amarelo até 85%, vermelho acima. A partir de 70% a tela Hoje avisa o Administrador.</span></p>
        </div>
      </section>
      <section class="painel sis-card">
        <header class="painel-cab"><h2>${ICON('velocidade', 16)} Tráfego deste mês (estimativa)</h2><span class="texto-3">${esc(tr.mes)}</span></header>
        <div class="painel-pad">
          ${barraUso('Arquivos abertos e enviados pelo sistema', tr.baixadosBytes + tr.enviadosBytes, tr.limite)}
          <div class="sis-linha"><span class="texto-3">Abertos</span><strong>${tr.baixados} · ${fmtBytes(tr.baixadosBytes)}</strong></div>
          <div class="sis-linha"><span class="texto-3">Enviados</span><strong>${tr.enviados} · ${fmtBytes(tr.enviadosBytes)}</strong></div>
          <p class="texto-3 etq-ajuda">${ICON('alerta', 14)}<span>Só conta os arquivos abertos e enviados pelo sistema. O número exato está no painel do Supabase.
            ${ref ? `<a href="https://supabase.com/dashboard/project/${encodeURIComponent(ref)}/usage" target="_blank" rel="noopener">Abrir o painel do Supabase</a>` : ''}</span></p>
        </div>
      </section>
      <section class="painel">
        <header class="painel-cab"><h2>Arquivos com mais de ${a.meses} meses</h2><span class="texto-3">anexos de demandas concluídas e escalas</span></header>
        <div class="painel-pad">
          <div class="sis-linha"><span class="texto-3">Anexos</span><strong>${a.anexos.n} · ${fmtBytes(a.anexos.bytes)}</strong></div>
          <div class="sis-linha"><span class="texto-3">Escalas</span><strong>${a.escalas.n} · ${fmtBytes(a.escalas.bytes)}</strong></div>
          <p class="texto-2">${totalAntigos ? `Depois da transferência, os arquivos ocupariam ${fmtBytes(a.depois)}.` : `Nenhum arquivo com mais de ${a.meses} meses.`}</p>
          ${prazos}
          ${blocoTransferencia}
          ${ultimaTransferencia}
          <p class="texto-3 etq-ajuda">${ICON('alerta', 14)}<span>Os arquivos transferidos continuam abrindo no sistema, só um pouco mais devagar: passam pelo Google Drive.</span></p>
        </div>
      </section>
      ${cp ? `<section class="painel sis-card">
        <header class="painel-cab"><h2>${ICON('banco', 16)} Cópia dos arquivos no Drive</h2><span class="texto-3">todo dia, entre 2h e 3h</span></header>
        <div class="painel-pad">
          <p class="texto-2">${cp.n ? `${cp.n} ${cp.n === 1 ? 'arquivo copiado' : 'arquivos copiados'} (${fmtBytes(cp.bytes)}), última cópia em ${esc(P3.fmtDataHora(cp.ultima))}.` : 'Nenhum arquivo copiado ainda.'}</p>
          <p class="texto-3 etq-ajuda">${ICON('alerta', 14)}<span>Os arquivos que estão no Supabase também são copiados para o Google Drive, como segurança. A cópia de um arquivo excluído fica 30 dias.</span></p>
        </div>
      </section>` : ''}
      <section class="painel">
        <header class="painel-cab"><h2>Arquivos sem uso</h2><span class="texto-3">envios que não terminaram ou arquivos que não foram apagados</span></header>
        <div class="painel-pad">
          <p class="texto-2">${e.orfaos.n ? `${e.orfaos.n} ${e.orfaos.n === 1 ? 'arquivo' : 'arquivos'} (${fmtBytes(e.orfaos.bytes)}) sem anexo nem escala.` : 'Nada para limpar.'}</p>
          ${e.orfaos.n ? `<button class="btn" id="esp-limpar">${ICON('lixo', 16)} Limpar</button>` : ''}
        </div>
      </section>`;
  }

  function ligarEspaco(el) {
    if (!espaco) {
      P3_API.call('admin.espaco', { meses: mesesEspaco }).then(r => {
        espaco = r;
        if (mesesEspaco === 12) zero12 = r.antigos.anexos.n + r.antigos.escalas.n === 0;
        if (aba === 'espaco') desenhar(el);
      }).catch(e => { P3.falha(e); espaco = { erro: e.message }; if (aba === 'espaco') desenhar(el); });
      return;
    }
    const t = $('#esp-tentar', el);
    if (t) t.onclick = () => { espaco = null; desenhar(el); };
    clearTimeout(relogioEspaco);
    if (espaco.transferencia && !espaco.transferencia.terminadoEm) {     // acompanha a transferência sem o usuário precisar clicar
      const atual = espaco;
      relogioEspaco = setTimeout(() => { if (aba === 'espaco' && espaco === atual) { espaco = null; desenhar(el); } }, 15000);
    }
    const at = $('#esp-atualizar', el);
    if (at) at.onclick = () => { espaco = null; desenhar(el); };
    const co = $('#esp-continuar', el);
    if (co) co.onclick = async () => {
      co.disabled = true; co.innerHTML = P3.spinner() + ' Continuando…';
      try { await P3_API.call('transferencia.iniciar', { meses: espaco.transferencia.meses }); P3.toast('Transferência retomada.'); } catch (e) { P3.falha(e); }
      espaco = null; desenhar(el);
    };
    const tr = $('#esp-transferir', el);
    if (tr) tr.onclick = async () => {
      const a = espaco.antigos, n = a.anexos.n + a.escalas.n;
      if (!await P3.confirmar('Transferir para o Google Drive?', `Transferir ${n} ${n === 1 ? 'arquivo' : 'arquivos'} (${fmtBytes(a.anexos.bytes + a.escalas.bytes)}) para o Google Drive? Eles continuarão abrindo, só mais devagar. A transferência continua sozinha, mesmo que você feche a página.`, 'Transferir')) return;
      tr.disabled = true; tr.innerHTML = P3.spinner() + ' Iniciando…';
      try {
        await P3_API.call('transferencia.iniciar', { meses: a.meses });
        P3.toast('Transferência iniciada.');
      } catch (e) { P3.falha(e); }
      espaco = null; desenhar(el);
    };
    $$('[data-meses]', el).forEach(b => b.onclick = () => { mesesEspaco = Number(b.dataset.meses); espaco = null; desenhar(el); });
    const l = $('#esp-limpar', el);
    if (l) l.onclick = async () => {
      const o = espaco.orfaos;
      if (!await P3.confirmar('Limpar arquivos sem uso?', `${o.n} ${o.n === 1 ? 'arquivo' : 'arquivos'} (${fmtBytes(o.bytes)}) que não pertencem a nenhum anexo nem escala serão apagados.`, 'Limpar', true)) return;
      l.disabled = true; l.innerHTML = P3.spinner() + ' Limpando…';
      try {
        const r = await P3_API.call('arquivos.limpar', {});
        P3.toast(r.n === 1 ? '1 arquivo apagado.' : r.n + ' arquivos apagados.');
      } catch (e) { P3.falha(e); }
      espaco = null; desenhar(el);
    };
  }

  /* ---------- Demonstração (só no ambiente de teste, v6.6 etapa 8) ---------- */
  function abaDemonstracao() {
    return `<section class="painel">
        <header class="painel-cab"><h2>${ICON('atualizar', 16)} Demonstração</h2><span class="texto-3">ambiente de teste</span></header>
        <div class="painel-pad">
          <p class="texto-2">Deixa o sistema pronto para uma instrução: apaga o que foi lançado e cria demandas, reuniões e comentários de exemplo com datas de hoje, além de lançamentos do Mapa Força para as duas próximas semanas.</p>
          <ul class="texto-2">
            <li><strong>Some:</strong> demandas (com comentários, anexos, ciências e reuniões), lançamentos do Mapa Força, auditoria, sugestões e bugs, pedidos de acesso pendentes.</li>
            <li><strong>Fica:</strong> usuários, etiquetas, colunas, grupos do Mapa Força, Documentos PMPR e escalas.</li>
          </ul>
          <button class="btn btn-perigo" id="demo-recarregar">${ICON('atualizar', 16)} Recarregar demonstração</button>
        </div>
      </section>`;
  }

  function ligarDemonstracao(el) {
    const b = $('#demo-recarregar', el);
    if (!b) return;
    b.onclick = async () => {
      if (!await P3.confirmar('Recarregar a demonstração?', 'Isto apaga todas as demandas, reuniões, comentários, anexos e lançamentos do Mapa Força e cria exemplos novos com datas de hoje. Usuários, etiquetas e documentos ficam. Continuar?', 'Recarregar', true)) return;
      b.disabled = true; b.innerHTML = P3.spinner() + ' Recarregando…';
      try {
        await P3_API.call('demo.recarregar', {});
        P3.toast('Demonstração recarregada.');
        if (P3.recarregar) await P3.recarregar(true);
      } catch (e) { P3.falha(e); }
      desenhar(el);
    };
  }

  /* ---------- Desempenho [v6.5.3] ---------- */
  let desempenho = null;
  const NOMES_ACAO = { bootstrap: 'Abrir / atualizar o sistema', login: 'Entrar', 'demanda.salvar': 'Salvar demanda', 'demanda.mover': 'Mover cartão',
    'demanda.arquivar': 'Arquivar demanda', 'comentario.salvar': 'Comentar', 'comentarios.listar': 'Abrir comentários', 'anexos.listar': 'Listar anexos',
    'anexo.enviar': 'Enviar anexo', 'arquivo.baixar': 'Abrir arquivo', 'admin.dados': 'Abrir Administração', 'escalas.listar': 'Abrir Escalas',
    'documentos.listar': 'Abrir Documentos', 'escala.enviar': 'Enviar escala', 'arquivo.reservar': 'Reservar envio de arquivo', 'arquivo.subir': 'Enviar arquivo (Storage)',
    'arquivo.confirmar': 'Confirmar envio de arquivo', 'arquivo.abrir': 'Abrir arquivo (Storage)', 'admin.espaco': 'Abrir Espaço', 'arquivos.limpar': 'Limpar arquivos sem uso', 'demo.estado': 'Verificar Demonstração', 'demo.recarregar': 'Recarregar demonstração', 'numeracao.listar': 'Abrir Numeração', 'documento.enviar': 'Enviar documento', 'sistema.dados': 'Abrir Backup', 'backup.agora': 'Fazer backup agora', 'transferencia.iniciar': 'Transferir arquivos para o Drive',
    'ponte.documento.enviar': 'Enviar documento (ponte do Drive)', 'ponte.arquivo.baixar': 'Abrir arquivo do Drive (ponte)', 'ponte.sistema.dados': 'Abrir Backup (ponte do Drive)', 'ponte.backup.agora': 'Fazer backup agora (ponte do Drive)', 'ponte.transferencia.iniciar': 'Transferir arquivos para o Drive (ponte)', 'reuniao.salvar': 'Salvar reunião', 'logout': 'Sair' };
  const nomeAcao = k => { const m = /^(.*?)( \((?:falhou|\dª tentativa)\))?$/.exec(k); return (NOMES_ACAO[m[1]] || m[1]) + (m[2] || ''); };
  const seg = ms => ms >= 1000 ? (ms / 1000).toFixed(1).replace('.', ',') + ' s' : ms + ' ms';
  const TIPOS_FALHA = { tempo: 'Sem resposta', corpo: 'Resposta parou no meio', rede: 'Sem conexão', resposta: 'Resposta inválida', andamento: 'Ainda em andamento' };
  /** Tentativas perdidas neste navegador (mais novas primeiro). [v6.5.7] */
  function painelFalhas() {
    const todas = P3_API.falhasNavegador().slice().reverse();
    const quando = h => { const d = new Date(h); return isNaN(d) ? '—' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
    return `<section class="painel" id="des-falhas">
        <header class="painel-cab"><h2>${ICON('alerta', 16)} Tentativas perdidas</h2><span class="texto-3">neste navegador · ${todas.length === 200 ? 'últimas 200' : todas.length}</span></header>
        ${todas.length ? `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Quando</th><th>Ação</th><th class="num-col">Tentativa</th><th>O que houve</th><th class="num-col">Esperou</th><th>Google executou?</th></tr></thead><tbody>
          ${todas.slice(0, 50).map(f => `<tr><td>${esc(quando(f.h))}</td><td>${esc(nomeAcao(f.a || ''))}</td><td class="num-col">${Number(f.n) || '—'}ª</td><td>${esc(TIPOS_FALHA[f.t] || f.t || '—')}${f.s && f.s !== 200 ? ' (' + Number(f.s) + ')' : ''}</td><td class="num-col">${seg(Number(f.ms) || 0)}</td><td>${f.x ? 'Sim, só a resposta se perdeu' : 'Não se sabe'}</td></tr>`).join('')}
        </tbody></table></div>${todas.length > 50 ? `<p class="texto-3 painel-pad">Mostrando as 50 mais recentes.</p>` : ''}` : `<div class="vazio">${ICON('check', 18)}<span>Nenhuma tentativa perdida.</span></div>`}
      </section>`;
  }
  function abaDesempenho() {
    if (!desempenho) return '<div class="skeleton" style="height:220px"></div>';
    const nav = P3_API.temposNavegador();
    const linhas = Object.keys(nav).map(k => ({ acao: k, n: nav[k][0], media: Math.round(nav[k][1] / nav[k][0]), max: nav[k][2], serv: Math.round(nav[k][3] / nav[k][0]) }))
      .sort((a, b) => b.media - a.media);
    const cor = ms => ms > 4000 ? 'selo-vermelho' : ms > 2000 ? 'selo-ambar' : 'selo-verde';
    return `<section class="painel">
        <header class="painel-cab"><h2>${ICON('velocidade', 16)} Tempo que você espera</h2><span class="texto-3">medido neste navegador · ${linhas.reduce((a, l) => a + l.n, 0)} ações</span></header>
        ${linhas.length ? `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Ação</th><th class="num-col">Vezes</th><th class="num-col">Média</th><th class="num-col">Maior</th><th class="num-col">Servidor</th><th class="num-col">Rede + Google</th></tr></thead><tbody>
          ${linhas.map(l => `<tr><td>${esc(nomeAcao(l.acao))}</td><td class="num-col">${l.n}</td><td class="num-col"><span class="selo ${cor(l.media)}">${seg(l.media)}</span></td><td class="num-col">${seg(l.max)}</td><td class="num-col">${l.serv ? seg(l.serv) : '—'}</td><td class="num-col">${l.serv ? seg(Math.max(0, l.media - l.serv)) : '—'}</td></tr>`).join('')}
        </tbody></table></div>` : `<div class="vazio">${ICON('velocidade', 18)}<span>Use o sistema um pouco e volte aqui.</span></div>`}
        <div class="painel-pad sis-acoes"><button class="btn" id="des-zerar">Zerar medição deste navegador</button></div>
      </section>
      ${painelFalhas()}
      <section class="painel">
        <header class="painel-cab"><h2>${ICON('banco', 16)} Tempo do servidor (todos os usuários)</h2><span class="texto-3">${desempenho.desde ? 'desde ' + esc(P3.fmtDataHora(desempenho.desde)) + ' · últimas 6 h' : 'últimas 6 h'}</span></header>
        ${desempenho.acoes.length ? `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Ação</th><th class="num-col">Chamadas</th><th class="num-col">Média</th><th class="num-col">Maior</th></tr></thead><tbody>
          ${desempenho.acoes.map(a => `<tr><td>${esc(NOMES_ACAO[a.acao] || a.acao)}</td><td class="num-col">${a.chamadas}</td><td class="num-col">${seg(a.media)}</td><td class="num-col">${seg(a.max)}</td></tr>`).join('')}
        </tbody></table></div>` : `<div class="vazio">${ICON('banco', 18)}<span>Sem medições nas últimas 6 horas.</span></div>`}
      </section>
      <p class="texto-3 etq-ajuda">${ICON('alerta', 14)}<span><b>Servidor</b> é o tempo de trabalho do Apps Script e da planilha. <b>Rede + Google</b> é o resto: internet e o tempo que o Google leva para iniciar o script a cada chamada. Se o servidor for pouco e a rede + Google for a maior parte, só uma troca de plataforma (ex.: Supabase) reduziria bem mais.</span></p>`;
  }
  function ligarDesempenho(el) {
    if (!desempenho) {
      P3_API.call('desempenho.dados').then(r => { desempenho = r; if (aba === 'desempenho') desenhar(el); })
        .catch(e => { P3.falha(e); desempenho = { acoes: [] }; if (aba === 'desempenho') desenhar(el); });
      return;
    }
    const z = $('#des-zerar', el);
    if (z) z.onclick = () => { P3_API.zerarTempos(); P3.toast('Medição zerada.'); desenhar(el); };
  }

  /* ---------- Histórico e edição de usuário [v6.5.3] ---------- */
  async function abrirHistorico(u) {
    const c = P3.abrirCamada({
      classe: 'modal-grande', titulo: 'Histórico de ' + (u.nome || u.email),
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">Histórico de ${esc(comSecao(P3.nomeExibicao(u), u.secao))}</h2><span class="num-previsto">${esc(u.nome || '')} · ${esc(u.email)}</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <div class="modal-corpo"><label class="busca hist-busca">${ICON('search', 16)}<input type="search" id="hist-busca" placeholder="Filtrar ações (ex.: Login, Comentou, Moveu)…"></label>
          <div id="hist-lista"><div class="skeleton" style="height:240px"></div></div></div>
        <footer class="modal-rodape"><span class="texto-3" id="hist-total"></span><button type="button" class="btn" data-fechar>Fechar</button></footer>`
    });
    try {
      const r = await P3_API.call('usuario.historico', { email: u.email });
      const box = $('#hist-lista', c.el);
      const pintar = termo => {
        const t = P3.semAcento(termo || '');
        const itens = r.acoes.filter(a => !t || P3.semAcento(a.acao + ' ' + a.resumo).includes(t));
        box.innerHTML = itens.length ? `<div class="auditoria">${itens.map(a => `<div class="aud-linha"><span class="aud-data">${esc(P3.fmtDataHora(a.dataHora))}</span>
          <span class="aud-acao">${esc(a.acao)}</span><span class="aud-resumo">${esc(a.resumo)}</span></div>`).join('')}</div>`
          : `<div class="vazio">${ICON('historico', 18)}<span>Nenhuma ação encontrada.</span></div>`;
      };
      $('#hist-total', c.el).textContent = r.total > r.acoes.length ? `Mostrando as últimas ${r.acoes.length} de ${r.total} ações` : `${r.total} ${r.total === 1 ? 'ação' : 'ações'}`;
      $('#hist-busca', c.el).oninput = ev => pintar(ev.target.value);
      pintar('');
    } catch (e) { $('#hist-lista', c.el).innerHTML = `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(e.message)}</span></div>`; }
  }

  function editarUsuario(el, u) {
    const c = P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Editar usuário',
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">Editar usuário</h2><span class="num-previsto">${esc(u.email)}</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <form class="modal-corpo form" id="eu-form" novalidate>
          <label class="campo"><span>Nome completo</span><input name="nome" maxlength="120" value="${esc(u.nome || '')}"></label>
          <label class="campo"><span>Nome de guerra</span><input name="nomeGuerra" maxlength="40" value="${esc(u.nomeGuerra || '')}" placeholder="Em branco: a saudação usa o primeiro nome"></label>
          ${secoes() ? `<label class="campo"><span>Seção</span>${selectSecao(u.secao || '', 'name="secao"', u.secao ? '' : 'Escolha…')}</label>` : ''}
          <p class="texto-3">A saudação fica “${esc(new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite')}, <b id="eu-previa">${esc(P3.nomeExibicao(u))}</b>”.</p>
        </form>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button>
          <button type="submit" form="eu-form" class="btn btn-primario">${ICON('check', 16)} Salvar</button></footer>`
    });
    const f = $('#eu-form', c.el);
    f.oninput = () => { $('#eu-previa', c.el).textContent = P3.nomeExibicao({ nome: f.elements.nome.value, nomeGuerra: f.elements.nomeGuerra.value.trim() }); };
    f.onsubmit = async ev => {
      ev.preventDefault();
      c.fechar();
      await executar(el, 'usuario.salvar', { email: u.email, nome: f.elements.nome.value.trim(), nomeGuerra: f.elements.nomeGuerra.value.trim(), perfil: u.perfil, ativo: u.ativo, secao: f.elements.secao ? f.elements.secao.value || undefined : undefined }, 'Usuário atualizado.');
      if (u.email === P3.state.usuario.email) {
        const eu = dados.usuarios.find(x => x.email === u.email);
        if (eu) { P3.state.usuario.nome = eu.nome; P3.state.usuario.nomeGuerra = eu.nomeGuerra; if (eu.secao) P3.state.usuario.secao = eu.secao; $$('[data-nome-usuario]').forEach(x => { x.textContent = P3.nomeExibicao(eu); }); }
      }
    };
  }

  function ligarSistema(el) {
    if (!sistema) {
      P3_API.call('sistema.dados').then(r => { sistema = r; if (aba === 'sistema') desenhar(el); })
        .catch(e => { P3.falha(e); sistema = { instalado: false, backups: [], erro: e.message }; if (aba === 'sistema') desenhar(el); });
      return;
    }
    const nt = $('#sis-tentar', el);
    if (nt) nt.onclick = () => { sistema = null; desenhar(el); };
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
    const abas = [['usuarios', 'Usuários', 'usuarios'], ['solicitacoes', 'Solicitações', 'caixa'], ['colunas', 'Colunas', 'colunas'], ['auditoria', 'Auditoria', 'historico'], ['sistema', 'Backup', 'banco'], ['desempenho', 'Desempenho', 'velocidade']].concat(P3_API.supabase ? [['espaco', 'Espaço', 'banco']] : []).concat(demo && demo.permitido ? [['demo', 'Demonstração', 'atualizar']] : []);
    el.innerHTML = `
      <div class="abas">${abas.map(([id, rot, ico]) => `<button class="aba${aba === id ? ' ativa' : ''}" data-aba="${id}">${ICON(ico, 16)} ${rot}${id === 'solicitacoes' && n ? ` <b class="badge">${n}</b>` : ''}</button>`).join('')}</div>
      <div class="admin-corpo">${aba === 'usuarios' ? abaUsuarios() : aba === 'solicitacoes' ? abaSolicitacoes() : aba === 'colunas' ? abaColunas() : aba === 'sistema' ? abaSistema() : aba === 'desempenho' ? abaDesempenho() : aba === 'espaco' ? abaEspaco() : aba === 'demo' ? abaDemonstracao() : abaAuditoria()}</div>`;

    $$('[data-aba]', el).forEach(b => b.onclick = () => { aba = b.dataset.aba; desenhar(el); });
    if (aba === 'colunas') ligarColunas(el);
    if (aba === 'sistema') ligarSistema(el);
    if (aba === 'desempenho') ligarDesempenho(el);
    if (aba === 'espaco') ligarEspaco(el);
    if (aba === 'demo') ligarDemonstracao(el);

    const novo = $('#ad-novo', el);
    if (novo) novo.onsubmit = async ev => {
      ev.preventDefault();
      const f = novo.elements;
      await executar(el, 'usuario.salvar', { email: f.email.value.trim(), nome: f.nome.value.trim(), nomeGuerra: f.nomeGuerra.value.trim(), perfil: f.perfil.value, ativo: true, secao: f.secao ? f.secao.value : undefined }, 'Acesso liberado para ' + f.email.value.trim() + '.');
    };

    $$('.usuario-linha', el).forEach(linha => {
      const email = linha.dataset.email;
      const u = dados.usuarios.find(x => x.email === email);
      const sel = $('[data-perfil]', linha), chk = $('[data-ativo]', linha);
      const salvar = () => executar(el, 'usuario.salvar', { email, nome: u.nome, perfil: sel.value, ativo: chk.checked },
        `${u.nome || email}: ${sel.value}${chk.checked ? '' : ' (inativo)'}.`);
      sel.onchange = salvar;
      chk.onchange = salvar;
      $('[data-editar-u]', linha).onclick = () => editarUsuario(el, u);
      $('[data-hist]', linha).onclick = () => abrirHistorico(u);
    });

    $$('.solicitacao', el).forEach(card => {
      const email = card.dataset.email;
      $('[data-aprovar]', card).onclick = () => {
        const perfil = $('[data-perfil-sol]', card).value;
        const sec = $('[data-secao-sol]', card);
        // Pedido sem seção: o Administrador escolhe (nada vem marcado por engano). [v6.6]
        if (sec && !sec.value) { P3.toast('Escolha a seção antes de aprovar.', 'erro'); sec.focus(); return; }
        executar(el, 'solicitacao.aprovar', { email, perfil, secao: sec ? sec.value : undefined }, `${email} liberado como ${perfil}${sec ? ' · ' + sec.value : ''}.`);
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
      colunas = null; editCol = null; sistema = null; desempenho = null; espaco = null; demo = null;
      if (P3.abaAdmin) { aba = P3.abaAdmin; P3.abaAdmin = null; }   // vindo de um aviso da tela Hoje
      dados = await P3_API.call('admin.dados');
      // A aba Demonstração só existe no ambiente de teste e só para Administrador cadastrado (o banco decide).
      if (P3_API.supabase && window.P3_CONFIG.AMBIENTE === 'teste') demo = await P3_API.call('demo.estado').catch(() => null);
      if (location.hash.indexOf('#/admin') === 0 || !location.hash) desenhar(el);
    } catch (e) {
      P3.falha(e);
      el.innerHTML = `<div class="vazio vazio-grande"><h2>Não foi possível carregar</h2><p class="texto-2">${esc(e.message)}</p></div>`;
    }
  };
})();
