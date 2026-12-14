/* Practice items, phase 2 (part 4): the SAP Build Process Automation mission "Invoice Processing and Approval" (spa-dox-*):
   a business process project Invoice Approval with a start form, an automation that reads an invoice with a Document
   Information Extraction template, a decision that finds the approver, approval and notification forms, then release,
   deploy, run, My Inbox and monitoring. Steps are short summaries of SAP's tutorials; checks read the project in S.build
   and the events the screens report (dox-tpl, auto-test, proc-start, task-done). Every name is fixed (PR.L, area spadox). */
'use strict';
(function () {
  if (!window.PR) return;
  const L = PR.L; const m = PR.m;
  const PROC = 'Get Invoice Details'; const FORM = 'Invoice Request Form'; const AUTO = 'Extract Invoice Data'; const TPL = 'ABCSchema';
  const DEC = 'Determine Approver'; const APF = 'Invoice Approval Form'; const NOK = 'Invoice Approval Notification Form'; const NREJ = 'Invoice Reject Notification Form';
  const FILE = 'sample-invoice-abc.pdf'; const PATH = 'C:\\Users\\learner\\Downloads\\' + FILE;
  const ME = () => { try { return S.me.email || 'learner@example.com'; } catch (e) { return 'learner@example.com'; } }; // S may not exist yet while the items load

  /* ---------- reading the project ---------- */
  const proj = () => ((S.build || {}).projects || []).find(p => p.name === L.spaproj && p.type === 'Process');
  const art = (kind, name) => { const p = proj(); return p && (p.artifacts || []).find(a => a.kind === kind && a.name === name); };
  const saved = a => !!a && !a._dirty;
  const walk = l => (l || []).flatMap(s => [s, ...walk((s.outs || {}).Approve), ...walk((s.outs || {}).Reject), ...((s.branches || []).flatMap(b => walk(b.steps))), ...walk((s.def || {}).steps)]);
  const steps = () => { const a = art('Process', PROC); return a ? walk(a.steps) : []; };
  const stepOf = (type, ref) => steps().find(s => s.type === type && ref && s.ref === ref.id);
  const fieldsOf = f => (f && f.fields) || [];
  const fld = (f, label, type) => fieldsOf(f).find(x => x.label === label && (!type || x.type === type));
  const dtOk = (name, want) => { const d = art('Data Type', name); return !!d && want.every(([n, t]) => (d.fields || []).some(f => f.name === n && f.type === t)); };
  const auto = () => art('Automation', AUTO);
  const auStep = (name) => ((auto() || {}).steps || []).find(s => s.name === name);
  const bound = (v, re) => re.test(String(v || ''));
  const tpl = () => art('Document Template', TPL);
  const goProj = () => { const p = proj(); go(p ? `#/build/project/${p.id}` : '#/build/lobby'); };
  const goArt = (kind, name) => () => { const p = proj(); const a = art(kind, name); if (p && a && SB.pa) SB.pa.openArt(p, a); else goProj(); };
  const SM = `<a href="#" onclick="DAI_SAMPLE('${FILE}');return false">${FILE}</a>`;
  const MAP = (rows) => `<table class="pr-mini"><tr><th>Field</th><th>Process content</th></tr>${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${b}</td></tr>`).join('')}</table>`;

  /* ===================== 1. project, process and start form ===================== */
  PR.tut('spa-dox-create-process', {
    about: `The first part of the invoice mission: a business process project ${m(L.spaproj)} in SAP Build (subaccount ${m(L.build)}), the process ${m(PROC)} and the start form ${m(FORM)}.`,
    steps: [
      { t: `Create the project ${L.spaproj}`, d: `Lobby › <b>Create</b> › <b>Build an Automated Process</b> › <b>Business Process</b>. Project Name ${m(L.spaproj)}, Short Description <i>The process to extract information from an invoice and get the needed approvals</i>, Create. If it already exists from an earlier try, open it.`, go: '#/build/lobby', ok: () => !!proj() },
      { t: `Create the process ${PROC}`, d: `In the new project the Create Process dialog opens: Name ${m(PROC)}, Description <i>Process to approve invoices</i>. The identifier fills in. (Already made? Overview › Create › Process.)`, go: goProj, ok: () => !!art('Process', PROC) },
      { t: 'Add the start form', d: `In the process choose <b>Add a Trigger › Submit a Form › Blank form</b>: Name ${m(FORM)}, Description <i>Form to start the process</i>. Open the editor and add: Headline 1 <i>Invoice Request Form</i>, Paragraph <i>Please provide the following details to start the process</i>, Text ${m('Employee Name')} (Required), Text ${m('File Path')} (Required), Date ${m('Current Date')} (Required). Save.`, go: goArt('Process', PROC),
        ok: () => { const a = art('Process', PROC); const f = art('Form', FORM); return !!a && !!f && (a.triggers || []).some(t => t.kind === 'Form' && t.ref === f.id) && ['Employee Name', 'File Path', 'Current Date'].every(l => { const x = fld(f, l); return x && x.req; }) && !!fld(f, 'Current Date', 'Date') && saved(f); } },
    ],
  });

  /* ===================== 2. automation with Document Information Extraction ===================== */
  PR.tut('spa-dox-create-automation', {
    about: `An automation ${m(AUTO)} reads the invoice with a document template (Document Information Extraction) and hands the data to the process. Download the invoice first: ${SM}.`,
    use: [['Document template', `${m(TPL)} with schema ${m(TPL)}; SAP Build keeps the schema and template in SAP Document AI of ${m(L.aidev)} (instance doc-ai, client default)`], ['Test file path', m(PATH)]],
    steps: [
      { t: `Create the automation ${AUTO}`, d: `In ${m(PROC)} choose <b>+</b> after the trigger › <b>Automation › Blank Automation</b>. Confirm the agent version (the registered one, Windows), Name ${m(AUTO)}, Create, Save.`, go: goArt('Process', PROC), ok: () => !!auto() && !!stepOf('Automation', auto()) },
      { t: 'Create the data type Invoice', d: `Overview › <b>Create › Data Type</b>: Name ${m('Invoice')}. Fields ${m('DocumentNumber')} String, ${m('GrossAmount')} Number, ${m('SenderName')} String. Save.`, go: goProj, ok: () => dtOk('Invoice', [['DocumentNumber', 'String'], ['GrossAmount', 'Number'], ['SenderName', 'String']]) },
      { t: 'Input and output parameters', d: `Open ${m(AUTO)} › Automation Details › <b>Input/Output</b>: input ${m('FilePath')} (String, description <i>full path of the invoice PDF</i>), output ${m('InvoiceDetails')} of type ${m('Invoice')}. Save.`, go: goArt('Automation', AUTO),
        ok: () => { const a = auto(); return !!a && (a.io.in || []).some(i => i.name === 'FilePath' && i.type === 'String') && (a.io.out || []).some(o => o.name === 'InvoiceDetails' && o.type === 'Invoice'); } },
      { t: `Create the document template ${TPL}`, d: `Download ${SM}. Overview › <b>Create › Document Template</b>: Create a New Template, Name ${m(TPL)}, upload the PDF, document type Invoice, schema <b>New</b> named ${m(TPL)}, header fields ${m('documentNumber')} string, ${m('grossAmount')} number, ${m('senderName')} string. Add. The Document Information Extraction SDK is added as a dependency.`, go: goProj,
        ok: x => { const t = tpl(); const s = t && SB.pa.doxState(t); return !!s && ['documentNumber', 'grossAmount', 'senderName'].every(n => s.fields.some(f => f.name === n)) && (x.did('dox-tpl') || !!t); } },
      { t: 'Annotate the template', d: `Open ${m(TPL)}, choose <b>Refresh</b> until the document is ready, then <b>Open Template Editor</b>. In SAP Document AI choose <b>Edit</b>, select ${m('174221')} › documentNumber, ${m('ABC Communication')} › senderName, ${m('220.00')} › grossAmount (Apply after each), then <b>Save</b>. Back in SAP Build, Refresh: all three fields show Annotated.`, go: goArt('Document Template', TPL),
        ok: () => { const t = tpl(); const s = t && SB.pa.doxState(t); return !!s && s.fields.length >= 3 && s.done === s.fields.length; } },
      { t: 'Build the automation', d: `In ${m(AUTO)}: drag <b>Extract Data (Template)</b> in, <b>Add Document Template</b> › Choose a template from the current project › ${m(TPL)}; documentPath ${m('FilePath')}. Drag the data type <b>Invoice</b> in (Create Invoice variable): map DocumentNumber ${m('extractedData.documentNumber')}, GrossAmount ${m('extractedData.grossAmount')}, SenderName ${m('extractedData.senderName')}, output ${m('myInvoiceData')}. Add <b>Log Message</b> with message ${m('myInvoiceData')}. Save.`, go: goArt('Automation', AUTO),
        ok: () => { const e = auStep('Extract Data (Template)'); const c = auStep('Create Invoice variable'); const l = auStep('Log Message'); return !!e && e.params.template === TPL && bound(e.params.documentPath, /FilePath/) && !!c && c.out === 'myInvoiceData' && ['documentNumber', 'grossAmount', 'senderName'].every(k => Object.values(c.params || {}).some(v => String(v).includes(k))) && !!l && bound(l.params.message, /myInvoiceData/); } },
      { t: 'Pass the data out', d: `Select <b>End</b>: output ${m('InvoiceDetails')} = ${m('myInvoiceData')}. Save.`, go: goArt('Automation', AUTO), ok: () => bound(((auto() || {}).endMap || {}).InvoiceDetails, /myInvoiceData/) && saved(auto()) },
      { t: 'Map the input in the process', d: `Back in ${m(PROC)}, select the automation step › Inputs: ${m('FilePath')} = process content ${m(FORM + ' › File Path')}. Save.`, go: goArt('Process', PROC), ok: () => { const s = stepOf('Automation', auto()); return !!s && bound(((s.cfg || {}).map || {}).FilePath, /File Path/) && saved(art('Process', PROC)); } },
      { t: 'Test the automation', d: `Open ${m(AUTO)} › <b>Test</b>: agent LAPTOP-7F3KQ2, FilePath ${m(PATH)}. The log shows the invoice data: 174221, 220, ABC Communication.`, go: goArt('Automation', AUTO),
        ok: x => x.did('auto-test', e => e.auto === AUTO && e.ok && e.outs && e.outs.InvoiceDetails && String(e.outs.InvoiceDetails.DocumentNumber) === '174221') },
    ],
  });

  /* ===================== 3. decision ===================== */
  PR.tut('spa-dox-create-decision', {
    about: `A decision ${m(DEC)} reads the sender of the invoice and returns who approves it (an e-mail address).`,
    use: [['Your approver e-mail', `${m(ME())} (your MyBTP user, so the task lands in your inbox)`]],
    steps: [
      { t: `Add the decision ${DEC}`, d: `In ${m(PROC)} choose <b>+</b> after ${m(AUTO)} › <b>Decision › Blank Decision</b>: Name ${m(DEC)}, Description <i>Decision to determine who could approve the invoice</i>. Open the editor: input ${m('Invoice Parameter')} of type ${m('Invoice')}. Create the data type ${m('Approver')} (field ${m('eMail')} String) and the output ${m('Approver Output')} of type Approver. Save.`, go: goArt('Process', PROC),
        ok: () => { const d = art('Decision', DEC); return !!d && !!stepOf('Decision', d) && dtOk('Approver', [['eMail', 'String']]) && (d.inputs || []).some(i => i.name === 'Invoice Parameter' && i.type === 'Invoice') && !!d.out && d.out.name === 'Approver Output' && d.out.type === 'Approver'; } },
      { t: 'Create the decision table', d: `Rules › <b>Add Rule</b> › Decision Table ${m('DT Determine Approver')}: condition Invoice Parameter › SenderName, result Approver Output › eMail. Rows: ${m("EXISTSIN['ABC Communication']")} → ${m(`'${ME()}'`)}; ${m("EXISTSIN['Telecommunications']")} → ${m("'jane.doe@example.com'")}. Keep the quotes. Save.`, go: goArt('Decision', DEC),
        ok: () => { const p = proj(); const d = art('Decision', DEC); if (!d || !d.out || !(d.rules || []).length) return false; try { const r = SB.pa.runDecision(p, d, { 'Invoice Parameter': { SenderName: 'ABC Communication', DocumentNumber: '174221', GrossAmount: 220 } }).res['Approver Output']; return !!r && String(r.eMail || r).toLowerCase() === ME().toLowerCase() && saved(d); } catch (e) { return false; } } },
      { t: 'Map the input in the process', d: `In ${m(PROC)} select the decision › Inputs: ${m('Invoice Parameter')} = process content ${m(AUTO + ' › InvoiceDetails')}. The output is ${m('eMail')}. Save.`, go: goArt('Process', PROC),
        ok: () => { const s = stepOf('Decision', art('Decision', DEC)); return !!s && bound(((s.cfg || {}).map || {})['Invoice Parameter'], /InvoiceDetails/) && saved(art('Process', PROC)); } },
    ],
  });

  /* ===================== 4. approval and notification forms ===================== */
  const IV = AUTO + ' › InvoiceDetails.';
  PR.tut('spa-dox-forms', {
    about: `An approval form for the approver, and two notification forms for the requester: one for Approve, one for Reject.`,
    steps: [
      { t: `Approval form ${APF}`, d: `<b>+</b> after ${m(DEC)} › <b>Approval › Blank Approval</b>: Name ${m(APF)}. Editor: Headline 1 <i>Invoice Approval</i>, Paragraph <i>Invoice Details</i>, all Read Only: Text ${m('Company Name')}, Text ${m('Invoice Number')}, Number ${m('Gross Amount')}, Text ${m('Employee Name')}. Save. In the process, General: Subject <i>Please approve the invoice</i> + ${m(IV + 'DocumentNumber')}; Users ${m(DEC + ' › eMail')}. Inputs:${MAP([['Company Name', m(IV + 'SenderName')], ['Invoice Number', m(IV + 'DocumentNumber')], ['Gross Amount', m(IV + 'GrossAmount')], ['Employee Name', m(FORM + ' › Employee Name')]])} Save.`, go: goArt('Process', PROC),
        ok: () => { const f = art('Approval Form', APF); const s = stepOf('Approval', f); const c = (s || {}).cfg || {}; const mp = c.map || {};
          return !!f && !!s && ['Company Name', 'Invoice Number', 'Gross Amount', 'Employee Name'].every(l => { const x = fld(f, l); return x && x.ro; }) && !!fld(f, 'Gross Amount', 'Number') && bound(c.subject, /DocumentNumber/) && bound(c.users, /eMail/) && bound(mp['Company Name'], /SenderName/) && bound(mp['Invoice Number'], /DocumentNumber/) && bound(mp['Gross Amount'], /GrossAmount/) && bound(mp['Employee Name'], /Employee Name/); } },
      { t: `Notification ${NOK} on Approve`, d: `<b>+</b> on the Approve path › <b>Form › Blank Form</b>: Name ${m(NOK)}. Editor: Headline 1 <i>Invoice Approval</i>, Paragraph <i>Your invoice has been approved.</i>, Text ${m('Invoice Number')} Read Only. Save. General: Subject <i>Approved Invoice:</i> + ${m(IV + 'DocumentNumber')}, Users ${m('Process Metadata › Process Started By')}. Inputs: Invoice Number = ${m(IV + 'DocumentNumber')}. Save.`, go: goArt('Process', PROC),
        ok: () => { const f = art('Form', NOK); const ap = stepOf('Approval', art('Approval Form', APF)); const s = ap && ((ap.outs || {}).Approve || []).find(x => x.ref === (f || {}).id); const c = (s || {}).cfg || {}; return !!s && !!fld(f, 'Invoice Number') && fld(f, 'Invoice Number').ro && bound(c.subject, /DocumentNumber/) && bound(c.users, /Process Started By/) && bound((c.map || {})['Invoice Number'], /DocumentNumber/); } },
      { t: `Notification ${NREJ} on Reject`, d: `Overview › ${m(NOK)} › <b>…</b> › <b>Duplicate</b>, Name ${m(NREJ)}. Change the Headline 1 to <i>Invoice Rejection</i> and the Paragraph to <i>Your invoice has been rejected</i>; keep Invoice Number. Save. In the process <b>+</b> on the Reject path › <b>Form</b> › ${m(NREJ)}: Subject <i>Rejected Invoice:</i> + DocumentNumber, Users Process Started By, Invoice Number input. Save the process.`, go: goProj,
        ok: () => { const f = art('Form', NREJ); const ap = stepOf('Approval', art('Approval Form', APF)); const s = ap && ((ap.outs || {}).Reject || []).find(x => x.ref === (f || {}).id); const c = (s || {}).cfg || {}; return !!s && !!fld(f, 'Invoice Number') && fieldsOf(f).some(x => /Rejection/i.test(x.text || '')) && bound(c.subject, /DocumentNumber/) && bound(c.users, /Process Started By/) && saved(art('Process', PROC)); } },
    ],
  });

  /* ===================== 5. release, deploy, run, inbox, monitor ===================== */
  const deployed = () => { const p = proj(); return p && (p.versions || []).find(v => v.state === 'Deployed' && (v.envs || []).includes('Public')); };
  PR.tut('spa-dox-run-process', {
    about: `Release and deploy ${m(L.spaproj)} to the ${m('Public')} environment, start it with the form link, approve the invoice in My Inbox and follow it in Monitoring.`,
    use: [['Start form values', `Employee Name: your name · File Path: ${m(PATH)} · Current Date: today`]],
    steps: [
      { t: 'Release the project', d: `Check the Design Console shows 0 issues, then <b>Release</b> (version comment optional). The first version is 1.0.0.`, go: goProj, ok: () => { const p = proj(); return !!p && (p.versions || []).length > 0; } },
      { t: 'Deploy to Public', d: `From the released version choose <b>Deploy</b>, environment <b>Public</b>, Deploy. The status changes to Deployed.`, go: goProj, ok: () => !!deployed() },
      { t: 'Run the process from the form link', d: `In the deployed version open ${m(PROC)} and select the trigger ${m(FORM)}: copy the <b>Form Link</b> and open it in the browser (or Overview › Triggers › Open Form). Fill it in (File Path ${m(PATH)}) and Submit.`, go: goArt('Process', PROC), ok: x => x.did('proc-start', e => e.project === L.spaproj && e.status !== 'Erroneous') },
      { t: 'Approve in My Inbox', d: `Lobby › <b>My Inbox</b> icon (top right). Select <i>Please approve the invoice 174221</i>, check the details, then <b>Approve</b> (or Reject, Claim, Show Log). The notification task <i>Approved Invoice: 174221</i> appears next; Submit it to finish.`, go: '#/workzone/site/site1/app/c3', ok: x => x.did('task-done', e => e.kind === 'Approval' && e.proc === PROC) },
      { t: 'Monitor the process and the automation', d: `Monitoring › <b>Process and Workflow Instances</b> › the ${m(PROC)} instance (set Status to include Completed): read the Logs and the Context. Then <b>Automation Jobs</b>: ${m(AUTO)} ran Successful.`, go: '#/build/monitoring/instances', ok: x => x.visited(/^#\/build\/monitoring\/instances\/./) && x.visited(/^#\/build\/monitoring\/jobs/) },
      { t: 'Optional: the sample from the Store', d: `Store › search <i>Invoice</i>: SAP's sample content can be added as a new project with Create. MyBTP's store has the related package <i>Invoice Processing with Document Information Extraction</i>. Mark this step done when you have looked.`, go: '#/build/store', manual: true },
    ],
  });
})();
