/* Comunicação com o back-end: Supabase (v6.6, quando houver SUPABASE_URL) ou Apps Script (API_URL).
   Sem nenhum dos dois, usa o modo demonstração. */
(function () {
  const cfg = window.P3_CONFIG;
  const PEDIU_DEMO = new URLSearchParams(location.search).has('demo');
  const SUPA = !!cfg.SUPABASE_URL && !PEDIU_DEMO;
  const DEMO = !SUPA && (!cfg.API_URL || PEDIU_DEMO);
  // Se a biblioteca do Supabase não carregou (rede ruim), a página abre e cada chamada pede para atualizar.
  const BIBLIOTECA = SUPA && !!window.supabase && typeof window.supabase.createClient === 'function';
  const sb = BIBLIOTECA ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_CHAVE, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  }) : null;
  // O site oficial e o ambiente de teste ficam no mesmo endereço (github.io) e dividem o armazenamento do
  // navegador: no teste, tudo que é guardado leva outro prefixo, para um não derrubar nem mostrar o outro. [v6.6]
  const PREFIXO = cfg.AMBIENTE === 'teste' ? 'p3t_' : 'p3_';
  const CHAVE = PREFIXO + 'sessao';
  const CHAVE_TEMPOS = PREFIXO + 'tempos';
  const CHAVE_FALHAS = PREFIXO + 'falhas';
  const MAX_FALHAS = 200;
  const AVISAR_APOS = 12000;                    // só avisa "tentando de novo" se a espera já incomoda
  const PAUSAS = [300, 800, 1500, 2500];        // pausa antes de cada repetição

  /** Quanto esperar em cada tentativa (ms). */
  function limitesDe(acao, ponte) {
    if (/enviar$/.test(acao)) return [120000, 120000];
    if (ponte && acao === 'backup.agora') return [150000, 150000];       // a planilha tem uma aba por tabela
    if (ponte && acao === 'transferencia.iniciar') return [60000, 60000];  // a ponte processa 25 s antes de responder
    if (/^(backup\.agora|demandas\.arquivarLote)$/.test(acao)) return [60000, 60000];
    if (acao === 'arquivo.baixar') return [40000, 40000, 60000];      // até 5 MB em base64
    if (acao === 'bootstrap') return [12000, 12000, 15000, 20000];
    return [8000, 8000, 10000, 15000, 20000];
  }

  /** Uma tentativa. O limite vale até o fim do corpo da resposta, não só até os cabeçalhos. */
  async function tentar(url, corpo, limite) {
    const ctrl = window.AbortController ? new AbortController() : null;
    const relogio = ctrl ? setTimeout(() => ctrl.abort(), limite) : null;
    let resp = null;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: corpo,
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined
      });
      const txt = await resp.text();
      try { return { json: JSON.parse(txt), status: resp.status }; } catch (e) { return { tipo: 'resposta', status: resp.status }; }
    } catch (e) {
      const tempo = !!(ctrl && ctrl.signal.aborted);
      return { tipo: resp ? 'corpo' : (tempo ? 'tempo' : 'rede'), status: resp ? resp.status : 0 };
    } finally { clearTimeout(relogio); }
  }

  function erroDe(r, acao, ponte) {
    if (r.tipo === 'resposta') return Object.assign(new Error((ponte ? 'A ponte com o Google Drive devolveu' : 'O Google devolveu') + ' uma resposta inválida (' + acao + '). Tente de novo em instantes.'), { code: 'RESPOSTA' });
    if (r.tipo === 'rede') return Object.assign(new Error('Sem conexão com o servidor. Verifique sua internet.'), { code: 'REDE' });
    return Object.assign(new Error((ponte ? 'A ponte com o Google Drive não respondeu (' : 'O servidor do Google não respondeu (') + acao + '), mesmo depois de várias tentativas. Se estava salvando, atualize e confira antes de repetir.'), { code: 'TEMPO' });
  }

  /** Registro das tentativas perdidas, só neste navegador: hora, ação, tentativa, tipo, duração e status. [v6.5.7] */
  function anotarFalhas(novas) {
    if (!novas.length) return;
    try {
      const l = JSON.parse(localStorage.getItem(CHAVE_FALHAS) || '[]').concat(novas);
      localStorage.setItem(CHAVE_FALHAS, JSON.stringify(l.slice(-MAX_FALHAS)));
    } catch (e) { /* registro nunca atrapalha */ }
  }

  /** Guarda no navegador o tempo de cada ação (o que o usuário sente) e o tempo do servidor. [v6.5.3] */
  function medir(acao, total, servidor) {
    if (!acao || acao === 'desempenho.dados') return;
    try {
      const m = JSON.parse(localStorage.getItem(CHAVE_TEMPOS) || '{}');
      const x = m[acao] || [0, 0, 0, 0];
      x[0]++; x[1] += total; x[2] = Math.max(x[2], total); x[3] += servidor || 0;
      m[acao] = x;
      localStorage.setItem(CHAVE_TEMPOS, JSON.stringify(m));
    } catch (e) { /* medição nunca atrapalha */ }
  }

  function novoRid() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  }

  /* ---------- Apps Script (v6.5) e ponte com o Google Drive (v6.6 etapa 7b) ----------
     O mesmo laço serve aos dois: o servidor oficial (API_URL) e a ponte (PONTE_URL). Nenhuma chamada espera para sempre.
     O Google às vezes perde o pedido ou a resposta: quase sempre a resposta chega em 1 a 3 s, então a espera é curta
     e o pedido é repetido com o mesmo identificador (rid): o servidor reconhece e não grava duas vezes.
     [v6.5.5; esperas curtas na v6.5.7] */
  async function chamarApps(api, url, token, action, data, t0, ponte) {
    const rotulo = ponte ? 'ponte.' + action : action;
    const limites = limitesDe(action, ponte);
    const rid = novoRid();
    const corpo = JSON.stringify({ action: action, token: token, data: data, rid: rid });
    const perdas = [];
    let json = null, erro = null, tentativa = 0;
    while (tentativa < limites.length && !json) {
      if (tentativa && performance.now() - t0 > AVISAR_APOS) window.dispatchEvent(new CustomEvent('p3:repetindo', { detail: action }));
      const t1 = performance.now();
      const r = await tentar(url, corpo, limites[tentativa]);
      tentativa++;
      if (r.json && r.json.code !== 'ANDAMENTO') { json = r.json; break; }
      erro = r.json ? Object.assign(new Error(r.json.erro), { code: 'ANDAMENTO' }) : erroDe(r, action, ponte);
      perdas.push({ h: new Date().toISOString(), a: rotulo, n: tentativa, t: r.json ? 'andamento' : r.tipo, ms: Math.round(performance.now() - t1), s: r.status || 0 });
      if (tentativa >= 2 && navigator.onLine === false) break;
      if (tentativa < limites.length) await new Promise(ok => setTimeout(ok, r.json ? 2500 : PAUSAS[tentativa - 1]));
    }
    if (json && json.rep && perdas.length) perdas[0].x = 1;   // o Google já tinha executado; só a resposta se perdeu
    anotarFalhas(perdas);
    if (!json) {
      medir(rotulo + ' (falhou)', Math.round(performance.now() - t0), 0);
      throw erro;
    }

    medir(tentativa > 1 ? rotulo + ' (' + tentativa + 'ª tentativa)' : rotulo, Math.round(performance.now() - t0), json.ms);
    if (!json.ok) {
      const err = Object.assign(new Error(json.erro || 'Erro inesperado.'), { code: json.code });
      if (json.code === 'SESSAO') {
        api.setToken(null);
        window.dispatchEvent(new CustomEvent('p3:sessao-expirada', { detail: json.erro }));
      }
      throw err;
    }
    return json.data;
  }

  /* ---------- Supabase (v6.6) ----------
     Cada ação vira uma função do banco: 'demanda.salvar' → rpc('demanda_salvar', { dados }).
     O erro vem com o código no hint (SESSAO, VALIDACAO…). Leituras: 10 s e uma repetição.
     Gravações levam um _rid e são repetidas até 3 vezes com o mesmo _rid: se a resposta se perdeu,
     o banco devolve a resposta já dada sem gravar de novo. [v6.6 etapa 4] */
  // Ações que mexem no Google Drive passam pela ponte (Apps Script); as demais, pelo banco. [v6.6 etapa 7b]
  const PONTE = /^(documento\.enviar|sistema\.dados|backup\.agora|transferencia\.iniciar)$/;
  const SO_LEITURA = /^(bootstrap|config\.publica|arquivo\.baixar|usuario\.historico|mapa\.relatorio|[a-z]+\.(listar|dados|conferir|espaco|estado))$/;

  async function rpcUmaVez(nome, data, limite) {
    const ctrl = new AbortController();
    const relogio = setTimeout(() => ctrl.abort(), limite);
    try {
      const r = await sb.rpc(nome, { dados: data }).abortSignal(ctrl.signal);
      if (r.error && !r.status) return { perdida: ctrl.signal.aborted ? 'tempo' : 'rede' };
      return r;
    } catch (e) {
      return { perdida: ctrl.signal.aborted ? 'tempo' : 'rede' };
    } finally { clearTimeout(relogio); }
  }

  async function callSupabase(api, action, data, t0) {
    if (!sb) {
      throw Object.assign(new Error('Não foi possível carregar o sistema. Verifique a internet e atualize a página.'), { code: 'CARREGAR' });
    }
    data = data || {};
    if (action === 'login' && data.credential) {
      const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token: data.credential, nonce: data.nonce });
      if (error) throw Object.assign(new Error('Não foi possível validar o login do Google. Tente novamente.'), { code: 'LOGIN' });
    }
    // Modo de teste: sessão anônima do Supabase; o banco confere o código e guarda o perfil dessa sessão.
    // Reaproveita a sessão anônima que já existe: cada sessão nova é um usuário a mais no Supabase,
    // que limita quantas são criadas por hora (no quartel todos saem pelo mesmo endereço).
    if (action === 'login.teste') {
      const atual = await sb.auth.getSession().catch(() => null);
      const sessao = atual && atual.data && atual.data.session;
      const { error } = sessao && sessao.user && sessao.user.is_anonymous ? { error: null } : await sb.auth.signInAnonymously();
      if (error) throw Object.assign(new Error('Não foi possível entrar no modo de teste agora. Tente de novo em instantes.'), { code: 'LOGIN' });
    }
    if (action === 'anexo.enviar' || action === 'escala.enviar') return enviarArquivo(api, action, data);
    if (action === 'arquivo.baixar') return baixarArquivo(api, data, t0);
    if (PONTE.test(action)) return chamarPonte(api, action, data, t0);
    return chamarRpc(api, action, data, t0);
  }

  /** Pede à ponte com o Google Drive. Quem chama é identificado pelo token de acesso do Supabase (o supabase-js o renova sozinho). */
  async function chamarPonte(api, action, data, t0) {
    if (!cfg.PONTE_URL) {
      throw Object.assign(new Error('A ponte com o Google Drive ainda não está ligada no ambiente de teste.'), { code: 'INDISPONIVEL' });
    }
    const atual = await sb.auth.getSession().catch(() => null);
    const sessao = atual && atual.data && atual.data.session;
    if (!sessao || !sessao.access_token) {
      const err = Object.assign(new Error('Sessão expirada. Entre novamente.'), { code: 'SESSAO' });
      api.setToken(null);
      window.dispatchEvent(new CustomEvent('p3:sessao-expirada', { detail: err.message }));
      throw err;
    }
    return chamarApps(api, cfg.PONTE_URL, sessao.access_token, action, data, t0, true);
  }

  /** Uma ação do site = uma função do banco, com repetição e medição. */
  async function chamarRpc(api, action, data, t0) {
    const nome = action.replace(/\./g, '_').toLowerCase();
    const leitura = SO_LEITURA.test(action);
    // O token do Google só serve para entrar no Supabase: não vai para o banco.
    const dados = Object.assign({}, data);
    delete dados.credential;
    delete dados.nonce;
    if (!leitura) dados._rid = novoRid();
    const limites = leitura ? [10000, 15000] : [12000, 15000, 20000];
    const perdas = [];
    let r = null;
    try {
      for (let i = 0; i < limites.length; i++) {
        const t1 = performance.now();
        r = await rpcUmaVez(nome, dados, limites[i]);
        if (!r.perdida) break;
        perdas.push({ h: new Date().toISOString(), a: action, n: i + 1, t: r.perdida, ms: Math.round(performance.now() - t1), s: 0 });
        if (i + 1 < limites.length) await new Promise(ok => setTimeout(ok, PAUSAS[i]));
      }
    } finally {
      if (action === 'logout') await sb.auth.signOut().catch(() => {});
    }
    anotarFalhas(perdas);
    if (r.perdida) {
      medir(action + ' (falhou)', Math.round(performance.now() - t0), 0);
      throw erroDe({ tipo: r.perdida }, action);
    }
    medir(perdas.length ? action + ' (2ª tentativa)' : action, Math.round(performance.now() - t0), 0);
    if (r.error) {
      // Só os erros do sistema trazem um código no hint (SESSAO, VALIDACAO…); o Supabase usa o hint para dicas em inglês.
      // Sessão do Supabase perdida ou vencida: o pedido vai sem login e o banco recusa antes de conferir o usuário.
      const semSessao = r.status === 401 || /^(42501|PGRST301|PGRST303)$/.test(r.error.code || '');
      const codigo = semSessao ? 'SESSAO' : /^[A-Z_]+$/.test(r.error.hint || '') ? r.error.hint : 'ERRO';
      const msg = semSessao ? 'Sessão expirada. Entre novamente.'
        : r.error.code === 'PGRST202' ? 'Esta função ainda não está disponível no ambiente de teste.'
        : (r.error.message || 'Erro inesperado.');
      const err = Object.assign(new Error(msg), { code: codigo });
      if (err.code === 'SESSAO') {
        api.setToken(null);
        window.dispatchEvent(new CustomEvent('p3:sessao-expirada', { detail: err.message }));
      }
      throw err;
    }
    const resp = r.data;
    // Código de teste errado volta como resposta (para o banco contar a tentativa) e vira erro aqui.
    if (action === 'login.teste' && resp && resp.autorizado === false) throw Object.assign(new Error(resp.erro || 'Código de teste incorreto.'), { code: 'LOGIN' });
    if (/^login(\.teste)?$/.test(action) && resp && resp.autorizado) resp.token = 'sb:' + resp.usuario.email;   // a cópia local fica ligada ao usuário
    // Ações que liberam arquivos devolvem {resposta, _remover}: o banco não apaga do Storage, quem apaga é o site.
    if (resp && typeof resp === 'object' && !Array.isArray(resp) && Array.isArray(resp._remover)) {
      await removerDoStorage(resp._remover);
      return resp.resposta;
    }
    return resp;
  }

  /* ---------- Arquivos no Supabase Storage (v6.6, etapa 7a) ----------
     Enviar: reservar (o banco valida e dá o caminho) → subir direto no Storage → confirmar (o banco confere o tamanho).
     Abrir: o banco confere a permissão e diz o caminho; o arquivo vem direto do Storage. */
  const BUCKET = 'arquivos';

  function erroArquivo(msg) { return Object.assign(new Error(msg), { code: 'ARQUIVO' }); }

  /** Espera a promessa até o limite; nunca lança: devolve {perdida: 'tempo'|'rede'} ou o resultado {data, error}. */
  function comLimite(promessa, ms) {
    return new Promise(ok => {
      const relogio = setTimeout(() => ok({ perdida: 'tempo' }), ms);
      Promise.resolve(promessa).then(r => { clearTimeout(relogio); ok(r || {}); }, () => { clearTimeout(relogio); ok({ perdida: 'rede' }); });
    });
  }

  /** Status HTTP de um erro do Storage (0 = falha de rede, sem resposta). */
  function statusDoStorage(erro) {
    return Number(erro && (erro.statusCode || erro.status)) || 0;
  }

  async function subirParaStorage(caminho, bytes, mime, nome) {
    const limites = [120000, 120000];
    const perdas = [];
    for (let i = 0; i < limites.length; i++) {
      const t1 = performance.now();
      const r = await comLimite(sb.storage.from(BUCKET).upload(caminho, bytes, { contentType: mime, upsert: false }), limites[i]);
      const status = statusDoStorage(r.error);
      // 409: o arquivo já chegou (a resposta anterior é que se perdeu).
      if (!r.perdida && (!r.error || status === 409 || /already exists|duplicate/i.test(r.error.message || ''))) {
        anotarFalhas(perdas);
        medir(perdas.length ? 'arquivo.subir (2ª tentativa)' : 'arquivo.subir', Math.round(performance.now() - t1), 0);
        return;
      }
      if (r.error && status === 413) { anotarFalhas(perdas); throw erroArquivo('"' + nome + '" passa de 5 MB.'); }
      if (r.error && status >= 400 && status < 500) break;   // recusado (política, tipo…): repetir não adianta
      perdas.push({ h: new Date().toISOString(), a: 'arquivo.subir', n: i + 1, t: r.perdida || 'rede', ms: Math.round(performance.now() - t1), s: status });
      if (i + 1 < limites.length) await new Promise(ok => setTimeout(ok, PAUSAS[i]));
    }
    anotarFalhas(perdas);
    medir('arquivo.subir (falhou)', 0, 0);
    throw erroArquivo('Não foi possível enviar o arquivo agora. Tente de novo.');
  }

  async function enviarArquivo(api, action, data) {
    const dados = Object.assign({}, data);
    const base64 = dados.base64;
    delete dados.base64;
    let bytes;
    try {
      const bin = atob(String(base64 || ''));
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } catch (e) {
      throw Object.assign(new Error('Arquivo corrompido. Tente de novo.'), { code: 'VALIDACAO' });
    }
    dados.arquivo = action === 'anexo.enviar' ? 'anexo' : 'escala';
    dados.tamanho = bytes.length;
    const reserva = await chamarRpc(api, 'arquivo.reservar', dados, performance.now());
    await subirParaStorage(reserva.caminho, bytes, dados.mime, dados.nomeArquivo);
    return chamarRpc(api, 'arquivo.confirmar', { caminho: reserva.caminho }, performance.now());
  }

  async function baixarArquivo(api, data, t0) {
    const info = await chamarRpc(api, 'arquivo.baixar', data, t0);
    // Arquivo que está só no Google Drive: o banco confere a permissão e a ponte entrega o arquivo (em base64).
    if (info && info.drive) return chamarPonte(api, 'arquivo.baixar', { tipo: data.tipo, id: data.id }, t0);
    const limites = [40000, 60000];
    const perdas = [];
    for (let i = 0; i < limites.length; i++) {
      const t1 = performance.now();
      const r = await comLimite(sb.storage.from(BUCKET).download(info.caminho), limites[i]);
      if (!r.perdida && !r.error && r.data) {
        anotarFalhas(perdas);
        medir(perdas.length ? 'arquivo.abrir (2ª tentativa)' : 'arquivo.abrir', Math.round(performance.now() - t1), 0);
        return { nome: info.nome, mime: info.mime, blob: r.data };
      }
      const status = statusDoStorage(r.error);
      perdas.push({ h: new Date().toISOString(), a: 'arquivo.abrir', n: i + 1, t: r.perdida || 'rede', ms: Math.round(performance.now() - t1), s: status });
      if (status >= 400 && status < 500) break;
      if (i + 1 < limites.length) await new Promise(ok => setTimeout(ok, PAUSAS[i]));
    }
    anotarFalhas(perdas);
    medir('arquivo.abrir (falhou)', 0, 0);
    throw erroArquivo('Não foi possível abrir o arquivo agora. Tente de novo.');
  }

  /** Apaga objetos do Storage. Falha não atrapalha: o arquivo vira "sem uso" e o medidor mostra. */
  async function removerDoStorage(caminhos) {
    if (!caminhos.length) return;
    await comLimite(sb.storage.from(BUCKET).remove(caminhos), 20000);
  }

  function lerToken() {
    try { return localStorage.getItem(CHAVE); } catch (e) { return null; }
  }

  const API = {
    demo: DEMO,
    supabase: SUPA,
    token: DEMO ? null : lerToken(),
    /** Nome no armazenamento do navegador, com o prefixo do ambiente (p3_ no oficial, p3t_ no teste). */
    chave: nome => PREFIXO + nome,

    setToken(t) {
      this.token = t;
      if (DEMO) return;
      try { t ? localStorage.setItem(CHAVE, t) : localStorage.removeItem(CHAVE); } catch (e) {}
    },

    temposNavegador() {
      try { return JSON.parse(localStorage.getItem(CHAVE_TEMPOS) || '{}'); } catch (e) { return {}; }
    },
    zerarTempos() { try { localStorage.removeItem(CHAVE_TEMPOS); localStorage.removeItem(CHAVE_FALHAS); } catch (e) {} },
    falhasNavegador() { try { return JSON.parse(localStorage.getItem(CHAVE_FALHAS) || '[]'); } catch (e) { return []; } },

    async call(action, data) {
      const t0 = performance.now();
      if (DEMO) {
        const r = await window.P3_MOCK.call(action, data || {}, this.token);
        medir(action, Math.round(performance.now() - t0), 0);
        return r;
      }
      if (SUPA) return callSupabase(this, action, data || {}, t0);

      return chamarApps(this, cfg.API_URL, this.token, action, data || {}, t0, false);
    }
  };

  window.P3_API = API;
})();
