/* Core: tiny router, state store, dialogs, helpers. No framework and no build step for the app itself.
   The controls are SAP's open-source UI5 Web Components (vendor/ui5.js, Apache-2.0), which draw the real
   Fiori "Horizon" shell bar, side navigation, buttons, fields, tables and dialogs. Works from file:// too. */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = '') => p + Math.random().toString(16).slice(2, 10);
// AI Core deployment and execution IDs: a letter and 15 hex digits, like d0ec625b8d8f47cf
const hexId = (p = 'd') => p + Array.from({ length: 15 }, () => (Math.random() * 16 | 0).toString(16)).join('');
const guid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
const now = () => new Date().toISOString();
const fmtDate = iso => { try { return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; } };
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------------- callbacks registered from HTML strings ----------------
   UI5 events bubble, so one listener per event type on document is enough. */
const CB = new Map(); let cbSeq = 0;
function cb(fn) { const id = 'c' + (++cbSeq); CB.set(id, fn); return id; }
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-cb]');
  if (el && !el.hasAttribute('disabled')) { const fn = CB.get(el.dataset.cb); if (fn) { e.preventDefault(); e.stopPropagation(); fn(el, e); } }
  if (!e.target.closest || (!e.target.closest('.menu') && !e.target.closest('[data-menu]'))) closeMenu();
});
document.addEventListener('change', e => { const el = e.target.closest && e.target.closest('[data-chg]'); if (el) { const fn = CB.get(el.dataset.chg); if (fn) fn(el, e); } });
document.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-inp]'); if (el) { const fn = CB.get(el.dataset.inp); if (fn) fn(el, e); } });
document.addEventListener('keydown', e => {
  const el = e.target.closest && e.target.closest('[data-enter]');
  if (el && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const fn = CB.get(el.dataset.enter); if (fn) fn(el, e); }
  if ((e.key === 'Enter' || e.key === ' ') && !e.defaultPrevented && e.target.matches && e.target.matches('tr[tabindex][data-cb],a[role="button"][data-cb]')) { e.preventDefault(); e.target.click(); } // table rows and links that work like buttons
  if (e.key === 'Escape') { const o = $$('.overlay').filter(x => !x.querySelector('ui5-dialog')).pop(); if (o) o.remove(); }
});
// tab bars (ui5-tabcontainer used as a header only) navigate by data-href or data-cb on the chosen tab
document.addEventListener('tab-select', e => {
  const t = e.detail && e.detail.tab; if (!t) return;
  if (t.dataset.href) go(t.dataset.href); else if (t.dataset.cb) { const fn = CB.get(t.dataset.cb); if (fn) fn(t, e); }
});

/* ---------------- state ---------------- */
const STORE_KEY = 'btp-dummy-state-v1';
let S = null;
function loadState() {
  try { const raw = localStorage.getItem(STORE_KEY); if (raw) { S = JSON.parse(raw); if (S && S.version === SEED_VERSION) return; } } catch (e) { /* ignore */ }
  S = seedState();
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } if (window.PRS) PRS.changed(); }
function resetState() { localStorage.removeItem(STORE_KEY); S = seedState(); (window.AFTER_LOAD || []).forEach(f => { try { f(); } catch (e) { console.error(e); } }); save(); }
function commit(msg) { save(); render(); if (msg) toast(msg); }

/* ---------------- router ---------------- */
const Products = {};
let CTX = null;
function go(h) { if (location.hash === h) render(); else location.hash = h; }
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  return { product: parts[0] || 'home', parts: parts.slice(1), q, hash: '#/' + path };
}
window.addEventListener('hashchange', () => { render(); const m = $('.main'); if (m) m.scrollTop = 0; });

/* Old emoji icons in the product files map to SAP icon names here. */
const ICONS = {
  '⌂': 'home', '🗂': 'tree', '⚙': 'settings', '🚀': 'paper-plane', '🖧': 'it-system', '✎': 'product', '⛨': 'shield', '📈': 'line-chart',
  '▤': 'detail-view', '◈': 'cart', '☁': 'cloud', '▣': 'source-code', '⇄': 'connected', '👤': 'employee', '💬': 'discussion', '🧩': 'puzzle',
  '🛍': 'cart', '🗼': 'sys-monitor', '🗓': 'calendar', '📦': 'shipping-status', '📥': 'inbox', '📡': 'sys-monitor', '📊': 'bar-chart', '🪪': 'business-card',
  '⚗': 'lab', '⏱': 'history', '{ }': 'source-code', '?': 'question-mark', '🔑': 'key', '🗄': 'database', '🧠': 'ai', '🔍': 'search', '📄': 'document', '📚': 'course-book',
};
const iconName = i => (i && ICONS[i]) || (i && /^[a-z0-9-]+$/.test(i) ? i : 'circle-task');

