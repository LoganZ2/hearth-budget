// Primary Overview dashboard view for Hearth Household Ledger.
import { renderSpendingPaceChart } from './charts.js';
import { computeMonthlySummary, escapeHtml, formatCurrency } from './store.js';

export function renderOverview(root, store, actions) {
  const state = store.getState();
  const monthId = store.getMonth();
  const summary = computeMonthlySummary(state, monthId);

  const envMap = new Map(state.envelopes.map((e) => [e.id, e]));
  const acctMap = new Map(state.accounts.map((a) => [a.id, a]));

  const pacePill = summary.paceDelta >= 0
    ? `<span class="pill pill-green">${formatCurrency(summary.paceDelta)} under Oct pace</span>`
    : `<span class="pill pill-red">${formatCurrency(Math.abs(summary.paceDelta))} over Oct pace</span>`;

  const watchEnvelopes = summary.envelopes
    .filter((e) => e.group === 'everyday')
    .sort((a, b) => b.pct - a.pct);

  const recentTxs = state.transactions
    .filter((t) => t.date.startsWith(monthId))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 4);

  const upcomingBills = state.bills
    .slice()
    .sort((a, b) => Number(a.paid) - Number(b.paid) || a.dueDay - b.dueDay)
    .slice(0, 3);

  const topGoals = state.goals.slice(0, 2);

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">${escapeHtml(summary.monthMeta.label)} Overview</h1>
        <p class="page-sub">${escapeHtml(state.householdName)} · Day ${summary.monthMeta.elapsed} of ${summary.monthMeta.days} · ${summary.daysLeft} days left in month</p>
      </div>
      <div class="head-actions">
        ${actions.monthTabsHtml()}
        <button class="btn btn-primary hide-sm" data-action="open-tx">+ Log Transaction</button>
      </div>
    </div>

    <section class="kpi-grid" aria-label="Monthly summary metrics">
      <article class="kpi-card">
        <div class="kpi-label">Net Income</div>
        <div class="kpi-value">${formatCurrency(summary.income)}</div>
        <div class="kpi-meta"><span>Maya &amp; Jonas · ${summary.readyToAssign === 0 ? 'Zero-based' : `${formatCurrency(summary.readyToAssign)} unassigned`}</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Total Spent</div>
        <div class="kpi-value">${formatCurrency(summary.spent)}</div>
        <div class="kpi-meta">${pacePill}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Saved This Month</div>
        <div class="kpi-value" style="color:var(--green)">${formatCurrency(summary.saved)}</div>
        <div class="kpi-meta"><span class="pill pill-green">${summary.savingsRate.toFixed(1)}% rate</span><span>vs 24.6% Oct</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Safe to Spend</div>
        <div class="kpi-value">${formatCurrency(summary.safePerDay)}<span style="font-size:15px;font-weight:500;color:var(--ink-2)"> / day</span></div>
        <div class="kpi-meta"><span>${formatCurrency(summary.everydayRemaining)} left · ${summary.daysLeft}d remaining</span></div>
      </article>
    </section>

    <section class="grid-main">
      <article class="card">
        <div class="card-head">
          <h2 class="card-title">Monthly Spending Pace</h2>
          <div class="chart-legend">
            <span><i class="leg-dot" style="background:#C84B28"></i>${escapeHtml(summary.monthMeta.short)} 2026</span>
            <span><i class="leg-line"></i>Oct Baseline</span>
          </div>
        </div>
        <div class="chart-box">
          ${renderSpendingPaceChart({
            current: summary.cumulativeCurrent,
            benchmark: summary.benchmark,
            targetBudget: summary.operatingBudget,
            elapsedDay: summary.monthMeta.elapsed,
          })}
        </div>
      </article>

      <article class="card">
        <div class="card-head">
          <h2 class="card-title">Everyday Envelopes</h2>
          <a class="card-link" href="#/envelopes">All 12 →</a>
        </div>
        <div class="watch-list">
          ${watchEnvelopes.map((env) => {
            const over = env.available < 0;
            const warn = !over && env.pct >= 88;
            const fillCls = over ? 'over' : warn ? 'warn' : '';
            const pillCls = over ? 'pill-red' : warn ? 'pill-ochre' : 'pill-green';
            const statusText = over
              ? `${formatCurrency(Math.abs(env.available))} over`
              : `${formatCurrency(env.available)} left`;
            return `
              <div>
                <div class="watch-top">
                  <span class="watch-name">${escapeHtml(env.name)}</span>
                  <span class="watch-nums">${formatCurrency(env.spent)} / ${formatCurrency(env.budgeted)} &nbsp;<span class="pill ${pillCls}">${statusText}</span></span>
                </div>
                <div class="bar-track"><div class="bar-fill ${fillCls}" style="width:${Math.min(100, env.pct).toFixed(1)}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      </article>
    </section>

    <section class="grid-main" style="margin-bottom:0">
      <article class="card">
        <div class="card-head">
          <h2 class="card-title">Recent Household Activity</h2>
          <a class="card-link" href="#/ledger">Full ledger (${state.transactions.length}) →</a>
        </div>
        <div class="table-wrap">
          <table class="ledger-tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Merchant</th>
                <th class="hide-sm">Envelope</th>
                <th class="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${recentTxs.map((tx) => {
                const env = envMap.get(tx.categoryId);
                const acct = acctMap.get(tx.accountId);
                const isIn = tx.type === 'income';
                return `
                  <tr>
                    <td class="num" style="text-align:left;color:var(--ink-2)">${tx.date.slice(5)}</td>
                    <td>
                      <div class="tx-merchant">${escapeHtml(tx.merchant)}</div>
                      <div class="tx-sub">${escapeHtml(acct ? acct.name : '')}</div>
                    </td>
                    <td class="hide-sm"><span class="pill pill-neutral">${escapeHtml(isIn ? 'Paycheck' : (env ? env.name : 'Other'))}</span></td>
                    <td class="num ${isIn ? 'amt-in' : 'amt-out'}">${isIn ? '+' : '-'}${formatCurrency(tx.amount)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </article>

      <article class="card">
        <div class="card-head">
          <h2 class="card-title">Upcoming Bills &amp; Goals</h2>
          <a class="card-link" href="#/bills">Manage →</a>
        </div>
        <div>
          ${upcomingBills.map((bill) => `
            <div class="bill-row">
              <div>
                <div class="tx-merchant">${escapeHtml(bill.name)}</div>
                <div class="tx-sub">Due day ${bill.dueDay}${bill.autopay ? ' · Auto-pay' : ''}</div>
              </div>
              <div style="display:flex;align-items:center;gap:8px">
                <strong class="num">${formatCurrency(bill.amount)}</strong>
                <button class="check-btn ${bill.paid ? 'paid' : ''}" data-toggle-bill="${bill.id}">${bill.paid ? 'Paid' : 'Mark paid'}</button>
              </div>
            </div>
          `).join('')}
        </div>
        <div style="border-top:1px solid var(--line);margin-top:10px;padding-top:10px;display:flex;flex-direction:column;gap:9px">
          ${topGoals.map((goal) => {
            const pct = Math.min(100, (goal.saved / goal.target) * 100);
            return `
              <div>
                <div class="watch-top">
                  <span class="watch-name">${escapeHtml(goal.name)}</span>
                  <span class="watch-nums">${formatCurrency(goal.saved)} / ${formatCurrency(goal.target)} (${pct.toFixed(0)}%)</span>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      </article>
    </section>
  `;

  root.querySelectorAll('[data-toggle-bill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.toggleBillPaid(btn.dataset.toggleBill);
      actions.toast('Bill status updated');
    });
  });
}
