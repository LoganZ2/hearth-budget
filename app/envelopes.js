// Zero-Based Envelope Planner with live Paycheck & Shock What-If Simulator, Move Money, and 50/30/20 mix.
import { computeAllocationMix, computeWhatIfImpact } from './finance-math.js';
import { renderAllocationBar } from './report-charts.js';
import {
  computeAccountBalances,
  computeMonthlySummary,
  escapeHtml,
  formatCurrency,
  formatExactCurrency,
} from './store.js';

const GROUPS = [
  { id: 'fixed', label: 'Fixed Bills' },
  { id: 'everyday', label: 'Everyday Living' },
  { id: 'sinking', label: 'Sinking Funds & Savings' },
];

const SCENARIOS = [
  { id: 'base', label: 'Baseline', delta: 0 },
  { id: 'repair', label: '+$350 Repair', delta: -350 },
  { id: 'bonus', label: '+$1,200 Bonus', delta: 1200 },
  { id: 'dining', label: 'Cut Dining 20%', delta: 92 },
];

let activeScenario = { id: 'base', label: 'Baseline', delta: 0 };

export function renderEnvelopes(root, store, actions) {
  const state = store.getState();
  const summary = computeMonthlySummary(state, store.getMonth());
  const mix = computeAllocationMix(summary.envelopes);
  const accounts = computeAccountBalances(state);
  const liquidCash = accounts.filter((a) => a.balance > 0).reduce((s, a) => s + a.balance, 0);

  const impact = computeWhatIfImpact({
    summary,
    liquidCash,
    mortgage: state.mortgage,
    deltaCash: activeScenario.delta,
    label: activeScenario.label,
  });

  const overEnv = summary.envelopes.find((e) => e.available < 0);
  const donorEnv = summary.envelopes.find((e) => e.group !== 'sinking' && e.available > 20) || summary.envelopes[0];
  const defaultMove = overEnv ? Math.abs(Math.round(overEnv.available)) : 50;
  const monthProgressPct = (summary.monthMeta.elapsed / summary.monthMeta.days) * 100;

  const rtaClass = summary.readyToAssign === 0
    ? 'pill-green'
    : summary.readyToAssign > 0 ? 'pill-ochre' : 'pill-red';
  const rtaLabel = summary.readyToAssign === 0
    ? 'Every dollar assigned'
    : summary.readyToAssign > 0 ? 'Unassigned cash available' : 'Over-assigned vs income';

  const payoffText = impact.extraMonthsSaved > 0
    ? `${Math.floor(impact.extraMonthsSaved / 12)}y ${impact.extraMonthsSaved % 12}m faster`
    : impact.absorbedBySinking ? 'Use Repairs Sinking' : 'On schedule';

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Zero-Based Envelopes &amp; What-If</h1>
        <p class="page-sub">Assign every dollar of ${formatCurrency(summary.income)} net income and stress-test real shocks against savings runway and debt payoff.</p>
      </div>
      <div class="head-actions">
        ${actions.monthTabsHtml()}
        ${summary.readyToAssign !== 0 ? '<button type="button" class="btn" id="auto-balance-btn">Auto-Balance to $0</button>' : ''}
        <button type="button" class="btn btn-primary" id="toggle-new-env">+ Add Envelope</button>
      </div>
    </div>

    <section class="kpi-grid">
      <article class="kpi-card">
        <div class="kpi-label">Ready to Assign</div>
        <div class="kpi-value" style="color:${summary.readyToAssign === 0 ? 'var(--green)' : summary.readyToAssign < 0 ? 'var(--red)' : 'var(--ochre)'}">${formatExactCurrency(summary.readyToAssign)}</div>
        <div class="kpi-meta"><span class="pill ${rtaClass}">${rtaLabel}</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Total Assigned</div>
        <div class="kpi-value">${formatCurrency(summary.totalBudgeted)}</div>
        <div class="kpi-meta"><span>${summary.envelopes.length} active envelopes</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Operating Spent</div>
        <div class="kpi-value">${formatCurrency(summary.spent)}</div>
        <div class="kpi-meta"><span>of ${formatCurrency(summary.operatingBudget)} cap</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Sinking &amp; Savings</div>
        <div class="kpi-value" style="color:var(--green)">${formatCurrency(mix.savings)}</div>
        <div class="kpi-meta"><span>${mix.savingsPct.toFixed(1)}% of income</span></div>
      </article>
    </section>

    <section class="sim-panel" aria-label="Paycheck and shock what-if simulator">
      <div class="sim-top">
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
          <strong style="font-family:var(--serif);font-size:14px">What-If Simulator:</strong>
          <div class="sim-presets">
            ${SCENARIOS.map((s) =>
              `<button type="button" class="chip-btn ${activeScenario.id === s.id ? 'active' : ''}" data-scen="${s.id}">${escapeHtml(s.label)}</button>`
            ).join('')}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:7px;font-size:12px">
          <label for="sim-slider" style="color:var(--ink-2);font-weight:600">Delta:</label>
          <input id="sim-slider" type="range" min="-800" max="1500" step="50" value="${activeScenario.delta}" style="width:94px;accent-color:var(--accent)">
          <strong class="num" style="min-width:48px;color:${activeScenario.delta < 0 ? 'var(--red)' : activeScenario.delta > 0 ? 'var(--green)' : 'var(--ink)'}">${formatCurrency(activeScenario.delta, true)}</strong>
        </div>
      </div>
      <div class="sim-stats">
        <div class="sim-stat">
          <div class="sim-stat-k">Projected Savings Rate</div>
          <div class="sim-stat-v" style="color:${impact.projRate >= 20 ? 'var(--green)' : 'var(--ochre)'}">${impact.projRate.toFixed(1)}% <span style="font-family:var(--sans);font-size:11px;color:var(--ink-2)">(${impact.rateDelta >= 0 ? '+' : ''}${impact.rateDelta.toFixed(1)} pts)</span></div>
        </div>
        <div class="sim-stat">
          <div class="sim-stat-k">Safe to Spend / Day</div>
          <div class="sim-stat-v">${formatCurrency(impact.projSafePerDay)}<span style="font-family:var(--sans);font-size:11px;color:var(--ink-2)"> / day</span></div>
        </div>
        <div class="sim-stat">
          <div class="sim-stat-k">Liquid Cash Runway</div>
          <div class="sim-stat-v">${impact.runwayMonths.toFixed(1)} <span style="font-family:var(--sans);font-size:11px;color:var(--ink-2)">months</span></div>
        </div>
        <div class="sim-stat">
          <div class="sim-stat-k">Debt / Buffer Impact</div>
          <div class="sim-stat-v" style="font-size:15px;color:${impact.absorbedBySinking ? 'var(--ochre)' : 'var(--green)'}">${payoffText}</div>
        </div>
      </div>
    </section>

    <form id="move-money-form" class="tool-strip" aria-label="Move money between envelopes">
      <strong style="font-size:12px;color:var(--ink)">Move Money:</strong>
      <input class="field num" name="amount" type="number" min="1" step="1" value="${defaultMove}" style="width:66px" aria-label="Transfer amount">
      <span style="font-size:12px;color:var(--ink-2)">from</span>
      <select class="field" name="fromId" aria-label="Source envelope">
        ${summary.envelopes.map((e) =>
          `<option value="${e.id}" ${donorEnv && donorEnv.id === e.id ? 'selected' : ''}>${escapeHtml(e.name)} (${formatCurrency(e.available)})</option>`
        ).join('')}
      </select>
      <span style="font-size:12px;color:var(--ink-2)">to</span>
      <select class="field" name="toId" aria-label="Destination envelope">
        ${summary.envelopes.map((e) =>
          `<option value="${e.id}" ${overEnv && overEnv.id === e.id ? 'selected' : ''}>${escapeHtml(e.name)} (${formatCurrency(e.available)})</option>`
        ).join('')}
      </select>
      <button type="submit" class="btn btn-primary btn-sm">Transfer</button>
      ${overEnv ? `<span class="pill pill-red" style="margin-left:auto">Cover ${formatCurrency(Math.abs(overEnv.available))}</span>` : ''}
    </form>

    <form id="new-env-form" class="tool-strip" hidden>
      <strong style="font-size:12px">New Envelope:</strong>
      <input class="field" name="name" type="text" placeholder="e.g., Holiday Gifts" required>
      <select class="field" name="group">
        <option value="everyday">Everyday Living</option>
        <option value="fixed">Fixed Bills</option>
        <option value="sinking">Sinking Funds</option>
      </select>
      <select class="field" name="rule">
        <option value="wants">Wants</option>
        <option value="needs">Needs</option>
        <option value="savings">Savings</option>
      </select>
      <input class="field num" name="budgeted" type="number" min="0" step="10" placeholder="150" style="width:88px" required>
      <button type="submit" class="btn btn-primary btn-sm">Create</button>
    </form>

    <article class="card" style="padding:0;overflow:hidden;margin-bottom:12px">
      <div class="table-wrap">
        <table class="ledger-tbl">
          <thead>
            <tr>
              <th style="padding-left:14px">Envelope</th>
              <th class="hide-sm" style="width:190px">Progress</th>
              <th class="num">Budgeted</th>
              <th class="num">Spent / Funded</th>
              <th class="num" style="padding-right:14px">Available</th>
            </tr>
          </thead>
          <tbody>
            ${GROUPS.map((grp) => {
              const items = summary.envelopes.filter((e) => e.group === grp.id);
              const grpBudget = items.reduce((s, e) => s + e.budgeted, 0);
              const grpSpent = items.reduce((s, e) => s + e.spent, 0);
              const grpAvail = items.reduce((s, e) => s + e.available, 0);
              return `
                <tr class="group-row">
                  <td style="padding-left:14px">${grp.label} (${items.length})</td>
                  <td class="hide-sm"></td>
                  <td class="num">${formatCurrency(grpBudget)}</td>
                  <td class="num">${formatCurrency(grpSpent)}</td>
                  <td class="num" style="padding-right:14px">${formatCurrency(grpAvail)}</td>
                </tr>
                ${items.map((env) => {
                  const isSinking = env.group === 'sinking';
                  const isFixedSettled = env.group === 'fixed' && env.available === 0;
                  const over = !isSinking && env.available < 0;
                  const warn = env.group === 'everyday' && !over && (env.pct >= 93 || env.pct - monthProgressPct > 5);
                  const barCls = over ? 'over' : warn ? 'warn' : isSinking ? 'accent' : env.group === 'everyday' ? 'slate' : '';
                  const pillCls = over ? 'pill-red' : warn ? 'pill-ochre' : 'pill-green';
                  const availLabel = isSinking
                    ? `Funded ${formatCurrency(env.budgeted)}`
                    : isFixedSettled ? 'Settled $0' : formatCurrency(env.available);
                  return `
                    <tr>
                      <td style="padding-left:14px"><div class="tx-merchant">${escapeHtml(env.name)}</div></td>
                      <td class="hide-sm"><div class="bar-track"><div class="bar-fill ${barCls}" style="width:${Math.min(100, env.pct).toFixed(1)}%"></div></div></td>
                      <td class="num">
                        <input class="inline-money" type="number" min="0" step="10" value="${env.budgeted}" data-budget-id="${env.id}" aria-label="Budget for ${escapeHtml(env.name)}">
                      </td>
                      <td class="num">${formatCurrency(env.spent)}</td>
                      <td class="num" style="padding-right:14px"><span class="pill ${pillCls}">${availLabel}</span></td>
                    </tr>
                  `;
                }).join('')}
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </article>

    <article class="card" style="margin-bottom:0">
      <div class="card-head" style="margin-bottom:4px">
        <h2 class="card-title">50 / 30 / 20 Guideline Mix</h2>
        <span style="font-size:12px;color:var(--ink-2)">Target: 50% Needs · 30% Wants · 20% Savings</span>
      </div>
      ${renderAllocationBar(mix)}
    </article>
  `;

  root.querySelectorAll('[data-scen]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = SCENARIOS.find((s) => s.id === btn.dataset.scen);
      if (found) {
        activeScenario = { ...found };
        renderEnvelopes(root, store, actions);
      }
    });
  });

  root.querySelector('#sim-slider').addEventListener('input', (ev) => {
    const val = Number(ev.target.value) || 0;
    activeScenario = { id: 'custom', label: 'Custom', delta: val };
    renderEnvelopes(root, store, actions);
  });

  root.querySelectorAll('[data-budget-id]').forEach((input) => {
    input.addEventListener('change', () => {
      store.updateEnvelopeBudget(input.dataset.budgetId, input.value);
      actions.toast('Envelope budget updated');
    });
  });

  const moveForm = root.querySelector('#move-money-form');
  moveForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(moveForm);
    const ok = store.moveEnvelopeMoney(fd.get('fromId'), fd.get('toId'), fd.get('amount'));
    actions.toast(ok ? `Moved ${formatCurrency(Number(fd.get('amount')))} between envelopes` : 'Choose two distinct envelopes');
  });

  const toggleNewBtn = root.querySelector('#toggle-new-env');
  const newForm = root.querySelector('#new-env-form');
  toggleNewBtn.addEventListener('click', () => {
    newForm.hidden = !newForm.hidden;
    if (!newForm.hidden) newForm.querySelector('input[name="name"]').focus();
  });
  newForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(newForm).entries());
    store.addEnvelope(data);
    actions.toast(`Envelope "${data.name}" created`);
  });

  const autoBtn = root.querySelector('#auto-balance-btn');
  if (autoBtn) {
    autoBtn.addEventListener('click', () => {
      const targetEnv = state.envelopes.find((e) => e.id === 'emergency') || state.envelopes[state.envelopes.length - 1];
      store.updateEnvelopeBudget(targetEnv.id, Math.max(0, targetEnv.budgeted + summary.readyToAssign));
      actions.toast(`Balanced Ready to Assign via ${targetEnv.name}`);
    });
  }
}
