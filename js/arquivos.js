/* Arquivos: leitura para envio (base64), abertura em nova guia e utilitários. */
(function () {
  const { esc } = P3;
  const MAX = 5 * 1024 * 1024;
  const IMAGENS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic'];

  P3.tamanhoArq = function (b) {
    b = Number(b) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return Math.round(b / 1024) + ' KB';
    return (b / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB';
  };

  P3.iconeArq = function (mime, nome) {
    const ehPdf = mime === 'application/pdf' || /\.pdf$/i.test(nome || '');
    return `<span class="arq-ico ${ehPdf ? 'arq-pdf' : 'arq-img'}">${ICON(ehPdf ? 'pdf' : 'imagem', 18)}</span>`;
  };

  /** Lê um File do input. somentePdf restringe a PDF. Devolve {nomeArquivo, mime, base64, tamanho}. */
  P3.lerArquivo = function (file, somentePdf) {
    return new Promise((resolve, reject) => {
      let mime = (file.type || '').toLowerCase();
      if (!mime && /\.pdf$/i.test(file.name)) mime = 'application/pdf';
      if (mime === 'image/jpg') mime = 'image/jpeg';
      const aceitos = somentePdf ? ['application/pdf'] : ['application/pdf'].concat(IMAGENS);
      if (aceitos.indexOf(mime) === -1) {
        return reject(new Error(`"${file.name}": ${somentePdf ? 'envie um arquivo PDF.' : 'envie PDF ou imagem (JPG, PNG).'}`));
      }
      if (file.size > MAX) return reject(new Error(`"${file.name}" tem ${P3.tamanhoArq(file.size)}. O limite é 5 MB.`));
      if (!file.size) return reject(new Error(`"${file.name}" está vazio.`));
      const r = new FileReader();
      r.onload = () => resolve({ nomeArquivo: file.name, mime, base64: String(r.result).split(',')[1], tamanho: file.size });
      r.onerror = () => reject(new Error(`Não foi possível ler "${file.name}".`));
      r.readAsDataURL(file);
    });
  };

  function blobDe(b64, mime, nome) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    try { return new File([bytes], nome || 'arquivo', { type: mime }); } catch (e) { return new Blob([bytes], { type: mime }); }
  }

  /**
   * Abre anexo/escala/documento em nova guia. A guia é aberta já no clique
   * (antes de buscar o arquivo) para o navegador não bloquear como pop-up.
   */
  P3.abrirArquivo = async function (tipo, id, nome) {
    let w = null;
    try {
      w = window.open('', '_blank');
      if (w) {
        w.document.title = nome || 'Abrindo…';
        w.document.body.innerHTML = `<p style="font:15px system-ui,sans-serif;color:#555;padding:32px">Abrindo <b>${esc(nome || 'arquivo')}</b>…</p>`;
      }
    } catch (e) { w = null; }
    const aviso = w ? null : P3.toast('Baixando arquivo…');
    try {
      const r = await P3_API.call('arquivo.baixar', { tipo, id });
      // Supabase devolve o arquivo já como Blob; o Apps Script, em base64.
      const url = URL.createObjectURL(r.blob ? new Blob([r.blob], { type: r.mime }) : blobDe(r.base64, r.mime, r.nome));
      if (w && !w.closed) {
        w.location.href = url;
      } else {
        const a = document.createElement('a');
        a.href = url; a.download = r.nome || 'arquivo'; a.target = '_blank';
        document.body.appendChild(a); a.click(); a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      if (w && !w.closed) w.close();
      P3.falha(e);
    }
    return aviso;
  };

  /** Área de soltar/selecionar arquivos. Retorna HTML; ligue com P3.ligarSoltar. */
  P3.areaSoltar = function (id, texto, multiplo, somentePdf) {
    return `<label class="soltar" id="${id}">
      <input type="file" ${multiplo ? 'multiple' : ''} accept="${somentePdf ? 'application/pdf,.pdf' : 'application/pdf,.pdf,image/*'}">
      ${ICON('upload', 20)}<span><b>${esc(texto)}</b><small>${somentePdf ? 'PDF' : 'PDF ou imagem'} · até 5 MB${multiplo ? ' cada' : ''}</small></span>
    </label>`;
  };
  P3.ligarSoltar = function (el, aoEscolher) {
    const inp = el.querySelector('input');
    inp.onchange = () => { if (inp.files.length) aoEscolher(Array.from(inp.files)); inp.value = ''; };
    ['dragenter', 'dragover'].forEach(t => el.addEventListener(t, ev => { ev.preventDefault(); el.classList.add('sobre'); }));
    ['dragleave', 'drop'].forEach(t => el.addEventListener(t, ev => { ev.preventDefault(); el.classList.remove('sobre'); }));
    el.addEventListener('drop', ev => { if (ev.dataTransfer.files.length) aoEscolher(Array.from(ev.dataTransfer.files)); });
  };
})();
