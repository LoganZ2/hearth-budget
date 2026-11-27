// 30-Day Bill & Payday Calendar, Annual True-Expenses Sinking Tracker, and Shared Household Split Reconciliation.
import { computePartnerSplit } from './finance-math.js';
import { computeMonthlySummary, escapeHtml, formatCurrency } from './store.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function projectGoalDate(saved, target, monthly) {
  if (saved >= target) return 'Fully funded';
  if (monthly <= 0) return 'Paused';
  const monthsLeft = Math.ceil((target - saved) / monthly);
  const d = new Date(2026, 10 + monthsLeft, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function renderBills(root, store, actions) {
  const state = store.getState();
  const monthId = store.getMonth();
  const summary = computeMonthlySummary(state, monthId);

  const totalBills = state.bills.reduce((s, b) => s + b.amount, 0);
  const paidBills = state.bills.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0);
  const dueBills = totalBills - paidBills;
  const totalSinking = state.goals.reduce((s, g) => s + g.saved, 0);

  const billByDay = new Map();
  for (const b of state.bills) billByDay.set(b.dueDay, b);
  const paydayByDay = new Map((state.paydays || []).map((p) => [p.day, p]));

  // Live partner actual spend from November operating expenses
  let aPaid = 0;
  let bPaid = 0;
  for (const tx of state.transactions) {
    if (tx.type !== 'expense' || !tx.date.startsWith(monthId)) continue;
    if (tx.paidBy === 'b') bPaid += tx.amount;
    else aPaid += tx.amount;
  }

  const p = state.partners;
  const sharedPool = p.pool === 'full' ? summary.totalBudgeted : summary.operatingBudget;
  const split = computePartnerSplit({
    aIncome: p.aIncome,
    bIncome: p.bIncome,
    mode: p.mode,
    sharedTotal: sharedPool,
    aPaid,
    bPaid,
  });

  const settleText = Math.abs(split.settleDelta) < 1
    ? 'Household partner contributions are reconciled to $0.'
    : split.settleDelta > 0
      ? `<strong>${escapeHtml(p.bName.split(' ')[0])}</strong> transfers <strong>${formatCurrency(Math.abs(split.settleDelta))}</strong> to Joint / ${escapeHtml(p.aName.split(' ')[0])} to reconcile ${formatCurrency(aPaid + bPaid)} spent.`
      : `<strong>${escapeHtml(p.aName.split(' ')[0])}</strong> transfers <strong>${formatCurrency(Math.abs(split.settleDelta))}</strong> to Joint / ${escapeHtml(p.bName.split(' ')[0])} to reconcile ${formatCurrency(aPaid + bPaid)} spent.`;

  // November 2026 starts on Sunday (offset 0, 30 days)
  const calCells = [];
  for (let d = 1; d <= 30; d++) {
    const bill = billByDay.get(d);
    const pay = paydayByDay.get(d);
    const isToday = d === 26;
    const cls = [
      'cal-cell',
      isToday ? 'today' : '',
      pay ? 'payday' : '',
      bill && !bill.paid ? 'due-cell' : '',
      bill ? 'bill-btn' : '',
    ].filter(Boolean).join(' ');

    const tagHtml = bill
      ? `<div class="cal-label">${escapeHtml(bill.short || bill.name.slice(0, 8))}</div>`
        + `<span class="cal-tag ${bill.paid ? 'paid' : 'due'}">${bill.paid ? '✓ ' : ''}${formatCurrency(bill.amount)}</span>`
      : pay
        ? `<div class="cal-label" style="color:var(--green)">Payday</div><span class="cal-tag pay">+$4.9k</span>`
        : isToday ? '<span class="cal-tag today-tag">TODAY</span>' : '';

    if (bill) {
      calCells.push(`<button type="button" class="${cls}" data-bill-id="${bill.id}" title="Toggle paid: ${escapeHtml(bill.name)}">`
        + `<div class="cal-day-row"><span class="cal-num">${d}</span></div>${tagHtml}</button>`);
    } else {
      calCells.push(`<div class="${cls}"><div class="cal-day-row"><span class="cal-num">${d}</span></div>${tagHtml}</div>`);
    }
  }

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">30-Day Bill Calendar &amp; Shared Split</h1>
        <p class="page-sub">Visual bill and payday rhythm, annual true-expense sinking funds, and live partner reconciliation.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-primary" id="toggle-bill-form">+ Add Recurring Bill</button>
      </div>
    </div>

    <section class="kpi-grid">
      <article class="kpi-card">
        <div class="kpi-label">Scheduled Monthly Bills</div>
        <div class="kpi-value">${formatCurrency(totalBills)}</div>
        <div class="kpi-meta"><span>${state.bills.length} recurring items</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Cleared This Month</div>
        <div class="kpi-value" style="color:var(--green)">${formatCurrency(paidBills)}</div>
        <div class="kpi-meta"><span>${state.bills.filter((b) => b.paid).length} of ${state.bills.length} paid</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Due Before Dec 1</div>
        <div class="kpi-value" style="color:${dueBills > 0 ? 'var(--ochre)' : 'var(--green)'}">${formatCurrency(dueBills)}</div>
        <div class="kpi-meta"><span>${dueBills > 0 ? 'Click any due day to clear' : 'All November bills settled'}</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">True-Expense Reserves</div>
        <div class="kpi-value">${formatCurrency(totalSinking)}</div>
        <div class="kpi-meta"><span>${state.goals.length} sinking funds active</span></div>
      </article>
    </section>

    <form id="new-bill-form" class="tool-strip" hidden>
      <strong style="font-size:12px">Add Bill:</strong>
      <input class="field" name="name" type="text" placeholder="e.g., Rec Center Pass" required>
      <input class="field num" name="dueDay" type="number" min="1" max="30" value="27" style="width:76px" required>
      <input class="field num" name="amount" type="number" min="1" step="0.01" placeholder="Amount $" style="width:94px" required>
      <label style="font-size:12px;display:flex;align-items:center;gap:4px">
        <input type="checkbox" name="autopay" checked> Auto-pay
      </label>
      <button type="submit" class="btn btn-primary btn-sm">Save Bill</button>
    </form>

    <section class="grid-main">
      <article class="card">
        <div class="card-head">
          <h2 class="card-title">November 2026 Bill &amp; Payday Rhythm</h2>
          <div class="chart-legend">
            <span><i class="leg-dot" style="background:#D7EFE3;border:1px solid #9ECDB6"></i>Payday</span>
            <span><i class="leg-dot" style="background:#E6F3ED"></i>Paid</span>
            <span><i class="leg-dot" style="background:#FBF1DD;border:1px solid #E7CE9B"></i>Due</span>
          </div>
        </div>
        <div class="cal-weekdays">${WEEKDAYS.map((w) => `<div class="cal-wd">${w}</div>`).join('')}</div>
        <div class="cal-grid">${calCells.join('')}</div>
      </article>

      <article class="card">
        <div class="card-head">
          <h2 class="card-title">Annual True-Expense Sinking Funds</h2>
          <span style="font-size:11.5px;color:var(--ink-2)">Click to fund</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${state.goals.map((goal) => {
            const pct = Math.min(100, (goal.saved / goal.target) * 100);
            return `
              <div class="goal-card goal-compact">
                <div class="watch-top" style="margin-bottom:0">
                  <span class="watch-name">${escapeHtml(goal.name)}</span>
                  <span class="watch-nums"><strong>${formatCurrency(goal.saved)}</strong> / ${formatCurrency(goal.target)}</span>
                </div>
                <div class="bar-track" style="height:6px"><div class="bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--ink-2)">
                  <span>${formatCurrency(goal.monthly)}/mo · ${projectGoalDate(goal.saved, goal.target, goal.monthly)}</span>
                  <button type="button" class="btn btn-sm" style="padding:2px 7px" data-goal-id="${goal.id}" data-delta="100">+$100</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </article>
    </section>

    <article class="card" style="margin-bottom:0">
      <div class="card-head">
        <div>
          <h2 class="card-title">Shared Household Partner Split &amp; Reconciliation</h2>
          <p class="page-sub" style="margin-top:1px">Proportional fair-share targets paired with live actual spend paid by each partner.</p>
        </div>
        <div class="head-actions">
          <div class="month-tabs" role="group" aria-label="Split method">
            <button type="button" class="month-btn ${p.mode === 'proportional' ? 'active' : ''}" data-split-mode="proportional">Proportional</button>
            <button type="button" class="month-btn ${p.mode === 'equal' ? 'active' : ''}" data-split-mode="equal">50 / 50 Equal</button>
          </div>
          <select id="split-pool" class="field" aria-label="Shared pool">
            <option value="operating" ${p.pool === 'operating' ? 'selected' : ''}>Operating Pool (${formatCurrency(summary.operatingBudget)})</option>
            <option value="full" ${p.pool === 'full' ? 'selected' : ''}>Full Budget + Savings (${formatCurrency(summary.totalBudgeted)})</option>
          </select>
        </div>
      </div>

      <div class="split-bar">
        <div style="width:${split.aSharePct.toFixed(1)}%;background:#C44724"></div>
        <div style="width:${split.bSharePct.toFixed(1)}%;background:#1D6B4C"></div>
      </div>

      <div class="grid-2" style="margin-bottom:0;gap:10px">
        <div class="goal-card goal-compact">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <div><strong style="font-size:13px">${escapeHtml(p.aName)}</strong> <span class="pill pill-neutral">${split.aSharePct.toFixed(1)}%</span></div>
            <label style="font-size:11.5px;color:var(--ink-2);display:flex;align-items:center;gap:5px">Net
              <input id="partner-a-inc" class="inline-money" style="width:74px;padding:2px 6px" type="number" step="50" min="0" value="${p.aIncome}">
            </label>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px">
            <span style="color:var(--ink-2)">Budget Target / Actual Paid</span>
            <span class="num"><strong style="color:var(--accent)">${formatCurrency(split.aJoint)}</strong> · Paid <strong>${formatCurrency(aPaid)}</strong></span>
          </div>
        </div>

        <div class="goal-card goal-compact">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <div><strong style="font-size:13px">${escapeHtml(p.bName)}</strong> <span class="pill pill-neutral">${split.bSharePct.toFixed(1)}%</span></div>
            <label style="font-size:11.5px;color:var(--ink-2);display:flex;align-items:center;gap:5px">Net
              <input id="partner-b-inc" class="inline-money" style="width:74px;padding:2px 6px" type="number" step="50" min="0" value="${p.bIncome}">
            </label>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px">
            <span style="color:var(--ink-2)">Budget Target / Actual Paid</span>
            <span class="num"><strong style="color:var(--green)">${formatCurrency(split.bJoint)}</strong> · Paid <strong>${formatCurrency(bPaid)}</strong></span>
          </div>
        </div>
      </div>

      <div class="settle-banner">
        <span><strong>Month-End Reconciliation:</strong> ${settleText}</span>
        <span class="pill pill-green">Target split: ${formatCurrency(split.aFairActual)} / ${formatCurrency(split.bFairActual)}</span>
      </div>
    </article>
  `;

  root.querySelectorAll('[data-bill-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.toggleBillPaid(btn.dataset.billId);
      actions.toast('Bill calendar status updated');
    });
  });

  root.querySelectorAll('[data-goal-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.contributeGoal(btn.dataset.goalId, Number(btn.dataset.delta));
      actions.toast(`Funded +${formatCurrency(Number(btn.dataset.delta))} into sinking reserve`);
    });
  });

  const toggleBtn = root.querySelector('#toggle-bill-form');
  const billForm = root.querySelector('#new-bill-form');
  toggleBtn.addEventListener('click', () => {
    billForm.hidden = !billForm.hidden;
    if (!billForm.hidden) billForm.querySelector('input[name="name"]').focus();
  });
  billForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(billForm);
    store.addBill({
      name: fd.get('name'),
      dueDay: fd.get('dueDay'),
      amount: fd.get('amount'),
      categoryId: 'utilities',
      autopay: fd.get('autopay') === 'on',
    });
    actions.toast('Recurring bill added to calendar');
  });

  root.querySelectorAll('[data-split-mode]').forEach((btn) => {
    btn.addEventListener('click', () => store.updatePartnerSettings({ mode: btn.dataset.splitMode }));
  });
  root.querySelector('#split-pool').addEventListener('change', (ev) => store.updatePartnerSettings({ pool: ev.target.value }));
  root.querySelector('#partner-a-inc').addEventListener('change', (ev) => {
    store.updatePartnerSettings({ aIncome: Math.max(0, Number(ev.target.value) || 0) });
  });
  root.querySelector('#partner-b-inc').addEventListener('change', (ev) => {
    store.updatePartnerSettings({ bIncome: Math.max(0, Number(ev.target.value) || 0) });
  });
}
