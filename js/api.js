/* Comunicação com o back-end (Apps Script). Sem API_URL, usa o modo demonstração. */
(function () {
  const cfg = window.P3_CONFIG;
  const DEMO = !cfg.API_URL || new URLSearchParams(location.search).has('demo');
  const CHAVE = 'p3_sessao';
  const CHAVE_TEMPOS = 'p3_tempos';
  const CHAVE_FALHAS = 'p3_falhas';
  const MAX_FALHAS = 200;
  const AVISAR_APOS = 12000;                    // só avisa "tentando de novo" se a espera já incomoda
  const PAUSAS = [300, 800, 1500, 2500];        // pausa antes de cada repetição

  /** Quanto esperar em cada tentativa (ms). */
  function limitesDe(acao) {
    if (/enviar$/.test(acao)) return [120000, 120000];
    if (/^(backup\.agora|demandas\.arquivarLote)$/.test(acao)) return [60000, 60000];
    if (acao === 'arquivo.baixar') return [40000, 40000, 60000];      // até 5 MB em base64
    if (acao === 'bootstrap') return [12000, 12000, 15000, 20000];
    return [8000, 8000, 10000, 15000, 20000];
  }

  /** Uma tentativa. O limite vale até o fim do corpo da resposta, não só até os cabeçalhos. */
  async function tentar(corpo, limite) {
    const ctrl = window.AbortController ? new AbortController() : null;
    const relogio = ctrl ? setTimeout(() => ctrl.abort(), limite) : null;
    let resp = null;
    try {
      resp = await fetch(cfg.API_URL, {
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

  function erroDe(r, acao) {
    if (r.tipo === 'resposta') return Object.assign(new Error('O Google devolveu uma resposta inválida (' + acao + '). Tente de novo em instantes.'), { code: 'RESPOSTA' });
    if (r.tipo === 'rede') return Object.assign(new Error('Sem conexão com o servidor. Verifique sua internet.'), { code: 'REDE' });
    return Object.assign(new Error('O servidor do Google não respondeu (' + acao + '), mesmo depois de várias tentativas. Se estava salvando, atualize e confira antes de repetir.'), { code: 'TEMPO' });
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

  function lerToken() {
    try { return localStorage.getItem(CHAVE); } catch (e) { return null; }
  }

  const API = {
    demo: DEMO,
    token: DEMO ? null : lerToken(),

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

      // Nenhuma chamada espera para sempre. O Google às vezes perde o pedido ou a resposta: quase sempre a
      // resposta chega em 1 a 3 s, então a espera é curta e o pedido é repetido com o mesmo identificador
      // (rid): o servidor reconhece e não grava duas vezes. [v6.5.5; esperas curtas na v6.5.7]
      const limites = limitesDe(action);
      const rid = novoRid();
      const corpo = JSON.stringify({ action: action, token: this.token, data: data || {}, rid: rid });
      const perdas = [];
      let json = null, erro = null, tentativa = 0;
      while (tentativa < limites.length && !json) {
        if (tentativa && performance.now() - t0 > AVISAR_APOS) window.dispatchEvent(new CustomEvent('p3:repetindo', { detail: action }));
        const t1 = performance.now();
        const r = await tentar(corpo, limites[tentativa]);
        tentativa++;
        if (r.json && r.json.code !== 'ANDAMENTO') { json = r.json; break; }
        erro = r.json ? Object.assign(new Error(r.json.erro), { code: 'ANDAMENTO' }) : erroDe(r, action);
        perdas.push({ h: new Date().toISOString(), a: action, n: tentativa, t: r.json ? 'andamento' : r.tipo, ms: Math.round(performance.now() - t1), s: r.status || 0 });
        if (tentativa >= 2 && navigator.onLine === false) break;
        if (tentativa < limites.length) await new Promise(ok => setTimeout(ok, r.json ? 2500 : PAUSAS[tentativa - 1]));
      }
      if (json && json.rep && perdas.length) perdas[0].x = 1;   // o Google já tinha executado; só a resposta se perdeu
      anotarFalhas(perdas);
      if (!json) {
        medir(action + ' (falhou)', Math.round(performance.now() - t0), 0);
        throw erro;
      }

      medir(tentativa > 1 ? action + ' (' + tentativa + 'ª tentativa)' : action, Math.round(performance.now() - t0), json.ms);
      if (!json.ok) {
        const err = Object.assign(new Error(json.erro || 'Erro inesperado.'), { code: json.code });
        if (json.code === 'SESSAO') {
          this.setToken(null);
          window.dispatchEvent(new CustomEvent('p3:sessao-expirada', { detail: json.erro }));
        }
        throw err;
      }
      return json.data;
    }
  };

  window.P3_API = API;
})();
