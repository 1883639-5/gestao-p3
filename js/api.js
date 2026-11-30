/* Comunicação com o back-end (Apps Script). Sem API_URL, usa o modo demonstração. */
(function () {
  const cfg = window.P3_CONFIG;
  const DEMO = !cfg.API_URL || new URLSearchParams(location.search).has('demo');
  const CHAVE = 'p3_sessao';
  const CHAVE_TEMPOS = 'p3_tempos';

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
    zerarTempos() { try { localStorage.removeItem(CHAVE_TEMPOS); } catch (e) {} },

    async call(action, data) {
      const t0 = performance.now();
      if (DEMO) {
        const r = await window.P3_MOCK.call(action, data || {}, this.token);
        medir(action, Math.round(performance.now() - t0), 0);
        return r;
      }

      // Nenhuma chamada espera para sempre. Se a resposta do Google não chega, o pedido é repetido
      // uma vez com o mesmo identificador (rid): o servidor reconhece e não grava duas vezes. [v6.5.5]
      const envio = /enviar$/.test(action);
      const limites = envio ? [120000, 120000] : [25000, 40000];
      const rid = novoRid();
      const corpo = JSON.stringify({ action: action, token: this.token, data: data || {}, rid: rid });
      let resp, ultimoErro, repetiu = false;
      for (let tentativa = 0; tentativa < limites.length && !resp; tentativa++) {
        if (tentativa) repetiu = true;
        if (tentativa) window.dispatchEvent(new CustomEvent('p3:repetindo', { detail: action }));
        const ctrl = window.AbortController ? new AbortController() : null;
        const relogio = ctrl ? setTimeout(() => ctrl.abort(), limites[tentativa]) : null;
        try {
          resp = await fetch(cfg.API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: corpo,
            redirect: 'follow',
            signal: ctrl ? ctrl.signal : undefined
          });
        } catch (e) {
          ultimoErro = e;
          if (!tentativa) await new Promise(r => setTimeout(r, 800));
        } finally { clearTimeout(relogio); }
      }
      if (!resp) {
        medir(action + ' (falhou)', Math.round(performance.now() - t0), 0);
        if (ultimoErro && ultimoErro.name === 'AbortError') {
          throw Object.assign(new Error('O servidor do Google não respondeu (' + action + '), nem na segunda tentativa. Verifique a internet e tente de novo em instantes.'), { code: 'TEMPO' });
        }
        throw Object.assign(new Error('Sem conexão com o servidor. Verifique sua internet.'), { code: 'REDE' });
      }

      let json;
      try { json = await resp.json(); } catch (e) {
        throw Object.assign(new Error('Resposta inválida do servidor. Confira a API_URL em js/config.js.'), { code: 'RESPOSTA' });
      }

      medir(repetiu ? action + ' (2ª tentativa)' : action, Math.round(performance.now() - t0), json.ms);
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
