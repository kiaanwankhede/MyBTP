/* SAP AI Launchpad (dummy): the SAP AI Core Administration app. Git Repositories, Applications (with Application Details and
   sync), Docker Registry Secrets, Resource Groups (with details and their object store secrets), Object Store Secrets, Generic Secrets.
   Sources: SAP Help for SAP AI Launchpad (Manage Repositories, Add/Edit/Remove a Git Repository, Manage/Add/Edit/Remove Object Store
   Secrets, Manage/Create/View/Edit/Delete an Application, Manage Docker Registry Secrets, Manage/Create/Edit/Delete a Resource Group,
   Manage Generic Secrets, Create a Generic Secret for AI Data Management) and their screenshots; SAP Help for SAP AI Core
   (Grounding Generic Secrets for SharePoint, AWS S3, SFTP, SAP Build Work Zone, SAP Document Management Service, ServiceNow, Google Drive);
   class screenshots in MyNotes (add_git, DockerSecret, app-sync-1); SAP tutorials ai-core-azure (Azure object store keys). */
'use strict';
(function () {
  const L = LP.L, ai = LP.ai, U = LP.ui;
  const NAME_RE = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/;
  const NAME_HINT = 'Use lowercase letters, numbers, hyphens (-) or periods (.); start and end with a letter or number';
  const RG_RE = /^[A-Za-z0-9][A-Za-z0-9.-]{1,251}[A-Za-z0-9]$/;
  const PFX = 'ext.ai.sap.com/';
  const day = iso => { const d = new Date(iso); return isNaN(d) ? '-' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
  const dts = iso => { const d = new Date(iso); return isNaN(d) ? '-' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }); };
  const CR = { label: 'SAP AI Core Administration', href: L('git') };
  const normUrl = u => String(u || '').trim().replace(/\/+$/, '').toLowerCase();

  /* ---------- what the practice repositories contain (folder -> synced templates) ---------- */
  const FOLDERS = {
    learningscenarios: [['first-pipeline', 'WorkflowTemplate'], ['code-pipeline', 'WorkflowTemplate'], ['data-pipeline', 'WorkflowTemplate'], ['server-pipeline', 'ServingTemplate']],
    'hello-pipelines': [['first-pipeline', 'WorkflowTemplate']],
    workflows: [['text-clf-train', 'WorkflowTemplate'], ['text-clf-infer', 'ServingTemplate']],
    ollama: [['ollama', 'ServingTemplate']],
  };
  LP.FOLDERS = FOLDERS;
  const resMsg = (id, kind, first) => `${kind === 'ServingTemplate' ? 'servingtemplate.ai.sap.com' : 'workflowtemplate.argoproj.io'}/${id} ${first ? 'configured' : 'unchanged'}`;

  /* ---------- seed and upgrade ---------- */
  function seed(a) {
    ['gitRepos', 'apps', 'dockerSecrets', 'osSecrets', 'genericSecrets'].forEach(k => { a[k] = a[k] || []; });
    if ((a._aav || 0) >= 1) return;
    const ago = d => new Date(Date.now() - d * 864e5).toISOString();
    a.gitRepos.forEach(r => { r.status = r.status || 'COMPLETED'; r.created = r.created || ago(30); r.user = r.user || 'learner'; });
    if (!a.gitRepos.some(r => r.name === 'aicore-pipelines')) a.gitRepos.push({ name: 'aicore-pipelines', url: 'https://github.com/learner-org/aicore-pipelines', user: 'learner', status: 'COMPLETED', created: ago(60) });
    a.apps.forEach(x => { x.created = x.created || ago(20); });
    if (!a.apps.some(x => x.name === 'learning-scenarios-app')) {
      const ap = { name: 'learning-scenarios-app', repo: 'https://github.com/learner-org/aicore-pipelines', path: 'LearningScenarios', rev: 'HEAD', created: ago(58) };
      a.apps.push(ap); syncNow(ap, ago(0.01), true);
    }
    a.dockerSecrets.forEach(x => { x.created = x.created || ago(10); });
    if (!a.dockerSecrets.some(x => x.name === 'docker-registry-secret')) a.dockerSecrets.push({ name: 'docker-registry-secret', created: ago(59), modified: ago(59) });
    a.rgs.forEach(r => { r.labels = (r.labels || []).map(l => ({ k: l.k, v: l.v })); });
    a.osSecrets.forEach(s => { s.type = { S3: 'S3', 'Azure Blob Storage': 'Azure', 'Alibaba OSS': 'OSS' }[s.type] || s.type || 'S3'; s.keys = s.keys || OS_TYPES[s.type].f.map(f => f[0]); s.endpoint = s.endpoint || 's3-eu-central-1.amazonaws.com'; });
    if (!a.osSecrets.some(s => s.name === 'default' && s.rg === 'grounding')) a.osSecrets.push({ name: 'default', type: 'S3', bucket: 'hcp-4d5e6f', endpoint: 's3-eu-central-1.amazonaws.com', region: 'eu-central-1', path: 'grounding-data', rg: 'grounding', created: ago(40), keys: OS_TYPES.S3.f.map(f => f[0]) });
    a.genericSecrets.forEach(s => { s.scope = s.scope || 'rg'; s.keys = s.keys || (s.repoType && GS_TYPES[s.repoType] ? GS_TYPES[s.repoType].f.map(f => f[0]) : ['url', 'clientId', 'clientSecret']); });
    a._aav = 1;
  }
  LP.hooks.push(seed);

  /* ---------- simulated background work: repo onboarding, resource group provisioning, application sync every ~3 minutes ---------- */
  function syncNow(ap, at, quiet) {
    const a = ai(); const repo = a.gitRepos.find(r => normUrl(r.url) === normUrl(ap.repo));
    const t = at || now(); const first = !(ap.sync && ap.sync.resources && ap.sync.resources.length);
    const s = ap.sync = { started: t, finished: t, reconciled: t, status: 'Synced', health: 'Healthy', msg: '', resources: [] };
    if (!repo) { Object.assign(s, { status: 'Unknown', health: 'Missing', msg: `repository not found: ${ap.repo} is not added in Git Repositories` }); return; }
    if (repo.status === 'ERROR') { Object.assign(s, { status: 'Unknown', health: 'Missing', msg: `rpc error: code = Unknown desc = authentication required (repository ${repo.name})` }); return; }
    // a repository you pushed yourself (from Business Application Studio) is read file by file in lp-ptsync.js
    const res = LP.aaOwnRepo && LP.aaOwnRepo(ap) ? null : FOLDERS[String(ap.path || '').trim().replace(/^\/+|\/+$/g, '').toLowerCase()];
    // more resources from the files of the path, such as prompt templates (*.prompttemplate.ai.sap.yaml), see lp-ptsync.js
    const more = LP.aaSyncMore ? LP.aaSyncMore(ap, !!res, first && !quiet) : null;
    if (!res && !(more && more.length)) { Object.assign(s, { status: 'Unknown', health: 'Missing', msg: `rpc error: code = Unknown desc = ${ap.path}: app path does not exist` }); return; }
    s.resources = (res || []).map(([id, kind]) => ({ id, kind, status: 'Synced', message: resMsg(id, kind, first && !quiet) })).concat(more || []);
    if (s.resources.some(r => r.status !== 'Synced')) Object.assign(s, { status: 'OutOfSync', health: 'Degraded', msg: s.resources.filter(r => r.status !== 'Synced').map(r => r.message).join('; ') });
  }
  LP.aaSync = syncNow;
  function tick() {
    if (!S) return; // the files of the page are still loading
    const a = typeof S !== 'undefined' && S && S.ai; if (!a || !a.gitRepos) return; const t = Date.now(); let ch = false;
    a.gitRepos.forEach(r => { if (r.status === 'IN-PROGRESS' && t - Date.parse(r.created) > 5000) { r.status = r.bad ? 'ERROR' : 'COMPLETED'; ch = true; } });
    a.rgs.forEach(r => { if (r.status === 'PROVISIONING' && r.created && t - Date.parse(r.created) > 4000) { r.status = 'PROVISIONED'; ch = true; } });
    (a.apps || []).forEach(ap => {
      if (ap.syncing && t - Date.parse(ap.syncing) > 4000) { ap.syncing = null; syncNow(ap); ch = true; }
      else if (!ap.syncing && (!ap.sync || t - Date.parse(ap.sync.started) > 180000)) { syncNow(ap); ch = true; }
    });
    if (!ch) return; save();
    const h = location.hash.split('?')[0]; if (['git', 'apps', 'rgs'].some(p => h.startsWith(L(p))) && !$('ui5-dialog[open]')) render();
  }
  setInterval(tick, 1000);

  /* ---------- shared bits ---------- */
  const listHead = (title, n, o) => `<div class="aa-lh"><h2>${esc(title)} (${n})</h2><span class="grow"></span>
      ${o.extra || ''}${o.search !== false ? `<ui5-input class="aa-q" placeholder="Search" value="${esc(U['aaq_' + o.k] || '')}" accessible-name="Search"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>` : ''}
      ${o.add ? `<ui5-button design="Emphasized" class="aa-add" ${o.addDis ? `disabled tooltip="${esc(o.addDis)}"` : ''}>${o.add}</ui5-button>` : ''}<span class="aa-sep"></span>
      <ui5-button design="Transparent" icon="refresh" class="aa-ref" tooltip="Refresh"></ui5-button></div>`;
  const empty = (title, text) => `<div class="aa-empty"><ui5-icon name="add" class="aa-eic"></ui5-icon><div class="aa-et">${esc(title)}</div><div class="aa-es">${esc(text)}</div></div>`;
  const q = k => (U['aaq_' + k] || '').toLowerCase();
  function page(k, crumb, body, after) {
    const html = `<div class="lp-head aa-head">${crumbs([CR, { label: crumb }])}</div><div class="lp-body aa-body">${body}</div>`;
    return { full: true, cls: 'lp-page aa-page', html, after: () => {
      const s = $('.aa-q'); if (s) s.addEventListener('input', () => { U['aaq_' + k] = s.value; const pos = s.value.length; render(); const s2 = $('.aa-q'); if (s2) { s2.focus(); setTimeout(() => { try { const i = s2.shadowRoot.querySelector('input'); i.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } }, 0); } });
      const r = $('.aa-ref'); if (r) r.addEventListener('click', () => { tick(); render(); toast('Refreshed'); });
      if (after) after();
    } };
  }
  // simple dialog with fields; o: {title, size, body(v, errs) -> html, wire(d, v, redraw), ok, check(v) -> errs, save(v)}
  function dlg(o) {
    const v = o.v || {}; let errs = {};
    const { d, close } = dialogShell(o.title, o.size || 'sm'); d.classList.add('lp-dlg', 'aa-dlg'); if (o.cls) d.classList.add(...o.cls.split(' '));
    const draw = () => {
      d.innerHTML = `<div class="dlg-content lp-form">${o.body(v, errs)}</div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok" ${o.ready && !o.ready(v) ? 'disabled' : ''}>${o.ok}</ui5-button><ui5-button class="no" design="Transparent">Cancel</ui5-button></div>`;
      const ok = $('.ok', d); const upd = () => { if (o.ready) ok.disabled = !o.ready(v); };
      $$('[data-f]', d).forEach(el => { const f = el.dataset.f; const ev = el.tagName === 'UI5-SELECT' ? 'change' : el.tagName === 'UI5-SWITCH' ? 'change' : 'input';
        el.addEventListener(ev, e => { v[f] = el.tagName === 'UI5-SELECT' ? e.detail.selectedOption.value : el.tagName === 'UI5-SWITCH' ? el.checked : el.value; if (errs[f]) { errs[f] = ''; el.valueState = 'None'; } if (el.dataset.redraw) draw(); else upd(); }); });
      if (o.wire) o.wire(d, v, draw, upd);
      ok.addEventListener('click', () => { errs = o.check ? o.check(v) : {}; if (Object.values(errs).some(Boolean)) { draw(); return; } close(); o.save(v); });
      $('.no', d).addEventListener('click', close);
    };
    draw(); return { close };
  }
  const inp = (f, v, errs, attrs) => `<ui5-input data-f="${f}" value="${esc(v[f] || '')}" ${attrs || ''} ${errs[f] ? 'value-state="Negative"' : ''}>${errs[f] ? `<div slot="valueStateMessage">${esc(errs[f])}</div>` : ''}</ui5-input>`;
  const fld = (label, html, req) => LP.field(label, html, req);
  const linkUrl = u => `<a class="aa-url" href="${esc(u)}" target="_blank" rel="noopener" title="${esc(u)}"><span>${esc(u)}</span><ui5-icon name="action"></ui5-icon></a>`;

  /* ================= Git Repositories ================= */
  const GST = { COMPLETED: ['Completed', 'ok', 'sys-enter-2'], 'IN-PROGRESS': ['In Progress', 'info', 'status-in-process'], ERROR: ['Error', 'err', 'error'] };
  LP.pages.git = () => {
    const list = ai().gitRepos.filter(r => !q('git') || r.name.includes(q('git')) || r.url.toLowerCase().includes(q('git')));
    const tile = r => { const s = GST[r.status] || GST.COMPLETED; return `<div class="aa-tile bl-${s[1]}" data-name="${esc(r.name)}"><div class="aa-tb"><div class="aa-tt">${esc(r.name)}</div>
        <div class="aa-kv"><span class="l">Onboarding Status:</span><span class="aa-st ${s[1]}"><ui5-icon name="${s[2]}"></ui5-icon>${s[0]}</span></div>
        <div class="aa-kv"><span class="l">URL:</span>${linkUrl(r.url)}</div>${r.status === 'ERROR' ? `<div class="aa-msg">Authentication failed. Check the user name and access token.</div>` : ''}</div>
        <div class="aa-tf"><ui5-button design="Transparent" class="aa-edit" data-cb="${cb(() => gitDlg(r))}">Edit</ui5-button><ui5-button design="Transparent" class="aa-del" data-cb="${cb(() => gitRemove(r))}">Remove</ui5-button></div></div>`; };
    const body = `${learn('A <b>Git repository</b> holds your workflow and serving templates (YAML) for your own models. Add it with a user name and a <b>personal access token</b>; onboarding is <b>In Progress</b> until the credentials are checked. Then create an <b>application</b> that syncs a folder of the repository. Not needed for the generative AI hub. In this dummy an access token shorter than 8 characters fails onboarding.', 'docs')}
      ${listHead('Git Repositories', list.length, { k: 'git', add: 'Add' })}
      ${ai().gitRepos.length ? `<div class="aa-tiles">${list.map(tile).join('') || '<div class="aa-none">No repositories match your search.</div>'}</div>` : empty('You haven’t added any repositories yet', 'Click “Add” to add a new Git Repository')}`;
    return page('git', 'All Git Repositories', body, () => { $('.aa-add').addEventListener('click', () => gitDlg()); });
  };
  function gitDlg(r) {
    const a = ai();
    dlg({ title: r ? 'Edit Git Repository' : 'Add Git Repository', ok: r ? 'Edit' : 'Add', v: r ? { url: r.url, name: r.name, user: r.user || '', tok: '' } : {},
      ready: v => ['url', 'name', 'user', 'tok'].every(k => String(v[k] || '').trim()),
      body: (v, e) => `${fld('URL', inp('url', v, e, `placeholder="https://github.com/<org>/<repository>" ${r ? 'readonly' : ''} accessible-name="URL"`), true)}
        ${fld('Name', inp('name', v, e, 'placeholder="Enter a name" accessible-name="Name"'), true)}
        ${fld('Username', inp('user', v, e, 'placeholder="Enter your Git user name" accessible-name="Username"'), true)}
        ${fld('Access Token', inp('tok', v, e, 'type="Password" placeholder="Enter a personal access token" accessible-name="Access Token"'), true)}
        ${r ? '<p class="aa-note">You can’t change the URL. To use another URL, remove the repository and add it again.</p>' : ''}`,
      check: v => { const e = {}; const url = v.url.trim(), name = v.name.trim();
        if (!r) { if (!/^https:\/\/[^\s/]+\/\S+$/.test(url)) e.url = 'Enter an https URL of a Git repository';
          else if (/gitlab/i.test(url) && !/\.git$/.test(url)) e.url = 'GitLab repository URLs must end with .git';
          else if (a.gitRepos.some(x => normUrl(x.url) === normUrl(url))) e.url = 'This repository has already been added'; }
        if (!NAME_RE.test(name)) e.name = NAME_HINT; else if (a.gitRepos.some(x => x !== r && x.name === name)) e.name = 'A repository with this name already exists';
        return e; },
      save: v => { const bad = v.tok.trim().length < 8;
        if (r) { const old = r.name; Object.assign(r, { name: v.name.trim(), user: v.user.trim(), status: 'IN-PROGRESS', bad, created: now() }); if (old !== r.name) toast(`Repository ${old} renamed to ${r.name}`); commit('Git repository updated'); }
        else { a.gitRepos.push({ name: v.name.trim(), url: v.url.trim(), user: v.user.trim(), status: 'IN-PROGRESS', bad, created: now() }); commit('Git repository added'); } } });
  }
  function gitRemove(r) {
    const used = ai().apps.filter(x => normUrl(x.repo) === normUrl(r.url));
    confirmDlg('Remove Git Repository', `Remove the repository <b>${esc(r.name)}</b>?${used.length ? ` The application${used.length > 1 ? 's' : ''} ${used.map(x => `<b>${esc(x.name)}</b>`).join(', ')} use${used.length > 1 ? '' : 's'} it and will no longer sync.` : ''}`, () => { const a = ai(); a.gitRepos = a.gitRepos.filter(x => x !== r); commit('Git repository removed'); }, 'Remove', true);
  }

  /* ================= Applications ================= */
  LP.pages.apps = ctx => {
    const id = ctx.parts[1]; if (id) { const ap = ai().apps.find(x => x.name === decodeURIComponent(id)); return ap ? appPage(ap) : page('apps', 'Application Details', `<div class="lp-empty">${illus('NoEntries', 'Application not found', 'It may have been deleted.', `<ui5-button design="Emphasized" data-cb="${cb(() => go(L('apps')))}">Go to Applications</ui5-button>`)}</div>`); }
    const list = ai().apps.filter(x => !q('apps') || x.name.includes(q('apps')));
    const tile = x => `<div class="aa-tile click" tabindex="0" data-name="${esc(x.name)}" data-cb="${cb(() => go(L('apps/' + encodeURIComponent(x.name))))}"><div class="aa-tb"><div class="aa-tt">${esc(x.name)}</div></div>
        <div class="aa-tf"><ui5-button design="Transparent" class="aa-edit" data-cb="${cb((el, e) => { if (e) e.stopPropagation(); appDlg(x); })}">Edit</ui5-button><ui5-button design="Transparent" class="aa-del" data-cb="${cb((el, e) => { if (e) e.stopPropagation(); appDelete(x); })}">Delete</ui5-button></div></div>`;
    const body = `${learn(`An <b>application</b> syncs one folder (path) of a Git repository at a revision (branch, tag or HEAD) into SAP AI Core, about every 3 minutes, or at once with <b>Sync</b> on its details page. The templates it finds become <b>scenarios</b> and <b>executables</b> in ML Operations. Folders in the practice repositories of this dummy: <span class="mono">LearningScenarios</span>, <span class="mono">hello-pipelines</span> and <span class="mono">workflows</span>; any other path fails to sync.`, 'docs')}
      ${listHead('Applications', list.length, { k: 'apps', add: 'Create', search: true })}<p class="aa-hint">Select an Application to view its details</p>
      ${ai().apps.length ? `<div class="aa-tiles">${list.map(tile).join('') || '<div class="aa-none">No applications match your search.</div>'}</div>` : empty('You haven’t created any applications yet', 'Click “Create” to create a new Application')}`;
    return page('apps', 'All Applications', body, () => {
      $('.aa-add').addEventListener('click', () => appDlg());
      $$('.aa-tile.click').forEach(t => t.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === t) go(L('apps/' + encodeURIComponent(t.dataset.name))); }));
    });
  };
  function appDlg(x) {
    const a = ai(); const repos = a.gitRepos;
    dlg({ title: x ? 'Edit Application' : 'Create a new Application', ok: x ? 'Edit' : 'Create', v: x ? { name: x.name, repo: x.repo, path: x.path, rev: x.rev } : { name: '', repo: (repos[0] || {}).url || '', path: '', rev: 'HEAD' },
      ready: v => ['name', 'repo', 'path', 'rev'].every(k => String(v[k] || '').trim()),
      body: (v, e) => `${fld('Application Name', inp('name', v, e, `placeholder="Enter an application name" accessible-name="Application Name" ${x ? 'readonly' : ''}`), true)}
        ${fld('Repository URL', repos.length ? `<ui5-select data-f="repo" accessible-name="Repository URL">${repos.map(r => `<ui5-option value="${esc(r.url)}" ${normUrl(v.repo) === normUrl(r.url) ? 'selected' : ''}>${esc(r.url)}</ui5-option>`).join('')}</ui5-select>` : '<div class="aa-warn">Add a Git repository first (SAP AI Core Administration &gt; Git Repositories).</div>', true)}
        ${fld('Path in Repository', inp('path', v, e, 'placeholder="For example, LearningScenarios" accessible-name="Path in Repository"'), true)}
        ${fld('Revision', inp('rev', v, e, 'placeholder="HEAD" accessible-name="Revision"'), true)}
        ${x ? '<p class="aa-note">You can’t change the name. To rename, delete the application and create it again.</p>' : ''}`,
      check: v => { const e = {}; if (!x) { if (!NAME_RE.test(v.name.trim())) e.name = NAME_HINT; else if (a.apps.some(y => y.name === v.name.trim())) e.name = 'An application with this name already exists'; } return e; },
      save: v => { if (x) { Object.assign(x, { repo: v.repo, path: v.path.trim(), rev: v.rev.trim() }); x.syncing = now(); commit('Application updated'); }
        else { a.apps.push({ name: v.name.trim(), repo: v.repo, path: v.path.trim(), rev: v.rev.trim(), created: now(), sync: null, syncing: now() }); commit('Application created. The first sync starts automatically.'); } } });
  }
  function appDelete(x) { confirmDlg('Delete Application', `Delete the application <b>${esc(x.name)}</b>? Its templates are no longer synced.`, () => { const a = ai(); a.apps = a.apps.filter(y => y !== x); if (location.hash.startsWith(L('apps/'))) go(L('apps')); commit('Application deleted'); }, 'Delete', true); }
  const SYNC_INFO = { Synced: 'The resources in SAP AI Core match the repository.', OutOfSync: 'The repository has changes that are not synced yet.', Unknown: 'The application could not compare the repository with SAP AI Core. See the message.' };
  const HEALTH_INFO = { Healthy: 'All synced resources are valid.', Progressing: 'A sync is running.', Missing: 'The resources could not be found in the repository.', Degraded: 'Some resources are not valid.' };
  function appPage(ap) {
    const a = ai(); const repo = a.gitRepos.find(r => normUrl(r.url) === normUrl(ap.repo)); const s = ap.sync || {}; const busy = !!ap.syncing;
    const st = busy ? 'Progressing' : s.status || 'Unknown', he = busy ? 'Progressing' : s.health || 'Unknown';
    const cls = x => ({ Synced: 'ok', Healthy: 'ok', Progressing: 'info', OutOfSync: 'warn', Unknown: 'err', Missing: 'err', Degraded: 'err' }[x] || '');
    const res = s.resources || [];
    const html = `<div class="lp-head aa-head aa-dhead">${crumbs([CR, { label: 'All Applications', href: L('apps') }, { label: 'Application Details' }])}
        <div class="lp-tl"><h1>${esc(ap.name)}</h1><div class="acts"><ui5-button class="aa-sync" ${busy ? 'disabled' : ''}>Sync</ui5-button><ui5-button design="Emphasized" class="aa-aedit">Edit</ui5-button><ui5-button design="Negative" class="aa-adel">Delete</ui5-button><span class="aa-sep"></span><ui5-button design="Transparent" icon="refresh" class="aa-ref" tooltip="Refresh"></ui5-button></div></div>
        ${U.aaHdr ? '' : `<div class="aa-attrs">
          <div class="aa-a"><span class="l">Name:</span><span>${esc(repo ? repo.name : '-')}</span></div>
          <div class="aa-a"><span class="l">Repository URL:</span>${linkUrl(ap.repo)}</div>
          <div class="aa-a"><span class="l">Path in Repository:</span><span>${esc(ap.path)}</span></div>
          <div class="aa-a"><span class="l">Revision:</span><span>${esc(ap.rev)}</span></div>
          <div class="aa-a"><span class="l">Sync Status:</span><span class="aa-st ${cls(st)}">${esc(st)}</span><ui5-icon name="message-information" interactive class="aa-info" data-t="${esc(SYNC_INFO[st] || 'A sync is running.')}${s.msg && !busy ? ' ' + esc(s.msg) : ''}" title="Info"></ui5-icon></div>
          <div class="aa-a"><span class="l">Health Status:</span><span class="aa-st ${cls(he)}">${esc(he)}</span><ui5-icon name="message-information" interactive class="aa-info" data-t="${esc(HEALTH_INFO[he] || '')}" title="Info"></ui5-icon></div>
          <div class="aa-a"><span class="l">Sync Started:</span><span>${s.started ? esc(dts(s.started)) : '-'}</span></div>
          <div class="aa-a"><span class="l">Sync Finished:</span><span>${s.finished && !busy ? esc(dts(s.finished)) : '-'}</span></div>
          <div class="aa-a"><span class="l">Reconciled At:</span><span>${s.reconciled && !busy ? esc(dts(s.reconciled)) : '-'}</span></div></div>`}
        <div class="aa-hctl"><ui5-button design="Transparent" icon="${U.aaHdr ? 'slim-arrow-down' : 'slim-arrow-up'}" class="aa-hc" tooltip="${U.aaHdr ? 'Expand Header' : 'Collapse Header'}"></ui5-button></div></div>
      <div class="lp-body aa-body">${s.msg && !busy ? `<ui5-message-strip design="Negative" hide-close-button class="aa-strip">${esc(s.msg)}</ui5-message-strip>` : ''}
        <div class="lp-card aa-card"><div class="aa-ch"><ui5-icon name="${U.aaRes === false ? 'navigation-right-arrow' : 'navigation-down-arrow'}" interactive class="aa-rt"></ui5-icon><h2>Sync Details (${res.length})</h2></div>
        ${U.aaRes === false ? '' : `<table class="pm-tab aa-tab"><thead><tr><th>ID</th><th>Kind</th><th>Sync Status</th><th>Message</th></tr></thead><tbody>${res.map(r => `<tr><td>${esc(r.id)}</td><td>${esc(r.kind)}</td><td>${esc(r.status)}</td><td class="aa-wrap">${esc(r.message)}</td></tr>`).join('') || `<tr class="none"><td colspan="4">${busy ? 'Syncing…' : 'No synced resources.'}</td></tr>`}</tbody></table>`}</div>
        ${learn('<b>Sync Status</b> compares SAP AI Core with the repository; <b>Health Status</b> says whether the synced resources are valid. Each synced resource has an ID; the same ID appears as an executable in ML Operations. Choose <b>Sync</b> to sync now instead of waiting about 3 minutes.', 'docs')}</div>`;
    return { full: true, cls: 'lp-page aa-page', html, after: () => {
      $('.aa-sync').addEventListener('click', () => { ap.syncing = now(); save(); infoDlg('Sync Application', `<p style="margin:0">Application <b>${esc(ap.name)}</b> is being synced. Choose Refresh to update the details.</p>`, 'sm'); render(); });
      $('.aa-aedit').addEventListener('click', () => appDlg(ap)); $('.aa-adel').addEventListener('click', () => appDelete(ap));
      $('.aa-ref').addEventListener('click', () => { tick(); render(); });
      $('.aa-hc').addEventListener('click', () => { U.aaHdr = !U.aaHdr; render(); });
      $('.aa-rt').addEventListener('click', () => { U.aaRes = U.aaRes === false; render(); });
      $$('.aa-info').forEach(i => i.addEventListener('click', () => LP.pop(i, `<div class="ad-ipop">${i.dataset.t}</div>`)));
    } };
  }

  /* ================= Docker Registry Secrets ================= */
  LP.pages.docker = () => {
    const list = ai().dockerSecrets.filter(x => !q('docker') || x.name.includes(q('docker')));
    const tile = x => `<div class="aa-tile" data-name="${esc(x.name)}"><div class="aa-tb"><div class="aa-tt">${esc(x.name)}</div></div>
        <div class="aa-tf"><ui5-button design="Transparent" class="aa-edit" data-cb="${cb(() => dockerDlg(x))}">Edit</ui5-button><ui5-button design="Transparent" class="aa-del" data-cb="${cb(() => confirmDlg('Remove Docker Registry Secret', `Remove the secret <b>${esc(x.name)}</b>? Templates that use it can no longer pull their Docker images.`, () => { const a = ai(); a.dockerSecrets = a.dockerSecrets.filter(y => y !== x); commit('Docker registry secret removed'); }, 'Remove', true))}">Remove</ui5-button></div></div>`;
    const body = `${learn('A <b>Docker registry secret</b> holds the credentials SAP AI Core uses to pull your model’s Docker image when an execution or deployment starts. Templates refer to it by name (<span class="mono">imagePullSecrets</span>). It is shared by all resource groups of the tenant. Paste the <span class="mono">.dockerconfigjson</span> data or upload it from a .txt or .json file of up to 10 KB.', 'docs')}
      ${listHead('Docker Registry Secrets', list.length, { k: 'docker', add: 'Add' })}
      ${ai().dockerSecrets.length ? `<div class="aa-tiles">${list.map(tile).join('') || '<div class="aa-none">No secrets match your search.</div>'}</div>` : empty('You haven’t added any Docker registry secrets yet', 'Click “Add” to add a new Docker Registry Secret')}`;
    return page('docker', 'All Docker Registry Secrets', body, () => { $('.aa-add').addEventListener('click', () => dockerDlg()); });
  };
  const DOCKER_TPL = '{\n  ".dockerconfigjson": "{\\"auths\\":{\\"YOUR_DOCKER_REGISTRY_URL\\":{\\"username\\":\\"YOUR_DOCKER_USERNAME\\",\\"password\\":\\"YOUR_DOCKER_ACCESS_TOKEN\\"}}}"\n}';
  function dockerDlg(x) {
    const a = ai();
    dlg({ title: x ? 'Edit Docker Registry Secret' : 'Add Docker Registry Secret', ok: x ? 'Edit' : 'Add', v: { name: x ? x.name : '', sec: '' },
      ready: v => v.name.trim() && v.sec.trim(),
      body: (v, e) => `${fld('Name', inp('name', v, e, `accessible-name="Name" ${x ? 'readonly' : ''}`), true)}
        <div class="lpf"><div class="aa-lrow"><ui5-label show-colon required>Secret</ui5-label><span class="grow"></span><ui5-button icon="upload" class="aa-up" tooltip="Upload"></ui5-button><input type="file" class="aa-file" accept=".txt,.json" hidden></div>
        <ui5-textarea data-f="sec" rows="7" class="aa-mono" placeholder="${esc(DOCKER_TPL)}" value="${esc(v.sec)}" accessible-name="Secret" ${e.sec ? 'value-state="Negative"' : ''}>${e.sec ? `<div slot="valueStateMessage">${esc(e.sec)}</div>` : ''}</ui5-textarea></div>`,
      wire: (d, v, draw) => { const f = $('.aa-file', d); $('.aa-up', d).addEventListener('click', () => f.click());
        f.addEventListener('change', () => { const file = f.files[0]; if (!file) return; if (file.size > 10240) { toast('Files larger than 10 KB can’t be uploaded'); return; } file.text().then(t => { v.sec = t; draw(); }); }); },
      check: v => { const e = {}; if (!x) { if (!NAME_RE.test(v.name.trim())) e.name = NAME_HINT; else if (a.dockerSecrets.some(y => y.name === v.name.trim())) e.name = 'A secret with this name already exists'; }
        let j = null; try { j = JSON.parse(v.sec); } catch (err) { e.sec = 'Enter the secret in JSON format'; }
        if (j && (typeof j !== 'object' || !j['.dockerconfigjson'])) e.sec = 'The JSON needs the key .dockerconfigjson';
        else if (j) { try { const c = JSON.parse(j['.dockerconfigjson']); if (!c.auths) e.sec = '.dockerconfigjson needs an "auths" object'; } catch (err) { e.sec = '.dockerconfigjson must be a JSON string with an "auths" object'; } }
        return e; },
      save: v => { let auths = []; try { auths = Object.entries(JSON.parse(JSON.parse(v.sec)['.dockerconfigjson']).auths || {}).map(([reg, y]) => ({ reg, user: (y || {}).username || (() => { try { return atob((y || {}).auth || '').split(':')[0]; } catch (e) { return ''; } })(), pw: !!((y || {}).password || (y || {}).auth) })); } catch (e) { /* checked above */ }
        if (x) { x.modified = now(); x.auths = auths; commit('Docker registry secret updated'); } else { a.dockerSecrets.push({ name: v.name.trim(), created: now(), modified: now(), auths }); commit('Docker registry secret added'); } if (window.PR) PR.emit('docker-secret', { name: v.name.trim(), users: auths.map(z => z.user) }); } });
  }

  /* ================= Resource Groups ================= */
  const STD = ['subaccount_id', 'zone_id', 'instance_id'];
  const OW = '<ui5-message-strip design="Critical" hide-close-button class="aa-strip">A resource group with this ID exists. Creating it again overwrites its details.</ui5-message-strip>';
  const rgLabels = r => [['subaccount_id', r.subaccountId], ['zone_id', r.zoneId], ['instance_id', r.instanceId]].filter(x => x[1]).map(([k, v]) => ({ k: PFX + k, v }))
    .concat((r.labels || []).filter(l => !STD.includes(l.k.replace(PFX, ''))));
  LP.pages.rgs = ctx => {
    const id = ctx.parts[1]; if (id) { const r = ai().rgs.find(x => x.id === decodeURIComponent(id)); return r ? rgPage(r) : page('rgs', 'Resource Group Details', `<div class="lp-empty">${illus('NoEntries', 'Resource group not found', 'It may have been deleted.', `<ui5-button design="Emphasized" data-cb="${cb(() => go(L('rgs')))}">Go to Resource Groups</ui5-button>`)}</div>`); }
    const list = ai().rgs.filter(r => !q('rgs') || r.id.toLowerCase().includes(q('rgs')));
    const tile = r => { const labs = rgLabels(r); return `<div class="aa-tile rg click" tabindex="0" data-name="${esc(r.id)}" data-cb="${cb(() => go(L('rgs/' + encodeURIComponent(r.id))))}"><div class="aa-tb"><div class="aa-tt">${esc(r.id)}${r.status === 'PROVISIONING' ? ' <span class="aa-st info">Provisioning</span>' : ''}</div>
        ${STD.map(k => `<div class="aa-l">${k}:</div><div class="aa-v">${esc(r[{ subaccount_id: 'subaccountId', zone_id: 'zoneId', instance_id: 'instanceId' }[k]] || '-')}</div>`).join('')}
        <div class="aa-l">Created On:</div><div class="aa-v">${esc(day(r.created))}</div>
        <div class="aa-labs"><ui5-link class="aa-lab" data-cb="${cb((el, e) => { if (e) e.stopPropagation(); LP.pop(el, `<div class="op-tpop"><b>Labels (${labs.length})</b><table class="cs-vars"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${labs.map(l => `<tr><td>${esc(l.k)}</td><td>${esc(l.v)}</td></tr>`).join('') || '<tr><td colspan="2">No labels</td></tr>'}</tbody></table></div>`); })}">${labs.length} <ui5-icon name="tag"></ui5-icon></ui5-link></div></div>
        <div class="aa-tf"><ui5-button design="Transparent" class="aa-edit" data-cb="${cb((el, e) => { if (e) e.stopPropagation(); rgDlg(r); })}">Edit</ui5-button><ui5-button design="Transparent" class="aa-del" ${r.id === 'default' ? 'disabled tooltip="The default resource group can’t be deleted"' : ''} data-cb="${cb((el, e) => { if (e) e.stopPropagation(); rgDelete(r); })}">Delete</ui5-button></div></div>`; };
    const body = `${learn('A <b>resource group</b> isolates the executions, deployments, configurations, artifacts and object store secrets of one usage scenario. Every tenant has a <b>default</b> group that can’t be deleted; up to 50 groups per tenant. Standard labels are <span class="mono">subaccount_id</span>, <span class="mono">zone_id</span> and <span class="mono">instance_id</span>; the label <span class="mono">document-grounding</span> switched on enables Grounding Management. Scenarios, executables and Docker registry secrets are shared by all groups.', 'docs')}
      ${listHead('Resource Groups', list.length, { k: 'rgs', add: 'Create' })}
      <div class="aa-tiles">${list.map(tile).join('') || '<div class="aa-none">No resource groups match your search.</div>'}</div>`;
    return page('rgs', 'All Resource Groups', body, () => {
      $('.aa-add').addEventListener('click', () => rgDlg());
      $$('.aa-tile.click').forEach(t => t.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === t) go(L('rgs/' + encodeURIComponent(t.dataset.name))); }));
    });
  };
  function rgDlg(r) {
    const a = ai();
    const rows = r ? rgLabels(r).map(l => ({ k: l.k.replace(PFX, ''), v: l.v })) : [];
    dlg({ title: r ? 'Edit Resource Group' : 'Create Resource Group', ok: r ? 'Edit' : 'Create', size: '', v: { id: r ? r.id : '', rows },
      ready: v => v.id.trim() && v.rows.every(x => x.k.trim() && (x.k.trim() === 'document-grounding' || String(x.v).trim())),
      body: (v, e) => `${fld('Resource Group ID', inp('id', v, e, `accessible-name="Resource Group ID" ${r ? 'readonly' : ''}`), true)}
        <div class="aa-ow">${!r && a.rgs.some(x => x.id === v.id.trim()) ? OW : ''}</div>
        <div class="aa-lh2"><h3>Labels (${v.rows.length})</h3><span class="grow"></span><ui5-button design="Transparent" icon="add" class="aa-ladd" tooltip="Add Label"></ui5-button></div>
        <table class="aa-ltab"><thead><tr><th>Key</th><th>Value</th><th></th></tr></thead><tbody>${v.rows.map((x, i) => `<tr data-i="${i}"><td><div class="aa-kf"><span class="aa-pfx">${PFX}</span><ui5-input class="aa-lk" value="${esc(x.k)}" placeholder="Enter label key" show-suggestions accessible-name="Label key ${i + 1}">${STD.concat('document-grounding').map(s => `<ui5-suggestion-item text="${s}"></ui5-suggestion-item>`).join('')}</ui5-input></div></td>
          <td>${x.k.trim() === 'document-grounding' ? `<ui5-switch class="aa-lsw" text-on="ON" text-off="OFF" ${String(x.v) === 'true' ? 'checked' : ''} accessible-name="document-grounding"></ui5-switch>` : `<ui5-input class="aa-lv" value="${esc(x.v)}" placeholder="Enter label value" accessible-name="Label value ${i + 1}"></ui5-input>`}</td>
          <td><ui5-button design="Transparent" icon="decline" class="aa-ldel" tooltip="Remove Label"></ui5-button></td></tr>`).join('') || '<tr class="none"><td colspan="3">No labels. Choose + to add subaccount_id, zone_id, instance_id or document-grounding.</td></tr>'}</tbody></table>${e.rows ? `<div class="aa-err">${esc(e.rows)}</div>` : ''}`,
      wire: (d, v, draw, upd) => {
        const idIn = $('[data-f="id"]', d); if (idIn && !r) idIn.addEventListener('input', () => { $('.aa-ow', d).innerHTML = a.rgs.some(x => x.id === idIn.value.trim()) ? OW : ''; });
        $('.aa-ladd', d).addEventListener('click', () => { v.rows.push({ k: '', v: '' }); draw(); });
        $$('tr[data-i]', d).forEach(tr => { const x = v.rows[+tr.dataset.i];
          const k = $('.aa-lk', tr); k.addEventListener('input', () => { x.k = k.value; upd(); }); k.addEventListener('change', () => { const was = x.k; x.k = k.value.trim(); if (x.k === 'document-grounding' && x.v !== 'true') x.v = 'false'; if (was !== x.k || x.k === 'document-grounding') draw(); });
          const lv = $('.aa-lv', tr); if (lv) lv.addEventListener('input', () => { x.v = lv.value; upd(); });
          const sw = $('.aa-lsw', tr); if (sw) sw.addEventListener('change', () => { x.v = sw.checked ? 'true' : 'false'; });
          $('.aa-ldel', tr).addEventListener('click', () => { v.rows.splice(+tr.dataset.i, 1); draw(); }); });
      },
      check: v => { const e = {}; const id = v.id.trim();
        if (!r) { if (!RG_RE.test(id)) e.id = 'Use 3 to 253 characters: letters, numbers, periods (.) or hyphens (-); start and end with a letter or number'; else if (!a.rgs.some(x => x.id === id) && a.rgs.length >= 50) e.id = 'This tenant already has 50 resource groups. Delete one or ask for a higher quota.'; }
        const keys = v.rows.map(x => x.k.trim()); if (new Set(keys).size !== keys.length) e.rows = 'Each label key can be used only once';
        else if (keys.some(k => !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(k))) e.rows = 'Label keys use letters, numbers, underscores, periods or hyphens';
        return e; },
      save: v => { const id = v.id.trim(); let x = r || a.rgs.find(y => y.id === id); const isNew = !x;
        if (!x) { x = { id, created: now(), status: 'PROVISIONING' }; a.rgs.push(x); } else if (!r) { x.created = now(); x.status = 'PROVISIONING'; }
        const get = k => (v.rows.find(y => y.k.trim() === k) || {}).v;
        x.subaccountId = get('subaccount_id') || ''; x.zoneId = get('zone_id') || ''; x.instanceId = get('instance_id') || '';
        x.labels = v.rows.filter(y => !STD.includes(y.k.trim())).map(y => ({ k: PFX + y.k.trim(), v: String(y.v).trim() }));
        x.grounding = x.labels.some(l => l.k === PFX + 'document-grounding' && l.v === 'true');
        commit(r ? 'Resource group updated' : isNew ? 'Resource group created' : 'Resource group overwritten'); } });
  }
  function rgDelete(r) {
    if (r.id === 'default') return;
    const n = ai().osSecrets.filter(s => s.rg === r.id).length;
    confirmDlg('Delete Resource Group', `Delete the resource group <b>${esc(r.id)}</b>?${n ? ` Its ${n} object store secret${n > 1 ? 's are' : ' is'} deleted too.` : ''} Executions and deployments stay visible for reference but no longer belong to a resource group.`, () => {
      const a = ai(); a.rgs = a.rgs.filter(x => x !== r); a.osSecrets = a.osSecrets.filter(s => s.rg !== r.id); a.genericSecrets = a.genericSecrets.filter(s => s.rg !== r.id || s.scope === 'tenant');
      if (a.rg === r.id) a.rg = null; if (location.hash.startsWith(L('rgs/'))) go(L('rgs')); commit('Resource group deleted');
    }, 'Delete', true);
  }
  function rgPage(r) {
    const labs = rgLabels(r); const oss = ai().osSecrets.filter(s => s.rg === r.id);
    const html = `<div class="lp-head aa-head aa-dhead">${crumbs([CR, { label: 'All Resource Groups', href: L('rgs') }, { label: 'Resource Group Details' }])}
        <div class="lp-tl"><h1>${esc(r.id)}</h1><div class="acts"><ui5-button design="Emphasized" class="aa-redit">Edit</ui5-button><ui5-button design="Negative" class="aa-rdel" ${r.id === 'default' ? 'disabled tooltip="The default resource group can’t be deleted"' : ''}>Delete</ui5-button></div></div>
        <div class="aa-attrs"><div class="aa-a"><span class="l">Status:</span><span class="aa-st ${r.status === 'PROVISIONED' ? 'ok' : 'info'}">${esc(r.status || 'PROVISIONED')}</span></div>
          <div class="aa-a"><span class="l">Document Grounding:</span><span>${r.grounding ? 'Enabled' : 'Not Enabled'}</span></div><div class="aa-a"><span class="l">Created On:</span><span>${esc(day(r.created))}</span></div></div></div>
      <div class="lp-body aa-body">
        <div class="lp-card aa-card"><div class="aa-ch"><h2>Labels (${labs.length})</h2></div><table class="pm-tab aa-tab"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${labs.map(l => `<tr><td>${esc(l.k)}</td><td>${esc(l.v)}</td></tr>`).join('') || '<tr class="none"><td colspan="2">No labels</td></tr>'}</tbody></table></div>
        <div class="lp-card aa-card"><div class="aa-ch"><h2>Object Store Secrets (${oss.length})</h2><span class="grow"></span><ui5-button class="aa-osadd">Add</ui5-button></div>
          <table class="pm-tab aa-tab"><thead><tr><th>Name</th><th>Type</th><th>Path Prefix</th><th>Created On</th><th></th></tr></thead><tbody>${oss.map((s, i) => `<tr data-i="${i}"><td><b>${esc(s.name)}</b></td><td>${esc(OS_TYPES[s.type] ? OS_TYPES[s.type].l : s.type)}</td><td>${esc(s.path || '-')}</td><td>${esc(day(s.created))}</td>
            <td class="aa-ic"><ui5-button design="Transparent" icon="edit" class="aa-osedit" tooltip="Edit"></ui5-button><ui5-button design="Transparent" icon="delete" class="aa-osdel" tooltip="Remove"></ui5-button></td></tr>`).join('') || '<tr class="none"><td colspan="5">No object store secrets in this resource group.</td></tr>'}</tbody></table></div></div>`;
    return { full: true, cls: 'lp-page aa-page', html, after: () => {
      $('.aa-redit').addEventListener('click', () => rgDlg(r)); $('.aa-rdel').addEventListener('click', () => rgDelete(r));
      $('.aa-osadd').addEventListener('click', () => osDlg(null, r.id));
      $$('tr[data-i]').forEach(tr => { const s = oss[+tr.dataset.i]; $('.aa-osedit', tr).addEventListener('click', () => osDlg(s)); $('.aa-osdel', tr).addEventListener('click', () => osRemove(s)); });
    } };
  }

  /* ================= Object Store Secrets ================= */
  // fields: [json key, label, info, placeholder]
  const OS_TYPES = {
    S3: { l: 'Amazon S3', f: [['bucket', 'Bucket', 'Name of the S3 bucket'], ['endpoint', 'Endpoint', 'For example s3.eu-central-1.amazonaws.com'], ['region', 'Region', 'For example eu-central-1'], ['AWS_ACCESS_KEY_ID', 'AWS Access Key ID', 'Access key ID of the IAM user'], ['AWS_SECRET_ACCESS_KEY', 'AWS Secret Access Key', 'Secret access key of the IAM user']] },
    OSS: { l: 'Alibaba Cloud OSS', f: [['bucket', 'Bucket', 'Name of the OSS bucket'], ['endpoint', 'Endpoint', 'For example oss-eu-central-1.aliyuncs.com'], ['region', 'Region', 'For example eu-central-1'], ['OSS_ACCESS_KEY_ID', 'OSS Access Key ID', 'AccessKey ID of the RAM user'], ['OSS_ACCESS_KEY_SECRET', 'OSS Access Key Secret', 'AccessKey secret of the RAM user']] },
    Azure: { l: 'Azure', f: [['CONTAINER_URI', 'Container URI', 'https://<account_name>.blob.core.windows.net/<container_name>'], ['REGION', 'Region', 'Azure region of the storage account'], ['CLIENT_ID', 'Client ID', 'Application (client) ID'], ['CLIENT_SECRET', 'Client Secret', 'Client secret of the application'], ['STORAGE_ACCESS_KEY', 'Storage Access Key', 'SAS token of the storage account'], ['TENANT_ID', 'Tenant ID', 'Microsoft Entra tenant ID'], ['SUBSCRIPTION_ID', 'Subscription ID', 'Azure subscription ID']] },
    WebHDFS: { l: 'SAP HANA Cloud data lake (WebHDFS)', f: [['HDFS_NAMENODE', 'HDFS Namenode', 'Files endpoint of the data lake, https://<file-container-id>.files.hdl.<region>.hanacloud.ondemand.com'], ['TLS_CERT', 'TLS Certificate', 'Client certificate (client.crt)'], ['TLS_KEY', 'TLS Key', 'Client key (client.key)'], ['HEADERS', 'Headers', '{"x-sap-filecontainer": "<file container id>", "Content-Type": "application/octet-stream"}']] },
  };
  // values SAP AI Launchpad puts into a new secret: replace each <...> with your own value
  const OS_TPL = { bucket: '<BUCKET ID>', endpoint: '<HOST>', region: '<REGION>', AWS_ACCESS_KEY_ID: '<ACCESS KEY>', AWS_SECRET_ACCESS_KEY: '<SECRET KEY>' };
  const isTpl = x => /^<[^<>]+>$/.test(String(x || '').trim());
  const osTpl = (v, type) => OS_TYPES[type].f.forEach(([k, l]) => { if (!v.kv[k] || isTpl(v.kv[k])) v.kv[k] = OS_TPL[k] || `<${l.toUpperCase()}>`; });
  LP.pages.os = () => LP.needRg(() => {
    const a = ai(); const list = a.osSecrets.filter(s => s.rg === a.rg && (!q('os') || s.name.includes(q('os'))));
    const tile = s => `<div class="aa-tile aa-tile-os" data-name="${esc(s.name)}"><div class="aa-tb"><div class="aa-tt">${esc(s.name)}</div>
        <div class="aa-l">Type:</div><div class="aa-v">${esc(s.type)}</div></div>
        <div class="aa-tf aa-tf-in"><ui5-button design="Transparent" icon="edit" class="aa-edit" tooltip="Edit" data-cb="${cb(() => osDlg(s))}"></ui5-button><ui5-button design="Transparent" icon="delete" class="aa-del" tooltip="Remove" data-cb="${cb(() => osRemove(s))}"></ui5-button></div></div>`;
    const body = `${learn(`An <b>object store secret</b> lets SAP AI Core read training data and write models in your cloud storage (Amazon S3, Alibaba Cloud OSS, Azure, SAP HANA Cloud data lake). It belongs to one resource group (now <b>${esc(a.rg)}</b>). A secret named <b>default</b> is used when a template doesn’t name one. Enter the values as they are; don’t Base64-encode them. Needs the extended service plan.`, 'docs')}
      ${listHead('Object Store Secrets', list.length, { k: 'os', add: 'Add' })}<div class="aa-filt"><span>Filtered By:</span><span class="aa-chip">Resource Group: ${esc(a.rg)}</span></div>
      ${a.osSecrets.some(s => s.rg === a.rg) ? `<div class="aa-tiles">${list.map(tile).join('') || '<div class="aa-none">No secrets match your search.</div>'}</div>` : empty('You haven’t added any object store secrets yet', 'Click “Add” to add a new Object Store Secret')}`;
    return page('os', 'Object Store Secrets', body, () => { $('.aa-add').addEventListener('click', () => osDlg()); });
  });
  function osRemove(s) { confirmDlg('Remove Object Store Secret', `Remove the secret <b>${esc(s.name)}</b> from resource group <b>${esc(s.rg)}</b>? Models and datasets stored there are no longer available to your processes.`, () => { const a = ai(); a.osSecrets = a.osSecrets.filter(x => x !== s); commit('Object store secret removed'); }, 'Remove', true); }
  // the key/value grid with form mode and code (JSON) mode, used by object store and generic secrets
  function kvEditor(v, e, fields, fixed) {
    const fx = fixed || {};
    const seg = `<ui5-segmented-button class="aa-mode" accessible-name="Secret input mode"><ui5-segmented-button-item icon="table-view" data-m="form" tooltip="Form" ${v.mode !== 'code' ? 'selected' : ''}></ui5-segmented-button-item><ui5-segmented-button-item icon="syntax" data-m="code" tooltip="Code" ${v.mode === 'code' ? 'selected' : ''}></ui5-segmented-button-item></ui5-segmented-button>`;
    const grid = `<table class="aa-kvt"><thead><tr><th>Key</th><th>Value</th><th></th></tr></thead><tbody>${fields.map(([k, l, info, ph, opt]) => `<tr><td>${esc(l)}${opt ? '' : '<span class="aa-req">*</span>'}</td>
        <td>${fx[k] ? (Array.isArray(fx[k]) ? `<ui5-select class="aa-kvs" data-k="${k}" accessible-name="${esc(l)}">${fx[k].map(o => `<ui5-option value="${esc(o)}" ${v.kv[k] === o ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select>` : `<ui5-input readonly value="${esc(fx[k])}" accessible-name="${esc(l)}"></ui5-input>`)
          : `<ui5-input class="aa-kvi" data-k="${k}" value="${esc(v.kv[k] || '')}" placeholder="${esc(ph || '<value>')}" ${/secret|password|key$|_key|token|private|tls_/i.test(k) && !/key_type|public/i.test(k) ? 'type="Password"' : ''} accessible-name="${esc(l)}" ${e['kv_' + k] ? 'value-state="Negative"' : ''}></ui5-input>`}</td>
        <td>${info ? `<ui5-icon name="message-information" interactive class="aa-kinfo" data-t="${esc(info)}" title="Info"></ui5-icon>` : ''}</td></tr>`).join('')}</tbody></table>`;
    const code = `<ui5-textarea class="aa-code aa-mono" rows="9" value="${esc(v.json)}" accessible-name="Secret JSON" ${e.json ? 'value-state="Negative"' : ''}>${e.json ? `<div slot="valueStateMessage">${esc(e.json)}</div>` : ''}</ui5-textarea>`;
    return `<div class="lpf"><div class="aa-lrow"><ui5-label show-colon required>Secret</ui5-label><span class="grow"></span>${seg}</div>${v.mode === 'code' ? code : grid}${e.kv ? `<div class="aa-err">${esc(e.kv)}</div>` : ''}</div>`;
  }
  function kvWire(d, v, draw, upd, fields, fixed) {
    const toJson = () => JSON.stringify(Object.assign({}, ...fields.map(([k]) => ({ [k]: fixed && fixed[k] && !Array.isArray(fixed[k]) ? fixed[k] : v.kv[k] || '' }))), null, 2);
    const m = $('.aa-mode', d); if (m) m.addEventListener('selection-change', ev => { const mode = ev.detail.selectedItems[0].dataset.m;
      if (mode === 'code') { v.json = toJson(); } else { try { const j = JSON.parse(v.json || '{}'); fields.forEach(([k]) => { if (j[k] != null) v.kv[k] = String(j[k]); }); } catch (err) { /* keep the form values */ } }
      v.mode = mode; draw(); });
    $$('.aa-kvi', d).forEach(i => i.addEventListener('input', () => { v.kv[i.dataset.k] = i.value; i.valueState = 'None'; upd(); }));
    $$('.aa-kvs', d).forEach(s => s.addEventListener('change', ev => { v.kv[s.dataset.k] = ev.detail.selectedOption.value; draw(); }));
    const c = $('.aa-code', d); if (c) c.addEventListener('input', () => { v.json = c.value; upd(); });
    $$('.aa-kinfo', d).forEach(i => i.addEventListener('click', () => LP.pop(i, `<div class="ad-ipop">${esc(i.dataset.t)}</div>`)));
  }
  function kvCheck(v, fields, fixed, e) {
    if (v.mode === 'code') { let j; try { j = JSON.parse(v.json); } catch (err) { e.json = 'Enter the secret in JSON format'; return; }
      if (!j || typeof j !== 'object' || Array.isArray(j)) { e.json = 'Enter a JSON object of key-value pairs'; return; }
      const miss = fields.filter(([k, , , , opt]) => !opt && !(fixed && fixed[k] && !Array.isArray(fixed[k])) && !String(j[k] || '').trim()).map(f => f[0]);
      if (miss.length) e.json = 'Missing keys: ' + miss.join(', '); else fields.forEach(([k]) => { if (j[k] != null) v.kv[k] = String(j[k]); });
      return; }
    fields.forEach(([k, , , , opt]) => { if (!opt && !(fixed && fixed[k]) && !String(v.kv[k] || '').trim()) e['kv_' + k] = 'Required'; });
    if (Object.keys(e).some(k => k.startsWith('kv_'))) e.kv = 'Fill in all required values';
  }
  const kvReady = (v, fields, fixed) => v.mode === 'code' ? !!String(v.json || '').trim() : fields.every(([k, , , , opt]) => opt || (fixed && fixed[k]) || String(v.kv[k] || '').trim());
  function rgPick(onPick, cur) {
    const { d, close } = dialogShell('Select Resource Group', 'sm'); d.classList.add('lp-dlg');
    d.innerHTML = `<div class="dlg-content"><ul class="aa-pick">${ai().rgs.map(r => `<li tabindex="0" data-id="${esc(r.id)}" class="${r.id === cur ? 'sel' : ''}">${esc(r.id)}${r.grounding ? ' <span class="aa-mut">(document grounding)</span>' : ''}</li>`).join('')}</ul></div><div slot="footer" class="dlg-foot"><ui5-button class="no">Cancel</ui5-button></div>`;
    $$('li', d).forEach(li => { const f = () => { close(); onPick(li.dataset.id); }; li.addEventListener('click', f); li.addEventListener('keydown', ev => { if (ev.key === 'Enter') f(); }); });
    $('.no', d).addEventListener('click', close);
  }
  const rgField = (v, e, ro) => fld('Resource Group', `<ui5-input class="aa-rgi op-vh" value="${esc(v.rg)}" accessible-name="Resource Group" ${ro ? 'readonly' : ''} ${e.rg ? 'value-state="Negative"' : ''}>${e.rg ? `<div slot="valueStateMessage">${esc(e.rg)}</div>` : ''}${ro ? '' : '<ui5-icon slot="icon" name="value-help" interactive class="aa-rgvh" title="Change Value"></ui5-icon>'}</ui5-input>`, true);
  const rgWire = (d, v, draw, ro) => { if (ro) return; const i = $('.aa-rgi', d); if (i) i.addEventListener('click', () => rgPick(id => { v.rg = id; draw(); }, v.rg)); };
  function osDlg(s, fixRg) {
    const a = ai(); const T = () => OS_TYPES[v0.type] ? v0.type : 'S3';
    const v0 = s ? { rg: s.rg, name: s.name, type: s.type, path: s.path || '', kv: {}, mode: 'form', json: '' } : { rg: fixRg || a.rg || 'default', name: '', type: 'S3', path: '', kv: {}, mode: 'form', json: '' };
    if (s) ['bucket', 'endpoint', 'region'].forEach(k => { if (s[k]) v0.kv[k] = s[k]; });
    dlg({ title: s ? 'Edit Object Store Secret' : 'Add Object Store Secret', ok: s ? 'Edit' : 'Add', v: v0,
      ready: v => v.rg && v.name.trim() && kvReady(v, OS_TYPES[v.type].f),
      size: 'md', cls: 'lp-cozy aa-osdlg',
      body: (v, e) => `${s ? '' : (osTpl(v, OS_TYPES[v.type] ? v.type : 'S3'), '')}${rgField(v, e, !!s || !!fixRg)}
        ${fld('Name', inp('name', v, e, `accessible-name="Name" ${s ? 'readonly' : ''}`), true)}
        ${fld('Type', `<ui5-select data-f="type" data-redraw="1" accessible-name="Type" ${s ? 'disabled' : ''}>${Object.entries(OS_TYPES).map(([k, t]) => `<ui5-option value="${k}" ${v.type === k ? 'selected' : ''}>${esc(t.l)}</ui5-option>`).join('')}</ui5-select>`, true)}
        ${fld('Path Prefix', inp('path', v, e, 'accessible-name="Path Prefix"'))}
        ${kvEditor(v, e, OS_TYPES[T()].f)}
        ${s ? '<p class="aa-note">You can’t change the name or the resource group. Enter all values again.</p>' : ''}`,
      wire: (d, v, draw, upd) => { rgWire(d, v, draw, !!s || !!fixRg); kvWire(d, v, draw, upd, OS_TYPES[v.type].f); },
      check: v => { const e = {}; const name = v.name.trim();
        if (!s) { if (!NAME_RE.test(name)) e.name = NAME_HINT; else if (a.osSecrets.some(x => x.rg === v.rg && x.name === name)) e.name = 'A secret with this name already exists in this resource group'; }
        if (!a.rgs.some(r => r.id === v.rg)) e.rg = 'Select a resource group';
        kvCheck(v, OS_TYPES[v.type].f, null, e);
        if (!e.kv && !e.json) { if (v.mode === 'code') { try { const j = JSON.parse(v.json); const t = Object.keys(j).filter(k => isTpl(j[k])); if (t.length) e.json = 'Replace the placeholder values with your own: ' + t.join(', '); } catch (err) { /* reported above */ } }
          else { OS_TYPES[v.type].f.forEach(([k]) => { if (isTpl(v.kv[k])) e['kv_' + k] = 'Replace the placeholder'; }); if (Object.keys(e).some(k => k.startsWith('kv_'))) e.kv = 'Replace the placeholder values like <BUCKET ID> with your own values'; } }
        return e; },
      save: v => { const keep = { type: v.type, path: v.path.trim(), bucket: v.kv.bucket || '', endpoint: v.kv.endpoint || '', region: v.kv.region || v.kv.REGION || '', keys: OS_TYPES[v.type].f.map(f => f[0]), modified: now() };
        if (s) { Object.assign(s, keep); commit('Object store secret updated'); } else { a.osSecrets.push(Object.assign({ name: v.name.trim(), rg: v.rg, created: now() }, keep)); commit('Object store secret added'); } } });
  }

  /* ================= Generic Secrets ================= */
  const AUTH = { ccred: 'OAuth2ClientCredentials', pwd: 'OAuth2Password', none: 'NoAuthentication' };
  const GS_TYPES = {
    MSSharePoint: { l: 'Microsoft SharePoint', f: [['url', 'URL', 'https://graph.microsoft.com for OAuth2Password, or https://<tenant>.sharepoint.com/sites/<site-name> for OAuth2ClientCredentials'], ['authentication', 'Authentication', 'OAuth2Password needs a technical user; OAuth2ClientCredentials needs only the app registration'], ['description', 'Description', 'Your description of the secret'], ['user', 'User', 'Microsoft SharePoint technical user'], ['password', 'Password', 'Password of the technical user'], ['clientId', 'Client ID', 'Application (client) ID of the Microsoft Entra app registration'], ['clientSecret', 'Client Secret', 'Client secret of the app registration'], ['tokenServiceURL', 'Token Service URL', 'https://login.microsoftonline.com/<Microsoft Entra ID tenant>/oauth2/v2.0/token']] },
    S3: { l: 'Amazon S3', f: [['url', 'URL', 'https://s3.<region>.amazonaws.com', 'https://s3.<region>.amazonaws.com'], ['authentication', 'Authentication'], ['description', 'Description', 'Your description of the secret'], ['access_key_id', 'Access Key ID', 'Access key ID of the IAM user'], ['bucket', 'Bucket', 'Name of the S3 bucket'], ['host', 'Host', 'S3 host, for example s3.eu-central-1.amazonaws.com'], ['region', 'Region', 'For example eu-central-1'], ['secret_access_key', 'Secret Access Key', 'Secret access key of the IAM user'], ['username', 'Username', 'IAM user name']] },
    SFTP: { l: 'SFTP', f: [['url', 'URL', 'https://<hostname>:<port>, for example https://sftp.example.com:22 (https, although the connection uses SFTP)', 'https://<hostname>:<port>'], ['authentication', 'Authentication'], ['description', 'Description', 'Your description of the secret'], ['user', 'User', 'SFTP user'], ['password', 'Password', 'SFTP password'], ['public_key', 'Public Key', 'Host public key of the SFTP server, used to verify the server'], ['public_key_type', 'Public Key Type', 'ssh-ed25519 (recommended) or ssh-rsa. ssh-dss keys are no longer supported.']] },
    WorkZone: { l: 'SAP Build Work Zone', f: [['description', 'Description', 'Your description of the secret'], ['url', 'URL', 'Your SAP Build Work Zone URL'], ['authentication', 'Authentication'], ['clientId', 'Client ID', 'Client ID of the service key'], ['clientSecret', 'Client Secret', 'Client secret of the service key'], ['tokenServiceURL', 'Token Service URL', 'Token URL of the service key, ending in /oauth/token']] },
    SDM: { l: 'SAP Document Management Service', f: [['description', 'Description', 'Your description of the secret'], ['url', 'URL', 'AI Bridge service URL and repository path, https://sdm-ai-bridge.cfapps.<region>.hana.ondemand.com/rest/v1/repositories/<repoID>/metadata'], ['authentication', 'Authentication'], ['clientId', 'Client ID', 'Client ID of the service key'], ['clientSecret', 'Client Secret', 'Client secret of the service key'], ['tokenServiceURL', 'Token Service URL', 'Token URL of the service key']] },
    ServiceNow: { l: 'ServiceNow', f: [['description', 'Description', 'Your description of the secret'], ['url', 'URL', 'Your ServiceNow instance URL'], ['authentication', 'Authentication'], ['certificateType', 'Certificate Type'], ['certificateContent', 'Certificate Content', 'Content of the client certificate'], ['certificatePassword', 'Certificate Password', 'Password of the certificate']] },
    GoogleDrive: { l: 'Google Drive', f: [['description', 'Description', 'Optional description', '<value>', true], ['url', 'URL'], ['authentication', 'Authentication'], ['clientId', 'Client ID', 'client_id from the service account key JSON'], ['tokenServiceURL', 'Token Service URL'], ['private_key', 'Private Key', 'private_key from the service account key JSON'], ['client_email', 'Client Email', 'client_email from the service account key JSON'], ['auth_uri', 'Auth URI', 'auth_uri from the service account key JSON']] },
  };
  const gsFixed = (type, kv) => ({
    MSSharePoint: { authentication: [AUTH.pwd, AUTH.ccred] }, S3: { authentication: AUTH.none }, SFTP: { authentication: AUTH.none, public_key_type: ['ssh-ed25519', 'ssh-rsa'] },
    WorkZone: { authentication: AUTH.ccred }, SDM: { authentication: AUTH.ccred }, ServiceNow: { authentication: 'ClientCertificateAuthentication', certificateType: 'pfx' },
    GoogleDrive: { authentication: AUTH.ccred, url: 'https://googleapis.com/drive/v3', tokenServiceURL: 'https://oauth2.googleapis.com/token' } }[type] || {});
  const gsFields = (type, kv) => GS_TYPES[type].f.filter(([k]) => !(type === 'MSSharePoint' && (kv.authentication || AUTH.pwd) === AUTH.ccred && (k === 'user' || k === 'password')));
  const parseLabels = s => Array.isArray(s.labels) ? s.labels : String(s.labels || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf(':'); return { k: x.slice(0, i).trim(), v: x.slice(i + 1).trim() }; });
  const GF = () => U.aaG = U.aaG || { scope: 'rg' };
  LP.pages.generic = () => {
    const a = ai(); const f = GF(); if (!LP.conn()) return LP.nothing('Select an AI API connection in Workspaces first.');
    if (f.scope === 'rg' && !LP.rgObj()) f.scope = 'tenant';
    const inScope = s => f.scope === 'tenant' ? s.scope === 'tenant' : s.scope !== 'tenant' && s.rg === a.rg;
    const list = a.genericSecrets.filter(s => inScope(s) && (!q('generic') || s.name.includes(q('generic'))));
    const tile = s => { const labs = parseLabels(s); return `<div class="aa-tile" data-name="${esc(s.name)}"><div class="aa-tb"><div class="aa-tt">${esc(s.name)}</div>
        <div class="aa-l">${s.scope === 'tenant' ? 'Scope:' : 'Resource Group:'}</div><div class="aa-v">${esc(s.scope === 'tenant' ? 'Tenant' : s.rg)}</div>
        ${s.grounding ? `<div class="aa-l">Document Repository Type:</div><div class="aa-v">${esc(GS_TYPES[s.repoType] ? GS_TYPES[s.repoType].l : s.repoType || '-')}</div>` : ''}
        <div class="aa-l">Created On:</div><div class="aa-v">${esc(day(s.created))}</div>
        <div class="aa-labs"><ui5-link class="aa-lab" data-cb="${cb(el => LP.pop(el, `<div class="op-tpop"><b>Labels (${labs.length})</b><table class="cs-vars"><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>${labs.map(l => `<tr><td>${esc(l.k)}</td><td>${esc(l.v)}</td></tr>`).join('') || '<tr><td colspan="2">No labels</td></tr>'}</tbody></table></div>`))}">${labs.length} <ui5-icon name="tag"></ui5-icon></ui5-link></div></div>
        <div class="aa-tf"><ui5-button design="Transparent" icon="edit" class="aa-edit" tooltip="Edit" data-cb="${cb(() => gsDlg(s))}"></ui5-button><ui5-button design="Transparent" icon="delete" class="aa-del" tooltip="Remove" data-cb="${cb(() => confirmDlg('Remove Generic Secret', `Remove the secret <b>${esc(s.name)}</b>?${s.grounding ? ' Grounding pipelines that use it can no longer read documents.' : ''}`, () => { const aa = ai(); aa.genericSecrets = aa.genericSecrets.filter(x => x !== s); commit('Generic secret removed'); }, 'Remove', true))}"></ui5-button></div></div>`; };
    const scopeSeg = `<ui5-segmented-button class="aa-gscope" accessible-name="Secret scope"><ui5-segmented-button-item data-v="tenant" ${f.scope === 'tenant' ? 'selected' : ''}>Tenant</ui5-segmented-button-item><ui5-segmented-button-item data-v="rg" ${f.scope === 'rg' ? 'selected' : ''} ${LP.rgObj() ? '' : 'disabled'}>Resource Group</ui5-segmented-button-item></ui5-segmented-button>`;
    const body = `${learn(`A <b>generic secret</b> stores credentials that SAP AI Core needs, for example for a document grounding pipeline (switch on <b>Document Grounding</b>, pick the <b>document repository type</b> and fill in its fields) or for your own executions (enter JSON). It belongs to the <b>tenant</b> or to one <b>resource group</b> (now <b>${esc(a.rg || '-')}</b>). Document Grounding needs a resource group with the label document-grounding switched on. Enter values as they are; the launchpad encodes them.`, 'docs')}
      ${listHead('Generic Secrets', list.length, { k: 'generic', add: 'Add', extra: scopeSeg })}
      ${a.genericSecrets.some(inScope) ? `<div class="aa-tiles">${list.map(tile).join('') || '<div class="aa-none">No secrets match your search.</div>'}</div>` : empty('You haven’t added any generic secrets yet', 'Click “Add” to add a new Generic Secret')}`;
    return page('generic', 'All Generic Secrets', body, () => {
      $('.aa-add').addEventListener('click', () => gsDlg());
      $('.aa-gscope').addEventListener('selection-change', ev => { f.scope = ev.detail.selectedItems[0].dataset.v; render(); });
    });
  };
  function gsDlg(s) {
    const a = ai(); const f = GF();
    const v0 = s ? { scope: s.scope || 'rg', rg: s.rg || a.rg || 'default', name: s.name, grounding: !!s.grounding, type: s.repoType || 'MSSharePoint', kv: {}, mode: s.grounding ? 'form' : 'code', _g: !!s.grounding, json: '', rows: parseLabels(s).filter(l => !/document-grounding|documentRepositoryType/.test(l.k)).map(l => ({ k: l.k.replace(PFX, ''), v: l.v })) }
      : { scope: f.scope === 'tenant' || !a.rg ? 'tenant' : 'rg', rg: a.rg || 'default', name: '', grounding: false, type: 'MSSharePoint', kv: {}, mode: 'code', json: '', rows: [] };
    const rgG = v => { const r = a.rgs.find(x => x.id === v.rg); return v.scope === 'rg' && r && r.grounding; };
    const fx = v => gsFixed(v.type, v.kv);
    const cur = v => { const fixed = fx(v); Object.entries(fixed).forEach(([k, val]) => { if (Array.isArray(val) && !val.includes(v.kv[k])) v.kv[k] = val[0]; }); return gsFields(v.type, v.kv); };
    dlg({ title: s ? 'Edit Generic Secret' : 'Add Generic Secret', ok: s ? 'Edit' : 'Add', v: v0,
      ready: v => v.name.trim() && (v.scope === 'tenant' || v.rg) && (v.grounding ? kvReady(v, cur(v), fx(v)) : !!String(v.json || '').trim()) && v.rows.every(x => x.k.trim() && String(x.v).trim()),
      body: (v, e) => { if (v.grounding && !rgG(v)) v.grounding = false; if (!v.grounding) v.mode = 'code'; else if (!v._g) v.mode = 'form'; v._g = v.grounding;
        return `<div class="lpf aa-inl"><ui5-label show-colon>Secret Scope</ui5-label><ui5-segmented-button class="aa-dscope" accessible-name="Secret Scope" ${s ? 'disabled' : ''}><ui5-segmented-button-item data-v="tenant" ${v.scope === 'tenant' ? 'selected' : ''}>Tenant</ui5-segmented-button-item><ui5-segmented-button-item data-v="rg" ${v.scope === 'rg' ? 'selected' : ''}>Resource Group</ui5-segmented-button-item></ui5-segmented-button></div>
        ${v.scope === 'rg' ? rgField(v, e, !!s) : ''}
        ${fld('Name', inp('name', v, e, `accessible-name="Name" ${s ? 'readonly' : ''}`), true)}
        ${v.grounding ? fld('Document Repository Type', `<ui5-select data-f="type" data-redraw="1" accessible-name="Document Repository Type">${Object.entries(GS_TYPES).map(([k, t]) => `<ui5-option value="${k}" ${v.type === k ? 'selected' : ''}>${esc(t.l)}</ui5-option>`).join('')}</ui5-select>`, true) : ''}
        <div class="lpf aa-inl"><ui5-label show-colon>Document Grounding</ui5-label><ui5-switch data-f="grounding" data-redraw="1" accessible-name="Document Grounding" ${v.grounding ? 'checked' : ''} ${rgG(v) ? '' : 'disabled tooltip="Available for resource groups with document grounding enabled only"'}></ui5-switch></div>
        ${v.grounding ? kvEditor(v, e, cur(v), fx(v)) : `<div class="lpf"><ui5-label show-colon required>Secret</ui5-label><ui5-textarea class="aa-code aa-mono" rows="6" value="${esc(v.json)}" placeholder='{"key": "value"}' accessible-name="Secret" ${e.json ? 'value-state="Negative"' : ''}>${e.json ? `<div slot="valueStateMessage">${esc(e.json)}</div>` : ''}</ui5-textarea></div>`}
        <div class="aa-lh2"><h3>Labels (${v.rows.length})</h3><span class="grow"></span><ui5-button design="Transparent" icon="add" class="aa-ladd" tooltip="Add Label"></ui5-button></div>
        <table class="aa-ltab"><thead><tr><th>Key</th><th>Value</th><th></th></tr></thead><tbody>${v.rows.map((x, i) => `<tr data-i="${i}"><td><div class="aa-kf"><span class="aa-pfx">${PFX}</span><ui5-input class="aa-lk" value="${esc(x.k)}" placeholder="Enter label key" accessible-name="Label key ${i + 1}"></ui5-input></div></td><td><ui5-input class="aa-lv" value="${esc(x.v)}" placeholder="Enter label value" accessible-name="Label value ${i + 1}"></ui5-input></td><td><ui5-button design="Transparent" icon="decline" class="aa-ldel" tooltip="Remove Label"></ui5-button></td></tr>`).join('') || `<tr class="none"><td colspan="3">${v.grounding ? 'The labels document-grounding and documentRepositoryType are added for you.' : 'No labels. Labels are only needed by some services.'}</td></tr>`}</tbody></table>
        ${s ? '<p class="aa-note">You can’t change the name or the resource group. Enter the secret values again.</p>' : ''}`; },
      wire: (d, v, draw, upd) => {
        const sc = $('.aa-dscope', d); if (sc) sc.addEventListener('selection-change', ev => { v.scope = ev.detail.selectedItems[0].dataset.v; draw(); });
        rgWire(d, v, draw, !!s);
        if (v.grounding) kvWire(d, v, draw, upd, cur(v), fx(v));
        else { const c = $('.aa-code', d); if (c) c.addEventListener('input', () => { v.json = c.value; upd(); }); }
        $('.aa-ladd', d).addEventListener('click', () => { v.rows.push({ k: '', v: '' }); draw(); });
        $$('tr[data-i]', d).forEach(tr => { const x = v.rows[+tr.dataset.i]; const k = $('.aa-lk', tr), lv = $('.aa-lv', tr);
          k.addEventListener('input', () => { x.k = k.value; upd(); }); lv.addEventListener('input', () => { x.v = lv.value; upd(); });
          $('.aa-ldel', tr).addEventListener('click', () => { v.rows.splice(+tr.dataset.i, 1); draw(); }); });
      },
      check: v => { const e = {}; const name = v.name.trim();
        if (!s) { if (!NAME_RE.test(name)) e.name = NAME_HINT; else if (a.genericSecrets.some(x => x.name === name && (v.scope === 'tenant' ? x.scope === 'tenant' : x.scope !== 'tenant' && x.rg === v.rg))) e.name = 'A secret with this name already exists'; }
        if (v.scope === 'rg' && !a.rgs.some(r => r.id === v.rg)) e.rg = 'Select a resource group';
        if (v.grounding) kvCheck(v, cur(v), fx(v), e);
        else { try { const j = JSON.parse(v.json); if (!j || typeof j !== 'object' || Array.isArray(j) || !Object.keys(j).length) e.json = 'Enter a JSON object with at least one key-value pair'; } catch (err) { e.json = 'Enter the secret in JSON format'; } }
        return e; },
      save: v => {
        // a secret entered as JSON with the labels document-grounding = true and documentRepositoryType (SAP's evaluation-with-grounding tutorial) is a grounding secret too
        const lab = k => (v.rows.find(x => x.k.trim().replace(PFX, '') === k) || {}).v; const lt = String(lab('documentRepositoryType') || '').trim();
        const viaLabels = !v.grounding && String(lab('document-grounding') || '').trim() === 'true' && !!GS_TYPES[lt];
        const rows = viaLabels ? v.rows.filter(x => !/^(document-grounding|documentRepositoryType)$/.test(x.k.trim().replace(PFX, ''))) : v.rows;
        const labels = rows.map(x => `${PFX}${x.k.trim().replace(PFX, '')}: ${String(x.v).trim()}`);
        const isG = v.grounding || viaLabels; const type = v.grounding ? v.type : lt;
        if (isG) labels.unshift(`${PFX}document-grounding: true`, `${PFX}documentRepositoryType: ${type}`);
        let js = {}; if (!v.grounding) try { js = JSON.parse(v.json); } catch (e) { js = {}; }
        const keys = v.grounding ? cur(v).map(x => x[0]) : Object.keys(js);
        let bucket = String((v.grounding ? v.kv.bucket : js.bucket) || '').trim();
        // values are often base64 (SAP asks for it): keep the decoded bucket name when the raw one is no known bucket
        if (bucket && window.AIC && AIC.os && !AIC.os.known(bucket)) { try { const d = atob(bucket); if (/^[a-z0-9.-]{3,63}$/.test(d)) bucket = d; } catch (e) { /* not base64 */ } }
        const keep = { grounding: isG, repoType: isG ? type : '', labels: labels.join(', '), keys, modified: now() }; if (bucket) keep.bucket = bucket;
        if (s) { Object.assign(s, keep); commit('Generic secret updated'); }
        else { a.genericSecrets.push(Object.assign({ name: v.name.trim(), scope: v.scope, rg: v.scope === 'tenant' ? '' : v.rg, created: now() }, keep)); f.scope = v.scope; commit('Generic secret added'); } } });
  }
})();
