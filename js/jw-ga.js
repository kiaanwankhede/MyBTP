/* Joule Studio, today's layout: the list of solutions, the header with Develop and Manage, the left card (progress, tests,
   files), the card with the page, and the chat with Joule. The pages stand in jw-pages.js (Develop) and jw-manage.js (Manage),
   the menus Git and Actions in jw-admin.js. The older layout with the phase bar is in jw-dev.js. */
'use strict';
window.JWG = (function () {
  const D = JWD; const ui = JW.ui; const X = JW._; const base = '#/joule-studio/develop'; const PURPLE = 'jwg-main-btn';
  // what the page remembers while the learner works: open sections and folders, texts that are not sent yet, scroll positions
  const g = ui.g = { side: true, chat: true, secs: {}, open: {}, msg: {}, top: {}, near: {}, sel: {}, own: {}, shut: {}, q: '', cw: 0, sheet: '' };
  // all solutions, and the ones that the learner can open: not those that belong to somebody else now (jw-share.js)
  const sols = () => { S.js = S.js || {}; return (S.js.solutions = S.js.solutions || []); }; const mine = () => sols().filter(s => !s.away); const url = (s, part) => `${base}/${s.id}/${part}`; const onSol = s => location.hash.startsWith(`${base}/${s.id}`);
  const I = (n, extra = '') => `<ui5-icon name="${n}" ${extra}></ui5-icon>`; const emit = (t, d) => { if (window.PR) PR.emit(t, d); };
  const svg = inner => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3">${inner}</svg>`; const FRAME = '<rect x="1.4" y="2.4" width="13.2" height="11.2" rx="1.8"/>';
  const PANEL = { left: svg(`${FRAME}<path d="M6.4 2.4v11.2"/><path d="M3.1 4.1h1.8v7.8H3.1z" fill="currentColor" stroke="none"/>`), right: svg(`${FRAME}<path d="M9.6 2.4v11.2"/><path d="M11.1 4.1h1.8v7.8h-1.8z" fill="currentColor" stroke="none"/>`), git: svg('<circle cx="4.4" cy="3.4" r="1.7"/><circle cx="4.4" cy="12.6" r="1.7"/><circle cx="11.8" cy="5" r="1.7"/><path d="M4.4 5.1v5.8M11.8 6.7c0 2.4-3.6 1.8-6 3.4"/>') };
  const icb = (id, icon, tip, fn, cls = '', extra = '') => `<button type="button" class="jwg-ic ${cls}" ${id ? `id="${id}"` : ''} title="${esc(tip)}" aria-label="${esc(tip)}" ${extra} data-cb="${cb(fn)}">${icon}</button>`;
  const btn = (label, fn, o = {}) => `<ui5-button ${o.id ? `id="${o.id}"` : ''} class="${o.cls || 'jwg-btn'}" ${o.icon ? `icon="${o.icon}"` : ''} ${o.menu ? 'end-icon="slim-arrow-down"' : ''} ${o.tip ? `tooltip="${esc(o.tip)}"` : ''} ${o.off ? 'disabled' : ''} ${o.ghost ? 'design="Transparent"' : ''} data-cb="${cb(fn)}">${label}</ui5-button>`;

  /* ---------- the list of solutions ---------- */
  // open on the start page, closed inside a solution. On a phone it lies above the page
  const listOn = s => (onPhone.matches ? !!ui.plist : s ? !!ui.glist : ui.list !== false);
  const flipList = s => { if (onPhone.matches) ui.plist = !ui.plist; else if (s) ui.glist = !ui.glist; else ui.list = ui.list === false; render(); };
  const NEW = [['Agent', 'da'], ['n8n Workflow', 'process'], ['Agent Extension', 'puzzle'], ['Agent Skill', 'wrench'], ['Custom Data Fields', 'table-view']];
  // one sentence about a solution: what Joule understood, or the intent as long as nothing is written
  const about = s => (s.ga && s.phase >= 1 ? JWX.solution(s) : s.intent.split('\n')[0]).replace(/\s*\(`[^)]*`\)/g, '').replace(/[`*]/g, '');
  function listPane(cur) {
    const f = ui.filter; const DAYS = { Today: 1, 'Last 7 Days': 7, 'Last 30 Days': 30 }; const q = ui.q.trim().toLowerCase(); const all = mine(); if (f.tm && !DAYS[f.tm]) f.tm = '';
    const list = all.filter(s => (!q || `${s.name}\n${s.intent}`.toLowerCase().includes(q)) && (!f.st || (f.st === 'Deployed') === (s.status === 'Deployed')) && (!f.ty || s.type === f.ty) && (!f.tm || Date.now() - new Date(s.created) < 86400000 * DAYS[f.tm]));
    const pick = (all0, key, opts) => `<a class="jw-dd" role="button" tabindex="0" data-cb="${cb(el => showMenu(el, [all0, ...opts].map(o => ({ label: o, fn: () => { f[key] = o === all0 ? '' : o; render(); } }))))}">${esc(f[key] || all0)} ${I('slim-arrow-down')}</a>`;
    const sort = (l, by) => ({ label: l, fn: () => { sols().sort(by); commit(); } });
    return `<aside class="jw-list jwg-list"><div class="jw-lh"><span class="jw-lt">Solutions</span>${icb('jwgLS', I('search'), 'Search', () => { ui.search = !ui.search; if (!ui.search) ui.q = ''; render(); $('#jwLQ')?.focus(); }, ui.search ? 'on' : '')}${icb('jwgLF', I('filter'), 'Filter and sort', el => showMenu(el, [{ label: ui.nofil ? 'Show filters' : 'Hide filters', fn: () => { ui.nofil = !ui.nofil; render(); } }, null, sort('Newest first', (a, b) => b.created.localeCompare(a.created)), sort('Oldest first', (a, b) => a.created.localeCompare(b.created)), sort('Name (A-Z)', (a, b) => a.name.localeCompare(b.name))]))}
      <span class="jwg-split">${btn('New', () => JW.pick(base), { id: 'jwNew', icon: 'add', off: !IAS.isDev() })}${icb('jwNewM', I('slim-arrow-down'), 'New solution of a type', el => IAS.isDev() && showMenu(el, NEW.map(([l, icon]) => ({ label: l, icon, fn: () => createDlg(l) }))))}</span>${onPhone.matches ? icb('', I('decline'), 'Close the list', () => flipList(cur)) : ''}</div>
      ${ui.search ? `<div class="jwg-lq"><ui5-input id="jwLQ" placeholder="Search" value="${esc(ui.q)}" show-clear-icon data-inp="${cb(el => { ui.q = el.value; clearTimeout(ui.lt); ui.lt = setTimeout(() => { render(); $('#jwLQ')?.focus(); }, 350); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>` : ''}
      ${ui.nofil ? '' : `<div class="jw-lf">${pick('All Statuses', 'st', ['Draft', 'Deployed'])}${pick('All Types', 'ty', ['Agent', 'n8n Workflow', 'Application', 'Agent Extension', 'Agent Skill', 'Custom Data Fields', 'Data Product'])}${pick('Any Time', 'tm', Object.keys(DAYS))}</div>`}
      <div class="jw-cards">${list.map(s => `<div class="jw-sc ${cur === s ? 'sel' : ''}" data-cb="${cb(() => JW.pick(`${base}/${s.id}`))}"><div class="jw-sch"><a class="jw-sn" tabindex="0" role="button" data-cb="${cb(() => JW.pick(`${base}/${s.id}`))}">${esc(s.name)}</a>${icb('', I('overflow'), 'More', el => showMenu(el, [{ label: 'Open', icon: 'open-folder', fn: () => JW.pick(`${base}/${s.id}`) }, { label: 'Rename', icon: 'edit', fn: () => X.renameDlg(s) }, { label: 'Delete', icon: 'delete', disabled: !!s.busy, fn: () => X.delDlg(s) }]), 'jw-more')}</div>
        <div class="jw-scd">Created ${JW.ago(s.created)}${s.status === 'Deployed' ? ' · Deployed' : ''}${JWS.note(s)}</div><div class="jw-sct">${esc(about(s))}</div>${s.assets.length && s.phase >= 1 ? `<div class="jw-tags">${X.tags(s)}</div>` : ''}</div>`).join('') || `<p class="jw-small">${all.length ? 'No solution fits the search and the filters.' : 'No solutions yet.'}</p>`}${JWS.gone()}</div></aside>`;
  }

  /* ---------- the start page: three tiles, or a description ---------- */
  const TILES = [['Agent', 'Agent', 'Create, test, and deploy custom Joule agents tailored to your SAP landscape and business processes.', 'jw-ill-agent'], ['n8n Workflow', 'n8n Workflow', 'Build workflows that orchestrate Joule agents and n8n agents and automations across the enterprise.', 'jw-ill-n8n'], ['Extension', 'Agent Extension', 'Develop custom solutions, such as agent extensions, data model extensions, and agent skills.', 'jw-ill-ext']];
  // an administrator who is not a developer sees and deploys all solutions, but creates none
  const noDev = () => illus('UnableToLoad', 'Only developers can create solutions', 'You are not a member of the group JouleStudioDeveloper in SAP Cloud Identity Services.', `<ui5-button id="jwgGrp" data-cb="${cb(() => go(`#/ias/${IAS.JOULE.dev}/groups/JouleStudioDeveloper`))}">Open the Group</ui5-button>`, 'Dialog');
  // somebody in neither of the two groups sees nothing of Joule Studio
  const noRole = () => `<div class="jw-create jwg-create"><div class="jwg-ch"><b>Joule Studio</b></div>${illus('UnableToLoad', 'You have no access to Joule Studio', 'You need the group JouleStudioDeveloper or JouleStudioAdministrator in SAP Cloud Identity Services.', `<ui5-button id="jwgGrps" data-cb="${cb(() => go(`#/ias/${IAS.JOULE.dev}/groups`))}">Open the Groups</ui5-button>`, 'Dialog')}</div>`;
  function createPage() {
    if (!IAS.isDev()) return `<div class="jw-create jwg-create"><div class="jwg-ch">${sols().length ? icb('jwgList', PANEL.left, listOn() ? 'Hide solutions' : 'Show solutions', () => flipList()) : ''}<b>Joule Studio</b></div>${noDev()}</div>`;
    const mode = ui.mode || 'Quick Create'; const set = m => () => { ui.mode = m; const t = $('#jwDesc').value; render(); const el = $('#jwDesc'); el.value = t; el.focus(); };
    return `<div class="jw-create jwg-create"><div class="jwg-ch">${sols().length ? icb('jwgList', PANEL.left, listOn() ? 'Hide solutions' : 'Show solutions', () => flipList()) : ''}<b>Joule Studio</b></div>
      <div class="jw-hero"><span class="jw-heroic">${I('source-code')}</span><h1>Create a new solution</h1><p>Describe your business challenge and let Joule Studio build the solution.</p></div>
      <div class="jw-tiles">${TILES.map(([t, type, d, ill]) => `<div class="jw-tile"><div class="jw-ill ${ill}"></div><div class="jw-tb"><b>${t}</b><p>${d}</p><ui5-button class="jw-tcreate jwg-btn" data-t="${t}" accessible-name="Create: ${t}" data-cb="${cb(() => createDlg(type))}">Create</ui5-button></div></div>`).join('')}</div>
      <div class="jw-or"><span>OR</span></div>
      <div class="jw-desc"><textarea id="jwDesc" aria-label="Description of the solution" placeholder="Describe the solution you want to build with Joule Studio." data-inp="${cb(el => $('#jwgDS').classList.toggle('pale', !el.value.trim()))}" data-enter="${cb(() => X.describeSend())}"></textarea>
        <div class="jw-descf"><a class="jw-mode" role="button" tabindex="0" title="How Joule starts" data-cb="${cb(el => showMenu(el, [{ label: 'Quick Create', icon: 'accept', fn: set('Quick Create') }, { label: 'Guided', icon: 'hint', fn: set('Guided') }]))}">${I(mode === 'Guided' ? 'hint' : 'accept')} ${mode} ${I('slim-arrow-down')}</a><span class="grow"></span>${icb('jwgDS', I('paper-plane'), 'Send message', () => X.describeSend(), 'jw-send pale')}</div></div>
      <p class="jw-ai">Joule uses AI. Verify results.</p></div>`;
  }

  /* ---------- the dialog behind the tiles and behind "+ New" ---------- */
  const DLG = {
    Agent: ['Create an Agent', 'Create, test, and deploy a custom agent tailored to your SAP landscape and business processes.', 'Agent name', 'Please create an agent. The agent should…'], 'n8n Workflow': ['Create an n8n Workflow', 'Build a workflow that connects agents, SAP systems and people.', 'Workflow name', 'Please create an n8n workflow. The workflow should…'],
    'Agent Extension': ['Create an Agent Extension', 'Give your agents additional capabilities or custom instructions to extend what they can do.', 'Extension name', 'Please create an agent extension. The extension should…'], 'Agent Skill': ['Create an Agent Skill', 'Give agents a specialized skill for the steps of your process.', 'Skill name', 'Please create an agent skill. The skill should…'],
    'Custom Data Fields': ['Create Custom Data Fields', 'Enrich SAP business objects with custom fields.', 'Name', 'Please create custom data fields. The fields should…'], Application: ['Create an Application', 'Build a web application for the business data of SAP systems.', 'Application name', 'Please create an application. The application should…'],
  };
  // solutions that can take one more asset of this type
  const hosts = type => (type === 'Application' ? [] : mine().filter(s => s.ga && !s.busy && !s.ask && s.phase >= 1 && s.type !== 'Data Product' && !(type === 'Agent Extension' && s.assets.some(a => a.kind === 'Agent Extension')) && !(type === 'Agent' && s.assets.some(a => a.kind === 'AI Agent'))));
  function createDlg(type, intent, into) {
    if (!DLG[type]) type = 'Agent Extension'; const [title, sub, nameP, intentP] = DLG[type]; const ext = type === 'Agent Extension'; const { d, close } = dialogShell(title, 'wide'); d.classList.add('jw-dlg', 'jwg-dlg'); d.removeAttribute('header-text');
    const first = intent ? intent.split(/[.,:;]/)[0].split(/\s+/).slice(0, 4).join(' ') : '';
    d.innerHTML = `<div slot="header" class="jw-dh"><ui5-button icon="arrow-left" tooltip="Back" id="jwBack" class="jwg-btn"></ui5-button><div><div class="jw-dt">${title}</div><div class="jw-ds">${sub}</div></div></div>
      <div class="dlg-content"><div class="field"><ui5-label for="jwSol" show-colon>Solution</ui5-label><ui5-select id="jwSol" accessible-name="Solution"><ui5-option value="" ${into ? '' : 'selected'}>New Solution</ui5-option>${hosts(type).map(x => `<ui5-option value="${x.id}" ${into === x ? 'selected' : ''}>${esc(x.name)}</ui5-option>`).join('')}</ui5-select></div>
      ${ext ? '<div class="field"><ui5-label for="jwBase" show-colon>Agent</ui5-label><ui5-input id="jwBase" readonly placeholder="Select Agent" accessible-name="Agent"><ui5-icon slot="icon" name="value-help" id="jwPickAg" title="Agent Catalog" interactive></ui5-icon></ui5-input></div>' : ''}
      <div class="field"><ui5-label for="jwName" show-colon>Name</ui5-label><ui5-input id="jwName" placeholder="${nameP}" accessible-name="Name" value="${esc(first)}"></ui5-input></div>
      <div class="field"><ui5-label for="jwIntent" show-colon>Intent Statement</ui5-label><ui5-textarea id="jwIntent" rows="7" placeholder="${intentP}" accessible-name="Intent Statement" value="${esc(intent || '')}"></ui5-textarea></div></div>
      <div slot="footer" class="dlg-foot jw-df"><ui5-checkbox id="jwQuick" accessible-name="Quick Create" ${type === 'n8n Workflow' ? 'checked' : ''}></ui5-checkbox><span class="jw-qc"><b>Quick Create:</b> Skip clarifying questions and start directly building the solution</span><span class="grow"></span><ui5-button design="Emphasized" id="jwOk" disabled>Create</ui5-button><ui5-button design="Transparent" id="jwCancel">Cancel</ui5-button></div>`;
    const el = id => $(`#${id}`, d); const ready = () => { el('jwOk').disabled = !el('jwName').value.trim() || !el('jwIntent').value.trim(); }; const target = () => sols().find(x => x.id === (el('jwSol').selectedOption || {}).value);
    ['jwName', 'jwIntent'].forEach(id => el(id).addEventListener('input', ready)); setTimeout(ready, 0); el('jwBack').onclick = close; el('jwCancel').onclick = close; el('jwSol').addEventListener('change', () => { const on = !target(); el('jwQuick').disabled = !on; });
    if (ext) el('jwBase').addEventListener('click', () => JW.agentCatalog(a => { el('jwBase').value = a.name; ready(); })); $('.jw-qc', d).onclick = () => { if (!el('jwQuick').disabled) el('jwQuick').checked = !el('jwQuick').checked; };
    el('jwOk').onclick = () => {
      const v = { name: el('jwName').value.trim(), type, intent: el('jwIntent').value.trim(), quick: el('jwQuick').checked, base: ext ? el('jwBase').value : '' }; if (!v.name || !v.intent) return; const t = target(); close();
      if (t) { go(url(t, 'solution')); JWK.addPart(t, v); return; } const s = X.newSolution(v); save(); go(`${base}/${s.id}`); X.startIntent(s);
    };
    setTimeout(() => el(ext ? 'jwBase' : 'jwName')?.focus(), 80);
  }

  /* ---------- the header ---------- */
  const state = s => (JWL.going(s) ? ['Deploying…', 'blue'] : s.status === 'Deployed' ? ['Deployed', 'green'] : ['Draft', 'grey']);
  function header(s, area) {
    const [t, c] = state(s); const built = s.phase >= 5; const diff = s.status === 'Deployed' && JWL.changed(s);
    return `<div class="jwg-hw"><span class="jwg-l">${icb('jwgList', PANEL.left, listOn(s) ? 'Hide solutions' : 'Show solutions', () => flipList(s))}<b class="jwg-nm" title="${esc(s.name)}">${esc(s.name)}</b><span class="jw-tag ${c}" id="jwgSt">${t}</span>${diff ? `<span class="jw-tag line" id="jwgDiff" role="img" aria-label="Changes not deployed" title="The solution was changed after the deployment. Deploy it again to use the changes."><span class="jwg-lg">Changes not deployed</span><span class="jwg-sm">Changed</span></span>` : ''}</span>
      <span class="jwg-seg" role="tablist">${[['develop', 'Develop'], ['manage', 'Manage']].map(([k, l]) => `<a role="tab" tabindex="0" aria-selected="${area === k}" class="${area === k ? 'on' : ''}" data-cb="${cb(() => { g.sheet = ''; go(k === 'manage' ? url(s, 'manage/overview') : `${base}/${s.id}`); })}">${l}</a>`).join('')}</span>
      <span class="jwg-r">${btn(onPhone.matches ? '' : 'Deploy', el => deployPop(el, s), { id: 'jwDeploy', icon: 'cloud', off: !built || !!s.busy || !!JWL.going(s), tip: built ? (onPhone.matches ? 'Deploy' : '') : 'Build the solution first' })}<ui5-button id="jwGit" class="jwg-btn" end-icon="slim-arrow-down" tooltip="Git" accessible-name="Git" data-cb="${cb(el => showMenu(el, JWG.gitMenu(s)))}">${PANEL.git}</ui5-button>${onPhone.matches ? btn('', el => showMenu(el, JWG.actions(s)), { id: 'jwActions', icon: 'overflow', tip: 'Actions' }) : btn('Actions', el => showMenu(el, JWG.actions(s)), { id: 'jwActions', menu: 1 })}${icb('jwgChatT', PANEL.right, chatOn() ? 'Hide chat' : 'Show chat', () => { if (onPhone.matches) g.sheet = g.sheet === 'chat' ? '' : 'chat'; else g.chat = !g.chat; render(); }, `jwg-tg ${chatOn() ? 'on' : ''}`)}</span></div>`;
  }
  // entries of the two menus; jw-admin.js adds Git
  const actions = s => [{ label: 'Rename', icon: 'edit', fn: () => X.renameDlg(s) }, { label: 'Add to Solution', icon: 'add', disabled: s.phase < 1 || !!s.busy || s.type === 'Data Product', fn: () => setTimeout(() => showMenu($('#jwActions'), NEW.filter(([k]) => hosts(k).includes(s)).map(([l, icon]) => ({ label: l, icon, fn: () => createDlg(l, '', s) }))), 60) }, { label: 'Download', icon: 'download', disabled: !Object.keys(s.files).length, fn: () => download(s) }, null,
    { label: 'Undeploy', icon: 'stop', disabled: s.status !== 'Deployed' || !!JWL.going(s), fn: () => JW.undeployDlg(s) }, { label: 'Delete', icon: 'delete', disabled: !!s.busy || !!JWL.going(s), fn: () => X.delDlg(s) }];
  // the whole project as a ZIP file, with the folders of the file tree
  async function download(s) { DAI.download(`${slug(s.name)}.zip`, await DAI.zip(Object.keys(s.files).sort().map(name => ({ name: `${slug(s.name)}/${name}`, data: s.files[name] })))); toast('The project is downloaded'); }
  function deployPop(el, s) {
    $$('#jwDepPop').forEach(x => x.replaceWith('')); const pop = document.createElement('ui5-popover'); pop.id = 'jwDepPop'; pop.setAttribute('placement', 'Bottom'); pop.setAttribute('accessible-name', 'Deploy Solution');
    pop.innerHTML = `<div class="jw-dep"><b>Deploy Solution</b><p>Confirm the target environment.</p><div class="jw-env sel"><span class="jw-tag blue">Development</span><p>The sandbox of your team. Production needs a released version and the pipeline of an administrator.</p></div><p class="jw-small">Version: <b class="mono">${esc(JWL.nextSnapshot(s))}</b></p><div class="jwg-df"><ui5-button design="Emphasized" icon="upload-to-cloud" id="jwDepGo">Deploy</ui5-button><ui5-button design="Transparent" id="jwDepNo">Cancel</ui5-button></div></div>`;
    pop.addEventListener('close', () => pop.replaceWith('')); document.body.appendChild(pop); pop.opener = el; pop.open = true; $('#jwDepNo', pop).onclick = () => { pop.open = false; }; $('#jwDepGo', pop).onclick = () => { pop.open = false; JWL.deploy(s, 'Development'); if (!chatOn() && !onPhone.matches) g.chat = true; render(); };
  }

  // the learner opens a page of the solution. Joule opens pages too, but without this event
  const visit = (s, part) => { g.sheet = ''; emit('jw-open', { sol: s.name, page: decodeURIComponent(part) }); JW.pick(url(s, part)); };

  /* ---------- the left card ---------- */
  const section = (s, k, title, body) => { const key = `${s.id}|${k}`; const shut = !!g.secs[key]; return `<section class="jwg-sec" data-k="${k}"><button type="button" class="jwg-sh" aria-expanded="${!shut}" data-cb="${cb(() => { g.secs[key] = !shut; side(s); })}">${I(shut ? 'navigation-right-arrow' : 'navigation-down-arrow')} ${title}</button>${shut ? '' : body}</section>`; };
  const row = (label, part, s, o = {}) => `<a class="jwg-row ${o.cls || ''} ${o.on ? 'sel' : ''} ${o.off ? 'todo' : ''}" title="${esc(o.tip || label)}" ${o.off ? 'aria-disabled="true"' : `role="link" tabindex="0" ${o.on ? 'aria-current="page"' : ''} data-cb="${cb(() => visit(s, part))}"`}>${o.pre || ''}<span>${esc(label)}</span>${o.end || ''}</a>`;
  // errors of the solution per asset, for the marks in the left card
  const marks = s => { const m = {}; if (s.phase >= 5 && s.ga) JWL.check(s).forEach(p => { if (p.level === 'error') (m[p.asset] = m[p.asset] || []).push(p.node ? `${p.node}: ${p.text}` : p.text); }); return m; };
  function progress(s, at) {
    const err = marks(s); const ck = done => `<i class="jwg-ck ${done ? 'ok' : ''}">${done ? I('sys-enter') : ''}</i>`; const key = `${s.id}|arts`; const open = g.open[key] !== false; const built = s.phase >= 5; const cur = decodeURIComponent(at.rest[0] || '');
    const steps = [['intent', 'Intent Summary', s.phase >= 1], ...(s.type === 'Data Product' ? [] : [['requirement', 'Requirements', s.phase >= 2], ['specification', 'Specifications', s.phase >= 3]])];
    return `<div class="jwg-prog">${steps.map(([k, l, done]) => row(l, k, s, { on: at.part === k, off: !done, end: ck(done) })).join('')}${row('Solution Artifacts', 'solution', s, { on: at.part === 'solution' && !cur, off: !built, cls: 'arts', end: ck(built), pre: built ? `<button type="button" class="jwg-cv" aria-expanded="${open}" aria-label="${open ? 'Hide' : 'Show'} the artifacts" data-cb="${cb(() => { g.open[key] = !open; side(s); })}">${I(open ? 'navigation-down-arrow' : 'navigation-right-arrow')}</button>` : '' })}
      ${built && open ? s.assets.map(a => row(a.name, `solution/${encodeURIComponent(a.name)}`, s, { on: at.part === 'solution' && cur === a.name, cls: 'art', end: err[a.name] ? `<i class="jwg-er" title="${esc(err[a.name].join('\n'))}">${I('error')}</i>` : '' })).join('') : ''}</div>`;
  }
  function tree(s, cur) {
    const q = g.q.trim().toLowerCase(); const root = {}; const byName = (a, b) => a.localeCompare(b); const bad = s.bad || {};
    Object.keys(s.files).filter(p => !q || p.toLowerCase().includes(q)).forEach(p => { const seg = p.split('/'); const f = seg.pop(); let n = root; seg.forEach(k => { n = n[k] = n[k] || {}; }); (n[''] = n[''] || []).push(f); });
    const isOpen = (path, lv, n) => { const v = g.open[`${s.id}|${path}`]; return !!q || (v !== undefined ? v : lv === 0 || (lv === 1 && n < 5 && path.startsWith('assets/')) || (cur || '').startsWith(`${path}/`)); };
    const draw = (n, pre, lv) => {
      const dirs = Object.keys(n).filter(Boolean).sort(byName); return `<ul role="${lv ? 'group' : 'tree'}">${dirs.map(k => { const path = pre + k; const o = isOpen(path, lv, dirs.length); return `<li><a class="jwg-f" role="treeitem" tabindex="0" aria-expanded="${o}" title="${esc(k)}" data-cb="${cb(() => { g.open[`${s.id}|${path}`] = !o; side(s); })}">${I(o ? 'navigation-down-arrow' : 'navigation-right-arrow', 'class="cv"')}${I(o ? 'open-folder' : 'folder-blank')}<span>${esc(k)}</span></a>${o ? draw(n[k], `${path}/`, lv + 1) : ''}</li>`; }).join('')}
        ${(n[''] || []).sort(byName).map(f => { const p = pre + f; return `<li><a class="jwg-f file ${p === cur ? 'sel' : ''} ${bad[p] ? 'bad' : ''}" role="treeitem" tabindex="0" data-path="${esc(p)}" title="${esc(bad[p] || f)}" data-cb="${cb(() => visit(s, `file/${encodeURIComponent(p)}`))}">${I('text-align-justified')}<span>${esc(f)}</span></a></li>`; }).join('')}</ul>`;
    };
    return Object.keys(root).length ? draw(root, '', 0) : `<p class="jw-small jwg-no">${q ? 'No file has this name.' : 'No files yet.'}</p>`;
  }
  const AT = { part: '', rest: [], file: '', area: 'develop' };
  const sideHtml = s => (AT.area === 'manage' ? JWG.manage.side(s, AT) : `${section(s, 'prog', 'Solution Progress', progress(s, AT))}${s.phase >= 5 && s.type !== 'Data Product' ? section(s, 'test', 'Testing', `<div class="jwg-prog">${row('Overview', 'testing', s, { on: AT.part === 'testing' })}</div>`) : ''}${section(s, 'files', 'File Tree', `<div class="jwg-fq"><ui5-input id="jwgQ" placeholder="Search files" accessible-name="Search files" value="${esc(g.q)}" data-inp="${cb(el => { g.q = el.value; const t = $('#jwgTree'); if (t) t.innerHTML = tree(s, AT.file); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div><div class="jwg-tree" id="jwgTree">${tree(s, AT.file)}</div>`)}`);
  // draws only the left card again
  const side = s => { const el = $('#jwgSide'); if (!el || el.dataset.sid !== s.id) return; const y = el.scrollTop; const q = document.activeElement && document.activeElement.id === 'jwgQ'; el.innerHTML = sideHtml(s); el.scrollTop = y; if (q) $('#jwgQ')?.focus(); };

  /* ---------- the chat ---------- */
  const chatOn = () => (onPhone.matches ? g.sheet === 'chat' : g.chat);
  // a workflow needs width: beside the practice panel or in a small window its page starts without the navigation (flow: the page shows the editor)
  const tight = () => AT.area === 'develop' && AT.flow && window.innerWidth - (document.body.classList.contains('pr-open') ? 640 : 370) - (g.chat ? g.cw || 330 : 0) < 520;
  const sideOn = () => (onPhone.matches ? g.sheet === 'side' : tight() ? !!g.side2 : g.side); const flipSide = () => { if (onPhone.matches) g.sheet = g.sheet === 'side' ? '' : 'side'; else if (tight()) g.side2 = !g.side2; else g.side = !g.side; render(); };
  const copyB = t => `<button type="button" class="jwk-cp" title="Copy" aria-label="Copy" data-cb="${cb(() => { copy(t); })}">${I('copy')}</button>`; const time = l => { const s = l.reduce((a, x) => a + (parseFloat(x.ms) || 0) * (/ms$/.test(x.ms) ? 0.001 : 1), 0); return s < 1 ? `${Math.round(s * 1000)}ms` : `${Math.round(s)}s`; };
  const bubble = t => `<div class="jwk-u"><div>${esc(t)}</div>${copyB(t)}</div>`; const words = t => `<div class="jwk-t jw-md">${JW.md(t)}</div>`;
  // what a step of Joule did: the skill with its purpose, the files, the command, or question and answer of a tool
  const ANSWER = { agents: () => JWD.AGENTS.map(a => `${a.name}: ${a.ext.join(', ')}`), nodes: () => { const l = Object.values(N8N.defs).filter(d => !d.note); const sap = l.filter(d => /^CUSTOM\.sap/.test(d.type)); const say = q => q.map(d => d.label || d.name).join(', '); return [`SAP nodes: ${say(sap)}`, `Nodes of n8n: ${say(l.filter(d => !sap.includes(d)))}`]; } };
  function behind(s, d) {
    const row = (k, v) => `<div><span>${k}</span><div>${v}</div></div>`; const lines = l => l.map(t => `<p>${esc(t)}</p>`).join(''); const file = f => (s.files[f] !== undefined ? `<a class="jw-lnk mono" role="button" tabindex="0" title="Open in the file explorer" data-cb="${cb(() => { visit(s, `file/${encodeURIComponent(f)}`); })}">${esc(f)}</a>` : `<span class="mono">${esc(f)}</span>`);
    return `<div class="jwk-sd">${d.skill ? `${row('Skill', `<b class="mono">${esc(d.skill)}</b><p>${esc(JWK.SKILLS[d.skill] || '')}</p>`)}` : ''}${d.files ? row(d.files.length > 1 ? 'Files' : 'File', d.files.map(f => `<p>${file(f)}</p>`).join('')) : ''}${d.cmd ? row('Command', `<code>${esc(d.cmd)}</code>`) : ''}${d.in ? row('Input', lines([d.in])) : ''}${d.out ? row('Result', lines(typeof d.out === 'string' ? ANSWER[d.out]() : d.out)) : ''}</div>`;
  }
  const stepRow = (s, x) => { const label = `${I(X.stepIcon(x.t))}<span class="t" title="${esc(x.t)}">${esc(x.t)}</span><span class="ms">${esc(x.ms || '')}</span>`; return x.d ? `<a class="jwk-s can" role="button" tabindex="0" aria-expanded="${!!x.o}" data-cb="${cb(() => { x.o = !x.o; save(); emit('jw-step', { sol: s.name, step: x.t, skill: x.d.skill || '', open: x.o }); paint(s, 1); })}">${label}</a>${x.o ? behind(s, x.d) : ''}` : `<div class="jwk-s">${label}</div>`; };
  // the first line of a question. The arrow hides and shows the answers
  const askHead = (key, t, more = '') => `<div class="jwk-qh"><button type="button" class="jwk-qa" aria-expanded="${!g.shut[key]}" aria-label="Show or hide the answers" data-cb="${cb(el => { g.shut[key] = !g.shut[key]; el.setAttribute('aria-expanded', !g.shut[key]); $('.jwk-qb', el.closest('.jwk-q')).hidden = g.shut[key]; })}">${I('navigation-down-arrow')}</button><span>${esc(t)}</span>${more}</div>`;
  // a question with its options. Without options the learner writes the answer
  function question(s, m) {
    const q = s.qa[m.qi]; if (!q) return ''; const done = !!q.a; const opts = q.opts || []; const key = `${s.id}|${m.qi}`; const sel = done ? q.sel || opts.filter(o => q.a === o || q.a.split(', ').includes(o)) : g.sel[key] || (g.sel[key] = []); const typed = done && !sel.length; const other = o => /^Other\b/.test(o);
    const head = askHead(key, q.q, copyB(q.q)); const hide = g.shut[key] ? 'hidden' : '';
    if (!opts.length) {
      const give = el => { const a = (g.own[key] || '').trim(); if (!a) return; delete g.own[key]; el.closest('.jwk-q').querySelector('.jw-submit').disabled = true; if (s.ga) JWK.answer(s, m.qi, a, []); else X.answer(s, m.qi, a); };
      return `<div class="jwk-q free" data-qi="${m.qi}">${head}<div class="jwk-qb" ${hide}>${done ? '' : `<div class="jwk-o"><textarea rows="3" aria-label="Your answer" placeholder="Write your answer here…" data-inp="${cb(el => { g.own[key] = el.value; $('.jw-submit', el.closest('.jwk-q')).disabled = !el.value.trim(); })}" data-enter="${cb(give)}">${esc(g.own[key] || '')}</textarea></div><ui5-button design="Emphasized" class="jw-submit" ${(g.own[key] || '').trim() ? '' : 'disabled'} data-cb="${cb(give)}">Submit Answer</ui5-button>`}</div></div>${done ? bubble(q.a) : ''}`;
    }
    const ok = () => (g.sel[key].length && !(g.sel[key].some(other) && !(g.own[key] || '').trim())); const fresh = el => { const box = el.closest('.jwk-q'); const b = $('.jw-submit', box); b.disabled = !ok(); const t = $('.jwk-o', box); if (t) t.hidden = !g.sel[key].some(other); };
    const pick = o => el => { g.sel[key] = q.multi ? (el.checked ? [...g.sel[key], o] : g.sel[key].filter(x => x !== o)) : [o]; fresh(el); if (o === 'Browse Agent Catalog') send1(el); else if (other(o) && el.checked) $('.jwk-o textarea', el.closest('.jwk-q'))?.focus(); };
    const send1 = () => { if (!ok()) return; const l = opts.filter(o => g.sel[key].includes(o)); const a = l.map(o => (other(o) ? (g.own[key] || '').trim() : o)).join(', '); if (a === 'Browse Agent Catalog') g.sel[key] = []; if (s.ga) JWK.answer(s, m.qi, a, l); else X.answer(s, m.qi, a); };
    return `<div class="jwk-q ${done ? 'done' : ''}" data-qi="${m.qi}">${head}<div class="jwk-qb" ${hide}>${opts.map((o, i) => `<label class="jwk-op"><input type="${q.multi ? 'checkbox' : 'radio'}" name="jwk-${esc(key)}" value="${i}" ${sel.includes(o) ? 'checked' : ''} ${done ? 'disabled' : `data-chg="${cb(pick(o))}"`}><span>${esc(o)}</span></label>`).join('')}
      ${opts.some(other) ? `<div class="jwk-o" ${sel.some(other) ? '' : 'hidden'}><textarea rows="2" aria-label="Your own answer" placeholder="Your own answer" ${done ? 'readonly' : ''} data-inp="${cb(el => { g.own[key] = el.value; fresh(el); })}">${esc(g.own[key] || (done ? q.a : ''))}</textarea></div>` : ''}${done ? '' : `<ui5-button design="Emphasized" class="jw-submit" ${ok() ? '' : 'disabled'} data-cb="${cb(send1)}">Submit Answer</ui5-button>`}</div></div>${typed ? bubble(q.a) : ''}`;
  }
  // below a summary: go on, or change something
  function confirmBox(s) {
    const key = `${s.id}|ask`; const v = g.sel[key] || ''; const ok = () => g.sel[key] === 'confirm' || (g.sel[key] === 'edit' && !!(g.own[key] || '').trim()); const fresh = el => { const box = el.closest('.jwk-q'); $('.jw-submit', box).disabled = !ok(); $('.jwk-o', box).hidden = g.sel[key] !== 'edit'; };
    const pick = k => el => { g.sel[key] = k; fresh(el); if (k === 'edit') { down($('#jwLog')); $('.jwk-o textarea', el.closest('.jwk-q')).focus(); } }; const go1 = () => { if (!ok()) return; const edit = g.sel[key] === 'edit'; const t = (g.own[key] || '').trim(); delete g.sel[key]; delete g.own[key]; if (edit) JWK.change(s, t); else JWK.confirm(s, 'confirm'); };
    return `<div class="jwk-q" id="jwkAsk">${askHead(key, s.ask === 'intent' ? 'Is the summary of your intent right?' : 'Is the summary of the requirements right?')}<div class="jwk-qb" ${g.shut[key] ? 'hidden' : ''}>${[['confirm', 'confirm'], ['edit', 'Edit something']].map(([k, l]) => `<label class="jwk-op"><input type="radio" name="jwkAsk" value="${k}" ${v === k ? 'checked' : ''} data-chg="${cb(pick(k))}"><span>${l}</span></label>`).join('')}
      <div class="jwk-o" ${v === 'edit' ? '' : 'hidden'}><textarea rows="3" aria-label="What should change?" placeholder="What should change?" data-inp="${cb(el => { g.own[key] = el.value; fresh(el); })}">${esc(g.own[key] || '')}</textarea></div><ui5-button design="Emphasized" class="jw-submit" ${ok() ? '' : 'disabled'} data-cb="${cb(go1)}">Submit Answer</ui5-button></div></div>`;
  }
  function item(s, m) {
    if (m.k === 'user') return bubble(m.t); if (m.k === 'step') return stepRow(s, m); if (m.k === 'text') return `${words(m.md)}${copyB(m.md)}`; if (m.k === 'q') return question(s, m); if (m.k === 'stop') return `<div class="jwk-s off">${I('stop')}<span class="t">Stopped by you. Send a message to go on.</span></div>`;
    if (m.k === 'tools') return `<div class="jwk-tools ${m.open ? 'open' : ''}"><a class="jwk-s hd" role="button" tabindex="0" aria-expanded="${!!m.open}" data-cb="${cb(() => { m.open = !m.open; save(); paint(s, 1); })}">${I(m.open ? 'navigation-down-arrow' : 'wrench')}<span class="t">Called ${plural(m.items.length, 'tool')}</span>${m.open ? '' : `<span class="ms">${time(m.items)} ${I('slim-arrow-right')}</span>`}</a>${m.open ? `<div class="jwk-tl">${m.items.map(x => stepRow(s, x)).join('')}</div>` : ''}</div>`;
    return '';
  }
  const log = s => `${s.chat.map(m => item(s, m)).join('')}${s.busy ? `<div class="jwk-w" role="status"><span class="jw-spin"></span>${esc(s.busy === 'Working…' ? 'Thinking' : s.busy)}</div>` : s.ask ? confirmBox(s) : ''}`;
  // UI5 controls grow after they are drawn, so the way to the end is repeated
  const down = el => { el.scrollTop = el.scrollHeight; [0, 60, 250, 600].forEach(t => setTimeout(() => { if (el.isConnected) el.scrollTop = el.scrollHeight; }, t)); }; const near = el => el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  // still: something was opened or closed, so the place stays
  function paint(s, still) { const el = $('#jwLog'); if (!el || el.dataset.sid !== s.id) return; const end = !still && near(el); (el.querySelector(':scope > .jwk-col') || el).innerHTML = log(s); if (end) down(el); const st = $('#jwkStop'); if (st) st.hidden = !s.busy; }
  const send = (s, raw) => { const t = String(raw || '').trim(); if (!t) return; if (s.busy) { toast('Joule is still working. Stop it, or wait for the end of the step.'); return; } g.msg[s.id] = ''; const m = $('#jwMsg'); if (m) m.value = ''; g.near[s.id] = true; (s.ga ? JWK.send : X.chatSend)(s, t); };
  const box = s => `<div class="jwk-box"><textarea id="jwMsg" rows="2" aria-label="Message to Joule" placeholder="Message Joule…" data-inp="${cb(el => $('#jwkSend').classList.toggle('pale', !el.value.trim()))}" data-enter="${cb(el => send(s, el.value))}">${esc(g.msg[s.id] || '')}</textarea><div class="jwk-bf"><span class="grow"></span><button type="button" id="jwkStop" class="jwk-stop" title="Stop" aria-label="Stop" ${s.busy ? '' : 'hidden'} data-cb="${cb(() => { s.halt = 1; })}"><i></i></button>${icb('jwkSend', I('paper-plane'), 'Send message', () => send(s, $('#jwMsg').value), `jw-send ${g.msg[s.id] ? '' : 'pale'}`)}</div></div><p class="jw-ai">Joule uses AI. Verify results.</p>`;
  const chat = s => `<aside class="jwg-chat" id="jwgChat" style="${g.cw && !onPhone.matches ? `width:${g.cw}px` : ''}"><div class="jwg-grip" id="jwgGrip" title="Drag to change the width"></div><div class="jwg-cht"><b>${esc(s.name)}</b>${onPhone.matches ? icb('', I('decline'), 'Close the chat', () => { g.sheet = ''; render(); }) : ''}</div><div class="jwk-log" id="jwLog" data-sid="${s.id}">${log(s)}</div>${box(s)}</aside>`;
  // before the intent is written, the chat has the whole page
  const talk = s => `<div class="jwg-full"><header class="jwg-hd" id="jwgHd"><div class="jwg-hw"><span class="jwg-l">${icb('jwgList', PANEL.left, listOn(s) ? 'Hide solutions' : 'Show solutions', () => flipList(s))}<b class="jwg-nm">${esc(s.name)}</b></span></div></header><div class="jwk-log" id="jwLog" data-sid="${s.id}"><div class="jwk-col">${log(s)}</div></div><div class="jwk-col">${box(s)}</div></div>`;

  /* ---------- the page ---------- */
  // what has to survive when the page is drawn again: an open document, the text in the message box, scroll positions
  function keep() {
    const root = $('.jwg[data-sid]'); if (!root) return; const id = root.dataset.sid; JWP.flush(); const m = $('#jwMsg'); if (m) { g.msg[id] = m.value; g.focus = document.activeElement === m ? [m.selectionStart, m.selectionEnd] : null; }
    const l = $('#jwLog'); if (l) { g.near[id] = near(l); g.top[`chat|${id}`] = l.scrollTop; } const i = $('#jwgIn'); if (i) g.top[i.dataset.k] = i.scrollTop; const d = $('#jwgSide'); if (d) g.top[`side|${id}`] = d.scrollTop;
  }
  function grip() {
    const el = $('#jwgGrip'); if (!el) return; el.addEventListener('pointerdown', e => {
      e.preventDefault(); const c = $('#jwgChat'); const w = c.offsetWidth; const x = e.clientX; el.setPointerCapture(e.pointerId); const max = c.parentElement.offsetWidth - 420;
      const move = v => { g.cw = Math.round(Math.max(260, Math.min(max, w + x - v.clientX))); c.style.width = `${g.cw}px`; }; el.addEventListener('pointermove', move); el.addEventListener('pointerup', () => { el.removeEventListener('pointermove', move); window.dispatchEvent(new Event('resize')); }, { once: true });
    });
  }
  function develop(ctx, s) {
    if (!IAS.isDev() && !IAS.isAdmin()) return { html: `<div class="jwg start">${noRole()}</div>` };
    keep(); const list = listOn(s) && (sols().length || s) ? listPane(s) : ''; if (!s) return { html: `${list}<div class="jwg start">${createPage()}</div>`, after: () => { if (!onPhone.matches && !list) $('#jwDesc')?.focus(); } };
    let [, , part, ...rest] = ctx.parts; const full = s.phase < 1; if (part === 'deployment') { part = 'manage'; rest = ['history']; } if (!part) part = s.phase >= 5 ? 'solution' : ['intent', 'intent', 'requirement', 'specification', 'specification'][s.phase]; if (full) JWP.flush();
    Object.assign(AT, { part, rest, area: part === 'manage' ? 'manage' : 'develop', file: part === 'file' ? rest[0] || '' : '', flow: part === 'solution' && s.phase >= 5 && s.assets.some(a => a.kind === 'n8n Workflow' && a.name === decodeURIComponent(rest[0] || '')) }); let html; let page = null;
    if (full) html = talk(s);
    else {
      page = AT.area === 'manage' ? JWG.manage.page(s, rest) : JWP.page(s, part, rest); const k = `${s.id}|${part}|${rest.join('/')}`;
      html = `<div class="jwg-main"><header class="jwg-hd" id="jwgHd">${header(s, AT.area)}</header><div class="jwg-ws ${sideOn() ? '' : 'noside'}">${sideOn() ? `<nav class="jwg-side" id="jwgSide" data-sid="${s.id}" aria-label="${AT.area === 'manage' ? 'Manage' : 'Solution'}">${sideHtml(s)}</nav>` : ''}
        <section class="jwg-card" id="jwgBody"><div class="jwg-bh">${icb('jwgSideT', PANEL.left, sideOn() ? 'Hide the navigation' : 'Show the navigation', flipSide)}<b class="jwg-bt" title="${esc(page.title)}">${esc(page.title)}</b>${page.sub || ''}<span class="grow"></span>${page.act || ''}</div><div class="jwg-in ${page.cls || ''}" id="jwgIn" data-k="${esc(k)}">${page.html}</div>${page.foot ? `<div class="jwg-bf">${page.foot}</div>` : ''}</section></div></div>${chatOn() ? chat(s) : ''}`;
    }
    return { html: `${list}<div class="jwg ${full ? 'talk' : ''} ${onPhone.matches && g.sheet ? `sheet-${g.sheet}` : ''}" data-sid="${s.id}">${html}</div>`, after: () => {
      if (page && page.after) page.after($('#jwgIn')); const i = $('#jwgIn'); if (i) i.scrollTop = g.top[i.dataset.k] || 0; const d = $('#jwgSide'); if (d) d.scrollTop = g.top[`side|${s.id}`] || 0; const l = $('#jwLog'); if (l) { if (g.near[s.id] === false) l.scrollTop = g.top[`chat|${s.id}`] || 0; else down(l); }
      const m = $('#jwMsg'); if (m && g.focus) { m.focus(); m.setSelectionRange(...g.focus); } g.focus = null; grip();
    } };
  }
  // something changed in the background, for example a deployment: draws only what shows it
  function refresh(s) { if (!onSol(s)) return; const h = $('#jwgHd'); if (h && s.phase >= 1 && $('.jwg-seg', h)) h.innerHTML = header(s, AT.area); side(s); paint(s); if (AT.area === 'manage' && !$('.overlay')) render(); else if (AT.part === 'solution' && !AT.rest.length && !$('.overlay')) render(); }
  return { g, url, visit, I, icb, btn, PANEL, PURPLE, NEW, about, listPane, createDlg, hosts, header, actions, gitMenu: () => [], download, deployPop, section, row, side, tree, paint, refresh, develop, chatOn, sideOn, AT, emit, manage: { side: () => '', page: () => ({ title: 'Manage', html: '' }) } };
})();
