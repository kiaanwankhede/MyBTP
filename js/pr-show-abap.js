/* Show me scripts: ABAP and Mobile path (ISLM on the practice system S4D, ADT MCP server, MDK with MCP).
   Helpers from pr-show-genai.js (PR.SH). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH) return;
  const { space, onlyIf, LPH } = PR.SH;
  const w8 = ms => new Promise(r => setTimeout(r, ms));
  const D = 'ui5-dialog[open]';
  const f = (name, v, n) => ({ type: `${D} [name="${name}"]`, v, n });
  const sel = (name, v, n) => ({ pick: `${D} ui5-select[name="${name}"]`, v, n });
  const ok = (b, n, after) => ({ click: { btn: b, dlg: true }, n, after: after || 600 });
  const chk = (name, n) => ({ click: `${D} [name="${name}"]`, n, after: 200 });
  const enter = s => ({ js: async () => { const el = document.querySelector(s); if (el) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await w8(450); } });
  const cmd = (c, n) => [{ type: '#sgCmd', v: c, n: n || `Command field: <b>${c}</b>, Enter.` }, enter('#sgCmd')];
  const up = (dir, file, mime) => ({ js: async () => { const r = await fetch(`practice/${dir}/${file}`); const b = await r.blob(); const el = document.querySelector(`${D} ui5-file-uploader`); if (el) el.dispatchEvent(new CustomEvent('change', { detail: { files: [new File([b], file, { type: mime || 'application/octet-stream' })] } })); await w8(600); } });
  const row = (tbl, key, n) => ({ click: `#${tbl} tr[data-row="${key}"]`, n, after: 300 });

  /* ---------- ISLM setup: prepare S4D ---------- */
  PR.SHOW['abap-islm-setup-prepare'] = {
    intro: ['S4D is the practice ABAP system, client 100, user DEVELOPER.', 'SNOTE brings in the ISLM corrections.', 'A TCI is a correction shipped as a transport.', '', 'STC01 runs task lists.', '', 'The ISLM apps live in the Fiori launchpad.', 'ISLM runs deployments in the background with bgRFC.', '', ''],
    0: [{ go: '#/s4/gui', n: '<b>SAP GUI for S4D</b>: client 100, user DEVELOPER.' }, ...cmd('/nSNOTE', 'In the command field: <b>/nSNOTE</b>, Enter.')],
    1: [{ click: '#snDl', n: '<b>Download SAP Note</b>.', after: 400 }, { click: '#snMulti', n: 'Multiple selection...', after: 400 },
      f('v', '3513374\n3490653\n3668194\n3682148\n3700379', '...the five note numbers, one per line.'), ok('Copy', 'Copy.'), { click: '#snExec', n: '<b>Execute</b>.', after: 500 }, { at: '#sgStatus', n: '5 SAP Notes downloaded.' }],
    2: [row('snList', '3513374', 'Note <b>3513374</b>.'), { click: '#snTci', n: 'It ships a TCI: <b>Upload TCI</b>.', after: 400 }, up('abap-islm', 'TCI_3513374.SAR'), { at: `${D} ui5-file-uploader`, n: '<b>TCI_3513374.SAR</b>.' }, ok('Upload', 'Upload.'),
      row('snList', '3513374'), { click: '#snImpl', n: '<b>Implement SAP Note</b>.', after: 400 }, chk('read', 'Confirm you have read the note...'), ok('Continue', '...Continue...', 300), ok('Continue', '...Continue.', 400)],
    3: [...['3668194', '3700379'].flatMap((no, i) => [row('snList', no, i ? undefined : `<b>${no}</b> and 3700379 the same way...`), { click: '#snImpl', after: 400 }, chk('read'), ok('Continue', undefined, 300), ok('Continue', undefined, 400)]),
      ...['3490653', '3682148'].flatMap((no, i) => [row('snList', no, i ? undefined : '<b>3490653</b> and 3682148 cannot be implemented (already in the support package)...'), { click: '#snProc', after: 300 }, { click: { menu: 'Not Relevant' }, n: i ? undefined : '...Set Processing Status › <b>Not Relevant</b>.', after: 400 }]),
      { at: '#snList', n: 'All five notes are handled.' }],
    4: [...cmd('/nSTC01'), { type: '#stcList', v: 'SAP_FIORI_CONTENT_ACTIVATION', n: 'Task list <b>SAP_FIORI_CONTENT_ACTIVATION</b>.' }, enter('#stcList'),
      { click: '#stcTasks input[data-task="roles"]', n: 'Only the task that generates business roles.', after: 300 }, { click: '#stcFill', n: 'Fill its parameters...', after: 400 },
      f('roles', 'SAP_BR_ANALYTICS_SPECIALIST', '...template role <b>SAP_BR_ANALYTICS_SPECIALIST</b>.'), ok('Continue', 'Continue.'),
      { click: '#stcRun', n: '<b>Run</b>: it creates Z_BR_ANALYTICS_SPECIALIST.', after: 600 }, { until: () => /finished successfully/.test((document.getElementById('sgStatus') || {}).textContent || '') }, { at: '#sgStatus', n: 'Finished successfully.' }],
    5: [...cmd('/nSU01'), { type: '#suUser', v: 'DEVELOPER', n: 'User <b>DEVELOPER</b>...' }, { click: '#suChange', n: '...<b>Change</b>.', after: 400 },
      { type: '#suNewRole', v: 'Z_BR_ANALYTICS_SPECIALIST', n: 'Tab Roles: <b>Z_BR_ANALYTICS_SPECIALIST</b>.' }, { click: '#suAddRole', after: 300 }, { click: '#sgSave', n: '<b>Save</b>.', after: 400 }],
    6: [{ go: '#/s4?space=analytics', n: '<b>/n/UI2/FLP</b>: the Fiori launchpad, space <b>Analytics</b>: Intelligent Scenarios and Intelligent Scenario Management.' }],
    7: [{ go: '#/s4/gui' }, ...cmd('/nSBGRFCCONF'), { click: '#bgSupCreate', n: 'Tab Define Supervisor Dest.: <b>Create</b>.', after: 400 },
      f('user', 'BGRFC_SUPER', 'User <b>BGRFC_SUPER</b>...'), f('pw', 'Super#2026', '...a password.'), ok('Save', 'Save: the user does not exist yet...', 400), chk('mk', '...<b>Create User</b>.'), ok('Save', 'Save.')],
    8: [{ click: '.sg-tabs a[data-tab="inb"]', n: 'Tab <b>Define Inbound Dest.</b>', after: 300 }, { click: '#bgInbCreate', n: '<b>Create</b>.', after: 400 },
      f('name', 'ISLM_QBGRFC_INBOUND_DEST', '<b>ISLM_QBGRFC_INBOUND_DEST</b>...'), f('pf', 'ISLM_', '...queue prefix <b>ISLM_</b>.'), ok('Save', 'Save.')],
    9: [{ click: '.sg-tabs a[data-tab="sch"]', n: 'Tab <b>Scheduler: App Server</b>.', after: 300 }, { click: '#bgSchCreate', n: '<b>Create</b>, type Inbound...', after: 400 },
      sel('dest', 'ISLM_QBGRFC_INBOUND_DEST', '...destination ISLM_QBGRFC_INBOUND_DEST.'), ok('Save', 'Save: ISLM deployments run in this queue.')] };
  /* ---------- ISLM setup: OAuth to SAP AI Core ---------- */
  const SAH = r => '#/cockpit/sa/sa-ai/' + r;
  const RCS = ['ailaunchpad_aicore_admin_editor', 'ailaunchpad_allow_all_resourcegroups', 'ailaunchpad_connections_editor', 'ailaunchpad_genai_manager', 'ailaunchpad_mloperations_editor'];
  const akey = (inst, key) => (AIC.keys().find(z => z.inst.name === inst && z.key.name === key) || {}).j || {};
  const saAi = () => (S.subaccounts || []).find(x => x.id === 'sa-ai') || {};
  const hasInst = n => (saAi().insts || []).some(i => i.name === n);
  const instRow = n => () => [...document.querySelectorAll('table.is-tbl tr[data-row]')].find(r => r.textContent.includes(n));
  const newInst = (svcName, svcId, plan, name, extra) => onlyIf(() => !hasInst(name), [{ go: SAH('instances'), n: '<b>Instances and Subscriptions</b> of AI-Dev.' }, { click: '#isCreate', n: '<b>Create</b>.', after: 700 },
    sel('svc', svcId, `Service <b>${svcName}</b>...`), { pause: 400 }, sel('plan', plan, `...plan <b>${plan}</b>...`), { pause: 300 }, sel('renv', 'Other', '...runtime environment <b>Other</b> (an ABAP system is not in Cloud Foundry)...'),
    f('name', name, `...name <b>${name}</b>.`), ok('Next Step', 'Next Step.', 500), ...(extra || []), ok('Next Step', undefined, 500), ok('Create', 'Review, then <b>Create</b>.', 800),
    { js: async () => { document.querySelectorAll(D).forEach(d => { d.open = false; }); await w8(300); } }, { until: () => hasInst(name) }]);
  const binding = (inst, key, params) => [{ go: SAH('instances') }, { click: instRow(inst), n: `Open <b>${inst}</b>.`, after: 900 }, { click: '#isDetKey', n: '<b>Create</b> a service binding (service key).', after: 600 },
    f('name', key, `Name <b>${key}</b>.`), ...(params ? [f('params', params, 'Parameters: the X.509 credential type with your certificate.')] : []), ok('Create', 'Create. Its JSON holds clientid, clientsecret, url and serviceurls.AI_API_URL.', 900)];
  const strustImport = (pse, n) => [{ go: '#/s4/gui/STRUST', n: '<b>/nSTRUST</b>.' },
    { click: () => { const b = document.getElementById('stEdit'); return b && /Change/.test(b.textContent) ? b : null; }, opt: true, n: '<b>Change</b> mode.', after: 300 },
    { click: `#stTree [data-pse="${pse}"]`, n, after: 300 }, { click: '#stImpCert', n: '<b>Import certificate</b>...', after: 400 }, up('abap-islm', 'DigiCertGlobalRootG2.crt.pem', 'application/x-pem-file'),
    { at: `${D} ui5-file-uploader`, n: '...<b>DigiCertGlobalRootG2.crt.pem</b>, the root of the SAP AI Core server certificate.' }, ok('Continue', 'Continue.', 400),
    { click: '#stAddList', n: '<b>Add to Certificate List</b>.', after: 300 }, { click: '#sgSave', n: 'Save.', after: 400 }];
  const oauthClient = (name, prof, keyFn, n) => [{ go: '#/s4/gui' }, ...cmd('/nOA2C_CONFIG'), { click: '#oaCreate', n: '<b>Create</b>.', after: 400 },
    sel('profile', prof, `Profile <b>${prof}</b>...`), f('name', name, `...configuration name <b>${name}</b>...`), f('cid', () => keyFn().clientid, '...client ID = clientid of the binding.'), ok('OK', 'OK.', 400),
    ...(n || [{ type: '.oa input[data-k="secret"]', v: () => keyFn().clientsecret, n: 'The client secret...' }]),
    { type: '.oa input[data-k="token"]', v: () => String(keyFn().url).replace(/^https:\/\//, '') + '/oauth/token', n: '...the token endpoint: url of the binding without https:// plus /oauth/token. Client authentication Basic, grant type Client Credentials.' },
    { click: '#oaSave', n: '<b>Save</b>.', after: 400 }];
  const cfgCheck = [{ go: '#/s4/gui' }, ...cmd('/nISLM_REUSE_CFGV'), { click: '#cfgList tr:nth-child(2)', n: 'The usage type row...', after: 300 }, { click: '#cfgCheck', n: '...<b>Check Connection</b>.', after: 600 }, { at: D, n: '<b>READY</b>: S4D reaches SAP AI Core.' }, ok('OK', 'OK.')];
  PR.SHOW['abap-islm-setup-oauth'] = {
    pre: [['abap-islm-setup-prepare', [0, 1, 2, 3, 4, 5, 7, 8, 9]]],
    intro: ['AI-Dev has the entitlements.', 'An SAP AI Core instance only for S4D.', 'Its binding holds the credentials.', 'For the work in SAP AI Launchpad.', '', 'Only for the grounding tutorial.', 'S4D must trust the SAP AI Core server.', 'S4D gets tokens with the client credentials.', 'The HTTP destination to the AI API.', 'ISLM ties a usage type to the destination.'],
    0: [{ go: SAH('entitlements'), n: 'Cockpit › <b>AI-Dev</b> › Entitlements: SAP AI Core <b>extended</b> and SAP AI Launchpad <b>standard</b> are there.' }],
    1: newInst('SAP AI Core', 'aicore', 'extended', 'ai-core-islm').concat([{ go: SAH('instances') }, { at: { text: 'ai-core-islm', sel: 'table.is-tbl tr' }, n: '<b>ai-core-islm</b>, plan extended.' }]),
    2: binding('ai-core-islm', 'api-binding'),
    3: [{ go: SAH('users'), n: 'AI-Dev › Security › <b>Users</b>.' }, { click: () => [...document.querySelectorAll('tr, ui5-table-row, ui5-li')].find(r => S.me && r.textContent.includes(S.me.email)), n: 'Your user.', after: 700 },
      { click: { btn: 'Assign Role Collection' }, n: '<b>Assign Role Collection</b>.', after: 600 },
      { js: async () => { const tb = document.querySelector(`${D} ui5-table`); const sl = tb && tb.querySelector('ui5-table-selection-multi'); if (sl) { const keys = [...tb.querySelectorAll('ui5-table-row')].map(r => r.getAttribute('row-key')).filter(k => RCS.includes(k)); sl.selected = keys.join(' '); sl.dispatchEvent(new Event('change', { bubbles: true })); } await w8(400); } },
      { at: `${D} ui5-table`, n: 'The five SAP AI Launchpad collections: aicore_admin_editor, allow_all_resourcegroups, connections_editor, genai_manager, mloperations_editor.' }, { click: '#arok', n: 'Assign.', after: 600 }],
    4: [{ go: '#/launchpad/workspaces', n: 'SAP AI Launchpad › <b>Workspaces</b>.' },
      ...onlyIf(() => !((S.ai || {}).connections || []).some(c => c.name === 'islm-tutorial'), [{ click: { btn: 'Add' }, n: '<b>Add</b> a connection.', after: 500 },
        f('name', 'islm-tutorial', 'Name <b>islm-tutorial</b>, with the values of api-binding:'), f('url', () => akey('ai-core-islm', 'api-binding').serviceurls.AI_API_URL), f('xsuaa', () => String(akey('ai-core-islm', 'api-binding').url).replace(/\/oauth\/token$/, '')),
        f('cid', () => akey('ai-core-islm', 'api-binding').clientid), f('csec', () => akey('ai-core-islm', 'api-binding').clientsecret, 'AI API URL, XSUAA URL, client ID and secret.'), { click: `${D} ui5-button.ok`, n: 'Create.', after: 1200 }])],
    5: [{ at: 'body', n: 'Optional: the grounding tutorial needs the label <b>ext.ai.sap.com/document-grounding = true</b> on resource group default (PATCH /v2/admin/resourceGroups/default in the API Client). Skipped here.' }],
    6: strustImport('SSLC DFAULT', 'PSE <b>SSL client SSL Client (Standard)</b>.'),
    7: oauthClient('ISLM_OAUTH', 'ISLM_SAPGENAI_OAUTH_PRF_HCP', () => akey('ai-core-islm', 'api-binding')),
    8: [{ go: '#/s4/gui/SM59', n: '<b>/nSM59</b>.' }, { click: '#smCreate', n: '<b>Create</b>.', after: 400 }, f('name', 'ISLM_REUSE_CONNECTION', 'Destination <b>ISLM_REUSE_CONNECTION</b>...'), sel('type', 'G HTTP', '...type <b>G</b> (HTTP to an external server).'), ok('Continue', 'Continue.', 400),
      { type: 'input[data-k="host"]', v: () => akey('ai-core-islm', 'api-binding').serviceurls.AI_API_URL.replace(/^https:\/\//, ''), n: 'Host = AI_API_URL without https://...' }, { type: 'input[data-k="port"]', v: '443', n: '...port 443...' }, { type: 'input[data-k="prefix"]', v: '/', n: '...path prefix /.' },
      { click: '.sg-tabs a[data-tab="logon"]', n: 'Tab <b>Logon & Security</b>.', after: 300 }, { click: '#smOauth', n: '<b>OAuth Settings</b>...', after: 400 }, sel('cfg', 'ISLM_OAUTH', '...configuration ISLM_OAUTH.'), ok('Save', 'Save.', 400),
      { click: 'input[data-ssl="1"]', n: 'SSL <b>Active</b>, PSE Standard.', after: 200 }, { js: async () => { const s0 = document.getElementById('smPse'); if (s0) { s0.value = 'SSLC DFAULT'; s0.dispatchEvent(new Event('change', { bubbles: true })); } await w8(300); } },
      { click: '#sgSave', n: 'Save.', after: 400 }, { click: '#smTest', n: '<b>Connection Test</b>.', after: 500 }, { at: '#smTestRes', n: 'HTTP 200.' }],
    9: [{ go: '#/s4/gui' }, ...cmd('/nISLM_REUSE_CFGV'), { click: '#cfgNew', n: '<b>New Entries</b>.', after: 400 }, sel('usage', 'Stateless - Customer', 'Usage type <b>Stateless - Customer</b>...'), sel('conn', 'ISLM_REUSE_CONNECTION', '...connection ISLM_REUSE_CONNECTION.'), ok('Save', 'Save.', 400),
      { click: '#cfgList tr:nth-child(2)', n: 'Select it...', after: 300 }, { click: '#cfgCheck', n: '...<b>Check Connection</b>.', after: 600 }, { at: D, n: '<b>READY</b> with ISLM_OAUTH.' }, ok('OK', 'OK.')] };
  /* ---------- ISLM setup: mTLS ---------- */
  const T = {};
  const nsel = (s0, v) => ({ js: async () => { const el = document.querySelector(s0); if (el) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); } await w8(300); } });
  const destKey = () => { const i = (saAi().insts || []).find(x => x.name === 'destination-instance'); const k = i && i.keys && i.keys[0]; const j = k && k.json; return (typeof j === 'string' ? JSON.parse(j) : j) || {}; };
  const termTail = re => { const sp = PR.SH.sp0(); const t = sp && sp.terms.find(x => x.id === sp.curTerm); const all = t ? t.lines.map(l => l.t).join('\n') : ''; const m = all.match(re); return m ? m[m.length - 1] : ''; };
  const islmPse = () => (S4.X().strust.pses || []).find(z => z.id === 'SSLC ISLM');
  PR.SHOW['abap-islm-setup-mtls'] = {
    pre: [['abap-islm-setup-prepare', [0, 1, 2, 3, 4, 5, 7, 8, 9]], ['abap-islm-setup-oauth', [1, 2, 3, 4, 6, 7, 8, 9]]],
    intro: ['mTLS: S4D proves itself with a client certificate instead of a secret.', 'The Destination service hands out the certificate.', '', 'STRUST keeps one PSE per SSL client identity.', '', 'SAP AI Core must know that certificate.', 'A binding of type X.509.', '', 'A second OAuth client, now with the certificate.', '', ''],
    0: [{ go: SAH('destcerts'), n: 'AI-Dev › Connectivity › <b>Destination Certificates</b>.' }, { click: '#dcCreate', n: '<b>Create</b> (Generate).', after: 500 },
      { type: 'ui5-input[data-k="name"]', v: 'DEV', n: 'Name <b>DEV</b>...' }, { pick: 'ui5-select[data-k="ext"]', v: 'PEM', n: '...type <b>PEM</b>...' }, { type: 'ui5-input[data-k="cn"]', v: 'DEV', n: '...common name DEV...' }, { type: 'ui5-input[data-k="pw"]', v: 'Dev#2026', n: '...and a password.' },
      { click: '#dcSave', n: 'Generate.', after: 800 }],
    1: [...newInst('Destination', 'destination', 'lite', 'destination-instance'), ...binding('destination-instance', 'api-binding')],
    2: [...space(), { term: () => { const k = destKey(); return `curl -X POST "${k.url}/oauth/token" -u "${k.clientid}:${k.clientsecret}" -d grant_type=client_credentials`; }, cwd: '/home/user/projects', n: 'A token for the Destination service: uaa url + /oauth/token with the binding\'s client ID and secret. (SAP uses Postman; curl does the same.)', n2: 'The access_token.' },
      { js: async () => { T.tok = (termTail(/"access_token"\s*:\s*"[^"]+"/g) || '').replace(/.*:\s*"|"$/g, ''); } },
      { term: () => `curl -H "Authorization: Bearer ${T.tok}" ${destKey().uri}/destination-configuration/v1/subaccountCertificates/DEV.pem`, n: 'GET <b>/destination-configuration/v1/subaccountCertificates/DEV.pem</b>.', n2: 'Its <b>Content</b> is the certificate with its key, Base64 encoded: save it decoded as client_certificate.pem.' },
      { js: async () => { const c = (termTail(/"Content"\s*:\s*"[^"]+"/g) || '').replace(/.*:\s*"|"$/g, ''); try { T.pem = atob(c); } catch (e) { T.pem = ''; } const sp = PR.SH.sp0(); if (sp && T.pem) { BAS.fs.write(sp, '/home/user/projects/client_certificate.pem', T.pem); save(); render(); } } }],
    3: [{ go: '#/s4/gui/STRUST', n: '<b>/nSTRUST</b>.' }, { click: '#sgMenu1', n: 'Environment...', after: 300 }, { click: { menu: 'SSL Client Identities' }, n: '...<b>SSL Client Identities</b>.', after: 400 },
      { click: '#idEdit', n: 'Edit...', after: 300 }, { click: '#idNew', n: '...New Entries.', after: 400 }, f('id', 'ISLM', 'Identity <b>ISLM</b>...'), f('d', 'ISLM Tutorial', '...description ISLM Tutorial.'), ok('Save', 'Save.', 300), ok('Continue', undefined, 300), { click: '#sgBack', n: 'Back.', after: 400 }],
    4: [{ click: () => { const b = document.getElementById('stEdit'); return b && /Change/.test(b.textContent) ? b : null; }, opt: true, n: '<b>Change</b> mode.', after: 300 },
      { click: '#sgMenu0', n: 'PSE...', after: 300 }, { click: { menu: 'Import' }, n: '...<b>Import</b>.', after: 400 },
      { js: async () => { const el = document.querySelector(`${D} ui5-file-uploader`); if (el) el.dispatchEvent(new CustomEvent('change', { detail: { files: [new File([T.pem || ''], 'client_certificate.pem', { type: 'text/plain' })] } })); await w8(500); } },
      { at: `${D} ui5-file-uploader`, n: '<b>client_certificate.pem</b>...' }, f('pw', 'Dev#2026', '...with the password of DEV.'), ok('Continue', 'Continue.', 400),
      { click: '#sgMenu0', n: 'PSE › <b>Save As</b>...', after: 300 }, { click: { menu: 'Save As' }, after: 400 }, sel('id', 'ISLM', '...SSL Client <b>ISLM</b>.'), ok('Continue', 'Continue.', 400)],
    5: [{ click: '#stOwnSubj', n: 'Double-click the own certificate...', after: 300 }, { click: '#stExport', n: '...<b>Export certificate</b>...', after: 400 }, { at: D, n: '...as DEV.pem, Base64.' }, ok('Save', 'Save.', 500)],
    6: binding('ai-core-islm', 'api-binding-mtls', () => JSON.stringify({ xsuaa: { 'credential-type': 'x509', x509: { certificate: S4.certPem(islmPse().own).trim() } }, 'hide-certificate': true }, null, 2)),
    7: [{ go: '#/s4/gui/STRUST' }, { click: '#stTree [data-pse="SSLC ISLM"]', n: 'PSE <b>SSL client ISLM Tutorial</b>.', after: 300 },
      { click: () => { const b = document.getElementById('stEdit'); return b && /Change/.test(b.textContent) ? b : null; }, opt: true, after: 300 },
      { click: '#stImpCert', n: '<b>Import certificate</b> DigiCertGlobalRootG2.crt.pem...', after: 400 }, up('abap-islm', 'DigiCertGlobalRootG2.crt.pem', 'application/x-pem-file'), ok('Continue', undefined, 400),
      { click: '#stAddList', n: '...<b>Add to Certificate List</b>.', after: 300 }, { click: '#sgSave', n: 'Save.', after: 400 }],
    8: [{ go: '#/s4/oa2c', n: '<b>OA2C_CONFIG</b>.' }, { click: '#oaCreate', n: '<b>Create</b>.', after: 400 }, sel('profile', 'ISLM_SAPGENAI_OAUTH_PRF_HCP', 'Profile ISLM_SAPGENAI_OAUTH_PRF_HCP...'), f('name', 'ISLM_OAUTH_MTLS', '...name <b>ISLM_OAUTH_MTLS</b>...'),
      f('cid', () => akey('ai-core-islm', 'api-binding-mtls').clientid, '...client ID of api-binding-mtls.'), ok('OK', 'OK.', 400),
      nsel('.oa select[data-k="auth"]', 'Client Certificate'), { at: '.oa select[data-k="auth"]', n: 'Client authentication <b>Client Certificate</b>: no secret.' },
      { type: '.oa input[data-k="token"]', v: () => String(akey('ai-core-islm', 'api-binding-mtls').certurl).replace(/^https:\/\//, '') + '/oauth/token', n: 'Token endpoint: <b>certurl</b> of the binding + /oauth/token...' },
      { type: '.oa input[data-k="alias"]', v: () => String(akey('ai-core-islm', 'api-binding-mtls').certurl).replace(/^https:\/\//, '') + '/oauth/token' },
      nsel('.oa select[data-k="pse"]', 'SSLC ISLM'), { at: '.oa select[data-k="pse"]', n: '...SSL client PSE <b>ISLM</b>.' }, { click: '#oaSave', n: 'Save.', after: 400 }],
    9: [{ go: '#/s4/gui/SM59', n: '<b>SM59</b>.' }, { click: '[data-dest="ISLM_REUSE_CONNECTION"]', n: 'ISLM_REUSE_CONNECTION...', after: 400 }, { click: '#smEdit', n: '...Change.', after: 300 },
      { click: '.sg-tabs a[data-tab="logon"]', after: 300 }, { click: '#smOauth', n: 'OAuth Settings...', after: 400 }, sel('cfg', 'ISLM_OAUTH_MTLS', '...now <b>ISLM_OAUTH_MTLS</b>.'), ok('Save', undefined, 400), { click: '#sgSave', n: 'Save.', after: 400 }],
    10: cfgCheck };
  PR.SH.abap = { f, sel, ok, chk, enter, cmd, up, row, D, w8, SAH, akey, newInst, binding, strustImport, oauthClient, cfgCheck, hasInst };
})();
