/* SAP Integration Suite: the MCP gateway on the Integration Cell, for SAP's tutorials integration-suite-mcp-server,
   btp-integration-suite-mcp-gateway and teched-developer-garage-mcp-gateway and for the practice challenges M1 to M3.
   This file holds the state, the practice systems of the tutorials, the OpenAPI reader, the policies and the runtime.
   - Settings › Runtimes: activate the Integration Cell (seconds here, up to 30 minutes for real). Settings ›
     Artificial Intelligence: the OpenAPI Specification Generator.
   - Runtime (AIC.ext): the token URL, the MCP endpoints (JSON-RPC, protocol 2025-11-25 and 2026-07-28) and the APIs
     on the virtual host run the policies in the order of the policy model and then call the target: an HTTP endpoint,
     a destination, an API artifact, RFC function modules or a remote MCP server.
   The screens are in is-mcpwiz.js (wizards), is-mcped.js (editors), is-mcpdh.js (Developer Hub), is-mcpweb.js (MCP
   Inspector in the browser) and is-mcpan.js (Analyze); more practice systems are in is-mcpsys.js. They share IS.mcp.
   Sources: SAP Help "Integrations and APIs" (Model Context Protocol, API artifacts, policies, Developer Hub).
   Names, hosts and data of the practice systems are MyBTP's (see GUESSES.md). */
