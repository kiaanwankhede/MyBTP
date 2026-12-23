/* BTP Cockpit: subaccount Security > Trust Configuration (identity providers for business users).
   From SAP Help (Trust and Federation with Identity Providers: Establish Trust and Federation ... with SAP Cloud Identity
   Services (OIDC), Establish Trust ... Using Any SAML Identity Provider, Using Multiple Identity Providers, Hide/Display
   Logon Link, Rename the Logon Link Text, Default Identity Provider, Deactivate the Default Identity Provider, Switch Off
   Automatic Creation of Shadow Users, Refresh for Trusted Identity Providers, Safely Switch to Another OIDC Identity
   Provider) and real screenshots (SAP Help "Finding the Origin Key in the Cockpit"; MyNotes sa-trust-configuration.png and
   sap-joule t29-01-trust-configuration.png): header with Establish Trust, info strip and search; table with New SAML Trust
   Configuration and Download SAML Metadata; columns Status, Name, Description, Origin Key, Available for User Logon,
   SAP BTP Cockpit, SAP BTP CLI, Protocol, Actions; groups Default and Custom Identity Provider for Applications. */
'use strict';
(function () {
  const C = window.Cockpit;
  const U = C.trUI = C.trUI || { q: '', edit: null };
  const H = (sa, p = '') => C.saH(sa, 'trust' + (p ? '/' + p : ''));
  const ORIGIN_RE = /^[A-Za-z0-9._-]{1,36}$/;
  const tenants = () => (S.ga.systems || []).filter(s => s.type === 'SAP Cloud Identity Services').map(s => ({ host: (s.url || s.name).replace(/^https:\/\//, ''), name: s.name }));
  const IAS_APPS = { 'sap-build-apps': 'SAP Build Apps', 'build-workzone-standard': 'SAP Build Work Zone, standard edition', 'process-automation': 'SAP Build Process Automation', joule: 'Joule' };

  function list(sa) {
    sa.trust = sa.trust || [];
    if (!sa.trust.some(t => t.origin === 'sap.default')) sa.trust.unshift({ name: 'Default identity provider', origin: 'sap.default', protocol: 'OpenID Connect', status: 'Active', logon: true, shadow: true });
    if (!sa.trustSeeded) { sa.trustSeeded = true;
      if (sa.id === 'sa-build' && !sa.trust.some(t => t.origin !== 'sap.default')) sa.trust.push({ name: 'acme.accounts.example.com', desc: 'Business users of Acme (SAP Cloud Identity Services)', origin: 'sap.custom', protocol: 'OpenID Connect', status: 'Active', logon: true, shadow: true, cli: false, link: '', tenant: 'acme.accounts.example.com', domain: 'acme.accounts.example.com', created: Date.now() - 40 * 864e5 }); }
    sa.trust.forEach(t => { if (t.origin === 'sap.default') { t.desc = t.desc || 'Default identity provider'; if (t.cli === undefined) t.cli = false; } if (t.logon === undefined) t.logon = true; if (t.shadow === undefined) t.shadow = true; });
    return sa.trust;
  }
  C.trustList = list;
  const custom = sa => list(sa).filter(t => t.origin !== 'sap.default');
  const oidcIas = sa => custom(sa).find(t => t.protocol === 'OpenID Connect' && t.status === 'Active');

  /* ---------- Establish Trust (OIDC with SAP Cloud Identity Services) ---------- */
  function establish(sa) {
    const tn = tenants(); const used = new Set(list(sa).map(t => t.origin));
    const defOrigin = used.has('sap.custom') ? `${slug(sa.subdomain)}-ias` : 'sap.custom';
    form({ title: 'Configure Tenant', size: 'wide', submit: 'Finish', steps: [
      { title: 'Choose Tenant', fields: [{ name: 'tenant', label: 'Tenant', type: 'radio', req: true, options: tn.map(t => ({ v: t.host, l: t.host, d: `${t.name} · Type: Productive · Data center: Europe (Frankfurt)` })),
        hint: tn.length ? 'The SAP Cloud Identity Services tenants associated with your customer ID.' : 'No SAP Cloud Identity Services tenant is associated with your customer ID. Get a tenant first (System Landscape > Systems, or subscribe to Cloud Identity Services).' }] },
      { title: 'Configure Main Information', fields: [{ name: 'name', label: 'Name', req: true, value: v => v.tenant || (tn[0] || {}).host || '' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
        { name: 'origin', label: 'Origin Key', req: true, value: defOrigin, hint: 'At most 36 characters: a-z, A-Z, 0-9, hyphen, underscore and period. Users and role collection mappings refer to this key.', validate: x => !ORIGIN_RE.test(x) ? 'Use at most 36 characters: letters, digits, - _ .' : used.has(x) ? 'This origin key is already used in the subaccount' : '' }] },
      { title: 'Configure Domain', fields: [{ name: 'domain', label: 'Domain', type: 'select', placeholder: false, options: v => ['Default', v.tenant || 'acme.accounts.example.com'], value: 'Default', hint: 'The domain configured with the SAP Cloud Identity Services tenant. Default uses the tenant\'s default domain (accounts.ondemand.com).' }] },
      { title: 'Configure Parameters', fields: [{ name: 'logon', label: 'Available for User Logon', type: 'switch', value: true }, { name: 'link', label: 'Link Text for User Logon', hint: 'Shown on the logon page when more than one identity provider is available.' },
        { name: 'shadow', label: 'Create Shadow Users on User Logon', type: 'switch', value: true, hint: 'If unsure, keep it on. Without a shadow user, logon fails until an administrator creates the user.' },
        { name: 'cli', label: 'Default for Noninteractive Logon', type: 'switch', value: false, hint: 'Only for logon to a command line interface. Switching it on makes this identity provider the default for noninteractive logon.' }] },
      { title: 'Review', review: true }],
    onSubmit: v => {
      if (!v.tenant) return 'Choose a tenant';
      if (custom(sa).some(t => t.tenant === v.tenant && t.protocol === 'SAML 2.0')) return 'There is already a SAML trust configuration for this tenant. Migrate it to OpenID Connect instead of adding a second one.';
      if (v.cli) list(sa).forEach(t => { t.cli = false; });
      sa.trust.push({ name: v.name, desc: v.desc, origin: v.origin, protocol: 'OpenID Connect', status: 'Active', logon: v.logon, shadow: v.shadow, cli: v.cli, link: v.link, tenant: v.tenant, domain: v.domain === 'Default' ? `${v.tenant.split('.')[0]}.accounts.ondemand.com` : v.domain, created: Date.now() });
      commit(`Trust established. SAP Cloud Identity Services now has an application "SAP BTP subaccount ${sa.name}".`);
    } });
  }

  /* ---------- New SAML Trust Configuration ---------- */
  const sampleMeta = host => `<?xml version="1.0" encoding="UTF-8"?>
<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" entityID="https://${host}">
  <md:IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <md:KeyDescriptor use="signing"><ds:KeyInfo><ds:X509Data><ds:X509Certificate>MIIDdummyCertificateForLearning${uid()}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor>
    <md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>
    <md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://${host}/saml2/idp/sso"/>
    <md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="https://${host}/saml2/idp/sso"/>
    <md:SingleLogoutService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://${host}/saml2/idp/slo"/>
    <md:SingleLogoutService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="https://${host}/saml2/idp/slo"/>
  </md:IDPSSODescriptor>
</md:EntityDescriptor>`;
  function parseMeta(xml) {
    try {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      if (doc.querySelector('parsererror')) return { err: 'The metadata is not valid XML.' };
      const ed = doc.getElementsByTagNameNS('*', 'EntityDescriptor')[0]; if (!ed) return { err: 'No EntityDescriptor found. Paste the SAML 2.0 metadata of your identity provider.' };
      const idp = ed.getElementsByTagNameNS('*', 'IDPSSODescriptor')[0]; if (!idp) return { err: 'The metadata contains no IDPSSODescriptor: it is not identity provider metadata.' };
      const ent = ed.getAttribute('entityID') || ''; const host = (() => { try { return new URL(ent).host; } catch (e) { return ent; } })();
      const svc = tag => [...idp.getElementsByTagNameNS('*', tag)].map(e => ({ binding: (e.getAttribute('Binding') || '').split(':').pop(), url: e.getAttribute('Location') }));
      return { entity: ent, host, subject: `CN=${host}`, issuer: `CN=${host}`, sso: svc('SingleSignOnService'), slo: svc('SingleLogoutService'), cert: ((idp.getElementsByTagNameNS('*', 'X509Certificate')[0] || {}).textContent || '').replace(/-----[A-Z ]+-----|\s/g, '') };
    } catch (e) { return { err: 'The metadata could not be parsed.' }; }
  }
  C.parseMeta = parseMeta;
  function newSaml(sa) {
    const used = new Set(list(sa).map(t => t.origin)); let parsed = null;
    const f = form({ title: 'New SAML Trust Configuration', size: 'wide', submit: 'Add SAML Trust', fields: [
      { name: 'meta', label: 'Metadata', type: 'textarea', rows: 7, req: true, hint: 'Paste the SAML 2.0 metadata of your identity provider, for example from https://&lt;tenant&gt;.accounts.ondemand.com/saml2/metadata, then choose Parse.' },
      { name: 'name', label: 'Name', req: true }, { name: 'desc', label: 'Description', type: 'textarea', rows: 2 },
      { name: 'origin', label: 'Origin Key', req: true, value: `${slug(sa.subdomain)}-saml`, validate: x => !ORIGIN_RE.test(x) ? 'Use at most 36 characters: letters, digits, - _ .' : used.has(x) ? 'This origin key is already used in the subaccount' : '' },
      { name: 'active', label: 'Status: Active', type: 'switch', value: true }, { name: 'logon', label: 'Available for User Logon', type: 'switch', value: true }, { name: 'shadow', label: 'Create Shadow Users on User Logon', type: 'switch', value: true }, { name: 'link', label: 'Link Text for User Logon' }],
    onSubmit: v => {
      parsed = parseMeta(v.meta); if (parsed.err) return parsed.err;
      if (custom(sa).some(t => t.tenant === parsed.host && t.protocol === 'OpenID Connect')) return `There is already an OpenID Connect trust configuration for ${parsed.host}. You can't add a SAML trust configuration for the same tenant.`;
      sa.trust.push({ name: v.name, desc: v.desc, origin: v.origin, protocol: 'SAML 2.0', status: v.active ? 'Active' : 'Inactive', logon: v.logon, shadow: v.shadow, cli: false, link: v.link, tenant: parsed.host, saml: parsed, created: Date.now() });
      commit('SAML trust configuration added. Now register the subaccount in the identity provider with Download SAML Metadata.');
    } });
    // Parse button and sample metadata under the Metadata field
    const area = f.el.querySelector('[name="meta"]'); if (!area) return;
    const bar = document.createElement('div'); bar.className = 'tr-parse';
    bar.innerHTML = `<ui5-button id="trParse">Parse</ui5-button><a id="trSample">Use sample metadata of ${esc((tenants()[0] || { host: 'acme.accounts.example.com' }).host)}</a><span id="trParsed" class="small"></span>`;
    area.closest('.field, .fld, div').after(bar);
    const parse = () => { const x = parseMeta(area.value || ''); const out = bar.querySelector('#trParsed');
      if (x.err) { out.innerHTML = `<span class="tr-err">${esc(x.err)}</span>`; return; }
      const nm = f.el.querySelector('[name="name"]'); if (nm && !nm.value) { nm.value = x.host; f.values.name = x.host; }
      out.innerHTML = `Subject: <b>${esc(x.subject)}</b> · Issuer: <b>${esc(x.issuer)}</b> · ${x.sso.length} single sign-on URL(s), ${x.slo.length} single logout URL(s)`; };
    bar.querySelector('#trParse').addEventListener('click', parse);
    bar.querySelector('#trSample').addEventListener('click', () => { area.value = sampleMeta((tenants()[0] || { host: 'acme.accounts.example.com' }).host); f.values.meta = area.value; parse(); });
  }

  /* ---------- the subaccount as a SAML service provider: Download SAML Metadata and https://<subdomain>.authentication.<region>…/saml/metadata ---------- */
  C.uaaHost = sa => `${sa.subdomain}.authentication.${sa.region}.hana.ondemand.com`;
  C.samlAlias = sa => `${sa.subdomain}.aws-live-${sa.region}`; // also the entity ID, and so the audience of an assertion for this subaccount
  C.samlMeta = sa => {
    const host = C.uaaHost(sa); const al = C.samlAlias(sa);
    return `<?xml version="1.0" encoding="UTF-8"?>
<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" entityID="${al}">
  <md:SPSSODescriptor AuthnRequestsSigned="true" WantAssertionsSigned="true" protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <md:KeyDescriptor use="signing"><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${C.certText(`${sa.saId || sa.id}|uaa`)}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor>
    <md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>
    <md:AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://${host}/saml/SSO/alias/${al}" index="0" isDefault="true"/>
    <md:AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:URI" Location="https://${host}/oauth/token/alias/${al}" index="1"/>
    <md:SingleLogoutService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://${host}/saml/SingleLogout/alias/${al}"/>
  </md:SPSSODescriptor>
</md:EntityDescriptor>
`;
  };
  // the subaccount whose XSUAA answers at this host; the answer of its metadata address, or null for every other address
  C.saOfUaa = host => S.subaccounts.find(sa => C.uaaHost(sa) === String(host).toLowerCase()) || null;
  C.samlAt = (host, path) => { if (!/^\/saml\/metadata\/?$/.test(path)) return null; const sa = C.saOfUaa(host); return sa ? { status: 200, headers: { 'content-type': 'application/xml; charset=utf-8' }, body: C.samlMeta(sa) } : null; };
  function downloadMeta(sa) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([C.samlMeta(sa)], { type: 'application/xml' })); a.download = `saml-${sa.subdomain}-sp.xml`; document.body.appendChild(a); a.click(); a.remove();
    toast(`saml-${sa.subdomain}-sp.xml downloaded. Import it in your identity provider to register the subaccount.`);
  }

  function delTrust(sa, t) {
    const n = sa.users.filter(u => (u.origin || '') === t.origin || u.idp === t.name).length;
    confirmDlg('Delete Trust Configuration', `Delete the trust configuration <b>${esc(t.name)}</b> (origin key ${esc(t.origin)})? Business users of this identity provider can no longer log on, and the subaccount loses its ${n} shadow user(s) and their role collection assignments. To move to another tenant, use Switch Tenant instead.`, () => {
      sa.trust = sa.trust.filter(x => x !== t); sa.users = sa.users.filter(u => !((u.origin || '') === t.origin || u.idp === t.name));
      if (!sa.trust.some(x => x.status === 'Active')) { const d = sa.trust.find(x => x.origin === 'sap.default'); if (d) d.status = 'Active'; }
      if (location.hash.includes('/trust/')) go(H(sa)); commit('Trust configuration deleted');
    }, 'Delete', true);
  }

  /* ---------- list ---------- */
  const yes = on => on ? '<ui5-icon name="sys-enter" class="tr-yes" accessible-name="Yes"></ui5-icon>' : '';
  const status = t => `<ui5-tag design="${t.status === 'Active' ? 'Positive' : 'Neutral'}" hide-state-icon class="tr-st ${t.status === 'Active' ? '' : 'off'}">${t.status}</ui5-tag>`;
  function row(sa, t, kind) {
    const href = kind === 'platform' ? '' : H(sa, encodeURIComponent(t.origin));
    const name = kind === 'platform' ? esc(t.name) : `<a href="${href}">${esc(t.name)}</a>`;
    const cockpit = t.origin === 'sap.default' || kind === 'platform' ? `<a data-cb="${cb(() => go('#/cockpit'))}">Open</a>` : '';
    const acts = kind === 'platform' ? '' : `<ui5-button design="Transparent" icon="delete" class="tr-del" tooltip="${t.origin === 'sap.default' ? 'The default identity provider cannot be deleted' : 'Delete'}" ${t.origin === 'sap.default' ? 'disabled' : ''} data-cb="${cb(() => delTrust(sa, t))}"></ui5-button><ui5-icon name="slim-arrow-right" class="tr-chev"></ui5-icon>`;
    return `<tr class="tr-row" data-origin="${esc(t.origin)}" ${href ? `data-href="${href}"` : ''}><td>${status(t)}</td><td>${name}</td><td>${esc(t.desc || '')}</td><td>${esc(t.origin)}</td><td class="c">${yes(t.logon)}</td><td class="c">${cockpit}</td><td class="c">${yes(kind === 'platform' || t.cli)}</td><td>${t.protocol === 'SAML 2.0' ? 'SAML' : esc(t.protocol)}</td><td class="tr-acts">${acts}</td></tr>`;
  }
  function listPage(sa) {
    const q = U.q.toLowerCase(); const m = t => !q || [t.name, t.desc, t.origin, t.protocol].join(' ').toLowerCase().includes(q);
    const all = list(sa); const def = all.filter(t => t.origin === 'sap.default' && m(t)); const cus = custom(sa).filter(m);
    const plat = (S.ga.trust || []).filter(t => t.origin !== 'sap.default' && t.status === 'Active' && m(t));
    const oidc = oidcIas(sa);
    const sub = `<ui5-message-strip design="Information" class="tr-info">Add identity providers for applications to enable users to log on to applications consumed in this subaccount. Also shown are identity providers for platform users used by administrators, operators, and developers to access platform tools and environments. Manage identity providers for platform users in your global account.</ui5-message-strip>
      <ui5-input id="trSearch" placeholder="Search" value="${esc(U.q)}" show-clear-icon data-chg="${cb(el => { U.q = el.value; render(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>`;
    const grp = (title, rows) => rows ? `<tr class="tr-grp"><td colspan="9">${title}</td></tr>${rows}` : '';
    const rows = grp('Default', def.map(t => row(sa, t, 'default')).join('')) + grp('Custom Identity Provider for Applications', cus.map(t => row(sa, t, 'custom')).join('')) + grp('Custom Identity Provider for Platform Users', plat.map(t => row(sa, t, 'platform')).join(''));
    return head(`Subaccount: ${esc(sa.name)} - Trust Configuration`, `<ui5-button design="Emphasized" id="trEstablish" ${oidc ? `disabled tooltip="Trust with the SAP Cloud Identity Services tenant ${esc(oidc.tenant || oidc.name)} already exists. You can only establish trust with a single tenant per subaccount using this method."` : ''} data-cb="${cb(() => establish(sa))}">Establish Trust</ui5-button>`, sub)
      + `<div class="mk-card tr-card"><div class="tr-links"><span class="grow"></span><a id="trNewSaml" data-cb="${cb(() => newSaml(sa))}">New SAML Trust Configuration</a><a id="trMeta" title="Download the SAML metadata of this subaccount." data-cb="${cb(() => downloadMeta(sa))}">Download SAML Metadata</a></div>
        <table class="is-tbl tr-tbl"><tr><th style="width:6rem">Status</th><th>Name</th><th>Description</th><th>Origin Key</th><th class="c">Available for User Logon</th><th class="c">SAP BTP Cockpit</th><th class="c">SAP BTP CLI</th><th>Protocol</th><th style="width:5.5rem">Actions</th></tr>${rows || `<tr><td colspan="9" class="cc-none">No trust configurations match "${esc(U.q)}".</td></tr>`}</table></div>
      <div class="mk-card tr-foot">Learn more about how to <a data-cb="${cb(learnDlg)}">configure trust to application identity providers</a>.</div>`;
  }
  function learnDlg() {
    infoDlg('Trust to Application Identity Providers', `<ol><li><b>Recommended:</b> choose <b>Establish Trust</b> and pick your SAP Cloud Identity Services tenant. Trust uses OpenID Connect, so no metadata is exchanged by hand, and apps such as SAP Build Work Zone and SAP Build Apps need it.</li>
      <li><b>Manual setup with any SAML 2.0 identity provider:</b> New SAML Trust Configuration, paste its metadata and Parse; then Download SAML Metadata (saml-&lt;subdomain&gt;-sp.xml) and register the subaccount in the identity provider, with E-Mail as name ID and the Groups attribute.</li>
      <li>Map the identity provider's <b>groups</b> to role collections (Role Collections &gt; Edit &gt; User Groups), or assign role collections to users.</li>
      <li>Optionally hide the default identity provider (uncheck Available for User Logon) or set it to inactive, so business users see only your logon page.</li></ol>`, 'sm');
  }

  /* ---------- detail ---------- */
  function refresh(sa, t) {
    confirmDlg('Refresh Trust Configuration', `Refreshing updates the trust configuration with the latest settings of <b>${esc(t.tenant)}</b>, for example a changed OIDC issuer. It resets the assertion attributes of the related applications in SAP Cloud Identity Services to their defaults. Back up custom attribute mappings first. Refresh now?`, () => { t.refreshed = Date.now(); t.broken = false; commit('Trust configuration refreshed'); }, 'Refresh');
  }
  function switchTenant(sa, t) {
    const blockers = sa.subs.filter(s => s.status === 'Subscribed' && IAS_APPS[s.svc]).map(s => IAS_APPS[s.svc]);
    const others = tenants().filter(x => x.host !== t.tenant);
    if (blockers.length) return infoDlg('Switch Tenant', `<ui5-message-strip design="Negative" hide-close-button>Some of the applications don't support a tenant switch, so you can't switch the tenant.</ui5-message-strip><p>Resources of this subaccount that use SAP Cloud Identity Services directly:</p><ul>${blockers.map(b => `<li>${esc(b)}</li>`).join('')}</ul><p class="small muted">Deleting the trust configuration instead loses all role collection assignments and shadow users. See SAP Note 3468982.</p>`, 'sm');
    if (!others.length) return infoDlg('Switch Tenant', `<ui5-message-strip design="Information" hide-close-button>The subaccount doesn't contain applications that use SAP Cloud Identity Services directly, so a tenant switch is possible.</ui5-message-strip><p>No other SAP Cloud Identity Services tenant is associated with your customer ID. Get another tenant first.</p>`, 'sm');
    form({ title: 'Switch Tenant', fields: [{ name: 'to', label: 'New Tenant', type: 'radio', req: true, options: others.map(x => ({ v: x.host, l: x.host, d: x.name })) }], submit: 'Switch', onSubmit: v => { t.tenant = v.to; t.domain = v.to; commit('Tenant switched. Re-create the user group assignments and check the applications.'); } });
  }
  function detailPage(sa, t) {
    const isDef = t.origin === 'sap.default'; const ed = U.edit && U.edit.origin === t.origin ? U.edit : null;
    const kv = (l, v) => `<div class="tr-kv"><span>${l}:</span><div>${v}</div></div>`;
    const sw = (k, on, dis) => `<ui5-switch data-k="${k}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}></ui5-switch>`;
    const val = (k, v, editable = true) => ed && editable ? (k === 'status' ? `<ui5-select data-k="status"><ui5-option value="Active" ${ed.status === 'Active' ? 'selected' : ''}>Active</ui5-option><ui5-option value="Inactive" ${ed.status !== 'Active' ? 'selected' : ''}>Inactive</ui5-option></ui5-select>` : typeof v === 'boolean' ? sw(k, ed[k]) : `<ui5-input data-k="${k}" value="${esc(ed[k] || '')}"></ui5-input>`)
      : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : k === 'status' ? status(t) : (v ? esc(v) : '<span class="muted">-</span>');
    const saml = t.saml ? `<div class="ds-card"><h4>SAML 2.0 Metadata</h4>${kv('Entity ID', esc(t.saml.entity))}${kv('Subject', esc(t.saml.subject))}${kv('Issuer', esc(t.saml.issuer))}${kv('Single Sign-On URLs', t.saml.sso.map(s => `${esc(s.url)} <span class="muted small">(${esc(s.binding)})</span>`).join('<br>'))}${kv('Single Logout URLs', t.saml.slo.map(s => `${esc(s.url)} <span class="muted small">(${esc(s.binding)})</span>`).join('<br>') || '-')}${ed ? kv('New Metadata', '<ui5-textarea data-k="meta" id="trNewMeta" rows="5" placeholder="Paste metadata here only if the identity provider has a new certificate or new addresses"></ui5-textarea>') : ''}</div>` : '';
    const acts = ed ? `<ui5-button design="Emphasized" id="trSave" data-cb="${cb(() => save1(sa, t))}">Save</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.edit = null; render(); })}">Cancel</ui5-button>`
      : `<ui5-button design="Emphasized" id="trEdit" data-cb="${cb(() => { U.edit = { ...t }; render(); })}">Edit</ui5-button>${!isDef && t.protocol === 'OpenID Connect' ? `<ui5-button id="trRefresh" data-cb="${cb(() => refresh(sa, t))}">Refresh</ui5-button><ui5-button id="trSwitch" data-cb="${cb(() => switchTenant(sa, t))}">Switch Tenant</ui5-button>` : ''}<ui5-button id="trDelete" ${isDef ? 'disabled tooltip="The default identity provider cannot be deleted"' : ''} data-cb="${cb(() => delTrust(sa, t))}">Delete</ui5-button>`;
    return head(`${esc(t.name)}`, acts, `<span class="tr-hsub">Trust Configuration · ${isDef ? 'Default' : 'Custom Identity Provider for Applications'} · <a href="${H(sa)}">Back to list</a></span>`)
      + `<div class="tr-det"><div class="ds-card"><h4>General Information</h4><div class="ds-cols"><div>${kv('Status', val('status', t.status))}${kv('Name', val('name', t.name, !isDef))}${kv('Description', val('desc', t.desc, !isDef))}${kv('Origin Key', esc(t.origin))}</div><div>${kv('Protocol', esc(t.protocol))}${t.tenant ? kv('Tenant', esc(t.tenant)) + kv('Domain', esc(t.domain || t.tenant)) : ''}${isDef ? kv('Identity Provider', 'SAP ID service (accounts.sap.com)') : ''}${t.created ? kv('Created On', fmtDate(t.created)) : ''}${t.refreshed ? kv('Last Refreshed', fmtDate(t.refreshed)) : ''}</div></div></div>
        <div class="ds-card"><h4>User Logon</h4><div class="ds-cols"><div>${kv('Available for User Logon', val('logon', !!t.logon))}${kv('Link Text for User Logon', val('link', t.link, !isDef))}</div><div>${kv('Create Shadow Users on User Logon', val('shadow', !!t.shadow))}${kv('Default for Noninteractive Logon', val('cli', !!t.cli))}</div></div></div>${saml}
        <div class="ds-card"><h4>Users from this Identity Provider</h4>${(() => { const us = sa.users.filter(u => (u.origin || 'sap.default') === t.origin || u.idp === t.name); return us.length ? `<table class="is-tbl"><tr><th>User</th><th>Role Collections</th></tr>${us.map(u => `<tr><td>${esc(u.email)}</td><td class="small">${u.rcs.map(esc).join(', ')}</td></tr>`).join('')}</table>` : '<p class="small muted">No shadow users yet. They are created at first logon (if Create Shadow Users is on) or when you assign role collections under Security &gt; Users.</p>'; })()}</div></div>`;
  }
  function save1(sa, t) {
    const root = document.querySelector('.tr-det'); const e = { ...U.edit };
    root.querySelectorAll('[data-k]').forEach(el => { const k = el.dataset.k; e[k] = el.tagName === 'UI5-SWITCH' ? el.checked : el.tagName === 'UI5-SELECT' ? el.selectedOption.value : el.value; });
    const others = list(sa).filter(x => x !== t && x.status === 'Active');
    if (t.origin === 'sap.default' && e.status !== 'Active' && !custom(sa).some(x => x.status === 'Active')) return toast('To deactivate the default identity provider, at least one active custom trust configuration for application users is needed.');
    if (e.status !== 'Active' && !others.length) return toast('At least one trust configuration must stay active.');
    if (!String(e.name || '').trim()) return toast('Enter a name');
    if (t.saml && String(e.meta || '').trim()) { const p = parseMeta(e.meta); if (p.err) return toast(p.err); t.saml = p; t.tenant = p.host; }
    if (e.cli) list(sa).forEach(x => { x.cli = false; });
    Object.assign(t, { status: e.status, name: e.name, desc: e.desc, link: e.link, logon: e.logon, shadow: e.shadow, cli: e.cli });
    U.edit = null; commit('Trust configuration saved');
  }

  C.SAP.trust = (sa, extra) => {
    const all = list(sa);
    if (!extra) { U.edit = null; return listPage(sa); }
    const t = all.find(x => x.origin === decodeURIComponent(extra));
    if (!t) return head(`Subaccount: ${esc(sa.name)} - Trust Configuration`) + `<ui5-message-strip design="Negative" hide-close-button>This trust configuration no longer exists. <a href="${H(sa)}">Back to the list</a></ui5-message-strip>`;
    if (U.edit && U.edit.origin !== t.origin) U.edit = null;
    return detailPage(sa, t);
  };
  // whole table row opens the details (like the chevron)
  document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('tr.tr-row[data-href]'); if (r && !e.target.closest('a,ui5-button')) go(r.dataset.href); });
})();
