// Deferred SVG visualizations for Envelopes, Bills/Payoff, and Reports views.
import { formatCurrency } from './store.js';

export function renderCashFlowChart(history) {
  const W = 560;
  const H = 205;
  const pad = { top: 22, right: 14, bottom: 28, left: 46 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const yMax = 11000;
  const yOf = (val) => pad.top + plotH - (val / yMax) * plotH;
  const step = plotW / history.length;
  const barW = Math.min(24, step * 0.28);

  const yTicks = [0, 3000, 6000, 9000];
  const ratePts = history.map((h, idx) => {
    const cx = pad.left + idx * step + step / 2;
    const rate = h.income > 0 ? ((h.income - h.spent) / h.income) * 100 : 0;
    const ry = pad.top + plotH - (Math.min(rate, 40) / 40) * (plotH * 0.85);
    return { cx, ry, rate };
  });

  const gridSvg = yTicks.map((t) => {
    const y = yOf(t).toFixed(1);
    const label = t === 0 ? '$0' : `$${t / 1000}k`;
    return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#ECE7DC" stroke-width="1"/>`
      + `<text x="${pad.left - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="11" fill="#7D776C">${label}</text>`;
  }).join('');

  const barsSvg = history.map((h, idx) => {
    const cx = pad.left + idx * step + step / 2;
    const incY = yOf(h.income);
    const spY = yOf(h.spent);
    const isLast = idx === history.length - 1;
    return `<rect x="${(cx - barW - 2).toFixed(1)}" y="${incY.toFixed(1)}" width="${barW}" height="${(pad.top + plotH - incY).toFixed(1)}" rx="3" fill="#D5D0C3"/>`
      + `<rect x="${(cx + 2).toFixed(1)}" y="${spY.toFixed(1)}" width="${barW}" height="${(pad.top + plotH - spY).toFixed(1)}" rx="3" fill="${isLast ? '#C84B28' : '#E08E73'}"/>`
      + `<text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11.5" font-weight="${isLast ? '700' : '500'}" fill="${isLast ? '#1A1917' : '#7D776C'}">${h.label}</text>`;
  }).join('');

  const linePts = ratePts.map((p) => `${p.cx.toFixed(1)},${p.ry.toFixed(1)}`).join(' ');
  const dotsSvg = ratePts.map((p) =>
    `<circle cx="${p.cx.toFixed(1)}" cy="${p.ry.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#1F6F50" stroke-width="2.2"/>`
    + `<rect x="${(p.cx - 21).toFixed(1)}" y="${(p.ry - 22).toFixed(1)}" width="42" height="15" rx="3" fill="#FFFFFF" stroke="#D5E7DE" stroke-width="1"/>`
    + `<text x="${p.cx.toFixed(1)}" y="${(p.ry - 11).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1F6F50">${p.rate.toFixed(1)}%</text>`
  ).join('');

  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Six-month income versus spending and savings rate">`
    + gridSvg + barsSvg
    + `<polyline points="${linePts}" fill="none" stroke="#1F6F50" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
    + dotsSvg + '</svg>';
}

export function renderAllocationBar(mix) {
  return `<div class="split-bar" role="img" aria-label="Needs, wants, and savings allocation mix">`
    + `<div style="width:${mix.needsPct.toFixed(1)}%;background:#4E5D52"></div>`
    + `<div style="width:${mix.wantsPct.toFixed(1)}%;background:#C84B28"></div>`
    + `<div style="width:${mix.savingsPct.toFixed(1)}%;background:#1F6F50"></div>`
    + `</div>`
    + `<div class="chart-legend">`
    + `<span><i class="leg-dot" style="background:#4E5D52"></i>Needs <strong>${mix.needsPct.toFixed(0)}%</strong> (${formatCurrency(mix.needs)})</span>`
    + `<span><i class="leg-dot" style="background:#C84B28"></i>Wants <strong>${mix.wantsPct.toFixed(0)}%</strong> (${formatCurrency(mix.wants)})</span>`
    + `<span><i class="leg-dot" style="background:#1F6F50"></i>Savings &amp; Sinking <strong>${mix.savingsPct.toFixed(0)}%</strong> (${formatCurrency(mix.savings)})</span>`
    + `</div>`;
}

export function renderPayoffCurve(standardSeries, accelSeries) {
  const W = 460;
  const H = 160;
  const pad = { top: 12, right: 14, bottom: 24, left: 48 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const maxMonths = Math.max(standardSeries.length - 1, 1);
  const maxBal = Math.max(standardSeries[0] || 1, 1);
  const xOf = (m) => pad.left + (m / maxMonths) * plotW;
  const yOf = (b) => pad.top + plotH - (b / maxBal) * plotH;

  const toPts = (arr) => arr
    .map((val, idx) => (idx % 6 === 0 || idx === arr.length - 1 ? `${xOf(idx).toFixed(1)},${yOf(val).toFixed(1)}` : null))
    .filter(Boolean)
    .join(' ');

  const stdPts = toPts(standardSeries);
  const accPts = toPts(accelSeries);
  const yearsTotal = Math.ceil(maxMonths / 12);
  const yearMarks = [0, Math.round(yearsTotal / 3), Math.round((yearsTotal * 2) / 3), yearsTotal];

  const gridSvg = [0, 0.5, 1].map((frac) => {
    const y = (pad.top + plotH * (1 - frac)).toFixed(1);
    const val = Math.round((maxBal * frac) / 1000);
    return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#ECE7DC" stroke-width="1"/>`
      + `<text x="${pad.left - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="11" fill="#7D776C">$${val}k</text>`;
  }).join('');

  const xLabels = yearMarks.map((yr) =>
    `<text x="${xOf(Math.min(yr * 12, maxMonths)).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#7D776C">Yr ${yr}</text>`
  ).join('');

  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mortgage balance payoff schedule comparison">`
    + gridSvg
    + `<polyline points="${stdPts}" fill="none" stroke="#8F887C" stroke-width="2" stroke-dasharray="5 4"/>`
    + `<polyline points="${accPts}" fill="none" stroke="#1F6F50" stroke-width="2.6" stroke-linecap="round"/>`
    + xLabels + '</svg>';
}
