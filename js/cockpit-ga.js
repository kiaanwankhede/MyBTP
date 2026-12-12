/* BTP Cockpit, global account level. Built from SAP Help "Account Administration in the Cockpit"
   (help.sap.com/docs/btp, sections Navigate in the Cockpit, Personalizing the Home Screen, Managing Global Accounts,
   Managing Directories, Managing Subaccounts) and the onboarding tutorials on developers.sap.com.
   Screens: Home (cards), Account Explorer, directories, subaccount create/edit/move/delete, Global Account Settings,
   Switch Global Account, Legal Information, user Settings > Notifications, notifications bell. */
'use strict';
(function () {
  const C = window.Cockpit; const base = '#/cockpit';
  const h = p => `${base}/ga/${p}`;
  const SA = id => S.subaccounts.find(s => s.id === id);
  const DIR = id => S.directories.find(d => d.id === id);
  const UI = { editHome: false, draft: null, quick: '', aeTab: 'ds', saView: 'tiles', search: '', fRegion: '', fProd: '', fLabel: '', collapsed: {}, moveMode: false };
  C.UI = UI;

  /* ---------- data upgrade: new fields for screens added after the first version ---------- */
  const HOME_CARDS = [
    { id: 'freq', t: 'Frequently Used Instances and Subscriptions' }, { id: 'quick', t: 'Subaccount Quick Access' }, { id: 'fav', t: 'Favorites' },
    { id: 'info', t: 'Information Resources' }, { id: 'news', t: "What's New for the Services" }, { id: 'community', t: 'SAP Community' }, { id: 'hints', t: 'Helpful Cockpit Hints and News' }];
  function ensure() {
    const g = S.ga;
    if (!g.home) g.home = { cards: HOME_CARDS.map(c => c.id), favs: [{ kind: 'sa', id: 'sa-ai' }] };
    if (!g.settings) g.settings = { analytics: false, forceDelete: false, privacyLink: '', defaultGa: false, cookies: false, desc: 'Learning global account' };
    if (!g.notif) g.notif = { prefs: {}, items: [{ id: uid('n'), t: 'Welcome to MyBTP', d: 'This dummy global account is ready. Nothing here is real.', at: now(), read: false, prio: 'None' }] };
    if (!S.directories.every(d => 'manageUsers' in d)) S.directories.forEach(d => { if (!('manageUsers' in d)) d.manageUsers = !!d.manageAuth; });
    S.subaccounts.forEach(s => { if (!s.state) s.state = 'OK'; if (!s.createdBy) s.createdBy = S.me.email; });
    S.directories.forEach(d => { if (!d.createdBy) d.createdBy = S.me.email; if (!d.guid) d.guid = guid(); });
  }
  C.ensure = ensure;
  C.notify = (t, d, prio = 'None') => { ensure(); S.ga.notif.items.unshift({ id: uid('n'), t, d, at: now(), read: false, prio }); };

  /* ---------- labels: stored as "name:value" strings; edited as name + values (tokens) ---------- */
  const labelList = arr => (arr || []).map(l => `<ui5-tag design="Set2" color-scheme="6" hide-state-icon>${esc(l)}</ui5-tag>`).join(' ');
  C.labelList = labelList;
  const allLabelNames = () => [...new Set([...S.subaccounts, ...S.directories].flatMap(x => x.labels || []).map(l => l.split(':')[0]))];

  /* ---------- the directory tree ---------- */
  const children = id => ({ dirs: S.directories.filter(d => (d.parent || null) === (id || null)), subs: S.subaccounts.filter(s => (s.dir || null) === (id || null)) });
  const dirPath = id => { const out = []; let d = DIR(id); while (d) { out.unshift(d); d = d.parent ? DIR(d.parent) : null; } return out; };
  const descendants = id => { const out = []; (function walk(x) { S.directories.filter(d => d.parent === x).forEach(d => { out.push(d); walk(d.id); }); })(id); return out; };
  const depthOf = id => dirPath(id).length; // number of directory levels down to id
  const parentOptions = exclude => [{ v: '', l: `${S.ga.name} (Global Account)` }, ...S.directories.filter(d => !exclude || (d.id !== exclude && !descendants(exclude).includes(d))).map(d => ({ v: d.id, l: `${'  '.repeat(depthOf(d.id))}${d.name} (Directory)` }))];
  const managedInPath = id => [...dirPath(id), ...descendants(id)].filter(d => d.manageEnt || d.manageUsers);

  /* ======================= HOME ======================= */
  C.GA.home = () => {
    ensure();
    const H = S.ga.home; const shown = UI.editHome ? UI.draft : H.cards;
    const cardHtml = id => {
      const def = HOME_CARDS.find(c => c.id === id); if (!def) return '';
      const rm = UI.editHome ? `<ui5-button slot="action" icon="decline" design="Transparent" tooltip="Remove from Home" data-cb="${cb(() => { UI.draft = UI.draft.filter(x => x !== id); render(); })}"></ui5-button>` : '';
      return `<ui5-card class="hcard"><ui5-card-header slot="header" title-text="${esc(def.t)}" ${id === 'quick' ? `subtitle-text="${plural(S.subaccounts.length, 'subaccount')}"` : ''}>${rm}</ui5-card-header><div class="hc-body">${CARD[id]()}</div></ui5-card>`;
    };
    const actions = UI.editHome
      ? btn('Edit Cards', editCards) + btn('Save', () => { S.ga.home.cards = UI.draft.slice(); UI.editHome = false; commit('Home saved'); }, 'primary') + btn('Cancel', () => { UI.editHome = false; render(); }, 'ghost')
      : btn('Edit Home', () => { UI.editHome = true; UI.draft = H.cards.slice(); render(); });
    return head(`Welcome, ${esc(S.me.name)}`, actions, `Global Account: ${esc(S.ga.name)}`) +
      learn('The <b>home screen</b> is the page you see after logging on to your global account. Its content is organized in <b>cards</b>. Choose <b>Edit Home</b> to remove cards or <b>Edit Cards</b> to show or hide any of the seven cards. Only your own view changes.', 'docs') +
      (shown.length ? `<div class="homegrid">${shown.map(cardHtml).join('')}</div>` : `<ui5-illustrated-message name="NoEntries" title-text="No cards on your home screen" subtitle-text="Choose Edit Home, then Edit Cards to show cards again."></ui5-illustrated-message>`);
  };
  const listItems = (items, empty) => items.length ? `<ui5-list separators="Inner">${items.join('')}</ui5-list>` : `<div class="nodata small">${empty}</div>`;
  const CARD = {
    freq: () => {
      const all = S.subaccounts.flatMap(s => [...s.subs.map(x => ({ s, name: svc(x.svc).name, kind: 'Subscription', st: x.status, at: x.created })), ...s.insts.map(x => ({ s, name: x.name, kind: `Instance · ${svc(x.svc).name}`, st: x.status, at: x.created }))]).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 6);
      return listItems(all.map(r => `<ui5-li icon="${r.kind === 'Subscription' ? 'action' : 'it-instance'}" description="${esc(r.kind)} · ${esc(r.s.name)}" additional-text="${esc(r.st)}" additional-text-state="${r.st === 'Subscribed' || r.st === 'Created' ? 'Positive' : 'Critical'}" data-cb="${cb(() => go(C.saH(r.s, 'instances')))}" type="Active">${esc(r.name)}</ui5-li>`), 'You have not used any instances or subscriptions yet.');
    },
    quick: () => `<ui5-input class="search" style="width:100%" placeholder="Search subaccounts" value="${esc(UI.quick)}" data-inp="${cb(el => { UI.quick = el.value; const pos = el.value; render(); const n = $('.hcard ui5-input'); if (n) { n.focus(); } })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>` +
      listItems(S.subaccounts.filter(s => !UI.quick || s.name.toLowerCase().includes(UI.quick.toLowerCase())).map(s => `<ui5-li icon="it-host" description="${(flag(s.region) + esc(region(s.region).label))}" additional-text="${s.usedForProd ? 'Production' : ''}" type="Active" data-cb="${cb(() => go(C.saH(s)))}">${esc(s.name)}</ui5-li>`), 'No subaccount matches.'),
    fav: () => listItems(S.ga.home.favs.map(f => { const o = f.kind === 'sa' ? SA(f.id) : DIR(f.id); if (!o) return ''; return `<ui5-li icon="${f.kind === 'sa' ? 'it-host' : 'folder-blank'}" description="${f.kind === 'sa' ? 'Subaccount' : 'Directory'}" type="Active" data-cb="${cb(() => go(f.kind === 'sa' ? C.saH(o) : `${base}/dir/${o.id}/overview`))}">${esc(o.name)}</ui5-li>`; }).filter(Boolean), 'No favorites yet. In the Account Explorer, choose Actions → Add to Favorites.'),
    info: () => listItems([
      ['SAP BTP documentation', 'https://help.sap.com/docs/btp'], ['SAP Discovery Center (missions and services)', 'https://discovery-center.cloud.sap/'],
      ['Tutorials for developers', 'https://developers.sap.com/'], ['SAP Learning', 'https://learning.sap.com/'], ['SAP for Me (contracts, support)', 'https://me.sap.com/']]
      .map(([t, u]) => `<ui5-li icon="course-book" type="Active" data-cb="${cb(() => window.open(u, '_blank', 'noopener'))}" additional-text="↗">${esc(t)}</ui5-li>`), ''),
    news: () => listItems([
      ['SAP AI Core', 'New foundation models in the generative AI hub model library'], ['SAP Build', 'Joule Studio: agents can now call actions from your own APIs'],
      ['Cloud Foundry Runtime', 'New buildpack versions available'], ['SAP HANA Cloud', 'Vector engine improvements'], ['SAP Document AI', 'More document types out of the box']]
      .map(([s, t]) => `<ui5-li icon="bell" description="${esc(s)}">${esc(t)}</ui5-li>`), '') + '<div class="hint small" style="padding:.25rem 1rem">Example entries (dummy).</div>',
    community: () => listItems([
      ['Questions about SAP BTP account administration', 'https://community.sap.com/t5/technology-q-a/qa-p/technology-questions'], ['SAP BTP blog posts', 'https://community.sap.com/t5/technology-blogs-by-sap/bg-p/technology-blog-sap'],
      ['SAP BTP, Cloud Foundry runtime discussions', 'https://community.sap.com/']].map(([t, u]) => `<ui5-li icon="discussion" type="Active" data-cb="${cb(() => window.open(u, '_blank', 'noopener'))}" additional-text="↗">${esc(t)}</ui5-li>`), ''),
    hints: () => listItems([
      'Use labels on subaccounts and directories, then filter by them in the Account Explorer.', 'The first item in the breadcrumbs is always your global account.',
      'Mark subaccounts you use often as favorites to reach them from Home.', 'Export the account structure to Microsoft Excel from the Account Explorer.', 'Ask Joule (top right) to list subaccounts or add users.']
      .map(t => `<ui5-li icon="hint" wrapping-type="Normal">${esc(t)}</ui5-li>`), ''),
  };
  function editCards() {
    form({ title: 'Edit Cards', size: 'sm', submit: 'Save', intro: 'Show or hide the cards on your home screen.',
      fields: HOME_CARDS.map(c => ({ name: c.id, label: c.t, type: 'switch', value: UI.draft.includes(c.id) })),
      onSubmit: v => { UI.draft = HOME_CARDS.map(c => c.id).filter(id => v[id]); setTimeout(render, 0); } });
  }

  /* ======================= ACCOUNT EXPLORER ======================= */
  const isFav = (kind, id) => S.ga.home.favs.some(f => f.kind === kind && f.id === id);
  const toggleFav = (kind, id) => { ensure(); if (isFav(kind, id)) S.ga.home.favs = S.ga.home.favs.filter(f => !(f.kind === kind && f.id === id)); else S.ga.home.favs.push({ kind, id }); commit(isFav(kind, id) ? 'Added to Favorites' : 'Removed from Favorites'); };
  const matchSa = s => (!UI.search || (s.name + ' ' + s.subdomain + ' ' + (s.labels || []).join(' ')).toLowerCase().includes(UI.search.toLowerCase())) && (!UI.fRegion || s.region === UI.fRegion) && (!UI.fProd || (UI.fProd === 'yes') === !!s.usedForProd) && (!UI.fLabel || (s.labels || []).some(l => l.split(':')[0] === UI.fLabel));
  const gaMenu = () => [{ label: 'Edit', icon: 'edit', fn: editGa }, { label: 'Create Subaccount', icon: 'add', fn: () => createSubaccount() }, { label: 'Create Directory', icon: 'add-folder', fn: () => createDirectory() }];
  const dirMenu = d => [{ label: 'Edit', icon: 'edit', fn: () => editDirectory(d) }, { label: 'Create Subaccount', icon: 'add', fn: () => createSubaccount(null, d.id) }, { label: 'Create Directory', icon: 'add-folder', fn: () => createDirectory(d.id) },
    { label: 'Move', icon: 'move', fn: () => moveEntity('dir', d) }, { label: isFav('dir', d.id) ? 'Remove from Favorites' : 'Add to Favorites', icon: 'favorite', fn: () => toggleFav('dir', d.id) }, null, { label: 'Delete', icon: 'delete', fn: () => deleteDirectory(d) }];
  const saMenu = s => [{ label: 'Edit', icon: 'edit', fn: () => editSubaccount(s) }, { label: 'Create as New Subaccount', icon: 'copy', fn: () => createFromExisting(s) }, { label: 'Move', icon: 'move', fn: () => moveEntity('sa', s) },
    { label: isFav('sa', s.id) ? 'Remove from Favorites' : 'Add to Favorites', icon: 'favorite', fn: () => toggleFav('sa', s.id) }, null, { label: 'Delete', icon: 'delete', fn: () => deleteSubaccount(s) }];
  C.saMenu = saMenu; C.dirMenu = dirMenu;
  const actBtn = items => `<ui5-button icon="overflow" design="Transparent" tooltip="Actions" data-menu="1" data-cb="${cb(el => showMenu(el, items))}"></ui5-button>`;
  const stateOf = s => s.state && s.state !== 'OK' ? ` ${badge(s.state)}` : '';

  C.GA.explorer = () => {
    ensure();
    const subs = S.subaccounts; const dirs = S.directories;
    const labels = allLabelNames();
    const rows = [{ kind: 'ga', depth: 0 }];
    const walk = (pid, depth) => {
      if (pid && UI.collapsed[pid]) return;
      children(pid).dirs.forEach(d => { rows.push({ kind: 'dir', o: d, depth }); walk(d.id, depth + 1); });
      children(pid).subs.filter(matchSa).forEach(s => rows.push({ kind: 'sa', o: s, depth }));
    };
    if (!UI.collapsed.ga) walk(null, 1);
    const hasKids = id => children(id).dirs.length + children(id).subs.length > 0;
    const twisty = (id, on) => on ? `<ui5-icon class="twisty" name="${UI.collapsed[id] ? 'navigation-right-arrow' : 'navigation-down-arrow'}" data-cb="${cb(() => { UI.collapsed[id] = !UI.collapsed[id]; render(); })}"></ui5-icon>` : '<span class="twisty"></span>';
    const nameCell = r => {
      const pad = `style="padding-left:${r.depth * 1.25}rem"`;
      if (r.kind === 'ga') return `<span class="tname" ${pad}>${twisty('ga', true)}<ui5-icon name="globe"></ui5-icon><b>${esc(S.ga.name)}</b></span>`;
      if (r.kind === 'dir') return `<span class="tname" ${pad}>${twisty(r.o.id, hasKids(r.o.id))}<ui5-icon name="folder-blank"></ui5-icon><a href="${base}/dir/${r.o.id}/overview">${esc(r.o.name)}</a>${isFav('dir', r.o.id) ? ' <ui5-icon class="fav" name="favorite"></ui5-icon>' : ''}</span>`;
      return `<span class="tname" ${pad}><span class="twisty"></span><ui5-icon name="it-host"></ui5-icon><a href="${C.saH(r.o)}">${esc(r.o.name)}</a>${isFav('sa', r.o.id) ? ' <ui5-icon class="fav" name="favorite"></ui5-icon>' : ''}${stateOf(r.o)}</span>`;
    };
    const typeOf = r => r.kind === 'ga' ? 'Global Account' : r.kind === 'dir' ? `Directory${r.o.manageEnt || r.o.manageUsers ? ` (${[r.o.manageEnt && 'Entitlements', r.o.manageUsers && 'Users'].filter(Boolean).join(', ')} managed)` : ''}` : 'Subaccount';
    const tree = `<div class="tablewrap">${UI.moveMode ? `<ui5-message-strip design="Information" hide-close-button style="margin:.5rem">Drag a subaccount or directory onto a directory or the global account to move it. Choose Done when you are finished.</ui5-message-strip>` : ''}
      <ui5-table id="aeTree" overflow-mode="Popin">
      <ui5-table-header-row slot="headerRow"><ui5-table-header-cell min-width="18rem">Name</ui5-table-header-cell><ui5-table-header-cell>Type</ui5-table-header-cell><ui5-table-header-cell>Region</ui5-table-header-cell><ui5-table-header-cell>Subdomain</ui5-table-header-cell><ui5-table-header-cell>Environment</ui5-table-header-cell><ui5-table-header-cell>Labels</ui5-table-header-cell><ui5-table-header-cell width="4rem" horizontal-align="End">Actions</ui5-table-header-cell></ui5-table-header-row>
      ${rows.map(r => `<ui5-table-row row-key="${r.kind}:${r.o ? r.o.id : 'ga'}" ${UI.moveMode && r.kind !== 'ga' ? 'movable' : ''}>
        <ui5-table-cell>${nameCell(r)}</ui5-table-cell><ui5-table-cell>${typeOf(r)}</ui5-table-cell>
        <ui5-table-cell>${r.kind === 'sa' ? (flag(r.o.region) + esc(region(r.o.region).label)) : r.kind === 'ga' ? '' : ''}</ui5-table-cell>
        <ui5-table-cell><span class="mono small">${esc(r.kind === 'sa' ? r.o.subdomain : r.kind === 'ga' ? S.ga.subdomain : '')}</span></ui5-table-cell>
        <ui5-table-cell>${r.kind === 'sa' ? 'Multi-Environment' : ''}</ui5-table-cell>
        <ui5-table-cell>${r.kind === 'ga' ? '' : labelList(r.o.labels)}</ui5-table-cell>
        <ui5-table-cell horizontal-align="End">${actBtn(r.kind === 'ga' ? gaMenu() : r.kind === 'dir' ? dirMenu(r.o) : saMenu(r.o))}</ui5-table-cell></ui5-table-row>`).join('')}
      </ui5-table></div>`;
    const saTile = s => `<div class="tile" data-cb="${cb(() => go(C.saH(s)))}">
        <div class="row"><ui5-icon name="it-host" class="tile-ic"></ui5-icon><h3 style="margin:0">${esc(s.name)}</h3><span class="right">${isFav('sa', s.id) ? '<ui5-icon class="fav" name="favorite"></ui5-icon>' : ''}${actBtn(saMenu(s))}</span></div>
        <div class="kv" style="margin-top:.5rem"><span>Provider:</span><span>${esc(region(s.region).provider)}</span><span>Region:</span><span>${(flag(s.region) + esc(region(s.region).label))}</span><span>Environment:</span><span>Multi-Environment</span>${s.dir ? `<span>Directory:</span><span>${esc(DIR(s.dir).name)}</span>` : ''}${s.labels.length ? `<span>Labels:</span><span>${labelList(s.labels)}</span>` : ''}</div>${stateOf(s)}</div>`;
    const saTable = table([{ h: 'Name', f: s => `<a href="${C.saH(s)}">${esc(s.name)}</a>${stateOf(s)}` }, { h: 'Region', f: s => (flag(s.region) + esc(region(s.region).label)) }, { h: 'Subdomain', f: s => `<span class="mono small">${esc(s.subdomain)}</span>` },
      { h: 'Parent', f: s => esc(s.dir ? DIR(s.dir).name : S.ga.name) }, { h: 'Used for Production', f: s => s.usedForProd ? 'Yes' : 'No' }, { h: 'Labels', f: s => labelList(s.labels) }, { h: 'Actions', w: '5rem', f: s => actBtn(saMenu(s)) }], subs.filter(matchSa), { empty: 'No subaccounts match your filters.' });
    const filters = `<div class="hdr toolbar">${searchBox(UI.search, v => { UI.search = v; render(); }, 'Search by name, subdomain or label')}
        <ui5-select style="width:14rem" data-chg="${cb(el => { UI.fRegion = el.value; render(); })}"><ui5-option value="" ${!UI.fRegion ? 'selected' : ''}>All Regions</ui5-option>${REGIONS.map(r => `<ui5-option value="${r.code}" ${UI.fRegion === r.code ? 'selected' : ''}>${esc(r.label)}</ui5-option>`).join('')}</ui5-select>
        <ui5-select style="width:13rem" data-chg="${cb(el => { UI.fProd = el.value; render(); })}"><ui5-option value="" ${!UI.fProd ? 'selected' : ''}>Used for Production: All</ui5-option><ui5-option value="yes" ${UI.fProd === 'yes' ? 'selected' : ''}>Used for Production: Yes</ui5-option><ui5-option value="no" ${UI.fProd === 'no' ? 'selected' : ''}>Used for Production: No</ui5-option></ui5-select>
        <ui5-select style="width:12rem" data-chg="${cb(el => { UI.fLabel = el.value; render(); })}"><ui5-option value="" ${!UI.fLabel ? 'selected' : ''}>All Labels</ui5-option>${labels.map(l => `<ui5-option value="${esc(l)}" ${UI.fLabel === l ? 'selected' : ''}>${esc(l)}</ui5-option>`).join('')}</ui5-select></div>`;
    const viewBar = `<div class="toolbar"><span class="grow"></span>${UI.aeTab === 'ds' ? btn(UI.moveMode ? 'Done' : 'Move', () => { UI.moveMode = !UI.moveMode; render(); }, UI.moveMode ? 'primary' : '', 'icon="move"') + btn('Export', exportStructure, '', 'icon="excel-attachment"') : seg(['Tiles', 'Table'], UI.saView === 'tiles' ? 'Tiles' : 'Table', t => { UI.saView = t.toLowerCase(); render(); })}</div>`;
    const html = head(`Global Account: ${esc(S.ga.name)} - Account Explorer`,
        menuBtn('Create', [{ label: 'Subaccount', icon: 'it-host', fn: () => createSubaccount() }, { label: 'Directory', icon: 'folder-blank', fn: () => createDirectory() }, null, { label: 'Create from Existing Subaccount', icon: 'copy', fn: () => createFromExisting() }], 'primary') +
        btn('Switch Global Account', switchGa, 'ghost') + `<ui5-button icon="action-settings" design="Transparent" tooltip="Global Account Settings" data-cb="${cb(gaSettings)}"></ui5-button>`,
        `All: ${plural(dirs.length, 'directory').replace('directorys', 'directories')}, ${plural(subs.length, 'subaccount')} | Subdomain: <span class="mono">${esc(S.ga.subdomain)}</span> <ui5-button class="inl" design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => copy(S.ga.subdomain))}"></ui5-button> | Commercial model: ${esc(S.ga.commercial)} | <ui5-link data-cb="${cb(() => C.auditLog())}" end-icon="inspect">Open in Audit Log Viewer</ui5-link>`) +
      filters +
      tabsCb([{ id: 'ds', label: `Directories & Subaccounts (${dirs.length + subs.length})` }, { id: 'sa', label: `Subaccounts (${subs.length})` }], UI.aeTab, id => { UI.aeTab = id; UI.moveMode = false; render(); }) +
      learn('<b class="k">Account model:</b> a <b>global account</b> holds <b>directories</b> (optional folders) and <b>subaccounts</b>. The structure can be up to 7 levels deep: the global account at the top, a subaccount at the bottom, so up to 5 levels of directories in between. A subaccount sits in one <b>region</b>.', 'docs') +
      viewBar + (UI.aeTab === 'ds' ? tree : UI.saView === 'tiles' ? `<div class="cards">${subs.filter(matchSa).map(saTile).join('') || '<div class="muted">No subaccounts match your filters.</div>'}</div>` : saTable) +
      `<p class="small" style="text-align:center;margin-top:1.5rem">Learn how <ui5-link href="https://help.sap.com/docs/btp/sap-business-technology-platform/account-model" target="_blank">global accounts and subaccounts relate to each other</ui5-link> and find <ui5-link href="https://help.sap.com/docs/btp/btp-admin-guide/setting-up-your-account-model" target="_blank">recommendations for setting up your account model</ui5-link>.</p>`;
    return { html, after: () => wireMove() };
  };
  function wireMove() {
    const t = $('#aeTree'); if (!t || !UI.moveMode) return;
    const keyOf = el => (el && el.getAttribute('row-key') || '').split(':');
    t.addEventListener('move-over', e => { const [sk] = keyOf(e.detail.source.element); const [dk, did] = keyOf(e.detail.destination.element); if (e.detail.destination.placement === 'On' && (dk === 'dir' || dk === 'ga') && !(sk === 'dir' && dk === 'dir' && did === keyOf(e.detail.source.element)[1])) e.preventDefault(); });
    t.addEventListener('move', e => {
      const [sk, sid] = keyOf(e.detail.source.element); const [dk, did] = keyOf(e.detail.destination.element);
      const target = dk === 'ga' ? null : did;
      if (sk === 'sa') { const s = SA(sid); s.dir = target; commit(`${s.name} moved to ${target ? DIR(target).name : S.ga.name}`); return; }
      const d = DIR(sid); if (target && (target === d.id || descendants(d.id).some(x => x.id === target))) { toast('A directory cannot be moved into itself'); return; }
      if (target && depthOf(target) + 1 + maxDepthBelow(d.id) > 5) { toast('The structure can have at most 5 levels of directories'); return; }
      d.parent = target; commit(`${d.name} moved`);
    });
  }
  const maxDepthBelow = id => { let m = 0; (function walk(x, n) { S.directories.filter(d => d.parent === x).forEach(d => { m = Math.max(m, n); walk(d.id, n + 1); }); })(id, 1); return m; };

  function exportStructure() {
    const rows = [['Name', 'Type', 'ID', 'Description', 'Path', 'Created On', 'Created By', 'Environment', 'Provider', 'Region', 'Used for Production', 'Beta Features Enabled', 'Manages Users', 'Manages Entitlements']];
    const pathOf = id => [S.ga.name, ...dirPath(id).map(d => d.name)].join(' / ');
    S.directories.forEach(d => rows.push([d.name, 'Directory', d.id, d.desc || '', pathOf(d.parent), d.created, d.createdBy, '', '', '', '', '', d.manageUsers ? 'Yes' : 'No', d.manageEnt ? 'Yes' : 'No']));
    S.subaccounts.forEach(s => rows.push([s.name, 'Subaccount', s.saId, s.desc || '', pathOf(s.dir), s.created, s.createdBy, 'Multi-Environment', region(s.region).provider, region(s.region).label, s.usedForProd ? 'Yes' : 'No', s.beta ? 'Yes' : 'No', '', '']));
    const x = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Account Structure"><Table>${rows.map(r => `<Row>${r.map(c => `<Cell><Data ss:Type="String">${x(c)}</Data></Cell>`).join('')}</Row>`).join('')}</Table></Worksheet></Workbook>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([xml], { type: 'application/vnd.ms-excel' })); a.download = `${S.ga.subdomain}-account-structure.xls`; a.click();
    toast('Account structure exported');
  }

  /* ---------- global account dialogs ---------- */
  function editGa() {
    form({ title: 'Edit Global Account', submit: 'Save', fields: [{ name: 'name', label: 'Display Name', req: true, value: S.ga.name }, { name: 'desc', label: 'Description', type: 'textarea', value: S.ga.settings.desc },
      { name: 'sd', label: 'Subdomain', type: 'readonly', value: S.ga.subdomain }, { name: 'id', label: 'Global Account ID', type: 'readonly', value: S.ga.id }],
    onSubmit: v => { S.ga.name = v.name; S.ga.settings.desc = v.desc; commit('Global account updated'); } });
  }
  function switchGa() {
    ensure();
    const accts = [{ name: S.ga.name, sub: S.ga.subdomain, model: S.ga.commercial }];
    form({ title: 'Switch Global Account', submit: 'Continue', size: 'wide',
      html: v => `<p class="small muted" style="margin-top:0">Select the global account you want to go to.</p>` + table([{ h: '', w: '3rem', f: () => '<ui5-radio-button name="gaPick" checked></ui5-radio-button>' }, { h: 'Global Account', f: a => `<b>${esc(a.name)}</b>${S.ga.settings.defaultGa ? ` <ui5-tag design="Information" hide-state-icon>Default</ui5-tag> <ui5-button icon="decline" design="Transparent" tooltip="Remove default" data-cb="${cb(() => { S.ga.settings.defaultGa = false; save(); $$('.overlay').forEach(o => o.remove()); switchGa(); })}"></ui5-button>` : ''}` }, { h: 'Subdomain', f: a => `<span class="mono">${esc(a.sub)}</span>` }, { h: 'Commercial Model', f: a => esc(a.model) }], accts),
      fields: [{ name: 'def', label: 'Save new selection as default global account', type: 'checkbox', value: S.ga.settings.defaultGa }],
      onSubmit: v => { S.ga.settings.defaultGa = v.def; commit(v.def ? 'Default global account saved' : ''); go(h('explorer')); } });
  }
  function gaSettings() {
    ensure(); const st = S.ga.settings; let tab = 'general'; const dr = { force: st.forceDelete, analytics: st.analytics };
    const { d, close } = dialogShell('Global Account Settings', 'wide');
    const draw = () => {
      d.innerHTML = `<ui5-tabcontainer collapsed fixed>${[['general', 'General'], ['consent', 'Consent Management']].map(([id, l]) => `<ui5-tab text="${l}" ${tab === id ? 'selected' : ''} data-cb="${cb(() => { tab = id; draw(); })}"></ui5-tab>`).join('')}</ui5-tabcontainer>
        <div class="dlg-content" style="padding-top:1rem">${tab === 'general' ? `${kv([['Display Name', esc(S.ga.name)], ['Global Account ID', `<span class="mono">${esc(S.ga.id)}</span>`], ['Subdomain', `<span class="mono">${esc(S.ga.subdomain)}</span>`], ['Commercial Model', esc(S.ga.commercial)], ['Created On', fmtDate(S.ga.created)]])}
          <h4>Subaccount Deletion</h4><div class="field row"><ui5-switch id="gsForce" ${dr.force ? 'checked' : ''}></ui5-switch><ui5-label>Allow force deletion of subaccounts</ui5-label></div>
          <div class="hint">Lets admins delete a subaccount together with all its data. Never possible for subaccounts marked as used for production.</div>`
          : `<div class="field row"><ui5-switch id="gsAnalytics" ${dr.analytics ? 'checked' : ''}></ui5-switch><ui5-label>Help improve the BTP cockpit experience</ui5-label></div>
          <p class="small muted">Allows global account users to send anonymized usage data (page views, click paths) to SAP. Each user must also give their own consent under Legal Information → Cookie Preferences. No personal data or user input is collected.</p>`}</div>
        <div slot="footer" class="dlg-foot">${btn('Save', () => { st.forceDelete = dr.force; st.analytics = dr.analytics; close(); commit('Global account settings saved'); }, 'primary')}${btn('Cancel', close, 'ghost')}</div>`;
      // keep switch values when changing tabs
      ['gsForce', 'gsAnalytics'].forEach(id => { const el = $('#' + id, d); if (el) el.addEventListener('change', () => { if (id === 'gsForce') dr.force = el.checked; else dr.analytics = el.checked; }); });
    };
    draw();
  }

  /* ---------- labels field (name + values) ---------- */
  function labelsField(name, current) {
    return { name, label: 'Labels', type: 'html', noReview: false, html: v => {
      const groups = {}; (v[name] || current || []).forEach(l => { const [k, ...rest] = l.split(':'); const val = rest.join(':'); (groups[k] = groups[k] || []); if (val) groups[k].push(val); });
      const rowsHtml = Object.entries(groups).map(([k, vals]) => labelRow(k, vals)).join('') || labelRow('', []);
      return `<div class="labels" data-labels="${name}">${rowsHtml}</div><ui5-button class="ladd" icon="add" design="Transparent">Add Label</ui5-button><div class="hint">Press Enter after each value. Names already used in the global account are suggested.</div>`;
    } };
  }
  const labelRow = (k, vals) => `<div class="lrow"><ui5-input class="lname" placeholder="Label name" value="${esc(k)}" show-suggestions>${allLabelNames().map(n => `<ui5-suggestion-item text="${esc(n)}"></ui5-suggestion-item>`).join('')}</ui5-input><ui5-multi-input class="lvals" placeholder="Values">${vals.map(x => `<ui5-token slot="tokens" text="${esc(x)}"></ui5-token>`).join('')}</ui5-multi-input><ui5-button class="ldel" icon="delete" design="Transparent" tooltip="Remove label"></ui5-button></div>`;
  function wireLabels(root) {
    $$('.labels', root).forEach(box => {
      const wireRow = row => {
        const mi = $('.lvals', row);
        mi.addEventListener('change', () => { const val = (mi.value || '').trim(); if (!val) return; const t = document.createElement('ui5-token'); t.setAttribute('slot', 'tokens'); t.setAttribute('text', val); mi.appendChild(t); mi.value = ''; });
        mi.addEventListener('token-delete', e => (e.detail.tokens || [e.detail.token]).forEach(t => t && t.remove()));
        $('.ldel', row).addEventListener('click', () => row.remove());
      };
      $$('.lrow', box).forEach(wireRow);
      const add = box.nextElementSibling; if (add && add.classList.contains('ladd')) add.addEventListener('click', () => { box.insertAdjacentHTML('beforeend', labelRow('', [])); wireRow(box.lastElementChild); });
    });
  }
  function readLabels(root, v) {
    $$('.labels', root).forEach(box => {
      const out = [];
      $$('.lrow', box).forEach(r => { const k = ($('.lname', r).value || '').trim(); if (!k) return; const vals = $$('ui5-token', r).map(t => t.getAttribute('text')); const pending = ($('.lvals', r).value || '').trim(); if (pending) vals.push(pending); if (vals.length) vals.forEach(x => out.push(`${k}:${x}`)); else out.push(k); });
      v[box.dataset.labels] = out;
    });
  }
  C.labelsField = labelsField; C.wireLabels = wireLabels; C.readLabels = readLabels;

  /* ---------- subaccounts ---------- */
  const subdomainCheck = (v, reg, self) => !/^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(v || '') ? 'Use up to 63 letters, digits and hyphens; no hyphen at the start or end' : S.subaccounts.some(s => s !== self && s.region === reg && s.subdomain.toLowerCase() === v.toLowerCase()) ? 'This subdomain is already used in this region' : '';
  const autoSub = name => `${slug(S.ga.subdomain.replace(/-ga$/, ''))}-${slug(name || 'subaccount')}`.slice(0, 54) + '-' + Math.random().toString(36).slice(2, 7);
  function saFields(src, parentId) {
    return [
      { name: 'name', label: 'Display Name', req: true, placeholder: 'e.g. LeaveApp-Prod', value: src ? `${src.name}-copy` : '' },
      { name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: src ? src.desc : '' },
      { name: 'region', label: 'Region', type: 'select', req: true, options: REGIONS.map(r => ({ v: r.code, l: r.label })), value: src ? src.region : '', hint: 'A subaccount lives in exactly one region. You cannot change it later.' },
      { name: 'subdomain', label: 'Subdomain', req: true, readonlyIf: v => !v.region, placeholder: 'Select a region first', value: src ? autoSub(src.name + '-copy') : '', hint: 'Part of the URL of the apps you subscribe to. Up to 63 letters, digits and hyphens; unique per region. Cannot be changed later.', validate: (val, v) => subdomainCheck(val, v.region) },
      { name: 'parent', label: 'Parent', type: 'select', placeholder: false, options: parentOptions(), value: src ? (src.dir || '') : (parentId || '') },
      { name: 'prod', label: 'Used for production', type: 'checkbox', value: src ? !!src.usedForProd : false, hint: 'Only a flag for your own operations and for SAP when handling incidents. It changes nothing technically, and such subaccounts cannot be force-deleted.' },
    ];
  }
  const advFields = (src) => [
    { name: 'beta', label: 'Enable beta features', type: 'checkbox', value: src ? !!src.beta : false, hint: 'Lets this subaccount use beta services and applications. Do not use in productive accounts. Once enabled, it cannot be disabled.' },
    labelsField('labels', src ? src.labels : [])];
  function newSa(v, extra) {
    const sa = { id: 'sa-' + uid(), name: v.name, desc: v.desc, subdomain: v.subdomain, region: v.region, dir: v.parent || null, usedForProd: !!v.prod, beta: !!v.beta, labels: v.labels || [], created: now(), createdBy: S.me.email, state: 'Creating',
      ents: [], insts: [], subs: [], dests: [], cf: null, kyma: null, rcs: PLATFORM_RCS.map(r => ({ ...r, roles: r.roles.slice(), builtIn: true })),
      trust: [{ name: 'Default identity provider', origin: 'sap.default', protocol: 'OpenID Connect', status: 'Active', logon: true, shadow: true }],
      tokenValidity: { access: 43200, refresh: 604800 }, trustedDomains: [], connectors: [], tenantId: guid(), saId: guid(),
      users: [{ email: S.me.email, idp: 'Default identity provider', origin: 'sap.default', rcs: ['Subaccount Administrator'] }] };
    Object.assign(sa, extra || {});
    S.subaccounts.push(sa);
    later(2500, () => { sa.state = 'OK'; C.notify(`Subaccount ${sa.name} created`, `Region ${region(sa.region).label}. You are its Subaccount Administrator.`, 'Low'); });
    return sa;
  }
  function createSubaccount(src, parentId) {
    form({ title: 'Create Subaccount', size: 'wide', submit: 'Create',
      steps: [{ title: 'Create Subaccount', fields: [...saFields(null, parentId), { name: 'advh', type: 'html', html: '<h4>Advanced</h4>' }, ...advFields(null)], after: d => wireLabels(d), read: (d, v) => readLabels(d, v) }],
      onChange: (v, n) => { if (n === 'region' && v.region && !v.subdomain) v.subdomain = autoSub(v.name); },
      live: (v, n) => n === 'name' && v.region ? { subdomain: autoSub(v.name) } : null,
      onSubmit: v => { const sa = newSa(v); commit(`Creating subaccount ${sa.name}…`); } });
  }
  function createFromExisting(src) {
    form({ title: 'Create from Existing Subaccount', size: 'wide', submit: 'Create',
      steps: [
        { title: 'Source Subaccount', skip: () => !!src, fields: [{ name: 'src', label: 'Source Subaccount', type: 'select', req: true, options: S.subaccounts.map(s => ({ v: s.id, l: `${s.name} (${region(s.region).label})` })), value: src ? src.id : '', hint: 'Its properties, labels and service plan assignments are copied. Instances, subscriptions and data are not.' }] },
        { title: 'Subaccount Details', fields: [...saFields(src), { name: 'advh', type: 'html', html: '<h4>Advanced</h4>' }, ...advFields(src),
          { name: 'copyEnts', label: 'Copy service plan assignments', type: 'switch', value: true, hint: 'Turn off if you do not want the assigned service plans of the source copied.' }], after: d => wireLabels(d), read: (d, v) => readLabels(d, v) }],
      onChange: (v, n) => { if (n === 'src' && v.src) { const s = SA(v.src); Object.assign(v, { name: `${s.name}-copy`, desc: s.desc, region: s.region, subdomain: autoSub(s.name + '-copy'), parent: s.dir || '', prod: s.usedForProd, beta: s.beta, labels: s.labels.slice() }); } },
      onSubmit: v => {
        const from = src || SA(v.src);
        if (v.copyEnts) { const short = from.ents.filter(e => e.qty && C.gaQuota(C.entKey(e)) != null && C.remaining(C.entKey(e)) < e.qty); if (short.length) return `Not enough quota left in the global account for: ${short.map(e => `${svc(e.svc).name} (${e.plan})`).join(', ')}. Increase it or turn off Copy service plan assignments.`; }
        const sa = newSa(v, { ents: v.copyEnts ? JSON.parse(JSON.stringify(from.ents)) : [] }); commit(`Creating subaccount ${sa.name} from ${from.name}…`);
      } });
  }
  function editSubaccount(s) {
    form({ title: `Edit Subaccount`, size: 'wide', submit: 'Save',
      steps: [{ title: 'Edit', fields: [
        { name: 'name', label: 'Display Name', req: true, value: s.name }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: s.desc },
        { name: 'parent', label: 'Parent', type: 'select', placeholder: false, options: parentOptions(), value: s.dir || '' },
        { name: 'prod', label: 'Used for production', type: 'checkbox', value: !!s.usedForProd, hint: 'Subaccounts marked as used for production cannot be force-deleted.' },
        { name: 'advh', type: 'html', html: `<h4>Advanced</h4>` },
        { name: 'beta', label: 'Enable beta features', type: 'checkbox', value: !!s.beta, hint: s.beta ? 'Already enabled. It cannot be disabled.' : 'Once enabled, it cannot be disabled.' }, labelsField('labels', s.labels),
        { name: 'info', type: 'html', html: `<h4>Details</h4>${kv([['Subaccount ID', `<span class="mono">${esc(s.saId)}</span>`], ['Tenant ID', `<span class="mono">${esc(s.tenantId)}</span>`], ['Region', (flag(s.region) + esc(region(s.region).label))], ['Subdomain', `<span class="mono">${esc(s.subdomain)}</span>`], ['Created On', fmtDate(s.created)], ['Created By', esc(s.createdBy || '')]])}` }],
        after: d => wireLabels(d), read: (d, v) => readLabels(d, v) }],
      onSubmit: v => { if (s.beta && !v.beta) return 'Beta features cannot be disabled once enabled.'; Object.assign(s, { name: v.name, desc: v.desc, dir: v.parent || null, usedForProd: !!v.prod, beta: !!v.beta, labels: v.labels }); commit('Subaccount saved'); } });
  }
  function moveEntity(kind, o) {
    form({ title: `Move ${kind === 'sa' ? 'Subaccount' : 'Directory'}`, submit: 'Move', intro: kind === 'sa' ? `A subaccount moves with its assigned service plans and quota. The entitlements of the source and target directories are adjusted.` : 'The directory moves with everything inside it.',
      fields: [{ name: 'p', label: 'New Parent', type: 'select', placeholder: false, options: parentOptions(kind === 'dir' ? o.id : null), value: (kind === 'sa' ? o.dir : o.parent) || '' }],
      onSubmit: v => {
        if (kind === 'dir' && v.p && depthOf(v.p) + 1 + maxDepthBelow(o.id) > 5) return 'The structure can have at most 5 levels of directories between the global account and a subaccount.';
        if (kind === 'sa') o.dir = v.p || null; else o.parent = v.p || null; commit(`${o.name} moved`);
      } });
  }
  function deleteSubaccount(s) {
    ensure();
    const content = [...s.subs.map(x => `Subscription: ${svc(x.svc).name}`), ...s.insts.map(x => `Service instance: ${x.name}`), ...(s.cf ? [`Cloud Foundry environment: ${s.cf.org}`, ...(s.cf.spaces || []).map(sp => `Space: ${sp.name}`)] : []), ...(s.kyma ? ['Kyma environment'] : [])];
    if (!content.length) return confirmDlg('Delete Subaccount', `Delete subaccount <b>${esc(s.name)}</b>? It contains no data.`, () => doDelete(s), 'Delete', true);
    const canForce = S.ga.settings.forceDelete && !s.usedForProd;
    form({ title: 'Delete Subaccount', submit: 'Delete', danger: true, size: 'wide',
      html: `<ui5-message-strip design="Critical" hide-close-button>Subaccount <b>${esc(s.name)}</b> contains data. Review it on the <a href="${C.saH(s, 'instances')}">Instances and Subscriptions</a> page and remove it there first.</ui5-message-strip>
        <ul class="small">${content.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
        ${canForce ? '' : `<p class="small muted">${s.usedForProd ? 'Force deletion is not possible: the subaccount is marked as used for production.' : 'Force deletion is switched off in the Global Account Settings.'}</p>`}`,
      fields: canForce ? [{ name: 'force', label: 'Force delete: delete the subaccount and all its data permanently', type: 'checkbox' }, { name: 'c', label: `Type ${s.name} to confirm`, show: v => v.force, req: true, validate: (val) => val !== s.name ? 'The name does not match' : '' }] : [],
      onSubmit: v => { if (!v.force) return 'Remove the content first, or use force delete.'; doDelete(s); } });
  }
  function doDelete(s) {
    s.state = 'Deleting'; commit(`Deleting subaccount ${s.name}…`);
    later(2500, () => { S.subaccounts = S.subaccounts.filter(x => x !== s); S.ga.home.favs = S.ga.home.favs.filter(f => f.id !== s.id); C.notify(`Subaccount ${s.name} deleted`, 'All its content was removed.', 'Medium'); if (location.hash.includes(s.id)) go(h('explorer')); });
  }

  /* ---------- directories ---------- */
  function createDirectory(parentId) {
    form({ title: 'Create Directory', size: 'wide', submit: 'Create', steps: [
      { title: 'General', fields: [{ name: 'name', label: 'Display Name', req: true }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
        { name: 'parent', label: 'Parent', type: 'select', placeholder: false, options: parentOptions(), value: parentId || '', validate: val => val && depthOf(val) >= 5 ? 'The structure can have at most 5 levels of directories' : '' }] },
      { title: 'Advanced', fields: [
        { name: 'pathNote', type: 'html', html: v => { const m = v.parent ? managedInPath(v.parent).filter(d => d.id !== v.parent || true) : []; return m.length ? `<ui5-message-strip design="Information" hide-close-button>${esc(m[0].name)} in this path already manages entitlements or users, so this directory cannot.</ui5-message-strip>` : ''; } },
        { name: 'ent', label: 'Enable entitlement management', type: 'checkbox', hint: 'Reserve quota for service plans in this directory so they cannot be assigned elsewhere. Without it, subaccounts in this directory use the global account entitlements.' },
        { name: 'users', label: 'Enable user management', type: 'checkbox', hint: 'Assign specific users as administrators or viewers of this directory. Only together with entitlement management.' },
        labelsField('labels', []), { name: 'lh', type: 'html', html: '<div class="hint">All subaccounts in the path of this directory inherit its labels.</div>' }],
        after: d => wireLabels(d), read: (d, v) => readLabels(d, v) },
      { title: 'Review', review: true }],
    onSubmit: v => {
      if ((v.ent || v.users) && v.parent && managedInPath(v.parent).length) return 'Only one directory in a path can manage entitlements or users.';
      if (v.users && !v.ent) return 'User management can only be enabled together with entitlement management.';
      S.directories.push({ id: 'dir-' + uid(), name: v.name, desc: v.desc, parent: v.parent || null, manageEnt: !!v.ent, manageUsers: !!v.users, manageAuth: !!v.users, labels: v.labels || [], created: now(), createdBy: S.me.email, ents: [], users: [{ email: S.me.email, idp: 'Default identity provider', origin: 'sap.default', rcs: ['Directory Administrator'] }] });
      commit(`Directory ${v.name} created`);
    } });
  }
  function editDirectory(d) {
    form({ title: 'Edit Directory', size: 'wide', submit: 'Save', steps: [{ title: 'Edit', fields: [
      { name: 'name', label: 'Display Name', req: true, value: d.name }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2, value: d.desc },
      { name: 'parent', label: 'Parent', type: 'select', placeholder: false, options: parentOptions(d.id), value: d.parent || '' },
      { name: 'advh', type: 'html', html: '<h4>Advanced</h4>' },
      { name: 'ent', label: 'Enable entitlement management', type: 'checkbox', value: !!d.manageEnt, hint: 'Turning it off returns the directory quota to the global account.' },
      { name: 'users', label: 'Enable user management', type: 'checkbox', value: !!d.manageUsers },
      labelsField('labels', d.labels)], after: x => wireLabels(x), read: (x, v) => readLabels(x, v) }],
    onSubmit: v => {
      const others = managedInPath(d.id).filter(x => x !== d);
      if ((v.ent || v.users) && others.length) return `${others[0].name} in the same path already manages entitlements or users.`;
      if (v.users && !v.ent) return 'User management can only be enabled together with entitlement management.';
      if (!v.ent && d.manageEnt) d.ents = [];
      Object.assign(d, { name: v.name, desc: v.desc, parent: v.parent || null, manageEnt: !!v.ent, manageUsers: !!v.users, manageAuth: !!v.users, labels: v.labels }); commit('Directory saved');
    } });
  }
  function deleteDirectory(d) {
    const k = children(d.id);
    if (k.dirs.length || k.subs.length) return infoDlg('Delete Directory', `<ui5-message-strip design="Critical" hide-close-button>You can only delete a directory that contains no subaccounts or subdirectories. Move or delete its ${k.subs.length} subaccount(s) and ${k.dirs.length} directory(ies) first.</ui5-message-strip>`);
    confirmDlg('Delete Directory', `Delete directory <b>${esc(d.name)}</b>?`, () => { S.directories = S.directories.filter(x => x !== d); S.ga.home.favs = S.ga.home.favs.filter(f => f.id !== d.id); commit('Directory deleted'); if (location.hash.includes(d.id)) go(h('explorer')); }, 'Delete', true);
  }
  Object.assign(C, { newSa, createSubaccount, createFromExisting, editSubaccount, moveEntity, deleteSubaccount, createDirectory, editDirectory, deleteDirectory, switchGa, gaSettings, editGa });

  /* ======================= LEGAL INFORMATION ======================= */
  C.GA.legal = ctx => {
    ensure(); const p = ctx.parts[2] || 'privacy'; const st = S.ga.settings;
    const ext = (t, u) => `<p><ui5-link href="${u}" target="_blank" end-icon="action">${esc(t)}</ui5-link></p>`;
    if (p === 'privacy-link') return head('Configure Privacy Link') + learn('Global account administrators can define the privacy link that members of this global account see under <b>Legal Information → Privacy</b>.', 'docs') +
      `<div class="card" style="max-width:40rem"><div class="field"><ui5-label for="plink" show-colon>Privacy Link URL</ui5-label><ui5-input id="plink" type="URL" placeholder="https://www.example.com/privacy" value="${esc(st.privacyLink)}"></ui5-input></div>${btn('Save', () => { const val = $('#plink').value.trim(); if (val && !/^https:\/\//.test(val)) { toast('Enter a URL that starts with https://'); return; } st.privacyLink = val; commit('Privacy link saved'); }, 'primary')}</div>`;
    if (p === 'cookies') return head('Cookie Preferences') + `<div class="card" style="max-width:44rem">${st.analytics ? `<div class="field row"><ui5-switch id="ck" ${st.cookies ? 'checked' : ''}></ui5-switch><ui5-label>Allow anonymized usage analytics for this global account</ui5-label></div><p class="small muted">Your global account administrator allowed analytics. Your own consent is still needed before anonymized usage data is sent.</p>${btn('Save', () => { st.cookies = $('#ck').checked; commit('Cookie preferences saved'); }, 'primary')}` : '<p>Only required cookies are used. Usage analytics is switched off for this global account (Global Account Settings → Consent Management).</p>'}</div>`;
    const map = { privacy: ['Privacy', st.privacyLink ? `<p>Your global account administrator configured this privacy link:</p>${ext(st.privacyLink, st.privacyLink)}` : '<p>No custom privacy link is configured for this global account. The SAP privacy statement applies.</p>' + ext('SAP Privacy Statement', 'https://www.sap.com/about/legal/privacy.html')],
      terms: ['Terms of Use', ext('SAP Terms of Use', 'https://www.sap.com/about/legal/terms-of-use.html')], disclosure: ['Legal Disclosure', ext('SAP Legal Disclosure (Impressum)', 'https://www.sap.com/about/legal/impressum.html')],
      copyright: ['Copyright and Trademarks', ext('SAP Copyright and Trademarks', 'https://www.sap.com/about/legal/copyright.html')] };
    const [t, body] = map[p] || map.privacy;
    return head(t) + `<div class="card" style="max-width:44rem">${body}<p class="small muted">MyBTP is a learning dummy and is not affiliated with SAP.</p></div>`;
  };

  /* ======================= USER SETTINGS: NOTIFICATIONS ======================= */
  const NOTIF = [
    { id: 'acct', t: 'Account Administration', ev: [['sa-created', 'Subaccount created', 'When a subaccount in this global account has been created.'], ['sa-deleted', 'Subaccount deleted', 'When a subaccount has been deleted.'], ['dir-changed', 'Directory changed', 'When a directory is created, edited or deleted.']] },
    { id: 'ent', t: 'Entitlements', ev: [['quota-low', 'Quota almost used up', 'When less than 10% of a service plan quota is left in the global account.'], ['ent-changed', 'Assignments changed', 'When service plan assignments of a subaccount or directory change.']] },
    { id: 'cost', t: 'Costs and Usage', ev: [['budget', 'Budget threshold reached', 'When the costs of a budget reach one of its thresholds.'], ['statement', 'New balance statement', 'When a new monthly balance statement is available.']] },
    { id: 'sec', t: 'Security', ev: [['trust', 'Trust configuration changed', 'When a trust configuration is created, changed or deleted.'], ['admin', 'Administrator added', 'When a user gets the Global Account Administrator role collection.']] },
  ];
  function settingsDlg() {
    ensure(); const P = JSON.parse(JSON.stringify(S.ga.notif.prefs)); let level = { cat: null, ev: null };
    const on = (k, def = true) => P[k] === undefined ? def : P[k];
    const { d, close } = dialogShell('Settings', 'wide');
    const row = (label, key, onOpen, sub) => `<div class="nrow"><div style="flex:1"><div>${esc(label)}</div>${sub ? `<div class="hint">${esc(sub)}</div>` : ''}</div><ui5-switch data-k="${key}" ${on(key) ? 'checked' : ''}></ui5-switch>${onOpen ? `<ui5-button icon="slim-arrow-right" design="Transparent" tooltip="Details" data-cb="${cb(onOpen)}"></ui5-button>` : ''}</div>`;
    const draw = () => {
      let body;
      if (!level.cat) body = `<h4 style="margin-top:0">Notifications</h4><p class="small muted">Choose which services notify you. Only global account administrators receive notifications for now.</p>` + NOTIF.map(c => row(c.t, c.id, () => { level = { cat: c, ev: null }; draw(); })).join('');
      else if (!level.ev) { const c = level.cat; body = `<ui5-button icon="nav-back" design="Transparent" data-cb="${cb(() => { level = { cat: null, ev: null }; draw(); })}">Notifications</ui5-button><h4>${esc(c.t)}</h4>` + row(`All notifications for ${c.t}`, c.id) + c.ev.map(([id, t, desc]) => row(t, `${c.id}.${id}`, () => { level = { cat: c, ev: [id, t, desc] }; draw(); })).join(''); }
      else { const c = level.cat; const [id, t, desc] = level.ev; const k = `${c.id}.${id}`;
        body = `<ui5-button icon="nav-back" design="Transparent" data-cb="${cb(() => { level = { cat: c, ev: null }; draw(); })}">${esc(c.t)}</ui5-button><h4>${esc(t)}</h4><p class="small">${esc(desc)}</p>` + row('Enabled', k) + `<h4>Choose how you get notified</h4>` + row('In-App notifications', `${k}@inapp`, null, 'Shown under the bell icon in the cockpit.') + row('E-mail', `${k}@mail`, null, `Sent to ${S.me.email}.`); }
      d.innerHTML = `<div class="settings-dlg"><ui5-list class="settings-nav" selection-mode="Single"><ui5-li icon="bell" selected>Notifications</ui5-li></ui5-list><div class="settings-body">${body}</div></div>
        <div slot="footer" class="dlg-foot">${btn('Save', () => { S.ga.notif.prefs = P; close(); commit('Settings saved'); }, 'primary')}${btn('Cancel', close, 'ghost')}</div>`;
      $$('ui5-switch[data-k]', d).forEach(el => el.addEventListener('change', () => { P[el.dataset.k] = el.checked; }));
    };
    draw();
  }
  function notifications() { ensure(); return S.ga.notif.items; }
  Products.cockpit.profileMenu = () => [{ label: 'Settings', icon: 'action-settings', fn: settingsDlg }];
  Products.cockpit.notifications = notifications;
})();
