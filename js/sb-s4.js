/* Practice backend for Joule skills and agents: a small SAP S/4HANA Cloud and SAP SuccessFactors with their own data.
   Action projects created from the practice destinations (S4H_*, SFSF_TIME_OFF) or from the APIs added here answer from
   this data, so a skill gets real "not found", zero stock, overdue items and newly created purchase requisitions.
   API and field names follow SAP Business Accelerator Hub (API_BUSINESS_PARTNER, API_SALES_ORDER_SRV, API_MATERIAL_STOCK_SRV,
   API_PURCHASEREQ_PROCESS_SRV, API_PRODUCTION_ORDER_2_SRV, API_MAINTENANCEORDER, API_OPLACCTGDOCITEMCUBE_SRV and the
   SuccessFactors Time Off entity EmpTimeAccountBalance). Simplifications are listed in GUESSES.md. */
'use strict';
(function () {
  if (!window.SB || !SB.ACT_SPECS) return;
  const SPECS = SB.ACT_SPECS;
  const F = (k, t = 'string', l) => ({ key: k, type: t, label: l || k });

  /* ---------- more fields on the two existing APIs, and the new APIs ---------- */
  const addF = (set, list) => list.forEach(f => { if (!set.fields.some(x => x.key === f.key)) set.fields.push(f); });
  addF(SPECS.so.sets.A_SalesOrder, [F('RequestedDeliveryDate', 'date'), F('OverallDeliveryStatus'), F('OverallTotalDeliveryStatus'), F('OverallBillingStatus')]);
  SPECS.bp.sets.A_BusinessPartnerRole = { key: 'BusinessPartnerRole', desc: 'business partner roles', fields: [F('BusinessPartner'), F('BusinessPartnerRole'), F('ValidFrom', 'date')] };
  Object.assign(SPECS, {
    stock: { title: 'API_MATERIAL_STOCK_SRV', practice: true, sets: {
      A_MatlStkInAcctMod: { key: 'Material', desc: 'material stock per plant and storage location', fields: [F('Material'), F('Plant'), F('StorageLocation'), F('InventoryStockType'), F('MatlWrhsStkQtyInMatlBaseUnit', 'number'), F('MaterialBaseUnit')] } } },
    pr: { title: 'API_PURCHASEREQ_PROCESS_SRV', practice: true, sets: {
      A_PurchaseRequisitionHeader: { key: 'PurchaseRequisition', desc: 'purchase requisitions', fields: [F('PurchaseRequisition'), F('PurchaseRequisitionType'), F('Material'), F('RequestedQuantity', 'number'), F('BaseUnit'), F('Plant'), F('DeliveryDate', 'date'), F('PurchasingGroup'), F('CreatedByUser')], nav: ['to_PurchaseReqnItem'] } } },
    prod: { title: 'API_PRODUCTION_ORDER_2_SRV', practice: true, sets: {
      A_ProductionOrder_2: { key: 'ManufacturingOrder', desc: 'production orders', fields: [F('ManufacturingOrder'), F('ManufacturingOrderType'), F('Material'), F('ProductionPlant'), F('OrderIsReleased', 'boolean'), F('OrderIsTechnicallyCompleted', 'boolean'), F('MfgOrderPlannedStartDate', 'date'), F('MfgOrderPlannedEndDate', 'date'), F('MfgOrderPlannedTotalQty', 'number'), F('MfgOrderConfirmedYieldQty', 'number'), F('ProductionUnit')] } } },
    mo: { title: 'API_MAINTENANCEORDER', practice: true, sets: {
      MaintenanceOrder: { key: 'MaintenanceOrder', desc: 'maintenance orders', fields: [F('MaintenanceOrder'), F('MaintenanceOrderDesc'), F('MaintenanceOrderType'), F('MaintenancePlanningPlant'), F('MaintOrdBasicStartDate', 'date'), F('TechnicalObject')], nav: ['to_MaintenanceOrderComponent'] },
      MaintenanceOrderComponent: { key: 'Reservation', desc: 'components of maintenance orders', fields: [F('MaintenanceOrder'), F('Reservation'), F('Material'), F('Plant'), F('RequirementQuantityInBaseUnit', 'number'), F('BaseUnit')] } } },
    ap: { title: 'API_OPLACCTGDOCITEMCUBE_SRV', practice: true, sets: {
      A_OperationalAcctgDocItemCube: { key: 'AccountingDocument', desc: 'operational journal entry items (analytical cube; measures are summed for the fields in $select)', fields: [F('CompanyCode'), F('AccountingDocument'), F('Supplier'), F('SupplierName'), F('AmountInCompanyCodeCurrency', 'number'), F('CompanyCodeCurrency'), F('NetDueDate', 'date'), F('NetDueArrearsDays', 'number')] } } },
    sfto: { title: 'SuccessFactors Time Off (EmpTimeAccountBalance)', practice: true, sets: {
      EmpTimeAccountBalance: { key: 'userId', desc: 'time account balances of employees', fields: [F('userId'), F('timeAccount'), F('timeAccountType'), F('balance', 'number'), F('timeUnit'), F('asOfAccountingPeriodEnd', 'date')] } } },
  });
  SB.ACT_HUB['SAP S/4HANA Cloud Public Edition'].push(['Material Stock (A2X)', 'API_MATERIAL_STOCK_SRV', 'stock'], ['Purchase Requisition (A2X)', 'API_PURCHASEREQ_PROCESS_SRV', 'pr'], ['Production Order (A2X)', 'API_PRODUCTION_ORDER_2_SRV', 'prod'], ['Maintenance Order (A2X)', 'API_MAINTENANCEORDER', 'mo'], ['Operational Journal Entry Item (A2X)', 'API_OPLACCTGDOCITEMCUBE_SRV', 'ap']);
  SB.ACT_HUB['SAP SuccessFactors'] = [['Time Off', 'EmpTimeAccountBalance', 'sfto']];
  const ucl = SB.ACT_UCL.find(x => /S\/4HANA/.test(x.type)); if (ucl) ucl.apis.push(['Material Stock (A2X)', 'stock'], ['Purchase Requisition (A2X)', 'pr'], ['Production Order (A2X)', 'prod'], ['Maintenance Order (A2X)', 'mo'], ['Operational Journal Entry Item (A2X)', 'ap']);
  const sf = SB.ACT_UCL.find(x => /SuccessFactors/.test(x.type)); if (sf) sf.apis.push(['Time Off', 'sfto']);

  /* ---------- practice destinations (BTP cockpit of Build-Dev and SAP Build Control Tower) ---------- */
  const HOST = 'https://my-practice-s4h.example.com/sap/opu/odata/sap/';
  const DESTS = [['S4H_BUSINESS_PARTNER', 'API_BUSINESS_PARTNER'], ['S4H_SALES_ORDER', 'API_SALES_ORDER_SRV'], ['S4H_MATERIAL_STOCK', 'API_MATERIAL_STOCK_SRV'], ['S4H_PURCHASE_REQUISITION', 'API_PURCHASEREQ_PROCESS_SRV'],
    ['S4H_PRODUCTION_ORDER', 'API_PRODUCTION_ORDER_2_SRV'], ['S4H_MAINTENANCE_ORDER', 'API_MAINTENANCEORDER'], ['S4H_AP_OPEN_ITEMS', 'API_OPLACCTGDOCITEMCUBE_SRV']];
  const S4D = SB.S4_DESTS = DESTS.map(d => d[0]).concat(['SFSF_TIME_OFF']);
  const URLSPEC = [[/API_MATERIAL_STOCK_SRV/i, 'stock'], [/API_PURCHASEREQ_PROCESS_SRV/i, 'pr'], [/API_PRODUCTION_ORDER_2_SRV/i, 'prod'], [/API_MAINTENANCEORDER/i, 'mo'], [/API_OPLACCTGDOCITEMCUBE_SRV/i, 'ap'], [/successfactors|sfsf|\/odata\/v2\/?$/i, 'sfto']];
  SB.s4Spec = u => { const m = URLSPEC.find(([re]) => re.test(u || '')); return m ? m[1] : null; };
  SB.s4Ensure = () => {
    const sa = typeof Cockpit !== 'undefined' && Cockpit.SA('sa-build'); const b = S.build; if (!sa || !b) return false; let ch = false;
    const prop = [{ k: 'sap.applicationdevelopment.actions.enabled', v: 'true' }, { k: 'sap.processautomation.enabled', v: 'true' }, { k: 'URL.headers.Accept', v: 'application/json' }];
    DESTS.forEach(([n, svc]) => { if (!sa.dests.some(d => d.name === n)) { sa.dests.push({ name: n, type: 'HTTP', url: HOST + svc, proxy: 'Internet', auth: 'BasicAuthentication', user: 'PRACTICE_COMM_USER', desc: `Practice S/4HANA Cloud: ${svc}`, props: prop.map(x => Object.assign({}, x)) }); ch = true; } });
    if (!sa.dests.some(d => d.name === 'SFSF_TIME_OFF')) { sa.dests.push({ name: 'SFSF_TIME_OFF', type: 'HTTP', url: 'https://api-practice.successfactors.example.com/odata/v2', proxy: 'Internet', auth: 'OAuth2SAMLBearerAssertion', desc: 'Practice SAP SuccessFactors (Time Off); passes the signed-in user', props: prop.map(x => Object.assign({}, x)) }); ch = true; }
    if (!sa.dests.some(d => d.name === 'SUPPLIER_LEAD_TIMES_MCP')) { sa.dests.push({ name: 'SUPPLIER_LEAD_TIMES_MCP', type: 'HTTP', url: 'https://lead-times-mcp.example.com/api', proxy: 'Internet', auth: 'NoAuthentication', desc: 'Practice MCP server (not SAP): supplier lead times and prices', props: [{ k: 'sap-joule-studio-mcp-server', v: 'true' }] }); ch = true; }
    if (!sa.dests.some(d => d.name === 'cap-mcp-convert-currency')) { sa.dests.push({ name: 'cap-mcp-convert-currency', type: 'HTTP', url: 'https://cap-mcp-convert-currency.cfapps.eu10.hana.ondemand.com/mcp-server', proxy: 'Internet', auth: 'NoAuthentication', desc: 'CAP MCP server for currency conversion (prepared for the Joule Studio CodeJam)', props: [{ k: 'sap-joule-studio-mcp-server', v: 'true' }] }); ch = true; }
    if (!sa.dests.some(d => d.name === 'AICORE_DOC_GROUNDING')) { sa.dests.push({ name: 'AICORE_DOC_GROUNDING', type: 'HTTP', url: 'https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com/v2', proxy: 'Internet', auth: 'OAuth2ClientCredentials', desc: 'SAP AI Core for Joule document grounding', props: [{ k: 'sap-joule-studio-document-grounding-ai-core', v: 'true' }] }); ch = true; }
    if (!sa.dests.some(d => d.name === 'POLICY_DOCS_S3')) { sa.dests.push({ name: 'POLICY_DOCS_S3', type: 'HTTP', url: 'https://s3.eu-central-1.amazonaws.com/acme-hr-policies', proxy: 'Internet', auth: 'NoAuthentication', desc: 'Company policies (leave, travel and expenses, code of conduct)', props: [{ k: 'sap-joule-studio-document-grounding-object-store', v: 'true' }] }); ch = true; }
    b.dests = b.dests || [];
    S4D.concat(['SUPPLIER_LEAD_TIMES_MCP', 'cap-mcp-convert-currency']).forEach(n => { if (!b.dests.some(d => (d.name || d) === n)) { b.dests.push({ name: n, envs: ['All Environments'] }); ch = true; } });
    b.s4 = b.s4 || { prs: [], seq: 10000000 };
    return ch;
  };

  /* ---------- the data ---------- */
  const D = SB.S4 = {
    bp: [
      { BusinessPartner: '10100001', BusinessPartnerFullName: 'Acme Retail GmbH', BusinessPartnerCategory: '2', FirstName: '', LastName: '', CreationDate: '2023-04-11', roles: ['FLCU01', 'FLCU00'], addr: ['Friedrichstrasse 120', '10117', 'Berlin', 'DE'] },
      { BusinessPartner: '10100002', BusinessPartnerFullName: 'Bright Tools Inc.', BusinessPartnerCategory: '2', FirstName: '', LastName: '', CreationDate: '2024-01-22', roles: ['FLCU01'], addr: ['233 South Wacker Drive', '60606', 'Chicago', 'US'] },
      { BusinessPartner: '17300001', BusinessPartnerFullName: 'Nordic Steel AB', BusinessPartnerCategory: '2', FirstName: '', LastName: '', CreationDate: '2022-09-05', roles: ['FLVN01', 'FLVN00'], addr: ['Kungsgatan 44', '11135', 'Stockholm', 'SE'] },
      { BusinessPartner: '17300002', BusinessPartnerFullName: 'Delta Components Ltd', BusinessPartnerCategory: '2', FirstName: '', LastName: '', CreationDate: '2023-02-14', roles: ['FLVN01'], addr: ['12 Deansgate', 'M3 2BW', 'Manchester', 'GB'] },
      { BusinessPartner: '17300003', BusinessPartnerFullName: 'Pacific Plastics Co.', BusinessPartnerCategory: '2', FirstName: '', LastName: '', CreationDate: '2024-06-30', roles: ['FLVN01'], addr: ['3-1 Umeda', '530-0001', 'Osaka', 'JP'] },
      { BusinessPartner: '10300001', BusinessPartnerFullName: 'Maria Lopez', BusinessPartnerCategory: '1', FirstName: 'Maria', LastName: 'Lopez', CreationDate: '2025-03-01', roles: ['FLCU01'], addr: ['Calle de Alcala 50', '28014', 'Madrid', 'ES'] },
    ],
    so: [
      { SalesOrder: '12345', SalesOrderType: 'OR', SoldToParty: '10100001', TotalNetAmount: 18450, TransactionCurrency: 'EUR', OverallSDProcessStatus: 'B', RequestedDeliveryDate: '2026-12-20', OverallDeliveryStatus: 'B', OverallTotalDeliveryStatus: 'B', OverallBillingStatus: 'A',
        items: [['10', 'M-1001', 40, 9200], ['20', 'M-5005', 25, 9250]] },
      { SalesOrder: '12346', SalesOrderType: 'OR', SoldToParty: '10100002', TotalNetAmount: 4320, TransactionCurrency: 'USD', OverallSDProcessStatus: 'C', RequestedDeliveryDate: '2026-11-28', OverallDeliveryStatus: 'C', OverallTotalDeliveryStatus: 'C', OverallBillingStatus: 'C', items: [['10', 'M-2002', 12, 4320]] },
      { SalesOrder: '12347', SalesOrderType: 'OR', SoldToParty: '10300001', TotalNetAmount: 760, TransactionCurrency: 'EUR', OverallSDProcessStatus: 'A', RequestedDeliveryDate: '2027-01-15', OverallDeliveryStatus: 'A', OverallTotalDeliveryStatus: 'A', OverallBillingStatus: 'A', items: [['10', 'M-3003', 8, 760]] },
    ],
    stock: [['M-1001', '1010', '101A', 340, 'PC'], ['M-1001', '1710', '171A', 80, 'PC'], ['M-2002', '1010', '101A', 0, 'PC'], ['M-2002', '1710', '171A', 25, 'PC'], ['M-3003', '1010', '101A', 35, 'PC'], ['M-4004', '1010', '101B', 12, 'EA'], ['M-5005', '1010', '101A', 200, 'PC']],
    mat: { 'M-1001': 'Hex bolt M8 x 40', 'M-2002': 'Drive belt 1200 mm', 'M-3003': 'Hydraulic filter', 'M-4004': 'Conveyor bearing 6205', 'M-5005': 'Gear unit GU-20' },
    prod: [
      { ManufacturingOrder: '60001234', ManufacturingOrderType: 'YBM1', Material: 'M-5005', ProductionPlant: '1010', OrderIsReleased: true, OrderIsTechnicallyCompleted: false, MfgOrderPlannedStartDate: '2026-12-08', MfgOrderPlannedEndDate: '2026-12-18', MfgOrderPlannedTotalQty: 500, MfgOrderConfirmedYieldQty: 320, ProductionUnit: 'PC' },
      { ManufacturingOrder: '60001235', ManufacturingOrderType: 'YBM1', Material: 'M-1001', ProductionPlant: '1010', OrderIsReleased: false, OrderIsTechnicallyCompleted: false, MfgOrderPlannedStartDate: '2026-12-21', MfgOrderPlannedEndDate: '2026-12-23', MfgOrderPlannedTotalQty: 2000, MfgOrderConfirmedYieldQty: 0, ProductionUnit: 'PC' },
      { ManufacturingOrder: '60001236', ManufacturingOrderType: 'YBM1', Material: 'M-3003', ProductionPlant: '1710', OrderIsReleased: true, OrderIsTechnicallyCompleted: true, MfgOrderPlannedStartDate: '2026-11-24', MfgOrderPlannedEndDate: '2026-11-27', MfgOrderPlannedTotalQty: 150, MfgOrderConfirmedYieldQty: 150, ProductionUnit: 'PC' },
    ],
    mo: [
      { MaintenanceOrder: '4000123', MaintenanceOrderDesc: 'Replace bearing on conveyor CV-07', MaintenanceOrderType: 'YA01', MaintenancePlanningPlant: '1010', MaintOrdBasicStartDate: '2026-12-16', TechnicalObject: 'CV-07', comps: [['0000501', 'M-4004', 20, 'EA']] },
      { MaintenanceOrder: '4000124', MaintenanceOrderDesc: 'Overhaul packaging line PL-2', MaintenanceOrderType: 'YA02', MaintenancePlanningPlant: '1010', MaintOrdBasicStartDate: '2026-12-19', TechnicalObject: 'PL-2', comps: [['0000502', 'M-4004', 6, 'EA'], ['0000503', 'M-2002', 4, 'PC']] },
      { MaintenanceOrder: '4000125', MaintenanceOrderDesc: 'Inspect pump P-12', MaintenanceOrderType: 'YA01', MaintenancePlanningPlant: '1010', MaintOrdBasicStartDate: '2026-12-15', TechnicalObject: 'P-12', comps: [['0000504', 'M-1001', 10, 'PC']] },
    ],
    // supplier, name, document, amount, due date, days past due (negative: not yet due)
    ap: [['17300001', 'Nordic Steel AB', '5100000101', 6400, '2026-10-28', 47], ['17300001', 'Nordic Steel AB', '5100000102', 4850, '2026-11-14', 30], ['17300001', 'Nordic Steel AB', '5100000103', 3000, '2026-12-01', 13], ['17300001', 'Nordic Steel AB', '5100000104', 2200, '2026-12-30', -16],
      ['17300002', 'Delta Components Ltd', '5100000201', 2300, '2026-11-30', 14], ['17300002', 'Delta Components Ltd', '5100000202', 1800, '2027-01-10', -27],
      ['17300003', 'Pacific Plastics Co.', '5100000301', 5600, '2026-11-20', 24], ['17300003', 'Pacific Plastics Co.', '5100000302', 3300, '2026-12-05', 9]],
    // MCP server: lead times and prices from outside SAP
    lead: { 'M-1001': ['Fastenal Europe', 5, 0.42], 'M-2002': ['Gates Distribution', 12, 38.5], 'M-3003': ['FilterTech', 9, 64], 'M-4004': ['SKF Direct', 14, 27.8], 'M-5005': ['Gearworks Ltd', 28, 410] },
  };
  const iso = d => d;
  /* ---------- OData $filter: Field eq 'x' and Field gt 3 (and only) ---------- */
  function filt(rows, f) {
    if (!f) return rows; const parts = String(f).split(/\s+and\s+/i); const conds = [];
    for (const p of parts) { const m = /^\s*\(?\s*(\w+)\s+(eq|ne|gt|ge|lt|le)\s+(?:'([^']*)'|(-?[\d.]+)|(true|false)|datetime'([^']*)')\s*\)?\s*$/i.exec(p); if (!m) return { err: `Invalid filter expression: ${p.trim()}` };
      conds.push({ k: m[1], op: m[2].toLowerCase(), v: m[3] !== undefined ? m[3] : m[4] !== undefined ? +m[4] : m[5] !== undefined ? m[5] === 'true' : m[6] }); }
    return rows.filter(r => conds.every(c => { const x = r[c.k]; if (x === undefined) return false; const a = typeof c.v === 'number' ? +x : String(x).toLowerCase(); const b = typeof c.v === 'number' ? c.v : String(c.v).toLowerCase();
      return { eq: a === b, ne: a !== b, gt: a > b, ge: a >= b, lt: a < b, le: a <= b }[c.op]; }));
  }
  const rowsOf = (spec, set) => {
    const me = (S.me && S.me.email) || 'learner@example.com';
    if (spec === 'bp' && set === 'A_BusinessPartner') return D.bp.map(r => { const o = Object.assign({}, r); delete o.roles; delete o.addr; return o; });
    if (spec === 'bp' && set === 'A_BusinessPartnerAddress') return D.bp.map((r, i) => ({ BusinessPartner: r.BusinessPartner, AddressID: String(28000 + i), StreetName: r.addr[0], PostalCode: r.addr[1], CityName: r.addr[2], Country: r.addr[3] }));
    if (spec === 'bp' && set === 'A_BusinessPartnerRole') return D.bp.flatMap(r => r.roles.map(x => ({ BusinessPartner: r.BusinessPartner, BusinessPartnerRole: x, ValidFrom: r.CreationDate })));
    if (spec === 'bp' && set === 'A_BusinessPartnerBank') return D.bp.filter(r => r.BusinessPartnerCategory === '2').map(r => ({ BusinessPartner: r.BusinessPartner, BankIdentification: '0001', BankCountryKey: r.addr[3], BankName: `${r.addr[2]} Commercial Bank`, IBAN: `${r.addr[3]}89370400440532013000` }));
    if (spec === 'so' && set === 'A_SalesOrder') return D.so.map(r => { const o = Object.assign({}, r); delete o.items; return o; });
    if (spec === 'so' && set === 'A_SalesOrderItem') return D.so.flatMap(r => r.items.map(([i, m, q, n]) => ({ SalesOrder: r.SalesOrder, SalesOrderItem: i, Material: m, RequestedQuantity: q, NetAmount: n })));
    if (spec === 'stock') return D.stock.map(([m, p, l, q, u]) => ({ Material: m, Plant: p, StorageLocation: l, InventoryStockType: '01', MatlWrhsStkQtyInMatlBaseUnit: q, MaterialBaseUnit: u }));
    if (spec === 'pr') return ((S.build.s4 || {}).prs || []).slice();
    if (spec === 'prod') return D.prod.map(r => Object.assign({}, r));
    if (spec === 'mo' && set === 'MaintenanceOrder') return D.mo.map(r => { const o = Object.assign({}, r); delete o.comps; return o; });
    if (spec === 'mo' && set === 'MaintenanceOrderComponent') return D.mo.flatMap(r => r.comps.map(([res, m, q, u]) => ({ MaintenanceOrder: r.MaintenanceOrder, Reservation: res, Material: m, Plant: r.MaintenancePlanningPlant, RequirementQuantityInBaseUnit: q, BaseUnit: u })));
    if (spec === 'ap') return D.ap.map(([s, n, d, a, due, days]) => ({ CompanyCode: '1010', AccountingDocument: d, Supplier: s, SupplierName: n, AmountInCompanyCodeCurrency: a, CompanyCodeCurrency: 'EUR', NetDueDate: iso(due), NetDueArrearsDays: days }));
    if (SB.PB_ROWS && SB.PB_ROWS[spec]) return SB.PB_ROWS[spec](set);
    if (spec === 'sfto') return [[me, 'VACATION', 'Vacation', 17.5, 'DAYS'], [me, 'SICK', 'Sick leave', 12, 'DAYS'], ['cgrant', 'VACATION', 'Vacation', 21, 'DAYS']].map(([u, t, a, b2, unit]) => ({ userId: u, timeAccount: `${t}-2026-${u}`.slice(0, 40), timeAccountType: t, balance: b2, timeUnit: unit, asOfAccountingPeriodEnd: '2026-12-31', _label: a }));
    return null;
  };
  SB.s4Rows = rowsOf;
  const NAV = { to_BusinessPartnerAddress: ['bp', 'A_BusinessPartnerAddress', 'BusinessPartner'], to_BusinessPartnerRole: ['bp', 'A_BusinessPartnerRole', 'BusinessPartner'], to_BusinessPartnerBank: ['bp', 'A_BusinessPartnerBank', 'BusinessPartner'], to_Item: ['so', 'A_SalesOrderItem', 'SalesOrder'], to_MaintenanceOrderComponent: ['mo', 'MaintenanceOrderComponent', 'MaintenanceOrder'], to_PurchaseReqnItem: ['pr', 'A_PurchaseRequisitionHeader', 'PurchaseRequisition'] };
  const strip = r => { const o = Object.assign({}, r); Object.keys(o).filter(k => k.startsWith('_')).forEach(k => delete o[k]); return o; };
  const wrap = (sp, data) => sp && (sp.v4 || sp.cap) ? (Array.isArray(data) ? { value: data } : data) : { d: Array.isArray(data) ? { results: data } : data };
  const err = (code, text, msg) => ({ code, text, json: { error: { code: String(code), message: { lang: 'en', value: msg } } } });
  const isPractice = (x, a, T) => (SPECS[a.spec] || {}).practice || [x.dest, T.dest, T.destName].some(n => n && S4D.includes(n));

  /* run an action against the practice data; returns null for actions that are not practice actions */
  SB.s4Run = (x, a, set, vals, body, T) => {
    if (!set || !isPractice(x, a, T)) return null;
    const sp = SPECS[a.spec]; const rows = rowsOf(a.spec, a.set); if (!rows) return null;
    const keyP = a.input.params.find(p => p.in === 'path'); const keyV = keyP ? vals[keyP.key] : '';
    const navM = /\/(to_\w+)$/.exec(a.path);
    if (a.method === 'GET' && navM) {
      const nv = NAV[navM[1]]; if (!rows.some(r => String(r[set.key]) === String(keyV))) return err(404, 'Not Found', `Resource not found for segment '${a.set}'`);
      const sub = nv ? (rowsOf(nv[0], nv[1]) || []).filter(r => String(r[nv[2]]) === String(keyV)) : [];
      return { code: 200, text: 'OK', json: wrap(sp, sub.map(strip)) };
    }
    if (a.method === 'GET' && keyV) { const r = rows.find(x2 => String(x2[set.key]) === String(keyV)); return r ? { code: 200, text: 'OK', json: wrap(sp, strip(r)) } : err(404, 'Not Found', `Resource not found for segment '${a.set}'`); }
    if (a.method === 'GET') {
      let out = filt(rows, vals.$filter); if (out.err) return err(400, 'Bad Request', out.err);
      // the analytical cube sums its measures over the fields named in $select
      const sel = String(vals.$select || '').split(',').map(s2 => s2.trim()).filter(Boolean);
      if (a.spec === 'ap' && sel.length && !sel.includes('AccountingDocument')) {
        const dims = sel.filter(k => !['AmountInCompanyCodeCurrency', 'NetDueArrearsDays'].includes(k)); const g = {};
        out.forEach(r => { const k = dims.map(d => r[d]).join('|'); const o = g[k] || (g[k] = Object.assign(Object.fromEntries(dims.map(d => [d, r[d]])), { AmountInCompanyCodeCurrency: 0, NetDueArrearsDays: 0, CompanyCodeCurrency: r.CompanyCodeCurrency })); o.AmountInCompanyCodeCurrency += r.AmountInCompanyCodeCurrency; o.NetDueArrearsDays = Math.max(o.NetDueArrearsDays, r.NetDueArrearsDays); });
        out = Object.values(g).map(o => Object.fromEntries(Object.entries(o).filter(([k]) => sel.includes(k) || k === 'CompanyCodeCurrency')));
      } else if (sel.length) out = out.map(r => Object.fromEntries(Object.entries(r).filter(([k]) => sel.includes(k))));
      if (vals.$orderby) { const [k, dir] = String(vals.$orderby).trim().split(/\s+/); out = out.slice().sort((p, q) => (p[k] > q[k] ? 1 : p[k] < q[k] ? -1 : 0) * (/desc/i.test(dir || '') ? -1 : 1)); }
      const skip = +vals.$skip || 0; const top = vals.$top ? +vals.$top : out.length; out = out.slice(skip, skip + top);
      return { code: 200, text: 'OK', json: wrap(sp, out.map(strip)) };
    }
    if (a.method === 'POST' && SB.PB_POST && SB.PB_POST[a.spec]) return SB.PB_POST[a.spec](Object.assign({}, body), { sp, wrap, err, strip });
    if (a.method === 'POST' && a.spec === 'pr') {
      const b = Object.assign({}, body); const need = ['Material', 'RequestedQuantity', 'Plant', 'DeliveryDate'].filter(k => b[k] === undefined || b[k] === '');
      if (need.length) return err(400, 'Bad Request', `Purchase requisition item 00010: enter ${need.join(', ')}`);
      if (!D.mat[b.Material]) return err(400, 'Bad Request', `Material ${b.Material} does not exist`);
      if (!(+b.RequestedQuantity > 0)) return err(400, 'Bad Request', 'Enter a quantity greater than zero');
      if (!/^\d{4}-\d{2}-\d{2}/.test(String(b.DeliveryDate))) return err(400, 'Bad Request', `Delivery date ${b.DeliveryDate} is not a valid date (use YYYY-MM-DD)`);
      const s4 = S.build.s4 = S.build.s4 || { prs: [], seq: 10000000 }; s4.seq = (s4.seq || 10000000) + 1;
      const r = { PurchaseRequisition: String(s4.seq).padStart(10, '0'), PurchaseRequisitionType: 'NB', Material: b.Material, RequestedQuantity: +b.RequestedQuantity, BaseUnit: b.BaseUnit || (D.stock.find(z => z[0] === b.Material) || [])[4] || 'PC', Plant: String(b.Plant), DeliveryDate: String(b.DeliveryDate).slice(0, 10), PurchasingGroup: b.PurchasingGroup || '001', CreatedByUser: (S.me && S.me.email || 'LEARNER').split('@')[0].toUpperCase(), _at: Date.now() };
      s4.prs.push(r); save(); if (window.PR) PR.emit('s4-create', { spec: 'pr', id: r.PurchaseRequisition, material: r.Material, qty: r.RequestedQuantity, plant: r.Plant });
      return { code: 201, text: 'Created', json: wrap(sp, strip(r)) };
    }
    if (a.method === 'POST' || a.method === 'PATCH' || a.method === 'DELETE') return err(405, 'Method Not Allowed', `The practice system allows only reading ${a.set}.`);
    return null;
  };

  /* ---------- the practice MCP server: tools discovered from a destination ---------- */
  SB.MCP = {
    SUPPLIER_LEAD_TIMES_MCP: [
      { name: 'get_supplier_lead_time', desc: 'Returns the preferred external supplier, the replenishment lead time in days and the current unit price for a material number.', input: 'material' },
      { name: 'list_alternative_suppliers', desc: 'Lists other external suppliers that can deliver a material, with their lead times.', input: 'material' }],
    'cap-mcp-convert-currency': [
      { name: 'get_latest_base_currency', desc: 'Returns the latest exchange rates for a base currency (default USD) against EUR, GBP, INR, JPY, CHF, CAD and AUD, and converts an amount when one is given.', input: 'base' }],
  };
  // practice exchange rates (MyBTP's fixed values, not live market data)
  SB.FX = { date: '2026-12-15', USD: 1, EUR: 0.9187, GBP: 0.7862, INR: 89.95, JPY: 154.32, CHF: 0.8835, CAD: 1.3871, AUD: 1.5214 };
  SB.fxCur = text => { const t = String(text || '').toLowerCase(); const m = [['EUR', /\beur(o|os)?\b|€/], ['GBP', /\bgbp\b|pounds?|£/], ['INR', /\binr\b|rupees?|₹/], ['JPY', /\bjpy\b|\byen\b|¥/], ['CHF', /\bchf\b|swiss franc/], ['CAD', /\bcad\b|canadian/], ['AUD', /\baud\b|australian/]].find(([, re]) => re.test(t)); return m ? m[0] : null; };
  SB.mcpCall = (dest, tool, text) => {
    if (dest === 'cap-mcp-convert-currency') { const to = SB.fxCur(text); const base = 'USD'; const amts = [...String(text || '').matchAll(/(?:\$\s*(\d[\d,]*(?:\.\d+)?))|(?:(\d[\d,]*(?:\.\d+)?)\s*(?:USD|US dollars?|dollars?)\b)/gi)].map(m => +(m[1] || m[2]).replace(/,/g, '')).filter((n, i, l) => n > 0 && l.indexOf(n) === i);
      const rates = Object.fromEntries(Object.entries(SB.FX).filter(([k]) => k !== 'date' && k !== base)); const r = { base, date: SB.FX.date, rates };
      if (to) { r.target = to; r.rate = SB.FX[to]; if (amts.length) r.conversions = amts.map(a => ({ [base]: a, [to]: Math.round(a * SB.FX[to] * 100) / 100 })); } return r; }
    const m = /\bM-\d{4}\b/i.exec(text || ''); const mat = m ? m[0].toUpperCase() : ''; const l = D.lead[mat];
    if (!mat) return { error: 'The tool needs a material number such as M-1001.' };
    if (!l) return { material: mat, error: 'No supplier data for this material.' };
    if (tool === 'list_alternative_suppliers') return { material: mat, suppliers: [{ supplier: l[0], leadTimeDays: l[1] }, { supplier: 'Global Parts Hub', leadTimeDays: l[1] + 6 }] };
    return { material: mat, supplier: l[0], leadTimeDays: l[1], unitPrice: l[2], currency: 'EUR' };
  };
})();
(function () { if (window.SB && SB.s4Ensure) { window.AFTER_LOAD = window.AFTER_LOAD || []; window.AFTER_LOAD.push(() => { SB.s4Ensure(); }); } })();
