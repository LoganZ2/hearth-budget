// Zero-Based Envelope Planner with inline budget editing, Move Money transfers, and 50/30/20 breakdown.
import { renderAllocationBar } from './report-charts.js';
import {
  computeMonthlySummary,
  escapeHtml,
  formatCurrency,
  formatExactCurrency,
} from './store.js';

export function computeAllocationMix(envelopes) {
  const totals = { needs: 0, wants: 0, savings: 0 };
  for (const env of envelopes) {
    totals[env.rule] = (totals[env.rule] || 0) + env.budgeted;
  }
  const sum = totals.needs + totals.wants + totals.savings || 1;
  return {
    ...totals,
    total: sum,
    needsPct: (totals.needs / sum) * 100,
    wantsPct: (totals.wants / sum) * 100,
    savingsPct: (totals.savings / sum) * 100,
  };
}

const GROUPS = [
  { id: 'fixed', label: 'Fixed Bills' },
  { id: 'everyday', label: 'Everyday Living' },
  { id: 'sinking', label: 'Sinking Funds & Savings' },
];

export function renderEnvelopes(root, store, actions) {
  const state = store.getState();
  const summary = computeMonthlySummary(state, store.getMonth());
  const mix = computeAllocationMix(summary.envelopes);

  const overEnv = summary.envelopes.find((e) => e.available < 0);
  const donorEnv = summary.envelopes.find((e) => e.group !== 'sinking' && e.available > 20) || summary.envelopes[0];
  const defaultMove = overEnv ? Math.abs(Math.round(overEnv.available)) : 50;

  const rtaClass = summary.readyToAssign === 0
    ? 'pill-green'
    : summary.readyToAssign > 0 ? 'pill-ochre' : 'pill-red';
  const rtaLabel = summary.readyToAssign === 0
    ? 'Every dollar assigned'
    : summary.readyToAssign > 0 ? 'Unassigned cash available' : 'Over-assigned vs income';

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Zero-Based Envelopes</h1>
        <p class="page-sub">Assign every dollar of ${formatCurrency(summary.income)} monthly net income across fixed bills, living expenses, and sinking funds.</p>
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
        <div class="kpi-meta"><span>of ${formatCurrency(summary.operatingBudget)} operating cap</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Sinking Funded</div>
        <div class="kpi-value" style="color:var(--green)">${formatCurrency(mix.savings)}</div>
        <div class="kpi-meta"><span>${mix.savingsPct.toFixed(1)}% of monthly income</span></div>
      </article>
    </section>

    <form id="move-money-form" class="tool-strip" aria-label="Move money between envelopes">
      <strong style="font-size:12.5px;color:var(--ink)">Move Money:</strong>
      <input class="field num" name="amount" type="number" min="1" step="1" value="${defaultMove}" style="width:68px" aria-label="Transfer amount">
      <span style="font-size:12.5px;color:var(--ink-2)">from</span>
      <select class="field" name="fromId" aria-label="Source envelope">
        ${summary.envelopes.map((e) =>
          `<option value="${e.id}" ${donorEnv && donorEnv.id === e.id ? 'selected' : ''}>${escapeHtml(e.name)} (${formatCurrency(e.available)})</option>`
        ).join('')}
      </select>
      <span style="font-size:12.5px;color:var(--ink-2)">to</span>
      <select class="field" name="toId" aria-label="Destination envelope">
        ${summary.envelopes.map((e) =>
          `<option value="${e.id}" ${overEnv && overEnv.id === e.id ? 'selected' : ''}>${escapeHtml(e.name)} (${formatCurrency(e.available)})</option>`
        ).join('')}
      </select>
      <button type="submit" class="btn btn-primary btn-sm">Transfer</button>
      ${overEnv ? `<span class="pill pill-red" style="margin-left:auto">Cover ${formatCurrency(Math.abs(overEnv.available))}</span>` : ''}
    </form>

    <form id="new-env-form" class="tool-strip" hidden>
      <strong style="font-size:12.5px">New Envelope:</strong>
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
      <input class="field num" name="budgeted" type="number" min="0" step="10" placeholder="150" style="width:92px" required>
      <button type="submit" class="btn btn-primary btn-sm">Create</button>
    </form>

    <article class="card" style="margin-bottom:14px">
      <div class="card-head" style="margin-bottom:4px">
        <h2 class="card-title">50 / 30 / 20 Guideline Mix</h2>
        <span style="font-size:12px;color:var(--ink-2)">Target: 50% Needs · 30% Wants · 20% Savings</span>
      </div>
      ${renderAllocationBar(mix)}
    </article>

    <article class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap">
        <table class="ledger-tbl">
          <thead>
            <tr>
              <th style="padding-left:16px">Envelope</th>
              <th class="hide-sm" style="width:200px">Progress</th>
              <th class="num">Budgeted</th>
              <th class="num">Spent / Funded</th>
              <th class="num" style="padding-right:16px">Available</th>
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
                  <td style="padding-left:16px">${grp.label} (${items.length})</td>
                  <td class="hide-sm"></td>
                  <td class="num">${formatCurrency(grpBudget)}</td>
                  <td class="num">${formatCurrency(grpSpent)}</td>
                  <td class="num" style="padding-right:16px">${formatCurrency(grpAvail)}</td>
                </tr>
                ${items.map((env) => {
                  const isSinking = env.group === 'sinking';
                  const isFixedSettled = env.group === 'fixed' && env.available === 0;
                  const over = !isSinking && env.available < 0;
                  const warn = env.group === 'everyday' && !over && env.pct >= 88;
                  const barCls = over ? 'over' : warn ? 'warn' : isSinking ? 'accent' : '';
                  const pillCls = over ? 'pill-red' : warn ? 'pill-ochre' : 'pill-green';
                  const availLabel = isSinking
                    ? `Funded ${formatCurrency(env.budgeted)}`
                    : isFixedSettled ? 'Settled $0' : formatCurrency(env.available);
                  return `
                    <tr>
                      <td style="padding-left:16px">
                        <div class="tx-merchant">${escapeHtml(env.name)}</div>
                      </td>
                      <td class="hide-sm">
                        <div class="bar-track"><div class="bar-fill ${barCls}" style="width:${Math.min(100, env.pct).toFixed(1)}%"></div></div>
                      </td>
                      <td class="num">
                        <input class="inline-money" type="number" min="0" step="10" value="${env.budgeted}" data-budget-id="${env.id}" aria-label="Budget for ${escapeHtml(env.name)}">
                      </td>
                      <td class="num">${formatCurrency(env.spent)}</td>
                      <td class="num" style="padding-right:16px"><span class="pill ${pillCls}">${availLabel}</span></td>
                    </tr>
                  `;
                }).join('')}
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </article>
  `;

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