'use strict';
(function () {
  const IS = window.IS; if (!IS) return;
  const H = IS.H; const B = (...a) => IS.B(...a);
  const EACH = /^(is-gw|mcp-tool|is-surge|is-quota)$/; const emit = (t, d) => { if (window.PR && !(M.hush && EACH.test(t))) PR.emit(t, d || {}); }; // a load test (M.hush) makes one event of its own, not one for each request
  const J = o => JSON.stringify(o, null, 2);
  const copyOf = o => JSON.parse(JSON.stringify(o));
  const tnow = () => Date.now();
  const M = IS.mcp = {};
  IS.TYPES.API = ['API', 'internet-browser']; IS.TYPES.MCPServer = ['MCP Server', 'connected'];

  /* ---------- practice systems ---------- */
  const SNOW = { host: 'dev271828.service-now.practice.example', user: 'admin', pw: 'Practice#2026' };
  const SHOP = { host: 'acme-learning.myshopify.practice.example', token: 'shpat_practice_7f3c9a1e52' };
  const BDG = { host: 'supply-risk.bdg.practice.example', base: '/sap/graph/odata/v4' };
  IS.PRACTICE = { SNOW, SHOP, BDG };
  const st = () => { const s = IS.st(); s.ic = s.ic || { status: 'Not Enabled' }; s.dh = s.dh || { products: [], reqs: [], subs: [], tokens: {} }; s.snow = s.snow || null; s.shop = s.shop || null;
    s.mcpLog = s.mcpLog || []; s.quota = s.quota || {}; s.aiset = s.aiset || { oas: true }; return s; };
  const home = () => S.subaccounts.find(x => x.id === 'sa-build');
  const sub = () => { const sa = home() || S.subaccounts[0]; return (sa && sa.subdomain) || 'acme-learning-build-dev'; };
  IS.vhost = () => `${sub()}.integrationcell.cfapps.eu10-004.hana.ondemand.com`;
  const tokenUrl = () => `https://${sub()}.authentication.eu10.hana.ondemand.com/oauth/token`;
  // Integration Cell provisioning: clock based
  const icStatus = () => { const ic = st().ic; if (ic.status === 'Provisioning' && tnow() - (ic.t || 0) > 6000) { ic.status = 'Active'; save(); } return ic.status; };
  IS.icActive = () => icStatus() === 'Active';
  // seeded: the Shopify destination (prepared by the instructors in SAP's TechEd tutorial)
  function seedDest() { const sa = home(); if (!sa) return; sa.dests = sa.dests || [];
    if (!sa.dests.some(d => d.name === 'Shopify')) { sa.dests.push({ name: 'Shopify', type: 'HTTP', url: 'https://' + SHOP.host, proxy: 'Internet', auth: 'NoAuthentication', desc: 'Shopify store of the practice landscape (prepared, like the instructors do in SAP\'s TechEd tutorial)', props: [{ k: 'IntegrationCell.Include', v: 'true' }], labels: ['IntegrationCell.Include'], f: {} }); save(); } }

  /* ---------- a small YAML reader (OpenAPI documents) ---------- */
  function flow(s) { let i = 0; const ws = () => { while (/\s/.test(s[i] || '')) i++; };
    const val = () => { ws(); const c = s[i]; if (c === '{') { i++; const o = {}; ws(); if (s[i] === '}') { i++; return o; } for (;;) { ws(); const k = scal(true); ws(); if (s[i] === ':') i++; const v = val(); o[k] = v; ws(); if (s[i] === ',') { i++; continue; } if (s[i] === '}') { i++; return o; } throw new Error('Bad flow mapping near: ' + s.slice(i, i + 20)); } }
      if (c === '[') { i++; const a = []; ws(); if (s[i] === ']') { i++; return a; } for (;;) { a.push(val()); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ']') { i++; return a; } throw new Error('Bad flow sequence near: ' + s.slice(i, i + 20)); } }
      return scal(false); };
    const scal = key => { ws(); const c = s[i]; if (c === '"' || c === "'") { let j = i + 1, out = ''; while (j < s.length && s[j] !== c) { if (s[j] === '\\' && c === '"') { out += s[j + 1]; j += 2; } else out += s[j++]; } i = j + 1; return out; }
      let j = i; while (j < s.length && !(key ? /[:,}\]]/ : /[,}\]]/).test(s[j])) j++; const raw = s.slice(i, j).trim(); i = j; return key ? raw : plain(raw); };
    const r = val(); return r; }
  const plain = r => { if (/^(true|false)$/.test(r)) return r === 'true'; if (/^(null|~)$/.test(r) || r === '') return null; if (/^-?\d+(\.\d+)?$/.test(r)) return +r; if (/^'.*'$/.test(r)) return r.slice(1, -1).replace(/''/g, "'"); if (/^".*"$/.test(r)) { try { return JSON.parse(r); } catch (e) { return r.slice(1, -1); } } return r; };
  // the lines of a text block after | or >: relative indentation and empty lines stay; > folds the lines of a paragraph
  const blockText = (raw, from, ind, kind) => { let n = from; const b = []; while (n < raw.length && (!raw[n].trim() || raw[n].match(/^ */)[0].length > ind)) b.push(raw[n++]); while (b.length && !b[b.length - 1].trim()) b.pop();
    const cut = Math.min(...b.filter(x => x.trim()).map(x => x.match(/^ */)[0].length)); const t = b.map(x => x.slice(cut)).join('\n'); return { n, t: kind === '|' ? t : t.replace(/([^\n])\n(?!\n)/g, '$1 ').replace(/\n\n/g, '\n') }; };
  const open = s => { let q = null; let n = 0; for (let k = 0; k < s.length; k++) { const c = s[k]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (/[{[]/.test(c)) n++; else if (/[}\]]/.test(c)) n--; } return n > 0; };
  const scalar = r => { r = r.trim(); if (/^[{[]/.test(r)) return flow(r); return plain(r); };
  IS.yaml = text => {
    const t = String(text || '').replace(/\r/g, ''); if (/^\s*[{[]/.test(t)) return JSON.parse(t);
    const raws = t.split('\n'); const L = []; raws.forEach((raw, n) => { let line = raw; let q = null; for (let k = 0; k < line.length; k++) { const c = line[k]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '#' && (k === 0 || /\s/.test(line[k - 1]))) { line = line.slice(0, k); break; } }
      if (!line.trim() || /^---\s*$/.test(line)) return; if (/\t/.test(line.match(/^\s*/)[0])) throw new Error(`Line ${n + 1}: tabs are not allowed for indentation`); L.push({ ind: line.match(/^ */)[0].length, s: line.trim(), n: n + 1 }); });
    let i = 0;
    const block = ind => {
      if (i >= L.length) return null;
      if (L[i].s.startsWith('- ') || L[i].s === '-') { const arr = []; while (i < L.length && L[i].ind === ind && (L[i].s.startsWith('- ') || L[i].s === '-')) { const rest = L[i].s.slice(1).trim();
          if (!rest) { i++; arr.push(i < L.length && L[i].ind > ind ? block(L[i].ind) : null); } else if (/^[|>][+-]?$/.test(rest)) { const x = blockText(raws, L[i].n, ind, rest[0]); arr.push(x.t); while (i < L.length && L[i].n <= x.n) i++; } else if (/^("[^"]*"|'[^']*'|[^\s{[][^:]*?):(\s|$)/.test(rest)) { L[i] = { ind: ind + 2, s: rest, n: L[i].n }; arr.push(block(ind + 2)); } else { arr.push(scalar(rest)); i++; } }
        return arr; }
      const o = {}; while (i < L.length && L[i].ind === ind) {
        const m = /^("[^"]*"|'[^']*'|[^:]+?):(?:\s+(.*))?$/.exec(L[i].s); if (!m) throw new Error(`Line ${L[i].n}: expected "key: value", found "${L[i].s}"`);
        const k = m[1].replace(/^["']|["']$/g, ''); let rest = (m[2] || '').trim(); const ln = L[i]; i++;
        if (/^[|>][+-]?$/.test(rest)) { const b = blockText(raws, ln.n, ind, rest[0]); o[k] = b.t; while (i < L.length && L[i].n <= b.n) i++; continue; }
        // a flow collection or a plain text can go on in the next lines
        if (/^[{[]/.test(rest)) while (open(rest) && i < L.length) rest += ' ' + L[i++].s; else if (rest && !/^["'&*!]/.test(rest)) while (i < L.length && L[i].ind > ind && !/^(- |-$|("[^"]*"|'[^']*'|[^\s:][^:]*):(\s|$))/.test(L[i].s)) rest += ' ' + L[i++].s;
        if (rest) { try { o[k] = scalar(rest); } catch (e) { throw new Error(`Line ${ln.n}: ${e.message}`); } continue; }
        if (i < L.length && L[i].ind > ind) o[k] = block(L[i].ind); else if (i < L.length && L[i].ind === ind && L[i].s.startsWith('-')) o[k] = block(ind); else o[k] = null;
      }
      if (i < L.length && L[i].ind > ind) throw new Error(`Line ${L[i].n}: wrong indentation`);
      return o; };
    const r = block(L.length ? L[0].ind : 0); if (i < L.length) throw new Error(`Line ${L[i].n}: wrong indentation (check that "paths:" starts at the left margin)`); return r;
  };
  // texts that YAML would read as something else get quotes; a version such as 3.0.1 does not need them
  const yamlOut = (o, ind = 0) => { const p = ' '.repeat(ind); const sc = v => typeof v !== 'string' ? String(v) : /\n/.test(v) ? '|-\n' + v.split('\n').map(x => (x ? p + '  ' + x : '')).join('\n') : /^[\w./][\w ./{}():,-]*$/.test(v) && !/^(true|false|null|yes|no|on|off|y|n|[\d.]+(e\d+)?|\d{4}-\d.*)$/i.test(v.replace(/^(\d+\.){2,}\d+$/, 'v')) && !/:( |$)|\s$/.test(v) ? v : `'${v.replace(/'/g, "''")}'`;
    if (Array.isArray(o)) return o.length ? o.map(v => typeof v === 'object' && v ? `${p}- ${yamlOut(v, ind + 2).trimStart()}` : `${p}- ${sc(v)}`).join('\n') : `${p}[]`;
    return Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => { const kk = /^[A-Za-z_/$][\w./{}$-]*$/.test(k) ? k : `'${k}'`; if (v && typeof v === 'object') { if (Array.isArray(v) ? !v.length : !Object.keys(v).length) return `${p}${kk}: ${Array.isArray(v) ? '[]' : '{}'}`; return `${p}${kk}:\n${yamlOut(v, ind + 2)}`; } return `${p}${kk}: ${sc(v)}`; }).join('\n'); };
  IS.yamlOut = yamlOut;

  /* ---------- operations of an OpenAPI document ---------- */
  const toolName = (m, p) => (m + '_' + p.replace(/[{}]/g, '').replace(/[^A-Za-z0-9]+/g, '_')).replace(/_+/g, '_').replace(/_$/, '');
  const specOf = spec => typeof spec === 'string' ? IS.yaml(spec) : spec;
  const deref = (doc, x, n = 0) => (x && x.$ref && n < 12 ? deref(doc, String(x.$ref).replace(/^#\//, '').split('/').reduce((o, k) => (o || {})[k.replace(/~1/g, '/').replace(/~0/g, '~')], doc), n + 1) : x);
  // a schema with its references and allOf parts filled in
  const fullSchema = (doc, sc, n = 0) => { sc = deref(doc, sc); if (!sc || typeof sc !== 'object' || n > 8) return sc || {}; const r = Object.assign({}, sc);
    if (Array.isArray(sc.allOf)) { delete r.allOf; sc.allOf.map(x => fullSchema(doc, x, n + 1)).forEach(x => { r.type = r.type || x.type; r.properties = Object.assign({}, r.properties, x.properties); if (x.required) r.required = [...new Set([...(r.required || []), ...x.required])]; }); }
    if (r.properties) r.properties = Object.fromEntries(Object.entries(r.properties).map(([k, v]) => [k, fullSchema(doc, v, n + 1)]));
    if (r.items) r.items = fullSchema(doc, r.items, n + 1);
    return r; };
  // each operation with what a tool needs: input schema (parameters and body in one object), where each argument goes, output schema
  IS.opsOf = spec => { const o = specOf(spec); const ops = [];
    Object.entries((o && o.paths) || {}).forEach(([p, item0]) => { const item = deref(o, item0) || {}; Object.entries(item).forEach(([m, op]) => { if (!/^(get|post|put|patch|delete)$/.test(m) || !op) return;
      const props = {}; const req = []; const where = {};
      [...(item.parameters || []), ...(op.parameters || [])].map(x => deref(o, x)).filter(x => x && x.name).forEach(x => { props[x.name] = Object.assign({}, fullSchema(o, x.schema || { type: 'string' }), x.description ? { description: x.description } : {}); where[x.name] = x.in || 'query'; if (x.required && !req.includes(x.name)) req.push(x.name); });
      const rb = deref(o, op.requestBody); const bs = rb && fullSchema(o, ((rb.content || {})['application/json'] || {}).schema);
      if (bs && bs.properties) { Object.entries(bs.properties).forEach(([k, v]) => { props[k] = v; where[k] = 'body'; }); (bs.required || []).forEach(r => { if (!req.includes(r)) req.push(r); }); }
      const okr = Object.entries(op.responses || {}).filter(([k]) => /^2/.test(k)).map(([, v]) => deref(o, v))[0]; const ct = Object.keys((okr && okr.content) || {}); const os = okr && okr.content && okr.content['application/json'] && fullSchema(o, okr.content['application/json'].schema);
      const t = { name: toolName(m, p), method: m.toUpperCase(), path: p, title: op.summary || '', desc: op.description || op.summary || '', inputSchema: { type: 'object', properties: props, required: req }, where, mime: ct[0] || 'application/json' };
      if (os && Object.keys(os).length) t.outputSchema = os; ops.push(t); }); });
    return ops; };
  // what is wrong with an uploaded specification: SAP accepts OpenAPI 3.0.0 to 3.0.3
  M.specErr = text => { let o; try { o = specOf(text); } catch (e) { return 'The file is not a valid OpenAPI document: ' + e.message; } if (!o || typeof o !== 'object') return 'The file is empty.'; if (o.swagger) return 'Swagger 2.0 is not supported. Use OpenAPI 3.0.0 to 3.0.3.';
    if (!/^3\.0\.[0-3]$/.test(String(o.openapi || ''))) return `OpenAPI ${o.openapi || '(no version)'} is not supported. Use a version from 3.0.0 to 3.0.3.`; if (!o.paths || !Object.keys(o.paths).length) return 'The specification has no paths.'; return ''; };

  /* ---------- the definitions an agent gets ---------- */
  // tool simplification: optional parameters and enum values can be hidden, descriptions can be changed; the source stays as it is
  // o: {hide: [path], enums: {path: [hidden values]}, text: {path: description}}; a path looks like balances[].type
  const strip = (sc, o, path) => { if (!sc || typeof sc !== 'object') return sc; const r = Object.assign({}, sc); if (path && o.text[path] !== undefined) r.description = o.text[path];
    if (sc.properties) { r.properties = {}; Object.entries(sc.properties).forEach(([k, v]) => { const p = path ? path + '.' + k : k; if (o.hide.includes(p) && !(sc.required || []).includes(k)) return; r.properties[k] = strip(v, o, p); }); }
    if (sc.items) r.items = strip(sc.items, o, path + '[]');
    if (sc.enum && (o.enums[path] || []).length) r.enum = sc.enum.filter(x => !o.enums[path].includes(String(x)));
    return r; };
  M.toolDef = t => { const d = { name: t.name }; if (t.title) d.title = t.title; d.description = t.desc || ''; d.inputSchema = strip(t.inputSchema || { type: 'object', properties: {}, required: [] }, { hide: t.hide || [], enums: t.hideEnum || {}, text: t.text || {} }, '');
    if (t.outputSchema && t.outputSchema.type === 'object') d.outputSchema = strip(t.outputSchema, { hide: t.hideOut || [], enums: {}, text: t.textOut || {} }, ''); return d; };
  // the attributes of a schema as a flat list for the editor; epath is the path of a list of values (it belongs to the items of an array)
  M.schemaRows = (sc, path = '', depth = 0, out = []) => { if (!sc) return out; if (sc.type === 'array') return M.schemaRows(sc.items, path + '[]', depth, out);
    Object.entries(sc.properties || {}).forEach(([k, v]) => { const p = path ? `${path}.${k}` : k; const it = v.type === 'array' ? v.items || {} : null; const mix = ['oneOf', 'anyOf', 'allOf', 'not'].find(x => v[x] || (it && it[x])); const en = v.enum || (it && it.enum);
      out.push({ path: p, name: k, depth, type: mix || (it ? `array of ${it.type || 'any'}` : v.type || 'any') + (v.format ? ` (${v.format})` : ''), req: (sc.required || []).includes(k), desc: v.description || '', enum: en ? en.map(String) : null, epath: v.enum ? p : p + '[]', mix: !!mix }); if (v.properties || (it && it.properties)) M.schemaRows(v.properties ? v : it, v.properties ? p : p + '[]', depth + 1, out); });
    return out; };
  // a rough size of a definition in tokens: about four characters each
  M.tokens = o => Math.ceil(JSON.stringify(o).length / 4);
  M.resDef = r => { const d = { name: r.name }; if (r.title) d.title = r.title; if (r.desc) d.description = r.desc; d.mimeType = r.mime || 'application/json'; return Object.assign(/\{/.test(r.uri) ? { uriTemplate: r.uri } : { uri: r.uri }, d); };
  M.promptDef = p => { const d = { name: p.name }; if (p.title) d.title = p.title; if (p.desc) d.description = p.desc; d.arguments = (p.args || []).map(a => Object.assign({ name: a.name }, a.title ? { title: a.title } : {}, a.desc ? { description: a.desc } : {}, { required: !!a.req })); return d; };
  // hidden output parameters are taken out of the answer as well
  const dropOut = (v, hide, path) => Array.isArray(v) ? v.map(x => dropOut(x, hide, path + '[]')) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !hide.includes(path ? path + '.' + k : k)).map(([k, x]) => [k, dropOut(x, hide, path ? path + '.' + k : k)])) : v;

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
  M.BDGDATA = { PLANTS, RISKS, STOCK, asg }; // js/is-bdg.js answers with query options from the same data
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
  const BACKENDS = [[BDG.host, (m, p, q) => (M.graph ? M.graph(m, p, q) : bdg(m, p, q))], [SNOW.host, snowApi], [SHOP.host, shopApi]];

  /* ---------- policies ---------- */
  // mcp: offered for MCP servers too (the others need an API artifact); fix: mandatory, keeps its place at the start of the flow
  const POL = M.POL = {
    ip: { t: 'IP Filter', grp: 'Traffic Management', icon: 'filter', mcp: true }, quota: { t: 'Quota', grp: 'Traffic Management', icon: 'measure', mcp: true }, surge: { t: 'Surge Protection', grp: 'Traffic Management', icon: 'trend-up', mcp: true },
    authz: { t: 'Authorization', grp: 'Security', icon: 'locked', mcp: true, fix: true }, auth: { t: 'Authentication', grp: 'Security', icon: 'permission', mcp: true, fix: true },
    direct: { t: 'Request Reply', grp: 'Call', icon: 'response' }, // calls a reusable API with the API Direct adapter
    jsontp: { t: 'JSON Threat Protection', grp: 'Security', icon: 'shield' }, xmltp: { t: 'XML Threat Protection', grp: 'Security', icon: 'shield' }, apival: { t: 'API Validation', grp: 'Security', icon: 'validate' },
  };
  const stepOf = p => IS.STEPS[p.t] || { l: p.t, icon: 'process', tabs: [] };
  M.polTitle = p => p.k === 'step' ? stepOf(p).l : POL[p.k].t; M.polIcon = p => p.k === 'step' ? stepOf(p).icon : POL[p.k].icon;
  // the short name used in events and checks: surge, quota, …, contentModifier
  M.polKey = p => p.k === 'step' ? p.t : p.k;
  const freeName = M.freeName = (t, list) => { let n = 1; while (list.some(x => x.name === `${t} ${n}`)) n++; return `${t} ${n}`; };
  M.JSON_LIMITS = [['arr', 'Max Array Element Count'], ['depth', 'Max Depth'], ['obj', 'Max Object Count'], ['nlen', 'Max Name Length'], ['str', 'Max String Value Length'], ['size', 'Max JSON Size (in KB)']];
  M.XML_LIMITS = [['depth', 'Maximum Depth'], ['child', 'Maximum Child Count per Element'], ['attr', 'Maximum Attribute per Element'], ['ns', 'Maximum Namespace per Element'], ['size', 'Maximum XML Payload Size (in KB)'],
    ['nEl', 'Element Name'], ['nAt', 'Attribute Name'], ['nNs', 'Namespace Prefix'], ['nPi', 'Processing Instruction Target'], ['vText', 'Text'], ['vAt', 'Attribute Value'], ['vNs', 'Namespace URL'], ['vPi', 'Processing Instruction Text'], ['vCo', 'Comment']];
  // a new policy: the values are empty as in the real editor, the Problems tab lists what is missing
  M.newPolicy = (k, list, step) => { const p = { id: 'p' + uid(), k };
    if (k === 'step') { p.t = step; p.cfg = IS.stepDefaults(step); p.name = p.cfg.name = freeName(stepOf(p).l, list); return p; }
    Object.assign(p, { name: freeName(POL[k].t, list), onError: 'Abort' }, { ip: { rules: [], def: 'Deny', hdrs: [] }, quota: { mode: 'Calendar', start: '', calls: '', dur: '', unit: 'minute', ident: '' }, surge: { calls: '', dur: '', unit: 'seconds' }, apival: { body: true, query: true, hdr: true }, direct: { ref: '', sendBody: false, keepBody: false, reqH: '', resH: '*' } }[k] || {}); if (k === 'direct') delete p.onError;
    if (k === 'jsontp' || k === 'xmltp') (k === 'jsontp' ? M.JSON_LIMITS : M.XML_LIMITS).forEach(([f]) => { p[f] = ''; }); return p; };
  const defPolicies = M.defPolicies = () => [{ id: 'p1', k: 'auth', name: 'Authentication', types: ['cert', 'oauth'], oidc: { on: false, url: '', aud: '', cid: '', ui: '' } }, { id: 'p2', k: 'authz', name: 'Authorization 1', mode: 'scope-or-key', scopeKey: 'scope', scopes: ['API.invoke'], trustMcp: false }];
  M.AZ = { 'scope-or-key': 'OAuth Scope or Developer Key', 'scope-and-key': 'OAuth Scope and Developer Key', scope: 'OAuth Scope Only', key: 'Developer Key Only' };
  const UNIT_MS = { milliseconds: 1, seconds: 1000, second: 1000, minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5, month: 28 * 864e5 };
  const num = v => (v === '' || v == null ? NaN : Number(v));
  // {{name}} is an externalized value: the configured value wins over the default value
  const EXT = /^\{\{\s*([\w.-]+)\s*\}\}$/;
  M.extOf = v => (EXT.exec(String(v == null ? '' : v)) || [])[1] || '';
  const extVal = (a, d, v) => { const k = M.extOf(v); if (!k) return v; const c = (a.ext || {})[k]; return c !== undefined && c !== '' ? c : ((d.ext || {})[k] || {}).def; };
  const fillExt = (a, d, v) => (typeof v === 'string' ? v.replace(/\{\{\s*[\w.-]+\s*\}\}/g, x => { const y = extVal(a, d, x); return y === undefined ? '' : y; }) : Array.isArray(v) ? v.map(x => fillExt(a, d, x)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fillExt(a, d, x)])) : v);
  M.merged = (a, d) => { const r = copyOf(d); r.policies.forEach(p => { if (p.cfg) p.cfg = fillExt(a, d, p.cfg); Object.keys(p).forEach(k => { p[k] = extVal(a, d, p[k]); }); (p.rules || []).forEach(x => { x.ip = extVal(a, d, x.ip); x.act = extVal(a, d, x.act); }); }); return r; };

  // the quota identifier: ${context.authn.getClientID()}, ${header.x} or ${context.variables.custom.getVar("x")}, then string functions
  const FN = { toUpperCase: s => s.toUpperCase(), toLowerCase: s => s.toLowerCase(), trim: s => s.trim(), substring: (s, a, b) => (b === undefined ? s.substring(+a) : s.substring(+a, +b)), replace: (s, a, b) => s.split(a).join(b), contains: (s, a) => String(s.includes(a)), startsWith: (s, a) => String(s.startsWith(a)), endsWith: (s, a) => String(s.endsWith(a)), equalsIgnoreCase: (s, a) => String(s.toLowerCase() === String(a).toLowerCase()), length: s => String(s.length) };
  const ARGN = { substring: [1, 2], replace: [2, 2], contains: [1, 1], startsWith: [1, 1], endsWith: [1, 1], equalsIgnoreCase: [1, 1] };
  function ident(text, c) { // c: the request; without it only the syntax is checked. Returns {v} or {err}
    const m = /^\$\{(.+)\}$/.exec(String(text || '').trim()); if (!m) return { err: 'Plain text is not allowed. Use an expression such as ${context.authn.getClientID()}.' };
    let rest; let v; let x = /^context\.authn\.getClientID\(\)/.exec(m[1]) || /^header\.([\w-]+)/.exec(m[1]) || /^context\.variables\.custom\.getVar\(\s*["']([\w.-]+)["']\s*\)/.exec(m[1]);
    if (!x) return { err: `\${${m[1]}} is not supported here. Use the client ID, a header or a custom context variable.` };
    if (/^header/.test(x[0])) v = c ? c.h[x[1].toLowerCase()] : 'x'; else if (/getVar/.test(x[0])) v = c ? c.vars[x[1]] : 'x'; else v = c ? c.cid : 'x';
    rest = m[1].slice(x[0].length);
    while (rest) { x = /^\.(\w+)\(([^()]*)\)/.exec(rest); if (!x || !FN[x[1]]) return { err: `"${rest}" is not a supported function.` }; const args = x[2].trim() ? x[2].split(',').map(a => a.trim().replace(/^["'](.*)["']$/, '$1')) : []; const [lo, hi] = ARGN[x[1]] || [0, 0]; if (args.length < lo || args.length > hi) return { err: `${x[1]}() has the wrong number of arguments.` };
      if (v !== undefined) v = FN[x[1]](String(v), ...args); rest = rest.slice(x[0].length); }
    return { v }; }
  M.identErr = t => (ident(t) || {}).err || '';
  const ipNum = s => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s || '').trim()); if (!m || m.slice(1).some(x => +x > 255)) return NaN; return m.slice(1).reduce((n, x) => n * 256 + +x, 0); };
  const cidr = s => { const [ip, bits] = String(s || '').trim().split('/'); const n = ipNum(ip); if (isNaN(n) || !/^\d+$/.test(bits || '') || +bits < 1 || +bits > 32) return null; const size = 2 ** (32 - +bits); return { from: Math.floor(n / size) * size, size }; };
  M.cidrErr = s => (cidr(s) ? '' : 'Enter an IPv4 range in CIDR notation, for example 198.51.100.0/24 or 198.51.100.24/32.');
  const utc = s => { const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?$/.exec(String(s || '').trim()); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : NaN; };
  // what is wrong with the settings of a policy; the Problems tab shows it and Deploy refuses it
  M.polErrs = (p, a, d) => { const e = []; const V = k => extVal(a || {}, d || {}, p[k]); const pos = (k, l) => { const n = num(V(k)); if (!(n > 0) || !Number.isInteger(n)) e.push(`${l} is mandatory: enter a whole number greater than 0.`); };
    if (!p.name) e.push('Name is mandatory.'); if (p.k === 'direct' && !IS.art(p.ref)) e.push('Select the reusable API on the tab Connection.');
    if (p.k === 'surge') { pos('calls', 'Calls'); pos('dur', 'Duration'); const ms = num(V('dur')) * UNIT_MS[V('unit')]; if (ms > 0 && (ms < 200 || ms > 10000)) e.push('Duration must be between 200 milliseconds and 10 seconds.'); }
    if (p.k === 'quota') { pos('calls', 'Calls'); pos('dur', 'Duration'); if (p.mode !== 'Dynamic' && isNaN(utc(V('start')))) e.push('Start Time (UTC) is mandatory for this mode: yyyy-MM-dd HH:mm:ss.'); const i = M.identErr(p.ident); if (!p.ident) e.push('Quota Identifier is mandatory.'); else if (i) e.push('Quota Identifier: ' + i); }
    if (p.k === 'ip') { if (!(p.rules || []).length) e.push('Add at least one rule.'); (p.rules || []).forEach((r, i) => { const x = M.cidrErr(extVal(a || {}, d || {}, r.ip)); if (x) e.push(`Rule ${i + 1}: ${x}`); }); }
    if (p.k === 'auth' && !(p.oidc || {}).on && !(p.types || []).length) e.push('Select at least one authentication type.'); else if (p.k === 'auth' && !(p.oidc || {}).on && a && a.type === 'MCPServer' && !p.types.includes('oauth')) e.push('MCP servers need OAuth: agents sign in with access tokens.');
    if (p.k === 'auth' && (p.oidc || {}).on) { if (!p.oidc.url) e.push('Well Known URL is mandatory.'); if (!p.oidc.cid) e.push('ClientID Key is mandatory.'); }
    if (p.k === 'authz') { if (V('mode') !== 'key' && !(p.scopes || []).length) e.push('Enter at least one scope.'); if (!V('scopeKey')) e.push('Scope Key is mandatory.'); }
    if (p.k === 'jsontp' || p.k === 'xmltp') (p.k === 'jsontp' ? M.JSON_LIMITS : M.XML_LIMITS).forEach(([k, l]) => { const v = V(k); if (v !== '' && v != null && !(Number.isInteger(+v) && +v >= -1)) e.push(`${l} must be a whole number.`); });
    return e; };

  /* ---------- policies at runtime ---------- */
  const bad = (status, error, text) => ({ status, body: { error, error_description: text } });
  const hits = {}; // calls of the current surge windows: per artifact and policy, in this browser tab
  M.surgeReset = () => { Object.keys(hits).forEach(k => delete hits[k]); };
  // the window a quota call belongs to: {id, end}
  function quotaWin(p, t, first) {
    const u = p.unit; const len = num(p.dur) * UNIT_MS[u]; if (p.mode === 'Dynamic') { const f = first && t < first + len ? first : t; return { id: f, end: f + len }; }
    const s = utc(p.start); if (isNaN(s) || t < s) return { id: 0, end: isNaN(s) ? t : s };
    if (p.mode === 'Fixed') { const i = Math.floor((t - s) / len); return { id: s + i * len, end: s + (i + 1) * len }; }
    if (u === 'month') { const a = new Date(s), b = new Date(t); const n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth(); const i = Math.floor(n / num(p.dur)); const at = k => Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + k * num(p.dur), 1); return { id: at(i), end: at(i + 1) }; }
    const base = u === 'week' ? s - (((new Date(s).getUTCDay() + 6) % 7) * 864e5) - (s % 864e5) : Math.floor(s / UNIT_MS[u]) * UNIT_MS[u]; const i = Math.floor((t - base) / len); return { id: base + i * len, end: base + (i + 1) * len };
  }
  const RUN = {
    auth(p, c) {
      if (c.up) return null; // an MCP server built on an API uses the authentication of that API
      const h = c.h.authorization || ''; const br = /^Bearer\s+(\S+)/i.exec(h); const ba = /^Basic\s+(\S+)/i.exec(h);
      if ((p.oidc || {}).on) { const i = (M.IDPS || []).find(x => x.wellKnown === p.oidc.url); if (!i) return bad(400, 'invalid_configuration', `The well-known URL ${p.oidc.url} did not return the metadata of an identity provider.`); if (!br) return bad(401, 'unauthorized', `Send Authorization: Bearer with an access token of ${i.issuer}.`);
        const cl = i.claims(br[1]); if (!cl) return bad(401, 'invalid_token', `The token was not issued by ${i.issuer}, or it has expired. Tokens of the tenant (XSUAA) do not work with External OAuth.`);
        const aud = String(p.oidc.aud || '').split(',').map(x => x.trim()).filter(Boolean); if (aud.length && ![].concat(cl.aud || []).some(x => aud.includes(x))) return bad(401, 'invalid_token', 'The audience of the token does not match the Audience of the policy.');
        const k = (/^\$\{authn\.oidc\.jwt\.(\w+)\}$/.exec(p.oidc.cid) || /^\$\{authn\.oidc\.userinfo\.(\w+)\}$/.exec(p.oidc.cid) || [])[1]; c.claims = cl; c.cid = String(cl[k] || ''); c.sub = DH().subs.find(s => credsOf(s).some(x => x.key === c.cid)) || null; if (!c.cid) return bad(401, 'invalid_token', `The token has no claim ${k || p.oidc.cid}.`); return null; }
      if (!h) return bad(401, 'unauthorized', 'Authentication required. Send the header Authorization: Bearer <access token>.');
      const types = p.types || [];
      if (br) { if (!types.includes('oauth')) return bad(401, 'unauthorized', 'OAuth is not selected in the Authentication policy.'); const t = DH().tokens[br[1]]; if (!t || t.exp < tnow()) return bad(401, 'invalid_token', 'The access token is invalid or has expired. Get a new one from the token URL.');
        c.sub = DH().subs.find(s => s.id === t.sub) || null; c.cid = t.key || (c.sub || {}).key || ''; c.claims = { scope: t.scopes || [] }; return null; }
      if (ba) { if (!types.includes('basic')) return bad(401, 'unauthorized', 'Basic authentication is not selected in the Authentication policy.'); let u = ''; try { u = atob(ba[1]); } catch (e) { /* not base64 */ } const i = u.indexOf(':'); const s = DH().subs.find(x => credsOf(x).some(k => k.key === u.slice(0, i) && k.secret === u.slice(i + 1))); if (!s) return bad(401, 'unauthorized', 'The user or the password is wrong.'); c.sub = s; c.cid = u.slice(0, i); c.claims = { scope: [] }; return null; }
      return bad(401, 'unauthorized', 'This type of authorization header is not supported.');
    },
    authz(p, c) {
      if (c.up && p.trustMcp) return null; // the MCP server has already checked the agent
      const known = !!c.sub && credsOf(c.sub).some(x => x.key === c.cid); const key = known && hasArt(c.sub, c.a.id); const raw = (c.claims || {})[p.scopeKey || 'scope']; const own = Array.isArray(raw) ? raw : String(raw || '').split(/\s+/); const sc = (p.scopes || []).some(x => own.includes(x));
      const need = `the scope ${(p.scopes || []).join(' or ')}`; const noKey = c.sub && !known ? 'The credential of this token was deleted in the Developer Hub.' : c.sub ? `The product of the subscription ${c.sub.name} does not contain ${c.a.name}.` : `The client has no Developer Hub subscription for ${c.a.name}.`;
      if (p.mode === 'scope' ? sc : p.mode === 'key' ? key : p.mode === 'scope-and-key' ? sc && key : sc || key) return null;
      return bad(403, p.mode === 'scope' || (p.mode === 'scope-and-key' && key) ? 'insufficient_scope' : 'forbidden', p.mode === 'scope' || (p.mode === 'scope-and-key' && key) ? `The token does not carry ${need}. Tokens of Developer Hub credentials carry a developer key, no scope.` : p.mode === 'scope-or-key' ? `${noKey} The token does not carry ${need} either.` : noKey);
    },
    ip(p, c) {
      let ip = c.ip; const hs = p.hdrs || []; if (hs.length) { const k = hs.find(x => c.h[x.toLowerCase()]); if (!k) return bad(500, 'client_address_missing', `The request has none of these headers: ${hs.join(', ')}.`); ip = String(c.h[k.toLowerCase()]).split(',')[0].trim(); }
      const n = ipNum(ip); if (isNaN(n)) return bad(500, 'client_address_invalid', `${ip} is not an IPv4 address.`);
      for (const r of p.rules || []) { const x = cidr(r.ip); if (!x) return bad(500, 'invalid_cidr', `${r.ip} is not a valid CIDR range.`); if (n >= x.from && n < x.from + x.size) return r.act === 'Allow' ? null : bad(403, 'ip_denied', `Calls from ${ip} are blocked by the rule Deny ${r.ip}.`); }
      return p.def === 'Allow' ? null : bad(403, 'ip_denied', `Calls from ${ip} are blocked: no rule matches and the default rule is Deny.`);
    },
    surge(p, c) {
      const win = num(p.dur) * UNIT_MS[p.unit]; if (!(win > 0)) return bad(400, 'invalid_unit', 'The duration of the Surge Protection policy is not valid.'); const k = c.a.id + '|' + p.id; const t = tnow(); hits[k] = (hits[k] || []).filter(x => t - x < win);
      if (hits[k].length >= num(p.calls)) { emit('is-surge', { name: c.a.name, n: hits[k].length + 1 }); return bad(429, 'too_many_requests', `Surge protection: more than ${p.calls} requests in ${p.dur} ${p.unit}. Try again later.`); }
      hits[k].push(t); return null;
    },
    quota(p, c) {
      const i = ident(p.ident, c); if (i.err || !i.v) return bad(500, 'invalid_counter_key', i.err || `The quota identifier ${p.ident} has no value in this request.`); if (!UNIT_MS[p.unit]) return bad(400, 'invalid_unit', 'The duration unit of the Quota policy is not valid.');
      const Q = st().quota; const k = [c.a.id, p.id, p.mode, p.start, p.dur, p.unit, i.v].join('|'); const q = Q[k] || {}; const w = quotaWin(p, tnow(), q.w); if (!w.id) return null; // the start time is in the future
      if (q.w !== w.id) { q.w = w.id; q.n = 0; } q.end = w.end; Q[k] = q; Object.keys(Q).forEach(x => { if (Q[x].end < tnow() - 864e5) delete Q[x]; });
      if (q.n >= num(p.calls)) { emit('is-quota', { name: c.a.name, key: i.v, n: q.n + 1 }); return bad(429, 'quota_exceeded', `Quota: ${p.calls} calls per ${+p.dur === 1 ? '' : p.dur + ' '}${p.unit}${+p.dur === 1 ? '' : 's'} are used up. The next window starts at ${new Date(w.end).toISOString().slice(0, 19).replace('T', ' ')} UTC.`); }
      q.n++; saveSoon(); return null;
    },
    jsontp(p, c) {
      if (!/^(POST|PUT|PATCH)$/.test(c.method) || c.text === '') return null; let o; try { o = JSON.parse(c.text); } catch (e) { return bad(400, 'invalid_json', 'The payload is not valid JSON.'); } const L = k => (num(p[k]) >= 0 ? num(p[k]) : Infinity);
      if (c.text.length > L('size') * 1024) return bad(400, 'json_threat', `The payload is larger than ${p.size} KB.`); let r = '';
      const walk = (v, d) => { if (r) return; if (typeof v === 'string' && v.length > L('str')) r = `a string is longer than ${p.str} characters`; if (!v || typeof v !== 'object') return; if (d > L('depth')) { r = `the payload is nested deeper than ${p.depth} levels`; return; } if (Array.isArray(v)) { if (v.length > L('arr')) r = `an array has more than ${p.arr} elements`; } else { const ks = Object.keys(v); if (ks.length > L('obj')) r = `an object has more than ${p.obj} entries`; else if (ks.some(x => x.length > L('nlen'))) r = `a property name is longer than ${p.nlen} characters`; } Object.values(v).forEach(x => walk(x, d + 1)); };
      walk(o, 1); return r ? bad(400, 'json_threat', `JSON threat protection: ${r}.`) : null;
    },
    xmltp(p, c) {
      if (!/^\s*</.test(c.text)) return null; const L = k => (num(p[k]) >= 0 ? num(p[k]) : Infinity); const doc = new DOMParser().parseFromString(c.text, 'application/xml'); if (doc.getElementsByTagName('parsererror').length) return bad(400, 'invalid_xml', 'The payload is not well-formed XML.'); if (c.text.length > L('size') * 1024) return bad(400, 'xml_threat', `The payload is larger than ${p.size} KB.`); let r = '';
      const over = (v, k, t) => { if (!r && v > L(k)) r = `${t} (limit ${p[k]})`; };
      const walk = (n, d) => { if (r) return; if (n.nodeType === 1) { const at = [...n.attributes]; const ns = at.filter(x => /^xmlns/.test(x.name)); over(d, 'depth', 'too many levels'); over(n.childNodes.length, 'child', 'too many child nodes'); over(at.length - ns.length, 'attr', 'too many attributes'); over(ns.length, 'ns', 'too many namespaces'); over(n.localName.length, 'nEl', 'an element name is too long'); over((n.prefix || '').length, 'nNs', 'a namespace prefix is too long');
        at.forEach(x => { if (ns.includes(x)) over(x.value.length, 'vNs', 'a namespace URL is too long'); else { over(x.localName.length, 'nAt', 'an attribute name is too long'); over(x.value.length, 'vAt', 'an attribute value is too long'); } }); [...n.childNodes].forEach(x => walk(x, d + 1)); }
        else if (n.nodeType === 3) over(n.data.length, 'vText', 'a text is too long'); else if (n.nodeType === 8) over(n.data.length, 'vCo', 'a comment is too long'); else if (n.nodeType === 7) { over(n.target.length, 'nPi', 'the target of a processing instruction is too long'); over(n.data.length, 'vPi', 'a processing instruction is too long'); } };
      [...doc.childNodes].forEach(n => walk(n, 1)); return r ? bad(400, 'xml_threat', `XML threat protection: ${r}.`) : null;
    },
    apival(p, c) {
      const op = c.op; if (!op) return bad(400, 'invalid_path', `The path ${c.rest} is not in the API specification.`); const ps = op.inputSchema.properties; const need = op.inputSchema.required || [];
      const loose = (s, v) => (/^(integer|number)$/.test(s.type) && v !== '' && !isNaN(v) ? +v : s.type === 'boolean' && /^(true|false)$/.test(v) ? v === 'true' : v);
      for (const [k, s] of Object.entries(ps)) { const w = op.where[k]; if (w === 'body' || (w === 'query' && !p.query) || (w === 'header' && !p.hdr)) continue; const v = w === 'path' ? c.pathArgs[k] : w === 'header' ? c.h[k.toLowerCase()] : c.q[k]; const what = w === 'path' ? 'path parameter' : w === 'header' ? 'header' : 'query parameter';
        if (v === undefined || v === '') { if (need.includes(k)) return bad(400, `missing_${w}`, `The ${what} ${k} is missing.`); continue; } const e = LP.ev.schemaErr(s, loose(s, v), k); if (e) return bad(400, `invalid_${w}`, `The ${what} is not valid: ${e}.`); }
      if (p.body && Object.values(op.where).includes('body')) { let o; try { o = JSON.parse(c.text); } catch (e) { return bad(400, 'invalid_payload', 'The payload is not valid JSON.'); } const bp = Object.fromEntries(Object.entries(ps).filter(([k]) => op.where[k] === 'body')); const e = LP.ev.schemaErr({ type: 'object', properties: bp, required: need.filter(k => op.where[k] === 'body') }, o, 'the payload'); if (e) return bad(400, 'invalid_payload', `The payload does not match the API specification: ${e}.`); }
      return null;
    },
  };
  function runPolicies(c) { for (const p of c.d.policies) { const f = RUN[p.k]; if (f) c.run.push(p.name); const r = f && f(p, c); if (r) { if (p.onError === 'Continue') { c.notes.push(`${p.name}: ${r.body.error_description}`); continue; } r.body.policy = p.name; r.pol = M.polKey(p); return r; } } return null; }

  /* ---------- artifacts ---------- */
  const allArts = () => IS.allArts ? IS.allArts() : [];
  const hasLabel = (d, k, v) => (d.labels || []).some(l => (typeof l === 'string' ? l === k && v === 'true' : l.k === k && String(l.v).trim().toLowerCase() === v)) || (d.props || []).some(p => String(p.k).toLowerCase() === k.toLowerCase() && String(p.v).trim().toLowerCase() === v);
  const inCell = d => hasLabel(d, 'IntegrationCell.Include', 'true');
  // destinations of the subaccount that the Integration Cell may use: http (APIs and HTTP endpoints), rfc, mcp (remote MCP servers)
  M.dests = kind => ((home() || {}).dests || []).filter(d => inCell(d) && (kind === 'rfc' ? d.type === 'RFC' : kind === 'mcp' ? d.type === 'HTTP' && hasLabel(d, 'IntegrationCell.Provides', 'mcp') : d.type === 'HTTP'));
  const destOf = M.destOf = n => ((home() || {}).dests || []).find(d => d.name === n);
  const vhosts = M.vhosts = () => [{ name: 'default', host: IS.vhost(), def: true }].concat(((st().ic || {}).vhosts || []).map(v => ({ name: v.name, host: `${v.name}.${IS.vhost()}`, def: false, at: v.at })));
  const hostOf = d => (vhosts().find(v => v.name === (d.vhost || 'default')) || vhosts()[0]).host;
  M.pathOf = d => (d.basePath !== undefined ? d.basePath : d.path);
  const urlOf = M.urlOf = (a, live) => { const d = live && a.rt ? a.rt.snap : a.data; return `https://${live && a.rt && a.rt.vhost ? a.rt.vhost : hostOf(d)}${M.pathOf(d)}`; };
  // destinations that need the consent of a user: OAuth2AuthorizationCode, or Dynamic Client Registration (property auth-type)
  M.needsAuth = d => !!d && (d.auth === 'OAuth2AuthorizationCode' || (d.auth === 'NoAuthentication' && (d.props || []).some(p => p.k === 'auth-type' && String(p.v).toLowerCase() === 'oauth2authorizationcode')));
  M.grantOf = d => ((d && st().grants) || {})[(d || {}).name] || null;
  // an MCP server built on an API carries a copy of the Authentication policy of that API; Synchronize renews it
  M.inherit = d => { const api = d.source === 'api' ? IS.art(d.api) : null; const from = api && api.data.policies.find(p => p.k === 'auth'); const to = d.policies.find(p => p.k === 'auth'); if (from && to) { to.types = copyOf(from.types || []); to.oidc = copyOf(from.oidc || {}); } return d; };
  // what a remote MCP server offers, read with the discovery destination: {tools, resources, prompts} or {err}
  M.discover = async o => { const x = { source: 'remote', dest: o.dest, relUrl: o.relUrl }; const get = async m => { const r = await M.remote(x, m, {}); if (r.body && r.body.result) return r.body.result; const e = r.body && (r.body.error_description || (r.body.error && r.body.error.message) || r.body.error); throw new Error(`The remote MCP server answered ${r.status}${e ? ': ' + (typeof e === 'string' ? e : JSON.stringify(e)) : ''}`); };
    try { const tools = (await get('tools/list')).tools || []; const opt = async (m, k) => { try { return (await get(m))[k] || []; } catch (e) { return []; } }; // resources and prompts are optional features of a server
      const res = await opt('resources/list', 'resources'); const tpl = await opt('resources/templates/list', 'resourceTemplates'); const pro = await opt('prompts/list', 'prompts');
      const prompts = []; for (const p of pro) { const g = await M.remote(x, 'prompts/get', { name: p.name, arguments: Object.fromEntries((p.arguments || []).map(a => [a.name, `{{${a.name}}}`])) }); prompts.push({ name: p.name, title: p.title || '', desc: p.description || '', args: (p.arguments || []).map(a => ({ name: a.name, title: a.title || '', desc: a.description || '', req: !!a.required })), msgs: (((g.body || {}).result || {}).messages || []).map(m => ({ role: m.role, text: (m.content || {}).text || '' })) }); }
      return { tools: tools.map(t => ({ name: t.name, title: t.title || '', method: '', path: t.name, desc: t.description || '', inputSchema: t.inputSchema || { type: 'object', properties: {} }, outputSchema: t.outputSchema, where: {}, mime: '' })),
        resources: res.concat(tpl).map(r => ({ name: r.name, title: r.title || '', desc: r.description || '', path: r.uri || r.uriTemplate, uri: r.uri || r.uriTemplate, mime: r.mimeType || 'text/plain', src: r.uri || r.uriTemplate, where: {} })), prompts };
    } catch (e) { return { err: e.message }; } };
  // the OpenAPI document of a new API artifact: gen = generated or uploaded paths
  M.apiSpec = (v, gen) => { const d = v.source === 'provider'; const info = { title: v.name, description: `This is ${v.name} API.`, version: v.apiVer || '1.0.0' }; if (d) info['x-apiProvider'] = v.dest; if (v.relUrl) info['x-relativeUrl'] = v.relUrl;
    return yamlOut({ openapi: '3.0.1', info, servers: [{ url: `https://${hostOf(v)}${v.basePath}` }], tags: M.tagsOf(gen), paths: gen || {}, components: { securitySchemes: { oauth2: { type: 'oauth2', flows: { clientCredentials: { tokenUrl: tokenUrl(), scopes: {} } } } } }, security: [{ oauth2: [] }] }) + '\n'; };
  // tags of a document with a description made from the summaries of their operations
  M.tagsOf = paths => { const T = {}; Object.values(paths || {}).forEach(it => Object.values(it || {}).forEach(op => { const t = op && Array.isArray(op.tags) && op.tags[0]; if (t) (T[t] = T[t] || []).push(op.summary || ''); })); const l = Object.entries(T).map(([name, x]) => ({ name, description: x.filter(Boolean).join(', ').replace(/, (\w)/g, (y, c) => ', ' + c.toLowerCase()) })); return l.length ? l : undefined; };
  // operations get the first part of their path as tag and the usual order: texts, parameters, request body, responses
  const tidy = paths => Object.fromEntries(Object.entries(paths).map(([p, it]) => { const seg = (p.split('/').find(x => x && x[0] !== '{') || 'default').replace(/\.\w+$/, ''); const tag = seg[0].toUpperCase() + seg.slice(1); return [p, Object.fromEntries(Object.entries(it).map(([m, o]) => [m, Object.assign({ tags: [tag], summary: o.summary, description: o.description, parameters: o.parameters, requestBody: o.requestBody }, o)]))]; }));
  // the AI-powered OpenAPI specification generator: knows Shopify orders and ServiceNow incidents, and reads "GET /path: text" from any description
  M.nlSpec = prompt => { const r = nl(prompt); return r && tidy(r); };
  const nl = prompt => {
    const text = String(prompt || ''); const p = text.toLowerCase(); const o200 = d => ({ 200: { description: d } }); const s = (type, description, more) => Object.assign({ type, description }, more || {});
    if (/order/.test(p) && !/\b(get|post|put|patch|delete)\s+\//.test(p)) return { '/orders.json': { get: { summary: 'Query orders', description: 'Lists orders; status any for all', parameters: [{ name: 'status', in: 'query', required: false, description: 'Filter by order status', schema: { type: 'string', enum: ['open', 'closed', 'cancelled', 'any'] } }, { name: 'limit', in: 'query', required: false, description: 'Largest number of orders to return (up to 250)', schema: { type: 'integer', maximum: 250 } }, { name: 'financial_status', in: 'query', required: false, description: 'Filter by payment status, for example paid', schema: { type: 'string' } }, { name: 'ids', in: 'query', required: false, description: 'Order IDs, separated by commas', schema: { type: 'string' } }], responses: o200('orders') },
      post: { summary: 'Create order', description: 'Creates a Shopify order (sales order)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['order'], properties: { order: { type: 'object', description: 'The order to create', required: ['line_items'], properties: { email: s('string', 'Email address of the customer'), financial_status: s('string', 'Payment status of the order', { enum: ['pending', 'authorized', 'paid', 'refunded', 'voided'] }), line_items: { type: 'array', description: 'The products in this order', items: { type: 'object', required: ['title', 'quantity', 'price'], properties: { title: s('string', 'Name of the product'), quantity: s('integer', 'Number of units'), price: s('string', 'Price of one unit, for example 19.99') } } } } } } } } } }, responses: { 201: { description: 'order' } } } },
      '/orders/{order_id}.json': { get: { summary: 'Get order by ID', description: 'Returns one Shopify order', parameters: [{ name: 'order_id', in: 'path', required: true, description: 'ID of the order', schema: { type: 'integer', format: 'int64' } }], responses: o200('order') } } };
    if (/incident|ticket/.test(p) && !/\b(get|post|put|patch|delete)\s+\//.test(p)) return { '/incident': { get: { summary: 'Query incidents', description: 'Lists incidents', parameters: [{ name: 'sysparm_query', in: 'query', required: false, description: 'Encoded query, for example number=INC0010001', schema: { type: 'string' } }], responses: o200('incidents') }, post: { summary: 'Create incident', description: 'Creates an incident', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['short_description', 'description'], properties: { short_description: s('string', 'One line that sums up the problem'), description: s('string', 'What happened, in full sentences') } } } } }, responses: { 201: { description: 'created' } } } }, '/incident/{sys_id}': { get: { summary: 'Get incident by sys_id', description: 'Returns one incident', parameters: [{ name: 'sys_id', in: 'path', required: true, description: 'sys_id of the incident', schema: { type: 'string' } }], responses: o200('incident') } } };
    const out = {}; const re = /\b(GET|POST|PUT|PATCH|DELETE)\s+(\/[^\s,;:]*)\s*[:,–-]*\s*([^.;\n]*)/gi; let m;
    while ((m = re.exec(text))) { const verb = m[1].toLowerCase(); const path = m[2].replace(/[.)]+$/, ''); const sum = m[3].trim().replace(/^\w/, x => x.toUpperCase()) || `${m[1].toUpperCase()} ${path}`; const names = ((/\b(?:with|parameters?|fields?)\s+(?:the\s+)?(?:parameters?\s+|fields?\s+)?([\w ,]+)$/i.exec(m[3]) || [])[1] || '').split(/\s*,\s*|\s+and\s+/).map(x => x.trim()).filter(x => /^\w+$/.test(x));
      const pp = (path.match(/\{(\w+)\}/g) || []).map(x => ({ name: x.slice(1, -1), in: 'path', required: true, schema: { type: 'string' } })); const op = { summary: sum, responses: o200(sum) };
      if (verb === 'get' || verb === 'delete') op.parameters = pp.concat(names.map(n => ({ name: n, in: 'query', required: false, schema: { type: 'string' } }))); else { if (pp.length) op.parameters = pp; op.requestBody = { required: true, content: { 'application/json': { schema: { type: 'object', properties: Object.fromEntries(names.map(n => [n, { type: 'string' }])) } } } }; }
      (out[path] = out[path] || {})[verb] = op; }
    return Object.keys(out).length ? out : null;
  };
  // MCP tools and resources made from operations
  M.toolOf = o => ({ name: o.name, title: o.title || '', desc: o.desc, method: o.method, path: o.path, inputSchema: o.inputSchema, outputSchema: o.outputSchema, where: o.where, mime: o.mime, sel: true, src: o.name, hide: [], hideEnum: {}, hideOut: [], text: {}, textOut: {} });
  M.resOf = o => ({ name: o.name.replace(/^get_/, ''), title: '', desc: o.desc, path: o.path, uri: 'api:/' + o.path, mime: o.mime, src: o.name, inputSchema: o.inputSchema, where: o.where });
  // the operations behind an MCP server
  M.opsFor = d => { if (d.source === 'api') { const x = IS.art(d.api); return x ? IS.opsOf(x.data.spec) : []; } if (d.source === 'rfc') return M.rfcOps ? M.rfcOps() : []; if (d.source === 'remote') return []; return d.spec ? IS.opsOf(d.spec) : []; };
  M.tools = d => (d.tools || []).filter(t => t.sel !== false);

  // artifacts saved before the editor had SAP's settings: names, units and lists of the policies
  const oldPol = (p, list) => {
    if (p.k === 'cm') return { id: p.id, k: 'step', t: 'contentModifier', name: `Content Modifier ${p.n || 1}`, cfg: Object.assign(IS.stepDefaults('contentModifier'), { name: `Content Modifier ${p.n || 1}`, hdrs: (p.headers || []).map(h => ({ action: h.action || 'Create', name: h.name, src: h.src === 'Exchange Property' ? 'Exchange Property' : h.src || 'Constant', val: h.value, dt: '', def: '' })) }) };
    if (p.k === 'js') return { id: p.id, k: 'step', t: 'js', name: `JavaScript ${p.n || 1}`, cfg: Object.assign(IS.stepDefaults('js'), { name: `JavaScript ${p.n || 1}` }) };
    if (p.k === 'reqval') return Object.assign(M.newPolicy('apival', list), { id: p.id }); if (p.k === 'threat') return Object.assign(M.newPolicy('jsontp', list), { id: p.id });
    if (!POL[p.k] && p.k !== 'step') return null; if (p.name) return p;
    p.name = p.k === 'auth' ? 'Authentication' : `${POL[p.k].t} ${p.n || 1}`; delete p.n;
    if (p.k === 'auth') { p.types = Object.keys(p.types || {}).filter(k => p.types[k] && k !== 'ext'); p.oidc = { on: false, url: '', aud: '', cid: '', ui: '' }; }
    if (p.k === 'surge') { p.dur = p.secs; p.unit = 'seconds'; p.onError = p.action || 'Abort'; delete p.secs; delete p.action; }
    if (p.k === 'quota') { Object.assign(p, { mode: 'Dynamic', start: '', dur: 1, unit: p.per || 'day', ident: '${context.authn.getClientID()}', onError: p.action || 'Abort' }); delete p.per; delete p.action; }
    return p; };
  const upgrade = d => { if (!d || !Array.isArray(d.policies)) return; const l = []; d.policies.forEach(p => { const x = oldPol(p, l); if (x) l.push(x); }); d.policies = l; if (d.source === 'openapi' && !d.srcType) d.srcType = 'url'; d.ext = d.ext || {}; };
  M.upgrade = () => { if (S.is) allArts().filter(a => a.type === 'API' || a.type === 'MCPServer').forEach(a => { upgrade(a.data); if (a.rt) upgrade(a.rt.snap); (a.versions || []).forEach(v => upgrade(v.model)); }); };

  // what the Problems tab lists; errors stop the deployment
  M.problems = (a, d) => { const out = []; const E = (el, msg) => out.push({ sev: 'Error', el, msg }); const W = (el, msg) => out.push({ sev: 'Warning', el, msg });
    const mcp = a.type === 'MCPServer'; const names = {};
    d.policies.forEach(p => { const n = String(p.name || '').toLowerCase(); if (n && names[n]) E(p.name, 'The name is used twice. Every policy needs a unique name.'); names[n] = 1; if (p.k !== 'step') M.polErrs(p, a, d).forEach(m => E(p.name || M.polTitle(p), m)); });
    if (d.source === 'reusable' && d.policies.some(p => p.k === 'direct')) E('Policies', 'A reusable API can\'t call another reusable API.');
    const path = M.pathOf(d); if (!path || path === '/') E('Overview', mcp ? 'The MCP path must not be empty or "/".' : 'The API base path must not be empty or "/".');
    const twin = allArts().find(x => x !== a && x.type === a.type && x.rt && x.rt.status === 'Started' && M.pathOf(x.rt.snap) === path && (x.rt.vhost || IS.vhost()) === hostOf(d)); if (twin) E('Overview', `${path} is already used by ${twin.name} on this virtual host.`);
    const dn = d.source === 'provider' || (mcp && d.source !== 'api' && d.srcType === 'dest') || d.source === 'rfc' || d.source === 'remote' ? d.dest : ''; if (dn) { const x = destOf(dn); if (!x) E('Target', `The destination ${dn} does not exist in the subaccount.`); else if (!inCell(x)) E('Target', `The destination ${dn} is not released for the Integration Cell (IntegrationCell.Include = true).`); }
    if (mcp && d.source === 'api') { const x = IS.art(d.api); if (!x) E('Source', 'The API artifact was deleted.'); }
    if ((!mcp && d.source !== 'reusable') || d.source === 'openapi') { let e = ''; try { const o = specOf(d.spec); if (!o || !o.openapi) e = 'The document has no "openapi" field.'; } catch (x) { e = x.message; } if (e) E('API Specification', e); }
    if (!mcp || d.source === 'openapi') { const r = d.rcv || {}; if (!dn && d.source !== 'reusable' && /^(Basic|OAuth2)/.test(r.authn || '') && !r.cred) E('Target', 'The receiver adapter needs a Credential Name for the selected authentication.'); }
    if (mcp && ['openapi', 'api'].includes(d.source)) { let ops = null; try { ops = M.opsFor(d).map(o => o.name); } catch (x) { /* the document has its own message */ } if (ops) M.tools(d).concat(d.resources || []).forEach(t => { if (!ops.includes(t.src)) (d.source === 'api' ? W : E)(t.name, `The source has no operation ${t.src} any more.${d.source === 'api' ? ' Choose Synchronize in the edit mode.' : ''}`); }); }
    (d.prompts || []).forEach(p => { const known = (p.args || []).map(x => x.name); (p.msgs || []).forEach(x => (String(x.text).match(/\{\{\s*([\w-]+)\s*\}\}/g) || []).map(y => y.replace(/[{}\s]/g, '')).filter(y => !known.includes(y)).forEach(y => W(p.name, `The text uses {{${y}}}, but the prompt has no argument with this name.`))); });
    if (mcp) { const T = M.tools(d); const seen = {}; T.forEach(t => { if (seen[t.name]) E(t.name, 'Two tools have the same name.'); seen[t.name] = 1; if (!/^[\w-]{1,64}$/.test(t.name)) E(t.name || 'Tool', 'A tool name has 1 to 64 letters, digits, _ or -.'); if (!t.desc) W(t.name, 'The tool has no description. The agent chooses tools by their description.'); });
      if (T.length > 50) E('Tools', 'An MCP server supports up to 50 tools.'); const max = d.source === 'remote' ? 30 : 15; if ((d.resources || []).length > max) E('Resources', `An MCP server supports up to ${max} resources.`); if (!T.length && !(d.resources || []).length && !(d.prompts || []).length) W('MCP Configuration', 'The server has no tools, resources or prompts yet.'); }
    return out; };
  M.deploy = (p, a, v) => { const snap = M.merged(a, Object.assign({}, a.data, v && v.vhost ? { vhost: v.vhost } : {})); if (v && v.vhost) a.data.vhost = v.vhost;
    a.rt = { status: 'Started', ver: a.version, at: now(), by: IS.me(), profile: 'Integration Cell', vhost: hostOf(snap), snap }; a.draft = false; IS.touch(p, a);
    emit(a.type === 'API' ? 'is-api' : 'is-mcp', { act: 'deploy', name: a.name, profile: 'Integration Cell', path: M.pathOf(snap), pols: snap.policies.map(M.polKey), tools: a.type === 'MCPServer' ? M.tools(snap).map(t => t.name) : undefined }); };
  // the artifacts that need this one: an API behind MCP servers, a published product
  M.usedBy = a => allArts().filter(x => x.type === 'MCPServer' && x.data.source === 'api' && x.data.api === a.id).map(x => `MCP server ${x.name}`).concat(allArts().filter(x => x.type === 'API' && x.data.policies.some(p => p.k === 'direct' && p.ref === a.id)).map(x => `API ${x.name}`)).concat(DH().products.filter(p => p.arts.includes(a.id)).map(p => `product ${p.name} in the Developer Hub`));

  /* ---------- Settings › Runtimes and Artificial Intelligence, Monitor › Manage Virtual Hosts ---------- */
  IS.navMore = IS.navMore || [];
  IS.navMore.push(items => { if (!IS.active('ci')) return; items.push({ label: 'Engage', icon: 'connected', href: H('devhub') });
    const s = items.find(x => x.label === 'Settings'); const ch = [{ label: 'Runtimes', href: H('settings', 'runtimes') }, { label: 'Artificial Intelligence', href: H('settings', 'ai') }]; if (s) s.children.push(...ch); else items.push({ label: 'Settings', icon: 'settings', children: ch });
    const mon = items.find(x => x.label === 'Monitor'); if (mon && icStatus() === 'Active') mon.children.push({ label: 'Manage Virtual Hosts', href: H('monitor', 'virtualhosts') }); });
  IS.pages['settings/runtimes'] = () => { const need = icStatus() === 'Not Enabled' ? IS.needs(['ci', 'apim']) : ''; const ic = st().ic; const s2 = icStatus(); const tab = IS.ui.rtTab || 'Integration Cell'; const tag = (t, d, id) => `<ui5-tag ${id ? `id="${id}"` : ''} design="${d}">${t}</ui5-tag>`; const des = { Active: 'Positive', Provisioning: 'Information' }[s2] || 'Neutral';
    const cell = `<div class="is-ctb"><h3>Integration Cell</h3>${tag(s2, des, 'ismIcSt')}<span class="grow"></span>${s2 === 'Not Enabled' ? B('Activate', () => { ic.status = 'Provisioning'; ic.t = tnow(); emit('is-ic', { status: 'Provisioning' }); commit('Integration Cell activation started'); }, 'Emphasized', `id="ismIcEnable" ${need ? 'disabled' : ''}`) : s2 === 'Provisioning' ? B('Refresh', () => { if (icStatus() === 'Active') emit('is-ic', { status: 'Active' }); render(); }, 'Transparent', 'id="ismIcRefresh" icon="refresh"') : ''}</div>
      <p class="small">The runtime in the cloud for API artifacts, MCP servers and integration flows. SAP operates it.</p>${s2 === 'Active' ? `<div class="ism-kv"><span class="muted">Default Virtual Host</span><span class="mono" id="ismIcHost">${esc(IS.vhost())}</span><span class="muted">Virtual Hosts</span><span><a href="${H('monitor', 'virtualhosts')}" id="ismVhLink">Manage Virtual Hosts</a></span></div>` : `<p class="muted small">${s2 === 'Provisioning' ? 'The runtime is being provisioned…' : 'Without this runtime you can design API artifacts and MCP servers, but not deploy them.'}</p>`}`;
    const classic = `<div class="is-ctb"><h3>Classic API Management</h3>${IS.active('apim') ? tag('Active', 'Positive') : tag('Not Active', 'Neutral')}</div><p class="small">The runtime of the API proxies you create on Design › APIs.</p>${IS.active('apim') ? '' : '<p class="muted small">Activate the capability Manage APIs to get it (Home › Add Capabilities).</p>'}`;
    return { title: 'Runtimes', html: `<div class="is-page">${IS.objHead([['Settings', null], ['Runtimes', null]], 'Runtimes', 'settings', '')}${IS.tabBar([['Integration Cell', 'Integration Cell'], ['Classic API Management', 'Classic API Management']], tab, k => { IS.ui.rtTab = k; render(); }, 'ismRtTabs')}${need}<div class="is-card" id="ismRt">${learn('Integration flows run on <b>Cloud Integration</b>. API artifacts and MCP servers need the <b>Integration Cell</b>. Its activation takes a few seconds here and up to 30 minutes on a real tenant.', 'docs')}${tab === 'Integration Cell' ? cell : classic}</div></div>` }; };
  const AIF = [['ci', 'Cloud Integration', [['err', 'AI-assisted Error Resolution', 'Analyzes message processing errors and suggests how to solve them.'], ['step', 'Flow Step Recommendations', 'Suggests the next step while you add steps to an integration flow. Always active.', true], ['gen', 'Generation of Integrations', 'Creates a first integration flow from a description.'], ['opt', 'Script Optimization', 'Improves Groovy scripts.'], ['mem', 'Memory Profiling', 'Shows how much memory the steps use during a simulation and suggests improvements.'], ['mig', 'Integration Content Migration Agent', 'Turns Java mappings into Groovy scripts when scenarios of SAP Process Orchestration are migrated.']]],
    ['apim', 'API Management', [['anom', 'Anomaly Detection', 'Looks for API call patterns that differ from the usual ones.'], ['traf', 'API Traffic Prediction', 'Forecasts the number of API calls.'], ['conv', 'Conversational Analytics', 'Answers questions about API usage in natural language.'], ['oas', 'Generation of OpenAPI Specification', 'Writes the specification of an API artifact or an MCP server from a description.']]],
    ['ia', 'Integration Advisor', [['mig2', 'MIG and MAG Proposals', 'Proposes message implementation guidelines and mapping guidelines.']]]];
  IS.pages['settings/ai'] = () => { const s = st().aiset; const may = IS.hasRc(['PI_Administrator']);
    return { title: 'Artificial Intelligence', html: `<div class="is-page">${IS.objHead([['Settings', null], ['Artificial Intelligence', null]], 'Artificial Intelligence', 'ai', '')}<div class="is-card">${learn('A tenant administrator switches the AI features on and off. They are part of the premium and enhanced editions: free until the January 2027 release, paid with AI units from the first March 2027 release on. In MyBTP the generator of OpenAPI specifications follows this switch; the other features only keep their setting.', 'docs')}${may ? '' : '<ui5-message-strip design="Information" hide-close-button>You need the role collection PI_Administrator to change these settings.</ui5-message-strip>'}
      ${AIF.map(([c, t, l]) => `<h3>${t}</h3><table class="is-tbl"><tr><th>Feature</th><th>Description</th><th>Active</th></tr>${l.map(([k, n, d, fix]) => `<tr><td><b>${n}</b></td><td>${d}</td><td><ui5-switch data-ai="${k}" ${fix || s[k] ? 'checked' : ''} ${fix || !may ? 'disabled' : ''} data-chg="${cb(el => { s[k] = el.checked; emit('is-ai', { k, on: el.checked }); save(); toast(`${n}: ${el.checked ? 'activated' : 'deactivated'}`); })}"></ui5-switch></td></tr>`).join('')}</table>`).join('')}</div></div>` }; };
  IS.pages['monitor/virtualhosts'] = () => { const ic = st().ic; const used = h => allArts().filter(a => a.rt && a.rt.vhost === h).length;
    const add = () => form({ title: 'Add Virtual Host', size: 'sm', fields: [{ name: 'name', label: 'Alias', req: true, hint: `Becomes <alias>.${IS.vhost()}`, validate: x => (!/^[a-z][a-z0-9-]{1,29}$/.test(x) ? 'Use 2 to 30 small letters, digits and hyphens, starting with a letter.' : x === 'default' || vhosts().some(v => v.name === x) ? 'This alias is already used.' : '') }], submit: 'Add', onSubmit: v => { (ic.vhosts = ic.vhosts || []).push({ name: v.name, at: now() }); emit('is-vhost', { act: 'add', name: v.name }); commit(`Virtual host ${v.name} added`); } });
    return { title: 'Manage Virtual Hosts', html: `<div class="is-page">${IS.objHead([['Monitor', null], ['Manage Virtual Hosts', null]], 'Manage Virtual Hosts', 'internet-browser', icStatus() === 'Active' ? B('Add', add, 'Emphasized', 'id="ismVhAdd"') : '')}<div class="is-card">${learn('A virtual host is the host name under which APIs and MCP servers are called. New artifacts use the default one. A request to a host without a matching artifact is answered with 404.', 'docs')}
      ${icStatus() !== 'Active' ? '<div class="is-empty">Activate the Integration Cell in Settings › Runtimes first.</div>' : `<table class="is-tbl" id="ismVh"><tr><th>Alias</th><th>Virtual Host</th><th>Default</th><th>Deployed Artifacts</th><th>Status</th><th></th></tr>${vhosts().map(v => `<tr><td><b>${esc(v.name)}</b></td><td class="mono">${esc(v.host)}</td><td>${v.def ? 'Yes' : ''}</td><td>${used(v.host)}</td><td><ui5-tag design="Positive">Active</ui5-tag></td><td>${v.def ? '' : B('', () => { if (used(v.host)) { toast('Artifacts are deployed on this virtual host. Move them to another one first.'); return; } confirmDlg('Delete', `Delete the virtual host ${esc(v.name)}?`, () => { ic.vhosts = ic.vhosts.filter(x => x.name !== v.name); commit('Virtual host deleted'); }, 'Delete', true); }, 'Transparent', 'icon="delete" tooltip="Delete"')}</td></tr>`).join('')}</table>`}</div></div>` }; };

  /* ---------- Developer Hub: products, subscriptions, credentials ---------- */
  const DH = M.DH = () => st().dh;
  let saveT; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(save, 400); }; // many calls in a row: one write
  M.newCred = () => ({ id: 'c' + uid(), key: 'sb-' + guid() + '!b' + (40000 + Math.floor(Math.random() * 9999)) + '|it-rt-' + sub() + '!b117912', secret: guid().slice(0, 8) + '-' + uid() + '$' + uid().slice(0, 6) + '=', at: now() });
  const credsOf = M.credsOf = s => s.creds || [{ id: 'c1', key: s.key, secret: s.secret, at: s.at }];
  const prodsOf = M.prodsOf = s => (s.prods || [s.prod]).map(id => DH().products.find(p => p.id === id)).filter(Boolean);
  const hasArt = (s, id) => prodsOf(s).some(p => p.status !== 'Draft' && p.arts.includes(id));
  // publishing and updating a product run in the background; they fail when an artifact is not deployed any more. A published product is changed in a draft copy (pr.draft)
  const reqStatus = M.reqStatus = r => {
    if (r.status !== 'Running' || tnow() - r.t < 5000) return r.status; const pr = DH().products.find(x => x.id === r.prod); r.end = now();
    if (!pr) Object.assign(r, { status: 'Failed', why: ['The product was deleted before the request was finished.'] });
    else {
      const d = pr.draft || pr; const arts = (d.arts || []).map(id => IS.art(id) || { id, name: ((d.meta || {})[id] || {}).name || id }); const gone = arts.filter(a => !a.rt || a.rt.status !== 'Started');
      if (gone.length) { Object.assign(r, { status: 'Failed', why: gone.map(a => `${a.name} is not deployed on the Integration Cell.`) }); if (r.act !== 'update') { if (pr.draft) delete pr.draft.busy; else pr.status = 'Draft'; } }
      else { r.status = 'Success'; const meta = IS.dv ? Object.fromEntries(arts.map(a => [a.id, IS.dv.meta(a)])) : {};
        if (r.act === 'update') { d.meta = meta; d.modAt = now(); emit('dh-product', { act: 'updated', name: pr.name }); }
        else { if (pr.draft) { Object.assign(pr, pr.draft); delete pr.draft; delete pr.busy; } Object.assign(pr, { status: 'Published', pubAt: now(), modAt: now(), meta }); emit('dh-product', { act: 'published', name: pr.name, arts: arts.map(a => a.name) }); } }
    }
    save(); return r.status; };
  // new credentials, deleted credentials and a new owner take a moment as well
  const subJob = s => { const j = s.job; if (!j || tnow() - j.t < 2500) return; delete s.job; s.modAt = now();
    if (j.act === 'add') s.creds = credsOf(s).concat(Object.assign(j.cred, { at: now() })); else if (j.act === 'delete') s.creds = credsOf(s).filter(c => c.id !== j.id); else if (j.act === 'renew') Object.assign(s, { key: j.key, secret: j.secret }); else s.dev = j.to;
    if (s.creds) Object.assign(s, { key: s.creds[0].key, secret: s.creds[0].secret });
    emit('dh-sub', { act: { add: 'credential-added', delete: 'credential-deleted', renew: 'credential-renewed', owner: 'owner-changed' }[j.act], name: s.name, kind: s.kind, n: credsOf(s).length }); save(); };
  const subStatus = M.subStatus = s => { if (s.status === 'Provisioning' && tnow() - s.t > 4000) { s.status = 'Active'; emit('dh-sub', { act: 'active', name: s.name, kind: s.kind }); save(); } subJob(s); return s.job && s.job.act === 'owner' ? 'Changing Owner' : s.status; };
  M.tick = () => { DH().reqs.forEach(reqStatus); DH().subs.forEach(subStatus); };

  /* ---------- runtime: hosts and tokens ---------- */
  const tokHost = () => `${sub()}.authentication.eu10.hana.ondemand.com`.toLowerCase();
  const formOf = b => { const o = {}; String(b || '').split('&').forEach(x => { const [k, ...v] = x.split('='); if (k) o[decodeURIComponent(k)] = decodeURIComponent(v.join('=').replace(/\+/g, ' ')); }); return o; };
  const b64u = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  M.jwt = o => `${b64u({ alg: 'RS256', typ: 'JWT' })}.${b64u(o)}.${uid()}${uid()}${uid()}`; M.formOf = formOf;
  M.vhostOf = host => vhosts().find(v => v.host.toLowerCase() === String(host).toLowerCase());
  const mine = host => host === tokHost() || !!M.vhostOf(host) || BACKENDS.some(x => x[0] === host);
  AIC.extHost = host => mine(String(host).toLowerCase()); // other files wrap this one and add their hosts
  AIC.ext = AIC.ext || [];
  AIC.ext.push((req, u) => {
    const host = u.host.toLowerCase(); if (!mine(host)) return null; const headers = {}; Object.entries(req.headers || {}).forEach(([k, v]) => { headers[k.toLowerCase()] = v; });
    const q = Object.fromEntries(u.searchParams); const path = decodeURIComponent(u.pathname);
    if (host === tokHost()) return token(req, path, q, headers);
    if (M.vhostOf(host)) return gateway(host, req.method, path, q, req.body, headers, req.via || '');
    return BACKENDS.find(b => b[0] === host)[1](req.method, path, q, req.body, headers);
  });
  // client credentials of a subscription; the token carries the developer key, no scope
  function token(req, path, q, headers) {
    if (!/\/oauth\/token$/.test(path)) return { status: 404, body: 'Not Found' };
    const f = Object.assign({}, q, typeof req.body === 'string' ? formOf(req.body) : (req.body || {})); let cid = f.client_id, sec = f.client_secret; const ba = /^Basic\s+(.+)$/i.exec(headers.authorization || ''); if (ba) { try { const x = atob(ba[1]); const i = x.indexOf(':'); cid = decodeURIComponent(x.slice(0, i)); sec = decodeURIComponent(x.slice(i + 1)); } catch (e) { /* not base64: wrong credentials */ } }
    DH().subs.forEach(subStatus); if (f.grant_type !== 'client_credentials') return { status: 400, body: { error: 'unsupported_grant_type', error_description: 'Use grant_type=client_credentials' } };
    const s = DH().subs.find(x => credsOf(x).some(c => c.key === cid && c.secret === sec)); if (!s || subStatus(s) !== 'Active') return { status: 401, body: { error: 'unauthorized', error_description: 'Bad credentials' } };
    const t0 = Math.floor(tnow() / 1000); const tok = M.jwt({ client_id: cid, cid, azp: cid, scope: ['uaa.resource'], iss: `https://${tokHost()}/oauth/token`, iat: t0, exp: t0 + 3599 }); const T = DH().tokens;
    Object.keys(T).forEach(k => { if (T[k].exp < tnow()) delete T[k]; }); Object.keys(T).slice(0, -60).forEach(k => delete T[k]); T[tok] = { sub: s.id, key: cid, scopes: ['uaa.resource'], exp: tnow() + 3600000 }; save();
    emit('dh-token', { sub: s.name, key: cid, via: req.via || '' }); return { status: 200, body: { access_token: tok, token_type: 'bearer', expires_in: 3599, scope: 'uaa.resource', jti: uid() + uid() } };
  }

  /* ---------- runtime: from the gateway to the target ---------- */
  const then = (r, f) => (r && typeof r.then === 'function' ? r.then(f) : f(r)); // a target on Cloud Foundry answers later
  const cache = {}; // tokens the gateway got for destinations
  function destToken(f) {
    const k = f.clientId + '|' + f.tokenServiceURL; if (cache[k] && cache[k].exp > tnow()) return cache[k]; const basic = `${f.clientId}:${f.clientSecret}`; let url = String(f.tokenServiceURL || ''); if (!/\/oauth2?\/token$/.test(url)) url = url.replace(/\/$/, '') + '/oauth/token';
    let r; try { r = XSUAA.clientToken(url, basic, 'gateway'); } catch (e) { r = { status: 0, error: e.message }; }
    if (r.status !== 200) return { err: `The token service ${url} of the destination answered ${r.status || r.error}.` }; return (cache[k] = { token: r.body.access_token, exp: tnow() + 60000 });
  }
  // base URL and headers of the target: a URL or a destination of the subaccount
  function backend(d) {
    const dn = d.source === 'provider' || d.srcType === 'dest' || d.source === 'remote' ? d.rtDest || d.dest : ''; const de = dn ? destOf(dn) : null; if (dn && !de) return { err: `The destination ${dn} does not exist.` };
    const f = (de && de.f) || {}; const h = {}; const r = d.rcv || {};
    // a URL with a credential name: Security Material keeps no secrets here, so the practice systems know which user or client belongs to them
    if (!dn && /^(Basic|OAuth2)/.test(r.authn || '')) { const basic = r.authn === 'Basic'; const type = basic ? 'User Credentials' : r.authn; const s = (IS.st().sec || []).find(x => x.name === r.cred && x.type === type); if (!s) return { err: `There is no security material ${r.cred} of the type ${type}. Create it in Monitor › Manage Security › Security Material.` };
      const l = (M.LOGINS || []).find(x => x.user === (basic ? s.user : s.cid)) || {}; if (basic) h.authorization = 'Basic ' + btoa(`${s.user}:${l.pw || ''}`); else { const t = destToken({ clientId: s.cid, clientSecret: l.pw || '', tokenServiceURL: s.url }); if (t.err) return { err: t.err }; h.authorization = 'Bearer ' + t.token; } }
    if (de) { (de.props || []).forEach(p => { const m = /^URL\.headers\.(.+)$/.exec(p.k); if (m) h[m[1].toLowerCase()] = p.v; });
      if (de.auth === 'BasicAuthentication') h.authorization = 'Basic ' + btoa(`${f.User || f.user || de.user || ''}:${f.Password || f.password || de.password || ''}`);
      else if (/^OAuth2(ClientCredentials|Password)$/.test(de.auth)) { const t = destToken(f); if (t.err) return { err: t.err }; h.authorization = 'Bearer ' + t.token; }
      else if (M.needsAuth(de)) { const t = M.grantOf(de) && M.userToken(de); if (!t) return { err: `Nobody has authorized the destination ${dn} yet. Edit the MCP server, open MCP Configuration › Source and choose Authorize.` }; h.authorization = 'Bearer ' + t; } }
    return { base: String((de ? de.url : d.url) || '').replace(/\/$/, '') + (d.relUrl || ''), headers: h };
  }
  function send(method, url, body, h) {
    let u; try { u = new URL(url); } catch (e) { return { status: 502, body: { error: 'bad_gateway', error_description: `${url} is not a valid URL.` } }; }
    const b = BACKENDS.find(x => x[0] === u.host.toLowerCase()); if (b) return b[1](method, decodeURIComponent(u.pathname), Object.fromEntries(u.searchParams), body, h);
    const app = window.BAS && BAS.findCfApp(u.host, u.pathname); if (app) { let o = body; try { o = body ? JSON.parse(body) : undefined; } catch (e) { /* text */ } return BAS.cfRequest(app, method, u.pathname + u.search, o, h, u.host); }
    return { status: 502, body: { error: 'bad_gateway', error_description: `The gateway could not reach ${u.host}.` } };
  }
  // compares a path or URI with a template such as /employees/{employeeId}; returns the values of its parameters or null
  const match = (tpl, text) => { const names = []; const re = tpl.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{([^{}/]+)\}/g, (x, n) => { names.push(n.replace(/\\/g, '')); return '([^/]+)'; }); const m = new RegExp('^' + re + '$').exec(text); return m && Object.fromEntries(names.map((n, i) => [n, m[i + 1]])); };
  const paramsOf = path => (path.match(/\{[^{}/]+\}/g) || []).map(x => x.slice(1, -1));
  // an operation with the arguments of a tool call: path, query, headers, body
  function build(op, args) {
    let path = op.path; const q = {}; const h = {}; const body = {}; const inPath = paramsOf(op.path); let has = false;
    Object.entries(args || {}).forEach(([k, v]) => { const w = inPath.includes(k) ? 'path' : (op.where || {})[k] || (/^(GET|DELETE)$/.test(op.method) ? 'query' : 'body'); if (w === 'path') path = path.replace(`{${k}}`, encodeURIComponent(v)); else if (w === 'header') h[k.toLowerCase()] = String(v); else if (w === 'body') { body[k] = v; has = true; } else q[k] = Array.isArray(v) ? v.join(',') : v; });
    const miss = paramsOf(path)[0]; return miss ? { err: `The argument ${miss} is missing.` } : { path, q, h, text: has ? JSON.stringify(body) : '' };
  }
  const qs = q => { const u = new URLSearchParams(); Object.entries(q).forEach(([k, v]) => u.set(k, v)); const t = u.toString(); return t ? '?' + t : ''; };
  // the integration steps of an API artifact run with the engine of the integration flows
  function runSteps(c) {
    const x = { model: { res: Object.assign({ script: {} }, c.d.res) }, art: { aid: c.a.aid }, msg: { id: uid(), chp: [], persist: [] }, body: c.text, h: {}, p: {}, log: () => {} };
    for (const p of c.d.policies) { if (p.k === 'direct') { const r = direct(p, c, x); if (r) return { out: r }; } if (p.k !== 'step') continue; c.run.push(p.name); try { IS.execStep({ t: p.t, cfg: p.cfg }, x); } catch (e) { return { err: `${p.name}: ${e.message}` }; } } return x;
  }
  // Request Reply with the API Direct adapter: the policies and steps of a reusable API run inside the calling API
  const pipe = (list, h) => { const t = String(list || '').trim(); const l = t.toLowerCase().split('|').map(x => x.trim()); return t === '*' ? Object.assign({}, h) : Object.fromEntries(Object.entries(h).filter(([k]) => l.includes(k.toLowerCase()))); };
  function direct(p, c, x) {
    const a = IS.art(p.ref); if (!a || !a.rt || a.rt.status !== 'Started') return { status: 503, body: { error: 'service_unavailable', error_description: `${p.name}: the reusable API ${a ? a.name + ' is not deployed' : 'was deleted'}.` } };
    const c2 = newCtx(a, Object.assign({ method: c.method, rest: c.rest, q: c.q, h: Object.assign({}, pipe(p.reqH, Object.assign({}, c.h, x.h)), c.h.authorization ? { authorization: c.h.authorization } : {}), text: p.sendBody ? x.body : '', ip: c.ip, via: c.via, op: c.op, pathArgs: c.pathArgs }, c.up ? { up: true, sub: c.sub, cid: c.cid, claims: c.claims } : {})); const r = runPolicies(c2) || (y => y.out || (y.err ? failed(c, `${p.name}: ${y.err}`) : Object.assign(c2, { y }) && null))(runSteps(c2)); c.run.push(...c2.run.map(n => `${p.name} › ${n}`));
    if (r) return r; Object.assign(x.h, pipe(p.resH || '*', c2.y.h)); if (!p.keepBody) x.body = c2.y.body; return null;
  }
  // request headers of the caller that the receiver adapter lets through; the credentials of the caller never go to the target
  const passOn = c => { const h = pipe((c.d.rcv || {}).reqH, c.h); ['authorization', 'host', 'content-length'].forEach(k => delete h[k]); return h; };
  const failed = (c, why) => { c.why = why; return { status: 500, body: { error: 'processing_failed', error_description: c.d.retEx ? why : `The processing failed. ID of the message processing log: ${c.mid}. Return Exception to Sender on the tab Error Configuration shows the reason.` } }; };
  function serveApi(c) { // the policies of an API artifact, then its steps, then the target
    const r0 = runPolicies(c); if (r0) return r0; if (!c.op) return { status: 404, body: { error: 'not_found', error_description: `${c.a.name} has no operation ${c.method} ${c.rest}.` } };
    const be = backend(c.d); if (be.err) return { status: 502, body: { error: 'bad_gateway', error_description: be.err } }; const x = runSteps(c); if (x.out) return x.out; if (x.err) return failed(c, x.err);
    const h = {}; ['accept', 'content-type'].forEach(k => { if (c.h[k]) h[k] = c.h[k]; }); Object.assign(h, passOn(c)); Object.assign(h, be.headers); Object.entries(x.h).forEach(([k, v]) => { h[k.toLowerCase()] = v; }); c.turl = be.base; const url = be.base + c.rest + qs(c.q);
    // the option Throw Exception on Failure of the receiver adapter is on unless somebody switched it off: a failed answer of the target ends the processing
    return then(send(c.method, url, x.body, h), r => (r.status >= 400 && (c.d.rcv || {}).thr !== false ? failed(c, `HTTP operation failed invoking ${url} with statusCode: ${r.status}`) : r));
  }
  const newCtx = (a, x) => Object.assign({ a, d: a.rt.snap || a.data, notes: [], vars: {}, claims: {}, cid: '', sub: null, op: null, pathArgs: {}, q: {}, h: {}, text: '', up: false, t0: tnow(), mid: IS.rid(28), run: [] }, x);
  const matchOp = (d, method, rest) => { let ops = []; try { ops = IS.opsOf(d.spec); } catch (e) { /* the document is broken */ } for (const o of ops) { if (o.method !== method) continue; const pathArgs = match(o.path, rest); if (pathArgs) return { op: o, pathArgs }; } return { op: null, pathArgs: {} }; };
  // one request of an MCP server to its target
  function callOp(c, op, args) {
    const d = c.d; const b = build(op, args); if (b.err) return { status: 400, body: { error: 'bad_request', error_description: b.err } }; const h = Object.assign(d.source === 'api' ? {} : passOn(c), { accept: op.mime || 'application/json' }, b.text ? { 'content-type': 'application/json' } : {}, b.h);
    if (d.source === 'api') { const api = IS.art(d.api); if (!api || !api.rt || api.rt.status !== 'Started') return { status: 503, body: { error: 'service_unavailable', error_description: 'The API artifact behind this MCP server is not deployed.' } };
      const c2 = newCtx(api, { up: true, method: op.method, rest: b.path, q: b.q, h: Object.assign(h, { authorization: c.h.authorization || '' }), text: b.text, ip: c.ip, via: 'mcp', sub: c.sub, cid: c.cid, claims: c.claims }); Object.assign(c2, matchOp(c2.d, op.method, b.path));
      return then(serveApi(c2), r => { note(c2, { kind: 'API', st: r.status, m: `${op.method} ${op.path}`, err: r.pol ? 'policy' : r.status >= 400 ? 'target' : '', pol: r.pol || '', srv: c.a.name, prod: prodOf(c), corr: c.mid, what: c.tool ? 'tool' : 'resource', tool: c.tool || c.res || '' }, r.body); c.turl = urlOf(api, true); c.tv = api.name; if (r.pol && r.status < 429) r.body.error_description = `API ${api.name} rejected the call of the MCP server. ${r.body.error_description} Select "Trust Upstream MCP Authorization" in its Authorization policy, or add the API to the product.`; return r; }); }
    const be = backend(d); if (be.err) return { status: 502, body: { error: 'bad_gateway', error_description: be.err } }; c.turl = be.base; return send(op.method, be.base + b.path + qs(b.q), b.text, Object.assign(h, be.headers));
  }
  // a JSON-RPC request to a remote MCP server. Streamable HTTP may answer with an event stream: the JSON-RPC message is in its data lines
  const unwrap = M.unwrap = r => { if (typeof r.body !== 'string' || !/^\s*(?:event|data|id|retry|:)/.test(r.body)) return r; const l = r.body.split(/\r?\n\r?\n/).map(b => { try { return JSON.parse(b.split(/\r?\n/).filter(x => /^data:/.test(x)).map(x => x.slice(5).replace(/^ /, '')).join('\n')); } catch (e) { return null; } }).filter(Boolean); return l.length ? Object.assign({}, r, { body: l.find(x => x.id !== undefined && (x.result || x.error)) || l[0] }) : r; };
  function remote(c, method, params) { const be = backend(c.d); if (be.err) return { status: 502, body: { error: 'bad_gateway', error_description: be.err } }; c.turl = be.base; return then(send('POST', be.base, JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), Object.assign({ 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, be.headers)), unwrap); }
  M.remote = (d, method, params) => remote({ d }, method, params);

  /* ---------- runtime: the MCP server ---------- */
  const PROTO = ['2025-11-25', '2026-07-28']; const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'];
  const textOf = b => (typeof b === 'string' ? b : JSON.stringify(b));
  const fillIn = (t, args) => String(t || '').replace(/\{\{\s*([\w-]+)\s*\}\}/g, (m, k) => (args[k] === undefined ? '' : args[k]));
  function serveMcp(c, b) {
    const d = c.d; const id = b.id === undefined ? null : b.id; const P = b.params || {}; const ver = (P._meta || {})['io.modelcontextprotocol/protocolVersion']; const modern = ver === PROTO[1];
    const ok = (result, list) => ({ status: 200, body: { jsonrpc: '2.0', id, result: modern ? Object.assign({ resultType: 'complete' }, result, list ? { ttlMs: 0, cacheScope: 'private' } : {}) : result } });
    const er = (code, message) => ({ status: 200, rpc: true, body: { jsonrpc: '2.0', id, error: { code, message } } });
    const caps = { tools: { listChanged: false }, resources: { listChanged: false, subscribe: false }, prompts: { listChanged: false } }; const info = { name: c.a.name, version: d.ver };
    const T = M.tools(d); const R = d.resources || []; const Q = d.prompts || []; const m = String(b.method || '');
    if (ver && !PROTO.includes(ver)) return er(-32602, `Unsupported protocol version ${ver}. Supported: ${PROTO.join(', ')}`);
    if (m === 'server/discover') return ok({ supportedVersions: PROTO, capabilities: caps, serverInfo: info });
    if (m === 'initialize') return Object.assign(ok({ protocolVersion: LEGACY.includes(P.protocolVersion) ? P.protocolVersion : LEGACY[0], capabilities: caps, serverInfo: info }), { headers: { 'mcp-session-id': guid() } });
    if (/^notifications\//.test(m)) return { status: 202, body: '' };
    if (m === 'ping' && !modern) return ok({});
    if (m === 'tools/list') return ok({ tools: T.map(M.toolDef) }, true);
    if (m === 'resources/list') return ok({ resources: R.filter(r => !/\{/.test(r.uri)).map(M.resDef) }, true);
    if (m === 'resources/templates/list') return ok({ resourceTemplates: R.filter(r => /\{/.test(r.uri)).map(M.resDef) }, true);
    if (m === 'prompts/list') return ok({ prompts: Q.map(M.promptDef) }, true);
    if (m === 'tools/call') {
      const t = T.find(x => x.name === P.name); if (!t) return er(-32602, `Unknown tool: ${P.name}`); const def = M.toolDef(t); const args = dropOut(P.arguments || {}, t.hide || [], ''); c.tool = t.name;
      const say = (text, isError, more) => ok(Object.assign({ content: [{ type: 'text', text }] }, more || {}, { isError })); const bad2 = LP.ev.schemaErr(def.inputSchema, args, 'the arguments');
      const fin = r => { emit('mcp-tool', { server: c.a.name, tool: t.name, ok: r.good, status: r.st, via: c.via, args, sub: (c.sub || {}).name || '' }); c.tst = r.st; return r.out; };
      if (bad2) return fin({ good: false, st: 400, out: say(`Invalid arguments for ${t.name}: ${bad2}.`, true) });
      if (d.source === 'remote') return then(remote(c, 'tools/call', { name: t.src || t.name, arguments: args }), r => { const res = r.body && r.body.result; if (!res) return fin({ good: false, st: r.status, out: say(`The remote MCP server answered ${r.status}: ${textOf((r.body && (r.body.error && r.body.error.message || r.body.error_description)) || r.body || '')}`, true) }); const o = copyOf(res); if ((t.hideOut || []).length && o.structuredContent) { o.structuredContent = dropOut(o.structuredContent, t.hideOut, ''); o.content = [{ type: 'text', text: JSON.stringify(o.structuredContent) }]; } return fin({ good: !o.isError, st: r.status, out: ok(o) }); });
      return then(d.source === 'rfc' ? M.rfcCall(c, t, args) : callOp(c, t, args), r => { const good = r.status < 400; const v = good && r.body && typeof r.body === 'object' ? dropOut(r.body, t.hideOut || [], '') : r.body; return fin({ good, st: r.status, out: say(textOf(v), !good, good && v && typeof v === 'object' && !Array.isArray(v) ? { structuredContent: v } : null) }); });
    }
    if (m === 'resources/read') {
      const uri = String(P.uri || ''); let g = null; const r = R.find(x => (g = match(x.uri, uri))); if (!r) return er(-32002, `Resource not found: ${uri}`); c.res = r.name;
      if (d.source === 'remote') return then(remote(c, 'resources/read', { uri: uri.replace(/^[^:]+:\/*/, x => (r.src || '').match(/^[^:]+:\/*/) ? r.src.match(/^[^:]+:\/*/)[0] : x) }), x => { c.tst = x.status; return x.body && x.body.result ? ok(x.body.result) : er(-32603, `The remote MCP server answered ${x.status}.`); });
      const args = {}; Object.entries(g).forEach(([k, v]) => { args[k] = decodeURIComponent(v); });
      return then(callOp(c, { method: 'GET', path: r.path, where: r.where, mime: r.mime }, args), x => { c.tst = x.status; if (x.status >= 400) return er(x.status === 404 ? -32002 : -32603, `The resource ${uri} could not be read: ${x.status} ${textOf((x.body || {}).message || (x.body || {}).error_description || (x.body || {}).error || x.body)}`); return ok({ contents: [{ uri, mimeType: r.mime || 'application/json', text: textOf(x.body) }] }); });
    }
    if (m === 'prompts/get') { const p = Q.find(x => x.name === P.name); if (!p) return er(-32602, `Unknown prompt: ${P.name}`); const args = P.arguments || {}; const miss = (p.args || []).find(a => a.req && !args[a.name]); if (miss) return er(-32602, `Missing required argument: ${miss.name}`); c.prompt = p.name; return ok(Object.assign(p.desc ? { description: p.desc } : {}, { messages: (p.msgs || []).map(x => ({ role: x.role, content: { type: 'text', text: fillIn(x.text, args) } })) })); }
    return er(-32601, `Method not found: ${m}`);
  }

  /* ---------- runtime: requests to the virtual hosts ---------- */
  // The call log feeds the reports of Analyze (is-mcpan.js) and the messages of the runtime Integration Cell on the monitor (is-mon.js).
  // The log level of the artifact decides what is kept: None nothing, Error only failed calls, Trace also the request and the response.
  // Equal calls of a load test share one entry per minute: n counts them, ms and tms are sums.
  const TARGET = { openapi: 'HTTP URL', api: 'API', rfc: 'RFC', remote: 'MCP Server URL' }; const EQUAL = ['art', 'm', 'tool', 'sub', 'prod', 'st', 'err', 'pol', 'srv', 'tv', 'ua'];
  const UAS = { curl: 'curl/8.5.0', 'mcp-inspector': 'node', 'js-sdk': 'node', 'api-client': 'API-Client/1.0', agent: 'mcp-client/1.0', mcp: 'mcp-gateway/1.0' };
  const prodOf = c => ((c.sub && prodsOf(c.sub).find(y => y.arts.includes(c.a.id))) || {}).name || '';
  const whyOf = (c, b) => String(c.why || (b && (b.error_description || (b.error && b.error.message) || ((b.result || {}).isError && ((b.result.content || [])[0] || {}).text))) || '').slice(0, 400);
  const note = (c, x, out) => {
    const L = st().mcpLog; const ms = 12 + Math.round(Math.random() * 25); const tms = c.turl ? 60 + Math.round(Math.random() * 260) : 0; c.ms = ms + tms;
    const lv = c.a.rt.log || 'Info'; if (lv === 'None' || (lv === 'Error' && !x.err)) return;
    const e = Object.assign({ t: tnow(), art: c.a.id, name: c.a.name, url: urlOf(c.a, true), sub: c.sub ? c.sub.id : '', sk: c.sub ? c.sub.kind : '', agent: c.sub ? c.sub.name : '', prod: prodOf(c), dev: c.sub ? c.sub.dev || IS.me() : '', ms: ms + tms, tms, tv: c.turl ? c.tv || c.turl : '', ua: c.h['user-agent'] || UAS[c.via] || navigator.userAgent, via: c.via, id: c.mid, run: c.run }, x);
    if (e.err) e.msg = whyOf(c, out); if (lv === 'Trace') { e.lv = lv; e.tr = [c.text || '', textOf(out || '')].map(b => b.slice(0, 1500)); } else if (lv !== 'Info') e.lv = lv;
    if (e.kind === 'MCP') { if (c.turl) e.tt = TARGET[c.d.source]; if (c.fm) e.fm = c.fm; } else { e.base = M.pathOf(c.d); e.type = c.d.stype === 'ODATA' ? 'OData' : c.d.stype || 'REST'; if (e.pol === 'auth' && c.d.policies.some(y => y.k === 'auth' && (y.oidc || {}).on)) e.pol = 'oidc'; }
    const min = y => Math.floor(y.t / 6e4); const o = M.hush && L.slice(-30).find(y => min(y) === min(e) && EQUAL.every(k => (y[k] || '') === (e[k] || ''))); if (o) { o.n = (o.n || 1) + 1; o.ms += e.ms; o.tms += e.tms; } else L.push(e);
    if (L.length > 800) L.splice(0, L.length - 800); saveSoon();
  };
  const IPS = { curl: '198.51.100.24', 'mcp-inspector': '198.51.100.24', 'api-client': '203.0.113.17', agent: '192.0.2.40' }; M.IPS = IPS;
  const callerIp = (via, h) => String(h['x-forwarded-for'] || IPS[via] || IPS.curl).split(',')[0].trim();
  function gateway(host, method, path, q, body, headers, via) {
    const on = allArts().filter(a => a.rt && a.rt.status === 'Started' && (a.type === 'MCPServer' || (a.type === 'API' && a.data.source !== 'reusable')) && String(a.rt.vhost || IS.vhost()).toLowerCase() === host); const text = body === undefined || body === null ? '' : typeof body === 'string' ? body : JSON.stringify(body);
    const base = a => M.pathOf(a.rt.snap || a.data); const base0 = { method, q, h: headers, text, via, ip: callerIp(via, headers) };
    const mcp = on.find(a => a.type === 'MCPServer' && path.replace(/\/$/, '') === base(a)); if (mcp) return mcpRequest(newCtx(mcp, base0));
    const api = on.filter(a => a.type === 'API' && (path === base(a) || path.startsWith(base(a) + '/'))).sort((a, b) => base(b).length - base(a).length)[0];
    if (api) { const c = newCtx(api, base0); c.rest = path.slice(base(api).length) || '/'; Object.assign(c, matchOp(c.d, method, c.rest)); const co = c.d.cors || {}; const ch = co.on ? Object.assign({ 'access-control-allow-origin': co.origin || '*' }, co.expose ? { 'access-control-expose-headers': co.expose } : {}, co.cred ? { 'access-control-allow-credentials': 'true' } : {}) : {};
      if (method === 'OPTIONS' && co.on) return { status: 204, body: '', headers: Object.assign(ch, { 'access-control-allow-methods': co.methods || 'GET, POST', 'access-control-allow-headers': co.headers || '*', 'access-control-max-age': String(co.maxAge || 3600) }) };
      return then(serveApi(c), r => { note(c, { kind: 'API', st: r.status, m: `${method} ${c.op ? c.op.path : c.rest}`, err: r.pol ? 'policy' : r.status >= 400 ? 'target' : '', pol: r.pol || '' }, r.body); emit('is-apicall', { name: api.name, m: method, path: c.rest, status: r.status, pol: r.pol || '', via, sub: (c.sub || {}).name || '' }); return Object.assign({}, r, { headers: Object.assign({}, r.headers || {}, ch), ms: c.ms }); }); }
    return { status: 404, body: { error: 'not_found', error_description: `No API or MCP server is deployed at ${path} on this virtual host.` } };
  }
  function mcpRequest(c) {
    // the policies count every HTTP request, also the GET for the event stream and the DELETE that ends a session
    if (c.method === 'GET' || c.method === 'DELETE') { c.op = null; c.rest = '/'; return runPolicies(c) || (c.method === 'DELETE' ? { status: 204, body: '' } : { status: 405, headers: { allow: 'POST' }, body: { jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed. This server offers no event stream; send JSON-RPC requests with POST.' }, id: null } }); }
    let b = null; try { b = JSON.parse(c.text); } catch (e) { /* reported after the policies */ } const o = b && typeof b === 'object' && !Array.isArray(b) ? b : {}; const id = o.id === undefined ? null : o.id; c.op = null; c.rest = '/';
    const end = (r, err) => { const kind = c.tool ? 'tool' : c.res ? 'resource' : c.prompt ? 'prompt' : ''; const st2 = r.status >= 400 ? r.status : c.tst || r.status; note(c, { kind: 'MCP', m: o.method || '', what: kind, tool: c.tool || c.res || c.prompt || (o.params || {}).name || '', st: st2, err: err ? 'policy' : st2 >= 400 ? 'target' : r.rpc ? 'protocol' : '', pol: r.pol || '' }, r.body);
      emit('is-gw', { name: c.a.name, status: r.status, m: o.method, tool: (o.params || {}).name || '', uri: (o.params || {}).uri || '', via: c.via, sub: (c.sub || {}).name || '', key: c.cid, pol: r.pol || '', ip: c.ip }); return Object.assign({}, r, { ms: c.ms }); };
    const pe = runPolicies(c); if (pe) return end(pe.status === 429 ? Object.assign({}, pe, { body: { jsonrpc: '2.0', id, error: { code: -32000, message: pe.body.error_description } } }) : pe, true);
    if (!b) return end({ status: 400, rpc: true, body: { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: the body is not valid JSON' } } });
    if (Array.isArray(b) || o.jsonrpc !== '2.0' || !o.method) return end({ status: 400, rpc: true, body: { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid request: send one JSON-RPC 2.0 object with jsonrpc, id and method' } } });
    return then(serveMcp(c, o), r => end(r));
  }

  Object.assign(M, { SNOW, SHOP, BDG, BACKENDS, st, sub, home, tokenUrl, tokHost, vhosts, icStatus, seedDest, hasLabel, inCell, allArts, hostOf, backend, schemaOf: fullSchema, specOf, copyOf, emit, J, tnow, callerIp, UNIT_MS });
  if (window.AFTER_LOAD) window.AFTER_LOAD.push(() => { try { if (S.is) { seedDest(); M.upgrade(); } } catch (e) { console.error(e); } });
})();
