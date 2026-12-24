/* SAP AI Launchpad (dummy): Generative AI Hub > Administration with the tabs Quota Management, User Data and Disclaimer Message.
   Sources: SAP Help for SAP AI Launchpad (Cloud): "Quota Management" (list of rate limit requests with View Settings, the
   Create Rate Limit Request dialog), "Manual User Offboarding" (Delete User Data), "Create a Disclaimer" (Title, Details, Save,
   Preview, Activate Disclaimer; shown on Chat and Prompt Editor), with their screenshots. The review rules for requests are a guess. */
'use strict';
(function () {
  const L = LP.L, ai = LP.ai, U = LP.ui;
  const STATUSES = ['APPROVED', 'COMPLETED', 'PENDING_APPROVAL', 'REJECTED'];
  const PROVS = ['Amazon', 'Anthropic', 'Cohere', 'Google', 'Mistral AI', 'NVIDIA', 'OpenAI', 'Perplexity', 'SAP'];
  const SORTS = [['mod-desc', 'Modified On (Latest First)'], ['mod-asc', 'Modified On (Oldest First)'], ['req-desc', 'Requested Rate Limit (Highest First)'], ['req-asc', 'Requested Rate Limit (Lowest First)'], ['model', 'Model (A to Z)']];
  const MAXRL = 10000, FULL = 3000; // simulated review: above MAXRL rejected, above FULL approved with FULL (guess)
  const OKC = 'Approved via AI CORE Ops';
  const dt = iso => { const d = new Date(iso); return isNaN(d) ? '-' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }); };
  const ago = (days, h, m, s) => { const d = new Date(); d.setDate(d.getDate() - days); d.setHours(h, m, s || 0, 0); return d.toISOString(); };
  const TABS = [['quota', 'Quota Management'], ['user', 'User Data'], ['disc', 'Disclaimer Message']];

  /* ---------- seed and upgrade ---------- */
  function seed(a) {
    a.rateLimits = a.rateLimits || [];
    if ((a._adv || 0) >= 1) return;
    // first-cut entries looked like {model, limit, reason, status, rg, at}
    a.rateLimits.forEach(r => {
      if (r.requested == null) r.requested = +r.limit || 0; r.created = r.created || r.at || now(); r.modified = r.modified || r.created;
      r.scope = r.scope || (r.rg ? 'rg' : 'tenant'); r.id = r.id || guid(); r.approved = r.approved || ''; r.reviewer = r.reviewer || '';
    });
    const R = (model, scope, rg, requested, reason, status, created, reviewer, approved) => ({ id: guid(), model, scope, rg, requested, reason, status, created, modified: created, by: 'alex.admin@example.com', approved: approved || '', reviewer: reviewer || '' });
    a.rateLimits.push(
      R('nvidia--llama-3.2-nv-embedqa-1b', 'tenant', '', 138, 'Test the rate limit functionality', 'COMPLETED', ago(4, 6, 0, 34), OKC),
      R('nvidia--llama-3.2-nv-embedqa-1b', 'tenant', '', 138, 'Testing rate limit functionality', 'COMPLETED', ago(7, 10, 0, 18), OKC),
      R('gpt-5.4', 'tenant', '', 200, 'Testing rate limit functionality', 'COMPLETED', ago(25, 9, 30, 15), OKC),
      R('gpt-5.4', 'tenant', '', 200, 'Testing rate limit functionality', 'COMPLETED', ago(28, 20, 45, 14), OKC),
      R('gpt-5-mini', 'rg', 'grounding', 600, 'Class of 40 learners runs the grounding exercises at the same time', 'COMPLETED', ago(3, 11, 12, 5), OKC),
      R('anthropic--claude-4.6-sonnet', 'rg', 'grounding', 20000, 'Load test of the ticket triage flow', 'REJECTED', ago(2, 15, 20, 41), `Rejected via AI CORE Ops: the maximum is ${MAXRL} requests per minute per model. Contact support with your use case.`));
    a.userData = a.userData || [
      { email: 'anna.schmidt@example.com', prompts: 6, bytes: 5310 },
      { email: 'ravi.kumar@example.com', prompts: 2, bytes: 1874 }];
    a._adv = 1;
  }
  LP.hooks.push(seed);

  // effective limit: the newest COMPLETED request of that scope
  LP.rlEff = (mid, scope, rg) => {
    const r = (ai().rateLimits || []).filter(x => x.model === mid && x.status === 'COMPLETED' && x.scope === scope && (scope === 'tenant' || x.rg === rg))
      .sort((p, q) => String(q.modified).localeCompare(String(p.modified)))[0];
    return r ? (+r.approved || r.requested) : null;
  };

  /* ---------- simulated review: PENDING_APPROVAL -> APPROVED/REJECTED (8 s) -> COMPLETED (6 s) ---------- */
  function decide(r) {
    if (r.requested > MAXRL) { r.status = 'REJECTED'; r.reviewer = `Rejected via AI CORE Ops: the maximum is ${MAXRL} requests per minute per model. Contact support with your use case.`; }
    else if (r.requested > FULL) { r.status = 'APPROVED'; r.approved = FULL; r.reviewer = `Partially approved via AI CORE Ops: ${FULL} requests per minute`; }
    else { r.status = 'APPROVED'; r.reviewer = OKC; }
    r.modified = now();
  }
  function tick() {
    const a = typeof S !== 'undefined' && S && S.ai; if (!a || !a.rateLimits) return; const t = Date.now(); let ch = false;
    a.rateLimits.forEach(r => {
      if (r.status === 'PENDING_APPROVAL' && t - Date.parse(r.created) > 8000) { decide(r); ch = true; }
      else if (r.status === 'APPROVED' && t - Date.parse(r.modified) > 6000) { r.status = 'COMPLETED'; r.modified = now(); ch = true; }
    });
    if (!ch) return; save();
    if (location.hash.split('?')[0] === L('admin') && (U.adTab || 'quota') === 'quota') { const b = $('#adRows'); if (b) { b.innerHTML = qTable(qRows()); wireRows(); $('#adCnt').textContent = `Rate Limit Request (${qRows().length})`; } }
  }
  setInterval(tick, 1000);

  /* ---------- page ---------- */
  LP.pages.admin = ctx => {
    if (!LP.conn()) return LP.nothing('Select an AI API connection in Workspaces first.');
    const tab = TABS.some(t => t[0] === ctx.q.tab) ? ctx.q.tab : 'quota'; U.adTab = tab;
    const body = tab === 'user' ? userTab() : tab === 'disc' ? discTab() : quotaTab();
    const html = `<div class="lp-head pm-head ad-head">${crumbs([{ label: 'Generative AI', href: L('models') }, { label: 'Administration' }])}<div class="lp-tl"><h1>Administration</h1>${tab === 'user' ? storage() : ''}</div>
        <ui5-tabcontainer class="pm-tabs ad-tabs" collapsed fixed>${TABS.map(([id, l]) => `<ui5-tab text="${l}" data-t="${id}" ${tab === id ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tabcontainer></div>
      <div class="lp-body pm-body ad-body">${body}</div>`;
    return { full: true, cls: 'lp-page ad-page', html, after: () => {
      $('.ad-tabs').addEventListener('tab-select', ev => go(L('admin') + (ev.detail.tab.dataset.t === 'quota' ? '' : '?tab=' + ev.detail.tab.dataset.t)));
      if (tab === 'user') wireUser(); else if (tab === 'disc') wireDisc(); else wireQuota();
    } };
  };

  /* ---------- Quota Management ---------- */
  const QF = () => U.adQ = U.adQ || { sort: 'mod-desc', st: [], pv: [], scope: 'tenant', rg: '', hideF: false, open: { sort: true, st: true, pv: true } };
  const curRg = () => QF().rg || ai().rg || (ai().rgs[0] || {}).id || 'default';
  function qRows() {
    const f = QF(); const rg = curRg();
    const list = (ai().rateLimits || []).filter(r => (f.scope === 'tenant' ? r.scope === 'tenant' : r.scope === 'rg' && r.rg === rg)
      && (!f.st.length || f.st.includes(r.status)) && (!f.pv.length || f.pv.includes(model(r.model).provider)));
    const by = { 'mod-desc': (p, q) => String(q.modified).localeCompare(String(p.modified)), 'mod-asc': (p, q) => String(p.modified).localeCompare(String(q.modified)),
      'req-desc': (p, q) => q.requested - p.requested, 'req-asc': (p, q) => p.requested - q.requested, model: (p, q) => model(p.model).label.localeCompare(model(q.model).label) };
    return list.sort(by[f.sort] || by['mod-desc']);
  }
  const TAGC = { COMPLETED: 'ok', APPROVED: 'info', PENDING_APPROVAL: 'warn', REJECTED: 'err' };
  const tag = s => `<span class="ad-tag ${TAGC[s] || ''}">${esc(s)}</span>`;
  function quotaTab() {
    const f = QF(); const rows = qRows(); const rg = curRg();
    const grp = (k, label, inner, dirty) => `<div class="ad-vg"><div class="ad-vgh"><ui5-icon name="${f.open[k] ? 'navigation-down-arrow' : 'navigation-right-arrow'}" interactive class="ad-vgt" data-k="${k}" title="${f.open[k] ? 'Collapse' : 'Expand'}"></ui5-icon><span>${label}</span><span class="grow"></span>${dirty !== undefined ? `<ui5-button design="Transparent" icon="reset" class="ad-rst" data-k="${k}" tooltip="Reset" ${dirty ? '' : 'disabled'}></ui5-button>` : ''}</div>${f.open[k] ? `<div class="ad-vgb">${inner}</div>` : ''}</div>`;
    return `${learn(`The <b>Quota Management</b> tab lists rate limit requests: how many requests per minute a model may get, for the whole <b>tenant</b> or for one <b>resource group</b>. Choose <b>Create</b>, pick the scope and the model, enter the limit and a reason, and submit. A reviewer (here simulated) approves or rejects it; once it is applied the status is <b>COMPLETED</b> and the model card shows the new limit. Practice rule in this dummy: up to ${FULL} is approved, up to ${MAXRL} is approved with ${FULL}, more is rejected. You need the role genai_administrator or prompt_administrator.`, 'docs')}
      <div class="pm-wrap ad-wrap ${f.hideF ? 'nof' : ''}">
      <div class="lp-card pm-filters ad-vs"><div class="pm-fh ad-vsh"><span>View Settings</span><span class="grow"></span><ui5-button design="Transparent" icon="decline" class="ad-clr" tooltip="Clear Filters" ${f.st.length || f.pv.length ? '' : 'disabled'}></ui5-button><ui5-button design="Transparent" icon="reset" class="ad-rall" tooltip="Reset to Default" ${f.st.length || f.pv.length || f.sort !== 'mod-desc' ? '' : 'disabled'}></ui5-button></div>
        ${grp('sort', 'Sort by:', `<ui5-select class="ad-sort" accessible-name="Sort by">${SORTS.map(([v, l]) => `<ui5-option value="${v}" ${f.sort === v ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select>`)}
        ${grp('st', 'Status:', STATUSES.map(s => `<ui5-checkbox class="ad-stc" data-v="${s}" text="${s}" ${f.st.includes(s) ? 'checked' : ''}></ui5-checkbox>`).join(''), f.st.length > 0)}
        ${grp('pv', 'Model Provider:', PROVS.map(p => `<div class="ad-pv"><ui5-checkbox class="ad-pvc" data-v="${esc(p)}" ${f.pv.includes(p) ? 'checked' : ''} accessible-name="${esc(p)}"></ui5-checkbox>${LP.plogo(p)}<span>${esc(p)}</span></div>`).join(''), f.pv.length > 0)}
      </div>
      <div class="lp-card pm-tcard ad-card"><div class="pm-tbar ad-tbar"><h2 id="adCnt">Rate Limit Request (${rows.length})</h2><span class="grow"></span>
        <ui5-button design="Emphasized" class="ad-create">Create</ui5-button>
        <ui5-segmented-button class="ad-scope" accessible-name="Scope"><ui5-segmented-button-item data-v="tenant" ${f.scope === 'tenant' ? 'selected' : ''}>Tenant</ui5-segmented-button-item><ui5-segmented-button-item data-v="rg" ${f.scope === 'rg' ? 'selected' : ''}>Resource Group</ui5-segmented-button-item></ui5-segmented-button>
        <ui5-label show-colon class="ad-rgl" for="adRg">Resource Group</ui5-label><ui5-input id="adRg" class="ad-rg" ${f.scope === 'tenant' ? 'disabled' : ''} value="${esc(f.scope === 'rg' ? rg : 'default')}" show-suggestions accessible-name="Resource Group">${ai().rgs.map(r => `<ui5-suggestion-item text="${esc(r.id)}"></ui5-suggestion-item>`).join('')}</ui5-input>
        <span class="pe-vsep"></span><ui5-toggle-button icon="screen-split-one" class="ad-ftog" tooltip="${f.hideF ? 'Show View Settings' : 'Hide View Settings'}" ${f.hideF ? '' : 'pressed'}></ui5-toggle-button>
        <ui5-button design="Transparent" icon="refresh" class="ad-ref" tooltip="Refresh"></ui5-button></div>
        <div class="ad-tscroll" id="adRows">${qTable(rows)}</div></div></div>`;
  }
  function qTable(rows) {
    const f = QF(); const any = (ai().rateLimits || []).length;
    return `<table class="pm-tab ad-tab"><thead><tr><th>Model</th><th class="r">Requested Rate Limit</th><th>Request Reason</th><th>Status</th><th class="r">Approved Rate Limit</th><th>Reviewer Comments</th>
        <th class="r srt ad-modh" tabindex="0" title="Sort by Modified On">Modified On<ui5-icon name="${f.sort === 'mod-asc' ? 'sort-ascending' : 'sort-descending'}" class="pm-sortic"></ui5-icon></th></tr></thead>
      <tbody>${rows.map(r => { const m = model(r.model); return `<tr data-rid="${r.id}"><td><div class="ad-m">${LP.plogo(m.provider)}<div><b>${esc(m.label)}</b><div class="ad-mid">${esc(r.model)}</div></div></div></td>
        <td class="r">${r.requested}</td><td class="ad-rs">${esc(r.reason)}</td><td>${tag(r.status)}</td><td class="r">${r.approved ? r.approved : '-'}</td><td class="ad-rc">${esc(r.reviewer || '')}</td><td class="r nw">${esc(dt(r.modified))}</td></tr>`; }).join('')
        || `<tr class="none"><td colspan="7">${any && (f.st.length || f.pv.length) ? 'No rate limit requests match the view settings.' : `No rate limit requests for this ${f.scope === 'tenant' ? 'tenant' : 'resource group'}. Choose Create to request a higher limit.`}</td></tr>`}</tbody></table>`;
  }
  function wireRows() {
    const h = $('.ad-modh'); if (!h) return; const f = QF();
    const flip = () => { f.sort = f.sort === 'mod-desc' ? 'mod-asc' : 'mod-desc'; render(); };
    h.addEventListener('click', flip); h.addEventListener('keydown', e => { if (e.key === 'Enter') flip(); });
  }
  function wireQuota() {
    const f = QF();
    $$('.ad-vgt').forEach(i => i.addEventListener('click', () => { f.open[i.dataset.k] = !f.open[i.dataset.k]; render(); }));
    const so = $('.ad-sort'); if (so) so.addEventListener('change', e => { f.sort = e.detail.selectedOption.value; render(); });
    $$('.ad-stc').forEach(c => c.addEventListener('change', () => { f.st = c.checked ? f.st.concat(c.dataset.v) : f.st.filter(x => x !== c.dataset.v); render(); }));
    $$('.ad-pvc').forEach(c => c.addEventListener('change', () => { f.pv = c.checked ? f.pv.concat(c.dataset.v) : f.pv.filter(x => x !== c.dataset.v); render(); }));
    $$('.ad-rst').forEach(b => b.addEventListener('click', () => { f[b.dataset.k] = []; render(); }));
    $('.ad-clr').addEventListener('click', () => { f.st = []; f.pv = []; render(); });
    $('.ad-rall').addEventListener('click', () => { f.st = []; f.pv = []; f.sort = 'mod-desc'; f.open = { sort: true, st: true, pv: true }; render(); });
    $('.ad-create').addEventListener('click', () => LP.rateLimitDialog(null, { scope: f.scope, rg: f.scope === 'rg' ? curRg() : '' }));
    $('.ad-scope').addEventListener('selection-change', e => { f.scope = e.detail.selectedItems[0].dataset.v; render(); });
    const rg = $('.ad-rg'); rg.addEventListener('change', () => { const v = rg.value.trim(); if (ai().rgs.some(r => r.id === v)) { f.rg = v; render(); } else { rg.valueState = 'Negative'; } });
    $('.ad-ftog').addEventListener('click', () => { f.hideF = !f.hideF; render(); });
    $('.ad-ref').addEventListener('click', () => { tick(); render(); toast('Rate limit requests refreshed'); });
    wireRows();
  }

  /* ---------- Create Rate Limit Request (SAP Help screenshot) ---------- */
  LP.rateLimitDialog = function (pre, o) {
    o = o || {}; const a = ai();
    const v = { scope: o.scope || 'tenant', rg: o.rg || a.rg || (a.rgs[0] || {}).id || '', model: pre ? pre.id : '', limit: '', reason: '' }; let errs = {};
    const { d, close } = dialogShell('Create Rate Limit Request', 'sm'); d.classList.add('lp-dlg', 'ad-dlg');
    const cur = () => { if (!v.model) return '-'; const e = LP.rlEff(v.model, v.scope, v.rg); return e != null ? String(e) : v.scope === 'tenant' ? String(model(v.model).rpm || '-') : '-'; };
    const ready = () => v.model && String(v.limit).trim() && v.reason.trim() && (v.scope === 'tenant' || v.rg);
    const draw = () => {
      const m = v.model ? model(v.model) : null;
      d.innerHTML = `<div class="dlg-content lp-form"><p class="ad-dnote">Create requests to update model rate limits at the Tenant or Resource Group level.</p>
        ${LP.field('Scope', `<ui5-segmented-button class="rl-scope" accessible-name="Scope"><ui5-segmented-button-item data-v="tenant" ${v.scope === 'tenant' ? 'selected' : ''}>Tenant</ui5-segmented-button-item><ui5-segmented-button-item data-v="rg" ${v.scope === 'rg' ? 'selected' : ''}>Resource Group</ui5-segmented-button-item></ui5-segmented-button>`, true)}
        ${v.scope === 'rg' ? LP.field('Resource Group', `<ui5-select class="rl-rg" accessible-name="Resource Group">${a.rgs.map(r => `<ui5-option value="${esc(r.id)}" ${v.rg === r.id ? 'selected' : ''}>${esc(r.id)}</ui5-option>`).join('')}</ui5-select>`, true) : ''}
        <div class="lp-sep"></div>
        ${LP.field('select model', `<ui5-input class="selm op-vh" value="${esc(m ? m.label : '')}" placeholder="Select a model" accessible-name="select model" ${errs.model ? 'value-state="Negative"' : ''}>${errs.model ? `<div slot="valueStateMessage">${esc(errs.model)}</div>` : ''}<ui5-icon slot="icon" name="value-help" interactive class="vh" title="Select a model"></ui5-icon></ui5-input>`, true)}
        <div class="lpf ad-cur"><ui5-label show-colon>Current Rate Limit</ui5-label><span class="rl-cur">${esc(cur())}</span></div>
        <div class="lpf"><div class="lp-lrow"><ui5-label show-colon required>Set Rate Limit</ui5-label><ui5-icon name="message-information" interactive class="rl-info" title="More information"></ui5-icon></div><ui5-input name="limit" type="Number" placeholder="Enter rate limit (requests per minute)" value="${esc(v.limit)}" accessible-name="Set Rate Limit" ${errs.limit ? 'value-state="Negative"' : ''}>${errs.limit ? `<div slot="valueStateMessage">${esc(errs.limit)}</div>` : ''}</ui5-input></div>
        ${LP.field('Request Reason', `<ui5-textarea name="reason" rows="4" maxlength="1000" placeholder="Provide a reason for the request" value="${esc(v.reason)}" accessible-name="Request Reason"></ui5-textarea><div class="lp-count">${1000 - v.reason.length} characters remaining</div>`, true)}
      </div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok" ${ready() ? '' : 'disabled'}>Submit</ui5-button><ui5-button class="no">Cancel</ui5-button></div>`;
      const ok = $('.ok', d); const upd = () => { ok.disabled = !ready(); };
      const ta = $('ui5-textarea', d); ta.addEventListener('input', () => { v.reason = ta.value; $('.lp-count', d).textContent = `${1000 - ta.value.length} characters remaining`; upd(); });
      $('ui5-input[name=limit]', d).addEventListener('input', e => { v.limit = e.target.value; upd(); });
      $('.rl-scope', d).addEventListener('selection-change', e => { v.scope = e.detail.selectedItems[0].dataset.v; draw(); });
      const rs = $('.rl-rg', d); if (rs) rs.addEventListener('change', e => { v.rg = e.detail.selectedOption.value; $('.rl-cur', d).textContent = cur(); });
      const pick = () => LP.pickModel({ title: 'Select Model', selected: v.model, onPick: mm => { v.model = mm.id; errs.model = ''; draw(); } });
      $('.selm', d).addEventListener('click', pick); // the value-help icon sits inside the input, so one handler covers both
      $('.rl-info', d).addEventListener('click', ev => LP.pop(ev.target, `<div class="ad-ipop">The number of requests per minute that you need for this model. ${v.scope === 'tenant' ? 'A tenant limit applies to the whole SAP AI Core tenant.' : 'A resource group limit applies only to the chosen resource group.'} The request is reviewed; you can follow its status in Administration &gt; Quota Management.</div>`));
      ok.addEventListener('click', () => {
        errs = {}; const n = +v.limit;
        if (!Number.isInteger(n) || n < 1) errs.limit = 'Enter a whole number greater than 0';
        else if (String(n) === cur()) errs.limit = 'The new rate limit is the same as the current rate limit';
        if (Object.keys(errs).length) { draw(); return; }
        a.rateLimits = a.rateLimits || [];
        a.rateLimits.push({ id: guid(), scope: v.scope, rg: v.scope === 'rg' ? v.rg : '', model: v.model, current: cur(), requested: n, reason: v.reason.trim(), status: 'PENDING_APPROVAL', created: now(), modified: now(), by: S.me.email, approved: '', reviewer: '' });
        const q = QF(); q.scope = v.scope; if (v.scope === 'rg') q.rg = v.rg;
        close(); commit('Rate limit request submitted');
      });
      $('.no', d).addEventListener('click', close);
    };
    draw();
  };

  /* ---------- User Data (Manual User Offboarding) ---------- */
  const UF = () => U.adU = U.adU || { q: '', res: '', err: '', who: '' };
  const fmtB = b => b < 1048576 ? `${Math.max(1, Math.round(b / 1024))}KB` : `${(b / 1048576).toFixed(1)}MB`;
  const own = () => (ai().prompts || []);
  const usage = () => JSON.stringify(own()).length + (ai().userData || []).reduce((s, u) => s + u.bytes, 0);
  function storage() {
    const b = own().length || (ai().userData || []).length ? usage() : 0;
    return `<div class="ad-stor"><div>Storage used:</div><div>${b ? fmtB(b) : '0KB'} of 2GB</div><ui5-progress-indicator value="${Math.max(0, Math.min(100, b / 2147483648 * 100))}" hide-value accessible-name="Storage used"></ui5-progress-indicator></div>`;
  }
  function lookup(email) {
    const e = email.toLowerCase(); let n = 0;
    if (e === S.me.email.toLowerCase()) n += own().length;
    const o = (ai().userData || []).find(x => x.email === e); if (o) n += o.prompts;
    return n;
  }
  function userTab() {
    const f = UF();
    const strip = f.res === 'found' ? '<ui5-message-strip design="Positive" hide-close-button class="ad-ures">User data was found.</ui5-message-strip>'
      : f.res === 'none' ? '<ui5-message-strip design="Information" hide-close-button class="ad-ures">No user data was found for this User ID.</ui5-message-strip>'
      : f.res === 'deleted' ? `<ui5-message-strip design="Positive" hide-close-button class="ad-ures">The prompt data of ${esc(f.who)} was deleted.</ui5-message-strip>` : '';
    return `${learn(`<b>Manual user offboarding</b>: enter a user's email and search. If the user has prompt data (saved prompts and their history) you can <b>Delete</b> all of it. The data itself is not shown. User data is kept in one region only. Users with data in this dummy: <span class="mono">${esc(S.me.email)}</span> (you), <span class="mono">anna.schmidt@example.com</span> and <span class="mono">ravi.kumar@example.com</span>.`, 'docs')}
      <div class="lp-card ad-ucard"><div class="ad-ch"><span>Delete User Data</span><span class="grow"></span><ui5-button design="Negative" class="ad-udel" ${f.res === 'found' ? '' : 'disabled'}>Delete</ui5-button></div>
      <div class="ad-cb"><p class="ad-note">Enter a User ID (email) to fetch and delete prompt data</p>
        <div class="lpf"><ui5-label for="adUid" show-colon>User ID</ui5-label>
        <ui5-input id="adUid" class="ad-uid" placeholder="Enter User email id" value="${esc(f.q)}" show-clear-icon accessible-name="User ID" ${f.err ? 'value-state="Negative"' : ''}>${f.err ? `<div slot="valueStateMessage">${esc(f.err)}</div>` : ''}<ui5-icon slot="icon" name="search" interactive class="ad-usrch" title="Search"></ui5-icon></ui5-input></div>
        ${strip}</div></div>`;
  }
  function wireUser() {
    const f = UF(); const inp = $('.ad-uid');
    const search = () => {
      const q = inp.value.trim(); f.q = q; f.who = '';
      if (!q) { f.err = 'Enter a User ID'; f.res = ''; render(); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(q)) { f.err = 'Enter a valid email address'; f.res = ''; render(); return; }
      f.err = ''; f.res = lookup(q) ? 'found' : 'none'; render();
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') search(); });
    $('.ad-usrch').addEventListener('click', search);
    inp.addEventListener('input', () => { if (f.res || f.err) { f.q = inp.value; f.res = ''; f.err = ''; $('.ad-udel').disabled = true; const s = $('.ad-ures'); if (s) s.remove(); inp.valueState = 'None'; } });
    $('.ad-udel').addEventListener('click', () => confirmDlg('Delete User Data', `<p>All prompt data of <b>${esc(f.q)}</b> will be deleted: saved prompts and their history. Templates are not affected. You can't undo this.</p>`, () => {
      const a = ai(); const e = f.q.toLowerCase();
      if (e === S.me.email.toLowerCase()) a.prompts = [];
      a.userData = (a.userData || []).filter(x => x.email !== e);
      f.who = f.q; f.q = ''; f.res = 'deleted'; commit('User data deleted'); if (window.PR) PR.emit('user-data-del', { email: e });
    }, 'Delete', true));
  }

  /* ---------- Disclaimer Message ---------- */
  const DE = () => { const d = LP.disc(); return U.adD = U.adD || { title: d.title || '', details: d.details || '', err: '' }; };
  const dirty = () => { const d = LP.disc(), e = DE(); return e.title !== (d.title || '') || e.details !== (d.details || ''); };
  const preview = e => !e.title.trim() ? '<div class="ad-noprev">Enter a title to see the preview.</div>'
    : `<ui5-message-strip design="Information" hide-close-button class="ad-prev"><div class="lp-disct">${esc(e.title)}</div>${e.details ? `<div class="lp-discd">${U.adPrevHide ? '' : esc(e.details) + ' '}<a class="lp-disctg ad-ptg" tabindex="0">${U.adPrevHide ? 'Show details' : 'Hide details'}</a></div>` : ''}</ui5-message-strip>`;
  function discTab() {
    const d = LP.disc(), e = DE(); const ro = !!d.active;
    return `${learn('A <b>disclaimer</b> is shown to every user of <b>Chat</b> and the <b>Prompt Editor</b> in this tenant, for example your rules on AI ethics or personal data. Enter a <b>Title</b> (required) and optional <b>Details</b>, choose <b>Save</b>, then switch <b>Activate Disclaimer</b> on. While it is active the fields are locked; switch it off to change the text.', 'docs')}
      <div class="lp-card ad-dcard"><div class="ad-ch"><span>Disclaimer Message</span><span class="grow"></span>
        <ui5-button design="Emphasized" class="ad-dsave" ${!ro && dirty() ? '' : 'disabled'}>Save</ui5-button>
        <ui5-label for="adDact" class="ad-actl">Activate Disclaimer</ui5-label><ui5-switch id="adDact" class="ad-dact" accessible-name="Activate Disclaimer" ${ro ? 'checked' : ''} ${!ro && !e.title.trim() ? 'disabled' : ''}></ui5-switch></div>
      <div class="ad-cb"><p class="ad-note">Define a disclaimer message to be shown to all users of this tenant.</p>
        <div class="ad-dl"><ui5-label for="adDt" required>Title</ui5-label></div>
        <ui5-textarea id="adDt" class="ad-dt" rows="4" maxlength="256" accessible-name="Title" ${ro ? 'readonly' : ''} value="${esc(e.title)}" ${e.err ? 'value-state="Negative"' : ''}>${e.err ? `<div slot="valueStateMessage">${esc(e.err)}</div>` : ''}</ui5-textarea>
        <div class="ad-cnt" id="adDtc">${256 - e.title.length} characters remaining</div>
        <div class="ad-dl"><ui5-label for="adDd">Details</ui5-label></div>
        <ui5-textarea id="adDd" class="ad-dd" rows="4" maxlength="5000" accessible-name="Details" ${ro ? 'readonly' : ''} value="${esc(e.details)}"></ui5-textarea>
        <div class="ad-cnt" id="adDdc">${5000 - e.details.length} characters remaining</div>
        <div class="ad-dl ad-pl">Preview</div><div id="adPrev">${preview(e)}</div></div></div>`;
  }
  function wireDisc() {
    const d = LP.disc(), e = DE();
    const sync = () => {
      $('#adDtc').textContent = `${256 - e.title.length} characters remaining`; $('#adDdc').textContent = `${5000 - e.details.length} characters remaining`;
      $('#adPrev').innerHTML = preview(e); wirePrev();
      $('.ad-dsave').disabled = !!d.active || !dirty(); $('.ad-dact').disabled = !d.active && !e.title.trim();
    };
    const wirePrev = () => { const t = $('.ad-ptg'); if (t) { const fl = () => { U.adPrevHide = !U.adPrevHide; $('#adPrev').innerHTML = preview(e); wirePrev(); }; t.addEventListener('click', fl); t.addEventListener('keydown', ev => { if (ev.key === 'Enter') fl(); }); } };
    const tt = $('.ad-dt'), td = $('.ad-dd');
    tt.addEventListener('input', () => { e.title = tt.value; if (e.err && e.title.trim()) { e.err = ''; tt.valueState = 'None'; } sync(); });
    td.addEventListener('input', () => { e.details = td.value; sync(); });
    const doSave = () => { d.title = e.title.trim(); d.details = e.details.trim(); e.title = d.title; e.details = d.details; };
    $('.ad-dsave').addEventListener('click', () => {
      if (!e.title.trim()) { e.err = 'Enter a title'; render(); return; }
      doSave(); commit('Disclaimer message saved');
    });
    $('.ad-dact').addEventListener('change', ev => {
      if (ev.target.checked) {
        if (!e.title.trim()) { ev.target.checked = false; return; }
        if (dirty()) doSave(); d.active = true; U.discClosed = false; commit('Disclaimer message activated');
      } else { d.active = false; commit('Disclaimer message deactivated'); }
    });
    wirePrev();
  }
})();
