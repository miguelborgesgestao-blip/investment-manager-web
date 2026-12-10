// Resultado de cada despesa e de cada dia de gastos, em centavos de real.
// Despesa sem resultado ainda ("aguardando") não entra na conta do lucro.
function calcularResultados(expenses, receipts) {
  const items = new Map(), days = new Map();
  for (const e of expenses) {
    const item = { expense: e, cost: Number(e.amount_brl_minor), back: 0, count: 0 };
    items.set(e.id, item);
    if (!days.has(e.purchased_at)) days.set(e.purchased_at, { day: e.purchased_at, items: [], dayBack: 0, dayCount: 0 });
    days.get(e.purchased_at).items.push(item);
  }
  let unlinked = 0;
  for (const r of receipts) {
    const value = Number(r.amount_brl_minor);
    const item = items.get(r.expense_id), day = days.get(r.expense_day);
    if (item) { item.back += value; item.count++; }
    else if (day) { day.dayBack += value; day.dayCount++; }
    else unlinked += value;
  }
  let settled = 0, pending = 0;
  for (const d of days.values()) {
    d.cost = 0; d.openCost = 0; d.open = 0; d.back = d.dayBack;
    let closedCost = 0;
    for (const item of d.items) {
      d.cost += item.cost; d.back += item.back;
      if (item.count) { item.result = item.back - item.cost; item.state = item.result > 0 ? 'lucro' : item.result < 0 ? 'prejuizo' : 'empate'; }
      else if (d.dayCount) item.state = 'dia';
      else if (item.expense.no_return_at) { item.result = -item.cost; item.state = 'sem-retorno'; }
      else item.state = 'aguardando';
      if (item.state === 'aguardando') { d.openCost += item.cost; d.open++; } else closedCost += item.cost;
    }
    d.hasResult = d.open < d.items.length;
    d.result = d.back - closedCost;
    settled += d.result; pending += d.openCost;
  }
  return { items, days: [...days.values()].sort((a, b) => b.day.localeCompare(a.day)), settled, pending, unlinked };
}
if (typeof module !== 'undefined') module.exports = { calcularResultados };
