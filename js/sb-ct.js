/* SAP Build Control Tower, rebuilt from SAP Build help (Use Control Tower), the SAP Build Process Automation help
   (Environments, Agents, API Keys, Cloud ALM, External Authentication, Agent Update, mail destination), the Joule Studio classic help
   (Orchestration, Document Grounding, Joule environments) and the tutorial screenshots (t21, t26, studio-*). */
'use strict';
(function () {
  const B = () => S.build;
  const H = p => SB.H('control' + (p ? '/' + p : ''));
  const ME = () => S.me.email;
  const U = SB.ui.ct = SB.ui.ct || { q: {}, tab: {} };
  const fmt = t => t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-';
  const day = n => Date.now() - n * 864e5;
  const sa = () => Cockpit.SA('sa-build');

  /* ---------- data ---------- */
  function ensure() {
    const b = B(); if (b.ctV === 2) return;
    const author = ME();
    b.envs.forEach(e => {
      if (e.id === 'public') Object.assign(e, { type: 'Public', desc: 'This public environment can be accessed by all registered users for this tenant.', color: 'Grey' });
      else if (e.type === 'Private') e.type = 'Shared';
      Object.assign(e, { author: e.author || author, updated: e.updated || day(20), share: e.share || [{ kind: 'Users', who: author, auth: ['Administrate', 'Monitor', 'Deploy', 'Execute', 'View Logs'] }, ...(e.id === 'public' ? [] : [{ kind: 'User Groups', who: 'Joule_Users', auth: ['Execute'] }, { kind: 'Users', who: 'alex.admin@example.com', auth: ['Monitor', 'Deploy'] }])], general: e.general || (e.id === 'public' ? 'Everyone with access' : 'Restricted'), generalAuth: e.generalAuth || ['Monitor', 'Execute'], vars: e.vars || [], apiKeys: e.apiKeys || [], alerts: e.alerts || [], agents: e.agents || [], jouleShare: e.jouleShare !== undefined ? e.jouleShare : true, orch: e.orch || 'SAP Default Configuration', standalone: !!e.joule && e.joule !== 'Shared' });
    });
    if (!b.envs.some(e => e.type === 'Private' && e.author === author)) b.envs.unshift({ id: 'env-private', name: 'Private', ident: 'private_' + author.split('@')[0], type: 'Private', color: 'Grey', desc: `Your private environment for testing (${author})`, author, updated: day(1), share: [{ kind: 'Users', who: author, auth: ['Administrate', 'Monitor', 'Deploy', 'Execute', 'View Logs'] }], general: 'Restricted', generalAuth: [], vars: [], apiKeys: [], alerts: [], agents: [], jouleShare: true, orch: 'SAP Default Configuration' });
    b.envs.forEach(e => { e.members = e.share.length; });
    b.dests = (b.dests || []).map(d => typeof d === 'string' ? { name: d, envs: ['All Environments'] } : d);
    b.tenant = b.tenant || { type: 'Development', name: 'Build-Dev', desc: 'Development tenant of ACME for SAP Build projects', links: [{ label: 'Development guidelines', url: 'https://example.com/build-guidelines' }], idp: 'SAP Identity Service (Default)', idpName: '' };
    b.autoImport = b.autoImport || { imp: false, dep: false };
    b.govRules = b.govRules || { create: false, createTypes: ['Process', 'Automation', 'Joule Agent and Skill'], move: false, dest: 'sap_process_automation_service_user_token_exchange', approver: 'it.admin@example.com' };
    b.govRequests = b.govRequests || [{ id: 'GR-1001', project: 'CustomerOnboarding', action: 'Project creation', by: 'dev.one@example.com', at: day(2), status: 'Pending', type: 'Process' }, { id: 'GR-1000', project: 'SalesOrderApproval', action: 'Content movement', by: 'alex.admin@example.com', at: day(10), status: 'Approved', type: 'Process' }];
    b.genAI = b.genAI || { on: true, accepted: day(30) };
    b.agentBuilder = b.agentBuilder || { on: false };
    b.mail = b.mail || { tested: null };
    b.alm = b.alm || { on: false };
    b.extAuth = b.extAuth || [];
    b.attrs = b.attrs || [{ name: 'Location', values: ['Paris', 'Berlin', 'Bangalore'] }, { name: 'Department', values: ['Finance', 'HR'] }];
    b.agents = b.agents || [
      { id: 'ag1', machine: 'LAPTOP-7F3KQ2', alias: 'Learner laptop', login: 'learner', status: 'Idle', attrs: [{ k: 'Location', v: 'Bangalore' }], mode: 'Attended', version: '3.33.51', project: '', owner: ME(), shared: false, updated: day(0.2), events: [] },
      { id: 'ag2', machine: 'VM-RPA-01', alias: '', login: 'svc_rpa', status: 'Disconnected', attrs: [{ k: 'Location', v: 'Paris' }, { k: 'Department', v: 'Finance' }], mode: 'Unattended', version: '3.32.40', project: 'InvoiceExtraction', owner: 'alex.admin@example.com', shared: true, updated: day(3), events: [] }];
    b.agentGroups = b.agentGroups || [{ id: 'grp1', name: 'Finance PCs', type: 'Machine', nodes: ['VM-RPA-01'], attrs: [{ k: 'Department', v: 'Finance' }] }, { id: 'grp2', name: 'Learners', type: 'Login', nodes: ['learner'], attrs: [] }];
    b.massRegs = b.massRegs || [];
    b.agentUpdate = b.agentUpdate || { mode: 'Automatic', delay: 7, current: '3.33.51', early: [], versions: [{ v: '3.34.12', date: day(3), status: 'Early Adopter' }, { v: '3.33.51', date: day(40), status: 'Current' }, { v: '3.32.40', date: day(95), status: 'Supported' }, { v: '3.30.48', date: day(170), status: 'Supported' }, { v: '3.28.31', date: day(230), status: 'Obsolete' }] };
    b.ipSafelist = b.ipSafelist || [{ ip: '203.0.113.0/24', desc: 'Office network Bangalore', at: day(14) }];
    b.orchProfiles = b.orchProfiles || [];
    b.docAnalyses = b.docAnalyses || [];
    b.alertLog = b.alertLog || [];
    b.ctV = 2; save();
  }

  /* ---------- the tiles ---------- */
  const TILES = {
    'Tenant Configuration': [['Tenant Details', 'inspection'], ['Auto Import and Deploy', 'media-forward'], ['Governance Rules', 'badge'], ['Governance Requests', 'request'], ['Environments', 'switch-views'], ['Generative AI', 'ai'], ['AI Agent Builder Activation', 'da']],
    'Backend Configuration': [['Destinations', 'journey-change'], ['Mail Server', 'email'], ['SAP Cloud ALM', 'cloud'], ['External Authentication', 'key']],
    'Agent Configuration': [['Agents', 'laptop'], ['Agent Groups', 'group'], ['Agent Attributes', 'tag'], ['Mass Registrations', 'request'], ['Agent Update', 'synchronize'], ['External IP Safelist', 'world']],
    'Joule': [['Document Grounding', 'document'], ['Orchestration', 'customize'], ['Joule Assistants', 'ai']],
  };
  const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const TITLE = Object.fromEntries(Object.values(TILES).flat().map(([t]) => [slug(t), t]));
  function home() {
    return { full: true, cls: 'ct-page', html: learn('The <b>Control Tower</b> is where SAP Build administrators (role collection <b>ProcessAutomationAdmin</b>) set up the tenant: tenant type, environments to deploy to, destinations from the BTP subaccount, desktop agents for automations, and Joule settings such as orchestration guardrails and document grounding.', 'docs') +
      Object.entries(TILES).map(([g, l]) => `<h2 class="ct-gh">${g}</h2><div class="ct-tiles">${l.map(([t, i]) => `<a class="ct-tile" href="${H(slug(t))}"><span>${esc(t)}</span><ui5-icon name="${i}"></ui5-icon></a>`).join('')}</div>`).join('') };
  }
  const crumbs2 = (...l) => `<ui5-breadcrumbs class="crumbs">${[{ label: 'Control Tower', href: H() }, ...l].map((c, i, a) => `<ui5-breadcrumbs-item ${c.href && i < a.length - 1 ? `href="${c.href}"` : ''} data-href="${esc(c.href || '')}">${esc(c.label)}</ui5-breadcrumbs-item>`).join('')}</ui5-breadcrumbs>`;
  // list header like the real ones: "Title (n)", search, actions, refresh, sort, filter
  function lhead(title, n, key, acts = '', opt = {}) {
    return `<div class="ct-lh"><h2>${esc(title)}${n === null ? '' : ` (${n})`}</h2><span class="grow"></span>${key ? `<ui5-input class="ct-search" placeholder="${esc(opt.ph || 'Search')}" value="${esc(U.q[key] || '')}" show-clear-icon data-chg="${cb(el => { U.q[key] = el.value; render(); })}" data-enter="${cb(el => { U.q[key] = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>` : ''}${acts}
      <ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => { render(); toast('Refreshed'); })}"></ui5-button>${opt.sort === false ? '' : `<ui5-button design="Transparent" icon="sort" tooltip="Sort" data-cb="${cb(() => { U.desc = !U.desc; render(); })}"></ui5-button>`}</div>`;
  }
  const match = (key, ...vals) => { const q = (U.q[key] || '').toLowerCase(); return !q || vals.some(v => String(v || '').toLowerCase().includes(q)); };
  const sorted = (l, f) => l.slice().sort((a, b) => (f(a) > f(b) ? 1 : -1) * (U.desc ? -1 : 1));
  const wrap = (html, cls = '') => ({ full: true, cls: 'ct-page ' + cls, html });
  const COLORS = ['Grey', 'Indigo', 'Teal', 'Pink', 'Raspberry', 'Mango', 'Green', 'Blue', 'Red'];
  const envTag = e => `<span class="ct-etag c-${esc((e.color || 'Grey').toLowerCase())}">${esc(e.name)}</span>`;

  /* ---------- Tenant Details ---------- */
  function tenantDetails() {
    const t = B().tenant; const v = JSON.parse(JSON.stringify(t)); let err = '';
    return wrap(crumbs2({ label: 'Tenant Details' }) + learn('Classify this tenant. The tenant type changes what users may do: in a <b>Test</b> tenant the lobby is view, export, deploy and manage members only; in <b>Production</b> it is limited further. The type shows in the lobby banner.', 'docs') +
      `<div class="ct-card ct-form"><h3>Tenant Details</h3>
      <ui5-label required show-colon>Tenant Type</ui5-label><ui5-select id="tdType">${['Development', 'Test', 'Production'].map(x => `<ui5-option ${x === t.type ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select>
      <ui5-label required show-colon>Tenant Name</ui5-label><ui5-input id="tdName" value="${esc(t.name)}" maxlength="64"></ui5-input>
      <ui5-label show-colon>Tenant Description</ui5-label><ui5-textarea id="tdDesc" value="${esc(t.desc)}" rows="2" maxlength="255"></ui5-textarea>
      <ui5-label show-colon>Add Link</ui5-label><div id="tdLinks">${t.links.map((l, i) => `<div class="row ct-link"><ui5-input class="lLab" placeholder="Link text" value="${esc(l.label)}"></ui5-input><ui5-input class="lUrl" placeholder="https://" value="${esc(l.url)}"></ui5-input><ui5-button design="Transparent" icon="decline" tooltip="Remove" data-cb="${cb(() => { t.links.splice(i, 1); save(); render(); })}"></ui5-button></div>`).join('')}
        <ui5-button design="Transparent" icon="add" data-cb="${cb(() => { t.links.push({ label: '', url: '' }); render(); })}">Add Link</ui5-button></div>
      <ui5-label show-colon>Custom IDP</ui5-label><div class="row">${['SAP Identity Service (Default)', 'Custom Identity Provider'].map(x => `<ui5-radio-button name="tdIdp" text="${x}" value="${x}" ${t.idp === x ? 'checked' : ''} data-chg="${cb(el => { t.idp = el.value; render(); })}"></ui5-radio-button>`).join('')}</div>
      ${t.idp === 'Custom Identity Provider' ? `<ui5-label required show-colon>Identity Provider Origin Key</ui5-label><ui5-input id="tdIdpName" value="${esc(t.idpName)}" placeholder="e.g. acme-ias-platform"></ui5-input>` : ''}
      <div class="ct-foot"><ui5-button design="Emphasized" data-cb="${cb(() => {
        const name = $('#tdName').value.trim(); if (!name) { toast('Enter a tenant name'); return; }
        const links = $$('.ct-link').map(r => ({ label: $('.lLab', r).value.trim(), url: $('.lUrl', r).value.trim() })).filter(l => l.label || l.url);
        if (links.some(l => !/^https?:\/\//.test(l.url))) { toast('Each link needs a URL that starts with http:// or https://'); return; }
        if (t.idp === 'Custom Identity Provider' && !($('#tdIdpName')?.value || '').trim()) { toast('Enter the origin key of the custom identity provider'); return; }
        Object.assign(t, { type: $('#tdType').value, name, desc: $('#tdDesc').value, links, idpName: ($('#tdIdpName')?.value || '').trim() }); commit('Changes applied');
      })}">Apply changes</ui5-button></div></div>`);
  }

  /* ---------- Auto Import and Deploy ---------- */
  function autoImport() {
    const a = B().autoImport;
    return wrap(crumbs2({ label: 'Auto Import and Deploy' }) + learn('Set this in the <b>target</b> tenant. Versions transported from the source tenant (lobby → Versions → Transport, through SAP Cloud Transport Management and Content Agent Service) are then imported by the system. With Auto Deploy they are also deployed to the shared environments where a previous version was deployed. Not supported for Build Apps projects.', 'docs') +
      `<div class="ct-card ct-form"><h3>Auto Import and Deploy</h3>
      <div class="ct-sw"><ui5-switch ${a.imp ? 'checked' : ''} data-chg="${cb(el => { a.imp = el.checked; if (!a.imp) a.dep = false; commit(a.imp ? 'Auto Import enabled' : 'Auto Import disabled'); })}"></ui5-switch><div><b>Auto Import</b><div class="small muted">Automatically import project versions transported to this tenant. Versions already waiting in the transport queue are imported too.</div></div></div>
      <div class="ct-sw"><ui5-switch ${a.dep ? 'checked' : ''} ${a.imp ? '' : 'disabled'} data-chg="${cb(el => { a.dep = el.checked; commit(a.dep ? 'Auto Deploy enabled' : 'Auto Deploy disabled'); })}"></ui5-switch><div><b>Auto Deploy</b><div class="small muted">Deploy imported versions to the shared environments of the previous version. The Public environment is excluded. Needs Auto Import.</div></div></div>
      <ui5-message-strip design="Information" hide-close-button>Imported projects are visible only to administrators at first. Share each imported project once with Manage Members in the lobby.</ui5-message-strip></div>`);
  }

  /* ---------- Governance ---------- */
  function govRules() {
    const g = B().govRules; const d = (sa() && sa().dests || []).map(x => x.name);
    return wrap(crumbs2({ label: 'Governance Rules' }) + learn('Governance rules make project creation and content movement go through an approval workflow in SAP Build Process Automation. Requesters fill in a questionnaire in My Inbox (role ProcessAutomationParticipant); admins see the requests under Governance Requests.', 'docs') +
      `<div class="ct-card ct-form"><h3>Governance Rules</h3>
      <ui5-label required show-colon>Destination</ui5-label><ui5-select id="grDest">${[g.dest, ...d.filter(x => x !== g.dest)].map(x => `<ui5-option ${x === g.dest ? 'selected' : ''}>${esc(x)}</ui5-option>`).join('')}</ui5-select>
      <div class="small muted">HTTP destination with the SAP Build Process Automation service key (endpoints.api, OAuth2UserTokenExchange).</div>
      <div class="ct-sw"><ui5-switch id="grCreate" ${g.create ? 'checked' : ''}></ui5-switch><div><b>Project creation needs approval</b><div class="small muted">New projects of the selected types are created only after the request is approved.</div></div></div>
      <ui5-label show-colon>Project Types</ui5-label><ui5-multi-combobox id="grTypes">${Object.keys(SB.TYPES).map(x => `<ui5-mcb-item text="${esc(x)}" ${g.createTypes.includes(x) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>
      <div class="ct-sw"><ui5-switch id="grMove" ${g.move ? 'checked' : ''}></ui5-switch><div><b>Content movement needs approval</b><div class="small muted">Transports and deployments to shared environments wait for approval.</div></div></div>
      <ui5-label required show-colon>Approver</ui5-label><ui5-input id="grAppr" value="${esc(g.approver)}"></ui5-input>
      <div class="ct-foot"><ui5-button design="Emphasized" data-cb="${cb(() => { const ap = $('#grAppr').value.trim(); if (!/^[^@\s]+@[^@\s]+$/.test(ap)) { toast('Enter the approver as an e-mail address'); return; } Object.assign(g, { dest: $('#grDest').value, create: $('#grCreate').checked, move: $('#grMove').checked, approver: ap, createTypes: [...$$('#grTypes ui5-mcb-item')].filter(i => i.selected).map(i => i.text) }); commit('Governance rules saved'); })}">Save</ui5-button></div></div>`);
  }
  function govRequests() {
    const l = sorted(B().govRequests.filter(r => match('gov', r.id, r.project, r.by, r.status)), r => r.at);
    return wrap(crumbs2({ label: 'Governance Requests' }) + `<div class="ct-card">${lhead('Governance Requests', l.length, 'gov')}` +
      table([{ h: 'Request', f: r => `<b>${esc(r.id)}</b>` }, { h: 'Project', f: r => esc(r.project) }, { h: 'Requested Action', f: r => esc(r.action) }, { h: 'Requested By', f: r => esc(r.by) }, { h: 'Requested On', f: r => fmt(r.at) }, { h: 'Status', f: r => badge(r.status, r.status === 'Approved' ? 'ok' : r.status === 'Rejected' ? 'err' : 'warn') },
        { h: 'Options', w: '6rem', f: r => `<ui5-button design="Transparent" icon="overflow" tooltip="Options" data-cb="${cb(el => showMenu(el, [{ label: 'View Workflow', icon: 'process', fn: () => workflowDlg(r) }, null, { label: 'Approve', icon: 'accept', disabled: r.status !== 'Pending', fn: () => { r.status = 'Approved'; commit(`${r.id} approved`); } }, { label: 'Reject', icon: 'decline', disabled: r.status !== 'Pending', fn: () => { r.status = 'Rejected'; commit(`${r.id} rejected`); } }]))}"></ui5-button>` }], l, { empty: 'No governance requests' }) + '</div>');
  }
  function workflowDlg(r) {
    const steps = [['Request submitted', r.by, r.at, true], ['Questionnaire completed', r.by, r.at + 36e5, true], ['Approval by ' + B().govRules.approver, B().govRules.approver, r.status === 'Pending' ? null : r.at + 864e5, r.status !== 'Pending'], [r.status === 'Rejected' ? 'Request rejected' : 'Project ' + (r.action === 'Project creation' ? 'created' : 'moved'), 'System', r.status === 'Approved' ? r.at + 864e5 + 6e4 : null, r.status !== 'Pending']];
    infoDlg(`Workflow of ${r.id}`, `<ui5-timeline>${steps.map(([t, who, at, done]) => `<ui5-timeline-item title-text="${esc(t)}" subtitle-text="${done ? fmt(at) : 'Open'}" icon="${done ? 'accept' : 'pending'}" name="${esc(who)}"></ui5-timeline-item>`).join('')}</ui5-timeline>`);
  }

  /* ---------- Environments ---------- */
  const deployedIn = e => B().projects.flatMap(p => (p.versions || []).filter(v => v.state === 'Deployed' && v.env === e.name).map(v => ({ p, v })));
  function envList() {
    const l = sorted(B().envs.filter(e => match('env', e.name, e.desc, e.type)), e => e.name.toLowerCase());
    const priv = B().envs.find(e => e.type === 'Private' && e.author === ME());
    return wrap(crumbs2({ label: 'Environments' }) + learn('An <b>environment</b> is where deployed projects run. <b>Public</b>: every user of the tenant. <b>Shared</b>: created by an admin and shared with users or groups, each with authorizations (Monitor, View Logs, Deploy, Execute, Administrate, Supervise). Your <b>Private</b> environment is for your own tests. Joule skills and agents are visible only to users with Execute in a shared environment.', 'docs') +
      `<div class="ct-card">${lhead('Environments', l.length, 'env', `<ui5-button ${priv ? 'disabled' : ''} data-cb="${cb(() => { B().ctV = 0; ensure(); commit('Private environment created'); })}">${priv ? 'Private Environment Active' : 'Activate Private Environment'}</ui5-button><ui5-button design="Emphasized" data-cb="${cb(() => envDlg())}">Create</ui5-button>`, { ph: 'Search Environments' })}` +
      table([{ h: 'Name & Description', f: e => `<div>${envTag(e)}<div class="small" style="margin-top:.25rem">${esc(e.desc || '')}</div></div>` }, { h: 'Members', f: e => `<ui5-link data-cb="${cb(() => shareDlg(e))}">${e.share.length} member${e.share.length === 1 ? '' : 's'}</ui5-link>` }, { h: 'Type', f: e => esc(e.type) }, { h: 'Author', f: e => esc(e.author) }, { h: 'Last Updated', f: e => fmt(e.updated) },
        { h: 'Options', w: '6rem', f: e => `<ui5-button design="Transparent" icon="overflow" tooltip="Options" data-cb="${cb(el => showMenu(el, [{ label: 'Open', icon: 'action', fn: () => go(H('environments/' + e.id)) }, { label: 'Edit', icon: 'edit', disabled: e.type === 'Public', fn: () => envDlg(e) }, { label: 'Share', icon: 'share-2', disabled: e.type !== 'Shared', fn: () => shareDlg(e) }, null, { label: 'Delete', icon: 'delete', disabled: e.type === 'Public', fn: () => delEnv(e) }]))}"></ui5-button>` }],
      l, { onRow: e => go(H('environments/' + e.id)), empty: illus('NoSearchResults', 'No results found', 'The list is empty. Modify your search or filter preferences to find the project you\'re looking for.', '', 'Spot') }) + '</div>');
  }
  function envDlg(e) {
    form({ title: e ? 'Edit Environment' : 'Create Environment', size: 'sm', values: e ? { name: e.name, ident: e.ident, color: e.color, desc: e.desc } : { color: 'Indigo' }, fields: [
      { name: 'name', label: 'Environment Name', req: true, validate: x => !x.trim() ? 'Enter a name' : x.length > 32 ? 'Use at most 32 characters' : B().envs.some(y => y !== e && y.name.toLowerCase() === x.trim().toLowerCase()) ? 'An environment with this name exists' : '' },
      { name: 'ident', label: 'Identifier', req: true, readonlyIf: () => !!e, validate: x => !/^[a-z][a-z0-9_]*$/.test(x) ? 'Use lowercase letters, numbers and underscores, starting with a letter' : B().envs.some(y => y !== e && y.ident === x) ? 'This identifier is used' : '' },
      { name: 'color', label: 'Color', type: 'select', options: COLORS }, { name: 'desc', label: 'Description', type: 'textarea' }], submit: e ? 'Save' : 'Create',
    live: (v, n) => n === 'name' && !e ? { ident: v.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') } : {},
    onSubmit: v => { if (e) { Object.assign(e, { name: v.name.trim(), color: v.color, desc: v.desc, updated: Date.now() }); commit('Environment updated'); return; }
      const n = { id: uid('env'), name: v.name.trim(), ident: v.ident, type: 'Shared', color: v.color, desc: v.desc, author: ME(), updated: Date.now(), share: [{ kind: 'Users', who: ME(), auth: ['Administrate', 'Monitor', 'Deploy', 'Execute', 'View Logs'] }], general: 'Restricted', generalAuth: [], vars: [], apiKeys: [], alerts: [], agents: [], jouleShare: true, orch: 'SAP Default Configuration', members: 1 };
      B().envs.push(n); commit(`Environment ${n.name} created`); } });
  }
  function delEnv(e) {
    const dep = deployedIn(e);
    if (dep.length) { infoDlg('Delete Environment', `<p>The environment <b>${esc(e.name)}</b> still has ${dep.length} deployed project${dep.length > 1 ? 's' : ''} (${dep.map(x => esc(x.p.name)).join(', ')}). Undeploy them first.</p>`); return; }
    confirmDlg('Delete Environment', `Delete the environment <b>${esc(e.name)}</b>? Its variables, API keys and alert handlers are deleted too.`, () => { B().envs = B().envs.filter(x => x !== e); go(H('environments')); commit('Environment deleted'); }, 'Delete', true);
  }
  const AUTHS = ['Monitor', 'View Logs', 'Deploy', 'Execute', 'Administrate', 'Supervise'];
  function shareDlg(e) {
    if (e.type !== 'Shared') { infoDlg('Members', `<p>${e.type === 'Public' ? 'Every user of the tenant can use the Public environment.' : 'A private environment belongs to its author and can\'t be shared.'}</p>`); return; }
    const work = JSON.parse(JSON.stringify(e.share)); let gen = e.general; let genAuth = e.generalAuth.slice(); let err = '';
    const { d, close } = dialogShell('Share Environment with Members and Groups', 'xl');
    const tokens = (list, cls, i) => `<ui5-multi-combobox class="${cls}" data-i="${i}" placeholder="Select Authorizations">${AUTHS.map(a => `<ui5-mcb-item text="${a}" ${list.includes(a) ? 'selected' : ''}></ui5-mcb-item>`).join('')}</ui5-multi-combobox>`;
    const draw = () => {
      d.innerHTML = `<div class="ct-share"><ui5-message-strip design="Information" hide-close-button>Configure the IDS destination to use the value help. For more information, please check the reference guide.</ui5-message-strip>
        <div class="ct-shadd"><div><ui5-label show-colon>Type</ui5-label><ui5-select id="shType"><ui5-option>Users</ui5-option><ui5-option>User Groups</ui5-option></ui5-select></div>
          <div class="grow"><ui5-label show-colon>Share with</ui5-label><ui5-input id="shWho" placeholder="Enter an email address" ${err ? 'value-state="Negative"' : ''}>${err ? `<div slot="valueStateMessage">${esc(err)}</div>` : ''}</ui5-input></div>
          <div class="grow"><ui5-label show-colon>Authorization</ui5-label>${tokens([], 'shNew', -1)}</div><ui5-button id="shAdd" design="Emphasized">Add</ui5-button></div>
        <h4>General access</h4><div class="ct-shrow"><span><ui5-icon name="group"></ui5-icon><ui5-select id="shGen"><ui5-option ${gen === 'Restricted' ? 'selected' : ''}>Restricted</ui5-option><ui5-option ${gen === 'Everyone with access' ? 'selected' : ''}>Everyone with access</ui5-option></ui5-select></span>${gen === 'Restricted' ? '<span class="small muted">Only members below can use this environment.</span>' : tokens(genAuth, 'shGenA', -2)}<span></span></div>
        <h4>Members with access</h4>${work.map((m, i) => `<div class="ct-shrow"><span><ui5-icon name="${m.kind === 'Users' ? 'person-placeholder' : 'group'}"></ui5-icon>${esc(m.who)}</span>${tokens(m.auth, 'shA', i)}<ui5-button design="Transparent" icon="decline" tooltip="Remove" class="shDel" data-i="${i}" ${m.who === e.author ? 'disabled' : ''}></ui5-button></div>`).join('')}
        <p class="small muted">Monitor: view the environment and its projects. View Logs: execution logs (may hold sensitive data). Deploy: deploy and undeploy. Execute: start forms, processes and Joule skills. Administrate: add agents and resources, edit, share and delete. Supervise: process visibility dashboards.</p></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="shSave">Save</ui5-button><ui5-button design="Transparent" id="shCancel">Cancel</ui5-button></div>`;
      const sel = el => [...el.querySelectorAll('ui5-mcb-item')].filter(i => i.selected).map(i => i.text);
      $$('.shA', d).forEach(el => el.addEventListener('selection-change', () => { work[+el.dataset.i].auth = sel(el); }));
      $('.shGenA', d)?.addEventListener('selection-change', ev => { genAuth = sel(ev.target); });
      $('#shGen', d).addEventListener('change', ev => { gen = ev.target.value; draw(); });
      $$('.shDel', d).forEach(b => b.addEventListener('click', () => { work.splice(+b.dataset.i, 1); draw(); }));
      $('#shAdd', d).addEventListener('click', () => {
        const kind = $('#shType', d).value; const who = $('#shWho', d).value.trim(); const auth = sel($('.shNew', d));
        err = !who ? 'Enter a user or group' : kind === 'Users' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(who) ? 'Enter a valid e-mail address' : work.some(m => m.who === who) ? 'Already a member' : !auth.length ? 'Select at least one authorization' : (auth.includes('Administrate') && auth.includes('Execute')) ? 'Execute is not available together with Administrate' : '';
        if (!err) work.push({ kind, who, auth }); draw();
      });
      $('#shSave', d).addEventListener('click', () => { if (work.some(m => !m.auth.length)) { toast('Every member needs at least one authorization'); return; } Object.assign(e, { share: work, general: gen, generalAuth: genAuth, members: work.length, updated: Date.now() }); close(); commit('Environment shared'); });
      $('#shCancel', d).addEventListener('click', close);
    };
    draw();
  }
  const ETABS = ['Projects', 'Triggers', 'Automation Launchers', 'Agent Management', 'Alert Handlers', 'Variables', 'API Keys', 'Visibility Scenarios', 'Processes and Workflows', 'Joule'];
  function envDetail(id, tab) {
    const e = B().envs.find(x => x.id === id); if (!e) return wrap(illus('NoData', 'Environment not found', '', `<ui5-button data-cb="${cb(() => go(H('environments')))}">Environments</ui5-button>`));
    tab = ETABS.find(t => slug(t) === tab) || 'Projects';
    const dep = deployedIn(e);
    const headH = `${crumbs2({ label: 'Environments', href: H('environments') }, { label: e.name })}<div class="ct-ehead"><div>${envTag(e)}<div class="ct-emeta"><div><ui5-label show-colon>Last Updated</ui5-label><div>${fmt(e.updated)}</div></div><div><ui5-label show-colon>Author</ui5-label><div>${esc(e.author)}</div></div><div><ui5-label show-colon>Members</ui5-label><ui5-link data-cb="${cb(() => shareDlg(e))}">${e.share.length} member${e.share.length === 1 ? '' : 's'}</ui5-link></div><div><ui5-label show-colon>Identifier</ui5-label><div>${esc(e.ident)}</div></div><div><ui5-label show-colon>Description</ui5-label><div>${esc(e.desc || '')}</div></div></div></div>
      <div class="ct-eacts"><ui5-button ${e.type === 'Public' ? 'disabled' : ''} data-cb="${cb(() => envDlg(e))}">Edit</ui5-button><ui5-button ${e.type === 'Shared' ? '' : 'disabled'} data-cb="${cb(() => shareDlg(e))}">Share</ui5-button><ui5-button icon="delete" ${e.type === 'Public' ? 'disabled' : ''} data-cb="${cb(() => delEnv(e))}">Delete</ui5-button></div></div>
      <ui5-tabcontainer class="tabs ct-etabs" collapsed fixed>${ETABS.map(t => `<ui5-tab text="${t}" ${t === tab ? 'selected' : ''} data-href="${H('environments/' + e.id + '/' + slug(t))}"></ui5-tab>`).join('')}</ui5-tabcontainer>`;
    return wrap(headH + `<div class="ct-card">${(ENV_TAB[tab] || (() => ''))(e, dep)}</div>`, 'ct-env');
  }
  const procArts = dep => dep.flatMap(({ p, v }) => (p.artifacts || []).filter(a => a.kind === 'Process').map(a => ({ p, v, a })));
  const ENV_TAB = {
    Projects: (e, dep) => lhead(`Projects Deployed`, dep.filter(x => match('ep', x.p.name)).length, 'ep', '', { ph: 'Search Projects', sort: false }) + table([{ h: 'Name & Description', f: x => `<ui5-link data-cb="${cb(() => SB.open(x.p))}">${esc(x.p.name)}</ui5-link><div class="small">${esc(x.p.desc || '')}</div>` }, { h: 'Version', f: x => esc(x.v.v) }, { h: 'Version Annotation', f: x => esc(x.v.notes || '') },
      { h: '', w: '8rem', f: x => `<ui5-button design="Transparent" icon="undo" data-cb="${cb(() => confirmDlg('Undeploy', `Undeploy ${esc(x.p.name)} ${esc(x.v.v)} from ${esc(e.name)}? Running instances are not affected; triggers stop.`, () => { x.v.state = 'Released'; delete x.v.env; commit(`${x.p.name} undeployed`); }, 'Undeploy', true))}">Undeploy</ui5-button>` }], dep.filter(x => match('ep', x.p.name)), { empty: 'No projects are deployed in this environment. Deploy a released version from the project editor.' }),
    Triggers: (e, dep) => { const tr = procArts(dep).map(x => ({ ...x, t: x.a.trigger || 'Form', st: (e.trig = e.trig || {})[x.a.id] || 'Active' }));
      return lhead('Triggers', tr.length, null) + table([{ h: 'Trigger Name', f: x => `<b>${esc(x.a.name)} ${x.t === 'Form' ? 'form' : 'trigger'}</b>` }, { h: 'Type', f: x => esc(x.t === 'Form' ? 'Form' : x.t) }, { h: 'Project', f: x => esc(x.p.name) }, { h: 'Version', f: x => esc(x.v.v) }, { h: 'Status', f: x => badge(x.st, x.st === 'Active' ? 'ok' : '') },
        { h: 'Actions', w: '6rem', f: x => `<ui5-button design="Transparent" icon="overflow" tooltip="Actions" data-cb="${cb(el => showMenu(el, [{ label: x.st === 'Active' ? 'Deactivate' : 'Activate', fn: () => { e.trig[x.a.id] = x.st === 'Active' ? 'Inactive' : 'Active'; commit('Trigger ' + e.trig[x.a.id].toLowerCase()); } }, { label: 'Copy Form Link', icon: 'copy', disabled: x.t !== 'Form', fn: () => { copy(`${location.origin}/comsapspaprocessautomation.comsapspapmyprocesses/index.html#/form/${x.p.name}/${x.v.v}`); toast('Form link copied'); } }, { label: 'Run Now', icon: 'play', fn: () => { B().instances.unshift({ name: x.a.name, status: 'Running', env: e.name, started: Date.now(), by: ME() }); commit('Process instance started. See Monitoring.'); } }, { label: 'Activate Traces', fn: () => toast('Traces activated for 1 hour') }]))}"></ui5-button>` }], tr, { empty: 'No triggers. Deploy a process with a form, API or scheduled trigger.' }); },
    'Automation Launchers': e => lhead('Automation Launchers', 0, null) + illus('NoEntries', 'No automation launchers', 'Automation launchers appear here when you deploy an automation that has an automation launcher. Users start them from the Desktop Agent system tray.', '', 'Spot'),
    'Agent Management': e => { const l = e.agents.map(n => B().agents.find(a => a.id === n) || B().agentGroups.find(g => g.id === n)).filter(Boolean);
      return lhead('Agents', l.length, null, `<ui5-button design="Emphasized" data-cb="${cb(() => addAgentDlg(e))}">Add Agent</ui5-button>`) + table([{ h: 'Name', f: x => esc(x.machine || x.name) }, { h: 'Type', f: x => x.machine ? 'Agent' : `Agent group (${esc(x.type)})` }, { h: 'Status', f: x => x.status ? badge(x.status, x.status === 'Disconnected' ? 'err' : 'ok') : '-' }, { h: '', w: '4rem', f: x => `<ui5-button design="Transparent" icon="decline" tooltip="Remove" data-cb="${cb(() => { e.agents = e.agents.filter(n => n !== x.id); commit('Removed from environment'); })}"></ui5-button>` }], l, { empty: 'No agents. Add an agent or agent group so that automations in this environment can run.' }); },
    'Alert Handlers': e => lhead('Alert Handlers', e.alerts.length, null, `<ui5-button design="Emphasized" data-cb="${cb(() => alertDlg(e))}">Add Alert Handler</ui5-button>`) + table([{ h: 'Name', f: x => `<b>${esc(x.name)}</b>` }, { h: 'Event', f: x => esc(x.event) }, { h: 'Recipients', f: x => esc(x.to.join(', ')) }, { h: 'Language', f: x => esc(x.lang) }, { h: '', w: '4rem', f: x => `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { e.alerts = e.alerts.filter(y => y !== x); commit('Alert handler deleted'); })}"></ui5-button>` }], e.alerts, { empty: 'No alert handlers. Add one to get an e-mail when, for example, an agent disconnects.' }),
    Variables: (e, dep) => { const vars = dep.flatMap(({ p, v }) => (p.envVars || [{ name: 'approvalThreshold', type: 'number' }, { name: 'notifyEmail', type: 'string' }]).map(x => ({ ...x, p, v, key: p.id + ':' + x.name })));
      return lhead('Variables', vars.length, null) + table([{ h: 'Name', f: x => `<b>${esc(x.name)}</b>` }, { h: 'Type', f: x => esc(x.type) }, { h: 'Project', f: x => `${esc(x.p.name)} ${esc(x.v.v)}` }, { h: 'Value', f: x => { const val = (e.varVals || {})[x.key]; return val === undefined || val === '' ? '<span class="sb-err">No value</span>' : esc(val); } },
        { h: '', w: '4rem', f: x => `<ui5-button design="Transparent" icon="edit" tooltip="Edit" data-cb="${cb(() => form({ title: 'Edit Variable', size: 'sm', intro: `<b>"${esc(x.name)}"</b> in <b>"${esc(x.p.name)} ${esc(x.v.v)}"</b> · ${esc(x.type)}`, values: { v: (e.varVals || {})[x.key] || '' }, fields: [{ name: 'v', label: x.type, req: true, type: x.type === 'number' ? 'number' : 'text', validate: s => x.type === 'number' && isNaN(+s) ? 'Enter a number' : '' }], submit: 'Save', onSubmit: v => { (e.varVals = e.varVals || {})[x.key] = v.v; commit('Variable saved'); } }))}"></ui5-button>` }], vars, { empty: 'No variables. Environment variables of deployed projects show here so that you can set a value per environment.' }); },
    'API Keys': e => lhead('API Keys', e.apiKeys.length, null, `<ui5-button design="Emphasized" data-cb="${cb(() => apiKeyDlg([e]))}">Add API Key</ui5-button>`) + apiKeyTable(e.apiKeys, k => { e.apiKeys = e.apiKeys.filter(x => x !== k); }),
    'Visibility Scenarios': e => lhead('Visibility Scenarios', 0, null) + illus('NoEntries', 'No visibility scenarios', 'Deploy a project that contains a visibility scenario to track process performance here and in the Process Workspace.', '', 'Spot'),
    'Processes and Workflows': (e, dep) => { const l = procArts(dep);
      return lhead('Processes and Workflows', l.length, null) + table([{ h: 'Name', f: x => `<b>${esc(x.a.name)}</b><div class="small mono">${esc(x.p.name.toLowerCase())}.${esc(x.a.name.replace(/\W+/g, '').toLowerCase())}</div>` }, { h: 'Project', f: x => esc(x.p.name) }, { h: 'Version', f: x => esc(x.v.v) }, { h: 'Instances', f: x => B().instances.filter(i => i.name === x.a.name && i.env === e.name).length },
        { h: '', w: '10rem', f: x => `<ui5-button data-cb="${cb(() => startDlg(e, x))}">Start New Instance</ui5-button>` }], l, { empty: 'No process definitions deployed.' }); },
    Joule: (e, dep) => { const caps = dep.filter(x => x.p.type === 'Joule Agent and Skill');
      return `<ui5-message-strip design="Information" hide-close-button>Due to Joule Assistant access restrictions, some users may not have access to environment capabilities. <ui5-link href="https://help.sap.com/docs/joule-studio-classic" target="_blank">Learn more</ui5-link></ui5-message-strip>
        <div class="ct-lh"><h3>Joule Digital Assistant <ui5-tag design="Set2" color-scheme="10">${e.standalone ? 'Standalone' : 'Shared'}</ui5-tag></h3><span class="grow"></span><ui5-button design="Transparent" icon="show" data-cb="${cb(() => infoDlg('View Access', `<p>Users with the <b>Execute</b> or <b>Administrate</b> authorization in ${esc(e.name)} can use its capabilities in Joule:</p><ul>${e.share.filter(m => m.auth.includes('Execute') || m.auth.includes('Administrate')).map(m => `<li>${esc(m.who)} (${esc(m.kind)})</li>`).join('') || '<li>Nobody yet</li>'}</ul>`))}">View Access</ui5-button><ui5-button data-cb="${cb(() => go('#/joule'))}">Launch</ui5-button><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => render())}"></ui5-button><ui5-button design="Transparent" icon="action-settings" tooltip="Joule Settings" data-cb="${cb(() => form({ title: 'Joule Settings', size: 'sm', intro: 'Selecting this option deploys the environment\'s capabilities to Joule shared assistant, making them available to users who have "Execute" or "Administrator" rights for this environment.', values: { s: e.jouleShare }, fields: [{ name: 's', label: 'Share Environment Capabilities', type: 'switch' }], submit: 'Apply', onSubmit: v => { e.jouleShare = v.s; commit('Joule settings applied'); } }))}"></ui5-button></div>` +
        table([{ h: 'Environment Capabilities', f: x => esc(x.p.name) }, { h: 'Version', f: x => esc(x.v.v) }, { h: '', w: '6rem', f: x => `<ui5-button design="Transparent" icon="download" data-cb="${cb(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ capability: x.p.name, version: x.v.v, artifacts: x.p.artifacts }, null, 2)])); a.download = `${x.p.name}_${x.v.v}.zip`; a.click(); })}">.zip</ui5-button>` }], caps, { empty: 'No Data' }) +
        `<div class="ct-lh"><h3>Orchestration</h3><span class="grow"></span><ui5-button design="Transparent" id="orchSave" data-cb="${cb(() => { e.orch = $('#orchSel').value; commit('Orchestration configuration saved'); })}">Save</ui5-button></div><div class="ct-form"><ui5-label show-colon>Configuration</ui5-label><ui5-select id="orchSel">${['SAP Default Configuration', ...B().orchProfiles.map(o => o.name)].map(o => `<ui5-option ${o === e.orch ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select></div>`; },
  };
  function startDlg(e, x) {
    const { d, close } = dialogShell('Start New Instance', 'wide');
    d.innerHTML = `<p>Enter the JSON context with which to start the new instance:</p><ui5-textarea id="snCtx" rows="10" value="${esc(JSON.stringify({ requester: ME(), amount: 1200 }, null, 2))}"></ui5-textarea><div id="snErr" class="sb-err"></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="sn1">Start New Instance</ui5-button><ui5-button design="Transparent" id="sn2">Start New Instance and Close</ui5-button><ui5-button design="Transparent" id="sn3">Close</ui5-button></div>`;
    const start = () => { try { JSON.parse($('#snCtx', d).value); } catch (err) { $('#snErr', d).textContent = 'The context is not valid JSON: ' + err.message; return false; } B().instances.unshift({ name: x.a.name, status: 'Running', env: e.name, started: Date.now(), by: ME() }); save(); toast('Instance started'); return true; };
    $('#sn1', d).addEventListener('click', start); $('#sn2', d).addEventListener('click', () => { if (start()) { close(); render(); } }); $('#sn3', d).addEventListener('click', () => { close(); render(); });
  }
  function addAgentDlg(e) {
    let tab = 'Agents'; let pick = null;
    const { d, close } = dialogShell('Add agent', 'wide');
    const draw = () => {
      const list = tab === 'Agents' ? B().agents.filter(a => !e.agents.includes(a.id)) : B().agentGroups.filter(g => !e.agents.includes(g.id));
      d.innerHTML = `<ui5-tabcontainer collapsed fixed id="aaTabs"><ui5-tab text="Agents" ${tab === 'Agents' ? 'selected' : ''}></ui5-tab><ui5-tab text="Agent groups" ${tab !== 'Agents' ? 'selected' : ''}></ui5-tab></ui5-tabcontainer>
        <p class="small">${tab === 'Agents' ? 'Select a registered agent.' : 'Agent groups allow you to organize your agents in a parent-child relationship.'}</p>
        <div class="sb-vt">${list.length ? list.map(x => `<div class="sb-vrow d ${pick === x.id ? 'sel' : ''}"><ui5-radio-button name="aaPick" data-id="${x.id}" ${pick === x.id ? 'checked' : ''}></ui5-radio-button><span>${esc(x.machine || x.name)}</span><span class="muted">${x.machine ? esc(x.login + ' · ' + x.status) : esc(x.type + ' group · ' + x.nodes.length + ' node(s)')}</span></div>`).join('') : '<div class="sb-none">Nothing left to add.</div>'}</div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="aaAdd" ${pick ? '' : 'disabled'}>${tab === 'Agents' ? 'Add agent' : 'Add agent group node'}</ui5-button><ui5-button design="Transparent" id="aaCancel">Cancel</ui5-button></div>`;
      $('#aaTabs', d).addEventListener('tab-select', ev => { tab = ev.detail.tab.text === 'Agents' ? 'Agents' : 'Groups'; pick = null; draw(); });
      $$('ui5-radio-button', d).forEach(r => r.addEventListener('change', () => { pick = r.dataset.id; draw(); }));
      $('#aaAdd', d).addEventListener('click', () => { e.agents.push(pick); close(); commit('Added to environment'); }); $('#aaCancel', d).addEventListener('click', close);
    };
    draw();
  }
  function alertDlg(e) {
    form({ title: 'Add Alert Handler', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'event', label: 'Event', type: 'select', req: true, value: 'Agent Disconnected', options: ['Agent Disconnected', 'Job Failed', 'Job Canceled', 'Process Instance Erroneous', 'Trigger Failed'] },
      { name: 'to', label: 'Recipients', req: true, placeholder: 'mail1@example.com; mail2@example.com', validate: x => x.split(/[;,]\s*/).filter(Boolean).every(m => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) ? '' : 'Enter e-mail addresses separated by ;' }, { name: 'lang', label: 'Language', type: 'select', value: 'English', options: ['English', 'German', 'French', 'Spanish', 'Japanese'] },
      { name: 'delay', label: 'Wait before alerting (minutes)', type: 'number', value: 5, show: v => v.event === 'Agent Disconnected' }], submit: 'Add',
    onSubmit: v => { e.alerts.push({ name: v.name, event: v.event, to: v.to.split(/[;,]\s*/).filter(Boolean), lang: v.lang, delay: v.delay }); commit('Alert handler added'); } });
  }
  const SCOPES = [['trigger_read', 'Read access to API triggers and jobs'], ['trigger_execute', 'Execute API triggers'], ['processes_read', 'Read process and workflow instances'], ['processes_execute', 'Start and manage process instances'], ['tasks_read', 'Read user tasks'], ['decision_execute', 'Execute decisions']];
  function apiKeyDlg(envs) {
    form({ title: 'Add API Key', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'desc', label: 'Description' }, ...(envs.length > 1 ? [{ name: 'envs', label: 'Environments', type: 'checks', req: true, options: envs.map(x => ({ v: x.id, l: x.name })) }] : []),
      { name: 'scopes', label: 'Scopes', type: 'checks', req: true, value: ['trigger_read', 'trigger_execute'], options: SCOPES.map(([s, d]) => ({ v: s, l: s, d })) }], submit: 'Add',
    onSubmit: v => { const key = Array.from({ length: 32 }, () => 'abcdef0123456789'[Math.floor(Math.random() * 16)]).join(''); const targets = envs.length > 1 ? envs.filter(x => v.envs.includes(x.id)) : envs;
      targets.forEach(x => x.apiKeys.push({ name: v.name, desc: v.desc, scopes: v.scopes, at: Date.now(), hint: key.slice(-4) })); save(); render();
      infoDlg('API Key Created', `<ui5-message-strip design="Critical" hide-close-button>Copy the API key now. You can't see it again after closing this dialog.</ui5-message-strip><p class="mono" style="word-break:break-all">${key}</p><p class="small">Send it in the HTTP header <span class="mono">api-key</span>, or as the destination property <span class="mono">URL.headers.api-key</span>.</p>`); } });
  }
  const apiKeyTable = (l, del) => table([{ h: 'Name', f: k => `<b>${esc(k.name)}</b><div class="small">${esc(k.desc || '')}</div>` }, { h: 'Key', f: k => `<span class="mono">••••••••${esc(k.hint)}</span>` }, { h: 'Scopes', f: k => esc(k.scopes.join(', ')) }, { h: 'Created On', f: k => fmt(k.at) }, { h: '', w: '4rem', f: k => `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => confirmDlg('Delete API Key', `Delete ${esc(k.name)}? Calls that use it stop working.`, () => { del(k); commit('API key deleted'); }, 'Delete', true))}"></ui5-button>` }], l, { empty: 'No API keys' });

  /* ---------- Generative AI, AI Agent Builder ---------- */
  function genAI() {
    const g = B().genAI;
    return wrap(crumbs2({ label: 'Generative AI' }) + learn('Turns the generative AI features of SAP Build on or off for the whole tenant: create and summarize processes from a description, AI-generated forms and decisions, and AI-driven UI generation in SAP Build Apps. Joule in the editors needs it.', 'docs') +
      `<div class="ct-card ct-form"><h3>Generative AI</h3><div class="ct-sw"><ui5-switch ${g.on ? 'checked' : ''} data-chg="${cb(el => { if (el.checked) { el.checked = false; termsDlg('AI Usage Terms and Conditions', () => { g.on = true; g.accepted = Date.now(); commit('Generative AI enabled'); }); } else { g.on = false; commit('Generative AI disabled'); } })}"></ui5-switch><div><b>Enable Generative AI</b><div class="small muted">${g.on ? `Enabled. Terms accepted on ${fmt(g.accepted)}.` : 'Disabled for this tenant.'}</div></div></div>
      <ul class="small">${['Automatically create and summarize complex business processes', 'Use AI to analyze data and generate informed decisions', 'Streamline your data collection with AI-generated forms', 'Elevate your app development process with AI-driven UI generation'].map(x => `<li>${x}</li>`).join('')}</ul></div>`);
  }
  function termsDlg(title, onOk) {
    const { d, close } = dialogShell(title, 'wide');
    d.innerHTML = `<div class="small" style="max-height:16rem;overflow:auto;line-height:1.5"><p>The generative AI features use large language models. Outputs can be inaccurate; review them before you use them. Do not enter personal data or confidential information in prompts unless your organization allows it. Prompts and outputs are not used to train models.</p><p>An administrator who turns the features on accepts these terms for every user of the tenant. The features can be turned off at any time in the Control Tower.</p></div><ui5-checkbox id="tAcc" text="I have read and accept the terms and conditions"></ui5-checkbox>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="tOk" disabled>Accept</ui5-button><ui5-button design="Transparent" id="tNo">Cancel</ui5-button></div>`;
    $('#tAcc', d).addEventListener('change', ev => { $('#tOk', d).disabled = !ev.target.checked; });
    $('#tOk', d).addEventListener('click', () => { close(); onOk(); }); $('#tNo', d).addEventListener('click', () => { close(); render(); });
  }
  function agentBuilder() {
    const a = B().agentBuilder;
    return wrap(crumbs2({ label: 'AI Agent Builder Activation' }) + learn('Activates the AI agent builder of Joule Studio, classic edition in this tenant, so that projects of type Joule Agent and Skill can contain <b>Joule agents</b> (an LLM with instructions and tools) besides skills. Agents use generative AI hub models through the Joule service and count against your Joule quota.', 'guess') +
      `<div class="ct-card ct-form"><h3>AI Agent Builder Activation</h3><div class="ct-sw"><ui5-switch ${a.on ? 'checked' : ''} data-chg="${cb(el => { if (el.checked) { el.checked = false; termsDlg('AI Agent Builder Terms', () => { a.on = true; a.at = Date.now(); commit('AI agent builder activated'); }); } else { a.on = false; commit('AI agent builder deactivated'); } })}"></ui5-switch><div><b>Activate AI Agent Builder</b><div class="small muted">${a.on ? 'Active since ' + fmt(a.at) + '. Create agents with Create → Joule Agent in a Joule project.' : 'Not active. Joule projects can contain skills only.'}</div></div></div></div>`);
  }

  /* ---------- Destinations ---------- */
  function dests() {
    const l = sorted(B().dests.filter(d => match('dest', d.name)), d => d.name.toLowerCase()); const btp = (sa() && sa().dests) || [];
    return wrap(crumbs2({ label: 'Destinations' }) + learn('Destinations are created in the BTP cockpit (subaccount Build-Dev → Connectivity → Destinations). <b>Add</b> them here so SAP Build projects can use them, and choose which environments may use each one. A destination deleted in the cockpit shows a warning.', 'docs') +
      `<div class="ct-card">${lhead('Destinations', l.length, 'dest', `<ui5-button design="Emphasized" data-cb="${cb(() => addDestWiz())}">Add</ui5-button><ui5-button data-cb="${cb(() => go('#/cockpit/sa/sa-build/destinations'))}">Open in BTP Cockpit</ui5-button>`)}` +
      table([{ h: 'Name & Description', f: d => { const b = btp.find(x => x.name === d.name); return `<b>${esc(d.name)}</b>${b ? `<div class="small">${esc(b.desc || '')}</div>` : (d.joule ? '<div class="small">Joule destination</div>' : `<div class="small sb-err"><ui5-icon name="alert" style="width:.75rem"></ui5-icon> Deleted from the SAP BTP subaccount</div>`)}`; } },
        { h: 'Destination Type', f: d => esc((btp.find(x => x.name === d.name) || {}).type || (d.joule ? 'Joule' : '-')) }, { h: 'Authentication Type', f: d => esc((btp.find(x => x.name === d.name) || {}).auth || '-') },
        { h: 'Environments', f: d => `<ui5-link data-cb="${cb(el => envPop(el, d))}">${d.envs.includes('All Environments') ? 'All Environments' : d.envs.length + ' Environment' + (d.envs.length === 1 ? '' : 's')}</ui5-link>` },
        { h: 'Actions', w: '6rem', f: d => `<ui5-button design="Transparent" icon="overflow" tooltip="Actions" data-cb="${cb(el => showMenu(el, [{ label: 'Associate Environments', fn: () => addDestWiz(d) }, { label: 'Remove', icon: 'delete', fn: () => confirmDlg('Remove Destination', `Remove ${esc(d.name)} from SAP Build? Projects that use it can't call the system any more. The destination stays in the BTP cockpit.`, () => { B().dests = B().dests.filter(x => x !== d); commit('Destination removed'); }, 'Remove', true) }]))}"></ui5-button>` }],
      l, { empty: illus('NoSearchResults', 'No results found', 'The list is empty. Modify your search or filter preferences to find the project you\'re looking for.', '', 'Spot') }) + '</div>');
  }
  function envPop(el, d) {
    const pop = document.createElement('ui5-popover'); pop.headerText = 'Environments';
    pop.innerHTML = `<div style="padding:.5rem 1rem;min-width:12rem">${(d.envs.includes('All Environments') ? B().envs.map(e => e.name) : d.envs).map(n => `<div style="padding:.25rem 0">${esc(n)}</div>`).join('')}</div>`;
    pop.addEventListener('close', () => pop.remove()); document.body.appendChild(pop); pop.opener = el; pop.open = true;
  }
  function addDestWiz(edit) {
    const btp = ((sa() && sa().dests) || []).filter(x => edit || !B().dests.some(y => y.name === x.name));
    const v = { name: edit ? edit.name : '', joule: '', useJoule: false, auth: '', type: '', q: '', mode: edit && !edit.envs.includes('All Environments') ? 'some' : 'all', envs: edit && !edit.envs.includes('All Environments') ? edit.envs.slice() : [], eq: '', onlySel: false };
    let at = edit ? 1 : 0;
    const { d, close } = dialogShell('Add Destination', 'xl'); d.classList.add('sb-cp'); d.removeAttribute('header-text');
    const draw = () => {
      const list = btp.filter(x => (!v.auth || x.auth === v.auth) && (!v.type || x.type === v.type) && (!v.q || x.name.toLowerCase().includes(v.q.toLowerCase())));
      const envs = B().envs.filter(e => (!v.eq || e.name.toLowerCase().includes(v.eq.toLowerCase())) && (!v.onlySel || v.envs.includes(e.name)));
      const steps = ['Select Destination', 'Associate Environments'];
      d.innerHTML = `<div class="sb-cphead"><h2>Add Destination</h2><div class="sb-steps">${steps.map((s, i) => `<div class="sb-step ${i === at ? 'cur' : ''} ${i <= at ? 'done' : ''}"><span class="sb-sn">${i + 1}</span><span class="sb-sl">${s}</span></div>${i === 0 ? `<span class="sb-sline ${at ? 'on' : ''}"></span>` : ''}`).join('')}</div></div>
        <div class="sb-cpbody"><div class="sb-cpcard">${at === 0 ? `<h3>1. Select Destination</h3><p>Choose the relevant destination from the list.</p>
          <div class="ct-dfil"><div><ui5-label show-colon>Authentication Type</ui5-label><ui5-select id="adAuth"><ui5-option value="">Select</ui5-option>${[...new Set(btp.map(x => x.auth))].map(a => `<ui5-option value="${a}" ${v.auth === a ? 'selected' : ''}>${a}</ui5-option>`).join('')}</ui5-select></div><div><ui5-label show-colon>Destination Type</ui5-label><ui5-select id="adType"><ui5-option value="">Select</ui5-option>${[...new Set(btp.map(x => x.type))].map(a => `<ui5-option value="${a}" ${v.type === a ? 'selected' : ''}>${a}</ui5-option>`).join('')}</ui5-select></div><ui5-input id="adQ" placeholder="Search" value="${esc(v.q)}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
          <h4 class="ct-dh">Destinations (${list.length})</h4>${list.map(x => `<div class="ct-drow"><ui5-radio-button name="adPick" value="${esc(x.name)}" ${v.name === x.name && !v.useJoule ? 'checked' : ''}></ui5-radio-button><div><div>${esc(x.name)} <span class="ct-chip">${esc(x.type)}</span> <span class="ct-chip">${esc(x.auth)}</span></div><div class="small muted">${esc(x.url)}</div></div></div>`).join('') || '<div class="sb-none">No destinations found. Create one in the BTP cockpit first.</div>'}
          <div class="ct-joule"><ui5-checkbox id="adUseJ" text="Add a Joule Destination" ${v.useJoule ? 'checked' : ''}></ui5-checkbox>${v.useJoule ? `<ui5-input id="adJ" placeholder="Joule destination name" value="${esc(v.joule)}"></ui5-input><div class="small muted">Only checked when you deploy. Use it to call Joule skills and agents of another Joule runtime tenant.</div>` : ''}</div>`
        : `<h3>2. Associate Environments</h3><p>Choose an environment that meets your destination requirements.</p>
          <ui5-radio-button name="adMode" value="all" text="All Environments" ${v.mode === 'all' ? 'checked' : ''}></ui5-radio-button><br><ui5-radio-button name="adMode" value="some" text="Specific Environments" ${v.mode === 'some' ? 'checked' : ''}></ui5-radio-button>
          <div class="ct-lh"><h4>Environments (${envs.length})</h4><span class="grow"></span><ui5-input id="adEq" placeholder="Search" value="${esc(v.eq)}" ${v.mode === 'all' ? 'disabled' : ''}><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-link id="adSel" ${v.mode === 'all' ? 'disabled' : ''}>${v.onlySel ? 'Show All' : 'Show Selected'}</ui5-link></div>
          ${envs.map(e => `<div><ui5-checkbox class="adEnv" data-n="${esc(e.name)}" text="${esc(e.name)}" ${v.mode === 'all' ? 'disabled' : ''} ${v.envs.includes(e.name) ? 'checked' : ''}></ui5-checkbox></div>`).join('')}`}</div></div>
        <div slot="footer" class="dlg-foot sb-cpfoot">${at ? (edit ? '' : '<ui5-button design="Transparent" id="adPrev">Previous</ui5-button>') + `<ui5-button design="Emphasized" id="adDo" ${v.mode === 'some' && !v.envs.length ? 'disabled' : ''}>${edit ? 'Save' : 'Add Destination'}</ui5-button>` : `<ui5-button design="Emphasized" id="adNext" ${(v.useJoule ? v.joule.trim() : v.name) ? '' : 'disabled'}>Next</ui5-button>`}<ui5-button design="Transparent" id="adCancel">Cancel</ui5-button></div>`;
      $('#adAuth', d)?.addEventListener('change', ev => { v.auth = ev.target.value; draw(); }); $('#adType', d)?.addEventListener('change', ev => { v.type = ev.target.value; draw(); });
      $('#adQ', d)?.addEventListener('change', ev => { v.q = ev.target.value; draw(); });
      $$('ui5-radio-button[name=adPick]', d).forEach(r => r.addEventListener('change', () => { v.name = r.value; v.useJoule = false; draw(); }));
      $('#adUseJ', d)?.addEventListener('change', ev => { v.useJoule = ev.target.checked; draw(); });
      $('#adJ', d)?.addEventListener('input', ev => { v.joule = ev.target.value; $('#adNext', d).disabled = !v.joule.trim(); });
      $$('ui5-radio-button[name=adMode]', d).forEach(r => r.addEventListener('change', () => { v.mode = r.value; draw(); }));
      $('#adEq', d)?.addEventListener('change', ev => { v.eq = ev.target.value; draw(); }); $('#adSel', d)?.addEventListener('click', () => { v.onlySel = !v.onlySel; draw(); });
      $$('.adEnv', d).forEach(c => c.addEventListener('change', () => { const n = c.dataset.n; v.envs = c.checked ? [...v.envs, n] : v.envs.filter(x => x !== n); draw(); }));
      $('#adNext', d)?.addEventListener('click', () => { if (v.useJoule && B().dests.some(x => x.name === v.joule.trim())) { toast('This destination is already added'); return; } at = 1; draw(); });
      $('#adPrev', d)?.addEventListener('click', () => { at = 0; draw(); }); $('#adCancel', d).addEventListener('click', close);
      $('#adDo', d)?.addEventListener('click', () => { const envs = v.mode === 'all' ? ['All Environments'] : v.envs; if (edit) edit.envs = envs; else B().dests.push({ name: v.useJoule ? v.joule.trim() : v.name, envs, joule: v.useJoule }); close(); commit(edit ? 'Environments updated' : 'Destination added'); });
    };
    draw();
  }

  /* ---------- Mail Server, SAP Cloud ALM, External Authentication ---------- */
  function destPage(title, destName, intro, body) {
    const dd = ((sa() && sa().dests) || []).find(x => x.name === destName || (destName === 'sap_process_automation_mail' && x.name === 'bpmworkflowruntime_mail'));
    return wrap(crumbs2({ label: title }) + learn(intro, 'docs') + `<div class="ct-card ct-form"><h3>${esc(title)}</h3>` + (dd ? `<div class="ct-kv">${kv([['Destination', `<span class="mono">${esc(dd.name)}</span>`], ['URL', esc(dd.url)], ['Authentication', esc(dd.auth)]])}</div>${body(dd)}`
      : illus('NoData', `Destination ${destName} not found`, `Create it in the BTP cockpit: subaccount Build-Dev → Connectivity → Destinations → Create. Then come back here.`, `<ui5-button design="Emphasized" data-cb="${cb(() => go('#/cockpit/sa/sa-build/destinations'))}">Open in BTP Cockpit</ui5-button>`, 'Spot')) + '</div>');
  }
  const mailServer = () => destPage('Mail Server', 'sap_process_automation_mail', 'SAP Build Process Automation sends e-mails (notifications, alert handlers, e-mail steps in processes) through an SMTP server described by the BTP destination <b>sap_process_automation_mail</b> (Type MAIL, mail.smtp.host, mail.smtp.port 587 with STARTTLS, mail.user, mail.password or OAuth2). If an older <b>bpmworkflowruntime_mail</b> destination exists, it wins.', dd => `<ui5-label required show-colon>Send a test e-mail to</ui5-label><div class="row"><ui5-input id="msTo" value="${esc(ME())}"></ui5-input><ui5-button data-cb="${cb(() => { const to = $('#msTo').value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) { toast('Enter a valid e-mail address'); return; } const port = (dd.props || []).find(p => p.k === 'mail.smtp.port'); if (port && port.v !== '587') { B().mail.tested = { at: Date.now(), ok: false, msg: `Port ${port.v} is not supported. Use 587 with STARTTLS.` }; } else B().mail.tested = { at: Date.now(), ok: true, msg: `Test e-mail sent to ${to}` }; commit(); })}">Send Test E-Mail</ui5-button></div>${B().mail.tested ? `<ui5-message-strip design="${B().mail.tested.ok ? 'Positive' : 'Negative'}" hide-close-button>${esc(B().mail.tested.msg)} (${fmt(B().mail.tested.at)})</ui5-message-strip>` : ''}`);
  const cloudAlm = () => destPage('SAP Cloud ALM', 'sap_process_automation_cloud_alm', 'SAP Build Process Automation can send monitoring data (job and process status, alerts) to SAP Cloud ALM through the BTP destination <b>sap_process_automation_cloud_alm</b> (URL from the SAP Cloud ALM service key, OAuth2ClientCredentials, token URL ending in /oauth/token).', () => `<div class="ct-sw"><ui5-switch ${B().alm.on ? 'checked' : ''} data-chg="${cb(el => { B().alm.on = el.checked; commit(el.checked ? 'Monitoring data is sent to SAP Cloud ALM' : 'SAP Cloud ALM integration off'); })}"></ui5-switch><div><b>Send monitoring data to SAP Cloud ALM</b><div class="small muted">Automation jobs, process instances and alerts appear in SAP Cloud ALM Integration & Exception Monitoring.</div></div></div>`);
  function extAuth() {
    const l = B().extAuth;
    return wrap(crumbs2({ label: 'External Authentication' }) + learn('External authentications let automations sign in to Microsoft 365 (Outlook, Excel, SharePoint through the Microsoft 365 SDK). Register an Azure application first and use its client ID, client secret and tenant ID. Then register the authentication on each Desktop Agent.', 'docs') +
      `<div class="ct-card">${lhead('External Authentication', l.length, null, `<ui5-button design="Emphasized" data-cb="${cb(() => form({ title: 'Create Authentication', fields: [{ name: 'prov', label: 'Provider', type: 'select', value: 'Microsoft 365', options: ['Microsoft 365'] }, { name: 'name', label: 'Name', req: true, validate: x => l.some(a => a.name === x) ? 'This name is used' : '' }, { name: 'desc', label: 'Description' }, { name: 'cid', label: 'Client ID', req: true, validate: x => /^[0-9a-f-]{36}$/i.test(x) ? '' : 'Enter the Application (client) ID, a GUID' }, { name: 'sec', label: 'Client Secret', type: 'password', req: true }, { name: 'tid', label: 'Tenant ID', req: true, validate: x => /^[0-9a-f-]{36}$/i.test(x) ? '' : 'Enter the Directory (tenant) ID, a GUID' }, { name: 'scope', label: 'Scope', type: 'checks', req: true, value: ['Mail.ReadWrite'], options: ['Mail.ReadWrite', 'Mail.Send', 'Files.ReadWrite.All', 'Sites.ReadWrite.All', 'Calendars.ReadWrite', 'User.Read'] }], submit: 'Create', onSubmit: v => { l.push({ name: v.name, desc: v.desc, prov: v.prov, cid: v.cid, tid: v.tid, scope: v.scope, at: Date.now() }); commit('Authentication created'); } }))}">Create New Authentication</ui5-button>`, { sort: false })}` +
      table([{ h: 'Name', f: a => `<b>${esc(a.name)}</b><div class="small">${esc(a.desc || '')}</div>` }, { h: 'Provider', f: a => esc(a.prov) }, { h: 'Client ID', f: a => `<span class="mono">${esc(a.cid)}</span>` }, { h: 'Scope', f: a => esc(a.scope.join(', ')) }, { h: 'Created On', f: a => fmt(a.at) }, { h: '', w: '4rem', f: a => `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => confirmDlg('Delete Authentication', `Delete ${esc(a.name)}?`, () => { B().extAuth = l.filter(x => x !== a); commit('Deleted'); }, 'Delete', true))}"></ui5-button>` }], l, { empty: 'No external authentications' }) + '</div>');
  }

  /* ---------- Agents ---------- */
  function agents(id) {
    if (id) return agentDetail(id);
    const f = U.af = U.af || {};
    const l = B().agents.filter(a => (!f.login || a.login.includes(f.login)) && (!f.machine || a.machine.toLowerCase().includes(f.machine.toLowerCase())) && (!f.status || a.status === f.status) && (!f.project || (a.project || '').toLowerCase().includes(f.project.toLowerCase())) && (!f.attr || a.attrs.some(x => x.v === f.attr)));
    const inp = (k, lab) => `<div><ui5-label show-colon>${lab}</ui5-label><ui5-input placeholder="Search..." value="${esc(f[k] || '')}" data-chg="${cb(el => { f[k] = el.value; render(); })}"></ui5-input></div>`;
    return wrap(crumbs2({ label: 'Agents' }) + learn('Desktop Agents run automations on Windows or macOS machines. Install Desktop Agent 3, then register it with this tenant (the tenant URL, or a mass registration). Statuses: Disconnected, Preparing, Idle (no project loaded), Starting, Ready, Paused, Running, Busy. Attended agents run while a user is logged in; Unattended agents run in the background.', 'docs') +
      `<div class="ct-card">${lhead('Agents', null, null, `<ui5-button design="Emphasized" data-cb="${cb(registerDlg)}">Register new agent</ui5-button>`, { sort: false })}<div class="ct-afil">${inp('login', 'Login')}${inp('machine', 'Machine')}<div><ui5-label show-colon>Status</ui5-label><ui5-select data-chg="${cb(el => { f.status = el.value; render(); })}"><ui5-option value="">Select...</ui5-option>${['Disconnected', 'Idle', 'Ready', 'Running', 'Busy'].map(s => `<ui5-option value="${s}" ${f.status === s ? 'selected' : ''}>${s}</ui5-option>`).join('')}</ui5-select></div>${inp('project', 'Project')}<div><ui5-label show-colon>Attributes</ui5-label><ui5-select data-chg="${cb(el => { f.attr = el.value; render(); })}"><ui5-option value="">Search...</ui5-option>${B().attrs.flatMap(a => a.values.map(x => `<ui5-option value="${esc(x)}" ${f.attr === x ? 'selected' : ''}>${esc(a.name)}: ${esc(x)}</ui5-option>`)).join('')}</ui5-select></div></div>
      <div class="ct-lh"><h4>Items (${l.length})</h4></div>` +
      table([{ h: 'Machine', f: a => `<ui5-link data-cb="${cb(() => go(H('agents/' + a.id)))}">${esc(a.alias || a.machine)}</ui5-link>${a.alias ? `<div class="small muted">${esc(a.machine)}</div>` : ''}` }, { h: 'Login', f: a => esc(a.login) }, { h: 'Status', f: a => badge(a.status, a.status === 'Disconnected' ? 'err' : a.status === 'Running' ? 'warn' : 'ok') }, { h: 'Attributes', f: a => `<ui5-icon name="tag" style="width:.875rem"></ui5-icon> ${a.attrs.length}` }, { h: 'Mode', f: a => esc(a.mode) }, { h: 'Version', f: a => esc(a.version) }, { h: 'Project', f: a => esc(a.project || '-') }, { h: 'Owner', f: a => esc(a.owner === ME() ? 'Me' : a.owner) }, { h: 'Shared', f: a => a.shared ? 'Yes' : 'No' }, { h: 'Last updated', f: a => fmt(a.updated) }],
      l, { onRow: a => go(H('agents/' + a.id)), empty: 'No agents registered. Install the Desktop Agent and register it.' }) + '</div>');
  }
  function registerDlg() {
    const url = 'https://acme-build-dev-p9q8.eu10.build.cloud.sap/';
    infoDlg('Register new agent', `<ol class="small" style="line-height:1.7"><li>Download Desktop Agent 3 from the SAP Software Center and install it.</li><li>Open the agent from the system tray and choose <b>Register</b>.</li><li>Enter this tenant URL: <span class="mono">${url}</span> <ui5-button design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => { copy(url); toast('Tenant URL copied'); })}"></ui5-button></li><li>Sign in with your SAP Build user. The agent then appears in this list.</li></ol>
      <ui5-button data-cb="${cb(() => { B().agents.push({ id: uid('ag'), machine: 'DESKTOP-' + Math.random().toString(36).slice(2, 8).toUpperCase(), alias: '', login: S.me.email.split('@')[0], status: 'Idle', attrs: [], mode: 'Attended', version: B().agentUpdate.current, project: '', owner: ME(), shared: false, updated: Date.now(), events: [{ name: 'Registered', at: Date.now() }] }); $$('ui5-dialog').forEach(x => { x.open = false; }); commit('Agent registered'); })}">Simulate: register this browser's machine</ui5-button>`);
  }
  function agentDetail(id) {
    const a = B().agents.find(x => x.id === id); if (!a) return wrap(illus('NoData', 'Agent not found'));
    const tab = U.agTab || 'Events';
    const ev = [{ name: 'Change status', at: a.updated, info: `Preparing → ${a.status}` }, { name: a.status === 'Disconnected' ? 'Disconnected' : 'Connected', at: a.updated - 6e4, info: 'No value' }, ...(a.events || [])];
    return wrap(crumbs2({ label: 'Agents', href: H('agents') }, { label: a.alias || a.machine }) + `<div class="ct-card"><div class="ct-lh"><h2>${esc(a.alias || a.machine)}</h2><span class="grow"></span>
      <ui5-button icon="connected" ${a.status === 'Disconnected' ? '' : 'disabled'} data-cb="${cb(() => { a.status = 'Idle'; a.updated = Date.now(); commit('Agent reconnected'); })}">Reconnect</ui5-button><ui5-button icon="share-2" data-cb="${cb(() => { a.shared = !a.shared; commit(a.shared ? 'Agent shared with the agent group' : 'Agent no longer shared'); })}">${a.shared ? 'Unshare' : 'Share'}</ui5-button>
      <ui5-button icon="tag" data-cb="${cb(() => attrsDlg(a))}">Manage Attributes</ui5-button><ui5-button icon="refresh" data-cb="${cb(() => render())}">Refresh</ui5-button><ui5-button design="Transparent" icon="overflow" tooltip="More Actions" data-cb="${cb(el => showMenu(el, [{ label: 'Inventory', fn: () => infoDlg('Inventory', `<pre class="small">${esc(JSON.stringify({ agent: { version: a.version, mode: a.mode, state: a.status, project: a.project || null }, desktop: { os: 'Windows 11 Enterprise 23H2', machine: a.machine, user: a.login }, office: { version: 'Microsoft 365 Apps 2408' }, browsers: { chrome: '131.0', edge: '131.0' }, antivirus: 'Microsoft Defender', node: '20.18.0' }, null, 2))}</pre><ui5-button data-cb="${cb(() => { copy(JSON.stringify(a)); toast('Copied'); })}">Copy information</ui5-button>`) }, { label: 'Unregister', icon: 'delete', fn: () => confirmDlg('Unregister Agent', `Unregister ${esc(a.machine)}?`, () => { B().agents = B().agents.filter(x => x !== a); go(H('agents')); commit('Agent unregistered'); }, 'Unregister', true) }]))}"></ui5-button></div>
      <div class="ct-emeta">${[['Version', a.version], ['Mode', a.mode], ['Status', badge(a.status, a.status === 'Disconnected' ? 'err' : 'ok')], ['Owner', esc(a.owner)], ['Matching attributes', a.attrs.map(x => `${esc(x.k)}: ${esc(x.v)}`).join('<br>') || '-']].map(([k, v]) => `<div><ui5-label show-colon>${k}</ui5-label><div>${k === 'Status' || k === 'Matching attributes' ? v : esc(v)}</div></div>`).join('')}</div>
      <h4>Available projects (${a.project ? 1 : 0})</h4>${table([{ h: 'Name', f: x => esc(x) }, { h: 'Version', f: () => '1.0.0' }, { h: 'SDK Version', f: () => '1.48.11' }], a.project ? [a.project] : [], { empty: 'No projects' })}
      <h4>Activity</h4>${tabsCb(['Events', 'Jobs Executed', 'Diagnostics'], tab, t => { U.agTab = t; render(); })}
      ${tab === 'Events' ? `<div class="ct-lh"><h4>Items (${ev.length})</h4><span class="grow"></span><ui5-button design="Transparent" icon="download" data-cb="${cb(() => { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([ev.map(e => [e.name, new Date(e.at).toISOString(), e.info || ''].join(';')).join('\n')])); x.download = a.machine + '-events.csv'; x.click(); })}">Download</ui5-button></div>` + table([{ h: 'Name', f: e => esc(e.name) }, { h: 'Timestamp', f: e => fmt(e.at) }, { h: 'Info', f: e => esc(e.info || '') }], ev)
        : tab === 'Jobs Executed' ? table([{ h: 'Automation', f: j => esc(j.name) }, { h: 'Status', f: j => badge(j.status) }, { h: 'Started', f: j => fmt(j.started) }], (B().jobs || []).filter(j => j.agent === a.id), { empty: 'No jobs executed by this agent' })
          : `<p class="small">Run a diagnostic to check the agent's connection, browser extensions and Microsoft Office.</p><ui5-button data-cb="${cb(() => { a.events = a.events || []; a.events.unshift({ name: 'Diagnostic', at: Date.now(), info: a.status === 'Disconnected' ? 'Agent not reachable' : 'Connection OK, Chrome extension OK, Office OK' }); commit('Diagnostic finished'); })}">Run Diagnostic</ui5-button>`}</div>`);
  }
  function attrsDlg(a) {
    const opts = B().attrs.flatMap(x => x.values.map(v => ({ v: x.name + '=' + v, l: `${x.name}: ${v}` })));
    form({ title: 'Manage Attributes', values: { sel: a.attrs.map(x => x.k + '=' + x.v) }, fields: [{ name: 'sel', label: 'Attributes', type: 'checks', options: opts }], submit: 'Save', onSubmit: v => { a.attrs = v.sel.map(s => ({ k: s.split('=')[0], v: s.split('=')[1] })); commit('Attributes saved'); } });
  }
  function agentGroups() {
    const l = B().agentGroups.filter(g => match('ag', g.name));
    return wrap(crumbs2({ label: 'Agent Groups' }) + learn('Agent groups organize agents by <b>machine</b> name or by <b>login</b>. An agent group is needed before desktop agents can be registered, and you add groups (or single nodes) to environments under Agent Management.', 'docs') +
      `<div class="ct-card">${lhead('Agent Groups', l.length, 'ag', `<ui5-button design="Emphasized" data-cb="${cb(() => form({ title: 'Create Agent Group', fields: [{ name: 'name', label: 'Agent Group', req: true, validate: x => x.length > 256 ? 'Use at most 256 characters' : B().agentGroups.some(g => g.name === x) ? 'This name exists' : '' }, { name: 'file', label: 'Upload File (CSV, separated by ;)', type: 'file', accept: '.csv' }, { name: 'type', label: 'Type', type: 'radio', value: 'Machine', options: ['Machine', 'Login'] }, { name: 'nodes', label: 'Members (one machine name or login per line)', type: 'textarea' }], submit: 'Create', onSubmit: v => { B().agentGroups.push({ id: uid('grp'), name: v.name, type: v.type, nodes: v.nodes.split(/\n|;/).map(s => s.trim()).filter(Boolean), attrs: [] }); commit('Agent group created'); } }))}">Create Agent Group</ui5-button>`)}` +
      table([{ h: 'Agent Group', f: g => `<b>${esc(g.name)}</b>` }, { h: 'Type', f: g => esc(g.type) }, { h: 'Nodes', f: g => esc(g.nodes.join(', ') || '-') }, { h: 'Attributes', f: g => g.attrs.map(x => `${esc(x.k)}: ${esc(x.v)}`).join(', ') || '-' }, { h: 'Matching agents', f: g => B().agents.filter(a => g.nodes.includes(g.type === 'Machine' ? a.machine : a.login)).length }, { h: '', w: '4rem', f: g => `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => confirmDlg('Delete Agent Group', `Delete ${esc(g.name)}?`, () => { B().agentGroups = B().agentGroups.filter(x => x !== g); commit('Agent group deleted'); }, 'Delete', true))}"></ui5-button>` }], l) + '</div>');
  }
  function agentAttrs() {
    const l = B().attrs;
    return wrap(crumbs2({ label: 'Agent Attributes' }) + learn('Attributes (for example Location = Paris) let a trigger pick an agent with matching attributes. Limits: 20 attributes, 20 values each, 25 characters per name or value. Case sensitive; names must be unique. Changing them here doesn\'t change copies already used by triggers or agents.', 'docs') +
      `<div class="ct-card">${lhead('Agent Attributes', l.length, null, `<ui5-button design="Emphasized" ${l.length >= 20 ? 'disabled' : ''} data-cb="${cb(() => attrForm())}">Create</ui5-button>`, { sort: false })}` +
      table([{ h: 'Attribute Name', f: a => `<b>${esc(a.name)}</b>` }, { h: 'Values', f: a => a.values.map(v => `<span class="ct-chip">${esc(v)}</span>`).join(' ') }, { h: '', w: '7rem', f: a => `<ui5-button design="Transparent" icon="edit" tooltip="Edit" data-cb="${cb(() => attrForm(a))}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => confirmDlg('Delete Attribute', `Delete ${esc(a.name)}?`, () => { B().attrs = l.filter(x => x !== a); commit('Attribute deleted'); }, 'Delete', true))}"></ui5-button>` }], l) + '</div>');
  }
  function attrForm(a) {
    form({ title: a ? 'Edit Attribute' : 'Create Attribute', size: 'sm', values: a ? { name: a.name, vals: a.values.join('\n') } : {}, fields: [{ name: 'name', label: 'Attribute Name', req: true, validate: x => x.length > 25 ? 'Use at most 25 characters' : B().attrs.some(y => y !== a && y.name === x) ? 'Attribute names must be unique' : '' }, { name: 'vals', label: 'Values (one per line)', type: 'textarea', req: true, validate: x => { const v = x.split('\n').map(s => s.trim()).filter(Boolean); return v.length > 20 ? 'At most 20 values' : v.some(s => s.length > 25) ? 'Each value can have at most 25 characters' : ''; } }], submit: 'Save',
      onSubmit: v => { const vals = [...new Set(v.vals.split('\n').map(s => s.trim()).filter(Boolean))]; if (a) Object.assign(a, { name: v.name, values: vals }); else B().attrs.push({ name: v.name, values: vals }); commit('Attribute saved'); } });
  }
  function massRegs() {
    const l = B().massRegs;
    return wrap(crumbs2({ label: 'Mass Registrations' }) + learn('A mass registration creates a registration token that many Desktop Agents can use at once (for example rolled out by IT). Put the downloaded JSON on each machine and set the registry value <span class="mono">MassRegistrationPath</span> under HKEY_CURRENT_USER\\Software\\SAP\\Intelligent RPA\\Desktop Agent to its path.', 'docs') +
      `<div class="ct-card">${lhead('Mass Registrations', l.length, null, `<ui5-button design="Emphasized" data-cb="${cb(() => form({ title: 'Create registration', size: 'sm', fields: [{ name: 'name', label: 'Registration Name', req: true, placeholder: 'Southern shops registration' }, { name: 'exp', label: 'Expiration Date', type: 'text', req: true, value: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), validate: x => isNaN(Date.parse(x)) || Date.parse(x) < Date.now() ? 'Enter a future date (YYYY-MM-DD)' : '' }, { name: 'max', label: 'Maximum Number of Registrations', type: 'number', req: true, value: 1, validate: x => +x >= 1 && +x <= 1000 ? '' : 'Enter 1 to 1000' }, { name: 'grp', label: 'Target Agent Group', type: 'select', req: true, options: B().agentGroups.map(g => g.name) }, { name: 'auto', label: 'Agent auto-approval', type: 'switch' }], submit: 'Create',
        onSubmit: v => { const r = { name: v.name, exp: v.exp, max: +v.max, used: 0, grp: v.grp, auto: v.auto, at: Date.now(), token: 'eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.' + btoa(v.name).replace(/=/g, '') }; l.push(r); save(); render(); regJson(r); } }))}">Create</ui5-button>`, { sort: false })}` +
      table([{ h: 'Registration Name', f: r => `<b>${esc(r.name)}</b>` }, { h: 'Target Agent Group', f: r => esc(r.grp) }, { h: 'Registrations', f: r => `${r.used} / ${r.max}` }, { h: 'Expiration Date', f: r => esc(r.exp) }, { h: 'Auto-approval', f: r => r.auto ? 'On' : 'Off' }, { h: 'Status', f: r => badge(Date.parse(r.exp) < Date.now() ? 'Expired' : 'Active', Date.parse(r.exp) < Date.now() ? 'err' : 'ok') }, { h: '', w: '4rem', f: r => `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { B().massRegs = l.filter(x => x !== r); commit('Registration deleted'); })}"></ui5-button>` }], l, { empty: 'No mass registrations' }) + '</div>');
  }
  function regJson(r) {
    const j = JSON.stringify({ registrationToken: r.token, factoryEndpoint: 'wss://acme-build-dev-p9q8.eu10.build.cloud.sap/ws', tenantName: 'acme-build-dev-p9q8', tenantUrl: 'https://acme-build-dev-p9q8.eu10.build.cloud.sap' }, null, 2);
    const { d, close } = dialogShell('Registration created', 'wide');
    d.innerHTML = `<ui5-message-strip design="Information" hide-close-button>Please copy the registration JSON: it cannot be retrieved after closing this window.</ui5-message-strip><pre class="small" style="white-space:pre-wrap;word-break:break-all">${esc(j)}</pre>
      <div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="rjC">Close</ui5-button><ui5-button design="Transparent" id="rjCopy">Copy</ui5-button><ui5-button design="Emphasized" id="rjD">Download</ui5-button></div>`;
    $('#rjC', d).addEventListener('click', close); $('#rjCopy', d).addEventListener('click', () => { copy(j); toast('Copied'); });
    $('#rjD', d).addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([j])); a.download = r.name.replace(/\W+/g, '_') + '.json'; a.click(); });
  }
  function agentUpdate() {
    const u = B().agentUpdate;
    return wrap(crumbs2({ label: 'Agent Update' }) + learn('<b>Automatic</b> mode (default): new Desktop Agent versions go to all agents after a delay (default 7 days, 0 to 21). Patch versions (only the third digit changes) go out at once. <b>Early adopter agents</b> get new versions without delay. <b>Managed</b> mode turns automatic updates off: you pick the version. A version is obsolete after 6 months.', 'docs') +
      `<div class="ct-card"><div class="ct-lh"><h2>Agent Update</h2><span class="grow"></span>${seg(['Automatic', 'Managed'], u.mode, m => { u.mode = m; commit(m + ' mode'); })}
      ${u.mode === 'Automatic' ? `<ui5-button data-cb="${cb(() => form({ title: 'Change Settings', size: 'sm', values: { d: u.delay }, fields: [{ name: 'd', label: 'Delay (days)', type: 'number', req: true, validate: x => +x >= 0 && +x <= 21 && Number.isInteger(+x) ? '' : 'Enter a whole number from 0 to 21' }], submit: 'Save', onSubmit: v => { u.delay = +v.d; commit('Delay saved'); } }))}">Change Settings</ui5-button>` : `<ui5-button data-cb="${cb(() => form({ title: 'Manage Version', size: 'sm', values: { v: u.current }, fields: [{ name: 'v', label: 'Version distributed to agents', type: 'select', options: u.versions.filter(x => x.status !== 'Obsolete').map(x => x.v) }], submit: 'Save', onSubmit: v => { u.current = v.v; u.versions.forEach(x => { if (x.status === 'Current') x.status = 'Supported'; if (x.v === v.v) x.status = 'Current'; }); commit('Version set'); } }))}">Manage Version</ui5-button>`}
      <ui5-button data-cb="${cb(() => form({ title: 'Manage Early Adopter Agents', values: { a: u.early }, fields: [{ name: 'a', label: 'Agents and machines', type: 'checks', options: B().agents.map(a => ({ v: a.id, l: `${a.machine} (${a.login})` })) }], submit: 'Save', onSubmit: v => { u.early = v.a; commit('Early adopter agents saved'); } }))}">Manage Early Adopter Agents</ui5-button></div>
      <p class="small">${u.mode === 'Automatic' ? `Automatic update after <b>${u.delay} day${u.delay === 1 ? '' : 's'}</b>.` : 'Managed: agents get the version marked Current.'} Early adopter agents: ${u.early.length}.</p>` +
      table([{ h: 'Version', f: x => `<b>${esc(x.v)}</b>` }, { h: 'Release Date', f: x => fmt(x.date) }, { h: 'Status', f: x => badge(x.status, x.status === 'Current' ? 'ok' : x.status === 'Obsolete' ? 'err' : x.status === 'Early Adopter' ? 'warn' : 'info') }, { h: 'Agent Count', f: x => { const n = B().agents.filter(a => a.version === x.v).length; return n ? `<ui5-link data-cb="${cb(() => infoDlg(`Agents on ${x.v}`, B().agents.filter(a => a.version === x.v).map(a => `<div>${esc(a.machine)} (${esc(a.login)})</div>`).join('')))}">${n}</ui5-link>` : '0'; } },
        { h: '', w: '12rem', f: x => `<ui5-button design="Transparent" ${x.status === 'Current' || x.status === 'Obsolete' ? 'disabled' : ''} data-cb="${cb(() => { u.versions.forEach(y => { if (y.status === 'Current') y.status = 'Supported'; }); x.status = 'Current'; u.current = x.v; commit(`${x.v} set as current`); })}">Set as Current</ui5-button><ui5-button design="Transparent" icon="download" tooltip="Download" ${x.status === 'Obsolete' ? 'disabled' : ''} data-cb="${cb(() => window.open('https://tools.hana.ondemand.com/#cloudintegration', '_blank'))}"></ui5-button>` }], u.versions) + '</div>');
  }
  function ipSafelist() {
    const l = B().ipSafelist;
    return wrap(crumbs2({ label: 'External IP Safelist' }) + learn('Only Desktop Agents and API callers whose public IP address is in this list can connect to the tenant. An empty list allows every address. Use single addresses or CIDR ranges such as 203.0.113.0/24.', 'guess') +
      `<div class="ct-card">${lhead('External IP Safelist', l.length, null, `<ui5-button design="Emphasized" data-cb="${cb(() => form({ title: 'Add IP Address', size: 'sm', fields: [{ name: 'ip', label: 'IP Address or Range', req: true, placeholder: '203.0.113.0/24', validate: x => /^(\d{1,3}\.){3}\d{1,3}(\/(\d|[12]\d|3[0-2]))?$/.test(x.trim()) && x.split('/')[0].split('.').every(n => +n <= 255) ? (l.some(y => y.ip === x.trim()) ? 'Already in the list' : '') : 'Enter an IPv4 address or CIDR range' }, { name: 'desc', label: 'Description' }], submit: 'Add', onSubmit: v => { l.push({ ip: v.ip.trim(), desc: v.desc, at: Date.now() }); commit('Added to the safelist'); } }))}">Add</ui5-button>`, { sort: false })}` +
      table([{ h: 'IP Address or Range', f: x => `<span class="mono">${esc(x.ip)}</span>` }, { h: 'Description', f: x => esc(x.desc || '') }, { h: 'Added On', f: x => fmt(x.at) }, { h: '', w: '4rem', f: x => `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { B().ipSafelist = l.filter(y => y !== x); commit('Removed'); })}"></ui5-button>` }], l, { empty: 'The list is empty, so every IP address is allowed.' }) + '</div>');
  }

  /* ---------- Joule: Document Grounding, Orchestration, Joule Assistants ---------- */
  function docGrounding() {
    const l = B().docAnalyses;
    return wrap(crumbs2({ label: 'Document Grounding' }) + learn('A <b>document analysis</b> connects an SAP AI Core destination (property <span class="mono">sap-joule-studio-document-grounding-ai-core = true</span>) and an object store destination (AWS S3 or Microsoft SharePoint, property <span class="mono">sap-joule-studio-document-grounding-object-store = true</span>). <b>Simple</b> creates the resource group and pipeline in AI Core for you; <b>Advanced</b> lets you pick existing ones. Agents then use it through a Documents tool.', 'docs') +
      `<div class="ct-card">${lhead('Document Analyses', l.length, null, `<ui5-button design="Emphasized" data-cb="${cb(addAnalysis)}">Add</ui5-button>`, { sort: false })}` +
      table([{ h: 'Name', f: a => `<b>${esc(a.name)}</b>` }, { h: 'Description', f: a => esc(a.desc) }, { h: 'Type', f: a => esc(a.type) }, { h: 'Environments', f: a => esc(a.envs) }, { h: 'Status', f: a => `<span data-cb="${cb(el => statusPop(el, a))}" style="cursor:pointer">${badge(a.status, /^(Ready|Completed)$/.test(a.status) ? 'ok' : a.status === 'Error' ? 'err' : 'warn')}</span>` }, { h: 'Modified Date', f: a => fmt(a.at) }, { h: 'Actions', w: '6rem', f: a => `<ui5-button design="Transparent" icon="overflow" tooltip="Actions" data-cb="${cb(el => showMenu(el, [{ label: 'Status Details', fn: () => statusPop(el, a) }, { label: 'Delete', icon: 'delete', fn: () => confirmDlg('Delete Document Analysis', `Delete ${esc(a.name)}? Agents that use it lose their documents tool.`, () => { B().docAnalyses = l.filter(x => x !== a); commit('Deleted'); }, 'Delete', true) }]))}"></ui5-button>` }], l, { empty: 'No document analyses' }) + '</div>');
  }
  function statusPop(el, a) {
    const pop = document.createElement('ui5-popover'); pop.headerText = 'Status details';
    pop.innerHTML = `<div style="padding:.5rem 1rem;max-width:26rem"><ui5-timeline>${a.log.map(x => `<ui5-timeline-item title-text="${esc(x.t)}" subtitle-text="${fmt(x.at)}" icon="${x.ok === false ? 'error' : x.ok ? 'accept' : 'pending'}"></ui5-timeline-item>`).join('')}</ui5-timeline></div>`;
    pop.addEventListener('close', () => pop.remove()); document.body.appendChild(pop); pop.opener = el; pop.open = true;
  }
  function addAnalysis() {
    const dl = (sa() && sa().dests) || []; const all = [...dl, ...((Cockpit.SA('sa-ai') || {}).dests || [])];
    const aiD = all.filter(x => (x.props || []).some(p => p.k === 'sap-joule-studio-document-grounding-ai-core' && p.v === 'true')); const osD = all.filter(x => (x.props || []).some(p => p.k === 'sap-joule-studio-document-grounding-object-store' && p.v === 'true'));
    form({ title: 'Add Document Analysis', size: 'wide', steps: [
      { title: 'General Information', fields: [{ name: 'name', label: 'Name', req: true, validate: x => B().docAnalyses.some(a => a.name === x) ? 'This name is used' : '' }, { name: 'desc', label: 'Description', type: 'textarea', req: true }, { name: 'type', label: 'Type', type: 'radio', value: 'Simple', options: [{ v: 'Simple', l: 'Simple', d: 'Simple type automatically creates resource groups and pipelines in the AI Core instance.' }, { v: 'Advanced', l: 'Advanced', d: 'Advanced type allows you to select from pre-configured resource groups and pipelines in the AI Core instance.' }] }] },
      { title: 'AI Core Destination', fields: [{ name: 'ai', label: 'AI Core Destination', type: 'select', req: true, options: aiD.length ? aiD.map(x => x.name) : [], hint: aiD.length ? '' : 'No destination has sap-joule-studio-document-grounding-ai-core = true. Add the property in the BTP cockpit (Build-Dev or AI-Dev → Destinations).' }, { name: 'rg', label: 'Resource Group', type: 'select', show: v => v.type === 'Advanced', options: S.ai.rgs.map(r => r.id) }] },
      { title: 'Object Store Destination', fields: [{ name: 'os', label: 'Object Store Destination', type: 'select', req: true, options: osD.map(x => x.name), hint: osD.length ? '' : 'No destination has sap-joule-studio-document-grounding-object-store = true. Create an AWS S3 or SharePoint destination with that property.' }, { name: 'envs', label: 'Environments', type: 'select', value: 'All Environments', options: ['All Environments', ...B().envs.map(e => e.name)] }] },
      { title: 'Review', review: true }], submit: 'Add',
    onSubmit: v => { const t = Date.now(); const a = { name: v.name, desc: v.desc, type: v.type, envs: v.envs, ai: v.ai, os: v.os, rg: v.rg || '', status: 'Pending', at: t, log: [{ t: 'Check AI Core connection : successful', at: t, ok: true }, { t: 'Checking Resource Group grounding status...', at: t }] }; B().docAnalyses.push(a); commit('Document analysis added');
      if (window.PR) PR.emit('doc-analysis', { name: a.name, status: a.status });
      setTimeout(() => SB.indexAnalysis(a, all.find(x => x.name === v.os), t).then(() => { save(); if (window.PR) PR.emit('doc-analysis', { name: a.name, status: a.status, docs: a.docs || [] }); if (!$$('.overlay').length) render(); }), 4000); } });
  }
  const ENT = ['PERSON', 'EMAIL', 'PHONE', 'ADDRESS', 'ORG', 'URL', 'SAP_IDS_INTERNAL', 'SAP_IDS_PUBLIC', 'IBAN', 'NATIONAL_ID', 'PASSPORT', 'DRIVING_LICENSE', 'CREDIT_CARD_NUMBER', 'USERNAME_PASSWORD', 'ETHNICITY', 'GENDER', 'RELIGIOUS_GROUP', 'POLITICAL_GROUP', 'SEXUAL_ORIENTATION', 'TRADE_UNION', 'SENSITIVE_DATA'];
  function orchestration() {
    const l = B().orchProfiles;
    return wrap(crumbs2({ label: 'Orchestration' }) + learn('Orchestration configurations are environment-level guardrail profiles for Joule agents: <b>data masking</b> (anonymize or pseudonymize personal data) and <b>input filtering</b> (Azure Content Safety harm categories with a severity threshold, optional Prompt Shield). Pick a profile in an environment\'s Joule tab; agents deployed there use it.', 'docs') +
      `<div class="ct-card">${lhead('Orchestration Configurations', l.length + 1, null, `<ui5-button design="Emphasized" data-cb="${cb(() => orchDlg())}">Add</ui5-button>`, { sort: false })}` +
      table([{ h: 'Name', f: o => `<b>${esc(o.name)}</b>` }, { h: 'Data Masking', f: o => o.mask ? `${esc(o.method)} · ${o.types.length} types` : 'Off' }, { h: 'Input Filtering', f: o => o.filter ? `Threshold ${esc(o.thr)}${o.shield ? ' · Prompt Shield' : ''}` : 'Off' }, { h: 'Used in', f: o => esc(B().envs.filter(e => e.orch === o.name).map(e => e.name).join(', ') || '-') },
        { h: 'Actions', w: '6rem', f: o => `<ui5-button design="Transparent" icon="overflow" tooltip="Actions" data-cb="${cb(el => showMenu(el, [{ label: 'View', fn: () => orchDlg(o, true) }, { label: 'Edit', icon: 'edit', disabled: o.builtIn, fn: () => orchDlg(o) }, { label: 'Delete', icon: 'delete', disabled: o.builtIn || B().envs.some(e => e.orch === o.name), fn: () => { B().orchProfiles = l.filter(x => x !== o); commit('Deleted'); } }]))}"></ui5-button>` }],
      [{ name: 'SAP Default Configuration', mask: false, filter: true, thr: 'Medium', shield: true, builtIn: true, types: [] }, ...l]) + '</div>');
  }
  function orchDlg(o, view) {
    const v = o ? JSON.parse(JSON.stringify(o)) : { name: '', mask: true, method: 'Pseudonymize', types: ['PERSON', 'EMAIL', 'PHONE'], allow: '', grounding: false, filter: true, cats: { Hate: true, 'Self-Harm': true, Sexual: true, Violence: true }, thr: 'Medium', shield: false };
    const { d, close } = dialogShell(view ? 'View Orchestration Configuration' : o ? 'Edit Orchestration Configuration' : 'Add Orchestration Configuration', 'wide');
    const dis = view ? 'disabled' : '';
    const draw = () => {
      d.innerHTML = `<div class="ct-form"><ui5-label required show-colon>Name</ui5-label><ui5-input id="ocN" value="${esc(v.name)}" ${o ? 'disabled' : ''}></ui5-input>
        <h4>Data Masking</h4><div class="ct-sw"><ui5-switch id="ocM" ${v.mask ? 'checked' : ''} ${dis}></ui5-switch><span>Enable data masking</span></div>
        ${v.mask ? `<div class="row">${['Anonymize', 'Pseudonymize'].map(m => `<ui5-radio-button name="ocMeth" text="${m}" value="${m}" ${v.method === m ? 'checked' : ''} ${dis}></ui5-radio-button>`).join('')}</div><ui5-label show-colon>Masked Data Types</ui5-label><div class="ct-ents">${ENT.map(t => `<ui5-checkbox class="ocT" text="${t}" ${v.types.includes(t) ? 'checked' : ''} ${dis}></ui5-checkbox>`).join('')}</div>
          <ui5-label show-colon>Allow List</ui5-label><ui5-input id="ocA" value="${esc(v.allow)}" placeholder="Strings that are never masked, separated by commas" ${dis}></ui5-input><ui5-checkbox id="ocG" text="Apply to Grounding Input" ${v.grounding ? 'checked' : ''} ${dis}></ui5-checkbox>` : ''}
        <h4>Input Filtering</h4><div class="ct-sw"><ui5-switch id="ocF" ${v.filter ? 'checked' : ''} ${dis}></ui5-switch><span>Enable input filtering (Azure Content Safety)</span></div>
        ${v.filter ? `<ui5-label show-colon>Harm Categories</ui5-label><div class="row">${Object.keys(v.cats).map(c => `<ui5-checkbox class="ocC" text="${c}" ${v.cats[c] ? 'checked' : ''} ${dis}></ui5-checkbox>`).join('')}</div><ui5-label show-colon>Allowed Severity Threshold</ui5-label><ui5-select id="ocTh" ${dis}>${['Safe', 'Low', 'Medium', 'High'].map(t => `<ui5-option ${v.thr === t ? 'selected' : ''}>${t}</ui5-option>`).join('')}</ui5-select><div class="small muted">The lower the threshold, the stricter the filter.</div>
          <ui5-label show-colon>Other Configurations</ui5-label><ui5-checkbox id="ocS" text="Prompt Shield (detects prompt injection attacks)" ${v.shield ? 'checked' : ''} ${dis}></ui5-checkbox>` : ''}</div>
        <div slot="footer" class="dlg-foot">${view ? '' : '<ui5-button design="Emphasized" id="ocSave">Save</ui5-button>'}<ui5-button design="Transparent" id="ocX">${view ? 'Close' : 'Cancel'}</ui5-button></div>`;
      const read = () => { v.name = $('#ocN', d).value.trim(); if ($('#ocA', d)) { v.allow = $('#ocA', d).value; v.grounding = $('#ocG', d).checked; v.types = $$('.ocT', d).filter(c => c.checked).map(c => c.text); } if ($('#ocTh', d)) { v.thr = $('#ocTh', d).value; v.shield = $('#ocS', d).checked; $$('.ocC', d).forEach(c => { v.cats[c.text] = c.checked; }); } };
      $('#ocM', d).addEventListener('change', ev => { read(); v.mask = ev.target.checked; draw(); }); $('#ocF', d).addEventListener('change', ev => { read(); v.filter = ev.target.checked; draw(); });
      $$('ui5-radio-button[name=ocMeth]', d).forEach(r => r.addEventListener('change', () => { read(); v.method = r.value; }));
      $('#ocX', d).addEventListener('click', close);
      $('#ocSave', d)?.addEventListener('click', () => { read(); if (!v.name) { toast('Enter a name'); return; } if (!o && (v.name === 'SAP Default Configuration' || B().orchProfiles.some(x => x.name === v.name))) { toast('This name is used'); return; } if (v.mask && !v.types.length) { toast('Select at least one data type to mask'); return; } if (o) Object.assign(o, v); else B().orchProfiles.push(v); close(); commit('Orchestration configuration saved'); });
    };
    draw();
  }
  function jouleAssistants() {
    const tab = U.jaTab || 'Joule Shared Capabilities';
    const caps = B().projects.filter(p => p.type === 'Joule Agent and Skill').flatMap(p => (p.versions || []).filter(v => v.state === 'Deployed').map(v => ({ p, v })));
    const q = B().jouleQuota;
    return wrap(crumbs2({ label: 'Joule Assistants' }) + learn('Deployed Joule skills and agents become <b>capabilities</b>. Capabilities in environments with Share Environment Capabilities on are added to the shared Joule assistant; a <b>standalone</b> environment gets its own assistant. Each deployed capability counts against the Joule assistants quota. Redeploy when the status shows a warning.', 'docs') +
      `<div class="ct-card"><h2 style="margin:0">Joule Assistants</h2><div class="small" style="margin:.25rem 0 .5rem">Joule assistants quota usage: ${caps.length}/${q.total}</div>${tabsCb(['Joule Shared Capabilities', 'Standalone Assistants'], tab, t => { U.jaTab = t; render(); })}` +
      (tab === 'Joule Shared Capabilities' ? lhead('Custom Capabilities', null, 'ja', '', { sort: false }) + table([{ h: 'Capability', f: x => `<b>${esc(x.p.name)}</b>` }, { h: 'Environment', f: x => esc(x.v.env) }, { h: 'Version', f: x => esc(x.v.v) }, { h: 'Deployment Status', f: x => x.v.warn ? badge('Warning', 'warn') : badge('Deployed', 'ok') }, { h: 'Last Update', f: x => fmt(x.v.created) },
        { h: '', w: '9rem', f: x => `<ui5-button design="Emphasized" ${x.v.warn ? '' : 'disabled'} data-cb="${cb(() => { delete x.v.warn; x.v.created = Date.now(); commit(`${x.p.name} redeployed`); })}">Redeploy</ui5-button>` }], caps.filter(x => match('ja', x.p.name, x.v.env)), { empty: 'No capabilities are deployed. Deploy a Joule project to an environment.' })
        : table([{ h: 'Environment', f: e => envTag(e) }, { h: 'Assistant', f: e => `Joule Digital Assistant (${esc(e.name)})` }, { h: 'Capabilities', f: e => deployedIn(e).filter(x => x.p.type === 'Joule Agent and Skill').length }, { h: '', w: '8rem', f: e => `<ui5-button data-cb="${cb(() => go(H('environments/' + e.id + '/joule')))}">Open</ui5-button>` }], B().envs.filter(e => e.standalone), { empty: 'No standalone assistants. A standalone assistant belongs to one environment and needs its own Joule subscription.' })) + '</div>');
  }

  /* ---------- routing ---------- */
  const PAGES = { 'tenant-details': tenantDetails, 'auto-import-and-deploy': autoImport, 'governance-rules': govRules, 'governance-requests': govRequests, environments: (id, t) => id ? envDetail(id, t) : envList(), 'generative-ai': genAI, 'ai-agent-builder-activation': agentBuilder,
    destinations: dests, 'mail-server': mailServer, 'sap-cloud-alm': cloudAlm, 'external-authentication': extAuth, agents, 'agent-groups': agentGroups, 'agent-attributes': agentAttrs, 'mass-registrations': massRegs, 'agent-update': agentUpdate, 'external-ip-safelist': ipSafelist,
    'document-grounding': docGrounding, orchestration, 'joule-assistants': jouleAssistants };
  SB.pages.control = ctx => { SB.ensure(); ensure(); const [, id, a, b] = ctx.parts; if (!id) return home(); const f = PAGES[id]; return f ? f(a, b) : wrap(illus('NoData', 'Page not found', '', `<ui5-button data-cb="${cb(() => go(H()))}">Control Tower</ui5-button>`)); };
  /* ---------- indexing a document analysis: the files in the object store bucket of the destination ---------- */
  // text of a .docx (word/document.xml inside the zip), unzipped with the browser's DecompressionStream
  SB.docxText = async b64 => {
    const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const dv = new DataView(u.buffer); let eo = -1; for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eo = i; break; }
    if (eo < 0) throw new Error('not a zip file');
    let p = dv.getUint32(eo + 16, true); const n = dv.getUint16(eo + 10, true);
    for (let e = 0; e < n; e++) { const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      if (name !== 'word/document.xml') continue;
      const ds = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true); const data = u.subarray(ds, ds + csz);
      const xml = meth === 0 ? new TextDecoder().decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      const dec = x => x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
      return dec(xml.replace(/<w:tab\/>/g, ' ').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')).split('\n').map(l => l.trim()).filter(Boolean); }
    throw new Error('word/document.xml not found');
  };
  // chunks of about a section each, prefixed with the document title so that retrieval knows the context
  SB.chunkLines = lines => { const title = lines[0] || ''; const out = []; let cur = [];
    const head = l => /^(\d+\.|[^\w\s(]{1,3}\s*\d+\.)\s*\S/.test(l) || /^[^\w\s]{1,3}\s+\d+\./.test(l);
    const flush = () => { if (cur.length) out.push(`${title}: ${cur.join(' ').replace(/\s+/g, ' ')}`); cur = []; };
    lines.slice(1).forEach(l => { if ((head(l) && cur.join(' ').length > 60) || cur.join(' ').length > 700) flush(); cur.push(l); }); flush(); return out.length ? out : [title]; };
  SB.indexAnalysis = async (a, dest, t) => {
    const log = (x, ok, dt) => a.log.push({ t: x, at: t + (dt || 0), ok });
    a.log = [a.log[0], { t: 'Checking Resource Group grounding status...', at: t + 2e3, ok: true }, { t: `Resource group ${a.rg || 'grounding'} is provisioned.`, at: t + 3e3, ok: true }];
    // the practice policies of the Joule challenges (destination POLICY_DOCS_S3): MyBTP's own policy documents, already split into sections
    if (dest && /acme-hr-policies/.test(dest.url || '')) {
      const O = typeof LP !== 'undefined' && LP.orch; a.docs = ['leave-policy.pdf', 'travel-policy.pdf', 'code-of-conduct.pdf'].filter(n => O && O.DOCS && O.DOCS[n]); a.chunks = Object.fromEntries(a.docs.map(n => [n, O.DOCS[n]]));
      log('1 Pipeline(s) found for resource group ' + (a.rg || 'grounding'), true, 4e3);
      log(`Indexed ${a.docs.length} document(s) from bucket acme-hr-policies${a.docs.length ? ': ' + a.docs.join(', ') : ''}`, a.docs.length > 0, 5e3);
      log('1 Pipeline status: COMPLETED', true, 6e3); a.status = a.docs.length ? 'Completed' : 'Error'; return; }
    const pr = Object.fromEntries(((dest && dest.props) || []).map(x => [x.k, x.v])); const f = (dest && dest.f) || {}; const bucket = pr.bucket;
    const K = BAS && BAS.awsKeys ? BAS.awsKeys() : {}; const k = K[f.clientId];
    if (!dest || !bucket || !k || k.secret !== f.clientSecret || k.bucket !== bucket) {
      log('1 Pipeline(s) found for resource group ' + (a.rg || 'grounding'), true, 4e3);
      log(`Pipeline status: FAILED. The object store denied access${bucket ? ` to bucket ${bucket}` : ''}: check access key (clientId), secret (clientSecret) and bucket of destination ${dest ? dest.name : '-'}.`, false, 5e3); a.status = 'Error'; return; }
    const OS = window.AIC && AIC.os; const objs = OS ? OS.list(bucket, '').filter(o => /\.(docx|txt|md|html?|pdf)$/i.test(o.key)) : [];
    a.chunks = {}; a.docs = []; const skipped = [];
    for (const o of objs) { const name = o.key.split('/').pop();
      try { let lines;
        if (/\.docx$/i.test(name)) { if (!o.b64) { skipped.push(name); continue; } lines = await SB.docxText(o.b64); }
        else if (/\.pdf$/i.test(name)) { skipped.push(name); continue; }
        else lines = String(o.text || '').replace(/<[^>]+>/g, ' ').split('\n').map(l => l.trim()).filter(Boolean);
        a.chunks[name] = SB.chunkLines(lines); a.docs.push(name); } catch (e) { skipped.push(name); } }
    SB.daRegister(a);
    log('1 Pipeline(s) found for resource group ' + (a.rg || 'grounding'), true, 4e3);
    log(`Indexed ${a.docs.length} document(s) from bucket ${bucket}${a.docs.length ? ': ' + a.docs.join(', ') : ''}${skipped.length ? `. Not indexed in MyBTP: ${skipped.join(', ')}` : ''}`, a.docs.length > 0, 5e3);
    log('1 Pipeline status: COMPLETED', true, 6e3); a.status = 'Completed';
  };
  // the chunks of an analysis made in MyBTP are kept with it; retrieval reads them from LP.orch.DOCS
  SB.daRegister = a => { const O = typeof LP !== 'undefined' && LP.orch; if (O && O.DOCS && a && a.chunks) Object.entries(a.chunks).forEach(([n, l]) => { O.DOCS[n] = l; }); };
  SB.ctEnsure = ensure; SB.TITLE = TITLE; SB.ctStart = startDlg;
})();
