/* API client in the style of Bruno, the open-source API client SAP's AI Core tutorials use ("API (Bruno Client)"):
   collections of requests in folders, environments with variables ({{ai_api_url}}), Auth (bearer, basic), Body (JSON, form URL
   encoded, text), Headers, Params, Vars, Script (pre-request and post-response, with bru.setEnvVar, res.getStatus(), res.body),
   Assert and Tests, and a response pane (Response, Headers, Timeline, Tests). It imports Bruno collection JSON files such as
   the Bruno_config.json of SAP's tutorial "Grounding in SAP AI Core". Requests go to MyBTP's SAP AI Core (aic-api.js): the token
   URL of an AI Core service key and its AI_API_URL. Collections and environments are kept in S.apic. */
'use strict';
(function () {
  const H = p => '#/api-client' + (p ? '/' + p : '');
  const U = { tab: 'body', rtab: 'response', resp: {}, wait: {}, open: {}, q: '' };
  const A = () => { S.apic = S.apic || { cols: [], cur: null, runtime: {} }; return S.apic; };
  const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'];
  const MCOL = { GET: 'g', POST: 'p', PUT: 'u', PATCH: 'u', DELETE: 'd', OPTIONS: 'o', HEAD: 'o' };
  const J2 = o => JSON.stringify(o, null, 2);

  /* ---------- the collection tree: Bruno's JSON (items of type folder / http) ---------- */
  const walk = (items, f, path = []) => (items || []).forEach((it, i) => { f(it, path.concat(i)); if (it.type === 'folder') walk(it.items, f, path.concat(i)); });
  const col = id => A().cols.find(c => c.uid === id);
  const itemAt = (c, path) => path.reduce((l, i, n) => n === path.length - 1 ? l[i] : l[i].items, c.items);
  const findItem = uidv => { for (const c of A().cols) { let hit = null; walk(c.items, (it, path) => { if (it.uid === uidv) hit = { c, it, path }; }); if (hit) return hit; } return null; };
  const listOf = (c, path) => path.length ? itemAt(c, path.slice(0, -1)).items : c.items; // the array that holds the item at path
  const blankReq = name => ({ uid: uid('r'), type: 'http', name, seq: 1, request: { url: '', method: 'GET', headers: [], params: [], body: { mode: 'none', json: '', formUrlEncoded: [], text: '' }, script: {}, vars: {}, assertions: [], tests: '', docs: '', auth: { mode: 'inherit' } } });
  function normalize(items) { walk(items, it => { it.uid = it.uid || uid('r'); if (it.type === 'folder') { it.items = it.items || []; if (it.root) { it.vars = it.vars || ((it.root.request || {}).vars || {}).req || []; delete it.root; } } else { const r = it.request = it.request || {}; r.headers = r.headers || []; r.params = r.params || []; r.body = Object.assign({ mode: 'none', json: '', formUrlEncoded: [], text: '' }, r.body || {}); r.script = r.script || {}; r.vars = r.vars || {}; r.assertions = r.assertions || []; r.auth = r.auth || { mode: 'none' }; } }); return items; }
  function importCol(json, file) {
    let d; try { d = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return toast('This is not a JSON file'); }
    if (!d || !Array.isArray(d.items)) return toast(d && d.info && d.info.schema ? 'This looks like a Postman collection. MyBTP imports Bruno collections (JSON with "items").' : 'Not a Bruno collection: the file has no "items"');
    const c = { uid: uid('c'), name: d.name || (file || 'collection').replace(/\.json$/, ''), items: normalize(d.items), envs: (d.environments || []).map(e => ({ uid: uid('e'), name: e.name, variables: (e.variables || []).map(v => ({ name: v.name, value: v.value ?? '', enabled: v.enabled !== false, secret: !!v.secret })) })), env: null, vars: [] };
    A().cols.push(c); U.open[c.uid] = true; save();
    if (window.PR) PR.emit('apic-import', { name: c.name, requests: count(c), envs: c.envs.length });
    toast(`Collection ${c.name} imported: ${count(c)} requests`); render();
  }
  // a Bruno collection folder (classic .bru or OpenCollection .yml), as files with their relative paths
  function openDir(files, el) {
    const keep = files.filter(f => !/node_modules\/|\.git\//.test(f.webkitRelativePath || '') && f.size < 20 * 1024 * 1024);
    const txt = f => /\.(bru|ya?ml|json)$/i.test(f.name); // other files (parquet, xlsx, csv...) can be @file(...) parts of multipart requests
    Promise.all(keep.map(f => txt(f) ? f.text().then(text => ({ path: f.webkitRelativePath || f.name, text })) : new Promise(res => { const rd = new FileReader(); rd.onload = () => res({ path: f.webkitRelativePath || f.name, b64: String(rd.result).replace(/^data:[^,]*,/, ''), size: f.size, type: f.type }); rd.readAsDataURL(f); })))
      .then(list => { if (el) el.value = ''; openFiles(list); });
  }
  function openFiles(list) {
    let d; try { d = window.APIC_BRU.fromFiles(list); } catch (e) { return toast('Could not read this folder: ' + e.message); }
    if (!d || !d.items || !d.items.length) return toast('No Bruno collection found: the folder needs bruno.json or opencollection.yml and request files');
    importCol(d, d.name);
  }
  const count = c => { let n = 0; walk(c.items, it => { if (it.type === 'http') n++; }); return n; };
  AIC_SAMPLE_COL(); // defines window.APIC_SAMPLE

  /* ---------- variables and interpolation ---------- */
  const envOf = c => c && c.envs.find(e => e.uid === c.env);
  // the folders around a request, the outer one first
  const foldersOf = (c, it) => { let out = []; walk(c.items, (x, path) => { if (x === it) out = path.slice(0, -1).map((_, i) => itemAt(c, path.slice(0, i + 1))); }); return out; };
  // like Bruno: runtime variables win over the ones of the request, the folders (the inner one first), the environment and the collection
  function vars(c, it) {
    const v = {}; const add = l => (l || []).forEach(x => { if (x.enabled !== false && x.name) v[x.name] = x.value; });
    add(c.vars); const e = envOf(c); if (e) add(e.variables); if (it) { foldersOf(c, it).forEach(f => add(f.vars)); add((it.request.vars || {}).req); }
    return Object.assign(v, (A().runtime || {})[c.uid] || {});
  }
  const interp1 = (s, v) => String(s ?? '').replace(/\{\{\s*([\w.$-]+)\s*\}\}/g, (m, k) => v[k] != null ? v[k] : m);
  const interp = (s, v) => interp1(interp1(s, v), v); // a variable may hold another one, e.g. {{ai_api_url}}/v2/inference/...

  /* ---------- scripts: a small bru / req / res API, chai-like expect, test() ---------- */
  function expect(val) {
    const fail = m => { throw new Error(m); }; const self = {};
    const api = {
      equal: x => val === x || fail(`expected ${JSON.stringify(val)} to equal ${JSON.stringify(x)}`), eql: x => JSON.stringify(val) === JSON.stringify(x) || fail(`expected ${JSON.stringify(val)} to deeply equal ${JSON.stringify(x)}`),
      property: (k, x) => (val != null && k in Object(val) && (x === undefined || val[k] === x)) || fail(`expected object to have property ${k}`), a: t => (t === 'array' ? Array.isArray(val) : typeof val === t) || fail(`expected ${JSON.stringify(val)} to be a ${t}`),
      include: x => (String(Array.isArray(val) ? '' : val).includes(x) || (Array.isArray(val) && val.includes(x))) || fail(`expected ${JSON.stringify(val)} to include ${JSON.stringify(x)}`),
      above: x => val > x || fail(`expected ${val} to be above ${x}`), below: x => val < x || fail(`expected ${val} to be below ${x}`), lengthOf: n => (val || []).length === n || fail(`expected length ${n}`),
    };
    Object.assign(self, api); self.an = self.a; self.contain = self.include;
    ['to', 'be', 'been', 'is', 'that', 'which', 'and', 'has', 'have', 'with', 'deep', 'not'].forEach(w => Object.defineProperty(self, w, { get: () => self }));
    Object.defineProperty(self, 'ok', { get: () => (!!val || fail(`expected ${JSON.stringify(val)} to be truthy`)) });
    Object.defineProperty(self, 'true', { get: () => (val === true || fail(`expected ${val} to be true`)) });
    return self;
  }
  function runScript(code, ctx) {
    if (!String(code || '').trim()) return { logs: [] };
    const logs = []; const con = { log: (...a) => logs.push(a.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')) }; con.error = con.log; con.info = con.log; con.warn = con.log;
    try {
      // the script sees bru, req, res, test, expect and console; browser globals are shadowed
      // eslint-disable-next-line no-new-func
      const f = new Function('bru', 'req', 'res', 'test', 'expect', 'console', 'window', 'document', 'localStorage', 'fetch', 'XMLHttpRequest', 'S', 'globalThis', `"use strict";\n${code}`);
      f(ctx.bru, ctx.req, ctx.res, ctx.test, expect, con, undefined, undefined, undefined, undefined, undefined, undefined, undefined);
    } catch (e) { logs.push('Error: ' + e.message); return { logs, error: e.message }; }
    return { logs };
  }

  /* ---------- send ---------- */
  // Auth mode OAuth 2.0 (client credentials), as in Bruno: Get Access Token stores the token, requests send it as bearer
  function oauthTab(c, r, a, it) {
    const o = a.oauth2 = a.oauth2 || {}; const v = vars(c, it); const f = (k, l, ph) => `<div class="ap-row"><label>${l}</label><input class="mono" data-o2="${k}" value="${esc(o[k] || '')}" placeholder="${esc(ph || '')}" data-inp="${cb(el => { o[k] = el.value; save(); })}"></div>`;
    const getTok = () => { const url = interp(o.accessTokenUrl || '', v); const resp = AIC.request({ method: 'POST', url: /^https?:/.test(url) ? url : 'https://' + url, headers: { Authorization: 'Basic ' + btoa(`${interp(o.clientId || '', v)}:${interp(o.clientSecret || '', v)}`), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials', via: 'api-client' });
      if (resp.status === 200 && resp.body && resp.body.access_token) { o.token = resp.body.access_token; o.got = Date.now(); save(); if (window.PR) PR.emit('apic-oauth', { url, ok: true }); toast('Access token fetched'); } else { o.token = ''; save(); if (window.PR) PR.emit('apic-oauth', { url, ok: false }); toast(`Token request failed: ${resp.status || ''} ${resp.error || (resp.body && (resp.body.error_description || resp.body.error)) || ''}`); }
      render(); };
    return `<div class="ap-row"><label>Grant Type</label><select disabled><option>Client Credentials</option></select></div>${f('accessTokenUrl', 'Access Token URL', 'https://<subdomain>.authentication.eu10.hana.ondemand.com/oauth/token')}${f('clientId', 'Client ID')}${f('clientSecret', 'Client Secret')}
      <div class="ap-row"><ui5-button id="apGetTok" design="Emphasized" data-cb="${cb(getTok)}">Get Access Token</ui5-button></div>${o.token ? `<div class="ap-row"><label>Access Token</label><span class="mono small" id="apTokVal" style="word-break:break-all">${esc(o.token.slice(0, 60))}…</span></div>` : '<p class="muted small">No token yet.</p>'}`;
  }
  function send(c, it) {
    const r = it.request; const v = vars(c, it); const tl = []; const results = [];
    const runtime = (A().runtime = A().runtime || {})[c.uid] = (A().runtime[c.uid] || {});
    const setEnv = (k, val) => { const e = envOf(c); if (!e) { runtime[k] = val; return; } const x = e.variables.find(y => y.name === k); if (x) x.value = String(val); else e.variables.push({ name: k, value: String(val), enabled: true, secret: false }); v[k] = val; };
    const bru = { getEnvVar: k => { const e = envOf(c); const x = e && e.variables.find(y => y.name === k); return x ? x.value : undefined; }, setEnvVar: setEnv, getVar: k => runtime[k], setVar: (k, val) => { runtime[k] = val; v[k] = val; }, interpolate: s => interp(s, v), getEnvName: () => (envOf(c) || {}).name, getCollectionVar: k => ((c.vars || []).find(x => x.name === k) || {}).value, getFolderVar: k => (foldersOf(c, it).flatMap(f => f.vars || []).filter(x => x.name === k && x.enabled !== false).pop() || {}).value };
    // the request as sent
    const q = { method: r.method, url: r.url, headers: {}, body: undefined };
    const reqApi = { getUrl: () => q.url, setUrl: u => { q.url = u; }, getMethod: () => q.method, setMethod: m => { q.method = m; }, getHeader: k => q.headers[k], setHeader: (k, val) => { q.headers[k] = val; }, getHeaders: () => q.headers, getBody: () => q.body, setBody: b => { q.body = b; } };
    const test = (name, fn) => { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, err: e.message }); } };
    const pre = runScript(r.script && r.script.req, { bru, req: reqApi, res: undefined, test });
    // build
    let url = interp(q.url, v); const ps = (r.params || []).filter(p => p.enabled !== false && p.type !== 'path');
    if (ps.length && !url.includes('?')) url += '?' + ps.map(p => `${encodeURIComponent(interp(p.name, v))}=${encodeURIComponent(interp(p.value, v))}`).join('&');
    (r.headers || []).filter(x => x.enabled !== false && x.name).forEach(x => { q.headers[interp(x.name, v)] = interp(x.value, v); });
    let auth = r.auth || { mode: 'none' }; if (auth.mode === 'inherit') auth = c.auth || { mode: 'none' };
    if (auth.mode === 'bearer') q.headers.Authorization = 'Bearer ' + interp((auth.bearer || {}).token, v);
    if (auth.mode === 'basic') q.headers.Authorization = 'Basic ' + btoa(`${interp((auth.basic || {}).username, v)}:${interp((auth.basic || {}).password, v)}`);
    if (auth.mode === 'oauth2' && (auth.oauth2 || {}).token) q.headers.Authorization = 'Bearer ' + auth.oauth2.token;
    const b = r.body || {};
    if (b.mode === 'json') { q.body = stripJsonComments(interp(b.json, v)); if (!Object.keys(q.headers).some(k => k.toLowerCase() === 'content-type')) q.headers['Content-Type'] = 'application/json'; }
    if (b.mode === 'formUrlEncoded') { q.body = (b.formUrlEncoded || []).filter(x => x.enabled !== false).map(x => `${encodeURIComponent(interp(x.name, v))}=${encodeURIComponent(interp(x.value, v))}`).join('&'); if (!Object.keys(q.headers).some(k => k.toLowerCase() === 'content-type')) q.headers['Content-Type'] = 'application/x-www-form-urlencoded'; }
    if (b.mode === 'text') q.body = interp(b.text, v);
    if (b.mode === 'multipartForm') { q.body = { __multipart: (b.multipartForm || []).filter(x => x.enabled !== false && x.name).map(x => x.type === 'file' ? { name: interp(x.name, v), file: { name: x.fileName || String(x.value || '').replace(/^@file\((.*)\)$/, '$1').split('/').pop(), type: x.contentType || '', b64: x.b64 || '' } } : { name: interp(x.name, v), value: interp(x.value, v) }) };
      const miss = q.body.__multipart.find(x => x.file && !x.file.b64); if (miss) { toast(`Part ${miss.name}: select the file ${miss.file.name} first`); }
      const ct = Object.keys(q.headers).find(k => k.toLowerCase() === 'content-type'); q.headers[ct || 'Content-Type'] = 'multipart/form-data; boundary=--------------------------' + String(Date.now()).slice(-12) + '0815'; }
    if (b.mode === 'file') { const fl = (b.file || []).find(x => x.selected !== false); if (fl) { q.body = fl.text || ''; if (!Object.keys(q.headers).some(k => k.toLowerCase() === 'content-type')) q.headers['Content-Type'] = fl.contentType || 'application/octet-stream'; } }
    const left = (url + J2(q.headers) + (q.body && q.body.__multipart ? J2(q.body.__multipart.map(x => x.value || '')) : (q.body || ''))).match(/\{\{\s*[\w.$-]+\s*\}\}/g);
    tl.push({ k: 'req', t: `${q.method} ${url}`, h: q.headers, b: q.body });
    const done = resp => answered(c, it, { q, url, v, tl, results, pre, bru, reqApi, test }, resp);
    if (!/^https?:\/\//.test(url)) return done({ status: 0, error: left ? `Invalid URL: ${url}. These variables have no value: ${[...new Set(left)].join(', ')}. Select an environment or set them.` : `Invalid URL: ${url}`, headers: {}, ms: 0 });
    const resp = AIC.request({ method: q.method, url, headers: q.headers, body: q.body, via: 'api-client' }); if (!resp || !resp.then) return done(resp);
    // some services answer later (a file is read, a request goes through a gateway)
    U.wait[it.uid] = true; render(); return resp.then(done, e => done({ status: 0, error: e.message, headers: {}, ms: 0 }));
  }
  // the answer of a request: scripts, assertions and tests, then the response pane
  function answered(c, it, { q, url, v, tl, results, pre, bru, reqApi, test }, resp) {
    const r = it.request; delete U.wait[it.uid];
    const body = resp.body; const status = resp.status;
    const resApi = { status, body, headers: resp.headers, getStatus: () => status, getBody: () => body, getHeader: k => (resp.headers || {})[String(k).toLowerCase()], getHeaders: () => resp.headers, getResponseTime: () => resp.ms, responseTime: resp.ms };
    const post = runScript(r.script && r.script.res, { bru, req: reqApi, res: resApi, test });
    // assertions: "res.status eq 200", "res.body.access_token isDefined"
    (r.assertions || []).filter(a => a.enabled !== false && a.name).forEach(a => { const got = String(a.name).replace(/^res\./, '').split('.').reduce((o, k) => o == null ? o : k === 'status' && o === resApi ? status : o[k], { status, body, headers: resp.headers });
      const [op, ...rest] = String(a.value || '').trim().split(/\s+/); const want = interp(rest.join(' '), v); const num = x => isNaN(+x) ? x : +x;
      const ok = { eq: got == num(want), neq: got != num(want), gt: got > +want, gte: got >= +want, lt: got < +want, lte: got <= +want, isDefined: got !== undefined, isUndefined: got === undefined, isNull: got === null, isEmpty: got == null || got === '' || (typeof got === 'object' && !Object.keys(got).length), isNotEmpty: !(got == null || got === ''), contains: String(JSON.stringify(got)).includes(want), isString: typeof got === 'string', isNumber: typeof got === 'number', isTruthy: !!got }[op]; // eslint-disable-line eqeqeq
      results.push({ name: `assert: ${a.name} ${a.value}`, ok: !!ok, err: ok ? '' : `got ${JSON.stringify(got)}` }); });
    const tst = runScript(r.tests, { bru, req: reqApi, res: resApi, test });
    tl.push({ k: 'res', t: status ? `${status} ${STXT[status] || ''}` : 'Error', h: resp.headers, b: resp.error || body });
    U.resp[it.uid] = { status, body, headers: resp.headers, ms: resp.ms, error: resp.error, size: typeof body === 'string' || isBin(body) ? body.length : JSON.stringify(body || '').length, tl, results, logs: [...pre.logs, ...post.logs, ...tst.logs], at: Date.now() };
    save();
    if (window.PR) PR.emit('apic-send', { col: c.name, name: it.name, method: q.method, url, status, rg: q.headers['AI-Resource-Group'] || q.headers['ai-resource-group'] || '', body: (q.body && q.body.__multipart ? JSON.stringify(q.body.__multipart.map(x => x.file ? { name: x.name, file: x.file.name } : x)) : String(q.body || '')).slice(0, 3000), out: isBin(body) ? '' : typeof body === 'object' ? JSON.stringify(body).slice(0, 3000) : String(body || '').slice(0, 1000), env: (envOf(c) || {}).name || '' });
    render();
  }
  const STXT = { 200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 412: 'Precondition Failed', 413: 'Payload Too Large', 415: 'Unsupported Media Type', 422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' };
  // a file in the answer (PDF, picture, ZIP file)
  const isBin = b => b instanceof Uint8Array;
  const mimeOf = resp => String((resp.headers || {})['content-type'] || 'application/octet-stream').split(';')[0];
  const sizeOf = n => n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB';
  function saveFile(resp) {
    const type = mimeOf(resp); const name = (/filename="?([^";]+)/.exec((resp.headers || {})['content-disposition'] || '') || [])[1] || 'response.' + ({ 'application/json': 'json', 'application/pdf': 'pdf', 'image/png': 'png', 'application/zip': 'zip', 'text/html': 'html', 'text/csv': 'csv' }[type] || 'txt');
    DAI.download(name, isBin(resp.body) ? new Blob([resp.body], { type }) : typeof resp.body === 'string' ? resp.body : J2(resp.body), type);
  }
  function fileView(resp) {
    const type = mimeOf(resp); if (/^image\//.test(type) && !resp.src) resp.src = URL.createObjectURL(new Blob([resp.body], { type }));
    return `<div class="ap-bin">${resp.src ? `<img src="${resp.src}" alt="The picture in the response">` : `<ui5-icon name="${/pdf/.test(type) ? 'pdf-attachment' : /zip/.test(type) ? 'attachment-zip-file' : 'document'}"></ui5-icon>`}<p>${esc(type)}, ${sizeOf(resp.body.length)}</p><ui5-button icon="download" id="apSaveBin" data-cb="${cb(() => saveFile(resp))}">Save to File</ui5-button></div>`;
  }

  /* ---------- environments dialog ---------- */
  function envDlg(c) {
    const { d, close } = dialogShell(`Environments of ${c.name}`, 'wide');
    let sel = c.env || (c.envs[0] || {}).uid;
    const draw = () => {
      const e = c.envs.find(x => x.uid === sel);
      d.innerHTML = `<div class="ap-envd"><aside>${c.envs.map(x => `<a class="${x.uid === sel ? 'on' : ''}" data-e="${x.uid}">${esc(x.name)}</a>`).join('') || '<p class="muted small">No environments yet.</p>'}<ui5-button id="apEnvNew" icon="add" design="Transparent">Create</ui5-button></aside>
        <section>${e ? `<div class="ap-envh"><ui5-input id="apEnvName" value="${esc(e.name)}"></ui5-input><span class="grow"></span><ui5-button id="apEnvKey" icon="key">Fill from a service key</ui5-button><ui5-button id="apEnvDel" design="Transparent" icon="delete" tooltip="Delete environment"></ui5-button></div>
          <table class="ap-kv"><thead><tr><th></th><th>Name</th><th>Value</th><th>Secret</th><th></th></tr></thead><tbody>${e.variables.map((x, i) => `<tr><td><input type="checkbox" class="ev-on" data-i="${i}" ${x.enabled !== false ? 'checked' : ''}></td><td><input class="ev-n mono" data-i="${i}" value="${esc(x.name)}"></td><td><input class="ev-v mono" data-i="${i}" type="${x.secret ? 'password' : 'text'}" value="${esc(x.value)}"></td><td><input type="checkbox" class="ev-s" data-i="${i}" ${x.secret ? 'checked' : ''}></td><td><a class="ev-x" data-i="${i}" title="Delete">✕</a></td></tr>`).join('')}</tbody></table>
          <ui5-button id="apEnvAdd" icon="add" design="Transparent">Add Variable</ui5-button>
          <p class="muted small">Use a variable as {{name}} in a URL, header, body or auth field. A post-response script can set one with bru.setEnvVar("access_token", res.body.access_token).</p>` : '<p class="muted">Create an environment for your SAP AI Core keys.</p>'}</section></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="apEnvSave">Save</ui5-button><ui5-button id="apEnvUse" ${e ? '' : 'disabled'}>Save and Activate</ui5-button><ui5-button design="Transparent" id="apEnvClose">Close</ui5-button></div>`;
      const keep = () => { if (!e) return; const n = $('#apEnvName', d); if (n) e.name = n.value.trim() || e.name; $$('.ev-n', d).forEach(i => { e.variables[+i.dataset.i].name = i.value.trim(); }); $$('.ev-v', d).forEach(i => { e.variables[+i.dataset.i].value = i.value; }); $$('.ev-on', d).forEach(i => { e.variables[+i.dataset.i].enabled = i.checked; }); $$('.ev-s', d).forEach(i => { e.variables[+i.dataset.i].secret = i.checked; }); e.variables = e.variables.filter(x => x.name || x.value); };
      $$('[data-e]', d).forEach(a => a.addEventListener('click', () => { keep(); sel = a.dataset.e; draw(); }));
      $('#apEnvNew', d).addEventListener('click', () => { keep(); const x = { uid: uid('e'), name: `env-${c.envs.length + 1}`, variables: [['ai_auth_url', ''], ['ai_api_url', ''], ['client_id', ''], ['client_secret', ''], ['resource_group', 'default'], ['access_token', '']].map(([n, v]) => ({ name: n, value: v, enabled: true, secret: n === 'client_secret' || n === 'access_token' })) }; c.envs.push(x); sel = x.uid; draw(); });
      const add = $('#apEnvAdd', d); if (add) add.addEventListener('click', () => { keep(); e.variables.push({ name: '', value: '', enabled: true, secret: false }); draw(); });
      $$('.ev-x', d).forEach(a => a.addEventListener('click', () => { keep(); e.variables.splice(+a.dataset.i, 1); draw(); }));
      $$('.ev-s', d).forEach(i => i.addEventListener('change', () => { keep(); draw(); }));
      const del = $('#apEnvDel', d); if (del) del.addEventListener('click', () => { c.envs = c.envs.filter(x => x !== e); if (c.env === e.uid) c.env = null; sel = (c.envs[0] || {}).uid; save(); draw(); });
      const key = $('#apEnvKey', d); if (key) key.addEventListener('click', () => { keep(); keyPick(k => { const set = (n, v) => { const x = e.variables.find(y => y.name === n); if (x) x.value = v; else e.variables.push({ name: n, value: v, enabled: true, secret: /secret|token/.test(n) }); };
        const urls = []; walk(c.items, it => { if (it.request) urls.push(it.request.url || ''); }); const v2 = urls.some(u => /\{\{\s*(ai_api_url|AI_API)\s*\}\}\/(admin|lm|observability|inference)\b/.test(u)); /* SAP's observability collection: {{ai_api_url}} already ends with /v2 */
        const used = n => urls.some(u => u.includes('{{' + n + '}}'));
        const has = n => e.variables.some(y => y.name === n); const upper = (has('AI_API_URL') || has('baseUrl')) && !has('ai_api_url'); const camel = has('baseUrl'); const snake = has('clientid') || has('auth_url'); /* SAP's TabularAI collection: clientid, clientsecret, auth_url, ai_api_url */ /* SAP's RPT-1 collection: baseUrl, authUrl (with /oauth/token), clientId, clientSecret, resourceGroup */
        if (camel) { set('baseUrl', k.j.serviceurls.AI_API_URL); set('authUrl', k.j.url + '/oauth/token'); set('clientId', k.j.clientid); set('clientSecret', k.j.clientsecret); } /* SAP's batch collection names its variables in upper case only */
        if (snake) { set('clientid', k.j.clientid); set('clientsecret', k.j.clientsecret); set('auth_url', k.j.url); set('ai_api_url', k.j.serviceurls.AI_API_URL + (v2 ? '/v2' : '')); } else if (!upper) { set('ai_auth_url', k.j.url); set('ai_api_url', k.j.serviceurls.AI_API_URL + (v2 ? '/v2' : '')); set('client_id', k.j.clientid); set('client_secret', k.j.clientsecret); } /* SAP's collections also use upper-case names */ [['AI_API_URL', k.j.serviceurls.AI_API_URL], ['AUTH_URL', k.j.url], ['AI_AUTH_URL', k.j.url], ['CLIENT_ID', k.j.clientid], ['CLIENT_SECRET', k.j.clientsecret]].forEach(([n, v]) => { if (has(n) || (upper && used(n))) set(n, v); }); /* its requests use {{AI_AUTH_URL}}, which its environment lacks (it has AUTH_URL) */ const ph = n => { const x = e.variables.find(y => y.name === n); return x && /^\s*(<[^>]*>)?\s*$/.test(x.value || ''); }; /* empty or a <placeholder> */ if (!upper && (snake ? (has('resource_group') && ph('resource_group')) || (!has('resource_group') && used('resource_group')) : (!has('resource_group') || ph('resource_group')))) set('resource_group', 'default'); if (ph('RESOURCE_GROUP')) set('RESOURCE_GROUP', 'default'); if (ph('resourceGroup')) set('resourceGroup', 'default'); /* the same collection also writes {{AI_API}} and {{resource-group}}: they are added when the requests use them and the environment lacks them */
        if (used('AI_API') && !has('AI_API')) set('AI_API', '{{ai_api_url}}'); if (used('resource-group') && !has('resource-group')) set('resource-group', '{{resource_group}}');
        const rg = (e.variables.find(y => y.name === 'resource_group' || y.name === 'RESOURCE_GROUP' || y.name === 'resourceGroup') || {}).value || 'default'; const ai = S.ai || { deployments: [], configs: [] };
        const od = ai.deployments.find(x => x.rg === rg && x.status === 'RUNNING' && ((ai.configs.find(c2 => c2.id === x.config) || {}).scenario === 'orchestration'));
        if (od && !upper && !snake) set('orchestration_service_url', `${k.j.serviceurls.AI_API_URL}/v2/inference/deployments/${od.id}`); else if (e.variables.some(y => y.name === 'orchestration_service_url')) set('orchestration_service_url', '');
        if (e.variables.some(y => y.name === 'deployment_url_gpt4o')) { const g4 = ai.deployments.find(x => x.rg === 'default' && x.status === 'RUNNING' && ((ai.configs.find(c2 => c2.id === x.config) || {}).params || {}).modelName === 'gpt-4o'); if (g4) set('deployment_url_gpt4o', `${k.j.serviceurls.AI_API_URL}/v2/inference/deployments/${g4.id}`); }
        if (e.variables.some(y => y.name === 'deployment_url_ollama')) { const ol = ai.deployments.find(x => x.rg === 'default' && x.status === 'RUNNING' && (ai.configs.find(c2 => c2.id === x.config) || {}).executable === 'ollama'); if (ol) set('deployment_url_ollama', `${k.j.serviceurls.AI_API_URL}/v2/inference/deployments/${ol.id}`); }
        if (ph('deployment_url')) { const d0 = ai.deployments.find(x => x.rg === 'default' && x.status === 'RUNNING' && ((ai.configs.find(c2 => c2.id === x.config) || {}).scenario === 'orchestration')); if (d0) set('deployment_url', `${k.j.serviceurls.AI_API_URL}/v2/inference/deployments/${d0.id}`); }
        draw(); toast(`Filled from ${k.key.name} (${k.sa.name})${od ? ` · orchestration deployment ${od.id} of ${rg}` : ` · no running orchestration deployment in ${rg}`}`); }); });
      $('#apEnvSave', d).addEventListener('click', () => { keep(); save(); toast('Environment saved'); draw(); });
      $('#apEnvUse', d).addEventListener('click', () => { keep(); c.env = sel; save(); close(); render(); if (window.PR) PR.emit('apic-env', { col: c.name, env: (envOf(c) || {}).name, vars: Object.fromEntries((envOf(c) || { variables: [] }).variables.map(x => [x.name, x.value])) }); toast('Environment activated'); });
      $('#apEnvClose', d).addEventListener('click', () => { keep(); save(); close(); render(); });
    };
    draw();
  }
  function keyPick(fn) {
    const ks = AIC.keys();
    if (!ks.length) return infoDlg('No SAP AI Core service key', '<p>Create a service key for an SAP AI Core instance first: BTP Cockpit › your subaccount › Instances and Subscriptions › the SAP AI Core instance › <b>Create Service Key</b>.</p>', 'sm');
    form({ title: 'Fill from a Service Key', size: 'sm', fields: [{ name: 'k', label: 'SAP AI Core service key', type: 'select', req: true, value: String(Math.max(0, ks.findIndex(k => k.key.name === ((window.PR && PR.L.aicoreKey) || 'aicore-practice-key')))), options: ks.map((k, i) => ({ v: String(i), l: `${k.key.name} · ${k.inst.name} · ${k.sa.name}` })) }], submit: 'Fill', onSubmit: v => fn(ks[+v.k]) });
  }

  /* ---------- code generation ---------- */
  function genCode(c, it) {
    const r = it.request; const v = vars(c, it); const url = interp(r.url, v); const hs = (r.headers || []).filter(x => x.enabled !== false).map(x => [interp(x.name, v), interp(x.value, v)]);
    const auth = r.auth && r.auth.mode === 'bearer' ? [['Authorization', 'Bearer ' + interp(r.auth.bearer.token, v)]] : []; const all = auth.concat(hs);
    const body = r.body.mode === 'json' ? interp(r.body.json, v) : r.body.mode === 'formUrlEncoded' ? r.body.formUrlEncoded.filter(x => x.enabled !== false).map(x => `${x.name}=${interp(x.value, v)}`).join('&') : '';
    const curl = `curl -X ${r.method} '${url}'${all.map(([k, x]) => ` \\\n  -H '${k}: ${x}'`).join('')}${body ? ` \\\n  -d '${body.replace(/'/g, "'\\''")}'` : ''}`;
    const py = `import requests\n\nresp = requests.request(\n    "${r.method}",\n    "${url}",\n    headers=${JSON.stringify(Object.fromEntries(all), null, 4).replace(/\n/g, '\n    ')},${body ? `\n    data=${JSON.stringify(body)},` : ''}\n)\nprint(resp.status_code)\nprint(resp.text)`;
    infoDlg(`Generate Code: ${it.name}`, `<h4>curl</h4><pre class="ap-pre">${esc(curl)}</pre><h4>Python (requests)</h4><pre class="ap-pre">${esc(py)}</pre>`, 'wide');
  }

  /* ---------- the page ---------- */
  function sidebar() {
    const a = A(); const cur = a.cur;
    const node = (c, it, path, depth) => {
      if (it.type === 'folder') { const k = c.uid + ':' + it.uid; const open = !!U.open[k];
        return `<div class="ap-n ap-f" style="padding-left:${depth * 14 + 8}px" data-cb="${cb(() => { U.open[k] = !open; render(); })}"><ui5-icon name="${open ? 'slim-arrow-down' : 'slim-arrow-right'}"></ui5-icon><ui5-icon name="folder-blank"></ui5-icon><span>${esc(it.name)}</span><a class="ap-more" data-cb="${cb((el, e) => { e.stopPropagation(); menu(el, c, it, path); })}">⋯</a></div>${open ? it.items.map((x, i) => node(c, x, path.concat(i), depth + 1)).join('') : ''}`; }
      const m = (it.request.method || 'GET').toUpperCase();
      return `<div class="ap-n ap-r ${cur === it.uid ? 'on' : ''}" style="padding-left:${depth * 14 + 26}px" data-req="${esc(it.name)}" data-cb="${cb(() => { a.cur = it.uid; save(); render(); })}"><span class="ap-m ap-m-${MCOL[m] || 'o'}">${m === 'DELETE' ? 'DEL' : m}</span><span>${esc(it.name)}</span><a class="ap-more" data-cb="${cb((el, e) => { e.stopPropagation(); menu(el, c, it, path); })}">⋯</a></div>`;
    };
    return `<aside class="ap-side"><div class="ap-sh"><b>Collections</b><span class="grow"></span><ui5-button id="apColMenu" design="Transparent" icon="overflow" tooltip="Create or import" data-cb="${cb(el => showMenu(el, [
        { label: 'Create Collection', icon: 'add', fn: () => form({ title: 'Create Collection', size: 'sm', fields: [{ name: 'n', label: 'Name', req: true, value: 'my-collection' }], submit: 'Create', onSubmit: v => { const c = { uid: uid('c'), name: v.n.trim(), items: [], envs: [], env: null, vars: [] }; A().cols.push(c); U.open[c.uid] = true; save(); render(); } }) },
        { label: 'Import Collection', icon: 'upload', fn: () => $('#apImport').click() },
        { label: 'Open Collection (Bruno folder)', icon: 'open-folder', fn: () => $('#apOpenDir').click() },
        { label: "Open SAP's sample: Inference Observability", icon: 'inspection', fn: () => window.APIC_SAP_COLS && openFiles(APIC_SAP_COLS.observability) },
        { label: "Open SAP's sample: Batch Consumption", icon: 'batch-payments', fn: () => window.APIC_SAP_COLS && openFiles(APIC_SAP_COLS.batch) },
        { label: "Open SAP's sample: SAP RPT-1", icon: 'table-view', fn: () => window.APIC_SAP_COLS && openFiles(APIC_SAP_COLS.rpt) },
        { label: "Open SAP's sample: Tabular AI", icon: 'database', fn: () => window.APIC_SAP_COLS && openFiles(APIC_SAP_COLS.tabular) },
        { label: 'Add the MyBTP sample: SAP AI Core', icon: 'learning-assistant', fn: () => importCol(window.APIC_SAMPLE(), 'sap-ai-core-mybtp') }]))}"></ui5-button></div>
      <input type="file" id="apOpenDir" webkitdirectory multiple style="display:none" data-chg="${cb(el => openDir([...el.files], el))}">
      <input type="file" id="apImport" accept=".json,application/json" style="display:none" data-chg="${cb(el => { const f = el.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => importCol(rd.result, f.name); rd.readAsText(f); el.value = ''; })}">
      <div class="ap-tree">${a.cols.map(c => { const open = U.open[c.uid] !== false && (U.open[c.uid] || a.cols.length < 3);
        return `<div class="ap-n ap-c" data-col="${esc(c.name)}" data-cb="${cb(() => { U.open[c.uid] = !open; render(); })}"><ui5-icon name="${open ? 'slim-arrow-down' : 'slim-arrow-right'}"></ui5-icon><ui5-icon name="product"></ui5-icon><b>${esc(c.name)}</b><a class="ap-more" data-cb="${cb((el, e) => { e.stopPropagation(); menu(el, c, null, []); })}">⋯</a></div>${open ? c.items.map((x, i) => node(c, x, [i], 1)).join('') : ''}`; }).join('') || `<div class="ap-empty"><p>No collections yet.</p><ui5-button id="apImportBtn" icon="upload" data-cb="${cb(() => $('#apImport').click())}">Import Collection</ui5-button><ui5-button id="apSample" icon="learning-assistant" data-cb="${cb(() => importCol(window.APIC_SAMPLE(), 'sap-ai-core-mybtp'))}">Add the SAP AI Core sample</ui5-button>
        <p class="small muted">SAP's tutorials link a Bruno collection, for example <a href="https://raw.githubusercontent.com/sap-tutorials/Tutorials/master/tutorials/ai-core-orchestration-grounding/img/Bruno_config.json" target="_blank" rel="noopener">Bruno_config.json</a> of "Grounding in SAP AI Core". Download it and import it here.</p></div>`}</div></aside>`;
  }
  function menu(el, c, it, path) {
    const items = [];
    const addTo = list => [{ label: 'New Request', icon: 'add-document', fn: () => form({ title: 'New Request', size: 'sm', fields: [{ name: 'n', label: 'Request Name', req: true }, { name: 'm', label: 'Method', type: 'select', options: METHODS, value: 'GET' }, { name: 'u', label: 'URL', placeholder: '{{ai_api_url}}/v2/lm/scenarios' }], submit: 'Create', onSubmit: v => { const r = blankReq(v.n.trim()); r.request.method = v.m; r.request.url = v.u; r.request.auth = { mode: 'inherit' }; list.push(r); A().cur = r.uid; save(); render(); } }) },
      { label: 'New Folder', icon: 'folder-blank', fn: () => form({ title: 'New Folder', size: 'sm', fields: [{ name: 'n', label: 'Folder Name', req: true }], submit: 'Create', onSubmit: v => { list.push({ uid: uid('f'), type: 'folder', name: v.n.trim(), items: [] }); save(); render(); } }) }];
    if (!it) items.push(...addTo(c.items), { label: 'Environments…', icon: 'settings', fn: () => envDlg(c) }, { label: 'Collection Settings (Auth)', icon: 'locked', fn: () => colAuth(c) }, { label: 'Rename', icon: 'edit', fn: () => rename(c) }, { label: 'Export (Bruno JSON)', icon: 'download', fn: () => exportCol(c) }, { label: 'Remove', icon: 'delete', fn: () => confirmDlg('Remove Collection', `Remove <b>${esc(c.name)}</b> and its environments from the API client?`, () => { A().cols = A().cols.filter(x => x !== c); save(); render(); }, 'Remove', true) });
    else if (it.type === 'folder') items.push(...addTo(it.items), { label: 'Settings', icon: 'settings', fn: () => folderDlg(it) }, { label: 'Rename', icon: 'edit', fn: () => rename(it) }, { label: 'Delete', icon: 'delete', fn: () => { listOf(c, path).splice(path[path.length - 1], 1); save(); render(); } });
    else items.push({ label: 'Clone', icon: 'copy', fn: () => { const x = JSON.parse(JSON.stringify(it)); x.uid = uid('r'); x.name = it.name + ' copy'; listOf(c, path).splice(path[path.length - 1] + 1, 0, x); save(); render(); } }, { label: 'Generate Code', icon: 'source-code', fn: () => genCode(c, it) }, { label: 'Rename', icon: 'edit', fn: () => rename(it) }, { label: 'Delete', icon: 'delete', fn: () => { listOf(c, path).splice(path[path.length - 1], 1); save(); render(); } });
    showMenu(el, items);
  }
  const rename = x => form({ title: 'Rename', size: 'sm', fields: [{ name: 'n', label: 'Name', req: true, value: x.name }], submit: 'Rename', onSubmit: v => { x.name = v.n.trim(); save(); render(); } });
  // Folder Settings: the variables that all requests of a folder share
  function folderDlg(f) {
    const rows = JSON.parse(JSON.stringify(f.vars || [])); const { d, close } = dialogShell(`Folder Settings: ${f.name}`, 'wide');
    const draw = () => { d.innerHTML = `<div class="dlg-content" id="apFolder">${IS.tabBar([['vars', `Vars (${rows.filter(x => x.name).length})`]], 'vars', () => {}, 'apFolderTabs')}<h4>Pre Request</h4>${kvTable(rows, 'fv')}<p class="muted small">Every request in this folder can use them, for example {{${esc((rows[0] || {}).name || 'name')}}}. They win over variables of the environment; a variable of the request itself wins over them.</p></div>
      <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="apFolderSave">Save</ui5-button><ui5-button design="Transparent" id="apFolderNo">Cancel</ui5-button></div>`;
      let n = rows.length; bindKv(d, 'fv', rows, () => { if (rows.length !== n) { n = rows.length; draw(); } }); $('#apFolderNo', d).addEventListener('click', close);
      $('#apFolderSave', d).addEventListener('click', () => { f.vars = rows.filter(x => x.name.trim()).map(x => Object.assign(x, { name: x.name.trim() })); save(); close(); render(); if (window.PR) PR.emit('apic-folder', { name: f.name, vars: Object.fromEntries(f.vars.map(x => [x.name, x.value])) }); toast('Folder settings saved'); }); };
    draw();
  }
  const colAuth = c => form({ title: `Auth of ${c.name}`, size: 'sm', intro: 'Requests with Auth mode "inherit" use this.', fields: [{ name: 'mode', label: 'Mode', type: 'select', options: ['none', 'bearer'], value: (c.auth || {}).mode || 'none' }, { name: 't', label: 'Token', value: ((c.auth || {}).bearer || {}).token || '{{access_token}}' }], submit: 'Save', onSubmit: v => { c.auth = v.mode === 'bearer' ? { mode: 'bearer', bearer: { token: v.t } } : { mode: 'none' }; save(); render(); } });
  const outItem = it => it.type !== 'folder' ? it : Object.assign({}, it, { vars: undefined, root: { request: { vars: { req: it.vars || [] } } }, items: it.items.map(outItem) });
  function exportCol(c) { const d = { name: c.name, version: '1', items: c.items.map(outItem), environments: c.envs.map(e => ({ name: e.name, variables: e.variables.map(x => Object.assign({ type: 'text' }, x, { value: x.secret ? '' : x.value })) })) }; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([J2(d)], { type: 'application/json' })); a.download = c.name + '.json'; a.click(); }

  // multipart form parts: text (name, value) or file (name, file chosen with Select File; kept as base64)
  // like Bruno, // and /* */ comments in a JSON body are removed before sending (strings are kept)
  function stripJsonComments(t) { if (typeof t !== 'string' || !/\/[\/*]/.test(t)) return t; let o = '', i = 0, str = false;
    while (i < t.length) { const c = t[i];
      if (str) { o += c; if (c === '\\') { o += t[i + 1] || ''; i += 2; continue; } if (c === '"') str = false; i++; continue; }
      if (c === '"') { str = true; o += c; i++; continue; }
      if (c === '/' && t[i + 1] === '/') { while (i < t.length && t[i] !== '\n') i++; continue; }
      if (c === '/' && t[i + 1] === '*') { const e = t.indexOf('*/', i + 2); i = e < 0 ? t.length : e + 2; continue; }
      o += c; i++; }
    return o; }
  function mpTable(r) { const rows = r.body.multipartForm = r.body.multipartForm || [];
    const pick = i => { const inp = document.createElement('input'); inp.type = 'file'; inp.addEventListener('change', () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const x = rows[i]; x.fileName = f.name; x.value = '@file(' + f.name + ')'; x.contentType = f.type || ''; x.b64 = String(rd.result).replace(/^data:[^,]*,/, ''); x.size = f.size; save(); render(); }; rd.readAsDataURL(f); }); inp.click(); };
    return `<table class="ap-kv ap-mp"><thead><tr><th></th><th>Key</th><th>Type</th><th>Value</th><th></th></tr></thead><tbody>${rows.map((x, i) => `<tr><td><input type="checkbox" ${x.enabled !== false ? 'checked' : ''} data-chg="${cb(el => { x.enabled = el.checked; save(); })}"></td><td><input class="mono" value="${esc(x.name)}" data-chg="${cb(el => { x.name = el.value.trim(); save(); })}"></td>`
      + `<td><select data-chg="${cb(el => { x.type = el.value; save(); render(); })}"><option value="text" ${x.type !== 'file' ? 'selected' : ''}>Text</option><option value="file" ${x.type === 'file' ? 'selected' : ''}>File</option></select></td>`
      + `<td>${x.type === 'file' ? `<span class="ap-mpf">${x.b64 ? `<ui5-icon name="document"></ui5-icon> <span class="mono">${esc(x.fileName)}</span> <span class="muted">${Math.round((x.size || x.b64.length * 3 / 4) / 1024)} KB</span>` : `<span class="muted">${esc(x.value || 'no file')}${x.value ? ' (not found: select it)' : ''}</span>`}</span> <ui5-button class="apMpPick" design="Transparent" icon="upload" data-cb="${cb(() => pick(i))}">Select File</ui5-button>` : `<input class="mono" value="${esc(x.value)}" data-chg="${cb(el => { x.value = el.value; save(); })}">`}</td>`
      + `<td><ui5-icon name="decline" interactive title="Remove" data-cb="${cb(() => { rows.splice(i, 1); save(); render(); })}"></ui5-icon></td></tr>`).join('')}</tbody></table><ui5-button icon="add" design="Transparent" data-cb="${cb(() => { rows.push({ name: '', value: '', type: 'text', enabled: true }); save(); render(); })}">Add Part</ui5-button><p class="muted small">Sent as multipart/form-data; the boundary is set for you, so leave Content-Type out of the headers.</p>`; }
  const kvTable = (rows, cls, opt = {}) => `<table class="ap-kv"><thead><tr><th></th><th>${opt.k || 'Name'}</th><th>${opt.v || 'Value'}</th><th></th></tr></thead><tbody>${rows.map((x, i) => `<tr><td><input type="checkbox" class="${cls}-on" data-i="${i}" ${x.enabled !== false ? 'checked' : ''}></td><td><input class="${cls}-n mono" data-i="${i}" value="${esc(x.name)}"></td><td><input class="${cls}-v mono" data-i="${i}" value="${esc(x.value)}"></td><td><a class="${cls}-x ap-x" data-i="${i}">✕</a></td></tr>`).join('')}</tbody></table><ui5-button design="Transparent" icon="add" class="${cls}-add">Add</ui5-button>`;
  function bindKv(root, cls, rows, onChange) {
    $$(`.${cls}-n`, root).forEach(i => i.addEventListener('input', () => { rows[+i.dataset.i].name = i.value; onChange(); }));
    $$(`.${cls}-v`, root).forEach(i => i.addEventListener('input', () => { rows[+i.dataset.i].value = i.value; onChange(); }));
    $$(`.${cls}-on`, root).forEach(i => i.addEventListener('change', () => { rows[+i.dataset.i].enabled = i.checked; onChange(); }));
    $$(`.${cls}-x`, root).forEach(a => a.addEventListener('click', () => { rows.splice(+a.dataset.i, 1); onChange(); render(); }));
    $$(`.${cls}-add`, root).forEach(b => b.addEventListener('click', () => { rows.push({ name: '', value: '', enabled: true }); onChange(); render(); }));
  }
  function reqPane(c, it) {
    const r = it.request; const tab = U.tab; const resp = U.resp[it.uid]; const v = vars(c, it);
    const TABS = [['params', 'Params', r.params.length], ['body', 'Body', r.body.mode !== 'none' ? '•' : ''], ['headers', 'Headers', r.headers.length], ['auth', 'Auth', ''], ['vars', 'Vars', ((r.vars || {}).req || []).length], ['script', 'Script', (r.script.req || r.script.res) ? '•' : ''], ['assert', 'Assert', r.assertions.length], ['tests', 'Tests', r.tests ? '•' : ''], ['docs', 'Docs', '']];
    let body = '';
    if (tab === 'params') body = kvTable(r.params, 'pp', { k: 'Name', v: 'Value' }) + '<p class="muted small">Query parameters are added to the URL when it has no "?" yet.</p>';
    if (tab === 'headers') body = kvTable(r.headers, 'hh', { k: 'Header', v: 'Value' }) + '<p class="muted small">SAP AI Core needs <span class="mono">AI-Resource-Group</span> on most paths, for example {{resource_group}}.</p>';
    if (tab === 'body') body = `<div class="ap-row"><select id="apBodyMode">${['none', 'json', 'formUrlEncoded', 'multipartForm', 'text', 'file'].map(m => `<option value="${m}" ${r.body.mode === m ? 'selected' : ''}>${{ none: 'No Body', json: 'JSON', formUrlEncoded: 'Form URL Encoded', multipartForm: 'Multipart Form', text: 'Text', file: 'File / Binary' }[m]}</option>`).join('')}</select>${r.body.mode === 'json' ? '<ui5-button design="Transparent" id="apPretty" icon="text-align-left">Prettify</ui5-button>' : ''}</div>`
      + (r.body.mode === 'json' ? `<textarea id="apBodyJson" class="ap-code" spellcheck="false">${esc(r.body.json)}</textarea>` : r.body.mode === 'text' ? `<textarea id="apBodyText" class="ap-code" spellcheck="false">${esc(r.body.text)}</textarea>` : r.body.mode === 'formUrlEncoded' ? kvTable(r.body.formUrlEncoded, 'fb') : r.body.mode === 'multipartForm' ? mpTable(r) : r.body.mode === 'file' ? `<div class="ap-file">${(r.body.file || []).map((x, i) => `<div class="ap-row"><input type="radio" name="apFileSel" ${x.selected !== false ? 'checked' : ''} data-cb="${cb(() => { r.body.file.forEach((y, j) => { y.selected = j === i; }); save(); render(); })}"><ui5-icon name="document"></ui5-icon><span class="mono">${esc(x.filePath)}</span><span class="muted">${esc(x.contentType || '')} · ${(x.text || '').length} bytes</span><ui5-icon name="decline" interactive title="Remove" data-cb="${cb(() => { r.body.file.splice(i, 1); save(); render(); })}"></ui5-icon></div>`).join('')}<input type="file" id="apBodyFile" style="display:none" data-chg="${cb(el => { const f = el.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { r.body.file = (r.body.file || []).map(y => Object.assign(y, { selected: false })).concat([{ filePath: f.name, contentType: f.type || (/\.csv$/i.test(f.name) ? 'text/csv' : /\.json$/i.test(f.name) ? 'application/json' : 'application/octet-stream'), selected: true, text: rd.result }]); save(); render(); }; rd.readAsText(f); el.value = ''; })}"><ui5-button id="apBodyFileBtn" icon="upload" data-cb="${cb(() => $('#apBodyFile').click())}">Choose File</ui5-button><p class="muted">The file is sent as the request body, with its content type unless you set a Content-Type header.</p></div>` : '<p class="muted">This request has no body.</p>');
    if (tab === 'auth') { const a = r.auth || { mode: 'none' }; body = `<div class="ap-row"><label>Mode</label><select id="apAuthMode">${['inherit', 'none', 'bearer', 'basic', 'oauth2'].map(m => `<option value="${m}" ${a.mode === m ? 'selected' : ''}>${m === 'oauth2' ? 'OAuth 2.0' : m}</option>`).join('')}</select></div>`
      + (a.mode === 'oauth2' ? oauthTab(c, r, a, it) : '')
      + (a.mode === 'bearer' ? `<div class="ap-row"><label>Token</label><input id="apTok" class="mono" value="${esc((a.bearer || {}).token || '')}" placeholder="{{access_token}}"></div><p class="muted small">Sends Authorization: Bearer &lt;token&gt;. Get the token with the get_token request first.</p>` : a.mode === 'basic' ? `<div class="ap-row"><label>Username</label><input id="apBu" class="mono" value="${esc((a.basic || {}).username || '')}"></div><div class="ap-row"><label>Password</label><input id="apBp" class="mono" value="${esc((a.basic || {}).password || '')}"></div>` : a.mode === 'inherit' ? `<p class="muted small">Uses the collection's auth (${esc((c.auth || { mode: 'none' }).mode)}). Change it in the collection menu › Collection Settings.</p>` : '<p class="muted small">No Authorization header.</p>'); }
    if (tab === 'vars') { r.vars.req = r.vars.req || []; body = kvTable(r.vars.req, 'vv') + '<p class="muted small">Pre-request variables override environment variables for this request.</p>'; }
    if (tab === 'script') body = `<h4>Pre Request</h4><textarea id="apPre" class="ap-code sm" spellcheck="false" placeholder="req.setHeader('AI-Resource-Group', bru.getEnvVar('resource_group'));">${esc(r.script.req || '')}</textarea><h4>Post Response</h4><textarea id="apPost" class="ap-code sm" spellcheck="false" placeholder="if (res.getStatus() == 200) { bru.setEnvVar('access_token', res.body.access_token); }">${esc(r.script.res || '')}</textarea>`;
    if (tab === 'assert') body = kvTable(r.assertions, 'as', { k: 'Expression', v: 'Operator and value' }) + '<p class="muted small">For example <span class="mono">res.status</span> with <span class="mono">eq 200</span>, or <span class="mono">res.body.access_token</span> with <span class="mono">isDefined</span>.</p>';
    if (tab === 'tests') body = `<textarea id="apTests" class="ap-code" spellcheck="false" placeholder="test('status is 200', () => { expect(res.getStatus()).to.equal(200); });">${esc(r.tests || '')}</textarea>`;
    if (tab === 'docs') body = `<textarea id="apDocs" class="ap-code sm" placeholder="Notes about this request (Markdown)">${esc(r.docs || '')}</textarea>`;
    const st = resp ? resp.status : null;
    const rbody = U.wait[it.uid] ? '<div class="ap-ph"><ui5-busy-indicator active></ui5-busy-indicator><p>Waiting for the response…</p></div>' : !resp ? '<div class="ap-ph"><ui5-icon name="paper-plane"></ui5-icon><p>Send the request to see the response.</p><p class="small muted">Ctrl+Enter sends.</p></div>'
      : U.rtab === 'headers' ? `<table class="ap-kv ro"><tbody>${Object.entries(resp.headers || {}).map(([k, x]) => `<tr><td class="mono">${esc(k)}</td><td class="mono">${esc(x)}</td></tr>`).join('')}</tbody></table>`
      : U.rtab === 'timeline' ? resp.tl.map(x => `<div class="ap-tl"><b>${x.k === 'req' ? '→' : '←'} ${esc(x.t)}</b><pre class="ap-pre">${esc(Object.entries(x.h || {}).map(([k, y]) => `${k}: ${/authorization/i.test(k) ? String(y).slice(0, 24) + '…' : y}`).join('\n'))}${x.b ? '\n\n' + esc(typeof x.b === 'string' ? x.b : isBin(x.b) ? `(file, ${sizeOf(x.b.length)})` : J2(x.b)) : ''}</pre></div>`).join('')
      : U.rtab === 'tests' ? (resp.results.map(t => `<div class="ap-test ${t.ok ? 'ok' : 'no'}">${t.ok ? '✔' : '✘'} ${esc(t.name)}${t.err ? ` <span class="muted">${esc(t.err)}</span>` : ''}</div>`).join('') || '<p class="muted">No tests or assertions.</p>') + (resp.logs.length ? `<h4>Console</h4><pre class="ap-pre">${esc(resp.logs.join('\n'))}</pre>` : '')
      : resp.error ? `<div class="ap-err"><b>Error invoking remote method 'send-http-request'</b><pre class="ap-pre">${esc(resp.error)}</pre></div>` : isBin(resp.body) ? fileView(resp) : `<pre class="ap-pre ap-json" id="apResp">${esc(typeof resp.body === 'string' ? resp.body || '(empty body)' : J2(resp.body))}</pre>`;
    const left = (r.url.match(/\{\{\s*([\w.$-]+)\s*\}\}/g) || []).map(x => x.replace(/[{}\s]/g, '')).filter(k => v[k] == null);
    return `<section class="ap-main"><div class="ap-top"><span class="ap-crumb">${esc(c.name)} › ${esc(it.name)}</span><span class="grow"></span>
        <select id="apEnv" title="Environment">${['<option value="">No Environment</option>', ...c.envs.map(e => `<option value="${e.uid}" ${c.env === e.uid ? 'selected' : ''}>${esc(e.name)}</option>`)].join('')}</select><ui5-button id="apEnvCfg" design="Transparent" icon="settings" tooltip="Configure environments" data-cb="${cb(() => envDlg(c))}"></ui5-button></div>
      <div class="ap-urlbar"><select id="apMethod" class="ap-m-${MCOL[r.method] || 'o'}">${METHODS.map(m => `<option ${r.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select><input id="apUrl" class="mono" value="${esc(r.url)}" spellcheck="false" placeholder="Enter URL or paste a curl request"><ui5-button id="apSend" design="Emphasized" icon="paper-plane" data-cb="${cb(() => send(c, it))}">Send</ui5-button></div>
      ${left.length ? `<div class="ap-warn">Variables without a value: ${left.map(k => `<span class="mono">${esc(k)}</span>`).join(', ')}. ${c.envs.length ? (c.env ? 'Set them in the environment.' : 'Select an environment.') : 'Create an environment (gear icon).'}</div>` : ''}
      <div class="ap-split"><div class="ap-reqp"><div class="ap-tabs">${TABS.map(([k, l, n]) => `<a class="${tab === k ? 'on' : ''}" data-cb="${cb(() => { U.tab = k; render(); })}">${l}${n ? `<sup>${n}</sup>` : ''}</a>`).join('')}</div><div class="ap-tb">${body}</div></div>
        <div class="ap-resp"><div class="ap-rhead">${resp ? `<span class="ap-st ${st >= 200 && st < 300 ? 'ok' : 'no'}">${st ? `${st} ${STXT[st] || ''}` : 'Error'}</span><span class="muted small">${resp.ms} ms · ${sizeOf(resp.size)}</span>${resp.error ? '' : `<ui5-button id="apSave" design="Transparent" icon="download" tooltip="Save response to file" data-cb="${cb(() => saveFile(resp))}"></ui5-button>`}` : '<span class="muted">Response</span>'}<span class="grow"></span>
          <div class="ap-tabs sm">${[['response', 'Response'], ['headers', 'Headers'], ['timeline', 'Timeline'], ['tests', `Tests${resp && resp.results.length ? ` ${resp.results.filter(x => x.ok).length}/${resp.results.length}` : ''}`]].map(([k, l]) => `<a class="${U.rtab === k ? 'on' : ''}" data-cb="${cb(() => { U.rtab = k; render(); })}">${l}</a>`).join('')}</div></div><div class="ap-rb">${rbody}</div></div></div></section>`;
  }
  function page(ctx) {
    const a = A(); const f = a.cur && findItem(a.cur);
    const main = f && f.it.type === 'http' ? reqPane(f.c, f.it) : `<section class="ap-main ap-home"><div><ui5-icon name="source-code" class="ap-logo"></ui5-icon><h2>API Client</h2><p>Call the SAP AI Core REST API with collections of requests, the way SAP's tutorials do with the Bruno client.</p>
      <ol><li>Import SAP's Bruno collection, or add the MyBTP sample (<b>Collections ⋯</b>).</li><li>Open the collection's <b>Environments</b> and choose <b>Fill from a service key</b>: ai_auth_url, ai_api_url, client_id and client_secret come from your SAP AI Core service key (for example ${esc((window.PR && PR.L.aicoreKey) || 'aicore-practice-key')}).</li><li>Activate the environment, run <b>get_token</b> (its script stores access_token), then any other request.</li></ol>
      <p class="muted small">MyBTP answers from its own SAP AI Core: what you create here appears in SAP AI Launchpad too.</p></div></section>`;
    return { full: true, cls: 'ap-page', html: `<div class="ap-wrap">${sidebar()}${main}</div>`, after: () => bindPane(f) };
  }
  function bindPane(f) {
    if (!f || f.it.type !== 'http') return; const { c, it } = f; const r = it.request; const root = $('.ap-main'); if (!root) return;
    const sv = () => { clearTimeout(U.st); U.st = setTimeout(save, 300); };
    const on = (id, ev, fn) => { const el = $('#' + id, root); if (el) el.addEventListener(ev, () => { fn(el); sv(); }); };
    on('apUrl', 'input', el => { r.url = el.value.trim(); }); on('apUrl', 'change', () => render());
    $('#apUrl', root).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); send(c, it); } });
    on('apMethod', 'change', el => { r.method = el.value; render(); });
    on('apEnv', 'change', el => { c.env = el.value || null; save(); render(); });
    on('apBodyMode', 'change', el => { r.body.mode = el.value; render(); });
    on('apBodyJson', 'input', el => { r.body.json = el.value; }); on('apBodyText', 'input', el => { r.body.text = el.value; });
    const pr = $('#apPretty', root); if (pr) pr.addEventListener('click', () => { try { r.body.json = J2(JSON.parse(r.body.json)); save(); render(); } catch (e) { toast('The body is not valid JSON: ' + e.message); } });
    on('apAuthMode', 'change', el => { r.auth = { mode: el.value }; if (el.value === 'oauth2') r.auth.oauth2 = { grantType: 'client_credentials', accessTokenUrl: '', clientId: '', clientSecret: '', token: '' }; if (el.value === 'bearer') r.auth.bearer = { token: '{{access_token}}' }; if (el.value === 'basic') r.auth.basic = { username: '', password: '' }; render(); });
    on('apTok', 'input', el => { r.auth.bearer = { token: el.value }; }); on('apBu', 'input', el => { r.auth.basic.username = el.value; }); on('apBp', 'input', el => { r.auth.basic.password = el.value; });
    on('apPre', 'input', el => { r.script.req = el.value; }); on('apPost', 'input', el => { r.script.res = el.value; }); on('apTests', 'input', el => { r.tests = el.value; }); on('apDocs', 'input', el => { r.docs = el.value; });
    bindKv(root, 'pp', r.params, sv); bindKv(root, 'hh', r.headers, sv); bindKv(root, 'fb', r.body.formUrlEncoded, sv); bindKv(root, 'vv', (r.vars.req = r.vars.req || []), sv);
    // assertions keep the Bruno shape { name, value, enabled }
    bindKv(root, 'as', r.assertions, sv);
    $$('.ap-code', root).forEach(t => t.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const s = t.selectionStart; t.value = t.value.slice(0, s) + '  ' + t.value.slice(t.selectionEnd); t.selectionStart = t.selectionEnd = s + 2; t.dispatchEvent(new Event('input')); } }));
    root.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(c, it); } });
  }
  Products['api-client'] = { title: 'API Client', homeHash: H(), page };
  window.APIC = { importCol, openFiles, send: uidv => { const f = findItem(uidv); if (f) send(f.c, f.it); }, findItem, vars };

  /* ---------- the MyBTP sample collection: the requests of SAP's AI Core tutorials ---------- */
  function AIC_SAMPLE_COL() {
    window.APIC_SAMPLE = () => {
      const B = { mode: 'bearer', bearer: { token: '{{access_token}}' } }; const RG = [{ name: 'AI-Resource-Group', value: '{{resource_group}}', enabled: true }];
      const R = (name, method, url, o = {}) => ({ type: 'http', name, request: Object.assign({ url, method, headers: o.rg === false ? [] : RG.map(x => Object.assign({}, x)), params: [], body: o.json ? { mode: 'json', json: J2(o.json) } : { mode: 'none' }, script: o.script || {}, vars: {}, assertions: o.assert || [], tests: '', docs: o.docs || '', auth: o.auth || B }) });
      const F = (name, items) => ({ type: 'folder', name, items });
      const OL = (name, method, path, json) => { const r = R(name, method, '{{deployment_url_ollama}}' + path, json ? { json } : {}); r.request.headers[0].value = '{{resource_group_models}}'; if (json) r.request.headers.push({ name: 'Content-Type', value: 'application/json', enabled: true }); r.request.docs = 'deployment_url_ollama is the deployment URL of your ollama deployment (resource group default); ollama_model is gemma:2b or llava-phi3.'; return r; };
      const MM = (name, text, url) => { const r = R(name, 'POST', '{{deployment_url_gpt4o}}/chat/completions?api-version=2023-05-15', { json: { messages: [{ role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url } }] }], max_tokens: 4096 } }); r.request.headers.push({ name: 'Content-Type', value: 'application/json', enabled: true }); r.request.headers[0].value = '{{resource_group_models}}'; r.request.docs = 'Set deployment_url_gpt4o in the environment to the deployment URL of your gpt-4o deployment (resource group default).'; return r; };
      // evaluation requests use the resource group of the evaluation exercises; ids from the responses go into the environment
      const E = (name, method, url, o = {}) => { const r = R(name, method, url, Object.assign({}, o, o.set ? { script: { res: `if (res.getStatus() < 300) {\n  bru.setEnvVar("${o.set[0]}", res.body.${o.set[1]});\n}` } } : {})); r.request.headers = [{ name: 'AI-Resource-Group', value: '{{eval_resource_group}}', enabled: true }];
        if (o.file) { r.request.body = { mode: 'file', file: [] }; r.request.headers.push({ name: 'Content-Type', value: /\.json$/.test(url) ? 'application/json' : 'text/csv', enabled: true }); } if (o.docs) r.request.docs = o.docs; return r; };
      return { name: 'sap-ai-core-mybtp', version: '1', items: [
        { type: 'http', name: 'get_token', request: { url: '{{ai_auth_url}}/oauth/token', method: 'POST', headers: [{ name: 'Content-Type', value: 'application/x-www-form-urlencoded', enabled: true }], params: [], body: { mode: 'formUrlEncoded', formUrlEncoded: [{ name: 'grant_type', value: 'client_credentials', enabled: true }, { name: 'client_id', value: '{{client_id}}', enabled: true }, { name: 'client_secret', value: '{{client_secret}}', enabled: true }] },
          script: { res: 'if (res.getStatus() == 200) {\n  bru.setEnvVar("access_token", res.body.access_token);\n}' }, vars: {}, assertions: [{ name: 'res.status', value: 'eq 200', enabled: true }], tests: '', docs: 'Client credentials grant against the token URL of the service key (url + /oauth/token). The script stores the token in access_token.', auth: { mode: 'none' } } },
        R('health', 'GET', '{{ai_api_url}}/api/v1/healthz', { rg: false }),
        F('01_resource_group', [R('create', 'POST', '{{ai_api_url}}/v2/admin/resourceGroups', { rg: false, json: { resourceGroupId: '{{resource_group}}', labels: [{ key: 'ext.ai.sap.com/document-grounding', value: 'true' }] } }), R('get', 'GET', '{{ai_api_url}}/v2/admin/resourceGroups', { rg: false }), R('get_by_id', 'GET', '{{ai_api_url}}/v2/admin/resourceGroups/{{resource_group}}', { rg: false }), R('delete_by_id', 'DELETE', '{{ai_api_url}}/v2/admin/resourceGroups/{{resource_group}}', { rg: false })]),
        F('02_deployments', [R('get_scenario', 'GET', '{{ai_api_url}}/v2/lm/scenarios'), R('get_scenario_executable', 'GET', '{{ai_api_url}}/v2/lm/scenarios/orchestration/executables'),
          R('create_configuration', 'POST', '{{ai_api_url}}/v2/lm/configurations', { json: { name: 'orchestration-config', executableId: 'orchestration', scenarioId: 'orchestration', parameterBindings: [] } }), R('get_configuration', 'GET', '{{ai_api_url}}/v2/lm/configurations'),
          R('create_deployment', 'POST', '{{ai_api_url}}/v2/lm/deployments', { json: { configurationId: '<CONFIGURATION_ID>' } }), R('get_deployment', 'GET', '{{ai_api_url}}/v2/lm/deployments'), R('get_deployment_id', 'GET', '{{ai_api_url}}/v2/lm/deployments/<DEPLOYMENT_ID>'),
          R('stop_deployment_id', 'PATCH', '{{ai_api_url}}/v2/lm/deployments/<DEPLOYMENT_ID>', { json: { targetStatus: 'STOPPED' } }), R('delete_deployment_id', 'DELETE', '{{ai_api_url}}/v2/lm/deployments/<DEPLOYMENT_ID>')]),
        F('03_generic_secret', [R('create', 'POST', '{{ai_api_url}}/v2/admin/secrets', { json: { name: 'grounding-practice-docs', data: { type: 'SFRUUA==', description: 'U2hhcmVQb2ludCBkb2N1bWVudHM=', url: 'aHR0cHM6Ly9ncmFwaC5taWNyb3NvZnQuY29t', clientId: 'Y2xpZW50LWlk', clientSecret: 'c2VjcmV0', tokenServiceURL: 'aHR0cHM6Ly9sb2dpbi5taWNyb3NvZnRvbmxpbmUuY29t', authentication: 'T0F1dGgyQ2xpZW50Q3JlZGVudGlhbHM=' }, labels: [{ key: 'ext.ai.sap.com/document-grounding', value: 'true' }, { key: 'ext.ai.sap.com/documentRepositoryType', value: 'MSSharePoint' }] }, docs: 'Every value in data is base64 encoded.' }),
          R('get_all', 'GET', '{{ai_api_url}}/v2/admin/secrets'), R('delete', 'DELETE', '{{ai_api_url}}/v2/admin/secrets/grounding-practice-docs')]),
        F('04_pipeline', [R('create_pipeline', 'POST', '{{ai_api_url}}{{common_endpoint}}/pipelines', { json: { type: 'MSSharePoint', configuration: { destination: 'grounding-practice-docs', sharePoint: { site: { name: 'hr-site', includePaths: ['Shared Documents/Policies'] } } } } }),
          R('get_all_pipelines', 'GET', '{{ai_api_url}}{{common_endpoint}}/pipelines'), R('get_pipeline_status_by_pipeline_id', 'GET', '{{ai_api_url}}{{common_endpoint}}/pipelines/<PIPELINE_ID>/status'), R('delete_pipeline_by_pipeline_id', 'DELETE', '{{ai_api_url}}{{common_endpoint}}/pipelines/<PIPELINE_ID>')]),
        F('05_orchestration', [R('completion', 'POST', '{{orchestration_service_url}}/completion', { json: { orchestration_config: { module_configurations: { grounding_module_config: { type: 'document_grounding_service', config: { filters: [{ id: 'filter1', data_repositories: ['*'], search_config: { max_chunk_count: 5 }, data_repository_type: 'vector' }], input_params: ['groundingRequest'], output_param: 'groundingOutput' } }, llm_module_config: { model_name: 'gpt-4o', model_params: {}, model_version: 'latest' }, templating_module_config: { template: [{ role: 'user', content: 'Using only the provided context, answer the request. If the context has no answer, say so.\nRequest: {{ ?groundingRequest }}\nContext: {{ ?groundingOutput }}' }], defaults: {} } } }, input_params: { groundingRequest: 'How many days of annual leave do I get?' } } }),
          R('completion_v2', 'POST', '{{orchestration_service_url}}/v2/completion', { json: { config: { modules: { prompt_templating: { prompt: { template: [{ role: 'system', content: 'You are a helpful assistant.' }, { role: 'user', content: 'Tell me about {{?city}}' }] }, model: { name: 'gpt-4o-mini', params: { max_tokens: 300 } } }, masking: { providers: [{ type: 'sap_data_privacy_integration', method: 'anonymization', entities: [{ type: 'profile-email' }, { type: 'profile-person' }] }] }, filtering: { input: { filters: [{ type: 'azure_content_safety', config: { hate: 2, self_harm: 2, sexual: 2, violence: 2 } }] } } } }, placeholder_values: { city: 'Paris' } } }),
          R('get_foundation_models', 'GET', '{{ai_api_url}}/v2/lm/scenarios/foundation-models/models', { rg: false })]),
        F('06_vector', [R('create_collections', 'POST', '{{ai_api_url}}{{common_endpoint}}/vector/collections', { json: { title: 'joule-facts', embeddingConfig: { modelName: 'text-embedding-3-small' }, metadata: [{ key: 'purpose', value: ['practice'] }] } }), R('get_all_collections', 'GET', '{{ai_api_url}}{{common_endpoint}}/vector/collections'),
          R('create_documents', 'POST', '{{ai_api_url}}{{common_endpoint}}/vector/collections/<COLLECTION_ID>/documents', { json: { documents: [{ metadata: [{ key: 'url', value: ['https://example.com/joule'] }], chunks: [{ content: 'Joule is the AI copilot of SAP that understands your business data and processes.', metadata: [{ key: 'index', value: ['1'] }] }, { content: 'Joule works across SAP applications such as SAP S/4HANA Cloud and SAP SuccessFactors.', metadata: [{ key: 'index', value: ['2'] }] }] }] } }),
          R('get_all_documents_by_collection_id', 'GET', '{{ai_api_url}}{{common_endpoint}}/vector/collections/<COLLECTION_ID>/documents'),
          R('search', 'POST', '{{ai_api_url}}{{common_endpoint}}/vector/search', { json: { query: 'Is Joule an AI copilot?', filters: [{ id: 'f1', collectionIds: ['<COLLECTION_ID>'], configuration: { maxChunkCount: 3 }, collectionMetadata: [], documentMetadata: [], chunkMetadata: [] }] } }),
          R('delete_collection_by_id', 'DELETE', '{{ai_api_url}}{{common_endpoint}}/vector/collections/<COLLECTION_ID>')]),
        F('07_retrieval', [R('dataRepositories', 'GET', '{{ai_api_url}}{{common_endpoint}}/retrieval/dataRepositories'), R('retrieval_vector', 'POST', '{{ai_api_url}}{{common_endpoint}}/retrieval/search', { json: { query: 'Is Joule an AI copilot?', filters: [{ id: 'f1', searchConfiguration: { maxChunkCount: 2 }, dataRepositories: ['*'], dataRepositoryType: 'vector', dataRepositoryMetadata: [], documentMetadata: [], chunkMetadata: [] }] } })]),
        F('08_prompt_registry', [R('create_template', 'POST', '{{ai_api_url}}/v2/lm/promptTemplates', { json: { name: 'travel-guide', version: '1.0.0', scenario: 'orchestration', spec: { template: [{ role: 'system', content: 'You are a travel guide.' }, { role: 'user', content: 'Plan {{?days}} days in {{?city}}.' }], defaults: { days: '3' } } } }), R('list_templates', 'GET', '{{ai_api_url}}/v2/lm/promptTemplates'),
          R('substitution', 'POST', '{{ai_api_url}}/v2/lm/promptTemplates/<TEMPLATE_ID>/substitution', { json: { inputParams: { city: 'Lisbon' } } })]),
        F('09_evaluation', [
          E('upload_dataset', 'PUT', '{{ai_api_url}}/v2/lm/dataset/files/{{secret_name}}/{{dataset_path}}', { file: true, docs: 'Body › File / Binary: choose medicalqna_dataset.csv. The response has the ai:// URL of the file.' }),
          E('register_artifact', 'POST', '{{ai_api_url}}/v2/lm/artifacts', { json: { name: 'genai-eval-test-data', kind: 'other', url: 'ai://{{secret_name}}/testdata', description: 'Test data for the evaluation', scenarioId: 'genai-evaluations', labels: [{ key: 'ext.ai.sap.com/prompt-evaluation', value: 'true' }] }, set: ['artifact_id', 'id'] }),
          E('create_prompt_template', 'POST', '{{ai_api_url}}/v2/lm/promptTemplates', { json: { name: 'prompt-registry-eval-acc-test', version: '1.0.0', scenario: 'genai-evaluations', spec: { template: [{ role: 'user', content: 'List the benefits and side effects of the drug in the following consumer health question: {{?question}}.' }], defaults: {}, additional_fields: { modelParams: { temperature: 0.3, max_tokens: 100 } } } }, set: ['prompt_template_id', 'id'] }),
          E('get_metrics', 'GET', '{{ai_api_url}}/v2/lm/evaluationMetrics'),
          E('create_configuration', 'POST', '{{ai_api_url}}/v2/lm/configurations', { json: { name: 'genai-eval-conf', scenarioId: 'genai-evaluations', executableId: 'genai-evaluations-simplified', inputArtifactBindings: [{ key: 'datasetFolder', artifactId: '{{artifact_id}}' }],
            parameterBindings: [{ key: 'repetitions', value: '1' }, { key: 'orchestrationDeploymentURL', value: '{{deployment_url}}' }, { key: 'metrics', value: 'Pointwise Correctness,Pointwise Answer Relevance,BLEU,ROUGE,Content Filter on Input' }, { key: 'testDataset', value: '{"path": "medicalqna_dataset.csv", "type": "csv"}' }, { key: 'promptTemplate', value: '{{prompt_template_id}}' }, { key: 'models', value: 'gpt-4o:2024-08-06,gemini-2.5-pro:001' }] }, set: ['configuration_id', 'id'] }),
          E('create_execution', 'POST', '{{ai_api_url}}/v2/lm/executions', { json: { configurationId: '{{configuration_id}}' }, set: ['execution_id', 'id'] }),
          E('get_execution', 'GET', '{{ai_api_url}}/v2/lm/executions/{{execution_id}}'),
          E('get_aggregate_metrics', 'GET', '{{ai_api_url}}/v2/lm/metrics?tagFilters=evaluation.ai.sap.com/child-of={{execution_id}}'),
          E('delete_execution', 'DELETE', '{{ai_api_url}}/v2/lm/executions/{{execution_id}}'), E('delete_configuration', 'DELETE', '{{ai_api_url}}/v2/lm/configurations/{{configuration_id}}')]),
        F('10_prompt_optimization', [
          E('upload_dataset', 'PUT', '{{ai_api_url}}/v2/lm/dataset/files/{{secret_name}}/prompt-optimization/facility-train.json', { file: true, docs: 'Body › File / Binary: choose facility-train.json (25 to 200 records with fields.input and answer).' }),
          E('register_artifact', 'POST', '{{ai_api_url}}/v2/lm/artifacts', { json: { name: 'facility-prompt-optimization-data', kind: 'dataset', url: 'ai://{{secret_name}}/prompt-optimization', description: 'Datasets for prompt optimization', scenarioId: 'genai-optimizations' }, set: ['opt_artifact_id', 'id'] }),
          E('create_prompt_template', 'POST', '{{ai_api_url}}/v2/lm/promptTemplates', { json: { name: 'facility-json-template', version: '1.0.0', scenario: 'genai-optimizations', spec: { template: [{ role: 'system', content: 'You are a helpful assistant.' }, { role: 'user', content: 'Giving the following message:\n---\n{{?input}}\n---\nExtract and return a json with the keys urgency (high, medium, low), sentiment (negative, neutral, positive) and categories (a dictionary of the support categories with true or false).' }] } } }),
          E('create_configuration', 'POST', '{{ai_api_url}}/v2/lm/configurations', { json: { name: 'prompt-optimization-configuration', scenarioId: 'genai-optimizations', executableId: 'genai-optimizations', inputArtifactBindings: [{ key: 'prompt-data', artifactId: '{{opt_artifact_id}}' }],
            parameterBindings: [{ key: 'dataset', value: 'facility-train.json' }, { key: 'optimizationMetric', value: 'JSON_Match' }, { key: 'basePrompt', value: 'genai-optimizations/facility-json-template:1.0.0' }, { key: 'baseModel', value: 'gpt-4o:2024-08-06' }, { key: 'targetModels', value: 'gemini-2.5-pro:001' }, { key: 'targetPromptMapping', value: 'gemini-2.5-pro--001=facility-json-template-gemini:1.0.0' }] }, set: ['opt_configuration_id', 'id'] }),
          E('create_execution', 'POST', '{{ai_api_url}}/v2/lm/executions', { json: { configurationId: '{{opt_configuration_id}}' }, set: ['opt_execution_id', 'id'] }),
          E('get_execution', 'GET', '{{ai_api_url}}/v2/lm/executions/{{opt_execution_id}}'),
          E('get_metrics', 'GET', '{{ai_api_url}}/v2/lm/metrics?tagFilters=evaluation.ai.sap.com/child-of={{opt_execution_id}}')]),
        // GPT-4o with images (tutorial ai-core-gpt4o-consumption): the deployment URL of gpt-4o goes into deployment_url_gpt4o
        F('11_multimodal_gpt4o', [MM('scene_detection', 'describe the scene.', 'https://raw.githubusercontent.com/SAP-samples/ai-core-samples/main/09_BusinessAIWeek/images/sceneDetection.jpg'), MM('object_detection', 'give me the bottle color and its count', 'https://raw.githubusercontent.com/SAP-samples/ai-core-samples/main/09_BusinessAIWeek/images/objectDetection.jpg'), MM('graph_analysis', 'what is this graph about', 'https://raw.githubusercontent.com/SAP-samples/ai-core-samples/main/09_BusinessAIWeek/images/graph.jpg'), MM('math', 'find x', 'https://raw.githubusercontent.com/SAP-samples/ai-core-samples/main/09_BusinessAIWeek/images/math.jpg'), MM('image_to_text', 'extract text', 'https://raw.githubusercontent.com/SAP-samples/ai-core-samples/main/09_BusinessAIWeek/images/handwrittenText.png')]),
        // your own Ollama server (tutorials ai-core-custom-llm and ai-core-custom-slm): deployment_url_ollama and ollama_model
        F('12_ollama', [OL('pull_model', 'POST', '/v1/api/pull', { name: '{{ollama_model}}' }), OL('list_models', 'GET', '/v1/api/tags'), OL('generate_json', 'POST', '/v1/api/generate', { model: '{{ollama_model}}', prompt: 'What color is the sky at different times of the day? Respond in JSON', format: 'json', stream: false }),
          OL('chat', 'POST', '/v1/api/chat', { model: '{{ollama_model}}', messages: [{ role: 'user', content: 'Why is the sky blue? Answer in two sentences.' }], stream: false }), OL('openai_chat_completions', 'POST', '/v1/chat/completions', { model: '{{ollama_model}}', messages: [{ role: 'user', content: 'Say hello from SAP AI Core.' }] })]),
        // prompt optimization for tool calling (BFCL tutorials): the four files come from SAP's notebook (or MyBTP's ready-made ones)
        F('13_prompt_optimization_tools', [
          ...['bfcl_train.json', 'bfcl_test.json', 'bfcl_tools.json', 'bfcl_prompt_template.json'].map(f => E('upload_' + f.replace(/^bfcl_|\.json$/g, ''), 'PUT', `{{ai_api_url}}/v2/lm/dataset/files/default%2Fdatasets%2Fbfcl-optimizer%2F${f}?overwrite=true`, { file: true, docs: `Body › File / Binary: choose ${f}. Every / of the path is written %2F; a 404 usually means one was left unencoded.` })),
          E('register_artifact', 'POST', '{{ai_api_url}}/v2/lm/artifacts', { json: { name: 'bfcl-optimizer-data', kind: 'dataset', url: 'ai://default/datasets/bfcl-optimizer', scenarioId: 'genai-optimizations', description: 'BFCL train/test goldens, tools, and prompt template' }, set: ['bfcl_artifact_id', 'id'] }),
          E('create_prompt_template', 'POST', '{{ai_api_url}}/v2/lm/promptTemplates', { json: { name: 'bfcl-tool-base', version: '0.0.1', scenario: 'genai-optimizations', spec: { template: [{ role: 'system', content: 'You are a helpful assistant.' }, { role: 'user', content: '{{?question}}' }] } } }),
          E('get_metrics', 'GET', '{{ai_api_url}}/v2/lm/evaluationMetrics'),
          E('create_custom_metric', 'POST', '{{ai_api_url}}/v2/lm/evaluationMetrics', { set: ['custom_metric_id', 'id'], json: { scenario: 'genai-optimizations', name: 'tool-call-accuracy', version: '1.0.0', description: 'Measures how accurately the model identifies and structures the correct tool calls', evaluationMethod: 'llm-as-a-judge', metricType: 'optimization', usageType: ['optimization'], includeProperties: ['prompt', 'reference'],
            spec: { promptType: 'structured', configuration: { modelConfiguration: { name: 'gemini-2.5-pro', version: '001' }, promptConfiguration: { definition: 'Measures how well the model output matches the expected tool call JSON structure', evaluationTask: 'Rate how accurately the response identifies and structures the correct tool calls compared to the reference',
              ratingRubric: [{ rating: 5, rule: 'Valid JSON object with all correct tool names and arguments exactly matching the reference' }, { rating: 3, rule: 'Correct tool names but some arguments missing or slightly incorrect' }, { rating: 1, rule: 'Not valid JSON or completely wrong tool names and arguments' }],
              criteria: 'Evaluate based on correct tool name identification, argument extraction accuracy, and valid JSON structure', evaluationSteps: ['Check if the response is a valid JSON object', 'Verify the top-level keys match the expected tool names from the reference', "Check each tool's arguments match the expected values", 'Rate based on overall accuracy of tool call extraction'],
              examples: [{ prompt: 'What is the weather in Tokyo for the next 3 days in celsius?', groundingInput: '', groundingOutput: '', response: '{"weather_forecast": {"location": ["Tokyo"], "days": [3], "units": ["celsius"]}}', reference: '{"weather_forecast": {"location": ["Tokyo"], "days": [3], "units": ["celsius"]}}', rating: 5, explanation: 'Perfectly valid JSON with correct tool name and all arguments matching the reference' }] } } } } }),
          ...[['create_configuration', 'bfcl-tool-config', [{ key: 'optimizationMetric', value: 'JSON_Match' }], 'bfcl-tool-optimized-gemini25:0.0.1', 'none'], ['create_configuration_custom', 'bfcl-tool-config-custom', [], 'bfcl-tool-optimized-custom:0.0.1', '{{custom_metric_id}}']].map(([n, name, metric, target, cm]) => E(n, 'POST', '{{ai_api_url}}/v2/lm/configurations', { set: ['bfcl_configuration_id', 'id'], json: { name, scenarioId: 'genai-optimizations', executableId: 'genai-optimizations',
            parameterBindings: metric.concat([{ key: 'basePrompt', value: 'genai-optimizations/bfcl-tool-base:0.0.1' }, { key: 'baseModel', value: 'gpt-4o:2024-08-06' }, { key: 'targetModels', value: 'gemini-2.5-pro:001' }, { key: 'targetPromptMapping', value: `gemini-2.5-pro:001=${target}` }, { key: 'trainDataset', value: 'bfcl_train.json' }, { key: 'testDataset', value: 'bfcl_test.json' }, { key: 'maximize', value: 'true' }, { key: 'correctnessCutoff', value: 'none' }, { key: 'includeFewShotExamples', value: 'false' }, { key: 'promptTemplateScope', value: 'tenant' }, { key: 'prototypeMode', value: 'false' }, { key: 'fieldEvaluationMetrics', value: 'none' }, { key: 'modelParams', value: 'none' }, { key: 'customMetricId', value: cm }]),
            inputArtifactBindings: [{ key: 'prompt-data', artifactId: '{{bfcl_artifact_id}}' }] } })),
          E('create_execution', 'POST', '{{ai_api_url}}/v2/lm/executions', { json: { configurationId: '{{bfcl_configuration_id}}' }, set: ['bfcl_execution_id', 'id'] }),
          E('get_execution', 'GET', '{{ai_api_url}}/v2/lm/executions/{{bfcl_execution_id}}'),
          E('list_prompt_templates', 'GET', '{{ai_api_url}}/v2/lm/promptTemplates?scenario=genai-optimizations'),
          E('get_prompt_template', 'GET', '{{ai_api_url}}/v2/lm/promptTemplates/<OPTIMIZED_PROMPT_ID>'),
          ...[['completion_base', 'You are a helpful assistant.', null], ['completion_optimized', '<paste optimized system prompt here>', null], ['completion_response_format', '<paste optimized system prompt here>', { type: 'json_schema', json_schema: { name: 'tool_call_response', description: 'Structured tool call output, keyed by tool name.', schema: { title: 'ToolCallResponse', type: 'object', description: 'One or more tool calls, keyed by tool name.', minProperties: 1,
            properties: { weather_forecast: { type: 'object', properties: { location: { type: 'string' }, days: { type: 'integer' }, units: { type: 'string', enum: ['celsius', 'fahrenheit'] } } }, currency_conversion: { type: 'object', properties: { amount: { type: 'number' }, from_currency: { type: 'string' }, to_currency: { type: 'string' } } }, restaurant_search: { type: 'object', properties: { location: { type: 'string' }, cuisine: { type: 'string' }, price_range: { type: 'string' } } }, stock_get_price: { type: 'object', properties: { company: { type: 'string' } } }, hotel_book: { type: 'object', properties: { location: { type: 'string' }, check_in: { type: 'string' }, check_out: { type: 'string' }, guests: { type: 'integer' }, room_type: { type: 'string' } } }, maps_distance: { type: 'object', properties: { origin: { type: 'string' }, destination: { type: 'string' }, unit: { type: 'string' } } } } } } }]].map(([n, sys, rf]) => {
            const r = E(n, 'POST', '{{deployment_url}}/completion', { docs: 'deployment_url is the deploymentUrl of your orchestration deployment in resource group default. Paste the system prompt of bfcl-tool-optimized-gemini25 (get_prompt_template) where it says so.', json: { orchestration_config: { module_configurations: { templating_module_config: Object.assign({ template: [{ role: 'system', content: sys }, { role: 'user', content: '{{ ?question }}' }], defaults: { question: 'What is the weather in Tokyo for the next 3 days in celsius?' } }, rf ? { response_format: rf } : {}), llm_module_config: { model_name: 'gemini-2.5-pro', model_params: {}, model_version: '001' } } }, input_params: { question: 'What is the weather in Tokyo for the next 3 days in celsius?' } } });
            r.request.headers.push({ name: 'Content-Type', value: 'application/json', enabled: true }); return r; })]),
        // batch consumption (tutorial ai-core-genaihub-batch-consumption): put the input files into the object store of secret batch-consumption, read the output
        F('14_batch_consumption', [
          ...['input-batch-text.jsonl', 'input-batch-mixed.jsonl'].map(f => E('upload_' + f.replace(/^input-batch-|\.jsonl$/g, '').replace(/^/, 'input_'), 'PUT', `{{ai_api_url}}/v2/lm/dataset/files/batch-consumption%2Fbatch_input%2F${f}?overwrite=true`, { file: true, docs: `Body › File / Binary: choose ${f}. It becomes ai://batch-consumption/batch_input/${f} (the object store secret batch-consumption must exist in resource group default).` })),
          E('get_output', 'GET', '{{ai_api_url}}/v2/lm/dataset/files/batch-consumption%2Fbatch_output%2F{{batch_id}}%2Foutput.jsonl', { docs: 'Set batch_id in the environment to the id of your batch job (the BATCH_ID of the batch collection). One line per request, matched by custom_id.' }),
          E('get_errors', 'GET', '{{ai_api_url}}/v2/lm/dataset/files/batch-consumption%2Fbatch_output%2F{{batch_id}}%2Ferror.jsonl', { docs: 'Only written when some requests failed: 404 means none failed.' }),
          E('create_batch_job', 'POST', '{{ai_api_url}}/v2/llm-batch-service/v1/batches', { set: ['batch_id', 'id'], json: { type: 'llm-native', input: { uri: 'ai://<object store secret>/<folder>/<file>.jsonl' }, output: { uri: 'ai://<object store secret>/<output folder>/' }, spec: { provider: 'azure-openai', model: 'gpt-4o-mini' } }, docs: 'The model is the one of every line in the input file. The script stores the id of the job as batch_id.' }),
          E('get_batch_status', 'GET', '{{ai_api_url}}/v2/llm-batch-service/v1/batches/{{batch_id}}/status'), E('list_batch_jobs', 'GET', '{{ai_api_url}}/v2/llm-batch-service/v1/batches'), E('delete_batch_job', 'DELETE', '{{ai_api_url}}/v2/llm-batch-service/v1/batches/{{batch_id}}')]),
        // inference observability: a recorded call, reading traces by label or id, feedback, labels, delete requests
        F('15_inference_observability', [
          (r => { r.request.headers.push(...[['ai-inference-observability-persistence-mode', 'full'], ['ai-object-store-secret-name', '{{secret_name}}'], ['ai-inference-observability-labels', 'ext.ai.sap.com/app=my-app,ext.ai.sap.com/release=1.0']].map(([name, value]) => ({ name, value, enabled: true }))); r.request.script = { res: 'if (res.getStatus() == 200) {\n  bru.setEnvVar("inference_id", res.getHeader("ai-inference-id"));\n}' }; return r; })(
            E('completion_recorded', 'POST', '{{deployment_url}}/v2/completion', { json: { config: { modules: { prompt_templating: { prompt: { template: [{ role: 'system', content: 'You are a helpful assistant.' }, { role: 'user', content: '{{?question}}' }] }, model: { name: 'gpt-4o-mini', params: { max_tokens: 300 } } } } }, placeholder_values: { question: 'What is SAP AI Core?' } }, docs: 'Three headers switch the recording on. Mode full stores request and response in the S3 object store of the secret; mode metadata stores numbers and labels only and needs no secret. The script reads the response header ai-inference-id.' })),
          E('list_inferences', 'GET', '{{ai_api_url}}/v2/observability/inferences'), E('list_by_label', 'GET', '{{ai_api_url}}/v2/observability/inferences?labelSelector=ext.ai.sap.com/<key>=<value>'), E('get_inference', 'GET', '{{ai_api_url}}/v2/observability/inferences/{{inference_id}}'),
          E('add_feedback', 'POST', '{{ai_api_url}}/v2/observability/inferences/{{inference_id}}/feedback', { json: [{ content: { stars: 5 } }], docs: 'The content can be any object or text. Only for records in mode full.' }), E('get_feedback', 'GET', '{{ai_api_url}}/v2/observability/inferences/{{inference_id}}/feedback'),
          E('add_label', 'POST', '{{ai_api_url}}/v2/observability/inferences/{{inference_id}}/labels', { json: [{ key: 'ext.ai.sap.com/<key>', value: '<value>' }], docs: 'Only new keys: a key that the record already has is rejected.' }),
          E('delete_by_label', 'POST', '{{ai_api_url}}/v2/observability/inferencesDeleteRequests', { set: ['delete_request_id', 'id'], json: { labelSelectors: [{ key: 'ext.ai.sap.com/<key>', value: '<value>' }] }, docs: 'Deletes metadata, labels and feedback of the matching records. The files in the object store stay.' }), E('get_delete_request', 'GET', '{{ai_api_url}}/v2/observability/inferencesDeleteRequests/{{delete_request_id}}')]),
      ], environments: [{ name: 'mybtp-practice', variables: [['ai_auth_url', ''], ['ai_api_url', ''], ['client_id', ''], ['client_secret', ''], ['resource_group', 'grounding-practice'], ['common_endpoint', '/v2/lm/document-grounding'], ['orchestration_service_url', '{{ai_api_url}}/v2/inference/deployments/<DEPLOYMENT_ID>'], ['access_token', ''], ['eval_resource_group', 'default'], ['secret_name', 'default'], ['batch_id', ''], ['inference_id', ''], ['dataset_path', 'testdata/medicalqna_dataset.csv'], ['deployment_url', ''], ['resource_group_models', 'default'], ['deployment_url_gpt4o', '{{ai_api_url}}/v2/inference/deployments/<GPT4O_DEPLOYMENT_ID>'], ['deployment_url_ollama', '{{ai_api_url}}/v2/inference/deployments/<OLLAMA_DEPLOYMENT_ID>'], ['ollama_model', 'gemma:2b']].map(([name, value]) => ({ name, value, enabled: true, secret: /secret|token/.test(name) })) }] };
    };
  }
})();
