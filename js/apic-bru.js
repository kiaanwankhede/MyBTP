/* Bruno collection folders for the MyBTP API Client ("Open Collection"):
   - classic Bruno: bruno.json, <folder>/folder.bru, <request>.bru, environments/<env>.bru
   - OpenCollection (Bruno's YAML format): opencollection.yml, <request>.yml, environments/<env>.yml
   Both become the collection JSON that APIC.importCol takes (items, environments). */
'use strict';
(function () {
  /* ---------- .bru ---------- */
  // top-level blocks "name {" ... "}" (a "}" at column 0 ends the block) and "name [" ... "]"
  function bruBlocks(text) {
    const out = []; const lines = String(text || '').replace(/\r/g, '').split('\n'); let cur = null;
    for (const l of lines) {
      if (!cur) { const m = /^([\w:.-]+)\s*([{[])\s*$/.exec(l); if (m) cur = { name: m[1], close: m[2] === '{' ? '}' : ']', body: [] }; continue; }
      if (l === cur.close) { out.push(cur); cur = null; continue; }
      cur.body.push(l.replace(/^ {2}/, ''));
    }
    return out;
  }
  // "key: value" lines of a dictionary block; "~key: value" is disabled
  const dict = body => body.filter(l => l.trim()).map(l => { const m = /^(~?)([^:]+?):\s?(.*)$/.exec(l); return m ? { name: m[2].trim(), value: m[3], enabled: !m[1] } : null; }).filter(Boolean);
  function parseBru(text) {
    const B = bruBlocks(text); const get = n => B.find(b => b.name === n); const meta = Object.fromEntries(dict((get('meta') || { body: [] }).body).map(x => [x.name, x.value]));
    const mb = B.find(b => /^(get|post|put|patch|delete|head|options)$/.test(b.name));
    if (!mb) return { meta, folder: true, vars: dict((get('vars:pre-request') || { body: [] }).body) };
    const mi = Object.fromEntries(dict(mb.body).map(x => [x.name, x.value]));
    const raw = n => ((get(n) || {}).body || []).join('\n');
    const body = { mode: 'none', json: '', formUrlEncoded: [], text: '' };
    const bm = mi.body || 'none';
    if (bm === 'json') { body.mode = 'json'; body.json = raw('body:json'); }
    else if (bm === 'formUrlEncoded' || bm === 'form-urlencoded') { body.mode = 'formUrlEncoded'; body.formUrlEncoded = dict((get('body:form-urlencoded') || { body: [] }).body); }
    else if (bm === 'text') { body.mode = 'text'; body.text = raw('body:text'); }
    else if (bm === 'multipartForm' || bm === 'multipart-form') { body.mode = 'multipartForm'; body.multipartForm = dict((get('body:multipart-form') || { body: [] }).body).map(x => { const f = /^@file\((.*)\)$/.exec(x.value.trim()); return f ? Object.assign(x, { type: 'file', path: f[1], fileName: f[1].split('/').pop() }) : Object.assign(x, { type: 'text' }); }); }
    const am = mi.auth || 'none'; let auth = { mode: am === 'inherit' ? 'inherit' : 'none' };
    if (am === 'bearer') auth = { mode: 'bearer', bearer: { token: (dict((get('auth:bearer') || { body: [] }).body).find(x => x.name === 'token') || {}).value || '' } };
    if (am === 'basic') { const d = Object.fromEntries(dict((get('auth:basic') || { body: [] }).body).map(x => [x.name, x.value])); auth = { mode: 'basic', basic: { username: d.username || '', password: d.password || '' } }; }
    const q = dict((get('params:query') || { body: [] }).body).map(x => Object.assign(x, { type: 'query' }));
    return { type: 'http', name: meta.name || 'request', seq: +meta.seq || 1, request: { url: mi.url || '', method: mb.name.toUpperCase(), headers: dict((get('headers') || { body: [] }).body), params: mi.url && mi.url.includes('?') ? [] : q, body, auth,
      script: { req: raw('script:pre-request'), res: raw('script:post-response') }, vars: {}, assertions: dict((get('assert') || { body: [] }).body), tests: raw('tests'), docs: raw('docs') } };
  }
  function parseBruEnv(text, name) {
    if (/^\s*\{/.test(text)) { try { const j = JSON.parse(text); return { name: j.name || name, variables: (j.variables || []).map(x => ({ name: x.name, value: x.value ?? '', enabled: x.enabled !== false, secret: !!x.secret })) }; } catch (e) { /* not JSON: read as .bru */ } }
    const B = bruBlocks(text); const v = dict((B.find(b => b.name === 'vars') || { body: [] }).body).map(x => ({ name: x.name, value: x.value, enabled: x.enabled, secret: false }));
    const sec = (B.find(b => b.name === 'vars:secret') || { body: [] }).body.map(l => l.trim().replace(/,$/, '')).filter(Boolean).map(n => ({ name: n.replace(/^~/, ''), value: '', enabled: !/^~/.test(n), secret: true }));
    return { name, variables: v.concat(sec) };
  }

  /* ---------- YAML (the subset Bruno writes: mappings, lists, quoted and block scalars) ---------- */
  function yaml(text) {
    const L = String(text || '').replace(/\r/g, '').split('\n').map(l => ({ ind: l.length - l.trimStart().length, t: l.trim(), raw: l }));
    let i = 0;
    const scalar = s => { s = s.trim(); const qc = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*')\s+#.*$/.exec(s); if (qc) s = qc[1]; if (s === '' || s === '~' || s === 'null') return s === '' ? '' : null; if (/^".*"$/.test(s)) { try { return JSON.parse(s); } catch (e) { return s.slice(1, -1); } } if (/^'.*'$/.test(s)) return s.slice(1, -1).replace(/''/g, "'");
      if (s === 'true') return true; if (s === 'false') return false; if (/^-?\d+(\.\d+)?$/.test(s)) return +s; if (/^\[.*\]$/.test(s)) { try { return JSON.parse(s); } catch (e) { return s; } } return s.replace(/\s+#.*$/, ''); };
    const skip = () => { while (i < L.length && (!L[i].t || L[i].t.startsWith('#'))) i++; };
    function block(ind, style) { const out = []; let base = null;
      while (i < L.length) { const l = L[i]; if (l.t && l.ind < ind) break; if (!l.t) { out.push(''); i++; continue; } if (base == null) base = l.ind; if (l.ind < base) break; out.push(l.raw.slice(base)); i++; }
      while (out.length && out[out.length - 1] === '') out.pop(); const s = out.join('\n'); return style === '|-' ? s : s + '\n'; }
    function value(ind) {
      skip(); if (i >= L.length || L[i].ind < ind) return null;
      return L[i].t.startsWith('- ') || L[i].t === '-' ? list(L[i].ind) : map(L[i].ind);
    }
    // a double-quoted scalar over several lines: line breaks fold into spaces, empty lines into \n, "\" at a line end joins
    function dq(first) { const lines = [first]; i++; const closed = x => /(^|[^\\])(\\\\)*"\s*$/.test(x);
      while (!closed(lines[lines.length - 1]) && i < L.length) { lines.push(L[i].raw.trim()); i++; }
      lines[lines.length - 1] = lines[lines.length - 1].replace(/"\s*$/, ''); let o = ''; let br = 0;
      lines.forEach((ln, k) => { if (k === 0) { o = ln.replace(/(?<!\\)\s+$/, ''); return; } if (ln === '') { br++; return; }
        if (/(^|[^\\])(\\\\)*\\$/.test(o)) o = o.slice(0, -1); else o += br ? '\n'.repeat(br) : ' '; br = 0; o += ln.replace(/(?<!\\)\s+$/, ''); });
      if (br) o += '\n'.repeat(br);
      return o.replace(/\\(.)/g, (m0, c) => ({ n: '\n', t: '\t', '"': '"', '\\': '\\', ' ': ' ', '/': '/' }[c] ?? c)); }
    function after(rest, ind) { // the value after "key:" or "- key:"
      if (/^"/.test(rest) && !/^"(?:[^"\\]|\\.)*"\s*(#.*)?$/.test(rest)) return dq(rest.slice(1));
      if (/^\|[-+]?$/.test(rest) || /^>[-+]?$/.test(rest)) { i++; return block(ind + 1, rest); }
      if (rest !== '') { i++; return scalar(rest); }
      i++; skip(); if (i < L.length && L[i].ind > ind) return value(L[i].ind); if (i < L.length && L[i].ind === ind && L[i].t.startsWith('- ')) return list(ind); return null;
    }
    function map(ind) { const o = {};
      while (true) { skip(); if (i >= L.length || L[i].ind !== ind || L[i].t.startsWith('- ')) break; const m = /^("[^"]*"|'[^']*'|[^:]+?):(?:\s+(.*)|$)/.exec(L[i].t); if (!m) { i++; continue; } const rest = (m[2] || '').trim(); o[scalar(m[1])] = after(/^#/.test(rest) ? '' : rest, ind); }
      return o; }
    function list(ind) { const a = [];
      while (true) { skip(); if (i >= L.length || L[i].ind !== ind || !(L[i].t.startsWith('- ') || L[i].t === '-')) break;
        const rest = L[i].t.replace(/^-\s?/, ''); const m = /^("[^"]*"|[^:"]+?):(?:\s+(.*)|$)/.exec(rest);
        if (!rest) { i++; a.push(value(ind + 1)); continue; }
        // "- - x": a sequence inside a sequence; "- |": a block scalar as an item
        if (/^-(\s|$)/.test(rest)) { const inner = ind + (L[i].t.length - rest.length); L[i] = { ind: inner, t: rest, raw: ' '.repeat(inner) + rest }; a.push(list(inner)); continue; }
        if (/^[|>][-+]?$/.test(rest)) { i++; a.push(block(ind + 1, rest)); continue; }
        if (m && !/^["{[]/.test(rest)) { // "- key: value" starts a mapping whose keys sit at ind + 2
          const inner = ind + (L[i].t.length - rest.length) ; L[i] = { ind: inner, t: rest, raw: ' '.repeat(inner) + rest }; a.push(map(inner)); }
        else { i++; a.push(scalar(rest)); } }
      return a; }
    skip(); return i < L.length ? value(L[i].ind) : null;
  }
  const kv = list => (Array.isArray(list) ? list : []).map(x => ({ name: String(x.name ?? ''), value: x.value == null ? '' : String(x.value), enabled: !x.disabled }));
  function parseYml(text) {
    const d = yaml(text) || {}; const info = d.info || {}; const h = d.http || d.request || null;
    if (!h || info.type === 'folder' || !(h.method || h.url)) return { meta: { name: info.name, seq: info.seq }, folder: true, vars: kv((d.request || {}).variables) };
    const b = h.body || {}; const body = { mode: 'none', json: '', formUrlEncoded: [], text: '' };
    if (b.type === 'json') { body.mode = 'json'; body.json = String(b.data || ''); }
    else if (/form/.test(b.type || '')) { body.mode = 'formUrlEncoded'; body.formUrlEncoded = kv(b.data); }
    else if (b.type === 'text') { body.mode = 'text'; body.text = String(b.data || ''); }
    const a = h.auth; let auth = { mode: 'inherit' };
    if (a && typeof a === 'object') { if (a.type === 'bearer') auth = { mode: 'bearer', bearer: { token: a.token || '' } }; else if (a.type === 'basic') auth = { mode: 'basic', basic: { username: a.username || '', password: a.password || '' } }; else auth = { mode: 'none' }; }
    else if (a === 'none') auth = { mode: 'none' };
    const sc = ((d.runtime || {}).scripts || []); const code = t => sc.filter(s => s.type === t).map(s => s.code || '').join('\n');
    const params = kv(h.params).map((p, k) => Object.assign(p, { type: (h.params[k] || {}).type || 'query' }));
    return { type: 'http', name: info.name || 'request', seq: +info.seq || 1, request: { url: String(h.url || ''), method: String(h.method || 'GET').toUpperCase(), headers: kv(h.headers), params: String(h.url || '').includes('?') ? [] : params, body, auth,
      script: { req: code('before-request'), res: code('after-response') }, vars: {}, assertions: [], tests: code('tests'), docs: String(d.docs || '') } };
  }
  function parseYmlEnv(text, name) { const d = yaml(text) || {}; return { name: d.name || name, variables: (d.variables || []).map(x => ({ name: String(x.name), value: x.value == null ? '' : String(x.value), enabled: !x.disabled, secret: !!x.secret })) }; }

  /* ---------- a folder of files -> collection ---------- */
  // files: [{ path: 'Collection/sub/req.bru', text }]
  function fromFiles(files) {
    const bins = {}; files.filter(f => f.b64).forEach(f => { bins[f.path.replace(/\\/g, '/')] = f; }); // data files next to the requests (@file(...) parts)
    const fs = files.filter(f => !f.b64 && /\.(bru|ya?ml|json)$/i.test(f.path)).map(f => ({ path: f.path.replace(/\\/g, '/'), text: f.text }));
    if (!fs.some(f => /\.(bru|ya?ml)$/i.test(f.path))) throw new Error('No .bru or .yml files in this folder: choose the folder of a Bruno collection');
    const rootFile = fs.find(f => /(^|\/)bruno\.json$/.test(f.path)) || fs.find(f => /(^|\/)opencollection\.ya?ml$/.test(f.path));
    const prefix = rootFile ? rootFile.path.replace(/[^/]*$/, '') : (fs[0].path.match(/^[^/]*\//) || [''])[0];
    let name = prefix.replace(/\/$/, '').split('/').pop() || 'collection';
    if (rootFile && /\.json$/.test(rootFile.path)) { try { name = JSON.parse(rootFile.text).name || name; } catch (e) { /* keep */ } }
    if (rootFile && /ya?ml$/.test(rootFile.path)) { const d = yaml(rootFile.text) || {}; name = (d.info || {}).name || name; }
    const root = { items: [] }; const folders = { '': root }; const envs = [];
    const folderOf = rel => { const parts = rel.split('/').slice(0, -1); let cur = root, key = '';
      parts.forEach(pt => { key += (key ? '/' : '') + pt; if (!folders[key]) { const f = { type: 'folder', name: pt, items: [], seq: 999 }; cur.items.push(f); folders[key] = f; } cur = folders[key]; }); return cur; };
    fs.forEach(f => {
      if (!f.path.startsWith(prefix) || f === rootFile) return; const rel = f.path.slice(prefix.length);
      if (/^environments\//.test(rel)) { const n = rel.replace(/^environments\//, '').replace(/\.(bru|ya?ml|json)$/, ''); envs.push(/\.(bru|json)$/.test(rel) ? parseBruEnv(f.text, n.replace(/\.json$/, '')) : parseYmlEnv(f.text, n)); return; }
      if (!/\.(bru|ya?ml)$/i.test(rel) || /(^|\/)collection\.bru$/.test(rel)) return;
      const it = /\.bru$/.test(rel) ? parseBru(f.text) : parseYml(f.text);
      if (it.folder) { if (/(^|\/)folder\.(bru|ya?ml)$/.test(rel)) { const fo = folderOf(rel.replace(/[^/]*$/, 'x')); if (fo !== root && it.meta.name) fo.name = it.meta.name; if (fo !== root && it.meta.seq) fo.seq = +it.meta.seq; if (fo !== root && it.vars.length) fo.vars = it.vars; } return; }
      ((it.request.body || {}).multipartForm || []).filter(x => x.type === 'file' && x.path).forEach(x => { const dir = f.path.replace(/[^/]*$/, ''); const want = (dir + x.path).split('/').reduce((o, pt) => { if (pt === '..') o.pop(); else if (pt !== '.' && pt !== '') o.push(pt); return o; }, []).join('/'); const b = bins[want] || bins[want.replace(/^\//, '')];
        if (b) Object.assign(x, { b64: b.b64, size: b.size, contentType: b.type || '' }); });
      folderOf(rel).items.push(it);
    });
    const sort = items => { items.sort((x, y) => (x.type === 'folder') - (y.type === 'folder') || (x.seq || 0) - (y.seq || 0) || String(x.name).localeCompare(y.name)); items.forEach(x => { if (x.items) sort(x.items); }); };
    const envOut = []; envs.forEach(e => { const i = envOut.findIndex(x => x.name === e.name); if (i < 0) envOut.push(e); else if (e.variables.length > envOut[i].variables.length) envOut[i] = e; }); // SAP's RPT collection has the same environment as .bru and .json
    sort(root.items); return { name, version: '1', items: root.items, environments: envOut };
  }
  window.APIC_BRU = { fromFiles, parseBru, parseYml, yaml };
})();