// on a phone the navigation starts hidden, lies over the page while it is open and closes after a choice
const onPhone = matchMedia('(max-width:700px)');
let navCollapsed = onPhone.matches; let navHash = '';
let shellKey = '';
let curP = null;
// the callbacks of the old page go; a dialog, menu or panel in front of the page keeps its own
function dropPageCallbacks() {
  const keep = new Map();
  [...document.body.children].filter(x => x.id !== 'app').forEach(x => $$('[data-cb],[data-chg],[data-inp],[data-enter]', x).forEach(el => ['cb', 'chg', 'inp', 'enter'].forEach(k => {
    const id = el.dataset[k]; if (CB.has(id)) keep.set(id, CB.get(id)); })));
  CB.clear(); keep.forEach((fn, id) => CB.set(id, fn));
}
function render() {
  dropPageCallbacks();
  const ctx = parseHash(); CTX = ctx;
  const P = Products[ctx.product] || Products.home; curP = P;
  let page;
  try { page = P.page(ctx); } catch (err) { console.error(err); page = { html: `<div class="page"><ui5-message-strip design="Negative" hide-close-button>This dummy screen failed to draw: ${esc(err.message)}</ui5-message-strip><p><a href="#/">Back to start</a></p></div>` }; }
  if (typeof page === 'string') page = { html: page };
  const nav = P.nav ? P.nav(ctx) : null;
  if (onPhone.matches && !navCollapsed && navHash !== ctx.hash) { navCollapsed = true; const sn = $('#sidenav'); if (sn) sn.collapsed = true; }
  navHash = ctx.hash;
  const titleBits = typeof P.title === 'function' ? P.title(ctx) : P.title;
  const sub = P.sub ? (typeof P.sub === 'function' ? P.sub(ctx) : P.sub) : '';
  const jctx = typeof P.joule === 'function' ? P.joule(ctx) : P.joule;
  document.title = (page.title || titleBits) === 'MyBTP' ? 'MyBTP' : (page.title || titleBits) + ' · MyBTP';
  document.body.dataset.shell = (typeof P.shell === 'function' ? P.shell(ctx) : P.shell) || 'classic';
  const key = JSON.stringify([ctx.product, titleBits, sub, !!jctx, nav && navSig(nav)]);
  if (key !== shellKey || !$('#shell')) { shellKey = key; buildShell(P, ctx, nav, titleBits, sub, jctx); }
  else if (nav) selectNav(nav, ctx);
  if (P.notifications) { const n = P.notifications().filter(x => !x.read).length; const sb = $('#shell'); if (sb) sb.notificationsCount = n ? String(n) : ''; }
  const main = $('#main');
  main.innerHTML = `<div class="page ${page.full ? 'full' : ''} ${page.cls || ''}">${page.html}</div>`;
  // a product adds its level breadcrumbs and a page may add its own: join them into one trail
  const trails = $$('.page > ui5-breadcrumbs.crumbs', main);
  if (trails.length > 1) { trails.slice(1).forEach(t => { [...t.children].forEach(it => trails[0].appendChild(it)); t.remove(); });
    const items = [...trails[0].children]; items.forEach((it, i) => { if (i < items.length - 1 && !it.getAttribute('href') && it.dataset.href) it.setAttribute('href', it.dataset.href); }); }
  // ui5-card-header stops clicks on its action buttons from bubbling, so those get a direct listener
  $$('ui5-card-header [data-cb]', main).forEach(el => el.addEventListener('click', e => { const fn = CB.get(el.dataset.cb); if (fn) { e.stopPropagation(); fn(el, e); } }));
  fioriAfterRender(main, P, ctx);
  if (page.after) page.after();
  if (jctx) Joule.fab(jctx); else Joule.hide();
  if (window.PR) PR.onRender(ctx);
}
function navSig(items) { return items.map(i => [i.sect, i.label, i.href, !!i.disabled, i.children && navSig(i.children)]); }
function activeNav(items, ctx) {
  let best = null; const all = [];
  (function walk(list) { list.forEach(i => { if (i.href) all.push(i); if (i.children) walk(i.children); }); })(items);
  all.forEach(i => { const h = i.match || i.href; if ((ctx.hash === h || ctx.hash.startsWith(h + '/')) && (!best || h.length > (best.match || best.href).length)) best = i; });
  return best;
}
function buildShell(P, ctx, nav, title, sub, jctx) {
  $('#app').innerHTML = `
    <ui5-shellbar id="shell" primary-title="${esc(title)}" secondary-title="${esc(sub)}" show-product-switch ${P.notifications ? 'show-notifications' : ''}>
      ${nav ? '<ui5-button id="navToggle" slot="startButton" icon="menu2" design="Transparent" tooltip="Collapse or expand the navigation"></ui5-button>' : ''}
      <ui5-tag slot="content" design="Critical" hide-state-icon title="Nothing here is real. Data lives only in this browser.">DUMMY · for learning</ui5-tag>
      ${jctx ? '<ui5-button id="jouleBtn" slot="assistant" icon="ai" tooltip="Joule"></ui5-button>' : ''}
      <img slot="logo" src="img/logo.svg" alt="MyBTP">
      ${(P.shellItems ? P.shellItems(ctx) : []).map((it, i) => `<ui5-shellbar-item class="sbi" data-i="${i}" icon="${it.icon}" text="${esc(it.text)}" tooltip="${esc(it.text)}" ${it.count ? `count="${esc(it.count)}"` : ''}></ui5-shellbar-item>`).join('')}
      <ui5-shellbar-item id="learnBtn" icon="lightbulb" text="Learning notes" tooltip="Show or hide the blue learning notes"></ui5-shellbar-item>
      <ui5-avatar slot="profile" id="meAvatar" initials="${esc(S.me.initials)}" color-scheme="Accent6" tooltip="${esc(S.me.email)}"></ui5-avatar>
    </ui5-shellbar>
    <div class="body">
      ${nav ? `<ui5-side-navigation id="sidenav" ${navCollapsed ? 'collapsed' : ''}>${navHtml(nav, ctx)}</ui5-side-navigation>` : ''}
      <main class="main" id="main"></main>
    </div>`;
  const sb = $('#shell');
  sb.addEventListener('product-switch-click', e => { e.preventDefault(); openSwitcher(e.detail.targetRef); });
  sb.addEventListener('profile-click', e => openProfile(e.detail.targetRef));
  sb.addEventListener('notifications-click', e => { e.preventDefault(); openNotifications(e.detail.targetRef); });
  $('#learnBtn').addEventListener('click', () => { document.body.classList.toggle('nolearn'); localStorage.setItem('btp-dummy-nolearn', document.body.classList.contains('nolearn') ? '1' : ''); toast(document.body.classList.contains('nolearn') ? 'Learning notes hidden' : 'Learning notes shown'); });
  const sbItems = P.shellItems ? P.shellItems(ctx) : [];
  $$('ui5-shellbar-item.sbi', sb).forEach(el => el.addEventListener('click', e => { e.preventDefault(); const it = sbItems[+el.dataset.i]; if (it && it.fn) it.fn(e.detail && e.detail.targetRef || el); }));
  $('#navToggle')?.addEventListener('click', () => { navCollapsed = !navCollapsed; $('#sidenav').collapsed = navCollapsed; [0, 120, 350, 800].forEach(t => setTimeout(snPatch, t)); });
  $('#jouleBtn')?.addEventListener('click', () => { Joule.open = !Joule.open; Joule.draw(); });
  [0, 200, 800].forEach(t => setTimeout(snPatch, t));
  // clicking the product title goes to the product's home
  sb.addEventListener('click', e => { const p = e.composedPath(); if (p.some(n => n.classList && (n.classList.contains('ui5-shellbar-title') || n.classList.contains('ui5-shellbar-logo-area')))) go(P.homeHash || '#/'); });
}
// The real SAP menus cut long labels with "…" (UI5 Web Components wrap them); add that rule inside each menu item.
// In the floating shell (SAP AI Launchpad) the selected item shows a light background and a blue dot instead of a left bar.
let SN_CSS = null; let SN_DOT = null; let SN_COL = null;
function snPatch() {
  try {
    // collapsed floating menu (AI Launchpad): icons only, no arrows, the selected group underlined
    if (!SN_COL) { SN_COL = new CSSStyleSheet(); SN_COL.replaceSync('.ui5-sn-item-toggle-icon{display:none!important}.ui5-sn-item{justify-content:center}.ui5-sn-item::before{display:none!important}.ui5-sn-item.ui5-sn-item-selected:after{left:.5rem;right:.5rem;top:auto;bottom:0;width:auto;height:.125rem;margin:0;border-radius:0;background:var(--sapContent_IconColor,#1d2d3e)}'); }
    if (!SN_CSS) { SN_CSS = new CSSStyleSheet(); SN_CSS.replaceSync('.ui5-sn-item-text{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'); }
    if (!SN_DOT) { SN_DOT = new CSSStyleSheet(); SN_DOT.replaceSync('.ui5-sn-item.ui5-sn-item-selected,.ui5-sn-item.ui5-sn-item-selected:hover{background:var(--sapList_SelectionBackgroundColor)!important;position:relative}.ui5-sn-item.ui5-sn-item-selected:after{content:"";position:absolute;right:.75rem;top:50%;width:.375rem;height:.375rem;margin-top:-.1875rem;border-radius:50%;background:var(--sapSelectedColor,#0064d9)}'); }
  } catch (e) { return; }
  const dot = ['floating', 'build', 'is'].includes(document.body.dataset.shell);
  $$('#sidenav ui5-side-navigation-item, #sidenav ui5-side-navigation-sub-item').forEach(el => {
    const r = el.shadowRoot; if (!r) return;
    const want = dot ? (navCollapsed ? [SN_CSS, SN_DOT, SN_COL] : [SN_CSS, SN_DOT]) : [SN_CSS];
    const mine = [SN_CSS, SN_DOT, SN_COL];
    if (want.some(s => !r.adoptedStyleSheets.includes(s)) || r.adoptedStyleSheets.some(s => mine.includes(s) && !want.includes(s))) r.adoptedStyleSheets = [...r.adoptedStyleSheets.filter(s => !mine.includes(s)), ...want];
  });
}
function navHtml(items, ctx) {
  const best = activeNav(items, ctx);
  let html = '';
  const has = (i, t) => i === t || (i.children || []).some(c => has(c, t));
  const one = i => {
    const slot = i.fixed ? ' slot="fixedItems"' : '';
    const tip = i.disabled ? ` tooltip="${esc(i.disabled === true ? 'Not available yet' : i.disabled)}" disabled` : '';
    if (i.children) {
      return `<ui5-side-navigation-item${slot} text="${esc(i.label)}" icon="${iconName(i.icon)}" unselectable ${has(i, best) || i.open === true ? 'expanded' : ''}${tip}>${i.children.map(c =>
        `<ui5-side-navigation-sub-item text="${esc(c.label)}" ${c.href && !c.disabled ? `href="${c.href}"` : ''} data-href="${esc(c.href || '')}" ${c === best ? 'selected' : ''}${c.disabled ? ` disabled tooltip="${esc(c.disabled === true ? 'Not available yet' : c.disabled)}"` : ''}></ui5-side-navigation-sub-item>`).join('')}</ui5-side-navigation-item>`;
    }
    return `<ui5-side-navigation-item${slot} text="${esc(i.label)}" icon="${iconName(i.icon)}" ${i.href && !i.disabled ? `href="${i.href}"` : ''} data-href="${esc(i.href || '')}" ${i === best ? 'selected' : ''}${tip}></ui5-side-navigation-item>`;
  };
  // "sect" entries start a titled group, like the real cockpit's "Subaccount" / "Global Account" sections
  let grp = null;
  items.filter(i => i.fixed).forEach(i => { html += one(i); });
  items = items.filter(i => !i.fixed);
  items.forEach(i => {
    if (i.sect) { if (grp !== null) html += '</ui5-side-navigation-group>'; grp = i.sect; html += `<ui5-side-navigation-group text="${esc(i.sect)}" expanded>`; return; }
    html += one(i);
  });
  if (grp !== null) html += '</ui5-side-navigation-group>';
  return html;
}
function selectNav(nav, ctx) {
  const best = activeNav(nav, ctx);
  $$('#sidenav [data-href]').forEach(el => {
    const on = !!best && el.dataset.href === best.href;
    el.selected = on;
    if (on && el.tagName === 'UI5-SIDE-NAVIGATION-SUB-ITEM') el.parentElement.expanded = true;
  });
}
const SWITCH = [
  { t: 'BTP Cockpit', s: 'Accounts, services, security', i: 'it-system', h: '#/cockpit' },
  { t: 'AI Launchpad', s: 'Generative AI hub, ML operations', i: 'ai', h: '#/launchpad' },
  { t: 'AI Core API', s: 'Call the AI API', i: 'source-code', h: '#/aicore' },
  { t: 'API Client', s: 'Collections for the AI Core API (Bruno style)', i: 'paper-plane', h: '#/api-client' },
  { t: 'SAP Build', s: 'Lobby, apps, processes, Joule', i: 'puzzle', h: '#/build' },
  { t: 'Work Zone', s: 'Site Manager', i: 'home', h: '#/workzone' },
  { t: 'Integration Suite', s: 'Cloud Integration, APIs', i: 'combine', h: '#/integration-suite' },
  { t: 'Developer Hub', s: 'API and MCP products, subscriptions', i: 'developer-settings', h: '#/integration-suite/devhub' },
  { t: 'Joule Studio', s: 'New edition', i: 'da', h: '#/joule-studio' },
  { t: 'Joule', s: 'Chat', i: 'discussion', h: '#/joule' },
  { t: 'Task Center', s: 'Approval tasks of all solutions', i: 'task', h: '#/task-center' },
  { t: 'AI Skills Library', s: 'Skills, plugins and MCP servers', i: 'learning-assistant', h: '#/skills' },
  { t: 'S/4HANA Cloud', s: 'Practice tenant for agents', i: 'accounting-document-verification', h: '#/s4cloud' },
  { t: 'GitHub (practice)', s: 'Repositories, commits, webhooks', i: 'source-code', h: '#/github' },
  { t: 'CI/CD', s: 'Build, test and deploy after a push', i: 'synchronize', h: '#/cicd' },
  { t: 'Practice', s: 'SAP tutorials with checks', i: 'learning-assistant', h: '#/practice' },
  { t: 'MyBTP start', s: 'Learning paths', i: 'education', h: '#/' },
];
function openSwitcher(opener) {
  let pop = $('#switchPop');
  if (pop) { pop.open = false; pop.remove(); return; }
  pop = document.createElement('ui5-popover'); pop.id = 'switchPop'; pop.setAttribute('placement', 'Bottom'); pop.setAttribute('header-text', 'Products');
  pop.innerHTML = `<ui5-product-switch>${SWITCH.map(x => `<ui5-product-switch-item title-text="${esc(x.t)}" subtitle-text="${esc(x.s)}" icon="${x.i}" target-src="${x.h}" target="_self"></ui5-product-switch-item>`).join('')}</ui5-product-switch>`;
  pop.addEventListener('close', () => pop.remove());
  pop.addEventListener('click', e => { const it = e.target.closest('ui5-product-switch-item'); if (it) { pop.open = false; go(it.getAttribute('target-src')); } });
  document.body.appendChild(pop); pop.opener = opener; pop.open = true;
}
function openProfile(opener) {
  const extra = curP && curP.profileMenu ? curP.profileMenu() : [];
  showMenu(opener, [
    { label: `${S.me.name} (${S.me.email})`, icon: 'person-placeholder', fn: () => infoDlg('User', kv([['Name', esc(S.me.name)], ['E-mail', esc(S.me.email)], ['Identity provider', 'Default identity provider (dummy)']])) },
    null, ...extra, ...(extra.length ? [null] : []),
    { label: document.body.classList.contains('nolearn') ? 'Show learning notes' : 'Hide learning notes', icon: 'lightbulb', fn: () => $('#learnBtn').click() },
    { label: 'MyBTP start page', icon: 'home', fn: () => go('#/') },
    { label: 'Reset dummy data', icon: 'refresh', fn: () => confirmDlg('Reset dummy data', 'Put every screen back to the starting example data? Everything you created in this browser is removed.', () => { resetState(); go('#/'); render(); toast('Dummy data reset'); }, 'Reset', true) },
  ]);
}

