/* SAP Build Process Automation: business process projects, rebuilt from SAP Build Process Automation help
   (Create a Business Process Project, Manage Existing Artifacts, Release / Deploy / Undeploy a Project, Manage Project Dependencies,
   Change the Agent Version, Project Lifecycle Management and Versioning, Import a BPMN Process, Create a Notification Template)
   and the screenshots of tutorial "Create a Process" (Dec 2026).
   This file: the project frame (version picker, artifact tabs), the project overview, release, deploy and project settings.
   The process editor is in sb-pe.js, the other artifact editors in sb-art.js. */
'use strict';
(function () {
  const B = () => S.build;
  const H = SB.H;
  const ME = () => S.me.email;
  const PA = SB.pa = { ui: { tabs: {}, ver: {}, otab: 'Artifacts', hdr: true, q: '', tq: '', panel: true, zoom: 100, sel: {}, cons: false, ptab: 'General', clip: null }, editors: {}, saved: {} };
  const U = PA.ui;
  const PA_TYPES = ['Process', 'Automation', 'Joule Agent and Skill'];
  const isJ = p => p.type === 'Joule Agent and Skill';
  const day = n => Date.now() - n * 864e5;
  const ago = t => { const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? 'Today' : d === 1 ? 'A day ago' : d < 30 ? `${d} days ago` : new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };
  const fmtL = t => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const who = e => e === ME() ? 'You' : e;
  PA.ago = ago; PA.who = who;

  /* ---------- artifact kinds: icon, colour and what the overview may do with them (Manage Existing Artifacts table) ---------- */
  const CHEV = '<svg viewBox="0 0 24 24" class="pa-chev"><path d="M3.5 7.5 8 12l-4.5 4.5M9.5 7.5 14 12l-4.5 4.5M15.5 7.5 20 12l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const KIND = {
    'Process': { i: 'chev', c: 'teal', copy: false, deact: false, ph: 'e.g. My process', id: 'e.g. myProcess', d: 'e.g. A process to automate HR tasks' },
    'Automation': { i: 'action-settings', c: 'yellow', copy: true, deact: true, ph: 'e.g. My automation', id: 'e.g. myAutomation', d: 'e.g. Reads invoices from a folder' },
    'Form': { i: 'form', c: 'purple', copy: false, deact: false, ph: 'e.g. Request form', id: 'e.g. requestForm', d: 'e.g. Collects the request details' },
    'Approval Form': { i: 'approvals', c: 'purple', copy: true, deact: false, ph: 'e.g. Approval form', id: 'e.g. approvalForm', d: 'e.g. Manager approves or rejects' },
    'Decision': { i: 'decision', c: 'teal', copy: false, deact: false, ph: 'e.g. Approval threshold', id: 'e.g. approvalThreshold', d: 'e.g. Decides who approves' },
    'Data Type': { i: 'syntax', c: 'teal', copy: true, deact: true, ph: 'e.g. Sales order', id: 'e.g. salesOrder', d: 'e.g. Header data of a sales order' },
    'Notification Template': { i: 'bell', c: 'purple', copy: true, deact: true, ph: 'e.g. Task reminder', id: 'e.g. taskReminder', d: 'e.g. Reminds the recipient of an open task' },
    'File': { i: 'document', c: 'grey', copy: true, deact: true, ph: 'e.g. Price list', id: 'e.g. priceList', d: 'e.g. Excel file read by an automation' },
  };
  PA.KIND = KIND; PA.CHEV = CHEV;
  PA.kicon = (kind, cls = '') => { const k = KIND[kind] || { i: 'product', c: 'grey' }; return `<span class="pa-ki ${k.c} ${cls}">${k.i === 'chev' ? CHEV : `<ui5-icon name="${k.i}"></ui5-icon>`}</span>`; };
  const identOf = n => String(n || '').replace(/[^A-Za-z0-9 _]/g, '').trim().replace(/[ _]+(\w)/g, (m, c) => c.toUpperCase()).replace(/^\w/, c => c.toLowerCase());
  PA.identOf = identOf;

  /* ---------- data: upgrade old projects to the new model once ---------- */
  function norm(p) {
    if (p.paV === 2) { if (isJ(p) && PA.normJoule) PA.normJoule(p); return; }
    p.artifacts = p.artifacts || []; p.versions = p.versions || [];
    p.deps = p.deps || { sdk: [], other: [] }; p.envVars = p.envVars || []; p.agentAttrs = p.agentAttrs || [];
    if (p.type === 'Automation' && !p.agent) p.agent = { ver: '3.28', os: 'Windows' };
    p.versions.forEach(v => { v.envs = v.envs || (v.env ? v.env.split(', ').filter(Boolean) : []); });
    p.artifacts.forEach(a => { a.created = a.created || p.created || day(20); a.modified = a.modified || p.modified || a.created; a.by = a.by || ME(); a.active = a.active !== false; });
    p.artifacts.filter(a => a.kind === 'Process').forEach(a => PA.normProc && PA.normProc(p, a));
    p.artifacts.forEach(a => PA.normArt && PA.normArt(p, a));
    if (p.type === 'Automation' && !p.artifacts.some(a => a.kind === 'Automation')) p.artifacts.push(PA.newArt(p, 'Automation', p.name, identOf(p.name), p.desc || ''));
    p.paV = 2;
    if (isJ(p) && PA.normJoule) PA.normJoule(p);
  }
  PA.norm = norm;
  PA.newArt = (p, kind, name, ident, desc, extra = {}) => {
    const a = Object.assign({ id: uid('a'), kind, name, ident: ident || identOf(name), desc: desc || '', created: Date.now(), modified: Date.now(), by: ME(), active: true }, extra);
    if (PA.initArt) PA.initArt(p, a);
    return a;
  };
  const P = id => B().projects.find(x => x.id === id);
  PA.P = P;
  PA.touch = (p, a) => { const t = Date.now(); p.modified = t; p.modBy = ME(); if (a) { a.modified = t; a.by = ME(); } };

  /* ---------- versions: Editable plus released snapshots ---------- */
  const curVer = p => { const v = U.ver[p.id]; return v ? p.versions.find(x => x.v === v) : null; };
  PA.curVer = curVer;
  PA.arts = p => { const v = curVer(p); return v ? (v.snap || p.artifacts) : p.artifacts; };
  PA.ro = p => !!curVer(p);
  const nextVer = (p, kind) => { const last = p.versions.map(v => v.v.split('.').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).pop(); if (!last) return '1.0.0'; const [a, b, c] = last; return kind === 'major' ? `${a + 1}.0.0` : kind === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`; };
  const stateTag = v => `<span class="pa-vtag ${v.state === 'Deployed' ? 'dep' : 'rel'}">${esc(v.state)}</span>`;
  const syncStatus = p => { const dep = p.versions.filter(v => v.state === 'Deployed'); p.status = dep.length ? 'Deployed' : p.versions.length ? 'Released' : 'Editable'; p.version = (dep.at(-1) || p.versions.at(-1) || {}).v; p.versions.forEach(v => { v.env = (v.envs || []).join(', '); }); };

  /* ---------- issues shown in the Design Console; release is blocked while there are any ---------- */
  PA.issues = (p, a) => (PA.check[a.kind] ? PA.check[a.kind](p, a) : []);
  PA.check = {};
  const allIssues = p => PA.arts(p).filter(a => a.active !== false).flatMap(a => PA.issues(p, a).map(i => Object.assign({ art: a }, i)));
  const errOnly = l => l.filter(i => i.lvl !== 'warn');

  /* ---------- the frame: centred project title, version picker, artifact tabs, Release / Deploy, settings ---------- */
  function frame(p, aid, body, opt = {}) {
    const v = curVer(p); const ro = !!v;
    const tabs = (U.tabs[p.id] = (U.tabs[p.id] || []).filter(id => PA.arts(p).some(a => a.id === id)));
    const T = isJ(p) && SB.joule && SB.joule.tests[p.id];
    const top = `<div class="pa-top"><span class="pa-pname" title="${esc(p.name)}">${esc(p.name)}</span>${T ? '<span class="pa-vtag test">Testing...</span>' : v ? `<span class="pa-vnum">${esc(v.v)}</span>${stateTag(v)}` : '<span class="pa-vtag">Editable</span>'}
      <ui5-button id="paVer" design="Transparent" icon="slim-arrow-down" tooltip="Switch version" data-cb="${cb(el => verMenu(p, el))}"></ui5-button></div>`;
    const tabH = `<div class="pa-tabs">${isJ(p) ? `<ui5-button id="paJoule" icon="ai" tooltip="Joule" ${ro || T ? 'disabled' : ''} data-cb="${cb(() => SB.joule.vibe(p))}"></ui5-button>` : ''}<ui5-button id="paFind" icon="sys-find" tooltip="Search Artifacts" data-cb="${cb(el => findArt(p, el))}"></ui5-button>
      <div class="pa-tab ${aid ? '' : 'on'}" data-cb="${cb(() => go(H('project/' + p.id)))}"><ui5-icon name="folder-blank"></ui5-icon>Overview</div>
      ${tabs.map(id => { const a = PA.arts(p).find(x => x.id === id); return `<div class="pa-tab art ${id === aid ? 'on' : ''}" data-cb="${cb((el, e) => { if (e.target.closest('.pa-x')) return; go(H(`project/${p.id}/${id}`)); })}">${PA.kicon(a.kind, 'sm')}<span class="pa-tl">${a._dirty ? '*' : ''}${esc(a.name)}</span><ui5-icon class="pa-x" name="decline" interactive data-cb="${cb(() => closeTab(p, a, id === aid))}"></ui5-icon></div>`; }).join('')}
      ${T ? `<div class="pa-tab art ${aid === 'test' ? 'on' : ''}" id="paTestTab" data-cb="${cb((el, e) => { if (e.target.closest('.pa-x')) return; go(H(`project/${p.id}/test`)); })}"><ui5-icon name="media-play"></ui5-icon><span class="pa-tl">${esc(p.name)} Test</span><ui5-icon class="pa-x" name="decline" interactive data-cb="${cb(() => SB.joule.stopTest(p))}"></ui5-icon></div>` : ''}
      <span class="grow"></span>${isJ(p) && !ro ? (T ? `<ui5-button id="paStopTest" icon="stop" class="pa-stop" data-cb="${cb(() => SB.joule.stopTest(p))}">Stop Testing</ui5-button>` : `<ui5-button id="paTest" icon="media-play" data-cb="${cb(() => SB.joule.startTest(p))}">Test</ui5-button>`) : ''}${ro ? `<ui5-button id="paDeploy" design="Default" icon="journey-arrive" data-cb="${cb(() => deployDlg(p, v))}">Deploy</ui5-button>` : `<ui5-button id="paRelease" icon="upload" data-cb="${cb(() => releaseDlg(p))}">Release</ui5-button>`}
      <ui5-button id="paSettings" icon="settings" tooltip="Manage the project properties" data-cb="${cb(() => settingsDlg(p))}"></ui5-button></div>`;
    const iss = allIssues(p); const nW = iss.filter(i => i.lvl === 'warn').length; const cf = U.cf || 'All'; const shown = iss.filter(i => cf === 'All' || (cf === 'Errors') === (i.lvl !== 'warn'));
    const cons = `<div class="pa-cons ${U.cons ? 'open' : ''}"><div class="pa-consh"><span class="pa-ctab on" data-cb="${cb(() => { U.cons = !U.cons; render(); })}">Design Console (${iss.length})</span>${opt.testConsole ? `<span class="pa-ctab" data-cb="${cb(() => { U.cons = true; U.ctab = 'test'; render(); })}">Test Console (${opt.testConsole.length})</span>` : ''}<span class="grow"></span>
      <ui5-button design="Transparent" icon="${U.cons ? 'collapse-group' : 'expand-group'}" tooltip="${U.cons ? 'Collapse' : 'Expand'}" data-cb="${cb(() => { U.cons = !U.cons; render(); })}"></ui5-button></div>
      ${U.cons ? `<div class="pa-consb">${U.ctab === 'test' && opt.testConsole ? opt.testConsole.map(l => `<div class="pa-cl ${l.err ? 'err' : ''}"><ui5-icon name="${l.err ? 'error' : 'message-success'}"></ui5-icon><span class="mono small">${esc(l.at)}</span> ${esc(l.t)}</div>`).join('') || '<div class="pa-cl muted">Run a test to see its log here.</div>'
        : iss.length ? `<div class="pa-cfil">${[['All', iss.length], ['Errors', iss.length - nW], ['Warnings', nW], ['Info', 0]].map(([k, n]) => `<span class="pa-cf ${cf === k ? 'on' : ''}" data-cb="${cb(() => { U.cf = k; render(); })}">${k === 'Errors' ? '<ui5-icon name="error"></ui5-icon>' : k === 'Warnings' ? '<ui5-icon name="alert"></ui5-icon>' : k === 'Info' ? '<ui5-icon name="information"></ui5-icon>' : ''}${k} (${n})</span>`).join('')}</div>` + shown.map(i => `<div class="pa-cl ${i.lvl === 'warn' ? 'warn' : 'err'}" data-cb="${cb(() => { U.sel[i.art.id] = i.step || null; U.panel = true; go(H(`project/${p.id}/${i.art.id}`)); })}"><ui5-icon name="${i.lvl === 'warn' ? 'alert' : 'error'}"></ui5-icon><b>${esc(i.art.name)}</b><span>${esc(i.where ? i.where + ': ' : '')}${esc(i.msg)}</span></div>`).join('') : '<div class="pa-cl muted">There are no errors or warnings.</div>'}</div>` : ''}</div>`;
    return { full: true, cls: 'pa-page', html: top + tabH + `<div class="pa-body ${opt.cls || ''}">${body}</div>` + cons, after: () => {
      const on = $('.pa-tabs .pa-tab.on'); const bar = on && on.parentElement; if (bar && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - 60; // on a phone the strip scrolls to the open tab
      if (opt.after) opt.after(); } };
  }
  PA.frame = frame;
  function verMenu(p, el) {
    showMenu(el, [{ label: 'Editable', icon: U.ver[p.id] ? '' : 'accept', fn: () => { delete U.ver[p.id]; go(H('project/' + p.id)); } },
      ...p.versions.slice().reverse().map(v => ({ label: `${v.v}  ${v.state}${v.patch ? ' (patch branch)' : ''}`, icon: U.ver[p.id] === v.v ? 'accept' : '', fn: () => { U.ver[p.id] = v.v; go(H('project/' + p.id)); } }))]);
  }
  function closeTab(p, a, wasOn) {
    const doIt = () => { U.tabs[p.id] = U.tabs[p.id].filter(x => x !== a.id); if (a._dirty && PA.saved[a.id]) { Object.keys(a).forEach(k => delete a[k]); Object.assign(a, JSON.parse(PA.saved[a.id])); } delete a._dirty; delete PA.saved[a.id]; save(); if (wasOn) go(H('project/' + p.id)); else render(); };
    if (a._dirty) confirmDlg('Unsaved Changes', `<b>${esc(a.name)}</b> has unsaved changes. If you close it, your changes are lost.`, doIt, 'Discard Changes', true); else doIt();
  }
  function findArt(p, el) {
    const list = PA.arts(p);
    showMenu(el, list.length ? list.map(a => ({ label: `${a.name} (${a.kind})`, icon: (KIND[a.kind] || {}).i === 'chev' ? 'process' : (KIND[a.kind] || {}).i, fn: () => PA.openArt(p, a) })) : [{ label: 'No artifacts yet', disabled: true }]);
  }
  PA.openArt = (p, a) => { U.tabs[p.id] = U.tabs[p.id] || []; if (!U.tabs[p.id].includes(a.id)) U.tabs[p.id].push(a.id); go(H(`project/${p.id}/${a.id}`)); };

  /* ---------- the overview ---------- */
  const OTABS = ['Artifacts', 'Triggers', 'Dependencies', 'Members', 'Environment Variables', 'Agent Version', 'Attributes'];
  const OTABS_J = ['Artifacts', 'Triggers', 'Dependencies', 'Environment Variables'];
  function triggersOf(p) { return [...PA.arts(p).filter(a => a.kind === 'Process').flatMap(a => (a.triggers || []).map(t => ({ t, a }))), ...PA.arts(p).filter(a => a.kind === 'Joule Skill').map(a => ({ t: { id: 'scn-' + a.id, kind: 'Scenario', name: a.name, ident: a.ident }, a }))]; }
  function overview(p) {
    const v = curVer(p); const ro = !!v; const arts = PA.arts(p);
    const tabCount = { Artifacts: arts.length, Triggers: triggersOf(p).length, Dependencies: p.deps.sdk.length + p.deps.other.length, Attributes: p.agentAttrs.length };
    const tabLabel = t => t === 'Agent Version' ? `Agent Version: ${esc((p.agent || {}).ver || '-')}` : tabCount[t] !== undefined ? `${t} (${tabCount[t]})` : t;
    const size = JSON.stringify(arts).length; const kb = n => n > 1024 ? (n / 1024).toFixed(2) + ' KB' : n + ' B';
    const envs = v ? (v.envs || []) : [];
    const head = `<div class="pa-ovh"><div class="pa-ovt"><div><div class="pa-ovtitle"><h1>${esc(p.name)}</h1>${v ? `<b class="pa-vbig">${esc(v.v)}</b>${stateTag(v)}${v.state === 'Deployed' ? '<span class="pa-vtag act">Active</span>' : ''}` : ''}</div><div class="pa-ovdesc">${esc(p.desc || '')}</div></div><span class="grow"></span>
      ${envs.length ? `<span class="pa-depin">Deployed in <ui5-link id="paEnvs" data-cb="${cb(el => showMenu(el, envs.map(n => { const e = B().envs.find(x => x.name === n) || {}; return { label: n, icon: 'switch-views', fn: () => go(SB.H(`control/environments/${e.id || ''}`)) }; })))}">Environments <ui5-icon name="slim-arrow-down"></ui5-icon></ui5-link></span>` : ''}
      <ui5-button design="Transparent" icon="history" tooltip="Version history" data-cb="${cb(() => historyDlg(p))}"></ui5-button><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => { render(); toast('Project refreshed'); })}"></ui5-button></div>
      ${U.hdr ? `<div class="pa-facts">${PA.kicon(isJ(p) ? 'Joule Skill' : 'Process', 'xl')}
        <div><h4>Update</h4><div><ui5-label show-colon>Last Updated On</ui5-label> ${fmtL(p.modified || p.created)}</div><div><ui5-label show-colon>By</ui5-label> ${esc(who(p.modBy || p.createdBy || ME()))}</div></div>
        <div><h4>Creation</h4><div><ui5-label show-colon>Created On</ui5-label> ${fmtL(p.created || Date.now())}</div><div><ui5-label show-colon>By</ui5-label> ${esc(who(p.createdBy || ME()))}</div></div>
        <div><h4>Bundle Size</h4><div><ui5-label show-colon>Project Size</ui5-label> ${kb(size)}</div><div><ui5-label show-colon>Estimated Package Size</ui5-label> ${kb(Math.round(size * 0.83))}</div></div>
        ${p.agent ? `<div><h4>&nbsp;</h4><div><ui5-label>Agent version</ui5-label></div><div>${esc(p.agent.ver)}</div></div>` : ''}
        <div><h4>&nbsp;</h4><div><ui5-label>Collaborators</ui5-label></div><div class="pa-avs">${(p.members || [{ email: ME() }]).map(m => `<ui5-avatar size="XS" initials="${esc(m.email.slice(0, 2).toUpperCase())}" color-scheme="Accent${m.email === ME() ? 6 : 2}" tooltip="${esc(m.email)}"></ui5-avatar>`).join('')}</div></div></div>` : ''}
      <div class="pa-hdrtog"><ui5-button icon="${U.hdr ? 'slim-arrow-up' : 'slim-arrow-down'}" tooltip="${U.hdr ? 'Collapse Header' : 'Expand Header'}" data-cb="${cb(() => { U.hdr = !U.hdr; render(); })}"></ui5-button></div>
      <div class="pa-otabs">${(isJ(p) ? OTABS_J : OTABS).filter(t => t !== 'Agent Version' || p.agent || arts.some(a => a.kind === 'Automation')).map(t => `<span class="pa-otab ${U.otab === t ? 'on' : ''}" data-cb="${cb(() => { U.otab = t; render(); })}">${tabLabel(t)}</span>`).join('')}</div></div>`;
    const body = { Artifacts: artTab, Triggers: trigTab, Dependencies: depTab, Members: memTab, 'Environment Variables': varTab, 'Agent Version': agentTab, Attributes: attrTab }[U.otab] || artTab;
    return frame(p, null, `<div class="pa-ov">${head}<div class="pa-ovc">${learn(ro ? `You are looking at the released version <b>${esc(v.v)}</b>. Released versions are read-only: <b>Deploy</b> it to an environment, or switch back to <b>Editable</b> with the arrow next to the project name to keep working.` : isJ(p) ? 'A <b>Joule Agent and Skill</b> project holds <b>Joule skills</b> (fixed flows that Joule starts when a request matches the skill description) and <b>Joule agents</b> (expertise, instructions, models and tools; the agent plans its own steps). <b>Test</b> deploys the saved project to a test environment and opens a Joule chat with a timeline of every step. <b>Release</b> freezes a version; open it with the arrow next to the project name and <b>Deploy</b> it to a shared or standalone environment so that Joule users can use it.' : 'The project <b>Overview</b> lists the artifacts of a business process project: processes, forms, decisions, data types, automations and more. <b>Create</b> adds one, a click opens it in its own tab. When the Design Console shows no errors, <b>Release</b> freezes a version; open that version with the arrow next to the project name and <b>Deploy</b> it.', 'docs')}${body(p, ro)}</div></div>`);
  }

  function artTab(p, ro) {
    const q = U.q.toLowerCase(); const arts = PA.arts(p).filter(a => !q || (a.name + ' ' + a.desc + ' ' + a.kind).toLowerCase().includes(q));
    const isAuto = p.type === 'Automation';
    const create = isJ(p) ? ['Joule Skill', 'Joule Agent', 'Data Type'] : isAuto ? ['Automation', 'Data Type', 'File'] : ['Process', 'Automation', 'Form', 'Approval Form', 'Decision', 'Data Type', 'Notification Template', 'File'].concat(isJ(p) ? [] : PA.CREATE_EXTRA || []);
    const tools = ro ? '' : `<ui5-button design="Transparent" icon="paste" tooltip="Paste" ${U.clip ? '' : 'disabled'} data-cb="${cb(() => paste(p))}"></ui5-button>
      ${isAuto ? '' : `<ui5-button design="Transparent" icon="ai" id="paGen" data-cb="${cb(() => isJ(p) ? SB.joule.vibe(p) : generateDlg(p))}">Generate</ui5-button>`}
      <ui5-button id="paCreate" design="Emphasized" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, create.map(k => ({ label: k, icon: KIND[k].i === 'chev' ? 'process' : KIND[k].i, fn: () => createDlg(p, k) }))))}">Create</ui5-button>
      <ui5-button id="paImport" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [...(isAuto || isJ(p) ? [] : [{ label: 'Process (BPMN File)', icon: 'process', fn: () => importDlg(p, 'bpmn') }, { label: 'SAPUI5 Form', icon: 'form', fn: () => importDlg(p, 'ui5') }]), { label: 'Data Type from Excel', icon: 'excel-attachment', fn: () => importDlg(p, 'xlsx') }, ...(isJ(p) ? [] : [{ label: 'File', icon: 'document', fn: () => importDlg(p, 'file') }])]))}">Import</ui5-button>`;
    const rows = arts.map(a => `<div class="pa-arow ${a.active === false ? 'off' : ''}" data-cb="${cb((el, e) => { if (e.target.closest('.pa-more')) return; PA.openArt(p, a); })}">
      <span class="pa-an">${PA.kicon(a.kind, 'md')}<ui5-link>${esc(a.name)}</ui5-link></span><span>${esc(a.desc || '')}</span><span>${esc(a.kind)}${a.active === false ? ' <span class="pa-vtag">Deactivated</span>' : ''}</span><span>${ago(a.modified)}</span><span>${esc(who(a.by))}</span><span>${fmtL(a.created)}</span>
      <span>${ro ? '' : `<ui5-button class="pa-more" design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => artMenu(p, a, el))}"></ui5-button>`}</span></div>`).join('');
    return `<div class="pa-card"><div class="pa-ch"><h3>All Artifacts</h3><ui5-input id="paQ" class="pa-search" placeholder="Search..." value="${esc(U.q)}" show-clear-icon data-inp="${cb(el => { U.q = el.value; clearTimeout(PA._qt); PA._qt = setTimeout(() => { render(); const i = $('#paQ'); if (i) { i.focus(); } }, 250); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><span class="grow"></span>${tools}</div>
      <div class="pa-agrid pa-ahead"><span>Name</span><span>Description</span><span>Type</span><span>Last Edited</span><span>Last Edited By</span><span>Created On</span><span></span></div>
      ${rows || `<div class="pa-empty">${illus('NoEntries', 'There are no entries yet', "When there are, you'll see them here.", '', 'Scene')}</div>`}</div>`;
  }
  function artMenu(p, a, el) {
    const k = KIND[a.kind] || {};
    showMenu(el, [{ label: 'Copy', disabled: !k.copy, fn: () => { U.clip = { a: JSON.parse(JSON.stringify(a)) }; toast(`${a.name} copied. Use Paste to add it to a project.`); render(); } },
      { label: 'Duplicate', disabled: !k.copy, fn: () => form({ title: 'Duplicate Artifact', size: 'sm', submit: 'Duplicate', values: { name: dup(p, a).name, desc: a.desc || '' }, fields: [{ name: 'name', label: 'Name', req: true, validate: x => p.artifacts.some(y => y.name.toLowerCase() === x.trim().toLowerCase()) ? 'An artifact with this name already exists' : '' }, { name: 'desc', label: 'Description', type: 'textarea' }], onSubmit: v => { const c = dup(p, a); c.name = v.name.trim(); c.ident = identOf(c.name); c.desc = v.desc; p.artifacts.push(c); PA.touch(p); save(); toast(`${c.name} created`); PA.openArt(p, c); } }) },
      { label: a.active === false ? 'Activate' : 'Deactivate', disabled: !k.deact, fn: () => { a.active = a.active === false; PA.touch(p, a); commit(a.active ? `${a.name} activated` : `${a.name} deactivated. It is not part of the next release.`); } },
      { label: 'Rename', fn: () => form({ title: 'Rename Artifact', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, value: a.name, validate: x => p.artifacts.some(o => o !== a && o.kind === a.kind && o.name === x.trim()) ? `A ${a.kind.toLowerCase()} with this name exists` : '' }], submit: 'Rename', onSubmit: x => { a.name = x.name.trim(); PA.touch(p, a); commit('Artifact renamed'); } }) },
      { label: 'Delete', fn: () => { const used = usedBy(p, a); confirmDlg('Delete Artifact', used.length ? `<b>${esc(a.name)}</b> is used in ${used.map(u => `<b>${esc(u)}</b>`).join(', ')}. Deleting it breaks those steps. Delete anyway?` : `Delete <b>${esc(a.name)}</b>? This can't be undone.`, () => { p.artifacts = p.artifacts.filter(x => x !== a); U.tabs[p.id] = (U.tabs[p.id] || []).filter(x => x !== a.id); PA.touch(p); commit(`${a.name} deleted`); }, 'Delete', true); } }]);
  }
  function usedBy(p, a) { const l = []; p.artifacts.filter(x => x.kind === 'Process').forEach(pr => { let hit = (pr.triggers || []).some(t => t.ref === a.id); PA.walk && PA.walk(pr.steps, s => { if (s.ref === a.id || (s.cfg && (s.cfg.tpl === a.id || s.cfg.proc === a.id))) hit = true; }); if (hit) l.push(pr.name); }); return l; }
  function dup(p, a) { const c = JSON.parse(JSON.stringify(a)); c.id = uid('a'); let n = a.name + '_copy'; let i = 2; while (p.artifacts.some(x => x.name === n)) n = `${a.name}_copy${i++}`; c.name = n; c.ident = identOf(n); c.created = c.modified = Date.now(); c.by = ME(); return c; }
  function paste(p) { if (!U.clip) return; const c = dup(p, U.clip.a); p.artifacts.push(c); PA.touch(p); commit(`${c.name} pasted`); }

  function trigTab(p, ro) {
    const v = curVer(p); const dep = v && v.state === 'Deployed';
    const l = triggersOf(p).filter(x => !U.tq || x.t.name.toLowerCase().includes(U.tq.toLowerCase()));
    const ICON = { Form: 'form', API: 'internet-browser', Event: 'bell', Scheduled: 'fob-watch', Scenario: 'da' };
    return `<div class="pa-card"><div class="pa-ch"><h3>Triggers</h3><ui5-input class="pa-search" placeholder="Search..." value="${esc(U.tq)}" show-clear-icon data-chg="${cb(el => { U.tq = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
      <div class="pa-tgrid pa-ahead"><span>Name</span><span>Type</span><span>Executing</span><span></span></div>
      ${l.map(({ t, a }) => `<div class="pa-tgrid pa-trow ${t.active === false ? 'off' : ''}"><span class="pa-an"><span class="pa-ki green md"><ui5-icon name="${ICON[t.kind] || 'action'}"></ui5-icon></span><ui5-link data-cb="${cb(() => { U.sel[a.id] = 'trigger:' + t.id; PA.openArt(p, a); })}">${esc(t.name)}</ui5-link></span><span>${esc(t.kind === 'Event' ? 'Event Trigger' : t.kind === 'Scenario' ? 'When a scenario is called' : t.kind + ' Trigger')}</span><span class="pa-an">${PA.kicon(a.kind, 'md')}${esc(a.name)}</span>
        <span>${dep && t.kind === 'Form' ? `<ui5-button design="Transparent" icon="action" class="pa-openform" data-cb="${cb(() => PA.runForm(p, v, a, t))}">Open Form</ui5-button>` : ''}${dep && t.kind === 'API' ? `<ui5-button design="Transparent" icon="copy" data-cb="${cb(() => apiInfo(p, a, t))}">API Details</ui5-button>` : ''}
        ${ro || t.kind === 'Scenario' ? '' : `<ui5-button class="pa-more" design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => showMenu(el, [{ label: 'Edit', fn: () => form({ title: 'Edit Trigger', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, value: t.name, validate: x => x.length > 64 ? 'The trigger name cannot be longer than 64 characters' : '' }, { name: 'desc', label: 'Description', type: 'textarea', value: t.desc || '' }], submit: 'Save', onSubmit: x => { t.name = x.name; t.desc = x.desc; PA.touch(p, a); commit('Trigger updated'); } }) },
          { label: t.active === false ? 'Activate' : 'Deactivate', fn: () => { t.active = t.active === false; PA.touch(p, a); commit(t.active ? 'Trigger activated. It is deployed with the next deployment.' : 'Trigger deactivated. It is not deployed.'); } },
          { label: 'Delete', fn: () => confirmDlg('Delete Trigger', `Delete the trigger <b>${esc(t.name)}</b>?`, () => { a.triggers = a.triggers.filter(x => x !== t); PA.touch(p, a); commit('Trigger deleted'); }, 'Delete', true) }]))}"></ui5-button>`}</span></div>`).join('') || `<div class="pa-empty">${illus('NoEntries', 'There are no triggers yet', 'Add a trigger in the process editor: Add a Trigger on the trigger tile.', '', 'Spot')}</div>`}
      ${dep || isJ(p) ? '' : '<div class="pa-note">Form triggers can be opened and API triggers called once a version is deployed. Scheduled and event triggers are activated per environment in Control Tower &gt; Environments &gt; Triggers.</div>'}</div>`;
  }
  function apiInfo(p, a, t) {
    const env = (curVer(p).envs || [])[0] || 'Public';
    const body = { definitionId: `eu10.build-dev.${p.name.toLowerCase()}.${(a.ident || '').toLowerCase()}`, context: Object.fromEntries(((a.vars || {}).inputs || []).map(i => [i.ident || i.name, i.type === 'Number' ? 0 : i.type === 'Boolean' ? false : ''])) };
    infoDlg(`API Trigger: ${t.name}`, `<p>Start this process with an HTTP POST call. Get an OAuth token with the client credentials of the SAP Build Process Automation service key first.</p>
      <ui5-label>Endpoint</ui5-label><pre class="mono">POST https://spa-api-gateway-bpi-eu-prod.cfapps.eu10.hana.ondemand.com/workflow/rest/v1/workflow-instances</pre>
      <ui5-label>Payload</ui5-label><pre class="mono">${esc(JSON.stringify(body, null, 2))}</pre><p class="small">Environment: ${esc(env)}. In this dummy, use <b>Open Form</b> or Monitoring to start instances.</p>`, 'wide');
  }

  function depTab(p, ro) {
    const rows = [...p.deps.sdk.map(d => ({ ...d, type: 'SDK' })), ...p.deps.other];
    return `<div class="pa-card"><div class="pa-ch"><h3>All Dependencies</h3><span class="grow"></span>${ro ? '' : `<ui5-button design="Transparent" icon="settings" tooltip="Manage dependencies" data-cb="${cb(() => settingsDlg(p, 'Dependencies'))}"></ui5-button>`}</div>
      <div class="pa-dgrid pa-ahead"><span>Name</span><span>Version</span><span>Type</span><span>Description</span></div>
      ${rows.map(d => `<div class="pa-dgrid pa-trow"><span><b>${esc(d.name)}</b>${d.alias ? `<div class="small muted">${esc(d.alias)}</div>` : ''}</span><span>${esc(d.version || '-')}</span><span>${esc(d.type)}</span><span>${esc(d.desc || '')}</span></div>`).join('') || `<div class="pa-empty">${illus('NoEntries', 'No dependencies', 'A dependency is added when you use an action, a subprocess of another project or an SDK. You can also add one in the project settings.', '', 'Spot')}</div>`}</div>`;
  }
  function memTab(p) {
    return `<div class="pa-card"><div class="pa-ch"><h3>Members (${(p.members || []).length})</h3><span class="grow"></span><ui5-link data-cb="${cb(() => { SB.ui.open = p.id; SB.ui.otab = 'Members'; go(H('lobby')); })}">Manage members in the lobby</ui5-link></div>
      <div class="pa-dgrid pa-ahead"><span>Member</span><span>Authorization</span><span></span><span></span></div>
      ${(p.members || []).map(m => `<div class="pa-dgrid pa-trow"><span class="pa-an"><ui5-avatar size="XS" initials="${esc(m.email.slice(0, 2).toUpperCase())}"></ui5-avatar>${esc(who(m.email))}</span><span>${esc(m.auth)}</span><span></span><span></span></div>`).join('')}
      <div class="pa-note">Administrators can release, deploy, undeploy and manage members; Developers can edit, release and deploy; Viewers can only look. Members are changed in the lobby (project details, Members tab).</div></div>`;
  }
  function varTab(p, ro) {
    return `<div class="pa-card"><div class="pa-ch"><h3>Environment Variables (${p.envVars.length})</h3><span class="grow"></span>${ro ? '' : `<ui5-button id="paVarAdd" data-cb="${cb(() => varDlg(p))}">Create</ui5-button>`}</div>
      <div class="pa-dgrid pa-ahead"><span>Identifier</span><span>Type</span><span>Description</span><span></span></div>
      ${p.envVars.map(x => `<div class="pa-dgrid pa-trow"><span><b>${esc(x.ident)}</b></span><span>${esc(x.type)}</span><span>${esc(x.desc || '')}</span><span>${ro ? '' : `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => confirmDlg('Delete Variable', `Delete <b>${esc(x.ident)}</b>? Steps that use it lose their destination.`, () => { p.envVars = p.envVars.filter(y => y !== x); PA.touch(p); commit('Variable deleted'); }, 'Delete', true))}"></ui5-button>`}</span></div>`).join('') || `<div class="pa-empty">${illus('NoEntries', 'No environment variables', 'A destination variable is created when an action step needs a destination. Its value (the real destination) is set when you deploy.', '', 'Spot')}</div>`}</div>`;
  }
  function varDlg(p, done) {
    form({ title: 'Create Environment Variable', size: 'sm', fields: [{ name: 'ident', label: 'Identifier', req: true, validate: x => !/^[A-Za-z_][\w]*$/.test(x) ? 'Use letters, digits and underscores; start with a letter' : p.envVars.some(y => y.ident === x) ? 'This identifier exists' : '' }, { name: 'type', label: 'Type', type: 'select', placeholder: false, options: ['Destination'] }, { name: 'desc', label: 'Description', type: 'textarea' }], submit: 'Create',
      onSubmit: x => { const v = { ident: x.ident, type: x.type, desc: x.desc }; p.envVars.push(v); PA.touch(p); save(); if (done) done(v); else commit('Variable created'); } });
  }
  PA.varDlg = varDlg;
  function agentTab(p, ro) {
    p.agent = p.agent || { ver: '3.28', os: 'Windows' };
    return `<div class="pa-card pa-pad"><h3>Agent Version</h3><p>Automations in this project can only be run by a Desktop Agent with this version or a higher one.</p>
      <div class="pa-form2"><ui5-label for="paAv">Minimal agent version</ui5-label><ui5-select id="paAv" ${ro ? 'disabled' : ''} data-chg="${cb(el => { p.agent.ver = el.selectedOption.value; PA.touch(p); commit('Agent version changed'); })}">${['3.24', '3.25', '3.26', '3.27', '3.28'].map(x => `<ui5-option value="${x}" ${p.agent.ver === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select>
      <ui5-label>Platform</ui5-label><div>${['Windows', 'macOS'].map(o => `<ui5-radio-button name="paOs" text="${o}" ${p.agent.os === o ? 'checked' : ''} ${ro ? 'disabled' : ''} data-chg="${cb(() => { p.agent.os = o; PA.touch(p); commit(); })}"></ui5-radio-button>`).join('')}</div></div></div>`;
  }
  function attrTab(p, ro) {
    return `<div class="pa-card"><div class="pa-ch"><h3>Agent Attributes (${p.agentAttrs.length})</h3><span class="grow"></span>${ro ? '' : `<ui5-button data-cb="${cb(() => form({ title: 'Add Agent Attribute', size: 'sm', fields: [{ name: 'name', label: 'Attribute', type: 'select', req: true, options: ((B().agentAttrs || []).map(x => x.name || x)).concat(['Department', 'Region', 'OS']).filter((x, i, l) => l.indexOf(x) === i) }, { name: 'value', label: 'Value', req: true }], submit: 'Add', onSubmit: x => { p.agentAttrs.push({ name: x.name, value: x.value }); PA.touch(p); commit('Attribute added'); } }))}">Add</ui5-button>`}</div>
      <div class="pa-dgrid pa-ahead"><span>Attribute</span><span>Value</span><span></span><span></span></div>
      ${p.agentAttrs.map(x => `<div class="pa-dgrid pa-trow"><span>${esc(x.name)}</span><span>${esc(x.value)}</span><span></span><span>${ro ? '' : `<ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { p.agentAttrs = p.agentAttrs.filter(y => y !== x); commit(); })}"></ui5-button>`}</span></div>`).join('') || `<div class="pa-empty">${illus('NoEntries', 'No agent attributes', 'Agent attributes pick which Desktop Agents may run the automations of this project, for example Department = Finance.', '', 'Spot')}</div>`}</div>`;
  }

  /* ---------- create, generate and import artifacts ---------- */
  function createDlg(p, kind, done) {
    if (PA.KIND[kind] && kind === 'Document Template' && PA.doxWizard) { PA.doxWizard(p, null, done); return; }
    const k = KIND[kind]; const firstAuto = kind === 'Automation' && !p.artifacts.some(a => a.kind === 'Automation') && !p.agentSet;
    const fields = [{ name: 'name', label: 'Name', req: true, placeholder: k.ph, validate: x => p.artifacts.some(a => a.kind === kind && a.name.toLowerCase() === x.trim().toLowerCase()) ? `A ${kind.toLowerCase()} with this name already exists` : '' },
      { name: 'ident', label: 'Identifier', req: true, placeholder: k.id, validate: x => !/^[A-Za-z_][\w]*$/.test(x) ? 'Use letters, digits and underscores, starting with a letter' : '' },
      { name: 'desc', label: 'Description', type: kind.startsWith('Joule') ? 'textarea' : undefined, req: kind.startsWith('Joule'), placeholder: k.d, hint: kind === 'Joule Skill' ? 'Joule uses the description to identify and trigger the skill. Write it in English and include all relevant key words, e.g. "Get today\'s local weather forecast".' : '' }];
    if (kind === 'Joule Agent' && !(B().agentBuilder || {}).on) { infoDlg('Create Joule Agent', `<p>Joule agents need the AI agent builder. An administrator switches it on in Control Tower &gt; AI Agent Builder Activation.</p><ui5-button design="Emphasized" data-cb="${cb(() => { $$('ui5-dialog').forEach(d => d.open = false); go(SB.H('control/ai-agent-builder-activation')); })}">Open Control Tower</ui5-button>`); return; }
    if (kind === 'Notification Template') fields.push({ name: 'evt', label: 'Associated Event', type: 'select', placeholder: false, options: ['None', 'Task Created', 'Task Updated', 'Task Completed', 'Task Due Date Approaching', 'Task Overdue'] }, { name: 'based', label: 'Based on Template', type: 'select', options: () => ['', ...p.artifacts.filter(a => a.kind === kind).map(a => a.name)] });
    if (kind === 'Automation') { if (firstAuto) fields.unshift({ name: 'agent', label: 'Minimal agent version', type: 'select', placeholder: false, options: ['3.28', '3.27', '3.26', '3.25'], hint: 'The automation can only be run by an agent with this version or a higher one. You choose it once per project; change it later in the project settings.' }); fields.push({ name: 'sub', label: 'Can only be started from another automation', type: 'switch' }); }
    if (kind === 'File') fields.push({ name: 'file', label: 'File', type: 'file', req: true, hint: 'Files can be read by automations, for example an Excel template. Maximum 20 MB.' });
    form({ title: `Create ${kind === 'Notification Template' ? 'Notification Template' : kind}`, size: 'sm', fields, intro: kind === 'Joule Agent' ? '<ui5-message-strip design="Information" hide-close-button>Enter a description to help identify the AI agent. Provide information about its capabilities, objectives, and the tasks it can perform. Make sure you include relevant key words.</ui5-message-strip>' : '', submit: 'Create', live: (x, n) => n === 'name' ? { ident: identOf(x.name) } : null,
      onSubmit: x => {
        const extra = {}; if (x.evt) extra.evt = x.evt; if (x.sub) extra.subOnly = true;
        if (kind === 'File') extra.file = { name: x.file__name || 'file', size: String(x.file || '').length, at: Date.now() };
        if (x.agent) { p.agent = { ver: x.agent, os: 'Windows' }; p.agentSet = true; }
        const a = PA.newArt(p, kind, x.name.trim(), x.ident, x.desc, extra);
        if (kind === 'Notification Template' && x.based) { const b = p.artifacts.find(o => o.kind === kind && o.name === x.based); if (b) a.ch = JSON.parse(JSON.stringify(b.ch)); }
        p.artifacts.push(a); PA.touch(p); save();
        if (done) { done(a); return; }
        toast(`${kind} ${a.name} created`); PA.openArt(p, a);
      } });
  }
  PA.createDlg = createDlg;
  function generateDlg(p) {
    form({ title: 'Generate a Process', size: 'wide', intro: 'Describe the process in a few sentences. Generative AI proposes a process with forms, approvals, decisions and mails; steps it cannot create become placeholders that you replace later.',
      fields: [{ name: 'name', label: 'Process Name', req: true, value: 'GeneratedProcess' }, { name: 'text', label: 'Description', type: 'textarea', req: true, value: 'An employee submits an equipment request form. If the amount is above 1000, the manager approves it. Then the request is sent to the procurement system and the employee gets an email.' }],
      submit: 'Generate', onSubmit: x => {
        if (!(B().genAI || {}).on) return 'Generative AI is switched off for this tenant. An administrator can switch it on in Control Tower > Generative AI.';
        const a = PA.generate(p, x.name.trim(), x.text); p.artifacts.push(a); PA.touch(p); save(); toast('Process generated. Review the placeholders.'); PA.openArt(p, a);
      } });
  }
  function importDlg(p, what) {
    const T = { bpmn: ['Import a BPMN Process', '.bpmn,.xml', 'Choose a BPMN 2.0 file exported from another modelling tool. Supported tasks are converted to steps; unsupported ones become placeholders.'], ui5: ['Import an SAPUI5 Form', '.zip', 'Choose the zip of an SAPUI5 application built for SAP Build Process Automation (with its manifest and the task model).'], xlsx: ['Import an Excel File as a Data Type', '.xlsx,.xls,.csv', 'The first row of the first sheet becomes the field names. Field types are guessed from the second row.'], file: ['Import a File', '*', 'The file is stored in the project, for example a template that an automation reads.'] }[what];
    form({ title: T[0], size: 'sm', intro: T[2], fields: [{ name: 'file', label: 'File', type: 'file', req: true, accept: T[1] }, { name: 'name', label: 'Name', req: true, value: { bpmn: 'ImportedProcess', ui5: 'ImportedForm', xlsx: 'ImportedType', file: 'ImportedFile' }[what] }], submit: 'Import',
      onSubmit: x => {
        const fname = x.file__name || ''; const fsize = String(x.file || '').length;
        if (what === 'bpmn' && !/\.(bpmn|xml)$/i.test(fname)) return 'Choose a .bpmn or .xml file';
        if (what === 'xlsx' && !/\.(xlsx|xls|csv)$/i.test(fname)) return 'Choose an Excel or CSV file';
        let a;
        if (what === 'bpmn') a = PA.generate(p, x.name, 'Start form. Review task. Approval by manager. Service task to post the document. Send mail to requester. Unsupported business rule task.', true);
        else if (what === 'ui5') a = PA.newArt(p, 'Form', x.name, identOf(x.name), `SAPUI5 form imported from ${fname}`, { ui5: fname });
        else if (what === 'xlsx') a = PA.newArt(p, 'Data Type', x.name, identOf(x.name), `Imported from ${fname}`, { fields: ['ID', 'Name', 'Amount', 'Date'].map((n, i) => ({ id: uid('f'), name: n, type: ['String', 'String', 'Number', 'Date'][i], list: false, children: [] })) });
        else a = PA.newArt(p, 'File', x.name, identOf(x.name), '', { file: { name: fname, size: fsize, at: Date.now() } });
        p.artifacts.push(a); PA.touch(p); save(); toast(`${a.kind} ${a.name} imported`); PA.openArt(p, a);
      } });
  }

  /* ---------- release, version history, deploy, undeploy ---------- */
  function releaseDlg(p) {
    const iss = errOnly(allIssues(p));
    if (iss.length) { U.cons = true; render(); infoDlg('Release Project', `<ui5-message-strip design="Negative" hide-close-button>The project can't be released because it has ${plural(iss.length, 'error')}. Fix the errors listed in the Design Console first.</ui5-message-strip><ul class="pa-ilist">${iss.slice(0, 8).map(i => `<li><b>${esc(i.art.name)}</b> ${esc(i.where ? i.where + ': ' : '')}${esc(i.msg)}</li>`).join('')}</ul>`); return; }
    if (p.artifacts.some(a => a._dirty)) { infoDlg('Release Project', '<ui5-message-strip design="Critical" hide-close-button>Some artifacts have unsaved changes (marked with *). Save them first: only saved changes are released.</ui5-message-strip>'); return; }
    const first = !p.versions.length; const hasAuto = p.artifacts.some(a => a.kind === 'Automation');
    form({ title: 'Release Project', size: 'sm', fields: [
      ...(first ? [] : [{ name: 'kind', label: 'Version', type: 'radio', value: 'patch', options: [{ v: 'patch', l: 'Contains only patches' }, { v: 'minor', l: 'Contains minor changes' }, { v: 'major', l: 'Contains significant changes which may impact dependent projects' }] }]),
      { name: 'v', label: 'Release Version', type: 'html', html: x => `<ui5-input readonly value="${nextVer(p, x.kind)}" id="paRv"></ui5-input>` },
      { name: 'notes', label: 'Release Notes', type: 'textarea', placeholder: 'A brief summary of the main changes in this version' },
      { name: 'opt', label: 'Optimize for faster execution', type: 'checkbox', hint: hasAuto ? 'Automations are compiled ahead of time so the agent starts them faster.' : 'Only available for projects with automations.' }],
      submit: 'Release', onSubmit: x => {
        const v = { v: nextVer(p, x.kind), state: 'Released', created: Date.now(), by: ME(), notes: x.notes || '', envs: [], opt: !!x.opt && hasAuto, snap: JSON.parse(JSON.stringify(p.artifacts.filter(a => a.active !== false))) };
        p.versions.push(v); syncStatus(p); PA.touch(p); save(); U.ver[p.id] = v.v; go(H('project/' + p.id)); toast(`Version ${v.v} released`);
      } });
  }
  PA.releaseDlg = releaseDlg;
  function historyDlg(p) {
    infoDlg('Version History', p.versions.length ? `<div class="pa-hist">${p.versions.slice().reverse().map(v => `<div class="pa-hrow"><div><b>${esc(v.v)}</b> ${stateTag(v)}${(v.envs || []).length ? ` <span class="small muted">in ${esc(v.envs.join(', '))}</span>` : ''}</div><div class="small">${fmtL(v.created || Date.now())} · ${esc(who(v.by || ME()))}</div><div class="small muted">${esc(v.notes || 'No release notes')}</div>
      <div class="pa-hacts"><ui5-button design="Transparent" data-cb="${cb(() => { U.ver[p.id] = v.v; $$('ui5-dialog').forEach(d => d.open = false); go(H('project/' + p.id)); })}">Open</ui5-button>${v.state === 'Released' ? `<ui5-button design="Transparent" data-cb="${cb(() => { $$('ui5-dialog').forEach(d => d.open = false); patchDlg(p, v); })}">Create Patch Branch</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => confirmDlg('Delete Version', `Delete version <b>${esc(v.v)}</b>? Only released (not deployed) versions can be deleted.`, () => { p.versions = p.versions.filter(x => x !== v); if (U.ver[p.id] === v.v) delete U.ver[p.id]; syncStatus(p); commit('Version deleted'); }, 'Delete', true))}">Delete</ui5-button>` : ''}</div></div>`).join('')}</div>` : illus('NoEntries', 'No versions yet', 'Release the project to create version 1.0.0.', '', 'Spot'), 'wide');
  }
  function patchDlg(p, v) {
    const [a, b] = v.v.split('.').map(Number); const later = p.versions.some(x => { const [c, d] = x.v.split('.').map(Number); return c > a || (c === a && d > b); });
    if (!later) { infoDlg('Create Patch Branch', `<p>A patch branch can only be created for a version when a later minor or major version has been released. Release a later version first; then you can fix ${esc(v.v)} without stopping work on the main version.</p>`); return; }
    if (p.versions.some(x => x.patch && x.v.startsWith(`${a}.${b}.`))) { infoDlg('Create Patch Branch', `<p>A patch branch for ${a}.${b}.x exists already. Delete its editable version to start over.</p>`); return; }
    confirmDlg('Create Patch Branch', `Create a patch branch from <b>${esc(v.v)}</b>? It gets its own editable version; releasing it creates ${a}.${b}.n versions.`, () => { const nv = { v: `${a}.${b}.${Math.max(...p.versions.filter(x => x.v.startsWith(`${a}.${b}.`)).map(x => +x.v.split('.')[2])) + 1}`, state: 'Released', created: Date.now(), by: ME(), notes: `Patch branch of ${v.v}`, envs: [], patch: true, snap: JSON.parse(JSON.stringify(v.snap || p.artifacts)) }; p.versions.push(nv); syncStatus(p); U.ver[p.id] = nv.v; commit(`Patch branch created: ${nv.v}`); }, 'Create');
  }
  function deployDlg(p, v) {
    if (SB.ctEnsure) SB.ctEnsure(); let q = ''; let pick = null; let step = 1; const vals = {};
    const { d, close } = dialogShell('Choose an Environment', '');
    const destVars = p.envVars.filter(x => x.type === 'Destination');
    const draw = () => {
      const envs = B().envs.filter(e => !q || (e.name + ' ' + (e.desc || '')).toLowerCase().includes(q.toLowerCase()));
      const depV = e => p.versions.find(x => (x.envs || []).includes(e.name));
      const here = pick && depV(pick);
      if (step === 1) d.innerHTML = `<ui5-input id="depQ" class="pa-wide" placeholder="Search" value="${esc(q)}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        ${isJ(p) && pick && pick.type === 'Public' ? '<ui5-message-strip design="Negative" hide-close-button>This project cannot be deployed to the Public environment because it contains Joule artifacts. Choose a shared or standalone environment.</ui5-message-strip>' : ''}<div class="pa-envs">${envs.map(e => { const dv = depV(e); return `<div class="pa-env ${pick === e ? 'on' : ''}" data-id="${esc(e.id)}"><ui5-radio-button name="depEnv" ${pick === e ? 'checked' : ''}></ui5-radio-button><div><span class="ct-etag c-${esc((e.color || 'Grey').toLowerCase())}">${esc(e.name)}</span><div class="small">${esc(e.desc || '')}</div>${dv ? `<div class="small"><b>Deployed version: ${esc(dv.v)}</b></div>` : ''}</div></div>`; }).join('') || '<p class="muted">No environment matches.</p>'}</div>
        <div slot="footer" class="dlg-foot">${here ? `<ui5-button design="Emphasized" id="depGo">${here === v ? 'Redeploy' : here.v < v.v ? 'Upgrade' : 'Downgrade'}</ui5-button><ui5-button design="Negative" id="depUn">Undeploy</ui5-button>` : `<ui5-button design="Emphasized" id="depGo" ${pick && !(isJ(p) && pick.type === 'Public') ? '' : 'disabled'}>${destVars.length ? 'Next' : 'Deploy'}</ui5-button>`}<ui5-button design="Transparent" id="depX">Cancel</ui5-button></div>`;
      else d.innerHTML = `<h3 class="pa-dh">Define Variables</h3><p>Set the destination for each destination variable of the project in <b>${esc(pick.name)}</b>. Destinations must be added to the environment in Control Tower first.</p>
        ${destVars.map(x => { const opts = (B().dests || []).filter(dd => (dd.envs || []).includes('All Environments') || (dd.envs || []).includes(pick.name)); return `<div class="pa-form2"><ui5-label required show-colon>${esc(x.ident)}</ui5-label><ui5-select class="depVar" data-k="${esc(x.ident)}"><ui5-option value="">Select a destination</ui5-option>${opts.map(o => `<ui5-option value="${esc(o.name)}" ${vals[x.ident] === o.name ? 'selected' : ''}>${esc(o.name)}</ui5-option>`).join('')}</ui5-select></div>`; }).join('')}<div id="depErr" class="sb-err"></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="depBack">Previous</ui5-button><ui5-button design="Emphasized" id="depGo">Deploy</ui5-button><ui5-button design="Transparent" id="depX">Cancel</ui5-button></div>`;
      $('#depQ', d)?.addEventListener('input', e => { q = e.target.value; draw(); setTimeout(() => { const i = $('#depQ', d); i && i.focus(); }, 0); });
      $$('.pa-env', d).forEach(el => el.addEventListener('click', () => { pick = B().envs.find(e => e.id === el.dataset.id); draw(); }));
      $$('.depVar', d).forEach(el => el.addEventListener('change', () => { vals[el.dataset.k] = el.selectedOption.value; }));
      $('#depX', d).addEventListener('click', close);
      $('#depBack', d)?.addEventListener('click', () => { step = 1; draw(); });
      $('#depUn', d)?.addEventListener('click', () => { close(); confirmDlg('Undeploy', `Undeploy version <b>${esc(here.v)}</b> from <b>${esc(pick.name)}</b>? Its environment variables and triggers in this environment are deleted, and runtime data of visibility scenarios is removed.`, () => { here.envs = here.envs.filter(n => n !== pick.name); if (!here.envs.length) here.state = 'Released'; syncStatus(p); commit(`Version ${here.v} undeployed from ${pick.name}`); }, 'Undeploy', true); });
      $('#depGo', d).addEventListener('click', () => {
        if (!pick || (isJ(p) && pick.type === 'Public')) return;
        if (step === 1 && destVars.length) { step = 2; draw(); return; }
        if (step === 2 && destVars.some(x => !vals[x.ident])) { $('#depErr', d).textContent = 'Select a destination for every variable.'; return; }
        p.versions.forEach(x => { if (x !== v && (x.envs || []).includes(pick.name)) { x.envs = x.envs.filter(n => n !== pick.name); if (!x.envs.length) x.state = 'Released'; } });
        v.envs = [...new Set([...(v.envs || []), pick.name])]; v.state = 'Deployed'; v.vars = Object.assign(v.vars || {}, { [pick.name]: Object.assign({}, vals) }); v.deployed = Date.now();
        syncStatus(p); close(); commit(`Version ${v.v} deployed to ${pick.name}`);
      });
    };
    draw();
  }

  /* ---------- project settings (the gear) ---------- */
  function settingsDlg(p, start) {
    let tab = start || 'General'; let dtab = 'SDK';
    const { d, close } = dialogShell('Project Settings', 'xl');
    const TABS = ['General', 'Share', 'Environment Variables', 'Dependencies', ...(p.agent || p.artifacts.some(a => a.kind === 'Automation') ? ['Agent Version'] : []), 'Agent Attributes'];
    const ro = PA.ro(p);
    const draw = () => {
      let body = '';
      if (tab === 'General') body = `<div class="pa-form2"><ui5-label show-colon>Name</ui5-label><ui5-input readonly value="${esc(p.name)}"></ui5-input><ui5-label show-colon>Description</ui5-label><ui5-textarea readonly value="${esc(p.desc || '')}"></ui5-textarea><ui5-label show-colon>Type</ui5-label><span>${esc(p.type === 'Process' ? 'Business Process' : isJ(p) ? 'Joule Agent and Skill (Joule Studio, classic edition)' : p.type)}</span><ui5-label show-colon>Created</ui5-label><span>${fmtL(p.created || Date.now())} by ${esc(who(p.createdBy || ME()))}</span></div><p class="pa-note">The name and description can only be changed in the lobby.</p>`;
      if (tab === 'Share') body = `${(p.members || []).map(m => `<div class="pa-hrow"><b>${esc(m.email)}</b> <span class="small">${esc(m.auth)}</span></div>`).join('')}<p class="pa-note">Members are managed in the lobby: open the project details and choose Members.</p>`;
      if (tab === 'Environment Variables') body = varTab(p, ro);
      if (tab === 'Agent Version') body = agentTab(p, ro);
      if (tab === 'Agent Attributes') body = attrTab(p, ro);
      if (tab === 'Dependencies') {
        const l = dtab === 'SDK' ? p.deps.sdk : p.deps.other;
        body = `<div class="pa-otabs sm">${['SDK', 'Other'].map(t => `<span class="pa-otab ${dtab === t ? 'on' : ''}" data-t="${t}">${t} (${(t === 'SDK' ? p.deps.sdk : p.deps.other).length})</span>`).join('')}<span class="grow"></span>${ro ? '' : '<ui5-button id="pdAdd">Add Dependency</ui5-button>'}</div>
          ${l.map((x, i) => `<div class="pa-hrow"><div><b>${esc(x.name)}</b> <span class="small">${esc(x.version || '')}</span>${x.alias ? ` <span class="small muted">alias ${esc(x.alias)}</span>` : ''}</div>${ro ? '' : `<ui5-button design="Transparent" icon="delete" class="pdDel" data-i="${i}"></ui5-button>`}</div>`).join('') || '<p class="muted">No dependencies of this kind.</p>'}`;
      }
      d.innerHTML = `<div class="pa-set"><div class="pa-setnav">${TABS.map(t => `<div class="pa-setn ${t === tab ? 'on' : ''}" data-t="${t}">${t}</div>`).join('')}</div><div class="pa-setb">${body}</div></div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="psClose">Close</ui5-button></div>`;
      $$('.pa-setn', d).forEach(el => el.addEventListener('click', () => { tab = el.dataset.t; draw(); }));
      $$('.pa-otab', d).forEach(el => el.addEventListener('click', () => { dtab = el.dataset.t; draw(); }));
      $$('.pdDel', d).forEach(el => el.addEventListener('click', () => { (dtab === 'SDK' ? p.deps.sdk : p.deps.other).splice(+el.dataset.i, 1); save(); draw(); }));
      $('#pdAdd', d)?.addEventListener('click', () => {
        const sdks = [{ name: 'Core SDK', version: '1.42.12', alias: 'irpa_core' }, ...(B().sdks || []).map(s => ({ name: s.name, version: s.version, alias: 'irpa_' + identOf(s.name).toLowerCase() }))];
        const other = [...(B().actions || []).filter(x => x.status === 'Published').map(x => ({ name: x.name, version: x.pubV || x.version || '1.0.0', type: 'Actions', desc: x.desc })), ...B().projects.filter(x => x !== p && x.type === 'Process' && (x.versions || []).length).map(x => ({ name: x.name, version: x.versions.at(-1).v, type: 'Business Process', desc: x.desc }))];
        const list = dtab === 'SDK' ? sdks : other; const have = (dtab === 'SDK' ? p.deps.sdk : p.deps.other).map(x => x.name);
        form({ title: 'Add Dependency', size: 'sm', fields: [{ name: 'n', label: dtab === 'SDK' ? 'SDK' : 'Project', type: 'select', req: true, options: list.filter(x => !have.includes(x.name)).map(x => x.name) }], submit: 'Add',
          onSubmit: x => { const it = list.find(y => y.name === x.n); (dtab === 'SDK' ? p.deps.sdk : p.deps.other).push(it); PA.touch(p); save(); draw(); } });
      });
      d.addEventListener('click', e => { const el = e.target.closest('[data-cb]'); if (el && d.contains(el)) setTimeout(() => { if (d.open) draw(); }, 50); }, { once: true });
      $('#psClose', d).addEventListener('click', () => { close(); render(); });
    };
    draw();
  }
  PA.addDep = (p, dep, kind = 'other') => { if (!p.deps[kind].some(x => x.name === dep.name)) p.deps[kind].push(dep); };

  /* ---------- the route ---------- */
  SB.pages.project = ctx => {
    const p = P(ctx.parts[1]);
    if (!p) return { html: illus('NoData', 'Project not found', 'It may have been deleted.', `<ui5-button data-cb="${cb(() => go(H('lobby')))}">Go to the Lobby</ui5-button>`, 'Scene') };
    if (!PA_TYPES.includes(p.type)) return null; // Joule and Build Apps projects keep their own editors
    norm(p);
    if (U.ver[p.id] && !curVer(p)) delete U.ver[p.id];
    const aid = ctx.parts[2];
    if (aid === 'test' && isJ(p)) return SB.joule.testPage(p);
    if (aid) {
      const a = PA.arts(p).find(x => x.id === aid);
      if (!a) return frame(p, null, illus('NoData', 'Artifact not found', 'It is not part of this version.', '', 'Scene'));
      U.tabs[p.id] = U.tabs[p.id] || []; if (!U.tabs[p.id].includes(a.id)) U.tabs[p.id].push(a.id);
      if (!PA.saved[a.id] && !PA.ro(p)) PA.saved[a.id] = JSON.stringify(a);
      const ed = PA.editors[a.kind];
      return ed ? ed(p, a, PA.ro(p), ctx) : frame(p, a.id, illus('NoData', 'No editor', '', '', 'Scene'));
    }
    return overview(p);
  };
  /* dirty flag: an edited artifact shows * on its tab and a Save button until it is saved */
  PA.dirty = (p, a) => {
    if (PA.ro(p)) return; if (!a._dirty) { a._dirty = true; const t = $$('.pa-tab.art.on .pa-tl')[0]; if (t && !t.textContent.startsWith('*')) t.textContent = '*' + t.textContent; const s = $('#paSaveSlot'); if (s) s.innerHTML = PA.saveBtn(p, a); }
    save();
  };
  PA.saveBtn = (p, a) => a._dirty ? `<ui5-button id="paSave" design="Emphasized" data-cb="${cb(() => PA.saveArt(p, a))}">Save</ui5-button><ui5-button id="paSaveMore" design="Emphasized" icon="slim-arrow-down" tooltip="More" data-cb="${cb(el => showMenu(el, [{ label: 'Save', fn: () => PA.saveArt(p, a) }, { label: 'Discard Changes', fn: () => confirmDlg('Discard Changes', 'Discard all changes since the last save?', () => { const o = JSON.parse(PA.saved[a.id]); Object.keys(a).forEach(k => delete a[k]); Object.assign(a, o); delete a._dirty; commit('Changes discarded'); }, 'Discard', true) }]))}"></ui5-button>`
    : '<span class="pa-saved">Saved <ui5-icon name="sys-enter-2"></ui5-icon></span>';
  PA.saveArt = (p, a) => { delete a._dirty; PA.touch(p, a); PA.saved[a.id] = JSON.stringify(a); commit('Saved'); };
})();
