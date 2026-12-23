/* SAP Document AI, basic UI. Core: field catalog (from SAP Help "Extracted Header Fields" and "Extracted Line Items"),
   state per instance and client, synthetic documents with a page layout, the extraction engine (machine learning default
   extractors, generative AI for fields without an extractor, templates, instant learning), the app shell and its menus. */
'use strict';
(function () {
  const DAI = window.DAI = { ui: { sel: {}, q: {}, sort: {}, filt: {} }, pages: {} };
  const H = (...p) => '#/document-ai' + (p.filter(x => x !== undefined && x !== '').length ? '/' + p.filter(x => x !== undefined && x !== '').join('/') : '');
  DAI.H = H;
  const TECH = 'document-information-extraction';
  const RCS = ['Document_Information_Extraction_UI_Document_Viewer', 'Document_Information_Extraction_UI_End_User', 'Document_Information_Extraction_UI_Templates_Admin'];
  DAI.RCS = RCS;

  /* ---------- field catalog: default extractors per standard document type (SAP Help) ---------- */
  const EXT = {"invoice":{"h":[["currencyCode","Currency Code","string","amounts"],["grossAmount","Gross Amount","number","amounts"],["netAmount","Net Amount","number","amounts"],["shippingAmount","Shipping Amount","number","amounts"],["taxAmount","Tax Amount","number","amounts"],["taxId","Supplier Tax ID","string","amounts"],["taxName","Tax Description","string","amounts"],["taxRate","Tax Rate","number","amounts"],["barcode","Barcode","string","details"],["invoiceReferenceNumber","Invoice Reference Number","string","details"],["purchaseOrderNumber","Purchase Order","string","details"],["documentDate","Invoice Date","date","document"],["documentNumber","Invoice Number","string","document"],["discount","Discount","string","payment"],["dueDate","Due Date","date","payment"],["paymentTerms","Payment Terms","string","payment"],["receiverAddress","Buyer Address","string","receiver"],["receiverCity","Buyer City","string","receiver"],["receiverContact","Buyer Contact","string","receiver"],["receiverCountryCode","Buyer Country Code","string","receiver"],["receiverDistrict","Buyer District","string","receiver"],["receiverExtraAddressPart","Buyer Extra Address","string","receiver"],["receiverHouseNumber","Buyer House Number","string","receiver"],["receiverName","Buyer Name","string","receiver"],["receiverPostalCode","Buyer Postal Code","string","receiver"],["receiverState","Buyer State","string","receiver"],["receiverStreet","Buyer Street","string","receiver"],["receiverTaxId","Buyer Tax ID","string","receiver"],["senderAddress","Supplier Address","string","sender"],["senderBankAccount","Supplier Bank Account","string","sender"],["senderCity","Supplier City","string","sender"],["senderCountryCode","Supplier Country Code","string","sender"],["senderDistrict","Supplier District","string","sender"],["senderExtraAddressPart","Supplier Extra Address","string","sender"],["senderHouseNumber","Supplier House Number","string","sender"],["senderName","Supplier Name","string","sender"],["senderPostalCode","Supplier Postal Code","string","sender"],["senderState","Supplier State","string","sender"],["senderStreet","Supplier Street","string","sender"],["deliveryDate","Delivery Date","date","shipTo"],["deliveryNoteNumber","Delivery Note Number","string","shipTo"]],"l":[["netAmount","Amount","number","amounts"],["description","Description","string","details"],["materialNumber","Material Number","string","details"],["purchaseOrderNumber","Purchase Order Number","string","details"],["quantity","Quantity","number","details"],["unitOfMeasure","Unit of Measure","string","details"],["unitPrice","Unit Price","number","details"]]},
    "paymentAdvice":{"h":[["currencyCode","Currency Code","string","amounts"],["grossAmount","Payment Amount","number","amounts"],["taxId","Business Partner Tax ID","string","amounts"],["documentDate","Payment Date","date","document"],["documentNumber","Payment Reference","string","document"],["senderAddress","Business Partner Address","string","sender"],["senderName","Business Partner Name","string","sender"]],"l":[["deductionAmount","Deductions","number","amounts"],["discountAmount","Discount Amount","number","amounts"],["netAmount","Amount","number","amounts"],["documentDate","Document Date","date","details"],["documentNumber","Document Number","string","details"]]},
    "purchaseOrder":{"h":[["currencyCode","Currency Code","string","amounts"],["grossAmount","Total Amount","number","amounts"],["netAmount","Subtotal Amount","number","amounts"],["taxId","Tax ID","string","amounts"],["taxIdNumber","Tax ID Number","string","amounts"],["quantity","Quantity","number","details"],["documentDate","Purchase Order Date","date","document"],["documentNumber","Purchase Order Number","string","document"],["paymentTerms","Payment Terms","string","payment"],["receiverId","Supplier ID","string","receiver"],["senderAddress","Buyer Address","string","sender"],["senderBankAccount","Buyer Bank Account","string","sender"],["senderCity","Buyer City","string","sender"],["senderCountryCode","Buyer Country Code","string","sender"],["senderDistrict","Buyer District","string","sender"],["senderEmail","Buyer Email","string","sender"],["senderExtraAddressPart","Buyer Extra Address","string","sender"],["senderFax","Buyer Fax","string","sender"],["senderHouseNumber","Buyer House Number","string","sender"],["senderId","Buyer ID","string","sender"],["senderName","Buyer Name","string","sender"],["senderPhone","Buyer Phone","string","sender"],["senderPostalCode","Buyer Postal Code","string","sender"],["senderState","Buyer State","string","sender"],["senderStreet","Buyer Street","string","sender"],["deliveryDate","Delivery Date","date","shipTo"],["shippingTerms","Ship-to Party Terms","string","shipTo"],["shipToAddress","Ship-to Party Address","string","shipTo"],["shipToCity","Ship-to Party City","string","shipTo"],["shipToCountryCode","Ship-to Party Country Code","string","shipTo"],["shipToDistrict","Ship-to Party District","string","shipTo"],["shipToEmail","Ship-to Party Email","string","shipTo"],["shipToExtraAddressPart","Ship-to Party Extra Address","string","shipTo"],["shipToFax","Ship-to Party Fax Number","string","shipTo"],["shipToHouseNumber","Ship-to Party House Number","string","shipTo"],["shipToName","Ship-to Party Company Name","string","shipTo"],["shipToPhone","Ship-to Party Phone Number","string","shipTo"],["shipToPostalCode","Ship-to Party Postal Code","string","shipTo"],["shipToState","Ship-to Party State","string","shipTo"],["shipToStreet","Ship-to Party Street","string","shipTo"]],"l":[["currencyCode","Currency Code","string","amounts"],["netAmount","Amount","number","amounts"],["customerMaterialNumber","Customer Material Number","string","details"],["description","Description","string","details"],["globalTradeItemNumber","Global Trade Item Number","string","details"],["materialNumber","Material Number","string","details"],["quantity","Quantity","number","details"],["senderMaterialNumber","Sender Material Number","string","details"],["supplierMaterialNumber","Supplier Material Number","string","details"],["unitOfMeasure","Unit of Measure","string","details"],["unitPrice","Unit Price","number","details"],["itemNumber","Item Number","string","details"]]}};
  DAI.EXT = EXT;
  const TYPES = [['custom', 'Custom'], ['invoice', 'Invoice'], ['paymentAdvice', 'Payment Advice'], ['purchaseOrder', 'Purchase Order']];
  DAI.TYPES = TYPES;
  DAI.typeName = t => (TYPES.find(x => x[0] === t) || [t, t === 'businessCard' ? 'Business Card' : t])[1]; // business cards: only through the REST API (dai-card.js)
  DAI.DTYPES = ['string', 'number', 'date', 'currency', 'country/region', 'discount', 'list of values'];
  const dtypeOf = (name, t) => name === 'currencyCode' ? 'currency' : /CountryCode$/.test(name) ? 'country/region' : name === 'discount' ? 'discount' : t;
  DAI.extList = (doc, kind) => doc === 'custom' ? [] : (EXT[doc] || { h: [], l: [] })[kind === 'line' ? 'l' : 'h'];
  // file types per SAP Help "Supported File Types" (embedded and premium edition; base edition only images and PDF)
  DAI.FILES_PREMIUM = 'DOC, DOCM, DOCX, DOT, DOTM, DOTX, EML, EMLX, JPEG, JPG, MSG, ODT, OFT, OLM, PAGES, PDF, PNG, RTF, TIF, TIFF, TXT';
  DAI.FILES_BASE = 'PDF, JPG, PNG, TIFF';

  /* ---------- SAP schemas (preconfigured, cannot be deleted) ---------- */
  const NOLABEL = /^(receiver|sender)(City|CountryCode|District|ExtraAddressPart|HouseNumber|PostalCode|State|Street)$/;
  const INV_ORDER = ['barcode', 'currencyCode', 'deliveryDate', 'deliveryNoteNumber', 'discount', 'documentDate', 'documentNumber', 'dueDate', 'grossAmount', 'netAmount', 'paymentTerms', 'purchaseOrderNumber', 'receiverAddress', 'receiverCity', 'receiverContact', 'receiverCountryCode', 'receiverDistrict', 'receiverExtraAddressPart', 'receiverHouseNumber', 'receiverName', 'receiverPostalCode', 'receiverState', 'receiverStreet', 'receiverTaxId', 'senderAddress', 'senderBankAccount', 'senderCity', 'senderCountryCode', 'senderDistrict', 'senderExtraAddressPart', 'senderHouseNumber', 'senderName', 'senderPostalCode', 'senderState', 'senderStreet', 'shippingAmount', 'taxAmount', 'taxId', 'taxName', 'taxRate'];
  const fieldFromExt = (e, pre) => ({ id: pre + e[0], name: e[0], label: NOLABEL.test(e[0]) ? '' : e[1], desc: '', type: dtypeOf(e[0], e[2]), setup: 'auto', ext: e[0], cat: '', lov: [] });
  function sapSchemas() {
    const mk = (id, name, doc, desc, header, line, extra) => Object.assign({ id, name, doc, desc, sap: true, ocr: 'Document', created: '2023-10-09T08:00:00Z', versions: [{ v: 1, status: 'ACTIVE', header, line, cats: [], created: '2023-10-09T08:00:00Z' }] }, extra || {});
    const inv = INV_ORDER.map(n => fieldFromExt(EXT.invoice.h.find(e => e[0] === n), 'sinv-h-'));
    const invL = ['description', 'netAmount', 'quantity', 'unitPrice', 'materialNumber', 'unitOfMeasure'].map(n => fieldFromExt(EXT.invoice.l.find(e => e[0] === n), 'sinv-l-'));
    const po = EXT.purchaseOrder.h.map(e => fieldFromExt(e, 'spo-h-')); const poL = EXT.purchaseOrder.l.map(e => fieldFromExt(e, 'spo-l-'));
    const pa = EXT.paymentAdvice.h.map(e => fieldFromExt(e, 'spa-h-')); const paL = EXT.paymentAdvice.l.map(e => fieldFromExt(e, 'spa-l-'));
    return [mk('sap-po', 'SAP_purchaseOrder_schema', 'purchaseOrder', 'Schema configuration for document type :purchaseOrder', po, poL),
      mk('sap-pa', 'SAP_paymentAdvice_schema', 'paymentAdvice', 'Schema configuration for document type :paymentAdvice', pa, paL),
      mk('sap-inv', 'SAP_invoice_schema', 'invoice', 'Schema configuration for document type :invoice', inv, invL),
      mk('sap-ocr', 'SAP_OCROnly_schema', 'custom', 'OCR Schema configuration for document type :custom', [], [])];
  }

  /* ---------- state ---------- */
  DAI.sas = () => S.subaccounts.filter(sa => sa.subs.some(s => s.svc === TECH && s.status === 'Subscribed'));
  DAI.insts = sa => sa.insts.filter(i => i.svc === TECH && i.status === 'Created');
  DAI.ensure = () => {
    if (!S.daiSeeded) {
      S.daiSeeded = true;
      const sa = S.subaccounts.find(x => x.id === 'sa-ai');
      if (sa) {
        [['default'], ['premium_edition']].forEach(([p]) => { if (!sa.ents.some(e => e.svc === TECH && e.plan === p)) sa.ents.push({ svc: TECH, plan: p, qty: p === 'default' ? null : 1 }); });
        if (!sa.insts.some(i => i.svc === TECH)) sa.insts.push({ id: guid(), name: 'doc-ai', svc: TECH, plan: 'premium_edition', env: 'Other', space: '', status: 'Created', created: '2026-11-20T09:00:00Z', keys: [{ name: 'doc-ai-key', created: '2026-11-20T09:05:00Z' }], bindings: [] });
        if (!sa.subs.some(s => s.svc === TECH)) sa.subs.push({ svc: TECH, plan: 'default', status: 'Subscribed', created: '2026-11-20T09:10:00Z' });
        if (window.Cockpit && Cockpit.addAppRcs) Cockpit.addAppRcs(sa, TECH);
        const me = sa.users.find(u => u.email === S.me.email); if (me) RCS.slice(1).forEach(r => { if (!me.rcs.includes(r)) me.rcs.push(r); });
      }
    }
    if (!S.dai) S.dai = { v: 1, sa: '', inst: '', client: 'default', data: {}, clients: {}, ui: { conf: { high: 80, med: 51, low: 0, cHigh: '#2b7c2b', cMed: '#e76500', cLow: '#e90b0b' }, cats: false, lang: 'en', autosave: false } };
    return S.dai;
  };
  window.AFTER_LOAD = window.AFTER_LOAD || []; window.AFTER_LOAD.push(DAI.ensure);
  // clients are created with the REST API (POST /clients); a new instance starts with the client "default" only, the one of AI-Dev has two more
  const seedClients = id => [{ id: 'default', name: 'Default' }].concat(S.subaccounts.some(sa => sa.id === 'sa-ai' && (sa.insts || []).some(i => i.id === id && i.name === 'doc-ai')) ? [{ id: 'c_00', name: 'test' }, { id: 'c_01', name: 'production' }] : []);
  DAI.clientsOf = id => { const D = DAI.ensure(); return D.clients[id] || (D.clients[id] = seedClients(id)); };
  DAI.clients = () => DAI.clientsOf(S.dai.inst);
  // runs fn for an instance and a client, whatever the screens show at the moment (the REST API, the timer that finishes documents)
  DAI.at = (inst, client, fn) => {
    const D = DAI.ensure(); const was = [D.sa, D.inst, D.client]; const sa = S.subaccounts.find(x => (x.insts || []).some(i => i.id === inst)); if (sa) D.sa = sa.id; D.inst = inst; D.client = client;
    try { return fn(DAI.store()); } finally { [D.sa, D.inst, D.client] = was; }
  };
  DAI.store = () => {
    // the practice engine and the timer can ask before anyone has opened Document AI: then the instance is chosen first
    const D = S.dai; if (!D.inst) DAI.access(); const k = D.inst + '|' + D.client;
    if (!D.data[k]) { D.data[k] = { docs: [], schemas: [], templates: [], seq: 1 }; if (D.client === 'default' && DAI.clients().some(c => c.id === 'default')) seedDocs(D.data[k]); }
    return D.data[k];
  };
  let SAPS = null;
  DAI.allSchemas = () => (SAPS || (SAPS = sapSchemas())).concat(DAI.store().schemas);
  DAI.schema = id => (id === 'sap-bc' ? DAI.cardSchema() : DAI.allSchemas().find(s => s.id === id));
  DAI.ver = (s, v) => s && (s.versions.find(x => x.v === +v) || s.versions[0]);
  DAI.latest = s => s.versions[s.versions.length - 1];
  DAI.descOf = (s, v) => (v && v.desc != null ? v.desc : s.desc); // a version has a description of its own after a change through the REST API
  DAI.template = id => DAI.store().templates.find(t => t.id === id);
  DAI.doc = id => DAI.store().docs.find(d => d.id === id);
  DAI.plan = () => { const i = S.subaccounts.flatMap(sa => sa.insts || []).find(x => x.id === S.dai.inst) || DAI.access().inst; return i ? i.plan : 'blocks_of_100'; };
  DAI.premium = () => ['premium_edition', 'embedded_edition', 'free'].includes(DAI.plan());
  // instant learning works only after its configuration key was set with the API (premium and embedded edition)
  DAI.learns = () => DAI.premium() && !!window.DOXAPI && DOXAPI.conf(S.dai.inst, S.dai.client, 'enableInstantLearning') === 'true';
  DAI.isAdmin = () => { const c = DAI.access(); return c.sa && Cockpit.hasRc(c.sa, [RCS[2]]); };
  DAI.canEdit = () => { const c = DAI.access(); return c.sa && Cockpit.hasRc(c.sa, [RCS[1], RCS[2]]); };
  DAI.access = () => {
    const D = DAI.ensure(); const sas = DAI.sas();
    let sa = sas.find(x => x.id === D.sa) || sas[0];
    if (!sa) return { err: 'nosub' };
    D.sa = sa.id;
    const insts = DAI.insts(sa); let inst = insts.find(i => i.id === D.inst) || insts[0];
    if (!inst) return { sa, err: 'noinst' };
    if (D.inst !== inst.id) { D.inst = inst.id; D.client = 'default'; }
    if (!Cockpit.hasRc(sa, RCS)) return { sa, inst, err: 'norole' };
    return { sa, inst };
  };

  /* ---------- deterministic random ---------- */
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = hash(seed); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  DAI.rng = rng; DAI.hash = hash;
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  /* ---------- synthetic documents: made-up companies, drawn on a 612 x 792 pt page ---------- */
  const SUPPLIERS = [
    { name: 'Bluefin Design Co.', extra: 'Suite 5A-1204', house: '123', street: 'Somewhere Street', city: 'Your City', state: 'AZ', zip: '12345', cc: 'US', country: 'United States', email: 'admin@bluefin-design.example', tax: '94-3021778', bank: '12341234', cur: 'USD', sym: '$', style: 0 },
    { name: 'Nordlicht Bürotechnik GmbH', extra: '', house: '17', street: 'Hafenstraße', city: 'Hamburg', state: '', zip: '20457', cc: 'DE', country: 'Germany', email: 'rechnung@nordlicht.example', tax: 'DE811234567', bank: 'DE89 3704 0044 0532 0130 00', cur: 'EUR', sym: '€', style: 1 },
    { name: 'Maple Leaf Office Supply Ltd.', extra: 'Unit 4', house: '88', street: 'King Street West', city: 'Toronto', state: 'ON', zip: 'M5H 1A1', cc: 'CA', country: 'Canada', email: 'ar@mapleleaf-office.example', tax: '123456789RT0001', bank: '00211-004-1234567', cur: 'CAD', sym: 'CA$', style: 2 },
    { name: 'Harbor Freight Parts LLC', extra: 'Building C', house: '4500', street: 'Harbor Boulevard', city: 'Long Beach', state: 'CA', zip: '90802', cc: 'US', country: 'United States', email: 'invoices@harborparts.example', tax: '33-0981234', bank: '026009593 4471', cur: 'USD', sym: '$', style: 0 },
  ];
  const ABC_SUP = { name: 'ABC Communication', extra: '', house: '24', street: 'Harbour Road', city: 'Springfield', state: 'IL', zip: '62701', cc: 'US', country: 'United States', email: 'billing@abc-communication.example', tax: '36-4417702', bank: '071000013 5521', cur: 'USD', sym: '', style: 0 };
  const BUYERS = [
    { name: 'Test Business', extra: '', house: '123', street: 'Somewhere St', city: 'Melbourne', state: 'VIC', zip: '3000', cc: 'AU', country: 'Australia', contact: 'test@test.com', tax: '51 824 753 556', id: '100045' },
    { name: 'Acme Learning Ltd.', extra: 'Floor 3', house: '5', street: 'Market Square', city: 'Leeds', state: '', zip: 'LS1 6DT', cc: 'GB', country: 'United Kingdom', contact: 'Priya Sharma', tax: 'GB123456789', id: '100212' },
    { name: 'Riverbend Clinics Inc.', extra: 'Suite 210', house: '901', street: 'Congress Avenue', city: 'Austin', state: 'TX', zip: '78701', cc: 'US', country: 'United States', contact: 'Dana Lee', tax: '74-2233441', id: '100388' },
  ];
  const ITEMS = [['Web Design', 'This is a sample description...', 'SRV-WEB', 'h'], ['Logo redesign', 'Three drafts and final files', 'SRV-LOGO', 'h'], ['Hosting (12 months)', 'Shared hosting, 50 GB', 'HST-12', 'EA'],
    ['Toner cartridge black', 'TN-2420 compatible', 'TN-2420', 'EA'], ['Copy paper A4 80 g', '500 sheets per ream', 'PAP-A4-80', 'RM'], ['Ergonomic office chair', 'Mesh back, adjustable arms', 'CH-ERG-2', 'EA'],
    ['USB-C docking station', '2 x HDMI, 100 W', 'DK-USBC-9', 'EA'], ['Hex bolt M8 x 40', 'Zinc plated, box of 100', 'HB-M8-40', 'BX'], ['Safety gloves, size L', 'Nitrile coated', 'GL-NIT-L', 'PR']];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const iso = d => d.toISOString().slice(0, 10);
  const longDate = d => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  const deDate = d => `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`;
  const money = (n, sup) => sup.style === 1 ? n.toFixed(2).replace('.', ',') + ' €' : sup.sym + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  // text width in points, measured with the same font the preview uses
  let MC = null;
  const W = (t, fs, b) => { try { if (!MC) MC = document.createElement('canvas').getContext('2d'); MC.font = `${b ? 'bold ' : ''}${fs}px Helvetica, Arial, sans-serif`; return MC.measureText(String(t)).width; } catch (e) { return String(t).length * fs * 0.55; } };

  function layout() {
    const L = { blocks: [], rules: [], fmap: {}, lmap: [] };
    // k: name of the place on the page, lbl: the label printed next to the text, m and nr: what the text is about (words of
    // DAI.gen) when the label alone does not say it, gt: the heading a table row belongs to, c: colour, ocr: what is read in
    // place of the printed text, sure: the confidence for this text
    const add = (x, y, t, o = {}) => {
      const fs = o.fs || 9; t = String(t); if (o.al === 'r') x -= W(t, fs, o.b);
      const b = { x: Math.round(x * 10) / 10, y, t, fs, b: !!o.b, k: o.k || '', lbl: o.lbl || '', g: o.g || '' };
      ['m', 'nr', 'gt', 'c', 'ocr', 'sure'].forEach(z => { if (o[z]) b[z] = o[z]; });
      L.blocks.push(b); const i = L.blocks.length - 1;
      [].concat(o.f || []).forEach(f => (L.fmap[f] = L.fmap[f] || []).push(i));
      if (o.li != null) { const m = L.lmap[o.li] = L.lmap[o.li] || {}; [].concat(o.lf || []).forEach(f => (m[f] = m[f] || []).push(i)); b.li = o.li; }
      return i;
    };
    // a line made of pieces, each piece can belong to fields
    const row = (x, y, pieces, o = {}) => { let cx = x; pieces.forEach(([t, f, k]) => { if (t === '' || t == null) return; add(cx, y, t, Object.assign({}, o, { f: (o.f ? [].concat(o.f) : []).concat(f || []), k: k || o.k })); cx += W(t + ' ', o.fs || 9, o.b); }); };
    const rule = (x1, y1, x2, y2) => L.rules.push([x1, y1, x2, y2]);
    const fill = (x, y, w, h, c) => (L.fills = L.fills || []).push([x, y, w, h, c]);
    // a rubber stamp over the text: a frame with lines of text, turned by some degrees
    const stamp = (x, y, w, h, t, c, turn) => (L.stamps = L.stamps || []).push({ x, y, w, h, t, c, turn });
    return { L, add, row, rule, fill, stamp };
  }
  DAI.layout = layout; DAI.textWidth = (t, fs, b) => W(t, fs, b);
  function addrRows(row, x, y, p, pre, o) {
    const lines = [];
    if (p.extra) lines.push([[p.extra, [pre + 'ExtraAddressPart', pre + 'Address'], pre + '.extra']]);
    lines.push([[p.house, [pre + 'HouseNumber', pre + 'Address'], pre + '.house'], [p.street, [pre + 'Street', pre + 'Address'], pre + '.street']]);
    lines.push([[p.city + (p.state || p.zip ? ',' : ''), [pre + 'City', pre + 'Address'], pre + '.city'], [p.state, [pre + 'State', pre + 'Address'], pre + '.state'], [p.zip, [pre + 'PostalCode', pre + 'Address'], pre + '.zip']]);
    lines.push([[p.country, [pre + 'CountryCode'], pre + '.country']]);
    lines.forEach((l, i) => row(x, y + i * 13, l, o));
    return y + lines.length * 13;
  }
  DAI.genDoc = (type, name) => {
    const own = DAI.sampleOf && DAI.sampleOf(name); if (own) return own; // the documents of the Practice challenges (dai-samples.js)
    if (type === 'businessCard') return DAI.cardDoc(name);
    const r = rng(type + '|' + name);
    const { L, add, row, rule } = layout();
    // sample-invoice-abc.pdf: the invoice of SAP's tutorial series on SAP Build Process Automation (ABC Communication, 174221, 220.00)
    const ABC = /invoice-abc\b/.test(name); const GENAI = /invoice-genai\b/.test(name); // sample-invoice-genai.pdf has a source number, like the one of SAP's tutorial
    const sup = ABC ? ABC_SUP : GENAI || /invoice-1\b|invoice_1\b/.test(name) ? SUPPLIERS[0] : pick(r, SUPPLIERS); const buy = /invoice-1\b/.test(name) ? BUYERS[0] : /^dox-sample-invoice-2\b/.test(name) ? BUYERS[1] : pick(r, BUYERS);
    const base = new Date(Date.UTC(2025 + Math.floor(r() * 2), Math.floor(r() * 12), 13 + Math.floor(r() * 15)));
    const T = { h: {}, l: [] }; const style = sup.style;
    const lineCount = 1 + Math.floor(r() * 4);
    const lines = []; const used = new Set();
    for (let i = 0; i < lineCount; i++) { let it; do { it = pick(r, style === 0 && i === 0 ? ITEMS.slice(0, 3) : ITEMS); } while (used.has(it[0]) && used.size < ITEMS.length); used.add(it[0]);
      const q = it[3] === 'h' ? 1 + Math.floor(r() * 8) : 1 + Math.floor(r() * 40); const up = Math.round((it[3] === 'h' ? 60 + r() * 90 : 3 + r() * 180) * 100) / 100; lines.push({ it, q, up, amt: Math.round(q * up * 100) / 100 }); }
    if (/invoice-1\b/.test(name)) { lines.length = 1; lines[0] = { it: ITEMS[0], q: 1, up: 85, amt: 85 }; }
    if (ABC) { lines.length = 2; lines[0] = { it: ['Internet service (monthly)', 'Business fibre 500 Mbit/s', 'TEL-NET', 'EA'], q: 1, up: 150, amt: 150 }; lines[1] = { it: ['Mobile plan', 'Two SIM cards, 20 GB', 'TEL-MOB', 'EA'], q: 2, up: 25, amt: 50 }; }
    const net = Math.round(lines.reduce((a, l) => a + l.amt, 0) * 100) / 100;
    const add2 = (o, f, v) => { o[f] = v; };
    if (type === 'invoice') {
      const no = ABC ? '174221' : /invoice-1\b/.test(name) ? 'INV-3337' : 'INV-' + (1000 + Math.floor(r() * 8999)); const po = /invoice-1\b/.test(name) ? '12345' : String(10000 + Math.floor(r() * 89999));
      const d = /invoice-1\b/.test(name) ? new Date(Date.UTC(2016, 0, 25)) : base; const due = new Date(d.getTime() + (style === 1 ? 14 : /invoice-1\b/.test(name) ? 6 : 30) * 864e5);
      const taxRate = ABC || /invoice-1\b/.test(name) ? 10 : style === 1 ? 19 : pick(r, [0, 5, 8.25, 10, 13]); const tax = Math.round(net * taxRate) / 100; const ship = ABC || /invoice-1\b/.test(name) ? 0 : pick(r, [0, 0, 7.5, 12]);
      const gross = Math.round((net + tax + ship) * 100) / 100; const terms = style === 1 ? 'Zahlbar innerhalb 14 Tagen ohne Abzug' : `within ${Math.round((due - d) / 864e5)} days from date of invoice.`;
      const dn = r() < 0.5 ? 'DN-' + (20000 + Math.floor(r() * 9999)) : '';
      const dfmt = style === 1 ? deDate : longDate;
      // header area
      if (style === 0) { add(48, 52, sup.name, { fs: 22, b: true, k: 'logo' }); add(564, 128, 'Invoice', { fs: 26, al: 'r', k: 'title' }); }
      else if (style === 1) { add(48, 48, sup.name, { fs: 15, b: true, k: 'logo' }); add(48, 66, `${sup.house} ${sup.street} · ${sup.zip} ${sup.city}`, { fs: 7, k: 'sline' }); add(380, 150, 'RECHNUNG', { fs: 16, b: true, k: 'title' }); }
      else { add(48, 50, 'INVOICE', { fs: 24, b: true, k: 'title' }); add(564, 50, sup.name, { fs: 12, b: true, al: 'r', k: 'logo' }); }
      const fx = style === 2 ? 380 : 48; const fy = style === 2 ? 70 : style === 1 ? 92 : 170;
      add(fx, fy, style === 1 ? 'Lieferant:' : 'From:', { fs: 10, b: true, k: 'lab.from' });
      add(fx, fy + 14, sup.name, { fs: 9, f: ['senderName'], k: 'sender.name', lbl: 'Supplier Name' });
      let y = addrRows(row, fx, fy + 27, sup, 'sender', { lbl: 'Supplier Address' });
      add(fx, y, sup.email, { fs: 9, k: 'sender.email', lbl: 'Email' }); add(fx, y + 13, (style === 1 ? 'USt-IdNr.: ' : 'Tax ID: '), { fs: 8, k: 'lab.tax' }); add(fx + 46, y + 13, sup.tax, { fs: 8, f: ['taxId'], k: 'sender.tax', lbl: 'Tax ID' });
      // the box with number, dates and total
      const bx = style === 2 ? 48 : 330; const by = style === 2 ? 96 : style === 1 ? 180 : 170; const rows = style === 1
        ? [['Rechnungsnummer', no, 'documentNumber', 'no'], ['Bestellnummer', po, 'purchaseOrderNumber', 'po'], ['Rechnungsdatum', dfmt(d), 'documentDate', 'date'], ['Fällig am', dfmt(due), 'dueDate', 'due'], ['Gesamtbetrag', money(gross, sup), 'grossAmount', 'total']]
        : [['Invoice Number', no, 'documentNumber', 'no'], ['Order Number', po, 'purchaseOrderNumber', 'po'], ['Invoice Date', dfmt(d), 'documentDate', 'date'], ['Due Date', dfmt(due), 'dueDate', 'due'], ['Total Due', money(gross, sup), 'grossAmount', 'total']];
      rows.forEach(([l, v, f, k], i) => { const yy = by + i * 20; rule(bx, yy - 4, bx + 234, yy - 4); add(bx + 6, yy + 8, l, { fs: 10, b: i === 4, k: 'lab.' + k }); add(bx + 118, yy + 8, v, { fs: 10, b: i === 4, f: i === 4 ? [] : [f], k: 'box.' + k, lbl: l }); });
      rule(bx, by + 96, bx + 234, by + 96); rule(bx, by - 4, bx, by + 96); rule(bx + 112, by - 4, bx + 112, by + 96); rule(bx + 234, by - 4, bx + 234, by + 96);
      if (GENAI) { add(bx + 6, by + 112, 'Source No.', { fs: 9, k: 'lab.src' }); add(bx + 118, by + 112, 'S-20417', { fs: 9, k: 'src', lbl: 'Source No.' }); }
      // receiver
      const ty = style === 2 ? 250 : style === 1 ? 300 : 312; const tx = 48;
      add(tx, ty, style === 1 ? 'Rechnungsempfänger:' : 'To:', { fs: 10, b: true, k: 'lab.to' });
      add(tx, ty + 14, buy.name, { fs: 9, f: ['receiverName', 'receiverAddress'], k: 'receiver.name', lbl: 'Buyer Name' });
      y = addrRows(row, tx, ty + 27, buy, 'receiver', { lbl: 'Buyer Address' });
      add(tx, y, buy.contact, { fs: 9, f: ['receiverContact'], k: 'receiver.contact', lbl: 'Buyer Contact' });
      if (dn) { add(330, ty + 14, style === 1 ? 'Lieferschein:' : 'Delivery Note:', { fs: 9, k: 'lab.dn' }); add(410, ty + 14, dn, { fs: 9, f: ['deliveryNoteNumber'], k: 'dn', lbl: 'Delivery Note Number' });
        add(330, ty + 27, style === 1 ? 'Lieferdatum:' : 'Delivery Date:', { fs: 9, k: 'lab.dd' }); add(410, ty + 27, dfmt(new Date(d.getTime() - 2 * 864e5)), { fs: 9, f: ['deliveryDate'], k: 'dd', lbl: 'Delivery Date' }); }
      // line items
      const ly = y + 36; const cols = style === 1 ? [['Menge', 48], ['Bezeichnung', 100], ['Einzelpreis', 380], ['Betrag', 564]] : [['Hrs/Qty', 48], ['Service', 110], ['Rate/Price', 380], ['Adjust', 455], ['Sub Total', 564]];
      rule(48, ly - 6, 564, ly - 6); cols.forEach(([c, x], i) => add(x + (i === cols.length - 1 ? 0 : 4), ly + 8, c, { fs: 10, b: true, al: i === cols.length - 1 ? 'r' : '', k: 'th.' + i })); rule(48, ly + 16, 564, ly + 16);
      lines.forEach((l, i) => { const yy = ly + 30 + i * 30;
        add(52, yy, l.q.toFixed(2), { fs: 10, li: i, lf: ['quantity'], k: 'li.qty', lbl: 'Quantity' });
        add(114, yy, l.it[0], { fs: 10, li: i, lf: ['description'], k: 'li.desc', lbl: 'Description' }); add(114, yy + 12, l.it[1], { fs: 8, li: i, lf: ['description'], k: 'li.desc2', lbl: 'Description' });
        if (style !== 0) add(300, yy, l.it[2], { fs: 8, li: i, lf: ['materialNumber'], k: 'li.mat', lbl: 'Material Number' });
        add(384, yy, money(l.up, sup), { fs: 10, li: i, lf: ['unitPrice'], k: 'li.up', lbl: 'Unit Price' });
        if (style !== 1) add(459, yy, '0.00%', { fs: 10, k: 'li.adj' });
        add(564, yy, money(l.amt, sup), { fs: 10, al: 'r', li: i, lf: ['netAmount'], k: 'li.amt', lbl: 'Amount' });
        T.l.push({ quantity: String(l.q), description: l.it[0] + ' ' + l.it[1], materialNumber: style !== 0 ? l.it[2] : '', unitPrice: String(l.up), netAmount: String(l.amt), unitOfMeasure: l.it[3] === 'h' ? 'h' : '', purchaseOrderNumber: '' }); });
      let sy = ly + 30 + lines.length * 30 + 6; rule(48, sy - 8, 564, sy - 8);
      const sums = [[style === 1 ? 'Nettobetrag' : 'Sub Total', net, 'netAmount', 'net'], [(style === 1 ? 'USt. ' : 'Tax ') + taxRate + '%', tax, 'taxAmount', 'tax'], ...(ship ? [[style === 1 ? 'Versand' : 'Shipping', ship, 'shippingAmount', 'ship']] : []), [style === 1 ? 'Gesamt' : 'Total', gross, 'grossAmount', 'gross']];
      sums.forEach(([l, v, f, k], i) => { add(455, sy + i * 15, l, { fs: 9, b: i === sums.length - 1, k: 'lab.s' + k, g: f === 'taxAmount' ? 'taxName' : '' }); add(564, sy + i * 15, money(v, sup), { fs: 9, b: i === sums.length - 1, al: 'r', f: [f], k: 'sum.' + k, lbl: l }); });
      sy += sums.length * 15 + 18;
      add(48, sy, style === 1 ? 'Zahlungsbedingungen:' : 'Payment Terms:', { fs: 9, b: true, k: 'lab.terms' }); add(48, sy + 13, terms, { fs: 9, f: ['paymentTerms'], k: 'terms', lbl: 'Payment Terms' });
      add(48, sy + 30, style === 1 ? `Bankverbindung: ${sup.bank}` : `Bank account: ${sup.bank}`, { fs: 8, k: 'bank', lbl: 'Bank Account' }); L.fmap.senderBankAccount = [L.blocks.length - 1];
      add(48, sy + 43, `All amounts in ${sup.cur}`, { fs: 8, f: ['currencyCode'], k: 'cur', lbl: 'Currency' });
      Object.assign(T.h, { documentNumber: no, purchaseOrderNumber: po, documentDate: iso(d), dueDate: iso(due), grossAmount: String(gross), netAmount: String(net), taxAmount: String(tax), taxRate: String(taxRate), shippingAmount: ship ? String(ship) : '', currencyCode: sup.cur,
        taxName: '', taxId: sup.tax, paymentTerms: terms, deliveryNoteNumber: dn, deliveryDate: dn ? iso(new Date(d.getTime() - 2 * 864e5)) : '', senderBankAccount: sup.bank, discount: '', barcode: '', invoiceReferenceNumber: '' });
      addrTruth(T.h, 'sender', sup); addrTruth(T.h, 'receiver', buy); T.h.receiverContact = buy.contact; T.h.receiverTaxId = '';
    } else if (type === 'purchaseOrder') {
      const no = '45000' + (10000 + Math.floor(r() * 89999)); const dd = new Date(base.getTime() + 21 * 864e5); const tax = Math.round(net * 8) / 100; const gross = Math.round((net + tax) * 100) / 100;
      const supId = 'V-' + (2000 + Math.floor(r() * 7999)); const terms = pick(r, ['Net 30', '30 DAYS', '2% 10, Net 45']); const ship = pick(r, ['FOB Destination', 'DAP', 'EXW']);
      add(48, 50, buy.name, { fs: 16, b: true, f: ['senderName'], k: 'logo', lbl: 'Buyer Name' }); add(564, 50, 'PURCHASE ORDER', { fs: 16, b: true, al: 'r', k: 'title' });
      let y = addrRows(row, 48, 70, buy, 'sender', { lbl: 'Buyer Address' }); add(48, y, 'Phone: +1 512 555 0' + (100 + Math.floor(r() * 899)), { fs: 8, f: ['senderPhone'], k: 'sender.phone', lbl: 'Phone' }); add(48, y + 12, buy.contact.includes('@') ? buy.contact : 'purchasing@' + slug(buy.name).split('-')[0] + '.example', { fs: 8, f: ['senderEmail'], k: 'sender.email', lbl: 'Email' });
      [['PO Number', no, 'documentNumber', 'no'], ['PO Date', iso(base), 'documentDate', 'date'], ['Delivery Date', iso(dd), 'deliveryDate', 'dd'], ['Supplier ID', supId, 'receiverId', 'supid'], ['Buyer ID', buy.id, 'senderId', 'buyid']].forEach(([l, v, f, k], i) => { add(380, 80 + i * 14, l + ':', { fs: 9, b: true, k: 'lab.' + k }); add(460, 80 + i * 14, v, { fs: 9, f: [f], k: 'po.' + k, lbl: l }); });
      add(48, 170, 'Vendor:', { fs: 10, b: true, k: 'lab.vendor' }); add(48, 184, sup.name, { fs: 9, k: 'vendor.name', lbl: 'Vendor' }); addrRows(row, 48, 197, sup, 'vendor', { lbl: 'Vendor Address' });
      add(330, 170, 'Ship To:', { fs: 10, b: true, k: 'lab.shipto' }); add(330, 184, buy.name + ' Warehouse', { fs: 9, f: ['shipToName', 'shipToAddress'], k: 'ship.name', lbl: 'Ship To' }); addrRows(row, 330, 197, buy, 'shipTo', { lbl: 'Ship To Address' });
      const ly = 270; const cols = [['Item', 48], ['Material', 80], ['Description', 160], ['Qty', 360], ['UoM', 395], ['Unit Price', 430], ['Amount', 564]];
      rule(48, ly - 6, 564, ly - 6); cols.forEach(([c, x], i) => add(x + (i === cols.length - 1 ? 0 : 2), ly + 8, c, { fs: 9, b: true, al: i === cols.length - 1 ? 'r' : '', k: 'th.' + i })); rule(48, ly + 16, 564, ly + 16);
      lines.forEach((l, i) => { const yy = ly + 30 + i * 18; const itn = String((i + 1) * 10).padStart(5, '0');
        add(50, yy, itn, { fs: 9, li: i, lf: ['itemNumber'], k: 'li.item' }); add(82, yy, l.it[2], { fs: 9, li: i, lf: ['materialNumber', 'supplierMaterialNumber'], k: 'li.mat', lbl: 'Material' });
        add(162, yy, l.it[0], { fs: 9, li: i, lf: ['description'], k: 'li.desc', lbl: 'Description' }); add(362, yy, String(l.q), { fs: 9, li: i, lf: ['quantity'], k: 'li.qty', lbl: 'Qty' });
        add(397, yy, l.it[3], { fs: 9, li: i, lf: ['unitOfMeasure'], k: 'li.uom', lbl: 'UoM' }); add(432, yy, l.up.toFixed(2), { fs: 9, li: i, lf: ['unitPrice'], k: 'li.up', lbl: 'Unit Price' }); add(564, yy, l.amt.toFixed(2), { fs: 9, al: 'r', li: i, lf: ['netAmount'], k: 'li.amt', lbl: 'Amount' });
        T.l.push({ itemNumber: itn, materialNumber: l.it[2], supplierMaterialNumber: l.it[2], description: l.it[0], quantity: String(l.q), unitOfMeasure: l.it[3], unitPrice: String(l.up), netAmount: String(l.amt), currencyCode: sup.cur, customerMaterialNumber: '', globalTradeItemNumber: '', senderMaterialNumber: '' }); });
      let sy = ly + 36 + lines.length * 18; rule(48, sy - 10, 564, sy - 10);
      [['Subtotal', net, 'netAmount'], ['Tax', tax, ''], ['Total (' + sup.cur + ')', gross, 'grossAmount']].forEach(([l, v, f], i) => { add(455, sy + i * 14, l, { fs: 9, b: i === 2, k: 'lab.sum' + i }); add(564, sy + i * 14, v.toFixed(2), { fs: 9, b: i === 2, al: 'r', f: f ? [f] : [], k: 'sum.' + i, lbl: l }); });
      add(48, sy, 'Payment Terms: ', { fs: 9, b: true, k: 'lab.terms' }); add(130, sy, terms, { fs: 9, f: ['paymentTerms'], k: 'terms', lbl: 'Payment Terms' });
      add(48, sy + 14, 'Shipping Terms: ', { fs: 9, b: true, k: 'lab.ship' }); add(130, sy + 14, ship, { fs: 9, f: ['shippingTerms'], k: 'shipterms', lbl: 'Shipping Terms' });
      add(48, sy + 28, 'Currency: ', { fs: 9, b: true, k: 'lab.cur' }); add(130, sy + 28, sup.cur, { fs: 9, f: ['currencyCode'], k: 'cur', lbl: 'Currency' });
      add(48, sy + 42, 'Tax ID: ', { fs: 9, b: true, k: 'lab.tax' }); add(130, sy + 42, buy.tax, { fs: 9, f: ['taxId'], k: 'tax', lbl: 'Tax ID' });
      Object.assign(T.h, { documentNumber: no, documentDate: iso(base), deliveryDate: iso(dd), receiverId: supId, senderId: buy.id, grossAmount: String(gross), netAmount: String(net), currencyCode: sup.cur, paymentTerms: terms, shippingTerms: ship, taxId: buy.tax, taxIdNumber: '', quantity: '',
        senderPhone: L.blocks[L.fmap.senderPhone[0]].t.replace('Phone: ', ''), senderEmail: L.blocks[L.fmap.senderEmail[0]].t, senderFax: '', senderBankAccount: '', shipToName: buy.name + ' Warehouse', shipToEmail: '', shipToFax: '', shipToPhone: '' });
      addrTruth(T.h, 'sender', buy); addrTruth(T.h, 'shipTo', buy); T.h.shipToAddress = buy.name + ' Warehouse ' + T.h.shipToAddress;
    } else if (type === 'paymentAdvice') {
      const ref = 'PAY-' + (300000 + Math.floor(r() * 99999)); const inv = lines.map((l, i) => ({ no: 'INV-' + (1000 + Math.floor(r() * 8999)), d: new Date(base.getTime() - (20 + i * 7) * 864e5), amt: l.amt, disc: Math.round(l.amt * (r() < 0.4 ? 2 : 0)) / 100, ded: 0 }));
      const total = Math.round(inv.reduce((a, x) => a + x.amt - x.disc - x.ded, 0) * 100) / 100;
      add(48, 50, buy.name, { fs: 16, b: true, k: 'logo' }); add(564, 50, 'Payment Advice', { fs: 16, b: true, al: 'r', k: 'title' });
      add(48, 70, buy.name, { fs: 9, f: ['senderName', 'senderAddress'], k: 'sender.name', lbl: 'Business Partner' }); addrRows(row, 48, 83, buy, 'sender', { lbl: 'Business Partner Address' });
      [['Payment Reference', ref, 'documentNumber', 'ref'], ['Payment Date', iso(base), 'documentDate', 'date'], ['Tax ID', buy.tax, 'taxId', 'tax'], ['Currency', sup.cur, 'currencyCode', 'cur']].forEach(([l, v, f, k], i) => { add(360, 80 + i * 14, l + ':', { fs: 9, b: true, k: 'lab.' + k }); add(460, 80 + i * 14, v, { fs: 9, f: [f], k: 'pa.' + k, lbl: l }); });
      add(48, 170, 'Payee:', { fs: 10, b: true, k: 'lab.payee' }); add(48, 184, sup.name, { fs: 9, k: 'payee', lbl: 'Payee' }); addrRows(row, 48, 197, sup, 'payee', {});
      add(48, 262, 'We have paid the following documents:', { fs: 9, k: 'intro' });
      const ly = 285; const cols = [['Document Number', 48], ['Document Date', 170], ['Amount', 330], ['Discount', 420], ['Deductions', 500]];
      rule(48, ly - 6, 564, ly - 6); cols.forEach(([c, x], i) => add(x + 2, ly + 8, c, { fs: 9, b: true, k: 'th.' + i })); rule(48, ly + 16, 564, ly + 16);
      inv.forEach((x, i) => { const yy = ly + 30 + i * 18;
        add(50, yy, x.no, { fs: 9, li: i, lf: ['documentNumber'], k: 'li.no', lbl: 'Document Number' }); add(172, yy, iso(x.d), { fs: 9, li: i, lf: ['documentDate'], k: 'li.date', lbl: 'Document Date' });
        add(332, yy, x.amt.toFixed(2), { fs: 9, li: i, lf: ['netAmount'], k: 'li.amt', lbl: 'Amount' }); add(422, yy, x.disc.toFixed(2), { fs: 9, li: i, lf: ['discountAmount'], k: 'li.disc', lbl: 'Discount' }); add(502, yy, x.ded.toFixed(2), { fs: 9, li: i, lf: ['deductionAmount'], k: 'li.ded', lbl: 'Deductions' });
        T.l.push({ documentNumber: x.no, documentDate: iso(x.d), netAmount: String(x.amt), discountAmount: String(x.disc), deductionAmount: String(x.ded) }); });
      const sy = ly + 40 + inv.length * 18; rule(48, sy - 12, 564, sy - 12); add(420, sy, 'Payment Amount:', { fs: 10, b: true, k: 'lab.total' }); add(564, sy, total.toFixed(2), { fs: 10, b: true, al: 'r', f: ['grossAmount'], k: 'total', lbl: 'Payment Amount' });
      Object.assign(T.h, { documentNumber: ref, documentDate: iso(base), taxId: buy.tax, currencyCode: sup.cur, grossAmount: String(total), senderName: buy.name }); addrTruth(T.h, 'sender', buy); T.h.senderAddress = buy.name + ' ' + T.h.senderAddress;
    } else {
      // custom documents, by the file name: the tutorials' power of attorney, delivery note, résumé, birth certificate (Chinese) and
      // work contract (German), or a service report; other names get a delivery note or a service report
      const kind = /attorney|\bpoa\b/i.test(name) ? 'poa' : /r[eé]sum[eé]|\bcv\b/i.test(name) ? 'resume' : /birth/i.test(name) ? 'birth' : /contract|vertrag/i.test(name) ? 'contract'
        : /delivery|lieferschein/i.test(name) ? 'delivery' : /report|service/i.test(name) ? 'report' : pick(r, ['delivery', 'delivery', 'report']);
      const person = pick(r, [['Maria', 'Gonzalez'], ['James', 'Whitfield'], ['Aiko', 'Tanaka'], ['Lukas', 'Becker'], ['Priya', 'Nair']]);
      const cn = pick(r, [['王小明', '李丽', '王建国'], ['陈静', '刘芳', '陈伟'], ['张伟', '赵敏', '张强']]);
      const TITLE = { delivery: 'DELIVERY NOTE', report: 'SERVICE REPORT', poa: 'POWER OF ATTORNEY', resume: 'RÉSUMÉ', birth: '出生医学证明 Birth Certificate', contract: 'ARBEITSVERTRAG' };
      const dmy = d => `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`;
      const kv = kind === 'delivery'
        ? [['Delivery Note No.', 'DN-' + (20000 + Math.floor(r() * 9999))], ['Delivery Date', longDate(base)], ['Purchase Order No.', '45' + (10000000 + Math.floor(r() * 8999999))], ['Customer', buy.name], ['Customer No.', buy.id], ['Carrier', pick(r, ['DHL Freight', 'UPS Ground', 'Local courier'])], ['Packages', String(1 + Math.floor(r() * 6))]]
        : kind === 'poa' ? [['Shipper Number', 'SHP-' + (100000 + Math.floor(r() * 899999))], ['Full Name', buy.name], ['EIN', `${10 + Math.floor(r() * 89)}-${1000000 + Math.floor(r() * 8999999)}`], ['State', pick(r, ['California', 'Texas', 'New York', 'Illinois'])],
          ['Full Address', `${buy.house} ${buy.street}, ${buy.city}${buy.state ? ', ' + buy.state : ''} ${buy.zip}`], ['Name of Signer', person.join(' ')], ['Capacity', pick(r, ['President', 'Secretary', 'Authorized Agent'])], ['Date', longDate(base)]]
        : kind === 'resume' ? [['First Name', person[0]], ['Last Name', person[1]], ['Highest Degree', pick(r, ['Master of Science in Computer Science', 'Bachelor of Business Administration', 'Bachelor of Engineering, Mechanical'])],
          ['Current Employer', pick(r, ['Northwind Traders', 'Contoso Logistics', 'Fabrikam Health'])], ['Job Title', pick(r, ['Senior Software Engineer', 'Procurement Specialist', 'Project Manager'])], ['Email', `${person[0].toLowerCase()}.${person[1].toLowerCase()}@example.com`], ['Languages', 'English, Spanish']]
        : kind === 'birth' ? [['姓名 Name', cn[0]], ['出生日期 Date of Birth', `${base.getUTCFullYear()}年${base.getUTCMonth() + 1}月${base.getUTCDate()}日`], ['出生地点 Place of Birth', pick(r, ['北京市', '上海市', '广州市'])], ['母亲姓名 Mother Name', cn[1]], ['父亲姓名 Father Name', cn[2]], ['出生证编号 Registration Number', 'O' + (310000000 + Math.floor(r() * 89999999))]]
        : kind === 'contract' ? [['Arbeitgeber (Company Name)', sup.name], ['Arbeitnehmer (Employee Name)', person.join(' ')], ['Befristung (Limited Contract)', pick(r, ['nein', 'ja, bis 31.12.2027'])],
          ['Monatsgehalt (Salary)', `${(3200 + Math.floor(r() * 30) * 100).toLocaleString('de-DE')},00 EUR`], ['Beginn (Start Date)', dmy(new Date(base.getTime() + 30 * 864e5))], ['Wochenarbeitszeit', '40 Stunden']]
        : [['Report Number', 'SR-' + (1000 + Math.floor(r() * 8999))], ['Service Date', longDate(base)], ['Customer', buy.name], ['Technician', pick(r, ['M. Okafor', 'J. Novak', 'R. Gupta'])], ['Machine Serial No.', 'SN' + Math.floor(1e6 + r() * 8e6)], ['Hours Worked', (1 + r() * 7).toFixed(1)], ['Result', pick(r, ['Repaired', 'Parts ordered', 'Inspection passed'])], ['Next Visit', longDate(new Date(base.getTime() + 90 * 864e5))]];
      add(48, 50, sup.name, { fs: 14, b: true, k: 'logo', lbl: 'Company' }); addrRows(row, 48, 68, sup, 'co', {});
      add(564, 50, TITLE[kind], { fs: 16, b: true, al: 'r', k: 'title' });
      kv.forEach(([l, v], i) => { add(48, 140 + i * 16, l + ':', { fs: 9, b: true, k: 'lab.kv' + i }); add(kind === 'contract' || kind === 'birth' ? 230 : 170, 140 + i * 16, v, { fs: 9, k: 'kv.' + slug(l), lbl: l }); });
      const ly = 160 + kv.length * 16;
      if (kind === 'delivery' || kind === 'report') {
        const cols = kind === 'delivery' ? [['Pos.', 48], ['Material No.', 80], ['Description', 170], ['Quantity', 430], ['Unit', 500]] : [['Pos.', 48], ['Description', 90], ['Quantity', 470]];
        rule(48, ly - 6, 564, ly - 6); cols.forEach(([c, x], i) => add(x + 2, ly + 8, c, { fs: 9, b: true, k: 'th.' + i })); rule(48, ly + 16, 564, ly + 16);
        lines.forEach((l, i) => { const yy = ly + 30 + i * 16; add(50, yy, String(i + 1), { fs: 9, li: i, k: 'li.pos', lbl: 'Position' });
          if (kind === 'delivery') { add(82, yy, l.it[2], { fs: 9, li: i, k: 'li.mat', lbl: 'Material Number' }); add(172, yy, l.it[0], { fs: 9, li: i, k: 'li.desc', lbl: 'Description' }); add(432, yy, String(l.q), { fs: 9, li: i, k: 'li.qty', lbl: 'Quantity' }); add(502, yy, l.it[3] === 'h' ? 'H' : l.it[3], { fs: 9, li: i, k: 'li.uom', lbl: 'Unit of Measure' }); }
          else { add(92, yy, l.it[0], { fs: 9, li: i, k: 'li.desc', lbl: 'Description' }); add(472, yy, String(l.q), { fs: 9, li: i, k: 'li.qty', lbl: 'Quantity' }); }
          T.l.push({}); });
        add(48, ly + 50 + lines.length * 16, 'Received in good condition: ____________________', { fs: 9, k: 'sign' });
      } else {
        const body = { poa: 'The undersigned hereby authorizes the named agent to act on its behalf in all customs and export matters, including signing shipper declarations.', resume: 'Professional summary: experienced professional with a record of delivering projects on time and on budget.',
          birth: '兹证明上述婴儿于上述日期出生。This certifies that the child named above was born on the date stated.', contract: 'Zwischen den Parteien wird folgender Arbeitsvertrag geschlossen. Es gelten die gesetzlichen Kündigungsfristen.' }[kind];
        add(48, ly + 10, body, { fs: 9, k: 'body' }); add(48, ly + 60, kind === 'contract' ? 'Unterschrift: ____________________' : 'Signature: ____________________', { fs: 9, k: 'sign' });
      }
    }
    return { style: type + '.' + style + (type === 'custom' ? '' : ''), sender: type === 'purchaseOrder' || type === 'paymentAdvice' ? buy.name : sup.name, blocks: L.blocks, rules: L.rules, fmap: L.fmap, lmap: L.lmap, truth: T };
  };
  function addrTruth(h, pre, p) {
    Object.assign(h, { [pre + 'Name']: p.name, [pre + 'HouseNumber']: p.house, [pre + 'Street']: p.street, [pre + 'City']: p.city, [pre + 'State']: p.state, [pre + 'PostalCode']: p.zip, [pre + 'CountryCode']: p.cc, [pre + 'District']: '', [pre + 'ExtraAddressPart']: p.extra,
      [pre + 'Address']: [p.extra, p.house + ' ' + p.street, p.city + (p.state || p.zip ? ',' : ''), p.state, p.zip].filter(Boolean).join(' ') });
  }
  DAI.bw = b => b.w || (b.w = W(b.t, b.fs, b.b));
  DAI.brect = b => [b.x, b.y - b.fs * 0.85, DAI.bw(b), b.fs * 1.15];
  const union = rs => { if (!rs.length) return null; const x1 = Math.min(...rs.map(r => r[0])), y1 = Math.min(...rs.map(r => r[1])), x2 = Math.max(...rs.map(r => r[0] + r[2])), y2 = Math.max(...rs.map(r => r[1] + r[3])); return [x1 - 1, y1 - 1, x2 - x1 + 2, y2 - y1 + 2]; };
  DAI.union = union;

  /* ---------- normalizing values to the schema data type ---------- */
  const CUR = { '$': 'USD', '€': 'EUR', 'CA$': 'CAD', '£': 'GBP', '¥': 'JPY' };
  const COUNTRY = { 'United States': 'US', Germany: 'DE', Canada: 'CA', Australia: 'AU', 'United Kingdom': 'GB', France: 'FR', India: 'IN', Japan: 'JP' };
  DAI.norm = (v, type) => {
    v = String(v ?? '').trim(); if (!v) return '';
    if (type === 'date') { const m = v.match(/^(\d{2})\.(\d{2})\.(\d{4})$/); if (m) return `${m[3]}-${m[2]}-${m[1]}`; const sl = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (sl && +sl[1] > 12 && +sl[1] < 32 && +sl[2] < 13) return `${sl[3]}-${sl[2].padStart(2, '0')}-${sl[1]}`; const zh = v.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/); if (zh) return `${zh[1]}-${zh[2].padStart(2, '0')}-${zh[3].padStart(2, '0')}`; const t = Date.parse(v + (/\d{4}-\d{2}-\d{2}/.test(v) ? '' : ' UTC')); return isNaN(t) ? v : new Date(t).toISOString().slice(0, 10); }
    if (type === 'number') { let s = v.replace(/[^\d,.\-]/g, ''); if (/,\d{1,2}$/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const n = parseFloat(s); return isNaN(n) ? '' : String(n); }
    if (type === 'currency') { const m = v.match(/\b[A-Z]{3}\b/); if (m) return m[0]; const k = Object.keys(CUR).sort((a, b) => b.length - a.length).find(s => v.includes(s)); return k ? CUR[k] : v.slice(0, 3).toUpperCase(); }
    if (type === 'country/region') return COUNTRY[v] || (/^[A-Z]{2}$/.test(v) ? v : v.slice(0, 2).toUpperCase());
    return v;
  };

  /* ---------- extraction ---------- */
  const bySlot = (doc, k, li) => doc.blocks.map((b, i) => i).filter(i => doc.blocks[i].k === k && (li != null ? doc.blocks[i].li === li : doc.blocks[i].li == null));
  DAI.blocksIn = (doc, rect) => doc.blocks.map((b, i) => i).filter(i => { const r = DAI.brect(doc.blocks[i]); return r[0] < rect[0] + rect[2] && r[0] + r[2] > rect[0] && r[1] < rect[1] + rect[3] && r[1] + r[3] > rect[1]; });
  const textAt = (doc, idx) => idx.map(i => doc.blocks[i].t).join(' ').replace(/,$/, ''); DAI.textAt = textAt;
  // a printed text as a value of its data type; order: day and month of 05/11/2026 as a template learned them, otherwise the month comes first. A text that is no date gives no value.
  const readAs = (text, type, order) => { if (type !== 'date') return DAI.norm(text, type); const r = DAI.gen.readings(text); const v = r ? (order === 'dmy' ? r.dmy || r.mdy : r.mdy || r.dmy) : DAI.norm(text, 'date'); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; };
  DAI.readAs = readAs;
  /* ---------- what a template learns from a sample document: the place of each value that has a box, and the order of day and
     month if a printed date shows it (one of its numbers is greater than 12). all: every text under the box, for an address ---------- */
  DAI.knows = d => {
    const k = { form: d.form || '', an: {}, all: {}, bx: {}, dm: '' };
    const take = (x, line) => { if (!x.box || x.value === '') return; const idx = DAI.blocksIn(d, x.box); const slot = idx.length && d.blocks[idx[0]].k; const key = x.name + (line ? '#l' : ''); if (!slot) return; k.an[key] = slot; const all = [...new Set(idx.map(i => d.blocks[i].k).filter(Boolean))]; if (all.length > 1) k.all[key] = all; if (!line) k.bx[key] = x.box;
      const m = x.type === 'date' && textAt(d, idx).match(/\b(\d{1,2})\/(\d{1,2})\/\d{2,4}\b/); if (m && +m[1] > 12) k.dm = 'dmy'; else if (m && +m[2] > 12) k.dm = 'mdy'; };
    (d.res ? d.res.header : []).forEach(x => take(x)); (d.res ? d.res.lines : []).forEach(l => l.forEach(x => take(x, true))); return k;
  };
  // the samples may have been corrected since they were added
  DAI.learnTemplate = tp => { const l = tp.docs || []; l.forEach(a => { const d = DAI.doc(a.id) || a.snap; if (d && d.res) a.k = DAI.knows(d); }); if (l.every(a => a.k)) tp.anchors = Object.assign({}, ...l.map(a => a.k.an)); };
  DAI.sampleChanged = d => DAI.store().templates.forEach(tp => { if ((tp.docs || []).some(a => a.id === d.id)) DAI.learnTemplate(tp); });
  const conf = (r, q) => { const x = r(); return q === 'low' ? 0.2 + x * 0.3 : x < 0.72 ? 0.8 + r() * 0.19 : x < 0.9 ? 0.52 + r() * 0.27 : 0.25 + r() * 0.25; };
  const KEYF = /^(?:documentNumber|documentDate|senderName|receiverName|grossAmount|netAmount|currencyCode|purchaseOrderNumber|description|quantity|unitPrice|materialNumber)$/;
  DAI.extract = (d) => {
    const sch = DAI.schema(d.schema); const ver = DAI.ver(sch, d.ver); const tpl = d.tpl ? DAI.template(d.tpl) : null;
    const prem = DAI.premium(); const il = DAI.learns(); const learn = (il && (DAI.store().learn || {})[d.schema]) || {}; const only = d.fields ? new Set(d.fields) : null;
    const boxOf = idx => idx.length ? union(idx.map(i => DAI.brect(d.blocks[i]))) : null; const textOf = idx => textAt(d, idx);
    const known = tpl ? (tpl.docs || []).map(a => a.k).filter(Boolean) : []; const dm = known.map(k => k.dm).filter(Boolean).pop() || '';
    // m: how the value was found (tpl template, fix fixed value, il instant learning, ml default extractor, ai generative AI); the same file always gives the same results
    const one = (f, li) => {
      const r = rng([d.name, f.name, li == null ? '' : li].join('|')); const t = tpl && tpl.fields[f.id] || {}; const method = t.method || 'Template with AI';
      if (t.fixed) return { value: t.fixed, conf: 1, box: null, m: 'fix' };
      const viaTpl = () => {
        const key = f.name + (li != null ? '#l' : ''); let idx = []; let sure = true; const slots = (k, n) => (k.all && k.all[n] ? k.all[n].flatMap(s => bySlot(d, s, li)) : bySlot(d, k.an[n], li));
        if (d.form && known.some(k => k.form)) {
          const same = known.filter(k => k.form === d.form && k.an[key]).pop(); const old = known.filter(k => k.bx[key]).pop();
          if (same) idx = slots(same, key);
          // a form that no sample shows: the template looks where the value used to be
          else if (old && li == null) { const [x, y, w, h] = old.bx[key]; idx = DAI.blocksIn(d, [x + 1, y + h * 0.3, Math.max(w - 2, 2), h * 0.4]).filter(i => d.blocks[i].li == null); sure = false; }
        } else { const k = known.filter(x => x.an[key]).pop(); if (k) idx = slots(k, key); else if (tpl && tpl.anchors && tpl.anchors[key]) idx = bySlot(d, tpl.anchors[key], li); }
        return idx.length ? { value: readAs(textOf(idx), f.type, dm), raw: textOf(idx), conf: sure ? 0.9 + r() * 0.09 : 0.54 + r() * 0.2, box: boxOf(idx), m: 'tpl' } : null;
      };
      const viaModel = () => {
        if (f.ext && d.type !== 'custom') {
          const tv = li != null ? (d.truth.l[li] || {})[f.ext] : d.truth.h[f.ext];
          // now and then a less important value is overlooked
          if (!tv || (!KEYF.test(f.ext) && !d.form && r() < 0.05)) return null;
          const idx = li != null ? ((d.lmap[li] || {})[f.ext] || []) : (d.fmap[f.ext] || []);
          const seen = idx.length === 1 && d.blocks[idx[0]].ocr;
          return { value: readAs(seen || tv, f.type, method === 'AI Only' ? '' : dm), raw: idx.length ? textOf(idx) : tv, conf: d.sure ? DAI.gen.sure(d, f, li, idx) : conf(r), box: boxOf(idx), m: 'ml' };
        }
        if (!prem) return null; // generative AI needs the premium or embedded edition
        const g = DAI.gen.field(d, f, li, DAI.descOf(sch, ver)); return g ? { value: g.value, raw: g.raw, conf: g.conf, box: boxOf(g.idx), m: 'ai' } : null;
      };
      // instant learning (js/dai-learn.js): the last confirmed document with the same layout is the example. The confidence of a
      // header field rises with every confirmation in this layout, the one of a line item does not
      const viaAI = () => {
        if (f.setup !== 'auto') return null; const a = viaModel(); const e = il ? DAI.learned(d, f, li) : null;
        // what earlier versions of this site remembered: only a place, for all layouts
        const lk = !e && learn[f.name + (li != null ? '#l' : '')]; if (typeof lk === 'string') { const idx = bySlot(d, lk, li); if (idx.length) return { value: readAs(textOf(idx), f.type), raw: textOf(idx), conf: 0.93 + r() * 0.06, box: boxOf(idx), m: 'il' }; }
        if (!e) return a; const sure = Math.min(0.99, 0.82 + 0.06 * e.n + r() * 0.03);
        if (a && a.value === e.value) return li == null && e.value !== '' ? Object.assign(a, { conf: Math.max(a.conf, sure) }) : a;
        return { value: e.value, raw: e.raw, conf: li == null ? sure : a ? a.conf : conf(r), box: boxOf(e.idx), m: 'il' };
      };
      if (method === 'AI Only') return viaAI();
      if (method === 'Template Only') return viaTpl();
      const a = viaTpl(); return a && a.value !== '' ? a : viaAI() || a;
    };
    const pack = (f, res) => Object.assign({ fid: f.id, name: f.name, label: f.label, type: f.type, value: res ? res.value : '', conf: res && res.value !== '' ? Math.round(res.conf * 100) / 100 : 0, box: res && res.value !== '' ? res.box : null, cat: f.cat || '' }, res && res.m ? { m: res.m } : {}, res && res.raw && String(res.raw) !== String(res.value) ? { raw: String(res.raw) } : {});
    // standard fields that the REST API can extract although the schema of the document type lacks them
    const more = (kind, line) => ((d.more || {})[kind] || []).map(x => fieldFromExt(EXT[d.type][kind].find(e => e[0] === x), line ? 'more-l-' : 'more-h-'));
    const header = (ver ? ver.header : []).filter(f => !only || only.has(f.id)).concat(more('h')).map(f => pack(f, one(f)));
    const n = d.type === 'custom' ? (ver && ver.line.length ? d.truth.l.length : 0) : d.truth.l.length;
    const lf = (ver ? ver.line : []).filter(f => !only || only.has(f.id)).concat(more('l', true)); const lines = []; for (let i = 0; i < n; i++) lines.push(lf.map(f => pack(f, one(f, i))));
    return { header, lines: lines.filter(l => l.some(x => x.value !== '')) };
  };

  /* ---------- documents ---------- */
  DAI.newDoc = (o) => {
    const st = DAI.store(); const g = DAI.genDoc(o.type, o.sample || o.name);
    const d = Object.assign({ id: guid(), name: o.name, ...(o.sample && o.sample !== o.name ? { file: o.sample } : {}), type: o.type, schema: o.schema, ver: o.ver || 1, tpl: o.tpl || '', fields: o.fields || null, size: o.size || 0, created: now(), status: 'PENDING', readyAt: Date.now() + 2500 + Math.random() * 2500, fail: !!o.fail, client: S.dai.client }, g);
    if (o.tpl === 'auto') { const t = st.templates.find(t => t.status === 'ACTIVE' && t.schema === o.schema && (!o.cands || o.cands.includes(t.id)) && (t.senders || []).includes(g.sender)); d.tpl = t ? t.id : ''; d.tplDetected = !!t; }
    st.docs.unshift(d); return d;
  };
  DAI.finish = d => { if (d.fail) d.status = 'FAILED'; else { d.res = DAI.extract(d); d.status = 'DONE'; } d.done = new Date(Math.max(d.readyAt, Date.parse(d.created) || 0)).toISOString(); };
  // every document is read with the schemas and the settings of its own instance and client
  DAI.tick = () => {
    if (!S.dai) return false; let changed = false;
    Object.entries(S.dai.data).forEach(([k, st]) => { const due = st.docs.filter(d => d.status === 'PENDING' && Date.now() >= d.readyAt); if (!due.length) return; changed = true; const at = k.indexOf('|'); DAI.at(k.slice(0, at), k.slice(at + 1), () => due.forEach(DAI.finish)); });
    return changed;
  };
  setInterval(() => { if (!S || !S.dai) return; if (DAI.tick()) { save(); if (CTX && CTX.product === 'document-ai' && !document.querySelector('.overlay') && !DAI.ui.editing) render(); } }, 1000);
  function seedDocs(st) {
    const mk = (name, type, schema, status, daysAgo) => { const g = DAI.genDoc(type, name); const d = Object.assign({ id: guid(), name, type, schema, ver: 1, tpl: '', size: 20000 + (hash(name) % 90000), created: new Date(Date.now() - daysAgo * 864e5).toISOString(), status: 'PENDING', readyAt: 0, client: 'default' }, g); st.docs.push(d); return d; };
    const S0 = S.dai; const saveC = S0.client; S0.client = 'default';
    const a = mk('sample-invoice-1.pdf', 'invoice', 'sap-inv', 'DONE', 3); const b = mk('sample-invoice-2.pdf', 'invoice', 'sap-inv', 'DONE', 3); const c = mk('sample-payment-advice-1.pdf', 'paymentAdvice', 'sap-pa', 'DONE', 2);
    [a, b, c].forEach(d => { d.res = extractWith(d); d.status = 'DONE'; });
    b.status = 'CONFIRMED'; b.res.header.forEach(x => { if (x.value) x.conf = 1; }); b.res.lines.forEach(l => l.forEach(x => { if (x.value) x.conf = 1; }));
    S0.client = saveC;
  }
  // seeding runs before the access check has set the plan, so use the generic engine directly
  function extractWith(d) { return DAI.extract(d); }

  /* ---------- downloads: CSV/JSON/TXT, a small PDF writer and a store-only ZIP writer and reader ---------- */
  DAI.download = (name, data, mime) => { const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  const MARK = 'mybtp-document:';
  // the PDF as text (it has only ASCII characters) and as a file
  DAI.pdf = d => new Blob([DAI.pdfText(d)], { type: 'application/pdf' });
  DAI.pdfText = d => {
    // the standard fonts know the characters of Windows code page 1252; they are written as octal codes, so the file stays ASCII
    const WIN = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151 };
    const pe = s => String(s).replace(/[\\()]/g, m => '\\' + m).replace(/[^\x20-\x7e]/g, c => { const n = WIN[c] || (c.charCodeAt(0) > 159 && c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 0); return n ? '\\' + n.toString(8) : '?'; });
    const rgb = c => { const h = String(c || '#000000').replace('#', ''); const x = h.length === 3 ? h.replace(/./g, z => z + z) : h; return [0, 2, 4].map(i => Math.round(parseInt(x.slice(i, i + 2), 16) / 2.55) / 100).join(' '); };
    const stampOp = s => { const a = -s.turn * Math.PI / 180; const [c, n] = [Math.cos(a), Math.sin(a)].map(z => Math.round(z * 1e4) / 1e4); const fs = Math.round(s.h * 0.34 * 10) / 10; return `q ${c} ${n} ${-n} ${c} ${s.x + s.w / 2} ${792 - s.y - s.h / 2} cm ${rgb(s.c)} RG ${rgb(s.c)} rg 2 w ${-s.w / 2} ${-s.h / 2} ${s.w} ${s.h} re S ${s.t.map((t, i) => { const z = i ? fs * 0.62 : fs; return `BT /F2 ${z} Tf ${Math.round(-W(t, z, true) / 2 * 10) / 10} ${Math.round((i ? -s.h * 0.3 : s.h * 0.02) * 10) / 10} Td (${pe(t)}) Tj ET`; }).join(' ')} Q`; };
    const ops = (d.fills || []).map(f => `${rgb(f[4])} rg ${f[0]} ${792 - f[1] - f[3]} ${f[2]} ${f[3]} re f`).concat(d.blocks.map(b => `${rgb(b.c)} rg BT /${b.b ? 'F2' : 'F1'} ${b.fs} Tf ${b.x} ${792 - b.y} Td (${pe(b.t)}) Tj ET`), '0.5 w 0.6 G', d.rules.map(r => `${r[0]} ${792 - r[1]} m ${r[2]} ${792 - r[3]} l S`), (d.stamps || []).map(stampOp)).join('\n');
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', `<< /Length ${ops.length} >>\nstream\n${ops}\nendstream`,
      `<< /Producer (MyBTP practice) /Subject (${MARK}${pe(d.file || d.name || '')}) >>`];
    let out = '%PDF-1.4\n'; const off = [];
    objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const x = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${objs.length} 0 R >>\nstartxref\n${x}\n%%EOF`;
    return out;
  };
  // the page as a picture (150 dpi): the bytes of a PNG file
  DAI.png = d => {
    const k = 150 / 72; const c = document.createElement('canvas'); c.width = 612 * k; c.height = 792 * k; const g = c.getContext('2d'); g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, 612, 792);
    (d.fills || []).forEach(f => { g.fillStyle = f[4]; g.fillRect(f[0], f[1], f[2], f[3]); }); g.strokeStyle = '#999'; g.lineWidth = 0.5; d.rules.forEach(r => { g.beginPath(); g.moveTo(r[0], r[1]); g.lineTo(r[2], r[3]); g.stroke(); });
    d.blocks.forEach(b => { g.fillStyle = b.c || '#000'; g.font = `${b.b ? 'bold ' : ''}${b.fs}px Helvetica, Arial, sans-serif`; g.fillText(b.t, b.x, b.y); });
    (d.stamps || []).forEach(s => { g.save(); g.translate(s.x + s.w / 2, s.y + s.h / 2); g.rotate(s.turn * Math.PI / 180); g.strokeStyle = g.fillStyle = s.c; g.globalAlpha = 0.8; g.lineWidth = 2; g.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h); g.textAlign = 'center'; const fs = s.h * 0.34; s.t.forEach((t, i) => { g.font = `bold ${i ? fs * 0.62 : fs}px Helvetica, Arial, sans-serif`; g.fillText(t, 0, i ? s.h * 0.3 : -s.h * 0.02); }); g.restore(); });
    return Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), z => z.charCodeAt(0));
  };
  // a practice document carries its first file name, so a renamed file still shows the right page: resolves to the name or ''
  DAI.markOf = t => { const at = t.lastIndexOf(MARK); return at < 0 ? '' : t.slice(at + MARK.length, t.indexOf(')', at)); };
  DAI.fileMark = async file => { if (!file || !file.slice || file.size > 300000) return ''; try { return DAI.markOf(await file.text()); } catch (e) { return ''; } };
  const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ c >>> 8; return (c ^ 0xFFFFFFFF) >>> 0; };
  DAI.zip = async files => new Blob([DAI.zipBytes(await Promise.all(files.map(async f => (f.data instanceof Blob ? { name: f.name, data: new Uint8Array(await f.data.arrayBuffer()) } : f))))], { type: 'application/zip' });
  DAI.zipBytes = files => {
    const enc = new TextEncoder(); const parts = []; const cen = []; let off = 0;
    for (const f of files) {
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data; const nm = enc.encode(f.name); const c = crc32(data);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
      parts.push(h.buffer, nm, data);
      const ce = new DataView(new ArrayBuffer(46)); ce.setUint32(0, 0x02014b50, true); ce.setUint16(4, 20, true); ce.setUint16(6, 20, true); ce.setUint32(16, c, true); ce.setUint32(20, data.length, true); ce.setUint32(24, data.length, true); ce.setUint16(28, nm.length, true); ce.setUint32(42, off, true);
      cen.push(ce.buffer, nm); off += 30 + nm.length + data.length;
    }
    const size = cen.reduce((a, b) => a + b.byteLength, 0); const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
    const all = [...parts, ...cen, e.buffer].map(x => (x instanceof Uint8Array ? x : new Uint8Array(x))); const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let to = 0; all.forEach(x => { out.set(x, to); to += x.length; }); return out;
  };
  // reads the list at the end of the archive, so files of other tools (compressed, sizes written later) open too; returns { name: Uint8Array }
  DAI.unzip = async blob => {
    const u = new Uint8Array(await blob.arrayBuffer()); const dv = new DataView(u.buffer); const dec = new TextDecoder(); const out = {}; let e = u.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('not a zip archive');
    let p = dv.getUint32(e + 16, true);
    for (let n = dv.getUint16(e + 10, true); n > 0 && dv.getUint32(p, true) === 0x02014b50; n--) {
      const method = dv.getUint16(p + 10, true); const sz = dv.getUint32(p + 20, true); const nl = dv.getUint16(p + 28, true); const at = dv.getUint32(p + 42, true); const name = dec.decode(u.subarray(p + 46, p + 46 + nl));
      const start = at + 30 + dv.getUint16(at + 26, true) + dv.getUint16(at + 28, true); const data = u.slice(start, start + sz); p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
      if (method === 0) out[name] = data; else if (method === 8) out[name] = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); else throw new Error('compressed');
    }
    return out;
  };
  DAI.pickFile = (accept, fn, multiple) => { const inp = document.createElement('input'); inp.type = 'file'; if (accept) inp.accept = accept; if (multiple) inp.multiple = true; inp.onchange = () => fn(multiple ? [...inp.files] : inp.files[0]); inp.click(); };

  /* ---------- screen language (Set Screen Language) ---------- */
  const LANGS = [['de', 'German', 'Deutsch'], ['en', 'English', 'English'], ['es', 'Spanish', 'Español'], ['fr', 'French', 'Français'], ['it', 'Italian', 'Italiano'], ['ja', 'Japanese', '日本語'], ['ko', 'Korean', '한국어'], ['pt', 'Portuguese', 'Português'], ['ru', 'Russian', 'Русский'], ['zh_CN', 'Chinese Simplified', '简体中文'], ['zh_TW', 'Chinese Traditional', '繁體中文']];
  const TR = {
    de: { Documents: 'Dokumente', Schemas: 'Schemas', Templates: 'Vorlagen', 'Search Documents by Name': 'Dokumente nach Name suchen', Search: 'Suchen', Delete: 'Löschen', Create: 'Anlegen', 'Change Client': 'Mandant wechseln', 'Document Name': 'Dokumentname', 'Upload Date': 'Hochladedatum', Status: 'Status', 'Select Document': 'Dokument auswählen', Confirm: 'Bestätigen', Cancel: 'Abbrechen', Edit: 'Bearbeiten', Save: 'Sichern', 'Header Fields': 'Kopffelder', 'Line Items': 'Positionen', 'Document Type': 'Dokumentart', 'Schema Name': 'Schemaname', 'Template Name': 'Vorlagenname', 'Creation Date': 'Anlagedatum', Description: 'Beschreibung', Schema: 'Schema', Document: 'Dokument', Template: 'Vorlage', 'Schema Configuration': 'Schemakonfiguration' },
    es: { Documents: 'Documentos', Schemas: 'Esquemas', Templates: 'Plantillas', 'Search Documents by Name': 'Buscar documentos por nombre', Search: 'Buscar', Delete: 'Eliminar', Create: 'Crear', 'Change Client': 'Cambiar cliente', 'Document Name': 'Nombre del documento', 'Upload Date': 'Fecha de carga', Status: 'Estado', 'Select Document': 'Seleccionar documento', Confirm: 'Confirmar', Cancel: 'Cancelar', Edit: 'Editar', Save: 'Guardar', 'Header Fields': 'Campos de cabecera', 'Line Items': 'Posiciones', 'Document Type': 'Tipo de documento', 'Schema Name': 'Nombre del esquema', 'Template Name': 'Nombre de plantilla', 'Creation Date': 'Fecha de creación', Description: 'Descripción', Schema: 'Esquema', Document: 'Documento', Template: 'Plantilla', 'Schema Configuration': 'Configuración de esquema' },
    fr: { Documents: 'Documents', Schemas: 'Schémas', Templates: 'Modèles', 'Search Documents by Name': 'Rechercher des documents par nom', Search: 'Rechercher', Delete: 'Supprimer', Create: 'Créer', 'Change Client': 'Changer de client', 'Document Name': 'Nom du document', 'Upload Date': 'Date de chargement', Status: 'Statut', 'Select Document': 'Sélectionner un document', Confirm: 'Confirmer', Cancel: 'Annuler', Edit: 'Modifier', Save: 'Sauvegarder', 'Header Fields': "Zones d'en-tête", 'Line Items': 'Postes', 'Document Type': 'Type de document', 'Schema Name': 'Nom du schéma', 'Template Name': 'Nom du modèle', 'Creation Date': 'Date de création', Description: 'Description', Schema: 'Schéma', Document: 'Document', Template: 'Modèle', 'Schema Configuration': 'Configuration du schéma' },
    it: { Documents: 'Documenti', Schemas: 'Schemi', Templates: 'Modelli', 'Search Documents by Name': 'Cerca documenti per nome', Search: 'Cerca', Delete: 'Elimina', Create: 'Crea', 'Change Client': 'Cambia client', 'Document Name': 'Nome documento', 'Upload Date': 'Data di caricamento', Status: 'Stato', 'Select Document': 'Seleziona documento', Confirm: 'Conferma', Cancel: 'Annulla', Edit: 'Modifica', Save: 'Salva', 'Header Fields': 'Campi di testata', 'Line Items': 'Posizioni', 'Document Type': 'Tipo di documento', 'Schema Name': 'Nome schema', 'Template Name': 'Nome modello', 'Creation Date': 'Data di creazione', Description: 'Descrizione', Schema: 'Schema', Document: 'Documento', Template: 'Modello', 'Schema Configuration': 'Configurazione schema' },
    pt: { Documents: 'Documentos', Schemas: 'Esquemas', Templates: 'Modelos', 'Search Documents by Name': 'Procurar documentos por nome', Search: 'Procurar', Delete: 'Eliminar', Create: 'Criar', 'Change Client': 'Mudar cliente', 'Document Name': 'Nome do documento', 'Upload Date': 'Data de upload', Status: 'Status', 'Select Document': 'Selecionar documento', Confirm: 'Confirmar', Cancel: 'Cancelar', Edit: 'Editar', Save: 'Gravar', 'Header Fields': 'Campos de cabeçalho', 'Line Items': 'Itens', 'Document Type': 'Tipo de documento', 'Schema Name': 'Nome do esquema', 'Template Name': 'Nome do modelo', 'Creation Date': 'Data de criação', Description: 'Descrição', Schema: 'Esquema', Document: 'Documento', Template: 'Modelo', 'Schema Configuration': 'Configuração do esquema' },
    ja: { Documents: 'ドキュメント', Schemas: 'スキーマ', Templates: 'テンプレート', 'Search Documents by Name': '名前でドキュメントを検索', Search: '検索', Delete: '削除', Create: '作成', 'Change Client': 'クライアントの変更', 'Document Name': 'ドキュメント名', 'Upload Date': 'アップロード日', Status: 'ステータス', 'Select Document': 'ドキュメントの選択', Confirm: '確認', Cancel: 'キャンセル', Edit: '編集', Save: '保存', 'Header Fields': 'ヘッダー項目', 'Line Items': '明細', 'Document Type': 'ドキュメントタイプ', 'Schema Name': 'スキーマ名', 'Template Name': 'テンプレート名', 'Creation Date': '作成日', Description: '説明', Schema: 'スキーマ', Document: 'ドキュメント', Template: 'テンプレート', 'Schema Configuration': 'スキーマ設定' },
    ko: { Documents: '문서', Schemas: '스키마', Templates: '템플릿', 'Search Documents by Name': '이름으로 문서 검색', Search: '검색', Delete: '삭제', Create: '생성', 'Change Client': '클라이언트 변경', 'Document Name': '문서 이름', 'Upload Date': '업로드 날짜', Status: '상태', 'Select Document': '문서 선택', Confirm: '확인', Cancel: '취소', Edit: '편집', Save: '저장', 'Header Fields': '헤더 필드', 'Line Items': '라인 항목', 'Document Type': '문서 유형', 'Schema Name': '스키마 이름', 'Template Name': '템플릿 이름', 'Creation Date': '생성일', Description: '설명', Schema: '스키마', Document: '문서', Template: '템플릿', 'Schema Configuration': '스키마 구성' },
    ru: { Documents: 'Документы', Schemas: 'Схемы', Templates: 'Шаблоны', 'Search Documents by Name': 'Поиск документов по имени', Search: 'Поиск', Delete: 'Удалить', Create: 'Создать', 'Change Client': 'Сменить клиента', 'Document Name': 'Имя документа', 'Upload Date': 'Дата выгрузки', Status: 'Статус', 'Select Document': 'Выбрать документ', Confirm: 'Подтвердить', Cancel: 'Отменить', Edit: 'Редактировать', Save: 'Сохранить', 'Header Fields': 'Поля заголовка', 'Line Items': 'Позиции', 'Document Type': 'Тип документа', 'Schema Name': 'Имя схемы', 'Template Name': 'Имя шаблона', 'Creation Date': 'Дата создания', Description: 'Описание', Schema: 'Схема', Document: 'Документ', Template: 'Шаблон', 'Schema Configuration': 'Конфигурация схемы' },
    zh_CN: { Documents: '文档', Schemas: '模式', Templates: '模板', 'Search Documents by Name': '按名称搜索文档', Search: '搜索', Delete: '删除', Create: '创建', 'Change Client': '更改客户端', 'Document Name': '文档名称', 'Upload Date': '上传日期', Status: '状态', 'Select Document': '选择文档', Confirm: '确认', Cancel: '取消', Edit: '编辑', Save: '保存', 'Header Fields': '抬头字段', 'Line Items': '行项目', 'Document Type': '文档类型', 'Schema Name': '模式名称', 'Template Name': '模板名称', 'Creation Date': '创建日期', Description: '描述', Schema: '模式', Document: '文档', Template: '模板', 'Schema Configuration': '模式配置' },
    zh_TW: { Documents: '文件', Schemas: '綱要', Templates: '範本', 'Search Documents by Name': '依名稱搜尋文件', Search: '搜尋', Delete: '刪除', Create: '建立', 'Change Client': '變更用戶端', 'Document Name': '文件名稱', 'Upload Date': '上傳日期', Status: '狀態', 'Select Document': '選擇文件', Confirm: '確認', Cancel: '取消', Edit: '編輯', Save: '儲存', 'Header Fields': '表頭欄位', 'Line Items': '明細項目', 'Document Type': '文件類型', 'Schema Name': '綱要名稱', 'Template Name': '範本名稱', 'Creation Date': '建立日期', Description: '說明', Schema: '綱要', Document: '文件', Template: '範本', 'Schema Configuration': '綱要組態' },
  };
  DAI.t = k => { const l = S.dai && S.dai.ui.lang; return (TR[l] && TR[l][k]) || k; };
  DAI.LANGS = LANGS;

  /* ---------- confidence ranges (UI Settings > Confidence Level) ---------- */
  DAI.band = c => { const u = S.dai.ui.conf; const p = c * 100; return p >= u.high ? 'high' : p >= u.med ? 'med' : 'low'; };
  DAI.bandColor = b => ({ high: S.dai.ui.conf.cHigh, med: S.dai.ui.conf.cMed, low: S.dai.ui.conf.cLow }[b]);

  /* ---------- shell: top bar and the icon rail ---------- */
  const I = (n, cls = '') => `<ui5-icon name="${n}" class="${cls}"></ui5-icon>`;
  DAI.I = I;
  DAI.ib = (icon, tip, fn, extra = '') => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(tip)}" ${extra} data-cb="${cb(fn)}"></ui5-button>`;
  function topbar(c) {
    const D = S.dai; const cl = DAI.clients().find(x => x.id === D.client) || { id: 'default', name: 'Default' };
    return `<header class="dai-top"><ui5-button design="Transparent" icon="menu2" tooltip="${DAI.ui.railOpen ? 'Collapse' : 'Expand'} navigation" id="daiMenu" data-cb="${cb(() => { DAI.ui.railOpen = !DAI.ui.railOpen; render(); })}"></ui5-button>
      <img src="img/logo.svg" alt="" class="dai-logo"><span class="dai-title">SAP Document AI</span>
      <ui5-tag design="Critical" hide-state-icon class="dai-dummy" title="Nothing here is real. Data lives only in this browser.">DUMMY · for learning</ui5-tag><span class="grow"></span>
      ${['premium_edition', 'embedded_edition'].includes(DAI.plan()) ? `<span class="dai-ws"><ui5-label>Workspace</ui5-label><ui5-switch id="daiWsSwitch" text-on="ON" text-off="OFF" data-cb="${cb(() => go(H('workspace', 'home')))}"></ui5-switch></span>` : ''}
      <span class="dai-client" id="daiClientLbl" title="clientId of the documents, schemas and templates you see">${esc(cl.name)} (${esc(cl.id)})</span>
      <a class="dai-chcl" id="daiChangeClient" data-cb="${cb(changeClient)}">${DAI.t('Change Client')}</a>
      <a class="dai-user" id="daiUser" data-cb="${cb(el => userMenu(el))}"><span>${esc(S.me.email)}</span>${I('slim-arrow-down')}</a>
      ${DAI.ib('sys-help', 'Help', el => DAI.help(el), 'id="daiHelp"')}${DAI.ib('headset', 'Built-In Support', () => DAI.support(), 'id="daiSupport"')}
      ${DAI.ib('lightbulb', 'Show or hide the blue learning notes', () => { document.body.classList.toggle('nolearn'); localStorage.setItem('btp-dummy-nolearn', document.body.classList.contains('nolearn') ? '1' : ''); })}
      ${DAI.ib('grid', 'Products', el => openSwitcher(el))}</header>`;
  }
  function rail(view) {
    const it = (k, icon, label, href, dis) => `<a class="dai-ri ${view === k ? 'on' : ''} ${dis ? 'dis' : ''}" id="daiNav-${k}" ${dis ? `title="${esc(label)}: needs the role collection Document_Information_Extraction_UI_Templates_Admin"` : `href="${href}" title="${esc(label)}"`}>${I(icon)}${DAI.ui.railOpen ? `<span>${esc(label)}</span>` : ''}</a>`;
    const admin = DAI.isAdmin();
    return `<nav class="dai-rail ${DAI.ui.railOpen ? 'open' : ''}">${it('documents', 'documents', DAI.t('Document'), H('documents'))}${it('schemas', 'product', DAI.t('Schema Configuration'), H('schemas'), !admin)}${it('templates', 'dimension', DAI.t('Template'), H('templates'), !admin)}
      <span class="grow"></span><hr><a class="dai-ri" id="daiSettings" title="Settings" data-cb="${cb(el => settingsMenu(el))}">${I('action-settings')}${DAI.ui.railOpen ? '<span>Settings</span>' : ''}</a></nav>`;
  }
  function changeClient() {
    const list = DAI.clients(); const D = S.dai;
    const { d, close } = dialogShell('Change Client', 'sm');
    let q = '';
    const draw = () => { d.innerHTML = `<div class="dlg-content dai-cl"><ui5-input id="daiClQ" placeholder="Search" value="${esc(q)}" show-clear-icon style="width:100%"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
      <ui5-list id="daiClList" selection-mode="Single">${list.filter(c => (c.id + ' ' + c.name).toLowerCase().includes(q.toLowerCase())).map(c => `<ui5-li data-id="${esc(c.id)}" description="${esc(c.id)}" ${c.id === D.client ? 'selected' : ''}>${esc(c.name)}</ui5-li>`).join('')}</ui5-list>
      <p class="small muted">You can't create clients here. Create them with the REST API endpoint <span class="mono">POST /clients</span>, using a service key of this instance.</p></div>
      <div slot="footer" class="dlg-foot">${btn('Cancel', close, 'ghost')}</div>`;
      $('#daiClQ', d).addEventListener('input', e => { q = e.target.value; draw(); setTimeout(() => { const i = $('#daiClQ', d); if (i) { i.focus(); } }, 0); });
      $('#daiClList', d).addEventListener('item-click', e => { D.client = e.detail.item.dataset.id; DAI.ui.sel = {}; close(); save(); const v = (CTX.parts[0] || 'documents'); go(H(['documents', 'schemas', 'templates'].includes(v) ? v : 'documents')); toast(`Client ${D.client} selected`); });
    };
    draw();
  }
  DAI.changeClient = changeClient;
  function userMenu(el) {
    showMenu(el, [{ label: 'User Settings', icon: 'action-settings', fn: () => uiSettings() }, { label: 'Languages', icon: 'translate', fn: languages }, null, { label: 'About', icon: 'hint', fn: about }, { label: 'Sign Out', icon: 'log', fn: () => { go('#/cockpit/sa/' + S.dai.sa + '/instances'); toast('Signed out of SAP Document AI'); } }]);
  }
  function settingsMenu(el) {
    const c = DAI.access();
    showMenu(el, [{ label: 'Change Instance', icon: 'switch-views', fn: () => changeInstance(c) }, { label: 'UI Settings', icon: 'customize', fn: () => uiSettings() }]);
  }
  function changeInstance(c) {
    const list = DAI.insts(c.sa);
    form({ title: 'Change Instance', size: 'sm', cls: 'dai-frm', fields: [{ name: 'inst', label: 'Instance Name or ID', req: true, value: (list.find(i => i.id === S.dai.inst) || {}).name, hint: `Instances of SAP Document AI in ${esc(c.sa.name)}: ${list.map(i => `<b>${esc(i.name)}</b> (${esc(i.plan)})`).join(', ')}` }], submit: 'Change',
      onSubmit: v => { const i = list.find(x => x.name === v.inst.trim() || x.id === v.inst.trim()); if (!i) return `No SAP Document AI instance named or with ID "${v.inst}" exists in this subaccount.`; S.dai.inst = i.id; S.dai.client = 'default'; DAI.ui.sel = {}; save(); go(H('documents')); toast(`Instance ${i.name} selected`); } });
  }
  function uiSettings(tab = 'conf') {
    const u = S.dai.ui; const w = Object.assign({}, u.conf); let cats = u.cats;
    const { d, close } = dialogShell('UI Settings', 'wide');
    const draw = () => {
      const body = tab === 'conf' ? `<p class="small">Set the lower threshold of each extraction confidence range and its color.</p>
        <table class="dai-conft"><tr><th>Range</th><th>Lower Threshold (%)</th><th>Color</th></tr>${[['high', 'High', 'cHigh'], ['med', 'Medium', 'cMed'], ['low', 'Low', 'cLow']].map(([k, l, ck]) => `<tr><td>${l}</td><td><ui5-step-input id="daiTh-${k}" min="0" max="100" value="${w[k]}" ${k === 'low' ? 'disabled' : ''}></ui5-step-input></td><td><input type="color" id="daiCol-${k}" value="${w[ck]}"></td></tr>`).join('')}</table>
        <div id="daiConfErr"></div>`
        : `<p class="small">Activate features that aren't available by default. This setting is specific to this browser.</p><div class="dai-feat"><span>Schema Field Categories</span><ui5-switch id="daiCats" ${cats ? 'checked' : ''} text-on="On" text-off="Off"></ui5-switch></div>`;
      d.innerHTML = `<div class="dai-us"><ui5-list class="dai-usl" selection-mode="Single">${[['conf', 'Confidence Level', 'measure'], ['feat', 'Feature Activation', 'activate']].map(([k, l, ic]) => `<ui5-li icon="${ic}" data-k="${k}" ${tab === k ? 'selected' : ''}>${l}</ui5-li>`).join('')}</ui5-list><div class="dai-usb"><h3>${tab === 'conf' ? 'Confidence Level' : 'Feature Activation'}</h3>${body}</div></div>
        <div slot="footer" class="dlg-foot">${tab === 'conf' ? btn('Reset', () => { Object.assign(w, { high: 80, med: 51, low: 0, cHigh: '#2b7c2b', cMed: '#e76500', cLow: '#e90b0b' }); draw(); }, 'ghost') : ''}${btn('Apply', apply, 'primary')}${btn('Cancel', close, 'ghost')}</div>`;
      $('.dai-usl', d).addEventListener('item-click', e => { readW(); tab = e.detail.item.dataset.k; draw(); });
      const cs = $('#daiCats', d); if (cs) cs.addEventListener('change', () => { cats = cs.checked; });
    };
    const readW = () => { ['high', 'med'].forEach(k => { const el = $('#daiTh-' + k, d); if (el) w[k] = +el.value; }); [['high', 'cHigh'], ['med', 'cMed'], ['low', 'cLow']].forEach(([k, ck]) => { const el = $('#daiCol-' + k, d); if (el) w[ck] = el.value; }); };
    const apply = () => { readW(); if (!(w.high > w.med && w.med > w.low)) { $('#daiConfErr', d) && ($('#daiConfErr', d).innerHTML = '<ui5-message-strip design="Negative" hide-close-button>The thresholds must be in order: High above Medium above Low.</ui5-message-strip>'); if (!$('#daiConfErr', d)) { tab = 'conf'; draw(); } return; } u.conf = w; u.cats = cats; close(); commit('UI settings applied'); };
    draw();
  }
  DAI.uiSettings = uiSettings;
  DAI.languages = () => languages();
  function languages() {
    let cur = S.dai.ui.lang;
    const { d, close } = dialogShell('Languages', 'sm');
    d.innerHTML = `<div class="dlg-content"><ui5-list id="daiLang" selection-mode="SingleStart">${LANGS.map(([c, n, nat]) => `<ui5-li data-c="${c}" description="${esc(nat)} (${c})" ${c === cur ? 'selected' : ''}>${n}</ui5-li>`).join('')}</ui5-list></div><div slot="footer" class="dlg-foot">${btn('Apply', () => { S.dai.ui.lang = cur; close(); commit('Language changed'); }, 'primary')}${btn('Cancel', close, 'ghost')}</div>`;
    $('#daiLang', d).addEventListener('selection-change', e => { cur = e.detail.selectedItems[0].dataset.c; });
  }
  function about() {
    const c = DAI.access();
    infoDlg('About', `<div class="kvgrid" style="grid-template-columns:1fr">${[['Application', 'SAP Document AI basic UI'], ['Subaccount', c.sa ? c.sa.name : '-'], ['Service instance', c.inst ? `${c.inst.name} (${c.inst.plan})` : '-'], ['Client', S.dai.client], ['User', S.me.email], ['Roles', RCS.filter(r => Cockpit.hasRc(c.sa, [r])).join(', ')]].map(([k, v]) => `<div><span>${k}:</span> <b>${esc(v)}</b></div>`).join('')}</div>`, 'sm');
  }
  // the question mark: SAP Companion style in-app help for the current screen
  const HELP = {
    documents: [['Add Document', 'Choose + (Upload Document), pick the document type and a schema, add files and choose Confirm. Up to 50 files, each up to 50 MB and 100 pages.'], ['View and Edit Extraction Results', 'Choose a document in status DONE. Choose Edit, change values on the right or draw a box on the page preview, then Save or Confirm.'], ['Delete Documents', 'Select documents with the checkboxes and choose Delete.']],
    schemas: [['Create Schema', 'Choose Create, enter a name, the document type and, for Custom, the OCR engine type.'], ['Add Data Fields', 'Open the schema, deactivate it if active, choose Add under Header Fields or Line Item Fields.'], ['Schema Versions', 'Create Version on the latest active version. Go to Version shows the others.']],
    templates: [['Add Template', 'Choose +, enter name, document type and schema.'], ['Add Documents', 'In Document, open a document with the same schema and choose Add to Template. Up to 5 documents.'], ['Activate', 'Activate a DRAFT template to use it when adding documents.']],
  };
  DAI.help = el => {
    const v = (CTX.parts[0] || 'documents'); const list = HELP[v] || HELP.documents;
    const p = document.createElement('ui5-popover'); p.className = 'dai-pop'; p.setAttribute('header-text', 'Help'); p.setAttribute('placement', 'Bottom');
    p.innerHTML = `<div class="dai-help">${list.map(([t, x]) => `<details><summary>${esc(t)}</summary><p>${esc(x)}</p></details>`).join('')}<p class="small"><a href="https://help.sap.com/docs/document-ai/sap-document-ai/using-key-features-of-sap-document-ai-basic-ui" target="_blank" rel="noopener">Open the documentation on SAP Help Portal</a></p></div>`;
    document.body.appendChild(p); p.opener = el; p.open = true; p.addEventListener('close', () => p.remove());
  };
  // the headset: Built-In Support with intelligent search, recommended links and contextual help
  const DOCS = [['Add Document', 'add-document'], ['View and Edit Extraction Results', 'view-and-edit-extraction-results'], ['Confirm Documents', 'confirm-documents'], ['Create Schema', 'create-schema'], ['Add Data Fields', 'add-data-fields'], ['Setup Types', 'setup-types'], ['Use Schema Versions', 'use-schema-versions'], ['Add Template', 'add-template'], ['Export/Import Template', 'export-import-template'], ['UI Settings', 'ui-settings'], ['Set Screen Language', 'set-screen-language'], ['Instant Learning', 'instant-learning-embedded-edition-and-premium-edition'], ['Supported File Types', 'supported-file-types'], ['Technical Constraints', 'technical-constraints'], ['Optical Character Recognition (OCR): Best Practices', 'optical-character-recognition-ocr-best-practices']];
  DAI.support = (view = 'home', q = '') => {
    $$('.dai-bis').forEach(x => x.remove());
    const pane = document.createElement('div'); pane.className = 'dai-bis';
    const draw = () => {
      const hits = q ? DOCS.filter(([t]) => t.toLowerCase().includes(q.toLowerCase()) || q.toLowerCase().split(/\s+/).some(w => w.length > 2 && t.toLowerCase().includes(w))) : [];
      pane.innerHTML = `<div class="dai-bish"><b>Built-In Support</b><span class="grow"></span>${DAI.ib('hint', 'Help Information', () => { view = 'ctx'; draw(); })}${DAI.ib('person-placeholder', 'System context', () => { view = 'sys'; draw(); })}${DAI.ib('decline', 'Close', () => pane.remove())}</div>
        <div class="dai-bisb">${view === 'home' ? `<ui5-input id="daiBisQ" placeholder="Search for keywords" value="${esc(q)}" style="width:100%"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
          ${q ? `<h4>Results (${hits.length})</h4>${hits.map(([t, s]) => `<a class="dai-bisl" target="_blank" rel="noopener" href="https://help.sap.com/docs/document-ai/sap-document-ai/${s}">${I('document-text')}${esc(t)}</a>`).join('') || '<p class="small muted">No matching documentation. Try other keywords.</p>'}` : ''}
          <h4>Recommended</h4>${DOCS.slice(0, 5).map(([t, s]) => `<a class="dai-bisl" target="_blank" rel="noopener" href="https://help.sap.com/docs/document-ai/sap-document-ai/${s}">${I('document-text')}${esc(t)}</a>`).join('')}
          <h4>Get Support</h4><p class="small">Sign in with an S-user ID to report an issue, review your cases or chat with an expert.</p><ui5-button id="daiBisSign" data-cb="${cb(() => { view = 'sign'; draw(); })}">Sign In</ui5-button>`
        : view === 'ctx' ? `<h4>Contextual Help</h4><a class="dai-bisl" target="_blank" rel="noopener" href="https://developers.sap.com/group.cp-aibus-dox-ui.html">${I('video')}Tutorial videos and missions</a><a class="dai-bisl" target="_blank" rel="noopener" href="https://help.sap.com/docs/document-ai/sap-document-ai/built-in-support">${I('document-text')}Built-In Support documentation</a><a class="dai-bisl" target="_blank" rel="noopener" href="https://www.sap.com/about/legal/privacy.html">${I('shield')}Privacy statement</a><a class="dai-bisl" target="_blank" rel="noopener" href="https://www.sap.com/about/legal/terms-of-use.html">${I('message-information')}Terms of use</a>${btn('Back', () => { view = 'home'; draw(); }, 'ghost')}`
        : view === 'sys' ? `<h4>System Context</h4><div class="kvgrid" style="grid-template-columns:1fr">${[['Product', 'SAP Document AI'], ['Component', 'CA-ML-BDP'], ['UI', 'basic UI'], ['Screen', CTX.hash], ['Client', S.dai.client], ['Language', S.dai.ui.lang]].map(([k, v]) => `<div><span>${k}:</span> <b>${esc(v)}</b></div>`).join('')}</div>${btn('Back', () => { view = 'home'; draw(); }, 'ghost')}`
        : `<h4>Sign In</h4><p class="small">Built-In Support uses your SAP for Me S-user. This learning copy has no S-user, so you can only use the search and the links.</p>${btn('Back', () => { view = 'home'; draw(); }, 'ghost')}`}</div>`;
      const qi = $('#daiBisQ', pane); if (qi) qi.addEventListener('change', e => { q = e.target.value; draw(); });
    };
    draw(); document.body.appendChild(pane);
  };

  /* ---------- the product ---------- */
  function noAccess(c) {
    const msg = c.err === 'nosub' ? ['No subscription', 'Subscribe to SAP Document AI first: in the cockpit open a subaccount, Service Marketplace › SAP Document AI › Create, plan default (Subscriptions). You need a service instance (for example premium_edition) in the same subaccount.', '#/cockpit']
      : c.err === 'noinst' ? ['No service instance', `The subscription in ${c.sa.name} needs a service instance of SAP Document AI. Create one with plan blocks_of_100, premium_edition, embedded_edition or free.`, '#/cockpit/sa/' + c.sa.id + '/marketplace']
      : ['Permission Denied', `You don't have the authorization to access SAP Document AI. Ask your administrator to assign you one of the role collections ${RCS.join(', ')} in ${c.sa.name} › Security › Users.`, '#/cockpit/sa/' + c.sa.id + '/users'];
    const ws = c.err === 'norole' && ['premium_edition', 'embedded_edition'].includes(c.inst.plan) ? `<p>Or click <a id="daiWsHere" href="${H('workspace', 'home')}">here</a> if you already have access to the SAP Document AI workspace.</p>` : '';
    // the real app shows a message box (tutorial cp-aibus-doc-ai-workspace, denied.png)
    if (c.err === 'norole') return { html: `<div class="dai-deny col"><div class="dai-mbox" id="daiDenied"><div class="dai-mbh"><ui5-icon name="locked"></ui5-icon>Permission Denied</div><div class="dai-mbb"><p>Ask your administrator to provide access to the application by assigning relevant roles.</p><p><b>Note:</b> If you already have access, sign out and log on again.</p>${ws}</div><div class="dai-mbf"><ui5-button design="Transparent" data-cb="${cb(() => go('#/cockpit'))}">Logout</ui5-button></div></div>
      <div class="dai-mbl">${learn(`The basic UI needs one of the role collections ${RCS.join(', ')}. Assign it in <a href="#/cockpit/sa/${c.sa.id}/users">${esc(c.sa.name)} › Security › Users</a>. The workspace uses authorization policies from SAP Cloud Identity Services instead.`, 'docs')}</div></div>` };
    return { html: `<div class="dai-deny">${illus('UnableToLoad', msg[0], msg[1], `<ui5-button design="Emphasized" data-cb="${cb(() => go(msg[2]))}">Open the cockpit</ui5-button>`)}${ws}</div>` };
  }
  function page(ctx) {
    const c = DAI.access();
    const D = S.dai;
    if (c.err && !(c.err === 'norole' && ctx.parts[0] === 'workspace')) return { full: true, cls: 'dai-pg', html: `<div class="dai-app">${c.sa && c.err === 'norole' ? '' : ''}<header class="dai-top"><img src="img/logo.svg" alt="" class="dai-logo"><span class="dai-title">SAP Document AI</span><span class="grow"></span></header>${noAccess(c).html}</div>` };
    if (ctx.parts[0] === 'workspace' && window.DAW && (!c.err || c.err === 'norole')) return DAW.page(ctx, c);
    DAI.tick();
    const view = ctx.parts[0] || 'documents';
    const fn = DAI.pages[view] || DAI.pages.documents;
    if ((view === 'schemas' || view === 'templates') && !DAI.isAdmin()) return { full: true, cls: 'dai-pg', html: `<div class="dai-app">${topbar(c)}<div class="dai-body">${rail(view)}<main class="dai-main">${illus('NoEntries', 'Not authorized', 'Schema Configuration and Template need the role collection Document_Information_Extraction_UI_Templates_Admin.')}</main></div></div>` };
    let inner; try { inner = fn(ctx, c); } catch (e) { console.error(e); inner = `<ui5-message-strip design="Negative" hide-close-button>This screen failed to draw: ${esc(e.message)}</ui5-message-strip>`; }
    if (typeof inner === 'string') inner = { html: inner };
    return { full: true, cls: 'dai-pg', title: inner.title || 'SAP Document AI', html: `<div class="dai-app">${topbar(c)}<div class="dai-body">${rail(view)}<main class="dai-main" id="daiMain">${inner.html}</main></div></div>`, after: inner.after };
  }
  Products['document-ai'] = { title: 'SAP Document AI', shell: 'dai', homeHash: H('documents'), page };
})();
