// Resultado de cada operação, em centavos de real.
// Os gastos (VPS, contas, proxy, celular...) são o custo da operação e o lucro entra na operação inteira.
// Resultado = tudo que voltou na operação menos tudo que foi gasto nela.
// Enquanto for negativo a operação está recuperando; passou de zero é lucro.
function calcularOperacoes(operations, expenses, receipts) {
  const groups = new Map();
  const novo = op => ({ op, items: [], receipts: [], cost: 0, back: 0 });
  for (const op of operations) groups.set(op.id, novo(op));
  const grupo = id => { const key = groups.has(id) ? id : null; if (!groups.has(key)) groups.set(key, novo(null)); return groups.get(key); };
  const items = new Map();
  for (const e of expenses) {
    const g = grupo(e.operation_id), item = { expense: e, group: g, cost: Number(e.amount_brl_minor) };
    items.set(e.id, item); g.items.push(item); g.cost += item.cost;
  }
  for (const r of receipts) { const g = grupo(r.operation_id); g.receipts.push(r); g.back += Number(r.amount_brl_minor); }
  for (const g of groups.values()) {
    g.result = g.back - g.cost;
    g.missing = Math.max(0, g.cost - g.back);
    g.recovery = g.cost ? g.back / g.cost * 100 : 0;
    g.closed = Boolean(g.op && g.op.closed_at);
    const has = g.items.length || g.receipts.length;
    // azul = lucro, vermelho = encerrada sem lucro, dourado = em andamento
    g.state = !has ? 'vazia' : g.closed ? (g.result > 0 ? 'fechada-lucro' : 'fechada-sem-lucro') : g.result > 0 ? 'lucro' : g.result < 0 ? 'recuperando' : 'empate';
    g.tone = g.state === 'fechada-lucro' || g.state === 'lucro' ? 'blue' : g.state === 'fechada-sem-lucro' ? 'red' : 'gold';
  }
  const list = [...groups.values()].filter(g => g.op || g.items.length || g.receipts.length).sort((a, b) => (b.op?.id ?? -1) - (a.op?.id ?? -1));
  return { items, groups: list, byId: groups };
}
if (typeof module !== 'undefined') module.exports = { calcularOperacoes };
