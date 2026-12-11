// Resultado de cada despesa e de cada operação, em centavos de real.
// Um gasto "aguardando" (sem lucro lançado e sem marca de "não deu lucro")
// fica fora do lucro da operação até ter resultado.
function calcularOperacoes(operations, expenses, receipts) {
  const groups = new Map(), items = new Map();
  const novo = op => ({ op, items: [], receipts: [], cost: 0, back: 0, closedCost: 0, openCost: 0, open: 0 });
  for (const op of operations) groups.set(op.id, novo(op));
  for (const e of expenses) {
    const key = groups.has(e.operation_id) ? e.operation_id : null;
    if (!groups.has(key)) groups.set(key, novo(null));
    const item = { expense: e, group: groups.get(key), cost: Number(e.amount_brl_minor), back: 0, count: 0 };
    items.set(e.id, item);
    item.group.items.push(item);
  }
  let unlinked = 0;
  for (const r of receipts) {
    const value = Number(r.amount_brl_minor), item = items.get(r.expense_id);
    if (!item) { unlinked += value; continue; }
    item.back += value; item.count++; item.group.receipts.push(r);
  }
  for (const g of groups.values()) {
    for (const item of g.items) {
      g.cost += item.cost; g.back += item.back;
      if (item.count) { item.result = item.back - item.cost; item.state = item.result > 0 ? 'lucro' : item.result < 0 ? 'prejuizo' : 'empate'; }
      else if (item.expense.no_return_at) { item.result = -item.cost; item.state = 'sem-retorno'; }
      else item.state = 'aguardando';
      if (item.state === 'aguardando') { g.openCost += item.cost; g.open++; } else g.closedCost += item.cost;
    }
    g.hasResult = g.open < g.items.length;
    g.result = g.back - g.closedCost;           // só dos gastos que já têm resultado
    g.recovery = g.cost ? g.back / g.cost * 100 : 0;
  }
  const list = [...groups.values()].filter(g => g.op || g.items.length).sort((a, b) => (b.op?.id ?? -1) - (a.op?.id ?? -1));
  return { items, groups: list, byId: groups, unlinked };
}
if (typeof module !== 'undefined') module.exports = { calcularOperacoes };
