/* Small SVG charts in the SAP Horizon chart colors, for the dummy's cost, usage and metric screens.
   Rules (from the dataviz checks): thin columns with a 4px rounded end and a 2px surface gap, one y-axis only,
   recessive hairline grid, dashed reference lines with name and number, estimated values striped, hover tooltip
   on every mark, a legend for two or more series, and a table view of the same numbers.
   Categorical order was validated for colour-vision deficiency: blue, orange, purple, green, pink, then grey "Other". */
'use strict';
const CHART_COLORS = ['#168eff', '#c87b00', '#8b47d7', '#75980b', '#df1278'];
const CHART_OTHER = '#a9b4be';
const fmtNum = (n, d = 0) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtCompact = n => { const a = Math.abs(n); return a >= 1e6 ? fmtNum(n / 1e6, 1) + 'M' : a >= 1e4 ? fmtNum(n / 1e3, 0) + 'K' : a > 0 && a < 1 ? String(+n.toPrecision(2)) : fmtNum(n, a < 10 && n % 1 ? 1 : 0); };
const niceMax = v => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };

/* chart tooltip: one floating box, filled from data-tip on the hovered mark */
(function () {
  let tip = null;
  document.addEventListener('mousemove', e => {
    const m = e.target.closest && e.target.closest('[data-tip]');
    if (!m || !m.closest('.chart')) { if (tip) tip.style.display = 'none'; return; }
    if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; document.body.appendChild(tip); }
    tip.innerHTML = m.getAttribute('data-tip'); tip.style.display = 'block';
    const w = tip.offsetWidth; tip.style.left = Math.min(window.innerWidth - w - 8, e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 14) + 'px';
  });
})();

/* columns({ labels, series:[{name, values, color?}], stacked, estFrom, refs:[{name, value}], unit, height, money, int })
   int: whole-number axis (counts).
   estFrom: index of the first estimated (not yet billed) month; those columns are striped. */
