# Hearth — Offline Household Ledger

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/LoganZ2/hearth-budget/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/LoganZ2/hearth-budget/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)


A zero-dependency, offline-first household budgeting application built with plain ES modules, semantic HTML, bespoke inline SVG charts, and warm editorial typography.

## Features

- **Monthly Overview (`#/`)**: Net income, total spending, savings rate, daily safe-to-spend allowance, cumulative spending pace vs. prior month benchmark, envelope health watch, upcoming recurring bills, priority sinking funds, and recent household activity.
- **Zero-Based Envelopes (`#/envelopes`)**: Ready-to-Assign balance indicator, inline editable budget targets across Fixed Bills, Everyday Living, and Sinking Funds, instant Move Money transfers, Auto-Balance, custom envelope creation, and 50/30/20 allocation mix breakdown.
- **Transactions Ledger (`#/ledger`)**: Full searchable and filterable ledger across checking, savings, and credit accounts with add, inline edit, delete, and one-click CSV export.
- **Bills, Goals & Mortgage Payoff (`#/bills`)**: Recurring bill tracker with one-click Paid toggle and cash-due summary, sinking fund contribution tracker with projected completion dates, and an interactive mortgage extra-payment payoff simulator with live interest-saved SVG amortization curve.
- **Reports & Partner Fair-Share Split (`#/reports`)**: 6-month Income vs. Spending cash flow and savings rate chart, category breakdown with month-over-month deltas, household financial health metrics, and an interactive proportional vs. 50/50 partner fair-share calculator.
- **Offline Persistence**: All edits persist to `localStorage` with a one-click Reset Sample Data option. Zero external network requests, fonts, CDNs, or frameworks.

## Running Locally

```bash
node serve.ts --port 8197
```

Open `http://127.0.0.1:8197` in a desktop or mobile browser.

## Generating the Dossier

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
