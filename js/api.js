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

      // Nenhuma chamada espera para sempre: 45 s (2 min para envio de arquivos). [v6.5.4]
      const limite = /enviar$/.test(action) ? 120000 : 45000;
      const ctrl = window.AbortController ? new AbortController() : null;
      const relogio = ctrl ? setTimeout(() => ctrl.abort(), limite) : null;
      let resp;
      try {
        resp = await fetch(cfg.API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: action, token: this.token, data: data || {} }),
          redirect: 'follow',
          signal: ctrl ? ctrl.signal : undefined
        });
      } catch (e) {
        clearTimeout(relogio);
        medir(action + ' (falhou)', Math.round(performance.now() - t0), 0);
        if (e && e.name === 'AbortError') {
          throw Object.assign(new Error('O servidor do Google não respondeu em ' + Math.round(limite / 1000) + ' segundos (' + action + '). Tente de novo em instantes.'), { code: 'TEMPO' });
        }
        throw Object.assign(new Error('Sem conexão com o servidor. Verifique sua internet.'), { code: 'REDE' });
      }
      clearTimeout(relogio);

      let json;
      try { json = await resp.json(); } catch (e) {
        throw Object.assign(new Error('Resposta inválida do servidor. Confira a API_URL em js/config.js.'), { code: 'RESPOSTA' });
      }

      medir(action, Math.round(performance.now() - t0), json.ms);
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
