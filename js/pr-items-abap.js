/* Practice phase 8a: ABAP AI with SAP AI Core through ISLM (area 'abap'), 7 tutorials on the practice system S4D
   (s4-core.js: SAP GUI, SNOTE, STC01, SU01, SBGRFCCONF; s4-sec.js: STRUST, OA2C_CONFIG, SM59, ISLM_REUSE_CFGV;
   s4-islm.js: apps F4469/F4470 and the ABAP AI SDK runtime; s4-adt.js: Eclipse ADT and VS Code with the ADT MCP server).
   Every step reads the saved S/4 model (S.s4x), the cockpit model of AI-Dev or a practice event, so a step is done
   only when the action was really carried out and saved. Later tutorials name the artifacts of the earlier ones. */
'use strict';
(function () {
  if (!window.PR) return;
  const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const SA = 'AI-Dev'; const INST = 'ai-core-islm'; const KEY = 'api-binding'; const KEY2 = 'api-binding-mtls'; const CONN = 'islm-tutorial';
  const OA = 'ISLM_OAUTH'; const OA2 = 'ISLM_OAUTH_MTLS'; const DEST = 'ISLM_REUSE_CONNECTION'; const USAGE = 'Stateless - Customer'; const RG = 'default';
  const PROF = 'ISLM_SAPGENAI_OAUTH_PRF_HCP'; const ROLE = 'Z_BR_ANALYTICS_SPECIALIST'; const INB = 'ISLM_QBGRFC_INBOUND_DEST'; const SUP = 'BGRFC_SUPERVISOR';
  const RCS = ['ailaunchpad_aicore_admin_editor', 'ailaunchpad_allow_all_resourcegroups', 'ailaunchpad_connections_editor', 'ailaunchpad_genai_manager', 'ailaunchpad_mloperations_editor'];
  const FILES = 'practice/abap-islm/';
  const dl = (f, l) => `<a href="${FILES}${f}" download>${esc(l || f.split('/').pop())}</a>`;
  const has = () => typeof S !== 'undefined' && S && window.S4;
  const X = () => has() ? S4.X() : null;
  const sa = () => (typeof S !== 'undefined' && S && S.subaccounts || []).find(s => s.name === SA) || {};
  const inst = (n, svc) => (sa().insts || []).find(i => i.name === n && (!svc || i.svc === svc));
  const key = (n, k) => { const i = inst(n); return i && (i.keys || []).find(z => z.name === k); };
  const akey = (n, k) => (window.AIC ? AIC.keys() : []).find(z => z.inst && z.inst.name === n && z.key && z.key.name === k);
  const me = () => (sa().users || []).find(u => S.me && u.email === S.me.email) || {};
  const pse = id => ((X() || {}).strust || { pses: [] }).pses.find(p => p.id === id);
  const trusts = id => { const p = pse(id); return !!p && (p.certs || []).some(c => c.fp === '0E3E2A07'); };
  const oa = n => ((X() || {}).oa2c || []).find(o => o.name === n);
  const dest = n => ((X() || {}).sm59 || []).find(d => d.name === n);
  const reuse = () => ((X() || {}).reuse || []).find(r => r.usage === USAGE);
  const ints = n => ((X() || {}).ints || []).find(s => s.name === n);
  const intm = (s, n) => { const z = ints(s); return z && (z.models || []).find(q => q.name === n); };
  const dep = n => ((X() || {}).deps || []).find(d => d.ints === n);
  const cls = n => ((X() || {}).classes || {})[n];
  const tpl = (s, n, id) => { const q = intm(s, n); return q && (q.templates || []).find(t => t.id === id); };
  const vsc = () => (X() || {}).vsc || { set: {}, allow: {} };
  const GUI = t => `#/s4/gui/${t}`; const F69 = '#/s4/app/F4469'; const F70 = '#/s4/app/F4470';
  const SAH = p => `#/cockpit/sa/sa-ai/${p}`;

  // AI-Dev needs the SAP AI Launchpad role collection for all resource groups (added to the catalog after the seed)
  const RC_DESC = { ailaunchpad_allow_all_resourcegroups: 'Access to all resource groups of the connected SAP AI Core instances', ailaunchpad_genai_manager: 'Generative AI hub apps without administration', ailaunchpad_aicore_admin_editor: 'SAP AI Core administration apps', ailaunchpad_connections_editor: 'Create and edit connections to SAP AI Core', ailaunchpad_mloperations_editor: 'ML Operations apps' };
  const ensureRc = () => { try { const s = sa(); if (!s.rcs) return; const miss = RCS.filter(n => !s.rcs.some(r => r.name === n)); if (!miss.length) return; miss.forEach(n => s.rcs.push({ name: n, desc: RC_DESC[n] || n, roles: [n], fromApp: 'ai-launchpad' })); save(); } catch (e) { /* not loaded yet */ } };
  window.addEventListener('hashchange', () => { if (/^#\/(cockpit|practice)/.test(location.hash)) ensureRc(); });
  setTimeout(ensureRc, 0);

  PR.USE_AREA.abap = [['ABAP system', `${m('S4D')} client ${m('100')}, user ${m('DEVELOPER')} (product switcher › SAP S/4HANA (S4D)). SAP GUI: ${m('#/s4/gui')}; SAP Fiori launchpad: ${m('#/s4')}.`],
    ['Subaccount', `${m(SA)}: SAP AI Core instance ${m(INST)} (plan extended) with binding ${m(KEY)}, SAP AI Launchpad connection ${m(CONN)}, resource group ${m(RG)}.`],
    ['Connection in S4D', `OAuth client ${m(OA)} (later ${m(OA2)}), RFC destination ${m(DEST)}, usage type ${m(USAGE)}.`],
    ['Files', `${dl('DigiCertGlobalRootG2.crt.pem')}, ${dl('TCI_3513374.SAR')}, ${dl('execution_flow_template_orchestration.json')}, ${dl('execution_flow_template_grounding.json')}, five guidelines in ${m(FILES + 'grounding/')}`]];

  /* 1 ---------- prepare S4D ---------- */
  PR.tut('abap-islm-setup-prepare', {
    about: `Bring the practice system ${'S4D'} to the state ISLM needs: the ISLM SAP Notes, the business role for the two ISLM apps, and the bgRFC queue that deploys intelligent scenarios.`,
    learn: ['Downloading and implementing SAP Notes with SNOTE, including a TCI note', 'Generating a business role from SAP content with task list SAP_FIORI_CONTENT_ACTIVATION (STC01)', 'Assigning the role in SU01 and finding the ISLM apps in the Analytics space', 'bgRFC: supervisor destination, inbound destination with queue prefix, scheduler'],
    use: [['System', `${m('S4D')} client 100, user ${m('DEVELOPER')}: <a href="#/s4/gui">SAP GUI</a>`], ['SAP Notes', `${m('3513374')} (TCI), ${m('3490653')}, ${m('3668194')}, ${m('3682148')}, ${m('3700379')}`], ['TCI file', dl('TCI_3513374.SAR')],
      ['Business role', `${m('SAP_BR_ANALYTICS_SPECIALIST')} copied to ${m(ROLE)}`], ['bgRFC', `supervisor ${m(SUP)} with user ${m('BGRFC_SUPER')}, inbound ${m(INB)} with prefix ${m('ISLM_')}`]],
    steps: [
      { t: 'Log on to S4D', d: `Open <a href="#/s4/gui">SAP GUI for S4D</a> (client 100, DEVELOPER). In the command field type ${code('/nSNOTE')} and press Enter.`, go: '#/s4/gui', ok: x => x.did('s4-tx', e => e.code === 'SNOTE') },
      { t: 'Download the five ISLM notes', d: `SNOTE › <b>Download SAP Note</b>: enter ${code('3513374 3490653 3668194 3682148 3700379')} (one per line in the multiple selection) and Execute.`, go: GUI('SNOTE'),
        ok: () => has() && S4.REQ_NOTES.every(k => !!X().notes[k]) },
      { t: 'Upload the TCI and implement note 3513374', d: `Note 3513374 ships a Transport-Based Correction Instruction. Choose <b>Upload TCI</b> with ${dl('TCI_3513374.SAR')}, then select the note, <b>Implement SAP Note</b>, confirm and create a workbench request.`, go: GUI('SNOTE'),
        ok: () => has() && (X().notes['3513374'] || {}).impl === 'Completely implemented' },
      { t: 'Implement the other notes', d: 'Implement 3490653, 3668194, 3682148 and 3700379 the same way. A note SNOTE reports as "Cannot be implemented" (already in your support package) gets <b>Set Processing Status › Not Relevant</b>.', go: GUI('SNOTE'), ok: () => has() && S4.notesOk() },
      { t: `Generate ${ROLE} with STC01`, d: `${code('/nSTC01')}, task list ${code('SAP_FIORI_CONTENT_ACTIVATION')}, <b>Fill Parameters</b> of the role task with ${code('SAP_BR_ANALYTICS_SPECIALIST')} (prefix Z), then Execute. The run copies it to ${m(ROLE)}.`, go: GUI('STC01'),
        ok: () => has() && X().roles.includes(ROLE) },
      { t: 'Assign the role to DEVELOPER', d: `${code('/nSU01')}, user ${code('DEVELOPER')}, Change, tab Roles: add ${m(ROLE)} and Save.`, go: GUI('SU01'), ok: () => has() && S4.hasRole(ROLE) },
      { t: 'Find the ISLM apps', d: `${code('/n/UI2/FLP')} opens the SAP Fiori launchpad. Space <b>Analytics</b> now shows <b>Intelligent Scenarios</b> (F4469) and <b>Intelligent Scenario Management</b> (F4470).`, go: '#/s4', ok: x => x.did('s4-flp', e => !!e.analytics) },
      { t: 'bgRFC supervisor destination', d: `${code('/nSBGRFCCONF')}, tab Define Supervisor Dest.: <b>Create</b>, destination ${code(SUP)}, user ${code('BGRFC_SUPER')}, a password, <b>Create User</b>, Save.`, go: GUI('SBGRFCCONF'), ok: () => has() && !!X().bgrfc.sup },
      { t: 'bgRFC inbound destination for ISLM', d: `Tab Define Inbound Dest.: <b>Create</b> ${code(INB)} with queue prefix ${code('ISLM_')}, Save.`, go: GUI('SBGRFCCONF'), ok: () => has() && X().bgrfc.inb.some(i => i.name === INB && i.prefixes.some(p => /^ISLM_?$/i.test(p))) },
      { t: 'Scheduler for the inbound destination', d: `Tab Scheduler: App Server: <b>Create</b>, type Inbound, destination ${code(INB)}, Save. ISLM deployments run in this queue.`, go: GUI('SBGRFCCONF'), ok: () => has() && S4.bgrfcOk() },
    ],
  });

  /* 2 ---------- BTP side and OAuth (client secret) ---------- */
  const S_CHECK = (o, t) => ({ t: t || `Check the connection in ISLM_REUSE_CFGV`, d: `${code('/nISLM_REUSE_CFGV')}: ${o ? '' : `<b>New Entries</b>: usage type ${m(USAGE)}, connection ${m(DEST)}, resource group ${m(RG)}, Save. `}Select the line and <b>Check Connection</b>: status READY${o ? ` with OAuth config ${m(o)}` : ''}.`, go: GUI('ISLM_REUSE_CFGV'),
    ok: x => !!reuse() && reuse().conn === DEST && reuse().rg === RG && x.did('islm-check', e => e.ok && e.usage === USAGE && (!o || e.oauth === o)) });
  PR.tut('abap-islm-setup-oauth', {
    about: `Create the SAP AI Core instance ISLM uses, and connect S4D to it: trust the AI API's certificate, an OAuth 2.0 client with the binding's client secret, an RFC destination, and the usage type.`,
    learn: ['SAP AI Core instance and binding for an ABAP system', 'SAP AI Launchpad role collections and a connection to the instance', 'STRUST: trusting the server certificate of SAP AI Core', 'OA2C_CONFIG with profile ISLM_SAPGENAI_OAUTH_PRF_HCP', 'SM59 HTTP destination with OAuth settings', 'ISLM_REUSE_CFGV usage type and connection check'],
    use: [['Subaccount', m(SA)], ['Instance', `${m(INST)} (SAP AI Core, plan extended, runtime Other) with binding ${m(KEY)}`], ['Role collections', RCS.map(m).join(', ')], ['Launchpad connection', m(CONN)],
      ['Root certificate', dl('DigiCertGlobalRootG2.crt.pem')], ['S4D', `OAuth client ${m(OA)}, RFC destination ${m(DEST)}, usage type ${m(USAGE)}, resource group ${m(RG)}`], ['Needs', `tutorial ${m('Configure Your SAP S/4HANA System for ISLM')} (notes, role, bgRFC)`]],
    steps: [
      { t: 'Check the entitlements of AI-Dev', d: `Cockpit › ${m(SA)} › Entitlements: ${m('SAP AI Core')} plan ${m('extended')} and ${m('SAP AI Launchpad')} plan ${m('standard')} are there.`, go: SAH('entitlements'), ok: x => x.visited(/^#\/cockpit\/sa\/sa-ai\/entitlements/) },
      { t: `Create the instance ${INST}`, d: `${m(SA)} › Services › Instances and Subscriptions › <b>Create</b>: service SAP AI Core, plan extended, runtime environment Other, name ${code(INST)}.`, go: SAH('instances'), ok: () => !!inst(INST, 'aicore') && inst(INST).plan === 'extended' },
      { t: `Create the binding ${KEY}`, d: `Open ${m(INST)} › <b>Create</b> service binding ${code(KEY)} (no parameters). Download it: clientid, clientsecret, url and serviceurls.AI_API_URL go into S4D.`, go: SAH('instances'), ok: () => !!key(INST, KEY) },
      { t: 'Assign the SAP AI Launchpad role collections', d: `${m(SA)} › Security › Users › your user › <b>Assign Role Collection</b>: ${RCS.map(m).join(', ')}.`, go: SAH('users'), ok: () => { ensureRc(); return RCS.every(r => (me().rcs || []).includes(r)); } },
      { t: `Connect SAP AI Launchpad to ${INST}`, d: `Open SAP AI Launchpad (Go to Application) › Administration › Connections › <b>Add</b>: name ${code(CONN)}, service key of ${m(KEY)} (upload the downloaded file).`, go: '#/launchpad',
        ok: () => ((S.ai || {}).connections || []).some(c => c.name === CONN) },
      { t: 'Optional: label the resource group for grounding', d: `For the grounding tutorial the resource group needs the label ${code('ext.ai.sap.com/document-grounding')} = ${code('true')}. In the API Client: auth mode <b>OAuth 2.0</b> with the binding's url + /oauth/token, client ID and secret, <b>Get Access Token</b>, then ${code(`PATCH {AI_API_URL}/v2/admin/resourceGroups/${RG}`)} with body ${code('{"labels":[{"key":"ext.ai.sap.com/document-grounding","value":"true"}]}')}.`, go: '#/api-client', optional: true,
        ok: x => x.did('apic-send', e => e.method === 'PATCH' && /\/v2\/admin\/resourceGroups\/default/.test(e.url) && e.status < 300) },
      { t: 'Trust SAP AI Core in STRUST', d: `${code('/nSTRUST')}, <b>Change</b>, PSE <b>SSL client SSL Client (Standard)</b>: <b>Import certificate</b> ${dl('DigiCertGlobalRootG2.crt.pem')}, <b>Add to Certificate List</b>, Save.`, go: GUI('STRUST'), ok: () => trusts('SSLC DFAULT') },
      { t: `OAuth 2.0 client ${OA}`, d: `${code('/nOA2C_CONFIG')} › <b>Create</b>: profile ${code(PROF)}, configuration name ${code(OA)}, client ID = clientid of ${m(KEY)}. Then client secret, token endpoint (url of the binding without https:// plus ${code('/oauth/token')}), client authentication Basic, SSL client PSE Standard, grant type Client Credentials. Save.`, go: '#/s4/oa2c',
        ok: () => { const o = oa(OA); const k = akey(INST, KEY); return !!o && !!k && o.profile === PROF && o.auth === 'Basic' && o.grant === 'Client Credentials' && o.clientId === k.j.clientid && !!o.secret; } },
      { t: `RFC destination ${DEST}`, d: `${code('/nSM59')} › <b>Create</b>: destination ${code(DEST)}, type G. Technical Settings: host = AI_API_URL without https://, port ${code('443')}, path prefix ${code('/')}. Logon & Security: OAuth Settings › ${m(OA)}, SSL Active, PSE Standard. Save. <b>Connection Test</b> answers 200.`, go: GUI('SM59'),
        ok: x => { const d = dest(DEST); return !!d && d.type === 'G' && !!d.ssl && !!d.oauth && d.oauth.cfg === OA && x.did('sm59-test', e => e.name === DEST && e.ok); } },
      S_CHECK(null),
    ],
  });

  /* 3 ---------- mTLS ---------- */
  PR.tut('abap-islm-setup-mtls', {
    about: `Replace the client secret with a client certificate: get a certificate from the Destination service, make it the S4D client identity, bind SAP AI Core with that certificate (X.509), and switch the RFC destination to the mTLS OAuth client.`,
    learn: ['Destination certificates and reading them with the Destination service REST API', 'SSL client identities and importing a PSE in STRUST', 'X.509 bindings of SAP AI Core (credential-type x509, certurl)', 'OAuth client authentication with a client certificate'],
    use: [['Subaccount', m(SA)], ['Certificate', `destination certificate ${m('DEV')} (PEM, common name DEV, 1 year, with a password)`], ['Destination instance', `${m('destination-instance')} (plan lite) with binding ${m(KEY)}`],
      ['S4D', `SSL client identity ${m('ISLM')} "ISLM Tutorial", OAuth client ${m(OA2)}, RFC destination ${m(DEST)} (from the previous tutorial)`], ['SAP AI Core', `binding ${m(KEY2)} on ${m(INST)}`], ['Needs', `tutorial ${m('Set Up SAP BTP and Integrate SAP AI Core with ISLM')}`]],
    steps: [
      { t: 'Generate the certificate DEV', d: `${m(SA)} › Connectivity › Destination Certificates › <b>Generate</b>: name ${code('DEV')}, type PEM, common name ${code('DEV')}, validity 1 year, a password you note, automatic renewal on.`, go: SAH('destcerts'),
        ok: () => (window.Cockpit && Cockpit.dcCerts && sa().id ? Cockpit.dcCerts(sa()) : []).some(c => c.name === 'DEV' && /pem/i.test(c.ext || '') && c.method === 'generated') },
      { t: 'A Destination service instance with a binding', d: `Create instance ${code('destination-instance')} (service Destination, plan lite, runtime Other) and on it the binding ${code(KEY)}.`, go: SAH('instances'), ok: () => !!inst('destination-instance', 'destination') && !!key('destination-instance', KEY) },
      { t: 'Read the certificate with the REST API', d: `API Client, auth mode <b>OAuth 2.0</b>: access token URL = uaa.url of the destination binding + ${code('/oauth/token')}, its client ID and secret, <b>Get Access Token</b>. Then ${code('GET {uri}/destination-configuration/v1/subaccountCertificates/DEV.pem')}. Base64-decode Content into ${code('client_certificate.pem')}.`, go: '#/api-client',
        ok: x => x.did('dest-cert-api', e => /^DEV(\.pem)?$/i.test(e.name) && e.sa === SA) },
      { t: 'SSL client identity ISLM', d: `${code('/nSTRUST')} › Environment › <b>SSL Client Identities</b> › Edit › New Entries: identity ${code('ISLM')}, description ${code('ISLM Tutorial')}, save in a customizing request.`, go: GUI('STRUST'), ok: () => has() && X().strust.idents.some(i => i.id === 'ISLM') },
      { t: 'Import the certificate as PSE ISLM', d: `STRUST in Change mode: PSE › <b>Import</b> ${code('client_certificate.pem')} with its password, then PSE › <b>Save As</b> › SSL Client ${code('ISLM')}.`, go: GUI('STRUST'), ok: () => { const p = pse('SSLC ISLM'); return !!p && !!p.own && !!p.key; } },
      { t: 'Export the own certificate', d: `In PSE ISLM double-click the own certificate and <b>Export certificate</b> as ${code('DEV.pem')} (Base64). It goes into the SAP AI Core binding.`, go: GUI('STRUST'), ok: x => x.did('strust', e => e.op === 'export' && e.pse === 'SSLC ISLM') },
      { t: `X.509 binding ${KEY2}`, d: `${m(INST)} › <b>Create</b> binding ${code(KEY2)} with parameters:` + pre('{\n  "xsuaa": {\n    "credential-type": "x509",\n    "x509": { "certificate": "-----BEGIN CERTIFICATE-----\\n...DEV.pem in one line...\\n-----END CERTIFICATE-----" }\n  },\n  "hide-certificate": true\n}'), go: SAH('instances'),
        ok: () => { const k = akey(INST, KEY2); const p = pse('SSLC ISLM'); return !!k && k.j['credential-type'] === 'x509' && !!k.j.certurl && !!k.key.ownCert && !!p && !!p.own && window.S4 && S4.parsePem(k.key.ownCert).some(c => c.fp === p.own.fp); } },
      { t: 'Trust SAP AI Core in PSE ISLM', d: `STRUST › PSE <b>SSL client ISLM Tutorial</b>: import ${dl('DigiCertGlobalRootG2.crt.pem')} and Add to Certificate List, Save.`, go: GUI('STRUST'), ok: () => trusts('SSLC ISLM') },
      { t: `OAuth 2.0 client ${OA2}`, d: `${code('/nOA2C_CONFIG')} › Create: profile ${code(PROF)}, name ${code(OA2)}, client ID = clientid of ${m(KEY2)}. Client authentication <b>Client Certificate</b>, mTLS token endpoint alias = certurl without https:// plus ${code('/oauth/token')}, SSL client PSE ${m('ISLM Tutorial')}, grant Client Credentials. Save.`, go: '#/s4/oa2c',
        ok: () => { const o = oa(OA2); const k = akey(INST, KEY2); return !!o && !!k && o.profile === PROF && o.auth === 'Client Certificate' && o.pse === 'SSLC ISLM' && o.clientId === k.j.clientid; } },
      { t: `Switch ${DEST} to ${OA2}`, d: `${code('/nSM59')} › ${m(DEST)} › Change › Logon & Security › OAuth Settings: ${m(OA2)}. Save.`, go: GUI('SM59'), ok: () => { const d = dest(DEST); return !!d && !!d.oauth && d.oauth.cfg === OA2; } },
      S_CHECK(OA2, `Check the connection again`),
    ],
  });

  /* helpers for the three scenario tutorials */
  const NEEDS = `tutorials ${m('Configure Your SAP S/4HANA System for ISLM')} and ${m('Set Up SAP BTP and Integrate SAP AI Core with ISLM')} (usage type ${USAGE} READY)`;
  const sCreate = (n, desc) => ({ t: `Create the intelligent scenario ${n}`, d: `SAP Fiori launchpad › Analytics › <b>Intelligent Scenarios</b> › Create › Create Side-by-Side: type Generative AI, name ${code(n)}, description ${code(desc)}, usage type ${m(USAGE)}. <b>Add Model</b>.`, go: F69,
    ok: () => !!ints(n) && ints(n).usage === USAGE });
  const sPublish = n => ({ t: `Publish ${n}`, d: `On the scenario: <b>Publish</b>, package ${code('$TMP')}, confirm. Status Published.`, go: F69, ok: () => !!ints(n) && ints(n).status === 'Published' && ints(n).pkg === '$TMP' });
  const sDeploy = (n, mn) => ({ t: `Deploy and activate ${n}`, d: `<b>Intelligent Scenario Management</b> › ${m(n)} › training ${m(mn)} › <b>Deploy</b>. When the status is Deployed: <b>Activate › For All</b>.`, go: F70,
    ok: () => { const d = dep(n); return !!d && d.status === 'Deployed' && d.active === 'For All'; } });
  const sClass = (c, n, extra) => ({ t: `Write the class ${c}`, d: `Eclipse with ADT (SAP Fiori launchpad › Your computer › Eclipse ADT), project ${m('S4D_100_developer_en')}: $TMP › New › ABAP Class ${code(c)} with interface ${code('if_oo_adt_classrun')}. In ${code('main')} call the ISLM ${extra}. Use ${code(`'${n}'`)} as intelligent scenario. Save (Ctrl+S) and activate (Ctrl+F3) without errors.`, go: '#/s4/adt',
    ok: () => { const k = cls(c); return !!k && !!k.active && !k.inactive && k.active.toUpperCase().includes(`'${n}'`); } });
  const sRun = (c, n, kind, f, txt) => ({ t: `Run ${c}`, d: `Run as › <b>ABAP Application (Console)</b> (F9). ${txt}`, go: '#/s4/adt',
    ok: x => x.did('abap-run', e => e.name === c && e.ok) && x.did('abap-ai', e => e.ints === n && e.kind === kind && e.ok && (!f || f(e))) });

  /* 4 ---------- simple scenario ---------- */
  PR.tut('abap-islm-simple-genai-scenario', {
    about: 'Your first ABAP AI scenario: an intelligent scenario with one large language model, deployed to SAP AI Core through ISLM, and an ABAP class that sends a prompt with the completion API of the ABAP AI SDK.',
    learn: ['Intelligent scenario (INTS) and intelligent scenario model (INTM)', 'Publishing to a package and deploying in Intelligent Scenario Management', 'cl_aic_islm_compl_api_factory, if_aic_completion_api and the message container', 'Running a console class in ADT'],
    use: [['Scenario', `${m('ZDEMO_INTS')} with model ${m('ZDEMO_INTM')}: provider Azure OpenAI, model ${m('gpt-5-mini')}`], ['Class', `${m('ZDEMO_ISLM_SIMPLE')} in ${m('$TMP')}`], ['Needs', NEEDS]],
    steps: [
      { t: 'Open Intelligent Scenarios', d: `${code('/n/UI2/FLP')} › space Analytics › <b>Intelligent Scenarios</b> (F4469).`, go: F69, ok: x => x.did('islm-app', e => e.app === 'F4469') },
      sCreate('ZDEMO_INTS', 'Simple ABAP AI demo'),
      { t: 'Model ZDEMO_INTM', d: `Model name ${code('ZDEMO_INTM')}, provider Azure OpenAI, large language model ${code('gpt-5-mini')}. Save.`, note: `SAP's tutorial takes ${code('gpt-4.1-mini')}, which is deprecated.`, go: F69, ok: () => { const q = intm('ZDEMO_INTS', 'ZDEMO_INTM'); return !!q && ['gpt-5-mini', 'gpt-4.1-mini'].includes(q.model); } },
      sPublish('ZDEMO_INTS'), sDeploy('ZDEMO_INTS', 'ZDEMO_INTM'),
      sClass('ZDEMO_ISLM_SIMPLE', 'ZDEMO_INTS', `completion API: ${code("cl_aic_islm_compl_api_factory=>get( )->create_instance( islm_scenario = 'ZDEMO_INTS' )")}, ${code('execute_for_string( )')} or a message container, then ${code('out->write( )')} of the answer. Catch ${code('cx_aic_api_factory')} and ${code('cx_aic_completion_api')}`),
      sRun('ZDEMO_ISLM_SIMPLE', 'ZDEMO_INTS', 'completion', null, 'The console prints the model\'s answer.'),
    ],
  });

  /* 5 ---------- orchestration ---------- */
  PR.tut('abap-islm-orchestration-service-consumption', {
    about: 'An intelligent scenario that runs through the SAP AI Core orchestration service: an execution flow template switches on templating, content filtering, data masking and translation, and the prompt templates live in the model.',
    learn: ['Execution flow templates (EFT) for the orchestration service', 'Prompt templates with ISLM parameters', 'Masking personal data before the LLM sees it', 'Translating the output (English to Spanish)', 'cl_aic_islm_orch_api_factory and the template parameters'],
    use: [['Scenario', `${m('ZDEMO_INTS_ORCH')} with model ${m('ZDEMO_INTM_ORCH')}: ${m('anthropic--claude-4.6-sonnet')}`], ['Execution flow', dl('execution_flow_template_orchestration.json')], ['Translation', 'source English (en), target Spanish (es)'],
      ['Prompt templates', `${m('ISLM_SYSTEMPROMPT')} (system) and ${m('ISLM_USERINPUT')} (user, with a parameter in braces, e.g. {ISLM_Applicant})`], ['Class', `${m('ZDEMO_ISLM_ORCH')} in ${m('$TMP')}`], ['Needs', `${NEEDS}; the resource group ${RG} has the RUNNING orchestration deployment`]],
    steps: [
      sCreate('ZDEMO_INTS_ORCH', 'ABAP AI with orchestration'),
      { t: 'Model and execution flow template', d: `Model ${code('ZDEMO_INTM_ORCH')}, provider AWS Bedrock, model ${code('anthropic--claude-4.6-sonnet')}. <b>Upload Execution Flow Template</b> ${dl('execution_flow_template_orchestration.json')} and save.`, note: `SAP's tutorial takes ${code('anthropic--claude-4-sonnet')}, which is retired.`, go: F69,
        ok: () => { const q = intm('ZDEMO_INTS_ORCH', 'ZDEMO_INTM_ORCH'); return !!q && ['anthropic--claude-4.6-sonnet', 'anthropic--claude-4-sonnet'].includes(q.model) && !!q.eft && !!(q.eft.modules || {}).masking; } },
      { t: 'Translate to Spanish', d: 'Section Translation: source language English, target language Spanish. Save.', go: F69, ok: () => { const q = intm('ZDEMO_INTS_ORCH', 'ZDEMO_INTM_ORCH'); return !!q && !!q.tr && q.tr.tgt === 'es'; } },
      { t: 'Prompt templates', d: `<b>Add Prompt Template</b> ${code('ISLM_SYSTEMPROMPT')} (your system instructions, e.g. a recruiter who summarises applications) and ${code('ISLM_USERINPUT')} (the user message with a parameter such as ${code('{ISLM_Applicant}')}). Save.`, go: F69,
        ok: () => !!tpl('ZDEMO_INTS_ORCH', 'ZDEMO_INTM_ORCH', 'ISLM_SYSTEMPROMPT') && !!tpl('ZDEMO_INTS_ORCH', 'ZDEMO_INTM_ORCH', 'ISLM_USERINPUT') && /\{ISLM_\w+\}/.test(tpl('ZDEMO_INTS_ORCH', 'ZDEMO_INTM_ORCH', 'ISLM_USERINPUT').text) },
      sPublish('ZDEMO_INTS_ORCH'), sDeploy('ZDEMO_INTS_ORCH', 'ZDEMO_INTM_ORCH'),
      sClass('ZDEMO_ISLM_ORCH', 'ZDEMO_INTS_ORCH', `orchestration API: ${code("cl_aic_islm_orch_api_factory=>get( )->create_instance( islm_scenario = 'ZDEMO_INTS_ORCH' )")}, fill the template parameters (e.g. an applicant's text with a name and e-mail) and call ${code('execute_for_string( )')}`),
      sRun('ZDEMO_ISLM_ORCH', 'ZDEMO_INTS_ORCH', 'orchestration', e => e.translation && e.masking, 'The answer comes back in Spanish, and the name and e-mail were masked before the model saw them.'),
    ],
  });

  /* 6 ---------- grounding ---------- */
  const GD = ['SW_DEV_CONSULTING', 'CONTROLLING', 'HR', 'SW_DEV_AI', 'SW_DEV'];
  PR.tut('abap-islm-orchestration-grounding-consumption', {
    about: 'Ground the orchestration scenario in your own documents: five hiring guidelines are uploaded to the intelligent scenario, a vector repository finds the one that fits, and the system prompt receives it through {ISLM_GROUNDING_OUTPUT}.',
    learn: ['Grounding in ISLM: documents, vector repository, grounding template', 'Max Document Count and the grounding query', 'ISLM_GROUNDING_OUTPUT in a prompt template', 'Reading a grounded answer: which document was used'],
    use: [['Scenario', `${m('ZDEMO_INTS_GROUNDING')} with model ${m('ZDEMO_INTM_GROUNDING')}`], ['Execution flow', dl('execution_flow_template_grounding.json')], ['Documents', GD.map(n => dl(`grounding/${n}.txt`, n)).join(', ')],
      ['Templates', `${m('USERPROMPT')} (with {ISLM_UserInput}), ${m('SYSTEMPROMPT')} (with {ISLM_GROUNDING_OUTPUT}), grounding template ${m('GROUNDING_QUERY')} (with {ISLM_OrgType})`], ['Class', `${m('ZDEMO_ISLM_GROUNDING')} in ${m('$TMP')}`], ['Needs', `${NEEDS}; optional label in tutorial 2 for the resource group`]],
    steps: [
      sCreate('ZDEMO_INTS_GROUNDING', 'ABAP AI with grounding'),
      { t: 'Upload the five guideline documents', d: `Tab Documents › <b>Upload</b> each file with the document name equal to the file name without .txt: ${GD.map(code).join(', ')}.`, go: F69,
        ok: () => { const s = ints('ZDEMO_INTS_GROUNDING'); return !!s && GD.every(n => s.docs.some(z => z.name === n)); } },
      { t: 'Model, execution flow and vector repository', d: `Model ${code('ZDEMO_INTM_GROUNDING')} (provider AWS Bedrock, anthropic--claude-4.6-sonnet), upload ${dl('execution_flow_template_grounding.json')}. Grounding: <b>Add Repository</b> type Vector, then configure it: count ${code('1')}, mode Max Document Count. Save.`, go: F69,
        ok: () => { const q = intm('ZDEMO_INTS_GROUNDING', 'ZDEMO_INTM_GROUNDING'); return !!q && !!q.eft && !!q.repo && String(q.repo.count) === '1'; } },
      { t: 'Prompt and grounding templates', d: `Prompt templates ${code('USERPROMPT')} (contains ${code('{ISLM_UserInput}')}) and ${code('SYSTEMPROMPT')} (tells the model to judge the applicant against ${code('{ISLM_GROUNDING_OUTPUT}')}). Grounding template ${code('GROUNDING_QUERY')} that asks for the hiring guideline of ${code('{ISLM_OrgType}')}. Save.`, go: F69,
        ok: () => { const t = id => tpl('ZDEMO_INTS_GROUNDING', 'ZDEMO_INTM_GROUNDING', id) || {}; return /\{ISLM_UserInput\}/i.test(t('USERPROMPT').text || '') && /\{ISLM_GROUNDING_OUTPUT\}/i.test(t('SYSTEMPROMPT').text || '') && t('GROUNDING_QUERY').kind === 'grounding' && /\{ISLM_OrgType\}/i.test(t('GROUNDING_QUERY').text || ''); } },
      sPublish('ZDEMO_INTS_GROUNDING'), sDeploy('ZDEMO_INTS_GROUNDING', 'ZDEMO_INTM_GROUNDING'),
      sClass('ZDEMO_ISLM_GROUNDING', 'ZDEMO_INTS_GROUNDING', `orchestration API and set the parameters ${code('ISLM_UserInput')} (an applicant's profile) and ${code('ISLM_OrgType')} = ${code("'Software Development (AI Focus)'")}`),
      sRun('ZDEMO_ISLM_GROUNDING', 'ZDEMO_INTS_GROUNDING', 'orchestration', e => e.grounding && (e.docs || []).includes('SW_DEV_AI'), 'The answer scores the applicant with the weighted criteria of SW_DEV_AI.'),
    ],
  });

  /* 7 ---------- ADT MCP server in VS Code ---------- */
  const V = () => vsc();
  PR.tut('abap-dev-adt-mcp-server-tools', {
    about: 'ABAP Development Tools for VS Code bring an MCP server: GitHub Copilot (or any MCP client) can list ABAP generators and create objects in S4D through it. You switch it on, restrict what it may change, and try it in agent chat.',
    learn: ['The ADT MCP server settings (enable, port, token, edit file tool)', 'Access restrictions: allowlists of destinations and packages', 'MCP: List Servers and the tools of a server', 'Copilot agent mode: local vs cloud agent, Configure Tools'],
    use: [['VS Code', `<a href="#/s4/vscode">VS Code with ABAP Development Tools</a> (SAP Fiori launchpad › Your computer)`], ['Destination', m('S4D_100')], ['Allowlists', `destinations ${m('S4D_100')}, packages-objectChanges ${m('$TMP')}`], ['Optional class', `${m('ZCL_MCP_HELLO')} in ${m('$TMP')}`]],
    steps: [
      { t: 'Open the ADT MCP settings', d: `VS Code › Ctrl+Shift+P › ${code('Preferences: Open Settings (UI)')}, search ${code('adt mcp')}.`, go: '#/s4/vscode', ok: x => x.did('vsc', e => e.op === 'search' && /mcp/i.test(e.q || '')) },
      { t: 'Enable the server', d: `Tick <b>Adt › Mcp Server: Enabled</b> (keep port 2236). Optional: <b>Edit File Tool</b> lets the agent change source code.`, go: '#/s4/vscode', ok: () => !!V().set.enabled },
      { t: 'Reload the window', d: `Choose <b>Reload</b> in the notification (or ${code('Developer: Reload Window')}). The server starts and creates its token.`, go: '#/s4/vscode', ok: x => x.did('vsc', e => e.op === 'reload' && e.enabled) && !!V().set.token },
      { t: 'Restrict access', d: `Tick <b>Access Restrictions</b> and edit the allowlists: ${code('destinations')} = ${code('S4D_100')}, ${code('packages-objectChanges')} = ${code('$TMP')}.`, go: '#/s4/vscode',
        ok: () => !!V().set.restrict && (V().allow.destinations || []).includes('S4D_100') && (V().allow['packages-objectChanges'] || []).some(p => p.toUpperCase() === '$TMP') },
      { t: 'See the server', d: `${code('MCP: List Servers')} › ADT MCP Server › <b>Start Server</b> if it is stopped, then <b>Show Output</b>.`, go: '#/s4/vscode', ok: x => x.did('vsc', e => e.op === 'list-servers') && V().srv === 'running' },
      { t: 'Let the agent use the tools', d: `Copilot chat, Agent mode: <b>Configure Tools</b>, tick all tools of the ADT MCP server, OK. Switch the target to <b>Local</b>.`, go: '#/s4/vscode', ok: x => x.did('vsc', e => e.op === 'tools' && e.all) && V().target === 'Local' },
      { t: 'Ask about generators', d: `Ask ${code('Which ABAP generators are available?')}. The agent calls ${code('abap_generators-list_generators')} on S4D_100.`, go: '#/s4/vscode',
        ok: x => x.did('vsc', e => e.op === 'chat' && e.ok && (e.tools || []).includes('abap_generators-list_generators')) },
      { t: 'Optional: let it create a class', d: `Ask ${code('Create the class ZCL_MCP_HELLO in package $TMP')}. A package outside the allowlist is refused.`, go: '#/s4/vscode', optional: true, ok: () => !!cls('ZCL_MCP_HELLO') },
    ],
  });
})();
