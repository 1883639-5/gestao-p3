/* MODO DEMONSTRAÇÃO — dados fictícios em memória, só para visualizar o sistema.
   Nada aqui é enviado a lugar nenhum. Some quando API_URL é preenchida. */
(function () {
  const pad = n => String(n).padStart(2, '0');
  const hoje = new Date();
  const dia = (delta, h, m) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + delta, h || 0, m || 0);
    return h === undefined
      ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const ano = String(hoje.getFullYear());

  const colunas = [
    { id: 'col_1', nome: 'Recebido', ordem: 1, cor: '#3b82f6', conclusao: false },
    { id: 'col_2', nome: 'Em Andamento', ordem: 2, cor: '#f59e0b', conclusao: false },
    { id: 'col_3', nome: 'Concluído', ordem: 3, cor: '#10b981', conclusao: true }
  ];
  const etiquetas = [
    { id: 'etq_1', nome: 'RPA', cor: '#2563eb' },
    { id: 'etq_2', nome: 'CHOQUE', cor: '#dc2626' },
    { id: 'etq_3', nome: 'ROCAM', cor: '#7c3aed' },
    { id: 'etq_4', nome: 'Trânsito', cor: '#0891b2' },
    { id: 'etq_5', nome: 'Turismo', cor: '#16a34a' },
    { id: 'etq_6', nome: 'Ambiental', cor: '#65a30d', ativa: false }
  ];
  etiquetas.forEach(e => { if (e.ativa === undefined) e.ativa = true; });
  const tipos = ['Policiamento Ordinário', 'Operação Policial', 'Escolta', 'Instrução', 'Reunião'];

  let seq = 0;
  const D = (o) => {
    seq++;
    return Object.assign({
      ID: 'demo-' + seq, Seq: String(seq), Ano: ano, Numero_Sequencial: pad(seq).padStart(3, '0') + '/' + ano,
      Data_Recebimento: dia(-20 + seq), Num_Oficio: seq === 2 ? '' : 'Of. ' + (100 + seq * 7) + '/' + ano, Num_SISGCOP: seq % 5 === 2 ? ano + '/00' + (12300 + seq) : '', E_Protocolo: seq % 2 ? '23.' + (481000 + seq * 13) + '-' + seq : '',
      Data_Oficio: dia(-22 + seq), Responsavel: seq % 3 ? '2º Ten. Delogo' : 'Sgt. Andrade', Prazo: '', Descricao: '',
      Estande_Tiro: false, Arquivado: false, Excluido: false, Efetivo_Solicitado: '', Secao_OS: seq % 4 === 3 ? '2ª CIA' : 'P3',
      Criado_Por: 'admin@demo', Criado_Em: dia(-20 + seq, 9, 12), Atualizado_Por: '', Atualizado_Em: ''
    }, o);
  };

  let demandas = [
    D({ Origem: 'Prefeitura de Foz do Iguaçu', Assunto: 'Corrida Internacional das Cataratas', Tipo_Evento: 'Policiamento Ordinário', Modalidades: 'etq_4,etq_5', Local: 'Av. das Cataratas, km 18', Data_Inicio: dia(0, 6, 0), Data_Fim: dia(0, 12, 0), Efetivo_Solicitado: '24 policiais', ID_Coluna: 'col_2', Prazo: dia(-1), Descricao: 'Interdição parcial da via entre 5h30 e 12h. Apoio do BPTran solicitado.' }),
    D({ Origem: '5º CRPM', Assunto: 'Operação Fronteira Segura', Tipo_Evento: 'Operação Policial', Modalidades: 'etq_2,etq_3', Local: 'Ponte da Amizade', Data_Inicio: dia(0, 14, 0), Data_Fim: dia(2, 22, 0), Efetivo_Solicitado: '40 policiais', ID_Coluna: 'col_2', Prazo: dia(1) }),
    D({ Origem: 'Fórum de Foz do Iguaçu', Assunto: 'Escolta de preso para audiência', Tipo_Evento: 'Escolta', Modalidades: 'etq_1', Local: 'Fórum Estadual', Data_Inicio: dia(1, 8, 30), Data_Fim: dia(1, 11, 0), Efetivo_Solicitado: '4 policiais', ID_Coluna: 'col_1', Prazo: dia(0) }),
    D({ Origem: 'P/3 – 14º BPM', Assunto: 'Instrução de tiro — armamento portátil', Tipo_Evento: 'Instrução', Modalidades: '', Local: 'Estande do 14º BPM', Data_Inicio: dia(3, 8, 0), Data_Fim: dia(3, 17, 0), Efetivo_Solicitado: '30 alunos', ID_Coluna: 'col_1', Estande_Tiro: true, Prazo: dia(2) }),
    D({ Origem: 'Secretaria de Turismo', Assunto: 'Festival de Inverno — Marco das Três Fronteiras', Tipo_Evento: 'Policiamento Ordinário', Modalidades: 'etq_5,etq_1', Local: 'Marco das Três Fronteiras', Data_Inicio: dia(5, 17, 0), Data_Fim: dia(5, 23, 30), Efetivo_Solicitado: '16 policiais', ID_Coluna: 'col_1', Prazo: dia(4) }),
    D({ Origem: 'Comando do 14º BPM', Assunto: 'Reunião de planejamento — Réveillon', Tipo_Evento: 'Reunião', Modalidades: '', Local: 'Sala de reuniões do BPM', Data_Inicio: dia(2, 15, 0), Data_Fim: dia(2, 16, 30), ID_Coluna: 'col_2' }),
    D({ Origem: 'Detran-PR', Assunto: 'Blitz educativa de trânsito', Tipo_Evento: 'Operação Policial', Modalidades: 'etq_4', Local: 'Av. JK com Av. Paraná', Data_Inicio: dia(-3, 19, 0), Data_Fim: dia(-3, 23, 0), Efetivo_Solicitado: '12 policiais', ID_Coluna: 'col_3' }),
    D({ Origem: 'Itaipu Binacional', Assunto: 'Visita de comitiva oficial', Tipo_Evento: 'Escolta', Modalidades: 'etq_3', Local: 'Itaipu — Centro de Recepção', Data_Inicio: dia(-6, 9, 0), Data_Fim: dia(-6, 15, 0), Efetivo_Solicitado: '8 policiais', ID_Coluna: 'col_3', Descricao: 'Escolta da comitiva do aeroporto até a usina e retorno.' }),
    D({ Origem: 'Paróquia São João Batista', Assunto: 'Procissão de Corpus Christi', Tipo_Evento: 'Policiamento Ordinário', Modalidades: 'etq_1,etq_4', Local: 'Centro — Rua Almirante Barroso', Data_Inicio: dia(-12, 8, 0), Data_Fim: dia(-12, 12, 0), Efetivo_Solicitado: '10 policiais', ID_Coluna: 'col_3' }),
    D({ Origem: 'Câmara Municipal', Assunto: 'Sessão solene — cadastro duplicado', Tipo_Evento: 'Policiamento Ordinário', Modalidades: '', Local: 'Câmara Municipal', Data_Inicio: dia(4, 19, 0), Data_Fim: dia(4, 22, 0), ID_Coluna: 'col_1', Excluido: true }),
    D({ Origem: 'Universidade Federal (UNILA)', Assunto: 'Palestra de segurança no campus', Tipo_Evento: 'Instrução', Modalidades: '', Local: 'UNILA — Auditório', Data_Inicio: dia(8, 19, 0), Data_Fim: dia(8, 21, 0), ID_Coluna: 'col_1', Prazo: dia(6) })
  ];
  // v6.5: demandas antigas (encerradas há +30 dias), distantes (+60 dias → Sobrestado) e concluídas nos próximos dias
  [
    { Origem: 'Secretaria de Esportes', Assunto: 'Meia Maratona de Foz', Tipo_Evento: 'Policiamento Ordinário', Modalidades: 'etq_4', Local: 'Av. Tancredo Neves', Data_Inicio: dia(-48, 6, 0), Data_Fim: dia(-48, 11, 0), ID_Coluna: 'col_3' },
    { Origem: '5º CRPM', Assunto: 'Operação Hórus — fase 3', Tipo_Evento: 'Operação Policial', Modalidades: 'etq_2', Local: 'BR-277, km 721', Data_Inicio: dia(-62, 8, 0), Data_Fim: dia(-60, 18, 0), ID_Coluna: 'col_3' },
    { Origem: 'Escola Estadual Bartolomeu Mitre', Assunto: 'Palestra PROERD', Tipo_Evento: 'Instrução', Modalidades: '', Local: 'Vila A', Data_Inicio: dia(-35, 14, 0), Data_Fim: dia(-35, 16, 0), ID_Coluna: 'col_2' },
    { Origem: 'Prefeitura de Foz do Iguaçu', Assunto: 'Carnaval de Foz — Blocos de rua', Tipo_Evento: 'Policiamento Ordinário', Modalidades: 'etq_1,etq_5', Local: 'Av. Brasil', Data_Inicio: dia(78, 18, 0), Data_Fim: dia(81, 2, 0), ID_Coluna: 'col_1' },
    { Origem: 'Itaipu Binacional', Assunto: 'Visita presidencial à usina', Tipo_Evento: 'Escolta', Modalidades: 'etq_3,etq_2', Local: 'Itaipu Binacional', Data_Inicio: dia(95, 9, 0), Data_Fim: dia(95, 17, 0), ID_Coluna: 'col_2' },
    { Origem: 'Secretaria de Turismo', Assunto: 'Páscoa nas Cataratas', Tipo_Evento: 'Policiamento Ordinário', Modalidades: 'etq_5', Local: 'Parque Nacional do Iguaçu', Data_Inicio: dia(120, 8, 0), Data_Fim: dia(120, 18, 0), ID_Coluna: 'col_1' },
    { Origem: 'Comando do 14º BPM', Assunto: 'Formatura alusiva ao aniversário da PMPR', Tipo_Evento: 'Policiamento Ordinário', Modalidades: '', Local: 'Pátio do 14º BPM', Data_Inicio: dia(0, 8, 0), Data_Fim: dia(0, 10, 0), ID_Coluna: 'col_3' },
    { Origem: 'Receita Federal', Assunto: 'Apoio à fiscalização aduaneira', Tipo_Evento: 'Operação Policial', Modalidades: 'etq_2', Local: 'Ponte da Amizade', Data_Inicio: dia(2, 6, 0), Data_Fim: dia(2, 14, 0), ID_Coluna: 'col_3' },
    { Origem: 'Prefeitura de Foz do Iguaçu', Assunto: 'Feira do Produtor — Natal', Tipo_Evento: 'Policiamento Ordinário', Modalidades: 'etq_1', Local: 'Praça da Paz', Data_Inicio: dia(6, 16, 0), Data_Fim: dia(6, 22, 0), ID_Coluna: 'col_3' },
    // v6.5.3: dias não corridos e operação longa
    { Origem: 'Detran-PR', Assunto: 'Operação Trânsito Seguro — Lei Seca', Tipo_Evento: 'Operação Policial', Modalidades: 'etq_4', Local: 'Av. das Cataratas', Data_Inicio: dia(1, 22, 0), Data_Fim: dia(2, 3, 0), ID_Coluna: 'col_3',
      Datas_Extras: JSON.stringify([{ i: dia(4) + 'T20:00', f: dia(5) + 'T02:00' }, { i: dia(9) + 'T22:00', f: dia(10) + 'T03:00' }, { i: dia(16) + 'T18:00', f: dia(16) + 'T23:00' }]) },
    { Origem: '5º CRPM', Assunto: 'Operação Fronteira Integrada (30 dias)', Tipo_Evento: 'Operação Policial', Modalidades: 'etq_2,etq_3', Local: 'Região de fronteira', Data_Inicio: dia(-14, 6, 0), Data_Fim: dia(16, 18, 0), ID_Coluna: 'col_3' }
  ].forEach(o => demandas.push(D(o)));

  const usuariosDemo = [
    { email: 'jeferson.delogo@pm.pr.gov.br', nome: 'Jeferson Delogo', nomeGuerra: 'Delogo', perfil: 'Administrador', ativo: true, ultimoAcesso: dia(0, 7, 42), criadoEm: dia(-30, 10, 0), termosEm: dia(-30, 10, 5) },
    { email: 'marcos.andrade@pm.pr.gov.br', nome: 'Marcos Paulo Andrade', nomeGuerra: 'Andrade', perfil: 'Operador', ativo: true, ultimoAcesso: dia(-1, 16, 5), criadoEm: dia(-28, 10, 0), termosEm: dia(-28, 10, 9) },
    { email: 'lucas.ribeiro@pm.pr.gov.br', nome: 'Lucas Ribeiro da Costa', nomeGuerra: '', perfil: 'Operador', ativo: true, ultimoAcesso: dia(-2, 9, 30), criadoEm: dia(-25, 10, 0), termosEm: '' },
    { email: 'carlos.silva@pm.pr.gov.br', nome: 'Carlos Eduardo Silva', nomeGuerra: 'Silva', perfil: 'Consultor', ativo: true, ultimoAcesso: dia(0, 6, 15), criadoEm: dia(-20, 10, 0), termosEm: '' },
    { email: 'sd.martins@pm.pr.gov.br', nome: 'Pedro Martins', nomeGuerra: 'Martins', perfil: 'Consultor', ativo: false, ultimoAcesso: dia(-40, 8, 0), criadoEm: dia(-60, 10, 0), termosEm: dia(-60, 10, 2) }
  ];
  let solicitacoes = [
    { email: 'rafael.oliveira@pm.pr.gov.br', nome: 'Rafael Oliveira Santos', nomeGuerra: 'Oliveira', perfilSolicitado: 'Consultor', dataHora: dia(0, 8, 3) },
    { email: 'marina.souza@pm.pr.gov.br', nome: 'Marina Souza Lima', nomeGuerra: 'Souza', perfilSolicitado: 'Operador', dataHora: dia(-1, 19, 40) }
  ];
  const auditoria = [
    { dataHora: dia(0, 7, 50), usuario: 'jeferson.delogo@pm.pr.gov.br', acao: 'Moveu demanda', resumo: '002/' + ano + ': Recebido → Em Andamento' },
    { dataHora: dia(0, 7, 42), usuario: 'jeferson.delogo@pm.pr.gov.br', acao: 'Login', resumo: 'Perfil Administrador' },
    { dataHora: dia(-1, 17, 30), usuario: 'marcos.andrade@pm.pr.gov.br', acao: 'Logout', resumo: '' },
    { dataHora: dia(-1, 16, 40), usuario: 'marcos.andrade@pm.pr.gov.br', acao: 'Comentou', resumo: '004/' + ano + ': Efetivo confirmado com a 1ª Cia.' },
    { dataHora: dia(-1, 16, 10), usuario: 'marcos.andrade@pm.pr.gov.br', acao: 'Criou demanda', resumo: '010/' + ano + ' — Palestra de segurança no campus' },
    { dataHora: dia(-1, 15, 2), usuario: 'marcos.andrade@pm.pr.gov.br', acao: 'Editou demanda', resumo: '004/' + ano + ': Local, Efetivo' },
    { dataHora: dia(-1, 14, 58), usuario: 'marcos.andrade@pm.pr.gov.br', acao: 'Login', resumo: 'Perfil Operador' }
  ];

  let sessao = null;
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const clone = o => JSON.parse(JSON.stringify(o));
  const erro = (m, c) => Object.assign(new Error(m), { code: c || 'ERRO' });

  function proximos() {
    const m = {};
    demandas.forEach(d => { m[d.Ano] = Math.max(m[d.Ano] || 0, Number(d.Seq)); });
    const r = {};
    Object.keys(m).forEach(a => { r[a] = m[a] + 1; });
    return r;
  }
  function listarEtq() {
    return clone(etiquetas.map(e => ({ ...e, usos: demandas.filter(d => !d.Excluido && String(d.Modalidades).split(',').includes(e.id)).length })));
  }
  function listarCol() {
    return clone(colunas.map(c => ({ ...c, ativa: c.ativa !== false, qtd: demandas.filter(d => !d.Excluido && d.ID_Coluna === c.id).length })));
  }
  function adminDados() { return clone({ usuarios: usuariosDemo, solicitacoes, auditoria: auditoria.slice(0, 200) }); }
  const termosAceitos = {};
  function log(acao, resumo) { auditoria.unshift({ dataHora: dia(0, new Date().getHours(), new Date().getMinutes()), usuario: sessao.email, acao, resumo }); }

  const PERFIS_DEMO = {
    Administrador: { email: 'jeferson.delogo@pm.pr.gov.br', nome: 'Jeferson Delogo', nomeGuerra: 'Delogo', perfil: 'Administrador' },
    Operador: { email: 'marcos.andrade@pm.pr.gov.br', nome: 'Marcos Paulo Andrade', nomeGuerra: 'Andrade', perfil: 'Operador' },
    Consultor: { email: 'carlos.silva@pm.pr.gov.br', nome: 'Carlos Eduardo Silva', nomeGuerra: 'Silva', perfil: 'Consultor' }
  };


  /* ---------- Arquivos (demonstração) ---------- */
  function pdfDemo(titulo) {
    const txt = String(titulo).replace(/[()\\]/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '');
    const stream = `BT /F1 20 Tf 60 760 Td (${txt}) Tj ET BT /F1 12 Tf 60 730 Td (Arquivo de demonstracao - Sistema P3 14 BPM) Tj ET`;
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    let out = '%PDF-1.4\n'; const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const x = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
    return btoa(out);
  }
  const arquivos = {};
  let arqN = 0;
  const guardar = (nome, mime, b64) => { const id = 'arq' + (++arqN); arquivos[id] = { nome, mime, base64: b64 || pdfDemo(nome) }; return { id, tamanho: Math.round((b64 || arquivos[id].base64).length * 0.75) }; };
  const mes = (delta) => { const d = new Date(hoje.getFullYear(), hoje.getMonth() + delta, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  let anexos = [];
  const novoAnexo = (idDem, nome, visivel) => { const g = guardar(nome, 'application/pdf'); anexos.push({ id: 'anx' + g.id, idDemanda: idDem, nome, mime: 'application/pdf', tamanho: g.tamanho, visivel, criadoPor: 'jeferson.delogo@pm.pr.gov.br', criadoEm: dia(-2, 10, 0), arq: g.id }); };
  let escalas = [];
  const novaEscala = (tipo, ref, categoria, titulo) => { const nome = `Escala_${categoria.split(' ')[0]}_${ref}.pdf`.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const g = guardar(nome, 'application/pdf'); escalas.push({ id: 'esc' + g.id, tipo, referencia: ref, categoria, titulo, nome, tamanho: g.tamanho, criadoPor: 'jeferson.delogo@pm.pr.gov.br', atualizadoEm: dia(-1, 9, 0), arq: g.id }); };
  let documentos = [];
  let pastas = ['Memorandos Internos', 'P4', 'SJD', 'P3', 'P1', 'P5', 'POPs', 'Outras Documentações'].map((nome, i) => ({ id: 'pasta_' + (i + 1), nome, ordem: i + 1 }));
  let pastaN = pastas.length;
  const pastaDe = nome => pastas.find(p => p.nome === nome).id;
  const novoDoc = (nome, pastaNome, data) => { const arquivo = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '_').replace(/_+$/, '') + '.pdf'; const g = guardar(arquivo, 'application/pdf'); documentos.push({ id: 'doc' + g.id, nome, pasta: pastaDe(pastaNome), arquivo, tamanho: g.tamanho, data, criadoPor: 'jeferson.delogo@pm.pr.gov.br', arq: g.id }); };
  novaEscala('Diária', dia(-3), 'Ordinária', ''); novaEscala('Diária', dia(-1), 'Ordinária', ''); novaEscala('Diária', dia(-1), 'Extrajornada', '');
  novaEscala('Diária', dia(0), 'Ordinária', ''); novaEscala('Diária', dia(0), 'Extrajornada', 'Corrida das Cataratas'); novaEscala('Diária', dia(0), 'Grupo tático', 'ROCAM');
  novaEscala('Diária', dia(1), 'Ordinária', ''); novaEscala('Diária', dia(4), 'Evento específico', 'Festival de Inverno');
  novaEscala('Mensal', mes(-1), 'Ordinária', ''); novaEscala('Mensal', mes(0), 'Ordinária', ''); novaEscala('Mensal', mes(0), 'Grupo tático', 'CHOQUE'); novaEscala('Mensal', mes(1), 'Ordinária', 'Prévia — sujeita a alterações');
  [['Memorando 045/2026 — Uniformes de verão', 'Memorandos Internos', -2], ['Memorando 041/2026 — Escala de férias', 'Memorandos Internos', -9],
    ['Relação de viaturas disponíveis', 'P4', -6], ['Controle de armamento e munição', 'P4', -30],
    ['Portaria — Sindicância 012/2026', 'SJD', -12], ['Diretriz de policiamento em grandes eventos', 'P3', -20], ['Plano de Operação Verão 2026/2027', 'P3', -5],
    ['Boletim de efetivo — novembro', 'P1', -3], ['Plano de comunicação social', 'P5', -15],
    ['POP — Abordagem a veículos', 'POPs', -45], ['POP — Escolta de presos', 'POPs', -44], ['Modelo de relatório de operação', 'Outras Documentações', -40]
  ].forEach(([n, p, dd]) => novoDoc(n, p, dia(dd)));
  const idDe = t => (demandas.find(d => d.Assunto.indexOf(t) === 0) || {}).ID;
  novoAnexo(idDe('Blitz'), 'Oficio_149-2026_Detran.pdf', false); novoAnexo(idDe('Blitz'), 'Relatorio_final_blitz.pdf', true);
  novoAnexo(idDe('Corrida'), 'Oficio_107-2026_Prefeitura.pdf', false); novoAnexo(idDe('Corrida'), 'Mapa_do_percurso.pdf', false);
  const sem = o => { const c = Object.assign({}, o); delete c.arq; return c; };
  /** Janela do Consultor: algum dia entre hoje − 7 e hoje + 7 (inclui dias não corridos). */
  const naJanela = d => {
    const a = dia(-7), b = dia(7);
    let extras = [];
    try { extras = JSON.parse(d.Datas_Extras || '[]'); } catch (e) { extras = []; }
    return [{ i: d.Data_Inicio, f: d.Data_Fim || d.Data_Inicio }].concat(extras).some(o => String(o.i).slice(0, 10) <= b && String(o.f).slice(0, 10) >= a);
  };
  const visivelCons = d => d && d.ID_Coluna === 'col_3' && !d.Arquivado && !d.Excluido && d.Tipo_Evento !== 'Reunião' && naJanela(d);
  const listaAnexos = (idDem) => anexos.filter(a => a.idDemanda === idDem && (sessao.perfil !== 'Consultor' || a.visivel)).map(sem);
  const exigirGestor = () => { if (sessao.perfil === 'Consultor') throw erro('Sem permissão.', 'PERMISSAO'); };
  const CATS_ESC = ['Ordinária', 'Extrajornada', 'Grupo tático', 'Evento específico', 'Outra'];
  const listaEsc = () => clone(escalas.map(sem).sort((a, b) => a.referencia.localeCompare(b.referencia) || CATS_ESC.indexOf(a.categoria) - CATS_ESC.indexOf(b.categoria) || String(a.titulo).localeCompare(String(b.titulo))));
  const listaDocs = () => {
    const docs = documentos.map(sem).sort((a, b) => b.data.localeCompare(a.data));
    return clone({ pastas: pastas.slice().sort((a, b) => a.ordem - b.ordem).map(p => ({ ...p, qtd: docs.filter(d => d.pasta === p.id).length })), documentos: docs });
  };
  const exigirAdmin = () => { if (sessao.perfil !== 'Administrador') throw erro('Apenas o Administrador pode gerenciar pastas.', 'SEM_PERMISSAO'); };

  /* ---------- Fase 4 (demonstração) ---------- */
  let reunioes = [
    { id: 'reu1', idDemanda: idDe('Operação Fronteira'), titulo: 'Alinhamento com a Receita Federal', dataHora: dia(0, 10, 0), formato: 'Online', local: 'https://meet.google.com/abc-defg-hij', descricao: 'Definir pontos de bloqueio e escala do efetivo.', criadoPor: 'jeferson.delogo@gmail.com', criadoEm: dia(-2, 9, 0) },
    { id: 'reu2', idDemanda: idDe('Festival de Inverno'), titulo: 'Reunião com a Secretaria de Turismo', dataHora: dia(2, 9, 30), formato: 'Presencial', local: 'Secretaria de Turismo — sala 3', descricao: '', criadoPor: 'sgt.andrade@gmail.com', criadoEm: dia(-1, 14, 0) }
  ];
  let comentarios = [
    { id: 'com1', idDemanda: idDe('Corrida'), autor: 'Sgt. Andrade', email: 'sgt.andrade@gmail.com', texto: 'Prefeitura confirmou a interdição às 5h30. Mapa do percurso anexado.', dataHora: dia(-1, 15, 20), editadoEm: '' },
    { id: 'com2', idDemanda: idDe('Corrida'), autor: 'Jeferson Delogo', email: 'jeferson.delogo@gmail.com', texto: 'Ok. Solicitar apoio do BPTran pelo e-protocolo.', dataHora: dia(-1, 16, 2), editadoEm: dia(-1, 16, 5) },
    { id: 'com3', idDemanda: idDe('Blitz'), autor: 'Adjunto CPU', email: 'adjunto.cpu@gmail.com', texto: 'Relatório recebido, obrigado.', dataHora: dia(-2, 8, 0), editadoEm: '' }
  ];
  let feedback = [
    { id: 'fb1', dataHora: dia(-3, 10, 12), usuario: 'Cb. Ribeiro', email: 'cb.ribeiro@gmail.com', tipo: 'Sugestão', titulo: 'Filtro por responsável no Kanban', descricao: 'Seria útil filtrar as demandas pelo responsável.', versao: '6.3', status: 'Em Análise' },
    { id: 'fb2', dataHora: dia(-1, 18, 40), usuario: 'Adjunto CPU', email: 'adjunto.cpu@gmail.com', tipo: 'Bug', titulo: 'Escala não abre no celular antigo', descricao: 'No Android 8 o PDF abre em branco.', versao: '6.3', status: 'Aberto' }
  ];
  let backups = [1, 2, 3].map(i => ({ id: 'bk' + i, nome: 'Backup_P3_14BPM_' + dia(-i) + '_02-15', url: '#', data: dia(-i, 2, 15) }));
  const histDemo = {};
  const nomeDe = e => (usuariosDemo.find(u => u.email === e) || {}).nome || e;
  const hist = (id, acao, resumo) => { (histDemo[id] = histDemo[id] || []).unshift({ dataHora: dia(0, new Date().getHours(), new Date().getMinutes()), usuario: sessao ? sessao.nome : 'Sistema', acao, resumo }); };
  demandas.forEach(d => { histDemo[d.ID] = [{ dataHora: d.Criado_Em, usuario: 'Jeferson Delogo', acao: 'Criou demanda', resumo: d.Numero_Sequencial + ' — ' + d.Assunto }]; });
  const listaReu = () => clone(reunioes.filter(r => { const d = demandas.find(x => x.ID === r.idDemanda); return d && !d.Excluido; }).sort((a, b) => a.dataHora.localeCompare(b.dataHora)));
  const gest = () => sessao.perfil !== 'Consultor';
  let ciencias = [];   // {idDemanda, email, nome, secao, tipo, idComentario, dataHora} (v6.6)
  const listaCien = id => clone(ciencias.filter(c => c.idDemanda === id && (gest() || c.email === sessao.email))
    .map(c => ({ tipo: c.tipo, nome: c.nome, secao: c.secao || '', dataHora: c.dataHora, meu: c.email === sessao.email })));
  function mockCiencia(d, registrar) {
    if (sessao.perfil !== 'Consultor') throw erro('Só Consultores registram ciência.', 'PERMISSAO');
    const i = ciencias.findIndex(c => c.idDemanda === d.idDemanda && c.email === sessao.email && c.tipo === d.tipo);
    if (registrar && i < 0) {
      let idCom = '';
      if (d.tipo === 'nao_cumprida') {
        if (!String(d.justificativa || '').trim()) throw erro('Escreva a justificativa.', 'VALIDACAO');
        idCom = 'com' + Date.now();
        comentarios.push({ id: idCom, idDemanda: d.idDemanda, autor: sessao.nome, email: sessao.email,
          texto: 'Não foi possível cumprir: ' + d.justificativa.trim(), dataHora: agoraDemo(), editadoEm: '' });
      }
      ciencias.push({ idDemanda: d.idDemanda, email: sessao.email, nome: sessao.nome, secao: sessao.secao, tipo: d.tipo, idComentario: idCom, dataHora: agoraDemo() });
      hist(d.idDemanda, d.tipo === 'ciente' ? 'Deu ciência' : 'Marcou não cumprida', d.justificativa || '');
    } else if (!registrar && i >= 0) {
      const c = ciencias.splice(i, 1)[0];
      if (c.idComentario) comentarios = comentarios.filter(x => x.id !== c.idComentario);
      hist(d.idDemanda, c.tipo === 'ciente' ? 'Desfez ciência' : 'Desfez não cumprida', '');
    }
    return { ciencias: listaCien(d.idDemanda), comentarios: listaCom(d.idDemanda) };
  }
  const listaCom = id => clone(comentarios.filter(c => c.idDemanda === id).map(c => ({ id: c.id, idDemanda: c.idDemanda, autor: c.autor, texto: c.texto, dataHora: c.dataHora, editadoEm: c.editadoEm, meu: c.email === sessao.email, podeAlterar: c.email === sessao.email || gest() })));
  const listaFb = () => clone(feedback.slice().sort((a, b) => b.dataHora.localeCompare(a.dataHora)).map(f => Object.assign({}, f, { meu: f.email === sessao.email })));
  const agoraDemo = () => dia(0, new Date().getHours(), new Date().getMinutes());

  const rotas = {
    login(d) {
      sessao = clone(PERFIS_DEMO[d.perfil] || PERFIS_DEMO.Administrador);
      const u = usuariosDemo.find(x => x.email === sessao.email);
      if (u) { sessao.nome = u.nome; sessao.nomeGuerra = u.nomeGuerra; }
      log('Login', 'Perfil ' + sessao.perfil);
      return { autorizado: true, token: 'demo', usuario: sessao };
    },
    logout() { if (sessao) log('Logout', ''); sessao = null; return true; },
    'acesso.solicitar'(d) {
      if (String(d.nome || '').trim().split(/\s+/).length < 2) throw erro('Informe o nome completo.');
      solicitacoes.unshift({ email: 'novo.policial@pm.pr.gov.br', nome: d.nome, nomeGuerra: d.nomeGuerra, perfilSolicitado: d.perfil, dataHora: dia(0, new Date().getHours(), new Date().getMinutes()) });
      return { autorizado: false, motivo: 'pendente', email: 'novo.policial@pm.pr.gov.br' };
    },
    'termos.aceitar'() { termosAceitos[sessao.email] = true; log('Aceitou os termos de uso', ''); return true; },
    'usuario.historico'(d) {
      if (sessao.perfil !== 'Administrador') throw erro('Seu perfil não tem permissão para esta ação.', 'PERMISSAO');
      const l = auditoria.filter(a => a.usuario === d.email);
      return clone({ total: l.length, acoes: l.slice(0, 500).map(a => ({ dataHora: a.dataHora, acao: a.acao, resumo: a.resumo })) });
    },
    'desempenho.dados'() {
      return { desde: dia(0, 8, 0), acoes: [{ acao: 'bootstrap', chamadas: 42, media: 1180, max: 2900 }, { acao: 'demanda.salvar', chamadas: 9, media: 820, max: 1400 }, { acao: 'demanda.mover', chamadas: 15, media: 610, max: 980 }, { acao: 'login', chamadas: 6, media: 540, max: 700 }] };
    },
    'config.publica'() { return { modoTeste: true }; },
    'login.teste'(d) {
      if (!/^\d{4,12}$/.test(String(d.codigo || ''))) throw erro('No modo demonstração, digite qualquer código de 4 a 12 números.', 'LOGIN');
      return rotas.login(d);
    },
    'ciencia.registrar'(d) { return mockCiencia(d, true); },
    'ciencia.desfazer'(d) { return mockCiencia(d, false); },
    bootstrap() {
      const r = { usuario: sessao, colunas: colunas.filter(c => c.ativa !== false), etiquetas, tipos, versao: '6.5.3', hoje: dia(0), janelaConsultor: 7, secoesOS: ['P3', '2ª CIA'],
        termosPendentes: !termosAceitos[sessao.email] && !(usuariosDemo.find(u => u.email === sessao.email) || {}).termosEm };
      if (sessao.perfil === 'Consultor') {
        const campos = ['ID', 'Numero_Sequencial', 'Assunto', 'Tipo_Evento', 'Modalidades', 'Local', 'Data_Inicio', 'Data_Fim', 'Datas_Extras', 'ID_Coluna', 'Descricao', 'Estande_Tiro', 'Num_SISGCOP', 'Secao_OS'];
        r.demandas = demandas.filter(d => d.ID_Coluna === 'col_3' && !d.Arquivado && !d.Excluido && d.Tipo_Evento !== 'Reunião' && naJanela(d))
          .map(d => { const o = {}; campos.forEach(c => { o[c] = d[c]; }); return o; });
      } else {
        r.demandas = demandas.filter(d => !d.Excluido);
        r.proximos = proximos();
        r.responsaveis = ['2º Ten. Delogo', 'Cb. Ribeiro', 'Sgt. Andrade'];
        if (sessao.perfil === 'Administrador') r.solicitacoesPendentes = solicitacoes.length;
      }
      r.anexos = {};
      r.demandas.forEach(d => { const n = anexos.filter(a => a.idDemanda === d.ID && (sessao.perfil !== 'Consultor' || a.visivel)).length; if (n) r.anexos[d.ID] = n; });
      r.escalasHoje = listaEsc().filter(e => e.tipo === 'Diária' && e.referencia === dia(0));
      r.comentarios = {};
      r.demandas.forEach(d => { const n = comentarios.filter(c => c.idDemanda === d.ID).length; if (n) r.comentarios[d.ID] = n; });
      r.ciencias = {};
      r.demandas.forEach(d => {
        const cs = ciencias.filter(c => c.idDemanda === d.ID);
        if (gest()) { if (cs.length) r.ciencias[d.ID] = { cientes: cs.filter(c => c.tipo === 'ciente').length, naoCumpridas: cs.filter(c => c.tipo === 'nao_cumprida').length }; }
        else { const eu = cs.filter(c => c.email === sessao.email).map(c => c.tipo).sort(); if (eu.length) r.ciencias[d.ID] = { eu }; }
      });
      if (gest()) r.reunioes = listaReu();
      if (sessao.perfil === 'Administrador') r.feedbackAbertos = feedback.filter(f => f.status === 'Aberto').length;
      return clone(r);
    },
    'demanda.salvar'(d) {
      const a = d.Data_Recebimento.slice(0, 4);
      if (Array.isArray(d.Datas_Extras)) {
        if (d.Datas_Extras.some(x => !x.i || !x.f || x.f < x.i)) throw erro('Dias não corridos: confira data e horários.');
        d.Datas_Extras = d.Datas_Extras.length ? JSON.stringify(d.Datas_Extras.slice().sort((x, y) => x.i < y.i ? -1 : 1)) : '';
      }
      if (d.ID) {
        const atual = demandas.find(x => x.ID === d.ID);
        Object.assign(atual, d, { Estande_Tiro: d.Tipo_Evento === 'Instrução' && !!d.Estande_Tiro });
        if (atual.Ano !== a) { const s = proximos()[a] || 1; Object.assign(atual, { Ano: a, Seq: String(s), Numero_Sequencial: String(s).padStart(3, '0') + '/' + a }); }
        log('Editou demanda', atual.Numero_Sequencial); hist(atual.ID, 'Editou demanda', atual.Numero_Sequencial);
        return clone(atual);
      }
      const s = proximos()[a] || 1;
      const nova = Object.assign({ Secao_OS: sessao.secao === '2ª CIA' ? '2ª CIA' : 'P3' }, d, {
        ID: 'demo-' + Date.now(), Ano: a, Seq: String(s), Numero_Sequencial: String(s).padStart(3, '0') + '/' + a,
        Estande_Tiro: d.Tipo_Evento === 'Instrução' && !!d.Estande_Tiro, Arquivado: false, Excluido: false,
        Criado_Por: sessao.email, Criado_Em: dia(0, 12, 0)
      });
      demandas.push(nova);
      log('Criou demanda', nova.Numero_Sequencial + ' — ' + nova.Assunto);
      return clone(nova);
    },
    'demanda.mover'(d) {
      const x = demandas.find(y => y.ID === d.id); x.ID_Coluna = d.colunaId;
      log('Moveu demanda', x.Numero_Sequencial); hist(x.ID, 'Moveu demanda', x.Numero_Sequencial + ' → ' + (colunas.find(c => c.id === d.colunaId) || {}).nome);
      return clone(x);
    },
    'demanda.arquivar'(d) {
      const x = demandas.find(y => y.ID === d.id); x.Arquivado = !!d.arquivar;
      log(d.arquivar ? 'Arquivou demanda' : 'Restaurou demanda', x.Numero_Sequencial);
      return clone(x);
    },
    'demandas.arquivarLote'(d) {
      exigirGestor();
      const limite = dia(-30);
      const feitas = demandas.filter(x => (d.ids || []).includes(x.ID) && !x.Arquivado && !x.Excluido && String(x.Data_Fim || x.Data_Inicio).slice(0, 10) < limite);
      feitas.forEach(x => { x.Arquivado = true; hist(x.ID, 'Arquivou demanda', x.Numero_Sequencial + ' (arquivamento em lote)'); });
      log('Arquivou demandas em lote', feitas.length + ' demanda(s)');
      return clone(feitas);
    },
    'demanda.excluir'(d) {
      const x = demandas.find(y => y.ID === d.id); x.Excluido = !!d.excluir;
      log(d.excluir ? 'Excluiu demanda' : 'Restaurou demanda excluída', x.Numero_Sequencial);
      return clone(x);
    },
    'numeracao.listar'(d) {
      const a = String(d.ano || ano);
      const anos = [...new Set(demandas.map(x => x.Ano).concat([ano]))].sort().reverse();
      return clone({ ano: a, anos, demandas: demandas.filter(x => x.Ano === a) });
    },
    'etiquetas.listar'() { return listarEtq(); },
    'etiqueta.salvar'(d) {
      const n = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
      if (etiquetas.some(e => e.id !== d.id && n(e.nome) === n(d.nome))) throw erro('Já existe uma etiqueta com esse nome.');
      if (d.id) Object.assign(etiquetas.find(e => e.id === d.id), { nome: d.nome, cor: d.cor, ativa: d.ativa !== false });
      else etiquetas.push({ id: 'etq_' + Date.now(), nome: d.nome, cor: d.cor, ativa: true });
      log(d.id ? 'Alterou etiqueta' : 'Criou etiqueta', d.nome);
      return listarEtq();
    },
    'etiqueta.excluir'(d) {
      const u = listarEtq().find(e => e.id === d.id);
      if (u.usos) throw erro(`A etiqueta "${u.nome}" está em ${u.usos} demanda(s). Desative-a em vez de excluir.`);
      etiquetas.splice(etiquetas.findIndex(e => e.id === d.id), 1);
      return listarEtq();
    },
    'colunas.listar'() { return listarCol(); },
    'coluna.salvar'(d) {
      const c = colunas.find(x => x.id === d.id);
      const qtd = demandas.filter(x => !x.Excluido && x.ID_Coluna === d.id).length;
      if (c && c.ativa !== false && d.ativa === false && qtd) throw erro(`Mova as ${qtd} demanda(s) da coluna "${c.nome}" antes de desativá-la.`);
      const depois = colunas.map(x => x === c ? { ativa: d.ativa !== false, conclusao: !!d.conclusao } : { ativa: x.ativa !== false, conclusao: x.conclusao });
      if (!c) depois.push({ ativa: true, conclusao: !!d.conclusao });
      if (!depois.some(x => x.ativa && x.conclusao)) throw erro('Mantenha pelo menos uma coluna ativa marcada como "conclusão" (é ela que o Consultor vê).');
      if (c) Object.assign(c, { nome: d.nome, cor: d.cor, ativa: d.ativa !== false, conclusao: !!d.conclusao });
      else colunas.push({ id: 'col_' + Date.now(), nome: d.nome, cor: d.cor, ordem: colunas.length + 1, ativa: true, conclusao: !!d.conclusao });
      return listarCol();
    },
    'colunas.reordenar'(d) {
      colunas.sort((a, b) => d.ids.indexOf(a.id) - d.ids.indexOf(b.id)).forEach((c, i) => { c.ordem = i + 1; });
      return listarCol();
    },

    'anexos.listar'(d) {
      const dem = demandas.find(x => x.ID === d.idDemanda);
      if (sessao.perfil === 'Consultor' && !visivelCons(dem)) throw erro('Sem permissão.', 'PERMISSAO');
      return listaAnexos(d.idDemanda);
    },
    'anexo.enviar'(d) {
      exigirGestor();
      const g = guardar(d.nomeArquivo, d.mime, d.base64);
      anexos.push({ id: 'anx' + g.id, idDemanda: d.idDemanda, nome: d.nomeArquivo, mime: d.mime, tamanho: g.tamanho, visivel: !!d.visivel, criadoPor: sessao.email, criadoEm: dia(0, new Date().getHours(), new Date().getMinutes()), arq: g.id });
      log('Anexou arquivo', d.nomeArquivo);
      return listaAnexos(d.idDemanda);
    },
    'anexo.alterar'(d) { exigirGestor(); const a = anexos.find(x => x.id === d.id); a.visivel = !!d.visivel; return listaAnexos(a.idDemanda); },
    'anexo.excluir'(d) { exigirGestor(); const a = anexos.find(x => x.id === d.id); anexos = anexos.filter(x => x !== a); log('Excluiu anexo', a.nome); return listaAnexos(a.idDemanda); },
    'escalas.listar'() { return listaEsc(); },
    'escala.enviar'(d) {
      exigirGestor();
      const n = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
      const cat = CATS_ESC.includes(d.categoria) ? d.categoria : 'Ordinária';
      let atual = d.id ? escalas.find(e => e.id === d.id) : null;
      const tipo = atual ? atual.tipo : d.tipo, ref = atual ? atual.referencia : d.referencia;
      if (!atual) {
        const igual = escalas.find(e => e.tipo === tipo && e.referencia === ref && e.categoria === cat && n(e.titulo) === n(d.titulo));
        if (igual && !d.substituir) throw erro(`Já existe a escala ${cat}${d.titulo ? ` "${d.titulo}"` : ''} para esta ${tipo === 'Mensal' ? 'competência' : 'data'}.`, 'EXISTE');
        atual = igual;
      }
      const g = guardar(d.nomeArquivo, d.mime, d.base64);
      if (atual) Object.assign(atual, { categoria: cat, titulo: d.titulo, nome: d.nomeArquivo, tamanho: g.tamanho, arq: g.id, atualizadoEm: dia(0, 12, 0) });
      else escalas.push({ id: 'esc' + g.id, tipo, referencia: ref, categoria: cat, titulo: d.titulo, nome: d.nomeArquivo, tamanho: g.tamanho, criadoPor: sessao.email, atualizadoEm: dia(0, 12, 0), arq: g.id });
      log(atual ? 'Substituiu escala' : 'Publicou escala', `${tipo} ${ref} · ${cat}`);
      return listaEsc();
    },
    'escala.excluir'(d) { exigirGestor(); escalas = escalas.filter(e => e.id !== d.id); log('Excluiu escala', d.id); return listaEsc(); },
    'documentos.listar'() { return listaDocs(); },
    'documento.enviar'(d) {
      exigirGestor();
      const g = guardar(d.nomeArquivo, d.mime, d.base64);
      if (!pastas.some(p => p.id === d.idPasta)) throw erro('Pasta não encontrada. Atualize a página.');
      documentos.push({ id: 'doc' + g.id, nome: d.nome, pasta: d.idPasta, arquivo: d.nomeArquivo, tamanho: g.tamanho, data: dia(0), criadoPor: sessao.email, arq: g.id });
      log('Publicou documento', d.nome);
      return listaDocs();
    },
    'documento.excluir'(d) { exigirGestor(); documentos = documentos.filter(x => x.id !== d.id); return listaDocs(); },
    'pasta.salvar'(d) {
      exigirAdmin();
      const nome = String(d.nome || '').trim().replace(/[\\/:*?"<>|]/g, '-');
      if (!nome) throw erro('Informe o nome da pasta.');
      if (pastas.some(p => p.id !== d.id && p.nome.toLowerCase() === nome.toLowerCase())) throw erro('Já existe uma pasta com esse nome.');
      if (d.id) { const p = pastas.find(x => x.id === d.id); log('Renomeou pasta de documentos', p.nome + ' → ' + nome); p.nome = nome; }
      else { pastas.push({ id: 'pasta_' + (++pastaN), nome, ordem: Math.max(0, ...pastas.map(p => p.ordem)) + 1 }); log('Criou pasta de documentos', nome); }
      return listaDocs();
    },
    'pasta.excluir'(d) {
      exigirAdmin();
      const p = pastas.find(x => x.id === d.id), qtd = documentos.filter(x => x.pasta === d.id).length;
      if (qtd) throw erro(`A pasta "${p.nome}" tem ${qtd} documento(s). Exclua os documentos antes.`);
      if (pastas.length <= 1) throw erro('Mantenha pelo menos uma pasta.');
      pastas = pastas.filter(x => x.id !== d.id); log('Excluiu pasta de documentos', p.nome);
      return listaDocs();
    },
    'pastas.reordenar'(d) { exigirAdmin(); pastas.forEach(p => { const i = d.ids.indexOf(p.id); p.ordem = i === -1 ? d.ids.length + 1 : i + 1; }); return listaDocs(); },
    'arquivo.baixar'(d) {
      const reg = d.tipo === 'anexo' ? anexos.find(a => a.id === d.id) : d.tipo === 'escala' ? escalas.find(e => e.id === d.id) : documentos.find(x => x.id === d.id);
      if (!reg) throw erro('Arquivo não encontrado.');
      if (d.tipo === 'anexo' && sessao.perfil === 'Consultor' && !(reg.visivel && visivelCons(demandas.find(x => x.ID === reg.idDemanda)))) throw erro('Sem permissão para abrir este anexo.');
      return clone(arquivos[reg.arq]);
    },
    'admin.dados'() { return adminDados(); },
    'usuario.salvar'(d) {
      if (d.email === sessao.email && (d.perfil !== 'Administrador' || d.ativo === false)) throw erro('Você não pode remover o seu próprio acesso de Administrador.');
      const u = usuariosDemo.find(x => x.email === d.email);
      if (u) {
        Object.assign(u, { perfil: d.perfil, ativo: d.ativo !== false });
        if (d.nome) u.nome = d.nome;
        if (d.nomeGuerra !== undefined) u.nomeGuerra = d.nomeGuerra;
      } else usuariosDemo.push({ email: d.email, nome: d.nome || '', nomeGuerra: d.nomeGuerra || '', perfil: d.perfil, ativo: true, ultimoAcesso: '', criadoEm: dia(0, 12, 0), termosEm: '' });
      solicitacoes = solicitacoes.filter(s => s.email !== d.email);
      log(u ? 'Alterou usuário' : 'Cadastrou usuário', d.email + ' — ' + d.perfil);
      return adminDados();
    },
    'solicitacao.aprovar'(d) {
      const s = solicitacoes.find(x => x.email === d.email);
      return rotas['usuario.salvar']({ email: d.email, nome: s ? s.nome : '', nomeGuerra: s ? s.nomeGuerra : '', perfil: d.perfil, ativo: true });
    },
    'reuniao.salvar'(d) {
      exigirGestor();
      if (!d.titulo || !d.dataHora) throw erro('Informe título, data e hora.');
      if (d.id) Object.assign(reunioes.find(r => r.id === d.id), { titulo: d.titulo, dataHora: d.dataHora, formato: d.formato, local: d.local, descricao: d.descricao });
      else reunioes.push({ id: 'reu' + Date.now(), idDemanda: d.idDemanda, titulo: d.titulo, dataHora: d.dataHora, formato: d.formato, local: d.local, descricao: d.descricao, criadoPor: sessao.email, criadoEm: agoraDemo() });
      hist(d.idDemanda, d.id ? 'Editou reunião' : 'Agendou reunião', d.titulo + ' em ' + d.dataHora.replace('T', ' '));
      return listaReu();
    },
    'reuniao.excluir'(d) { exigirGestor(); const r = reunioes.find(x => x.id === d.id); reunioes = reunioes.filter(x => x !== r); hist(r.idDemanda, 'Excluiu reunião', r.titulo); return listaReu(); },
    'reunioes.listar'() { exigirGestor(); return listaReu(); },
    'comentarios.listar'(d) {
      const dem = demandas.find(x => x.ID === d.idDemanda);
      if (!gest() && !visivelCons(dem)) throw erro('Sem permissão.', 'PERMISSAO');
      const r = { comentarios: listaCom(d.idDemanda), ciencias: listaCien(d.idDemanda) };
      if (gest()) r.historico = clone(histDemo[d.idDemanda] || []);
      return r;
    },
    'comentario.salvar'(d) {
      if (!String(d.texto || '').trim()) throw erro('Escreva o comentário.');
      if (d.id) {
        const c = comentarios.find(x => x.id === d.id);
        if (c.email !== sessao.email && !gest()) throw erro('Você só pode editar os seus próprios comentários.');
        hist(c.idDemanda, 'Editou comentário', `De: "${c.texto}" → Para: "${d.texto.trim()}"`);
        c.texto = d.texto.trim(); c.editadoEm = agoraDemo();
        return listaCom(c.idDemanda);
      }
      comentarios.push({ id: 'com' + Date.now(), idDemanda: d.idDemanda, autor: sessao.nome, email: sessao.email, texto: d.texto.trim(), dataHora: agoraDemo(), editadoEm: '' });
      hist(d.idDemanda, 'Comentou', '"' + d.texto.trim() + '"');
      return listaCom(d.idDemanda);
    },
    'comentario.excluir'(d) {
      const c = comentarios.find(x => x.id === d.id);
      if (c.email !== sessao.email && !gest()) throw erro('Você só pode excluir os seus próprios comentários.');
      comentarios = comentarios.filter(x => x !== c);
      hist(c.idDemanda, 'Excluiu comentário', '"' + c.texto + '"' + (c.email !== sessao.email ? ' (autor: ' + c.autor + ')' : ''));
      return listaCom(c.idDemanda);
    },
    'feedback.listar'() { return listaFb(); },
    'feedback.enviar'(d) {
      if (!d.titulo || !d.descricao) throw erro('Preencha título e descrição.');
      feedback.push({ id: 'fb' + Date.now(), dataHora: agoraDemo() + ':' + String(new Date().getSeconds()).padStart(2, '0'), usuario: sessao.nome, email: sessao.email, tipo: d.tipo, titulo: d.titulo, descricao: d.descricao, versao: d.versao, status: 'Aberto' });
      return listaFb();
    },
    'feedback.status'(d) { if (sessao.perfil !== 'Administrador') throw erro('Sem permissão.'); feedback.find(f => f.id === d.id).status = d.status; return listaFb(); },
    'sistema.dados'() {
      return clone({ instalado: true, automatico: true, hora: 2, dias: 30, ultimo: backups[0] ? backups[0].data : '', backups, pastaUrl: '#', agenda: { nome: 'Agenda - Sistema P/3 14º BPM', url: '#' } });
    },
    'backup.agora'() {
      const h = new Date();
      backups.unshift({ id: 'bk' + Date.now(), nome: 'Backup_P3_14BPM_' + dia(0) + '_' + pad(h.getHours()) + '-' + pad(h.getMinutes()), url: '#', data: agoraDemo() });
      log('Backup manual', backups[0].nome);
      return rotas['sistema.dados']();
    },
    'solicitacao.recusar'(d) {
      solicitacoes = solicitacoes.filter(s => s.email !== d.email);
      log('Recusou acesso', d.email);
      return adminDados();
    }
  };

  window.P3_MOCK = {
    async call(action, data) {
      await espera(action === 'bootstrap' ? 450 : 220);
      if (!['login', 'login.teste', 'config.publica', 'acesso.solicitar'].includes(action) && !sessao) throw erro('Sessão expirada.', 'SESSAO');
      const fn = rotas[action];
      if (!fn) throw erro('Ação não disponível na demonstração.');
      return fn(clone(data));
    }
  };
})();
