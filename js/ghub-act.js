/* GitHub (practice): workflows, their runs, secrets, and the apps that may use the account.
   A run reads the workflow file of the chosen branch or tag and works through its steps one after the other. GH.STEP says what
   a step does: checkout and echo stand here, the steps of the Joule Studio pipeline in jw-git.js. Commands that MyBTP does not
   know are listed in the log and count as done. Pipelines of GitLab (.gitlab-ci.yml) and Bitbucket (bitbucket-pipelines.yml) run
   in the same way. r.runs = [{ id, no, file, name, ref, tag, sha, msg, by, at, t1, st, steps [{ n, k, st, ms, log }] }],
   r.sec = { NAME: { at, h (hash of the value) } }: like in the real product, nobody can read a value again.
   Sources: docs.github.com (Workflow syntax, Manually running a workflow, Using secrets in GitHub Actions). */
'use strict';
(function () {
  const GH = window.GH; const { H, I, ib, lnk, ago, s7 } = GH.parts; const s8 = ms => (ms < 1000 ? '0s' : `${Math.round(ms / 1000)}s`); const hub = r => GH.provider(r)[0].startsWith('GitHub'); const KEEP = 12; const LOGS = 4;

  /* ---------- the workflow files ---------- */
  const LABEL = { checkout: 'Checkout', cli: 'Setup CLI', token: 'Fetch token', build: 'Build', deploy: 'Deploy' };
  // what a step does, from its command or from the action that it uses
  const kindOf = t => (/actions\/checkout/.test(t) ? 'checkout' : /jl solution deploy/.test(t) ? 'deploy' : /jl solution build/.test(t) ? 'build' : /fetch\.py/.test(t) ? 'token' : /\bjl (--)?version\b|joule-studio-cli/.test(t) ? 'cli' : /^\s*echo\b/.test(t) ? 'echo' : 'other');
  // commands of a script that belong together are one step
  const script = l => [].concat(l || []).map(String).reduce((out, c) => { const k = kindOf(c); const last = out[out.length - 1]; if (last && (last.k === k || k === 'other')) last.run += `\n${c}`; else out.push({ n: LABEL[k] || c.split('\n')[0].slice(0, 60), k, run: c }); return out; }, []);
  GH.flows = (r, ref) => {
    const at = GH.at(r, ref || r.branch); const f = (at && at.files) || {}; const out = [];
    const read = (file, fn) => { try { out.push(Object.assign({ file }, fn(IS.yaml(f[file]) || {}))); } catch (e) { out.push({ file, name: file.split('/').pop(), bad: `This file cannot be read: ${e.message}`, steps: [] }); } };
    if (hub(r)) {
      Object.keys(f).filter(p => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p)).sort().forEach(p => read(p, y => {
        const on = y.on; const has = k => (Array.isArray(on) ? on.includes(k) : typeof on === 'object' && on ? k in on : on === k); const jobs = Object.values(y.jobs || {}); if (!jobs.length) throw new Error('it has no jobs');
        return { name: y.name || p, manual: has('workflow_dispatch'), job: jobs[0].name || Object.keys(y.jobs)[0], steps: jobs.flatMap(j => j.steps || []).map(q => { const own = /^\.\//.test(q.uses || '') ? `${q.uses.slice(2)}/action.yml` : ''; const t = own ? f[own] || '' : q.uses || String(q.run || ''); return { n: q.name || `Run ${q.uses || String(q.run || '').split('\n')[0]}`, k: kindOf(t), run: q.run ? String(q.run) : '', uses: q.uses || '', own, miss: own && f[own] === undefined ? own : '' }; }) };
      }));
    } else if (GH.hostOf(r) === 'gitlab.com') { if (f['.gitlab-ci.yml'] !== undefined) read('.gitlab-ci.yml', y => { const j = Object.entries(y).find(([, v]) => v && typeof v === 'object' && v.script); if (!j) throw new Error('it has no job with a script'); return { name: j[0], manual: true, job: j[0], steps: [{ n: 'Checkout', k: 'checkout' }, ...script(j[1].script)] }; }); }
    else if (f['bitbucket-pipelines.yml'] !== undefined) read('bitbucket-pipelines.yml', y => { const j = Object.entries((y.pipelines || {}).custom || {})[0]; if (!j) throw new Error('it has no custom pipeline'); const q = ([].concat(j[1])[0] || {}).step || {}; return { name: j[0], manual: true, job: q.name || j[0], steps: [{ n: 'Checkout', k: 'checkout' }, ...script(q.script)] }; });
    return out;
  };

  /* ---------- runs ---------- */
  GH.STEP = {
    checkout: x => ({ ok: true, log: [`Syncing repository: ${x.r.owner}/${x.r.repo}`, `Checking out the ref refs/${x.run.tag ? 'tags' : 'heads'}/${x.run.ref}`, `HEAD is now at ${s7(x.run.sha)} ${x.run.msg.split('\n')[0]}`, `${plural(Object.keys(x.files).length, 'file')}`] }),
    echo: x => ({ ok: true, log: x.step.run.split('\n').filter(Boolean).map(l => l.replace(/^\s*echo\s+/, '').replace(/^(["'])(.*)\1$/, '$2')) }),
    other: x => ({ ok: true, log: [...(x.step.run || x.step.uses || '').split('\n').filter(Boolean).map(l => `$ ${l}`), 'MyBTP does not run this command and goes on.'] }),
  };
  const busy = new Set(); const mem = new Map(); // outputs of the steps of a run, for example the token
  const say = (run, l) => (l || []).map(t => [now(), t]);
  function step(r, run) {
    busy.delete(run.id); if (run.st !== 'running' || GH.repo(r.url) !== r) return; const i = run.steps.findIndex(q => q.st === 'running'); const cur = run.steps[i]; const at = GH.at(r, run.ref); const files = (at && at.sha === run.sha && at.files) || filesAt(r, run.sha) || {};
    if (!mem.has(run.id)) mem.set(run.id, {}); let res;
    try { res = cur.miss ? { ok: false, log: [`Error: Can't find 'action.yml' under '${cur.miss.replace(/\/action\.yml$/, '')}'. The folder is not part of this ${run.tag ? 'tag' : 'branch'}.`] } : (GH.STEP[cur.k] || GH.STEP.other)({ r, run, step: cur, files, out: mem.get(run.id), sec: n => (r.sec || {})[n] || null }); } catch (e) { res = { ok: false, log: [`Error: ${e.message}`] }; }
    cur.log = say(run, res.log); cur.ms = Date.now() - Date.parse(cur.t0); cur.st = res.ok ? 'success' : 'failure';
    if (!res.ok) { cur.log.push([now(), 'Error: Process completed with exit code 1.']); run.steps.slice(i + 1).forEach(q => { q.st = 'skipped'; }); }
    const next = run.steps[i + 1]; if (res.ok && next) { next.st = 'running'; next.t0 = now(); } else { run.st = res.ok ? 'success' : 'failure'; run.t1 = now(); mem.delete(run.id); }
    save(); paint(r, run); if (run.st === 'running') wait(r, run); else { if (window.PR) PR.emit('gh-run', { key: GH.key(r.url), file: run.file, ref: run.ref, tag: run.tag, no: run.no, ok: res.ok, step: res.ok ? '' : cur.n, text: res.ok ? '' : res.log[res.log.length - 1] }); GH.onRun.forEach(f => f(r, run)); }
  }
  const filesAt = (r, sha) => { const c = [r.commits, ...Object.values(r.br).map(x => x.commits)].flat().find(x => x.id === sha); return c ? GIT.filesOf(r, c) : null; };
  const TIME = { checkout: 500, cli: 1100, token: 700, build: 900, deploy: 1500 };
  const wait = (r, run) => { if (busy.has(run.id)) return; busy.add(run.id); setTimeout(() => step(r, run), TIME[(run.steps.find(q => q.st === 'running') || {}).k] || 400); };
  GH.onRun = [];
  GH.startRun = (r, file, ref) => {
    const at = GH.at(r, ref); const f = GH.flows(r, ref).find(q => q.file === file); if (!at || !f || f.bad || !f.steps.length) return null; r.runs = r.runs || [];
    const run = { id: uid('run'), no: 1 + Math.max(0, ...r.runs.map(q => q.no)), file, name: f.name, job: f.job, ref, tag: at.tag, sha: at.sha, msg: at.msg, by: GH.acc().login, at: now(), st: 'running', steps: f.steps.map((q, i) => Object.assign({}, q, { st: i ? 'queued' : 'running', t0: i ? '' : now(), log: [] })) };
    r.runs.unshift(run); r.runs.splice(KEEP); r.runs.slice(LOGS).forEach(q => q.steps.forEach(x => { x.log = []; })); save(); wait(r, run); return run;
  };
  // runs that were cut off by a reload go on
  GH.wake = () => GH.list().forEach(r => (r.runs || []).filter(q => q.st === 'running').forEach(q => wait(r, q)));

  /* ---------- pages ---------- */
  const MARK = { success: ['sys-enter-2', 'ok', 'Success'], failure: ['error', 'bad', 'Failure'], running: ['pending', 'run', 'In progress'], queued: ['circle-task-2', 'muted', 'Queued'], skipped: ['less', 'muted', 'Skipped'] };
  const mark = st => (st === 'running' ? '<ui5-busy-indicator active size="S" class="gha-b"></ui5-busy-indicator>' : `<ui5-icon class="${MARK[st][1]}" name="${MARK[st][0]}" accessible-name="${MARK[st][2]}" show-tooltip></ui5-icon>`);
  const word = r => (hub(r) ? 'workflow' : 'pipeline'); const cap = t => t[0].toUpperCase() + t.slice(1); const took = q => s8(Date.parse(q.t1 || now()) - Date.parse(q.at)); const open = {};
  function start(r, flows, cur) {
    const refs = [...GH.branches(r).map(b => ({ v: b, l: `Branch: ${b}` })), ...(r.tags || []).map(t => ({ v: t.name, l: `Tag: ${t.name}` }))]; const list = flows.filter(f => f.manual && !f.bad);
    form({ title: `Run ${cap(word(r))}`, size: 'sm', submit: `Run ${cap(word(r))}`, fields: [...(list.length > 1 ? [{ name: 'f', label: cap(word(r)), type: 'select', placeholder: false, value: cur, options: list.map(f => ({ v: f.file, l: f.name })) }] : []), { name: 'ref', label: `Use ${word(r)} from`, type: 'select', placeholder: false, req: true, value: r.branch, options: refs }],
      onSubmit: v => { const run = GH.startRun(r, v.f || cur, v.ref); if (!run) return `${v.ref} has no ${word(r)} file that can be started`; toast(`${run.name} was started`); go(H(r, `actions/runs/${run.id}`)); } });
  }
  function runs(r) {
    const flows = GH.flows(r); const all = r.runs || []; const f = flows.find(q => q.manual && !q.bad);
    if (!flows.length && !all.length) return illus('NoData', `No ${word(r)} yet`, hub(r) ? 'Workflows are YAML files in the folder .github/workflows. Joule Studio adds its pipeline with the first push of a solution.' : 'Joule Studio adds its pipeline file with the first push of a solution.');
    return `<div class="ghp-set"><div class="ghp-side"><b class="gha-w">${cap(word(r))}s</b>${flows.map(q => `<a href="${H(r, `blob/${q.file}`)}" title="${esc(q.file)}">${esc(q.name)}</a>`).join('')}</div><div class="ghp-main">
      ${flows.filter(q => q.bad).map(q => `<ui5-message-strip design="Negative" hide-close-button class="ghp-note"><b>${esc(q.file)}</b>: ${esc(q.bad)}</ui5-message-strip>`).join('')}
      ${f ? `<div class="card gha-go"><span>${hub(r) ? 'This workflow has a <code>workflow_dispatch</code> event trigger: a person starts it.' : 'A person starts this pipeline.'}</span><span class="grow"></span>${btn(`Run ${cap(word(r))}`, () => start(r, flows, f.file), 'primary', 'id="ghRunWf"')}</div>` : ''}
      ${all.length ? `<div class="card ghp-list" id="ghRuns">${all.map(q => `<div class="ghp-row">${mark(q.st)}<div class="ghp-cm"><b>${lnk(esc(q.name), H(r, `actions/runs/${q.id}`))}</b><div class="small muted">#${q.no}: started by ${esc(q.by)}</div></div><span class="grow"></span><ui5-tag design="Neutral" hide-state-icon>${esc(q.ref)}</ui5-tag><span class="small muted gha-t">${ago(q.at)}<br>${q.st === 'running' ? 'in progress' : took(q)}</span></div>`).join('')}</div>` : `<p class="muted">No runs yet.</p>`}</div></div>`;
  }
  const lines = q => (q.log || []).length ? `<table class="ghp-code"><tbody>${q.log.map(([, t], i) => `<tr class="${/^Error\b/.test(t) ? 'e' : ''}"><td>${i + 1}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table>` : '<p class="small muted gha-n">The log of this step is not kept any more.</p>';
  function body(r, q) {
    const bad = q.steps.findIndex(x => x.st === 'failure'); const live = q.steps.findIndex(x => x.st === 'running'); const isOpen = i => { const v = open[`${q.id}|${i}`]; return v === undefined ? i === bad : v; };
    return `<div class="gha-h">${mark(q.st)}<b>${esc(q.name)}</b> <span class="muted">#${q.no}</span><span class="grow"></span>${btn(hub(r) ? 'Re-run All Jobs' : 'Run Again', () => { const n = GH.startRun(r, q.file, q.ref); if (n) go(H(r, `actions/runs/${n.id}`)); else toast(`${q.ref} does not exist any more`); }, '', `id="ghAgain" icon="refresh" ${q.st === 'running' ? 'disabled' : ''}`)}</div>
      <div class="card gha-f">${[['Started', `${ago(q.at)} by ${esc(q.by)}`], ['Status', MARK[q.st][2]], ['Total duration', q.st === 'running' ? '…' : took(q)], [q.tag ? 'Tag' : 'Branch', `${esc(q.ref)} (${lnk(s7(q.sha), H(r, `commit/${q.sha}`))})`]].map(([l, v]) => `<div><span class="small muted">${l}</span><b>${v}</b></div>`).join('')}</div>
      <div class="card ghp-list" id="ghJob"><div class="ghp-fh"><b>${esc(q.job || q.name)}</b><span class="grow"></span><span class="small muted">${q.st === 'running' ? `step ${live + 1} of ${q.steps.length}` : `${q.st === 'success' ? 'succeeded' : 'failed'} ${ago(q.t1)} in ${took(q)}`}</span></div>
      ${q.steps.map((x, i) => { const can = /^(success|failure)$/.test(x.st); return `<div class="gha-s ${x.st}" data-k="${esc(x.k)}"><a class="ghp-row" role="button" tabindex="0" aria-expanded="${can && isOpen(i)}" data-cb="${cb(() => { if (!can) return; open[`${q.id}|${i}`] = !isOpen(i); paint(r, q); })}">${I(can && isOpen(i) ? 'navigation-down-arrow' : 'navigation-right-arrow', can ? '' : 'off')}${mark(x.st)}<span>${esc(x.n)}</span><span class="grow"></span><span class="small muted">${can ? s8(x.ms || 0) : x.st === 'skipped' ? 'skipped' : ''}</span></a>${can && isOpen(i) ? `<div class="gha-l">${lines(x)}</div>` : ''}</div>`; }).join('')}</div>`;
  }
  // only the run is drawn again while it goes on
  function paint(r, q) { const el = $('#ghRun'); if (el && el.dataset.id === q.id) el.innerHTML = body(r, q); else if ($('#ghRuns') && q.st !== 'running') render(); }
  GH.pages.actions = (r, rest) => {
    GH.wake(); if (rest[0] !== 'runs') return runs(r); const q = (r.runs || []).find(x => x.id === rest[1]); if (!q) return illus('NoData', 'Run not found', `Only the newest ${KEEP} runs are kept.`, btn('All Runs', () => go(H(r, 'actions'))));
    return `<p>${lnk('All runs', H(r, 'actions'))}</p><div id="ghRun" data-id="${q.id}">${body(r, q)}</div>`;
  };

  /* ---------- secrets ---------- */
  GH.setSecret = (r, n, v) => { r.sec = r.sec || {}; r.sec[n] = { at: now(), h: GIT.hash(v.trim()) }; save(); if (window.PR) PR.emit('gh-secret', { key: GH.key(r.url), name: n }); };
  // what the pipeline of a product needs: r => { rows [[name, text]], fill() } or null
  GH.needs = [];
  GH.pages.secrets = r => {
    const w = hub(r) ? 'Secret' : 'Variable'; const all = Object.entries(r.sec || {}).sort((a, b) => a[0].localeCompare(b[0])); const need = GH.needs.map(f => f(r)).find(Boolean); const has = n => !!(r.sec || {})[n];
    const edit = n => form({ title: n ? `Update ${n}` : hub(r) ? 'New Repository Secret' : 'Add Variable', size: 'sm', submit: n ? `Update ${w}` : `Add ${w}`, intro: 'Practice values only: never enter a real password or token in MyBTP.', fields: [...(n ? [] : [{ name: 'n', label: 'Name', req: true, placeholder: 'YOUR_SECRET_NAME', validate: v => (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(v.trim()) ? 'Use letters, digits and underscores. The first character is not a digit' : has(v.trim().toUpperCase()) ? 'This name exists already. Update it in the list' : '') }]), { name: 'v', label: hub(r) ? 'Secret' : 'Value', type: 'textarea', rows: 3, req: true }], onSubmit: v => { const k = n || v.n.trim().toUpperCase(); GH.setSecret(r, k, v.v); toast(`${k} is saved`); render(); } });
    return `<div class="row" style="align-items:center"><h3 class="ghp-h">${hub(r) ? 'Actions Secrets' : 'CI/CD Variables'}</h3><span class="grow"></span>${btn(hub(r) ? 'New Repository Secret' : 'Add Variable', () => edit(''), 'primary', 'id="ghNewSec"')}</div><p class="muted">Encrypted values for ${word(r)}s. A run can use them, but nobody can read them again, and logs show *** instead. A company sets them once for its whole ${hub(r) ? 'organization' : GH.hostOf(r) === 'gitlab.com' ? 'group' : 'workspace'}.</p>
      ${all.length ? `<div class="card ghp-list" id="ghSecs">${all.map(([n, x]) => `<div class="ghp-row">${I('locked')}<div class="ghp-cm"><b class="mono">${esc(n)}</b><div class="small muted">updated ${ago(x.at)}</div></div><span class="grow"></span>${ib('edit', `Update ${n}`, () => edit(n))}${ib('delete', `Delete ${n}`, () => confirmDlg('Delete', `Delete <b>${esc(n)}</b>? Runs that need it will fail.`, () => { delete r.sec[n]; commit(`${n} deleted`); }, 'Delete', true))}</div>`).join('')}</div>` : `<div class="card"><p class="muted" style="margin:0">This repository has no ${hub(r) ? 'secrets' : 'variables'}.</p></div>`}
      ${need ? `<h3 class="ghp-h">${esc(need.title)}</h3><div class="card ghp-list">${need.rows.map(([n, t]) => `<div class="ghp-row">${I(has(n) ? 'sys-enter-2' : 'circle-task-2', has(n) ? 'ok' : 'muted')}<div class="ghp-cm"><b class="mono">${esc(n)}</b><div class="small muted">${t}</div></div></div>`).join('')}</div>${btn('Fill In Practice Values (MyBTP help)', () => { need.fill(); toast('The values are saved'); render(); }, '', 'id="ghFill"')}` : ''}`;
  };

  /* ---------- apps that may use the account ---------- */
  GH.apps = () => { const { login } = GH.acc(); const a = S.ghAcc = Object.assign({ tokens: [] }, S.ghAcc); a.login = a.login || login; return (a.apps = a.apps || []); };
  GH.pages.apps = () => {
    const l = GH.apps(); return `${crumbs([{ label: 'Repositories', href: '#/github' }, { label: 'Authorized Apps' }])}${head('Authorized OAuth Apps')}<p class="muted">Apps that you allowed to use your account. Revoke an app that you do not use any more: disconnecting it in the other product does not remove the permission here.</p>
      ${table([{ h: 'App', f: a => `<b>${esc(a.name)}</b><div class="small muted">${esc(a.host)}</div>` }, { h: 'Permissions', f: a => esc(a.scopes.join(', ')) }, { h: 'Authorized', w: '9rem', f: a => ago(a.at) }, { h: 'Last Used', w: '9rem', f: a => (a.used ? ago(a.used) : 'Never') }, { h: '', w: '7rem', f: a => btn('Revoke', () => confirmDlg('Revoke Access', `${esc(a.name)} can no longer use your account at ${esc(a.host)}. Every solution and tool that uses this permission stops working until you authorize the app again.`, () => { S.ghAcc.apps = l.filter(x => x !== a); save(); if (window.PR) PR.emit('gh-revoke', { name: a.name, host: a.host }); commit(`${a.name} has no access any more`); }, 'Revoke', true), 'danger') }], l, { empty: 'No app is authorized.' })}`;
  };
})();
