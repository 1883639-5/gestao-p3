/* Núcleo do sistema: estado, utilitários, login, layout, navegação, modais e avisos. */
(function () {
  const API = window.P3_API;
  const CFG = window.P3_CONFIG;
  const VERSAO = (window.P3_CONFIG && window.P3_CONFIG.AMBIENTE === 'teste' && window.P3_CONFIG.VERSAO) || '6.7.1';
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
  /** Seção dona da OS (v6.6): 'P3' ou '2ª CIA'. Demanda sem o campo é da P3. */
  P3.secaoOS = d => (d && d.Secao_OS) || 'P3';
  P3.secoesOS = () => P3.state.secoesOS || ['P3', '2ª CIA'];
  /** Selos da ciência (v6.6). Gestores: "✔ N" cientes e "Não cumprida"; Consultor: o que ele marcou. */
  P3.seloCiencia = function (d, compacto) {
    const c = (P3.state.ciencias || {})[d.ID];
    if (!c) return '';
    if (c.eu) return (c.eu.includes('ciente') ? `<span class="selo selo-ok" title="Você deu ciência">${ICON('check', 12)}${compacto ? '' : ' ciente'}</span>` : '') +
      (c.eu.includes('nao_cumprida') ? `<span class="selo selo-vermelho" title="Você marcou como não cumprida">${ICON('x', 12)}${compacto ? '' : ' não cumprida'}</span>` : '');
    return (c.cientes ? `<span class="selo selo-ok" title="${c.cientes} ${c.cientes === 1 ? 'Consultor ciente' : 'Consultores cientes'}">${ICON('check', 12)} ${c.cientes}</span>` : '') +
      (c.naoCumpridas ? `<span class="selo selo-vermelho" title="Consultor informou que não foi possível cumprir (justificativa nos comentários)">${ICON('x', 12)} Não cumprida</span>` : '');
  };
  /** Selo da seção no cartão, na Agenda e no painel; a P3 (a maioria) fica sem selo. */
  P3.seloSecao = d => P3.secaoOS(d) === 'P3' ? '' : `<span class="selo selo-cia" title="OS da ${esc(P3.secaoOS(d))}">${esc(P3.secaoOS(d))}</span>`;
  P3.iniciais = nome => String(nome || '?').replace(/^(\d+º\s*)?(Sd|Cb|Sgt|Ten|Cap|Maj|Ten\.?-?Cel|Cel)\.?\s+/i, '')
    .split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?';
  /** Nome mostrado na saudação e no menu: nome de guerra; se vazio, o primeiro nome. [v6.5.3] */
  P3.nomeExibicao = function (u) {
    if (!u) return '';
    if (u.nomeGuerra) return u.nomeGuerra;
    return String(u.nome || u.email || '').replace(/^(\d+º\s*)?(Sd|Cb|Sgt|Ten|Cap|Maj|Ten\.?-?Cel|Cel)\.?\s+/i, '').split(/\s+/)[0] || '';
  };
  P3.saudacao = function () {
    const h = new Date().getHours();
    return (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + ', ' + P3.nomeExibicao(P3.state.usuario);
  };

  /* ---------- Dias da demanda (período principal + dias não corridos) [v6.5.3] ---------- */
  P3.datasExtras = function (d) {
    try {
      const a = typeof d.Datas_Extras === 'string' ? JSON.parse(d.Datas_Extras || '[]') : (d.Datas_Extras || []);
      return Array.isArray(a) ? a.filter(x => x && x.i && x.f) : [];
    } catch (e) { return []; }
  };
  /** Lista [{i, f, extra}] em ordem; i/f no formato yyyy-MM-ddTHH:mm. */
  P3.ocorrencias = function (d) {
    const l = d.Data_Inicio ? [{ i: String(d.Data_Inicio), f: String(d.Data_Fim || d.Data_Inicio), extra: false }] : [];
    return l.concat(P3.datasExtras(d).map(x => ({ i: x.i, f: x.f, extra: true }))).sort((a, b) => a.i < b.i ? -1 : 1);
  };
  P3.primeiraData = d => (P3.ocorrencias(d)[0] || { i: String(d.Data_Inicio || '') }).i;
  P3.ultimaData = d => P3.ocorrencias(d).reduce((m, o) => (o.f > m ? o.f : m), String(d.Data_Fim || d.Data_Inicio || ''));
  /** A demanda acontece no dia (yyyy-MM-dd)? Devolve a ocorrência daquele dia ou null. */
  P3.ocorreEm = (d, dia) => P3.ocorrencias(d).find(o => o.i.slice(0, 10) <= dia && o.f.slice(0, 10) >= dia) || null;
  /** Alguma ocorrência toca o intervalo [ini, fim] (datas yyyy-MM-dd)? */
  P3.ocorreEntre = (d, ini, fim) => P3.ocorrencias(d).some(o => o.i.slice(0, 10) <= fim && o.f.slice(0, 10) >= ini);
  /** Cópia da demanda com as datas do dia pedido (para listas de "hoje" e "próximos dias"). */
  P3.naDia = (d, dia) => { const o = P3.ocorreEm(d, dia); return o ? Object.assign({}, d, { Data_Inicio: o.i, Data_Fim: o.f, _extra: o.extra }) : null; };
  P3.comecaEm = (d, dia) => { const o = P3.ocorrencias(d).find(x => x.i.slice(0, 10) === dia); return o ? Object.assign({}, d, { Data_Inicio: o.i, Data_Fim: o.f, _extra: o.extra }) : null; };
  P3.diaRelativo = n => { const x = new Date(); x.setDate(x.getDate() + n); return P3.ymd(x); };

  P3.avatar = function (u, tam) {
    const s = tam || 32;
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
    { id: 'mapa', rotulo: 'Mapa Força', icone: 'usuarios', perfis: GEST, grupo: 'Operacional' },
    { id: 'numeracao', rotulo: 'Numeração', icone: 'numeracao', perfis: GEST, grupo: 'Operacional' },
    { id: 'escalas', rotulo: 'Escalas', icone: 'escalas', perfis: TODOS, grupo: 'Publicações' },
    { id: 'documentos', rotulo: 'Documentos', icone: 'documentos', perfis: TODOS, grupo: 'Publicações' },
    { id: 'relatorios', rotulo: 'Relatórios', icone: 'relatorios', perfis: ['Administrador'], grupo: 'Gestão' },
    { id: 'etiquetas', rotulo: 'Equipes/Unidades', icone: 'etiquetas', perfis: GEST, grupo: 'Gestão' },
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
          <div class="login-brasao">${BRASAO(96)}</div>
          <h1>Gestão P/3</h1>
          <p class="texto-2">14º Batalhão de Polícia Militar · Seção de Planejamento</p>
          <div id="login-area" class="login-area"></div>
          ${aviso ? `<div class="aviso aviso-alerta">${ICON('alerta', 16)}<span>${esc(aviso)}</span></div>` : ''}
          <p class="texto-3 login-nota">Acesso restrito a usuários autorizados pela P/3.<br>Entre com o seu e-mail institucional.</p>
          <div class="login-links">
            <button type="button" class="link" id="lg-como">${ICON('ajuda', 15)} Como obter acesso</button>
            <a href="privacidade.html#policiamento" class="link">${ICON('documentos', 15)} Solicitar policiamento para evento</a>
            <a href="privacidade.html" class="link">${ICON('cadeado', 15)} Política de privacidade</a>
          </div>
        </div>
        <footer class="assinatura">${esc(ASSINATURA)}</footer>
      </div>`;

    $('#lg-como').onclick = P3.comoObterAcesso;
    const area = $('#login-area');
    if (API.demo) return escolhaPerfil(area, false);
    area.innerHTML = `<div class="carregando">${spinner()} Carregando…</div>`;
    API.call('config.publica').then(cfg => {
      P3.SECOES = (cfg && cfg.secoes) || null;   // v6.6: só o Supabase manda a lista de seções
      if (cfg && cfg.modoTeste) {
        escolhaPerfil(area, true);
        // v6.6: no ambiente de teste os alunos entram pelo código e o Administrador cadastrado, pela Conta Google.
        if (API.supabase && CFG.AMBIENTE === 'teste') googleNoTeste(area, escuro);
      } else loginGoogle(area, escuro);
    }).catch(() => loginGoogle(area, escuro));
  };

  /* Perfis e quem usa cada um (aparece na entrada e na Administração). */
  P3.PERFIS = [
    { id: 'Administrador', quem: 'Gestores do Sistema', faz: 'Tudo, inclusive usuários, colunas, auditoria e relatórios', ico: 'admin' },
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
      ? 'Modo de teste ativado pela P/3. O login com Conta Google está desligado.'
      : 'Modo demonstração: nenhum dado real é usado.';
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

  function googleNoTeste(area, escuro) {
    $('.login-nota').innerHTML = 'Modo de teste ativado pela P/3. Alunos entram com o código.';
    area.insertAdjacentHTML('beforeend', `<p class="texto-3">Administrador cadastrado: entre com a Conta Google</p>
      <div id="login-google" class="login-area"></div>`);
    loginGoogle($('#login-google', area), escuro);
  }

  function loginGoogle(area, escuro) {
    if (!CFG.GOOGLE_CLIENT_ID) {
      area.innerHTML = `<div class="aviso aviso-alerta">${ICON('alerta', 16)}<span>Falta preencher GOOGLE_CLIENT_ID em js/config.js.</span></div>`;
      return;
    }
    area.innerHTML = `<div id="gbtn" class="gbtn"><div class="skeleton" style="height:44px;width:260px;border-radius:22px"></div></div>`;
    // v6.6: com o Supabase, o Google recebe o resumo (SHA-256) de um nonce e o Supabase confere com o nonce puro.
    const nonce = API.supabase ? novoNonce() : null;
    Promise.all([carregarGoogle(), nonce ? sha256Hex(nonce) : null]).then(([, resumo]) => {
      google.accounts.id.initialize({
        client_id: CFG.GOOGLE_CLIENT_ID,
        callback: r => { credencial = r.credential; entrar(nonce ? { credential: r.credential, nonce } : { credential: r.credential }); },
        ...(resumo ? { nonce: resumo } : {}),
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

  function novoNonce() {
    const b = new Uint8Array(24);
    crypto.getRandomValues(b);
    return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  }
  async function sha256Hex(txt) {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return Array.from(new Uint8Array(h), x => x.toString(16).padStart(2, '0')).join('');
  }

  let googlePromise = null, credencial = null;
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
      area.innerHTML = `<div class="carregando">${spinner()} Acesso liberado. Carregando os dados…</div>`;
      await carregarSistema();
    } catch (e) {
      P3.telaLogin(e.message);
    }
  }

  /** Perfis que o próprio policial escolhe ao pedir acesso. [v6.5.3] */
  const FUNCOES_PEDIDO = [
    { id: 'Operador', txt: 'Auxiliares das seções (P1, P3, SJD, 1ª Cia…) e Supervisores (Capitães e Majores).' },
    { id: 'Consultor', txt: 'Quem exerce a função de CPU (Coordenador de Policiamento da Unidade) ou Adjunto.' },
    { id: 'Administrador', txt: 'Somente os gestores do sistema na P/3.' }
  ];

  function telaPendente(r) {
    if (r.motivo === 'formulario') return formularioAcesso(r);
    const inativo = r.motivo === 'inativo';
    $('#login-area').innerHTML = `
      <div class="pendente">
        <div class="pendente-ico">${ICON(inativo ? 'alerta' : 'relogio', 22)}</div>
        <h2>${inativo ? 'Acesso desativado' : 'Pedido enviado'}</h2>
        <p class="texto-2">${inativo
          ? 'Sua conta está desativada no sistema. Procure a P/3 para reativar.'
          : 'Seu pedido de acesso foi registrado e aguarda o Administrador. Depois de liberado, entre novamente com o mesmo e-mail.'}</p>
        <div class="pendente-email">${esc(r.email)}</div>
        <button class="btn" onclick="P3.telaLogin()">Usar outra conta</button>
      </div>`;
  }

  P3.telaPendente = telaPendente;

  /** Primeiro acesso de quem ainda não tem permissão: nome completo, nome de guerra e função. */
  function formularioAcesso(r) {
    $('.login-nota').innerHTML = '';
    // No Supabase a seção é obrigatória: sem a lista (falha ao abrir a tela), busca de novo antes do formulário. [v6.6]
    if (API.supabase && !P3.SECOES) {
      $('#login-area').innerHTML = `<div class="carregando">${spinner()} Carregando…</div>`;
      API.call('config.publica').then(cfg => {
        P3.SECOES = (cfg && cfg.secoes) || null;
        if (!P3.SECOES) throw new Error('sem seções');
        formularioAcesso(r);
      }).catch(() => {
        $('#login-area').innerHTML = `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>Não foi possível carregar o formulário. Verifique a internet e tente de novo.</span></div>
          <button class="btn btn-primario btn-bloco" id="pedido-tentar">Tentar de novo</button>`;
        $('#pedido-tentar').onclick = () => formularioAcesso(r);
      });
      return;
    }
    $('#login-area').innerHTML = `
      <form class="pedido form" id="pedido" novalidate>
        <div class="pedido-cab"><h2>Pedir acesso</h2><span class="pendente-email">${esc(r.email)}</span></div>
        <label class="campo"><span>Nome completo *</span><input name="nome" maxlength="120" autocomplete="name" value="${esc(r.nome || '')}" placeholder="Ex.: João da Silva Santos"></label>
        <label class="campo"><span>Nome de guerra *</span><input name="nomeGuerra" maxlength="40" placeholder="Ex.: Silva"></label>
        <fieldset class="campo pedido-funcoes"><legend>Função (tipo de usuário) *</legend>
          ${FUNCOES_PEDIDO.map(f => `<label class="pedido-funcao"><input type="radio" name="perfil" value="${f.id}"><span><strong>${f.id}</strong><small>${esc(f.txt)}</small></span></label>`).join('')}
        </fieldset>
        ${P3.SECOES ? `<label class="campo"><span>Seção *</span><select name="secao"><option value="">Escolha…</option>${P3.SECOES.map(s => `<option>${esc(s)}</option>`).join('')}</select></label>` : ''}
        <p class="texto-3 pedido-nota">O Administrador confere o pedido e pode ajustar a função${P3.SECOES ? ' e a seção' : ''} antes de liberar.</p>
        <div id="pedido-erro"></div>
        <button class="btn btn-primario btn-bloco" id="pedido-ok">${ICON('enviar', 16)} Enviar pedido</button>
        <button type="button" class="btn btn-bloco" onclick="P3.telaLogin()">Cancelar</button>
      </form>`;
    const f = $('#pedido');
    f.onsubmit = async ev => {
      ev.preventDefault();
      const erro = m => { $('#pedido-erro').innerHTML = m ? `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(m)}</span></div>` : ''; };
      const nome = f.elements.nome.value.trim(), nomeGuerra = f.elements.nomeGuerra.value.trim();
      const p = f.querySelector('input[name=perfil]:checked');
      if (nome.split(/\s+/).length < 2) return erro('Informe o nome completo.');
      if (!nomeGuerra) return erro('Informe o nome de guerra.');
      if (!p) return erro('Escolha a função.');
      const secao = f.elements.secao ? f.elements.secao.value : undefined;
      if (f.elements.secao && !secao) return erro('Escolha a sua seção.');
      const btn = $('#pedido-ok');
      btn.disabled = true; btn.innerHTML = spinner() + ' Enviando…';
      try {
        const resp = await API.call('acesso.solicitar', { credential: credencial, nome, nomeGuerra, perfil: p.value, secao });
        if (resp.motivo === 'liberado') return P3.telaLogin('Seu acesso já está liberado. Entre novamente.');
        telaPendente(resp);
      } catch (e) {
        btn.disabled = false; btn.innerHTML = ICON('enviar', 16) + ' Enviar pedido';
        erro(e.code === 'LOGIN' ? 'O login expirou. Clique em Cancelar e entre de novo.' : e.message);
      }
    };
  }

  /** Tutorial da tela de entrada. */
  P3.comoObterAcesso = function () {
    P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Como obter acesso',
      html: `<header class="modal-cab"><h2 class="modal-titulo">Como obter acesso</h2>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <div class="modal-corpo tutorial">
          <ol class="passos-instalar">
            <li>Clique em <b>Fazer login com o Google</b> e entre com o seu <b>e-mail e senha institucionais</b>: <code>seu.usuario@pm.pr.gov.br</code> (a parte antes do @ é a sua, individual).</li>
            <li>Conclua as etapas de validação que o Google pedir.</li>
            <li>Na primeira vez, o sistema mostra o formulário <b>Pedir acesso</b>. Preencha <b>nome completo</b>, <b>nome de guerra</b> e a <b>função</b>.</li>
            <li>Aguarde o Administrador da P/3 liberar. Depois, entre novamente com o mesmo e-mail.</li>
            <li>No primeiro acesso liberado, leia os <b>Termos de uso</b> e clique em <b>Ciente</b>.</li>
          </ol>
          <h3 class="tutorial-sub">Qual função escolher</h3>
          <ul class="tutorial-funcoes">
            ${FUNCOES_PEDIDO.map(f => `<li><b>${f.id}</b>: ${esc(f.txt)}</li>`).join('')}
          </ul>
        </div>
        <footer class="modal-rodape"><button type="button" class="btn btn-primario" data-fechar>Entendi</button></footer>`
    });
  };

  /* ---------- Carga do sistema ---------- */
  const spinner = () => '<span class="spinner"></span>';
  P3.spinner = spinner;

  /* Cópia local dos dados: o sistema abre na hora e atualiza em seguida. Apagada ao sair. [v6.5.3] */
  const CHAVE_COPIA = API.chave('copia');   // p3t_copia no ambiente de teste [v6.6]
  function lerCopia() {
    if (API.demo || !API.token) return null;
    try {
      const c = JSON.parse(localStorage.getItem(CHAVE_COPIA) || 'null');
      return c && c.token === API.token && Date.now() - c.quando < 6 * 3600000 ? c.dados : null;
    } catch (e) { return null; }
  }
  function gravarCopia(dados) {
    if (API.demo || !API.token) return;
    try { localStorage.setItem(CHAVE_COPIA, JSON.stringify({ token: API.token, quando: Date.now(), dados })); } catch (e) { /* sem espaço: segue sem cópia */ }
  }
  P3.apagarCopia = () => { try { localStorage.removeItem(CHAVE_COPIA); } catch (e) {} };

  function sinalAtualizando(sim) {
    const b = $('[data-atualizando]');
    if (b) b.hidden = !sim;
  }

  async function carregarSistema() {
    P3.state.tela = 'app';
    const copia = lerCopia();
    if (copia) {
      Object.assign(P3.state, copia);
      montarLayout();
      renderRota();
      sinalAtualizando(true);
    } else if (!$('.app')) $('#root').innerHTML = esqueleto();
    try {
      const dados = await API.call('bootstrap');
      gravarCopia(dados);
      Object.assign(P3.state, dados);
      if (!copia) montarLayout();
      else atualizarCabecalhoUsuario();
      renderRota();
      sinalAtualizando(false);
      if (dados.termosPendentes) P3.termosDeUso();
    } catch (e) {
      sinalAtualizando(false);
      if (e.code === 'SESSAO') return;
      if (copia && e.code === 'REDE') return P3.toast('Sem conexão: mostrando os últimos dados carregados.', 'erro');
      P3.telaLogin(e.message);
    }
  }
  P3.recarregar = async function (silencioso) {
    sinalAtualizando(true);
    try {
      const dados = await API.call('bootstrap');
      gravarCopia(dados);
      Object.assign(P3.state, dados);
      atualizarBadges();
      renderRota();
      if (!silencioso) P3.toast('Dados atualizados.');
    } catch (e) { P3.falha(e); }
    sinalAtualizando(false);
  };

  function atualizarCabecalhoUsuario() {
    const u = P3.state.usuario;
    $$('[data-nome-usuario]').forEach(el => { el.textContent = P3.nomeExibicao(u); });
  }

  /** Termos de uso: aparecem no primeiro acesso e só fecham com "Ciente". */
  P3.termosDeUso = function () {
    let aceito = false;
    const c = P3.abrirCamada({
      classe: 'modal-medio termos', titulo: 'Termos de uso', antesDeFechar: () => aceito,
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">Termos de uso</h2><span class="num-previsto">Leia antes de usar o sistema</span></div></header>
        <div class="modal-corpo termos-corpo">
          <p>Olá, <b>${esc(P3.nomeExibicao(P3.state.usuario))}</b>. O Sistema de Gestão P/3 do 14º BPM é uma ferramenta de <b>uso exclusivamente institucional</b>. Ao continuar, você declara estar ciente de que:</p>
          <ol>
            <li>As informações do sistema (demandas, escalas, documentos, anexos e comentários) são de uso interno da Polícia Militar do Paraná e só podem ser usadas em serviço.</li>
            <li><b>Compartilhar informações do sistema com terceiros</b> (prints, cópias, encaminhamentos ou relatos) sem autorização pode configurar <b>transgressão disciplinar</b>, sem prejuízo de outras responsabilidades legais.</li>
            <li><b>Todas as ações são registradas</b> (entrada, saída, cadastros, alterações, comentários, anexos e exclusões), com data, hora e usuário, e passam por <b>auditoria</b>.</li>
            <li>O acesso é <b>pessoal e intransferível</b>. Não compartilhe sua conta nem use o sistema logado com o acesso de outro policial.</li>
            <li><b>Saia do sistema (Sair) ao término do serviço</b>, principalmente em computadores e celulares compartilhados. Ao sair, os dados guardados no aparelho são apagados.</li>
            <li>Não instale o aplicativo nem salve arquivos do sistema em aparelhos de terceiros.</li>
            <li>Mantenha seus dados atualizados e comunique à P/3 qualquer acesso indevido, erro ou suspeita de vazamento pelo e-mail <b>14bpm-p3@pm.pr.gov.br</b> ou pela tela Atualizações.</li>
          </ol>
          <p class="texto-3">O aceite fica registrado com data e hora no seu histórico. Detalhes sobre os dados tratados estão na <a href="privacidade.html" target="_blank" rel="noopener" class="link">Política de privacidade</a>.</p>
        </div>
        <footer class="modal-rodape"><button type="button" class="btn" onclick="P3.sair()">Sair</button>
          <button type="button" class="btn btn-primario" id="termos-ok">${ICON('check', 16)} Ciente</button></footer>`
    });
    $('#termos-ok', c.el).onclick = async () => {
      const b = $('#termos-ok', c.el);
      b.disabled = true; b.innerHTML = spinner() + ' Registrando…';
      try {
        await API.call('termos.aceitar');
        aceito = true; P3.state.termosPendentes = false;
        gravarCopia(Object.assign({}, lerCopia() || {}, { termosPendentes: false }));
        c.fechar();
      } catch (e) { b.disabled = false; b.innerHTML = ICON('check', 16) + ' Ciente'; P3.falha(e); }
    };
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
          <div class="marca">${BRASAO(46)}<div><strong>Gestão P/3</strong><span>14º BPM</span></div></div>
          <nav class="nav">
            ${grupos.map(g => `<div class="nav-grupo">${g}</div>` + nav.filter(n => n.grupo === g).map(n => itemNav(n)).join('')).join('')}
          </nav>
          <div class="sidebar-rodape">
            <div class="usuario-card">
              ${P3.avatar(u, 34)}
              <div class="usuario-info"><strong data-nome-usuario>${esc(P3.nomeExibicao(u))}</strong><span>${esc(u.perfil)}</span></div>
              <button class="btn-icone" onclick="P3.alternarTema()" title="Alternar tema" data-tema-ico>${ICON(escuro ? 'sol' : 'lua', 18)}</button>
              <button class="btn-icone" onclick="P3.sair()" title="Sair">${ICON('sair', 18)}</button>
            </div>
            <button class="btn btn-instalar" data-instalar onclick="P3.instalarApp()"${P3.podeInstalar() ? '' : ' hidden'}>${ICON('download', 16)} Instalar aplicativo</button>
          </div>
        </aside>

        <div class="principal">
          <header class="topo">
            <div class="topo-marca">${BRASAO(34)}</div>
            <div class="topo-titulo"><h1 id="titulo"></h1><p id="subtitulo"></p></div>
            <div class="topo-acoes" id="acoes"></div>
            <span class="atualizando" data-atualizando hidden>${spinner()} atualizando…</span>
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
        <div class="folha-usuario">${P3.avatar(u, 44)}<div><strong>${esc(P3.nomeExibicao(u))}</strong><span>${esc(u.nome)} · ${esc(u.perfil)}</span><span>${esc(u.email)}</span></div></div>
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
    P3.apagarCopia();
    API.setToken(null);
    if (window.google && google.accounts) google.accounts.id.disableAutoSelect();
    pilha.splice(0).forEach(c => c.el.remove());
    document.body.classList.remove('travado');
    history.replaceState(null, '', location.pathname + location.search);
    P3.state = {};
    P3.telaLogin();
  };

  // O Google não respondeu na 1ª tentativa e o sistema repetiu sozinho. [v6.5.5]
  let avisouRepeticao = 0;
  window.addEventListener('p3:repetindo', () => {
    if (Date.now() - avisouRepeticao < 15000) return;
    avisouRepeticao = Date.now();
    P3.toast('O Google demorou a responder. Tentando de novo…');
  });

  window.addEventListener('p3:sessao-expirada', ev => {
    P3.apagarCopia();
    pilha.splice(0).forEach(c => c.el.remove());
    document.body.classList.remove('travado');
    P3.state = {};
    P3.telaLogin(ev.detail || 'Sua sessão expirou. Entre novamente.');
  });

  /* ---------- Início ---------- */
  P3.iniciar = function () {
    if (CFG.AMBIENTE === 'teste' && !$('.faixa-teste')) {
      document.body.insertAdjacentHTML('afterbegin', '<div class="faixa-teste" role="note">AMBIENTE DE TESTE — o que for lançado aqui não vale</div>');
    }
    if (API.token) carregarSistema();
    else P3.telaLogin();
  };
})();
