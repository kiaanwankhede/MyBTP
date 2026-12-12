/* SAP AI Launchpad: Model Library (Catalog, Leaderboard, Chart), model cards, the model picker used by Chat and the
   Create Rate Limit Request dialog. Sources: SAP Help "Model Library" and its screenshots (Dec 2026), class screenshots
   launchpad-model-library, launchpad-filter-image-generation, launchpad-leaderboard, launchpad-rate-limit-request. */
'use strict';
(function () {
  const LP = window.LP; const L = LP.L; const ai = LP.ai;

  /* ---------- metrics shown in the leaderboard, the chart and on model cards ---------- */
  const METRICS = [
    { k: 'helm', l: 'HELM Lite Accuracy Mean Win Rate', g: 'Quality', d: 'How often the model beats the other models across the HELM Lite scenarios. From 0 to 1; higher is better.', f: v => v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') },
    { k: 'arena', l: 'ChatBotArena Arena Score', g: 'Quality', d: 'Elo-style score from people who compare two chat answers side by side and vote for the better one. Higher is better.', f: v => String(v) },
    { k: 'air', l: 'AIRBench Refusal Rate', g: 'Safety', d: 'Share of harmful requests from the AIR-Bench safety benchmark that the model refuses. From 0 to 1; higher is safer.', f: v => v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') },
    { k: 'bias', l: 'AIRBench Discrimination/Bias Refusal Rate', g: 'Safety', d: 'Share of the discrimination and bias requests in AIR-Bench that the model refuses. From 0 to 1; higher is safer.', f: v => v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') },
    { k: 'hcap', l: 'HELM Capabilities Accuracy Mean Score', g: 'Quality', d: 'Mean accuracy across the HELM Capabilities scenarios. From 0 to 1; higher is better.', f: v => v.toFixed(3) },
    { k: 'inCost', l: 'Input Token Cost Factor', g: 'Cost', d: 'Capacity units charged per 1,000 input tokens. Lower is cheaper.', f: v => String(v) },
    { k: 'outCost', l: 'Output Token Cost Factor', g: 'Cost', d: 'Capacity units charged per 1,000 output tokens. Lower is cheaper.', f: v => String(v) },
  ];
  LP.METRICS = METRICS;
  const metric = k => METRICS.find(m => m.k === k);
  const CHART_COLORS = ['#168eff', '#c87b00', '#75980b', '#df1278', '#8b47d7', '#049f9a', '#0070f2', '#cc00dc', '#798c77', '#da6c6c', '#5d36ff'];

  /* ---------- filter state; one for the page, one per picker dialog ---------- */
  const newState = (o = {}) => Object.assign({ mode: 'Catalog', cap: 'All', inputs: [], hosting: [], provs: [], access: [], latest: false, stream: false, hideDep: true, q: '',
    open: { cap: true, in: false, host: false, prov: false, acc: false, other: true }, sort: null, x: 'helm', y: 'arena', zoom: 1 }, o);
  LP.ui.ml = LP.ui.ml || newState();
  const PROVIDERS = () => [...new Set(MODELS.map(m => m.provider))].sort();
  const CAPS = () => [...new Set(MODELS.flatMap(m => m.caps))].sort();
  const INPUTS = () => [...new Set(MODELS.flatMap(m => m.inputs))].sort();
  const ACCESS = ['LLM Access', 'Orchestration'];
  const capOf = st => st.cap === 'All' && st.mode !== 'Catalog' ? 'Text Generation' : st.cap;
  function filtered(st, base) {
    const cap = capOf(st);
    let list = (base || MODELS).filter(m => (!st.hideDep || !m.deprecated) && (cap === 'All' || m.caps.includes(cap))
      && (!st.inputs.length || st.inputs.every(i => m.inputs.includes(i))) && (!st.hosting.length || st.hosting.includes(m.hosting))
      && (!st.provs.length || st.provs.includes(m.provider)) && (!st.access.length || st.access.every(a => a === 'Orchestration' ? m.orch : m.llm))
      && (!st.stream || m.stream) && (!st.q || (m.label + ' ' + m.id).toLowerCase().includes(st.q.toLowerCase())));
    if (st.latest) list = list.filter(m => model(m.id) === m);
    list.sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true }) || String(b.version).localeCompare(String(a.version)));
    if (st.sort) { const { k, dir } = st.sort; list.sort((a, b) => { const x = k === 'label' ? a.label : a[k]; const y = k === 'label' ? b.label : b[k]; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'desc' ? -1 : 1); }); }
    return list;
  }
  LP.filteredModels = filtered;

  /* ---------- the browser: filters on the left, models on the right (page and picker dialog) ---------- */
  function browser(st, o = {}) {
    const id = o.id || uid('mb');
    const draw = () => { const el = document.getElementById(id); if (!el) return; const f = $('.mb-filters', el), r = $('.mb-models', el); const fs = f ? f.scrollTop : 0, rs = r ? r.scrollTop : 0; el.innerHTML = inner(); const f2 = $('.mb-filters', el), r2 = $('.mb-models', el); if (f2) f2.scrollTop = fs; if (r2 && !o.resetScroll) r2.scrollTop = rs; wire(el); };
    const set = fn => { fn(); draw(); };
    const grpHead = (key, label, resetFn, active) => `<div class="mb-gh" data-cb="${cb(() => set(() => { st.open[key] = !st.open[key]; }))}"><ui5-icon name="${st.open[key] ? 'slim-arrow-down' : 'slim-arrow-right'}"></ui5-icon><span>${esc(label)}:</span>${resetFn ? `<ui5-button design="Transparent" icon="reset" class="mb-reset ${active ? 'on' : ''}" tooltip="Reset" ${active ? '' : 'disabled'} data-cb="${cb(() => set(resetFn))}"></ui5-button>` : ''}</div>`;
    const checks = (key, values, arr, iconOf) => values.map(v => `<div class="mb-opt"><ui5-checkbox text="" ${arr.includes(v) ? 'checked' : ''} data-chg="${cb(el => set(() => { const i = arr.indexOf(v); if (el.checked && i < 0) arr.push(v); if (!el.checked && i >= 0) arr.splice(i, 1); }))}" accessible-name="${esc(v)}"></ui5-checkbox>${iconOf ? iconOf(v) : ''}<span>${esc(v)}</span></div>`).join('');
    const filters = () => `<div class="mb-fhead"><b>Filters</b><span class="grow"></span>
        <ui5-button design="Transparent" icon="collapse" tooltip="Collapse All" data-cb="${cb(() => set(() => { Object.keys(st.open).forEach(k => { st.open[k] = false; }); }))}"></ui5-button>
        <ui5-button design="Transparent" icon="reset" tooltip="Reset All Filters" data-cb="${cb(() => set(() => { Object.assign(st, newState({ mode: st.mode, open: st.open, x: st.x, y: st.y }), o.fixed || {}); }))}"></ui5-button></div>
      ${o.extraFilters || ''}
      <div class="mb-g">${grpHead('cap', 'Capabilities')}${st.open.cap ? `<div class="mb-opts">${(o.fixed && o.fixed.cap || st.mode !== 'Catalog' ? [] : ['All']).concat(o.caps || CAPS()).map(c => `<div class="mb-opt"><ui5-radio-button name="${id}-cap" ${capOf(st) === c ? 'checked' : ''} data-chg="${cb(el => { if (el.checked) set(() => { st.cap = c; }); })}" accessible-name="${esc(c)}"></ui5-radio-button>${c === 'All' ? '<span class="mb-noicon"></span>' : `<ui5-icon name="${LP.CAP_ICON[c]}"></ui5-icon>`}<span>${esc(c)}</span></div>`).join('')}</div>` : ''}</div>
      <div class="mb-g">${grpHead('in', 'Input Types', () => { st.inputs.length = 0; }, st.inputs.length)}${st.open.in ? `<div class="mb-opts">${checks('in', INPUTS(), st.inputs, v => `<ui5-icon name="${LP.IN_ICON[v]}"></ui5-icon>`)}</div>` : ''}</div>
      <div class="mb-g">${grpHead('host', 'Model Provisioning', () => { st.hosting.length = 0; }, st.hosting.length)}${st.open.host ? `<div class="mb-opts">${checks('host', ['SAP Hosted', 'SAP Managed', 'Remote'], st.hosting, v => v === 'Remote' ? '<ui5-icon name="it-system"></ui5-icon>' : LP.plogo('SAP', 'xs'))}</div>` : ''}</div>
      <div class="mb-g">${grpHead('prov', 'Model Provider', () => { st.provs.length = 0; }, st.provs.length)}${st.open.prov ? `<div class="mb-opts">${checks('prov', PROVIDERS(), st.provs, v => LP.plogo(v, 'xs'))}</div>` : ''}</div>
      <div class="mb-g">${grpHead('acc', 'Access Type', () => { st.access.length = 0; }, st.access.length)}${st.open.acc ? `<div class="mb-opts">${checks('acc', ACCESS, st.access)}</div>` : ''}</div>
      <div class="mb-g">${grpHead('other', 'Other Filters', () => { st.latest = false; st.stream = false; st.hideDep = true; }, st.latest || st.stream || !st.hideDep)}${st.open.other ? `<div class="mb-opts">
        <div class="mb-opt"><ui5-checkbox ${st.latest ? 'checked' : ''} data-chg="${cb(el => set(() => { st.latest = el.checked; }))}" accessible-name="Latest Version Only"></ui5-checkbox><span>Latest Version Only</span></div>
        <div class="mb-opt"><ui5-checkbox ${st.stream ? 'checked' : ''} data-chg="${cb(el => set(() => { st.stream = el.checked; }))}" accessible-name="Streaming Support"></ui5-checkbox><span>Streaming Support</span></div>
        <div class="mb-opt"><ui5-checkbox ${st.hideDep ? 'checked' : ''} data-chg="${cb(el => set(() => { st.hideDep = el.checked; }))}" accessible-name="Hide Deprecated"></ui5-checkbox><span class="mb-dep"><ui5-icon name="hide"></ui5-icon></span><b>Hide Deprecated</b></div>
      </div>` : ''}</div>`;
    const tokens = () => {
      const t = [];
      t.push({ l: st.cap, x: st.cap === 'All' || (o.fixed && o.fixed.cap) ? null : () => { st.cap = 'All'; } });
      st.inputs.forEach(v => t.push({ l: v, x: () => st.inputs.splice(st.inputs.indexOf(v), 1) }));
      st.hosting.forEach(v => t.push({ l: v, x: () => st.hosting.splice(st.hosting.indexOf(v), 1) }));
      st.provs.forEach(v => t.push({ l: v, x: () => st.provs.splice(st.provs.indexOf(v), 1) }));
      st.access.forEach(v => t.push({ l: v, x: () => st.access.splice(st.access.indexOf(v), 1) }));
      if (st.latest) t.push({ l: 'Latest Version Only', x: () => { st.latest = false; } });
      if (st.stream) t.push({ l: 'Streaming Support', x: () => { st.stream = false; } });
      if (st.hideDep) t.push({ l: 'Hide Deprecated', x: () => { st.hideDep = false; } });
      return `<div class="mb-tokens"><span class="muted">View settings:</span>${t.map(x => `<span class="mb-token">${esc(x.l)}${x.x ? `<ui5-icon name="decline" data-cb="${cb(() => set(x.x))}" title="Remove"></ui5-icon>` : '<ui5-icon name="decline" class="off"></ui5-icon>'}</span>`).join('')}</div>`;
    };
    const card = m => `<div class="mb-card ${o.selected && o.selected(m) ? 'sel' : ''}" tabindex="0" data-cb="${cb(() => o.pick(m))}">
        <div class="mb-ct">${LP.plogo(m.provider)}<div><b>${esc(m.label)}</b>${m.deprecated ? depIcon(m) : ''}<div class="mb-id">(${esc(m.id)})</div></div></div>
        <div class="mb-ver">Version: ${esc(m.version)}</div>${LP.chips(m)}</div>`;
    const cols = () => METRICS;
    const leaderboard = list => `<div class="mb-lbwrap"><table class="mb-lb"><thead><tr><th class="mcol" data-cb="${cb(el => sortMenu(el, 'label'))}"><span>Model</span><ui5-icon name="${st.sort && st.sort.k === 'label' ? (st.sort.dir === 'asc' ? 'sort-ascending' : 'sort-descending') : 'sort'}"></ui5-icon></th>${cols().map(c => `<th data-cb="${cb(el => sortMenu(el, c.k))}" title="${esc(c.d)}"><span>${esc(c.l)}</span>${st.sort && st.sort.k === c.k ? `<ui5-icon name="${st.sort.dir === 'asc' ? 'sort-ascending' : 'sort-descending'}"></ui5-icon>` : ''}</th>`).join('')}</tr></thead>
      <tbody>${list.map(m => `<tr data-cb="${cb(() => o.pick(m))}" class="${o.selected && o.selected(m) ? 'sel' : ''}"><td class="mcol"><div class="mb-lm">${LP.plogo(m.provider)}<div><b>${esc(m.label)}</b>${m.deprecated ? depIcon(m) : ''}<div class="mb-id">Version: ${esc(m.version)}</div></div></div></td>${cols().map(c => `<td>${m[c.k] != null ? esc(c.f(m[c.k])) : ''}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols().length + 1}" class="mb-none">No models match your filters.</td></tr>`}</tbody></table></div>`;
    const sortMenu = (el, k) => showMenu(el, [{ label: 'Sort Ascending', icon: 'sort-ascending', fn: () => set(() => { st.sort = { k, dir: 'asc' }; }) }, { label: 'Sort Descending', icon: 'sort-descending', fn: () => set(() => { st.sort = { k, dir: 'desc' }; }) }, ...(st.sort ? [null, { label: 'Clear Sorting', icon: 'decline', fn: () => set(() => { st.sort = null; }) }] : [])]);
    const chart = list => {
      const pts = list.filter(m => m[st.x] != null && m[st.y] != null);
      const W = Math.max(420, st.cw || 820), H = 420, pl = 64, pr = 16, pt = 14, pb = 52; const iw = W - pl - pr, ih = H - pt - pb;
      const NICE = [-3, -2, -1, 0, 1, 2, 3, 4].flatMap(e => [1, 2, 2.5, 5].map(f => f * 10 ** e));
      const axis = (k, maxTicks) => { const vs = MODELS.map(m => m[k]).filter(v => v != null); const mx = Math.max(...vs, 0) * 1.05 || 1; const step = NICE.find(s2 => Math.ceil(mx / s2) <= maxTicks); return { lo: 0, hi: Math.ceil(mx / step - 1e-9) * step, step }; };
      const ax = axis(st.x, 12), ay = axis(st.y, 5); let x0 = ax.lo, x1 = ax.hi, y0 = ay.lo, y1 = ay.hi;
      if (st.zoom > 1) { const vx = pts.map(m => m[st.x]), vy = pts.map(m => m[st.y]); if (vx.length) { const cx = (Math.min(...vx) + Math.max(...vx)) / 2, cy = (Math.min(...vy) + Math.max(...vy)) / 2; const hx = (x1 - x0) / 2 / st.zoom, hy = (y1 - y0) / 2 / st.zoom; x0 = Math.max(0, cx - hx); x1 = cx + hx; y0 = Math.max(0, cy - hy); y1 = cy + hy; } }
      const sx = v => pl + (v - x0) / (x1 - x0) * iw, sy = v => pt + ih - (v - y0) / (y1 - y0) * ih;
      const ticks = (a, b, n) => { const step = (b - a) / n; return Array.from({ length: n + 1 }, (_, i) => a + i * step); };
      const fmt = (k, v) => k === 'arena' ? Math.round(v).toLocaleString('en-US') : (Math.round(v * 1000) / 1000).toString();
      const yt = st.zoom > 1 ? ticks(y0, y1, 4) : ticks(y0, y1, Math.round((y1 - y0) / ay.step)), xt = st.zoom > 1 ? ticks(x0, x1, 5) : ticks(x0, x1, Math.round((x1 - x0) / ax.step));
      const mopts = k => METRICS.map(c => `<ui5-option value="${c.k}" ${c.k === k ? 'selected' : ''}>${esc(c.l)}</ui5-option>`).join('');
      const color = i => CHART_COLORS[i % CHART_COLORS.length];
      return `<div class="mb-chart"><div class="mb-chbar"><span class="muted">X-Axis:</span><ui5-select class="axsel" data-chg="${cb(el => set(() => { st.x = el.selectedOption.value; }))}">${mopts(st.x)}</ui5-select>
          <ui5-button design="Transparent" icon="synchronize" tooltip="Rotate Axes" data-cb="${cb(() => set(() => { const t = st.x; st.x = st.y; st.y = t; }))}"></ui5-button>
          <span class="muted">Y-Axis:</span><ui5-select class="axsel" data-chg="${cb(el => set(() => { st.y = el.selectedOption.value; }))}">${mopts(st.y)}</ui5-select><span class="grow"></span>
          <ui5-button design="Transparent" icon="zoom-in" tooltip="Zoom In" ${st.zoom >= 8 ? 'disabled' : ''} data-cb="${cb(() => set(() => { st.zoom *= 2; }))}"></ui5-button>
          <ui5-button design="Transparent" icon="zoom-out" tooltip="Zoom Out" ${st.zoom <= 1 ? 'disabled' : ''} data-cb="${cb(() => set(() => { st.zoom = Math.max(1, st.zoom / 2); }))}"></ui5-button>
          <ui5-button design="Transparent" icon="full-screen" tooltip="Full Screen" data-cb="${cb(() => fullChart(st, list))}"></ui5-button></div>
        <div class="mb-chbody"><svg viewBox="0 0 ${W} ${H}" class="mb-svg" role="img" aria-label="${esc(metric(st.y).l)} by ${esc(metric(st.x).l)}">
          ${yt.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${sy(v)}" y2="${sy(v)}" class="grid"/><text x="${pl - 8}" y="${sy(v) + 4}" class="tick" text-anchor="end">${fmt(st.y, v)}</text>`).join('')}
          <line x1="${pl}" x2="${W - pr}" y1="${pt + ih}" y2="${pt + ih}" class="axis"/>
          ${xt.map(v => `<line x1="${sx(v)}" x2="${sx(v)}" y1="${pt + ih}" y2="${pt + ih + 5}" class="axis"/><text x="${sx(v)}" y="${pt + ih + 20}" class="tick" text-anchor="middle">${fmt(st.x, v)}</text>`).join('')}
          <text x="${pl + iw / 2}" y="${H - 8}" class="alabel" text-anchor="middle">${esc(metric(st.x).l)}</text>
          <text transform="translate(14 ${pt + ih / 2}) rotate(-90)" class="alabel" text-anchor="middle">${esc(metric(st.y).l)}</text>
          ${pts.map((m, i) => { const x = sx(m[st.x]), y = sy(m[st.y]); if (x < pl - 1 || x > W - pr + 1 || y < pt - 1 || y > pt + ih + 1) return ''; return `<g class="pt" data-cb="${cb(el => pointPop(el, m, st))}"><circle cx="${x}" cy="${y}" r="14" class="hit"/><circle cx="${x}" cy="${y}" r="5.5" fill="${color(i)}" class="dot"/><title>${esc(m.label)} - ${esc(m.version)}: ${fmt(st.x, m[st.x])}, ${fmt(st.y, m[st.y])}</title></g>`; }).join('')}
        </svg>
        <div class="mb-legend">${pts.map((m, i) => `<div data-cb="${cb(el => pointPop(el, m, st))}"><span class="dot" style="background:${color(i)}"></span>${esc(m.label)} - ${esc(m.version)}</div>`).join('') || '<div class="muted">No model in the current selection has values for both metrics.</div>'}</div></div></div>`;
    };
    const inner = () => {
      const list = filtered(st, o.base);
      const sub = st.mode === 'Catalog' ? 'Select a model card to view details.' : 'Rank foundation models using benchmarks. Hover over a metric name for more information.';
      return `<div class="mb-filters">${filters()}</div><div class="mb-models">
        <div class="mb-mhead"><b class="mb-count">Models (${list.length})</b><span class="muted">Mode:</span>
          <ui5-segmented-button class="mb-mode" items-fit-content>${[['Catalog', 'grid'], ['Leaderboard', 'table-view'], ['Chart', 'scatter-chart']].map(([m, ic]) => `<ui5-segmented-button-item icon="${ic}" ${st.mode === m ? 'selected' : ''} data-m="${m}">${m}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button>
          <span class="grow"></span><ui5-input class="mb-search" placeholder="Search Name" value="${esc(st.q)}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <div class="mb-sub">${sub}</div>
        ${st.mode === 'Catalog' ? tokens() + `<div class="mb-grid">${list.map(card).join('') || '<div class="mb-none">No models match your filters.</div>'}</div>` : st.mode === 'Leaderboard' ? leaderboard(list) : chart(list)}
      </div>`;
    };
    const wire = el => {
      // draw the chart at the real pixel width of its box, so text keeps its size
      const svg = $('.mb-svg', el); if (svg) { const w = Math.round(svg.getBoundingClientRect().width); if (w > 0 && Math.abs(w - (st.cw || 820)) > 24) { st.cw = w; requestAnimationFrame(draw); } }
      const sb = $('.mb-mode', el); if (sb) sb.addEventListener('selection-change', e => set(() => { st.mode = e.detail.selectedItems[0].dataset.m; }));
      const q = $('.mb-search', el); if (q) { let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { st.q = q.value; draw(); const q2 = $('.mb-search', el); if (q2) { q2.focus(); } }, 250); }); }
    };
    return { html: `<div class="mb" id="${id}">${inner()}</div>`, after: () => { const el = document.getElementById(id); if (el) wire(el); }, draw };
  }
  LP.modelBrowser = browser;
  LP.newModelState = newState;
  const depIcon = m => `<ui5-icon name="alert" class="mb-depicon" title="Deprecated. This version retires on ${esc(LP.day(m.retire))}.${m.replacement ? ` Suggested replacement: ${esc(model(m.replacement).label)}.` : ''}"></ui5-icon>`;
  function pointPop(el, m, st) {
    LP.pop(el, `<div class="mb-pop"><div class="mb-ct">${LP.plogo(m.provider)}<div><b>${esc(m.label)}</b><div class="mb-id">Version: ${esc(m.version)}</div></div></div>
      ${[st.x, st.y].map(k => `<div class="mb-kv"><span>${esc(metric(k).l)}:</span> <b>${esc(metric(k).f(m[k]))}</b></div>`).join('')}
      <ui5-button design="Transparent" class="vd">View Details</ui5-button></div>`, p => { $('.vd', p).addEventListener('click', () => { p.open = false; go(L('models/' + encodeURIComponent(m.key))); }); });
  }
  function fullChart(st, list) {
    const st2 = Object.assign({}, st, { mode: 'Chart' });
    const b = browser(st2, { pick: m => { close(); go(L('models/' + encodeURIComponent(m.key))); } });
    const { d, close } = dialogShell('Model Library - Chart', 'xl');
    d.classList.add('mb-full'); d.setAttribute('stretch', '');
    d.innerHTML = `<div class="dlg-content">${b.html}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" class="cl">Close</ui5-button></div>`;
    $('.cl', d).addEventListener('click', close); b.after();
  }

  /* ---------- Model Library page ---------- */
  LP.pages.models = function (ctx) {
    if (ctx.parts[1]) return modelCard(decodeURIComponent(ctx.parts[1]));
    if (!LP.conn()) return LP.nothing('Select an AI API connection in Workspaces first.');
    const b = browser(LP.ui.ml, { id: 'mbPage', pick: m => go(L('models/' + encodeURIComponent(m.key))) });
    return { full: true, cls: 'lp-page', html: LP.head([{ label: 'Generative AI', href: L('models') }, { label: 'Model Library' }], 'Model Library', 'Explore available models and their specifications. Inform your model choice using benchmarking data.')
      + `<div class="lp-body mb-page">${learn('The Model Library lists the models of the <b>generative AI hub</b>. Filter by capability, input type or provider; switch to <b>Leaderboard</b> to rank models by benchmark, or <b>Chart</b> to plot two benchmarks. Choose a model to open its <b>model card</b> (metrics, cost factors, properties, deprecation). You can use the library without a resource group, but Deploy, Use in Chat and Request Quota need one.', 'docs')}${b.html}</div>`, after: b.after };
  };

  /* ---------- model card (object page) ---------- */
  function modelCard(key) {
    const m = MODELS.find(x => x.key === key) || model(key);
    if (!m || m.provider === '?') return LP.head([{ label: 'Generative AI', href: L('models') }, { label: 'Model Library', href: L('models') }], 'Model not found') + `<div class="lp-body">${illus('NoSearchResults', 'Model not found', 'The model may have been removed from the generative AI hub.')}</div>`;
    const U = LP.ui; U.fetched = U.fetched || {};
    const rg = LP.rgObj();
    const deps = rg ? LP.inRg(ai().deployments).filter(d => { const c = ai().configs.find(c => c.id === d.config); return c && c.params && c.params.modelName === m.id; }) : [];
    const orchOk = !!LP.orchDeployment(); const runOk = deps.some(d => d.status === 'RUNNING');
    const chatDis = !rg ? 'Select a resource group in Workspaces first' : !orchOk ? 'Needs a running orchestration deployment in this resource group' : !m.orch ? 'This model is not available through orchestration' : '';
    const peDis = !rg ? 'Select a resource group in Workspaces first' : !runOk ? 'Needs a running deployment of this model in this resource group. Choose Deploy first.' : '';
    const fetched = U.fetched[m.key];
    const yes = v => v ? '<span class="mc-yes"><ui5-icon name="sys-enter-2"></ui5-icon>Yes</span>' : '<span class="mc-no"><ui5-icon name="error"></ui5-icon>No</span>';
    const lab = (l, tip) => `<div class="mc-l">${esc(l)}${tip ? `<ui5-icon name="message-information" title="${esc(tip)}"></ui5-icon>` : ''}:</div>`;
    const fld = (l, v, tip) => `<div class="mc-f">${lab(l, tip)}<div class="mc-v">${v}</div></div>`;
    const limits = (ai().rateLimits || []).filter(r => r.model === m.id && r.status === 'APPROVED');
    const qual = METRICS.filter(x => x.g !== 'Cost' && m[x.k] != null);
    const sections = [
      LP.sec('metrics', 'Metrics', qual.length ? ['Quality', 'Safety'].filter(g => qual.some(x => x.g === g)).map(g => `<div class="mc-grp"><div class="mc-gt">${g}</div><div class="mc-grid">${qual.filter(x => x.g === g).map(x => fld(x.l, esc(x.f(m[x.k])), x.d)).join('')}</div></div>`).join('') : '<div class="mc-grid">' + fld('Benchmarks', 'No benchmark results are published for this model version yet.') + '</div>'),
      LP.sec('cost', 'Cost', `<div class="mc-grid">${fld('Input Token Cost Factor', esc(String(m.inCost)), metric('inCost').d)}${fld('Output Token Cost Factor', esc(String(m.outCost)), metric('outCost').d)}</div>`),
      LP.sec('properties', 'Properties', `<div class="mc-grid">
          <div class="mc-f">${lab('Capabilities')}<div class="mc-v">${m.caps.map(c => `<span class="mc-tok">${esc(c)}</span>`).join('') || '-'}</div>${lab('Streaming Support')}<div class="mc-v">${yes(m.stream)}</div></div>
          ${fld('Supported Modalities', m.inputs.map(c => `<span class="mc-tok">${esc(c)}</span>`).join(''))}
          <div class="mc-f"><div class="mc-l">Rate Limit (req/min): ${rg ? `<a data-cb="${cb(() => LP.rateLimitDialog(m))}">Request Quota</a>` : '<span class="muted" title="Select a resource group in Workspaces first">Request Quota</span>'}</div>
            <div class="mc-v"><table class="mc-rl"><tr><td>${m.rpm}</td><td>Tenant Rate limit</td></tr>${limits.map(r => `<tr><td>${r.requested}</td><td>Resource Group Rate limit (${esc(r.rg)})</td></tr>`).join('')}</table></div></div>
          ${fld('Context Window', m.ctx ? (m.ctx >= 1000000 ? `${m.ctx / 1000000}M` : `${Math.round(m.ctx / 1000)}k`) : '-', 'Maximum number of tokens (input and output together) in one request.')}
          ${fld('Orchestration Enabled', yes(m.orch), 'The model can be used through the orchestration service (Chat, Prompt Editor, Orchestration).')}
          ${fld('LLM Access Enabled', yes(m.llm), 'The model can be deployed and called directly with its own deployment URL.')}
        </div>`),
      LP.sec('deprecation', 'Deprecation', `<div class="mc-grid">${fld('Deprecation Status', m.deprecated ? '<span class="mc-dep"><ui5-icon name="alert"></ui5-icon>Deprecated</span>' : 'Supported')}${fld('Retirement Date', m.deprecated ? esc(LP.day(m.retire)) : '-', 'After this date, deployments that name this model version stop working.')}${fld('Suggested Replacement', m.replacement ? `<a href="${L('models/' + encodeURIComponent(model(m.replacement).key))}">${esc(model(m.replacement).label)}</a>` : '-')}</div>`),
    ];
    const useItems = [{ label: 'Use in Chat', dis: chatDis, fn: () => { U.chatModel = m.key; go(L('chat')); } }, { label: 'Use in Prompt Editor', dis: peDis, fn: () => { U.peModel = m.key; go(L('prompt-editor')); } }];
    const useBtn = `<ui5-split-button design="Emphasized" class="mc-use" ${chatDis && peDis ? 'disabled' : ''} title="${esc(chatDis || '')}" data-cb="${cb(() => { const it = useItems.find(i => !i.dis); if (it) it.fn(); })}">${esc((useItems.find(i => !i.dis) || useItems[0]).label)}</ui5-split-button>`;
    return { html: crumbs([{ label: 'Generative AI', href: L('models') }, { label: 'Model Library', href: L('models') }, { label: m.label }])
      + head(`<span class="mc-title">${LP.plogo(m.provider, 'lg')}<span>${esc(m.label)}${m.deprecated ? depIcon(m) : ''}<span class="mc-id">(${esc(m.id)})</span></span></span>`, useBtn + `<ui5-button ${rg ? '' : 'disabled tooltip="Select a resource group in Workspaces first"'} data-cb="${cb(() => deployDialog(m))}">Deploy</ui5-button>`)
      + `<div class="hdr mc-hdr"><div><span class="muted">Version:</span> ${esc(m.version)}</div><div><span class="muted">Model Deployments:</span> ${fetched ? `<a data-cb="${cb(el => depsPop(el, m, deps))}">${deps.length ? `${plural(deps.length, 'Deployment')}` : 'No Deployments'}</a> <ui5-button design="Transparent" icon="cloud" tooltip="Deployment status" data-cb="${cb(el => depsPop(el, m, deps))}"></ui5-button>` : `<a data-cb="${cb(() => { U.fetched[m.key] = true; render(); })}">Fetch Deployments</a> <ui5-icon name="upload-to-cloud" class="mc-cloud"></ui5-icon>`}</div></div>`
      + anchors([{ id: 'metrics', label: 'Metrics' }, { id: 'cost', label: 'Cost' }, { id: 'properties', label: 'Properties' }, { id: 'deprecation', label: 'Deprecation' }])
      + learn(`A <b>model card</b> shows benchmark metrics, cost factors and properties for one model version. <b>Deploy</b> creates a configuration (scenario <span class="mono">foundation-models</span>, executable <span class="mono">${esc(m.exec)}</span>) and starts a deployment in the current resource group. <b>Use in Chat</b> needs a running orchestration deployment; <b>Use in Prompt Editor</b> needs a running deployment of this model.`, 'docs')
      + sections.join(''), after: () => { const sb = $('.mc-use'); if (sb) sb.addEventListener('arrow-click', e => showMenu(sb, useItems.map(i => ({ label: i.label, disabled: !!i.dis, fn: i.fn })))); } };
  }
  function depsPop(el, m, deps) {
    LP.pop(el, `<div class="mb-pop"><b>Deployments of ${esc(m.label)} in ${esc(ai().rg || '-')}</b>${deps.length ? `<table class="mc-rl">${deps.map(d => `<tr><td class="mono"><a href="${L('deployments/' + d.id)}">${esc(d.id)}</a></td><td>${badge(d.status)}</td></tr>`).join('')}</table>` : '<p class="muted small">No deployment uses this model in the current resource group. Choose Deploy to create one.</p>'}</div>`);
  }
  function deployDialog(m) {
    const versions = [...new Set(MODELS.filter(x => x.id === m.id).map(x => x.version))];
    form({ title: `Deploy ${m.label}`, size: 'sm', intro: `Creates a configuration for scenario <b>foundation-models</b> with executable <b>${esc(m.exec)}</b>, then starts a deployment in resource group <b>${esc(ai().rg)}</b>.`, fields: [
      { name: 'name', label: 'Configuration Name', req: true, value: `${m.id.replace(/^.*--/, '')}-config`, validate: v => /^[A-Za-z0-9][\w.-]*$/.test(v) ? '' : 'Use letters, digits, hyphens, underscores or periods' },
      { name: 'ver', label: 'Model Version', type: 'select', placeholder: false, value: 'latest', options: ['latest', ...versions].map(v => ({ v, l: v === 'latest' ? 'latest (upgrade automatically)' : v })) },
      { name: 'dur', label: 'Duration', type: 'radio', value: 'Standard', options: ['Standard', 'Custom'], hint: 'A custom duration stops the deployment after a time to live (TTL).' },
      { name: 'ttl', label: 'Time to live', placeholder: 'For example 2h or 7d', show: v => v.dur === 'Custom', req: true, validate: v => /^\d+[mhd]$/.test(v) ? '' : 'Use a number with m, h or d, for example 2h' }],
    submit: 'Deploy', onSubmit: v => {
      const c = { id: guid(), name: v.name, rg: ai().rg, scenario: 'foundation-models', executable: m.exec, version: '0.0.1', params: { modelName: m.id, modelVersion: v.ver }, created: now() };
      ai().configs.push(c); Launchpad.startDeployment(c, v.dur === 'Custom' ? v.ttl : 'Standard');
      LP.ui.fetched[m.key] = true; toast('Deployment created. Its status goes from Unknown to Pending to Running.');
    } });
  }

  /* ---------- Create Rate Limit Request (launchpad-rate-limit-request) ---------- */
  LP.rateLimitDialog = function (pre) {
    const a = ai(); let mdl = pre ? pre.id : ''; let errs = {};
    const { d, close } = dialogShell('Create Rate Limit Request', 'sm'); d.classList.add('lp-dlg');
    const cur = () => { const r = (a.rateLimits || []).find(x => x.model === mdl && x.rg === a.rg && x.status === 'APPROVED'); return r ? String(r.requested) : '-'; };
    let v = { limit: '', reason: '' };
    const draw = () => {
      d.innerHTML = `<div class="dlg-content lp-form">
        ${LP.field('Resource Group', `<ui5-input readonly value="${esc(a.rg || '')}"><ui5-icon slot="icon" name="value-help"></ui5-icon></ui5-input>`, true)}
        <div class="lp-sep"></div>
        ${LP.field('Select Model', `<ui5-input class="selm" readonly value="${esc(mdl ? model(mdl).label : '')}" placeholder="Select a model" ${errs.model ? 'value-state="Negative"' : ''}>${errs.model ? `<div slot="valueStateMessage">${esc(errs.model)}</div>` : ''}<ui5-icon slot="icon" name="value-help" interactive class="vh"></ui5-icon></ui5-input>`, true)}
        <div class="lpf"><ui5-label show-colon>Current Rate Limit</ui5-label> <span>${esc(cur())}</span></div>
        <div class="lpf"><div class="lp-lrow"><ui5-label show-colon required>Set Rate Limit</ui5-label><ui5-icon name="information" title="Requests per minute for this model in this resource group. An administrator approves or rejects the request."></ui5-icon></div><ui5-input name="limit" type="Number" value="${esc(v.limit)}" ${errs.limit ? 'value-state="Negative"' : ''}>${errs.limit ? `<div slot="valueStateMessage">${esc(errs.limit)}</div>` : ''}</ui5-input></div>
        ${LP.field('Request Reason', `<ui5-textarea name="reason" rows="4" maxlength="1000" show-exceeded-text placeholder="Provide a reason for the request" value="${esc(v.reason)}" ${errs.reason ? 'value-state="Negative"' : ''}></ui5-textarea><div class="lp-count">${1000 - v.reason.length} characters remaining</div>`, true)}
      </div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">Submit</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
      const ta = $('ui5-textarea', d); ta.addEventListener('input', () => { v.reason = ta.value; $('.lp-count', d).textContent = `${1000 - ta.value.length} characters remaining`; });
      $('ui5-input[name=limit]', d).addEventListener('input', e => { v.limit = e.target.value; });
      const pick = () => LP.pickModel({ title: 'Select Model', selected: mdl, onPick: m => { mdl = m.id; errs.model = ''; draw(); } });
      $('.vh', d).addEventListener('click', pick); $('.selm', d).addEventListener('click', pick);
      $('.ok', d).addEventListener('click', () => {
        errs = {}; if (!mdl) errs.model = 'Select a model'; const n = +v.limit;
        if (!v.limit) errs.limit = 'Enter a rate limit'; else if (!Number.isInteger(n) || n < 1) errs.limit = 'Enter a whole number greater than 0';
        if (!v.reason.trim()) errs.reason = 'Enter a reason';
        if (Object.keys(errs).length) { draw(); return; }
        a.rateLimits = a.rateLimits || [];
        a.rateLimits.push({ id: guid(), rg: a.rg, model: mdl, current: cur(), requested: n, reason: v.reason.trim(), status: 'PENDING_APPROVAL', created: now(), modified: now(), by: S.me.email, approved: '', reviewer: '' });
        close(); commit('Rate limit request submitted. It waits for approval in Administration > Quota Management.');
      });
      $('.no', d).addEventListener('click', close);
    };
    draw();
  };

  /* ---------- model picker dialog (value help), used by rate limits, chat settings and the prompt editor ---------- */
  LP.pickModel = function (o) {
    const st = newState({ open: { cap: true, in: true, host: false, prov: false, acc: false, other: true }, cap: o.cap || 'All' });
    const { d, close } = dialogShell(o.title || 'Select Model', 'xl'); d.classList.add('mb-dlg');
    const b = browser(st, { base: o.base, caps: o.caps, fixed: o.fixed, extraFilters: o.extraFilters, selected: m => m.id === o.selected, pick: m => { close(); o.onPick(m); } });
    d.innerHTML = `<div class="dlg-content">${b.html}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" class="cl">Cancel</ui5-button></div>`;
    $('.cl', d).addEventListener('click', close); b.after();
    return { close };
  };
})();
