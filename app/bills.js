// Recurring bills checklist, sinking fund goal cards, and mortgage extra-payment payoff simulator.
import { renderPayoffCurve } from './report-charts.js';
import { escapeHtml, formatCurrency } from './store.js';

export function simulateDebtPayoff(balance, aprPct, basePayment, extraMonthly) {
  const monthlyRate = aprPct / 100 / 12;

  function runSchedule(extra) {
    let rem = balance;
    let totalInterest = 0;
    let months = 0;
    const series = [rem];
    while (rem > 0.01 && months < 480) {
      const interest = rem * monthlyRate;
      let principal = basePayment + extra - interest;
      if (principal <= 0) break;
      if (principal > rem) principal = rem;
      rem -= principal;
      totalInterest += interest;
      months++;
      series.push(Math.round(rem));
    }
    return { months, totalInterest: Math.round(totalInterest), series };
  }

  const standard = runSchedule(0);
  const accelerated = runSchedule(extraMonthly);
  const monthsSaved = Math.max(0, standard.months - accelerated.months);
  const interestSaved = Math.max(0, standard.totalInterest - accelerated.totalInterest);

  return { standard, accelerated, monthsSaved, interestSaved };
}

function projectGoalDate(saved, target, monthly) {
  if (saved >= target) return 'Fully funded';
  if (monthly <= 0) return 'Paused';
  const monthsLeft = Math.ceil((target - saved) / monthly);
  const d = new Date(2026, 10 + monthsLeft, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function renderBills(root, store, actions) {
  const state = store.getState();
  const totalBills = state.bills.reduce((s, b) => s + b.amount, 0);
  const paidBills = state.bills.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0);
  const dueBills = totalBills - paidBills;
  const totalSinking = state.goals.reduce((s, g) => s + g.saved, 0);

  const m = state.mortgage;
  const sim = simulateDebtPayoff(m.balance, m.apr, m.basePayment, m.extraMonthly);
  const yrsSaved = Math.floor(sim.monthsSaved / 12);
  const mosSaved = sim.monthsSaved % 12;
  const payoffDate = new Date(2026, 10 + sim.accelerated.months, 1)
    .toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Bills, Goals &amp; Mortgage Payoff</h1>
        <p class="page-sub">Track recurring obligations, fund long-term sinking goals, and model extra mortgage principal.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-primary" id="toggle-bill-form">+ Add Recurring Bill</button>
      </div>
    </div>

    <section class="kpi-grid">
      <article class="kpi-card">
        <div class="kpi-label">Recurring Monthly</div>
        <div class="kpi-value">${formatCurrency(totalBills)}</div>
        <div class="kpi-meta"><span>${state.bills.length} scheduled bills</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Paid This Month</div>
        <div class="kpi-value" style="color:var(--green)">${formatCurrency(paidBills)}</div>
        <div class="kpi-meta"><span>${state.bills.filter((b) => b.paid).length} of ${state.bills.length} cleared</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Remaining Cash Due</div>
        <div class="kpi-value" style="color:${dueBills > 0 ? 'var(--ochre)' : 'var(--green)'}">${formatCurrency(dueBills)}</div>
        <div class="kpi-meta"><span>${dueBills > 0 ? 'Keep reserved in Checking' : 'All bills settled'}</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Sinking Balances</div>
        <div class="kpi-value">${formatCurrency(totalSinking)}</div>
        <div class="kpi-meta"><span>Across ${state.goals.length} family goals</span></div>
      </article>
    </section>

    <form id="new-bill-form" class="tool-strip" hidden>
      <strong style="font-size:12.5px">Add Bill:</strong>
      <input class="field" name="name" type="text" placeholder="e.g., Rec Center Membership" required>
      <input class="field num" name="dueDay" type="number" min="1" max="31" placeholder="Due day" value="28" style="width:82px" required>
      <input class="field num" name="amount" type="number" min="1" step="0.01" placeholder="Amount $" style="width:96px" required>
      <label style="font-size:12.5px;display:flex;align-items:center;gap:4px">
        <input type="checkbox" name="autopay" checked> Auto-pay
      </label>
      <button type="submit" class="btn btn-primary btn-sm">Save Bill</button>
    </form>

    <section class="grid-2">
      <article class="card">
        <div class="card-head">
          <h2 class="card-title">Monthly Recurring Bills</h2>
          <span class="pill pill-neutral">${state.bills.filter((b) => !b.paid).length} upcoming</span>
        </div>
        <div>
          ${state.bills.slice().sort((a, b) => a.dueDay - b.dueDay).map((bill) => `
            <div class="bill-row">
              <div>
                <div class="tx-merchant">${escapeHtml(bill.name)}</div>
                <div class="tx-sub">Day ${bill.dueDay} · ${bill.autopay ? 'Auto-pay' : 'Manual pay'}</div>
              </div>
              <div style="display:flex;align-items:center;gap:10px">
                <strong class="num">${formatCurrency(bill.amount)}</strong>
                <button type="button" class="check-btn ${bill.paid ? 'paid' : ''}" data-bill-id="${bill.id}">${bill.paid ? '✓ Paid' : 'Mark Paid'}</button>
              </div>
            </div>
          `).join('')}
        </div>
      </article>

      <article class="card">
        <div class="card-head">
          <h2 class="card-title">Sinking Funds &amp; Goals</h2>
          <span style="font-size:12px;color:var(--ink-2)">Click to add contribution</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          ${state.goals.map((goal) => {
            const pct = Math.min(100, (goal.saved / goal.target) * 100);
            return `
              <div class="goal-card">
                <div class="watch-top" style="margin-bottom:0">
                  <span class="watch-name">${escapeHtml(goal.name)}</span>
                  <span class="watch-nums"><strong>${formatCurrency(goal.saved)}</strong> / ${formatCurrency(goal.target)}</span>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--ink-2)">
                  <span>${formatCurrency(goal.monthly)}/mo · Target ${projectGoalDate(goal.saved, goal.target, goal.monthly)}</span>
                  <div style="display:flex;gap:5px">
                    <button type="button" class="btn btn-sm" data-goal-id="${goal.id}" data-delta="100">+$100</button>
                    <button type="button" class="btn btn-sm" data-goal-id="${goal.id}" data-delta="250">+$250</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </article>
    </section>

    <article class="card">
      <div class="card-head">
        <div>
          <h2 class="card-title">Mortgage Extra-Payment Payoff Simulator</h2>
          <p class="page-sub" style="margin-top:2px">Primary Residence · ${formatCurrency(m.balance)} balance at ${m.apr}% APR · ${formatCurrency(m.basePayment)}/mo base P&amp;I</p>
        </div>
        <div class="chart-legend">
          <span><i class="leg-line"></i>Standard (${Math.round(sim.standard.months / 12)} yrs)</span>
          <span><i class="leg-dot" style="background:#1F6F50"></i>With +${formatCurrency(m.extraMonthly)}/mo</span>
        </div>
      </div>

      <div class="grid-main" style="margin-bottom:0;align-items:center">
        <div>
          <div class="range-row">
            <label for="extra-slider" style="font-weight:600;font-size:13px">Extra Monthly Principal:</label>
            <input id="extra-slider" type="range" min="0" max="1500" step="50" value="${m.extraMonthly}">
            <strong class="num" style="font-size:16px;color:var(--accent);min-width:74px">+${formatCurrency(m.extraMonthly)}/mo</strong>
          </div>
          <div class="kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:0">
            <div class="kpi-card" style="background:var(--parchment)">
              <div class="kpi-label">Interest Saved</div>
              <div class="kpi-value" style="font-size:21px;color:var(--green)">${formatCurrency(sim.interestSaved)}</div>
            </div>
            <div class="kpi-card" style="background:var(--parchment)">
              <div class="kpi-label">Time Shaved</div>
              <div class="kpi-value" style="font-size:21px">${yrsSaved}y ${mosSaved}m</div>
            </div>
            <div class="kpi-card" style="background:var(--parchment)">
              <div class="kpi-label">Debt-Free Date</div>
              <div class="kpi-value" style="font-size:21px">${payoffDate}</div>
            </div>
          </div>
        </div>
        <div class="chart-box">
          ${renderPayoffCurve(sim.standard.series, sim.accelerated.series)}
        </div>
      </div>
    </article>
  `;

  root.querySelectorAll('[data-bill-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.toggleBillPaid(btn.dataset.billId);
      actions.toast('Recurring bill updated');
    });
  });

  root.querySelectorAll('[data-goal-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.contributeGoal(btn.dataset.goalId, Number(btn.dataset.delta));
      actions.toast(`Added ${formatCurrency(Number(btn.dataset.delta))} to goal`);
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
    actions.toast('Recurring bill scheduled');
  });

  const slider = root.querySelector('#extra-slider');
  slider.addEventListener('input', () => {
    store.updateMortgageExtra(slider.value);
  });
}
