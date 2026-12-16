/* Practice SAP S/4HANA S4D: secure connectivity to SAP AI Core for ISLM.
   STRUST (Trust Manager: PSEs, own certificate, certificate list, Import certificate, Add to Certificate List, Export
   certificate, PSE › Import / Save As, Environment › SSL Client Identities), OA2C_CONFIG (OAuth 2.0 Clients web app,
   #/s4/oa2c), SM59 (Configuration of RFC Connections, type G with OAuth Settings and SSL options, Connection Test) and
   ISLM_REUSE_CFGV (Maintain Intelligent Scenario Usage with Check Connection).
   S4.conn(dest, rg) runs the real chain: TLS trust (the root CA must be in the PSE), OAuth 2.0 client credentials with
   client secret (Basic) or client certificate (mTLS: the PSE's own certificate must be the one in the x509 binding),
   then a call of the AI API with the token. Destination service REST API (subaccountCertificates) for the mTLS tutorial.
   From SAP's tutorials abap-islm-setup-oauth and abap-islm-setup-mtls and SAP Help (Trust Manager, OAuth 2.0 client
   configuration, RFC destinations of type G, Destination Service REST API). */
'use strict';
(function () {
  const S4 = window.S4; if (!S4) return;
  const { I, G, emit } = S4;
  const hostOf = u => String(u || '').replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
  const pathOf = u => { const s = String(u || '').replace(/^https?:\/\//i, ''); const i = s.indexOf('/'); return i < 0 ? '' : s.slice(i); };
  S4.hostOf = hostOf;
  const PROFILES = ['ISLM_SAPGENAI_OAUTH_PRF_HCP', 'SAP_GW_OAUTH_CLIENT_PROFILE', 'Z_OAUTH_SAMPLE'];
  const pses = () => S4.X().strust.pses;
  const pse = id => pses().find(p => p.id === id);
  const pseLabel = p => p.id.startsWith('SSLC ') ? `${p.id.slice(5) === 'DFAULT' ? 'DEFAULT' : p.id.slice(5)} ${p.t.replace(/^SSL client /, 'SSL Client ')}` : p.t;
  S4.pseOpts = () => pses().filter(p => p.id.startsWith('SSLC ')).map(p => [p.id, pseLabel(p).replace(/SSL Client (Standard|Anonymous)/, 'SSL Client ($1)')]);
  const trusts = (p, root) => !!(p && (p.certs || []).some(c => c.fp === root.fp));

  /* ---------- STRUST: Trust Manager ---------- */
  S4.T.STRUST = { t: sub => sub === 'idents' ? 'Display View "SSL Client Identities": Overview' : 'Trust Manager', page: sub => sub === 'idents' ? idents() : strust() };
  function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/x-pem-file' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  S4.download = download;
  function strust() {
    const x = S4.X(); const T = x.strust; const edit = G.mode.strust === 'edit';
    const all = pses().concat(T.file ? [{ id: 'FILE', t: `File: ${T.file.name}`, own: T.file.own, certs: T.file.chain || [], file: true }] : []);
    const cur = all.find(p => p.id === G.sel.pse) || null; const cert = G.sel.cert || null;
    const needEdit = () => { if (!edit) { S4.status('E', 'Switch to change mode first (Display <-> Change)'); render(); return true; } return false; };
    const impCert = () => { if (needEdit()) return; S4.popup({ title: 'Import Certificate', fields: [{ name: 'file', label: 'File path', type: 'file', accept: '.pem,.crt,.cer,.der', req: true }, { name: 'fmt', label: 'File format', type: 'radio', value: 'Base64', options: ['Base64', 'Binary'] }], submit: 'Continue',
      onSubmit: v => { const c = S4.parsePem(v.file).find(z => z.kind === 'cert'); if (!c) return 'The file contains no certificate in Base64 (PEM) format'; if (c.foreign) return 'The certificate cannot be read in this practice system: use the practice file'; G.sel.cert = { src: 'imp', subject: c.subject, issuer: c.issuer, fp: c.fp, file: v.file__name }; emit('strust', { op: 'import-cert', subject: c.subject, pse: G.sel.pse }); S4.status('S', 'Certificate imported into the certificate area. Choose Add to Certificate List.'); render(); } }); };
    const addList = () => { if (needEdit()) return; if (!cur || cur.file) { S4.status('E', 'Select a PSE first'); render(); return; } if (!cert || cert.src !== 'imp') { S4.status('E', 'Import a certificate first'); render(); return; }
      if (cur.certs.some(c => c.fp === cert.fp)) { S4.status('W', 'The certificate is already in the certificate list'); render(); return; }
      cur.certs.push({ subject: cert.subject, issuer: cert.issuer, fp: cert.fp }); save(); emit('strust', { op: 'add-cert', pse: cur.id, subject: cert.subject }); G.sel.cert = null; S4.status('S', `Certificate added to the certificate list of ${cur.t}`); render(); };
    const expCert = () => { if (!cert) { S4.status('E', 'Double-click the Subject of the own certificate (or a list entry) first'); render(); return; }
      S4.popup({ title: 'Export Certificate', fields: [{ name: 'path', label: 'File path', value: 'DEV.pem', req: true }, { name: 'fmt', label: 'File format', type: 'radio', value: 'Base64', options: ['Base64', 'Binary', 'PKCS#7 Certificate Chain'] }], submit: 'Save',
        onSubmit: v => { if (v.fmt !== 'Base64') return 'Choose Base64 for the binding parameters'; const name = String(v.path).split(/[\\/]/).pop(); download(name, S4.certPem(cert)); x.strust.exported = { name, fp: cert.fp, subject: cert.subject }; save(); emit('strust', { op: 'export', file: name, subject: cert.subject, pse: G.sel.pse }); S4.status('S', `Certificate exported to ${name}`); render(); } }); };
    const pseImport = () => { if (needEdit()) return; S4.popup({ title: 'Import PSE', fields: [{ name: 'file', label: 'File path', type: 'file', accept: '.pem,.p12,.pfx,.pse', req: true }, { name: 'pw', label: 'PIN / Password', type: 'password' }], submit: 'Continue',
      onSubmit: v => { const parts = S4.parsePem(v.file); const k = parts.find(z => z.kind === 'key'); const certs = parts.filter(z => z.kind === 'cert' && !z.foreign);
        if (!k) return 'The file has no private key: a PSE needs the private key and its certificate'; if (k.pw && k.pw !== v.pw) return 'Wrong password: the private key cannot be decrypted';
        const own = certs.find(c => c.fp === k.fp); if (!own) return 'The private key does not match a certificate in the file';
        T.file = { name: v.file__name, own: { subject: own.subject, issuer: own.issuer, fp: own.fp }, chain: certs.filter(c => c !== own).map(c => ({ subject: c.subject, issuer: c.issuer, fp: c.fp })) }; G.sel.pse = 'FILE'; save(); emit('strust', { op: 'pse-import', subject: own.subject }); S4.status('S', `PSE imported from ${v.file__name}. Use PSE › Save As to store it.`); render(); } }); };
    const saveAs = () => { if (needEdit()) return; if (!cur) { S4.status('E', 'Select the PSE to save'); render(); return; }
      S4.popup({ title: 'Save PSE As', fields: [{ name: 'kind', label: 'PSE type', type: 'radio', value: 'SSL Client', options: ['System PSE', 'SSL Server', 'SSL Client', 'File'] }, { name: 'id', label: 'SSL Client', type: 'select', show: v => v.kind === 'SSL Client', options: T.idents.map(i => ({ v: i.id, l: `${i.id} ${i.d}` })) }], submit: 'Continue',
        onSubmit: v => { if (v.kind !== 'SSL Client') return 'For ISLM save the PSE as an SSL client PSE'; if (!v.id) return 'Select the SSL client identity'; let p = pse('SSLC ' + v.id); if (!p) { const id = T.idents.find(i => i.id === v.id); p = { id: 'SSLC ' + v.id, t: `SSL client ${id ? id.d : v.id}`, own: null, certs: [] }; T.pses.push(p); }
          p.own = Object.assign({}, cur.own); p.key = true; (cur.certs || []).forEach(c => { if (!p.certs.some(y => y.fp === c.fp)) p.certs.push(Object.assign({}, c)); }); if (cur.file) T.file = null; G.sel.pse = p.id; save(); emit('strust', { op: 'save-as', pse: p.id, subject: p.own.subject }); S4.status('S', `PSE saved as ${p.t}`); render(); } }); };
    const tree = all.map(p => `<a class="sg-tl ${cur === p ? 'on' : ''}" data-pse="${esc(p.id)}" data-cb="${cb(() => { G.sel.pse = p.id; G.sel.cert = null; render(); })}">${S4.light(p.own ? 'g' : 'r')} ${esc(p.t)}</a>`).join('');
    const own = cur && cur.own;
    const right = cur ? `<div class="sg-sub"><b>${esc(cur.t)}</b> ${cur.file ? '' : `<span class="muted small">(${esc(cur.id)})</span>`}</div>
      ${S4.box('Own Certificate', own ? `${S4.fld('Subject', `<a class="sg-link" id="stOwnSubj" data-cb="${cb(() => { G.sel.cert = Object.assign({ src: 'own' }, own); render(); })}" title="Double-click to show the certificate">${esc(own.subject)}</a>`)}${S4.fld('Issuer', esc(own.issuer || ''))}${S4.fld('Serial No. / FP', `<span class="mono">${esc(own.fp)}</span>`)}` : '<p class="sg-empty">PSE does not exist yet: import a PSE and save it here (PSE › Import, PSE › Save As).</p>')}
      ${S4.box('Certificate List', S4.table(['Subject'], (cur.certs || []).map(c => [`<a class="sg-link" data-cb="${cb(() => { G.sel.cert = Object.assign({ src: 'list' }, c); render(); })}">${esc(c.subject)}</a>`]), { id: 'stList', empty: 'No certificates' }))}
      ${S4.box('Certificate', cert ? `${S4.fld('Subject', `<span id="stCertSubj">${esc(cert.subject)}</span>`)}${S4.fld('Issuer', esc(cert.issuer || ''))}${S4.fld('Valid to', '31.12.2031')}` : '<p class="sg-empty">No certificate selected</p>')}
      <div class="sg-row">${S4.btn('Import certificate', impCert, { id: 'stImpCert', icon: 'upload' })}${S4.btn('Add to Certificate List', addList, { id: 'stAddList', icon: 'add' })}${S4.btn('Export certificate', expCert, { id: 'stExport', icon: 'download' })}</div>` : '<p class="sg-empty">Double-click a PSE on the left.</p>';
    return { save: () => { save(); emit('strust', { op: 'save', pse: G.sel.pse }); S4.status('S', 'PSE saved'); render(); },
      tools: [[edit ? 'Display' : 'Change', () => { G.mode.strust = edit ? '' : 'edit'; render(); }, 'stEdit', edit ? 'display' : 'edit']],
      menu: [['PSE', [{ label: 'Import', fn: pseImport }, { label: 'Save As', fn: saveAs }]], ['Environment', [{ label: 'SSL Client Identities', fn: () => S4.tx('STRUST', 'idents') }]]],
      body: `<div class="sg-split"><div class="sg-tree" id="stTree"><div class="sg-tn">${I('folder-blank')} PSEs ${edit ? '<span class="sg-tag">Change mode</span>' : ''}</div>${tree}</div><div class="grow">${right}</div></div>` };
  }
  function idents() {
    const T = S4.X().strust; const edit = G.mode.idents === 'edit';
    const add = () => { if (!edit) { S4.status('E', 'Choose Edit first'); render(); return; } S4.popup({ title: 'New Entries: SSL Client Identities', fields: [{ name: 'id', label: 'Identity', req: true, validate: v => /^[A-Z0-9_]{1,6}$/i.test(v) ? '' : 'Up to 6 letters, digits or _' }, { name: 'd', label: 'Description', req: true }], submit: 'Save',
      onSubmit: v => { const id = v.id.toUpperCase(); if (T.idents.some(i => i.id === id)) return `Identity ${id} already exists`; const r = S4.nextReq();
        setTimeout(() => S4.popup({ title: 'Prompt for Customizing request', fields: [{ name: 'r', label: 'Request', value: r }], submit: 'Continue', onSubmit: () => { T.idents.push({ id, d: v.d }); if (!pse('SSLC ' + id)) T.pses.push({ id: 'SSLC ' + id, t: `SSL client ${v.d}`, own: null, certs: [] }); save(); emit('strust', { op: 'ident', id, d: v.d }); S4.status('S', `SSL client identity ${id} saved`); render(); } }), 50); } }); };
    return { back: () => S4.tx('STRUST'), tools: [[edit ? 'Display' : 'Edit', () => { G.mode.idents = edit ? '' : 'edit'; render(); }, 'idEdit', 'edit'], ['New Entries', add, 'idNew', 'add']],
      body: S4.table(['Identity', 'Description'], T.idents.map(i => [esc(i.id), esc(i.d)]), { id: 'idList' }) };
  }

  /* ---------- OA2C_CONFIG: OAuth 2.0 Clients (web app) ---------- */
  S4.pages.oa2c = ctx => {
    const x = S4.X(); const name = decodeURIComponent(ctx.parts[1] || ''); const c = x.oa2c.find(o => o.name === name);
    const create = () => form({ title: 'Create a new OAuth 2.0 client', size: 'sm', fields: [{ name: 'profile', label: 'OAuth 2.0 Client Profile', type: 'select', req: true, options: PROFILES }, { name: 'name', label: 'Configuration Name', req: true }, { name: 'cid', label: 'OAuth 2.0 Client ID', req: true }], submit: 'OK',
      onSubmit: v => { if (x.oa2c.some(o => o.name === v.name.trim())) return 'A configuration with this name already exists'; const o = { name: v.name.trim(), profile: v.profile, clientId: v.cid.trim(), secret: '', token: '', auth: 'Basic', grant: 'Client Credentials', pse: 'SSLC DFAULT', alias: '' }; x.oa2c.push(o); save(); emit('oa2c', { op: 'create', name: o.name, profile: o.profile }); G.mode.oa2c = 'edit'; go('#/s4/oa2c/' + encodeURIComponent(o.name)); } });
    let body;
    if (!c) body = `<div class="oa-h"><h2>OAuth 2.0 Clients</h2><span class="grow"></span><ui5-button id="oaCreate" design="Emphasized" icon="add" data-cb="${cb(create)}">Create</ui5-button></div>
      <table class="oa-t" id="oaList"><tr><th>Configuration Name</th><th>OAuth 2.0 Client Profile</th><th>OAuth 2.0 Client ID</th><th>Client Authentication</th></tr>${x.oa2c.map(o => `<tr data-cb="${cb(() => go('#/s4/oa2c/' + encodeURIComponent(o.name)))}"><td><a>${esc(o.name)}</a></td><td>${esc(o.profile)}</td><td class="mono">${esc(o.clientId)}</td><td>${esc(o.auth)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No OAuth 2.0 clients</td></tr>'}</table>`;
    else {
      const edit = G.mode.oa2c === 'edit'; const D = G.f.oa = (G.f.oa && G.f.oa._n === c.name) ? G.f.oa : Object.assign({ _n: c.name }, c);
      const f = (k, label, o = {}) => `<div class="oa-f"><label class="${o.req ? 'req' : ''}">${esc(label)}</label>${o.ro || !edit ? `<span class="${o.mono ? 'mono' : ''}" data-v="${k}">${esc(o.pw && D[k] ? '********' : D[k] || '')}</span>` : o.opts ? `<select class="sg-sel" data-k="${k}" data-chg="${cb(el => { D[k] = el.value; render(); })}">${o.opts.map(z => { const [v, l] = Array.isArray(z) ? z : [z, z]; return `<option value="${esc(v)}" ${D[k] === v ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>` : `<input class="sg-in" data-k="${k}" ${o.pw ? 'type="password"' : ''} value="${esc(D[k] || '')}" data-inp="${cb(el => { D[k] = el.value; })}">`}${o.hint ? `<div class="oa-hint">${o.hint}</div>` : ''}</div>`;
      const saveC = () => { if (!D.token) { toast('Enter the token endpoint'); return; } if (D.auth === 'Basic' && !D.secret) { toast('Enter the client secret'); return; } if (D.auth === 'Client Certificate' && !D.alias) { toast('Enter the mTLS token endpoint alias'); return; }
        ['clientId', 'secret', 'token', 'auth', 'grant', 'pse', 'alias'].forEach(k => { c[k] = String(D[k] || '').trim(); }); save(); G.mode.oa2c = ''; G.f.oa = null; emit('oa2c', { op: 'save', name: c.name, auth: c.auth, pse: c.pse }); toast('OAuth 2.0 client saved'); render(); };
      body = `<div class="oa-h"><a href="#/s4/oa2c">OAuth 2.0 Clients</a> › <b>${esc(c.name)}</b><span class="grow"></span>${edit ? `<ui5-button id="oaSave" design="Emphasized" data-cb="${cb(saveC)}">Save</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { G.mode.oa2c = ''; G.f.oa = null; render(); })}">Cancel</ui5-button>` : `<ui5-button id="oaEdit" data-cb="${cb(() => { G.mode.oa2c = 'edit'; render(); })}">Edit</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => confirmDlg('Delete', `Delete ${esc(c.name)}?`, () => { x.oa2c = x.oa2c.filter(o => o !== c); save(); go('#/s4/oa2c'); }))}">Delete</ui5-button>`}</div>
        <div class="oa-sec"><h3>Administration</h3>${f('profile', 'OAuth 2.0 Client Profile', { ro: 1 })}${f('clientId', 'OAuth 2.0 Client ID', { req: 1, mono: 1 })}${D.auth === 'Basic' ? f('secret', 'Client Secret', { pw: 1, req: 1 }) : ''}</div>
        <div class="oa-sec"><h3>Authorization Server Settings</h3>${f('auth', 'Client Authentication', { opts: ['Basic', 'Client Certificate', 'Form Fields'] })}${f('token', 'Token Endpoint', { req: 1, hint: 'Without the protocol, for example &lt;subdomain&gt;.authentication.eu10.hana.ondemand.com/oauth/token' })}${D.auth === 'Client Certificate' ? f('alias', 'mTLS Token Endpoint Alias', { req: 1, hint: 'The certurl of the binding without the protocol, plus /oauth/token' }) : ''}${f('pse', 'SSL Client PSE', { opts: S4.pseOpts() })}</div>
        <div class="oa-sec"><h3>Access Settings</h3>${f('grant', 'Selected Grant Type', { opts: ['Client Credentials', 'Authorization Code', 'SAML 2.0 Bearer Assertion'] })}</div>`;
    }
    return { full: true, cls: 's4-page', title: 'OAuth 2.0 Clients · S4D', html: `<div class="oa"><div class="s4-sh"><span class="sg-logo">SAP</span><b>OAuth 2.0 Clients</b><span class="grow"></span><span class="small">${x.sid} (${x.client}) · ${esc(x.user)}</span></div><div class="oa-b">${body}</div></div>` };
  };

  /* ---------- SM59: RFC destinations ---------- */
  const TYPES = [['3', 'ABAP Connections'], ['G', 'HTTP Connections to External Server'], ['H', 'HTTP Connections to ABAP System'], ['T', 'TCP/IP Connections']];
  S4.T.SM59 = { t: sub => sub ? `RFC Destination ${decodeURIComponent(sub)}` : 'Configuration of RFC Connections', page: sub => sub ? smDest(decodeURIComponent(sub)) : smList() };
  function smList() {
    const x = S4.X();
    const create = () => S4.popup({ title: 'Create Destination', fields: [{ name: 'name', label: 'Destination', req: true }, { name: 'type', label: 'Connection Type', type: 'select', req: true, options: TYPES.map(([k, l]) => ({ v: k, l: `${k} ${l.replace(/s to|s$/, m => m === 's to' ? ' to' : '')}` })) }], submit: 'Continue',
      onSubmit: v => { const n = v.name.trim().toUpperCase(); if (x.sm59.some(d => d.name === n)) return `Destination ${n} already exists`; x.sm59.push({ name: n, type: v.type, desc: '', host: '', port: '', prefix: '', ssl: false, pse: 'SSLC ANONYM', oauth: null, draft: true }); save(); G.mode.sm59 = 'edit'; G.f = {}; S4.tx('SM59', encodeURIComponent(n)); } });
    return { tools: [['Create', create, 'smCreate', 'create']],
      body: `<div class="sg-tree" style="width:auto">${TYPES.map(([k, l]) => `<div class="sg-tn">${I('folder-blank')} ${esc(l)}</div>${x.sm59.filter(d => d.type === k).map(d => `<a class="sg-tl" data-dest="${esc(d.name)}" data-cb="${cb(() => { G.mode.sm59 = ''; G.f = {}; S4.tx('SM59', encodeURIComponent(d.name)); })}">${I('chain-link')} ${esc(d.name)} <span class="muted">${esc(d.desc || '')}</span></a>`).join('')}`).join('')}</div>` };
  }
  function smDest(name) {
    const x = S4.X(); const d = x.sm59.find(z => z.name === name); if (!d) return { body: `<p>Destination ${esc(name)} does not exist</p>` };
    const edit = G.mode.sm59 === 'edit' && !d.fixed; const tab = G.sel.sm59 || 'tech';
    const D = G.f.d && G.f.d._n === d.name ? G.f.d : (G.f.d = Object.assign({ _n: d.name }, d, { oauth: d.oauth ? Object.assign({}, d.oauth) : null }));
    const i = (k, o = {}) => edit ? `<input class="sg-in" data-k="${k}" style="width:${o.w || '24rem'}" value="${esc(D[k] || '')}" data-inp="${cb(el => { D[k] = el.value; })}">` : `<input class="sg-in" data-k="${k}" style="width:${o.w || '24rem'}" value="${esc(D[k] || '')}" readonly>`;
    const oauthDlg = () => { if (!edit) { S4.status('E', 'Switch to change mode first'); render(); return; } S4.popup({ title: 'OAUTH Settings', fields: [{ name: 'cfg', label: 'OAuth 2.0 Client', type: 'select', options: x.oa2c.map(o => ({ v: o.name, l: `${o.profile} / ${o.name}` })), value: D.oauth ? D.oauth.cfg : '', hint: x.oa2c.length ? '' : 'No OAuth 2.0 clients. Create one with OA2C_CONFIG.' }], submit: 'Save',
      onSubmit: v => { if (!v.cfg) return 'Select an OAuth 2.0 client'; const o = x.oa2c.find(z => z.name === v.cfg); D.oauth = { profile: o.profile, cfg: o.name }; render(); } }); };
    const saveD = () => { if (!edit) return; if (D.type === 'G' && !String(D.host || '').trim()) { S4.status('E', 'Enter the target host'); render(); return; }
      ['desc', 'host', 'port', 'prefix', 'ssl', 'pse', 'oauth'].forEach(k => { d[k] = typeof D[k] === 'string' ? D[k].trim() : D[k]; }); d.host = hostOf(d.host); delete d.draft; save(); G.mode.sm59 = ''; emit('sm59', { name: d.name, type: d.type, host: d.host, port: d.port, ssl: !!d.ssl, pse: d.pse, oauth: d.oauth ? d.oauth.cfg : '' }); S4.status('S', `Destination ${d.name} saved`); G.f = {}; render(); };
    const test = () => { const r = S4.conn(d.name, 'default', { test: true }); G.sel.smTest = { at: S4.nowT(), r }; emit('sm59-test', { name: d.name, ok: r.ok, code: r.http || 0 }); render(); };
    const body = tab === 'tech' ? S4.box('Target System Settings', `${S4.fld('Target Host', i('host'))}${S4.fld('Service No.', i('port', { w: '6rem' }))}${S4.fld('Path Prefix', i('prefix', { w: '16rem' }))}`)
      : tab === 'logon' ? `${S4.box('Logon Procedure', `${S4.btn('OAuth Settings', oauthDlg, { id: 'smOauth', icon: 'key' })} <span id="smOauthCur">${D.oauth ? `OAuth 2.0 client <b>${esc(D.oauth.cfg)}</b> (profile ${esc(D.oauth.profile)})` : '<span class="muted">No OAuth settings</span>'}</span>`)}
        ${S4.box('Security Options', `${S4.fld('SSL', edit ? `<label class="sg-chk"><input type="radio" name="smSsl" data-ssl="1" ${D.ssl ? 'checked' : ''} data-chg="${cb(() => { D.ssl = true; })}"> Active</label> <label class="sg-chk"><input type="radio" name="smSsl" data-ssl="0" ${!D.ssl ? 'checked' : ''} data-chg="${cb(() => { D.ssl = false; })}"> Inactive</label>` : (D.ssl ? 'Active' : 'Inactive'))}${S4.fld('SSL Client PSE ID', edit ? `<select class="sg-sel" id="smPse" data-chg="${cb(el => { D.pse = el.value; })}">${S4.pseOpts().map(([v, l]) => `<option value="${esc(v)}" ${D.pse === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` : esc((S4.pseOpts().find(o => o[0] === D.pse) || [0, D.pse])[1]))}`)}`
        : S4.box('Special Options', S4.fld('HTTP Version', 'HTTP 1.1') + S4.fld('Compression', 'Inactive'));
    const t = G.sel.smTest; const tres = t ? S4.box(`Connection Test ${t.at}`, `<div id="smTestRes">${t.r.ok ? `${S4.light('g')} HTTP response: ${t.r.http} OK · ${esc(t.r.detail || '')}` : `${S4.light('r')} ${esc(t.r.err)}`}</div>`) : '';
    return { save: edit ? saveD : null, back: () => { G.mode.sm59 = ''; G.sel.smTest = null; S4.tx('SM59'); },
      tools: [[edit ? 'Display' : 'Change', () => { if (d.fixed) { S4.status('E', 'System destinations cannot be changed'); render(); return; } G.mode.sm59 = edit ? '' : 'edit'; G.f = {}; render(); }, 'smEdit', 'edit'], ['Connection Test', test, 'smTest', 'connected']],
      body: `<div class="sg-sub">RFC Destination <b>${esc(d.name)}</b> · Connection Type ${esc(d.type)} ${esc((TYPES.find(z => z[0] === d.type) || [])[1] || '')}${d.draft ? ' <span class="sg-tag">not saved</span>' : ''}</div>
        ${S4.fld('Description 1', edit ? `<input class="sg-in" data-k="desc" style="width:32rem" value="${esc(D.desc || '')}" data-inp="${cb(el => { D.desc = el.value; })}">` : `<input class="sg-in" style="width:32rem" value="${esc(D.desc || '')}" readonly>`)}
        ${S4.tabs('sm59', [['tech', 'Technical Settings'], ['logon', 'Logon & Security'], ['special', 'Special Options']], tab)}<div class="sg-tabc">${body}</div>${tres}` };
  }

  /* ---------- the connection chain from S4D to SAP AI Core ---------- */
  S4.conn = (destName, rg, o = {}) => {
    const x = S4.X(); const steps = []; const fail = (err, http) => ({ ok: false, err, http, steps });
    const d = x.sm59.find(z => z.name === destName); if (!d) return fail(`RFC destination ${destName} does not exist (SM59)`);
    if (d.type !== 'G') return fail(`Destination ${destName} is not of type G (HTTP connection to external server)`);
    const apiHost = hostOf(window.AIC ? AIC.apiUrl() : ''); const h = hostOf(d.host);
    if (!h) return fail(`No target host in destination ${destName}`);
    if (h !== apiHost) return fail(`ICM_HTTP_CONNECTION_FAILED: host ${h} cannot be reached. The target host must be the AI_API_URL of the binding without the protocol (${apiHost}).`);
    if (String(d.port) !== '443') return fail(`ICM_HTTP_CONNECTION_FAILED: ${h}:${d.port || 80} refused the connection. SAP AI Core accepts HTTPS on port 443 only.`);
    if (!d.ssl) return fail(`HTTP 400 "The plain HTTP request was sent to HTTPS port": set SSL to Active in destination ${destName} (Logon & Security).`, 400);
    const p = pse(d.pse); if (!p) return fail(`SSL client PSE ${d.pse} does not exist (STRUST)`);
    if (!trusts(p, S4.ROOT_G2)) return fail(`SSL handshake with ${h}:443 failed: SSSLERR_PEER_CERT_UNTRUSTED (-102). The server's certificate chain is not trusted by PSE "${p.t}": import its root CA (${S4.ROOT_G2.subject.split(',')[0]}) into this PSE in STRUST.`);
    steps.push(`TLS to ${h}:443 trusted by PSE ${p.t}`);
    if (!d.oauth) return o.test ? { ok: true, http: 401, detail: 'Unauthorized: no OAuth settings in the destination', steps, err: '' } : fail(`No OAuth settings in destination ${destName} (Logon & Security › OAuth Settings)`, 401);
    const oa = x.oa2c.find(z => z.name === d.oauth.cfg); if (!oa) return fail(`OAuth 2.0 client ${d.oauth.cfg} does not exist (OA2C_CONFIG)`);
    if (oa.profile !== 'ISLM_SAPGENAI_OAUTH_PRF_HCP') return fail(`OAuth 2.0 client ${oa.name} uses profile ${oa.profile}: ISLM needs ISLM_SAPGENAI_OAUTH_PRF_HCP`);
    if (oa.grant !== 'Client Credentials') return fail(`OAuth 2.0 client ${oa.name}: grant type ${oa.grant} is not supported for SAP AI Core; select Client Credentials`);
    const ks = (window.AIC ? AIC.keys() : []).filter(k => k.j.clientid === oa.clientId);
    if (!ks.length) return fail(`OAuth error invalid_client: client ID ${oa.clientId || '(empty)'} is unknown to the authorization server. Copy clientid from the binding.`, 401);
    const k = ks[0]; const op = pse(oa.pse);
    if (!trusts(op, S4.ROOT_G2)) return fail(`SSL handshake with the token endpoint failed: SSSLERR_PEER_CERT_UNTRUSTED (-102) in PSE "${op ? op.t : oa.pse}" of OAuth client ${oa.name}.`);
    let token;
    if (oa.auth === 'Basic') {
      const want = hostOf(k.j.url) + '/oauth/token'; const got = hostOf(oa.token) + pathOf(oa.token);
      if (got !== want) return fail(`Token endpoint ${oa.token || '(empty)'} is wrong: use the url of the binding without the protocol plus /oauth/token (${want})`);
      if (!k.j.clientsecret) return fail(`The binding ${k.key.name} has no client secret (it is an X.509 binding): use Client Authentication "Client Certificate"`);
      const r = AIC.request({ method: 'POST', url: `https://${want}`, headers: { Authorization: 'Basic ' + btoa(`${oa.clientId}:${oa.secret}`), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials', via: 'islm' });
      if (r.status !== 200) return fail(`OAuth token request failed: HTTP ${r.status} ${(r.body && (r.body.error_description || r.body.error)) || ''}. Check client ID and client secret in ${oa.name}.`, r.status);
      token = r.body.access_token; steps.push(`Token from ${want} with client secret (OAuth client ${oa.name})`);
    } else if (oa.auth === 'Client Certificate') {
      if (k.j['credential-type'] !== 'x509' || !k.j.certurl) return fail(`Client ID ${oa.clientId} belongs to binding ${k.key.name}, which is not an X.509 binding: create a binding with "credential-type": "x509" and your certificate`);
      const wantA = hostOf(k.j.certurl) + '/oauth/token'; const gotA = hostOf(oa.alias) + pathOf(oa.alias);
      if (gotA !== wantA) return fail(`mTLS token endpoint alias ${oa.alias || '(empty)'} is wrong: use the certurl of the binding without the protocol plus /oauth/token (${wantA})`);
      if (!op || !op.own || !op.key) return fail(`PSE "${op ? op.t : oa.pse}" has no own certificate with private key: import the client certificate (PSE › Import, Save As)`);
      const bc = S4.parsePem(k.key.ownCert || '').find(c => c.kind === 'cert' && !c.foreign);
      if (!bc) return fail(`Binding ${k.key.name} was created without your certificate in "x509": {"certificate": ...}; the TLS client certificate is rejected (HTTP 401)`, 401);
      if (bc.fp !== op.own.fp) return fail(`TLS client certificate of PSE "${op.t}" (${op.own.subject.split(',')[0]}) does not match the certificate of binding ${k.key.name}: HTTP 401 invalid_client`, 401);
      token = AIC.tokenFor(k); steps.push(`Token from ${wantA} with client certificate ${op.own.subject.split(',')[0]} (OAuth client ${oa.name})`);
    } else return fail(`Client authentication "${oa.auth}" is not supported by SAP AI Core: use Basic or Client Certificate`);
    const r = AIC.request({ method: 'GET', url: `https://${h}${(d.prefix || '/').replace(/\/$/, '')}/v2/lm/scenarios`, headers: { Authorization: 'Bearer ' + token, 'AI-Resource-Group': rg || 'default' }, via: 'islm' });
    if (r.status !== 200) return fail(`AI API call failed: HTTP ${r.status} ${(r.body && r.body.error && r.body.error.message) || ''}`, r.status);
    steps.push(`GET /v2/lm/scenarios in resource group ${rg || 'default'}: HTTP 200`);
    return { ok: true, http: 200, steps, token, key: k, oa, dest: d, detail: `${oa.name} (${oa.auth})`, err: '' };
  };

  /* ---------- ISLM_REUSE_CFGV: Maintain Intelligent Scenario Usage ---------- */
  const USAGE = ['Stateless - Customer', 'Stateless - SAP', 'Stateful - Customer'];
  S4.T.ISLM_REUSE_CFGV = { t: 'Maintain Intelligent Scenario Usage', page: () => reuse() };
  function reuse() {
    const x = S4.X(); const sel = G.sel.reuse;
    const add = () => { const ut = S4.notesOk() ? USAGE : USAGE.slice(1);
      S4.popup({ title: 'New Entries: Details of Added Entries', fields: [{ name: 'usage', label: 'Usage Type', type: 'select', req: true, options: ut, hint: S4.notesOk() ? '' : `Usage type "Stateless - Customer" comes with the ISLM SAP Notes. Missing: ${S4.notesMissing().join(', ')} (SNOTE).` }, { name: 'conn', label: 'Connection Information', type: 'select', req: true, options: x.sm59.filter(d => d.type === 'G').map(d => d.name) }, { name: 'rg', label: 'Resource Group', req: true, value: 'default' }], submit: 'Save',
        onSubmit: v => { if (x.reuse.some(r => r.usage === v.usage)) return `An entry for usage type ${v.usage} already exists`; x.reuse.push({ usage: v.usage, conn: v.conn, rg: v.rg.trim() }); save(); emit('islm-cfg', { op: 'add', usage: v.usage, conn: v.conn, rg: v.rg.trim() }); S4.status('S', 'Data was saved'); render(); } }); };
    const check = () => { const r = x.reuse[sel]; if (!r) { S4.status('E', 'Select an entry first'); render(); return; } const c = S4.conn(r.conn, r.rg); r.last = { at: Date.now(), ok: c.ok, err: c.err, oauth: c.ok ? c.oa.name : '' }; save(); emit('islm-check', { usage: r.usage, conn: r.conn, rg: r.rg, ok: c.ok, oauth: c.ok ? c.oa.name : '', auth: c.ok ? c.oa.auth : '', err: c.err || '' });
      S4.popup({ title: 'Connection Status', fields: [{ name: 'i', type: 'html', html: c.ok ? `<div id="cfgStatus"><p>${S4.light('g')} Status: <b>READY</b></p><table class="sg-kv"><tr><th>Usage Type</th><td>${esc(r.usage)}</td></tr><tr><th>RFC Destination</th><td>${esc(r.conn)}</td></tr><tr><th>OAuth Config</th><td id="cfgOauth">${esc(c.oa.name)}</td></tr><tr><th>Client Authentication</th><td>${esc(c.oa.auth)}</td></tr><tr><th>Resource Group</th><td>${esc(r.rg)}</td></tr></table><ul class="small">${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>` : `<div id="cfgStatus"><p>${S4.light('r')} Status: <b>ERROR</b></p><p class="small">${esc(c.err)}</p></div>` }], submit: 'OK', onSubmit: () => { } }); };
    return { save: () => { save(); S4.status('S', 'Data was saved'); render(); }, tools: [['New Entries', add, 'cfgNew', 'add'], ['Check Connection', check, 'cfgCheck', 'connected']],
      body: S4.table(['Usage Type', 'Connection Information', 'Resource Group', 'Last Check'], x.reuse.map(r => [esc(r.usage), esc(r.conn), esc(r.rg), r.last ? `${S4.light(r.last.ok ? 'g' : 'r')} ${r.last.ok ? 'READY' : 'ERROR'}` : '']), { id: 'cfgList', pick: i => { G.sel.reuse = i; render(); }, on: sel, empty: 'No entries. Choose New Entries.' }) };
  }
  // ISLM runtime: the connection of a usage type (null if missing), checked live
  S4.usageConn = (usage = 'Stateless - Customer') => { const r = S4.X().reuse.find(z => z.usage === usage); if (!r) return { ok: false, err: `No connection for usage type "${usage}" in ISLM_REUSE_CFGV` }; const c = S4.conn(r.conn, r.rg); c.rg = r.rg; c.usage = r; return c; };

  /* ---------- Destination service REST API: subaccountCertificates (for the mTLS tutorial) ---------- */
  if (window.AIC) {
    AIC.ext = AIC.ext || [];
    const destKeys = () => (S && S.subaccounts || []).flatMap(sa => (sa.insts || []).filter(i => i.svc === 'destination').flatMap(i => (i.keys || []).map(k => ({ sa, i, k, j: typeof k.json === 'string' ? JSON.parse(k.json) : (k.json || (window.Cockpit && Cockpit.keyJson ? (k.json = Cockpit.keyJson('destination', sa)) : null)) })))).filter(z => z.j);
    const ext0 = AIC.extHost; AIC.extHost = hh => (ext0 && ext0(hh)) || destKeys().some(z => hostOf(z.j.uri) === String(hh).toLowerCase());
    AIC.ext.push((req, u) => {
      const h = u.host.toLowerCase(); const j = (st, body) => ({ status: st, body });
      // token of a Destination service key (its XSUAA host is shared with the other keys of the subaccount)
      if (/\/oauth\/token\/?$/.test(u.pathname)) {
        const f = typeof req.body === 'string' ? Object.fromEntries(new URLSearchParams(req.body)) : (req.body || {});
        let cid = f.client_id || u.searchParams.get('client_id'); let sec = f.client_secret || u.searchParams.get('client_secret');
        const ba = Object.entries(req.headers || {}).find(([k]) => k.toLowerCase() === 'authorization'); const bm = ba && String(ba[1]).match(/^Basic\s+(.+)$/i);
        if (bm) { try { const s = atob(bm[1]); cid = decodeURIComponent(s.slice(0, s.indexOf(':'))); sec = decodeURIComponent(s.slice(s.indexOf(':') + 1)); } catch (e) { /* bad header */ } }
        const dk = destKeys().find(q => hostOf(q.j.url) === h && q.j.clientid === cid); if (!dk) return null;
        if (dk.j.clientsecret !== sec) return j(401, { error: 'unauthorized', error_description: 'Bad credentials' });
        return j(200, { access_token: 'eyJhbGciOiJSUzI1NiJ9.' + S4.b64e(JSON.stringify({ client_id: cid, scope: ['uaa.resource'], exp: Math.floor(Date.now() / 1000) + 43199 })).replace(/=+$/, '') + '.c2lnbmF0dXJl', token_type: 'bearer', expires_in: 43199, scope: 'uaa.resource' });
      }
      const z = destKeys().find(q => hostOf(q.j.uri) === h); if (!z) return null;
      const auth = Object.entries(req.headers || {}).find(([k]) => k.toLowerCase() === 'authorization'); const tok = auth && String(auth[1]).match(/^Bearer\s+(\S+)/i);
      if (!tok) return j(401, { ErrorMessage: 'Unauthorized: bearer token missing' });
      const m = u.pathname.match(/^\/destination-configuration\/v1\/subaccountCertificates(?:\/([^/]+))?\/?$/);
      if (!m) return j(404, { ErrorMessage: `Not found: ${u.pathname}` });
      const certs = window.Cockpit && Cockpit.dcCerts ? Cockpit.dcCerts(z.sa) : (z.sa.destCerts || []);
      if (!m[1]) return j(200, certs.map(c => ({ Name: c.file, Type: 'CERTIFICATE' })));
      const name = decodeURIComponent(m[1]); const c = certs.find(q => q.file === name || q.name === name);
      if (!c) return j(404, { ErrorMessage: `Certificate ${name} not found in subaccount ${z.sa.name}. Use the full file name, for example ${certs[0] ? certs[0].file : 'DEV.pem'}.` });
      const fp = S4.fp(c.id + c.subject);
      const pem = S4.keyPem({ fp, pw: c.pass || '' }) + S4.certPem({ subject: c.subject, issuer: c.issuer, fp }) + S4.certPem({ subject: 'CN=SAP Cloud Platform Client CA, OU=SAP Cloud Platform Clients, O=SAP SE, L=Walldorf, C=DE', issuer: 'CN=SAP Cloud Root CA, O=SAP SE, L=Walldorf, C=DE', fp: 'C1A0C1A0' });
      emit('dest-cert-api', { name: c.file, sa: z.sa.name });
      return j(200, { Name: c.file, Type: 'CERTIFICATE', Content: S4.b64e(pem) });
    });
  }
})();
