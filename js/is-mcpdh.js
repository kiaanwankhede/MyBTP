/* Integration Suite › Engage: the Developer Hub (SAP Help "Developer Hub", "Subscribe to a Product", "Manage Credentials",
   "Change Ownership of Applications or Agents", "Analyze Applications", "Test Runtime Behavior of APIs", and the pictures of
   SAP's MCP tutorials). It has its own page with a black bar: MyBTP's shell bar is hidden (shell 'dh' in is-core.js).
   This file: roles, frame, home, search, products, artifact pages, My Workspace, subscriptions and the Test Environment (IS.dv).
   Admin Center, Site Editor and API Composition: is-mcpdhadm.js. API products of classic API Management: is-apeng.js. */
(function () {
  'use strict';
  const IS = window.IS; if (!IS || !IS.mcp) return;
  const M = IS.mcp; const H = IS.H; const { DH, credsOf, prodsOf, emit, tnow } = M; const J = JSON.stringify;
  const V = IS.dv = { routes: {} };
  const hub = V.hub = (...p) => H('devhub', ...p.map(x => encodeURIComponent(x)));
  const U = V.U = () => (IS.ui.dv = IS.ui.dv || { sort: {}, eye: {}, seg: '', arts: {}, prov: 'All' });
  // products, requests and subscriptions come from is-mcp.js; the settings of the hub are added here
  const D = V.D = () => {
    const d = DH(); d.cats = d.cats || []; d.notes = d.notes || { on: false, list: [] };
    d.gov = d.gov || { access: 'Authorised Users', api: false, sub: 'Auto Approval' }; d.users = d.users || { reqs: null, mail: '' };
    return d;
  };

  /* ---------- roles ---------- */
  const RC = V.RC = { admin: 'AuthGroup.API.Admin', reg: 'AuthGroup.APIPortalRegistration', content: 'AuthGroup.Content.Admin', site: 'AuthGroup.Site.Admin', author: 'AuthGroup.ContentAuthor', dev: 'AuthGroup.API.ApplicationDeveloper', reviewer: 'AuthGroup.External.Reviewer' };
  const can = V.can = (...k) => k.some(x => IS.hasRc([RC[x]]));
  const member = V.member = () => Object.keys(RC).some(k => can(k));
  // the first visit of a trial account: the administrator role collections are assigned to the user who opens the hub
  function onboard() {
    const d = D(); const c = IS.access(); if (d.onb || !c.me) return;
    d.onb = now(); U().hello = location.hash;
    IS.ROLE_COLLECTIONS.filter(r => Object.values(RC).includes(r.name)).forEach(r => {
      if (!c.sa.rcs.some(x => x.name === r.name)) c.sa.rcs.push({ name: r.name, desc: r.desc, roles: [r.name], fromApp: IS.TECH });
      if (r.name !== RC.reviewer && !c.me.rcs.includes(r.name)) c.me.rcs.push(r.name);
    });
    save();
  }
  // people who may use the hub: users of the subaccount with one of its role collections
  V.people = () => ((IS.access().sa || {}).users || []).filter(u => (u.rcs || []).some(r => Object.values(RC).includes(r)));
  V.nameOf = mail => { if (mail === S.me.email) return S.me.name; const u = ((IS.access().sa || {}).users || []).find(x => x.email === mail); return (u && u.name) || mail; };

  /* ---------- small parts ---------- */
  const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const dCard = V.dCard = iso => { const x = new Date(iso); return `${String(x.getDate()).padStart(2, '0')} ${MON[x.getMonth()]} ${x.getFullYear()}`; };
  const dLong = V.dLong = iso => { const x = new Date(iso); return `${MON[x.getMonth()]} ${x.getDate()}, ${x.getFullYear()}`; };
  const svg = (n, w, body) => `<svg class="dv-svg" viewBox="0 0 ${n} ${n}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const ICON = V.ICON = {
    mcp: svg(180, 12, '<path d="M18 84.85 85.88 16.97c9.37-9.37 24.57-9.37 33.94 0 9.38 9.37 9.38 24.57 0 33.94L68.56 102.18"/><path d="m69.27 101.47 50.55-50.56c9.38-9.37 24.57-9.37 33.95 0l.35.36c9.37 9.37 9.37 24.57 0 33.94L92.72 146.6c-3.12 3.12-3.12 8.19 0 11.31l12.61 12.61"/><path d="M102.85 33.94 52.65 84.15c-9.37 9.37-9.37 24.56 0 33.94 9.37 9.37 24.57 9.37 33.94 0l50.2-50.21"/>'),
    product: svg(24, 1.6, '<path d="M12 2.4 20.3 7.2v9.6L12 21.6l-8.3-4.8V7.2z"/><path d="M8.2 14.2V9.8L12 7.6l3.8 2.2M15.8 9.8v4.4L12 16.4"/>'),
    agent: svg(24, 1.6, '<path d="M12 4.6V2.4M12 2.4h.01M2.9 11.5v3.4M21.1 11.5v3.4"/><circle cx="12" cy="13.2" r="8.6"/><rect x="6.6" y="10.4" width="10.8" height="5.6" rx="2.8"/><path d="M9.6 13.2h.01M14.4 13.2h.01" stroke-width="2.4"/>'),
    app: svg(24, 1.6, '<rect x="3" y="4.2" width="18" height="12.6" rx="1.6"/><path d="M8.5 20.4h7M12 16.8v3.6M10 8.4 7.9 10.5 10 12.6M14 8.4l2.1 2.1-2.1 2.1"/>'),
    api: svg(24, 1.6, '<path d="M8.6 4.2c-2.4 0-2.8 1.1-2.8 2.7v2.4c0 1.5-.6 2.4-2.2 2.7 1.6.3 2.2 1.2 2.2 2.7v2.4c0 1.6.4 2.7 2.8 2.7M15.4 4.2c2.4 0 2.8 1.1 2.8 2.7v2.4c0 1.5.6 2.4 2.2 2.7-1.6.3-2.2 1.2-2.2 2.7v2.4c0 1.6-.4 2.7-2.8 2.7M12 9.2v.01M12 14.8v.01"/>'),
    event: svg(24, 1.6, '<circle cx="12" cy="12" r="1.9"/><path d="M8.3 15.7a5.2 5.2 0 0 1 0-7.4M15.7 8.3a5.2 5.2 0 0 1 0 7.4M5.6 18.4a9 9 0 0 1 0-12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>'),
  };
  // the label, the value and the arrow of "Sort by: Name ⌄"
  const pickOne = V.pickOne = (label, value, opts, fn, id = '') => `<span class="dv-dd"><span>${esc(label)}</span><button type="button" ${id ? `id="${id}"` : ''} data-cb="${cb(el => showMenu(el, opts.map(o => ({ label: o, icon: o === value ? 'accept' : '', fn: () => fn(o) }))))}">${esc(value)}<ui5-icon name="slim-arrow-down"></ui5-icon></button></span>`;
  // search field of a list: rows and cards that do not contain the text are hidden while you type
  const finder = V.finder = (scope, ph = 'Search by Name', id = '') => `<span class="dv-find"><ui5-icon name="search"></ui5-icon><input type="search" ${id ? `id="${id}"` : ''} placeholder="${esc(ph)}" aria-label="${esc(ph)}" data-inp="${cb(el => {
    const q = el.value.trim().toLowerCase(); let n = 0;
    $$(`${scope} [data-find]`).forEach(x => { const hit = x.dataset.find.toLowerCase().includes(q); x.hidden = !hit; if (hit) n++; });
    const none = $(`${scope} .dv-none`); if (none) none.hidden = n > 0;
  })}"></span>`;
  const table = V.table = (id, cols, rows, empty) => `<table class="dv-tbl" id="${id}"><thead><tr>${cols.map(c => `<th class="${(c && c.cls) || ''}" ${c.w ? `style="width:${c.w}"` : ''}>${typeof c === 'string' ? c : c.h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}<tr class="dv-none" ${rows.length ? 'hidden' : ''}><td colspan="${cols.length}">${rows.length ? 'No matching entries' : empty}</td></tr></tbody></table>`;
  const side = V.side = list => `<aside class="dv-side">${list.filter(Boolean).map(([l, v, id]) => `<div><span>${esc(l)}</span><b ${id ? `id="${id}"` : ''}>${v}</b></div>`).join('')}</aside>`;
  const b = V.btn = (label, fn, design = 'Transparent', extra = '') => IS.B(label, fn, design, extra);
  const copyBtn = V.copyBtn = (text, what) => `<ui5-button class="dv-copy" design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => { copy(text); if (what) emit('dh-cred', { what }); })}"></ui5-button>`;
  const none = V.none = (name, title, text, acts = '') => illus(name, title, text, acts);
  const strip = V.strip = (text, design = 'Information') => `<ui5-message-strip class="dv-strip" design="${design}" hide-close-button>${text}</ui5-message-strip>`;
  const plural2 = (n, [one, many]) => `${n} ${n === 1 ? one : many}`;

  /* ---------- frame: bar, banner, tabs, footer ---------- */
  V.SITE = { name: 'Developer Hub', logo: '', title: 'Developer Hub', sub: 'Centralized catalog for APIs, Events, and MCP Servers', bar: '#000000', barText: '#ffffff', barSel: '#ffb600', banner: 'default', minH: 184, heroText: '#ffffff', heroSearch: '#ffb600', links: [], foot: '#354a5f', footText: '#ffffff', footHover: '#a9d1ff' };
  V.site = () => Object.assign({}, V.SITE, U().preview || D().site || {});
  // links and new lines the Site Editor allows in title and subtitle: [text](address), mailto:address, a backslash at the end of a line
  V.mark = t => esc(t).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, l, u) => `<a href="${/^(https?:|mailto:)/.test(u) ? u : 'https://' + u}" target="_blank" rel="noopener">${l}</a>`)
    .replace(/(^|\s)mailto:([\w.+-]+@[\w.-]+)/g, '$1<a href="mailto:$2">$2</a>').replace(/\\\n/g, '<br>');
  V.compOn = () => { const cfg = (IS.st().caps.apim || {}).cfg || {}; return IS.active('apim') && !!cfg.comp && D().comp !== false; };
  const adminItems = () => [['Users', 'users', can('admin')], ['Governance Settings', 'governance', can('admin')], ['API Management Connections', 'connections', can('admin') && can('reg')], ['Domain Categories', 'categories', can('admin') && can('content')],
    ['Notifications', 'notifications', can('site')], ['Content', 'content', can('content')], ['Scheduled Requests', 'requests', can('content')]].filter(x => x[2]);
  function pop(el, html, cls = '') {
    $$('ui5-popover.dv-pop').forEach(x => x.replaceWith(''));
    const p = document.createElement('ui5-popover'); p.className = 'dv-pop ' + cls; p.setAttribute('placement', 'Bottom'); p.setAttribute('horizontal-align', 'Start'); p.setAttribute('hide-arrow', ''); p.innerHTML = html;
    p.addEventListener('click', e => { if (e.target.closest('a')) p.open = false; }); p.addEventListener('close', () => p.replaceWith(''));
    document.body.appendChild(p); p.opener = el; p.open = true; return p;
  }
  const adminMenu = el => pop(el, `<b>Manage</b>${adminItems().map(([l, k]) => `<a href="${hub('admin', k)}" data-adm="${k}">${l}</a>`).join('')}`, 'dv-adm');
  function userInfo() {
    const c = IS.access(); const mine = (c.rcs || []).filter(r => Object.values(RC).includes(r));
    infoDlg('User Information', kv([['Name', esc(S.me.name)], ['E-Mail', esc(S.me.email)], ['Subaccount', esc(c.sa.name)], ['Role Collections', mine.map(esc).join('<br>') || 'None']]) + `<p class="small muted">Role collections are assigned in the cockpit: ${esc(c.sa.name)} › Security › Users, or here in Admin Center › Users.</p>`);
  }
  const userMenu = el => showMenu(el, [{ label: 'User Information', icon: 'person-placeholder', fn: userInfo }, null, { label: 'Integration Suite', icon: 'combine', fn: () => go(H('home')) },
    { label: document.body.classList.contains('nolearn') ? 'Show learning notes' : 'Hide learning notes', icon: 'lightbulb', fn: () => $('#learnBtn').click() }, { label: 'MyBTP start page', icon: 'home', fn: () => go('#/') }, null,
    { label: 'Log Out', icon: 'log', fn: () => confirmDlg('Log Out', 'Do you want to log out of the Developer Hub?', () => go('#/cockpit'), 'Log Out') }]);
  function bell(el) {
    const l = D().notes.list; const seen = D().notes.seen || []; const fresh = l.filter(n => !seen.includes(n.id));
    pop(el, `<b>Notifications</b>${l.map(n => `<div class="dv-note ${fresh.includes(n) ? 'new' : ''}"><strong>${esc(n.topic)}</strong><p>${esc(n.desc)}</p>${n.url ? `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.link || n.url)}</a>` : ''}</div>`).join('') || '<p class="muted">There are no notifications.</p>'}`, 'dv-bellp');
    D().notes.seen = l.map(n => n.id); save(); const c = $('#dvBell i'); if (c) c.replaceWith('');
  }
  function bar(cur) {
    const s = V.site(); const link = (key, label, id, href) => `<a class="${cur === key ? 'on' : ''}" id="${id}" href="${href}">${label}</a>`; const adm = adminItems(); const n = D().notes; const fresh = n.on ? n.list.filter(x => !(n.seen || []).includes(x.id)).length : 0;
    const nav = [can('dev', 'admin') && link('ws', 'My Workspace', 'dhNav-MyWorkspace', hub('workspace')), can('dev') && link('test', 'Test Environment', 'dhNav-Test', hub('test')), V.compOn() && link('comp', 'API Composition', 'dhNav-Composition', hub('graph')),
      adm.length && `<button type="button" class="${cur === 'admin' ? 'on' : ''}" id="dhAdmin" data-cb="${cb(adminMenu)}">Admin Center</button>`].filter(Boolean).join('');
    return `<header class="dv-bar" id="dvBar"><a class="dv-brand ${cur === 'home' ? 'on' : ''}" href="${hub()}" id="dhNav-Home">${s.logo ? `<img src="${esc(s.logo)}" alt="">` : ''}<span>${esc(s.name)}</span></a><nav>${nav}</nav><span class="grow"></span>
      <ui5-tag design="Critical" hide-state-icon class="dv-dummy" title="Nothing here is real. Data lives only in this browser.">DUMMY · for learning</ui5-tag>
      <button type="button" class="dv-ib" title="Products" aria-label="Products" data-cb="${cb(el => openSwitcher(el))}"><ui5-icon name="grid"></ui5-icon></button>
      ${n.on ? `<button type="button" class="dv-ib" id="dvBell" title="Notifications" aria-label="Notifications" data-cb="${cb(bell)}"><ui5-icon name="bell"></ui5-icon>${fresh ? `<i>${fresh}</i>` : ''}</button>` : ''}
      ${can('site') ? `<a class="dv-blue" id="dvSite" href="${hub('siteeditor')}">Site Editor</a>` : ''}
      <button type="button" class="dv-user" id="dvUser" data-cb="${cb(userMenu)}">Hi ${esc(String(S.me.name).split(' ')[0])}<ui5-icon name="slim-arrow-down"></ui5-icon></button></header>`;
  }
  // o: { cur, title, sub, icon, crumbs [[label, href]], acts, meta, search, tabs [[key, label, href]], tab, note, body, cls }
  const BANNER = V.BANNER = { default: '', night: 'dv-b-night', sea: 'dv-b-sea', forest: 'dv-b-forest', sunrise: 'dv-b-sunrise' };
  const idOf = l => l.replace(/\s*\(\d+\)$/, '').replace(/\W/g, '');
  V.frame = o => {
    const s = V.site(); const own = /^data:image\//.test(s.banner); const groups = [...new Set((s.links || []).map(l => l.group || ''))];
    const hello = U().hello === location.hash ? `<ui5-message-strip class="dv-strip" id="dvHello" design="Information">This was your first visit. As in a trial account, the role collections of the Developer Hub were assigned to your user: ${Object.entries(RC).filter(([k]) => k !== 'reviewer').map(([, r]) => `<b>${r}</b>`).join(', ')}.</ui5-message-strip>` : '';
    return `<div class="dv ${o.cls || ''}" style="--dv-bar:${s.bar};--dv-bart:${s.barText};--dv-sel:${s.barSel};--dv-ht:${s.heroText};--dv-hs:${s.heroSearch};--dv-foot:${s.foot};--dv-ft:${s.footText};--dv-fh:${s.footHover}">${bar(o.cur)}
      <section class="dv-hero ${own ? '' : BANNER[s.banner] || ''} ${o.search !== undefined ? 'home' : ''}" style="${own ? `background-image:url(${s.banner});` : ''}${o.search !== undefined ? `min-height:${+s.minH || 184}px` : ''}">
        <div class="dv-ht">${o.crumbs ? `<div class="dv-cr">${o.crumbs.map(([l, h]) => ` / <a href="${h}">${esc(l)}</a>`).join('')}</div>` : ''}<h1>${o.icon ? ICON[o.icon] : ''}<span>${o.titleHtml || esc(o.title)}</span></h1>${o.sub ? `<p>${o.subHtml ? o.sub : esc(o.sub)}</p>` : ''}${o.meta ? `<p>${o.meta}</p>` : ''}
          ${o.search !== undefined ? `<div class="dv-hs"><input type="search" id="dvSearch" value="${esc(o.search)}" placeholder="Search by APIs, Events, MCP Servers or Products" aria-label="Search by APIs, Events, MCP Servers or Products" data-enter="${cb(el => V.find(el.value))}"><button type="button" title="Search" aria-label="Search" id="dvSearchGo" data-cb="${cb(() => V.find($('#dvSearch').value))}"><ui5-icon name="search"></ui5-icon></button></div>` : ''}</div>
        <div class="dv-ha">${o.acts || ''}</div></section>
      ${o.tabs ? `<nav class="dv-tabs" id="${o.tabsId || 'dvTabs'}">${o.tabs.map(([k, l, h]) => `<a class="${k === o.tab ? 'on' : ''}" id="dhTab-${idOf(l)}" data-k="${esc(k)}" href="${h}">${esc(l)}</a>`).join('')}</nav>` : ''}
      <div class="dv-main ${o.mcls || ''}">${hello}${o.note ? learn(o.note, o.src || 'docs') : ''}${o.body}</div>
      ${(s.links || []).length ? `<footer class="dv-foot">${groups.map(g => `<div>${g ? `<b>${esc(g)}</b>` : ''}${s.links.filter(l => (l.group || '') === g).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}</a>`).join('')}</div>`).join('')}</footer>` : ''}</div>`;
  };
  V.page = (o, after) => ({ title: o.title, cls: 'dv-pg', html: V.frame(o), after: () => { const s = $('#dvHello'); if (s) s.addEventListener('close', () => { U().hello = ''; }); if (after) after(); } });
  V.find = q => go(q.trim() ? hub('search') + '?q=' + encodeURIComponent(q.trim()) : hub());
  V.missing = (title, text, cur = 'home') => V.page({ cur, title, body: none('NoData', title, text, `<ui5-button design="Emphasized" data-cb="${cb(() => go(hub()))}">Go to Home</ui5-button>`) });

  /* ---------- products: one shape for the Integration Cell, for uploaded files and for classic API Management ---------- */
  const TYPES = V.TYPES = { AI: { n: ['MCP Server', 'MCP Servers'], tab: 'mcp', icon: 'mcp' }, API: { n: ['API', 'APIs'], tab: 'api', icon: 'api' }, EVENT: { n: ['Event', 'Events'], tab: 'event', icon: 'event' } };
  const typeOf = V.typeOf = pr => pr.type || ((pr.arts || []).some(id => (IS.art(id) || {}).type === 'API') ? 'API' : 'AI');
  const live = V.live = a => !!(a && a.rt && a.rt.status === 'Started'); const dataOf = V.dataOf = a => (a.rt ? a.rt.snap : a.data);
  // who checks the caller: the identity service of the tenant or an external one (Authentication policy, OpenID Connect)
  const authOf = V.authOf = a => { const p = (dataOf(a).policies || []).find(x => x.k === 'auth'); return p && p.oidc && p.oidc.on ? { ext: true, label: 'External OAuth', url: p.oidc.url } : { ext: false, label: 'Tenant XSUAA', url: '' }; };
  // what the hub reads from an artifact when a product is created or updated
  V.meta = a => ({ name: a.name, desc: a.desc || '', ver: (a.rt && a.rt.ver) || a.version, kind: a.type === 'API' ? 'api' : 'mcp', at: a.rt ? a.rt.at : a.changed });
  const itemsOf = V.itemsOf = pr => [
    ...(pr.arts || []).map(id => { const a = IS.art(id); const m = (pr.meta || {})[id] || (a ? V.meta(a) : { name: 'Deleted artifact', desc: '', ver: '-', kind: typeOf(pr) === 'API' ? 'api' : 'mcp', at: pr.at }); return Object.assign({ id, a, up: live(a), href: hub('product', pr.id, m.kind, id) }, m); }),
    ...(pr.ext || []).map(x => ({ id: x.id, x, up: true, kind: x.kind, name: x.name, desc: x.short || x.desc || '', ver: x.ver, at: x.at, href: hub('product', pr.id, x.kind, x.id) }))];
  const htmlOf = (html, text) => html || (text ? `<p>${esc(text).replace(/\n/g, '<br>')}</p>` : '');
  const fromIs = V.fromIs = pr => { const ext = (pr.arts || []).map(id => IS.art(id)).filter(Boolean).map(authOf).find(x => x.ext);
    return { key: 'is:' + pr.id, src: 'is', id: pr.id, pr, name: pr.name, title: pr.name, short: pr.short || '', desc: pr.desc || '', html: htmlOf(pr.desc__html, pr.desc), type: typeOf(pr), ver: pr.ver || '1.0.0', at: pr.pubAt || pr.at, modAt: pr.modAt || pr.pubAt || pr.at, modBy: pr.modBy || IS.me(), href: hub('product', pr.id), items: itemsOf(pr), extAuth: ext || null, open: !(pr.ext || []).length || !!pr.allowSub }; };
  const fromApim = V.fromApim = p => ({ key: 'apim:' + p.name, src: 'apim', id: p.name, p, name: p.name, title: p.title || p.name, short: p.short || '', desc: p.desc || '', html: htmlOf('', p.desc), type: 'API', ver: '', at: p.changed || p.created || now(), modAt: p.changed || p.created || now(), modBy: p.by || IS.me(), href: hub('apiproduct', p.name), extAuth: null, open: true,
    items: (p.apis || []).map(n => IS.proxy(n)).filter(Boolean).map(x => ({ id: x.name, p: x, up: x.status === 'Deployed', kind: 'api', name: x.title || x.name, desc: x.short || x.desc || '', ver: x.version || '1.0.0', at: x.changed || x.created || now(), href: hub('apiref', x.name) })) });
  const apimProds = () => (IS.dhApiProducts ? IS.dhApiProducts() : []);
  V.catalog = () => [...D().products.filter(p => p.status === 'Published').map(fromIs), ...apimProds().map(fromApim)].sort((x, y) => (x.at < y.at ? 1 : -1));
  const byKey = V.byKey = k => V.catalog().find(P => P.key === k);
  const count = P => plural2(P.items.length, TYPES[P.type].n);

  /* ---------- home and search ---------- */
  const cardProd = V.cardProd = P => `<a class="dh-card dv-card" href="${P.href}" data-prod="${esc(P.name)}" data-kind="${P.src}" data-find="${esc(P.title)}"><b class="dv-ct">${esc(P.title)}</b><i class="dv-line"></i><p>${esc(P.short || P.desc)}</p><span class="dv-cf"><span>${ICON[TYPES[P.type].icon]}${count(P)}</span><span>Published on ${dCard(P.at)}</span></span></a>`;
  const cardItem = V.cardItem = i => `<a class="dv-card dv-item" href="${i.href}" data-art="${esc(i.name)}" data-find="${esc(i.name)}">${ICON[i.kind]}<b>${esc(i.name)}</b><i class="dv-line"></i><p>${esc(i.desc)}</p><span class="dv-cf"><span>Version ${esc(i.ver)}</span><span>${dCard(i.at)}</span></span></a>`;
  V.routes.home = ctx => {
    const s = V.site(); const all = V.catalog(); const cats = D().cats; const cat = cats.find(c => c.id === ctx.q.cat); const list = cat ? all.filter(P => cat.prods.includes(P.key)) : all;
    const empty = cat ? none('NoData', 'There are no products in this category', 'A content administrator adds products in Admin Center › Domain Categories.') : none('Tent', 'There are no published products', "Once products are published, they'll show up here.");
    return V.page({ cur: 'home', title: s.title, titleHtml: V.mark(s.title), sub: V.mark(s.sub), subHtml: true, search: '', tabs: [['All', 'All', hub()], ...cats.map(c => [c.id, c.title, hub() + '?cat=' + c.id])], tab: cat ? cat.id : 'All', mcls: 'mid',
      note: 'The catalog shows <b>products</b>: bundles of APIs, events or MCP servers that a content administrator has published. Publish one in <b>Admin Center › Content</b>, or publish an API product on <b>Design › APIs › Products</b> of the Integration Suite. Open a product to subscribe to it.',
      body: list.length ? `<h2>${cat ? esc(cat.title) : 'Select a Product to Explore'}</h2><p class="dv-lead">${cat ? esc(cat.desc) : 'See the various resources that each product has to offer'}</p><div class="dv-cards" id="dhCards">${list.map(cardProd).join('')}</div>` : empty });
  };
  V.routes.search = ctx => {
    const q = String(ctx.q.q || '').trim(); const lq = q.toLowerCase(); const all = V.catalog(); const hit = (...t) => t.some(x => String(x || '').toLowerCase().includes(lq)); const prods = all.filter(P => hit(P.title, P.name, P.short, P.desc));
    const items = []; all.forEach(P => P.items.filter(i => hit(i.name, i.desc)).forEach(i => { if (!items.some(x => x.id === i.id)) items.push(i); }));
    const sect = [['Products', prods, cardProd], ['APIs', items.filter(i => i.kind === 'api'), cardItem], ['Events', items.filter(i => i.kind === 'event'), cardItem], ['MCP Servers', items.filter(i => i.kind === 'mcp'), cardItem]].filter(x => x[1].length); const n = sect.reduce((x, y) => x + y[1].length, 0);
    return V.page({ cur: 'home', title: V.site().title, titleHtml: V.mark(V.site().title), sub: V.mark(V.site().sub), subHtml: true, search: q, mcls: 'mid',
      body: n ? `<h2>Search Results (${n})</h2><p class="dv-lead">Results for "${esc(q)}"</p>${sect.map(([l, x, f]) => `<h3 class="dv-sh">${l} (${x.length})</h3><div class="dv-cards">${x.map(f).join('')}</div>`).join('')}` : none('NoSearchResults', 'No results found', `Nothing in the catalog contains "${q}". Check the spelling or search for a shorter text.`) });
  };

  /* ---------- product page ---------- */
  const mySubs = () => D().subs.filter(s => can('admin') || (s.dev || IS.me()) === IS.me());
  const subProds = V.subProds = s => (s.apimProd ? (s.apimProds || [s.apimProd]).map(n => apimProds().find(p => p.name === n)).filter(Boolean).map(fromApim) : prodsOf(s).map(fromIs));
  const has = (s, P) => (P.src === 'apim' ? (s.apimProd ? (s.apimProds || [s.apimProd]).includes(P.id) : false) : !s.apimProd && (s.prods || [s.prod]).includes(P.id));
  const subType = s => (s.kind === 'Agent' ? 'AI' : (subProds(s)[0] || { type: 'API' }).type === 'EVENT' ? 'EVENT' : 'API');
  function subscribeMenu(P) {
    const kind = P.type === 'AI' ? 'Agent' : 'Application';
    return `<ui5-button id="${P.src === 'apim' ? 'dhApiSubscribe' : 'dhSubscribe'}" end-icon="slim-arrow-down" ${P.open ? '' : 'disabled tooltip="Subscriptions are not allowed for this product: its artifacts are managed outside the Developer Hub"'} data-cb="${cb(el => showMenu(el, [{ label: `Create New Subscription for ${kind}`, fn: () => V.subscribe(P, kind) }, { label: `Add To Existing Subscription for ${kind}`, fn: () => V.addToSub(P, kind) }]))}">Subscribe</ui5-button>`;
  }
  V.product = (P, tab) => {
    const T = TYPES[P.type]; const cur = tab === T.tab ? T.tab : tab === 'subscriptions' && can('dev', 'admin') ? 'subscriptions' : ''; const sort = U().sort.items || 'Newest on top';
    const items = P.items.slice().sort((x, y) => (sort === 'Name' ? x.name.localeCompare(y.name) : sort === 'Oldest on top' ? (x.at > y.at ? 1 : -1) : x.at < y.at ? 1 : -1)); const subs = mySubs().filter(s => has(s, P)); const quota = P.p && P.p.quota && P.p.quota.limit ? `${P.p.quota.limit} requests every ${P.p.quota.interval || 1} ${String(P.p.quota.unit || 'Hour').toLowerCase()} for each application` : '';
    const facts = [P.html || !P.ver ? null : ['Version', esc(P.ver)], ['Last Modified', dLong(P.modAt)], ['Last Modified By', esc(P.modBy)], ['Product Type:', P.type === 'EVENT' ? 'Event' : P.type], quota ? ['Quota', esc(quota)] : null, P.extAuth ? ['Authentication Provider', 'External OAuth'] : null];
    const body = cur === '' ? (P.html ? `<div class="dv-two"><section><h2>About</h2><div class="dv-rich">${P.html}</div></section>${side(facts)}</div>` : side(facts).replace('dv-side', 'dv-side wide'))
      : cur === 'subscriptions' ? `<div class="dv-tb"><h2>Associated Subscriptions (${subs.length})</h2><span class="grow"></span>${finder('#dhAssoc')}</div>${table('dhAssoc', ['Name', 'Type', 'Developer', 'Status', 'Created On'], subs.map(s => `<tr data-find="${esc(s.name)}"><td><a href="${hub('workspace', s.id)}">${esc(s.name)}</a></td><td>${subType(s)}</td><td>${esc(s.dev || IS.me())}</td><td>${esc(M.subStatus(s))}</td><td>${dLong(s.at)}</td></tr>`), 'You have no subscription to this product.')}`
      : `<h2>${T.n[1]}</h2><div class="dv-tb end"><span class="grow"></span>${pickOne('Sort by:', sort, ['Newest on top', 'Oldest on top', 'Name'], o => { U().sort.items = o; render(); })}${finder('#dhItems')}</div><div class="dv-cards center" id="dhItems">${items.map(cardItem).join('') || none('NoData', `This product has no ${T.n[1]}`, '')}<div class="dv-none" hidden>No matching entries</div></div>`;
    return V.page({ cur: '', title: P.title, icon: 'product', sub: P.short, meta: P.html && P.ver ? `Version: ${esc(P.ver)}` : '', acts: can('dev', 'admin') ? subscribeMenu(P) : '', tabs: [['', 'Overview', P.href], [T.tab, T.n[1], `${P.href}/${T.tab}`], ...(can('dev', 'admin') ? [['subscriptions', 'Associated Subscriptions', P.href + '/subscriptions']] : [])], tab: cur, body });
  };
  V.routes.product = (ctx, id, tab, aid) => {
    const pr = D().products.find(x => x.id === id); if (!pr || (pr.status !== 'Published' && !can('content'))) return V.missing('Product not found', 'It may have been removed from the catalog.');
    if (pr.status !== 'Published') return V.missing('This product is not in the catalog', pr.status === 'Publishing' ? 'It is being published. See Admin Center › Scheduled Requests.' : 'It is a draft. Publish it in Admin Center › Content › Products.');
    const P = fromIs(pr); if (!aid) return V.product(P, tab); const i = P.items.find(x => x.id === aid); if (!i) return V.missing('Artifact not found', 'It is no longer part of the product.');
    if (!can('dev', 'admin', 'content') && !D().gov.api) return V.missing('No access to the details', 'Your administrator allows only registered developers to see the details of an API or MCP server.');
    return i.kind === 'mcp' ? V.mcpPage(P, i, ctx.parts[5]) : i.kind === 'event' ? V.eventPage(P, i, ctx.parts[5]) : V.apiPage(P, i, ctx.parts[5]);
  };

  /* ---------- pages of an MCP server, an API and an event ---------- */
  const crumbTo = P => P.crumbs || [['Home', hub()], [P.title, P.href], [TYPES[P.type].n[1], `${P.href}/${TYPES[P.type].tab}`]];
  const down = () => strip('This artifact is no longer deployed on the Integration Cell, so calls are answered with 404.', 'Critical');
  const schemaTable = (sc, empty) => { const rows = M.schemaRows(sc); return rows.length ? `<table class="dv-tbl dv-sc"><thead><tr><th>Name</th><th>Type</th><th>Description</th></tr></thead><tbody>${rows.map(r => `<tr><td><span style="padding-left:${r.depth}rem"><code>${esc(r.name)}</code>${r.req ? '<em>*</em>' : ''}</span></td><td>${esc(r.type)}</td><td>${esc(r.desc)}${r.enum ? `<div class="muted small">Values: ${r.enum.map(esc).join(', ')}</div>` : ''}</td></tr>`).join('')}</tbody></table>` : `<p class="muted">${empty}</p>`; };
  const acc = (id, open, headHtml, body) => `<details class="dv-acc" data-find="${esc(id)}" data-name="${esc(id)}" ${open ? 'open' : ''}><summary>${headHtml}</summary><div>${body}</div></details>`;
  const urlLine = (url, id) => `<div class="dv-url"><code id="${id}">${esc(url)}</code>${copyBtn(url)}</div>`;
  V.mcpPage = (P, i, tab) => {
    const a = i.a; const d = a ? dataOf(a) : { tools: [], resources: [], prompts: [] }; const tools = M.tools(d); const res = d.resources || []; const pro = d.prompts || []; const url = a ? M.urlOf(a, true) : ''; const au = a ? authOf(a) : { label: '-' };
    const T = [['', 'Overview'], ['tools', `Tools (${tools.length})`], ['resources', `Resources (${res.length})`], ['prompts', `Prompts (${pro.length})`]]; const cur = T.some(x => x[0] === tab) ? tab : '';
    const conf = J({ mcpServers: { [i.name]: { type: 'streamable-http', url, headers: { Authorization: 'Bearer ${ACCESS_TOKEN}' } } } }, null, 2);
    const steps = P.adm ? ['Create a product with this MCP server and publish it: select the server in the tab <b>AI Artifacts</b> of the business system and choose <b>Create Product</b>.', 'The developer of the agent subscribes to the product and gets a token with the credentials of the subscription.'] : au.ext ? [`Subscribe to the product <b>${esc(P.title)}</b> with the client ID that you got from ${esc(au.url || 'the external identity provider')}.`, 'Get an access token from the external identity provider with this client.'] : [`Subscribe to the product <b>${esc(P.title)}</b>. The subscription shows a <b>Token URL</b>, a <b>Key</b> and a <b>Secret</b>.`, 'Send a POST request to the token URL with <code>grant_type=client_credentials</code>, the key as client ID and the secret as client secret. The answer contains the access token.'];
    const body = cur === 'tools' ? `<div class="dv-tb"><h2>Tools</h2><span class="grow"></span>${finder('.dv-main')}</div>${tools.map((t, n) => { const f = M.toolDef(t); return acc(t.name, n === 0, `<code>${esc(t.name)}</code><span>${esc(t.title || '')}</span>`, `<p>${esc(t.desc)}</p><h4>Input</h4>${schemaTable(f.inputSchema, 'The tool needs no input.')}${f.outputSchema ? `<h4>Output</h4>${schemaTable(f.outputSchema, '')}` : ''}`); }).join('') || '<p class="muted">This server has no tools.</p>'}<div class="dv-none" hidden>No matching entries</div>`
      : cur === 'resources' ? `<h2>Resources</h2>${res.map((r, n) => acc(r.name, n === 0, `<code>${esc(r.name)}</code><span>${esc(r.title || '')}</span>`, `<p>${esc(r.desc || '')}</p>${side([['URI', `<code>${esc(r.uri)}</code>`], ['Media Type', esc(r.mime || 'application/json')]]).replace('dv-side', 'dv-side wide')}`)).join('') || '<p class="muted">This server has no resources.</p>'}`
      : cur === 'prompts' ? `<h2>Prompts</h2>${pro.map((x, n) => acc(x.name, n === 0, `<code>${esc(x.name)}</code><span>${esc(x.title || '')}</span>`, `<p>${esc(x.desc || '')}</p><h4>Arguments</h4>${(x.args || []).length ? `<ul>${x.args.map(y => `<li><code>${esc(y.name)}</code>${y.req ? ' (required)' : ''}: ${esc(y.desc || y.title || '')}</li>`).join('')}</ul>` : '<p class="muted">None</p>'}`)).join('') || '<p class="muted">This server has no prompts.</p>'}`
      : `${i.up ? '' : down()}<div class="dv-two"><section><h2>About</h2><p>${esc(i.desc || 'No description')}</p><h2>MCP Server URL</h2>${urlLine(url, 'dhMcpUrl')}<h2>Connect an Agent</h2><ol class="dv-ol">${steps.map(x => `<li>${x}</li>`).join('')}<li>Send the token in the header <code>Authorization: Bearer &lt;token&gt;</code> with every request. Most MCP clients read a configuration like this one:</li></ol><div class="dv-code">${copyBtn(conf)}<pre>${esc(conf)}</pre></div></section>
        ${side([['Version', esc(i.ver)], ['Authentication Provider', au.label], ['Transport', 'Streamable HTTP'], ['Last Modified On', dLong(i.at)]])}</div>`;
    return V.page({ cur: '', title: i.name, icon: 'mcp', crumbs: crumbTo(P), sub: i.desc, tabs: T.map(([k, l]) => [k, l, i.href + (k ? '/' + k : '')]), tab: cur, body });
  };
  // the operations of an API with a form to call them; send(op, url) does the call. State: U().try = { key, op, vals, body, res, sub }
  const fillPath = (path, v) => path.replace(/\{([^}]+)\}/g, (m, k) => (v[k] === undefined || v[k] === '' ? m : encodeURIComponent(v[k])));
  V.reference = (key, ops, o) => {
    const u = U(); const t = u.try && u.try.key === key ? u.try : (u.try = { key, op: '', vals: {}, body: '', res: null, sub: '' });
    const readForm = () => { $$('.dv-try [data-p]').forEach(e => { t.vals[e.dataset.p] = e.value; }); const x = $('#dvTryBody'); if (x) t.body = x.value; const s = $('#dhTryApp'); if (s && s.selectedOption) t.sub = s.selectedOption.value; };
    const open = op => { readForm(); t.op = t.op === op.id ? '' : op.id; t.vals = {}; t.res = null; t.body = op.sample || ''; render(); };
    const run = op => { readForm(); const miss = op.params.find(p => p.req && !t.vals[p.name]); if (miss) { toast(`Enter a value for ${miss.name}`); return; } const q = op.params.filter(p => p.in === 'query' && t.vals[p.name]).map(p => `${encodeURIComponent(p.name).replace(/%24/g, '$')}=${encodeURIComponent(t.vals[p.name])}`).join('&'); t.res = o.send(op, fillPath(op.path, t.vals) + (q ? '?' + q : ''), t); render(); };
    const form1 = op => `<div class="dv-try">${op.desc ? `<p>${esc(op.desc)}</p>` : ''}${op.params.length ? `<table class="dv-tbl"><thead><tr><th>Parameter</th><th>In</th><th>Value</th></tr></thead><tbody>${op.params.map(p => `<tr><td><code>${esc(p.name)}</code>${p.req ? '<em>*</em>' : ''}<div class="muted small">${esc(p.desc || '')}</div></td><td>${esc(p.in)}</td><td><ui5-input data-p="${esc(p.name)}" value="${esc(t.vals[p.name] || '')}" placeholder="${esc(p.ex || p.type || '')}"></ui5-input></td></tr>`).join('')}</tbody></table>` : ''}
      ${/^(POST|PUT|PATCH)$/.test(op.method) ? `<h4>Request Body</h4><textarea id="dvTryBody" class="dv-ta" spellcheck="false">${esc(t.body)}</textarea>` : ''}${o.send ? `<div class="dv-tb">${b('Execute', () => run(op), 'Emphasized', 'id="dhTryExec"')}</div>` : ''}
      ${t.res ? `<p class="dv-req"><b>${esc(op.method)}</b> <code>${esc(t.res.url)}</code></p>${t.res.error && !t.res.status ? strip(esc(t.res.error), 'Negative') : `<div class="dv-st"><span class="c${String(t.res.status)[0]}" id="dhTryStatus">${esc(t.res.status)} ${esc(t.res.reason || '')}</span><span class="muted small">${t.res.ms} ms</span></div><pre class="dv-json" id="dhTryBody">${o.colour(t.res.body)}</pre>`}` : ''}</div>`;
    return ops.map(op => `<div class="dv-op ${t.op === op.id ? 'on' : ''}" data-op="${esc(op.method + ' ' + op.path)}"><button type="button" data-cb="${cb(() => open(op))}">${M.methodTag(op.method)}<code>${esc(op.path)}</code><span>${esc(op.title || '')}</span><ui5-icon name="${t.op === op.id ? 'slim-arrow-up' : 'slim-arrow-down'}"></ui5-icon></button>${t.op === op.id ? form1(op) : ''}</div>`).join('') || '<p class="muted">The specification has no operations.</p>';
  };
  const REASON = { 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 429: 'Too Many Requests', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable' };
  V.asText = x => { if (x === undefined || x === null) return ''; if (typeof x !== 'string') return J(x, null, 2); try { return J(JSON.parse(x), null, 2); } catch (e) { return x; } };
  // JSON with colours for names, texts, numbers and true, false, null
  V.json = x => { const t = V.asText(x); return /^\s*[{[]/.test(t) ? esc(t).replace(/(&quot;(?:\\.|(?!&quot;).)*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g, (m, s, c, w, n) => (s ? (c ? `<span class="k">${s}</span>${c}` : `<span class="s">${s}</span>`) : w ? `<span class="b">${w}</span>` : n ? `<span class="n">${n}</span>` : m)) : esc(t); };
  // a call with the credentials of a subscription: first the token, then the request
  V.callWith = (s, req) => {
    const c = credsOf(s)[0]; const t = AIC.request({ method: 'POST', url: M.tokenUrl(), headers: { authorization: 'Basic ' + btoa(`${c.key}:${c.secret}`), 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials', via: 'developer hub' });
    if (t.status !== 200) return { url: M.tokenUrl(), status: t.status, reason: REASON[t.status], ms: t.ms || 0, body: t.body };
    const r = AIC.request(Object.assign({ via: 'developer hub' }, req, { headers: Object.assign({ authorization: 'Bearer ' + t.body.access_token }, req.headers) }));
    return { url: req.url, status: r.status, reason: REASON[r.status] || '', ms: r.ms || 0, body: r.body, error: r.error };
  };
  const opList = spec => IS.opsOf(spec).map(x => { const pr = (x.inputSchema || {}).properties || {}; const req = (x.inputSchema || {}).required || []; const bodyP = Object.keys(pr).filter(k => x.where[k] === 'body');
    const ex = p => (p.example !== undefined ? p.example : p.default !== undefined ? p.default : p.enum ? p.enum[0] : p.type === 'integer' || p.type === 'number' ? 1 : p.type === 'boolean' ? true : p.type === 'array' ? [] : p.type === 'object' ? {} : '');
    return { id: x.name, method: x.method, path: x.path, title: x.title, desc: x.desc, params: Object.keys(pr).filter(k => ['path', 'query', 'header'].includes(x.where[k])).map(k => ({ name: k, in: x.where[k], req: req.includes(k), desc: pr[k].description, type: pr[k].type, ex: pr[k].example })), sample: bodyP.length ? J(Object.fromEntries(bodyP.filter(k => req.includes(k) || bodyP.length < 5).map(k => [k, ex(pr[k])])), null, 2) : '' }; });
  const specText = spec => (typeof spec === 'string' ? spec : J(spec, null, 2));
  V.specOf = spec => { try { return typeof spec === 'string' ? IS.yaml(spec) : spec; } catch (e) { return null; } };
  V.apiPage = (P, i, tab) => {
    const a = i.a; const x = i.x; const spec = a ? dataOf(a).spec : x ? x.spec : null; const o = spec ? V.specOf(spec) : null; const d = a ? dataOf(a) : {}; const url = a ? M.urlOf(a, true) : ((((o || {}).servers || [])[0] || {}).url || ''); const au = a ? authOf(a) : null; const cur = tab === 'reference' ? 'reference' : '';
    const file = i.name.replace(/\W+/g, '_'); const save1 = kind => { DAI.download(`${file}.${kind}`, kind === 'yaml' ? IS.yamlOut(o) : J(o, null, 2), kind === 'yaml' ? 'application/yaml' : 'application/json'); emit('dh-spec', { name: i.name, kind }); };
    const edmx = x && /\.edmx$/i.test(x.fname || ''); const subs = mySubs().filter(s => has(s, P) && M.subStatus(s) === 'Active' && credsOf(s)[0].secret);
    const send = a && !au.ext && !P.adm ? (op, path, t) => { const s = subs.find(y => y.id === t.sub) || subs[0]; const head2 = {}; op.params.filter(p => p.in === 'header' && t.vals[p.name]).forEach(p => { head2[p.name] = t.vals[p.name]; }); if (/^(POST|PUT|PATCH)$/.test(op.method)) head2['content-type'] = 'application/json'; const req = { method: op.method, url: url + path, headers: head2, body: t.body || '' };
      const r = s ? V.callWith(s, req) : (() => { const r0 = AIC.request(Object.assign({ via: 'developer hub' }, req)); return { url: req.url, status: r0.status, reason: REASON[r0.status] || '', ms: r0.ms || 0, body: r0.body, error: r0.error }; })(); emit('dh-try', { api: i.name, status: r.status, sub: s ? s.name : '' }); return r; } : null;
    const body = cur === 'reference' ? `<div class="dv-tb"><h2>API Reference</h2><span class="grow"></span>${send ? `<ui5-label show-colon>Subscription</ui5-label><ui5-select id="dhTryApp">${subs.map(s => `<ui5-option value="${s.id}" ${(U().try || {}).sub === s.id ? 'selected' : ''}>${esc(s.name)}</ui5-option>`).join('') || '<ui5-option value="">None</ui5-option>'}</ui5-select>` : ''}</div>${send ? `<p class="dv-lead">${subs.length ? 'The hub gets a token with the credentials of the subscription and sends it with each call.' : 'Subscribe to the product first: without a subscription the calls are answered with 401.'}</p>` : x ? '<p class="dv-lead">This API runs outside of SAP Integration Suite, so you call it from your own client.</p>' : ''}${V.reference(P.key + i.id, o ? opList(o) : [], { send, colour: V.json })}`
      : `${i.up ? '' : down()}<div class="dv-two"><section><h2>About</h2>${x && x.desc__html ? `<div class="dv-rich">${x.desc__html}</div>` : `<p>${esc((x && x.desc) || i.desc || 'No description')}</p>`}${url ? `<h2>${a ? 'API URL' : 'Server'}</h2>${urlLine(url, 'dhApiUrl')}` : ''}<h2>API Specification</h2><p class="dv-lead">${edmx ? 'OData metadata document (EDMX)' : `OpenAPI ${esc((o || {}).openapi || '')}`}</p>
        ${edmx ? b('Download EDMX', () => DAI.download(x.fname, x.spec, 'application/xml'), 'Transparent', 'icon="download"') : `<ui5-button design="Transparent" icon="download" end-icon="slim-arrow-down" id="dhSpec" data-cb="${cb(el => showMenu(el, [{ label: 'Download JSON', fn: () => save1('json') }, { label: 'Download YAML', fn: () => save1('yaml') }, { label: 'Copy JSON', fn: () => copy(specText(o)) }]))}">Download Specification</ui5-button>`}</section>
        ${side([['Version', esc(i.ver)], a ? ['State', esc(d.state || 'Active')] : null, au ? ['Authentication Provider', au.label] : ['Managed By', 'External gateway'], a ? ['Service Type', esc(d.stype || 'REST')] : null, ['Last Modified On', dLong(i.at)]])}</div>`;
    return V.page({ cur: '', title: i.name, icon: 'api', crumbs: crumbTo(P), sub: i.desc, tabs: [['', 'Overview', i.href], ['reference', 'API Reference', i.href + '/reference']], tab: cur, body });
  };
  V.eventPage = (P, i, tab) => {
    const o = V.specOf(i.x.spec) || {}; const cur = tab === 'channels' ? 'channels' : ''; const deref = x => (x && x.$ref ? x.$ref.replace(/^#\//, '').split('/').reduce((y, k) => (y || {})[k.replace(/~1/g, '/')], o) || {} : x || {});
    const ch = Object.entries(o.channels || {}).flatMap(([name, c]) => ['subscribe', 'publish'].filter(k => c[k]).map(k => { const m = deref(c[k].message); return { name, k, sum: c[k].summary || c.description || '', msg: m.name || m.title || 'Message', payload: deref(m.payload) }; }));
    const server = Object.values(o.servers || {})[0];
    const body = cur ? `<div class="dv-tb"><h2>Channels (${ch.length})</h2><span class="grow"></span>${finder('.dv-main', 'Search by Channel')}</div>${ch.map((c, n) => acc(c.name, n === 0, `<span class="dv-ek">${c.k === 'subscribe' ? 'SUB' : 'PUB'}</span><code>${esc(c.name)}</code><span>${esc(c.sum)}</span>`, `<h4>${esc(c.msg)}: Payload</h4>${schemaTable(c.payload, 'The message has no payload.')}`)).join('') || '<p class="muted">The specification has no channels.</p>'}<div class="dv-none" hidden>No matching entries</div>`
      : `<div class="dv-two"><section><h2>About</h2>${i.x.desc__html ? `<div class="dv-rich">${i.x.desc__html}</div>` : `<p>${esc(i.x.desc || i.desc || 'No description')}</p>`}${server ? `<h2>Broker</h2>${urlLine(server.url, 'dhBroker')}` : ''}<h2>AsyncAPI Specification</h2>${b('Download JSON', () => { DAI.download(i.name.replace(/\W+/g, '_') + '.json', J(o, null, 2), 'application/json'); emit('dh-spec', { name: i.name, kind: 'asyncapi' }); }, 'Transparent', 'icon="download" id="dhSpec"')}</section>${side([['Version', esc(i.ver)], ['AsyncAPI', esc(o.asyncapi || '')], ['Channels', String(ch.length)], ['Last Modified On', dLong(i.at)]])}</div>`;
    return V.page({ cur: '', title: i.name, icon: 'event', crumbs: crumbTo(P), sub: i.desc, tabs: [['', 'Overview', i.href], ['channels', 'Channels', i.href + '/channels']], tab: cur, body });
  };

  /* ---------- subscriptions: create, extend, change ---------- */
  const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; const rnd = n => Array.from({ length: n }, () => ALNUM[Math.floor(Math.random() * ALNUM.length)]).join('');
  const external = V.external = () => D().gov.sub !== 'Auto Approval'; const SPI = V.SPI = 'DeveloperHub_Governance_SPI'; const spiDest = V.spiDest = () => ((IS.access().sa || {}).dests || []).find(d => d.name === SPI);
  const freeName = (v, s) => (D().subs.some(x => x !== s && x.name === v) ? 'A subscription with this name exists.' : '');
  // the user who gets the subscription: a list of the registered users
  V.pickUser = (title, done, except) => {
    const { d, close } = dialogShell(title); const list = V.people().filter(u => u.email !== except);
    d.innerHTML = `<div class="dlg-content"><div class="dv-tb">${finder('#dvUsers', 'Search by Name or User ID')}</div>${table('dvUsers', ['Name', 'User ID'], list.map(u => `<tr class="pick" tabindex="0" data-find="${esc(V.nameOf(u.email) + ' ' + u.email)}" data-user="${esc(u.email)}" data-cb="${cb(() => { close(); done(u.email); })}"><td>${esc(V.nameOf(u.email))}</td><td>${esc(u.email)}</td></tr>`), 'There is no other registered user. Add one in Admin Center › Users.')}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" data-cb="${cb(close)}">Cancel</ui5-button></div>`;
  };
  const urlOk = v => (!v || /^https?:\/\/\S+$/.test(v) ? '' : 'Enter an address that starts with https://');
  const textFields = s => [{ name: 'name', label: 'Name', req: true, validate: v => freeName(v, s) }, { name: 'short', label: 'Short Text' }, { name: 'desc', label: 'Description', type: 'rich' }, { name: 'cbUrl', label: 'Callback URL', validate: urlOk, hint: 'Optional. The address that receives an authorization code for this subscription. It is not needed for client credentials.' }];
  const clientField = { name: 'cid', label: 'Client ID', req: true, hint: 'The product uses an external identity provider. Enter the client ID that you registered there.' };
  const forWhom = [{ name: 'behalf', label: 'Create this subscription on behalf of someone else', type: 'checkbox', show: () => can('admin') }, { name: 'dev', label: 'User ID', type: 'help', req: true, show: v => can('admin') && v.behalf, pick: (v, set) => V.pickUser('Select User', m => set({ dev: m })) }];
  const takeMe = { name: 'take', label: 'Take me to this new subscription now', type: 'checkbox', value: true, noReview: true };
  // returns an error text or the new subscription; list: products of one source
  function addSub(kind, list, v) {
    if (external() && !spiDest()) return `The request can't be sent for approval: the destination ${SPI} is missing in the subaccount ${IS.access().sa.name}. An administrator creates it in the cockpit, or sets the approval back to Auto Approval in Governance Settings.`;
    const c = list[0].extAuth ? { id: 'c' + uid(), key: v.cid.trim(), secret: '', at: now(), ext: true } : M.newCred();
    if (v.own && v.key) Object.assign(c, { key: v.key.trim(), secret: v.secret.trim() });
    const s = { id: uid(), kind, name: v.name.trim(), short: v.short || '', desc: v.desc || '', desc__html: v.desc__html || '', cbUrl: v.cbUrl || '', dev: v.behalf && v.dev ? v.dev : IS.me(), by: IS.me(), status: external() ? 'Pending Approval' : 'Provisioning', t: tnow(), at: now(), modAt: now() };
    if (list[0].src === 'apim') Object.assign(s, { id: uid('app'), prod: null, apimProd: list[0].id, apimProds: list.map(P => P.id), key: v.own ? c.key : rnd(32), secret: v.own ? c.secret : rnd(16), status: external() ? 'Pending Approval' : 'Active' });
    else Object.assign(s, { prod: list[0].id, prods: list.map(P => P.id), creds: [c], key: c.key, secret: c.secret });
    D().subs.push(s); if (s.apimProd) emit('ap-app', { act: 'create', name: s.name, products: s.apimProds }); emit('dh-sub', { act: 'create', name: s.name, kind, product: list[0].name, products: list.map(P => P.name), dev: s.dev, status: s.status }); return s;
  }
  const created = (s, take) => { commit(external() ? 'Subscription sent for approval' : 'Subscription created'); if (take) go(hub('workspace', s.id)); else render(); };
  V.subscribe = (P, kind) => form({ title: `Create New Subscription for ${kind}`, size: 'wide', cls: 'dv-dlg', submit: external() ? 'Submit for Approval' : 'Create', html: strip('Once the subscription is created, you can add additional products to this subscription.'),
    fields: [{ name: 'prod', label: 'Product', type: 'readonly', value: P.title }, ...textFields().slice(0, 1), ...(P.extAuth ? [clientField] : []), ...textFields().slice(1), ...forWhom, takeMe], onSubmit: v => { const s = addSub(kind, [P], v); if (typeof s === 'string') return s; created(s, v.take); } });
  const joinable = (P, kind) => mySubs().filter(s => s.kind === kind && !has(s, P) && !!s.apimProd === (P.src === 'apim') && s.status === 'Active' && !!P.extAuth === !!credsOf(s)[0].ext);
  const join = (s, P) => { if (P.src === 'apim') s.apimProds = (s.apimProds || [s.apimProd]).concat(P.id); else s.prods = (s.prods || [s.prod]).concat(P.id); s.modAt = now(); if (P.src === 'apim') emit('ap-app', { act: 'add-product', name: s.name, product: P.id }); emit('dh-sub', { act: 'add-product', name: s.name, kind: s.kind, product: P.name }); };
  V.addToSub = (P, kind) => { const list = joinable(P, kind); const what = kind === 'Agent' ? 'agent' : 'application';
    if (!list.length) { infoDlg(`Add To Existing Subscription for ${kind}`, `<p>There is no active subscription of an ${what} that can take this product. Create a new subscription instead.</p>`); return; }
    form({ title: `Add To Existing Subscription for ${kind}`, cls: 'dv-dlg', submit: 'Add', fields: [{ name: 'prod', label: 'Product', type: 'readonly', value: P.title }, { name: 'sub', label: kind, type: 'select', req: true, options: list.map(s => ({ v: s.id, l: s.name })) }], onSubmit: v => { const s = list.find(x => x.id === v.sub); join(s, P); commit(`${P.title} was added to ${s.name}`); go(hub('workspace', s.id, 'products')); } }); };
  // My Workspace › Create: the wizard starts with the products
  V.createWizard = kind => {
    const agent = kind === 'Agent'; const all = V.catalog().filter(P => P.open); const ofType = v => all.filter(P => P.type === (agent ? 'AI' : v.type)); const chosen = v => (v.prods || []).map(byKey).filter(Boolean);
    const classic = v => chosen(v).some(P => P.src === 'apim');
    form({ title: `Create Subscription for ${agent ? 'an Agent' : 'an Application'}`, size: 'wide', cls: 'dv-dlg', wizard: true, nextLabel: 'Next', submit: external() ? 'Submit for Approval' : 'Save', values: { type: agent ? 'AI' : 'API' },
      steps: [...(agent ? [] : [{ title: 'Application Type', fields: [{ name: 'type', label: 'What does the application use?', type: 'radio', options: [{ v: 'API', l: 'API', d: 'The application sends requests to APIs.' }, { v: 'EVENT', l: 'Event', d: 'The application reacts to events.' }] }] }]),
        { title: 'Products', html: v => (ofType(v).length ? '' : strip(`There are no published ${agent ? 'products with MCP servers' : v.type === 'EVENT' ? 'event products' : 'API products'} you can subscribe to.`, 'Critical')),
          fields: [{ name: 'prods', label: 'Products', type: 'checks', req: true, options: v => ofType(v).map(P => ({ v: P.key, l: P.title, d: [count(P), P.src === 'apim' ? 'Classic API Management' : P.extAuth ? 'External OAuth' : '', P.short].filter(Boolean).join(' · ') })), validate: (x, v) => { const l = chosen(v); return new Set(l.map(P => P.src)).size > 1 ? 'Products of classic API Management and of the Integration Cell need separate subscriptions.' : new Set(l.map(P => (P.extAuth ? P.extAuth.url : ''))).size > 1 ? 'Products with different authentication providers need separate subscriptions.' : ''; } }] },
        { title: 'Subscription Details', fields: [textFields()[0], Object.assign({}, clientField, { show: v => chosen(v).some(P => P.extAuth) }), ...textFields().slice(1), ...forWhom, { name: 'own', label: 'I already have the key and secret', type: 'checkbox', show: v => can('admin') && classic(v) }, { name: 'key', label: 'Key', req: true, show: v => v.own && classic(v), hint: 'Use made-up values here, never the key of a real application.' }, { name: 'secret', label: 'Secret', type: 'password', req: true, show: v => v.own && classic(v) }, takeMe] },
        { title: 'Review', review: true }],
      onChange: (v, n) => { if (n === 'type') v.prods = []; }, onSubmit: v => { const s = addSub(kind, chosen(v), v); if (typeof s === 'string') return s; created(s, v.take); } });
  };

  /* ---------- My Workspace ---------- */
  const callsOf = s => (s.apimProd && IS.dhCalls ? IS.dhCalls(s).length : null);
  const unavailable = '<span class="dv-un" title="Calls through the Integration Cell are not counted here. See Analyze in SAP Integration Suite.">Unavailable</span>';
  const wsTabs = () => [['', 'Subscriptions', hub('workspace')], ...(IS.active('apim') ? [['costs', 'Costs', hub('workspace', 'costs')], ['performance', 'Performance Analytics', hub('workspace', 'performance')], ['errors', 'Error Analytics', hub('workspace', 'errors')]] : [])];
  function remove(s, after) {
    const text = s.kind === 'Agent' ? 'The agent loses access to all products of this subscription at once.' : 'The application loses access to all products of this subscription at once.';
    confirmDlg('Delete Subscription', `Delete ${esc(s.name)}? ${text}`, () => { D().subs = D().subs.filter(x => x !== s); Object.entries(D().tokens).forEach(([k, t]) => { if (t.sub === s.id) delete D().tokens[k]; }); if (s.apimProd) emit('ap-app', { act: 'delete', name: s.name }); emit('dh-sub', { act: 'delete', name: s.name, kind: s.kind }); commit('Subscription deleted'); if (after) after(); }, 'Delete', true);
  }
  const wsHead = (tab, body, note) => V.page({ cur: 'ws', title: 'My Workspace', sub: 'View your subscriptions, costs and analyze reports', tabs: wsTabs(), tab, mcls: 'mid', note, body });
  function workspace() {
    const all = mySubs(); const apps = all.filter(s => s.kind !== 'Agent'); const agents = all.filter(s => s.kind === 'Agent'); const seg = U().seg || (apps.length && !agents.length ? 'Application' : 'Agent'); const list = seg === 'Agent' ? agents : apps; const by = U().sort.wsBy || 'name'; const what = seg === 'Agent' ? 'Agent' : 'Application';
    const segBtn = (k, l, n) => `<button type="button" class="${seg === k ? 'on' : ''}" id="dhWs-${l}" data-cb="${cb(() => { U().seg = k; render(); })}">${l} (${n})</button>`;
    const rows = list.map(s => { const n = callsOf(s); const st = M.subStatus(s); return `<tr data-find="${esc(by === 'name' ? s.name : s.dev || IS.me())}"><td><a href="${hub('workspace', s.id)}">${esc(s.name)}</a>${st === 'Active' ? '' : ` <ui5-tag design="${st === 'Pending Approval' ? 'Critical' : 'Information'}">${esc(st)}</ui5-tag>`}</td><td>${subType(s)}</td><td>${esc(s.dev || IS.me())}</td><td class="num">${n === null ? unavailable : n}</td><td class="act"><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-del="${esc(s.name)}" data-cb="${cb(() => remove(s, render))}"></ui5-button></td></tr>`; });
    return wsHead('', `<div class="dv-tb"><span class="dv-seg" id="dhWsSeg">${segBtn('Application', 'Applications', apps.length)}${segBtn('Agent', 'Agents', agents.length)}</span><span class="grow"></span>${pickOne('Search by:', by === 'name' ? `${what} Name` : 'Developer', [`${what} Name`, 'Developer'], o => { U().sort.wsBy = o === 'Developer' ? 'dev' : 'name'; render(); })}${finder('#dhSubs', by === 'name' ? 'Search by Name' : 'Search by Developer')}
      ${b('Refresh', () => { M.tick(); render(); }, 'Transparent', 'id="dhWsRefresh"')}<ui5-icon class="dv-i" name="message-information" tooltip="Creating a subscription, new credentials and a change of the owner take a moment. Refresh the list to see the result." show-tooltip></ui5-icon>
      <ui5-button design="Emphasized" id="dhWsCreate" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Subscription for an Application', fn: () => V.createWizard('Application') }, { label: 'Subscription for an Agent', fn: () => V.createWizard('Agent') }]))}">Create</ui5-button></div>
      <p class="dv-lead">List of product subscriptions used by ${seg === 'Agent' ? 'agents' : 'applications'}</p>${table('dhSubs', [{ h: 'Name', w: '39%' }, { h: 'Type', w: '20%' }, 'Developer', { h: 'Total Calls', cls: 'num' }, { h: 'Actions', cls: 'act' }], rows, `There are no subscriptions of ${seg === 'Agent' ? 'agents' : 'applications'}. Choose Create, or subscribe on the page of a product.`)}`,
    'A <b>subscription</b> gives one application or one agent access to the products it contains. It has its own <b>key</b> and <b>secret</b>, so you can limit, analyze or block each consumer separately. Use one subscription for each agent, never one for all.');
  }
  V.routes.workspace = (ctx, id, tab) => {
    if (!can('dev', 'admin')) return V.missing('No access to My Workspace', 'You need the role collection AuthGroup.API.ApplicationDeveloper.', 'ws'); if (!id) return workspace();
    if (['costs', 'performance', 'errors'].includes(id) && IS.active('apim') && IS.dhReport) return wsHead(id, IS.dhReport(id));
    const s = D().subs.find(x => x.id === id); return s && mySubs().includes(s) ? V.subPage(s, tab) : V.missing('Subscription not found', 'It may have been deleted, or it belongs to another developer.', 'ws');
  };

  /* ---------- page of a subscription ---------- */
  const stars = '*'.repeat(25);
  const secret = (label, id, value, show, what) => `<div class="dv-cv"><span>${label}:</span><div><code id="${id}" data-value="${esc(value)}">${show ? esc(value) : stars}</code>${copyBtn(value, what || label)}</div></div>`;
  function newCredential(s) {
    if (credsOf(s).length > 1) { infoDlg('Generate Credential', '<p>A subscription can have at most two active credentials. Delete the one that is no longer used first.</p>'); return; }
    confirmDlg('Generate Credential', `Generate a second credential for ${esc(s.name)}? Both credentials stay valid, so you can change your client without a break and delete the old credential afterwards.`, () => { s.creds = credsOf(s).slice(); s.job = { act: 'add', t: tnow(), cred: M.newCred() }; emit('dh-cred', { what: 'generate', sub: s.name }); commit('The credential is being generated'); render(); }, 'Generate');
  }
  function dropCredential(s, c) {
    if (credsOf(s).length < 2) { infoDlg('Delete Credential', '<p>This is the only active credential of the subscription, so it can\'t be deleted. Generate a second one first.</p>'); return; }
    confirmDlg('Delete Credential', 'Delete this credential? Clients that still use it can no longer get a token.', () => { s.job = { act: 'delete', t: tnow(), id: c.id }; emit('dh-cred', { what: 'delete', sub: s.name }); commit('The credential is being deleted'); render(); }, 'Delete', true);
  }
  const regenerate = s => confirmDlg('Regenerate Credential', 'Regenerate the key and the secret? The old ones are invalid at once.', () => { s.job = { act: 'renew', t: tnow(), key: rnd(32), secret: rnd(16) }; emit('dh-cred', { what: 'regenerate', sub: s.name }); commit('The credential is being regenerated'); render(); }, 'Confirm', true);
  const JOB = { add: 'A credential is being generated.', delete: 'The credential is being deleted.', renew: 'The credential is being regenerated.', owner: 'The owner is being changed. The subscription can\'t be used in the meantime.' };
  const refreshLink = (text, id) => `<ui5-message-strip class="dv-strip" design="Information" hide-close-button>${text} <a id="${id}" role="button" tabindex="0" data-cb="${cb(() => { M.tick(); render(); })}">Refresh</a></ui5-message-strip>`;
  function credentials(s) {
    const show = !!U().eye[s.id]; const list = credsOf(s); const classic = !!s.apimProd; const ext = !classic && list[0].ext; const eye = `<ui5-button design="Transparent" id="dhEye" icon="${show ? 'hide' : 'show'}" tooltip="${show ? 'Hide Credentials' : 'Show Credentials'}" data-cb="${cb(() => { U().eye[s.id] = !show; render(); })}"></ui5-button>`;
    const head2 = `<div class="dv-chd"><h2>Credentials</h2><span class="grow"></span>${classic ? (show ? b('Regenerate', () => regenerate(s), 'Transparent', 'id="dhRegen"') : '') : ext ? '' : `<ui5-button design="Transparent" id="dhCredAdd" icon="add" tooltip="Generate Credential" data-cb="${cb(() => newCredential(s))}"></ui5-button>`}${eye}</div>`;
    if (classic) return head2 + secret('Key', 'dhAppKey', s.key, show, 'Application Key') + secret('Secret', 'dhAppSecret', s.secret, show, 'Application Secret') + `<p class="dv-lead">Send the key in the header that the API proxy expects (the policy template for Verify API Key uses <code>APIKey</code>), or exchange key and secret for a token where the proxy uses OAuth 2.0.</p>`;
    if (ext) return head2 + secret('Client ID', 'dhKey', list[0].key, show) + '<p class="dv-lead">The external identity provider issues the tokens. Get one there with this client ID; the hub knows no secret for it.</p>';
    return `${head2}${secret('Token URL', 'dhTokUrl', M.tokenUrl(), show)}${list.map((c, n) => `${list.length > 1 ? `<div class="dv-cn"><b>Credential ${n + 1}</b><span class="muted small">created on ${dLong(c.at || s.at)}</span><span class="grow"></span><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cred="${n + 1}" data-cb="${cb(() => dropCredential(s, c))}"></ui5-button></div>` : ''}${secret('Key', 'dhKey' + (n || ''), c.key, show)}${secret('Secret', 'dhSecret' + (n || ''), c.secret, show)}`).join('')}`;
  }
  const editDetails = s => form({ title: 'Edit Details', size: 'wide', cls: 'dv-dlg', submit: 'Save', values: { name: s.name, short: s.short, desc: s.desc, desc__html: s.desc__html || '', cbUrl: s.cbUrl || '' }, fields: textFields(s), onSubmit: v => { Object.assign(s, { name: v.name.trim(), short: v.short, desc: v.desc, desc__html: v.desc__html, cbUrl: v.cbUrl, modAt: now() }); emit('dh-sub', { act: 'edit', name: s.name, kind: s.kind }); commit('Subscription saved'); } });
  const changeOwner = s => form({ title: 'Change Owner', cls: 'dv-dlg', submit: 'Save', fields: [{ name: 'now', label: 'Current Owner', type: 'readonly', value: s.dev || IS.me() }, { name: 'dev', label: 'New Owner', type: 'help', req: true, pick: (v, set) => V.pickUser('Select New Owner', m => set({ dev: m }), s.dev || IS.me()), hint: 'A registered user. The credentials stay the same, so the new owner should replace them soon.' }],
    onSubmit: v => { s.job = { act: 'owner', t: tnow(), to: v.dev }; emit('dh-sub', { act: 'owner', name: s.name, kind: s.kind, to: v.dev }); commit('The change of the owner has started'); } });
  function addProduct(s) {
    const kind = s.kind; const list = V.catalog().filter(P => P.open && !has(s, P) && (P.src === 'apim') === !!s.apimProd && P.type === subType(s) && !!P.extAuth === !!credsOf(s)[0].ext); if (!list.length) { infoDlg('Add Products', `<p>There is no other published product this ${kind === 'Agent' ? 'agent' : 'application'} could use.</p>`); return; }
    form({ title: 'Add Products', cls: 'dv-dlg', submit: 'Add', fields: [{ name: 'p', label: 'Products', type: 'checks', req: true, options: list.map(P => ({ v: P.key, l: P.title, d: `${count(P)}${P.short ? ' · ' + P.short : ''}` })) }], onSubmit: v => { v.p.map(byKey).forEach(P => join(s, P)); commit(plural2(v.p.length, ['product', 'products']) + ' added'); } });
  }
  const leave = (s, P) => { if (subProds(s).length < 2) { infoDlg('Remove Product', '<p>A subscription needs at least one product. Delete the subscription if it is no longer used.</p>'); return; }
    confirmDlg('Remove Product', `Remove ${esc(P.title)} from ${esc(s.name)}?`, () => { if (s.apimProd) { s.apimProds = s.apimProds.filter(n => n !== P.id); s.apimProd = s.apimProds[0]; } else { s.prods = (s.prods || [s.prod]).filter(x => x !== P.id); s.prod = s.prods[0]; } s.modAt = now(); emit('dh-sub', { act: 'remove-product', name: s.name, kind: s.kind, product: P.name }); commit('Product removed'); }, 'Remove', true); };
  V.subPage = (s, tab) => {
    const st = M.subStatus(s); const agent = s.kind === 'Agent'; const prods = subProds(s); const cur = tab === 'products' ? 'products' : tab === 'analytics' && s.apimProd ? 'analytics' : ''; const base = hub('workspace', s.id); const n = callsOf(s); const html = htmlOf(s.desc__html, s.desc || s.short);
    const wait = st === 'Provisioning' ? refreshLink('The credentials of the subscription are being created.', 'dhSubRefresh') : st === 'Pending Approval' ? `<ui5-message-strip class="dv-strip" design="Critical" hide-close-button>The request waits for a decision outside of the Developer Hub. In this practice landscape you can answer for the external approver: <a id="dvApprove" role="button" tabindex="0" data-cb="${cb(() => { s.status = 'Active'; emit('dh-sub', { act: 'approve', name: s.name, kind: s.kind }); emit('dh-sub', { act: 'active', name: s.name, kind: s.kind }); commit('Approved. The developer gets an e-mail with a link to the subscription.'); })}">Approve</a> · <a id="dvReject" role="button" tabindex="0" data-cb="${cb(() => { D().subs = D().subs.filter(x => x !== s); emit('dh-sub', { act: 'reject', name: s.name, kind: s.kind }); commit('Rejected. The developer gets an e-mail and the subscription is removed.'); go(hub('workspace')); })}">Reject</a></ui5-message-strip>` : '';
    const over = () => `${wait}${s.job ? refreshLink(JOB[s.job.act], 'dhCredRefresh') : ''}<div class="dv-tb end"><span class="grow"></span>${b('Edit Details', () => editDetails(s), 'Emphasized', 'id="dhEdit"')}</div><div class="dv-two"><section>${html ? `<h2>About</h2><div class="dv-rich">${html}</div>` : ''}${st === 'Active' || s.job ? credentials(s) : ''}${s.cbUrl ? `<h2>Callback URL</h2><p><code>${esc(s.cbUrl)}</code></p>` : ''}</section>
      ${side([['Created By', esc(s.by || s.dev || IS.me())], ['Created On', dLong(s.at)], ['Calls this month', n === null ? unavailable : String(n)], ['Last Modified On', dLong(s.modAt || s.at)], ['Status', esc(st), 'dhSubSt'], (s.dev || IS.me()) !== (s.by || IS.me()) ? ['Owner', esc(s.dev)] : null])}</div>`;
    const list = () => `<div class="dv-tb"><h2>Products (${prods.length})</h2><span class="grow"></span>${finder('#dhAppProds')}${st === 'Active' ? b('Add Products', () => addProduct(s), 'Emphasized', 'id="dhAppAddProd"') : ''}</div>${table('dhAppProds', ['Name', TYPES[subType(s)].n[1], 'URL', { h: 'Actions', cls: 'act' }], prods.map(P => `<tr data-find="${esc(P.title)}"><td><a href="${P.href}">${esc(P.title)}</a></td><td>${P.items.map(i => `<a href="${i.href}">${esc(i.name)}</a>`).join('<br>')}</td><td>${P.items.map(i => { const url = i.a ? M.urlOf(i.a, true) : i.p ? IS.apiUrl(i.p) : ''; return url ? `<span class="dv-url sm"><code>${esc(url)}</code>${copyBtn(url)}</span>` : '-'; }).join('')}</td><td class="act"><ui5-button design="Transparent" icon="delete" tooltip="Remove" data-cb="${cb(() => leave(s, P))}"></ui5-button></td></tr>`), 'The products of this subscription were removed from the catalog.')}`;
    const note = cur === 'products' ? 'Here you find the address of every MCP server or API that the credentials of this subscription open.' : s.apimProd ? '' : 'Exchange <b>Key</b> and <b>Secret</b> for an access token at the <b>Token URL</b> (OAuth 2.0 client credentials) and send the token with each request. A token is valid for one hour. To replace a credential without a break: generate a second one, change the client, then delete the old one.';
    const own = (s.dev || IS.me()) === IS.me(); return V.page({ cur: 'ws', title: s.name, icon: agent ? 'agent' : 'app', sub: s.short, acts: (can('admin') || own) && st === 'Active' && !s.job ? b('Change Owner', () => changeOwner(s), 'Transparent', 'id="dhOwner"') + b('Delete', () => remove(s, () => go(hub('workspace'))), 'Transparent', 'id="dhDelete"') : b('Delete', () => remove(s, () => go(hub('workspace'))), 'Transparent', 'id="dhDelete"'),
      tabs: [['', 'Overview', base], ['products', 'Products', base + '/products'], ...(s.apimProd ? [['analytics', 'Analytics', base + '/analytics']] : [])], tab: cur, note, body: cur === 'products' ? list() : cur === 'analytics' ? IS.dhReport('app', s) : over() });
  };

  /* ---------- Test Environment ---------- */
  V.routes.test = () => {
    if (!can('dev')) return V.missing('No access to the Test Environment', 'You need the role collection AuthGroup.API.ApplicationDeveloper.', 'test'); const list = []; const add = x => { if (!list.some(y => y.name === x.name)) list.push(x); };
    V.catalog().filter(P => P.type === 'API').forEach(P => P.items.filter(i => i.a || i.p).forEach(i => { if (i.p) { add(i.p); return; } const d = dataOf(i.a); const res = {}; IS.opsOf(d.spec).forEach(o => { (res[o.path] = res[o.path] || { id: o.path, path: o.path, methods: [] }).methods.push(o.method); }); add({ name: i.name, title: i.name, base: M.pathOf(d), url: M.urlOf(i.a, true), status: i.up ? 'Deployed' : 'Undeployed', stype: 'REST', res: Object.values(res), cell: true }); }));
    const c = IS.apConsole ? IS.apConsole(list, { hub: true }) : { html: '', after: null };
    return V.page({ cur: 'test', title: 'Test Environment', sub: 'Test the runtime behavior of the APIs in the catalog', mcls: 'full', note: 'The console sends real calls to the APIs of the published products. An API of the Integration Cell needs a token of a subscription in the header <b>Authorization</b>; an API proxy with Verify API Key needs the <b>key</b> of an application.', body: list.length ? c.html : none('NoData', 'There are no APIs to test', 'The list shows the APIs of the published products.') }, list.length ? c.after : null);
  };

  /* ---------- people without a role: registration ---------- */
  const COUNTRIES = ['Australia', 'Austria', 'Brazil', 'Canada', 'China', 'France', 'Germany', 'India', 'Ireland', 'Italy', 'Japan', 'Mexico', 'Netherlands', 'Singapore', 'South Africa', 'Spain', 'Sweden', 'Switzerland', 'United Arab Emirates', 'United Kingdom', 'United States'];
  const register = () => { const [first, ...rest] = String(S.me.name).split(' '); form({ title: 'Register', cls: 'dv-dlg', submit: 'OK', values: { first, last: rest.join(' ') || 'User', mail: S.me.email }, fields: [{ name: 'first', label: 'First Name', req: true }, { name: 'last', label: 'Last Name', req: true }, { name: 'mail', label: 'E-Mail', type: 'readonly' }, { name: 'land', label: 'Country/Region', type: 'select', req: true, options: COUNTRIES }, { name: 'why', label: 'Reason', type: 'textarea', rows: 3, req: true }],
    onSubmit: v => { const q = D().users; q.reqs = (q.reqs || []).filter(r => r.mail !== v.mail).concat({ id: uid(), first: v.first, last: v.last, mail: v.mail, land: v.land, why: v.why, at: now() }); emit('dh-register', { mail: v.mail }); commit('Your request was sent to the administrator'); } }); };
  V.welcome = () => { const wait = (D().users.reqs || []).some(r => r.mail === S.me.email); const sa = IS.access().sa;
    return V.page({ cur: 'home', title: V.site().title, sub: V.site().sub, body: none('BeforeSearch', wait ? 'Your request is being checked' : 'Register to use the Developer Hub', wait ? 'You get an e-mail as soon as an administrator accepts it.' : 'Registered developers can search the catalog, subscribe to products and test APIs.', wait ? '' : b('Register', register, 'Emphasized', 'id="dvRegister"')) + learn(`Your user has no role collection of the Developer Hub. You are also the administrator of this practice landscape: assign <b>${RC.dev}</b> to your user in the cockpit, <a href="#/cockpit/sa/${sa.id}/users">${esc(sa.name)} › Security › Users</a>.`, 'docs') }); };

  IS.pages.devhub = ctx => {
    if (!IS.active('ci') && !IS.active('apim')) return { title: 'Developer Hub', html: `<div class="is-page">${IS.objHead([], 'Developer Hub', 'developer-settings', '')}${IS.needs(['apim'])}${illus('NoData', 'The Developer Hub opens with API Management', 'It is the catalog where agents and applications find your APIs and MCP servers.')}</div>` };
    onboard(); M.tick(); if (U().hello !== location.hash) U().hello = ''; const [, r, ...rest] = ctx.parts; const open = D().gov.access !== 'Authorised Users'; const key = r || 'home';
    if (!member() && !(open && ['home', 'search', 'product', 'apiproduct', 'apiref'].includes(key))) return V.welcome();
    const f = V.routes[key]; return f ? f(ctx, ...rest) : V.missing('Page not found', 'Choose an entry in the bar at the top.');
  };
})();
