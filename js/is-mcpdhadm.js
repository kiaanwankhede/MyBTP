/* Integration Suite › Engage: the Developer Hub, part 2 (part 1: is-mcpdh.js). Admin Center with Users, Governance Settings, API
   Management Connections, Domain Categories, Notifications, Content and Scheduled Requests, and the Site Editor.
   Sources: SAP Help "Managing the Access Request of the Users", "Revoke Access", "Manage Access", "Configure Governance Settings
   for APIs and Events", "Create a Connection Request for the Centralized Developer Hub", "Manage Domain Categories", "Manage
   Notifications", "Discover and Publish AI Artifacts from SAP Integration Suite", "Manage Products", "Updating a Published Product",
   "Import and Publish APIs from External Gateways", "Import Events as AsyncAPI Specification", "Manage Scheduled Requests",
   "Customize the Visual Format of Developer Hub", and the pictures of SAP's MCP tutorials. */
(function () {
  'use strict';
  const IS = window.IS; const V = IS && IS.dv; if (!V) return;
  const M = IS.mcp; const { hub, D, U, can, RC, pickOne, finder, table, side, strip, none, dLong } = V; const { emit, tnow } = M; const b = V.btn;
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const icon = (name, tip, fn, extra = '') => `<ui5-button design="Transparent" icon="${name}" tooltip="${esc(tip)}" ${extra} data-cb="${cb(fn)}"></ui5-button>`;
  const more = (items, id = '') => `<ui5-button design="Transparent" icon="overflow" tooltip="More" ${id ? `id="${id}"` : ''} data-cb="${cb((el, e) => { if (e) e.stopPropagation(); showMenu(el, items().filter(x => x !== undefined)); })}"></ui5-button>`;
  const dTime = iso => fmtDate(iso);
  const needs = (...k) => V.missing('No access to this page', `You need the role ${k.map(x => RC[x]).join(' and ')}.`, 'admin');

  /* ======================= CONTENT ======================= */
  const contentPage = (tab, body, o = {}, after = null) => V.page(Object.assign({ cur: 'admin', title: 'Manage Content', sub: 'Build a catalog by creating products that have APIs, Events, or MCP Servers from various business systems. Also, configure additional content such as API Composition BDGs to be displayed on the catalog.',
    tabs: [['', 'Business Systems', hub('admin', 'content')], ['products', 'Products', hub('admin', 'content', 'products')], ['config', 'Configurations', hub('admin', 'content', 'config')]], tab, body }, o), () => { wireNote(); if (after) after(); });
  const SYS = () => ({ name: M.sub(), type: 'Integration Suite', url: `https://${M.sub()}.integrationsuite.cfapps.eu10-004.hana.ondemand.com`, desc: 'Integrates systems, automates business processes, and unifies experiences throughout the entire enterprise.' });
  // published products, drafts and the requests that create or update them
  const request = (pr, act) => { D().reqs.unshift({ id: 'rq' + uid(), what: pr.name, prod: pr.id, act, status: 'Running', t: tnow(), at: now(), by: IS.me() }); };
  const requestNote = () => { const r = U().reqNote; if (!r) return ''; return `<ui5-message-strip class="dv-strip" id="dhReqMsg" design="Information">${r} Follow it in <a href="${hub('admin', 'requests')}">Scheduled Requests</a>.</ui5-message-strip>`; };
  const wireNote = () => { const n = $('#dhReqMsg'); if (n) n.addEventListener('close', () => { U().reqNote = ''; }); };

  /* ---------- business systems and their artifacts ---------- */
  const KIND = {
    ai: { tab: 'AI Artifacts', one: 'AI artifact', many: 'AI artifacts', type: 'MCPServer', pt: 'AI', what: () => 'MCP Server' },
    apis: { tab: 'APIs', one: 'API', many: 'APIs', type: 'API', pt: 'API', what: a => V.dataOf(a).stype || 'REST' },
  };
  const deployed = K => M.allArts().filter(a => a.type === K.type && V.live(a) && V.dataOf(a).source !== 'reusable');
  function systems() {
    const s = SYS(); const about = el => showInfo(el, 'Business systems are registered in System Landscape of the global account. The Integration Suite tenant of this subaccount is always in the list. An SAP S/4HANA Cloud system appears here after an administrator has registered it and included it in a formation with Integration Suite.');
    return contentPage('', `<div class="dv-tb"><h2>Business Systems (1)</h2><ui5-icon class="dv-i" name="question-mark" mode="Interactive" accessible-name="About business systems" data-cb="${cb(about)}"></ui5-icon></div><p class="dv-lead">Systems currently registered in your landscape.</p>
      <div class="dv-tb end"><span class="grow"></span>${pickOne('Sort by:', U().sort.sys || 'Type', ['Name', 'Type'], o => { U().sort.sys = o; render(); })}${finder('#dhSystems')}</div>
      ${table('dhSystems', ['Name', 'Type', 'URL', 'Description', { h: '', cls: 'act' }], [`<tr class="pick" id="dhSysIs" tabindex="0" data-find="${esc(s.name)}" data-cb="${cb(() => go(hub('admin', 'content', 'is')))}"><td>${esc(s.name)}</td><td>${s.type}</td><td class="brk">${esc(s.url)}</td><td>${esc(s.desc)}</td><td class="act"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`], '')}`,
      { note: 'Open the business system to see the APIs and MCP servers that are deployed on the Integration Cell, select some of them and create a <b>product</b>. A product is what developers find in the catalog and subscribe to.' });
  }
  const showInfo = (el, text) => { const p = document.createElement('ui5-popover'); p.className = 'dv-pop'; p.setAttribute('placement', 'Bottom'); p.innerHTML = `<p style="max-width:22rem;margin:.5rem 0">${text}</p>`; p.addEventListener('close', () => p.replaceWith('')); document.body.appendChild(p); p.opener = el; p.open = true; };

  function systemPage(tab, id, sub) {
    const s = SYS(); const base = hub('admin', 'content', 'is'); const K = KIND[tab]; const crumbs = [['Business Systems', hub('admin', 'content')]];
    if (K && id) {
      const a = IS.art(id); if (!a || !V.live(a)) return V.missing('Artifact not found', 'It is no longer deployed on the Integration Cell.', 'admin');
      const P = { adm: true, title: s.name, type: K.pt, crumbs: [...crumbs, [s.name, base], [K.tab, `${base}/${tab}`]] }; const i = Object.assign({ id, a, up: true, href: `${base}/${tab}/${id}` }, V.meta(a));
      return tab === 'ai' ? V.mcpPage(P, i, sub) : V.apiPage(P, i, sub);
    }
    const n = k => deployed(KIND[k]).length; const list = K ? artList(tab) : null;
    const over = () => `<div class="dv-two"><section><h2>About</h2><p>${esc(s.desc)}</p><h2>URL</h2><div class="dv-url"><code>${esc(s.url)}</code>${V.copyBtn(s.url)}</div></section>${side([['Type', s.type], ['APIs', `<a href="${base}/apis">${n('apis')}</a>`], ['AI Artifacts', `<a href="${base}/ai">${n('ai')}</a>`], ['Subaccount', esc(M.home().name)], ['Region', esc(M.home().region)]])}</div>`;
    return V.page({ cur: 'admin', crumbs, title: s.name, sub: s.desc, tabs: [['', 'Overview', base], ['apis', 'APIs', base + '/apis'], ['ai', 'AI Artifacts', base + '/ai']], tab: K ? tab : '', body: K ? list.html : over() }, () => { wireNote(); if (list) list.after(); });
  }
  // list of the deployed artifacts with check boxes: a product takes only artifacts with the same authentication provider
  function artList(kind) {
    const K = KIND[kind]; const u = U(); u.sel = u.sel || { ai: [], apis: [] }; const all = deployed(K); const chosen = () => u.sel[kind]; u.sel[kind] = u.sel[kind].filter(id => all.some(a => a.id === id));
    const sort = u.sort[kind] || 'Name'; const val = { Name: a => a.name.toLowerCase(), Type: a => K.what(a), Version: a => (a.rt || {}).ver || '' }[sort];
    const list = all.filter(a => u.prov === 'All' || V.authOf(a).label === u.prov).sort((x, y) => (val(x) < val(y) ? -1 : 1)); const waiting = M.allArts().filter(a => a.type === K.type && !V.live(a)).length;
    const row = a => { const m = V.meta(a); return `<tr class="pick" data-id="${a.id}" data-find="${esc(a.name)}"><td class="cb"><ui5-checkbox data-name="${esc(a.name)}" accessible-name="Select ${esc(a.name)}"></ui5-checkbox></td><td>${esc(m.name)}</td><td>${esc(m.desc)}</td><td>${esc(K.what(a))}</td><td>${esc(m.ver)}</td><td>${V.authOf(a).label}</td><td class="act"><a href="${hub('admin', 'content', 'is', kind, a.id)}" title="Details" aria-label="Details of ${esc(a.name)}"><ui5-icon name="slim-arrow-right"></ui5-icon></a></td></tr>`; };
    const html = `${requestNote()}<h2>${K.tab} (${all.length})</h2><p class="dv-lead">List of all the ${K.many} within the business system.</p>
      <div class="dv-tb">${pickOne('Authentication Provider:', u.prov, ['All', 'Tenant XSUAA', 'External OAuth'], o => { u.prov = o; render(); }, 'dhProv')}<span class="grow"></span>${pickOne('Sort by:', sort, ['Name', 'Type', 'Version'], o => { u.sort[kind] = o; render(); })}${finder('#dhArts')}${b('Create Product', () => createProduct(kind, chosen().slice()), 'Emphasized', 'id="dhCreateProd" disabled')}</div>
      ${strip(`A product can only include ${K.many} from the same authentication provider.`)}
      <ui5-checkbox id="dhGroup" text="Show only ${K.many} that can be grouped with the selected ${K.one}" wrapping-type="Normal"></ui5-checkbox><p id="dhSelN" class="dv-seln"></p>
      ${table('dhArts', [{ h: '<ui5-checkbox id="dhSelAll" accessible-name="Select all"></ui5-checkbox>', cls: 'cb' }, 'Name', 'Short Description', 'Type', 'Version', 'Authentication Provider', { h: '', cls: 'act' }], list.map(row), `There are no ${K.many}. ${waiting ? `${count(waiting, K.one + ' is', K.many + ' are')} not deployed yet: deploy ${waiting === 1 ? 'it' : 'them'} on the Integration Cell first.` : `Add ${K.pt === 'AI' ? 'an MCP server' : 'an API'} to an integration package and deploy it on the Integration Cell.`}`)}`;
    const auth = a => { const x = V.authOf(a); return x.label + x.url; };
    const sync = () => {
      const first = chosen().length ? auth(IS.art(chosen()[0])) : ''; const fits = a => !first || auth(a) === first; const rows = $$('#dhArts tr[data-id]');
      rows.forEach(tr => { const a = IS.art(tr.dataset.id); const box = $('ui5-checkbox', tr); box.checked = chosen().includes(a.id); box.disabled = !fits(a); tr.classList.toggle('gone', !!u.group && !fits(a)); });
      const free = rows.filter(tr => fits(IS.art(tr.dataset.id))); $('#dhSelAll').checked = !!free.length && free.every(tr => chosen().includes(tr.dataset.id)); $('#dhSelAll').disabled = !rows.length;
      $('#dhSelN').textContent = `${chosen().length} Selected ${K.many}`; $('#dhCreateProd').disabled = !chosen().length;
    };
    const after = () => {
      $$('#dhArts tr[data-id]').forEach(tr => { const box = $('ui5-checkbox', tr); const flip = () => { const id = tr.dataset.id; u.sel[kind] = chosen().includes(id) ? chosen().filter(x => x !== id) : chosen().concat(id); sync(); };
        box.addEventListener('change', flip); tr.addEventListener('click', e => { if (!e.target.closest('ui5-checkbox,a') && !box.disabled) flip(); }); });
      $('#dhSelAll').addEventListener('change', e => { const on = e.target.checked; const first = chosen()[0] || (list[0] || {}).id; u.sel[kind] = on ? list.filter(a => auth(a) === auth(IS.art(first))).map(a => a.id) : []; sync(); });
      const g = $('#dhGroup'); g.checked = !!u.group; g.addEventListener('change', () => { u.group = g.checked; sync(); }); sync();
    };
    return { html, after };
  }

  /* ---------- create a product ---------- */
  const toId = s => String(s || '').trim().replace(/\s+/g, '_').replace(/[^\w.-]/g, '').slice(0, 255);
  const nameFree = except => v => (D().products.some(p => p !== except && p.name.toLowerCase() === v.trim().toLowerCase()) ? 'A product with this name already exists.' : '');
  const idFree = v => (!/^[A-Za-z0-9][\w.-]*$/.test(v.trim()) ? 'Start with a letter or a digit; then letters, digits, underscores, periods and hyphens.' : D().products.some(p => p.id === v.trim()) ? 'A product with this ID already exists.' : '');
  const RICH = 'Formatting such as lists and links counts as well.';
  const detailFields = pr => [{ name: 'name', label: 'Name', req: true, max: 255, validate: nameFree(pr) }, ...(pr ? [] : [{ name: 'id', label: 'ID', req: true, max: 255, validate: idFree }]), { name: 'short', label: 'Short Text', max: 255 }, { name: 'desc', label: 'Description', type: 'rich', max: 16000, maxTip: RICH }];
  const autoId = () => { let own = false; return (v, n) => { if (n === 'id') own = true; return n === 'name' && !own ? { id: toId(v.name) } : {}; }; };
  const metaOf = ids => Object.fromEntries(ids.map(id => IS.art(id)).filter(Boolean).map(a => [a.id, V.meta(a)]));
  // the credentials of the hub carry the developer key but no scopes of the tenant
  const keyless = ids => ids.map(id => IS.art(id)).filter(a => { const p = (V.dataOf(a).policies || []).find(x => x.k === 'authz'); return p && (p.mode === 'scope' || p.mode === 'scope-and-key'); });
  function createProduct(kind, ids) {
    const K = KIND[kind];
    const chips = v => `<ui5-label show-colon>Selected ${K.tab} (${v.arts.length})</ui5-label><div class="dv-chips" id="dhSelArts">${v.arts.map(id => { const n = esc(IS.art(id).name); return `<span class="dv-chip" data-art="${n}">${n}${v.arts.length > 1 ? `<button type="button" title="Remove" aria-label="Remove ${n}" data-rm="${id}"><ui5-icon name="decline"></ui5-icon></button>` : ''}</span>`; }).join('')}</div>`;
    const warn = v => { const l = keyless(v.arts); return l.length ? strip(`${l.map(a => `<b>${esc(a.name)}</b>`).join(', ')} ${l.length === 1 ? 'asks' : 'ask'} for a scope in the Authorization policy. The credentials of the Developer Hub carry a developer key and no scope, so subscribers would get 403. Choose <b>OAuth Scope or Developer Key</b> or <b>Developer Key Only</b> there first.`, 'Critical') : ''; };
    form({ title: 'Create Product', size: 'wide', cls: 'dv-dlg', submit: 'Publish', submit2: 'Save as Draft', submit2First: true, values: { arts: ids }, html: '<h4 class="dv-dh">Product Details:</h4>', live: autoId(),
      fields: [...detailFields(), { name: 'arts', type: 'html', noReview: true, html: v => chips(v) + warn(v) }],
      after: (d, v, draw) => $$('[data-rm]', d).forEach(x => x.addEventListener('click', () => { const box = $('.dlg-content', d); const top = box ? box.scrollTop : 0; $$('[name]', d).forEach(el => { if ('value' in el && el.getAttribute('name') !== 'arts') v[el.getAttribute('name')] = el.value; }); v.arts = v.arts.filter(id => id !== x.dataset.rm); draw(); if (box) $('.dlg-content', d).scrollTop = top; })),
      onSubmit: (v, close, which) => {
        const draft = which === 'Save as Draft'; const pr = { id: v.id.trim(), name: v.name.trim(), short: v.short, desc: v.desc, desc__html: v.desc__html || '', type: K.pt, arts: v.arts.slice(), meta: metaOf(v.arts), status: draft ? 'Draft' : 'Publishing', at: now(), by: IS.me(), modAt: now(), modBy: IS.me() };
        D().products.push(pr); emit('dh-product', { act: 'create', name: pr.name, arts: pr.arts.map(id => IS.art(id).name), kinds: pr.arts.map(id => IS.art(id).type), draft }); U().sel[kind] = [];
        if (draft) { commit('Product saved as a draft'); go(hub('admin', 'content', 'products')); return; }
        request(pr, 'publish'); U().reqNote = `The request to publish <b>${esc(pr.name)}</b> has been created.`; commit('Request created');
      } });
  }

  /* ---------- products ---------- */
  const NAMES = { AI: ['AI Artifact', 'AI Artifacts'], API: ['API', 'APIs'], EVENT: ['Event', 'Events'] };
  const typeName = t => (t === 'EVENT' ? 'Event' : t);
  const STATUS = { Published: 'Positive', Publishing: 'Information', Draft: 'Set2' };
  const tag = s => `<ui5-tag design="${STATUS[s] || 'Neutral'}" hide-state-icon>${esc(s)}</ui5-tag>`;
  // one line per product; a published product that is being edited has a second line for its draft
  const lines = () => D().products.flatMap(pr => [{ pr, x: pr, st: pr.status, href: hub('admin', 'content', 'prod', pr.id) }, ...(pr.draft ? [{ pr, x: pr.draft, st: pr.draft.busy ? 'Publishing' : 'Draft', copy: true, href: hub('admin', 'content', 'prod', pr.id, 'draft') }] : [])]);
  function productsTab() {
    const u = U(); const sort = u.sort.prods || 'Newest on top'; const f = u.ptype || 'All'; const l = lines().filter(r => f === 'All' || typeName(V.typeOf(r.pr)) === f).sort((x, y) => (sort === 'Name' ? x.x.name.localeCompare(y.x.name) : (x.x.modAt || x.pr.at) < (y.x.modAt || y.pr.at) ? 1 : -1));
    return contentPage('products', `${requestNote()}<div class="dv-tb"><h2>Products (${l.length})</h2></div><p class="dv-lead">Products that were created in the Developer Hub, with their drafts.</p>
      <div class="dv-tb">${pickOne('Product Type:', f, ['All', 'API', 'Event', 'AI'], o => { u.ptype = o; render(); })}<span class="grow"></span>${pickOne('Sort by:', sort, ['Newest on top', 'Name'], o => { u.sort.prods = o; render(); })}${finder('#dhProds')}${b('Create', createExternal, 'Emphasized', 'id="dhProdCreate"')}</div>
      ${table('dhProds', ['Name', 'Product Type', 'Content', 'Status', 'Last Modified On', { h: 'Actions', cls: 'act' }], l.map(r => `<tr class="pick" tabindex="0" data-find="${esc(r.x.name)}" data-prod="${esc(r.x.name)}" data-st="${r.st}" data-cb="${cb(() => go(r.href))}"><td>${esc(r.x.name)}</td><td>${typeName(V.typeOf(r.pr))}</td><td>${count((r.x.arts || []).length + (r.x.ext || []).length, ...NAMES[V.typeOf(r.pr)])}</td><td>${tag(r.st)}</td><td>${dLong(r.x.modAt || r.pr.at)}</td><td class="act">${more(() => actions(r))}</td></tr>`), 'There are no products. Create one here from a specification file, or from the artifacts of a business system.')}`,
      { note: '<b>Create</b> starts a product for APIs or events of another gateway: you upload their specifications. Products with APIs and MCP servers of the Integration Suite start in the tab <b>Business Systems</b>.' });
  }
  const back = () => hub('admin', 'content', 'products');
  const copyDraft = pr => JSON.parse(JSON.stringify({ name: pr.name, short: pr.short || '', desc: pr.desc || '', desc__html: pr.desc__html || '', type: V.typeOf(pr), arts: pr.arts || [], ext: pr.ext || [], meta: pr.meta || {}, allowSub: !!pr.allowSub, modAt: now(), modBy: IS.me() }));
  function edit(pr) {
    const make = () => { pr.draft = copyDraft(pr); emit('dh-product', { act: 'draft', name: pr.name }); commit('Draft created'); go(hub('admin', 'content', 'prod', pr.id, 'draft')); };
    if (pr.draft) confirmDlg('Create Draft', `A draft of <b>${esc(pr.name)}</b> already exists. Do you want to overwrite it with a new copy of the published product?`, make, 'Overwrite', true);
    else confirmDlg('Create Draft', `A published product can't be changed directly. Create a draft copy of <b>${esc(pr.name)}</b> and edit that?`, make, 'Yes');
  }
  const usedBy = pr => D().subs.filter(s => !s.apimProd && (s.prods || [s.prod]).includes(pr.id)).length;
  function takeOff(pr) {
    const n = usedBy(pr); confirmDlg('Remove from Catalog', `Remove <b>${esc(pr.name)}</b> from the catalog? A draft of the product stays here for later use.${n ? ` ${count(n, 'subscription uses', 'subscriptions use')} it: their calls are refused until the product is published again.` : ''}`, () => {
      if (pr.draft) { Object.assign(pr, pr.draft); delete pr.draft; delete pr.busy; } pr.status = 'Draft'; pr.modAt = now(); emit('dh-product', { act: 'removed', name: pr.name }); commit('Product removed from the catalog'); go(hub('admin', 'content', 'prod', pr.id)); }, 'Remove', true);
  }
  const itemsIn = x => (x.arts || []).length + (x.ext || []).length;
  function publish(pr, copy) {
    const x = copy ? pr.draft : pr; const T = NAMES[V.typeOf(pr)]; if (!itemsIn(x)) { infoDlg('Publish Product', `<p>The product needs at least one ${T[0]} before it can be published.</p>`); return; }
    confirmDlg('Publish Product', `Publish <b>${esc(x.name)}</b>? It becomes visible for everybody who can open the catalog.`, () => {
      if ((x.arts || []).length) { if (copy) pr.draft.busy = true; else pr.status = 'Publishing'; request(pr, 'publish'); U().reqNote = `The request to publish <b>${esc(x.name)}</b> has been created.`; commit('Request created'); go(back()); return; }
      if (copy) { Object.assign(pr, pr.draft); delete pr.draft; } Object.assign(pr, { status: 'Published', pubAt: now(), modAt: now(), modBy: IS.me() }); emit('dh-product', { act: 'published', name: pr.name, arts: (pr.ext || []).map(e => e.name) }); commit('Product published'); go(hub('admin', 'content', 'prod', pr.id));
    }, 'Publish');
  }
  function drop(pr, copy) {
    const n = copy ? 0 : usedBy(pr); confirmDlg('Delete Product', copy ? `Delete the draft of <b>${esc(pr.name)}</b>? The published product stays as it is.` : `Delete <b>${esc(pr.name)}</b> permanently?${n ? ` ${count(n, 'subscription uses', 'subscriptions use')} it and will have no access any more.` : ''}`, () => {
      if (copy) delete pr.draft; else D().products = D().products.filter(p => p !== pr); D().cats.forEach(c => { if (!copy) c.prods = c.prods.filter(k => k !== 'is:' + pr.id); }); emit('dh-product', { act: copy ? 'draft-deleted' : 'deleted', name: pr.name }); commit(copy ? 'Draft deleted' : 'Product deleted'); go(back()); }, 'Delete', true);
  }
  // what can be done with a product depends on its state
  const actions = r => (r.st === 'Published' ? [{ label: 'Open in Catalog', icon: 'internet-browser', fn: () => go(hub('product', r.pr.id)) }, { label: 'Edit', icon: 'edit', fn: () => edit(r.pr) }, { label: 'Remove from Catalog', icon: 'hide', fn: () => takeOff(r.pr) }]
    : r.st === 'Draft' ? [{ label: 'Publish', icon: 'accept', fn: () => publish(r.pr, r.copy) }, { label: 'Edit Details', icon: 'edit', fn: () => editDetails(r.pr, r.copy) }, { label: 'Delete', icon: 'delete', fn: () => drop(r.pr, r.copy) }]
      : [{ label: 'Scheduled Requests', icon: 'history', fn: () => go(hub('admin', 'requests')) }]);
  function editDetails(pr, copy) {
    const x = copy ? pr.draft : pr; form({ title: 'Edit Details', size: 'wide', cls: 'dv-dlg', submit: 'Save', values: { name: x.name, short: x.short, desc: x.desc, desc__html: x.desc__html || '', allowSub: !!x.allowSub }, fields: [...detailFields(pr), { name: 'allowSub', label: 'Allow Subscription', type: 'checkbox', show: () => !!(x.ext || []).length, hint: 'The Developer Hub creates credentials for the subscription; the external gateway has to accept them.' }],
      onSubmit: v => { Object.assign(x, { name: v.name.trim(), short: v.short, desc: v.desc, desc__html: v.desc__html, allowSub: !!v.allowSub, modAt: now(), modBy: IS.me() }); emit('dh-product', { act: 'edited', name: x.name }); commit('Product saved'); } });
  }

  function productPage(id, ...rest) {
    const pr = D().products.find(p => p.id === id); if (!pr) return V.missing('Product not found', 'It may have been deleted.', 'admin'); const copy = rest[0] === 'draft' && !!pr.draft; const tab = rest[copy ? 1 : 0] === 'items' ? 'items' : ''; const x = copy ? pr.draft : pr;
    const type = V.typeOf(pr); const T = NAMES[type]; const st = copy ? (x.busy ? 'Publishing' : 'Draft') : pr.status; const base = hub('admin', 'content', 'prod', id) + (copy ? '/draft' : ''); const items = V.itemsOf(Object.assign({}, x, { id })); const r = { pr, x, st, copy };
    const u = U(); const key = base + st; if (u.pkey !== key) { u.pkey = key; u.psel = []; } u.psel = u.psel.filter(i => items.some(y => y.id === i)); const file = i => i.x && i.x.fname; const own = !(x.ext || []).length && (type === 'AI' || (x.arts || []).length > 0);
    const acts = (st === 'Draft' ? b('Publish', () => publish(pr, copy), 'Transparent', 'id="dhProdPublish"') : '') + more(() => actions(r), 'dhProdMore');
    const about = `${st === 'Publishing' ? strip(`The product is being published. See <a href="${hub('admin', 'requests')}">Scheduled Requests</a>.`) : ''}${copy ? strip('This is the draft copy of a published product. The catalog shows the published version until you publish the draft.') : ''}${st === 'Published' && pr.draft ? strip(`There is a <a href="${hub('admin', 'content', 'prod', id, 'draft')}">draft</a> of this product.`) : ''}
      <div class="dv-tb end"><span class="grow"></span>${st === 'Draft' ? b('Edit Details', () => editDetails(pr, copy), 'Emphasized', 'id="dhProdEdit"') : ''}</div><div class="dv-two"><section><h2>About</h2><div class="dv-rich">${x.desc__html || (x.desc ? `<p>${esc(x.desc)}</p>` : x.short ? `<p>${esc(x.short)}</p>` : '<p class="muted">No description</p>')}</div></section>
      ${side([['Status', esc(st)], ['Product Type', typeName(type)], ['ID', esc(pr.id)], ['Created On', dLong(pr.at)], ['Last Modified', dLong(x.modAt || pr.at)], ['Last Modified By', esc(x.modBy || pr.by || IS.me())], pr.pubAt && !copy ? ['Published On', dLong(pr.pubAt)] : null, (x.ext || []).length ? ['Allow Subscription', x.allowSub ? 'Yes' : 'No'] : null])}</div>`;
    const list = () => `<div class="dv-tb"><h2>${T[1]} (${items.length})</h2><span class="grow"></span>${finder('#dhProdItems')}${st !== 'Draft' ? '' : `${own ? b('Update', () => refresh(pr, copy), 'Transparent', 'id="dhItUpdate" disabled') : b('Edit', () => editItem(pr, x, u.psel[0]), 'Transparent', 'id="dhItEdit" disabled')}${b('Remove', () => removeItems(x, T), 'Transparent', 'id="dhItRemove" disabled')}${b(own ? `Add ${T[type === 'AI' ? 1 : 0]}` : type === 'EVENT' ? 'Add Event' : 'Add APIs', () => (own ? addOwn(pr, x, copy) : addFile(x, type)), 'Emphasized', 'id="dhItAdd"')}`}</div>
      ${table('dhProdItems', [...(st === 'Draft' ? [{ h: '', cls: 'cb' }] : []), 'Name', 'Short Description', 'Version', own ? 'State' : 'File', 'Last Modified On'], items.map(i => `<tr data-id="${esc(i.id)}" data-find="${esc(i.name)}">${st === 'Draft' ? `<td class="cb"><ui5-checkbox data-item="${esc(i.name)}" ${u.psel.includes(i.id) ? 'checked' : ''} accessible-name="Select ${esc(i.name)}"></ui5-checkbox></td>` : ''}<td>${i.a ? `<a href="${hub('admin', 'content', 'is', i.kind === 'api' ? 'apis' : 'ai', i.id)}">${esc(i.name)}</a>` : esc(i.name)}</td><td>${esc(i.desc)}</td><td>${esc(i.ver)}</td><td>${own ? (i.up ? 'Deployed' : 'Not deployed') : esc(file(i) || '')}</td><td>${dLong(i.at)}</td></tr>`),
        st === 'Draft' ? `This draft has no ${T[1]} yet.` : `This product has no ${T[1]}.`)}`;
    return V.page({ cur: 'admin', crumbs: [['Products', back()]], title: x.name, icon: 'product', sub: x.short, acts, tabs: [['', 'Overview', base], ['items', `${T[1]} (${items.length})`, base + '/items']], tab, body: tab ? list() : about }, () => {
      const sync = () => { const n = u.psel.length; [['#dhItUpdate', n > 0], ['#dhItRemove', n > 0], ['#dhItEdit', n === 1]].forEach(([q, on]) => { const e = $(q); if (e) e.disabled = !on; }); };
      $$('#dhProdItems ui5-checkbox').forEach(c => c.addEventListener('change', () => { const i = c.closest('tr').dataset.id; u.psel = c.checked ? u.psel.concat(i) : u.psel.filter(y => y !== i); sync(); })); sync();
    });
  }
  const refresh = (pr, copy) => { request(pr, 'update'); const x = copy ? pr.draft : pr; U().psel = []; U().reqNote = `The request to update <b>${esc(x.name)}</b> has been created.`; commit('Request created'); go(back()); };
  const removeItems = (x, T) => { const n = U().psel.length; confirmDlg('Remove', `Remove ${count(n, T[0], T[1])} from this product?`, () => { const s = U().psel; x.arts = (x.arts || []).filter(i => !s.includes(i)); x.ext = (x.ext || []).filter(e => !s.includes(e.id)); x.modAt = now(); U().psel = []; emit('dh-product', { act: 'item-removed', name: x.name, n }); commit('Removed'); }, 'Remove', true); };
  // artifacts of the business system that are not in the product yet and have the same authentication provider
  function addOwn(pr, x, copy) {
    const K = V.typeOf(pr) === 'AI' ? KIND.ai : KIND.apis; const first = (x.arts || []).map(i => IS.art(i)).find(Boolean); const au = a => { const y = V.authOf(a); return y.label + y.url; }; const free = deployed(K).filter(a => !(x.arts || []).includes(a.id) && (!first || au(a) === au(first)));
    if (!free.length) { infoDlg(`Add ${K.tab}`, `<p>There is no other deployed ${K.one}${first ? ' with the same authentication provider' : ''}.</p>`); return; }
    form({ title: `Add ${K.tab}`, cls: 'dv-dlg', submit: 'Add', fields: [{ name: 'l', label: K.tab, type: 'checks', req: true, options: free.map(a => ({ v: a.id, l: a.name, d: a.desc || '' })) }], onSubmit: v => { x.arts = (x.arts || []).concat(v.l); x.meta = Object.assign({}, x.meta, metaOf(v.l)); x.modAt = now(); request(pr, 'update'); emit('dh-product', { act: 'item-added', name: x.name, arts: v.l.map(i => IS.art(i).name) }); commit(`${count(v.l.length, K.one, K.many)} added`); } });
  }

  /* ---------- products from specification files ---------- */
  function createExternal() {
    form({ title: 'Create Product', size: 'wide', cls: 'dv-dlg', submit: 'Create Draft', live: autoId(), values: { type: 'API' }, html: '<h4 class="dv-dh">Product Details:</h4>',
      fields: [{ name: 'type', label: 'Product Type', type: 'radio', inline: true, options: [{ v: 'API', l: 'API' }, { v: 'EVENT', l: 'Event' }] }, ...detailFields(), { name: 'allowSub', label: 'Allow Subscription', type: 'checkbox', hint: 'Developers may subscribe to the product. The external gateway has to accept the credentials that the Developer Hub creates.' }],
      onSubmit: v => { const pr = { id: v.id.trim(), name: v.name.trim(), short: v.short, desc: v.desc, desc__html: v.desc__html || '', type: v.type, arts: [], ext: [], meta: {}, allowSub: !!v.allowSub, status: 'Draft', at: now(), by: IS.me(), modAt: now(), modBy: IS.me() }; D().products.push(pr); emit('dh-product', { act: 'create', name: pr.name, arts: [], kinds: [], draft: true }); commit('Draft created'); go(hub('admin', 'content', 'prod', pr.id, 'items')); } });
  }
  const firstLine = t => { const s = String(t || '').replace(/\s+/g, ' ').trim(); const m = /^.*?[.!?](?=\s|$)/.exec(s); return (m ? m[0] : s).slice(0, 255); };
  // reads an OpenAPI file (.json), an OData metadata document (.edmx) or an AsyncAPI file (.json)
  function readSpec(text, fname, type) {
    if (text.length > 5 * 1024 * 1024) return { err: 'The file is larger than 5 MB.' };
    if (type === 'API' && /\.edmx$/i.test(fname)) { const ns = /<Schema\b[^>]*\bNamespace="([^"]+)"/.exec(text); return /<(\w+:)?Edmx\b/.test(text) && ns ? { name: ns[1], short: 'OData service ' + ns[1], desc: '', ver: '1.0.0', n: (text.match(/<EntitySet\b/g) || []).length + ' entity sets' } : { err: 'The file is not an OData metadata document.' }; }
    if (!/\.json$/i.test(fname)) return { err: type === 'API' ? 'Choose a file of the type .json or .edmx.' : 'Choose a file of the type .json.' };
    let o; try { o = JSON.parse(text); } catch (e) { return { err: 'The file is not valid JSON.' }; } const info = o.info || {};
    if (type === 'API') { if (!/^3\./.test(o.openapi || '')) return { err: o.swagger ? 'Swagger 2.0 is not supported. Convert the document to OpenAPI 3.' : o.asyncapi ? 'This is an AsyncAPI document. Create a product of the type Event for it.' : 'This is not an OpenAPI document.' }; }
    else if (!o.asyncapi) return { err: o.openapi ? 'This is an OpenAPI document. Create a product of the type API for it.' : 'This is not an AsyncAPI document.' };
    else if (!['2.0.0', '2.5.0'].includes(o.asyncapi)) return { err: `AsyncAPI ${o.asyncapi} is not supported. Use version 2.0.0 or 2.5.0.` };
    const n = type === 'API' ? IS.opsOf(o).length : Object.keys(o.channels || {}).length; return { name: info.title || '', short: firstLine(info.description), desc: info.description || '', ver: String(info.version || '1.0.0'), n: type === 'API' ? count(n, 'operation', 'operations') : count(n, 'channel', 'channels') };
  }
  const SAMPLES = { API: ['practice/is-mcp/carrier-rates-openapi.json', 'Carrier Rates API'], EVENT: ['practice/is-mcp/shipment-events-asyncapi.json', 'Shipment Events'] };
  // the dialog "Add API" or "Add Event"; e is the entry that is being changed
  function fileForm(x, type, e) {
    const what = type === 'EVENT' ? 'Event' : 'API'; const info = v => (v.file ? readSpec(v.file, v.file__name || (e || {}).fname || '', type) : null); const S0 = SAMPLES[type];
    const take = v => { const i = info(v); if (i && !i.err) Object.assign(v, { name: i.name, short: i.short, desc: i.desc, desc__html: i.desc ? `<p>${esc(i.desc)}</p>` : '', ver: i.ver }); };
    form({ title: `${e ? 'Edit' : 'Add'} ${what}`, size: 'wide', cls: 'dv-dlg', submit: 'Save', values: e ? { name: e.name, short: e.short, desc: e.desc, desc__html: e.desc__html || '', ver: e.ver } : {},
      onChange: (v, n) => { if (n === 'file' && !e) take(v); if (n === 'over' && v.over) take(v); },
      fields: [{ name: 'file', label: type === 'EVENT' ? 'AsyncAPI Specification' : 'OpenAPI Specification', type: 'file', accept: type === 'EVENT' ? '.json' : '.json,.edmx', req: !e, validate: (f, v) => (f ? (info(v) || {}).err || '' : ''), hint: `${type === 'EVENT' ? 'AsyncAPI 2.0.0 or 2.5.0 as a .json file' : 'A .json or .edmx file'}, at most 5 MB. You can also drag and drop the file. For practice: <a href="${S0[0]}" download>${S0[1]}</a>.` },
        { name: 'msg', type: 'html', show: v => !!v.file, html: v => { const i = info(v); return i.err ? strip(esc(i.err), 'Negative') : strip(`${esc(v.file__name)}: ${i.n}`, 'Positive'); } },
        { name: 'over', label: 'Override Name, Short Text and Description with the values of the file', type: 'checkbox', show: v => !!e && !!v.file && !(info(v) || {}).err }, { name: 'name', label: 'Name', req: true, max: 255, show: v => !!e || !!v.file, validate: n => ((x.ext || []).some(y => y !== e && y.name === n.trim()) ? `The product already contains ${what === 'API' ? 'an API' : 'an event'} with this name.` : '') },
        { name: 'short', label: 'Short Text', max: 255, show: v => !!e || !!v.file }, { name: 'desc', label: 'Description', type: 'rich', max: 16000, maxTip: RICH, show: v => !!e || !!v.file }],
      onSubmit: v => { const i = info(v); if (i && i.err) return i.err; const n = { name: v.name.trim(), short: v.short || '', desc: v.desc || '', desc__html: v.desc__html || '', at: now() }; if (v.file) Object.assign(n, { spec: v.file, fname: v.file__name, ver: i.ver });
        if (e) Object.assign(e, n); else (x.ext = x.ext || []).push(Object.assign({ id: 'x' + uid(), kind: type === 'EVENT' ? 'event' : 'api' }, n)); x.modAt = now(); emit('dh-product', { act: e ? 'item-edited' : 'item-added', name: x.name, arts: [n.name], file: v.file__name || '' }); commit(e ? 'Saved' : `${what} added`); } });
  }
  const addFile = (x, type) => fileForm(x, type);
  const editItem = (pr, x, id) => { const e = (x.ext || []).find(y => y.id === id); if (e) fileForm(x, V.typeOf(pr), e); };

  /* ---------- configurations ---------- */
  function configTab() {
    const cfg = (IS.st().caps.apim || {}).cfg || {}; const has = IS.active('apim') && !!cfg.comp; const on = V.compOn();
    const flip = el => { const want = el.checked; el.checked = !want; confirmDlg('Configure API Composition', want ? 'Show API Composition in the Developer Hub? Developers can then explore the business data graphs.' : 'Hide API Composition in the Developer Hub? The entry disappears from the header.', () => { D().comp = want; emit('dh-comp', { on: want }); commit('Configuration saved'); }, 'Yes'); };
    return contentPage('config', `<h2>Configurations</h2><p class="dv-lead">Additional content for the catalog.</p>${has ? '' : strip('API Composition is not active in Integration Suite. An administrator adds it in Manage Capabilities › API Management.')}
      <div class="dv-set"><div><b>Configure API Composition</b><p>Shows the API Composition Navigator in the header. Developers explore the entities of the business data graphs there and try them out.</p></div><ui5-switch id="dhCompSw" ${on ? 'checked' : ''} ${has ? '' : 'disabled'} accessible-name="Configure API Composition"></ui5-switch></div>`, {}, () => $('#dhCompSw').addEventListener('change', e => flip(e.target)));
  }

  /* ---------- scheduled requests ---------- */
  const SPAN = { 'Last 24 Hours': 1, 'Last 7 Days': 7, 'Last 30 Days': 30, All: 1e6 };
  const ACT = { publish: 'Publish product', update: 'Update product' };
  function requests() {
    const u = U(); u.reqNote = ''; const span = u.span || 'Last 7 Days'; const l = D().reqs.filter(r => Date.now() - new Date(r.at) < SPAN[span] * 864e5); const DS = { Running: 'Information', Success: 'Positive', Failed: 'Negative' };
    const open = r => infoDlg('Request Details', kv([['Request ID', esc(r.id)], ['Request', ACT[r.act || 'publish']], ['Product', esc(r.what)], ['Status', esc(r.status)], ['Requested By', esc(r.by || IS.me())], ['Requested On', dTime(r.at)], ['Completed On', r.end ? dTime(r.end) : '-']]) + ((r.why || []).length ? `<h4>Not published</h4>${r.why.map(w => strip(esc(w), 'Negative')).join('')}<p class="small muted">Solve the problem, then publish the product again in Manage Content › Products.</p>` : ''));
    return V.page({ cur: 'admin', title: 'Scheduled Requests', sub: 'Monitor and manage all requests for product creation and updates', mcls: 'mid', body: `<div class="dv-tb"><h2>Requests (${l.length})</h2>${pickOne('Requested:', span, Object.keys(SPAN), o => { u.span = o; render(); })}<span class="grow"></span>${finder('#dhReqs', 'Search by Product')}${b('Refresh', () => { M.tick(); render(); }, 'Transparent', 'id="dhReqRefresh" icon="refresh"')}</div>
      ${table('dhReqs', ['Product', 'Request', 'Status', 'Requested By', 'Requested On', { h: '', cls: 'act' }], l.map(r => `<tr class="pick" tabindex="0" data-find="${esc(r.what)}" data-req="${esc(r.what)}" data-cb="${cb(() => open(r))}"><td>${esc(r.what)}</td><td>${ACT[r.act || 'publish']}</td><td><ui5-tag design="${DS[r.status] || 'Neutral'}">${esc(r.status)}</ui5-tag></td><td>${esc(r.by || IS.me())}</td><td>${dTime(r.at)}</td><td class="act"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`), 'There are no requests in this period.')}` });
  }

  /* ======================= USERS ======================= */
  const ROLE = [['Administrator', RC.admin, 'Manages user registration. Creates and deletes applications on behalf of application developers.'], ['Developer', RC.dev, 'Creates applications, checks billing and metering data, tests APIs, and views analytics data.'],
    ['Site Administrator', RC.site, 'Changes the look of the site: logo, name, description, footer links.'], ['Content Administrator', RC.content, 'Creates products and manages the content of the catalog.']];
  const roleNames = u => ROLE.filter(r => (u.rcs || []).includes(r[1])).map(r => r[0]);
  const setRoles = (u, list) => { u.rcs = (u.rcs || []).filter(r => !ROLE.some(x => x[1] === r)).concat(ROLE.filter(r => list.includes(r[0])).map(r => r[1])); };
  const DAY = 864e5; const ago = d => new Date(Date.now() - d * DAY).toISOString();
  const seedReqs = () => { const q = D().users; if (q.reqs) return; q.reqs = [{ id: 'ur1', first: 'Ines', last: 'Costa', mail: 'ines.costa@example.com', land: 'Portugal', why: 'I build the travel agent and need the leave and travel tools.', at: ago(1) }, { id: 'ur2', first: 'Arjun', last: 'Mehta', mail: 'arjun.mehta@example.com', land: 'India', why: 'Tests for the supplier portal.', at: ago(3) }]; save(); };
  const findUser = mail => M.home().users.find(u => u.email.toLowerCase() === mail.toLowerCase());
  const addUser = (mail, first, last, roles) => { let u = findUser(mail); if (!u) { u = { email: mail, mail, idp: 'Default identity provider', origin: 'sap.default', rcs: [], created: now() }; M.home().users.push(u); } u.name = `${first} ${last}`.trim(); setRoles(u, [...new Set([...roleNames(u), ...roles])]); return u; };
  const mailed = who => (D().users.mail ? `An e-mail was sent to ${who}.` : 'No e-mail was sent: the e-mail configuration is empty.');
  function usersPage(tab) {
    seedReqs(); const q = D().users; const T = [['', `New Requests (${q.reqs.length})`], ['registered', `Registered Users (${V.people().length})`], ['email', 'E-mail Configuration']]; const cur = T.some(t => t[0] === tab) ? tab : '';
    const accept = r => { const me = r.mail === S.me.email; addUser(r.mail, r.first, r.last, ['Developer']); q.reqs = q.reqs.filter(x => x !== r); emit('dh-user', { act: 'accept', mail: r.mail }); commit(`${r.first} ${r.last} can use the Developer Hub now. ${me ? '' : mailed(r.mail)}`); };
    const decline = r => form({ title: 'Decline Request', cls: 'dv-dlg', submit: 'Decline', danger: true, fields: [{ name: 'why', label: 'Reason', type: 'textarea', rows: 3, req: true, hint: `${esc(r.first)} ${esc(r.last)} gets an e-mail with this reason.` }], onSubmit: () => { q.reqs = q.reqs.filter(x => x !== r); emit('dh-user', { act: 'decline', mail: r.mail }); commit(`Request declined. ${mailed(r.mail)}`); } });
    const roleField = v => ({ name: 'roles', label: 'Assigned Roles', type: 'checks', req: true, value: v, options: ROLE.map(r => ({ v: r[0], l: r[0], d: r[2] })) });
    const add = () => form({ title: 'Add User', size: 'wide', cls: 'dv-dlg', submit: 'Add', fields: [{ name: 'uid', label: 'User ID', req: true, hint: 'The ID that the identity provider uses, usually the e-mail address.', validate: v => { const u = findUser(v.trim()); return u && V.people().includes(u) ? 'This user is already registered.' : ''; } }, { name: 'first', label: 'First Name', req: true }, { name: 'last', label: 'Last Name', req: true }, { name: 'mail', label: 'Email ID', req: true, validate: v => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter an e-mail address.') }, roleField(['Developer'])],
      onSubmit: v => { const u = addUser(v.uid.trim(), v.first.trim(), v.last.trim(), v.roles); u.mail = v.mail.trim(); emit('dh-user', { act: 'add', mail: u.email, roles: v.roles }); commit(`User added. ${mailed(u.mail)}`); } });
    const editUser = u => form({ title: 'Edit User', size: 'wide', cls: 'dv-dlg', submit: 'Save', fields: [{ name: 'uid', label: 'User ID', type: 'readonly', value: u.email }, roleField(roleNames(u))], onSubmit: v => { if (u.email === IS.me() && !v.roles.includes('Administrator')) return 'You can\'t remove your own role Administrator here. Another administrator can do it, or you do it in the cockpit.'; setRoles(u, v.roles); emit('dh-user', { act: 'edit', mail: u.email, roles: v.roles }); commit('User saved'); } });
    const revoke = u => { if (u.email === IS.me()) { infoDlg('Revoke Access', '<p>You can\'t revoke your own access.</p>'); return; }
      form({ title: 'Revoke Access', cls: 'dv-dlg', submit: 'Revoke', danger: true, html: strip(`${esc(V.nameOf(u.email))} loses all roles of the Developer Hub. The user account in the SAP BTP cockpit stays.`, 'Critical'), fields: [{ name: 'why', label: 'Reason', type: 'textarea', rows: 3, req: true }], onSubmit: () => { u.rcs = (u.rcs || []).filter(r => !Object.values(RC).includes(r)); emit('dh-user', { act: 'revoke', mail: u.email }); commit(`Access revoked. ${mailed(u.mail || u.email)}`); } }); };
    const body = cur === 'registered' ? `<div class="dv-tb"><h2>Registered Users (${V.people().length})</h2><span class="grow"></span>${finder('#dhUsers')}${b('Add User', add, 'Emphasized', 'id="dhUserAdd"')}</div>${table('dhUsers', ['Name', 'User ID', 'Email ID', 'Roles', { h: 'Actions', cls: 'act' }], V.people().map(u => `<tr data-find="${esc(V.nameOf(u.email) + ' ' + u.email)}" data-user="${esc(u.email)}"><td>${esc(V.nameOf(u.email))}</td><td>${esc(u.email)}</td><td>${esc(u.mail || u.email)}</td><td>${roleNames(u).join(', ') || '-'}</td><td class="act">${icon('edit', 'Edit', () => editUser(u))}${icon('employee-rejections', 'Revoke User', () => revoke(u))}</td></tr>`), 'There are no registered users.')}`
      : cur === 'email' ? `<h2>E-mail Configuration</h2><p class="dv-lead">New registration requests are sent to this address. E-mails to developers are sent from it.</p><div class="dv-mail"><ui5-label for="dhMail" show-colon>E-mail Address of the Administrator</ui5-label><ui5-input id="dhMail" type="Email" value="${esc(q.mail || '')}" placeholder="admin@example.com"></ui5-input>${b('Save', () => { const e = $('#dhMail'); const v = e.value.trim(); if (v && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v)) { e.setAttribute('value-state', 'Negative'); toast('Enter one e-mail address.'); return; } q.mail = v; emit('dh-user', { act: 'mail', mail: v }); commit('E-mail configuration saved'); }, 'Emphasized', 'id="dhMailSave"')}</div>`
        : `<div class="dv-tb"><h2>New Requests (${q.reqs.length})</h2><span class="grow"></span>${finder('#dhNewUsers')}</div>${table('dhNewUsers', ['Name', 'Email ID', 'Country/Region', 'Reason', 'Requested On', { h: 'Actions', cls: 'act' }], q.reqs.map(r => `<tr data-find="${esc(`${r.first} ${r.last} ${r.mail}`)}" data-user="${esc(r.mail)}"><td>${esc(r.first)} ${esc(r.last)}</td><td>${esc(r.mail)}</td><td>${esc(r.land)}</td><td>${esc(r.why)}</td><td>${dLong(r.at)}</td><td class="act">${icon('accept', 'Accept Request', () => accept(r))}${icon('decline', 'Decline Request', () => decline(r))}</td></tr>`), 'There are no new requests.')}`;
    return V.page({ cur: 'admin', title: 'Manage Users', sub: 'Approve or reject registration requests and manage the roles of the registered users', tabs: T.map(([k, l]) => [k, l, hub('admin', 'users') + (k ? '/' + k : '')]), tab: cur, mcls: 'mid', body, note: cur === 'registered' ? `The list shows the users of the subaccount ${esc(M.home().name)} who have a role collection of the Developer Hub (their names start with <code>AuthGroup.</code>). You see the same users in the cockpit in Security › Users.` : '' });
  }

  /* ======================= GOVERNANCE ======================= */
  const ACCESS = [['Authorised Users', 'Users who are registered as application developers. They can search, discover and consume the content.'], ['Authenticated Users', 'Users who are logged on but not registered. They can open Home, the search results and the product details.'], ['All Visitors', 'Everybody, also without logging on. They can open Home, the search results and the product details.']];
  const APPROVAL = [['Auto Approval', 'Subscriptions that developers create or change are approved by the system at once.'], ['Manage Approval Outside Developer Hub', 'Developers need an approval from an external application before a subscription is created or changed.']];
  function governance(tab) {
    const g = D().gov; const cur = tab === 'subscriptions' ? tab : ''; const base = hub('admin', 'governance');
    const show = (list, val) => `<div class="dv-opts">${list.map(([l, d]) => `<div class="${l === val ? 'on' : ''}"><ui5-icon name="${l === val ? 'sys-enter-2' : 'circle-task'}"></ui5-icon><div><b>${l}</b><p>${d}</p></div></div>`).join('')}</div>`;
    const editAccess = () => form({ title: 'Edit Access', size: 'wide', cls: 'dv-dlg', submit: 'Save', values: { access: g.access, api: g.api }, fields: [{ name: 'access', label: 'Who can see the content', type: 'radio', options: ACCESS.map(([l, d]) => ({ v: l, l, d })) }, { name: 'api', label: 'API Details', type: 'checkbox', show: v => v.access !== 'Authorised Users', hint: 'They can also open the pages of the APIs, events and MCP servers.' }],
      onSubmit: v => { Object.assign(g, { access: v.access, api: v.access !== 'Authorised Users' && !!v.api }); emit('dh-gov', { what: 'access', access: g.access, api: g.api }); commit('Saved. It can take up to 5 minutes until the change is active for other users.'); } });
    const editApproval = () => { const wait = D().subs.filter(s => s.status === 'Pending Approval'); if (wait.length) { infoDlg('Edit Governance Settings', `<p>${count(wait.length, 'subscription waits', 'subscriptions wait')} for an approval: ${wait.map(s => `<a href="${hub('workspace', s.id)}">${esc(s.name)}</a>`).join(', ')}. Finish or delete ${wait.length === 1 ? 'it' : 'them'} before you change the settings.</p>`); return; }
      form({ title: 'Edit Governance Settings', size: 'wide', cls: 'dv-dlg', submit: 'Save', values: { sub: g.sub }, fields: [{ name: 'sub', label: 'Approval process', type: 'radio', options: APPROVAL.map(([l, d]) => ({ v: l, l, d })) }],
        onSubmit: (v, close) => { if (v.sub === g.sub) return undefined; close(); confirmDlg('Change Governance Settings', 'The new settings apply to all subscriptions that are created from now on. Do you want to continue?', () => { g.sub = v.sub; emit('dh-gov', { what: 'subscriptions', sub: g.sub }); commit('Governance settings saved'); }, 'Yes'); return false; } }); };
    const dest = V.spiDest(); const ext = g.sub !== 'Auto Approval'; const cock = `#/cockpit/sa/${M.home().id}/destinations`;
    const body = cur ? `<div class="dv-tb"><h2>Subscriptions</h2><span class="grow"></span>${b('Edit', editApproval, 'Emphasized', 'id="dhGovEdit"')}</div>${show(APPROVAL, g.sub)}${!ext ? '' : dest ? strip(`The requests go to the destination <b>${V.SPI}</b> (${esc(dest.url || '')}) of the subaccount.`, 'Positive') : strip(`The destination <b>${V.SPI}</b> is missing. Until an administrator creates it in <a href="${cock}">${esc(M.home().name)} › Connectivity › Destinations</a>, no subscription can be requested.`, 'Critical')}`
      : `<div class="dv-tb"><h2>Access</h2><span class="grow"></span>${b('Edit Access', editAccess, 'Emphasized', 'id="dhAccEdit"')}</div>${show(ACCESS, g.access)}${g.access !== 'Authorised Users' ? `<p>API Details: <b>${g.api ? 'Yes' : 'No'}</b></p>` : ''}`;
    return V.page({ cur: 'admin', title: 'Governance Settings', sub: 'Control who can see the content and how subscriptions are approved', mcls: 'mid', tabs: [['', 'Access', base], ['subscriptions', 'Subscriptions', base + '/subscriptions']], tab: cur, body,
      note: cur ? 'For an approval outside of the Developer Hub, a developer writes a small service that implements SAP\'s <b>Service Provider Interface</b> (SPI): it gets each request and answers through an API. The Developer Hub finds the service through the destination.' : 'Whatever you choose here: to subscribe to a product, a person needs the role Developer.' });
  }

  /* ======================= API MANAGEMENT CONNECTIONS ======================= */
  const conns = () => { const d = D(); if (!d.conns) { d.conns = [{ id: 'cn1', alias: M.sub(), url: `https://${M.sub()}.prod.apimanagement.eu10.hana.ondemand.com`, status: 'Approved', own: true, note: 'Connected automatically: API Management and the Developer Hub are active in the same subaccount.', at: IS.st().caps.apim ? IS.st().caps.apim.at || now() : now() }]; save(); } return d.conns; };
  const CRED = ['url', 'tokenurl', 'certurl', 'certificate', 'key'];
  const credErr = t => { let o; try { o = JSON.parse(t); } catch (e) { return 'Enter the credentials as JSON.'; } const miss = CRED.filter(k => !o[k]); return miss.length ? `Missing: ${miss.join(', ')}.` : ['url', 'tokenurl', 'certurl'].find(k => !/^https:\/\//.test(o[k])) ? 'The addresses must start with https://.' : ''; };
  const CRED_EX = () => JSON.stringify({ url: 'https://acme-api-test-r7s6.prod.apimanagement.eu10.hana.ondemand.com', tokenurl: 'https://acme-api-test-r7s6.authentication.eu10.hana.ondemand.com/oauth/token', certurl: 'https://acme-api-test-r7s6.authentication.cert.eu10.hana.ondemand.com', certificate: '-----BEGIN CERTIFICATE-----PRACTICE-----END CERTIFICATE-----', key: 'practice-key' }, null, 2);
  const credField = { name: 'cred', label: 'API Portal Access Credentials', type: 'textarea', rows: 8, mono: true, req: true, validate: credErr, hint: `JSON with ${CRED.map(k => `<code>${k}</code>`).join(', ')}. Integration Suite creates it in Settings › APIs › Connection of the other tenant. It is valid for 365 days. Never enter real credentials here. <a role="button" tabindex="0" data-ex>Insert practice credentials</a>` };
  const wireEx = d => { const a = $('[data-ex]', d); if (a) a.addEventListener('click', () => { const t = $('[name="cred"]', d); t.value = CRED_EX(); }); };
  function connections(tab) {
    const l = conns(); const cur = tab === 'pending' ? tab : ''; const base = hub('admin', 'connections'); const list = l.filter(c => (cur ? c.status === 'Pending' : c.status === 'Approved'));
    const add = () => { if (l.length >= 3) { infoDlg('Add New Connection', '<p>You can connect at most three API portals to one Developer Hub.</p>'); return; }
      form({ title: 'Submit Connection Request', size: 'wide', cls: 'dv-dlg', submit: 'Submit', after: wireEx, fields: [{ name: 'alias', label: 'API Portal Alias Name', req: true, hint: 'This name separates the products and applications of the API portals.', validate: v => (l.some(c => c.alias === v.trim()) ? 'This alias name exists.' : '') }, credField, { name: 'note', label: 'Comment', type: 'textarea', rows: 3, req: true, hint: 'Tell the approver why you need the connection.' }, { name: 'sure', label: 'I understand that this connection can\'t be cut again and that the API portal can\'t be connected to another Developer Hub.', type: 'checkbox' }],
        onSubmit: v => { if (!v.sure) return 'Select the check box to confirm.'; const o = JSON.parse(v.cred); l.push({ id: 'cn' + uid(), alias: v.alias.trim(), url: o.url, status: 'Pending', note: v.note, by: IS.me(), at: now() }); emit('dh-conn', { act: 'request', alias: v.alias.trim() }); commit('Connection request submitted'); go(base + '/pending'); } }); };
    const again = c => form({ title: 'Re-establish Connection', size: 'wide', cls: 'dv-dlg', submit: 'Submit', after: wireEx, fields: [{ name: 'alias', label: 'API Portal Alias Name', type: 'readonly', value: c.alias }, credField], onSubmit: v => { Object.assign(c, { url: JSON.parse(v.cred).url, at: now() }); emit('dh-conn', { act: 're-establish', alias: c.alias }); commit('Credentials updated'); } });
    const decide = (c, ok) => confirmDlg(ok ? 'Approve Request' : 'Reject Request', `${ok ? 'Approve' : 'Reject'} the connection request of <b>${esc(c.alias)}</b>?`, () => { if (ok) Object.assign(c, { status: 'Approved', at: now() }); else D().conns = l.filter(x => x !== c); emit('dh-conn', { act: ok ? 'approve' : 'reject', alias: c.alias }); commit(ok ? 'Connection approved' : 'Request rejected'); }, ok ? 'Approve' : 'Reject', !ok);
    const acts = c => (cur ? [{ label: 'Approve', icon: 'accept', fn: () => decide(c, true) }, { label: 'Reject', icon: 'decline', fn: () => decide(c, false) }] : [{ label: 'Re-establish Connection', icon: 'connected', disabled: !!c.own, fn: () => again(c) }]);
    return V.page({ cur: 'admin', title: 'API Management Connections', sub: 'Connect API Management tenants of other subaccounts to this Developer Hub', mcls: 'mid', tabs: [['', `Approved Requests (${l.filter(c => c.status === 'Approved').length})`, base], ['pending', `Pending Requests (${l.filter(c => c.status === 'Pending').length})`, base + '/pending']], tab: cur,
      body: `<div class="dv-tb"><h2>${cur ? 'Pending' : 'Approved'} Requests (${list.length})</h2><span class="grow"></span>${finder('#dhConns', 'Search by Alias Name')}${cur ? '' : b('Add New Connection', add, 'Emphasized', 'id="dhConnAdd"')}</div>${table('dhConns', ['API Portal Alias Name', 'URL', 'Comment', cur ? 'Requested On' : 'Valid Until', { h: 'Actions', cls: 'act' }], list.map(c => `<tr data-find="${esc(c.alias)}" data-conn="${esc(c.alias)}"><td>${esc(c.alias)}</td><td class="brk">${esc(c.url)}</td><td><a role="button" tabindex="0" data-cb="${cb(() => infoDlg('Comment', `<p>${esc(c.note)}</p>`))}">View</a></td><td>${cur ? dLong(c.at) : c.own ? '-' : dLong(new Date(new Date(c.at).getTime() + 365 * DAY).toISOString())}</td><td class="act">${more(() => acts(c))}</td></tr>`), cur ? 'There are no pending requests.' : 'There are no connections.')}`,
      note: cur ? '' : 'One company often has several subaccounts with API Management, but wants one catalog. The API portals send a connection request to the central Developer Hub and then publish their products there.' });
  }

  /* ======================= DOMAIN CATEGORIES ======================= */
  function categories() {
    const u = U(); const w = u.cats || JSON.parse(JSON.stringify(D().cats)); const dirty = !!u.cats; const keep = () => { u.cats = w; render(); }; const cat = V.catalog(); const at = (l, i, d) => { const [x] = l.splice(i, 1); l.splice(i + d, 0, x); keep(); };
    const fields = c => [{ name: 'name', label: 'Category Name', req: true, validate: v => (w.some(x => x !== c && x.name.toLowerCase() === v.trim().toLowerCase()) ? 'A category with this name exists.' : '') }, { name: 'title', label: 'Category Title', req: true, hint: 'The title is shown on the home page.' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3 }];
    const ask = c => form({ title: c ? 'Edit Domain Category' : 'Add Domain Category', cls: 'dv-dlg', submit: 'Save', values: c ? { name: c.name, title: c.title, desc: c.desc } : {}, fields: fields(c), onSubmit: v => { const n = { name: v.name.trim(), title: v.title.trim(), desc: v.desc || '' }; if (c) Object.assign(c, n); else w.push(Object.assign({ id: 'cat' + uid(), prods: [] }, n)); keep(); } });
    const addTo = c => { const free = cat.filter(P => !c.prods.includes(P.key)); if (!free.length) { infoDlg('Add Products', '<p>All published products are already in this category.</p>'); return; } form({ title: 'Add Products', cls: 'dv-dlg', submit: 'Save', fields: [{ name: 'l', label: 'Products', type: 'checks', req: true, options: free.map(P => ({ v: P.key, l: P.title, d: P.short })) }], onSubmit: v => { c.prods.push(...v.l); keep(); } }); };
    const pane = (c, i) => `<section class="dv-cat" data-cat="${esc(c.name)}"><header><div><b>${esc(c.title)}</b><span>${esc(c.name)}</span></div><span class="grow"></span>${icon('add-product', 'Add Products', () => addTo(c))}${icon('navigation-up-arrow', 'Move Up', () => at(w, i, -1), i ? '' : 'disabled')}${icon('navigation-down-arrow', 'Move Down', () => at(w, i, 1), i < w.length - 1 ? '' : 'disabled')}${icon('edit', 'Edit', () => ask(c))}${icon('delete', 'Delete', () => confirmDlg('Delete Domain Category', `Delete the category <b>${esc(c.title)}</b>? Its products stay in the catalog.`, () => { w.splice(i, 1); keep(); }, 'Delete', true))}</header>
      ${c.desc ? `<p>${esc(c.desc)}</p>` : ''}${c.prods.map((k, n) => { const P = cat.find(x => x.key === k); return `<div class="dv-catp">${V.ICON.product}<span>${esc(P ? P.title : 'Product that is no longer published')}</span><span class="grow"></span>${icon('navigation-up-arrow', 'Move Up', () => at(c.prods, n, -1), n ? '' : 'disabled')}${icon('navigation-down-arrow', 'Move Down', () => at(c.prods, n, 1), n < c.prods.length - 1 ? '' : 'disabled')}${icon('decline', 'Remove', () => { c.prods.splice(n, 1); keep(); })}</div>`; }).join('') || '<p class="muted">No products</p>'}</section>`;
    const store = () => { D().cats = w; u.cats = null; emit('dh-cats', { n: w.length, names: w.map(c => c.title), prods: w.flatMap(c => c.prods).length }); commit('Domain categories saved'); };
    return V.page({ cur: 'admin', title: 'Domain Categories', sub: 'Group the products of the catalog. Each category is a tab on the home page.', mcls: 'mid', body: `<div class="dv-tb"><h2>Domain Categories (${w.length})</h2><span class="grow"></span>${b('Add New Domain Category', () => ask(null), 'Transparent', 'id="dhCatAdd" icon="add"')}${b('Cancel', () => { u.cats = null; render(); }, 'Transparent', dirty ? '' : 'disabled')}${b('Save', store, 'Emphasized', `id="dhCatSave" ${dirty ? '' : 'disabled'}`)}</div>${dirty ? strip('You have changes that are not saved yet.', 'Critical') : ''}${w.map(pane).join('') || none('NoData', 'There are no domain categories', 'Add one, for example Human Resources or Procurement.')}` });
  }

  /* ======================= NOTIFICATIONS ======================= */
  function notifications() {
    const n = D().notes; const l = n.list; const move = (i, d) => { const [x] = l.splice(i, 1); l.splice(i + d, 0, x); commit('Order changed'); };
    const ask = x => form({ title: x ? 'Edit Notification' : 'Add Notification', size: 'wide', cls: 'dv-dlg', submit: x ? 'Save' : 'Add', values: x ? { topic: x.topic, desc: x.desc, more: !!x.url, link: x.link, url: x.url } : {},
      fields: [{ name: 'topic', label: 'Topic Name', req: true, max: 250 }, { name: 'desc', label: 'Description', type: 'textarea', rows: 4, req: true, max: 2048 }, { name: 'more', label: 'Add Link', type: 'checkbox' }, { name: 'link', label: 'Display Name', req: true, max: 512, show: v => v.more }, { name: 'url', label: 'URL', req: true, max: 2048, show: v => v.more, validate: v => (/^https?:\/\/\S+$/.test(v) ? '' : 'Enter an address that starts with https://') }],
      onSubmit: v => { const y = { topic: v.topic.trim(), desc: v.desc.trim(), link: v.more ? v.link.trim() : '', url: v.more ? v.url.trim() : '', at: now() }; if (x) Object.assign(x, y); else l.unshift(Object.assign({ id: 'n' + uid() }, y)); n.seen = (n.seen || []).filter(i => !x || i !== x.id); emit('dh-note', { act: x ? 'edit' : 'add', topic: y.topic, link: !!y.url }); commit(x ? 'Notification saved' : 'Notification added'); } });
    return V.page({ cur: 'admin', title: 'Manage Notifications', sub: 'Inform the users of the Developer Hub about updates, events and news', mcls: 'mid', body: `<div class="dv-tb"><h2>Notifications (${l.length})</h2><ui5-switch id="dhNoteSw" ${n.on ? 'checked' : ''} accessible-name="Show notifications"></ui5-switch><span class="muted">${n.on ? 'Visible in the header' : 'Not visible: switch the notifications on'}</span><span class="grow"></span>${b('Add Notification', () => ask(null), 'Emphasized', 'id="dhNoteAdd"')}</div>
      ${l.map((x, i) => `<section class="dv-cat" data-note="${esc(x.topic)}"><header><div><b>${esc(x.topic)}</b><span>${dLong(x.at || now())}</span></div><span class="grow"></span>${icon('navigation-up-arrow', 'Move Up', () => move(i, -1), i ? '' : 'disabled')}${icon('navigation-down-arrow', 'Move Down', () => move(i, 1), i < l.length - 1 ? '' : 'disabled')}${icon('edit', 'Edit', () => ask(x))}${icon('delete', 'Delete', () => confirmDlg('Delete Notification', `Delete the notification <b>${esc(x.topic)}</b>?`, () => { n.list = l.filter(y => y !== x); commit('Notification deleted'); }, 'Delete', true))}</header><p>${esc(x.desc)}</p>${x.url ? `<p><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.link)}</a></p>` : ''}</section>`).join('') || none('NoNotifications', 'There are no notifications', 'Add one, then switch the notifications on. The users find them behind the bell in the header.')}` },
    () => $('#dhNoteSw').addEventListener('change', e => { n.on = e.target.checked; emit('dh-note', { act: n.on ? 'on' : 'off', n: l.length }); commit(n.on ? 'Notifications are visible now' : 'Notifications are hidden now'); }));
  }

  /* ======================= SITE EDITOR ======================= */
  const BANNERS = [['default', 'Blue and violet'], ['night', 'Night'], ['sea', 'Sea'], ['forest', 'Forest'], ['sunrise', 'Sunrise']];
  const colour = (name, label, val) => ({ name, type: 'html', html: v => `<ui5-label show-colon>${label}</ui5-label><div class="dv-col"><input type="color" name="${name}" value="${esc(v[name] || val)}" aria-label="${label}"><span class="muted small">Click to choose a color</span></div>` });
  // a picture is made smaller before it is stored in this browser
  const shrink = (file, max, done) => {
    if (!/^image\/(png|jpe?g|gif|webp|svg\+xml)$/.test(file.type)) { toast('Choose an image: PNG, JPG, GIF, WebP or SVG.'); return; }
    const r = new FileReader(); r.onload = () => { const im = new Image(); im.onerror = () => toast('The image can\'t be read.'); im.onload = () => { const k = Math.min(1, max / (im.width || max)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round((im.width || max) * k)); c.height = Math.max(1, Math.round((im.height || max / 4) * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); done(c.toDataURL(max > 600 ? 'image/jpeg' : 'image/png', 0.8)); }; im.src = r.result; }; r.readAsDataURL(file);
  };
  const imgField = (name, label, max, hint) => ({ name, type: 'html', html: v => `<ui5-label show-colon>${label}</ui5-label><div class="dv-drop" data-img="${name}" data-max="${max}" role="button" tabindex="0">${/^data:image/.test(v[name] || '') ? `<img src="${v[name]}" alt="">` : '<ui5-icon name="upload"></ui5-icon>'}<span>Drop an image here or <b>browse</b></span></div><div class="hint">${hint}</div>` });
  const wireImg = (d, v, draw) => $$('[data-img]', d).forEach(z => { const take = f => f && shrink(f, +z.dataset.max, url => { $$('[name]', d).forEach(el => { if ('value' in el) v[el.getAttribute('name')] = el.value; }); v[z.dataset.img] = url; draw(); }); const pick = () => DAI.pickFile('image/*', take);
    z.addEventListener('click', pick); z.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }); z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('on'); }); z.addEventListener('dragleave', () => z.classList.remove('on')); z.addEventListener('drop', e => { e.preventDefault(); take(e.dataTransfer.files[0]); }); });
  // the site while it is being edited: D().siteDraft; Publish Changes copies it to D().site
  const siteDraft = () => D().siteDraft || Object.assign({}, V.SITE, D().site || {});
  const setSite = o => { D().siteDraft = Object.assign(siteDraft(), o); emit('dh-site', { act: 'edit', keys: Object.keys(o) }); save(); render(); };
  const EDIT = [
    ['Edit Site Name and Logo', 'edit', s => ({ values: { name: s.name, logo: s.logo }, fields: [{ name: 'name', label: 'Site Name', req: true, max: 60 }, imgField('logo', 'Site Logo', 400, 'A wide logo on a transparent background fits best.'), { name: 'nologo', label: 'Remove the logo', type: 'checkbox', show: v => !!v.logo }], after: wireImg, take: v => ({ name: v.name.trim(), logo: v.nologo ? '' : v.logo || '' }) })],
    ['Edit Header Design', 'header', s => ({ values: { bar: s.bar, barText: s.barText, barSel: s.barSel }, fields: [colour('bar', 'Header Bar Color', '#000000'), colour('barText', 'Text Color', '#ffffff'), colour('barSel', 'Selection Bar Color', '#ffb600')] })],
    ['Set Default Design', 'accept', s => ({ values: { def: !!s.def, toggle: !!s.toggle }, html: strip('After you have published this setting, you can\'t go back to the classic design.', 'Critical'), fields: [{ name: 'def', label: 'Set current design as default design', type: 'checkbox' }, { name: 'toggle', label: 'Allow users to toggle between old design and new design', type: 'checkbox' }], take: v => { if ((D().site || {}).def && !v.def) { toast('The new design is already the default design. This can\'t be changed any more.'); return null; } return { def: v.def, toggle: v.toggle }; } })],
    ['Change Banner Image', 'image-viewer', s => ({ size: 'wide', values: { banner: s.banner }, fields: [imgField('banner', 'Upload Image', 1600, 'Or choose one from the library:'), { name: 'lib', type: 'html', html: v => `<div class="dv-lib">${BANNERS.map(([k, l]) => `<button type="button" class="${v.banner === k ? 'on' : ''}" data-ban="${k}" title="${l}"><span class="dv-hero ${V.BANNER[k]}"></span>${l}</button>`).join('')}</div>` }], after: (d, v, draw) => { wireImg(d, v, draw); $$('[data-ban]', d).forEach(x => x.addEventListener('click', () => { v.banner = x.dataset.ban; draw(); })); }, take: v => ({ banner: v.banner }) })],
    ['Edit Description', 'text', s => ({ size: 'wide', values: { title: s.title, sub: s.sub }, fields: [{ name: 'title', label: 'Title', req: true }, { name: 'sub', label: 'Subtitle', type: 'textarea', rows: 4, hint: 'Links: <code>[SAP](www.sap.com)</code>. E-mail: <code>mailto:team@example.com</code>. New line: end the line before with a backslash.' }] })],
    ['Edit Banner Settings', 'action-settings', s => ({ values: { minH: s.minH, heroText: s.heroText, heroSearch: s.heroSearch }, fields: [{ name: 'minH', label: 'Minimum Height of the Background Image (px)', type: 'number', req: true, validate: v => (+v >= 120 && +v <= 600 ? '' : 'Enter a number from 120 to 600.') }, colour('heroText', 'Text Color', '#ffffff'), colour('heroSearch', 'Search Box Color', '#ffb600')], take: v => ({ minH: +v.minH, heroText: v.heroText, heroSearch: v.heroSearch }) })],
    ['Edit Footer', 'chain-link', null],
    ['Edit Footer Design', 'color-fill', s => ({ values: { foot: s.foot, footText: s.footText, footHover: s.footHover }, fields: [colour('foot', 'Footer Bar Color', '#354a5f'), colour('footText', 'Text Color', '#ffffff'), colour('footHover', 'Hover Link Text Color', '#a9d1ff')] })],
  ];
  const openEdit = (title, make) => { if (!make) { footer(); return; } const f = make(siteDraft()); form({ title, size: f.size, cls: 'dv-dlg', submit: 'Save', values: f.values, html: f.html, fields: f.fields, after: f.after, onSubmit: v => { const o = f.take ? f.take(v) : Object.fromEntries(Object.keys(f.values).map(k => [k, v[k]])); if (!o) return false; setSite(o); return undefined; } }); };
  // links of the footer; links with the same group stand under one title
  function footer() {
    const l = JSON.parse(JSON.stringify(siteDraft().links || [])); const { d, close } = dialogShell('Edit Footer', 'wide'); d.classList.add('dv-dlg'); let sel = []; let group = null; let err = '';
    const read = () => { $$('[data-fl]', d).forEach(e => { const [i, k] = e.dataset.fl.split(':'); l[+i][k] = e.value.trim(); }); const g = $('#dhFootG', d); if (g) group = g.value; sel = $$('ui5-checkbox[data-i]', d).filter(c => c.checked).map(c => +c.dataset.i); };
    const draw = () => {
      d.innerHTML = `<div class="dlg-content"><div class="dv-tb">${b('Add a Link', () => { read(); l.push({ name: '', url: '', group: '' }); draw(); }, 'Transparent', 'icon="add" id="dhFootAdd"')}${b('Group Links', () => { read(); if (!sel.length) { toast('Select the links of the group first.'); return; } group = ''; draw(); }, 'Transparent', 'icon="group" id="dhFootGroup"')}</div>
        ${group !== null ? `<div class="dv-tb"><ui5-label for="dhFootG" show-colon>Group Name</ui5-label><ui5-input id="dhFootG" value="${esc(group)}"></ui5-input>${b('Apply', () => { read(); sel.forEach(i => { l[i].group = group.trim(); }); group = null; sel = []; draw(); }, 'Emphasized', 'id="dhFootApply"')}</div>` : ''}
        ${table('dhFoot', [{ h: '', cls: 'cb' }, 'Link Text', 'URL', 'Group', { h: '', cls: 'act' }], l.map((x, i) => `<tr><td class="cb"><ui5-checkbox data-i="${i}" ${sel.includes(i) ? 'checked' : ''} accessible-name="Select"></ui5-checkbox></td><td><ui5-input data-fl="${i}:name" value="${esc(x.name)}"></ui5-input></td><td><ui5-input data-fl="${i}:url" value="${esc(x.url)}" placeholder="https://…"></ui5-input></td><td>${esc(x.group || '-')}</td><td class="act">${icon('delete', 'Delete', () => { read(); l.splice(i, 1); sel = []; draw(); })}</td></tr>`), 'The footer has no links.')}${err ? strip(esc(err), 'Negative') : ''}</div>
        <div slot="footer" class="dlg-foot">${b('Save', () => { read(); err = l.some(x => !x.name || !/^(https?:\/\/|mailto:)\S+$/.test(x.url)) ? 'Every link needs a text and an address that starts with https:// or mailto:.' : ''; if (err) { draw(); return; } close(); setSite({ links: l }); }, 'Emphasized')}${b('Cancel', close)}</div>`;
    };
    draw();
  }
  V.routes.siteeditor = () => {
    if (!can('site')) return needs('site'); const draft = D().siteDraft; U().preview = siteDraft(); const home = V.routes.home({ q: {} }); U().preview = null;
    const publishSite = () => confirmDlg('Publish Changes', 'All users of the Developer Hub will see the new design.', () => { D().site = D().siteDraft; delete D().siteDraft; emit('dh-site', { act: 'publish' }); commit('Changes published'); }, 'Publish');
    return { title: 'Site Editor', cls: 'dv-pg', html: `<div class="dv-ed"><aside><h2>Site Editor</h2><nav>${EDIT.map(([t, i, f]) => `<button type="button" data-ed="${esc(t)}" data-cb="${cb(() => openEdit(t, f))}"><ui5-icon name="${i}"></ui5-icon>${t}</button>`).join('')}</nav><p class="muted small" id="dhSiteSt">${draft ? 'You have changes that are not published yet.' : 'No changes'}</p>${b('Publish Changes', publishSite, 'Emphasized', `id="dhSitePub" ${draft ? '' : 'disabled'}`)}${b('Discard Changes', () => confirmDlg('Discard Changes', 'Go back to the published design?', () => { delete D().siteDraft; emit('dh-site', { act: 'discard' }); commit('Changes discarded'); }, 'Discard', true), 'Transparent', draft ? '' : 'disabled')}${b('Close', () => go(hub()), 'Transparent', 'id="dhSiteClose"')}</aside><div class="dv-edp" inert>${home.html}</div></div>` };
  };

  /* ---------- the pages of the Admin Center ---------- */
  V.routes.admin = (ctx, sect, a, x, y) => {
    if (sect === 'users') return can('admin') ? usersPage(a) : needs('admin');
    if (sect === 'governance') return can('admin') ? governance(a) : needs('admin');
    if (sect === 'connections') return can('admin') && can('reg') ? connections(a) : needs('admin', 'reg');
    if (sect === 'categories') return can('admin') && can('content') ? categories() : needs('admin', 'content');
    if (sect === 'notifications') return can('site') ? notifications() : needs('site');
    if (sect !== 'content' && sect !== 'requests') return V.missing('Page not found', 'Choose an entry of the Admin Center.', 'admin'); if (!can('content')) return needs('content');
    if (sect === 'requests') return requests(); if (a === 'is') return systemPage(x, y, ctx.parts[6]); if (a === 'prod') return productPage(...ctx.parts.slice(4)); return a === 'products' ? productsTab() : a === 'config' ? configTab() : systems();
  };
})();
