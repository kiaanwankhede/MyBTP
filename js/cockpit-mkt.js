/* BTP Cockpit: subaccount Service Marketplace and the "New Instance or Subscription" wizard.
   From SAP Help (Subscribe to Multitenant Applications Using the Cockpit, Creating Service Instances) and the
   SAP tutorial "Create a Service Instance in SAP BTP" (btp-cockpit-instances): entitled offerings as tiles grouped
   by solution, filters Type / Environment / Solution / Status, a tile opens a second column with Overview and
   Service Plans, Create opens the three-step wizard Basic Info, Parameters, Review. */
'use strict';
(function () {
  const C = window.Cockpit; const U = C.CK;
  U.mkStatus = U.mkStatus || 'All'; U.mkEnv = U.mkEnv || 'All'; U.mkSec = U.mkSec || 'overview';
  const ICON = { aicore: 'ai', 'ai-launchpad': 'business-objects-experience', 'document-information-extraction': 'document-text', 'document-translation': 'translate', 'process-automation': 'process', 'sap-build-apps': 'add-product', 'build-workzone-standard': 'world', sapappstudio: 'source-code', joule: 'da', 'alm-ts': 'shipping-status', 'cicd-app': 'synchronize', xsuaa: 'shield', destination: 'map-2', connectivity: 'connected', objectstore: 'database', 'hana-cloud': 'it-host', integrationsuite: 'combine', identity: 'employee-lookup', 'auditlog-management': 'inspection', 'auditlog-viewer': 'inspect', 'html5-apps-repo': 'header', 'alert-notification': 'bell', autoscaler: 'resize', 'application-logs': 'log', cis: 'action-settings', cloudfoundry: 'cloud', kymaruntime: 'puzzle', abap: 'syntax', 'postgresql-db': 'database' };
  const ico = c => ICON[c.tech] || 'product';
  const typeOf = c => c.env ? 'Environment' : c.plans.every(p => p.kind === 'subscription') ? 'Application' : c.plans.some(p => p.kind === 'subscription') ? 'Service, Application' : 'Service';
  const envsOf = c => c.tech === 'cloudfoundry' ? ['Cloud Foundry'] : c.tech === 'kymaruntime' ? ['Kyma'] : c.plans.some(p => p.kind === 'instance') ? ['Cloud Foundry', 'Kyma', 'Other'] : ['Other'];
  const entitledPlans = (sa, c) => c.plans.filter(p => C.isEntitled(sa, c.tech, p.name, p.kind));
  const active = (sa, c) => sa.subs.some(s => s.svc === c.tech) || sa.insts.some(i => i.svc === c.tech) || (c.tech === 'cloudfoundry' && !!sa.cf) || (c.tech === 'kymaruntime' && !!sa.kyma);
  const offered = sa => CATALOG.filter(c => entitledPlans(sa, c).length);
  const docs = c => [['Documentation', `https://help.sap.com/docs/search?q=${encodeURIComponent(c.name)}`, 'SAP Help Portal'], ['SAP Discovery Center', `https://discovery-center.cloud.sap/search/${encodeURIComponent(c.name)}`, 'Service description, plans and pricing'], ...(typeOf(c).includes('Service') ? [['SAP Business Accelerator Hub', `https://api.sap.com/search?searchterm=${encodeURIComponent(c.name)}`, 'API reference']] : [])];
  const sel = (label, key, opts) => `<div class="mk-f"><ui5-label show-colon>${label}</ui5-label><ui5-select class="mk-sel" data-mk="${key}" data-chg="${cb(el => { U[key] = el.selectedOption.value; render(); })}">${opts.map(([v, l]) => `<ui5-option value="${esc(v)}" ${U[key] === v ? 'selected' : ''}>${esc(l)}</ui5-option>`).join('')}</ui5-select></div>`;

  function filtered(sa) {
    const q = (U.mkSearch || '').toLowerCase();
    return offered(sa).filter(c => (!q || (c.name + ' ' + c.tech + ' ' + c.desc).toLowerCase().includes(q)) && (U.mkType === 'All' || typeOf(c).includes(U.mkType)) && (U.mkEnv === 'All' || envsOf(c).includes(U.mkEnv)) && (U.mkCat === 'All' || c.cat === U.mkCat) && (U.mkStatus === 'All' || (U.mkStatus === 'Active') === active(sa, c)));
  }
  const groups = list => [...new Set(list.map(c => c.cat))].map(cat => [cat, list.filter(c => c.cat === cat)]);
  function tile(sa, c, compact, on) {
    const more = `<ui5-button class="mk-more" design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => showMenu(el, [{ label: 'Create', icon: 'add', fn: () => newInstance(sa, c.tech) }, { label: 'View Service Plans', icon: 'list', fn: () => { U.mkSec = 'plans'; go(C.saH(sa, 'marketplace/' + c.tech)); } }]))}"></ui5-button>`;
    return compact ? `<div class="mk-ctile ${on ? 'on' : ''}" data-tech="${c.tech}" data-cb="${cb(() => go(C.saH(sa, 'marketplace/' + c.tech)))}"><span class="mk-ci"><ui5-icon name="${ico(c)}"></ui5-icon></span><div><b>${esc(c.name)}</b><span>${esc(c.desc)}</span></div></div>`
      : `<div class="mk-tile" data-tech="${c.tech}" data-cb="${cb(() => go(C.saH(sa, 'marketplace/' + c.tech)))}">${more}<ui5-icon class="mk-ti" name="${ico(c)}"></ui5-icon><b>${esc(c.name)}</b><p>${esc(c.desc)}</p>${active(sa, c) ? '<ui5-tag design="Positive" class="mk-act">Active</ui5-tag>' : ''}</div>`;
  }
  function filterBar(sa) {
    const cats = [...new Set(offered(sa).map(c => c.cat))];
    return `<div class="mk-fbar"><div class="mk-f mk-q"><ui5-label>&nbsp;</ui5-label><ui5-input id="mkSearch" placeholder="Search" value="${esc(U.mkSearch || '')}" show-clear-icon data-enter="${cb(el => { U.mkSearch = el.value; render(); })}" data-chg="${cb(el => { U.mkSearch = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
      ${sel('Type', 'mkType', [['All', 'All Types'], ['Service', 'Service'], ['Application', 'Application'], ['Environment', 'Environment']])}${sel('Environment', 'mkEnv', [['All', 'All Environments'], ['Cloud Foundry', 'Cloud Foundry'], ['Kyma', 'Kyma'], ['Other', 'Other']])}
      ${sel('Solution', 'mkCat', [['All', 'All Solutions'], ...cats.map(c => [c, c])])}${sel('Status', 'mkStatus', [['All', 'All'], ['Active', 'Active'], ['Inactive', 'Not Active']])}</div>`;
  }
  function count(sa, list) { const all = offered(sa).length; return list.length === all ? `All: ${all}` : `Filtered: ${list.length} of ${all}`; }
  const hidden = sa => !sa.cf && !U.mkCfStripClosed ? `<ui5-message-strip design="Information" class="mk-strip" data-chg="" id="mkCfStrip">Some services are not shown because Cloud Foundry is not enabled. To enable it, select Cloud Foundry Runtime and create an environment instance.</ui5-message-strip>` : '';
  const emptyState = sa => `<div class="mk-empty">${illus('NoFilterResults', 'No services found', 'Only services and applications your subaccount is entitled to appear here. Change the filters, or add service plans to the subaccount.', `<ui5-button design="Emphasized" data-cb="${cb(() => go(C.saH(sa, 'entitlements')))}">Configure Entitlements</ui5-button>`)}</div>`;

  /* ---------- list (one column) ---------- */
  function list(sa) {
    const l = filtered(sa);
    return { cls: 'mk-pg', html: head(`Subaccount: ${esc(sa.name)} - Service Marketplace`, '', count(sa, l)) + filterBar(sa) + hidden(sa)
      + (l.length ? groups(l).map(([cat, cs]) => `<section class="mk-grp"><h3>${esc(cat)}</h3><div class="mk-tiles">${cs.map(c => tile(sa, c)).join('')}</div></section>`).join('') : emptyState(sa))
      + `<p class="mk-foot small">Can't find what you're looking for? Only entitled offerings appear here. <a href="${C.saH(sa, 'entitlements')}">Configure entitlements</a> for this subaccount, or browse all services in the <a href="https://discovery-center.cloud.sap/" target="_blank" rel="noopener">SAP Discovery Center</a>.</p>`,
      after: () => { $('#mkCfStrip')?.addEventListener('close', () => { U.mkCfStripClosed = true; }); } };
  }
  /* ---------- detail: list column plus the service column ---------- */
  function detail(sa, tech) {
    const c = svc(tech); const l = filtered(sa); const plans = c.plans; const ent = entitledPlans(sa, c);
    const insts = sa.insts.filter(i => i.svc === tech); const subs = sa.subs.filter(s => s.svc === tech);
    const envTxt = p => p.kind === 'subscription' ? 'Other' : p.kind === 'environment' ? (tech === 'kymaruntime' ? 'Kyma' : 'Cloud Foundry') : 'Cloud Foundry, Kyma, Other';
    const app = p => p.kind === 'subscription'; const plansTbl = l => `<table class="mk-plans"><tr><th>Plan</th><th>Description</th><th>Type</th><th>Environment</th><th>Available</th></tr>${l.map(p => { const ok = C.isEntitled(sa, tech, p.name, p.kind); return `<tr class="${ok ? '' : 'off'}" data-plan="${esc(p.name)}"><td><b>${esc(planLabel(p))}</b>${p.free ? ' <ui5-tag design="Information" hide-state-icon>Free Tier</ui5-tag>' : ''}</td><td>${esc(p.desc || '-')}</td><td>${p.kind === 'subscription' ? 'Subscription' : p.kind === 'environment' ? 'Environment' : 'Instance'}</td><td>${envTxt(p)}</td><td>${ok ? '<ui5-icon name="accept" class="mk-ok"></ui5-icon> Entitled' : `<a href="${C.saH(sa, 'entitlements')}">Add entitlement</a>`}</td></tr>`; }).join('')}</table>`;
    const overview = `<div class="mk-card"><p class="mk-desc">${esc(c.desc)}</p><div class="mk-kv"><span>Type</span><b>${esc(typeOf(c))}</b><span>Technical Name</span><b class="mono">${esc(c.offering || c.tech)}</b><span>Solution</span><b>${esc(c.cat)}</b><span>Environments</span><b>${esc(envsOf(c).join(', '))}</b><span>Status in this Subaccount</span><b>${active(sa, c) ? `<ui5-tag design="Positive">Active</ui5-tag> <a href="${C.saH(sa, 'instances')}">${insts.length ? `${insts.length} instance${insts.length > 1 ? 's' : ''}` : ''}${insts.length && subs.length ? ', ' : ''}${subs.length ? `subscribed (${esc(subs[0].plan)})` : ''}${!insts.length && !subs.length ? 'enabled' : ''}</a>` : 'Not active'}</b></div>
      ${c.app && subs.length ? `<p><ui5-link href="${esc(c.app)}" end-icon="action">Go to Application</ui5-link></p>` : ''}
      <h4>Additional Resources</h4><ul class="mk-res">${docs(c).map(([l, h, d]) => `<li><ui5-link href="${h}" target="_blank" end-icon="action">${l}</ui5-link><span class="small muted"> ${d}</span></li>`).join('')}</ul></div>`;
    const full = !!U.mkFull; const PL = [['plans', 'Service Plans', plans.filter(p => !app(p))], ['aplans', 'Application Plans', plans.filter(app)]].filter(x => x[2].length); // instances and environments, then subscriptions
    if (U.mkSec !== 'overview' && !PL.some(x => x[0] === U.mkSec)) U.mkSec = PL.length ? PL[0][0] : 'overview';
    return { cls: 'mk-pg mk-fclpg', full: true, html: `<div class="mk-fcl ${full ? 'full' : ''}">
      ${full ? '' : `<div class="mk-begin">${head(`Subaccount: ${esc(sa.name)} - Service Marketplace`, '', count(sa, l))}<div class="mk-bq"><ui5-input placeholder="Search" value="${esc(U.mkSearch || '')}" show-clear-icon data-enter="${cb(el => { U.mkSearch = el.value; render(); })}" data-chg="${cb(el => { U.mkSearch = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <div class="mk-blist">${l.length ? groups(l).map(([cat, cs]) => `<section class="mk-grp"><h3>${esc(cat)}</h3>${cs.map(x => tile(sa, x, true, x.tech === tech)).join('')}</section>`).join('') : emptyState(sa)}</div></div>`}
      <div class="mk-mid"><div class="mk-mh"><div class="mk-tools"><ui5-button design="Transparent" icon="${full ? 'exit-full-screen' : 'full-screen'}" tooltip="${full ? 'Exit Full Screen' : 'Enter Full Screen'}" id="mkFull" data-cb="${cb(() => { U.mkFull = !full; render(); })}"></ui5-button><ui5-button design="Transparent" icon="decline" tooltip="Close" id="mkClose" data-cb="${cb(() => { U.mkFull = false; go(C.saH(sa, 'marketplace')); })}"></ui5-button></div>
        <div class="mk-mhrow"><ui5-icon class="mk-big" name="${ico(c)}"></ui5-icon><div class="mk-mht"><h2>${esc(c.name)}</h2><span id="mkNames">${[plans.some(p => p.kind !== 'subscription') && `name: ${esc(c.offering || c.tech)}`, plans.some(p => p.kind === 'subscription') && `appName: ${esc(c.tech)}`].filter(Boolean).join(' | ')}</span></div><span class="grow"></span>
          <ui5-button design="Emphasized" id="mkCreate" ${ent.length ? '' : 'disabled'} data-cb="${cb(() => newInstance(sa, tech))}">Create</ui5-button>${subs.some(s => s.status === 'Subscribed') ? `<ui5-button design="Emphasized" id="mkGoApp" data-cb="${cb(() => C.goApp(sa, subs[0]))}">Go to Application</ui5-button>` : ''}<ui5-button design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => showMenu(el, [{ label: 'Copy Technical Name', icon: 'copy', fn: () => { navigator.clipboard?.writeText(c.offering || c.tech); toast('Technical name copied'); } }, { label: 'Open in SAP Discovery Center', icon: 'action', fn: () => window.open(docs(c)[1][1], '_blank', 'noopener') }, { label: 'Configure Entitlements', icon: 'request', fn: () => go(C.saH(sa, 'entitlements')) }]))}"></ui5-button></div>
        <div class="mk-tabs">${[['overview', 'Overview'], ...PL].map(([k, t]) => `<a class="${U.mkSec === k ? 'on' : ''}" data-cb="${cb(() => { U.mkSec = k; document.getElementById('mk-' + k)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); $$('.mk-tabs a').forEach(a => a.classList.toggle('on', a.textContent === t)); })}">${t}</a>`).join('')}</div></div>
        <div class="mk-mb" id="mkBody"><section id="mk-overview">${overview}</section>${PL.map(([k, t, l]) => `<section id="mk-${k}"><h3>${t}</h3><div class="mk-card">${plansTbl(l)}</div></section>`).join('')}</div></div></div>`,
      after: () => { if (U.mkSec && U.mkSec !== 'overview') document.getElementById('mk-' + U.mkSec)?.scrollIntoView({ block: 'start' }); $('.mk-ctile.on')?.scrollIntoView({ block: 'nearest' }); } };
  }

  /* ---------- New Instance or Subscription ---------- */
  const PARAMS_HINT = { 'cicd-app': '{\n  "role": "developer"\n}', xsuaa: '{\n  "xsappname": "my-app",\n  "tenant-mode": "dedicated",\n  "scopes": [{ "name": "$XSAPPNAME.Display", "description": "display" }],\n  "role-templates": [{ "name": "Viewer", "scope-references": ["$XSAPPNAME.Display"] }]\n}', destination: '{\n  "HTML5Runtime_enabled": true,\n  "init_data": { "subaccount": { "existing_destinations_policy": "update", "destinations": [] } }\n}', 'html5-apps-repo': '{\n  "sizeLimit": 10\n}', aicore: '{}', 'hana-cloud': '{\n  "data": {\n    "memory": 32,\n    "vcpu": 2,\n    "systempassword": "<choose a password>",\n    "whitelistIPs": ["0.0.0.0/0"]\n  }\n}' };
  function newInstance(sa, tech) {
    const kindOf = v => (v.plan || '').split('|')[1]; const all = offered(sa);
    form({ title: 'New Instance or Subscription', size: 'wide', values: { svc: tech && all.some(c => c.tech === tech) ? tech : '' }, steps: [
      { title: 'Basic Info', fields: [
        { name: 'intro', type: 'html', html: () => `<p class="small" style="margin:0 0 .5rem">Enter basic info for your instance or subscription.</p>${sa.cf ? '' : '<ui5-message-strip design="Information" hide-close-button>Some services are not shown because Cloud Foundry is not enabled. To enable it, select it from the Service dropdown menu and create an instance of it.</ui5-message-strip>'}<div class="mk-cant"><a href="${C.saH(sa, 'entitlements')}">Can't find what you're looking for?</a></div>` },
        { name: 'svc', label: 'Service', type: 'select', req: true, options: all.map(c => ({ v: c.tech, l: c.name })), hint: 'Services, environments and applications your subaccount is entitled to.' },
        { name: 'plan', label: 'Plan', type: 'select', req: true, show: v => !!v.svc, options: v => entitledPlans(sa, svc(v.svc)).map(p => ({ v: p.name + '|' + p.kind, l: planLabel(p) })), value: v => { const ps = v.svc ? entitledPlans(sa, svc(v.svc)) : []; return ps.length === 1 ? ps[0].name + '|' + ps[0].kind : ''; } },
        { name: 'renv', label: 'Runtime Environment', type: 'select', req: true, placeholder: false, show: v => kindOf(v) === 'instance', options: () => [...(sa.cf ? ['Cloud Foundry'] : []), ...(sa.kyma ? ['Kyma'] : []), 'Other'], value: sa.cf ? 'Cloud Foundry' : 'Other' },
        { name: 'space', label: 'Space', type: 'select', req: true, show: v => kindOf(v) === 'instance' && v.renv === 'Cloud Foundry', options: () => (sa.cf?.spaces || []).map(s => s.name), hint: 'The Cloud Foundry space the instance lives in.' },
        { name: 'ns', label: 'Namespace', req: true, value: 'default', show: v => kindOf(v) === 'instance' && v.renv === 'Kyma' },
        { name: 'name', label: 'Instance Name', req: true, show: v => kindOf(v) === 'instance' || (kindOf(v) === 'environment' && v.svc === 'kymaruntime'), hint: 'Letters, numbers, dots, hyphens and underscores; no spaces.', validate: v => !/^[A-Za-z0-9._-]+$/.test(v) ? 'Use only letters, numbers, ".", "-" and "_"' : sa.insts.some(i => i.name === v) ? 'An instance with this name already exists' : '' },
        { name: 'org', label: 'Org Name', req: true, show: v => kindOf(v) === 'environment' && v.svc === 'cloudfoundry', value: `${(sa.subdomain || sa.name).toLowerCase()}`, hint: 'The Cloud Foundry org created for this subaccount.' },
        { name: 'ew', type: 'html', html: v => kindOf(v) === 'subscription' && sa.subs.some(s => s.svc === v.svc) ? '<ui5-message-strip design="Critical" hide-close-button>This subaccount is already subscribed to this application. A subaccount can have one subscription per application; use Update in Instances and Subscriptions to change the plan.</ui5-message-strip>' : kindOf(v) === 'environment' && v.svc === 'cloudfoundry' && sa.cf ? '<ui5-message-strip design="Critical" hide-close-button>Cloud Foundry is already enabled in this subaccount.</ui5-message-strip>' : '' }] },
      { title: 'Parameters', skip: v => kindOf(v) === 'environment' || (kindOf(v) === 'subscription' && v.svc !== 'identity'), fields: [
        { name: 'ptype', type: 'select', label: 'Service Type', req: true, show: v => kindOf(v) === 'subscription' && v.svc === 'identity', options: ['PRODUCTIVE', 'TEST'], hint: 'A test tenant or a productive tenant of Cloud Identity Services.' },
        { name: 'pmode', type: 'radio', label: 'Configure instance parameters', show: v => kindOf(v) === 'instance', value: 'json', options: [{ v: 'json', l: 'JSON' }, { v: 'file', l: 'File Upload' }] },
        { name: 'params', label: 'JSON', type: 'textarea', mono: true, rows: 9, show: v => kindOf(v) === 'instance' && v.pmode !== 'file', value: v => PARAMS_HINT[v.svc] || '', validate: v => { if (!String(v).trim()) return ''; try { JSON.parse(v); return ''; } catch (e) { return 'Not valid JSON: ' + e.message; } } },
        { name: 'pfile', label: 'JSON file', type: 'file', show: v => kindOf(v) === 'instance' && v.pmode === 'file' }] },
      { title: 'Review', review: true }],
    onChange: (v, n) => { if (n === 'svc') { const ps = entitledPlans(sa, svc(v.svc)); v.plan = ps.length === 1 ? ps[0].name + '|' + ps[0].kind : ''; v.params = PARAMS_HINT[v.svc] || ''; } },
    submit: 'Create',
    onSubmit: v => {
      const [plan, kind] = v.plan.split('|');
      if (kind === 'environment') {
        if (v.svc === 'cloudfoundry') { if (sa.cf) return 'Cloud Foundry is already enabled'; setTimeout(() => C.enableCf(sa), 50); return; }
        if (v.svc === 'kymaruntime') { if (sa.kyma) return 'Kyma is already enabled'; setTimeout(() => C.enableKyma(sa), 50); return; }
      }
      if (kind === 'subscription') {
        if (sa.subs.some(s => s.svc === v.svc)) return 'Already subscribed';
        const sub = { svc: v.svc, plan, status: 'Processing', created: now(), params: v.ptype ? { type: v.ptype } : undefined }; sa.subs.push(sub); C.addAppRcs(sa, v.svc);
        commit(); later(2500, () => { sub.status = 'Subscribed'; toast(`${svc(v.svc).name} subscribed`); });
        done('Creation in Progress', `<p>The subscription to <b>${esc(svc(v.svc).name)}</b> is being created. Follow its status in <a href="${C.saH(sa, 'instances')}?tab=subs" id="mkGoInst">Instances and Subscriptions</a>. Once it's subscribed, use <b>Go to Application</b> there.</p>`, 'sm');
        return;
      }
      if (v.svc === 'cicd-app' && v.renv === 'Cloud Foundry') { const e = CICD.instError(sa, v.space); if (e) return e; }
      let params = v.params; if (v.pmode === 'file') params = JSON.stringify({ file: String(v.pfile || '') });
      const inst = { id: guid(), name: v.name, svc: v.svc, plan, env: v.renv, space: v.renv === 'Cloud Foundry' ? v.space : '', ns: v.renv === 'Kyma' ? v.ns : undefined, status: 'Creating', created: now(), keys: [], bindings: [], params };
      sa.insts.push(inst); commit(); later(2000, () => { inst.status = 'Created'; });
      done('Creation in Progress', `<p>The instance <b>${esc(v.name)}</b> of ${esc(svc(v.svc).name)} is being created. Follow its status in <a href="${C.saH(sa, 'instances')}?tab=insts" id="mkGoInst">Instances and Subscriptions</a>. Then create a service key or bind it to an application.</p>`, 'sm');
    } });
  }
  function done(title, html) { const ov = infoDlg(title, html, 'sm'); ov.querySelector('#mkGoInst')?.addEventListener('click', () => ov.remove()); }
  C.newInstance = newInstance;
  C.SAP.marketplace = (sa, extra) => extra && svc(extra).plans.length ? detail(sa, extra) : list(sa);
})();
