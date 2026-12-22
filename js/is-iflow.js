/* SAP Integration Suite, Cloud Integration: integration flow editor. Model (participants, integration processes,
   steps, routes, exception subprocesses, channels with adapters), templates, canvas with palette, context icons,
   connect mode, property sheet (step, adapter, route, process and integration flow tabs: Runtime Configuration,
   Error Configuration, References, Externalized Parameters, Problems, Deployment Status, Design Guidelines),
   externalize, configure, save as version, deploy.
   Sources: SAP Help "Overview of Integration Flow Editor", "Define Settings for the Integration Flow", "Define Router",
   "Assign Sender and Receiver Components", "Assign Adapter to Communication Channel", adapter and step pages;
   tutorial cp-starter-integration-cpi-design-iflow (screenshots). */
'use strict';
(function () {
  const IS = window.IS; const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a);
  const ST = IS.STEPS;
  const clone = o => JSON.parse(JSON.stringify(o));
  const nid = p => uid(p || 'n');
  const defCfg = (key, variant) => { const s = ST[key]; const c = { name: variant || s.l }; s.tabs.forEach(([, fs]) => fs.forEach(f => { if (f.k !== 'name' && c[f.k] === undefined) c[f.k] = clone(f.d === undefined ? '' : f.d); })); if (variant && /coder$/.test(key)) c.type = variant; return c; };
  IS.stepDefaults = key => defCfg(key); // for the integration steps of API artifacts (is-mcped.js)
  const N = (m, key, cfg) => { const id = nid(); m.nodes[id] = { id, t: key, cfg: Object.assign(defCfg(key), cfg || {}) }; return id; };

  /* ---------- templates ---------- */
  IS.tplModel = (key, name) => {
    const m = { v: 1, nodes: {}, pools: [], parts: [], chans: [], res: { script: {}, xsd: {}, wsdl: {}, mmap: {}, xsl: {} }, ext: {}, cfg: { nsmap: '', mpl: 'All Events', allowed: '', session: 'None', retEx: false } };
    const snd = { id: nid('p'), kind: 's', name: 'Sender' }; const rcv = { id: nid('p'), kind: 'r', name: 'Receiver' };
    const ip = { id: nid('ip'), kind: 'ip', name: 'Integration Process', trans: 'Not Required', seq: [], esp: null };
    m.parts.push(snd, rcv); m.pools.push(ip);
    const ch = (from, to, adapter, cfg) => m.chans.push({ id: nid('c'), from, to, adapter, cfg: Object.assign(IS.adapterDefaults(adapter, m.parts.find(p => p.id === to) ? 'r' : 's'), cfg || {}), name: adapter });
    const start = N(m, 'startMsg', { name: 'Start' }); const end = N(m, 'endMsg', { name: 'End' });
    const seq = (...ids) => { ip.seq = [start, ...ids, end]; };
    switch (key) {
      case 'timer-ds': { m.nodes[start] = { id: start, t: 'timer', cfg: Object.assign(defCfg('timer'), { name: 'Start Timer' }) }; m.nodes[end].t = 'endEvent'; const cm = N(m, 'contentModifier', { name: 'Define message body', body: '<order><id>${date:now:yyyyMMddHHmmss}</id><status>new</status></order>', btype: 'Expression' }); const ds = N(m, 'dsWrite', { name: 'Write data store entry', ds: 'DesignGuidelines', entry: '${property.SAP_MessageProcessingLogID}' }); seq(cm, ds); ip.name = 'Integration Process - Timer-Initiated Scenario'; m.parts = m.parts.filter(p => p.kind !== 's' && p.kind !== 'r'); break; }
      case 'https-cm': { const j = N(m, 'jsonToXml'); const cm = N(m, 'contentModifier', { hdrs: [{ action: 'Create', name: 'productIdentifier', src: 'XPath', val: '//productIdentifier', dt: 'java.lang.String', def: '' }] }); seq(j, cm); ch(snd.id, start, 'HTTPS', { addr: '/design/' + slug(name || 'flow') }); m.parts = m.parts.filter(p => p.kind !== 'r'); break; }
      case 'https-cm-http': { const cm = N(m, 'contentModifier', { name: 'Set Content Type', hdrs: [{ action: 'Create', name: 'Content-Type', src: 'Constant', val: 'application/json', dt: '', def: '' }] }); const rr = N(m, 'requestReply', { name: 'Post to HR' }); seq(cm, rr); ch(snd.id, start, 'HTTPS', { addr: '/leave/approved' }); ch(rr, rcv.id, 'HTTP', { addr: 'https://hr.example.com/api/leave', method: 'POST', authn: 'Basic', cred: 'HR_API_USER' }); rcv.name = 'HR_System'; snd.name = 'Leave_App'; break; }
      case 'https-rr': { const rr = N(m, 'requestReply'); seq(rr); ch(snd.id, start, 'HTTPS', { addr: '/design/request-reply' }); ch(rr, rcv.id, 'OData V2', { addr: 'https://refapp-espm-ui-cf.cfapps.eu10.hana.ondemand.com/espm-cloud-web/espm.svc', path: 'Products' }); break; }
      case 'https-router': { const r = N(m, 'router'); ip.seq = [start, r]; const e2 = N(m, 'endMsg', { name: 'End 2' }); m.nodes[r].br = [{ id: nid('b'), name: 'Route 1', etype: 'Non-XML', cond: "${header.Country} = 'DE'", def: false, seq: [end] }, { id: nid('b'), name: 'Route 2', etype: 'Non-XML', cond: '', def: true, seq: [e2] }]; ch(snd.id, start, 'HTTPS', { addr: '/design/router' }); const r2 = { id: nid('p'), kind: 'r', name: 'Receiver_DE' }; m.parts.push(r2); rcv.name = 'Receiver_Other'; ch(end, r2.id, 'HTTP', { addr: 'https://de.example.com/orders' }); ch(e2, rcv.id, 'HTTP', { addr: 'https://global.example.com/orders' }); break; }
      case 'https-split': { const sp = N(m, 'iterSplitter', { xpath: '//order' }); seq(sp); ch(snd.id, start, 'HTTPS', { addr: '/design/splitter' }); ch(end, rcv.id, 'HTTP', { addr: 'https://orders.example.com/single' }); break; }
      case 'https-agg': { const ag = N(m, 'aggregator', { corr: '/order/orderNumber', last: "/order/last = 'true'" }); seq(ag); ch(snd.id, start, 'JMS', { queue: 'AggregatorIn' }); ch(end, rcv.id, 'SFTP', { addr: 'sftp.example.com:22', file: 'orders_${date:now:yyyyMMdd}.xml', dir: '/out' }); break; }
      case 'sf-idoc': { const sel = N(m, 'contentModifier', { name: 'Set Parameters' }); const mm = N(m, 'messageMapping', { name: 'Map Employee to HRMD_A' }); seq(sel, mm); m.nodes[start] = { id: start, t: 'timer', cfg: Object.assign(defCfg('timer'), { name: 'Start Timer', repeat: 'Daily', time: 'Every', every: '1 hour' }) }; const rr = N(m, 'requestReply', { name: 'Query Employee Central' }); ip.seq.splice(1, 0, rr); const sf = { id: nid('p'), kind: 'r', name: 'EmployeeCentral' }; m.parts.push(sf); m.parts = m.parts.filter(p => p !== snd); ch(rr, sf.id, 'SuccessFactors OData V2', { addr: '{{SuccessFactors_URL}}', path: 'EmpJob' }); ch(end, rcv.id, 'IDoc', { addr: '{{ERP_IDoc_URL}}', cred: '{{ERP_Credential}}' }); rcv.name = 'SAP_ERP'; m.ext = { SuccessFactors_URL: { def: 'https://api4.successfactors.com' }, ERP_IDoc_URL: { def: 'http://erp:8000/sap/bc/srt/idoc?sap-client=100' }, ERP_Credential: { def: 'ERP_USER' } }; break; }
      case 'soap-ariba': case 'ariba-soap': case 'timer-http-soap': case 'idoc-http': case 'https-idoc': {
        const mm = N(m, 'xsltMapping', { name: 'Map Document' }); seq(mm);
        const sA = { 'soap-ariba': 'SOAP 1.x', 'ariba-soap': 'Ariba', 'idoc-http': 'IDoc', 'https-idoc': 'HTTPS' }[key]; const rA = { 'soap-ariba': 'Ariba', 'ariba-soap': 'SOAP 1.x', 'timer-http-soap': 'SOAP 1.x', 'idoc-http': 'HTTP', 'https-idoc': 'IDoc' }[key];
        if (key === 'timer-http-soap') { m.nodes[start] = { id: start, t: 'timer', cfg: Object.assign(defCfg('timer'), { name: 'Start Timer', repeat: 'Daily', time: 'At', at: '02:00' }) }; m.parts = m.parts.filter(p => p !== snd); const rr = N(m, 'requestReply', { name: 'Get Expense Reports' }); ip.seq.splice(1, 0, rr); const c = { id: nid('p'), kind: 'r', name: 'SAP_Concur' }; m.parts.push(c); ch(rr, c.id, 'HTTP', { addr: '{{Concur_URL}}', method: 'GET', authn: 'OAuth2 Client Credentials', cred: '{{Concur_Credential}}' }); m.ext = { Concur_URL: { def: 'https://us.api.concursolutions.com/api/v3.0/expense/reports' }, Concur_Credential: { def: 'CONCUR_OAUTH' } }; }
        else ch(snd.id, start, sA, sA === 'Ariba' ? { anid: '{{Ariba_Network_ID}}' } : { addr: '/' + slug(name || key) });
        ch(end, rcv.id, rA, rA === 'Ariba' ? { anid: '{{Ariba_Network_ID}}', cred: '{{Ariba_Credential}}' } : { addr: '{{Receiver_Address}}' });
        m.ext = Object.assign(m.ext, rA === 'Ariba' || sA === 'Ariba' ? { Ariba_Network_ID: { def: 'AN01000000001' }, Ariba_Credential: { def: 'ARIBA_SHARED_SECRET' } } : {}, rA !== 'Ariba' ? { Receiver_Address: { def: 'https://receiver.example.com/endpoint' } } : {}); break; }
      default: seq(); // empty: Sender, Start, End, Receiver (SAP Help "Creating an Integration Flow")
    }
    return m;
  };
  IS.adapterDefaults = (name, dir) => { const c = {}; IS.adapterTabs(name, dir).forEach(([, fs]) => fs.forEach(f => { if (c[f.k] === undefined) c[f.k] = clone(f.d); })); return c; };
  IS.mergeExt = a => { const s = JSON.stringify(a.model).replace(/\{\{([A-Za-z0-9_.-]+)\}\}/g, (x, k) => (a.ext && a.ext[k] !== undefined && a.ext[k] !== '' ? a.ext[k] : (a.model.ext[k] || {}).def || x).replace(/"/g, '\\"')); const m = JSON.parse(s); Object.keys(m.ext).forEach(k => { if (a.ext && a.ext[k]) m.ext[k].def = a.ext[k]; }); return m; };

  /* ---------- model helpers ---------- */
  const allSeqs = m => { const out = []; m.pools.forEach(p => { const walk = (arr, ctx) => { out.push({ arr, ctx }); arr.forEach(id => { const n = m.nodes[id]; if (n && n.br) n.br.forEach(b => walk(b.seq, { pool: p, br: b, router: n })); }); }; walk(p.seq, { pool: p }); if (p.esp) walk(p.esp.seq, { pool: p, esp: true }); }); return out; };
  const findSeq = (m, id) => allSeqs(m).find(s => s.arr.includes(id));
  const poolOf = (m, id) => { const s = findSeq(m, id); return s && s.ctx.pool; };
  IS.ifHelpers = { allSeqs, findSeq };

  /* ---------- problems (validation) ---------- */
  function problems(m, a) {
    const P = []; const err = (msg, sel, el) => P.push({ sev: 'Error', msg, sel, el }); const warn = (msg, sel, el) => P.push({ sev: 'Warning', msg, sel, el });
    const val = (fields, cfg, owner, sel) => fields.forEach(f => { if (f.show && !f.show(cfg)) return; const v = cfg[f.k]; if (f.req && (v === '' || v == null)) err(`${f.l} is not specified`, sel, owner); if (f.check && v) { const e = f.check(v); if (e) err(e, sel, owner); } });
    Object.values(m.nodes).forEach(n => { const s = ST[n.t]; if (!s) return; if (!findSeq(m, n.id)) return; s.tabs.forEach(([, fs]) => val(fs, n.cfg, n.cfg.name, { k: 'node', id: n.id }));
      if (s.call) { const c = m.chans.find(x => x.from === n.id || x.to === n.id); if (!c) err(`${s.call === 'poll' ? 'Poll Enrich needs a sender channel' : 'The step needs a receiver channel'}: connect it to a ${s.call === 'poll' ? 'Sender' : 'Receiver'}`, { k: 'node', id: n.id }, n.cfg.name); }
      if (n.br) { const d = n.br.filter(b => b.def); if (d.length !== 1) err('Exactly one route must be the default route', { k: 'node', id: n.id }, n.cfg.name); n.br.forEach(b => { if (!b.def && n.t === 'router' && !String(b.cond || '').trim()) err(`Condition is not specified for ${b.name}`, { k: 'branch', id: b.id, node: n.id }, b.name); if (b.etype === 'Non-XML' && b.cond && !/\$\{(header|property|exception)\./.test(b.cond)) warn(`${b.name}: a non-XML condition usually uses \${header.…}, \${property.…} or \${exception.…}`, { k: 'branch', id: b.id, node: n.id }, b.name); }); }
      if (['processCall', 'loopCall', 'idemCall'].includes(n.t) && n.cfg.lip && !m.pools.some(p => p.id === n.cfg.lip)) err('The selected local integration process no longer exists', { k: 'node', id: n.id }, n.cfg.name);
      if (s.script && !n.cfg.file) err('Script File is not specified: choose Create or Select', { k: 'node', id: n.id }, n.cfg.name); });
    m.pools.forEach(p => { const st = m.nodes[p.seq[0]]; if (!st) return;
      if (p.kind === 'ip') { const ch = m.chans.find(c => c.to === st.id); if (st.t === 'startMsg' && !ch) warn('Start message event has no sender channel. The integration flow can only be started by a sender channel or a timer.', { k: 'node', id: st.id }, st.cfg.name); if (st.t === 'timer' && ch) err('Don\'t model a Timer start event and a sender channel in the same integration process', { k: 'node', id: st.id }, st.cfg.name); }
      if (p.kind === 'lip' && st.t !== 'startEvent') err('A local integration process must start with a Start Event', { k: 'pool', id: p.id }, p.name);
      if (p.kind === 'lip' && !Object.values(m.nodes).some(n => ['processCall', 'loopCall', 'idemCall'].includes(n.t) && n.cfg.lip === p.id)) warn(`${p.name} is not called by any process call step`, { k: 'pool', id: p.id }, p.name); });
    m.chans.forEach(c => { const dir = m.parts.find(p => p.id === c.to) ? 'r' : 's'; IS.adapterTabs(c.adapter, dir).forEach(([, fs]) => val(fs, c.cfg, `${c.adapter} channel`, { k: 'chan', id: c.id })); });
    // endpoint uniqueness across deployed artifacts (HTTPS / SOAP / ProcessDirect sender addresses)
    m.chans.filter(c => ['HTTPS', 'SOAP 1.x', 'SAP RM', 'IDoc', 'ProcessDirect', 'XI', 'AS2'].includes(c.adapter) && m.parts.some(p => p.id === c.from && p.kind === 's')).forEach(c => { const other = IS.allArts().find(x => x !== a && x.rt && x.model && x.model.chans.some(z => z.adapter === c.adapter && z.cfg.addr === c.cfg.addr && x.model.parts.some(p => p.id === z.from))); if (other && c.cfg.addr) err(`The address ${c.cfg.addr} is already used by the deployed integration flow ${other.name}`, { k: 'chan', id: c.id }, `${c.adapter} channel`); });
    const used = new Set((JSON.stringify(m.nodes) + JSON.stringify(m.chans)).match(/\{\{[A-Za-z0-9_.-]+\}\}/g) || []);
    [...used].map(x => x.slice(2, -2)).forEach(k => { if (!m.ext[k]) err(`Externalized parameter ${k} has no default value`, null, 'Integration Flow'); });
    // runtime profile (Settings > Integrations > Runtime Profiles): unsupported components, disabled profile
    const prof = (m.cfg && m.cfg.profile) || (a && a.profile) || 'Cloud Integration'; const caps = IS.profileCaps ? IS.profileCaps(prof) : null;
    if (caps) { Object.values(m.nodes).forEach(n => { if (ST[n.t] && ST[n.t].shape === 'task' && !caps.steps.includes(n.t)) err(`${ST[n.t].l} isn't supported by the runtime profile ${prof}`, { k: 'node', id: n.id }, n.cfg.name); });
      m.chans.forEach(c => { if (!caps.adapters.includes(c.adapter)) err(`The ${c.adapter} adapter isn't supported by the runtime profile ${prof}`, { k: 'chan', id: c.id }, `${c.adapter} channel`); }); }
    if (IS.profileEnabled && !IS.profileEnabled(prof)) warn(`The runtime profile ${prof} is disabled in Settings › Integrations. Select an enabled profile on the Runtime Configuration tab.`, null, 'Integration Flow');
    return P;
  }
  IS.problems = problems;

  /* ---------- layout ---------- */
  const TW = 112, TH = 58, EV = 36, GW = 46, GAP = 52, ROW = 96, PADX = 40, HDR = 34;
  function layout(m) {
    const pos = {}; const lines = []; const boxes = [];
    const wOf = n => ST[n.t].shape === 'task' ? TW : ST[n.t].shape === 'gw' ? GW : EV;
    const hOf = n => ST[n.t].shape === 'task' ? TH : ST[n.t].shape === 'gw' ? GW : EV;
    const lay = (seq, x, y) => { let cx = x; let h = ROW; let prev = null;
      seq.forEach((id, i) => { const n = m.nodes[id]; if (!n) return; const w = wOf(n), hh = hOf(n); pos[id] = { x: cx, y: y - hh / 2, w, h: hh, cy: y };
        if (prev) lines.push({ k: 'seq', from: prev, to: id, gap: { arr: seq, i } });
        prev = id; cx += w + GAP;
        if (n.br) { let by = y; let maxX = cx; let tot = 0; n.br.forEach((b, bi) => { const r = lay(b.seq, cx + 100, by); lines.push({ k: 'br', from: id, to: b.seq[0], br: b, node: n, gap: { arr: b.seq, i: -1, router: n } }); maxX = Math.max(maxX, r.x); by += r.h; tot += r.h; }); h = Math.max(h, tot); cx = maxX; prev = null; }
      });
      return { x: cx, h };
    };
    let y0 = 30; const left = 200; let maxRight = left + 500;
    m.pools.forEach(p => { const r = lay(p.seq, left + PADX, y0 + HDR + 70); let h = Math.max(200, r.h + HDR + 60); let w = Math.max(420, r.x - left + PADX - GAP);
      let esp = null; if (p.esp) { const ey = y0 + h + 40; const er = lay(p.esp.seq, left + PADX + 30, ey); esp = { x: left + PADX - 10, y: ey - 50, w: Math.max(320, er.x - left - PADX), h: er.h + 10 }; w = Math.max(w, esp.w + 2 * PADX); h += er.h + 30; }
      boxes.push({ pool: p, x: left, y: y0, w, h, esp }); maxRight = Math.max(maxRight, left + w); y0 += h + 50; });
    // participants
    const snd = m.parts.filter(p => p.kind === 's'); const rcv = m.parts.filter(p => p.kind === 'r');
    snd.forEach((p, i) => { pos[p.id] = { x: 20, y: 60 + i * 190, w: 126, h: 170, part: true }; });
    rcv.forEach((p, i) => { pos[p.id] = { x: maxRight + 110, y: 60 + i * 190, w: 126, h: 170, part: true }; });
    m.chans.forEach(c => lines.push({ k: 'msg', from: c.from, to: c.to, chan: c }));
    const height = Math.max(y0, 60 + Math.max(snd.length, rcv.length) * 190) + 40;
    return { pos, lines, boxes, width: maxRight + 280, height };
  }

  /* ---------- canvas ---------- */
  const U = () => IS.ui;
  function canvas(m, edit) {
    const L = layout(m); const z = U().ifZoom || 1; const sel = U().ifSel || {}; const place = U().place; const conn = U().conn;
    const P = L.pos; const c = (id, side) => { const p = P[id]; if (!p) return [0, 0]; const cy = p.cy !== undefined ? p.cy : p.y + p.h / 2; return side === 'l' ? [p.x, cy] : side === 'r' ? [p.x + p.w, cy] : side === 't' ? [p.x + p.w / 2, p.y] : side === 'b' ? [p.x + p.w / 2, p.y + p.h] : [p.x + p.w / 2, cy]; };
    let svg = ''; let plus = '';
    L.lines.forEach(l => {
      if (l.k === 'seq' || l.k === 'br') {
        const [x1, y1] = c(l.from, 'r'); const [x2, y2] = c(l.to, 'l');
        const d = l.k === 'br' ? `M${x1},${y1} L${x1 + 14},${y1} L${x1 + 14},${y2} L${x2},${y2}` : `M${x1},${y1} L${x2},${y2}`;
        const bsel = l.k === 'br' && sel.k === 'branch' && sel.id === l.br.id;
        const ssel = sel.k === 'seq' && sel.from === l.from && sel.to === l.to;
        svg += `<path d="${d}" class="if-seq ${bsel || ssel ? 'sel' : ''}" marker-end="url(#ifArrow)"/><path d="${d}" class="if-seqhit" data-from="${l.from}" data-to="${l.to}"/>`;
        { const sm = U().sim || {}; const mx = l.k === 'br' ? x2 - 34 : (x1 + x2) / 2; const my = y2; const key = l.from + '>' + l.to;
          if (sm.start === key) plus += `<a class="if-simm start" style="left:${mx - 12}px;top:${my - 32}px" data-simk="start" title="Start Point: choose to edit the simulation input">${I('flag')}</a>`;
          if (sm.end === key) plus += `<a class="if-simm end" style="left:${mx - 12}px;top:${my - 32}px" data-simk="end" title="End Point">${I('stop')}</a>`;
          if (sm.res && sm.res.trace.some(t => t.id === l.to)) plus += `<a class="if-simm env" style="left:${mx - 11}px;top:${my - 11}px" data-env="${l.to}" title="Message content">${I('email')}</a>`;
          if (ssel) plus += `<div class="if-ctx" style="left:${mx + 14}px;top:${my - 44}px"><a data-simact="start" title="Add Start Point">${I('flag')}</a><a data-simact="end" title="Add End Point">${I('stop')}</a>${sm.start === key || sm.end === key ? `<a data-simact="rm" title="Remove Simulation Point">${I('decline')}</a>` : ''}</div>`; }
        if (l.k === 'br') svg += `<text x="${x1 + 20}" y="${y2 - 6}" class="if-brl" data-br="${l.br.id}" data-node="${l.node.id}">${esc(l.br.name)}${l.br.def ? ' (Default)' : ''}</text>`;
        if (place && edit && !isEventPlace(place)) { const px = l.k === 'br' ? x2 - 22 : (x1 + x2) / 2; const py = y2; const gi = l.gap.i; plus += `<a class="if-plus" style="left:${px - 11}px;top:${py - 11}px" data-gap="${esc(l.k === 'br' ? l.gap.router.id + '|' + l.br.id : '')}" data-after="${esc(l.from)}" data-to="${esc(l.to)}" title="Place here">${I('add')}</a>`; void gi; }
      } else {
        const fromPart = m.parts.find(p => p.id === l.from); const toPart = m.parts.find(p => p.id === l.to);
        let [x1, y1] = fromPart ? c(l.from, 'r') : c(l.from, toPart && P[l.to].x > P[l.from].x ? 'r' : 'b'); let [x2, y2] = toPart ? c(l.to, 'l') : c(l.to, 'l');
        if (fromPart && !toPart) { [x2, y2] = c(l.to, 't'); x2 = P[l.to].x + P[l.to].w / 2; y2 = P[l.to].y; if (P[l.to].h <= EV + 1) { [x2, y2] = c(l.to, 'l'); } }
        if (toPart && !fromPart) { const nb = P[l.from]; [x1, y1] = [nb.x + nb.w, nb.cy !== undefined ? nb.cy : nb.y + nb.h / 2]; }
        const mx = (x1 + x2) / 2; const lx = fromPart ? x1 + 27 : toPart ? x2 - 27 : mx; const ly = fromPart ? y1 - 6 : toPart ? y2 - 6 : (y1 + y2) / 2 - 6; const s2 = sel.k === 'chan' && sel.id === l.chan.id;
        svg += `<path d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" class="if-msg ${s2 ? 'sel' : ''}" marker-end="url(#ifArrowO)" data-chan="${l.chan.id}"/><text x="${lx}" y="${ly}" class="if-chl ${s2 ? 'sel' : ''}" data-chan="${l.chan.id}" text-anchor="middle">${esc(l.chan.adapter)}</text>`;
      }
    });
    if (conn && conn.at) { /* drawing feedback is the hint strip */ }
    let html = '';
    L.boxes.forEach(b => { const s = sel.k === 'pool' && sel.id === b.pool.id; html += `<div class="if-pool ${b.pool.kind} ${s ? 'sel' : ''} ${place && place.startsWith('_esp') && edit ? 'target' : ''}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px" data-pool="${b.pool.id}"><div class="if-ph">${b.pool.kind === 'ip' ? '<img src="img/logo.svg" alt="" class="if-sap">' : I('process', 'if-lipi')}<span>${esc(b.pool.name)}</span></div>${b.esp ? `<div class="if-esp" style="left:${b.esp.x - b.x}px;top:${b.esp.y - b.y}px;width:${b.esp.w}px;height:${b.esp.h}px"><span>${esc(b.pool.esp.name)}</span></div>` : ''}</div>`; });
    Object.values(m.nodes).forEach(n => { const p = P[n.id]; if (!p) return; const s = ST[n.t]; const on = sel.k === 'node' && sel.id === n.id; const tgt = place && edit && isEventPlace(place) && eventTarget(place, n, m);
      const ch = m.chans.find(x => x.to === n.id || x.from === n.id); const warnTri = n.t === 'startMsg' && !ch && poolOf(m, n.id) && poolOf(m, n.id).kind === 'ip';
      if (s.shape === 'task') html += `<div class="if-node task ${on ? 'sel' : ''}" data-node="${n.id}" data-t="${n.t}" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px">${I(s.icon, 'if-ti')}<span>${esc(n.cfg.name)}</span></div>`;
      else if (s.shape === 'gw') html += `<div class="if-node gw ${on ? 'sel' : ''}" data-node="${n.id}" data-t="${n.t}" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px"><div class="if-dia">${n.t === 'router' ? '<b>×</b>' : n.t === 'join' ? '<b>+</b>' : '<b>+</b>'}</div><label>${esc(n.cfg.name)}</label></div>`;
      else html += `<div class="if-node ev ${s.ev} ${on ? 'sel' : ''} ${tgt ? 'target' : ''}" data-node="${n.id}" data-t="${n.t}" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px">${I(s.icon)}${warnTri ? '<ui5-icon name="warning" class="if-warn"></ui5-icon>' : ''}<label>${esc(n.cfg.name)}</label></div>`;
      if (on && edit) html += ctxIcons(n, p, m);
    });
    m.parts.forEach(pt => { const p = P[pt.id]; const on = sel.k === 'part' && sel.id === pt.id; const tgt = conn && conn.from && pt.kind === 'r' && conn.kind !== 'sender';
      html += `<div class="if-part ${on ? 'sel' : ''} ${tgt ? 'target' : ''}" data-part="${pt.id}" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px"><div class="if-pth">${I('it-system')}<span>${esc(pt.name)}</span></div></div>`;
      if (on && edit) html += `<div class="if-ctx" style="left:${p.x + p.w + 6}px;top:${p.y + 20}px">${pt.kind === 's' ? `<a data-act="connect" title="Connect to a start event or a Poll Enrich step">${I('arrow-right')}</a>` : ''}<a data-act="delete" title="Delete">${I('delete')}</a></div>`; });
    return `<div class="if-cvw"><div class="if-canvas" id="ifCanvas"><div class="if-zoom" style="transform:scale(${z});width:${L.width}px;height:${L.height}px">
      <svg class="if-svg" width="${L.width}" height="${L.height}"><defs><marker id="ifArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#4c6a8c"/></marker><marker id="ifArrowO" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L10,5 L0,10" fill="none" stroke="#4c6a8c" stroke-width="1.5"/></marker></defs>${svg}</svg>${html}${plus}</div>
      </div><div class="if-nav">${['slim-arrow-up', 'slim-arrow-left', 'slim-arrow-right', 'slim-arrow-down'].map(i => `<a data-pan="${i}">${I(i)}</a>`).join('')}<b></b></div>
      <div class="if-zbtn"><a id="ifZoomIn" title="Zoom In">${I('zoom-in')}</a><a id="ifZoomOut" title="Zoom Out">${I('zoom-out')}</a><span>${Math.round(z * 100)}%</span></div></div>`;
  }
  const isEventPlace = p => { const k = p.split(':')[0]; return ST[k] && ST[k].shape === 'ev' && ST[k].ev !== 'mid'; };
  const eventTarget = (place, n, m) => { const k = place.split(':')[0]; const s = ST[k]; const ns = ST[n.t]; if (ns.shape !== 'ev') return false; if (s.ev === 'start') return ns.ev === 'start'; if (s.ev === 'end') return ns.ev === 'end'; return false; };
  function ctxIcons(n, p, m) {
    const s = ST[n.t]; const canConnect = s.call || n.t === 'endMsg';
    return `<div class="if-ctx" style="left:${p.x + p.w + 6}px;top:${p.y - 6}px"><a data-act="info" title="Information">${I('hint')}</a>${s.shape === 'task' ? `<a data-act="copy" title="Copy">${I('copy')}</a>` : ''}${canConnect ? `<a data-act="connect" title="${s.call === 'poll' ? 'Connect to a sender' : 'Connect to a receiver'}">${I('arrow-right')}</a>` : ''}${(s.call === 'sync' || s.call === 'async') && U().sim ? `<a data-act="simresp" title="Simulation Response">${I('response')}</a>` : ''}${s.script ? `<a data-act="script" title="${n.cfg.file ? 'Open script' : 'Create script'}">${I('syntax')}</a>` : ''}<a data-act="delete" title="Delete">${I('delete')}</a></div>`;
  }

  /* ---------- palette ---------- */
  function palette(edit) {
    const dis = edit ? '' : 'disabled';
    const btn = (k, icon, title) => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(title)}" ${dis} class="if-pal" data-pal="${k}"></ui5-button>`;
    const groups = IS.PALETTE.map(([k, icon, title]) => btn(k, icon, title)).join('');
    return `<div class="if-palette" id="ifPalette">${btn('_copy', 'copy', 'Copy')}${btn('_paste', 'paste', 'Paste')}<span class="if-sep"></span>${groups}<span class="if-sep"></span><ui5-button design="Transparent" icon="media-play" tooltip="Run Simulation" class="if-pal" data-pal="_simrun"></ui5-button><ui5-button design="Transparent" icon="reset" tooltip="Clear Simulation" class="if-pal" data-pal="_simclr"></ui5-button><ui5-button design="Transparent" icon="sys-help" tooltip="Context-Sensitive Help" class="if-pal" data-pal="_help"></ui5-button><span class="grow"></span><ui5-input id="ifPalQ" placeholder="Search for steps and adapters" show-clear-icon ${dis}><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>`;
  }
  function palMenu(el, key) {
    const g = IS.PALETTE.find(x => x[0] === key); if (!g) return;
    const pop = document.createElement('ui5-popover'); pop.className = 'if-pop'; pop.setAttribute('placement', 'Bottom'); pop.setAttribute('header-text', g[2]);
    const draw = (entries, back) => { pop.innerHTML = `${back ? `<a class="if-pi back" data-back="1">${I('slim-arrow-left')}<span>${esc(back)}</span></a>` : ''}${entries.map((e, i) => { if (Array.isArray(e) && Array.isArray(e[1])) return `<a class="if-pi" data-sub="${i}">${I(ST[e[1][0].split(':')[0]] ? ST[e[1][0].split(':')[0]].icon : 'folder')}<span>${esc(e[0])}</span>${I('slim-arrow-right', 'if-pir')}</a>`; if (Array.isArray(e)) return `<a class="if-pi" data-k="${e[0]}">${I(e[0] === '_receiver' || e[0] === '_sender' ? 'it-system' : 'process')}<span>${esc(e[1])}</span></a>`; const [k, v] = e.split(':'); return `<a class="if-pi" data-k="${e}">${I(ST[k].icon)}<span>${esc(v || ST[k].l)}</span></a>`; }).join('')}`;
      $$('.if-pi', pop).forEach(a => a.addEventListener('click', () => { if (a.dataset.back) return draw(g[3]); if (a.dataset.sub !== undefined) { const e = entries[+a.dataset.sub]; return draw(e[1], g[2]); } pop.open = false; pick(a.dataset.k); })); };
    draw(g[3]); document.body.appendChild(pop); pop.opener = el; pop.open = true; pop.addEventListener('close', () => pop.remove());
  }
  function pick(k) {
    const m = U().ifW; if (!m) return;
    if (k === '_sender' || k === '_receiver') { const kind = k === '_sender' ? 's' : 'r'; const n = m.parts.filter(p => p.kind === kind).length; m.parts.push({ id: nid('p'), kind, name: (kind === 's' ? 'Sender' : 'Receiver') + (n ? n + 1 : '') }); dirty(); return; }
    if (k === '_ip' || k === '_lip') { const kind = k === '_ip' ? 'ip' : 'lip'; const n = m.pools.filter(p => p.kind === kind).length + 1; const pool = { id: nid('ip'), kind, name: kind === 'ip' ? `Integration Process ${n}` : `Local Integration Process ${n}`, trans: 'Not Required', seq: [], esp: null }; const st = N(m, kind === 'ip' ? 'startMsg' : 'startEvent', { name: 'Start' }); const en = N(m, kind === 'ip' ? 'endMsg' : 'endEvent', { name: 'End' }); pool.seq = [st, en]; m.pools.push(pool); U().ifSel = { k: 'pool', id: pool.id }; dirty(); return; }
    if (k === '_esp') { U().place = '_esp'; render(); toast('Click an integration process to add the exception subprocess'); return; }
    U().place = k; render();
  }
  IS.ifPick = pick;

  /* ---------- editing operations ---------- */
  function dirty() { render(); }
  function insertAt(m, afterId, toId, brKey) {
    const key = U().place; const [k, variant] = key.split(':'); const clip = U().clip;
    let id;
    if (k === '_paste' && clip) { id = nid(); m.nodes[id] = { id, t: clip.t, cfg: Object.assign(clone(clip.cfg), { name: clip.cfg.name + ' 1' }) }; }
    else { id = N(m, k, variant ? Object.assign({ name: variant }, /coder$/.test(k) ? { type: variant } : {}) : {}); }
    let arr, idx;
    if (brKey) { const [rid, bid] = brKey.split('|'); const b = m.nodes[rid].br.find(x => x.id === bid); arr = b.seq; idx = 0; }
    else { const s = findSeq(m, afterId); arr = s.arr; idx = arr.indexOf(afterId) + 1; }
    arr.splice(idx, 0, id);
    if (ST[k] && ST[k].branches) {
      // everything after the router moves into Route 1; Route 2 (default) gets its own end
      const rest = arr.splice(idx + 1); const pool = poolOf(m, id); const endKey = pool && pool.kind === 'lip' ? 'endEvent' : 'endMsg';
      const e2 = N(m, endKey, { name: 'End ' + (Object.values(m.nodes).filter(n => ST[n.t].ev === 'end').length) });
      m.nodes[id].br = [{ id: nid('b'), name: k === 'router' ? 'Route 1' : 'Branch 1', etype: 'Non-XML', cond: '', def: false, seq: rest.length ? rest : [N(m, endKey, { name: 'End' })] }, { id: nid('b'), name: k === 'router' ? 'Route 2' : 'Branch 2', etype: 'Non-XML', cond: '', def: true, seq: [e2] }];
    }
    U().place = null; U().ifSel = { k: 'node', id }; dirty();
  }
  function replaceEvent(m, nodeId) { const [k] = U().place.split(':'); const n = m.nodes[nodeId]; m.chans = m.chans.filter(c => !((c.to === nodeId || c.from === nodeId) && (k === 'timer' || ST[k].ev !== ST[n.t].ev || (k !== 'startMsg' && k !== 'endMsg')))); n.t = k; n.cfg = Object.assign(defCfg(k), { name: n.cfg.name }); U().place = null; U().ifSel = { k: 'node', id: nodeId }; dirty(); }
  function deleteSel(m) {
    const s = U().ifSel || {};
    if (s.k === 'chan') { m.chans = m.chans.filter(c => c.id !== s.id); }
    else if (s.k === 'part') { m.parts = m.parts.filter(p => p.id !== s.id); m.chans = m.chans.filter(c => c.from !== s.id && c.to !== s.id); }
    else if (s.k === 'pool') { const p = m.pools.find(x => x.id === s.id); if (m.pools.filter(x => x.kind === 'ip').length === 1 && p.kind === 'ip') return toast('An integration flow needs at least one integration process'); const ids = new Set(); allSeqs(m).filter(q => q.ctx.pool === p).forEach(q => q.arr.forEach(i => ids.add(i))); ids.forEach(i => delete m.nodes[i]); m.chans = m.chans.filter(c => !ids.has(c.from) && !ids.has(c.to)); m.pools = m.pools.filter(x => x !== p); }
    else if (s.k === 'branch') { const r = m.nodes[s.node]; if (r.br.length <= 2) return toast('A router needs at least two routes. Delete the router instead.'); const b = r.br.find(x => x.id === s.id); b.seq.forEach(i => delete m.nodes[i]); r.br = r.br.filter(x => x !== b); if (!r.br.some(x => x.def)) r.br[r.br.length - 1].def = true; }
    else if (s.k === 'node') {
      const n = m.nodes[s.id]; const q = findSeq(m, s.id); if (!q) return;
      const i = q.arr.indexOf(s.id);
      if (ST[n.t].shape === 'ev' && ST[n.t].ev !== 'mid') { if (i === 0 && q.ctx.esp) { /* allowed */ } else return toast('Start and end events can\'t be deleted. Replace them with another event from the palette.'); }
      if (n.br) { const keep = n.br.find(b => !b.def) || n.br[0]; n.br.filter(b => b !== keep).forEach(b => b.seq.forEach(x => delete m.nodes[x])); q.arr.splice(i, 1, ...keep.seq); }
      else q.arr.splice(i, 1);
      delete m.nodes[s.id]; m.chans = m.chans.filter(c => c.from !== s.id && c.to !== s.id);
      if (q.ctx.esp && !q.arr.length) q.ctx.pool.esp = null;
    } else return toast('Select an element on the canvas first');
    U().ifSel = null; dirty();
  }
  function startConnect(m, fromId, kind) { U().conn = { from: fromId, kind }; render(); }
  function finishConnect(m, targetId) {
    const c = U().conn; U().conn = null;
    const tPart = m.parts.find(p => p.id === targetId); const tNode = m.nodes[targetId];
    if (c.kind === 'sender') { if (!tNode || !(tNode.t === 'startMsg' || tNode.t === 'pollEnrich')) { render(); return toast('Connect a sender to a Start Message event or a Poll Enrich step'); } if (m.chans.some(x => x.to === targetId && tNode.t === 'startMsg')) { render(); return toast('This start event already has a sender channel'); } adapterDialog(m, 's', name => { m.chans.push({ id: nid('c'), from: c.from, to: targetId, adapter: name, cfg: IS.adapterDefaults(name, tNode.t === 'pollEnrich' ? 'r' : 's'), name }); U().ifSel = { k: 'chan', id: m.chans[m.chans.length - 1].id }; U().sheet = Math.max(U().sheet || 0, 1); render(); }, tNode.t === 'pollEnrich'); return; }
    if (!tPart || tPart.kind !== 'r') { render(); return toast('Connect this element to a Receiver'); }
    const from = m.nodes[c.from]; if (m.chans.some(x => x.from === c.from)) { render(); return toast('This step already has a channel. Delete it first to connect another receiver.'); }
    adapterDialog(m, 'r', name => { m.chans.push({ id: nid('c'), from: c.from, to: targetId, adapter: name, cfg: IS.adapterDefaults(name, 'r'), name }); U().ifSel = { k: 'chan', id: m.chans[m.chans.length - 1].id }; U().sheet = Math.max(U().sheet || 0, 1); render(); }, from && from.t === 'pollEnrich');
  }
  function adapterDialog(m, dir, done, poll) {
    const list = poll ? ['FTP', 'Mail', 'SFTP', 'SuccessFactors'] : dir === 's' ? IS.SENDER_ADAPTERS : IS.RECEIVER_ADAPTERS;
    const { d, close } = dialogShell('Adapter Type', 'sm');
    const step2 = base => { const protos = (IS.PROTOCOLS[base] || []).filter(p => dir === 'r' || IS.ADAPTERS[p].dir !== 'r'); if (!protos.length) { close(); done(base); return; } if (protos.length === 1) { close(); done(protos[0]); return; }
      d.setAttribute('header-text', 'Message Protocol'); d.innerHTML = `<div class="if-adl">${protos.map(p => `<a class="if-ad" data-p="${esc(p)}">${esc(p)}</a>`).join('')}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="ifAdCancel">Cancel</ui5-button></div>`; $('#ifAdCancel', d).addEventListener('click', close); $$('.if-ad', d).forEach(a => a.addEventListener('click', () => { close(); done(a.dataset.p); })); };
    d.innerHTML = `<div class="if-adl" id="ifAdList">${list.map(a => `<a class="if-ad" data-a="${esc(a)}">${I('connected')}<span>${esc(a)}</span></a>`).join('')}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="ifAdCancel">Cancel</ui5-button></div>`;
    $('#ifAdCancel', d).addEventListener('click', close); $$('.if-ad', d).forEach(a => a.addEventListener('click', () => step2(a.dataset.a)));
  }

  /* ---------- property sheet ---------- */
  function fieldHtml(f, cfg, edit, path, m) {
    if (f.show && !f.show(cfg)) return '';
    const v = cfg[f.k]; const id = `pf-${path}-${f.k}`; const lab = `<ui5-label for="${id}" ${f.req ? 'required' : ''} show-colon wrapping-type="Normal">${esc(f.l)}</ui5-label>`;
    const ext = typeof v === 'string' && /^\{\{.+\}\}$/.test(v);
    if (f.t === 'table') return `<div class="if-tblw"><div class="is-ctb"><b>${esc(f.l)}:</b><span class="grow"></span>${edit ? `<ui5-button design="Emphasized" class="if-tadd" data-path="${path}" data-k="${f.k}">Add</ui5-button><ui5-button design="Transparent" class="if-tdel" data-path="${path}" data-k="${f.k}">Delete</ui5-button>` : ''}</div>
      <table class="is-tbl if-ptbl"><tr><th class="cb"></th>${f.cols.map(c => `<th>${esc(c[1])}</th>`).join('')}</tr>${(v || []).map((row, ri) => `<tr><td class="cb">${edit ? `<ui5-checkbox class="if-trow" data-i="${ri}"></ui5-checkbox>` : ''}</td>${f.cols.map(c => `<td>${edit ? (c[2] === 'select' ? `<ui5-select class="if-tc" data-path="${path}" data-k="${f.k}" data-i="${ri}" data-c="${c[0]}">${c[3].map(o => `<ui5-option value="${esc(o)}" ${row[c[0]] === o ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select>` : c[2] === 'check' ? `<ui5-checkbox class="if-tc" data-path="${path}" data-k="${f.k}" data-i="${ri}" data-c="${c[0]}" ${row[c[0]] ? 'checked' : ''}></ui5-checkbox>` : `<ui5-input class="if-tc" data-path="${path}" data-k="${f.k}" data-i="${ri}" data-c="${c[0]}" value="${esc(row[c[0]] || '')}"></ui5-input>`) : esc(c[2] === 'check' ? (row[c[0]] ? 'Yes' : 'No') : row[c[0]] || '')}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${f.cols.length + 1}" class="is-empty">No entries${edit ? '. Choose Add.' : ''}</td></tr>`}</table></div>`;
    let input;
    if (!edit) input = `<span class="if-ro">${f.t === 'check' ? (v ? 'Yes' : 'No') : f.t === 'select' && f.o === 'LIP' ? esc((m.pools.find(p => p.id === v) || {}).name || '') : esc(v === undefined ? '' : v)}</span>`;
    else if (f.t === 'select') { const opts = f.o === 'LIP' ? m.pools.filter(p => p.kind === 'lip').map(p => [p.id, p.name]) : f.o.map(o => [o, o]); input = `<ui5-select id="${id}" class="if-f" data-path="${path}" data-k="${f.k}" data-re="1">${f.o === 'LIP' ? '<ui5-option value="">Select</ui5-option>' : ''}${opts.map(([ov, ol]) => `<ui5-option value="${esc(ov)}" ${String(v) === String(ov) ? 'selected' : ''}>${esc(ol)}</ui5-option>`).join('')}</ui5-select>`; }
    else if (f.t === 'check') input = `<ui5-checkbox id="${id}" class="if-f" data-path="${path}" data-k="${f.k}" data-re="1" ${v ? 'checked' : ''}></ui5-checkbox>`;
    else if (f.t === 'area') input = `<ui5-textarea id="${id}" class="if-f ${f.mono ? 'mono' : ''}" data-path="${path}" data-k="${f.k}" rows="${f.rows || 4}" value="${esc(v)}"></ui5-textarea>`;
    else if (f.t === 'res') input = `<div class="if-res"><ui5-input id="${id}" class="if-f" data-path="${path}" data-k="${f.k}" value="${esc(v)}" readonly></ui5-input><ui5-button design="Transparent" class="if-ressel" data-path="${path}" data-k="${f.k}" data-kind="${f.kind}">Select</ui5-button></div>`;
    else input = `<div class="if-res"><ui5-input id="${id}" class="if-f" data-path="${path}" data-k="${f.k}" value="${esc(v === undefined ? '' : v)}" placeholder="${esc(f.ph || '')}" ${f.t === 'number' ? 'type="Number"' : ''} ${ext ? 'readonly' : ''}></ui5-input>${f.odata ? `<ui5-button design="Transparent" class="if-odsel" data-path="${path}">Select</ui5-button>` : ''}${f.vh === 'cred' || f.vh === 'dest' ? '' : ''}${['text', 'number'].includes(f.t) ? `<ui5-button design="Transparent" icon="${ext ? 'undo' : 'source-code'}" class="if-ext" data-path="${path}" data-k="${f.k}" tooltip="${ext ? 'Remove externalization' : 'Externalize'}"></ui5-button>` : ''}</div>`;
    return `<div class="if-fr">${lab}${input}</div>`;
  }
  function target(m, path) { // path: n.<id> | c.<id> | p.<id> | b.<nodeId>.<brId> | pool.<id> | if
    const [k, a, b] = path.split('.');
    if (k === 'n') return m.nodes[a] && m.nodes[a].cfg; if (k === 'c') return (m.chans.find(c => c.id === a) || {}).cfg; if (k === 'p') return m.parts.find(p => p.id === a); if (k === 'pool') return m.pools.find(p => p.id === a);
    if (k === 'b') return m.nodes[a].br.find(x => x.id === b); if (k === 'esp') return m.pools.find(p => p.id === a).esp; return m.cfg;
  }
  function sheet(p, a, m, edit) {
    const s = U().ifSel || {}; let title = 'Integration Flow'; let tabs = []; let path = 'if';
    const NAMEF = [{ k: 'name', l: 'Name', t: 'text' }];
    if (s.k === 'node' && m.nodes[s.id]) { const n = m.nodes[s.id]; title = ST[n.t].l; path = 'n.' + n.id; tabs = ST[n.t].tabs.map(([t, fs]) => [t, fs]); }
    else if (s.k === 'chan' && m.chans.find(c => c.id === s.id)) { const c = m.chans.find(x => x.id === s.id); const dir = m.parts.find(x => x.id === c.to) ? 'r' : 's'; title = c.adapter; path = 'c.' + c.id;
      tabs = [['General', [{ k: '_info', t: 'info', html: kv([['Name', esc(c.name)], ['Adapter Type', esc(IS.ADAPTERS[c.adapter].base || c.adapter)], ['Direction', dir === 'r' ? 'Receiver' : 'Sender'], ['Transport Protocol', esc(/Mail/.test(c.adapter) ? (dir === 'r' ? 'SMTP' : 'IMAP4') : /SFTP|FTP/.test(c.adapter) ? c.adapter : /JMS|AMQP|Kafka|ProcessDirect/.test(c.adapter) ? 'Not Applicable' : 'HTTPS')], ['Message Protocol', esc(c.adapter.includes(' ') ? c.adapter.split(' ').slice(-2).join(' ') : c.adapter === 'IDoc' ? 'IDoc SOAP' : c.adapter === 'HTTP' || c.adapter === 'HTTPS' ? 'None' : c.adapter)], ['Version', '1.' + (c.adapter.length % 9 + 10)]]) }]], ...IS.adapterTabs(c.adapter, dir)]; }
    else if (s.k === 'env' && U().sim && U().sim.res) { const tr = U().sim.res.trace.find(z => z.id === s.id) || { before: { h: {}, p: {}, body: '' } }; const b = tr.before; title = 'Message Content';
      const tbl = o => `<table class="is-tbl"><tr><th>Name</th><th>Value</th></tr>${Object.entries(o || {}).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('') || '<tr><td colspan="2" class="muted">None</td></tr>'}</table>`;
      tabs = [['Header', [{ k: '_h', t: 'info', html: tbl(b.h) }]], ['Properties', [{ k: '_p', t: 'info', html: tbl(b.p) }]], ['Body', [{ k: '_b', t: 'info', html: `<pre class="is-pre" id="ifSimBody">${esc(b.body || '')}</pre>${U().sim.res.status !== 'Completed' && tr.step === 'End Point' ? '' : ''}` }]]]; }
    else if (s.k === 'seq') { title = 'Sequence Flow'; tabs = [['General', [{ k: '_i', t: 'info', html: `${kv([['From', esc((m.nodes[s.from] || {}).cfg?.name || '')], ['To', esc((m.nodes[s.to] || {}).cfg?.name || '')]])}<p class="muted small">Use the icons next to the connection to add a simulation start point or end point. Then choose Run Simulation in the palette.</p>` }]]]; }
    else if (s.k === 'part' && m.parts.find(x => x.id === s.id)) { const pt = m.parts.find(x => x.id === s.id); title = pt.kind === 's' ? 'Sender' : 'Receiver'; path = 'p.' + pt.id; tabs = [['General', NAMEF]]; }
    else if (s.k === 'pool' && m.pools.find(x => x.id === s.id)) { const pl = m.pools.find(x => x.id === s.id); title = pl.kind === 'ip' ? 'Integration Process' : 'Local Integration Process'; path = 'pool.' + pl.id; tabs = [['General', NAMEF], ['Processing', [{ k: 'trans', l: 'Transaction Handling', t: 'select', o: ['Not Required', 'Required for JDBC', 'Required for JMS'] }]]]; }
    else if (s.k === 'branch' && m.nodes[s.node]) { const r = m.nodes[s.node]; title = 'Route'; path = `b.${r.id}.${s.id}`; tabs = [['General', NAMEF], ['Processing', r.t === 'router' ? [{ k: 'etype', l: 'Expression Type', t: 'select', o: ['XML', 'Non-XML'] }, { k: 'cond', l: 'Condition', t: 'text', show: c => !c.def }, { k: 'def', l: 'Default Route', t: 'check' }] : [{ k: 'def', l: 'Default Branch', t: 'check' }]]]; }
    else { U().ifSel = null; tabs = [['Runtime Configuration', [{ k: 'profile', l: 'Runtime Profile', t: 'select', o: IS.runtimeProfiles ? IS.runtimeProfiles(m.cfg.profile || IS.profOf(a)) : ['Cloud Integration', 'Edge Integration Cell'] }, { k: '_pw', t: 'info', html: profWarn(m, a) }, { k: 'nsmap', l: 'Namespace Mapping', t: 'text', ph: 'xmlns:ns0=https://example.com/order' }, { k: 'mpl', l: 'Message Processing Log', t: 'select', o: ['All Events', 'Error Events', 'No Logging'] }, { k: 'allowed', l: 'Allowed Header(s)', t: 'text', ph: 'Header1|Header2 or *' }, { k: 'session', l: 'HTTP Session Reuse', t: 'select', o: ['None', 'On Integration Flow', 'On Exchange'] }]], ['Error Configuration', [{ k: 'retEx', l: 'Return Exception to Sender', t: 'check' }, { k: '_h', t: 'info', html: '<p class="muted small">Not recommended: internal details of the runtime can be exposed. When deselected, the sender gets an error template with the message processing log ID.</p>' }]], ['References', 'refs'], ['Externalized Parameters', 'ext'], ['Problems', 'problems'], ['Deployment Status', 'deploy'], ['Design Guidelines', 'dg']]; }
    const tabNames = tabs.map(t => t[0]); let cur = U().sheetTab && tabNames.includes(U().sheetTab) ? U().sheetTab : tabNames[0];
    const cfg = target(m, path) || {};
    const t = tabs.find(x => x[0] === cur); let body = '';
    if (t[1] === 'refs') body = refsView(m);
    else if (t[1] === 'ext') body = extView(a, m, edit);
    else if (t[1] === 'problems') body = problemsView(m, a);
    else if (t[1] === 'deploy') body = deployView(p, a);
    else if (t[1] === 'dg') body = dgView(m, a);
    else body = `<div class="if-form">${t[1].map(f => f.t === 'info' ? f.html : fieldHtml(f, cfg, edit && !(p.mode !== 'Editable'), path, m)).join('')}</div>`;
    if (U().sheet === undefined && U().ifSel) U().sheet = 1; const lvl = U().sheet || 0; // starts minimized as in the real editor; 0 minimized, 1 normal, 2 maximized
    const probs = problems(m, a); const nErr = probs.filter(x => x.sev === 'Error').length;
    return `<div class="if-sheet lvl${lvl}" id="ifSheet"><div class="if-sh"><span class="if-handle"></span><b>${esc(title)}</b>${path === 'if' && nErr ? `<ui5-tag design="Negative" id="ifErrTag">${nErr} error${nErr > 1 ? 's' : ''}</ui5-tag>` : ''}<span class="grow"></span><ui5-button design="Transparent" icon="sys-help" tooltip="Help" id="ifShHelp"></ui5-button><ui5-button design="Transparent" icon="${lvl === 0 ? 'navigation-up-arrow' : 'exit-full-screen'}" tooltip="${lvl === 0 ? 'Restore' : 'Minimize'}" id="ifShMin"></ui5-button><ui5-button design="Transparent" icon="${lvl === 2 ? 'exit-full-screen' : 'full-screen'}" tooltip="${lvl === 2 ? 'Restore' : 'Maximize'}" id="ifShMax"></ui5-button></div>
      ${lvl ? `<div class="is-tabs if-stabs" id="ifSheetTabs">${tabNames.map(n => `<a class="${n === cur ? 'on' : ''}" data-tab="${esc(n)}">${esc(n)}${n === 'Problems' && probs.length ? ` (${probs.length})` : ''}</a>`).join('')}</div><div class="if-sb">${body}</div>` : ''}</div>`;
  }
  function refsView(m) {
    const rows = []; Object.entries(m.res).forEach(([k, o]) => Object.keys(o).forEach(n => rows.push([n, { script: 'Script', xsd: 'XSD', wsdl: 'WSDL', mmap: 'Message Mapping', xsl: 'XSLT' }[k], 'Local', Object.values(m.nodes).filter(x => Object.values(x.cfg).includes(n)).map(x => x.cfg.name).join(', ')])));
    Object.values(m.nodes).forEach(n => Object.values(n.cfg).forEach(v => { if (typeof v === 'string' && v.startsWith('global:')) rows.push([v.slice(7), 'Script', 'Global (Script Collection)', n.cfg.name]); }));
    return `<table class="is-tbl"><tr><th>Name</th><th>Type</th><th>Source</th><th>Used By</th></tr>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="4" class="is-empty">No references. Scripts, mappings and schemas you add to steps appear here.</td></tr>'}</table>`;
  }
  function extView(a, m, edit) {
    const used = new Set(((JSON.stringify(m.nodes) + JSON.stringify(m.chans)).match(/\{\{[A-Za-z0-9_.-]+\}\}/g) || []).map(x => x.slice(2, -2)));
    const keys = [...new Set([...Object.keys(m.ext), ...used])];
    return `<div class="is-ctb"><ui5-input id="ifExtQ" placeholder="Filter by Name/Value" class="is-search"></ui5-input><span class="grow"></span>${edit ? `<ui5-button design="Transparent" id="ifExtRm" data-cb="${cb(() => { Object.keys(m.ext).forEach(k => { if (!used.has(k)) delete m.ext[k]; }); render(); })}">Remove Unused</ui5-button>` : ''}</div>
      <table class="is-tbl" id="ifExtTbl"><tr><th>Name</th><th>Default Value</th><th>Configured Value</th><th>Used</th></tr>${keys.map(k => `<tr data-n="${esc(k)}"><td><b>${esc(k)}</b></td><td>${edit ? `<ui5-input class="if-extdef" data-k="${esc(k)}" value="${esc((m.ext[k] || {}).def || '')}"></ui5-input>` : esc((m.ext[k] || {}).def || '')}</td><td>${esc((a.ext || {})[k] || '')}</td><td>${used.has(k) ? 'Yes' : 'No'}</td></tr>`).join('') || '<tr><td colspan="4" class="is-empty">No externalized parameters. In edit mode, choose the Externalize icon next to a field to turn its value into a parameter.</td></tr>'}</table>`;
  }
  function problemsView(m, a) {
    const P = problems(m, a);
    return `<table class="is-tbl" id="ifProblems"><tr><th>Severity</th><th>Description</th><th>Element</th></tr>${P.map((x, i) => `<tr class="is-row" data-pi="${i}"><td><ui5-tag design="${x.sev === 'Error' ? 'Negative' : 'Critical'}">${x.sev}</ui5-tag></td><td>${esc(x.msg)}</td><td>${esc(x.el || '')}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No problems found.</td></tr>'}</table>`;
  }
  function deployView(p, a) {
    const r = a.rt;
    return r ? kv([['Runtime Profile', esc(IS.profOf ? IS.profOf(a) : a.profile || 'Cloud Integration')], ['Deployed By', esc(r.by)], ['Deployed On', fmtDate(r.at)], ['Deployment Status', 'Deployed'], ['Deployed Version', esc(r.ver)], ['Runtime Status', `<ui5-tag design="${r.status === 'Started' ? 'Positive' : r.status === 'Error' ? 'Negative' : 'Information'}" id="ifRtStatus">${esc(r.status)}</ui5-tag>`], ...(r.endpoint ? [['Endpoint', `<span class="mono small">${esc(r.endpoint)}</span>`]] : [])]) + (IS.pages['monitor/integrations'] ? `<p><a href="${H('monitor', 'integrations', 'content', a.aid)}" id="ifToMonitor">Navigate to Monitor Integration Content</a></p>` : '')
      : kv([['Runtime Profile', esc(IS.profOf ? IS.profOf(a) : a.profile || 'Cloud Integration')], ['Deployment Status', 'Not Deployed']]);
  }
  const profWarn = (m, a) => { const pr = m.cfg.profile || IS.profOf(a); return IS.profileEnabled && !IS.profileEnabled(pr) ? `<ui5-message-strip design="Critical" hide-close-button id="ifProfOff">The runtime profile ${esc(pr)} is disabled in Settings › Integrations › Runtime Profiles. Select an enabled profile.</ui5-message-strip>` : ''; };

  /* ---------- design guidelines ----------
     SAP Help "Design Guidelines" (Settings › Integrations), "Design Guidelines View", "Integration Flow Design Guidelines".
     Each guideline: app(m) = applicable to this flow, check(m) = { ok, exp (expected), act (actual) } for Analyse. */
  const tasksOf = m => Object.values(m.nodes).filter(n => ST[n.t] && ST[n.t].shape === 'task' && findSeq(m, n.id));
  const rcvCh = m => m.chans.filter(c => m.parts.some(p => p.id === c.to));
  const sndCh = m => m.chans.filter(c => m.parts.some(p => p.id === c.from));
  const scriptsOf = m => tasksOf(m).filter(n => ST[n.t].script);
  const scriptSrc = (m, n) => { const f = String(n.cfg.file || ''); return f.startsWith('global:') ? '' : String((m.res.script || {})[f] || ''); };
  const addrOf = (m, c) => String(c.cfg.addr || c.cfg.url || '').replace(/\{\{([^}]+)\}\}/g, (x, k) => (m.ext[k] || {}).def || x);
  const chName = (m, c) => { const p = m.parts.find(x => x.id === c.to || x.id === c.from); return p ? `${p.name} (${c.adapter})` : c.adapter; };
  const nNames = list => list.map(n => n.cfg.name).join(', ');
  const DB_STEPS = ['dsWrite', 'dsGet', 'dsSelect', 'dsDelete', 'writeVars', 'persist', 'aggregator', 'idemCall'];
  const R = (ok, exp, act) => ({ ok: !!ok, exp, act });
  const pw = c => /Basic|Password/.test(c.cfg.authn || '');
  IS.DG = [
    { id: 'steps', cat: 'Keep Readability in Mind', name: 'Limit the number of steps in an integration flow', sev: 'Low', tip: 'More than 25 flow steps make a flow hard to read and to change. Move parts into local integration processes, or split the flow into several flows that call each other with ProcessDirect.',
      app: () => true, check: m => { const n = tasksOf(m).length; return R(n <= 25, 'At most 25 flow steps', `${n} flow steps`); } },
    { id: 'names', cat: 'Keep Readability in Mind', name: 'Give flow steps meaningful names', sev: 'Low', tip: 'Rename steps that still have their default name, for example Content Modifier, so that others see what each step does without opening it.',
      app: m => tasksOf(m).length > 0, check: m => { const d = tasksOf(m).filter(n => n.cfg.name === ST[n.t].l || (n.cfg.type && n.cfg.name === n.cfg.type)); return R(!d.length, 'Every step has a name that says what it does', d.length ? `Default names: ${nNames(d)}` : 'All steps have their own names'); } },
    { id: 'esp', cat: 'Handle Errors Gracefully', name: 'Handle errors in an exception subprocess', sev: 'Medium', tip: 'Add an exception subprocess to each integration process, so that errors are caught and handled in a controlled way, for example logged, answered with an error message or sent to an alert channel.',
      app: m => m.pools.some(p => p.kind === 'ip'), check: m => { const miss = m.pools.filter(p => p.kind === 'ip' && !p.esp); return R(!miss.length, 'An exception subprocess in every integration process', miss.length ? `No exception subprocess: ${miss.map(p => p.name).join(', ')}` : 'Every integration process has one'); } },
    { id: 'retex', cat: 'Apply the Highest Security Standards', name: 'Return no exception details to the sender', sev: 'High', tip: 'Deselect Return Exception to Sender on the Error Configuration tab. The sender then gets an error template with the message processing log ID instead of internal details of the runtime.',
      app: m => sndCh(m).length > 0, check: m => R(!m.cfg.retEx, 'Return Exception to Sender: deselected', `Return Exception to Sender: ${m.cfg.retEx ? 'selected' : 'deselected'}`) },
    { id: 'cred', cat: 'Apply the Highest Security Standards', name: 'Keep passwords in User Credentials artifacts', sev: 'High', tip: 'A receiver channel that logs on with user and password needs the name of a deployed User Credentials artifact (Monitor › Security Material) in Credential Name. Never put a password into the flow itself.',
      app: m => rcvCh(m).some(pw), check: m => { const bad = rcvCh(m).filter(c => pw(c) && !String(c.cfg.cred || '').trim()); return R(!bad.length, 'A credential name in every channel with user and password authentication', bad.length ? `No credential name: ${bad.map(c => chName(m, c)).join(', ')}` : 'Every such channel names a credential'); } },
    { id: 'https', cat: 'Apply the Highest Security Standards', name: 'Call receivers on the internet over HTTPS', sev: 'High', tip: 'Use https:// addresses for receivers on the internet, so that messages are encrypted in transit. http:// is fine only for on-premise systems reached through the Cloud Connector (Proxy Type On-Premise).',
      app: m => rcvCh(m).some(c => /^https?:\/\//i.test(addrOf(m, c)) && c.cfg.proxy !== 'On-Premise'), check: m => { const bad = rcvCh(m).filter(c => /^http:\/\//i.test(addrOf(m, c)) && c.cfg.proxy !== 'On-Premise'); return R(!bad.length, 'https:// addresses for receivers on the internet', bad.length ? `http:// used by: ${bad.map(c => `${chName(m, c)} ${addrOf(m, c)}`).join(', ')}` : 'All internet receivers use https://'); } },
    { id: 'csrf', cat: 'Apply the Highest Security Standards', name: 'Keep CSRF protection on for HTTPS senders', sev: 'Medium', tip: 'Select CSRF Protected in HTTPS sender channels. Callers then fetch an X-CSRF-Token first (GET with the header X-CSRF-Token: Fetch), which protects the endpoint against cross-site request forgery.',
      app: m => sndCh(m).some(c => c.adapter === 'HTTPS'), check: m => { const bad = sndCh(m).filter(c => c.adapter === 'HTTPS' && c.cfg.csrf === false); return R(!bad.length, 'CSRF Protected: selected', bad.length ? `CSRF Protected deselected: ${bad.map(c => chName(m, c)).join(', ')}` : 'CSRF Protected is selected'); } },
    { id: 'headers', cat: 'Apply the Highest Security Standards', name: 'Allow only the headers you need', sev: 'Medium', tip: 'Avoid the wildcard * in Allowed Header(s) on the Runtime Configuration tab. List the headers the flow needs, separated by |, so that no unwanted headers are processed.',
      app: m => !!String(m.cfg.allowed || '').trim(), check: m => R(!String(m.cfg.allowed).split('|').some(h => h.trim() === '*'), 'Named headers, for example SAP_ApplicationID|Accept', `Allowed Header(s): ${m.cfg.allowed}`) },
    { id: 'trans', cat: 'Run an Integration Flow Under Well-Defined Boundary Conditions', name: 'Use transaction handling only where it is needed', sev: 'Medium', tip: 'An open transaction holds a database connection (JDBC) or a JMS session for as long as the process runs. Choose Required for JDBC only with data store, variable, persist or aggregator steps, Required for JMS only with JMS adapters, and Not Required otherwise.',
      app: m => m.pools.some(p => p.trans && p.trans !== 'Not Required'), check: m => { const db = Object.values(m.nodes).some(n => DB_STEPS.includes(n.t)); const jms = m.chans.some(c => c.adapter === 'JMS'); const bad = m.pools.filter(p => (p.trans === 'Required for JDBC' && !db) || (p.trans === 'Required for JMS' && !jms)); return R(!bad.length, 'Transaction handling only with steps or adapters that need it', bad.length ? bad.map(p => `${p.name}: ${p.trans} without ${p.trans === 'Required for JMS' ? 'a JMS adapter' : 'a database step'}`).join('; ') : 'Transaction handling fits the steps'); } },
    { id: 'timeout', cat: 'Run an Integration Flow Under Well-Defined Boundary Conditions', name: 'Limit how long the flow waits for receivers', sev: 'Low', tip: 'Keep Timeout (in ms) of receiver channels at 300000 (5 minutes) or less, so that a slow receiver can\'t block the worker threads of the tenant.',
      app: m => rcvCh(m).some(c => c.cfg.timeout !== undefined && c.cfg.timeout !== ''), check: m => { const bad = rcvCh(m).filter(c => c.cfg.timeout !== undefined && c.cfg.timeout !== '' && !(+c.cfg.timeout > 0 && +c.cfg.timeout <= 300000)); return R(!bad.length, 'Timeout (in ms) from 1 to 300000', bad.length ? bad.map(c => `${chName(m, c)}: ${c.cfg.timeout} ms`).join(', ') : 'All timeouts are within the limit'); } },
    { id: 'extaddr', cat: 'Relax Dependencies to External Components', name: 'Externalize the addresses of receivers', sev: 'Low', tip: 'Externalize the address of each receiver channel (Externalize icon next to the field), so that it can be set per tenant with Configure, without editing the flow.',
      app: m => rcvCh(m).some(c => c.cfg.addr || c.cfg.url), check: m => { const bad = rcvCh(m).filter(c => (c.cfg.addr || c.cfg.url) && !/^\{\{.+\}\}$/.test(String(c.cfg.addr || c.cfg.url))); return R(!bad.length, 'Addresses as externalized parameters, for example {{Receiver_Address}}', bad.length ? `Fixed address: ${bad.map(c => chName(m, c)).join(', ')}` : 'All receiver addresses are externalized'); } },
    { id: 'scripts', cat: 'Use Scripting Appropriately', name: 'Prefer standard steps to scripts', sev: 'Low', tip: 'Scripts are harder to maintain and to test than standard steps. Use a Content Modifier, a converter or a mapping where you can, and keep to at most 3 script steps.',
      app: m => scriptsOf(m).length > 0, check: m => { const n = scriptsOf(m).length; return R(n <= 3, 'At most 3 script steps', `${n} script steps`); } },
    { id: 'scriptlog', cat: 'Use Scripting Appropriately', name: 'Don\'t write payloads to the log in scripts', sev: 'Medium', tip: 'messageLog.addAttachmentAsString stores the message body with the message processing log: it fills the monitoring storage and can expose personal data. Remove it, or set the log level Trace for a short time instead.',
      app: m => scriptsOf(m).length > 0, check: m => { const bad = scriptsOf(m).filter(n => /addAttachmentAsString/.test(scriptSrc(m, n))); return R(!bad.length, 'No payload attachments in the message processing log', bad.length ? `addAttachmentAsString in: ${nNames(bad)}` : 'No script writes the payload to the log'); } },
  ];
  const dgOn = g => !IS.dgActive || IS.dgActive(g.id);
  const dgEmit = (act, a, o) => { if (window.PR) PR.emit('is-dg', Object.assign({ act, art: a.name, aid: a.aid }, o || {})); };
  function dgRun(m, a) {
    const rows = IS.DG.filter(dgOn).map(g => { const app = !!g.app(m); const r = app ? g.check(m) : null; return { id: g.id, app, ok: r ? r.ok : null, exp: r ? r.exp : '', act: r ? r.act : '' }; });
    a.dgLast = { at: now(), by: IS.me(), ver: a.version + (a.draft ? ' (Draft)' : ''), rows }; U().dgRan = a.id;
    const skip = a.dgSkip || {}; dgEmit('run', a, { applicable: rows.filter(r => r.app).map(r => r.id), notCompliant: rows.filter(r => r.app && !r.ok && !skip[r.id]).map(r => r.id) });
    commit('Design guidelines executed');
  }
  function dgAnalyse(a, g, r) {
    dgEmit('analyse', a, { id: g.id });
    infoDlg(`Analysis: ${g.name}`, `${kv([['Category', esc(g.cat)], ['Severity', esc(g.sev)], ['Expected', esc(r.exp)], ['Actual', `<b>${esc(r.act)}</b>`]])}<h4>How to comply</h4><p id="ifDgTip">${esc(g.tip)}</p><p class="muted small">Change the integration flow and choose Execute Guidelines again, or skip the guideline with a reason (Skipped Status).</p>`);
  }
  function dgSkipDlg(a, g) {
    const s = (a.dgSkip || {})[g.id]; render(); // the switch keeps the stored state until the dialog is confirmed
    if (!s) form({ title: 'Skip Design Guideline', size: 'sm', intro: `Skip <b>${esc(g.name)}</b> for the integration flow ${esc(a.name)}. The compliance report shows the skip, your reason and your user.`,
      fields: [{ name: 'reason', label: 'Reason', type: 'textarea', rows: 3, req: true }, { name: 'ok', label: 'I confirm that this integration flow doesn\'t need to comply with this design guideline.', type: 'checkbox' }], submit: 'Skip',
      onSubmit: v => { if (!String(v.reason || '').trim()) return 'Enter a reason.'; if (!v.ok) return 'Give your consent to skip the design guideline.'; a.dgSkip = a.dgSkip || {}; a.dgSkip[g.id] = { reason: v.reason.trim(), by: IS.me(), at: now() }; dgEmit('skip', a, { id: g.id }); commit('Design guideline skipped'); return undefined; } });
    else form({ title: 'Revert Skip', size: 'sm', intro: `Apply <b>${esc(g.name)}</b> to ${esc(a.name)} again. ${esc(s.by)} skipped it on ${esc(fmtDate(s.at))}: ${esc(s.reason)}`,
      fields: [{ name: 'ok', label: 'I confirm that the design guideline applies to this integration flow again.', type: 'checkbox' }], submit: 'Revert',
      onSubmit: v => { if (!v.ok) return 'Give your consent to revert the skip.'; delete a.dgSkip[g.id]; dgEmit('revert', a, { id: g.id }); commit('Skip reverted'); return undefined; } });
  }
  function dgReport(a) {
    const L = a.dgLast; if (!L) return; const skip = a.dgSkip || {}; const q = v => `"${String(v === undefined || v === null ? '' : v).replace(/"/g, '""')}"`;
    const lines = [['Integration Flow', a.name], ['ID', a.aid], ['Version', L.ver], ['Executed On', L.at], ['Executed By', L.by], [], ['Design Guideline', 'Category', 'Severity', 'Applicability', 'Compliance', 'Skipped', 'Reason for Skipping', 'Skipped By', 'Expected', 'Actual']];
    L.rows.forEach(r => { const g = IS.DG.find(x => x.id === r.id); if (!g) return; const s = skip[r.id]; lines.push([g.name, g.cat, g.sev, r.app ? 'Applicable' : 'Not Applicable', r.app ? (r.ok ? 'Compliant' : 'Not Compliant') : '', r.app && !r.ok ? (s ? 'Yes' : 'No') : '', s ? s.reason : '', s ? s.by : '', r.exp, r.act]); });
    const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([lines.map(l => l.map(q).join(',')).join('\n')], { type: 'text/csv' })); el.download = `${a.aid}_DesignGuidelinesReport.csv`; el.click();
    dgEmit('report', a); toast('Compliance report downloaded');
  }
  function dgView(m, a) {
    const act = IS.DG.filter(dgOn); const L = a.dgLast; const skip = a.dgSkip || {};
    const bar = `<div class="is-ctb"><ui5-button design="Emphasized" id="ifDgRun" ${act.length ? '' : 'disabled'} data-cb="${cb(() => dgRun(m, a))}">Execute Guidelines</ui5-button><ui5-button design="Transparent" icon="download" id="ifDgReport" ${L ? '' : 'disabled'} data-cb="${cb(() => dgReport(a))}">Download Report</ui5-button><span class="grow"></span>${L ? `<span class="muted small" id="ifDgLast">Last run ${esc(fmtDate(L.at))} by ${esc(L.by)} (version ${esc(L.ver)})</span>` : ''}</div>`;
    if (!act.length) return `${bar}<p class="muted" id="ifDgNone">No design guidelines are active in this tenant. A tenant administrator activates them in Settings › Integrations › Design Guidelines.</p>`;
    if (!L) return `${bar}<p class="muted">Choose Execute Guidelines to check the integration flow against the ${act.length} design guidelines that are active in your tenant. Only the guidelines that apply to this flow are checked.</p>`;
    const rows = L.rows.filter(r => IS.DG.some(g => g.id === r.id)); const appl = rows.filter(r => r.app); const bad = appl.filter(r => !r.ok); const open = bad.filter(r => !skip[r.id]);
    const sum = `<ui5-message-strip design="${open.length ? 'Negative' : 'Positive'}" hide-close-button id="ifDgSum">${open.length ? `${plural(open.length, 'applicable design guideline')} ${open.length === 1 ? 'is' : 'are'} not compliant.` : 'The integration flow complies with all applicable design guidelines.'} ${appl.length} of ${rows.length} applicable, ${appl.length - bad.length} compliant${bad.length - open.length ? `, ${bad.length - open.length} skipped` : ''}.</ui5-message-strip>`;
    const row = r => { const g = IS.DG.find(x => x.id === r.id); const s = skip[r.id]; const nc = r.app && !r.ok;
      return `<tr data-dg="${r.id}"><td>${esc(g.name)}<div class="muted small">${esc(g.cat)}</div></td><td>${esc(g.sev)}</td><td>${r.app ? 'Applicable' : 'Not Applicable'}</td><td>${r.app ? `<ui5-tag design="${r.ok ? 'Positive' : 'Negative'}">${r.ok ? 'Compliant' : 'Not Compliant'}</ui5-tag>` : '-'}</td>
        <td>${nc ? `<div class="if-dgsk"><ui5-switch class="if-dgskip" data-id="${r.id}" ${s ? 'checked' : ''} accessible-name="Skipped" data-cb="${cb(() => dgSkipDlg(a, g))}"></ui5-switch><span>${s ? 'Yes' : 'No'}</span>${s ? `<ui5-icon name="hint" class="if-dginfo" data-id="${r.id}" title="${esc(`Skipped by ${s.by} on ${fmtDate(s.at)}. Reason: ${s.reason}`)}" data-cb="${cb(() => infoDlg('Skipped Design Guideline', kv([['Design Guideline', esc(g.name)], ['Skipped By', esc(s.by)], ['Skipped On', esc(fmtDate(s.at))], ['Reason', esc(s.reason)]])))}"></ui5-icon>` : ''}</div>` : ''}</td>
        <td>${nc ? `<a class="if-dgan" data-id="${r.id}" data-cb="${cb(() => dgAnalyse(a, g, r))}">Analyse</a>` : ''}</td></tr>`; };
    return `${bar}${sum}<table class="is-tbl" id="ifDgTbl"><tr><th>Design Guideline</th><th>Severity</th><th>Applicability</th><th>Compliance</th><th>Skipped Status</th><th>Action</th></tr>${rows.map(row).join('')}</table>`;
  }

  /* ---------- page ---------- */
  IS.iflowPage = (p, a, ctx) => {
    const dev = IS.canDesign(); const editable = p.mode === 'Editable'; const edit = U().ifEdit === a.id;
    if (!a.model) a.model = IS.tplModel('empty', a.name);
    const mc = a.model.cfg = a.model.cfg || {}; if (!mc.profile) mc.profile = a.profile || 'Cloud Integration'; if (!['All Events', 'Error Events', 'No Logging'].includes(mc.mpl)) mc.mpl = { None: 'No Logging', Error: 'Error Events' }[mc.mpl] || 'All Events';
    if (edit && (!U().ifW || U().ifWid !== a.id)) { U().ifW = clone(a.model); U().ifWid = a.id; }
    const m = edit ? U().ifW : a.model;
    const acts = edit ? B('Save', () => saveIflow(p, a, false), 'Emphasized', 'id="ifSave"') + B('Save as version', () => saveIflow(p, a, true), 'Transparent', 'id="ifSaveV"') + B('Deploy', () => { saveIflow(p, a, false, true); IS.deploy(p, a); }, 'Transparent', 'id="ifDeploy"') + B('Cancel', cancelEdit, 'Transparent', 'id="ifCancel"')
      : (dev && editable ? B('Edit', () => { U().ifEdit = a.id; U().ifW = null; U().ifSel = null; render(); }, 'Emphasized', 'id="ifEdit"') : '') + (dev ? B('Configure', () => IS.configure(p, a), 'Transparent', 'id="ifConfigure"') + B('Deploy', () => IS.deploy(p, a), 'Transparent', 'id="ifDeploy"') : '') + `<ui5-button design="Transparent" icon="overflow" id="ifMore" data-cb="${cb(el => showMenu(el, [{ label: 'Delete', icon: 'delete', disabled: !(dev && editable), fn: () => confirmDlg('Delete', `Delete the integration flow <b>${esc(a.name)}</b>?`, () => { p.arts = p.arts.filter(x => x !== a); IS.touch(p); commit('Integration flow deleted'); go(H('design', 'integrations', p.id, 'artifacts')); }, 'Delete', true) }, { label: 'View metadata', icon: 'hint', fn: () => go(H('design', 'integrations', p.id, 'artifacts')) }]))}"></ui5-button>`;
    const hint = U().place ? `<ui5-message-strip id="ifPlaceHint" design="Information" hide-close-button>${U().place === '_esp' ? 'Click an integration process to add an exception subprocess.' : isEventPlace(U().place) ? `Click a highlighted ${ST[U().place.split(':')[0]].ev} event to replace it with ${esc(ST[U().place.split(':')[0]].l)}.` : `Click a <b>+</b> on a connection to place ${esc(U().place === '_paste' ? 'the copied step' : (U().place.split(':')[1] || ST[U().place.split(':')[0]].l))}.`} <a id="ifPlaceCancel">Cancel</a></ui5-message-strip>`
      : U().conn ? `<ui5-message-strip id="ifConnHint" design="Information" hide-close-button>${U().conn.kind === 'sender' ? 'Click the Start Message event (or a Poll Enrich step) to connect the sender.' : 'Click a Receiver to connect it.'} <a id="ifConnCancel">Cancel</a></ui5-message-strip>` : '';
    const html = `<div class="is-page if-page">${IS.objHead([['Integrations and APIs', H('design', 'integrations')], [p.name, H('design', 'integrations', p.id, 'artifacts')], [a.name, null]], a.name, 'process', acts, IS.verLink(p, a) + (edit ? ' · <span class="muted">Editing</span>' : ''))}
      ${palette(edit)}${hint}<div class="if-body">${canvas(m, edit)}${sheet(p, a, m, edit)}</div></div>`;
    return { title: a.name, cls: 'is-if', html, after: () => wire(p, a, m, edit) };
  };
  function cancelEdit() { const a = IS.art(U().ifEdit); const changed = a && U().ifW && JSON.stringify(U().ifW) !== JSON.stringify(a.model); const fin = () => { U().ifEdit = null; U().ifW = null; U().ifSel = null; U().place = null; U().conn = null; render(); }; if (changed) confirmDlg('Cancel', 'Discard your unsaved changes?', fin, 'Discard'); else fin(); }
  function saveIflow(p, a, asVersion, quiet) {
    const fin = (v, c) => { a.model = clone(U().ifW); if (a.model.cfg && a.model.cfg.profile) a.profile = a.model.cfg.profile; if (v) { a.version = v; a.versions.push({ v, at: now(), by: IS.me(), comment: c, model: clone(a.model) }); a.draft = false; } else a.draft = true; IS.touch(p, a); U().ifEdit = null; U().ifW = null; U().place = null; U().conn = null; if (quiet) save(); else commit(v ? `Version ${v} saved` : 'Integration flow saved'); };
    if (asVersion) form({ title: 'Save as Version', size: 'sm', fields: [{ name: 'v', label: 'Version', value: IS.bump(a.version), req: true, validate: x => /^\d+\.\d+\.\d+$/.test(x) ? (a.versions.some(z => z.v === x) ? 'This version already exists' : '') : 'Use the format major.minor.micro, for example 1.0.1' }, { name: 'c', label: 'Comment', type: 'textarea', rows: 2 }], submit: 'OK', onSubmit: v => fin(v.v, v.c) });
    else fin(null);
  }

  /* ---------- deploy and configure ---------- */
  IS.endpoint = a => { const c = a.model && a.model.chans.find(x => a.model.parts.some(p => p.id === x.from && p.kind === 's') && ['HTTPS', 'SOAP 1.x', 'SAP RM', 'IDoc', 'XI', 'AS2'].includes(x.adapter)); if (!c) return ''; const addr = String(c.cfg.addr || '').replace(/\{\{([^}]+)\}\}/g, (x, k) => (a.ext || {})[k] || (a.model.ext[k] || {}).def || x); return `https://${IS.st().tenant}.it-cpi018-rt.cfapps.${(IS.access().sa || {}).region || 'eu10'}-003.hana.ondemand.com${{ HTTPS: '/http', 'SOAP 1.x': '/cxf', 'SAP RM': '/cxf', IDoc: '/cxf', XI: '/cxf', AS2: '/as2/as2' }[c.adapter]}${addr}`; };
  IS.deploy = (p, a) => {
    if (a.type === 'IntegrationFlow') { const P = problems(IS.mergeExt(a), a).filter(x => x.sev === 'Error'); if (P.length) { U().sheetTab = 'Problems'; U().ifSel = null; U().sheet = Math.max(U().sheet === undefined ? 1 : U().sheet, 1); render(); return infoDlg('Deployment Failed', `<ui5-message-strip design="Negative" hide-close-button>The integration flow has ${plural(P.length, 'error')}. Fix them before you deploy.</ui5-message-strip><ul>${P.slice(0, 8).map(x => `<li>${esc(x.el ? x.el + ': ' : '')}${esc(x.msg)}</li>`).join('')}</ul>`); } }
    confirmDlg('Confirmation', `Do you want to deploy the ${IS.TYPES[a.type][0].toLowerCase()} <b>${esc(a.name)}</b>${a.draft ? ' (draft version)' : ''}?`, () => {
      a.rt = { status: 'Starting', ver: a.draft ? `${a.version} (Draft)` : a.version, at: now(), by: IS.me(), endpoint: a.type === 'IntegrationFlow' ? IS.endpoint(a) : '', snap: a.type === 'IntegrationFlow' ? IS.mergeExt(a) : clone(a.data) };
      commit('Deployment triggered'); if (IS.onDeploy) IS.onDeploy(a);
      setTimeout(() => { if (!a.rt) return; a.rt.status = 'Started'; save(); if (location.hash.startsWith('#/integration-suite')) render(); }, 3000);
    }, 'Yes');
  };
  IS.configure = (p, a) => {
    const m = a.model; const keys = Object.keys(m.ext || {});
    const tm = Object.values(m.nodes).find(n => n.t === 'timer');
    const groups = { Sender: [], Receiver: [], More: [] };
    keys.forEach(k => { const c = m.chans.find(x => JSON.stringify(x.cfg).includes(`{{${k}}}`)); const g = c ? (m.parts.some(pt => pt.id === c.from && pt.kind === 's') ? 'Sender' : 'Receiver') : 'More'; groups[g].push(k); });
    const sec = g => groups[g].length ? `<h4>${g}</h4>` + groups[g].map(k => `<div class="field"><ui5-label show-colon>${esc(k)}</ui5-label><ui5-input name="x_${esc(k)}" value="${esc((a.ext || {})[k] !== undefined ? a.ext[k] : m.ext[k].def || '')}"></ui5-input><div class="hint">Default: ${esc(m.ext[k].def || '-')}</div></div>`).join('') : '';
    form({ title: `Configure "${a.name}"`, size: 'wide', html: (keys.length ? sec('Sender') + sec('Receiver') + sec('More') : '<p class="muted">This integration flow has no externalized parameters. Integration developers externalize fields in the editor (Externalize icon next to a field), so that business experts can configure them here without changing the flow.</p>') + (tm ? `<h4>Timer</h4><p class="small">${esc(tm.cfg.name)}: ${esc(tm.cfg.repeat === 'None' ? tm.cfg.trigger : tm.cfg.repeat + ', ' + (tm.cfg.time === 'At' ? 'at ' + tm.cfg.at : 'every ' + tm.cfg.every))}</p>` : ''),
      submit: keys.length ? 'Save' : 'Close', onSubmit: (v, close) => { if (!keys.length) return; const d = $$('ui5-dialog').pop(); a.ext = a.ext || {}; keys.forEach(k => { const el = $(`[name="x_${CSS.escape(k)}"]`, d); if (el) a.ext[k] = el.value === m.ext[k].def ? undefined : el.value; Object.keys(a.ext).forEach(z => a.ext[z] === undefined && delete a.ext[z]); }); IS.touch(p); commit('Configuration saved. Deploy the integration flow to apply it.'); } });
  };

  /* ---------- simulation (SAP Help "Simulation of an Integration Flow") ---------- */
  function simInput() {
    const sm = U().sim = U().sim || { input: { h: [], p: [], body: '' } }; const inp = sm.input;
    const rows = list => list.map(r => `${r.k}=${r.v}`).join('\n');
    form({ title: 'Simulation Input', size: 'wide', intro: 'The message that enters the integration flow at the start point.', fields: [{ name: 'h', label: 'Headers (name=value, one per line)', type: 'textarea', rows: 3, value: rows(inp.h) }, { name: 'p', label: 'Properties (name=value, one per line)', type: 'textarea', rows: 3, value: rows(inp.p) }, { name: 'f', label: 'Body: Load from file', type: 'file', accept: '*' }, { name: 'body', label: 'Body', type: 'textarea', rows: 8, value: inp.body }],
      onChange: (v, k) => { if (k === 'f' && v.f) v.body = v.f; }, submit: 'OK',
      onSubmit: v => { const parse = t => String(t || '').split('\n').map(l => { const i = l.indexOf('='); return i > 0 ? { k: l.slice(0, i).trim(), v: l.slice(i + 1).trim() } : null; }).filter(Boolean); inp.h = parse(v.h); inp.p = parse(v.p); inp.body = v.body; sm.res = null; render(); } });
  }
  function simRun(a, m) {
    const sm = U().sim || {}; if (!sm.start || !sm.end) return toast('Select a sequence flow and add a start point and an end point first.');
    const sTo = sm.start.split('>')[1]; const eTo = sm.end.split('>')[1];
    const seqS = findSeq(m, sTo); const seqE = findSeq(m, eTo);
    if (!seqS || !seqE || seqS.ctx.pool !== seqE.ctx.pool) return infoDlg('Simulation', '<ui5-message-strip design="Negative" hide-close-button>The start point and the end point must be in the same integration process.</ui5-message-strip>');
    if (seqS.arr === seqE.arr && seqS.arr.indexOf(eTo) < seqS.arr.indexOf(sTo)) return infoDlg('Simulation', '<ui5-message-strip design="Negative" hide-close-button>The end point must come after the start point.</ui5-message-strip>');
    const P = problems(m, a).filter(x => x.sev === 'Error'); if (P.length) return infoDlg('Simulation', `<ui5-message-strip design="Negative" hide-close-button>Fix the errors in the Problems tab before you run a simulation (${P.length}).</ui5-message-strip>`);
    const inp = sm.input || { h: [], p: [], body: '' };
    const r = IS.run(a, { body: inp.body, headers: Object.fromEntries(inp.h.map(x => [x.k, x.v])), props: Object.fromEntries(inp.p.map(x => [x.k, x.v])) }, { sim: true, model: m, startAt: sTo, stopAt: eTo, simResp: U().simResp || {} });
    sm.res = { status: r.msg.status, err: r.msg.err, trace: r.trace.slice() };
    if (!sm.res.trace.some(t => t.id === eTo) && r.msg.status === 'Completed') sm.res.trace.push({ id: eTo, step: 'End Point', before: { h: { ...r.headers }, p: { ...r.props }, body: r.body } });
    render(); toast(r.msg.status === 'Completed' ? 'Simulation completed' : 'Simulation failed: ' + r.msg.err);
  }
  IS.seqFrom = (m, id) => { const s = findSeq(m, id); return s ? s.arr.slice(s.arr.indexOf(id)) : null; };

  /* ---------- wiring ---------- */
  function wire(p, a, m, edit) {
    const cv = $('#ifCanvas'); if (!cv) return;
    $$('.if-pal').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.pal;
      if (k === '_help') return window.open('https://help.sap.com/docs/cloud-integration/sap-cloud-integration/overview-of-integration-flow-editor', '_blank');
      if (k === '_simrun') return simRun(a, m);
      if (k === '_simclr') { U().sim = null; U().simResp = {}; if (U().ifSel && U().ifSel.k === 'env') U().ifSel = null; render(); return toast('Simulation cleared'); }
      if (!edit) return;
      if (k === '_copy') { const s = U().ifSel; const n = s && s.k === 'node' && m.nodes[s.id]; if (!n || ST[n.t].shape !== 'task') return toast('Select a step to copy'); U().clip = clone(n); return toast('Step copied'); }
      if (k === '_paste') { if (!U().clip) return toast('Copy a step first'); U().place = '_paste'; return render(); }
      if (k === '_conn') { const s = U().ifSel; if (s && s.k === 'part' && m.parts.find(x => x.id === s.id && x.kind === 's')) return startConnect(m, s.id, 'sender'); if (s && s.k === 'node' && (ST[m.nodes[s.id].t].call || m.nodes[s.id].t === 'endMsg')) return startConnect(m, s.id, 'node'); return toast('Select a sender, a call step or an end message event, then choose Connectors'); }
      if (k === '_del') return deleteSel(m);
      palMenu(b, k);
    }));
    const q = $('#ifPalQ'); if (q) q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); $$('ui5-popover.if-search').forEach(x => x.remove()); if (t.length < 2) return; const hits = Object.entries(ST).filter(([, s]) => s.l.toLowerCase().includes(t)).slice(0, 10); const ad = [...new Set([...IS.SENDER_ADAPTERS, ...IS.RECEIVER_ADAPTERS])].filter(x => x.toLowerCase().includes(t)); const pop = document.createElement('ui5-popover'); pop.className = 'if-pop if-search'; pop.setAttribute('placement', 'Bottom'); pop.innerHTML = hits.map(([k, s]) => `<a class="if-pi" data-k="${k}">${I(s.icon)}<span>${esc(s.l)}</span></a>`).join('') + ad.map(x => `<a class="if-pi ad">${I('connected')}<span>${esc(x)} adapter: select a sender, call step or end event, then Connectors</span></a>`).join('') || '<div class="is-empty">No steps or adapters found</div>'; document.body.appendChild(pop); pop.opener = q; pop.open = true; $$('.if-pi[data-k]', pop).forEach(x => x.addEventListener('click', () => { pop.open = false; pick(x.dataset.k); })); pop.addEventListener('close', () => pop.remove()); });
    $('#ifPlaceCancel')?.addEventListener('click', () => { U().place = null; render(); });
    $('#ifConnCancel')?.addEventListener('click', () => { U().conn = null; render(); });
    $$('.if-plus').forEach(x => x.addEventListener('click', e => { e.stopPropagation(); insertAt(m, x.dataset.after, x.dataset.to, x.dataset.gap); }));
    cv.addEventListener('click', e => {
      const smEl = e.target.closest('.if-simm');
      if (smEl) { if (smEl.dataset.env) { U().ifSel = { k: 'env', id: smEl.dataset.env }; U().sheet = Math.max(U().sheet || 0, 1); U().sheetTab = null; return render(); } if (smEl.dataset.simk === 'start') return simInput(); return; }
      if (e.target.closest('.if-plus,.if-ctx')) return;
      const sqEl = e.target.closest('.if-seqhit');
      if (sqEl && !U().conn && !U().place) { U().ifSel = { k: 'seq', from: sqEl.dataset.from, to: sqEl.dataset.to }; U().sheetTab = null; return render(); }
      const nEl = e.target.closest('.if-node'); const ptEl = e.target.closest('.if-part'); const chEl = e.target.closest('[data-chan]'); const brEl = e.target.closest('[data-br]'); const plEl = e.target.closest('.if-pool');
      if (U().conn) { const t = nEl ? nEl.dataset.node : ptEl ? ptEl.dataset.part : null; if (t) return finishConnect(m, t); return; }
      if (U().place && edit) {
        if (U().place === '_esp' && plEl) { const pl = m.pools.find(x => x.id === plEl.dataset.pool); if (pl.esp) { U().place = null; render(); return toast('This process already has an exception subprocess'); } pl.esp = { name: 'Exception Subprocess 1', seq: [N(m, 'errStart', { name: 'Error Start 1' }), N(m, 'endMsg', { name: 'End Message 1' })] }; U().place = null; return dirty(); }
        if (nEl && isEventPlace(U().place) && eventTarget(U().place, m.nodes[nEl.dataset.node], m)) return replaceEvent(m, nEl.dataset.node);
        return;
      }
      if (nEl) U().ifSel = { k: 'node', id: nEl.dataset.node }; else if (ptEl) U().ifSel = { k: 'part', id: ptEl.dataset.part }; else if (chEl) U().ifSel = { k: 'chan', id: chEl.dataset.chan }; else if (brEl) U().ifSel = { k: 'branch', id: brEl.dataset.br, node: brEl.dataset.node }; else if (plEl && e.target.closest('.if-ph')) U().ifSel = { k: 'pool', id: plEl.dataset.pool }; else U().ifSel = null;
      if (U().ifSel && !U().sheet) U().sheet = 1; U().sheetTab = null; render();
    });
    cv.addEventListener('dblclick', e => { if (e.target.closest('.if-node,.if-part,[data-chan]')) { U().sheet = 2; render(); } });
    $$('.if-ctx a[data-simact]').forEach(x => x.addEventListener('click', e => { e.stopPropagation(); const s = U().ifSel; const key = s.from + '>' + s.to; const sm = U().sim = U().sim || { input: { h: [], p: [], body: '' } }; sm.res = null;
      if (x.dataset.simact === 'start') { sm.start = key; if (sm.end === key) sm.end = null; } else if (x.dataset.simact === 'end') { sm.end = key; if (sm.start === key) sm.start = null; } else { if (sm.start === key) sm.start = null; if (sm.end === key) sm.end = null; }
      render(); if (x.dataset.simact === 'start') simInput(); }));
    $$('.if-ctx a[data-act]').forEach(x => x.addEventListener('click', e => { e.stopPropagation(); const s = U().ifSel; const act = x.dataset.act;
      if (act === 'simresp') { const cur = (U().simResp || {})[s.id] || { body: '' }; return form({ title: 'Simulation Response', size: 'wide', intro: 'In a simulation the step does not call the receiver. It returns this response instead.', fields: [{ name: 'f', label: 'Load from file', type: 'file', accept: '*' }, { name: 'body', label: 'Response Body', type: 'textarea', rows: 8, value: cur.body }, { name: 'h', label: 'Response Headers (name=value, one per line)', type: 'textarea', rows: 2, value: Object.entries(cur.headers || {}).map(([k, v]) => k + '=' + v).join('\n') }], onChange: (v, k) => { if (k === 'f' && v.f) v.body = v.f; }, submit: 'OK', onSubmit: v => { U().simResp = U().simResp || {}; U().simResp[s.id] = { body: v.body, headers: Object.fromEntries(String(v.h || '').split('\n').map(l => l.split('=')).filter(x => x.length > 1).map(([k, ...r]) => [k.trim(), r.join('=').trim()])) }; render(); toast('Simulation response saved'); } }); }
      if (act === 'delete') return deleteSel(m);
      if (act === 'copy') { U().clip = clone(m.nodes[s.id]); return toast('Step copied. Use Paste in the palette.'); }
      if (act === 'info') { const n = m.nodes[s.id]; return infoDlg('Information', kv([['Name', esc(n.cfg.name)], ['Type', esc(ST[n.t].l)], ['Version', '1.' + (n.t.length % 6 + 1)]])); }
      if (act === 'connect') return startConnect(m, s.id, s.k === 'part' ? 'sender' : 'node');
      if (act === 'script') return scriptEditor(m, m.nodes[s.id], edit); }));
    $$('.if-nav a').forEach(x => x.addEventListener('click', () => { const d = { 'slim-arrow-up': [0, -120], 'slim-arrow-down': [0, 120], 'slim-arrow-left': [-160, 0], 'slim-arrow-right': [160, 0] }[x.dataset.pan]; cv.scrollBy(d[0], d[1]); }));
    $('#ifZoomIn')?.addEventListener('click', () => { U().ifZoom = Math.min(2, Math.round(((U().ifZoom || 1) + 0.1) * 10) / 10); render(); });
    $('#ifZoomOut')?.addEventListener('click', () => { U().ifZoom = Math.max(0.4, Math.round(((U().ifZoom || 1) - 0.1) * 10) / 10); render(); });
    // property sheet
    $('#ifShMin')?.addEventListener('click', () => { U().sheet = (U().sheet || 0) === 0 ? 1 : 0; render(); });
    $('#ifShMax')?.addEventListener('click', () => { U().sheet = U().sheet === 2 ? 1 : 2; render(); });
    $('#ifShHelp')?.addEventListener('click', () => { const s = U().ifSel; const n = s && s.k === 'node' && m.nodes[s.id]; window.open('https://help.sap.com/docs/cloud-integration/sap-cloud-integration/' + (n ? 'define-' + slug(ST[n.t].l) : 'define-settings-for-the-integration-flow'), '_blank'); });
    $$('#ifSheetTabs a').forEach(x => x.addEventListener('click', () => { U().sheetTab = x.dataset.tab; render(); }));
    $('#ifErrTag')?.addEventListener('click', () => { U().sheetTab = 'Problems'; render(); });
    const P = problems(m, a); $$('#ifProblems tr[data-pi]').forEach(r => r.addEventListener('click', () => { const x = P[+r.dataset.pi]; if (x.sel) { U().ifSel = x.sel; U().sheetTab = null; render(); } }));
    if (edit) wireFields(m);
  }
  // the fields of the property sheet; the policy editor of API artifacts uses them for its integration steps
  function wireFields(m) {
    $$('.if-f').forEach(el => { const ev = el.tagName === 'UI5-INPUT' || el.tagName === 'UI5-TEXTAREA' ? 'input' : 'change'; el.addEventListener(ev, () => { const t = target(m, el.dataset.path); if (!t) return; const val = el.tagName === 'UI5-CHECKBOX' ? el.checked : el.tagName === 'UI5-SELECT' ? el.selectedOption.getAttribute('value') : el.value; t[el.dataset.k] = val; if (el.dataset.re) render(); else if (el.dataset.k === 'name') { const lab = $(`[data-node] span, [data-node] label`); void lab; } }); el.addEventListener('change', () => { if (el.dataset.k === 'name' || el.dataset.k === 'def') render(); }); });
    $$('.if-ext').forEach(b => b.addEventListener('click', () => { const t = target(m, b.dataset.path); const k = b.dataset.k; const v = t[k]; if (/^\{\{.+\}\}$/.test(v)) { const pn = v.slice(2, -2); t[k] = (m.ext[pn] || {}).def || ''; render(); return; }
      form({ title: 'Externalize Parameter', size: 'sm', fields: [{ name: 'n', label: 'Parameter', value: k.charAt(0).toUpperCase() + k.slice(1), req: true, validate: x => /^[A-Za-z0-9_.-]+$/.test(x) ? '' : 'Use letters, numbers, dots, hyphens and underscores' }, { name: 'd', label: 'Default Value', value: v }], submit: 'OK', onSubmit: x => { m.ext[x.n] = { def: x.d }; t[k] = `{{${x.n}}}`; render(); } }); }));
    $$('.if-extdef').forEach(el => el.addEventListener('input', () => { m.ext[el.dataset.k] = { def: el.value }; }));
    $$('.if-tadd').forEach(b => b.addEventListener('click', () => { const t = target(m, b.dataset.path); const f = findField(m, b.dataset.path, b.dataset.k); const row = {}; f.cols.forEach(c => { row[c[0]] = c[2] === 'select' ? c[3][0] : c[2] === 'check' ? false : ''; }); (t[b.dataset.k] = t[b.dataset.k] || []).push(row); render(); }));
    $$('.if-tdel').forEach(b => b.addEventListener('click', () => { const t = target(m, b.dataset.path); const idx = $$('.if-trow').filter(x => x.checked).map(x => +x.dataset.i); if (!idx.length) return toast('Select the rows to delete'); t[b.dataset.k] = t[b.dataset.k].filter((r, i) => !idx.includes(i)); render(); }));
    $$('.if-tc').forEach(el => { const ev = el.tagName === 'UI5-INPUT' ? 'input' : 'change'; el.addEventListener(ev, () => { const t = target(m, el.dataset.path); const row = t[el.dataset.k][+el.dataset.i]; row[el.dataset.c] = el.tagName === 'UI5-CHECKBOX' ? el.checked : el.tagName === 'UI5-SELECT' ? el.selectedOption.getAttribute('value') : el.value; }); });
    $$('.if-ressel').forEach(b => b.addEventListener('click', () => resourceDlg(m, b.dataset.path, b.dataset.k, b.dataset.kind)));
    $$('.if-odsel').forEach(b => b.addEventListener('click', () => odataWizard(m, b.dataset.path)));
    // the default route is exclusive
    $$('.if-f[data-k="def"]').forEach(el => el.addEventListener('change', () => { const [, rid, bid] = el.dataset.path.split('.'); if (el.checked) m.nodes[rid].br.forEach(x => { x.def = x.id === bid; }); render(); }));
  }
  function findField(m, path, k) { const [t, id] = path.split('.'); let tabs = []; if (t === 'n') tabs = ST[m.nodes[id].t].tabs; else if (t === 'c') { const c = m.chans.find(x => x.id === id); tabs = IS.adapterTabs(c.adapter, m.parts.find(x => x.id === c.to) ? 'r' : 's'); } for (const [, fs] of tabs) { const f = fs.find(x => x.k === k); if (f) return f; } return { cols: [] }; }
  IS.ifKit = { field: fieldHtml, wireFields, scriptEditor };

  /* ---------- resources, scripts, OData wizard ---------- */
  function resourceDlg(m, path, k, kind) {
    const t = target(m, path); const local = Object.keys(m.res[kind] || {});
    const globals = kind === 'script' ? IS.allArts().filter(x => x.type === 'ScriptCollection').flatMap(x => (x.data.scripts || []).map(s => ({ v: 'global:' + x.aid + '/' + s.name, l: `${s.name} (${x.name})` }))) : [];
    const ext = { script: '.groovy,.gsh,.js', xsd: '.xsd', wsdl: '.wsdl,.xml', mmap: '.mmap', xsl: '.xsl,.xslt' }[kind];
    form({ title: 'Select ' + ({ script: 'Script', xsd: 'XML Schema', wsdl: 'WSDL', mmap: 'Message Mapping', xsl: 'XSLT Mapping', opmap: 'Operation Mapping' }[kind] || 'Resource'), size: 'wide',
      fields: [{ name: 'src', type: 'radio', value: local.length ? 'local' : globals.length ? 'global' : 'upload', options: [{ v: 'local', l: `Local Resources (${local.length})` }, ...(kind === 'script' ? [{ v: 'global', l: `Global Resources (${globals.length})`, d: 'Scripts in script collections of this tenant.' }] : []), { v: 'upload', l: 'Upload from File System' }] },
        { name: 'loc', label: 'Resource', type: 'select', options: local, show: v => v.src === 'local', req: true }, { name: 'glob', label: 'Resource', type: 'select', options: globals, show: v => v.src === 'global', req: true },
        { name: 'f', label: 'File', type: 'file', accept: ext, show: v => v.src === 'upload', req: true }], submit: 'OK',
      onSubmit: v => { if (v.src === 'upload') { m.res[kind] = m.res[kind] || {}; m.res[kind][v.f__name] = v.f; t[k] = v.f__name; } else t[k] = v.src === 'local' ? v.loc : v.glob; render(); } });
  }
  function scriptEditor(m, n, edit) {
    const kind = ST[n.t].script; let name = n.cfg.file; if (name && name.startsWith('global:')) return toast('This step references a script in a script collection. Edit it in the script collection.');
    if (!name) { name = `script${Object.keys(m.res.script).length + 1}.${kind === 'js' ? 'js' : 'groovy'}`; m.res.script[name] = IS.SCRIPT_TPL[kind]; n.cfg.file = name; }
    const { d, close } = dialogShell(name, 'xl');
    d.innerHTML = `<div class="dlg-content"><ui5-textarea id="ifScript" class="mono is-code" rows="20" ${edit ? '' : 'readonly'} value="${esc(m.res.script[name] || '')}"></ui5-textarea><p class="muted small">The function <b>processData(message)</b> is called by default. Enter another function name in the step's Script Function field.</p></div><div slot="footer" class="dlg-foot">${edit ? '<ui5-button design="Emphasized" id="ifScOk">Apply</ui5-button>' : ''}<ui5-button design="Transparent" id="ifScCancel">${edit ? 'Cancel' : 'Close'}</ui5-button></div>`;
    $('#ifScCancel', d).addEventListener('click', () => { close(); render(); });
    $('#ifScOk', d)?.addEventListener('click', () => { const code = $('#ifScript', d).value; if (kind === 'groovy' && !/def\s+Message\s+\w+\s*\(/.test(code) && !n.cfg.fn) return toast('The script needs a function like "def Message processData(Message message)"'); m.res.script[name] = code; close(); render(); });
  }
  const ODATA = IS.ODATA = { espm: { match: /espm/, ents: { Products: ['ProductId', 'Category', 'CategoryName', 'CurrencyCode', 'DimensionDepth', 'DimensionHeight', 'DimensionUnit', 'DimensionWidth', 'LongDescription', 'Name', 'PictureUrl', 'Price', 'QuantityUnit', 'ShortDescription', 'SupplierId', 'Weight', 'WeightUnit'], Customers: ['CustomerId', 'EmailAddress', 'PhoneNumber', 'FirstName', 'LastName', 'DateOfBirth', 'City', 'PostalCode', 'Street', 'Country'], SalesOrderHeaders: ['SalesOrderId', 'CustomerId', 'CurrencyCode', 'GrossAmount', 'NetAmount', 'TaxAmount', 'LifeCycleStatus', 'CreatedAt'], Suppliers: ['SupplierId', 'SupplierName', 'EmailAddress', 'City', 'Country'] } },
    nw: { match: /northwind/i, ents: { Products: ['ProductID', 'ProductName', 'SupplierID', 'CategoryID', 'QuantityPerUnit', 'UnitPrice', 'UnitsInStock', 'Discontinued'], Orders: ['OrderID', 'CustomerID', 'EmployeeID', 'OrderDate', 'ShipCity', 'ShipCountry', 'Freight'], Customers: ['CustomerID', 'CompanyName', 'ContactName', 'City', 'Country'], Employees: ['EmployeeID', 'LastName', 'FirstName', 'Title', 'City'] } } };
  function odataWizard(m, path) {
    const c = target(m, path); const svc = Object.values(ODATA).find(x => x.match.test(c.addr || ''));
    form({ title: 'Model Operation', size: 'xl', cls: 'is-odw',
      steps: [{ title: 'Connect to System', fields: [{ name: 'src', label: 'Connection Source', type: 'select', placeholder: false, value: 'Remote', options: ['Remote', 'Local EDMX File'] }, { name: 'addr', label: 'Address', value: c.addr || '', req: true, show: v => v.src === 'Remote' }, { name: 'edmx', label: 'EDMX File', type: 'file', accept: '.edmx,.xml', show: v => v.src !== 'Remote', req: true }, { name: 'proxy', label: 'Proxy Type', type: 'select', placeholder: false, value: c.proxy || 'Internet', options: ['Internet', 'On-Premise'] }, { name: 'auth', label: 'Authentication', type: 'select', placeholder: false, value: c.authn || 'None', options: ['None', 'Basic', 'Client Certificate', 'OAuth2 Client Credentials'] }],
          read: (d, v) => { const s = Object.values(ODATA).find(x => x.match.test(v.addr || '')); v._svc = s; } },
        { title: 'Select Entity and Define Operation', html: v => v._svc ? '' : '<ui5-message-strip design="Critical" hide-close-button>The service metadata could not be read from this address (in this dummy only the ESPM WebShop and Northwind services are known). Enter the entity set name yourself.</ui5-message-strip>',
          fields: [{ name: 'op', label: 'Operation', type: 'select', placeholder: false, value: 'Query(GET)', options: ['Create(POST)', 'Delete(DELETE)', 'Query(GET)', 'Read(GET)', 'Update(PUT)'] }, { name: 'ent', label: 'Select Entity', type: 'select', req: true, options: v => v._svc ? Object.keys(v._svc.ents) : [], show: v => !!v._svc }, { name: 'entTxt', label: 'Entity Set', req: true, show: v => !v._svc }, { name: 'all', label: 'Select All Fields', type: 'checkbox', value: true, show: v => !!v._svc }, { name: 'flds', label: 'Fields', type: 'checks', options: v => v._svc && v.ent ? v._svc.ents[v.ent] : [], show: v => !!v._svc && !v.all && !!v.ent }] },
        { title: 'Configure Filter & Sorting', skip: v => !/GET/.test(v.op), fields: [{ name: 'top', label: 'Top', type: 'number' }, { name: 'skip', label: 'Skip', type: 'number' }, { name: 'ff', label: 'Filter By', type: 'select', options: v => v._svc && v.ent ? v._svc.ents[v.ent] : [] }, { name: 'fo', label: 'Operator', type: 'select', placeholder: false, value: 'Equal', options: ['Equal', 'Not Equal', 'Greater Than', 'Greater Than or Equal', 'Less Than', 'Less Than or Equal'], show: v => !!v.ff }, { name: 'fv', label: 'Value', placeholder: '${header.productIdentifier}', show: v => !!v.ff }, { name: 'sb', label: 'Sort By', type: 'select', options: v => v._svc && v.ent ? v._svc.ents[v.ent] : [] }, { name: 'so', label: 'Order', type: 'select', placeholder: false, value: 'Ascending', options: ['Ascending', 'Descending'], show: v => !!v.sb }] }],
      submit: 'Finish',
      onSubmit: v => { const ent = v._svc ? v.ent : v.entTxt; const q = []; if (v._svc && !v.all && v.flds.length) q.push('$select=' + v.flds.join(',')); const op = { Equal: 'eq', 'Not Equal': 'ne', 'Greater Than': 'gt', 'Greater Than or Equal': 'ge', 'Less Than': 'lt', 'Less Than or Equal': 'le' }; if (v.ff) q.push(`$filter=${v.ff} ${op[v.fo]} '${v.fv}'`); if (v.sb) q.push(`$orderby=${v.sb}${v.so === 'Descending' ? ' desc' : ''}`); if (v.top) q.push('$top=' + v.top); if (v.skip) q.push('$skip=' + v.skip);
        Object.assign(c, { addr: v.addr || c.addr, proxy: v.proxy, authn: v.auth, op: v.op, path: ent, qopt: q.join('&') }); render(); } });
  }
})();
