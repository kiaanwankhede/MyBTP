/* SAP Integration Suite: API artifacts, MCP servers (MCP gateway), Integration Cell runtime and the Developer Hub,
   for SAP's tutorials integration-suite-mcp-server, btp-integration-suite-mcp-gateway and
   teched-developer-garage-mcp-gateway.
   - Settings › Runtimes: enable the Integration Cell (provisioning takes seconds here, up to 30 minutes for real).
   - Package › Artifacts › Add › API: runtime profile, source (API Provider via a destination labelled
     IntegrationCell.Include, URL, or a natural-language prompt), details, API Designer (OpenAPI YAML in the Code tab).
   - Package › Artifacts › Add › MCP Server: source HTTP endpoint with OpenAPI specification, or an API artifact;
     tools = the selected operations. Both have a policy model (sender → Authentication → Authorization → … → receiver)
     with Content Modifier, Surge Protection, Quota and more, and deploy to the Integration Cell.
   - Developer Hub: Admin Center › Content (business system › AI Artifacts / APIs › Create Product), Scheduled
     Requests, catalog, product page, Subscribe › Create New Subscription for Agent, My Workspace › Subscriptions with
     the OAuth credentials (Token URL, Key, Secret).
   - Runtime (AIC.ext): token URL, MCP endpoints (JSON-RPC) and APIs on the virtual host enforce the policies and call
     the practice backends: Business Data Graph supply risk OData, a ServiceNow developer instance, a Shopify store.
   - Browser MCP Inspector: `npx @modelcontextprotocol/inspector` in a Business Application Studio terminal serves it
     on port 6274 (Add Servers › Add manually, Settings › Custom Headers, Connected switch, Tools › Execute Tool).
   Names, hosts and data of the practice systems are MyBTP's (see GUESSES.md). */
