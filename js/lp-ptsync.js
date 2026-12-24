/* SAP AI Core applications sync declarative prompt templates: every <name>.prompttemplate.ai.sap.yaml below the application's path
   becomes a template in the prompt registry (managed by Git, read-only in Prompt Management) and its scenario appears in ML Operations.
   The files come from your own GitHub repository when you pushed it from Business Application Studio (S.gh); the practice
   repository (no push) holds SAP's multi_task example in LearningScenarios. */
(function () {
  const LP = window.LP; if (!LP) return;
  const ai = LP.ai;
  const SUFFIX = /\.prompttemplate\.ai\.sap\.ya?ml$/i;
  // the example file of SAP's prompt registry tutorial (my own copy of its structure)
  const DEFAULT_FILE = ['LearningScenarios/multi_task.prompttemplate.ai.sap.yaml', [
    'name: multi_task', 'version: 1.1.1', 'scenario: multi-task-processing', 'spec:', '  template:',
    '    - role: "system"', '      content: "{{ ?instruction }}"', '    - role: "user"', '      content: "Take {{ ?user_input }} from here"',
    '  defaults:', '    instruction: "default instruction"', '    user_input: "default user input"',
    '  additionalFields:', '    isDev: true', '    validations:', '      required: true', '    blockedModels:',
    '      - name: "gpt-4"', '        versions: "gpt-4-vision"', '      - name: "gpt-4o"', '        versions: "*"'].join('\n')];
  const norm = p => String(p || '').trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  const ghRepo = ap => { const key = window.BAS && BAS.ghKey ? BAS.ghKey(ap.repo) : ''; return key && S.gh && S.gh[key]; };

  // the template files below the application's path: [path, text]
  function files(ap, folderKnown) {
    const path = norm(ap.path); const gh = ghRepo(ap);
    if (gh) return Object.entries(gh.files || {}).filter(([f]) => (path === '' || f.toLowerCase().startsWith(path + '/')) && SUFFIX.test(f));
    return folderKnown && path === 'learningscenarios' ? [DEFAULT_FILE] : [];
  }

  const VER = /^\d+\.\d+\.\d+$/, NAME = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/;
  // returns { t } with name, version, scenario, messages, defaults, extra, or { err }
  function parse(text) {
    let d; try { d = window.APIC_BRU ? APIC_BRU.yaml(text) : null; } catch (e) { d = null; }
    if (!d || typeof d !== 'object') return { err: 'the file is not valid YAML' };
    const miss = ['name', 'version', 'scenario', 'spec'].filter(k => d[k] == null || d[k] === '');
    if (miss.length) return { err: `missing field${miss.length > 1 ? 's' : ''}: ${miss.join(', ')}` };
    const name = String(d.name), version = String(d.version), scenario = String(d.scenario);
    if (!NAME.test(name)) return { err: `invalid name "${name}"` };
    if (!VER.test(version)) return { err: `invalid version "${version}": use MAJOR.MINOR.PATCH, for example 1.1.2` };
    const tpl = d.spec && d.spec.template;
    if (!Array.isArray(tpl) || !tpl.length) return { err: 'spec.template must be a list of messages' };
    const bad = tpl.find(m => !m || !['system', 'user', 'assistant'].includes(m.role) || typeof m.content !== 'string');
    if (bad) return { err: 'every message in spec.template needs a role (system, user or assistant) and a content' };
    const defaults = {}; Object.entries(d.spec.defaults || {}).forEach(([k, v]) => { defaults[k] = v == null ? '' : String(v); });
    // the registry stores variables as {{?name}}
    const messages = tpl.map(m => ({ role: m.role, content: m.content.replace(/\{\{\s*\?\s*([\w-]+)\s*\}\}/g, '{{?$1}}') }));
    return { t: { name, version, scenario, messages, defaults, extra: d.spec.additional_fields || d.spec.additionalFields || null } };
  }

  // create the template, or add a revision when the file changed; declarative templates are tenant wide
  function upsert(p, file, ap) {
    const a = ai(); a.templates = a.templates || [];
    const notes = `Synced from Git: ${file} (application ${ap.name})`;
    let t = a.templates.find(x => x.revs && x.name === p.name && x.version === p.version && x.scenario === p.scenario);
    const rev = { id: guid(), created: now(), defaults: p.defaults, model: model('gpt-5-mini').key, params: {}, stream: true, tools: [], rf: '', tags: [], notes };
    rev.messages = p.messages; if (p.extra) rev.additionalFields = p.extra;
    if (!t) {
      t = { tid: uid('t'), name: p.name, version: p.version, scenario: p.scenario, access: 'Tenant', rg: a.rg || 'default', managedBy: 'declarative', revs: [rev] };
      a.templates.push(t); LP.mirrorTemplate(t); return 'configured';
    }
    t.managedBy = 'declarative'; t.access = 'Tenant';
    const h = t.revs[t.revs.length - 1];
    if (JSON.stringify(h.messages) === JSON.stringify(p.messages) && JSON.stringify(h.defaults || {}) === JSON.stringify(p.defaults)) return 'unchanged';
    rev.model = h.model || rev.model; t.revs.push(rev); LP.mirrorTemplate(t); return 'configured';
  }

  /* ---------- workflow and serving templates (Argo WorkflowTemplate, KServe ServingTemplate) from your own repository ---------- */
  const ID = /^[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?$/;
  const names = l => (Array.isArray(l) ? l : []).map(x => x && x.name).filter(Boolean);
  // what the container prints: print("...") in python -c code, echo "..." in a shell
  function printsOf(cont) {
    const code = [].concat(cont.command || [], cont.args || []).join('\n'); const out = [];
    code.replace(/print\(\s*(["'])((?:(?!\1).)*)\1\s*\)/g, (m0, q, t) => { out.push(t); return m0; });
    code.replace(/\becho\s+(["'])((?:(?!\1).)*)\1/g, (m0, q, t) => { out.push(t); return m0; });
    return out;
  }
  function parseWf(text) {
    let d; try { d = APIC_BRU.yaml(text); } catch (e) { d = null; }
    if (!d || typeof d !== 'object' || !/^(WorkflowTemplate|ServingTemplate)$/.test(d.kind || '')) return null;
    const md = d.metadata || {}, an = md.annotations || {}, lb = md.labels || {}, id = String(md.name || '');
    if (!ID.test(id)) return { id: id || '(no name)', kind: d.kind, err: `metadata.name "${id}" is not a valid executable ID: lowercase letters, digits and hyphens, at most 64 characters` };
    const sc = lb['scenarios.ai.sap.com/id'], ver = lb['ai.sap.com/version'];
    if (!sc) return { id, kind: d.kind, err: 'the label scenarios.ai.sap.com/id is missing' };
    if (ver == null || ver === '') return { id, kind: d.kind, err: 'the label ai.sap.com/version is missing' };
    const kindOf = (n, def) => an[`artifacts.ai.sap.com/${n}.kind`] || def;
    const sp = d.spec || {}; const serving = d.kind === 'ServingTemplate';
    let params, inA, outA, conts, plan;
    if (serving) {
      params = names((sp.inputs || {}).parameters); inA = names((sp.inputs || {}).artifacts).map(n => ({ n, kind: kindOf(n, 'model') })); outA = [];
      const t = sp.template || {}; const tl = (t.metadata || {}).labels; plan = typeof tl === 'string' ? (/ai\.sap\.com\/resourcePlan:\s*([\w.-]+)/.exec(tl) || [])[1] : (tl || {})['ai.sap.com/resourcePlan'];
      const ts = typeof t.spec === 'string' ? t.spec : ''; const img = /image:\s*"?([^"\s#]+)/.exec(ts); conts = img ? [{ image: img[1] }] : [];
    } else {
      const tpls = Array.isArray(sp.templates) ? sp.templates : [];
      params = names((sp.arguments || {}).parameters);
      inA = [].concat(...tpls.map(t => names((t.inputs || {}).artifacts))).map(n => ({ n, kind: kindOf(n, 'dataset') }));
      outA = [].concat(...tpls.map(t => ((t.outputs || {}).artifacts || []).filter(Boolean))).map(o => ({ n: o.name, kind: kindOf(o.globalName || o.name, kindOf(o.name, 'model')) })).filter(o => o.n);
      conts = tpls.map(t => t.container).filter(Boolean);
      plan = tpls.map(t => ((t.metadata || {}).labels || {})['ai.sap.com/resourcePlan']).find(Boolean);
    }
    const tpl = { kind: serving ? 'serving' : 'workflow', sc: String(sc), scName: String(an['scenarios.ai.sap.com/name'] || sc), scDesc: String(an['scenarios.ai.sap.com/description'] || ''),
      name: String(an['executables.ai.sap.com/name'] || id), desc: String(an['executables.ai.sap.com/description'] || ''), ver: String(ver),
      params: params.map(n => ({ n, type: 'string' })), inA, outA, labels: plan ? [['ai.sap.com/resourcePlan', String(plan)]] : [],
      image: (conts[0] || {}).image || '', pullSecret: names(sp.imagePullSecrets)[0] || '', prints: [].concat(...conts.map(printsOf)), own: true };
    return { id, kind: d.kind, tpl };
  }
  // keep synced templates across reloads (ML.TPL lives in memory)
  function regGit() { const g = (typeof S !== 'undefined' && S && S.ai && S.ai.gitTpls) || {}; if (window.ML && ML.TPL) Object.entries(g).forEach(([id, t]) => { ML.TPL[id] = t; }); }
  regGit(); (window.AFTER_LOAD = window.AFTER_LOAD || []).push(regGit);

  // an application on a repository you pushed reads only that repository's files
  LP.aaOwnRepo = ap => !!ghRepo(ap);

  LP.aaSyncMore = function (ap, folderKnown, first) {
    if (!LP.mirrorTemplate || !window.APIC_BRU) return [];
    const gh = ghRepo(ap); const path = norm(ap.path); const out = [];
    if (gh && window.ML && ML.TPL) {
      const a = ai(); a.gitTpls = a.gitTpls || {};
      Object.entries(gh.files || {}).filter(([f]) => (path === '' || f.toLowerCase().startsWith(path + '/')) && /\.ya?ml$/i.test(f) && !SUFFIX.test(f)).forEach(([f, text]) => {
        const r = parseWf(text); if (!r) return;
        const kindRes = r.kind === 'ServingTemplate' ? 'servingtemplate.ai.sap.com' : 'workflowtemplate.argoproj.io';
        if (r.err) { out.push({ id: r.id, kind: r.kind, status: 'SyncFailed', message: `${kindRes}/${r.id}: ${f}: ${r.err}` }); return; }
        const prev = a.gitTpls[r.id]; const same = prev && JSON.stringify(prev) === JSON.stringify(r.tpl);
        a.gitTpls[r.id] = r.tpl; ML.TPL[r.id] = r.tpl;
        // a configuration takes its version from the executable, so a new version in Git shows there too
        (a.configs || []).filter(c => c.executable === r.id && c.scenario === r.tpl.sc).forEach(c => { c.version = r.tpl.ver; });
        if (!same && window.PR) PR.emit('wf-sync', { id: r.id, sc: r.tpl.sc, ver: r.tpl.ver, app: ap.name, prints: r.tpl.prints.slice(0, 3) });
        out.push({ id: r.id, kind: r.kind, status: 'Synced', message: `${kindRes}/${r.id} ${same ? 'unchanged' : 'configured'}` });
      });
    }
    return out.concat(files(ap, folderKnown).map(([f, text]) => {
      const r = parse(text);
      if (r.err) return { id: f.split('/').pop().replace(SUFFIX, ''), kind: 'PromptTemplate', status: 'SyncFailed', message: `prompttemplate.ai.sap.com: ${f}: ${r.err}` };
      const how = upsert(r.t, f, ap);
      if (window.PR && how === 'configured') PR.emit('pt-sync', { name: r.t.name, version: r.t.version, scenario: r.t.scenario, app: ap.name, own: !!ghRepo(ap) });
      return { id: r.t.name, kind: 'PromptTemplate', scenario: r.t.scenario, version: r.t.version, at: now(), status: 'Synced', message: `prompttemplate.ai.sap.com/${r.t.name} (${r.t.version}) ${how}` };
    }));
  };
  LP.wfParse = parseWf;
  LP.ptParse = parse;
})();
