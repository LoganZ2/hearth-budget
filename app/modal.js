// Transaction create/edit modal dialog, loaded lazily via import() when invoked.
import { escapeHtml } from './store.js';

export function openTransactionModal(modalRootEl, store, showToast, editingTx = null) {
  const state = store.getState();
  const isEdit = Boolean(editingTx);
  const tx = editingTx || {
    type: 'expense',
    date: `${store.getMonth()}-26`,
    merchant: '',
    amount: '',
    categoryId: 'groceries',
    accountId: 'card',
    note: '',
  };

  const catOptions = state.envelopes
    .filter((e) => e.group !== 'sinking')
    .map((e) => `<option value="${e.id}" ${tx.categoryId === e.id ? 'selected' : ''}>${escapeHtml(e.name)}</option>`)
    .join('');

  const acctOptions = state.accounts
    .map((a) => `<option value="${a.id}" ${tx.accountId === a.id ? 'selected' : ''}>${escapeHtml(a.name)}</option>`)
    .join('');

  modalRootEl.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="tx-modal-title">
      <div class="modal-head">
        <h2 id="tx-modal-title" class="card-title">${isEdit ? 'Edit Transaction' : 'Log Household Transaction'}</h2>
        <button type="button" class="btn btn-ghost btn-sm" data-close-modal aria-label="Close">✕</button>
      </div>
      <form id="tx-form">
        <div class="form-grid">
          <div class="form-field">
            <label for="tx-type">Type</label>
            <select id="tx-type" class="field" name="type">
              <option value="expense" ${tx.type === 'expense' ? 'selected' : ''}>Expense</option>
              <option value="income" ${tx.type === 'income' ? 'selected' : ''}>Income</option>
            </select>
          </div>
          <div class="form-field">
            <label for="tx-date">Date</label>
            <input id="tx-date" class="field" name="date" type="date" value="${escapeHtml(tx.date)}" required>
          </div>
          <div class="form-field full">
            <label for="tx-merchant">Merchant / Source</label>
            <input id="tx-merchant" class="field" name="merchant" type="text" placeholder="e.g., New Seasons Market" value="${escapeHtml(tx.merchant)}" required>
          </div>
          <div class="form-field">
            <label for="tx-amount">Amount ($)</label>
            <input id="tx-amount" class="field num" name="amount" type="number" step="0.01" min="0.01" placeholder="64.50" value="${tx.amount}" required>
          </div>
          <div class="form-field">
            <label for="tx-cat">Envelope</label>
            <select id="tx-cat" class="field" name="categoryId">
              ${catOptions}
              <option value="income" ${tx.categoryId === 'income' ? 'selected' : ''}>Household Income</option>
            </select>
          </div>
          <div class="form-field">
            <label for="tx-acct">Account</label>
            <select id="tx-acct" class="field" name="accountId">${acctOptions}</select>
          </div>
          <div class="form-field">
            <label for="tx-paidby">Paid By</label>
            <select id="tx-paidby" class="field" name="paidBy">
              <option value="a" ${(tx.paidBy || 'a') === 'a' ? 'selected' : ''}>${escapeHtml(state.partners.aName)}</option>
              <option value="b" ${tx.paidBy === 'b' ? 'selected' : ''}>${escapeHtml(state.partners.bName)}</option>
            </select>
          </div>
          <div class="form-field full">
            <label for="tx-note">Note (optional)</label>
            <input id="tx-note" class="field" name="note" type="text" placeholder="Weekly produce and pantry" value="${escapeHtml(tx.note || '')}">
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn" data-close-modal>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Transaction'}</button>
        </div>
      </form>
    </div>
  `;
  modalRootEl.hidden = false;

  const close = () => { modalRootEl.hidden = true; modalRootEl.innerHTML = ''; };
  modalRootEl.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', close));
  modalRootEl.onclick = (ev) => { if (ev.target === modalRootEl) close(); };

  const form = modalRootEl.querySelector('#tx-form');
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    if (isEdit) {
      store.updateTransaction(tx.id, data);
      showToast('Transaction updated');
    } else {
      store.addTransaction(data);
      showToast('Transaction logged');
    }
    close();
  });
}
