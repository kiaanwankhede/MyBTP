/* BTP Cockpit: subaccount Security > Settings and Security > Encryption.
   Settings, from SAP Help (Configure Trusted Domains for Multi-Environment Subaccounts, Configure Token Policy, Rotate
   Signing Keys of Access Tokens) and a real screenshot (MyNotes sap-btp/images/sa-settings-token-validity.png): one page
   with the sections Trusted Domains (Domain, Action; "No domains found"), Token Validity (sliders 30 m - 1 day and
   1 hr - 1 yr, current values in seconds, reset, Set Token Validity) and Signing Keys (automatic rotation Enable/Disable).
   Encryption, from SAP Help (SAP Key Management Service > Integration: Configure Encryption, select the SAP Key Management
   Service system, linked system metadata, Delete only when the subaccount is not encrypted with a customer-managed key). */
'use strict';
(function () {
  const C = window.Cockpit;
  const U = C.setUI = C.setUI || { dom: null, acc: null, ref: null };
  const DAY = 864e5, H48 = 48 * 36e5;
  const human = s => s % 86400 === 0 ? `${s / 86400} day${s / 86400 > 1 ? 's' : ''}` : s % 3600 === 0 ? `${s / 3600} hr` : `${Math.round(s / 60)} min`;

  /* ---------- signing keys ---------- */
  function keys(sa) {
    if (!sa.signKeys) sa.signKeys = { auto: new Date(sa.created || 0).getTime() > Date.parse('2026-01-19'), keys: [{ id: `default-jwt-key-${(sa.tenantId || sa.id).replace(/[^a-z0-9]/gi, '').slice(0, 8)}`, status: 'Active', created: new Date(sa.created || Date.now() - 400 * DAY).getTime(), activeAt: new Date(sa.created || Date.now() - 400 * DAY).getTime() }] };
    const K = sa.signKeys;
    // a pending key becomes active 48 hours after it was created; the old one turns inactive and is removed later
    K.keys.forEach(k => { if (k.status === 'Pending' && Date.now() >= k.activeAt) { K.keys.forEach(o => { if (o.status === 'Active') o.status = 'Inactive'; }); k.status = 'Active'; } });
    if (K.keys.length > 2) K.keys = K.keys.filter(k => k.status !== 'Inactive').concat(K.keys.filter(k => k.status === 'Inactive').slice(-1)).slice(-2);
    return K;
  }
  function enableAuto(sa) {
    const old = (C.ccList ? C.ccList(sa) : sa.connectors || []).filter(c => c.status === 'Connected' && cmpVer(c.master.version, '2.19.0') < 0);
    const warn = old.length ? `<ui5-message-strip design="Critical" hide-close-button>This subaccount has Cloud Connectors older than 2.19.0 (${old.map(c => `${esc(c.loc || 'default location')}: ${esc(c.master.version)}`).join(', ')}). Automatic signing key rotation isn't possible with SAP HANA Cloud principal propagation through such Cloud Connectors. Upgrade them first if you use that scenario.</ui5-message-strip>` : '';
    form({ title: 'Enable Automatic Signing Key Rotation', size: 'sm', submit: 'Enable', html: `${warn}<p>SAP BTP then rotates the signing key of access tokens periodically. The first rotation starts now; the new key becomes active <b>48 hours</b> after you enable it. Make sure your services and applications can handle rotated keys (they read the keys from the token keys endpoint).</p><p class="small muted">Recommendation: enable it first in a non-productive subaccount and test all applications once the new key is active.</p>`,
      onSubmit: () => { const K = keys(sa); K.auto = true; K.keys.push({ id: `key-${uid().slice(0, 8)}`, status: 'Pending', created: Date.now(), activeAt: Date.now() + H48 }); commit('Automatic signing key rotation enabled. The new key becomes active in 48 hours.'); } });
  }
  function cmpVer(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; }

  /* ---------- trusted domains ---------- */
  const DOM_RE = /^https:\/\/(\*\.)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?$/i;
  function domSection(sa) {
    const ed = U.dom && U.dom.sa === sa.id ? U.dom : null; const list = ed ? ed.list : sa.trustedDomains;
    const rows = list.map((d, i) => `<tr><td>${ed ? `<ui5-input class="st-dom" data-i="${i}" value="${esc(d)}" placeholder="https://store.example.com" ${d && !DOM_RE.test(d) && ed.tried ? 'value-state="Negative"' : ''}></ui5-input>` : esc(d)}</td><td class="st-act">${ed ? `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { readDom(); ed.list.splice(i, 1); render(); })}"></ui5-button>` : ''}</td></tr>`).join('');
    const bar = ed ? `<ui5-button id="stDomAdd" data-cb="${cb(() => { readDom(); ed.list.push(''); render(); })}">Add</ui5-button><ui5-button design="Emphasized" id="stDomSave" data-cb="${cb(() => saveDom(sa))}">Save</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.dom = null; render(); })}">Cancel</ui5-button>`
      : `<ui5-button id="stDomEdit" data-cb="${cb(() => { U.dom = { sa: sa.id, list: sa.trustedDomains.slice().concat(sa.trustedDomains.length ? [] : ['']) }; render(); })}">${sa.trustedDomains.length ? 'Edit' : 'Add'}</ui5-button>`;
    const len = list.join(' ').length;
    return `<section id="sec-domains" class="st-sec"><div class="mk-card"><div class="is-sh"><span class="small muted">Applications of this subaccount, including the logon pages of the SAP Authorization and Trust Management service, can be framed only by these domains.</span><span class="grow"></span>${bar}</div>
      ${ed && ed.err ? `<ui5-message-strip design="Negative" hide-close-button class="st-err">${esc(ed.err)}</ui5-message-strip>` : ''}
      <table class="is-tbl"><tr><th>Domain</th><th class="st-act">Action</th></tr>${rows || '<tr><td colspan="2" class="cc-none">No domains found</td></tr>'}</table>${ed ? `<div class="small muted st-len">${len} of 2048 characters used (wildcards allowed for the subdomain, for example https://*.example.com)</div>` : ''}</div>
      <div class="mk-card st-more">For more information, see the <a data-cb="${cb(docDlg)}">documentation</a>.</div></section>`;
  }
  function readDom() { document.querySelectorAll('.st-dom').forEach(el => { U.dom.list[+el.dataset.i] = el.value.trim(); }); }
  function saveDom(sa) {
    readDom(); const ed = U.dom; ed.tried = true; const list = ed.list.filter(Boolean);
    const bad = list.find(d => !DOM_RE.test(d)); if (bad) { ed.err = `"${bad}" is not a valid host name. Use https://host.domain, optionally with a wildcard subdomain (https://*.example.com).`; return render(); }
    if (new Set(list).size !== list.length) { ed.err = 'Each domain can be listed only once.'; return render(); }
    if (list.join(' ').length > 2048) { ed.err = 'All trusted domains together, including their space separators, can\'t exceed 2048 characters.'; return render(); }
    sa.trustedDomains = list; U.dom = null; commit('Trusted domains saved');
  }
  function docDlg() {
    infoDlg('Security Settings', `<ul><li><b>Trusted Domains:</b> by default, applications and the logon pages of the subaccount can't be framed by applications in other domains (protection against clickjacking). Add the framing domains here, or better, run the app under the same domain (SAP Custom Domain service). The identity provider and application router must trust the framing domain too.</li>
      <li><b>Token Validity:</b> access tokens grant access to a protected resource; refresh tokens get new access tokens. Keep validity as short as possible, but not less than 30 minutes. The values apply to all service instances that don't set their own in xs-security.json.</li>
      <li><b>Signing Keys:</b> access tokens are signed. Automatic rotation (recommended) creates a new key that becomes active after 48 hours. Manual rotation runs with the btp CLI (btp rotate security/token-key) or the Security Settings API. Only two signing keys can exist at the same time.</li></ul>`, 'sm');
  }

  /* ---------- token validity ---------- */
  const ACC = { min: 1800, max: 86400, step: 1800, ticks: ['30 m', '4 hr', '8 hr', '12 hr', '16 hr', '20 hr', '1 day'] };
  const REF = { min: 3600, max: 31536000, step: 3600, ticks: ['1 hr', '1 mth', '3 mth', '5 mth', '6 mth', '8 mth', '10 mth', '1 yr'] };
  function slider(id, cfg, cur, val, onSet) {
    return `<div class="st-sl"><div class="st-cur">Current ${id === 'stAcc' ? 'Access' : 'Refresh'} Token Validity: ${cur} Sec</div><div>${id === 'stAcc' ? 'Access' : 'Refresh'} Token Validity:</div>
      <div class="st-row"><ui5-slider id="${id}" min="${cfg.min}" max="${cfg.max}" step="${cfg.step}" value="${val}" show-tooltip data-inp="${cb(el => onSet(+el.value))}" data-chg="${cb(el => onSet(+el.value))}"></ui5-slider><ui5-button design="Transparent" icon="reset" tooltip="Reset" data-cb="${cb(() => onSet(cur, true))}"></ui5-button></div>
      <div class="st-ticks">${cfg.ticks.map(t => `<span>${t}</span>`).join('')}</div><div class="small muted">Selected: ${val} seconds (${human(val)})</div></div>`;
  }
  function tokSection(sa) {
    const tv = sa.tokenValidity; const a = U.acc ?? tv.access, r = U.ref ?? tv.refresh; const changed = a !== tv.access || r !== tv.refresh;
    return `<section id="sec-token" class="st-sec"><h2 class="st-h">Token Validity</h2><div class="mk-card st-tok">
      ${slider('stAcc', ACC, tv.access, a, (v, reset) => { U.acc = v; if (reset) U.acc = null; render(); })}
      ${slider('stRef', REF, tv.refresh, r, (v, reset) => { U.ref = v; if (reset) U.ref = null; render(); })}
      ${r < a ? '<ui5-message-strip design="Critical" hide-close-button>The refresh token validity is shorter than the access token validity. Users then have to log on again whenever an access token expires.</ui5-message-strip>' : ''}
      <ui5-button id="stSetTok" design="Emphasized" ${changed ? '' : 'disabled'} data-cb="${cb(() => { tv.access = a; tv.refresh = r; U.acc = U.ref = null; commit('Token validity set. It applies to new tokens of all service instances without their own setting.'); })}">Set Token Validity</ui5-button></div></section>`;
  }
  function keySection(sa) {
    const K = keys(sa);
    return `<section id="sec-keys" class="st-sec"><h2 class="st-h">Signing Keys</h2><div class="mk-card"><div class="is-sh"><b>Automatic Signing Key Rotation:</b> <ui5-tag design="${K.auto ? 'Positive' : 'Neutral'}" hide-state-icon id="skState">${K.auto ? 'Enabled' : 'Disabled'}</ui5-tag><span class="grow"></span>
      ${K.auto ? `<ui5-button id="skDisable" data-cb="${cb(() => confirmDlg('Disable Automatic Signing Key Rotation', 'SAP BTP stops rotating the signing key of access tokens. The current key stays active. Disable it, for example, if you use SAP HANA Cloud principal propagation with a Cloud Connector older than 2.19.0.', () => { K.auto = false; commit('Automatic signing key rotation disabled'); }, 'Disable'))}">Disable</ui5-button>` : `<ui5-button design="Emphasized" id="skEnable" data-cb="${cb(() => enableAuto(sa))}">Enable</ui5-button>`}</div>
      <p class="small muted">Signing keys sign the access tokens of this subaccount. At most two keys exist at the same time. Manual rotation: btp rotate security/token-key.</p>
      <table class="is-tbl"><tr><th>Key ID</th><th>Status</th><th>Created On</th><th>Active Since</th></tr>${K.keys.map(k => `<tr><td class="mono small">${esc(k.id)}</td><td><ui5-tag hide-state-icon design="${k.status === 'Active' ? 'Positive' : k.status === 'Pending' ? 'Information' : 'Neutral'}">${k.status}</ui5-tag></td><td>${fmtDate(k.created)}</td><td>${k.status === 'Pending' ? `becomes active on ${fmtDate(k.activeAt)}` : fmtDate(k.activeAt)}</td></tr>`).join('')}</table></div></section>`;
  }

  C.SAP.settings = (sa, x, ctx) => {
    if (U.dom && U.dom.sa !== sa.id) U.dom = null;
    const t = (ctx && ctx.q.tab) || 'domains';
    if (t) setTimeout(() => { const el = document.getElementById('sec-' + t); if (el && t !== 'domains') el.scrollIntoView({ block: 'start' }); }, 50);
    return head(`Subaccount: ${esc(sa.name)} - Settings`) + tabs([{ id: 'domains', label: 'Trusted Domains' }, { id: 'token', label: 'Token Validity' }, { id: 'keys', label: 'Signing Keys' }], t, id => `${C.saH(sa, 'settings')}?tab=${id}`)
      + domSection(sa) + tokSection(sa) + keySection(sa);
  };

  /* ---------- Encryption ---------- */
  function kmsSystems() {
    S.ga.systems = S.ga.systems || [];
    if (!S.ga.systems.some(s => s.type === 'SAP Key Management Service')) S.ga.systems.push({ name: 'KMS-EU', type: 'SAP Key Management Service', id: 'KMS-0001', url: 'https://acme.kms.eu10.example.cloud', formations: [] });
    return S.ga.systems.filter(s => s.type === 'SAP Key Management Service');
  }
  function configure(sa) {
    const sys = kmsSystems();
    form({ title: 'Configure Encryption', size: 'wide', submit: 'Finish', steps: [
      { title: 'Select System', fields: [{ name: 'sys', label: 'SAP Key Management Service System', type: 'radio', req: true, options: sys.map(s => ({ v: s.id, l: s.name, d: `${s.url.replace(/^https:\/\//, '')} · ID ${s.id}` })), hint: 'The SAP Key Management Service systems registered in your global account (System Landscape). Each comes with a Customer Managed Keys (CMK) formation.' }] },
      { title: 'Review', review: true }],
    onSubmit: v => { const s = sys.find(x => x.id === v.sys); sa.kms = { sys: s.id, name: s.name, url: s.url, linked: Date.now(), by: S.me.email, cmk: null };
      const f = (S.ga.formations || []).find(x => x.type === 'Customer Managed Keys'); if (!f) (S.ga.formations = S.ga.formations || []).push({ name: `CMK-${s.name}`, type: 'Customer Managed Keys', sa: sa.id, systems: [s.name] });
      commit(`Subaccount linked to ${s.name}. Manage key configurations in SAP Key Management Service.`); } });
  }
  C.SAP.encryption = (sa) => {
    if (sa.kms === undefined && sa.id === 'sa-build') { const s = kmsSystems()[0]; sa.kms = { sys: s.id, name: s.name, url: s.url, linked: Date.now() - 20 * DAY, by: S.me.email, cmk: { keyConfig: 'kc-build-eu', key: 'build-primary-2026', type: 'Bring Your Own Key (BYOK)', state: 'Connected', since: Date.now() - 19 * DAY } }; }
    const top = head(`Subaccount: ${esc(sa.name)} - Encryption`, sa.kms ? `<ui5-button id="encDelete" data-cb="${cb(() => {
      if (sa.kms.cmk) return infoDlg('Delete', `<ui5-message-strip design="Negative" hide-close-button>You can't unlink SAP Key Management Service: the subaccount is encrypted with the customer-managed key <b>${esc(sa.kms.cmk.key)}</b> of key configuration <b>${esc(sa.kms.cmk.keyConfig)}</b>.</ui5-message-strip><p>Disconnect the subaccount from the key configuration in SAP Key Management Service first. Its data is then reencrypted with SAP-managed keys.</p>`, 'sm');
      confirmDlg('Delete', `Unlink the SAP Key Management Service system <b>${esc(sa.kms.name)}</b> from this subaccount?`, () => { sa.kms = null; commit('SAP Key Management Service unlinked'); }, 'Delete', true); })}">Delete</ui5-button>` : '')
      + learn('With <b>customer-managed keys (CMK)</b> you encrypt data of this subaccount with your own keys from <b>SAP Key Management Service</b> (Bring Your Own Key or Hold Your Own Key). Prerequisites: a subscription to SAP Key Management Service, Platform Extension and the role Encryption Administrator. Revoking access to the key stops the services that use it.', 'docs');
    if (!sa.kms) return top + `<div class="mk-card">${illus('NoData', 'Encryption isn\'t configured', 'Link this subaccount to your SAP Key Management Service system to manage the encryption of its data with customer-managed keys.', `<ui5-button design="Emphasized" id="encConfigure" data-cb="${cb(() => configure(sa))}">Configure Encryption</ui5-button>`, 'Spot')}</div>`;
    const k = sa.kms; const kv = (l, v) => `<div class="tr-kv"><span>${l}:</span><div>${v}</div></div>`;
    return top + `<div class="ds-card"><h4>SAP Key Management Service</h4>${kv('System Name', esc(k.name))}${kv('System ID', esc(k.sys))}${kv('URL', esc(k.url))}${kv('Linked On', fmtDate(k.linked))}${kv('Linked By', esc(k.by))}</div>
      <div class="ds-card"><h4>Encryption Status</h4>${k.cmk ? `${kv('Encryption', '<ui5-tag design="Positive" hide-state-icon>Customer-Managed Key</ui5-tag>')}${kv('Key Configuration', esc(k.cmk.keyConfig))}${kv('Primary Key', esc(k.cmk.key))}${kv('Key Type', esc(k.cmk.type))}${kv('System State', esc(k.cmk.state))}${kv('Encrypted Since', fmtDate(k.cmk.since))}`
        : `${kv('Encryption', '<ui5-tag design="Neutral" hide-state-icon>SAP-Managed Keys</ui5-tag>')}<p class="small muted">The subaccount is linked but not yet connected to a key configuration. In SAP Key Management Service, create a key configuration with a primary key and connect this system (Link a System). Its data is then reencrypted; the state shows Processing until it is Connected.</p>`}</div>`;
  };
})();
