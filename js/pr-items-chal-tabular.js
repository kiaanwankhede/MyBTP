/* Practice challenges, track "Tabular AI" of the plan "SAP GenAI developer plan for MyBTP" (area 'tabular').
   T1: SAP-RPT-1.6 fills the missing G/L account of supplier invoices. The posted invoices are the context and the exam at the same
   time: a number that is a name, a column that gives the answer away, a limit for the confidence, a supplier that nobody knows.
   T2: the same work when the posted invoices are too many for a request. They stay in the data lake, and tabular orchestration
   picks the context rows: random or similar ones, how many of them, for how many questions, and own rows on top.
   The files come from js/gl-data.js. Checks read the events 'rpt-predict' (js/rpt.js) and 'tab-predict' (js/tab-ai.js) with what
   GLD.judge says about them, the objects of the Context Registry (js/tcr.js), the data lake (js/hdl.js) and the result files in
   the dev space.
   Sources: SAP Help, Generative AI hub: SAP-RPT-1.6, example payloads, explainability, Tabular AI (tabular artifact, consume
   tabular orchestration, API specification); SAP tutorials ai-core-genaihub-sap-rpt-model-usage and
   ai-core-tabular-ai-orchestration; reference of the library sap-ai-sdk-gen (gen_ai_hub.proxy.native.sap). */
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
  // the result file against the open invoices; taught: the context has invoices of the new supplier, so its accounts must be right
  function result(file = OUT, taught = false) {
    const text = fileIn(file); if (!text) return null; const rows = AIC.os.csv(text).filter(r => r.some(v => v.trim())); const head = (rows.shift() || []).map(h => h.trim().toLowerCase()); const at = ['invoice', T.toLowerCase(), 'confidence', 'decision'].map(h => head.indexOf(h));
    if (at.some(i => i < 0)) return { lost: ['Invoice', T, 'Confidence', 'Decision'].filter((h, i) => at[i] < 0) }; const by = {}; rows.forEach(r => { by[parseInt(r[at[0]], 10)] = at.slice(1).map(i => String(r[i] || '').trim()); });
    const c = GLD.table('open'); const truth = GLD.truth('open'); const o = { n: c.Invoice.length, found: 0, odd: 0, post: 0, right: 0, news: 0, newPost: 0, newOk: 0, lo: 1, hi: 0, blank: 0 };
    c.Invoice.forEach((id, i) => { const r = by[+id]; if (!r) return; o.found++; const [acc, conf, dec] = r; const post = /^post$/i.test(dec); const isNew = c.Supplier[i] === GLD.NEW; if (!/^\d{6}$/.test(acc)) o.odd++; if (!/^(post|check)$/i.test(dec)) o.blank++;
      if (isNew) { o.news++; if (post) o.newPost++; if (acc === truth[id]) o.newOk++; if (!taught) return; } if (post) { o.post++; if (acc === truth[id]) o.right++; o.lo = Math.min(o.lo, +conf); } else o.hi = Math.max(o.hi, +conf); });
    o.clear = o.post > 0 && o.hi < o.lo; o.ok = o.found === o.n && !o.odd && !o.blank && (taught ? o.newOk === o.news : !o.newPost) && o.clear && o.lo >= 0.5 && o.post >= 0.6 * o.n && o.right / o.post >= 0.93; return o;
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

  /* ===================== T2: tabular orchestration over a file in the data lake ===================== */
  const G = { lake: 'finance-lake', table: 'posted-invoices', scm: 'gl-coding', dir: 'finance', file: 'invoices-history.csv', checked: 'invoices-checked.csv', out: 'gl-accounts-lake.csv', exec: 'tabular-orchestration', large: MODEL + '-large' }; G.path = `/${G.dir}/${G.file}`; const ALL = GLD.size('checked');
  PR.CK.addSample(G.file, () => GLD.csv('history')); PR.CK.addSample(G.checked, () => GLD.csv('checked'));
  window.PR_T2_FILES = () => { if (put({ [`${DIR}/${G.checked}`]: GLD.csv('checked'), [`${DIR}/${F.open}`]: GLD.csv('open') })) toast(`Two files are in ${HOME} of ${L.devSpace}`); };
  const lakeOf = () => window.HDL && HDL.inst(L.hdl); const toLake = sub => { const i = lakeOf(); return '#/hana-cloud/instances' + (i ? `/${i.id}${sub || ''}` : ''); }; const obj = (kind, name) => TCR.list(kind, RG).find(o => o.name === name);
  // a line about an object of the Context Registry, for the panel
  const stateOf = (o, name) => !o ? [false, `no ${name} in the resource group ${RG} yet`] : [o.status === 'ACTIVE', `${name} is ${o.status}`];

  // the tests with the checked invoices: { model, strategy, ctx (rows), query (questions per request), asked (different invoices), n, ok }, newest last. A smaller last request belongs to the one before
  const sameTest = (a, b) => ['model', 'strategy', 'numRows', 'own', 'scm'].every(k => a[k] === b[k]) && (b.query === a.query || (b.query < a.query && !(b.calls > 1)));
  const tests = x => x.evs('tab-predict').filter(e => e.st === 200 && e.gl && GLD.asked(e.gl)).reduce((l, e) => { const last = l[l.length - 1]; const gl = last && sameTest(last, e) && GLD.join(last.gl, e.gl); if (gl) l[l.length - 1] = Object.assign({}, last, { gl, ctx: Math.max(last.ctx, e.ctx) }); else l.push(e); return l; }, [])
    .map(e => Object.assign({}, e, { asked: GLD.asked(e.gl), n: e.gl.n.checked, ok: e.gl.ok.checked || 0 }));
  const right = e => e.ok / e.n; const about500 = e => e.ctx >= 450 && e.ctx <= 550 && !e.own; const full = (x, f) => tests(x).filter(e => e.asked === ALL && f(e)); const num = v => v.toLocaleString('en-US');
  // equal tests as one, because random rows are different ones each time: { ctx, n, ok }
  const mean = l => l.length ? { ctx: l[0].ctx, n: l.reduce((s, e) => s + e.n, 0), ok: l.reduce((s, e) => s + e.ok, 0) } : null; const chosen = x => mean(full(x, e => e.strategy === 'heuristic' && about500(e)));
  const chance = x => { const by = {}; full(x, e => e.strategy === 'random' && !e.own).forEach(e => { (by[e.ctx] = by[e.ctx] || []).push(e); }); return Object.values(by).map(mean).sort((a, b) => a.ctx - b.ctx); };
  const testLines = (x, strategy) => { const e = tests(x).filter(t => t.strategy === strategy && about500(t)).pop(); if (!e) return [[false, `no request with 500 ${strategy === 'random' ? 'random' : 'chosen'} context rows yet`]]; return [[e.asked === ALL, `${e.asked} of ${ALL} invoices asked for`], [e.asked === ALL, `${e.ok} of ${e.n} accounts are right (${pct(right(e))})`]]; };
  const few = (x, f) => tests(x).filter(e => e.strategy === 'heuristic' && e.ctx <= 120 && !e.own && f(e)).pop(); const crowd = x => few(x, e => e.query >= 100); const small = x => few(x, e => e.query <= 10 && e.asked >= 60);
  // the columns of the artifact against the ones that a new invoice has
  const columnsOf = o => { const m = o.o.csnMetadata || {}; const def = m.definition || {}; const all = ((((def.document || {}).definitions || {})[m.entityName] || {}).elements); return (m.selectedColumns || []).length ? m.selectedColumns : def.definitionType === 'DOCUMENT' && all ? Object.keys(all) : GLD.COLS; };
  const PY2 = {
    open: `%pip install --quiet pandas requests
import json, os, time
import pandas as pd
import requests

with open(os.path.expanduser('~/.aicore/config.json')) as f:
    key = json.load(f)
token = requests.post(
    key['AICORE_AUTH_URL'], data={'grant_type': 'client_credentials'},
    auth=(key['AICORE_CLIENT_ID'], key['AICORE_CLIENT_SECRET']),
).json()['access_token']
HEAD = {'Authorization': f'Bearer {token}',
        'AI-Resource-Group': '${RG}'}


def call(method, path, body=None):
    url = path if path.startswith('http') else key['AICORE_BASE_URL'] + path
    answer = requests.request(method, url, headers=HEAD, json=body)
    if not answer.ok:
        raise RuntimeError(f'{answer.status_code} {answer.text}')
    return answer.json() if answer.text else {}


def wait(path):
    """Asks for the object until its status is final."""
    while True:
        found = call('GET', path)
        if found['status'] in ('ACTIVE', 'RUNNING', 'ERROR', 'DEAD'):
            print(path, found['status'], found.get('errorMessage') or '')
            return found
        time.sleep(2)`,
    lake: `HOST = 'the Files REST API Endpoint of your data lake'
LAKE = '/tcr/dataDestinations/${G.lake}'
call('PUT', LAKE, {'type': 'HDL', 'adapterType': 'File',
                   'config': {'host': HOST}})
for subject in wait(LAKE)['subjectPatterns']:
    print(subject)`,
    table: `GOAL, LEAK = '${T}', '${LEAK}'
NAMES = ['Invoice', 'Document Date', 'Supplier', 'Country', 'Item Text',
         'Net Amount', 'Tax Code', 'Cost Center', LEAK, GOAL]
elements = {name: {'type': 'cds.String'} for name in NAMES}
elements['Document Date'] = {'type': 'cds.Date'}
elements['Net Amount'] = {'type': 'cds.Decimal', 'precision': 15, 'scale': 2}
TABLE = '/tcr/tabularArtifacts/${G.table}'
call('PUT', TABLE, {
    'dataDestinationName': '${G.lake}',
    'type': 'CSV',
    'path': '${G.path}',
    'csnMetadata': {
        'entityName': 'Invoices',
        'selectedColumns': [n for n in NAMES if n != LEAK],
        'definition': {
            'definitionType': 'DOCUMENT',
            'document': {'definitions': {
                'Invoices': {'kind': 'entity', 'elements': elements}}}}}})
state = wait(TABLE)`,
    run: `SCENARIO = '/tcr/scenarioConfigurations/${G.scm}'
call('PUT', SCENARIO, {'tabularArtifacts': [{'name': '${G.table}'}]})
wait(SCENARIO)
config = call('POST', '/lm/configurations', {
    'name': '${G.scm}', 'scenarioId': '${G.exec}',
    'executableId': '${G.exec}', 'parameterBindings': []})
started = call('POST', '/lm/deployments', {'configurationId': config['id']})
URL = wait('/lm/deployments/' + started['id'])['deploymentUrl']`,
    random: `checked = pd.read_csv('${G.checked}', dtype=str)


def ask(rows, strategy, num_rows, model='${MODEL}', own=None):
    """Account and confidence for up to 128 invoices."""
    rows = rows.drop(columns=LEAK).assign(**{GOAL: '[PREDICT]'})
    body = {
        'modelName': model,
        'scenarioConfigName': '${G.scm}',
        'contextSelectionConfig': {
            'strategy': strategy, 'numRows': num_rows,
            'indexColumn': 'Invoice'},
        'predictionConfig': {'targetColumns': [{
            'name': GOAL, 'predictionPlaceholder': '[PREDICT]',
            'taskType': 'classification'}]},
        'rows': rows.to_dict('records')}
    if own is not None:
        body['contextRows'] = own.drop(columns=LEAK).to_dict('records')
    answer = call('POST', URL + '/predict', body)
    return [(p['Invoice'], p[GOAL][0]['prediction'], p[GOAL][0]['confidence'])
            for p in answer['predictions']]


def measure(strategy, num_rows, model='${MODEL}', size=128, n=${ALL}):
    found = []
    for i in range(0, n, size):
        found += ask(checked[i:i + size], strategy, num_rows, model)
    result = pd.DataFrame(found, columns=['Invoice', 'Suggested', 'Confidence'])
    result = result.merge(checked, on='Invoice')
    right = (result['Suggested'] == result[GOAL]).mean()
    print(f'{strategy}, {num_rows} rows: {right:.1%} of {len(result)} right')
    return result


some = measure('random', 500)`,
    chosen: `best = measure('heuristic', 500)`,
    more: `more = measure('random', 2048)`,
    most: `most = measure('random', 8192, '${G.large}')`,
    few: `crowd = measure('heuristic', 100)
small = measure('heuristic', 100, size=8, n=64)`,
    fill: `LIMIT = 0.8  # your own limit
todo = pd.read_csv('${F.open}', dtype=str).fillna('')
own = todo[todo['Supplier'] == '${GLD.NEW}'].head(2)
own = own.assign(**{GOAL: '${NEW_ACC}'})
rest = todo.drop(own.index)
found = [(i, '${NEW_ACC}', 1.0) for i in own['Invoice']]
for i in range(0, len(rest), 120):
    found += ask(rest[i:i + 120], 'heuristic', 500, own=own)
result = pd.DataFrame(found, columns=['Invoice', GOAL, 'Confidence'])
result['Decision'] = 'check'
result.loc[result['Confidence'] >= LIMIT, 'Decision'] = 'post'
result.to_csv('${G.out}', index=False)
print(result['Decision'].value_counts())
print(result[result[GOAL] == '${NEW_ACC}'])`,
  };
  PR.chal('chal-tab-lake', { area: 'tabular', title: 'T2 · 60,000 invoices stay in the data lake', level: 'Advanced', mins: 90, book: note('SAP AI book: tabular orchestration', 'sap-ai-tutorial-ai-core-tabular-ai-orchestration'),
    docs: [help('tabular-artifact', 'tabular artifact'), help('api-specification', 'API specification'), tut('ai-core-tabular-ai-orchestration', 'tabular orchestration')], go: '#/hana-cloud/instances',
    goal: `Four years of posted invoices are 60,000 rows. No request has room for them. Leave the file in the <b>data lake</b>, and let <b>tabular orchestration</b> pick the context rows for every request. Then find out which way of picking is worth it, and give this week's 240 invoices their account.`,
    about: `Tabular orchestration stands between your program and the model. Your program sends only the invoices in question and the name of a scenario configuration. The service reads the file in the lake, picks the context rows and asks the model. The strategy ${code('random')} takes any rows. The strategy ${code('heuristic')} takes the rows that look most like the ones in question.<br><br>Three objects of the Context Registry lead to the file: the <b>data destination</b> (which lake), the <b>tabular artifact</b> (which file, which columns) and the <b>scenario configuration</b> (which artifacts belong together). They live in a resource group, like the deployment.<br><br>Limits of one request: 128 questions, and as context 2,048 rows for ${code(MODEL)} or 8,192 rows for ${code(G.large)}.<br><br>Use Python or the API Client. The steps look at the objects and at the requests, not at the tool. The full steps show a Python notebook. It reads the service key from ${code('~/.aicore/config.json')}. Not there yet? ${link('PR_T_KEY()', 'Put it there')}.`,
    use: [['Resource group', m(RG)], ['Data lake', `${m(L.hdl)} (SAP HANA Cloud Central, subaccount ${m(L.aidev)})`], ['File in the lake', m(G.path)], ['Data destination', m(G.lake)], ['Tabular artifact', `${m(G.table)}, entity ${m('Invoices')}`], ['Scenario configuration', m(G.scm)], ['Deployment', `scenario and executable ${m(G.exec)}`], ['Models', `${m(MODEL)}, ${m(G.large)}`], ['Dev space', `${m(L.devSpace)}, folder ${m(HOME)}`], ['Files', `${m(G.checked)} (${ALL} rows)<br>${m(F.open)} (240 rows)`], ['Result', m(G.out)]],
    hints: ['Think of a new colleague who asks: "Which account does this invoice get?" You would not show them 500 old invoices out of a hat. You would show them the ones from the same supplier, with similar texts. And 128 questions need more examples than eight.',
      `<b>Data lake</b>: SAP HANA Cloud Central › ${code(L.hdl)} › Open Data Lake Files. The authorizations are in Manage Configuration › Data Lake Files.<br><br><b>Registry</b>: ${code('PUT /v2/tcr/dataDestinations/{name}')}, ${code('…/tabularArtifacts/{name}')} and ${code('…/scenarioConfigurations/{name}')}. Each PUT only starts the work. Read the object with GET until its status is ACTIVE. With ERROR read ${code('errorMessage')}, repair the cause, and send the same PUT again.<br><br><b>Request</b>: ${code('POST <deployment URL>/predict')} with ${code('modelName')}, ${code('scenarioConfigName')}, ${code('contextSelectionConfig')} (${code('strategy')}, ${code('numRows')}, ${code('indexColumn')}), ${code('predictionConfig.targetColumns')} and ${code('rows')}. Your own context rows go into ${code('contextRows')}. All rows need the same columns, and the artifact must have them, too.`,
      list(`SAP HANA Cloud Central › ${code(L.hdl)} › <b>Open Data Lake Files</b> › connect with Single Sign-On › <b>Upload</b>. Relative Path: ${code(G.dir)}. File: ${code(G.file)}.`,
        `Business Application Studio › ${L.devSpace} › folder ${code('gl-coding')} › New File... › ${code('gl-lake.ipynb')}. The first cell makes two helpers:${py(PY2.open)}The second one registers the lake. Copy the endpoint in SAP HANA Cloud Central (${code('⋯ › Copy Files REST API Endpoint')}):${py(PY2.lake)}Then SAP HANA Cloud Central › ${code(L.hdl)} › <b>Manage Configuration › Data Lake Files › Authorizations</b>: <b>Add</b> twice, role ${code('user')}, one of the two subjects as the pattern in each row. <b>Review and Save › Save Changes</b>.`,
        `The description of the table. All ten columns stand in the document, nine are selected:${py(PY2.table)}`, `The scenario configuration and the deployment. A deployment from the tutorial does the job as well: then take its URL.${py(PY2.run)}`,
        `${link('PR_T2_FILES()', 'Put the two files into the dev space')}. One function asks, one measures:${py(PY2.random)}`, `Only the strategy changes:${py(PY2.chosen)}`, `The small model takes up to 2,048 rows:${py(PY2.more)}The large one takes 8,192, and that takes its time:${py(PY2.most)}`, `${code('numRows')} is the number for the whole request:${py(PY2.few)}`,
        `Two invoices are posted by hand and travel with every request:${py(PY2.fill)}`, 'A tabular artifact is a virtual table: it points to the file and holds no copy of its rows. So there is nothing to do.')],
    steps: [
      { t: 'The history is in the data lake', d: `Download ${SM(G.file)} (60,000 rows, 6.3 MB). Upload it into the folder ${code(G.dir)} of the data lake ${m(L.hdl)}, with the SAP HANA Cloud Data Lake Files app. The folder doesn't exist yet: the upload can create it.`, go: () => { const i = lakeOf(); return i ? `#/hana-cloud/data-lake-files/${i.id}` : '#/hana-cloud/instances'; }, ok: () => { const i = lakeOf(); return !!i && (i.files[G.path] || {}).src === 'gl:history'; },
        live: () => { const i = lakeOf(); if (!i) return [[false, `the data lake ${L.hdl} is gone`]]; if (i.files[G.path]) return [[false, `${G.path} has other rows than ${G.file}`]]; const p = Object.keys(i.files).find(k => i.files[k].src === 'gl:history'); return p ? [[false, `the file is ${p}, it belongs to ${G.path}`]] : []; } },
      { t: 'SAP AI Core may read the lake', d: `Register the lake as the data destination ${m(G.lake)}. The answer names two subjects: SAP AI Core and its SAP HANA database come to the lake as these two. Give both an authorization to read in ${m(L.hdl)}. (If you did the tutorial, they have it already. Look it up.)`, go: () => toLake('/manage/files'), ok: () => { const o = obj('dd', G.lake); const i = lakeOf(); return !!o && !!i && o.status === 'ACTIVE' && (o.o.config || {}).host === HDL.host(i) && HDL.allowed(i, RG); },
        live: () => { const i = lakeOf(); const o = obj('dd', G.lake); const l = [stateOf(o, G.lake)]; if (o && i && o.status === 'ACTIVE' && (o.o.config || {}).host !== HDL.host(i)) l.push([false, `it leads to another lake than ${L.hdl}`]); if (i) l.push(HDL.allowed(i, RG) ? [true, 'both subjects may read'] : [false, 'the lake doesn\'t let both subjects read yet']); return l; } },
      { t: 'The file becomes a table', d: `Create the tabular artifact ${m(G.table)} for ${m(G.path)}. The document has to describe all ten columns, in the order of the file. But select only the columns that an invoice has on the morning when it arrives, and the account. You know from T1 which one is too good to be true.`, go: goD,
        ok: () => { const o = obj('ta', G.table); return !!o && o.status === 'ACTIVE' && o.o.path === G.path && o.o.dataDestinationName === G.lake && !columnsOf(o).includes(LEAK) && GLD.COLS.every(c => c === LEAK || columnsOf(o).includes(c)); },
        live: () => { const o = obj('ta', G.table); const l = [stateOf(o, G.table)]; if (!o) return l; if (o.status === 'ERROR') l.push([false, 'read errorMessage in the answer of GET']); if (o.o.path !== G.path) l.push([false, `it reads ${esc(o.o.path)}`]); if (o.o.dataDestinationName !== G.lake) l.push([false, `it uses the data destination ${esc(o.o.dataDestinationName)}`]); const c = columnsOf(o); if (c.includes(LEAK)) l.push([false, `it offers the column ${LEAK}: a new invoice doesn't have it`]); const lost = GLD.COLS.filter(k => k !== LEAK && !c.includes(k)); if (lost.length) l.push([false, `these columns are missing: ${lost.join(', ')}`]); return l; },
        note: `An artifact can't be changed. To choose other columns, delete it and register it again.` },
      { t: 'The service runs', d: `Create the scenario configuration ${m(G.scm)} with this one artifact. Then deploy the service: a configuration with the scenario and the executable ${m(G.exec)}, without parameters, and a deployment of it. One deployment serves every scenario configuration, so an older one is fine, too.`, go: goD, ok: () => { const o = obj('scm', G.scm); return !!o && o.status === 'ACTIVE' && (o.o.tabularArtifacts || []).some(a => a.name === G.table) && running(G.exec, () => true); },
        live: () => { const o = obj('scm', G.scm); const l = [stateOf(o, G.scm)]; if (o && !(o.o.tabularArtifacts || []).some(a => a.name === G.table)) l.push([false, `it doesn't use ${G.table}`]); l.push(running(G.exec, () => true) ? [true, `a deployment of ${G.exec} is running`] : [false, `no running deployment of ${G.exec} yet`]); return l; } },
      { t: 'The exam with 500 random rows', d: `People have posted ${SM(G.checked)} by hand, ${ALL} invoices, and none of them is in the lake: a fair exam. (${link('PR_T2_FILES()', 'Put it into the dev space')}, together with ${code(F.open)}.) Ask ${m(MODEL)} for their accounts, with the strategy ${code('random')} and 500 context rows. One request takes 128 questions, so you need three.`, go: goD, ok: x => full(x, e => e.strategy === 'random' && about500(e) && e.model === MODEL).length > 0, live: x => testLines(x, 'random'),
        note: 'The history has 460 suppliers. Two out of three write less than twice a month, so 500 rows out of 60,000 often have not one invoice of the supplier in question.' },
      { t: 'The exam with 500 chosen rows', d: `The same three requests with the strategy ${code('heuristic')}. It compares each question with the whole file and takes the rows that look most alike. It needs the name of the ${code('indexColumn')}, because an invoice number is no likeness.`, go: goD, ok: x => full(x, e => e.strategy === 'heuristic' && about500(e) && e.model === MODEL && right(e) >= 0.85).length > 0, live: x => testLines(x, 'heuristic'),
        note: `Same model, same number of rows, only other rows. About a third of them is still picked by chance (${code('methodRatio')} is 0.67), so that the model also sees what else there is.` },
      { t: 'Can chance win with more rows?', d: `Rows are easy to add. Give the strategy ${code('random')} more and more of them, always with the ${ALL} checked invoices. When you reach the limit of ${m(MODEL)}, take ${m(G.large)}.`, go: goD, ask: 'How many random rows are about as good as your 500 chosen ones (at most 2 points less)?', askl: 'Rows', askph: 'for example 1000',
        answer: (v, x) => { const n = +((/\d+/.exec(String(v).replace(/(\d)[.,\s](?=\d{3}(?!\d))/g, '$1')) || [NaN])[0]); if (!n) return 'Answer with a number of rows.'; const best = chosen(x); if (!best) return 'First the exam with 500 chosen rows.'; const all = chance(x); const hit = all.find(e => Math.abs(e.ctx - n) <= 0.03 * n);
          if (n > 8192) return `No request takes more than 8,192 context rows, not even with ${G.large}.`; if (!hit) return tests(x).some(e => e.strategy === 'random' && e.numRows >= n && e.ctx < n) ? `You asked for ${num(n)} rows, but ${MODEL} took only 2,048. ${G.large} has room for more.` : `Try it: all ${ALL} checked invoices with ${num(n)} random rows.`;
          // a full request of the large model is the end of the way, whatever comes out
          const good = e => right(e) >= right(best) - 0.02; if (!good(hit) && hit.ctx < 8000) return `${num(hit.ctx)} random rows: ${pct(right(hit))} right. 500 chosen rows: ${pct(right(best))}.`; const less = all.find(e => e.ctx < 0.9 * hit.ctx && good(e)); return less ? `That is enough. But ${num(less.ctx)} rows were enough in your tests, too.` : true; },
        why: () => { const x = PR.ctx('chal-tab-lake'); const best = chosen(x), l = chance(x);
          return `${best && l.length ? `Your tests: ${l.map(e => `${num(e.ctx)} random rows ${pct(right(e))}`).join(', ')}, but 500 chosen rows ${pct(right(best))}. ` : ''}Chance needs the large model and a request that is full of rows. Chosen rows do the same work with the small model, because each of them is there for a reason. Every row is sent to the model and takes time, so fewer good rows are better than many random ones.`; } },
      { t: 'Rows are for all questions together', d: `Somebody in the team wants shorter requests: "The chosen rows are so good, 100 are enough." Test it with ${code('heuristic')} and 100 rows, once with 128 questions in a request and once with only 8 (64 invoices are enough for this one).`, go: goD, ok: x => !!crowd(x) && !!small(x) && right(small(x)) >= 0.8 && right(small(x)) > right(crowd(x)),
        live: x => { const a = crowd(x), b = small(x); return [a ? [true, `128 questions, ${a.ctx} rows: ${pct(right(a))} right`] : [false, 'no request with 128 questions and 100 chosen rows yet'], b ? [true, `8 questions, ${b.ctx} rows: ${pct(right(b))} right`] : [false, `8 questions, 100 chosen rows: ${(few(x, e => e.query <= 10) || { asked: 0 }).asked} of 64 invoices so far`]]; },
        note: `${code('numRows')} counts for the whole request. 100 rows for 128 questions is less than one example for each of them. For 8 questions it is a dozen.` },
      { t: 'This week\'s invoices get their account', d: `Now ${SM(F.open)}, the 240 invoices from T1. 14 of them come from ${m(GLD.NEW)}, and the lake has no invoice of this supplier. So a person posts two of the 14 by hand: ${m(`${NEW_ACC} ${GLD.ACC[NEW_ACC][0]}`)}. Send these two as your own context rows with every request. The service puts them together with the rows from the lake. Write ${m(G.out)} with all 240 invoices and the columns of T1: ${code('Invoice')}, ${code(T)}, ${code('Confidence')}, ${code('Decision')} (${m('post')} from a limit on, else ${m('check')}).`, go: goD,
        ok: x => { const r = result(G.out, true); return !!r && !!r.ok && x.did('tab-predict', e => e.st === 200 && e.own > 0 && e.ctx > 0); },
        live: x => { const l = [x.did('tab-predict', e => e.st === 200 && e.own > 0 && e.ctx > 0) ? [true, 'your own rows went along with rows from the lake'] : [false, 'no request with your own context rows and rows from the lake yet']]; const r = result(G.out, true); if (!r) return l.concat([[false, `no file ${G.out} in ${HOME} yet`]]); if (r.lost) return l.concat([[false, `these columns are missing: ${r.lost.map(esc).join(', ')}`]]);
          l.push([r.found === r.n, `${r.found} of ${r.n} invoices`]); if (r.odd) l.push([false, `${r.odd} accounts don't look like 476100`]); if (r.blank) l.push([false, `${r.blank} decisions are neither post nor check`]); l.push([r.newOk === r.news && r.news > 0, `${r.newOk} of 14 invoices of the new supplier have the right account`]);
          if (r.post) l.push([r.clear, r.clear ? `${r.post} posted, all of them from ${r.lo.toFixed(2)} on` : `${r.post} posted, but others with a confidence of ${r.hi.toFixed(2)} are not`], [r.right / r.post >= 0.93, `an accountant looked at the posted ones: ${r.right} of ${r.post} are right`]); if (r.found === r.n && r.post < 0.6 * r.n) l.push([false, 'most invoices still go to a person']); return l; } },
      { t: 'And next week?', d: `From now on a job adds the new postings to ${m(G.path)} every night. The path and the columns stay the same.`, go: () => { const i = lakeOf(); return i ? `#/hana-cloud/data-lake-files/${i.id}/explorer/${G.dir}` : '#/hana-cloud/instances'; }, ask: 'What do you have to do so that the service uses the new rows: register the artifact again, restart the deployment, or nothing?', askl: 'Your answer', askph: 'artifact, deployment or nothing',
        answer: v => /noth|none|not needed|\bno\b/i.test(v) ? true : /arti|regist/i.test(v) ? 'The artifact holds no copy of the rows. What does it hold?' : /deploy|restart/i.test(v) ? 'The deployment knows neither the file nor its rows. It learns both with every request.' : 'Answer with artifact, deployment or nothing.',
        why: `Nothing. A tabular artifact is a virtual table: it points to the file and holds no copy of the rows. The service reads the context anew for every request. So the invoices of ${GLD.NEW} come from the lake next week, and your program can stop sending two of them. A new column would be another matter: then the description no longer fits the file, and you need a new artifact.` },
    ] });

  PR.KT = { F, DIR, OUT, T, LEAK, PY, PY2, G, lowest, from, result, honest, tests, NEW_ACC };
})();
