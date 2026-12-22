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
// every label up to 14 points, then every second one, and never more than about 16
const labelStep = n => (n <= 14 ? 1 : Math.max(2, Math.ceil(n / 16)));
// the same for a chart with pw pixels for its labels: a slim chart shows fewer of them
const labelEvery = (n, pw) => Math.max(labelStep(n), Math.ceil(n / Math.max(1, Math.floor(pw / 46))));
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
  document.addEventListener('click', () => { if (tip) tip.style.display = 'none'; }); // the click may redraw the chart under the pointer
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
    if (i % labelEvery(n, pw) === 0) g += `<text x="${cx}" y="${H - 8}" class="tick" text-anchor="middle">${esc(lab)}</text>`;
  });
  (o.refs || []).forEach(r => { const yy = y(r.value); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="ref"/><text x="${W - R + 6}" y="${yy + 4}" class="reflab">${esc(r.name)} ${o.money ? '€' : ''}${fmtCompact(r.value)}</text>`; });
  g += `<line x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}" class="axis"/>`;
  return chartFrame(o, `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(o.title || 'Chart')}">${g}</svg>`, series, fmt);
}
/* lines({ labels, series, refs, unit, money, area, dots, ymax, noEnd }) - 2px lines, end dot (dots: a bullet on every point), optional 10% area wash.
   A value null is a gap: nothing was measured there. ymax: a fixed top, such as 100 for percent. noEnd: no values at the line ends, for lines that end close together */
