/* Show me scripts: SAP Document AI REST API in Swagger UI (cp-aibus-dox-web-oauth-token, cp-aibus-dox-swagger-ui,
   cp-aibus-dox-activate-instant-learning, cp-aibus-dox-data-api-bus, cp-aibus-dox-data-api-emp). The token URL and
   the Swagger UI open in MyBTP's Web Browser (web-browser.js, dox-swagger.js). All five use the key doc-ai-key of doc-ai-instance (plan
   free) in DocAI-Practice, which the pre-run makes first ("Use Free Tier to Create a Service Instance ..."). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !window.DOXAPI) return;
  const L = PR.L; const w8 = ms => new Promise(r => setTimeout(r, ms));
  const D = 'ui5-dialog[open]';
  const J = o => JSON.stringify(o, null, 2);
  const ok = (b, n, after) => ({ click: { btn: b, dlg: true }, n, after: after || 600 });
  const SW = () => window.DOXAPI.SW;
  const saBy = n => (S.subaccounts || []).find(s => s.name === n) || {};
  const KEY = () => { const ks = DOXAPI.keys(); const x = ks.find(k => k.sa.name === L.docai && k.inst.name === L.daiInst && k.key.name === L.daiKey) || ks.find(k => k.sa.name === L.docai) || ks[0]; return x ? x.j : { uaa: {} }; };
  const TOKU = () => KEY().uaa.url + '/oauth/token?grant_type=client_credentials';
  const SWU = () => KEY().tenantuiurl + KEY().swagger;
  const lastTok = () => { const t = Object.entries(DOXAPI.st().tokens || {}).sort((a, b) => b[1].exp - a[1].exp)[0]; return t ? t[0] : ''; };
  const PRE = [['cp-aibus-dox-free-service-instance', [0, 1, 2, 3]]];

  /* ---------- the service key, the token, Swagger UI ---------- */
  const keyView = full => [
    { go: () => `#/cockpit/sa/${saBy(L.docai).id}/instances`, n: full ? `<b>${L.docai} › Instances and Subscriptions</b>. The instance <b>${L.daiInst}</b> (plan free) and its key <b>${L.daiKey}</b> come from "Use Free Tier to Create a Service Instance for SAP Document AI".` : `The key <b>${L.daiKey}</b> of <b>${L.daiInst}</b> in ${L.docai} has the values for the token.` },
    { click: () => [...document.querySelectorAll('table.is-tbl tr[data-row]')].find(r => r.textContent.includes(L.daiInst)), n: full ? 'Open the instance.' : undefined, after: 900 },
    { click: { text: 'Service Keys and Bindings', sel: '.mk-tabs a' }, n: full ? 'Tab <b>Service Keys and Bindings</b>.' : undefined, after: 600 },
    { click: { text: L.daiKey, sel: '.mk-mid table.is-tbl a' }, n: full ? `Open the key <b>${L.daiKey}</b>.` : undefined, after: 900 },
    { click: { text: 'JSON', sel: `${D} .wz-tabs a` }, n: full ? 'Tab <b>JSON</b>: the nested sections are easier to read there.' : undefined, after: 500 },
    { at: `${D} .is-json`, n: full ? 'The token needs three values, all in the <b>uaa</b> section: <b>url</b> (the token server of the subaccount), <b>clientid</b> (used as user name) and <b>clientsecret</b> (used as password). Keep the secret private: whoever has it can call the API.' : 'In the <b>uaa</b> section: <b>url</b>, <b>clientid</b> and <b>clientsecret</b>.' },
    ...(full ? [{ at: `${D} .is-json`, n: 'Two more values, outside uaa: <b>tenantuiurl</b> plus <b>swagger</b> is the address of the Swagger UI, where the next tutorials call the API.' }] : []),
    ok('Close', full ? 'Close.' : undefined)];
  const token = full => [
    { go: '#/web', n: full ? 'MyBTP\'s <b>Web Browser</b> (product switcher › Web Browser). Any browser works: the token server answers a plain address.' : 'The <b>Web Browser</b>.' },
    { type: '#wbAddr', v: TOKU, n: full ? 'Address: <b>uaa.url</b> from the key plus <b>/oauth/token?grant_type=client_credentials</b>. client_credentials means that an application signs in with its own ID and secret, without a user.' : 'Address: <b>uaa.url</b> + <b>/oauth/token?grant_type=client_credentials</b>.' },
    { click: '#wbGo', n: 'Go.', after: 900 },
    { type: `${D} [name="user"]`, v: () => KEY().uaa.clientid, n: full ? 'The token server asks who you are. Username: <b>clientid</b> from the key...' : 'Username: <b>clientid</b>...', opt: true },
    { type: `${D} [name="pass"]`, v: () => KEY().uaa.clientsecret, n: '...Password: <b>clientsecret</b>.', opt: true },
    { click: { btn: 'Sign in', dlg: true }, n: '<b>Sign in</b>.', after: 900, opt: true },
    { at: '#wbBody', n: full ? 'The answer is JSON. <b>access_token</b> is the token that every API call sends; <b>expires_in</b> 43199 seconds means it is valid for 12 hours. Copy the value of access_token, without the quotes.' : 'The JSON with <b>access_token</b> (valid for 12 hours): copy it.' }];
  const swag = full => [
    { go: () => location.hash.startsWith('#/web') ? location.hash : '#/web' },
    { type: '#wbAddr', v: SWU, n: full ? 'Address: <b>tenantuiurl</b> plus <b>swagger</b> from the key (both outside the uaa section).' : 'Address: <b>tenantuiurl</b> + <b>swagger</b> from the key.' },
    { click: '#wbGo', n: 'Go.', after: 1200 },
    { at: '.sw-tag[data-tag="Capabilities"]', n: full ? 'The Swagger UI of the <b>Document Information Extraction</b> API. Its operations are in groups: Capabilities, Client, Configuration, Data, Document, Schema and Template. Each one shows its parameters and has a button to call it.' : 'The Swagger UI.' },
    { click: '#swAuthorize', n: full ? '<b>Authorize</b>: the open lock shows that no token is set yet.' : '<b>Authorize</b>...', after: 500 },
    { type: '#swTok', v: () => 'Bearer ' + lastTok(), n: full ? 'Value: the word <b>Bearer</b>, one space, then the access token.' : '...<b>Bearer</b>, a space and the token...' },
    { click: '#swAuthGo', n: full ? '<b>Authorize</b>. From now on every call sends the header Authorization: Bearer ….' : '...<b>Authorize</b>...', after: 500 },
    { click: '#swAuthClose', n: full ? 'The page says <b>Authorized</b> and hides the value. <b>Close</b>: the locks are closed now.' : '...<b>Close</b>.', after: 500 }];

  /* ---------- Swagger operations: expand, Try it out, parameters, Execute, response ---------- */
  const OP = k => `.sw-op[data-op="${k}"]`;
  // the groups are closed at first: a demo opens each one where it needs it for the first time
  const group = (t, n) => ({ when: () => !SW().tags[t], click: `.sw-tag[data-tag="${t}"] .sw-th`, n: n || `Open the group <b>${t}</b>.`, after: 400 });
  const expand = (k, n) => ({ when: () => !SW().open[k], click: `${OP(k)} .sw-oh`, n: n || `Expand <b>${k}</b>.`, after: 400 });
  const tryIt = (k, n) => ({ when: () => !SW().tryOn[k], click: `${OP(k)} .sw-try`, n: n || '<b>Try it out</b>: the fields become editable.', after: 400 });
  const inp = (k, p, v, n) => ({ type: `${OP(k)} .sw-in[data-p="${p}"]`, v, n });
  const nsel = (k, p, v, n) => [{ js: async () => { const s = document.querySelector(`${OP(k)} select.sw-in[data-p="${p}"]`); if (s) { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } await w8(250); } }, { at: `${OP(k)} select.sw-in[data-p="${p}"]`, n }];
  const exec = (k, n) => ({ click: `${OP(k)} .sw-exec`, n: n || '<b>Execute</b>.', after: 700 });
  const res = (k, n) => ({ at: `${OP(k)} .sw-code`, n });
  const idOf = k => () => ((SW().res[k] || {}).body || {}).id || '';
  // a job that is still PENDING: run the GET again, as the tutorial says, until it has finished
  const again = k => ({ js: async () => { for (let i = 0; i < 10; i++) { const r = SW().res[k]; const b0 = (r && r.body) || {}; const s = (b0.value || b0).status; if (s && s !== 'PENDING') return; await w8(900); const b = document.querySelector(`${OP(k)} .sw-exec`); if (b) b.click(); await w8(300); } } });
  // a long response body: scroll it to the part the note talks about
  const scrollRes = (k, needle) => ({ js: async () => { const pre = document.querySelector(`${OP(k)} .sw-rb`); let i = pre ? pre.textContent.indexOf(needle) : -1; if (i < 0) return;
    const w = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT); let t = w.nextNode(); while (t && i >= t.data.length) { i -= t.data.length; t = w.nextNode(); } if (!t) return;
    const r = document.createRange(); r.setStart(t, i); r.setEnd(t, Math.min(t.data.length, i + needle.length)); pre.scrollTop += r.getBoundingClientRect().top - pre.getBoundingClientRect().top - 24; await w8(300); } });
  const call = (k, o) => [...(o.group ? [group(o.group)] : []), expand(k, o.open), tryIt(k, o.try), ...(o.set || []).flat(3), exec(k, o.exec), ...(o.wait ? [again(k)] : []),
    ...(o.find ? [scrollRes(k, o.find), { at: `${OP(k)} .sw-rb`, n: o.res }] : [res(k, o.res)])];

  const caps = full => call('GET /capabilities', { group: 'Capabilities', exec: 'No parameters: <b>Execute</b>.',
    res: full ? '<b>200</b>: the token works. The body lists the header and line item fields of each document type (invoice, payment advice, purchase order, business card), the file types and the enrichment data types. A <b>401</b> would mean that the value lacks "Bearer " or that the token was cut off.' : '<b>200</b>: the token works.' });
  const listClients = call('GET /clients', { group: 'Client', set: [inp('GET /clients', 'limit', '10', 'limit <b>10</b>: at most ten clients per page (offset would skip some).')], res: '<b>200</b>: a new instance has one client, <b>default</b>.' });
  const delDefault = call('DELETE /clients', { open: 'Expand <b>DELETE /clients</b>.', set: [inp('DELETE /clients', 'payload', J({ value: ['default'] }), 'payload: the client to delete, <b>default</b>. The free plan allows only one client per tenant, so default makes room for yours.')], res: '<b>200</b>: default is deleted.' });
  const newClient = c => call('POST /clients', { open: 'Expand <b>POST /clients</b>.', set: [inp('POST /clients', 'payload', J({ value: [{ clientId: c, clientName: 'client ' + c.slice(2) }] }), `payload: clientId <b>${c}</b> and the display name <b>client ${c.slice(2)}</b>.`)], res: `<b>201</b>: the client ${c} is created.` });

  const UP = 'POST /document/jobs'; const GJ = 'GET /document/jobs/{id}'; const CFG = 'POST /configuration';
  const opts = (c, emp) => J({ extraction: { headerFields: ['documentNumber', 'taxId', 'purchaseOrderNumber', 'shippingAmount', 'netAmount', 'senderAddress', 'senderName', 'grossAmount', 'currencyCode', 'receiverContact', 'documentDate', 'taxAmount', 'taxRate', 'receiverName', 'receiverAddress'], lineItemFields: ['description', 'netAmount', 'quantity', 'unitPrice', 'materialNumber'] }, clientId: c, documentType: 'invoice', receivedDate: '2020-02-17', enrichment: emp ? { employee: { type: 'employee' } } : { sender: { top: 5, type: 'businessEntity', subtype: 'supplier' }, employee: { type: 'employee' } } });
  const upload = (c, name, i, emp, why) => [group('Document'), expand(UP),
    { at: `${OP(UP)} .sw-sample[data-n="${name}"]`, n: `<b>Sample Invoice ${i}</b> downloads ${name}. MyBTP has the file ready, so nothing is downloaded now.` },
    tryIt(UP),
    { js: async () => { const el = document.querySelector(`${OP(UP)} .sw-file`); if (!el) return; const dt = new DataTransfer(); dt.items.add(new File([DAI.pdf(DAI.genDoc('invoice', name))], name, { type: 'application/pdf' })); el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true })); await w8(500); } },
    { at: `${OP(UP)} .sw-file`, n: `file: <b>${name}</b>.` },
    inp(UP, 'options', opts(c, emp), why),
    exec(UP),
    res(UP, '<b>201</b>, status <b>PENDING</b>: the job runs in the background. Its <b>id</b> identifies it: copy it.')];
  const result = (nul, n, find) => call(GJ, { find, open: 'Expand <b>GET /document/jobs/{id}</b>.', set: [inp(GJ, 'id', idOf(UP), 'id: the job id from the upload.'),
    ...(nul ? nsel(GJ, 'returnNullValues', 'true', 'returnNullValues <b>true</b>: fields without a value come back too, as null.') : []),
    nsel(GJ, 'extractedValues', 'true', 'extractedValues <b>true</b>: the values that the service read, not corrections that somebody saved later.')], wait: true, res: n });

  /* ---------- the tutorials ---------- */
  PR.SHOW['cp-aibus-dox-web-oauth-token'] = {
    pre: PRE,
    intro: ['The service key holds the credentials of the instance.', 'No tool is needed: a web browser can ask the token server for a token.'],
    0: keyView(true),
    1: token(true) };

  PR.SHOW['cp-aibus-dox-swagger-ui'] = {
    pre: PRE,
    intro: ['Every call needs a token: get one as in "Get OAuth Access Token for SAP Document AI via Web Browser".', 'Swagger UI describes the API and can call it.', 'A first call that needs no data: does the token work?',
      'Clients keep the documents and data of one tenant apart.', 'The free plan allows one client.', '', 'Extraction runs as a job: upload now, read the result later.', ''],
    0: [...keyView(false), ...token(false)],
    1: swag(true),
    2: caps(true),
    3: listClients,
    4: delDefault,
    5: [...newClient('c_00'), exec('GET /clients', 'Run <b>GET /clients</b> again...'), res('GET /clients', '...only <b>c_00</b> is there now.')],
    6: upload('c_00', 'dox-sample-invoice-1.pdf', 1, false, 'options: the header fields and line item fields to extract, the client <b>c_00</b>, document type <b>invoice</b> and the date it was received. The enrichment part is for the enrichment tutorials: without master data it finds nothing.'),
    7: result(false, 'Status <b>DONE</b>. extraction.headerFields: each field with its <b>value</b> and <b>confidence</b> (0 to 1), here senderName Bluefin Design Co.; further down, extraction.lineItems has one list of fields per invoice line. While a job is PENDING, run the GET again (MyBTP did that).', '"name": "senderName"') };

  PR.SHOW['cp-aibus-dox-activate-instant-learning'] = {
    pre: PRE,
    intro: ['Every call needs a token.', '', '', 'Instant learning: your corrections in the UI improve the extraction of the next documents at once, without a new training.', 'Optional: check the setting.', 'Optional: switch instant learning off again.'],
    0: [...keyView(false), ...token(false)],
    1: swag(false),
    2: caps(false),
    3: call(CFG, { group: 'Configuration', set: [inp(CFG, 'payload', J({ value: { enableInstantLearning: 'true' } }), 'payload: <b>enableInstantLearning</b> = "true" (a string). scope, clientId and tenantId stay empty: the setting is for the whole tenant.')], res: '<b>201</b>, inserted 1: instant learning is on for the tenant.' }),
    4: call('GET /configuration', { open: 'Expand <b>GET /configuration</b>.', exec: 'No values needed: <b>Execute</b>.', res: 'The results show <b>enableInstantLearning</b> with the value true and the scope tenant.' }),
    5: call('DELETE /configuration', { open: 'Expand <b>DELETE /configuration</b>.', set: [inp('DELETE /configuration', 'payload', J({ value: ['enableInstantLearning'] }), 'payload: the key to remove. Do this only when you want instant learning off again.')], res: '<b>200</b>, deleted 1: the setting is gone.' }) };

  const enrich = (slug, emp) => {
    const c = emp ? 'c_27' : 'c_29'; const type = emp ? 'employee' : 'businessEntity'; const file = emp ? 'dox-sample-invoice-2.pdf' : 'dox-sample-invoice-1.pdf';
    const recs = emp ? [{ id: 'E0001', firstName: 'Priya', lastName: 'Sharma' }, { id: 'E0002', firstName: 'Pri', lastName: 'Sharma' }]
      : [{ id: 'BE0001', name: 'Bluefin Design Co.', address1: 'Suite 5A-1204 123 Somewhere Street Your City AZ 12345', bankAccount: '12341234', taxId: '94-3021778' }, { id: 'BE0002', name: 'Bluefin', address1: 'Suite 9A-1204 123 Somewhere Boulevard Your City AZ 32323', bankAccount: '12341235', taxId: '94-3021779' }];
    const DJ = 'POST /data/jobs'; const GDJ = 'GET /data/jobs/{id}';
    const q = (k, full) => [nsel(k, 'type', type, full ? `type <b>${type}</b>${emp ? ': people, matched with the receiver contact' : ': suppliers, customers or company codes'}.` : `type <b>${type}</b>...`),
      inp(k, 'clientId', c, full ? `clientId <b>${c}</b>: the data belongs to one client.` : `...clientId <b>${c}</b>${emp ? '.' : '...'}`),
      ...(emp ? [] : [nsel(k, 'subtype', 'supplier', full ? 'subtype <b>supplier</b>.' : '...subtype <b>supplier</b>.')])];
    PR.SHOW[slug] = {
      pre: PRE,
      intro: ['Every call needs a token.', '', 'Enrichment data belongs to a client.', 'The free plan allows one client.', '',
        emp ? 'Employees are the master data: the extraction compares the receiver contact of an invoice with them.' : 'Suppliers are the master data: the extraction compares the sender of an invoice with them.',
        'A data job stores the records.', 'Stored data is used only after it is activated: here you start the activation yourself.', '', 'An extraction with enrichment.', '', '', 'Clean up the master data.'],
      0: [...keyView(false), ...token(false)],
      1: swag(false),
      2: listClients, 3: delDefault, 4: newClient(c),
      5: call(DJ, { group: 'Data', set: [inp(DJ, 'payload', J({ value: recs }), emp ? 'payload: two employees, <b>E0001 Priya Sharma</b> (the receiver contact on Sample Invoice 2) and <b>E0002 Pri Sharma</b>, a near miss.' : 'payload: two suppliers, <b>BE0001 Bluefin Design Co.</b> (the real sender of Sample Invoice 1) and <b>BE0002 Bluefin</b>, a similar name. Name, address, bank account and tax ID all help the matching.'), q(DJ, true)],
        res: '<b>201</b>, status <b>PENDING</b>: a data job. Copy its id.' }),
      6: call(GDJ, { open: 'Expand <b>GET /data/jobs/{id}</b>.', set: [inp(GDJ, 'id', idOf(DJ), 'id: the data job id.')], wait: true,
        res: 'Status <b>SUCCESS</b>: the records are stored. refreshedAt is still null: stored data is used only after an activation (automatic about every 4 hours; in MyBTP after 4 minutes).' }),
      7: call(CFG, { group: 'Configuration', set: [inp(CFG, 'payload', J({ value: { manualDataActivation: 'true' } }), 'payload: <b>manualDataActivation</b> = "true": you start the activation yourself instead of waiting. (Did it in the other enrichment tutorial? Then it is set already.)')], res: '<b>201</b>: manual data activation is on.' }),
      8: call('POST /data/activation', { open: 'Expand <b>POST /data/activation</b>.', exec: 'No parameters: <b>Execute</b>.', res: '<b>201</b>: the activation has started and takes a moment. SAP allows one per hour, MyBTP one per minute: an earlier call gets the error E144 with the next possible time.' }),
      9: upload(c, file, emp ? 2 : 1, emp, emp ? `options: the same fields, client <b>${c}</b>, and enrichment <b>employee</b>: compare the receiver contact with your employees.` : `options: the fields to extract, client <b>${c}</b>, and enrichment <b>sender</b> (top 5, businessEntity, supplier): rank your suppliers against the sender.`),
      10: result(true, emp ? 'enrichment.employee suggests <b>E0001</b> with confidence 1: the receiver contact Priya Sharma matches exactly. E0002 (Pri Sharma) is not suggested.' : 'enrichment.sender ranks <b>BE0001</b> (Bluefin Design Co.) first, with a higher confidence than BE0002 (Bluefin). A process can take the top ID, for example into a posting.', '"enrichment"'),
      11: call('GET /data', { open: 'Expand <b>GET /data</b>.', set: q('GET /data', false), res: 'The two records you uploaded.' }),
      12: call('DELETE /data', { open: 'Expand <b>DELETE /data</b>.', set: [inp('DELETE /data', 'payload', JSON.stringify({ value: recs.map(r => ({ id: r.id })) }), 'payload: the IDs to delete...'), q('DELETE /data', false)], res: '<b>200</b>: the master data is deleted.' }) };
  };
  enrich('cp-aibus-dox-data-api-bus', false);
  enrich('cp-aibus-dox-data-api-emp', true);
})();
