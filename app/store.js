// Household ledger state store with localStorage persistence and dynamic seed hydration.

const STORAGE_KEY = 'hearth_household_ledger_v2';

export const MONTHS = [
  { id: '2026-09', label: 'Sep 2026', short: 'Sep', days: 30, elapsed: 30 },
  { id: '2026-10', label: 'Oct 2026', short: 'Oct', days: 31, elapsed: 31 },
  { id: '2026-11', label: 'Nov 2026', short: 'Nov', days: 30, elapsed: 26 },
];

export function formatCurrency(amount, showSign = false) {
  const abs = Math.abs(amount);
  const whole = Math.abs(abs - Math.round(abs)) < 0.005;
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
  if (amount < -0.004) return `-$${formatted}`;
  if (showSign && amount > 0.004) return `+$${formatted}`;
  return `$${formatted}`;
}

export function formatExactCurrency(amount) {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return amount < -0.004 ? `-$${formatted}` : `$${formatted}`;
}

export function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createBudgetStore() {
  let state = null;
  let activeMonth = '2026-11';
  const listeners = new Set();

  function notify() {
    for (const fn of listeners) fn();
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage unavailable in private contexts; keep in-memory state.
    }
  }

  async function init() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.envelopes) && Array.isArray(parsed.transactions)) {
          state = parsed;
          return state;
        }
      }
    } catch {
      // Fall through to seed data.
    }
    const { buildSeedHousehold } = await import('./seed-data.js');
    state = buildSeedHousehold();
    save();
    return state;
  }

  async function resetSampleData() {
    const { buildSeedHousehold } = await import('./seed-data.js');
    state = buildSeedHousehold();
    activeMonth = '2026-11';
    save();
    notify();
  }

  function getState() { return state; }
  function getMonth() { return activeMonth; }
  function setMonth(monthId) {
    if (MONTHS.some((m) => m.id === monthId)) {
      activeMonth = monthId;
      notify();
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function addTransaction(tx) {
    const id = `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    state.transactions.unshift({
      id,
      date: tx.date,
      merchant: tx.merchant.trim(),
      categoryId: tx.categoryId,
      accountId: tx.accountId,
      type: tx.type,
      amount: Math.abs(Number(tx.amount)),
      paidBy: tx.paidBy || 'a',
      note: (tx.note || '').trim(),
    });
    save();
    notify();
    return id;
  }

  function updateTransaction(id, patch) {
    const item = state.transactions.find((t) => t.id === id);
    if (!item) return;
    Object.assign(item, patch, { amount: Math.abs(Number(patch.amount ?? item.amount)) });
    save();
    notify();
  }

  function deleteTransaction(id) {
    state.transactions = state.transactions.filter((t) => t.id !== id);
    save();
    notify();
  }

  function updateEnvelopeBudget(id, budgeted) {
    const env = state.envelopes.find((e) => e.id === id);
    if (!env) return;
    env.budgeted = Math.max(0, Math.round(Number(budgeted) || 0));
    save();
    notify();
  }

  function moveEnvelopeMoney(fromId, toId, amount) {
    const amt = Math.max(0, Math.round(Number(amount) || 0));
    const from = state.envelopes.find((e) => e.id === fromId);
    const to = state.envelopes.find((e) => e.id === toId);
    if (!from || !to || fromId === toId || amt <= 0) return false;
    from.budgeted = Math.max(0, from.budgeted - amt);
    to.budgeted += amt;
    save();
    notify();
    return true;
  }

  function addEnvelope({ name, group, rule, budgeted }) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom';
    const id = `${slug}-${Date.now().toString(36).slice(-3)}`;
    state.envelopes.push({
      id,
      name: name.trim(),
      group,
      rule,
      budgeted: Math.max(0, Math.round(Number(budgeted) || 0)),
      octSpent: 0,
    });
    save();
    notify();
  }

  function toggleBillPaid(billId) {
    const bill = state.bills.find((b) => b.id === billId);
    if (!bill) return;
    bill.paid = !bill.paid;
    save();
    notify();
  }

  function addBill({ name, dueDay, amount, categoryId, autopay }) {
    const cleanName = name.trim();
    state.bills.push({
      id: `bill-${Date.now().toString(36)}`,
      name: cleanName,
      short: cleanName.split(/\s+/).slice(0, 2).join(' ').slice(0, 10),
      dueDay: Math.min(31, Math.max(1, Math.round(Number(dueDay) || 1))),
      amount: Math.max(0, Number(amount) || 0),
      categoryId,
      autopay: Boolean(autopay),
      paid: false,
    });
    save();
    notify();
  }

  function contributeGoal(goalId, delta) {
    const goal = state.goals.find((g) => g.id === goalId);
    if (!goal) return;
    goal.saved = Math.max(0, Math.min(goal.target, goal.saved + Number(delta)));
    save();
    notify();
  }

  function updatePartnerSettings(patch) {
    Object.assign(state.partners, patch);
    save();
    notify();
  }

  function updateMortgageExtra(extraMonthly) {
    state.mortgage.extraMonthly = Math.max(0, Math.min(2000, Math.round(Number(extraMonthly) || 0)));
    save();
    notify();
  }

  return {
    init,
    resetSampleData,
    getState,
    getMonth,
    setMonth,
    subscribe,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    updateEnvelopeBudget,
    moveEnvelopeMoney,
    addEnvelope,
    toggleBillPaid,
    addBill,
    contributeGoal,
    updatePartnerSettings,
    updateMortgageExtra,
  };
}

export function computeAccountBalances(state) {
  return state.accounts.map((acct) => {
    let delta = 0;
    for (const tx of state.transactions) {
      if (tx.accountId !== acct.id) continue;
      delta += tx.type === 'income' ? tx.amount : -tx.amount;
    }
    return { ...acct, balance: acct.openingBalance + delta };
  });
}

export function computeMonthlySummary(state, monthId) {
  const monthMeta = MONTHS.find((m) => m.id === monthId) || MONTHS[2];
  const monthTxs = state.transactions.filter((t) => t.date.startsWith(monthId));
  let income = 0;
  let spent = 0;
  const spentByCategory = new Map();

  for (const tx of monthTxs) {
    if (tx.type === 'income') {
      income += tx.amount;
    } else if (tx.type === 'expense') {
      spent += tx.amount;
      spentByCategory.set(tx.categoryId, (spentByCategory.get(tx.categoryId) || 0) + tx.amount);
    }
  }

  // Fallback to recorded monthly archive if viewing historical months with condensed ledgers.
  const archive = state.monthlyHistory.find((h) => h.month === monthId);
  if (monthId !== '2026-11' && archive && monthTxs.length < 8) {
    income = archive.income;
    spent = archive.spent;
  }

  const saved = income - spent;
  const savingsRate = income > 0 ? (saved / income) * 100 : 0;
  const totalBudgeted = state.envelopes.reduce((sum, e) => sum + e.budgeted, 0);
  const operatingBudget = state.envelopes
    .filter((e) => e.group !== 'sinking')
    .reduce((sum, e) => sum + e.budgeted, 0);
  const readyToAssign = income - totalBudgeted;

  const envelopes = state.envelopes.map((env) => {
    const actualSpent = env.group === 'sinking'
      ? env.budgeted
      : (spentByCategory.get(env.id) || (monthId === '2026-10' ? env.octSpent : 0));
    const available = env.group === 'sinking' ? env.budgeted : env.budgeted - actualSpent;
    const pct = env.budgeted > 0 ? (actualSpent / env.budgeted) * 100 : 0;
    return { ...env, spent: actualSpent, available, pct };
  });

  const everydayRemaining = envelopes
    .filter((e) => e.group === 'everyday')
    .reduce((sum, e) => sum + e.available, 0);
  const daysLeft = Math.max(1, monthMeta.days - monthMeta.elapsed);
  const safePerDay = Math.max(0, Math.round(everydayRemaining / daysLeft));

  // Build cumulative daily spending curve for active month vs October benchmark.
  const dailyCurrent = new Array(monthMeta.elapsed).fill(0);
  for (const tx of monthTxs) {
    if (tx.type !== 'expense') continue;
    const day = Number(tx.date.slice(8, 10));
    if (day >= 1 && day <= monthMeta.elapsed) dailyCurrent[day - 1] += tx.amount;
  }
  const cumulativeCurrent = [];
  let running = 0;
  for (let i = 0; i < dailyCurrent.length; i++) {
    running += dailyCurrent[i];
    cumulativeCurrent.push(Math.round(running));
  }

  const benchmark = state.octDailyCumulative;
  const benchmarkAtDay = benchmark[Math.min(monthMeta.elapsed - 1, benchmark.length - 1)] || spent;
  const paceDelta = benchmarkAtDay - spent; // Positive = under last month's pace (good)

  return {
    monthMeta,
    income,
    spent,
    saved,
    savingsRate,
    totalBudgeted,
    operatingBudget,
    readyToAssign,
    everydayRemaining,
    daysLeft,
    safePerDay,
    envelopes,
    monthTxs,
    cumulativeCurrent: monthId === '2026-11' ? cumulativeCurrent : benchmark.slice(0, monthMeta.elapsed),
    benchmark,
    paceDelta,
  };
}
