// Hearth Household Ledger — router, shell navigation, and literal route-split view loaders.
import {
  MONTHS,
  computeAccountBalances,
  createBudgetStore,
  escapeHtml,
  formatExactCurrency,
} from './store.js';

const LOAD_VIEW = {
  '#/': () => import('./overview.js'),
  '#/envelopes': () => import('./envelopes.js'),
  '#/ledger': () => import('./ledger.js'),
  '#/bills': () => import('./bills.js'),
  '#/reports': () => import('./reports.js'),
};

const loadModalModule = () => import('./modal.js');

const NAV_ITEMS = [
  { route: '#/', label: 'Overview', short: 'Home', icon: '<rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/>' },
  { route: '#/envelopes', label: 'Envelopes & Sim', short: 'Envelopes', icon: '<rect x="1.5" y="3" width="13" height="10" rx="1.5"/><path d="M2 4l6 4.5L14 4"/>' },
  { route: '#/bills', label: 'Calendar & Split', short: 'Calendar', icon: '<rect x="2" y="3" width="12" height="11" rx="1.5"/><path d="M5 1.5v3M11 1.5v3M2 6.5h12"/>' },
  { route: '#/ledger', label: 'Transactions', short: 'Ledger', icon: '<path d="M2.5 4h11M2.5 8h11M2.5 12h7"/>' },
  { route: '#/reports', label: 'Reports & Debt', short: 'Reports', icon: '<path d="M3 13V8M8 13V4M13 13V6"/>' },
];

const store = createBudgetStore();
const sidebarEl = document.getElementById('sidebar');
const mobileBarEl = document.getElementById('mobile-bar');
const mobileNavEl = document.getElementById('mobile-nav');
const viewRootEl = document.getElementById('view-root');
const modalRootEl = document.getElementById('modal-root');
const toastEl = document.getElementById('toast');

let toastTimer = 0;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2200);
}

function activeRoute() {
  const hash = location.hash || '#/';
  return NAV_ITEMS.some((n) => n.route === hash) ? hash : '#/';
}

function monthTabsHtml() {
  const current = store.getMonth();
  const btns = MONTHS.map((m) =>
    `<button type="button" class="month-btn ${m.id === current ? 'active' : ''}" data-month="${m.id}">${m.short}</button>`
  ).join('');
  return `<div class="month-tabs" role="tablist" aria-label="Budget month">${btns}</div>`;
}

function renderChrome() {
  const state = store.getState();
  const route = activeRoute();
  const accounts = computeAccountBalances(state);
  const netCash = accounts.reduce((sum, a) => sum + a.balance, 0);
  const monthLabel = MONTHS.find((m) => m.id === store.getMonth())?.label || 'Nov 2026';

  const navLinks = NAV_ITEMS.map((item) =>
    `<a class="nav-link ${item.route === route ? 'active' : ''}" href="${item.route}">`
    + `<svg class="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>`
    + `<span>${item.label}</span></a>`
  ).join('');

  const acctRows = accounts.map((acct) =>
    `<div class="acct-row"><span class="acct-name">${escapeHtml(acct.name)}</span>`
    + `<span class="acct-bal ${acct.balance < 0 ? 'neg' : ''}">${formatExactCurrency(acct.balance)}</span></div>`
  ).join('');

  sidebarEl.innerHTML =
    '<div class="brand">'
    + '<div class="brand-mark" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none">'
    + '<path d="M3 15V8a6 6 0 0 1 12 0v7" stroke="#F6F3EC" stroke-width="2" stroke-linecap="round"/>'
    + '<path d="M6.5 15v-4.2a2.5 2.5 0 0 1 5 0V15" stroke="#F6F3EC" stroke-width="1.8"/></svg></div>'
    + `<div><div class="brand-name">HEARTH</div><div class="brand-sub">${escapeHtml(state.householdShort)} · ${monthLabel}</div></div></div>`
    + `<nav class="nav-list">${navLinks}</nav>`
    + '<div class="side-section"><div class="side-label"><span>On-Budget Accounts</span><span>Live</span></div>'
    + `<div class="acct-list">${acctRows}</div>`
    + `<div class="acct-total"><span>Net Cash</span><span class="num">${formatExactCurrency(netCash)}</span></div></div>`
    + '<div class="side-footer">'
    + '<button type="button" class="btn btn-primary" data-action="open-tx">+ Log Expense</button>'
    + '<button type="button" class="btn btn-ghost btn-sm" data-action="reset-data">Reset Sample Data</button></div>';

  mobileBarEl.innerHTML =
    '<div style="display:flex;align-items:center;gap:8px">'
    + '<div class="brand-mark" style="width:26px;height:26px"><svg width="14" height="14" viewBox="0 0 18 18" fill="none">'
    + '<path d="M3 15V8a6 6 0 0 1 12 0v7" stroke="#F6F3EC" stroke-width="2.2" stroke-linecap="round"/></svg></div>'
    + `<div><div class="brand-name" style="font-size:16px">HEARTH</div><div class="brand-sub" style="font-size:11px">${escapeHtml(state.householdShort)}</div></div></div>`
    + '<button type="button" class="btn btn-primary btn-sm" data-action="open-tx">+ Log</button>';

  mobileNavEl.innerHTML = NAV_ITEMS.map((item) =>
    `<a class="mnav-link ${item.route === route ? 'active' : ''}" href="${item.route}">`
    + `<svg class="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>`
    + `<span>${item.short}</span></a>`
  ).join('');
}

async function openTransactionModal(editingTx = null) {
  const { openTransactionModal: showModal } = await loadModalModule();
  showModal(modalRootEl, store, showToast, editingTx);
}

const actions = {
  monthTabsHtml,
  openTransactionModal,
  toast: showToast,
};

let renderSeq = 0;

async function renderCurrentView() {
  const seq = ++renderSeq;
  renderChrome();
  const route = activeRoute();
  const loader = LOAD_VIEW[route];
  const mod = await loader();
  if (seq !== renderSeq) return;
  const renderer = mod.renderOverview || mod.renderEnvelopes || mod.renderLedger || mod.renderBills || mod.renderReports;
  renderer(viewRootEl, store, actions);

  viewRootEl.querySelectorAll('[data-month]').forEach((btn) => {
    btn.addEventListener('click', () => store.setMonth(btn.dataset.month));
  });
}

document.addEventListener('click', (ev) => {
  const target = ev.target.closest('[data-action]');
  if (!target) return;
  if (target.dataset.action === 'open-tx') openTransactionModal();
  if (target.dataset.action === 'reset-data') {
    store.resetSampleData().then(() => showToast('Sample household data restored'));
  }
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && !modalRootEl.hidden) {
    modalRootEl.hidden = true;
    modalRootEl.innerHTML = '';
  }
});

window.addEventListener('hashchange', renderCurrentView);

async function bootstrap() {
  await store.init();
  store.subscribe(renderCurrentView);
  await renderCurrentView();
}

bootstrap();
