// ═══════════════════════════════════════════════════════════
// NFE-MODAL — interface para importar produtos a partir do XML
// da NF-e. Sobe o arquivo, mostra prévia dos produtos e, ao
// confirmar, cadastra/atualiza os produtos e dá entrada no
// estoque (compra).
// ═══════════════════════════════════════════════════════════

import { openModal, closeModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { escapeHtml, formatBRL } from '../core/helpers.js';
import { parseNfeXml } from './nfe-import.js';
import { listProducts, saveProduct } from '../products/products.js';
import { ajustarQuantidade } from './inventory.js';

export function openNfeImportModal(onDone) {
  openModal('Importar produtos por NF-e', `
    <div class="sub" style="margin-bottom:14px;line-height:1.6">
      Suba o arquivo <b>XML</b> da nota fiscal de compra do seu fornecedor. O sistema vai ler os produtos
      e dar entrada no estoque automaticamente. <br>
      <span style="color:var(--mu)">Importante: precisa ser o arquivo .xml, não o DANFE em PDF.</span>
    </div>

    <div class="nfe-drop" id="nfeDrop">
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
      <div class="nfe-drop-text">Clique para escolher o arquivo XML<br><span>ou arraste o arquivo aqui</span></div>
      <input type="file" id="nfeFile" accept=".xml,text/xml,application/xml" style="display:none">
    </div>

    <div id="nfePreview"></div>
  `, (body) => {
    const drop = body.querySelector('#nfeDrop');
    const fileInput = body.querySelector('#nfeFile');
    const preview = body.querySelector('#nfePreview');

    drop.onclick = () => fileInput.click();
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('dragover'); };
    drop.ondragleave = () => drop.classList.remove('dragover');
    drop.ondrop = (e) => {
      e.preventDefault();
      drop.classList.remove('dragover');
      if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    };
    fileInput.onchange = () => { if (fileInput.files.length) handleFile(fileInput.files[0]); };

    async function handleFile(file) {
      if (!file.name.toLowerCase().endsWith('.xml')) {
        toast('Selecione um arquivo .xml válido.', 'warn');
        return;
      }
      try {
        const text = await file.text();
        const nota = parseNfeXml(text);
        renderPreview(nota, preview, onDone);
      } catch (e) {
        console.error('[Hayai] erro ao ler NF-e:', e);
        preview.innerHTML = `<div class="auth-err on" style="margin-top:12px">${escapeHtml(e.message)}</div>`;
      }
    }
  });
}

async function renderPreview(nota, container, onDone) {
  const existentes = await listProducts();

  // Casa por SKU, EAN ou código original — qualquer um que bater
  // identifica que o produto já existe e o estoque deve ser SOMADO
  // (não criar duplicado). Compara normalizando: ignora espaços e case.
  const norm = s => String(s || '').trim().toUpperCase();
  const matchExistente = (item) => {
    const cod = norm(item.codigo);
    const ean = norm(item.ean);
    if (!cod && !ean) return null;
    return existentes.find(p => {
      const sku = norm(p.sku);
      const ci = norm(p.codigoInterno);
      const co = norm(p.codigoOriginal);
      // bate qualquer combinação: o cProd ou EAN da nota com SKU,
      // código interno ou código original do produto cadastrado
      return (cod && (sku === cod || ci === cod || co === cod)) ||
             (ean && (sku === ean || ci === ean || co === ean));
    });
  };

  const linhas = nota.itens.map((item, i) => {
    const existente = matchExistente(item);
    return `
      <tr>
        <td><input type="checkbox" class="nfe-item-check" data-i="${i}" checked></td>
        <td>${escapeHtml(item.nome)}</td>
        <td>${escapeHtml(item.codigo || '—')}</td>
        <td>${item.quantidade}</td>
        <td>${formatBRL(item.valorUnitario)}</td>
        <td>${existente
          ? `<span class="badge badge-warn" title="Produto encontrado por SKU/código — o estoque será SOMADO ao existente">+ Estoque (já existe)</span>`
          : '<span class="badge badge-ok">Novo cadastro</span>'}</td>
      </tr>`;
  }).join('');

  container.innerHTML = `
    <div class="nfe-resumo">
      <div><span class="sub">Fornecedor</span><b>${escapeHtml(nota.emitente)}</b></div>
      <div><span class="sub">Nota nº</span><b>${escapeHtml(nota.numero || '—')}</b></div>
      <div><span class="sub">Itens</span><b>${nota.itens.length}</b></div>
    </div>

    <div class="sub" style="margin-bottom:8px;line-height:1.5">
      Produtos com SKU, código interno ou código original que batem com algum cadastrado <b>terão o estoque SOMADO</b> ao existente
      (sem duplicar produto). Os demais serão cadastrados como novos.
    </div>

    <div class="nfe-tabela-wrap">
      <table class="nfe-tabela">
        <thead><tr><th></th><th>Produto</th><th>Código</th><th>Qtd</th><th>Vlr Unit.</th><th>Ação</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>

    <label class="nfe-opt">
      <input type="checkbox" id="nfeAtualizaPreco" checked>
      <span>Atualizar preço de custo dos produtos com o valor da nota</span>
    </label>

    <button class="btn-auth" id="nfeConfirmar" style="width:100%;margin-top:12px">
      Importar e dar entrada no estoque
    </button>`;

  container.querySelector('#nfeConfirmar').onclick = async () => {
    const btn = container.querySelector('#nfeConfirmar');
    const atualizaPreco = container.querySelector('#nfeAtualizaPreco').checked;
    const selecionados = [...container.querySelectorAll('.nfe-item-check')]
      .filter(c => c.checked).map(c => nota.itens[parseInt(c.dataset.i, 10)]);

    if (!selecionados.length) { toast('Selecione ao menos um produto.', 'warn'); return; }

    btn.disabled = true;
    btn.textContent = 'Importando...';

    let novos = 0, atualizados = 0, erros = 0;

    for (const item of selecionados) {
      try {
        const existente = matchExistente(item);
        const dados = {
          id: existente?.id,
          sku: existente?.sku || item.ean || undefined,
          nome: existente?.nome || item.nome,
          codigoInterno: existente?.codigoInterno || item.ean || '',
          codigoOriginal: existente?.codigoOriginal || item.codigo || '',
          ncm: item.ncm || existente?.ncm || '',
          marca: existente?.marca || '',
          categoria: existente?.categoria || '',
          fornecedor: existente?.fornecedor || nota.emitente,
          precoVenda: existente?.precoVenda || 0,
          precoCusto: atualizaPreco ? item.valorUnitario : (existente?.precoCusto || 0),
          status: existente?.status || 'Ativo',
          fotos: existente?.fotos || [],
        };

        const salvo = await saveProduct(dados);

        // entrada no estoque (compra) — ajustarQuantidade soma e
        // registra a movimentação de uma vez
        await ajustarQuantidade(
          salvo.id, salvo.sku, Math.round(item.quantidade),
          `Compra NF-e ${nota.numero || ''} — ${nota.emitente}`.trim()
        );

        if (existente) atualizados++; else novos++;
      } catch (e) {
        console.error('[Hayai] erro ao importar item da NF-e:', item, e);
        erros++;
      }
    }

    toast(`Importação concluída: ${novos} novo(s), ${atualizados} atualizado(s)${erros ? `, ${erros} com erro` : ''}.`, erros ? 'warn' : 'ok');
    closeModal();
    if (onDone) onDone();
  };
}
