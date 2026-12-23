/* SAP S/4HANA Cloud (practice tenant): the OData APIs that other programs call, for example a CAP app through a destination (window.S4API).
   - https://my000000-api.s4hana.example.cloud, Basic authentication with a communication user
   - Purchase Order (OData V4), Material Documents, Supplier Invoice and Business Partner (OData V2): $metadata, lists with $filter, $select,
     $expand, $orderby, $top, $skip and $count, single records and navigation
   - Supplier Invoice: create with items that refer to purchase orders. A changing request needs an x-csrf-token. The system refuses duplicates
     and an invoice that does not balance, and it blocks the payment when price or quantity are outside of its own limits. Release and Cancel
     are functions of the API
   - S4API.edmx(id): the EDMX file of an API, as SAP Business Accelerator Hub offers it
   - three apps for S4C (js/s4-cloud.js): Manage Purchase Orders, Manage Supplier Master Data, and the invoices from outside in Manage Supplier Invoices
   Names of entity sets and fields follow SAP Help (APIs for sourcing and procurement, inventory management, business partner). All data is made up,
   and the check digits 00 make every bank account an impossible one. */
'use strict';
(function () {
  const HOST = 'my000000-api.s4hana.example.cloud'; const USER = 'CU_INVOICE_DESK'; const PASSWORD = 'Practice-S4-2026!';
  const day = n => JWB.day(n); const r2 = n => Math.round(n * 100) / 100; const J = v => JSON.stringify(v);

  /* ---------- master data and documents ---------- */
  // supplier: name, city, country, bank, IBAN, SWIFT code, address for mails
  const SUPPLIERS = {
    10300017: ['Meridian Steel GmbH', 'Duisburg', 'DE', 'Practice Bank Ruhr', 'DE00350500000103000170', 'PRACDE00RUH', 'buchhaltung@meridian-steel.example'],
    10300022: ['Nordic Bearings AB', 'Göteborg', 'SE', 'Practice Bank Sweden', 'SE0050000000010300022000', 'PRACSE00GOT', 'invoice@nordic-bearings.example'],
    10300031: ['Brightline Cables Ltd', 'Leeds', 'GB', 'Practice Bank UK', 'GB00PRAC20040010300031', 'PRACGB00LDS', 'accounts@brightline.example'],
    10300040: ['Helios Packaging SpA', 'Bologna', 'IT', 'Practice Bank Italia', 'IT00X0200802400000103000400', 'PRACIT00BLQ', 'amministrazione@helios-packaging.example'],
    10300052: ['Vela Hydraulics GmbH', 'Kassel', 'DE', 'Practice Bank Hessen', 'DE00520500000103000520', 'PRACDE00KAS', 'rechnung@vela-hydraulics.example'],
    10300058: ['Castor Filters NV', 'Gent', 'BE', 'Practice Bank Belgium', 'BE00103000580100', 'PRACBE00GNT', 'finance@castor-filters.example'],
  };
  const nameOf = s => (SUPPLIERS[s] || [''])[0];
  // tax codes of the purchase orders: V1 domestic with 19 %, V0 for suppliers in other countries
  const TAX = { V1: 19, V0: 0 };
  // purchase order: supplier, ordered (days ago), items [item, text, material, quantity, price]
  const ORDERS = [
    ['4500004498', '10300022', 47, [['10', 'Ball bearing 6205', 'BB-6205', 100, 4.1]]],
    ['4500004512', '10300022', 34, [['10', 'Ball bearing 6204', 'BB-6204', 400, 3.2]]],
    ['4500004518', '10300017', 31, [['10', 'Steel sheet 2 mm', 'ST-0200', 60, 17.9], ['20', 'Steel angle 40x40', 'ST-4040', 25, 12.4]]],
    ['4500004523', '10300031', 29, [['10', 'Fibre cable 50 m', 'FC-0050', 30, 210]]],
    ['4500004526', '10300052', 27, [['10', 'Hydraulic hose DN12', 'HY-0012', 80, 24.5]]],
    ['4500004531', '10300040', 24, [['10', 'Folding box L', 'PK-0300', 2000, 1.55]]],
    ['4500004534', '10300058', 23, [['10', 'Air filter F7', 'AF-0007', 120, 14.9]]],
    ['4500004541', '10300052', 20, [['10', 'Hose coupling G1/2', 'HY-0112', 40, 18.75], ['20', 'Pressure gauge 250 bar', 'HY-0250', 12, 31.5]]],
  ].map(([id, supplier, ago, items]) => ({ id, supplier, ago, items: items.map(([item, text, material, qty, price]) => ({ item, text, material, qty, price, tax: SUPPLIERS[supplier][2] === 'DE' ? 'V1' : 'V0' })) }));
  // goods receipt: document, purchase order, days ago, [item, quantity] … Nothing has arrived for 4500004531
  const RECEIPTS = [['5000007289', '4500004498', 24, ['10', 100]], ['5000007304', '4500004512', 12, ['10', 400]], ['5000007311', '4500004518', 11, ['10', 60], ['20', 25]], ['5000007315', '4500004523', 9, ['10', 30]], ['5000007322', '4500004526', 8, ['10', 50]], ['5000007328', '4500004534', 7, ['10', 120]], ['5000007336', '4500004541', 6, ['10', 40], ['20', 12]]].map(([id, po, ago, ...items]) => ({ id, po, ago, items }));
  const orderOf = id => ORDERS.find(o => o.id === String(id));
  const received = (po, item) => RECEIPTS.filter(g => g.po === String(po)).reduce((n, g) => n + g.items.filter(i => i[0] === String(item)).reduce((m, i) => m + i[1], 0), 0);
  // supplier invoices that came through the API, and the four older ones of the practice company (js/jw-biz.js)
  const posted = () => { const b = JWB.st(); return (b.si = b.si || []); };
  const refOf = po => `R-${po.slice(-4)}`;
  const older = () => JWB.INV.map(v => { const x = JWB.invOf(v); return { no: x.supplierInvoice, fy: x.postingDate.slice(0, 4), cc: x.companyCode, date: x.postingDate, post: x.postingDate, ref: refOf(x.purchaseOrder), party: x.supplier, cur: x.currency, gross: x.amount, block: x.paymentBlock, text: '', items: [{ item: '1', po: x.purchaseOrder, poItem: '10', amount: x.amount, tax: 'V0', qty: x.quantity }], by: 'LEARNER', old: true }; });
  const invoices = () => posted().concat(older());
  const invoiced = (po, item) => posted().filter(v => !v.rev).reduce((n, v) => n + v.items.filter(i => i.po === String(po) && i.poItem === String(item)).reduce((m, i) => m + i.qty, 0), 0);

  /* ---------- the APIs ---------- */
  // fields: type (S10 text with 10 characters, D date, N13.3 number, B yes or no, * in front = key) and label
  const fields = t => Object.fromEntries(t.trim().split(/\s*\n\s*/).map(l => { const m = /^(\*?)(\w+)\s+(\S+)\s+(.+)$/.exec(l); return [m[2], { key: !!m[1], type: m[3], label: m[4] }]; }));
  const set = (label, f, rows, nav) => ({ label, f: fields(f), rows, nav: nav || {} });
  const PO_HEAD = o => ({ PurchaseOrder: o.id, PurchaseOrderType: 'NB', CompanyCode: '1010', Supplier: o.supplier, PurchasingOrganization: '1010', PurchasingGroup: '001', PurchaseOrderDate: day(-o.ago), DocumentCurrency: 'EUR', PaymentTerms: '0001', Language: 'EN', CreationDate: day(-o.ago), CreatedByUser: 'BUYER01', PurchasingProcessingStatus: '05' });
  const PO_ITEM = (o, i) => ({ PurchaseOrder: o.id, PurchaseOrderItem: i.item, PurchaseOrderItemText: i.text, Material: i.material, Plant: '1010', OrderQuantity: i.qty, PurchaseOrderQuantityUnit: 'PC', NetPriceAmount: i.price, NetPriceQuantity: 1, DocumentCurrency: 'EUR', TaxCode: i.tax, GoodsReceiptIsExpected: true, InvoiceIsExpected: true, InvoiceIsGoodsReceiptBased: false, IsCompletelyDelivered: received(o.id, i.item) >= i.qty, IsFinallyInvoiced: invoiced(o.id, i.item) >= i.qty });
  const GR_HEAD = g => ({ MaterialDocumentYear: day(-g.ago).slice(0, 4), MaterialDocument: g.id, DocumentDate: day(-g.ago), PostingDate: day(-g.ago), CreationDate: day(-g.ago), CreatedByUser: 'WAREHOUSE1', ReferenceDocument: `DN-${g.id.slice(-4)}`, MaterialDocumentHeaderText: '' });
  const GR_ITEM = (g, [item, qty], n) => { const o = orderOf(g.po); const p = o.items.find(i => i.item === item); return { MaterialDocumentYear: day(-g.ago).slice(0, 4), MaterialDocument: g.id, MaterialDocumentItem: String(n + 1), Material: p.material, Plant: '1010', StorageLocation: '101A', GoodsMovementType: '101', GoodsMovementRefDocType: 'B', DebitCreditCode: 'S', GoodsMovementIsCancelled: false, Supplier: o.supplier, PurchaseOrder: o.id, PurchaseOrderItem: item, QuantityInEntryUnit: qty, EntryUnit: 'PC', QuantityInBaseUnit: qty, MaterialBaseUnit: 'PC' }; };
  const SI_HEAD = v => ({ SupplierInvoice: v.no, FiscalYear: v.fy, CompanyCode: v.cc, DocumentDate: v.date, PostingDate: v.post, CreationDate: (v.at || v.post).slice(0, 10), SupplierInvoiceIDByInvcgParty: v.ref, InvoicingParty: v.party, DocumentCurrency: v.cur, InvoiceGrossAmount: v.gross, DocumentHeaderText: v.text || '', PaymentTerms: '0001', DueCalculationBaseDate: v.date, PaymentBlockingReason: v.block || '', AccountingDocumentType: 'RE', SupplierInvoiceStatus: '5', TaxIsCalculatedAutomatically: true, TaxDeterminationDate: v.date, ReverseDocument: v.rev || '', ReverseDocumentFiscalYear: v.rev ? v.fy : '' });
  const SI_ITEM = (v, i) => ({ SupplierInvoice: v.no, FiscalYear: v.fy, SupplierInvoiceItem: i.item, PurchaseOrder: i.po, PurchaseOrderItem: i.poItem, Plant: '1010', ReferenceDocument: '', ReferenceDocumentFiscalYear: '', ReferenceDocumentItem: '', TaxCode: i.tax, DocumentCurrency: v.cur, SupplierInvoiceItemAmount: i.amount, PurchaseOrderQuantityUnit: 'PC', QuantityInPurchaseOrderUnit: i.qty });
  const flat = (l, f) => l.flatMap(x => x.items.map((i, n) => f(x, i, n)));
  const APIS = {
    CE_PURCHASEORDER_0001: { v: 4, title: 'Purchase Order', path: '/sap/opu/odata4/sap/api_purchaseorder_2/srvd_a2x/sap/purchaseorder/0001', ns: 'com.sap.gateway.srvd_a2x.api_purchaseorder_2.v0001', sets: {
      PurchaseOrder: set('Purchase Order', `*PurchaseOrder S10 Purchase Order
        PurchaseOrderType S4 Purchase Order Type
        CompanyCode S4 Company Code
        Supplier S10 Supplier
        PurchasingOrganization S4 Purchasing Organization
        PurchasingGroup S3 Purchasing Group
        PurchaseOrderDate D Order Date
        DocumentCurrency S3 Currency
        PaymentTerms S4 Payment Terms
        Language S2 Language
        CreationDate D Created On
        CreatedByUser S12 Created By
        PurchasingProcessingStatus S2 Processing Status`, () => ORDERS.map(PO_HEAD), { _PurchaseOrderItem: ['PurchaseOrderItem', 'many'] }),
      PurchaseOrderItem: set('Purchase Order Item', `*PurchaseOrder S10 Purchase Order
        *PurchaseOrderItem S5 Item
        PurchaseOrderItemText S40 Short Text
        Material S40 Product
        Plant S4 Plant
        OrderQuantity N13.3 Order Quantity
        PurchaseOrderQuantityUnit S3 Order Unit
        NetPriceAmount N13.2 Net Price
        NetPriceQuantity N5.0 Price Unit
        DocumentCurrency S3 Currency
        TaxCode S2 Tax Code
        GoodsReceiptIsExpected B Goods Receipt Expected
        InvoiceIsExpected B Invoice Expected
        InvoiceIsGoodsReceiptBased B Invoice Based on Goods Receipt
        IsCompletelyDelivered B Delivery Completed
        IsFinallyInvoiced B Final Invoice`, () => flat(ORDERS, PO_ITEM), { _PurchaseOrder: ['PurchaseOrder', 'one'] }) } },
    API_MATERIAL_DOCUMENT_SRV: { v: 2, title: 'Material Documents', path: '/sap/opu/odata/sap/API_MATERIAL_DOCUMENT_SRV', ns: 'API_MATERIAL_DOCUMENT_SRV', sets: {
      A_MaterialDocumentHeader: set('Material Document', `*MaterialDocumentYear S4 Material Document Year
        *MaterialDocument S10 Material Document
        DocumentDate D Document Date
        PostingDate D Posting Date
        CreationDate D Entered On
        CreatedByUser S12 Entered By
        ReferenceDocument S16 Delivery Note
        MaterialDocumentHeaderText S25 Header Text`, () => RECEIPTS.map(GR_HEAD), { to_MaterialDocumentItem: ['A_MaterialDocumentItem', 'many'] }),
      A_MaterialDocumentItem: set('Material Document Item', `*MaterialDocumentYear S4 Material Document Year
        *MaterialDocument S10 Material Document
        *MaterialDocumentItem S4 Item
        Material S40 Product
        Plant S4 Plant
        StorageLocation S4 Storage Location
        GoodsMovementType S3 Goods Movement Type
        GoodsMovementRefDocType S1 Kind of Reference Document
        DebitCreditCode S1 Debit or Credit
        GoodsMovementIsCancelled B Cancelled
        Supplier S10 Supplier
        PurchaseOrder S10 Purchase Order
        PurchaseOrderItem S5 Purchase Order Item
        QuantityInEntryUnit N13.3 Quantity in Entry Unit
        EntryUnit S3 Entry Unit
        QuantityInBaseUnit N13.3 Quantity in Base Unit
        MaterialBaseUnit S3 Base Unit`, () => flat(RECEIPTS, GR_ITEM), { to_MaterialDocumentHeader: ['A_MaterialDocumentHeader', 'one'] }) } },
    API_SUPPLIERINVOICE_PROCESS_SRV: { v: 2, title: 'Supplier Invoice', path: '/sap/opu/odata/sap/API_SUPPLIERINVOICE_PROCESS_SRV', ns: 'API_SUPPLIERINVOICE_PROCESS_SRV', fn: { Release: ['SupplierInvoice', 'FiscalYear'], Cancel: ['PostingDate', 'ReversalReason', 'FiscalYear', 'SupplierInvoice'] }, sets: {
      A_SupplierInvoice: set('Supplier Invoice', `*SupplierInvoice S10 Supplier Invoice
        *FiscalYear S4 Fiscal Year
        CompanyCode S4 Company Code
        DocumentDate D Invoice Date
        PostingDate D Posting Date
        CreationDate D Created On
        SupplierInvoiceIDByInvcgParty S16 Reference
        InvoicingParty S10 Invoicing Party
        DocumentCurrency S5 Currency
        InvoiceGrossAmount N14.3 Gross Invoice Amount
        DocumentHeaderText S25 Document Header Text
        PaymentTerms S4 Payment Terms
        DueCalculationBaseDate D Baseline Date
        PaymentBlockingReason S1 Payment Block
        AccountingDocumentType S2 Document Type
        SupplierInvoiceStatus S1 Invoice Status
        TaxIsCalculatedAutomatically B Calculate Tax
        TaxDeterminationDate D Tax Determination Date
        ReverseDocument S10 Reversed By
        ReverseDocumentFiscalYear S4 Year of the Reversal`, () => invoices().map(SI_HEAD), { to_SuplrInvcItemPurOrdRef: ['A_SuplrInvcItemPurOrdRef', 'many'] }),
      A_SuplrInvcItemPurOrdRef: set('Item with Purchase Order Reference', `*SupplierInvoice S10 Supplier Invoice
        *FiscalYear S4 Fiscal Year
        *SupplierInvoiceItem S6 Invoice Item
        PurchaseOrder S10 Purchase Order
        PurchaseOrderItem S5 Purchase Order Item
        Plant S4 Plant
        ReferenceDocument S10 Reference Document
        ReferenceDocumentFiscalYear S4 Year of the Reference Document
        ReferenceDocumentItem S4 Item of the Reference Document
        TaxCode S2 Tax Code
        DocumentCurrency S5 Currency
        SupplierInvoiceItemAmount N14.3 Amount
        PurchaseOrderQuantityUnit S3 Order Unit
        QuantityInPurchaseOrderUnit N13.3 Quantity`, () => flat(invoices(), SI_ITEM), {}) } },
    API_BUSINESS_PARTNER: { v: 2, title: 'Business Partner (A2X)', path: '/sap/opu/odata/sap/API_BUSINESS_PARTNER', ns: 'API_BUSINESS_PARTNER', sets: {
      A_BusinessPartner: set('Business Partner', `*BusinessPartner S10 Business Partner
        Supplier S10 Supplier
        BusinessPartnerCategory S1 Business Partner Category
        BusinessPartnerFullName S81 Full Name
        OrganizationBPName1 S40 Name of the Organization
        BusinessPartnerIsBlocked B Blocked
        CreationDate D Created On`, () => Object.keys(SUPPLIERS).map(k => ({ BusinessPartner: k, Supplier: k, BusinessPartnerCategory: '2', BusinessPartnerFullName: nameOf(k), OrganizationBPName1: nameOf(k), BusinessPartnerIsBlocked: false, CreationDate: '2024-03-04' })), { to_BusinessPartnerBank: ['A_BusinessPartnerBank', 'many'] }),
      A_BusinessPartnerBank: set('Bank Details', `*BusinessPartner S10 Business Partner
        *BankIdentification S4 Bank Details ID
        BankCountryKey S3 Country of the Bank
        BankName S60 Bank
        BankNumber S15 Bank Number
        SWIFTCode S11 SWIFT Code
        BankAccountHolderName S60 Account Holder
        BankAccount S18 Bank Account
        IBAN S34 IBAN`, () => Object.entries(SUPPLIERS).map(([k, [name, , country, bank, iban, swift]]) => ({ BusinessPartner: k, BankIdentification: '0001', BankCountryKey: country, BankName: bank, BankNumber: iban.slice(4, 12), SWIFTCode: swift, BankAccountHolderName: name, BankAccount: iban.slice(12, 30), IBAN: iban })), {}) } },
  };
  const keysOf = s => Object.keys(s.f).filter(k => s.f[k].key);
  // the records on the other side of a navigation have the same values in the keys that both sides know
  const follow = (api, name, row, nav) => { const T = api.sets[api.sets[name].nav[nav][0]]; const by = keysOf(api.sets[name]).filter(k => keysOf(T).includes(k)); return T.rows().filter(r => by.every(k => r[k] === row[k])); };

  /* ---------- $metadata, which is also the file to import ---------- */
  const edmType = (t, v) => { const n = /^N(\d+)\.(\d+)$/.exec(t); return t[0] === 'S' ? `Type="Edm.String" MaxLength="${t.slice(1)}"` : n ? `Type="Edm.Decimal" Precision="${n[1]}" Scale="${n[2]}"` : t === 'D' ? (v === 2 ? 'Type="Edm.DateTime" Precision="0" sap:display-format="Date"' : 'Type="Edm.Date"') : 'Type="Edm.Boolean"'; };
  const edmx = id => {
    const A = APIS[id]; const v2 = A.v === 2; const q = n => `${A.ns}.${n}`; const typeOf = n => (v2 ? `${n}Type` : `${n}_Type`);
    const ents = Object.entries(A.sets).map(([n, s]) => `      <EntityType Name="${typeOf(n)}"${v2 ? ` sap:label="${s.label}"` : ''}>
        <Key>${keysOf(s).map(k => `<PropertyRef Name="${k}"/>`).join('')}</Key>
${Object.entries(s.f).map(([k, f]) => `        <Property Name="${k}" ${edmType(f.type, A.v)}${f.key ? ' Nullable="false"' : ''}${v2 ? ` sap:label="${f.label}"/>` : `/>`}`).join('\n')}
${Object.entries(s.nav).map(([k, [t, c]]) => (v2 ? `        <NavigationProperty Name="${k}" Relationship="${q(`assoc_${n}_${k}`)}" FromRole="From" ToRole="To"/>` : `        <NavigationProperty Name="${k}" Type="${c === 'many' ? `Collection(${q(typeOf(t))})` : q(typeOf(t))}"/>`)).map(x => x + '\n').join('')}      </EntityType>`).join('\n');
    const navs = Object.entries(A.sets).flatMap(([n, s]) => Object.entries(s.nav).map(([k, [t, c]]) => [n, k, t, c]));
    const assoc = v2 ? navs.map(([n, k, t, c]) => `\n      <Association Name="assoc_${n}_${k}">
        <End Type="${q(typeOf(n))}" Multiplicity="1" Role="From"/>
        <End Type="${q(typeOf(t))}" Multiplicity="${c === 'many' ? '*' : '1'}" Role="To"/>
      </Association>`).join('') : '';
    const sets = Object.entries(A.sets).map(([n, s]) => (v2 ? `        <EntitySet Name="${n}" EntityType="${q(typeOf(n))}"/>` : `        <EntitySet Name="${n}" EntityType="${q(typeOf(n))}">
${Object.entries(s.nav).map(([k, [t]]) => `          <NavigationPropertyBinding Path="${k}" Target="${t}"/>\n`).join('')}        </EntitySet>`)).join('\n');
    const more = (v2 ? navs.map(([n, k, t]) => `\n        <AssociationSet Name="${n}_${k}" Association="${q(`assoc_${n}_${k}`)}">
          <End EntitySet="${n}" Role="From"/>
          <End EntitySet="${t}" Role="To"/>
        </AssociationSet>`).join('') : '') + Object.entries(A.fn || {}).map(([n, ps]) => `\n        <FunctionImport Name="${n}" ReturnType="Edm.Boolean" m:HttpMethod="POST">
${ps.map(p => `          <Parameter Name="${p}" ${/Date$/.test(p) ? 'Type="Edm.DateTime" Precision="0"' : 'Type="Edm.String"'} Mode="In"/>`).join('\n')}
        </FunctionImport>`).join('');
    return v2 ? `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="1.0" xmlns:edmx="http://schemas.microsoft.com/ado/2007/06/edmx" xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata" xmlns:sap="http://www.sap.com/Protocols/SAPData">
  <edmx:DataServices m:DataServiceVersion="2.0">
    <Schema Namespace="${A.ns}" xml:lang="en" sap:schema-version="1" xmlns="http://schemas.microsoft.com/ado/2008/09/edm">
${ents}${assoc}
      <EntityContainer Name="${A.ns}_Entities" m:IsDefaultEntityContainer="true">
${sets}${more}
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>
` : `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="${A.ns}" Alias="SAP__self" xmlns="http://docs.oasis-open.org/odata/ns/edm">
${ents}
      <EntityContainer Name="Container">
${sets}
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>
`;
  };

  /* ---------- requests ---------- */
  class Bad extends Error { constructor(st, code, text) { super(text); this.st = st; this.code = code; } }
  const bad = (text, code = '/IWBEP/CM_MGW_RT/022') => new Bad(400, code, text);
  // a condition as in $filter: comparisons with and, or, not and brackets, and the text functions of both OData versions
  const condition = (text, s, name) => {
    const T = text.match(/(?:datetimeoffset|datetime|guid)?'(?:[^']|'')*'|[(),]|[^\s(),']+/g) || []; let i = 0; const is = w => T[i] !== undefined && T[i].toLowerCase() === w; const next = w => (is(w) ? (i++, true) : false); const must = w => { if (!next(w)) throw bad(`The filter is not complete: ${w} is missing in “${text}”.`); };
    const operand = () => {
      const t = T[i++]; if (t === undefined) throw bad(`The filter “${text}” ends too early.`); const q = /^(datetimeoffset|datetime|guid)?'([\s\S]*)'$/i.exec(t);
      if (q) { const v = q[2].replace(/''/g, "'"); return () => (q[1] && /^datetime/i.test(q[1]) ? v.slice(0, 10) : v); }
      if (/^-?\d+(\.\d+)?[mdfl]?$/i.test(t)) return () => parseFloat(t); if (/^\d{4}-\d\d-\d\d/.test(t)) return () => t.slice(0, 10); if (/^(true|false|null)$/.test(t)) return () => JSON.parse(t);
      if (/^(substringof|contains|startswith|endswith)$/i.test(t) && is('(')) { i++; const a = operand(); must(','); const b = operand(); must(')'); const f = t.toLowerCase(); return r => { const [x, y] = [String(a(r)), String(b(r))]; return f === 'substringof' ? y.includes(x) : f === 'contains' ? x.includes(y) : f === 'startswith' ? x.startsWith(y) : x.endsWith(y); }; }
      if (!s.f[t]) throw bad(`${name} has no field ${t}.`); return r => r[t];
    };
    const atom = () => { if (next('not')) { const x = atom(); return r => !x(r); } if (next('(')) { const x = or(); must(')'); return x; } const a = operand(); const op = (T[i] || '').toLowerCase(); if (!/^(eq|ne|gt|ge|lt|le)$/.test(op)) return r => a(r) === true; i++; const b = operand(); return r => { const [x, y] = [a(r), b(r)]; return op === 'eq' ? x === y : op === 'ne' ? x !== y : op === 'gt' ? x > y : op === 'ge' ? x >= y : op === 'lt' ? x < y : x <= y; }; };
    const and = () => { let x = atom(); while (next('and')) { const [a, b] = [x, atom()]; x = r => a(r) && b(r); } return x; };
    const or = () => { let x = and(); while (next('or')) { const [a, b] = [x, and()]; x = r => a(r) || b(r); } return x; };
    const c = or(); if (i < T.length) throw bad(`The filter “${text}” cannot be read from “${T[i]}” on.`); return c;
  };
  const ms = d => Date.parse(`${d}T00:00:00Z`);
  // a record in the JSON format of its OData version
  const out = (A, id, name, row, want, expand) => {
    const s = A.sets[name]; const v2 = A.v === 2; const url = `https://${HOST}${A.path}/${name}(${keysOf(s).map(k => (keysOf(s).length > 1 ? `${k}='${row[k]}'` : `'${row[k]}'`)).join(',')})`; const o = v2 ? { __metadata: { id: url, uri: url, type: `${A.ns}.${name}Type` } } : {};
    Object.entries(s.f).forEach(([k, f]) => { if (want && !want.includes(k)) return; const v = row[k]; const n = /^N\d+\.(\d+)$/.exec(f.type); o[k] = v === '' && f.type === 'D' ? null : !v2 ? v : f.type === 'D' ? `/Date(${ms(v)})/` : n ? v.toFixed(+n[1]) : v; });
    Object.entries(s.nav).forEach(([k, [t, c]]) => { if (!(k in expand)) { if (v2 && (!want || want.includes(k))) o[k] = { __deferred: { uri: `${url}/${k}` } }; return; } const l = follow(A, name, row, k).map(r => out(A, id, t, r, expand[k], {})); o[k] = c === 'many' ? (v2 ? { results: l } : l) : l[0] || null; });
    return o;
  };
  const keyOf = (s, text, name) => { const ks = keysOf(s); const o = {}; const list = text.match(/(?:\w+\s*=\s*)?'(?:[^']|'')*'/g) || []; list.forEach(p => { const m = /^(?:(\w+)\s*=\s*)?'([\s\S]*)'$/.exec(p); o[m[1] || ks[0]] = m[2].replace(/''/g, "'"); }); if (ks.some(k => o[k] === undefined) || list.length !== ks.length) throw bad(`The key of ${name} is ${ks.map(k => `${k}='…'`).join(',')}.`); return o; };
  const num = s => String(s).padStart(10, '0').slice(-10); const same = (a, b) => num(a) === num(b);

  // dates arrive as 2026-12-21T00:00:00 or /Date(…)/, numbers as text or as a number
  const dateIn = (k, v) => { const m = /^\/Date\((-?\d+)/.exec(String(v)); if (m) return new Date(+m[1]).toISOString().slice(0, 10); if (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(String(v))) return String(v).slice(0, 10); throw bad(`${k}: “${v}” is not a date with time. An example: 2026-12-21T00:00:00.`, '/IWBEP/CM_MGW_RT/021'); };
  const read = (s, b, name) => { const o = {}; Object.entries(b).forEach(([k, v]) => { const f = s.f[k]; if (!f) { if (s.nav[k] || k === '__metadata') return; throw bad(`${name} has no field ${k}.`, '/IWBEP/CM_MGW_RT/021'); } if (v === null || v === '') { o[k] = ''; return; } if (f.type[0] === 'N') { if (isNaN(Number(v))) throw bad(`${k}: “${v}” is not a number.`, '/IWBEP/CM_MGW_RT/021'); o[k] = Number(v); } else o[k] = f.type === 'D' ? dateIn(k, v) : f.type === 'B' ? v === true || v === 'true' : String(v); }); return o; };
  // S/4HANA has its own limits: up to 5 % above the price of the order, and not more pieces than received. Outside of them the invoice is posted with a payment block
  const LIMIT = 0.05;
  function create(b, by) {
    const A = APIS.API_SUPPLIERINVOICE_PROCESS_SRV; const h = read(A.sets.A_SupplierInvoice, b, 'A_SupplierInvoice'); const raw = b.to_SuplrInvcItemPurOrdRef; const list = (Array.isArray(raw) ? raw : raw && raw.results) || [];
    const miss = ['CompanyCode', 'DocumentDate', 'PostingDate', 'InvoicingParty', 'DocumentCurrency', 'InvoiceGrossAmount'].filter(k => h[k] === undefined || h[k] === ''); if (miss.length) throw bad(`These fields are missing: ${miss.join(', ')}.`, 'M8/080');
    if (h.CompanyCode !== '1010') throw bad(`The communication user may not post in company code ${h.CompanyCode}.`, 'M8/081'); if (!SUPPLIERS[+h.InvoicingParty]) throw bad(`Supplier ${h.InvoicingParty} does not exist.`, 'M8/082'); if (h.DocumentCurrency !== 'EUR') throw bad(`The purchase orders are in EUR, the invoice in ${h.DocumentCurrency}.`, 'M8/083'); if (!list.length) throw bad('The invoice has no item with a purchase order.', 'M8/084');
    const party = num(h.InvoicingParty).replace(/^0+/, '');
    const items = list.map((x, n) => { const i = read(A.sets.A_SuplrInvcItemPurOrdRef, x, 'A_SuplrInvcItemPurOrdRef'); const lack = ['PurchaseOrder', 'PurchaseOrderItem', 'SupplierInvoiceItemAmount', 'TaxCode', 'DocumentCurrency'].filter(k => i[k] === undefined || i[k] === ''); if (lack.length) throw bad(`Item ${n + 1}: these fields are missing: ${lack.join(', ')}.`, 'M8/085');
      const o = orderOf(i.PurchaseOrder); const p = o && o.items.find(q => +q.item === +i.PurchaseOrderItem); if (!o) throw bad(`Purchase order ${i.PurchaseOrder} does not exist.`, '06/017'); if (!p) throw bad(`Purchase order ${o.id} has no item ${i.PurchaseOrderItem}.`, '06/018'); if (TAX[i.TaxCode] === undefined) throw bad(`Tax code ${i.TaxCode} does not exist. The purchase order has ${p.tax}.`, 'FS/202');
      return { item: String(n + 1), po: o.id, poItem: p.item, amount: i.SupplierInvoiceItemAmount, tax: i.TaxCode, qty: i.QuantityInPurchaseOrderUnit === undefined || i.QuantityInPurchaseOrderUnit === '' ? p.qty : i.QuantityInPurchaseOrderUnit, p }; });
    const twin = h.SupplierInvoiceIDByInvcgParty && invoices().find(v => !v.rev && v.cc === h.CompanyCode && same(v.party, party) && v.ref === h.SupplierInvoiceIDByInvcgParty && v.date === h.DocumentDate && v.gross === h.InvoiceGrossAmount); if (twin) throw bad(`Reference ${twin.ref} of supplier ${party} with this date and amount was already entered as invoice ${twin.no} of ${twin.fy}.`, 'M8/108');
    const net = r2(items.reduce((t, i) => t + i.amount, 0)); const tax = r2(items.reduce((t, i) => t + i.amount * TAX[i.tax] / 100, 0)); const off = r2(h.InvoiceGrossAmount - net - tax); if (Math.abs(off) > 0.05) throw bad(`The invoice does not balance: items ${net.toFixed(2)}, tax ${tax.toFixed(2)}, gross amount ${h.InvoiceGrossAmount.toFixed(2)}, difference ${off.toFixed(2)} ${h.DocumentCurrency}.`, 'M8/534');
    const over = items.some(i => i.qty > 0 && i.amount / i.qty > i.p.price * (1 + LIMIT) + 0.004) ? 'price' : items.some(i => invoiced(i.po, i.poItem) + i.qty > received(i.po, i.poItem)) ? 'quantity' : '';
    const v = { no: String(5105600201 + posted().length), fy: h.PostingDate.slice(0, 4), cc: h.CompanyCode, date: h.DocumentDate, post: h.PostingDate, ref: h.SupplierInvoiceIDByInvcgParty || '', party, cur: h.DocumentCurrency, gross: h.InvoiceGrossAmount, block: over ? 'R' : h.PaymentBlockingReason || '', why: over, text: String(h.DocumentHeaderText || '').slice(0, 25), items: items.map(({ p, ...i }) => i), by, at: now() };
    posted().unshift(v); return v;
  }
  const actions = {
    Release: a => { const v = invoices().find(x => x.no === a.SupplierInvoice && x.fy === a.FiscalYear); if (!v) throw bad(`Invoice ${a.SupplierInvoice} of ${a.FiscalYear} does not exist.`, 'M8/428'); if (!v.block) throw bad(`Invoice ${v.no} has no payment block.`, 'M8/429'); if (v.old) JWB.st().released.unshift({ supplierInvoice: v.no, note: `Released by ${USER}`, at: now() }); else { v.block = ''; v.free = now(); } return v; },
    Cancel: a => { const v = invoices().find(x => x.no === a.SupplierInvoice && x.fy === a.FiscalYear); if (!v) throw bad(`Invoice ${a.SupplierInvoice} of ${a.FiscalYear} does not exist.`, 'M8/428'); if (v.old) throw bad(`Invoice ${v.no} was not posted through this API, so ${USER} may not reverse it.`, 'M8/431'); if (v.rev) throw bad(`Invoice ${v.no} was already reversed by ${v.rev}.`, 'M8/430'); v.rev = String(+v.no + 9000); return v; },
  };

  const tokens = new Set();
  // answers a request to one of the APIs, or returns null when the path belongs to none
  function answer(req, u) {
    const hd = {}; Object.entries(req.headers || {}).forEach(([k, v]) => { hd[k.toLowerCase()] = String(v); }); const m = String(req.method || 'GET').toUpperCase(); const path = decodeURIComponent(u.pathname).replace(/\/+$/, '');
    const text = (status, body, headers) => ({ status, body, headers: Object.assign({ 'content-type': 'text/plain; charset=utf-8' }, headers) });
    const c = (() => { try { return decodeURIComponent(escape(atob((/^Basic\s+(\S+)/i.exec(hd.authorization || '') || [])[1] || ''))); } catch (e) { return ''; } })();
    if (c !== `${USER}:${PASSWORD}`) return text(401, hd.authorization ? 'Logon failed. User name or password is wrong, or the user is not a communication user of this system.' : 'Logon is required.', { 'www-authenticate': 'Basic realm="SAP S/4HANA Cloud"' });
    const hit = Object.entries(APIS).find(([, a]) => path.toLowerCase() === a.path.toLowerCase() || path.toLowerCase().startsWith(a.path.toLowerCase() + '/')); if (!hit) return text(/^\/sap\/opu\/odata/.test(path) ? 403 : 404, /^\/sap\/opu\/odata/.test(path) ? `No service for ${path}. The communication arrangement of ${USER} contains Purchase Order, Material Documents, Supplier Invoice and Business Partner.` : 'Not found');
    const [id, A] = hit; const v2 = A.v === 2; const rest = path.slice(A.path.length).replace(/^\//, ''); const headers = { 'content-type': 'application/json; charset=utf-8', [v2 ? 'dataserviceversion' : 'odata-version']: v2 ? '2.0' : '4.0' };
    if (/^(fetch)$/i.test(hd['x-csrf-token'] || '')) { const t = btoa(guid()).slice(0, 24) + '=='; tokens.add(t); headers['x-csrf-token'] = t; headers['set-cookie'] = `SAP_SESSIONID_S4H_100=${uid()}${uid()}; path=/; secure; HttpOnly`; }
    const json = (status, body, more) => ({ status, body: m === 'HEAD' ? '' : body, headers: Object.assign({}, headers, more) });
    const failed = e => json(e.st, { error: v2 ? { code: e.code, message: { lang: 'en', value: e.message }, innererror: { transactionid: guid().replace(/-/g, '').toUpperCase(), timestamp: now() } } : { code: e.code, message: e.message } });
    const q = {}; u.searchParams.forEach((v, k) => { q[k] = v; }); const none = what => { throw new Bad(404, v2 ? '/IWBEP/CM_MGW_RT/020' : 'SY/530', `${what} does not exist.`); };
    let made = '';
    const run = () => {
      if (!['GET', 'HEAD'].includes(m) && !tokens.has(hd['x-csrf-token'])) return json(403, { error: { code: '/IWFND/CM_BEC/011', message: { lang: 'en', value: 'A changing request needs a valid x-csrf-token. Fetch one with a GET or HEAD request and the header x-csrf-token: Fetch.' } } }, { 'x-csrf-token': 'Required' });
      if (!rest) return json(200, v2 ? { d: { EntitySets: Object.keys(A.sets) } } : { '@odata.context': '$metadata', value: Object.keys(A.sets).map(n => ({ name: n, url: n })) });
      if (rest === '$metadata') return { status: 200, body: m === 'HEAD' ? '' : edmx(id), headers: Object.assign({}, headers, { 'content-type': 'application/xml' }) };
      if ((A.fn || {})[rest]) { if (m !== 'POST') throw new Bad(405, '/IWFND/CM_MGW/101', `${rest} is called with POST.`); const a = {}; A.fn[rest].forEach(p => { const x = (/^'(.*)'$/.exec(q[p] || '') || [])[1]; if (x === undefined && !/Date$/.test(p)) throw bad(`The parameter ${p} is missing. Texts stand in quotation marks: ${p}='…'.`); a[p] = x; }); const v = actions[rest](a); made = v.no; return json(200, { d: { [rest]: { Success: true } } }); }
      const p = /^(\w+)(?:\(([^)]*)\))?(?:\/([\w$]+))?$/.exec(rest); const s = p && A.sets[p[1]]; if (!s) none(rest.split(/[(/]/)[0]); const name = p[1];
      if (m === 'POST') { if (name !== 'A_SupplierInvoice' || p[2] !== undefined) throw new Bad(405, '/IWFND/CM_MGW/101', `${name} cannot be created here. This communication arrangement creates supplier invoices only.`); let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { throw bad('The body is not valid JSON.', '/IWFND/CM_MGW/099'); } } const v = create(b || {}, USER); made = v.no; const row = SI_HEAD(v); const o = out(A, id, name, row, null, { to_SuplrInvcItemPurOrdRef: null }); return json(201, { d: o }, { location: o.__metadata.uri }); }
      if (!['GET', 'HEAD'].includes(m)) throw new Bad(405, '/IWFND/CM_MGW/101', `${m} is not possible for ${name}.`);
      const list = (rows, n2) => {
        const S2 = A.sets[n2]; let l = rows; if (q.$filter) l = l.filter(condition(q.$filter, S2, n2)); const n = l.length; if (p[3] === '$count') return text(200, String(n), headers['x-csrf-token'] ? { 'x-csrf-token': headers['x-csrf-token'] } : {});
        if (q.$orderby) { const by = q.$orderby.split(',').map(x => x.trim().split(/\s+/)); by.forEach(([k]) => { if (!S2.f[k]) throw bad(`${n2} has no field ${k}.`); }); l = l.slice().sort((a, b) => by.reduce((r, [k, d]) => r || (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (d === 'desc' ? -1 : 1), 0)); }
        l = l.slice(+q.$skip || 0); if (q.$top !== undefined) l = l.slice(0, +q.$top); const o = l.map(r => out(A, id, n2, r, want(n2), exp(n2)));
        return json(200, v2 ? { d: Object.assign(q.$inlinecount === 'allpages' ? { __count: String(n) } : {}, { results: o }) } : Object.assign({ '@odata.context': `$metadata#${n2}` }, q.$count === 'true' ? { '@odata.count': n } : {}, { value: o }));
      };
      // { navigation: chosen fields or null }: V4 writes them behind the navigation, V2 with a path in $select
      const exp = n2 => Object.fromEntries((q.$expand ? q.$expand.split(/,(?![^(]*\))/) : []).map(x => { const [, k, inner] = /^\s*(\w+)\s*(?:\((.*)\))?\s*$/.exec(x) || [x, x]; const nv = A.sets[n2].nav[k]; if (!nv) throw bad(`${n2} has no navigation ${k}.`); const l = v2 ? (q.$select || '').split(',').map(y => y.trim()).filter(y => y.startsWith(k + '/')).map(y => y.slice(k.length + 1)) : ((/\$select=([^;)]*)/.exec(inner || '') || [])[1] || '').split(',').map(y => y.trim()).filter(Boolean); l.forEach(y => { if (y !== '*' && !A.sets[nv[0]].f[y]) throw bad(`${nv[0]} has no field ${y}.`); }); return [k, l.length && !l.includes('*') ? l : null]; }));
      const want = n2 => { if (!q.$select || q.$select === '*') return null; const l = q.$select.split(',').map(x => x.trim()).filter(x => !x.includes('/')); l.forEach(k => { if (!A.sets[n2].f[k] && !A.sets[n2].nav[k]) throw bad(`${n2} has no field ${k}.`); }); return l; };
      if (p[2] === undefined) return list(s.rows(), name);
      const key = keyOf(s, p[2], name); const row = s.rows().find(r => Object.entries(key).every(([k, v]) => (/^\d+$/.test(v) ? num(r[k]) === num(v) : r[k] === v))); if (!row) none(`${s.label} ${Object.values(key).join(' ')}`);
      if (p[3]) { const nv = s.nav[p[3]]; if (!nv) { if (s.f[p[3]]) return json(200, v2 ? { d: { [p[3]]: row[p[3]] } } : { value: row[p[3]] }); throw bad(`${name} has no navigation ${p[3]}.`); } const l = follow(A, name, row, p[3]); if (nv[1] === 'many') return list(l, nv[0]); const o = out(A, id, nv[0], l[0], want(nv[0]), exp(nv[0])); return json(200, v2 ? { d: o } : o); }
      const o = out(A, id, name, row, want(name), exp(name)); return json(200, v2 ? { d: o } : Object.assign({ '@odata.context': `$metadata#${name}/$entity` }, o));
    };
    let r; try { r = run(); } catch (e) { if (!(e instanceof Bad)) throw e; r = failed(e); }
    if (window.PR && !(m === 'GET' && rest === '$metadata')) PR.emit('s4-api', { m, api: id, path: rest, st: r.status, via: req.via || 'api', no: made, err: r.status >= 400 && r.body && r.body.error ? (r.body.error.message.value || r.body.error.message) : '' });
    if (made) save(); return r;
  }
  AIC.ext = AIC.ext || []; AIC.ext.push((req, u) => (u.host.toLowerCase() === HOST ? answer(req, u) : null));
  const ext0 = AIC.extHost; AIC.extHost = h => (ext0 && ext0(h)) || String(h).toLowerCase() === HOST;

  /* ---------- the same documents in the apps of the practice tenant (S4C) ---------- */
  const { APPS, H, kit } = S4C; const { status, money, date, time, grid, kvs, link } = kit; const qty = n => `${fmtNum(n)} PC`;
  const itemsOf = o => o.items.map(i => Object.assign({ po: o.id, got: received(o.id, i.item), inv: invoiced(o.id, i.item) }, i)); const sum = o => r2(o.items.reduce((t, i) => t + i.qty * i.price, 0));
  const state = o => { const l = itemsOf(o); return l.every(i => i.got >= i.qty) ? 'Received' : l.some(i => i.got) ? 'Partly Received' : 'Not Received'; };
  const forOrder = id => posted().filter(v => v.items.some(i => i.po === id));
  APPS['purchase-orders'] = { t: 'Manage Purchase Orders', s: 'Orders, receipts, invoices', icon: 'my-sales-order', g: 'Procurement', n: () => [ORDERS.filter(o => state(o) !== 'Received').length, 'Not Delivered'], many: 'Purchase Orders', rows: () => ORDERS.map(o => ({ id: o.id, supplier: o.supplier, supplierName: nameOf(o.supplier), date: day(-o.ago), amount: sum(o), status: state(o), text: o.items.map(i => i.text).join(', '), raw: o })), id: r => r.id, f: [['supplierName', 'Supplier'], ['status', 'Delivery']],
    cols: [['Purchase Order', r => `<b>${esc(r.id)}</b>`, '', r => r.id], ['Supplier', r => `${esc(r.supplierName)}<small>${esc(r.supplier)}</small>`, '', r => r.supplierName], ['Items', r => esc(r.text), '', r => r.text], ['Order Date', r => date(r.date), '', r => r.date], ['Net Order Value', r => money(r.amount), 'num', r => r.amount], ['Delivery', r => status(r.status), '', r => r.status]],
    page: r => ({ h: `Purchase Order ${r.id}`, sub: r.supplierName, facts: [['Supplier', link('suppliers', r.supplier, `${r.supplierName} (${r.supplier})`)], ['Company Code', '1010 (Acme Learning GmbH)'], ['Order Date', date(r.date)], ['Net Order Value', money(r.amount)], ['Delivery', status(r.status)]],
      secs: [['Items', grid([['Item', i => i.item], ['Product', i => `${esc(i.text)}<small>${esc(i.material)}</small>`], ['Order Quantity', i => qty(i.qty), 'num'], ['Net Price', i => `${money(i.price)}<small>per 1 PC, tax code ${i.tax}</small>`, 'num'], ['Received', i => qty(i.got), 'num'], ['Invoiced', i => qty(i.inv), 'num']], itemsOf(r.raw))],
        ['Goods Receipts', grid([['Material Document', g => g.id], ['Posting Date', g => date(day(-g.ago))], ['Items', g => g.items.map(([i, n]) => `Item ${i}: ${qty(n)}`).join('<br>')]], RECEIPTS.filter(g => g.po === r.id), 'No goods receipt is posted for this order.')],
        ['Supplier Invoices', grid([['Supplier Invoice', v => link('supplier-invoices', v.no)], ['Reference', v => esc(v.ref)], ['Invoice Date', v => date(v.date)], ['Status', v => status(stateOf(v))], ['Gross Amount', v => money(v.gross, v.cur), 'num']], forOrder(r.id), 'No supplier invoice is posted for this order.')]], acts: [] }) };
  APPS.suppliers = { t: 'Manage Supplier Master Data', s: 'Address and bank details', icon: 'supplier', g: 'Procurement', n: () => [Object.keys(SUPPLIERS).length, 'Suppliers'], many: 'Suppliers', rows: () => Object.entries(SUPPLIERS).map(([id, [name, city, country, bank, iban, swift, email]]) => ({ id, name, city, country, bank, iban, swift, email })), id: r => r.id, f: [['country', 'Country']],
    cols: [['Supplier', r => `<b>${esc(r.id)}</b>`, '', r => r.id], ['Name', r => esc(r.name), '', r => r.name], ['City', r => esc(r.city), '', r => r.city], ['Country', r => esc(r.country), '', r => r.country], ['Bank Account (IBAN)', r => esc(r.iban), '', r => r.iban]],
    page: r => ({ h: r.name, sub: `Supplier ${r.id}`, facts: [['City', esc(r.city)], ['Country', esc(r.country)], ['Email', esc(r.email)], ['Payment Terms', '0001'], ['Company Code', '1010 (Acme Learning GmbH)']],
      secs: [['Bank Details', `${grid([['ID', () => '0001'], ['Bank', q => `${esc(q.bank)}<small>${esc(q.swift)}</small>`], ['IBAN', q => esc(q.iban)], ['Account Holder', q => esc(q.name)]], [r])}<p class="muted small">Payment runs pay to this account. It is changed only after a call to a person at the supplier whose number was known before.</p>`],
        ['Purchase Orders', grid([['Purchase Order', o => link('purchase-orders', o.id)], ['Items', o => esc(o.items.map(i => i.text).join(', '))], ['Net Order Value', o => money(sum(o)), 'num']], ORDERS.filter(o => o.supplier === r.id))]], acts: [] }) };
  // invoices that came through the API stand in the same list as the four older ones
  const SI = APPS['supplier-invoices']; const old = { rows: SI.rows, page: SI.page, n: SI.n }; const WHY = { price: 'The price is more than 5 % above the purchase order.', quantity: 'More pieces were invoiced than received.' }; const BLOCK = { R: 'Invoice verification', A: 'Blocked by a person' };
  const stateOf = v => (v.rev ? 'Reversed' : v.block ? 'Blocked' : 'Posted');
  const act = (what, v) => { if (window.PR) PR.emit('s4c', { act: what, app: 'supplier-invoices', id: v.no, ref: v.ref }); };
  SI.n = () => [old.n()[0] + posted().filter(v => stateOf(v) === 'Blocked').length, 'Blocked'];
  SI.rows = () => posted().map(v => ({ supplierInvoice: v.no, companyCode: v.cc, supplier: v.party, supplierName: nameOf(v.party), postingDate: v.post, dueDate: v.date, purchaseOrder: v.items[0].po, reference: v.ref, amount: v.gross, currency: v.cur, status: stateOf(v), api: v })).concat(old.rows().map(r => Object.assign(r, { reference: refOf(r.purchaseOrder) })));
  SI.cols.splice(1, 0, ['Reference', r => esc(r.reference || '-'), '', r => r.reference || '']);
  SI.page = r => { const v = r.api; if (!v) return old.page(r); const s = stateOf(v); return { h: `Supplier Invoice ${v.no}`, sub: r.supplierName, facts: [['Status', status(s)], ['Payment Block', esc(BLOCK[v.block] || 'None')], ['Reference', esc(v.ref || '-')], ['Gross Amount', money(v.gross, v.cur)], ['Invoice Date', date(v.date)], ['Posting Date', date(v.post)]],
    secs: [['Items', grid([['Item', i => i.item], ['Purchase Order', i => `${link('purchase-orders', i.po)}<small>Item ${i.poItem}</small>`], ['Product', i => esc((orderOf(i.po).items.find(p => p.item === i.poItem) || {}).text || '')], ['Quantity', i => qty(i.qty), 'num'], ['Tax Code', i => i.tax], ['Amount', i => money(i.amount, v.cur), 'num']], v.items)], ['Payment', `${kvs([['Supplier', link('suppliers', v.party, `${nameOf(v.party)} (${v.party})`)], ['Pays to', `${esc(SUPPLIERS[v.party][4])} (master data)`]])}${v.block === 'R' && WHY[v.why] ? `<p>${WHY[v.why]} The block goes away when the reason is gone, or when a person releases the invoice.</p>` : ''}`], ['Origin', kvs([['Created By', esc(v.by)], ['Created On', time(v.at)], ['Header Text', esc(v.text || '-')], ...(v.rev ? [['Reversed By', esc(v.rev)]] : [])])]],
    acts: v.rev ? [] : [...(v.block ? [['Release', () => confirmDlg('Release Invoice', `Remove the payment block of invoice ${esc(v.no)}? The next payment run pays ${money(v.gross, v.cur)}.`, () => { v.block = ''; act('si-release', v); commit('The payment block was removed'); }, 'Release'), 'Emphasized']] : [['Set Payment Block', () => { v.block = 'A'; act('si-block', v); commit('The invoice is blocked for payment'); }]]), ['Reverse', () => confirmDlg('Reverse Invoice', `Reverse invoice ${esc(v.no)} with a second document? The quantities of the purchase order are open again.`, () => { v.rev = String(+v.no + 9000); act('si-reverse', v); commit(`Invoice ${v.no} was reversed`); }, 'Reverse', true)]] }; };

  window.S4API = { HOST, USER, PASSWORD, APIS, SUPPLIERS, ORDERS, RECEIPTS, TAX, edmx, posted, invoices, received, invoiced, orderOf, nameOf };
})();