function lineChart(o) {
  const W = o.width || 1100, H = o.height || 260, L = 56, R = o.noEnd && !(o.refs || []).length ? 16 : 130, T = 14, B = 28;
  const n = o.labels.length; const pw = W - L - R; const ph = H - T - B;
  const series = o.series.map((s, i) => ({ ...s, color: s.color || CHART_COLORS[i % CHART_COLORS.length] }));
  let max = niceMax(Math.max(...series.flatMap(s => s.values), ...(o.refs || []).map(r => r.value), 0) * 1.05); if (o.int) max = Math.max(4, Math.ceil(max / 4) * 4); if (o.ymax) max = o.ymax;
  const x = i => L + (n === 1 ? pw / 2 : pw / (n - 1) * i); const y = v => T + ph - v / max * ph;
  const fmt = v => (v === null ? '—' : (o.money ? '€' : '') + fmtNum(v, o.money ? 2 : (v % 1 ? 1 : 0)) + (o.unit && !o.money ? ' ' + o.unit : ''));
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = max / 4 * k; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" text-anchor="end">${o.money ? '€' : ''}${fmtCompact(v)}</text>`; }
  (o.refs || []).forEach(r => { const yy = y(r.value); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="ref"/><text x="${W - R + 6}" y="${yy + 4}" class="reflab">${esc(r.name)} ${o.money ? '€' : ''}${fmtCompact(r.value)}</text>`; });
  series.forEach(s => {
    if (s.values.includes(null)) { // each run of measured points is a line of its own, a single point is a dot
      const runs = []; s.values.forEach((v, i) => { if (v === null) return; if (i && s.values[i - 1] !== null) runs[runs.length - 1].push(i); else runs.push([i]); }); const end = runs.length ? runs[runs.length - 1].slice(-1)[0] : -1;
      runs.forEach(l => { if (l.length > 1) g += `<polyline points="${l.map(i => `${x(i)},${y(s.values[i])}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`; l.forEach(i => { if (o.dots || l.length === 1 || i === end) g += `<circle cx="${x(i)}" cy="${y(s.values[i])}" r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`; }); }); return;
    }
    const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    if (o.area) g += `<polygon points="${x(0)},${y(0)} ${pts} ${x(n - 1)},${y(0)}" fill="${s.color}" opacity=".1"/>`;
    const solidTo = o.estFrom != null ? Math.max(0, o.estFrom - 1) : n - 1;
    g += `<polyline points="${s.values.slice(0, solidTo + 1).map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (o.estFrom != null && solidTo < n - 1) g += `<polyline points="${s.values.slice(solidTo).map((v, i) => `${x(i + solidTo)},${y(v)}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-dasharray="4 3"/>`;
    if (o.dots) s.values.forEach((v, i) => { if (i < n - 1) g += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`; }); // bullets on every point (Inspect)
    const li = n - 1; g += `<circle cx="${x(li)}" cy="${y(s.values[li])}" r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`;
    if (series.length <= 4 && !o.noEnd) g += `<text x="${x(li) + 8}" y="${y(s.values[li]) + 4}" class="endlab">${fmtCompact(s.values[li])}</text>`;
  });
  o.labels.forEach((lab, i) => { g += `<rect x="${x(i) - pw / n / 2}" y="${T}" width="${pw / n}" height="${ph}" fill="transparent" data-ci="${i}" data-tip="<b>${esc(lab)}</b>${o.estFrom != null && i >= o.estFrom ? ' (estimated)' : ''}<br>${series.map(s => `${esc(s.name)}: ${fmt(s.values[i])}`).join('<br>')}"/>`;
    // a long label at the right edge ends there and is not cut off
    const wide = x(i) + String(lab).length * 3.1 > W - 2; if (i % labelEvery(n, pw) === 0) g += `<text x="${wide ? W - 2 : x(i)}" y="${H - 8}" class="tick" text-anchor="${wide ? 'end' : 'middle'}">${esc(lab)}</text>`; });
  g += `<line x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}" class="axis"/>`;
  return chartFrame(o, `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(o.title || 'Chart')}">${g}</svg>`, series, fmt);
}
/* horizontal bars for "top N" breakdowns: one hue, value at the tip */
function barList(items, o = {}) {
  const max = Math.max(...items.map(i => i.value), 0) || 1;
  return `<div class="chart barlist">${items.map(i => `<div class="bl-row" data-tip="<b>${esc(i.label)}</b><br>${o.money ? '€' : ''}${fmtNum(i.value, o.money ? 2 : 0)}${i.share != null ? ` · ${fmtNum(i.share, 1)}%` : ''}"><div class="bl-lab" title="${esc(i.label)}">${esc(i.label)}</div><div class="bl-track"><div class="bl-bar" style="width:${Math.max(1, i.value / max * 100)}%"></div></div><div class="bl-val">${o.money ? '€' : ''}${fmtCompact(i.value)}${i.share != null ? ` <span class="muted">${fmtNum(i.share, 0)}%</span>` : ''}</div></div>`).join('') || '<div class="nodata small">No data</div>'}</div>`;
}
/* stackBars({ labels, series, unit, noLegend, legend }): one row per label, the series side by side in one bar, the total at the tip */
function stackBars(o) {
  const series = o.series.map((s, i) => ({ ...s, color: s.color || (s.other ? CHART_OTHER : CHART_COLORS[i % CHART_COLORS.length]) }));
  const tot = i => series.reduce((a, s) => a + (s.values[i] || 0), 0); const max = Math.max(...o.labels.map((l, i) => tot(i)), 0) || 1; const fmt = v => fmtNum(v) + (o.unit ? ' ' + o.unit : '');
  return `<div class="chart"><div class="barlist">${o.labels.map((l, i) => `<div class="bl-row"><div class="bl-lab" title="${esc(l)}">${esc(l)}</div><div class="bl-track bl-st">${series.map(s => (s.values[i] > 0 ? `<div class="bl-seg" style="width:${s.values[i] / max * 100}%;background:${s.color}" data-tip="<b>${esc(l)}</b><br>${esc(s.name)}: ${fmt(s.values[i])}<br>Total: ${fmt(tot(i))}"></div>` : '')).join('')}</div><div class="bl-val">${fmtCompact(tot(i))}</div></div>`).join('')}</div>
    ${(series.length > 1 || o.legend) && !o.noLegend ? `<div class="chart-foot"><div class="chart-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div></div>` : ''}</div>`;
}
/* pieChart({ items: [{ label, value }], hole, unit, noLegend }): the shares of one whole, at most five slices; the smallest ones become "Others".
   The list next to it names every slice with its value and share, so nothing depends on the colour alone. */
function pieChart(o) {
  const all = o.items.filter(i => i.value > 0).sort((a, b) => b.value - a.value); const sum = all.reduce((s, i) => s + i.value, 0) || 1;
  const cut = all.length > 5 ? all.slice(0, 4).concat({ label: 'Others', other: true, value: all.slice(4).reduce((s, i) => s + i.value, 0) }) : all;
  const C = 105, R = 100, H = o.hole ? 60 : 0; const color = (i, k) => i.color || (i.other ? CHART_OTHER : CHART_COLORS[k]); const pct = v => fmtNum(v / sum * 100, 1) + '%'; const val = v => fmtNum(v) + (o.unit ? ' ' + o.unit : '');
  const pt = (r, a) => `${(C + r * Math.cos(a)).toFixed(2)},${(C + r * Math.sin(a)).toFixed(2)}`; const ring = r => `M${C},${C - r}A${r},${r} 0 1 1 ${C - 0.01},${C - r}Z`; let at = -Math.PI / 2;
  const g = cut.map((i, k) => { const a = at; const b = at = a + i.value / sum * 2 * Math.PI; const big = b - a > Math.PI ? 1 : 0;
    const d = cut.length === 1 ? ring(R) + (H ? ring(H) : '') : H ? `M${pt(R, a)}A${R},${R} 0 ${big} 1 ${pt(R, b)}L${pt(H, b)}A${H},${H} 0 ${big} 0 ${pt(H, a)}Z` : `M${C},${C}L${pt(R, a)}A${R},${R} 0 ${big} 1 ${pt(R, b)}Z`;
    return `<path d="${d}" fill="${color(i, k)}" fill-rule="evenodd" class="pie-s" data-tip="<b>${esc(i.label)}</b><br>${val(i.value)} · ${pct(i.value)}"/>`; }).join('');
  return `<div class="chart pie"><svg viewBox="0 0 210 210" class="pie-svg" role="img" aria-label="${esc(o.title || 'Chart')}">${g}${H ? `<text x="${C}" y="${C + 2}" text-anchor="middle" class="pie-n">${fmtCompact(sum)}</text><text x="${C}" y="${C + 20}" text-anchor="middle" class="tick">${esc(o.unit || o.measure || 'Total')}</text>` : ''}</svg>
    ${o.noLegend ? '' : `<ul class="pie-l">${cut.map((i, k) => `<li><i style="background:${color(i, k)}"></i><span title="${esc(i.label)}">${esc(i.label)}</span><b>${val(i.value)}</b><em>${pct(i.value)}</em></li>`).join('')}</ul>`}</div>`;
}
/* heatChart({ labels, series, unit, xName }): one row per series, one cell per label; one hue, light = few and dark = many */
const HEAT = ['#eaf3ff', '#c6dfff', '#8fc2ff', '#4b9dfa', '#1470cc', '#074a94'];
function heatChart(o) {
  const max = Math.max(...o.series.flatMap(s => s.values), 0); const lv = v => (v <= 0 || !max ? -1 : Math.min(5, Math.ceil(v / max * 6) - 1)); const n = o.labels.length; const step = labelStep(n); const fmt = v => fmtNum(v) + (o.unit ? ' ' + o.unit : '');
  return `<div class="chart heat"><div class="tablewrap"><table><tr><th></th>${o.labels.map((l, i) => (i % step ? '' : `<th colspan="${Math.min(step, n - i)}" title="${esc(l)}">${esc(l)}</th>`)).join('')}</tr>${o.series.map(s => `<tr><th title="${esc(s.name)}">${esc(s.name)}</th>${s.values.map((v, i) => { const k = lv(v); return `<td class="${k > 3 ? 'dk' : ''}" style="background:${k < 0 ? '#f5f6f7' : HEAT[k]}" data-tip="<b>${esc(o.labels[i])}</b><br>${esc(s.name)}: ${fmt(v)}">${n <= 24 && v > 0 ? fmtCompact(v) : ''}</td>`; }).join('')}</tr>`).join('')}</table></div>
    ${o.noLegend ? '' : `<div class="chart-foot heat-k"><span>0</span>${HEAT.map(c => `<i style="background:${c}"></i>`).join('')}<span>${fmt(max)}</span></div>`}</div>`;
}
/* the frame: legend (2+ series, or legend: true when the name of a single series says something), estimated-key, and a Chart/Table switch that shows the same numbers as a table */
const CHART_VIEW = {};
function chartFrame(o, svg, series, fmt) {
  const key = o.key || o.title || 'chart'; const asTable = CHART_VIEW[key] === 'table';
  const legend = (series.length > 1 || o.legend) && !o.noLegend ? `<div class="chart-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  const estKey = o.estFrom != null && o.estFrom < o.labels.length ? `<span class="chart-est"><i></i>Estimated (not yet billed)</span>` : '';
  const tbl = `<div class="tablewrap"><table class="plain"><thead><tr><th>${esc(o.xName || 'Month')}</th>${series.map(s => `<th>${esc(s.name)}</th>`).join('')}${o.stacked && series.length > 1 ? '<th>Total</th>' : ''}</tr></thead><tbody>${o.labels.map((l, i) => `<tr><td>${esc(l)}${o.estFrom != null && i >= o.estFrom ? ' (est.)' : ''}</td>${series.map(s => `<td>${fmt(s.values[i] === null ? null : s.values[i] || 0)}</td>`).join('')}${o.stacked && series.length > 1 ? `<td>${fmt(series.reduce((a, s) => a + (s.values[i] || 0), 0))}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  return `<div class="chart">${o.noSwitch ? '' : `<div class="chart-tools"><ui5-segmented-button accessible-name="Chart or table">
      <ui5-segmented-button-item icon="vertical-bar-chart" tooltip="Chart" ${asTable ? '' : 'selected'} data-cb="${cb(() => { CHART_VIEW[key] = 'chart'; render(); })}"></ui5-segmented-button-item>
      <ui5-segmented-button-item icon="table-view" tooltip="Table" ${asTable ? 'selected' : ''} data-cb="${cb(() => { CHART_VIEW[key] = 'table'; render(); })}"></ui5-segmented-button-item></ui5-segmented-button></div>`}
    ${asTable ? tbl : svg + `<div class="chart-foot">${legend}${estKey}</div>`}</div>`;
}
