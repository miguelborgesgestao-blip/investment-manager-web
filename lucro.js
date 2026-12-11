// Resultado de cada operação, em centavos de real.
// Resultado = tudo que voltou menos tudo que foi gasto na operação (VPS, contas, celular...).
// Enquanto for negativo a operação está recuperando; passou de zero é lucro.
// Um lucro pode cobrir vários gastos juntos (expense_ids): eles formam um "conjunto".
function calcularOperacoes(operations, expenses, receipts) {
  const groups = new Map(), items = new Map();
  const novo = op => ({ op, items: [], receipts: [], cost: 0, back: 0 });
  for (const op of operations) groups.set(op.id, novo(op));
  for (const e of expenses) {
    const key = groups.has(e.operation_id) ? e.operation_id : null;
    if (!groups.has(key)) groups.set(key, novo(null));
    const item = { expense: e, group: groups.get(key), cost: Number(e.amount_brl_minor), back: 0, count: 0 };
    items.set(e.id, item);
    item.group.items.push(item);
  }
  let unlinked = 0;
  const parent = new Map([...items.keys()].map(id => [id, id]));
  const find = x => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const idsOf = r => (r.expense_ids ? String(r.expense_ids).split(',').map(Number) : [r.expense_id]).filter(x => items.has(x));
  const linked = [];
  for (const r of receipts) {
    const ids = idsOf(r);
    if (!ids.length) { unlinked += Number(r.amount_brl_minor); continue; }
    for (const x of ids.slice(1)) parent.set(find(x), find(ids[0]));
    linked.push([r, ids[0]]);
  }
  const lots = new Map();
  for (const [id, item] of items) {
    const root = find(id);
    if (!lots.has(root)) lots.set(root, { items: [], cost: 0, back: 0, count: 0 });
    const lot = lots.get(root); lot.items.push(item); lot.cost += item.cost; item.lot = lot;
  }
  for (const [r, first] of linked) {
    const value = Number(r.amount_brl_minor), item = items.get(first);
    item.lot.back += value; item.lot.count++;
    item.group.receipts.push(r); item.group.back += value;
  }
  for (const g of groups.values()) {
    for (const item of g.items) {
      g.cost += item.cost;
      item.back = item.lot.back; item.count = item.lot.count; item.joint = item.lot.items.length > 1;
    }
    g.result = g.back - g.cost;
    g.missing = Math.max(0, g.cost - g.back);
    g.recovery = g.cost ? g.back / g.cost * 100 : 0;
    g.closed = Boolean(g.op && g.op.closed_at);
    // azul = lucro, vermelho = encerrada sem lucro, dourado = em andamento
    g.state = !g.items.length ? 'vazia' : g.closed ? (g.result > 0 ? 'fechada-lucro' : 'fechada-sem-lucro') : g.result > 0 ? 'lucro' : g.result < 0 ? 'recuperando' : 'empate';
    g.tone = g.state === 'fechada-lucro' || g.state === 'lucro' ? 'blue' : g.state === 'fechada-sem-lucro' ? 'red' : 'gold';
  }
  const list = [...groups.values()].filter(g => g.op || g.items.length).sort((a, b) => (b.op?.id ?? -1) - (a.op?.id ?? -1));
  return { items, groups: list, byId: groups, unlinked };
}
if (typeof module !== 'undefined') module.exports = { calcularOperacoes };
