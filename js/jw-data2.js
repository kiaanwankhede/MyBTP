/* Joule Work (new Joule Studio): more example profiles, one per SAP intent-based agent tutorial.
   JWD.add puts a profile in front of the older ones, so its keywords win (the agent name is part of the text
   that picks a profile). Every profile answers in Try from its own simulated records (answer(t, text, s)
   returns [markdown, tools] or null). Records, numbers and names are MyBTP's practice data. */
'use strict';
(function () {
  const D = JWD; const P = D.P;
  D.add = (key, def) => {
    const old = Object.entries(P); Object.keys(P).forEach(k => delete P[k]);
    P[key] = Object.assign({ tests: 30, fitPct: 88 }, def);
    old.forEach(([k, v]) => { if (k !== key) P[k] = v; });
  };
  const SIM = '⚠️ **Note: This data is simulated for demonstration purposes.**';
  const eur = n => '€ ' + Math.round(n).toLocaleString('en-US');
  const tbl = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n` + rows.map(r => `| ${r.join(' | ')} |`).join('\n');
  const find = (list, text, i = 0, j = 1) => list.find(r => new RegExp(`\\b${r[i]}\\b`, 'i').test(text) || (j != null && text.toLowerCase().includes(String(r[j]).toLowerCase())));
  D.util = { SIM, eur, tbl, find };

  /* ---------- AI Sales Assistant (joule-studio-cx-agent-create) ---------- */
  // customer, name, orders 12 months (EUR), avg discount %, margin %, target margin %, win rate %, segment
  const CX = [['10100001', 'Best Run SAP Company', 1480000, 6.5, 31.2, 28, 62, 'Strategic'], ['10100002', 'Acme Corporation', 640000, 9.0, 24.5, 27, 48, 'Key account'],
    ['10100003', 'Globex Retail GmbH', 215000, 4.0, 33.8, 30, 55, 'Growth'], ['10100004', 'Initech Manufacturing', 92000, 11.5, 19.7, 25, 34, 'Standard']];
  const cxStrat = c => {
    const room = Math.max(0, c[4] - c[5]); const base = Math.min(12, Math.max(2, Math.round(room * 0.8 + c[3] / 2)));
    return [[`Volume-tier discount`, base, `Orders of ${eur(c[2])} in 12 months justify a tier price; margin stays above the ${c[5]}% target.`, Math.min(90, c[6] + 14), -(base * 0.62).toFixed(1)],
      ['Bundle discount (product + service)', Math.max(2, base - 2), 'Bundling raises deal size; the service part carries a higher margin and cushions the discount.', Math.min(88, c[6] + 9), -((base - 2) * 0.41).toFixed(1)],
      ['Early-payment discount (2/10 net 30)', 2, 'Cash discount instead of a price cut: protects list price and shortens DSO.', Math.min(80, c[6] + 4), -0.9]];
  };
  D.add('cx', {
    intent: 'AI-powered discount strategy suggestion agent that analyzes customer orders and margin targets from SAP S/4HANA SD, providing sales reps with contextualized discount recommendations.',
    re: /discount strateg|ai sales assistant|sales reps?\b.*discount|margin target/i,
    title: 'AI Sales Assistant', short: 'ranked discount strategies from order history and margin targets',
    problem: 'Sales representatives negotiate discounts from instinct. They lack a quick view of the customer\'s order history and the margin targets, so discounts are inconsistent and margins erode.',
    context: 'Maps to "Lead to Cash", phase "Plan to Optimize Sales" and "Order to Fulfill": pricing, quotation and sales order management in SAP S/4HANA Sales (SD).',
    goals: [['Customer context retrieved', 'Order history, average discount and margin of the customer are read from SAP S/4HANA SD.'], ['Strategies ranked', '2–3 discount strategies ranked by expected margin impact and win probability.'], ['Explainable advice', 'Each strategy shows suggested discount %, rationale, estimated win probability and projected margin impact.']],
    proc: ['Lead to Cash', [['Plan to Optimize Sales (generic)', [['Manage pricing and discounts (BPS-201)', ['Price Management, Sales Pricing']]]], ['Order to Fulfill (generic)', [['Manage sales quotations and orders (BPS-205)', ['Sales Order Management']]]]]],
    fit: [['Read customer order history', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_SALES_ORDER_SRV:v1', '', '', '', 'No'], ['Read margin targets', 'SAP S/4HANA (profitability)', 'sap.s4:apiResource:API_PROFITABILITYANALYSIS:v1', '', '', '', 'Partly'], ['Rank discount strategies', '—', '', '', '', '', 'Yes']],
    fitPct: 87, sol: 'AI Sales Assistant — AI Agent on SAP BTP', solDesc: 'A pro-code Python AI agent (A2A protocol) on SAP BTP, using SAP AI Core for LLM inference. It reads simulated sales orders and margin targets (shaped like SAP S/4HANA SD data) and suggests 2–3 ranked discount strategies with discount %, rationale, win probability and margin impact.',
    qs: [{ q: 'Which data should the agent use for now?', opts: ['Simulated SAP S/4HANA SD data (no live connection)', 'SAP S/4HANA Cloud Public Edition sales orders', 'SAP Sales Cloud opportunities', 'Other'] }, { q: 'How many strategies should the agent suggest?', chips: true, opts: ['2–3 ranked strategies', 'Only the best strategy', 'All options with scores'] }],
    tools: [['get_customer_order_history', 'Customer order history', 'Last 12 months from SD sales orders'], ['get_margin_targets', 'Margin targets', 'Per customer segment'], ['suggest_discount_strategies', 'Discount strategies', '2–3 ranked; never below the margin target']],
    skills: ['discount-strategy'], data: 'sales_data.py', dataNote: 'Simulated SD data: 4 customers, 12 months of orders',
    dataPy: 'CUSTOMERS = [\n' + CX.map(c => `    {"customer": "${c[0]}", "name": "${c[1]}", "orders_12m_eur": ${c[2]}, "avg_discount_pct": ${c[3]}, "margin_pct": ${c[4]}, "target_margin_pct": ${c[5]}},`).join('\n') + '\n]\n',
    prompts: ['Recommend discount strategy for customer Best Run SAP Company', 'What is the order history of Acme Corporation?', 'Which customers are below their margin target?', 'Suggest a discount for customer 10100004'],
    tests: 36, owner: 'Sales Operations',
    answer(t, text) {
      const c = find(CX, text);
      if (c && /discount|strateg|recommend|negotiat|offer/.test(t)) {
        const st = cxStrat(c);
        return [`**Discount strategies for ${c[1]} (${c[0]})**\n\n${SIM}\n\nCustomer context: ${eur(c[2])} ordered in the last 12 months, average discount ${c[3]}%, margin ${c[4]}% (target ${c[5]}%), segment ${c[7]}.\n\n` +
          tbl(['Rank', 'Strategy', 'Discount', 'Win probability', 'Margin impact'], st.map((x, i) => [i + 1, x[0], x[1] + ' %', x[3] + ' %', x[4] + ' pp'])) +
          `\n\n**Rationale**\n${st.map((x, i) => `${i + 1}. **${x[0]}**: ${x[2]}`).join('\n')}\n\n**Recommendation:** start with strategy 1; keep strategy 3 as a fallback if the customer pushes on price.`, ['get_customer_order_history', 'get_margin_targets', 'suggest_discount_strategies']];
      }
      if (c) return [`**${c[1]} (${c[0]})**\n\n${SIM}\n\n` + tbl(['Metric', 'Value'], [['Orders, last 12 months', eur(c[2])], ['Average discount', c[3] + ' %'], ['Margin', c[4] + ' %'], ['Margin target', c[5] + ' %'], ['Quote win rate', c[6] + ' %'], ['Segment', c[7]]]), ['get_customer_order_history', 'get_margin_targets']];
      if (/margin|target|below|customers/.test(t)) return [`**Customers and margin targets**\n\n${SIM}\n\n` + tbl(['Customer', 'Margin', 'Target', 'Status'], CX.map(x => [`${x[1]} (${x[0]})`, x[4] + ' %', x[5] + ' %', x[4] >= x[5] ? '✅ above' : '⚠️ below'])), ['get_margin_targets']];
      return null;
    },
  });

  /* ---------- AR Collection Email (joule-studio-fi-collection-assistant) ---------- */
  // customer, name, contact, open items [[doc, amount, due days overdue]], reminders sent, avg days late
  const AR = [['CR1001', 'Acme Corporation', 'Jane Miller', [['INV-2024-001', 12400, 64], ['INV-2024-017', 3150, 21]], 2, 18],
    ['CR1002', 'Globex Retail GmbH', 'Paul Wagner', [['INV-2024-044', 8900, 12]], 0, 3], ['CR1003', 'Initech Manufacturing', 'Sara Lopez', [['INV-2024-021', 27600, 97], ['INV-2024-058', 4200, 45]], 3, 41]];
  const tone = c => { const d = Math.max(...c[3].map(x => x[2])); return d > 90 || c[4] >= 3 ? ['Legal warning', 'final notice before we hand the matter to our legal department'] : d > 30 || c[4] >= 1 ? ['Firm', 'firm reminder'] : ['Friendly reminder', 'friendly reminder']; };
  D.add('collmail', {
    intent: 'An AI agent for Accounts Receivable that drafts personalized collection emails from the customer\'s payment history and outstanding items, choosing the tone (friendly → firm → legal warning) by days overdue.',
    re: /ar collection email|agent which drafts personalized collection emails|collection email draft/i,
    title: 'AR Collection Email Assistant', short: 'personalized collection emails from payment history and open items',
    problem: 'AR clerks draft collection emails by hand. The escalation tone is applied inconsistently, and inaccurate emails damage customer relationships.',
    context: 'Maps to "Lead to Cash", phase "Invoice to Cash": manage receivables and customer collections (dunning, collection communication) in SAP S/4HANA Cloud Public Edition.',
    goals: [['Open items read', 'Outstanding invoices with amounts and due dates are read per customer.'], ['Tone selected', 'Friendly reminder → firm → legal warning by days overdue and number of prior reminders.'], ['Draft reviewed', 'The AR clerk reviews and approves each draft before it is sent.'], ['Lower DSO', 'Reduced days sales outstanding and manual drafting time.']],
    proc: ['Lead to Cash', [['Invoice to Cash (generic)', [['Manage receivables (BPS-215)', ['Receivables Management, Dunning']], ['Manage customer collections (BPS-216)', ['Collections Management, Customer Communication']]]]]],
    fit: [['Read open items', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_OPLACCTGDOCITEMCUBE_SRV:v1', '', '', '', 'No'], ['Read payment history', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_JOURNALENTRYITEMBASIC_SRV:v1', '', '', '', 'No'], ['Draft personalized emails', 'SAP Generative AI Hub', '', '', '', '', 'Partly']],
    fitPct: 90, sol: 'AR Collection Email Drafting Agent — AI Agent on SAP BTP', solDesc: 'A pro-code Python AI agent (A2A protocol) on SAP BTP that reads simulated open items and payment history, picks an escalation tone and drafts a personalized collection email. Drafts are never sent automatically; the AR clerk approves them.',
    qs: [{ q: 'Who are the primary users of this agent? (e.g., Accounts Receivable clerks, finance managers, collections team)', multi: true, opts: ['Accounts receivable clerks', 'Finance managers', 'Collections team', 'Other'] },
      { q: 'What pain points do they face today when drafting collection emails?', multi: true, opts: ['Manual email drafting', 'Escalation tone is applied inconsistently', 'Inaccurate emails damage customer relationships', 'Other'] },
      { q: 'What data should the agent use to personalize emails?', multi: true, opts: ['Outstanding invoice amounts and due dates', 'Customer payment history', 'Customer master data', 'Other'] },
      { q: 'How should the agent handle escalation?', opts: ['Select a tone automatically (friendly reminder → firm → legal warning) based on days overdue or number of prior reminders; AR clerk reviews and approves drafts', 'Always use the same tone', 'Ask the clerk every time', 'Other'] },
      { q: 'What is your current system landscape?', chips: true, opts: ['SAP S/4HANA Public Cloud', 'SAP S/4HANA Private Cloud', 'SAP S/4HANA On Premise', 'Other ERP'] },
      { q: 'What does success look like for this agent?', multi: true, opts: ['Reduce DSO (Days Sales Outstanding)', 'Reduce manual email drafting time', 'Increase collection rate on overdue invoices', 'Other'] }],
    tools: [['get_open_items', 'Open items', 'Read-only, per customer'], ['get_payment_history', 'Payment history', 'Average days late, prior reminders'], ['draft_collection_email', 'Email draft', 'Tone by days overdue; never sent automatically']],
    skills: ['collection-tone'], data: 'ar_data.py', dataNote: 'Simulated AR data: 3 customers, 5 open items',
    dataPy: 'CUSTOMERS = [\n' + AR.map(c => `    {"customer": "${c[0]}", "name": "${c[1]}", "open_items": ${JSON.stringify(c[3].map(x => ({ doc: x[0], amount: x[1], days_overdue: x[2] })))}, "reminders_sent": ${c[4]}},`).join('\n') + '\n]\n',
    prompts: ['Draft a collection email for customer CR1003', 'Show the open items of Acme Corporation', 'What tone should I use for Globex Retail GmbH?', 'Which customers need a legal warning?'],
    tests: 28, owner: 'Accounts Receivable',
    answer(t, text) {
      const c = find(AR, text);
      if (c && /draft|email|write|mail/.test(t)) {
        const [tn, phrase] = tone(c); const tot = c[3].reduce((a, x) => a + x[1], 0); const max = Math.max(...c[3].map(x => x[2]));
        return [`Here is a **${tn}** draft for **${c[1]} (${c[0]})**. ${SIM}\n\n---\n\n**Subject:** ${tn === 'Legal warning' ? 'Final notice: overdue balance of ' + eur(tot) : tn === 'Firm' ? 'Second reminder: overdue invoices totalling ' + eur(tot) : 'Friendly reminder: open invoice'}\n\nDear ${c[2]},\n\nthis is a ${phrase} about the following open items:\n\n${tbl(['Invoice', 'Amount', 'Days overdue'], c[3].map(x => [x[0], eur(x[1]), x[2]]))}\n\n${c[4] ? `We already sent ${c[4]} reminder${c[4] > 1 ? 's' : ''}. ` : 'You usually pay on time, so this may be an oversight. '}${tn === 'Legal warning' ? `Please pay ${eur(tot)} within 7 days. Otherwise we will pass the matter to our legal department.` : `Please pay the open amount of ${eur(tot)} or tell us when we can expect payment.`}\n\nKind regards,\nAccounts Receivable\n\n---\n\n**Why this tone:** oldest item ${max} days overdue, ${c[4]} prior reminders, average ${c[5]} days late. **Review and approve the draft before it is sent**; the agent never sends emails itself.`, ['get_open_items', 'get_payment_history', 'draft_collection_email']];
      }
      if (c && /tone/.test(t)) { const [tn] = tone(c); return [`For **${c[1]}** use **${tn}**: oldest item ${Math.max(...c[3].map(x => x[2]))} days overdue, ${c[4]} prior reminders.`, ['get_open_items', 'get_payment_history']]; }
      if (c) return [`**Open items of ${c[1]} (${c[0]})**\n\n${SIM}\n\n` + tbl(['Invoice', 'Amount', 'Days overdue'], c[3].map(x => [x[0], eur(x[1]), x[2]])) + `\n\nPayment history: on average ${c[5]} days late, ${c[4]} reminders sent.`, ['get_open_items', 'get_payment_history']];
      if (/legal|which customers|overdue|tone/.test(t)) return [`**Escalation level per customer**\n\n${SIM}\n\n` + tbl(['Customer', 'Oldest item (days)', 'Reminders', 'Tone'], AR.map(x => [`${x[1]} (${x[0]})`, Math.max(...x[3].map(y => y[2])), x[4], tone(x)[0]])), ['get_open_items', 'get_payment_history']];
      return null;
    },
  });

  /* ---------- Equipment Troubleshooting Agent (joule-studio-scm-equipment-assistant) ---------- */
  // id, description, plant, last failures [[date, symptom, cause, fix]], guide [[symptom re, checks]]
  const EQ = [['10000045', 'Centrifugal Pump P-101', 'Plant 1010 Hamburg', [['2026-11-02', 'High vibration', 'Impeller imbalance', 'Rebalanced impeller'], ['2026-08-19', 'Seal leakage', 'Worn mechanical seal', 'Replaced seal kit SK-22']]],
    ['10000046', 'Air Compressor C-210', 'Plant 1010 Hamburg', [['2026-10-11', 'Overheating', 'Clogged air filter', 'Replaced filter AF-10'], ['2026-06-30', 'Pressure drop', 'Leaking hose', 'Replaced hose']]],
    ['10000047', 'Conveyor Belt CV-3', 'Plant 1710 Palo Alto', [['2026-12-01', 'Belt slipping', 'Low belt tension', 'Re-tensioned belt'], ['2026-09-14', 'Motor trip', 'Overload from jam', 'Cleared jam, reset motor protection']]]];
  const GUIDE = [[/vibrat|noise/, ['Check impeller balance and bearings (vibration > 7 mm/s = stop)', 'Check alignment of pump and motor coupling', 'Check that the suction line is free (cavitation)']], [/heat|hot|temperatur/, ['Check and replace the air filter', 'Check cooling fan and oil level', 'Check ambient temperature (< 40 °C)']],
    [/leak|seal/, ['Lock out the equipment', 'Inspect the mechanical seal and O-rings', 'Replace seal kit if worn']], [/slip|belt|tension/, ['Measure belt tension', 'Check drive pulley lagging', 'Check for material build-up']], [/pressure/, ['Check hoses and fittings for leaks', 'Check the inlet valve', 'Check the pressure switch setting']]];
  D.add('equip', {
    intent: 'An AI agent that helps maintenance technicians quickly access equipment history and troubleshooting guidance for SAP S/4HANA plant maintenance equipment.',
    re: /equipment|maintenance technician|troubleshoot/i,
    title: 'Equipment Troubleshooting Agent', short: 'equipment history and troubleshooting guidance for technicians',
    problem: 'Maintenance technicians lose time searching past work orders, notifications and manuals before they can fix a failure. Knowledge about recurring failures stays with experienced colleagues.',
    context: 'SAP Signavio maps the intent to the end-to-end process "Acquire to Decommission", phase "Maintain to Operate": manage maintenance notifications, work orders and equipment history (SAP S/4HANA Asset Management).',
    goals: [['Equipment found', 'The technician names equipment by number or description.'], ['History summarized', 'Recent notifications, failures, causes and fixes are listed.'], ['Guidance given', 'Step-by-step checks for the reported symptom, based on history and the troubleshooting guide.']],
    proc: ['Acquire to Decommission', [['Maintain to Operate (generic)', [['Manage maintenance notifications (BPS-510)', ['Maintenance Notification Management']], ['Execute maintenance (BPS-512)', ['Maintenance Order Management, Equipment History']]]]]],
    fit: [['Read equipment master', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_EQUIPMENT:v1', '', '', '', 'No'], ['Read maintenance history', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_MAINTNOTIFICATION:v1', '', '', '', 'No'], ['Troubleshooting guidance', 'SAP Generative AI Hub', '', '', '', '', 'Partly']],
    fitPct: 89, sol: 'Equipment Troubleshooting Agent — AI Agent on SAP BTP', solDesc: 'A pro-code Python AI agent (A2A protocol) on SAP BTP that reads simulated equipment master data and maintenance history and gives step-by-step troubleshooting guidance for a reported symptom.',
    qs: [{ q: 'Which equipment types should the agent cover first?', multi: true, opts: ['Pumps', 'Compressors', 'Conveyors', 'All equipment in the plant'] }, { q: 'Where does the equipment history come from?', opts: ['Simulated SAP S/4HANA maintenance data', 'SAP S/4HANA Cloud Public Edition (notifications and orders)', 'Other'] }],
    tools: [['get_equipment', 'Equipment lookup', 'By number or description'], ['get_maintenance_history', 'Maintenance history', 'Notifications and orders, newest first'], ['get_troubleshooting_steps', 'Troubleshooting guidance', 'Safety first: lock-out steps included']],
    skills: ['troubleshooting-guidance'], data: 'equipment_data.py', dataNote: 'Simulated equipment: 3 machines with failure history',
    dataPy: 'EQUIPMENT = [\n' + EQ.map(e => `    {"equipment": "${e[0]}", "description": "${e[1]}", "plant": "${e[2]}"},`).join('\n') + '\n]\n',
    prompts: ['Show the maintenance history of pump P-101', 'Compressor C-210 is overheating. What should I check?', 'Conveyor CV-3 belt is slipping', 'Which equipment failed most recently?'],
    tests: 31, owner: 'Plant Maintenance',
    answer(t, text) {
      const e = EQ.find(x => t.includes(x[0]) || t.includes(x[1].split(' ').pop().toLowerCase()) || t.includes(x[1].split(' ').slice(0, -1).join(' ').toLowerCase()) || (/pump/.test(t) && /pump/i.test(x[1])) || (/compressor/.test(t) && /compressor/i.test(x[1])) || (/conveyor|belt/.test(t) && /conveyor/i.test(x[1])));
      const g = GUIDE.find(x => x[0].test(t));
      if (e && g && !/history/.test(t)) { const past = e[3].find(x => g[0].test(x[1].toLowerCase())); return [`**Troubleshooting ${e[1]} (${e[0]}, ${e[2]})**\n\n${SIM}\n\n**Before you start:** lock out and tag out the equipment.\n\n**Checks:**\n${g[1].map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n${past ? `**Same symptom before:** ${past[0]}: ${past[1]}, cause ${past[2]}, fix: ${past[3]}. Start there.` : 'No earlier failure with this symptom on this equipment.'}\n\nIf the checks do not solve it, create a maintenance notification (priority 2).`, ['get_equipment', 'get_maintenance_history', 'get_troubleshooting_steps']]; }
      if (e) return [`**Maintenance history of ${e[1]} (${e[0]}, ${e[2]})**\n\n${SIM}\n\n` + tbl(['Date', 'Symptom', 'Cause', 'Fix'], e[3]), ['get_equipment', 'get_maintenance_history']];
      if (/recent|latest|most|which equipment|failed/.test(t)) { const all = EQ.flatMap(x => x[3].map(y => [y[0], x[1], y[1]])).sort((a, b) => b[0].localeCompare(a[0])); return [`**Latest failures**\n\n${SIM}\n\n` + tbl(['Date', 'Equipment', 'Symptom'], all.slice(0, 4)), ['get_maintenance_history']]; }
      return null;
    },
  });

  /* ---------- Supplier Performance Assistant (joule-studio-spend-supplier-assistant) ---------- */
  // supplier, name, category, on-time %, quality %, price variance %, risk, approved alternative
  const SUP = [['17300001', 'Domestic US Supplier 1', 'Electronics', 96.2, 99.1, 1.2, 'Low', ''], ['17300002', 'Inlandslieferant DE 2', 'Packaging', 81.5, 94.0, 4.8, 'High', '17300005 Bavaria Pack GmbH'],
    ['17300003', 'Precision Parts Ltd.', 'Machined parts', 88.0, 97.5, 2.1, 'Medium', '17300006 Midwest Machining Inc.'], ['17300004', 'Global Chem Corp.', 'Chemicals', 74.3, 91.2, 6.5, 'High', '17300007 PureChem AG'],
    ['17300005', 'Bavaria Pack GmbH', 'Packaging', 97.8, 98.6, 0.4, 'Low', ''], ['17300006', 'Midwest Machining Inc.', 'Machined parts', 94.1, 98.9, 1.0, 'Low', ''], ['17300007', 'PureChem AG', 'Chemicals', 95.5, 98.2, 0.8, 'Low', '']];
  const score = r => Math.round(r[3] * 0.4 + r[4] * 0.4 + Math.max(0, 100 - r[5] * 10) * 0.2);
  D.add('supp', {
    intent: 'An AI agent that monitors supplier performance (on-time delivery, quality, price variance), identifies at-risk suppliers, and recommends approved alternative suppliers using simulated procurement data.',
    re: /supplier performance|at-risk suppliers|supplier risk|alternative suppliers/i,
    title: 'Supplier Performance Assistant', short: 'supplier KPIs, at-risk suppliers and approved alternatives',
    problem: 'Procurement teams find out too late that a supplier is slipping. KPI data sits in several reports, and finding an approved alternative takes manual research.',
    context: 'Maps to "Source to Pay", phase "Source to Contract" and "Procure to Receipt": supplier evaluation, supplier risk and sourcing (SAP S/4HANA Sourcing and Procurement, SAP Ariba).',
    goals: [['KPIs reviewed', 'On-time delivery, quality and price variance per supplier.'], ['Risk flagged', 'Suppliers below thresholds are marked Medium or High risk.'], ['Alternative proposed', 'An approved alternative supplier in the same category is recommended.']],
    proc: ['Source to Pay', [['Source to Contract (generic)', [['Manage supplier performance (BPS-310)', ['Supplier Evaluation, Supplier Risk']]]], ['Procure to Receipt (generic)', [['Process purchase orders (BPS-320)', ['Purchase Order Management']]]]]],
    fit: [['Read supplier evaluation scores', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_SUPPLIEREVALUATION:v1', '', '', '', 'Partly'], ['Read purchase order history', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_PURCHASEORDER_PROCESS_SRV:v1', '', '', '', 'No'], ['Recommend approved alternatives', '—', '', '', '', '', 'Yes']],
    fitPct: 86, qs: [{ q: 'Which KPIs define supplier performance for you?', multi: true, opts: ['On-time delivery', 'Quality (defect rate)', 'Price variance', 'Other'] }, { q: 'When is a supplier at risk?', opts: ['On-time delivery below 85% or quality below 95%', 'Overall score below 85', 'Other'] }],
    tools: [['get_supplier_kpis', 'Supplier KPIs', 'On-time, quality, price variance, score'], ['identify_at_risk_suppliers', 'Risk check', 'Thresholds: on-time < 85 %, quality < 95 %'], ['recommend_alternative_suppliers', 'Alternatives', 'Only approved suppliers of the same category']],
    skills: ['supplier-risk'], data: 'procurement_data.py', dataNote: 'Simulated procurement data: 6 suppliers in 4 categories',
    dataPy: 'SUPPLIERS = [\n' + SUP.map(r => `    {"supplier": "${r[0]}", "name": "${r[1]}", "category": "${r[2]}", "on_time_pct": ${r[3]}, "quality_pct": ${r[4]}, "price_variance_pct": ${r[5]}},`).join('\n') + '\n]\n',
    prompts: ['review all suppliers and their KPI scores', 'Which suppliers are currently trending toward risk?', 'Recommend an alternative for Global Chem Corp.', 'Show the KPIs of supplier 17300002'],
    tests: 34, owner: 'Procurement',
    answer(t, text) {
      const r = find(SUP, text);
      if (r && /alternativ|replace|instead/.test(t)) return [r[7] ? `**Approved alternative for ${r[1]}** (${r[2]}): **${r[7]}**.\n\n${SIM}\n\nReason: ${r[1]} has on-time delivery ${r[3]} % and quality ${r[4]} %. The alternative scores ${score(SUP.find(x => r[7].startsWith(x[0])))} of 100 in the same category.` : `${r[1]} is not at risk; no alternative needed.`, ['get_supplier_kpis', 'recommend_alternative_suppliers']];
      if (r) return [`**KPIs of ${r[1]} (${r[0]})**\n\n${SIM}\n\n` + tbl(['KPI', 'Value'], [['Category', r[2]], ['On-time delivery', r[3] + ' %'], ['Quality', r[4] + ' %'], ['Price variance', r[5] + ' %'], ['Score', score(r)], ['Risk', r[6]]]), ['get_supplier_kpis']];
      if (/review all|all suppliers|kpi|scores|overview/.test(t)) return [`**Supplier performance overview**\n\n${SIM}\n\n` + tbl(['Supplier', 'Category', 'On-time', 'Quality', 'Price var.', 'Score', 'Risk'], SUP.map(x => [`${x[1]} (${x[0]})`, x[2], x[3] + ' %', x[4] + ' %', x[5] + ' %', score(x), (x[6] === 'High' ? '🔴 ' : x[6] === 'Medium' ? '🟠 ' : '🟢 ') + x[6]])) + `\n\n**${SUP.filter(x => x[6] === 'High').length} suppliers are at high risk.** Ask me for an approved alternative.`, ['get_supplier_kpis', 'identify_at_risk_suppliers']];
      if (/risk|trend|slipping/.test(t)) return [`**Suppliers trending toward risk**\n\n${SIM}\n\n` + SUP.filter(x => x[6] !== 'Low').map(x => `- **${x[1]}** (${x[6]}): on-time ${x[3]} %, quality ${x[4]} %${x[7] ? ` → approved alternative: ${x[7]}` : ''}`).join('\n'), ['identify_at_risk_suppliers', 'recommend_alternative_suppliers']];
      return null;
    },
  });

  /* ---------- Invoice Exception Agent, n8n (create-invoice-exception-agent-with-n8n) ---------- */
  D.add('invexc', {
    intent: 'n8n workflow, triggered by a Joule Agent through a webhook, that reads blocked supplier invoices from SAP S/4HANA Cloud with the SAP MCP Client, lets an SAP Agent find the block reason across purchase order, goods receipt and supplier contract, and routes the findings to the AP clerk in SAP Task Center (SAP Human-in-the-Loop) before any release.',
    re: /blocked supplier invoices|invoice exception agent|block reason/i,
    title: 'Blocked Invoice Release Workflow', short: 'blocked supplier invoices: block-reason analysis and AP clerk approval',
    assetName: 'blocked-invoice-release-workflow',
    problem: 'AP teams manually investigate blocked supplier invoices in S/4HANA Cloud, cross-referencing POs, goods receipts and supplier contracts across multiple screens. Blocked invoices delay payment runs and risk late-payment penalties.',
    context: 'Maps to "Source to Pay", phase "Invoice to Pay": process supplier invoices and manage payables exceptions. The root cause is one of three mismatches: PO price/quantity, missing goods receipt or supplier contract deviation.',
    goals: [['Blocked invoices read', 'All blocked supplier invoices are read with the SAP MCP Client.'], ['Block reason found', 'An SAP Agent compares PO, goods receipt and supplier contract per invoice.'], ['AP clerk decides', 'The consolidated analysis goes to the AP clerk in SAP Task Center; nothing is released without approval.'], ['Caller answered', 'The workflow always responds to the Joule Agent, even when a step fails.']],
    proc: ['Source to Pay', [['Invoice to Pay (generic)', [['Process supplier invoices (BPS-325)', ['Invoice Management, Invoice Verification']], ['Manage payables exceptions (BPS-327)', ['Accounts Payable Exception Handling']]]]]],
    fit: [['Read blocked invoices', 'SAP S/4HANA Cloud (SAP MCP Client)', 'sap.s4:apiResource:API_SUPPLIERINVOICE_PROCESS_SRV:v1', 'sap.mcp:server:s4-supplier-invoice:v1', '1.0.0', '', 'No'], ['Analyze block reason', 'SAP Agent node', '', '', '', '', 'Partly'], ['AP clerk approval', 'SAP Task Center (Human-in-the-Loop)', '', '', '', 'sap.afc:apiResource:TaskProviderV2:v1', 'No'], ['Release invoice', 'SAP S/4HANA Cloud (SAP MCP Client)', 'sap.s4:apiResource:API_SUPPLIERINVOICE_PROCESS_SRV:v1', '', '', '', 'No']],
    fitPct: 91, sol: 'n8n Workflow: Blocked Invoice Release', solDesc: 'An n8n workflow with a webhook trigger called by a Joule Agent. SAP MCP Client nodes read blocked invoices and their PO, goods receipt and contract; an embedded AI Agent node finds the block reason; SAP Human-in-the-Loop sends the analysis to the AP clerk in SAP Task Center; only approved invoices are released.',
    qs: [{ q: 'Who should approve the release of a blocked invoice in SAP Task Center?', chips: true, opts: ['The AP clerk of the company code', 'A fixed AP clerk (static configuration)', 'The buyer of the purchase order'] }],
    tools: [['get_blocked_invoices', 'Blocked invoices', 'SAP MCP Client, read-only'], ['analyze_block_reason', 'Block reason', 'PO price/quantity, missing GR, contract deviation'], ['release_invoice', 'Release', 'Only after AP clerk approval']],
    n8n: ['Webhook (Joule Agent)', 'SAP MCP Client: Get Blocked Invoices', 'Split Out Invoices', 'SAP MCP Client: Get PO, GR and Contract', 'AI Agent: Analyze Block Reason', 'SAP Human-in-the-Loop: AP Clerk Approval', 'Approved?', 'SAP MCP Client: Release Invoice', 'Build Summary', 'Respond to Webhook'],
    prompts: ['Which invoices are blocked?', 'Why is invoice 5105600112 blocked?'], tests: 18, owner: 'Accounts Payable',
  });

  /* ---------- Billing Completeness data product (joule-studio-bdc-agent-create) ---------- */
  const SO = []; { const cust = ['Best Run SAP Company', 'Acme Corporation', 'Globex Retail GmbH', 'Initech Manufacturing', 'Sunrise Retail Group']; const org = ['1710', '1010', '1710', '1110'];
    for (let i = 0; i < 40; i++) { const v = 2000 + ((i * 7919) % 48000); const st = i % 5 === 0 ? 0 : i % 3 === 0 ? 0.4 + (i % 4) * 0.1 : 1; SO.push(['00000' + (6100 + i * 3), cust[i % 5], org[i % 4], `2026-${String(1 + (i % 11)).padStart(2, '0')}-${String(1 + (i * 3) % 27).padStart(2, '0')}`, v, Math.round(v * st), st === 1 ? 'Fully Billed' : st === 0 ? 'Not Billed' : 'Partially Billed']); } }
  D.SO = SO;
  D.DP = {
    steps: ['Join Sales Order items with Billing Document items on SalesDocument and SalesDocumentItem', 'Sum the billed net amount per sales order item', 'Compute UnbilledValue = OrderedValue − BilledValue', 'Derive BillingCompletionStatus: Fully Billed, Partially Billed, Not Billed', 'Expose the result with sales organization, customer and order date'],
    dpd: { namespace: 'sap.practice.o2c', name: 'SalesOrderBillingCompleteness', title: 'Sales Order Billing Completeness', version: '1.0.0', formation: 'Order-to-Cash', description: 'Real-time Order-to-Cash data foundation: every sales order with its billed and unbilled value, to protect revenue, accelerate cash flow and replace manual reporting.',
      inputs: [{ title: 'Sales Order', ordId: 'sap.s4com:dataProduct:SalesOrder:v1' }, { title: 'Billing Document', ordId: 'sap.s4com:dataProduct:BillingDocument:v1' }],
      fields: [['SalesOrder', 'String(10)', 'Sales order number'], ['SoldToPartyName', 'String(80)', 'Customer'], ['SalesOrganization', 'String(4)', 'Sales organization'], ['SalesOrderDate', 'Date', 'Order date'], ['OrderedValue', 'Decimal(15,2)', 'Net value of the order (USD)'], ['BilledValue', 'Decimal(15,2)', 'Net value billed so far (USD)'], ['UnbilledValue', 'Decimal(15,2)', 'Ordered minus billed'], ['BillingCompletionStatus', 'String(20)', 'Fully Billed, Partially Billed, Not Billed']].map(f => ({ name: f[0], type: f[1], description: f[2] })) },
    preview: n => tbl(['SalesOrder', 'SoldToPartyName', 'SalesOrganization', 'SalesOrderDate', 'OrderedValue', 'BilledValue', 'UnbilledValue', 'BillingCompletionStatus'], SO.slice(0, n).map(r => [r[0], r[1], r[2], r[3], r[4].toFixed(2), r[5].toFixed(2), (r[4] - r[5]).toFixed(2), r[6]])),
  };
  D.add('bdc', {
    intent: 'A data product combining Sales Orders and Billing Documents for a real-time Order-to-Cash data foundation that protects revenue, accelerates cash flow, and eliminates manual reporting.',
    re: /data product/i, title: 'Billing Completeness Data Product', short: 'an Order-to-Cash data product from sales orders and billing documents',
    problem: 'Finance cannot see in real time which sales orders are not (fully) billed. Reports are built by hand from several extracts, and unbilled revenue is found late.',
    context: 'SAP Business Data Cloud, formation Order-to-Cash: the SAP-managed data products Sales Order and Billing Document from SAP S/4HANA are combined into a derived (customer-managed) data product.',
    goals: [['Inputs found', 'Sales Order and Billing Document data products in the formation.'], ['Data product defined', 'Joined, aggregated and classified by billing completion status.'], ['Ready for analytics', 'Published so that analytic models and agents can use it.']],
    proc: ['Lead to Cash', [['Invoice to Cash (generic)', [['Manage billing (BPS-212)', ['Billing, Revenue Recognition']]]]]],
    fit: [['Sales order data', 'SAP Business Data Cloud', 'sap.s4com:dataProduct:SalesOrder:v1', '', '', '', 'No'], ['Billing document data', 'SAP Business Data Cloud', 'sap.s4com:dataProduct:BillingDocument:v1', '', '', '', 'No'], ['Billing completeness logic', 'Data Product Creation Agent', '', '', '', '', 'Yes']],
    fitPct: 93, sol: 'Derived data product Sales Order Billing Completeness', solDesc: 'A customer-managed data product in SAP Business Data Cloud, created by the Data Product Creation Agent from the Sales Order and Billing Document data products.',
    qs: [{ q: 'Which formation should the data product belong to?', chips: true, opts: ['Order-to-Cash', 'Finance', 'Other'] }],
    tools: [['search_data_products', 'Find data products', 'In the formation'], ['create_data_product', 'Create the DPD', 'Customer-managed']], prompts: ['show a data preview of the first 10 rows in md format', 'publish the data product'], tests: 6, owner: 'Finance Data Office',
  });
  const STAT = ['Fully Billed', 'Partially Billed', 'Not Billed'];
  const bar = (v, max) => '█'.repeat(Math.max(1, Math.round(v / max * 24)));
  D.add('billing', {
    intent: 'Conversational analytics agent on an analytic model built on the Sales Order Billing Completeness data product: billing completeness, partially billed orders and revenue leakage across SAP S/4HANA order-to-cash.',
    re: /billing completeness and revenue recognition/i, title: 'Billing Completeness and Revenue Recognition Agent', short: 'billing completeness and revenue leakage analytics', simNote: false,
    problem: 'Finance and operations users cannot easily see how much ordered value is stuck before billing.', context: 'Analytic model on the derived data product Sales Order Billing Completeness (SAP Business Data Cloud).',
    goals: [['Breakdown', 'Ordered value by billing completion status.'], ['Gaps found', 'Partially billed orders and revenue leakage by sales organization.']],
    proc: ['Lead to Cash', [['Invoice to Cash (generic)', [['Manage billing (BPS-212)', ['Billing, Revenue Recognition']]]]]], fit: [['Analytics on billing data', 'SAP Business Data Cloud', '', '', '', '', 'No']],
    tools: [['query_analytic_model', 'Analytic model query', 'Sales Order Billing Completeness'], ['render_chart', 'Charts', 'Bar and column charts']],
    prompts: ['What is the breakdown of our ordered value by billing completion status?', 'Which sales orders are partially billed?', 'Where do we have revenue leakage by sales organization?'], tests: 12,
    answer(t) {
      if (/breakdown|completion status|billing status/.test(t)) { const sums = STAT.map(s => SO.filter(r => r[6] === s).reduce((a, r) => a + r[4], 0)); const tot = sums.reduce((a, b) => a + b, 0); const max = Math.max(...sums);
        return [`**Ordered value by billing completion status** (USD, ${SO.length} sales orders)\n\n` + tbl(['Status', 'Ordered value', 'Share', 'Chart'], STAT.map((s, i) => [s, sums[i].toLocaleString('en-US'), (sums[i] / tot * 100).toFixed(1) + ' %', bar(sums[i], max)])) + `\n\n${(sums[1] + sums[2]).toLocaleString('en-US')} USD of ordered value is not fully billed. Ask which orders are partially billed to drill down.`, ['query_analytic_model', 'render_chart']]; }
      if (/partial/.test(t)) return [`**Partially billed sales orders**\n\n` + tbl(['Sales order', 'Customer', 'Ordered', 'Billed', 'Unbilled'], SO.filter(r => r[6] === 'Partially Billed').map(r => [r[0], r[1], r[4].toLocaleString('en-US'), r[5].toLocaleString('en-US'), (r[4] - r[5]).toLocaleString('en-US')])), ['query_analytic_model']];
      if (/leak|sales org|revenue/.test(t)) { const orgs = [...new Set(SO.map(r => r[2]))]; return [`**Unbilled value by sales organization** (potential revenue leakage)\n\n` + tbl(['Sales organization', 'Unbilled value (USD)', 'Orders affected'], orgs.map(o => { const rs = SO.filter(r => r[2] === o && r[6] !== 'Fully Billed'); return [o, rs.reduce((a, r) => a + r[4] - r[5], 0).toLocaleString('en-US'), rs.length]; })), ['query_analytic_model', 'render_chart']]; }
      return null;
    },
  });
  // a pre-deployed solution for the Test step of joule-studio-bdc-agent-create (SAP's Agent Lab has it ready)
  D.seed2 = () => {
    const js = S.js; if (js.seeded2 || !window.JW || !JW._) return; js.seeded2 = 1; const X = JW._;
    const s = X.newSolution({ name: 'Billing completeness and revenue recognition agent', type: 'Agent', intent: D.P.billing.intent, quick: true });
    s.prof = 'billing'; s.created = s.updated = new Date(Date.now() - 3 * 86400000).toISOString();
    X.applyIntent(s); X.applyReq(s); X.applySpec(s); X.applySol(s);
    s.deploys = [{ no: 1, env: 'Development', at: s.created, by: 'agent-lab@example.com', status: 'Running', done: 'Completed', assets: s.assets.map(a => ({ name: a.name, kind: a.kind, status: 'Running' })) }]; s.status = 'Deployed'; s.phase = 6;
    js.solutions.splice(js.solutions.indexOf(s), 1); js.solutions.push(s);
  };
})();
