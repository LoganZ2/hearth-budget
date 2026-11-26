// Searchable, filterable household transactions ledger with inline edit/delete and CSV export.
import { escapeHtml, formatCurrency, formatExactCurrency } from './store.js';

const filters = { query: '', categoryId: 'all', accountId: 'all', type: 'all', sort: 'date-desc' };

export function exportTransactionsCsv(rows, envMap, acctMap) {
  const header = ['Date', 'Merchant', 'Envelope', 'Account', 'Type', 'Amount', 'Note'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [header.join(',')];
  for (const tx of rows) {
    const env = tx.type === 'income' ? 'Household Income' : (envMap.get(tx.categoryId)?.name || tx.categoryId);
    const acct = acctMap.get(tx.accountId)?.name || tx.accountId;
    const signed = tx.type === 'income' ? tx.amount.toFixed(2) : (-tx.amount).toFixed(2);
    lines.push([tx.date, tx.merchant, env, acct, tx.type, signed, tx.note || ''].map(esc).join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'hearth-household-ledger.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function renderLedger(root, store, actions) {
  const state = store.getState();
  const envMap = new Map(state.envelopes.map((e) => [e.id, e]));
  const acctMap = new Map(state.accounts.map((a) => [a.id, a]));

  const q = filters.query.trim().toLowerCase();
  const filtered = state.transactions
    .filter((tx) => {
      if (filters.type !== 'all' && tx.type !== filters.type) return false;
      if (filters.categoryId !== 'all' && tx.categoryId !== filters.categoryId) return false;
      if (filters.accountId !== 'all' && tx.accountId !== filters.accountId) return false;
      if (q) {
        const envName = envMap.get(tx.categoryId)?.name || '';
        const hay = `${tx.merchant} ${tx.note || ''} ${envName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (filters.sort === 'amount-desc') return b.amount - a.amount;
      if (filters.sort === 'date-asc') return a.date > b.date ? 1 : -1;
      return a.date < b.date ? 1 : -1;
    });

  let inflow = 0;
  let outflow = 0;
  for (const tx of filtered) {
    if (tx.type === 'income') inflow += tx.amount;
    else outflow += tx.amount;
  }

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Transactions Ledger</h1>
        <p class="page-sub">Search, audit, edit, or export household cash activity across all on-budget accounts.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn" id="export-csv-btn">Export CSV</button>
        <button type="button" class="btn btn-primary" data-action="open-tx">+ Log Transaction</button>
      </div>
    </div>

    <div class="tool-strip">
      <input id="ledger-q" class="field" type="search" placeholder="Search merchant or note..." value="${escapeHtml(filters.query)}" style="flex:1;min-width:170px">
      <select id="ledger-cat" class="field" aria-label="Filter by envelope">
        <option value="all">All Envelopes</option>
        <option value="income" ${filters.categoryId === 'income' ? 'selected' : ''}>Household Income</option>
        ${state.envelopes.filter((e) => e.group !== 'sinking').map((e) =>
          `<option value="${e.id}" ${filters.categoryId === e.id ? 'selected' : ''}>${escapeHtml(e.name)}</option>`
        ).join('')}
      </select>
      <select id="ledger-acct" class="field" aria-label="Filter by account">
        <option value="all">All Accounts</option>
        ${state.accounts.map((a) =>
          `<option value="${a.id}" ${filters.accountId === a.id ? 'selected' : ''}>${escapeHtml(a.name)}</option>`
        ).join('')}
      </select>
      <select id="ledger-type" class="field" aria-label="Filter by type">
        <option value="all" ${filters.type === 'all' ? 'selected' : ''}>All Types</option>
        <option value="expense" ${filters.type === 'expense' ? 'selected' : ''}>Expenses</option>
        <option value="income" ${filters.type === 'income' ? 'selected' : ''}>Income</option>
      </select>
      <select id="ledger-sort" class="field" aria-label="Sort transactions">
        <option value="date-desc" ${filters.sort === 'date-desc' ? 'selected' : ''}>Newest First</option>
        <option value="date-asc" ${filters.sort === 'date-asc' ? 'selected' : ''}>Oldest First</option>
        <option value="amount-desc" ${filters.sort === 'amount-desc' ? 'selected' : ''}>Largest First</option>
      </select>
    </div>

    <div class="kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">
      <article class="kpi-card">
        <div class="kpi-label">Matching Entries</div>
        <div class="kpi-value" style="font-size:22px">${filtered.length}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Filtered Outflow</div>
        <div class="kpi-value" style="font-size:22px">${formatExactCurrency(outflow)}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Filtered Net Cash</div>
        <div class="kpi-value" style="font-size:22px;color:${inflow - outflow >= 0 ? 'var(--green)' : 'var(--ink)'}">${formatCurrency(inflow - outflow, true)}</div>
      </article>
    </div>

    <article class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap">
        <table class="ledger-tbl">
          <thead>
            <tr>
              <th style="padding-left:14px">Date</th>
              <th>Merchant &amp; Note</th>
              <th>Envelope</th>
              <th class="hide-sm">Account</th>
              <th class="num">Amount</th>
              <th class="num" style="padding-right:14px">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length ? filtered.map((tx) => {
              const isIn = tx.type === 'income';
              const envLabel = isIn ? 'Paycheck' : (envMap.get(tx.categoryId)?.name || 'Other');
              const acctLabel = acctMap.get(tx.accountId)?.name || '';
              return `
                <tr>
                  <td class="num" style="text-align:left;padding-left:14px;color:var(--ink-2)">${tx.date}</td>
                  <td>
                    <div class="tx-merchant">${escapeHtml(tx.merchant)}</div>
                    ${tx.note ? `<div class="tx-sub">${escapeHtml(tx.note)}</div>` : ''}
                  </td>
                  <td><span class="pill ${isIn ? 'pill-green' : 'pill-neutral'}">${escapeHtml(envLabel)}</span></td>
                  <td class="hide-sm" style="color:var(--ink-2)">${escapeHtml(acctLabel)}</td>
                  <td class="num ${isIn ? 'amt-in' : 'amt-out'}">${isIn ? '+' : '-'}${formatExactCurrency(tx.amount)}</td>
                  <td class="num" style="padding-right:14px">
                    <button type="button" class="btn btn-ghost btn-sm" data-edit-tx="${tx.id}">Edit</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-del-tx="${tx.id}" style="color:var(--red)">Delete</button>
                  </td>
                </tr>
              `;
            }).join('') : `
              <tr><td colspan="6" style="text-align:center;padding:24px;color:var(--ink-2)">No transactions match the active filters.</td></tr>
            `}
          </tbody>
        </table>
      </div>
    </article>
  `;

  const reRender = () => renderLedger(root, store, actions);

  const qInput = root.querySelector('#ledger-q');
  qInput.addEventListener('input', () => {
    filters.query = qInput.value;
    reRender();
    const next = root.querySelector('#ledger-q');
    next.focus();
    next.setSelectionRange(next.value.length, next.value.length);
  });

  root.querySelector('#ledger-cat').addEventListener('change', (e) => { filters.categoryId = e.target.value; reRender(); });
  root.querySelector('#ledger-acct').addEventListener('change', (e) => { filters.accountId = e.target.value; reRender(); });
  root.querySelector('#ledger-type').addEventListener('change', (e) => { filters.type = e.target.value; reRender(); });
  root.querySelector('#ledger-sort').addEventListener('change', (e) => { filters.sort = e.target.value; reRender(); });

  root.querySelector('#export-csv-btn').addEventListener('click', () => {
    exportTransactionsCsv(filtered, envMap, acctMap);
    actions.toast(`Exported ${filtered.length} rows to CSV`);
  });

  root.querySelectorAll('[data-edit-tx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tx = state.transactions.find((t) => t.id === btn.dataset.editTx);
      if (tx) actions.openTransactionModal(tx);
    });
  });

  root.querySelectorAll('[data-del-tx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.deleteTransaction(btn.dataset.delTx);
      actions.toast('Transaction deleted');
    });
  });
}
