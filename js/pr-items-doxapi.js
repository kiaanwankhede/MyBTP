/* Practice phase 7a: SAP Document AI REST API with Swagger UI (area 'docai'): cp-aibus-dox-web-oauth-token,
   cp-aibus-dox-swagger-ui, cp-aibus-dox-activate-instant-learning, cp-aibus-dox-data-api-bus, cp-aibus-dox-data-api-emp.
   The token URL and the Swagger UI open in MyBTP's Web Browser (web-browser.js, dox-swagger.js). Checks read the events
   dox-token, web-open, web-token, swagger-auth and dox-api {op, status, body}. */
'use strict';
(function () {
  if (!window.PR) return;
  const L = PR.L; const m = PR.m;
  const code = t => `<span class="mono">${esc(t)}</span>`;
  const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const WEB = '#/web';
  const at = op => () => DOXAPI.swagger.show([op]); // the Swagger page that was open last, with this operation
  const did = (x, op, f) => x.did('dox-api', e => e.op === op && e.status < 300 && (!f || f(e.body || {}, e)));
  const KEYU = `the service key ${m(L.daiKey)} of ${m(L.daiInst)} in ${m(L.docai)} (or ${m('doc-ai-key')} of ${m('doc-ai')} in ${m(L.aidev)})`;
  const USE = [['Service key', KEYU], ['Browser', `MyBTP's <b>Web Browser</b> (product switcher › Web Browser, or <a href="${WEB}">open it</a>)`]];
  const S_TOKEN = { t: 'Get the access token in the browser', d: `Open the key (Instances and Subscriptions › instance › Service Keys › the key). In the Web Browser enter the ${code('url')} from the ${code('uaa')} section plus ${code('/oauth/token?grant_type=client_credentials')}. Sign in with ${code('clientid')} as Username and ${code('clientsecret')} as Password. Copy ${code('access_token')}: it is valid for 12 hours.`, go: WEB,
    ok: x => x.did('dox-token', e => e.via === 'browser') || x.did('dox-api', e => e.status < 300 && e.via === 'swagger') }; // a token from an earlier exercise is still valid (12 h)
  const S_SWAG = { t: 'Open Swagger UI and authorize', d: `Address: ${code('tenantuiurl')} + ${code('swagger')} from the key (outside the uaa section), for example ${code('https://<subdomain>.eu10.doc.cloud.sap/document-information-extraction/v1/')}. Choose <b>Authorize</b>, Value ${code('Bearer <access_token>')} (with a space), Authorize, Close.`, go: WEB,
    ok: x => (x.did('web-open', e => e.kind === 'swagger') && x.did('swagger-auth', e => e.act === 'authorize' && e.bearer)) || x.did('dox-api', e => e.status < 300 && e.via === 'swagger') };
  const S_CAPS = { t: 'Check access with GET /capabilities', d: `Open the group <b>Capabilities</b> › ${code('GET /capabilities')} › <b>Try it out</b> › <b>Execute</b>. A 401 means the value lacks "Bearer " or the token is incomplete.`, go: at('GET /capabilities'), ok: x => did(x, 'GET /capabilities') };
  const S_CLIENT = (c, n) => [
    { t: 'List the clients', d: `Group <b>Client</b> › ${code('GET /clients')} › Try it out › limit ${m('10')} › Execute. A new instance has the client ${code('default')}.`, go: at('GET /clients'), ok: x => did(x, 'GET /clients') },
    { t: 'Delete the default client', d: `${code('DELETE /clients')} with the payload ${code('{"value": ["default"]}')}. Free tier and trial allow only one client, so it makes room for yours. Did GET /clients show a client of an earlier exercise instead, for example ${code('c_00')}? Then delete that one. (In ${L.aidev} with premium_edition you can skip this: mark it done.)`, go: at('DELETE /clients'), optional: true, ok: x => did(x, 'DELETE /clients') },
    { t: `Create the client ${c}`, d: `${code('POST /clients')} with ${pre(JSON.stringify({ value: [{ clientId: c, clientName: n }] }, null, 2))}The answer 201 counts new clients as inserted and known ones as modified. Run GET /clients again to see it.`, go: at('POST /clients'), ok: x => did(x, 'POST /clients', b => (b.clients || []).includes(c)) },
  ];
  const opts = (c, emp) => JSON.stringify({ extraction: { headerFields: ['documentNumber', 'taxId', 'purchaseOrderNumber', 'shippingAmount', 'netAmount', 'senderAddress', 'senderName', 'grossAmount', 'currencyCode', 'receiverContact', 'documentDate', 'taxAmount', 'taxRate', 'receiverName', 'receiverAddress'], lineItemFields: ['description', 'netAmount', 'quantity', 'unitPrice', 'materialNumber'] }, clientId: c, documentType: 'invoice', receivedDate: '2020-02-17', enrichment: emp ? { employee: { type: 'employee' } } : { sender: { top: 5, type: 'businessEntity', subtype: 'supplier' }, employee: { type: 'employee' } } }, null, 2);

  PR.tut('cp-aibus-dox-web-oauth-token', {
    about: 'Every Document AI API call needs an OAuth access token. Get one without any tool: the token URL of the service key in a web browser, with the client ID and secret as user name and password.',
    use: USE.concat([['Token URL', `${code('<uaa.url>/oauth/token?grant_type=client_credentials')}`]]),
    steps: [
      { t: 'Find the values in the service key', d: `Cockpit › ${m(L.docai)} › Instances and Subscriptions › ${m(L.daiInst)} › service key ${m(L.daiKey)}: in the ${code('uaa')} section you need ${code('url')}, ${code('clientid')} and ${code('clientsecret')}. (No key yet? Do the exercise "Use Free Tier to Create a Service Instance for SAP Document AI" first.)`, go: '#/cockpit/ga/explorer', ok: x => x.visited(/^#\/cockpit\/sa\/[^/]+\/instances/) || x.did('dox-token', () => true) },
      S_TOKEN,
    ] });

  PR.tut('cp-aibus-dox-swagger-ui', {
    about: 'Call the Document AI API in Swagger UI: list the capabilities, replace the default client with your own, upload an invoice and read the extracted header fields and line items with their confidence.',
    use: USE.concat([['Client', `${m('c_00')} (client 00)`], ['Invoice', `${m('dox-sample-invoice-1.pdf')} (link "Sample Invoice 1" under POST /document/jobs)`]]),
    steps: [S_TOKEN, S_SWAG, S_CAPS, ...S_CLIENT('c_00', 'client 00'),
      { t: 'Upload an invoice', d: `Group <b>Document</b> › ${code('POST /document/jobs')}: download <b>Sample Invoice 1</b>. Try it out › choose the file › options:${pre(opts('c_00'))}Execute (201, status PENDING) and copy the ${code('id')}.`, go: at('POST /document/jobs'), ok: x => did(x, 'POST /document/jobs', b => b.client === 'c_00') },
      { t: 'See the extracted fields', d: `${code('GET /document/jobs/{id}')} › Try it out › extractedValues ${m('true')}, id = the job id › Execute. While status is PENDING, run it again. Look at headerFields (value, confidence) and lineItems.`, go: at('GET /document/jobs/{id}'), ok: x => did(x, 'GET /document/jobs/{id}', b => b.status === 'DONE' && b.extracted) },
    ] });

  PR.tut('cp-aibus-dox-activate-instant-learning', {
    about: 'Instant learning makes extraction learn from your corrections at once. Switch it on for the tenant with the configuration API.',
    use: USE.concat([['Configuration', `${code('enableInstantLearning')} = ${code('"true"')}, scope tenant`]]),
    steps: [S_TOKEN, S_SWAG, S_CAPS,
      { t: 'Create the configuration', d: `Group <b>Configuration</b> › ${code('POST /configuration')} › Try it out › payload${pre('{\n  "value": {\n    "enableInstantLearning": "true"\n  }\n}')}Leave scope, clientId and tenantId empty (tenant scope). Execute (201, inserted 1, or modified 1 if it was set before).`, go: at('POST /configuration'), ok: x => did(x, 'POST /configuration', b => (b.keys || []).includes('enableInstantLearning')) },
      { t: 'Get the configuration (optional)', d: `${code('GET /configuration')} › Try it out › Execute: the results show enableInstantLearning with its value and scope.`, go: at('GET /configuration'), optional: true, ok: x => did(x, 'GET /configuration') },
      { t: 'Delete the configuration (optional)', d: `${code('DELETE /configuration')} with ${code('{"value": ["enableInstantLearning"]}')}.`, go: at('DELETE /configuration'), optional: true, ok: x => did(x, 'DELETE /configuration') },
    ] });

  const enrichItem = (slug, emp) => {
    const c = emp ? 'c_27' : 'c_29'; const type = emp ? 'employee' : 'businessEntity';
    const recs = emp ? [{ id: 'E0001', firstName: 'Priya', lastName: 'Sharma' }, { id: 'E0002', firstName: 'Pri', lastName: 'Sharma' }]
      : [{ id: 'BE0001', name: 'Bluefin Design Co.', address1: 'Suite 5A-1204 123 Somewhere Street Your City AZ 12345', bankAccount: '12341234', taxId: '94-3021778' }, { id: 'BE0002', name: 'Bluefin', address1: 'Suite 9A-1204 123 Somewhere Boulevard Your City AZ 32323', bankAccount: '12341235', taxId: '94-3021779' }];
    const file = emp ? 'dox-sample-invoice-2.pdf' : 'dox-sample-invoice-1.pdf';
    PR.tut(slug, {
      about: emp ? 'Match the receiver contact of an invoice with your employee master data: upload employees, activate the data, extract an invoice and read the suggested employee ID.'
        : 'Match the sender of an invoice with your supplier master data: upload business entities, activate the data, extract an invoice and read the ranked supplier IDs.',
      use: USE.concat([['Client', `${m(c)} (client ${c.slice(2)})`], ['Enrichment data', `type ${m(type)}${emp ? '' : `, subtype ${m('supplier')}`}, records ${recs.map(r => m(r.id)).join(' and ')}`], ['Invoice', `${m(file)} (Sample Invoice ${emp ? 2 : 1})`], ['Note', emp ? 'SAP\'s sample uses Linda Owens and Lin Owens; MyBTP\'s Sample Invoice 2 is addressed to Priya Sharma, so use these names.' : 'SAP\'s sample uses the supplier Sliced Invoices; MyBTP\'s Sample Invoice 1 comes from Bluefin Design Co., so use these names.']]),
      steps: [S_TOKEN, S_SWAG, ...S_CLIENT(c, 'client ' + c.slice(2)),
        { t: 'Upload the enrichment data', d: `Group <b>Data</b> › ${code('POST /data/jobs')} › Try it out › payload${pre(JSON.stringify({ value: recs }, null, 2))}type ${m(type)}, clientId ${m(c)}${emp ? '' : `, subtype ${m('supplier')}`}. Execute (201, status PENDING) and copy the id.`, go: WEB,
          ok: x => did(x, 'POST /data/jobs', b => b.type === type && b.client === c) },
        { t: 'Check the data job', d: `${code('GET /data/jobs/{id}')} with that id: status SUCCESS. refreshedAt stays null until the data is activated (automatically every 4 hours; MyBTP: 4 minutes).`, go: WEB, ok: x => x.did('dox-api', e => e.op === 'GET /data/jobs/{id}' && e.body && e.body.status === 'SUCCESS' && e.body.type === type) },
        { t: 'Switch to manual data activation', d: `Group <b>Configuration</b> › ${code('POST /configuration')} with ${code('{"value": {"manualDataActivation": "true"}}')}. If you did this in the other enrichment exercise, just mark it done.`, go: at('POST /configuration'), optional: true, ok: x => did(x, 'POST /configuration', b => (b.keys || []).includes('manualDataActivation')) },
        { t: 'Activate the data', d: `${code('POST /data/activation')} › Try it out › Execute (201). SAP allows one activation per hour, MyBTP one per minute: before that the answer is the error ${code('E144')}, and its details tell you when to try again.`, go: WEB, ok: x => x.did('dox-api', e => e.op === 'POST /data/activation' && e.status === 201) },
        { t: 'Extract the invoice with enrichment', d: `${code('POST /document/jobs')}: download <b>Sample Invoice ${emp ? 2 : 1}</b>, choose it, options${pre(opts(c, emp))}Execute and copy the id.`, go: at('POST /document/jobs'), ok: x => did(x, 'POST /document/jobs', b => b.client === c && b.file === file) },
        { t: 'Read the enrichment prediction', d: `${code('GET /document/jobs/{id}')} with returnNullValues and extractedValues ${m('true')}. ${emp ? 'enrichment.employee suggests E0001 (Priya Sharma) with confidence 1; E0002 (Pri Sharma) is not considered.' : 'enrichment.sender ranks BE0001 (Bluefin Design Co.) above BE0002 (Bluefin).'}`, go: WEB,
          ok: x => did(x, 'GET /document/jobs/{id}', b => b.enrich && (emp ? (b.enrich.employee || []).some(e => e.id === 'E0001') : ((b.enrich.sender || [])[0] || {}).id === 'BE0001')) },
        { t: 'List the enrichment data', d: `${code('GET /data')} with type ${m(type)}, clientId ${m(c)}${emp ? '' : `, subtype ${m('supplier')}`}.`, go: at('GET /data'), ok: x => did(x, 'GET /data', b => b.type === type) },
        { t: 'Delete the enrichment data', d: `${code('DELETE /data')} with ${code(JSON.stringify({ value: recs.map(r => ({ id: r.id })) }))}, the same type, clientId${emp ? '' : ' and subtype'}.`, go: at('DELETE /data'), ok: x => did(x, 'DELETE /data', b => b.type === type) },
      ] });
  };
  enrichItem('cp-aibus-dox-data-api-bus', false);
  enrichItem('cp-aibus-dox-data-api-emp', true);
})();
