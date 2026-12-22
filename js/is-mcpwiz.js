/* SAP Integration Suite: the wizards Add MCP Server and Add API of the package page, and the dialogs they share with the
   editors (value help for destinations and APIs, table of operations, description of an API for the generator).
   Sources: SAP Help "Integrations and APIs" (Create an MCP Server from an API Artifact, from an HTTP Endpoint, by
   Referring to an RFC-Based Backend, Using Remote MCP Server as the Source; Create an API Artifact Using a Target URL
   or an OpenAPI Specification, Using a Destination; Create a Reusable API Artifact; Generate OpenAPI Specification with
   AI Assistance) and the pictures of SAP's tutorial integration-suite-mcp-server. */
'use strict';
(function () {
  const IS = window.IS; const M = IS && IS.mcp; if (!M) return;
  const H = IS.H; const I = IS.I; const U = () => IS.ui;
  const emit = M.emit;
  const WIZ = { cls: 'ism-wiz ism-wizh', size: 'wide', wizard: true, full: true, nextLabel: 'Next' };

  /* ---------- checks for names, IDs and paths ---------- */
  const techId = n => String(n || '').trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_.-]/g, '');
  const slash = M.slash = x => '/' + String(x || '').trim().replace(/^\/+|\/+$/g, '');
  M.pathErr = x => { const p = slash(x); return p === '/' ? 'The path must not be empty or "/".' : /^\/graph(\/|$)/i.test(p) ? '/graph and /graph/* are reserved.' : !/^(\/[\w.~-]+)+$/.test(p) ? 'Use letters, digits, periods, hyphens and underscores, separated by slashes.' : ''; };
  M.relErr = x => (!x ? '' : /[?#]/.test(x) ? 'Enter only the path, without query parameters.' : /\s/.test(x) ? 'The path must not contain spaces.' : '');
  M.urlErr = x => (/[?#]/.test(x) ? 'Enter the URL without query parameters.' : /^https:\/\/[^\s/]+\S*$/.test(x) ? '' : 'Enter a URL that starts with https://');
  M.mcpNameErr = x => (/^\w+$/.test(x) ? '' : 'Use only letters, digits and underscores.');
  M.apiNameErr = x => IS.nameCheck(x) || (/\.$/.test(x) ? 'The name must not end with a period.' : '');
  const idErr = x => (!/^[A-Za-z_][\w. -]*$/.test(x) ? 'Start with a letter or an underscore; then letters, digits, spaces, underscores, periods and hyphens.' : M.allArts().some(a => a.aid === x) ? 'An artifact with this ID already exists in the tenant.' : '');

  /* ---------- tables to choose from ---------- */
  const badge2 = M.methodTag = m => `<span class="ism-m ${esc(m)}">${esc(m)}</span>`;
  const search = id => `<ui5-input id="${id}" class="ism-q" placeholder="Search" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>`;
  // one row can be chosen. rows: {id, cells: [html], off: reason why it can't be chosen, group}
  const rowPick = (cols, rows, val, empty) => { let g = null; return `<div class="ism-pick">${search('ismPickQ')}<table class="is-tbl"><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr>${rows.map(r => { const head = r.group && r.group !== g ? `<tr class="is-grp"><td colspan="${cols.length}">${esc(g = r.group)}</td></tr>` : '';
    return `${head}<tr class="is-row ${r.id === val ? 'sel' : ''} ${r.off ? 'off' : ''}" data-pick="${esc(r.id)}" ${r.off ? '' : 'tabindex="0"'}>${r.cells.map((c, i) => `<td>${c}${r.off && !i ? `<div class="muted small">${esc(r.off)}</div>` : ''}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${cols.length}" class="is-empty">${empty}</td></tr>`}</table></div>`; };
  const wirePick = (d, onSel) => {
    $$('tr[data-pick]', d).forEach(r => { const on = () => { if (r.classList.contains('off')) return; $$('tr[data-pick]', d).forEach(x => x.classList.toggle('sel', x === r)); onSel(r.dataset.pick); }; r.addEventListener('click', on); r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on(); } }); });
    const q = $('#ismPickQ', d); if (q) q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); $$('tr[data-pick]', d).forEach(r => { r.style.display = r.textContent.toLowerCase().includes(t) ? '' : 'none'; }); });
  };
  // a value help: a dialog with one table and the button Add
  const pickDlg = (title, cols, rows, empty, done) => { const { d, close } = dialogShell(title, 'wide'); let id = '';
    d.innerHTML = `<div class="dlg-content">${rowPick(cols, rows, '', empty)}</div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="ismPickAdd" disabled>Add</ui5-button><ui5-button design="Transparent" id="ismPickCancel">Cancel</ui5-button></div>`;
    wirePick(d, x => { id = x; $('#ismPickAdd', d).disabled = false; }); $('#ismPickAdd', d).addEventListener('click', () => { close(); done(id); }); $('#ismPickCancel', d).addEventListener('click', close); };
  const authL = a => String(a || '').replace(/Authentication$/, '') || '-';
  const destRow = d => ({ id: d.name, cells: [`<b>${esc(d.name)}</b>`, esc(d.type), `<span class="mono small">${esc(d.url || (d.f || {})['jco.client.ashost'] || '')}</span>`, esc(authL(d.auth))] });
  const NODEST = 'No destination is released for the Integration Cell. Create one in the subaccount (Connectivity › Destinations) with the label IntegrationCell.Include = true.';
  // the cockpit keeps the additional destination settings an HTTP target may use; other authentication types can't be chosen
  const HTTP_AUTH = ['NoAuthentication', 'BasicAuthentication', 'ClientCertificateAuthentication', 'OAuth2ClientCredentials', 'OAuth2Password', 'OAuth2JWTBearer', 'SAMLAssertion', 'OAuth2SAMLBearerAssertion', 'PrincipalPropagation'];
  const MCP_AUTH = ['NoAuthentication', 'BasicAuthentication', 'ClientCertificateAuthentication', 'OAuth2ClientCredentials', 'OAuth2Password', 'OAuth2AuthorizationCode'];
  const destRows = kind => M.dests(kind).map(d => Object.assign(destRow(d), kind === 'rfc' ? {} : (kind === 'mcp' ? MCP_AUTH : HTTP_AUTH).includes(d.auth) ? (kind === 'mcp' && d.proxy !== 'Internet' ? { off: 'Remote MCP servers need the proxy type Internet.' } : {}) : { off: `${d.auth} is not supported here.` }));
  M.pickDest = (kind, done) => pickDlg('Select Destination', ['Name', 'Type', kind === 'rfc' ? 'Host' : 'URL', 'Authentication'], destRows(kind), NODEST, done);
  // APIs that can become an MCP server: deployed on the Integration Cell, REST or OData, with OAuth
  const apiOff = a => (a.data.source === 'reusable' ? 'Reusable APIs can only be called by other APIs.' : a.data.stype === 'SOAP' ? 'SOAP APIs can\'t be exposed as an MCP server.' : !(a.data.policies.find(p => p.k === 'auth') || { types: [] }).types.includes('oauth') ? 'The API does not accept OAuth.' : !a.rt || a.rt.status !== 'Started' ? 'Deploy the API to the Integration Cell first.' : '');
  M.pickApi = done => pickDlg('Select an API', ['Name', 'API Base Path', 'Operations'], IS.st().pkgs.flatMap(p => p.arts.filter(a => a.type === 'API').map(a => { let n = 0; try { n = IS.opsOf(a.data.spec).length; } catch (e) { /* broken document */ } return { id: a.id, group: p.name, off: apiOff(a), cells: [`<b>${esc(a.name)}</b>`, `<span class="mono small">${esc(a.data.basePath)}</span>`, String(n)] }; })), 'There is no API artifact in this tenant yet.', id => done(IS.art(id)));

  // operations (or function modules, or tools of a remote server) with check boxes
  const toolTable = M.toolTable = (ops, sel, o = {}) => `<div class="ism-tools">${search('ismToolQ')}<div class="ism-selbar" id="ismToolSel">${sel.length} selected</div><h4>${esc(o.head || 'Tools')} (${ops.length})</h4>
    <table class="is-tbl" id="ismToolTbl"><tr><th class="cb"><ui5-checkbox id="ismToolAll" ${ops.length && sel.length === ops.length ? 'checked' : ''} accessible-name="Select all"></ui5-checkbox></th>${o.plain ? '<th>Name</th>' : '<th>Method</th><th>Path</th>'}<th>Description</th></tr>
    ${ops.map(t => `<tr class="is-row ${sel.includes(t.name) ? 'sel' : ''}" data-op="${esc(t.name)}"><td class="cb"><ui5-checkbox name="${o.name || 'tools'}" data-multi="1" value="${esc(t.name)}" ${sel.includes(t.name) ? 'checked' : ''} accessible-name="${esc(t.name)}"></ui5-checkbox></td>${o.plain ? `<td><b>${esc(t.title || t.name)}</b>${t.title ? `<div class="mono small muted">${esc(t.name)}</div>` : ''}</td>` : `<td>${badge2(t.method)}</td><td class="ism-path">${esc(t.path)}</td>`}<td>${esc(t.desc)}</td></tr>`).join('') || `<tr><td colspan="4" class="is-empty">${o.empty || 'No operations found.'}</td></tr>`}</table></div>`;
  M.wireTools = (d, name = 'tools') => { const boxes = () => $$(`ui5-checkbox[name="${name}"]`, d); const count = () => { const n = boxes().filter(b => b.checked).length; const s = $('#ismToolSel', d); if (s) s.textContent = `${n} selected`; const all = $('#ismToolAll', d); if (all) all.checked = !!n && n === boxes().length; boxes().forEach(b => b.closest('tr').classList.toggle('sel', b.checked)); };
    boxes().forEach(b => b.addEventListener('change', count)); const all = $('#ismToolAll', d); if (all) all.addEventListener('change', () => { boxes().forEach(b => { if (b.closest('tr').style.display !== 'none') b.checked = all.checked; }); count(); });
    const q = $('#ismToolQ', d); if (q) q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); $$('#ismToolTbl tr[data-op]', d).forEach(r => { r.style.display = r.textContent.toLowerCase().includes(t) ? '' : 'none'; }); }); };

  /* ---------- fields both wizards use ---------- */
  const sec = (t, show) => ({ type: 'html', cls: 'ism-sec', show, html: `<h4>${t}</h4>` });
  const vhostField = show => ({ name: 'vhost', label: 'Virtual Host', type: 'select', placeholder: false, value: 'default', show, options: () => M.vhosts().map(h => ({ v: h.name, l: h.host })) });
  const EDGE = 'Edge Integration Cell';
  // the AI-powered generator: a description, Generate, a preview of the document
  const NLMAX = 2000;
  const genDoc = (v, name) => IS.yamlOut({ openapi: '3.0.3', info: { title: v[name] || 'API', version: '1.0.0' }, tags: M.tagsOf(v.gen), paths: v.gen });
  const genStep = (skip, name) => ({ title: 'Generate API Specification', skip, html: v => `<p>Optional: describe the resources, the operations and their parameters in your own words. The generator writes an OpenAPI specification from it.</p>
      <div class="ism-gen"><div class="field"><ui5-label for="f_nl">Describe your API</ui5-label><ui5-textarea id="f_nl" name="nl" rows="5" maxlength="${NLMAX}" show-exceeded-text value="${esc(v.nl || '')}"></ui5-textarea><div class="hint">Example: GET /orders: list the orders with status and customer. POST /orders: create an order with material and quantity.</div></div><ui5-button id="ismGen" icon="ai">${v.gen ? 'Regenerate' : 'Generate'}</ui5-button></div><div id="ismGenMsg"></div>
      ${v.gen ? `<div class="ism-genp"><div class="is-ctb"><ui5-label>AI-Generated OpenAPI Specification</ui5-label><span class="grow"></span><ui5-button design="Transparent" icon="copy" id="ismGenCopy">Copy</ui5-button><ui5-button design="Transparent" icon="delete" id="ismGenDrop">Discard</ui5-button></div><div class="ism-genb"><div class="oe-code ism-ace"><pre id="ismGenOut">${M.colour(genDoc(v, name))}</pre></div></div><p class="small muted">Check the result before you use it: the generator can misunderstand a description.</p></div>` : ''}`,
    after: (d, v, draw) => { $('#ismGen', d).addEventListener('click', () => { v.nl = $('[name="nl"]', d).value; const say = (t, k) => { $('#ismGenMsg', d).innerHTML = `<ui5-message-strip design="${k}" hide-close-button>${esc(t)}</ui5-message-strip>`; }; if (v.nl.trim().length < 15) return say('Describe the API in at least one sentence.', 'Negative');
        say('Generating the specification…', 'Information'); setTimeout(() => { v.gen = M.nlSpec(v.nl); if (!v.gen) return say('No operations could be derived from this description. Name the method, the path and what each operation does, for example "GET /orders: list the orders".', 'Critical'); draw(); return undefined; }, 900); return undefined; });
      const c = $('#ismGenCopy', d); if (c) c.addEventListener('click', () => copy(genDoc(v, name))); const x = $('#ismGenDrop', d); if (x) x.addEventListener('click', () => { v.gen = null; draw(); }); } });
  const genOn = () => !!M.st().aiset.oas;
  const genHint = show => ({ type: 'html', show: v => !genOn() && show(v), html: `<ui5-message-strip design="Information" hide-close-button>The AI-powered OpenAPI Specification Generator is not enabled. An administrator can switch it on in <a href="${H('settings', 'ai')}">Settings › Artificial Intelligence</a>.</ui5-message-strip>` });
  const file = (accept, show, validate, hint) => ({ name: 'file', label: 'File Name', type: 'file', accept, req: true, show, validate, hint });

  /* ---------- Add MCP Server ---------- */
  const isHttp = v => v.source === 'openapi'; const isApi = v => v.source === 'api'; const isRfc = v => v.source === 'rfc'; const isRemote = v => v.source === 'remote';
  function addMcp(p) {
    const byDest = v => isHttp(v) && v.srcType === 'dest'; const upload = v => isHttp(v) && v.method === 'Upload';
    const ops = v => { try { return isApi(v) ? (IS.art(v.apiId) ? IS.opsOf(IS.art(v.apiId).data.spec) : []) : isRfc(v) ? M.rfcOps() : isRemote(v) ? (v.disc || {}).tools || [] : upload(v) ? (v.file ? IS.opsOf(v.file) : []) : v.gen ? IS.opsOf({ paths: v.gen }) : []; } catch (e) { return []; } };
    const known = v => v.tools.filter(n => ops(v).some(o => o.name === n));
    const max = v => (known(v).length > 50 ? 'An MCP server supports up to 50 tools.' : '');
    const SAY = { api: 'Select the operations of the API that agents may use as tools.', openapi: 'Select the tools you want to use from the uploaded API specification.', remote: 'Select the tools of the remote MCP server that agents may use.' };
    const tools = { name: 'tools', type: 'html', value: [], html: v => (v.discErr ? `<ui5-message-strip design="Negative" hide-close-button>${esc(v.discErr)}</ui5-message-strip>` : isRemote(v) && !v.disc ? '<p class="muted" id="ismDisc">Reading the tools of the remote MCP server…</p>' : `<p>${v.gen && !upload(v) && isHttp(v) ? 'Select the tools you want to use from the generated API specification.' : SAY[v.source] || ''}</p>${toolTable(ops(v), known(v), { plain: isRemote(v) })}`), validate: (x, v) => (known(v).length ? max(v) : 'Select at least one tool.') };
    // the tools of a remote server are read once per destination and path
    const discover = (d, v, draw) => { const key = `${v.dest}|${v.relUrl || ''}`; if (v.discKey === key && (v.disc || v.discErr)) return; v.discKey = key; v.disc = null; v.discErr = ''; M.discover({ dest: v.dest, relUrl: v.relUrl }).then(r => { if (r.err) v.discErr = r.err; else v.disc = r; draw(); }); };
    form(Object.assign({}, WIZ, { title: 'Add MCP Server', submit: 'Add', steps: [
      { title: 'Select Source Type', fields: [genHint(() => true), { name: 'source', type: 'radio', value: 'api', options: [
        { v: 'api', l: 'API', d: 'Turn the operations of an API artifact on the Integration Cell into tools.' },
        { v: 'openapi', l: 'HTTP Endpoint with OpenAPI Specification', d: 'Connect any HTTP endpoint. Its OpenAPI specification describes the tools.' },
        { v: 'rfc', l: 'RFC', d: 'Offer function modules of an SAP S/4HANA or SAP ECC system as tools.' },
        { v: 'remote', l: 'Remote MCP Servers', d: 'Put an MCP server that runs somewhere else behind the gateway.' }] }] },
      { title: 'Select Destination', skip: v => !isRfc(v) && !isRemote(v), fields: [{ name: 'dest', type: 'html', html: v => { M.seedDests(v.source); return `<p>${isRfc(v) ? 'Select the RFC destination of the SAP system.' : 'Select the destination of the remote MCP server. It needs the labels IntegrationCell.Include = true and IntegrationCell.Provides = mcp.'}</p>${rowPick(['Name', 'Type', isRfc(v) ? 'Host' : 'URL', 'Authentication'], destRows(isRfc(v) ? 'rfc' : 'mcp'), v.dest, NODEST)}`; }, validate: (x, v) => (destRows(isRfc(v) ? 'rfc' : 'mcp').some(r => r.id === x && !r.off) ? '' : 'Select a destination.') }], after: (d, v) => wirePick(d, id => { v.dest = v.rdest = id; }) },
      { title: 'Authorize', skip: v => !isRemote(v) || !M.needsAuth(M.destOf(v.dest)), fields: [{ name: 'granted', type: 'html', html: v => M.authHtml(M.destOf(v.dest)), validate: (x, v) => (M.grantOf(M.destOf(v.dest)) ? '' : 'Authorize the access before you continue.') }], after: (d, v, draw) => M.wireAuth(d, M.destOf(v.dest), draw) },
      { title: 'Select Tools', skip: v => !isRfc(v), fields: [{ name: 'tools', type: 'html', value: [], html: v => `<p>Search for function modules, for example BAPI_PO, and select the ones that agents may use as tools.</p>${toolTable(ops(v), known(v), { plain: true, head: 'Function Modules' })}`, validate: (x, v) => (known(v).length ? max(v) : 'Select at least one function module.') }], after: d => M.wireTools(d) },
      { title: 'Provide MCP Details', fields: [
        { name: 'method', label: 'Method', type: 'radio', inline: true, value: 'Create', options: ['Create', 'Upload'], show: isHttp },
        sec('Source', isHttp),
        file('.json', upload, x => M.specErr(x)),
        { name: 'srcType', label: 'Source', type: 'radio', inline: true, value: 'url', req: true, options: [{ v: 'url', l: 'URL' }, { v: 'dest', l: 'Destination' }], show: isHttp },
        { name: 'url', label: 'URL', req: true, show: v => isHttp(v) && v.srcType === 'url', validate: M.urlErr },
        { name: 'hdest', label: 'Destination', type: 'help', req: true, show: byDest, pick: (v, set) => M.pickDest('', n => set({ hdest: n })) },
        { name: 'api', label: 'API', type: 'help', req: true, show: isApi, pick: (v, set) => M.pickApi(a => { const n = `${techId(a.name).replace(/\W/g, '')}_mcpServer`; set({ apiId: a.id, api: `${a.name} (${(IS.st().pkgs.find(x => x.arts.includes(a)) || {}).name || ''})`, tools: v.apiId === a.id ? v.tools : [], name: v.name || n, mid: v.mid || n }); }) },
        { name: 'rdest', label: 'Destination', readonlyIf: () => true, show: isRemote },
        { name: 'relUrl', label: 'Relative URL', show: byDest, validate: M.relErr }, { name: 'relPath', label: 'Relative Path', show: isRemote, validate: M.relErr },
        sec('General', isHttp),
        { name: 'name', label: 'Name', req: true, validate: M.mcpNameErr }, { name: 'mid', label: 'ID', req: true, validate: idErr },
        { name: 'path', label: 'MCP Path', req: true, placeholder: '/BusinessPartner', validate: M.pathErr }, { name: 'ver', label: 'Version', value: '1.0.0' },
        sec('Runtime', isHttp), { name: 'profile', label: 'Runtime Profile', type: 'select', placeholder: false, value: 'Integration Cell', options: ['Integration Cell'] }, vhostField()] },
      genStep(v => !isHttp(v) || upload(v) || !genOn(), 'name'),
      { title: 'Create Tools', skip: v => isRfc(v) || (isHttp(v) && !upload(v) && !(genOn() && v.gen)), fields: [tools], after: (d, v, draw) => { if (isRemote(v)) { v.relUrl = v.relPath; discover(d, v, draw); } M.wireTools(d); } },
    ], live: (v, k) => (k === 'name' && !v._mid ? { mid: techId(v.name) } : k === 'mid' ? (v._mid = true, {}) : {}),
      onChange: (v, k) => { if (k === 'file' || k === 'source') v.tools = []; if (k === 'source') v.dest = ''; },
      onSubmit: v => {
        const src = v.source; const sel = ops(v).filter(o => known(v).includes(o.name)); const dest = isHttp(v) ? (byDest(v) ? v.hdest : '') : isApi(v) ? '' : v.dest;
        const spec = upload(v) ? v.file : isHttp(v) ? IS.yamlOut({ openapi: '3.0.3', info: { title: v.name, version: v.ver || '1.0.0' }, servers: [{ url: v.srcType === 'url' ? v.url : ((M.destOf(dest) || {}).url || '') + (v.relUrl ? slash(v.relUrl) : '') }], paths: v.gen || {} }) + '\n' : '';
        const a = IS.newArt(p, { name: v.name, aid: v.mid, desc: isApi(v) ? IS.art(v.apiId).desc : '', type: 'MCPServer', profile: 'Integration Cell' });
        a.data = M.inherit({ source: src, method: isHttp(v) ? v.method : '', fname: upload(v) ? v.file__name || '' : '', srcType: isHttp(v) ? v.srcType : isApi(v) ? '' : 'dest', url: isHttp(v) && v.srcType === 'url' ? v.url.replace(/\/$/, '') : '', dest, relUrl: byDest(v) && v.relUrl ? slash(v.relUrl) : isRemote(v) && v.relPath ? slash(v.relPath) : '', rtDest: '', api: isApi(v) ? v.apiId : '', spec, path: slash(v.path), ver: v.ver || '1.0.0', vhost: v.vhost, tools: sel.map(M.toolOf), resources: [], prompts: [], policies: M.defPolicies(), ext: {}, known: ops(v).map(o => o.name) });
        IS.touch(p, a); emit('is-mcp', { act: 'add', name: a.name, source: src, path: a.data.path, tools: a.data.tools.map(t => t.name), api: isApi(v) ? (IS.art(v.apiId) || {}).name : '', dest }); 
        commit('MCP server added'); M.openArt(a); go(H('design', 'integrations', p.id, 'art', a.id)); } }));
  }

  /* ---------- Add API ---------- */
  // OData metadata (.edmx) turned into operations: one path per entity set and one per entity
  M.edmxPaths = text => {
    const doc = new DOMParser().parseFromString(String(text || ''), 'application/xml'); if (doc.getElementsByTagName('parsererror').length) return null; const all = n => [...doc.getElementsByTagName('*')].filter(x => x.localName === n); const out = {};
    const T = t => ({ 'Edm.Int16': { type: 'integer' }, 'Edm.Int32': { type: 'integer' }, 'Edm.Int64': { type: 'integer', format: 'int64' }, 'Edm.Boolean': { type: 'boolean' }, 'Edm.Decimal': { type: 'number' }, 'Edm.Double': { type: 'number' }, 'Edm.Date': { type: 'string', format: 'date' } }[t] || { type: 'string' });
    all('EntitySet').forEach(es => { const tn = String(es.getAttribute('EntityType') || '').split('.').pop(); const et = all('EntityType').find(x => x.getAttribute('Name') === tn); if (!et) return; const props = {}; [...et.children].filter(x => x.localName === 'Property').forEach(x => { props[x.getAttribute('Name')] = Object.assign(T(x.getAttribute('Type')), x.getAttribute('sap:label') ? { description: x.getAttribute('sap:label') } : {}); });
      const keys = [...et.getElementsByTagName('*')].filter(x => x.localName === 'PropertyRef').map(x => x.getAttribute('Name')); const n = es.getAttribute('Name'); const schema = { type: 'object', properties: props }; const js = s => ({ 'application/json': { schema: s } }); const q = [['$top', 'integer', 'Largest number of entities'], ['$skip', 'integer', 'Number of entities to leave out'], ['$filter', 'string', 'OData filter expression'], ['$select', 'string', 'Properties to return']].map(([name, type, description]) => ({ name, in: 'query', description, schema: { type } }));
      const no = k => es.getAttribute(k) === 'false'; const kp = keys.map(k => ({ name: k, in: 'path', required: true, schema: props[k] || { type: 'string' } })); const one = `/${n}(${keys.length === 1 ? `'{${keys[0]}}'` : keys.map(k => `${k}='{${k}}'`).join(',')})`;
      out[`/${n}`] = { get: { summary: `Read entities of ${n}`, parameters: q, responses: { 200: { description: 'Entities', content: js({ type: 'object', properties: { value: { type: 'array', items: schema } } }) } } } }; if (!no('sap:creatable')) out[`/${n}`].post = { summary: `Create an entity in ${n}`, requestBody: { required: true, content: js(schema) }, responses: { 201: { description: 'Created', content: js(schema) } } };
      if (keys.length) { out[one] = { get: { summary: `Read one entity of ${n}`, parameters: kp, responses: { 200: { description: 'Entity', content: js(schema) } } } }; if (!no('sap:updatable')) out[one].patch = { summary: `Update an entity of ${n}`, parameters: kp, requestBody: { required: true, content: js(schema) }, responses: { 204: { description: 'Updated' } } }; if (!no('sap:deletable')) out[one].delete = { summary: `Delete an entity of ${n}`, parameters: kp, responses: { 204: { description: 'Deleted' } } }; } });
    return Object.keys(out).length ? out : null; };
  // an uploaded file: OpenAPI (JSON, YAML), OData metadata or an API bundle that was downloaded from a package
  const readFile = v => { const n = String(v.file__name || ''); const t = String(v.file || ''); if (/\.zip$/i.test(n)) return { err: 'MyBTP downloads API bundles as .json files. Upload that file.' }; if (/\.edmx$|\.xml$/i.test(n)) { const paths = M.edmxPaths(t); return paths ? { paths, stype: 'ODATA' } : { err: 'The file has no OData entity sets.' }; }
    let o; try { o = IS.yaml(t); } catch (e) { return { err: 'The file is not valid: ' + e.message }; } if (o && o.kind === 'Artifact') return o.art && o.art.type === 'API' && o.art.data ? { bundle: o.art } : { err: 'This file is not an API bundle.' }; const e = M.specErr(t); return e ? { err: e } : { paths: o.paths, doc: o }; };
  function addApi(p) {
    M.seedDest(); const prov = v => v.how === 'provider'; const url = v => v.how === 'url'; const reuse = v => v.how === 'reusable'; const up = v => (url(v) || reuse(v)) && v.method === 'Upload'; const cell = v => v.rtp !== EDGE;
    const canGen = v => !up(v) && !reuse(v) && genOn();
    const state = ['Alpha', 'Beta', 'Active'];
    const onFile = v => { const r = readFile(v); if (r.err) return; const b = r.bundle; const i = (r.doc || {}).info || {}; if (b) Object.assign(v, { name: b.name, aid: b.aid, basePath: b.data.basePath, apiVer: b.data.apiVer, stype: b.data.stype || 'REST', method: 'Upload' }, b.data.source === 'reusable' ? { how: 'reusable' } : { url: b.data.url || v.url, relUrl: b.data.relUrl || '' }); else { v.name = v.name || String(i.title || '').replace(/[^\w .-]/g, '').trim(); v.aid = v.aid || techId(v.name); v.apiVer = i.version || v.apiVer; if (r.stype) v.stype = r.stype; const s = ((r.doc || {}).servers || [])[0]; if (s && /^https:/.test(s.url || '') && !v.url) v.url = s.url; } };
    form(Object.assign({}, WIZ, { title: 'Add API', submit: 'Add', submit2: 'Add and Open in API Designer', steps: [
      { title: 'Select Runtime Profile', fields: [{ type: 'html', html: '<p>The runtime profile decides where the API runs and which policies and steps the editor offers.</p>' }, { name: 'rtp', label: 'Runtime Profile', type: 'select', placeholder: false, value: 'Integration Cell', options: ['Integration Cell', EDGE] }, { type: 'html', show: v => !cell(v), html: `<ui5-message-strip design="Information" hide-close-button>${EDGE} is the runtime for a private landscape. You can design the API here; it can be deployed only when an ${EDGE} is connected to the tenant.</ui5-message-strip>` }] },
      { title: 'Select a Method', fields: [{ name: 'how', type: 'radio', value: 'url', options: () => [{ v: 'url', l: 'URL or Specification', d: 'Start from the URL of the service, or upload an OpenAPI specification, OData metadata or an API bundle.' }, { v: 'provider', l: 'API Provider', d: 'Start from a destination of the subaccount or a discoverable system.' }, { v: 'reusable', l: 'Reusable API', d: 'Bundle policies and steps that other APIs call. It has no endpoint of its own.' }] }] },
      { title: 'Select API Provider', skip: v => !prov(v), fields: [{ name: 'ptab', type: 'seg', value: 'dest', options: () => [{ v: 'sys', l: 'Discoverable Systems (0)' }, { v: 'dest', l: `Destinations (${M.dests('').length})` }] }, { name: 'dest', type: 'html', html: v => (v.ptab === 'sys' ? '<div class="is-empty">No discoverable systems. Systems appear here when an SAP S/4HANA Cloud system is registered in the BTP system landscape.</div>' : rowPick(['Name', 'Type', 'URL', 'Description'], M.dests('').map(d => ({ id: d.name, off: HTTP_AUTH.includes(d.auth) ? '' : `${d.auth} is not supported here.`, cells: [esc(d.name), esc(d.proxy || 'Internet'), `<span class="is-lnk">${esc(d.url)}</span>`, esc(d.desc || '')] })), v.dest, NODEST)), validate: x => (M.dests('').some(d => d.name === x) ? '' : 'Select a destination.') }], after: (d, v) => wirePick(d, id => { v.dest = v.pro = id; }) },
      { title: 'Provide API Details', fields: [
        { name: 'method', label: 'Method', type: 'radio', inline: true, value: 'Create', options: ['Create', 'Upload'], show: v => !prov(v) },
        file('.json,.yaml,.yml,.edmx,.zip', up, (x, v) => readFile(v).err || '', 'OpenAPI 3.0 as .json or .yaml, OData metadata as .edmx, or an API bundle.'),
        { name: 'url', label: 'URL', req: true, show: url, placeholder: 'https://backend.example.com/service', validate: M.urlErr },
        { name: 'name', label: 'Name', req: true, validate: M.apiNameErr }, { name: 'aid', label: 'ID', req: true, validate: idErr },
        { name: 'pro', label: 'API Provider', req: true, readonlyIf: () => true, show: prov }, { name: 'relUrl', label: 'Relative URL', req: true, show: prov, placeholder: '/api/now/table', validate: M.relErr },
        { name: 'stype', label: 'Service Type', type: 'seg', value: 'REST', options: ['REST', 'SOAP', 'ODATA'], show: v => !reuse(v) }, { name: 'basePath', label: 'API Base Path', req: true, placeholder: '/v1/service', validate: M.pathErr },
        { name: 'state', label: 'API State', type: 'select', placeholder: false, value: 'Active', options: state, show: v => !reuse(v) }, { name: 'apiVer', label: 'API Version', value: '1.0.0' },
        { name: 'profile', label: 'Runtime Profile', type: 'select', placeholder: false, options: v => [v.rtp] }, vhostField(v => cell(v) && !reuse(v))] },
      genStep(v => !canGen(v), 'name'),
    ], live: (v, k) => (k === 'name' && !v._aid ? { aid: techId(v.name) } : k === 'aid' ? (v._aid = true, {}) : {}), onChange: (v, k) => { if (k === 'file') onFile(v); },
      onSubmit: (v, close, which) => {
        const f = up(v) ? readFile(v) : {}; const paths = f.paths || (canGen(v) ? v.gen : null) || {}; const src = prov(v) ? 'provider' : reuse(v) ? 'reusable' : 'url'; const b = { basePath: slash(v.basePath), apiVer: v.apiVer || '1.0.0', vhost: v.vhost || 'default' };
        const a = IS.newArt(p, { name: v.name, aid: v.aid, desc: `This is ${v.name} API`, type: 'API', profile: v.rtp });
        const d = Object.assign({ source: src, dest: prov(v) ? v.dest : '', url: url(v) ? v.url.replace(/\/$/, '') : '', relUrl: prov(v) && v.relUrl ? slash(v.relUrl) : '', stype: reuse(v) ? '' : v.stype, state: reuse(v) ? '' : v.state, nl: !!(canGen(v) && v.gen), ext: {} }, b);
        d.spec = M.apiSpec(Object.assign({ name: v.name, source: src }, d), paths); if (f.doc) d.spec = M.mergeSpec(d.spec, f.doc); d.policies = f.bundle ? f.bundle.data.policies : M.defPolicies(); if (f.bundle) Object.assign(d, { spec: f.bundle.data.spec, ext: f.bundle.data.ext || {}, cors: f.bundle.data.cors });
        a.data = d; IS.touch(p, a); emit('is-api', { act: 'add', name: a.name, dest: d.dest, basePath: d.basePath, nl: d.nl, source: src }); M.openArt(a); commit('API added');
        if (which && src !== 'reusable') { U().apiView = 'spec'; U().artEdit = a.id; U().artW = M.copyOf(a.data); U().artN = null; } if (which || src === 'reusable') go(H('design', 'integrations', p.id, 'art', a.id)); } }));
  }
  IS.addMore = IS.addMore || []; IS.addMore.push(p => ({ label: 'API', icon: 'internet-browser', fn: () => addApi(p) }), p => ({ label: 'MCP Server', icon: 'connected', fn: () => addMcp(p) }));
  M.pickDlg = pickDlg; M.search = search; M.techId = techId; M.idErr = idErr; M.readApiFile = readFile;
})();
