/* SAP Integration Suite: access, state, shell (side navigation, toolbar), Home page, Activate/Manage Capabilities.
   Sources: SAP Help "Working with SAP Integration Suite Home", "Activating and Managing Capabilities",
   "Configuring User Access"; tutorial cp-starter-isuite-onboard-subscribe (screenshots). */
'use strict';
(function () {
  const IS = window.IS = window.IS || { ui: {}, pages: {} };
  IS.ui = Object.assign({ q: {}, sel: {}, sort: {} }, IS.ui || {});
  const TECH = 'integrationsuite';
  const H = (...p) => '#/integration-suite' + (p.filter(x => x !== undefined && x !== '').length ? '/' + p.filter(x => x !== undefined && x !== '').join('/') : '');
  IS.H = H; IS.TECH = TECH;
  const I = (n, cls = '') => `<ui5-icon name="${n}" class="${cls}"></ui5-icon>`; IS.I = I;
  IS.me = () => S.me.email;
  // capabilities this dummy builds; the others are "not available in your service plan" (guess, see GUESSES.md)
  IS.BUILT = ['ci', 'apim'];

  /* ---------- data ---------- */
  IS.ensure = () => {
    if (!S.isSeeded) {
      S.isSeeded = true;
      const sa = S.subaccounts.find(x => x.id === 'sa-build');
      if (sa) {
        if (!sa.ents.some(e => e.svc === TECH)) sa.ents.push({ svc: TECH, plan: 'enterprise_agreement', qty: null });
        if (!sa.subs.some(s => s.svc === TECH)) sa.subs.push({ svc: TECH, plan: 'enterprise_agreement', status: 'Subscribed', created: '2026-11-25T08:30:00Z' });
        if (window.Cockpit && Cockpit.addAppRcs) Cockpit.addAppRcs(sa, TECH);
        const me = sa.users.find(u => u.email === S.me.email); if (me && !me.rcs.includes('Integration_Provisioner')) me.rcs.push('Integration_Provisioner');
      }
    }
    if (!S.is) S.is = { v: 1, sa: '', caps: {}, pkgs: [], recent: [], seq: 1, tenant: '' };
    return S.is;
  };
  window.AFTER_LOAD = window.AFTER_LOAD || []; window.AFTER_LOAD.push(IS.ensure);
  IS.st = () => IS.ensure();
  IS.sas = () => S.subaccounts.filter(sa => sa.subs.some(s => s.svc === TECH && s.status === 'Subscribed'));
  IS.access = () => {
    const D = IS.st(); const list = IS.sas();
    if (!list.length) return { err: 'nosub' };
    let sa = list.find(x => x.id === D.sa) || list[0]; D.sa = sa.id;
    if (!D.tenant) D.tenant = sa.subdomain || 'integration-tenant';
    const me = sa.users.find(u => u.email === S.me.email); const rcs = me ? me.rcs : [];
    const capRcs = IS.CAPS.flatMap(c => c.rcs);
    if (!rcs.includes('Integration_Provisioner') && !rcs.some(r => capRcs.includes(r))) return { err: 'norole', sa };
    return { sa, me, rcs };
  };
  IS.hasRc = names => { const c = IS.access(); return !!c.rcs && c.rcs.some(r => names.includes(r)); };
  IS.active = id => (IS.st().caps[id] || {}).status === 'Active';
  // what the user may do with Cloud Integration (personas, SAP Help "Personas for Cloud Integration")
  IS.ciRole = () => { const c = IS.access(); if (!c.rcs) return ''; return c.rcs.includes('PI_Administrator') ? 'admin' : c.rcs.includes('PI_Integration_Developer') ? 'dev' : c.rcs.includes('PI_Business_Expert') ? 'expert' : c.rcs.includes('PI_Read_Only') ? 'read' : ''; };
  IS.canDesign = () => ['admin', 'dev'].includes(IS.ciRole());
  IS.recent = (kind, name, href) => { const r = IS.st().recent; const i = r.findIndex(x => x.href === href); if (i >= 0) r.splice(i, 1); r.unshift({ kind, name, href, at: now() }); r.length = Math.min(r.length, 8); };

  /* ---------- shell ---------- */
  const ORDER = ['Home', 'Discover', 'Design', 'Test', 'Configure', 'Monitor', 'Analyze', 'Engage', 'Inspect', 'Settings'];
  function nav() {
    const ci = IS.active('ci'); const items = [{ label: 'Home', icon: 'home', href: H('home') }];
    if (ci) {
      items.push({ label: 'Discover', icon: 'explorer', children: [{ label: 'Integrations', href: H('discover', 'integrations') }] });
      items.push({ label: 'Design', icon: 'edit', children: [{ label: 'Integrations and APIs', href: H('design', 'integrations') }] });
    }
    (IS.navMore || []).forEach(f => f(items));
    const at = x => (ORDER.indexOf(x.label) + 1 || 99); return items.sort((a, b) => at(a) - at(b)); // every file adds its items, SAP's order is fixed
  }
  const NEWS = [
    ['Edge Integration Cell', 'Run integration flows and APIs in your own Kubernetes cluster while designing them in the cloud.'],
    ['Generative AI-based integration flow generation', 'Describe a scenario in words and get a first integration flow proposal (premium plans).'],
    ['Groovy 4 script step', 'Script step version 2.0 runs on Groovy 4.0. Check your scripts for incompatibilities in the Problems view.'],
    ['Design Guidelines view', 'Check an integration flow against SAP design guidelines before you deploy it.'],
  ];
  function shellItems() {
    return [
      { icon: 'sys-help', text: 'Help', fn: el => showMenu(el, [['Working with the Home Page', 'working-with-sap-integration-suite-home'], ['Activating and Managing Capabilities', 'activating-and-managing-capabilities'], ['Creating an Integration Package', 'creating-integration-package'], ['Overview of Integration Flow Editor', 'overview-of-integration-flow-editor']].map(([l, s]) => ({ label: l, icon: 'sys-help', fn: () => window.open('https://help.sap.com/docs/integration-suite/sap-integration-suite/' + s, '_blank') }))) },
      { icon: 'headset', text: 'Get Support', fn: supportDlg },
      { icon: 'world', text: 'Navigation Links', fn: el => showMenu(el, [{ label: 'SAP Business Accelerator Hub', icon: 'action', fn: () => window.open('https://api.sap.com/', '_blank') }, { label: 'SAP BTP Cockpit', icon: 'it-system', fn: () => go('#/cockpit') }, ...(IS.active('ci') || IS.active('apim') ? [{ label: 'Developer Hub', icon: 'source-code', fn: () => go(H('devhub')) }] : []), ...(IS.dv && IS.dv.compOn() ? [{ label: 'API Composition Navigator', icon: 'explorer', fn: () => go(H('devhub', 'graph')) }] : [])]) },
      { icon: 'marketing-campaign', text: 'News and Announcements', fn: newsPop },
    ];
  }
  function newsPop(el) {
    const pop = document.createElement('ui5-popover'); pop.setAttribute('header-text', 'News and Announcements'); pop.setAttribute('placement', 'Bottom'); pop.className = 'is-news';
    pop.innerHTML = `<ui5-list>${NEWS.map(([t, d]) => `<ui5-li-custom><div class="is-nw"><b>${esc(t)}</b><span>${esc(d)}</span></div></ui5-li-custom>`).join('')}</ui5-list>`;
    document.body.appendChild(pop); pop.opener = el; pop.open = true; pop.addEventListener('close', () => pop.remove());
  }
  function supportDlg() {
    const c = IS.access();
    form({ title: 'Get Support', size: 'wide', intro: 'Built-in support collects the context of the current screen, so SAP support can help you faster.',
      fields: [{ name: 'k', label: 'What do you want to do?', type: 'radio', value: 'search', options: [{ v: 'search', l: 'Search SAP Knowledge Base', d: 'Find SAP Notes and Knowledge Base Articles for your issue.' }, { v: 'case', l: 'Create a Case', d: 'Report an incident to SAP. Component LOD-HCI-PI for Cloud Integration.' }, { v: 'community', l: 'Ask the SAP Community', d: 'Post a question in the SAP Integration Suite community.' }] },
        { name: 'q', label: 'Describe your issue', type: 'textarea', rows: 3 },
        { name: 'ctx', type: 'html', html: `<div class="kvgrid"><div><span>Tenant:</span> <b>${esc(IS.st().tenant)}</b></div><div><span>Subaccount:</span> <b>${esc(c.sa ? c.sa.name : '')}</b></div><div><span>Screen:</span> <b>${esc(location.hash)}</b></div></div>` }],
      submit: 'Continue', onSubmit: v => { if (v.k === 'case' && !v.q.trim()) return 'Describe the issue before you create a case.'; toast(v.k === 'search' ? 'Searching the SAP Knowledge Base…' : v.k === 'case' ? 'Case draft created. You get an e-mail when SAP support picks it up.' : 'Opening the SAP Community…'); } });
  }
  function profileMenu() {
    const st = IS.st();
    return [{ label: 'About', icon: 'hint', fn: () => infoDlg('About', kv([['Product', 'SAP Integration Suite'], ['Build Number', '6.68.9'], ['Tenant', esc(st.tenant)], ['Subaccount', esc((IS.access().sa || {}).name || '')], ['Region', esc((IS.access().sa || {}).region || 'eu10')]])) },
      { label: 'Online Guide', icon: 'sys-help', fn: () => window.open('https://help.sap.com/docs/integration-suite', '_blank') },
      { label: 'Troubleshooting Guide', icon: 'wrench', fn: () => window.open('https://help.sap.com/docs/integration-suite/sap-integration-suite/troubleshooting-for-sap-integration-suite', '_blank') },
      { label: 'Sign Out', icon: 'log', fn: () => confirmDlg('Sign Out', 'Do you want to sign out of SAP Integration Suite?', () => go('#/cockpit'), 'Sign Out') }];
  }

  /* ---------- Activate / Manage Capabilities ---------- */
  function activateWizard() {
    const st = IS.st(); const already = Object.keys(st.caps);
    const capOpt = c => ({ v: c.id, l: c.title, d: c.desc + (IS.BUILT.includes(c.id) ? '' : ' (Not available in your service plan.)') });
    form({ title: already.length ? 'Manage Capabilities' : 'Activate Capabilities', size: 'xl', cls: 'is-actdlg',
      steps: [
        { title: 'Select Capabilities', html: `<ui5-message-strip hide-close-button>Select the capabilities you need. You can add more later with Manage Capabilities. Capabilities that are already active can't be deselected here.</ui5-message-strip><h3 class="is-wh">1. Select Capabilities</h3>`,
          fields: [{ name: 'caps', type: 'checks', value: already.slice(), options: IS.CAPS.map(capOpt) }],
          read: (d, v) => { v.caps = [...new Set([...v.caps, ...already])]; },
          after: d => { $$('ui5-checkbox[name="caps"]', d).forEach(cbx => { const id = cbx.getAttribute('value'); if (!IS.BUILT.includes(id) || already.includes(id)) cbx.disabled = true; }); } },
        { title: 'Build Integration Scenarios', skip: v => !v.caps.includes('ci') || already.includes('ci'), html: '<h3 class="is-wh">2. Build Integration Scenarios</h3>',
          fields: [{ name: 'env', label: 'Environment', type: 'radio', value: 'Non-Production', options: [{ v: 'Non-Production', l: 'Non-Production', d: 'For non-critical business activities like performance testing and testing new integration scenarios.' }, { v: 'Production', l: 'Production', d: 'For critical business activities.' }] },
            { name: 'mq', label: 'Enable Message Queues', type: 'checkbox', value: false, hint: 'Use JMS queues as temporary storage for asynchronous decoupling of sender and receiver. You manage the queues in the tenant.' }] },
        { title: 'Manage APIs', skip: v => !v.caps.includes('apim') || already.includes('apim'), html: '<h3 class="is-wh">3. Manage APIs</h3>',
          fields: [{ name: 'model', label: 'API Modelling', type: 'checkbox', value: true, hint: 'Design and manage APIs (always selected).' }, { name: 'hub', label: 'Developer Hub', type: 'checkbox', value: false, hint: 'Publish APIs and events for developers to discover, explore and use.' }, { name: 'comp', label: 'API Composition', type: 'checkbox', value: false, hint: 'Expose your business data as a semantically connected data graph. Needs Developer Hub.' }],
          read: (d, v) => { v.model = true; } },
        { title: 'Summary', review: true }],
      submit: 'Activate',
      onSubmit: v => {
        if (v.comp && !v.hub) return 'API Composition needs Developer Hub. Select Developer Hub or deselect API Composition.';
        const add = v.caps.filter(id => !already.includes(id));
        if (!add.length) return 'Select at least one capability that is not active yet.';
        add.forEach(id => { st.caps[id] = { status: 'Activating', at: now(), cfg: id === 'ci' ? { env: v.env, mq: v.mq } : id === 'apim' ? { hub: v.hub, comp: v.comp, env: 'Non-Production' } : {} }; });
        commit('Activating capabilities. This can take a few minutes.');
        setTimeout(() => { add.forEach(id => { st.caps[id].status = 'Active'; st.caps[id].at = now(); }); save(); if (location.hash.startsWith('#/integration-suite')) render(); toast('Capabilities activated. Assign the role collections to the users who need them.'); }, 3500);
      } });
  }
  IS.activateWizard = activateWizard;
  // what is still missing on a page that needs capabilities: first the capabilities, then the roles
  IS.needs = (ids, role) => {
    const caps = IS.CAPS.filter(x => ids.includes(x.id)); const off = caps.filter(x => !IS.active(x.id)); const names = l => l.map(x => `<b>${esc(x.title || x.name)}</b>`).join(' and ');
    if (off.length) return `<ui5-message-strip design="Critical" hide-close-button id="isNeedCaps">First the ${off.length > 1 ? 'capabilities' : 'capability'} ${names(off)} must be active. Open <a href="${H()}">Home</a> and choose ${ids.some(IS.active) ? 'Manage Capabilities' : 'Add Capabilities'}.</ui5-message-strip>`;
    if (!role || IS.hasRc([].concat(role))) return ''; const c = IS.access();
    return `<ui5-message-strip design="Critical" hide-close-button id="isNeedRole">Your user can only look around here. To change something you need the role collection <b>${esc([].concat(role)[0])}</b>: <a href="#/cockpit/sa/${c.sa.id}/users">cockpit › ${esc(c.sa.name)} › Users</a>. <a id="isAssignHere" data-cb="${cb(() => IS.assignToMe(ids))}">Assign it to me (learning)</a></ui5-message-strip>`;
  };
  // learning shortcut: assign the capability role collections to the current user in the subaccount
  IS.giveRoles = ids => { const c = IS.access(); if (!c.me) return; IS.CAPS.filter(x => ids.includes(x.id)).forEach(x => (x.id === 'ci' ? ['PI_Administrator', 'PI_Integration_Developer'] : x.rcs).forEach(r => { if (!c.sa.rcs.some(z => z.name === r)) c.sa.rcs.push({ name: r, desc: (IS.ROLE_COLLECTIONS.find(z => z.name === r) || {}).desc || '', roles: [r], fromApp: TECH }); if (!c.me.rcs.includes(r)) c.me.rcs.push(r); })); };
  IS.assignToMe = ids => { IS.giveRoles(ids); commit('Role collections assigned to your user'); };

  /* ---------- Home ---------- */
  const SLIDES = [
    ['Connect anything', 'Integrate SAP and third-party applications in the cloud and on premise with prebuilt content from SAP Business Accelerator Hub.', 'Explore SAP Business Accelerator Hub', 'https://api.sap.com/'],
    ['Watch and learn', 'Browse a rich set of how-to videos that showcase integration scenarios.', 'Explore Videos', 'https://help.sap.com/docs/integration-suite'],
    ['Design faster', 'Model integration flows in the browser: drag adapters, add steps from the palette, deploy with one click.', 'Create Integrations', null],
    ['Govern your APIs', 'Expose integration flows as managed APIs with policies, products and analytics.', 'Learn about API Management', 'https://help.sap.com/docs/sap-api-management'],
    ['Stay up to date', 'See what is new in SAP Integration Suite every month.', 'What\'s New', 'https://help.sap.com/whats-new/'],
  ];
  function home() {
    const st = IS.st(); const c = IS.access(); IS.ui.slide = IS.ui.slide || 0; const sl = SLIDES[IS.ui.slide % SLIDES.length];
    const prov = c.rcs.includes('Integration_Provisioner');
    const actives = IS.CAPS.filter(x => st.caps[x.id]);
    const needRoles = actives.filter(x => st.caps[x.id].status === 'Active' && !x.rcs.some(r => c.rcs.includes(r)));
    const deployed = IS.allArts ? IS.allArts().filter(a => a.rt) : [];
    const cnt = s => deployed.filter(a => a.rt.status === s).length;
    const capTile = x => { const s = st.caps[x.id]; return `<div class="is-cap" id="isCap-${x.id}"><div class="is-capi">${I(x.icon)}</div><h4>${esc(x.title)}</h4><p>${esc(x.desc)}</p>
      ${s.status === 'Activating' ? `<div class="is-capst">${I('lateness')} Activating…</div>` : `<div class="is-capl">${x.links.map(([l, p]) => `<a href="${H(...p.split('/'))}" data-cap="${x.id}">${esc(l)}</a>`).join('')}</div>`}</div>`; };
    const html = `<div class="is-home">
      <div class="is-car" id="isCarousel"><div class="is-slide"><div class="is-slt"><h2>${esc(sl[0])}</h2><p>${esc(sl[1])}</p><ui5-button design="Emphasized" id="isSlideBtn" data-cb="${cb(() => sl[3] ? window.open(sl[3], '_blank') : go(H('design', 'integrations')))}">${esc(sl[2])}</ui5-button></div><div class="is-sli">${I(['connected', 'video', 'edit', 'chain-link', 'marketing-campaign'][IS.ui.slide % 5])}</div></div>
        <div class="is-carnav"><ui5-button icon="slim-arrow-left" design="Transparent" id="isPrev" data-cb="${cb(() => { IS.ui.slide = (IS.ui.slide + SLIDES.length - 1) % SLIDES.length; render(); })}"></ui5-button>${SLIDES.map((x, i) => `<span class="${i === IS.ui.slide % SLIDES.length ? 'on' : ''}"></span>`).join('')}<ui5-button icon="slim-arrow-right" design="Transparent" id="isNext" data-cb="${cb(() => { IS.ui.slide = (IS.ui.slide + 1) % SLIDES.length; render(); })}"></ui5-button></div></div>
      ${learn(`This is the home page of <b>SAP Integration Suite</b>, subscribed in the subaccount <b>${esc(c.sa.name)}</b> (plan enterprise_agreement). You have the role collection <b>Integration_Provisioner</b>, so you can add capabilities. Each capability then needs its own role collections, for example <b>PI_Integration_Developer</b> for Cloud Integration.`, 'docs')}
      ${needRoles.length ? `<ui5-message-strip design="Critical" hide-close-button id="isNeedRoles">The capabilities ${needRoles.map(x => `<b>${esc(x.name)}</b>`).join(', ')} are active, but your user has none of their role collections (${needRoles.map(x => x.rcs.join(', ')).join('; ')}). Assign them in the <a href="#/cockpit/sa/${c.sa.id}/users">cockpit › ${esc(c.sa.name)} › Users</a>, then sign out and in again. <a id="isAssignMe" data-cb="${cb(() => IS.assignToMe(needRoles.map(x => x.id)))}">Assign them to me (learning)</a></ui5-message-strip>` : ''}
      ${st.recent.length ? `<section class="is-sec"><h3>Recent</h3><div class="is-recent">${st.recent.map(r => `<a class="is-rc" href="${r.href}">${I(r.kind === 'Package' ? 'product' : 'process')}<div><b>${esc(r.name)}</b><span>${esc(r.kind)} · ${fmtDate(r.at)}</span></div></a>`).join('')}</div></section>` : ''}
      ${deployed.length ? `<section class="is-sec"><h3>Monitoring</h3><div class="is-mon"><div class="is-mt" id="isMonDeployed"><span>Integration Content</span><b>${deployed.length}</b><small>deployed artifacts</small></div><div class="is-mt ok"><span>Started</span><b>${cnt('Started')}</b></div><div class="is-mt warn"><span>Starting</span><b>${cnt('Starting')}</b></div><div class="is-mt err"><span>Error</span><b>${cnt('Error')}</b></div></div></section>` : ''}
      <section class="is-sec"><h3>Capabilities</h3><p class="is-sub">Develop and manage enterprise-wide integration across heterogeneous landscapes.<br>To know how to add and activate capabilities, and assign capability-specific roles to users, see <a href="https://help.sap.com/docs/integration-suite/sap-integration-suite/capabilities-of-sap-integration-suite" target="_blank">Capabilities</a>.</p>
        <div class="is-caps">${actives.length ? actives.map(capTile).join('') + (prov ? `<div class="is-cap add"><ui5-button design="Transparent" icon="add" id="isManageCaps" data-cb="${cb(activateWizard)}">Manage Capabilities</ui5-button></div>` : '') : `<div class="is-cap empty"><ui5-icon name="document"></ui5-icon><div class="t">You haven't added any capabilities.</div>${prov ? `<ui5-button design="Emphasized" id="isAddCaps" data-cb="${cb(activateWizard)}">Add Capabilities</ui5-button>` : '<span class="muted small">Ask a user with Integration_Provisioner to add capabilities.</span>'}</div>`}</div></section>
      <section class="is-sec"><h3>Resources</h3><p class="is-sub">Learn about SAP Integration Suite.</p><div class="is-res">${[['Product Documentation', 'https://help.sap.com/docs/integration-suite', 'course-book'], ['What\'s New', 'https://help.sap.com/docs/integration-suite/sap-integration-suite/what-s-new-for-sap-integration-suite', 'marketing-campaign'], ['Learning Journeys', 'https://learning.sap.com/', 'education'], ['SAP Community', 'https://community.sap.com/topics/integration-suite', 'group'], ['Tell Us What You Want', 'https://influence.sap.com/', 'feedback']].map(([l, u, i]) => `<a class="is-rl" href="${u}" target="_blank">${I(i)}<span>${esc(l)}</span></a>`).join('')}</div></section>
    </div>`;
    return { title: 'Home', html };
  }
  IS.pages.home = home;

  /* ---------- page ---------- */
  function noAccess(c) {
    const m = c.err === 'nosub' ? ['No subscription', 'Subscribe to SAP Integration Suite first: in the cockpit open a subaccount, Service Marketplace › Integration Suite › Create (plan enterprise_agreement).', '#/cockpit']
      : ['Permission Denied', `Your user has no role collection for SAP Integration Suite in ${c.sa.name}. Assign Integration_Provisioner in ${c.sa.name} › Security › Users, then sign in again.`, '#/cockpit/sa/' + c.sa.id + '/users'];
    return `<div class="is-pad">${illus('UnableToLoad', m[0], m[1], `<ui5-button design="Emphasized" data-cb="${cb(() => go(m[2]))}">Open the cockpit</ui5-button>`)}</div>`;
  }
  function page(ctx) {
    const c = IS.access();
    if (c.err) return { full: true, cls: 'is-pg', html: noAccess(c) };
    const [a, b] = ctx.parts; const view = a || 'home';
    const key = view === 'home' ? 'home' : view + '/' + (b || '');
    const fn = IS.pages[key] || IS.pages[view] || home;
    if (view !== 'home' && !IS.pages[key] && !IS.pages[view]) { go(H('home')); return { html: '' }; }
    let inner; try { inner = fn(ctx, c); } catch (e) { console.error(e); inner = `<ui5-message-strip design="Negative" hide-close-button>This screen failed to draw: ${esc(e.message)}</ui5-message-strip>`; }
    if (typeof inner === 'string') inner = { html: inner };
    return { full: true, cls: 'is-pg ' + (inner.cls || ''), title: (inner.title || 'Home') + ' - SAP Integration Suite', html: inner.html, after: inner.after };
  }
  // the Developer Hub (is-mcpdh.js) is a page of its own: its bar replaces the shell bar and the side navigation
  const hub = ctx => ctx.parts[0] === 'devhub' && !IS.access().err && (IS.active('ci') || IS.active('apim'));
  Products['integration-suite'] = { title: 'Integration Suite', shell: ctx => (hub(ctx) ? 'dh' : 'is'), homeHash: H('home'), page, nav: ctx => (hub(ctx) ? null : nav()), shellItems, profileMenu };
})();