/* Notifications popover (bell in the shell bar), for products that keep a notification list */
function openNotifications(opener) {
  let pop = $('#notifPop');
  if (pop) { pop.open = false; pop.remove(); return; }
  const items = curP.notifications();
  const PRIO = { High: 'Negative', Medium: 'Critical', Low: 'Positive', None: 'None' };
  pop = document.createElement('ui5-popover'); pop.id = 'notifPop'; pop.setAttribute('placement', 'Bottom'); pop.setAttribute('header-text', `Notifications (${items.length})`); pop.style.width = '26rem';
  const draw = () => {
    pop.innerHTML = items.length ? `<ui5-notification-list>${items.map(n => `<ui5-li-notification title-text="${esc(n.t)}" state="${PRIO[n.prio] || 'None'}" ${n.read ? 'read' : ''} show-close data-id="${esc(n.id)}" wrapping-type="Normal">${esc(n.d)}<span slot="footnotes">${esc(fmtDate(n.at))}</span></ui5-li-notification>`).join('')}</ui5-notification-list>
      <div slot="footer" class="dlg-foot">${items.some(n => !n.read) ? `<ui5-button design="Transparent" id="nAllRead">Mark All as Read</ui5-button>` : ''}<ui5-button design="Transparent" id="nClear">Clear All</ui5-button></div>`
      : `<ui5-illustrated-message name="NoEntries" design="Dot" title-text="No new notifications" subtitle-text="You are all caught up."></ui5-illustrated-message>`;
    $('#nAllRead', pop)?.addEventListener('click', () => { items.forEach(n => { n.read = true; }); save(); draw(); render(); });
    $('#nClear', pop)?.addEventListener('click', () => { items.splice(0); save(); draw(); render(); });
  };
  pop.addEventListener('item-click', e => { const it = e.detail.item; const n = items.find(x => x.id === it.dataset.id); if (n && !n.read) { n.read = true; it.read = true; save(); render(); } if (n && n.h) { pop.open = false; go(n.h); } });
  pop.addEventListener('item-close', e => { const it = e.detail.item; const i = items.findIndex(x => x.id === it.dataset.id); if (i >= 0) items.splice(i, 1); save(); draw(); render(); });
  pop.addEventListener('close', () => pop.remove());
  draw(); document.body.appendChild(pop); pop.opener = opener; pop.open = true;
}

