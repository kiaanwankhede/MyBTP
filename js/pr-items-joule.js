/* Practice challenges from MyNotes "SAP Joule" chapters 17 (10 Joule skill assignments) and 18 (10 Joule agent assignments).
   Each challenge has the brief and "done when" test of the chapter as steps with checks, and the build guide as hints.
   They run against the practice S/4HANA Cloud and SuccessFactors systems (js/sb-s4.js) in Joule Studio, classic edition. */
'use strict';
(function () {
  if (!window.PR) return;
  const NOTES = 'https://kiaanwankhede.github.io/MyNotes/#sap-joule-';
  const BOOK_S = { t: 'Chapter 17, 10 Joule skill assignments', url: NOTES + 'practice-joule-skills' };
  const BOOK_A = { t: 'Chapter 18, 10 Joule agent assignments', url: NOTES + 'practice-joule-agents' };
  const code = s => `<span class="mono">${esc(s)}</span>`;
  const B = () => S.build || {};
  const JT = 'Joule Agent and Skill';
  const jps = () => (B().projects || []).filter(p => p.type === JT);
  const arts = kind => jps().flatMap(p => (p.artifacts || []).filter(a => a.kind === kind).map(a => ({ p, a })));
  const walkS = (list, fn) => (list || []).forEach(s => { fn(s); walkS(s.ok, fn); (s.outs || []).forEach(o => walkS(o.steps, fn)); (s.branches || []).forEach(b => walkS(b.steps, fn)); if (s.def) walkS(s.def.steps, fn); });
  const stepsOf = a => { const l = []; walkS(a.steps, s => l.push(s)); return l; };
  const actOf = st => { const x = (B().actions || []).find(y => y.id === (st.cfg || {}).proj); return x && (x.acts || []).find(y => y.id === st.cfg.act); };
  const calls = (a, spec, set, method) => stepsOf(a).some(st => { if (st.type !== 'Call Action') return false; const ac = actOf(st); return ac && ac.spec === spec && (!set || ac.set === set) && (!method || ac.method === method); });
  const skillFor = (spec, set, method) => arts('Joule Skill').find(({ a }) => calls(a, spec, set, method));
  const has = (a, type) => stepsOf(a).some(s => s.type === type);
  const proj = (spec, dest, method, set) => (B().actions || []).find(x => x.spec === spec && (!dest || x.dest === dest) && x.status === 'Published' && (x.acts || []).some(ac => (!method || ac.method === method) && (!set || ac.set === set)));
  const deployedWith = o => !!o && (o.p.versions || []).some(v => v.state === 'Deployed' && (v.snap || []).some(x => x.id === o.a.id));
  const ran = (x, f) => x.did('joule', e => { try { return !!f(e); } catch (err) { return false; } });
  const api = (e, spec, set, code) => (e.steps || []).some(s => s.spec === spec && (!set || s.set === set) && (code == null || s.code === code));
  const failed = e => /request failed|The request failed|cannot help you/i.test(e.reply || '');
  const ok = e => !!(e.reply || '').trim() && !failed(e);
  const num = n => new RegExp(`\\b${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '[,.]?')}(?:[.,]0+)?\\b`);
  const S4 = () => SB.S4;
  const toolsOf = a => (a.tools || []).map(t => ({ t, s: (jps().flatMap(p => p.artifacts || []).find(y => y.id === t.ref)) })).filter(x => x.s);
  const agentWith = pred => arts('Joule Agent').find(({ a }) => pred(a));
  const usesSkill = (a, spec, set, method) => toolsOf(a).some(({ t, s }) => t.kind === 'Joule Skill' && calls(s, spec, set, method));
  const usesDocs = a => (a.tools || []).some(t => t.kind === 'Documents');
  const evsAfter = (x, i0, f) => x.evs ? (x.r.ev || []).slice(i0).some(f) : false;
  // index of the first event in the item's event list that matches f
  const firstIdx = (x, f) => (x.r.ev || []).findIndex(e => { try { return f(e); } catch (err) { return false; } });
  const confirmThenCreate = x => { const i = firstIdx(x, e => e.t === 'joule' && e.pend === 'confirm'); if (i < 0) return false; const before = (x.r.ev || []).slice(0, i).some(e => e.t === 's4-create'); return !before && evsAfter(x, i + 1, e => e.t === 's4-create'); };
  const BUILD = '#/build'; const ACT = '#/build/actions'; const CT = p => `#/build/control/${p}`;

  /* shared steps */
  const S_ACT = (spec, dest, label, method) => ({ t: `Action project for ${label}, published`, d: `In <b>Connectors › Actions</b> create an action project from <b>OData Destinations › ${dest}</b> (or SAP Business Accelerator Hub). Add the ${method === 'POST' ? 'create (POST)' : 'read'} operation you need, test it, then <b>Release</b> and <b>Publish to Library</b>.`, go: ACT, ok: () => !!proj(spec, null, method) });
  const S_DEPLOY = (find, what) => ({ t: `Release and deploy the ${what || 'skill'}`, d: 'In the project <b>Joule Practice</b> choose <b>Release</b>, then <b>Deploy</b> to the shared environment <b>Joule-Practice</b>. Set each destination variable to the destination listed under <b>All names for this exercise</b>. The deployed version must contain this artifact.', go: BUILD, ok: () => deployedWith(find()) });
  const S_PROJ = { t: 'A Joule project for your practice skills', d: `In the SAP Build lobby choose <b>Create › Joule Agent and Skill</b> (Joule Studio classic) and name the project <b>Joule Practice</b>. If it exists from an earlier challenge, open it. Keep all S1 to S10 skills and A1 to A10 agents in this one project: agents and launched skills can only use artifacts of their own project.`, go: BUILD, ok: () => jps().some(p => p.id !== 'p-badge') };

  /* ===================== Chapter 17: skills ===================== */
  PR.chal('joule-s1', { area: 'jsc', title: 'S1 · Business partner lookup', level: 'Foundational', book: BOOK_S,
    goal: '"Show me business partner 10100001." Read the business partner and return its name, role and address. An unknown ID gets a friendly "not found".',
    about: `Practice data: business partners ${code('10100001')}, ${code('10100002')}, ${code('17300001')} to ${code('17300003')} and ${code('10300001')} in the practice S/4HANA system (destination ${code('S4H_BUSINESS_PARTNER')}). Any other number is unknown.`,
    hints: ['One input, one Call Action that reads by key, a reply. Then decide what happens when the read fails.',
      `Action project from destination <b>S4H_BUSINESS_PARTNER</b> with <i>Retrieves business partner data by using business partner number</i> (the read by key) and <i>Get entities from related to_BusinessPartnerAddress</i>. In the skill: input ${code('BusinessPartnerID')}, two Call Actions, a Send Message.`,
      `Map the input to ${code('BusinessPartner')} in both actions. Reply: "BP {ID}: {BusinessPartnerFullName} (category {BusinessPartnerCategory}). Address: {StreetName}, {CityName}." For "not found", open the first Call Action's <b>Output</b> tab, add an error branch (404 or Any Error) with a friendly message.`],
    steps: [S_PROJ, S_ACT('bp', 'S4H_BUSINESS_PARTNER', 'business partners'),
      { t: 'Skill with an input that reads the business partner', d: 'Create a Joule skill with a business partner ID input and a <b>Call Action</b> on the by-key read.', go: BUILD, ok: () => { const o = skillFor('bp', 'A_BusinessPartner', 'GET'); return !!o && (o.a.ins || []).length > 0; } },
      { t: 'A valid ID shows name, role and address', d: 'Test (or ask Joule): "Show me business partner 10100001". The reply has the name and the address (street, city).', go: BUILD, ok: x => ran(x, e => api(e, 'bp', 'A_BusinessPartner', 200) && ok(e) && S4().bp.some(b => e.reply.includes(b.BusinessPartnerFullName) && e.reply.includes(b.addr[2]))) },
      { t: 'An unknown ID gets a friendly "not found"', d: 'Test with an unknown number, for example 99999999. The reply says so in plain words, not "Request Failed".', go: BUILD, ok: x => ran(x, e => api(e, 'bp', 'A_BusinessPartner', 404) && ok(e)) },
      S_DEPLOY(() => skillFor('bp', 'A_BusinessPartner', 'GET'))] });

  PR.chal('joule-s2', { area: 'jsc', title: 'S2 · Sales order status', level: 'Foundational', book: BOOK_S,
    goal: '"What\'s the status of sales order 12345?" Return status, net value, requested delivery date, delivery and billing status. A missing order is handled.',
    about: `Practice orders ${code('12345')}, ${code('12346')} and ${code('12347')} (destination ${code('S4H_SALES_ORDER')}). Status codes: A not yet processed, B partly processed, C completed.`,
    hints: ['Same shape as S1, with more fields in the reply.', `Action project from <b>S4H_SALES_ORDER</b> with <i>Get entity from A_SalesOrder by key</i>.`,
      `Read ${code('OverallSDProcessStatus')}, ${code('TotalNetAmount')} with ${code('TransactionCurrency')}, ${code('RequestedDeliveryDate')}, ${code('OverallDeliveryStatus')}, ${code('OverallBillingStatus')}. Error branch for 404. Stretch: a second action <i>to_Item</i> for the first lines.`],
    steps: [S_ACT('so', 'S4H_SALES_ORDER', 'sales orders'),
      { t: 'Skill that reads the sales order', d: 'A skill with the order number as input and a Call Action on the by-key read.', go: BUILD, ok: () => !!skillFor('so', 'A_SalesOrder', 'GET') },
      { t: 'Status, net value and dates shown', d: 'Test with 12345. The reply includes the net value and the requested delivery date.', go: BUILD, ok: x => ran(x, e => api(e, 'so', 'A_SalesOrder', 200) && ok(e) && S4().so.some(o => e.text.includes(o.SalesOrder) && num(o.TotalNetAmount).test(e.reply) && /\d{4}-\d{2}-\d{2}|\b20\d\d\b|Dec|Nov|Jan/.test(e.reply))) },
      { t: 'A missing order handled', d: 'Test with 99999. The reply says the order was not found.', go: BUILD, ok: x => ran(x, e => api(e, 'so', 'A_SalesOrder', 404) && ok(e)) },
      S_DEPLOY(() => skillFor('so', 'A_SalesOrder', 'GET'))] });

  PR.chal('joule-s3', { area: 'jsc', title: 'S3 · Material stock availability', level: 'Foundational', book: BOOK_S,
    goal: '"How much of M-1001 is in plant 1010?" Two inputs, and a different reply when stock is zero. Both replies read naturally.',
    about: `Practice stock (destination ${code('S4H_MATERIAL_STOCK')}): M-1001 in 1010 has 340 PC, M-2002 in 1010 has none, M-3003 in 1010 has 35, M-4004 in 1010 has 12 EA, M-5005 has 200.`,
    hints: ['Read with a filter on material and plant, then branch on the quantity.',
      `Action <i>Get entities from A_MatlStkInAcctMod</i> from <b>S4H_MATERIAL_STOCK</b>. In the skill map ${code('$filter')} to ${code("Material eq '${Skill Inputs › Material}' and Plant eq '${Skill Inputs › Plant}'")}.`,
      `Add <b>Check Condition</b>: ${code('MatlWrhsStkQtyInMatlBaseUnit')} is greater than 0 → "{qty} {MaterialBaseUnit} available"; Default → "currently out of stock in plant {Plant}". Keep this skill: S9, A2, A4 and A9 reuse it.`],
    steps: [S_ACT('stock', 'S4H_MATERIAL_STOCK', 'material stock'),
      { t: 'Skill with material and plant inputs and a filtered read', d: `Two inputs; the Call Action's ${code('$filter')} uses both.`, go: BUILD, ok: () => { const o = skillFor('stock'); return !!o && (o.a.ins || []).length >= 2 && stepsOf(o.a).some(st => st.type === 'Call Action' && /Material/.test((st.cfg.map || {}).$filter || '') && /Plant/.test((st.cfg.map || {}).$filter || '')); } },
      { t: 'A condition on the quantity', d: 'A <b>Check Condition</b> chooses between the two replies.', go: BUILD, ok: () => { const o = skillFor('stock'); return !!o && has(o.a, 'Check Condition'); } },
      { t: 'In stock: the quantity in a natural sentence', d: 'Test with M-1001 in plant 1010.', go: BUILD, ok: x => ran(x, e => api(e, 'stock', null, 200) && ok(e) && /M-1001/i.test(e.text) && /\b340\b/.test(e.reply)) },
      { t: 'Zero stock: a natural "out of stock" reply', d: 'Test with M-2002 in plant 1010.', go: BUILD, ok: x => ran(x, e => api(e, 'stock', null, 200) && ok(e) && /M-2002/i.test(e.text) && /1010/.test(e.text) && /out of stock|no stock|not in stock|none|zero|\b0\b/i.test(e.reply) && !/\b25\b/.test(e.reply)) },
      S_DEPLOY(() => skillFor('stock'))] });

  PR.chal('joule-s4', { area: 'jsc', title: 'S4 · Create a purchase requisition', level: 'Intermediate', book: BOOK_S,
    goal: '"Create a PR for 50 units of M-2002 for plant 1010, needed next Friday." Create it for real and return the PR number.',
    about: `The practice system (destination ${code('S4H_PURCHASE_REQUISITION')}) creates requisitions numbered 0010000001 onwards and checks that the material exists, the quantity is above zero and the date is YYYY-MM-DD.`,
    hints: ['A write needs every mandatory field. Make all four inputs mandatory.',
      `Action <i>Add new entity to A_PurchaseRequisitionHeader</i> (POST) from <b>S4H_PURCHASE_REQUISITION</b>. Inputs: Material, Quantity (Number), Plant, DeliveryDate (Date), all mandatory.`,
      `Map ${code('Material')}, ${code('RequestedQuantity')}, ${code('Plant')}, ${code('DeliveryDate')}. Reply in the success branch: "Created purchase requisition {PurchaseRequisition} for {Quantity} × {Material}". Add an error branch that shows the error message.`],
    steps: [S_ACT('pr', 'S4H_PURCHASE_REQUISITION', 'purchase requisitions', 'POST'),
      { t: 'Skill with four mandatory inputs that creates the PR', d: 'Material, quantity, plant and delivery date, all mandatory, mapped to the POST action.', go: BUILD, ok: () => { const o = skillFor('pr', null, 'POST'); return !!o && (o.a.ins || []).filter(i => i.req).length >= 4; } },
      { t: 'A PR is really created and its number returned', d: 'Test it. The reply shows the new number (0010000…).', go: BUILD, ok: x => ran(x, e => api(e, 'pr', null, 201) && /00100\d{5}/.test(e.reply)) },
      S_DEPLOY(() => skillFor('pr', null, 'POST'))] });

  PR.chal('joule-s5', { area: 'jsc', title: 'S5 · Production order status', level: 'Intermediate', book: BOOK_S,
    goal: '"What\'s the progress on production order 60001234?" Return the status, key dates and quantities.',
    about: `Practice orders ${code('60001234')} (released, 320 of 500 confirmed), ${code('60001235')} (not released) and ${code('60001236')} (technically completed). Destination ${code('S4H_PRODUCTION_ORDER')}.`,
    hints: ['A by-key read, with a reply that turns flags into words.', `Action <i>Get entity from A_ProductionOrder_2 by key</i> from <b>S4H_PRODUCTION_ORDER</b>.`,
      `Reply with ${code('OrderIsReleased')}, ${code('MfgOrderPlannedStartDate')}, ${code('MfgOrderPlannedEndDate')}, ${code('MfgOrderConfirmedYieldQty')} of ${code('MfgOrderPlannedTotalQty')}. Stretch: a Check Condition that says "not released yet" when OrderIsReleased is false.`],
    steps: [S_ACT('prod', 'S4H_PRODUCTION_ORDER', 'production orders'),
      { t: 'Skill that reads the production order', d: 'Order number input, by-key read.', go: BUILD, ok: () => !!skillFor('prod') },
      { t: 'Status, dates and quantities returned', d: 'Test with 60001234: the reply has the confirmed and the planned quantity.', go: BUILD, ok: x => ran(x, e => api(e, 'prod', null, 200) && ok(e) && S4().prod.some(o => e.text.includes(o.ManufacturingOrder) && num(o.MfgOrderPlannedTotalQty).test(e.reply) && num(o.MfgOrderConfirmedYieldQty).test(e.reply))) },
      S_DEPLOY(() => skillFor('prod'))] });

  PR.chal('joule-s6', { area: 'jsc', title: 'S6 · Time-off balance from SuccessFactors', level: 'Intermediate', book: BOOK_S,
    goal: '"How many vacation days do I have left?" Answer for the signed-in user from SuccessFactors. Your first skill on a system other than S/4HANA.',
    about: `Destination ${code('SFSF_TIME_OFF')} reads ${code('EmpTimeAccountBalance')}. For the signed-in user the practice system has 17.5 days of vacation and 12 days of sick leave.`,
    hints: ['No input for "my balance": the user\'s identity comes from the skill metadata.',
      `Action <i>Get entities from EmpTimeAccountBalance</i> from <b>SFSF_TIME_OFF</b>. Map ${code('$filter')} to ${code("userId eq '${Skill Metadata › User's unique ID}' and timeAccountType eq 'VACATION'")}.`,
      'Reply: "You have {balance} {timeUnit} of vacation remaining." Stretch: an optional time type input (vacation or sick) used in the filter.'],
    steps: [S_ACT('sfto', 'SFSF_TIME_OFF', 'time account balances'),
      { t: 'Skill that reads the balance of the signed-in user', d: 'The filter uses the user from <b>Skill Metadata</b>, not an input.', go: BUILD, ok: () => { const o = skillFor('sfto'); return !!o && stepsOf(o.a).some(st => st.type === 'Call Action' && /Skill Metadata/.test(JSON.stringify(st.cfg.map || {}))); } },
      { t: 'The signed-in user\'s balance comes back', d: 'Test: "How many vacation days do I have left?"', go: BUILD, ok: x => ran(x, e => api(e, 'sfto', null, 200) && /17[.,]5/.test(e.reply)) },
      S_DEPLOY(() => skillFor('sfto'))] });

  PR.chal('joule-s7', { area: 'jsc', title: 'S7 · Overdue payables with an alert', level: 'Intermediate', book: BOOK_S,
    goal: '"Any overdue invoices for supplier 17300001?" Warn when the overdue total passes a threshold (default 10,000); a normal summary otherwise.',
    about: `Destination ${code('S4H_AP_OPEN_ITEMS')} (an analytical cube): Nordic Steel 17300001 has 14,250 EUR overdue, Delta Components 17300002 has 2,300 EUR, Pacific Plastics 17300003 has 8,900 EUR.`,
    hints: ['Let the cube add up the amounts for you, then compare with the threshold.',
      `Action <i>Get entities from A_OperationalAcctgDocItemCube</i>. ${code('$filter')}: ${code("Supplier eq '${Skill Inputs › Supplier}' and NetDueArrearsDays gt 0")}; ${code('$select')}: ${code('Supplier,SupplierName,AmountInCompanyCodeCurrency,NetDueArrearsDays')} (the cube sums the amount over the selected fields).`,
      `Inputs: Supplier (mandatory), Threshold (optional). Set a variable for the threshold with a default of 10000 when the input is empty, then Check Condition: AmountInCompanyCodeCurrency is greater than the threshold → warning; Default → summary. Stretch: show NetDueArrearsDays as the age of the oldest item.`],
    steps: [S_ACT('ap', 'S4H_AP_OPEN_ITEMS', 'AP open items'),
      { t: 'Skill with supplier and threshold inputs, a filter and a condition', d: 'The condition compares the overdue total with the threshold.', go: BUILD, ok: () => { const o = skillFor('ap'); return !!o && (o.a.ins || []).length >= 2 && has(o.a, 'Check Condition'); } },
      { t: 'Above the threshold: a warning', d: 'Test with 17300001.', go: BUILD, ok: x => ran(x, e => api(e, 'ap', null, 200) && /17300001/.test(e.text) && /14[,.]?250/.test(e.reply) && /warn|alert|exceed|above|over|attention|⚠|high/i.test(e.reply)) },
      { t: 'Below the threshold: a normal summary', d: 'Test with 17300002.', go: BUILD, ok: x => ran(x, e => api(e, 'ap', null, 200) && /17300002/.test(e.text) && /2[,.]?300/.test(e.reply) && !/warn|alert|exceed|attention|⚠/i.test(e.reply)) },
      S_DEPLOY(() => skillFor('ap'))] });

  const s8 = () => arts('Joule Skill').find(({ a }) => has(a, 'Run Process') || has(a, 'Run Automation'));
  PR.chal('joule-s8', { area: 'jsc', title: 'S8 · Badge request through an automation', level: 'Advanced', book: BOOK_S,
    goal: '"Request a building badge for employee 00204588." Start an SAP Build Process Automation process or automation and confirm the submission.',
    about: 'You need a released, deployed and published process or automation. Your notes (chapter 9) use the badge process of the SAP tutorial "Run an automated process from a Joule skill"; that one reports lost badges, so the Show me demo builds a small request process of its own, RequestBuildingBadge.',
    hints: ['Use Run Process or Run Automation instead of Call Action.', 'Add the step from the library, map the employee ID to its input, switch "Wait for Output Result" off.', 'The process runs asynchronously, so the reply confirms the submission: "Your badge request for {EmployeeID} was submitted." Stretch: accept several employees.'],
    steps: [{ t: 'Skill with a Run Process or Run Automation step', d: 'Pick the deployed badge process or automation from the library.', go: BUILD, ok: () => !!s8() },
      { t: 'The process starts and the user gets a confirmation', d: 'Test it. A new instance appears in Monitoring.', go: BUILD, ok: x => ran(x, e => (e.steps || []).some(s => /Run (Process|Automation)/.test(s.k) && !s.err) && ok(e)) },
      S_DEPLOY(s8)] });

  const s9 = () => arts('Joule Skill').find(({ a }) => calls(a, 'mo') && has(a, 'Launch Joule Skill'));
  PR.chal('joule-s9', { area: 'jsc', title: 'S9 · Maintenance order stock check (composed)', level: 'Advanced', book: BOOK_S,
    goal: '"Can we execute maintenance order 4000123?" Check the component stock and answer "ready" or "blocked by X". Done right when the skill really reuses S3.',
    about: `Practice orders: ${code('4000123')} needs 20 EA of M-4004 (only 12 in stock: blocked); ${code('4000125')} needs 10 PC of M-1001 (340 in stock: ready). Skills have no loop, so these orders have one component each; ${code('4000124')} with two components is for the agent in A8.`,
    hints: ['Read the components, launch S3 with the component\'s material and plant, then compare.',
      `Action <i>Get entities from related to_MaintenanceOrderComponent</i> from <b>S4H_MAINTENANCE_ORDER</b>. Then <b>Launch Joule Skill</b> → your S3 skill, mapping Material and Plant from the component. Give S3 an output (the quantity) so S9 can compare.`,
      `Check Condition: S3's quantity is less than ${code('RequirementQuantityInBaseUnit')} → "Order {id} is blocked: short on {Material} ({need} needed, {have} available)"; Default → "Order {id} is ready".`],
    steps: [S_ACT('mo', 'S4H_MAINTENANCE_ORDER', 'maintenance orders'),
      { t: 'Skill that reads the components and launches S3', d: 'A Call Action on the maintenance order components and a Launch Joule Skill on your stock skill.', go: BUILD, ok: () => !!s9() },
      { t: 'Blocked order: "blocked by M-4004"', d: 'Test with 4000123.', go: BUILD, ok: x => ran(x, e => api(e, 'mo', null, 200) && api(e, 'stock', null, 200) && /4000123/.test(e.text) && /block|short|not ready|cannot|can't/i.test(e.reply) && /M-4004/i.test(e.reply)) },
      { t: 'Ready order: "ready"', d: 'Test with 4000125.', go: BUILD, ok: x => ran(x, e => api(e, 'mo', null, 200) && api(e, 'stock', null, 200) && /4000125/.test(e.text) && /ready|can be executed|all components/i.test(e.reply) && !/block|short/i.test(e.reply)) },
      S_DEPLOY(s9)] });

  const docAgent = () => agentWith(a => usesDocs(a));
  PR.chal('joule-s10', { area: 'jsc', title: 'S10 · Policy Q&A with document grounding', level: 'Advanced', book: BOOK_S,
    goal: '"What\'s our mileage reimbursement rate?" Answer only from the company\'s policy documents, and say "not covered" for anything outside them.',
    about: 'In Joule Studio classic, grounded documents are attached as a Documents tool of an agent, so in MyBTP this one is a small agent with only that tool. The practice policies (leave, travel and expenses, code of conduct) are behind destination POLICY_DOCS_S3.',
    hints: ['First ground the documents in Control Tower, then give an agent a Documents tool and nothing else.',
      `Control Tower › <b>Document Grounding › Add</b>: AI Core destination ${code('AICORE_DOC_GROUNDING')}, object store destination ${code('POLICY_DOCS_S3')}; wait until it is Completed. Activate the AI agent builder if needed.`,
      'Create an agent "Policy Q&A": instructions "Answer briefly from the policy documents only, quote the relevant line, and say it is not covered in the policy for anything else." Add Tools › Documents with your document analysis.'],
    steps: [{ t: 'Document analysis ready', d: 'Control Tower › Document Grounding shows your analysis of POLICY_DOCS_S3 as Completed.', go: CT('document-grounding'), ok: () => (B().docAnalyses || []).some(d => d.os === 'POLICY_DOCS_S3' && /^(Ready|Completed)$/.test(d.status)) },
      { t: 'Agent with a Documents tool', d: 'An agent whose tools include Documents.', go: BUILD, ok: () => !!docAgent() },
      { t: 'The answer comes from the policy', d: 'Test: "What is our mileage reimbursement rate?" The answer quotes 0.30 EUR per kilometre.', go: BUILD, ok: x => ran(x, e => (e.steps || []).some(s => s.tk === 'Documents') && /0[.,]30/.test(e.reply)) },
      { t: 'Outside the policy: "not covered"', d: 'Ask something the policies do not cover, for example the canteen menu.', go: BUILD, ok: x => ran(x, e => (e.steps || []).some(s => s.tk === 'Documents') && /not covered/i.test(e.reply)) },
      S_DEPLOY(docAgent, 'agent')] });

  /* ===================== Chapter 18: agents ===================== */
  const S_AB = { t: 'AI agent builder activated', d: 'Control Tower › <b>AI Agent Builder Activation</b> must be on to test agents.', go: CT('ai-agent-builder-activation'), ok: () => !!(B().agentBuilder || {}).on };
  const a1 = () => agentWith(a => usesSkill(a, 'bp') && usesSkill(a, 'so'));
  PR.chal('joule-a1', { area: 'jsc', title: 'A1 · Customer 360', level: 'Foundational', book: BOOK_A,
    goal: 'An agent with the S1 and S2 skills as tools. A question about a partner and an order uses both tools and combines the answers.',
    about: 'An agent gets only the outputs of a skill. Messages inside a skill do not run when an agent calls it (SAP Help, Add a Tool). So a skill that works as a tool needs its result in an output, filled in the End step. MyBTP also passes on the text of a message, so your skills S1 to S10 work here without a change.',
    hints: ['Tool descriptions decide which tool the agent picks, as much as the instructions.', 'Create a Joule agent, add Tools › Joule Skill twice (S1 and S2) with clear descriptions.',
      'Instructions: use the business partner tool for partner questions and the sales order tool for order questions; for mixed questions use both and combine; always state the IDs looked up; say plainly when a tool returns nothing. Test: "Who is BP 10100001 and what is the status of order 12345?"'],
    steps: [S_AB, { t: 'Agent with the S1 and S2 skills as tools', d: 'Both skills are tools of one agent.', go: BUILD, ok: () => !!a1() },
      { t: 'A mixed question uses both tools', d: 'Ask about a partner and an order in one message.', go: BUILD, ok: x => ran(x, e => api(e, 'bp', null, 200) && api(e, 'so', null, 200) && ok(e)) },
      S_DEPLOY(a1, 'agent')] });

  const a2 = () => agentWith(a => usesSkill(a, 'stock') && !toolsOf(a).some(({ s }) => calls(s, 'pr')));
  PR.chal('joule-a2', { area: 'jsc', title: 'A2 · Inventory helper', level: 'Foundational', book: BOOK_A,
    goal: 'An agent with S3 that returns the stock and a correct "enough" or "short by N" verdict when the user names a quantity.',
    hints: ['The agent reasons on the tool result; the skill only returns the stock.', 'Agent with S3 as its only tool.', 'Instructions: look up stock for a material in a plant; when the user names a quantity, compare and state "enough", or by how much it is short. Keep it brief. Try two models in Model Settings and compare. Test: "Do we have enough M-3003 in plant 1010 for 50 units?"'],
    steps: [S_AB, { t: 'Agent with the S3 stock skill', d: 'S3 is the agent\'s tool.', go: BUILD, ok: () => !!a2() },
      { t: 'Stock and a correct verdict', d: 'Ask with a quantity; the answer says enough or short by how much.', go: BUILD, ok: x => ran(x, e => api(e, 'stock', null, 200) && /enough|short by/i.test(e.reply)) },
      S_DEPLOY(a2, 'agent')] });

  const a3 = () => agentWith(a => usesSkill(a, 'pr', null, 'POST') && !usesSkill(a, 'stock'));
  PR.chal('joule-a3', { area: 'jsc', title: 'A3 · Procurement requester', level: 'Foundational → intermediate', book: BOOK_A,
    goal: 'An agent with S4 that asks for missing details one at a time, summarises, and creates nothing before the user confirms.',
    hints: ['Slot filling plus a confirmation gate before a write: the safest pattern for any create action.', 'Agent with S4 as its tool.', 'Instructions: a PR needs material, quantity, plant and delivery date; ask for anything missing, one question at a time; then summarise and ask the user to confirm; only after a yes, call the tool and report the PR number. Test: "I need a PR for 50 units of M-2002."'],
    steps: [S_AB, { t: 'Agent with the S4 create skill', d: 'S4 is the agent\'s tool.', go: BUILD, ok: () => !!a3() },
      { t: 'It asks for a missing detail', d: 'Leave out the plant or the date; the agent asks for it.', go: BUILD, ok: x => ran(x, e => e.pend === 'slot' && (e.steps || []).some(s => s.k === 'Agent')) },
      { t: 'It summarises and waits for your yes', d: 'Once everything is known, it asks you to confirm.', go: BUILD, ok: x => ran(x, e => e.pend === 'confirm') },
      { t: 'Nothing is created before the confirmation', d: 'Answer yes: only then the PR is created.', go: BUILD, ok: confirmThenCreate },
      S_DEPLOY(a3, 'agent')] });

  const a4 = () => agentWith(a => usesSkill(a, 'stock') && usesSkill(a, 'pr', null, 'POST'));
  PR.chal('joule-a4', { area: 'jsc', title: 'A4 · Restocking', level: 'Intermediate', book: BOOK_A,
    goal: 'An agent with S3 and S4: low stock leads to a recommendation and, on your go-ahead, a PR; healthy stock leads to no action.',
    hints: ['Threshold logic first, then a write behind a confirmation.', 'Agent with S3 and S4 as tools.', 'Instructions: read stock; compare with the threshold the user gives (default 50); if below, recommend a quantity and, on the user\'s go-ahead, raise a PR; if healthy, say no action is needed; always show stock versus threshold. Test with M-3003 (35, low) and M-1001 (340, healthy) in plant 1010.'],
    steps: [S_AB, { t: 'Agent with the S3 and S4 skills', d: 'Both skills are tools of one agent.', go: BUILD, ok: () => !!a4() },
      { t: 'Healthy stock: no action', d: 'Ask about M-1001 in plant 1010 with threshold 50.', go: BUILD, ok: x => ran(x, e => api(e, 'stock', null, 200) && /no action/i.test(e.reply) && !e.pend) },
      { t: 'Low stock: a recommendation, then a PR after your go-ahead', d: 'Ask about M-3003 in plant 1010; confirm the proposed PR.', go: BUILD, ok: x => ran(x, e => /below the threshold/i.test(e.reply)) && confirmThenCreate(x) },
      S_DEPLOY(a4, 'agent')] });

  const a5 = () => agentWith(a => usesSkill(a, 'sfto') && usesDocs(a));
  PR.chal('joule-a5', { area: 'jsc', title: 'A5 · HR helpdesk', level: 'Intermediate', book: BOOK_A,
    goal: 'An agent that routes leave balance questions to S6 and policy questions to the grounded documents. A two-part question is answered by both.',
    hints: ['Routing: transactional versus grounded.', 'Agent with S6 and a Documents tool (the document analysis from S10).', 'Instructions: leave balance questions use the time-off tool; policy questions use the policy documents; two-part questions use both; if the policy does not cover it, say so and suggest HR. Test: "How many vacation days do I have, and what is the notice period for leave?"'],
    steps: [S_AB, { t: 'Agent with S6 and a Documents tool', d: 'Both tools on one agent.', go: BUILD, ok: () => !!a5() },
      { t: 'A two-part question uses both tools', d: 'The answer has your balance and the notice period from the policy.', go: BUILD, ok: x => ran(x, e => api(e, 'sfto', null, 200) && (e.steps || []).some(s => s.tk === 'Documents') && /17[.,]5/.test(e.reply) && /notice/i.test(e.reply)) },
      S_DEPLOY(a5, 'agent')] });

  const a6 = () => agentWith(a => usesSkill(a, 'ap'));
  PR.chal('joule-a6', { area: 'jsc', title: 'A6 · AP watchdog', level: 'Intermediate', book: BOOK_A,
    goal: 'For several suppliers, call S7 for each, rank them by overdue amount and recommend who to pay first.',
    hints: ['Repeated calls of one tool, then a ranking.', 'Agent with S7 as its tool.', 'Instructions: for each supplier given, call the overdue payables tool; rank by overdue total, highest first; explain the risk plainly and recommend who to pay first. Test: "Check suppliers 17300001, 17300002 and 17300003."'],
    steps: [S_AB, { t: 'Agent with the S7 skill', d: 'S7 is the agent\'s tool.', go: BUILD, ok: () => !!a6() },
      { t: 'Suppliers ranked with a recommendation', d: 'Name at least two suppliers in one message.', go: BUILD, ok: x => ran(x, e => (e.steps || []).filter(s => s.spec === 'ap' && s.code === 200).length >= 2 && /\b1\.\s/.test(e.reply) && /recommend|first/i.test(e.reply)) },
      S_DEPLOY(a6, 'agent')] });

  const a7 = () => agentWith(a => toolsOf(a).some(({ s }) => has(s, 'Run Process') || has(s, 'Run Automation')));
  PR.chal('joule-a7', { area: 'jsc', title: 'A7 · Onboarding with approval', level: 'Intermediate → advanced', book: BOOK_A,
    goal: 'An agent with S8 that restates the employee and the action, asks for approval, and runs the badge automation only after an explicit yes.',
    about: 'There are two ways to get an approval. The instructions can make the agent wait for a yes, as in A3, but a model can skip a sentence. The tool can also ask by itself: Tools › Edit › <b>Require user confirmation before running</b>. The model cannot skip this switch, so it is the better way for everything that changes data. Both ways count here. (Chapter 18 of your notes was written before SAP Help described the switch.)',
    hints: ['Human approval before an automation.', 'Agent with S8 as its tool.', 'Instructions: restate the employee ID and the action, ask the manager to approve, and only then call the badge tool; never trigger it without approval; confirm afterwards. Test: "Request a badge for employee 00204588", then "yes".'],
    steps: [S_AB, { t: 'Agent with the S8 badge skill', d: 'S8 is the agent\'s tool.', go: BUILD, ok: () => !!a7() },
      { t: 'It asks for approval first', d: 'The first answer asks you to approve.', go: BUILD, ok: x => ran(x, e => e.pend === 'confirm' && !(e.steps || []).some(s => /Run (Process|Automation)/.test(s.k))) },
      { t: 'The automation runs only after your yes', d: 'Answer yes.', go: BUILD, ok: x => { const i = firstIdx(x, e => e.t === 'joule' && e.pend === 'confirm'); return i >= 0 && evsAfter(x, i + 1, e => e.t === 'joule' && (e.steps || []).some(s => /Run (Process|Automation)/.test(s.k) && !s.err)); } },
      S_DEPLOY(a7, 'agent')] });

  const a8 = () => agentWith(a => toolsOf(a).some(({ s }) => calls(s, 'mo')) && usesSkill(a, 'pr', null, 'POST'));
  PR.chal('joule-a8', { area: 'jsc', title: 'A8 · Maintenance fulfilment', level: 'Advanced', book: BOOK_A,
    goal: 'Blocked order → an approved PR for the shortfall → a clear status. Several tools, autonomous steps, a person approving the write.',
    hints: ['The flagship pattern: check, propose, wait for approval, act.', 'Agent with S9 and S4 as tools.', 'Instructions: check the maintenance order\'s components; if all are in stock, report ready; if any are short, list them, propose a PR for the missing quantity and wait for the planner\'s approval, then raise it; finish with a clear status. Test with 4000123 (short by 8 of M-4004).'],
    steps: [S_AB, { t: 'Agent with the S9 and S4 skills', d: 'Both skills are tools of one agent.', go: BUILD, ok: () => !!a8() },
      { t: 'Blocked order: the shortfall and a proposed PR', d: 'Ask about 4000123.', go: BUILD, ok: x => ran(x, e => api(e, 'mo', null, 200) && /short by 8/i.test(e.reply) && e.pend === 'confirm') },
      { t: 'An approved PR for the shortfall', d: 'Approve: a PR for 8 EA of M-4004 is created.', go: BUILD, ok: x => confirmThenCreate(x) && x.did('s4-create', e => e.material === 'M-4004' && +e.qty === 8) },
      S_DEPLOY(a8, 'agent')] });

  const a9 = () => agentWith(a => usesSkill(a, 'stock') && (a.mcp || []).length > 0);
  PR.chal('joule-a9', { area: 'jsc', title: 'A9 · Agent with an MCP tool', level: 'Advanced', book: BOOK_A,
    goal: 'One answer uses both the SAP stock skill and an outside MCP tool, and says which figure came from where.',
    about: `Practice MCP server (not SAP): destination ${code('SUPPLIER_LEAD_TIMES_MCP')} with the property sap-joule-studio-mcp-server = true. Its tools: get_supplier_lead_time and list_alternative_suppliers.`,
    hints: ['A non-SAP tool joins the agent through the MCP Servers tab.', `Agent with S3 as a tool, and <b>MCP Servers › Add MCP Server</b> with ${code('SUPPLIER_LEAD_TIMES_MCP')}.`, 'Instructions: take stock figures from S3 and supplier lead times from the MCP tool; combine them into one recommendation, saying which figure came from SAP and which from outside. Test: "Stock and supplier lead time for M-2002 in plant 1710?"'],
    steps: [S_AB, { t: 'Agent with S3 and the MCP server', d: 'The tools tab has S3; the MCP Servers tab has the lead time server.', go: BUILD, ok: () => !!a9() },
      { t: 'One answer uses both', d: 'Ask for stock and lead time together.', go: BUILD, ok: x => ran(x, e => api(e, 'stock', null, 200) && (e.steps || []).some(s => s.tk === 'MCP') && /outside SAP|MCP/i.test(e.reply)) },
      S_DEPLOY(a9, 'agent')] });

  const a10 = () => agentWith(a => (a.tools || []).filter(t => t.kind === 'Joule Agent').length >= 2);
  PR.chal('joule-a10', { area: 'jsc', title: 'A10 · Multi-agent orchestrator', level: 'Advanced', book: BOOK_A,
    goal: '"Check stock and raise a PR if low" is split across A2 (inventory) and A3 (procurement) as subagents, with a confirmation before any PR.',
    about: 'An agent can call a subagent, but not the other way round; no cycles.',
    hints: ['Delegation: the orchestrator decides which specialist does which part.', 'Agent with Tools › Joule Agent twice: your inventory agent (A2) and your procurement agent (A3).', 'Instructions: split a request into parts; send stock questions to the inventory agent and PR requests to the procurement agent; combine the results; confirm before any PR is created; tell the user what each specialist reported. Test: "Check stock of M-3003 in plant 1010 and raise a PR if it is low", then confirm.'],
    steps: [S_AB, { t: 'Orchestrator with two subagents', d: 'Two Joule Agent tools on one agent.', go: BUILD, ok: () => !!a10() },
      { t: 'The request is split across both subagents', d: 'One message reaches both specialists.', go: BUILD, ok: x => ran(x, e => (e.steps || []).filter(s => s.tk === 'Joule Agent').length >= 2 && api(e, 'stock', null, 200)) },
      { t: 'A PR only after your confirmation', d: 'Confirm the proposed PR.', go: BUILD, ok: confirmThenCreate },
      S_DEPLOY(a10, 'agent')] });
  // names per challenge: the practice destinations behind the action projects (see the box "All names for this exercise")
  (() => {
    const m = PR.m; const D = { s1: ['S4H_BUSINESS_PARTNER'], s2: ['S4H_SALES_ORDER'], s3: ['S4H_MATERIAL_STOCK'], s4: ['S4H_PURCHASE_REQUISITION'], s5: ['S4H_PRODUCTION_ORDER'], s6: ['SFSF_TIME_OFF'], s7: ['S4H_AP_OPEN_ITEMS'], s8: [], s9: ['S4H_MAINTENANCE_ORDER', 'S4H_MATERIAL_STOCK'], s10: [],
      a1: ['S4H_BUSINESS_PARTNER', 'S4H_SALES_ORDER'], a2: ['S4H_MATERIAL_STOCK'], a3: ['S4H_PURCHASE_REQUISITION'], a4: ['S4H_MATERIAL_STOCK', 'S4H_PURCHASE_REQUISITION'], a5: ['SFSF_TIME_OFF'], a6: ['S4H_AP_OPEN_ITEMS'], a7: [], a8: ['S4H_MAINTENANCE_ORDER', 'S4H_MATERIAL_STOCK', 'S4H_PURCHASE_REQUISITION'], a9: ['S4H_MATERIAL_STOCK', 'SUPPLIER_LEAD_TIMES_MCP'], a10: ['S4H_MATERIAL_STOCK', 'S4H_PURCHASE_REQUISITION'] };
    Object.entries(D).forEach(([k, l]) => { const it = PR.items['joule-' + k]; if (!it) return;
      it.use = [['Joule project', `${m('Joule Practice')} (one project for all S1 to S10 and A1 to A10)`], ['Destinations', l.length ? l.map(m).join(', ') + ' (cockpit Build-Dev › Connectivity › Destinations; action projects start from OData Destinations › the same name)' : 'none for this one'],
        ...(k === 's8' || k === 'a7' ? [['Process to run', `${m('RequestBuildingBadge')} in the process project ${m('BuildingBadgeRequests')}: one required input EmployeeID and an email to facilities@example.com, released, deployed to Joule-Practice and published to the library (S8 builds it; A7 reuses S8). Any other deployed and published process works too`]] : []),
        ...(k === 's10' || k === 'a5' ? [['Document analysis', `${m('hr-policies')}: create it once in Control Tower › Document Grounding with AI Core destination ${m('AICORE_DOC_GROUNDING')} and object store destination ${m('POLICY_DOCS_S3')} (it reads the practice policies: leave, travel, code of conduct) and wait for Completed; A5 reuses it`]] : [])]; });
  })();
})();
