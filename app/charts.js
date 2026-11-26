// First-load Spending Pace SVG chart for Hearth Overview.
import { formatCurrency } from './store.js';

export function renderSpendingPaceChart({ current, benchmark, targetBudget, elapsedDay }) {
  const W = 540;
  const H = 172;
  const pad = { top: 14, right: 16, bottom: 24, left: 44 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const maxVal = Math.max(
    targetBudget * 1.12,
    ...(current.length ? current : [0]),
    ...(benchmark.length ? benchmark : [0]),
    8400,
  );
  const yMax = Math.ceil(maxVal / 3000) * 3000;
  const xOf = (day) => pad.left + ((day - 1) / 29) * plotW;
  const yOf = (val) => pad.top + plotH - (Math.min(val, yMax) / yMax) * plotH;

  const benchPts = benchmark.slice(0, 30).map((v, idx) => `${xOf(idx + 1).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const currPts = current.map((v, idx) => `${xOf(idx + 1).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const lastIdx = Math.max(0, current.length - 1);
  const lastX = xOf(lastIdx + 1);
  const lastY = yOf(current[lastIdx] || 0);
  const areaPath = current.length
    ? `M ${xOf(1).toFixed(1)},${(pad.top + plotH).toFixed(1)} L ${currPts.replace(/ /g, ' L ')} L ${lastX.toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`
    : '';

  const yTicks = [0, yMax / 3, (yMax * 2) / 3, yMax];
  const xTicks = [1, 10, 20, 30];
  const targetY = yOf(targetBudget);
  const pillW = 98;
  const pillX = Math.max(pad.left + 8, Math.min(lastX - pillW / 2, W - pad.right - pillW));
  const pillY = Math.max(pad.top + 2, lastY - 31);

  const gridSvg = yTicks.map((t) => {
    const y = yOf(t).toFixed(1);
    const label = t === 0 ? '$0' : `$${(t / 1000).toFixed(0)}k`;
    return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#ECE7DC" stroke-width="1"/>`
      + `<text x="${pad.left - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="11" fill="#7D776C">${label}</text>`;
  }).join('');

  const xLabels = xTicks.map((d) =>
    `<text x="${xOf(d).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="11" fill="#7D776C">Day ${d}</text>`
  ).join('');

  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative spending pace compared to prior month">`
    + '<defs><linearGradient id="hearth-pace-fill" x1="0" y1="0" x2="0" y2="1">'
    + '<stop offset="0%" stop-color="#C84B28" stop-opacity="0.18"/>'
    + '<stop offset="100%" stop-color="#C84B28" stop-opacity="0.01"/>'
    + '</linearGradient></defs>'
    + gridSvg
    + `<line x1="${pad.left}" y1="${targetY.toFixed(1)}" x2="${W - pad.right}" y2="${targetY.toFixed(1)}" stroke="#1F6F50" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.75"/>`
    + `<rect x="${pad.left + 6}" y="${(targetY - 17).toFixed(1)}" width="128" height="15" rx="3" fill="#EAF4EF"/>`
    + `<text x="${pad.left + 12}" y="${(targetY - 6).toFixed(1)}" text-anchor="start" font-size="10.5" fill="#1F6F50" font-weight="600">Operating Cap ${formatCurrency(targetBudget)}</text>`
    + (areaPath ? `<path d="${areaPath}" fill="url(#hearth-pace-fill)"/>` : '')
    + `<polyline points="${benchPts}" fill="none" stroke="#8F887C" stroke-width="1.8" stroke-dasharray="5 4"/>`
    + `<polyline points="${currPts}" fill="none" stroke="#C84B28" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="4.5" fill="#FFFFFF" stroke="#C84B28" stroke-width="2.5"/>`
    + `<g transform="translate(${pillX.toFixed(1)}, ${pillY.toFixed(1)})">`
    + `<rect width="${pillW}" height="22" rx="4" fill="#1A1917"/>`
    + `<text x="${pillW / 2}" y="14.5" text-anchor="middle" font-size="11" font-weight="600" fill="#FFFFFF">Day ${elapsedDay}: ${formatCurrency(current[lastIdx] || 0)}</text>`
    + '</g>'
    + xLabels + '</svg>';
}
