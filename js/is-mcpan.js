/* Integration Suite › Analyze: the reports of the Integration Cell for the artifact types API and MCP Server (SAP Help
   "API Artifact Charts", "MCP Server Charts", "Applying Chart Filters", "Create and Work with Custom Reports").
   The gateway in is-mcp.js writes the calls into S.is.mcpLog. One entry stands for n equal calls of the same minute: ms and tms
   are the sums of their response times and of the response times of their target. */
(function () {
  'use strict';
  const IS = window.IS; if (!IS || !IS.an || !IS.mcp) return;
  const { SETS, UNID, RETAIN, DAY, N, mean, time, cat, cross, chart, listCard, newDevs, kpi, picker, pickOf, stamp, period, uaInfo } = IS.an;
  const NOAGENT = 'Unidentified Agent'; const TT = ['API', 'RFC', 'HTTP URL', 'MCP Server URL'];
  const title = k => ({ auth: 'Authentication', oidc: 'External OAuth', authz: 'Authorization' }[k] || IS.mcp.polTitle(IS.STEPS[k] ? { k: 'step', t: k } : { k }));

  /* ---------- the calls ---------- */
  function rowsOf(kind, tz) {
    const lim = Date.now() - RETAIN * DAY;
    return (IS.st().mcpLog || []).filter(e => e.kind === kind && e.t >= lim).map(e => {
      const agent = e.sk === 'Agent'; const app = e.sk === 'Application'; const mcp = kind === 'MCP'; const [verb, ...path] = String(e.m).split(' ');
      return Object.assign({}, e, stamp(e.t, tz), {
        prodN: e.prod || UNID.prod, apiP: app ? e.prod || UNID.prod : '', aiP: agent ? e.prod || UNID.prod : '', devN: e.dev || UNID.dev, appN: app ? e.agent : agent || mcp || e.srv ? '' : UNID.app, agN: agent ? e.agent : app ? '' : mcp || e.srv ? NOAGENT : '',
        by: agent || e.srv ? 'Agents' : app ? 'Applications' : 'Unidentified', srvN: mcp ? e.name : e.srv || '', apiN: mcp ? '' : e.name, toolN: e.what === 'tool' ? e.tool : '', resN: e.what === 'resource' ? e.tool : '',
        verb: mcp ? 'POST' : verb, url: mcp ? e.url : e.url + path.join(' '), ui: uaInfo(e.ua), err4: !!e.err || e.st >= 400, tt: mcp ? e.tt || '' : 'API', tv: mcp ? e.tv || '' : e.name });
    });
  }
  const ms = rs => mean(rs, r => r.ms); const tms = rs => mean(rs.filter(r => r.tms), r => r.tms); const errs = rs => rs.filter(r => r.err4); const nErr = rs => N(errs(rs));
  const MEAS = { calls: ['Calls', N, ''], errors: ['Errors', nErr, ''], rt: ['Average Response Time', ms, 'ms'], trt: ['Average Target Response Time', tms, 'ms'] };
  // success and failure per day under the picker "All … / Select … from the list"
  const callsChart = (x, id, key, name, noun, wk, all, f) => {
    const names = [...new Set(all.map(f))].sort(); const p = pickOf(id); const rs = p ? wk.filter(r => p.includes(f(r))) : wk; const day = bad => x.keys.map(d => N(rs.filter(r => r.day === d && r.err4 === bad)));
    return chart(key, name, { labels: x.labels, stacked: true, wide: true, desc: `Number of calls per day, successful and failed.`, head: picker(id, noun, names), series: [{ name: 'Success', color: '#256f3a', values: day(false) }, { name: 'Failure', color: '#aa0808', values: day(true) }] });
  };
  const perDay = rs => N(rs) / 7;

  /* ---------- artifact type API ---------- */
  SETS.api = {
    title: 'API', plural: 'APIs', rows: tz => rowsOf('API', tz),
    filters: [['type', 'API Types', r => r.type, { values: ['REST', 'OData'], one: true }], ['name', 'APIs', r => r.apiN], ['apiP', 'API Products', r => r.apiP], ['aiP', 'AI Products', r => r.aiP], ['dev', 'Developers', r => r.devN], ['app', 'Subscriptions for Applications', r => r.appN], ['agent', 'Subscriptions for Agents', r => r.agN], ['srv', 'MCP Servers', r => r.srvN], ['tool', 'MCP Tools', r => r.toolN], ['res', 'MCP Resources', r => r.resN]],
    dims: { api: ['API Name', r => r.apiN], prod: ['API Product Name', r => r.prodN], base: ['API Proxy Basepath', r => r.base], verb: ['API Request Method', r => r.verb], url: ['API Request URL', r => r.url], code: ['API Response Code', r => String(r.st)], type: ['API Type', r => r.type], dev: ['Developer Name', r => r.devN], device: ['Device Type', r => r.ui.device], os: ['OS Family Name', r => r.ui.os], browser: ['Platform Name', r => r.ui.browser], app: ['Subscription Name for Application', r => r.appN] },
    meas: MEAS,
    note: 'Every call that reaches a deployed API artifact is counted: calls of applications, and calls that an MCP server makes for an agent. A call without a valid credential has no subscription and shows as <b>Unidentified</b>. The log level of the artifact decides what is recorded (<b>Monitor › Integrations and APIs › Manage Integration Content</b>).',
    overview(x, all, prev) {
      const wk = x.in(all); const via = rs => rs.filter(r => r.srvN); const apps = wk.filter(r => r.appN); const k = (l, f, unit, up, id) => kpi(l, f(wk), f(prev), unit, up, id);
      return [k('Total API Calls', N, '', true, 'anKpiCalls') + k('API Calls via MCP Servers', rs => N(via(rs)), '', true, 'anKpiMcp') + k('API Response Time', ms, 'ms', false, 'anKpiRt') + k('Total API Errors', nErr, '', false, 'anKpiErr'), [
        callsChart(x, 'api', 'ao-calls', 'API Calls', 'APIs', wk, all, r => r.apiN), cat('ao-top', 'Top APIs of the Week', wk, r => r.apiN, { desc: 'The five APIs with the most calls.' }), cat('ao-prods', 'Top API Products of the Week', wk, r => r.apiP),
        cat('ao-subs', 'Top Subscriptions for Applications for the Week', apps, r => r.appN), cat('ao-devs', 'Top Developers of the Week', wk, r => r.devN), time(x, 'ao-apis', 'APIs for the Week', wk, r => r.apiN, { dim: 'api', desc: 'Daily calls of each API.' }),
        cross('ao-by', 'APIs for the Week by Agents vs Applications', wk, r => r.apiN, r => r.by, { dim: 'by', desc: 'Who calls each API: agents through MCP servers, or applications.' }), cross('ao-srv', 'APIs for the Week by MCP Servers', via(wk), r => r.apiN, r => r.srvN, { dim: 'srv', desc: 'Calls that came through each MCP server.' }),
        time(x, 'ao-prodw', 'API Products for the Week', wk.filter(r => r.apiP), r => r.apiP, { dim: 'prod', desc: 'Daily calls of each product.' }), cat('ao-subw', 'Subscriptions for Applications for the Week', apps, r => r.appN, { meas: perDay, measure: 'Average calls per day', desc: 'Average calls per day of each subscription.' }), cat('ao-devw', 'Developers for the Week', wk, r => r.devN, { meas: perDay, measure: 'Average calls per day', desc: 'Average calls per day of each developer.' }),
        cat('ao-eng', 'Developer Engagement', apps, r => r.devN, { meas: rs => N(rs) / new Set(rs.map(r => r.sub)).size, measure: 'Calls per application', desc: 'Average number of calls per application of a developer.' }), time(x, 'ao-rt', 'API Response Time', wk, r => r.apiN, { dim: 'api', meas: ms, unit: 'ms', desc: 'Average response time per day.' }), cat('ao-slow', 'Slowest APIs', wk, r => r.apiN, { meas: ms, unit: 'ms', measure: 'Average response time' }),
        time(x, 'ao-err', 'API Errors', errs(wk), r => r.apiN, { dim: 'api', desc: 'Daily failed calls of each API.' }), cat('ao-fail', 'Top Failing APIs', errs(wk), r => r.apiN, { measure: 'Errors' })]];
    },
    health(x, rows) {
      const bad = errs(rows); const acc = [['auth', 'Authentication'], ['oidc', 'External OAuth'], ['authz', 'Authorization']]; const E = { measure: 'Errors' };
      return [time(x, 'ah-calls', 'API Calls', rows, null, { wide: true }), cross('ah-by', 'API Errors by Agents vs Applications', bad, r => r.apiN, r => r.by, Object.assign({ dim: 'by' }, E)), cross('ah-srv', 'API Errors by MCP Servers', bad.filter(r => r.srvN), r => r.apiN, r => r.srvN, Object.assign({ dim: 'srv' }, E)),
        cross('ah-codes', 'API Response Codes', rows, r => r.apiN, r => String(r.st), { dim: 'code', desc: 'Calls of each API by response code.' }), cross('ah-ecode', 'API Error Count by Response Code', bad, r => r.apiN, r => String(r.st), Object.assign({ dim: 'code' }, E)), cross('ah-etype', 'API Error Count by API Type', bad, r => r.type, r => r.apiN, Object.assign({ dim: 'api' }, E)),
        time(x, 'ah-acc', 'APIs with Authentication and Access Errors', rows.filter(r => acc.some(a => a[0] === r.pol)), r => (acc.find(a => a[0] === r.pol) || [])[1], { dim: 'acc', wide: true, desc: 'Calls that a security policy refused, by kind of policy.' })];
    },
    usage(x, rows, all) {
      const from = Date.parse(period(x, x.i, x.j)[0].slice(0, 10)); const ui = (key, t, f) => cat(key, t, rows, f, { n: 8 }); const DH = IS.mcp.DH();
      const subs = DH.subs.filter(s => s.kind === 'Application' && Date.parse(s.at || 0) >= from).map(s => [s, N(rows.filter(r => r.sub === s.id))]).filter(s => s[1]).sort((a, b) => Date.parse(b[0].at) - Date.parse(a[0].at)).slice(0, 10);
      return [time(x, 'au-calls', 'API Calls', rows, null, { wide: true }), cross('au-by', 'APIs by Agents vs Applications', rows, r => r.apiN, r => r.by, { dim: 'by' }), cross('au-srv', 'APIs by MCP Servers', rows.filter(r => r.srvN), r => r.apiN, r => r.srvN, { dim: 'srv' }), cat('au-type', 'Top API Type', rows, r => r.type), cat('au-eng', 'Developer Engagement', rows, r => r.devN, { n: 10, desc: 'Calls of each developer.' }),
        listCard('New Developers', 'Developers who started to call APIs in the selected period.', ['Developer', 'First Call'], newDevs(all, from), 'No new developers with API calls in this period.'),
        listCard('New Subscriptions for Applications', 'New subscriptions that made at least one call.', ['Subscription', 'Created', 'Calls'], subs.map(([s, n]) => [`<b>${esc(s.name)}</b>`, fmtDate(s.at), fmtNum(n)]), 'No new subscriptions for applications with calls in this period.'),
        ui('au-browser', 'Top Browsers', r => r.ui.browser), ui('au-agent', 'Top User Agents', r => r.ui.agent), ui('au-os', 'Top Operating Systems', r => r.ui.os), ui('au-device', 'Top Device Types', r => r.ui.device), cat('au-verb', 'Request Verb Call Count', rows, r => r.verb, { n: 6, xName: 'Verb' })];
    },
  };

  /* ---------- artifact type MCP Server ---------- */
  const isT = r => !!r.toolN; const isR = r => !!r.resN; const to = (rs, tt) => rs.filter(r => r.tt === tt); const kindOf = r => (r.toolN ? 'Tools' : 'Resources');
  SETS.mcp = {
    title: 'MCP Server', plural: 'MCP Servers', TT, rows: tz => rowsOf('MCP', tz),
    filters: [['aiP', 'AI Products', r => r.aiP], ['dev', 'Developers', r => r.devN], ['agent', 'Subscriptions for Agents', r => r.agN], ['srv', 'MCP Servers', r => r.srvN], ['tool', 'MCP Tools', r => r.toolN], ['res', 'MCP Resources', r => r.resN], ['tt', 'MCP Target Type', r => r.tt, { values: TT }], ['tv', 'MCP Target Values', r => r.tv, { needs: 'tt' }]],
    dims: { srv: ['MCP Server Name', r => r.srvN], tool: ['MCP Tool Name', r => r.toolN], res: ['MCP Resource Name', r => r.resN], url: ['MCP Request URL', r => r.url], code: ['MCP Response Code', r => String(r.st)], tt: ['MCP Target Type', r => r.tt], tv: ['MCP Target Value', r => r.tv], rfc: ['RFC Destination', r => (r.tt === 'RFC' ? r.tv : '')], agent: ['Subscription Name for Agent', r => r.agN] },
    meas: MEAS,
    note: 'Every JSON-RPC request that reaches a deployed MCP server is counted, so connecting a client already makes several calls (initialize, tools/list and others) before the first tool runs. A call without a valid token has no subscription and shows as <b>Unidentified Agent</b>. The log level of the artifact decides what is recorded (<b>Monitor › Integrations and APIs › Manage Integration Content</b>).',
    overview(x, all, prev) {
      const wk = x.in(all); const bad = errs(wk); const k = (l, f, unit, up, id) => kpi(l, f(wk), f(prev), unit, up, id); const ag = { dim: 'agent' };
      return [k('Total MCP Server Calls', N, '', true, 'anKpiCalls') + k('MCP Server Response Time', ms, 'ms', false, 'anKpiRt') + k('Total MCP Server Errors', nErr, '', false, 'anKpiErr'), [
        callsChart(x, 'mcp', 'mo-calls', 'MCP Server Calls', 'MCP Servers', wk, all, r => r.srvN), cross('mo-top', 'Top MCP Servers of the Week', wk, r => r.srvN, r => r.agN, { n: 5, dim: 'agent', desc: 'The five MCP servers with the most calls, split by agent.' }), cat('mo-subs', 'Top Subscriptions for Agents for the Week', wk, r => r.agN),
        cat('mo-prods', 'Top AI Products of the Week', wk, r => r.aiP), cat('mo-devs', 'Top Developers of the Week', wk, r => r.devN), time(x, 'mo-subw', 'Subscriptions for Agents for the Week', wk, r => r.agN, Object.assign({ desc: 'Daily calls of each agent.' }, ag)),
        cross('mo-tools', 'Tools for the Week by Agent', wk, r => r.toolN, r => r.agN, Object.assign({ desc: 'Which agent calls which tool.' }, ag)), cross('mo-res', 'Resources for the Week by Agent', wk, r => r.resN, r => r.agN, Object.assign({ desc: 'Which agent reads which resource.' }, ag)),
        cross('mo-codes', 'Tools/Resource Counts per Response Code', wk.filter(r => isT(r) || isR(r)), r => String(r.st), kindOf, { dim: 'tr', xName: 'Response code' }), cross('mo-terr', 'Tool Errors by Agent', bad, r => r.toolN, r => r.agN, Object.assign({ measure: 'Errors' }, ag)), cross('mo-rerr', 'Resource Errors by Agent', bad, r => r.resN, r => r.agN, Object.assign({ measure: 'Errors' }, ag))]];
    },
    health(x, rows) {
      const bad = errs(rows); const E = { dim: 'tv' }; const E2 = (t, tt, n) => cross(`mh-${t}-${tt}`, `${t} Errors by ${n || tt}`, to(bad, tt), r => (t === 'Tool' ? r.toolN : r.resN), r => r.tv, E); const slow = { meas: tms, unit: 'ms', measure: 'Average target response time', desc: 'Average response time of the target behind the call.' };
      return [cross('mh-tr', 'MCP Server Errors by Tool vs Resource', bad.filter(r => isT(r) || isR(r)), r => r.srvN, kindOf, { dim: 'tr' }), cross('mh-pol', 'MCP Policy Errors', bad.filter(r => r.err === 'policy'), r => r.srvN, r => title(r.pol), { dim: 'pol', desc: 'Calls that a policy refused, for each MCP server.' }),
        E2('Tool', 'API'), E2('Resource', 'API'), E2('Tool', 'MCP Server URL'), E2('Resource', 'MCP Server URL'), E2('Tool', 'HTTP URL'), E2('Resource', 'HTTP URL'), E2('Tool', 'RFC', 'RFC Destination'),
        cat('mh-slow', 'Slowest MCP Servers', rows, r => r.srvN, { meas: ms, unit: 'ms', measure: 'Average response time', desc: 'Average time until the caller has the answer.' }), cat('mh-slowt', 'Slowest Tools', rows.filter(r => r.tms), r => r.toolN, slow), cat('mh-slowr', 'Slowest Resources', rows.filter(r => r.tms), r => r.resN, slow)];
    },
    usage(x, rows) {
      const ag = { dim: 'agent' }; const api = IS.an.applyF('mcp', x.in(rowsOf('API', x.tz))); const by = (t, tt, n) => cross(`mu-${t}-${tt}`, `${t} by ${n || tt}`, to(rows, tt), r => (t === 'Tools' ? r.toolN : r.resN), r => r.tv, { dim: 'tv' });
      return [cross('mu-by', 'APIs by Agents vs APIs by Applications', api, r => r.apiN, r => r.by, { dim: 'by', wide: true, desc: 'Calls of each API artifact by agents (through MCP servers) and by applications.' }), cross('mu-api', 'APIs by Agents', to(rows, 'API'), r => r.tv, r => r.agN, ag), cross('mu-mcp', 'MCP Server URLs by Agents', to(rows, 'MCP Server URL'), r => r.tv, r => r.agN, ag),
        cross('mu-http', 'HTTP URLs by Agents', to(rows, 'HTTP URL'), r => r.tv, r => r.agN, ag), cross('mu-rfc', 'RFCs by Agents', to(rows, 'RFC'), r => r.fm || r.toolN, r => r.agN, ag), by('Tools', 'API'), by('Resources', 'API'), by('Tools', 'MCP Server URL'), by('Resources', 'MCP Server URL'), by('Tools', 'HTTP URL'), by('Resources', 'HTTP URL'), by('Tools', 'RFC', 'RFC Destination')];
    },
  };
})();