function columnChart(o) {
  const W = o.width || 1100, H = o.height || 260, L = 56, R = o.refs && o.refs.length ? 130 : 16, T = 14, B = 28;
  const n = o.labels.length; const pw = W - L - R; const ph = H - T - B;
  const series = o.series.map((s, i) => ({ ...s, color: s.color || (s.other ? CHART_OTHER : CHART_COLORS[i % CHART_COLORS.length]) }));
  const tot = i => o.stacked ? series.reduce((a, s) => a + (s.values[i] || 0), 0) : Math.max(...series.map(s => s.values[i] || 0));
  let max = niceMax(Math.max(...o.labels.map((_, i) => tot(i)), ...(o.refs || []).map(r => r.value), 0) * 1.05); if (o.int) max = Math.max(4, Math.ceil(max / 4) * 4); if (o.ymax) max = o.ymax; // ymax: a fixed top, such as 100 for percent
  const y = v => T + ph - v / max * ph; const band = pw / n; const groups = o.stacked ? 1 : series.length;
  const bw = Math.min(24, (band * 0.7) / groups); const fmt = v => (o.money ? '€' : '') + fmtNum(v, o.money ? 2 : (v % 1 ? 1 : 0)) + (o.unit && !o.money ? ' ' + o.unit : '');
  const id = 'st' + Math.random().toString(36).slice(2, 7);
  let g = `<defs>${series.map((s, i) => `<pattern id="${id}${i}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${s.color}" opacity=".35"/><rect width="3" height="6" fill="${s.color}"/></pattern>`).join('')}</defs>`;
  for (let k = 0; k <= 4; k++) { const v = max / 4 * k; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" text-anchor="end">${o.money ? '€' : ''}${fmtCompact(v)}</text>`; }
  const colPath = (x, y0, h, w, round) => { if (h <= 0) return ''; const r = Math.min(4, h, w / 2); return round ? `M${x},${y0 + h}V${y0 + r}Q${x},${y0} ${x + r},${y0}H${x + w - r}Q${x + w},${y0} ${x + w},${y0 + r}V${y0 + h}Z` : `M${x},${y0}H${x + w}V${y0 + h}H${x}Z`; };
  o.labels.forEach((lab, i) => {
    const est = o.estFrom != null && i >= o.estFrom; const cx = L + band * i + band / 2;
    if (o.stacked) {
      let acc = 0; const vis = series.filter(s => s.values[i] > 0); const top = vis[vis.length - 1];
      series.forEach((s, si) => { const v = s.values[i] || 0; if (v <= 0) return; const y1 = y(acc + v); const y0 = y(acc); const h = Math.max(0, y0 - y1 - (acc > 0 ? 2 : 0));
        g += `<path d="${colPath(cx - bw / 2, y1, h, bw, s === top)}" fill="${est ? `url(#${id}${si})` : s.color}" data-ci="${i}" data-si="${si}" data-tip="<b>${esc(lab)}</b>${est ? ' (estimated)' : ''}<br>${esc(s.name)}: ${fmt(v)}<br>Total: ${fmt(tot(i))}"/>`; acc += v; });
    } else series.forEach((s, si) => { const v = s.values[i] || 0; const x = cx - (bw * groups + 2 * (groups - 1)) / 2 + si * (bw + 2);
      g += `<path d="${colPath(x, y(v), T + ph - y(v), bw, true)}" fill="${est ? `url(#${id}${si})` : s.color}" data-ci="${i}" data-si="${si}" data-tip="<b>${esc(lab)}</b>${est ? ' (estimated)' : ''}<br>${esc(s.name)}: ${fmt(v)}"/><rect x="${cx - band / 2}" y="${T}" width="${band}" height="${ph}" fill="transparent" data-ci="${i}" data-tip="<b>${esc(lab)}</b>${est ? ' (estimated)' : ''}<br>${series.map(z => `${esc(z.name)}: ${fmt(z.values[i] || 0)}`).join('<br>')}" style="pointer-events:${si === 0 ? 'all' : 'none'}"/>`; });
    if (n <= 14 || i % 2 === 0) g += `<text x="${cx}" y="${H - 8}" class="tick" text-anchor="middle">${esc(lab)}</text>`;
  });
  (o.refs || []).forEach(r => { const yy = y(r.value); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="ref"/><text x="${W - R + 6}" y="${yy + 4}" class="reflab">${esc(r.name)} ${o.money ? '€' : ''}${fmtCompact(r.value)}</text>`; });
  g += `<line x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}" class="axis"/>`;
  return chartFrame(o, `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(o.title || 'Chart')}">${g}</svg>`, series, fmt);
}
/* lines({ labels, series, refs, unit, money, area, dots }) - 2px lines, end dot (dots: a bullet on every point), optional 10% area wash */
function lineChart(o) {
  const W = o.width || 1100, H = o.height || 260, L = 56, R = 130, T = 14, B = 28;
  const n = o.labels.length; const pw = W - L - R; const ph = H - T - B;
  const series = o.series.map((s, i) => ({ ...s, color: s.color || CHART_COLORS[i % CHART_COLORS.length] }));
  let max = niceMax(Math.max(...series.flatMap(s => s.values), ...(o.refs || []).map(r => r.value), 0) * 1.05); if (o.int) max = Math.max(4, Math.ceil(max / 4) * 4);
  const x = i => L + (n === 1 ? pw / 2 : pw / (n - 1) * i); const y = v => T + ph - v / max * ph;
  const fmt = v => (o.money ? '€' : '') + fmtNum(v, o.money ? 2 : (v % 1 ? 1 : 0)) + (o.unit && !o.money ? ' ' + o.unit : '');
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = max / 4 * k; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" text-anchor="end">${o.money ? '€' : ''}${fmtCompact(v)}</text>`; }
  (o.refs || []).forEach(r => { const yy = y(r.value); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="ref"/><text x="${W - R + 6}" y="${yy + 4}" class="reflab">${esc(r.name)} ${o.money ? '€' : ''}${fmtCompact(r.value)}</text>`; });
  series.forEach(s => {
    const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    if (o.area) g += `<polygon points="${x(0)},${y(0)} ${pts} ${x(n - 1)},${y(0)}" fill="${s.color}" opacity=".1"/>`;
    const solidTo = o.estFrom != null ? Math.max(0, o.estFrom - 1) : n - 1;
    g += `<polyline points="${s.values.slice(0, solidTo + 1).map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (o.estFrom != null && solidTo < n - 1) g += `<polyline points="${s.values.slice(solidTo).map((v, i) => `${x(i + solidTo)},${y(v)}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-dasharray="4 3"/>`;
    if (o.dots) s.values.forEach((v, i) => { if (i < n - 1) g += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`; }); // bullets on every point (Inspect)
    const li = n - 1; g += `<circle cx="${x(li)}" cy="${y(s.values[li])}" r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`;
    if (series.length <= 4) g += `<text x="${x(li) + 8}" y="${y(s.values[li]) + 4}" class="endlab">${fmtCompact(s.values[li])}</text>`;
  });
  o.labels.forEach((lab, i) => { g += `<rect x="${x(i) - pw / n / 2}" y="${T}" width="${pw / n}" height="${ph}" fill="transparent" data-ci="${i}" data-tip="<b>${esc(lab)}</b>${o.estFrom != null && i >= o.estFrom ? ' (estimated)' : ''}<br>${series.map(s => `${esc(s.name)}: ${fmt(s.values[i])}`).join('<br>')}"/>`;
    if (n <= 14 || i % 2 === 0) g += `<text x="${x(i)}" y="${H - 8}" class="tick" text-anchor="middle">${esc(lab)}</text>`; });
  g += `<line x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}" class="axis"/>`;
  return chartFrame(o, `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(o.title || 'Chart')}">${g}</svg>`, series, fmt);
}
/* horizontal bars for "top N" breakdowns: one hue, value at the tip */
function barList(items, o = {}) {
  const max = Math.max(...items.map(i => i.value), 0) || 1;
  return `<div class="chart barlist">${items.map(i => `<div class="bl-row" data-tip="<b>${esc(i.label)}</b><br>${o.money ? '€' : ''}${fmtNum(i.value, o.money ? 2 : 0)}${i.share != null ? ` · ${fmtNum(i.share, 1)}%` : ''}"><div class="bl-lab" title="${esc(i.label)}">${esc(i.label)}</div><div class="bl-track"><div class="bl-bar" style="width:${Math.max(1, i.value / max * 100)}%"></div></div><div class="bl-val">${o.money ? '€' : ''}${fmtCompact(i.value)}${i.share != null ? ` <span class="muted">${fmtNum(i.share, 0)}%</span>` : ''}</div></div>`).join('') || '<div class="nodata small">No data</div>'}</div>`;
}
/* the frame: legend (2+ series), estimated-key, and a Chart/Table switch that shows the same numbers as a table */
const CHART_VIEW = {};
function chartFrame(o, svg, series, fmt) {
  const key = o.key || o.title || 'chart'; const asTable = CHART_VIEW[key] === 'table';
  const legend = series.length > 1 ? `<div class="chart-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  const estKey = o.estFrom != null && o.estFrom < o.labels.length ? `<span class="chart-est"><i></i>Estimated (not yet billed)</span>` : '';
  const tbl = `<div class="tablewrap"><table class="plain"><thead><tr><th>${esc(o.xName || 'Month')}</th>${series.map(s => `<th>${esc(s.name)}</th>`).join('')}${o.stacked && series.length > 1 ? '<th>Total</th>' : ''}</tr></thead><tbody>${o.labels.map((l, i) => `<tr><td>${esc(l)}${o.estFrom != null && i >= o.estFrom ? ' (est.)' : ''}</td>${series.map(s => `<td>${fmt(s.values[i] || 0)}</td>`).join('')}${o.stacked && series.length > 1 ? `<td>${fmt(series.reduce((a, s) => a + (s.values[i] || 0), 0))}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  return `<div class="chart">${o.noSwitch ? '' : `<div class="chart-tools"><ui5-segmented-button accessible-name="Chart or table">
      <ui5-segmented-button-item icon="vertical-bar-chart" tooltip="Chart" ${asTable ? '' : 'selected'} data-cb="${cb(() => { CHART_VIEW[key] = 'chart'; render(); })}"></ui5-segmented-button-item>
      <ui5-segmented-button-item icon="table-view" tooltip="Table" ${asTable ? 'selected' : ''} data-cb="${cb(() => { CHART_VIEW[key] = 'table'; render(); })}"></ui5-segmented-button-item></ui5-segmented-button></div>`}
    ${asTable ? tbl : svg + `<div class="chart-foot">${legend}${estKey}</div>`}</div>`;
}