'use strict';
(function () {
  const IS = window.IS; if (!IS) return;
  const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a);
  const emit = (t, d) => { if (window.PR) PR.emit(t, d || {}); };
  const J = o => JSON.stringify(o, null, 2);
  const tnow = () => Date.now();
  IS.TYPES.API = ['API', 'internet-browser']; IS.TYPES.MCPServer = ['MCP Server', 'connected'];

  /* ---------- practice systems ---------- */
  const SNOW = { host: 'dev271828.service-now.practice.example', user: 'admin', pw: 'Practice#2026' };
  const SHOP = { host: 'acme-learning.myshopify.practice.example', token: 'shpat_practice_7f3c9a1e52' };
  const BDG = { host: 'supply-risk.bdg.practice.example', base: '/sap/graph/odata/v4' };
  IS.PRACTICE = { SNOW, SHOP, BDG };
  const st = () => { const s = IS.st(); s.ic = s.ic || { status: 'Not Enabled' }; s.dh = s.dh || { products: [], reqs: [], subs: [], tokens: {} }; s.snow = s.snow || null; s.shop = s.shop || null; return s; };
  const sub = () => { const sa = S.subaccounts.find(x => x.id === 'sa-build') || S.subaccounts[0]; return (sa && sa.subdomain) || 'acme-learning-build-dev'; };
  IS.vhost = () => `${sub()}.integrationcell.cfapps.eu10-004.hana.ondemand.com`;
  const tokenUrl = () => `https://${sub()}.authentication.eu10.hana.ondemand.com/oauth/token`;
  // Integration Cell provisioning: clock based
  const icStatus = () => { const ic = st().ic; if (ic.status === 'Provisioning' && tnow() - (ic.t || 0) > 6000) { ic.status = 'Active'; save(); } return ic.status; };
  IS.icActive = () => icStatus() === 'Active';
  // seeded: the Shopify destination (prepared by the instructors in SAP's TechEd tutorial)
  function seedDest() { const sa = S.subaccounts.find(x => x.id === 'sa-build'); if (!sa) return; sa.dests = sa.dests || [];
    if (!sa.dests.some(d => d.name === 'Shopify')) { sa.dests.push({ name: 'Shopify', type: 'HTTP', url: 'https://' + SHOP.host, proxy: 'Internet', auth: 'NoAuthentication', desc: 'Shopify store of the practice landscape (prepared, like the instructors do in SAP\'s TechEd tutorial)', props: [{ k: 'IntegrationCell.Include', v: 'true' }], labels: ['IntegrationCell.Include'], f: {} }); save(); } }

  /* ---------- a small YAML reader (OpenAPI documents) ---------- */
  function flow(s) { let i = 0; const ws = () => { while (/\s/.test(s[i] || '')) i++; };
    const val = () => { ws(); const c = s[i]; if (c === '{') { i++; const o = {}; ws(); if (s[i] === '}') { i++; return o; } for (;;) { ws(); const k = scal(true); ws(); if (s[i] === ':') i++; const v = val(); o[k] = v; ws(); if (s[i] === ',') { i++; continue; } if (s[i] === '}') { i++; return o; } throw new Error('Bad flow mapping near: ' + s.slice(i, i + 20)); } }
      if (c === '[') { i++; const a = []; ws(); if (s[i] === ']') { i++; return a; } for (;;) { a.push(val()); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ']') { i++; return a; } throw new Error('Bad flow sequence near: ' + s.slice(i, i + 20)); } }
      return scal(false); };
    const scal = key => { ws(); const c = s[i]; if (c === '"' || c === "'") { let j = i + 1, out = ''; while (j < s.length && s[j] !== c) { if (s[j] === '\\' && c === '"') { out += s[j + 1]; j += 2; } else out += s[j++]; } i = j + 1; return out; }
      let j = i; while (j < s.length && !(key ? /[:,}\]]/ : /[,}\]]/).test(s[j])) j++; const raw = s.slice(i, j).trim(); i = j; return key ? raw : plain(raw); };
    const r = val(); return r; }
  const plain = r => { if (/^(true|false)$/.test(r)) return r === 'true'; if (/^(null|~)$/.test(r) || r === '') return null; if (/^-?\d+(\.\d+)?$/.test(r)) return +r; if (/^".*"$|^'.*'$/.test(r)) return r.slice(1, -1); return r; };
  const scalar = r => { r = r.trim(); if (/^[{[]/.test(r)) return flow(r); return plain(r); };
  IS.yaml = text => {
    const t = String(text || '').replace(/\r/g, ''); if (/^\s*[{[]/.test(t)) return JSON.parse(t);
    const L = []; t.split('\n').forEach((raw, n) => { let line = raw; let q = null; for (let k = 0; k < line.length; k++) { const c = line[k]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '#' && (k === 0 || /\s/.test(line[k - 1]))) { line = line.slice(0, k); break; } }
      if (!line.trim() || /^---\s*$/.test(line)) return; if (/\t/.test(line.match(/^\s*/)[0])) throw new Error(`Line ${n + 1}: tabs are not allowed for indentation`); L.push({ ind: line.match(/^ */)[0].length, s: line.trim(), n: n + 1 }); });
    let i = 0;
    const block = ind => {
      if (i >= L.length) return null;
      if (L[i].s.startsWith('- ') || L[i].s === '-') { const arr = []; while (i < L.length && L[i].ind === ind && (L[i].s.startsWith('- ') || L[i].s === '-')) { const rest = L[i].s.slice(1).trim();
          if (!rest) { i++; arr.push(i < L.length && L[i].ind > ind ? block(L[i].ind) : null); } else if (/^("[^"]*"|'[^']*'|[^\s{[][^:]*?):(\s|$)/.test(rest)) { L[i] = { ind: ind + 2, s: rest, n: L[i].n }; arr.push(block(ind + 2)); } else { arr.push(scalar(rest)); i++; } }
        return arr; }
      const o = {}; while (i < L.length && L[i].ind === ind) {
        const m = /^("[^"]*"|'[^']*'|[^:]+?):(?:\s+(.*))?$/.exec(L[i].s); if (!m) throw new Error(`Line ${L[i].n}: expected "key: value", found "${L[i].s}"`);
        const k = m[1].replace(/^["']|["']$/g, ''); const rest = (m[2] || '').trim(); const ln = L[i]; i++;
        if (rest === '|' || rest === '>' || rest === '|-' || rest === '>-') { const parts = []; while (i < L.length && L[i].ind > ind) { parts.push(L[i].s); i++; } o[k] = parts.join(rest[0] === '|' ? '\n' : ' '); continue; }
        if (rest) { try { o[k] = scalar(rest); } catch (e) { throw new Error(`Line ${ln.n}: ${e.message}`); } continue; }
        if (i < L.length && L[i].ind > ind) o[k] = block(L[i].ind); else if (i < L.length && L[i].ind === ind && L[i].s.startsWith('-')) o[k] = block(ind); else o[k] = null;
      }
      if (i < L.length && L[i].ind > ind) throw new Error(`Line ${L[i].n}: wrong indentation`);
      return o; };
    const r = block(L.length ? L[0].ind : 0); if (i < L.length) throw new Error(`Line ${L[i].n}: wrong indentation (check that "paths:" starts at the left margin)`); return r;
  };
  const yamlOut = (o, ind = 0) => { const p = ' '.repeat(ind); const sc = v => typeof v === 'string' ? (/^[\w./{}-][\w ./{}():,-]*$/.test(v) && !/^(true|false|null|\d)/.test(v) && !/: /.test(v) ? v : `'${v.replace(/'/g, "''")}'`) : String(v);
    if (Array.isArray(o)) return o.length ? o.map(v => typeof v === 'object' && v ? `${p}- ${yamlOut(v, ind + 2).trimStart()}` : `${p}- ${sc(v)}`).join('\n') : `${p}[]`;
    return Object.entries(o).map(([k, v]) => { const kk = /^[\w.-]+$/.test(k) ? k : `'${k}'`; if (v && typeof v === 'object') { if (Array.isArray(v) ? !v.length : !Object.keys(v).length) return `${p}${kk}: ${Array.isArray(v) ? '[]' : '{}'}`; return `${p}${kk}:\n${yamlOut(v, ind + 2)}`; } return `${p}${kk}: ${sc(v)}`; }).join('\n'); };
  IS.yamlOut = yamlOut;
  // operations of an OpenAPI document → MCP tools
  const toolName = (m, p) => (m + '_' + p.replace(/[{}]/g, '').replace(/[^A-Za-z0-9]+/g, '_')).replace(/_+/g, '_').replace(/_$/, '');
  IS.opsOf = spec => { const o = typeof spec === 'string' ? IS.yaml(spec) : spec; const ops = [];
    Object.entries((o && o.paths) || {}).forEach(([p, item]) => Object.entries(item || {}).forEach(([m, op]) => { if (!/^(get|post|put|patch|delete)$/.test(m)) return;
      const props = {}; const req = []; (op.parameters || []).forEach(x => { props[x.name] = Object.assign({ description: x.description || `${x.in} parameter` }, x.schema || { type: 'string' }); if (x.required) req.push(x.name); });
      const bs = op.requestBody && (((op.requestBody.content || {})['application/json'] || {}).schema); if (bs && bs.properties) { Object.assign(props, bs.properties); (bs.required || []).forEach(r => req.push(r)); }
      ops.push({ name: toolName(m, p), method: m.toUpperCase(), path: p, desc: op.summary || op.description || `${m.toUpperCase()} ${p}`, inputSchema: { type: 'object', properties: props, required: req } }); }));
    return ops; };

  /* ---------- practice backends ---------- */
  const PLANTS = [['1010', 'Berlin', 'DE', 'Berlin Plant'], ['1020', 'Munich', 'DE', 'Munich Plant'], ['2010', 'London', 'GB', 'London Plant'], ['3010', 'Paris', 'FR', 'Paris Plant'], ['4010', 'Madrid', 'ES', 'Madrid Plant']];
  const RISKS = { 1010: [['A1', 'Flood risk', 22], ['A2', 'Political stability', 8], ['A3', 'Supplier concentration', 41]], 1020: [['A1', 'Flood risk', 35], ['A2', 'Political stability', 7], ['A3', 'Supplier concentration', 18]], 2010: [['A1', 'Flood risk', 47], ['A2', 'Customs and border delay', 56], ['A3', 'Supplier concentration', 24]], 3010: [['A1', 'Strike risk', 61], ['A2', 'Flood risk', 29]], 4010: [['A1', 'Heat and drought', 52], ['A2', 'Supplier concentration', 33]] };
  const STOCK = { 1010: [['TG11', 'Trading good 11', 1200, 'PC'], ['RM12', 'Raw material 12', 380, 'KG']], 1020: [['TG11', 'Trading good 11', 90, 'PC']], 2010: [['RM12', 'Raw material 12', 1450, 'KG']], 3010: [['TG11', 'Trading good 11', 640, 'PC']], 4010: [['RM12', 'Raw material 12', 75, 'KG']] };
  const asg = p => ({ id: p[0], plant: p[0], city: p[1], country: p[2], plantName: p[3], overallRiskScore: Math.round(RISKS[p[0]].reduce((s, r) => s + r[2], 0) / RISKS[p[0]].length) });
  function bdg(method, path) {
    const m = /^\/bestrun\/assessment(?:\/([^/]+)(?:\/(addressRisks|matlStkInAcctMods)(?:\/([^/]+))?)?)?$/.exec(path.replace(BDG.base, '')); if (!m) return { status: 404, body: { error: { code: '404', message: `Resource not found: ${path}` } } };
    if (method !== 'GET') return { status: 405, body: { error: { code: '405', message: 'Only GET is supported' } } };
    if (!m[1]) return { status: 200, body: { '@odata.context': '$metadata#assessment', value: PLANTS.map(asg) } };
    const p = PLANTS.find(x => x[0] === m[1]); if (!p) return { status: 404, body: { error: { code: '404', message: `No assessment with id ${m[1]}` } } };
    if (!m[2]) return { status: 200, body: asg(p) };
    if (m[2] === 'addressRisks') { const l = RISKS[p[0]].map(r => ({ id: p[0], addressId: r[0], riskFactor: r[1], riskScore: r[2], riskLevel: r[2] >= 50 ? 'HIGH' : r[2] >= 30 ? 'MEDIUM' : 'LOW' })); return { status: 200, body: m[3] ? (l.find(x => x.addressId === m[3]) || {}) : { value: l } }; }
    const l = STOCK[p[0]].map(r => ({ id: p[0], material: r[0], materialName: r[1], quantity: r[2], unit: r[3] })); return { status: 200, body: m[3] ? (l.find(x => x.material === m[3]) || {}) : { value: l } };
  }
  const BDG_SPEC = { openapi: '3.0.1', info: { title: 'Plant Supply Risk (bestrun)', version: '1.0.0', description: 'Composed API of the Business Data Graph: supply risk assessments per plant' }, servers: [{ url: `https://${BDG.host}${BDG.base}` }],
    paths: { '/bestrun/assessment': { get: { summary: 'Retrieve a list of assessments', responses: { 200: { description: 'Assessments' } } } },
      '/bestrun/assessment/{id}': { get: { summary: 'Retrieve a single assessment', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Assessment' } } } },
      '/bestrun/assessment/{id}/addressRisks': { get: { summary: 'Retrieve a list of address risks', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Address risks' } } } },
      '/bestrun/assessment/{id}/addressRisks/{addressId}': { get: { summary: 'Retrieve a single address risk', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }, { name: 'addressId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Address risk' } } } },
      '/bestrun/assessment/{id}/matlStkInAcctMods': { get: { summary: 'Retrieve a list of material stock records', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Material stock' } } } },
      '/bestrun/assessment/{id}/matlStkInAcctMods/{material}': { get: { summary: 'Retrieve a single material stock record', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }, { name: 'material', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Material stock record' } } } } } };
  IS.BDG_SPEC = BDG_SPEC; IS.BDG_URL = `https://${BDG.host}${BDG.base}`;
  function snowApi(method, path, q, body, headers) {
    const s = st(); s.snow = s.snow || { n: 10002, inc: [{ number: 'INC0010001', short_description: 'Printer on floor 2 does not print', description: 'Paper jam message although the tray is empty.', state: '1', sys_id: '46b66a40a9fe198101f243dfbc79033d', opened: '2026-12-10T08:12:00Z' }] };
    const a = /^Basic\s+(.+)$/i.exec(headers.authorization || ''); let ok = false; if (a) { try { const [u, p] = atob(a[1]).split(':'); ok = u === SNOW.user && p === SNOW.pw; } catch (e) { ok = false; } }
    if (!ok) return { status: 401, body: { error: { message: 'User Not Authenticated', detail: 'Required to provide Auth information' }, status: 'failure' } };
    const m = /^\/api\/now\/table\/incident(?:\/(\w+))?$/.exec(path); if (!m) return { status: 400, body: { error: { message: 'Invalid table', detail: path } } };
    if (method === 'GET' && m[1]) { const x = s.snow.inc.find(i => i.sys_id === m[1]); return x ? { status: 200, body: { result: x } } : { status: 404, body: { error: { message: 'No Record found' } } }; }
    if (method === 'GET') { let l = s.snow.inc.slice(); const qq = q.sysparm_query; if (qq) { const mm = /(\w+)=(\S+)/.exec(qq); if (mm) l = l.filter(i => String(i[mm[1]]) === mm[2]); } return { status: 200, body: { result: l.slice(0, +(q.sysparm_limit || 100)) } }; }
    if (method === 'POST') { const b = typeof body === 'string' ? (() => { try { return JSON.parse(body); } catch (e) { return {}; } })() : (body || {}); if (!b.short_description) return { status: 400, body: { error: { message: 'short_description is required' } } };
      const x = { number: 'INC00' + (++s.snow.n), short_description: b.short_description, description: b.description || '', state: '1', sys_id: (uid() + uid() + uid()).replace(/[^a-f0-9]/gi, '').slice(0, 32).padEnd(32, '0').toLowerCase(), opened: new Date().toISOString() }; s.snow.inc.push(x); save(); emit('snow-incident', { number: x.number }); return { status: 201, body: { result: x } }; }
    return { status: 405, body: { error: { message: 'Method not allowed' } } };
  }
  function shopApi(method, path, q, body, headers) {
    const s = st(); s.shop = s.shop || { n: 1001, orders: [{ id: 6100000001, name: '#1001', email: 'buyer@example.com', financial_status: 'paid', created_at: '2026-12-09T10:00:00Z', total_price: '59.90', currency: 'EUR', line_items: [{ title: 'SAP TechEd hoodie', quantity: 1, price: '59.90' }], confirmation_number: 'K7X2PQ9ZA' }] };
    if (headers['x-shopify-access-token'] !== SHOP.token) return { status: 401, body: { errors: '[API] Invalid API key or access token (unrecognized login or wrong password)' } };
    const p = path.replace(/^\/admin\/api\/[\d-]+/, ''); const one = /^\/orders\/(\d+)\.json$/.exec(p);
    if (method === 'GET' && one) { const o = s.shop.orders.find(x => String(x.id) === one[1]); return o ? { status: 200, body: { order: o } } : { status: 404, body: { errors: 'Not Found' } }; }
    if (method === 'GET' && p === '/orders.json') { let l = s.shop.orders.slice(); if (q.status && q.status !== 'any') l = l.filter(o => (q.status === 'open') === !o.closed_at); if (q.ids) l = l.filter(o => String(q.ids).split(',').includes(String(o.id))); return { status: 200, body: { orders: l.slice(0, +(q.limit || 50)) } }; }
    if (method === 'POST' && p === '/orders.json') { const b = typeof body === 'string' ? (() => { try { return JSON.parse(body); } catch (e) { return {}; } })() : (body || {}); const o = b.order; if (!o) return { status: 400, body: { errors: { order: 'Required parameter missing or invalid' } } };
      const li = (o.line_items || []).map(x => ({ title: x.title || 'Item', quantity: +x.quantity || 1, price: String(x.price || '10.00') })); if (!li.length) return { status: 422, body: { errors: { line_items: ['must have at least one line item'] } } };
      const x = { id: 6100000000 + (++s.shop.n), name: '#' + s.shop.n, email: o.email || '', financial_status: o.financial_status || 'pending', created_at: new Date().toISOString(), currency: o.currency || 'EUR', total_price: li.reduce((t, l) => t + l.quantity * +l.price, 0).toFixed(2), line_items: li, confirmation_number: uid().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9) };
      s.shop.orders.push(x); save(); emit('shop-order', { id: x.id, conf: x.confirmation_number }); return { status: 201, body: { order: x } }; }
    return { status: 404, body: { errors: 'Not Found' } };
  }
  const BACKENDS = [[BDG.host, (m, p, q) => bdg(m, p, q)], [SNOW.host, snowApi], [SHOP.host, shopApi]];

  /* ---------- policies ---------- */
  const POL = {
    auth: { t: 'Authentication', grp: 'Security', icon: 'locked' }, authz: { t: 'Authorization', grp: 'Security', icon: 'key' },
    reqval: { t: 'Request Validation', grp: 'Security', icon: 'validate' }, threat: { t: 'Threat Protection', grp: 'Security', icon: 'shield' }, pin: { t: 'Certificate Pinning', grp: 'Security', icon: 'pushpin-off' },
    surge: { t: 'Surge Protection', grp: 'Traffic Management', icon: 'trend-up' }, quota: { t: 'Quota', grp: 'Traffic Management', icon: 'measure' },
    cm: { t: 'Content Modifier', grp: 'Transformation & Mediation', icon: 'edit' }, conv: { t: 'Format Conversion', grp: 'Transformation & Mediation', icon: 'synchronize' }, js: { t: 'JavaScript', grp: 'Transformation & Mediation', icon: 'syntax' }, py: { t: 'Python Script', grp: 'Transformation & Mediation', icon: 'syntax' },
  };
  const defPolicies = () => [{ id: 'p1', k: 'auth', n: 1, types: { basic: false, oauth: true, cert: false, ext: false } }, { id: 'p2', k: 'authz', n: 1, mode: 'scope-or-key', scopeKey: 'scope', scopes: ['API.invoke'], trustMcp: false }];
  const polName = p => `${POL[p.k].t} ${p.n || 1}`;

  /* ---------- artifacts ---------- */
  const U = () => IS.ui; const editing = a => U().artEdit === a.id; const W = a => editing(a) ? U().artW : a.data;
  const dests = () => { const sa = S.subaccounts.find(x => x.id === 'sa-build'); return ((sa && sa.dests) || []).filter(d => (d.props || []).some(p => /^IntegrationCell\.Include$/i.test(p.k) && String(p.v) === 'true')); };
  const destOf = n => { const sa = S.subaccounts.find(x => x.id === 'sa-build'); return ((sa && sa.dests) || []).find(d => d.name === n); };
  const allArts = () => IS.allArts ? IS.allArts() : [];
  function apiSpecFor(v, gen) {
    const d = destOf(v.dest) || {}; const backend = (v.source === 'url' ? v.url : (d.url || '')) + (v.relUrl || '');
    const spec = { openapi: '3.0.1', info: { title: v.name, version: v.apiVer || '1.0.0' }, servers: [{ url: `https://${IS.vhost()}${v.basePath}` }], paths: gen || {}, components: { securitySchemes: { oauth2: { type: 'oauth2', flows: { clientCredentials: { tokenUrl: tokenUrl(), scopes: {} } } } } }, security: [{ oauth2: [] }] };
    return { spec: yamlOut(spec) + '\n', backend };
  }
  // natural-language specification: understands requests about Shopify orders and ServiceNow incidents
  function nlSpec(prompt) {
    const p = String(prompt || '').toLowerCase(); const o200 = d => ({ 200: { description: d } });
    if (/order/.test(p)) return { '/orders.json': { get: { summary: 'Query orders', description: 'Lists orders; status any for all', parameters: [{ name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['open', 'closed', 'cancelled', 'any'] } }, { name: 'limit', in: 'query', required: false, schema: { type: 'integer', maximum: 250 } }, { name: 'financial_status', in: 'query', required: false, schema: { type: 'string' } }, { name: 'ids', in: 'query', required: false, schema: { type: 'string' } }], responses: o200('orders') },
      post: { summary: 'Create order', description: 'Creates a Shopify order (sales order)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['order'], properties: { order: { type: 'object', properties: { email: { type: 'string' }, financial_status: { type: 'string' }, line_items: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, quantity: { type: 'integer' }, price: { type: 'string' } } } } } } } } } } }, responses: { 201: { description: 'order' } } } },
      '/orders/{order_id}.json': { get: { summary: 'Get order by ID', parameters: [{ name: 'order_id', in: 'path', required: true, schema: { type: 'integer', format: 'int64' } }], responses: o200('order') } } };
    if (/incident|ticket/.test(p)) return { '/incident': { get: { summary: 'Query incidents', parameters: [{ name: 'sysparm_query', in: 'query', required: false, schema: { type: 'string' } }], responses: o200('incidents') }, post: { summary: 'Create incident', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['short_description', 'description'], properties: { short_description: { type: 'string' }, description: { type: 'string' } } } } } }, responses: { 201: { description: 'created' } } } }, '/incident/{sys_id}': { get: { summary: 'Get incident by sys_id', parameters: [{ name: 'sys_id', in: 'path', required: true, schema: { type: 'string' } }], responses: o200('incident') } } };
    return null;
  }
  function addApi(p) {
    seedDest();
    form({ title: 'Add API', size: 'wide', steps: [
      { title: 'Runtime Profile', fields: [{ name: 'profile', label: 'Runtime Profile', type: 'radio', value: 'Integration Cell', options: [{ v: 'Integration Cell', l: 'Integration Cell' }, { v: 'Cloud Integration', l: 'Cloud Integration (APIs on Integration Cell only)' }], hint: 'API artifacts and MCP servers run on the Integration Cell runtime (Settings › Runtimes).' }] },
      { title: 'Source', fields: [{ name: 'source', label: 'Create from', type: 'radio', value: 'provider', options: [{ v: 'provider', l: 'API Provider (a destination of the subaccount)' }, { v: 'url', l: 'URL' }, { v: 'blank', l: 'Blank' }] },
        { name: 'dest', label: 'Destination', type: 'select', show: v => v.source === 'provider', options: () => dests().map(d => d.name), req: true, hint: 'Lists the destinations of the subaccount that have the additional property IntegrationCell.Include = true.' },
        { name: 'url', label: 'URL', show: v => v.source === 'url', req: true }] },
      { title: 'API Details', fields: [{ name: 'name', label: 'Name', req: true, validate: IS.nameCheck }, { name: 'relUrl', label: 'Relative URL', placeholder: '/api/now/table' }, { name: 'basePath', label: 'API Base Path', req: true, validate: x => /^\/[\w/-]+$/.test(x) ? (allArts().some(a => a.type === 'API' && a.data && a.data.basePath === x) ? 'This base path is already used' : '') : 'Start with /; letters, digits, - and / only' }, { name: 'apiVer', label: 'API Version', value: '1.0.0', req: true }, { name: 'nl', label: 'Describe the API (optional): generate the specification with AI', type: 'textarea', rows: 4, hint: 'Natural-language API specification. Leave it empty to add the operations yourself in the API Designer.' }] },
    ], submit: 'Add and Open in API Designer', onSubmit: v => {
      if (v.profile !== 'Integration Cell') { toast('API artifacts need the Integration Cell runtime profile'); return false; }
      const gen = v.nl ? nlSpec(v.nl) : null; if (v.nl && !gen) toast('The generator could not derive operations from the description; add them in the Code tab.');
      const { spec, backend } = apiSpecFor(v, gen || {});
      const a = IS.newArt(p, { name: v.name, aid: v.name.replace(/[^\w.-]+/g, '_'), desc: 'API artifact', type: 'API' }); a.profile = 'Integration Cell';
      a.data = { source: v.source, dest: v.dest || '', url: v.url || '', relUrl: v.relUrl || '', basePath: v.basePath, apiVer: v.apiVer, backend, spec, policies: defPolicies(), nl: !!gen };
      IS.touch(p, a); emit('is-api', { act: 'add', name: a.name, dest: a.data.dest, basePath: a.data.basePath, nl: !!gen }); U().apiTab = 'designer'; U().artEdit = a.id; U().artW = JSON.parse(JSON.stringify(a.data)); commit('API added');
      go(H('design', 'integrations', p.id, 'art', a.id)); return undefined; } });
  }
  function addMcp(p) {
    const apis = allArts().filter(a => a.type === 'API');
    form({ title: 'Add MCP Server', size: 'wide', steps: [
      { title: 'Select Source Type', fields: [{ name: 'source', label: 'Source Type', type: 'radio', value: 'openapi', options: [{ v: 'openapi', l: 'HTTP Endpoint with OpenAPI Specification' }, { v: 'api', l: 'API (an API artifact of the tenant)' }] }] },
      { title: 'MCP Server Details', fields: [
        { name: 'method', label: 'Method', type: 'radio', value: 'Upload', options: ['Upload'], show: v => v.source === 'openapi' },
        { name: 'file', label: 'OpenAPI Specification', type: 'file', accept: '.json,.yaml,.yml', req: true, show: v => v.source === 'openapi' },
        { name: 'url', label: 'URL (Source: URL)', req: true, show: v => v.source === 'openapi', hint: 'The endpoint the operations are called on, for example the OData URL of the Business Data Graph.' },
        { name: 'api', label: 'API', type: 'select', req: true, show: v => v.source === 'api', options: () => apis.map(a => ({ v: a.id, l: `${a.name}${a.rt && a.rt.status === 'Started' ? '' : ' (not deployed)'}` })) },
        { name: 'name', label: 'Name', req: true, validate: IS.nameCheck }, { name: 'mid', label: 'ID', req: true, show: v => v.source === 'openapi' },
        { name: 'path', label: 'MCP Path', req: true, validate: x => /^\/[\w/-]+$/.test(x) ? (allArts().some(a => a.type === 'MCPServer' && a.data && a.data.path === x) ? 'This MCP path is already used' : '') : 'Start with /; letters, digits, - and / only' },
        { name: 'ver', label: 'Version', value: '1.0.0', req: true }, { name: 'profile', label: 'Runtime Profile', type: 'readonly', value: 'Integration Cell' }] },
      { title: 'Select Tools', fields: [{ name: 'tools', label: 'Operations to expose as tools', type: 'checks', options: v => toolsFor(v).map(t => ({ v: t.name, l: `${t.method} ${t.path} · ${t.desc}` })), hint: 'Select the operations the AI agent needs.' }] },
    ], live: (v, k) => k === 'name' ? { mid: v.name.replace(/[^\w.-]+/g, '') } : {}, submit: 'Add', onSubmit: v => {
      let ops; try { ops = toolsFor(v); } catch (e) { toast(e.message); return false; }
      if (!v.tools.length) { toast('Select at least one tool'); return false; }
      const a = IS.newArt(p, { name: v.name, aid: v.mid || v.name.replace(/[^\w.-]+/g, '_'), desc: 'MCP server', type: 'MCPServer' }); a.profile = 'Integration Cell';
      a.data = { source: v.source, api: v.api || '', url: v.url || '', spec: v.source === 'openapi' ? v.file : '', path: v.path, ver: v.ver, tools: ops.map(o => Object.assign(o, { sel: v.tools.includes(o.name) })), policies: defPolicies(), prompts: [], resources: [] };
      IS.touch(p, a); emit('is-mcp', { act: 'add', name: a.name, source: v.source, path: v.path, tools: v.tools, api: v.api ? (IS.art(v.api) || {}).name : '' }); commit('MCP server added'); go(H('design', 'integrations', p.id, 'art', a.id)); return undefined; } });
  }
  function toolsFor(v) { if (v.source === 'api') { const a = IS.art(v.api); if (!a) return []; return IS.opsOf(a.data.spec); } if (!v.file) return []; return IS.opsOf(v.file); }
  IS.addMore = IS.addMore || []; IS.addMore.push(p => ({ label: 'API', icon: 'internet-browser', fn: () => addApi(p) }), p => ({ label: 'MCP Server', icon: 'connected', fn: () => addMcp(p) }));

  /* ---------- artifact pages ---------- */
  const tabs = (key, list) => `<div class="ism-tabs">${list.map(t => `<a class="${(U()[key] || list[0]) === t ? 'on' : ''}" data-cb="${cb(() => { U()[key] = t; render(); })}" id="ismTab-${t.replace(/\W/g, '')}">${t}</a>`).join('')}</div>`;
  const acts = (p, a) => { const dev = IS.canDesign(); const e = editing(a);
    return e ? B('Save', () => saveA(p, a), 'Emphasized', 'id="ismSave"') + B('Cancel', () => { U().artEdit = null; U().artW = null; render(); }, 'Transparent', 'id="ismCancel"')
      : (dev ? B('Edit', () => { U().artEdit = a.id; U().artW = JSON.parse(JSON.stringify(a.data)); render(); }, 'Emphasized', 'id="ismEdit"') + B('Deploy', () => deployA(p, a), 'Transparent', 'id="ismDeploy"') : '') + B('Developer Hub', () => go(H('devhub')), 'Transparent', 'id="ismDevHub" icon="grid"'); };
  function saveA(p, a) {
    const w = U().artW; if (a.type === 'API') { try { const o = IS.yaml(w.spec); if (!o || !o.openapi) throw new Error('The document has no "openapi" field'); if (o.components && Object.keys(o.components).some(k => k !== 'securitySchemes')) throw new Error('components: must contain only securitySchemes'); } catch (e) { toast('The specification is not valid: ' + e.message); U().specErr = e.message; render(); return; } }
    U().specErr = ''; a.data = w; U().artEdit = null; U().artW = null; IS.touch(p, a);
    if (a.type === 'API') emit('is-api', { act: 'save', name: a.name, ops: IS.opsOf(a.data.spec).map(o => o.name), pols: a.data.policies.map(x => x.k), scopes: (a.data.policies.find(x => x.k === 'authz') || {}).scopes || [], trust: !!(a.data.policies.find(x => x.k === 'authz') || {}).trustMcp, basic: !!((a.data.policies.find(x => x.k === 'auth') || {}).types || {}).basic, hdrs: a.data.policies.filter(x => x.k === 'cm').flatMap(x => (x.headers || []).map(h => h.name)) });
    else emit('is-mcp', { act: 'save', name: a.name, pols: a.data.policies.map(x => x.k), surge: (a.data.policies.find(x => x.k === 'surge') || null) });
    commit('Saved');
  }
  function deployA(p, a) {
    form({ title: `Deploy ${IS.TYPES[a.type][0]}`, size: 'sm', fields: [{ name: 'profile', label: 'Runtime Profile', type: 'select', placeholder: false, value: 'Integration Cell', options: ['Integration Cell', 'Cloud Integration'] }, { name: 'vh', label: 'Virtual Host', type: 'readonly', value: IS.vhost() }], submit: 'Yes', onSubmit: v => {
      if (v.profile !== 'Integration Cell') { toast(`${IS.TYPES[a.type][0]}s run only on the Integration Cell`); return false; }
      if (!IS.icActive()) { toast('The Integration Cell runtime is not active. Enable it in Settings › Runtimes.'); return false; }
      if (a.type === 'MCPServer' && a.data.source === 'api') { const api = IS.art(a.data.api); if (!api || !api.rt || api.rt.status !== 'Started') { toast('Deploy the API artifact first'); return false; } }
      a.rt = { status: 'Started', ver: a.version, at: now(), by: IS.me(), profile: 'Integration Cell', vhost: IS.vhost(), snap: JSON.parse(JSON.stringify(a.data)) }; a.draft = false; IS.touch(p, a);
      emit(a.type === 'API' ? 'is-api' : 'is-mcp', { act: 'deploy', name: a.name, profile: 'Integration Cell', pols: a.data.policies.map(x => x.k) }); commit(`${IS.TYPES[a.type][0]} deployed to the Integration Cell`); return undefined; } });
  }
  const urlOf = a => a.type === 'API' ? `https://${IS.vhost()}${a.data.basePath}` : `https://${IS.vhost()}${a.data.path}`;
  function head(p, a) { return IS.objHead([['Integrations and APIs', H('design', 'integrations')], [p.name, H('design', 'integrations', p.id, 'artifacts')], [a.name, null]], a.name, IS.TYPES[a.type][1], acts(p, a), IS.verLink(p, a)); }
  function overview(a) { const d = a.data; const kv = rows => `<div class="ism-kv">${rows.map(([k, v]) => `<span class="muted">${esc(k)}</span><span>${v}</span>`).join('')}</div>`;
    return a.type === 'API' ? kv([['API Base Path', `<span class="mono">${esc(d.basePath)}</span>`], ['Version', esc(d.apiVer)], ['Runtime Profile', 'Integration Cell'], ['Source', d.source === 'provider' ? `API Provider · destination <b>${esc(d.dest)}</b>` : esc(d.source)], ['Target', `<span class="mono">${esc(d.backend || '-')}</span>`], ['API URL', a.rt ? `<span class="mono" id="ismUrl">${esc(urlOf(a))}</span>` : '<span class="muted">Deploy to get the URL</span>'], ['Operations', String(IS.opsOf(d.spec).length)]])
      : kv([['MCP Path', `<span class="mono">${esc(d.path)}</span>`], ['Version', esc(d.ver)], ['Runtime Profile', 'Integration Cell'], ['Source', d.source === 'api' ? `API <b>${esc((IS.art(d.api) || {}).name || '?')}</b>` : 'HTTP Endpoint with OpenAPI Specification'], ['Target', `<span class="mono">${esc(d.source === 'api' ? urlOf(IS.art(d.api) || { type: 'API', data: { basePath: '?' } }) : d.url)}</span>`], ['MCP URL', a.rt ? `<span class="mono" id="ismUrl">${esc(urlOf(a))}</span> <ui5-button design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => { copy(urlOf(a)); emit('is-mcp', { act: 'copy-url', name: a.name }); })}"></ui5-button>` : '<span class="muted">Deploy to get the MCP URL</span>'], ['Tools', String(d.tools.filter(t => t.sel).length)]]); }
  // the policy model
  function policies(a) {
    const d = W(a); const e = editing(a); const sel = U().polSel; const ps = d.policies; const P = ps.find(x => x.id === sel);
    const snd = a.type === 'MCPServer' ? 'MCP Sender Adapter' : 'HTTP Sender Adapter'; const rcv = a.type === 'MCPServer' && d.source === 'api' ? 'API Receiver' : 'HTTP Receiver Adapter';
    const plus = i => e ? `<ui5-button design="Transparent" icon="add" class="ism-plus" tooltip="Add a policy here" data-cb="${cb(el => addPol(a, i, el))}"></ui5-button>` : '<span class="ism-arr">→</span>';
    const box = (x, i) => `<a class="ism-pol ${sel === x.id ? 'on' : ''}" data-pol="${esc(polName(x))}" data-cb="${cb(() => { U().polSel = x.id; U().polTab = 'Policy Settings'; render(); })}">${I(POL[x.k].icon)}<span>${esc(polName(x))}</span></a>${plus(i + 1)}`;
    const pal = e ? `<div class="ism-pal"><b>Policies</b>${['Security', 'Traffic Management', 'Transformation & Mediation'].map(g => `<div class="muted small">${g}</div>${Object.entries(POL).filter(([k, v]) => v.grp === g && !['auth', 'authz'].includes(k)).map(([k, v]) => `<a class="ism-pi" data-k="${k}" data-cb="${cb(() => insertPol(a, k, sel ? ps.findIndex(x => x.id === sel) + 1 : ps.length))}">${I(v.icon)} ${v.t}</a>`).join('')}`).join('')}<div class="muted small">Choose a policy to add it after the selected step.</div></div>` : '';
    return `<div class="ism-polw">${pal}<div class="ism-polm"><div class="ism-flow"><span class="ism-ad">${esc(snd)}</span>${plus(0)}${ps.map(box).join('')}<span class="ism-ad">${esc(rcv)}</span></div>
      ${P ? `<div class="ism-ps">${tabs('polTab', P.k === 'surge' || P.k === 'quota' ? ['Configure', 'Policy Settings'] : P.k === 'cm' ? ['Message Header', 'Exchange Property', 'Message Body'] : ['Policy Settings'])}${polSettings(a, P, e)}${e && !['auth', 'authz'].includes(P.k) ? `<ui5-button design="Transparent" icon="delete" id="ismPolDel" data-cb="${cb(() => { d.policies = ps.filter(x => x !== P); U().polSel = null; render(); })}">Delete Policy</ui5-button>` : ''}</div>` : '<div class="muted ism-ps">Select a step to see its settings.</div>'}</div></div>`;
  }
  function addPol(a, i, el) { showMenu(el, Object.entries(POL).filter(([k]) => !['auth', 'authz'].includes(k)).map(([k, v]) => ({ label: `${v.t} (${v.grp})`, icon: v.icon, fn: () => insertPol(a, k, i) }))); }
  function insertPol(a, k, i) { const d = W(a); const n = d.policies.filter(x => x.k === k).length + 1; const x = { id: 'p' + uid(), k, n };
    if (k === 'surge') Object.assign(x, { calls: 10, secs: 60, action: 'Abort' }); if (k === 'quota') Object.assign(x, { calls: 1000, per: 'day', action: 'Abort' }); if (k === 'cm') x.headers = [];
    d.policies.splice(Math.max(0, Math.min(i, d.policies.length)), 0, x); U().polSel = x.id; U().polTab = k === 'surge' || k === 'quota' ? 'Configure' : k === 'cm' ? 'Message Header' : 'Policy Settings'; render(); }
  function polSettings(a, P, e) {
    const tab = U().polTab; const dis = e ? '' : 'disabled'; const set = (k, v) => { P[k] = v; };
    const inp = (k, lab, type = 'Text') => `<div class="ism-f"><ui5-label show-colon>${lab}</ui5-label><ui5-input ${dis} type="${type}" value="${esc(P[k] == null ? '' : P[k])}" data-pk="${k}" id="ismP-${k}" data-cb-input="1"></ui5-input></div>`;
    if (P.k === 'auth') return `<p class="small">Verifies the identity of the consumer. Several methods can be active at the same time.</p>${[['basic', 'Basic Authentication'], ['oauth', 'OAuth 2.0'], ['cert', 'Client Certificate'], ['ext', 'External OAuth (OIDC): Microsoft Entra ID, Google, Okta']].map(([k, l]) => `<ui5-checkbox ${dis} text="${l}" id="ismAuth-${k}" ${P.types[k] ? 'checked' : ''} data-chg="${cb(el => { P.types[k] = el.checked; })}"></ui5-checkbox>`).join('<br>')}`;
    if (P.k === 'authz') return `<div class="ism-f"><ui5-label show-colon>Authorization Type</ui5-label><ui5-select ${dis} id="ismAzMode" data-chg="${cb(el => set('mode', el.selectedOption.value))}">${[['scope-or-key', 'OAuth Scope or Developer Key'], ['scope-and-key', 'OAuth Scope and Developer Key'], ['scope', 'OAuth Scope'], ['key', 'Developer Key']].map(([v, l]) => `<ui5-option value="${v}" ${P.mode === v ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select></div>${inp('scopeKey', 'Scope Key')}
      <div class="ism-f"><ui5-label show-colon>Scope</ui5-label><div>${P.scopes.map((s2, i) => `<ui5-tag design="Information" class="ism-scope">${esc(s2)}${e ? ` <ui5-icon name="decline" data-cb="${cb(() => { P.scopes.splice(i, 1); render(); })}"></ui5-icon>` : ''}</ui5-tag>`).join(' ')}${e ? ` <ui5-input id="ismScopeIn" placeholder="Add scope, Enter" style="width:12rem"></ui5-input>` : ''}</div></div>
      <ui5-checkbox ${dis} id="ismTrust" text="Trust Upstream MCP Authorization" ${P.trustMcp ? 'checked' : ''} data-chg="${cb(el => set('trustMcp', el.checked))}"></ui5-checkbox><p class="small muted">Access is granted with a valid OAuth scope or a valid developer key (per the type). An MCP server built on this API calls it with its own token: add the scope ESBMessaging.send and trust the upstream MCP authorization.</p>`;
    if (P.k === 'surge') return tab === 'Configure' ? `<p class="small">Protects the backend from bursts: at most this many calls in the time window.</p>${inp('calls', 'Number of Calls', 'Number')}${inp('secs', 'Time Window (seconds)', 'Number')}<div class="ism-f"><ui5-label show-colon>When exceeded</ui5-label><ui5-select ${dis} id="ismSurgeAct" data-chg="${cb(el => set('action', el.selectedOption.value))}">${['Abort', 'Continue'].map(x => `<ui5-option value="${x}" ${P.action === x ? 'selected' : ''}>${x === 'Abort' ? 'Abort the operation (HTTP 429)' : 'Continue and log'}</ui5-option>`).join('')}</ui5-select></div>` : `<p class="small">Name: ${esc(polName(P))}</p>`;
    if (P.k === 'quota') return tab === 'Configure' ? `${inp('calls', 'Allowed Calls', 'Number')}<div class="ism-f"><ui5-label show-colon>Per</ui5-label><ui5-select ${dis} data-chg="${cb(el => set('per', el.selectedOption.value))}">${['minute', 'hour', 'day', 'month'].map(x => `<ui5-option ${P.per === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select></div>` : `<p class="small">Name: ${esc(polName(P))}</p>`;
    if (P.k === 'cm') { if (tab !== 'Message Header') return `<p class="small muted">No ${esc(tab.toLowerCase())} changes.</p>`;
      return `<table class="is-tbl" id="ismCmTbl"><tr><th>Action</th><th>Name</th><th>Source Type</th><th>Source Value</th><th></th></tr>${(P.headers || []).map((h2, i) => `<tr><td><ui5-select ${dis} data-chg="${cb(el => { h2.action = el.selectedOption.value; })}">${['Create', 'Delete'].map(x => `<ui5-option ${h2.action === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select></td><td><ui5-input ${dis} class="ism-hn" value="${esc(h2.name)}" data-hi="${i}" data-hk="name"></ui5-input></td><td><ui5-select ${dis} data-chg="${cb(el => { h2.src = el.selectedOption.value; })}">${['Constant', 'Header', 'Exchange Property'].map(x => `<ui5-option ${h2.src === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select></td><td><ui5-input ${dis} class="ism-hv" value="${esc(h2.value)}" data-hi="${i}" data-hk="value"></ui5-input></td><td>${e ? `<ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { P.headers.splice(i, 1); render(); })}"></ui5-button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="is-empty">No headers.</td></tr>'}</table>${e ? `<ui5-button id="ismCmAdd" icon="add" data-cb="${cb(() => { P.headers.push({ action: 'Create', name: '', src: 'Constant', value: '' }); render(); })}">Add</ui5-button>` : ''}`; }
    return `<p class="small">${esc(POL[P.k].t)}: default settings.</p>`;
  }
  // inputs inside the policy panel write back on input
  document.addEventListener('input', ev => { const el = ev.target; if (!el || !el.closest || !el.closest('.ism-ps')) return; const a = IS.art(U().artEdit || ''); if (!a) return; const P = (U().artW.policies || []).find(x => x.id === U().polSel); if (!P) return;
    if (el.dataset.pk) P[el.dataset.pk] = el.type === 'Number' ? +el.value : el.value; if (el.dataset.hk) P.headers[+el.dataset.hi][el.dataset.hk] = el.value; });
  document.addEventListener('keydown', ev => { const el = ev.target; if (ev.key !== 'Enter' || !el || el.id !== 'ismScopeIn') return; const P = (U().artW.policies || []).find(x => x.id === U().polSel); if (P && el.value.trim()) { P.scopes.push(el.value.trim()); render(); } });
  function designer(a) { const d = W(a); const e = editing(a); const sub2 = U().desTab || 'Code';
    let ops = []; let err = ''; try { ops = IS.opsOf(d.spec); } catch (x) { err = x.message; }
    return `${tabs('desTab', ['Code', 'Operations'])}${U().specErr ? `<ui5-message-strip design="Negative" hide-close-button>${esc(U().specErr)}</ui5-message-strip>` : ''}${sub2 === 'Code' ? `<textarea class="ism-code mono" id="ismSpec" spellcheck="false" ${e ? '' : 'readonly'}>${esc(d.spec)}</textarea><div class="small muted">${e ? 'OpenAPI 3 in YAML (or JSON). Replace <span class="mono">paths: {}</span> with the operations; keep servers, securitySchemes and security as generated.' : 'Choose Edit to change the specification.'}</div>`
      : err ? `<ui5-message-strip design="Negative" hide-close-button>${esc(err)}</ui5-message-strip>` : `<table class="is-tbl" id="ismOps"><tr><th>Method</th><th>Path</th><th>Summary</th></tr>${ops.map(o => `<tr><td><ui5-tag>${o.method}</ui5-tag></td><td class="mono">${esc(o.path)}</td><td>${esc(o.desc)}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No operations yet.</td></tr>'}</table>`}`; }
  document.addEventListener('input', ev => { if (ev.target && ev.target.id === 'ismSpec' && U().artW) U().artW.spec = ev.target.value; });
  function toolsTab(a) { const d = W(a); const e = editing(a);
    return `<table class="is-tbl" id="ismTools"><tr><th></th><th>Tool</th><th>Operation</th><th>Description</th></tr>${d.tools.map(t => `<tr><td><ui5-checkbox ${e ? '' : 'disabled'} ${t.sel ? 'checked' : ''} data-chg="${cb(el => { t.sel = el.checked; })}"></ui5-checkbox></td><td class="mono">${esc(t.name)}</td><td><ui5-tag>${t.method}</ui5-tag> <span class="mono">${esc(t.path)}</span></td><td>${esc(t.desc)}</td></tr>`).join('')}</table>`; }
  IS.artPages = IS.artPages || {};
  IS.artPages.API = (p, a) => { const t = U().apiTab === 'designer' ? 'API Designer' : U().apiTabN || 'Overview';
    return { title: a.name, html: `<div class="is-page">${head(p, a)}<div class="is-card">${learn('An <b>API artifact</b> exposes a backend as a managed API on the Integration Cell. The <b>policy model</b> runs for every call: authentication, authorization, then your policies, then the receiver. MCP servers can be built on top of it.', 'docs')}
      <div class="ism-tabs">${['Overview', 'API Designer', 'Policies'].map(x => `<a class="${t === x ? 'on' : ''}" id="ismTab-${x.replace(/\W/g, '')}" data-cb="${cb(() => { U().apiTab = x === 'API Designer' ? 'designer' : ''; U().apiTabN = x; render(); })}">${x}</a>`).join('')}${t === 'API Designer' ? `<span class="grow"></span>${B('Switch to API Details', () => { U().apiTab = ''; U().apiTabN = 'Overview'; render(); }, 'Transparent', 'id="ismSwitch"')}` : ''}</div>
      ${t === 'Overview' ? overview(a) : t === 'API Designer' ? designer(a) : policies(a)}</div></div>` }; };
  IS.artPages.MCPServer = (p, a) => { const t = U().mcpTab || 'Overview';
    return { title: a.name, html: `<div class="is-page">${head(p, a)}<div class="is-card">${learn('An <b>MCP server</b> on the MCP gateway turns API operations into tools for AI agents. The gateway governs them: authentication, authorization, traffic limits and mediation, as for APIs.', 'docs')}
      ${tabs('mcpTab', ['Overview', 'Tools', 'Resources', 'Prompts', 'Policies'])}${t === 'Overview' ? overview(a) : t === 'Tools' ? toolsTab(a) : t === 'Policies' ? policies(a) : `<div class="is-empty">No ${t.toLowerCase()} defined. MCP servers created from operations expose tools.</div>`}</div></div>` }; };
  const dep0 = IS.deploy; IS.deploy = (p, a) => (a.type === 'API' || a.type === 'MCPServer') ? deployA(p, a) : dep0(p, a);

  /* ---------- Settings › Runtimes ---------- */
  IS.navMore = IS.navMore || [];
  IS.navMore.push(items => { if (IS.active('ci')) { items.push({ label: 'Developer Hub', icon: 'grid', href: H('devhub') }); const s = items.find(x => x.label === 'Settings'); const ch = { label: 'Runtimes', href: H('settings', 'runtimes') }; if (s) s.children.push(ch); else items.push({ label: 'Settings', icon: 'settings', children: [ch] }); } });
  IS.pages['settings/runtimes'] = () => { const ic = st().ic; const s2 = icStatus();
    return { title: 'Runtimes', html: `<div class="is-page">${IS.objHead([], 'Runtimes', 'settings', '')}<div class="is-card">${learn('Integration flows run on <b>Cloud Integration</b>. API artifacts and MCP servers need the <b>Integration Cell</b> (SAP-managed, Enhanced/Premium/Trial plans). Provisioning can take up to 30 minutes on a real tenant.', 'docs')}
      <table class="is-tbl" id="ismRt"><tr><th>Runtime</th><th>Type</th><th>Status</th><th></th></tr><tr><td><b>Cloud Integration</b></td><td>SAP-managed</td><td><ui5-tag design="Positive">Active</ui5-tag></td><td></td></tr>
      <tr><td><b>Integration Cell</b></td><td>SAP-managed</td><td><ui5-tag id="ismIcSt" design="${s2 === 'Active' ? 'Positive' : s2 === 'Provisioning' ? 'Information' : 'Neutral'}">${s2}</ui5-tag></td><td>${s2 === 'Not Enabled' ? B('Enable', () => { ic.status = 'Provisioning'; ic.t = tnow(); emit('is-ic', { status: 'Provisioning' }); commit('Integration Cell provisioning started'); }, 'Emphasized', 'id="ismIcEnable"') : s2 === 'Provisioning' ? B('Refresh', () => { if (icStatus() === 'Active') emit('is-ic', { status: 'Active' }); render(); }, 'Transparent', 'id="ismIcRefresh"') : `<span class="muted small">Virtual host ${esc(IS.vhost())}</span>`}</td></tr></table></div></div>` }; };

  /* ---------- Developer Hub ---------- */
  const DH = () => st().dh;
  const reqStatus = r => { if (r.status === 'Running' && tnow() - r.t > 5000) { r.status = 'Success'; const pr = DH().products.find(x => x.id === r.prod); if (pr) { pr.status = 'Published'; emit('dh-product', { act: 'published', name: pr.name, arts: pr.arts.map(id => (IS.art(id) || {}).name) }); } save(); } return r.status; };
  const subStatus = s => { if (s.status === 'Provisioning' && tnow() - s.t > 4000) { s.status = 'Active'; emit('dh-sub', { act: 'active', name: s.name, kind: s.kind }); save(); } return s.status; };
  const tick = () => { DH().reqs.forEach(reqStatus); DH().subs.forEach(subStatus); };
  const dhNav = cur => `<div class="dh-top"><b>Developer Hub</b>${[['Home', H('devhub')], ['My Workspace', H('devhub', 'workspace')]].map(([l, h]) => `<a class="${cur === l ? 'on' : ''}" href="${h}" id="dhNav-${l.replace(/\W/g, '')}">${l}</a>`).join('')}<a class="${cur === 'Admin' ? 'on' : ''}" id="dhAdmin" data-cb="${cb(el => showMenu(el, [{ label: 'Content', icon: 'product', fn: () => go(H('devhub', 'admin', 'content')) }, { label: 'Scheduled Requests', icon: 'history', fn: () => go(H('devhub', 'admin', 'requests')) }]))}">Admin Center ▾</a><span class="grow"></span>${B('Back to Integration Suite', () => go(H('design', 'integrations')), 'Transparent', 'icon="nav-back"')}</div>`;
  IS.dhNav = (...a) => dhNav(...a);
  const mcps = () => allArts().filter(a => a.type === 'MCPServer' && a.rt && a.rt.status === 'Started'); const apisDep = () => allArts().filter(a => a.type === 'API' && a.rt && a.rt.status === 'Started');
  function createProduct(sel) { const arts = sel.map(id => IS.art(id)).filter(Boolean); if (!arts.length) { toast('Select at least one artifact'); return; }
    form({ title: 'Create Product', size: 'wide', fields: [{ name: 'name', label: 'Name', req: true }, { name: 'pid', label: 'ID', req: true, validate: x => /^[A-Za-z][\w-]*$/.test(x) ? (DH().products.some(p => p.pid === x) ? 'A product with this ID exists' : '') : 'Letters, digits, - and _' }, { name: 'short', label: 'Short Text' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3, req: true }, { name: 'arts', label: 'Content', type: 'readonly', value: arts.map(a => a.name).join(', ') }],
      live: (v, k) => k === 'name' ? { pid: v.name.replace(/[^\w-]+/g, '') } : {}, submit: 'Publish', onSubmit: v => {
        const pr = { id: uid(), name: v.name, pid: v.pid, short: v.short, desc: v.desc, arts: arts.map(a => a.id), status: 'Publishing', at: now() }; DH().products.push(pr);
        DH().reqs.unshift({ id: uid(), what: `Publish product ${v.name} (AI-assisted content creation)`, prod: pr.id, status: 'Running', t: tnow(), at: now() });
        U().dhSel = []; emit('dh-product', { act: 'create', name: v.name, arts: arts.map(a => a.name), kinds: arts.map(a => a.type) }); commit('Publishing started. See Admin Center › Scheduled Requests.'); go(H('devhub', 'admin', 'requests')); } }); }
  function subscribe(pr, kind) {
    form({ title: `Create New Subscription for ${kind}`, size: 'wide', fields: [{ name: 'prod', label: 'Product', type: 'readonly', value: pr.name }, { name: 'name', label: 'Name', req: true, validate: x => DH().subs.some(s => s.name === x) ? 'A subscription with this name exists' : '' }, { name: 'short', label: 'Short Text' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3 }], submit: 'Create', onSubmit: v => {
      const s = { id: uid(), kind, prod: pr.id, name: v.name, short: v.short, desc: v.desc, status: 'Provisioning', t: tnow(), at: now(), key: 'sb-' + guid() + '!b' + (40000 + Math.floor(Math.random() * 9999)) + '|it-rt-' + sub() + '!b117912', secret: guid().slice(0, 8) + '-' + uid() + '$' + uid().slice(0, 6) + '=' };
      DH().subs.push(s); emit('dh-sub', { act: 'create', name: s.name, kind, product: pr.name }); commit('Subscription created. Credentials are ready in a few moments (My Workspace › Subscriptions).'); go(H('devhub', 'workspace', s.id)); } }); }
  const field = (l, v, id) => `<div class="dh-cred"><span class="muted">${esc(l)}</span><span class="mono" id="${id}">${esc(v)}</span><ui5-button design="Transparent" icon="copy" tooltip="Copy" data-cb="${cb(() => { copy(v); emit('dh-cred', { what: l }); })}"></ui5-button></div>`;
  IS.pages.devhub = ctx => {
    tick(); const [, a, b] = ctx.parts; const d = DH();
    if (IS.dhApim && (a === 'apiproduct' || a === 'apiref' || (a === 'workspace' && b && (d.subs.find(x => x.id === b) || {}).apimProd))) return IS.dhApim(ctx);
    if (a === 'admin' && b === 'requests') return { title: 'Scheduled Requests', html: `<div class="is-page dh">${dhNav('Admin')}<div class="is-card"><h2>Scheduled Requests</h2><table class="is-tbl" id="dhReqs"><tr><th>Request</th><th>Status</th><th>Created</th></tr>${d.reqs.map(r => `<tr><td>${esc(r.what)}</td><td><ui5-tag design="${reqStatus(r) === 'Success' ? 'Positive' : 'Information'}">${r.status}</ui5-tag></td><td>${fmtDate(r.at)}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No requests.</td></tr>'}</table>${B('Refresh', () => render(), 'Transparent', 'id="dhReqRefresh" icon="refresh"')}</div></div>` };
    if (a === 'admin' && b === 'content') { const sys = ctx.parts[3]; const tab = U().dhTab || 'AI Artifacts'; U().dhSel = U().dhSel || [];
      if (!sys) return { title: 'Manage Content', html: `<div class="is-page dh">${dhNav('Admin')}<div class="is-card"><h2>Manage Content</h2>${tabs('dhCTab', ['Business Systems', 'Products'])}${(U().dhCTab || 'Business Systems') === 'Business Systems' ? `<table class="is-tbl" id="dhSys"><tr><th>Business System</th><th>Type</th><th>Runtime</th></tr><tr class="is-row" data-href="${H('devhub', 'admin', 'content', 'is')}"><td><a href="${H('devhub', 'admin', 'content', 'is')}" id="dhSysIs"><b>Integration Suite (${esc(sub())})</b></a></td><td>SAP Integration Suite</td><td>Integration Cell ${IS.icActive() ? '<ui5-tag design="Positive">Active</ui5-tag>' : '<ui5-tag>Not enabled</ui5-tag>'}</td></tr></table>` : `<table class="is-tbl"><tr><th>Product</th><th>Status</th><th>Content</th></tr>${d.products.map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.status)}</td><td>${p.arts.map(id => esc((IS.art(id) || {}).name || '?')).join(', ')}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No products.</td></tr>'}</table>`}</div></div>` };
      const list = tab === 'APIs' ? apisDep() : mcps();
      return { title: 'Business System', html: `<div class="is-page dh">${dhNav('Admin')}<div class="is-card"><h2>Integration Suite (${esc(sub())})</h2><p class="muted small">Deployed content of the Integration Cell. Select artifacts and create a product to publish them in the catalog.</p>
        <div class="ism-tabs">${['APIs', 'AI Artifacts'].map(x => `<a class="${tab === x ? 'on' : ''}" id="dhTab-${x.replace(/\W/g, '')}" data-cb="${cb(() => { U().dhTab = x; U().dhSel = []; render(); })}">${x}${x === 'AI Artifacts' ? ' (MCP Servers)' : ''}</a>`).join('')}<span class="grow"></span>${B('Create Product', () => createProduct(U().dhSel), 'Emphasized', 'id="dhCreateProd"')}</div>
        <table class="is-tbl" id="dhArts"><tr><th></th><th>Name</th><th>${tab === 'APIs' ? 'Base Path' : 'MCP Path'}</th><th>Version</th></tr>${list.map(x => `<tr><td><ui5-checkbox data-name="${esc(x.name)}" ${U().dhSel.includes(x.id) ? 'checked' : ''} data-chg="${cb(el => { U().dhSel = el.checked ? U().dhSel.concat(x.id) : U().dhSel.filter(y => y !== x.id); })}"></ui5-checkbox></td><td><b>${esc(x.name)}</b></td><td class="mono">${esc(x.type === 'API' ? x.data.basePath : x.data.path)}</td><td>${esc(x.version)}</td></tr>`).join('') || `<tr><td colspan="4" class="is-empty">No deployed ${tab === 'APIs' ? 'APIs' : 'MCP servers'}. Deploy them to the Integration Cell first.</td></tr>`}</table></div></div>` }; }
    if (a === 'product') { const pr = d.products.find(x => x.id === b); if (!pr) return '<div class="is-pad">Product not found</div>';
      return { title: pr.name, html: `<div class="is-page dh">${dhNav('Home')}<div class="is-card"><div class="is-ctb"><h2>${esc(pr.name)}</h2><span class="grow"></span><ui5-button design="Emphasized" id="dhSubscribe" end-icon="slim-arrow-down" ${pr.status === 'Published' ? '' : 'disabled'} data-cb="${cb(el => showMenu(el, [{ label: 'Create New Subscription for Application', icon: 'sys-enter', fn: () => subscribe(pr, 'Application') }, { label: 'Create New Subscription for Agent', icon: 'ai', fn: () => subscribe(pr, 'Agent') }]))}">Subscribe</ui5-button></div>
        <p>${esc(pr.desc)}</p><h3>Content</h3><table class="is-tbl"><tr><th>Name</th><th>Type</th><th>URL</th></tr>${pr.arts.map(id => IS.art(id)).filter(Boolean).map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${IS.TYPES[x.type][0]}</td><td class="mono">${esc(urlOf(x))}</td></tr>`).join('')}</table></div></div>` }; }
    if (a === 'workspace') { const s = b && d.subs.find(x => x.id === b); if (s) { const pr = d.products.find(x => x.id === s.prod) || {}; subStatus(s);
        return { title: s.name, html: `<div class="is-page dh">${dhNav('My Workspace')}<div class="is-card"><h2>${esc(s.name)}</h2><p class="muted">Subscription for ${esc(s.kind)} · product ${esc(pr.name || '?')} · <ui5-tag design="${s.status === 'Active' ? 'Positive' : 'Information'}" id="dhSubSt">${s.status}</ui5-tag></p><h3>Overview</h3><p>${esc(s.desc || '')}</p>
          <h3>Credentials</h3>${s.status === 'Active' ? field('Token URL', tokenUrl(), 'dhTokUrl') + field('Key', s.key, 'dhKey') + field('Secret', s.secret, 'dhSecret') + `<p class="small muted">OAuth 2.0 client credentials: POST to the token URL with grant_type=client_credentials, client_id = Key, client_secret = Secret. Tokens expire after 3600 seconds.</p>` : `<p class="muted">The credentials are being created… ${B('Refresh', () => render(), 'Transparent', 'id="dhSubRefresh" icon="refresh"')}</p>`}
          <h3>Endpoints</h3>${(pr.arts || []).map(id => IS.art(id)).filter(Boolean).map(x => `<div class="mono small">${esc(urlOf(x))}</div>`).join('')}</div></div>` }; }
      const k = U().dhWTab || 'Agents';
      return { title: 'My Workspace', html: `<div class="is-page dh">${dhNav('My Workspace')}<div class="is-card"><h2>Subscriptions</h2>${tabs('dhWTab', ['Applications', 'Agents'])}${k === 'Applications' && IS.dhApiProducts && IS.dhApiProducts().length ? `<div class="is-ctb"><span class="grow"></span>${IS.B('Create Application', () => IS.dhCreateApp(), 'Transparent', 'icon="add" id="dhCreateApp"')}</div>` : ''}<table class="is-tbl" id="dhSubs"><tr><th>Name</th><th>Product</th><th>Status</th></tr>${d.subs.filter(s => s.kind === (k === 'Agents' ? 'Agent' : 'Application')).map(s => `<tr class="is-row" data-href="${H('devhub', 'workspace', s.id)}"><td><a href="${H('devhub', 'workspace', s.id)}"><b>${esc(s.name)}</b></a></td><td>${esc(s.apimProd ? (s.apimProds || [s.apimProd]).map(n => ((IS.apim().products || []).find(x => x.name === n) || { title: n }).title || n).join(', ') : (d.products.find(x => x.id === s.prod) || {}).name || '')}</td><td>${subStatus(s)}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No subscriptions.</td></tr>'}</table></div></div>` }; }
    const pubs = d.products.filter(p => p.status === 'Published');
    return { title: 'Developer Hub', html: `<div class="is-page dh">${dhNav('Home')}<div class="dh-hero"><h1>Discover APIs, events and MCP servers</h1><p>Products published by your integration teams.</p></div><div class="dh-cards">${pubs.map(p => `<a class="dh-card" href="${H('devhub', 'product', p.id)}" data-prod="${esc(p.name)}"><b>${esc(p.name)}</b><span class="muted small">${esc(p.short || p.desc)}</span><span class="small">${p.arts.length} artifact${p.arts.length === 1 ? '' : 's'} · ${p.arts.map(id => IS.TYPES[(IS.art(id) || {}).type || 'API'][0]).join(', ')}</span></a>`).join('')}${(IS.dhApiProducts ? IS.dhApiProducts() : []).map(p => `<a class="dh-card" href="${H('devhub', 'apiproduct', encodeURIComponent(p.name))}" data-prod="${esc(p.name)}" data-kind="apim"><b>${esc(p.title || p.name)}</b><span class="muted small">${esc(p.short || p.desc || '')}</span><span class="small">${(p.apis || []).length} API${(p.apis || []).length === 1 ? '' : 's'} · API Management</span></a>`).join('')}${pubs.length || (IS.dhApiProducts && IS.dhApiProducts().length) ? '' : '<div class="is-empty">No products yet. Publish one in Admin Center › Content, or publish an API product on Design › APIs › Products.</div>'}</div></div>` };
  };

  /* ---------- runtime: token URL, gateway, backends ---------- */
  const tokHost = () => `${sub()}.authentication.eu10.hana.ondemand.com`.toLowerCase();
  const formOf = b => { const o = {}; String(b || '').split('&').forEach(x => { const [k, ...v] = x.split('='); if (k) o[decodeURIComponent(k)] = decodeURIComponent(v.join('=').replace(/\+/g, ' ')); }); return o; };
  const hg = (h, k) => { const f = Object.keys(h || {}).find(x => x.toLowerCase() === k); return f ? h[f] : ''; };
  const surgeLog = {};
  AIC.extHost = host => { host = String(host).toLowerCase(); return host === tokHost() || host === IS.vhost().toLowerCase() || BACKENDS.some(b => b[0] === host); };
  AIC.ext = AIC.ext || [];
  AIC.ext.push((req, u) => {
    const host = u.host.toLowerCase(); if (!AIC.extHost(host)) return null; const method = req.method; const headers = {}; Object.entries(req.headers || {}).forEach(([k, v]) => { headers[k.toLowerCase()] = v; });
    const q = Object.fromEntries(u.searchParams); const path = decodeURIComponent(u.pathname);
    if (host === tokHost()) { if (!/\/oauth\/token$/.test(path)) return { status: 404, body: 'Not Found' };
      const f = Object.assign({}, q, typeof req.body === 'string' ? formOf(req.body) : (req.body || {})); let cid = f.client_id, sec = f.client_secret; const ba = /^Basic\s+(.+)$/i.exec(headers.authorization || ''); if (ba) { try { const x = atob(ba[1]); const i = x.indexOf(':'); cid = decodeURIComponent(x.slice(0, i)); sec = decodeURIComponent(x.slice(i + 1)); } catch (e) { /* ignore */ } }
      if (f.grant_type !== 'client_credentials') return { status: 400, body: { error: 'unsupported_grant_type', error_description: 'Use grant_type=client_credentials' } };
      const s = DH().subs.find(x => x.key === cid); if (!s || s.secret !== sec || subStatus(s) !== 'Active') return { status: 401, body: { error: 'unauthorized', error_description: 'Bad credentials' } };
      const tok = 'eyJhbGciOiJSUzI1NiJ9.' + btoa(J({ client_id: cid, scope: ['API.invoke', 'ESBMessaging.send'], sub: s.name })).replace(/=+$/, '') + '.' + uid() + uid(); DH().tokens[tok] = { sub: s.id, exp: tnow() + 3600000 }; save();
      emit('dh-token', { sub: s.name, via: req.via || '' }); return { status: 200, body: { access_token: tok, token_type: 'bearer', expires_in: 3599, scope: 'API.invoke ESBMessaging.send', jti: uid() } }; }
    if (host === IS.vhost().toLowerCase()) return gateway(method, path, q, req.body, headers, req.via);
    const be = BACKENDS.find(b => b[0] === host); return be ? be[1](method, path, q, req.body, headers) : null;
  });
  const rpcErr = (id, code, message, status = 200) => ({ status, body: { jsonrpc: '2.0', id, error: { code, message } } });
  function checkPolicies(a, headers, kind) {
    const pol = (a.rt.snap || a.data).policies; const auth = pol.find(x => x.k === 'auth') || { types: {} }; const az = pol.find(x => x.k === 'authz') || { mode: 'scope', scopes: [] };
    const bearer = /^Bearer\s+(\S+)/i.exec(headers.authorization || ''); const basic = /^Basic\s+/i.test(headers.authorization || '');
    let tok = null; if (bearer) { tok = DH().tokens[bearer[1]]; if (!tok || tok.exp < tnow()) return { status: 401, body: { error: 'invalid_token', error_description: 'The access token is invalid or expired. Get a new one from the token URL.' } }; }
    else if (basic && !auth.types.basic) return { status: 401, body: { error: 'unauthorized', error_description: 'Basic authentication is not enabled in the Authentication policy' } };
    else if (!basic) return { status: 401, body: { error: 'unauthorized', error_description: 'Authentication required: send Authorization: Bearer <access token>' } };
    if (tok) { const s = DH().subs.find(x => x.id === tok.sub); const pr = s && DH().products.find(x => x.id === s.prod); const ok = pr && (pr.arts.includes(a.id) || (kind === 'upstream'));
      if (!ok) return { status: 403, body: { error: 'forbidden', error_description: `The subscription has no access to ${a.name}` } }; }
    if (az.mode !== 'key' && !(az.scopes || []).includes('API.invoke') && kind !== 'upstream') return { status: 403, body: { error: 'insufficient_scope', error_description: 'Required scope missing' } };
    return null;
  }
  function surge(a, isCall) { const sg = ((a.rt.snap || a.data).policies || []).find(x => x.k === 'surge'); if (!sg || !isCall) return null; const k = a.id; const t0 = tnow(); surgeLog[k] = (surgeLog[k] || []).filter(x => t0 - x < (+sg.secs || 10) * 1000); surgeLog[k].push(t0);
    if (surgeLog[k].length > (+sg.calls || 5) && sg.action !== 'Continue') { emit('is-surge', { name: a.name, n: surgeLog[k].length }); return true; } return false; }
  function callOp(a, op, args, headers, upstream) {
    // through an API artifact (MCP server built on an API), or straight to the backend URL
    let base, hdrs = {}, api = null;
    if (a.type === 'MCPServer' && (a.rt.snap || a.data).source === 'api') { api = IS.art((a.rt.snap || a.data).api); if (!api || !api.rt || api.rt.status !== 'Started') return { status: 503, body: { error: 'The API artifact behind this MCP server is not deployed' } };
      const az = (api.rt.snap || api.data).policies.find(x => x.k === 'authz') || { scopes: [] }; if (!(az.scopes || []).includes('ESBMessaging.send') || !az.trustMcp) return { status: 403, body: { error: 'forbidden', error_description: `API ${api.name} rejected the call from the MCP server: its Authorization policy needs the scope ESBMessaging.send and "Trust Upstream MCP Authorization".` } };
      return callOp(api, op, args, headers, true); }
    const d = a.rt.snap || a.data; if (a.type === 'API') { const de = destOf(d.dest); base = d.source === 'provider' ? ((de && de.url) || '') + (d.relUrl || '') : (d.url || '') + (d.relUrl || ''); if (de && de.auth === 'BasicAuthentication') hdrs.authorization = 'Basic ' + btoa(`${(de.f && (de.f.User || de.f.user)) || de.user || ''}:${(de.f && (de.f.Password || de.f.password)) || de.password || ''}`);
      d.policies.filter(x => x.k === 'cm').forEach(cm => (cm.headers || []).forEach(h => { if (h.action === 'Delete') delete hdrs[h.name.toLowerCase()]; else if (h.name) hdrs[h.name.toLowerCase()] = h.value; })); }
    else base = d.url;
    let p = op.path; const qs = {}; const body = {}; const inPath = new Set((op.path.match(/\{(\w+)\}/g) || []).map(x => x.slice(1, -1)));
    Object.entries(args || {}).forEach(([k, v]) => { if (inPath.has(k)) p = p.replace(`{${k}}`, encodeURIComponent(v)); else if (op.method === 'GET') qs[k] = v; else body[k] = v; });
    if (/\{\w+\}/.test(p)) return { status: 400, body: { error: `Missing path parameter in ${op.path}` } };
    let u; try { u = new URL(base.replace(/\/$/, '') + p); } catch (e) { return { status: 502, body: { error: 'Bad target URL: ' + base } }; } Object.entries(qs).forEach(([k, v]) => u.searchParams.set(k, v));
    const be = BACKENDS.find(b => b[0] === u.host.toLowerCase()); if (!be) return { status: 502, body: { error: `Could not reach ${u.host}` } };
    return be[1](op.method, decodeURIComponent(u.pathname), Object.fromEntries(u.searchParams), J(body), hdrs);
  }
  function gateway(method, path, q, body, headers, via) {
    const arts = allArts().filter(a => a.rt && a.rt.status === 'Started' && (a.type === 'MCPServer' || a.type === 'API'));
    const mcp = arts.find(a => a.type === 'MCPServer' && (path === a.data.path || path === a.data.path + '/'));
    if (mcp) {
      if (method === 'GET') return { status: 405, body: { jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null } };
      const b = typeof body === 'string' ? (() => { try { return JSON.parse(body); } catch (e) { return {}; } })() : (body || {}); const id = b.id === undefined ? null : b.id;
      const pe = checkPolicies(mcp, headers, 'mcp'); if (pe) { emit('is-gw', { name: mcp.name, status: pe.status, m: b.method, via }); return pe; }
      emit('is-gw', { name: mcp.name, status: 200, m: b.method, tool: (b.params || {}).name || '', via });
      const tools = (mcp.rt.snap || mcp.data).tools.filter(t => t.sel);
      if (b.method === 'initialize') return { status: 200, body: { jsonrpc: '2.0', id, result: { protocolVersion: '2025-11-25', capabilities: { tools: { listChanged: false } }, serverInfo: { name: mcp.name, version: (mcp.rt.snap || mcp.data).ver } } } };
      if (/^notifications\//.test(b.method || '')) return { status: 202, body: '' };
      if (b.method === 'tools/list') return { status: 200, body: { jsonrpc: '2.0', id, result: { tools: tools.map(t => ({ name: t.name, description: t.desc, inputSchema: t.inputSchema })) } } };
      if (b.method === 'tools/call') { const t = tools.find(x => x.name === (b.params || {}).name); if (!t) return rpcErr(id, -32602, `Unknown tool: ${(b.params || {}).name}`);
        if (surge(mcp, true)) return rpcErr(id, -32000, 'Surge protection: too many calls, try again later (HTTP 429)', 429);
        const r = callOp(mcp, t, (b.params || {}).arguments || {}, headers); const ok = r.status < 400; emit('mcp-tool', { server: mcp.name, tool: t.name, ok, status: r.status, via, args: (b.params || {}).arguments || {} });
        return { status: 200, body: { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: typeof r.body === 'string' ? r.body : JSON.stringify(r.body) }], structuredContent: typeof r.body === 'object' ? r.body : undefined, isError: !ok } } }; }
      return rpcErr(id, -32601, `Method not found: ${b.method}`); }
    const api = arts.find(a => a.type === 'API' && (path === a.data.basePath || path.startsWith(a.data.basePath + '/')));
    if (api) { const pe = checkPolicies(api, headers, 'api'); if (pe) return pe; const rest = path.slice(api.data.basePath.length) || '/';
      const op = IS.opsOf(api.rt.snap.spec).find(o => o.method === method && new RegExp('^' + o.path.replace(/\{\w+\}/g, '[^/]+') + '$').test(rest)); if (!op) return { status: 404, body: { error: `No operation ${method} ${rest}` } };
      const args = Object.assign({}, q); const m = new RegExp('^' + op.path.replace(/\{(\w+)\}/g, '(?<$1>[^/]+)') + '$').exec(rest); Object.assign(args, (m && m.groups) || {});
      if (body) { try { Object.assign(args, typeof body === 'string' ? JSON.parse(body) : body); } catch (e) { /* not json */ } }
      return callOp(api, op, args, headers); }
    return { status: 404, body: { error: 'No API or MCP server is deployed on this path', path } };
  }

  /* ---------- MCP Inspector in the browser (Business Application Studio, port 6274) ---------- */
  const IN = sp => (sp.mcpWeb = sp.mcpWeb || { servers: [], tab: 'Servers', sel: null, tool: null, res: null, args: {} });
  function inspView(sp) {
    const x = IN(sp); const conn = x.servers.filter(s => s.on);
    const tools = conn.flatMap(s => (s.tools || []).map(t => Object.assign({ srv: s.id }, t))); const T0 = tools.find(t => t.name === x.tool);
    const card = s => `<div class="mi-card ${s.on ? 'on' : ''} ${s.err ? 'err' : ''}" data-srv="${esc(s.id)}"><div class="mi-ch"><b>${esc(s.id)}</b><span class="grow"></span><ui5-switch class="mi-sw" ${s.on ? 'checked' : ''} text-on="" text-off="" data-chg="${cb(el => toggle(sp, s, el.checked))}"></ui5-switch></div><div class="mono small">${esc(s.transport)} · ${esc(s.url)}</div><div class="small ${s.on ? 'mi-ok' : 'muted'}">${s.on ? `Connected · ${s.tools.length} tools` : s.err ? esc(s.err) : 'Disconnected'}</div><div>${B('Settings', () => settings(sp, s), 'Transparent', 'class="mi-set" icon="action-settings"')}${B('Remove', () => { x.servers = x.servers.filter(y => y !== s); save(); render(); }, 'Transparent', 'icon="delete"')}</div></div>`;
    const props = T0 ? Object.entries((T0.inputSchema || {}).properties || {}) : [];
    return `<div class="mi"><div class="mi-top"><b>MCP Inspector</b>${['Servers', 'Tools'].map(t => `<a class="${x.tab === t ? 'on' : ''}" id="miTab-${t}" data-cb="${cb(() => { x.tab = t; render(); })}">${t}</a>`).join('')}<span class="grow"></span><span class="muted small">v2.2.0 · proxy localhost:6277</span></div>
      ${x.tab === 'Servers' ? `<div class="mi-bar"><ui5-button id="miAdd" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: '+ Add manually', icon: 'add', fn: () => addSrv(sp) }]))}">Add Servers</ui5-button></div><div class="mi-cards">${x.servers.map(card).join('') || '<div class="muted">No servers. Add Servers › + Add manually.</div>'}</div>`
      : `<div class="mi-tools"><div class="mi-tl">${tools.map(t => `<a class="${x.tool === t.name ? 'on' : ''}" data-tool="${esc(t.name)}" data-cb="${cb(() => { x.tool = t.name; x.res = null; x.args = {}; render(); })}"><b>${esc(t.description || t.name)}</b><span class="mono small">${esc(t.name)}</span></a>`).join('') || '<div class="muted">Connect a server first.</div>'}</div>
        <div class="mi-form">${T0 ? `<h3>${esc(T0.description || T0.name)}</h3><div class="mono small muted">${esc(T0.name)}</div>${props.map(([k, s]) => `<div class="ism-f"><ui5-label show-colon>${esc(k)}${((T0.inputSchema.required || []).includes(k)) ? ' *' : ''}</ui5-label>${s.type === 'object' || s.type === 'array' ? `<textarea class="mi-arg mono" data-arg="${esc(k)}" rows="5" placeholder="JSON">${esc(x.args[k] || '')}</textarea>` : `<ui5-input class="mi-arg" data-arg="${esc(k)}" value="${esc(x.args[k] || '')}" placeholder="${esc(s.type || 'string')}"></ui5-input>`}</div>`).join('') || '<p class="muted small">No parameters.</p>'}${B('Execute Tool', () => execTool(sp, T0), 'Emphasized', 'id="miExec"')}` : '<div class="muted">Select a tool.</div>'}</div>
        <div class="mi-res"><h3>Results</h3>${x.res ? `<pre class="mono small" id="miResult">${esc(J(x.res))}</pre>` : '<div class="muted small">Run a tool to see its result.</div>'}</div></div>`}</div>`;
  }
  document.addEventListener('input', ev => { const el = ev.target; if (!el || !el.classList || !el.classList.contains('mi-arg')) return; const sp = curSp(); if (sp) IN(sp).args[el.dataset.arg] = el.value; });
  const curSp = () => (S.build && S.build.devSpaces || []).find(s => location.hash.includes(s.id)) || (S.build && S.build.devSpaces || [])[0];
  function addSrv(sp) { form({ title: 'Add server', size: '', fields: [{ name: 'id', label: 'Server ID', req: true }, { name: 'transport', label: 'Transport', type: 'select', placeholder: false, value: 'stdio', options: ['stdio', 'sse', 'streamable-http'] }, { name: 'url', label: 'URL', req: true, show: v => v.transport !== 'stdio' }, { name: 'cmd', label: 'Command', show: v => v.transport === 'stdio' }], submit: 'Add', onSubmit: v => {
    if (v.transport === 'stdio') { toast('stdio servers run a local command; MyBTP supports streamable-http and sse servers'); return false; }
    IN(sp).servers.push({ id: v.id, transport: v.transport, url: v.url.trim(), headers: [], ent: false, on: false, tools: [] }); emit('mi-web', { act: 'add', id: v.id, transport: v.transport, url: v.url }); save(); render(); return undefined; } }); }
  function settings(sp, s) { const rows = s.headers.map((h, i) => ({ name: 'h' + i, label: 'Header ' + (i + 1), value: `${h.k}: ${h.v}` }));
    form({ title: `Server Settings: ${s.id}`, size: 'wide', fields: [{ name: 'html', type: 'html', html: '<h4>Custom Headers</h4><p class="small muted">One header per field, as Name: Value. The Bearer token already includes the Bearer prefix.</p>' }, ...rows, { name: 'hnew', label: '+ Add Header (Name: Value)', placeholder: 'Authorization: Bearer eyJ…' }, { name: 'html2', type: 'html', html: '<h4>OAuth Settings</h4>' }, { name: 'ent', label: 'Enterprise-managed authorization', type: 'checkbox', value: !!s.ent }], submit: 'Close', onSubmit: v => {
      const hs = Object.keys(v).filter(k => /^h\d+$/.test(k)).map(k => v[k]).concat(v.hnew ? [v.hnew] : []).filter(Boolean).map(x => { const i = x.indexOf(':'); return { k: x.slice(0, i).trim(), v: x.slice(i + 1).trim() }; }).filter(h => h.k);
      s.headers = hs; s.ent = !!v.ent; emit('mi-web', { act: 'settings', id: s.id, headers: hs.map(h => h.k), bearer: hs.some(h => /^authorization$/i.test(h.k) && /^Bearer\s+\S+/.test(h.v)), ent: s.ent }); save(); render(); return undefined; } }); }
  const post = (s, body) => { const h = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }; s.headers.forEach(x => { h[x.k] = x.v; }); return AIC.request({ method: 'POST', url: s.url, headers: h, body: J(body), via: 'mcp-inspector' }); };
  function toggle(sp, s, on) {
    if (!on) { s.on = false; s.tools = []; save(); render(); return; }
    if (s.ent) { s.err = 'Connection failed: issuer mismatch (enterprise-managed authorization). Clear it and use a custom Authorization header.'; s.on = false; emit('mi-web', { act: 'connect', id: s.id, ok: false, err: 'issuer' }); save(); render(); return; }
    let r; try { r = post(s, { jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'inspector', version: '2.2.0' } } }); } catch (e) { r = { status: 0, error: e.message }; }
    if (!r.status) { s.err = `Connection failed: ${r.error || 'cannot reach ' + s.url}`; }
    else if (r.status >= 400) { s.err = `Connection failed: ${r.status} ${r.status === 401 ? 'Unauthorized' : r.status === 403 ? 'Forbidden' : ''} ${r.body && r.body.error_description ? '· ' + r.body.error_description : ''}`; }
    else { post(s, { jsonrpc: '2.0', method: 'notifications/initialized' }); const l = post(s, { jsonrpc: '2.0', id: 1, method: 'tools/list' }); s.tools = ((l.body || {}).result || {}).tools || []; s.on = true; s.err = ''; }
    emit('mi-web', { act: 'connect', id: s.id, ok: s.on, status: r.status, tools: s.tools.length }); save(); render();
  }
  function execTool(sp, t) { const x = IN(sp); const s = x.servers.find(y => y.id === t.srv); const args = {}; Object.entries((t.inputSchema || {}).properties || {}).forEach(([k, sc]) => { const v = x.args[k]; if (v === undefined || v === '') return; if (sc.type === 'object' || sc.type === 'array') { try { args[k] = JSON.parse(v); } catch (e) { args[k] = v; } } else if (sc.type === 'integer' || sc.type === 'number') args[k] = +v; else args[k] = v; });
    const r = post(s, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: t.name, arguments: args } }); x.res = r.body && r.body.result ? r.body.result : r.body; emit('mi-web', { act: 'exec', id: s.id, tool: t.name, ok: !!(r.body && r.body.result && !r.body.result.isError) }); save(); render(); }
  // `npx @modelcontextprotocol/inspector` (without --tui): the browser UI
  const npx1 = BAS.npxExt;
  BAS.npxExt = (sp, t, a, io) => {
    const k = a.findIndex(x => /^@modelcontextprotocol\/inspector(@.*)?$/.test(x)); if (k < 0 || a.includes('--tui')) return npx1 ? npx1(sp, t, a, io) : false;
    const tok = uid() + uid(); const port = 6274; const key = `${sp.id}:${port}`;
    if (BAS.RT[key]) { io.errOut('❌ MCP Inspector PORT IS IN USE at http://localhost:6274 ❌'); return io.fin(false); }
    io.out('Starting MCP inspector...\n⚙️ Proxy server listening on localhost:6277\n🔑 Session token: ' + tok + '\n   Use this token to authenticate requests or set DANGEROUSLY_OMIT_AUTH=true to disable auth\n\n🚀 MCP Inspector is up and running at:\n   http://localhost:6274/?MCP_PROXY_AUTH_TOKEN=' + tok + '\n');
    BAS.RT[key] = { id: key, sp: sp.id, port, root: t.cwd, profile: 'inspector', watch: false, term: t.id, logs: [], view: () => inspView(sp), reload: () => {} };
    t.busy = { name: 'mcp-inspector', server: key, stop: () => { delete BAS.RT[key]; T().print(sp, t, '^C'); t.busy = null; BAS.refreshTerm(sp, t, true); } };
    emit('mi-web', { act: 'start' }); BAS.notifyPort && BAS.notifyPort(sp, port); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); save(); return undefined;
  };
  const T = () => BAS.term;
  if (window.AFTER_LOAD) window.AFTER_LOAD.push(() => { try { if (S.is) seedDest(); } catch (e) { /* not ready */ } });
})();
