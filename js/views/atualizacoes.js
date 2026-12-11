/* Atualizações: relatar bugs, enviar sugestões e histórico de versões do sistema. */
(function () {
  const { esc, $, $$ } = P3;
  const STATUS = ['Aberto', 'Em Análise', 'Resolvido'];
  const COR_STATUS = { 'Aberto': 'selo-ambar', 'Em Análise': 'selo-indigo', 'Resolvido': 'selo-verde' };

  const VERSOES = [
    { v: '6.7.1', data: 'Dezembro/2026', itens: [
      'Relatório do Mapa Força: a tabela por turno mostra como as equipes lançadas se dividem entre madrugada, manhã, tarde e noite; a % de empregadas em ordens de serviço fica só no quadro de cima'] },
    { v: '6.7.0', data: 'Dezembro/2026', itens: [
      'Mapa Força: relatório de equipes disponíveis e empregadas em ordens de serviço, por grupo, turno e mês, com PDF',
      'Relatórios passam a ser exclusivos do Administrador'] },
    { v: '6.6.1', data: 'Dezembro/2026', itens: [
      'Somente correções de design, sem mudança no funcionamento',
      'Celular: textos das demandas não passam mais da margem da tela',
      'Textos em cinza e em laranja mais fáceis de ler, no tema claro e no escuro',
      'Agenda no celular: letras legíveis e um símbolo para cada situação, além da cor',
      'Celular: filtros sem texto cortado, Numeração alinhada e campos que não ampliam a tela no iPhone'] },
    { v: '6.6.0', data: 'Dezembro/2026', itens: [
      'Sistema novo por dentro e muito mais rápido: os dados saíram da planilha para um banco de dados',
      'Mapa Força: equipes lançadas, empenhadas e livres por dia e turno',
      'Consultor registra ciência da demanda ou informa que não foi possível cumprir, com justificativa',
      'Ordens de serviço separadas por seção (P3 e 2ª CIA)',
      'Medidor de espaço e transferência dos arquivos antigos para o Google Drive',
      'Backup automático todos os dias, com cópia dos arquivos'] },
    { v: '6.5.8', data: 'Dezembro/2026', itens: [
      'Nº do ofício deixou de ser obrigatório',
      'Novo campo Nº SISGCOP, destacado no topo da demanda (com botão Copiar) e com filtro nos relatórios'] },
    { v: '6.5.7', data: 'Novembro/2026', itens: [
      'Quando o Google perde um pedido, o sistema tenta de novo em cerca de 8 segundos (antes eram 25) e insiste mais vezes',
      'Nenhuma tela fica presa quando a resposta do Google para no meio; respostas com defeito também são repetidas',
      'Proteção reforçada contra gravação em dobro',
      'Desempenho: registro de cada tentativa perdida (hora, ação e motivo)'] },
    { v: '6.5.6', data: 'Novembro/2026', itens: [
      'Segurança: o modo demonstração do site não traz mais o código do modo de teste'] },
    { v: '6.5.5', data: 'Novembro/2026', itens: [
      'Quando a resposta do Google se perde, o sistema repete o pedido sozinho, sem salvar nada em dobro',
      'Kanban: ao mover vários cartões em sequência, eles vão ao servidor um de cada vez, sem congestionar',
      'Desempenho: mostra quais ações precisaram de 2ª tentativa'] },
    { v: '6.5.4', data: 'Novembro/2026', itens: [
      'Nenhuma tela fica presa esperando o servidor: depois de 45 segundos aparece um aviso para tentar de novo',
      'A entrada mostra em que etapa está (verificando acesso / carregando os dados)'] },
    { v: '6.5.3', data: 'Novembro/2026', itens: [
      'Sistema mais rápido: dados em cache no servidor e abertura instantânea com a última cópia dos dados',
      'Sincronização com o Google Agenda desligada (o sistema já tem a própria Agenda)',
      'Dias não corridos: uma demanda pode acontecer em várias datas, cada uma com o seu horário',
      'Consultor: vê as demandas de 7 dias atrás até 7 dias à frente; o período completo fica no cartão',
      'Pedido de acesso com nome completo, nome de guerra e função; o Administrador confirma ou ajusta',
      'Termos de uso no primeiro acesso e saudação pelo nome de guerra',
      'Histórico individual de cada usuário (últimas 500 ações) e medição de desempenho na Administração',
      '“Etiquetas” passam a se chamar “Tipo de Equipes/Unidades”',
      'Brasão do 14º BPM no menu e na tela de entrada; tutorial de acesso e de solicitação de policiamento'] },
    { v: '6.5.2', data: 'Novembro/2026', itens: [
      'Editar demanda mostra os anexos já salvos (abrir, liberar ao Consultor, excluir) e impede anexar o mesmo arquivo duas vezes',
      'Instalar como aplicativo no celular (Android e iPhone) e no computador, com o ícone P3',
      'Kanban: minimizar ou ampliar cada cartão individualmente (canto superior direito)',
      'Kanban: esconder ou mostrar as demandas de cada coluna',
      'Kanban: coluna “Sobrestado (+60 dias)” para eventos distantes, que seguem normalmente na Agenda',
      'Kanban: arquivar de uma vez as demandas cujo evento terminou há mais de 30 dias',
      'Página inicial do Consultor com eventos de hoje, escalas de hoje e próximos 7 dias',
      'Documentos organizados em pastas (Memorandos Internos, P1, P3, P4, P5, SJD, POPs e outras), geridas pelo Administrador',
      'Gerador de dados de exemplo para testar o sistema'] },
    { v: '6.4', data: 'Novembro/2026', itens: [
      'Reuniões prévias vinculadas às demandas (presencial ou online, com link clicável), visíveis só para a P/3',
      'Comentários em cada demanda, com edição, exclusão e registro no histórico',
      'Histórico completo de cada demanda no painel de detalhes',
      'Sincronização automática com o Google Agenda (demandas e reuniões)',
      'Relatórios com indicadores, gráficos e exportação em CSV e PDF',
      'Alertas na tela Hoje: conflito no estande, prazos vencidos, eventos em aberto e reuniões do dia',
      'Backup diário automático da planilha (guarda 30 dias) e botão “Fazer backup agora”',
      'Tela Atualizações para relatar bugs e enviar sugestões'] },
    { v: '6.3', data: 'Novembro/2026', itens: [
      'Modo de teste: entrar escolhendo o perfil (Administrador, Operador ou Consultor) com código'] },
    { v: '6.2', data: 'Novembro/2026', itens: [
      'Anexos nas demandas (PDF e imagens) com controle do que o Consultor vê',
      'Escalas diárias e mensais em PDF, com várias escalas no mesmo dia (ordinária, extrajornada, grupo tático, evento)',
      'Repositório de Documentos PMPR'] },
    { v: '6.1', data: 'Novembro/2026', itens: [
      'Agenda em mês, semana, dia e lista', 'Controle de numeração com exclusão lógica e restauração',
      'Gestão de etiquetas e colunas do Kanban'] },
    { v: '6.0', data: 'Novembro/2026', itens: [
      'Nova versão do sistema: site no GitHub Pages + Google Planilhas, login com Conta Google',
      'Kanban, tela Hoje, cadastro de demandas com numeração automática e alerta do estande de tiro',
      'Perfis Administrador, Operador e Consultor; auditoria de todas as ações'] }
  ];

  let lista = null, filtro = '';

  function desenharLista(el) {
    const admin = P3.ehAdmin();
    const itens = lista.filter(f => !filtro || f.status === filtro);
    const n = s => lista.filter(f => f.status === s).length;
    $('#fb-filtros', el).innerHTML = `<button class="chip-filtro${!filtro ? ' ativo' : ''}" data-st="">Todos <b>${lista.length}</b></button>` +
      STATUS.map(s => `<button class="chip-filtro${filtro === s ? ' ativo' : ''}" data-st="${s}">${s} <b>${n(s)}</b></button>`).join('');
    $$('[data-st]', el).forEach(b => b.onclick = () => { filtro = b.dataset.st; desenharLista(el); });
    $('#fb-lista', el).innerHTML = itens.length ? itens.map(f => `
      <article class="fb-item" data-id="${esc(f.id)}">
        <span class="fb-tipo ${f.tipo === 'Bug' ? 'fb-bug' : 'fb-sug'}" title="${esc(f.tipo)}">${ICON(f.tipo === 'Bug' ? 'bug' : 'lampada', 16)}</span>
        <div class="fb-corpo">
          <div class="fb-cab"><strong>${esc(f.titulo)}</strong>
            ${admin ? `<select class="select-compacto fb-status" data-status>${STATUS.map(s => `<option${s === f.status ? ' selected' : ''}>${s}</option>`).join('')}</select>`
              : `<span class="selo ${COR_STATUS[f.status] || ''}">${esc(f.status)}</span>`}</div>
          <p class="fb-desc">${P3.linkificar ? P3.linkificar(f.descricao) : esc(f.descricao)}</p>
          <div class="texto-3 fb-meta">${esc(f.tipo)} · ${esc(f.usuario)}${f.meu ? ' (você)' : ''} · ${esc(P3.fmtDataHora(f.dataHora))}${f.versao ? ' · v' + esc(f.versao) : ''}</div>
        </div>
      </article>`).join('')
      : `<div class="vazio">${ICON('atualizacoes', 18)}<span>${lista.length ? 'Nada com esse status.' : 'Nenhum bug ou sugestão enviado ainda.'}</span></div>`;
    if (!admin) return;
    $$('.fb-item', el).forEach(it => {
      const sel = $('[data-status]', it);
      sel.onchange = async () => {
        sel.disabled = true;
        try {
          lista = await P3_API.call('feedback.status', { id: it.dataset.id, status: sel.value });
          P3.state.feedbackAbertos = lista.filter(f => f.status === 'Aberto').length;
          P3.atualizarBadges();
          P3.toast('Status alterado para ' + sel.value + '.');
          desenharLista(el);
        } catch (e) { P3.falha(e); sel.disabled = false; }
      };
    });
  }

  function desenhar(el) {
    el.innerHTML = `
      <div class="grade-atualizacoes">
        <div class="fb-coluna">
          <section class="painel fb-form-painel">
            <header class="painel-cab"><h2>Relatar bug ou enviar sugestão</h2></header>
            <form class="form painel-pad" id="fb-form" novalidate>
              <div class="segmentado fb-tipos">
                <button type="button" data-tipo="Bug" class="ativo">${ICON('bug', 15)} Bug / problema</button>
                <button type="button" data-tipo="Sugestão">${ICON('lampada', 15)} Sugestão</button></div>
              <label class="campo"><span>Título *</span><input name="titulo" maxlength="150" placeholder="Resumo em poucas palavras"></label>
              <label class="campo"><span>Descrição *</span><textarea name="descricao" rows="5" maxlength="3000" placeholder="O que aconteceu? Em qual tela? O que você esperava que acontecesse?"></textarea></label>
              <div id="fb-erro"></div>
              <div class="fb-acoes"><span class="texto-3">Versão ${esc(P3.VERSAO)} · ${esc(P3.state.usuario.nome)}</span>
                <button type="submit" class="btn btn-primario" id="fb-ok">${ICON('enviar', 16)} Enviar</button></div>
            </form>
          </section>
          <section class="painel">
            <header class="painel-cab"><h2>Enviados</h2><div class="chips-filtro" id="fb-filtros"></div></header>
            <div id="fb-lista" class="fb-lista"></div>
          </section>
        </div>
        <section class="painel versoes">
          <header class="painel-cab"><h2>Histórico de versões</h2><span class="selo selo-destaque">v${esc(P3.VERSAO)}</span></header>
          <ol class="versoes-lista">${VERSOES.map((v, i) => `<li class="${i === 0 ? 'atual' : ''}">
            <div class="versao-cab"><b>v${v.v}</b><span class="texto-3">${v.data}</span>${i === 0 ? '<span class="selo selo-verde">atual</span>' : ''}</div>
            <ul>${v.itens.map(t => `<li>${esc(t)}</li>`).join('')}</ul></li>`).join('')}</ol>
        </section>
      </div>`;
    desenharLista(el);

    let tipo = 'Bug', enviando = false;
    $$('[data-tipo]', el).forEach(b => b.onclick = () => { tipo = b.dataset.tipo; $$('[data-tipo]', el).forEach(x => x.classList.toggle('ativo', x === b)); });
    const form = $('#fb-form', el);
    form.onsubmit = async ev => {
      ev.preventDefault();
      if (enviando) return;
      const titulo = form.elements.titulo.value.trim(), descricao = form.elements.descricao.value.trim();
      const erro = m => { $('#fb-erro', el).innerHTML = m ? `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(m)}</span></div>` : ''; };
      if (!titulo) return erro('Informe um título.');
      if (!descricao) return erro('Descreva o problema ou a sugestão.');
      erro('');
      const btn = $('#fb-ok', el);
      enviando = true; btn.disabled = true; btn.innerHTML = P3.spinner() + ' Enviando…';
      try {
        lista = await P3_API.call('feedback.enviar', { tipo, titulo, descricao, versao: P3.VERSAO });
        form.reset(); filtro = '';
        if (P3.ehAdmin()) { P3.state.feedbackAbertos = lista.filter(f => f.status === 'Aberto').length; P3.atualizarBadges(); }
        P3.toast(tipo === 'Bug' ? 'Bug relatado. Obrigado!' : 'Sugestão enviada. Obrigado!');
        desenharLista(el);
      } catch (e) { erro(e.message); }
      enviando = false; btn.disabled = false; btn.innerHTML = ICON('enviar', 16) + ' Enviar';
    };
  }

  P3.views.atualizacoes = async function (el) {
    P3.definirTitulo('Atualizações', 'Relate problemas, envie sugestões e acompanhe as versões');
    el.innerHTML = '<div class="skeleton" style="height:320px"></div>';
    try {
      lista = await P3_API.call('feedback.listar');
      if (location.hash.indexOf('#/atualizacoes') === 0) desenhar(el);
    } catch (e) {
      P3.falha(e);
      el.innerHTML = `<div class="vazio vazio-grande"><h2>Não foi possível carregar</h2><p class="texto-2">${esc(e.message)}</p></div>`;
    }
  };
})();
