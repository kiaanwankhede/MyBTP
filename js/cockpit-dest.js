/* BTP Cockpit: subaccount Destinations (the new Destinations UI that replaced the old editor in Nov 2025).
   From SAP Help (Connectivity, Destination Service: Replacement of the Old Destinations Editor, Using the Destinations
   Editor in the Cockpit, Create HTTP / RFC / LDAP / TCP / MAIL Destinations, Destinations Pointing to Service Instances,
   Check the Availability of a Destination, Duplicate, Edit and Delete, Import and Export Destinations, HTTP
   Destinations and each authentication type) and its screenshots: list on the left (Name, Type, Proxy Type,
   Description, search, Create, bulk actions, Export, sort, filter, results per page), detail column with Edit, Export,
   Duplicate, Delete, Check Connection; Create New Destination dialog (From Scratch, From File, Service Instance);
   create page with Main Properties, Authentication and Additional Properties, Create / Discard. */
'use strict';
(function () {
  const C = window.Cockpit;
  const U = C.dsUI = C.dsUI || { q: '', sort: 1, ftype: [], fproxy: [], bulk: false, sel: [], per: 50, page: 1, full: false, draft: null };
  const H = (sa, p = '') => C.saH(sa, 'destinations' + (p ? '/' + p : ''));
  const ib = (icon, tip, fn, extra = '') => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(tip)}" ${extra} data-cb="${cb(fn)}"></ui5-button>`;
  const TYPES = ['HTTP', 'RFC', 'LDAP', 'TCP', 'MAIL'];
  const PROXIES = { HTTP: ['Internet', 'OnPremise', 'PrivateLink'], RFC: ['Internet', 'OnPremise'], LDAP: ['Internet', 'OnPremise', 'PrivateLink'], TCP: ['Internet', 'OnPremise', 'PrivateLink'], MAIL: ['Internet', 'OnPremise', 'PrivateLink'] };
  const TSU = { name: 'tokenServiceURLType', label: 'Token Service URL Type', sel: ['Dedicated', 'Common'] };
  const CID = { name: 'clientId', label: 'Client ID', req: 1 }, CSEC = { name: 'clientSecret', label: 'Client Secret', pw: 1, req: 1 }, TURL = { name: 'tokenServiceURL', label: 'Token Service URL', req: 1 };
  const TUSER = { name: 'tokenServiceUser', label: 'Token Service User' }, TPW = { name: 'tokenServicePassword', label: 'Token Service Password', pw: 1 }, MTLS = { name: 'useMtls', label: 'Use mTLS for token retrieval', chk: 1 };
  const AUTH = {
    NoAuthentication: [], BasicAuthentication: [{ name: 'User', label: 'User', req: 1 }, { name: 'Password', label: 'Password', pw: 1 }],
    ClientCertificateAuthentication: [{ name: 'KeyStoreSource', label: 'Key Store Source', sel: ['DestinationService'] }, { name: 'KeyStoreLocation', label: 'Key Store Location', req: 1, cert: 1 }, { name: 'KeyStorePassword', label: 'Key Store Password', pw: 1 }],
    PrincipalPropagation: [{ info: 'The identity of the logged-on user is forwarded to the Cloud Connector, which issues a short-lived X.509 certificate for the user towards the on-premise system.' }],
    OAuth2SAMLBearerAssertion: [{ name: 'audience', label: 'Audience', req: 1 }, { name: 'clientKey', label: 'Client Key', req: 1 }, TSU, TURL, TUSER, TPW, { name: 'authnContextClassRef', label: 'AuthnContextClassRef', req: 1, def: 'urn:oasis:names:tc:SAML:2.0:ac:classes:PreviousSession' }, { name: 'nameIdFormat', label: 'Name ID Format', sel: ['urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified', 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress'] }],
    OAuth2ClientCredentials: [CID, CSEC, TSU, TURL, TUSER, TPW, MTLS],
    OAuth2UserTokenExchange: [CID, CSEC, TSU, TURL, MTLS],
    OAuth2Password: [CID, CSEC, { name: 'User', label: 'User', req: 1 }, { name: 'Password', label: 'Password', pw: 1, req: 1 }, TURL],
    OAuth2JWTBearer: [CID, CSEC, TSU, TURL, MTLS],
    SAMLAssertion: [{ name: 'audience', label: 'Audience', req: 1 }, { name: 'authnContextClassRef', label: 'AuthnContextClassRef', req: 1, def: 'urn:oasis:names:tc:SAML:2.0:ac:classes:PreviousSession' }, { name: 'nameIdFormat', label: 'Name ID Format', sel: ['urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified', 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress'] }],
    OAuth2RefreshToken: [CID, CSEC, TSU, TURL], OAuth2AuthorizationCode: [CID, CSEC, TSU, TURL],
    OAuth2TechnicalUserPropagation: [CID, CSEC, TURL, TUSER, TPW], OAuth2TokenExchange: [CID, CSEC, TURL],
  };
  const authList = d => d.type === 'LDAP' ? ['NoAuthentication', 'BasicAuthentication'] : d.type === 'MAIL' ? ['NoAuthentication', 'BasicAuthentication', 'OAuth2Password', 'OAuth2ClientCredentials'] : d.type !== 'HTTP' ? [] : Object.keys(AUTH).filter(a => d.proxy === 'OnPremise' ? a !== 'ClientCertificateAuthentication' : !['PrincipalPropagation', 'OAuth2TechnicalUserPropagation'].includes(a));
  const RFC_AUTH = { CONFIGURED_USER: 1, PrincipalPropagation: 1, TechnicalUserPropagation: 1 };
  const PROP_KEYS = {
    HTTP: ['sap-client', 'sap-platform', 'sap-sysid', 'WebIDEEnabled', 'WebIDEUsage', 'WebIDESystem', 'HTML5.DynamicDestination', 'HTML5.ForwardAuthToken', 'HTML5.Timeout', 'HTML5.PreserveHostHeader', 'sap.processautomation.enabled', 'sap.applicationdevelopment.actions.enabled', 'sap.build.usage', 'BuildApps.Enabled', 'product.name', 'URL.headers.', 'URL.queries.', 'TrustAll', 'CloudConnectorLocationId'],
    RFC: ['jco.client.trace', 'jco.client.codepage', 'jco.client.delta', 'jco.client.serialization_format', 'jco.client.network', 'jco.destination.max_get_client_time', 'jco.destination.expiration_time'],
    LDAP: ['ldap.authentication', 'ldap.referral', 'ldap.connect.timeout'], TCP: ['TCP.timeout'],
    MAIL: ['mail.smtp.host', 'mail.smtp.port', 'mail.smtp.auth', 'mail.smtp.starttls.enable', 'mail.smtp.from', 'mail.transport.protocol', 'mail.imap4.host', 'mail.imap4.port', 'mail.pop3.host', 'mail.pop3.port', 'mail.store.protocol', 'mail.user', 'mail.password'],
  };
  // labels group destinations for services that look them up; the Integration Cell of SAP Integration Suite reads these two
  const LABEL_KEYS = ['IntegrationCell.Include', 'IntegrationCell.Provides'];
  const certs = sa => C.dcCerts ? C.dcCerts(sa) : (sa.destCerts = sa.destCerts || []);
  const norm = d => { d.f = d.f || {}; d.props = d.props || []; d.labels = (d.labels || []).map(l => typeof l === 'string' ? { k: l, v: 'true' } : l); d.desc = d.desc || ''; d.proxy = d.proxy || 'Internet'; d.auth = d.auth || (d.type === 'RFC' ? 'CONFIGURED_USER' : 'NoAuthentication'); d.url = d.url || ''; d.src = d.src || 'New destination from scratch'; return d; };
  const list0 = sa => (sa.dests = sa.dests || []).map(norm);
  const byName = (sa, n) => list0(sa).find(d => d.name === n);

  /* ---------- export formats (Destination service REST JSON / .properties) ---------- */
  function toFlat(d) {
    const o = { Name: d.name, Type: d.type };
    if (d.desc) o.Description = d.desc;
    if (d.type === 'TCP') o.Address = d.url; else if (d.type !== 'MAIL' && d.type !== 'RFC') o.URL = d.url;
    o.ProxyType = d.proxy; if (d.loc) o.CloudConnectorLocationId = d.loc;
    if (d.type === 'RFC') { o['jco.destination.auth_type'] = d.auth; Object.entries(d.f).forEach(([k, v]) => { if (v !== '' && v != null) o[k] = String(v); }); }
    else { if (d.type !== 'TCP') o.Authentication = d.auth; Object.entries(d.f).forEach(([k, v]) => { if (v !== '' && v != null && !/Password|Secret/i.test(k)) o[k] = String(v); }); }
    d.props.forEach(p => { if (p.k) o[p.k] = p.v; });
    return o;
  }
  function fromFlat(o) {
    const known = ['Name', 'Type', 'Description', 'URL', 'Address', 'ProxyType', 'Authentication', 'CloudConnectorLocationId', 'jco.destination.auth_type'];
    const d = norm({ name: o.Name || '', type: TYPES.includes(o.Type) ? o.Type : 'HTTP', desc: o.Description || '', url: o.URL || o.Address || '', proxy: o.ProxyType || 'Internet', loc: o.CloudConnectorLocationId || '', auth: o['jco.destination.auth_type'] || o.Authentication || 'NoAuthentication', src: 'Imported from file' });
    const fieldNames = new Set([...Object.values(AUTH).flat().map(x => x.name).filter(Boolean), ...RFC_FIELDS.map(x => x.name)]);
    Object.entries(o).forEach(([k, v]) => { if (known.includes(k)) return; if (fieldNames.has(k)) d.f[k] = v; else d.props.push({ k, v: String(v) }); });
    return d;
  }
  const toProps = d => Object.entries(toFlat(d)).map(([k, v]) => `${k}=${String(v).replace(/([:=\\])/g, '\\$1')}`).join('\n') + '\n';
  const parseProps = t => { const o = {}; t.split(/\r?\n/).forEach(l => { if (!l.trim() || /^[#!]/.test(l.trim())) return; const m = l.match(/^\s*((?:\\.|[^=:\\])+?)\s*[=:]\s*(.*)$/); if (m) o[m[1].replace(/\\(.)/g, '$1')] = m[2].replace(/\\(.)/g, '$1'); }); return o; };
  function dl(name, data, type = 'application/octet-stream') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  // tiny ZIP (stored, no compression) for bulk export
  function zip(files) {
    const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const enc = new TextEncoder(); const parts = [], cen = []; let off = 0;
    const u16 = v => [v & 255, v >> 8 & 255], u32 = v => [v & 255, v >> 8 & 255, v >> 16 & 255, v >>> 24 & 255];
    files.forEach(([name, text]) => { const nb = enc.encode(name), db = enc.encode(text), c = crc(db);
      const lh = [0x50, 0x4b, 3, 4, ...u16(20), 0, 0, 0, 0, 0, 0, 0x21, 0, ...u32(c), ...u32(db.length), ...u32(db.length), ...u16(nb.length), 0, 0];
      parts.push(new Uint8Array(lh), nb, db); cen.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), 0, 0, 0, 0, 0, 0, 0x21, 0, ...u32(c), ...u32(db.length), ...u32(db.length), ...u16(nb.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off)]), nb); off += lh.length + nb.length + db.length; });
    const cs = cen.reduce((n, p) => n + p.length, 0);
    return new Blob([...parts, ...cen, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cs), ...u32(off), 0, 0])], { type: 'application/zip' });
  }
  function exportDlg(sa, list) {
    form({ title: 'Export Destinations', size: 'sm', fields: [{ name: 'h', type: 'html', html: `<p style="margin:0">Choose the desired format to export the selected destination${list.length > 1 ? 's' : ''}. After pressing the Export button the file will be downloaded.</p>` }, { name: 'fmt', label: 'Choose Format', type: 'select', placeholder: false, value: 'JSON', options: ['JSON', 'Properties'] }], submit: 'Export',
      onSubmit: v => { const one = d => v.fmt === 'JSON' ? [d.name + '.json', JSON.stringify(toFlat(d), null, 2)] : [d.name, toProps(d)];
        if (list.length === 1) { const [n, t] = one(list[0]); dl(n, t); } else { const a = document.createElement('a'); a.href = URL.createObjectURL(zip(list.map(one))); a.download = 'destinations.zip'; document.body.appendChild(a); a.click(); a.remove(); }
        toast(list.length === 1 ? `Destination ${list[0].name} exported` : `${list.length} destinations exported as archive`); } });
  }

  /* ---------- check connection (SAP Help: Check the Availability of a Destination) ---------- */
  const HTTP = { 200: 'OK', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable' };
  function checkConn(sa, d) {
    const host = (() => { try { return new URL(d.url).hostname; } catch (e) { return ''; } })();
    // an app of this account on Cloud Foundry is really called, without a token: every status below 500 counts as reached, also 401 and 404
    const app = d.type === 'HTTP' && (d.proxy || 'Internet') === 'Internet' && window.DST && DST.app(d); const none = !app && d.type === 'HTTP' && /^acme-learning[\w-]*\.cfapps\./.test(host);
    if (app || none) { const u = new URL(d.url); (app ? BAS.cfRequest(app, 'GET', u.pathname + u.search, undefined, {}) : Promise.resolve({ status: 404 })).then(r => checkDone(sa, d, r.status < 500, r.status < 500 ? `Connection to "${d.name}" established. Response returned: "${r.status}: ${HTTP[r.status] || ''}"` : `Failed to reach the target: the system returned "${r.status}: ${HTTP[r.status] || ''}".`, r.status)); return; }
    let ok, msg;
    if (d.type !== 'HTTP') { ok = false; msg = 'The connection check is available for HTTP destinations only.'; }
    else if (d.proxy === 'PrivateLink') { ok = false; msg = 'The connection check is supported for destinations with proxy type Internet and OnPremise only.'; }
    else if (d.proxy === 'Internet') { if (!host) { ok = false; msg = 'The URL of the destination is not valid.'; } else if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) { ok = false; msg = 'The targeted URL cannot be a private endpoint (for example, localhost).'; } else if (/\.invalid$|^down\./.test(host)) { ok = false; msg = 'Failed to reach the target: the system returned "503: Service Unavailable".'; } else { ok = true; msg = `Connection to "${d.name}" established. Response returned: "200: OK"`; } }
    else { const cc = (C.ccList ? C.ccList(sa) : sa.connectors || []).filter(c => (c.loc || '') === (d.loc || '') && c.status !== 'Disconnected');
      if (!cc.length) { ok = false; msg = 'Backend status could not be determined.'; }
      else { const mp = cc.flatMap(c => c.maps || []).find(m => (m.vhost || '').toLowerCase() === host.toLowerCase());
        if (!mp) { ok = false; msg = 'Backend is not available in the list of defined system mappings in Cloud connector'; }
        else if (mp.reachable === false) { ok = false; msg = 'Backend is not reachable from Cloud Connector.'; }
        else { ok = true; msg = `Connection to "${d.name}" established. Response returned: "200: OK"`; } } }
    if (ok && /OAuth2ClientCredentials/.test(d.auth || '') && Object.entries(d.f || {}).some(([k, v]) => /^(clientId|clientSecret|tokenServiceURL)$/.test(k) && /<[^>]+>|^\s*$/.test(String(v)))) { ok = false; msg = 'Failed to fetch an OAuth token: the client ID, client secret or token service URL still contains a placeholder (<...>). Fill in the values from the service key.'; }
    if (ok && (d.props || []).some(p => /^(bucket|region|username)$/.test(p.k) && /<[^>]+>/.test(p.v))) { ok = false; msg = 'An additional property still contains a placeholder (<...>). Fill in the values from the service key.'; }
    checkDone(sa, d, ok, msg);
  }
  function checkDone(sa, d, ok, msg, st) {
    if (window.PR) PR.emit('dest-check', Object.assign({ sa: sa.id, name: d.name, ok }, st ? { st } : {}));
    const o = infoDlg('Check Connection', `<div class="ds-chk ${ok ? 'ok' : 'err'}"><ui5-icon name="${ok ? 'sys-enter-2' : 'error'}"></ui5-icon><span>${esc(msg)}</span></div>${!ok && d.proxy === 'OnPremise' && d.type === 'HTTP' ? `<p class="small muted">Possible reasons: no Cloud Connector${d.loc ? ` with Location ID "${esc(d.loc)}"` : ''} is connected to the subaccount, the virtual host is not mapped, or the back end returns a server error. Check Connectivity &gt; Cloud Connectors.</p>` : ''}`, 'sm');
    o?.querySelector('ui5-dialog')?.setAttribute('state', ok ? 'Positive' : 'Negative');
  }

  /* ---------- detail column ---------- */
  const show = v => v === '' || v == null ? '<i class="muted">(empty)</i>' : esc(v);
  const kv = (l, v) => `<div class="ds-kv"><span>${l}:</span><div>${v}</div></div>`;
  const RFC_FIELDS = [{ name: 'jco.client.ashost', label: 'Application Server', sec: 't', when: f => f.lb !== 'true' }, { name: 'jco.client.sysnr', label: 'System Number', sec: 't', when: f => f.lb !== 'true' }, { name: 'jco.client.mshost', label: 'Message Server', sec: 't', when: f => f.lb === 'true' }, { name: 'jco.client.r3name', label: 'System ID', sec: 't', when: f => f.lb === 'true' }, { name: 'jco.client.group', label: 'Logon Group', sec: 't', when: f => f.lb === 'true' }, { name: 'jco.client.client', label: 'Client', sec: 't', req: 1 },
    { name: 'jco.destination.repository.user', label: 'Repository User', sec: 'r' }, { name: 'jco.destination.repository.passwd', label: 'Repository Password', sec: 'r', pw: 1 }, { name: 'jco.destination.pool_capacity', label: 'Pool Capacity', sec: 'p' }, { name: 'jco.destination.peak_limit', label: 'Peak Limit', sec: 'p' }];
  function detail(sa, d) {
    const authF = d.type === 'RFC' ? (d.auth === 'CONFIGURED_USER' ? [{ name: d.f.alias === 'true' ? 'jco.client.alias_user' : 'jco.client.user', label: d.f.alias === 'true' ? 'Alias User' : 'User' }, { name: 'jco.client.passwd', label: 'Password', pw: 1 }, { name: 'jco.client.lang', label: 'Logon Language' }] : []) : (AUTH[d.auth] || []);
    const authH = kv(d.type === 'RFC' ? 'Authorization Type' : 'Authentication', esc(d.auth)) + authF.map(x => x.info ? `<p class="small muted">${x.info}</p>` : x.chk ? `<ui5-checkbox text="${x.label}" ${d.f[x.name] === 'true' ? 'checked' : ''} disabled></ui5-checkbox>` : kv(x.label, x.pw ? (d.f[x.name] ? '<i>(hidden)</i>' : '<i class="muted">(empty)</i>') : show(d.f[x.name] || (x.sel ? x.sel[0] : '')))).join('');
    const main = kv('Name', esc(d.name)) + kv('Type', d.type) + kv('Description', show(d.desc)) + kv('Proxy Type', d.proxy) + (d.type === 'TCP' ? kv('Address', show(d.url)) : d.type !== 'MAIL' && d.type !== 'RFC' ? kv('URL', show(d.url)) : '') + (d.proxy === 'OnPremise' ? kv('Location ID', show(d.loc)) : '');
    const rfc = d.type === 'RFC' ? `<div class="ds-card"><h4>Target System Configuration</h4>${kv('Connection Type', d.f.lb === 'true' ? 'Load Balancing' : 'Direct Connection')}${RFC_FIELDS.filter(x => x.sec === 't' && (!x.when || x.when(d.f))).map(x => kv(x.label, show(d.f[x.name]))).join('')}</div>` : '';
    const trust = d.type === 'HTTP' && d.proxy !== 'OnPremise' ? `<ui5-checkbox text="Use default JDK truststore" ${d.f.jdk !== 'false' ? 'checked' : ''} disabled></ui5-checkbox>${d.f.jdk === 'false' ? kv('Trust Store Location', show(d.f.TrustStoreLocation)) : ''}` : '';
    const acts = `<ui5-button design="Emphasized" id="dsEdit" data-cb="${cb(() => { U.draft = { mode: 'edit', orig: d.name, d: JSON.parse(JSON.stringify(d)) }; go(H(sa, '~edit')); })}">Edit</ui5-button><ui5-button data-cb="${cb(() => exportDlg(sa, [d]))}">Export</ui5-button><ui5-button id="dsDup" data-cb="${cb(() => { const c = JSON.parse(JSON.stringify(d)); c.name = d.name + '_copy'; c.src = `Duplicate of ${d.name}`; U.draft = { mode: 'new', d: c }; go(H(sa, '~new')); })}">Duplicate</ui5-button><ui5-button id="dsDel" data-cb="${cb(() => confirmDlg('Delete Destination', `Delete the destination <b>${esc(d.name)}</b>? Applications that use it stop working. The change takes effect in up to five minutes.`, () => { sa.dests = sa.dests.filter(x => x !== d); save(); go(H(sa)); toast('Destination deleted'); }, 'Delete', true))}">Delete</ui5-button><ui5-button id="dsCheck" ${d.type !== 'HTTP' ? 'disabled' : ''} data-cb="${cb(() => checkConn(sa, d))}">Check Connection</ui5-button>`;
    return colHead(esc(d.name), acts, sa) + `<div class="mk-mb"><div class="ds-card"><h4>Destination Details</h4><div class="ds-sub">${esc(d.src)}</div><div class="ds-cols"><div><h5>Main Properties</h5>${main}${trust}</div><div><h5>${d.type === 'RFC' ? 'User Logon Properties' : 'Authentication'}</h5>${d.type === 'TCP' ? '<p class="small muted">TCP destinations have no authentication settings.</p>' : authH}</div></div></div>${rfc}
      <div class="ds-card"><h4>Additional Properties</h4>${d.props.length ? `<div class="ds-props">${d.props.map(p => `<span class="mono small">${esc(p.k)}</span><span class="mono small">${esc(p.v)}</span>`).join('')}</div>` : '<p class="small muted">No additional properties.</p>'}</div>
      <div class="ds-card" id="dsLabels"><h4>Labels</h4>${d.labels.length ? `<div class="ds-props">${d.labels.map(p => `<span class="mono small">${esc(p.k)}</span><span class="mono small">${esc(p.v)}</span>`).join('')}</div>` : '<p class="small muted">No labels.</p>'}</div>
      ${usedBy(sa, d)}</div>`;
  }
  function usedBy(sa, d) {
    const uses = [];
    d.props.forEach(p => { if (p.k === 'sap.processautomation.enabled' && p.v === 'true') uses.push('SAP Build Process Automation (Control Tower > Destinations)'); if (p.k === 'sap.applicationdevelopment.actions.enabled' && p.v === 'true') uses.push('SAP Build Actions'); if (p.k === 'BuildApps.Enabled' && p.v === 'true') uses.push('SAP Build Apps (BTP destination integrations)'); if (p.k === 'HTML5.DynamicDestination' && p.v === 'true') uses.push('Managed application router (dynamic destination)'); if (/^WebIDE/.test(p.k)) uses.push('SAP Business Application Studio'); });
    if (window.IS && IS.mcp && IS.mcp.inCell(d)) uses.push('SAP Integration Suite (Integration Cell: API artifacts and MCP servers)');
    return uses.length ? `<div class="ds-card"><h4>Consumed By</h4><ul class="small">${[...new Set(uses)].map(u => `<li>${u}</li>`).join('')}</ul></div>` : '';
  }
  const colHead = (title, acts, sa) => `<div class="mk-mh ds-mh"><div class="ds-mhrow"><h2>${title}</h2><span class="grow"></span>${acts}<span class="ds-sep"></span>${ib(U.full ? 'exit-full-screen' : 'full-screen', U.full ? 'Exit Full Screen' : 'Enter Full Screen', () => { U.full = !U.full; render(); })}${ib('decline', 'Close', () => { U.full = false; U.draft = null; go(H(sa)); })}</div></div>`;

  /* ---------- create / edit page ---------- */
  function editor(sa) {
    const dr = U.draft; if (!dr) return null; const d = dr.d; const f = d.f;
    const set = (k, v, rr) => { if (k.startsWith('f.')) f[k.slice(2)] = v; else d[k] = v; if (rr) render(); };
    const inp = (k, label, val, o = {}) => `<div class="ds-fld"><ui5-label ${o.req ? 'required' : ''} show-colon>${label}</ui5-label>${o.area ? `<ui5-textarea rows="4" value="${esc(val || '')}" data-inp="${cb(el => set(k, el.value))}"></ui5-textarea>` : `<div class="ds-row"><ui5-input data-k="${k}" ${o.pw ? 'type="Password"' : ''} value="${esc(val || '')}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${o.err ? `value-state="Negative"` : ''} data-inp="${cb(el => set(k, el.value))}">${o.err ? `<div slot="valueStateMessage">${esc(o.err)}</div>` : ''}</ui5-input>${o.pw ? `<ui5-checkbox text="Set empty" data-chg="${cb(el => set(k, el.checked ? '' : val, true))}"></ui5-checkbox>` : ''}</div>`}</div>`;
    const sel = (k, label, val, opts, o = {}) => `<div class="ds-fld"><ui5-label ${o.req ? 'required' : ''} show-colon>${label}</ui5-label><ui5-select data-k="${k}" data-chg="${cb(el => { set(k, el.selectedOption.value, true); })}">${o.ph && !val ? `<ui5-option value="" selected>${o.ph}</ui5-option>` : ''}${opts.map(x => `<ui5-option value="${esc(x)}" ${x === val ? 'selected' : ''}>${esc(x)}</ui5-option>`).join('')}</ui5-select></div>`;
    const err = dr.err || {};
    const main = inp('name', 'Name', d.name, { req: 1, err: err.name }) + sel('type', 'Type', d.type, TYPES, { req: 1 }) + inp('desc', 'Description', d.desc, { area: 1 }) + sel('proxy', 'Proxy Type', d.proxy, PROXIES[d.type], { req: 1 })
      + (d.type === 'TCP' ? inp('url', 'Address', d.url, { req: 1, ph: 'host:port', err: err.url }) : d.type === 'MAIL' || d.type === 'RFC' ? '' : inp('url', 'URL', d.url, { req: 1, ph: d.type === 'LDAP' ? 'ldap://host:389' : 'https://', err: err.url }))
      + (d.proxy === 'OnPremise' ? inp('loc', 'Location ID', d.loc, { ph: 'Only if more than one Cloud Connector is connected' }) : '')
      + (d.type === 'HTTP' && d.proxy !== 'OnPremise' ? `<ui5-checkbox text="Use default JDK truststore" ${f.jdk !== 'false' ? 'checked' : ''} data-chg="${cb(el => set('f.jdk', el.checked ? 'true' : 'false', true))}"></ui5-checkbox>${f.jdk === 'false' ? sel('f.TrustStoreLocation', 'Trust Store Location', f.TrustStoreLocation, certs(sa).map(c => c.file), { ph: '<Trust Store>' }) : ''}` : '');
    let auth = '';
    if (d.type === 'RFC') {
      if (!RFC_AUTH[d.auth]) d.auth = 'CONFIGURED_USER';
      auth = sel('auth', 'Authorization Type', d.auth, d.proxy === 'OnPremise' ? Object.keys(RFC_AUTH) : ['CONFIGURED_USER'], { req: 1 })
        + (d.auth === 'CONFIGURED_USER' ? `<ui5-checkbox text="Use Alias User instead of User" ${f.alias === 'true' ? 'checked' : ''} data-chg="${cb(el => set('f.alias', el.checked ? 'true' : 'false', true))}"></ui5-checkbox>` + inp(f.alias === 'true' ? 'f.jco.client.alias_user' : 'f.jco.client.user', f.alias === 'true' ? 'Alias User' : 'User', f[f.alias === 'true' ? 'jco.client.alias_user' : 'jco.client.user'], { req: 1 }) + inp('f.jco.client.passwd', 'Password', f['jco.client.passwd'], { pw: 1, req: 1 }) + inp('f.jco.client.lang', 'Logon Language', f['jco.client.lang'], { ph: 'EN' }) : `<p class="small muted">${d.auth === 'PrincipalPropagation' ? 'The logged-on user is propagated to the ABAP system through the Cloud Connector.' : 'A technical user is propagated with an OAuth token issued for the application.'}</p>`);
    } else if (d.type !== 'TCP') {
      const al = authList(d); if (!al.includes(d.auth)) d.auth = al[0];
      auth = sel('auth', 'Authentication', d.auth, al, { req: 1 }) + (AUTH[d.auth] || []).map(x => x.info ? `<ui5-message-strip design="Information" hide-close-button>${x.info}</ui5-message-strip>` : x.chk ? `<ui5-checkbox text="${x.label}" ${f[x.name] === 'true' ? 'checked' : ''} data-chg="${cb(el => set('f.' + x.name, el.checked ? 'true' : 'false'))}"></ui5-checkbox>` : x.cert ? sel('f.' + x.name, x.label, f[x.name], certs(sa).map(c => c.file), { req: 1, ph: certs(sa).length ? '<Key Store>' : 'No certificates: upload one under Destination Certificates' }) : x.sel ? sel('f.' + x.name, x.label, f[x.name] || x.sel[0], x.sel) : inp('f.' + x.name, x.label, f[x.name] ?? x.def, { req: x.req, pw: x.pw, err: err['f.' + x.name] })).join('');
    } else auth = '<p class="small muted">TCP destinations have no authentication settings. The Cloud Connector or the target handles security.</p>';
    const rfcSec = d.type !== 'RFC' ? '' : `<div class="ds-card"><h4>Target System Configuration</h4><ui5-segmented-button data-chg="${cb(el => set('f.lb', el.selectedItems[0]?.dataset.v || 'false', true))}"><ui5-segmented-button-item data-v="false" ${f.lb !== 'true' ? 'selected' : ''}>Direct Connection</ui5-segmented-button-item><ui5-segmented-button-item data-v="true" ${f.lb === 'true' ? 'selected' : ''}>Load Balancing</ui5-segmented-button-item></ui5-segmented-button><div class="ds-cols">${['t'].map(() => RFC_FIELDS.filter(x => x.sec === 't' && (!x.when || x.when(f))).map(x => inp('f.' + x.name, x.label, f[x.name], { req: x.req || !!x.when, ph: x.name.split('.').pop() })).join('')).join('')}</div></div>
      <div class="ds-card"><h4>Repository Configuration <span class="small muted">(optional)</span></h4><div class="ds-cols">${RFC_FIELDS.filter(x => x.sec === 'r').map(x => inp('f.' + x.name, x.label, f[x.name], { pw: x.pw })).join('')}</div></div>
      <div class="ds-card"><h4>Pooling Configuration <span class="small muted">(optional)</span></h4><div class="ds-cols">${RFC_FIELDS.filter(x => x.sec === 'p').map(x => inp('f.' + x.name, x.label, f[x.name], { ph: x.name === 'jco.destination.pool_capacity' ? '1' : '10' })).join('')}</div></div>`;
    const keys = PROP_KEYS[d.type] || [];
    const props = `<div class="ds-card"><h4>Additional Properties</h4>${d.props.map((p, n) => `<div class="ds-prow"><div class="ds-fld"><ui5-label show-colon>Key</ui5-label><ui5-combobox value="${esc(p.k)}" data-pk="${n}" data-inp="${cb(el => { p.k = el.value; })}" data-chg="${cb(el => { p.k = el.value; })}">${keys.map(k => `<ui5-cb-item text="${esc(k)}"></ui5-cb-item>`).join('')}</ui5-combobox></div><div class="ds-fld"><ui5-label show-colon>Value</ui5-label><ui5-input value="${esc(p.v)}" data-pv="${n}" data-inp="${cb(el => { p.v = el.value; })}"></ui5-input></div>${ib('delete', 'Delete Property', () => { d.props.splice(n, 1); render(); })}</div>`).join('')}${err.props ? `<ui5-message-strip design="Negative" hide-close-button>${esc(err.props)}</ui5-message-strip>` : ''}<ui5-button id="dsAddProp" data-cb="${cb(() => { d.props.push({ k: '', v: '' }); render(); })}">Add Property</ui5-button></div>`;
    const labels = `<div class="ds-card"><h4>Labels</h4>${d.labels.map((p, n) => `<div class="ds-prow"><div class="ds-fld"><ui5-label show-colon>Key</ui5-label><ui5-combobox value="${esc(p.k)}" data-lk="${n}" data-inp="${cb(el => { p.k = el.value; })}" data-chg="${cb(el => { p.k = el.value; })}">${LABEL_KEYS.map(k => `<ui5-cb-item text="${esc(k)}"></ui5-cb-item>`).join('')}</ui5-combobox></div><div class="ds-fld"><ui5-label show-colon>Value</ui5-label><ui5-input value="${esc(p.v)}" data-lv="${n}" data-inp="${cb(el => { p.v = el.value; })}"></ui5-input></div>${ib('delete', 'Delete Label', () => { d.labels.splice(n, 1); render(); })}</div>`).join('')}${err.labels ? `<ui5-message-strip design="Negative" hide-close-button>${esc(err.labels)}</ui5-message-strip>` : ''}<ui5-button id="dsAddLabel" data-cb="${cb(() => { d.labels.push({ k: '', v: '' }); render(); })}">Add Label</ui5-button></div>`;
    const title = dr.mode === 'edit' ? `Edit Destination: ${esc(dr.orig)}` : 'Create Destination';
    return colHead(title, '', sa) + `<div class="mk-mb ds-edit"><div class="ds-card"><h4>Destination Details</h4><div class="ds-sub">${esc(d.src)}</div><div class="ds-cols"><div><h5>Main Properties</h5>${main}</div><div><h5>${d.type === 'RFC' ? 'User Logon Properties' : 'Authentication'}</h5>${auth}</div></div></div>${rfcSec}${props}${labels}</div>
      <div class="ds-foot"><ui5-button design="Emphasized" id="dsSave" data-cb="${cb(() => saveDraft(sa))}">${dr.mode === 'edit' ? 'Save' : 'Create'}</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.draft = null; U.full = false; go(dr.mode === 'edit' ? H(sa, encodeURIComponent(dr.orig)) : H(sa)); })}">Discard</ui5-button></div>`;
  }
  function saveDraft(sa) {
    const dr = U.draft, d = dr.d, e = {};
    if (!d.name) e.name = 'Enter a name'; else if (!/^[A-Za-z0-9_-]{1,200}$/.test(d.name)) e.name = 'Use only letters, numbers, underscores and dashes (max. 200 characters)'; else if (list0(sa).some(x => x.name === d.name && (dr.mode !== 'edit' || x.name !== dr.orig))) e.name = 'A destination with this name already exists';
    if (d.type === 'HTTP' && !/^https?:\/\/\S+$/.test(d.url)) e.url = 'Enter a URL starting with http:// or https://';
    if (d.type === 'LDAP' && !/^ldaps?:\/\/\S+$/.test(d.url)) e.url = 'Enter an LDAP URL, for example ldap://host:389';
    if (d.type === 'TCP' && !/^[\w.-]+:\d+$/.test(d.url)) e.url = 'Enter the address as host:port';
    if (d.type !== 'RFC' && d.type !== 'TCP') (AUTH[d.auth] || []).filter(x => x.req && !x.cert && !x.sel).forEach(x => { if (!d.f[x.name] && !x.def) e['f.' + x.name] = 'Enter a value'; else if (!d.f[x.name] && x.def) d.f[x.name] = x.def; });
    if (d.type === 'MAIL') { if (d.props.some(p => p.k && !p.k.startsWith('mail.'))) e.props = 'Each key of an additional property of a MAIL destination must start with "mail."'; else if (!d.props.some(p => /^mail\.(smtp|imap4|pop3)\.host$/.test(p.k) && p.v)) e.props = 'Add mail.smtp.host, mail.imap4.host or mail.pop3.host with the address of the mail server'; }
    if (d.props.some((p, i) => p.k && d.props.findIndex(q => q.k === p.k) !== i)) e.props = 'Each property key can be used only once';
    d.props = d.props.filter(p => p.k || p.v); d.labels = d.labels.filter(p => p.k || p.v); if (d.labels.some((p, i) => !p.k || d.labels.findIndex(q => q.k === p.k) !== i)) e.labels = 'Every label needs a key, and each key can be used only once';
    if (Object.keys(e).length) { dr.err = e; render(); toast('Check the highlighted fields'); return; }
    delete dr.err; const o = JSON.parse(JSON.stringify(d));
    if (dr.mode === 'edit') { const i = sa.dests.findIndex(x => x.name === dr.orig); sa.dests[i] = o; } else sa.dests.push(o);
    U.draft = null; U.full = false; save(); go(H(sa, encodeURIComponent(o.name))); toast(dr.mode === 'edit' ? 'Destination saved. Changes take effect in up to five minutes.' : 'Destination created');
  }

  /* ---------- Destination from Service Instance (wizard in the column) ---------- */
  const SUPPORTED = i => { const k = C.keyJson(i.svc, sa0()); return !!(k.clientid && (k.uri || k.serviceurls)); };
  let sa0 = () => null;
  function svcWizard(sa) {
    const w = U.svcw = U.svcw || { step: 1, q: '', env: 'All Environments', inst: null, key: null, name: '', desc: '' };
    sa0 = () => sa;
    const insts = sa.insts.filter(i => (w.env === 'All Environments' || (w.env === 'Cloud Foundry' ? i.env !== 'Kyma' && i.env !== 'Other' : i.env === w.env)) && (!w.q || (i.name + ' ' + svc(i.svc).name).toLowerCase().includes(w.q.toLowerCase())));
    const inst = sa.insts.find(i => i.id === w.inst);
    const steps = ['Choose Service Instance', 'Choose Service Key', 'Destination Details', 'Review'];
    const bar = `<div class="ds-steps">${steps.map((s, n) => `<div class="${w.step === n + 1 ? 'on' : w.step > n + 1 ? 'done' : ''}"><b>${n + 1}</b><span>${s}</span></div>`).join('<i></i>')}</div>`;
    let body = '';
    const nav = (back, next, nextOk = true, label = 'Next') => `<div class="ds-foot">${back ? `<ui5-button data-cb="${cb(() => { w.step--; render(); })}">Previous</ui5-button>` : ''}<ui5-button design="Emphasized" id="dsNext" ${nextOk ? '' : 'disabled'} data-cb="${cb(next)}">${label}</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.svcw = null; go(H(sa)); })}">Cancel</ui5-button></div>`;
    if (w.step === 1) body = `<div class="ds-card"><h3>1. Choose Service Instance</h3><p class="small">Select the target service instance based on which the destination will be created</p><div class="is-sh"><span class="grow"></span><ui5-input placeholder="Search" value="${esc(w.q)}" data-chg="${cb(el => { w.q = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-select data-chg="${cb(el => { w.env = el.selectedOption.value; render(); })}">${['All Environments', 'Cloud Foundry', 'Kyma', 'Other'].map(x => `<ui5-option ${x === w.env ? 'selected' : ''} value="${x}">${x}</ui5-option>`).join('')}</ui5-select></div>
        <table class="is-tbl"><tr><th></th><th>Name</th><th>Service</th><th>Plan</th></tr>${insts.map(i => { const okI = SUPPORTED(i); return `<tr class="${w.inst === i.id ? 'on' : ''} ${okI ? '' : 'muted'}" data-inst="${esc(i.name)}"><td><ui5-radio-button name="dsInst" ${w.inst === i.id ? 'checked' : ''} ${okI ? '' : 'disabled'} data-cb="${cb(() => { w.inst = i.id; w.key = null; w.name = i.name.replace(/[^A-Za-z0-9_-]/g, '_'); render(); })}"></ui5-radio-button></td><td>${esc(i.name)}${okI ? '' : ' <span class="small">(not supported by the template)</span>'}</td><td>${esc(svc(i.svc).name)}</td><td>${esc(i.plan)}</td></tr>`; }).join('') || '<tr><td colspan="4" class="is-empty">No service instances in this subaccount.</td></tr>'}</table></div>` + nav(false, () => { w.step = 2; render(); }, !!inst);
    else if (w.step === 2) body = `<div class="ds-card"><h3>2. Choose Service Key</h3><p class="small">The destination reads the credentials from a service key of <b>${esc(inst.name)}</b>. If you delete the key or the instance later, the destination stops working.</p><table class="is-tbl"><tr><th></th><th>Service Key</th><th>Created On</th></tr>${inst.keys.map(k => `<tr data-key="${esc(k.name)}"><td><ui5-radio-button name="dsKey" ${w.key === k.name ? 'checked' : ''} data-cb="${cb(() => { w.key = k.name; render(); })}"></ui5-radio-button></td><td>${esc(k.name)}</td><td>${fmtDate(k.created)}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">This instance has no service keys yet.</td></tr>'}</table><ui5-button id="dsGenKey" data-cb="${cb(() => { const n = `${inst.name}-dest-key`; if (!inst.keys.some(k => k.name === n)) inst.keys.push({ name: n, created: now(), json: C.keyJson(inst.svc, sa, inst) }); w.key = n; save(); render(); })}">Generate New Service Key</ui5-button></div>` + nav(true, () => { w.step = 3; render(); }, !!w.key);
    else if (w.step === 3) body = `<div class="ds-card"><h3>3. Destination Details</h3><div class="ds-fld"><ui5-label required show-colon>Name</ui5-label><ui5-input id="dsSvcName" value="${esc(w.name)}" data-inp="${cb(el => { w.name = el.value; })}"></ui5-input></div><div class="ds-fld"><ui5-label show-colon>Description</ui5-label><ui5-input value="${esc(w.desc)}" data-inp="${cb(el => { w.desc = el.value; })}"></ui5-input></div><p class="small muted">URL, authentication (OAuth2ClientCredentials), client ID, client secret and token service URL are taken from the service key.</p></div>` + nav(true, () => { if (!/^[A-Za-z0-9_-]{1,200}$/.test(w.name)) return toast('Use only letters, numbers, underscores and dashes in the name'); if (list0(sa).some(x => x.name === w.name)) return toast('A destination with this name already exists'); w.step = 4; render(); });
    else { const k = (inst.keys.find(x => x.name === w.key) || {}).json || C.keyJson(inst.svc, sa, inst); const url = k.uri || (k.serviceurls && Object.values(k.serviceurls)[0]) || '';
      const d = norm({ name: w.name, type: 'HTTP', desc: w.desc, url, proxy: 'Internet', auth: 'OAuth2ClientCredentials', src: `Destination to service instance ${inst.name}`, f: { clientId: k.clientid, clientSecret: k.clientsecret, tokenServiceURLType: 'Dedicated', tokenServiceURL: (k.url || '') + '/oauth/token' }, props: [{ k: 'sap.cloud.service.instance', v: inst.name }, { k: 'sap.cloud.service.key', v: w.key }] });
      body = `<div class="ds-card"><h3>4. Review</h3><div class="ds-cols"><div>${kv('Service Instance', esc(inst.name))}${kv('Service', esc(svc(inst.svc).name))}${kv('Service Key', esc(w.key))}${kv('Name', esc(d.name))}${kv('Description', show(d.desc))}</div><div>${kv('URL', esc(d.url))}${kv('Authentication', d.auth)}${kv('Client ID', esc(d.f.clientId))}${kv('Token Service URL', esc(d.f.tokenServiceURL))}</div></div></div>` + nav(true, () => { sa.dests.push(d); U.svcw = null; save(); go(H(sa, encodeURIComponent(d.name))); toast('Destination created'); }, true, 'Create'); }
    return colHead('Destination from Service Instance', '', sa) + `<div class="mk-mb">${bar}${body}</div>`;
  }

  /* ---------- Create New Destination dialog and import ---------- */
  function createDlg(sa) {
    let pick = 'scratch';
    const opts = [['scratch', 'From Scratch', 'New destination from scratch', 'add-document', 'Configure every property yourself. Needs knowledge of the target system, but supports all destination types.'], ['file', 'From File', 'Import an already configured destination', 'upload', 'Upload a JSON, YAML or .properties file exported from a destinations editor.'], ['svc', 'Service Instance', 'Destination to a service instance', 'puzzle', 'For subscription-based scenarios: point a destination to one of your service instances. Only HTTP, subaccount level.']];
    const pickCb = cb(el => { pick = el.dataset.opt; el.parentNode.querySelectorAll('.ds-opt').forEach(x => x.classList.toggle('on', x === el)); });
    form({ title: 'Create New Destination', size: 'sm', fields: [{ name: 'h', type: 'html', html: `<div class="ds-pick">${opts.map(([k, t, s, ic, tip]) => `<div class="ds-opt ${k === pick ? 'on' : ''}" data-opt="${k}" data-cb="${pickCb}"><span class="ds-oi"><ui5-icon name="${ic}"></ui5-icon></span><div><b>${t}</b><div class="small">${s}</div></div><span class="grow"></span><ui5-icon name="hint" class="ds-tip" title="${esc(tip)}"></ui5-icon></div>`).join('')}</div>` }], submit: 'Create',
      onSubmit: () => { setTimeout(() => {
        if (pick === 'scratch') { U.draft = { mode: 'new', d: norm({ name: '', type: 'HTTP', proxy: 'Internet', auth: 'NoAuthentication', f: { jdk: 'true' }, props: [] }) }; go(H(sa, '~new')); }
        else if (pick === 'file') importDlg(sa); else { U.svcw = null; go(H(sa, '~svc')); } }, 60); } });
  }
  function importDlg(sa) {
    form({ title: 'Import Destination', size: 'sm', fields: [{ name: 'file', label: 'Destination File', type: 'file', req: true, accept: '.json,.yaml,.yml,.properties,.txt,*', hint: 'A destination exported as JSON or .properties (Name=..., Type=..., URL=...).' }], submit: 'Upload',
      onSubmit: v => { let o; const t = String(v.file || '').trim();
        try { o = t.startsWith('{') || t.startsWith('[') ? JSON.parse(t) : t.split('\n').some(l => /^\s*\w[\w.-]*\s*:\s/.test(l)) && !t.includes('=') ? Object.fromEntries(t.split('\n').filter(l => l.includes(':')).map(l => [l.split(':')[0].trim(), l.split(':').slice(1).join(':').trim().replace(/^['"]|['"]$/g, '')])) : parseProps(t); } catch (e) { return 'The file could not be read: ' + e.message; }
        if (Array.isArray(o)) o = o[0]; if (o && o.destinationConfiguration) o = o.destinationConfiguration; if (o && o.destination && typeof o.destination === 'object') o = o.destination; if (!o || !o.Name) return 'The file does not contain a destination (property "Name" is missing).';
        const d = fromFlat(o); d.src = `Imported from ${v.file__name || 'file'}`; U.draft = { mode: 'new', d }; setTimeout(() => go(H(sa, '~new')), 50); } });
  }

  /* ---------- list ---------- */
  function listCol(sa, sel, narrow) {
    const all = list0(sa); const q = U.q.toLowerCase();
    let list = all.filter(d => (!q || (d.name + ' ' + d.desc + ' ' + d.url).toLowerCase().includes(q)) && (!U.ftype.length || U.ftype.includes(d.type)) && (!U.fproxy.length || U.fproxy.includes(d.proxy)));
    list.sort((a, b) => U.sort * a.name.localeCompare(b.name));
    const pages = Math.max(1, Math.ceil(list.length / U.per)); if (U.page > pages) U.page = pages; const shown = list.slice((U.page - 1) * U.per, U.page * U.per);
    const draftRow = U.draft && U.draft.mode === 'new' ? `<tr class="on"><td><i>${esc(U.draft.d.name || 'Unnamed')}</i> <ui5-tag design="Information" hide-state-icon>Draft</ui5-tag></td><td>${U.draft.d.type}</td><td>${U.draft.d.proxy}</td>${narrow ? '' : '<td></td>'}</tr>` : '';
    const filtered = U.q || U.ftype.length || U.fproxy.length;
    return head(`Subaccount: ${esc(sa.name)} - Destinations`, '', filtered ? `Filtered: ${list.length} of ${all.length}` : `All: ${all.length}`)
      + `<div class="mk-card ds-list"><div class="ds-tb"><ui5-input id="dsSearch" placeholder="Search" value="${esc(U.q)}" show-clear-icon data-chg="${cb(el => { U.q = el.value; U.page = 1; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><span class="grow"></span><ui5-button design="Emphasized" id="dsCreate" data-cb="${cb(() => createDlg(sa))}">Create</ui5-button><span class="ds-sep"></span>
        ${ib('multi-select', U.bulk ? 'Turn off bulk actions' : 'Turn on bulk actions', () => { U.bulk = !U.bulk; U.sel = []; render(); }, `id="dsBulk" ${U.bulk ? 'class="on"' : ''}`)}<ui5-button design="Transparent" id="dsExport" ${U.bulk && U.sel.length ? '' : 'disabled'} data-cb="${cb(() => exportDlg(sa, all.filter(d => U.sel.includes(d.name))))}">Export</ui5-button>${U.bulk ? `<ui5-button design="Transparent" ${U.sel.length ? '' : 'disabled'} data-cb="${cb(() => confirmDlg('Delete Destinations', `Delete ${U.sel.length} destination(s)?`, () => { sa.dests = sa.dests.filter(d => !U.sel.includes(d.name)); U.sel = []; commit('Destinations deleted'); }, 'Delete', true))}">Delete</ui5-button>` : ''}<span class="ds-sep"></span>
        ${ib(U.sort > 0 ? 'sort-ascending' : 'sort-descending', 'Sort', () => { U.sort = -U.sort; render(); })}${ib('filter', 'Filter', () => filterDlg(sa), `id="dsFilter" ${U.ftype.length || U.fproxy.length ? 'class="on"' : ''}`)}</div>
      <table class="is-tbl ds-tbl"><tr>${U.bulk ? `<th><ui5-checkbox ${shown.length && shown.every(d => U.sel.includes(d.name)) ? 'checked' : ''} data-chg="${cb(el => { U.sel = el.checked ? shown.map(d => d.name) : []; render(); })}"></ui5-checkbox></th>` : ''}<th>Name</th><th>Type</th><th>Proxy Type</th>${narrow ? '' : '<th>Description</th>'}</tr>${draftRow}
      ${shown.map(d => `<tr data-row="${esc(d.name)}" class="${sel === d.name ? 'on' : ''}">${U.bulk ? `<td><ui5-checkbox ${U.sel.includes(d.name) ? 'checked' : ''} data-chg="${cb(el => { U.sel = el.checked ? [...U.sel, d.name] : U.sel.filter(x => x !== d.name); render(); })}"></ui5-checkbox></td>` : ''}<td><b>${esc(d.name)}</b></td><td>${d.type}</td><td>${d.proxy}</td>${narrow ? '' : `<td class="small">${esc(d.desc)}</td>`}</tr>`).join('') || (draftRow ? '' : `<tr><td colspan="5" class="is-empty">${all.length ? 'No destinations match the search or filter.' : "No destinations. Choose 'Create' to add one."}</td></tr>`)}</table>
      <div class="ds-pager"><span class="small">Results per page:</span><ui5-select id="dsPer" data-chg="${cb(el => { U.per = +el.selectedOption.value; U.page = 1; render(); })}">${[10, 20, 50, 100].map(n => `<ui5-option value="${n}" ${U.per === n ? 'selected' : ''}>${n}</ui5-option>`).join('')}</ui5-select><span class="grow"></span>${Array.from({ length: pages }, (_, i) => `<ui5-button design="${U.page === i + 1 ? 'Emphasized' : 'Transparent'}" data-cb="${cb(() => { U.page = i + 1; render(); })}">${i + 1}</ui5-button>`).join('')}<span class="grow"></span><span class="small">${list.length} Result${list.length === 1 ? '' : 's'}</span></div></div>`;
  }
  function filterDlg(sa) {
    form({ title: 'Filter Destinations', size: 'sm', fields: [{ name: 'types', label: 'Type', type: 'checks', value: U.ftype.slice(), options: TYPES }, { name: 'proxies', label: 'Proxy Type', type: 'checks', value: U.fproxy.slice(), options: ['Internet', 'OnPremise', 'PrivateLink'] }], submit: 'Apply',
      onSubmit: v => { U.ftype = v.types || []; U.fproxy = v.proxies || []; U.page = 1; render(); } });
  }

  C.SAP.destinations = (sa, extra) => {
    list0(sa); const key = extra ? decodeURIComponent(extra) : '';
    let col = null;
    if (key === '~new' || key === '~edit') { col = editor(sa); if (!col) { setTimeout(() => go(H(sa)), 0); } }
    else if (key === '~svc') { U.draft = null; col = svcWizard(sa); }
    else if (key) { U.draft = null; const d = byName(sa, key); if (d) col = detail(sa, d); else setTimeout(() => go(H(sa)), 0); }
    if (!col) { U.full = false; if (!key) U.draft = null; return { cls: 'mk-pg', html: learn('A <b>destination</b> stores where a system is (URL or address) and how to log on to it. Apps, SAP Build, Joule and integration flows call systems by destination name. Since November 2025 this is the only Destinations editor in the cockpit (the old one was removed).', 'docs') + listCol(sa, '', false), after: () => rowClicks(sa) }; }
    const html = `<div class="mk-fcl is-fcl ds-fcl ${U.full ? 'full' : ''}">${U.full ? '' : `<div class="is-begin ds-begin">${listCol(sa, key, true)}</div>`}<div class="mk-mid">${col}</div></div>`;
    return { cls: 'mk-pg mk-fclpg', full: true, html, after: () => rowClicks(sa) };
  };
  function rowClicks(sa) { $$('.ds-tbl tr[data-row]').forEach(tr => tr.addEventListener('click', e => { if (e.target.closest('ui5-checkbox,ui5-button')) return; U.draft = null; go(H(sa, encodeURIComponent(tr.dataset.row))); })); }
  C.dsCheck = checkConn;
})();
