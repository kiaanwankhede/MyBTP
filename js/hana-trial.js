/* SAP HANA Cloud basic trial (tutorial hana-cloud-trial-basic-automl): registration, the welcome email, login, the
   workbook "Basic Trial - Introduction to SAP HANA Cloud" with its Learning Content view, two exercises and validation
   questions. The trial is a SAP HANA Cloud database of its own (host, user and password from the registration) that
   Python in SAP Business Application Studio reaches through hdbcli / hana_ml (bas-nb.js asks HTRIAL.insts()).
   The database is seeded with GX_TRANSACTIONS (1500 payment transactions, FRAUD 0/1) for the AutoML exercise.
   Sources: the tutorial (steps: register, start the basic trial, Learning Content view, Getting Started, Machine
   Learning: AutoML Introduction, knowledge check, 30 days), SAP Learning "Machine Learning: AutoML Introduction" (fraud
   data set, stratified 70/30 partition, AutoML with F1 score, predict and score) and the hana_ml reference
   (train_test_val_split, AutomaticClassification). The exercise texts are MyBTP's own (see GUESSES.md). */
'use strict';
(function () {
  const emit = (k, o) => { if (window.PR) PR.emit(k, o); };
  const T = () => { S.htrial = S.htrial || { wb: { started: false, ans: {}, open: { gs: true, ml: true } } }; return S.htrial; };
  const WBNAME = 'Basic Trial - Introduction to SAP HANA Cloud';
  const DAYS = 30;
  const COUNTRIES = ['India', 'Germany', 'United States', 'United Kingdom', 'France', 'Singapore', 'Australia', 'Canada', 'Japan', 'Brazil', 'Other'];

  /* ---------- the trial database ---------- */
  function seedRows() {
    let s = 20241104; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const TY = ['PAYMENT', 'TRANSFER', 'CASH_OUT', 'DEBIT', 'CASH_IN']; const rows = [];
    for (let i = 1; i <= 1500; i++) {
      const ty = TY[Math.floor(r() * 5)]; const ob = Math.round(r() * 5000000) / 100; let amt = Math.round(r() * 2000000) / 100; let fr = 0;
      if ((ty === 'TRANSFER' || ty === 'CASH_OUT') && r() < 0.1) { fr = 1; amt = ob; }
      const od = ty === 'PAYMENT' ? 0 : Math.round(r() * 3000000) / 100; const nd = ty === 'PAYMENT' ? 0 : fr && r() < 0.6 ? od : Math.round((od + (ty === 'CASH_IN' ? -amt : amt)) * 100) / 100;
      const nb = ty === 'CASH_IN' ? Math.round((ob + amt) * 100) / 100 : Math.max(0, Math.round((ob - amt) * 100) / 100);
      rows.push([i, ty, amt, ob, nb, od, Math.max(0, nd), fr]);
    }
    return rows;
  }
  function db() {
    const t = T(); if (!t.user) return null;
    if (!t.db) {
      t.db = HSQL.newDb(t.user);
      HSQL.run(t.db, inst0(), 'CREATE COLUMN TABLE GX_TRANSACTIONS (TRANSACTION_ID INTEGER PRIMARY KEY, TYPE NVARCHAR(20), AMOUNT DECIMAL(15,2), OLDBALANCEORIG DECIMAL(15,2), NEWBALANCEORIG DECIMAL(15,2), OLDBALANCEDEST DECIMAL(15,2), NEWBALANCEDEST DECIMAL(15,2), FRAUD INTEGER)');
      t.db.schemas[t.user].tables.GX_TRANSACTIONS.rows = seedRows(); save();
    }
    return t.db;
  }
  const inst0 = () => { const t = T(); return { id: 'htrial-' + (t.guid || 'x'), name: 'SAP HANA Cloud basic trial', admin: t.user, pwd: t.pw, state: 'Running', allow: 'all', host: t.host, vector: true, nlp: false }; };
  const expired = () => { const t = T(); return t.at && Date.now() - Date.parse(t.at) > DAYS * 864e5; };
  const insts = () => { const t = T(); if (!t.user || expired()) return []; const i = inst0(); i.db = db; return [i]; };

  /* ---------- registration ---------- */
  const pick = (n, abc) => Array.from({ length: n }, () => abc[Math.floor(Math.random() * abc.length)]).join('');
  function register(v) {
    const t = T(); t.reg = { first: v.first.trim(), last: v.last.trim(), email: v.email.trim(), country: v.country, company: (v.company || '').trim() };
    t.guid = guid(); t.host = `${t.guid}.hna0.prod-us10.hanacloud.ondemand.com`;
    t.user = 'TRIAL_' + pick(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'); t.pw = pick(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ') + pick(4, 'abcdefghijkmnpqrstuvwxyz') + pick(3, '23456789') + '!';
    t.at = new Date().toISOString(); t.signed = false; t.db = null; t.wb = { started: false, ans: {}, open: { gs: true, ml: true } };
    db(); save(); emit('htrial', { op: 'register', user: t.user }); go('#/hana-trial/done');
  }
  function regPage() {
    const t = T(); const r = t.reg || {};
    return `<div class="ht-hero"><div><div class="ht-kicker">SAP HANA Cloud</div><h1>Try SAP HANA Cloud for free</h1><p>Get a basic trial: a ready SAP HANA Cloud database with guided exercises, for ${DAYS} days. No SAP BTP account needed.</p></div></div>
      <div class="ht-reg"><h2>Register for the basic trial</h2>${t.user ? `<div class="ht-note">You registered on ${esc(new Date(t.at).toLocaleDateString())} as ${esc(r.email)}. Registering again creates a new trial with a new user and an empty workbook. <a href="#/hana-trial/done">See your trial details</a></div>` : ''}
      <div class="ht-form" id="htReg">
        <label>First name *<input data-f="first" value="${esc(r.first || '')}"></label><label>Last name *<input data-f="last" value="${esc(r.last || '')}"></label>
        <label>Business email *<input data-f="email" type="email" value="${esc(r.email || '')}"></label>
        <label>Country/Region *<select data-f="country">${COUNTRIES.map(c => `<option ${c === (r.country || 'India') ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label>Company<input data-f="company" value="${esc(r.company || '')}"></label>
        <label class="ht-chk"><input type="checkbox" data-f="terms"> I have read and agree to the trial terms and conditions and the privacy statement. *</label>
        <div class="ht-err" id="htRegErr"></div>
        <ui5-button design="Emphasized" id="htRegGo" data-cb="${cb(() => {
          const v = {}; $$('#htReg [data-f]').forEach(el => { v[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; });
          const e = !v.first.trim() ? 'Enter your first name.' : !v.last.trim() ? 'Enter your last name.' : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim()) ? 'Enter a valid email address.' : !v.terms ? 'Accept the terms and conditions to continue.' : '';
          if (e) { $('#htRegErr').textContent = e; return; } register(v); })}">Submit</ui5-button></div></div>`;
  }
  function creds(t) {
    return `<table class="ht-creds"><tr><th>Username</th><td class="mono" id="htUser">${esc(t.user)}</td></tr><tr><th>Password</th><td class="mono" id="htPw">${esc(t.pw)}</td></tr>
      <tr><th>SQL endpoint</th><td class="mono" id="htHost">${esc(t.host)}:443</td></tr><tr><th>Valid until</th><td>${esc(new Date(Date.parse(t.at) + DAYS * 864e5).toLocaleDateString())}</td></tr></table>`;
  }
  function donePage() {
    const t = T(); if (!t.user) return regPage();
    return `<div class="ht-reg"><h2>${I('message-success')} Registration completed</h2><p>Thank you, ${esc(t.reg.first)}. Your SAP HANA Cloud basic trial is ready. Use this username and password to log on. We also sent them to ${esc(t.reg.email)} (<a href="#/hana-trial/mail" id="htMailLink">open the email</a>).</p>
      ${creds(t)}<p class="small muted">Write the password down: it is shown here and in the email only.</p>
      <ui5-button design="Emphasized" id="htStart" data-cb="${cb(() => go('#/hana-trial/login'))}">Start your basic trial!</ui5-button></div>`;
  }
  function mailPage() {
    const t = T(); if (!t.user) return regPage();
    emit('htrial', { op: 'mail' });
    return `<div class="ht-mail"><div class="ht-mail-h"><b>Welcome to your SAP HANA Cloud basic trial</b><div class="small muted">From: SAP HANA Cloud Trial &lt;no-reply@trial.example&gt; · To: ${esc(t.reg.email)} · ${esc(new Date(t.at).toLocaleString())}</div></div>
      <p>Hello ${esc(t.reg.first)} ${esc(t.reg.last)},</p><p>your basic trial of SAP HANA Cloud is ready for the next ${DAYS} days. Log on with:</p>${creds(t)}
      <p>Start here: <a href="#/hana-trial/login">Start your basic trial</a>. You find the workbook <i>${esc(WBNAME)}</i> after you log on.</p><p>Happy learning,<br>Your SAP HANA Cloud team</p></div>`;
  }
  function loginPage() {
    const t = T(); if (!t.user) return regPage();
    if (expired()) return `<div class="ht-reg"><h2>Your trial has ended</h2><p>The basic trial runs for ${DAYS} days. <a href="#/hana-trial">Register again</a> to get a new one.</p></div>`;
    return `<div class="ht-login"><h2>Log on</h2><p class="small muted">SAP HANA Cloud basic trial</p><div class="ht-form" id="htLogin"><label>Username<input data-f="user" autocomplete="off"></label><label>Password<input data-f="pw" type="password"></label><div class="ht-err" id="htLoginErr"></div>
      <ui5-button design="Emphasized" id="htLoginGo" data-cb="${cb(() => {
        const u = $('#htLogin [data-f=user]').value.trim(); const p = $('#htLogin [data-f=pw]').value;
        if (u.toUpperCase() !== t.user || p !== t.pw) { $('#htLoginErr').textContent = 'Incorrect username or password.'; return; }
        t.signed = true; save(); emit('htrial', { op: 'login', user: t.user }); go('#/hana-trial/workbooks'); })}">Log On</ui5-button></div>
      <p class="small"><a href="#/hana-trial/mail">Where do I find my password?</a></p></div>`;
  }

  /* ---------- workbook ---------- */
  const EX = [
    { id: 'gs', grp: 'Getting Started and Introduction', t: 'Getting Started', mins: 15 },
    { id: 'ml', grp: 'Machine Learning: AutoML Introduction', t: 'Machine Learning: AutoML Introduction', mins: 30 },
  ];
  const Q = {
    gs: { q: 'How many different transaction types (column TYPE) are in GX_TRANSACTIONS?', kind: 'text', ok: v => String(v).trim() === '5', hint: 'Group by TYPE and count the groups.' },
    ml: { q: 'Which SAP HANA PAL procedure does AutomaticClassification.fit() call to search for the best pipeline?', kind: 'radio', opts: ['PAL_PARTITION', 'PAL_AUTOML_FIT', 'PAL_PIPELINE_PREDICT', 'PAL_PIPELINE_SCORE'], ok: v => v === 'PAL_AUTOML_FIT', hint: 'It is the procedure that writes the best pipelines and the model.' },
    kc: { q: 'Knowledge check: which score ranked the pipelines in the AutoML exercise?', kind: 'radio', opts: ['ACCURACY', 'F1_SCORE', 'AUC', 'RECALL'], ok: v => v === 'F1_SCORE', hint: 'Look at the scorings argument of AutomaticClassification.' },
  };
  const code = (id, c) => `<div class="ht-code"><ui5-button design="Transparent" icon="copy" class="ht-copy" tooltip="Copy" data-cb="${cb(() => { try { navigator.clipboard.writeText(c); } catch (e) { /* no clipboard */ } toast('Copied'); emit('htrial', { op: 'copy', block: id }); })}"></ui5-button><pre class="mono" data-code="${id}">${esc(c)}</pre></div>`;
  const CONN = t => `from hana_ml import dataframe

HANA_HOST = "${t.host}"
HANA_USER = "${t.user}"
HANA_PASSWORD = "${t.pw}"

cc = dataframe.ConnectionContext(address=HANA_HOST, port=443, user=HANA_USER, password=HANA_PASSWORD, encrypt=True)
print("SAP HANA Cloud", cc.hana_version())
print("Current schema:", cc.get_current_schema())`;
  function exBody(id, t) {
    const sp = 'MyDevSpace';
    if (id === 'gs') return `<p>In this workbook you work with Python in a Jupyter notebook in SAP Business Application Studio. The notebook talks to <b>your trial database</b> with the SAP HANA Python client <span class="mono">hana-ml</span>: the data and the machine learning stay in SAP HANA Cloud, Python only sends SQL and receives results.</p>
      <h4>1. Your connection details</h4>${creds(t)}
      <h4>2. Prepare SAP Business Application Studio</h4><ol><li>Open <a href="#/bas" id="htBas">SAP Business Application Studio</a> and start the dev space ${mm(sp)} (any dev space with the Python tools works).</li>
      <li>Create the folder ${mm('~/projects/hana-trial')} and in it the notebook ${mm('getting-started.ipynb')} (kernel Python).</li></ol>
      <h4>3. Install the client and connect</h4><p>First cell:</p>${code('gs-pip', '!pip install hana-ml pandas')}<p>Second cell (your values are already filled in):</p>${code('gs-conn', CONN(t))}
      <p>You should see the version of SAP HANA Cloud and your user's schema <span class="mono">${esc(t.user)}</span>.</p>
      <h4>4. Look at the data</h4><p>The workbook created the table <span class="mono">GX_TRANSACTIONS</span> in your schema: payment transactions, with the column <span class="mono">FRAUD</span> = 1 for fraudulent ones.</p>
      ${code('gs-data', `df = cc.table("GX_TRANSACTIONS")
print("Rows:", df.count())
df.head(5).collect()`)}
      ${code('gs-agg', `df.agg([("count", "TRANSACTION_ID", "N")], group_by="TYPE").collect()`)}
      <p>A HANA DataFrame is only a SELECT statement: <span class="mono">collect()</span> runs it and brings the rows to pandas. Keep the notebook open: the AutoML exercise continues with the same connection.</p>`;
    return `<p>AutoML in the SAP HANA Predictive Analysis Library (PAL) tries many <i>pipelines</i> (preprocessing steps plus an algorithm with its settings) and keeps the best one. It runs inside the database: <span class="mono">AutomaticClassification</span> in Python calls the procedures <span class="mono">_SYS_AFL.PAL_AUTOML_FIT</span>, <span class="mono">PAL_PIPELINE_PREDICT</span> and <span class="mono">PAL_PIPELINE_SCORE</span>.</p>
      <p>Goal: predict <span class="mono">FRAUD</span> for a transaction. Work in a new notebook ${mm('~/projects/hana-trial/automl.ipynb')} (or continue in getting-started.ipynb).</p>
      <h4>1. Connect</h4>${code('ml-conn', CONN(t))}
      <h4>2. Split the data into training and test data</h4><p>Fraud is rare, so split <i>stratified</i> on FRAUD: both parts keep the same share of fraud.</p>
      ${code('ml-split', `from hana_ml.algorithms.pal.partition import train_test_val_split

df = cc.table("GX_TRANSACTIONS")
train, test, _ = train_test_val_split(data=df, id_column="TRANSACTION_ID", partition_method="stratified",
    stratified_column="FRAUD", training_percentage=0.7, testing_percentage=0.3, validation_percentage=0.0, random_seed=23)
print("Training rows:", train.count(), " Test rows:", test.count())`)}
      <h4>3. Let AutoML find the best pipeline</h4><p>F1 score balances precision and recall, which suits rare classes. <span class="mono">config_dict="light"</span> keeps the search small.</p>
      ${code('ml-fit', `from hana_ml.algorithms.pal.auto_ml import AutomaticClassification

auto_c = AutomaticClassification(generations=2, population_size=5, offspring_size=5,
    scorings={"F1_SCORE": 1.0}, config_dict="light", fold_num=5, random_seed=1)
auto_c.fit(data=train, key="TRANSACTION_ID", label="FRAUD")
auto_c.best_pipeline_.collect()`)}
      <p>Each row of <span class="mono">best_pipeline_</span> is a pipeline as JSON with its cross-validation scores; ID 0 is the best one and is the trained model.</p>
      <h4>4. Score and predict</h4>${code('ml-score', `result, stats = auto_c.score(data=test, key="TRANSACTION_ID", label="FRAUD")
stats.collect()`)}
      ${code('ml-predict', `pred = auto_c.predict(data=test.deselect("FRAUD"), key="TRANSACTION_ID")
pred.agg([("count", "TRANSACTION_ID", "N")], group_by="SCORES").collect()`)}
      <p><span class="mono">SCORES</span> is the predicted class (0 or 1) and <span class="mono">CONFIDENCE</span> how sure the model is. Compare the statistics: ACCURACY is high even for a weak model because fraud is rare, so read RECALL and PRECISION of class 1.</p>
      <h4>5. Optional: look into the database</h4><p>The tables that AutoML wrote are in your schema (AUTOML_BEST_PIPELINES_1, AUTOML_MODEL_1 ...). <span class="mono">cc.sql("SELECT TABLE_NAME FROM TABLES WHERE SCHEMA_NAME = CURRENT_SCHEMA").collect()</span> lists them.</p>`;
  }
  function question(k) {
    const t = T(); const q = Q[k]; const a = t.wb.ans[k];
    const res = a ? (a.ok ? `<div class="ht-ok" id="htRes-${k}">${I('message-success')} Correct.</div>` : `<div class="ht-bad" id="htRes-${k}">${I('message-error')} Not quite. ${esc(q.hint)}</div>`) : '';
    const inp = q.kind === 'text' ? `<input class="ht-ans" id="htAns-${k}" value="${esc(a ? a.v : '')}">` : q.opts.map(o => `<label class="ht-opt"><input type="radio" name="htq-${k}" value="${esc(o)}" ${a && a.v === o ? 'checked' : ''}> <span class="mono">${esc(o)}</span></label>`).join('');
    return `<div class="ht-q" data-q="${k}"><h4>${I('question-mark')} Validation question</h4><p>${esc(q.q)}</p>${inp}<div><ui5-button id="htSubmit-${k}" data-cb="${cb(() => {
      const v = q.kind === 'text' ? $('#htAns-' + k).value : (($(`input[name="htq-${k}"]:checked`) || {}).value || '');
      if (!v) { toast('Answer the question first'); return; } const ok = q.ok(v); t.wb.ans[k] = { v, ok, at: new Date().toISOString() }; save(); emit('htrial', { op: 'answer', ex: k, ok }); render(); })}">Submit Answer</ui5-button></div>${res}</div>`;
  }
  const done = k => !!(T().wb.ans[k] && T().wb.ans[k].ok);
  function needLogin() { return `<div class="ht-login"><h2>Log on first</h2><p><a href="#/hana-trial/login">Log on</a> with the username and password of your basic trial.</p></div>`; }
  function workbooks() {
    const t = T(); const n = EX.filter(e => done(e.id)).length + (done('kc') ? 1 : 0);
    return `<div class="ht-wbs"><h2>Workbooks</h2><div class="ht-card" id="htWb" data-cb="${cb(() => go('#/hana-trial/wb'))}"><div class="ht-card-i">${I('course-book')}</div><div><b>${esc(WBNAME)}</b><div class="small muted">${EX.length} exercises · ${n}/${EX.length + 1} validations passed</div></div></div></div>`;
  }
  function overview() {
    const t = T();
    return `<div class="ht-wbo"><h2>${esc(WBNAME)}</h2><p>Learn SAP HANA Cloud hands-on: connect to your own database, explore data with Python and train a machine learning model inside the database. Every exercise ends with a validation question.</p>
      <ui5-button design="Emphasized" id="htStartWb" data-cb="${cb(() => { t.wb.started = true; save(); emit('htrial', { op: 'start' }); go('#/hana-trial/wb/gs'); })}">${t.wb.started ? 'Continue Workbook' : 'Start Workbook'}</ui5-button>
      <h3>Exercises overview</h3><table class="ht-ovt"><tr><th>Exercise</th><th>Topic</th><th>Time</th><th>Status</th></tr>${EX.map(e => `<tr><td><a href="#/hana-trial/wb/${e.id}">${esc(e.t)}</a></td><td>${esc(e.grp)}</td><td>${e.mins} min</td><td>${done(e.id) ? 'Completed' : t.wb.started ? 'Not completed' : 'Not started'}</td></tr>`).join('')}
      <tr><td><a href="#/hana-trial/wb/kc">Knowledge Check</a></td><td>Wrap-up</td><td>2 min</td><td>${done('kc') ? 'Completed' : 'Not completed'}</td></tr></table></div>`;
  }
  function learning(id) {
    const t = T(); if (!t.wb.started) { t.wb.started = true; save(); emit('htrial', { op: 'start' }); }
    const ex = EX.find(e => e.id === id); emit('htrial', { op: 'open', ex: id });
    const tree = EX.map(e => `<div class="ht-grp"><div class="ht-gh" data-cb="${cb(() => { t.wb.open[e.id] = !t.wb.open[e.id]; save(); render(); })}">${I(t.wb.open[e.id] ? 'navigation-down-arrow' : 'navigation-right-arrow')} ${esc(e.grp)}</div>${t.wb.open[e.id] ? `<a class="ht-leaf ${e.id === id ? 'on' : ''}" id="htEx-${e.id}" href="#/hana-trial/wb/${e.id}">${done(e.id) ? I('accept') : I('learning-assistant')} ${esc(e.t)}</a>` : ''}</div>`).join('')
      + `<a class="ht-leaf top ${id === 'kc' ? 'on' : ''}" id="htEx-kc" href="#/hana-trial/wb/kc">${done('kc') ? I('accept') : I('question-mark')} Knowledge Check</a>`;
    const body = id === 'kc' ? `<h2>Knowledge Check</h2><p>Congratulations! You explored the embedded machine learning of SAP HANA Cloud. You can keep working on this workbook until your trial ends on ${esc(new Date(Date.parse(t.at) + DAYS * 864e5).toLocaleDateString())}.</p>${question('kc')}`
      : `<h2>${esc(ex.t)}</h2><div class="small muted">${esc(ex.grp)} · about ${ex.mins} minutes</div>${exBody(id, t)}${question(id)}${id === 'gs' ? `<p><a href="#/hana-trial/wb/ml" id="htNext">Next: Machine Learning: AutoML Introduction</a></p>` : id === 'ml' ? `<p><a href="#/hana-trial/wb/kc" id="htNext">Next: Knowledge Check</a></p>` : ''}`;
    return `<div class="ht-lc"><div class="ht-side"><div class="ht-views"><span class="on">Learning Content</span><span data-cb="${cb(() => go('#/hana-trial/wb'))}">Overview</span></div>${tree}</div><div class="ht-main" id="htMain">${body}</div></div>`;
  }

  function page(ctx) {
    const t = T(); const p = ctx.parts[0] || ''; let html;
    if (!p) html = t.user && !ctx.q.again ? (t.signed ? workbooks() : donePage()) : regPage();
    else if (p === 'register') html = regPage();
    else if (p === 'done') html = donePage();
    else if (p === 'mail') html = mailPage();
    else if (p === 'login') html = loginPage();
    else if (!t.user) html = regPage();
    else if (!t.signed || expired()) html = expired() ? loginPage() : needLogin();
    else if (p === 'workbooks') html = workbooks();
    else if (p === 'wb' && !ctx.parts[1]) html = overview();
    else if (p === 'wb') html = learning(['gs', 'ml', 'kc'].includes(ctx.parts[1]) ? ctx.parts[1] : 'gs');
    else html = workbooks();
    const user = t.signed && t.user ? `<span class="ht-u">${I('person-placeholder')} ${esc(t.user)} <a href="#/hana-trial" data-cb="${cb(() => { t.signed = false; save(); go('#/hana-trial/login'); })}">Log Off</a></span>` : '';
    return { full: true, cls: 'ht-page', title: 'SAP HANA Cloud Trial', html: `<div class="ht"><div class="ht-top"><a href="#/hana-trial" class="ht-brand">${I('database')} SAP HANA Cloud <span>Basic Trial</span></a>${t.signed ? '<a href="#/hana-trial/workbooks">Workbooks</a>' : ''}${t.user ? '<a href="#/hana-trial/mail">Mailbox</a>' : ''}<span class="ht-sp"></span>${user}</div><div class="ht-body">${html}</div></div>` };
  }
  const mm = x => (window.PR && PR.m ? PR.m(x) : esc(x));
  const I = n => `<ui5-icon name="${n}"></ui5-icon>`;
  Products['hana-trial'] = { title: 'SAP HANA Cloud Trial', homeHash: '#/hana-trial', page };
  if (typeof SWITCH !== 'undefined') SWITCH.splice(SWITCH.length - 2, 0, { t: 'HANA Cloud Trial', s: 'Basic trial workbook (AutoML)', i: 'database', h: '#/hana-trial' });
  window.HTRIAL = { insts, db, st: T, Q, WBNAME };
})();
