/* Practice phase 7c: hana-cloud-trial-basic-automl (area 'hana'). The basic trial is its own small product
   (hana-trial.js): registration, welcome email, log on, workbook with Learning Content view; the exercises run in a
   notebook in Business Application Studio with hana_ml against the trial database. Checks read the events htrial
   (register, login, start, open, answer), py-hana (connect, exec on the trial instance) and pal (automl-fit,
   pipeline-score, pipeline-predict). */
'use strict';
(function () {
  if (!window.PR) return;
  const m = PR.m;
  const TR = () => (typeof S !== 'undefined' && S && S.htrial) || {};
  const ans = k => !!((TR().wb || {}).ans || {})[k] && TR().wb.ans[k].ok;
  const trialHana = (x, f) => x.did('py-hana', e => e.inst === 'SAP HANA Cloud basic trial' && (!f || f(e)));
  const pal = (x, op) => x.did('pal', e => e.op === op);
  PR.tut('hana-cloud-trial-basic-automl', {
    about: 'Register for the SAP HANA Cloud basic trial, open its workbook, connect from a Jupyter notebook in Business Application Studio with hana-ml, and train a fraud detection model with AutoML inside the database.',
    learn: ['What the SAP HANA Cloud basic trial gives you (a database for 30 days, no BTP account)', 'Connecting from Python with hana_ml ConnectionContext', 'HANA DataFrames: SQL that runs in the database', 'Stratified train/test split with PAL_PARTITION', 'AutoML: AutomaticClassification, best pipelines, F1 score', 'Scoring and predicting with the trained pipeline'],
    use: [['Trial', `${m('#/hana-trial')} (product switcher › HANA Cloud Trial); register with any name and email`], ['Workbook', m('Basic Trial - Introduction to SAP HANA Cloud')],
      ['Credentials', 'the username (TRIAL_...) and password shown after registration and in the welcome email (Mailbox)'], ['Dev space', `${m('MyDevSpace')} in SAP Business Application Studio`],
      ['Notebooks', `${m('~/projects/hana-trial/getting-started.ipynb')} and ${m('~/projects/hana-trial/automl.ipynb')} (kernel Python)`], ['Table', `${m('GX_TRANSACTIONS')} in your trial user's schema (created by the workbook)`]],
    steps: [
      { t: 'Register for an SAP HANA Cloud basic trial', d: `Open the <a href="#/hana-trial">SAP HANA Cloud basic trial page</a>, fill in the registration and submit. Note the username and password; the welcome email in the Mailbox has them too.`, go: '#/hana-trial',
        ok: x => x.did('htrial', e => e.op === 'register') || (!!TR().user && x.visited(/^#\/hana-trial\/(done|mail)/)) },
      { t: 'Start your basic trial and open the workbook', d: `Click <b>Start your basic trial!</b>, log on with your username and password, open the workbook ${m('Basic Trial - Introduction to SAP HANA Cloud')} and click <b>Start Workbook</b>.`, go: '#/hana-trial/login',
        ok: x => x.did('htrial', e => e.op === 'login') && (x.did('htrial', e => e.op === 'start') || !!(TR().wb || {}).started) },
      { t: 'Getting Started: connect from Business Application Studio', d: `In the Learning Content view open <b>Getting Started and Introduction › Getting Started</b>. Follow it: in ${m('MyDevSpace')} create ${m('~/projects/hana-trial/getting-started.ipynb')}, run ${m('!pip install hana-ml pandas')}, connect with the cell that holds your credentials and look at ${m('GX_TRANSACTIONS')}.`, go: '#/hana-trial/wb/gs',
        ok: x => trialHana(x, e => e.op === 'connect') && trialHana(x, e => e.op === 'exec' && /GX_TRANSACTIONS/i.test(e.sql || '')) },
      { t: 'Answer the Getting Started validation question', d: 'Back in the workbook, answer the validation question at the end of Getting Started and click Submit Answer.', go: '#/hana-trial/wb/gs', ok: () => ans('gs') },
      { t: 'AutoML: split the data and find the best pipeline', d: `Open <b>Machine Learning: AutoML Introduction</b>. Split ${m('GX_TRANSACTIONS')} stratified on FRAUD (70/30) with ${m('train_test_val_split')}, then run ${m('AutomaticClassification(...).fit(data=train, key="TRANSACTION_ID", label="FRAUD")')} and look at ${m('best_pipeline_')}.`, go: '#/hana-trial/wb/ml',
        ok: x => trialHana(x, e => e.op === 'exec' && /PAL_PARTITION/.test(e.sql || '')) && pal(x, 'automl-fit') },
      { t: 'Score and predict on the test data', d: `Run ${m('auto_c.score(data=test, key="TRANSACTION_ID", label="FRAUD")')} and ${m('auto_c.predict(data=test.deselect("FRAUD"), key="TRANSACTION_ID")')}. Read RECALL and PRECISION of class 1, not only ACCURACY.`, go: '#/hana-trial/wb/ml',
        ok: x => pal(x, 'pipeline-score') && pal(x, 'pipeline-predict') },
      { t: 'Answer the AutoML validation question', d: 'Answer the validation question at the end of the AutoML exercise.', go: '#/hana-trial/wb/ml', ok: () => ans('ml') },
      { t: 'Knowledge check', d: 'Open <b>Knowledge Check</b> in the Learning Content view and answer the last question.', go: '#/hana-trial/wb/kc', ok: () => ans('kc') },
    ],
  });
})();