/* ---------------- small HTML helpers ---------------- */
function learn(text, src = 'notes') {
  const tag = src === 'guess' ? '<span class="guess">partly guessed</span>' : src === 'docs' ? '<span class="src">from SAP docs</span>' : '<span class="src">from your notes</span>';
  return `<div class="learn"><ui5-icon name="hint"></ui5-icon><div class="learn-t">${text}</div>${tag}</div>`;
}
function crumbs(list) {
  return `<ui5-breadcrumbs class="crumbs">${list.map((c, i) => `<ui5-breadcrumbs-item data-href="${esc(c.href || '')}" ${c.href && i < list.length - 1 ? `href="${c.href}"` : ''}>${esc(c.label)}</ui5-breadcrumbs-item>`).join('')}</ui5-breadcrumbs>`;
}
function head(title, actions = '', sub = '') { return `<div class="pagehead"><h1>${title}</h1><div class="acts">${actions}</div></div>${sub ? `<div class="subline">${sub}</div>` : ''}`; }
const BTN_DESIGN = { primary: 'Emphasized', ghost: 'Transparent', danger: 'Negative', ok: 'Positive', link: 'Transparent' };
const GLYPH_ICON = { '🗑': 'delete', '✎': 'edit', '➤': 'paper-plane', '▶': 'play', '⟳': 'refresh', '↻': 'refresh', '⋯': 'overflow', '…': 'overflow', '✕': 'decline', '＋': 'add', '+': 'add', '⬇': 'download', '⬆': 'upload', '⧉': 'copy', '⚙': 'action-settings', '🔍': 'search', '◀': 'navigation-left-arrow', '←': 'nav-back' };
function btn(label, fn, cls = '', extra = '') {
  const parts = String(cls).split(/\s+/).filter(Boolean);
  const design = (parts.map(p => BTN_DESIGN[p]).find(Boolean)) || 'Default';
  const raw = String(label).trim();
  const icon = GLYPH_ICON[raw];
  const tip = icon && !/tooltip=|title=/.test(extra) ? ` tooltip="${esc({ delete: 'Delete', edit: 'Edit', 'paper-plane': 'Send', play: 'Run', refresh: 'Refresh', overflow: 'More', decline: 'Close', add: 'Add', download: 'Download', upload: 'Upload', copy: 'Copy', 'action-settings': 'Settings', search: 'Search', 'navigation-left-arrow': 'Back', 'nav-back': 'Back' }[icon])}"` : '';
  const ex = String(extra).replace(/\btitle=/g, 'tooltip=');
  return `<ui5-button class="btn ${esc(cls)}" design="${design}" ${icon ? `icon="${icon}"` : ''} ${fn ? `data-cb="${cb(fn)}"` : ''}${tip} ${ex}>${icon ? '' : label}</ui5-button>`;
}
const STATE = { RUNNING: 'ok', Running: 'ok', Subscribed: 'ok', Created: 'ok', Usable: 'ok', Deployed: 'ok', Active: 'ok', Started: 'ok', COMPLETED: 'ok', Completed: 'ok', Enabled: 'ok', Released: 'info', Ready: 'ok', OK: 'ok', Succeeded: 'ok', Available: 'ok', Connected: 'ok', Published: 'ok', Healthy: 'ok', Live: 'ok',
  PENDING: 'warn', Processing: 'warn', Creating: 'warn', 'In Progress': 'warn', UNKNOWN: 'warn', PENDING_APPROVAL: 'warn', Updating: 'warn', Deleting: 'warn', Subscribing: 'warn', Provisioning: 'warn', Starting: 'warn', Stopping: 'warn', Editable: 'info', Draft: 'info', New: 'info', Preview: 'info', Beta: 'info',
  STOPPED: '', Stopped: '', DEAD: 'err', Failed: 'err', FAILED: 'err', Error: 'err', 'Subscription Failed': 'err', 'Creation Failed': 'err', 'Not Enabled': '', Disabled: '', 'Not Subscribed': '', Expired: 'err', Inactive: '' };
