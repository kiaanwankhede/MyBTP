/* SAP Integration Suite: the tab Policies of MCP servers and API artifacts: palette, canvas with the policy model and
   property sheet. It looks and works like the editor of integration flows (is-iflow.js) and uses the same style classes.
   The policies and their runtime are in is-mcp.js; the integration steps of API artifacts use IS.STEPS and IS.ifKit.
   Sources: SAP Help "Integrations and APIs" (Add Policies to an API Artifact, Authentication, Authorization, IP Filter,
   Quota, Surge Protection, API Validation, JSON and XML Threat Protection, Externalize Parameters, Consume a Reusable API
   Artifact, Enable CORS) and the pictures of SAP's tutorial teched-developer-garage-mcp-gateway. */
'use strict';
(function () {
  const IS = window.IS; const M = IS && IS.mcp; if (!M) return;
  const H = IS.H; const I = IS.I; const U = () => IS.ui; const ST = IS.STEPS; const POL = M.POL;
  const isStep = p => p.k === 'step' || p.k === 'direct';
  const isMcp = a => a.type === 'MCPServer';
  const polOf = (d, id) => d.policies.find(p => p.id === id);

  /* ---------- the order of the flow ----------
     Authentication is always the first step, policies come next, integration steps (API artifacts only) after them. */
  const span = (d, p) => { const n = d.policies.filter(x => !isStep(x)).length; return isStep(p) ? [n, d.policies.length] : [1, n]; };
  function place(d, p, i) {
    const [lo, hi] = span(d, p); const at = Math.max(lo, Math.min(i, hi)); d.policies.splice(at, 0, p);
    if (at !== i) toast(i < lo ? (isStep(p) ? 'Integration steps come after the policies.' : 'Authentication stays the first step.') : 'Policies come before the integration steps.');
  }
  const sel = () => U().pSel || null;
  const pickSel = s => { U().pSel = s; U().pTab = null; if (s && !U().pSheet) U().pSheet = 1; };
  // the position a new step gets: on the selected line, after the selected step, else at the end of its section
  const target = d => { const s = sel(); if (s && s.k === 'seq') return s.i; const i = s && s.k === 'pol' ? d.policies.findIndex(p => p.id === s.id) : -1; return i < 0 ? d.policies.length : i + 1; };
  function add(d, k) {
    const at = sel() ? target(d) : null; const [kind, step, type] = k.split(':'); const p = M.newPolicy(kind, d.policies, step); if (type) { p.cfg.type = type; p.name = p.cfg.name = M.freeName(type, d.policies); }
    const [, hi] = span(d, p); place(d, p, at === null ? hi : at); pickSel(kind === 'direct' ? { k: 'dr', id: p.id } : { k: 'pol', id: p.id }); render();
  }
  const canDrop = (a, d, p) => !(p.k === 'auth' || (isMcp(a) && p.k === 'authz' && d.policies.filter(x => x.k === 'authz').length < 2));
  function drop(a, d, p) { if (!canDrop(a, d, p)) return toast(`${M.polTitle(p)} is mandatory and can't be deleted.`); d.policies = d.policies.filter(x => x !== p); pickSel(null); render(); return undefined; }
  const copyP = p => { if (p.k === 'auth') return toast('An artifact has only one Authentication policy.'); U().pClip = M.copyOf(p); return toast(`${p.name} copied`); };
  function paste(a, d) {
    const c = U().pClip; if (!c) return toast('Copy a policy first.'); if (isMcp(a) && !(POL[c.k] || {}).mcp) return toast('MCP servers support traffic management policies and authorization only.');
    const p = Object.assign(M.copyOf(c), { id: 'p' + uid() }); p.name = M.freeName(String(c.name).replace(/ \d+$/, ''), d.policies); if (p.cfg) p.cfg.name = p.name; const [, hi] = span(d, p); place(d, p, sel() ? target(d) : hi); pickSel({ k: 'pol', id: p.id }); render(); return undefined;
  }

  /* ---------- palette ---------- */
  // key, icon, title, entries (as in IS.PALETTE), offered for MCP servers
  const polKeys = grp => Object.keys(POL).filter(k => POL[k].grp === grp);
  const GROUPS = [['traffic', 'performance', 'Traffic Management', polKeys('Traffic Management'), true], ['security', 'shield', 'Security', ['authz', 'auth', 'jsontp', 'xmltp', 'apival'], true]]
    .concat(IS.PALETTE.filter(g => ['mapping', 'transform', 'call', 'security', 'persistence', 'validator'].includes(g[0])).map(g => (g[0] === 'call' ? ['step-call', g[1], 'Call', [['External Call', ['direct']]], false]
      : [`step-${g[0]}`, g[0] === 'security' ? 'locked' : g[1], g[0] === 'security' ? 'Message-Level Security' : g[2], g[3].map(e => (Array.isArray(e) ? [e[0], e[1].map(x => 'step:' + x)] : 'step:' + e)), false])));
  const label = k => { const [kind, step, type] = k.split(':'); return kind === 'step' ? { t: type || ST[step].l, icon: ST[step].icon } : { t: POL[kind].t, icon: POL[kind].icon }; };
  const flat = l => l.flatMap(e => (Array.isArray(e) ? flat(e[1]) : [e]));
  const offered = (a, k) => k !== 'auth' && (!isMcp(a) || !!(POL[k] || {}).mcp) && !(k === 'direct' && a.data.source === 'reusable');
  const allSteps = a => GROUPS.flatMap(g => flat(g[3])).filter(k => offered(a, k));
  const item = (k, more = '') => { const l = label(k); return `<a class="if-pi ism-pi" data-k="${esc(k)}" ${more}>${I(l.icon)}<span>${esc(l.t)}</span></a>`; };
  function popover(el, title, html, wire) {
    $$('ui5-popover.ism-pop').forEach(x => x.remove()); const pop = document.createElement('ui5-popover'); pop.className = 'if-pop ism-pop'; pop.setAttribute('placement', 'Bottom'); if (title) pop.setAttribute('header-text', title); pop.innerHTML = html;
    document.body.appendChild(pop); wire(pop); pop.opener = el; pop.open = true; pop.addEventListener('close', () => pop.remove()); return pop;
  }
  // a menu with sub menus; entries that the artifact does not support are greyed out
  function groupMenu(el, a, d, g) {
    popover(el, g[2], '', pop => { const draw = (list, back) => { pop.innerHTML = `${back ? `<a class="if-pi back" data-back="1">${I('slim-arrow-left')}<span>${esc(back)}</span></a>` : ''}${list.map((e, i) => (Array.isArray(e) ? `<a class="if-pi" data-sub="${i}">${I(label(e[1][0]).icon)}<span>${esc(e[0])}</span>${I('slim-arrow-right', 'if-pir')}</a>` : item(e, offered(a, e) ? '' : 'data-off="1"'))).join('')}`;
      $$('.if-pi', pop).forEach(x => x.addEventListener('click', () => { if (x.dataset.back) return draw(g[3]); if (x.dataset.sub !== undefined) return draw(list[+x.dataset.sub][1], list[+x.dataset.sub][0]); if (x.dataset.off) return toast(x.dataset.k === 'auth' ? 'The artifact already has its Authentication policy.' : 'Not available for this artifact.'); pop.open = false; add(d, x.dataset.k); return undefined; })); }; draw(g[3]); });
  }
  // the + of a selected line or step: recommended steps, all steps, search
  function addStep(el, a, d) {
    let tab = 'Recommended Steps'; let q = ''; const rec = ['surge', 'quota', 'ip'].concat(isMcp(a) ? [] : ['apival', 'jsontp', 'step:contentModifier']);
    const body = () => { const hit = k => label(k).t.toLowerCase().includes(q); if (tab === 'Recommended Steps' && !q) return rec.map(k => item(k)).join(''); return GROUPS.map(g => { const l = flat(g[3]).filter(k => offered(a, k) && (!q || hit(k))); return l.length ? `<div class="ism-pgr">${esc(g[2])}</div>${l.map(k => item(k)).join('')}` : ''; }).join('') || '<div class="is-empty">No steps found</div>'; };
    popover(el, 'Add Flow Step', `<div class="is-tabs ism-ptabs">${['Recommended Steps', 'All Steps'].map(t => `<a data-t="${t}">${t}</a>`).join('')}</div><ui5-input class="ism-pq" placeholder="Search" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><div class="ism-plist"></div>`, pop => {
      const draw = () => { $$('.ism-ptabs a', pop).forEach(x => x.classList.toggle('on', x.dataset.t === tab)); $('.ism-plist', pop).innerHTML = body(); $$('.ism-plist .ism-pi', pop).forEach(x => x.addEventListener('click', () => { pop.open = false; add(d, x.dataset.k); })); };
      $$('.ism-ptabs a', pop).forEach(x => x.addEventListener('click', () => { tab = x.dataset.t; draw(); })); $('.ism-pq', pop).addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); draw(); }); draw(); });
  }
  function palette(a, edit) {
    const b = (k, icon, title, on) => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(title)}" ${on ? '' : 'disabled'} class="if-pal" id="ismPal-${k}" data-pal="${k}"></ui5-button>`;
    return `<div class="if-palette" id="ismPalette">${b('copy', 'copy', 'Copy', true)}${b('paste', 'paste', 'Paste', edit)}<span class="if-sep"></span>${GROUPS.map((g, i) => `${i === 2 ? '<span class="if-sep"></span>' : ''}${b(g[0], g[1], g[2], edit && (g[4] || !isMcp(a)))}`).join('')}<span class="if-sep"></span><ui5-input id="ismPalQ" placeholder="${edit ? 'Search and Add a Step' : 'Search Step'}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>`;
  }

  /* ---------- canvas ---------- */
  const TW = 104, TH = 62, GAP = 64, EV = 36; // size of a step, distance between steps, size of an event
  // the adapters at both ends: [name of the sender adapter, name of the receiver adapter]
  const ADAPT = (a, d) => [isMcp(a) ? 'MCP' : { SOAP: 'SOAP', ODATA: 'ODATA' }[d.stype] || 'HTTPS', { rfc: 'RFC', remote: 'MCP' }[d.source] || { SOAP: 'SOAP', ODATA: 'ODATA' }[d.stype] || 'HTTP'];
  function layout(a, d) {
    const reuse = d.source === 'reusable'; const g = { reuse, px: reuse ? 20 : 196, y: 24 }; const x0 = g.px + 176; g.cx = g.px + 92; g.row = g.y + 52; g.sy = g.y + 167; g.ey = g.y + 235; g.ry = g.y + 303;
    g.tasks = d.policies.map((p, i) => ({ p, x: x0 + i * (TW + GAP), y: g.row })); const last = g.tasks.length ? g.tasks[g.tasks.length - 1].x + TW : x0 - GAP; g.rx = last + 56; g.rt = g.sy - TH / 2; g.pw = (reuse ? last + 40 : g.rx + TW + 28) - g.px;
    g.esp = !isMcp(a); g.ph = 340 + (g.esp ? 116 : 0); g.tx = g.px + g.pw + 102; g.dirs = g.tasks.filter(t => t.p.k === 'direct'); g.w = (reuse ? g.px + g.pw : g.tx + TW) + 160; g.h = g.y + g.ph + (g.dirs.length ? 190 : 0) + 30; return g;
  }
  const ICON = { snd: 'it-system' };
  function canvas(a, d, edit) {
    const g = layout(a, d); const z = U().pZoom || 1; const s = sel() || {}; const on = (k, id) => s.k === k && (id === undefined || s.id === id); const [sa, ra] = ADAPT(a, d); const mid = g.row + TH / 2; let svg = ''; let html = '';
    // sequence flow: lines with a corner go through the middle between the two steps
    const seq = (i, x1, y1, x2, y2) => { const mx = (x1 + x2) / 2; const v = y2 > y1 ? 1 : -1; const c = y1 === y2 ? `M${x1},${y1} L${x2},${y2}` : `M${x1},${y1} L${mx - 8},${y1} Q${mx},${y1} ${mx},${y1 + 8 * v} L${mx},${y2 - 8 * v} Q${mx},${y2} ${mx + 8},${y2} L${x2},${y2}`; const o = s.k === 'seq' && s.i === i;
      svg += `<path d="${c}" class="if-seq ${o ? 'sel' : ''}" marker-end="url(#ismArrow)"/><path d="${c}" class="if-seqhit" data-seq="${i}"/>`;
      if (o && edit) html += `<div class="if-ctx" style="left:${mx - 14}px;top:${Math.min(y1, y2) - 34}px"><a data-act="add" id="ismLineAdd" title="Add Flow Step">${I('add')}</a></div>`; };
    const dash = (k, path, x, y, t, id = '') => { svg += `<path d="${path}" class="if-msg ${on(k, id || undefined) ? 'sel' : ''}" marker-end="url(#ismArrow)" marker-start="url(#ismDot)" data-line="${k}" data-id="${id}"/><path d="${path}" class="if-msghit" data-line="${k}" data-id="${id}"/><text x="${x}" y="${y}" text-anchor="middle" class="if-chl ${on(k, id || undefined) ? 'sel' : ''}" data-line="${k}" data-id="${id}">${esc(t)}</text>`; };
    const part = (k, x, y, name, h = 144, id = '') => `<div class="if-part ${on(k, id || undefined) ? 'sel' : ''}" data-part="${k}" data-id="${id}" style="left:${x}px;top:${y}px;width:${TW}px;height:${h}px"><div class="if-pth">${I(ICON.snd)}<span title="${esc(name)}">${esc(name)}</span></div></div>`;
    const xs = [g.cx + EV / 2].concat(g.tasks.map(t => t.x + TW)); g.tasks.forEach((t, i) => seq(i, xs[i], i ? mid : g.sy, t.x, mid));
    html += `<div class="if-pool ip ${on('pool') ? 'sel' : ''}" data-node="pool" style="left:${g.px}px;top:${g.y}px;width:${g.pw}px;height:${g.ph}px"><div class="if-ph"><img src="img/logo.svg" alt="" class="if-sap"><span>Policy Model</span></div>${g.esp ? `<div class="if-esp" style="left:20px;top:352px;width:${Math.min(330, g.pw - 40)}px;height:88px"><span>Exception Subprocess 1</span><div class="if-node ev start" style="left:28px;top:32px;width:32px;height:32px">${I('error')}</div><i></i><div class="if-node ev end" style="left:240px;top:32px;width:32px;height:32px">${I('email')}</div></div>` : ''}</div>`;
    const ev = (k, y, t, cls) => `<div class="if-node ev ${cls} ${on(k) ? 'sel' : ''}" data-node="${k}" style="left:${g.cx - EV / 2}px;top:${y - EV / 2}px;width:${EV}px;height:${EV}px">${I('email')}<label>${t}</label></div>`; html += ev('start', g.sy, 'Start', 'start') + ev('end', g.ey, 'End', 'end');
    g.tasks.forEach(t => { const o = on('pol', t.p.id); html += `<div class="if-node task ism-pol ${o ? 'sel' : ''}" data-node="pol" data-id="${esc(t.p.id)}" data-pol="${esc(t.p.name)}" style="left:${t.x}px;top:${t.y}px;width:${TW}px;height:${TH}px">${I(M.polIcon(t.p), 'if-ti')}<span>${esc(t.p.name)}</span></div>`;
      if (o) { const ic = (k, i, tt) => `<a data-act="${k}" title="${tt}">${I(i)}</a>`; html += `<div class="if-ctx" style="left:${t.x + TW + 6}px;top:${t.y - 6}px">${ic('info', 'hint', 'Information')}${edit ? ic('add', 'add', 'Add Flow Step') : ''}${t.p.k === 'auth' ? '' : ic('copy', 'copy', 'Copy')}${edit && t.p.k === 'step' && ST[t.p.t].script ? ic('script', 'syntax', 'Open script') : ''}${edit && U().pClip ? ic('paste', 'paste', 'Paste') : ''}${edit && canDrop(a, d, t.p) ? ic('delete', 'delete', 'Delete') : ''}</div>`; } });
    if (g.reuse) { seqEnd(); } else {
      seq(g.tasks.length, xs[g.tasks.length], g.tasks.length ? mid : g.sy, g.rx, g.sy); html += `<div class="if-node task ${on('rr') ? 'sel' : ''}" data-node="rr" style="left:${g.rx}px;top:${g.rt}px;width:${TW}px;height:${TH}px">${I('response', 'if-ti')}<span>Request Reply</span></div>`;
      const bx = g.rx + TW / 2; svg += `<path d="M${bx},${g.rt + TH} L${bx},${g.ry - 10} Q${bx},${g.ry} ${bx - 10},${g.ry} L${g.cx + 10},${g.ry} Q${g.cx},${g.ry} ${g.cx},${g.ry - 10} L${g.cx},${g.ey + EV / 2 + 22}" class="if-seq"/><path d="M${g.cx},${g.ey + EV / 2 + 6} L${g.cx},${g.ey + EV / 2 + 2}" class="if-seq" marker-end="url(#ismArrow)"/>`;
      const ax = 20 + TW; dash('snd', `M${ax},${g.sy} L${g.cx - EV / 2},${g.sy}`, (ax + g.cx) / 2, g.sy + 16, sa); svg += `<path d="M${g.cx - EV / 2},${g.ey - 4} L${ax},${g.sy + 3}" class="if-msg" marker-end="url(#ismArrow)" marker-start="url(#ismDot)"/>`;
      dash('rcv', `M${g.rx + TW},${g.sy} L${g.tx},${g.sy}`, (g.rx + TW + g.tx) / 2 + 8, g.sy + 16, ra); html += part('agent', 20, g.y + 92, isMcp(a) ? 'Agent' : 'Client') + part('target', g.tx, g.y + 92, 'Target');
    }
    // a reusable API: the last step leads back to the end event
    function seqEnd() { const lx = xs[g.tasks.length]; svg += `<path d="M${lx},${mid} L${lx + 10},${mid} Q${lx + 20},${mid} ${lx + 20},${mid + 10} L${lx + 20},${g.ry - 10} Q${lx + 20},${g.ry} ${lx + 10},${g.ry} L${g.cx + 10},${g.ry} Q${g.cx},${g.ry} ${g.cx},${g.ry - 10} L${g.cx},${g.ey + EV / 2 + 2}" class="if-seq" marker-end="url(#ismArrow)"/>`; }
    // each Request Reply with API Direct has its own receiver below the policy model
    g.dirs.forEach((t, i) => { const y = g.y + g.ph + 60; const x = t.x + TW / 2; dash('dr', `M${x},${t.y + TH} L${x},${y}`, x + 40, y - 14, 'API Direct', t.p.id); html += part('dt', t.x, y, `Receiver${i ? i + 1 : ''}`, 96, t.p.id); });
    return `<div class="if-cvw"><div class="if-canvas" id="ismCanvas"><div class="if-zoom" style="transform:scale(${z});width:${g.w}px;height:${g.h}px"><svg class="if-svg" width="${g.w}" height="${g.h}"><defs><marker id="ismArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#4c6a8c"/></marker><marker id="ismDot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7"><circle cx="5" cy="5" r="4" fill="#fff" stroke="#4c6a8c" stroke-width="1.3"/></marker></defs>${svg}</svg>${html}</div>
      </div><div class="if-nav">${['slim-arrow-up', 'slim-arrow-left', 'slim-arrow-right', 'slim-arrow-down'].map(i => `<a data-pan="${i}">${I(i)}</a>`).join('')}<b></b></div><div class="if-zbtn"><a id="ismZoomIn" title="Zoom In">${I('zoom-in')}</a><a id="ismZoomOut" title="Zoom Out">${I('zoom-out')}</a><span>${Math.round(z * 100)}%</span></div></div>`;
  }

  /* ---------- fields of the property sheet ---------- */
  const row = (l, html, o = {}) => `<div class="if-fr"><ui5-label ${o.req ? 'required' : ''} show-colon wrapping-type="Normal">${esc(l)}</ui5-label>${html}</div>`;
  const ro = (v, id) => `<span class="ism-ro" ${id ? `id="${id}"` : ''}>${v === '' || v === null || v === undefined ? '&nbsp;' : esc(v)}</span>`;
  const yes = v => ro(v ? 'Yes' : 'No');
  // Externalize: a value becomes a parameter that Configure can change without editing the artifact. exts = fields of the open sheet that allow it
  let exts = [];
  function externalize(d) {
    const rows = exts.slice(); const cur = rows.map(r => M.extOf(r.o[r.k])); const val = rows.map((r, i) => String((cur[i] ? ((d.ext || {})[cur[i]] || {}).def : r.o[r.k]) ?? '')); const { d: dl, close } = dialogShell('Externalization Editor', 'wide');
    dl.innerHTML = `<div class="dlg-content"><p>Write a parameter name in double braces, for example {{Calls}}, to externalize an attribute. Without a name, the value stays in the artifact.</p><table class="is-tbl" id="ismExtEd"><tr><th>Attribute</th><th>Parameter</th><th>Default Value</th></tr>${rows.map((r, i) => `<tr data-k="${esc(r.k)}"><td>${esc(r.l)}</td><td><ui5-input class="ism-exp" value="${cur[i] ? `{{${esc(cur[i])}}}` : ''}" placeholder="{{${esc(r.l.replace(/\([^)]*\)/g, '').replace(/[^A-Za-z0-9]+/g, ''))}}}"></ui5-input></td><td>${r.list ? `<ui5-select class="ism-exv">${r.list.map(([v, t]) => `<ui5-option value="${esc(v)}" ${String(v) === val[i] ? 'selected' : ''}>${esc(t)}</ui5-option>`).join('')}</ui5-select>` : `<ui5-input class="ism-exv" ${r.num ? 'type="Number"' : ''} value="${esc(val[i])}"></ui5-input>`}</td></tr>`).join('')}</table><div id="ismExtMsg"></div></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="ismExtOk">OK</ui5-button><ui5-button design="Transparent" id="ismExtNo">Cancel</ui5-button></div>`;
    $('#ismExtNo', dl).addEventListener('click', close);
    $('#ismExtOk', dl).addEventListener('click', () => {
      const names = $$('.ism-exp', dl).map(x => x.value.trim()); const defs = $$('.ism-exv', dl).map(x => (x.selectedOption ? x.selectedOption.getAttribute('value') : x.value)); const bad = names.find(n => n && !/^\{\{\s*[\w.-]+\s*\}\}$/.test(n)); const say = t => { $('#ismExtMsg', dl).innerHTML = `<ui5-message-strip design="Negative" hide-close-button>${esc(t)}</ui5-message-strip>`; };
      if (bad) return say(`${bad} is not a parameter. Use letters, digits, periods, hyphens and underscores in double braces.`); const key = n => n.replace(/[{}\s]/g, ''); const two = names.findIndex((n, i) => n && names.some((m, j) => j < i && m && key(m) === key(n) && defs[j] !== defs[i])); if (two >= 0) return say(`The parameter ${key(names[two])} can have only one default value.`);
      rows.forEach((r, i) => { if (names[i]) { d.ext = d.ext || {}; d.ext[key(names[i])] = { def: defs[i] }; r.o[r.k] = `{{${key(names[i])}}}`; } else r.o[r.k] = r.num && defs[i] !== '' ? +defs[i] : defs[i]; }); close(); render(); return undefined; });
  }
  // one setting: x = {edit, req, ext: can be externalized, o: list of values, num, ph, id, on(value), err(value): text of an error}
  const flag = (el, e) => { el.valueState = e ? 'Negative' : 'None'; const m = el.querySelector('[slot="valueStateMessage"]'); if (m) m.textContent = e; };
  function set(d, o, k, l, x) {
    const v = o[k]; const id = x.id || `ismP-${k}`; const list = x.o && (Array.isArray(x.o) ? x.o.map(y => [y, y]) : Object.entries(x.o)); const ex = x.ext ? M.extOf(v) : '';
    if (!x.edit) return row(l, ro(ex ? v : list ? (list.find(y => y[0] === v) || [0, v])[1] : v, id), x);
    if (x.ext) exts.push({ o, k, l, list, num: x.num });
    const inp = ex ? `<ui5-input id="${id}" value="${esc(v)}" readonly></ui5-input>` : list ? `<ui5-select id="${id}" data-chg="${cb(el => { o[k] = el.selectedOption.getAttribute('value'); render(); })}">${list.map(([ov, ol]) => `<ui5-option value="${esc(ov)}" ${String(v) === String(ov) ? 'selected' : ''}>${esc(ol)}</ui5-option>`).join('')}</ui5-select>`
      : `<ui5-input id="${id}" value="${esc(v === undefined ? '' : v)}" ${x.num ? 'type="Number"' : ''} placeholder="${esc(x.ph || '')}" ${x.err && x.err(v || '') ? 'value-state="Negative"' : ''} data-inp="${cb(el => { o[k] = x.num && el.value !== '' ? +el.value : el.value; if (x.on) x.on(el.value); if (x.err) flag(el, x.err(el.value)); counts(); })}">${x.err ? `<div slot="valueStateMessage">${esc(x.err(v || ''))}</div>` : ''}</ui5-input>`;
    return row(l, `<div class="if-res">${inp}</div>`, x);
  }
  const check = (o, k, l, x) => row(l, x.edit ? `<ui5-checkbox id="${x.id || `ismP-${k}`}" ${o[k] ? 'checked' : ''} data-chg="${cb(el => { o[k] = el.checked; if (x.re) render(); else counts(); })}"></ui5-checkbox>` : yes(o[k]), x);
  // several values of a fixed list
  const multi = (l, id, opts, vals, x, fn) => row(l, x.edit ? `<ui5-multi-combobox id="${id}" class="ism-mcb" data-set="${cb(fn)}" placeholder="Select">${opts.map(([v, t]) => `<ui5-mcb-item text="${esc(t)}" data-v="${esc(v)}" ${vals.includes(v) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>` : `<span class="ism-ro" id="${id}">${vals.map(v => `<span class="ism-tok">${esc((opts.find(o => o[0] === v) || [0, v])[1])}</span>`).join('') || '&nbsp;'}</span>`, x);
  // free texts as tokens: Enter adds one
  const tokens = (l, id, vals, x) => row(l, x.edit ? `<div class="ism-toks">${vals.map((v, i) => `<ui5-tag design="Information" class="ism-scope" data-v="${esc(v)}">${esc(v)} <ui5-icon name="decline" class="ism-x" title="Remove" data-cb="${cb(() => { vals.splice(i, 1); render(); })}"></ui5-icon></ui5-tag>`).join('')}<ui5-input id="${id}" placeholder="Enter a value and press Enter" data-enter="${cb(el => { const v = el.value.trim(); if (v && !vals.includes(v)) { vals.push(v); render(); } })}"></ui5-input></div>` : `<span class="ism-ro" id="${id}">${vals.map(v => `<span class="ism-tok">${esc(v)}</span>`).join('') || '&nbsp;'}</span>`, x);
  const note = html => `<div class="ism-note">${html}</div>`;
  M.fld = { row, ro, set, check, multi, tokens, note }; // the pages of MCP servers and APIs use the same fields

  /* ---------- settings of the policies ---------- */
  const TYPES = [['basic', 'Basic'], ['cert', 'Client Certificate'], ['oauth', 'OAuth']];
  const UNITS = ['second', 'minute', 'hour', 'day', 'week', 'month'];
  const IPH = ['X-Forwarded-For', 'CF-Connecting-IP', 'True-Client-IP', 'X-Real-IP'];
  const VIEW = {
    auth(p, d, x, a) {
      const o = p.oidc; const inh = d.source === 'api' && isMcp(a); if (inh) x = Object.assign({}, x, { edit: false });
      return `${inh ? note(`<ui5-message-strip design="Information" hide-close-button>The authentication comes from the API <b>${esc((IS.art(d.api) || {}).name || '')}</b>. When it changes there, choose Synchronize in the edit mode of this MCP server.</ui5-message-strip>`) : ''}
        ${row('External OAuth (OIDC)', x.edit ? `<ui5-checkbox id="ismOidc" ${o.on ? 'checked' : ''} data-chg="${cb(el => { o.on = el.checked; render(); })}"></ui5-checkbox>` : yes(o.on))}
        ${o.on ? row('Configuration Type', x.edit ? '<ui5-select id="ismOidcType"><ui5-option>Well Known URL</ui5-option></ui5-select>' : ro('Well Known URL'), { req: true }) + set(d, o, 'url', 'Well Known URL', Object.assign({ req: true, ph: 'https://idp.example.com/.well-known/openid-configuration', id: 'ismP-wk' }, x)) + set(d, o, 'aud', 'Audience', Object.assign({ id: 'ismP-aud' }, x)) + set(d, o, 'cid', 'ClientID Key', Object.assign({ req: true, ph: '${authn.oidc.jwt.appid}', id: 'ismP-cid' }, x)) + set(d, o, 'ui', 'UserInfo Key', Object.assign({ ph: '${authn.oidc.userinfo.email}', id: 'ismP-ui' }, x)) + note(learn('The runtime reads the signing keys from the well-known document and checks each token with them. The ClientID Key names the claim that holds the client ID; the Authorization policy looks up the developer key with it. Practice identity provider: <span class="mono">https://id.acme.practice.example/.well-known/openid-configuration</span>.', 'docs'))
          : multi('Type', 'ismAuthTypes', TYPES, p.types, Object.assign({ req: true }, x), v => { p.types = v; counts(); }) + (isMcp(a) && !inh ? note('<p class="small muted">Agents sign in to an MCP server with OAuth access tokens. Basic and client certificate alone are not enough.</p>') : '')}`;
    },
    authz: (p, d, x, a) => `${set(d, p, 'mode', 'Authorization Type', Object.assign({ req: true, ext: true, o: M.AZ, id: 'ismAzMode' }, x))}${set(d, p, 'scopeKey', 'Scope Key', Object.assign({ req: true, ext: true }, x))}${p.mode === 'key' ? '' : tokens('Scope', 'ismScopeIn', p.scopes, x)}${isMcp(a) ? '' : check(p, 'trustMcp', 'Trust Upstream MCP Authorization', Object.assign({ id: 'ismTrust' }, x))}
      ${note(`<p class="small muted">${isMcp(a) ? 'Credentials from the Developer Hub carry a developer key; tokens of a Process Integration Runtime instance carry scopes.' : 'Trust Upstream MCP Authorization: calls of an MCP server that was built on this API are not checked again.'}</p>`)}`,
    surge: (p, d, x) => set(d, p, 'onError', 'On Error', Object.assign({ o: ['Abort', 'Continue'] }, x)) + set(d, p, 'calls', 'Calls', Object.assign({ req: true, ext: true, num: true }, x)) + set(d, p, 'dur', 'Duration', Object.assign({ req: true, ext: true, num: true }, x)) + set(d, p, 'unit', 'Duration Unit', Object.assign({ ext: true, o: ['seconds', 'milliseconds'] }, x)) + note('<p class="small muted">200 milliseconds to 10 seconds. Every HTTP request counts, also the requests a client sends while it connects.</p>'),
    quota: (p, d, x) => set(d, p, 'onError', 'On Error', Object.assign({ o: ['Abort', 'Continue'] }, x)) + set(d, p, 'mode', 'Mode', Object.assign({ o: ['Calendar', 'Dynamic', 'Fixed'] }, x)) + (p.mode === 'Dynamic' ? '' : set(d, p, 'start', 'Start Time (UTC)', Object.assign({ req: true, ph: 'yyyy-MM-dd HH:mm:ss' }, x))) + set(d, p, 'calls', 'Calls', Object.assign({ req: true, ext: true, num: true }, x)) + set(d, p, 'dur', 'Duration', Object.assign({ req: true, ext: true, num: true }, x)) + set(d, p, 'unit', 'Duration Unit', Object.assign({ ext: true, o: UNITS }, x)) + set(d, p, 'ident', 'Quota Identifier', Object.assign({ req: true, ph: '${context.authn.getClientID()}' }, x))
      + note(`<p class="small muted">${{ Calendar: 'Calendar: the windows follow the calendar, for example each full hour or each month from its first day.', Dynamic: 'Dynamic: the window of a client starts with its first call.', Fixed: 'Fixed: the windows follow each other from the start time on.' }[p.mode]} The identifier decides who shares a counter: with the client ID each subscription has its own.</p>`),
    ip: (p, d, x) => { if (x.edit) p.rules.forEach((r, i) => exts.push({ o: r, k: 'ip', l: `IP Address ${i + 1}` })); return `${set(d, p, 'onError', 'On Error', Object.assign({ o: ['Abort', 'Continue'] }, x))}<div class="if-tblw"><div class="is-ctb"><b>Rules:</b><span class="grow"></span>${x.edit ? `<ui5-button design="Emphasized" id="ismIpAdd" data-cb="${cb(() => { p.rules.push({ act: 'Allow', ip: '' }); render(); })}">Add</ui5-button>` : ''}</div><table class="is-tbl" id="ismIpTbl"><tr><th>Action</th><th>IP Address (CIDR)</th><th></th></tr>${p.rules.map((r, i) => `<tr><td>${x.edit ? `<ui5-select data-chg="${cb(el => { r.act = el.selectedOption.getAttribute('value'); counts(); })}">${['Allow', 'Deny'].map(o => `<ui5-option value="${o}" ${r.act === o ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select>` : esc(r.act)}</td><td>${x.edit ? `<ui5-input class="ism-ip" value="${esc(r.ip)}" placeholder="198.51.100.0/24" data-inp="${cb(el => { r.ip = el.value.trim(); counts(); })}"></ui5-input>` : `<span class="mono">${esc(r.ip)}</span>`}</td><td>${x.edit ? `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { p.rules.splice(i, 1); render(); })}"></ui5-button>` : ''}</td></tr>`).join('') || `<tr><td colspan="3" class="is-empty">No rules${x.edit ? '. Choose Add.' : ''}</td></tr>`}</table></div>
      ${set(d, p, 'def', 'Default Rule', Object.assign({ o: ['Allow', 'Deny'] }, x))}${multi('Allow Headers', 'ismIpHdrs', IPH.map(h => [h, h]), p.hdrs, x, v => { p.hdrs = v; counts(); })}${note(`<p class="small muted">The first rule that matches the address of the caller decides; the default rule applies when none matches. Your practice calls come from ${M.IPS.curl} (curl, MCP Inspector) and ${M.IPS['api-client']} (API Client), agents from ${M.IPS.agent}.</p>`)}`; },
    apival: (p, d, x) => set(d, p, 'onError', 'On Error', Object.assign({ o: ['Abort', 'Continue'] }, x)) + check(p, 'body', 'Payload', x) + check(p, 'query', 'Query Parameters', x) + check(p, 'hdr', 'Headers', x) + note('<p class="small muted">Compares each request with the API specification.</p>'),
    limits: (p, d, x) => set(d, p, 'onError', 'On Error', Object.assign({ o: ['Abort', 'Continue'] }, x)) + (p.k === 'jsontp' ? M.JSON_LIMITS : M.XML_LIMITS).map(([k, l]) => set(d, p, k, l, Object.assign({ ext: true, num: true }, x))).join('') + note('<p class="small muted">An empty field sets no limit.</p>'),
  };
  VIEW.jsontp = VIEW.xmltp = VIEW.limits;
  // the integration steps use the fields of the flow editor. The model has only what those functions read.
  const kit = d => { d.res = d.res || {}; ['script', 'xsd', 'wsdl', 'mmap', 'xsl', 'opmap'].forEach(k => { d.res[k] = d.res[k] || {}; }); d.ext = d.ext || {}; return { nodes: Object.fromEntries(d.policies.filter(p => p.k === 'step').map(p => [p.id, { id: p.id, t: p.t, cfg: p.cfg }])), res: d.res, ext: d.ext, pools: [], chans: [], parts: [], cfg: {} }; };

  /* ---------- the adapters at both ends ---------- */
  const AUTHN = ['None', 'Basic', 'Client Certificate', 'OAuth2 Client Credentials'];
  function receiver(a, d, x) {
    const r = d.rcv; const de = M.destOf(d.rtDest || d.dest); const viaDest = d.source === 'provider' || d.srcType === 'dest' || ['rfc', 'remote'].includes(d.source); const conn = [];
    if (d.source === 'api') { const api = IS.art(d.api); conn.push(row('Connection Type', ro('API')), row('Name', ro(api ? api.name : '(deleted)'))); }
    else if (viaDest) { conn.push(row('Type', ro(d.source === 'remote' ? 'MCP Provider' : 'API Provider')), row('Destination', ro(d.rtDest || d.dest))); if (d.source !== 'rfc') conn.push(row('Proxy Type', ro(de ? de.proxy : '')), row('Authentication', ro(de ? de.auth : '')), row('URL', ro(de ? String(de.url).replace(/\/$/, '') + (d.relUrl || '') : ''))); }
    else { conn.push(row('Type', ro('URL')), row('URL', ro(d.url)), row('Proxy Type', ro('Internet')), set(d, r, 'authn', 'Authentication', Object.assign({ o: AUTHN, id: 'ismR-authn' }, x)));
      if (r.authn === 'Client Certificate') conn.push(set(d, r, 'alias', 'Private Key Alias', Object.assign({ id: 'ismR-alias' }, x))); else if (r.authn !== 'None') conn.push(set(d, r, 'cred', 'Credential Name', Object.assign({ req: true, id: 'ismR-cred' }, x)), note('<p class="small muted">The name of a security material in Monitor › Integrations and APIs › Manage Security › Security Material.</p>')); }
    if (d.source !== 'rfc') conn.push(set(d, r, 'timeout', 'Timeout (in ms)', Object.assign({ num: true, id: 'ismR-timeout' }, x)), set(d, r, 'reqH', 'Request Headers', Object.assign({ ph: 'Header1|Header2 or *', id: 'ismR-reqH' }, x)), set(d, r, 'resH', 'Response Headers', Object.assign({ ph: 'Header1|Header2 or *', id: 'ismR-resH' }, x)));
    if (!isMcp(a)) conn.push(check(r, 'thr', 'Throw Exception on Failure', Object.assign({ id: 'ismR-thr' }, x))); return conn.join('');
  }
  const defRcv = () => ({ authn: 'None', cred: '', alias: '', timeout: 60000, reqH: '', resH: '*', thr: true });

  /* ---------- sheets of the whole artifact ---------- */
  const extNames = d => [...new Set((JSON.stringify(d.policies) + JSON.stringify(d.rcv || {})).match(/\{\{\s*[\w.-]+\s*\}\}/g) || [])].map(x => x.replace(/[{}\s]/g, ''));
  M.extNames = extNames;
  function extTab(a, d, edit) {
    const used = extNames(d); const keys = [...new Set(Object.keys(d.ext || {}).concat(used))];
    return `${edit ? `<div class="is-ctb"><span class="grow"></span>${IS.B('Remove Unused', () => { Object.keys(d.ext || {}).forEach(k => { if (!used.includes(k)) delete d.ext[k]; }); render(); }, 'Transparent', 'id="ismExtRm"')}</div>` : ''}<table class="is-tbl" id="ismExtTbl"><tr><th>Name</th><th>Default Value</th><th>Configured Value</th><th>Used</th></tr>${keys.map(k => `<tr data-n="${esc(k)}"><td><b>${esc(k)}</b></td><td>${edit ? `<ui5-input class="ism-extd" value="${esc(((d.ext || {})[k] || {}).def || '')}" data-inp="${cb(el => { d.ext = d.ext || {}; d.ext[k] = { def: el.value }; counts(); })}"></ui5-input>` : esc(((d.ext || {})[k] || {}).def || '')}</td><td>${esc((a.ext || {})[k] || '')}</td><td>${used.includes(k) ? 'Yes' : 'No'}</td></tr>`).join('') || '<tr><td colspan="4" class="is-empty">No externalized parameters. In edit mode, select a policy and choose Externalize in its property sheet.</td></tr>'}</table>`;
  }
  const probTab = P => `<table class="is-tbl" id="ismProblems"><tr><th>Severity</th><th>Description</th><th>Element</th></tr>${P.map(x => `<tr class="is-row" data-el="${esc(x.el || '')}"><td><ui5-tag design="${x.sev === 'Error' ? 'Negative' : 'Critical'}">${x.sev}</ui5-tag></td><td>${esc(x.msg)}</td><td>${esc(x.el || '')}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No problems found.</td></tr>'}</table>`;
  const depTab = a => { const r = a.rt; return `<div class="if-form">${row('Deployment Status', ro(r ? 'Deployed' : 'Not Deployed'))}${r ? row('Runtime Status', `<span><ui5-tag design="${r.status === 'Started' ? 'Positive' : 'Negative'}" id="ismRtStatus">${esc(r.status)}</ui5-tag></span>`) + row('Runtime Profile', ro(r.profile)) + (a.data.source === 'reusable' ? '' : row('Virtual Host', ro(r.vhost))) + row('Deployed Version', ro(r.ver)) + row('Deployed By', ro(r.by)) + row('Deployed On', ro(fmtDate(r.at))) : ''}</div>`; };
  // reusable APIs this API may call
  function refTab(d, edit) {
    const list = (d.refs || []).map(id => [id, IS.art(id)]); const cand = () => IS.st().pkgs.map(p => [p, p.arts.filter(x => x.type === 'API' && x.data.source === 'reusable' && !(d.refs || []).includes(x.id))]).filter(x => x[1].length);
    const addRef = () => { const c = cand(); if (!c.length) return toast('There is no other reusable API in this tenant. Create one with Add › API › Reusable API.'); form({ title: 'Add References: API', size: '', fields: [{ name: 'pkg', label: 'Package', type: 'select', placeholder: false, value: c[0][0].id, options: c.map(([p]) => ({ v: p.id, l: p.name })) }, { name: 'api', label: 'API', type: 'select', req: true, options: v => (c.find(x => x[0].id === v.pkg) || c[0])[1].map(x => ({ v: x.id, l: x.name })) }], submit: 'OK', onSubmit: v => { d.refs = (d.refs || []).concat(v.api); render(); } }); return undefined; };
    return `<div class="is-ctb"><b>Global</b><span class="grow"></span>${edit ? `<ui5-button design="Emphasized" id="ismRefAdd" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'API', icon: 'internet-browser', fn: addRef }]))}">Add References</ui5-button>` : ''}</div><table class="is-tbl" id="ismRefs"><tr><th>Name</th><th>Type</th><th>Package</th><th></th></tr>${list.map(([id, x]) => `<tr><td><b>${esc(x ? x.name : '(deleted)')}</b></td><td>API</td><td>${esc(x ? (IS.st().pkgs.find(p => p.arts.includes(x)) || {}).name || '' : '')}</td><td>${edit ? `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { if (d.policies.some(p => p.k === 'direct' && p.ref === id)) return toast('A Request Reply step uses this API. Delete the step first.'); d.refs = d.refs.filter(y => y !== id); return render(); })}"></ui5-button>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="is-empty">No references. Add a reusable API here before a Request Reply step can call it.</td></tr>'}</table>`;
  }
  const cors = d => (d.cors = d.cors || { on: false, origin: '*', headers: '*', expose: '', methods: 'GET, POST', maxAge: 3600, cred: false });
  function corsTab(d, x) { const c = cors(d); const o = l => Object.assign({ id: `ismC-${l}` }, x); return `<div class="if-form">${check(c, 'on', 'Enable CORS', Object.assign({ re: true }, o('on')))}${c.on ? set(d, c, 'origin', 'Allow Origin', o('origin')) + set(d, c, 'headers', 'Allow Headers', o('headers')) + set(d, c, 'expose', 'Expose Headers', o('expose')) + set(d, c, 'methods', 'Allow Methods', o('methods')) + set(d, c, 'maxAge', 'Access Control Max Age (in sec)', Object.assign({ num: true }, o('maxAge'))) + check(c, 'cred', 'Access Control Allow Credentials', o('cred')) : ''}${note('<p class="small muted">Lets web pages of other origins call the API: the runtime answers the preflight requests of the browser and adds the CORS headers.</p>')}</div>`; }
  // the design guidelines of the flow editor that make sense for an API as well
  const guides = d => { const steps = d.policies.filter(p => p.k === 'step'); const def = steps.filter(p => new RegExp(`^${ST[p.t].l.replace(/[.*+?^$()|[\]\\]/g, '\\$&')}( \\d+)?$`).test(p.name)); const url = d.source === 'provider' ? (M.destOf(d.dest) || {}).url || '' : d.url || '';
    return [['Return no exception details to the sender', 'High', !d.retEx, 'Error Configuration'], ['Call receivers on the internet over HTTPS', 'High', !/^http:/i.test(url), 'Target EndPoint'], ['Give flow steps meaningful names', 'Low', !def.length, def.map(p => p.name).join(', ')]]; };
  const dgTab = d => `<table class="is-tbl" id="ismDg"><tr><th>Design Guideline</th><th>Severity</th><th>Compliance</th><th>Element</th></tr>${guides(d).map(([n, s, ok, el]) => `<tr><td>${n}</td><td>${s}</td><td><ui5-tag design="${ok ? 'Positive' : 'Negative'}">${ok ? 'Compliant' : 'Not Compliant'}</ui5-tag></td><td>${ok ? '' : esc(el)}</td></tr>`).join('')}</table>`;

  /* ---------- property sheet ---------- */
  function sheetOf(p, a, d, edit) { // {t: title, tabs: [[name, html]]} for the selected element
    const s = sel() || {}; const x = { edit }; const f = h => `<div class="if-form">${h}</div>`; const [sa, ra] = ADAPT(a, d); const nameRow = q => set(d, q, 'name', 'Name', Object.assign({ req: true, id: 'ismP-name', on: v => { if (q.cfg) q.cfg.name = v; const n = $(`#ismCanvas [data-id="${CSS.escape(q.id)}"] span`); if (n) n.textContent = v; } }, x, q.k === 'auth' ? { edit: false } : {}));
    if (s.k === 'pol' || s.k === 'dr' || s.k === 'dt') { const q = polOf(d, s.id); if (q) {
      if (q.k === 'direct') { const api = IS.art(q.ref); const pickRef = () => { const l = (d.refs || []).map(id => IS.art(id)).filter(Boolean); if (!l.length) { toast('Add the reusable API on the tab References first: click an empty part of the canvas, then References.'); return; } form({ title: 'Select API', size: 'sm', fields: [{ name: 'r', label: 'API', type: 'select', req: true, value: q.ref, options: l.map(y => ({ v: y.id, l: y.name })) }], submit: 'OK', onSubmit: v => { q.ref = v.r; render(); } }); };
        if (s.k === 'pol') return { t: 'Request Reply', tabs: [['General', f(nameRow(q))]] }; if (s.k === 'dt') return { t: 'Receiver', tabs: [['General', f(row('Name', ro('Receiver')))]] };
        return { t: 'API Direct', tabs: [['Connection', f(row('API', x.edit ? `<div class="if-res"><ui5-input id="ismDirApi" readonly value="${esc(api ? api.name : '')}"></ui5-input>${IS.B('Select', pickRef, 'Transparent', 'id="ismDirSel"')}</div>` : ro(api ? api.name : ''), { req: true }) + check(q, 'sendBody', 'Send Body', x) + check(q, 'keepBody', 'Retain Original Body for Next Steps', x) + set(d, q, 'reqH', 'Request Header', Object.assign({ ph: 'Header1|Header2 or *' }, x)) + set(d, q, 'resH', 'Response Header', Object.assign({ ph: 'Header1|Header2 or *' }, x)))], ['General', f(row('Name', ro('API Direct')) + row('Direction', ro('Receiver')))]] }; }
      if (q.k === 'step') { const m = kit(d); return { t: ST[q.t].l, tabs: ST[q.t].tabs.map(([t, fs]) => [t, f(fs.map(fd => (fd.t === 'info' ? fd.html : IS.ifKit.field(fd, q.cfg, edit, 'n.' + q.id, m))).join(''))]) }; }
      return { t: M.polTitle(q), tabs: [['General', f(nameRow(q))], [{ surge: 'Configure for Surge', quota: 'Configure for Quota' }[q.k] || 'Policy Settings', f(VIEW[q.k](q, d, x, a))]], cur: 1 }; } }
    if (s.k === 'snd') return { t: sa, tabs: [['General', f(row('Name', ro(sa)) + row('Adapter Type', ro(sa)) + row('Direction', ro('Sender')))], ['Connection', f(row('Address', ro(M.pathOf(d))) + row('Virtual Host', ro(M.hostOf(d))))]] };
    if (s.k === 'rcv') return { t: ra, tabs: [['General', f(row('Name', ro(ra)) + row('Adapter Type', ro(ra)) + row('Direction', ro('Receiver')))], ['Connection', f(receiver(a, d, x))]], cur: 1 };
    if (s.k === 'agent' || s.k === 'target') return { t: s.k === 'agent' ? 'Sender' : 'Receiver', tabs: [['General', f(row('Name', ro(s.k === 'target' ? 'Target' : isMcp(a) ? 'Agent' : 'Client')))]] };
    if (s.k === 'start' || s.k === 'end' || s.k === 'rr') return { t: { start: 'Start Message', end: 'End Message', rr: 'Request Reply' }[s.k], tabs: [['General', f(row('Name', ro({ start: 'Start', end: 'End', rr: 'Request Reply' }[s.k])))]] };
    if (s.k === 'pool') return { t: 'Policy Model', tabs: [['General', f(row('Name', ro('Policy Model')))]] };
    if (s.k === 'seq') return { t: 'Sequence Flow', tabs: [['General', f(row('From', ro(s.i ? d.policies[s.i - 1].name : 'Start')) + row('To', ro(d.policies[s.i] ? d.policies[s.i].name : 'Request Reply')))]] };
    const P = M.problems(a, d); const mcp = isMcp(a); const n = U().artN || {};
    return { t: mcp ? 'MCP Server' : 'API', art: true, tabs: [['General', f(row('Name', ro(edit && n.name !== undefined ? n.name : a.name)) + row('ID', ro(a.aid)) + row('Description', ro(edit && n.desc !== undefined ? n.desc : a.desc)))], ['Runtime Configuration', f(row('Runtime Profile', ro(a.profile || 'Integration Cell')) + (d.source === 'reusable' ? '' : row('Virtual Host', ro(M.hostOf(d)))))]]
      .concat(mcp ? [] : [['Error Configuration', f(check(d, 'retEx', 'Return Exception to Sender', Object.assign({ id: 'ismRetEx' }, x)) + note('<p class="small muted">Not recommended: the caller sees internal details of the runtime. When deselected, a failed step answers only with the ID of the message processing log.</p>'))], ...(d.source === 'reusable' ? [] : [['CORS', corsTab(d, x)], ['References', refTab(d, edit)]])])
      .concat([['Externalized Parameters', extTab(a, d, edit)], [`Problems${P.length ? ` (${P.length})` : ''}`, probTab(P)], ['Deployment Status', depTab(a)]]).concat(mcp ? [] : [['Design Guidelines', dgTab(d)]]) };
  }
  function sheet(p, a, d, edit) {
    exts = []; const s = sheetOf(p, a, d, edit); const names = s.tabs.map(t => t[0]); const base = n => String(n).replace(/ \(\d+\)$/, ''); const want = names.find(n => base(n) === base(U().pTab || '')); const cur = want || names[s.cur || 0]; const lvl = U().pSheet || 0; const nErr = M.problems(a, d).filter(x => x.sev === 'Error').length;
    return `<div class="if-sheet ism-sheet lvl${lvl}" id="ismSheet"><div class="if-sh"><span class="if-handle"></span><b id="ismShTitle">${esc(s.t)}</b><ui5-tag design="Negative" id="ismErrTag" ${nErr ? '' : 'hidden'}>${plural(nErr, 'error')}</ui5-tag><span class="grow"></span>${exts.length ? `<ui5-button design="Transparent" id="ismShExt" data-cb="${cb(() => externalize(d))}">Externalize</ui5-button>` : ''}<ui5-button design="Transparent" icon="sys-help" tooltip="Help" id="ismShHelp"></ui5-button><ui5-button design="Transparent" icon="${lvl ? 'exit-full-screen' : 'navigation-up-arrow'}" tooltip="${lvl ? 'Minimize' : 'Restore'}" id="ismShMin"></ui5-button><ui5-button design="Transparent" icon="${lvl === 2 ? 'exit-full-screen' : 'full-screen'}" tooltip="${lvl === 2 ? 'Restore' : 'Maximize'}" id="ismShMax"></ui5-button></div>
      ${lvl ? `<div class="is-tabs if-stabs" id="ismSheetTabs">${names.map(n => `<a class="${n === cur ? 'on' : ''}" data-tab="${esc(base(n))}">${esc(n)}</a>`).join('')}</div><div class="if-sb">${s.tabs.find(t => t[0] === cur)[1]}</div>` : ''}</div>`;
  }
  // after a change in a field: only the number of errors is drawn again, so that the field keeps its focus
  let ctx = null; const counts = () => { if (!ctx) return; const n = M.problems(ctx.a, ctx.d).filter(x => x.sev === 'Error').length; const t = $('#ismErrTag'); if (t) { t.textContent = plural(n, 'error'); t.hidden = !n; } };

  /* ---------- events ---------- */
  const HELP = { surge: 'surge-protection', quota: 'quota', ip: 'ip-filter', auth: 'authentication', authz: 'authorization', apival: 'api-validation', jsontp: 'json-threat-protection', xmltp: 'xml-threat-protection' };
  function wire(p, a, d, edit) {
    const cv = $('#ismCanvas'); if (!cv) return; ctx = { a, d };
    if (U().pScroll) { cv.scrollLeft = U().pScroll[0]; cv.scrollTop = U().pScroll[1]; }
    // the selected element stays in view, for example after a new step was added at the right edge
    const s0 = sel(); const el0 = s0 && s0.id && cv.querySelector(`[data-id="${s0.id}"]`); if (el0) { const r = el0.getBoundingClientRect(); const c = cv.getBoundingClientRect(); if (r.right + 150 > c.right) cv.scrollLeft += r.right + 150 - c.right; else if (r.left < c.left) cv.scrollLeft -= c.left - r.left + 20; }
    cv.addEventListener('scroll', () => { U().pScroll = [cv.scrollLeft, cv.scrollTop]; });
    $$('.if-pal').forEach(b => b.addEventListener('click', () => { const k = b.dataset.pal; const s = sel(); const q = s && s.k === 'pol' && polOf(d, s.id); if (k === 'copy') return q ? copyP(q) : toast('Select a policy to copy.'); if (!edit) return undefined; if (k === 'paste') return paste(a, d); return groupMenu(b, a, d, GROUPS.find(g => g[0] === k)); }));
    const q = $('#ismPalQ'); if (q) q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); $$('ui5-popover.ism-pop').forEach(x => x.remove()); if (t.length < 2) return; const hits = edit ? allSteps(a).filter(k => label(k).t.toLowerCase().includes(t)).slice(0, 12).map(k => item(k)) : d.policies.filter(x => x.name.toLowerCase().includes(t)).map(x => `<a class="if-pi ism-pi" data-go="${esc(x.id)}">${I(M.polIcon(x))}<span>${esc(x.name)}</span></a>`);
      popover(q, '', hits.join('') || '<div class="is-empty">No steps found</div>', pop => $$('.ism-pi', pop).forEach(x => x.addEventListener('click', () => { pop.open = false; if (x.dataset.go) { pickSel({ k: 'pol', id: x.dataset.go }); render(); } else add(d, x.dataset.k); }))); });
    cv.addEventListener('click', e => { if (e.target.closest('.if-ctx') || U().pDragged) { U().pDragged = false; return; } const n = e.target.closest('[data-node]'); const l = e.target.closest('[data-line]'); const h = e.target.closest('[data-seq]'); const t = e.target.closest('[data-part]');
      if (n && n.dataset.node !== 'pool') pickSel({ k: n.dataset.node, id: n.dataset.id }); else if (l) pickSel({ k: l.dataset.line, id: l.dataset.id || undefined }); else if (h) pickSel({ k: 'seq', i: +h.dataset.seq }); else if (t) pickSel({ k: t.dataset.part, id: t.dataset.id || undefined }); else if (n && e.target.closest('.if-ph')) pickSel({ k: 'pool' }); else pickSel(null); render(); });
    cv.addEventListener('dblclick', e => { if (e.target.closest('[data-node],[data-line],[data-part]')) { U().pSheet = 2; render(); } });
    $$('#ismCanvas .if-ctx a').forEach(x => x.addEventListener('click', () => { const s = sel(); const y = s.k === 'pol' ? polOf(d, s.id) : null; const act = x.dataset.act;
      if (act === 'add') return addStep(x, a, d); if (act === 'copy') return copyP(y); if (act === 'paste') return paste(a, d); if (act === 'delete') return drop(a, d, y); if (act === 'script') { const m = kit(d); return IS.ifKit.scriptEditor(m, m.nodes[y.id], edit); }
      return infoDlg('Information', kv([['Name', esc(y.name)], ['Type', esc(M.polTitle(y))], ['Version', y.k === 'step' ? '1.' + (y.t.length % 6 + 1) : '1.0']])); }));
    // drag a policy along the row to change the order
    if (edit) $$('#ismCanvas .ism-pol').forEach(el => el.addEventListener('pointerdown', e => { const y = polOf(d, el.dataset.id); if (!y || y.k === 'auth' || e.button) return; const x0 = e.clientX; const z = U().pZoom || 1; let dx = 0; const mv = ev => { dx = (ev.clientX - x0) / z; if (Math.abs(dx) > 6) { el.style.transform = `translateX(${dx}px)`; el.classList.add('drag'); } };
      const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); const by = Math.round(dx / (TW + GAP)); if (Math.abs(dx) <= 6) return; U().pDragged = true; setTimeout(() => { U().pDragged = false; }, 60); if (by) { const i = d.policies.indexOf(y); d.policies.splice(i, 1); place(d, y, Math.max(0, i + by)); pickSel({ k: 'pol', id: y.id }); } render(); }; document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); }));
    $$('.if-nav a').forEach(x => x.addEventListener('click', () => { const v = { 'slim-arrow-up': [0, -120], 'slim-arrow-down': [0, 120], 'slim-arrow-left': [-160, 0], 'slim-arrow-right': [160, 0] }[x.dataset.pan]; cv.scrollBy(v[0], v[1]); }));
    const zoom = by => { U().pZoom = Math.max(0.4, Math.min(2, Math.round(((U().pZoom || 1) + by) * 10) / 10)); render(); }; $('#ismZoomIn').addEventListener('click', () => zoom(0.1)); $('#ismZoomOut').addEventListener('click', () => zoom(-0.1));
    $('#ismShMin').addEventListener('click', () => { U().pSheet = U().pSheet ? 0 : 1; render(); }); $('#ismShMax').addEventListener('click', () => { U().pSheet = U().pSheet === 2 ? 1 : 2; render(); });
    $('#ismShHelp').addEventListener('click', () => { const s = sel(); const y = s && s.k === 'pol' && polOf(d, s.id); window.open(`https://help.sap.com/docs/integration-suite/isuite-integrations-and-apis/${(y && HELP[y.k]) || (isMcp(a) ? 'mcp-server' : 'policies')}`, '_blank'); });
    $$('#ismSheetTabs a').forEach(x => x.addEventListener('click', () => { U().pTab = x.dataset.tab; render(); })); $('#ismErrTag').addEventListener('click', () => { U().pSel = null; U().pTab = 'Problems'; U().pSheet = U().pSheet || 1; render(); });
    $$('#ismProblems tr[data-el]').forEach(r => r.addEventListener('click', () => { const y = d.policies.find(z => z.name === r.dataset.el); if (y) { pickSel({ k: 'pol', id: y.id }); render(); } }));
    $$('ui5-multi-combobox.ism-mcb').forEach(el => el.addEventListener('selection-change', () => { const fn = CB.get(el.dataset.set); if (fn) fn([...el.querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.dataset.v)); }));
    if (edit && sel() && sel().k === 'pol' && (polOf(d, sel().id) || {}).k === 'step') { const y = polOf(d, sel().id); IS.ifKit.wireFields(kit(d)); $$('.if-f[data-k="name"]').forEach(el => el.addEventListener('input', () => { y.name = el.value; counts(); })); }
  }

  // the tab Policies: {html, after}. The page gives it the full height (class is-if).
  M.polView = (p, a, d, edit) => {
    d.rcv = Object.assign(defRcv(), d.rcv); d.policies.forEach(q => { if (q.cfg) q.name = q.cfg.name; }); const s = sel(); if (s && ['pol', 'dr', 'dt'].includes(s.k) && !polOf(d, s.id)) U().pSel = null; if (s && s.k === 'seq' && s.i > d.policies.length) U().pSel = null;
    return { html: `${palette(a, edit)}<div class="if-body">${canvas(a, d, edit)}${sheet(p, a, d, edit)}</div>`, after: () => wire(p, a, d, edit) };
  };
  M.showProblems = () => { U().pSel = null; U().pTab = 'Problems'; U().pSheet = U().pSheet || 1; };
  M.polReset = () => { ['pSel', 'pTab', 'pScroll'].forEach(k => { U()[k] = null; }); U().pSheet = 0; };
})();
