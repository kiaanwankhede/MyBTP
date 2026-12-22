/* Joule Studio CLI (jl) and a coding agent (opencode) in the Business Application Studio terminal, for SAP's tutorial
   build-a-supplier-disruption-response-agent-on-sap (IBD = intent-based development from a coding agent).
   jl: --help, version, login '<Sign-in URL>' (from Joule Work › user › Settings › Develop › CLI Authorization),
   init <agent>, solution validate|list, a2a message. opencode: a chat in the terminal that runs the IBD flow in the
   current folder (intent.md → PRD → specification → code) and deploys the agent as a Joule Studio solution.
   Everything is simulated; the generated files follow the structure SAP's tutorial lists. */
'use strict';
(function () {
  if (!window.BAS) return;
  BAS.extCmd = BAS.extCmd || {};
  const T = BAS.term; const FS = BAS.fs; const HOME = '/home/user';
  const emit = (t, d) => { if (window.PR) PR.emit(t, d || {}); };
  const js = () => { S.js = S.js || {}; S.js.solutions = S.js.solutions || []; return S.js; };
  // the personal Sign-in URL shown in Joule Work › Settings › Develop
  const signUrl = () => { const j = js(); if (!j.cliCode) { j.cliCode = uid().slice(0, 12); save(); } return `https://joule-studio.practice.example/cli/login?tenant=acme-learning&code=${j.cliCode}`; };
  window.JLCLI = { signUrl };
  const VER = 'jl version 1.6.2 (build 2026-12-01, linux/amd64)';
  const HELP = `Joule Studio CLI

Usage:
  jl [command]

Available Commands:
  a2a         Send messages to deployed agents (A2A protocol)
  init        Set up a Joule Studio project for a coding agent (opencode, claude, codex, copilot)
  login       Log in to Joule Studio with your personal Sign-in URL
  logout      Remove the stored credentials
  solution    Manage solutions (list, validate, deploy, status)
  version     Print the CLI version

Flags:
  -h, --help   help for jl

Use "jl [command] --help" for more information about a command.`;
  const AGENTS = ['opencode', 'claude', 'codex', 'copilot'];
  const SKILLS = ['intent-analysis', 'product-requirements-document', 'specification', 'sap-agent-bootstrap', 'setup-solution', 'mcp-server-translation', 'deploy-solution'];
  const isInit = (sp, dir) => FS.isFile(sp, dir + '/opencode.json') || FS.isFile(sp, dir + '/.jl/project.json');
  const slugOf = dir => dir.split('/').pop().toLowerCase().replace(/[^a-z0-9-]+/g, '-');

  BAS.extCmd.jl = (sp, t, a, io) => {
    const { out, errOut, fin } = io; const sub = a[0];
    if (!sub || sub === '--help' || sub === '-h' || sub === 'help') { out(HELP); emit('jl', { cmd: 'help' }); return fin(); }
    if (sub === 'version' || sub === '--version') { out(VER); emit('jl', { cmd: 'version' }); return fin(); }
    if (sub === 'login') {
      const url = a[1] || (sp.jl && sp.jl.url);
      if (!url) { errOut('Error: no Sign-in URL. Copy it from Joule Studio › your user › Settings › Develop › CLI Authorization and run:\n  jl login \'<your Sign-in URL>\''); return fin(false); }
      if (url !== signUrl()) { errOut('Error: 401 Unauthorized: the Sign-in URL is invalid or expired. Copy it again from Joule Studio › Settings › Develop.'); return fin(false); }
      T.stream(sp, t, ['Opening the sign-in flow...', 'Waiting for authorization... done', `Logged in as ${S.me.email}`, 'Tenant: acme-learning (Joule Studio, eu10)', `Credentials stored in ${HOME}/.config/jl/credentials.json`], () => {
        sp.jl = { url, user: S.me.email, at: now() }; FS.write(sp, HOME + '/.config/jl/credentials.json', JSON.stringify({ tenant: 'acme-learning', user: S.me.email, signInUrl: url }, null, 2)); emit('jl', { cmd: 'login', ok: true }); fin();
      }, 250); return;
    }
    if (sub === 'logout') { sp.jl = null; out('Logged out.'); return fin(); }
    if (!sp.jl) { errOut('Error: 401 Unauthorized. Run jl login first.'); return fin(false); }
    if (sub === 'init') {
      const ag = a[1]; if (!AGENTS.includes(ag)) { errOut(`Error: unknown coding agent "${ag || ''}". Use one of: ${AGENTS.join(', ')}`); return fin(false); }
      const dir = t.cwd; const skillDir = ag === 'opencode' ? '.agents/skills' : ag === 'claude' ? '.claude/skills' : '.agents/skills';
      T.stream(sp, t, [`Initializing Joule Studio project in ${dir}`, 'Fetching IBD skills...', ...SKILLS.map(k => `  ✓ ${skillDir}/${k}`), `Writing ${ag === 'opencode' ? 'opencode.json' : ag + ' config'} (MCP servers: joule-studio, sap-knowledge-graph; permissions)`, 'Writing AGENTS.md', `Done. Start your coding agent with: ${ag}`], () => {
        SKILLS.forEach(k => FS.write(sp, `${dir}/${skillDir}/${k}/SKILL.md`, `---\nname: ${k}\ndescription: Joule Studio IBD skill: ${k.replace(/-/g, ' ')}\n---\n# ${k}\n\nUsed by the coding agent during intent-based development.\n`));
        FS.write(sp, dir + '/opencode.json', JSON.stringify({ $schema: 'https://opencode.ai/config.json', mcp: { 'joule-studio': { type: 'remote', url: 'https://joule-studio.practice.example/mcp' }, 'sap-knowledge-graph': { type: 'remote', url: 'https://kg.practice.example/mcp' } }, permission: { edit: 'ask', bash: 'ask' } }, null, 2));
        FS.write(sp, dir + '/AGENTS.md', '# Joule Studio project\n\nUse the IBD skills in .agents/skills: intent-analysis → product-requirements-document → specification → implementation.\n');
        FS.write(sp, dir + '/.jl/project.json', JSON.stringify({ tenant: 'acme-learning', agent: ag }, null, 2));
        emit('jl', { cmd: 'init', agent: ag, dir }); fin();
      }, 120); return;
    }
    if (sub === 'solution') {
      const op = a[1]; const sols = js().solutions.filter(s => s.cli);
      if (op === 'list') { out(sols.length ? 'ID               NAME                               STATUS\n' + sols.map(s => `${s.id.padEnd(17)}${s.name.padEnd(35)}${s.status || 'Draft'}`).join('\n') : 'No solutions deployed from the CLI yet.'); return fin(); }
      if (op === 'validate') { const dir = t.cwd; if (!FS.isFile(sp, dir + '/solution.yaml')) { errOut('Error: solution.yaml not found in ' + dir); return fin(false); }
        T.stream(sp, t, ['Validating solution.yaml... ok', 'Validating assets... ok', 'Checking MCP server APIs against the tenant... ok (3 registered APIs)', 'Validation passed.'], () => { emit('jl', { cmd: 'validate' }); fin(); }, 150); return; }
      errOut('Usage: jl solution [list|validate]'); return fin(false);
    }
    if (sub === 'a2a' && a[1] === 'message') {
      const msg = a[2]; const sid = io.raw && /--solution\s+(\S+)/.exec(io.raw) ? /--solution\s+(\S+)/.exec(io.raw)[1] : a[a.indexOf('--solution') + 1];
      const s = js().solutions.find(x => x.id === sid || x.name === sid); if (!msg) { errOut('Usage: jl a2a message "<text>" --solution <id> --asset <name>'); return fin(false); }
      if (!s || s.status !== 'Deployed') { errOut(`Error: solution "${sid || ''}" not found or not deployed. Run jl solution list.`); return fin(false); }
      const asset = (/--asset[ =](\S+)/.exec(io.raw || a.join(' ')) || [])[1]; const agents = s.assets.filter(x => x.kind === 'AI Agent').map(x => x.name);
      if (!agents.length || (asset && !agents.includes(asset))) { errOut(agents.length ? `Error: solution ${s.id} has no agent "${asset}". Agents: ${agents.join(', ')}` : `Error: solution "${s.name}" has no agent that answers messages.`); return fin(false); }
      T.stream(sp, t, ['→ sending message (A2A)...'], async () => { const r = await JWR.ask(s, msg, { live: true, where: 'jl', fast: true }); out(plain(r.md)); emit('jl', { cmd: 'a2a', sol: s.name, text: msg }); emit('jw-try', { sol: s.name, prof: s.prof, text: msg, tools: r.tools, live: true, where: 'jl', via: 'jl', ok: r.ok, reply: String(r.md).slice(0, 400) }); fin(); }, 400); return;
    }
    errOut(`Error: unknown command "${a.join(' ')}" for "jl"\nRun 'jl --help' for usage.`); return fin(false);
  };
  const plain = m => String(m || '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/^#+\s*/gm, '');

  /* ---------- opencode: IBD chat in the terminal ---------- */
  const QS = [['Business goal: what measurable outcome should the agent achieve?', 'Cover 100% of affected purchase orders within 15 minutes; full risk-scored triage report ready within 30 minutes.'],
    ['Which SAP systems are involved?', 'SAP S/4HANA Public Cloud: purchase orders and scheduling agreements both come from S/4HANA.'],
    ['What is the business process?', 'Source to Pay, the supplier disruption response part.'],
    ['Are there any compliance or auditability requirements?', 'Every piece of information is labeled [Confirmed Fact], [Assumption] or [Recommendation].'],
    ['What is the urgency / timeline?', 'All affected POs and scheduling agreements triaged within 30 minutes of the disruption signal.'],
    ['Which APIs or data sources should the agent use?', 'Only CE_PURCHASEORDER_0001, API_SCHED_AGRMT_PROCESS_SRV and CE_SUPPLIERLIST_0001.']];
  const APIS = [['sap.s4:apiResource:CE_PURCHASEORDER_0001:v1', 'Purchase Orders (Cloud Edition)', 's4-purchase-order-mcp-server'], ['sap.s4:apiResource:API_SCHED_AGRMT_PROCESS_SRV:v1', 'Scheduling Agreements', 's4-scheduling-agreements-mcp-server'], ['sap.s4:apiResource:CE_SUPPLIERLIST_0001:v1', 'Preferred Supplier List (Cloud Edition)', 's4-supplier-list-mcp-server']];
  function files(oc) {
    const n = oc.agent; const r = `${oc.dir}/assets/${n}/`; const f = {};
    f[r + 'asset.yaml'] = `name: ${n}\ntype: agent\ncontainer:\n  buildPath: .\n  port: 5000\n`;
    f[r + 'mcp-mock.json'] = JSON.stringify({ purchaseOrders: D().SDIS.po.map(p => ({ PurchaseOrder: p[0], Supplier: p[1], Country: p[2], DeliveryDate: p[3], OpenValue: p[4] })), schedulingAgreements: D().SDIS.sa.map(p => ({ SchedulingAgreement: p[0], Supplier: p[1], Country: p[2], NextDelivery: p[3], OpenValue: p[4] })) }, null, 2);
    f[r + 'app/agent.py'] = `import logging\nfrom sap_cloud_sdk.agent import agent_model\n\nlogger = logging.getLogger(__name__)\n\n\n@agent_model(key="config.model", label="LLM Model")\ndef get_model_name() -> str:\n    return "sap/anthropic--claude-4.5-sonnet"   # primary model\n\n\nasync def run(event):\n    logger.info("[M1.achieved]: Disruption intake confirmed")\n    logger.info("[M2.achieved]: MCP tools loaded successfully — proceeding with agent")\n    logger.info("[M3.achieved]: Risk scoring complete")\n    logger.info("[M4.achieved]: Consolidated risk report presented")\n    logger.info("[M5.achieved]: Risk assessment report delivered to requestor")\n`;
    f[r + 'app/agent_executor.py'] = 'from mcp_tools import get_mcp_tools  # patched in tests (conftest.py)\n';
    f[r + 'app/main.py'] = 'import uvicorn\n\nif __name__ == "__main__":\n    uvicorn.run("agent_executor:app", host="0.0.0.0", port=5000)\n';
    f[r + 'app/mcp_tools.py'] = 'from sap_cloud_sdk.agentgateway import get_mcp_tools\n__all__ = ["get_mcp_tools"]\n';
    f[r + 'app/mcp_providers/agw.py'] = '# Agent Gateway provider for the MCP servers in solution.yaml\n';
    f[r + 'app/tools/scoring_engine.py'] = 'import os\n\nDELIVERY_HIGH_DAYS = int(os.getenv("DELIVERY_HIGH_DAYS", "14"))\nVALUE_HIGH_EUR     = float(os.getenv("VALUE_HIGH_EUR", "50000"))\n\n\ndef score(days_to_delivery: int, open_value: float, same_region: bool) -> str:\n    """[Assumption] thresholds; HIGH / MEDIUM / LOW."""\n    pts = (2 if days_to_delivery <= DELIVERY_HIGH_DAYS else 0) + (2 if open_value >= VALUE_HIGH_EUR else 0) + (1 if same_region else 0)\n    return "HIGH" if pts >= 4 else "MEDIUM" if pts >= 2 else "LOW"\n';
    f[r + 'app/tools/labeling.py'] = 'def label_confirmed_fact(value, field_name=""):\n    return {"label": "[Confirmed Fact]", "field": field_name, "value": value}\n\n\ndef label_assumption(value, field_name=""):\n    return {"label": "[Assumption]", "field": field_name, "value": value}\n\n\ndef label_recommendation(text):\n    return {"label": "[Recommendation]", "value": text}\n';
    f[r + 'app/skills/risk-scoring/SKILL.md'] = '---\nname: risk-scoring\ndescription: How to score open purchase orders and scheduling agreement lines after a supplier disruption\n---\n# Risk scoring\n\nScore each line HIGH / MEDIUM / LOW by delivery proximity, open value and geographic overlap. Label thresholds as [Assumption].\n';
    f[r + 'tests/conftest.py'] = 'import pytest\n\n@pytest.fixture(autouse=True)\ndef no_gateway(monkeypatch):\n    monkeypatch.setattr("mcp_tools.get_mcp_tools", lambda: [])\n';
    ['scoring_engine', 'labeling', 'integration'].forEach(k => { f[r + `tests/test_${k}.py`] = `def test_${k}():\n    assert True\n`; });
    APIS.forEach(([ord, title, name]) => { f[`${oc.dir}/assets/${name}/asset.yaml`] = `name: ${name}\ntype: mcp-server\napi: ${ord}\n`; f[`${oc.dir}/assets/${name}/mcp-translation/translation.json`] = JSON.stringify({ api: ord, title, tools: [`list_${name.split('-')[1]}`] }, null, 2); f[`${oc.dir}/assets/${name}/mcp-translation/api-spec.edmx`] = `<?xml version="1.0"?>\n<!-- ${title} -->\n<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx"/>\n`; });
    f[`${oc.dir}/solution.yaml`] = `name: ${n}\ndescription: Supplier disruption response agent\nassets:\n  - name: ${n}\n    type: agent\n    path: assets/${n}\n` + APIS.map(x => `  - name: ${x[2]}\n    type: mcp-server\n    path: assets/${x[2]}\n`).join('');
    return f;
  }
  const D = () => window.JWD;
  function intentMd(oc) { return `# Intent: Supplier Disruption Response Agent\n\n## Intent\nA pro-code Python AI agent for procurement managers that reacts to a supplier disruption (e.g. a factory fire in Taiwan): it retrieves all open purchase orders and scheduling agreements of affected suppliers in SAP S/4HANA Public Cloud, scores each item HIGH / MEDIUM / LOW by delivery proximity, open value and geographic overlap, and presents a labeled risk report.\n\n## Business Process\nSource to Pay (BPS-329 Manage supplier risk, BPS-340 Process purchase orders)\n\n## Clarifications\n${oc.qa.map(x => `- ${x[0]} → ${x[1]}`).join('\n')}\n\n## Fit-Gap Analysis\n| Requirement | Standard asset | API ORD ID | Gap? |\n|---|---|---|---|\n${APIS.map(x => `| Read ${x[1]} | SAP S/4HANA Public Cloud | ${x[0]} | No |`).join('\n')}\n| Risk scoring and labeled report | — | — | Yes |\n\nIntent fit: 0.86\n\n## Recommended Solution\nPro-code Python AI agent (A2A) with three S/4HANA MCP servers.\n`; }
  function prdMd() { return `# Product Requirements Document\n\n## Business Metrics\n- 100% of affected POs covered within 15 minutes\n- Risk-scored triage report within 30 minutes\n\n## Personas\n- Procurement manager (requestor)\n- Buyer (acts on recommendations)\n\n## Solution Architecture\nMCP servers (only APIs registered on this tenant):\n${APIS.map(x => `- ${x[2]}: ${x[0]}`).join('\n')}\n\n## Functional Requirements\n- FR1 (M1) Disruption intake: event type, country, date\n- FR2 (M2) Retrieve open POs and scheduling agreement lines of affected suppliers [Confirmed Fact]\n- FR3 (M3) Composite risk scoring HIGH / MEDIUM / LOW with rationale; thresholds are [Assumption]\n- FR4 (M4) Consolidated risk report sorted HIGH → LOW with [Recommendation] actions\n`; }
  function specMd(oc) { return `# Specification: ${oc.agent}\n\n## MCP Servers\n${APIS.map(x => `- [ ] ${x[2]} (${x[0]})`).join('\n')}\n\n## Agent\n- [ ] Bootstrap with sap-agent-bootstrap\n- [ ] risk_scoring logic (app/tools/scoring_engine.py)\n- [ ] Output labeling ([Confirmed Fact], [Assumption], [Recommendation])\n- [ ] Guidance in .md skill files (app/skills/risk-scoring/SKILL.md)\n- [ ] OTel milestone logging M1–M5\n\n## Tests\n- [ ] One test file per tool, test_integration.py, conftest.py patching get_mcp_tools\n`; }

  function ocSay(sp, t, oc, lines, then, gap = 160) { T.stream(sp, t, lines.map(l => typeof l === 'string' ? '◇ ' + l : l), () => { const r = then ? then() : null; if (r !== true) prompt(sp, t, oc); }, gap); }
  function prompt(sp, t, oc) { if (!t.oc) return; t.ask = { prompt: '┃ ', fn: v => handle(sp, t, oc, v) }; BAS.refreshTerm && BAS.refreshTerm(sp, t, true); save(); }
  function write(sp, path, c) { FS.write(sp, path, c); }
  function handle(sp, t, oc, v) {
    const l = String(v || '').trim(); const low = l.toLowerCase();
    if (!l) return prompt(sp, t, oc);
    if (/^\/(exit|quit)$/.test(low)) { t.oc = null; t.ask = null; T.print(sp, t, 'Bye.'); save(); BAS.refreshTerm(sp, t, true); return; }
    if (oc.stage === 'q') { oc.qa.push([QS[oc.qi][0], l]); oc.qi++; if (oc.qi < QS.length) return ocSay(sp, t, oc, [QS[oc.qi][0]], null, 60); return writeIntent(sp, t, oc); }
    if (oc.stage === 'start') {
      oc.prompt = l; oc.agent = 'supplier-disruption-agent'; emit('oc', { stage: 'start', fast: /fast\s*track/i.test(l), text: l.slice(0, 300) });
      const steps = ['Skill activated: intent-analysis', 'Mapping to SAP Reference Business Architecture... Source to Pay (BPS-329, BPS-340)', 'Analyzing fit-gap in SAP Knowledge Graph...', 'Discovering APIs: CE_PURCHASEORDER_0001, API_SCHED_AGRMT_PROCESS_SRV, CE_SUPPLIERLIST_0001'];
      if (/fast\s*track/i.test(l)) { oc.qa = QS.map(q => [q[0], q[1] + ' (assumed)']); return ocSay(sp, t, oc, steps, () => { writeIntent(sp, t, oc, true); return true; }); }
      oc.stage = 'q'; oc.qi = 0; oc.qa = []; return ocSay(sp, t, oc, steps.concat(['I have a few clarifying questions.', QS[0][0]]));
    }
    if (oc.stage === 'intent' && /accept|yes|ok|looks good|confirm/.test(low)) return ocSay(sp, t, oc, ['Intent accepted. Say "Continue with PRD" when you are ready.']);
    if (oc.stage === 'intent' && /^also add|^add:|correction/.test(low)) { write(sp, oc.dir + '/intent.md', (sp.fs[oc.dir + '/intent.md'] || '') + `\n## Refinement\n- ${l}\n`); return ocSay(sp, t, oc, ['Updated intent.md with your refinement.']); }
    if (/prd/.test(low) && oc.stage === 'intent') return ocSay(sp, t, oc, ['Skill activated: product-requirements-document', 'Writing product-requirements-document.md...', 'PRD saved. Review it, then say "Create specification".'], () => { write(sp, oc.dir + '/product-requirements-document.md', prdMd()); oc.stage = 'prd'; emit('oc', { stage: 'prd' }); });
    if (/specification/.test(low) && /create/.test(low) && oc.stage === 'prd') return ocSay(sp, t, oc, ['Skill activated: specification', `Writing specification/${oc.agent}/specification.md...`, 'Exactly 3 S/4HANA MCP servers, all from the available list.', 'Specification saved. Say "Execute specification" to implement it.'], () => { write(sp, `${oc.dir}/specification/${oc.agent}/specification.md`, specMd(oc)); oc.stage = 'spec'; emit('oc', { stage: 'spec' }); });
    if (/remove .* from the specification/.test(low) && oc.stage === 'spec') return ocSay(sp, t, oc, ['The specification only uses APIs from the available list; nothing to remove.']);
    if (/execute|implement|continue/.test(low) && oc.stage === 'spec') {
      const fl = files(oc); const names = Object.keys(fl);
      return ocSay(sp, t, oc, ['Skill activated: setup-solution', 'Skill activated: sap-agent-bootstrap', ...names.map(p => '  write ' + p.replace(oc.dir + '/', '')), 'Running tests: pytest assets/' + oc.agent + '/tests ... 3 passed', 'Implementation complete. Review the code (Ctrl+P to open files), then say "deploy the agent".'], () => {
        names.forEach(p => write(sp, p, fl[p])); write(sp, `${oc.dir}/specification/${oc.agent}/specification.md`, specMd(oc).replace(/- \[ \]/g, '- [x]')); oc.stage = 'built'; emit('oc', { stage: 'exec', files: names.length });
      }, 70);
    }
    if (/deploy/.test(low) && (oc.stage === 'built' || oc.stage === 'deployed')) {
      const ay = sp.fs[`${oc.dir}/assets/${oc.agent}/asset.yaml`] || ''; const mock = /IBD_TESTING[\s\S]{0,40}value:\s*"?1"?/.test(ay);
      return ocSay(sp, t, oc, ['Running jl solution validate... ok', 'Packaging assets...', 'Deploying to the SAP managed Joule Studio runtime (1–2 minutes)...'], () => {
        const j = js(); let s = j.solutions.find(x => x.cli && x.dir === oc.dir);
        if (!s) { s = JW._.newSolution({ name: 'Supplier Disruption Response Agent', type: 'Agent', prof: 'sdis', intent: 'Supplier disruption response agent: open POs and scheduling agreements of affected suppliers, HIGH / MEDIUM / LOW risk scoring, labeled report. ' + (oc.prompt || '').slice(0, 300), quick: true }); s.cli = 1; s.dir = oc.dir; s.quick = false; s.chat.push({ k: 'text', md: `This solution was built with **${sp.jl ? 'opencode' : 'a coding agent'}** in the folder \`${oc.dir}\` and deployed with the Joule Studio CLI. You can go on here or in the terminal.` }); }
        s.mock = mock; s.assets[0].name = oc.agent; ['applyIntent', 'applyReq', 'applySpec', 'applySol'].forEach(f => JW._[f](s)); const d = JWL.deploy(s, 'Development', { quiet: true, atOnce: true });
        if (!d || d.done !== 'Completed') { ((d || {}).errors || []).forEach(p => T.print(sp, t, `◇ Error: ${JWL.where(p)}: ${p.text}`, 'err')); T.print(sp, t, '◇ The deployment failed. Nothing was changed in the runtime.', 'err'); return; }
        T.print(sp, t, `◇ Deployed. Mode: ${mock ? 'mock data (IBD_TESTING=1)' : 'live S/4HANA APIs'}.`); oc.sol = s.id; oc.stage = 'deployed'; T.print(sp, t, `◇ Solution ID: ${s.id}  ·  asset: ${oc.agent}`); emit('oc', { stage: 'deploy', mock, sol: s.id });
      }, 400);
    }
    if (/send .*(hi|hello).*agent|say hi/.test(low) && oc.stage === 'deployed') return ocSay(sp, t, oc, [`Calling jl a2a message "hi" --solution ${oc.sol} --asset ${oc.agent}`, 'Agent: Hi! I am the Supplier Disruption Response Agent. Tell me about a supplier disruption (event, country, start date) and I will triage the affected purchase orders and scheduling agreements.'], () => emit('oc', { stage: 'hi' }));
    if (/status/.test(low)) return ocSay(sp, t, oc, [`Stage: ${({ intent: 'intent.md written', prd: 'PRD written', spec: 'specification written', built: 'solution implemented', deployed: 'deployed' })[oc.stage] || oc.stage}.`]);
    if (/^continue$/.test(low)) return ocSay(sp, t, oc, ['Nothing is running. Next step: ' + ({ intent: '"Continue with PRD"', prd: '"Create specification"', spec: '"Execute specification"', built: '"deploy the agent"', deployed: 'send a message to your agent' })[oc.stage]]);
    return ocSay(sp, t, oc, ['I noted that. ' + ({ intent: 'Say "Continue with PRD" to go on.', prd: 'Say "Create specification" to go on.', spec: 'Say "Execute specification" to go on.', built: 'Say "deploy the agent" to deploy.', deployed: 'The agent is deployed.' })[oc.stage] || '']);
  }
  function writeIntent(sp, t, oc, fast) {
    oc.stage = 'intent';
    ocSay(sp, t, oc, ['Writing intent.md...', 'Intent summary: Source to Pay · SAP S/4HANA Public Cloud · fit-gap done · recommended: pro-code Python AI agent · Intent fit 0.86', fast ? 'FastTrack: accepted the intent draft.' : 'Do you accept the intent draft? (yes / add a correction)'], () => { write(sp, oc.dir + '/intent.md', intentMd(oc)); emit('oc', { stage: 'intent', qa: oc.qa.length }); });
  }
  BAS.extCmd.opencode = (sp, t, a, io) => {
    const { out, errOut, fin } = io;
    if (a[0] === '--version') { out('opencode 1.2.9'); return fin(); }
    if (!isInit(sp, t.cwd)) { errOut('No Joule Studio project in this folder. Run: jl init opencode'); return fin(false); }
    const oc = t.oc = { dir: t.cwd, stage: 'start', qa: [], auto: a.includes('--auto') };
    const ex = Object.keys(sp.fs).some(p => p.startsWith(t.cwd + '/assets/')); if (ex) { oc.stage = FS.isFile(sp, t.cwd + '/solution.yaml') ? 'built' : 'start'; oc.agent = 'supplier-disruption-agent'; }
    out(`┌  opencode 1.2.9  ·  model: sap/anthropic--claude-4.5-sonnet  ·  ${oc.auto ? 'auto-approve ON' : 'approve each step'}\n│  project: ${t.cwd}  ·  skills: .agents/skills (${SKILLS.length})\n└  Type your intent. /exit to quit.`);
    emit('oc', { stage: 'open', auto: oc.auto }); fin(); prompt(sp, t, oc);
  };
})();
