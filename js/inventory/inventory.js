// ═══════════════════════════════════════════════════════════
// INVENTORY — camada de dados de estoque (Módulo 3).
//
// A partir desta reestruturação, a TELA de estoque foi unificada
// com a tela de Produtos (estilo Bling) em js/products/products.js.
// Este módulo continua sendo a fonte da verdade para:
//   - CRUD de quantidade/estoque mínimo (getInventory/setInventory)
//   - ajustes rápidos (+/-) e registro de movimentação
//   - modais de "Movimentar estoque" e "Editar estoque", reutilizados
//     pela tela unificada de Produtos.
//
// Alertas (Estoque baixo / Sem estoque / Produto parado) são
// calculados aqui via statusFor() e exibidos na tela unificada.
// ═══════════════════════════════════════════════════════════

import { TABLES, getById, put } from '../core/database.js';
import { openModal, closeModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { registrarMovimento } from '../movements/movements.js';
import { DEFAULT_MIN_QTY } from '../core/constants.js';

// ─────────────────────────────────────────
// CRUD de estoque
// ─────────────────────────────────────────

export async function getInventory(productId) {
  try {
    return await getById(TABLES.INVENTORY, productId);
  } catch (e) {
    console.error('[Hayai] getInventory falhou:', e);
    return null;
  }
}

export async function setInventory(productId, quantity, minQty) {
  try {
    const existing = await getInventory(productId);
    const record = {
      productId,
      quantity: quantity ?? existing?.quantity ?? 0,
      minQuantity: minQty ?? existing?.minQuantity ?? DEFAULT_MIN_QTY,
      updatedAt: new Date().toISOString(),
    };
    await put(TABLES.INVENTORY, record);
    return record;
  } catch (e) {
    console.error('[Hayai] setInventory falhou:', e);
    toast('Erro ao salvar estoque.', 'err');
    return null;
  }
}

/** Status textual do estoque, usado em badges e alertas. */
export function statusFor(qty, minQty) {
  if (qty <= 0) return 'Sem estoque';
  if (qty <= minQty) return 'Estoque baixo';
  return 'OK';
}

/**
 * Cor do indicador de estoque na tela unificada (substitui o badge
 * "Ativo/Inativo" antigo na coluna Status):
 *   0 unidades  -> vermelho (sem estoque)
 *   1 unidade   -> laranja (estoque baixo)
 *   2+ unidades -> verde (disponível)
 */
export function stockBadgeClass(qty) {
  if (qty <= 0) return 'stock-dot-red';
  if (qty === 1) return 'stock-dot-orange';
  return 'stock-dot-green';
}

export function stockBadgeLabel(qty) {
  if (qty <= 0) return 'Sem estoque';
  if (qty === 1) return 'Estoque baixo';
  return 'Disponível';
}

// ─────────────────────────────────────────
// Ajustes rápidos (+/-) e movimentação
// ─────────────────────────────────────────

export async function ajustarQuantidade(productId, sku, delta, motivo = 'Ajuste rápido') {
  try {
    const inv = await getInventory(productId) || { quantity: 0, minQuantity: DEFAULT_MIN_QTY };
    const novaQtd = Math.max(0, inv.quantity + delta);
    await setInventory(productId, novaQtd, inv.minQuantity);
    await registrarMovimento({
      productId, sku, tipo: delta > 0 ? 'ENTRADA' : 'SAIDA',
      quantidade: Math.abs(delta), motivo, usuario: 'Usuário',
    });
    return novaQtd;
  } catch (e) {
    console.error('[Hayai] ajustarQuantidade falhou:', e);
    toast('Erro ao ajustar estoque.', 'err');
    return null;
  }
}

// ─────────────────────────────────────────
// MODAIS REUTILIZÁVEIS (chamados pela tela unificada de Produtos)
// ─────────────────────────────────────────

/** Abre o modal "Movimentar estoque" para um produto. onDone() é chamado após salvar. */
export function openMoveModal(productId, sku, onDone) {
  openModal(`Movimentar estoque — ${sku}`, `
    <div class="g2">
      <div class="fl"><label>Tipo</label>
        <select id="mv-tipo">
          <option value="ENTRADA">Entrada</option>
          <option value="SAIDA">Saída</option>
          <option value="AJUSTE">Ajuste</option>
          <option value="DEVOLUCAO">Devolução</option>
          <option value="PERDA">Perda</option>
          <option value="TRANSFERENCIA">Transferência</option>
        </select>
      </div>
      <div class="fl"><label>Quantidade</label><input id="mv-qtd" type="number" min="1" step="1" value="1"></div>
    </div>
    <div class="g1"><div class="fl"><label>Motivo</label><input id="mv-motivo" placeholder="Ex: Compra de fornecedor"></div></div>
    <div class="g1"><div class="fl"><label>Observação</label><textarea id="mv-obs"></textarea></div></div>
    <button class="btn-auth" id="mv-save" style="width:100%;margin-top:8px">Confirmar movimentação</button>
  `, (body) => {
    body.querySelector('#mv-save').onclick = async () => {
      try {
        const tipo = body.querySelector('#mv-tipo').value;
        const qtd = parseInt(body.querySelector('#mv-qtd').value, 10) || 0;
        if (qtd <= 0) { toast('Informe uma quantidade válida.', 'warn'); return; }
        const motivo = body.querySelector('#mv-motivo').value.trim() || '—';
        const obs = body.querySelector('#mv-obs').value.trim();

        const inv = await getInventory(productId) || { quantity: 0, minQuantity: DEFAULT_MIN_QTY };
        let novaQtd = inv.quantity;
        if (tipo === 'ENTRADA' || tipo === 'DEVOLUCAO') novaQtd += qtd;
        else if (tipo === 'SAIDA' || tipo === 'PERDA') novaQtd = Math.max(0, novaQtd - qtd);
        else if (tipo === 'AJUSTE') novaQtd = qtd; // ajuste define o valor absoluto
        // TRANSFERENCIA não altera o total, apenas registra o histórico

        await setInventory(productId, novaQtd, inv.minQuantity);
        await registrarMovimento({ productId, sku, tipo, quantidade: qtd, motivo, observacao: obs, usuario: 'Usuário' });

        toast('Movimentação registrada.', 'ok');
        closeModal();
        if (onDone) onDone();
      } catch (e) {
        console.error('[Hayai] erro ao registrar movimentação:', e);
        toast('Erro ao registrar movimentação.', 'err');
      }
    };
  });
}

/** Abre o modal "Editar estoque" (quantidade + mínimo) para um produto. */
export async function openEditMinModal(productId, onDone) {
  const inv = await getInventory(productId) || { quantity: 0, minQuantity: DEFAULT_MIN_QTY };
  openModal('Editar estoque', `
    <div class="g2">
      <div class="fl"><label>Quantidade atual</label><input id="ei-qtd" type="number" min="0" step="1" value="${inv.quantity}"></div>
      <div class="fl"><label>Quantidade mínima</label><input id="ei-min" type="number" min="0" step="1" value="${inv.minQuantity}"></div>
    </div>
    <button class="btn-auth" id="ei-save" style="width:100%;margin-top:8px">Salvar</button>
  `, (body) => {
    body.querySelector('#ei-save').onclick = async () => {
      try {
        const qtd = parseInt(body.querySelector('#ei-qtd').value, 10) || 0;
        const min = parseInt(body.querySelector('#ei-min').value, 10) || 0;
        await setInventory(productId, qtd, min);
        toast('Estoque atualizado.', 'ok');
        closeModal();
        if (onDone) onDone();
      } catch (e) {
        console.error('[Hayai] erro ao editar estoque:', e);
        toast('Erro ao editar estoque.', 'err');
      }
    };
  });
}
