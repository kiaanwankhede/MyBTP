/* Joule Studio, today's layout: the pages of Manage.
   Overview and Try show what runs. Life Cycle Management has the deployment history and the versions with their releases.
   Monitoring & Analytics has charts, evaluations and traces for agents, executions for workflows and runs for extensions
   (jw-watch.js). Collaboration has the members of the solution. jw-ga.js draws the frame around them, jw-deploy.js deploys. */
'use strict';
window.JWM = (function () {
  const X = JW._; const G = JWG; const { g, url, icb, btn, I, emit } = G; const { open, artOf, lnk, tag, points, none, stamp, line } = JWP;
  const dec = t => { try { return decodeURIComponent(t); } catch (e) { return t; } }; const enc = encodeURIComponent; const pages = {};
  // search texts and filters of the lists, for each solution
  const views = {}; const view = (s, k, o) => (views[`${s.id}|${k}`] = views[`${s.id}|${k}`] || o);
  const ICON = { 'AI Agent': 'da', 'n8n Workflow': 'process', 'Agent Extension': 'puzzle', 'MCP Server': 'world', 'Agent Skill': 'learning-assistant', 'Custom Data Fields': 'table-view', 'Data Product': 'database' }; const icon = k => ICON[k] || 'business-objects-experience';
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1); const copyB = (t, tip) => icb('', I('copy'), tip, () => copy(t), 'jwm-cp');

  /* ---------- the left card ---------- */
  const RUNS = { 'AI Agent': 'monitoring', 'n8n Workflow': 'runs', 'Agent Extension': 'runs' };
  // what has runs: the assets of the solution, and deployed ones that are no longer part of it
  const watched = s => [...s.assets, ...((s.live || {}).assets || []).filter(a => !s.assets.some(q => q.name === a.name))].filter(a => RUNS[a.kind]);
  const monitor = a => `manage/${RUNS[a.kind]}/${enc(a.name)}`;
  function side(s, at) {
    const [sub = 'overview', a = ''] = at.rest; const name = dec(a); const row = (l, k) => G.row(l, `manage/${k}`, s, { on: sub === k }); const box = t => `<div class="jwg-prog">${t}</div>`;
    return `<section class="jwg-sec">${box(row('Overview', 'overview') + row('Try', 'try'))}</section>${G.section(s, 'm-life', 'Life Cycle Management', box(row('Deployment History', 'history') + row('Versions', 'versions')))}
      ${G.section(s, 'm-mon', 'Monitoring &amp; Analytics', box(watched(s).map(q => G.row(q.name, monitor(q), s, { on: name === q.name && sub !== 'try', cls: 'jwm-as', pre: I(icon(q.kind)), tip: `${q.name} (${X.SHORT[q.kind] || q.kind})` })).join('') || '<p class="jw-small jwg-no">No asset of this solution has runs.</p>'))}
      ${G.section(s, 'm-set', 'Settings', box(row('Collaboration', 'collaboration')))}`;
  }

  /* ---------- deployments: words, colours and the four steps ---------- */
  const top = s => (s.deploys || [])[0] || null; const word = d => (d.status === 'Progressing' ? 'In Progress' : d.done === 'Failed' ? 'Failed' : 'Completed');
  const HUE = { Completed: 'green', Complete: 'green', Running: 'green', Successful: 'green', Passed: 'green', Failed: 'red', Error: 'red', Waiting: 'blue', 'In Progress': 'blue', 'Deploying…': 'blue' }; const MARK = { green: 'sys-enter-2', red: 'error', blue: 'pending', grey: 'stop' };
  const state = (t, tip, hue = HUE[t] || 'grey') => `<span class="jw-tag jwm-tag ${hue}" ${tip ? `title="${esc(tip)}"` : ''}>${I(MARK[hue])} ${esc(t)}</span>`;
  // each step with its state and the time that it took
  const steps = d => { const end = JWL.STEPS.map(n => { const l = (d.log || []).filter(x => x[2] === n).pop(); return l ? new Date(l[0]).getTime() : 0; }); const at = d.step || 0; const st = i => (d.done === 'Failed' ? (i < at ? 'ok' : i === at ? 'bad' : 'off') : d.status === 'Progressing' ? (i < at ? 'ok' : i === at ? 'busy' : 'off') : 'ok'); return JWL.STEPS.map((n, i) => { const a = i ? end[i - 1] : new Date(d.at).getTime(); return { n, st: st(i), ms: /^(ok|bad)$/.test(st(i)) && a && end[i] >= a ? end[i] - a : null }; }); };
  const TXT = { Validate: 'Checks the solution for errors', Build: 'Packs the solution', Deploy: 'Starts it in the runtime', Register: 'Registers it at the Agent Gateway' };
  const stepRow = d => `<ol class="jwm-steps">${steps(d).map(q => `<li class="${q.st}" title="${esc(TXT[q.n])}">${q.st === 'busy' ? '<span class="jw-spin"></span>' : I({ ok: 'sys-enter-2', bad: 'error', off: 'circle-task' }[q.st])}<b>${q.n}</b><small>${q.ms === null ? { busy: 'running', off: '' }[q.st] || '' : JWA.time(Math.max(1, q.ms))}</small></li>`).join('')}</ol>`;
  const ready = s => s.phase >= 5 && !s.busy && !JWL.going(s); const askJoule = (s, t) => { if (onPhone.matches) g.sheet = 'chat'; else g.chat = true; JWK.send(s, t); render(); };
  const deployB = (s, id) => btn('Deploy', el => G.deployPop(el, s), { id, icon: 'cloud', off: !ready(s) });
  // an earlier version can be deployed as long as its content is kept
  const kept = (s, ver) => JWL.versions(s).find(q => q.v === ver && q.snap) || null; const again1 = (s, d, say) => { if (JWL.deploy(s, d.env || 'Development', { version: d.ver, say })) { views[`${s.id}|hist`] = { q: '', st: '' }; open(s, 'manage/history'); } };

  /* ---------- the log of a deployment: the newest line first ---------- */
  function logs(s, d) {
    let up = true; let n = 20; const { d: dlg, close } = dialogShell(`Logs of Deployment ${d.no}`, 'xl'); const at = t => new Date(t).toLocaleTimeString('en-GB'); const day = t => stamp(t).split(',')[0];
    const draw = () => {
      const all = (d.log || []).slice(); if (up) all.reverse(); const l = all.slice(0, n); const again2 = d.done === 'Failed' && kept(s, d.ver) && !JWL.going(s);
      dlg.innerHTML = `<div class="dlg-content jwm-logs"><div class="jw-catbar">${state(word(d))}<span class="mono">v${esc(d.ver || '')}</span><span class="jw-small">${esc(d.by || '')} · ${day(d.at)}</span><span class="grow"></span><ui5-button design="Transparent" icon="sort" id="jwLogUp" tooltip="Change the order">${up ? 'Newest first' : 'Oldest first'}</ui5-button><ui5-button design="Transparent" icon="refresh" id="jwLogR" tooltip="Refresh"></ui5-button></div>
        ${l.length ? `<div class="jw-dlog">${l.map(([t, lv, st2, x]) => `<div class="${lv.toLowerCase()}"><span>${at(t)}</span><b>${lv}</b><i>${st2}</i><span>${esc(x)}</span></div>`).join('')}</div>${all.length > n ? `<ui5-button design="Transparent" id="jwLogMore">Show ${up ? 'older' : 'newer'} lines (${all.length - n} more)</ui5-button>` : ''}` : '<p class="muted">The log of this deployment is no longer kept. MyBTP keeps the logs of the newest 8 deployments.</p>'}</div>
        <div slot="footer" class="dlg-foot">${d.done === 'Failed' ? `<ui5-button design="Emphasized" id="jwLogRetry" ${again2 ? '' : 'disabled'} tooltip="Deploys the same snapshot again. What you changed since then is not part of it">Retry</ui5-button>` : ''}<ui5-button design="Transparent" id="jwLogX">Close</ui5-button></div>`;
      $('#jwLogX', dlg).onclick = close; $('#jwLogUp', dlg).onclick = () => { up = !up; draw(); }; $('#jwLogR', dlg).onclick = draw; const more = $('#jwLogMore', dlg); if (more) more.onclick = () => { n += 20; draw(); }; const r = $('#jwLogRetry', dlg); if (r) r.onclick = () => { close(); again1(s, d, `retry deployment ${d.no}`); };
    };
    draw();
  }

  /* ---------- Overview ---------- */
  // the asset ID in the runtime: an administrator looks for it in SAP Cloud Identity Services
  const assetId = (s, name) => { let h = ''; for (let i = 0; h.length < 32; i++) h += parseInt(JWL.hash(`${i}|${s.id}|${name}`).slice(0, 9), 36).toString(16).slice(-8).padStart(8, '0'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${'89ab'[parseInt(h[16], 16) % 4]}${h.slice(17, 20)}-${h.slice(20, 32)}`; };
  // [state, word, sentence] of the development environment
  function health(s) {
    const run = JWL.going(s); const cur = JWL.current(s); const d = top(s); const by = q => `Version <span class="mono">${esc(q.ver || '1.0.0')}</span>, deployed by ${esc(q.by || S.me.email)} on ${stamp(q.at)}`;
    if (run) return ['busy', 'Deploying…', `Deployment ${run.no} with version <span class="mono">${esc(run.ver)}</span>${cur ? `. Until it is done, version <span class="mono">${esc(cur.ver)}</span> stays active` : ''}`]; if (cur) return ['ok', 'Running', by(cur)];
    const old = (s.deploys || []).find(q => q.done === 'Undeployed'); if (d && d.done === 'Failed') return ['bad', old ? 'Stopped' : 'Not running', 'The last deployment failed, and no earlier version is active']; if (old) return ['off', 'Stopped', `Version <span class="mono">${esc(old.ver || '')}</span> was undeployed. The files of the solution stay, and you can deploy it again`]; return ['off', 'Not deployed', 'This solution was not deployed yet'];
  }
  const DOT = { ok: 'sys-enter-2', bad: 'error', busy: 'pending', off: 'stop' };
  const env = (st, title, name, text, act, more = '') => `<div class="jwm-env ${st}" data-e="${name}"><span class="jwm-dot">${st === 'busy' ? '<span class="jw-spin"></span>' : I(DOT[st])}</span><div class="jwm-et"><b>${esc(title)}</b> ${tag(name, 'blue')}<p>${text}</p>${more}</div><div class="jwm-ea">${act}</div></div>`;
  // who can talk to the deployed solution: its agent, or SAP's agent with the extension
  const talker = s => { const a = JWP.speaker(s); return a && JWL.current(s) && (s.live.assets || s.assets).some(q => q.name === a.name) ? a : null; };
  const flowsOf = s => (JWL.current(s) ? JWC.list().filter(w => w.s === s) : []); const chat = (s, flow) => { const a = flow ? null : talker(s); const w = a ? null : flowsOf(s).find(q => !flow || q.name === flow); if (a || w) JW.openConv(`@${w ? w.label : a.kind === 'Agent Extension' ? s.base : s.name} `); };
  // what the overview tells about a deployed asset: [label, value]
  function facts(s, a) {
    const L = s.live || {}; const own = JWX.part(s, a); const id = (t, tip) => `<span class="mono">${esc(t)}</span> ${copyB(t, tip)}`;
    if (a.kind === 'AI Agent') { const c = JWR.conf(s, true); return [['Endpoint', id(JWL.urlOf(a.name), 'Copy the endpoint')], ['Agent card', id(`${JWL.urlOf(a.name)}/.well-known/agent-card.json`, 'Copy the address of the agent card')], ['Model', esc(c.model)], ['Tools', String(JWR.tools(s, true).length)], ['Skills', String(JWR.skills(s, true).length)], ['Documents', String(JWR.docs(s, true).length)]]; }
    if (a.kind === 'n8n Workflow') { const wf = (L.flows || {})[a.name]; const hook = wf && N8N.triggers(wf).some(t => t.type === 'n8n-nodes-base.webhook' && !t.disabled); const by = ['pre', 'post'].flatMap(k => ((L.ext || {})[k] || []).filter(h => h.wf === a.name).map(() => `${k}-hook of the ${s.base}`)); return [['Trigger', hook ? 'Webhook, through the Agent Gateway' : 'none that another system can call'], ['Called by', by.length ? esc([...new Set(by)].join(', ')) : hook ? 'Joule, agents and other solutions' : '—'], ['Nodes', wf ? String(wf.nodes.filter(q => !N8N.def(q.type).note).length) : '—']]; }
    if (a.kind === 'Agent Extension') { const e = L.ext || {}; return [['Extends', esc(L.base || s.base || '—')], ['Instruction', e.instr ? 'yes' : 'no'], ['MCP servers', esc((e.mcp || []).join(', ')) || 'none'], ['Pre-hooks', esc((e.pre || []).map(h => h.name).join(', ')) || 'none'], ['Post-hooks', esc((e.post || []).map(h => h.name).join(', ')) || 'none']]; }
    if (a.kind === 'MCP Server') { const v = JWF.servers(s, true).find(q => q.name === a.name); return [['ORD ID', id(JWF.ord(s, a.name), 'Copy the ORD ID')], ['API', esc(v ? v.api.t : '—')], ['Tools', v ? esc(v.tools.map(t => t.name).join(', ')) : '—']]; }
    return [['Task', esc(JWX.taskOf(own, a))]];
  }
  function overview(s) {
    const title = 'Overview'; if (s.phase < 5) return { title, html: none('Nothing is built yet', 'Build the solution under Develop. Then you can deploy it, and this page shows what runs.', 'NoData') };
    const [st, w, text] = health(s); const d = top(s); const cur = JWL.current(s); const run = JWL.going(s); const L = s.live || {}; const there = n => cur && (L.assets ? L.assets.some(q => q.name === n) : true); const list = [...s.assets, ...(L.assets || []).filter(a => !s.assets.some(q => q.name === a.name))]; const agent = list.some(a => a.kind === 'AI Agent' && there(a.name));
    const redraw = () => JWP.again(draw); const rel = JWL.release(s)[0]; const failed = d && d.done === 'Failed' && !run;
    const row = a => { const on = there(a.name); const id = assetId(s, a.name); const n = on ? count(s, a) : 0; return line(`${s.id}|m|${a.name}`, icon(a.kind), `${esc(a.name)} ${tag(X.SHORT[a.kind] || a.kind)}`, on ? `Asset ID <span class="mono jwm-id">${id}</span> ${copyB(id, 'Copy the asset ID')}` : cur ? 'Part of the solution, but not of the deployed version' : esc(JWX.taskOf(JWX.part(s, a), a)), `${on && RUNS[a.kind] ? lnk(`${plural(n, 'run')} today`, () => open(s, monitor(a)), 'jwm-n') : ''}${on ? state('Running') : state('Not deployed')}`, on ? () => kv(facts(s, a)) : null, redraw); };
    const draw = () => `<div class="jwp-pad"><h3 class="jwp-h">Current Status</h3><div class="jwm-envs">${env(st, w, 'Development', `${text}.`, `${st === 'off' || st === 'bad' ? deployB(s, 'jwmDeploy') : ''}${cur ? btn('Try', () => open(s, 'manage/try'), { id: 'jwmTry' }) : ''}`, run ? stepRow(run) : '')}
        ${s.prod ? env('ok', 'Running', 'Production', `Version <span class="mono">${esc(s.prod.ver)}</span> · ${stamp(s.prod.at)} · deployed by the pipeline run ${s.prod.no} from the ${s.prod.tag ? 'tag' : 'branch'} ${esc(s.prod.ref)}.`, lnk('Open Run', () => { const r = GH.repo(s.prod.key); if (r) go(JWH.web(r, `actions/runs/${s.prod.run}`)); else toast('The repository does not exist any more'); })) : env('off', 'Not deployed', 'Production', rel ? `Version <span class="mono">${esc(rel.v)}</span> is released. An administrator starts the pipeline that brings it to production.` : 'Takes released versions only. An administrator starts the pipeline after your release.', lnk('Versions', () => open(s, 'manage/versions')))}</div>
      ${failed ? `<div class="jwp-msg jwm-bad">${I('error')}<span>Deployment ${d.no} failed in the step ${JWL.STEPS[d.step || 0]}.${cur ? ` Version ${esc(cur.ver)} stays active.` : ''}</span>${btn('View Logs', () => logs(s, d), { id: 'jwmLogs', ghost: 1 })}${btn('Ask Joule', () => askJoule(s, 'Why did the deployment fail?'), { id: 'jwmAsk', icon: 'ai', ghost: 1, off: !!s.busy })}</div>${(d.errors || []).length ? points(s, d.errors) : ''}` : ''}
      ${cur && !run && JWL.changed(s) ? `<div class="jwp-msg" id="jwmDiff">${I('alert')}<span>You changed the solution after this deployment. The runtime still uses version ${esc(cur.ver)}.</span>${deployB(s, 'jwmAgain')}</div>` : ''}
      <h3 class="jwp-h">Assets</h3>${list.map(row).join('')}${agent ? `<p class="jw-small">People who use the agent need access to it in SAP Cloud Identity Services. An administrator finds it there by its asset ID.</p>` : ''}</div>`;
    return { title, act: talker(s) || flowsOf(s).length ? btn('Open in Conversations', () => chat(s), { id: 'jwmConv', icon: 'discussion-2' }) : '', html: draw() };
  }
  // live runs of an asset since midnight; jw-watch.js knows where they are kept
  const count = (s, a) => { const t = new Date(); t.setHours(0, 0, 0, 0); return (JWM.runsOf ? JWM.runsOf(s, a) : []).filter(r => new Date(r.at) >= t).length; };

  /* ---------- Deployment History ---------- */
  // a list with a search field and one filter above it. Typing draws only the list again
  function listPage(v, ph, opts, rows) {
    const again3 = () => { const el = $('#jwmList'); if (el) el.innerHTML = rows(again3); };
    return `<div class="jwp-pad"><div class="jwm-bar"><ui5-input id="jwmQ" placeholder="${esc(ph)}" accessible-name="${esc(ph)}" value="${esc(v.q)}" show-clear-icon data-inp="${cb(el => { v.q = el.value; again3(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-select id="jwmF" accessible-name="Filter" data-chg="${cb(el => { v.st = (el.selectedOption || {}).value || ''; again3(); })}">${opts.map(([k, l]) => `<ui5-option value="${esc(k)}" ${v.st === k ? 'selected' : ''}>${esc(l)}</ui5-option>`).join('')}</ui5-select></div><div id="jwmList">${rows(again3)}</div></div>`;
  }
  const NOFIT = '<p class="jw-small jwp-no">Nothing fits the search and the filter.</p>';
  // one error of a failed deployment with everything that is known about it
  const failure = (s, d, redraw) => (d.errors || []).map((p, i) => line(`${s.id}|err|${d.no}|${i}`, 'error', esc(p.text), esc(JWL.where(p)), p.asset ? btn('Open', () => { const a = s.assets.find(q => q.name === p.asset); const f = a ? '' : Object.keys(s.files).find(q => q.endsWith(p.asset)); if (a) open(s, artOf(a.name)); else if (f) open(s, JWP.fileOf(f)); else toast(`${p.asset} is not part of the solution any more`); }, { ghost: 1 }) : '', () => `${kv([['Step', JWL.STEPS[d.step || 0]], ['Asset', esc(p.asset)], ...(p.node ? [['Part', esc(p.node)]] : []), ['Level', cap(p.level || 'error')]])}<div class="jw-md">${JW.md(`**What to do:** ${JWK.hint(p)}`)}</div>`, redraw)).join('');
  function history(s) {
    const title = 'Deployment History'; const all = s.deploys || []; if (!all.length) return { title, html: none('No deployments yet', s.phase >= 5 ? 'Every deployment gets an entry here, with its version, its result and its log.' : 'Build the solution first. Then you can deploy it.', 'NoEntries', s.phase >= 5 ? deployB(s, 'jwmDeploy') : '') };
    const v = view(s, 'hist', { q: '', st: '' }); const key = d => `${s.id}|dep|${d.no}`; if (g.open[key(all[0])] === undefined && (all[0].status === 'Progressing' || all[0].done === 'Failed')) g.open[key(all[0])] = true;
    const row = (d, redraw) => {
      const cur = JWL.current(s) === d; const w = word(d); const warn = d.warnings || []; const free = ready(s) && kept(s, d.ver);
      const menu = el => showMenu(el, [{ label: 'View Logs', icon: 'document-text', fn: () => logs(s, d) }, { label: d.done === 'Failed' ? 'Retry' : 'Deploy This Version', icon: 'repost', disabled: !free || cur, fn: () => again1(s, d, d.done === 'Failed' ? `retry deployment ${d.no}` : `deploy version ${d.ver}`) }, { label: 'Undeploy', icon: 'stop', disabled: !cur || !!JWL.going(s), fn: () => JW.undeployDlg(s) }]);
      const body = () => `${stepRow(d)}${(d.errors || []).length ? `<h4>Errors</h4>${failure(s, d, redraw)}` : ''}${warn.length ? `<h4>Warnings</h4>${points(s, warn)}` : ''}<h4>Assets</h4><p>${(d.assets || []).map(a => `${esc(a.name)} <span class="jw-small">${esc(JWL.typeOf(a.kind))}</span>`).join(', ')}</p>${lnk('View Logs', () => logs(s, d))}`;
      return `<div class="jwm-dep" data-no="${d.no}">${line(key(d), '', `Deployment ${d.no} ${cur ? tag('CURRENT', 'blue', 'This deployment is active now') : ''}`, `<span class="mono">v${esc(d.ver || '1.0.0')}</span> · ${esc(d.by || S.me.email)} · ${stamp(d.at)}${d.env && d.env !== 'Development' ? ` · ${esc(d.env)}` : ''}${d.done === 'Undeployed' ? ' · undeployed later' : ''}`, `${state(w, d.done === 'Failed' ? 'Unfold the entry to see the errors' : 'The deployment is done. Look at the Overview to see if the solution runs.')}${icb('', I('overflow'), `Actions for deployment ${d.no}`, menu, 'jwm-more')}`, body, redraw)}</div>`;
    };
    const rows = redraw => all.filter(d => (!v.q.trim() || `v${d.ver}`.toLowerCase().includes(v.q.trim().toLowerCase())) && (!v.st || word(d) === v.st)).map(d => row(d, redraw)).join('') || NOFIT;
    return { title, sub: `<span class="jw-small">${plural(all.length, 'deployment')}</span>`, html: listPage(v, 'Search by version', [['', 'All Statuses'], ['Completed', 'Completed'], ['Failed', 'Failed'], ['In Progress', 'In Progress']], rows) };
  }

  /* ---------- Versions: a snapshot for every deployment, releases when the learner makes them ---------- */
  // the number that a release gets: what solution.yaml says when that is new, otherwise the next minor version
  const nextRelease = s => { const l = JWL.release(s)[0]; const v = JWL.version(s); if (!JWL.releaseError(s, v)) return v; const [a, b] = l ? l.v.split('.').map(Number) : [1, 0]; return `${a}.${b + 1}.0`; };
  /* o: {tag, sha, repo, done} when the release is made from the Git menu. Then the tag stands in the repository */
  function releaseDlg(s, o = {}) {
    const err = JWL.check(s).filter(p => p.level === 'error'); const cur = JWL.current(s); const warn = [err.length ? `The solution has ${plural(err.length, 'error')}. A deployment of this release would fail.` : '', !err.length && !cur ? 'This solution does not run in Development. Deploy and test it there before you release it.' : '', cur && JWL.changed(s) ? `You changed the solution after the deployment of version ${cur.ver}. Nobody has tested these changes in Development yet.` : ''].filter(Boolean);
    form({ title: 'Create Release', submit: 'Release', intro: 'A release has a fixed version number and is the only kind of version that can go to production.', fields: [{ name: 'v', label: 'Version', req: true, value: nextRelease(s), hint: 'It is also written to metadata.version in solution.yaml.', validate: v => JWL.releaseError(s, v.trim()) }, { name: 'n', label: 'Release notes', type: 'textarea', rows: 5, placeholder: 'What is new in this version?', hint: 'You can use Markdown, for example a list with -.' }, ...(warn.length ? [{ name: 'w', type: 'html', html: warn.map(t => `<div class="jwp-msg">${I('alert')}<span>${esc(t)}</span></div>`).join('') }] : [])],
      onSubmit: v => { const r = JWL.makeRelease(s, v.v.trim(), v.n.trim(), o.git ? { git: o.git(v.v.trim(), v.n.trim()) } : {}); s.updated = now(); commit(); toast(`Version ${r.v} is released`); if (o.done) o.done(r); else open(s, 'manage/versions'); } });
  }
  function versions(s) {
    const title = 'Versions'; const all = JWL.versions(s); const act = btn('Release', () => releaseDlg(s), { id: 'jwmRelease', icon: 'tag', off: !ready(s), tip: s.phase < 5 ? 'Build the solution first' : 'Gives the solution a fixed version number' });
    if (!all.length) return { title, act: s.phase >= 5 ? act : '', html: none('No versions yet', 'Every deployment makes a snapshot. With Release you give the solution a fixed version number.', 'NoEntries') };
    const v = view(s, 'ver', { q: '', st: '' }); const cur = JWL.current(s);
    const row = (x, redraw) => {
      const rel = x.kind === 'release'; const used = (s.deploys || []).filter(d => d.ver === x.v); const on = cur && cur.ver === x.v; const free = ready(s) && x.snap && !on; const c = x.snap;
      const go1 = () => confirmDlg('Deploy Version', `Deploy version <b>${esc(x.v)}</b> to Development? ${cur ? `It takes the place of version ${esc(cur.ver)}.` : ''} The files under Develop stay as they are.`, () => again1(s, { ver: x.v }, `deploy version ${x.v}`), 'Deploy');
      const menu = el => showMenu(el, [{ label: 'Deploy', icon: 'cloud', disabled: !free, fn: go1 }, { label: 'Show Deployments', icon: 'history', disabled: !used.length, fn: () => { views[`${s.id}|hist`] = { q: x.v, st: '' }; open(s, 'manage/history'); } }]);
      const body = () => `${rel ? `<h4>Release Notes</h4><div class="jw-md">${x.notes ? JW.md(x.notes) : '<p class="muted">No release notes.</p>'}</div>` : '<p class="jw-small">A snapshot is for Development only. It has no Git tag and cannot go to production.</p>'}${c ? `<h4>Assets</h4><p>${c.assets.map(a => `${esc(a.name)} <span class="jw-small">${esc(JWL.typeOf(a.kind))}</span>`).join(', ')}</p>` : '<p class="jw-small">MyBTP keeps the content of the newest 6 snapshots. This one cannot be deployed again.</p>'}${rel ? kv([['Git tag', x.git ? `<span class="mono">${esc(x.git.tag)}</span> (${esc(x.git.sha.slice(0, 7))})` : 'none: this release was made without Git']]) : ''}`;
      return `<div class="jwm-ver" data-v="${esc(x.v)}">${line(`${s.id}|ver|${x.v}`, '', `<span class="mono">${esc(x.v)}</span> ${on ? tag('CURRENT', 'blue', 'This version is active now') : ''}`, `${esc(x.by || S.me.email)} · ${stamp(x.at)}${used.length ? ` · Deployment ${used.map(d => d.no).reverse().join(', ')}${used[0].done === 'Failed' ? ' (failed)' : ''}` : ''}`, `${rel ? tag('Released', 'green', 'Can go to production') : tag('Created', 'grey', 'Made by a deployment')}${icb('', I('overflow'), `Actions for version ${x.v}`, menu, 'jwm-more')}`, body, redraw)}</div>`;
    };
    const rows = redraw => all.filter(x => (!v.q.trim() || x.v.includes(v.q.trim().replace(/^v/i, ''))) && (!v.st || x.kind === v.st)).map(x => row(x, redraw)).join('') || NOFIT; const n = all.filter(x => x.kind === 'release').length;
    return { title, sub: `<span class="jw-small">${plural(n, 'release')}, ${plural(all.length - n, 'snapshot')}</span>`, act, html: listPage(v, 'Search by version', [['', 'All Versions'], ['release', 'Releases'], ['snapshot', 'Snapshots']], rows) };
  }

  /* ---------- Try: the deployed agent, extension or workflow, past the routing of Joule ---------- */
  // what else of this solution can be tried
  const others = (s, name) => { const l = [...s.assets.filter(q => /^(AI Agent|Agent Extension)$/.test(q.kind)), ...JWF.callable(s).map(n => ({ name: n, kind: 'n8n Workflow' }))]; return l.length > 1 ? btn(esc(name), el => showMenu(el, l.map(q => ({ label: q.name, icon: ICON[q.kind], fn: () => open(s, `manage/try/${enc(q.name)}`) }))), { id: 'jwmWho', menu: 1, ghost: 1, tip: 'Choose what you want to try' }) : `<span class="jw-small">${esc(name)}</span>`; };
  pages.try = (s, rest) => {
    const title = 'Try'; if (!JWL.current(s)) return { title, html: none('Nothing is deployed', 'Try talks to the deployed version. Deploy the solution first.', 'NoData', s.phase >= 5 ? deployB(s, 'jwmDeploy') : '') };
    const n = dec(rest[0] || ''); const a = JWP.speaker(s, n); const flows = JWF.callable(s); const wf = flows.includes(n) ? n : a ? '' : flows[0]; if (wf) return Object.assign(JWU.tryPage(s, wf), { title, sub: others(s, wf) });
    if (!a) return { title, html: none('Nothing to try', 'This solution has no agent, no extension and no workflow with a webhook.', 'NoData') };
    return { title, sub: others(s, a.name), cls: 'flush', html: JWP.live(s, a), after: () => { const l = $('#jwTryLog'); if (l && (s.tries[`live:${a.name}`] || []).length) l.scrollTop = l.scrollHeight; } };
  };
  Object.assign(pages, { overview, history, versions });
  function page(s, rest) { const f = pages[rest[0] || 'overview'] || overview; return f(s, rest.slice(1)); }
  JWG.manage = { side, page };
  return { pages, page, side, view, views, listPage, NOFIT, state, word, steps, stepRow, logs, releaseDlg, nextRelease, assetId, health, watched, monitor, icon, talker, chat, deployB, ready, askJoule, copyB, dec };
})();
