/* Mapa Força: quantas equipes cada grupo tem em cada dia e turno, e quantas as demandas empenham. [v6.6 etapa 6]
   Só gestores. Célula = livres/lançadas; verde se há livres, vermelha se todas empenhadas, "·" sem lançamento. */
(function () {
  const { esc, $, $$ } = P3;
  const TURNOS = ['Madrugada', 'Manhã', 'Tarde', 'Noite'];
  const TURNOS_CURTO = ['Mad', 'Man', 'Tar', 'Noi'];
  const HORAS = ['00h–06h', '06h–12h', '12h–18h', '18h–24h'];
  const SEM = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const REGIMES = ['Ordinária', 'Extrajornada'];

  const M = { ref: new Date(), dia: null, dados: null, carregando: false };
  const pad = n => String(n).padStart(2, '0');
  const ymd = P3.ymd;
  const addDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const inicioSemana = d => addDias(d, -((d.getDay() + 6) % 7));
  const movel = () => window.innerWidth <= 768;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const ddmm = k => k.slice(8, 10) + '/' + k.slice(5, 7);
  const semanaDe = k => SEM[(P3.parse(k).getDay() + 6) % 7];

  /* ---------- Contas ---------- */
  function celula(grupo, data, turno) {
    const d = M.dados;
    const lanc = d.lancamentos.filter(l => l.grupo === grupo && l.data === data && l.turno === turno);
    const emp = d.empenhos.filter(e => e.grupo === grupo && e.data === data && e.turno === turno);
    const lancadas = lanc.reduce((s, l) => s + l.equipes, 0);
    const empenhadas = emp.reduce((s, e) => s + e.equipes, 0);
    return { lanc, emp, lancadas, empenhadas, livres: lancadas - empenhadas };
  }
  function htmlCelula(g, k, t) {
    const c = celula(g.id, k, t);
    const nome = `${g.nome} · ${semanaDe(k)} ${ddmm(k)} · ${TURNOS[t]}`;
    if (!c.lancadas && !c.empenhadas) {
      return `<button class="mf-cel vazia" data-g="${esc(g.id)}" data-k="${k}" data-t="${t}" title="${esc(nome)}: sem lançamento" aria-label="${esc(nome)}: sem lançamento">·</button>`;
    }
    const cls = c.livres > 0 ? 'livre' : 'cheia';
    const txt = `${Math.max(c.livres, 0)}/${c.lancadas}`;
    const dica = `${nome}: ${Math.max(c.livres, 0)} livre(s) de ${c.lancadas} lançada(s), ${c.empenhadas} empenhada(s)`;
    return `<button class="mf-cel ${cls}" data-g="${esc(g.id)}" data-k="${k}" data-t="${t}" title="${esc(dica)}" aria-label="${esc(dica)}">${txt}</button>`;
  }

  /* ---------- Grade ---------- */
  function dias() {
    const com = inicioSemana(M.ref);
    return Array.from({ length: 7 }, (_, i) => ymd(addDias(com, i)));
  }
  function grade() {
    const grupos = M.dados.grupos, hoje = P3.hojeYmd();
    if (!grupos.length) return '<div class="vazio">Nenhum grupo ativo. Use o botão "Grupos" para cadastrar.</div>';
    if (movel()) {
      const k = M.dia;
      return `<div class="mf-dia-nav">
          <button class="btn-icone" data-dia-passo="-1" title="Dia anterior">${ICON('esquerda', 18)}</button>
          <strong${k === hoje ? ' class="mf-hoje-txt"' : ''}>${cap(P3.diaExtenso(P3.parse(k)))}</strong>
          <button class="btn-icone" data-dia-passo="1" title="Próximo dia">${ICON('seta', 18)}</button></div>
        <div class="mf-rolagem"><table class="mf-grade mf-grade-dia">
          <thead><tr><th class="mf-grupo-cab">Grupo</th>${TURNOS.map((t, i) => `<th title="${HORAS[i]}">${t}</th>`).join('')}</tr></thead>
          <tbody>${grupos.map(g => `<tr><th class="mf-grupo">${esc(g.nome)}</th>${[0, 1, 2, 3].map(t => `<td>${htmlCelula(g, k, t)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>`;
    }
    const ks = dias();
    return `<div class="mf-rolagem"><table class="mf-grade">
      <thead>
        <tr><th class="mf-grupo-cab" rowspan="2">Grupo</th>${ks.map((k, i) => `<th colspan="4" class="mf-dia-cab${k === hoje ? ' hoje' : ''}">${SEM[i]} <b>${ddmm(k)}</b></th>`).join('')}</tr>
        <tr>${ks.map(k => TURNOS_CURTO.map((t, i) => `<th class="mf-turno-cab${i === 0 ? ' mf-sep' : ''}${k === hoje ? ' hoje' : ''}" title="${TURNOS[i]} · ${HORAS[i]}">${t}</th>`).join('')).join('')}</tr>
      </thead>
      <tbody>${grupos.map(g => `<tr><th class="mf-grupo">${esc(g.nome)}</th>${ks.map(k => [0, 1, 2, 3].map(t =>
        `<td class="${t === 0 ? 'mf-sep' : ''}${k === hoje ? ' hoje' : ''}">${htmlCelula(g, k, t)}</td>`).join('')).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
  }

  function titulo() {
    const a = inicioSemana(M.ref), b = addDias(a, 6);
    return a.getMonth() === b.getMonth()
      ? `${a.getDate()} a ${b.getDate()} de ${P3.mesNome(b.getMonth())}`
      : `${a.getDate()} ${P3.mesNome(a.getMonth()).slice(0, 3)} a ${b.getDate()} ${P3.mesNome(b.getMonth()).slice(0, 3)} ${b.getFullYear()}`;
  }

  function desenhar(el) {
    el.innerHTML = `
      <div class="agenda-barra">
        <div class="agenda-nav">
          <button class="btn-icone" data-passo="-1" title="Semana anterior">${ICON('esquerda', 18)}</button>
          <button class="btn btn-pequeno" data-hoje>Hoje</button>
          <button class="btn-icone" data-passo="1" title="Próxima semana">${ICON('seta', 18)}</button>
          <h2 class="agenda-titulo">${cap(titulo())}</h2>
        </div>
        <div class="mf-acoes">
          ${P3.ehAdmin() ? `<button class="btn btn-pequeno" data-relatorio>${ICON('relatorios', 16)} Relatório</button>` : ''}
          <button class="btn btn-pequeno" data-grupos>${ICON('colunas', 16)} Grupos</button>
          <button class="btn btn-primario btn-pequeno" data-lancar>${ICON('plus', 16)} Lançar equipes</button>
        </div>
      </div>
      <div class="agenda-legenda texto-3 mf-legenda">
        <span><i class="mf-amostra livre"></i>Há equipes livres</span>
        <span><i class="mf-amostra cheia"></i>Todas empenhadas</span>
        <span><b>·</b> Sem lançamento</span>
        <span>Célula: livres/lançadas</span>
      </div>
      <div class="mf-corpo${M.carregando ? ' carregando' : ''}">${M.dados ? grade() : '<div class="skeleton" style="height:260px"></div>'}</div>`;

    $$('[data-passo]', el).forEach(b => b.onclick = () => { M.ref = addDias(M.ref, 7 * Number(b.dataset.passo)); M.dia = ymd(inicioSemana(M.ref)); carregar(el); });
    $('[data-hoje]', el).onclick = () => { M.ref = new Date(); M.dia = P3.hojeYmd(); carregar(el); };
    $$('[data-dia-passo]', el).forEach(b => b.onclick = () => {
      const novo = addDias(P3.parse(M.dia), Number(b.dataset.diaPasso));
      M.dia = ymd(novo);
      if (ymd(inicioSemana(novo)) !== ymd(inicioSemana(M.ref))) { M.ref = novo; carregar(el); } else desenhar(el);
    });
    $('[data-lancar]', el).onclick = () => lancar(el);
    $('[data-grupos]', el).onclick = () => grupos(el);
    const rel = $('[data-relatorio]', el);
    if (rel) rel.onclick = () => P3.mapaRelatorio();
    $$('.mf-cel', el).forEach(b => b.onclick = () => detalhe(el, b.dataset.g, b.dataset.k, Number(b.dataset.t)));
  }

  async function carregar(el) {
    const ks = dias();
    M.carregando = true;
    desenhar(el);
    try {
      const r = await P3_API.call('mapa.dados', { de: ks[0], ate: ks[6] });
      if (dias()[0] !== ks[0]) return; // a pessoa já mudou de semana
      M.dados = r;
    } catch (e) {
      P3.falha(e);
    }
    M.carregando = false;
    if (location.hash.indexOf('#/mapa') === 0) desenhar(el);
  }

  /* ---------- Detalhe da célula (e edição do lançamento) ---------- */
  function detalhe(el, gid, k, t) {
    const g = M.dados.grupos.find(x => x.id === gid);
    const c = celula(gid, k, t);
    const doRegime = r => c.lanc.find(l => l.regime === r);
    let salvando = false;
    const camada = P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Mapa Força', antesDeFechar: () => !salvando,
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">${esc(g.nome)}</h2>
          <span class="num-previsto">${cap(P3.diaExtenso(P3.parse(k)))} · ${TURNOS[t]} (${HORAS[t]})</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <form class="modal-corpo mf-detalhe" id="mf-det">
          <div class="mf-numeros">
            <div><span>Lançadas</span><b>${c.lancadas}</b></div>
            <div><span>Empenhadas</span><b>${c.empenhadas}</b></div>
            <div class="${c.livres > 0 ? 'livre' : c.lancadas || c.empenhadas ? 'cheia' : ''}"><span>Livres</span><b>${Math.max(c.livres, 0)}</b></div>
          </div>
          <h3 class="mf-sub">Empenhadas pelas demandas</h3>
          ${c.emp.length ? `<div class="mf-demandas">${c.emp.map(e => `<button type="button" class="mf-dem" data-abrir="${esc(e.idDemanda)}">
              <span class="mono">${esc(e.numero)}</span><span class="mf-dem-ass">${esc(e.assunto)}</span><b>×${e.equipes}</b></button>`).join('')}</div>`
            : '<p class="texto-3">Nenhuma demanda empenha equipes deste grupo neste turno.</p>'}
          <h3 class="mf-sub">Lançadas</h3>
          ${REGIMES.map(r => { const l = doRegime(r); return `<div class="mf-regime">
            <label class="campo"><span>${r}</span><input type="number" name="eq_${r}" min="0" max="99" inputmode="numeric" value="${l ? l.equipes : 0}"></label>
            <label class="campo"><span>Observação</span><input name="obs_${r}" maxlength="300" value="${esc(l ? l.observacao : '')}" placeholder="Opcional"></label>
          </div>`; }).join('')}
          <p class="texto-3 mf-ajuda">0 equipes apaga o lançamento daquele regime.</p>
          <div id="mf-det-erro"></div>
        </form>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button>
          <button class="btn btn-primario" type="submit" form="mf-det">Salvar</button></footer>`
    });
    const raiz = camada.el, form = $('#mf-det', raiz);
    $$('[data-abrir]', raiz).forEach(b => b.onclick = () => { camada.fechar(); P3.abrirDemanda(b.dataset.abrir); });
    form.onsubmit = async ev => {
      ev.preventDefault();
      if (salvando) return;
      const pedidos = [];
      for (const r of REGIMES) {
        const n = Number(form.elements['eq_' + r].value || 0), obs = form.elements['obs_' + r].value.trim();
        if (!Number.isInteger(n) || n < 0 || n > 99) { $('#mf-det-erro', raiz).innerHTML = aviso('Número de equipes inválido.'); return; }
        const l = doRegime(r);
        if ((l ? l.equipes : 0) === n && (!l || l.observacao === obs)) continue;
        if (!l && n === 0) continue;
        pedidos.push({ grupo: gid, regime: r, dias: [k], turnos: [t], equipes: n, observacao: obs });
      }
      if (!pedidos.length) { camada.fechar(); return; }
      salvando = true;
      $$('button, input', raiz).forEach(x => { x.disabled = true; });
      try {
        for (const p of pedidos) await P3_API.call('mapa.lancar', p);
        salvando = false;
        camada.fechar();
        P3.toast('Mapa Força atualizado.');
        carregar(el);
      } catch (e) {
        salvando = false;
        $$('button, input', raiz).forEach(x => { x.disabled = false; });
        $('#mf-det-erro', raiz).innerHTML = aviso(e.message);
      }
    };
  }
  const aviso = m => `<div class="aviso aviso-perigo">${ICON('alerta', 16)}<span>${esc(m)}</span></div>`;

  /* ---------- Lançar equipes (vários dias × turnos) ---------- */
  function lancar(el) {
    const ativos = M.dados ? M.dados.grupos : (P3.state.gruposMapa || []).filter(g => g.ativo);
    if (!ativos.length) { P3.toast('Cadastre um grupo antes de lançar equipes.', 'erro'); return; }
    const ks = dias();
    const ini = P3.hojeYmd() >= ks[0] && P3.hojeYmd() <= ks[6] ? P3.hojeYmd() : ks[0];
    let salvando = false;
    const camada = P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Lançar equipes', antesDeFechar: () => !salvando,
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">Lançar equipes</h2>
          <span class="num-previsto">Um lançamento por dia × turno; lançar de novo corrige</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <form class="modal-corpo mf-lancar" id="mf-lc">
          <div class="grade-campos">
            <label class="campo"><span>Grupo</span><select name="grupo">${ativos.map(g => `<option value="${esc(g.id)}">${esc(g.nome)}</option>`).join('')}</select></label>
            <label class="campo"><span>Regime</span><select name="regime">${REGIMES.map(r => `<option>${r}</option>`).join('')}</select></label>
            <label class="campo"><span>De</span><input type="date" name="de" value="${ini}" required></label>
            <label class="campo"><span>Até</span><input type="date" name="ate" value="${ini}" required></label>
          </div>
          <div class="campo"><span>Dias da semana</span><div class="mf-caixas">${SEM.map((s, i) => `<label class="mf-caixa"><input type="checkbox" name="sem" value="${(i + 1) % 7}" checked><span>${s}</span></label>`).join('')}</div></div>
          <div class="campo"><span>Turnos</span><div class="mf-caixas">${TURNOS.map((t, i) => `<label class="mf-caixa" title="${HORAS[i]}"><input type="checkbox" name="turno" value="${i}" checked><span>${t}</span></label>`).join('')}</div></div>
          <div class="grade-campos">
            <label class="campo"><span>Equipes</span><input type="number" name="equipes" min="0" max="99" value="1" inputmode="numeric" required></label>
            <label class="campo"><span>Observação</span><input name="observacao" maxlength="300" placeholder="Opcional"></label>
          </div>
          <p class="mf-total" id="mf-total" aria-live="polite"></p>
          <div id="mf-lc-erro"></div>
        </form>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button>
          <button class="btn btn-primario" type="submit" form="mf-lc" id="mf-lc-ok">Lançar</button></footer>`
    });
    const raiz = camada.el, f = $('#mf-lc', raiz);
    const escolha = () => {
      const de = f.elements.de.value, ate = f.elements.ate.value;
      const sem = $$('[name=sem]:checked', f).map(x => Number(x.value));
      const turnos = $$('[name=turno]:checked', f).map(x => Number(x.value));
      const lista = [];
      if (/^\d{4}-\d{2}-\d{2}$/.test(de) && /^\d{4}-\d{2}-\d{2}$/.test(ate) && de <= ate) {
        for (let d = P3.parse(de), n = 0; ymd(d) <= ate && n < 400; d = addDias(d, 1), n++) if (sem.includes(d.getDay())) lista.push(ymd(d));
      }
      return { lista, turnos, periodoOk: de && ate && de <= ate, span: de && ate ? Math.round((P3.parse(ate) - P3.parse(de)) / 86400000) + 1 : 0 };
    };
    const total = () => {
      const e = escolha(), eq = Number(f.elements.equipes.value);
      let txt;
      if (!e.periodoOk) txt = '<span class="texto-perigo">O dia final não pode ser antes do inicial.</span>';
      else if (e.lista.length > 31) txt = '<span class="texto-perigo">Lance no máximo 31 dias por vez.</span>';
      else if (!e.lista.length || !e.turnos.length) txt = '<span class="texto-perigo">Escolha ao menos um dia e um turno.</span>';
      else txt = `<b>${e.lista.length * e.turnos.length}</b> lançamento(s) (${e.lista.length} dia(s) × ${e.turnos.length} turno(s))${eq === 0 ? ' · <b>0 equipes apaga</b>' : ''}`;
      $('#mf-total', raiz).innerHTML = txt;
    };
    f.oninput = total;
    total();
    f.onsubmit = async ev => {
      ev.preventDefault();
      if (salvando) return;
      const e = escolha(), eq = Number(f.elements.equipes.value);
      if (!e.periodoOk || !e.lista.length || !e.turnos.length || e.lista.length > 31) { total(); return; }
      if (eq === 0 && !await P3.confirmar('Apagar lançamentos?', `Os lançamentos de ${f.elements.grupo.selectedOptions[0].text} (${f.elements.regime.value}) nesses dias e turnos serão apagados.`, 'Apagar', true)) return;
      salvando = true;
      $('#mf-lc-ok', raiz).disabled = true;
      try {
        await P3_API.call('mapa.lancar', { grupo: f.elements.grupo.value, regime: f.elements.regime.value, dias: e.lista, turnos: e.turnos,
          equipes: eq, observacao: f.elements.observacao.value.trim() });
        salvando = false;
        camada.fechar();
        P3.toast(eq === 0 ? 'Lançamentos apagados.' : 'Equipes lançadas.');
        carregar(el);
      } catch (err) {
        salvando = false;
        $('#mf-lc-ok', raiz).disabled = false;
        $('#mf-lc-erro', raiz).innerHTML = aviso(err.message);
      }
    };
  }

  /* ---------- Grupos: criar, renomear, ativar/desativar, ordenar ---------- */
  function grupos(el) {
    let ocupado = false, mudou = false;
    const camada = P3.abrirCamada({
      classe: 'modal-medio', titulo: 'Grupos do Mapa Força', antesDeFechar: () => !ocupado,
      aoFechar: () => { if (mudou) carregar(el); },
      html: `<header class="modal-cab"><div><h2 class="modal-titulo">Grupos do Mapa Força</h2>
          <span class="num-previsto">Grupo desativado sai da grade e do formulário; os lançamentos ficam guardados</span></div>
          <button type="button" class="btn-icone" data-fechar title="Fechar">${ICON('x', 20)}</button></header>
        <div class="modal-corpo">
          <form class="pasta-nova" id="mg-novo"><input name="nome" maxlength="40" placeholder="Nome do novo grupo" aria-label="Nome do novo grupo"><button class="btn btn-primario">${ICON('plus', 16)} Criar</button></form>
          <div id="mg-erro"></div>
          <ul class="gp-lista" id="mg-lista"></ul>
        </div>
        <footer class="modal-rodape"><button type="button" class="btn" data-fechar>Concluir</button></footer>`
    });
    const raiz = camada.el;
    const lista = () => P3.state.gruposMapa || [];
    const erro = m => { $('#mg-erro', raiz).innerHTML = m ? aviso(m) : ''; };
    const chamar = async (acao, d, ok) => {
      if (ocupado) return; ocupado = true; erro('');
      try { const r = await P3_API.call(acao, d); P3.state.gruposMapa = r.grupos; mudou = true; if (ok) P3.toast(ok); }
      catch (e) { erro(e.message); }
      ocupado = false;
      desenharLista();
    };
    function desenharLista() {
      const gs = lista(), ul = $('#mg-lista', raiz);
      ul.innerHTML = gs.map((g, i) => `<li class="gp-item mg-item${g.ativo ? '' : ' inativo'}" data-id="${esc(g.id)}">
          <span class="mg-ordem">
            <button class="btn-icone" data-sobe title="Subir"${i === 0 ? ' disabled' : ''}>${ICON('cima', 14)}</button>
            <button class="btn-icone" data-desce title="Descer"${i === gs.length - 1 ? ' disabled' : ''}>${ICON('baixo', 14)}</button></span>
          <input class="gp-nome" value="${esc(g.nome)}" maxlength="40" aria-label="Nome do grupo">
          <label class="interruptor" title="Grupo desativado sai da grade e do formulário"><input type="checkbox" data-ativo${g.ativo ? ' checked' : ''}><span></span><em>${g.ativo ? 'Ativo' : 'Inativo'}</em></label>
        </li>`).join('') || '<li class="vazio">Nenhum grupo.</li>';
      $$('.mg-item', ul).forEach(li => {
        const g = gs.find(x => x.id === li.dataset.id), inp = $('.gp-nome', li);
        inp.onblur = () => {
          const n = inp.value.trim();
          if (!n) { inp.value = g.nome; return; }
          if (n !== g.nome) chamar('mapa.grupo.salvar', { id: g.id, nome: n, ativo: g.ativo }, 'Grupo renomeado.');
        };
        inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } if (ev.key === 'Escape') { inp.value = g.nome; inp.blur(); } };
        $('[data-ativo]', li).onchange = ev => chamar('mapa.grupo.salvar', { id: g.id, nome: g.nome, ativo: ev.target.checked },
          `"${g.nome}" ${ev.target.checked ? 'ativado' : 'desativado'}.`);
        const mover = passo => {
          const ids = gs.map(x => x.id), i = ids.indexOf(g.id);
          [ids[i], ids[i + passo]] = [ids[i + passo], ids[i]];
          chamar('mapa.grupos.reordenar', { ids });
        };
        $('[data-sobe]', li).onclick = () => mover(-1);
        $('[data-desce]', li).onclick = () => mover(1);
      });
    }
    $('#mg-novo', raiz).onsubmit = ev => {
      ev.preventDefault();
      const inp = ev.target.elements.nome, n = inp.value.trim();
      if (!n) { inp.focus(); return; }
      chamar('mapa.grupo.salvar', { nome: n }, `"${n}" criado.`).then(() => { if (!$('#mg-erro', raiz).innerHTML) inp.value = ''; });
    };
    desenharLista();
  }

  P3.views.mapa = function (el) {
    P3.definirTitulo('Mapa Força', 'Equipes lançadas, empenhadas e livres por dia e turno');
    if (!P3.state.gruposMapa) {
      el.innerHTML = '<div class="vazio vazio-grande"><h2>Mapa Força</h2><p class="texto-2">O Mapa Força não está disponível no modo demonstração.</p></div>';
      return;
    }
    if (!M.dia) M.dia = P3.hojeYmd();
    carregar(el);
  };
})();
