/* Núcleo do sistema: estado, utilitários, login, layout, navegação, modais e avisos. */
(function () {
  const API = window.P3_API;
  const CFG = window.P3_CONFIG;
  const VERSAO = '6.5.2';
  const ASSINATURA = 'Sistema desenvolvido pela 3ª Seção do 14º BPM · Versão ' + VERSAO;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');

  const P3 = window.P3 = { $, $$, esc, views: {}, state: {}, ASSINATURA, VERSAO };

  /* ---------- Datas ---------- */
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const SEM_CURTA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  P3.parse = function (s) {
    const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null;
  };
  P3.ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  P3.hojeYmd = () => P3.ymd(new Date());
  P3.fmtData = s => { const d = P3.parse(s); return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : '—'; };
  P3.fmtDataCurta = s => { const d = P3.parse(s); return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}` : ''; };
  P3.fmtHora = s => { const d = P3.parse(s); return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : ''; };
  P3.fmtDataHora = s => s ? `${P3.fmtData(s)} ${P3.fmtHora(s)}` : '—';
  P3.fmtPeriodo = function (ini, fim) {
    if (!ini) return '—';
    const a = P3.parse(ini), b = P3.parse(fim);
    if (!b || P3.ymd(a) === P3.ymd(b)) return `${P3.fmtDataCurta(ini)} · ${P3.fmtHora(ini)}${b ? '–' + P3.fmtHora(fim) : ''}`;
    return `${P3.fmtDataCurta(ini)} ${P3.fmtHora(ini)} → ${P3.fmtDataCurta(fim)} ${P3.fmtHora(fim)}`;
  };
  P3.diaExtenso = d => `${SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  P3.diaCurto = d => `${SEM_CURTA[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  P3.mesNome = i => MESES[i];
  P3.diasAte = function (s) {
    const d = P3.parse(s); if (!d) return null;
    const h = P3.parse(P3.hojeYmd());
    return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - h) / 86400000);
  };
  P3.semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* ---------- Ajudantes de dados ---------- */
  P3.coluna = id => (P3.state.colunas || []).find(c => c.id === id);
  P3.etiquetasAtivas = () => (P3.state.etiquetas || []).filter(e => e.ativa !== false);
  P3.etiquetasDe = d => String(d.Modalidades || '').split(',').filter(Boolean)
    .map(id => (P3.state.etiquetas || []).find(e => e.id === id)).filter(Boolean);
  P3.ehGestor = () => ['Administrador', 'Operador'].includes(P3.state.usuario && P3.state.usuario.perfil);
  P3.ehAdmin = () => P3.state.usuario && P3.state.usuario.perfil === 'Administrador';
  P3.concluida = d => { const c = P3.coluna(d.ID_Coluna); return !!(c && c.conclusao); };
  P3.iniciais = nome => String(nome || '?').replace(/^(\d+º\s*)?(Sd|Cb|Sgt|Ten|Cap|Maj|Ten\.?-?Cel|Cel)\.?\s+/i, '')
    .split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?';
  P3.avatar = function (u, tam) {
    const s = tam || 32;
    if (u && u.foto) return `<img class="avatar" src="${esc(u.foto)}" width="${s}" height="${s}" alt="" referrerpolicy="no-referrer">`;
    return `<span class="avatar" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.38)}px">${esc(P3.iniciais(u && (u.nome || u.email)))}</span>`;
  };
  P3.chipEtiqueta = e => `<span class="chip-etq"><i style="background:${esc(e.cor)}"></i>${esc(e.nome)}</span>`;

  /* ---------- Avisos (toast) ---------- */
  P3.toast = function (msg, tipo) {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + (tipo || '');
    t.innerHTML = (tipo === 'erro' ? ICON('alerta', 16) : ICON('check', 16)) + `<span>${esc(msg)}</span>`;
    box.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 250); }, tipo === 'erro' ? 5200 : 2800);
  };
  P3.falha = e => P3.toast(e && e.message ? e.message : 'Algo deu errado.', 'erro');

  /* ---------- Modal e painel lateral ---------- */
  const pilha = [];
  P3.abrirCamada = function (opts) {
    const camada = document.createElement('div');
    camada.className = 'camada ' + (opts.tipo === 'painel' ? 'camada-painel' : 'camada-modal');
    camada.innerHTML = `<div class="camada-fundo" data-fechar></div>
      <div class="camada-caixa ${opts.classe || ''}" role="dialog" aria-modal="true" aria-label="${esc(opts.titulo || '')}">
        ${opts.html}
      </div>`;
    document.body.appendChild(camada);
    document.body.classList.add('travado');
    const obj = {
      el: camada,
      caixa: $('.camada-caixa', camada),
      fechar() {
        if (opts.antesDeFechar && opts.antesDeFechar() === false) return;
        camada.classList.remove('in');
        const i = pilha.indexOf(obj); if (i > -1) pilha.splice(i, 1);
        if (!pilha.length) document.body.classList.remove('travado');
        setTimeout(() => camada.remove(), 200);
        if (opts.aoFechar) opts.aoFechar();
      }
    };
    pilha.push(obj);
    camada.addEventListener('click', ev => { if (ev.target.closest('[data-fechar]')) obj.fechar(); });
    requestAnimationFrame(() => camada.classList.add('in'));
    const foco = $('[autofocus]', camada);
    if (foco && window.innerWidth > 768) setTimeout(() => foco.focus(), 60);
    return obj;
  };
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && pilha.length) pilha[pilha.length - 1].fechar();
  });
  P3.confirmar = function (titulo, texto, rotuloOk, perigo) {
    return new Promise(resolve => {
      let ok = false;
      const c = P3.abrirCamada({
        titulo, classe: 'modal-pequeno',
        html: `<div class="modal-corpo"><h3 class="modal-titulo">${esc(titulo)}</h3><p class="texto-2">${esc(texto)}</p></div>
          <div class="modal-rodape"><button class="btn" data-fechar>Cancelar</button>
          <button class="btn ${perigo ? 'btn-perigo' : 'btn-primario'}" data-ok>${esc(rotuloOk || 'Confirmar')}</button></div>`,
        aoFechar: () => resolve(ok)
      });
      $('[data-ok]', c.el).onclick = () => { ok = true; c.fechar(); };
    });
  };

  /* ---------- Tema ---------- */
  P3.tema = () => document.documentElement.getAttribute('data-theme') || 'light';
  P3.alternarTema = function () {
    const novo = P3.tema() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', novo);
    try { localStorage.setItem('p3_tema', novo); } catch (e) {}
    $$('[data-tema-ico]').forEach(el => { el.innerHTML = ICON(novo === 'dark' ? 'sol' : 'lua', 18); });
    if (P3.state.tela === 'login') P3.telaLogin();
  };

  /* ---------- Navegação ---------- */
  const TODOS = ['Administrador', 'Operador', 'Consultor'];
  const GEST = ['Administrador', 'Operador'];
  P3.NAV = [
    { id: 'hoje', rotulo: 'Hoje', icone: 'hoje', perfis: GEST, grupo: 'Operacional' },
    { id: 'inicio', rotulo: 'Início', icone: 'hoje', perfis: ['Consultor'], grupo: 'Operacional' },
    { id: 'kanban', rotulo: 'Kanban', icone: 'kanban', perfis: GEST, grupo: 'Operacional' },
    { id: 'agenda', rotulo: 'Agenda', icone: 'agenda', perfis: TODOS, grupo: 'Operacional' },
    { id: 'numeracao', rotulo: 'Numeração', icone: 'numeracao', perfis: GEST, grupo: 'Operacional' },
    { id: 'escalas', rotulo: 'Escalas', icone: 'escalas', perfis: TODOS, grupo: 'Publicações' },
    { id: 'documentos', rotulo: 'Documentos', icone: 'documentos', perfis: TODOS, grupo: 'Publicações' },
    { id: 'relatorios', rotulo: 'Relatórios', icone: 'relatorios', perfis: GEST, grupo: 'Gestão' },
    { id: 'etiquetas', rotulo: 'Etiquetas', icone: 'etiquetas', perfis: GEST, grupo: 'Gestão' },
    { id: 'admin', rotulo: 'Administração', icone: 'admin', perfis: ['Administrador'], grupo: 'Gestão' },
    { id: 'atualizacoes', rotulo: 'Atualizações', icone: 'atualizacoes', perfis: TODOS, grupo: 'Sistema' }
  ];
  P3.navPermitida = () => P3.NAV.filter(n => n.perfis.includes(P3.state.usuario.perfil));
  P3.inicio = () => (P3.ehGestor() ? 'hoje' : 'inicio');
  P3.ir = id => { location.hash = '#/' + id; };

  function rotaAtual() {
    const id = (location.hash.match(/^#\/([\w-]+)/) || [])[1];
    return P3.navPermitida().some(n => n.id === id) ? id : P3.inicio();
  }

  /* ---------- Login ---------- */
  P3.telaLogin = function (aviso) {
    P3.state.tela = 'login';
    const escuro = P3.tema() === 'dark';
    $('#root').innerHTML = `
      <div class="login">
        <button class="btn-icone login-tema" onclick="P3.alternarTema()" title="Alternar tema" data-tema-ico>${ICON(escuro ? 'sol' : 'lua', 18)}</button>
        <div class="login-caixa">
          ${LOGO(56)}
          <h1>Gestão P/3</h1>
          <p class="texto-2">14º Batalhão de Polícia Militar · Seção de Planejamento</p>
          <div id="login-area" class="login-area"></div>
          ${aviso ? `<div class="aviso aviso-alerta">${ICON('alerta', 16)}<span>${esc(aviso)}</span></div>` : ''}
          <p class="texto-3 login-nota">Acesso restrito a usuários autorizados pela P/3.<br>Entre com sua Conta Google.<br><a href="privacidade.html" class="link">Política de privacidade</a></p>
        </div>
        <footer class="assinatura">${esc(ASSINATURA)}</footer>
      </div>`;

    const area = $('#login-area');
    if (API.demo) return escolhaPerfil(area, false);
    area.innerHTML = `<div class="carregando">${spinner()} Carregando…</div>`;
    API.call('config.publica').then(cfg => {
      if (cfg && cfg.modoTeste) escolhaPerfil(area, true);
      else loginGoogle(area, escuro);
    }).catch(() => loginGoogle(area, escuro));
  };

  /* Perfis e quem usa cada um (aparece na entrada e na Administração). */
  P3.PERFIS = [
    { id: 'Administrador', quem: 'Gestores do Sistema', faz: 'Tudo, inclusive usuários, colunas e auditoria', ico: 'admin' },
    { id: 'Operador', quem: 'Auxiliares Administrativos e Supervisores', faz: 'Cadastra e gerencia demandas, escalas e documentos', ico: 'kanban' },
    { id: 'Consultor', quem: 'Adjuntos e Coordenadores de Policiamento da Unidade (CPU)', faz: 'Consulta eventos do dia, próximos 7 dias, escalas e documentos', ico: 'concluidas' }
  ];

  /** Tela de escolha de perfil: modo demonstração (sem código) ou modo de teste (com código). */
  function escolhaPerfil(area, comCodigo) {
    let codigo = '';
    try { codigo = localStorage.getItem('p3_codigo_teste') || ''; } catch (e) {}
    let escolhido = null;
    try { escolhido = localStorage.getItem('p3_perfil_teste'); } catch (e) {}
    if (!P3.PERFIS.some(p => p.id === escolhido)) escolhido = 'Administrador';
    $('.login-nota').innerHTML = comCodigo
      ? 'Modo de teste ativado pela P/3. O login com Conta Google está desligado.<br><a href="privacidade.html" class="link">Política de privacidade</a>'
      : 'Modo demonstração: nenhum dado real é usado.<br><a href="privacidade.html" class="link">Política de privacidade</a>';
    area.innerHTML = `<div class="demo-selo">${comCodigo ? 'Modo de teste · escolha o perfil' : 'Modo demonstração · dados fictícios'}</div>
      <div class="perfis-escolha" role="radiogroup" aria-label="Perfil de acesso">
        ${P3.PERFIS.map(p => `<label class="perfil-op"><input type="radio" name="perfil" value="${p.id}"${p.id === escolhido ? ' checked' : ''}>
          <span class="perfil-ico">${ICON(p.ico, 18)}</span>
          <span class="perfil-txt"><strong>${p.id}</strong><span>${esc(p.quem)}</span><small>${esc(p.faz)}</small></span>
          <span class="perfil-marca">${ICON('check', 14)}</span></label>`).join('')}
      </div>
      ${comCodigo ? `<label class="campo login-codigo"><span>Código de teste</span>
        <input id="lg-codigo" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="Digite o código" value="${esc(codigo)}"></label>` : ''}
      <button class="btn btn-primario btn-bloco" id="lg-entrar">Entrar</button>`;
    const btn = $('#lg-entrar', area);
    const rotulo = () => { const p = $('input[name=perfil]:checked', area).value; btn.innerHTML = `${ICON('seta', 16)} Entrar como ${p}`; };
    $$('input[name=perfil]', area).forEach(r => r.onchange = rotulo);
    rotulo();
    const ir = () => {
      const perfil = $('input[name=perfil]:checked', area).value;
      try { localStorage.setItem('p3_perfil_teste', perfil); } catch (e) {}
      if (!comCodigo) return entrar({ perfil });
      const cod = $('#lg-codigo', area).value.trim();
      if (!/^\d{4,12}$/.test(cod)) { $('#lg-codigo', area).focus(); return P3.toast('Digite o código de teste (só números).', 'erro'); }
      try { localStorage.setItem('p3_codigo_teste', cod); } catch (e) {}
      entrar({ perfil, codigo: cod }, 'login.teste');
    };
    btn.onclick = ir;
    const cod = $('#lg-codigo', area);
    if (cod) cod.onkeydown = ev => { if (ev.key === 'Enter') ir(); };
  }

  function loginGoogle(area, escuro) {
    if (!CFG.GOOGLE_CLIENT_ID) {
      area.innerHTML = `<div class="aviso aviso-alerta">${ICON('alerta', 16)}<span>Falta preencher GOOGLE_CLIENT_ID em js/config.js.</span></div>`;
      return;
    }
    area.innerHTML = `<div id="gbtn" class="gbtn"><div class="skeleton" style="height:44px;width:260px;border-radius:22px"></div></div>`;
    carregarGoogle().then(() => {
      google.accounts.id.initialize({
        client_id: CFG.GOOGLE_CLIENT_ID,
        callback: r => entrar({ credential: r.credential }),
        ux_mode: 'popup',
        auto_select: false,
        cancel_on_tap_outside: true
      });
      $('#gbtn').innerHTML = '';
      google.accounts.id.renderButton($('#gbtn'), {
        theme: escuro ? 'filled_black' : 'outline', size: 'large', shape: 'pill',
        text: 'signin_with', locale: 'pt-BR', width: 260
      });
    }).catch(() => {
      area.innerHTML = `<div class="aviso aviso-alerta">${ICON('alerta', 16)}<span>Não foi possível carregar o login do Google. Verifique sua conexão.</span></div>`;
    });
  };

  let googlePromise = null;
  function carregarGoogle() {
    if (window.google && google.accounts) return Promise.resolve();
    if (!googlePromise) {
      googlePromise = new Promise((ok, falha) => {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true; s.onload = ok; s.onerror = falha;
        document.head.appendChild(s);
      });
    }
    return googlePromise;
  }

  async function entrar(dados, acao) {
    const area = $('#login-area');
    area.innerHTML = `<div class="carregando">${spinner()} Verificando acesso…</div>`;
    try {
      const r = await API.call(acao || 'login', dados);
      if (!r.autorizado) return telaPendente(r);
      API.setToken(r.token);
      await carregarSistema();
    } catch (e) {
      P3.telaLogin(e.message);
    }
  }

  function telaPendente(r) {
    const inativo = r.motivo === 'inativo';
    $('#login-area').innerHTML = `
      <div class="pendente">
        <div class="pendente-ico">${ICON(inativo ? 'alerta' : 'relogio', 22)}</div>
        <h2>${inativo ? 'Acesso desativado' : 'Solicitação enviada'}</h2>
        <p class="texto-2">${inativo
          ? 'Sua conta está desativada no sistema. Procure a P/3 para reativar.'
          : 'Seu pedido de acesso foi registrado. Assim que o administrador liberar, entre novamente.'}</p>
        <div class="pendente-email">${esc(r.email)}</div>
        <button class="btn" onclick="P3.telaLogin()">Usar outra conta</button>
      </div>`;
  }

  /* ---------- Carga do sistema ---------- */
  const spinner = () => '<span class="spinner"></span>';
  P3.spinner = spinner;

  async function carregarSistema() {
    P3.state.tela = 'app';
    if (!$('.app')) $('#root').innerHTML = esqueleto();
    try {
      const dados = await API.call('bootstrap');
      Object.assign(P3.state, dados);
      montarLayout();
      renderRota();
    } catch (e) {
      if (e.code !== 'SESSAO') P3.telaLogin(e.message);
    }
  }
  P3.recarregar = async function (silencioso) {
    try {
      const dados = await API.call('bootstrap');
      Object.assign(P3.state, dados);
      atualizarBadges();
      renderRota();
      if (!silencioso) P3.toast('Dados atualizados.');
    } catch (e) { P3.falha(e); }
  };

  function esqueleto() {
    return `<div class="app carregando-app">
      <aside class="sidebar"><div class="sk-logo skeleton"></div>${'<div class="skeleton sk-nav"></div>'.repeat(6)}</aside>
      <div class="principal"><div class="conteudo"><div class="skeleton" style="height:28px;width:220px;margin-bottom:24px"></div>
      <div class="kpis">${'<div class="skeleton" style="height:96px"></div>'.repeat(4)}</div>
      <div class="skeleton" style="height:280px;margin-top:20px"></div></div></div></div>`;
  }

  /* ---------- Layout ---------- */
  function itemNav(n, ativo) {
    return `<a href="#/${n.id}" class="nav-item${ativo ? ' ativo' : ''}" data-nav="${n.id}">
      ${ICON(n.icone, 18)}<span>${n.rotulo}</span>
      ${n.breve ? '<em class="tag-breve">em breve</em>' : ''}
      ${n.id === 'admin' ? '<b class="badge" data-badge-admin hidden></b>' : ''}
      ${n.id === 'hoje' ? '<b class="badge" data-badge-hoje hidden></b>' : ''}
      ${n.id === 'atualizacoes' ? '<b class="badge badge-suave" data-badge-feedback hidden></b>' : ''}
    </a>`;
  }

  function montarLayout() {
    const u = P3.state.usuario;
    const nav = P3.navPermitida();
    const grupos = [...new Set(nav.map(n => n.grupo))];
    const escuro = P3.tema() === 'dark';
    const gestor = P3.ehGestor();

    const barra = gestor
      ? ['hoje', 'kanban', '+', 'agenda', 'mais']
      : ['inicio', 'agenda', 'escalas', 'mais'];

    $('#root').innerHTML = `
      <div class="app">
        <aside class="sidebar">
          <div class="marca">${LOGO(34)}<div><strong>Gestão P/3</strong><span>14º BPM</span></div></div>
          <nav class="nav">
            ${grupos.map(g => `<div class="nav-grupo">${g}</div>` + nav.filter(n => n.grupo === g).map(n => itemNav(n)).join('')).join('')}
          </nav>
          <div class="sidebar-rodape">
            <div class="usuario-card">
              ${P3.avatar(u, 34)}
              <div class="usuario-info"><strong>${esc(u.nome)}</strong><span>${esc(u.perfil)}</span></div>
              <button class="btn-icone" onclick="P3.alternarTema()" title="Alternar tema" data-tema-ico>${ICON(escuro ? 'sol' : 'lua', 18)}</button>
              <button class="btn-icone" onclick="P3.sair()" title="Sair">${ICON('sair', 18)}</button>
            </div>
            <button class="btn btn-instalar" data-instalar onclick="P3.instalarApp()"${P3.podeInstalar() ? '' : ' hidden'}>${ICON('download', 16)} Instalar aplicativo</button>
          </div>
        </aside>

        <div class="principal">
          <header class="topo">
            <div class="topo-marca">${LOGO(28)}</div>
            <div class="topo-titulo"><h1 id="titulo"></h1><p id="subtitulo"></p></div>
            <div class="topo-acoes" id="acoes"></div>
            <button class="btn-icone so-desktop" onclick="P3.recarregar()" title="Atualizar dados">${ICON('atualizar', 18)}</button>
            ${gestor ? `<button class="btn btn-primario so-desktop" onclick="P3.novaDemanda()">${ICON('plus', 16)} Nova demanda</button>` : ''}
            <button class="topo-avatar so-mobile" onclick="P3.abrirMais()">${P3.avatar(u, 32)}</button>
          </header>
          <main class="conteudo" id="view"></main>
          <footer class="assinatura">${esc(ASSINATURA)}</footer>
        </div>

        <nav class="barra-inferior">
          ${barra.map(id => {
            if (id === '+') return `<button class="barra-mais-btn" onclick="P3.novaDemanda()" aria-label="Nova demanda">${ICON('plus', 24)}</button>`;
            if (id === 'mais') return `<button class="barra-item" onclick="P3.abrirMais()">${ICON('mais', 22)}<span>Mais</span><b class="badge" data-badge-admin hidden></b></button>`;
            const n = P3.NAV.find(x => x.id === id);
            return `<a class="barra-item" href="#/${n.id}" data-nav="${n.id}">${ICON(n.icone, 22)}<span>${n.rotulo}</span>${n.id === 'hoje' ? '<b class="badge" data-badge-hoje hidden></b>' : ''}</a>`;
          }).join('')}
        </nav>
      </div>`;
    atualizarBadges();
  }

  function atualizarBadges() {
    const n = P3.state.solicitacoesPendentes || 0;
    $$('[data-badge-admin]').forEach(b => { b.hidden = !n; b.textContent = n; });
    const al = P3.alertas ? P3.alertas().filter(a => a.nivel === 'perigo').length : 0;
    $$('[data-badge-hoje]').forEach(b => { b.hidden = !al; b.textContent = al; b.title = 'Alertas importantes'; });
    const fb = P3.ehAdmin() ? P3.state.feedbackAbertos || 0 : 0;
    $$('[data-badge-feedback]').forEach(b => { b.hidden = !fb; b.textContent = fb; });
  }
  P3.atualizarBadges = atualizarBadges;

  /* ---------- Instalar como aplicativo ---------- */
  let pedidoInstalar = null;
  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); pedidoInstalar = ev; $$('[data-instalar]').forEach(b => { b.hidden = false; }); });
  window.addEventListener('appinstalled', () => { pedidoInstalar = null; $$('[data-instalar]').forEach(b => { b.hidden = true; }); P3.toast('Aplicativo instalado.'); });
  P3.podeInstalar = () => !instalado() && (!!pedidoInstalar || ehIOS());
  P3.instalarApp = async function () {
    if (pedidoInstalar) {
      pedidoInstalar.prompt();
      try { await pedidoInstalar.userChoice; } catch (e) { /* cancelado */ }
      pedidoInstalar = null; $$('[data-instalar]').forEach(b => { b.hidden = true; });
      return;
    }
    P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Instalar no iPhone',
      html: `<header class="modal-cab"><h2 class="modal-titulo">Instalar no iPhone / iPad</h2>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <div class="modal-corpo"><ol class="passos-instalar">
          <li>Abra este site no <b>Safari</b> (no Chrome do iPhone também funciona pelo menu <b>Compartilhar</b>).</li>
          <li>Toque em <b>Compartilhar</b> (quadrado com a seta para cima).</li>
          <li>Role e toque em <b>Adicionar à Tela de Início</b>.</li>
          <li>Confirme em <b>Adicionar</b>. O ícone P3 aparece na tela inicial.</li></ol></div>
        <footer class="modal-rodape"><button type="button" class="btn btn-primario" data-fechar>Entendi</button></footer>`
    });
  };

  P3.abrirMais = function () {
    const u = P3.state.usuario;
    const escuro = P3.tema() === 'dark';
    const c = P3.abrirCamada({
      tipo: 'painel', classe: 'folha', titulo: 'Menu',
      html: `<div class="folha-alca"></div>
        <div class="folha-usuario">${P3.avatar(u, 44)}<div><strong>${esc(u.nome)}</strong><span>${esc(u.email)} · ${esc(u.perfil)}</span></div></div>
        <nav class="folha-nav">${P3.navPermitida().map(n => itemNav(n, n.id === rotaAtual())).join('')}</nav>
        <div class="folha-acoes">
          <button class="btn" onclick="P3.recarregar()">${ICON('atualizar', 16)} Atualizar</button>
          <button class="btn" onclick="P3.alternarTema()"><span data-tema-ico>${ICON(escuro ? 'sol' : 'lua', 16)}</span> Tema</button>
          <button class="btn" onclick="P3.sair()">${ICON('sair', 16)} Sair</button>
          <button class="btn btn-primario btn-instalar" data-instalar onclick="P3.instalarApp()"${P3.podeInstalar() ? '' : ' hidden'}>${ICON('download', 16)} Instalar aplicativo</button>
        </div>
        <footer class="assinatura">${esc(ASSINATURA)}</footer>`
    });
    $$('.nav-item', c.el).forEach(a => a.addEventListener('click', () => c.fechar()));
    atualizarBadges();
  };

  P3.definirTitulo = function (titulo, sub, acoesHtml) {
    $('#titulo').textContent = titulo;
    $('#subtitulo').textContent = sub || '';
    $('#acoes').innerHTML = acoesHtml || '';
    document.title = titulo + ' · Gestão P/3';
  };

  function renderRota() {
    if (P3.state.tela !== 'app' || !$('#view')) return;
    const id = rotaAtual();
    $$('[data-nav]').forEach(a => a.classList.toggle('ativo', a.dataset.nav === id));
    const view = P3.views[id] || P3.views.emBreve;
    const el = $('#view');
    el.className = 'conteudo conteudo-' + id;
    el.scrollTop = 0;
    view(el, P3.NAV.find(n => n.id === id));
    atualizarBadges();
  }
  P3.renderRota = renderRota;
  window.addEventListener('hashchange', renderRota);

  P3.views.emBreve = function (el, nav) {
    P3.definirTitulo(nav.rotulo, 'Módulo da próxima fase');
    el.innerHTML = `<div class="vazio vazio-grande">
      <div class="vazio-ico">${ICON(nav.icone, 26)}</div>
      <h2>${esc(nav.rotulo)} chega numa próxima fase</h2>
      <p class="texto-2">Este módulo já tem lugar reservado no layout e será construído nas próximas etapas, seguindo a especificação v5.0.</p>
    </div>`;
  };

  /* ---------- Sair ---------- */
  P3.sair = async function () {
    try { await API.call('logout'); } catch (e) { /* sessão pode já ter expirado */ }
    API.setToken(null);
    if (window.google && google.accounts) google.accounts.id.disableAutoSelect();
    pilha.slice().forEach(c => c.fechar());
    history.replaceState(null, '', location.pathname + location.search);
    P3.state = {};
    P3.telaLogin();
  };

  window.addEventListener('p3:sessao-expirada', ev => {
    pilha.slice().forEach(c => c.fechar());
    P3.state = {};
    P3.telaLogin(ev.detail || 'Sua sessão expirou. Entre novamente.');
  });

  /* ---------- Início ---------- */
  P3.iniciar = function () {
    if (API.token) carregarSistema();
    else P3.telaLogin();
  };
})();
