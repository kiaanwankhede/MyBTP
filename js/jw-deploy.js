/* Joule Studio: deployment and life cycle of a solution.
   Validate, Build, Deploy and Register run one after the other. Errors stop at Validate, and what was deployed before stays active.
   Each deployment makes a snapshot (1.0.0+snapshot.1), a release gets the clean version number of solution.yaml.
   Both layouts of Joule Studio use this file: the phase bar (jw-dev.js) and the pages Develop and Manage (jw-ga.js). */
'use strict';
window.JWL = (function () {
  const N = N8N; const STEPS = ['Validate', 'Build', 'Deploy', 'Register']; const KEEP = 6; const base = '#/joule-studio/develop';
  const NAME = { 'AI Agent': 'agent', 'n8n Workflow': 'n8n-workflow', 'Agent Extension': 'agent-extension', 'MCP Server': 'mcp-server', 'Agent Skill': 'agent-skill', 'Custom Data Fields': 'data-extension', 'Data Product': 'data-product' };
  const typeOf = kind => NAME[kind] || 'btp-extension'; const emit = (t, d) => { if (window.PR) PR.emit(t, d); };
  const agentOf = s => JWD.AGENTS.find(a => a.name === s.base); const list = s => (s.deploys = s.deploys || []); const top = s => list(s)[0] || null;
  const going = s => { const d = top(s); return d && d.status === 'Progressing' ? d : null; };
  // the deployment that is active now; a failed attempt does not replace it
  const current = s => (s.status === 'Deployed' ? list(s).find(d => d.done === 'Completed' && d.status !== 'Stopped') || null : null);

  /* ---------- versions ---------- */
  const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
  // what solution.yaml says; a file that cannot be read gives an error text
  const manifest = s => { if (!s.ga || s.was) return {}; const t = (s.files || {})['solution.yaml']; if (t === undefined) return { error: 'solution.yaml is missing' }; try { const y = IS.yaml(t); return y && typeof y === 'object' ? y : { error: 'solution.yaml is empty' }; } catch (e) { return { error: `solution.yaml cannot be read: ${e.message}` }; } };
  const version = s => { if (s.was) return s.was; const y = manifest(s); return String((y.metadata || {}).version || y.version || s.ver || '1.0.0'); };
  const setVersion = (s, v) => { s.ver = v; const f = s.files || {}; const t = f['solution.yaml'] || ''; if (/^\s+version:.*$/m.test(t)) f['solution.yaml'] = t.replace(/^(\s+version:\s*).*$/m, `$1${v}`); };
  const higher = (a, b) => { const x = a.split('.').map(Number); const y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  const versions = s => (s.versions = s.versions || []); const release = s => versions(s).filter(v => v.kind === 'release');
  // the content that a deployment takes along; later changes of the solution do not touch it
  const copy = s => ({ flows: Object.fromEntries(JWF.list(s).map(n => [n, N.clone(JWF.flow(s, n))])), servers: s.assets.filter(a => a.kind === 'MCP Server').map(a => a.name), tools: N.clone(s.srv || {}), ext: N.clone(s.ext || {}), agent: N.clone(s.agent || {}), skills: N.clone(JWR.skills(s)), docs: N.clone(s.docs || []), scen: N.clone(s.scen || []), base: s.base || '', assets: s.assets.map(a => Object.assign({ name: a.name, kind: a.kind }, a.part === undefined ? {} : { part: a.part })) });
  // an earlier version as a solution: with the content that it had then
  const asWas = (s, v) => Object.assign({}, s, { was: v.v.replace(/\+.*$/, ''), flows: v.snap.flows, ext: v.snap.ext, srv: v.snap.tools, agent: v.snap.agent, docs: v.snap.docs, scen: v.snap.scen, base: v.snap.base, assets: v.snap.assets, files: {}, bad: {} });
  const hash = t => { let a = 0xdeadbeef; let b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((b >>> 0).toString(36) + (a >>> 0).toString(36)); };
  const print = c => hash(JSON.stringify([c.flows, c.servers, c.tools, c.ext, c.agent, c.base, ...[c.skills, c.docs, c.scen].filter(l => l && l.length)], (k, v) => (k === 'active' || k === 'position' || k === 'pinData' ? undefined : v)));
  const add = (s, v) => { const l = versions(s); l.unshift(v); let n = 0; l.forEach(q => { if (q.kind === 'snapshot' && q.snap && ++n > KEEP) delete q.snap; }); if (l.length > 60) l.splice(60); return v; };
  const nextSnapshot = s => `${version(s)}+snapshot.${1 + Math.max(0, ...versions(s).map(v => +(/\+snapshot\.(\d+)$/.exec(v.v) || [])[1] || 0))}`;
  const snapshot = s => add(s, { v: nextSnapshot(s), kind: 'snapshot', at: now(), by: S.me.email, snap: copy(s) });
  // did the solution change after its deployment?
  const changed = s => !!(s.live && s.live.print && s.live.print !== print(copy(s)));

  /* ---------- checks ---------- */
  const check = s => {
    const l = []; const add = (asset, node, text, level) => l.push({ asset, node, text, level: level || 'error' }); const m = manifest(s); const v = version(s);
    if (m.error) add('solution.yaml', '', m.error); else if (!SEMVER.test(v)) add('solution.yaml', '', `the version “${v}” is not a version number such as 1.0.0`);
    Object.entries(s.bad || {}).forEach(([f, t]) => { if (t) add(f.split('/').pop(), '', t); });
    const a = s.assets.find(q => q.kind === 'Agent Extension'); const ext = a ? s.ext || {} : null; const flows = JWF.list(s);
    if (ext && a) {
      const ag = agentOf(s); const hooks = [...(ext.pre || []).map(h => [h, 'Pre-Hook']), ...(ext.post || []).map(h => [h, 'Post-Hook'])]; const other = JWF.st().solutions.find(q => q.id !== s.id && q.assets.some(x => x.kind === 'Agent Extension') && q.base === s.base && q.status === 'Deployed');
      if (!IAS.isAdmin()) add(a.name, '', 'Only members of the group JouleStudioAdministrator can deploy an agent extension');
      if (!s.base) add(a.name, '', 'No agent is selected. An extension needs the agent that it extends');
      else if (other) add(a.name, '', `The ${s.base} already has the extension “${other.name}”. An agent can have one extension: undeploy that solution first`);
      else if (ag && ag.extended) add(a.name, '', `The ${s.base} already has an extension of another team. An agent can have one extension`);
      if (!String(ext.instr || '').trim() && !(ext.mcp || []).length && !hooks.length) add(a.name, '', 'The extension is empty. Add an instruction, an MCP server or a hook');
      if (ag && String(ext.instr || '').trim() && !ag.ext.includes('Instruction')) add(a.name, 'Instruction', `The ${s.base} has no extension point for instructions`); if (ag && (ext.mcp || []).length && !ag.ext.includes('MCP Server')) add(a.name, 'MCP Servers', `The ${s.base} has no extension point for MCP servers`);
      hooks.forEach(([h, k]) => {
        if (ag && !ag.ext.includes(k)) add(a.name, h.name, `The ${s.base} has no extension point for ${k === 'Pre-Hook' ? 'pre-hooks' : 'post-hooks'}`);
        if (!flows.includes(h.wf)) add(a.name, h.name, h.wf ? `The workflow ${h.wf} is not part of this solution` : 'Choose the workflow of this hook'); if (!['FAIL', 'CONTINUE'].includes(h.fail)) add(a.name, h.name, 'On failure must be FAIL or CONTINUE'); const t = Number(h.to); if (!(t >= 1 && t <= 86400)) add(a.name, h.name, 'The timeout must be between 1 and 86400 seconds');
        const wf = flows.includes(h.wf) && JWF.flow(s, h.wf); const hook = wf && N.triggers(wf).find(q => q.type === 'n8n-nodes-base.webhook' && !q.disabled); if (wf && !hook) add(h.wf, '', 'A hook starts its workflow through a Webhook node. This workflow has none'); else if (hook && k === 'Pre-Hook' && N.full(hook).responseMode === 'onReceived') add(h.wf, hook.name, 'answers before the workflow is done, so this hook can never stop the agent', 'warning');
      });
      s.assets.filter(q => q.kind === 'n8n Workflow' && q.part === a.part && !hooks.some(([h]) => h.wf === q.name)).forEach(q => add(q.name, '', 'No hook calls this workflow', 'warning'));
      (ext.mcp || []).filter(n => !JWB.server(n)).forEach(n => add(a.name, 'MCP Servers', `There is no MCP server with the name ${n}`));
    }
    s.assets.filter(q => q.kind === 'MCP Server').forEach(q => { if (((s.srv || {})[q.name] || {}).off && JWB.server(q.name) && JWB.server(q.name).tools.every(t => s.srv[q.name].off.includes(t.name))) add(q.name, '', 'No tool is selected'); });
    s.assets.filter(q => q.kind === 'AI Agent').forEach(q => { const c = JWR.conf(s); if (!String(c.prompt).trim()) add(q.name, 'System Prompt', 'The agent needs a system prompt'); if (s.ga) { const ok = m => JWR.models().includes(m); const l = [c.model, ...String(c.fallback || '').split(',')].map(m => `sap/${JWR.bare(m)}`).filter(m => m !== 'sap/'); if (!l.some(ok)) add(q.name, 'Model', `The model ${c.model} is not enabled for Joule Studio, and no fallback model is`); else if (!ok(l[0])) add(q.name, 'Model', `The model ${c.model} is not enabled for Joule Studio. The agent starts with a fallback model`, 'warning'); if (!JWR.tools(s).length) add(q.name, '', 'The agent has no tools, so it cannot read data', 'warning'); } });
    return l.concat(JWF.problems(s));
  };
  const where = p => (p.node ? `${p.asset} › ${p.node}` : p.asset);

  /* ---------- the four steps ---------- */
  const kb = v => `${Math.max(1, Math.round(JSON.stringify(v).length / 1024))} KB`; const urlOf = n => `https://acme-build-dev-p9q8.agent-gateway.cfapps.eu10-004.hana.ondemand.com/a2a/${n}`;
  const say = (d, level, text) => d.log.push([now(), level, STEPS[Math.min(d.step, 3)], text]);
  const DO = [
    (s, d) => {
      const old = d.again && versions(s).find(q => q.v === d.ver && q.snap); const x = old ? asWas(s, old) : s; const l = check(x); const err = l.filter(p => p.level === 'error'); say(d, 'INFO', `Reads solution.yaml: ${slug(s.name)}, version ${version(x)}, ${plural(x.assets.length, 'asset')}`);
      x.assets.forEach(a => { if (!l.some(p => p.asset === a.name && p.level === 'error')) say(d, 'INFO', `assets/${JWF.dirOf(x, a)}: no errors`); }); l.forEach(p => say(d, p.level === 'error' ? 'ERROR' : 'WARN', `${where(p)}: ${p.text}`));
      if (err.length) { d.errors = err; say(d, 'ERROR', `${plural(err.length, 'error')} found. The deployment stops before the build.`); return false; } d.warnings = l; return true;
    },
    (s, d) => { const c = pack(s, d); d.assets.forEach(a => say(d, 'INFO', `Packs ${typeOf(a.kind)} ${a.name}`)); say(d, 'INFO', `build/${slug(s.name)}-${d.ver}.zip, ${kb(c)}`); return true; },
    (s, d) => {
      const c = pack(s, d); say(d, 'INFO', `Target: ${d.env}, subaccount Build-Dev (Europe Frankfurt)`);
      d.assets.forEach(a => {
        if (a.kind === 'n8n Workflow') { const w = c.flows[a.name]; const h = w && N.triggers(w).find(t => t.type === 'n8n-nodes-base.webhook'); say(d, 'INFO', `Imports the workflow ${a.name} into SAP-managed n8n and activates it${h ? ', trigger: webhook' : ''}`); }
        else if (a.kind === 'Agent Extension') { const e = c.ext; say(d, 'INFO', `Sends the extension to the Agent Extension Runtime: ${[e.instr ? '1 instruction' : '', (e.mcp || []).length ? plural(e.mcp.length, 'MCP server') : '', (e.pre || []).length ? plural(e.pre.length, 'pre-hook') : '', (e.post || []).length ? plural(e.post.length, 'post-hook') : ''].filter(Boolean).join(', ')}`); }
        else if (a.kind === 'MCP Server') say(d, 'INFO', `Publishes the description of the MCP server ${a.name}`); else if (a.kind === 'AI Agent') say(d, 'INFO', `Starts the container of ${a.name} on Kyma: 1 of 1 pods is ready`); else say(d, 'INFO', `Deploys ${a.name}`);
      }); return true;
    },
    (s, d) => {
      d.assets.forEach(a => { if (a.kind === 'AI Agent') say(d, 'INFO', `Agent Gateway: ${a.name} is reachable under ${urlOf(a.name)}`); else if (a.kind === 'MCP Server') say(d, 'INFO', `Agent Gateway: ${JWF.ord(s, a.name)}`); else if (a.kind === 'Agent Extension') say(d, 'INFO', `Unified Management Service: ${s.base} is marked as extended`); });
      const old = list(s).filter(q => q !== d && q.status === 'Running'); old.forEach(q => { q.status = 'Replaced'; }); const c = pack(s, d); JWF.publish(s, Object.assign({ print: print(c), ver: d.ver }, N.clone(c)));
      s.status = 'Deployed'; d.done = 'Completed'; d.t1 = now(); say(d, 'INFO', `Deployment ${d.no} is completed`); return true;
    },
  ];
  // the snapshot that this deployment uses
  const pack = (s, d) => { const v = versions(s).find(q => q.v === d.ver); return v && v.snap ? v.snap : (d.snap = d.snap || copy(s)); };
  const TIME = [600, 700, 700, 800, 700]; const timers = new Set();
  const fire = (s, d) => { save(); JWF.fire('deploy', { s, d }); };
  const chat = (s, ...items) => { s.chat = s.chat || []; items.forEach(x => s.chat.push(x)); };
  const text = md => ({ k: 'text', md }); const done = (s, d) => emit('jw-deploy', { sol: s.name, type: s.type, prof: s.prof, no: d.no, ver: d.ver, env: d.env, ok: d.done === 'Completed', errors: (d.errors || []).map(p => `${where(p)}: ${p.text}`), warnings: (d.warnings || []).length, assets: d.assets.length, base: s.base || '' });
  function next(s, d) {
    if (!JWF.sol(s.id) || d.status !== 'Progressing') return false; d.log = d.log || []; d.step = d.step || 0;
    if (d.step < 4) {
      if (!DO[d.step](s, d)) { d.status = d.done = 'Failed'; d.t1 = now(); d.assets.forEach(a => { a.status = 'Failed'; }); chat(s, text(failText(s, d))); fire(s, d); done(s, d); return false; }
      d.step++; fire(s, d); return true;
    }
    d.status = 'Running'; d.assets.forEach(a => { a.status = 'Running'; }); delete d.snap; chat(s, text(okText(s, d))); fire(s, d); done(s, d); return false;
  }
  const failText = (s, d) => `**Deployment ${d.no} failed** in the step ${STEPS[d.step]}.\n\n${d.errors.slice(0, 6).map(p => `- **${where(p)}**: ${p.text}`).join('\n')}\n\n${current(s) ? `Version ${current(s).ver} stays active. ` : ''}Correct this in the solution and deploy again.`;
  const okText = (s, d) => `**${s.name}** is deployed and running.\n\n| Asset | Type |\n|---|---|\n${d.assets.map(a => `| \`${a.name}\` | ${typeOf(a.kind)} |`).join('\n')}\n\n- Version: \`${d.ver}\`\n- Environment: ${d.env}\n- Time: ${fmtDate(d.t1 || d.at)}${d.assets.some(a => a.kind === 'AI Agent') ? `\n- Agent URL: \`${urlOf(d.assets.find(a => a.kind === 'AI Agent').name)}\`` : ''}\n\n${(d.warnings || []).length ? `${plural(d.warnings.length, 'warning')}:\n${d.warnings.slice(0, 5).map(p => `- **${where(p)}**: ${p.text}`).join('\n')}\n\n` : ''}${d.assets.some(a => a.kind === 'Agent Extension') ? `The extension now applies to everybody who uses the ${s.base}. Open a new conversation to try it.` : d.assets.some(a => a.kind === 'AI Agent') ? 'Choose **Try now** to talk to it.' : ''}`;
  const loop = (s, d) => { const id = setTimeout(() => { timers.delete(id); if (next(s, d)) loop(s, d); }, TIME[Math.min(d.step || 0, 4)]); timers.add(id); };

  /* starts a deployment. o.version: an earlier version, o.quiet: no line in the chat, o.atOnce: all steps now (command line) */
  function deploy(s, env, o = {}) {
    if (going(s)) { toast('A deployment of this solution is still running'); return null; }
    const v = o.version && versions(s).find(q => q.v === o.version && q.snap); const snap = v || snapshot(s);
    const d = { no: 1 + Math.max(0, ...list(s).map(q => q.no || 0)), env: env || 'Development', at: now(), by: S.me.email, ver: snap.v, status: 'Progressing', step: 0, log: [], errors: [], again: v ? 1 : undefined, assets: (v ? v.snap.assets : s.assets).map(a => ({ name: a.name, kind: a.kind, status: 'Integrating' })) };
    list(s).unshift(d); if (s.deploys.length > 30) s.deploys.splice(30); s.deploys.slice(8).forEach(q => { delete q.log; }); s.phase = 6; if (!o.quiet) chat(s, { k: 'user', t: o.say || 'deploy the solution' }, { k: 'step', t: 'Skill Activated — deploy-solution', ms: '420ms' }, text(`Deployment ${d.no} of version \`${d.ver}\` to **${d.env}** is running.`));
    emit('jw-deploy-start', { sol: s.name, no: d.no, ver: d.ver }); fire(s, d); if (o.atOnce) while (next(s, d)); else loop(s, d); return d;
  }
  // takes the solution away from the runtime. Its files stay
  function undeploy(s) {
    const d = current(s); JWF.withdraw(s); list(s).filter(q => q.status === 'Running').forEach(q => { q.status = 'Stopped'; q.done = 'Undeployed'; q.assets.forEach(a => { a.status = 'Stopped'; }); }); s.status = 'Draft'; s.updated = now();
    emit('jw-undeploy', { sol: s.name, type: s.type, base: s.base || '' }); fire(s, d);
  }
  // a formal release: needs a higher version number in solution.yaml than the last release
  const releaseError = (s, v) => { if (!SEMVER.test(v)) return 'A version has three numbers, for example 1.1.0'; const l = release(s)[0]; if (l && !higher(v, l.v)) return `The last release is ${l.v}. Enter a higher version`; return ''; };
  function makeRelease(s, v, notes, more) { setVersion(s, v); const r = add(s, Object.assign({ v, kind: 'release', at: now(), by: S.me.email, notes: notes || '', snap: copy(s) }, more)); emit('jw-release', { sol: s.name, ver: v, notes: !!notes }); save(); return r; }

  // after a reload of the page: deployments that were cut off are finished at once. Solutions that were deployed before MyBTP kept a deployed copy get one
  let awake = false; function wake() { if (awake) return; awake = true; JWF.st().solutions.forEach(s => { const d = top(s); if (d && d.status === 'Progressing') { d.assets = d.assets || []; while (next(s, d)); } else if (s.status === 'Deployed' && !s.live && s.v2) { const c = copy(s); JWF.publish(s, Object.assign({ print: print(c), ver: (d || {}).ver || version(s) }, N.clone(c))); } }); }
  return { STEPS, typeOf, going, current, manifest, version, nextSnapshot, setVersion, versions, release, copy, changed, hash, check, where, urlOf, deploy, undeploy, releaseError, makeRelease, wake, base };
})();
