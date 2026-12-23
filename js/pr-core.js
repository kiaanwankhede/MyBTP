/* Practice: SAP tutorials and challenges that run on the MyBTP screens.
   - A catalog page (#/practice) lists every SAP tutorial for AI and Joule by skill area, with your progress.
   - Starting an item opens a side panel that stays open on the real screens. It shows the steps (in short form,
     with a link to SAP's own page) and turns each step green when MyBTP sees it done in its data.
   - Progress is kept apart from the MyBTP data (localStorage key mybtp-practice), so "Reset dummy data" keeps it.
   How checks work: when an item starts, PR.snap() records what exists (subaccounts, instances, keys, deployments,
   templates ...). A step's ok(x) then looks for things added since (x.added('key')), for screens visited
   (x.visited(/regex/)) or for events the screens report (x.did('orch-run', e => ...)). A step that was seen done
   stays done. A question step has "ask" (the question) and answer(value, x) instead of ok: the learner reads something
   on a screen and types it in the panel; answer() returns true, or false, or a text that says what is wrong. */
'use strict';
(function () {
  const PR = window.PR = { items: {}, steps: {} };
  const LS = 'mybtp-practice';
  const AREA = id => PR_AREAS.find(a => a.id === id) || { id, t: id, icon: 'course-book' };
  const CAT = slug => PR_CAT.find(c => c[0] === slug);
  PR.AREA = AREA;
  PR.url = slug => `https://developers.sap.com/tutorials/${slug}.html`;

  /* ---------- progress store ---------- */
  function loadP() { try { const p = JSON.parse(localStorage.getItem(LS)); if (p && p.items) return p; } catch (e) { /* ignore */ } return { v: 1, items: {}, active: null, open: false, u: 0 }; }
  PR.P = loadP();
  PR.saveP = quiet => { PR.P.u = Date.now(); try { localStorage.setItem(LS, JSON.stringify(PR.P)); } catch (e) { /* full */ } if (!quiet && window.PRS) PRS.changed(); };
  PR.setP = p => { PR.P = p && p.items ? p : loadP(); PR.saveP(true); };
  const rec = id => PR.P.items[id] || (PR.P.items[id] = { st: 'new', done: {}, u: Date.now() });
  PR.rec = rec;
  PR.status = id => { const r = PR.P.items[id]; return !r ? 'new' : r.st; };

  /* ---------- what exists in the dummy data, for "added since the start" checks ---------- */
  const A = () => S.ai || {};
  const COL = {
    sa: () => S.subaccounts.map(s => [s.id, s]),
    ent: () => S.subaccounts.flatMap(s => (s.ents || []).map(e => [`${s.id}|${e.svc}|${e.plan}`, { sa: s, e }])),
    inst: () => S.subaccounts.flatMap(s => (s.insts || []).map(i => [i.id, { sa: s, i }])),
    key: () => S.subaccounts.flatMap(s => (s.insts || []).flatMap(i => (i.keys || []).map(k => [`${i.id}|${k.name}`, { sa: s, i, k }]))),
    sub: () => S.subaccounts.flatMap(s => (s.subs || []).map(x => [`${s.id}|${x.svc}`, { sa: s, x }])),
    conn: () => (A().connections || []).map(c => [c.id, c]),
    rg: () => (A().rgs || []).map(r => [r.id, r]),
    cfg: () => (A().configs || []).map(c => [c.id, c]),
    dep: () => (A().deployments || []).map(d => [d.id, d]),
    tpl: () => (A().templates || []).flatMap(t => (t.revs && t.revs.length ? t.revs : [{ id: 'r0' }]).map((r, i) => [`${t.tid || t.name}|${t.version}|${t.scenario}|${r.id || i}`, { t, r }])),
    ocfg: () => (A().orchCfgs || []).flatMap(c => (c.revs || []).map(r => [`${c.cid}|${r.id}`, { c, r }])),
    repo: () => (A().repos || []).map(r => [r.id, r]),
    prm: () => (A().prompts || []).flatMap(p => (p.versions || [{}]).map((v, i) => [`${p.pid}|${v.v || v.version || i}`, { p, v }])),
    sched: () => (A().schedules || []).map(r => [r.id, r]),
    art: () => (A().artifacts || []).map(r => [r.id, r]),
    trust: () => S.subaccounts.flatMap(s => (s.trust || []).map(t => [`${s.id}|${t.origin}`, { sa: s, t }])),
    user: () => S.subaccounts.flatMap(s => (s.users || []).map(u => [`${s.id}|${u.email}|${u.idp}`, { sa: s, u }])),
    dsch: () => Object.entries((S.dai || {}).data || {}).flatMap(([k, st]) => (st.schemas || []).map(x => [`${k}|${x.id}`, x])),
    dtpl: () => Object.entries((S.dai || {}).data || {}).flatMap(([k, st]) => (st.templates || []).map(x => [`${k}|${x.id}`, x])),
    ddoc: () => Object.entries((S.dai || {}).data || {}).flatMap(([k, st]) => (st.docs || []).map(x => [`${k}|${x.id}`, x])),
    dock: () => (A().dockerSecrets || []).map(r => [r.name, r]),
    job: () => (A().optJobs || []).map(j => [j.id, j]),
    ds: () => (A().datasets || []).map(d => [d.id, d]),
    exe: () => (A().executions || []).map(e => [e.id, e]),
    os: () => (A().osSecrets || []).map(s => [`${s.name}|${s.rg}`, s]),
    gs: () => (A().genericSecrets || []).map(s => [`${s.name}|${s.rg}`, s]),
    git: () => (A().gitRepos || []).map(r => [r.url || r.name, r]),
    app: () => (A().apps || []).map(r => [r.name, r]),
    opart: () => ((A().op || {}).artifacts || []).map(r => [r.id, r]),
    opjob: () => ((A().op || {}).jobs || []).map(r => [r.id, r]),
    opmet: () => ((A().op || {}).metrics || []).map(r => [r.id, r]),
    // SAP Build: projects, artifacts, versions, action projects, environments, Control Tower and cockpit destinations
    bproj: () => ((S.build || {}).projects || []).map(p => [p.id, p]),
    bart: () => ((S.build || {}).projects || []).flatMap(p => (p.artifacts || []).map(a => [`${p.id}|${a.id}`, { p, a }])),
    bver: () => ((S.build || {}).projects || []).flatMap(p => (p.versions || []).map(v => [`${p.id}|${v.v}`, { p, v }])),
    bact: () => ((S.build || {}).actions || []).map(x => [x.id, x]),
    benv: () => ((S.build || {}).envs || []).map(e => [e.id, e]),
    bdest: () => ((S.build || {}).dests || []).map(d => [d.name || d, d]),
    sadest: () => S.subaccounts.flatMap(s => (s.dests || []).map(d => [`${s.id}|${d.name}`, { sa: s, d }])),
    // SAP Continuous Integration and Delivery, one set per subscribed subaccount
    cicred: () => ciOf('creds', c => [c.id, { c }]),
    cirepo: () => ciOf('repos', r => [r.id, { r }]),
    cijob: () => ciOf('jobs', j => [j.id, { j }]),
    cibuild: () => ciOf('jobs', j => (j.builds || []).map(b => [`${j.id}|${b.n}`, { j, b }]), true),
  };
  function ciOf(list, f, many) {
    return Object.entries((S.cicd || {}).t || {}).flatMap(([id, t]) => (t[list] || []).flatMap(x => (many ? f(x) : [f(x)]).map(([k, o]) => [`${id}|${k}`, { sa: S.subaccounts.find(s => s.id === id), ...o }])));
  }
  const safe = f => { try { return f() || []; } catch (e) { return []; } };
  PR.COL = COL;
  // sample data that an app adds the first time it opens (launchpad configurations, prompts, jobs; SAP Build content)
  // goes into the start snapshot too: otherwise it counts as "added" when that app first opens after the start, and
  // a step such as "Save the configuration" turns done without the learner doing it
  const seedApps = () => { let n = 0; [window.LP && LP.ensure, window.SB && SB.ensure].forEach(f => { if (f) try { f(); n++; } catch (e) { /* app state not ready */ } }); if (n && typeof save === 'function') save(); };
  PR.snap = () => { seedApps(); return Object.fromEntries(Object.entries(COL).map(([k, f]) => [k, safe(f).map(x => x[0])])); };
  PR.all = k => safe(COL[k]).map(x => x[1]);

  /* ---------- items ---------- */
  // a tutorial item: title, area, minutes and link come from the catalog; steps are MyBTP's short form of SAP's steps
  PR.tut = (slug, def) => {
    const c = CAT(slug) || [slug, def.area || 'setup', def.title || slug, 0, 0];
    PR.items[slug] = Object.assign({ id: slug, kind: 'tutorial', area: c[1], title: c[2], mins: c[3], url: PR.url(slug) }, def);
  };
  PR.chal = (id, def) => { PR.items[id] = Object.assign({ id, kind: 'challenge' }, def); };
  PR.item = id => PR.items[id];
  PR.list = () => PR_CAT.map(c => PR.items[c[0]] || { id: c[0], kind: 'tutorial', area: c[1], title: c[2], mins: c[3], url: PR.url(c[0]), planned: true, nsteps: c[4] })
    .concat(Object.values(PR.items).filter(i => i.kind === 'challenge'));
  const stepsOf = (it, r) => { r = r || PR.P.items[it.id] || {}; if (it.paths) { const p = it.paths[r.path] || Object.values(it.paths)[0]; return p.steps; } return it.steps || []; };
  PR.stepsOf = stepsOf;

  /* ---------- the practice landscape: one fixed set of names for every exercise, so later items find what earlier ones made ---------- */
  const m = s => `<span class="mono">${esc(s)}</span>`;
  const L = PR.L = {
    ga: 'Acme Learning', region: 'Europe (Frankfurt) - AWS', genai: 'GenAI-Practice', genaiSub: 'acme-learning-genai-practice', aidev: 'AI-Dev', build: 'Build-Dev',
    docai: 'DocAI-Practice', docaiSub: 'acme-learning-docai-practice', aicoreInst: 'default_aicore', aicoreKey: 'aicore-practice-key', space: 'dev',
    conn: 'my-ai-core', connSeed: 'aicore-conn', rg: 'default', rgG: 'grounding-practice', gsec: 'grounding-practice-docs', os: 'default',
    gitRepo: 'aicore-pipelines', gitApp: 'learning-scenarios-practice', daiInst: 'doc-ai-instance', daiKey: 'doc-ai-key',
    env: 'Joule-Practice', jproj: 'Joule Practice', cjproj: 'Logistics Agent', spaproj: 'Invoice Approval',
  };
  PR.m = m;
  const SA_NEW = (name, sub) => `${m(name)}: create it first in the <a href="#/cockpit/ga/explorer">Account Explorer</a> (Create › Subaccount): region ${esc(L.region)}, subdomain ${m(sub)}. If it exists from an earlier exercise, use it again.`;
  const CONN = `${m(L.conn)}, made in the setup exercises from the key of ${m(L.genai)}. If you skipped them, use ${m(L.connSeed)} (subaccount ${esc(L.aidev)}); both reach the same practice SAP AI Core.`;
  // rows per skill area; an item adds rows with its own "use" list (same label = replaced, value null = removed)
  PR.USE_AREA = {
    setup: [['Global account', esc(L.ga)], ['Subaccount', SA_NEW(L.genai, L.genaiSub)], ['SAP AI Core', `plan ${m('extended')} (it includes the generative AI hub). The booster names the instance ${m(L.aicoreInst)} and adds the key ${m(L.aicoreInst + '-key')}.`],
      ['Service key you create', m(L.aicoreKey)], ['SAP AI Launchpad', `plan ${m('standard')} (subscription) in ${m(L.genai)}; Cloud Foundry space ${m(L.space)}`], ['AI Launchpad connection', `${m(L.conn)} (from the key ${m(L.aicoreKey)})`], ['Resource group', m(L.rg)]],
    models: [['AI Launchpad connection', CONN], ['Resource group', `${m(L.rg)} (the orchestration and model deployments run there)`]],
    orch: [['AI Launchpad connection', CONN], ['Resource group', `${m(L.rg)} (it has a running orchestration deployment)`]],
    eval: [['AI Launchpad connection', CONN], ['Resource group', m(L.rg)], ['Object store secret', `${m(L.os)} in resource group ${m(L.rg)} (create it if it is not there)`]],
    mlops: [['AI Launchpad connection', CONN], ['Resource group', m(L.rg)], ['Git repository', `${m('https://github.com/<your GitHub user>/' + L.gitRepo)} (private)`], ['Application', `${m(L.gitApp)} (path ${m('LearningScenarios')}, revision ${m('HEAD')})`], ['Object store secret', `${m(L.os)} in resource group ${m(L.rg)}`]],
    docai: [['Global account', esc(L.ga)], ['Subaccount', SA_NEW(L.docai, L.docaiSub)], ['SAP Document AI instance', `${m(L.daiInst)}, plan ${m('free')} (free tier; generative AI extraction included)`], ['Service key', m(L.daiKey)],
      ['Open the app', `${m(L.docai)} › Instances and Subscriptions › SAP Document AI › Go to Application. Without the setup exercises use ${m(L.aidev)} (instance ${m('doc-ai')}, premium_edition, already subscribed).`], ['Client', m('default')]],
    jsc: [['Subaccount', `${m(L.build)} (SAP Build and its destinations)`], ['Shared environment', `${m(L.env)}: create it in Control Tower › Environments once (first Joule Studio exercise), then deploy every Joule project there`], ['Testing', 'your Private environment (already active)']],
    jcodejam: [['Subaccount', m(L.build)], ['Joule project', m(L.cjproj)], ['Shared environment', `${m(L.env)} (create it in part 2 if it does not exist yet)`], ['Testing', 'your Private environment'], ['Destinations', `${m('gttGetService')} for the variable ${m('GetFromGTT')}, ${m('gttwriteservice')} for ${m('PostToGTT')}`]],
    jwork: [['App', 'Joule Work (MyBTP home › Joule Work)']],
    spadox: [['Subaccount', m(L.build)], ['Project', `${m(L.spaproj)} (Business Process)`], ['Process', m('Get Invoice Details')], ['Environment', `${m('Public')} for the deployment`], ['Invoice file', `${m('sample-invoice-abc.pdf')} (download it in the automation tutorial)`]],
  };
  PR.useOf = it => { const base = PR.USE_AREA[it.area] || []; const own = it.use || []; const has = l => own.find(o => o[0] === l);
    return [...base.map(r => has(r[0]) || r), ...own.filter(o => !base.some(r => r[0] === o[0]))].filter(r => r[1] != null); };
  PR.useBox = (it, open) => { const rows = PR.useOf(it); return rows.length ? `<details class="pr-use" ${open ? 'open' : ''}><summary><ui5-icon name="map-2"></ui5-icon>All names for this exercise (${rows.length})</summary><p class="small muted">Every step above already names what to pick. Open this list only to look a name up.</p><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl></details>` : ''; };

  /* ---------- checking ---------- */
  function ctxOf(it, r) {
    const b = r.base || {};
    return {
      b, r, it,
      added: k => safe(COL[k]).filter(([id]) => !(b[k] || []).includes(id)).map(x => x[1]),
      all: PR.all,
      visited: re => (r.vis || []).some(h => re.test(h)),
      did: (t, f) => (r.ev || []).some(e => e.t === t && (!f || f(e))),
      evs: t => (r.ev || []).filter(e => e.t === t),
      since: iso => iso && r.started && iso >= r.started,
      // subaccounts the learner works in: added since the start, then the ones whose pages were visited (latest first)
      sas: () => { const ids = safe(COL.sa).filter(([id]) => !(b.sa || []).includes(id)).map(x => x[0]);
        (r.ev || []).filter(e => e.t === 'booster' && e.sa).reverse().forEach(e => { if (!ids.includes(e.sa)) ids.push(e.sa); });
        (r.vis || []).slice().reverse().forEach(h => { const m = /^#\/cockpit\/sa\/([^/?]+)/.exec(h); if (m && !ids.includes(m[1])) ids.push(m[1]); });
        return ids.map(id => S.subaccounts.find(s => s.id === id)).filter(Boolean); },
      // the orchestration draft of the selected workspace (connection and resource group) in AI Launchpad
      draft: () => { const a = A(); return (a.oe || {})[`${a.conn}/${a.rg}`] || null; },
    };
  }
  PR.ctx = id => { const it = PR.items[id]; return ctxOf(it, rec(id)); };
  // live(x) of a step: what is right and what is missing at the moment, as a list of [ok, html]; only this box is drawn again
  function liveBox(it, r, x) {
    const el = panel && panel.querySelector('.pr-live'); if (!el) return; const s = stepsOf(it, r)[+el.dataset.live]; let l = null;
    try { l = s && s.live ? s.live(x || ctxOf(it, r)) : null; } catch (e) { l = null; }
    const h = (l || []).map(([ok, t]) => `<div class="${ok ? 'ok' : ''}"><ui5-icon name="${ok ? 'sys-enter-2' : 'circle-task'}"></ui5-icon><span>${t}</span></div>`).join(''); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  }
  // evaluate the active item; steps seen done stay done
  PR.check = (manual) => {
    const id = PR.P.active; const it = id && PR.items[id]; if (!it) return;
    const r = rec(id); if (r.st !== 'active') return;
    const x = ctxOf(it, r); const steps = stepsOf(it, r); let changed = false;
    steps.forEach((s, i) => {
      if (r.done[i] || s.manual || s.ask || !s.ok) return;
      let ok = false; try { ok = !!s.ok(x); } catch (e) { ok = false; }
      if (ok) { r.done[i] = new Date().toISOString(); changed = true; if (r.openStep === i || r.done[r.openStep]) delete r.openStep;
        if (window.__stepDone) { // the picture: the terminal when the step's action printed there, else the app
          const term = /^#\/bas\/(?!manager)/.test(location.hash) && window.BAS && Date.now() - (BAS.lastPrint || 0) < 4000 && document.querySelector('.bx-panel #bxTerm') ? '.bx-panel' : '';
          document.body.classList.add('pr-shoot'); Promise.resolve(window.__stepDone(id, i, r.path || '', term)).finally(() => document.body.classList.remove('pr-shoot')); } else if (!manual) toast(`Step done: ${s.t}`); } // __stepDone: picture capture by the tests (SHOTS=1)
    });
    if (steps.length && steps.every((s, i) => r.done[i])) { r.st = 'done'; r.fin = new Date().toISOString(); changed = true; setTimeout(() => toast(`${it.kind === 'tutorial' ? 'Tutorial' : 'Challenge'} complete: ${it.title}`), 400); }
    if (changed) { r.u = Date.now(); PR.saveP(); }
    if (changed || manual) PR.draw(); else liveBox(it, r, x);
    if (manual) { const left = steps.filter((s, i) => !r.done[i]); if (left.length && r.st === 'active') toast(`Not done yet: ${left[0].t}`); }
  };
  let soon = 0;
  // join(last, event): the last event of this type with the new one added, or null when they don't belong together
  PR.emit = (t, data, join) => {
    const id = PR.P.active; if (!id || !PR.items[id]) return; const r = rec(id); if (r.st !== 'active') return; let e1 = Object.assign({ t, at: new Date().toISOString() }, data || {}); let before = r.ev || [];
    const last = join && before.filter(e => e.t === t).pop(); const both = last && join(last, e1); if (both) { before = before.filter(e => e !== last); e1 = both; }
    // the workflow editor reports every change, and an app every call to another system: only the newest twelve stay, so that they don't push out the test runs
    const l = before.concat([e1]); const old = new Set(['jw-flow', 'jw-open', 'jw-step', 'jw-node', 'cap-remote', 's4-api'].flatMap(k => l.filter(e => e.t === k).slice(0, -12))); r.ev = l.filter(e => !old.has(e)).slice(-60); PR.saveP(true);
    if (!soon) soon = setTimeout(() => { soon = 0; PR.check(); }, 50); // many events in a row: one check
  };
  PR.onRender = ctx => {
    const id = PR.P.active; if (id && PR.items[id]) { const r = rec(id); if (r.st === 'active' && ctx && ctx.hash && !(r.vis || []).includes(ctx.hash)) { r.vis = (r.vis || []).concat([ctx.hash]).slice(-150); PR.saveP(true); } }
    PR.check(); PR.draw();
  };

  /* ---------- start, reset, leave ---------- */
  PR.start = (id, path) => {
    const it = PR.items[id]; if (!it) return;
    const go1 = () => {
      const r = PR.P.items[id] = { st: 'active', done: {}, started: new Date().toISOString(), base: PR.snap(), path: path || (it.paths ? Object.keys(it.paths)[0] : null), vis: [], ev: [], hints: 0, u: Date.now() };
      PR.P.active = id; PR.P.open = true; PR.saveP();
      if (it.onStart) try { it.onStart(ctxOf(it, r)); } catch (e) { console.error(e); }
      const first = stepsOf(it, r)[0]; PR.draw();
      if (first && first.go && typeof first.go === 'string') go(first.go); else if (it.go) go(it.go); else render();
    };
    const r0 = PR.P.items[id];
    if (r0 && r0.st === 'active' && Object.keys(r0.done || {}).length) return confirmDlg('Start Again', `Start <b>${esc(it.title)}</b> again? The steps you finished are cleared. What you built in MyBTP stays.`, go1, 'Start Again');
    go1();
  };
  PR.resume = id => { PR.P.active = id; PR.P.open = true; PR.saveP(); PR.draw(); PR.check(); };
  PR.reset = id => confirmDlg('Reset This Item', 'Clear the progress of this item? What you built in MyBTP stays; delete it on the screens if you want a clean start.', () => { delete PR.P.items[id]; if (PR.P.active === id) PR.P.active = null; PR.saveP(); PR.draw(); render(); toast('Progress cleared'); }, 'Reset', true);
  // a question step: check the typed answer; right = the step is done, wrong = say why and keep the text
  const typed = {}; // the text in the answer fields, kept over redraws (not saved)
  PR.answer = (id, i, v) => {
    const it = PR.items[id]; const r = it && rec(id); const s = it && stepsOf(it, r)[i]; if (!s || !s.ask || r.done[i]) return false;
    const val = String(v == null ? '' : v).trim(); r.ask = r.ask || {};
    if (!val) { r.ask[i] = Object.assign(r.ask[i] || {}, { bad: 'Type your answer first.' }); PR.saveP(true); PR.draw(); return false; }
    let res = false; try { res = s.answer(val, ctxOf(it, r)); } catch (e) { res = false; }
    if (res === true) { r.ask[i] = { a: val }; delete typed[`${id}|${i}`]; r.done[i] = new Date().toISOString(); if (r.openStep === i) delete r.openStep; r.u = Date.now(); PR.saveP(); toast(`Step done: ${s.t}`); PR.check(); if (s.why) { r.openStep = i; PR.saveP(true); } PR.draw(); setTimeout(() => { const box = panel && panel.querySelector('.pr-step.cur .pr-askw'); if (box) box.parentElement.scrollIntoView({ block: 'nearest' }); }, 80); return true; } // the explanation stays open until the person goes on
    r.ask[i] = { n: ((r.ask[i] || {}).n || 0) + 1, bad: typeof res === 'string' ? res : 'Not right yet.' }; r.u = Date.now(); PR.saveP(true); PR.draw(); return false;
  };
  PR.markDone = (id, i) => { const r = rec(id); r.done[i] = new Date().toISOString(); if (r.openStep === i) delete r.openStep; r.u = Date.now(); PR.saveP(); PR.check(true); };
  PR.close = () => { PR.P.open = false; PR.saveP(true); PR.draw(); };

  /* ---------- side panel and launcher (outside #app, so page renders keep them) ---------- */
  let panel = null; let launcher = null; let lastHtml = ''; let drawn = {}; // drawn: the item and the step that the panel shows
  // the panel opens at the step that comes next, and it follows when another step opens; it does not move when that step is in sight already
  const toStep = box => { const li = box.querySelector('.pr-step.cur'); if (!li) return; const a = li.getBoundingClientRect(), b = box.getBoundingClientRect(); if (a.top < b.top || a.top + Math.min(a.height, b.height / 2) > b.bottom) box.scrollTop += a.top - b.top - 12; };
  function ensureDom() {
    if (!launcher) {
      launcher = document.createElement('button'); launcher.className = 'pr-launch'; launcher.type = 'button';
      launcher.addEventListener('click', () => { if (PR.P.active && PR.items[PR.P.active]) { PR.P.open = true; PR.saveP(true); PR.draw(); } else go('#/practice'); });
      document.body.appendChild(launcher);
    }
    if (!panel) {
      panel = document.createElement('aside'); panel.className = 'pr-panel'; panel.setAttribute('aria-label', 'Practice');
      panel.addEventListener('click', onPanelClick); document.body.appendChild(panel);
      panel.addEventListener('input', e => { const f = e.target.closest('.pr-askin'); if (f) typed[`${PR.P.active}|${f.dataset.i}`] = f.value; });
      panel.addEventListener('keydown', e => { const f = e.target.closest('.pr-askin'); if (f && e.key === 'Enter') { e.preventDefault(); PR.answer(PR.P.active, +f.dataset.i, f.value); } });
    }
  }
  // the text of a link that opens another site: the icon stays on the line of the last word
  const extLink = t => { const w = String(t).split(' '); const last = w.pop(); return `${esc(w.join(' '))} <span class="pr-nb">${esc(last)} <ui5-icon name="action"></ui5-icon></span>`; };
  function onPanelClick(e) {
    // on a phone the panel covers the page: it closes when one of its links opens a page
    if (onPhone.matches && e.target.closest('a[href^="#/"],[data-pr^="go:"],[data-pr="cat"],[data-pr="item"]')) setTimeout(PR.close, 0);
    const el = e.target.closest('[data-pr]'); if (!el) return;
    const [act, arg] = el.dataset.pr.split(':'); const id = PR.P.active;
    if (act === 'min') PR.close();
    else if (act === 'go') { const s = stepsOf(PR.items[id])[+arg]; if (s && s.go) { const to = typeof s.go === 'function' ? s.go(PR.ctx(id)) : s.go; if (typeof to === 'string' && to[0] === '#') { if (location.hash === to) render(); else go(to); } } }
    else if (act === 'star') { PR.toggleStar(id, +arg); }
    else if (act === 'zoom') { const src = PR.shot(id, +arg); const st = stepsOf(PR.items[id])[+arg]; if (src) PR.zoom(src, `Step ${+arg + 1}: ${st ? st.t : ''}`); }
    else if (act === 'check') PR.check(true);
    else if (act === 'mark') PR.markDone(id, +arg);
    else if (act === 'ask') { const f = panel.querySelector(`.pr-askin[data-i="${+arg}"]`); PR.answer(id, +arg, f ? f.value : ''); }
    else if (act === 'open') { const r = rec(id); r.openStep = +arg; PR.saveP(true); PR.draw(); }
    else if (act === 'on') { delete rec(id).openStep; PR.saveP(true); PR.draw(); }
    else if (act === 'hint') { const r = rec(id); r.hints = Math.max(r.hints || 0, +arg); r.u = Date.now(); PR.saveP(); PR.draw(); }
    else if (act === 'reset') PR.reset(id);
    else if (act === 'cat') go('#/practice');
    else if (act === 'item') go(`#/practice/item/${id}`);
    else if (act === 'leave') { PR.P.active = null; PR.saveP(true); PR.draw(); }
  }
  const ICON_OK = '<ui5-icon name="sys-enter-2" class="pr-ok"></ui5-icon>'; const ICON_TODO = '<ui5-icon name="circle-task" class="pr-todo"></ui5-icon>';
  // ask and why can be functions, for figures that depend on the date; why explains the right answer once it is given
  const askBox = (it, r, s, i, done) => { const a = (r.ask || {})[i] || {}; const lbl = esc(String(s.askl || 'Your answer')); const txt = f => { try { return typeof f === 'function' ? f() : f || ''; } catch (e) { return ''; } };
    return `<div class="pr-ask"><div class="pr-askq">${txt(s.ask)}</div>${done ? (a.a ? `<div class="pr-aska"><b>Your answer</b> ${esc(a.a)}</div>` : '') + (s.why ? `<div class="pr-askw">${txt(s.why)}</div>${r.st === 'done' ? '' : '<div class="pr-askn"><ui5-button design="Emphasized" icon="navigation-right-arrow" icon-end data-pr="on">Go On</ui5-button></div>'}` : '')
      : `<div class="pr-askr"><ui5-input class="pr-askin" data-i="${i}" placeholder="${esc(s.askph || 'Type your answer')}" accessible-name="${lbl}" ${a.bad ? 'value-state="Negative"' : ''}></ui5-input><ui5-button design="Default" data-pr="ask:${i}">Check Answer</ui5-button></div>${a.bad ? `<div class="pr-askbad">${esc(a.bad)}</div>` : ''}`}</div>`; };
  // a challenge's background and sample texts, also in the panel: they are needed on the screens (open until the first step is done)
  const aboutOpen = {};
  const aboutBox = (it, n) => it.kind === 'challenge' && it.about ? `<details class="pr-about" data-id="${esc(it.id)}" ${aboutOpen[it.id] != null ? (aboutOpen[it.id] ? 'open' : '') : n ? '' : 'open'}><summary><ui5-icon name="notes"></ui5-icon>${/pr-pre/.test(it.about) ? 'Background and texts to copy' : 'Background'}</summary><div>${it.about}</div></details>` : '';
  // the full solution of a long challenge has a foldable part for each step: PR.sec('3. The cloud', html). The part of the current step is open, unless the person has folded it
  PR.sec = (title, html) => `<details class="pr-sec" data-n="${parseInt(title, 10)}"><summary>${title}</summary><div>${html}</div></details>`; const secOpen = {};
  const foldSecs = (id, step, n) => { const l = [...panel.querySelectorAll('.pr-sec[data-n]')]; const own = l.find(d => +d.dataset.n === n) || (step && !step.ask && l.filter(d => +d.dataset.n < n).pop());
    l.forEach(d => { const k = `${id}|${d.dataset.n}`; d.open = k in secOpen ? secOpen[k] : d === own; d.querySelector('summary').addEventListener('click', () => { secOpen[k] = !d.open; }); }); };
  // a copy icon for each sample; programs (pr-code), long programs and JSON keep their lines and scroll inside the box
  PR.copyIcons = root => root.querySelectorAll('.pr-pre').forEach(x => { if (x.querySelector('.pr-cp')) return;
    const l = x.textContent.split('\n'); if (x.classList.contains('pr-code') || (l.length > 12 && l.filter(t => /^\s{2}/.test(t)).length > 5)) { const b = document.createElement('span'); b.className = 'pr-long'; b.tabIndex = 0; b.append(...x.childNodes); x.append(b); }
    const i = document.createElement('ui5-icon'); i.setAttribute('name', 'copy'); i.setAttribute('interactive', ''); i.setAttribute('title', 'Copy'); i.setAttribute('accessible-name', 'Copy this text'); i.className = 'pr-cp';
    i.addEventListener('click', e => { e.stopPropagation(); copy(x.textContent); }); x.appendChild(i); });
  PR.draw = () => {
    ensureDom();
    const id = PR.P.active; const it = id && PR.items[id];
    const r = it ? rec(id) : null;
    const open = !!(it && PR.P.open);
    document.body.classList.toggle('pr-open', open);
    const steps = it ? stepsOf(it, r) : []; const nDone = steps.filter((s, i) => r.done[i]).length;
    launcher.innerHTML = `<ui5-icon name="education"></ui5-icon><span>${it ? `<span class="pr-lw">Practice · </span>${nDone}/${steps.length}` : 'Practice'}</span>`;
    launcher.setAttribute('aria-label', it ? `Practice, ${nDone} of ${steps.length} steps done` : 'Practice');
    launcher.hidden = open || /^#\/practice/.test(location.hash) && !it;
    if (!open) { if (lastHtml) { panel.innerHTML = ''; lastHtml = ''; } panel.hidden = true; return; }
    panel.hidden = false;
    const cur = r.openStep != null && r.openStep >= 0 && r.openStep < steps.length ? r.openStep : steps.findIndex((s, i) => !r.done[i]);
    const pct = steps.length ? Math.round(nDone / steps.length * 100) : 0;
    const step = (s, i) => {
      const done = !!r.done[i]; const isCur = i === cur;
      return `<li class="pr-step ${done ? 'done' : ''} ${isCur ? 'cur' : ''}">
        <div class="pr-sh" data-pr="open:${i}">${done ? ICON_OK : ICON_TODO}<span class="pr-n">${i + 1}</span><span class="pr-st">${esc(s.t)}</span></div>
        ${isCur ? `<div class="pr-sd">${done ? `<div class="pr-donenote">${ICON_OK} Done. You can still look at it or redo it.</div>` : ''}<div class="pr-sdt" data-hl="${esc(it.id)}" data-i="${i}">${s.d || ''}</div>${s.note ? `<div class="pr-note">${s.note}</div>` : ''}${s.live && !done ? `<div class="pr-live" data-live="${i}" aria-live="polite"></div>` : ''}${s.ask ? askBox(it, r, s, i, done) : ''}${PR.shot && PR.shot(it.id, i) ? `<img class="pr-thumb" src="${esc(PR.shot(it.id, i))}" alt="Picture of step ${i + 1}" title="Click to enlarge" data-pr="zoom:${i}">` : ''}
          <div class="pr-sa">${s.go ? `<ui5-button design="${done && s.why ? 'Default' : 'Emphasized'}" icon="navigation-right-arrow" icon-end data-pr="go:${i}">Take Me There</ui5-button>` : ''}
          ${!done && !(s.ask && !s.optional) && (s.manual || !s.ok || s.optional) ? `<ui5-button design="Default" icon="sys-enter" data-pr="mark:${i}">${s.ask ? 'Skip' : 'Mark as Done'}</ui5-button>` : ''}
          ${PR.isStar ? `<ui5-button design="Transparent" icon="${PR.isStar(it.id, i) ? 'favorite' : 'unfavorite'}" tooltip="Mark this step as important" data-pr="star:${i}">${PR.isStar(it.id, i) ? 'Important' : 'Star'}</ui5-button>` : ''}</div>
          <div class="pr-nav">${i > 0 ? `<a data-pr="open:${i - 1}">‹ Previous step</a>` : '<span></span>'}${i < steps.length - 1 ? `<a data-pr="open:${i + 1}">Next step ›</a>` : ''}</div>
          ${PR.isStar ? '<div class="pr-hlhint">Select words in the step text, then choose <b>Highlight</b>. <a href="#/practice/highlights">My Highlights</a></div>' : ''}</div>` : ''}</li>`;
    };
    const hints = it.kind === 'challenge' ? (() => {
      const hs = it.hints || []; const n = Math.min(r.hints || 0, hs.length);
      return `<div class="pr-hints">${hs.slice(0, n).map((h, i) => `<div class="pr-hint"><b>Hint ${i + 1}</b> ${h}</div>`).join('')}
        ${n < hs.length ? `<ui5-button design="Transparent" icon="lightbulb" data-pr="hint:${n + 1}">${n === hs.length - 1 ? 'Show Full Steps' : `Show Hint ${n + 1}`}</ui5-button>` : ''}</div>`;
    })() : '';
    const html = `<div class="pr-ph"><div class="pr-pt"><span class="pr-kind">${it.kind === 'tutorial' ? 'SAP tutorial' : 'Challenge'} · ${esc(AREA(it.area).t)}</span>
        <ui5-button design="Transparent" icon="minimize" tooltip="Hide the panel (your progress stays)" data-pr="min"></ui5-button></div>
        <h2 data-pr="item">${esc(it.title)}</h2>
        ${[it.url && [it.url, "Open SAP's tutorial"], it.book && [it.book.url, `Read in MyNotes: ${it.book.t}`], ...(it.docs || []).map(x => [x.url, `Read: ${x.t}`])].filter(Boolean).map(([u, t]) => `<a class="pr-src" href="${esc(u)}" target="_blank" rel="noopener">${extLink(t)}</a>`).join('')}
        <div class="pr-prog"><ui5-progress-indicator value="${pct}" display-value="${nDone} of ${steps.length} steps" ${r.st === 'done' ? 'value-state="Positive"' : ''}></ui5-progress-indicator></div></div>
      <div class="pr-pb">
        ${r.st === 'done' ? `<ui5-message-strip design="Positive" hide-close-button>Done on ${esc(fmtDate(r.fin))}. Well done.</ui5-message-strip>` : ''}
        ${it.goal ? `<div class="pr-goal"><b>Goal</b> ${it.goal}</div>` : ''}
        ${aboutBox(it, nDone)}
        ${it.intro && r.st !== 'done' && !nDone ? `<div class="pr-intro"><b>Before you start</b> ${it.intro}</div>` : ''}
        ${hints}
        <ol class="pr-steps">${steps.map(step).join('')}</ol>
        ${r.st !== 'done' ? PR.useBox(it, false) : ''}
      </div>
      <div class="pr-pf"><ui5-button design="Emphasized" icon="refresh" data-pr="check" ${r.st === 'done' ? 'disabled' : ''}>Check</ui5-button>
        <ui5-button design="Transparent" icon="list" data-pr="cat">All Practice</ui5-button><span class="grow"></span>
        <ui5-button design="Transparent" icon="reset" tooltip="Reset this item" data-pr="reset"></ui5-button>
        ${r.st === 'done' ? '<ui5-button design="Transparent" icon="decline" tooltip="Close this item" data-pr="leave"></ui5-button>' : ''}</div>
      <div class="pr-sync small muted">${window.PRS ? PRS.statusText() : ''}</div>`;
    if (html !== lastHtml) { const sc = drawn.id === id && panel.querySelector('.pr-pb'); const top = sc ? sc.scrollTop : 0; const moved = sc ? drawn.cur !== cur : nDone && r.st !== 'done'; drawn = { id, cur }; panel.innerHTML = html; lastHtml = html; foldSecs(id, steps[cur], cur + 1); const sc2 = panel.querySelector('.pr-pb'); if (sc2) sc2.scrollTop = top; panel.querySelectorAll('.pr-askin').forEach(f => { const v = typed[`${id}|${f.dataset.i}`]; if (v) f.value = v; }); if (PR.marksIn) PR.marksIn(panel); PR.copyIcons(panel);
      panel.querySelectorAll('.pr-about').forEach(d => d.addEventListener('toggle', () => { aboutOpen[d.dataset.id] = d.open; })); if (sc2 && moved) toStep(sc2); }
    liveBox(it, r);
  };
  PR.forceDraw = () => { lastHtml = ''; PR.draw(); };
  setInterval(() => { if (PR.P.active && !document.hidden) PR.check(); }, 2000);

  /* ---------- catalog pages ---------- */
  const U = PR.ui = { q: '', kind: 'all', st: 'all' };
  const stLabel = it => { if (it.planned) return ['Coming to MyBTP', 'None']; const s = PR.status(it.id); return s === 'done' ? ['Done', 'Positive'] : s === 'active' ? ['In progress', 'Information'] : ['Not started', 'None']; };
  const areaStats = a => { const l = PR.list().filter(i => i.area === a.id); const ready = l.filter(i => !i.planned); return { n: l.length, ready: ready.length, done: ready.filter(i => PR.status(i.id) === 'done').length }; };
  // learning paths: skill areas (and single items) in the order to learn them; an item may be in several paths
  const PATHS = PR.PATHS = [
    { id: 'btp', t: 'BTP Foundations', s: 'Subaccounts, entitlements, boosters, service keys, roles, Cloud Foundry, trust', icon: 'it-system', areas: ['setup', 'btplab'], after: '' },
    { id: 'genai', t: 'Generative AI Hub', s: 'Prompting and models, orchestration, evaluation and optimization, tabular AI', icon: 'ai', areas: ['models', 'orch', 'eval', 'tabular'], after: 'btp' },
    { id: 'ml', t: 'Classic ML on SAP AI Core', s: 'Workflows, Docker images, your own code, serving, the AI Core toolkit', icon: 'machine', areas: ['mlops'], after: 'btp' },
    { id: 'hana', t: 'SAP HANA Cloud AI', s: 'Vector engine, RAG with HANA, AutoML', icon: 'database', areas: ['hana'], after: 'genai' },
    { id: 'cap', t: 'CAP and Business Application Studio with AI', s: 'RAG app in Python, MCP servers and agents from CAP services', icon: 'source-code', areas: ['capagents'], items: ['ai-core-genai-hana-vector', 'py-langgraph-agent'], after: 'genai' },
    { id: 'jclassic', t: 'Joule Classic', s: 'Joule Studio classic edition, the CodeJam, the Joule challenges', icon: 'da', areas: ['jsc', 'jcodejam'], after: 'btp' },
    { id: 'jstudio', t: 'Joule Studio Agents', s: 'Agents generated from an intent, Joule Work, AI skills', icon: 'learning-assistant', areas: ['jintent', 'jwork'], after: 'jclassic' },
    { id: 'docai', t: 'SAP Document AI', s: 'Schemas, templates, extraction, REST APIs, Process Automation', icon: 'document', areas: ['docai', 'spadox'], after: 'btp' },
    { id: 'is', t: 'Integration Suite AI', s: 'MCP server, MCP gateway, Developer Hub', icon: 'connected', areas: ['ismcp'], after: 'btp' },
    { id: 'abapmob', t: 'ABAP AI and Mobile', s: 'ISLM in SAP S/4HANA, Mobile Development Kit with MCP', icon: 'syntax', areas: ['abap', 'mdk'], after: 'genai' },
    { id: 'capstones', t: 'Capstones', s: 'Whole jobs from daily work: a RAG app in the cloud, a Joule agent that asks it, invoices that nobody types, one gate for every agent', icon: 'badge', areas: ['capstone'], after: 'cap' },
  ];
  const pathItems = pa => { const all = PR.list(); const seen = new Set(); const out = [];
    pa.areas.forEach(a => all.filter(i => i.area === a).forEach(i => { if (!seen.has(i.id)) { seen.add(i.id); out.push(i); } }));
    (pa.items || []).forEach(id => { const i = all.find(x => x.id === id); if (i && !seen.has(id)) { seen.add(id); out.push(i); } }); return out; };
  PR.pathItems = pathItems;
  const pathStats = pa => { const l = pathItems(pa); const ready = l.filter(i => !i.planned); return { n: l.length, ready: ready.length, done: ready.filter(i => PR.status(i.id) === 'done').length }; };
  function pathTiles() {
    return PATHS.map((pa, k) => { const s = pathStats(pa); return `<div class="pr-at pr-path" data-path="${pa.id}" data-cb="${cb(() => go(`#/practice/path/${pa.id}`))}"><div class="pr-pn"><span class="pr-pnum">${k + 1}</span><ui5-icon name="${pa.icon}"></ui5-icon></div><div class="pr-atn">${esc(pa.t)}</div>
      <div class="small muted">${esc(pa.s)}</div><div class="small muted">${s.ready ? `${s.done} of ${s.ready} done` : 'Coming to MyBTP'} · ${plural(s.n, 'item')}</div>
      <ui5-progress-indicator value="${s.ready ? Math.round(s.done / s.ready * 100) : 0}" hide-value></ui5-progress-indicator></div>`; }).join('');
  }
  function pathPage(pa) {
    const s = pathStats(pa); const l = pathItems(pa); const pre = PATHS.find(x => x.id === pa.after);
    const next = l.find(i => !i.planned && PR.status(i.id) !== 'done');
    const groups = pa.areas.map(a => [AREA(a), l.filter(i => i.area === a)]).concat(pa.items ? [[{ t: 'Also in this path', icon: 'add' }, l.filter(i => !pa.areas.includes(i.area))]] : []).filter(g => g[1].length);
    let n = 0;
    const rows = groups.map(([ar, items]) => `<h3 class="pr-pg">${esc(ar.t)}</h3><ol class="pr-plist" start="${n + 1}">${items.map(i => { n++; const [st, sd] = stLabel(i); return `<li class="pr-pi ${i.planned ? 'planned' : ''}" ${i.planned ? '' : `data-cb="${cb(() => go(`#/practice/item/${i.id}`))}"`}><span class="pr-pin">${n}</span><span class="grow"><b>${esc(i.title)}</b><span class="small muted"> · ${i.kind === 'tutorial' ? 'SAP tutorial' : 'Challenge'}${i.mins ? ` · about ${i.mins} min` : ''}</span></span><ui5-tag design="${sd === 'None' ? 'Neutral' : sd}" hide-state-icon>${st}</ui5-tag></li>`; }).join('')}</ol>`).join('');
    return `${crumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Learning Paths', href: '#/practice' }, { label: pa.t }])}${head(esc(pa.t), next ? btn(PR.status(next.id) === 'active' ? 'Continue' : 'Start Next', () => go(`#/practice/item/${next.id}`), 'primary') : '', `${esc(pa.s)} · ${s.done} of ${s.ready} done${s.n > s.ready ? ` · ${s.n - s.ready} coming` : ''}`)}
      <ui5-progress-indicator value="${s.ready ? Math.round(s.done / s.ready * 100) : 0}" class="pr-pprog"></ui5-progress-indicator>
      ${pre ? `<ui5-message-strip design="Information" hide-close-button>Do <a href="#/practice/path/${pre.id}">${esc(pre.t)}</a> first: this path uses the subaccounts, connections and names made there. Items that appear in more than one path count once: done here is done everywhere.</ui5-message-strip>` : '<ui5-message-strip design="Information" hide-close-button>Start here: the other paths use what you make in this one.</ui5-message-strip>'}
      <div class="card pr-pcard">${rows}</div>`;
  }
  function nav(ctx) {
    const items = [{ label: 'All Practice', icon: 'education', href: '#/practice', match: '#/practice' }];
    items.push({ sect: 'Learning Paths' });
    PATHS.forEach((pa, k) => items.push({ label: `${k + 1}. ${pa.t}`, icon: pa.icon, href: `#/practice/path/${pa.id}` }));
    items.push({ sect: 'Skill Areas' });
    PR_AREAS.forEach(a => items.push({ label: a.t, icon: a.icon, href: `#/practice/area/${a.id}` }));
    items.push({ label: 'Sync and Backup', icon: 'synchronize', href: '#/practice/sync', fixed: true });
    return items;
  }
  function card(it) {
    const [st, sd] = stLabel(it); const r = PR.P.items[it.id]; const steps = it.planned ? it.nsteps : stepsOf(it, r).length;
    const nd = r ? Object.keys(r.done || {}).length : 0;
    return `<div class="pr-card ${it.planned ? 'planned' : ''}" ${it.planned ? '' : `data-cb="${cb(() => go(`#/practice/item/${it.id}`))}"`}>
      <div class="pr-ct"><ui5-icon name="${AREA(it.area).icon}"></ui5-icon><span class="pr-ck">${it.kind === 'tutorial' ? 'SAP tutorial' : 'Challenge'}</span><span class="grow"></span><ui5-tag design="${sd === 'None' ? 'Neutral' : sd}" hide-state-icon>${st}</ui5-tag></div>
      <div class="pr-cn">${esc(it.title)}</div>
      <div class="pr-cm small muted">${steps ? plural(steps, 'step') : ''}${it.mins ? ` · about ${it.mins} min` : ''}${r && r.st === 'active' ? ` · ${nd} done` : ''}</div>
      ${it.planned ? `<a class="small" href="${esc(it.url)}" target="_blank" rel="noopener">Read on SAP's site</a>` : ''}</div>`;
  }
  function listView(area) {
    let list = PR.list().filter(i => !area || i.area === area.id);
    const q = U.q.toLowerCase();
    if (q) list = list.filter(i => i.title.toLowerCase().includes(q));
    if (U.kind !== 'all') list = list.filter(i => i.kind === U.kind);
    if (U.st === 'ready') list = list.filter(i => !i.planned); else if (U.st === 'active') list = list.filter(i => PR.status(i.id) === 'active'); else if (U.st === 'done') list = list.filter(i => PR.status(i.id) === 'done');
    list.sort((a, b) => (!!a.planned - !!b.planned));
    return `<div class="toolbar pr-tb">${searchBox(U.q, v => { U.q = v; render(); }, 'Search practice')}
      <ui5-segmented-button data-chg="${cb(el => { U.kind = el.selectedItems[0].dataset.v; render(); })}">${[['all', 'All'], ['tutorial', 'SAP Tutorials'], ['challenge', 'Challenges']].map(([v, l]) => `<ui5-segmented-button-item data-v="${v}" ${U.kind === v ? 'selected' : ''}>${l}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button>
      <ui5-select class="pr-stsel" data-chg="${cb(el => { U.st = el.selectedOption.dataset.v; render(); })}">${[['all', 'Any status'], ['ready', 'Ready in MyBTP'], ['active', 'In progress'], ['done', 'Done']].map(([v, l]) => `<ui5-option data-v="${v}" ${U.st === v ? 'selected' : ''}>${l}</ui5-option>`).join('')}</ui5-select>
      <span class="grow"></span><span class="small muted">${plural(list.length, 'item')}</span></div>
      ${list.length ? `<div class="pr-cards">${list.map(card).join('')}</div>` : illus('NoSearchResults', 'Nothing found', 'Try another search or filter.')}`;
  }
  // one card on the catalog page: which subaccount, connection and environment each group of exercises uses
  function landscape() {
    const row = (what, where, made) => `<tr><td>${what}</td><td>${where}</td><td>${made}</td></tr>`;
    return `<details class="card pr-land" open><summary><b>Your practice landscape</b> <span class="small muted">the same names in every exercise, so later exercises find what earlier ones made</span></summary>
      <table class="pr-ltab"><thead><tr><th>Exercises</th><th>Work in</th><th>Made where</th></tr></thead><tbody>
      ${row('Setup of AI Core, AI Launchpad and the generative AI hub', `Global account ${esc(L.ga)} › subaccount ${m(L.genai)} (${esc(L.region)}): SAP AI Core ${m('extended')} instance ${m(L.aicoreInst)}, key ${m(L.aicoreKey)}, SAP AI Launchpad ${m('standard')}`, `You create ${m(L.genai)} in the first setup exercise; the other setup exercises reuse it`)}
      ${row('Prompting, orchestration, evaluation, classic ML Ops', `AI Launchpad connection ${m(L.conn)}, resource group ${m(L.rg)}; grounding exercises: resource group ${m(L.rgG)}`, `${m(L.conn)} comes from the setup exercises (or use the seeded ${m(L.connSeed)}); ${m(L.rgG)} in the first grounding exercise`)}
      ${row('SAP HANA Cloud and Business Application Studio', `Subaccount ${m(L.aidev)}: HANA instance ${m('hana-genai')} (user ${m('DBADMIN')}), your BAS dev space`, 'Seeded in MyBTP')}
      ${row('SAP Document AI', `Subaccount ${m(L.docai)}: instance ${m(L.daiInst)} (${m('free')}), key ${m(L.daiKey)}, basic UI subscription; the workspace exercise uses ${m(L.aidev)} (${m('premium_edition')})`, `You create ${m(L.docai)} in the first Document AI exercise`)}
      ${row('Joule Studio, CodeJam, Joule challenges', `Subaccount ${m(L.build)}; deploy to the shared environment ${m(L.env)}, test in your Private environment; challenge skills and agents in the project ${m(L.jproj)}`, `${m(L.env)} in the first Joule Studio exercise (or CodeJam part 2)`)}
      ${row('CAP challenges and capstones', `Subaccount ${m(L.aidev)}: dev space ${m(L.devSpace)} with the projects ${m('service-desk')}, ${m('hr-assistant')}, ${m('robot-help')} and ${m('invoice-desk')}, Cloud Foundry space ${m(L.space)}`, 'The first challenge of a project makes it; if you skipped it, a link in the panel puts it there')}
      ${row('MCP gateway challenges and Capstone 4', `Subaccount ${m(L.build)}: SAP Integration Suite and Developer Hub, packages ${m('hr-agent-tools')} and ${m('service-desk-agents')}`, 'You create them in M1 and in Capstone 4')}
      ${row('Process Automation with Document AI', `Subaccount ${m(L.build)}: project ${m(L.spaproj)}, environment ${m('Public')}`, 'You create the project in the first exercise of the series')}
      </tbody></table><p class="small muted">Each exercise also shows its names in the panel under <b>All names for this exercise</b>.</p></details>`;
  }
  function home() {
    const all = PR.list(); const ready = all.filter(i => !i.planned); const done = ready.filter(i => PR.status(i.id) === 'done');
    const tuts = all.filter(i => i.kind === 'tutorial'); const nChal = all.length - tuts.length;
    const act = PR.P.active && PR.items[PR.P.active];
    const tiles = PR_AREAS.map(a => { const s = areaStats(a); return `<div class="pr-at" data-cb="${cb(() => go(`#/practice/area/${a.id}`))}"><ui5-icon name="${a.icon}"></ui5-icon><div class="pr-atn">${esc(a.t)}</div>
      <div class="small muted">${s.ready ? `${s.done} of ${s.ready} done` : 'Coming to MyBTP'} · ${plural(s.n, 'item')}</div>
      <ui5-progress-indicator value="${s.ready ? Math.round(s.done / s.ready * 100) : 0}" hide-value></ui5-progress-indicator></div>`; }).join('');
    return `<div class="pr-hero"><h1>Practice</h1><p>Every SAP tutorial for AI and Joule, done on the MyBTP screens. Start one and a panel on the right shows the steps; each step turns green when MyBTP sees it done. ${tuts.some(i => i.planned) ? `${tuts.filter(i => !i.planned).length} of ${tuts.length} tutorials work in MyBTP today; the others are listed with a link to SAP's page until their screens are built.` : `All ${tuts.length} tutorials work in MyBTP.`}${nChal ? ` There are also ${nChal} challenges: a goal and a "done when" test, with hints when you need them.` : ''}</p>
      <div class="pr-kpi"><div><b>${done.length}</b><span>done</span></div><div><b>${ready.length - done.length}</b><span>ready to do</span></div>${all.length > ready.length ? `<div><b>${all.length - ready.length}</b><span>coming</span></div>` : ''}
      <div class="pr-kpis">${window.PRS ? PRS.statusText() : ''} <a href="#/practice/sync">Sync and backup</a></div></div></div>
      ${act ? `<ui5-message-strip design="Information" hide-close-button>In progress: <b>${esc(act.title)}</b>. <a href="javascript:void 0" data-cb="${cb(() => PR.resume(act.id))}">Show the panel</a></ui5-message-strip>` : ''}
      ${landscape()}
      <h2 class="sect" id="paths">Learning Paths</h2><p class="small muted">${PR.PATHS.length} paths in the order to learn them. A tutorial can be in several paths; doing it once counts everywhere.</p><div class="pr-areas pr-paths">${pathTiles()}</div>
      <h2 class="sect">Skill Areas</h2><div class="pr-areas">${tiles}</div>
      <h2 class="sect">All Items</h2>${listView(null)}`;
  }
  function areaPage(a) {
    const s = areaStats(a);
    return `${crumbs([{ label: 'Practice', href: '#/practice' }, { label: a.t }])}${head(esc(a.t), '', `${esc(a.s)} · ${s.ready} of ${s.n} ready in MyBTP`)}${listView(a)}`;
  }
  function itemPage(it) {
    const r = PR.P.items[it.id]; const st = PR.status(it.id);
    const pathSel = it.paths ? `<div class="field"><ui5-label>Way to do it</ui5-label><ui5-select id="prPath">${Object.entries(it.paths).map(([k, p]) => `<ui5-option value="${k}" ${p.disabled ? 'disabled' : ''} ${(r && r.path === k) ? 'selected' : ''}>${esc(p.label)}${p.disabled ? ` (${esc(p.disabled)})` : ''}</ui5-option>`).join('')}</ui5-select></div>` : '';
    const steps = stepsOf(it, r);
    const startBtn = st === 'active' ? btn('Continue', () => { PR.resume(it.id); const i = steps.findIndex((s, n) => !r.done[n]); const s = steps[i]; if (s && typeof s.go === 'string') go(s.go); }, 'primary') + btn('Start Again', () => PR.start(it.id, ($('#prPath') || {}).value), 'ghost')
      : btn(st === 'done' ? 'Do It Again' : 'Start', () => PR.start(it.id, ($('#prPath') || {}).value), 'primary');
    return `${crumbs([{ label: 'Practice', href: '#/practice' }, { label: AREA(it.area).t, href: `#/practice/area/${it.area}` }, { label: it.title }])}
      ${head(esc(it.title), startBtn + (PR.SHOW && PR.SHOW[it.id] && !(PR.demo && PR.demo()) ? btn('Show Me', () => PR.showStart(it.id), 'ghost') : '') + (r ? btn('Reset', () => PR.reset(it.id), 'ghost') : ''), `${it.kind === 'tutorial' ? 'SAP tutorial' : 'Challenge'} · ${esc(AREA(it.area).t)}${it.mins ? ` · about ${it.mins} min` : ''}`)}
      <div class="grid2"><div class="card">
        ${it.kind === 'tutorial' ? `<p>${it.about || ''}</p><p><a href="${esc(it.url)}" target="_blank" rel="noopener">Open the tutorial on developers.sap.com</a> for the full text and pictures. The steps here are MyBTP's short form of it.</p>` : `<p><b>Goal.</b> ${it.goal}</p>${it.about ? `<p>${it.about}</p>` : ''}${it.book ? `<p>From your notes: <a href="${esc(it.book.url)}" target="_blank" rel="noopener">${esc(it.book.t)}</a>. Try it first; the panel has hints when you need them.</p>` : ''}${it.docs ? `<p>To read: ${it.docs.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.t)}</a>`).join(', ')}.${it.book ? '' : ' Try it first; the panel has hints when you need them.'}</p>` : ''}`}
        ${it.learn ? `<h3>You will learn</h3><ul>${it.learn.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
        ${it.intro ? `<ui5-message-strip design="Information" hide-close-button>${it.intro}</ui5-message-strip>` : ''}
        ${PR.useBox(it, true)}
        ${pathSel}</div>
      <div class="card"><h3 style="margin-top:0">Steps</h3><ol class="pr-list">${steps.map((s, i) => `<li class="${r && r.done[i] ? 'done' : ''}">${r && r.done[i] ? ICON_OK : ICON_TODO} ${esc(s.t)}</li>`).join('')}</ol></div></div>
      ${PR.guideHtml && it.kind === 'tutorial' ? PR.guideHtml(it, steps) : ''}`;
  }
  Products.practice = {
    title: 'Practice', shell: 'classic', homeHash: '#/practice',
    nav,
    page: ctx => {
      const [kind, id] = ctx.parts;
      if (kind === 'path') { const pa = PATHS.find(x => x.id === id); if (pa) return pathPage(pa); }
      if (kind === 'area') { const a = PR_AREAS.find(x => x.id === id); if (a) return areaPage(a); }
      if (kind === 'highlights' && PR.highlightsPage) return PR.highlightsPage();
      if (kind === 'item') { const it = PR.items[id]; if (it) return { html: itemPage(it), after: () => { PR.copyIcons(document.getElementById('app')); if (PR.guideAfter) PR.guideAfter(it); } }; return `${crumbs([{ label: 'Practice', href: '#/practice' }, { label: id }])}${illus('NoData', 'Not in MyBTP yet', 'This tutorial is planned. Read it on SAP\'s site meanwhile.', `<ui5-button data-cb="${cb(() => window.open(PR.url(id), '_blank', 'noopener'))}">Open SAP's Tutorial</ui5-button>`)}`; }
      if (kind === 'sync' && window.PRS) return PRS.page();
      return home();
    },
  };
})();
