/* SAP Integration Suite, API Management: Design › APIs (APIs, Products, Policy Templates), API proxy editor
   (Overview, Proxy Endpoint, Target Endpoint, Resources, Revisions), policy designer (flows, policy palette,
   payload editor, scripts, policy templates), products, and Configure › APIs (API Providers, Key Value Maps,
   Certificates). Runtime, Test, Monitor › APIs and Engage are in is-apirt.js.
   Sources: SAP Help "SAP API Management in the Cloud Foundry Environment": "Create an API Proxy", "...by Referring
   to an API Provider System", "...by Providing a Direct Target Endpoint URL", "...Based on an Existing API Proxy",
   "Edit an API Proxy", "Policies", "Policy Types" (+ one page per policy), "Create a Policy", "Create a Script",
   "Flow", "Condition Strings", "Create a Policy Template", "Apply a Policy Template", "API Revisions", "API Proxy
   States", "Deploy an API Proxy", "Copy an API Proxy", "Create a Product", "Create an API Provider", "Key Value Map",
   "Manage Certificates", "Proxy Endpoint Properties", "Target Endpoint Properties". */
'use strict';
(function () {
  const IS = window.IS; const H = IS.H; const I = IS.I; const B = (...a) => IS.B(...a);
  const UI = () => { IS.ui.ap = IS.ui.ap || {}; return IS.ui.ap; };
  const D = () => IS.st();
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- policy catalog (SAP Help "Policy Types") ---------- */
  const NS = 'xmlns="http://www.sap.com/apimgmt"';
  const head = (tag, extra = '', async = 'false') => `<${tag} async="${async}" continueOnError="false" enabled="true" ${extra}${NS}>`;
  const POL = {
    'Security Policies': {
      'Access Control': ['AccessControl', `${head('AccessControl')}\n\t<IPRules noRuleMatchAction="Allow">\n\t\t<MatchRule action="Deny">\n\t\t\t<SourceAddress mask="32">198.51.100.7</SourceAddress>\n\t\t</MatchRule>\n\t</IPRules>\n</AccessControl>`],
      'Basic Authentication': ['BasicAuthentication', `${head('BasicAuthentication', '', 'true')}\n\t<Operation>Encode</Operation>\n\t<IgnoreUnresolvedVariables>false</IgnoreUnresolvedVariables>\n\t<User ref="private.username"></User>\n\t<Password ref="private.password"></Password>\n\t<AssignTo createNew="true">request.header.Authorization</AssignTo>\n</BasicAuthentication>`],
      'Decode JWT': ['DecodeJWT', `${head('DecodeJWT')}\n\t<Source>request.header.authorization</Source>\n</DecodeJWT>`],
      'Generate JWT': ['GenerateJWT', `${head('GenerateJWT')}\n\t<Algorithm>HS256</Algorithm>\n\t<SecretKey>\n\t\t<Value ref="private.secretkey"/>\n\t</SecretKey>\n\t<Subject>demo-user</Subject>\n\t<Issuer>api-management</Issuer>\n\t<ExpiresIn>1h</ExpiresIn>\n\t<OutputVariable>jwt</OutputVariable>\n</GenerateJWT>`],
      'JSON Threat Protection': ['JSONThreatProtection', `${head('JSONThreatProtection')}\n\t<ArrayElementCount>20</ArrayElementCount>\n\t<ContainerDepth>10</ContainerDepth>\n\t<ObjectEntryCount>15</ObjectEntryCount>\n\t<ObjectEntryNameLength>50</ObjectEntryNameLength>\n\t<Source>request</Source>\n\t<StringValueLength>500</StringValueLength>\n</JSONThreatProtection>`],
      'OAuth v2.0': ['OAuthV2', `${head('OAuthV2')}\n\t<!-- VerifyAccessToken checks the Bearer token; use GenerateAccessToken on a token endpoint -->\n\t<Operation>VerifyAccessToken</Operation>\n\t<GenerateResponse enabled="true"/>\n\t<ExpiresIn>3600000</ExpiresIn>\n\t<SupportedGrantTypes>\n\t\t<GrantType>client_credentials</GrantType>\n\t</SupportedGrantTypes>\n</OAuthV2>`],
      'OAuth v2.0 GET': ['GetOAuthV2Info', `${head('GetOAuthV2Info')}\n\t<AccessToken ref="request.header.access_token"/>\n</GetOAuthV2Info>`],
      'OAuth v2.0 SET': ['SetOAuthV2Info', `${head('SetOAuthV2Info')}\n\t<AccessToken ref="request.header.access_token"/>\n\t<Attributes>\n\t\t<Attribute name="department">sales</Attribute>\n\t</Attributes>\n</SetOAuthV2Info>`],
      'Regular Expression Protection': ['RegularExpressionProtection', `${head('RegularExpressionProtection')}\n\t<IgnoreUnresolvedVariables>false</IgnoreUnresolvedVariables>\n\t<QueryParam name="query">\n\t\t<Pattern>[\\s]*(?i)((delete)|(exec)|(drop\\s*table)|(insert)|(shutdown)|(update)|(\\bor\\b))</Pattern>\n\t</QueryParam>\n\t<Source>request</Source>\n</RegularExpressionProtection>`],
      'SAML Assertion Policy': ['GenerateSAMLAssertion', `<GenerateSAMLAssertion ignoreContentType="false" async="false" continueOnError="false" enabled="true" ${NS}>\n\t<CanonicalizationAlgorithm/>\n\t<Issuer ref="reference">Issuer name</Issuer>\n\t<KeyStore>\n\t\t<Name>apim_keystore</Name>\n\t\t<Alias>saml_signing</Alias>\n\t</KeyStore>\n\t<OutputVariable>\n\t\t<FlowVariable>assertion.content</FlowVariable>\n\t</OutputVariable>\n\t<Subject>demo-user</Subject>\n\t<Template ignoreUnresolvedVariables="false"/>\n</GenerateSAMLAssertion>`],
      'Verify API Key': ['VerifyAPIKey', `${head('VerifyAPIKey')}\n\t<APIKey ref="request.header.APIKey"/>\n</VerifyAPIKey>`],
      'Verify JWT': ['VerifyJWT', `${head('VerifyJWT')}\n\t<Algorithm>HS256</Algorithm>\n\t<Source>request.header.authorization</Source>\n\t<SecretKey>\n\t\t<Value ref="private.secretkey"/>\n\t</SecretKey>\n</VerifyJWT>`],
      'XML Threat Protection': ['XMLThreatProtection', `${head('XMLThreatProtection')}\n\t<NameLimits>\n\t\t<Element>10</Element>\n\t\t<Attribute>10</Attribute>\n\t</NameLimits>\n\t<Source>request</Source>\n\t<StructureLimits>\n\t\t<NodeDepth>5</NodeDepth>\n\t\t<ChildCount includeText="true">3</ChildCount>\n\t</StructureLimits>\n</XMLThreatProtection>`],
    },
    'Traffic Management Policies': {
      'Invalidate Cache': ['InvalidateCache', `${head('InvalidateCache')}\n\t<CacheKey>\n\t\t<KeyFragment ref="request.uri"/>\n\t</CacheKey>\n\t<Scope>Exclusive</Scope>\n\t<PurgeChildEntries>true</PurgeChildEntries>\n</InvalidateCache>`],
      'Lookup Cache': ['LookupCache', `${head('LookupCache')}\n\t<CacheKey>\n\t\t<KeyFragment ref="request.uri"/>\n\t</CacheKey>\n\t<Scope>Exclusive</Scope>\n\t<AssignTo>cachedValue</AssignTo>\n</LookupCache>`],
      'Populate Cache': ['PopulateCache', `${head('PopulateCache')}\n\t<CacheKey>\n\t\t<KeyFragment ref="request.uri"/>\n\t</CacheKey>\n\t<Scope>Exclusive</Scope>\n\t<ExpirySettings>\n\t\t<TimeoutInSec>300</TimeoutInSec>\n\t</ExpirySettings>\n\t<Source>response.content</Source>\n</PopulateCache>`],
      'Quota': ['Quota', `<Quota async="false" continueOnError="false" enabled="true" type="calendar" ${NS}>\n\t<Identifier ref="verifyapikey.verifyAPIKey.client_id"/>\n\t<Allow count="3"/>\n\t<Interval>1</Interval>\n\t<Distributed>true</Distributed>\n\t<StartTime>2015-2-11 12:00:00</StartTime>\n\t<Synchronous>true</Synchronous>\n\t<TimeUnit>minute</TimeUnit>\n</Quota>`],
      'Reset Quota': ['ResetQuota', `${head('ResetQuota')}\n\t<Quota name="quota">\n\t\t<Identifier name="_default">\n\t\t\t<Allow>100</Allow>\n\t\t</Identifier>\n\t</Quota>\n</ResetQuota>`],
      'Response Cache': ['ResponseCache', `${head('ResponseCache')}\n\t<CacheKey>\n\t\t<KeyFragment ref="request.uri" type="string"/>\n\t</CacheKey>\n\t<Scope>Exclusive</Scope>\n\t<ExpirySettings>\n\t\t<TimeoutInSec>60</TimeoutInSec>\n\t</ExpirySettings>\n\t<SkipCacheLookup/>\n\t<SkipCachePopulation/>\n</ResponseCache>`],
      'Spike Arrest': ['SpikeArrest', `${head('SpikeArrest', '', 'true')}\n\t<Identifier ref="request.header.some-header-name"/>\n\t<MessageWeight ref="request.header.weight"/>\n\t<Rate>30pm</Rate>\n</SpikeArrest>`],
    },
    'Mediation Policies': {
      'Access Entity': ['AccessEntity', `${head('AccessEntity')}\n\t<EntityType value="app"/>\n\t<EntityIdentifier ref="request.header.APIKey" type="consumerkey"/>\n</AccessEntity>`],
      'Assign Message': ['AssignMessage', `${head('AssignMessage')}\n\t<Add>\n\t\t<Headers>\n\t\t\t<Header name="x-added-by">API Management</Header>\n\t\t</Headers>\n\t</Add>\n\t<IgnoreUnresolvedVariables>false</IgnoreUnresolvedVariables>\n\t<AssignTo createNew="false" type="request">request</AssignTo>\n</AssignMessage>`],
      'Extract Variables': ['ExtractVariables', `${head('ExtractVariables', '', 'true')}\n\t<QueryParam name="code">\n\t\t<Pattern ignoreCase="true">{authcode}</Pattern>\n\t</QueryParam>\n\t<Source>request</Source>\n\t<VariablePrefix>myprefix</VariablePrefix>\n</ExtractVariables>`],
      'JSON to XML': ['JSONToXML', `${head('JSONToXML')}\n\t<Options>\n\t\t<ObjectRootElementName>Root</ObjectRootElementName>\n\t</Options>\n\t<OutputVariable>response</OutputVariable>\n\t<Source>response</Source>\n</JSONToXML>`],
      'Key Value Map Operations': ['KeyValueMapOperations', `<KeyValueMapOperations mapIdentifier="Credentials" async="true" continueOnError="false" enabled="true" ${NS}>\n\t<Get assignTo="private.username" index="1">\n\t\t<Key><Parameter>username</Parameter></Key>\n\t</Get>\n\t<Get assignTo="private.password" index="1">\n\t\t<Key><Parameter>password</Parameter></Key>\n\t</Get>\n\t<Scope>environment</Scope>\n</KeyValueMapOperations>`],
      'Message Logging Policy': ['MessageLogging', `${head('MessageLogging')}\n\t<Syslog>\n\t\t<Message>[{system.time}] {request.verb} {request.uri} returned {response.status.code}</Message>\n\t\t<Host>logs.example.com</Host>\n\t\t<Port>514</Port>\n\t</Syslog>\n</MessageLogging>`],
      'Raise Fault': ['RaiseFault', `${head('RaiseFault', '', 'true')}\n\t<FaultResponse>\n\t\t<Set>\n\t\t\t<Headers/>\n\t\t\t<Payload contentType="text/plain">Request rejected by policy</Payload>\n\t\t\t<StatusCode>403</StatusCode>\n\t\t\t<ReasonPhrase>Forbidden</ReasonPhrase>\n\t\t</Set>\n\t</FaultResponse>\n\t<IgnoreUnresolvedVariables>true</IgnoreUnresolvedVariables>\n</RaiseFault>`],
      'Service Callout': ['ServiceCallout', `${head('ServiceCallout')}\n\t<Request clearPayload="true" variable="calloutRequest">\n\t\t<IgnoreUnresolvedVariables>false</IgnoreUnresolvedVariables>\n\t</Request>\n\t<Response>calloutResponse</Response>\n\t<HTTPTargetConnection>\n\t\t<URL>https://httpbin.example.com/get</URL>\n\t</HTTPTargetConnection>\n</ServiceCallout>`],
      'SOAP Message Validation Policy': ['MessageValidation', `${head('MessageValidation')}\n\t<Element namespace="http://sample.com">sampleObject</Element>\n\t<SOAPMessage version="1.1"/>\n\t<Source>request</Source>\n</MessageValidation>`],
      'Statistics Collector Policy': ['StatisticsCollector', `${head('StatisticsCollector')}\n\t<Statistics>\n\t\t<Statistic name="customerCountry" ref="request.queryparam.country" type="string">unknown</Statistic>\n\t</Statistics>\n</StatisticsCollector>`],
      'XML to JSON': ['XMLToJSON', `${head('XMLToJSON')}\n\t<Options/>\n\t<OutputVariable>response</OutputVariable>\n\t<Source>response</Source>\n</XMLToJSON>`],
      'XSL Transform': ['XSL', `${head('XSL')}\n\t<ResourceURL>xsl://transform.xsl</ResourceURL>\n\t<Source>response</Source>\n\t<OutputVariable>response.content</OutputVariable>\n</XSL>`],
    },
    'Extension Policies': {
      'JavaScript': ['Javascript', `<Javascript async="false" continueOnError="false" enabled="true" timeLimit="200" ${NS}>\n\t<ResourceURL>jsc://setHeader.js</ResourceURL>\n</Javascript>`],
      'Python Script': ['Script', `<Script async="false" continueOnError="false" enabled="true" timeLimit="200" ${NS}>\n\t<ResourceURL>py://script.py</ResourceURL>\n</Script>`],
    },
  };
  IS.POL = POL;
  IS.polTag = label => { for (const g of Object.values(POL)) if (g[label]) return g[label][0]; return label; };
  IS.polLabel = tag => { for (const g of Object.values(POL)) for (const [l, v] of Object.entries(g)) if (v[0] === tag) return l; return tag; };

  /* ---------- data ---------- */
  const STATES = ['Alpha', 'Beta', 'Active', 'Deprecated', 'Decommissioned', 'Retired'];
  const VHOSTS = () => [{ alias: 'default', host: `${D().tenant || 'tenant'}.prod.apimanagement.eu10.hana.ondemand.com` }, ...(A().vhosts || [])];
  IS.apiHost = alias => (VHOSTS().find(v => v.alias === alias) || VHOSTS()[0]).host;
  IS.apiUrl = p => `https://${IS.apiHost(p.vhost)}:443${p.base}`;
  const emptyEp = () => ({ pre: { req: [], resp: [] }, post: { req: [], resp: [] }, cond: [] });
  function newProxy(o) { const t = now(); return Object.assign({ id: uid('ap'), name: '', title: '', short: '', desc: '', ver: '', vhost: 'default', base: '/', stype: 'REST', state: 'Active', target: { kind: 'url', url: '', provider: '', path: '', proxy: '', link: true }, res: [], ep: { proxy: emptyEp(), target: emptyEp() }, pol: {}, scripts: {}, props: { proxy: [], target: [] }, rules: [{ name: 'default', cond: '', target: 'default' }], revs: [], rev: 0, status: 'Not Deployed', dep: null, created: t, changed: t, by: IS.me() }, o); }
  IS.newProxy = newProxy;
  function seed() {
    const t = Date.now();
    const A0 = { v: 1, providers: [
      { id: 'pv1', name: 'Northwind', desc: 'Public Northwind OData demo service', type: 'Internet', host: 'services.odata.org', port: 443, ssl: true, trust: '', key: '', loc: '', auth: 'None', client: '', cat: { prefix: '/V2/Northwind/Northwind.svc', url: '', trustAll: true, auth: 'None', user: '', pwd: '' }, changed: new Date(t - 6 * 864e5).toISOString() },
      { id: 'pv2', name: 'S4HANA_OnPremise', desc: 'SAP S/4HANA reached through the Cloud Connector', type: 'On Premise', host: 's4hana-virtual', port: 44300, ssl: false, loc: '', auth: 'None', client: '100', cat: { prefix: '/sap/opu/odata', url: '/sap/opu/odata/IWFND/CATALOGSERVICE;v=2/ServiceCollection', trustAll: false, auth: 'Basic', user: 'CATALOG_USER', pwd: 'secret' }, changed: new Date(t - 5 * 864e5).toISOString() }],
      proxies: [], products: [], apps: [], templates: [], kvms: [{ name: 'Credentials', enc: true, entries: [{ k: 'username', v: 'S4_TECH_USER' }, { k: 'password', v: 'Welcome1!' }], changed: new Date(t - 4 * 864e5).toISOString() }],
      certs: [], calls: [], cache: {}, quota: {}, spike: {}, tokens: [], debug: {}, logs: [], views: [] };
    const p = newProxy({ id: 'ap-nw', name: 'Northwind', title: 'Northwind', short: 'Read customers, orders and products of the Northwind demo service', base: '/northwind', stype: 'ODATA', target: { kind: 'provider', provider: 'Northwind', path: '/V2/Northwind/Northwind.svc', url: '', proxy: '', link: true },
      res: ['Customers', 'Orders', 'Products', 'Employees'].map(e => ({ id: uid('rs'), title: e, path: '/' + e, methods: ['GET'], desc: `Read ${e.toLowerCase()} of the Northwind demo service.` })), created: new Date(t - 6 * 864e5).toISOString(), changed: new Date(t - 3 * 864e5).toISOString() });
    p.pol.spikeArrest = { type: 'SpikeArrest', cond: '', xml: POL['Traffic Management Policies']['Spike Arrest'][1].replace('30pm', '60pm') };
    p.ep.proxy.pre.req.push('spikeArrest');
    p.revs.push({ rev: 1, at: p.changed, by: IS.me(), note: 'Initial revision', snap: null });
    p.rev = 1; p.status = 'Deployed'; p.dep = { at: p.changed, rev: 1 };
    A0.proxies.push(p);
    // six weeks of seeded traffic so that Monitor › APIs is not empty (marked seed: true)
    let r = 7; const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    const paths = ['/Customers', '/Orders', '/Products', '/Employees'];
    // user agents of the seeded callers (browsers, Postman, scripts): the Usage page of the analytics groups them
    const UAS = [[30, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'], [10, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'], [5, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'], [20, 'PostmanRuntime/7.42.0'], [15, 'python-requests/2.32.3'], [10, 'axios/1.7.7'], [10, 'curl/8.5.0']];
    const ua = () => { let v = rnd() * 100; for (const [w, s] of UAS) { v -= w; if (v < 0) return s; } return UAS[0][1]; };
    for (let h = 24 * 40; h > 0; h--) { const n = Math.floor(rnd() * (h % 24 > 7 && h % 24 < 19 ? 3 : 1.2)); for (let k = 0; k < n; k++) { const x = rnd(); const st = x < .06 ? 429 : x < .09 ? 500 : x < .11 ? 404 : 200; const path = paths[Math.floor(rnd() * 4)]; const pol = st === 429;
      const tms = pol ? 0 : Math.round(90 + rnd() * 260 + (st === 500 ? 900 : 0)); const ms = pol ? Math.round(12 + rnd() * 30) : tms + Math.round(25 + rnd() * 90);
      A0.calls.push({ t: new Date(t - h * 3600e3 + rnd() * 3600e3).toISOString(), api: 'Northwind', app: '', verb: 'GET', path, st, ms, tms, err: pol ? 'policy' : st >= 500 || st === 404 ? 'target' : '', errName: pol ? 'SpikeArrestViolation' : '', ua: ua(), turl: pol ? '' : 'https://services.odata.org:443/V2/Northwind/Northwind.svc' + path, prov: 'Northwind', seed: true }); } }
    A0.calls.sort((a, b) => a.t < b.t ? -1 : 1);
    return A0;
  }
  const A = IS.apim = () => { const s = D(); if (!s.apim) s.apim = seed(); return s.apim; };
  IS.proxy = n => A().proxies.find(p => p.name === n || p.id === n);
  const touch = p => { p.changed = now(); p.changedBy = IS.me(); };
  IS.callsMonth = name => { const m = new Date().toISOString().slice(0, 7); return A().calls.filter(c => c.api === name && c.t.startsWith(m)).length; };
  const metric = n => n >= 1e9 ? (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'G' : n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? Math.floor(n / 100) / 10 + 'K' : String(n);
  IS.metric = metric;
  const stTag = p => p.status === 'Deployed' ? `<span class="is-st Positive">${I('sys-enter-2')}Deployed</span>` : p.status === 'Error' ? `<span class="is-st Negative">${I('error')}Error</span>` : `<span class="is-st None">${I('status-inactive')}Not Deployed</span>`;
  IS.apStTag = stTag;
  const AP = (...p) => H('design', 'apis', ...p);
  IS.AP = AP;
  const head2 = (crumbs, title, icon, acts, sub) => IS.objHead(crumbs, title, icon, acts, sub);
  const NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9_-]*$/;
  // resource flows: one conditional flow per resource (SAP Help "Flow")
  IS.resFlows = p => p.res.map(r => ({ name: r.title, cond: `proxy.pathsuffix MatchesPath "${r.path}${p.stype === 'ODATA' ? '**' : ''}"`, res: r.id }));
  IS.flowOf = (p, ep, key) => { const e = p.ep[ep]; if (key === 'pre' || key === 'post') return e[key]; let f = e.cond.find(c => c.name === key); if (!f && ep === 'proxy') { const rf = IS.resFlows(p).find(x => x.name === key); if (rf) { f = { name: rf.name, cond: rf.cond, req: [], resp: [], res: rf.res }; e.cond.push(f); } } return f; };
  IS.allFlows = (p, ep) => { const e = p.ep[ep]; const out = [['pre', 'PreFlow'], ['post', 'PostFlow']]; const names = new Set(); if (ep === 'proxy') IS.resFlows(p).forEach(r => { names.add(r.name); out.push([r.name, r.name]); }); e.cond.forEach(c => { if (!names.has(c.name)) out.push([c.name, c.name]); }); return out; };

  /* ---------- nav ---------- */
  IS.navMore = IS.navMore || [];
  IS.navMore.push(items => {
    const ap = IS.active('apim'); const ci = IS.active('ci');
    const find = l => items.find(x => x.label === l);
    if (ap) {
      let des = find('Design'); if (!des) { des = { label: 'Design', icon: 'edit', children: [] }; items.splice(1, 0, des); }
      des.children.push({ label: 'APIs', href: AP() });
      const mi = items.findIndex(x => x.label === 'Monitor'); const at = mi >= 0 ? mi : items.length;
      items.splice(at, 0, { label: 'Configure', icon: 'action-settings', children: [{ label: 'APIs', href: H('configure', 'apis') }] }, { label: 'Test', icon: 'lab', children: [{ label: 'APIs', href: H('test', 'apis') }] });
      let mon = find('Monitor'); if (!mon) { mon = { label: 'Monitor', icon: 'line-chart', children: [] }; items.push(mon); }
      mon.children.push({ label: 'APIs', href: H('monitor', 'apis') });
    }
    if (ci) { const mon = find('Monitor'); if (mon) mon.children.push({ label: 'Inspect', href: H('monitor', 'inspect') }); }
    // Engage opens the Developer Hub (one entry for it when API Management is active)
    if (ap) { const dh = items.findIndex(x => x.label === 'Developer Hub'); if (dh >= 0) items.splice(dh, 1); items.push({ label: 'Engage', icon: 'customer', href: H('devhub') }); }
    if (ci || ap) { const st = find('Settings'); const it = { label: 'Integrations', href: H('settings', 'integrations') }; if (st) { st.children.unshift(it); items.splice(items.indexOf(st), 1); items.push(st); } else items.push({ label: 'Settings', icon: 'settings', children: [it] }); }
  });
  const noApim = () => `<div class="is-pad">${illus('NoActivities', 'API Management is not active', 'Activate the capability "Manage APIs" on the Home page (Add Capabilities) to design, configure and test APIs.', `<ui5-button design="Emphasized" data-cb="${cb(() => go(H('home')))}">Go to Home</ui5-button>`)}</div>`;
  IS.noApim = noApim;

  /* ---------- Design › APIs ---------- */
  IS.pages['design/apis'] = ctx => {
    if (!IS.active('apim')) return noApim();
    A(); const [, , kind, name, tab] = ctx.parts;
    if (kind === 'api' && name) { const p = IS.proxy(decodeURIComponent(name)); if (!p) return missing('API'); return tab === 'policies' ? policyPage(p) : tab === 'debug' ? IS.debugPage(p) : apiPage(p, tab || 'overview'); }
    if (kind === 'product' && name) return productPage(decodeURIComponent(name), tab || 'overview');
    if (kind === 'template' && name) return templatePage(decodeURIComponent(name));
    if (kind === 'app' && name && IS.apAppPage) return IS.apAppPage(decodeURIComponent(name));
    const t = ctx.q.tab || UI().listTab || 'apis'; UI().listTab = t;
    const body = t === 'products' ? productList() : t === 'templates' ? templateList() : t === 'apps' && IS.apAppList ? IS.apAppList() : apiList();
    return { title: 'APIs', html: `<div class="is-page">${head2([], 'APIs', 'chain-link', '', 'Design and manage API proxies, products and policy templates')}
      ${IS.tabBar([['apis', `APIs (${A().proxies.length})`], ['products', `Products (${A().products.length})`], ['apps', `Applications (${IS.apApps ? IS.apApps().length : 0})`], ['templates', `Policy Templates (${A().templates.length})`]], t, k => { UI().listTab = k; go(AP() + '?tab=' + k); }, 'isApTabs')}
      ${body.html}</div>`, after: () => { IS.wireRows(); wireSearch(); body.after && body.after(); } };
  };
  const missing = what => `<div class="is-pad">${illus('NoData', `${what} not found`, 'It may have been deleted or renamed.', `<ui5-button data-cb="${cb(() => go(AP()))}">Back to APIs</ui5-button>`)}</div>`;
  function wireSearch() { $$('ui5-input[data-apq]').forEach(el => el.addEventListener('input', () => { UI()['q' + el.dataset.apq] = el.value; clearTimeout(el._t); el._t = setTimeout(() => { render(); const n = $(`ui5-input[data-apq="${el.dataset.apq}"]`); n && n.focus(); }, 350); })); }
  const search = k => `<ui5-input class="is-search" placeholder="Search" data-apq="${k}" value="${esc(UI()['q' + k] || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>`;
  function apiList() {
    const q = (UI().qa || '').toLowerCase(); const rows = A().proxies.filter(p => !q || (p.name + p.title + p.base).toLowerCase().includes(q)).sort((a, b) => b.changed.localeCompare(a.changed));
    return { html: `<div class="is-card">${learn('An <b>API proxy</b> is the public face of a back-end service: callers use the proxy URL, and API Management forwards the call to the target after running the <b>policies</b> you attach (API keys, quotas, spike arrest, transformations). Create one from an API provider, a URL or another proxy, deploy it, then call it on <b>Test › APIs</b>.', 'docs')}
      <div class="is-ctb"><h3>APIs (${rows.length})</h3><span class="grow"></span>${search('a')}${B('Create', createApi, 'Transparent', 'id="isApCreate"')}${B('Import API', importApi, 'Transparent', 'id="isApImport"')}</div>
      <table class="is-tbl" id="isApTbl"><tr><th>Name</th><th>Status</th><th>State</th><th>Base Path</th><th>Calls (This Month)</th><th>Last Changed</th><th></th></tr>
      ${rows.map(p => `<tr class="is-row" data-href="${AP('api', encodeURIComponent(p.name))}" data-api="${esc(p.name)}"><td><b>${esc(p.title || p.name)}</b><div class="muted small">${esc(p.name)}${p.ver ? ' · ' + esc(p.ver) : ''} · ${esc(p.stype === 'ODATA' ? 'OData' : p.stype)}</div></td><td>${stTag(p)}</td><td>${esc(p.state)}</td><td>${esc(p.base)}</td><td>${metric(IS.callsMonth(p.name))}</td><td>${fmtDate(p.changed)}</td><td class="is-act"><ui5-button design="Transparent" icon="overflow" class="is-apmenu" data-cb="${cb(el => apiMenu(el, p))}"></ui5-button></td></tr>`).join('') || `<tr><td colspan="7" class="is-empty">${A().proxies.length ? 'No API matches the search.' : 'No APIs yet. Choose Create.'}</td></tr>`}</table></div>` };
  }
  function apiMenu(el, p) {
    showMenu(el, [p.status === 'Deployed' ? { label: 'Undeploy', icon: 'stop', fn: () => undeploy(p) } : { label: 'Deploy', icon: 'upload-to-cloud', fn: () => deploy(p) },
      { label: 'Copy', icon: 'copy', fn: () => copyApi(p) }, { label: 'Create Revision', icon: 'history', fn: () => createRev(p) }, { label: 'Export', icon: 'download', fn: () => exportApi(p) },
      { label: 'Test', icon: 'lab', fn: () => { IS.ui.apTest = p.name; go(H('test', 'apis')); } }, { label: 'Delete', icon: 'delete', fn: () => deleteApi(p) }]);
  }
  IS.apDeploy = p => deploy(p);
  function deploy(p, quiet) {
    const err = checkApi(p); if (err) { infoDlg('Deployment Failed', `<ui5-message-strip design="Negative" hide-close-button>${esc(err)}</ui5-message-strip>`); return false; }
    p.status = 'Deployed'; p.dep = { at: now(), rev: p.rev || 0 }; if (!p.rev) { p.rev = 1; p.revs.push({ rev: 1, at: now(), by: IS.me(), note: 'Created on first deployment', snap: null }); }
    commit(quiet ? 'API saved and deployed' : `API ${p.name} deployed`); return true;
  }
  function checkApi(p) {
    const t = p.target;
    if (t.kind === 'url' && !/^https?:\/\/[^/\s]+/.test(t.url)) return 'Target endpoint URL is missing or not valid. Enter it on the Target Endpoint tab.';
    if (t.kind === 'provider' && !A().providers.some(x => x.name === t.provider)) return `API provider "${t.provider}" does not exist. Create it on Configure › APIs or pick another target.`;
    if (t.kind === 'proxy' && !IS.proxy(t.proxy)) return `API proxy "${t.proxy}" does not exist.`;
    const clash = A().proxies.find(x => x !== p && x.status === 'Deployed' && x.vhost === p.vhost && x.base === p.base);
    if (clash) return `Base path ${p.base} is already used by the deployed API ${clash.name} on the same virtual host. The combination of virtual host and base path must be unique.`;
    for (const [n, pol] of Object.entries(p.pol)) { const d = new DOMParser().parseFromString(pol.xml, 'application/xml'); if (d.querySelector('parsererror')) return `Policy ${n}: the payload is not well-formed XML.`; }
    const used = new Set(); ['proxy', 'target'].forEach(ep => { const e = p.ep[ep]; [e.pre, e.post, ...e.cond].forEach(f => [...f.req, ...f.resp].forEach(n => used.add(n))); });
    for (const n of used) if (!p.pol[n]) return `Flow refers to policy "${n}", which does not exist.`;
    return '';
  }
  function undeploy(p) { confirmDlg('Undeploy', `Undeploy API ${esc(p.name)}? Calls to ${esc(IS.apiUrl(p))} will fail until you deploy it again.`, () => { p.status = 'Not Deployed'; p.dep = null; commit('API undeployed'); }, 'Undeploy'); }
  function deleteApi(p) {
    const inProd = A().products.filter(x => x.apis.includes(p.name));
    confirmDlg('Delete API', inProd.length ? `API ${esc(p.name)} is part of the product(s) ${inProd.map(x => esc(x.name)).join(', ')}. Deleting it also removes it from them. Continue?` : `Delete API ${esc(p.name)}? This cannot be undone.`, () => { inProd.forEach(x => { x.apis = x.apis.filter(n => n !== p.name); }); A().proxies.splice(A().proxies.indexOf(p), 1); commit('API deleted'); go(AP()); }, 'Delete', true);
  }
  function copyApi(p) {
    form({ title: 'Copy API', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, value: p.name + '_copy', validate: v => !NAME_RE.test(v) ? 'Use only letters, digits, underscores and hyphens; do not start with a hyphen.' : IS.proxy(v) ? 'An API with this name already exists.' : '' }, { name: 'title', label: 'Title', req: true, value: p.title + ' Copy' }, { name: 'base', label: 'API Base Path', req: true, value: p.base + '_copy', validate: v => v.startsWith('/') ? '' : 'The base path must start with /' }, { name: 'ver', label: 'Version', value: '' }],
      submit: 'Copy', onSubmit: v => { const c = clone(p); Object.assign(c, { id: uid('ap'), name: v.ver ? `${v.name}_${v.ver}` : v.name, title: v.title, base: v.ver ? `/${v.ver}${v.base}` : v.base, ver: v.ver, status: 'Not Deployed', dep: null, revs: [], rev: 0, created: now(), changed: now(), by: IS.me() }); A().proxies.push(c); commit('API copied'); go(AP('api', encodeURIComponent(c.name))); } });
  }
  function createRev(p) {
    form({ title: 'Create Revision', size: 'sm', intro: `Revision ${(p.rev || 0) + 1} stores the current state of ${esc(p.name)}. Use revisions for compatible changes; incompatible changes need a new version.`, fields: [{ name: 'note', label: 'Description', type: 'textarea', rows: 3 }],
      submit: 'Create', onSubmit: v => { const snap = clone(p); delete snap.revs; p.rev = (p.rev || 0) + 1; p.revs.push({ rev: p.rev, at: now(), by: IS.me(), note: v.note, snap }); commit(`Revision ${p.rev} created`); } });
  }
  function exportApi(p) { const blob = new Blob([JSON.stringify({ kind: 'APIProxy', proxy: Object.assign(clone(p), { revs: undefined }), policies: p.pol }, null, 2)], { type: 'application/json' }); const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = `${p.name}.json`; l.click(); toast('Download started'); }
  function importApi() {
    form({ title: 'Import API', size: 'sm', intro: 'Import an API proxy exported from this or another API Management tenant (JSON file).', fields: [{ name: 'file', label: 'File', type: 'file', accept: '.json', req: true }],
      submit: 'Import', onSubmit: v => { let j; try { j = JSON.parse(v.file); } catch (e) { return 'The file is not a valid API export.'; } if (!j.proxy || !j.proxy.name) return 'The file is not a valid API export.'; if (IS.proxy(j.proxy.name)) return `An API named ${j.proxy.name} already exists. Delete or rename it first.`; const p = newProxy(Object.assign(j.proxy, { id: uid('ap'), status: 'Not Deployed', dep: null, revs: [], rev: 0, created: now(), changed: now(), by: IS.me() })); A().proxies.push(p); commit('API imported'); go(AP('api', encodeURIComponent(p.name))); } });
  }

  /* ---------- Create API ---------- */
  const CATALOG = { Northwind: { kind: 'odata', svcs: [{ name: 'Northwind', title: 'Northwind', path: '/V2/Northwind/Northwind.svc', ents: ['Categories', 'Customers', 'Employees', 'Orders', 'Products', 'Shippers', 'Suppliers'] }] },
    S4HANA_OnPremise: { kind: 'odata', svcs: [{ name: 'API_BUSINESS_PARTNER', title: 'Business Partner (A2X)', path: '/sap/opu/odata/sap/API_BUSINESS_PARTNER', ents: ['A_BusinessPartner', 'A_BusinessPartnerAddress', 'A_Customer', 'A_Supplier'] }, { name: 'API_SALES_ORDER_SRV', title: 'Sales Order (A2X)', path: '/sap/opu/odata/sap/API_SALES_ORDER_SRV', ents: ['A_SalesOrder', 'A_SalesOrderItem', 'A_SalesOrderHeaderPartner'] }, { name: 'API_PRODUCT_SRV', title: 'Product Master (A2X)', path: '/sap/opu/odata/sap/API_PRODUCT_SRV', ents: ['A_Product', 'A_ProductDescription', 'A_ProductPlant'] }] } };
  IS.APCAT = CATALOG;
  function discoverDlg(provName, done) {
    const pv = A().providers.find(x => x.name === provName); const c = CATALOG[provName];
    const svcs = c ? c.svcs : pv && pv.type === 'Cloud Integration' ? IS.allArts().filter(a => a.rt && a.type === 'IntegrationFlow').map(a => ({ name: a.aid, title: a.name, path: '/http/' + a.aid, ents: [], ci: true })) : [];
    const { d, close } = dialogShell(`Discover: ${provName}`, 'lg');
    d.innerHTML = `<div class="dlg-content">${svcs.length ? `<table class="is-tbl" id="isDiscTbl"><tr><th>Name</th><th>Title</th><th>Path</th></tr>${svcs.map((s, i) => `<tr class="is-row" data-i="${i}"><td><b>${esc(s.name)}</b></td><td>${esc(s.title)}</td><td class="muted">${esc(s.path)}</td></tr>`).join('')}</table>` : `<div class="is-empty">${pv && pv.type === 'Internet' && !c ? 'This provider has no catalog service path. Set it on the Catalog Service Settings tab of the provider.' : 'No services found. For a Cloud Integration provider, deploy an integration flow with an HTTPS sender first.'}</div>`}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="isDiscClose">Cancel</ui5-button></div>`;
    $('#isDiscClose', d).addEventListener('click', close);
    $$('#isDiscTbl tr[data-i]', d).forEach(r => r.addEventListener('click', () => { close(); done(svcs[+r.dataset.i]); }));
  }
  function createApi() {
    const provs = A().providers.map(p => p.name);
    const f = form({ title: 'Create API', size: 'md', values: { src: 'provider', stype: 'REST', vhost: 'default', link: true },
      fields: [
        { name: 'src', label: 'Select', type: 'radio', options: [{ v: 'provider', l: 'API Provider' }, { v: 'url', l: 'URL' }, { v: 'proxy', l: 'API Proxy' }] },
        { name: 'provider', label: 'API Provider', type: 'select', req: true, options: provs, show: v => v.src === 'provider', hint: provs.length ? '' : 'No API providers yet. Create one on Configure › APIs.' },
        { name: 'disc', type: 'html', show: v => v.src === 'provider', html: v => `<div class="is-discrow"><ui5-button id="isApDiscover" ${v.provider ? '' : 'disabled'}>Discover</ui5-button>${v.svc ? `<span>Service: <b>${esc(v.svc)}</b></span>` : '<span class="muted small">Choose Discover to pick a service of the provider.</span>'}</div>` },
        { name: 'link', label: 'Link API Provider', type: 'checkbox', show: v => v.src === 'provider' },
        { name: 'url', label: 'URL', req: true, placeholder: 'https://host:port/path', show: v => v.src === 'url', validate: v => /^https?:\/\/[^/\s]+/.test(v) ? '' : 'Enter a URL that starts with http:// or https://' },
        { name: 'proxy', label: 'API Proxy', type: 'select', req: true, options: A().proxies.map(p => p.name), show: v => v.src === 'proxy' },
        { name: 'name', label: 'Name', req: true, validate: v => !NAME_RE.test(v) ? 'Use only letters, digits, underscores (_) and hyphens (-); do not start with a hyphen.' : '' },
        { name: 'title', label: 'Title', req: true },
        { name: 'short', label: 'Short Text', type: 'textarea', rows: 2 },
        { name: 'vhost', label: 'Host Alias', type: 'select', placeholder: false, options: VHOSTS().map(v => ({ v: v.alias, l: `${v.alias} (${v.host})` })) },
        { name: 'base', label: 'API Base Path', req: true, placeholder: '/v1/SalesOrder', validate: v => !v.startsWith('/') ? 'The base path must start with /' : /\s/.test(v) ? 'The base path must not contain spaces' : '' },
        { name: 'ver', label: 'Version', placeholder: 'v1', hint: 'Optional. The version is appended to the name (Name_v1) and put in front of the base path (/v1/...).' },
        { name: 'stype', label: 'Service Type', type: 'select', placeholder: false, options: [{ v: 'REST', l: 'REST' }, { v: 'ODATA', l: 'OData' }, { v: 'SOAP', l: 'SOAP' }], readonlyIf: v => v.src !== 'url' },
      ],
      live: (v, n) => { if (n === 'name' && !v._t) return { title: v.name, base: v._b ? v.base : '/' + v.name.toLowerCase() }; if (n === 'title') v._t = 1; if (n === 'base') v._b = 1; },
      onChange: (v, n) => { if (n === 'provider') { v.svc = ''; } if (n === 'proxy') { const s = IS.proxy(v.proxy); if (s) Object.assign(v, { name: s.name + '_copy', title: s.title + ' Copy', base: s.base + '_copy', stype: s.stype }); } },
      submit: 'Create',
      onSubmit: v => {
        const name = v.ver ? `${v.name}_${v.ver}` : v.name; const base = v.ver ? `/${v.ver}${v.base}` : v.base;
        if (IS.proxy(name)) return `An API with the name ${name} already exists.`;
        if (v.src === 'provider' && !v.svc) return 'Choose Discover and select a service of the API provider.';
        let p;
        if (v.src === 'proxy') { const s = IS.proxy(v.proxy); p = clone(s); Object.assign(p, { id: uid('ap'), status: 'Not Deployed', dep: null, revs: [], rev: 0, target: { kind: 'proxy', proxy: s.name, url: '', provider: '', path: '', link: true } }); }
        else p = newProxy();
        Object.assign(p, { name, title: v.title, short: v.short, vhost: v.vhost, base, ver: v.ver, created: now(), changed: now(), by: IS.me() });
        if (v.src === 'url') { p.stype = v.stype; p.target = { kind: 'url', url: v.url, provider: '', path: '', proxy: '', link: true }; }
        if (v.src === 'provider') { const s = v._svcObj; p.stype = s.ci ? 'REST' : 'ODATA'; p.target = { kind: 'provider', provider: v.provider, path: s.path, url: '', proxy: '', link: !!v.link }; p.res = s.ents.map(e => ({ id: uid('rs'), title: e, path: '/' + e, methods: ['GET', 'POST', 'PUT', 'DELETE'], desc: '' })); if (s.ci) p.res = [{ id: uid('rs'), title: 'Process', path: '/', methods: ['POST'], desc: `Calls integration flow ${s.title}` }]; }
        A().proxies.push(p); commit(`API ${name} created`); go(AP('api', encodeURIComponent(name)));
      } });
    const wire = () => { const b = $('#isApDiscover', f.el); if (b && !b._w) { b._w = 1; b.addEventListener('click', () => { const v = f.values; discoverDlg(v.provider, s => { v.svc = s.name; v._svcObj = s; v.name = s.name; v.title = s.title; v.base = '/' + s.name; f.redraw(); wire(); }); }); } };
    const obs = new MutationObserver(wire); obs.observe(f.el, { childList: true, subtree: true }); wire();
  }

  /* ---------- API editor ---------- */
  const draftOf = p => { const u = UI(); if (u.edit === p.id && u.draft) return u.draft; return null; };
  function readDraft() { const w = UI().draft; if (!w) return; $$('[data-af]').forEach(el => { const k = el.dataset.af; const v = el.tagName === 'UI5-SELECT' ? el.selectedOption?.getAttribute('value') : el.tagName === 'UI5-CHECKBOX' ? el.checked : el.value; if (k.startsWith('t.')) w.target[k.slice(2)] = v; else w[k] = v; }); }
  function apiPage(p, tab) {
    const w = draftOf(p); const e = !!w; const m = w || p;
    const setTab = k => { readDraft(); go(AP('api', encodeURIComponent(p.name), k)); };
    const acts = e ? B('Save', () => saveApi(p), 'Emphasized', 'id="isApSave"') + B('Cancel', () => { UI().edit = null; UI().draft = null; render(); }, 'Transparent', 'id="isApCancel"')
      : B('Edit', () => { UI().edit = p.id; UI().draft = clone(p); render(); }, 'Emphasized', 'id="isApEdit"') + B('Policies', () => go(AP('api', encodeURIComponent(p.name), 'policies')), 'Transparent', 'id="isApPol"')
        + (p.status === 'Deployed' ? B('Undeploy', () => undeploy(p), 'Transparent', 'id="isApUndeploy"') : B('Deploy', () => deploy(p), 'Transparent', 'id="isApDeploy"'))
        + `<ui5-button design="Transparent" icon="overflow" id="isApMore" data-cb="${cb(el => showMenu(el, [{ label: 'Copy', icon: 'copy', fn: () => copyApi(p) }, { label: 'Create Revision', icon: 'history', fn: () => createRev(p) }, { label: 'Debug', icon: 'syntax', fn: () => go(AP('api', encodeURIComponent(p.name), 'debug')) }, { label: 'Export', icon: 'download', fn: () => exportApi(p) }, { label: 'Test', icon: 'lab', fn: () => { IS.ui.apTest = p.name; go(H('test', 'apis')); } }, { label: 'Delete', icon: 'delete', fn: () => deleteApi(p) }]))}"></ui5-button>`;
    const sub = `${stTag(p)} <span class="muted">· ${esc(p.stype === 'ODATA' ? 'OData' : p.stype)} · Revision ${p.rev || '-'} · ${metric(IS.callsMonth(p.name))} calls this month</span>`;
    let body;
    if (tab === 'proxy') body = proxyTab(m, e); else if (tab === 'target') body = targetTab(m, e); else if (tab === 'resources') body = resTab(m, e); else if (tab === 'revisions') body = revTab(p); else body = ovTab(m, e);
    IS.recent('API', p.name, AP('api', encodeURIComponent(p.name)));
    return { title: p.title || p.name, html: `<div class="is-page">${head2([['APIs', AP()]], p.title || p.name, 'chain-link', acts, sub)}
      ${IS.tabBar([['overview', 'Overview'], ['proxy', 'Proxy Endpoint'], ['target', 'Target Endpoint'], ['resources', `Resources (${m.res.length})`], ['revisions', 'Revisions']], tab, setTab, 'isApiTabs')}
      <div class="is-card">${body}</div></div>`, after: () => { $$('[data-af]').forEach(el => el.addEventListener('change', () => { if (el.dataset.rr) { readDraft(); render(); } })); } };
  }
  const fr = (label, inner, req) => `<div class="is-fr"><ui5-label show-colon ${req ? 'required' : ''}>${esc(label)}</ui5-label>${inner}</div>`;
  const inp = (k, v, e, ph = '', rr = '') => e ? `<ui5-input data-af="${k}" value="${esc(v || '')}" placeholder="${esc(ph)}" ${rr}></ui5-input>` : `<span>${esc(v || '-')}</span>`;
  const sel = (k, v, opts, e, rr = '') => e ? `<ui5-select data-af="${k}" ${rr ? 'data-rr="1"' : ''}>${opts.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<ui5-option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</ui5-option>`; }).join('')}</ui5-select>` : `<span>${esc((opts.map(o => Array.isArray(o) ? o : [o, o]).find(o => String(o[0]) === String(v)) || [v, v])[1] || '-')}</span>`;
  IS.apFr = fr; IS.apInp = inp; IS.apSel = sel;
  function ovTab(m, e) {
    return `<div class="is-form" id="isApOv">${fr('Name', `<span>${esc(m.name)}</span>`)}${fr('Title', inp('title', m.title, e), true)}${fr('Host Alias', sel('vhost', m.vhost, VHOSTS().map(v => [v.alias, `${v.alias} (${v.host})`]), e))}
      ${fr('API Base Path', inp('base', m.base, e), true)}${fr('API State', sel('state', m.state, STATES, e))}${fr('Version', `<span>${esc(m.ver || '-')}</span>`)}${fr('Service Type', `<span>${m.stype === 'ODATA' ? 'OData' : esc(m.stype)}</span>`)}
      ${fr('Proxy URL', `<span><a class="is-lnk" id="isApUrl" data-cb="${cb(() => copy(IS.apiUrl(m)))}">${esc(IS.apiUrl(m))}</a></span>`)}
      ${fr('Short Text', e ? `<ui5-textarea data-af="short" value="${esc(m.short)}" rows="2"></ui5-textarea>` : `<span>${esc(m.short || '-')}</span>`)}
      ${fr('Description', e ? `<ui5-textarea data-af="desc" value="${esc(m.desc)}" rows="4" growing></ui5-textarea>` : `<span>${esc(m.desc || '-')}</span>`)}
      ${fr('Created', `<span>${fmtDate(m.created)} by ${esc(m.by)}</span>`)}${fr('Last Changed', `<span>${fmtDate(m.changed)}</span>`)}</div>
      <p class="muted small">API states tell consumers about the lifecycle: Alpha and Beta are previews, Active is productive, Deprecated still works but should not be used for new apps, Decommissioned and Retired are no longer offered on the Developer Hub.</p>`;
  }
  const PROXY_PROPS = ['allow.http10', 'allow.http.method.trace', 'enable.response.header.camelcase', 'request.streaming.enabled', 'response.streaming.enabled'];
  const TARGET_PROPS = ['connect.timeout.millis', 'io.timeout.millis', 'keepalive.timeout.millis', 'success.codes', 'compression.algorithm', 'request.streaming.enabled', 'response.streaming.enabled', 'retain.queryparams.enabled', 'retain.queryparams'];
  function propTable(m, kind, e, names) {
    const list = m.props[kind];
    return `<div class="is-ctb"><h3>${kind === 'proxy' ? 'Proxy' : 'Target'} Endpoint Properties (${list.length})</h3><span class="grow"></span>${e ? B('Add', () => { readDraft(); list.push({ n: names[0], v: '' }); render(); }, 'Transparent', `id="isAp${kind}PropAdd"`) : ''}</div>
      <table class="is-tbl" id="isAp${kind}Props"><tr><th>Property Name</th><th>Value</th>${e ? '<th></th>' : ''}</tr>${list.map((r, i) => `<tr><td>${e ? `<ui5-select class="is-ppn" data-i="${i}" data-k="${kind}">${names.map(n => `<ui5-option ${n === r.n ? 'selected' : ''}>${n}</ui5-option>`).join('')}</ui5-select>` : esc(r.n)}</td><td>${e ? `<ui5-input class="is-ppv" data-i="${i}" data-k="${kind}" value="${esc(r.v)}"></ui5-input>` : esc(r.v)}</td>${e ? `<td class="is-act"><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { readDraft(); list.splice(i, 1); render(); })}"></ui5-button></td>` : ''}</tr>`).join('') || `<tr><td colspan="3" class="is-empty">No properties.</td></tr>`}</table>`;
  }
  // property rows edit in place (no re-render while typing)
  document.addEventListener('change', ev => { const el = ev.target; const w = UI().draft; if (!w || !el.classList) return; if (el.classList.contains('is-ppn')) w.props[el.dataset.k][+el.dataset.i].n = el.selectedOption.textContent; if (el.classList.contains('is-ppv')) w.props[el.dataset.k][+el.dataset.i].v = el.value; if (el.classList.contains('is-rrf')) w.rules[+el.dataset.i][el.dataset.f] = el.value; });
  function proxyTab(m, e) {
    return `<div class="is-form">${fr('Proxy Endpoint Name', '<span>default</span>')}${fr('Virtual Host', `<span>${esc(m.vhost)}</span>`)}${fr('Base Path', `<span>${esc(m.base)}</span>`)}</div>${propTable(m, 'proxy', e, PROXY_PROPS)}
      <div class="is-ctb"><h3>Route Rules (${m.rules.length})</h3><span class="grow"></span>${e ? B('Add', () => { readDraft(); m.rules.push({ name: 'rule' + (m.rules.length + 1), cond: '', target: 'default' }); render(); }, 'Transparent', 'id="isApRuleAdd"') : ''}</div>
      <table class="is-tbl" id="isApRules"><tr><th>Name</th><th>Condition</th><th>Target Endpoint</th>${e ? '<th></th>' : ''}</tr>${m.rules.map((r, i) => `<tr><td>${e ? `<ui5-input class="is-rrf" data-i="${i}" data-f="name" value="${esc(r.name)}"></ui5-input>` : esc(r.name)}</td><td>${e ? `<ui5-input class="is-rrf" data-i="${i}" data-f="cond" value="${esc(r.cond)}" placeholder='request.verb = "GET"'></ui5-input>` : esc(r.cond || '-')}</td><td>${esc(r.target)}</td>${e ? `<td class="is-act">${i ? `<ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { readDraft(); m.rules.splice(i, 1); render(); })}"></ui5-button>` : ''}</td>` : ''}</tr>`).join('')}</table>`;
  }
  function targetTab(m, e) {
    const t = m.target; const kinds = [['url', 'URL'], ['provider', 'API Provider'], ['proxy', 'API Proxy']];
    const kindSel = e ? `<div class="is-radios" id="isApTk">${kinds.map(([k, l]) => `<ui5-radio-button name="isTk" text="${l}" ${t.kind === k ? 'checked' : ''} data-cb="${cb(() => { readDraft(); t.kind = k; render(); })}"></ui5-radio-button>`).join('')}</div>` : `<span>${esc(kinds.find(k => k[0] === t.kind)[1])}</span>`;
    let rows = '';
    if (t.kind === 'url') rows = fr('URL', inp('t.url', t.url, e, 'https://host/path'), true);
    if (t.kind === 'provider') rows = fr('API Provider', sel('t.provider', t.provider, A().providers.map(x => x.name), e)) + fr('Relative Path', inp('t.path', t.path, e, '/path')) + fr('Link API Provider', e ? `<ui5-checkbox data-af="t.link" ${t.link ? 'checked' : ''}></ui5-checkbox>` : `<span>${t.link ? 'Yes' : 'No'}</span>`) + fr('Target URL', `<span class="muted">${esc(IS.targetUrl(m) || '-')}</span>`);
    if (t.kind === 'proxy') rows = fr('API Proxy', sel('t.proxy', t.proxy, A().proxies.filter(x => x.name !== m.name).map(x => x.name), e));
    return `<div class="is-form" id="isApTgt">${fr('Target Endpoint Name', '<span>default</span>')}${fr('Target Endpoint', kindSel)}${rows}</div>${propTable(m, 'target', e, TARGET_PROPS)}`;
  }
  IS.targetUrl = m => { const t = m.target; if (t.kind === 'url') return t.url; if (t.kind === 'provider') { const pv = A().providers.find(x => x.name === t.provider); if (!pv) return ''; return `${pv.type === 'On Premise' ? 'http' : pv.ssl === false ? 'http' : 'https'}://${pv.host}:${pv.port}${t.path || ''}`; } if (t.kind === 'proxy') { const q = IS.proxy(t.proxy); return q ? IS.apiUrl(q) : ''; } return ''; };
  function resTab(m, e) {
    const odata = m.stype === 'ODATA' && m.target.kind === 'provider' && m.target.link;
    return `<div class="is-ctb"><h3>Resources (${m.res.length})</h3><span class="grow"></span>${e && !odata ? B('Add', () => resDlg(m), 'Transparent', 'id="isApResAdd"') : ''}</div>
      ${odata && e ? '<p class="muted small">This API is linked to an OData API provider: its resources come from the service metadata and can\'t be added or deleted. You can choose which methods are allowed.</p>' : ''}
      <div id="isApRes">${m.res.map((r, i) => `<div class="is-res"><div class="is-resh"><b>${esc(r.title)}</b><span class="muted">${esc(r.path)}</span><span class="grow"></span>${e ? `${odata ? '' : `<ui5-button design="Transparent" icon="edit" data-cb="${cb(() => resDlg(m, r))}"></ui5-button><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { readDraft(); m.res.splice(i, 1); render(); })}"></ui5-button>`}` : ''}</div>
        <div class="is-meths">${['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].filter(x => e && odata ? ['GET', 'POST', 'PUT', 'DELETE'].includes(x) : r.methods.includes(x)).map(x => e && odata ? `<ui5-checkbox text="${x}" ${r.methods.includes(x) ? 'checked' : ''} data-cb="${cb(el => { r.methods = el.checked ? [...new Set([...r.methods, x])] : r.methods.filter(y => y !== x); })}"></ui5-checkbox>` : `<span class="is-meth ${x}">${x}</span>`).join('')}</div>${r.desc ? `<div class="muted small">${esc(r.desc)}</div>` : ''}</div>`).join('') || '<div class="is-empty">No resources. Choose Edit, then Add, to describe the paths this API offers.</div>'}</div>`;
  }
  function resDlg(m, r) {
    readDraft();
    form({ title: r ? 'Edit Resource' : 'Add Resource', size: 'md', values: r ? { title: r.title, path: r.path, methods: r.methods, desc: r.desc } : { methods: m.stype === 'SOAP' ? ['POST'] : ['GET'] },
      fields: [{ name: 'title', label: 'Title', req: true }, { name: 'path', label: m.stype === 'SOAP' ? 'Path Prefix (SOAP operation)' : 'Path Prefix', req: true, placeholder: '/orders', validate: v => v.startsWith('/') ? '' : 'Start the path with /' }, { name: 'methods', label: 'Operations', type: 'checks', req: true, options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3 }],
      submit: r ? 'OK' : 'Add', onSubmit: v => { if (r) Object.assign(r, v); else m.res.push(Object.assign({ id: uid('rs') }, v)); render(); } });
  }
  function revTab(p) {
    return `<div class="is-ctb"><h3>Revisions (${p.revs.length})</h3><span class="grow"></span>${B('Create Revision', () => createRev(p), 'Transparent', 'id="isApRevAdd"')}</div>
      <table class="is-tbl" id="isApRevs"><tr><th>Revision</th><th>Description</th><th>Created On</th><th>Created By</th><th>Deployed</th><th></th></tr>${p.revs.slice().reverse().map(r => `<tr><td>${r.rev}</td><td>${esc(r.note || '-')}</td><td>${fmtDate(r.at)}</td><td>${esc(r.by)}</td><td>${p.dep && p.dep.rev === r.rev ? `<span class="is-st Positive">${I('sys-enter-2')}Yes</span>` : ''}</td><td class="is-act">${r.snap ? B('Restore', () => confirmDlg('Restore Revision', `Replace the current draft of ${esc(p.name)} with revision ${r.rev}? Deploy afterwards to make it active.`, () => { const keep = { revs: p.revs, rev: p.rev, status: p.status, dep: p.dep, id: p.id }; Object.assign(p, clone(r.snap), keep); touch(p); commit(`Revision ${r.rev} restored`); }, 'Restore'), 'Transparent') : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="is-empty">No revisions yet. A revision is created on the first deployment.</td></tr>'}</table>`;
  }
  function saveApi(p) {
    readDraft(); const w = UI().draft;
    if (!w.title) { toast('Enter a title'); return; } if (!w.base || !w.base.startsWith('/')) { toast('The API base path must start with /'); return; }
    Object.assign(p, w); touch(p); UI().edit = null; UI().draft = null;
    if (p.status === 'Deployed') { if (!deploy(p, true)) { p.status = 'Error'; commit('Saved; redeployment failed'); } } else commit('API saved');
  }

  /* ---------- policy designer ---------- */
  function policyPage(p) {
    const u = UI(); const e = u.polEdit === p.id && u.pdraft; const m = e ? u.pdraft : p;
    if (!u.flow || u.flow.api !== p.id) u.flow = { api: p.id, ep: 'proxy', key: 'pre' };
    const fl = IS.flowOf(m, u.flow.ep, u.flow.key) || m.ep.proxy.pre;
    const selPol = u.polSel && m.pol[u.polSel] ? u.polSel : null;
    const tree = ['proxy', 'target'].map(ep => `<div class="is-pft"><div class="is-pfth"><b>${ep === 'proxy' ? 'ProxyEndpoint' : 'TargetEndpoint'}</b><span class="grow"></span>${e ? `<ui5-button design="Transparent" icon="add" tooltip="Add conditional flow" id="isPfAdd-${ep}" data-cb="${cb(() => condFlowDlg(m, ep))}"></ui5-button>` : ''}</div>
      ${IS.allFlows(m, ep).map(([k, l]) => { const f = IS.flowOf(m, ep, k); const n = f ? f.req.length + f.resp.length : 0; return `<a class="is-pfi ${u.flow.ep === ep && u.flow.key === k ? 'on' : ''}" data-cb="${cb(() => { u.flow = { api: p.id, ep, key: k }; u.polSel = null; render(); })}">${esc(l)}${n ? ` <span class="is-cnt">${n}</span>` : ''}</a>`; }).join('')}</div>`).join('')
      + `<div class="is-pft"><div class="is-pfth"><b>Scripts</b><span class="grow"></span>${e ? `<ui5-button design="Transparent" icon="add" id="isPsAdd" tooltip="Create script" data-cb="${cb(() => scriptDlg(m))}"></ui5-button>` : ''}</div>${Object.keys(m.scripts).map(n => `<a class="is-pfi" data-cb="${cb(() => scriptDlg(m, n, !e))}">${esc(n)}</a>`).join('') || '<div class="muted small is-pfi">No scripts</div>'}</div>`;
    const chip = (n, lane) => `<span class="is-pchip ${selPol === n ? 'on' : ''}" data-cb="${cb(() => { u.polSel = n; render(); })}">${I(polIcon(m.pol[n] && m.pol[n].type))}<span>${esc(n)}</span>${e ? `<ui5-icon name="decline" class="x" data-cb="${cb(() => { fl[lane] = fl[lane].filter(x => x !== n); if (!usedAnywhere(m, n)) delete m.pol[n]; if (u.polSel === n) u.polSel = null; render(); })}"></ui5-icon>` : ''}</span>`;
    const lane = (k, label) => `<div class="is-plane"><div class="is-planeh">${I(k === 'req' ? 'arrow-right' : 'arrow-left')}${label}</div><div class="is-planec">${fl[k].map(n => chip(n, k)).join(I('slim-arrow-right', 'is-parr')) || '<span class="muted small">No policies</span>'}</div></div>`;
    const flowCond = fl.cond !== undefined ? `<div class="is-pcond"><ui5-label show-colon>Condition String</ui5-label>${e && !fl.res ? `<ui5-input id="isFlowCond" value="${esc(fl.cond)}"></ui5-input>` : `<code>${esc(fl.cond || IS.resFlows(m).find(r => r.name === fl.name)?.cond || '')}</code>`}${e && !fl.res ? `<ui5-button design="Transparent" icon="delete" tooltip="Delete flow" data-cb="${cb(() => { const ep = m.ep[u.flow.ep]; ep.cond = ep.cond.filter(c => c !== fl); u.flow.key = 'pre'; render(); })}"></ui5-button>` : ''}</div>` : '';
    const palette = Object.entries(POL).map(([g, list]) => `<details class="is-ppg" ${u.pg === g || (!u.pg && g === 'Security Policies') ? 'open' : ''}><summary>${esc(g)}</summary>${Object.entries(list).map(([l, v]) => `<div class="is-ppi"><span>${I(polIcon(v[0]))}${esc(l)}</span>${e ? `<ui5-button design="Transparent" icon="add" class="is-ppadd" data-pol="${esc(l)}" data-cb="${cb(() => { u.pg = g; addPolicyDlg(m, l, fl); })}"></ui5-button>` : ''}</div>`).join('')}</details>`).join('');
    const pol = selPol && m.pol[selPol];
    const editor = pol ? `<div class="is-card is-ped" id="isPolEd"><div class="is-ctb"><h3>${esc(selPol)} <span class="muted small">${esc(IS.polLabel(pol.type))}</span></h3><span class="grow"></span></div>
      <div class="is-pcond"><ui5-label show-colon>Condition String</ui5-label>${e ? `<ui5-input id="isPolCond" value="${esc(pol.cond || '')}" placeholder='request.verb = "POST"'></ui5-input>` : `<code>${esc(pol.cond || '-')}</code>`}</div>
      <textarea class="is-xml" id="isPolXml" spellcheck="false" ${e ? '' : 'readonly'}>${esc(pol.xml)}</textarea></div>` : `<div class="is-card is-ped muted small">Select a policy in the flow to see its payload.${e ? ' Use + next to a policy type on the right to create one in the selected flow.' : ' Choose Edit to change policies.'}</div>`;
    const created = Object.keys(m.pol);
    const acts = e ? B('Update', () => updatePolicies(p), 'Emphasized', 'id="isPolUpdate"') + B('Cancel', () => { u.polEdit = null; u.pdraft = null; render(); }, 'Transparent', 'id="isPolCancel"')
      : B('Edit', () => { u.polEdit = p.id; u.pdraft = clone(p); render(); }, 'Emphasized', 'id="isPolEdit"') + `<ui5-button design="Transparent" id="isPolTpl" data-cb="${cb(el => showMenu(el, [{ label: 'Apply', icon: 'add-document', fn: () => applyTplDlg(p) }, { label: 'Save as Template', icon: 'save', fn: () => saveTplDlg(p) }]))}">Policy Template</ui5-button>`;
    return { title: 'Policies - ' + p.name, cls: 'is-polp', html: `<div class="is-page">${head2([['APIs', AP()], [p.title || p.name, AP('api', encodeURIComponent(p.name))]], 'Policy Designer', 'process', acts, `${stTag(p)} <span class="muted">· ${created.length} policies created</span>`)}
      <div class="is-pd"><div class="is-card is-pdl"><h3>Flows</h3>${tree}</div>
      <div class="is-pdc"><div class="is-card"><div class="is-ctb"><h3>${esc(u.flow.ep === 'proxy' ? 'ProxyEndpoint' : 'TargetEndpoint')} › ${esc(u.flow.key === 'pre' ? 'PreFlow' : u.flow.key === 'post' ? 'PostFlow' : u.flow.key)}</h3></div>${flowCond}${lane('req', 'Incoming Request')}${lane('resp', 'Outgoing Response')}
        ${created.length ? `<div class="is-pcreated"><span class="muted small">Created Policies:</span> ${created.map(n => `<a class="is-lnk small" data-cb="${cb(() => { u.polSel = n; render(); })}">${esc(n)}</a>`).join(', ')}</div>` : ''}</div>${editor}</div>
      <div class="is-card is-pdr"><h3>Policies</h3>${palette}</div></div></div>`,
      after: () => {
        const x = $('#isPolXml'); if (x && e) x.addEventListener('input', () => { pol.xml = x.value; });
        const c = $('#isPolCond'); if (c && e) c.addEventListener('input', () => { pol.cond = c.value; });
        const fc = $('#isFlowCond'); if (fc && e) fc.addEventListener('input', () => { fl.cond = fc.value; });
        $$('details.is-ppg').forEach(d => d.addEventListener('toggle', () => { if (d.open) u.pg = d.querySelector('summary').textContent; }));
      } };
  }
  const polIcon = t => ({ VerifyAPIKey: 'key', OAuthV2: 'shield', BasicAuthentication: 'locked', AccessControl: 'visits', SpikeArrest: 'trend-up', Quota: 'measure', ResponseCache: 'database', AssignMessage: 'edit', RaiseFault: 'error', KeyValueMapOperations: 'key-user-settings', Javascript: 'syntax', Script: 'syntax', JSONToXML: 'switch-views', XMLToJSON: 'switch-views', ExtractVariables: 'filter', ServiceCallout: 'outgoing-call', MessageLogging: 'document-text', JSONThreatProtection: 'shield', XMLThreatProtection: 'shield', RegularExpressionProtection: 'shield', StatisticsCollector: 'line-chart' }[t] || 'puzzle');
  IS.polIcon = polIcon;
  const usedAnywhere = (m, n) => ['proxy', 'target'].some(ep => { const e = m.ep[ep]; return [e.pre, e.post, ...e.cond].some(f => f.req.includes(n) || f.resp.includes(n)); });
  function addPolicyDlg(m, label, fl) {
    const [tag, xml] = Object.values(POL).find(g => g[label])[label];
    const base = tag.charAt(0).toLowerCase() + tag.slice(1); let n = base, i = 1; while (m.pol[n]) n = base + (++i);
    form({ title: 'Create Policy', size: 'sm', intro: `Policy type: <b>${esc(label)}</b>`, values: { name: n, stream: 'req' },
      fields: [{ name: 'name', label: 'Policy Name', req: true, validate: v => !/^[A-Za-z0-9_-]+$/.test(v) ? 'Use letters, digits, - and _' : m.pol[v] ? 'A policy with this name exists. Use another name.' : '' }, { name: 'stream', label: 'Stream', type: 'select', placeholder: false, options: [{ v: 'req', l: 'Incoming Request' }, { v: 'resp', l: 'Outgoing Response' }] }],
      submit: 'Add', onSubmit: v => { m.pol[v.name] = { type: tag, xml, cond: '' }; fl[v.stream].push(v.name); UI().polSel = v.name; render(); } });
  }
  function condFlowDlg(m, ep) {
    form({ title: 'Create Flow', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, validate: v => IS.allFlows(m, ep).some(f => f[0] === v) ? 'A flow with this name exists.' : '' }, { name: 'desc', label: 'Description' }, { name: 'cond', label: 'Condition String', placeholder: 'proxy.pathsuffix MatchesPath "/orders/**" and request.verb = "POST"', hint: 'Operators: = != MatchesPath Matches JavaRegex, combined with and / or.' }],
      submit: 'Add', onSubmit: v => { m.ep[ep].cond.push({ name: v.name, desc: v.desc, cond: v.cond, req: [], resp: [] }); UI().flow = { api: UI().flow.api, ep, key: v.name }; render(); } });
  }
  function scriptDlg(m, name, ro) {
    const s = name ? m.scripts[name] : null;
    form({ title: name ? (ro ? 'Script' : 'Edit Script') : 'Create Script', size: 'lg', values: s ? { name, type: s.type, body: s.body } : { type: 'JavaScript', body: '// context.setVariable sets a flow variable, for example a response header\ncontext.setVariable("response.header.x-processed-by", "API Management");\n' },
      fields: [{ name: 'name', label: 'Name', req: true, readonlyIf: () => !!name, validate: v => !name && m.scripts[v] ? 'A script with this name exists.' : '' }, { name: 'type', label: 'Script Type', type: 'select', placeholder: false, options: ['JavaScript', 'Python', 'XSL'] }, { name: 'body', label: 'Script', type: 'textarea', rows: 12, mono: true }],
      submit: ro ? 'Close' : 'OK', onSubmit: v => { if (ro) return; const ext = v.type === 'Python' ? '.py' : v.type === 'XSL' ? '.xsl' : '.js'; const n = name || (v.name.includes('.') ? v.name : v.name + ext); m.scripts[n] = { type: v.type, body: v.body }; render(); } });
  }
  function updatePolicies(p) {
    const w = UI().pdraft; Object.assign(p, { pol: w.pol, ep: w.ep, scripts: w.scripts }); touch(p); UI().polEdit = null; UI().pdraft = null;
    if (p.status === 'Deployed') { if (!deploy(p, true)) { p.status = 'Error'; commit('Policies saved; redeployment failed'); } } else commit('Policies updated');
  }
  function saveTplDlg(p) {
    form({ title: 'Save as Policy Template', size: 'sm', fields: [{ name: 'name', label: 'Name', req: true, validate: v => A().templates.some(t => t.name === v) ? 'A template with this name exists.' : !NAME_RE.test(v) ? 'Use letters, digits, - and _' : '' }, { name: 'title', label: 'Title', req: true }, { name: 'desc', label: 'Description', type: 'textarea', rows: 3 }],
      submit: 'Save', onSubmit: v => { if (!Object.keys(p.pol).length) return 'The API has no policies to save.'; A().templates.push({ name: v.name, title: v.title, desc: v.desc, pol: clone(p.pol), ep: clone(p.ep), scripts: clone(p.scripts), created: now(), by: IS.me() }); commit('Policy template saved'); } });
  }
  function applyTplDlg(p) {
    if (!A().templates.length) { infoDlg('Apply Policy Template', '<p>No policy templates yet. Open an API with policies and choose Policy Template › Save as Template.</p>'); return; }
    form({ title: 'Apply Policy Template', size: 'sm', fields: [{ name: 't', label: 'Policy Template', type: 'select', req: true, options: A().templates.map(t => ({ v: t.name, l: t.title + ' (' + t.name + ')' })) }],
      submit: 'Apply', onSubmit: v => { const t = A().templates.find(x => x.name === v.t); const clash = Object.keys(t.pol).filter(n => p.pol[n]); if (clash.length) return `The API already has policies named ${clash.join(', ')}. Rename them first.`;
        Object.assign(p.pol, clone(t.pol)); Object.assign(p.scripts, clone(t.scripts || {})); ['proxy', 'target'].forEach(ep => ['pre', 'post'].forEach(k => ['req', 'resp'].forEach(s => p.ep[ep][k][s].push(...t.ep[ep][k][s])))); t.ep.proxy.cond.concat(t.ep.target.cond).forEach(() => {});
        touch(p); if (p.status === 'Deployed') deploy(p, true); else commit('Policy template applied'); } });
  }

  /* ---------- products ---------- */
  function productList() {
    const q = (UI().qp || '').toLowerCase(); const rows = A().products.filter(p => !q || (p.name + p.title).toLowerCase().includes(q));
    const calls = pr => pr.apis.reduce((s, n) => s + IS.callsMonth(n), 0);
    return { html: `<div class="is-card">${learn('A <b>product</b> bundles API proxies for application developers. Published products appear on the Developer Hub (<b>Engage</b>), where developers subscribe and get an application key. Quota values on the product are read by Quota policies that refer to them.', 'docs')}
      <div class="is-ctb"><h3>Products (${rows.length})</h3><span class="grow"></span>${search('p')}${B('Create', () => go(AP('product', 'new')), 'Transparent', 'id="isPrCreate"')}</div>
      <table class="is-tbl" id="isPrTbl"><tr><th>Name</th><th>Status</th><th>APIs</th><th>Calls (This Month)</th><th>Last Changed</th></tr>${rows.map(p => `<tr class="is-row" data-href="${AP('product', encodeURIComponent(p.name))}"><td><b>${esc(p.title)}</b><div class="muted small">${esc(p.name)}</div></td><td>${p.published ? `<span class="is-st Positive">${I('sys-enter-2')}Published</span>` : '<span class="is-st None">Draft</span>'}</td><td>${p.apis.length}</td><td>${metric(calls(p))}</td><td>${fmtDate(p.changed)}</td></tr>`).join('') || `<tr><td colspan="5" class="is-empty">No products yet. Choose Create.</td></tr>`}</table></div>` };
  }
  function productPage(name, tab) {
    const isNew = name === 'new'; const u = UI();
    if (isNew && (!u.prDraft || u.prDraft._orig)) u.prDraft = { name: '', title: '', short: '', desc: '', quota: { limit: '', interval: '1', unit: 'Hour' }, scope: '', apis: [], attrs: [], roles: { disc: [], sub: [] }, published: false };
    const pr = isNew ? null : A().products.find(x => x.name === name); if (!isNew && !pr) return missing('Product');
    const e = isNew || (u.prEdit === name && u.prDraft); const m = e ? (isNew ? u.prDraft : u.prDraft) : pr;
    const rd = () => { if (!e) return; $$('[data-pf]').forEach(el => { const k = el.dataset.pf; if (k.startsWith('q.')) m.quota[k.slice(2)] = el.tagName === 'UI5-SELECT' ? el.selectedOption.textContent : el.value; else m[k] = el.value; }); };
    const setTab = k => { rd(); go(AP('product', encodeURIComponent(name), k)); };
    const save = publish => { rd(); if (!m.name || !NAME_RE.test(m.name)) { toast('Enter a valid product name'); return; } if (!m.title) { toast('Enter a title'); return; } if (publish && !m.apis.length) { infoDlg('Publish', '<p>Add at least one API before you publish the product.</p>'); return; }
      if (isNew) { if (A().products.some(x => x.name === m.name)) { toast('A product with this name exists'); return; } const n = Object.assign(clone(m), { created: now(), changed: now(), by: IS.me(), published: !!publish }); A().products.push(n); u.prDraft = null; commit(publish ? 'Product published' : 'Product saved'); go(AP('product', encodeURIComponent(n.name))); return; }
      Object.assign(pr, clone(m), { name: pr.name, changed: now(), published: publish === undefined ? pr.published : publish }); delete pr._orig; u.prEdit = null; u.prDraft = null; commit(publish ? 'Product published' : 'Product saved'); };
    const acts = e ? B(isNew ? 'Create' : 'Save', () => save(), 'Transparent', 'id="isPrSave"') + B('Publish', () => save(true), 'Emphasized', 'id="isPrPublish"') + B('Cancel', () => { u.prEdit = null; u.prDraft = null; isNew ? go(AP() + '?tab=products') : render(); }, 'Transparent')
      : B('Edit', () => { u.prEdit = name; u.prDraft = Object.assign(clone(pr), { _orig: 1 }); render(); }, 'Emphasized', 'id="isPrEdit"') + (pr.published ? B('Unpublish', () => { const subs = (IS.apApps ? IS.apApps() : A().apps).filter(a => a.products.includes(pr.name)); if (subs.length) { infoDlg('Unpublish', `<p>${subs.length} application(s) subscribe to this product (${subs.map(a => esc(a.title)).join(', ')}). Delete the subscriptions on the Developer Hub first.</p>`); return; } pr.published = false; commit('Product unpublished'); }, 'Transparent') : B('Publish', () => { if (!pr.apis.length) { infoDlg('Publish', '<p>Add at least one API first.</p>'); return; } pr.published = true; commit('Product published'); }, 'Transparent', 'id="isPrPublish"'))
        + B('Copy', () => { const c = Object.assign(clone(pr), { name: pr.name + '_copy', title: pr.title + ' Copy', published: false, created: now(), changed: now() }); A().products.push(c); commit('Product copied'); go(AP('product', encodeURIComponent(c.name))); }, 'Transparent') + B('Delete', () => { if (A().apps.some(a => a.products.includes(pr.name))) { infoDlg('Delete Product', '<p>Applications subscribe to this product. Delete their subscriptions first.</p>'); return; } confirmDlg('Delete Product', `Delete product ${esc(pr.name)}?`, () => { A().products.splice(A().products.indexOf(pr), 1); commit('Product deleted'); go(AP() + '?tab=products'); }, 'Delete', true); }, 'Transparent');
    let body;
    if (tab === 'apis') body = `<div class="is-ctb"><h3>APIs (${m.apis.length})</h3><span class="grow"></span>${e ? B('Add', () => { rd(); form({ title: 'Add APIs', size: 'md', fields: [{ name: 'a', label: 'APIs', type: 'checks', options: A().proxies.filter(x => !m.apis.includes(x.name)).map(x => ({ v: x.name, l: `${x.title} (${x.name})`, d: x.status === 'Deployed' ? x.base : 'Not deployed: deploy it before consumers call it' })) }], submit: 'OK', onSubmit: v => { m.apis.push(...v.a); render(); } }); }, 'Transparent', 'id="isPrApiAdd"') : ''}</div>
      <table class="is-tbl" id="isPrApis"><tr><th>Name</th><th>Status</th><th>Base Path</th><th>Resources</th>${e ? '<th></th>' : ''}</tr>${m.apis.map(n => { const x = IS.proxy(n); return `<tr><td><b>${esc(x ? x.title : n)}</b><div class="muted small">${esc(n)}</div></td><td>${x ? stTag(x) : 'Deleted'}</td><td>${esc(x ? x.base : '')}</td><td>${x ? x.res.map(r => esc(r.path)).join(', ') || 'All' : ''}</td>${e ? `<td class="is-act"><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { rd(); m.apis = m.apis.filter(y => y !== n); render(); })}"></ui5-button></td>` : ''}</tr>`; }).join('') || `<tr><td colspan="5" class="is-empty">No APIs. ${e ? 'Choose Add.' : 'Choose Edit, then Add.'}</td></tr>`}</table>`;
    else if (tab === 'permissions') body = `<p class="muted small">Restrict who sees (Discovery) and who may subscribe to (Subscription) this product on the Developer Hub with custom role attributes. Leave empty to allow all registered developers.</p><div class="is-form">${fr('Discovery Roles', e ? `<ui5-input data-pf="rolesDisc" value="${esc(m.roles.disc.join(', '))}" placeholder="Comma-separated role names"></ui5-input>` : `<span>${esc(m.roles.disc.join(', ') || 'All')}</span>`)}${fr('Subscription Roles', e ? `<ui5-input data-pf="rolesSub" value="${esc(m.roles.sub.join(', '))}" placeholder="Comma-separated role names"></ui5-input>` : `<span>${esc(m.roles.sub.join(', ') || 'All')}</span>`)}</div>`;
    else if (tab === 'attrs') body = `<div class="is-ctb"><h3>Custom Attributes (${m.attrs.length})</h3><span class="grow"></span>${e ? B('Add', () => { rd(); form({ title: 'Add Custom Attribute', size: 'sm', fields: [{ name: 'n', label: 'Name', req: true }, { name: 'v', label: 'Value', req: true }], submit: 'Add', onSubmit: v => { if (m.attrs.length >= 18) return 'A product can have at most 18 custom attributes.'; m.attrs.push(v); render(); } }); }, 'Transparent', 'id="isPrAttrAdd"') : ''}</div><table class="is-tbl"><tr><th>Name</th><th>Value</th>${e ? '<th></th>' : ''}</tr>${m.attrs.map((a, i) => `<tr><td>${esc(a.n)}</td><td>${esc(a.v)}</td>${e ? `<td class="is-act"><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { m.attrs.splice(i, 1); render(); })}"></ui5-button></td>` : ''}</tr>`).join('') || '<tr><td colspan="3" class="is-empty">No custom attributes. Policies read them as verifyapikey.&lt;policy&gt;.apiproduct.&lt;name&gt;.</td></tr>'}</table>`;
    else body = `<div class="is-form" id="isPrOv">${fr('Name', isNew ? `<ui5-input data-pf="name" value="${esc(m.name)}" id="isPrName"></ui5-input>` : `<span>${esc(m.name)}</span>`, true)}${fr('Title', e ? `<ui5-input data-pf="title" value="${esc(m.title)}"></ui5-input>` : `<span>${esc(m.title)}</span>`, true)}
      ${fr('Short Text', e ? `<ui5-input data-pf="short" value="${esc(m.short)}"></ui5-input>` : `<span>${esc(m.short || '-')}</span>`)}${fr('Description', e ? `<ui5-textarea data-pf="desc" value="${esc(m.desc)}" rows="3"></ui5-textarea>` : `<span>${esc(m.desc || '-')}</span>`)}
      ${fr('Quota', e ? `<div class="is-quota"><ui5-input data-pf="q.limit" type="Number" value="${esc(m.quota.limit)}" placeholder="Requests"></ui5-input><span>requests every</span><ui5-input data-pf="q.interval" type="Number" value="${esc(m.quota.interval)}"></ui5-input><ui5-select data-pf="q.unit">${['Minute', 'Hour', 'Day', 'Week', 'Month'].map(x => `<ui5-option ${m.quota.unit === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select></div>` : `<span>${m.quota.limit ? `${esc(m.quota.limit)} requests every ${esc(m.quota.interval)} ${esc(m.quota.unit)}(s)` : 'Not set'}</span>`)}
      ${fr('Scope', e ? `<ui5-input data-pf="scope" value="${esc(m.scope)}" placeholder="Read-only"></ui5-input>` : `<span>${esc(m.scope || '-')}</span>`)}${isNew ? '' : fr('Subscriptions', `<span>${A().apps.filter(a => a.products.includes(m.name)).length} applications</span>`)}</div>
      <p class="muted small">A quota on the product is only enforced when the APIs have a Verify API Key policy and a Quota policy that refers to it (for example countRef="verifyapikey.verifyAPIKey.apiproduct.developer.quota.limit").</p>`;
    return { title: isNew ? 'New Product' : m.title, html: `<div class="is-page">${head2([['Products', AP() + '?tab=products']], isNew ? 'New Product' : m.title, 'product', acts, isNew ? '' : (pr.published ? `<span class="is-st Positive">${I('sys-enter-2')}Published</span>` : '<span class="is-st None">Draft</span>'))}
      ${IS.tabBar([['overview', 'Overview'], ['apis', `APIs (${m.apis.length})`], ['permissions', 'Permissions'], ['attrs', 'Custom Attributes']], tab, setTab, 'isPrTabs')}<div class="is-card">${body}</div></div>`,
      after: () => { if (e) $$('[data-pf="rolesDisc"],[data-pf="rolesSub"]').forEach(el => el.addEventListener('change', () => { m.roles[el.dataset.pf === 'rolesDisc' ? 'disc' : 'sub'] = el.value.split(',').map(s => s.trim()).filter(Boolean); })); } };
  }

  /* ---------- policy templates ---------- */
  function templateList() {
    const rows = A().templates;
    return { html: `<div class="is-card">${learn('A <b>policy template</b> is a reusable set of policies and scripts. Save one from the policy designer of an API (Policy Template › Save as Template) and apply it to other APIs.', 'docs')}
      <div class="is-ctb"><h3>Policy Templates (${rows.length})</h3><span class="grow"></span>${B('Import', () => form({ title: 'Import Policy Template', size: 'sm', fields: [{ name: 'f', label: 'File', type: 'file', accept: '.json', req: true }], submit: 'Import', onSubmit: v => { let j; try { j = JSON.parse(v.f); } catch (e) { return 'Not a valid policy template file.'; } if (!j.name || !j.pol) return 'Not a valid policy template file.'; if (A().templates.some(t => t.name === j.name)) return 'A template with this name exists.'; A().templates.push(j); commit('Policy template imported'); } }), 'Transparent', 'id="isPtImport"')}</div>
      <table class="is-tbl" id="isPtTbl"><tr><th>Name</th><th>Policies</th><th>Created</th></tr>${rows.map(t => `<tr class="is-row" data-href="${AP('template', encodeURIComponent(t.name))}"><td><b>${esc(t.title)}</b><div class="muted small">${esc(t.name)}</div></td><td>${Object.keys(t.pol).length}</td><td>${fmtDate(t.created)} by ${esc(t.by)}</td></tr>`).join('') || '<tr><td colspan="3" class="is-empty">No policy templates.</td></tr>'}</table></div>` };
  }
  function templatePage(name) {
    const t = A().templates.find(x => x.name === name); if (!t) return missing('Policy template');
    const acts = B('Export', () => { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([JSON.stringify(t, null, 2)])); l.download = t.name + '.json'; l.click(); }, 'Transparent') + B('Delete', () => confirmDlg('Delete Policy Template', `Delete ${esc(t.name)}? APIs that applied it keep their policies.`, () => { A().templates.splice(A().templates.indexOf(t), 1); commit('Policy template deleted'); go(AP() + '?tab=templates'); }, 'Delete', true), 'Transparent');
    return { title: t.title, html: `<div class="is-page">${head2([['Policy Templates', AP() + '?tab=templates']], t.title, 'document-text', acts, esc(t.desc || ''))}<div class="is-card"><table class="is-tbl"><tr><th>Policy</th><th>Type</th><th>Flow</th></tr>${Object.entries(t.pol).map(([n, p]) => { const where = []; ['proxy', 'target'].forEach(ep => ['pre', 'post'].forEach(k => ['req', 'resp'].forEach(s => { if (t.ep[ep][k][s].includes(n)) where.push(`${ep === 'proxy' ? 'ProxyEndpoint' : 'TargetEndpoint'} ${k === 'pre' ? 'PreFlow' : 'PostFlow'} (${s === 'req' ? 'Incoming Request' : 'Outgoing Response'})`); }))); return `<tr><td><b>${esc(n)}</b></td><td>${esc(IS.polLabel(p.type))}</td><td>${esc(where.join('; ') || '-')}</td></tr>`; }).join('')}</table></div></div>` };
  }

  /* ---------- Configure › APIs ---------- */
  const CF = (...p) => H('configure', 'apis', ...p);
  IS.pages['configure/apis'] = ctx => {
    if (!IS.active('apim')) return noApim();
    A(); const [, , kind, name, tab] = ctx.parts;
    if (kind === 'provider' && name) return providerPage(decodeURIComponent(name), tab || 'overview');
    if (kind === 'kvm' && name) return kvmPage(decodeURIComponent(name));
    const t = ctx.q.tab || UI().cfTab || 'providers'; UI().cfTab = t;
    const body = t === 'kvms' ? kvmList() : t === 'certs' ? certList() : providerList();
    return { title: 'Configure APIs', html: `<div class="is-page">${head2([], 'Configure', 'action-settings', '', 'API providers, key value maps and certificates used by your API proxies')}
      ${IS.tabBar([['providers', `API Providers (${A().providers.length})`], ['kvms', `Key Value Maps (${A().kvms.length})`], ['certs', 'Certificates']], t, k => { UI().cfTab = k; go(CF() + '?tab=' + k); }, 'isCfTabs')}${body}</div>`, after: () => { IS.wireRows(); wireSearch(); } };
  };
  const PTYPES = ['Internet', 'On Premise', 'Open Connectors', 'Cloud Integration'];
  function providerList() {
    const q = (UI().qv || '').toLowerCase(); const rows = A().providers.filter(p => !q || (p.name + p.host).toLowerCase().includes(q));
    return `<div class="is-card">${learn('An <b>API provider</b> describes a back-end system once (host, port, connection type, catalog service), so that you can discover its services when you create API proxies. On Premise providers go through the Cloud Connector, so the virtual host must be exposed there.', 'docs')}
      <div class="is-ctb"><h3>API Providers (${rows.length})</h3><span class="grow"></span>${B('Create', () => go(CF('provider', 'new')), 'Emphasized', 'id="isPvCreate"')}${search('v')}</div>
      <table class="is-tbl" id="isPvTbl"><tr><th>Name</th><th>Type</th><th>Host</th><th>Last Changed</th><th>Test Connection</th></tr>${rows.map(p => `<tr class="is-row" data-href="${CF('provider', encodeURIComponent(p.name))}"><td><b>${esc(p.name)}</b><div class="muted small">${esc(p.desc)}</div></td><td>${esc(p.type)}</td><td>${esc(p.host)}${p.port ? ':' + p.port : ''}</td><td>${fmtDate(p.changed)}</td><td><ui5-button design="Transparent" icon="connected" class="is-pvtest" data-cb="${cb(() => testProvider(p))}" tooltip="Test Connection"></ui5-button></td></tr>`).join('') || '<tr><td colspan="5" class="is-empty">No API providers. Choose Create.</td></tr>'}</table></div>`;
  }
  IS.provTest = p => {
    if (p.type === 'Internet') { if (/fail|invalid|unknown/i.test(p.host) || !/\.[a-z]{2,}$/i.test(p.host)) return { ok: false, msg: `Unknown host: ${p.host}. Check the host name.` }; if (p.port === 80 && p.ssl) return { ok: false, msg: 'SSL handshake failed: port 80 does not speak TLS. Use port 443 with Use SSL.' }; return { ok: true, msg: `Connection to ${p.host}:${p.port} successful (HTTP 200).` }; }
    if (p.type === 'On Premise') { const sa = IS.access().sa; const cc = window.C && C.ccList ? C.ccList(sa) : []; const conn = cc.find(c => (c.loc || '') === (p.loc || '')); if (!conn) return { ok: false, msg: `No Cloud Connector with location ID "${p.loc || '(empty)'}" is connected to subaccount ${sa.name}. Connect one (cockpit › Connectivity › Cloud Connectors).` }; const mapped = (conn.maps || []).some(mp => mp.vhost === p.host); if (!mapped) return { ok: false, msg: `The Cloud Connector ${conn.loc || '(default)'} does not expose virtual host ${p.host}. Add a system mapping for ${p.host}:${p.port}.` }; return { ok: true, msg: `Connection through Cloud Connector to ${p.host}:${p.port} successful.` }; }
    if (p.type === 'Cloud Integration') { if (!p.host) return { ok: false, msg: 'Enter the Cloud Integration host.' }; if (p.auth === 'OAuth2ClientCredentials' && (!p.cid || !p.tokenUrl)) return { ok: false, msg: 'Enter client ID, client secret and token URL.' }; return { ok: true, msg: `Connected to Cloud Integration ${p.host}. ${IS.allArts().filter(a => a.rt).length} deployed artifacts visible.` }; }
    if (!p.orgSecret || !p.userSecret) return { ok: false, msg: 'Enter the organization secret and user secret from the Open Connectors settings.' };
    return { ok: true, msg: 'Connection to Open Connectors successful.' };
  };
  function testProvider(p) { const r = IS.provTest(p); infoDlg('Test Connection', `<ui5-message-strip design="${r.ok ? 'Positive' : 'Negative'}" hide-close-button>${esc(r.msg)}</ui5-message-strip>`); }
  function providerPage(name, tab) {
    const isNew = name === 'new'; const u = UI();
    if (isNew && (!u.pvDraft || u.pvDraft._orig)) u.pvDraft = { name: '', desc: '', type: 'Internet', host: '', port: 443, ssl: true, trust: '', key: '', loc: '', auth: 'None', client: '', cid: '', csec: '', tokenUrl: '', user: '', pwd: '', region: 'Europe', orgSecret: '', userSecret: '', cat: { prefix: '', url: '', trustAll: false, auth: 'None', user: '', pwd: '' } };
    const pv = isNew ? null : A().providers.find(x => x.name === name); if (!isNew && !pv) return missing('API provider');
    const e = isNew || (u.pvEdit === name && u.pvDraft); const m = e ? u.pvDraft : pv;
    const rd = () => { if (!e) return; $$('[data-vf]').forEach(el => { const k = el.dataset.vf; let v = el.tagName === 'UI5-SELECT' ? el.selectedOption.getAttribute('value') : el.tagName === 'UI5-CHECKBOX' ? el.checked : el.value; if (k === 'port') v = Number(v) || ''; if (k.startsWith('c.')) m.cat[k.slice(2)] = v; else m[k] = v; }); };
    const I2 = (k, v, ph = '', type = 'Text') => e ? `<ui5-input data-vf="${k}" value="${esc(v ?? '')}" placeholder="${esc(ph)}" type="${type}"></ui5-input>` : `<span>${esc(type === 'Password' ? (v ? '••••••' : '-') : (v || '-'))}</span>`;
    const S2 = (k, v, opts, rr) => e ? `<ui5-select data-vf="${k}" ${rr ? 'data-vrr="1"' : ''}>${opts.map(o => `<ui5-option value="${esc(o)}" ${o === v ? 'selected' : ''}>${esc(o)}</ui5-option>`).join('')}</ui5-select>` : `<span>${esc(v || '-')}</span>`;
    const C2 = (k, v) => e ? `<ui5-checkbox data-vf="${k}" ${v ? 'checked' : ''}></ui5-checkbox>` : `<span>${v ? 'Yes' : 'No'}</span>`;
    let body;
    if (tab === 'connection') {
      let rows = fr('Type', S2('type', m.type, PTYPES, 1));
      if (m.type === 'Internet') rows += fr('Host', I2('host', m.host, 'example.com'), true) + fr('Port', I2('port', m.port, '443', 'Number'), true) + fr('Use SSL', C2('ssl', m.ssl)) + fr('Trust Store', S2('trust', m.trust, ['', ...A().certs.filter(c => c.kind === 'Trust Store').map(c => c.store)].filter((x, i, a) => a.indexOf(x) === i))) + fr('Key Store Certificate', S2('key', m.key, ['', ...A().certs.filter(c => c.kind === 'Key Store').map(c => c.store + '/' + c.alias)]));
      if (m.type === 'On Premise') rows += fr('Host', I2('host', m.host, 'virtual host from the Cloud Connector'), true) + fr('Port', I2('port', m.port, '', 'Number'), true) + fr('Location ID', I2('loc', m.loc)) + fr('Authentication', S2('auth', m.auth, ['None', 'Principal Propagation'])) + fr('Additional Property: sap-client', I2('client', m.client, '100'));
      if (m.type === 'Open Connectors') rows += fr('Region', S2('region', m.region, ['Europe', 'North America', 'Asia Pacific'], 1)) + fr('Host', `<span>${{ 'Europe': 'api.openconnectors.eu3.ext.hana.ondemand.com', 'North America': 'api.openconnectors.us2.ext.hana.ondemand.com', 'Asia Pacific': 'api.openconnectors.ap1.ext.hana.ondemand.com' }[m.region || 'Europe']}</span>`) + fr('Port', '<span>443</span>') + fr('Organization Secret', I2('orgSecret', m.orgSecret, '', 'Password'), true) + fr('User Secret', I2('userSecret', m.userSecret, '', 'Password'), true);
      if (m.type === 'Cloud Integration') rows += fr('Cloud Integration Host', I2('host', m.host, `${D().tenant || 'tenant'}.it-cpi018.cfapps.eu10-003.hana.ondemand.com`), true) + fr('Port', I2('port', m.port || 443, '443', 'Number')) + fr('Authentication', S2('auth', m.auth === 'None' ? 'Basic' : m.auth, ['Basic', 'OAuth2ClientCredentials'], 1)) + (m.auth === 'OAuth2ClientCredentials' ? fr('Client ID', I2('cid', m.cid), true) + fr('Client Secret', I2('csec', m.csec, '', 'Password'), true) + fr('Token URL', I2('tokenUrl', m.tokenUrl, 'https://<subdomain>.authentication.eu10.hana.ondemand.com/oauth/token'), true) : fr('User Name', I2('user', m.user), true) + fr('Password', I2('pwd', m.pwd, '', 'Password'), true));
      body = `<div class="is-form" id="isPvConn">${rows}</div>`;
    } else if (tab === 'catalog') {
      body = `<div class="is-form" id="isPvCat">${fr('Path Prefix', I2('c.prefix', m.cat.prefix, '/sap/opu/odata'))}${fr('Service Collection URL', I2('c.url', m.cat.url, '/sap/opu/odata/IWFND/CATALOGSERVICE;v=2/ServiceCollection'))}${fr('Trust All', C2('c.trustAll', m.cat.trustAll))}${fr('Authentication Type', S2('c.auth', m.cat.auth, ['None', 'Basic', 'SAML', 'OAuth'], 1))}${m.cat.auth === 'Basic' ? fr('User Name', I2('c.user', m.cat.user)) + fr('Password', I2('c.pwd', m.cat.pwd, '', 'Password')) : ''}</div><p class="muted small">The catalog service lists the OData services of an SAP Gateway system, so that Discover on Create API can show them.</p>`;
    } else body = `<div class="is-form" id="isPvOv">${fr('Name', isNew ? I2('name', m.name) : `<span>${esc(m.name)}</span>`, true)}${fr('Description', e ? `<ui5-textarea data-vf="desc" value="${esc(m.desc)}" rows="4"></ui5-textarea>` : `<span>${esc(m.desc || '-')}</span>`)}</div>`;
    const save = () => { rd(); const reserved = ['DEST_CI', 'APIMGMT_PORTAL', 'ContentCatalog', 'ON_PREM', 'Apimgmt_rt', 'TC']; if (!m.name || !NAME_RE.test(m.name)) { toast('Enter a valid name (letters, digits, - and _)'); return; } if (reserved.some(r => m.name === r || m.name.startsWith(r + '_') || (r === 'Apimgmt_rt' && m.name.startsWith(r)))) { infoDlg('Save', `<ui5-message-strip design="Negative" hide-close-button>The name ${esc(m.name)} is reserved. Do not use DEST_CI, APIMGMT_PORTAL, ContentCatalog, ON_PREM, Apimgmt_rt*, TC or TC_*.</ui5-message-strip>`); return; }
      if (m.type !== 'Open Connectors' && !m.host) { toast('Enter the host on the Connection tab'); go(CF('provider', encodeURIComponent(name), 'connection')); return; }
      if (isNew) { if (A().providers.some(x => x.name === m.name)) { toast('An API provider with this name exists'); return; } A().providers.push(Object.assign(clone(m), { id: uid('pv'), changed: now() })); u.pvDraft = null; commit('API provider created'); go(CF('provider', encodeURIComponent(m.name))); return; }
      Object.assign(pv, clone(m), { changed: now() }); delete pv._orig; u.pvEdit = null; u.pvDraft = null; commit('API provider saved'); };
    const acts = e ? B('Save', save, 'Emphasized', 'id="isPvSave"') + B('Test Connection', () => { rd(); testProvider(m); }, 'Transparent', 'id="isPvTest"') + B('Cancel', () => { u.pvEdit = null; u.pvDraft = null; isNew ? go(CF()) : render(); }, 'Transparent')
      : B('Edit', () => { u.pvEdit = name; u.pvDraft = Object.assign(clone(pv), { _orig: 1 }); render(); }, 'Emphasized', 'id="isPvEdit"') + B('Test Connection', () => testProvider(pv), 'Transparent', 'id="isPvTest"') + B('Delete', () => { const used = A().proxies.filter(x => x.target.kind === 'provider' && x.target.provider === pv.name); if (used.length) { infoDlg('Delete', `<p>API proxies use this provider: ${used.map(x => esc(x.name)).join(', ')}. Change their target first.</p>`); return; } confirmDlg('Delete API Provider', `Delete ${esc(pv.name)}?`, () => { A().providers.splice(A().providers.indexOf(pv), 1); commit('API provider deleted'); go(CF()); }, 'Delete', true); }, 'Transparent');
    return { title: isNew ? 'New API Provider' : m.name, html: `<div class="is-page">${head2([['API Providers', CF()]], isNew ? 'New API Provider' : m.name, 'it-system', acts, isNew ? '' : esc(m.type))}
      ${IS.tabBar([['overview', 'Overview'], ['connection', 'Connection'], ['catalog', 'Catalog Service Settings']], tab, k => { rd(); go(CF('provider', encodeURIComponent(name), k)); }, 'isPvTabs')}<div class="is-card">${body}</div></div>`,
      after: () => { $$('[data-vrr]').forEach(el => el.addEventListener('change', () => { rd(); if (m.type === 'Internet' && !m.port) m.port = 443; if (m.type === 'Cloud Integration' && m.auth === 'None') m.auth = 'Basic'; render(); })); } };
  }
  function kvmList() {
    return `<div class="is-card">${learn('A <b>key value map</b> stores configuration and secrets (for example back-end credentials) outside the API proxy. The Key Value Map Operations policy reads entries at runtime; variables that start with <code>private.</code> are hidden in debug sessions. Encrypted maps show values masked.', 'docs')}
      <div class="is-ctb"><h3>Key Value Maps (${A().kvms.length})</h3><span class="grow"></span>${B('Create', () => go(CF('kvm', 'new')), 'Emphasized', 'id="isKvmCreate"')}</div>
      <table class="is-tbl" id="isKvmTbl"><tr><th>Name</th><th>Encrypted</th><th>Entries</th><th>Last Changed</th></tr>${A().kvms.map(k => `<tr class="is-row" data-href="${CF('kvm', encodeURIComponent(k.name))}"><td><b>${esc(k.name)}</b></td><td>${k.enc ? 'Yes' : 'No'}</td><td>${k.entries.length}</td><td>${fmtDate(k.changed)}</td></tr>`).join('') || '<tr><td colspan="4" class="is-empty">No key value maps.</td></tr>'}</table></div>`;
  }
  function kvmPage(name) {
    const isNew = name === 'new'; const u = UI();
    if (isNew && (!u.kvDraft || u.kvDraft._orig)) u.kvDraft = { name: '', enc: false, entries: [{ k: '', v: '' }] };
    const k = isNew ? null : A().kvms.find(x => x.name === name); if (!isNew && !k) return missing('Key value map');
    const e = isNew || (u.kvEdit === name && u.kvDraft); const m = e ? u.kvDraft : k;
    const rd = () => { if (!e) return; const n = $('#isKvmName'); if (n) m.name = n.value; const c = $('#isKvmEnc'); if (c) m.enc = c.checked; $$('.is-kve').forEach(el => { m.entries[+el.dataset.i][el.dataset.f] = el.value; }); };
    const save = () => { rd(); if (!m.name) { toast('Enter a name'); return; } const ents = m.entries.filter(x => x.k); if (new Set(ents.map(x => x.k)).size !== ents.length) { toast('Entry names must be unique'); return; }
      if (isNew) { if (A().kvms.some(x => x.name === m.name)) { toast('A key value map with this name exists'); return; } A().kvms.push({ name: m.name, enc: m.enc, entries: ents, changed: now() }); u.kvDraft = null; commit('Key value map created'); go(CF('kvm', encodeURIComponent(m.name))); return; }
      Object.assign(k, { entries: ents, changed: now() }); u.kvEdit = null; u.kvDraft = null; commit('Key value map saved'); };
    const acts = e ? B('Save', save, 'Emphasized', 'id="isKvmSave"') + B('Cancel', () => { u.kvEdit = null; u.kvDraft = null; isNew ? go(CF() + '?tab=kvms') : render(); }, 'Transparent')
      : B('Edit', () => { u.kvEdit = name; u.kvDraft = Object.assign(clone(k), { _orig: 1 }); render(); }, 'Emphasized', 'id="isKvmEdit"') + B('Delete', () => confirmDlg('Delete Key Value Map', `Delete ${esc(k.name)}? Policies that read it fail at runtime.`, () => { A().kvms.splice(A().kvms.indexOf(k), 1); commit('Key value map deleted'); go(CF() + '?tab=kvms'); }, 'Delete', true), 'Transparent');
    const mask = v => m.enc ? '••••••••' : esc(v);
    return { title: isNew ? 'New Key Value Map' : m.name, html: `<div class="is-page">${head2([['Key Value Maps', CF() + '?tab=kvms']], isNew ? 'New Key Value Map' : m.name, 'key-user-settings', acts, isNew ? '' : (m.enc ? 'Encrypted' : 'Not encrypted'))}<div class="is-card">
      <div class="is-form">${fr('Name', isNew ? `<ui5-input id="isKvmName" value="${esc(m.name)}"></ui5-input>` : `<span>${esc(m.name)}</span>`, true)}${fr('Encrypt Key Value Map', isNew ? `<ui5-checkbox id="isKvmEnc" ${m.enc ? 'checked' : ''}></ui5-checkbox>` : `<span>${m.enc ? 'Yes' : 'No'}</span>`)}</div>
      <div class="is-ctb"><h3>Entries (${m.entries.length})</h3><span class="grow"></span>${e ? B('Add', () => { rd(); m.entries.push({ k: '', v: '' }); render(); }, 'Transparent', 'id="isKvmAdd"') : ''}</div>
      <table class="is-tbl" id="isKvmEnt"><tr><th>Name</th><th>Value</th>${e ? '<th></th>' : ''}</tr>${m.entries.map((x, i) => `<tr><td>${e ? `<ui5-input class="is-kve" data-i="${i}" data-f="k" value="${esc(x.k)}"></ui5-input>` : esc(x.k)}</td><td>${e ? `<ui5-input class="is-kve" data-i="${i}" data-f="v" value="${esc(x.v)}" type="${m.enc ? 'Password' : 'Text'}"></ui5-input>` : mask(x.v)}</td>${e ? `<td class="is-act"><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => { rd(); m.entries.splice(i, 1); render(); })}"></ui5-button></td>` : ''}</tr>`).join('')}</table></div></div>` };
  }
  function certList() {
    const list = A().certs;
    return `<div class="is-card">${learn('Certificates are kept in <b>certificate stores</b>: a <b>trust store</b> holds certificates of servers you trust (used by an API provider with Use SSL), a <b>key store</b> holds your own key pair for client-certificate authentication.', 'docs')}
      <div class="is-ctb"><h3>Certificates (${list.length})</h3><span class="grow"></span>${B('Create', certDlg, 'Emphasized', 'id="isCertCreate"')}</div>
      <table class="is-tbl" id="isCertTbl"><tr><th>Certificate Store</th><th>Type</th><th>Certificate Name</th><th>Subject</th><th>Valid Until</th><th></th></tr>${list.map((c, i) => { const exp = Date.parse(c.valid) < Date.now(); return `<tr><td><b>${esc(c.store)}</b></td><td>${esc(c.kind)}</td><td>${esc(c.alias)}</td><td class="muted small">${esc(c.subject)}</td><td class="${exp ? 'is-red' : ''}">${fmtDate(c.valid)}${exp ? ' (expired)' : ''}</td><td class="is-act"><ui5-button design="Transparent" icon="delete" data-cb="${cb(() => confirmDlg('Delete Certificate', `Delete ${esc(c.alias)} from ${esc(c.store)}?`, () => { list.splice(i, 1); commit('Certificate deleted'); }, 'Delete', true))}"></ui5-button></td></tr>`; }).join('') || '<tr><td colspan="6" class="is-empty">No certificates.</td></tr>'}</table></div>`;
  }
  function certDlg() {
    form({ title: 'Create Certificate', size: 'md', values: { kind: 'Trust Store', store: '', newStore: true },
      fields: [{ name: 'kind', label: 'Certificate Type', type: 'radio', options: ['Trust Store', 'Key Store'] }, { name: 'store', label: 'Certificate Store', req: true, placeholder: 'apim_truststore', hint: 'Enter a new store name or an existing one.' }, { name: 'alias', label: 'Certificate Name', req: true },
        { name: 'file', label: 'Certificate', type: 'file', accept: '.cer,.crt,.pem,.der,.p12,.pfx,.jks', show: v => true }, { name: 'pem', label: 'Or paste certificate (PEM)', type: 'textarea', rows: 4, mono: true, placeholder: '-----BEGIN CERTIFICATE-----' }, { name: 'pwd', label: 'Key Store Password', type: 'password', req: true, show: v => v.kind === 'Key Store' }],
      submit: 'Create', onSubmit: v => { const txt = v.file || v.pem; if (!txt) return 'Choose a certificate file or paste a PEM certificate.'; if (v.kind === 'Trust Store' && !/BEGIN CERTIFICATE/.test(txt) && !v.file__name) return 'The pasted text is not a PEM certificate (-----BEGIN CERTIFICATE-----).'; if (A().certs.some(c => c.store === v.store && c.alias === v.alias)) return 'This store already has a certificate with that name.'; const cn = (/CN=([^,\n]+)/.exec(txt) || [])[1] || v.alias;
        A().certs.push({ store: v.store, kind: v.kind, alias: v.alias, subject: `CN=${cn}, O=Example, C=DE`, issuer: 'CN=Example CA', valid: new Date(Date.now() + 365 * 864e5).toISOString(), at: now() }); commit('Certificate created'); } });
  }
})();
