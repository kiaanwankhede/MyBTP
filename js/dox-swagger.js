/* The Swagger UI of SAP Document AI: tenantuiurl + swagger of the service key, opened in the Web Browser (web-browser.js).
   The page is laid out like the one in the pictures of SAP's tutorials (a Swagger 2.0 page with collapsed groups). All texts are
   written for this site; the operations, parameters and status codes are those of the API reference in SAP Help. */
'use strict';
(function () {
  const X = window.DOXAPI; const DAI = window.DAI; const BASE = X.BASE;
  const J = o => JSON.stringify(o, null, 2);
  const emit = (k, o) => { if (window.PR) PR.emit(k, o); };

  /* ---------- the operations: [method, path, summary, text, parameters, [success code, meaning], more documented codes] ---------- */
  const Q = (n, d, o) => Object.assign({ n, in: 'query', type: 'string', d }, o); const P = (n, d) => ({ n, in: 'path', type: 'string', req: true, d });
  const B = (ex, d, must) => ({ n: 'payload', in: 'body', type: 'object', req: true, ex: J(ex), d, must: must || [] });
  const FILE = (d, accept) => ({ n: 'file', in: 'formData', type: 'file', req: true, d, accept });
  const YN = { type: 'boolean', en: ['true', 'false'] }; const NUM = { type: 'integer' }; const REQ = { req: true };
  const CLIENT = Q('clientId', 'ID of the client, for example c_00', REQ); const ANY = Q('clientId', 'ID of the client. Without it, all clients count.');
  const LIMIT = Q('limit', 'Greatest number of entries in the answer', NUM); const OFFSET = Q('offset', 'Number of entries to skip', NUM); const ORDER = t => Q('order', `Sort order, for example ${t}`);
  const TYPE = o => Q('type', 'Kind of master data', Object.assign({ en: ['businessEntity', 'employee', 'product'] }, o)); const SUB = Q('subtype', 'Only for businessEntity', { en: ['supplier', 'customer', 'companyCode'] });
  const SCOPE = (dflt, more) => Q('scope', `Level of the setting. Without a value: ${dflt}.`, { en: (more || []).concat(['client', 'instance', 'tenant']) }); const OWNER = Q('clientId', 'ID of the client. It counts only together with the scope client.'); const TENANT = Q('tenantId', 'ID of the tenant. Without it, the tenant of the token counts.');
  const DTYPE = Q('documentType', 'Only this document type', { en: ['invoice', 'paymentAdvice', 'purchaseOrder', 'businessCard', 'custom'] });
  const DOC = P('id', 'ID of the document, from the answer of <b>POST /document/jobs</b>'); const SID = P('schemaId', 'ID of the schema'); const VER = P('version', 'Version of the schema, for example 1'); const TID = P('template_id', 'ID of the template'); const DID = P('document_id', 'ID of the document');
  const FIELD = (name, label, description, formattingType, fieldName) => ({ name, label, description, defaultExtractor: fieldName ? { fieldName } : {}, setupType: 'static', setupTypeVersion: '2.0.0', setup: { type: 'auto', priority: 1 }, formattingType, formatting: {}, formattingTypeVersion: '1.0.0' });
  const OPTIONS = { extraction: { headerFields: ['documentNumber', 'taxId', 'purchaseOrderNumber', 'shippingAmount', 'netAmount', 'senderAddress', 'senderName', 'grossAmount', 'currencyCode', 'receiverContact', 'documentDate', 'taxAmount', 'taxRate', 'receiverName', 'receiverAddress'], lineItemFields: ['description', 'netAmount', 'quantity', 'unitPrice', 'materialNumber'] }, clientId: 'default', documentType: 'invoice', receivedDate: '2020-02-17', enrichment: { sender: { top: 5, type: 'businessEntity', subtype: 'supplier' }, employee: { type: 'employee' } } };
  const li = l => `<ul>${l.map(([n, t]) => `<li><code>${n}</code>: ${t}</li>`).join('')}</ul>`;
  const UID = '4476cc01-72f3-4b64-9eb0-cdd9c1cb27ff';
  const G = [
    ['Capabilities', 'Capabilities API', [
      ['GET', '/capabilities', 'Get what the service can extract', 'Lists the standard fields of every document type, the file types that can be uploaded, and the kinds of master data for enrichment. This is also a quick way to test a token.', [], [200, 'Fields, file types and enrichment data']],
    ]],
    ['Client', 'Client API', [
      ['GET', '/clients', 'List the clients', 'A client separates the data of one customer, company or app: documents, schemas, templates and enrichment data belong to a client.', [Q('limit', 'Greatest number of clients in the answer, for example 10', { type: 'integer', req: true }), OFFSET, Q('clientIdStartsWith', 'Only clients whose ID starts with this text')], [200, 'List of clients']],
      ['POST', '/clients', 'Create clients', 'Creates one or more clients. An ID that exists already gets the new name and counts as modified.', [B({ value: [{ clientId: 'c_00', clientName: 'client 00' }] }, 'IDs and names of the clients. An ID has letters, digits and the characters _ - . , &amp; $ # ~', ['value', 'value[].clientId', 'value[].clientName'])], [201, 'Clients created']],
      ['DELETE', '/clients', 'Delete clients', 'Deletes clients with all their data. An empty payload deletes every client of the service instance.', [B({ value: ['default'] }, 'IDs of the clients')], [200, 'Clients deleted']],
    ]],
    ['Configuration', 'Configuration API', [
      ['GET', '/configuration', 'Get the settings of a scope', 'With the scope active you see what counts in the end: a setting of the client goes before one of the instance, and that goes before one of the tenant.', [SCOPE('active', ['active']), OWNER, TENANT], [200, 'Settings with value and scope']],
      ['POST', '/configuration', 'Create or change settings', 'Settings can be made for the tenant, for the service instance or for one client. For a client you need both: <code>scope</code> = client and the <code>clientId</code>.', [B({ value: { enableInstantLearning: 'true' } }, 'Configuration keys and their values as texts', ['value']), SCOPE('tenant'), OWNER, TENANT], [201, 'Number of new and changed settings']],
      ['DELETE', '/configuration', 'Delete settings', 'After that the default counts again, or the setting of a wider scope.', [B({ value: ['enableInstantLearning'] }, 'Configuration keys. An empty list deletes all settings of the scope.'), SCOPE('tenant'), OWNER, TENANT], [200, 'Number of deleted settings']],
      ['GET', '/configuration/{key}', 'Get one setting', '', [P('key', 'Configuration key, for example enableInstantLearning'), SCOPE('active', ['active']), OWNER, TENANT], [200, 'Setting with value and scope']],
    ]],
    ['Data', 'Data API', [
      ['GET', '/data', 'Get enrichment data', 'Lists the master data records that were uploaded for the enrichment of extraction results.', [TYPE(REQ), CLIENT, Q('id', 'ID of one record'), OFFSET, LIMIT, SUB, Q('system', 'System of the record, for example S4H'), Q('companyCode', 'Company code of the record')], [200, 'Records']],
      ['DELETE', '/data', 'Delete enrichment data at once', 'Made for a few records. For many records use <b>DELETE /data/jobs</b>. An empty list deletes all records of the type.', [B({ value: [{ id: 'BE0001' }] }, 'Records to delete; system and companyCode are optional'), TYPE(REQ), CLIENT, SUB], [200, 'Number of deleted records']],
      ['POST', '/data/activation', 'Activate enrichment data', 'New records count for the next documents only after an activation. It happens automatically every few hours. With the configuration key <code>manualDataActivation</code> you do it yourself, at most once an hour.', [TYPE(), SUB], [201, 'Activation started']],
      ['GET', '/data/activation/{id}', 'Get the status of an activation', '', [P('id', 'ID of the activation')], [200, 'Status of the activation']],
      ['GET', '/data/jobs', 'List the uploads and deletions', '', [ANY, LIMIT, OFFSET, ORDER('created desc'), Q('status', 'Only jobs with this status', { en: ['PENDING', 'SUCCESS', 'FAILED'] })], [200, 'List of jobs']],
      ['POST', '/data/jobs', 'Upload enrichment data', 'Uploads master data in the background. A record with a known ID replaces the older record.', [B({ value: [{ id: 'BE0001', name: 'Bluefin Design Co.', address1: 'Suite 5A-1204 123 Somewhere Street Your City AZ 12345', bankAccount: '12341234', taxId: '94-3021778' }] }, 'Records with an ID and the properties of their type', ['value', 'value[].id']), TYPE(REQ), CLIENT, SUB], [201, 'Upload started']],
      ['DELETE', '/data/jobs', 'Delete enrichment data in the background', '', [B({ value: [{ id: 'BE0001' }] }, 'Records to delete. An empty list deletes everything that the parameters describe.'), TYPE(), ANY, SUB], [201, 'Deletion started']],
      ['GET', '/data/jobs/{id}', 'Get the status of an upload or deletion', '<code>refreshedAt</code> tells when the records were activated.', [P('id', 'ID of the job')], [200, 'Status of the job']],
    ]],
    ['Document', 'Document API', [
      ['POST', '/document/catalog', 'Search the documents', '', [{ n: 'options', in: 'formData', type: 'object', req: true, ex: J({ clientId: 'default', filter: 'status eq done and documentType eq invoice', likeFilter: 'fileName like "invoice"', order: 'created desc', limit: 10, offset: 0 }), d: `What to search. All parts are optional.${li([['filter', 'conditions with eq, ne, gt, ge, lt, le, joined by and or or. Fields: documentType, created, schemaId, status, customLabel, reviewStatus, tenantId'], ['likeFilter', 'part of a file name'], ['limit', 'up to 50']])}` }], [200, 'Documents that were found']],
      ['GET', '/document/jobs', 'List the documents', '', [ANY], [200, 'List of documents']],
      ['POST', '/document/jobs', 'Upload a document', 'The service reads the document in the background and answers at once with an ID. Ask with <b>GET /document/jobs/{id}</b> until the status is DONE.',
        [FILE('Document to read, up to 50 MB and 100 pages', '.pdf,.png,.jpg,.jpeg,.tif,.tiff,.docx,.xlsx,.csv,.txt,.eml,.msg'), { n: 'options', in: 'formData', type: 'object', req: true, ex: J(OPTIONS), d: `How to read the document.${li([['clientId', 'client that gets the document'], ['documentType', 'invoice, paymentAdvice, purchaseOrder, businessCard or custom'], ['schemaName', 'schema with the fields (or <code>schemaId</code>)'], ['schemaVersion', 'version of the schema. Without it, version 1 counts.'], ['templateId', 'ID of a template, or detect. Then the service chooses among the active templates of the schema (or among <code>candidateTemplateIds</code>).'], ['extraction', 'lists of standard fields, only without a schema'], ['receivedDate', 'day on which the document arrived, for example 2026-12-23'], ['enrichment', 'master data to compare: sender, receiver, employee, product']])}` }], [201, 'Document accepted'], [413, 415, 422]],
      ['DELETE', '/document/jobs', 'Delete documents', 'Deletes documents with their results. An empty payload deletes all documents of all clients.', [B({ value: [UID] }, 'IDs of the documents')], [200, 'Documents deleted']],
      ['GET', '/document/jobs/{id}', 'Get the results of a document', 'Shows the status and, when it is DONE, the values with their confidence and their place on the page. Fields without a value are left out.', [Q('returnNullValues', 'With true, fields without a value are in the answer too', YN), Q('extractedValues', 'With true you get what the service read, also when ground truth was saved. With false, ground truth goes first.', YN), DOC], [200, 'Status and results'], [404]],
      ['POST', '/document/jobs/{id}', 'Save ground truth', 'Saves the values that a person or another system knows to be right. The document needs the status DONE. Fields that you leave out keep their values; line items are replaced as a whole.', [DOC, B({ extraction: { headerFields: [{ name: 'documentNumber', value: 'INV-3337' }, { name: 'dueDate', value: null }], lineItems: [[{ name: 'description', value: 'Web Design' }, { name: 'quantity', value: 1 }]] } }, 'Names and right values of the fields. Numbers with a decimal point, dates as YYYY-MM-DD, null for a field that has no value in the document.', ['extraction'])], [201, 'Values saved'], [404]],
      ['POST', '/document/jobs/{id}/confirm', 'Confirm a document', 'Tells the service that all values are right. After that they can no longer be changed. With instant learning the document becomes the example for the next documents with the same layout.', [Q('dataForRetraining', 'With true, SAP may use the document to train its models. This needs the configuration key dataFeedbackCollection.', YN), DOC], [200, 'Document confirmed'], [404]],
      ['GET', '/document/jobs/{id}/export', 'Export a document', 'Gives a .zip file with the document, its results and its schema.', [CLIENT, DOC], [200, 'File'], [404], 'application/zip'],
      ['GET', '/document/jobs/{id}/file', 'Get the uploaded file', '', [DOC], [200, 'File'], [404], 'application/pdf'],
      ['GET', '/document/jobs/{id}/pages/text', 'Get the text of all pages', 'Shows what the text recognition read: lines and words with their places in pixels.', [DOC], [200, 'Lines and words of all pages'], [404]],
      ['GET', '/document/jobs/{id}/pages/{no}/text', 'Get the text of one page', '', [DOC, P('no', 'Number of the page, starting with 1')], [200, 'Lines and words of the page'], [404]],
      ['GET', '/document/jobs/{id}/template', 'Get the templates that use a document', '', [CLIENT, DOC], [200, 'IDs of the templates'], [404]],
    ]],
    ['Schema', 'Schema API', [
      ['GET', '/schemas', 'List the schemas', '', [CLIENT, DTYPE, LIMIT, OFFSET, ORDER('name asc'), Q('predefined', 'true: only the schemas of SAP, false: only your own', YN)], [200, 'List of schemas']],
      ['POST', '/schemas', 'Create a schema', 'Creates version 1 without fields. Add the fields with <b>POST /schemas/{schemaId}/versions/{version}/fields</b>, then activate the version.', [B({ clientId: 'c_00', name: 'delivery_note_schema', schemaDescription: 'Delivery notes that come with the goods', documentType: 'custom', documentTypeDescription: 'Delivery note' }, 'With generative AI the schema description is a part of the prompt. It has at most 500 characters.', ['clientId', 'name', 'documentType'])], [201, 'Schema created']],
      ['DELETE', '/schemas', 'Delete schemas', 'Deletes schemas with all their versions.', [CLIENT, B({ value: [UID] }, 'IDs of the schemas')], [200, 'Schemas deleted']],
      ['GET', '/schemas/capabilities', 'Get the possible settings of schemas', '', [], [200, 'Document types, states, setup types and data types']],
      ['POST', '/schemas/import', 'Import a schema', 'Creates a schema from an exported .json file. Its versions are inactive.', [CLIENT, FILE('Exported schema (.json)', '.json,application/json'), Q('name', 'Name of the new schema. Without it, the name of the file counts.')], [201, 'Schema created'], [415]],
      ['GET', '/schemas/{schemaId}', 'Get a schema with its fields', 'Shows the latest version.', [CLIENT, SID], [200, 'Schema'], [404]],
      ['PUT', '/schemas/{schemaId}', 'Change name and descriptions of a schema', 'The schema must not have an active version.', [CLIENT, SID, B({ name: 'delivery_note_schema', schemaDescription: 'Delivery notes that come with the goods', documentTypeDescription: 'Delivery note' }, 'New name and descriptions')], [201, 'Schema changed'], [404]],
      ['POST', '/schemas/{schemaId}', 'Create a new version', 'The new version starts with the fields of the latest active version and has the state draft.', [CLIENT, SID], [201, 'Version created'], [404]],
      ['GET', '/schemas/{schemaId}/versions', 'List the versions of a schema', '', [CLIENT, SID], [200, 'List of versions'], [404]],
      ['DELETE', '/schemas/{schemaId}/versions', 'Delete versions of a schema', 'Version 1 can be deleted only together with the schema. An empty payload deletes the schema with all versions.', [CLIENT, SID, B({ version: ['2'] }, 'Versions to delete')], [201, 'Versions deleted'], [404]],
      ['GET', '/schemas/{schemaId}/versions/{version}', 'Get one version with its fields', '', [CLIENT, SID, VER], [200, 'Version of the schema'], [404]],
      ['PUT', '/schemas/{schemaId}/versions/{version}', 'Change the description of a version', '', [CLIENT, SID, VER, B({ schemaDescription: 'Delivery notes that come with the goods' }, 'New description', ['schemaDescription'])], [201, 'Version changed'], [404]],
      ['POST', '/schemas/{schemaId}/versions/{version}/fields', 'Add fields to a version', 'The version must not be active. A field with a known name replaces the older one.', [CLIENT, SID, VER, B({ headerFields: [FIELD('deliveryNoteNumber', 'Delivery Note Number', 'Number of the delivery note', 'string'), FIELD('deliveryDate', 'Delivery Date', 'Day on which the goods arrived', 'date')], lineItemFields: [FIELD('quantity', 'Quantity', 'Delivered quantity', 'number')] }, `Fields for the header and for the line items.${li([['setup.type', 'auto (generative AI, or a model of SAP when you name a default extractor) or manual (from a template)'], ['formattingType', 'string, number, date, currency, country/region, discount or list of values'], ['description', 'a part of the prompt, at most 500 characters']])}`, ['headerFields[].name', 'lineItemFields[].name'])], [201, 'Fields saved'], [404]],
      ['POST', '/schemas/{schemaId}/versions/{version}/activate', 'Activate a version', 'Documents can use only active versions.', [CLIENT, SID, VER], [201, 'Version is active'], [404]],
      ['POST', '/schemas/{schemaId}/versions/{version}/deactivate', 'Deactivate a version', 'Needed before you change its fields. Not possible while a template uses the schema.', [CLIENT, SID, VER], [201, 'Version is inactive'], [404]],
      ['GET', '/schemas/{schemaId}/versions/{version}/export', 'Export a version', 'Gives a .json file that <b>POST /schemas/import</b> can read, for example in another client or tenant.', [CLIENT, SID, VER], [200, 'File'], [404]],
    ]],
    ['Template', 'Template API', [
      ['GET', '/templates', 'List the templates', '', [CLIENT, Q('includeHeader', 'With true, the header fields are in the answer', YN), Q('includeLineItems', 'With true, the line item fields are in the answer', YN), LIMIT, OFFSET, ORDER('name asc'), Q('schemaId', 'Only templates of this schema')], [200, 'List of templates']],
      ['POST', '/templates', 'Create or change a template', 'Without an ID, or with an unknown one, a new template is created. With the ID of a template it is changed.', [B({ name: 'invoices_bluefin', description: 'Invoices of Bluefin Design', clientId: 'c_00', schemaId: UID, schemaVersion: '1' }, 'Name, client and schema of the template', ['name', 'clientId', 'schemaId'])], [201, 'Template saved'], [422]],
      ['POST', '/templates/import', 'Import a template', 'Creates a template from an exported .zip file.', [CLIENT, FILE('Exported template (.zip)', '.zip,application/zip')], [201, 'Template created'], [415]],
      ['GET', '/templates/{template_id}', 'Get a template', '', [CLIENT, TID], [200, 'Template'], [404]],
      ['DELETE', '/templates/{template_id}', 'Delete a template', 'The template must not be active.', [CLIENT, TID], [200, 'Template deleted'], [404]],
      ['POST', '/templates/{template_id}/activate', 'Activate a template', 'The template needs at least one sample document.', [CLIENT, TID], [200, 'Template is active'], [404]],
      ['POST', '/templates/{template_id}/deactivate', 'Deactivate a template', '', [CLIENT, TID], [200, 'Template is inactive'], [404]],
      ['POST', '/templates/{template_id}/documents/{document_id}', 'Add a sample document to a template', 'The document must have been read with the schema of the template. A template has up to 5 samples.', [CLIENT, Q('validateDocumentStatus', 'With false, a document that is still being read is accepted too', YN), TID, DID], [200, 'Document added'], [404]],
      ['DELETE', '/templates/{template_id}/documents/{document_id}', 'Remove a sample document from a template', '', [CLIENT, TID, DID], [200, 'Document removed'], [404]],
      ['GET', '/templates/{template_id}/metadata', 'Get fixed values and extraction methods', '', [CLIENT, TID], [200, 'Settings of single fields'], [404]],
      ['POST', '/templates/{template_id}/metadata', 'Set fixed values and extraction methods', '', [CLIENT, TID, B({ metadata: [{ name: 'senderName', value: 'Bluefin Design Co.', extraction: 'template', isLineItemField: 'false' }] }, `Settings of single fields.${li([['value', 'fixed value, or null'], ['extraction', 'template (template, else AI), templateOnly or schema (AI only)']])}`, ['metadata', 'metadata[].name'])], [201, 'Settings saved'], [404]],
      ['GET', '/templates/{template_id}/export', 'Export a template', 'Gives a .zip file with the template, its schema and its sample documents.', [CLIENT, TID], [200, 'File'], [404], 'application/zip'],
    ]],
  ];
  const OPS = G.flatMap(([tag,, l]) => l.map(([m, path, sum, text, params, done, more, mime]) => ({ tag, m, path, sum, text, params, done, more: more || [], mime: mime || 'application/json', k: `${m} ${path}` })));
  const MEAN = { 400: 'The request has an error', 401: 'The token is missing, wrong or expired', 404: 'There is no such entry', 413: 'The file is too large', 415: 'The file type is not supported', 422: 'The request names something that does not exist, or the file cannot be read' };
  const codes = o => [o.done].concat((o.params.length ? [400] : []).concat(401, o.more).sort((a, b) => a - b).map(c => [c, MEAN[c]]));

  /* ---------- swagger.json ---------- */
  const plain = t => String(t || '').replace(/<li>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  X.spec = h => {
    const paths = {}; OPS.forEach(o => { const files = o.params.some(p => p.in === 'formData'); (paths[o.path] = paths[o.path] || {})[o.m.toLowerCase()] = Object.assign({ tags: [o.tag], summary: o.sum }, o.text ? { description: plain(o.text) } : {}, { operationId: (o.m + o.path).toLowerCase().replace(/[^a-z]+/g, '_').replace(/_$/, '') }, files ? { consumes: ['multipart/form-data'] } : {}, { produces: [o.mime] },
      { parameters: o.params.map(p => Object.assign({ name: p.n, in: p.in, description: plain(p.d), required: !!p.req }, p.in === 'body' ? { schema: { type: 'object', example: JSON.parse(p.ex) } } : { type: p.type === 'object' ? 'string' : p.type }, p.en && p.type !== 'boolean' ? { enum: p.en } : {})), responses: Object.fromEntries(codes(o).map(([c, t]) => [c, { description: t }])) }); });
    return { swagger: '2.0', info: { title: 'Document Information Extraction API', version: '1.0', description: 'Practice version of the SAP Document AI REST API.' }, host: h, basePath: BASE, schemes: ['https'], consumes: ['application/json'], produces: ['application/json'], securityDefinitions: { token: { type: 'apiKey', in: 'header', name: 'Authorization' } }, security: [{ token: [] }], tags: G.map(([name, description]) => ({ name, description })), paths };
  };

  /* ---------- the page ---------- */
  // tags, open: what is unfolded; tryOn: Try it out; vals, files: what was entered; res: the last answer; auth: the authorization
  const SW = { tags: {}, open: {}, tryOn: {}, vals: {}, files: {}, res: {}, view: {}, shut: {}, miss: {}, busy: {}, auth: '', dlg: false };
  // sample invoices for the upload, drawn by the generator of the Document AI screens
  const SAMPLES = ['dox-sample-invoice-1.pdf', 'dox-sample-invoice-2.pdf', 'dox-sample-invoice-3.pdf'];
  const sample = n => DAI.download(n, DAI.pdf(DAI.genDoc('invoice', n)), 'application/pdf');
  const valueOf = (o, p) => { const v = (SW.vals[o.k] || {})[p.n]; return v != null ? v : p.ex || ''; };
  const tint = t => esc(t).replace(/(&quot;(?:\\.|(?!&quot;)[^\\])*?&quot;)(\s*:)?|\b(true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g, (m, s, colon, w) => (s ? (colon ? `<b>${s}</b>${colon}` : `<i class="s">${s}</i>`) : `<i class="${w ? 'w' : 'n'}">${m}</i>`));
  const more = icon => `<svg class="sw-ch" viewBox="0 0 20 20" aria-hidden="true"><path d="${icon ? 'M4 13l6-6 6 6' : 'M4 7l6 6 6-6'}"></path></svg>`;
  const lock = on => `<svg class="sw-lk" viewBox="0 0 20 20" aria-hidden="true"><path d="${on ? 'M6 8V6a4 4 0 1 1 8 0v2h1a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zm2 0h4V6a2 2 0 1 0-4 0z' : 'M6 8V6a4 4 0 0 1 7.8-1.2l-1.9.6A2 2 0 0 0 8 6v2h7a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z'}"></path></svg>`;
  const typeOf = v => (v === null ? 'string' : typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'number') : typeof v);
  function modelOf(v, must, at) {
    if (Array.isArray(v)) return `[ ${modelOf(v[0], must, at + '[]')} ]`; if (!v || typeof v !== 'object') return `<i>${typeOf(v)}</i>`;
    return `{<div class="sw-mi">${Object.entries(v).map(([k, x]) => { const p = at ? `${at}.${k}` : k; return `<div><b>${esc(k)}</b>${must.includes(p) ? '<span class="sw-star">*</span>' : ''}: ${modelOf(x, must, p)}</div>`; }).join('')}</div>}`;
  }
  function field(o, p, on) {
    const a = `data-op="${esc(o.k)}" data-p="${p.n}" aria-label="${p.n}"`; const v = valueOf(o, p); const bad = (SW.miss[o.k] || []).includes(p.n) ? 'bad' : ''; const say = bad ? `<div class="sw-miss">Required field is not provided</div>` : '';
    if (p.type === 'file') return `<div class="sw-fl"><input type="file" class="sw-file ${bad}" ${a} accept="${p.accept || ''}" ${on ? '' : 'disabled'}><span class="sw-fname">${on && SW.files[o.k] ? esc(SW.files[o.k].name) : ''}</span></div>${say}`;
    if (p.en) return `<select class="sw-in ${bad}" ${a} ${on ? '' : 'disabled'}>${[''].concat(p.en).map(x => `<option value="${x}" ${String(v) === x ? 'selected' : ''}>${x || '--'}</option>`).join('')}</select>${say}`;
    if (p.in !== 'body' && p.type !== 'object') return `<input class="sw-in ${bad}" ${a} value="${esc(v)}" placeholder="${esc(p.n)}" spellcheck="false" autocomplete="off" ${on ? '' : 'disabled'}>${say}`;
    const area = `<textarea class="sw-in sw-body ${bad}" ${a} rows="${Math.max(10, Math.min(24, String(v).split('\n').length + 1))}" spellcheck="false" ${on ? '' : 'disabled'}>${esc(v)}</textarea>`; if (p.type === 'object' && p.in !== 'body') return area + say;
    const vk = o.k + p.n; const model = SW.view[vk] === 'model'; const shut = !!SW.shut[vk]; const tab = (k, l) => `<button type="button" class="${(k === 'model') === model ? 'on' : ''}" data-cb="${cb(() => { SW.view[vk] = k; render(); })}">${l}</button>`;
    return `<div class="sw-mt">${tab('', on ? 'Edit Value' : 'Example Value')}<span>|</span>${tab('model', 'Model')}</div>${model ? `<div class="sw-model">${modelOf(JSON.parse(p.ex), p.must || [], '')}</div>` : on && !shut ? area : `<pre class="sw-dark sw-ex">${tint(on ? v : p.ex)}</pre>`}${say}
      ${on && !model ? `<button type="button" class="sw-btn ${shut ? '' : 'sw-red'} sw-undo" data-cb="${cb(() => { SW.shut[vk] = !shut; render(); })}">${shut ? 'Edit' : 'Cancel'}</button>` : ''}<label class="sw-ct"><b>Parameter content type</b><select><option>application/json</option></select></label>`;
  }
  const paramRow = (o, p, on) => `<tr><td class="sw-pn">${p.req ? `<b>${esc(p.n)}</b><span class="sw-req">* required</span>` : `<span>${esc(p.n)}</span>`}<div class="sw-ty">${p.type}</div><i class="sw-wh">(${p.in})</i></td><td>${p.d ? `<div class="sw-pd">${p.d}</div>` : ''}${p.en && p.type !== 'boolean' ? `<div class="sw-av"><i>Available values</i> : ${p.en.join(', ')}</div>` : ''}${field(o, p, on)}</td></tr>`;
  const dark = (cls, html, copyText) => `<div class="sw-dk"><pre class="sw-dark ${cls}">${html}</pre>${copyText != null ? `<button type="button" class="sw-cp" title="Copy" aria-label="Copy" data-cb="${cb(() => copy(copyText))}"><ui5-icon name="copy"></ui5-icon></button>` : ''}</div>`;
  function answer(o) {
    const r = SW.res[o.k]; if (SW.busy[o.k]) return '<div class="sw-load"><ui5-busy-indicator active size="M"></ui5-busy-indicator></div>'; if (!r) return '';
    const bin = r.body instanceof Uint8Array; const text = bin ? '' : typeof r.body === 'string' ? r.body : J(r.body); const known = codes(o).some(([c]) => c === r.status);
    const body = bin ? (/^image\//.test(r.mime) ? `<div class="sw-img"><img src="${r.blob}" alt="Page of the document"></div>` : `<div class="sw-dfile"><a class="sw-get-file" href="${r.blob}" download="${esc(r.file)}">Download file</a></div>`)
      : `<div class="sw-dk"><pre class="sw-dark sw-rb">${typeof r.body === 'string' ? esc(text) : tint(text)}</pre><div class="sw-dkb"><button type="button" class="sw-cp in" title="Copy" aria-label="Copy the response" data-cb="${cb(() => copy(text))}"><ui5-icon name="copy"></ui5-icon></button><button type="button" class="sw-dl" data-cb="${cb(() => DAI.download(r.file, text, r.mime))}">Download</button></div></div>`;
    return `<div class="sw-live"><h5>Curl</h5>${dark('sw-curl', esc(r.curl).replace(/&#39;[^]*?&#39;/g, x => `<i class="s">${x}</i>`), r.curl)}<h5>Request URL</h5>${dark('sw-url', esc(r.url))}<h5>Server response</h5><table class="sw-pt"><tr><th>Code</th><th>Details</th></tr><tr><td class="sw-cc"><span class="sw-code">${r.status || ''}</span>${r.status && !known ? '<i>Undocumented</i>' : ''}</td><td>${r.status >= 400 ? `<div class="sw-err">Error: ${esc(REASON[r.status] || 'response status is ' + r.status)}</div>` : ''}<h5>Response body</h5>${body}${r.status ? `<h5>Response headers</h5>${dark('sw-rh', esc(Object.entries(r.headers).map(([a, b]) => ` ${a}: ${b} `).join('\n')))}` : ''}</td></tr></table></div>`;
  }
  const REASON = { 400: 'Bad Request', 401: 'Unauthorized', 404: 'Not Found', 405: 'Method Not Allowed', 413: 'Payload Too Large', 415: 'Unsupported Media Type', 422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error', 503: 'Service Unavailable' };
  function opHtml(o, origin) {
    const open = !!SW.open[o.k]; const on = !!SW.tryOn[o.k];
    return `<div class="sw-op sw-${o.m.toLowerCase()} ${open ? 'open' : ''}" data-op="${esc(o.k)}"><div class="sw-ow"><a role="button" tabindex="0" class="sw-oh" aria-expanded="${open}" data-cb="${cb(() => { SW.open[o.k] = !open; render(); })}"><span class="sw-m">${o.m}</span><span class="sw-path">${esc(o.path)}</span><span class="sw-sum">${esc(o.sum)}</span>${more(open)}</a><button type="button" class="sw-ol" title="${SW.auth ? 'Authorized' : 'Not authorized'}" aria-label="Authorization" data-cb="${cb(() => { SW.dlg = true; render(); })}">${lock(!!SW.auth)}</button></div>
      ${open ? `<div class="sw-ob">${o.text ? `<div class="sw-tx">${o.text}</div>` : ''}<div class="sw-bar"><h4>Parameters</h4>${on ? `<button type="button" class="sw-btn sw-red sw-cancel" data-cb="${cb(() => { SW.tryOn[o.k] = false; delete SW.miss[o.k]; render(); })}">Cancel</button>` : `<button type="button" class="sw-btn sw-try" data-cb="${cb(() => { SW.tryOn[o.k] = true; render(); })}">Try it out</button>`}</div>
        ${o.params.length ? `<table class="sw-pt sw-ps"><tr><th>Name</th><th>Description</th></tr>${o.params.map(p => paramRow(o, p, on)).join('')}</table>` : '<p class="sw-np">No parameters</p>'}
        ${o.k === 'POST /document/jobs' ? `<div class="sw-samples">Files for practice: ${SAMPLES.map((n, i) => `<a class="sw-sample" data-n="${n}" data-cb="${cb(() => sample(n))}">Sample Invoice ${i + 1}</a>`).join(' · ')}</div>` : ''}
        ${on ? `<div class="sw-exw"><button type="button" class="sw-btn sw-exec" data-cb="${cb(() => exec(origin, o))}">Execute</button>${SW.res[o.k] ? `<button type="button" class="sw-btn sw-clear" data-cb="${cb(() => { drop(o.k); render(); })}">Clear</button>` : ''}</div>` : ''}
        <div class="sw-bar"><h4>Responses</h4><label class="sw-rct">Response content type<select><option>${o.mime}</option></select></label></div>${answer(o)}
        <div class="sw-doc">${SW.res[o.k] ? '<h5>Responses</h5>' : ''}<table class="sw-pt"><tr><th>Code</th><th>Description</th></tr>${codes(o).map(([c, t]) => `<tr><td>${c}</td><td>${esc(t)}</td></tr>`).join('')}</table></div></div>` : ''}</div>`;
  }
  // what has the keyboard focus on this page: a redraw makes new elements, and the focus goes back to the same one
  let focus = null; const KEEP = ['sw-th', 'sw-oh', 'sw-ol', 'sw-in', 'sw-file', 'sw-exec', 'sw-try', 'sw-cancel', 'sw-clear', 'sw-undo'];
  const place = el => { const c = el && el.classList && KEEP.find(x => el.classList.contains(x)); if (!c) return null; const o = el.closest('.sw-op'); const t = el.closest('.sw-tag'); return JSON.stringify([c, o ? o.dataset.op : '', t ? t.dataset.tag : '', el.dataset.p || '']); };
  function html(origin) {
    focus = place(document.activeElement); SW.origin = origin;
    const h = origin.replace(/^https?:\/\//, ''); const json = `${origin}${BASE}/swagger.json`;
    return `<div class="sw-root"><div class="sw-info"><h2>Document Information Extraction API <span class="sw-ver">1.0</span></h2><div class="sw-bu">[ Base URL: ${esc(h + BASE)} ]</div><a class="sw-js" href="#/web?u=${encodeURIComponent(json)}">${BASE}/swagger.json</a><p>REST API of SAP Document AI, practice version. It works on the same clients, documents, schemas and templates as the basic UI.</p></div>
      <div class="sw-sch"><button type="button" class="sw-auth" id="swAuthorize" data-cb="${cb(() => { SW.dlg = true; render(); })}">Authorize ${lock(!!SW.auth)}</button></div>
      <div class="sw-tags">${G.map(([t, d]) => { const open = !!SW.tags[t]; return `<section class="sw-tag" data-tag="${t}"><a role="button" tabindex="0" class="sw-th" aria-expanded="${open}" data-cb="${cb(() => { SW.tags[t] = !open; render(); })}"><h3>${t}</h3><small>${d}</small>${more(open)}</a>${open ? OPS.filter(o => o.tag === t).map(o => opHtml(o, origin)).join('') : ''}</section>`; }).join('')}</div></div>`;
  }
  // Authorize: the page keeps the value until it is closed
  function overlay() {
    if (!SW.dlg) return ''; const close = () => { SW.dlg = false; render(); }; const btn = (id, l, cls, fn) => `<button type="button" class="sw-btn ${cls}" id="${id}" data-cb="${cb(fn)}">${l}</button>`;
    const put = () => { const v = $('#swTok').value.trim(); if (!v) { $('#swTok').focus(); return; } SW.auth = v; emit('swagger-auth', { act: 'authorize', bearer: /^Bearer\s+\S+/.test(v) }); render(); };
    return `<div class="sw-back" id="swDlg"><div class="sw-dlg" role="dialog" aria-modal="true" aria-labelledby="swDlgT"><div class="sw-dt"><h3 id="swDlgT">Available authorizations</h3><button type="button" class="sw-x" aria-label="Close" data-cb="${cb(close)}">×</button></div>
      <div class="sw-db"><h4><code>token</code> (apiKey)</h4>${SW.auth ? '<h6>Authorized</h6>' : ''}<p>Name: <code>Authorization</code></p><p>In: <code>header</code></p><p><b>Value:</b> ${SW.auth ? '<code>******</code>' : ''}</p>${SW.auth ? '' : `<input id="swTok" aria-label="Value" spellcheck="false" autocomplete="off" data-enter="${cb(put)}">`}
        <div class="sw-da">${SW.auth ? btn('swLogout', 'Logout', '', () => { SW.auth = ''; emit('swagger-auth', { act: 'logout' }); render(); }) : btn('swAuthGo', 'Authorize', 'sw-green', put)}${btn('swAuthClose', 'Close', '', close)}</div><p class="sw-hint">Practice page: paste only a token that you got on this site.</p></div></div></div>`;
  }

  /* ---------- Execute ---------- */
  const drop = k => { const r = SW.res[k]; if (r && r.blob) URL.revokeObjectURL(r.blob); delete SW.res[k]; };
  const NL = ' \\\n  ';
  function exec(origin, o) {
    const has = p => (p.type === 'file' ? !!SW.files[o.k] : String(valueOf(o, p)).trim() !== ''); const miss = o.params.filter(p => p.req && !has(p)).map(p => p.n);
    if (miss.length) { SW.miss[o.k] = miss; render(); const f = $('.sw-op.open .bad'); if (f) f.scrollIntoView({ block: 'nearest' }); return; } delete SW.miss[o.k];
    let path = o.path; const qs = new URLSearchParams(); let body; let send = ''; const form = o.params.filter(p => p.in === 'formData');
    o.params.forEach(p => { const v = String(valueOf(o, p)); if (p.in === 'path') path = path.replace(`{${p.n}}`, encodeURIComponent(v.trim())); else if (p.in === 'query' && v !== '') qs.set(p.n, v); else if (p.in === 'body') { body = v; send = `${NL}-H 'Content-Type: application/json'${NL}-d '${v}'`; } });
    if (form.length) { body = new FormData(); send = `${NL}-H 'Content-Type: multipart/form-data'`; form.forEach(p => { if (p.type === 'file') { const f = SW.files[o.k]; body.append(p.n, f); send += `${NL}-F '${p.n}=@${f.name};type=${f.type || 'application/octet-stream'}'`; } else { const v = String(valueOf(o, p)); body.append(p.n, v); send += `${NL}-F '${p.n}=${v}'`; } }); }
    const url = origin + BASE + path + (qs.toString() ? '?' + qs : ''); const headers = { accept: o.mime }; if (typeof body === 'string') headers['content-type'] = 'application/json'; if (SW.auth) headers.authorization = SW.auth;
    const curl = `curl -X '${o.m}'${NL}'${url}'${NL}-H 'accept: ${o.mime}'${SW.auth ? `${NL}-H 'Authorization: ${SW.auth}'` : ''}${send}`;
    const show = r => {
      delete SW.busy[o.k]; drop(o.k); const b = r.status ? r.body : 'Failed to fetch.\nThe server gave no answer.'; const bin = b instanceof Uint8Array; const h = Object.fromEntries(Object.entries(r.headers || {}).map(([a, z]) => [a.toLowerCase(), z])); const mime = String(h['content-type'] || 'application/json').split(';')[0];
      const size = bin ? b.length : new Blob([typeof b === 'string' ? b : JSON.stringify(b)]).size; const file = (/filename="([^"]+)"/.exec(h['content-disposition'] || '') || [])[1] || `response_${Date.now()}.${{ 'application/pdf': 'pdf', 'application/zip': 'zip', 'image/png': 'png' }[mime] || 'json'}`;
      SW.res[o.k] = Object.assign({ status: r.status || 0, body: b, url, curl, mime, file, headers: Object.assign({}, h['content-disposition'] ? { 'content-disposition': h['content-disposition'] } : {}, { 'content-length': size, 'content-type': mime, date: new Date().toUTCString(), server: 'nginx', 'strict-transport-security': 'max-age=31536000; includeSubDomains; preload;', 'x-vcap-request-id': guid() }) }, bin ? { blob: URL.createObjectURL(new Blob([b], { type: mime })) } : {}); render();
    };
    const r = AIC.request({ method: o.m, url, headers, body, via: 'swagger' }); if (r && typeof r.then === 'function') { SW.busy[o.k] = true; render(); r.then(show); } else show(r);
  }
  const keep = el => { (SW.vals[el.dataset.op] = SW.vals[el.dataset.op] || {})[el.dataset.p] = el.value; };
  document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('sw-in')) keep(e.target); });
  document.addEventListener('change', e => { const el = e.target; if (!el.classList) return; if (el.classList.contains('sw-in')) keep(el); if (el.classList.contains('sw-file')) { SW.files[el.dataset.op] = el.files[0] || null; render(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && SW.dlg && $('#swDlg')) { SW.dlg = false; render(); } });
  // the address of the page with these operations open; the first one is scrolled into view. inst: its instance, otherwise the page that was
  // open last. The links of the practice exercises use it
  function show(ops, inst) {
    const l = X.keys(); const k = inst ? l.find(z => z.inst.id === inst.id) : l.find(z => z.j.tenantuiurl === SW.origin) || l.find(z => z.inst.name === PR.L.daiInst); if (!k) return '#/web';
    ops.forEach(o => { const d = OPS.find(z => z.k === o); SW.tags[d.tag] = true; SW.open[o] = true; }); SW.to = ops[0] || ''; return '#/web?u=' + encodeURIComponent(k.j.tenantuiurl + k.j.swagger);
  }
  // returns the operation that has to be scrolled into view
  function after() {
    // a redraw makes new file inputs: give them the chosen file back, so they show its name like a browser does
    $$('.sw-file').forEach(el => { const f = SW.files[el.dataset.op]; if (!f || el.disabled) return; try { const dt = new DataTransfer(); dt.items.add(f); el.files = dt.files; const n = el.nextElementSibling; if (n && n.classList.contains('sw-fname')) n.textContent = ''; } catch (x) { /* the name stays next to the input */ } });
    const d = $('#swDlg'); if (d) { if (!d.contains(document.activeElement)) (d.querySelector('#swTok') || d.querySelector('#swAuthClose')).focus(); } else if (focus) { const swap = { 'sw-try': 'sw-cancel', 'sw-cancel': 'sw-try' }; const want = [focus, focus.replace(/^\["([\w-]+)"/, (m, c) => (swap[c] ? `["${swap[c]}"` : m))]; const el = $$('.sw a,.sw button,.sw input,.sw select,.sw textarea').find(x => want.includes(place(x))); if (el) el.focus({ preventScroll: true }); }
    const to = SW.to; SW.to = ''; return to ? $$('.sw-op').find(x => x.dataset.op === to) : null;
  }
  Object.assign(X, { SW, SAMPLES, PAGES: OPS, swagger: { html, overlay, after, show } });
})();
