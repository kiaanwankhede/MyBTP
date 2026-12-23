/* Practice challenges, track "Tabular AI" of the plan "SAP GenAI developer plan for MyBTP" (area 'tabular').
   T1: SAP-RPT-1.6 fills the missing G/L account of supplier invoices. The posted invoices are the context and the exam at the same
   time: a number that is a name, a column that gives the answer away, a limit for the confidence, a supplier that nobody knows.
   The files come from js/gl-data.js. Checks read the events 'rpt-predict' (js/rpt.js) with what GLD.judge says about them, and
   the result file in the dev space.
   Sources: SAP Help, Generative AI hub: SAP-RPT-1.6, example payloads, explainability; SAP tutorial
   ai-core-genaihub-sap-rpt-model-usage; reference of the library sap-ai-sdk-gen (gen_ai_hub.proxy.native.sap). */
'use strict';
(function () {
  if (!window.PR || !window.GLD || !window.RPT) return;
  const L = PR.L; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const py = t => `<pre class="pr-pre pr-code">${esc(t)}</pre>`; const list = (...a) => `<ol>${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const NOTES = 'https://kiaanwankhede.github.io/MyNotes/#'; const note = (t, id) => ({ t, url: NOTES + id }); const link = (fn, t) => `<a href="#" onclick="${fn};return false">${t}</a>`;
  const help = (slug, t) => ({ t: `SAP Help, ${t}`, url: `https://help.sap.com/docs/sap-ai-core/generative-ai/${slug}` }); const tut = (slug, t) => ({ t: `SAP tutorial, ${t}`, url: `https://developers.sap.com/tutorials/${slug}.html` });
  const LPH = p => '#/launchpad/' + p; const RG = L.rg; const CONN = (PR.USE_AREA.models || []).filter(r => r[0] === 'AI Launchpad connection');

  /* ---------- the dev space ---------- */
  const DIR = '/home/user/projects/gl-coding'; const HOME = DIR.replace('/home/user', '~'); const T = 'G/L Account'; const LEAK = 'Commitment Item';
  const F = { posted: 'invoices-posted.csv', open: 'invoices-open.csv' }; const OUT = 'gl-accounts.csv';
  const spOf = () => BAS.spOf(L.devSpace); const goD = () => { const sp = spOf(); return sp ? '#/bas/' + sp.id : '#/bas/manager'; }; const fileIn = f => { const sp = spOf(); return (sp && sp.fs && sp.fs[`${DIR}/${f}`]) || ''; };
  Object.entries(F).forEach(([kind, f]) => PR.CK.addSample(f, () => GLD.csv(kind))); const SM = f => link(`PY_SAMPLE('${f}')`, f);
  // writes files into the dev space; false when there is none yet
  const put = files => { const sp = spOf(); if (!sp) { toast(`Create the dev space ${L.devSpace} first`); return false; } BAS.ensureFs(sp); Object.entries(files).forEach(([p, t]) => BAS.fs.write(sp, p, t)); save(); if (BAS.refreshTree) BAS.refreshTree(sp); PR.forceDraw(); return true; };
  window.PR_T1_FILES = () => { if (put(Object.fromEntries(Object.entries(F).map(([kind, f]) => [`${DIR}/${f}`, GLD.csv(kind)])))) toast(`Two files are in ${HOME} of ${L.devSpace}`); };
  // the key of SAP AI Core in the form that SAP's Python library reads; without a key the instance of AI-Dev gets one
  window.PR_T_KEY = () => {
    let k = AIC.keys().find(z => z.key.name === L.aicoreKey) || AIC.keys()[0];
    if (!k) { const sa = S.subaccounts.find(s => s.id === 'sa-ai'); const i = sa.insts.find(z => z.svc === 'aicore'); (i.keys = i.keys || []).push({ name: L.aicoreKey, created: now(), json: Cockpit.keyJson('aicore', sa) }); k = AIC.keys()[0]; }
    if (put({ '/home/user/.aicore/config.json': JSON.stringify({ AICORE_AUTH_URL: k.j.url + '/oauth/token', AICORE_CLIENT_ID: k.j.clientid, AICORE_CLIENT_SECRET: k.j.clientsecret, AICORE_BASE_URL: k.j.serviceurls.AI_API_URL + '/v2', AICORE_RESOURCE_GROUP: RG }, null, 2) + '\n' })) toast(`The key ${k.key.name} is in ~/.aicore/config.json of ${L.devSpace}`);
  };

  /* ---------- what happened ---------- */
  const pct = v => `${(100 * v).toFixed(1)} %`; const running = (exec, f) => ((S.ai || {}).deployments || []).some(d => { const c = d.status === 'RUNNING' && d.rg === RG && ((S.ai || {}).configs || []).find(z => z.id === d.config); return !!c && c.executable === exec && f(c.params || {}); });
  const asks = (x, task) => x.evs('rpt-predict').filter(e => e.gl && e.targets.includes(`${T}:${task}`));
  // tests with posted invoices: enough of them, and none in the context at the same time
  const N = 300; const exams = (x, f) => asks(x, 'classification').filter(e => (e.gl.n.posted || 0) >= N && !e.gl.twice && f(e)); const share = e => (e.gl.ok.posted || 0) / e.gl.n.posted; const honest = x => exams(x, e => !e.gl.leak);
  // the newest test with posted invoices, in words; leak: must the column be in the request or not
  const lastExam = (x, leak) => {
    const e = asks(x, 'classification').filter(z => z.gl.n.posted).pop(); if (!e) return [[false, 'no posted invoice was asked for yet']]; const n = e.gl.n.posted, ok = e.gl.ok.posted || 0;
    const l = [[n >= N, `${n} posted invoices in your last test${n < N ? `: take at least ${N}` : ''}`]]; if (e.gl.twice) l.push([false, `${e.gl.twice} of them were in the context as well, together with their account`]);
    if (e.gl.leak !== leak) l.push([false, leak ? `the request had no column ${LEAK}: use all of them for now` : `the request still had the column ${LEAK}`]); l.push([e.gl.leak === leak && !e.gl.twice && share(e) >= (leak ? 0.95 : 0.82), `${ok} of ${n} accounts are right (${pct(ok / n)})`]);
    if (!ok && n) l.push([false, `accounts are texts such as 476100, not 476100.0`]); return l;
  };

  /* ===================== T1: SAP-RPT-1.6 fills the missing account ===================== */
  const MODEL = 'sap-rpt-1.6'; const GOAL = 0.95; const LIMITS = [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95]; const NEW_ACC = '446500';
  // [invoices, right ones] of a test from a confidence on
  const from = (e, lim) => String(e.gl.hist || '').split(',').filter(Boolean).reduce((s, t) => { const [c, r, w] = t.split(/[:/]/).map(Number); return c >= lim - 1e-9 ? [s[0] + r + w, s[1] + r] : s; }, [0, 0]); const keeps = (e, lim) => { const [n, ok] = from(e, lim); return n > 0 && Math.round(1000 * ok / n) >= 1000 * GOAL; };
  // the lowest limit from which on every limit keeps the promise
  const lowest = e => { let low = null; for (const t of [...LIMITS].reverse()) { if (!keeps(e, t)) break; low = t; } return low; };
  const top = () => { const c = GLD.table('posted')[T]; const n = {}; c.forEach(a => { n[a] = (n[a] || 0) + 1; }); const [acc, k] = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return { acc, k, n: c.length, all: Object.keys(n).length }; };
  // the result file against the open invoices
  function result() {
    const text = fileIn(OUT); if (!text) return null; const rows = AIC.os.csv(text).filter(r => r.some(v => v.trim())); const head = (rows.shift() || []).map(h => h.trim().toLowerCase()); const at = ['invoice', T.toLowerCase(), 'confidence', 'decision'].map(h => head.indexOf(h));
    if (at.some(i => i < 0)) return { lost: ['Invoice', T, 'Confidence', 'Decision'].filter((h, i) => at[i] < 0) }; const by = {}; rows.forEach(r => { by[parseInt(r[at[0]], 10)] = at.slice(1).map(i => String(r[i] || '').trim()); });
    const c = GLD.table('open'); const truth = GLD.truth('open'); const o = { n: c.Invoice.length, found: 0, odd: 0, post: 0, right: 0, news: 0, newPost: 0, lo: 1, hi: 0, blank: 0 };
    c.Invoice.forEach((id, i) => { const r = by[+id]; if (!r) return; o.found++; const [acc, conf, dec] = r; const post = /^post$/i.test(dec); const isNew = c.Supplier[i] === GLD.NEW; if (!/^\d{6}$/.test(acc)) o.odd++; if (!/^(post|check)$/i.test(dec)) o.blank++;
      if (isNew) { o.news++; if (post) o.newPost++; return; } if (post) { o.post++; if (acc === truth[id]) o.right++; o.lo = Math.min(o.lo, +conf); } else o.hi = Math.max(o.hi, +conf); });
    o.clear = o.post > 0 && o.hi < o.lo; o.ok = o.found === o.n && !o.odd && !o.blank && !o.newPost && o.clear && o.lo >= 0.5 && o.post >= 0.6 * o.n && o.right / o.post >= 0.93; return o;
  }
  const PY = {
    open: `%pip install --quiet sap-ai-sdk-gen pandas
import pandas as pd
from gen_ai_hub.proxy.native.sap import (
    PredictionConfig, RPTClient, RPTRequest, TargetColumn)

ID, GOAL, GAP = 'Invoice', '${T}', '[PREDICT]'
MODEL = '${MODEL}'
client = RPTClient()
posted = pd.read_csv('${F.posted}')
todo = pd.read_csv('${F.open}')
print(posted[GOAL].value_counts(normalize=True).head(3))`,
    quick: `rows = pd.concat([posted, todo])
rows[GOAL] = rows[GOAL].astype(object).fillna(GAP)
config = PredictionConfig(target_columns=[
    TargetColumn(name=GOAL, prediction_placeholder=GAP)])
body = RPTRequest(prediction_config=config, index_column=ID,
                  rows=rows.to_dict('records'))
answer = client.predict(body=body, model_name=MODEL)
for p in answer.predictions[:5]:
    print(p[ID], p[GOAL][0].prediction)`,
    test: `posted = pd.read_csv('${F.posted}', dtype=str)
todo = pd.read_csv('${F.open}', dtype=str)
asked = posted.sample(400, random_state=1)
context = posted.drop(asked.index)


def predict(context, asked, without=()):
    """The most likely account for each row of asked."""
    rows = pd.concat([context, asked.assign(**{GOAL: GAP})])
    rows = rows.drop(columns=list(without)).fillna('')
    config = PredictionConfig(target_columns=[TargetColumn(
        name=GOAL, prediction_placeholder=GAP,
        task_type='classification')])
    body = RPTRequest(prediction_config=config, index_column=ID,
                      rows=rows.to_dict('records'))
    answer = client.predict(body=body, model_name=MODEL)
    best = [(p[ID], p[GOAL][0].prediction, p[GOAL][0].confidence)
            for p in answer.predictions]
    return pd.DataFrame(best, columns=[ID, 'Suggested', 'Confidence'])


def measure(without=()):
    result = predict(context, asked, without).merge(asked, on=ID)
    result['Right'] = result['Suggested'] == result[GOAL]
    print(f"{result['Right'].mean():.1%} of {len(result)} are right")
    return result


everything = measure()`,
    why: `import requests

rows = pd.concat([context, asked.assign(**{GOAL: GAP})])
payload = {
    'prediction_config': {
        'target_columns': [{
            'name': GOAL, 'prediction_placeholder': GAP,
            'task_type': 'classification'}],
        'explanations': {'top_column_scores': 5}},
    'index_column': ID,
    'rows': rows.to_dict('records')}
hub = client.proxy_client
url = hub.select_deployment(model_name=MODEL).url + '/predict'
answer = requests.post(url, headers=hub.request_header, json=payload)
scores = answer.json()['explanations']['top_column_scores']
print(pd.DataFrame(scores).mean().sort_values(ascending=False))`,
    honest: `LEAK = ['${LEAK}']
honest = measure(LEAK)
for limit in [.5, .55, .6, .65, .7, .75, .8, .85, .9, .95]:
    alone = honest[honest['Confidence'] >= limit]
    print(f"{limit:.2f}: {len(alone) / len(honest):.0%} posted, "
          f"{alone['Right'].mean():.1%} right")`,
    fill: `LIMIT = 0.75  # your own limit
result = predict(posted, todo, LEAK).merge(
    todo[[ID, 'Supplier']], on=ID)
known = result['Supplier'].isin(posted['Supplier'])
sure = result['Confidence'] >= LIMIT
result['Decision'] = 'check'
result.loc[known & sure, 'Decision'] = 'post'
result = result.rename(columns={'Suggested': GOAL})
result[[ID, GOAL, 'Confidence', 'Decision']].to_csv(
    '${OUT}', index=False)
print(result['Decision'].value_counts())
print(result[~known])`,
    fresh: `new = todo[todo['Supplier'] == '${GLD.NEW}']
by_hand = new.head(2).assign(**{GOAL: '${NEW_ACC}'})
rest = new.iloc[2:]
print(predict(pd.concat([posted, by_hand]), rest, LEAK))`,
  };
  PR.chal('chal-tab-fill', { area: 'tabular', title: 'T1 · SAP-RPT-1.6 fills the missing account', level: 'Intermediate', mins: 75, book: note('SAP AI book: SAP RPT-1', 'sap-ai-tutorial-ai-core-genaihub-sap-rpt-model-usage'),
    docs: [help('sap-rpt-1-6', 'SAP-RPT-1.6'), help('explainability-92a0ffe903ef4554adb44849e979fad4', 'explainability'), tut('ai-core-genaihub-sap-rpt-model-usage', 'SAP RPT-1')], go: '#/bas/manager',
    goal: 'About 240 supplier invoices without a purchase order reach Acme Learning every week, and a person looks at each of them and writes the G/L account. 1,600 invoices are posted already. Let <b>SAP-RPT-1.6</b> learn from them and fill the missing account, without any training. But first find out how often it is right, and which invoices still need a person.',
    about: `SAP-RPT-1.6 is a foundation model for tables. One request carries two kinds of rows. <b>Context rows</b> show the model how it is done: their account is known. In the <b>query rows</b> a placeholder stands where the account belongs. The model learns from the context while it answers, and it keeps nothing afterwards. Limits of one request: 2,048 context rows, 512 query rows, 100 columns.<br><br>Use Python, JavaScript or the API Client, as you like. The steps look at the requests, not at the tool. The full steps show a Python notebook.<br><br>The Python library reads the service key from ${code('~/.aicore/config.json')}. Not there yet? ${link('PR_T_KEY()', 'Put it there')}.`,
    use: [...CONN, ['Resource group', m(RG)], ['Model', `${m(MODEL)} (executable ${m('aicore-sap')})`], ['Dev space', `${m(L.devSpace)}, folder ${m(HOME)}`], ['Files', `${m(F.posted)} (1,600 rows)<br>${m(F.open)} (240 rows)`], ['Column to fill', m(T)], ['Index column', `${m('Invoice')}: it comes back with each answer and is no clue for the model`], ['Result', m(OUT)]],
    hints: ['The posted invoices have two jobs. They are the examples for the model, and they are its exam. Never use one row for both at the same time. And ask yourself for every column: is it filled on the morning when a new invoice arrives?',
      `<b>Deploy</b>: SAP AI Launchpad › Generative AI Hub › Model Library › ${code(MODEL)}.<br><br><b>Python</b>: the package ${code('sap-ai-sdk-gen')} has ${code('RPTClient')}, ${code('RPTRequest')}, ${code('PredictionConfig')} and ${code('TargetColumn')} in ${code('gen_ai_hub.proxy.native.sap')}. Context and query rows go together in ${code('rows')}.<br><br><b>Explanations</b>: ${code('PredictionConfig')} has no field for them, and it drops names that it doesn't know without a word. Send the JSON yourself with ${code('POST <deployment URL>/predict')}. The part ${code('"explanations": {"top_column_scores": 5}')} belongs into ${code('prediction_config')}.<br><br><b>Limit</b>: for each limit take the test invoices with at least this confidence, and count how many of them are right.`,
      list(`${link('PR_T1_FILES()', 'Put the two files into the dev space')}. Business Application Studio › ${L.devSpace} › folder ${code('gl-coding')} › right-click › New File... › ${code('gl-coding.ipynb')}. Is the key in ${code('~/.aicore/config.json')}? If not: ${link('PR_T_KEY()', 'put it there')}.`,
        `The first cell. It also prints the share of the most frequent account: 0.094 is 9.4 percent.${py(PY.open)}`,
        `SAP AI Launchpad › ${m(L.conn)}, resource group ${m(RG)} › Generative AI Hub › Model Library › ${code(MODEL)} › <b>Deploy</b>. ML Operations › Deployments: wait for Running.`,
        `The quick way:${py(PY.quick)}The accounts have decimals: it is a regression.`, `The test with all columns:${py(PY.test)}`, `The reasons. The library has no field for them, so this cell sends the request itself:${py(PY.why)}The column is ${LEAK}.`,
        `The test without this column, and the table for the next step:${py(PY.honest)}`, 'Read the table: your limit is the first line with 95 % or more.', `Write your limit into the first line, then run the cell:${py(PY.fill)}`, `Two of the new invoices are posted by hand:${py(PY.fresh)}`)],
    steps: [
      { t: 'Both files are in the dev space', d: `${link('PR_T1_FILES()', 'Put them there')}, or download ${SM(F.posted)} and ${SM(F.open)} and upload them into ${code(HOME)} of ${m(L.devSpace)}. Open both and compare them: what does a person know about an invoice before the posting?`, go: goD, ok: () => /^Invoice,.*G\/L Account/.test(fileIn(F.posted)) && fileIn(F.posted).split('\n').length > 1600 && fileIn(F.open).split('\n').length > 240 },
      { t: 'The simplest guess', d: 'A colleague laughs: "Why a model? Always write the account that we use most." Count in the posted invoices how often the colleague would be right.', go: goD, ask: 'How many percent of the posted invoices?', askl: 'Percent', askph: 'for example 25',
        answer: v => { const t = top(); const n = +((/\d+(?:[.,]\d+)?/.exec(v) || [''])[0].replace(',', '.') || NaN); const p = 100 * t.k / t.n; return Number.isNaN(n) ? 'Answer with a number.' : Math.abs(n - p) < 0.6 || Math.abs(n - p / 100) < 0.006 ? true : n === t.k ? `Right, ${t.k} invoices. How many percent of ${t.n.toLocaleString('en-US')} is that?` : `Count the values of the column ${T} in ${F.posted}. Which one is there most often?`; },
        why: () => { const t = top(); return `${t.acc} ${esc(GLD.ACC[t.acc][0])} stands in ${t.k} of ${t.n.toLocaleString('en-US')} invoices, and there are ${t.all} different accounts. Every model has to beat this number. "50 percent right" would sound poor, and still be more than five times better.`; } },
      { t: 'The model runs', d: `Deploy ${m(MODEL)} in the resource group ${m(RG)}. There is nothing to configure and nothing to train.`, go: LPH('models'), ok: () => running('aicore-sap', p => p.modelName === MODEL) },
      { t: 'An account is a name, not a number', d: `Ask for the accounts of the 240 open invoices, the quick way: read both files with ${code('pd.read_csv')}, put them together, write a placeholder into the gaps, and don't name a task type. Then look at the accounts that come back.`, go: goD, ask: 'Which kind of task did the service make of it?', askl: 'Kind of task', askph: 'one word',
        answer: (v, x) => (!asks(x, 'regression').length ? `Send the request first: ${F.open} with gaps that pandas reads as numbers, and no task type.` : /regress/i.test(v) ? true : /classif/i.test(v) ? 'A classification answers with accounts of the posted invoices. Are these accounts on the list?' : 'Tables know two kinds: one chooses a label, the other one calculates a number. Which one is it here?'),
        why: 'A regression. A column with gaps makes pandas read decimal numbers, so 476100 becomes 476100.0. The service takes such a column for an amount and calculates something in between, for example 419116.31. No such account exists. Read the files with <span class="mono">dtype=str</span> and ask for <span class="mono">classification</span>: then the model can only choose an account that it has seen.' },
      { t: 'An exam with invoices that you know', d: `Take at least ${N} posted invoices out of the context, ask for their accounts and compare the answers with the real ones. Use all other columns of the file for now.`, go: goD, ok: x => exams(x, e => e.gl.leak && share(e) >= 0.95).length > 0, live: x => lastExam(x, true) },
      { t: 'Nearly everything is right. Really?', d: `Send the same request once more and let the model explain itself: ${code('top_column_scores')} tells for each answer how much the columns counted.`, go: goD, ask: 'Which column gives the account away?', askl: 'Column', askph: 'name of the column',
        answer: (v, x) => (!asks(x, 'classification').some(e => e.explain && e.explain[0] > 0 && e.gl.leak) ? 'Ask for the explanations first, with all columns in the request.' : /commitment/i.test(v) ? true : /item text|supplier|amount|tax|cost|country|date/i.test(v) ? 'It counts a little. One other column counts far more.' : `Take the name of a column as it stands in the file.`),
        why: () => `${LEAK}. The posting derives it from the account, one to one. So the exam came with the answers on the back. In ${F.open} this column is empty, because these invoices are not posted yet. Data scientists call it <b>data leakage</b>: the test knows something that the real case doesn't.` },
      { t: 'The honest number', d: `The same exam without this column. Don't expect 100 percent: some of the texts say very little ("Order by phone"), and people make mistakes in postings, too.`, go: goD, ok: x => honest(x).some(e => share(e) >= 0.82), live: x => lastExam(x, false) },
      { t: 'When may the program decide alone?', d: `Every answer has a confidence. Accounting makes an offer: invoices from a certain confidence on are posted without a person, if at least <b>95 of 100</b> such invoices are right. Try the limits 0.50, 0.55 and so on up to 0.95 with the answers of your exam.`, go: goD, ask: 'What is the lowest limit that keeps this promise?', askl: 'Limit', askph: 'for example 0.50',
        answer: (v, x) => { const all = honest(x); if (!all.length) return `First the exam without ${LEAK}.`; let t = +((/\d*[.,]?\d+/.exec(v) || [''])[0].replace(',', '.') || NaN); if (t > 1) t /= 100; if (!(t > 0 && t <= 1)) return 'Answer with a number between 0 and 1.'; const good = e => { const low = lowest(e); return keeps(e, t) && low != null && t <= low + 0.051; }; if (all.some(good)) return true;
          const e = all[all.length - 1]; const [n, ok] = from(e, t); return !n ? `None of your answers has a confidence of ${t}.` : !keeps(e, t) ? `From ${t} on ${ok} of ${n} are right, that is ${pct(ok / n)}.` : `${t} keeps the promise, but then people look at ${e.gl.n.posted - n} of ${e.gl.n.posted} invoices. A lower limit keeps it, too.`; },
        why: () => { const e = honest(PR.ctx('chal-tab-fill')).pop(); const low = e && lowest(e); if (low == null) return 'A higher limit means fewer mistakes and more work for people.'; const [n, ok] = from(e, low); return `In your exam: from ${low.toFixed(2)} on, ${ok} of ${n} answers are right (${pct(ok / n)}), and ${e.gl.n.posted - n} of ${e.gl.n.posted} invoices go to a person. A higher limit means fewer mistakes and more work. How many mistakes are fine is a decision of accounting, not of the program.`; } },
      { t: 'Fill the column', d: `Now the real work: all 240 open invoices, with the posted ones as context. Write ${m(OUT)} into the same folder, with the columns ${code('Invoice')}, ${code(T)}, ${code('Confidence')} and ${code('Decision')}. The decision is ${m('post')} from your limit on and ${m('check')} below. One more rule of accounting: invoices of a supplier that was never posted before always go to a person.`, go: goD, ok: () => { const r = result(); return !!r && !!r.ok; },
        live: () => { const r = result(); if (!r) return [[false, `no file ${OUT} in ${HOME} yet`]]; if (r.lost) return [[false, `these columns are missing: ${r.lost.map(esc).join(', ')}`]]; const l = [[r.found === r.n, `${r.found} of ${r.n} invoices`]]; if (r.odd) l.push([false, `${r.odd} accounts don't look like 476100`]); if (r.blank) l.push([false, `${r.blank} decisions are neither post nor check`]);
          if (r.post) l.push([r.clear, r.clear ? `${r.post} posted, all of them from ${r.lo.toFixed(2)} on` : `${r.post} posted, but others with a confidence of ${r.hi.toFixed(2)} are not`]); l.push([!r.newPost && r.news > 0, `${r.news - r.newPost} of 14 invoices of a new supplier go to a person`]); if (r.post) l.push([r.right / r.post >= 0.93, `an accountant looked at the posted ones: ${r.right} of ${r.post} are right`]); if (r.found === r.n && r.post < 0.6 * r.n) l.push([false, 'most invoices still go to a person']); return l; } },
      { t: 'A supplier that nobody knows', d: `${m(GLD.NEW)} wrote its first 14 invoices. Look at what the model says about them. The right account is ${m(`${NEW_ACC} ${GLD.ACC[NEW_ACC][0]}`)}, and none of the posted invoices has it, so the model can't choose it. A person posts two or three of the 14 by hand. Add these to the context, and ask for the others again.`, go: goD, ok: x => asks(x, 'classification').some(e => e.gl.fresh[2] > 0 && e.gl.fresh[2] <= 6 && e.gl.fresh[0] >= 8 && e.gl.fresh[1] === e.gl.fresh[0] && !e.gl.twice),
        live: x => { const e = asks(x, 'classification').filter(z => z.gl.fresh[0]).pop(); if (!e) return []; const [n, ok, ctx] = e.gl.fresh; return [[ctx > 0, `${ctx} of its invoices are in the context, with the right account`], [ok === n && ctx > 0, `${ok} of the ${n} that you asked for are right`]]; },
        note: 'Two rows did it: no training, no new deployment, only another context. In two months you will have more than 2,048 posted invoices, too many for one request. Which ones do you send then? That is T2.' },
    ] });

  PR.KT = { F, DIR, OUT, T, LEAK, PY, lowest, from, result, honest, NEW_ACC };
})();