const STATE_ICON = { ok: 'sys-enter-2', warn: 'alert', err: 'error', info: 'information', '': '' };
function badge(text, kind) {
  const k = kind ?? STATE[text] ?? '';
  return `<span class="ostatus ${k}">${STATE_ICON[k] ? `<ui5-icon name="${STATE_ICON[k]}"></ui5-icon>` : ''}${esc(text)}</span>`;
}
// opt.popin: columns that don't fit move below the row as "label: value" (lowest c.imp first), as in SAP's responsive tables
function table(cols, rows, opt = {}) {
  const headRow = `<ui5-table-header-row slot="headerRow">${cols.map(c => `<ui5-table-header-cell ${c.w ? `width="${esc(c.w)}"` : ''}${c.min ? ` min-width="${esc(c.min)}"` : ''}${c.imp != null ? ` importance="${+c.imp}"` : ''}${c.pop ? ` popin-text="${esc(c.pop)}"` : ''}>${esc(c.h)}</ui5-table-header-cell>`).join('')}</ui5-table-header-row>`;
  const body = rows.map((r, i) => `<ui5-table-row ${opt.onRow ? `interactive data-cb="${cb(() => opt.onRow(r, i))}"` : ''} ${opt.sel && opt.sel(r) ? 'navigated class="sel"' : ''}>${cols.map(c => `<ui5-table-cell><div class="cellc">${c.f(r, i)}</div></ui5-table-cell>`).join('')}</ui5-table-row>`).join('');
  const need = cols.reduce((n, c) => n + (/rem$/.test(c.w || '') ? parseFloat(c.w) : 9), 0); // on a phone the table keeps this width and scrolls
  return `<div class="tablewrap"><ui5-table class="t" ${opt.popin ? 'overflow-mode="Popin"' : `overflow-mode="Scroll" style="--need:${need}rem"`}>${headRow}${body}<div slot="noData" class="nodata">${opt.empty || 'No data'}</div></ui5-table></div>`;
}
function tabs(list, current, hrefFn) {
  return `<ui5-tabcontainer class="tabs" collapsed fixed>${list.map(t => { const id = t.id || t; const l = t.label || t; return `<ui5-tab text="${esc(l)}" data-href="${esc(hrefFn(id))}" ${id === current ? 'selected' : ''}></ui5-tab>`; }).join('')}</ui5-tabcontainer>`;
}
function tabsCb(list, current, fn) {
  return `<ui5-tabcontainer class="tabs" collapsed fixed>${list.map(t => { const id = t.id || t; const l = t.label || t; return `<ui5-tab text="${esc(l)}" data-cb="${cb(() => fn(id))}" ${id === current ? 'selected' : ''}></ui5-tab>`; }).join('')}</ui5-tabcontainer>`;
}
function seg(list, current, fn) { return `<ui5-segmented-button class="seg">${list.map(t => `<ui5-segmented-button-item ${t === current ? 'selected' : ''} data-cb="${cb(() => fn(t))}">${esc(t)}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button>`; }
function kv(pairs) { return `<div class="kvgrid">${pairs.map(([k, v]) => `<div><span>${esc(k)}:</span> <b>${v}</b></div>`).join('')}</div>`; }
function searchBox(value, fn, ph = 'Search') { return `<ui5-input class="search" placeholder="${esc(ph)}" value="${esc(value || '')}" show-clear-icon data-enter="${cb(el => fn(el.value))}" data-chg="${cb(el => fn(el.value))}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>`; }
function json(o) { return `<pre>${esc(JSON.stringify(o, null, 2))}</pre>`; }
function notSimulated(name, what) {
  return `<div class="card"><h3>${esc(name)}</h3><p class="muted">${what || ''}</p></div>`;
}

/* ---------------- toast & menu ---------------- */
function toast(msg) {
  $$('ui5-toast').forEach(x => x.remove());
  const t = document.createElement('ui5-toast'); t.className = 'toast'; t.setAttribute('placement', 'BottomCenter'); t.textContent = msg;
  t.addEventListener('close', () => t.remove());
  document.body.appendChild(t); requestAnimationFrame(() => { if (t.isConnected) t.open = true; });
}
function closeMenu() { $$('ui5-menu.menu').forEach(m => { if (Date.now() - (m._at || 0) > 150) m.open = false; }); }
function showMenu(anchor, items) {
  $$('ui5-menu.menu').forEach(m => m.remove());
  const m = document.createElement('ui5-menu'); m.className = 'menu'; m._at = Date.now();
  const fns = [];
  m.innerHTML = items.map(i => { if (!i) return '<ui5-menu-separator></ui5-menu-separator>'; fns.push(i.fn); return `<ui5-menu-item text="${esc(i.label)}" ${i.icon ? `icon="${i.icon}"` : ''} ${i.disabled ? 'disabled' : ''} data-i="${fns.length - 1}"></ui5-menu-item>`; }).join('');
  m.addEventListener('item-click', e => { const n = +e.detail.item.dataset.i; m.open = false; setTimeout(() => fns[n] && fns[n](), 0); });
  m.addEventListener('close', () => setTimeout(() => m.remove(), 0));
  document.body.appendChild(m); m.opener = anchor; m.open = true;
}
function menuBtn(label, items, cls = '') {
  const parts = String(cls).split(/\s+/).filter(Boolean); const design = (parts.map(p => BTN_DESIGN[p]).find(Boolean)) || 'Default';
  const more = ['⋯', '…', '...', '•••'].includes(String(label).trim());
  return `<ui5-button class="btn ${esc(cls)}" design="${more ? 'Transparent' : design}" ${more ? 'icon="overflow" tooltip="More"' : 'end-icon="slim-arrow-down"'} data-menu="1" data-cb="${cb(el => showMenu(el, typeof items === 'function' ? items() : items))}">${more ? '' : label}</ui5-button>`;
}

/* ---------------- dialogs ----------------
   form({ title, size, steps:[{ title, fields:[...] } | { title, review:true } | { title, html:(v)=>str }], fields (one step), submit, onSubmit(v) -> error string | void })
   field: { name, label, type: text|textarea|rich|select|checkbox|switch|number|password|radio|checks|seg|help|html|file|readonly|month, options, value, req, hint, show(v), validate(value, v), placeholder, cls }
   max = greatest length of a text field: the number of characters left is shown below it (maxTip: text of the info icon next to it); rich = formatted text, see js/rte.js
   seg = segmented button; help = value help: pick(v, set) opens its own dialog; a radio field with inline: true puts the options side by side
   Drawn as a ui5-dialog. Several steps are shown with a Fiori wizard step bar, like "Create Instance or Subscription".
   wizard: true   step bar that shows only the steps reached so far, number and title above the content (SAP Integration Suite)
   full: true     full-screen icon in the header; nextLabel: text of the button Next Step
   submit2        a second button on the last step (submit2First: in front of the main one); onSubmit gets its text as third argument
   after(d, v, draw)  runs after each drawing of the step (of the dialog, when it has only one); draw() shows it again */
const DLG_W = { '': '36rem', wide: '48rem', xl: '64rem', sm: '28rem' };
function dialogShell(title, size, onClose) {
  const ov = document.createElement('div'); ov.className = 'overlay';
  const d = document.createElement('ui5-dialog'); d.setAttribute('header-text', title); d.style.width = DLG_W[size || ''] || DLG_W['']; d.style.maxWidth = '94vw';
  d.addEventListener('before-close', e => { if (e.detail && e.detail.escPressed === false) return; });
  d.addEventListener('close', () => { ov.remove(); if (onClose) onClose(); });
  ov.appendChild(d); document.body.appendChild(ov);
  requestAnimationFrame(() => { d.open = true; });
  return { ov, d, close: () => { if (d.open) d.open = false; else ov.remove(); } };
}
function form(cfg) {
  const steps = cfg.steps || [{ title: cfg.title, fields: cfg.fields || [], html: cfg.html, after: cfg.after }];
  const v = Object.assign({}, cfg.values || {});
  steps.forEach(s => (s.fields || []).forEach(f => { if (v[f.name] === undefined) v[f.name] = f.value !== undefined ? (typeof f.value === 'function' ? f.value(v) : f.value) : (f.type === 'checks' ? [] : f.type === 'checkbox' || f.type === 'switch' ? false : ''); }));
  let idx = 0; let errs = {}; let wide = false;
  const { ov, d, close } = dialogShell(cfg.title, cfg.size); if (cfg.cls) d.classList.add(...cfg.cls.split(" "));
  const optList = f => (typeof f.options === 'function' ? f.options(v) : f.options || []).map(o => typeof o === 'object' ? o : { v: o, l: o });
  const vs = f => errs[f.name] ? ` value-state="Negative"` : '';
  const vsMsg = f => errs[f.name] ? `<div slot="valueStateMessage">${esc(errs[f.name])}</div>` : '';
  const left = f => `${f.max - String((f.type === 'rich' && v[f.name + '__html']) || v[f.name] || '').length} characters remaining`;
  const fieldHtml = f => {
    if (f.show && !f.show(v)) return '';
    const val = v[f.name]; const id = 'f_' + f.name;
    const lab = f.label ? `<ui5-label for="${id}" ${f.req ? 'required' : ''} show-colon wrapping-type="Normal">${esc(f.label)}</ui5-label>` : '';
    let input = '';
    switch (f.type) {
      case 'html': return `<div class="field ${f.cls || ''}">${lab}${typeof f.html === 'function' ? f.html(v) : f.html}${errs[f.name] ? `<div class="errmsg">${esc(errs[f.name])}</div>` : ''}</div>`;
      case 'textarea': input = `<ui5-textarea id="${id}" name="${f.name}" placeholder="${esc(f.placeholder || '')}" rows="${f.rows || 4}" ${f.max ? `maxlength="${f.max}"` : ''} ${f.readonly ? 'readonly' : ''} growing growing-max-rows="${Math.max(f.rows || 4, 12)}" class="${f.mono ? 'mono' : ''}" value="${esc(val)}"${vs(f)}>${vsMsg(f)}</ui5-textarea>`; break;
      case 'select': {
        const opts = optList(f); const has = opts.some(o => String(o.v) === String(val));
        input = `<ui5-select id="${id}" name="${f.name}" data-rerender="1"${vs(f)}>${f.placeholder !== false ? `<ui5-option value="" ${!has ? 'selected' : ''}>${esc(f.placeholder || 'Select an option')}</ui5-option>` : ''}${opts.map(o => `<ui5-option value="${esc(o.v)}" ${String(o.v) === String(val) ? 'selected' : ''} ${o.disabled ? `data-disabled="1" additional-text="${esc(typeof o.disabled === 'string' ? o.disabled : 'Not available')}"` : ''} ${o.icon ? `icon="${o.icon}"` : ''}>${esc(o.l)}</ui5-option>`).join('')}${vsMsg(f)}</ui5-select>`; break;
      }
      case 'checkbox': return `<div class="field chk"><ui5-checkbox name="${f.name}" text="${esc(f.label)}" ${val ? 'checked' : ''} data-rerender="1" wrapping-type="Normal"></ui5-checkbox>${f.hint ? `<div class="hint" style="margin-left:2.25rem">${f.hint}</div>` : ''}</div>`;
      case 'switch': return `<div class="field row"><ui5-switch name="${f.name}" ${val ? 'checked' : ''} data-rerender="1" accessible-name="${esc(f.label)}"></ui5-switch><ui5-label>${esc(f.label)}</ui5-label></div>${f.hint ? `<div class="hint" style="margin:-.25rem 0 .75rem 3.75rem">${f.hint}</div>` : ''}`;
      case 'radio': input = `<div class="radios ${f.inline ? 'row' : ''}">${optList(f).map(o => `<div class="radio ${String(o.v) === String(val) ? 'on' : ''}"><ui5-radio-button name="${f.name}" value="${esc(o.v)}" text="${esc(o.l)}" ${String(o.v) === String(val) ? 'checked' : ''} data-rerender="1" wrapping-type="Normal"></ui5-radio-button>${o.d ? `<div class="hint" style="margin:-.125rem 0 .25rem 2rem">${esc(o.d)}</div>` : ''}</div>`).join('')}</div>`; break;
      case 'checks': input = `<div class="checks">${optList(f).map(o => `<div><ui5-checkbox name="${f.name}" data-multi="1" value="${esc(o.v)}" text="${esc(o.l)}" ${(val || []).includes(o.v) ? 'checked' : ''} wrapping-type="Normal"></ui5-checkbox>${o.d ? `<div class="hint" style="margin:-.125rem 0 .25rem 2rem">${esc(o.d)}</div>` : ''}</div>`).join('') || '<div class="muted small">Nothing to choose</div>'}</div>`; break;
      case 'file': input = `<ui5-file-uploader id="${id}" name="${f.name}" accept="${esc(f.accept || '')}" placeholder="${esc(val ? (f.fileLabel ? f.fileLabel(v) : v[f.name + '__name'] || 'file loaded') : 'No file chosen')}" data-file="1">${cfg.wizard ? '' : '<ui5-button icon="upload">Browse…</ui5-button>'}</ui5-file-uploader>${val && !cfg.wizard ? `<div class="hint">Loaded: ${esc(f.fileLabel ? f.fileLabel(v) : v[f.name + '__name'] || 'file')}</div>` : ''}`; break;
      case 'help': input = `<ui5-input id="${id}" name="${f.name}" value="${esc(val)}" placeholder="${esc(f.placeholder || '')}" ${f.typing ? '' : 'readonly'}${vs(f)} data-vh="1"><ui5-icon slot="icon" name="value-help" tooltip="${esc(f.tip || 'Show Value Help')}" interactive data-cb="${cb(() => pickValue(f))}"></ui5-icon>${vsMsg(f)}</ui5-input>`; break;
      case 'seg': input = `<ui5-segmented-button id="${id}" name="${f.name}" data-seg="1" accessible-name="${esc(f.label || f.name)}">${optList(f).map(o => `<ui5-segmented-button-item data-v="${esc(o.v)}" ${String(o.v) === String(val) ? 'selected' : ''}>${esc(o.l)}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button>`; break;
      case 'rich': input = RTE.html(f.name, v[f.name + '__html'] || esc(val).replace(/\n/g, '<br>'), f.label); break;
      case 'readonly': input = `<div class="ro">${esc(typeof f.value === 'function' ? f.value(v) : val)}</div>`; break;
      case 'date': input = `<ui5-date-picker id="${id}" name="${f.name}" value-format="yyyy-MM-dd" display-format="medium" value="${esc(val)}" style="width:100%"${vs(f)}>${vsMsg(f)}</ui5-date-picker>`; break;
      case 'month': input = `<input class="native" id="${id}" name="${f.name}" type="month" value="${esc(val)}">`; break;
      default: {
        const T = { number: 'Number', password: 'Password', email: 'Email', url: 'URL', tel: 'Tel' }[f.type] || 'Text';
        input = `<ui5-input id="${id}" name="${f.name}" type="${T}" value="${esc(val)}" placeholder="${esc(f.placeholder || '')}" ${f.max ? `maxlength="${f.max}"` : ''} ${f.readonlyIf && f.readonlyIf(v) ? 'readonly' : ''} ${f.type === 'password' ? '' : 'show-clear-icon'}${vs(f)}>${vsMsg(f)}</ui5-input>`;
      }
    }
    return `<div class="field ${f.cls || ''} ${errs[f.name] ? 'err' : ''}">${lab}${input}${f.max ? `<div class="fcount"><span data-count="${f.name}">${left(f)}</span>${f.maxTip ? `<ui5-icon name="hint" tooltip="${esc(f.maxTip)}" show-tooltip></ui5-icon>` : ''}</div>` : ''}${f.hint ? `<div class="hint">${f.hint}</div>` : ''}${errs[f.name] && !/^(text|textarea|select|number|password|email|url|tel|date|undefined)$/.test(String(f.type)) ? `<div class="errmsg">${esc(errs[f.name])}</div>` : ''}</div>`;
  };
  // a field with a value help (type 'help'): f.pick(v, set) opens its dialog and hands over the chosen values
  const pickValue = f => { read(); f.pick(v, o => { Object.assign(v, o); if (cfg.live) Object.assign(v, cfg.live(v, f.name) || {}); delete errs[f.name]; draw(); }); };
  const allFields = () => steps.flatMap(s => s.fields || []);
  const reviewHtml = () => `<div class="review">${steps.filter((s, i) => !s.review && !(s.skip && s.skip(v)) && (s.fields || []).some(f => f.type !== 'html' && f.label)).map(s => `<h4>${esc(s.title || '')}</h4><div class="kvgrid" style="grid-template-columns:1fr">${(s.fields || []).filter(f => f.type !== 'html' && f.label && (!f.show || f.show(v)) && !f.noReview).map(f => {
    let val = v[f.name]; if (f.type === 'checkbox' || f.type === 'switch') val = val ? 'Yes' : 'No';
    if (Array.isArray(val)) { const l = f.type === 'checks' ? optList(f) : []; val = val.map(x => (l.find(o => String(o.v) === String(x)) || { l: x }).l).join(', '); }
    if (['select', 'radio', 'seg'].includes(f.type)) { const o = optList(f).find(o => String(o.v) === String(val)); if (o) val = o.l; }
    if (f.type === 'password') val = val ? '••••••••' : '';
    return `<div><span>${esc(f.label)}:</span> <b>${esc(val || '-')}</b></div>`; }).join('')}</div>`).join('')}</div>`;
  const read = () => {
    $$('[name]', d).forEach(el => {
      const n = el.getAttribute('name'); const tag = el.tagName;
      if (tag === 'UI5-CHECKBOX' && el.dataset.multi) v[n] = $$(`ui5-checkbox[name="${n}"]`, d).filter(x => x.checked).map(x => x.getAttribute('value'));
      else if (tag === 'UI5-CHECKBOX' || tag === 'UI5-SWITCH') v[n] = !!el.checked;
      else if (tag === 'UI5-RADIO-BUTTON') { if (el.checked) v[n] = el.getAttribute('value'); }
      else if (tag === 'UI5-SEGMENTED-BUTTON') { const o = el.selectedItems && el.selectedItems[0]; if (o) v[n] = o.dataset.v; }
      else if (tag === 'UI5-SELECT') { const o = el.selectedOption; v[n] = o && !o.dataset.disabled ? (o.getAttribute('value') ?? '') : ''; }
      else if (tag === 'UI5-FILE-UPLOADER') { /* handled on change */ }
      else if (el.dataset.rich) { v[n + '__html'] = RTE.clean($('.rte-b', el).innerHTML); v[n] = RTE.text(v[n + '__html']); }
      else if (tag === 'INPUT' && el.type === 'checkbox') v[n] = el.checked;
      else if (tag === 'INPUT' && el.type === 'radio') { if (el.checked) v[n] = el.value; }
      else if (tag === 'INPUT' && el.type === 'file') { /* handled on change */ }
      else if ('value' in el) v[n] = el.value;
    });
    if (steps[idx].read) steps[idx].read(d, v);
  };
  const validate = () => {
    errs = {};
    (steps[idx].fields || []).forEach(f => {
      if (f.show && !f.show(v)) return;
      if (f.req && (v[f.name] === '' || v[f.name] == null || (Array.isArray(v[f.name]) && !v[f.name].length))) errs[f.name] = f.type === 'select' || f.type === 'radio' ? 'Select a value' : 'Enter a value';
      if (!errs[f.name] && f.validate) { const m = f.validate(v[f.name], v); if (m) errs[f.name] = m; }
    });
    return !Object.keys(errs).length;
  };
  const live = () => steps.map((st, i) => i).filter(i => !(steps[i].skip && steps[i].skip(v)));
  const nextIdx = () => live().find(i => i > idx);
  const prevIdx = () => live().filter(i => i < idx).pop();
  // cfg.wizard: the step bar of SAP Integration Suite shows only the steps reached so far, then a dashed line. The last three have their titles, the ones before become a stack.
  const wizardBar = reached => { const k = Math.max(0, reached.length - 3); const step = (i, n, stack) => `<div class="ws ${i === idx ? 'on' : 'done'} ${stack ? 'stack' : ''}" ${i < idx ? `title="${esc(steps[i].title)}" data-cb="${cb(() => { read(); idx = i; draw(); })}"` : ''}><span class="n">${n + 1}</span>${stack !== undefined ? '' : `<span class="t">${esc(steps[i].title)}</span>`}</div>`;
    return `<div class="wizbar prog">${k ? step(reached[k - 1], k - 1, k > 1) + '<div class="wl gap"></div>' : ''}${reached.slice(k).map((i, n) => step(i, n + k)).join('<div class="wl"></div>')}<div class="wl rest"></div></div>`; };
  const draw = () => {
    const s = steps[idx]; const last = nextIdx() === undefined; const shown = live();
    const body = s.review ? `<p class="muted small" style="margin-top:0">Check what you entered, then choose ${esc(cfg.submit || 'Create')}.</p>` + reviewHtml() : (s.html ? (typeof s.html === 'function' ? s.html(v) : s.html) : '') + (s.fields || []).map(fieldHtml).join('');
    const pos = shown.indexOf(idx);
    const stepBar = cfg.wizard ? wizardBar(shown.filter(i => i <= idx)) : shown.length > 1 ? `<div class="wizbar">${shown.map((i, n) => `<div class="ws ${i === idx ? 'on' : i < idx ? 'done' : ''}" ${i < idx ? `data-cb="${cb(() => { read(); idx = i; draw(); })}"` : ''}><span class="n">${i < idx ? '<ui5-icon name="accept"></ui5-icon>' : n + 1}</span><span class="t">${esc(steps[i].title)}</span></div>`).join('<div class="wl"></div>')}</div>` : '';
    d.innerHTML = `${cfg.full ? `<div slot="header" class="dlg-fh"><b>${esc(cfg.title)}</b><ui5-button design="Transparent" class="dlg-full" icon="${wide ? 'exit-full-screen' : 'full-screen'}" tooltip="${wide ? 'Exit Full Screen' : 'Full Screen'}" data-cb="${cb(() => { read(); wide = !wide; d.classList.toggle('dlg-wide', wide); draw(); })}"></ui5-button></div>` : ''}${stepBar}<div class="dlg-content">${cfg.wizard ? `<h3 class="wiz-h">${pos + 1}. ${esc(s.title)}</h3>` : ''}${cfg.intro && idx === 0 ? `<p class="muted small" style="margin-top:0">${cfg.intro}</p>` : ''}${body}<div id="formErr"></div></div>
      <div slot="footer" class="dlg-foot">
        ${prevIdx() !== undefined ? btn('Previous', () => { read(); idx = prevIdx(); draw(); }, cfg.wizard ? 'ghost' : '') : ''}
        ${last && cfg.submit2 && cfg.submit2First ? btn(esc(cfg.submit2), () => submit(cfg.submit2), 'ghost') : ''}
        ${last ? btn(esc(cfg.submit || 'Create'), () => submit(), cfg.danger ? 'danger' : 'primary') + (cfg.submit2 && !cfg.submit2First ? btn(esc(cfg.submit2), () => submit(cfg.submit2), 'ghost') : '') : btn(cfg.nextLabel || 'Next Step', () => { read(); if (validate()) { idx = nextIdx(); draw(); } else draw(); }, 'primary')}
        ${btn('Cancel', close, 'ghost')}
      </div>`;
    $$('[data-rerender],[data-seg]', d).forEach(el => el.addEventListener(el.dataset.seg ? 'selection-change' : 'change', () => { read(); if (cfg.onChange) cfg.onChange(v, el.getAttribute('name')); if (cfg.live) Object.assign(v, cfg.live(v, el.getAttribute('name')) || {}); draw(); })); // a choice in a select can fill other fields too (live)
    $$('ui5-file-uploader[data-file]', d).forEach(el => el.addEventListener('change', e => {
      const n0 = el.getAttribute('name'); const file = (e.detail && e.detail.files && e.detail.files[0]) || (el.files && el.files[0]); if (!file) { if (cfg.wizard && v[n0]) { read(); v[n0] = ''; if (cfg.onChange) cfg.onChange(v, n0); draw(); } return; } const r = new FileReader();
      r.onload = () => { read(); const n = el.getAttribute('name'); v[n] = r.result; v[n + '__name'] = file.name; if (cfg.onChange) cfg.onChange(v, n); draw(); }; r.readAsText(file);
    }));
    if (cfg.wizard) $$('ui5-file-uploader[data-file]', d).forEach(el => { const n = el.getAttribute('name'); if (v[n]) el._selectedFilesNames = [v[n + '__name'] || 'file']; }); // the chosen file as a token, like in Integration Suite
    if (cfg.live) $$('ui5-input', d).forEach(el => el.addEventListener('input', () => { read(); const upd = cfg.live(v, el.getAttribute('name')) || {}; Object.entries(upd).forEach(([k, val]) => { v[k] = val; const t = $(`[name="${k}"]`, d); if (t) t.value = val; }); }));
    $$('.rte', d).forEach(RTE.wire);
    // a field marked as wrong turns normal again as soon as it is changed
    $$('[value-state="Negative"]', d).forEach(el => ['input', 'change'].forEach(ev => el.addEventListener(ev, () => { el.removeAttribute('value-state'); delete errs[el.getAttribute('name')]; }, { once: true })));
    if (s.after) s.after(d, v, draw);
    if (!s.noFocus) setTimeout(() => { const first = $('[value-state="Negative"]', d) || $('ui5-input:not([readonly]),ui5-textarea', d); if (first) first.focus(); }, 60);
  };
  const submit = which => {
    read(); if (!validate()) { draw(); return; }
    const res = cfg.onSubmit ? cfg.onSubmit(v, close, which) : null;
    if (typeof res === 'string') { $('#formErr', d).innerHTML = `<ui5-message-strip design="Negative" hide-close-button>${esc(res)}</ui5-message-strip>`; return; }
    if (res !== false) close();
  };
  draw();
  d.addEventListener('input', () => { const c = $$('[data-count]', d); if (c.length) { read(); c.forEach(el => { el.textContent = left(allFields().find(f => f.name === el.dataset.count)); }); } });
  return { close, values: v, redraw: draw, el: d };
}
function confirmDlg(title, text, onYes, yesLabel = 'OK', danger = false) {
  form({ title, html: `<p style="margin:0">${text}</p>`, submit: yesLabel, danger, size: 'sm', onSubmit: () => { onYes(); } });
}
function infoDlg(title, html, size = '') {
  const { ov, d, close } = dialogShell(title, size);
  d.innerHTML = `<div class="dlg-content">${html}</div><div slot="footer" class="dlg-foot">${btn('Close', close, 'ghost')}</div>`;
  return ov;
}
function copy(text) { navigator.clipboard?.writeText(text).then(() => toast('Copied to clipboard'), () => toast('Copy not allowed here')); }
function later(ms, fn) { setTimeout(() => { fn(); save(); if (document.querySelectorAll('.overlay').length === 0) render(); }, ms); }
/* Pick a local file and add its name and (text) content to a textarea, as the Attach / Upload file buttons do. */
function attachToTextarea(sel) {
  const inp = document.createElement('input'); inp.type = 'file';
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const r = new FileReader();
    const bin = /\.(xlsx|xls|pdf|docx|pptx|png|jpe?g|gif|zip|parquet)$/i.test(f.name); r.onload = () => { const ta = document.querySelector(sel); if (ta) { ta.value = `${ta.value}${ta.value ? '\n\n' : ''}[Attached: ${f.name}]${bin ? '' : '\n' + String(r.result).slice(0, 4000)}`; ta.focus(); } toast(`${f.name} attached`); };
    r.readAsText(f); };
  inp.click();
}
