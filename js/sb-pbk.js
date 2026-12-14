/* Practice back ends for the SAP tutorials in Practice (phase 2):
   - SAP Business Network Global Track and Trace (GTT) for the Joule Studio CodeJam: read service (getReadquery) and
     write service (createshipment), destinations gttGetService and gttwriteservice, the action projects GTTReadService
     and GTTShipment, and the "Carrier Selection Guide" for document grounding.
   - The maintenance fulfillment CAP service for "Use Joule Studio, Classic Edition to Create an Agent": the destination
     file sample-maintenance-service.json and the project file MaintenanceOrder_SKILLS.mtar (5 skills and an action project).
   All of it runs on the practice data below (no real system). */
'use strict';
(function () {
  if (!window.SB || !SB.ACT_SPECS || !SB.actMk) return;
  const SPECS = SB.ACT_SPECS;
  const F = (k, t = 'string', l) => ({ key: k, type: t, label: l || k });

  /* ---------- API specs ---------- */
  const SHIP = [F('shipmentNo'), F('trackingId'), F('altKey'), F('departureLocationId'), F('arrivalLocationId'), F('plannedDepartureDateTime', 'date'), F('plannedArrivalDateTime', 'date'),
    F('actualBusinessTimestamp', 'date'), F('serviceAgentLbnId'), F('delayStatus', 'boolean'), F('eventStatus_code'), F('creationDateTime', 'date')];
  SPECS.gttr = { title: 'GTT read service (practice)', practice: true, sets: { Shipment: { key: 'trackingId', desc: 'shipments in SAP Business Network Global Track and Trace', fields: SHIP } } };
  SPECS.gttw = { title: 'GTT write service (practice)', practice: true, sets: { Shipment: { key: 'shipmentNo', desc: 'shipments (creates one, or updates it when the shipment number exists)', fields: SHIP.filter(f => !['trackingId', 'delayStatus', 'eventStatus_code', 'creationDateTime'].includes(f.key)) } } };
  SPECS.mfs = { title: 'MaintenanceService (CAP, practice)', practice: true, v4: true, sets: {
    MaintenanceOrders: { key: 'ID', keyType: 'integer', desc: 'maintenance orders', fields: [F('ID', 'integer'), F('orderType'), F('description'), F('priority'), F('plant'), F('basicStartDate', 'date'), F('basicEndDate', 'date'), F('status')] },
    OrderComponents: { key: 'reservationItem', desc: 'components needed by the operations of a maintenance order', fields: [F('orderID', 'integer'), F('operation'), F('reservationItem'), F('material'), F('materialDescription'), F('RequirementQuantity', 'number'), F('unit'), F('plant'), F('storageLocation')] },
    ComponentStock: { key: 'material', desc: 'unrestricted stock of the components of a maintenance order', fields: [F('orderID', 'integer'), F('material'), F('plant'), F('storageLocation'), F('availableStkQty', 'number'), F('blockedStkQty', 'number'), F('unit')] },
    OpenPurchaseOrders: { key: 'purchaseOrder', desc: 'open purchase orders for the components of a maintenance order', fields: [F('orderID', 'integer'), F('purchaseOrder'), F('material'), F('openQuantity', 'number'), F('deliveryDate', 'date'), F('supplier')] },
    Reservations: { key: 'reservation', desc: 'other reservations of the same materials', fields: [F('orderID', 'integer'), F('reservation'), F('material'), F('reservedQuantity', 'number'), F('requirementDate', 'date')] } } };
  const oldSpec = SB.s4Spec;
  SB.s4Spec = u => /gtt-read|gttGetService/i.test(u || '') ? 'gttr' : /gtt-write|gttwriteservice/i.test(u || '') ? 'gttw' : /maintenance-practice/i.test(u || '') ? 'mfs' : oldSpec ? oldSpec(u) : null;

  /* ---------- data ---------- */
  const pad = n => String(n).padStart(2, '0');
  const isoIn = (days, h = 9) => { const d = new Date(Date.now() + days * 864e5); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(h)}:00:00Z`; };
  const SEED = () => [
    ['91001DBW', 'SFO', 'NYC', -1, 2, 'DHL', false, 'DEPARTED'], ['91002DBW', 'FRA', 'JFK', -3, 1, 'Lufthansa Cargo', true, 'DELAYED'], ['91003AJM', 'SIN', 'LAX', -2, 3, 'FedEx', false, 'PLANNED'],
    ['91004AJM', 'BLR', 'DXB', -4, -1, 'Emirates SkyCargo', true, 'DELAYED'], ['91005KLM', 'AMS', 'ORD', 0, 4, 'UPS', false, 'PLANNED'], ['91006KLM', 'HKG', 'SEA', -5, -2, 'Cathay Cargo', true, 'DELAYED'],
    ['91007PQR', 'LHR', 'BOS', -1, 1, 'DHL', false, 'ARRIVED'], ['91008PQR', 'MUC', 'ATL', -2, 0, 'Fly By Night', true, 'DELAYED']]
    .map(([no, from, to, dep, arr, car, late, st]) => ({ shipmentNo: no, trackingId: no, altKey: `xri://sap.com/id:LBN#10020007892:EWWCLNT220:FT1_SHIPMENT:${no}`, departureLocationId: from, arrivalLocationId: to,
      plannedDepartureDateTime: isoIn(dep, 8), plannedArrivalDateTime: isoIn(arr, 16), actualBusinessTimestamp: isoIn(dep, 8), serviceAgentLbnId: car, delayStatus: late, eventStatus_code: st, creationDateTime: isoIn(dep - 2, 11) }));
  const MFS = {
    MaintenanceOrders: [[1, 'PM01', 'Replace pump seal on line 3', '2-High', '1010', 1, 3, 'Released'], [2, 'PM02', 'Overhaul gearbox G-7', '1-Very high', '1010', 2, 6, 'Released'], [3, 'PM01', 'Inspect conveyor belt C-2', '3-Medium', '1710', 4, 5, 'Created']]
      .map(([ID, orderType, description, priority, plant, s, e, status]) => ({ ID, orderType, description, priority, plant, basicStartDate: isoIn(s).slice(0, 10), basicEndDate: isoIn(e).slice(0, 10), status })),
    OrderComponents: [[1, '0010', '0001', 'M-7001', 'Pump seal kit', 4, 'EA', '1010', '0001'], [2, '0010', '0001', 'M-7002', 'Gearbox bearing', 6, 'EA', '1010', '0001'], [3, '0010', '0001', 'M-7003', 'Conveyor belt section', 2, 'M', '1710', '0002']]
      .map(([orderID, operation, reservationItem, material, materialDescription, RequirementQuantity, unit, plant, storageLocation]) => ({ orderID, operation, reservationItem, material, materialDescription, RequirementQuantity, unit, plant, storageLocation })),
    ComponentStock: [[1, 'M-7001', '1010', '0001', 12, 0, 'EA'], [2, 'M-7002', '1010', '0001', 2, 1, 'EA'], [3, 'M-7003', '1710', '0002', 9, 0, 'M']]
      .map(([orderID, material, plant, storageLocation, availableStkQty, blockedStkQty, unit]) => ({ orderID, material, plant, storageLocation, availableStkQty, blockedStkQty, unit })),
    OpenPurchaseOrders: [[2, '4500017310', 'M-7002', 10, isoIn(9).slice(0, 10), 'SKF Direct']].map(([orderID, purchaseOrder, material, openQuantity, deliveryDate, supplier]) => ({ orderID, purchaseOrder, material, openQuantity, deliveryDate, supplier })),
    Reservations: [[2, '0000781', 'M-7002', 1, isoIn(3).slice(0, 10)]].map(([orderID, reservation, material, reservedQuantity, requirementDate]) => ({ orderID, reservation, material, reservedQuantity, requirementDate })),
  };
  const gtt = () => { const b = S.build; b.gtt = b.gtt || { ships: SEED() }; return b.gtt; };
  SB.PB_ROWS = { gttr: () => gtt().ships.map(s => Object.assign({}, s)), gttw: () => gtt().ships.map(s => Object.assign({}, s)), mfs: set => (MFS[set] || []).map(r => Object.assign({}, r)) };

  // createshipment: creates a shipment, or updates it when the shipment number exists (only the fields that are sent)
  SB.PB_POST = {
    gttw: (b, h) => {
      const no = String(b.shipmentNo || '').trim(); if (!no) return h.err(400, 'Bad Request', 'shipmentNo is required');
      const g = gtt(); const ex = g.ships.find(s => s.shipmentNo === no);
      if (!ex) {
        const need = ['departureLocationId', 'arrivalLocationId', 'plannedDepartureDateTime'].filter(k => !String(b[k] || '').trim());
        if (need.length) return h.err(400, 'Bad Request', `A new shipment needs ${need.join(', ')}`);
        const r = { shipmentNo: no, trackingId: no, altKey: b.altKey || `xri://sap.com/id:LBN#10020007892:EWWCLNT220:FT1_SHIPMENT:${no}`, departureLocationId: b.departureLocationId, arrivalLocationId: b.arrivalLocationId,
          plannedDepartureDateTime: b.plannedDepartureDateTime, plannedArrivalDateTime: b.plannedArrivalDateTime || '', actualBusinessTimestamp: b.actualBusinessTimestamp || b.plannedDepartureDateTime, serviceAgentLbnId: b.serviceAgentLbnId || '',
          delayStatus: false, eventStatus_code: 'PLANNED', creationDateTime: new Date().toISOString() };
        g.ships.push(r); save(); if (window.PR) PR.emit('s4-create', { spec: 'gttw', id: no, carrier: r.serviceAgentLbnId, mode: 'create' });
        return { code: 201, text: 'Created', json: { d: h.strip(r) } };
      }
      Object.entries(b).forEach(([k, v]) => { if (v !== '' && v != null && k in ex && k !== 'shipmentNo') ex[k] = v; }); save();
      if (window.PR) PR.emit('s4-create', { spec: 'gttw', id: no, carrier: ex.serviceAgentLbnId, mode: 'update' });
      return { code: 200, text: 'OK', json: { d: h.strip(ex) } };
    },
  };

  /* ---------- the carrier selection guide (document grounding) ---------- */
  const O = typeof LP !== 'undefined' && LP.orch;
  if (O && O.DOCS) O.DOCS['carrier-selection-guide.docx'] = [
    'Carrier Selection Guide, route SFO to NYC (San Francisco to New York): carriers and price per shipment. DHL 1,250 USD; UPS 1,180 USD; FedEx 1,320 USD; Fly By Night 990 USD (economy, no tracking events).',
    'Carrier Selection Guide, route FRA to JFK (Frankfurt to New York): Lufthansa Cargo 2,100 USD; DHL 1,980 USD; UPS 2,040 USD.',
    'Carrier Selection Guide, route SIN to LAX (Singapore to Los Angeles): FedEx 2,650 USD; Singapore Airlines Cargo 2,480 USD; DHL 2,720 USD.',
    'Carrier Selection Guide, rules: choose the cheapest carrier that has tracking events in GTT. Shipments above 10,000 USD of goods need a carrier with insurance (DHL, UPS or FedEx).'];

  /* ---------- seeding: destinations, Control Tower, action projects, grounding ---------- */
  const mk = (spec, method, re, name, id) => { const op = SB.actOps(spec).find(o => o.method === method && re.test(o.path)); if (!op) return null; const a = SB.actMk(op, spec); a.id = id; if (name) a.name = name; return a; };
  SB.pbEnsure = () => {
    const sa = typeof Cockpit !== 'undefined' && Cockpit.SA('sa-build'); const b = S.build; if (!sa || !b) return;
    const props = [{ k: 'sap.applicationdevelopment.actions.enabled', v: 'true' }, { k: 'sap.processautomation.enabled', v: 'true' }, { k: 'sap.build.usage', v: 'odata_gen' }];
    [['gttGetService', 'https://gtt-read.practice.example.com/sap/logistics/gtt/read/v1', 'Practice GTT read service (Joule Studio CodeJam)'], ['gttwriteservice', 'https://gtt-write.practice.example.com/sap/logistics/gtt/write/v1', 'Practice GTT write service (Joule Studio CodeJam)']]
      .forEach(([name, url, desc]) => { if (!sa.dests.some(d => d.name === name)) sa.dests.push({ name, type: 'HTTP', url, proxy: 'Internet', auth: 'OAuth2ClientCredentials', desc, props: props.map(x => Object.assign({}, x)) }); });
    b.dests = b.dests || []; ['gttGetService', 'gttwriteservice'].forEach(n => { if (!b.dests.some(d => (d.name || d) === n)) b.dests.push({ name: n, envs: ['All Environments'] }); });
    b.actions = b.actions || [];
    const proj = (id, name, desc, dest, spec, acts) => { if (b.actions.some(x => x.id === id)) return; const l = acts.filter(Boolean); if (!l.length) return;
      b.actions.push({ id, name, desc, source: 'OData Destinations', dest, spec, status: 'Published', pubV: '1.0.0', lob: 'Supply Chain', product: 'Non-SAP', created: Date.now() - 20 * 864e5, by: 'codejam.instructor@example.com', updated: Date.now() - 2 * 864e5,
        versions: [{ v: '1.0.0', notes: 'Prepared for the Joule Studio CodeJam', at: Date.now() - 19 * 864e5 }], members: [{ email: 'codejam.instructor@example.com', auth: 'Administrator' }], settings: { csrf: false, csrfEp: '', resPath: '' }, tags: ['codejam'], acts: l }); };
    proj('ap-gttr', 'GTTReadService', 'Reads shipments from SAP Business Network Global Track and Trace. The $filter input takes a full OData filter, for example trackingId eq \'91001DBW\'.', 'gttGetService', 'gttr', [mk('gttr', 'GET', /^\/Shipment$/, 'getReadquery', 'ac-gtt-read')]);
    proj('ap-gttw', 'GTTShipment', 'Creates a shipment in GTT, or updates it when the shipment number exists.', 'gttwriteservice', 'gttw', [mk('gttw', 'POST', /^\/Shipment$/, 'createshipment', 'ac-gtt-create')]);
    b.docAnalyses = b.docAnalyses || [];
    if (!b.docAnalyses.some(d => d.name === 'carrier-rates')) b.docAnalyses.push({ name: 'carrier-rates', desc: 'Carrier Selection Guide.docx (prepared for the Joule Studio CodeJam)', type: 'Simple', envs: 'All Environments', status: 'Ready', at: Date.now() - 5 * 864e5, docs: ['carrier-selection-guide.docx'], log: [{ t: 'Document analysis is ready', at: Date.now() - 5 * 864e5, ok: true }] });
    gtt();
  };
  window.AFTER_LOAD = window.AFTER_LOAD || []; window.AFTER_LOAD.push(() => SB.pbEnsure());

  /* ---------- files for the maintenance agent tutorial ---------- */
  const I = n => '${Skill Inputs › ' + n + '}';
  function mfsFiles() {
    const ap = { id: 'ap-mfs', name: 'Maintenance Fulfillment Agent API', desc: 'Maintenance orders, components, stock, purchase orders and reservations of the maintenance fulfillment service', source: 'OData Destinations', dest: 'maintenance-service', spec: 'mfs', status: 'Published', pubV: '1.0.0',
      lob: 'Asset Management', product: 'Non-SAP', created: Date.now(), by: 'tutorial@example.com', updated: Date.now(), versions: [{ v: '1.0.0', notes: 'Sample', at: Date.now() }], members: [{ email: 'tutorial@example.com', auth: 'Administrator' }], settings: { csrf: false, csrfEp: '', resPath: '' }, tags: ['tutorial'], acts: [] };
    const SK = [['MaintenanceOrders', 'byKey', 'Get maintenance order details', 'getMaintenanceOrder', 'Retrieves the header of a maintenance order: type, priority, plant, dates and status.'],
      ['OrderComponents', 'list', 'Get order components', 'getOrderComponents', 'Lists the operations and the required components (material, quantity, unit, plant, storage location) of a maintenance order.'],
      ['ComponentStock', 'list', 'Check component stock', 'checkComponentStock', 'Returns the available and blocked stock of the components of a maintenance order.'],
      ['OpenPurchaseOrders', 'list', 'Get open purchase orders', 'getOpenPurchaseOrders', 'Lists open purchase orders for the components of a maintenance order.'],
      ['Reservations', 'list', 'Get reservations', 'getReservations', 'Lists other reservations of the same materials.']];
    const arts = SK.map(([set, kind, name, ident, desc], i) => {
      const a = kind === 'byKey' ? mk('mfs', 'GET', new RegExp(`^/${set}\\(`), null, `ac-mfs-${i}`) : mk('mfs', 'GET', new RegExp(`^/${set}$`), null, `ac-mfs-${i}`); ap.acts.push(a);
      const keyP = (a.input.params.find(p => p.in === 'path') || {}).key;
      const map = kind === 'byKey' ? { [keyP]: I('MaintenanceOrderID') } : { $filter: `orderID eq ${I('MaintenanceOrderID')}` };
      return { id: `mfs-sk-${i}`, kind: 'Joule Skill', name, ident, desc, jv: 2, genResp: true, direct: true, starter: null, ins: [{ name: 'MaintenanceOrderID', ident: 'maintenanceorderid', desc: 'Maintenance order ID', req: true }], outs: [], vars: [], endMap: {},
        steps: [{ id: `mfs-st-${i}`, type: 'Call Action', name: set, cfg: { proj: 'ap-mfs', act: a.id, dest: 'MaintenanceService', map }, ok: [], outs: [] }] };
    });
    const project = { name: 'MaintenanceOrder_SKILLS', type: 'Joule Agent and Skill', desc: 'Joule skills for the maintenance fulfillment agent', status: 'Editable', artifacts: arts, envVars: [{ ident: 'MaintenanceService', desc: 'Maintenance fulfillment service', type: 'Destination' }], deps: { sdk: [], other: [] } };
    return { mtar: { format: 'mybtp-build-project', exported: new Date().toISOString(), version: '1.0.0', project, actions: [ap] },
      dest: { Name: 'maintenance-service', Type: 'HTTP', URL: 'https://maintenance-practice.example.com/odata/v4/maintenance', Authentication: 'NoAuthentication', ProxyType: 'Internet', Description: 'Maintenance fulfillment service (practice)', 'sap.applicationdevelopment.actions.enabled': 'true', 'sap.processautomation.enabled': 'true', 'sap.build.usage': 'odata_gen' } };
  }
  SB.pbFiles = mfsFiles;
  // download a practice file named in a tutorial (used from the Practice panel)
  SB.pbDl = which => {
    const f = mfsFiles(); const [name, data] = which === 'mfs-dest' ? ['sample-maintenance-service.json', f.dest] : ['MaintenanceOrder_SKILLS.mtar', f.mtar];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/octet-stream' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    if (typeof toast === 'function') toast(`Downloaded ${name}`);
    if (window.PR) PR.emit('pb-file', { file: name });
  };
})();
