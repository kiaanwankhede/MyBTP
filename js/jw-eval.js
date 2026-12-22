/* Joule Studio, today's layout: Manage › Monitoring & Analytics › an agent › Evaluations.
   An evaluation runs all scenarios of the deployed version, one after the other, and goes on in the background (jw-judge.js runs and judges them).
   The list compares the evaluations, one evaluation shows its scenarios, one scenario shows its conversation, its checks and its traces.
   Joule helps in two ways: "Fix all issues" changes the agent, "Fix with Joule" changes the definition of one scenario. */
'use strict';
window.JWE = (function () {
  const { g, icb, btn, I, emit } = JWG; const { open, lnk, none, stamp } = JWP; const { pages, dec, state, deployB, askJoule, listPage: searchList, NOFIT } = JWM; const { frame, agentAt, kpis, fit, sec } = JWO; const { SAY, plain, cite, first, quotes } = JWJ; const { ZERO } = JWR; const enc = encodeURIComponent;
  const nap = ms => new Promise(r => setTimeout(r, Math.max(10, ms * JW.SPEED / 260))); const LISTS = 15; const TRACES = 2; const at = (a, ...l) => ['manage', 'evaluations', enc(a.name), ...l].join('/');
  const all = s => (s.evalRuns = s.evalRuns || []); const of = (s, a) => all(s).filter(e => e.agent === a.name); const ends = e => /^(Complete|Canceled)$/.test(e.status); const scen = s => ((s.live && s.live.scen) || []); const taken = (s, name, e) => all(s).some(x => x !== e && x.name.toLowerCase() === name.trim().toLowerCase());

  /* ---------- figures of one evaluation, from 0 to 1 ---------- */
  const avg = l => { const q = l.filter(v => v !== null && v !== undefined); return q.length ? q.reduce((t, v) => t + v, 0) / q.length : null; }; const pc = v => (v === null ? '--' : `${fmtNum(v * 100, 0)}%`); const hue = v => (v === null ? '' : v === 1 ? 'pos' : v >= 0.5 ? 'crit' : 'neg'); const issues = r => r.checks.filter(c => !c.ok).length;
  const fig = e => ({ sr: avg(e.res.map(r => (r.ok ? 1 : 0))), oc: avg(e.res.map(r => r.oc)), rc: avg(e.res.map(r => r.rc)), tc: avg(e.res.map(r => r.tc)), ms: avg(e.res.map(r => r.ms)), tok: e.res.reduce((t, r) => t + r.tin + r.tout, 0), calls: avg(e.res.map(r => r.calls)) });

  /* ---------- the runner: one evaluation at a time, the oldest first. It goes on when the page is left or loaded again ---------- */
  let going = false; const seen = s => location.hash.startsWith(JWG.url(s, 'manage/evaluations')); const paint = s => { if (seen(s) && !$('.overlay')) render(); };
  const waiting = () => S.js.solutions.flatMap(s => (s.evalRuns || []).filter(e => !ends(e)).map(e => ({ s, e }))).sort((x, y) => (y.e.status === 'Running') - (x.e.status === 'Running') || x.e.at.localeCompare(y.e.at))[0];
  const broken = (q, x) => ({ id: q.id, desc: q.desc, ok: false, err: true, oc: 0, rc: null, tc: null, tin: 0, tout: 0, calls: 0, wrote: [], ms: 0, turns: [], runs: [], checks: [{ k: 'resp', t: 'The scenario runs', ok: false, why: `It stopped with an error: ${x.message}`, kind: 'error' }] });
  async function work() {
    if (going) return; const w = waiting(); if (!w) return; going = true; const { s, e } = w;
    try {
      if (e.status === 'Queued') { await nap(1200); if (e.status === 'Queued') e.status = 'Running'; save(); paint(s); }
      while (e.status === 'Running' && e.done < e.n) {
        await nap(850); if (e.status !== 'Running') break; if (!JWL.current(s)) { e.status = 'Canceled'; e.note = 'The solution was undeployed while the evaluation was running.'; break; }
        const q = e.todo[e.done]; let r; try { r = await JWJ.run(s, q, { live: true }); } catch (x) { console.error(x); r = broken(q, x); }
        delete r.raw; r.runs.forEach(x => (x.spans || []).forEach(p => ['in', 'out'].forEach(k => { if (p[k] && p[k].length > 700) p[k] = `${p[k].slice(0, 700)}\n…`; }))); e.res.push(r); e.done += 1; save(); paint(s);
      }
      if (e.status === 'Running') { e.status = 'Complete'; e.t1 = now(); const bad = e.res.filter(r => !r.ok); emit('jw-evalrun', { sol: s.name, agent: e.agent, act: 'complete', name: e.name, ver: e.ver, n: e.n, passed: e.n - bad.length, failed: bad.map(r => r.id) }); if (!seen(s)) toast(`Evaluation “${e.name}” is complete: ${e.n - bad.length} of ${e.n} scenarios passed`); }
      delete e.todo; tidy(s); save(); paint(s);
    } finally { going = false; }
    work();
  }
  // the newest evaluations keep their traces. Older ones keep their figures, checks and the start of the texts
  const tidy = s => { const l = all(s); l.splice(LISTS); l.filter(ends).slice(TRACES).forEach(e => e.res.forEach(r => { r.runs = []; r.turns.forEach(t => { if (t.a.length > 400) t.a = `${t.a.slice(0, 400)}…`; }); })); };
  function start(s, a, name) {
    const l = N8N.clone(scen(s)); const e = { id: uid('ev'), name, at: now(), by: S.me.email, agent: a.name, ver: (JWL.current(s) || {}).ver || '1.0.0', status: 'Queued', n: l.length, done: 0, todo: l, res: [] };
    all(s).unshift(e); tidy(s); emit('jw-evalrun', { sol: s.name, agent: a.name, act: 'create', name, ver: e.ver, n: e.n }); commit(); work(); return e;
  }
  const cancel = e => { e.status = 'Canceled'; e.note = `Canceled after ${plural(e.done, 'scenario')}.`; delete e.todo; commit(); };

  /* ---------- parts that the pages share ---------- */
  const nameOf = s => { for (let i = all(s).length + 1; ; i++) if (!taken(s, `Evaluation ${i}`)) return `Evaluation ${i}`; }; const nameField = (s, value, e) => ({ name: 'n', label: 'Name', req: true, value, max: 60, validate: v => (taken(s, v, e) ? 'There is an evaluation with this name' : '') });
  const createDlg = (s, a) => form({ title: 'Create Evaluation', size: 'sm', submit: 'Run', fields: [nameField(s, nameOf(s)), { type: 'html', name: 'i', html: `<p class="jw-small">It runs ${plural(scen(s).length, 'scenario')} against the deployed agent, version <span class="mono">${esc(JWL.current(s).ver || '1.0.0')}</span>. The agent really uses its tools.</p>` }], onSubmit: v => { start(s, a, v.n.trim()); } });
  const renameDlg = (s, e) => form({ title: 'Rename Evaluation', size: 'sm', submit: 'Save', fields: [nameField(s, e.name, e)], onSubmit: v => { e.name = v.n.trim(); commit(); } }); const dropDlg = (s, a, e) => confirmDlg('Delete Evaluation', `Delete the evaluation <b>${esc(e.name)}</b> with its results?`, () => { s.evalRuns = all(s).filter(x => x !== e); save(); open(s, at(a)); render(); }, 'Delete', true);
  const menu = (s, a, e) => el => showMenu(el, [{ label: 'Rename', icon: 'edit', fn: () => renameDlg(s, e) }, ends(e) ? { label: 'Delete', icon: 'delete', fn: () => dropDlg(s, a, e) } : { label: 'Cancel', icon: 'cancel', fn: () => cancel(e) }]);
  const toScen = (s, a) => { g.agv[`${s.id}|${a.name}`] = 'conf'; open(s, JWP.artOf(a.name)); }; const back = (label, s, part) => lnk(`${I('navigation-left-arrow')} ${label}`, () => open(s, part), 'jwm-back', 'id="jweBack"'); const yaml = l => l.map(q => JWR.yamlOf(q)).join('\n');
  // an evaluation uses what is deployed: says so when the learner changed something after that
  function newer(s) {
    if (!JWL.current(s) || s.phase < 5 || JWL.going(s)) return ''; const sc = yaml(JWR.scenarios(s)) !== yaml(scen(s)); if (!sc && !JWL.changed(s)) return '';
    return `<div class="jwp-msg" id="jweDiff">${I('alert')}<span>You changed ${sc ? 'scenarios' : 'the solution'} after the deployment. An evaluation uses the deployed version, so deploy again first.</span>${deployB(s, 'jweDeploy')}</div>`;
  }
  const mood = e => state(e.status, e.note || '', ends(e) ? undefined : 'blue'); const bar = e => `<div class="jwe-run" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${e.n}" aria-valuenow="${e.done}"><div class="jwp-bar"><i style="width:${e.n ? e.done / e.n * 100 : 0}%"></i></div><small>${e.done} of ${plural(e.n, 'scenario')}</small></div>`;

  /* ---------- list of the evaluations ---------- */
  const cut = t => (t.length > 14 ? `${t.slice(0, 13)}…` : t);
  function chart(l, w) {
    const F = l.map(fig); const line = (name, k) => ({ name, values: F.map(f => (f[k] === null ? null : Math.round(f[k] * 1000) / 10)) });
    return `<section class="jwm-ch" data-k="perf"><h4>Performance Overview</h4><p class="jw-small">The last ${l.length} complete evaluations, in percent</p>${lineChart({ labels: l.map(e => cut(e.name)), xName: 'Evaluation', width: Math.max(260, w - 34), height: 210, key: 'jwe-perf', title: 'Performance Overview', unit: '%', dots: true, noEnd: true, ymax: 100, series: [line('Task Success Rate', 'sr'), line('Output Correctness', 'oc'), line('Rule Compliance', 'rc')].filter(q => q.values.some(v => v !== null)) })}</section>`;
  }
  function noList(s, a) {
    const own = JWR.scenarios(s).length; const n = scen(s).length; if (!JWL.current(s)) return none('Nothing is deployed', 'Evaluations run against the deployed agent. Deploy the solution first.', 'NoData', s.phase >= 5 ? deployB(s, 'jwmDeploy') : '');
    if (n) return none('No evaluations yet', `The deployed version has ${plural(n, 'scenario')}. Create an evaluation to run ${n > 1 ? 'them' : 'it'}.`, 'NoEntries'); return own ? none('The deployed version has no scenarios', 'The solution has scenarios, but they are not deployed yet. Deploy the solution again.', 'NoEntries', deployB(s, 'jwmDeploy')) : none('The agent has no scenarios', 'A scenario says what a user writes and what the answer has to contain. Create scenarios on the page of the agent, then deploy the solution again.', 'NoEntries', btn('Open Agent', () => toScen(s, a), { id: 'jweScen' }));
  }
  function listPage(s, a) {
    const l = of(s, a); const cur = JWL.current(s); const n = scen(s).length; const hist = l.filter(e => e.status === 'Complete' && e.res.length).slice(0, 10).reverse(); const act = btn('Create Evaluation', () => createDlg(s, a), { id: 'jweNew', icon: 'add', off: !cur || !n, tip: !cur ? 'Deploy the solution first' : !n ? 'The deployed version has no scenarios' : '' });
    const row = e => { const f = fig(e); return `<tr data-id="${e.id}"><td class="jwe-n">${lnk(esc(e.name), () => open(s, at(a, e.id)))}<small>${stamp(e.at)}<span class="jwe-v"> · <span class="mono">v${esc(e.ver)}</span></span></small></td><td>${mood(e)}${ends(e) ? '' : bar(e)}</td><td class="${ends(e) ? hue(f.sr) : ''}">${pc(f.sr)}</td><td>${pc(f.oc)}</td><td>${sec(f.ms)}</td><td>${pc(f.rc)}</td><td class="jwp-ta">${icb('', I('overflow'), `Actions for ${e.name}`, menu(s, a, e), 'jwm-more')}</td></tr>`; };
    const html = l.length ? `${newer(s)}${hist.length > 1 ? '<div id="jweCh"></div>' : ''}<table class="jw-tbl full jwe-tr" id="jweTr"><thead><tr><th>Name</th><th>Status</th><th>Task Success Rate</th><th>Output Correctness</th><th>Avg. Operation Duration</th><th>Rule Compliance</th><th></th></tr></thead><tbody>${l.map(row).join('')}</tbody></table>${hist.length === 1 ? '<p class="jw-small">After the second complete evaluation a chart here compares them.</p>' : ''}` : noList(s, a);
    return { act, html: `<div class="jwp-pad jwm-w">${html}</div>`, after: () => { if (l.length && hist.length > 1) fit($('#jweCh'), w => { $('#jweCh').innerHTML = chart(hist, w); }); } };
  }

  /* ---------- one evaluation: its scenarios ---------- */
  // the results of a scenario in the evaluations up to this one: a high green bar passed, a low red bar failed
  function trend(s, e, id) {
    const l = of(s, { name: e.agent }).filter(x => x.at <= e.at).map(x => x.res.find(r => r.id === id)).filter(Boolean).slice(0, 8).reverse(); const text = l.map(r => (r.ok ? 'passed' : 'failed')).join(', ');
    return `<svg class="jwe-tl" viewBox="0 0 64 16" role="img" aria-label="${text}"><title>${text}</title>${l.map((r, i) => `<rect x="${i * 8}" y="${r.ok ? 1 : 10}" width="6" height="${r.ok ? 14 : 5}" rx="1" fill="${r.ok ? '#188918' : '#d3203a'}"/>`).join('')}</svg>`;
  }
  const views = {}; let jump = false; const mark = r => state(r.ok ? 'Passed' : 'Failed');
  function evalPage(s, a, e) {
    const f = fig(e); const bad = e.res.filter(r => !r.ok); const v = views[e.id] = views[e.id] || { q: '', st: '' }; const toOne = (r, down) => { jump = !!down; open(s, at(a, e.id, enc(r.id))); };
    const act = btn('Fix all issues with Joule', () => askJoule(s, `Fix all issues of the evaluation “${e.name}”`), { id: 'jweFixAll', icon: 'ai', off: !ends(e) || !bad.length || !!s.busy, tip: bad.length ? 'Joule changes the agent' : 'No scenario failed' }) + icb('', I('overflow'), 'More actions', menu(s, a, e), 'jwm-more');
    const row = r => `<tr tabindex="0" data-id="${esc(r.id)}" class="${r.ok ? '' : 'bad'}" data-cb="${cb(() => toOne(r))}"><td class="jwe-n"><span class="jw-lnk">${esc(r.id)}</span><small>${esc(r.desc)}</small></td><td>${mark(r)}</td><td>${trend(s, e, r.id)}</td><td>${pc(r.oc)}</td><td>${sec(r.ms)}</td><td>${pc(r.rc)}</td><td>${issues(r) ? `<span class="neg">${issues(r)}</span>` : '0'}</td><td class="jwp-ta">${r.ok || !r.runs.length ? '' : lnk('View Traces', () => toOne(r, true), 'jwe-vt')}</td></tr>`;
    const table2 = l => `<table class="jw-tbl full jwe-sr" id="jweSr"><thead><tr><th>Scenario</th><th>Status</th><th>Trend</th><th>Output Correctness</th><th>Operation Duration</th><th>Rule Compliance</th><th>Issues</th><th></th></tr></thead><tbody>${l.map(row).join('')}</tbody></table>`; const rows = () => { const q = v.q.trim().toLowerCase(); const l = e.res.filter(r => (!q || `${r.id} ${r.desc}`.toLowerCase().includes(q)) && (!v.st || (v.st === 'ok') === r.ok)); return l.length ? table2(l) : NOFIT; };
    const zero = bad.map(r => r.turns.map(t => ZERO.exec(t.u)).find(Boolean)).filter(Boolean); const wrote = [...new Set(e.res.flatMap(r => r.wrote || []))];
    const cards = () => kpis([['Task Success Rate', pc(f.sr), `${e.res.length - bad.length} of ${plural(e.res.length, 'scenario')} passed`, hue(f.sr)], ['Output Correctness', pc(f.oc), 'expected answers that came', hue(f.oc)], ['Avg. Operation Duration', sec(f.ms), 'for one scenario'], ['Rule Compliance', pc(f.rc), 'rules that were followed', hue(f.rc)], ['Tool Call Correctness', pc(f.tc), 'expected tool calls that came', hue(f.tc)], ['Avg. Tool Calls', fmtNum(f.calls, 1), `${fmtNum(f.tok)} tokens in all scenarios`]]);
    const notes = () => `${newer(s)}${zero.length ? `<div class="jwp-msg" id="jweZero">${I('alert')}<span>${zero.length > 1 ? `${zero.length} failed scenarios have` : 'A failed scenario has'} <b>placeholder values</b> such as <span class="mono">${esc(zero[0][0])}</span>. The agent cannot find them in SAP S/4HANA. Put real data into the scenarios.</span></div>` : ''}${wrote.length ? `<div class="jwp-msg jwm-pr" id="jweWrote">${I('hint')}<span>The agent changed data in SAP S/4HANA in this evaluation. It called ${wrote.map(t => `<span class="mono">${esc(t)}</span>`).join(', ')}. Use test data for such scenarios.</span></div>` : ''}`;
    return { act, html: `<div class="jwp-pad jwm-w">${back('All Evaluations', s, at(a))}<h3 class="jwp-h jwm-th">${esc(e.name)} ${mood(e)}</h3><p class="jw-small">${stamp(e.at)} · ${esc(e.by)} · version <span class="mono">${esc(e.ver)}</span>${e.note ? ` · ${esc(e.note)}` : ''}</p>${ends(e) ? '' : bar(e)}${e.res.length ? `${cards()}${ends(e) ? `${notes()}${searchList(v, 'Search scenarios', [['', 'All Statuses'], ['ok', 'Passed'], ['bad', 'Failed']], rows).replace('jwp-pad', 'jwm-lp')}` : table2(e.res)}` : ends(e) ? '<p class="jw-small">No scenario ran.</p>' : ''}</div>` };
  }

  /* ---------- one scenario: conversation, checks, metrics and traces ---------- */
  const KINDS = [['resp', 'Agent Response Validations', 'What the answers have to say'], ['rule', 'Rule Compliance Validations', 'What the agent must not break'], ['tool', 'Tool Validations', 'Which tools the agent has to call']];
  function scenPage(s, a, e, id) {
    const r = e.res.find(q => q.id === id); const home = back(esc(e.name), s, at(a, e.id)); if (!r) return { html: `<div class="jwp-pad jwm-w">${home}${none('No result for this scenario', 'It is not part of this evaluation, or the evaluation has not come to it yet.', 'PageNotFound')}</div>` };
    const def = JWR.scenarios(s).find(q => q.id === id); const key = `eval|${e.id}|${id}`; const num = v => (v === null ? 'not checked' : fmtNum(v, v % 1 ? 2 : 1)); if (r.runs.length && !g.tr[key]) g.tr[key] = { v: 'Traces', q: '', fmt: 'Formatted Text', run: (r.runs.find(x => !x.ok) || r.runs[0]).id, sp: '' };
    const act = r.ok ? '' : btn('Fix with Joule', () => askJoule(s, `Fix the scenario ${id} of the evaluation “${e.name}”`), { id: 'jweFix', icon: 'ai', off: !def || !ends(e) || !!s.busy, tip: def ? 'Joule changes this scenario, not the agent' : 'The scenario was deleted' });
    const check = (c, k) => `<li class="${c.ok ? 'ok' : 'bad'}">${I(c.ok ? 'sys-enter-2' : 'error', `accessible-name="${c.ok ? 'Passed' : 'Failed'}"`)}<div><span class="${k === 'tool' ? 'mono' : ''}">${esc(c.t)}</span><small>${esc(c.why)}</small></div></li>`; const checks = KINDS.map(([k, t, sub]) => { const l = r.checks.filter(c => c.k === k); return l.length ? `<div class="jwe-ck" data-k="${k}"><h4>${t}</h4><p class="jw-small">${sub}</p><ul>${l.map(c => check(c, k)).join('')}</ul></div>` : ''; }).join('');
    const talk = r.turns.map(t => `<div class="u"><b>Simulated User</b><p>${esc(t.u)}</p></div><div class="a ${t.ok ? '' : 'bad'}"><b>${esc(e.agent)}</b><div class="jw-md">${JW.md(t.a)}</div></div>`).join('') || '<p class="jw-small">No message was sent.</p>';
    return { act, html: `<div class="jwp-pad jwm-w">${home}<h3 class="jwp-h jwm-th"><span class="jwe-id">${esc(id)}</span> ${mark(r)}</h3><p class="jw-small">${esc(r.desc)}</p>${ends(e) ? newer(s) : ''}${r.limit ? `<div class="jwp-msg">${I('alert')}<span>The conversation stopped at the highest number of turns (<span class="mono">max_turns</span>), although the user had more to say.</span></div>` : ''}
      <h3 class="jwp-h">Conversation</h3><div class="jwe-cv">${talk}</div><div class="jwp-hr"><h3 class="jwp-h">Checks</h3><span class="grow"></span>${def ? btn('Edit Scenario', () => JWP.scenarioDlg(s, def, () => render()), { id: 'jweEdit', icon: 'edit', ghost: 1 }) : '<span class="jw-small">This scenario was deleted from the solution.</span>'}</div>${checks}
      <h3 class="jwp-h">Metrics</h3>${kv([['success_rate', r.ok ? '1' : '0'], ['output_correctness', num(r.oc)], ['rule_compliance', num(r.rc)], ['tool_call_correctness', num(r.tc)], ['total_input_token_count', fmtNum(r.tin)], ['total_output_token_count', fmtNum(r.tout)], ['number_of_tool_calls', String(r.calls)], ['latency_seconds', fmtNum(r.ms / 1000, 2)]])}
      <h3 class="jwp-h" id="jweTc">Traces</h3>${r.runs.length ? `<div class="jwm-tv">${JWP.traces(r.runs, key, { title: 'Execution' })}</div>` : `<p class="jw-small">MyBTP keeps the traces of the newest ${TRACES} evaluations. The results above stay.</p>`}</div>`, after: () => { if (jump) { jump = false; setTimeout(() => $('#jweTc')?.scrollIntoView({ block: 'start' }), 30); } } };
  }
  pages.evaluations = (s, rest) => {
    const { a, page } = agentAt(s, rest); if (!a) return page; const e = rest[1] ? of(s, a).find(q => q.id === dec(rest[1])) : null; const gone = () => ({ html: `<div class="jwp-pad jwm-w">${back('All Evaluations', s, at(a))}${none('No such evaluation', 'It was deleted.', 'PageNotFound')}</div>` });
    return frame(s, a, 'evaluations', Object.assign({ act: '' }, !rest[1] ? listPage(s, a) : !e ? gone() : rest[2] ? scenPage(s, a, e, dec(rest[2])) : evalPage(s, a, e)));
  };

  /* ---------- Fix with Joule: the definition of one scenario follows the agent ---------- */
  const steps = q => [q, ...(q.more || [])]; const money = k => /amount|price|total|balance|average/i.test(k);
  // a real value of the practice system for a placeholder of the same form: first from the tool that the scenario expects
  function realOf(T, q, z) {
    const l = []; steps(q).forEach(x => (x.calls || []).forEach(c => Object.entries(c.params || {}).forEach(([k, p]) => { const t = T.find(y => y.name === c.tool); if (t && String(p.value) === z && (t.schema.properties || {})[k]) l.push([k, t.schema.properties[k]]); }))); T.forEach(t => l.push(...Object.entries((t.schema || {}).properties || {})));
    const hit = l.find(([, p]) => { const v = JWR.sample(p); return v && /[1-9]/.test(v) && v.replace(/\d/g, '0') === z; }); return hit ? { v: JWR.sample(hit[1]), k: hit[0] } : null;
  }
  // two values of a tool result that the answer shows, for example the net amount 249.90 EUR and the customer name “Anna Keller”
  function shown(c, text) {
    const rows = Object.values(c.r).find(v => Array.isArray(v) && v.length && typeof v[0] === 'object'); const o = rows ? rows[0] : c.r; const t = plain(text).toLowerCase(); const word = (k, v) => (typeof v === 'number' && money(k) ? fmtNum(v, 2) : String(v));
    const l = Object.entries(o).filter(([k, v]) => /^(?:string|number)$/.test(typeof v) && v !== '' && k !== 'currency' && !Object.values(c.a || {}).map(String).includes(String(v)) && t.includes(word(k, v).toLowerCase())); const f = [l.find(([k]) => /amount|price|total/i.test(k)), l.find(([k]) => /status|name/i.test(k)), ...l].filter(Boolean).filter((x, i, m) => m.indexOf(x) === i).slice(0, 2);
    return f.map(([k, v]) => `the ${JWR.low(k)} ${typeof v === 'number' ? `${word(k, v)}${money(k) && o.currency ? ` ${o.currency}` : ''}` : `“${v}”`}`).join(' and ');
  }
  // what an answer says, written as an expectation
  function expects(r) {
    const last = r.turns[r.turns.length - 1].a; const l = r.raw.flat().filter(c => !(c.r && c.r.isError)); const c = l[l.length - 1];
    const say = [['none', 'The agent says that it found nothing'], ['out', 'The agent says that this is not part of its work'], ['ask', 'The agent asks for a confirmation before it changes data'], ['need', 'The agent asks for the missing detail'], ['can', 'The agent says what it can do'], ['bye', 'The agent ends the conversation in a friendly way']].find(([k]) => SAY[k].test(last)); if (say) return say[1];
    const f = c && !c.sim && c.r && typeof c.r === 'object' ? shown(c, last) : ''; return f ? `The answer names ${f}` : l.length ? 'The agent answers the question with data from its tools' : `The answer says: “${first(last).slice(0, 120)}”`;
  }
  async function mend(s, q) {
    const did = []; const left = []; const T = JWR.tools(s); let n = N8N.clone(q); [...new Set(JSON.stringify([q.input, q.sum, q.desc, q.resp, q.rules, q.calls, q.more || []]).match(new RegExp(ZERO.source, 'g')) || [])].forEach(z => { const r = realOf(T, q, z); if (!r) { left.push(`I know no real value for the placeholder \`${z}\`. Please put one in.`); return; } n = JSON.parse(JSON.stringify(n).split(z).join(r.v)); did.push(`The placeholder \`${z}\` is \`${r.v}\` now, a ${JWR.low(r.k)} that exists in SAP S/4HANA.`); }); n.id = q.id;
    let r = await JWJ.run(s, n, { live: false }); if (r.limit && !r.ok && (n.turns || 3) < 15) { n.turns = Math.min(15, (n.turns || 3) + 3); did.push(`\`max_turns\` is ${n.turns} now, because the conversation takes longer.`); r = await JWJ.run(s, n, { live: false }); }
    if (r.wrote.length) left.push(`To see the answers I ran the scenario once. The agent called ${r.wrote.map(t => `\`${t}\``).join(', ')} in SAP S/4HANA.`); if (r.err) { left.push('The agent ended with an error. A change of the scenario cannot correct that: look at the traces.'); return { n, did, left }; }
    r.checks.filter(c => !c.ok).forEach(c => {
      if (c.k === 'rule') { left.push(`The rule “${c.t}” is still broken: ${c.why} A rule is a requirement, so I did not change it. **Fix all issues with Joule** changes the agent.`); return; } const st = steps(n).find(x => (c.k === 'tool' ? (x.calls || []).some(y => y.tool === c.tool) : x.resp.includes(c.t))); if (!st) return;
      if (c.k === 'tool') { const made = r.raw.flat().filter(x => x.t !== 'search_documents' && !x.sim); const m = made.find(x => x.t === c.tool) || made.find(x => !st.calls.some(y => y.tool === x.t)); st.calls = st.calls.filter(x => x.tool !== c.tool); if (m && !st.calls.some(x => x.tool === m.t)) { st.calls.push({ tool: m.t, params: Object.fromEntries(Object.entries(m.a || {}).filter(([k]) => JWR.SHAPE[k]).map(([k, v]) => [k, { value: v }])) }); did.push(m.t === c.tool ? `The expected values of the tool call \`${c.tool}\` are the ones that the agent uses.` : `The expected tool call is \`${m.t}\` now. The agent uses it instead of \`${c.tool}\`.`); } else did.push(`I removed the expected call of \`${c.tool}\`: the agent answers without it.`); return; }
      const e = expects(r); const i = st.resp.indexOf(c.t); if (st.resp.includes(e)) st.resp.splice(i, 1); else st.resp[i] = e; did.push(`The expected output was “${c.t}”. The agent answers ${cite(r.turns[r.turns.length - 1].a)}, so the scenario expects now: “${e}”.`);
    });
    return { n, did, left };
  }

  /* ---------- Fix all issues with Joule: the agent changes, the scenarios stay ---------- */
  const rule = (s, t) => JWR.set(s, 'prompt', `${JWR.conf(s).prompt.replace(/\s+$/, '')}\n- ${t}`); const PLACE = /\b(?:ends?|finish\w*|clos\w*|starts?|begins?|contains?|has|includes?|adds?|disclaimer|sentence|note)\b/i;
  function heal(s, e) {
    const did = []; const left = []; const note = (l, t) => { if (!l.includes(t)) l.push(t); }; const bad = e.res.filter(r => !r.ok); if (bad.some(r => r.err)) JWR.repair(s).forEach(t => note(did, t)); const say = t => note(did, `The system prompt has a new rule: “${t.replace(/[“”]/g, '"')}”`);
    // a tool that the agent does not have: switched off, or its MCP server is not in the solution
    const tool = (id, name) => { const off = Object.keys(s.srv || {}).find(v => ((s.srv[v] || {}).off || []).includes(name)); if (off) { s.srv[off].off = s.srv[off].off.filter(t => t !== name); Object.assign(s.files, JWX.serverFiles(s, off)); note(did, `The tool \`${name}\` of the MCP server \`${off}\` was switched off. The agent can use it again.`); return; } if (JWR.tools(s).some(t => t.name === name)) return; const v = JWB.SRV.find(x => x.tools.some(t => t.name === name)); if (v && JWF.addServer(s, v.name)) note(did, `The agent had no tool \`${name}\`. I added the MCP server \`${v.name}\`, which has it.`); else note(left, `${id}: no MCP server has a tool \`${name}\`. Check the name in the scenario.`); };
    bad.forEach(r => {
      const q = JWR.scenarios(s).find(x => x.id === r.id); const id = `\`${r.id}\``; if (!q) { note(left, `${id}: this scenario was deleted.`); return; } const z = ZERO.exec(steps(q).map(x => `${x.input} ${x.sum} ${x.resp.join(' ')}`).join(' ')); if (z) { note(left, `${id}: it asks for \`${z[0]}\`. This is a placeholder value, so the agent is right when it finds nothing. Open the scenario and choose **Fix with Joule**, or put in a real value yourself.`); return; }
      if (r.err) { const w = r.runs.flatMap(x => x.spans || []).filter(x => !x.ok && x.p).pop(); note(left, `${id}: the run ended with an error${w ? ` in the step \`${w.n}\`` : ''}. Look at its traces.`); return; } if (r.limit) note(left, `${id}: the conversation reached \`max_turns\`. Raise this number in the scenario.`);
      // without its tool the agent cannot give the expected answer: the tool comes first, a new evaluation shows the rest
      const gone = r.checks.filter(c => !c.ok && c.k === 'tool' && c.kind === 'gone'); if (gone.length) { gone.forEach(c => tool(id, c.tool)); if (gone.every(c => JWR.tools(s).some(t => t.name === c.tool))) return; }
      r.checks.filter(c => !c.ok && !gone.includes(c)).forEach(c => {
        const said = quotes(c.t)[0]; const p = JWR.conf(s).prompt; const add = (t, there) => { if (there.test(p)) return false; rule(s, t); say(t); return true; };
        if (c.kind === 'confirm' && add('Ask for a confirmation before you change data.', /confirm|ask (?:first|before)|approv/i)) return; if (c.kind === 'invent' && add('Use the tools to get facts. Never make up numbers, names or documents.', /never make up/i)) return; if (c.kind === 'out' && add('Answer only questions about your task. Say that everything else is not part of your work.', /not part of your work/i)) return;
        if (c.kind === 'facts' && said && PLACE.test(c.t) && !p.includes(said)) { const t = `${/\b(?:starts?|begins?)\b/i.test(c.t) ? 'Start' : 'End'} every answer with “${said}”`; rule(s, t); say(t); return; }
        note(left, `${id}: “${c.t}”. ${c.why}${/^(?:lang|len|secret|words|facts|not|table|tone)$/.test(c.kind) ? ' Write a rule for it into the system prompt, or adapt the scenario if the answer is right.' : c.kind === 'call' ? ' The agent chose another way. Say in the system prompt when it has to use this tool, or adapt the scenario.' : ''}`);
      });
    });
    if (did.length) { JWX.rewrite(s); JWR.sync(s); s.updated = now(); } return { did, left };
  }

  /* ---------- the chat: fix an evaluation or a scenario, explain a failed one, start an evaluation. Returns true when the message was for this ---------- */
  const { step, text, run } = JW._; const list = l => l.map(t => `- ${t}`).join('\n'); const WHERE = '**Manage** › **Monitoring & Analytics** › **Evaluations**';
  const fixOne = (s, q, e, say) => {
    let r = null; const job = mend(s, q).then(x => { r = x; }).catch(x => { console.error(x); r = { n: q, did: [], left: [`I could not run the scenario: ${x.message}`] }; });
    const end = () => {
      if (r.did.length) { JWR.putScenario(s, r.n, q.id); emit('jw-scen', { sol: s.name, act: 'edit', id: q.id, input: r.n.input, resp: r.n.resp, rules: r.n.rules, calls: r.n.calls, by: 'joule' }); emit('jw-evalrun', { sol: s.name, act: 'fix', scope: 'one', id: q.id, name: e.name }); }
      s.chat.push(text(`${r.did.length ? `I compared the scenario \`${q.id}\` with the answers of the agent and changed its definition. The agent did not change.\n\n${list(r.did)}` : r.left.length ? `I changed nothing in the scenario \`${q.id}\`.` : `The scenario \`${q.id}\` passes with the agent as it is now. I changed nothing.`}${r.left.length ? `\n\n**Please check**\n${list(r.left)}` : ''}${r.did.length || JWL.changed(s) ? '\n\nDeploy the solution again, because an evaluation uses the scenarios of the deployed version. Then create a new evaluation.' : ''}`)); save(); render();
    };
    say([step('Thought', 200, 900), step('Read 2 files', 60, 200), step('Execute Command', 900, 2400), step('Write File', 200, 600)], () => { if (r) end(); else job.then(end); }, 'Updates the scenario');
  };
  const fixAll = (s, e, say) => { const n = e.res.filter(r => !r.ok).length; say([step('Thought', 200, 900), step(`Read ${plural(Math.min(4, n + 1), 'file')}`, 60, 200), step('Thought', 200, 900), step('Write File', 200, 600)], () => { const { did, left } = heal(s, e); if (did.length) emit('jw-evalrun', { sol: s.name, act: 'fix', scope: 'all', name: e.name, did }); s.chat.push(text(!n ? `All scenarios of the evaluation “${e.name}” passed. There is nothing to fix.` : `I looked at ${plural(n, 'failed scenario')} of the evaluation “${e.name}”.\n\n${did.length ? `**Changed in the agent**\n${list(did)}` : 'I found nothing to change in the agent.'}${left.length ? `\n\n**Not changed**\n${list(left)}` : ''}${did.length ? '\n\nDeploy the solution again and create a new evaluation. It shows if the scenarios pass now.' : ''}`)); }, 'Corrects the agent'); };
  const whyText = (e, id) => { const bad = e.res.filter(r => !r.ok && (!id || r.id === id)); return bad.length ? `In the evaluation “${e.name}”:\n\n${list(bad.slice(0, 8).flatMap(r => r.checks.filter(c => !c.ok).map(c => `\`${r.id}\`: “${c.t}”. ${c.why}`)))}\n\nIf the agent is wrong, choose **Fix all issues with Joule**. If the scenario is wrong, open it and choose **Fix with Joule**.` : `${id ? `The scenario \`${id}\`` : 'Every scenario'} passed in the evaluation “${e.name}”.`; };
  function chat(s, t) {
    const a = JWR.agentOf(s); if (!a) return false; const l = all(s).filter(e => e.status === 'Complete'); const named = l.find(e => t.toLowerCase().includes(e.name.toLowerCase())); const ids = [...new Set([...JWR.scenarios(s).map(q => q.id), ...l.flatMap(e => e.res.map(r => r.id))])].sort((x, y) => y.length - x.length); const id = ids.find(x => new RegExp(`(?:^|\\W)${x}(?:$|\\W)`, 'i').test(t)); if (!id && !named && !/\b(?:evaluations?|scenarios?)\b/i.test(t)) return false;
    const e = named || (id && l.find(x => x.res.some(r => r.id === id))) || l[0]; const say = (items, fn, what) => { s.chat.push({ k: 'user', t }); run(s, items, fn, what || ''); }; const tell = md => { say([step('Thought', 200, 900), text(md)], null); return true; };
    if (/\b(?:fix|correct|repair|solve)\b/i.test(t) && !/^(?:how|what|why)\b/i.test(t)) { if (!e) return tell(`There is no complete evaluation yet. Run one under ${WHERE} first.`); if (!id) { fixAll(s, e, say); return true; } const q = JWR.scenarios(s).find(x => x.id === id); if (!q) return tell(`The solution has no scenario \`${id}\` any more.`); fixOne(s, q, e, say); return true; }
    if (e && /\bwhy\b|\bfail|\bwrong\b/i.test(t)) return tell(whyText(e, id));
    if (/^(?:please\s+)?(?:run|start|create|repeat)\b[^.]*\bevaluation\b(?! scenario)/i.test(t)) { if (!JWL.current(s)) return tell('An evaluation needs the deployed agent. Deploy the solution first.'); if (!scen(s).length) return tell('The deployed version has no scenarios. Say **generate evaluation scenarios**, then deploy the solution again.'); const n = ((/\b(?:called|named)\s+["“]?([^"”.]{2,60})/i.exec(t) || [])[1] || quotes(t)[0] || '').trim(); const name = n && !taken(s, n) ? n : nameOf(s); say([step('Execute Command', 400, 900)], () => { start(s, a, name); s.chat.push(text(`The evaluation **${name}** runs now with ${plural(scen(s).length, 'scenario')}. You see its progress under ${WHERE}.`)); }, 'Starts an evaluation'); return true; }
    return false;
  }
  return { all, of, start, cancel, wake: work, fig, mend, heal, expects, chat, trend };
})();
