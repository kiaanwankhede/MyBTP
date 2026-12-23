/* SAP Integration Suite: Cloud Integration runtime (message processing of deployed integration flows).
   Walks the deployed model step by step, writes message processing logs (MPL) to S.is.msgs and
   reaches the simulated receivers. Sources: SAP Help "Monitor Message Processing", "Message Status",
   "Message Processing Log", "Define Exception Subprocess", "Simple Expression Language" (camel). */
(function () {
  const IS = window.IS;
  const ST = () => IS.STEPS;
  const st = () => IS.st();
  const rid = n => { const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'; let s = 'AG'; for (let i = 2; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; };
  IS.rid = rid;
  const store = () => { const s = st(); s.msgs = s.msgs || []; s.ds = s.ds || {}; s.vars = s.vars || {}; s.queues = s.queues || {}; s.sec = s.sec || []; s.nr = s.nr || []; s.locks = s.locks || []; return s; };
  IS.rtStore = store;

  /* ---------- XML / JSON helpers ---------- */
  const parseXml = t => { try { const d = new DOMParser().parseFromString(String(t || ''), 'application/xml'); return d.getElementsByTagName('parsererror').length ? null : d; } catch (e) { return null; } };
  const ser = d => new XMLSerializer().serializeToString(d);
  const esc2 = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const tag = k => String(k).replace(/[^A-Za-z0-9_.-]/g, '_').replace(/^([^A-Za-z_])/, '_$1');
  function json2xml(o, name) {
    if (Array.isArray(o)) return o.map(x => json2xml(x, name)).join('');
    if (o && typeof o === 'object') return `<${tag(name)}>${Object.entries(o).map(([k, v]) => json2xml(v, k)).join('')}</${tag(name)}>`;
    return `<${tag(name)}>${o === null ? '' : esc2(o)}</${tag(name)}>`;
  }
  function xml2json(el) {
    const kids = [...el.children]; if (!kids.length) return el.textContent;
    const o = {}; kids.forEach(k => { const v = xml2json(k); if (o[k.nodeName] === undefined) o[k.nodeName] = v; else { if (!Array.isArray(o[k.nodeName])) o[k.nodeName] = [o[k.nodeName]]; o[k.nodeName].push(v); } }); return o;
  }
  IS.json2xml = json2xml; IS.xml2json = xml2json;
  function xpath(body, expr, type) {
    const d = parseXml(body); if (!d) throw new Error('org.xml.sax.SAXParseException: Content is not allowed in prolog. The message body is not XML.');
    const ns = d.documentElement.namespaceURI; const r = d.evaluate(expr, d, ns ? () => ns : null, type === 'bool' ? XPathResult.BOOLEAN_TYPE : type === 'str' ? XPathResult.STRING_TYPE : XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    if (type === 'bool') return r.booleanValue; if (type === 'str') return r.stringValue;
    const out = []; for (let i = 0; i < r.snapshotLength; i++) out.push(r.snapshotItem(i)); return out;
  }

  /* ---------- simple expression language ---------- */
  const two = n => String(n).padStart(2, '0');
  const fmtD = (f, d) => f.replace(/yyyy/g, d.getFullYear()).replace(/MM/g, two(d.getMonth() + 1)).replace(/dd/g, two(d.getDate())).replace(/HH/g, two(d.getHours())).replace(/mm/g, two(d.getMinutes())).replace(/ss/g, two(d.getSeconds())).replace(/SSS/g, String(d.getMilliseconds()).padStart(3, '0'));
  function expr(s, x) {
    return String(s === undefined || s === null ? '' : s).replace(/\$\{([^}]+)\}/g, (m, k) => {
      k = k.trim();
      if (k === 'in.body' || k === 'body' || k === 'bodyAs(String)') return x.body;
      if (k.startsWith('header.')) return x.h[k.slice(7)] !== undefined ? x.h[k.slice(7)] : '';
      if (k.startsWith('in.header.')) return x.h[k.slice(10)] !== undefined ? x.h[k.slice(10)] : '';
      if (k.startsWith('property.')) return x.p[k.slice(9)] !== undefined ? x.p[k.slice(9)] : '';
      if (k.startsWith('exchangeProperty.')) return x.p[k.slice(17)] !== undefined ? x.p[k.slice(17)] : '';
      if (k.startsWith('date:now:')) return fmtD(k.slice(9), new Date());
      if (k === 'camelId') return x.art.aid; if (k === 'exchangeId' || k === 'messageId') return x.msg.id;
      if (k === 'exception.message') return x.err ? x.err.message : ''; if (k === 'exception.stacktrace') return x.err ? `${x.err.message}\n\tat ${x.err.step || 'step'}` : '';
      return '';
    });
  }
  IS.expr = expr;
  // Non-XML router conditions: ${header.a} = 'b', !=, >, <, >=, <=, contains, not contains, in, regex, and/or (SAP Help "Define Router")
  function cond(c, x) {
    const orParts = String(c).split(/\s+or\s+/i);
    return orParts.some(op => op.split(/\s+and\s+/i).every(part => {
      const m = part.trim().match(/^(.+?)\s*(not contains|contains|not in|in|regex|!=|>=|<=|=|>|<)\s*(.+)$/i); if (!m) throw new Error(`Invalid condition: ${part}`);
      const L = expr(m[1].trim(), x); const R = expr(m[3].trim().replace(/^'(.*)'$/, '$1'), x); const op = m[2].toLowerCase();
      const n = v => Number(v); const num = !isNaN(n(L)) && !isNaN(n(R)) && L !== '' && R !== '';
      switch (op) { case '=': return num ? n(L) === n(R) : L === R; case '!=': return num ? n(L) !== n(R) : L !== R; case '>': return n(L) > n(R); case '<': return n(L) < n(R); case '>=': return n(L) >= n(R); case '<=': return n(L) <= n(R);
        case 'contains': return L.includes(R); case 'not contains': return !L.includes(R); case 'in': return R.split(',').map(z => z.trim()).includes(L); case 'not in': return !R.split(',').map(z => z.trim()).includes(L); case 'regex': return new RegExp(R).test(L); }
      return false; }));
  }
  IS.cond = cond;

  /* ---------- receivers (simulated systems) ---------- */
  const CRED_TYPES = { Basic: 'User Credentials', 'OAuth2 Client Credentials': 'OAuth2 Client Credentials', 'OAuth2 SAML Bearer Assertion': 'OAuth2 SAML Bearer Assertion', 'OAuth2 Authorization Code': 'OAuth2 Authorization Code', 'OAuth2 Password Credentials': 'OAuth2 Password Credentials' };
  class RtError extends Error { constructor(msg, code) { super(msg); this.code = code; } }
  IS.RtError = RtError;
  IS.mqOn = () => !!(((IS.st().caps.ci || {}).cfg || {}).mq);
  IS.pkgOfArt = a => IS.st().pkgs.find(p => p.id === a._pkg || p.arts.includes(a));
  IS.scriptOf = (m, file) => { if (!file) return ''; if (String(file).startsWith('global:')) { const [aid, nm] = file.slice(7).split('/'); const sc = IS.allArts().find(z => z.aid === aid); const it = sc && (sc.data.scripts || []).find(z => z.name === nm); return it ? it.code || it.content || '' : ''; } const v = (m.res.script || {})[file]; return typeof v === 'string' ? v : (v && (v.code || v.content)) || ''; };
  function credCheck(cfg) {
    const need = cfg.authn && CRED_TYPES[cfg.authn] || (cfg.authn === undefined && cfg.cred ? 'User Credentials' : '');
    if (!need && !cfg.cred) return;
    if (cfg.authn && !CRED_TYPES[cfg.authn]) { if (cfg.authn === 'Client Certificate' && cfg.alias && !IS.keyAliases().includes(cfg.alias.toLowerCase())) throw new RtError(`java.security.UnrecoverableKeyException: The keystore does not contain a key pair with alias '${cfg.alias}'.`); return; }
    const name = String(cfg.cred || '').trim(); if (!name) throw new RtError('java.lang.IllegalArgumentException: Credential name is empty.');
    const c = store().sec.find(z => z.name === name);
    if (!c) throw new RtError(`java.lang.IllegalStateException: No credentials for alias '${name}' found. Deploy a security material of type ${need} with this name (Monitor › Manage Security › Security Material).`);
    if (need && c.type !== need && !(need === 'User Credentials' && c.type === 'User Credentials')) throw new RtError(`java.lang.IllegalStateException: The security material '${name}' has the type ${c.type}, but the adapter expects ${need}.`);
  }
  function hostOf(addr) { const m = String(addr || '').match(/^(?:[a-z]+:\/\/)?([^/:?#]+)/i); return m ? m[1] : ''; }
  IS.hostOf = hostOf;
  function onPrem(cfg, sa) {
    if (cfg.proxy !== 'On-Premise') return;
    const loc = cfg.loc || ''; const ccs = (window.C && C.ccList && sa) ? C.ccList(sa) : (sa && sa.connectors) || [];
    const cc = ccs.find(c => (c.loc || '') === loc && c.status === 'Connected');
    if (!cc) throw new RtError(`java.net.ConnectException: Connection refused. No Cloud Connector is connected to subaccount ${sa ? sa.name : ''}${loc ? ` with location ID ${loc}` : ''}. Check Connectivity › Cloud Connectors in the cockpit.`);
    const h = hostOf(cfg.addr); const map = (cc.maps || []).find(mp => mp.vhost === h);
    if (!map) throw new RtError(`HTTP 503 Service Unavailable: The Cloud Connector has no mapping for the virtual host ${h}. Add a system mapping in the Cloud Connector.`, 503);
  }
  function receiver(chan, x, name) {
    const cfg = chan.cfg || {}; const ad = chan.adapter; const sa = IS.access().sa;
    const addr = expr(cfg.addr || cfg.url || '', x); const h = hostOf(addr);
    x.log('Receiver call', `${ad} › ${addr || '(no address)'}`);
    if (['ProcessDirect'].includes(ad)) { // calls another deployed flow on the tenant
      const tgt = IS.allArts().find(a2 => a2.rt && a2.rt.status === 'Started' && ((a2.rt.snap || {}).chans || []).some(c => c.adapter === 'ProcessDirect' && (c.cfg.addr || '') === (cfg.addr || '') && a2.rt.snap.parts.some(p => p.id === c.from)));
      if (!tgt) throw new RtError(`No consumers available on endpoint: direct-vm://${cfg.addr}. Deploy an integration flow with a ProcessDirect sender channel and this address.`);
      const r = run(tgt, { body: x.body, headers: { ...x.h } }, { pred: x.msg.id, corr: x.msg.corr }); if (r.msg.status !== 'Completed') throw new RtError(`The called integration flow ${tgt.name} failed: ${r.msg.err || r.msg.status}`);
      return { body: r.body, code: 200, headers: r.headers };
    }
    if (ad === 'JMS' || ad === 'AMQP' || ad === 'Kafka') {
      const qn = expr(cfg.queue || cfg.topic || cfg.qn || 'Queue', x);
      if (ad === 'JMS') { if (!IS.mqOn()) throw new RtError('com.sap.it.rt.adapter.jms: Message queues are not enabled. Enable them in Manage Capabilities › Build Integration Scenarios › Enable Message Queues.'); const q = (store().queues[qn] = store().queues[qn] || { name: qn, msgs: [], created: now() }); q.msgs.push({ id: rid(28), at: now(), body: x.body, headers: { ...x.h }, status: 'Waiting', retry: 0, from: x.msg.id }); setTimeout(() => IS.jmsDeliver(qn), 1200); }
      return { body: x.body, code: 200 };
    }
    if (!h && !['Data Store', 'XI'].includes(ad)) throw new RtError(`java.lang.IllegalArgumentException: Address is not set for the ${ad} receiver channel.`);
    if (h && !/\./.test(h) && cfg.proxy !== 'On-Premise' && h !== 'localhost') throw new RtError(`java.net.UnknownHostException: ${h}: Name or service not known`);
    if (/(^|\.)unknown|invalid/.test(h)) throw new RtError(`java.net.UnknownHostException: ${h}`);
    onPrem(cfg, sa); credCheck(cfg);
    if (ad === 'SFTP' || ad === 'FTP') { if (ad === 'SFTP') { const kh = store().sec.filter(z => z.type === 'Known Hosts (SSH)').some(z => (z.hosts || []).some(e => e.host === h)); if (!kh) throw new RtError(`com.jcraft.jsch.JSchException: UnknownHostKey: ${h}. Add the host key of ${h} to a Known Hosts (SSH) security material named known.hosts.`); }
      return { body: x.body, code: 200 }; }
    if (/fail|error|\/500/.test(addr)) throw new RtError(`com.sap.it.rt.adapter.http.api.exception.HttpResponseException: An internal server error occured: Internal Server Error. The HTTP response code is 500. Received from ${addr}`, 500);
    if (/notfound|\/404/.test(addr)) throw new RtError(`com.sap.it.rt.adapter.http.api.exception.HttpResponseException: An internal server error occured: Not Found. The HTTP response code is 404.`, 404);
    if (/denied|\/401|\/403/.test(addr)) throw new RtError(`com.sap.it.rt.adapter.http.api.exception.HttpResponseException: An internal server error occured: Unauthorized. The HTTP response code is 401.`, 401);
    if (ad.startsWith('OData') || ad === 'SuccessFactors OData V2') {
      const ent = String(cfg.path || cfg.apath || 'Products').split('?')[0].replace(/\(.*$/, '').replace(/^\//, '') || 'Products';
      const rows = sampleRows(addr, ent, cfg.qopt || '');
      if ((cfg.op || 'Query(GET)').startsWith('Query') || cfg.method === 'GET') return { body: `<${tag(ent)}>${rows.map(r => json2xml(r, String(ent).replace(/s$/, ''))).join('')}</${tag(ent)}>`, code: 200, headers: { 'Content-Type': 'application/xml' } };
      return { body: x.body, code: 201 };
    }
    if (ad === 'Mail') return { body: x.body, code: 250 };
    if (ad === 'IDoc' || ad === 'SOAP 1.x' || ad === 'SAP RM' || ad === 'XI') return { body: ad === 'IDoc' ? `<ns2:IdocAssign xmlns:ns2="urn:sap-com:document:sap:idoc:soap:messages"><TabNam>EDI_DC40</TabNam><DbId>00000000${Math.floor(Math.random() * 9e7 + 1e7)}</DbId></ns2:IdocAssign>` : x.body, code: 200, headers: { 'Content-Type': 'text/xml' } };
    // HTTP and the rest: a generic REST service
    const method = cfg.method === 'Dynamic' ? (x.h.CamelHttpMethod || 'POST') : (cfg.method || 'POST');
    if (method === 'GET') return { body: JSON.stringify({ status: 'OK', source: h, items: [{ id: 1001, name: 'Sample record' }] }), code: 200, headers: { 'Content-Type': 'application/json' } };
    return { body: JSON.stringify({ status: 'Created', id: String(Math.floor(Math.random() * 9e5 + 1e5)), receivedBytes: String(x.body || '').length }), code: method === 'POST' ? 201 : 200, headers: { 'Content-Type': 'application/json' } };
  }
  function sampleRows(addr, ent, q) {
    const svc = IS.ODATA && Object.values(IS.ODATA).find(z => z.match.test(addr)); const fields = (svc && svc.ents[ent]) || ['ID', 'Name'];
    const top = Number((/\$top=(\d+)/.exec(q) || [])[1]) || 3; const sel = (/\$select=([^&]+)/.exec(q) || [])[1]; const use = sel ? sel.split(',').filter(f => fields.includes(f)) : fields.slice(0, 8);
    const val = (f, i) => /Id$|ID$/.test(f) ? String(1000 + i + 1) : /Price|Amount|Weight|Dimension/.test(f) ? (12.5 * (i + 1)).toFixed(2) : /Currency/.test(f) ? 'EUR' : /Date|At$/.test(f) ? '2026-12-0' + (i + 1) + 'T10:00:00' : /Email/.test(f) ? `customer${i + 1}@example.com` : /Country/.test(f) ? ['DE', 'US', 'IN'][i % 3] : `${f} ${i + 1}`;
    return Array.from({ length: Math.min(top, 10) }, (_, i) => Object.fromEntries(use.map(f => [f, val(f, i)])));
  }
  IS.sampleRows = (a, e, q) => sampleRows(a, e, q);
  IS.keyAliases = () => (store().keys || IS.KEYSTORE_SEED || []).map(k => String(k.alias).toLowerCase());

  /* ---------- step handlers ---------- */
  function mod(rows, target, x, isHdr) {
    (rows || []).forEach(r => { const n = expr(r.name, x); if (!n) return; if (r.action === 'Delete') { if (n.includes('*')) { const re = new RegExp('^' + n.replace(/\*/g, '.*') + '$'); Object.keys(target).forEach(k => { if (re.test(k)) delete target[k]; }); } else delete target[n]; return; }
      let v; switch (r.src) { case 'Header': v = x.h[r.val]; break; case 'Property': case 'Exchange Property': v = x.p[r.val]; break; case 'XPath': try { v = xpath(x.body, r.val, 'str'); } catch (e) { throw new RtError(e.message); } break; case 'Expression': v = expr(r.val, x); break; case 'Global Variable': case 'Local Variable': v = (store().vars[r.val] || {}).value; break; case 'Number Range': { const nr = store().nr.find(z => z.name === r.val); if (!nr) throw new RtError(`Number range ${r.val} does not exist`); nr.cur = (nr.cur || Number(nr.min) - 1) + 1; if (nr.cur > Number(nr.max)) { if (nr.rotate) nr.cur = Number(nr.min); else throw new RtError(`Number range ${r.val} is exhausted`); } v = String(nr.cur).padStart(Number(nr.len) || 0, '0'); break; } default: v = expr(r.val, x); }
      if ((v === undefined || v === '') && r.def) v = r.def; target[n] = v === undefined ? '' : v; void isHdr; });
  }
  function exec(n, x) {
    const c = n.cfg || {}; const t = n.t;
    switch (t) {
      case 'contentModifier': mod(c.hdrs, x.h, x, true); mod(c.props, x.p, x); if (c.body) x.body = c.btype === 'Constant' ? c.body : expr(c.body, x); break;
      case 'jsonToXml': { let o; try { o = JSON.parse(x.body); } catch (e) { throw new RtError('com.sap.it.rt.adapter.json: The message body is not valid JSON. ' + e.message); } const keys = o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o) : [];
        x.body = c.root || keys.length !== 1 ? json2xml(o, c.rootName || 'root') : json2xml(o[keys[0]], keys[0]); x.h['Content-Type'] = 'application/xml'; break; }
      case 'xmlToJson': { const d = parseXml(x.body); if (!d) throw new RtError('com.sap.it.rt.xml2json: The message body is not XML.'); const r = d.documentElement; x.body = JSON.stringify(c.suppress ? xml2json(r) : { [r.nodeName]: xml2json(r) }); x.h['Content-Type'] = 'application/json'; break; }
      case 'xmlToCsv': { const d = parseXml(x.body); if (!d) throw new RtError('The message body is not XML.'); const rows = c.path ? xpath(x.body, c.path) : [...d.documentElement.children]; const sep = c.sep === 'Tab' ? '\t' : c.sep === 'Semicolon' ? ';' : ','; const cols = rows[0] ? [...rows[0].children].map(e => e.nodeName) : [];
        x.body = (c.hdr ? cols.join(sep) + '\n' : '') + rows.map(r => [...r.children].map(e => e.textContent).join(sep)).join('\n'); break; }
      case 'csvToXml': { const lines = String(x.body).split(/\r?\n/).filter(Boolean); const sep = c.sep === 'Semicolon' ? ';' : c.sep === 'Tab' ? '\t' : ','; const hdr = c.header ? lines.shift().split(sep) : null;
        x.body = `<root>${lines.map(l => `<record>${l.split(sep).map((v, i) => `<${tag(hdr ? hdr[i] : 'field' + (i + 1))}>${esc2(v)}</${tag(hdr ? hdr[i] : 'field' + (i + 1))}>`).join('')}</record>`).join('')}</root>`; break; }
      case 'encoder': if (/Base64/.test(c.type || 'Base64 Encode')) x.body = btoa(unescape(encodeURIComponent(x.body))); else if (/MIME/.test(c.type || '')) x.body = `--boundary\r\nContent-Type: application/octet-stream\r\n\r\n${x.body}\r\n--boundary--`; break;
      case 'decoder': if (/Base64/.test(c.type || 'Base64 Decode')) { try { x.body = decodeURIComponent(escape(atob(String(x.body).trim()))); } catch (e) { throw new RtError('java.lang.IllegalArgumentException: Illegal base64 character in message body'); } } break;
      case 'filter': { const nodes = xpath(x.body, c.xpath || '/'); if (c.vtype === 'Boolean') x.body = String(nodes.length > 0); else if (c.vtype === 'String') x.body = nodes.map(e => e.textContent).join(''); else x.body = nodes.map(e => e.nodeType === 1 ? ser(e) : e.textContent).join(''); break; }
      case 'xmlModifier': if (c.rmDecl) x.body = String(x.body).replace(/^<\?xml[^>]*\?>\s*/, ''); break;
      case 'digest': { let h2 = 0; const s = String(x.body); for (let i = 0; i < s.length; i++) h2 = (h2 * 31 + s.charCodeAt(i)) >>> 0; x.h[c.target || 'SapMessageDigest'] = btoa(String(h2)).replace(/=/g, ''); break; }
      case 'groovy': case 'js': { const coll = IS.scriptOf && IS.scriptOf(x.model, c.file); const src = coll || ''; x.log('Script', `${c.file || '(no file)'} › ${c.fn || 'processData'}`);
        if (/throw\s+new\s+\w*(Exception|Error)\(\s*["']([^"']*)/.test(src)) throw new RtError(RegExp.$2 || 'Script threw an exception');
        // common script patterns: message.setHeader("k", "v"), message.setProperty("k", "v"), message.setBody("...")
        src.replace(/setHeader\(\s*["']([^"']+)["']\s*,\s*["']([^"']*)["']\s*\)/g, (m, k, v) => { x.h[k] = v; return m; });
        src.replace(/setProperty\(\s*["']([^"']+)["']\s*,\s*["']([^"']*)["']\s*\)/g, (m, k, v) => { x.p[k] = v; return m; });
        const sb = src.match(/setBody\(\s*["']([^"']*)["']\s*\)/); if (sb) x.body = sb[1];
        if (/addCustomHeaderProperty\(\s*["']([^"']+)["']\s*,\s*["']([^"']*)["']/.test(src)) x.msg.chp.push([RegExp.$1, RegExp.$2]);
        break; }
      case 'dsWrite': { const ds = expr(c.ds || 'DataStore', x); const id = expr(c.entry, x) || rid(16); const S2 = store(); const d = (S2.ds[ds] = S2.ds[ds] || { name: ds, vis: c.vis || 'Integration Flow', art: x.art.aid, entries: [] });
        const old = d.entries.findIndex(e => e.id === id); if (old >= 0 && !c.over) throw new RtError(`com.sap.it.op.agent.api.DataStoreException: Entry with ID ${id} already exists in data store ${ds}. Select "Overwrite Existing Message" or use another entry ID.`);
        const e = { id, at: now(), due: new Date(Date.now() + (Number(c.alert) || 2) * 86400000).toISOString(), expires: new Date(Date.now() + (Number(c.expire) || 90) * 86400000).toISOString(), body: x.body, headers: c.hdrs ? { ...x.h } : {}, msg: x.msg.id };
        if (old >= 0) d.entries[old] = e; else d.entries.push(e); break; }
      case 'dsGet': { const ds = expr(c.ds || 'DataStore', x); const id = expr(c.entry, x); const d = store().ds[ds]; const e = d && d.entries.find(z => z.id === id);
        if (!e) { if (c.throw) throw new RtError(`com.sap.it.op.agent.api.DataStoreException: Entry with ID ${id} does not exist in data store ${ds}.`); x.body = ''; break; } x.body = e.body; if (c.del) d.entries.splice(d.entries.indexOf(e), 1); break; }
      case 'dsSelect': { const ds = expr(c.ds || 'DataStore', x); const d = store().ds[ds]; const list = d ? d.entries.slice(0, Number(c.n) || 1) : [];
        x.body = `<messages>${list.map(e => `<message id="${esc2(e.id)}">${String(e.body).replace(/^<\?xml[^>]*\?>/, '')}</message>`).join('')}</messages>`; if (c.del && d) d.entries = d.entries.filter(e => !list.includes(e)); break; }
      case 'dsDelete': { const ds = expr(c.ds || 'DataStore', x); const d = store().ds[ds]; if (d) { const id = expr(c.entry, x); d.entries = id ? d.entries.filter(e => e.id !== id) : []; } break; }
      case 'writeVars': (c.vars || []).forEach(v => { const val = v.src === 'Header' ? x.h[v.val] : v.src === 'Property' ? x.p[v.val] : v.src === 'XPath' ? xpath(x.body, v.val, 'str') : expr(v.val, x); const key = v.global ? v.name : `${x.art.aid}/${v.name}`; store().vars[key] = { name: v.name, value: val, global: !!v.global, art: x.art.aid, at: now() }; }); break;
      case 'persist': x.msg.persist.push({ step: c.stepId || n.cfg.name, body: x.body }); break;
      case 'xmlValidator': if (!parseXml(x.body)) throw new RtError('org.xml.sax.SAXParseException: The message is not valid against the XML schema (not well-formed XML).'); break;
      case 'idMapping': x.h.SAP_IdMapping = expr(c.srcid, x); break;
      case 'messageMapping': case 'operationMapping': case 'xsltMapping': if (!parseXml(x.body)) throw new RtError(`com.sap.xi.mapping.camel.XiMappingException: The input of the mapping ${n.cfg.name} is not XML.`); break;
      default: break; // security steps, EDI steps, splitters handled in walk or with no visible effect on the dummy payload
    }
  }

  IS.execStep = exec; // one step outside of a flow: the integration steps of API artifacts

  /* ---------- the walker ---------- */
  function walk(seq, x, depth = 0) {
    const m = x.model;
    for (let i = 0; i < seq.length; i++) {
      const n = m.nodes[seq[i]]; if (!n) continue; const s = ST()[n.t]; if (!s) continue;
      if (x.stopAt && x.stopAt === n.id) { x.msg.trace.push({ id: n.id, step: 'End Point', before: { h: { ...x.h }, p: { ...x.p }, body: x.body } }); return 'stop'; }
      const t0 = x.clock; x.clock += 3 + Math.floor(Math.random() * 25);
      x.step(n, t0);
      if (x.snap) x.snap(n);
      if (n.t === 'errEnd') throw Object.assign(new RtError(x.err ? x.err.message : 'Error End event reached'), { handled: true });
      if (n.t === 'escalation') { x.escalated = true; return 'end'; }
      if (n.t === 'terminate') return 'end';
      if (n.t === 'endMsg' || n.t === 'endEvent') { const ch = m.chans.find(c => c.from === n.id); if (ch) { const r = receiver(ch, x, n.cfg.name); x.receiver = m.parts.find(p => p.id === ch.to)?.name; void r; } return 'end'; }
      if (s.call === 'sync' || s.call === 'async') { const ch = m.chans.find(c => c.from === n.id); if (!ch) throw new RtError(`${n.cfg.name}: no receiver channel`); const r = x.sim ? simResp(n, x) : receiver(ch, x, n.cfg.name); x.receiver = m.parts.find(p => p.id === ch.to)?.name;
        if (n.t === 'requestReply') { x.body = r.body; Object.assign(x.h, r.headers || {}); x.h.CamelHttpResponseCode = String(r.code || 200); }
        else if (n.t === 'contentEnricher') { x.body = `<multimap:Messages xmlns:multimap="http://sap.com/xi/XI/SplitAndMerge"><message1>${String(x.body).replace(/^<\?xml[^>]*\?>/, '')}</message1><message2>${String(r.body).replace(/^<\?xml[^>]*\?>/, '')}</message2></multimap:Messages>`; }
        continue; }
      if (n.t === 'pollEnrich') { const ch = m.chans.find(c => c.to === n.id); if (ch) { credCheck(ch.cfg || {}); x.body = x.body || '<file>polled content</file>'; } continue; }
      if (['processCall', 'loopCall', 'idemCall'].includes(n.t)) { const lip = m.pools.find(p => p.id === n.cfg.lip); if (!lip) throw new RtError(`${n.cfg.name}: the local integration process is missing`);
        if (n.t === 'idemCall') { const key = expr(n.cfg.mid, x); const S2 = store(); S2.idem = S2.idem || {}; const k = x.art.aid + '|' + key; if (S2.idem[k] && n.cfg.skip !== false) { x.p.CamelDuplicateMessage = 'true'; x.log('Idempotent Process Call', `Duplicate message ID ${key}: local process skipped`); continue; } S2.idem[k] = now(); }
        const runs = n.t === 'loopCall' ? Math.max(1, Math.min(Number(n.cfg.max) || 1, 5)) : 1;
        for (let r = 0; r < runs; r++) { if (n.t === 'loopCall' && n.cfg.cond && r > 0) { try { if (!xpath(x.body, n.cfg.cond, 'bool')) break; } catch (e) { break; } } walk(lip.seq, x, depth + 1); } continue; }
      if (n.br) { // router / multicast
        if (n.t === 'router') { const b = n.br.find(br => !br.def && br.cond && (br.etype === 'Non-XML' ? cond(br.cond, x) : (() => { try { return xpath(x.body, br.cond, 'bool'); } catch (e) { throw new RtError(e.message); } })())) || n.br.find(br => br.def);
          if (!b) throw new RtError('No route matched and no default route');
          if (b.def && n.cfg.throw === 'Raise Error') throw new RtError(`${n.cfg.name}: no route condition matched (Default Route set to Raise Error)`);
          x.log('Router', `Route taken: ${b.name}${b.def ? ' (default)' : ''}`); const r = walk(b.seq, x, depth + 1); if (r === 'end' || r === 'stop') return r; continue; }
        const snapBody = x.body; let res; n.br.forEach(b => { x.body = snapBody; res = walk(b.seq, x, depth + 1); }); if (res === 'end' || res === 'stop') return res; continue;
      }
      if (/Splitter$/.test(n.t)) { let parts = 1; try { parts = n.cfg.xpath ? xpath(x.body, n.cfg.xpath).length : (parseXml(x.body) ? parseXml(x.body).documentElement.children.length : 1); } catch (e) { parts = 1; } x.p.CamelSplitSize = String(parts); x.log(s.l, `Message split into ${parts} part${parts === 1 ? '' : 's'}`); continue; }
      exec(n, x);
    }
    return 'next';
  }
  function simResp(n, x) { const r = (x.simResp || {})[n.id]; if (!r) throw new RtError(`Simulation stopped at ${n.cfg.name}: the step calls an external system. Add a Simulation Response to the step, or set the end point before it.`); return { body: r.body, code: 200, headers: r.headers || {} }; }

  /* ---------- run: one message through a deployed integration flow ---------- */
  function run(a, req = {}, o = {}) {
    const S2 = store(); const model = o.model || (a.rt && a.rt.snap) || a.model; const t0 = Date.now();
    const msg = { id: rid(28), corr: o.corr || rid(28), pred: o.pred || '', art: a.aid, artId: a.id, artName: a.name, pkg: (IS.pkgOfArt && IS.pkgOfArt(a) || {}).name || '', type: 'Integration Flow', status: 'Processing', start: new Date(t0).toISOString(), level: (a.rt && a.rt.log) || 'Info', sender: '', receiver: '', mtype: '', appId: '', custom: '', err: '', steps: [], trace: [], chp: [], persist: [], att: [], trigger: o.trigger || 'HTTP', runtime: 'Cloud Integration' };
    const x = { model, art: a, msg, body: req.body === undefined ? '' : String(req.body), h: { ...(req.headers || {}) }, p: { SAP_MessageProcessingLogID: msg.id, ...(req.props || {}) }, clock: 0, sim: !!o.sim, simResp: o.simResp, stopAt: o.stopAt,
      log: (step, info) => msg.steps.push({ ms: x.clock, step, type: 'Info', info }),
      step: (n, at) => { msg.steps.push({ ms: at, step: n.cfg.name, type: ST()[n.t].l, id: n.id }); if (msg.level === 'Trace' || o.sim) msg.trace.push({ id: n.id, step: n.cfg.name, before: { h: { ...x.h }, p: { ...x.p }, body: x.body } }); } };
    if (o.snap) x.snap = o.snap;
    const ip = model.pools.find(p => p.kind === 'ip'); let result = 'next';
    try {
      if (!ip) throw new RtError('The integration flow has no integration process');
      let seq = ip.seq; if (o.startAt) { const fs = IS.seqFrom ? IS.seqFrom(model, o.startAt) : null; if (fs) seq = fs; }
      result = walk(seq, x);
      msg.status = x.escalated ? 'Escalated' : 'Completed';
    } catch (e) {
      x.err = { message: e.message, step: (msg.steps[msg.steps.length - 1] || {}).step };
      msg.err = e.message; msg.code = e.code || 500; msg.steps.push({ ms: x.clock, step: x.err.step || 'Integration Process', type: 'Error', info: e.message, error: true });
      if (ip && ip.esp && !e.handled && !o.sim) { msg.steps.push({ ms: x.clock, step: ip.esp.name || 'Exception Subprocess', type: 'Exception Subprocess', info: 'Exception caught' }); try { walk(ip.esp.seq, x, 1); } catch (e2) { msg.err = e2.message; } }
      msg.status = 'Failed';
    }
    // headers that set MPL attributes (SAP Help "Headers and Exchange Properties Provided by the Integration Framework")
    msg.sender = x.h.SAP_Sender || (model.parts.find(p => p.kind === 's') || {}).name || ''; msg.receiver = x.h.SAP_Receiver || x.receiver || ''; msg.mtype = x.h.SAP_MessageType || ''; msg.appId = x.h.SAP_ApplicationID || ''; msg.custom = x.p.SAP_MessageProcessingLogCustomStatus || '';
    msg.dur = Math.max(5, x.clock) + Math.floor(Math.random() * 40); msg.end = new Date(t0 + msg.dur).toISOString();
    msg.size = Math.max(String(req.body === undefined ? '' : req.body).length, String(x.body || '').length); // largest payload seen (Inspect: memory, temporary storage)
    if (!o.sim) { S2.msgs.unshift(msg); if (S2.msgs.length > 400) S2.msgs.length = 400; if (a.rt) { a.rt.last = msg.end; } save(); }
    return { msg, body: x.body, headers: x.h, props: x.p, code: msg.status === 'Completed' ? Number(x.h.CamelHttpResponseCode || 200) : (msg.code || 500), result, trace: msg.trace };
  }
  IS.run = run;

  /* ---------- inbound: an HTTP call to a tenant endpoint ---------- */
  IS.inbound = (url, req) => {
    const u = String(url || '').trim(); const m = u.match(/^https:\/\/([^/]+)(\/(?:http|cxf|as2\/as2))(\/[^?#]*)?/);
    if (!m) return { code: 404, body: 'Not Found', note: 'The URL is not a Cloud Integration runtime endpoint.' };
    if (!m[1].startsWith(IS.st().tenant + '.')) return { code: 404, body: `Could not resolve host ${m[1]}` };
    const path = m[3] || ''; const prefix = m[2];
    const a = IS.allArts().find(z => z.rt && z.rt.endpoint && z.rt.endpoint.endsWith(prefix + path));
    if (!a) return { code: 404, body: `<!doctype html><title>404</title><h1>No endpoint</h1><p>No consumers available on endpoint ${path}. Check that the integration flow is deployed and started.</p>`, note: 'No deployed integration flow listens on this address.' };
    if (a.rt.status !== 'Started') return { code: 503, body: `The integration flow ${a.name} is ${a.rt.status}.` };
    const ch = a.rt.snap.chans.find(c => a.rt.snap.parts.some(p => p.id === c.from));
    if (req.auth !== 'ok') return { code: 401, body: 'Unauthorized', note: `The sender channel uses ${ch && ch.cfg.auth === 'Client Certificate' ? 'client certificate' : `role-based authentication (role ${(ch && ch.cfg.role) || 'ESBMessaging.send'})`}. Call it with the credentials of a service key of SAP Process Integration Runtime (plan integration-flow).` };
    if (ch && ch.cfg.csrf && !['GET', 'HEAD'].includes(req.method) && !req.csrf) return { code: 403, body: 'CSRF token validation failed', note: 'CSRF Protected is selected in the HTTPS sender channel. Fetch a token first with a GET request and the header X-CSRF-Token: Fetch, then send it back.' };
    if (ch && ch.cfg.body && String(req.body || '').length > Number(ch.cfg.body) * 1024 * 1024) return { code: 413, body: 'Request Entity Too Large' };
    const r = run(a, { body: req.body, headers: { ...(req.headers || {}), CamelHttpMethod: req.method, CamelHttpUri: u, CamelHttpPath: path } }, { trigger: 'HTTP' });
    if (r.msg.status === 'Failed') return { code: 500, body: `Internal Server Error\nMessage processing failed. MPL ID ${r.msg.id}\n${r.msg.err}`, msg: r.msg };
    return { code: r.code, body: r.body, headers: Object.fromEntries(Object.entries(r.headers).filter(([k]) => !/^Camel|^SAP_/.test(k))), msg: r.msg };
  };
  IS.csrfFetch = () => rid(24);

  /* ---------- JMS delivery and timers ---------- */
  IS.jmsDeliver = qn => {
    const q = store().queues[qn]; if (!q) return;
    const consumer = IS.allArts().find(a => a.rt && a.rt.status === 'Started' && ((a.rt.snap || {}).chans || []).some(c => c.adapter === 'JMS' && a.rt.snap.parts.some(p => p.id === c.from) && (c.cfg.queue || c.cfg.qn || 'Queue') === qn));
    if (!consumer) return;
    q.msgs.filter(mm => mm.status === 'Waiting').forEach(mm => { const r = run(consumer, { body: mm.body, headers: mm.headers }, { trigger: 'JMS', pred: mm.from }); if (r.msg.status === 'Completed') q.msgs.splice(q.msgs.indexOf(mm), 1); else { mm.retry++; mm.status = mm.retry >= 5 ? 'Blocked' : 'Waiting'; mm.err = r.msg.err; } });
    save(); if (location.hash.startsWith('#/integration-suite')) render();
  };
  const timerDue = (a, nowMs) => {
    const tm = Object.values(a.rt.snap.nodes || {}).find(n => n.t === 'timer'); /* value mappings, API proxies and MCP servers have no steps */ if (!tm) return false; const c = tm.cfg || {};
    const last = a.rt.lastTimer ? Date.parse(a.rt.lastTimer) : 0;
    if (!c.repeat || c.repeat === 'Run Once') return !a.rt.lastTimer;
    if (c.repeat === 'Schedule on Day' || c.repeat === 'Schedule on Week' || c.repeat === 'Schedule to Recur' || c.repeat === 'Advanced') { const every = /(\d+)\s*(second|minute|hour)/i.exec(c.every || '1 minute') || [0, 1, 'minute']; const step = Number(every[1]) * ({ second: 1000, minute: 60000, hour: 3600000 }[every[2].toLowerCase()] || 60000); return nowMs - last >= Math.max(step, 30000); }
    return nowMs - last >= 3600000;
  };
  // a flow with a short interval must not push the other messages out of the list: its newest 60 stay
  const trimTimer = () => { const l = store().msgs; const id = (l[0] || {}).artId; const own = l.filter(m => m.artId === id && m.trigger === 'Timer'); own.slice(60).forEach(m => l.splice(l.indexOf(m), 1)); };
  IS.tick = () => {
    if (typeof S === 'undefined' || !S || !S.is) return; const t = Date.now(); let any = false;
    IS.allArts().forEach(a => { if (a.rt && a.rt.status === 'Started' && a.rt.snap && timerDue(a, t)) { a.rt.lastTimer = new Date(t).toISOString(); run(a, { body: '' }, { trigger: 'Timer' }); trimTimer(); any = true; } if (a.rt && a.rt.log === 'Trace' && a.rt.traceUntil && Date.parse(a.rt.traceUntil) < t) { a.rt.log = a.rt.logBefore || 'Info'; a.rt.traceUntil = null; any = true; } });
    if (any) { save(); if (location.hash.startsWith('#/integration-suite/monitor') && !$('.overlay')) render(); }
  };
  setInterval(() => { try { IS.tick(); } catch (e) { console.error(e); } }, 15000);
  IS.onDeploy = a => setTimeout(() => { try { IS.tick(); } catch (e) { console.error(e); } }, 3300);
})();
