// Six-month cash flow reports, category breakdown with MoM deltas, and Partner Fair-Share Split calculator.
import { renderCashFlowChart } from './report-charts.js';
import {
  computeAccountBalances,
  computeMonthlySummary,
  escapeHtml,
  formatCurrency,
} from './store.js';

export function computePartnerSplit({ aIncome, bIncome, mode, sharedTotal }) {
  const totalInc = Math.max(1, aIncome + bIncome);
  const aShare = mode === 'equal' ? 0.5 : aIncome / totalInc;
  const bShare = 1 - aShare;
  const aJoint = Math.round(sharedTotal * aShare);
  const bJoint = Math.round(sharedTotal - aJoint);
  return {
    totalInc,
    aSharePct: aShare * 100,
    bSharePct: bShare * 100,
    aJoint,
    bJoint,
    aPersonal: aIncome - aJoint,
    bPersonal: bIncome - bJoint,
  };
}

export function renderReports(root, store, actions) {
  const state = store.getState();
  const summary = computeMonthlySummary(state, store.getMonth());
  const accounts = computeAccountBalances(state);
  const liquidCash = accounts.filter((a) => a.balance > 0).reduce((s, a) => s + a.balance, 0);

  // Sync latest November live values into 6-month history series.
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

  const p = state.partners;
  const sharedPool = p.pool === 'full' ? summary.totalBudgeted : summary.operatingBudget;
  const split = computePartnerSplit({
    aIncome: p.aIncome,
    bIncome: p.bIncome,
    mode: p.mode,
    sharedTotal: sharedPool,
  });

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Reports &amp; Partner Split</h1>
        <p class="page-sub">Six-month household cash flow, category trends vs. October, and fair-share contribution math.</p>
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
        <div class="kpi-value">${runwayMonths.toFixed(1)}<span style="font-size:15px;font-weight:500;color:var(--ink-2)"> mos</span></div>
        <div class="kpi-meta"><span>${formatCurrency(liquidCash)} in cash accounts</span></div>
      </article>
    </section>

    <section class="grid-main">
      <article class="card">
        <div class="card-head">
          <h2 class="card-title">6-Month Income vs. Spending</h2>
          <div class="chart-legend">
            <span><i class="leg-dot" style="background:#D5D0C3"></i>Income</span>
            <span><i class="leg-dot" style="background:#C84B28"></i>Spent</span>
            <span><i class="leg-dot" style="background:#1F6F50"></i>Savings %</span>
          </div>
        </div>
        <div class="chart-box">
          ${renderCashFlowChart(history)}
        </div>
      </article>

      <article class="card">
        <div class="card-head">
          <h2 class="card-title">Top Spending Categories</h2>
          <span style="font-size:12px;color:var(--ink-2)">vs. Oct actuals</span>
        </div>
        <div class="watch-list" style="gap:9px">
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
          <h2 class="card-title">Partner Fair-Share Split Calculator</h2>
          <p class="page-sub" style="margin-top:2px">Split shared household costs fairly by net income ratio or 50/50.</p>
        </div>
        <div class="head-actions">
          <div class="month-tabs" role="group" aria-label="Split method">
            <button type="button" class="month-btn ${p.mode === 'proportional' ? 'active' : ''}" data-split-mode="proportional">Proportional</button>
            <button type="button" class="month-btn ${p.mode === 'equal' ? 'active' : ''}" data-split-mode="equal">50 / 50 Equal</button>
          </div>
          <select id="split-pool" class="field" aria-label="Shared expense pool">
            <option value="operating" ${p.pool === 'operating' ? 'selected' : ''}>Operating Bills (${formatCurrency(summary.operatingBudget)})</option>
            <option value="full" ${p.pool === 'full' ? 'selected' : ''}>Full Budget + Savings (${formatCurrency(summary.totalBudgeted)})</option>
          </select>
        </div>
      </div>

      <div class="split-bar">
        <div style="width:${split.aSharePct.toFixed(1)}%;background:#C84B28"></div>
        <div style="width:${split.bSharePct.toFixed(1)}%;background:#1F6F50"></div>
      </div>

      <div class="grid-2" style="margin-bottom:0">
        <div class="goal-card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="font-size:14.5px">${escapeHtml(p.aName)}</strong>
            <span class="pill pill-neutral">${split.aSharePct.toFixed(1)}% share</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px">
            <label for="partner-a-inc" style="color:var(--ink-2)">Monthly Net Income</label>
            <input id="partner-a-inc" class="inline-money" type="number" step="50" min="0" value="${p.aIncome}">
          </div>
          <div style="display:flex;justify-content:space-between;font-size:13px;padding-top:6px;border-top:1px solid var(--line)">
            <span>Joint Contribution (<strong>${formatCurrency(Math.round(split.aJoint / 2))}</strong>/paycheck)</span>
            <strong class="num" style="color:var(--accent)">${formatCurrency(split.aJoint)}/mo</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--ink-2)">
            <span>Personal Retained Allowance</span>
            <strong class="num" style="color:${split.aPersonal >= 0 ? 'var(--green)' : 'var(--red)'}">${formatCurrency(split.aPersonal)}/mo</strong>
          </div>
        </div>

        <div class="goal-card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="font-size:14.5px">${escapeHtml(p.bName)}</strong>
            <span class="pill pill-neutral">${split.bSharePct.toFixed(1)}% share</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px">
            <label for="partner-b-inc" style="color:var(--ink-2)">Monthly Net Income</label>
            <input id="partner-b-inc" class="inline-money" type="number" step="50" min="0" value="${p.bIncome}">
          </div>
          <div style="display:flex;justify-content:space-between;font-size:13px;padding-top:6px;border-top:1px solid var(--line)">
            <span>Joint Contribution (<strong>${formatCurrency(Math.round(split.bJoint / 2))}</strong>/paycheck)</span>
            <strong class="num" style="color:var(--green)">${formatCurrency(split.bJoint)}/mo</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--ink-2)">
            <span>Personal Retained Allowance</span>
            <strong class="num" style="color:${split.bPersonal >= 0 ? 'var(--green)' : 'var(--red)'}">${formatCurrency(split.bPersonal)}/mo</strong>
          </div>
        </div>
      </div>
    </article>
  `;

  root.querySelectorAll('[data-split-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updatePartnerSettings({ mode: btn.dataset.splitMode });
    });
  });

  root.querySelector('#split-pool').addEventListener('change', (ev) => {
    store.updatePartnerSettings({ pool: ev.target.value });
  });

  root.querySelector('#partner-a-inc').addEventListener('change', (ev) => {
    store.updatePartnerSettings({ aIncome: Math.max(0, Number(ev.target.value) || 0) });
  });

  root.querySelector('#partner-b-inc').addEventListener('change', (ev) => {
    store.updatePartnerSettings({ bIncome: Math.max(0, Number(ev.target.value) || 0) });
  });
}
