/* SAP Build Process Automation: running a deployed process, step by step (from SAP Build Process Automation help
   "Monitor Process Instances", "Process Content" and the tutorial "Release, Deploy and Run the Process", spa-dox-run-process).
   The start form fills the process content; automations run on a connected Desktop Agent (an automation job), decisions run
   their rules, forms and approvals become tasks in My Inbox and wait; an approval continues on its Approve or Reject branch.
   Instances keep where they are in i.run.pos (a path of step indexes and branch keys) so they survive a reload. */
'use strict';
(function () {
  if (!window.SB || !SB.pa) return;
  const PA = SB.pa; const B = () => S.build; const ME = () => S.me.email;
  const show = v => v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);

  /* ---------- process content: values by "Group › Field" ---------- */
  const lookup = (c, key) => { const k = String(key).trim(); const j = k.lastIndexOf(' › '); if (j < 0) return undefined; const g = c[k.slice(0, j)]; if (g == null) return undefined; const path = k.slice(j + 3); if (path in g) return g[path]; return path.split('.').reduce((o, x) => (o == null ? o : o[x]), g); };
  const res = (str, c) => { const t = String(str ?? ''); const one = /^\s*\$\{([^}]+)\}\s*$/.exec(t); if (one) { const v = lookup(c, one[1]); return v === undefined ? '' : v; } return t.replace(/\$\{([^}]+)\}/g, (m, k) => show(lookup(c, k))); };
  PA.contentValue = res;

  /* ---------- the definition of a running instance: the deployed version's snapshot ---------- */
  const defOf = i => { const p = PA.P(i.run.pid); if (!p) return null; const v = (p.versions || []).find(x => x.v === i.run.ver); const arts = (v && v.snap) || p.artifacts; const pp = Object.assign({}, p, { artifacts: arts }); const a = arts.find(x => x.id === i.run.aid); return a ? { p, pp, a, v } : null; };
  const branchList = (s, key) => s.type === 'Approval' ? (s.outs || {})[key] || [] : s.type === 'Condition' ? (key === 'Default' ? s.def.steps : ((s.branches || []).find(b => b.id === key) || { steps: [] }).steps) : s.type === 'Branch' ? ((s.branches || []).find(b => b.id === key) || { steps: [] }).steps : s.type === 'Action' ? (s.outs || {}).Error || [] : [];
  const listAt = (a, pre) => { let l = a.steps; for (let n = 0; n + 1 < pre.length; n += 2) { const s = l[pre[n]]; if (!s) return []; l = branchList(s, pre[n + 1]); } return l; };
  const OPS = { 'is equal to': (l, r) => String(l) === String(r), 'is not equal to': (l, r) => String(l) !== String(r), contains: (l, r) => String(l).includes(r), 'does not contain': (l, r) => !String(l).includes(r), 'is greater than': (l, r) => +l > +r, 'is greater than or equal to': (l, r) => +l >= +r, 'is less than': (l, r) => +l < +r, 'is less than or equal to': (l, r) => +l <= +r, 'is empty': l => l == null || l === '', 'is not empty': l => !(l == null || l === ''), 'is before': (l, r) => String(l) < String(r), 'is after': (l, r) => String(l) > String(r) };
  const ruleOk = (rl, c) => { const l = /\$\{/.test(rl.l) ? res(rl.l, c) : lookup(c, rl.l); const r = /\$\{/.test(rl.r || '') ? res(rl.r, c) : rl.r; return (OPS[rl.op] || OPS['is equal to'])(l ?? '', String(r ?? '').replace(/^'(.*)'$/, '$1')); };
  const branchOk = (b, c) => (b.groups || []).every(g => g.mode === 'Any' ? (g.rules || []).some(rl => ruleOk(rl, c)) : (g.rules || []).every(rl => ruleOk(rl, c)));
  const formFields = (pp, ref) => { const f = pp.artifacts.find(x => x.id === ref); return f ? (f.fields || []).filter(x => !['Headline 1', 'Headline 2', 'Paragraph', 'Link', 'Image', 'Spacer', 'Section'].includes(x.type)) : []; };

  function log(i, t, extra) { i.logs.push(Object.assign({ t, at: Date.now() + i.logs.length }, extra || {})); }
  function fail(i, msg) { i.status = 'Erroneous'; i.error = msg; log(i, msg, { err: true }); }

  /* ---------- run until the instance waits for a task, ends or fails ---------- */
  function run(i) {
    const d = defOf(i); if (!d) { fail(i, 'The process definition is no longer deployed'); return; }
    const { pp, a } = d; const c = i.ctx.c; let guard = 0;
    while (guard++ < 300) {
      const pos = i.run.pos; const list = listAt(a, pos); const s = list[pos[pos.length - 1]];
      if (!s) { if (pos.length === 1) { i.status = 'Completed'; i.completed = Date.now(); log(i, 'Workflow Completed'); return; } pos.splice(-2, 2); pos[pos.length - 1]++; continue; }
      const next = () => { pos[pos.length - 1]++; };
      if (s.type === 'Form' || s.type === 'Approval') {
        const cfg = s.cfg || {}; const subj = String(res(cfg.subject || s.name, c)).trim() || s.name;
        const fields = formFields(pp, s.ref).map(x => ({ label: x.label, type: x.type, ro: !!x.ro, value: show(res((cfg.map || {})[x.label] || '', c)) }));
        const users = String(res(cfg.users || '', c)).split(/[,;]/).map(x => x.trim()).filter(Boolean); const groups = String(res(cfg.groups || '', c)).split(/[,;]/).map(x => x.trim()).filter(Boolean);
        const t = { id: guid(), subject: subj, desc: show(res(cfg.desc || '', c)), status: 'READY', processor: '', users, groups, created: Date.now(), prio: cfg.prio || 'Medium', step: s.id, stepName: s.name, kind: s.type, fields };
        i.tasks.push(t); i.status = 'Running'; i.run.wait = t.id; log(i, `Task "${subj}" created for ${users.concat(groups).join(', ') || 'nobody (no recipients)'}`);
        return;
      }
      if (s.type === 'Automation') {
        const au = pp.artifacts.find(x => x.id === s.ref); if (!au) { fail(i, `Automation of step "${s.name}" not found`); return; }
        if (SB.ctEnsure) SB.ctEnsure(); const ag = (B().agents || []).find(x => x.status !== 'Disconnected');
        if (!ag) { fail(i, `No Desktop Agent is connected to run the automation "${au.name}". Start your agent and retry.`); return; }
        const ins = Object.fromEntries((au.io.in || []).map(x => [x.name, res(((s.cfg || {}).map || {})[x.name] || '', c)]));
        log(i, `Automation "${au.name}" started on ${ag.machine}`);
        const r = PA.simAuto(pp, au, ins);
        const job = { id: guid(), automation: au.name, status: r.failed ? 'Failed' : 'Successful', project: d.p.name, version: i.version, env: i.env, machine: ag.machine, login: ag.login, trigger: 'Process', updated: Date.now(), duration: (au.steps.length + 1) * 0.8, traces: r.failed, test: false, unattended: true, child: false, error: r.failed ? r.err : undefined, inst: i.id, logs: r.log.map(l => l.t), outs: r.outs };
        if (SB.monEnsure) SB.monEnsure(); if (B().mon && B().mon.jobs) B().mon.jobs.unshift(job);
        if (r.failed) { fail(i, `Automation "${au.name}" failed: ${r.err}`); return; }
        c[s.name] = r.outs; log(i, `Automation "${au.name}" completed`); next(); continue;
      }
      if (s.type === 'Decision') {
        const de = pp.artifacts.find(x => x.id === s.ref); if (!de || !de.out) { fail(i, `Decision of step "${s.name}" is incomplete`); return; }
        const ctx = Object.fromEntries((de.inputs || []).map(x => [x.name, res(((s.cfg || {}).map || {})[x.name] || '', c)]));
        const r = PA.runDecision(pp, de, ctx); const out = r.res[de.out.name];
        c[s.name] = out && typeof out === 'object' && !Array.isArray(out) ? out : { [de.out.name]: out };
        log(i, `Decision "${de.name}" executed: ${r.trace.join('; ') || 'no rules'}`); next(); continue;
      }
      if (s.type === 'Condition') {
        const b = (s.branches || []).find(x => branchOk(x, c)); const key = b ? b.id : 'Default';
        log(i, `Condition "${s.name}": ${b ? b.name || 'If' : 'Default'} branch`);
        if (branchList(s, key).length) pos.push(key, 0); else next(); continue;
      }
      if (s.type === 'Branch') { const b = (s.branches || [])[0]; log(i, `Branch "${s.name}" started`); if (b && b.steps.length) pos.push(b.id, 0); else next(); continue; }
      if (s.type === 'Mail') { log(i, `Mail "${show(res((s.cfg || {}).subject || s.name, c))}" sent to ${show(res((s.cfg || {}).to || '', c)) || 'the recipients'}`); next(); continue; }
      log(i, `${s.type} "${s.name}" executed`); next();
    }
    fail(i, 'The process ran too many steps without waiting (a loop?)');
  }
  PA.runInst = run;

  /* ---------- start from the start form (Triggers tab › Open Form, or the form link) ---------- */
  PA.runForm = (p, v, a0, t) => {
    const arts = v.snap || p.artifacts; const a = arts.find(x => x.id === a0.id) || a0; const f = arts.find(x => x.id === t.ref);
    if (!f) { toast('The start form is missing'); return; }
    PA.fillForm(f, `${f.name}`, 'Submit', vals => {
      const env = (v.envs || [])[0] || 'Public'; const at = Date.now(); const id = guid(); const def = `${p.name.toLowerCase().replace(/\W+/g, '')}.${a.name.replace(/\W+/g, '').toLowerCase()}`;
      const c = { [t.name]: vals, 'Process Metadata': { 'Process Instance ID': id, 'Process Definition ID': def, 'Process Started By': ME(), 'Process Started At': new Date(at).toISOString() } };
      const i = { id, name: a.name, subject: a.name, status: 'Running', env, started: at, by: ME(), project: p.name, version: v.v, def, ctx: { startEvent: vals, c }, logs: [{ t: 'Workflow Started', at, by: ME() }], tasks: [], completed: null, root: id, parent: '', kind: 'Process', bk: '', run: { pid: p.id, ver: v.v, aid: a.id, pos: [0] } };
      B().instances.unshift(i); run(i);
      if (a.subject) i.subject = String(res(a.subject, c)).trim() || a.name;
      if (window.PR) PR.emit('proc-start', { project: p.name, proc: a.name, inst: id, status: i.status });
      save(); render();
      toast(i.status === 'Erroneous' ? 'Request submitted, but the process failed. See Monitoring.' : i.status === 'Running' ? 'Request submitted. The process is running; see My Inbox and Monitoring.' : 'Request submitted. The process completed.');
    });
  };

  /* ---------- the form link of a deployed Form trigger: #/build/form/<project>/<version>/<process>/<trigger> ---------- */
  PA.formLink = (p, v, a, t) => `${location.href.split('#')[0]}#/build/form/${p.id}/${encodeURIComponent(v.v)}/${a.id}/${t.id}`;
  SB.pages.form = ctx => {
    const [, pid, ver, aid, tid] = ctx.parts; const p = PA.P(pid); const v = p && (p.versions || []).find(x => x.v === decodeURIComponent(ver || ''));
    const arts = v ? (v.snap || p.artifacts) : []; const a = arts.find(x => x.id === aid); const t = a && (a.triggers || []).find(x => x.id === tid); const f = t && arts.find(x => x.id === t.ref);
    const ok = v && v.state === 'Deployed' && a && t && f;
    const html = `<div class="pa-flink">${ok ? `<h2>${esc(f.name)}</h2><p class="muted">${esc(p.name)} ${esc(v.v)} · ${esc(a.name)}</p><ui5-button id="flOpen" design="Emphasized" icon="form" data-cb="${cb(() => PA.runForm(p, v, a, t))}">Open Form</ui5-button>`
      : `<h2>Form not available</h2><p class="muted">The link is wrong, or the project version is no longer deployed.</p>`}</div>`;
    return { full: true, html, after: () => { if (ok && PA._fl !== location.hash && !document.querySelector('ui5-dialog[open]')) { PA._fl = location.hash; PA.runForm(p, v, a, t); } } };
  };

  /* ---------- a task is completed in My Inbox: the process continues ---------- */
  PA.taskDone = (i, t, action, vals) => {
    t.status = 'COMPLETED'; t.processor = ME(); t.decision = action; t.completedAt = Date.now();
    log(i, `Task "${t.subject}" completed by ${ME()} (${action === 'approve' ? 'Approve' : action === 'reject' ? 'Reject' : 'Submit'})`);
    if (!i.run) { i.status = 'Completed'; i.completed = Date.now(); log(i, 'Workflow Completed'); return; }
    const c = i.ctx.c; const vv = Object.fromEntries((t.fields || []).map(f => [f.label, (vals || {})[f.label] ?? f.value]));
    c[t.stepName] = Object.assign(vv, { Decision: t.kind === 'Approval' ? action : undefined, Comment: (vals || {}).Comment || '', Processor: ME(), 'Completed At': new Date().toISOString() });
    const pos = i.run.pos; i.run.wait = null;
    if (t.kind === 'Approval') { const d = defOf(i); const s = d && listAt(d.a, pos)[pos[pos.length - 1]]; const key = action === 'approve' ? 'Approve' : 'Reject'; if (s && branchList(s, key).length) pos.push(key, 0); else pos[pos.length - 1]++; }
    else pos[pos.length - 1]++;
    run(i);
    if (window.PR) PR.emit('task-done', { inst: i.id, proc: i.name, task: t.subject, kind: t.kind, action, status: i.status });
  };
  // Monitoring › Retry of an erroneous step runs it again
  PA.retryInst = i => { if (!i.run || i.status !== 'Erroneous') return false; i.status = 'Running'; i.error = ''; log(i, 'Step retried'); run(i); return true; };
})();
