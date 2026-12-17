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
    return { t: { name, version, scenario, messages, defaults, extra: d.spec.additionalFields || null } };
  }

  // create the template, or add a revision when the file changed; declarative templates are tenant wide
  function upsert(p, file, ap) {
    const a = ai(); a.templates = a.templates || [];
    const notes = `Synced from Git: ${file} (application ${ap.name})`;
    let t = a.templates.find(x => x.revs && x.name === p.name && x.version === p.version && x.scenario === p.scenario);
    const rev = { id: guid(), created: now(), defaults: p.defaults, model: 'gpt-4o-mini@2024-07-18', params: {}, stream: true, tools: [], rf: '', tags: [], notes };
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

  LP.aaSyncMore = function (ap, folderKnown) {
    if (!LP.mirrorTemplate || !window.APIC_BRU) return [];
    return files(ap, folderKnown).map(([f, text]) => {
      const r = parse(text);
      if (r.err) return { id: f.split('/').pop().replace(SUFFIX, ''), kind: 'PromptTemplate', status: 'SyncFailed', message: `prompttemplate.ai.sap.com: ${f}: ${r.err}` };
      const how = upsert(r.t, f, ap);
      if (window.PR && how === 'configured') PR.emit('pt-sync', { name: r.t.name, version: r.t.version, scenario: r.t.scenario, app: ap.name, own: !!ghRepo(ap) });
      return { id: r.t.name, kind: 'PromptTemplate', scenario: r.t.scenario, version: r.t.version, at: now(), status: 'Synced', message: `prompttemplate.ai.sap.com/${r.t.name} (${r.t.version}) ${how}` };
    });
  };
  LP.ptParse = parse;
})();
