/* BTP Cockpit frame and overview pages, rebuilt against real cockpit screenshots in the MyNotes SAP chapters
   (sa-overview-general, sa-cloud-foundry-enabled, dir-managed-overview, acct-account-explorer) and SAP Help
   "Navigate in the Cockpit", "Enable Environment or Create Environment Instance", "Change Subaccount Details".
   - Favorites & Recent (side navigation, all levels), What's New, Give Feedback and Help (shell bar)
   - Directory Overview and Subaccount Overview as object pages: anchor bar, General with pictograms, environments, entitlements */
'use strict';
(function () {
  const C = window.Cockpit; const base = '#/cockpit';
  const SA = id => S.subaccounts.find(s => s.id === id);
  const DIR = id => S.directories.find(d => d.id === id);
  const KIND = { sa: 'Subaccount', dir: 'Directory', ga: 'Global Account' };
  const objOf = f => f.kind === 'sa' ? SA(f.id) : f.kind === 'dir' ? DIR(f.id) : (f.id === S.ga.id ? S.ga : null);
  const hrefOf = f => f.kind === 'sa' ? C.saH(objOf(f)) : f.kind === 'dir' ? `${base}/dir/${f.id}/overview` : `${base}/ga/explorer`;
  const iconOf = f => f.kind === 'sa' ? C.SA_ICON : f.kind === 'dir' ? C.DIR_ICON : 'world';
  function pathOf(o, isSa) { const p = [S.ga.name]; const ds = []; let d = isSa ? (o.dir && DIR(o.dir)) : (o.parent && DIR(o.parent)); while (d) { ds.unshift(d.name); d = d.parent ? DIR(d.parent) : null; } return [...p, ...ds].join(' / '); }
  const mono = v => `<span class="mono">${esc(v)}</span>`;
  const copyBtn = v => `<ui5-button class="inl" design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => copy(v))}"></ui5-button>`;
  const extLink = (label, url) => `<ui5-link href="${esc(url)}" target="_blank" end-icon="action">${esc(label)}</ui5-link>`;

  /* ======================= FAVORITES & RECENT ======================= */
  C.GA.favorites = () => {
    C.ensure();
    const favs = S.ga.home.favs.filter(f => objOf(f));
    const rec = (S.ga.recent || []).filter(f => objOf(f));
    const cols = visited => [
      { h: 'Name', f: f => `<span class="tname"><ui5-icon name="${iconOf(f)}"></ui5-icon><a href="${hrefOf(f)}">${esc(objOf(f).name)}</a></span>` },
      { h: 'Type', f: f => KIND[f.kind] + (f.kind === 'dir' && objOf(f).manageEnt ? ' (Managed)' : '') },
      { h: 'Region', f: f => f.kind === 'sa' ? flag(objOf(f).region) + esc(region(objOf(f).region).label) : '<span class="muted">-</span>' },
      { h: 'Path', f: f => f.kind === 'ga' ? '<span class="muted">-</span>' : esc(pathOf(objOf(f), f.kind === 'sa')) },
      ...(visited ? [{ h: 'Last Visited', f: f => fmtDate(f.at) }] : []),
      { h: '', w: '4rem', f: f => { const on = C.isFavE(f.kind, f.id); return `<ui5-button design="Transparent" icon="${on ? 'favorite' : 'unfavorite'}" tooltip="${on ? 'Remove from Favorites' : 'Add to Favorites'}" data-cb="${cb(() => C.toggleFavE(f.kind, f.id))}"></ui5-button>`; } }];
    return head('Favorites & Recent') + '<div class="subline">Global accounts, directories and subaccounts you marked with the star, and the ones you opened last.</div>' +
      anchors([{ id: 'fav', label: `Favorites (${favs.length})` }, { id: 'recent', label: `Recently Visited (${rec.length})` }]) +
      learn('Choose the star (☆) in the title of any global account, directory or subaccount page to add it to <b>Favorites</b>. They also show on the <b>Favorites</b> card of the Home page.', 'docs') +
      osec('fav', `Favorites (${favs.length})`, favs.length ? table(cols(false), favs) : illus('NoSavedItems', 'No favorites yet', 'Choose the star in the title of a directory or subaccount page to add it here.', '', 'Spot'), { bare: false }) +
      osec('recent', `Recently Visited (${rec.length})`, rec.length ? table(cols(true), rec) : illus('NoActivities', 'Nothing visited yet', 'Directories and subaccounts you open appear here.', '', 'Spot'),
        { actions: rec.length ? btn('Clear List', () => { S.ga.recent = []; commit('List cleared'); }, 'ghost') : '' });
  };

  /* ======================= SHELL BAR: WHAT'S NEW, FEEDBACK, HELP ======================= */
  const NEWS = [
    { d: '2026-11-27', t: 'Home screen with cards', x: 'The new Home page shows your favorites, frequently used instances and subscriptions, and quick access to subaccounts. Choose Edit Home to add or remove cards.', a: 'Account Administration' },
    { d: '2026-11-13', t: 'Favorites & Recent', x: 'Mark global accounts, directories and subaccounts as favorites with the star in the page title and find them, with your recently visited ones, in Favorites & Recent.', a: 'Cockpit' },
    { d: '2026-10-30', t: 'Budgets for costs', x: 'Global accounts with consumption-based contracts can define budgets with thresholds and get notified when costs reach them (Costs and Usage → Budgets).', a: 'Costs and Usage' },
    { d: '2026-10-16', t: 'Consent requests in System Landscape', x: 'Ask the owners of other global accounts for consent before you include their systems in a formation.', a: 'System Landscape' },
    { d: '2026-10-02', t: 'Export of the account hierarchy', x: 'Export the directories and subaccounts of the Account Explorer to a Microsoft Excel file.', a: 'Account Explorer' },
    { d: '2026-09-18', t: 'Labels for directories and subaccounts', x: 'Filter the Account Explorer by your own labels, for example cost center or stage.', a: 'Account Explorer' },
  ];
  C.whatsNew = opener => {
    $$('ui5-popover.newspop').forEach(p => p.remove());
    const pop = document.createElement('ui5-popover'); pop.className = 'newspop'; pop.setAttribute('placement', 'Bottom'); pop.setAttribute('header-text', "What's New"); pop.style.width = '26rem';
    pop.innerHTML = `<ui5-list>${NEWS.map(n => `<ui5-li-custom><div class="news"><div class="small muted">${fmtDay(n.d)} · ${esc(n.a)}</div><b>${esc(n.t)}</b><div class="small">${esc(n.x)}</div></div></ui5-li-custom>`).join('')}</ui5-list>
      <div slot="footer" class="dlg-foot" style="justify-content:space-between">${extLink("All What's New for SAP BTP", 'https://help.sap.com/whats-new/cf0cb2cb149647329b5d02aa96303f56')}<ui5-button design="Transparent" id="newsClose">Close</ui5-button></div>`;
    pop.addEventListener('close', () => pop.remove());
    document.body.appendChild(pop); pop.opener = opener; pop.open = true;
    $('#newsClose', pop).addEventListener('click', () => { pop.open = false; });
  };
  C.feedback = () => {
    let rating = 0;
    const { d, close } = dialogShell('Give Feedback', 'sm');
    d.innerHTML = `<div class="dlg-content"><p style="margin-top:0">How satisfied are you with the SAP BTP cockpit?</p>
      <ui5-rating-indicator id="fbRate" max="5" value="0" accessible-name="Rating"></ui5-rating-indicator>
      <div class="field" style="margin-top:1rem"><ui5-label for="fbText" show-colon>Tell us more (optional)</ui5-label><ui5-textarea id="fbText" rows="4" maxlength="1000" show-exceeded-text placeholder="What do you like? What could be better?"></ui5-textarea></div>
      <ui5-checkbox id="fbContact" text="You may contact me about my feedback" wrapping-type="Normal"></ui5-checkbox>
      <p class="hint">Your feedback is anonymous unless you allow contact. In MyBTP nothing is sent anywhere.</p><div id="fbErr"></div></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="fbSend">Send</ui5-button>${btn('Cancel', close, 'ghost')}</div>`;
    $('#fbRate', d).addEventListener('change', e => { rating = e.target.value; });
    $('#fbSend', d).addEventListener('click', () => { if (!rating) { $('#fbErr', d).innerHTML = '<ui5-message-strip design="Negative" hide-close-button>Choose a rating first.</ui5-message-strip>'; return; } close(); toast('Thank you for your feedback'); });
  };
  C.help = opener => showMenu(opener, [
    { label: 'Documentation', icon: 'course-book', fn: () => window.open('https://help.sap.com/docs/btp', '_blank') },
    { label: 'SAP Discovery Center', icon: 'explorer', fn: () => window.open('https://discovery-center.cloud.sap/', '_blank') },
    { label: 'Tutorials for Developers', icon: 'e-learning', fn: () => window.open('https://developers.sap.com/tutorial-navigator.html', '_blank') },
    { label: 'SAP Learning', icon: 'education', fn: () => window.open('https://learning.sap.com/', '_blank') },
    { label: 'SAP Community', icon: 'discussion-2', fn: () => window.open('https://community.sap.com/t5/technology/ct-p/technology', '_blank') },
    null,
    { label: 'Report an Incident', icon: 'message-error', fn: () => window.open('https://me.sap.com/servicessupport', '_blank') },
    { label: 'About', icon: 'hint', fn: () => infoDlg('About SAP BTP Cockpit', facts([['Product', 'SAP BTP cockpit (imitation in MyBTP)'], ['Global Account', esc(S.ga.name)], ['Region of the cockpit', 'Europe (Frankfurt)'], ['Version', '2026.12 (dummy)'], ['UI technology', 'SAP Fiori Horizon, UI5 Web Components']], 1) + '<p class="small muted">MyBTP is a learning dummy and is not affiliated with SAP.</p>') },
  ]);

  /* ======================= DIRECTORY OVERVIEW ======================= */
  C.DIRP.overview = d => {
    C.ensure();
    const subs = S.subaccounts.filter(s => s.dir === d.id); const dirs = S.directories.filter(x => x.parent === d.id);
    const ents = d.manageEnt ? (d.ents || []) : [];
    const acts = (d.manageEnt ? btn('Disable Entitlement Management', () => go(`${base}/dir/${d.id}/entity-assignments`), 'ghost') : btn('Enable Entitlement Management', () => go(`${base}/dir/${d.id}/entity-assignments`), 'ghost')) +
      btn('Edit', () => C.editDirectory(d)) + menuBtn('⋯', C.dirMenu(d).filter(i => !i || !/Favorites|^Edit$/.test(i.label)));
    const general = `<div class="pictos">${picto('list', dirs.length, 'Directories')}${picto(C.SA_ICON, subs.length, 'Subaccounts')}${picto('request', ents.length, 'Entitlements', d.manageEnt ? `${base}/dir/${d.id}/entity-assignments` : '')}</div>` +
      factCols([[['Directory ID', mono(d.guid) + copyBtn(d.guid)], ['Description', esc(d.desc || '-')], ['Labels', (d.labels || []).map(l => `<ui5-tag design="Neutral" hide-state-icon>${esc(l)}</ui5-tag>`).join(' ') || '-']],
        [['Created By', esc(d.createdBy || S.me.email)], ['Created On', fmtLong(d.created)], ['Changed On', fmtLong(d.changed || d.created)]],
        [['Directory Features', [d.manageEnt && 'Manage Entitlements', d.manageUsers && 'Manage Authorizations'].filter(Boolean).join(', ') || 'Default (group and filter only)'], ['Parent', esc(d.parent ? DIR(d.parent).name : S.ga.name + ' (global account)')]]]);
    const entTable = table([{ h: 'Service', f: e => esc(svc(e.svc).name) }, { h: 'Plan', f: e => `${esc(e.plan)} <ui5-button class="inl" design="Transparent" icon="message-information" tooltip="Plan details" data-cb="${cb(el => planInfo(el, e))}"></ui5-button>` },
      { h: 'Quota Assignment', f: e => quotaText(e) }], ents, { empty: 'No entitlements are assigned to this directory.' });
    const secs = [{ id: 'general', label: 'General' }, ...(d.manageEnt ? [{ id: 'ents', label: 'Entitlements' }] : [])];
    return head(`Directory${d.manageEnt ? ' (Managed)' : ''}: ${esc(d.name)} - Overview`, acts) + `<div class="subline">${esc(pathOf(d, false))} / ${esc(d.name)}</div>` + anchors(secs) +
      learn('A <b>directory</b> groups subaccounts (and other directories). With <b>entitlement management</b> it holds quota for its subaccounts; with <b>user management</b> it has its own members and role collections.', 'docs') +
      osec('general', 'General', general) + (d.manageEnt ? osec('ents', 'Entitlements', entTable) : '');
  };
  function factCols(cols) { return `<div class="factcols">${cols.map(c => `<div>${c.map(([k, v]) => `<div class="fact"><span class="k">${esc(k)}:</span> <span class="v">${v}</span></div>`).join('')}</div>`).join('')}</div>`; }
  function quotaText(e) { const p = planOf(e.svc, e.plan); return e.qty == null || p.kind === 'subscription' ? '1 shared units' : `${e.qty} ${e.qty === 1 ? 'unit' : 'units'}`; }
  function planInfo(opener, e) {
    const c = svc(e.svc); const p = planOf(e.svc, e.plan);
    $$('ui5-popover.planpop').forEach(x => x.remove());
    const pop = document.createElement('ui5-popover'); pop.className = 'planpop'; pop.setAttribute('header-text', `${c.name} (${e.plan})`); pop.style.maxWidth = '24rem';
    pop.innerHTML = `<div style="padding:.75rem 1rem">${facts([['Technical Name', mono(c.tech)], ['Plan', esc(e.plan)], ['Type', p.kind === 'subscription' ? 'Application (subscription)' : p.kind === 'environment' ? 'Environment' : 'Service (instance)'], ['Description', esc(p.desc || c.desc)]], 1)}</div>`;
    pop.addEventListener('close', () => pop.remove()); document.body.appendChild(pop); pop.opener = opener; pop.open = true;
  }
  C.factCols = factCols; C.quotaText = quotaText; C.planInfo = planInfo;

  /* ======================= SUBACCOUNT OVERVIEW ======================= */
  C.SAP.overview = sa => {
    C.ensure();
    const r = region(sa.region); const nIS = sa.insts.length + sa.subs.length;
    const general = `<div class="pictos">${picto('request', sa.ents.length, 'Entitlements', C.saH(sa, 'entitlements'))}${picto('add-product', nIS, 'Instances and Subscriptions', C.saH(sa, 'instances'))}</div>` +
      factCols([
        [['Subdomain', mono(sa.subdomain) + copyBtn(sa.subdomain)], ['Tenant ID', mono(sa.tenantId) + copyBtn(sa.tenantId)], ['Subaccount ID', mono(sa.saId) + copyBtn(sa.saId)], ['Created By', esc(sa.createdBy || S.me.email)], ['Created On', fmtLong(sa.created)], ['Modified On', fmtLong(sa.modified || sa.created)]],
        [['Provider', esc(r.provider)], ['Region', `${flag(sa.region)}${esc(r.label)}`], ['Environment', 'Multi-Environment'], ['Parent', esc(sa.dir ? DIR(sa.dir).name : S.ga.name + ' (global account)')]],
        [['Used for Production', sa.usedForProd ? 'Yes' : 'No'], ['Beta Features', sa.beta ? 'Enabled' : 'Disabled'], ['Description', esc(sa.desc || '-')], ['Labels', (sa.labels || []).map(l => `<ui5-tag design="Neutral" hide-state-icon>${esc(l)}</ui5-tag>`).join(' ') || '-']]]) +
      `<p style="margin:.75rem 0 0"><ui5-link data-cb="${cb(C.auditLog)}" end-icon="inspect">Open in Audit Log Viewer</ui5-link></p>`;
    const memMb = (sa.ents.find(e => e.svc === 'cloudfoundry' && e.plan === 'MEMORY')?.qty || 0) * 1024;
    const cf = sa.cf ? `${factCols([[['API Endpoint', `${extLink(sa.cf.api, sa.cf.api)}`], ['Org Name', esc(sa.cf.org)], ['Org ID', mono(sa.cf.orgId) + copyBtn(sa.cf.orgId)], ['Org Memory Limit', `${memMb}MB`]]])}
        ${sa.cf.creating ? '<p><ui5-tag design="Information" hide-state-icon><ui5-icon slot="icon" name="synchronize"></ui5-icon>The org is currently being created</ui5-tag></p>' : ''}
        <div class="tcard-h" style="margin-top:.5rem"><h3>Spaces (${sa.cf.spaces.length})</h3><span class="grow"></span>${btn('Create Space', () => C.createSpace(sa))}</div>` +
        table([{ h: 'Name', f: s => `<a href="${C.saH(sa, 'space/' + encodeURIComponent(s.name))}">${esc(s.name)}</a>` }, { h: 'Applications', f: s => s.apps.length }, { h: 'Service Instances', f: s => sa.insts.filter(i => i.space === s.name).length }], sa.cf.spaces, { empty: 'No spaces defined in this subaccount' })
      : `<p style="margin-top:0">You are currently not using Cloud Foundry capabilities.</p>${btn('Enable Cloud Foundry', () => C.enableCf(sa))}`;
    const kyma = sa.kyma ? factCols([[['Instance Name', esc(sa.kyma.name)], ['Plan', esc(sa.kyma.plan)], ['Status', badge(sa.kyma.status)]], [['Console URL', sa.kyma.status === 'Created' ? extLink(`https://console.c-${sa.subdomain.slice(-4)}.kyma.ondemand.com`, 'https://kyma-project.io/') : '-'], ['KubeconfigURL', sa.kyma.status === 'Created' ? `<ui5-link data-cb="${cb(() => kubeconfig(sa))}">Download Kubeconfig</ui5-link>` : '-']]])
      : `<p style="margin-top:0">You are currently not using Kyma capabilities.</p>${btn('Enable Kyma', () => C.enableKyma(sa))}`;
    const entTable = table([{ h: 'Service', f: e => esc(svc(e.svc).name) }, { h: 'Plan', f: e => `${esc(e.plan)} <ui5-button class="inl" design="Transparent" icon="message-information" tooltip="Plan details" data-cb="${cb(el => planInfo(el, e))}"></ui5-button>` },
      { h: 'Quota Assignment', f: e => quotaText(e) }], sa.ents, { empty: 'No entitlements. Choose Edit on the Entitlements page to add service plans.' });
    return head(`Subaccount: ${esc(sa.name)} - Overview`, btn('Edit', () => C.editSubaccount(sa)) + menuBtn('⋯', C.saMenu(sa).filter(i => !i || !/Favorites|^Edit$/.test(i.label)))) +
      anchors([{ id: 'general', label: 'General' }, { id: 'cf', label: 'Cloud Foundry Environment' }, { id: 'kyma', label: 'Kyma Environment' }, { id: 'ents', label: 'Entitlements' }]) +
      learn('This is the <b>subaccount</b> home. The anchor bar jumps to its sections: General facts, the runtime environments (Cloud Foundry, Kyma) and the entitlements. Enabling an environment needs a free entitlement for it.') +
      osec('general', 'General', general) +
      osec('cf', 'Cloud Foundry Environment', cf, { actions: sa.cf ? btn('Disable Cloud Foundry', () => confirmDlg('Disable Cloud Foundry', `Disable Cloud Foundry in <b>${esc(sa.name)}</b>? This deletes the org <b>${esc(sa.cf.org)}</b> with all its spaces, applications and service instances.`, () => { sa.cf = null; sa.insts = sa.insts.filter(i => !i.space); commit('Cloud Foundry environment disabled'); }, 'Disable', true), 'ghost') : '' }) +
      osec('kyma', 'Kyma Environment', kyma, { actions: sa.kyma ? btn('Disable Kyma', () => confirmDlg('Disable Kyma', `Delete the Kyma runtime <b>${esc(sa.kyma.name)}</b>? All workloads in the cluster are lost.`, () => { sa.kyma = null; commit('Kyma runtime is being deleted'); }, 'Disable', true), 'ghost') : '' }) +
      osec('ents', 'Entitlements', entTable, { actions: `<ui5-link href="${C.saH(sa, 'entitlements')}">Configure Entitlements</ui5-link>` });
  };
  function kubeconfig(sa) {
    const yml = `apiVersion: v1\nkind: Config\ncurrent-context: ${sa.kyma.name}\nclusters:\n- name: ${sa.kyma.name}\n  cluster:\n    server: https://api.c-${sa.subdomain.slice(-4)}.kyma.ondemand.com\ncontexts:\n- name: ${sa.kyma.name}\n  context:\n    cluster: ${sa.kyma.name}\n    user: ${S.me.email}\nusers:\n- name: ${S.me.email}\n  user:\n    exec:\n      apiVersion: client.authentication.k8s.io/v1beta1\n      command: kubectl\n      args: [oidc-login, get-token, --oidc-issuer-url=https://kyma.accounts.ondemand.com]\n# dummy file from MyBTP\n`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([yml], { type: 'text/yaml' })); a.download = 'kubeconfig.yaml'; a.click(); toast('kubeconfig.yaml downloaded');
  }
})();
