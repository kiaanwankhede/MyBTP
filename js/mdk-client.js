/* The MDK client on a phone (#/mdk-client): MyBTP's stand-in for the SAP Mobile Services Client that SAP's MDK
   tutorials install on Android or iOS. It onboards with the QR code of a deployed app (scan, agree, start, log on,
   allow, passcode), downloads the deployed metadata bundle and runs it: Main.page (SectionedTable or
   BottomNavigation), ObjectTable list pages with their ObjectCell bindings ({Prop}, {Nav/Prop}, $(DT,..), $(C,..)),
   rules for captions and styles (run with a small clientAPI: count, binding), detail pages, create and edit forms,
   delete, the user menu from UserMenuPopover.action (Sync Changes, Support, Check for Updates, Reset) and the
   "New Version Available!" prompt when a newer version is deployed. Offline apps keep a local store and a queue of
   changes until Sync Changes; online apps write straight to the service. The look is MyBTP's own phone frame. */
'use strict';
(function () {
  if (!window.MDK || !window.MDKG) return;
  const I = (n, c) => `<ui5-icon name="${n}"${c ? ` class="${c}"` : ''}></ui5-icon>`;
  const emit = (t, d) => { if (window.PR) PR.emit(t, d); };
  const D = () => { const m = MDK.MD(); m.device = m.device || {}; const d = m.device; d.os = d.os || 'android'; d.stack = d.stack || []; return d; };
  const appOf = d => MDK.MD().apps.find(a => a.id === d.app);
  const verOf = (a, n) => a && a.versions.find(v => v.n === n);
  const J = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  let banner = '';

  /* ---------- metadata access ---------- */
  const fileOf = (v, ref) => { if (!v || !ref) return null; const r = String(ref).replace(/^\/[^/]+\//, ''); return v.files[r] != null ? { path: r, text: v.files[r] } : null; };
  const jsonOf = (v, ref) => { const f = fileOf(v, ref); return f ? J(f.text) : null; };
  const offlineOf = v => { const a = jsonOf(v, 'Application.app'); return !!(a && [].concat(a.OnLaunch || []).some(x => /InitializeOffline/.test(x))); };
  const data = d => { const a = appOf(d); const v = verOf(a, d.ver); return offlineOf(v) ? d.store : a.data; };

  /* rules: the exported function runs with a small clientAPI; count() resolves at once */
  const sync = x => (x && typeof x.then === 'function') ? x : { then: f => sync(f(x)), catch: () => sync(x) };
  function runRule(d, v, ref, binding) {
    const f = fileOf(v, ref); if (!f) return { err: `Rule ${ref} not found` };
    const src = f.text.replace(/export\s+default\s+function\s+(\w+)/, 'return function $1');
    const api = { binding: binding || {}, count: (svc, set) => sync(((data(d) || {})[set] || []).length), getPageProxy() { return api; }, executeAction: () => sync({ data: '' }), actionResults: {} };
    try { let out = new Function(src)()(api); let val; if (out && typeof out.then === 'function') out.then(x => { val = x; }); else val = out; return { val }; }
    catch (e) { return { err: `${f.path}: ${e.message}` }; }
  }
  const isRule = s => typeof s === 'string' && /\/Rules\/.+\.js$/.test(s);
  let lastCap = '';
  const capOf = (d, v, c, b) => { if (!isRule(c)) return c || ''; const r = runRule(d, v, c, b); const s = r.err ? '' : String(r.val == null ? '' : r.val);
    if (s && /Caption\.js$/.test(c) && lastCap !== v.n + s) { lastCap = v.n + s; const a = appOf(d); setTimeout(() => emit('mdk-client', { op: 'caption', text: s, appId: a && a.appId, ver: v.n }), 0); }
    return s; };

  /* bindings */
  function bind(d, s, row, set) {
    if (s == null) return ''; s = String(s);
    const val = p => { if (p.includes('/')) { const [nav, prop] = p.split('/'); const t = nav === 'Customer' ? ((data(d).Customers || []).find(c => c.CustomerID === row.CustomerID)) : nav === 'Product' ? ((data(d).Products || []).find(x => x.ProductID === row.ProductID)) : null; return t ? t[prop] : ''; } return row[p]; };
    s = s.replace(/\$\(DT,\{([\w/]+)\}[^)]*\)/g, (x, p) => { const t = Date.parse(val(p)); return isNaN(t) ? '' : new Date(t).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }); });
    s = s.replace(/\$\(C,\{([\w/]+)\},\{([\w/]+)\}[^)]*\)\)?/g, (x, p, c) => { const n = Number(val(p)); try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: val(c) || 'EUR' }).format(n); } catch (e) { return n.toFixed(2) + ' ' + val(c); } });
    return s.replace(/\{([\w/]+)\}/g, (x, p) => { const v = val(p); return v == null ? '' : String(v); });
  }

  /* ---------- device actions ---------- */
  const push = (pg, extra) => { const d = D(); d.stack.push(Object.assign({ page: pg }, extra || {})); emit('mdk-client', { op: 'page', page: pg.replace(/^.*\/Pages\//, ''), appId: (appOf(d) || {}).appId }); save(); render(); };
  const pop = () => { const d = D(); d.stack.pop(); save(); render(); };
  const flash = (msg, ms) => { banner = msg; render(); setTimeout(() => { if (banner === msg) { banner = ''; render(); } }, ms || 2200); };
  function action(ref, ctx) { // runs an .action file of the deployed version
    const d = D(); const a = appOf(d); const v = verOf(a, d.ver); const x = jsonOf(v, ref);
    if (!x) { flash(`Action ${String(ref).split('/').pop()} not found`); return; }
    const T = x._Type;
    if (T === 'Action.Type.Navigation') return push(x.PageToOpen, { binding: ctx && ctx.binding, set: ctx && ctx.set, modal: !!x.ModalPage });
    if (T === 'Action.Type.PopoverMenu') { d.menu = x.PopoverItems || []; save(); render(); return; }
    if (T === 'Action.Type.ClosePage') return pop();
    if (T === 'Action.Type.ODataService.DeleteEntity') return confirmDlg('Delete', 'Delete current entity?', () => change('delete', x.Target.EntitySet, ctx.binding), 'Delete', true);
    if (T === 'Action.Type.ODataService.CreateEntity' || T === 'Action.Type.ODataService.UpdateEntity') return saveForm(x, ctx);
    if (T === 'Action.Type.BannerMessage' || T === 'Action.Type.OfflineOData.Upload') return syncNow();
    if (T === 'Action.Type.ProgressBanner') return checkUpdates();
    if (T === 'Action.Type.Logout') return confirmDlg('Reset', 'This resets the app: your passcode, the local data and any changes not yet synced are removed. Continue?', () => reset(), 'Reset', true);
    if (T === 'Action.Type.Message' || T === 'Action.Type.ToastMessage') return flash(x.Message || '');
    flash(`${T} is not supported in this client`);
  }
  function saveForm(x, ctx) {
    const d = D(); const set = x.Target.EntitySet; const E = MDKG.ENT[set]; const row = {};
    Object.keys(x.Properties || {}).forEach(p => { const el = document.getElementById('mdF-' + p); if (el) row[p] = el.value.trim(); });
    const sch = { Price: 1, StockQuantity: 1, GrossAmount: 1, NetAmount: 1, TaxAmount: 1, Quantity: 1 };
    Object.keys(row).forEach(p => { if (sch[p] && row[p] !== '') row[p] = Number(row[p]); });
    if (x._Type.endsWith('CreateEntity')) {
      if (!row[E.key]) { flash(`${E.key} is required`); return; }
      if ((data(d)[set] || []).some(r => String(r[E.key]) === String(row[E.key]))) { flash(`${E.key} ${row[E.key]} already exists`); return; }
      if (Object.keys(row).some(p => sch[p] && row[p] !== '' && isNaN(row[p]))) { flash('Enter numbers in the number fields'); return; }
      change('create', set, row);
    } else { Object.keys(row).forEach(p => { if (sch[p] && isNaN(row[p])) delete row[p]; }); change('update', set, Object.assign({}, ctx.binding, row)); }
  }
  function change(op, set, row) {
    const d = D(); const a = appOf(d); const v = verOf(a, d.ver); const key = MDKG.ENT[set].key; const tgt = data(d); tgt[set] = tgt[set] || [];
    const i = tgt[set].findIndex(r => String(r[key]) === String(row[key]));
    if (op === 'create') tgt[set].push(row); else if (op === 'update' && i >= 0) tgt[set][i] = row; else if (op === 'delete' && i >= 0) tgt[set].splice(i, 1);
    const off = offlineOf(v); if (off) d.queue.push({ op, set, key: row[key], row });
    emit('mdk-client', { op, set, key: String(row[key]), offline: off, appId: a.appId });
    // close the form (create/edit) or the detail page (delete); after an edit the detail shows the new values
    d.stack.pop(); if (op === 'update' && d.stack.length) d.stack[d.stack.length - 1].binding = row;
    save(); flash(off ? 'Saved on the device. Sync Changes sends it to the back end.' : 'Saved');
  }
  function syncNow() {
    const d = D(); const a = appOf(d); if (!offlineOf(verOf(a, d.ver))) { flash('This app works online: nothing to sync'); return; }
    const n = d.queue.length; d.menu = null; banner = 'Sync in progress...'; render();
    setTimeout(() => { d.queue.forEach(q => { const key = MDKG.ENT[q.set].key; const L = a.data[q.set] = a.data[q.set] || []; const i = L.findIndex(r => String(r[key]) === String(q.key));
      if (q.op === 'create' && i < 0) L.push(q.row); else if (q.op === 'update' && i >= 0) L[i] = q.row; else if (q.op === 'delete' && i >= 0) L.splice(i, 1); });
      d.queue = []; d.store = JSON.parse(JSON.stringify(a.data)); emit('mdk-client', { op: 'sync', n, appId: a.appId }); save(); flash('Sync completed'); }, 1500);
  }
  function checkUpdates() {
    const d = D(); const a = appOf(d); d.menu = null; banner = 'Checking for Updates...'; render();
    setTimeout(() => { banner = ''; const last = a.versions[a.versions.length - 1];
      if (last.n > d.ver) askUpdate(); else { const g = jsonOf(verOf(a, d.ver), 'Globals/Application/AppDefinition_Version.global'); flash(`You are already using the latest version: ${(g && g.Value) || '1.0.0'}.${d.ver}`); } }, 1200);
  }
  function askUpdate() {
    const d = D(); const a = appOf(d); const v = verOf(a, d.ver); const m = jsonOf(v, 'Actions/Application/OnWillUpdate.action') || { Title: 'New Version Available!', Message: 'A new version of the application is now ready to apply. Do you want to update to this version?', OKCaption: 'Now', CancelCaption: 'Later' };
    d.prompt = { title: m.Title, msg: m.Message, ok: m.OKCaption || 'OK', no: m.CancelCaption || 'Cancel' }; save(); render();
  }
  function applyUpdate(yes) {
    const d = D(); const a = appOf(d); d.prompt = null;
    if (!yes) { d.later = a.versions[a.versions.length - 1].n; save(); render(); return; }
    d.ver = a.versions[a.versions.length - 1].n; d.later = 0; d.stack = []; emit('mdk-client', { op: 'update-app', ver: d.ver, appId: a.appId }); save(); flash('Updating the application...', 1500);
  }
  function reset() { const d = D(); const a = appOf(d); emit('mdk-client', { op: 'reset', appId: a && a.appId }); MDK.MD().device = { os: d.os }; save(); render(); }

  /* ---------- screens ---------- */
  const top = (title, left, right) => `<div class="md-bar">${left || ''}<span class="md-cap">${esc(title)}</span><span class="grow"></span>${right || ''}</div>`;
  const back = () => `<a class="md-ib" id="mdBack" data-cb="${cb(pop)}">${I('nav-back')}</a>`;
  function onboard(d) {
    const apps = MDK.MD().apps.filter(a => a.versions.length);
    const st = d.onb || 'welcome'; const a = appOf(d);
    const step = (k, fn) => cb(() => { d.onb = k; if (fn) fn(); save(); render(); });
    if (st === 'welcome') return `<div class="md-onb"><div class="md-logo">${I('iphone')}</div><h3>SAP Mobile Services Client</h3><p>Scan the QR code of your MDK app to get started.</p>
      <ui5-button design="Emphasized" id="mdScan" data-cb="${step('scan')}">Scan</ui5-button></div>`;
    if (st === 'scan') return `${top('Scan QR Code', `<a class="md-ib" data-cb="${step('welcome')}">${I('decline')}</a>`)}<div class="md-scan"><div class="md-cam">${I('camera')}<span>Point the camera at the QR code</span></div>
      <p class="small">QR codes on your screen (from <b>mdk-manage › deploy</b> with a QR code, or <b>MDK: Show QR Code for Onboarding</b>):</p>
      ${apps.length ? apps.map(x => `<a class="md-qr" data-app="${esc(x.appId)}" data-cb="${cb(() => { d.app = x.id; d.onb = 'eula'; emit('mdk-client', { op: 'scan', appId: x.appId }); save(); render(); })}"><span class="md-qrs"></span><b>${esc(x.name)}</b><span>${esc(x.appId)}</span></a>`).join('')
        : '<p class="md-empty">No deployed MDK app yet. Deploy your project with Cline (the MDK MCP server, mdk-manage) and ask for a QR code.</p>'}</div>`;
    if (!a) { d.onb = 'welcome'; return onboard(d); }
    if (st === 'eula') return `${top('Terms and Conditions')}<div class="md-pad"><h4>End User License Agreement</h4><p class="small">This practice client runs the MDK app ${esc(a.name)} from SAP Mobile Services in org ${esc(a.org)} / space ${esc(a.space)}. It stores the app data on this (pretend) device.</p>
      <div class="md-btns"><ui5-button id="mdDisagree" data-cb="${step('welcome', () => { d.app = null; })}">Disagree</ui5-button><ui5-button design="Emphasized" id="mdAgree" data-cb="${step('start')}">Agree</ui5-button></div></div>`;
    if (st === 'start') return `<div class="md-onb"><div class="md-logo">${I('iphone')}</div><h3>${esc(a.name)}</h3><p class="small">${esc(a.appId)}</p><p>Connect to SAP Mobile Services to get the app.</p><ui5-button design="Emphasized" id="mdStart" data-cb="${step('logon')}">Start</ui5-button></div>`;
    if (st === 'logon') { const u = (window.S && S.user && (S.user.email || S.user.name)) || 'student@example.com';
      return `${top('Log On')}<div class="md-pad"><p class="small">Security: ${esc(a.sec)}. Sign in with the account of your SAP BTP subaccount (${esc(a.org)}).</p><div class="md-acc">${I('person-placeholder')} ${esc(u)}</div>
      <ui5-button design="Emphasized" id="mdLogon" data-cb="${step('allow')}">Continue</ui5-button></div>`; }
    if (st === 'allow') return `${top('Data Privacy')}<div class="md-pad"><h4>Allow ${esc(a.name)} to send usage data and notifications?</h4><p class="small">You can change this later in the app settings.</p>
      <div class="md-btns"><ui5-button id="mdDeny" data-cb="${step('pass')}">Deny</ui5-button><ui5-button design="Emphasized" id="mdAllow" data-cb="${step('pass')}">Allow</ui5-button></div></div>`;
    if (st === 'pass' || st === 'pass2') return `${top(st === 'pass' ? 'Create Passcode' : 'Confirm Passcode')}<div class="md-pad"><p class="small">${st === 'pass' ? 'Enter a passcode of at least 8 digits. It unlocks the app on this device.' : 'Enter the passcode again.'}</p>
      <input id="mdPass" class="md-in" type="password" inputmode="numeric" autocomplete="off" maxlength="12">${d.err ? `<div class="md-err">${esc(d.err)}</div>` : ''}
      <ui5-button design="Emphasized" id="mdPassNext" data-cb="${cb(() => { const p = (document.getElementById('mdPass') || {}).value || '';
        if (st === 'pass') { if (!/^\d{8,12}$/.test(p)) d.err = 'The passcode needs 8 to 12 digits.'; else { d.err = ''; d.pc1 = p; d.onb = 'pass2'; } }
        else if (p !== d.pc1) { d.err = 'The passcodes do not match.'; d.onb = 'pass'; } else { d.err = ''; d.pc1 = null; finishOnboard(d); return; }
        save(); render(); })}">Next</ui5-button></div>`;
    return '';
  }
  function finishOnboard(d) {
    const a = appOf(d); d.onb = 'done'; d.ver = a.versions[a.versions.length - 1].n; d.stack = []; d.queue = [];
    const v = verOf(a, d.ver); d.store = offlineOf(v) ? JSON.parse(JSON.stringify(a.data)) : null;
    emit('mdk-client', { op: 'onboard', appId: a.appId, ver: d.ver, offline: offlineOf(v) }); save();
    banner = offlineOf(v) ? 'Downloading...' : ''; render();
    setTimeout(() => { flash(offlineOf(v) ? 'Application data initialized' : 'Connected'); }, offlineOf(v) ? 1300 : 10);
  }

  function listSection(d, v, sec, page) {
    const set = sec.Target && sec.Target.EntitySet; const oc = sec.ObjectCell || {}; const q = (d.q || {})[page] || '';
    let rows = ((data(d) || {})[set] || []).slice();
    const qo = (sec.Target && sec.Target.QueryOptions) || ''; const ob = /\$orderby=(\w+)( desc)?/.exec(qo); if (ob) rows.sort((x, y) => (x[ob[1]] > y[ob[1]] ? 1 : -1) * (ob[2] ? -1 : 1));
    if (q) rows = rows.filter(r => Object.values(r).some(x => String(x).toLowerCase().includes(q.toLowerCase())));
    const style = oc.Styles && oc.Styles.StatusText;
    const cells = rows.map(r => { const cls = style && isRule(style) ? capOf(d, v, style, r) : '';
      return `<a class="md-cell" data-cb="${cb(() => oc.OnPress && action(oc.OnPress, { binding: r, set }))}"><div class="md-cm"><b>${esc(bind(d, oc.Title, r))}</b><span>${esc(bind(d, oc.Subhead, r))}</span><span class="md-desc">${esc(bind(d, oc.Description, r))}</span></div>
        <div class="md-cr">${oc.StatusText ? `<span class="md-st ${esc(cls)}">${esc(bind(d, oc.StatusText, r))}</span>` : ''}<span class="md-fn">${esc(bind(d, oc.Footnote, r))}</span></div>${oc.AccessoryType ? I('slim-arrow-right', 'md-acc-i') : ''}</a>`; }).join('');
    return `${sec.Search && sec.Search.Enabled ? `<div class="md-search">${I('search')}<input id="mdSearch" data-page="${esc(page)}" placeholder="Search" value="${esc(q)}"></div>` : ''}${cells || `<p class="md-empty">${esc((sec.EmptySection || {}).Caption || 'No record found!')}</p>`}`;
  }
  function sections(d, v, ctl, page, b) {
    return (ctl.Sections || []).map(sec => {
      const T = sec._Type;
      if (T === 'Section.Type.SimplePropertyCollection') return `${sec.Header && sec.Header.Caption ? `<div class="md-sh">${esc(sec.Header.Caption)}</div>` : ''}${(sec.SimplePropertyCells || []).map(c => `<a class="md-row" data-cb="${cb(() => c.SimplePropertyCell.OnPress && action(c.SimplePropertyCell.OnPress))}">${esc(c.SimplePropertyCell.KeyName)}<span class="grow"></span>${I('slim-arrow-right')}</a>`).join('')}`;
      if (T === 'Section.Type.ObjectTable') return listSection(d, v, sec, page);
      if (T === 'Section.Type.ObjectHeader') return `<div class="md-oh"><h3>${esc(bind(d, sec.ObjectHeader.HeadlineText, b || {}))}</h3><span>${esc(bind(d, sec.ObjectHeader.Subhead, b || {}))}</span></div>`;
      if (T === 'Section.Type.KeyValue') return `<div class="md-kv">${(sec.KeyAndValues || []).map(k => `<div><span>${esc(k.KeyName)}</span><b>${esc(bind(d, k.Value, b || {}))}</b></div>`).join('')}</div>`;
      if (T === 'Section.Type.ContactCell') return (sec.ContactCells || []).map(c => `<div class="md-pad"><h4>${esc(c.ContactCell.Headline)}</h4>${(c.ContactCell.ActivityItems || []).map(x => `<div class="md-row">${I(x.ActivityType === 'Phone' ? 'call' : 'email')} ${esc(x.ActivityValue)}</div>`).join('')}</div>`).join('');
      return `<div class="md-err">Unsupported section ${esc(T)}</div>`;
    }).join('');
  }
  function form(d, ctl, b) {
    return `<div class="md-form">${(ctl.Sections || []).map(s => (s.Controls || []).map(c => `<label class="md-fc"><span>${esc(c.Caption)}</span><input id="mdF-${esc(c._Name)}" value="${esc(bind(d, c.Value, b || {}))}" ${b && c._Name === (MDKG.ENT[(D().stack.slice(-1)[0] || {}).set] || {}).key ? 'readonly' : ''}></label>`).join('')).join('')}</div>`;
  }
  function pageHtml(d, a, v, ref, fr) {
    const pg = jsonOf(v, ref); if (!pg) return `${top('Error', back())}<div class="md-err">Page ${esc(ref)} not found in version ${v.n}</div>`;
    const b = fr && fr.binding; const items = (pg.ActionBar && pg.ActionBar.Items) || [];
    const bar = side => items.filter(i => (i.Position || 'Right') === side).map(i => { const ic = i.SystemItem ? { Add: 'add', Edit: 'edit', Trash: 'delete', Save: 'save', Cancel: 'decline' }[i.SystemItem] : String(i.Icon || '').replace('sap-icon://', '') || 'menu2';
      return `<a class="md-ib md-ab-${esc((i.SystemItem || i.Caption || '').replace(/\s/g, ''))}" title="${esc(i.SystemItem || i.Caption || '')}" data-cb="${cb(() => i.OnPress && action(i.OnPress, { binding: b, set: fr && fr.set }))}">${I(ic)}</a>`; }).join('');
    const left = d.stack.length && !items.some(i => i.Position === 'Left') ? back() : bar('Left');
    const ctl = (pg.Controls || [])[0] || {};
    if (ctl._Type === 'Control.Type.BottomNavigation') {
      const its = ctl.Items || []; const k = Math.min(d.tab || 0, its.length - 1); const it = its[k];
      const inner = it && jsonOf(v, it.PageToOpen);
      const innerBar = inner ? ((inner.ActionBar && inner.ActionBar.Items) || []).map(i => `<a class="md-ib md-ab-${esc(i.SystemItem || '')}" title="${esc(i.SystemItem || '')}" data-cb="${cb(() => i.OnPress && action(i.OnPress))}">${I(i.SystemItem === 'Add' ? 'add' : 'menu2')}</a>`).join('') : '';
      return `${top(inner ? capOf(d, v, inner.Caption) : '', '', innerBar + bar('Right'))}<div class="md-body">${inner ? sections(d, v, (inner.Controls || [])[0] || {}, it.PageToOpen) : ''}</div>
        <div class="md-bn">${its.map((x, i) => `<a class="${i === k ? 'on' : ''}" data-tab="${i}" data-cb="${cb(() => { d.tab = i; emit('mdk-client', { op: 'tab', tab: x.Caption, appId: a.appId }); save(); render(); })}">${I(String(x.Image || '').replace('sap-icon://', '') || 'list')}<span>${esc(x.Caption)}</span></a>`).join('')}</div>`;
    }
    const body = ctl._Type === 'Control.Type.FormCellContainer' ? form(d, ctl, /_Edit\.page$/.test(ref) ? b : null) : sections(d, v, ctl, ref, b);
    return `${top(capOf(d, v, pg.Caption, b), left, bar('Right'))}<div class="md-body">${body}</div>`;
  }
  function appScreen(d) {
    const a = appOf(d); const v = verOf(a, d.ver); if (!v) return '<div class="md-err">The app has no deployed version.</div>';
    const app = jsonOf(v, 'Application.app') || {};
    const fr = d.stack[d.stack.length - 1]; const ref = fr ? fr.page : app.MainPage;
    let h = pageHtml(d, a, v, ref, fr);
    if (d.menu) h += `<div class="md-pop" id="mdMenu"><div class="md-pm">${d.menu.map(m => `<a class="md-mi" data-cb="${cb(() => { d.menu = null; save(); action(m.OnPress); })}">${I(String(m.Icon || '').replace('sap-icon://', '') || 'menu2')} ${esc(m.Title)}</a>`).join('')}<a class="md-mi md-mc" data-cb="${cb(() => { d.menu = null; save(); render(); })}">Cancel</a></div></div>`;
    if (d.prompt) h += `<div class="md-pop"><div class="md-alert"><h4>${esc(d.prompt.title)}</h4><p>${esc(d.prompt.msg)}</p><div class="md-btns"><a id="mdLater" data-cb="${cb(() => applyUpdate(false))}">${esc(d.prompt.no)}</a><a id="mdNow" data-cb="${cb(() => applyUpdate(true))}">${esc(d.prompt.ok)}</a></div></div></div>`;
    return h;
  }

  function page() {
    const d = D(); const a = appOf(d);
    // a newer deployed version is offered when the app opens (unless "Later" was picked for it)
    if (a && d.onb === 'done' && !d.prompt) { const last = a.versions[a.versions.length - 1]; if (last && last.n > d.ver && d.later !== last.n) askUpdate(); }
    const scr = a && d.onb === 'done' ? appScreen(d) : onboard(d);
    const st = a && d.onb === 'done' ? `<div class="md-info"><b>${esc(a.name)}</b> · ${esc(a.appId)}<br>Version ${d.ver} of ${a.versions.length} deployed · ${offlineOf(verOf(a, d.ver)) ? `offline store, ${d.queue.length} change${d.queue.length === 1 ? '' : 's'} not synced` : 'online'}</div>` : '';
    const html = `<div class="mdc"><div class="mdc-side"><h2>${I('iphone')} MDK client</h2><p class="small">A pretend phone with the SAP Mobile Services Client. It runs the metadata your MDK project deployed to SAP Mobile Services.</p>
      <div class="mdc-os"><span>Device</span>${[['android', 'Android'], ['ios', 'iOS']].map(([k, l]) => `<a class="${d.os === k ? 'on' : ''}" id="mdOs-${k}" data-cb="${cb(() => { d.os = k; save(); render(); })}">${l}</a>`).join('')}</div>${st}
      <p class="small"><a href="#/bas">Back to Business Application Studio</a></p></div>
      <div class="md-phone ${d.os}"><div class="md-notch"></div><div class="md-scr">${scr}${banner ? `<div class="md-banner">${esc(banner)}</div>` : ''}</div></div></div>`;
    return { full: true, cls: 'mdc-page', title: 'MDK client', html };
  }
  document.addEventListener('input', e => { if (e.target && e.target.id === 'mdSearch') { const d = D(); d.q = d.q || {}; d.q[e.target.dataset.page] = e.target.value; const pos = e.target.selectionStart; render(); const el = document.getElementById('mdSearch'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } } });
  Products['mdk-client'] = { title: 'MDK client', homeHash: '#/mdk-client', page };
  if (typeof SWITCH !== 'undefined') SWITCH.splice(SWITCH.length - 2, 0, { t: 'MDK client (phone)', s: 'Run your deployed MDK app', i: 'iphone', h: '#/mdk-client' });
  MDK.client = { D, runRule, bind };
})();
