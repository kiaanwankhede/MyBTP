/* SAP Document AI workspace: Channels (inbound email channels and outbound HTTP channels), SAP BTP destinations with the prefix DOC_AI_,
   activation with 2FA authentication, execution history, protection, edit, delete; outbound notifications and channel-based extensions.
   Sources: SAP Help pages Channels, Configuring Inbound Channels: Technical Information, Create Inbound Channel, Inbound Channels: Forbidden Email Folders,
   Processing Behavior for Inbound Email Parts, Create Outbound Channel, Using Existing SAP BTP Destinations to Create Channels, Edit Channels, Delete Channels,
   Add or Remove Protection for Channels, Notifications and Extensions, Notification Payload Example. */
(function () {
  const H = DAW.H; const I = DAW.I; const ib = DAW.ib; const U = DAW.ui; const fmtD = iso => DAW.fmtD(iso);
  const FORBIDDEN = ['Archive', 'Deleted Items', 'Draft', 'Important', 'Inbox', 'Junk Email', 'Outbox', 'Personal', 'Promotions', 'Sent', 'Sent Items', 'Social', 'Spam', 'Trash'];
  const NAME_RE = /^[A-Za-z][A-Za-z0-9_\-]{2,63}$/;
  const OUT_AUTH = ['NoAuthentication', 'BasicAuthentication', 'ClientCertificateAuthentication', 'OAuth2ClientCredentials', 'OAuth2TechnicalUserPropagation'];
  const sa = () => { const c = DAI.access(); return c.sa; };
  const dests = () => { const s = sa(); return s ? (s.dests = s.dests || []) : []; };
  DAW.FORBIDDEN_FOLDERS = FORBIDDEN;

  /* ---------- part 2 data: channels, workflows, executions, reference data, transports (seeded once, also for workspaces created before) ---------- */
  const seeds = [];
  DAW.seed2 = fn => seeds.push(fn);
  const orig = DAW.ws; let busy = false;
  DAW.ws = () => {
    if (busy) return orig();
    busy = true; let w;
    try { w = orig(); if (!w.p2) { w.p2 = 1; ['channels', 'workflows', 'execs', 'refdata', 'transports'].forEach(k => { w[k] = w[k] || []; }); if (!w.blank) seeds.forEach(f => f(w)); } } finally { busy = false; }
    return w;
  };
  DAW.seed2(w => {
    const inv = w.schemas.find(s => s.name === 'invoice_schema');
    const out = { id: uid('ch'), name: 'erp_notifications', label: 'ERP notifications', dir: 'Outbound', type: 'HTTP', proxy: 'Internet', loc: '', mode: 'Asynchronous', url: 'https://erp.example.com/api/docai/events', desc: 'Tells the ERP system when invoices are confirmed', dest: 'DOC_AI_ERP_EVENTS', auth: 'OAuth2ClientCredentials', status: 'Active', protected: false, by: DAW.me(), created: now(), changed: now(), hist: [] };
    const inb = { id: uid('ch'), name: 'ap_invoices_mailbox', label: 'AP invoices mailbox', dir: 'Inbound', type: 'MAIL', server: 'Microsoft', email: 'ap-invoices@example.com', interval: 15, folder: 'DocAI-Invoices', parts: 'Separate Files', include: ['Body', 'Attachments'], desc: 'Invoices that suppliers send by email', dest: 'DOC_AI_AP_MAILBOX', auth: 'OAuth2ClientCredentials', tfa: false, target: 'Schema Version', targets: inv ? [inv.id + '|1'] : [], params: {}, inputs: {}, status: 'Inactive', protected: false, by: DAW.me(), created: now(), changed: now(), hist: [] };
    w.channels.push(inb, out);
    const s = sa(); if (s) { const L = dests(); [['DOC_AI_ERP_EVENTS', out.url, 'OAuth2ClientCredentials', 'Internet'], ['DOC_AI_AP_MAILBOX', 'https://graph.microsoft.com', 'OAuth2ClientCredentials', 'Internet']].forEach(([n, url, auth, proxy]) => { if (!L.some(d => d.name === n)) L.push({ name: n, type: 'HTTP', url, proxy, auth, f: { clientId: 'docai-' + n.toLowerCase().slice(7, 14), tokenServiceURL: 'https://login.example.com/oauth2/token' }, desc: 'Created by SAP Document AI', props: [{ k: 'sap.document-ai.channel', v: 'true' }] }); }); }
    if (inv) { const v1 = DAW.ver(inv, 1); if (v1 && !v1.out.notifs.length) v1.out.notifs.push({ ch: out.id, st: ['Confirmed', 'Rejected'] }); }
  });

  /* ---------- list ---------- */
  function list() {
    const w = DAW.ws(); const q = (U.chQ || '').toLowerCase(); const dir = U.chDir || 'all'; const sel = U.sel.ch || (U.sel.ch = {});
    const rows = w.channels.filter(c => (dir === 'all' || c.dir === dir) && (!q || [c.name, c.label, c.desc, c.dest, c.email, c.url].some(x => (x || '').toLowerCase().includes(q))))
      .sort((a, b) => { const so = U.chSort || { by: 'name', desc: false }; return String(a[so.by] || '').localeCompare(String(b[so.by] || '')) * (so.desc ? -1 : 1); });
    const picked = rows.filter(c => sel[c.id]);
    const can = DAW.can('channels');
    return { title: 'Channels', html: `<div class="daw-list"><section class="daw-card"><div class="daw-ctb"><h3>Channels (${rows.length})</h3>
      <ui5-segmented-button id="dawChDir">${[['all', 'All'], ['Inbound', 'Inbound'], ['Outbound', 'Outbound']].map(([k, l]) => `<ui5-segmented-button-item data-k="${k}" ${dir === k ? 'selected' : ''}>${l}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>
      <ui5-input id="dawChQ" placeholder="Search" value="${esc(U.chQ || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      ${can ? `<ui5-button design="Transparent" id="dawChCreate" data-cb="${cb(() => createChannel())}">Create Channel</ui5-button>` : ''}
      <ui5-button design="Transparent" id="dawChDel" ${can && picked.length ? '' : 'disabled'} data-cb="${cb(() => delChannels(picked))}">Delete</ui5-button><span class="daw-sep"></span>
      ${ib('sort', 'Sort', () => form({ title: 'Sort', size: 'sm', fields: [{ name: 'by', label: 'Sort By', type: 'radio', value: (U.chSort || {}).by || 'name', options: [{ v: 'name', l: 'Channel Name' }, { v: 'dir', l: 'Direction' }, { v: 'status', l: 'Status' }, { v: 'changed', l: 'Changed On' }] }, { name: 'd', label: 'Descending', type: 'switch', value: !!(U.chSort || {}).desc }], submit: 'OK', onSubmit: v => { U.chSort = { by: v.by, desc: v.d }; render(); } }))}
      ${ib('email', 'Share via Email', () => share('Channels', location.href), 'id="dawChShare"')}</div>
      <div class="daw-tw"><table class="daw-tbl"><thead><tr><th class="ck"></th><th>Channel Name</th><th>Label</th><th>Direction</th><th>Type</th><th>Destination</th><th>Status</th><th>Protected</th><th>Changed On</th><th></th></tr></thead><tbody>
      ${rows.map(c => `<tr class="daw-row" data-id="${c.id}"><td class="ck"><ui5-checkbox data-chk="${c.id}" ${sel[c.id] ? 'checked' : ''}></ui5-checkbox></td><td><b class="daw-dn">${esc(c.name)}</b></td><td>${esc(c.label || '')}</td><td>${I(c.dir === 'Inbound' ? 'inbox' : 'outbox', 'daw-si')} ${c.dir}</td><td>${esc(c.type)}</td><td>${esc(c.dest)}</td><td>${stHtml(c)}</td><td>${c.protected ? I('locked') : ''}</td><td>${esc(fmtD(c.changed))}</td><td class="chev">${I('slim-arrow-right')}</td></tr>`).join('') || `<tr><td colspan="10" class="daw-nodata">${illus('NoEntries', 'No channels yet', can ? 'Create an inbound channel to fetch emails, or an outbound channel for notifications and extensions.' : '')}</td></tr>`}
      </tbody></table></div></section></div>`,
      after: () => {
        $$('.daw-row').forEach(r => r.addEventListener('click', e => { if (e.target.closest('ui5-checkbox')) return; go(H('channels', r.dataset.id)); }));
        $$('ui5-checkbox[data-chk]').forEach(c => c.addEventListener('change', () => { sel[c.dataset.chk] = c.checked; render(); }));
        document.getElementById('dawChDir').addEventListener('selection-change', e => { U.chDir = e.detail.selectedItems[0].dataset.k; render(); });
        const qi = document.getElementById('dawChQ'); qi.addEventListener('change', () => { U.chQ = qi.value; render(); });
      } };
  }
  const stHtml = c => c.status === 'Active' ? '<span class="daw-st ok">Active</span>' : c.status === 'Error' ? '<span class="daw-st err">Error</span>' : '<span class="daw-st">Inactive</span>';
  function share(what, url) {
    form({ title: 'Share via Email', size: 'sm', html: `<p style="margin-top:0">Send a link to the ${esc(what)} screen. Your email app opens with the link filled in.</p><ui5-input readonly value="${esc(url)}" style="width:100%"></ui5-input>`, fields: [], submit: 'Open Email App',
      onSubmit: () => { const a = document.createElement('a'); a.href = 'mailto:?subject=' + encodeURIComponent('SAP Document AI: ' + what) + '&body=' + encodeURIComponent(url); a.click(); } });
  }
  DAW.share = share;

  /* ---------- create ---------- */
  function targetOpts() {
    const o = []; DAW.ws().schemas.forEach(s => DAW.activeVers(s).forEach(v => o.push({ v: s.id + '|' + v.v, l: `${s.name} (version ${v.v})`, d: DAW.dtName(s.doc) }))); return o;
  }
  const wfOpts = () => DAW.ws().workflows.filter(x => x.type === 'Basic').map(x => ({ v: x.id, l: x.name, d: x.desc || '' }));
  const inputFieldsOf = keys => keys.map(k => { const [sid, vv] = k.split('|'); const s = DAW.schema(sid); const v = s && DAW.ver(s, vv); return v ? DAW.fields(v.entities).filter(f => f.proc === 'Input').map(f => ({ k, s, f })) : []; }).flat();
  function createChannel() {
    const ds = dests().filter(d => d.type === 'HTTP');
    const gen = (v, label) => [
      { name: 'name', label: 'Channel Name', req: true, validate: x => !NAME_RE.test(x) ? 'Start with a letter; use 3 to 64 letters, numbers, _ and -' : DAW.ws().channels.some(c => c.name === x) ? 'A channel with this name already exists' : '' },
      { name: 'label', label: 'Label' },
      { name: 'dir', label: 'Direction', type: 'radio', value: 'Inbound', options: ['Inbound', 'Outbound'] },
      { name: 'useDest', label: 'Use SAP BTP Destination', type: 'switch', hint: 'Reuse an existing destination. You don\'t have to enter passwords or secrets. A destination created by SAP Document AI starts with DOC_AI_.' },
      { name: 'exDest', label: 'Destination Name', type: 'select', req: true, show: x => x.useDest, options: ds.map(d => ({ v: d.name, l: d.name })), hint: ds.length ? '' : 'The subaccount has no HTTP destination yet.' },
      { name: 'type', label: 'Channel Type', type: 'select', placeholder: false, value: 'MAIL', show: x => x.dir === 'Inbound', options: ['MAIL'] },
      { name: 'server', label: 'Mail Server', type: 'radio', value: 'Microsoft', show: x => x.dir === 'Inbound', options: [{ v: 'Microsoft', l: 'Microsoft (Outlook, Microsoft 365, Exchange)' }, { v: 'Google', l: 'Google (Gmail)' }] },
      { name: 'email', label: 'Email ID', req: true, show: x => x.dir === 'Inbound', placeholder: 'invoices@example.com', validate: x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x) ? '' : 'Enter a valid email address' },
      { name: 'interval', label: 'Fetch Interval (Minutes)', type: 'number', req: true, value: '5', show: x => x.dir === 'Inbound', validate: x => +x >= 5 && +x <= 1440 ? '' : 'Enter a value between 5 and 1440' },
      { name: 'folder', label: 'Email Folder', req: true, show: x => x.dir === 'Inbound', hint: 'A folder at the root level. Subfolders are not read.', validate: x => FORBIDDEN.some(f => f.toLowerCase() === x.trim().toLowerCase()) ? `For security reasons you can't use the folder ${x.trim()}` : '' },
      { name: 'proxy', label: 'Proxy', type: 'radio', value: 'Internet', show: x => x.dir === 'Outbound' && !x.useDest, options: ['Internet', 'OnPremise'] },
      { name: 'loc', label: 'Location ID', show: x => x.dir === 'Outbound' && !x.useDest && x.proxy === 'OnPremise', hint: 'Optional. The location ID of the Cloud Connector.' },
      { name: 'otype', label: 'Channel Type', type: 'select', placeholder: false, value: 'HTTP', show: x => x.dir === 'Outbound', options: ['HTTP'] },
      { name: 'mode', label: 'Response Mode', type: 'radio', value: 'Asynchronous', show: x => x.dir === 'Outbound', options: [{ v: 'Asynchronous', l: 'Asynchronous (default): the target system acknowledges, then updates the document status with a separate API call' }, { v: 'Synchronous', l: 'Synchronous: the target system returns the acknowledgment and the status update in one response (documentTargetStatus)' }] },
      { name: 'url', label: 'URL', type: 'url', req: true, show: x => x.dir === 'Outbound' && !x.useDest, validate: x => /^https?:\/\/\S+$/.test(x) ? '' : 'Enter a URL that starts with http:// or https://' },
      { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
      { name: 'parts', label: 'Process Email Parts As', type: 'radio', value: 'One File', show: x => x.dir === 'Inbound', options: [{ v: 'One File', l: 'One File (the email is one .eml file)' }, { v: 'Separate Files', l: 'Separate Files (body and attachments are processed independently)' }] },
      { name: 'include', label: 'Include in Processing', type: 'checks', req: true, value: ['Body', 'Attachments'], show: x => x.dir === 'Inbound' && x.parts === 'Separate Files', options: ['Body', 'Attachments'] },
      { name: 'dest', label: 'Destination Name', req: true, show: x => !x.useDest, hint: 'Freely definable. The destination is created in the subaccount with the prefix DOC_AI_.', validate: x => !/^[A-Za-z0-9_\-]{1,190}$/.test(x) ? 'Use letters, numbers, _ and -' : dests().some(d => d.name === 'DOC_AI_' + x) ? `The destination DOC_AI_${x} already exists. Switch on Use SAP BTP Destination to reuse it.` : '' }];
    void gen;
    const steps = [
      { title: 'General', fields: gen() },
      { title: 'Authentication Details', skip: x => x.useDest, fields: [
        { name: 'iauth', label: 'Authentication Type', type: 'select', placeholder: false, value: 'OAuth2ClientCredentials', show: x => x.dir === 'Inbound', options: ['OAuth2ClientCredentials'] },
        { name: 'oauth', label: 'Authentication Type', type: 'select', placeholder: false, value: 'OAuth2ClientCredentials', show: x => x.dir === 'Outbound', options: OUT_AUTH },
        { name: 'user', label: 'User', req: true, show: x => x.dir === 'Outbound' && x.oauth === 'BasicAuthentication' },
        { name: 'pw', label: 'Password', type: 'password', req: true, show: x => x.dir === 'Outbound' && x.oauth === 'BasicAuthentication' },
        { name: 'keystore', label: 'Keystore Location', req: true, show: x => x.dir === 'Outbound' && x.oauth === 'ClientCertificateAuthentication', hint: 'A certificate uploaded under Connectivity › Destination Certificates, for example docai-client.p12.' },
        { name: 'cid', label: 'Client ID', req: true, show: x => x.dir === 'Inbound' || /^OAuth2/.test(x.oauth) },
        { name: 'secret', label: 'Client Secret', type: 'password', req: true, show: x => x.dir === 'Inbound' || x.oauth === 'OAuth2ClientCredentials' },
        { name: 'tenant', label: 'OAuth Tenant ID', req: true, show: x => x.dir === 'Inbound' && x.server === 'Microsoft', hint: 'Directory (tenant) ID of the app registration in Azure Portal.' },
        { name: 'gmail', label: 'Email ID (Google Cloud Console project)', req: true, show: x => x.dir === 'Inbound' && x.server === 'Google' },
        { name: 'tokenUrl', label: 'Token Service URL', type: 'url', req: true, show: x => x.dir === 'Outbound' && /^OAuth2/.test(x.oauth) },
        { name: 'tokenType', label: 'Token Service URL Type', type: 'select', placeholder: false, value: 'Dedicated', show: x => x.dir === 'Outbound' && x.oauth === 'OAuth2TechnicalUserPropagation', options: ['Dedicated', 'Common'] },
        { name: 'tfa', label: '2FA', type: 'switch', show: x => x.dir === 'Inbound', readonlyIf: x => x.server === 'Google', hint: 'Microsoft: switch on if the mailbox uses two-factor authentication. The channel deactivates when the refresh token expires after 90 days; then choose Activate and authenticate again. Google: always on.' }] },
      { title: 'Target Details', skip: x => x.dir !== 'Inbound', fields: [
        { name: 'target', label: 'Target Type', type: 'radio', value: 'Schema Version', options: ['Schema Version', 'Workflow'] },
        { name: 'tv', label: 'Schema Versions (up to 5)', type: 'checks', req: true, show: x => x.target === 'Schema Version', options: targetOpts(), validate: x => x.length > 5 ? 'Select no more than 5 schema versions' : '' },
        { name: 'tw', label: 'Workflows (up to 5)', type: 'checks', req: true, show: x => x.target === 'Workflow', options: wfOpts(), validate: x => x.length > 5 ? 'Select no more than 5 workflows' : '' },
        { name: 'pinfo', type: 'html', html: x => x.target === 'Workflow' ? `<div class="hint">With Separate Files and an Email Split node, attachments aren't processed: the Email Split node needs the .eml file that only One File gives. Use an Extraction node, or One File with an Email Split node.</div>` : `<div class="hint">With One File, only the email body is processed for a schema version target.</div>` }] },
      { title: 'Parameters', skip: x => x.dir !== 'Inbound' || x.target !== 'Workflow', html: x => { const wfs = (x.tw || []).map(id => DAW.ws().workflows.find(w => w.id === id)).filter(Boolean); return wfs.map(wf => `<h4 class="daw-h4">${esc(wf.name)}</h4>${(wf.params || []).length ? wf.params.map(p => `<div class="field"><ui5-label ${p.mand ? 'required' : ''} show-colon>${esc(p.name)} (${esc(p.type)})</ui5-label><ui5-input data-wfp="${wf.id}|${esc(p.name)}" value="${esc(((x.params || {})[wf.id] || {})[p.name] ?? p.def ?? '')}"></ui5-input></div>`).join('') : '<div class="muted small">This workflow has no parameters.</div>'}`).join('') || '<div class="muted">No workflow selected.</div>'; },
        read: (d, x) => { x.params = x.params || {}; $$('[data-wfp]', d).forEach(el => { const [id, n] = el.dataset.wfp.split('|'); (x.params[id] = x.params[id] || {})[n] = el.value; }); } },
      { title: 'Input Parameter', skip: x => x.dir !== 'Inbound' || x.target !== 'Schema Version', html: x => { const l = inputFieldsOf(x.tv || []); return l.length ? l.map(({ k, s, f }) => `<div class="field"><ui5-label ${f.mand ? 'required' : ''} show-colon>${esc(s.name)} › ${esc(f.label || f.name)}</ui5-label><ui5-input data-inp="${k}|${f.id}" value="${esc(((x.inputs || {})[k] || {})[f.id] || '')}"></ui5-input></div>`).join('') : '<div class="muted small">None of the selected schema versions has a field with the processor type Input.</div>'; },
        read: (d, x) => { x.inputs = x.inputs || {}; $$('[data-inp]', d).forEach(el => { const [sid, vv, fid] = el.dataset.inp.split('|'); const k = sid + '|' + vv; (x.inputs[k] = x.inputs[k] || {})[fid] = el.value; }); } },
      { title: 'Review', review: true }];
    form({ title: 'Create Channel', size: 'wide', steps, submit: 'Create',
      onChange: (v, n) => { if (n === 'server' && v.server === 'Google') v.tfa = true; },
      onSubmit: v => {
        const dest = v.useDest ? v.exDest : 'DOC_AI_' + v.dest;
        const c = { id: uid('ch'), name: v.name, label: v.label, dir: v.dir, desc: v.desc, dest, status: 'Inactive', protected: false, by: DAW.me(), created: now(), changed: now(), hist: [] };
        if (v.dir === 'Inbound') Object.assign(c, { type: 'MAIL', server: v.server, email: v.email, interval: +v.interval, folder: v.folder.trim(), parts: v.parts, include: v.parts === 'Separate Files' ? v.include : ['Body', 'Attachments'], auth: 'OAuth2ClientCredentials', tfa: v.server === 'Google' ? true : !!v.tfa, target: v.target, targets: v.target === 'Workflow' ? v.tw : v.tv, params: v.params || {}, inputs: v.inputs || {} });
        else { const ex = v.useDest ? dests().find(d => d.name === v.exDest) : null; Object.assign(c, { type: 'HTTP', proxy: ex ? ex.proxy : v.proxy, loc: v.loc, mode: v.mode, url: ex ? ex.url : v.url, auth: ex ? ex.auth : v.oauth }); }
        if (!v.useDest && sa()) {
          const f = v.dir === 'Inbound' ? { clientId: v.cid, clientSecret: v.secret, tokenServiceURL: v.server === 'Microsoft' ? `https://login.microsoftonline.com/${v.tenant}/oauth2/v2.0/token` : 'https://oauth2.googleapis.com/token' }
            : { User: v.user, Password: v.pw, KeyStoreLocation: v.keystore, clientId: v.cid, clientSecret: v.secret, tokenServiceURL: v.tokenUrl, tokenServiceURLType: v.tokenType };
          Object.keys(f).forEach(k => { if (!f[k]) delete f[k]; });
          dests().push({ name: dest, type: 'HTTP', url: v.dir === 'Inbound' ? (v.server === 'Microsoft' ? 'https://graph.microsoft.com' : 'https://gmail.googleapis.com') : v.url, proxy: v.dir === 'Inbound' ? 'Internet' : v.proxy, auth: v.dir === 'Inbound' ? 'OAuth2ClientCredentials' : v.oauth, f, desc: `Created by SAP Document AI for the channel ${v.name}`, props: [{ k: 'sap.document-ai.channel', v: v.name }].concat(v.loc ? [{ k: 'CloudConnectorLocationId', v: v.loc }] : []) });
        }
        DAW.ws().channels.unshift(c); commit(`Channel ${c.name} created`); go(H('channels', c.id));
      } });
  }

  /* ---------- delete ---------- */
  function delChannels(list) {
    const bad = list.filter(c => c.status === 'Active' || c.protected);
    if (bad.length) { infoDlg('Delete', `You can only delete inactive channels without protection. Deactivate ${bad.map(c => `<b>${esc(c.name)}</b>`).join(', ')} on the channel details screen first${bad.some(c => c.protected) ? ', and remove the protection' : ''}.`); return; }
    const used = DAW.ws().schemas.filter(s => s.versions.some(v => v.out.notifs.concat(v.out.exts).some(n => list.some(c => c.id === n.ch || c.id === n.ref))));
    form({ title: 'Delete', size: 'sm', html: `<p style="margin-top:0">Delete ${list.length === 1 ? `the channel <b>${esc(list[0].name)}</b>` : `${list.length} channels`}?${used.length ? ` The schemas ${used.map(s => esc(s.name)).join(', ')} use ${list.length === 1 ? 'it' : 'them'} for notifications or extensions; these entries are removed.` : ''}</p>`,
      fields: [{ name: 'dd', label: 'Also delete the SAP BTP destinations', type: 'checkbox', hint: 'Deleting a destination affects all other channels that use it.' }], submit: 'Delete', danger: true,
      onSubmit: v => {
        const ids = list.map(c => c.id); const w = DAW.ws();
        w.channels = w.channels.filter(c => !ids.includes(c.id));
        w.schemas.forEach(s => s.versions.forEach(x => { x.out.notifs = x.out.notifs.filter(n => !ids.includes(n.ch)); x.out.exts = x.out.exts.filter(n => !(n.target === 'Channel' && ids.includes(n.ref))); }));
        if (v.dd && sa()) { const names = list.map(c => c.dest); sa().dests = dests().filter(d => !names.includes(d.name)); }
        (U.sel.ch = {}); commit(list.length === 1 ? 'Channel deleted' : 'Channels deleted'); go(H('channels'));
      } });
  }

  /* ---------- details ---------- */
  const kv = (l, v) => `<div><span>${esc(l)}:</span> <b>${v == null || v === '' ? '–' : v}</b></div>`;
  function activate(c) {
    if (c.dir === 'Inbound' && !c.targets.length) { infoDlg('Activate', 'The channel has no target. Create a new channel with a schema version or workflow as target.'); return; }
    const done = () => { c.status = 'Active'; c.changed = now(); c.activated = now(); c.lastFetch = Date.now() - (c.interval || 5) * 60000 + 4000; if (c.tfa) c.tokenExp = new Date(Date.now() + 90 * 864e5).toISOString(); commit('Channel activated'); };
    if (c.dir === 'Inbound' && c.tfa) {
      form({ title: 'Authenticate', size: 'sm', html: `<p style="margin-top:0">The mailbox <b>${esc(c.email)}</b> uses two-factor authentication. Sign in with ${c.server === 'Google' ? 'Google' : 'Microsoft'} and allow SAP Document AI to read mails in the folder <b>${esc(c.folder)}</b>.</p><div class="daw-auth">${I(c.server === 'Google' ? 'email' : 'business-card')} <b>${esc(c.email)}</b><div class="muted small">Permissions: read mail, mark mail as read (offline access)</div></div>${learn('MyBTP does not contact a mail server. Choosing Authenticate stands for the sign-in and consent page of the mail provider; the refresh token is valid for 90 days.', 'guess')}`, fields: [], submit: 'Authenticate', onSubmit: () => { done(); } });
      return;
    }
    done();
  }
  function details(c, ctx) {
    const lock = c.protected; const can = DAW.can('channels'); const st = U.chTab || 'general';
    const canProt = DAW.can('protect');
    const acts = [];
    if (can) {
      acts.push(c.status === 'Active' ? `<ui5-button id="dawChDeact" ${lock ? 'disabled' : ''} data-cb="${cb(() => { c.status = 'Inactive'; c.changed = now(); commit('Channel deactivated'); })}">Deactivate</ui5-button>` : `<ui5-button design="Emphasized" id="dawChAct" ${lock ? 'disabled' : ''} data-cb="${cb(() => activate(c))}">Activate</ui5-button>`);
      acts.push(`<ui5-button design="Transparent" id="dawChEdit" ${lock ? 'disabled' : ''} data-cb="${cb(() => form({ title: 'Edit Channel', size: 'sm', intro: 'You can change the label and the description. Technical details (proxy, authentication, destination) can\'t be changed: create a new channel and delete this one.', fields: [{ name: 'label', label: 'Label', value: c.label }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3, value: c.desc }], submit: 'Save', onSubmit: v => { c.label = v.label; c.desc = v.desc; c.changed = now(); commit('Channel saved'); } }))}">Edit</ui5-button>`);
      acts.push(`<ui5-button design="Transparent" id="dawChDel1" ${lock ? 'disabled' : ''} data-cb="${cb(() => delChannels([c]))}">Delete</ui5-button>`);
    }
    acts.push(ib('email', 'Share via Email', () => share('channel ' + c.name, location.href)));
    const prot = `<ui5-button design="Transparent" icon="${lock ? 'locked' : 'unlocked'}" id="dawChLock" tooltip="${lock ? 'Remove protection' : 'Add protection'}${canProt ? '' : ' (needs the Admin policy)'}" ${canProt ? '' : 'disabled'} data-cb="${cb(() => { c.protected = !c.protected; commit(c.protected ? 'Protection added' : 'Protection removed'); })}"></ui5-button>`;
    const tgt = c.dir === 'Inbound' ? c.targets.map(k => { if (c.target === 'Workflow') { const wf = DAW.ws().workflows.find(w => w.id === k); return wf ? `<a href="${H('workflows', wf.id)}">${esc(wf.name)}</a>` : '(deleted workflow)'; } const [sid, vv] = k.split('|'); const s = DAW.schema(sid); return s ? `<a href="${H('schemas', s.id, 'v', vv)}">${esc(s.name)} (version ${vv})</a>` : '(deleted schema)'; }) : [];
    const dst = dests().find(d => d.name === c.dest);
    const tabs = [['general', 'General Information'], ['auth', 'Authentication Details']].concat(c.dir === 'Inbound' ? [['target', 'Target Details']] : [['usage', 'Used In']]).concat([['history', 'Execution History']]);
    let body = '';
    if (st === 'general') body = `<section class="daw-card daw-form"><div class="daw-kvg">${kv('Channel Name', esc(c.name))}${kv('Label', esc(c.label || ''))}${kv('Direction', c.dir)}${kv('Channel Type', c.type)}${kv('Description', esc(c.desc || ''))}${kv('Destination', dst ? `<a href="#/cockpit/sa/${sa().id}/destinations/${encodeURIComponent(c.dest)}">${esc(c.dest)}</a>` : esc(c.dest) + ' <span class="daw-err">(not found in the subaccount)</span>')}
      ${c.dir === 'Inbound' ? kv('Mail Server', c.server) + kv('Email ID', esc(c.email)) + kv('Fetch Interval', c.interval + ' minutes') + kv('Email Folder', esc(c.folder)) + kv('Process Email Parts As', c.parts) + (c.parts === 'Separate Files' ? kv('Include in Processing', c.include.join(', ')) : '') : kv('Proxy', c.proxy) + (c.loc ? kv('Location ID', esc(c.loc)) : '') + kv('Response Mode', c.mode) + kv('URL', esc(c.url))}
      ${kv('Created By', esc(c.by))}${kv('Created On', fmtD(c.created))}${kv('Changed On', fmtD(c.changed))}</div></section>`;
    if (st === 'auth') body = `<section class="daw-card daw-form"><div class="daw-kvg">${kv('Authentication Type', c.auth)}${dst && dst.f && dst.f.clientId ? kv('Client ID', esc(dst.f.clientId)) : ''}${dst && dst.f && dst.f.clientSecret ? kv('Client Secret', '••••••••') : ''}${dst && dst.f && dst.f.User ? kv('User', esc(dst.f.User)) : ''}${dst && dst.f && dst.f.tokenServiceURL ? kv('Token Service URL', esc(dst.f.tokenServiceURL)) : ''}${c.dir === 'Inbound' ? kv('2FA', c.tfa ? 'On' : 'Off') + (c.tokenExp ? kv('Refresh Token Valid Until', fmtD(c.tokenExp)) : '') : ''}</div><div class="hint" style="margin-top:.75rem">Secrets are kept in the SAP BTP destination and are never shown.</div></section>`;
    if (st === 'target') body = `<section class="daw-card daw-form"><div class="daw-kvg">${kv('Target Type', c.target)}${kv(c.target === 'Workflow' ? 'Workflows' : 'Schema Versions', tgt.join('<br>'))}</div>
      ${c.target === 'Workflow' && Object.keys(c.params || {}).length ? `<h4>Parameters</h4><div class="daw-kvg">${Object.entries(c.params).map(([id, ps]) => Object.entries(ps).map(([n, val]) => kv(((DAW.ws().workflows.find(w => w.id === id) || {}).name || id) + ' › ' + n, esc(val)))).flat().join('')}</div>` : ''}
      ${c.target !== 'Workflow' && Object.keys(c.inputs || {}).length ? `<h4>Input Parameter</h4><div class="daw-kvg">${Object.entries(c.inputs).map(([k, o]) => Object.entries(o).map(([fid, val]) => { const s = DAW.schema(k.split('|')[0]); const f = s && DAW.find(DAW.ver(s, k.split('|')[1]).entities, fid); return kv((f ? f.label || f.name : fid), esc(val)); })).flat().join('')}</div>` : ''}</section>`;
    if (st === 'usage') { const uses = []; DAW.ws().schemas.forEach(s => s.versions.forEach(v => { v.out.notifs.filter(n => n.ch === c.id).forEach(n => uses.push([`<a href="${H('schemas', s.id, 'v', v.v, 'outbound')}">${esc(s.name)} (version ${v.v})</a>`, 'Notification', n.st.join(', ')])); v.out.exts.filter(x => x.target === 'Channel' && x.ref === c.id).forEach(x => uses.push([`<a href="${H('schemas', s.id, 'v', v.v, 'outbound')}">${esc(s.name)} (version ${v.v})</a>`, 'Extension', x.type])); })); body = `<section class="daw-card"><table class="daw-tbl"><thead><tr><th>Schema Version</th><th>Used For</th><th>Statuses or Extension Type</th></tr></thead><tbody>${uses.map(u => `<tr><td>${u[0]}</td><td>${u[1]}</td><td>${esc(u[2])}</td></tr>`).join('') || '<tr><td colspan="3" class="daw-nodata">Not used in any schema version. Add it under Schemas › version › Outbound Channels.</td></tr>'}</tbody></table></section>`; }
    if (st === 'history') {
      const q = (U.chHq || '').toLowerCase(); const h = (c.hist || []).filter(x => !q || JSON.stringify(x).toLowerCase().includes(q));
      body = `<section class="daw-card"><div class="daw-ctb"><h3>Execution History (${h.length})</h3><span class="grow"></span><ui5-input id="dawChHq" placeholder="Search" value="${esc(U.chHq || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>
        <div class="daw-tw"><table class="daw-tbl"><thead><tr>${c.dir === 'Inbound' ? '<th>Started On</th><th>Status</th><th>Emails Fetched</th><th>Documents Created</th><th>Message</th>' : '<th>Sent On</th><th>Event</th><th>Document</th><th>Status</th><th>Response</th>'}</tr></thead><tbody>
        ${h.map(x => c.dir === 'Inbound' ? `<tr><td>${fmtD(x.at)}</td><td>${x.ok ? '<span class="daw-st ok">Success</span>' : '<span class="daw-st err">Error</span>'}</td><td>${x.mails}</td><td>${(x.docs || []).map(id => { const d = DAW.doc(id); return d ? `<a href="${H('documents', d.id)}">${esc(d.name)}</a>` : ''; }).join('<br>') || (x.execs || []).map(id => `<a href="${H('workflows', 'executions', id)}">Execution ${esc(id.slice(-6))}</a>`).join('<br>') || '0'}</td><td>${esc(x.msg || '')}</td></tr>`
          : `<tr><td>${fmtD(x.at)}</td><td>${esc(x.ev)}</td><td>${DAW.doc(x.doc) ? `<a href="${H('documents', x.doc)}">${esc(DAW.doc(x.doc).name)}</a>` : esc(x.docName || '')}</td><td>${x.code >= 200 && x.code < 300 ? '<span class="daw-st ok">Delivered</span>' : '<span class="daw-st err">Failed</span>'}</td><td>${x.code || ''} ${esc(x.msg || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="daw-nodata">No executions yet</td></tr>'}</tbody></table></div></section>`;
    }
    const mine = APMAIL.of(c); const wait = APMAIL.unread();
    const sim = mine ? learn(`${c.status === 'Active' ? `An active inbound channel fetches up to 100 unread mails from <b>${esc(c.folder)}</b> every ${c.interval} minutes and marks them as read.` : 'The first fetch starts a few seconds after the activation.'} Unread now: <b id="dawChUnread">${wait}</b>. ${c.status === 'Active' && wait ? `Here you need not wait: <a id="dawChFetch" data-cb="${cb(() => { fetchRun(c, APMAIL.take()); commit('Mails fetched'); })}">fetch them now</a> or ` : ''}<a id="dawChBox" data-cb="${cb(() => APMAIL.open())}">${c.status === 'Active' && wait ? 'open' : 'Open'} the mailbox</a>.`, 'guess')
      : c.dir === 'Inbound' && c.status === 'Active' ? learn(`An active inbound channel fetches up to 100 unread mails from <b>${esc(c.folder)}</b> every ${c.interval} minutes. For learning you can send a made-up email to the folder now: <a id="dawChSim" data-cb="${cb(() => simulateMail(c))}">send a test email with an invoice attached</a>.`, 'guess') : '';
    return { title: c.name, html: `<div class="daw-obj"><div class="daw-oh"><div class="daw-ohr"><div class="daw-oht"><div class="daw-crumb"><a href="${H('channels')}">Channels</a> /</div><h1>${esc(c.name)} ${prot}</h1></div><div class="daw-oha">${acts.join('')}</div></div>
      <div class="daw-ohb"><div class="daw-ohk">${kv('Direction', c.dir)}${kv('Channel Type', c.type)}</div><div class="daw-ohk">${kv('Destination', esc(c.dest))}${kv(c.dir === 'Inbound' ? 'Email ID' : 'URL', esc(c.dir === 'Inbound' ? c.email : c.url))}</div><div class="daw-ohs"><div class="lbl">Status</div><div class="big">${stHtml(c)}</div></div>${lock ? `<div class="daw-ohs"><div class="lbl">Protection</div><div class="big">${I('locked')} Protected</div></div>` : ''}</div></div>
      <ui5-tabcontainer id="dawChTabs" class="daw-tabs" collapsed fixed>${tabs.map(([k, l]) => `<ui5-tab text="${l}" data-k="${k}" ${st === k ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tabcontainer>${sim}${body}</div>`,
      after: () => {
        document.getElementById('dawChTabs').addEventListener('tab-select', e => { U.chTab = e.detail.tab.dataset.k; render(); });
        const hq = document.getElementById('dawChHq'); if (hq) hq.addEventListener('change', () => { U.chHq = hq.value; render(); });
      } };
  }

  /* ---------- inbound: fetching mails ---------- */
  const SENDERS = [['Bluefin Design Co.', 'billing@bluefin-design.example'], ['Northwind Traders', 'ar@northwind.example'], ['Contoso Supplies', 'invoices@contoso.example'], ['Fabrikam Ltd.', 'accounts@fabrikam.example']];
  function simulateMail(c, quiet) {
    const r = DAI.rng(c.id + (c.hist || []).length); const [who, from] = SENDERS[Math.floor(r() * SENDERS.length)]; const no = 1000 + Math.floor(r() * 9000);
    const mail = { from, subject: `Invoice ${no} from ${who}`, body: `Dear customer,\nplease find attached our invoice ${no}.\nKind regards,\n${who}`, atts: [`invoice-${no}.pdf`] };
    fetchRun(c, [mail]); if (!quiet) { commit('Test email received'); }
  }
  DAW.simulateMail = simulateMail;
  function fetchRun(c, mails) {
    const run = { at: now(), ok: true, mails: mails.length, docs: [], execs: [], msg: '' };
    const parts = m => c.parts === 'One File' ? [{ name: m.subject.replace(/[^A-Za-z0-9]+/g, '_') + '.eml', kind: 'email', mail: m }] : [].concat(c.include.includes('Body') ? [{ name: m.subject.replace(/[^A-Za-z0-9]+/g, '_') + '_body.txt', kind: 'body', mail: m }] : []).concat(c.include.includes('Attachments') ? m.atts.map(a => ({ name: a, kind: 'att', mail: m })) : []);
    mails.forEach(m => {
      if (c.target === 'Workflow') {
        c.targets.forEach(id => { const wf = DAW.ws().workflows.find(w => w.id === id); if (!wf || !DAW.runWorkflow) return; const files = c.parts === 'One File' ? parts(m) : parts(m); files.forEach(f => { const ex = DAW.runWorkflow(wf, { file: f.name, mail: f.mail, kind: f.kind, params: (c.params || {})[id] || {}, channel: c.id }); if (ex) run.execs.push(ex.id); }); });
      } else {
        c.targets.forEach(k => { const [sid, vv] = k.split('|'); const s = DAW.schema(sid); if (!s) return;
          const files = c.parts === 'One File' ? parts(m).map(f => Object.assign(f, { kind: 'body' })) : parts(m);
          files.forEach(f => { const type = f.kind === 'att' ? s.doc : s.doc; const d = DAW.newDoc({ name: f.name, type, schema: s.id, ver: +vv, size: 40000, input: ((c.inputs || {})[k]) || {}, kind: type, channel: c.id, by: c.name + ' (channel)', page: f.kind === 'body' ? DAI.mailPage(m, c.email) : null, wait: run.docs.length * 700 }); run.docs.push(d.id); }); });
      }
    });
    if (!c.targets.length) { run.ok = false; run.msg = 'No target'; }
    run.msg = run.msg || (c.target === 'Workflow' ? `${run.execs.length} workflow execution(s) started` : `${run.docs.length} document(s) uploaded`);
    c.hist = c.hist || []; c.hist.unshift(run); c.lastFetch = Date.now(); if (c.hist.length > 200) c.hist.length = 200;
  }
  // an active inbound channel fetches at its interval; the first fetch comes a few seconds after activation: the unread mails of the practice mailbox
  // (js/dai-invoices.js), or one test email for any other address
  const prevTick = DAW.tickMore;
  DAW.tickMore = () => {
    let ch = prevTick ? prevTick() : false; const w = DAW.ws();
    w.channels.forEach(c => {
      if (c.dir !== 'Inbound' || c.status !== 'Active') return;
      if (c.tokenExp && Date.parse(c.tokenExp) < Date.now()) { c.status = 'Inactive'; c.hist.unshift({ at: now(), ok: false, mails: 0, msg: 'The refresh token expired. Choose Activate and authenticate again.' }); ch = true; return; }
      if (Date.now() - (c.lastFetch || 0) >= c.interval * 60000) { if (APMAIL.of(c)) fetchRun(c, APMAIL.take()); else if (!c.firstDone) { c.firstDone = true; simulateMail(c, true); } else fetchRun(c, []); ch = true; }
    });
    return ch;
  };

  /* ---------- outbound: the request itself ---------- */
  // Address and logon of an outbound channel stand in its SAP BTP destination. If an app in Cloud Foundry or a practice system of this site has that
  // address, the request really goes there. Every other address stands for a made-up target system that accepts everything
  const hostOf = u => { try { return new URL(u).host; } catch (e) { return ''; } };
  const destOf = c => dests().find(d => d.name === c.dest);
  DAW.channelLive = c => { const h = hostOf((destOf(c) || c).url); return /\.cfapps\./.test(h) || !!(AIC.extHost && AIC.extHost(h)); };
  // One request through the channel: { code, json, text }, or { code: 0, err } when it was not sent. A target system has to protect itself against
  // cross-site request forgery, so a POST needs a token first: from HEAD <channel>/csrf-token, or from the target itself when it knows such tokens
  DAW.channelCall = async (c, method, suffix, body) => {
    const d = destOf(c); if (!d) return { code: 0, err: `The destination ${c.dest} of the channel ${c.name} does not exist in the subaccount.` };
    const ask = async (m, path, b, h) => {
      const host = hostOf(d.url); if (/\.cfapps\./.test(host) && !DST.app(d) && !(AIC.extHost && AIC.extHost(host))) return { status: 404, headers: {}, body: `404 Not Found: Requested route ('${host}') does not exist.` };
      return DST.send(sa(), d, '', m, path, b, h);
    };
    const head = (r, n) => { const k = Object.keys(r.headers || {}).find(x => x.toLowerCase() === n); return k ? String(r.headers[k]) : ''; }; const h = {};
    if (method !== 'GET') {
      const fetch = { 'x-csrf-token': 'Fetch' }; const first = await ask('HEAD', '/csrf-token', undefined, fetch); if (!first.status) return { code: 0, err: first.error };
      let t = first; if (first.status !== 200 || !head(first, 'x-csrf-token')) t = await ask('HEAD', suffix, undefined, fetch);
      if (!head(t, 'x-csrf-token')) return { code: 0, csrf: first.status, err: `The target system gave no CSRF token, so nothing was sent. HEAD ${String(d.url).replace(/\/+$/, '')}/csrf-token answered ${first.status}${first.status === 200 ? ' without the header x-csrf-token' : ''}.` };
      h['x-csrf-token'] = head(t, 'x-csrf-token'); const jar = head(t, 'set-cookie'); if (jar) h.cookie = jar.split(',').map(x => x.split(';')[0].trim()).join('; ');
    }
    const r = await ask(method, suffix, body, h); if (!r.status) return { code: 0, err: r.error };
    let json = r.body; if (typeof json === 'string') { try { json = JSON.parse(json); } catch (e) { json = undefined; } }
    return { code: r.status, json, text: typeof r.body === 'string' ? r.body : JSON.stringify(r.body) };
  };
  // the reason in an error answer: { error: { message } } of OData, or plain text
  DAW.whyNot = r => { const e = r.json && r.json.error; return String(r.err || (e && (e.message && e.message.value || e.message)) || (typeof e === 'string' ? e : '') || (r.json ? '' : r.text) || '').slice(0, 300); };
  const history = (c, e) => { c.hist = c.hist || []; c.hist.unshift(Object.assign({ at: now() }, e)); if (c.hist.length > 200) c.hist.length = 200; };
  DAW.channelHistory = history;

  /* ---------- outbound: notifications and extensions ---------- */
  // the payload has the keys of SAP's example. The extraction results are a text in the notation {name=value, ...}, not JSON
  function notice(d, from) {
    const s = DAW.schema(d.schema); const v = DAW.ver(s, d.ver); const types = {}; DAW.walk(v ? v.entities : [], e => { types[e.id] = e; });
    const one = ({ fid, x, li }) => { const f = types[fid] || {}; const n = f.type === 'number'; const t = f.type === 'date'; return `{name=${f.name}, type=Field, dataType=${n ? 'Number' : t ? 'Date' : 'String'}, occurrence=${(li || 0) + 1}, confidence=${(+x.c).toFixed(4)}, stringValue=${n || t ? null : x.v}, numberValue=${n ? x.v : null}, dateValue=${t && x.v ? '[' + String(x.v).split('-').map(Number).join(', ') + ']' : null}}`; };
    return Object.assign({ NotificationTargetStatus: d.status, AdditionalInfo: JSON.stringify({ sourceStatus: from, schemaVersion: d.ver, schemaName: s ? s.name : '', schemaId: d.schema, schemaVersionId: `${d.schema}_v${d.ver}` }) },
      v && v.out.results ? { DocumentResult: `{ID=${d.id}, schemaName=${s.name}, schema_ID=${s.id}, versions=[{entities=[${DAW.allCells(d.res || { vals: {}, tabs: {} }).map(one).join(', ')}]}]}` } : {}, { NotificationObjectType: 'DOCUMENT', NotificationType: 'I', NotificationObjectId: d.id });
  }
  // back(answer) is called when the target system has answered
  const send = (ch, ev, d, from, back) => {
    const c = DAW.ws().channels.find(x => x.id === ch); if (!c) return;
    const note = (code, msg, ok, text, k) => { history(c, { ev, doc: d.id, docName: d.name, code, msg }); d.msgs = d.msgs || []; d.msgs.unshift({ at: now(), type: ok ? 'Information' : 'Warning', msg: text, code: k, by: 'SAP Document AI' }); };
    if (c.status !== 'Active') { note(503, 'Not sent: the channel is inactive', false, `${ev} not sent: the outbound channel ${c.name} is inactive.`, 'OUTBOUND_INACTIVE'); return c; }
    const sent = `${ev} sent to the outbound channel ${c.name}.`;
    if (!DAW.channelLive(c)) { note(c.mode === 'Synchronous' ? 200 : 202, c.mode === 'Synchronous' ? 'OK' : 'Accepted', true, sent, 'OUTBOUND_SENT'); return c; }
    DAW.channelCall(c, 'POST', '', notice(d, from || 'inProgress')).then(r => {
      const ok = r.code >= 200 && r.code < 300; const why = ok ? '' : DAW.whyNot(r); note(r.code, ok ? 'OK' : why, ok, ok ? sent : `${ev} not delivered to the outbound channel ${c.name}: ${r.code || ''} ${why}`.trim(), ok ? 'OUTBOUND_SENT' : 'OUTBOUND_FAILED');
      if (back) back(r, c); DAW.ui.wfDirty = true; save();
    });
    return c;
  };
  // a target system that answers at once (response mode Synchronous) can set the status of the document in the same answer
  DAW.targetStatus = (c, r) => (c.mode === 'Synchronous' && r.json && ['reviewNeeded', 'confirmed', 'failed'].includes(r.json.documentTargetStatus) ? r.json.documentTargetStatus : '');
  const prevNotify = DAW.notify;
  DAW.notify = d => {
    if (prevNotify) prevNotify(d);
    const s = DAW.schema(d.schema); const v = s && DAW.ver(s, d.ver); if (!v || !v.out) return;
    const label = DAW.stText(d.status); const from = d._lastNotified; if (from === d.status) return; d._lastNotified = d.status;
    v.out.notifs.filter(n => n.st.includes(label)).forEach(n => send(n.ch, 'Notification: ' + label, d, from));
  };
  const prevAfter = DAW.afterExtraction;
  DAW.afterExtraction = (d, v) => {
    if (prevAfter) prevAfter(d, v);
    (v.out.exts || []).filter(x => x.type === 'After Prediction' && x.target === 'Channel').forEach(x => send(x.ref, 'Extension: After Prediction', d, 'inProgress', (r, c) => { const x2 = DAW.doc(d.id); const to = DAW.targetStatus(c, r); if (x2 && to) { x2.status = to; x2.changed = now(); if (DAW.notify) DAW.notify(x2); } }));
  };
  DAW.channelSend = send;

  DAW.pages.channels = ctx => {
    const id = ctx.parts[2]; if (!id) return list();
    const c = DAW.ws().channels.find(x => x.id === id); if (!c) return `<div class="daw-pad">${illus('NoEntries', 'Channel not found', 'It may have been deleted.')}</div>`;
    return details(c, ctx);
  };
})();
