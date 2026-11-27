/* Tela do Consultor: demandas concluídas (somente campos liberados pelo servidor). */
(function () {
  const { esc, $, $$ } = P3;
  let busca = '';

  P3.views.concluidas = function (el) {
    P3.definirTitulo('Concluídas', 'Demandas finalizadas pela P/3');
    el.innerHTML = `
      <div class="barra-filtros">
        <label class="busca">${ICON('search', 16)}<input type="search" id="cc-busca" placeholder="Buscar nº, assunto ou local…" value="${esc(busca)}"></label>
      </div>
      <div id="cc-lista"></div>`;

    const desenhar = () => {
      const termo = P3.semAcento(busca.trim());
      const lista = (P3.state.demandas || [])
        .filter(d => !termo || P3.semAcento([d.Numero_Sequencial, d.Assunto, d.Local, d.Tipo_Evento].join(' ')).includes(termo))
        .sort((a, b) => String(b.Data_Inicio).localeCompare(String(a.Data_Inicio)));

      if (!lista.length) {
        $('#cc-lista').innerHTML = `<div class="vazio vazio-grande"><div class="vazio-ico">${ICON('concluidas', 24)}</div>
          <h2>Nenhuma demanda encontrada</h2><p class="texto-2">${termo ? 'Tente outro termo de busca.' : 'As demandas concluídas pela P/3 aparecem aqui.'}</p></div>`;
        return;
      }
      const grupos = {};
      lista.forEach(d => {
        const p = P3.parse(d.Data_Inicio);
        const k = p ? `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}` : 'sem data';
        (grupos[k] = grupos[k] || []).push(d);
      });
      $('#cc-lista').innerHTML = Object.keys(grupos).map(k => {
        const [a, m] = k.split('-');
        const titulo = m ? `${P3.mesNome(+m - 1)} de ${a}` : 'Sem data';
        return `<section class="painel"><header class="painel-cab"><h2 class="capitalizar">${titulo}</h2><span class="texto-3">${grupos[k].length}</span></header>
          <div class="lista">${grupos[k].map(d => `
            <button class="linha-evento" data-abrir="${esc(d.ID)}">
              <span class="linha-hora">${P3.fmtDataCurta(d.Data_Inicio)}<small>${P3.fmtHora(d.Data_Inicio)}</small></span>
              <span class="linha-barra" style="background:var(--sucesso)"></span>
              <span class="linha-corpo"><strong>${esc(d.Assunto)}</strong><span class="texto-3">${esc(d.Tipo_Evento)}${d.Local ? ' · ' + esc(d.Local) : ''}</span></span>
              <span class="num">${esc(d.Numero_Sequencial)}</span>
            </button>`).join('')}</div></section>`;
      }).join('');
      $$('[data-abrir]', el).forEach(b => b.onclick = () => P3.abrirDemanda(b.dataset.abrir));
    };

    $('#cc-busca').oninput = ev => { busca = ev.target.value; desenhar(); };
    desenhar();
  };
})();
