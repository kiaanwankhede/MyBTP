/* SAP Integration Suite: the pages of MCP servers and API artifacts. Header with the actions, Overview, MCP Configuration
   (source, tools, resources, prompts) and the dialogs Deploy, Configure, Synchronize, Delete. The tab Policies is in
   is-mcppol.js; the other tabs of an API and the API Designer are in is-mcpspec.js.
   Sources: SAP Help "Integrations and APIs" (MCP Server, Configure an MCP Server, Refine and Streamline MCP Server Tool
   Definitions, MCP Server Tool Simplification, Synchronize API Changes to Your MCP Server, Synchronize Remote MCP Server
   Changes, Deploy, Copy and Delete an MCP Server, Externalize Parameters). SAP shows no picture of the tab MCP
   Configuration, so its layout is MyBTP's (see GUESSES.md). */
'use strict';
(function () {
  const IS = window.IS; const M = IS && IS.mcp; if (!M) return;
  const H = IS.H; const B = (...a) => IS.B(...a); const I = IS.I; const U = () => IS.ui; const emit = M.emit; const F = M.fld;
  const isMcp = a => a.type === 'MCPServer'; const isGw = a => a.type === 'API' || isMcp(a);
  const editing = a => U().artEdit === a.id; const work = a => (editing(a) ? U().artW : a.data);
  const homeOf = p => H('design', 'integrations', p.id, 'artifacts'); const typeL = a => IS.TYPES[a.type][0];

  /* ---------- state of the page ---------- */
  // a page that opens starts with its first tab and nothing selected; the wizards call this for the artifact they created
  M.openArt = a => { Object.assign(U(), { mcpFor: a.id, mcpTab: '', cfgTab: '', apiTab: '', apiView: '', cfgSel: {}, toolTab: '', specErr: '', vSel: null }); M.polReset(); };
  M.startEdit = a => { U().artEdit = a.id; U().artW = M.copyOf(a.data); U().artN = { name: a.name, desc: a.desc || '' }; };
  const stopEdit = () => { U().artEdit = null; U().artW = null; U().artN = null; U().specErr = ''; };
  const dirty = a => JSON.stringify(U().artW) !== JSON.stringify(a.data) || U().artN.name !== a.name || U().artN.desc !== (a.desc || '');

  /* ---------- Save ---------- */
  // a document that is not valid can't be saved; everything else is only reported in the Problems tab
  const saveErr = a => { const w = U().artW; const n = U().artN; const e = (isMcp(a) ? M.mcpNameErr : M.apiNameErr)(n.name); if (e) return `Name: ${e}`; const pe = M.pathErr(M.pathOf(w)); if (pe) return `${isMcp(a) ? 'MCP Path' : 'API Base Path'}: ${pe}`;
    if (!isMcp(a)) { let o; try { o = IS.yaml(w.spec); } catch (x) { return `The specification is not valid: ${x.message}`; } if (!o || !/^3\./.test(String(o.openapi || ''))) return 'The specification is not valid: the document has no "openapi" field with a version 3.x.'; }
    const names = M.tools(w).map(t => t.name); const twice = names.find((x, i) => names.indexOf(x) !== i); return isMcp(a) && twice ? `Two tools have the name ${twice}.` : ''; };
  function store(p, a, v, c) {
    const w = U().artW; const n = U().artN; w[isMcp(a) ? 'path' : 'basePath'] = M.slash(M.pathOf(w)); a.data = w; a.name = n.name; a.desc = n.desc; stopEdit();
    if (v) { a.version = v; a.versions.push({ v, at: now(), by: IS.me(), comment: c, model: M.copyOf(a.data) }); a.draft = false; } else a.draft = true; IS.touch(p, a);
    const d = a.data; const pol = k => d.policies.find(x => x.k === k) || null; const pols = d.policies.map(M.polKey); const base = { act: 'save', name: a.name, pols, version: v || '' };
    if (isMcp(a)) emit('is-mcp', Object.assign(base, { surge: pol('surge'), quota: pol('quota'), ip: pol('ip'), tools: M.tools(d).map(t => t.name), resources: d.resources.map(r => r.name), prompts: d.prompts.map(r => r.name) }));
    else emit('is-api', Object.assign(base, { ops: IS.opsOf(d.spec).map(o => o.name), scopes: (pol('authz') || {}).scopes || [], trust: !!(pol('authz') || {}).trustMcp, basic: ((pol('auth') || {}).types || []).includes('basic'), hdrs: d.policies.filter(x => M.polKey(x) === 'contentModifier').flatMap(x => (x.cfg.hdrs || []).map(h => h.name)) }));
  }
  function trySave(p, a, v, c) { const e = saveErr(a); if (e) { U().specErr = /specification/.test(e) ? e : ''; toast(e); if (U().specErr) render(); return false; } store(p, a, v, c); return true; }
  const saveA = (p, a) => { if (trySave(p, a)) commit(`${typeL(a)} saved`); };
  function saveAsVersion(p, a) { const e = saveErr(a); if (e) return toast(e);
    form({ title: 'Save as Version', size: 'sm', fields: [{ name: 'v', label: 'Version', value: IS.bump(a.version), req: true, validate: x => (/^\d+\.\d+\.\d+$/.test(x) ? (a.versions.some(z => z.v === x) ? 'This version already exists.' : '') : 'Use the format major.minor.micro, for example 1.0.1.') }, { name: 'c', label: 'Comment', type: 'textarea', rows: 2 }], submit: 'OK', onSubmit: v => { if (trySave(p, a, v.v, v.c)) commit(`Version ${v.v} saved`); } }); return undefined; }
  const cancelA = a => { const fin = () => { stopEdit(); render(); }; if (dirty(a)) confirmDlg('Cancel', 'Discard your unsaved changes?', fin, 'Discard'); else fin(); };

  /* ---------- Deploy, Configure, Delete ---------- */
  const fail = (title, text, list = [], more = '') => infoDlg(title, `<ui5-message-strip design="Negative" hide-close-button>${text}</ui5-message-strip>${list.length ? `<ul>${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${more}`);
  function deployA(p, a) {
    if (editing(a) && !trySave(p, a)) return; save(); render(); const d = a.data; const bad = M.problems(a, M.merged(a, d)).filter(x => x.sev === 'Error');
    if (bad.length) { fail('Deployment Failed', `The ${typeL(a)} has ${plural(bad.length, 'error')}. Correct ${bad.length === 1 ? 'it' : 'them'} before you deploy.`, bad.slice(0, 8).map(x => `${x.el}: ${x.msg}`), '<p class="small muted">Policies, Problems lists them with their elements.</p>'); M.showProblems(); return; }
    if ((a.profile || 'Integration Cell') !== 'Integration Cell') { fail('Deployment Failed', `No ${esc(a.profile)} is connected to this tenant. Only the Integration Cell is available here.`); return; }
    if (!IS.icActive()) { fail('Deployment Failed', 'The Integration Cell is not active.', [], `<p>An administrator activates it in <a href="${H('settings', 'runtimes')}">Settings › Runtimes</a>.</p>`); return; }
    if (d.source === 'api') { const api = IS.art(d.api); if (!api.rt || api.rt.status !== 'Started') { fail('Deployment Failed', `The API ${esc(api.name)} behind this MCP server is not deployed. Deploy the API first.`); return; } }
    const hosts = M.vhosts(); const last = a.rt && hosts.find(v => v.host === a.rt.vhost); const reuse = d.source === 'reusable';
    form({ title: 'Deploy', size: 'sm', intro: `Do you want to deploy the ${typeL(a)} <b>${esc(a.name)}</b>?`, fields: [{ name: 'profile', label: 'Runtime Profile', type: 'select', placeholder: false, value: 'Integration Cell', options: ['Integration Cell'] }].concat(reuse ? [] : [{ name: 'vh', label: 'Virtual Host', type: 'select', placeholder: false, value: (last || { name: d.vhost || 'default' }).name, options: hosts.map(v => ({ v: v.name, l: v.host })) }]), submit: 'Deploy',
      onSubmit: v => { const twin = !reuse && M.problems(a, Object.assign({}, d, { vhost: v.vh })).find(x => /already used/.test(x.msg)); if (twin) return twin.msg; M.deploy(p, a, { vhost: v.vh }); commit(`${typeL(a)} deployed to the Integration Cell`); return undefined; } });
  }
  function configureA(p, a) {
    const d = a.data; const keys = [...new Set(Object.keys(d.ext || {}).concat(M.extNames(d)))]; const def = k => ((d.ext || {})[k] || {}).def || '';
    form({ title: `Configure "${a.name}"`, size: '', intro: keys.length ? 'Configured values replace the default values when the artifact is deployed.' : '', fields: keys.length ? keys.map((k, i) => ({ name: `x${i}`, label: k, value: (a.ext || {})[k] !== undefined ? a.ext[k] : def(k), hint: `Default value: ${def(k) || '(empty)'}` })) : [{ type: 'html', html: `<p class="muted">This ${typeL(a)} has no externalized parameters. In the edit mode, select a policy and choose Externalize in its property sheet, for example to make the number of calls of Surge Protection a parameter.</p>` }],
      submit: keys.length ? 'Save' : 'Close', onSubmit: v => { if (!keys.length) return; a.ext = {}; keys.forEach((k, i) => { if (String(v[`x${i}`]) !== String(def(k))) a.ext[k] = v[`x${i}`]; }); IS.touch(p, a); emit(isMcp(a) ? 'is-mcp' : 'is-api', { act: 'configure', name: a.name, ext: M.copyOf(a.ext) }); commit(`Configuration saved${a.rt ? '. Deploy the artifact to apply it.' : ''}`); } });
  }
  M.deleteArt = (p, a) => { const used = M.usedBy(a); if (used.length) return fail('Delete', `${esc(a.name)} can't be deleted because it is used.`, used);
    confirmDlg('Delete', `Do you want to delete the ${typeL(a)} <b>${esc(a.name)}</b>?${a.rt ? ' It is undeployed as well, and its URL stops working.' : ''}`, () => { if (editing(a)) stopEdit(); p.arts = p.arts.filter(x => x !== a); IS.st().recent = IS.st().recent.filter(r => !r.href.endsWith(a.id)); IS.touch(p); emit(isMcp(a) ? 'is-mcp' : 'is-api', { act: 'delete', name: a.name }); commit(`${typeL(a)} deleted`); if (location.hash.includes(a.id)) go(homeOf(p)); }, 'Delete', true); return undefined; };
  const dep0 = IS.deploy; const conf0 = IS.configure;
  IS.deploy = (p, a) => (isGw(a) ? deployA(p, a) : dep0(p, a)); IS.configure = (p, a) => (isGw(a) ? configureA(p, a) : conf0(p, a));

  /* ---------- Synchronize ---------- */
  const same = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
  // the differences of two schemas in words
  const schemaDiff = (o, n) => { const A = M.schemaRows(o); const N = M.schemaRows(n); const by = (l, p) => l.find(x => x.path === p); return N.filter(x => !by(A, x.path)).map(x => `${x.path} (${x.type}${x.req ? ', required' : ''}) was added`).concat(A.filter(x => !by(N, x.path)).map(x => `${x.path} was removed`), N.filter(x => by(A, x.path)).flatMap(x => { const y = by(A, x.path); return [x.type !== y.type ? `${x.path} has the type ${x.type} (before: ${y.type})` : '', x.req !== y.req ? `${x.path} is ${x.req ? 'required' : 'optional'} now` : '', !same(x.enum, y.enum) ? `the values of ${x.path} changed` : ''].filter(Boolean); })); };
  // what changed at the source since the MCP server was created or synchronized last
  const syncPlan = (d, src) => { const op = t => src.ops.find(o => o.name === t.src); const T = M.tools(d);
    const changed = T.filter(t => op(t) && !(same(op(t).inputSchema, t.inputSchema) && same(op(t).outputSchema, t.outputSchema))); const auth = []; const own = d.policies.find(p => p.k === 'auth');
    if (src.auth && own) { const L = { basic: 'Basic', cert: 'Client Certificate', oauth: 'OAuth' }; const say = p => (p.oidc && p.oidc.on ? `External OAuth (${p.oidc.url})` : (p.types || []).map(x => L[x]).join(', ')); if (!same([...(src.auth.types || [])].sort(), [...(own.types || [])].sort()) || !same(src.auth.oidc, own.oidc)) auth.push(`Authentication of the API: ${say(src.auth)} (MCP server: ${say(own)})`); }
    return { gone: T.filter(t => !op(t)), added: src.ops.filter(o => !(d.known || src.ops.map(x => x.name)).includes(o.name) && !T.some(t => t.src === o.name)), changed, resGone: d.resources.filter(r => !(src.resources ? src.resources.some(x => x.uri === r.src) : op(r))), auth,
      schema: changed.flatMap(t => schemaDiff(t.inputSchema, op(t).inputSchema).map(x => `${t.name}, input: ${x}`).concat(schemaDiff(t.outputSchema, op(t).outputSchema).map(x => `${t.name}, output: ${x}`))) }; };
  // hidden attributes and values stay hidden, except attributes that are required now
  function applyPlan(d, src, pl) {
    const op = t => src.ops.find(o => o.name === t.src); d.tools = M.tools(d).filter(t => !pl.gone.includes(t)); d.resources = d.resources.filter(r => !pl.resGone.includes(r));
    d.tools.forEach(t => { const o = op(t); Object.assign(t, { inputSchema: o.inputSchema, outputSchema: o.outputSchema, where: o.where, method: o.method, path: o.path, mime: o.mime }); const rows = M.schemaRows(t.inputSchema); t.hide = (t.hide || []).filter(x => rows.some(r => r.path === x && !r.req)); const out = M.schemaRows(t.outputSchema).map(r => r.path); t.hideOut = (t.hideOut || []).filter(x => out.includes(x)); });
    pl.added.forEach(o => d.tools.push(M.toolOf(o))); d.known = src.ops.map(o => o.name); if (src.auth) M.inherit(d);
  }
  const srcOf = async d => { if (d.source === 'api') { const api = IS.art(d.api); if (!api) return { err: 'The API artifact was deleted.' }; return { ops: IS.opsOf(api.data.spec), auth: api.data.policies.find(p => p.k === 'auth') }; } const r = await M.discover(d); return r.err ? r : { ops: r.tools, resources: r.resources }; };
  async function syncA(a) {
    const d = U().artW; const src = await srcOf(d); if (src.err) { fail('Synchronize', esc(src.err)); return; } const pl = syncPlan(d, src); const n = pl.gone.length + pl.added.length + pl.changed.length + pl.resGone.length + pl.auth.length;
    const told = act => emit('is-mcp', { act, name: a.name, gone: pl.gone.map(t => t.name), added: pl.added.map(t => t.name), changed: pl.changed.map(t => t.name) }); told('sync-review');
    if (!n) { infoDlg('Synchronize', '<p id="ismSyncOk">The MCP server is up to date with its source.</p>'); return; }
    const sec = (t, l, none) => `<h4>${t} (${l.length})</h4>${l.length ? `<ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="small muted">${none}</p>`}`;
    form({ title: 'Synchronize', size: 'wide', intro: `The source has changed. Review the changes, then choose Confirm. Save or deploy the MCP server afterwards.`, fields: [{ type: 'html', html: `<div id="ismSyncList">${sec('Tools', pl.gone.map(t => `${t.name}: removed, the source does not have it any more`).concat(pl.added.map(o => `${o.name}: new at the source, it is added`), pl.changed.map(t => `${t.name}: the schema changed`)), 'No changes')}${sec('Resources', pl.resGone.map(r => `${r.name}: removed, the source does not have it any more`), 'No changes')}${d.source === 'api' ? sec('Authentication Policy Changes', pl.auth, 'No changes') : ''}${sec('Schema Changes', pl.schema, 'No changes')}${d.source === 'remote' ? '<p class="small muted">Prompts are not synchronized: the MCP server keeps its own copies.</p>' : ''}</div>` }], submit: 'Confirm',
      onSubmit: () => { applyPlan(d, src, pl); told('sync'); U().cfgSel = {}; render(); toast('Synchronized. Save the MCP server to keep the changes.'); } });
  }

  /* ---------- header ---------- */
  // MCP servers: Overview, MCP Configuration, Policies. APIs: Overview, Target EndPoint, Resources, Policies.
  const tabsOf = a => (isMcp(a) ? ['Overview', 'MCP Configuration', 'Policies'] : work(a).source === 'reusable' ? ['Overview', 'Policies'] : ['Overview', 'Target EndPoint', 'Resources', 'Policies']);
  const tabOf = a => { const t = U()[isMcp(a) ? 'mcpTab' : 'apiTab']; const l = tabsOf(a); return l.includes(t) ? t : l[0]; };
  M.editing = editing;
  M.setTab = (a, t) => { U()[isMcp(a) ? 'mcpTab' : 'apiTab'] = t; };
  function actions(p, a) {
    const dev = IS.canDesign(); const can = dev && p.mode === 'Editable'; const spec = U().apiView === 'spec'; const reuse = a.data.source === 'reusable';
    const sw = isMcp(a) || reuse ? '' : B(spec ? 'Switch to API Details' : 'Switch to API Specification', () => { U().apiView = spec ? '' : 'spec'; render(); }, 'Transparent', 'id="ismSwitch"');
    const del = can ? B('Delete', () => M.deleteArt(p, a), 'Transparent', 'id="ismDelete"') : ''; const depB = B('Deploy', () => deployA(p, a), 'Transparent', 'id="ismDeploy"'); const confB = B('Configure', () => configureA(p, a), 'Transparent', 'id="ismConfigure"');
    if (editing(a)) return sw + B('Save', () => saveA(p, a), 'Emphasized', 'id="ismSave"') + B('Save as Version', () => saveAsVersion(p, a), 'Transparent', 'id="ismSaveV"') + depB + (isMcp(a) && ['api', 'remote'].includes(a.data.source) ? B('Synchronize', () => syncA(a), 'Transparent', 'id="ismSync"') : '') + B('Cancel', () => cancelA(a), 'Transparent', 'id="ismCancel"') + (isMcp(a) ? '' : del);
    return sw + (can ? B('Edit', () => { M.startEdit(a); render(); }, 'Emphasized', 'id="ismEdit"') : '') + (dev ? (isMcp(a) ? depB + confB : confB + depB) : '') + del;
  }
  function header(p, a) {
    const url = editing(a) ? `https://${M.hostOf(U().artW)}${M.slash(M.pathOf(U().artW))}` : M.urlOf(a, !!a.rt); const r = a.rt; const reuse = a.data.source === 'reusable';
    const sub = `<div class="ism-st"><span class="muted">Status:</span> <span id="ismStatus">${r ? `Deployed on ${fmtDate(r.at)}, Runtime Status: ${esc(r.status.toUpperCase())}` : 'Not Deployed'}</span></div>
      ${reuse ? '<div class="ism-st"><span class="muted">Reusable API without its own endpoint. Other APIs call it with the adapter API Direct.</span></div>' : `<div class="ism-st"><span class="muted">${isMcp(a) ? 'MCP' : 'API'} URL:</span> <a class="ism-url" id="ismUrl" data-cb="${cb(() => copyUrl(a, url))}" title="Copy">${esc(url)}</a> <ui5-button design="Transparent" icon="copy" tooltip="Copy" id="ismUrlCopy" data-cb="${cb(() => copyUrl(a, url))}"></ui5-button></div>`}`;
    return `<div class="ism-head">${IS.objHead([['Integrations and APIs', H('design', 'integrations')], [p.name, homeOf(p)]], editing(a) ? U().artN.name || a.name : a.name, IS.TYPES[a.type][1], actions(p, a), sub)}</div>`;
  }
  const copyUrl = (a, url) => { copy(url); emit(isMcp(a) ? 'is-mcp' : 'is-api', { act: 'copy-url', name: a.name }); };

  /* ---------- Overview ---------- */
  const srcText = d => { const de = M.destOf(d.dest); return { api: () => `API ${(IS.art(d.api) || {}).name || '(deleted)'}`, openapi: () => `HTTP Endpoint with OpenAPI Specification (${d.srcType === 'dest' ? `destination ${d.dest}` : d.url})`, rfc: () => `RFC (destination ${d.dest})`, remote: () => `Remote MCP server (destination ${d.dest})`, provider: () => `API Provider (destination ${d.dest}${de ? '' : ', missing'})`, url: () => d.url, reusable: () => 'Reusable API' }[d.source](); };
  function overview(p, a, d, edit) {
    const n = edit ? U().artN : { name: a.name, desc: a.desc || '' }; const x = o => Object.assign({ edit }, o); const mcp = isMcp(a); const title = v => { const h = $('.is-oht h1'); if (h) h.textContent = v; }; const url = v => { const h = $('#ismUrl'); if (h) h.textContent = `https://${M.hostOf(d)}${M.slash(v)}`; };
    const area = (o, k, l, id) => F.row(l, edit ? `<ui5-textarea id="${id}" rows="2" value="${esc(o[k] || '')}" data-inp="${cb(el => { o[k] = el.value; })}"></ui5-textarea>` : F.ro(o[k], id));
    const hosts = Object.fromEntries(M.vhosts().map(v => [v.name, v.host])); if (!hosts[d.vhost]) d.vhost = 'default';
    return `<div class="is-card ism-ov"><h3>General</h3><div class="if-form">${F.set(d, n, 'name', 'Name', x({ req: true, id: 'ismO-name', on: title, err: mcp ? M.mcpNameErr : M.apiNameErr }))}${F.row('ID', F.ro(a.aid, 'ismO-id'))}${area(n, 'desc', 'Description', 'ismO-desc')}
      ${mcp ? F.set(d, d, 'path', 'MCP Path', x({ req: true, id: 'ismO-path', on: url, err: M.pathErr })) + F.set(d, d, 'ver', 'Version', x({ id: 'ismO-ver' })) : F.set(d, d, 'basePath', 'API Base Path', x({ req: true, id: 'ismO-path', on: url, err: M.pathErr })) + (d.source === 'reusable' ? '' : F.row('Service Type', F.ro(d.stype || 'REST')) + F.set(d, d, 'state', 'API State', x({ id: 'ismO-state', o: ['Alpha', 'Beta', 'Active', 'Deprecated', 'Decommissioned'] }))) + F.set(d, d, 'apiVer', 'API Version', x({ id: 'ismO-ver' }))}
      ${F.row('Source', F.ro(srcText(d), 'ismO-src'))}</div>
      <h3>Runtime</h3><div class="if-form">${F.row('Runtime Profile', F.ro(a.profile || 'Integration Cell'))}${d.source === 'reusable' ? '' : F.set(d, d, 'vhost', 'Virtual Host', x({ id: 'ismO-vhost', o: hosts }))}</div>
      <h3>Administration</h3><div class="if-form">${F.row('Created', F.ro(`${a.by}, ${fmtDate(a.created)}`))}${F.row('Modified', F.ro(`${a.changedBy}, ${fmtDate(a.changed)}`))}</div></div>`;
  }

  /* ---------- MCP Configuration ---------- */
  const pick = (k, list) => { const c = (U().cfgSel = U().cfgSel || {}); if (!(c[k] >= 0 && c[k] < list.length)) c[k] = 0; return list[c[k]]; };
  const pickAt = (k, i) => { (U().cfgSel = U().cfgSel || {})[k] = i; };
  // a list at the left, the selected entry at the right
  const split = (k, title, list, item, addBtn, detail, empty) => { const cur = pick(k, list); const i = list.indexOf(cur); return `<div class="ism-split"><div class="ism-list"><div class="is-ctb"><h3>${title} (${list.length})</h3><span class="grow"></span>${addBtn}</div>${list.length > 6 ? M.search(`ismQ-${k}`) : ''}<div id="ismList-${k}">${list.map((x, n) => `<a class="ism-li ${n === i ? 'on' : ''}" data-i="${n}" data-name="${esc(x.name)}" data-cb="${cb(() => { pickAt(k, n); render(); })}">${item(x)}</a>`).join('') || `<div class="is-empty">${empty}</div>`}</div></div><div class="ism-det">${cur ? detail(cur) : ''}</div></div>`; };
  const wireQ = k => { const q = $(`#ismQ-${k}`); if (q) q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); $$(`#ismList-${k} .ism-li`).forEach(x => { x.style.display = x.textContent.toLowerCase().includes(t) ? '' : 'none'; }); }); };
  const delBtn = (edit, id, fn) => (edit ? B('Delete', fn, 'Transparent', `id="${id}"`) : '');
  const nameErrOf = (list, x) => v => (!/^[\w-]{1,64}$/.test(v) ? 'Use 1 to 64 letters, digits, underscores and hyphens.' : list.some(y => y !== x && y.name === v) ? 'This name is already used.' : '');
  const relabel = v => { const e = $('.ism-li.on b'); if (e) e.textContent = v; };

  // --- source ---
  function sourceTab(p, a, d, edit) {
    const x = o => Object.assign({ edit }, o); const help = (l, v, id, kind, fn, req = true) => F.row(l, edit ? `<div class="if-res"><ui5-input id="${id}" readonly value="${esc(v)}"></ui5-input>${B('Select', () => M.pickDest(kind, fn), 'Transparent', `id="${id}-sel"`)}</div>` : F.ro(v, id), { req });
    const de = M.destOf(d.rtDest || d.dest); const grant = de && M.needsAuth(de) ? `<h3>Authorization</h3><div id="ismAuthBox">${edit ? M.authHtml(de) : F.row('Status', F.ro(M.grantOf(de) ? 'Authorized' : 'Not authorized. Choose Edit, then Authorize.'))}</div>` : ''; const L = { openapi: 'HTTP Endpoint with OpenAPI Specification', api: 'API', rfc: 'RFC', remote: 'MCP Server' };
    let body = F.row('Source Type', F.ro(L[d.source], 'ismS-type'));
    if (d.source === 'openapi') body += F.set(d, d, 'srcType', 'Source', x({ id: 'ismS-src', o: { url: 'URL', dest: 'Destination' } })) + (d.srcType === 'dest' ? help('Destination', d.dest, 'ismS-dest', '', n => { d.dest = n; render(); }) + F.set(d, d, 'relUrl', 'Relative URL', x({ id: 'ismS-rel', err: M.relErr })) : F.set(d, d, 'url', 'URL', x({ req: true, id: 'ismS-url', err: M.urlErr })))
      + F.row('API Specification', `<div>${edit ? B('Edit API Specification', () => editSpec(d), 'Transparent', 'id="ismSpecEdit"') : B('View API Specification', () => editSpec(d, true), 'Transparent', 'id="ismSpecView"')}${d.fname ? `<span class="small muted">${esc(d.fname)}</span>` : ''}</div>`);
    if (d.source === 'api') { const api = IS.art(d.api); body += F.row('API', api ? `<span><a href="${H('design', 'integrations', (IS.st().pkgs.find(q => q.arts.includes(api)) || {}).id, 'art', api.id)}">${esc(api.name)}</a></span>` : F.ro('(deleted)')) + (api ? F.row('API URL', F.ro(M.urlOf(api, !!api.rt))) : ''); }
    if (d.source === 'rfc') body += help('Destination', d.dest, 'ismS-dest', 'rfc', n => { d.dest = n; render(); });
    if (d.source === 'remote') body += help('Discovery Destination', d.dest, 'ismS-dest', 'mcp', n => { d.dest = n; render(); }) + help('Runtime Destination', d.rtDest || d.dest, 'ismS-rt', 'mcp', n => { d.rtDest = n === d.dest ? '' : n; render(); }, false) + F.set(d, d, 'relUrl', 'Relative Path', x({ id: 'ismS-rel', err: M.relErr })) + F.note('<p class="small muted">The discovery destination reads the tools, resources and prompts; the runtime destination carries the calls of the agents. Both can be the same.</p>');
    return `<div class="if-form">${body}</div>${grant}`;
  }
  // the specification of an HTTP endpoint; after a change the tools follow it, like after Synchronize
  function editSpec(d, view) {
    form({ title: 'API Specification', size: 'xl', cls: 'ism-spec', fields: [{ name: 's', type: 'textarea', mono: true, rows: 22, value: d.spec, readonly: view, validate: x => (view ? '' : M.specErr(x) || (/paths:\s*(\{\})?\s*$/m.test(x) && !IS.opsOf(x).length ? 'The specification has no operations.' : '')) }], submit: view ? 'Close' : 'OK', onSubmit: v => { if (view) return; const src = { ops: IS.opsOf(v.s) }; d.spec = v.s; const pl = syncPlan(d, src); applyPlan(d, src, pl); U().cfgSel = {}; render(); if (pl.gone.length || pl.changed.length || pl.resGone.length) toast(`Tools updated: ${pl.gone.length} removed, ${pl.changed.length} changed`); } });
  }

  // --- tools ---
  const opsLeft = (d, list, get) => { let ops = []; try { ops = M.opsFor(d); } catch (e) { /* the document is broken: Problems tells it */ } return ops.filter(o => (!get || o.method === 'GET') && !list.some(t => t.src === o.name)); };
  // choose operations (or tools and resources of a remote server) to add
  function addFrom(title, d, load, plain, done) {
    let ops = null; let err = ''; const say = plain ? 'Select what agents may use from the remote MCP server.' : 'Select operations of the API specification.';
    form({ title, size: 'wide', cls: 'ism-wiz', fields: [{ name: 'pickops', type: 'html', value: [], html: v => (err ? `<ui5-message-strip design="Negative" hide-close-button>${esc(err)}</ui5-message-strip>` : !ops ? '<p class="muted">Reading the remote MCP server…</p>' : `<p>${say}</p>${M.toolTable(ops, v.pickops, { plain, name: 'pickops', head: plain ? 'Available' : 'Operations', empty: 'Everything is already added.' })}`), validate: x => ((x || []).length ? '' : 'Select at least one entry.') }], submit: 'Add', after: (dlg, v, draw) => { if (!ops && !err) Promise.resolve(load()).then(r => { if (r.err) err = r.err; else ops = r; draw(); }); M.wireTools(dlg, 'pickops'); }, onSubmit: v => { done(ops.filter(o => v.pickops.includes(o.name))); render(); } });
  }
  function toolsTab(a, d, edit) {
    const addT = () => addFrom('Add Tools', d, d.source === 'remote' ? async () => { const r = await M.discover(d); return r.err ? r : r.tools.filter(o => !d.tools.some(t => t.src === o.name)); } : () => opsLeft(d, d.tools), d.source === 'remote' || d.source === 'rfc', l => { l.forEach(o => d.tools.push(M.toolOf(o))); pickAt('tool', d.tools.length - 1); });
    return split('tool', 'Tools', d.tools, t => `<b>${esc(t.name)}</b><span>${t.method ? M.methodTag(t.method) : ''} <span class="mono small">${esc(t.method === 'RFC' ? '' : t.path === t.name ? '' : t.path)}</span></span>${t.title ? `<span class="small muted">${esc(t.title)}</span>` : ''}`, edit ? B('Add', addT, 'Transparent', 'id="ismToolAdd" icon="add"') : '', t => toolDetail(a, d, t, edit), edit ? 'No tools yet. Choose Add.' : 'No tools');
  }
  const TTABS = ['Details', 'Input Schema', 'Output Schema', 'API Reference'];
  const full = t => M.toolDef(Object.assign({}, t, { hide: [], hideEnum: {}, hideOut: [], text: {}, textOut: {} }));
  function toolDetail(a, d, t, edit) {
    const tab = TTABS.includes(U().toolTab) ? U().toolTab : TTABS[0]; const x = o => Object.assign({ edit }, o); const names = d.tools;
    const area = F.row('Description', edit ? `<ui5-textarea id="ismT-desc" rows="4" value="${esc(t.desc || '')}" data-inp="${cb(el => { t.desc = el.value; })}"></ui5-textarea>` : F.ro(t.desc, 'ismT-desc'));
    const body = tab === 'Details' ? `<div class="if-form">${F.set(d, t, 'name', 'Name', x({ req: true, id: 'ismT-name', on: relabel, err: nameErrOf(names, t) }))}${F.set(d, t, 'title', 'Title', x({ id: 'ismT-title' }))}${area}${t.method && t.method !== 'RFC' ? F.row('Method', `<span>${M.methodTag(t.method)}</span>`) + F.row('Path', F.ro(t.path)) : F.row(t.method === 'RFC' ? 'Function Module' : 'Tool of the Remote Server', F.ro(t.src || t.name))}${F.note('<p class="small muted">An agent sees the name, the title and the description of every tool in each request. It picks a tool by them, so say what the tool does and when to use it.</p>')}</div>`
      : tab === 'Input Schema' ? attrs(t, 'in', edit) : tab === 'Output Schema' ? attrs(t, 'out', edit) : reference(d, t);
    return `<div class="is-ctb"><h3 id="ismToolName">${esc(t.name)}</h3><span class="grow"></span>${delBtn(edit, 'ismToolDel', () => { d.tools.splice(d.tools.indexOf(t), 1); render(); })}</div>${IS.tabBar(TTABS.map(k => [k, k]), tab, k => { U().toolTab = k; render(); }, 'ismToolTabs')}${body}`;
  }
  // the attributes of a schema: hide optional ones, hide values, change descriptions
  function attrs(t, side, edit) {
    const inp = side === 'in'; const sc = inp ? t.inputSchema : t.outputSchema; const rows = M.schemaRows(sc);
    if (!rows.length) return `<p class="muted">${inp ? 'This tool has no parameters.' : 'The source describes no output for this tool. The agent gets the answer as text.'}</p>${agentDef(t)}`;
    const hk = inp ? 'hide' : 'hideOut'; const tk = inp ? 'text' : 'textOut'; t[hk] = t[hk] || []; t[tk] = t[tk] || {}; t.hideEnum = t.hideEnum || {}; const under = r => t[hk].some(h => h !== r.path && (r.path.startsWith(h + '.') || r.path.startsWith(h + '[]'))); const off = r => t[hk].includes(r.path) || under(r); const all = U().attrView !== 'visible'; const list = rows.filter(r => all || !off(r));
    const must = r => inp && r.req; const flip = r => { if (t[hk].includes(r.path)) t[hk] = t[hk].filter(h => h !== r.path); else t[hk].push(r.path); render(); };
    const vals = r => { const hid = (inp && t.hideEnum[r.epath]) || []; const l = r.enum; if (!l) return ''; const txt = hid.length ? `${l.length - hid.length} of ${l.length} values` : l.length > 4 ? `${l.length} values` : l.join(', '); return edit && inp ? `<a class="ism-enum" data-path="${esc(r.path)}" data-cb="${cb(() => enumDlg(t, r))}">${esc(txt)} ${I('value-help')}</a>` : esc(txt); };
    return `<div class="is-ctb"><b>Tool Attributes</b> <span class="muted small" id="ismAttrN">${rows.filter(r => !off(r)).length} of ${rows.length} visible</span><span class="grow"></span><ui5-segmented-button id="ismAttrView">${[['all', 'All'], ['visible', 'Only Visible']].map(([k, l]) => `<ui5-segmented-button-item data-k="${k}" ${(all ? 'all' : 'visible') === k ? 'selected' : ''}>${l}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button></div>
      <table class="is-tbl ism-attrs" id="ismAttrs"><tr><th>Attribute</th><th>Type</th><th>Description</th>${inp ? '<th>Values</th>' : ''}<th>Visibility</th></tr>${list.map(r => `<tr class="${off(r) ? 'off' : ''}" data-path="${esc(r.path)}"><td style="padding-left:${0.5 + r.depth * 1.1}rem"><span class="mono">${esc(r.name)}</span>${r.req ? '<b class="ism-req" title="Required">*</b>' : ''}</td><td class="small">${esc(r.type)}</td><td>${edit && !off(r) ? `<ui5-input class="ism-adesc" value="${esc(t[tk][r.path] !== undefined ? t[tk][r.path] : r.desc)}" placeholder="No description" data-inp="${cb(el => { if (el.value === r.desc) delete t[tk][r.path]; else t[tk][r.path] = el.value; redef(t); })}"></ui5-input>` : esc(t[tk][r.path] !== undefined ? t[tk][r.path] : r.desc) || '<span class="muted">-</span>'}</td>${inp ? `<td class="small">${vals(r)}</td>` : ''}
        <td>${must(r) ? '<span class="small muted">Required</span>' : under(r) ? '<span class="small muted">Hidden</span>' : edit ? `<ui5-button design="Transparent" class="ism-hide" icon="${off(r) ? 'show' : 'hide'}" data-cb="${cb(() => flip(r))}">${off(r) ? 'Unhide' : 'Hide'}</ui5-button>` : off(r) ? 'Hidden' : 'Visible'}</td></tr>`).join('')}</table>${rows.some(r => r.mix) ? '<p class="small muted">Attributes that combine schemas (allOf, oneOf, anyOf, not) can\'t be changed.</p>' : ''}${agentDef(t)}`;
  }
  function enumDlg(t, r) { const hid = t.hideEnum[r.epath] || [];
    form({ title: `Values of ${r.name}`, size: 'sm', intro: 'Clear the values that agents must not see. A hidden value is refused when an agent sends it anyway.', fields: [{ name: 'v', type: 'checks', options: r.enum, value: r.enum.filter(x => !hid.includes(x)), validate: x => ((x || []).length ? '' : 'Keep at least one value.') }], submit: 'Confirm', onSubmit: v => { const h = r.enum.filter(x => !v.v.includes(x)); if (h.length) t.hideEnum[r.epath] = h; else delete t.hideEnum[r.epath]; render(); } }); }
  // what the agent gets, and how much smaller it is than the definition of the source
  const size = t => { const n = M.tokens(M.toolDef(t)); const o = M.tokens(full(t)); return `about ${n} tokens${o > n ? `, ${Math.round((1 - n / o) * 100)} % less than the ${o} of the source` : ''}`; };
  const agentDef = t => `<details class="ism-def" ${U().defOpen ? 'open' : ''}><summary>Definition for the agent <span class="small muted" id="ismTok">(${size(t)}, estimated with four characters per token)</span></summary><pre class="is-pre" id="ismToolDef">${esc(M.J(M.toolDef(t)))}</pre></details>`;
  const redef = t => { const e = $('#ismToolDef'); if (e) { e.textContent = M.J(M.toolDef(t)); $('#ismTok').textContent = `(${size(t)}, estimated with four characters per token)`; } };
  function reference(d, t) {
    let op = null; try { op = M.opsFor(d).find(o => o.name === t.src); } catch (e) { /* broken document */ } const src = op || (d.source === 'remote' ? { name: t.src, desc: '', inputSchema: t.inputSchema, outputSchema: t.outputSchema, method: '', path: '' } : null);
    if (!src) return `<ui5-message-strip design="Critical" hide-close-button>The source has no operation ${esc(t.src)} any more.</ui5-message-strip>`;
    const rows = [['Name', src.name, t.name]].concat(d.source === 'remote' ? [] : [['Description', src.desc, t.desc]], [['Input attributes', M.schemaRows(src.inputSchema).length, M.schemaRows(M.toolDef(t).inputSchema).length], ['Output attributes', M.schemaRows(src.outputSchema).length, M.schemaRows(M.toolDef(t).outputSchema || t.outputSchema).filter(r => !(t.hideOut || []).includes(r.path)).length], ['Hidden', '', (t.hide || []).concat(t.hideOut || [], Object.entries(t.hideEnum || {}).map(([k, v]) => `${k}: ${v.join(', ')}`)).join('; ') || 'nothing']]);
    return `<p class="small muted">Compares the tool with the operation it calls. The source itself is never changed here.</p><table class="is-tbl" id="ismRef"><tr><th></th><th>Source${src.method ? ` ${esc(src.method)} ${esc(src.path)}` : ''}</th><th>Tool</th></tr>${rows.map(([l, s, v]) => `<tr><td>${l}</td><td>${esc(s)}</td><td>${esc(v)}</td></tr>`).join('')}</table><div class="ism-two"><div><b>Source</b><pre class="is-pre">${esc(M.J({ name: src.name, description: src.desc, inputSchema: src.inputSchema }))}</pre></div><div><b>Tool</b><pre class="is-pre">${esc(M.J(M.toolDef(t)))}</pre></div></div>`;
  }

  // --- resources ---
  function resourcesTab(a, d, edit) {
    const remote = d.source === 'remote'; const load = remote ? async () => { const r = await M.discover(d); return r.err ? r : r.resources.filter(o => !d.resources.some(x => x.src === o.src)); } : () => opsLeft(d, d.resources, true);
    const addR = () => addFrom('Add Resources', d, load, remote, l => { l.forEach(o => d.resources.push(remote ? M.copyOf(o) : M.resOf(o))); pickAt('res', d.resources.length - 1); }); const x = o => Object.assign({ edit }, o);
    const det = r => `<div class="is-ctb"><h3>${esc(r.name)}</h3><span class="grow"></span>${delBtn(edit, 'ismResDel', () => { d.resources.splice(d.resources.indexOf(r), 1); render(); })}</div><div class="if-form">${F.set(d, r, 'name', 'Name', x({ req: true, id: 'ismR-name', on: relabel, err: nameErrOf(d.resources, r) }))}${F.set(d, r, 'title', 'Title', x({ id: 'ismR-title' }))}${F.row('Description', edit ? `<ui5-textarea id="ismR-desc" rows="3" value="${esc(r.desc || '')}" data-inp="${cb(el => { r.desc = el.value; })}"></ui5-textarea>` : F.ro(r.desc, 'ismR-desc'))}${F.row(/\{/.test(r.uri) ? 'URI Template' : 'URI', F.ro(r.uri, 'ismR-uri'))}${F.set(d, r, 'mime', 'MIME Type', x({ id: 'ismR-mime' }))}${remote ? '' : F.row('API Reference', `<span>${M.methodTag('GET')} <span class="mono small">${esc(r.path)}</span></span>`)}</div>`;
    if (d.source === 'rfc') return '<p class="muted">Function modules can be used as tools only.</p>';
    return split('res', 'Resources', d.resources, r => `<b>${esc(r.name)}</b><span class="mono small">${esc(r.uri)}</span>`, edit ? B('Add', addR, 'Transparent', 'id="ismResAdd" icon="add"') : '', det, edit ? 'No resources yet. Choose Add.' : 'No resources');
  }

  // --- prompts ---
  const ROLE = { user: 'User', assistant: 'Assistant' };
  // arguments and messages of a prompt; the wizard and the page use the same tables, each with its own way to draw again
  const argTable = (p, edit, draw) => `<table class="is-tbl" id="ismArgs"><tr><th>Name</th><th>Title</th><th>Description</th><th>Required</th><th></th></tr>${p.args.map((g, i) => (edit ? `<tr>${['name', 'title', 'desc'].map(k => `<td><ui5-input class="ism-arg" data-f="${k}" value="${esc(g[k] || '')}" data-inp="${cb(el => { g[k] = el.value; })}"></ui5-input></td>`).join('')}<td><ui5-checkbox ${g.req ? 'checked' : ''} data-chg="${cb(el => { g.req = el.checked; })}"></ui5-checkbox></td><td><ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { p.args.splice(i, 1); draw(); })}"></ui5-button></td></tr>` : `<tr><td class="mono">${esc(g.name)}</td><td>${esc(g.title || '')}</td><td>${esc(g.desc || '')}</td><td>${g.req ? 'Yes' : 'No'}</td><td></td></tr>`)).join('') || '<tr><td colspan="5" class="is-empty">No arguments</td></tr>'}</table>${edit ? B('Add Argument', () => { p.args.push({ name: '', title: '', desc: '', req: false }); draw(); }, 'Transparent', 'id="ismArgAdd" icon="add"') : ''}`;
  const msgTable = (p, edit, draw) => `<div id="ismMsgs">${p.msgs.map((m, i) => `<div class="ism-msg"><div class="is-ctb">${edit ? `<ui5-select data-chg="${cb(el => { m.role = el.selectedOption.getAttribute('value'); })}">${Object.entries(ROLE).map(([k, l]) => `<ui5-option value="${k}" ${m.role === k ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select>` : `<b>${ROLE[m.role]}</b>`}<span class="grow"></span>${edit ? `<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { p.msgs.splice(i, 1); draw(); })}"></ui5-button>` : ''}</div>${edit ? `<ui5-textarea class="ism-mtext" rows="4" value="${esc(m.text)}" data-inp="${cb(el => { m.text = el.value; })}"></ui5-textarea>` : `<div class="ism-ro ism-pre">${esc(m.text)}</div>`}</div>`).join('') || '<div class="is-empty">No messages</div>'}</div>${edit ? B('Add Message', () => { p.msgs.push({ role: 'user', text: '' }); draw(); }, 'Transparent', 'id="ismMsgAdd" icon="add"') : ''}<p class="small muted">Write {{name}} where the value of an argument belongs.</p>`;
  const argErr = p => (p.args.some(g => !/^[\w-]+$/.test(g.name)) ? 'Each argument needs a name with letters, digits, underscores and hyphens.' : new Set(p.args.map(g => g.name)).size < p.args.length ? 'Two arguments have the same name.' : '');
  const msgErr = p => (!p.msgs.length ? 'Add at least one message.' : p.msgs.some(m => !m.text.trim()) ? 'Each message needs a text.' : '');
  function newPrompt(d) {
    const p = { name: '', title: '', desc: '', args: [], msgs: [{ role: 'user', text: '' }] }; let again = () => {};
    form({ title: 'Add Prompt', size: 'wide', cls: 'ism-wiz', wizard: true, nextLabel: 'Next', submit: 'Add', steps: [
      { title: 'Define Prompt', fields: [{ name: 'name', label: 'Name', req: true, validate: nameErrOf(d.prompts, p) }, { name: 'title', label: 'Title' }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3 }] },
      { title: 'Define Arguments', fields: [{ name: 'args', type: 'html', html: () => `<p>Arguments are the values a user fills in before the prompt is used. This step is optional.</p>${argTable(p, true, () => again())}`, validate: () => argErr(p) }], after: (dl, v, draw) => { again = draw; } },
      { title: 'Define Messages', fields: [{ name: 'msgs', type: 'html', html: () => `<p>The messages are the text the agent gets.</p>${msgTable(p, true, () => again())}`, validate: () => msgErr(p) }], after: (dl, v, draw) => { again = draw; } }],
    onSubmit: v => { Object.assign(p, { name: v.name, title: v.title || '', desc: v.desc || '' }); d.prompts.push(p); pickAt('pro', d.prompts.length - 1); render(); } });
  }
  function promptsTab(a, d, edit) {
    const remote = d.source === 'remote'; const fromRemote = () => { let all = []; addFrom('Add Remote Server Prompts', d, async () => { const r = await M.discover(d); if (r.err) return r; all = r.prompts.filter(o => !d.prompts.some(x => x.name === o.name)); return all; }, true, l => { l.forEach(o => d.prompts.push(M.copyOf(o))); pickAt('pro', d.prompts.length - 1); }); };
    const addB = !edit ? '' : remote ? `<ui5-button design="Transparent" icon="add" id="ismProAdd" end-icon="slim-arrow-down" data-cb="${cb(el => showMenu(el, [{ label: 'Add New Prompts', icon: 'add', fn: () => newPrompt(d) }, { label: 'Add Remote Server Prompts', icon: 'download', fn: fromRemote }]))}">Add</ui5-button>` : B('Add', () => newPrompt(d), 'Transparent', 'id="ismProAdd" icon="add"'); const x = o => Object.assign({ edit }, o);
    const det = r => { const T = ['Details', 'Arguments', 'Messages']; const tab = T.includes(U().proTab) ? U().proTab : T[0]; const e = tab === 'Arguments' ? argErr(r) : tab === 'Messages' ? msgErr(r) : '';
      return `<div class="is-ctb"><h3>${esc(r.name)}</h3><span class="grow"></span>${delBtn(edit, 'ismProDel', () => { d.prompts.splice(d.prompts.indexOf(r), 1); render(); })}</div>${IS.tabBar(T.map(k => [k, k]), tab, k => { U().proTab = k; render(); }, 'ismProTabs')}${edit && e ? `<ui5-message-strip design="Critical" hide-close-button>${e}</ui5-message-strip>` : ''}${tab === 'Details' ? `<div class="if-form">${F.set(d, r, 'name', 'Name', x({ req: true, id: 'ismP1-name', on: relabel, err: nameErrOf(d.prompts, r) }))}${F.set(d, r, 'title', 'Title', x({ id: 'ismP1-title' }))}${F.row('Description', edit ? `<ui5-textarea rows="3" value="${esc(r.desc || '')}" data-inp="${cb(el => { r.desc = el.value; })}"></ui5-textarea>` : F.ro(r.desc))}</div>` : tab === 'Arguments' ? argTable(r, edit, render) : msgTable(r, edit, render)}`; };
    return split('pro', 'Prompts', d.prompts, r => `<b>${esc(r.name)}</b><span class="small muted">${esc(r.title || r.desc || '')}</span>`, addB, det, edit ? 'No prompts yet. Choose Add.' : 'No prompts');
  }
  function configTab(p, a, d, edit) {
    const C = [['Source', 'Source'], ['Tools', `Tools (${d.tools.length})`], ['Resources', `Resources (${d.resources.length})`], ['Prompts', `Prompts (${d.prompts.length})`]]; const cur = C.some(c => c[0] === U().cfgTab) ? U().cfgTab : 'Tools';
    return `<div class="is-card ism-cfg">${IS.tabBar(C, cur, k => { U().cfgTab = k; render(); }, 'ismCfgTabs')}${{ Source: () => sourceTab(p, a, d, edit), Tools: () => toolsTab(a, d, edit), Resources: () => resourcesTab(a, d, edit), Prompts: () => promptsTab(a, d, edit) }[cur]()}</div>`;
  }

  /* ---------- the page ---------- */
  const TIP = { MCPServer: 'An <b>MCP server</b> on the Integration Cell turns operations of an API, an HTTP endpoint, an SAP system or another MCP server into tools for agents. Every call runs through its policies: authentication, authorization, then your own limits.', API: 'An <b>API artifact</b> puts a back end behind the Integration Cell. Every call runs through its policies and integration steps before it reaches the target. An MCP server can use a deployed API as its source.' };
  function page(p, a) {
    if (U().mcpFor !== a.id) M.openArt(a); const edit = editing(a); if (edit && !U().artN) U().artN = { name: a.name, desc: a.desc || '' }; const d = work(a); if (!isMcp(a) && U().apiView === 'spec' && d.source !== 'reusable') return M.specPage(p, a, d, edit, header(p, a));
    const tab = tabOf(a); const bar = IS.tabBar(tabsOf(a).map(t => [t, t]), tab, t => { M.setTab(a, t); render(); }, 'ismTabs'); const v = tab === 'Policies' ? M.polView(p, a, d, edit) : null;
    if (v) return { title: a.name, cls: 'is-if', html: `<div class="is-page if-page ism-pp">${header(p, a)}${bar}${v.html}</div>`, after: v.after };
    const body = tab === 'Overview' ? overview(p, a, d, edit) : tab === 'MCP Configuration' ? configTab(p, a, d, edit) : tab === 'Target EndPoint' ? M.targetTab(p, a, d, edit) : M.apiResTab(p, a, d, edit);
    return { title: a.name, html: `<div class="is-page">${header(p, a)}${bar}${tab === 'Overview' ? `<div class="ism-tip">${learn(TIP[a.type], 'docs')}</div>` : ''}${body}</div>`, after: () => { ['tool', 'res', 'pro'].forEach(wireQ); const g = $('#ismAttrView'); if (g) g.addEventListener('selection-change', e => { U().attrView = e.detail.selectedItems[0].dataset.k; render(); }); const det = $('.ism-def'); if (det) det.addEventListener('toggle', () => { U().defOpen = det.open; }); const box = $('#ismAuthBox'); if (box && edit) M.wireAuth(box, M.destOf(d.rtDest || d.dest), render); if (M.wireSpec) M.wireSpec(p, a, d, edit); } };
  }
  IS.artPages = IS.artPages || {}; IS.artPages.API = page; IS.artPages.MCPServer = page;
})();
