// Six-month cash flow reports, category breakdown with MoM deltas, and interactive Mortgage Payoff Simulator.
import { simulateDebtPayoff } from './finance-math.js';
import { renderCashFlowChart, renderPayoffCurve } from './report-charts.js';
import {
  computeAccountBalances,
  computeMonthlySummary,
  escapeHtml,
  formatCurrency,
} from './store.js';

export function renderReports(root, store, actions) {
  const state = store.getState();
  const summary = computeMonthlySummary(state, store.getMonth());
  const accounts = computeAccountBalances(state);
  const liquidCash = accounts.filter((a) => a.balance > 0).reduce((s, a) => s + a.balance, 0);

  const history = state.monthlyHistory.map((h) => (
    h.month === '2026-11'
      ? { ...h, income: summary.income, spent: summary.spent }
      : h
  ));

  const sixMoSaved = history.reduce((s, h) => s + (h.income - h.spent), 0);
  const sixMoIncome = history.reduce((s, h) => s + h.income, 0);
  const avgRate = sixMoIncome > 0 ? (sixMoSaved / sixMoIncome) * 100 : 0;
  const fixedSpend = summary.envelopes
    .filter((e) => e.group === 'fixed')
    .reduce((s, e) => s + e.spent, 0);
  const fixedRatio = summary.income > 0 ? (fixedSpend / summary.income) * 100 : 0;
  const runwayMonths = summary.spent > 0 ? liquidCash / summary.spent : 0;

  const rankedCats = summary.envelopes
    .filter((e) => e.group !== 'sinking')
    .slice()
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 6);

  const m = state.mortgage;
  const sim = simulateDebtPayoff(m.balance, m.apr, m.basePayment, m.extraMonthly);
  const yrsSaved = Math.floor(sim.monthsSaved / 12);
  const mosSaved = sim.monthsSaved % 12;
  const payoffDate = new Date(2026, 10 + sim.accelerated.months, 1)
    .toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Reports &amp; Debt Payoff</h1>
        <p class="page-sub">Six-month household cash flow, category deltas vs. October, and interactive mortgage acceleration.</p>
      </div>
      <div class="head-actions">
        ${actions.monthTabsHtml()}
      </div>
    </div>

    <section class="kpi-grid">
      <article class="kpi-card">
        <div class="kpi-label">6-Mo Avg Savings Rate</div>
        <div class="kpi-value" style="color:var(--green)">${avgRate.toFixed(1)}%</div>
        <div class="kpi-meta"><span>Above 20% household goal</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">6-Mo Cumulative Saved</div>
        <div class="kpi-value">${formatCurrency(sixMoSaved)}</div>
        <div class="kpi-meta"><span>Jun–Nov 2026 net surplus</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Fixed-Cost Ratio</div>
        <div class="kpi-value">${fixedRatio.toFixed(1)}%</div>
        <div class="kpi-meta"><span class="pill pill-green">Healthy &lt; 50%</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Liquid Cash Runway</div>
        <div class="kpi-value">${runwayMonths.toFixed(1)}<span style="font-size:14px;font-weight:500;color:var(--ink-2)"> mos</span></div>
        <div class="kpi-meta"><span>${formatCurrency(liquidCash)} liquid cash</span></div>
      </article>
    </section>

    <section class="grid-main">
      <article class="card">
        <div class="card-head">
          <h2 class="card-title">6-Month Income vs. Spending</h2>
          <div class="chart-legend">
            <span><i class="leg-dot" style="background:#D5D0C3"></i>Income</span>
            <span><i class="leg-dot" style="background:#C44724"></i>Spent</span>
            <span><i class="leg-dot" style="background:#1D6B4C"></i>Savings %</span>
          </div>
        </div>
        <div class="chart-box">
          ${renderCashFlowChart(history)}
        </div>
      </article>

      <article class="card">
        <div class="card-head">
          <h2 class="card-title">Top Spending Categories</h2>
          <span style="font-size:11.5px;color:var(--ink-2)">vs. Oct actuals</span>
        </div>
        <div class="watch-list" style="gap:8px">
          ${rankedCats.map((cat) => {
            const share = summary.spent > 0 ? (cat.spent / summary.spent) * 100 : 0;
            const delta = cat.spent - cat.octSpent;
            const deltaCls = delta <= 0 ? 'pill-green' : 'pill-ochre';
            const deltaText = delta === 0 ? 'Flat' : `${delta > 0 ? '+' : ''}${formatCurrency(delta)}`;
            return `
              <div>
                <div class="watch-top">
                  <span class="watch-name">${escapeHtml(cat.name)}</span>
                  <span class="watch-nums"><strong>${formatCurrency(cat.spent)}</strong> (${share.toFixed(0)}%) &nbsp;<span class="pill ${deltaCls}">${deltaText}</span></span>
                </div>
                <div class="bar-track"><div class="bar-fill accent" style="width:${Math.min(100, share * 2.2).toFixed(1)}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      </article>
    </section>

    <article class="card" style="margin-bottom:0">
      <div class="card-head">
        <div>
          <h2 class="card-title">Mortgage Extra-Payment Payoff Simulator</h2>
          <p class="page-sub" style="margin-top:1px">Primary Residence · ${formatCurrency(m.balance)} balance at ${m.apr}% APR · ${formatCurrency(m.basePayment)}/mo base P&amp;I</p>
        </div>
        <div class="chart-legend">
          <span><i class="leg-line"></i>Standard (${Math.round(sim.standard.months / 12)} yrs)</span>
          <span><i class="leg-dot" style="background:#1D6B4C"></i>With +${formatCurrency(m.extraMonthly)}/mo</span>
        </div>
      </div>

      <div class="grid-main" style="margin-bottom:0;align-items:center">
        <div>
          <div class="range-row">
            <label for="extra-slider" style="font-weight:600;font-size:12.5px">Extra Monthly Principal:</label>
            <input id="extra-slider" type="range" min="0" max="1500" step="50" value="${m.extraMonthly}">
            <strong class="num" style="font-size:15px;color:var(--accent);min-width:72px">+${formatCurrency(m.extraMonthly)}/mo</strong>
          </div>
          <div class="kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:0">
            <div class="kpi-card" style="background:var(--parchment)">
              <div class="kpi-label">Interest Saved</div>
              <div class="kpi-value" style="font-size:19px;color:var(--green)">${formatCurrency(sim.interestSaved)}</div>
            </div>
            <div class="kpi-card" style="background:var(--parchment)">
              <div class="kpi-label">Time Shaved</div>
              <div class="kpi-value" style="font-size:19px">${yrsSaved}y ${mosSaved}m</div>
            </div>
            <div class="kpi-card" style="background:var(--parchment)">
              <div class="kpi-label">Debt-Free Date</div>
              <div class="kpi-value" style="font-size:19px">${payoffDate}</div>
            </div>
          </div>
        </div>
        <div class="chart-box">
          ${renderPayoffCurve(sim.standard.series, sim.accelerated.series)}
        </div>
      </div>
    </article>
  `;

  root.querySelector('#extra-slider').addEventListener('input', (ev) => {
    store.updateMortgageExtra(ev.target.value);
  });
}
