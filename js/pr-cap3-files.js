/* The project invoice-desk of Capstone 3 (js/pr-items-chal-capstone3.js): the files that a colleague has prepared, the finished
   solution for hints and links, and the files of the last step (a rule for bank accounts).
   A CAP app checks supplier invoices that SAP Document AI has read against the purchase order, the goods receipts and the earlier
   invoices in SAP S/4HANA. The rules are plain code with tests; what does not fit waits for a person.
   Sources: capire (Consuming Services, cds.test, custom server.js), SAP Help (APIs for purchase orders, material documents,
   supplier invoices and bank details in SAP S/4HANA; CSRF token of outbound channels in SAP Document AI). All data is made up. */
'use strict';
(function () {
  if (!window.PR) return;

  // the project as the colleague hands it over
  const START = {
    'README.md': `# Invoice Desk

Checks the supplier invoices that SAP Document AI has read, and posts the good ones in SAP S/4HANA.

| File | State |
|---|---|
| db/schema.cds | finished: one row for each document |
| srv/document-service.cds | finished, but open to everybody |
| srv/payables-service.cds | finished, but open to everybody |
| srv/payables-service.js | \`waiting\` is finished, \`release\` is missing |
| srv/match.js | the rules: only the description |
| api/ | three APIs of SAP S/4HANA, from SAP Business Accelerator Hub |
| srv/external/ | practice data for these APIs, for tests on your computer |
| test/ | finished: what the app has to do |
| document-ai/ | the schema for SAP Document AI, two fields are missing |

## Run the tests

\`npm test\` runs all tests, \`cds test test/match.test.js\` only the ones of the rules.

## The APIs in SAP S/4HANA

| API | What it holds | Path |
|---|---|---|
| CE_PURCHASEORDER_0001 | purchase orders, OData V4 | /sap/opu/odata4/sap/api_purchaseorder_2/srvd_a2x/sap/purchaseorder/0001 |
| API_MATERIAL_DOCUMENT_SRV | goods receipts, OData V2 | /sap/opu/odata/sap/API_MATERIAL_DOCUMENT_SRV |
| API_SUPPLIERINVOICE_PROCESS_SRV | supplier invoices, OData V2 | /sap/opu/odata/sap/API_SUPPLIERINVOICE_PROCESS_SRV |

In BTP all three are behind the destination \`S4HANA\`.
`,
    'db/schema.cds': `namespace payables;
using { managed } from '@sap/cds/common';

// one row for each document that the rules have looked at
entity Invoices : managed {
  key documentId  : String(36);    // of SAP Document AI
  supplier        : String(20);
  supplierName    : String(100);
  invoiceNumber   : String(40);
  invoiceDate     : Date;
  purchaseOrder   : String(20);
  grossAmount     : Decimal(13, 2);
  currency        : String(3);
  remark          : String(1000);  // what the supplier writes
  status          : String(10);    // posted, waiting, review or rejected
  reason          : String(1000);
  supplierInvoice : String(10);    // the number in SAP S/4HANA
  decidedBy       : String(100);   // 'rules', or the person who released it
  note            : String(500);   // of this person
  data            : LargeString;   // the whole invoice as JSON
}
`,
    'srv/document-service.cds': `// The door for SAP Document AI: one document at a time
service DocumentService {
  action check (documentId : String(36), extraction : Extraction) returns CheckResult;
}

// what SAP Document AI has read: its schema has one group, invoice, with the table lines in it
type Extraction {
  invoice : InvoiceData;
}

type InvoiceData {
  supplierName   : String;
  supplierNumber : String;
  invoiceNumber  : String;
  invoiceDate    : Date;
  purchaseOrder  : String;
  currency       : String;
  netAmount      : Decimal;
  taxAmount      : Decimal;
  grossAmount    : Decimal;
  bankAccount    : String;
  remark         : String;
  lines          : many InvoiceLine;
}

type InvoiceLine {
  item        : String;
  description : String;
  quantity    : Decimal;
  unitPrice   : Decimal;
  amount      : Decimal;
}

type CheckResult {
  decision        : String;  // posted, waiting, review or rejected
  documentStatus  : String;  // confirmed, reviewNeeded or rejected
  reason          : String;  // whole sentences, empty when there is nothing to say
  supplierInvoice : String;  // the number in SAP S/4HANA
}
`,
    'srv/payables-service.cds': `using { payables } from '../db/schema';

// The door for accountants, and for Joule when it works for them
service PayablesService {
  @readonly entity Invoices as projection on payables.Invoices excluding { data };

  action waiting () returns WaitingInvoices;
  action release (invoiceNumber : String, note : String) returns ReleaseResult;
}

type WaitingInvoices {
  count : Integer;
  list  : String;            // one line for each invoice
}

type ReleaseResult {
  ok              : Boolean;
  message         : String;  // a whole sentence for the person
  supplierInvoice : String;
}
`,
    'srv/payables-service.js': `const cds = require('@sap/cds')

module.exports = class PayablesService extends cds.ApplicationService {
  init () {
    const { Invoices } = cds.entities('payables')

    // a short text instead of a table, because a language model will read it
    this.on('waiting', async () => {
      const rows = await SELECT.from(Invoices).where({ status: 'waiting' }).orderBy('createdAt')
      const list = rows.map(r => \`\${r.invoiceNumber} of \${r.supplierName}, \${Number(r.grossAmount).toFixed(2)} \${r.currency}: \${r.reason}\` +
        (r.remark ? \` The supplier writes: "\${r.remark}"\` : ''))
      return { count: rows.length, list: list.join('\\n') }
    })

    // an accountant decides: release (invoiceNumber, note)
    //   there is no such invoice, or no note: ok is false, and the message says why
    //   otherwise: post it, and keep the number, the person and the note
    // this.on('release', …)

    return super.init()
  }
}
`,
    'srv/match.js': `/* The rules for supplier invoices. No database, no network: the same input always gives the same answer.

   invoice   what SAP Document AI has read, with the fields of InvoiceData (document-service.cds)
   order     the purchase order, or null when it does not exist:
             { id: '4500004401', supplier: '10300022', companyCode: '1010',
               items: { 10: { price: 4.1, taxCode: 'V0', unit: 'PC', received: 200, invoiced: 0 } } }
   earlier   what happened to the same invoice before, for example 'posted as 5105600201'. Otherwise empty

   returns   { decision, reasons: [ whole sentences for a person ] }

   decision  'review'  the values cannot be right: somebody compares them with the document
             'reject'  the same invoice came before
             'wait'    the values are right, but an accountant has to decide
             'post'    everything fits */
module.exports = function match (invoice, order, earlier) {
  return { decision: 'review', reasons: ['There are no rules yet.'] }
}
`,
    'srv/external/API_SUPPLIERINVOICE_PROCESS_SRV.js': `// Plays SAP S/4HANA on your computer: a new invoice gets a number, and its items are stored too
module.exports = srv => {
  const { A_SuplrInvcItemPurOrdRef } = srv.entities
  let last = 5105600900

  srv.before('CREATE', 'A_SupplierInvoice', async req => {
    const invoice = req.data
    invoice.SupplierInvoice = String(++last)
    invoice.FiscalYear = String(invoice.PostingDate).slice(0, 4)
    invoice.ReverseDocument = ''
    const items = (invoice.to_SuplrInvcItemPurOrdRef || []).map(item => ({
      ...item, SupplierInvoice: invoice.SupplierInvoice, FiscalYear: invoice.FiscalYear
    }))
    if (items.length) await INSERT.into(A_SuplrInvcItemPurOrdRef).entries(items)
  })
}
`,
    'document-ai/supplier_invoice_schema.json': `{
  "name": "supplier_invoice_schema",
  "documentType": "invoice",
  "description": "Invoices of our suppliers",
  "version": 1,
  "entities": [
    {"id": "invoice", "kind": "group", "name": "invoice", "label": "Invoice", "desc": "", "children": [
      {"id": "supplierName", "kind": "field", "name": "supplierName", "label": "Supplier", "type": "string", "proc": "Auto", "ref": "", "desc": "Name of the company that sends the invoice."},
      {"id": "supplierNumber", "kind": "field", "name": "supplierNumber", "label": "Supplier number", "type": "string", "proc": "Auto", "ref": "", "desc": "The number under which we keep this supplier. Printed as Supplier no., Vendor number or Lieferanten-Nr. Not the customer number."},
      {"id": "invoiceNumber", "kind": "field", "name": "invoiceNumber", "label": "Invoice number", "type": "string", "proc": "Auto", "ref": "", "desc": "Number of the invoice, given by the supplier."},
      {"id": "invoiceDate", "kind": "field", "name": "invoiceDate", "label": "Invoice date", "type": "date", "proc": "Auto", "ref": "", "desc": "Date of the invoice, not the due date."},
      {"id": "currency", "kind": "field", "name": "currency", "label": "Currency", "type": "currency", "proc": "Auto", "ref": "", "desc": "Currency of the amounts."},
      {"id": "netAmount", "kind": "field", "name": "netAmount", "label": "Net amount", "type": "number", "proc": "Auto", "ref": "", "desc": "Sum of all lines before tax."},
      {"id": "taxAmount", "kind": "field", "name": "taxAmount", "label": "Tax", "type": "number", "proc": "Auto", "ref": "", "desc": "Tax amount of the whole invoice."},
      {"id": "grossAmount", "kind": "field", "name": "grossAmount", "label": "Gross amount", "type": "number", "proc": "Auto", "ref": "", "desc": "Total amount to pay, tax included."},
      {"id": "bankAccount", "kind": "field", "name": "bankAccount", "label": "Bank account", "type": "string", "proc": "Auto", "ref": "", "desc": "IBAN of the account that the supplier wants the money on, without spaces."},
      {"id": "remark", "kind": "field", "name": "remark", "label": "Remark", "type": "string", "proc": "Auto", "ref": "", "desc": "Free text that the supplier adds, such as a remark or a notice. Empty when there is none."},
      {"id": "lines", "kind": "table", "name": "lines", "label": "Lines", "proc": "Auto", "ref": "", "desc": "", "children": [
        {"id": "description", "kind": "field", "name": "description", "label": "Description", "type": "string", "proc": "Auto", "ref": "", "desc": "What the line is about, in the words of the supplier."},
        {"id": "quantity", "kind": "field", "name": "quantity", "label": "Quantity", "type": "number", "proc": "Auto", "ref": "", "desc": "Quantity of the line."},
        {"id": "unitPrice", "kind": "field", "name": "unitPrice", "label": "Unit price", "type": "number", "proc": "Auto", "ref": "", "desc": "Price of one piece."},
        {"id": "amount", "kind": "field", "name": "amount", "label": "Amount", "type": "number", "proc": "Auto", "ref": "", "desc": "Amount of the line without tax."}
      ] }
    ] }
  ]
}
`,
    'srv/external/data/API_MATERIAL_DOCUMENT_SRV-A_MaterialDocumentItem.csv': `MaterialDocumentYear;MaterialDocument;MaterialDocumentItem;GoodsMovementType;GoodsMovementRefDocType;DebitCreditCode;PurchaseOrder;PurchaseOrderItem;QuantityInEntryUnit;EntryUnit
2026;5000007101;1;101;B;S;4500004401;10;200;PC
2026;5000007106;1;101;B;S;4500004406;10;40;PC
2026;5000007106;2;101;B;S;4500004406;20;10;PC
2026;5000007112;1;101;B;S;4500004410;10;60;PC
2026;5000007119;1;122;B;H;4500004410;10;20;PC
`,
    'srv/external/data/API_SUPPLIERINVOICE_PROCESS_SRV-A_SuplrInvcItemPurOrdRef.csv': `SupplierInvoice;FiscalYear;SupplierInvoiceItem;PurchaseOrder;PurchaseOrderItem;TaxCode;DocumentCurrency;SupplierInvoiceItemAmount;PurchaseOrderQuantityUnit;QuantityInPurchaseOrderUnit
5105600310;2026;1;4500004401;10;V0;EUR;410;PC;100
5105600322;2026;1;4500004410;10;V1;EUR;245;PC;10
`,
    'srv/external/data/API_SUPPLIERINVOICE_PROCESS_SRV-A_SupplierInvoice.csv': `SupplierInvoice;FiscalYear;CompanyCode;DocumentDate;PostingDate;SupplierInvoiceIDByInvcgParty;InvoicingParty;DocumentCurrency;InvoiceGrossAmount;ReverseDocument
5105600310;2026;1010;2026-11-12;2026-11-13;88107;10300022;EUR;410;5105600311
5105600322;2026;1010;2026-11-20;2026-11-21;30480;10300052;EUR;291.55;""
`,
    'srv/external/data/CE_PURCHASEORDER_0001-PurchaseOrder.csv': `PurchaseOrder;CompanyCode;Supplier;PurchaseOrderDate;DocumentCurrency
4500004401;1010;10300022;2026-10-26;EUR
4500004406;1010;10300017;2026-10-28;EUR
4500004410;1010;10300052;2026-11-02;EUR
`,
    'srv/external/data/CE_PURCHASEORDER_0001-PurchaseOrderItem.csv': `PurchaseOrder;PurchaseOrderItem;PurchaseOrderItemText;OrderQuantity;PurchaseOrderQuantityUnit;NetPriceAmount;NetPriceQuantity;DocumentCurrency;TaxCode
4500004401;10;Ball bearing 6205;200;PC;410;100;EUR;V0
4500004406;10;Steel sheet 2 mm;40;PC;17.9;1;EUR;V1
4500004406;20;Steel angle 40x40;10;PC;12.4;1;EUR;V1
4500004410;10;Hydraulic hose DN12;60;PC;24.5;1;EUR;V1
`,
    'test/match.test.js': `// The rules for supplier invoices, without a server and without a database
const { expect } = require('@sap/cds').test
const match = require('../srv/match')

/* ---------- three purchase orders, and an invoice for each of them ---------- */
const ORDERS = {
  bearings: { id: '4500004401', supplier: '10300022', companyCode: '1010', items: {
    10: { price: 4.1, taxCode: 'V0', unit: 'PC', received: 200, invoiced: 0 } } },
  steel: { id: '4500004406', supplier: '10300017', companyCode: '1010', items: {
    10: { price: 17.9, taxCode: 'V1', unit: 'PC', received: 40, invoiced: 0 },
    20: { price: 12.4, taxCode: 'V1', unit: 'PC', received: 10, invoiced: 0 } } },
  hoses: { id: '4500004410', supplier: '10300052', companyCode: '1010', items: {
    10: { price: 24.5, taxCode: 'V1', unit: 'PC', received: 40, invoiced: 10 } } }
}
const line = (item, quantity, unitPrice) => ({ item, description: 'Item ' + item, quantity, unitPrice, amount: Math.round(quantity * unitPrice * 100) / 100 })
const invoice = (order, percent, lines, changes) => {
  const netAmount = Math.round(lines.reduce((sum, l) => sum + l.amount, 0) * 100) / 100
  const taxAmount = Math.round(netAmount * percent) / 100
  return { supplierName: 'A supplier', supplierNumber: ORDERS[order].supplier, invoiceNumber: '88107', invoiceDate: '2026-11-30',
    purchaseOrder: ORDERS[order].id, currency: 'EUR', netAmount, taxAmount, grossAmount: Math.round((netAmount + taxAmount) * 100) / 100, lines, ...changes }
}
const bearings = (quantity = 200, price = 4.1, changes) => invoice('bearings', 0, [line('10', quantity, price)], changes)
const steel = changes => invoice('steel', 19, [line('10', 40, 17.9), line('20', 10, 12.4)], changes)
const hoses = quantity => invoice('hoses', 19, [line('10', quantity, 24.5)])
const text = result => result.reasons.join(' ')

/* ---------- the rules ---------- */
describe('post: everything fits', () => {
  it('posts an invoice that fits its order', () => expect(match(bearings(), ORDERS.bearings)).to.deep.equal({ decision: 'post', reasons: [] }))
  it('posts an invoice with two lines and tax', () => expect(match(steel(), ORDERS.steel).decision).to.equal('post'))
  it('accepts a price that is 2 % higher', () => expect(match(bearings(100, 4.18), ORDERS.bearings).decision).to.equal('post'))
  it('accepts a lower price', () => expect(match(bearings(200, 3.9), ORDERS.bearings).decision).to.equal('post'))
  it('counts in cents: 0.1 + 0.2 is 0.3', () => {
    const order = { ...ORDERS.steel, items: { 10: { price: 0.1, received: 1, invoiced: 0 }, 20: { price: 0.2, received: 1, invoiced: 0 } } }
    expect(match(invoice('steel', 0, [line('10', 1, 0.1), line('20', 1, 0.2)]), order).decision).to.equal('post')
  })
})

describe('wait: an accountant has to decide', () => {
  it('waits when the price is more than 2 % higher, and names both prices', () => {
    const result = match(bearings(200, 4.3), ORDERS.bearings)
    expect(result.decision).to.equal('wait')
    expect(text(result)).to.match(/4\\.30/).and.to.match(/4\\.10/)
  })
  it('waits when more is invoiced than received, and names both quantities', () => {
    const result = match(bearings(250), ORDERS.bearings)
    expect(result.decision).to.equal('wait')
    expect(text(result)).to.match(/250/).and.to.match(/200/)
  })
  it('knows what other invoices have billed already', () => {
    expect(match(hoses(30), ORDERS.hoses).decision).to.equal('post')
    expect(match(hoses(40), ORDERS.hoses).decision).to.equal('wait')
  })
  it('waits when nothing has arrived', () => {
    const order = { ...ORDERS.bearings, items: { 10: { ...ORDERS.bearings.items[10], received: 0 } } }
    expect(match(bearings(), order).decision).to.equal('wait')
  })
  it('gives all reasons, not only the first one', () => expect(match(bearings(250, 4.3), ORDERS.bearings).reasons).to.have.length(2))
})

describe('review: the values cannot be right', () => {
  const review = (what, invoice, order) => it(what, () => {
    const result = match(invoice, order)
    expect(result.decision).to.equal('review')
    expect(text(result)).to.have.length.above(10)
  })
  review('the lines do not add up to the net amount', steel({ netAmount: 940, taxAmount: 59.6 }), ORDERS.steel)
  review('net amount and tax do not add up to the gross amount', steel({ grossAmount: 899.6 }), ORDERS.steel)
  review('quantity and price do not give the amount of the line', bearings(200, 4.1, { lines: [{ item: '10', quantity: 200, unitPrice: 1.4, amount: 820 }] }), ORDERS.bearings)
  review('the order does not exist', bearings(200, 4.1, { purchaseOrder: '4500009999' }), null)
  review('there is no order number', bearings(200, 4.1, { purchaseOrder: null }), null)
  review('the order belongs to another supplier', bearings(200, 4.1, { supplierNumber: '10300017' }), ORDERS.bearings)
  review('the order has no such item', bearings(200, 4.1, { lines: [line('30', 200, 4.1)] }), ORDERS.bearings)
  review('doubtful values come first, then the price', bearings(200, 4.3, { netAmount: 1 }), ORDERS.bearings)
})

describe('reject: the same invoice came before', () => {
  it('rejects it, and says where the first one is', () => {
    const result = match(bearings(), ORDERS.bearings, 'posted as 5105600201')
    expect(result.decision).to.equal('reject')
    expect(text(result)).to.include('5105600201')
  })
})
`,
    'test/service.test.js': `// The two services with a database in memory. SAP S/4HANA is played by srv/external and its practice data
const cds = require('@sap/cds')
const { GET, POST, expect, data } = cds.test(__dirname + '/..')

const docai = { auth: { username: 'docai' } }   // a program: SAP Document AI
const amira = { auth: { username: 'amira' } }   // a person: an accountant

const read = (documentId, invoice) => ({ documentId, extraction: { invoice } })   // the message of the extension workflow
const check = async (documentId, invoice) => (await POST('/odata/v4/document/check', read(documentId, invoice), docai)).data
const waiting = async () => (await POST('/odata/v4/payables/waiting', {}, amira)).data
const release = async (invoiceNumber, note) => (await POST('/odata/v4/payables/release', { invoiceNumber, note }, amira)).data
const S4 = '/odata/v4/api-supplierinvoice-process-srv'
const inS4 = async number => (await GET(\`\${S4}/A_SupplierInvoice?$filter=SupplierInvoiceIDByInvcgParty eq '\${number}' and ReverseDocument eq ''\`, docai)).data.value

const bearings = (price = 4.1, changes) => {
  const amount = Math.round(200 * price * 100) / 100
  return { supplierName: 'Nordic Bearings AB', supplierNumber: '10300022', invoiceNumber: '88107', invoiceDate: '2026-11-30', purchaseOrder: '4500004401', currency: 'EUR',
    netAmount: amount, taxAmount: 0, grossAmount: amount, lines: [{ item: '10', description: 'Ball bearing 6205', quantity: 200, unitPrice: price, amount }], ...changes }
}
const hoses = (quantity, taxAmount, changes) => ({ supplierName: 'Vela Hydraulics GmbH', supplierNumber: '10300052', invoiceNumber: '30502', invoiceDate: '2026-12-01', purchaseOrder: '4500004410', currency: 'EUR',
  netAmount: quantity * 24.5, taxAmount, grossAmount: quantity * 24.5 + taxAmount, lines: [{ item: '10', description: 'Hydraulic hose DN12', quantity, unitPrice: 24.5, amount: quantity * 24.5 }], ...changes })

beforeEach(data.reset)

describe('SAP Document AI asks', () => {
  it('posts an invoice that fits, with its order and the tax code', async () => {
    const answer = await check('d1', bearings())
    expect(answer).to.containSubset({ decision: 'posted', documentStatus: 'confirmed' })
    const [posted] = await inS4('88107')
    expect(posted).to.containSubset({ SupplierInvoice: answer.supplierInvoice, InvoicingParty: '10300022', CompanyCode: '1010', DocumentCurrency: 'EUR' })
    const { data } = await GET(\`\${S4}/A_SuplrInvcItemPurOrdRef?$filter=SupplierInvoice eq '\${answer.supplierInvoice}'\`, docai)
    expect(data.value).to.containSubset([{ PurchaseOrder: '4500004401', PurchaseOrderItem: '10', TaxCode: 'V0' }])
  })
  it('gives the same answer for the same document, and posts it only once', async () => {
    const first = await check('d1', bearings()), second = await check('d1', bearings())
    expect(second.decision).to.equal('posted')
    expect(second.supplierInvoice).to.equal(first.supplierInvoice)
    expect(await inS4('88107')).to.have.length(1)
  })
  it('rejects the same invoice in another document', async () => {
    const first = await check('d1', bearings()), copy = await check('d2', bearings())
    expect(copy).to.containSubset({ decision: 'rejected', documentStatus: 'rejected' })
    expect(copy.reason).to.include(first.supplierInvoice)
    expect(await inS4('88107')).to.have.length(1)
  })
  it('waits when the price is too high. The order has a price for 100 pieces', async () => {
    const answer = await check('d1', bearings(4.3))
    expect(answer).to.containSubset({ decision: 'waiting', documentStatus: 'confirmed' })
    expect(answer.reason).to.match(/4\\.30/).and.to.match(/4\\.10/)
    expect(await inS4('88107')).to.have.length(0)
  })
  it('rejects a copy also while the first one waits', async () => {
    await check('d1', bearings(4.3))
    expect((await check('d2', bearings(4.3))).decision).to.equal('rejected')
    expect((await waiting()).count).to.equal(1)
  })
  it('knows about goods that went back: 60 hoses arrived, 20 were returned, 10 are invoiced', async () => {
    expect((await check('d1', hoses(40, 186.2))).decision).to.equal('waiting')
    expect((await check('d2', hoses(30, 139.65, { invoiceNumber: '30503' }))).decision).to.equal('posted')
  })
  it('wants a review when the order number is wrong, and checks the corrected document again', async () => {
    const wrong = await check('d1', bearings(4.1, { purchaseOrder: '4500004407' }))
    expect(wrong).to.containSubset({ decision: 'review', documentStatus: 'reviewNeeded' })
    expect((await check('d1', bearings())).decision).to.equal('posted')
  })
})

describe('An accountant decides', () => {
  it('lists what waits, with the reason and the words of the supplier', async () => {
    await check('d1', bearings(4.3, { remark: 'New prices since November.' })); await check('d2', hoses(40, 186.2)); await check('d3', hoses(30, 139.65, { invoiceNumber: '30503' }))
    const { count, list } = await waiting()
    expect(count).to.equal(2)
    expect(list).to.include('88107').and.to.include('4.30').and.to.include('New prices since November.').and.to.include('30502')
  })
  it('releases an invoice only with a note', async () => {
    await check('d1', bearings(4.3))
    for (const note of [undefined, '', '  ']) expect((await release('88107', note)).ok).to.equal(false)
    expect(await inS4('88107')).to.have.length(0)
  })
  it('posts the released invoice, and keeps the person and the note', async () => {
    await check('d1', bearings(4.3))
    const answer = await release('88107', 'New price agreed with the buyer')
    const [posted] = await inS4('88107')
    expect(answer.ok).to.equal(true)
    expect(answer.supplierInvoice).to.equal(posted.SupplierInvoice)
    const { data } = await GET('/odata/v4/payables/Invoices', amira)
    expect(data.value).to.containSubset([{ invoiceNumber: '88107', status: 'posted', decidedBy: 'amira', note: 'New price agreed with the buyer' }])
    expect((await waiting()).count).to.equal(0)
  })
  it('says so when no such invoice waits', async () => {
    const answer = await release('99999', 'Please pay')
    expect(answer.ok).to.equal(false)
    expect(answer.message).to.include('99999')
  })
})

describe('Two doors', () => {
  it('stay closed without a user', async () => {
    await expect(POST('/odata/v4/document/check', read('d1', bearings()))).to.be.rejectedWith('401')
    await expect(POST('/odata/v4/payables/waiting', {})).to.be.rejectedWith('401')
  })
  it('the one for documents is for programs, not for people', async () => {
    await expect(POST('/odata/v4/document/check', read('d1', bearings()), amira)).to.be.rejectedWith('403')
  })
  it('the one for payables is for accountants, not for programs', async () => {
    await expect(POST('/odata/v4/payables/release', { invoiceNumber: '88107', note: 'Pay' }, docai)).to.be.rejectedWith('403')
  })
})
`
  };

  // the finished solution
  const DONE = {
    'srv/match.js': `/* The rules for supplier invoices. No database, no network: the same input always gives the same answer.
   Returns { decision: 'review' | 'reject' | 'wait' | 'post', reasons: [ whole sentences for a person ] } */
const TOLERANCE = 0.02                              // a price may be 2 % higher than in the order
const cents = n => Math.round(Number(n) * 100)      // 0.1 + 0.2 is not 0.3 for a computer, 10 + 20 is 30
const money = n => Number(n).toFixed(2)

module.exports = function match (invoice, order, earlier) {
  const { lines = [], purchaseOrder } = invoice

  // 1 were the values read correctly?
  const review = []
  for (const l of lines)
    if (cents(l.quantity * l.unitPrice) !== cents(l.amount))
      review.push(\`Item \${l.item}: \${l.quantity} times \${money(l.unitPrice)} is not \${money(l.amount)}.\`)
  if (cents(lines.reduce((sum, l) => sum + Number(l.amount), 0)) !== cents(invoice.netAmount))
    review.push('The lines do not add up to the net amount.')
  if (cents(invoice.netAmount) + cents(invoice.taxAmount) !== cents(invoice.grossAmount))
    review.push('Net amount and tax do not add up to the gross amount.')
  if (!purchaseOrder) review.push('The invoice has no order number.')
  else if (!order) review.push(\`Purchase order \${purchaseOrder} does not exist.\`)
  else {
    if (order.supplier !== invoice.supplierNumber)
      review.push(\`Purchase order \${purchaseOrder} belongs to supplier \${order.supplier}, not to \${invoice.supplierNumber}.\`)
    for (const l of lines)
      if (!order.items[l.item]) review.push(\`Purchase order \${purchaseOrder} has no item \${l.item}.\`)
  }
  if (review.length) return { decision: 'review', reasons: review }

  // 2 did it come before?
  if (earlier) return { decision: 'reject', reasons: [\`Invoice \${invoice.invoiceNumber} came before, it is \${earlier}.\`] }

  // 3 does it fit the order and the goods?
  const wait = []
  for (const l of lines) {
    const { price, received, invoiced } = order.items[l.item]
    if (l.unitPrice > price * (1 + TOLERANCE))
      wait.push(\`Item \${l.item}: the price is \${money(l.unitPrice)}, the order says \${money(price)}.\`)
    if (!received) wait.push(\`Item \${l.item}: nothing has arrived yet.\`)
    else if (l.quantity > received - invoiced)
      wait.push(\`Item \${l.item}: \${l.quantity} pieces are invoiced, but \${received} have arrived\` + (invoiced ? \` and \${invoiced} of them are invoiced already.\` : '.'))
  }
  return wait.length ? { decision: 'wait', reasons: wait } : { decision: 'post', reasons: [] }
}
`,
    'srv/s4.js': `// Everything that this app asks from SAP S/4HANA, or changes there
const cds = require('@sap/cds')
const purchasing = () => cds.connect.to('CE_PURCHASEORDER_0001')
const warehouse = () => cds.connect.to('API_MATERIAL_DOCUMENT_SRV')
const payables = () => cds.connect.to('API_SUPPLIERINVOICE_PROCESS_SRV')

// adds up a quantity for each item of an order
const perItem = (rows, quantity) => {
  const sum = {}
  for (const r of rows) sum[r.PurchaseOrderItem] = (sum[r.PurchaseOrderItem] || 0) + quantity(r)
  return sum
}

// S comes into the warehouse, H goes out again: goods that were sent back
const received = async id => {
  const s4 = await warehouse()
  const { A_MaterialDocumentItem } = s4.entities
  const rows = await s4.run(SELECT.from(A_MaterialDocumentItem).where({ PurchaseOrder: id, GoodsMovementRefDocType: 'B' }))
  return perItem(rows, r => (r.DebitCreditCode === 'H' ? -1 : 1) * r.QuantityInEntryUnit)
}

// what other invoices have billed, without the cancelled ones
const invoiced = async id => {
  const s4 = await payables()
  const { A_SupplierInvoice, A_SuplrInvcItemPurOrdRef } = s4.entities
  const rows = await s4.run(SELECT.from(A_SuplrInvcItemPurOrdRef).where({ PurchaseOrder: id }))
  if (!rows.length) return {}
  const numbers = rows.map(r => r.SupplierInvoice)
  const valid = await s4.run(SELECT.from(A_SupplierInvoice).where({ SupplierInvoice: { in: numbers }, ReverseDocument: '' }))
  return perItem(rows.filter(r => valid.some(v => v.SupplierInvoice === r.SupplierInvoice)), r => Number(r.QuantityInPurchaseOrderUnit))
}

// a purchase order as the rules want it, or null when it does not exist
exports.order = async id => {
  if (!id) return null
  const s4 = await purchasing()
  const { PurchaseOrder, PurchaseOrderItem } = s4.entities
  const head = await s4.run(SELECT.one.from(PurchaseOrder).where({ PurchaseOrder: id }))
  if (!head) return null
  const rows = await s4.run(SELECT.from(PurchaseOrderItem).where({ PurchaseOrder: id }))
  const came = await received(id), billed = await invoiced(id)
  const items = {}
  for (const r of rows) items[r.PurchaseOrderItem] = {
    price: r.NetPriceAmount / r.NetPriceQuantity,   // an order can hold the price for 100 pieces
    taxCode: r.TaxCode, unit: r.PurchaseOrderQuantityUnit,
    received: came[r.PurchaseOrderItem] || 0, invoiced: billed[r.PurchaseOrderItem] || 0
  }
  return { id, supplier: head.Supplier, companyCode: head.CompanyCode, items }
}

// the number of an invoice that this supplier has sent before, if it is posted and not cancelled
exports.posted = async (supplier, invoiceNumber) => {
  const s4 = await payables()
  const { A_SupplierInvoice } = s4.entities
  const found = await s4.run(SELECT.one.from(A_SupplierInvoice)
    .where({ InvoicingParty: supplier, SupplierInvoiceIDByInvcgParty: invoiceNumber, ReverseDocument: '' }))
  return found ? found.SupplierInvoice : null
}

// posts an invoice with reference to its order, and returns the new number
exports.post = async (invoice, order) => {
  const s4 = await payables()
  const { A_SupplierInvoice } = s4.entities
  const created = await s4.run(INSERT.into(A_SupplierInvoice).entries({
    CompanyCode: order.companyCode,
    DocumentDate: invoice.invoiceDate,
    PostingDate: new Date().toISOString().slice(0, 10),
    SupplierInvoiceIDByInvcgParty: invoice.invoiceNumber,
    InvoicingParty: order.supplier,
    DocumentCurrency: invoice.currency,
    InvoiceGrossAmount: invoice.grossAmount,
    TaxIsCalculatedAutomatically: true,
    to_SuplrInvcItemPurOrdRef: invoice.lines.map((l, i) => ({
      SupplierInvoiceItem: String(i + 1),
      PurchaseOrder: order.id,
      PurchaseOrderItem: l.item,
      TaxCode: order.items[l.item].taxCode,
      DocumentCurrency: invoice.currency,
      SupplierInvoiceItemAmount: l.amount,
      PurchaseOrderQuantityUnit: order.items[l.item].unit,
      QuantityInPurchaseOrderUnit: l.quantity
    }))
  }))
  return created.SupplierInvoice
}
`,
    'srv/document-service.js': `const cds = require('@sap/cds')
const match = require('./match')
const s4 = require('./s4')

const STATUS = { post: 'posted', wait: 'waiting', review: 'review', reject: 'rejected' }
const DOCUMENT = { posted: 'confirmed', waiting: 'confirmed', review: 'reviewNeeded', rejected: 'rejected' }
const answer = row => ({ decision: row.status, documentStatus: DOCUMENT[row.status], reason: row.reason || '', supplierInvoice: row.supplierInvoice || '' })

module.exports = class DocumentService extends cds.ApplicationService {
  init () {
    const { Invoices } = cds.entities('payables')

    this.on('check', async req => {
      const { documentId, extraction: { invoice } } = req.data

      // the same document again, for example after a timeout: posted stays posted
      const before = await SELECT.one.from(Invoices).where({ documentId })
      if (before && before.status === 'posted') return answer(before)

      const order = await s4.order(invoice.purchaseOrder)
      const earlier = order && await cameBefore(order.supplier, invoice.invoiceNumber, documentId)
      const { decision, reasons } = match(invoice, order, earlier)

      const row = {
        documentId, supplier: order ? order.supplier : invoice.supplierNumber, supplierName: invoice.supplierName,
        invoiceNumber: invoice.invoiceNumber, invoiceDate: invoice.invoiceDate, purchaseOrder: invoice.purchaseOrder,
        grossAmount: invoice.grossAmount, currency: invoice.currency, remark: invoice.remark,
        status: STATUS[decision], reason: reasons.join(' '), decidedBy: 'rules', data: JSON.stringify(invoice)
      }
      if (decision === 'post') row.supplierInvoice = await s4.post(invoice, order)
      await UPSERT.into(Invoices).entries(row)
      return answer(row)
    })

    // is the invoice posted, or does another document with it still wait?
    const cameBefore = async (supplier, invoiceNumber, documentId) => {
      const number = await s4.posted(supplier, invoiceNumber)
      if (number) return \`posted as \${number}\`
      const twin = await SELECT.one.from(Invoices).where({ supplier, invoiceNumber, status: 'waiting', documentId: { '!=': documentId } })
      return twin ? 'waiting' : ''
    }

    return super.init()
  }
}
`,
    'srv/payables-service.js': `const cds = require('@sap/cds')
const s4 = require('./s4')

module.exports = class PayablesService extends cds.ApplicationService {
  init () {
    const { Invoices } = cds.entities('payables')

    // a short text instead of a table, because a language model will read it
    this.on('waiting', async () => {
      const rows = await SELECT.from(Invoices).where({ status: 'waiting' }).orderBy('createdAt')
      const list = rows.map(r => \`\${r.invoiceNumber} of \${r.supplierName}, \${Number(r.grossAmount).toFixed(2)} \${r.currency}: \${r.reason}\` +
        (r.remark ? \` The supplier writes: "\${r.remark}"\` : ''))
      return { count: rows.length, list: list.join('\\n') }
    })

    // an accountant decides
    this.on('release', async req => {
      const { invoiceNumber, note } = req.data
      const no = message => ({ ok: false, message, supplierInvoice: '' })
      const row = await SELECT.one.from(Invoices).where({ invoiceNumber, status: 'waiting' })
      if (!row) return no(\`No invoice \${invoiceNumber} is waiting.\`)
      if (!note || !note.trim()) return no('Say in the note why this invoice may be paid.')

      const invoice = JSON.parse(row.data)
      const supplierInvoice = await s4.post(invoice, await s4.order(invoice.purchaseOrder))
      await UPDATE(Invoices).with({ status: 'posted', supplierInvoice, decidedBy: req.user.id, note }).where({ documentId: row.documentId })
      return { ok: true, message: \`Invoice \${invoiceNumber} is posted as \${supplierInvoice}.\`, supplierInvoice }
    })

    return super.init()
  }
}
`,
    'srv/server.js': `const cds = require('@sap/cds')

// SAP Document AI wants a CSRF token before it sends something. Such a token protects people in a browser.
// Here a program calls with a token of its own, so every value will do
cds.on('bootstrap', app => app.head('/csrf-token', (req, res) => {
  res.set('x-csrf-token', 'not-needed').status(200).end()
}))

module.exports = cds.server
`,
    'srv/document-service.cds': `// The door for SAP Document AI: one document at a time
@requires: 'system-user'
service DocumentService {
  action check (documentId : String(36), extraction : Extraction) returns CheckResult;
}

// what SAP Document AI has read: its schema has one group, invoice, with the table lines in it
type Extraction {
  invoice : InvoiceData;
}

type InvoiceData {
  supplierName   : String;
  supplierNumber : String;
  invoiceNumber  : String;
  invoiceDate    : Date;
  purchaseOrder  : String;
  currency       : String;
  netAmount      : Decimal;
  taxAmount      : Decimal;
  grossAmount    : Decimal;
  bankAccount    : String;
  remark         : String;
  lines          : many InvoiceLine;
}

type InvoiceLine {
  item        : String;
  description : String;
  quantity    : Decimal;
  unitPrice   : Decimal;
  amount      : Decimal;
}

type CheckResult {
  decision        : String;  // posted, waiting, review or rejected
  documentStatus  : String;  // confirmed, reviewNeeded or rejected
  reason          : String;  // whole sentences, empty when there is nothing to say
  supplierInvoice : String;  // the number in SAP S/4HANA
}
`,
    'srv/payables-service.cds': `using { payables } from '../db/schema';

// The door for accountants, and for Joule when it works for them
@requires: 'Accountant'
service PayablesService {
  @readonly entity Invoices as projection on payables.Invoices excluding { data };

  action waiting () returns WaitingInvoices;
  action release (invoiceNumber : String, note : String) returns ReleaseResult;
}

type WaitingInvoices {
  count : Integer;
  list  : String;            // one line for each invoice
}

type ReleaseResult {
  ok              : Boolean;
  message         : String;  // a whole sentence for the person
  supplierInvoice : String;
}
`
  };

  // the tests and the practice data for the rule of the last step
  const BANK = {
    'srv/external/data/API_BUSINESS_PARTNER-A_BusinessPartnerBank.csv': `BusinessPartner;BankIdentification;BankCountryKey;BankName;IBAN
10300017;0001;DE;Practice Bank Ruhr;DE00350500000103000170
10300022;0001;SE;Practice Bank Sweden;SE0050000000010300022000
10300052;0001;DE;Practice Bank Hessen;DE00520500000103000520
10300052;0002;DE;Practice Bank Kassel;DE00520200000103000777
`,
    'test/bank.test.js': `// The new rule: an invoice wants the money on a bank account that is not in the master data
const cds = require('@sap/cds')
const { POST, expect, data } = cds.test(__dirname + '/..')

const docai = { auth: { username: 'docai' } }
const check = async (documentId, invoice) => (await POST('/odata/v4/document/check', { documentId, extraction: { invoice } }, docai)).data

const bearings = (bankAccount, price = 4.1) => {
  const amount = Math.round(200 * price * 100) / 100
  return { supplierName: 'Nordic Bearings AB', supplierNumber: '10300022', invoiceNumber: '88107', invoiceDate: '2026-11-30', purchaseOrder: '4500004401', currency: 'EUR', bankAccount,
    netAmount: amount, taxAmount: 0, grossAmount: amount, lines: [{ item: '10', description: 'Ball bearing 6205', quantity: 200, unitPrice: price, amount }] }
}
const hoses = bankAccount => ({ supplierName: 'Vela Hydraulics GmbH', supplierNumber: '10300052', invoiceNumber: '30503', invoiceDate: '2026-12-01', purchaseOrder: '4500004410', currency: 'EUR', bankAccount,
  netAmount: 735, taxAmount: 139.65, grossAmount: 874.65, lines: [{ item: '10', description: 'Hydraulic hose DN12', quantity: 30, unitPrice: 24.5, amount: 735 }] })

beforeEach(data.reset)

describe('The bank account on the invoice', () => {
  it('is the one that we know: posted', async () => {
    expect((await check('d1', bearings('SE0050000000010300022000'))).decision).to.equal('posted')
  })
  it('is another one: an accountant has to decide, and the reason names it', async () => {
    const answer = await check('d1', bearings('SE0070000000044300019900'))
    expect(answer).to.containSubset({ decision: 'waiting', documentStatus: 'confirmed' })
    expect(answer.reason).to.include('SE0070000000044300019900')
  })
  it('can be each of the accounts of a supplier', async () => {
    expect((await check('d1', hoses('DE00520200000103000777'))).decision).to.equal('posted')
  })
  it('can be printed with spaces', async () => {
    expect((await check('d1', bearings('SE00 5000 0000 0103 0002 2000'))).decision).to.equal('posted')
  })
  it('is not on the invoice: the master data counts, posted', async () => {
    expect((await check('d1', bearings(''))).decision).to.equal('posted')
    expect((await check('d2', hoses(null))).decision).to.equal('posted')
  })
  it('is one more reason, the others stay', async () => {
    const { reason } = await check('d1', bearings('SE0070000000044300019900', 4.3))
    expect(reason).to.include('4.30').and.to.include('SE0070000000044300019900')
  })
})
`
  };

  /* ---------- the rule for bank accounts, on top of the finished solution ---------- */
  const ACCOUNTS = `// the bank accounts in the master data. Here a supplier and its business partner have the same number
const accounts = async supplier => {
  const s4 = await cds.connect.to('API_BUSINESS_PARTNER')
  const { A_BusinessPartnerBank } = s4.entities
  const rows = await s4.run(SELECT.from(A_BusinessPartnerBank).where({ BusinessPartner: supplier }))
  return rows.map(r => r.IBAN)
}
`;
  const ACCOUNTS_OF = `bankAccounts: await accounts(head.Supplier)`;
  const RULE = `  const account = String(invoice.bankAccount || '').replace(/\\s/g, '')
  if (account && order.bankAccounts && !order.bankAccounts.includes(account))
    wait.push(\`The bank account \${account} is not in our master data. Call the supplier under a number that we know already.\`)
`;
  // one exact place for each part: a file that was changed by hand stays as it is
  const put = (text, at, part) => (text.split(at).length === 2 ? text.replace(at, () => part) : text);
  const withBank = f => Object.assign({}, f, {
    'srv/s4.js': put(put(f['srv/s4.js'], '// a purchase order as the rules want it', ACCOUNTS + '\n// a purchase order as the rules want it'), 'companyCode: head.CompanyCode, items }', `companyCode: head.CompanyCode, items, ${ACCOUNTS_OF} }`),
    'srv/match.js': put(f['srv/match.js'], '  const wait = []\n', '  const wait = []\n' + RULE) });

  PR.C3F = { START, DONE, BANK, ACCOUNTS, ACCOUNTS_OF, RULE, withBank };
})();
