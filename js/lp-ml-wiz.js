/* SAP AI Launchpad (dummy): ML Operations wizards, dialogs and the metrics comparison.
   Wizards (full page, steps on top): Create Configuration, Create Deployment, Create / Edit Schedule, Register Dataset / Model /
   Result Set / Other Artifact. Dialogs: Create Execution, Update Deployment. Pages: Metrics Overview for executions and models
   (My Selection, Visual Board with Add Chart, Comparison View).
   Sources: SAP Help for SAP AI Launchpad (Create a Configuration, Create a Deployment, Create a Schedule, Edit a Schedule, Add a Dataset,
   Add a Model, Create an Execution, Update a Deployment, Create Chart to Compare Executions / Models, Compare Metric Resources,
   Compare Model Metrics) and their screenshots; tutorial ai-core-data screenshots (config-1..3, artifact1-7, sch1-7). */
'use strict';
(function () {
  const LP = window.LP; const L = LP.L; const ai = LP.ai; const U = LP.ui; const ML = LP.ml;
  const { CR, KINDS, PFX } = ML; const M = ML.M; const ts = ML.ts;
  const W = () => U.mw;
  const STEPS = {
    config: ['Enter Name and Executable', 'Input Parameters', 'Input Artifacts', 'Review'],
    deploy: ['Select Scenario', 'Select Executable', 'Select Configuration', 'Duration', 'Review'],
    sched: ['Scenario', 'Executable', 'Configuration', 'Schedule', 'Review'],
    art: ['Select Scenario', 'General Information', 'URL', 'Labels', 'Review'] };
  const ROUTE = { config: 'configs', deploy: 'deployments', sched: 'schedules' };
  const route = w => w.kind === 'art' ? KINDS[w.v.kind][2] : ROUTE[w.kind];
  const LIST = { configs: 'All Configurations', deployments: 'All Deployments', schedules: 'All Schedules', datasets: 'All Datasets', aimodels: 'All Models', results: 'All Result Sets', artifacts: 'All Other Artifacts' };
  const title = w => w.kind === 'config' ? 'Create Configuration' : w.kind === 'deploy' ? 'Create Deployment' : w.kind === 'sched' ? (w.edit ? 'Edit Schedule' : 'Create Schedule') : `Register ${KINDS[w.v.kind][1]}`;
  const vs = e => e ? `value-state="Negative"` : '';
  const vmsg = e => e ? `<div slot="valueStateMessage">${esc(e)}</div>` : '';
  const pdt = d => d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }).replace(/[  ]/g, ' ');
  const DTFMT = 'MMM d, y, h:mm:ss a';

  /* ================= starting the wizards ================= */
  function fresh(kind, p) {
    p = p || {};
    if (kind === 'config') return { kind, step: 0, max: 0, errs: {}, v: { name: '', sc: p.sc || '', ver: p.ver || '', ex: p.ex || '', params: {}, arts: {}, pdesc: false, adesc: true } };
    if (kind === 'deploy') { const st = p.step ? p.step - 1 : 0; return { kind, step: st, max: st, errs: {}, v: { sc: p.sc || '', ex: p.ex || '', cfg: p.cfg || '', dur: 'std', n: 1, unit: 'Hours' } }; }
    if (kind === 'sched') {
      if (p.edit) { const s = p.edit; const c = ML.cfgById(s.config) || {};
        return { kind, step: 4, max: 4, errs: {}, edit: s.id, v: { sc: c.scenario || '', ex: c.executable || '', cfg: s.config, name: s.name, mode: s.mode, at: s.at || '', cron: s.cron || '', start: s.start || '', end: s.end || '' } }; }
      return { kind, step: 0, max: 0, errs: {}, v: { sc: p.sc || '', ex: p.ex || '', cfg: p.cfg || '', name: '', mode: 'once', at: new Date(Date.now() + 36e5).toISOString(), cron: '', start: '', end: '' } };
    }
    return { kind, step: 0, max: 0, errs: {}, v: { kind: p.kind || 'dataset', sc: '', name: '', desc: '', url: '', labels: [{ k: '', v: '' }] } };
  }
  const open = (kind, p) => { if (!LP.rgObj()) { toast('Select a resource group in Workspaces first'); return; } U.mw = fresh(kind, p); go(L(route(U.mw) + '/new')); };
  ML.wizConfig = p => open('config', p);
  ML.wizDeploy = p => open('deploy', p);
  ML.wizSched = p => open('sched', p);
  ML.wizArt = kind => open('art', { kind });

  // the list pages answer /new with the wizard and /metrics with the metrics comparison
  const wrap = (r, kind) => { const orig = LP.pages[r]; LP.pages[r] = ctx => {
    if (ctx.parts[1] === 'new') return LP.needRg(() => { const w = W(); if (!w || route(w) !== r) U.mw = fresh(kind, kind === 'art' ? { kind: Object.keys(KINDS).find(k => KINDS[k][2] === r) } : {}); return page(); });
    if (ctx.parts[1] === 'metrics' && (r === 'executions' || r === 'aimodels')) return LP.needRg(() => metricsPage(r === 'executions' ? 'executions' : 'models', ctx));
    return orig(ctx); }; };
  wrap('configs', 'config'); wrap('deployments', 'deploy'); wrap('schedules', 'sched'); wrap('executions'); ['datasets', 'aimodels', 'results', 'artifacts'].forEach(r => wrap(r, 'art'));

  /* ================= wizard frame ================= */
  function page() {
    const w = W(); const steps = STEPS[w.kind]; const last = steps.length - 1;
    // on narrow steps bars SAP shows only the number of the first step once the user is two steps further
    const bar = `<div class="op-wbar">${steps.map((s, i) => `${i ? `<span class="op-wl ${i <= w.max ? 'on' : ''} ${i === 1 && w.step >= 2 && steps.length > 4 ? 'short' : ''}"></span>` : ''}<div class="op-ws ${i === w.step ? 'cur' : i <= w.max ? 'done' : ''}" ${i <= w.max && i !== w.step ? `tabindex="0" data-cb="${cb(() => goStep(i))}"` : ''}><span class="n">${i + 1}</span>${i === 0 && w.step >= 2 && steps.length > 4 ? '' : `<span class="t">${s}</span>`}</div>`).join('')}</div>`;
    const body = BODY[w.kind][w.step](w);
    const fin = w.kind === 'art' ? 'Add' : w.edit ? 'Edit' : 'Create';
    const html = `<div class="lp-head op-whead">${crumbs([CR, { label: LIST[route(w)], href: L(route(w)) }, { label: title(w) }])}${bar}</div>
      <div class="lp-body op-wbody ml-wbody" id="mlWbody">${body}</div>
      <div class="op-wfoot">${w.step ? `<ui5-button design="Transparent" class="op-wprev" data-cb="${cb(() => goStep(w.step - 1))}">Previous</ui5-button>` : ''}
        <ui5-button design="Emphasized" class="op-wnext" data-cb="${cb(next)}">${w.step === last ? fin : w.step === last - 1 ? 'Review' : 'Next'}</ui5-button>
        <ui5-button design="Transparent" class="op-wcancel" data-cb="${cb(() => { const r = route(w); U.mw = null; go(L(r)); })}">Cancel</ui5-button></div>`;
    return { full: true, cls: 'lp-page op-page op-wpage ml-wpage', html, after: () => { wire(w); ML.wireSearch(); const b = $('#mlWbody'); if (b && w._top) { b.scrollTop = 0; w._top = false; } } };
  }
  const goStep = i => { const w = W(); w.step = i; w.max = Math.max(w.max, i); w.errs = {}; w._top = true; render(); };
  function next() {
    const w = W(); readInputs(w); const errs = VALID[w.kind][w.step](w); w.errs = errs;
    if (Object.keys(errs).length) { render(); const f = $('#mlWbody [value-state="Negative"], #mlWbody .op-werr'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'center' }); return; }
    if (w.step < STEPS[w.kind].length - 1) { goStep(w.step + 1); return; }
    FINISH[w.kind](w);
  }
  // inputs write into the wizard state as the user types (data-f = field of v, data-p = parameter, data-lk/lv = label row)
  function readInputs(w) {
    $$('#mlWbody [data-f]').forEach(el => { if (el.disabled) return; if (el.tagName === 'UI5-DATETIME-PICKER') { const d = el.dateValue; w.v[el.dataset.f] = el.value && d && !isNaN(d) ? d.toISOString() : (el.value ? 'invalid' : ''); } else w.v[el.dataset.f] = el.value; });
    $$('#mlWbody [data-p]').forEach(el => { w.v.params[el.dataset.p] = el.value; });
    $$('#mlWbody [data-lk]').forEach(el => { w.v.labels[+el.dataset.lk].k = el.value; });
    $$('#mlWbody [data-lv]').forEach(el => { w.v.labels[+el.dataset.lv].v = el.value; });
  }
  function wire(w) {
    const b = $('#mlWbody'); if (!b) return;
    // typing in a flagged field clears its error
    $$('[data-f], [data-p], [data-lk], [data-lv]', b).forEach(el => el.addEventListener('input', () => { if (el.getAttribute('value-state') === 'Negative') { el.removeAttribute('value-state'); const r = el.closest('.op-frow'); if (r) r.classList.remove('bad'); } }));
    $$('[data-sel]', b).forEach(el => el.addEventListener('change', e => { readInputs(w); w.errs = {}; SEL[el.dataset.sel](w, e.detail.selectedOption.value); render(); }));
    $$('[data-sw]', b).forEach(el => el.addEventListener('change', () => { readInputs(w); w.v[el.dataset.sw] = el.checked; render(); }));
    $$('[data-mode-d]', b).forEach(el => el.addEventListener('change', () => { if (!el.checked) return; readInputs(w); w.v.dur = el.dataset.modeD; w.errs = {}; render(); }));
    $$('[data-mode]', b).forEach(el => el.addEventListener('change', () => { if (!el.checked) return; readInputs(w); w.v.mode = el.dataset.mode; w.errs = {}; render(); }));
    $$('[data-asg]', b).forEach(el => { el.addEventListener('click', e => e.stopPropagation()); el.addEventListener('change', e => { readInputs(w); const id = el.dataset.asg; const slot = e.detail.selectedOption.value;
      Object.keys(w.v.arts).forEach(k => { if (w.v.arts[k] === id) delete w.v.arts[k]; }); if (slot) w.v.arts[slot] = id; w.errs = {}; render(); }); });
    $$('.ml-dtw', b).forEach(wireTw);
    const ni = $('.ml-durn', b); if (ni) ni.addEventListener('change', () => { w.v.n = ni.value; const r = $('.ml-until', b); if (r) r.textContent = untilText(w.v); });
  }
  const wireTw = i => i.addEventListener('click', () => { const s = i.closest('.ml-dsec'); s.classList.toggle('shut'); i.name = s.classList.contains('shut') ? 'navigation-right-arrow' : 'navigation-down-arrow'; });
  const SEL = {
    sc: (w, v) => { if (w.v.sc === v) return; w.v.sc = v; const s = ML.scen(v); w.v.ver = s && s.versions.length === 1 ? s.versions[0] : ''; w.v.ex = ''; w.v.params = {}; w.v.arts = {}; },
    ver: (w, v) => { if (w.v.ver === v) return; w.v.ver = v; w.v.ex = ''; w.v.params = {}; w.v.arts = {}; },
    ex: (w, v) => { if (w.v.ex === v) return; w.v.ex = v; w.v.params = {}; w.v.arts = {}; },
    unit: (w, v) => { w.v.unit = v; } };
  const h = (n, t, sub) => `<h2 class="op-wh">${n}. ${t}</h2>${sub ? `<p class="op-wsub">${sub}</p>` : ''}`;
  const frow = (label, inner, req, err) => `<div class="op-frow ${err ? 'bad' : ''}"><ui5-label show-colon ${req ? 'required' : ''} wrapping-type="Normal">${label}</ui5-label><div class="op-fin">${inner}</div></div>`;
  const tfield = (label, inner, req) => `<div class="ml-tf"><ui5-label show-colon ${req ? 'required' : ''}>${label}</ui5-label>${inner}</div>`;
  const werr = e => e ? `<ui5-message-strip design="Negative" hide-close-button class="op-werr">${esc(e)}</ui5-message-strip>` : '';
  // review: one section per step with an Edit link back to it
  const rv = (n, t, rows, step) => `<div class="ml-rvs"><h3 class="ml-rvh">${n}.${t}</h3><div class="ml-rv"><div class="ml-rvk">${rows.map(([k, v]) => `<div class="r"><span class="k">${esc(k)}:</span><span class="v">${v}</span></div>`).join('') || '<div class="r"><span class="v muted">None</span></div>'}</div><ui5-link class="ml-rve" data-cb="${cb(() => goStep(step))}">Edit</ui5-link></div></div>`;

  /* ================= shared steps: scenario, executable, configuration ================= */
  const scFilter = w => w.kind === 'deploy' ? s => s.execs.some(e => e.kind === 'serving') : w.kind === 'sched' ? s => s.execs.some(e => e.kind === 'workflow') : () => true;
  const exKind = w => w.kind === 'deploy' ? 'serving' : 'workflow';
  function stepScenario(w, n, sub) {
    const list = ML.sorted('wsc', ML.scenarios().filter(scFilter(w)));
    const rows = list.map(s => `<tr tabindex="0" class="${w.v.sc === s.id ? 'sel' : ''}" data-s="${esc((s.name + ' ' + s.id + ' ' + s.desc).toLowerCase())}" data-cb="${cb(() => { SEL.sc(w, s.id); w.v.cfg = ''; w.errs = {}; render(); })}"><td class="ck"><ui5-radio-button name="wsc" ${w.v.sc === s.id ? 'checked' : ''} accessible-name="Select ${esc(s.name)}"></ui5-radio-button></td><td><b>${esc(s.name)}</b><div class="ml-sub">${esc(s.id)}</div></td><td class="ml-desc">${ML.showMore(s.desc, 44)}</td><td class="nw">${esc(ts(s.created))}</td><td class="nw">${esc(ts(s.changed))}</td><td class="num">${s.execs.length}</td><td class="num">${s.versions.length}</td></tr>`).join('');
    return `${h(n, w.kind === 'sched' ? 'Scenario' : 'Select Scenario', sub)}${werr(w.errs.sc)}<div class="lp-card ml-card ml-wcard">${ML.toolbar('Scenarios', list.length, '', 'wsc')}
      <table class="pm-tab ml-tab ml-rtab"><thead><tr><th class="ck"></th><th>Name</th><th>Description</th><th>Created On ${ML.sortIc('wsc')}</th><th>Changed On</th><th class="num">Executables</th><th class="num">Versions</th></tr></thead><tbody>${rows || `<tr class="none"><td colspan="7">No scenarios with ${exKind(w)} executables. Sync an application in SAP AI Core Administration first.</td></tr>`}</tbody></table><div class="ml-nomatch" style="display:none">No scenarios match your search.</div></div>`;
  }
  function stepExec(w, n) {
    const s = ML.scen(w.v.sc); const list = s ? s.execs.filter(e => e.kind === exKind(w)) : [];
    const t = exKind(w) === 'serving' ? 'Serving Executables' : 'Workflow Executables';
    const rows = list.map(e => `<tr tabindex="0" class="${w.v.ex === e.id ? 'sel' : ''}" data-s="${esc((e.name + ' ' + e.id + ' ' + e.desc).toLowerCase())}" data-cb="${cb(() => { if (w.v.ex !== e.id) { w.v.ex = e.id; w.v.ver = e.ver; w.v.cfg = ''; } w.errs = {}; render(); })}"><td class="ck"><ui5-radio-button name="wex" ${w.v.ex === e.id ? 'checked' : ''} accessible-name="Select ${esc(e.name)}"></ui5-radio-button></td><td><b>${esc(e.name)}</b></td><td class="mono">${esc(e.id)}</td><td class="ml-desc">${ML.showMore(e.desc, 30)}</td><td>${esc(e.ver)}</td><td class="nw">${esc(ts(e.created))}</td><td class="num">${e.params.length}</td><td class="num">${e.inA.length}</td><td class="num">${e.outA.length}</td></tr>`).join('');
    return `${h(n, w.kind === 'sched' ? 'Executable' : 'Select Executable')}${werr(w.errs.ex)}<div class="lp-card ml-card ml-wcard">${ML.toolbar(t, list.length, '', 'wex')}
      <table class="pm-tab ml-tab ml-rtab"><thead><tr><th class="ck"></th><th>Name</th><th>Executable ID</th><th>Description</th><th>Scenario Version</th><th>Created On</th><th class="num">Parameters</th><th class="num">Input Artifacts</th><th class="num">Output Artifacts</th></tr></thead><tbody>${rows || `<tr class="none"><td colspan="9">This scenario has no ${t.toLowerCase()}.</td></tr>`}</tbody></table><div class="ml-nomatch" style="display:none">No executables match your search.</div></div>`;
  }
  // configuration details as shown in the right pane of the configuration steps and dialogs
  const dsec = (k, t, n, inner) => `<section class="ml-sec ml-dsec"><div class="ml-sh"><ui5-icon name="navigation-down-arrow" interactive class="ml-tw ml-dtw" title="Collapse"></ui5-icon><h3 class="ml-cnt" data-t="${esc(t)}">${esc(t)} (${n})</h3><span class="grow"></span><ui5-input class="ml-q" data-k="${k}" placeholder="Search" accessible-name="Search ${esc(t)}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div><div class="ml-dsb">${inner}</div></section>`;
  function cfgDetail(c) {
    if (!c) return `<div class="ml-cdet none">${ML.empty('No configuration selected', 'Select a configuration to see its details.')}</div>`;
    const x = ML.execDef(c.scenario, c.executable); const ps = Object.entries(c.params || {}); const as = Object.entries(c.artifacts || {});
    return `<div class="ml-cdet"><h3 class="ml-cdt">${esc(c.name)}</h3><div class="ml-attrs"><div class="ml-acol"><div class="a"><div class="k">Configuration ID:</div><div class="v">${ML.idCell(c.id)}</div></div><div class="a"><div class="k">Created On:</div><div class="v">${esc(ts(c.created))}</div></div></div>
      <div class="ml-acol"><div class="a"><div class="k">Scenario:</div><div class="v">${esc(ML.scName(c.scenario))}<div>Version ${esc(c.version)}</div></div></div><div class="a"><div class="k">Executable:</div><div class="v">${esc(x ? x.name : c.executable)}</div></div></div></div>
      ${dsec('cdp', 'Parameters', ps.length, `<table class="pm-tab ml-tab"><thead><tr><th>Name</th><th>Value</th></tr></thead><tbody>${ps.map(([k, v]) => `<tr data-s="${esc(k.toLowerCase())}"><td><b>${esc(k)}</b></td><td class="ml-desc">${ML.showMore(v, 40)}</td></tr>`).join('') || '<tr class="none"><td colspan="2">This configuration has no parameters.</td></tr>'}</tbody></table>`)}
      ${dsec('cda', 'Input Artifacts', as.length, `<table class="pm-tab ml-tab"><thead><tr><th>Name</th><th>ID</th><th>Labels</th><th>Type</th></tr></thead><tbody>${as.map(([k, id]) => { const a = ML.artById(id); return `<tr data-s="${esc(k.toLowerCase())}"><td><b>${esc(k)}</b></td><td>${ML.idCell(id)}</td><td>${ML.labelsCell(a ? a.labels || [] : [])}</td><td>${esc(a ? a.kind : 'deleted')}</td></tr>`; }).join('') || '<tr class="none"><td colspan="4">This configuration does not have any input artifacts.</td></tr>'}</tbody></table>`)}</div>`;
  }
  ML.cfgDetail = cfgDetail;
  function stepConfig(w, n) {
    const list = ML.sorted('wcf', LP.inRg(ai().configs).filter(c => c.scenario === w.v.sc && c.executable === w.v.ex));
    const cur = ML.cfgById(w.v.cfg);
    const rows = list.map(c => `<tr tabindex="0" class="${w.v.cfg === c.id ? 'sel' : ''}" data-s="${esc((c.name + ' ' + c.id).toLowerCase())}" data-cb="${cb(() => { w.v.cfg = c.id; w.errs = {}; render(); })}"><td class="ck"><ui5-radio-button name="wcf" ${w.v.cfg === c.id ? 'checked' : ''} accessible-name="Select ${esc(c.name)}"></ui5-radio-button></td><td><b>${esc(c.name)}</b><div class="mono ml-sub2">${c.id}</div><div class="ml-sub">Created On: <span>${esc(ts(c.created))}</span></div></td></tr>`).join('');
    const link = `<ui5-link class="ml-newcfg" data-cb="${cb(() => { const s = ML.scen(w.v.sc); const x = ML.execDef(w.v.sc, w.v.ex); ML.wizConfig({ sc: w.v.sc, ver: x ? x.ver : s && s.versions[0], ex: w.v.ex }); })}">create a configuration.</ui5-link>`;
    return `${h(n, w.kind === 'sched' ? 'Configuration' : 'Select a configuration')}<p class="op-wsub">You can ${link}</p>${werr(w.errs.cfg)}
      <div class="ml-csplit"><div class="ml-pane ml-cpl">${ML.toolbar('Configurations', list.length, '', 'wcf')}<table class="pm-tab ml-tab ml-rtab"><thead><tr><th class="ck"></th><th>Name / ID</th></tr></thead><tbody>${rows || '<tr class="none"><td colspan="2">No configurations for this executable in this resource group yet.</td></tr>'}</tbody></table><div class="ml-nomatch" style="display:none">No configurations match your search.</div></div>
      <div class="ml-pane ml-cpr">${cfgDetail(cur)}</div></div>`;
  }
  const needSc = w => w.v.sc ? {} : { sc: 'Select a scenario.' };
  const needEx = w => w.v.ex ? {} : { ex: 'Select an executable.' };
  const needCfg = w => w.v.cfg && ML.cfgById(w.v.cfg) ? {} : { cfg: 'Select a configuration.' };
  const scRows = w => [['Scenario Name', esc(ML.scName(w.v.sc))]];
  const exRows = w => { const x = ML.execDef(w.v.sc, w.v.ex); return [['Executable Name', esc(x ? x.name : w.v.ex)], ['Scenario Version', esc(x ? x.ver : '')]]; };
  const cfRows = w => { const c = ML.cfgById(w.v.cfg); return [['Configuration Name', esc(c ? c.name : '-')], ['Configuration ID', `<span class="mono">${esc(w.v.cfg)}</span>`]]; };

  /* ================= Create Configuration ================= */
  function cfg1(w) {
    const e = w.errs; const scs = ML.scenarios(); const s = ML.scen(w.v.sc); const exs = s ? s.execs.filter(x => !w.v.ver || x.ver === w.v.ver) : [];
    const opt = (val, text, cur, extra) => `<ui5-option value="${esc(val)}" ${cur === val ? 'selected' : ''} ${extra || ''}>${esc(text)}</ui5-option>`;
    return `${h(1, 'Enter Name and Executable')}
      ${frow('Configuration Name', `<ui5-input data-f="name" class="ml-cname" value="${esc(w.v.name)}" maxlength="256" ${vs(e.name)} accessible-name="Configuration Name">${vmsg(e.name)}</ui5-input>`, true, e.name)}
      ${frow('Scenario', `<ui5-select data-sel="sc" class="ml-csc" ${vs(e.sc)} accessible-name="Scenario">${opt('', '', w.v.sc)}${scs.map(x => opt(x.id, x.name, w.v.sc)).join('')}${vmsg(e.sc)}</ui5-select>`, true, e.sc)}
      ${frow('Version', `<ui5-select data-sel="ver" class="ml-cver" ${s ? '' : 'disabled'} ${vs(e.ver)} accessible-name="Version">${opt('', '', w.v.ver)}${(s ? s.versions : []).map(v => opt(v, v, w.v.ver)).join('')}${vmsg(e.ver)}</ui5-select>`, true, e.ver)}
      ${frow('Executable', `<ui5-select data-sel="ex" class="ml-cex" ${w.v.ver ? '' : 'disabled'} ${vs(e.ex)} accessible-name="Executable">${opt('', '', w.v.ex)}${exs.map(x => opt(x.id, x.name, w.v.ex, `additional-text="${x.kind === 'serving' ? 'Serving Executable' : 'Workflow Executable'}"`)).join('')}${vmsg(e.ex)}</ui5-select>`, true, e.ex)}
      ${learn('Choose a <b>workflow executable</b> to train (then start an execution with the configuration) or a <b>serving executable</b> to deploy (then start a deployment). For a generative AI model, choose scenario <b>foundation-models</b> and the executable of the model provider.', 'docs')}`;
  }
  const exOf = w => ML.execDef(w.v.sc, w.v.ex);
  function cfg2(w) {
    const x = exOf(w); const ps = x ? x.params : [];
    ps.forEach(p => { if (w.v.params[p.n] === undefined) w.v.params[p.n] = p.def !== undefined ? p.def : ''; });
    const right = `<ui5-switch class="ml-pdesc" data-sw="pdesc" ${w.v.pdesc ? 'checked' : ''} accessible-name="Enable Description"></ui5-switch><span class="ml-swl">Enable Description</span><ui5-button design="Transparent" class="ml-preset" data-cb="${cb(() => { ps.forEach(p => { w.v.params[p.n] = p.def !== undefined ? p.def : ''; }); w.errs = {}; render(); })}">Reset</ui5-button>`;
    return `${h(2, 'Input Parameters')}<div class="op-wsh plain"><span>Configuration Parameters (${ps.length})</span><span class="grow"></span>${ps.length ? right : ''}</div>
      ${ps.map(p => { const err = w.errs['p_' + p.n]; return `${frow(esc(p.n), `<div class="ml-pin"><ui5-input data-p="${esc(p.n)}" value="${esc(w.v.params[p.n])}" ${vs(err)} accessible-name="${esc(p.n)}">${vmsg(err)}</ui5-input>${p.def !== undefined ? `<div class="ml-sub">Default: ${esc(p.def) || '(empty)'}</div>` : ''}${w.v.pdesc ? `<div class="ml-pd"><span>Type: ${esc(p.type)}</span>${p.desc ? `<span>${esc(p.desc)}</span>` : ''}</div>` : ''}</div>`, p.def === undefined, err)}`; }).join('') || '<p class="ml-none">The selected executable has no input parameters. Choose Next.</p>'}`;
  }
  function cfg3(w) {
    const x = exOf(w); const ins = x ? x.inA : []; const all = ML.arts(null);
    const kinds = new Set(ins.map(i => i.kind)); const list = all.slice().sort((a, b) => (kinds.has(b.kind) - kinds.has(a.kind)) || (Date.parse(b.created) - Date.parse(a.created)));
    const nSel = ins.filter(i => ML.artById(w.v.arts[i.n])).length;
    const left = `<div class="ml-pane ml-apl"><div class="ml-tb"><h3>Selected Artifacts (${nSel}/${ins.length})</h3></div><p class="op-wd">To assign your input artifacts, use the "Assignment" column in the Available Artifacts table.</p>
      ${ins.map(i => { const a = ML.artById(w.v.arts[i.n]); const err = w.errs['a_' + i.n]; return `<div class="ml-slot ${err ? 'bad' : ''}"><ui5-label show-colon required>${esc(i.n)}</ui5-label><div class="ml-slotv">${a ? `<span class="ml-slotn" title="${esc(a.name)}">${esc(a.name)}</span><ui5-icon name="decline" interactive title="Remove" data-cb="${cb(() => { delete w.v.arts[i.n]; render(); })}"></ui5-icon>` : `<span class="muted">Select a ${esc(i.kind)}</span>`}</div>${err ? `<div class="op-ferr">${esc(err)}</div>` : ''}</div>`; }).join('') || '<p class="ml-none">The selected executable has no input artifacts. Choose Review.</p>'}</div>`;
    const right = `<div class="ml-pane ml-apr">${ML.toolbar('Available Artifacts', list.length, `<ui5-switch data-sw="adesc" ${w.v.adesc ? 'checked' : ''} accessible-name="Enable Description"></ui5-switch><span class="ml-swl">Enable Description</span>`, 'wart')}
      <table class="pm-tab ml-tab"><thead><tr><th>Name / ID</th>${w.v.adesc ? '<th>Description</th>' : ''}<th>URL</th><th>Type</th><th>Scenario</th><th>Labels</th><th>Created On</th><th>Assignment</th></tr></thead><tbody>${list.map(a => { const slots = ins.filter(i => i.kind === a.kind); const cur = Object.keys(w.v.arts).find(k => w.v.arts[k] === a.id) || '';
        return `<tr data-s="${esc((a.name + ' ' + a.id + ' ' + a.kind).toLowerCase())}" class="${cur ? 'sel' : ''}"><td><b>${esc(a.name)}</b>${ML.idCell(a.id)}</td>${w.v.adesc ? `<td class="ml-desc">${ML.showMore(a.desc || '-', 16)}</td>` : ''}<td class="ml-urlc">${ML.showMore(a.url, 14)}</td><td>${esc(a.kind)}</td><td>${esc(ML.scName(a.scenario))}</td><td>${ML.labelsCell(a.labels || [])}</td><td class="nw">${esc(ts(a.created))}</td>
          <td><ui5-select class="ml-asg" data-asg="${a.id}" ${slots.length ? '' : 'disabled title="No input artifact of this executable has this type"'} accessible-name="Assignment of ${esc(a.name)}"><ui5-option value="" ${cur ? '' : 'selected'}></ui5-option>${slots.map(i => `<ui5-option value="${esc(i.n)}" ${cur === i.n ? 'selected' : ''}>${esc(i.n)}</ui5-option>`).join('')}</ui5-select></td></tr>`; }).join('') || `<tr class="none"><td colspan="8">No artifacts are registered in this resource group. Register a dataset first (Datasets > Add).</td></tr>`}</tbody></table><div class="ml-nomatch" style="display:none">No artifacts match your search.</div></div>`;
    return `${h(3, 'Input Artifacts')}<div class="ml-asplit">${left}${right}</div>`;
  }
  function cfg4(w) {
    const x = exOf(w);
    return `${h(4, 'Review')}${rv(1, 'Name and Executable', [['Configuration Name', esc(w.v.name)], ['Scenario Name', esc(ML.scName(w.v.sc))], ['Scenario Version', esc(w.v.ver)], ['Executable Name', esc(x ? x.name : w.v.ex)]], 0)}
      ${rv(2, 'Input Parameters', (x ? x.params : []).map(p => [p.n, esc(w.v.params[p.n] || '')]), 1)}
      ${rv(3, 'Input Artifacts', (x ? x.inA : []).map(i => { const a = ML.artById(w.v.arts[i.n]); return [i.n, a ? `${esc(a.name)} <span class="mono muted">${a.id}</span>` : '-']; }), 2)}`;
  }

  /* ================= Create Deployment ================= */
  const untilText = v => { const n = parseInt(v.n, 10); if (!(n > 0)) return '-'; return pdt(new Date(Date.now() + n * { Minutes: 6e4, Hours: 36e5, Days: 864e5 }[v.unit])); };
  function dep4(w) {
    const v = w.v; const e = w.errs.n;
    return `${h(4, 'Duration', 'Optional: choose how long the deployment runs. With a custom duration, the deployment is stopped and deleted when its running until time is reached.')}
      <div class="ml-durs"><ui5-radio-button name="wdur" text="Standard" data-mode-d="std" class="ml-dstd" ${v.dur === 'std' ? 'checked' : ''}></ui5-radio-button><p class="op-wd ml-indent2">Your runtime sets the standard duration. In SAP AI Core it is unlimited: the deployment runs until you stop it.</p>
      <ui5-radio-button name="wdur" text="Custom" data-mode-d="custom" class="ml-dcus" ${v.dur === 'custom' ? 'checked' : ''}></ui5-radio-button>
      ${v.dur === 'custom' ? `<div class="ml-dcrow ml-indent2"><ui5-step-input class="ml-durn" data-f="n" value="${esc(v.n)}" min="1" max="999" ${vs(e)} accessible-name="Duration">${vmsg(e)}</ui5-step-input><ui5-select data-sel="unit" class="ml-dunit" accessible-name="Unit">${['Minutes', 'Hours', 'Days'].map(u => `<ui5-option value="${u}" ${v.unit === u ? 'selected' : ''}>${u}</ui5-option>`).join('')}</ui5-select></div><p class="op-wd ml-indent2">Running until about: <b class="ml-until">${esc(untilText(v))}</b> (counted from the time you choose Create)</p>` : ''}</div>`;
  }
  const durRows = w => [['Duration', w.v.dur === 'std' ? 'Standard (unlimited)' : `${esc(w.v.n)} ${esc(w.v.unit)}`]];
  function dep5(w) {
    return `${h(5, 'Review')}${rv(1, 'Scenario', scRows(w), 0)}${rv(2, 'Executable', exRows(w), 1)}${rv(3, 'Configuration', cfRows(w), 2)}${rv(4, 'Duration', durRows(w), 3)}
      ${learn('After you have created a deployment, you can\'t change its duration. You can change its configuration later with <b>Update</b>.', 'docs')}`;
  }

  /* ================= Create / Edit Schedule ================= */
  function sch4(w) {
    // both kinds are always shown, as in SAP AI Launchpad; the fields of the kind not chosen are disabled
    const v = w.v; const e = w.errs; const once = v.mode === 'once';
    const dt = (f, label, req, off) => { const val = !off && v[f] && v[f] !== 'invalid' ? pdt(new Date(v[f])) : ''; return frow(label, `<ui5-datetime-picker data-f="${f}" class="ml-dt-${f}" format-pattern="${DTFMT}" placeholder="Enter Date/Time" value="${esc(val)}" ${off ? 'disabled' : ''} ${vs(e[f])} accessible-name="${label}">${vmsg(e[f])}</ui5-datetime-picker>`, req, e[f]); };
    return `${h(4, 'Schedule')}<div class="ml-sform">
      ${frow('Name', `<ui5-input data-f="name" class="ml-sname" value="${esc(v.name)}" maxlength="256" ${vs(e.name)} accessible-name="Name">${vmsg(e.name)}</ui5-input>`, true, e.name)}
      <div class="ml-smode"><ui5-radio-button name="wsm" text="One-time" data-mode="once" class="ml-once" ${once ? 'checked' : ''}></ui5-radio-button></div>
      ${dt('at', 'Date', true, !once)}
      <div class="ml-smode"><ui5-radio-button name="wsm" text="Recurring" data-mode="cron" class="ml-rec" ${once ? '' : 'checked'}></ui5-radio-button></div>
      ${frow('Cron Expression', `<div class="ml-pin"><ui5-input data-f="cron" class="ml-cron" value="${esc(once ? '' : v.cron)}" ${once ? 'disabled' : ''} ${vs(e.cron)} accessible-name="Cron Expression">${vmsg(e.cron)}</ui5-input><div class="ml-sub">Cron Expression Entered Is in UTC Time.</div></div>`, true, e.cron)}
      ${dt('start', 'Start', false, once)}${dt('end', 'End', false, once)}</div>
      ${learn('Cron has five fields: <span class="mono">minute hour day-of-month month day-of-week</span>, in UTC. Examples: <span class="mono">0 2 * * *</span> every night at 02:00, <span class="mono">*/30 * * * *</span> every 30 minutes, <span class="mono">0 8 * * 1-5</span> weekdays at 08:00. Without a start the schedule starts now; without an end it runs until you stop it.', 'docs')}`;
  }
  const schRows = w => { const v = w.v; return [['Name', esc(v.name)]].concat(v.mode === 'once' ? [['Date', esc(pdt(new Date(v.at)))]] : [['Cron Expression', `<span class="mono">${esc(v.cron)}</span> (UTC)`], ['Start', v.start ? esc(pdt(new Date(v.start))) : 'Now'], ['End', v.end ? esc(pdt(new Date(v.end))) : 'No end']]); };
  function sch5(w) { return `${h(5, 'Review')}${rv(1, 'Scenario', scRows(w), 0)}${rv(2, 'Executable', exRows(w), 1)}${rv(3, 'Configuration', cfRows(w).slice(0, 1), 2)}${rv(4, 'Schedule', schRows(w), 3)}`; }

  /* ================= Register artifact ================= */
  function art2(w) {
    const e = w.errs;
    return `${h(2, 'General Information', 'Enter a name and description')}<div class="ml-tform">${tfield('Name', `<ui5-input data-f="name" class="ml-aname" value="${esc(w.v.name)}" maxlength="256" ${vs(e.name)} accessible-name="Name">${vmsg(e.name)}</ui5-input>`, true)}
      ${tfield('Description', `<ui5-textarea data-f="desc" class="ml-adsc" value="${esc(w.v.desc)}" rows="4" maxlength="5000" growing accessible-name="Description"></ui5-textarea>`)}</div>`;
  }
  const secretOf = url => (/^ai:\/\/([^/]+)\//.exec(url || '') || [])[1];
  function art3(w) {
    const single = KINDS[w.v.kind][1]; const e = w.errs.url; const sec = secretOf(w.v.url); const rg = ai().rg;
    const known = (ai().osSecrets || []).filter(s => s.rg === rg).map(s => s.name);
    return `${h(3, 'URL', `Enter a ${single.toLowerCase()} URL`)}<div class="ml-tform">${tfield(`${single} URL`, `<ui5-input data-f="url" class="ml-aurl" value="${esc(w.v.url)}" placeholder="ai://<object store secret>/<path>" ${vs(e)} accessible-name="${single} URL">${vmsg(e)}</ui5-input>`, true)}
      ${sec && !known.includes(sec) ? `<ui5-message-strip design="Critical" hide-close-button class="ml-strip">Resource group ${esc(rg)} has no object store secret named "${esc(sec)}". You can register the ${single.toLowerCase()}, but executions and deployments that use it fail until the secret exists (SAP AI Core Administration > Object Store Secrets).</ui5-message-strip>` : ''}
      ${learn(`The URL has the form <span class="mono">ai://&lt;object store secret&gt;/&lt;path&gt;</span>: the name of an object store secret of this resource group, then the path below that secret's path prefix (for a file, the folder that holds it). Object store secrets here: ${known.length ? known.map(k => `<span class="mono">${esc(k)}</span>`).join(', ') : 'none yet'}.`, 'docs')}</div>`;
  }
  function art4(w) {
    const ls = w.v.labels;
    return `${h(4, 'Labels', 'Add labels and values')}<div class="lp-card ml-card ml-wcard"><div class="ml-tb"><h3>Labels (${ls.filter(l => l.k).length})</h3><span class="grow"></span><ui5-button design="Emphasized" class="ml-ladd" ${ls.length >= 10 ? 'disabled' : ''} data-cb="${cb(() => { readInputs(w); ls.push({ k: '', v: '' }); render(); })}">Add</ui5-button></div>
      <table class="pm-tab ml-tab ml-ltab"><thead><tr><th>Key</th><th>Value</th><th></th></tr></thead><tbody>${ls.map((l, i) => { const ek = w.errs['lk' + i], ev = w.errs['lv' + i]; return `<tr><td><div class="ml-lk"><span class="ml-pfx">${PFX}</span><ui5-input data-lk="${i}" value="${esc(l.k)}" ${vs(ek)} accessible-name="Label key ${i + 1}">${vmsg(ek)}</ui5-input></div></td><td><ui5-input data-lv="${i}" value="${esc(l.v)}" ${vs(ev)} accessible-name="Label value ${i + 1}">${vmsg(ev)}</ui5-input></td><td class="ck"><ui5-button design="Transparent" icon="decline" tooltip="Remove" data-cb="${cb(() => { readInputs(w); ls.splice(i, 1); if (!ls.length) ls.push({ k: '', v: '' }); w.errs = {}; render(); })}"></ui5-button></td></tr>`; }).join('')}</tbody></table></div>`;
  }
  function art5(w) {
    const single = KINDS[w.v.kind][1]; const ls = w.v.labels.filter(l => l.k);
    return `${h(5, 'Review')}${rv(1, 'Scenario', scRows(w), 0)}${rv(2, 'General Information', [['Name', esc(w.v.name)], ['Description', esc(w.v.desc || '-')]], 1)}${rv(3, 'URL', [[`${single} URL`, `<span class="mono">${esc(w.v.url)}</span>`]], 2)}
      <div class="ml-rvs"><h3 class="ml-rvh">4.Labels</h3><div class="ml-rv"><div class="ml-rvk wide"><b>Labels (${ls.length})</b><table class="pm-tab ml-tab"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${ls.map(l => `<tr><td class="mono">${esc(PFX + l.k)}</td><td>${esc(l.v)}</td></tr>`).join('') || '<tr class="none"><td colspan="2">No labels.</td></tr>'}</tbody></table></div><ui5-link class="ml-rve" data-cb="${cb(() => goStep(3))}">Edit</ui5-link></div></div>`;
  }

  /* ================= steps, validation and finishing per wizard ================= */
  const BODY = {
    config: [cfg1, cfg2, cfg3, cfg4],
    deploy: [w => stepScenario(w, 1), w => stepExec(w, 2), w => stepConfig(w, 3), dep4, dep5],
    sched: [w => stepScenario(w, 1), w => stepExec(w, 2), w => stepConfig(w, 3), sch4, sch5],
    art: [w => stepScenario(w, 1, 'Select a scenario to link to the artifact'), art2, art3, art4, art5] };
  const ok = () => ({});
  const VALID = {
    config: [w => { const e = {}; if (!w.v.name.trim()) e.name = 'Enter a configuration name.'; if (!w.v.sc) e.sc = 'Select a scenario.'; else if (!w.v.ver) e.ver = 'Select a version.'; else if (!w.v.ex) e.ex = 'Select an executable.'; return e; },
      w => { const e = {}; (exOf(w) || { params: [] }).params.forEach(p => { const val = String(w.v.params[p.n] ?? ''); if (p.def === undefined && !val.trim()) e['p_' + p.n] = 'Enter a value. This parameter is mandatory.'; else if (val.length > 5000) e['p_' + p.n] = 'A value can have up to 5000 characters.'; }); return e; },
      w => { const e = {}; (exOf(w) || { inA: [] }).inA.forEach(i => { if (!ML.artById(w.v.arts[i.n])) e['a_' + i.n] = `Assign a ${i.kind} to this input artifact.`; }); return e; }, ok],
    deploy: [needSc, needEx, needCfg, w => { if (w.v.dur !== 'custom') return {}; const n = Number(w.v.n); return Number.isInteger(n) && n >= 1 && n <= 999 ? {} : { n: 'Enter a whole number from 1 to 999.' }; }, ok],
    sched: [needSc, needEx, needCfg, w => {
      const v = w.v; const e = {}; if (!v.name.trim()) e.name = 'Enter a name.';
      if (v.mode === 'once') { if (!v.at) e.at = 'Enter a date and time.'; else if (v.at === 'invalid') e.at = `Enter a date in the format "${pdt(new Date())}".`; else if (Date.parse(v.at) <= Date.now()) e.at = 'Choose a date and time in the future.'; }
      else {
        if (!v.cron.trim()) e.cron = 'Enter a cron expression.'; else if (!ML.parseCron(v.cron)) e.cron = 'Enter a valid cron expression with five fields: minute hour day-of-month month day-of-week.';
        ['start', 'end'].forEach(f => { if (v[f] === 'invalid') e[f] = `Enter a date in the format "${pdt(new Date())}".`; });
        if (!e.end && v.end && Date.parse(v.end) <= Date.now()) e.end = 'The end must be in the future.';
        if (!e.end && !e.start && v.start && v.end && Date.parse(v.end) <= Date.parse(v.start)) e.end = 'The end must be after the start.';
      }
      return e; }, ok],
    art: [needSc, w => w.v.name.trim() ? {} : { name: 'Enter a name.' },
      w => { const u = w.v.url.trim(); return !u ? { url: 'Enter a URL.' } : !/^ai:\/\/[a-z0-9-_.]+\/\S+$/i.test(u) ? { url: 'Enter a URL in the format ai://<object store secret>/<path>.' } : {}; },
      w => { const e = {}; const seen = {}; w.v.labels.forEach((l, i) => { const k = l.k.trim(); if (!k && !l.v) return; if (!k) e['lk' + i] = 'Enter a key.'; else if (!/^[\w.-]+$/.test(k)) e['lk' + i] = 'Use letters, numbers, dots, hyphens and underscores.'; else if (seen[k]) e['lk' + i] = 'This key is used twice.'; else if (!l.v) e['lv' + i] = 'Enter a value.'; seen[k] = 1; }); return e; }, ok] };
  const FINISH = {
    config: w => { const v = w.v; const x = exOf(w); const params = {}; (x ? x.params : []).forEach(p => { const val = String(v.params[p.n] ?? ''); if (val !== '' || p.def === undefined) params[p.n] = val; });
      const arts = {}; (x ? x.inA : []).forEach(i => { arts[i.n] = v.arts[i.n]; });
      const c = { id: guid(), name: v.name.trim(), rg: ai().rg, scenario: v.sc, executable: v.ex, version: v.ver, params, artifacts: arts, created: now() };
      ai().configs.push(c); U.mw = null; save(); toast('Configuration created'); go(L('configs/' + c.id)); },
    deploy: w => { const c = ML.cfgById(w.v.cfg); const d = ML.newDep(c, w.v.dur === 'std' ? 'Standard' : { n: +w.v.n, unit: w.v.unit }); U.mw = null; toast('Deployment created'); go(L('deployments/' + d.id)); },
    sched: w => { const v = w.v; const a = ai(); const t = now();
      const fields = { name: v.name.trim(), config: v.cfg, mode: v.mode, at: v.mode === 'once' ? v.at : '', cron: v.mode === 'cron' ? v.cron.trim().replace(/\s+/g, ' ') : '', start: v.mode === 'cron' ? v.start : '', end: v.mode === 'cron' ? v.end : '' };
      let s = w.edit && a.schedules.find(x => x.id === w.edit);
      if (s) { Object.assign(s, fields, { changed: t }); if (s.mode === 'cron') s.last = t; if (s.mode === 'once' && Date.parse(s.at) > Date.now()) { s.ran = null; s.status = 'ACTIVE'; } }
      else { s = Object.assign({ id: guid(), rg: a.rg, status: 'ACTIVE', created: t, changed: t, last: v.mode === 'cron' ? t : '' }, fields); a.schedules.push(s); }
      M().schSel = s.id; U.mw = null; save(); toast(w.edit ? 'Schedule updated' : 'Schedule created'); go(L('schedules')); },
    art: w => { const v = w.v; const t = now();
      const x = { id: guid(), name: v.name.trim(), kind: v.kind, url: v.url.trim(), scenario: v.sc, desc: v.desc.trim(), labels: v.labels.filter(l => l.k.trim()).map(l => ({ k: PFX + l.k.trim(), v: l.v })), exec: '', rg: ai().rg, created: t, changed: t };
      ai().artifacts.push(x); U.mw = null; save(); toast(`${KINDS[v.kind][1]} added`); go(L(KINDS[v.kind][2] + (v.kind === 'model' ? '/' + x.id : ''))); } };

  /* ================= dialogs: Create Execution, Update Deployment ================= */
  function cfgPickDlg(o) {
    const { d, close } = dialogShell(o.title, 'xl'); d.classList.add('lp-dlg', 'ml-cdlg'); let sel = o.sel || '';
    const draw = () => {
      const rows = o.list.map(c => { const x = ML.execDef(c.scenario, c.executable); const cur = o.current === c.id;
        return `<tr tabindex="0" data-id="${c.id}" class="${sel === c.id ? 'sel' : ''} ${cur ? 'off' : ''}" data-s="${esc((c.name + ' ' + c.id).toLowerCase())}"><td class="ck"><ui5-radio-button name="dcf" ${sel === c.id ? 'checked' : ''} ${cur ? 'disabled' : ''} accessible-name="Select ${esc(c.name)}"></ui5-radio-button></td><td><b>${esc(c.name)}</b>${cur ? ' <ui5-icon name="message-information" class="ml-curi" title="Current configuration of this deployment"></ui5-icon>' : ''}</td><td>${esc(ML.scName(c.scenario))}<div class="ml-sub">Version ${esc(c.version)}</div></td><td>${esc(x ? x.name : c.executable)}</td><td class="nav"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`; }).join('');
      d.innerHTML = `<div class="dlg-content ml-cdlgc"><div class="ml-pane ml-cdl"><div class="ml-tb"><h3 class="ml-cnt" data-t="Select a configuration">Select a configuration</h3><span class="grow"></span><ui5-input class="ml-q" data-k="dcf" placeholder="Search" value="${esc(M().q.dcf || '')}" accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <table class="pm-tab ml-tab ml-rtab"><thead><tr><th class="ck"></th><th>Name</th><th>Scenario</th><th>Executable</th><th class="nav"></th></tr></thead><tbody>${rows || `<tr class="none"><td colspan="5">${o.empty}</td></tr>`}</tbody></table><div class="ml-nomatch" style="display:none">No configurations match your search.</div></div>
        <div class="ml-pane ml-cdr">${cfgDetail(ML.cfgById(sel || o.current))}</div></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok" ${sel ? '' : 'disabled'}>${o.okLabel}</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
      $$('tr[data-id]', d).forEach(tr => tr.addEventListener('click', () => { if (tr.classList.contains('off')) return; sel = tr.dataset.id; draw(); }));
      $$('.ml-dtw', d).forEach(wireTw); ML.wireSearch(d);
      // the count follows the search, but the heading of this dialog has no count
      const hh = $('.ml-cnt', d); if (hh) hh.removeAttribute('data-t');
      $('.no', d).addEventListener('click', close);
      $('.ok', d).addEventListener('click', () => { const c = ML.cfgById(sel); if (!c) return; close(); o.onOk(c); });
    };
    draw();
  }
  ML.createExecDlg = () => {
    if (!LP.rgObj()) { toast('Select a resource group in Workspaces first'); return; }
    const list = ML.sorted('dcf', LP.inRg(ai().configs).filter(c => { const x = ML.execDef(c.scenario, c.executable); return x ? x.kind === 'workflow' : c.scenario === 'learning'; }));
    cfgPickDlg({ title: 'Create Execution', list, okLabel: 'Create', empty: 'No configurations of workflow executables in this resource group. Create a configuration first.',
      onOk: c => { const e = ML.newExec(c); if (!e) return; commit('Execution created'); go(L('executions/' + e.id)); } });
  };
  ML.updateDlg = dep => {
    const cur = ML.cfgById(dep.config);
    const list = ML.sorted('dcf', LP.inRg(ai().configs).filter(c => cur ? c.scenario === cur.scenario && c.executable === cur.executable : true));
    cfgPickDlg({ title: 'Update Deployment', list, okLabel: 'Update', current: dep.config, empty: 'No configurations of this serving executable.',
      onOk: c => { ML.updateDep(dep, c); commit('Deployment is being updated'); } });
  };

  /* ================= Metrics Overview: compare executions or models ================= */
  const MS = () => M().met = M().met || {};
  function items(src, ids) {
    return ids.map(id => {
      if (src === 'executions') { const e = ML.exById(id); if (!e) return null; const c = ML.cfgById(e.config); return { id, label: id, sub: c ? c.name : '', e, c }; }
      const a = ML.artById(id); if (!a) return null; const e = a.exec ? ML.exById(a.exec) : null; return { id, label: a.name, sub: a.id, e, c: e ? ML.cfgById(e.config) : null, art: a };
    }).filter(Boolean);
  }
  const isModelMetric = r => (r.labels || []).some(l => /Artifact\.name$/.test(l.k));
  const metricsOf = (it, scope) => !it.e ? [] : it.e.metrics.filter(r => (scope === 'model' ? isModelMetric(r) : scope === 'exec' ? !isModelMetric(r) : true) && (!it.art || !isModelMetric(r) || r.labels.some(l => l.v === it.art.name)));
  const latest = (it, name) => { const rs = metricsOf(it).filter(r => r.name === name); if (!rs.length) return null; return rs.reduce((a, b) => (b.step > a.step || (b.step === a.step && b.ts > a.ts)) ? b : a).value; };
  const metricNames = list => [...new Set(list.flatMap(it => metricsOf(it).map(r => r.name)))];
  const paramNames = list => [...new Set(list.flatMap(it => Object.keys((it.c && it.c.params) || {})))];

  function metricsPage(src, ctx) {
    const ids = String(ctx.q.ids || '').split(',').filter(Boolean).slice(0, 5); const st = MS(); const key = src + ':' + ids.join(',');
    if (st.key !== key) { st.key = key; st.hidden = []; st.view = 'board'; st.show = { cfg: true, exec: true, model: true }; st.full = false; }
    const all = items(src, ids); const vis = all.filter(it => !st.hidden.includes(it.id));
    const back = src === 'executions' ? L('executions') : L('aimodels'); const listLabel = src === 'executions' ? 'All Executions' : 'All Models';
    const sel = `<div class="ml-msel"><div class="ml-mselh"><ui5-button design="Transparent" icon="navigation-left-arrow" tooltip="Back" data-cb="${cb(() => go(back))}"></ui5-button><h3>My Selection (${all.length})</h3></div>
      <table class="pm-tab ml-tab"><thead><tr><th class="ck"></th><th>${src === 'executions' ? 'Execution ID' : 'Model Name'}</th></tr></thead><tbody>${all.map((it, i) => { const off = st.hidden.includes(it.id); return `<tr class="${off ? 'off' : ''}"><td class="ck"><ui5-button design="Transparent" icon="${off ? 'hide' : 'show'}" class="ml-eye" tooltip="${off ? 'Show' : 'Hide'}" data-cb="${cb(() => { if (off) st.hidden = st.hidden.filter(x => x !== it.id); else st.hidden.push(it.id); render(); })}"></ui5-button></td><td><span class="ml-sw" style="background:${CHART_COLORS[i % CHART_COLORS.length]}"></span><b class="${src === 'executions' ? 'mono' : ''}">${esc(it.label)}</b><div class="ml-sub">${esc(it.sub)}</div></td></tr>`; }).join('') || `<tr class="none"><td colspan="2">Nothing selected. Go back and select up to five ${src}.</td></tr>`}</tbody></table></div>`;
    const seg = `<ui5-segmented-button class="ml-mview" accessible-name="View"><ui5-segmented-button-item data-v="board" ${st.view === 'board' ? 'selected' : ''}>Visual Board</ui5-segmented-button-item><ui5-segmented-button-item data-v="cmp" ${st.view === 'cmp' ? 'selected' : ''}>Comparison View</ui5-segmented-button-item></ui5-segmented-button>`;
    const right = `<div class="ml-mcmp"><div class="ml-mcmph"><h3>Metrics Comparison</h3><span class="grow"></span>${seg}<ui5-button design="Transparent" icon="${st.full ? 'exit-full-screen' : 'full-screen'}" tooltip="${st.full ? 'Exit Full Screen' : 'Full Screen'}" data-cb="${cb(() => { st.full = !st.full; render(); })}"></ui5-button></div>
      ${st.view === 'board' ? board(src, all, vis) : compare(src, vis)}</div>`;
    return { full: true, cls: 'lp-page ml-page', html: `<div class="lp-head ml-lhead">${crumbs([CR, { label: listLabel, href: back }, { label: 'Metrics Overview' }])}</div>
      <div class="lp-body ml-body ml-mbody">${learn(`Compare the metrics that ${src === 'executions' ? 'the selected executions' : 'the executions that trained the selected models'} logged (with <span class="mono">tracking.log_metrics</span> in the training code). The <b>Visual Board</b> holds charts you add; the <b>Comparison View</b> puts configuration parameters and metrics side by side. Hide an entry with the eye icon.`, 'docs')}
      <div class="ml-msplit ${st.full ? 'full' : ''}">${st.full ? '' : sel}${right}</div></div>`,
      after: () => { const s = $('.ml-mview'); if (s) s.addEventListener('selection-change', e => { st.view = (e.detail.selectedItems[0] || {}).dataset.v || 'board'; render(); });
        $$('.ml-mshow').forEach(b => b.addEventListener('click', () => { st.show[b.dataset.k] = !st.show[b.dataset.k]; render(); })); } };
  }
  function compare(src, vis) {
    const st = MS(); const pn = paramNames(vis); const em = [...new Set(vis.flatMap(it => metricsOf(it, 'exec').map(r => r.name)))]; const mm = [...new Set(vis.flatMap(it => metricsOf(it, 'model').map(r => r.name)))];
    const head = (label, cell) => `<tr class="grp"><td>${label}</td>${vis.map(cell).join('')}</tr>`;
    const row = (name, f, icon) => `<tr><td class="ml-mrn">${icon ? '<ui5-icon name="line-charts"></ui5-icon>' : ''}${esc(name)}</td>${vis.map(it => { const v = f(it); return `<td class="mono">${v == null || v === '' ? '<span class="muted">-</span>' : esc(v)}</td>`; }).join('')}</tr>`;
    const model = it => it.art || (it.e ? it.e.outIds.map(ML.artById).find(a => a && a.kind === 'model') : null);
    const toggles = `<div class="ml-mtog">${[['cfg', 'Configurations'], ['exec', 'Executions'], ['model', 'Models']].map(([k, l]) => `<ui5-toggle-button class="ml-mshow" data-k="${k}" ${st.show[k] ? 'pressed' : ''}>${l}</ui5-toggle-button>`).join('')}</div>`;
    if (!vis.length) return `<div class="ml-mvh"><span>Comparison View</span><span class="grow"></span>${toggles}</div>${ML.empty('Nothing to compare', 'Show at least one entry in My Selection.')}`;
    const body = (st.show.cfg ? head('<b>Configuration Parameters</b>', it => `<td><b>${esc(it.c ? it.c.name : '-')}</b><div class="ml-sub mono">${it.c ? it.c.id : ''}</div></td>`) + (pn.map(p => row(p, it => ((it.c && it.c.params) || {})[p])).join('') || `<tr class="none"><td colspan="${vis.length + 1}">No parameters.</td></tr>`) : '')
      + (st.show.exec ? head('<b>Execution Metrics</b>', it => `<td><b class="mono">${it.e ? it.e.id : '-'}</b><div class="ml-sub">${it.e ? esc(new Date(it.e.created).toLocaleDateString('en-US')) : 'No source execution'}</div></td>`) + (em.map(n => row(n, it => latest(it, n), true)).join('') || `<tr class="none"><td colspan="${vis.length + 1}">No execution metrics.</td></tr>`) : '')
      + (st.show.model ? head('<b>Model Metrics</b>', it => { const m = model(it); return `<td><b>${esc(m ? m.name : '-')}</b><div class="ml-sub mono">${m ? m.id : ''}</div></td>`; }) + (mm.map(n => row(n, it => latest(it, n), true)).join('') || `<tr class="none"><td colspan="${vis.length + 1}">No model metrics.</td></tr>`) : '');
    return `<div class="ml-mvh"><span>Comparison View</span><span class="grow"></span>${toggles}</div><div class="ml-tscroll"><table class="pm-tab ml-tab ml-ctab"><colgroup><col style="width:13rem">${vis.map(() => '<col>').join('')}</colgroup><tbody>${body}</tbody></table></div>`;
  }
  const boards = src => { const a = ai(); a.mlBoards = a.mlBoards || {}; return a.mlBoards[src] = a.mlBoards[src] || []; };
  function board(src, all, vis) {
    const list = boards(src);
    const cards = list.map(ch => `<div class="ml-chcard"><div class="ml-chh"><div><b>${esc(ch.name)}</b>${ch.desc ? `<div class="ml-sub">${esc(ch.desc)}</div>` : ''}</div><span class="grow"></span>
      <ui5-button design="Transparent" icon="full-screen" tooltip="Open Full Screen" data-cb="${cb(() => { const { d } = dialogShell(ch.name, 'xl'); d.classList.add('lp-dlg'); d.innerHTML = `<div class="dlg-content">${chartHtml(ch, all, vis, 900, 460)}</div>`; })}"></ui5-button>
      <ui5-button design="Transparent" icon="edit" tooltip="Edit" data-cb="${cb(() => chartDlg(src, all, ch))}"></ui5-button>
      <ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => confirmDlg('Delete Chart', `<p>Delete chart <b>${esc(ch.name)}</b> from your visual board?</p>`, () => { const l = boards(src); l.splice(l.indexOf(ch), 1); commit('Chart deleted'); }, 'Delete', true))}"></ui5-button></div>${chartHtml(ch, all, vis, 520, 300)}</div>`).join('');
    return `<div class="ml-mvh"><span>Visual Board</span><span class="grow"></span><ui5-button class="ml-addch" ${all.length ? '' : 'disabled'} data-cb="${cb(() => chartDlg(src, all))}">Add Chart</ui5-button></div>
      ${list.length ? `<div class="ml-charts">${cards}</div>` : `<div class="ml-empty">${illus('NoChartData', "You've no charts on your board", 'Start by adding a chart to your visual board', '', 'Dialog')}</div>`}`;
  }
  const CT = { param: 'Metrics vs Parameters', source: 'Metrics vs Source', step: 'Metrics vs Step', time: 'Metrics vs Time' };
  const CHARTS = { param: ['column', 'bar', 'line', 'scatter'], source: ['column', 'bar', 'heat'], step: ['line', 'column', 'scatter'], time: ['line', 'scatter'] };
  const CNAME = { column: 'Column Chart', bar: 'Bar Chart', line: 'Line Chart', scatter: 'Scatter Chart', heat: 'Heat Map' };
  const CICON = { column: 'vertical-bar-chart', bar: 'horizontal-bar-chart', line: 'line-chart', scatter: 'scatter-chart', heat: 'heatmap-chart' };
  // Add Chart / Edit Chart: Chart Settings first, then Chart Selection and Data Selection beside a preview
  function chartDlg(src, all, edit) {
    const cs = edit ? JSON.parse(JSON.stringify(edit)) : { id: guid(), name: '', desc: '', src, type: '', metric: '', param: '', chart: '', hidden: [] };
    let pane = edit ? 'chart' : 'settings';
    const { d, close } = dialogShell(edit ? 'Edit Chart' : 'Add Chart', 'xl'); d.classList.add('lp-dlg', 'ml-chdlg');
    const valid = () => cs.name.trim() && cs.type && cs.metric && (cs.type !== 'param' || cs.param);
    const read = () => { const n = $('.chn', d); if (n) { cs.name = n.value; cs.desc = $('.chd', d).value; } };
    const draw = () => {
      const mets = metricNames(all); const pars = paramNames(all);
      const opt = (val, text, cur) => `<ui5-option value="${esc(val)}" ${cur === val ? 'selected' : ''}>${esc(text)}</ui5-option>`;
      const settings = `<div class="lp-form ml-chset"><h4 class="ml-vsh">Chart Settings</h4>
        ${LP.field('Name', `<ui5-input class="chn" value="${esc(cs.name)}" maxlength="100" accessible-name="Name"></ui5-input>`, true)}
        ${LP.field('Description', `<ui5-input class="chd" value="${esc(cs.desc)}" maxlength="250" accessible-name="Description"></ui5-input>`)}
        ${LP.field('Metrics Source', `<ui5-select class="chsrc" accessible-name="Metrics Source">${opt('executions', 'Executions', src)}${opt('models', 'Models', src)}</ui5-select>`, true)}
        ${LP.field('Comparison Type', `<ui5-select class="cht" accessible-name="Comparison Type">${opt('', '', cs.type)}${Object.entries(CT).map(([k, l]) => opt(k, l, cs.type)).join('')}</ui5-select>`, true)}
        ${cs.type ? LP.field('Metric', `<ui5-select class="chm" accessible-name="Metric">${opt('', '', cs.metric)}${mets.map(m => opt(m, m, cs.metric)).join('')}</ui5-select>`, true) : ''}
        ${cs.type === 'param' ? LP.field('Parameter', `<ui5-select class="chp" accessible-name="Parameter">${opt('', '', cs.param)}${pars.map(p => opt(p, p, cs.param)).join('')}</ui5-select>`, true) : ''}
        ${!mets.length ? '<ui5-message-strip design="Information" hide-close-button>The selected entries have no metrics yet. Metrics appear when an execution completes.</ui5-message-strip>' : ''}</div>`;
      if (!CHARTS[cs.type] || !CHARTS[cs.type].includes(cs.chart)) cs.chart = (CHARTS[cs.type] || [''])[0];
      const left = pane === 'settings' ? settings : `<div class="ml-chl"><ui5-select class="chpane" accessible-name="Pane"><ui5-option value="chart" ${pane === 'chart' ? 'selected' : ''}>Chart Selection</ui5-option><ui5-option value="data" ${pane === 'data' ? 'selected' : ''}>Data Selection</ui5-option></ui5-select>
        ${pane === 'chart' ? `<div class="ml-chtypes">${CHARTS[cs.type].map(t => `<div class="ml-chtype ${cs.chart === t ? 'sel' : ''}" tabindex="0" data-t="${t}"><ui5-icon name="${CICON[t]}"></ui5-icon><span>${CNAME[t]}</span></div>`).join('')}</div>`
          : `<table class="pm-tab ml-tab ml-chdata"><thead><tr><th class="ck"></th><th>${src === 'executions' ? 'Execution ID' : 'Model Name'}</th></tr></thead><tbody>${all.map(it => { const off = cs.hidden.includes(it.id); return `<tr class="${off ? 'off' : ''}"><td class="ck"><ui5-button design="Transparent" icon="${off ? 'hide' : 'show'}" tooltip="${off ? 'Show' : 'Hide'}" class="chhide" data-id="${it.id}"></ui5-button></td><td class="${src === 'executions' ? 'mono' : ''}">${esc(it.label)}</td></tr>`; }).join('')}</tbody></table>`}</div>`;
      d.innerHTML = `<div class="dlg-content ml-chbody ${pane === 'settings' ? 'one' : ''}">${left}${pane === 'settings' ? '' : `<div class="ml-chprev"><h4 class="ml-vsh">Preview</h4>${chartHtml(cs, all, all.filter(it => !MS().hidden || !MS().hidden.includes(it.id)), 560, 330)}</div>`}</div>
        <div slot="footer" class="dlg-foot">${pane === 'settings' ? `<ui5-button design="Emphasized" class="prev" ${valid() ? '' : 'disabled'}>Preview</ui5-button>` : `<ui5-button icon="navigation-left-arrow" class="back">Chart Settings</ui5-button><ui5-button design="Emphasized" class="ok">OK</ui5-button>`}<ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
      const on = (cls, f) => { const el = $(cls, d); if (el) el.addEventListener('change', e => { read(); f(e.detail.selectedOption.value); draw(); }); };
      on('.cht', v => { cs.type = v; }); on('.chm', v => { cs.metric = v; }); on('.chp', v => { cs.param = v; });
      on('.chsrc', v => { if (v !== src) { toast(`Select ${v} in the ${v === 'models' ? 'Models' : 'Executions'} list and choose View Metrics to chart them`); } });
      on('.chpane', v => { pane = v; });
      $$('.chn, .chd', d).forEach(el => el.addEventListener('input', () => { read(); const b = $('.prev', d); if (b) b.disabled = !valid(); }));
      $$('.ml-chtype', d).forEach(el => { const pick = () => { cs.chart = el.dataset.t; draw(); }; el.addEventListener('click', pick); el.addEventListener('keydown', e => { if (e.key === 'Enter') pick(); }); });
      $$('.chhide', d).forEach(b => b.addEventListener('click', () => { const id = b.dataset.id; if (cs.hidden.includes(id)) cs.hidden = cs.hidden.filter(x => x !== id); else cs.hidden.push(id); draw(); }));
      const pv = $('.prev', d); if (pv) pv.addEventListener('click', () => { read(); if (!valid()) return; pane = 'chart'; draw(); });
      const bk = $('.back', d); if (bk) bk.addEventListener('click', () => { pane = 'settings'; draw(); });
      $('.no', d).addEventListener('click', close);
      const okb = $('.ok', d); if (okb) okb.addEventListener('click', () => { const l = boards(src); if (edit) Object.assign(edit, cs); else l.push(cs); close(); commit(edit ? 'Chart updated' : 'Chart added'); });
    };
    draw();
  }

  /* ---------- chart drawing (SVG, colors follow the entry in My Selection) ---------- */
  function niceTicks(lo, hi, n) {
    if (lo === hi) { hi = lo + 1; lo = lo - (lo ? 1 : 0); }
    const span = hi - lo; const step0 = span / (n || 5); const mag = Math.pow(10, Math.floor(Math.log10(step0))); const err = step0 / mag;
    const step = (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1) * mag; const a = Math.floor(lo / step) * step; const b = Math.ceil(hi / step) * step;
    const out = []; for (let v = a; v <= b + step / 2; v += step) out.push(+v.toFixed(10)); return out;
  }
  const fmtN = v => Math.abs(v) >= 1000 ? v.toLocaleString('en-US') : String(+Number(v).toPrecision(4));
  function chartHtml(ch, all, vis, W, H) {
    const show = vis.filter(it => !ch.hidden.includes(it.id)); const color = it => CHART_COLORS[all.indexOf(it) % CHART_COLORS.length];
    const lbl = it => it.label.length > 16 ? it.label.slice(0, 15) + '…' : it.label;
    const pts = show.map(it => ({ it, v: latest(it, ch.metric), p: ch.type === 'param' ? ((it.c && it.c.params) || {})[ch.param] : null })).filter(x => x.v != null);
    if (!pts.length && ch.type !== 'heat' && ch.chart !== 'heat') return `<div class="ml-chempty">${illus('NoChartData', 'No data', `None of the shown entries logged the metric ${ch.metric}.`)}</div>`;
    const L0 = 76, R = 16, T = 14, B = 46; const pw = W - L0 - R, ph = H - T - B;
    const axisY = (ticks, y, label) => ticks.map(v => `<line x1="${L0}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L0 - 6}" y="${y(v) + 4}" class="tick" text-anchor="end">${fmtN(v)}</text>`).join('') + `<text transform="translate(12 ${T + ph / 2}) rotate(-90)" class="tick" text-anchor="middle">${esc(label)}</text>`;
    const xlabel = t => `<text x="${L0 + pw / 2}" y="${H - 6}" class="tick" text-anchor="middle">${esc(t)}</text>`;
    const tip = (x, extra) => `${esc(ch.metric)}: <b>${esc(fmtN(x.v))}</b><br>${src2(x.it)}${extra || ''}`;
    const src2 = it => `${esc(ch.src === 'executions' ? 'Execution' : 'Model')}: <b>${esc(it.label)}</b>`;
    const svg = inner => `<svg class="chart ml-chsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ch.name || ch.metric)}">${inner}</svg>`;
    const legend = list => list.length > 1 ? `<div class="ml-leg2">${list.map(it => `<span><span class="sw" style="background:${color(it)}"></span>${esc(it.label)}</span>`).join('')}</div>` : '';
    // heat map: entries by metrics, darker = higher within each metric
    if (ch.chart === 'heat') {
      const mets = metricNames(show); const cw = Math.max(60, (W - 150) / Math.max(1, mets.length)); const rh = 34;
      const cells = show.map((it, r) => mets.map((m, c) => { const v = latest(it, m); const col = show.map(x => latest(x, m)).filter(x => x != null); const lo = Math.min(...col), hi = Math.max(...col); const t = v == null ? 0 : hi === lo ? .6 : .2 + .8 * (v - lo) / (hi - lo);
        return `<rect x="${140 + c * cw}" y="${24 + r * rh}" width="${cw - 2}" height="${rh - 2}" rx="2" fill="${v == null ? '#f0f0f0' : `rgba(22,142,255,${t.toFixed(2)})`}" data-tip="${esc(m)}: <b>${v == null ? '-' : esc(fmtN(v))}</b><br>${src2(it)}"/><text x="${140 + c * cw + cw / 2}" y="${24 + r * rh + 21}" class="tick" text-anchor="middle" fill="${t > .6 ? '#fff' : '#1d2d3e'}">${v == null ? '-' : esc(fmtN(v))}</text>`; }).join('') + `<text x="134" y="${24 + r * rh + 21}" class="tick" text-anchor="end">${esc(lbl(it))}</text>`).join('');
      const heads = mets.map((m, c) => `<text x="${140 + c * cw + cw / 2}" y="16" class="tick" text-anchor="middle">${esc(m.length > 14 ? m.slice(0, 13) + '…' : m)}</text>`).join('');
      return `<div class="ml-chwrap">${`<svg class="chart ml-chsvg" viewBox="0 0 ${Math.max(W, 150 + mets.length * cw)} ${30 + show.length * rh}" role="img" aria-label="Heat map">${heads}${cells}</svg>`}</div>`;
    }
    // categories: one bar per entry (source) or per parameter value (parameters)
    if ((ch.type === 'source' || ch.type === 'param') && (ch.chart === 'column' || ch.chart === 'bar')) {
      const dup = ch.type === 'param' && new Set(pts.map(x => x.p)).size < pts.length; const room = Math.max(6, Math.floor((ch.chart === 'column' ? pw / pts.length : 120) / 6.5));
      const short = t => t.length > room ? t.slice(0, room - 1) + '…' : t;
      const cats = pts.map(x => ({ x, name: ch.type === 'param' ? (dup ? `${x.p ?? '-'} (${x.it.label.slice(0, 6)}…)` : `${x.p ?? '-'}`) : short(x.it.label) }));
      const vals = pts.map(x => x.v); const ticks = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals), 5); const lo = ticks[0], hi = ticks[ticks.length - 1];
      const xl = ch.type === 'param' ? ch.param : (ch.src === 'executions' ? 'Executions' : 'Models');
      if (ch.chart === 'column') {
        const y = v => T + ph * (1 - (v - lo) / (hi - lo)); const band = pw / cats.length; const bw = Math.min(56, band * .5);
        return `<div class="ml-chwrap">${svg(axisY(ticks, y, ch.metric) + cats.map((c, i) => { const x0 = L0 + band * i + (band - bw) / 2; const y0 = y(Math.max(0, c.x.v)), y1 = y(Math.min(0, c.x.v)); const t = tip(c.x, ch.type === 'param' ? `<br>${esc(ch.param)}: <b>${esc(c.x.p ?? '-')}</b>` : '');
          return `<path d="M${x0},${y1}V${y0 + 4}Q${x0},${y0} ${x0 + 4},${y0}H${x0 + bw - 4}Q${x0 + bw},${y0} ${x0 + bw},${y0 + 4}V${y1}Z" fill="${ch.type === 'source' ? color(c.x.it) : CHART_COLORS[0]}" data-tip="${t}"/><rect x="${L0 + band * i}" y="${T}" width="${band}" height="${ph}" fill="transparent" data-tip="${t}"/><text x="${x0 + bw / 2}" y="${T + ph + 16}" class="tick" text-anchor="middle">${esc(c.name)}</text>`; }).join('') + xlabel(xl))}</div>`;
      }
      const LB = 120; const pw2 = W - LB - R; const x = v => LB + pw2 * (v - lo) / (hi - lo); const band = ph / cats.length; const bh = Math.min(28, band * .55);
      return `<div class="ml-chwrap">${svg(ticks.map(v => `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${T + ph}" class="grid"/><text x="${x(v)}" y="${T + ph + 16}" class="tick" text-anchor="middle">${fmtN(v)}</text>`).join('') + cats.map((c, i) => { const y0 = T + band * i + (band - bh) / 2; const xa = x(Math.min(0, c.x.v)), xb = x(Math.max(0, c.x.v)); const t = tip(c.x, ch.type === 'param' ? `<br>${esc(ch.param)}: <b>${esc(c.x.p ?? '-')}</b>` : '');
        return `<path d="M${xa},${y0}H${xb - 4}Q${xb},${y0} ${xb},${y0 + 4}V${y0 + bh - 4}Q${xb},${y0 + bh} ${xb - 4},${y0 + bh}H${xa}Z" fill="${ch.type === 'source' ? color(c.x.it) : CHART_COLORS[0]}" data-tip="${t}"/><text x="${LB - 6}" y="${y0 + bh / 2 + 4}" class="tick" text-anchor="end">${esc(c.name)}</text>`; }).join('') + `<text x="${LB + pw2 / 2}" y="${H - 6}" class="tick" text-anchor="middle">${esc(ch.metric)}</text>`)}</div>`;
    }
    // numeric x: parameter value, step or time; one series per entry for step and time
    let series;
    if (ch.type === 'param') series = [{ it: null, pts: pts.map(x => ({ x: Number(x.p), y: x.v, tip: tip(x, `<br>${esc(ch.param)}: <b>${esc(x.p)}</b>`) })).filter(p => !isNaN(p.x)).sort((a, b) => a.x - b.x) }];
    else series = show.map(it => ({ it, pts: metricsOf(it).filter(r => r.name === ch.metric).map(r => ({ x: ch.type === 'step' ? r.step : Date.parse(r.ts), y: r.value, tip: `${esc(ch.metric)}: <b>${esc(fmtN(r.value))}</b><br>${src2(it)}<br>${ch.type === 'step' ? `Step: <b>${r.step}</b>` : `Time: <b>${esc(ts(r.ts))}</b>`}` })).sort((a, b) => a.x - b.x) })).filter(s => s.pts.length);
    const allP = series.flatMap(s => s.pts); if (!allP.length) return `<div class="ml-chempty">${illus('NoChartData', 'No data', ch.type === 'param' ? `Parameter ${ch.param} has no numeric values.` : 'No values to show.')}</div>`;
    const ys = allP.map(p => p.y); const yt = niceTicks(ch.chart === 'column' ? Math.min(0, ...ys) : Math.min(...ys), Math.max(...ys), 5); const ylo = yt[0], yhi = yt[yt.length - 1];
    const y = v => T + ph * (1 - (v - ylo) / (yhi - ylo));
    if (ch.chart === 'column') { // grouped columns per step
      const xs = [...new Set(allP.map(p => p.x))].sort((a, b) => a - b); const band = pw / xs.length; const gw = band * .7; const bw = Math.max(3, gw / series.length - 2);
      return `<div class="ml-chwrap">${svg(axisY(yt, y, ch.metric) + xs.map((xv, i) => series.map((s, j) => { const p = s.pts.find(q => q.x === xv); if (!p) return ''; const x0 = L0 + band * i + (band - gw) / 2 + j * (bw + 2); const y0 = y(Math.max(0, p.y)), y1 = y(Math.min(0, p.y));
        return `<path d="M${x0},${y1}V${y0 + 2}Q${x0},${y0} ${x0 + 2},${y0}H${x0 + bw - 2}Q${x0 + bw},${y0} ${x0 + bw},${y0 + 2}V${y1}Z" fill="${s.it ? color(s.it) : CHART_COLORS[0]}" data-tip="${p.tip}"/>`; }).join('') + `<text x="${L0 + band * i + band / 2}" y="${T + ph + 16}" class="tick" text-anchor="middle">${xv}</text>`).join('') + xlabel(ch.type === 'step' ? 'Step' : ch.param))}${legend(series.map(s => s.it).filter(Boolean))}</div>`;
    }
    const xsAll = allP.map(p => p.x); let xlo = Math.min(...xsAll), xhi = Math.max(...xsAll); if (xlo === xhi) { xlo -= ch.type === 'time' ? 6e4 : 1; xhi += ch.type === 'time' ? 6e4 : 1; }
    const xt = ch.type === 'time' ? [xlo, (xlo + xhi) / 2, xhi] : ch.type === 'step' && xhi - xlo <= 12 ? Array.from({ length: Math.round(xhi - xlo) + 1 }, (_, i) => Math.round(xlo) + i) : niceTicks(xlo, xhi, 6); const xa = ch.type === 'time' ? xlo : xt[0], xb = ch.type === 'time' ? xhi : xt[xt.length - 1];
    const x = v => L0 + 8 + (pw - 16) * (v - xa) / (xb - xa);
    const xticks = xt.map(v => `<text x="${x(v)}" y="${T + ph + 16}" class="tick" text-anchor="middle">${ch.type === 'time' ? esc(new Date(v).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })) : fmtN(v)}</text>`).join('');
    const marks = series.map(s => { const c = s.it ? color(s.it) : CHART_COLORS[0];
      return (ch.chart === 'line' && s.pts.length > 1 ? `<path d="${s.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join('')}" fill="none" stroke="${c}" stroke-width="2"/>` : '')
        + s.pts.map(p => `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="${ch.chart === 'scatter' ? 5 : 4}" fill="${c}" stroke="#fff" stroke-width="2" data-tip="${p.tip}"/><circle cx="${x(p.x)}" cy="${y(p.y)}" r="12" fill="transparent" data-tip="${p.tip}"/>`).join(''); }).join('');
    return `<div class="ml-chwrap">${svg(axisY(yt, y, ch.metric) + xticks + marks + xlabel(ch.type === 'step' ? 'Step' : ch.type === 'time' ? 'Time' : ch.param))}${legend(series.map(s => s.it).filter(Boolean))}</div>`;
  }
  ML.chartHtml = chartHtml;
})();
