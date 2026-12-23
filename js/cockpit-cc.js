/* BTP Cockpit: Connectivity > Cloud Connectors.
   From SAP Help (Connectivity, Cloud Connector: Monitoring > Monitoring from the Cockpit, Disconnect the Cloud Connector,
   Adding and Managing Subaccounts, Renew the Certificate for a Subaccount > Automatic Renewal, High Availability Setup)
   and its two cockpit screenshots: header "Subaccount: <name> - Cloud Connectors" with Active connections, Download
   Authentication Data, Auto Renewal switch (tooltip text from the screenshot) and Auto Refresh; per connected Cloud
   Connector a Connected status, Master Instance (Force Disconnect, Connector ID, Connected since, Initiated by, Version,
   Java Version, High Availability) and the Exposed Back-End Systems table (Host, Protocol, Back-End Type, Resources,
   empty text "No back-end systems are configured in cloud connector."). Grouping by Location ID and the shadow
   instance card are not in a public screenshot (see GUESSES.md). sa.connectors is also read by the Destinations
   check connection (cockpit-dest.js). */
'use strict';
(function () {
  const C = window.Cockpit;
  const U = C.ccUI = C.ccUI || { auto: true, timer: null, open: {} };
  const MIN = 6e4, HOUR = 36e5, DAY = 864e5;
  const fmt = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
  const hex = n => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
  const inst = (o = {}) => ({ id: hex(32), since: Date.now() - 3 * DAY - 5 * HOUR, by: 'scc-admin', version: '2.18.1', java: '17.0.13 (SAP SE)', host: 'scc01.corp.example', ...o });

  /* Seeds: connectors are installed on premise and connect TO the subaccount, so they arrive as data, not through the cockpit. */
  function seed(sa) {
    if (sa.id === 'sa-build') return [
      { loc: '', status: 'Connected', ha: false, master: inst({ since: Date.now() - 2 * DAY - 3 * HOUR - 17 * MIN }), shadow: null,
        maps: [
          { vhost: 's4h-virtual', vport: 44300, protocol: 'HTTPS', type: 'ABAP System', reachable: true, res: [{ path: '/sap/opu/odata/sap/API_BUSINESS_PARTNER', sub: true }, { path: '/sap/opu/odata/sap/API_SALES_ORDER_SRV', sub: true }] },
          { vhost: 's4h.internal', vport: 'sapgw00', protocol: 'RFC', type: 'ABAP System', reachable: true, res: [{ path: 'BAPI_', sub: true }, { path: 'RFC_READ_TABLE', sub: false }] },
          { vhost: 'legacy-hr', vport: 8080, protocol: 'HTTP', type: 'Non-SAP System', reachable: false, res: [{ path: '/api/employees', sub: true }] }] },
      { loc: 'PLANT_EU', status: 'Connected', ha: true, master: inst({ since: Date.now() - 9 * DAY, version: '2.17.3', java: '11.0.24 (SAP SE)', host: 'scc-plant-a.corp.example', by: 'plant-it' }), shadow: inst({ since: Date.now() - 9 * DAY + 4 * MIN, version: '2.17.3', java: '11.0.24 (SAP SE)', host: 'scc-plant-b.corp.example', by: 'plant-it' }),
        maps: [{ vhost: 'mes-virtual', vport: 443, protocol: 'HTTPS', type: 'Non-SAP System', reachable: true, res: [{ path: '/mes/api', sub: true }] }] }];
    if (sa.id === 'sa-leave-dev') return [
      { loc: 'HR_ONPREM', status: 'Connected', ha: false, master: inst({ by: 'hr-basis', host: 'scc-hr.corp.example' }), shadow: null,
        maps: [{ vhost: 'hcm-virtual', vport: 443, protocol: 'HTTPS', type: 'ABAP System', reachable: true, res: [{ path: '/sap/opu/odata/sap/HCMFAB_LEAVE_REQUEST_CR_SRV', sub: true }] }] }];
    return [];
  }
  function list(sa) {
    if (!sa.ccSeeded) { sa.ccSeeded = true; if (!(sa.connectors || []).length) sa.connectors = seed(sa); }
    sa.connectors = sa.connectors || [];
    return sa.connectors;
  }
  C.ccList = list;
  C.ccMap = (sa, host) => { const l = list(sa); if (!l.some(c => c.status === 'Connected')) l.push({ loc: '', status: 'Connected', ha: false, master: inst({ since: Date.now() }), shadow: null, maps: [] }); l.find(c => c.status === 'Connected').maps.push({ vhost: host, vport: 443, protocol: 'HTTPS', type: 'Non-SAP System', reachable: true, res: [{ path: '/', sub: true }] }); };

  function download(sa) {
    const data = { subaccount: sa.saId || sa.id, subaccountDisplayName: sa.name, subdomain: sa.subdomain, region: `cf.${sa.region}.hana.ondemand.com`,
      tokenType: 'one-time', token: btoa(hex(48)).replace(/=/g, ''), issuedAt: new Date().toISOString(), validUntil: new Date(Date.now() + 5 * MIN).toISOString() };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `${sa.subdomain}_authentication_data.json`; document.body.appendChild(a); a.click(); a.remove();
    toast('Authentication data downloaded. It is valid for a few minutes: add it in the Cloud Connector right away (Add Subaccount > from file).');
  }

  function forceDisc(sa, c) {
    confirmDlg('Force Disconnect', `Disconnect the Cloud Connector${c.loc ? ` with Location ID <b>${esc(c.loc)}</b>` : ''} from subaccount <b>${esc(sa.name)}</b>? Cloud applications can no longer reach its back-end systems until an administrator connects it again in the Cloud Connector administration UI.`, () => {
      c.status = 'Disconnected'; c.discAt = Date.now(); commit('Cloud Connector disconnected');
    }, 'Disconnect', true);
  }

  const kv = (k, v) => `<div class="cc-kv"><span>${k}:</span><span>${v}</span></div>`;
  function instCard(sa, c, i, kind) {
    return `<div class="cc-card"><h3>${kind === 'master' ? 'Master Instance' : 'Shadow Instance'}</h3>
      ${kind === 'master' ? `<a class="cc-fd" data-cb="${cb(() => forceDisc(sa, c))}">Force Disconnect</a>` : '<span class="cc-fd"></span>'}
      <div class="cc-kvs">${kv('Connector ID', `${esc(i.id)}`)}${kv('Connected since', fmt(i.since))}${kv('Initiated by', esc(i.by))}${kv('Version', esc(i.version))}${kv('Java Version', esc(i.java))}${kv('High Availability', c.ha ? (kind === 'master' ? 'active (master)' : 'active (shadow)') : 'inactive')}</div></div>`;
  }
  function resDlg(m) {
    infoDlg(`${esc(m.vhost)}:${esc(String(m.vport))}`, `<table class="is-tbl"><tr><th>${m.protocol === 'RFC' ? 'Function Name' : 'URL Path'}</th><th>Access Policy</th></tr>${m.res.map(r => `<tr><td class="mono">${esc(r.path)}</td><td>${m.protocol === 'RFC' ? (r.sub ? 'Prefix' : 'Exact Name') : (r.sub ? 'Path and All Sub-Paths' : 'Path Only (Sub-Paths Are Excluded)')}</td></tr>`).join('')}</table><p class="small muted">Resources are maintained in the Cloud Connector administration UI (Cloud To On-Premise &gt; Access Control). The cockpit shows them read-only.</p>`, 'sm');
  }
  function backends(c) {
    const rows = c.maps.map(m => `<tr class="cc-row" data-cb="${cb(() => resDlg(m))}"><td>${esc(m.vhost)}:${esc(String(m.vport))}</td><td>${esc(m.protocol)}</td><td>${esc(m.type)}</td><td>${m.res.map(r => `<div>${esc(r.path)}${r.sub ? (m.protocol === 'RFC' ? '*' : '/*') : ''}</div>`).join('')}</td></tr>`).join('');
    return `<div class="cc-card"><h3>Exposed Back-End Systems</h3><table class="is-tbl cc-tbl"><tr><th style="width:45%">Host</th><th>Protocol</th><th>Back-End Type</th><th>Resources</th></tr>${rows || '<tr><td colspan="4" class="cc-none">No back-end systems are configured in cloud connector.</td></tr>'}</table></div>`;
  }
  function panel(sa, c) {
    return `<section class="cc-pnl" data-loc="${esc(c.loc)}"><div class="cc-ph"><h2>${c.loc ? `Location ID: ${esc(c.loc)}` : 'Default Location'}</h2><ui5-tag design="Positive" hide-state-icon>Connected</ui5-tag></div>
      <div class="cc-in">${instCard(sa, c, c.master, 'master')}${c.ha && c.shadow ? instCard(sa, c, c.shadow, 'shadow') : ''}${backends(c)}</div></section>`;
  }

  function autoRefresh(on) {
    clearInterval(U.timer); U.timer = null;
    if (on) U.timer = setInterval(() => { if (!/\/connectors(\/|$|\?)/.test(location.hash)) { clearInterval(U.timer); U.timer = null; return; } if (!document.querySelector('.overlay')) render(); }, 30000);
  }

  C.SAP.connectors = (sa) => {
    const all = list(sa), act = all.filter(c => c.status === 'Connected');
    if (U.auto && !U.timer) autoRefresh(true);
    const sub = `<div class="cc-sub">Active connections: <span id="ccActive">${act.length}</span></div>
      <div class="cc-sw"><span class="cc-lbl">Auto Renewal:</span><ui5-switch id="ccAutoRenew" ${sa.ccAutoRenew ? 'checked' : ''} tooltip="If switched on, all connected cloud connector instances can activate automatic subaccount certificate renewal." data-chg="${cb(el => { sa.ccAutoRenew = el.checked; commit(el.checked ? 'Automatic subaccount certificate renewal allowed' : 'Automatic subaccount certificate renewal not allowed'); })}"></ui5-switch>
      <span class="grow"></span><span class="cc-lbl">Auto Refresh:</span><ui5-switch id="ccAutoRefresh" ${U.auto ? 'checked' : ''} data-chg="${cb(el => { U.auto = el.checked; autoRefresh(el.checked); })}"></ui5-switch></div>`;
    const body = act.length ? act.map(c => panel(sa, c)).join('')
      : `<div class="cc-empty">${illus('NoData', 'No Cloud Connectors connected', 'Install a Cloud Connector on premise, then add this subaccount in its administration UI (Connector > Add Subaccount). Use Download Authentication Data to get the data for the file-based setup.', '', 'Spot')}</div>`;
    return head(`Subaccount: ${esc(sa.name)} - Cloud Connectors`, `<ui5-button design="Emphasized" id="ccDownload" data-cb="${cb(() => download(sa))}">Download Authentication Data</ui5-button>`, sub)
      + learn('A <b>Cloud Connector</b> is installed in your own network and opens a secure tunnel <b>to</b> this subaccount; it is never created here. Destinations with proxy type <b>OnPremise</b> reach the back ends it exposes by their <b>virtual host</b> (and the same <b>Location ID</b>, when several Cloud Connectors are connected).', 'docs')
      + `<div class="cc-body">${body}</div>`;
  };
})();
