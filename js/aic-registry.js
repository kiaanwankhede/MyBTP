/* SAP AI Core, prompt registry: prompt templates (/v2/lm/promptTemplates) and saved orchestration configurations
   (/v2/registry/v2/orchestrationConfigs), the same ones that SAP AI Launchpad shows.
   - Every save of the same scenario, name and version is a new iteration with an ID of its own. The newest one is the head of the version
     (isVersionHead), the history shows all of them. An ID always leads to the same content, a name to the newest one.
   - A template belongs to the whole tenant. With the header AI-Resource-Group-Scope: true it belongs to one resource group.
   - What comes from a Git repository (managedBy declarative) cannot be changed with the API.
   Sources: SAP Help "Create a Prompt Template (Imperative)", "Create a Prompt Template (Declarative)", "Use a Prompt Template",
   "Use an Orchestration Config in LLM Orchestration"; the list of endpoints in "Auditing and Logging Information". */
'use strict';
(function () {
  if (!window.AIC) return;
  const J = JSON.stringify; const O = () => (window.LP && LP.orch) || {}; const list = x => (Array.isArray(x) ? x : x == null ? [] : [x]);
  const err = (code, message) => [code, { error: { code: String(code), message } }]; const stamp = () => new Date().toISOString();
  const NAME = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/; const VER = /^\d+\.\d+\.\d+$/;
  const headOf = x => x.revs[x.revs.length - 1]; const revOf = (x, id) => x.revs.find(r => r.id === id);
  const parse = x => { try { return typeof x === 'string' ? JSON.parse(x) : x; } catch (e) { return null; } };
  // a configuration that AI Launchpad saved has its modules one level deeper
  const specOf = r => (r.spec || {}).spec || r.spec || {};

  /* ---------- the two kinds of entries ---------- */
  const TEMPLATE = {
    said: 'Prompt', what: 'Prompt template',
    all: () => (S.ai.templates || []).filter(t => t.revs), seen: (t, rg) => t.access === 'Tenant' || t.rg === rg,
    find(t, rg, scoped) { return scoped ? t.access !== 'Tenant' && t.rg === rg : t.access === 'Tenant'; },
    // before 24 Dec 2026 a template of the API belonged to one resource group: the next save of it makes it one of the tenant
    older: (t, rg) => t.access !== 'Tenant' && t.rg === rg && t.revs.every(r => /prompt registry API/.test(r.notes || '')),
    check: spec => { const bad = !Array.isArray(spec.template) || !spec.template.length ? 'spec.template must be a list of messages' : spec.template.some(m => !m || !m.role || m.content == null) ? 'Every message of spec.template needs a role and a content' : ''; return bad; },
    rev: spec => { const more = spec.additional_fields || spec.additionalFields; return { messages: spec.template, defaults: spec.defaults || {}, model: (more || {}).model || model('anthropic--claude-4.5-haiku').key, params: {}, stream: false,
      tools: list(spec.tools).map(t => J(t, null, 2)), rf: spec.response_format ? J(spec.response_format, null, 2) : '', tags: [], notes: 'Created with the prompt registry API', additionalFields: more }; },
    add: (x, rev, rg, scoped) => { const t = { tid: uid('t'), name: x.name, version: x.version, scenario: x.scenario, access: scoped ? 'Resource Group' : 'Tenant', rg, managedBy: 'imperative', revs: [rev] }; S.ai.templates.push(t); return t; },
    spec: (t, r) => { const rf = parse(r.rf || null); const tools = list(r.tools).map(parse).filter(Boolean); const more = r.additionalFields || {}; return Object.assign({ template: r.messages || [], defaults: r.defaults || {}, additional_fields: more, additionalFields: more }, rf ? { response_format: rf.type ? rf : { type: 'json_schema', json_schema: rf } } : {}, tools.length ? { tools } : {}); },
    saved: t => { LP.mirrorTemplate(t); }, gone: t => { S.ai.templates = S.ai.templates.filter(x => x !== t); }, more: t => (t.access === 'Tenant' ? {} : { resourceGroupId: t.rg }),
  };
  const CONFIG = {
    said: 'Orchestration config', what: 'Orchestration config',
    all: () => { S.ai.orchCfgs = S.ai.orchCfgs || []; return S.ai.orchCfgs; }, seen: () => true, find: () => true, older: () => false,
    check: spec => (!list(spec.modules)[0] || !list(spec.modules).every(m => m && m.prompt_templating) ? 'spec.modules.prompt_templating is required' : ''),
    rev: spec => ({ spec: { spec } }), add: (x, rev) => { const c = { cid: guid(), name: x.name, scenario: x.scenario, version: x.version, revs: [rev] }; S.ai.orchCfgs.push(c); return c; },
    spec: (c, r) => specOf(r), saved: (c, spec) => { if (window.PR) PR.emit('orch-registry', { via: AIC._via, name: c.name, scenario: c.scenario, grounding: list(spec.modules).some(m => m.grounding) }); }, gone: c => { S.ai.orchCfgs = S.ai.orchCfgs.filter(x => x !== c); }, more: () => ({}),
  };
  const out = (K, x, r) => Object.assign({ id: r.id, name: x.name, version: x.version, scenario: x.scenario, creationTimestamp: r.created, managedBy: x.managedBy || 'imperative', isVersionHead: r === headOf(x) }, K.more(x), { spec: K.spec(x, r) });

  // creates an entry, or a new iteration of an entry that is there
  function put(K, body, rg, scoped) {
    const { name, version, scenario, spec } = body || {}; const miss = ['name', 'version', 'scenario', 'spec'].filter(k => !(body || {})[k]); if (miss.length) return err(400, `Required: ${miss.join(', ')}`);
    if (!NAME.test(name)) return err(400, `The name "${name}" is not valid: use letters, digits, _, - and .`); if (!VER.test(version)) return err(400, `The version "${version}" is not valid: use MAJOR.MINOR.PATCH, for example 1.0.0`);
    const bad = K.check(spec); if (bad) return err(400, bad);
    const same = K.all().filter(x => x.name === name && x.version === version && x.scenario === scenario); let x = same.find(y => K.find(y, rg, scoped)); if (!x && !scoped) { x = same.find(y => K.older(y, rg)); if (x) x.access = 'Tenant'; }
    if (x && x.managedBy === 'declarative') return err(400, `${K.what} ${scenario}/${name}:${version} is managed in a Git repository. Change its file there, or take another version number.`);
    const rev = Object.assign({ id: guid(), created: stamp() }, K.rev(spec)); const isNew = !x; if (x) x.revs.push(rev); else x = K.add(body, rev, rg, scoped);
    K.saved(x, spec); save(); return [200, { message: `${K.said} ${isNew ? 'created' : 'updated'} successfully.`, id: rev.id, scenario, name, version }];
  }
  // the text of an uploaded file: a form (curl -F, the API client, Python) or the text itself
  const fileText = body => { const f = list((body || {}).__multipart).find(x => x.file); if (f) { try { return new TextDecoder().decode(Uint8Array.from(atob(f.file.b64 || ''), c => c.charCodeAt(0))); } catch (e) { return ''; } } return typeof body === 'string' ? body : ''; };
  const fill = (content, vals) => (Array.isArray(content) ? content.map(p => (p && p.type === 'text' ? Object.assign({}, p, { text: O().fill(p.text, vals) }) : p)) : O().fill(content, vals));

  /* rest = the path behind the collection: [], [id], [id, 'export'], ['import'], [id, 'substitution']
     by = { scenario, name, version, what } for the paths with a name: history and substitution */
  function api(K, method, rest, by, rg, body, q) {
    const scoped = !!AIC._scoped; const seen = () => K.all().filter(x => K.seen(x, rg));
    if (by) {
      const x = seen().find(y => y.name === by.name && y.version === by.version && y.scenario === by.scenario); if (!x) return err(404, `${K.what} ${by.scenario}/${by.name}:${by.version} not found`);
      if (by.what === 'history' && method === 'GET') { const l = x.revs.slice().reverse().map(r => out(K, x, r)); return [200, { count: l.length, resources: l }]; }
      if (by.what === 'substitution' && method === 'POST' && K === TEMPLATE) return substitute(x, headOf(x), body); return err(405, 'Method not allowed');
    }
    const [id, sub] = rest;
    if (!id && method === 'GET') {
      const want = ['name', 'scenario', 'version'].filter(k => q.get(k)); const how = q.get('retrieve') || 'both'; const l = seen().filter(x => want.every(k => x[k] === q.get(k)) && (how === 'both' || how === (x.managedBy || 'imperative')));
      return [200, { count: l.length, resources: l.map(x => out(K, x, headOf(x))) }];
    }
    if (!id && method === 'POST') return put(K, body, rg, scoped);
    if (id === 'import' && method === 'POST') {
      let d; try { d = IS.yaml(fileText(body)); } catch (e) { d = null; } if (!d || typeof d !== 'object') return err(400, 'Send a YAML file with name, version, scenario and spec, as the export writes it.'); return put(K, d, rg, scoped);
    }
    const x = seen().find(y => y.cid === id || revOf(y, id)); if (!x) return err(404, `${K.what} ${id} not found`); const r = revOf(x, id) || headOf(x);
    if (!sub && method === 'GET') return [200, out(K, x, r)];
    if (sub === 'export' && method === 'GET') {
      const { name, version, scenario } = x; const spec = Object.assign({}, K.spec(x, r)); delete spec.additionalFields; if (spec.additional_fields && !Object.keys(spec.additional_fields).length) delete spec.additional_fields;
      return [200, `${IS.yamlOut({ name, version, scenario, spec })}\n`, { 'content-type': 'application/yaml' }];
    }
    if (sub === 'substitution' && method === 'POST' && K === TEMPLATE) return substitute(x, r, body);
    if (!sub && method === 'DELETE') {
      if (x.managedBy === 'declarative') return err(400, `${K.what} ${x.scenario}/${x.name}:${x.version} is managed in a Git repository. Remove its file there.`);
      x.revs = x.revs.filter(y => y !== r); if (x.revs.length) { if (K === TEMPLATE) LP.mirrorTemplate(x); } else K.gone(x); save(); return [200, { message: `${K.said} deleted successfully.` }];
    }
    return err(405, 'Method not allowed');
  }
  // the messages with the given values in their placeholders
  function substitute(t, r, body) {
    const vals = Object.assign({}, r.defaults || {}, (body || {}).inputParams || {}); const miss = O().vars(J(r.messages)).filter(k => vals[k] == null); if (miss.length) return err(400, `Missing input parameters: ${miss.join(', ')}`);
    return [200, { parsedPrompt: r.messages.map(m => ({ role: m.role, content: fill(m.content, vals) })), resource: out(TEMPLATE, t, r) }];
  }

  (AIC.coreMore = AIC.coreMore || []).push((method, p, seg, rg, body, q) => {
    const names = i => ({ scenario: decodeURIComponent(seg[i]), name: decodeURIComponent(seg[i + 2]), version: decodeURIComponent(seg[i + 4]), what: seg[i + 5] });
    if (seg[1] === 'lm' && seg[2] === 'promptTemplates') return api(TEMPLATE, method, seg.slice(3), null, rg, body, q);
    if (seg[1] === 'lm' && seg[2] === 'scenarios' && seg[4] === 'promptTemplates' && seg[6] === 'versions') return api(TEMPLATE, method, [], names(3), rg, body, q);
    if (seg[1] === 'registry' && seg[3] === 'orchestrationConfigs') return api(CONFIG, method, seg.slice(4), null, rg, body, q);
    if (seg[1] === 'registry' && seg[3] === 'scenarios' && seg[5] === 'orchestrationConfigs' && seg[7] === 'versions') return api(CONFIG, method, [], names(4), rg, body, q);
    return null;
  });

  // the saved configuration { modules, stream } that a request names (config_ref), null when there is none
  AIC.savedConfig = ref => {
    const c = CONFIG.all().find(x => (ref.id ? x.cid === ref.id || revOf(x, ref.id) : x.name === ref.name && x.scenario === ref.scenario && x.version === ref.version)); if (!c) return null;
    const { modules, stream } = specOf(revOf(c, ref.id) || headOf(c)); return { modules: modules || {}, stream };
  };
})();
