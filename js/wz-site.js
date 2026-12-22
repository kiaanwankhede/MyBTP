/* SAP Build Work Zone, standard edition (dummy): the runtime site that end users open.
   From SAP Help "User Guide" (First View of Your Site, User Actions Menu, How to Search, Managing Your Settings,
   How to Use the App Finder, Default Values, Central Notifications, Recent Activities and Frequently Used Apps,
   Personalizing Your Site, My Space).
   Routes: #/workzone/site/<id> · /space/<spaceId>[/<pageId>] · /app/<appId>[/<recordKey>] · /finder[/<catalogId>] · /search?q= · /myspace · /signedout */
'use strict';
(function () {
  const WZ = window.WZ; const H = WZ.H; const W = () => S.wz;
  const ico = (n, cls = '') => `<ui5-icon name="${n}" class="${cls}"></ui5-icon>`;
  const R = WZ.rt = { edit: false, draft: null, finder: 'grid', fq: '', anchor: null };
  const initials = n => String(n || '?').split(/[\s.@]+/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const THEMES = { 'SAP Morning Horizon': 'mh', 'SAP Evening Horizon': 'eh', 'SAP High Contrast Black': 'hcb', 'SAP High Contrast White': 'hcw', 'SAP Quartz Light': 'mh', 'SAP Quartz Dark': 'eh' };
  const LOC = { English: ['en', 'Dec 12, 2026', '1,234.56', 'Monday'], German: ['de', '12.12.2026', '1.234,56', 'Montag'], French: ['fr', '12 déc. 2026', '1 234,56', 'Lundi'], Spanish: ['es', '12 dic 2026', '1.234,56', 'Lunes'], Japanese: ['ja', '2026/12/12', '1,234.56', 'Sunday'] };

  /* ---------- the user's own state (personalization, activities, defaults, notifications) ---------- */
  function me() {
    const w = W(); if (w.me && w.me.v === 1) return w.me;
    w.me = { v: 1, theme: '', track: true, recent: [], freq: {}, searches: [], mySpace: false, mySpaceSecs: [{ id: 'ms1', title: '', items: [] }], homeDisplay: 'all', lang: 'English', srcSys: false, touch: false, tiles: 'Small',
      defaults: { CompanyCode: '1010', Plant: '1010', SalesOrganization: '1010', ControllingArea: 'A000', PurchasingGroup: '001' }, pers: {}, hiddenGroups: [], myGroups: [],
      notifs: [{ id: 'n1', t: Date.now() - 18e5, title: 'New task: Approve sales order 4500017123', desc: 'From Sales Order Approval in SAP Build Process Automation', prio: 'High', type: 'Tasks', read: false, app: 'c3' },
        { id: 'n2', t: Date.now() - 864e5, title: 'Your leave request for Dec 22 - Dec 24 was approved', desc: 'Approved by Maria Anders', prio: 'Medium', type: 'Leave', read: false, app: 'c1' },
        { id: 'n3', t: Date.now() - 2 * 864e5, title: 'Badge 100245 expires in 30 days', desc: 'Request a renewal in Manage Badges', prio: 'Low', type: 'Badges', read: true, app: 'c2' }] };
    save(); return w.me;
  }
  const site = id => W().sites.find(x => x.id === id);
  const set = s => Object.assign({}, WZ.DEF_SET, s.settings || {});
  const isAdmin = () => { const sa = Cockpit.SA('sa-build'); return !!(sa && Cockpit.hasRc(sa, ['Launchpad_Admin'])); };
  const roles = s => W().content.filter(c => c.type === 'Role' && (s.roles || []).includes(c.id));
  const apps = s => { const v = WZ.visibleApps(s); return W().content.filter(c => c.type === 'App' && v.has(c.id)); };
  const spaces = s => { const ids = new Set(roles(s).flatMap(r => r.spaces || [])); return W().content.filter(c => c.type === 'Space' && ids.has(c.id)).sort((a, b) => (a.sort || 99) - (b.sort || 99) || a.title.localeCompare(b.title)); };
  const groups = s => { const v = WZ.visibleApps(s); return W().content.filter(c => c.type === 'Group').map(g => ({ g, apps: (g.apps || []).filter(i => v.has(i)) })).filter(x => x.apps.length).concat(me().myGroups.map(g => ({ g, apps: g.apps.filter(i => v.has(i)), mine: true }))); };
  const catalogs = s => { const v = WZ.visibleApps(s); return W().content.filter(c => c.type === 'Catalog').map(c => ({ c, apps: (c.apps || []).filter(i => v.has(i)) })).filter(x => x.apps.length); };
  const SH = (s, p = '') => H('site/' + s.id + (p ? '/' + p : ''));
  const fioriId = a => a.fid || ('F' + (2300 + [...a.id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 900));

  /* ---------- open an app: in place (app container) or in a new tab, and remember the activity ---------- */
  function openApp(s, a, key) {
    const m = me(); if (m.track) { m.recent = [{ id: a.id, t: Date.now() }, ...m.recent.filter(r => r.id !== a.id)].slice(0, 20); m.freq[a.id] = (m.freq[a.id] || 0) + 1; }
    if (a.openNew) { save(); toast(`${a.title} opened in a new browser tab`); window.open(SH(s, 'app/' + a.id), '_blank'); return; }
    go(SH(s, 'app/' + a.id + (key ? '/' + key : '')));
  }
  WZ.openApp = openApp;

  /* ---------- header: logo, title (Home / app title), search, notifications, Joule, avatar ---------- */
  function header(s, st, title, back) {
    const m = me(); const unread = m.notifs.filter(n => !n.read).length; const hdrBtn = (k, i, tip, fn) => st[k] === 'Shell Header' ? `<ui5-button design="Transparent" icon="${i}" tooltip="${tip}" data-cb="${cb(fn)}"></ui5-button>` : '';
    return `<header class="wzs-hdr">${back ? `<ui5-button design="Transparent" icon="nav-back" tooltip="Back" class="wzsBack" data-cb="${cb(() => history.length > 1 ? history.back() : go(SH(s)))}"></ui5-button>` : ''}
      <a class="wzs-logo" href="${SH(s)}" title="${esc(st.alt || s.name)}">${st.label ? esc(st.label) : `<span class="wzs-mark">${esc(initials(s.name))}</span>`}</a>
      <a class="wzs-title" id="wzsTitle" data-cb="${cb(el => titleMenu(el, s, st))}">${esc(title)}${st.allApps === 'Yes' || back ? ico('slim-arrow-down') : ''}</a>
      <span class="grow"></span>${st.search === 'Yes' ? searchField(s, st) : ''}<span class="grow"></span>
      ${hdrBtn('finderWhere', 'sys-find', 'App Finder', () => go(SH(s, 'finder')))}${hdrBtn('editWhere', 'edit', 'Edit Current Page', () => startEdit(s))}${hdrBtn('settingsWhere', 'action-settings', 'Settings', () => settingsDlg(s, st))}
      ${st.notif === 'Yes' ? `<span class="wzs-bellw"><ui5-button design="Transparent" icon="bell" tooltip="Notifications" id="wzsBell" data-cb="${cb(el => notifPop(el, s))}"></ui5-button>${unread ? `<span class="wzs-badge">${unread}</span>` : ''}</span>` : ''}
      ${s.joule ? `<ui5-button design="Transparent" icon="ai" tooltip="Joule" id="wzsJoule" data-cb="${cb(() => { Joule.open = !Joule.open; Joule.draw(); })}"></ui5-button>` : ''}
      <a class="wzs-ava" id="wzsAvatar" title="${esc(S.me.name)}" data-cb="${cb(el => userMenu(el, s, st))}">${esc(initials(S.me.name))}</a></header>`;
  }
  function titleMenu(el, s, st) {
    const ctx = CTX; const a = ctx.parts[2] === 'app' && WZ.item(ctx.parts[3]);
    if (a) return showMenu(el, [{ label: 'Home', icon: 'home', fn: () => go(SH(s)) }, { label: `About ${a.title}`, icon: 'hint', fn: () => appInfo(s, a) }, null, ...apps(s).filter(x => x.id !== a.id && x.semObj === a.semObj).map(x => ({ label: x.title, icon: x.icon, fn: () => openApp(s, x) })), ...apps(s).filter(x => x.id !== a.id).slice(0, 5).map(x => ({ label: `Related: ${x.title}`, icon: x.icon, fn: () => openApp(s, x) }))]);
    if (st.allApps === 'Yes') return allMyApps(el, s);
  }
  function searchField(s, st) {
    return `<div class="wzs-search"><input id="wzsQ" placeholder="Search" autocomplete="off" data-inp="${cb(el => suggest(el, s))}" data-enter="${cb(el => doSearch(s, el.value))}" onfocus="this.dispatchEvent(new Event('input',{bubbles:true}))" onblur="setTimeout(()=>{const x=document.getElementById('wzsSug');if(x)x.hidden=true},180)">${ico('search')}<div class="wzs-sug" id="wzsSug" hidden></div></div>`;
  }
  function suggest(el, s) {
    const q = el.value.trim().toLowerCase(); const box = $('#wzsSug'); if (!box) return; const m = me(); const list = apps(s);
    let html = '';
    if (!q) {
      const fr = Object.entries(m.freq).sort((a, b) => b[1] - a[1]).map(([id]) => list.find(a => a.id === id)).filter(Boolean).slice(0, 4);
      html = (m.searches.length ? `<h6>Recent Searches</h6>${m.searches.slice(0, 10).map(t => `<a data-term="${esc(t)}">${ico('history')}${esc(t)}</a>`).join('')}` : '') + (fr.length ? `<h6>Frequently Used</h6>${fr.map(a => `<a data-app="${esc(a.id)}">${ico(a.icon || 'product')}${esc(a.title)}</a>`).join('')}` : '');
      if (!html) html = '<p class="muted small">Type to search for apps</p>';
    } else {
      const hits = list.filter(a => [a.title, a.sub, a.keywords, a.info].join(' ').toLowerCase().includes(q));
      html = hits.length ? `<h6>Apps</h6>${hits.slice(0, 8).map(a => `<a data-app="${esc(a.id)}">${ico(a.icon || 'product')}<span><b>${esc(a.title)}</b><i>${esc(a.sub || '')}</i></span></a>`).join('')}<a class="wzs-all" data-term="${esc(el.value)}">Show all results for "${esc(el.value)}"</a>` : `<p class="muted small">No apps found for "${esc(el.value)}"</p>`;
    }
    box.innerHTML = html; box.hidden = false;
    box.onmousedown = e => { const t = e.target.closest('[data-app],[data-term]'); if (!t) return; e.preventDefault(); box.hidden = true; if (t.dataset.app) openApp(s, WZ.item(t.dataset.app)); else doSearch(s, t.dataset.term); };
  }
  function doSearch(s, q) { q = String(q || '').trim(); if (!q) return; const m = me(); m.searches = [q, ...m.searches.filter(x => x !== q)].slice(0, 10); save(); go(SH(s, 'search') + '?q=' + encodeURIComponent(q)); }

  /* ---------- User Actions menu and what it opens ---------- */
  function userMenu(el, s, st) {
    const m = me(); const admin = isAdmin(); const it = [];
    if (st.settingsWhere !== 'Shell Header') it.push({ label: 'Settings', icon: 'action-settings', fn: () => settingsDlg(s, st) });
    if (st.personal === 'Yes' && m.track) it.push({ label: 'Recent Activities', icon: 'customer-history', fn: () => activities(s, 'recent') }, { label: 'Frequently Used', icon: 'favorite-list', fn: () => activities(s, 'freq') });
    if (st.finderWhere !== 'Shell Header') it.push({ label: 'App Finder', icon: 'sys-find', fn: () => go(SH(s, 'finder')) });
    if (st.editWhere !== 'Shell Header') it.push({ label: st.viewMode === 'Groups' ? 'Edit Home Page' : 'Edit Current Page', icon: 'edit', fn: () => startEdit(s) });
    if (admin) it.push({ label: 'Manage Site', icon: 'action-settings', fn: () => go(H('site-settings/' + s.id)) }, { label: 'Theme Manager', icon: 'palette', fn: () => themeManager(s) });
    if (st.support === 'Yes') it.push({ label: 'Contact Support', icon: 'headset', fn: () => supportDlg(s) });
    it.push({ label: 'About', icon: 'hint', fn: () => about(s, st) }, null, { label: 'Sign Out', icon: 'log', fn: () => confirmDlg('Sign Out', 'Are you sure you want to sign out?', () => go(SH(s, 'signedout')), 'OK') });
    showMenu(el, it);
  }
  function settingsDlg(s, st) {
    const m = me(); const dr = JSON.parse(JSON.stringify({ theme: m.theme || st.theme, track: m.track, mySpace: m.mySpace, homeDisplay: m.homeDisplay, lang: m.lang, srcSys: m.srcSys, touch: m.touch, tiles: m.tiles, defaults: m.defaults, notifOn: m.notifOn !== false, notifTypes: m.notifTypes || { Tasks: true, Leave: true, Badges: true } }));
    const L = ['User Account', 'Appearance', 'Language and Region', ...(st.mySpace === 'Yes' && st.viewMode !== 'Groups' ? ['My Space'] : []), ...(st.viewMode === 'Groups' && st.homeDisplay === 'Yes' ? ['Home Page'] : []), ...(st.personal === 'Yes' ? ['User Activities'] : []), 'Default Values', ...(st.notif === 'Yes' ? ['Notifications'] : []), 'Joule Work Mobile App'];
    const SUB = { 'User Account': S.me.name, Appearance: dr.theme, 'Language and Region': dr.lang, 'My Space': dr.mySpace ? 'On' : 'Off', 'Home Page': dr.homeDisplay === 'all' ? 'Show all content' : 'Show one group at a time', 'User Activities': dr.track ? 'Tracking is on' : 'Tracking is off', 'Default Values': 'Default values for apps', Notifications: dr.notifOn ? 'On' : 'Off', 'Joule Work Mobile App': 'Install the app' };
    const ICO = { 'User Account': 'person-placeholder', Appearance: 'palette', 'Language and Region': 'globe', 'My Space': 'header', 'Home Page': 'home', 'User Activities': 'customer-history', 'Default Values': 'user-settings', Notifications: 'bell', 'Joule Work Mobile App': 'iphone' };
    let cur = L[0], atab = 'Theme';
    const { d, close } = dialogShell('Settings', 'wide'); d.classList.add('wzs-setdlg');
    const draw = () => {
      let body = '';
      if (cur === 'User Account') body = `<div class="wzs-acc"><span class="wzs-ava big">${esc(initials(S.me.name))}</span><div><b>${esc(S.me.name)}</b><div class="small muted">${esc(S.me.email)}</div></div></div><div class="wz-kv"><span>Name</span><b>${esc(S.me.name)}</b><span>E-Mail</span><b>${esc(S.me.email)}</b><span>Server</span><b class="mono small">${esc(location.host || 'launchpad.cfapps.eu10.hana.ondemand.com')}</b><span>Site</span><b>${esc(s.name)}</b></div>`;
      if (cur === 'Appearance') body = `<div class="wz-tabs">${['Theme', 'Display Settings'].map(t => `<a class="${t === atab ? 'on' : ''}" data-atab="${t}">${t}</a>`).join('')}</div>` + (atab === 'Theme'
        ? (st.themeSel === 'Yes' ? `<div class="wzs-themes"><h6>SAP Horizon</h6>${(st.themes || []).map(t => `<label class="wzs-th ${dr.theme === t ? 'on' : ''}"><input type="radio" name="wzth" value="${esc(t)}" ${dr.theme === t ? 'checked' : ''}><span class="wzs-sw t-${THEMES[t] || 'mh'}"></span>${esc(t)}</label>`).join('')}<label class="wzs-th ${dr.theme === 'auto' ? 'on' : ''}"><input type="radio" name="wzth" value="auto" ${dr.theme === 'auto' ? 'checked' : ''}><span class="wzs-sw t-auto"></span>Automatic detection (operating system setting)</label></div>` : '<p class="small muted">Your administrator does not let users change the theme of this site.</p>')
        : `<label class="wzs-chk"><input type="checkbox" id="wzsSrc" ${dr.srcSys ? 'checked' : ''}> Show Source System Name on Tiles</label><p class="small muted">Shows which system an app comes from, directly on the tile.</p><label class="wzs-chk"><input type="checkbox" id="wzsTouch" ${dr.touch ? 'checked' : ''}> Optimized for Touch Input</label><p class="small muted">Increases the size and spacing of controls.</p><div class="wz-f"><ui5-label>Tile Size</ui5-label><select id="wzsTiles">${['Small', 'Large'].map(o => `<option ${dr.tiles === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>`);
      if (cur === 'Language and Region') { const l = LOC[dr.lang] || LOC.English; body = st.langSel === 'Yes' ? `<div class="wz-f"><ui5-label>Language</ui5-label><select id="wzsLang">${(st.langs || ['English']).map(o => `<option ${dr.lang === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div><div class="wz-kv"><span>Date Format</span><b>${l[1]}</b><span>Time Format</span><b>${l[0] === 'en' ? '12 Hour (2:30 PM)' : '24 Hour (14:30)'}</b><span>Number Format</span><b>${l[2]}</b><span>Start of Week</span><b>${l[3]}</b></div><p class="small muted">Date, time and number formats follow the language and can't be changed here.</p>` : `<p class="small muted">The site uses ${esc(st.fallback || 'English')}. The language selector is off in the site settings.</p>`; }
      if (cur === 'My Space') body = `<label class="wzs-chk"><input type="checkbox" id="wzsMy" ${dr.mySpace ? 'checked' : ''}> Show My Space</label><p class="small muted">Adds My Space as the first item of the site menu: a private space where you add tiles, cards and links.</p>`;
      if (cur === 'Home Page') body = `<p class="small">Choose how the content of your groups is shown on the Home page.</p>${[['all', 'Show all content', 'The group bar works like an anchor bar: choosing a group scrolls to it.'], ['one', 'Show one group at a time', 'The group bar works like a tab bar: choosing a group shows only that group.']].map(([v, l, h]) => `<label class="wzs-chk"><input type="radio" name="wzhp" value="${v}" ${dr.homeDisplay === v ? 'checked' : ''}> ${l}</label><p class="small muted">${h}</p>`).join('')}`;
      if (cur === 'User Activities') body = `<label class="wzs-chk"><input type="checkbox" id="wzsTrack" ${dr.track ? 'checked' : ''}> Track my recent activity and frequently used apps</label><p class="small muted">Adds Recent Activities and Frequently Used to the User Actions menu.</p><ui5-button id="wzsClear" data-cb="${cb(() => { m.recent = []; m.freq = {}; m.searches = []; save(); toast('Your history was cleared'); })}">Clear my history</ui5-button>`;
      if (cur === 'Default Values') body = `<p class="small">Values filled in automatically when you open apps that use these parameters.</p><div class="wzs-defs">${Object.entries(dr.defaults).map(([k, v]) => `<label>${esc(k.replace(/([a-z])([A-Z])/g, '$1 $2'))}</label><input data-def="${esc(k)}" value="${esc(v)}">`).join('')}</div><ui5-button icon="add" design="Transparent" data-cb="${cb(() => form({ title: 'Add Default Value', size: 'sm', fields: [{ name: 'k', label: 'Parameter', type: 'select', req: true, options: ['CostCenter', 'Currency', 'Ledger', 'ProfitCenter', 'ShippingPoint', 'StorageLocation'].filter(x => !(x in dr.defaults)) }, { name: 'v', label: 'Value', req: true }], onSubmit: v => { dr.defaults[v.k] = v.v; draw(); } }))}">Add Parameter</ui5-button>`;
      if (cur === 'Notifications') body = `<label class="wzs-chk"><input type="checkbox" id="wzsNon" ${dr.notifOn ? 'checked' : ''}> Show notifications</label><table class="wz-tbl"><tr><th>Notification Type</th><th>Show</th><th>Mobile</th><th>E-Mail</th></tr>${Object.keys(dr.notifTypes).map(k => `<tr><td>${k}</td><td><input type="checkbox" data-nt="${k}" ${dr.notifTypes[k] ? 'checked' : ''}></td><td><input type="checkbox"></td><td><input type="checkbox" ${k === 'Tasks' ? 'checked' : ''}></td></tr>`).join('')}</table>`;
      if (cur === 'Joule Work Mobile App') body = `<p class="small">Scan the QR code with your phone to install the Joule Work mobile app and connect it to this site.</p><div class="wzs-qr">${Array.from({ length: 121 }, (_, i) => `<i class="${(i * 7 + (i % 11) * 3) % 5 < 2 || [0, 1, 2, 11, 13, 22, 23, 24, 8, 9, 10, 19, 21, 30, 31, 32, 88, 89, 90, 99, 101, 110, 111, 112].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
      d.innerHTML = `<div class="wzs-set"><nav>${L.map(x => `<a class="${x === cur ? 'on' : ''}" data-sec="${esc(x)}">${ico(ICO[x])}<span><b>${esc(x)}</b><i>${esc(SUB[x] || '')}</i></span></a>`).join('')}</nav><section><h3>${esc(cur)}</h3>${body}</section></div>
        <ui5-button slot="footer" design="Emphasized" id="wzsSetSave" data-cb="${cb(() => { Object.assign(m, { theme: dr.theme === st.theme ? '' : dr.theme, track: dr.track, mySpace: dr.mySpace, homeDisplay: dr.homeDisplay, lang: dr.lang, srcSys: dr.srcSys, touch: dr.touch, tiles: dr.tiles, defaults: dr.defaults, notifOn: dr.notifOn, notifTypes: dr.notifTypes }); close(); commit('Settings saved'); })}">Save</ui5-button><ui5-button slot="footer" design="Transparent" data-cb="${cb(close)}">Cancel</ui5-button>`;
      d.onclick = e => { const a = e.target.closest('[data-sec]'); if (a) { cur = a.dataset.sec; draw(); } const t = e.target.closest('[data-atab]'); if (t) { atab = t.dataset.atab; draw(); } };
      d.onchange = e => { const t = e.target; if (t.name === 'wzth') { dr.theme = t.value; draw(); } if (t.name === 'wzhp') dr.homeDisplay = t.value; if (t.id === 'wzsSrc') dr.srcSys = t.checked; if (t.id === 'wzsTouch') dr.touch = t.checked; if (t.id === 'wzsTiles') dr.tiles = t.value; if (t.id === 'wzsLang') { dr.lang = t.value; draw(); } if (t.id === 'wzsMy') dr.mySpace = t.checked; if (t.id === 'wzsTrack') dr.track = t.checked; if (t.dataset.def) dr.defaults[t.dataset.def] = t.value; if (t.id === 'wzsNon') dr.notifOn = t.checked; if (t.dataset.nt) dr.notifTypes[t.dataset.nt] = t.checked; };
    };
    draw();
  }
  function activities(s, kind) {
    const m = me(); const list = kind === 'recent' ? m.recent.map(r => ({ a: WZ.item(r.id), t: r.t })) : Object.entries(m.freq).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ a: WZ.item(id), n }));
    const { d, close } = dialogShell(kind === 'recent' ? 'Recent Activities' : 'Frequently Used', 'sm');
    d.innerHTML = `<div class="wzs-act">${list.filter(x => x.a).map(x => `<a data-app="${esc(x.a.id)}">${ico(x.a.icon || 'product')}<span><b>${esc(x.a.title)}</b><i>${kind === 'recent' ? 'App · ' + new Date(x.t).toLocaleString() : `Used ${x.n} times in the last 30 days`}</i></span></a>`).join('') || `<p class="muted small">${kind === 'recent' ? 'No recent activities yet. Open an app or search, and it shows up here.' : 'An app appears here once you have used it at least twice in the last 30 days.'}</p>`}</div><ui5-button slot="footer" data-cb="${cb(close)}">Close</ui5-button>`;
    d.onclick = e => { const a = e.target.closest('[data-app]'); if (a) { close(); openApp(s, WZ.item(a.dataset.app)); } };
  }
  function about(s, st) {
    infoDlg('About', `<div class="wz-kv"><span>Application</span><b>${esc(s.name)}</b><span>Product</span><b>SAP Build Work Zone, standard edition</b><span>Site Alias</span><b>${esc(s.alias || '-')}</b><span>View Mode</span><b>${esc(st.viewMode)}</b><span>Framework</span><b>SAPUI5 ${st.ui5Latest === 'Yes' ? '1.131.1 (latest)' : '1.120.24'}</b><span>Theme</span><b>${esc(me().theme || st.theme)}</b><span>Language</span><b>${esc(me().lang)}</b><span>User Agent</span><b class="small">${esc(navigator.userAgent.slice(0, 90))}</b></div>`, 'sm');
  }
  function appInfo(s, a) {
    infoDlg(`About ${a.title}`, `<div class="wz-kv"><span>App Title</span><b>${esc(a.title)}</b><span>Subtitle</span><b>${esc(a.sub || '-')}</b><span>SAP Fiori ID</span><b>${esc(fioriId(a))}</b><span>App UI Technology</span><b>${esc(a.tech || 'SAPUI5')}</b><span>System</span><b>${esc(!a.system || a.system === 'No System' ? 'Local' : a.system)}</b><span>Intent</span><b class="mono small">#${esc(a.semObj)}-${esc(a.action)}</b>${a.url ? `<span>URL</span><b class="mono small">${esc(a.url)}</b>` : ''}<span>Content Provider</span><b>${esc(a.provider || 'Content Manager')}</b></div>`, 'sm');
  }
  function themeManager(s) {
    const st = s.settings = set(s); const all = ['SAP Morning Horizon', 'SAP Evening Horizon', 'SAP High Contrast Black', 'SAP High Contrast White', 'SAP Quartz Light', 'SAP Quartz Dark'];
    const { d, close } = dialogShell('Theme Manager', 'sm');
    const draw = () => { d.innerHTML = `<p class="small">Choose the themes users can pick in their settings, and the default theme of this site.</p><table class="wz-tbl"><tr><th>Theme</th><th>Available</th><th>Default</th></tr>${all.map(t => `<tr><td><span class="wzs-sw t-${THEMES[t]}"></span> ${t}</td><td><input type="checkbox" data-av="${t}" ${st.themes.includes(t) ? 'checked' : ''} ${st.theme === t ? 'disabled' : ''}></td><td><input type="radio" name="wzdef" value="${t}" ${st.theme === t ? 'checked' : ''} ${st.themes.includes(t) ? '' : 'disabled'}></td></tr>`).join('')}</table><ui5-button slot="footer" design="Emphasized" data-cb="${cb(() => { close(); s.modified = Date.now(); commit('Themes saved'); })}">Save</ui5-button><ui5-button slot="footer" design="Transparent" data-cb="${cb(close)}">Cancel</ui5-button>`; };
    d.onchange = e => { const t = e.target; if (t.dataset.av) { st.themes = t.checked ? [...st.themes, t.dataset.av] : st.themes.filter(x => x !== t.dataset.av); draw(); } if (t.name === 'wzdef') { st.theme = t.value; draw(); } };
    draw();
  }
  function supportDlg(s) { form({ title: 'Contact Support', size: 'sm', fields: [{ name: 'sub', label: 'Subject', req: true }, { name: 'msg', label: 'Describe the problem', type: 'textarea', req: true }, { name: 'tech', label: 'Include technical data (site, app, browser)', type: 'checkbox', value: true }], submit: 'Send', onSubmit: v => { me().notifs.unshift({ id: uid('n'), t: Date.now(), title: `Support incident created: ${v.sub}`, desc: 'Incident 4000123 is In Process', prio: 'Low', type: 'Support', read: false }); commit('Your message was sent to support'); } }); }
  function allMyApps(el, s) {
    const cats = catalogs(s); const { d, close } = dialogShell('All My Apps', 'wide');
    let cur = cats[0] ? cats[0].c.id : null;
    const draw = () => { const c = cats.find(x => x.c.id === cur); d.innerHTML = `<div class="wzs-amapps"><nav>${cats.map(x => `<a class="${x.c.id === cur ? 'on' : ''}" data-cat="${x.c.id}">${esc(x.c.title)} <span>(${x.apps.length})</span></a>`).join('')}</nav><section>${c ? c.apps.map(id => WZ.item(id)).map(a => `<a data-app="${a.id}">${ico(a.icon || 'product')}<span><b>${esc(a.title)}</b><i>${esc(a.sub || '')}</i></span></a>`).join('') : '<p class="muted small">No catalogs are assigned to your roles.</p>'}</section></div><ui5-button slot="footer" data-cb="${cb(close)}">Close</ui5-button>`; };
    d.onclick = e => { const a = e.target.closest('[data-cat]'); if (a) { cur = a.dataset.cat; draw(); } const b = e.target.closest('[data-app]'); if (b) { close(); openApp(s, WZ.item(b.dataset.app)); } };
    draw();
  }
  function notifPop(el, s) {
    const m = me(); let f = 'Date'; const { d, close } = dialogShell('Notifications', 'sm'); d.classList.add('wzs-notdlg');
    const draw = () => {
      const by = { Date: (a, b) => b.t - a.t, Type: (a, b) => a.type.localeCompare(b.type) || b.t - a.t, Priority: (a, b) => ['High', 'Medium', 'Low'].indexOf(a.prio) - ['High', 'Medium', 'Low'].indexOf(b.prio) };
      const list = [...m.notifs].sort(by[f]);
      d.innerHTML = `<div class="wz-tabs">${['Date', 'Type', 'Priority'].map(t => `<a class="${t === f ? 'on' : ''}" data-f="${t}">By ${t}</a>`).join('')}</div><div class="wzs-nots">${list.map(n => `<div class="wzs-not ${n.read ? '' : 'new'}" data-n="${n.id}"><span class="wzs-prio p-${n.prio}"></span><div><b>${esc(n.title)}</b><span class="small muted">${esc(n.desc)}</span><span class="small muted">${esc(n.type)} · ${new Date(n.t).toLocaleString()}</span>${n.app && WZ.item(n.app) && n.type === 'Tasks' ? `<div class="wzs-nbtns"><ui5-button design="Positive" data-act="ok">Approve</ui5-button><ui5-button design="Negative" data-act="no">Reject</ui5-button></div>` : ''}</div><ui5-button design="Transparent" icon="decline" tooltip="Close" data-act="x"></ui5-button></div>`).join('') || '<p class="muted small">You have no notifications.</p>'}</div><ui5-button slot="footer" design="Transparent" data-cb="${cb(() => { m.notifs.forEach(n => { n.read = true; }); draw(); })}">Mark All as Read</ui5-button><ui5-button slot="footer" data-cb="${cb(() => { close(); save(); render(); })}">Close</ui5-button>`;
    };
    d.onclick = e => {
      const t = e.target.closest('[data-f]'); if (t) { f = t.dataset.f; draw(); return; }
      const card = e.target.closest('[data-n]'); if (!card) return; const n = m.notifs.find(x => x.id === card.dataset.n); const act = e.target.closest('[data-act]');
      if (act && act.dataset.act === 'x') { m.notifs.splice(m.notifs.indexOf(n), 1); draw(); return; }
      if (act) { const task = inboxTasks()[0]; if (task) decide(task, act.dataset.act === 'ok'); m.notifs.splice(m.notifs.indexOf(n), 1); toast(act.dataset.act === 'ok' ? 'Approved' : 'Rejected'); draw(); return; }
      n.read = true; close(); if (n.app && WZ.item(n.app)) openApp(s, WZ.item(n.app)); else { save(); render(); }
    };
    draw();
  }

  /* ---------- home: spaces and pages (new experience) or groups ---------- */
  function spaceNav(s, st, cur) {
    const m = me(); const sps = spaces(s); const items = [];
    if (st.mySpace === 'Yes' && m.mySpace && st.viewMode !== 'Groups') items.push(`<a class="${cur === 'my' ? 'on' : ''}" href="${SH(s, 'myspace')}">My Space</a>`);
    sps.forEach(sp => { const pgs = (sp.pages || []).map(WZ.item).filter(Boolean); items.push(pgs.length > 1 ? `<a class="${cur === sp.id ? 'on' : ''}" data-cb="${cb(el => showMenu(el, pgs.map(p => ({ label: p.title, icon: 'document', fn: () => go(SH(s, `space/${sp.id}/${p.id}`)) }))))}">${esc(sp.title)}${ico('slim-arrow-down')}</a>` : `<a class="${cur === sp.id ? 'on' : ''}" href="${SH(s, 'space/' + sp.id)}">${esc(sp.title)}</a>`); });
    return st.menu === 'Side' ? `<nav class="wzs-side">${items.join('')}</nav>` : `<nav class="wzs-spaces ${st.menu === 'Minimized' ? 'min' : ''}">${items.join('')}</nav>`;
  }
  function tileSize(sz) { return sz || 'Standard'; }
  function pageView(s, st, pg, editable) {
    const m = me(); const v = WZ.visibleApps(s); const secs = R.edit && R.draft ? R.draft : (m.pers[pg.id] || pg.sections);
    const item = (it, si, ci, ii) => {
      if (it.k === 'card') { const c = WZ.item(it.id); return c ? `<div class="wzs-it wcard">${WZ.card(c)}${R.edit ? `<a class="wzs-x" data-rm="${si}.${ci}.${ii}">${ico('decline')}</a>` : ''}</div>` : ''; }
      const a = WZ.item(it.id); if (!a || !v.has(a.id)) return '';
      return `<div class="wzs-it">${WZ.tile(a, { size: tileSize(it.size), src: m.srcSys || st.sourceSys === 'Yes' })}${R.edit ? `<a class="wzs-x" data-rm="${si}.${ci}.${ii}">${ico('decline')}</a><a class="wzs-more" data-tm="${si}.${ci}.${ii}">${ico('overflow')}</a>` : ''}</div>`;
    };
    return `<div class="wzs-page ${R.edit ? 'edit' : ''}"><h1>${esc(pg.title)}</h1>${R.edit ? `<div class="wzs-ebar"><ui5-button icon="add" id="wzsAddSec" data-cb="${cb(() => { R.draft.push({ id: uid('sec'), title: 'New Section', show: true, cols: [{ items: [] }] }); render(); })}">Add Section</ui5-button><ui5-button data-cb="${cb(() => { delete m.pers[pg.id]; R.draft = JSON.parse(JSON.stringify(pg.sections)); render(); toast('The page was reset to its original content'); })}">Reset</ui5-button><span class="grow"></span><ui5-button design="Emphasized" id="wzsSaveEdit" data-cb="${cb(() => { m.pers[pg.id] = R.draft; R.edit = false; R.draft = null; commit('Your changes were saved'); })}">Save</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { R.edit = false; R.draft = null; render(); })}">Cancel</ui5-button></div>` : ''}
      ${secs.filter(x => x.show !== false || R.edit).map((sec, si) => `<section class="wzs-sec">${R.edit ? `<div class="wzs-sech"><input value="${esc(sec.title)}" data-st="${si}" placeholder="Section title"><ui5-button design="Transparent" icon="${sec.show === false ? 'hide' : 'show'}" tooltip="${sec.show === false ? 'Show Section' : 'Hide Section'}" data-hs="${si}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete Section" data-ds="${si}"></ui5-button></div>` : sec.title ? `<h2>${esc(sec.title)}</h2>` : ''}
        <div class="wzs-cols">${sec.cols.map((col, ci) => `<div class="wzs-col">${col.items.map((it, ii) => item(it, si, ci, ii)).join('')}${R.edit ? `<a class="wzs-addw" data-aw="${si}.${ci}">${ico('add')} Add Widget</a>` : ''}</div>`).join('')}</div></section>`).join('')}
      ${!R.edit && !secs.some(sec => sec.cols.some(c => c.items.length)) ? illus('NoData', 'This page is empty', 'Use Edit Current Page in the User Actions menu to add content.') : ''}</div>`;
  }
  function wirePage(s, pg) {
    const root = $('.wzs-page.edit'); if (!root) return;
    const at = k => k.split('.').map(Number);
    root.addEventListener('click', e => {
      const t = e.target.closest('[data-rm],[data-tm],[data-aw],[data-hs],[data-ds]'); if (!t) return; e.stopPropagation();
      if (t.dataset.rm) { const [si, ci, ii] = at(t.dataset.rm); R.draft[si].cols[ci].items.splice(ii, 1); render(); }
      if (t.dataset.hs) { const sec = R.draft[+t.dataset.hs]; sec.show = sec.show === false; render(); }
      if (t.dataset.ds) { R.draft.splice(+t.dataset.ds, 1); render(); }
      if (t.dataset.aw) { const [si, ci] = at(t.dataset.aw); addWidget(s, R.draft[si].cols[ci].items); }
      if (t.dataset.tm) { const [si, ci, ii] = at(t.dataset.tm); const it = R.draft[si].cols[ci].items[ii]; showMenu(t, [...['Standard', 'Standard Wide', 'Flat', 'Flat Wide', 'Link'].map(z => ({ label: `Convert to ${z}`, icon: tileSize(it.size) === z ? 'accept' : 'resize', fn: () => { it.size = z; render(); } })), null, { label: 'Move Left', icon: 'navigation-left-arrow', disabled: ii === 0, fn: () => { const c = R.draft[si].cols[ci].items; [c[ii - 1], c[ii]] = [c[ii], c[ii - 1]]; render(); } }, { label: 'Move Right', icon: 'navigation-right-arrow', fn: () => { const c = R.draft[si].cols[ci].items; if (ii < c.length - 1) { [c[ii + 1], c[ii]] = [c[ii], c[ii + 1]]; render(); } } }, ...R.draft.filter((_, k) => k !== si).map(sec => ({ label: `Move to ${sec.title || 'section'}`, icon: 'move', fn: () => { sec.cols[0].items.push(R.draft[si].cols[ci].items.splice(ii, 1)[0]); render(); } }))]); }
    });
    root.addEventListener('input', e => { const t = e.target; if (t.dataset.st) R.draft[+t.dataset.st].title = t.value; });
  }
  function addWidget(s, target) {
    let tab = 'Tiles', q = ''; const { d, close } = dialogShell('Add Widget', 'wide');
    const draw = () => {
      const list = tab === 'Tiles' ? apps(s) : W().content.filter(c => c.type === 'Card'); const hits = list.filter(c => !q || c.title.toLowerCase().includes(q.toLowerCase()));
      d.innerHTML = `<div class="wz-tabs">${['Tiles', 'Cards'].map(t => `<a class="${t === tab ? 'on' : ''}" data-t="${t}">${t}</a>`).join('')}</div><input class="wzs-fs" placeholder="Search" value="${esc(q)}" id="wzsWq"><div class="wz-fgrid">${hits.map(c => `<div class="wz-fitem">${tab === 'Tiles' ? WZ.tile(c) : WZ.card(c)}<ui5-button design="Emphasized" data-add="${c.id}">Add</ui5-button></div>`).join('') || '<p class="muted small">Nothing found. Only content assigned to your roles is shown.</p>'}</div><ui5-button slot="footer" data-cb="${cb(() => { close(); render(); })}">Close</ui5-button>`;
      const inp = $('#wzsWq', d); if (inp) { inp.oninput = () => { q = inp.value; const pos = inp.selectionStart; draw(); const n = $('#wzsWq', d); n.focus(); n.setSelectionRange(pos, pos); }; }
    };
    d.onclick = e => { const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); return; } const a = e.target.closest('[data-add]'); if (a) { target.push({ k: tab === 'Tiles' ? 'app' : 'card', id: a.dataset.add, size: 'Standard' }); toast(`${WZ.item(a.dataset.add).title} added`); } };
    draw();
  }
  function startEdit(s) {
    const st = set(s); const ctx = CTX;
    if (st.viewMode === 'Groups') { R.edit = true; go(SH(s)); render(); return; }
    if (ctx.parts[2] === 'myspace') { R.edit = true; R.draft = JSON.parse(JSON.stringify(me().mySpaceSecs.map(x => ({ id: x.id, title: x.title, show: true, cols: [{ items: x.items }] })))); render(); return; }
    const pg = currentPage(s, ctx); if (!pg) return toast('Open a page first');
    R.edit = true; R.draft = JSON.parse(JSON.stringify(me().pers[pg.id] || pg.sections)); if (ctx.parts[2] === 'app' || ctx.parts[2] === 'finder' || ctx.parts[2] === 'search') go(SH(s)); else render();
  }
  function currentPage(s, ctx) {
    const sps = spaces(s); const sp = ctx.parts[2] === 'space' ? sps.find(x => x.id === ctx.parts[3]) : sps[0]; if (!sp) return null;
    return WZ.item(ctx.parts[4] && (sp.pages || []).includes(ctx.parts[4]) ? ctx.parts[4] : (sp.pages || [])[0]);
  }
  function groupsHome(s, st, ctx) {
    const m = me(); const gs = groups(s).filter(x => R.edit || !m.hiddenGroups.includes(x.g.id)); const one = m.homeDisplay === 'one'; const cur = ctx.q.g || (gs[0] && gs[0].g.id);
    const shown = one ? gs.filter(x => x.g.id === cur) : gs;
    return `<nav class="wzs-spaces">${gs.map(x => `<a class="${x.g.id === cur ? 'on' : ''}" data-g="${x.g.id}" href="${SH(s)}?g=${x.g.id}">${esc(x.g.title)}</a>`).join('')}</nav>
      <div class="wzs-page ${R.edit ? 'edit' : ''}">${R.edit ? `<div class="wzs-ebar"><ui5-button icon="add" id="wzsAddGrp" data-cb="${cb(() => form({ title: 'Add Group', size: 'sm', fields: [{ name: 't', label: 'Group title', req: true }], onSubmit: v => { m.myGroups.push({ id: uid('mg'), title: v.t, apps: [] }); commit(); } }))}">Add Group</ui5-button><span class="grow"></span><ui5-button design="Emphasized" id="wzsSaveEdit" data-cb="${cb(() => { R.edit = false; commit('Your changes were saved'); })}">Done</ui5-button></div>` : ''}
      ${shown.map(x => `<section class="wzs-sec ${m.hiddenGroups.includes(x.g.id) ? 'hid' : ''}" id="grp-${x.g.id}"><div class="wzs-sech">${`<h2>${esc(x.g.title)}</h2>`}${R.edit ? `<ui5-button design="Transparent" data-hg="${x.g.id}">${m.hiddenGroups.includes(x.g.id) ? 'Show' : 'Hide'}</ui5-button>${x.mine ? `<ui5-button design="Transparent" icon="delete" tooltip="Delete group" data-dg="${x.g.id}"></ui5-button>` : `<ui5-button design="Transparent" data-rg="${x.g.id}">Reset</ui5-button>`}` : ''}</div>
        <div class="wzs-col">${x.apps.map(id => WZ.item(id)).map(a => `<div class="wzs-it">${WZ.tile(a, { size: (m.tsize || {})[a.id], src: m.srcSys || st.sourceSys === 'Yes' })}${R.edit ? `<a class="wzs-x" data-rmg="${x.g.id}:${a.id}">${ico('decline')}</a>` : ''}</div>`).join('')}${R.edit ? `<a class="wzs-addw" data-af="${x.g.id}">${ico('add')} Add Apps</a>` : ''}</div></section>`).join('') || illus('NoData', 'No apps yet', 'No groups with apps are assigned to your roles.')}</div>`;
  }
  function wireGroups(s) {
    const m = me(); const root = $('.wzs-page'); if (!root) return;
    root.addEventListener('click', e => {
      const t = e.target.closest('[data-hg],[data-dg],[data-rg],[data-rmg],[data-af]'); if (!t) return; e.stopPropagation();
      if (t.dataset.hg) { const id = t.dataset.hg; m.hiddenGroups = m.hiddenGroups.includes(id) ? m.hiddenGroups.filter(x => x !== id) : [...m.hiddenGroups, id]; save(); render(); }
      if (t.dataset.dg) { m.myGroups = m.myGroups.filter(g => g.id !== t.dataset.dg); save(); render(); }
      if (t.dataset.rg) { const g = WZ.item(t.dataset.rg); if (g._orig) { g.apps = [...g._orig]; } save(); render(); toast('Group reset'); }
      if (t.dataset.rmg) { const [gid, aid] = t.dataset.rmg.split(':'); const g = WZ.item(gid) || m.myGroups.find(x => x.id === gid); if (!g._orig && WZ.item(gid)) g._orig = [...g.apps]; g.apps = g.apps.filter(x => x !== aid); save(); render(); }
      if (t.dataset.af) go(SH(s, 'finder') + '?pin=' + t.dataset.af);
    });
    if (me().homeDisplay !== 'one') $$('.wzs-spaces [data-g]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); $$('.wzs-spaces a').forEach(x => x.classList.toggle('on', x === a)); document.getElementById('grp-' + a.dataset.g)?.scrollIntoView({ behavior: 'smooth' }); }));
  }

  /* ---------- App Finder and search results ---------- */
  function finder(s, st, ctx) {
    const cats = catalogs(s); const cur = ctx.parts[3] || 'all'; const pin = ctx.q.pin; const m = me();
    let list = cur === 'all' ? apps(s) : (cats.find(x => x.c.id === cur) || { apps: [] }).apps.map(WZ.item);
    const q = R.fq.toLowerCase(); if (q) list = list.filter(a => [a.title, a.sub, fioriId(a), a.info].join(' ').toLowerCase().includes(q));
    const pinTo = pin && (WZ.item(pin) || m.myGroups.find(g => g.id === pin));
    const card = a => { const sys = !a.system || a.system === 'No System' ? 'Local' : a.system; return `<div class="wzs-fa ${R.finder}" data-fa="${a.id}"><div class="wzs-fah"><span class="wzs-fai">${ico(a.icon || 'product')}</span><b>${esc(a.title)}</b></div>${a.sub ? `<div class="small muted">${esc(a.sub)}</div>` : ''}<div class="wzs-fakv"><span>SAP Fiori ID:</span><b>${a.fid ? esc(a.fid) : 'Not available'}</b><span>Information:</span><b>${esc(a.info || 'Not available')}</b><span>System:</span><b>${esc(sys)}</b></div><div class="wzs-faf">${pinTo ? `<ui5-button design="Transparent" icon="${(pinTo.apps || []).includes(a.id) ? 'accept' : 'add'}" tooltip="${(pinTo.apps || []).includes(a.id) ? 'Added' : 'Add to ' + esc(pinTo.title)}" data-pin="${a.id}"></ui5-button>` : ''}<ui5-button design="Transparent" icon="action" tooltip="Launch application" data-launch="${a.id}"></ui5-button></div></div>`; };
    return `<div class="wzs-finder"><aside><div class="wzs-fsw">${searchBoxLite('Search by group, catalog, or role name', R.cq || '', v => { R.cq = v; render(); })}</div><a class="${cur === 'all' ? 'on' : ''}" href="${SH(s, 'finder')}${pin ? '?pin=' + pin : ''}">All Tiles</a><h6>${ico('slim-arrow-down')} Catalogs</h6>${cats.filter(x => !R.cq || x.c.title.toLowerCase().includes(R.cq.toLowerCase())).map(x => `<a class="sub ${cur === x.c.id ? 'on' : ''}" href="${SH(s, 'finder/' + x.c.id)}${pin ? '?pin=' + pin : ''}"><b>${esc(x.c.title)}</b><span>${esc(x.c.cid || 'CXT' + (100 + x.apps.length))}</span></a>`).join('')}</aside>
      <section><div class="wzs-fbar"><b>${cur === 'all' ? 'All Tiles' : esc((cats.find(x => x.c.id === cur) || { c: { title: '' } }).c.title)} (${list.length})</b>${pinTo ? `<ui5-tag design="Information">Adding apps to: ${esc(pinTo.title)}</ui5-tag>` : ''}<span class="grow"></span>${searchBoxLite('Search for Apps', R.fq, v => { R.fq = v; render(); })}<ui5-segmented-button><ui5-segmented-button-item icon="grid" ${R.finder === 'grid' ? 'selected' : ''} data-cb="${cb(() => { R.finder = 'grid'; render(); })}"></ui5-segmented-button-item><ui5-segmented-button-item icon="list" ${R.finder === 'list' ? 'selected' : ''} data-cb="${cb(() => { R.finder = 'list'; render(); })}"></ui5-segmented-button-item></ui5-segmented-button></div>
      <div class="wzs-fgrid ${R.finder}">${list.map(card).join('') || '<p class="muted small">No apps found.</p>'}</div></section></div>`;
  }
  function searchBoxLite(ph, v, fn) { return `<span class="wzs-sbl"><input placeholder="${esc(ph)}" value="${esc(v)}" data-enter="${cb(el => fn(el.value))}" data-chg="${cb(el => fn(el.value))}">${ico('search')}</span>`; }
  function wireFinder(s, ctx) {
    const root = $('.wzs-finder'); if (!root) return; const m = me();
    root.addEventListener('click', e => {
      const l = e.target.closest('[data-launch]'); if (l) { openApp(s, WZ.item(l.dataset.launch)); return; }
      const p = e.target.closest('[data-pin]'); if (p) { const g = WZ.item(ctx.q.pin) || m.myGroups.find(x => x.id === ctx.q.pin); if (!g._orig && WZ.item(ctx.q.pin)) g._orig = [...g.apps]; if (!g.apps.includes(p.dataset.pin)) { g.apps.push(p.dataset.pin); commit(`Added to ${g.title}`); } return; }
    });
  }
  function results(s, ctx) {
    const q = String(ctx.q.q || ''); const hits = apps(s).filter(a => [a.title, a.sub, a.keywords, a.info].join(' ').toLowerCase().includes(q.toLowerCase()));
    const where = a => { const st = set(s); if (st.viewMode === 'Groups') return groups(s).filter(x => x.apps.includes(a.id)).map(x => x.g.title); return spaces(s).flatMap(sp => (sp.pages || []).map(WZ.item).filter(p => p && p.sections.some(sec => sec.cols.some(c => c.items.some(i => i.id === a.id)))).map(p => `${sp.title} › ${p.title}`)); };
    return `<div class="wzs-page"><h1>Search Results</h1><p class="muted">${hits.length} app${hits.length === 1 ? '' : 's'} found for "${esc(q)}"</p><div class="wzs-res">${hits.map(a => `<a class="wzs-rrow" data-app="${a.id}">${ico(a.icon || 'product')}<span><b>${esc(a.title)}</b><i>${esc(a.sub || '')}</i></span><span class="small muted">${esc(where(a).join(', ') || 'App Finder')}</span></a>`).join('') || illus('NoSearchResults', 'No matching apps', 'Try another term, or look in the App Finder.')}</div></div>`;
  }

  /* ---------- app container: the opened app ---------- */
  let _tpl; const TPLS = () => _tpl || (_tpl = {
    leave: { cols: ['Type', 'From', 'To', 'Days', 'Status'], create: [['Type', ['Annual Leave', 'Sick Leave', 'Special Leave']], ['From', 'text', '2027-01-04'], ['To', 'text', '2027-01-08'], ['Note', 'textarea']], rows: [['Annual Leave', '2026-12-22', '2026-12-24', 3, 'Approved'], ['Sick Leave', '2026-11-03', '2026-11-04', 2, 'Approved'], ['Annual Leave', '2027-02-16', '2027-02-20', 5, 'Pending']], head: 'Remaining: Annual Leave 18 days · Sick Leave 4 days · Special Leave 3 days' },
    badge: { cols: ['Badge', 'Employee', 'Building', 'Valid To', 'Status'], create: [['Building', ['WDF01', 'WDF03', 'Bangalore Campus', 'Palo Alto']], ['Reason', ['New badge', 'Lost badge', 'Renewal']], ['Note', 'textarea']], rows: [['100245', S.me.name, 'WDF01', '2027-01-11', 'Active'], ['100377', 'Thomas Hardy', 'Bangalore Campus', '2027-06-30', 'Active'], ['100391', 'Maria Anders', 'WDF03', '2026-12-01', 'Expired']] },
    order: { cols: ['Sales Order', 'Customer', 'Net Value', 'Created On', 'Status'], create: [['Customer', ['Alfreds Futterkiste', 'Ernst Handel', 'Island Trading', 'Ricardo Adocicados']], ['Material', ['Notebook Basic 15', 'Laser Allround Pro', 'Ergo Screen E-I']], ['Quantity', 'text', '10'], ['Sales Organization', 'text', '$SalesOrganization']], rows: [['4500017123', 'Ernst Handel', '12,480.00 EUR', '2026-12-10', 'In Approval'], ['4500017118', 'Alfreds Futterkiste', '3,250.00 EUR', '2026-12-08', 'Open'], ['4500017102', 'Island Trading', '845.20 EUR', '2026-12-01', 'Completed']] },
    customer: { cols: ['Customer', 'City', 'Country', 'Revenue (YTD)', 'Status'], create: [['Name', 'text'], ['City', 'text'], ['Country', ['Germany', 'India', 'United Kingdom', 'United States']]], rows: [['Alfreds Futterkiste', 'Berlin', 'Germany', '128,400 EUR', 'Active'], ['Ernst Handel', 'Graz', 'Austria', '96,210 EUR', 'Active'], ['Island Trading', 'Cowes', 'United Kingdom', '22,780 EUR', 'Blocked']] },
    product: { cols: ['Product', 'Category', 'Price', 'Stock', 'Status'], create: [['Product', 'text'], ['Category', ['Notebooks', 'Printers', 'Screens', 'Accessories']], ['Price', 'text', '499.00']], rows: [['Notebook Basic 15', 'Notebooks', '956.00 EUR', 25, 'Available'], ['Laser Allround Pro', 'Printers', '349.00 EUR', 0, 'Out of Stock'], ['Ergo Screen E-I', 'Screens', '230.00 EUR', 64, 'Available']] },
    def: { cols: ['ID', 'Description', 'Owner', 'Changed On', 'Status'], create: [['Description', 'text'], ['Owner', 'text', S.me.name]], rows: [['1001', 'First item', S.me.name, '2026-12-01', 'Open'], ['1002', 'Second item', 'Maria Anders', '2026-12-05', 'In Process'], ['1003', 'Third item', 'Thomas Hardy', '2026-12-09', 'Completed']] }
  });
  const tplOf = a => { const t = (a.title + ' ' + a.semObj).toLowerCase(); return /leave/.test(t) ? 'leave' : /badge/.test(t) ? 'badge' : /sales ?order|order/.test(t) ? 'order' : /customer/.test(t) ? 'customer' : /product/.test(t) ? 'product' : 'def'; };
  const appData = a => { const w = W(); w.appData = w.appData || {}; if (!w.appData[a.id]) { w.appData[a.id] = TPLS()[tplOf(a)].rows.map(r => [...r]); } return w.appData[a.id]; };
  const stDesign = v => /Approved|Active|Completed|Available/.test(v) ? 'Positive' : /Pending|Approval|Open|In Process/.test(v) ? 'Information' : /Expired|Blocked|Out of|Rejected|Withdrawn/.test(v) ? 'Negative' : 'Neutral';
  function inboxTasks() {
    if (typeof SB !== 'undefined' && SB.pages && SB.pages.monitoring && !(S.build.instances || []).some(i => i.tasks && i.tasks.length)) { try { SB.pages.monitoring({ parts: ['monitoring', 'instances'], q: {} }); } catch (e) { /* data only */ } }
    return (S.build.instances || []).flatMap(i => (i.tasks || []).filter(t => t.status === 'READY' || t.status === 'RESERVED').map(t => Object.assign(t, { _inst: i.id }))).sort((a, b) => (b.created || 0) - (a.created || 0));
  }
  function decide(t, ok, vals) {
    const i = S.build.instances.find(x => x.id === t._inst);
    if (i && i.run && SB.pa && SB.pa.taskDone) { SB.pa.taskDone(i, t, t.kind === 'Form' ? 'submit' : ok ? 'approve' : 'reject', vals); return; }
    t.status = 'COMPLETED'; t.processor = S.me.email; t.decision = ok ? 'approve' : 'reject';
    if (i) { i.logs.push({ t: `Task "${t.subject}" completed by ${S.me.email} (${ok ? 'Approve' : 'Reject'})`, at: Date.now() }, { t: 'Workflow Completed', at: Date.now() + 2e3 }); i.status = 'Completed'; i.completed = Date.now(); }
  }
  WZ.inbox = { list: inboxTasks, decide }; // also used by SAP Task Center
  const tfVals = () => Object.fromEntries([...document.querySelectorAll('[data-tf]')].map(el => [el.dataset.tf, el.tagName === 'UI5-CHECKBOX' ? el.checked : el.value]));
  function inboxApp(s, a, ctx) {
    const list = inboxTasks(); const sel = list.find(t => t.id === ctx.parts[4]) || list[0];
    const inst = sel && S.build.instances.find(x => x.id === sel._inst);
    return `<div class="wzs-inbox"><aside><div class="wzs-ibh"><b>My Inbox (${list.length})</b></div>${list.map(t => `<a class="${sel === t ? 'on' : ''}" href="${SH(s, `app/${a.id}/${t.id}`)}"><b>${esc(t.subject)}</b><span class="small muted">${esc(inst && inst.id === t._inst ? inst.name : (S.build.instances.find(x => x.id === t._inst) || {}).name || '')}</span><span class="small muted">${new Date(t.created).toLocaleString()} · ${t.status === 'RESERVED' ? 'Claimed by you' : 'Ready'}</span></a>`).join('') || '<p class="muted small" style="padding:1rem">No tasks. Tasks from processes you started in SAP Build Process Automation appear here.</p>'}</aside>
      <section>${sel ? `<div class="wzs-ibd"><h2>${esc(sel.subject)}</h2><div class="wz-kv"><span>Created On</span><b>${new Date(sel.created).toLocaleString()}</b><span>Process</span><b>${esc(inst ? inst.name : '')}</b><span>Priority</span><b>${esc(sel.prio || 'Medium')}</b><span>Recipients</span><b>${esc((sel.users || []).join(', '))}${sel.groups && sel.groups.length ? ' · ' + esc(sel.groups.join(', ')) : ''}</b><span>Status</span><b>${sel.status === 'RESERVED' ? 'Claimed by you' : 'Ready'}</b></div>
        ${sel.desc ? `<p>${esc(sel.desc)}</p>` : ''}${sel.fields && sel.fields.length ? `<h4>${esc(sel.stepName || 'Form')}</h4><div class="wzs-tf">${sel.fields.map(f => `<label class="small muted">${esc(f.label)}</label>${f.type === 'Checkbox' ? `<ui5-checkbox data-tf="${esc(f.label)}" ${f.value === true || f.value === 'true' ? 'checked' : ''} ${f.ro ? 'disabled' : ''}></ui5-checkbox>` : `<ui5-input data-tf="${esc(f.label)}" value="${esc(f.value)}" ${f.ro ? 'readonly' : ''}></ui5-input>`}`).join('')}</div>` : inst && inst.ctx ? `<h4>Details</h4><div class="wz-kv">${Object.entries(inst.ctx.startEvent || {}).map(([k, v]) => `<span>${esc(k)}</span><b>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</b>`).join('')}</div>` : ''}
        ${sel.kind === 'Approval' || (sel.fields && sel.fields.length) ? `<div class="wzs-tf"><label class="small muted">Comment</label><ui5-textarea data-tf="Comment" rows="2"></ui5-textarea></div>` : ''}
        <div class="wzs-ibbar">${sel.kind === 'Form' ? `<ui5-button design="Emphasized" id="wzsSubmit" data-cb="${cb(() => { decide(sel, true, tfVals()); commit('Task submitted'); })}">Submit</ui5-button>` : `<ui5-button design="Positive" id="wzsApprove" data-cb="${cb(() => { decide(sel, true, tfVals()); commit('Task approved'); })}">Approve</ui5-button><ui5-button design="Negative" id="wzsReject" data-cb="${cb(() => { decide(sel, false, tfVals()); commit('Task rejected'); })}">Reject</ui5-button>`}<ui5-button data-cb="${cb(() => { sel.status = sel.status === 'RESERVED' ? 'READY' : 'RESERVED'; sel.processor = sel.status === 'RESERVED' ? S.me.email : ''; commit(sel.status === 'RESERVED' ? 'Task claimed' : 'Task released'); })}">${sel.status === 'RESERVED' ? 'Release' : 'Claim'}</ui5-button><ui5-button design="Transparent" icon="history" data-cb="${cb(() => infoDlg('Log', (inst ? inst.logs : []).map(l => `<div class="small">${new Date(l.at).toLocaleString()}: ${esc(l.t)}</div>`).join(''), 'sm'))}">Show Log</ui5-button></div></div>` : illus('NoTasks', 'No tasks', 'You are all caught up.')}</section></div>`;
  }
  function listApp(s, a, ctx) {
    const k = tplOf(a); const T = TPLS()[k]; const rows = appData(a); const key = ctx.parts[4]; const m = me(); const q = (R.aq || {})[a.id] || '';
    const openCreate = () => form({ title: k === 'leave' ? 'Create Leave Request' : `Create ${a.title.replace(/^(Manage|Create|My)\s+/, '')}`, fields: T.create.map(([n, t, v]) => Array.isArray(t) ? { name: n, label: n, type: 'select', req: true, options: t } : { name: n, label: n, type: t || 'text', req: t !== 'textarea', value: String(v || '').startsWith('$') ? m.defaults[v.slice(1)] || '' : v }), submit: 'Create', onSubmit: v => {
      const id = String(Math.max(0, ...rows.map(r => parseInt(String(r[0]).replace(/\D/g, '')) || 0)) + 1); const today = new Date().toISOString().slice(0, 10);
      const r = k === 'leave' ? [v.Type, v.From, v.To, Math.max(1, Math.round((new Date(v.To) - new Date(v.From)) / 864e5) + 1 || 1), 'Pending'] : k === 'badge' ? [id, S.me.name, v.Building, '2027-12-31', 'Requested'] : k === 'order' ? [id, v.Customer, `${(parseFloat(v.Quantity) || 1) * 95.6} EUR`, today, 'Open'] : k === 'customer' ? [v.Name, v.City, v.Country, '0 EUR', 'Active'] : k === 'product' ? [v.Product, v.Category, `${v.Price} EUR`, 0, 'Available'] : [id, v.Description, v.Owner, today, 'Open'];
      rows.unshift(r);
      if (k === 'leave' || k === 'badge') later(4000, () => { r[4] = k === 'leave' ? 'Approved' : 'Active'; m.notifs.unshift({ id: uid('n'), t: Date.now(), title: k === 'leave' ? `Your leave request for ${r[1]} - ${r[2]} was approved` : `Your badge ${r[0]} is ready for pick-up`, desc: k === 'leave' ? 'Approved by Maria Anders' : `Building ${r[2]}, reception`, prio: 'Medium', type: k === 'leave' ? 'Leave' : 'Badges', read: false, app: a.id }); });
      commit(k === 'leave' ? 'Leave request submitted' : 'Created');
    } });
    if (key !== undefined && rows[+key]) {
      const r = rows[+key];
      return `<div class="wzs-obj"><div class="wzs-objh"><div><h2>${esc(String(r[0]))}</h2><span class="muted">${esc(String(r[1]))}</span></div><span class="grow"></span><ui5-tag design="${stDesign(r[4])}">${esc(String(r[4]))}</ui5-tag></div>
        <div class="wzs-objb"><h4>General Information</h4><div class="wz-kv">${T.cols.map((c, i) => `<span>${esc(c)}</span><b>${esc(String(r[i]))}</b>`).join('')}</div>
        <div class="wzs-ibbar">${k === 'leave' && r[4] === 'Pending' ? `<ui5-button data-cb="${cb(() => { r[4] = 'Withdrawn'; commit('Leave request withdrawn'); })}">Withdraw</ui5-button>` : ''}<ui5-button design="Emphasized" data-cb="${cb(() => form({ title: 'Edit', fields: T.cols.slice(0, 4).map((c, i) => ({ name: 'f' + i, label: c, value: String(r[i]) })), submit: 'Save', onSubmit: v => { T.cols.slice(0, 4).forEach((c, i) => { r[i] = v['f' + i]; }); commit('Saved'); } }))}">Edit</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => confirmDlg('Delete', `Delete ${r[0]}?`, () => { rows.splice(+key, 1); go(SH(s, 'app/' + a.id)); save(); }, 'Delete', true))}">Delete</ui5-button></div></div></div>`;
    }
    const shown = rows.map((r, i) => [r, i]).filter(([r]) => !q || r.join(' ').toLowerCase().includes(q.toLowerCase()));
    return `<div class="wzs-lr"><div class="wzs-lrh"><h2>${esc(a.title)}</h2>${a.sub ? `<span class="muted">${esc(a.sub)}</span>` : ''}${T.head ? `<div class="wzs-lrkpi">${esc(T.head)}</div>` : ''}
      <div class="wzs-fbar2"><span class="wzs-sbl"><input placeholder="Search" value="${esc(q)}" data-enter="${cb(el => { R.aq = R.aq || {}; R.aq[a.id] = el.value; render(); })}">${ico('search')}</span><ui5-button design="Emphasized" data-cb="${cb(el => { const i = el.previousElementSibling.querySelector('input'); R.aq = R.aq || {}; R.aq[a.id] = i.value; render(); })}">Go</ui5-button></div></div>
      <div class="wzs-lrt"><div class="wzs-tbar"><b>${k === 'leave' ? 'My Leave Requests' : 'Items'} (${shown.length})</b><span class="grow"></span><ui5-button design="Transparent" id="wzsCreate" data-cb="${cb(openCreate)}">Create</ui5-button></div>
      <table class="wz-tbl"><tr>${T.cols.map(c => `<th>${esc(c)}</th>`).join('')}<th></th></tr>${shown.map(([r, i]) => `<tr class="wzs-row" data-cb="${cb(() => go(SH(s, `app/${a.id}/${i}`)))}">${r.map((c, j) => `<td>${j === 4 ? `<ui5-tag design="${stDesign(c)}">${esc(String(c))}</ui5-tag>` : j === 0 ? `<b>${esc(String(c))}</b>` : esc(String(c))}</td>`).join('')}<td>${ico('slim-arrow-right')}</td></tr>`).join('') || `<tr><td colspan="6" class="muted">No data</td></tr>`}</table></div></div>`
      + (/^create/i.test(a.title) && !ctx.q.list ? `<span hidden data-autocreate="1"></span>` : '');
  }
  function appView(s, ctx) {
    const a = WZ.item(ctx.parts[3]); if (!a || a.type !== 'App') return illus('PageNotFound', 'App not found', 'The app was removed or is no longer assigned to your roles.');
    if (!WZ.visibleApps(s).has(a.id)) return illus('UnableToLoad', 'Not authorized', `None of your roles in this site include "${esc(a.title)}". An administrator assigns apps to roles in the Content Manager.`);
    return /WorkflowTask|inbox/i.test(a.semObj + a.title) ? inboxApp(s, a, ctx) : listApp(s, a, ctx);
  }

  /* ---------- the page function the Site Manager calls ---------- */
  WZ.sitePage = (id, ctx) => {
    const s = site(id); if (!s) return illus('PageNotFound', 'Site not found', 'The site was deleted.', `<ui5-button data-cb="${cb(() => go(H('sites')))}">Site Directory</ui5-button>`);
    const st = set(s); const m = me(); const view = ctx.parts[2] || ''; if (!['', 'space', 'myspace'].includes(view) || (R.edit && R._site !== s.id)) { if (st.viewMode !== 'Groups' || view) { R.edit = false; R.draft = null; } } R._site = s.id;
    const th = THEMES[m.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'SAP Evening Horizon' : 'SAP Morning Horizon') : (m.theme || st.theme)] || 'mh';
    let title = 'Home', body = '', back = false, after = null, cur = null;
    if (view === 'signedout') return { full: true, cls: 'wzs-out', html: `<div class="wzs-signout">${ico('log')}<h2>You have been signed out</h2><p class="muted">Close the browser tab to end your session, or sign in again.</p><ui5-button design="Emphasized" id="wzsSignIn" data-cb="${cb(() => go(SH(s)))}">Sign In Again</ui5-button><a href="${H('sites')}">Site Manager</a></div>` };
    if (view === 'app') { const a = WZ.item(ctx.parts[3]); title = a ? a.title : 'App'; back = true; body = appView(s, ctx); after = () => { if ($('[data-autocreate]')) { history.replaceState(null, '', location.hash + (location.hash.includes('?') ? '&' : '?') + 'list=1'); $('#wzsCreate')?.click(); } }; }
    else if (view === 'finder') { title = 'App Finder'; back = true; body = finder(s, st, ctx); after = () => wireFinder(s, ctx); }
    else if (view === 'search') { title = 'Search'; back = true; body = results(s, ctx); after = () => $$('.wzs-res [data-app]').forEach(el => el.addEventListener('click', () => openApp(s, WZ.item(el.dataset.app)))); }
    else if (st.viewMode === 'Groups') { body = groupsHome(s, st, ctx); after = () => wireGroups(s); }
    else if (view === 'myspace' && st.mySpace === 'Yes') {
      cur = 'my'; const pg = { id: 'mySpace', title: 'My Space', sections: m.mySpaceSecs.map(x => ({ id: x.id, title: x.title, show: true, cols: [{ items: x.items }] })) };
      body = spaceNav(s, st, cur) + pageView(s, st, pg) + (R.edit ? '' : `<div class="wzs-myadd"><ui5-button icon="add" id="wzsAddContent" data-cb="${cb(() => startEdit(s))}">Add Content</ui5-button></div>`);
      after = () => { wirePage(s, pg); const sb = $('#wzsSaveEdit'); if (sb) sb.dataset.cb = cb(() => { m.mySpaceSecs = R.draft.map(x => ({ id: x.id, title: x.title, items: x.cols.flatMap(c => c.items) })); R.edit = false; R.draft = null; commit('My Space saved'); }); };
    } else {
      const sps = spaces(s); const sp = view === 'space' ? sps.find(x => x.id === ctx.parts[3]) : sps[0]; cur = sp && sp.id;
      const pg = currentPage(s, ctx);
      body = spaceNav(s, st, cur) + (pg ? pageView(s, st, pg) : `<div class="wzs-page">${illus('NoData', 'No spaces', 'No spaces are assigned to your roles in this site. An administrator assigns spaces to roles in the Content Manager.')}</div>`);
      after = () => pg && wirePage(s, pg);
    }
    const html = `<div class="wzs t-${th} ${m.touch ? 'touch' : ''} ${m.tiles === 'Large' || st.tileSize !== 'Small' ? '' : 'small'} menu-${st.menu.toLowerCase()}">${header(s, st, title, back)}<div class="wzs-body">${body}</div></div>`;
    return { full: true, cls: 'wzs-pg', html, title: `${title} · ${s.name}`, after: () => {
      $$('.wzs [data-app]').forEach(el => { if (el.closest('.wzs-sug,.wzs-res,.wzs-page.edit,.wzs-fgrid')) return; el.addEventListener('click', () => openApp(s, WZ.item(el.dataset.app))); });
      if (after) after();
    } };
  };
})();
