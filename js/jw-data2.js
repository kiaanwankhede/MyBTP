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
  const tbl = (head, rows = []) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');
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
    goals: [['Blocked invoices read', 'All blocked supplier invoices are read with the SAP MCP Client.'], ['Block reason found', 'A model compares PO, goods receipt and supplier contract per invoice.'], ['AP clerk decides', 'The consolidated analysis goes to the AP clerk in SAP Task Center; nothing is released without approval.'], ['Caller answered', 'The workflow always responds to the Joule Agent, even when a step fails.']],
    reqs: [
      { t: 'One call starts the check', aim: 1, who: 'As a Joule Agent', want: 'I start the check with one call and get one answer that I can show to the user', ok: ['A POST call to the webhook starts the workflow', 'A company code in the call limits the check, without it all company codes are checked', 'If no invoice is blocked, the answer says so at once'] },
      { t: 'All documents of a blocked invoice', aim: 1, need: 'Invoice, purchase order, goods receipts and contract stand in different apps.', who: 'As an AP clerk', want: 'I no longer look up the documents of an invoice myself', ok: ['All supplier invoices with a payment block are read from SAP S/4HANA', 'Each invoice comes with its purchase order, goods receipts and contract'] },
      { t: 'The reason of each block', aim: 1, need: 'SAP S/4HANA shows that an invoice is blocked, but not what to do about it.', who: 'As an AP clerk', want: 'I read for each invoice why it is blocked, with the numbers', ok: ['The reason is one of these: price, quantity, goods receipt missing, contract, none', 'Each finding ends with a recommendation: release or do not release', 'The model writes the analysis and changes nothing'] },
      { t: 'One decision in SAP Task Center', aim: 2, need: 'A release leads to a payment, so a model must not decide about it.', who: 'As an AP clerk', want: 'I decide once about all invoices that can be released', ok: ['The task shows the findings of all invoices', 'Nothing is released before the decision', 'After a rejection all invoices stay blocked'] },
      { t: 'Release of the approved invoices', aim: 3, need: 'After the decision somebody still has to remove each payment block by hand.', who: 'As an AP clerk', want: 'my approval removes the payment block, and I open no other app', ok: ['Only invoices with the recommendation release are released', 'Each release carries the note that the AP clerk approved it'] },
      { t: 'An answer in every case', aim: 1, need: 'A caller that gets no answer waits until its time is over.', who: 'As a Joule Agent', want: 'I always get an answer, also when nothing was released', ok: ['Every branch ends at the node Respond to Webhook', 'The answer names the released invoices and the finding of each invoice'], prio: 'high' },
    ],
    aims: ['Find the reason of a block without looking into four apps', 'Let the AP clerk decide once, with all facts in front of them', 'Release nothing without a recorded approval'],
    metrics: [['Blocked invoices with a documented reason', '0%', '100%', 'with the first release'], ['Releases with a recorded approval', 'unknown', '100%', 'with the first release'], ['Apps that a clerk opens for one invoice', '4', '1', '']],
    people: [['AP clerk', 'finds out why invoices are blocked and decides about their release', 'gets one task with all findings and decides there'], ['User of the Joule Agent', 'asks in the chat which invoices are blocked', 'reads the reasons and the result in the same chat']],
    miles: [['M1 Check requested', 'the webhook has the call of the agent', 'the call never reaches the webhook'], ['M2 Reasons found', 'each blocked invoice has a finding', 'the answer of the model cannot be read'], ['M3 Clerk decided', 'the task in SAP Task Center is completed', 'the task is still open when the payment run starts'], ['M4 Invoices released', 'SAP S/4HANA confirms each release', 'SAP S/4HANA refuses a release'], ['M5 Answer sent', 'the agent has the summary', 'the agent waits longer than its timeout']],
    find: ['The intent asks for a SAP Agent. No deployed agent of your landscape compares these four documents, so a model node (SAP AI Core) does it.'],
    proc: ['Source to Pay (generic)', [['Invoice to Pay (generic)', [['Process supplier invoices (BPS-325)', ['Receive and process supplier invoices']], ['Process accounts payables and release payment (BPS-334)', ['Process accounts payable (AP)']]]], ['Procure to Receipt (generic)', [['Purchase products and services (BPS-329)', ['Manage purchase order']]]]]],
    fit: [['Read blocked invoices and their documents', 'SAP S/4HANA Cloud (SAP MCP Client)', 'sap.s4:apiResource:API_SUPPLIERINVOICE_PROCESS_SRV:v1', 'sap.mcp:server:s4-supplier-invoice:v1', '1.0.0', '', 'No', 'Reads only'], ['Analyze block reason', 'SAP AI Core (model)', '', '', '', '', 'Partly', 'The prompt is part of this solution'], ['AP clerk approval', 'SAP Task Center (Human-in-the-Loop)', '', '', '', 'sap.afc:apiResource:TaskProviderV2:v1', 'No', 'One task for all invoices'], ['Release invoice', 'SAP S/4HANA Cloud (SAP MCP Client)', 'sap.s4:apiResource:API_SUPPLIERINVOICE_PROCESS_SRV:v1', '', '', '', 'No', 'Changes data, only after the approval']],
    fitPct: 91, sol: 'n8n Workflow: Blocked Invoice Release', solDesc: 'An n8n workflow with a webhook trigger called by a Joule Agent. SAP MCP Client nodes read blocked invoices and their PO, goods receipt and contract; a model finds the block reason; SAP Human-in-the-Loop sends the analysis to the AP clerk in SAP Task Center; only approved invoices are released.',
    qs: [{ q: 'Who should approve the release of a blocked invoice in SAP Task Center?', who: 1, chips: true, opts: ['The AP clerk of the company code', 'A fixed AP clerk (static configuration)', 'The buyer of the purchase order'] }],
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
  /* ---------- batch 4: agents with mandatory business goals even in Quick Create ---------- */
  const BIZ = opts => ({ q: 'Confirm the Business Goals & Success Criteria: which measurable outcome should this agent achieve?', multi: true, opts: opts.concat(['Other (type it in the chat)']) });
  P.supp.bizq = BIZ(['Reduce supply chain disruptions by 20%', 'Cut time to identify at-risk suppliers by 50%', 'No baseline yet']);
  P.supp.mcp = [['Supplier Evaluation Scorecard MCP', 'Supplier evaluation scores per period', ['get_scorecards']], ['Operational Score MCP', 'Delivery and quality KPI trends', ['get_operational_scores']], ['Purchase Order MCP', 'Purchase order history', ['get_purchase_orders']]];
  P.cx.bizq = BIZ(['Increase quote win rate by 10%', 'Keep average margin above target', 'Cut discount approval time by 50%']);
  P.cx.mcp = [['Sales Order MCP', 'Order history from SAP S/4HANA SD', ['get_sales_orders']], ['Pricing Conditions MCP', 'Pricing and margin data', ['get_price_conditions']], ['Opportunity MCP', 'Pipeline context from SAP Sales Cloud', ['get_opportunities']]];

  // Balance confirmations (balance-confirmation-agent)
  const BP = [['10300001', 'Bike Parts GmbH', 'Verification', 48250.00, 48250.00, 'DE'], ['10300002', 'Sunrise Components Ltd.', 'Verification', 14100.00, 12900.00, 'GB'], ['10300003', 'Nordic Steel AB', 'Balance list', null, 31480.50, 'SE'], ['10300004', 'Lago Logistica S.r.l.', 'Exception-only', 7820.00, 7820.00, 'IT']];
  const BAL_OI = { '10300002': [['1900004711', '2026-10-14', 8400.00], ['1900004789', '2026-11-03', 5700.00], ['1700000312', '2026-11-20', -1200.00]] };
  D.add('bal', {
    intent: 'An agent that automatically processes incoming balance confirmation requests from business partners and generates appropriate, legally compliant response letters, to reduce processing time, minimize follow-up inquiries and improve the quality and traceability of communication.',
    re: /balance confirmation/i, title: 'Balance Confirmation Agent', short: 'balance confirmation requests: classify, reconcile, answer with a compliant letter',
    problem: 'Finance teams waste significant time manually processing incoming balance confirmation requests: looking up open items in SAP, reconciling figures and drafting response letters. Letters are inconsistent and the audit trail is fragmented.',
    context: 'Maps to "Record to Report": manage accounts receivable and payable balances, period-end and year-end closing, external audit requests (SAP S/4HANA Financial Accounting).',
    goals: [['Request classified', 'Verification, balance list or exception-only request.'], ['Balance reconciled', 'Stated figures compared with open items and balances from SAP S/4HANA (deterministic engine).'], ['Letter generated', 'Localized, legally compliant response letter; human review only for discrepancies and disputes.'], ['Audit trail', 'Every request and response is logged.']],
    proc: ['Record to Report', [['Close and report (generic)', [['Manage period-end closing (BPS-430)', ['Accounts Receivable, Accounts Payable, Balance Confirmation']]]]]],
    fit: [['Business partner identity', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_BUSINESS_PARTNER:v1', '', '', '', 'No'], ['Open items and balances', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_GLACCOUNTLINEITEM:v1', '', '', '', 'No'], ['Classification and letters', '—', '', '', '', '', 'Yes']],
    fitPct: 91, sol: 'Balance Confirmation Agent — AI Agent on SAP BTP', solDesc: 'A pro-code Python AI agent (A2A) with a deterministic reconciliation engine separated from the LLM layer. Three read-only MCP servers (Business Partner, GL Account Line Items, Accounting Document) give it SAP S/4HANA data; letters are generated with SAP Generative AI Hub.',
    bizq: BIZ(['Reduce processing time per request by 60%', 'Reduce follow-up inquiries by 30%', 'Full audit trail for 100% of requests']),
    mcp: [['Business Partner MCP', 'Who is asking: partner master data, addresses, customer/vendor links', ['get_business_partner']], ['GL Account Line Items MCP', 'Open invoices and credit memos, balance at the confirmation date', ['get_open_items', 'get_balance']], ['Accounting Document MCP', 'Document references for every figure', ['get_accounting_document']]],
    tools: [['classify_request', 'Request type', 'Verification, balance list, exception-only; low confidence → human'], ['reconcile_balance', 'Reconciliation', 'Deterministic; read-only SAP access'], ['generate_response_letter', 'Response letter', 'Template-validated before dispatch']],
    skills: ['letter-templates'], data: 'balance_data.py', dataNote: 'Simulated partners, open items and balances',
    dataPy: 'PARTNERS = [\n' + BP.map(b => `    {"bp": "${b[0]}", "name": "${b[1]}", "request": "${b[2]}", "stated": ${b[3]}, "sap_balance": ${b[4]}},`).join('\n') + '\n]\n',
    prompts: ['Process the balance confirmation request from Bike Parts GmbH as of 2026-11-30', 'Sunrise Components Ltd. states a balance of EUR 14,100.00. Please check it.', 'Nordic Steel AB asks for a balance list as of 2026-11-30', 'Which requests need human review?'], tests: 41, owner: 'Finance Operations',
    answer(t, text) {
      const b = find(BP, text);
      if (b) { const diff = b[3] == null ? 0 : b[3] - b[4]; const ok = Math.abs(diff) < 0.01; const oi = BAL_OI[b[0]];
        return [`**Balance confirmation: ${b[1]} (BP ${b[0]})**\n\n${SIM}\n\n` + tbl(['Step', 'Result'], [['Classification', `${b[2]} request (confidence 0.94)`], ['Balance in SAP as of 2026-11-30', eur(b[4]).replace('€', 'EUR')], ['Stated by partner', b[3] == null ? '— (balance list requested)' : eur(b[3]).replace('€', 'EUR')], ['Reconciliation', b[3] == null ? 'Not needed' : ok ? '✅ Match' : `⚠️ Difference EUR ${Math.abs(diff).toFixed(2)}`]]) +
          (oi ? `\n\n**Open items in SAP:**\n\n` + tbl(['Document', 'Date', 'Amount (EUR)'], oi.map(r => [r[0], r[1], r[2].toFixed(2)])) + '\n\nThe credit memo 1700000312 (EUR −1,200.00) is probably missing in the partner\'s figures.' : '') +
          (ok || b[3] == null ? `\n\n**Draft letter (${b[5]}):**\n\n> Dear Sir or Madam, we confirm that according to our records the balance of your account ${b[0]} as of 30 November 2026 is ${eur(b[4]).replace('€', 'EUR')}${b[3] == null ? ' (balance list attached)' : ', which agrees with your statement'}. Kind regards, RaiLona Finance\n\nStatus: **ready to dispatch** (template validated).` : '\n\nStatus: **routed to human review** (difference above the threshold of EUR 50.00). No letter is sent until a reviewer approves.'), ['classify_request', 'reconcile_balance', 'generate_response_letter']]; }
      if (/review|human|discrepan/.test(t)) return [`**Requests waiting for human review**\n\n${SIM}\n\n- Sunrise Components Ltd. (BP 10300002): difference EUR 1,200.00 (credit memo not considered by partner)`, ['reconcile_balance']];
      return null;
    },
  });

  // Budget variance (budget-variance-agent)
  const CC = [['10101101', 'Production Hall 1', 42000, 'Direct'], ['10101201', 'Production Hall 2', 36500, 'Direct'], ['10101902', 'Facility Management (shared)', 18000, 'Cascade']];
  const MONTHS = ['Oct', 'Nov', 'Dec'];
  D.add('budget', {
    intent: 'An agent that detects unexpected cost increases (e.g. energy price hikes), identifies affected cost centers, proposes revised plans and budgets for the remaining fiscal periods with calculations and forecast deltas, drafts an approval email with a plan vs. revised plan vs. forecast chart, and applies the budget updates in SAP S/4HANA after approval.',
    re: /budget|cost increase|cost center increase|energy price/i, title: 'Budgeting Agent for Cost Center Increases', short: 'cost increase detection, revised cost center budgets and approval',
    problem: 'Mid-year cost shocks (energy, surcharges) are spotted late. Affected cost centers are found by hand in the hierarchy, revised budgets are calculated in spreadsheets and approvals take hours.',
    context: 'Maps to "Record to Report", phase "Plan to Perform": cost center planning, budget management and forecasting (SAP S/4HANA Cost Center Accounting, financial planning).',
    goals: [['Anomaly detected', 'Cost increase above the configured threshold.'], ['Affected cost centers', 'Direct and cascade impact through the hierarchy.'], ['Revised plan', 'Remaining periods with calculations, assumptions and deltas.'], ['Approved write-back', 'Budgets written to SAP S/4HANA only after approval, with an audit log.']],
    proc: ['Record to Report', [['Plan to Perform (generic)', [['Plan and budget cost centers (BPS-410)', ['Cost Center Planning, Budget Management']]]]]],
    fit: [['Read actuals and plan', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_FINPLANNINGDATA_SRV:v1', '', '', '', 'No'], ['Cost center hierarchy', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_COSTCENTER_SRV:v1', '', '', '', 'No'], ['Scenario calculation and approval email', '—', '', '', '', '', 'Yes']],
    fitPct: 92, bizq: BIZ(['Detect cost anomalies within 1 day', 'Cut budget revision time from days to hours', 'Audit trail for every budget change']),
    mcp: [['Financial Planning MCP', 'Plan and actual data per cost center and period', ['get_plan_data', 'write_plan_data']], ['Cost Center MCP', 'Cost center master data and hierarchy', ['get_cost_centers']]],
    tools: [['detect_cost_anomaly', 'Anomaly detection', 'Threshold and scenario (spot, sustained, cascade)'], ['propose_revised_budget', 'Revised budget', 'Remaining fiscal periods, deltas'], ['draft_approval_email', 'Approval email', 'Chart: plan vs revised vs forecast'], ['apply_budget_update', 'Write-back', 'Only after approval; logged']],
    skills: ['budget-scenarios'], data: 'budget_data.py', dataNote: 'Simulated plan and actuals for 3 cost centers',
    dataPy: 'COST_CENTERS = [\n' + CC.map(c => `    {"cost_center": "${c[0]}", "name": "${c[1]}", "monthly_energy_plan_eur": ${c[2]}, "impact": "${c[3]}"},`).join('\n') + '\n]\n',
    prompts: ['Energy prices rise by 18% from October. Which cost centers are affected and what is the revised budget?', 'Draft the approval email', 'Approved. Apply the budget updates.'], tests: 46, owner: 'Controlling',
    answer(t, text, s) {
      const pct = +((/(\d+(?:\.\d+)?)\s*%/.exec(text) || [])[1] || 18);
      if (/approv/.test(t) && /apply|approved/.test(t) && s.budget) { s.budget.applied = 1; return [`**Budget updates applied** in SAP S/4HANA (plan version 0, fiscal year 2026, periods 010–012).\n\n${SIM}\n\n` + tbl(['Cost center', 'Periods', 'Change', 'Audit log'], CC.map(c => [`${c[0]} ${c[1]}`, '010–012', '+' + eur(c[2] * 3 * s.budget.pct / 100), 'logged ' + new Date().toISOString().slice(0, 10)])), ['apply_budget_update']]; }
      if (/email|approval/.test(t) && s.budget) { const tot = CC.reduce((a, c) => a + c[2] * 3 * s.budget.pct / 100, 0); return [`**Draft approval email**\n\n**To:** Selina Brandt (Head of Controlling)\n**Subject:** Approval needed: energy budget +${eur(tot)} for Q4 2026\n\nDear Selina,\n\nenergy prices rose by ${s.budget.pct}% from October. Three cost centers are affected (one by cascade from shared Facility Management). I propose to raise their Q4 budgets by ${eur(tot)} in total.\n\n**Plan vs. revised plan vs. forecast (Q4, EUR):**\n\n` + tbl(['Cost center', 'Original plan', 'Revised plan', 'Forecast', 'Chart']) + CC.map(c => { const o = c[2] * 3, r = o * (1 + s.budget.pct / 100), f = r * 1.01; return `\n| ${c[1]} | ${eur(o)} | ${eur(r)} | ${eur(f)} | ${'█'.repeat(Math.round(o / 9000))}${'▒'.repeat(Math.max(1, Math.round((r - o) / 9000)))} |`; }).join('') + '\n\nPlease reply **Approved** to apply the update.\n\nKind regards,\nBudgeting Agent', ['draft_approval_email']]; }
      if (/energy|cost increase|price|affected|cost center/.test(t)) { s.budget = { pct };
        return [`**Cost increase detected: energy +${pct}% from October 2026** (scenario: sustained increase, above the 5% threshold)\n\n${SIM}\n\n` + tbl(['Cost center', 'Impact', 'Plan per month', 'Revised per month', 'Delta Oct–Dec']) + CC.map(c => `\n| ${c[0]} ${c[1]} | ${c[3]} | ${eur(c[2])} | ${eur(c[2] * (1 + pct / 100))} | +${eur(c[2] * 3 * pct / 100)} |`).join('') + `\n\n**Assumptions:** the increase lasts for all remaining periods; Facility Management passes ${pct}% on to consuming cost centers by its allocation key.\n\nShall I draft the approval email?`, ['detect_cost_anomaly', 'propose_revised_budget']]; }
      return null;
    },
  });

  // Demand spike (build-a-demand-spike-agent)
  const DS = [['17100001', 'Best Run SAP Company', 180, 2450000, 'AAA'], ['17100002', 'Acme Corporation', 220, 980000, 'A'], ['17100003', 'Globex Retail GmbH', 140, 640000, 'BBB'], ['17100004', 'Initech Manufacturing', 160, 210000, 'BB'], ['17100005', 'Sunrise Retail Group', 90, 1320000, 'AA']];
  const RAT = { AAA: 1, AA: 0.9, A: 0.8, BBB: 0.6, BB: 0.4 };
  D.add('spike', {
    intent: 'An agent for demand spikes: when product stock is short, it scores and ranks customers by open order volume, year-to-date revenue and credit rating, produces a prioritized delivery batch plan, and applies it to the delivery schedules in SAP S/4HANA Cloud only after a human reviewer approves.',
    re: /demand spike|distribution shortage|delivery prioriti/i, title: 'Demand Spike Delivery Prioritization Agent', short: 'customer scoring and delivery allocation during stock shortages',
    problem: 'During a demand spike the available stock cannot fill all open orders. Allocation is decided manually and inconsistently, which risks key customer relationships and exposure from poor credit decisions.',
    context: 'Maps to "Lead to Cash", phase "Order to Fulfill": availability check, product allocation and delivery scheduling (SAP S/4HANA Sales, Logistics Execution).',
    goals: [['Orders retrieved', 'Open sales orders, billing history and credit data from SAP S/4HANA.'], ['Customers ranked', 'Dynamic score: open order volume, YTD revenue, credit rating.'], ['Plan approved', 'Batch delivery plan approved by a reviewer before any change in SAP.']],
    proc: ['Lead to Cash', [['Order to Fulfill (generic)', [['Allocate products and confirm orders (BPS-206)', ['Product Allocation, Availability Check']], ['Schedule deliveries (BPS-207)', ['Outbound Delivery Processing']]]]]],
    fit: [['Open sales orders', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_SALES_ORDER_SRV:v1', '', '', '', 'No'], ['Credit data', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_CRDTMBUSINESSPARTNER:v1', '', '', '', 'Partly'], ['Scoring and batch plan', '—', '', '', '', '', 'Yes']],
    fitPct: 90, bizq: BIZ(['Protect revenue of top-tier customers', 'Allocate within 1 hour of a shortage', 'Reduce credit exposure in allocations']),
    mcp: [['Sales Order MCP', 'Open sales orders and items', ['get_open_orders']], ['Billing Document MCP', 'Year-to-date revenue', ['get_billing_ytd']], ['Credit Management MCP', 'Credit ratings and limits', ['get_credit_rating']], ['Outbound Delivery MCP', 'Delivery schedules (write after approval)', ['update_delivery_schedule']]],
    tools: [['get_open_orders', 'Open orders', 'Per product'], ['score_customers', 'Customer scoring', 'Weights 40/40/20, configurable'], ['build_batch_plan', 'Batch plan', 'Allocates available stock by rank'], ['apply_allocation', 'Apply', 'Only after reviewer approval']],
    skills: ['allocation-scoring'], data: 'demand_data.py', dataNote: 'Simulated customers with open orders for product TG11',
    dataPy: 'CUSTOMERS = [\n' + DS.map(c => `    {"customer": "${c[0]}", "name": "${c[1]}", "open_qty": ${c[2]}, "ytd_revenue": ${c[3]}, "credit_rating": "${c[4]}"},`).join('\n') + '\n]\n',
    prompts: ['Product TG11 has only 500 pieces in stock. Prioritize the deliveries.', 'Explain the score of Initech Manufacturing', 'Approve the plan'], tests: 39, owner: 'Supply Chain Planning',
    answer(t, text, s) {
      const maxO = Math.max(...DS.map(c => c[2])), maxR = Math.max(...DS.map(c => c[3]));
      const sc = c => +(0.4 * c[2] / maxO + 0.4 * c[3] / maxR + 0.2 * RAT[c[4]]).toFixed(2);
      if (/approv/.test(t) && s.spike) return [`**Plan approved.** Delivery schedules updated in SAP S/4HANA for ${s.spike.filter(x => x[1] > 0).length} customers. Audit log written.`, ['apply_allocation']];
      const one = find(DS, text); if (one && /score|explain|why/.test(t)) return [`**Score of ${one[1]}: ${sc(one)}**\n\n- Open order volume ${one[2]} PC → 0.4 × ${(one[2] / maxO).toFixed(2)}\n- YTD revenue ${eur(one[3])} → 0.4 × ${(one[3] / maxR).toFixed(2)}\n- Credit rating ${one[4]} → 0.2 × ${RAT[one[4]]}`, ['score_customers']];
      if (/prioriti|allocat|stock|spike|shortage|rank/.test(t)) { let left = +((/(\d+)\s*(pieces|pc|units)/i.exec(text) || [])[1] || 500); const rank = DS.slice().sort((a, b) => sc(b) - sc(a)); s.spike = rank.map(c => { const q = Math.min(c[2], left); left -= q; return [c, q]; });
        return [`**Delivery batch plan for TG11** (${s.spike.reduce((a, x) => a + x[1], 0)} pieces available, ${DS.reduce((a, c) => a + c[2], 0)} ordered)\n\n${SIM}\n\n` + tbl(['Rank', 'Customer', 'Score', 'Ordered', 'Allocated', 'Batch']) + s.spike.map((x, i) => `\n| ${i + 1} | ${x[0][1]} | ${sc(x[0])} | ${x[0][2]} | ${x[1]} | ${x[1] === x[0][2] ? 'Batch 1 (full)' : x[1] ? 'Batch 1 (partial)' : 'Backorder'} |`).join('') + '\n\n**Human approval required** before the delivery schedules are changed in SAP S/4HANA. Reply **Approve the plan**.', ['get_open_orders', 'score_customers', 'build_batch_plan']]; }
      return null;
    },
  });

  /* ---------- batch 5 ---------- */
  // Performance and Goals Recommendations (build-performance-goals-recommendations-agent)
  const GOALS = [['Pipeline', 'Grow qualified pipeline in territory WEST-03 to € 1.8 M by end of Q1 2027'], ['Pipeline', 'Convert 6 of the 14 open leads into opportunities'], ['Activity', 'Hold 20 customer meetings with the top 10 managed accounts'], ['Activity', 'Run 2 solution workshops with accounts that have no open opportunity'], ['Growth', 'Close € 450 K of new business (Q4 2026 actual: € 380 K)'], ['Growth', 'Win 2 new logos in the mid-market segment']];
  D.add('goals', {
    intent: 'A step-by-step agent that helps a sales representative create quarterly development goals: it reads territory data from the CRM (managed accounts, leads, open opportunities, historical sales) and the rep\'s profile and existing goals from SAP SuccessFactors, recommends goal options across pipeline, activity and growth, and creates the confirmed goals in SAP SuccessFactors.',
    re: /quarterly development objectives|goals recommendations|performance and goals|goal plan/i, title: 'Performance and Goals Recommendations Agent', short: 'quarterly goal recommendations for sales reps from CRM and SuccessFactors data',
    problem: 'Sales reps write quarterly goals from memory. Goals are vague, not grounded in territory data, and typed into SuccessFactors by hand.',
    context: 'Maps to "Recruit to Retire", phase "Develop to Grow": performance and goal management (SAP SuccessFactors Performance & Goals) with territory data from the CRM (SAP Sales Cloud).',
    goals: [['Territory data read', 'Accounts, leads, open opportunities and history per quarter.'], ['Goals recommended', 'Options across pipeline, activity and growth.'], ['Goals confirmed', 'The rep selects and refines them in a conversation.'], ['Goals created', 'Written to SAP SuccessFactors only after explicit confirmation.']],
    proc: ['Recruit to Retire', [['Develop to Grow (generic)', [['Manage performance and goals (BPS-389)', ['Goal Management, Performance Management']]]]]],
    fit: [['Territory data', 'SAP Sales Cloud', 'sap.c4c:apiResource:opportunity:v1', '', '', '', 'No'], ['Goal plans', 'SAP SuccessFactors', 'sap.sf:apiResource:Goal_Management:v1', '', '', '', 'No'], ['Recommendation dialogue', '—', '', '', '', '', 'Yes']],
    fitPct: 90, bizq: BIZ(['Every rep has 4–6 data-based goals per quarter', 'Cut goal-setting time by 70%', 'No baseline yet']),
    mcp: [['CRM Territory MCP', 'Accounts, leads, opportunities, sales history', ['get_territory_metrics']], ['SuccessFactors Goal Plan MCP', 'Read and create goals', ['get_goals', 'create_goal']], ['Employee Profile MCP', 'Rep profile', ['get_employee_profile']]],
    tools: [['get_territory_metrics', 'Territory metrics', 'Quarterly aggregation from the CRM'], ['get_goals', 'Existing goals', 'SuccessFactors goal plan'], ['recommend_goals', 'Goal options', 'Pipeline, activity, growth'], ['create_goal', 'Create goals', 'Only after explicit confirmation']],
    skills: ['goal-coaching'], data: 'territory_data.py', dataNote: 'Simulated territory WEST-03 and rep profile',
    prompts: ['What are you responsible for?', 'Help me create my goals for Q1 2027', 'I choose goals 1, 3 and 5', 'Confirm'], tests: 37, owner: 'Sales Enablement',
    answer(t, text, s) {
      if (/responsible for|who are you/.test(t)) return ['I help you, a sales representative, create meaningful **quarterly development goals**. Step by step I: 1) read your territory from the CRM (managed accounts, leads, open opportunities, past sales), 2) read your profile and existing goals in SAP SuccessFactors, 3) recommend goals for **pipeline, activity and growth**, 4) refine them with you, and 5) create them in SuccessFactors once you confirm. I never write goals without your confirmation.', []];
      if (/confirm|yes, create|create them/.test(t) && s.goalSel) { const ids = s.goalSel.map((g, i) => 'GOAL-' + (88120 + i)); s.goalDone = ids; return [`**${ids.length} goals created in SAP SuccessFactors** (goal plan "Sales Q1 2027"):\n\n` + s.goalSel.map((g, i) => `- ${ids[i]} · ${GOALS[g][0]}: ${GOALS[g][1]}`).join('\n'), ['create_goal']]; }
      const nums = (t.match(/\b[1-6]\b/g) || []).map(Number); if (/choose|select|take|pick/.test(t) && nums.length) { s.goalSel = nums.map(n => n - 1); return [`You picked:\n\n` + s.goalSel.map(g => `- **${GOALS[g][0]}:** ${GOALS[g][1]}`).join('\n') + '\n\nShall I create these goals in SAP SuccessFactors? Reply **Confirm**.', ['recommend_goals']]; }
      if (/goal|objective|quarter/.test(t)) return [`**Your territory WEST-03 (Q4 2026)**\n\n${SIM}\n\n` + tbl(['Metric', 'Value'], [['Managed accounts', '27'], ['Leads in territory', '14'], ['Open opportunities', '9 (€ 1.2 M)'], ['Closed won Q4 2026', '€ 380 K (quota € 420 K)'], ['Existing goals in SuccessFactors', '2 (both from Q3, completed)']]) + `\n\n**Recommended goals for Q1 2027:**\n\n` + GOALS.map((g, i) => `${i + 1}. **${g[0]}:** ${g[1]}`).join('\n') + '\n\nWhich ones do you want? (e.g. "I choose goals 1, 3 and 5")', ['get_territory_metrics', 'get_goals', 'recommend_goals']];
      return null;
    },
  });

  // Cable Roll Optimizer (cable-roll-optimizer-agent)
  const WO = [['1000234', 'CBL-NYY-3X2.5', 180, 'NYY-J 3x2.5 mm², VDE certified', '1710/0001'], ['1000235', 'CBL-NYY-5X10', 420, 'NYY-J 5x10 mm²', '1710/0001']];
  const ROLLS = [['B-77101', 'CBL-NYY-3X2.5', '1710/0001', 250, 'valid'], ['B-77102', 'CBL-NYY-3X2.5', '1710/0001', 195, 'valid'], ['B-77103', 'CBL-NYY-3X2.5', '1710/0002', 500, 'valid'], ['B-88201', 'CBL-NYY-5X10', '1710/0001', 150, 'valid'], ['B-88202', 'CBL-NYY-5X10', '1710/0001', 120, 'expired'], ['B-88203', 'CBL-NYY-5X10', '1710/0002', 300, 'valid'], ['B-88204', 'CBL-NYY-5X10', '1710/0003', 280, 'valid']];
  const optimize = w => {
    const ok = ROLLS.filter(r => r[1] === w[1] && r[4] === 'valid');
    const opts = ok.map(r => [r]).concat(ok.flatMap((x, i) => ok.slice(i + 1).map(y => [x, y]))).map(rs => ({ rolls: rs, waste: rs.reduce((a, r) => a + r[3], 0) - w[2] })).filter(o => o.waste >= 0);
    return opts.sort((x, y) => x.waste - y.waste || x.rolls.length - y.rolls.length)[0];
  };
  D.add('cable', {
    intent: 'An agent that optimizes cable roll selection for manufacturing work orders to minimize offcut waste: it reads work order requirements and batch stock from SAP S/4HANA, recommends the single roll or combination of rolls with minimum waste, proposes stock transfer orders for rolls at other locations, and changes SAP data only after planner approval.',
    re: /cable roll|offcut|cutting stock/i, title: 'Cable Roll Optimizer', short: 'cable roll selection with minimum offcut waste',
    problem: 'Planners pick cable rolls by hand. The wrong roll leaves long offcuts that are scrapped, and rolls at other locations or with expired certificates are overlooked.',
    context: 'Maps to "Plan to Fulfill", phase "Make to Inspect": production order execution, batch management and stock transfers (SAP S/4HANA PP, MM/WM).',
    goals: [['Requirement read', 'Cable material, length, specification and location of the work order.'], ['Stock checked', 'Batch stock across all storage locations, certificates and expiry.'], ['Optimal rolls', 'Single roll or combination with minimum waste (cutting stock engine).'], ['Approved STO', 'Stock transfer order only after planner approval.']],
    proc: ['Plan to Fulfill', [['Make to Inspect (generic)', [['Execute production (BPS-520)', ['Production Order Management, Batch Management']], ['Transfer stock (BPS-527)', ['Stock Transfer Order']]]]]],
    fit: [['Work order requirements', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_PRODUCTION_ORDER_2_SRV:v1', '', '', '', 'No'], ['Batch stock and STO', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_MATERIAL_STOCK_SRV:v1', '', '', '', 'No'], ['Cutting stock optimisation', '—', '', '', '', '', 'Yes']],
    fitPct: 92, bizq: BIZ(['Reduce cable offcut waste by 30%', 'Cut roll selection time to under 5 minutes', 'Zero use of expired or uncertified rolls']),
    mcp: [['sap-s4-productionorder-mcp-server', 'Production Order API (PP), read-only', ['get_work_order']], ['sap-s4-batchstock-mcp-server', 'Batch Stock & STO API (MM/WM): read stock, create STO on approval', ['get_batch_stock', 'create_sto']]],
    tools: [['get_work_order', 'Work order', 'Material, length, specification'], ['get_batch_stock', 'Batch stock', 'All locations; certificate and expiry'], ['optimize_rolls', 'Cutting stock engine', 'Deterministic; waste threshold 15 %'], ['create_sto', 'Stock transfer order', 'Only after planner approval']],
    skills: ['roll-optimisation'], data: 'cable_data.py', dataNote: 'Simulated work orders and 7 cable rolls in 3 locations',
    prompts: ['What cable requirements can you help me optimise?', 'Optimise work order 1000234', 'Optimise work order 1000235', 'Approve'], tests: 44, owner: 'Production Planning',
    answer(t, text, s) {
      if (/what cable requirements|help me optimi/.test(t)) return ['I optimise **cable roll selection for work orders**. Give me a work order number and I will read the cable material, length and specification from SAP S/4HANA, check batch stock in all storage locations (certificate and expiry included) and recommend the roll or combination of rolls with the least offcut waste. If the best rolls are at another location I propose a **stock transfer order**, which I create only after you approve.', []];
      if (/approv/.test(t) && s.cable) { const sto = '45000' + (81230 + (s.cable.n || 0)); return [s.cable.sto ? `**Approved.** Stock transfer order **${sto}** created for batch ${s.cable.sto} → ${s.cable.to}. Rolls reserved for work order ${s.cable.wo}. Audit log written.` : `**Approved.** Rolls reserved for work order ${s.cable.wo}. No stock transfer needed. Audit log written.`, s.cable.sto ? ['create_sto'] : []]; }
      const w = find(WO, text);
      if (w) { const b = optimize(w); const far = b.rolls.find(r => r[2] !== w[4]); s.cable = { wo: w[0], sto: far ? far[0] : '', to: w[4], n: (s.cable && s.cable.n || 0) + 1 };
        return [`**Work order ${w[0]}:** ${w[2]} m of ${w[1]} (${w[3]}), location ${w[4]}\n\n${SIM}\n\n**Batch stock checked:**\n\n` + tbl(['Batch', 'Location', 'Length (m)', 'Certificate'], ROLLS.filter(r => r[1] === w[1]).map(r => [r[0], r[2], r[3], r[4] === 'valid' ? '✅ valid' : '❌ expired'])) +
          `\n\n**Recommendation:** ${b.rolls.map(r => `${r[0]} (${r[3]} m, ${r[2]})`).join(' + ')}, offcut **${b.waste} m** (${(b.waste / w[2] * 100).toFixed(1)} %, threshold 15 %).${far ? `\n\nBatch ${far[0]} is at ${far[2]}: I propose a **stock transfer order** to ${w[4]}.` : ''}\n\nReply **Approve** to ${far ? 'create the stock transfer order' : 'reserve the rolls'}.`, ['get_work_order', 'get_batch_stock', 'optimize_rolls']]; }
      return null;
    },
  });

  // Financial Closing Advisor (financial-closing-advisor-agent)
  const FC = [['T01', 'Post depreciation run', 'Completed', 'Anna Weber', '', 1], ['T02', 'Clear GR/IR account', 'In progress', 'Ben Okafor', 'T01', 2], ['T03', 'Run foreign currency valuation', 'Blocked', 'Carla Ruiz', 'T02', 2], ['T04', 'Post accruals', 'Pending', 'David Kim', '', 1], ['T05', 'Intercompany reconciliation', 'Pending', 'Eva Novak', 'T04', 3], ['T06', 'Balance carryforward check', 'Pending', 'Anna Weber', 'T03', 4]];
  D.add('fca', {
    intent: 'An agent that supports financial controllers during the closing cycle: it reads the status of all closing tasks from the SAP Financial Closing Cockpit, evaluates dependencies and priorities, recommends the next tasks in the right sequence with reasons, finds root causes of blocked tasks and suggests corrective actions, with configurable closing calendar, ownership, escalation thresholds and deadline alerts.',
    re: /financial closing advisor|closing cycle|financial closing cockpit|closing tasks/i, title: 'Financial Closing Advisor', short: 'next closing tasks, dependencies and root causes of blocked tasks',
    problem: 'Controllers track hundreds of closing tasks across systems. Blocked tasks and broken dependencies are found late, so the close slips.',
    context: 'Maps to "Record to Report", phase "Close and Report": manage the financial close (SAP S/4HANA Cloud for advanced financial closing / Financial Closing Cockpit).',
    goals: [['Status read', 'Completed, in-progress, blocked and pending tasks.'], ['Next tasks recommended', 'In dependency order with reasoning.'], ['Root cause found', 'For blocked tasks, with corrective actions.'], ['Alerts', 'Deadline proximity and escalation thresholds.']],
    proc: ['Record to Report', [['Close and Report (generic)', [['Manage financial close (BPS-440)', ['Financial Closing, Closing Cockpit']]]]]],
    fit: [['Closing task status', 'SAP S/4HANA Cloud for advanced financial closing', 'sap.s4:apiResource:API_FINCLOSING_TASK:v1', '', '', '', 'No'], ['Job logs for blocked tasks', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_APPLICATIONJOBLOG:v1', '', '', '', 'Partly'], ['Sequencing and root cause', '—', '', '', '', '', 'Yes']],
    fitPct: 91, bizq: BIZ(['Close the books one day faster', 'No blocked task undetected for more than 4 hours', 'No baseline yet']),
    mcp: [['Financial Closing Task MCP', 'Closing task list, status, dependencies', ['get_closing_tasks']], ['Application Job Log MCP', 'Job logs and errors', ['get_job_log']]],
    tools: [['get_closing_tasks', 'Closing tasks', 'Status, owner, predecessor'], ['rank_next_tasks', 'Next tasks', 'Dependency graph + deadline proximity'], ['analyze_blocker', 'Root cause', 'Job log and predecessor check']],
    skills: ['closing-sequence'], data: 'closing_data.py', dataNote: 'Simulated closing calendar Dec 2026, company code 1710',
    prompts: ['Which closing tasks should I work on next?', 'Why is the foreign currency valuation blocked?', 'Show the status of all closing tasks'], tests: 35, owner: 'Financial Controlling',
    answer(t) {
      const ico = { Completed: '✅', 'In progress': '🔄', Blocked: '⛔', Pending: '⏳' };
      if (/why|blocked|root cause/.test(t)) return [`**Root cause: T03 Run foreign currency valuation is blocked**\n\n${SIM}\n\n- Predecessor **T02 Clear GR/IR account** is still in progress (Ben Okafor).\n- Job log of the last valuation run: *exchange rate type M missing for USD→EUR on 2026-12-31*.\n\n**Corrective actions:**\n1. Ask Ben Okafor to finish T02 (due today 16:00).\n2. Maintain the USD/EUR rate for 2026-12-31 (rate type M).\n3. Restart T03; T06 can follow.`, ['get_closing_tasks', 'analyze_blocker']];
      if (/next|work on|recommend|prioriti/.test(t)) return [`**Recommended next closing activities** (company code 1710, period 12/2026)\n\n${SIM}\n\n1. **T04 Post accruals** (David Kim): no open predecessor, unblocks T05; due in 1 day.\n2. **T02 Clear GR/IR account** (Ben Okafor): in progress; it blocks T03 and, through it, T06.\n3. **T05 Intercompany reconciliation**: after T04.\n\n⚠️ T03 is blocked. Ask me why to see the root cause.`, ['get_closing_tasks', 'rank_next_tasks']];
      if (/status|all closing|tasks/.test(t)) return [`**Closing tasks, period 12/2026**\n\n${SIM}\n\n` + tbl(['Task', 'Status', 'Owner', 'Predecessor'], FC.map(f => [`${f[0]} ${f[1]}`, `${ico[f[2]]} ${f[2]}`, f[3], f[4] || '—'])), ['get_closing_tasks']];
      return null;
    },
  });

  // Supplier Disruption Response Agent (build-a-supplier-disruption-response-agent-on-sap), built with jl + opencode
  D.SDIS = {
    po: [['4500021340', 'Formosa Precision Components', 'TW', '2024-03-08', 182400], ['4500021355', 'Formosa Precision Components', 'TW', '2024-04-19', 36200], ['4500021361', 'Taipei Microtech Co.', 'TW', '2024-03-12', 48900], ['4500021377', 'Taipei Microtech Co.', 'TW', '2024-05-30', 12750], ['4500021390', 'Kyushu Wafer Ltd.', 'JP', '2024-03-06', 64300]],
    sa: [['5500000812', 'Formosa Precision Components', 'TW', '2024-03-04', 95000], ['5500000815', 'Taipei Microtech Co.', 'TW', '2024-04-02', 21400]],
  };
  const sdScore = (r, d0) => { const days = Math.round((new Date(r[3]) - new Date(d0)) / 86400000); const pts = (days <= 14 ? 2 : 0) + (r[4] >= 50000 ? 2 : 0) + (r[2] === 'TW' ? 1 : 0); return [pts >= 4 ? 'HIGH' : pts >= 2 ? 'MEDIUM' : 'LOW', days]; };
  D.add('sdis', {
    intent: 'Supplier disruption response agent: retrieves open purchase orders and scheduling agreements of affected suppliers in SAP S/4HANA Public Cloud, scores each item HIGH / MEDIUM / LOW by delivery proximity, open value and geographic overlap, and labels every output [Confirmed Fact], [Assumption] or [Recommendation].',
    re: /supplier disruption|factory fire|production halt/i, title: 'Supplier Disruption Response Agent', short: 'triage of purchase orders and scheduling agreements after a supplier disruption', simNote: false,
    problem: 'When a key supplier stops production, procurement needs to know within minutes which open POs and scheduling agreements are at risk. Today this is a manual search across apps.',
    context: 'Source to Pay (BPS-329 Manage supplier risk, BPS-340 Process purchase orders) in SAP S/4HANA Public Cloud.',
    goals: [['M1 Intake', 'Event type, country and date confirmed.'], ['M2 Data', 'Open POs and scheduling agreement lines retrieved [Confirmed Fact].'], ['M3 Scoring', 'HIGH / MEDIUM / LOW with rationale; thresholds [Assumption].'], ['M4 Report', 'Consolidated report with [Recommendation] actions.']],
    proc: ['Source to Pay', [['Source to Contract (generic)', [['Manage supplier risk (BPS-329)', ['Supplier Risk']]]], ['Procure to Receipt (generic)', [['Process purchase orders (BPS-340)', ['Purchase Order Management, Scheduling Agreements']]]]]],
    fit: [['Open purchase orders', 'SAP S/4HANA Public Cloud', 'sap.s4:apiResource:CE_PURCHASEORDER_0001:v1', '', '', '', 'No'], ['Scheduling agreements', 'SAP S/4HANA Public Cloud', 'sap.s4:apiResource:API_SCHED_AGRMT_PROCESS_SRV:v1', '', '', '', 'No'], ['Risk scoring and labeled report', '—', '', '', '', '', 'Yes']],
    tools: [['list_purchase_orders', 'Purchase orders', 'CE_PURCHASEORDER_0001'], ['list_scheduling_agreements', 'Scheduling agreements', 'API_SCHED_AGRMT_PROCESS_SRV'], ['score_risk', 'Risk scoring', 'Thresholds are [Assumption]']],
    prompts: ['hi', 'Our supplier in Taiwan has announced a factory fire. The disruption started on 2024-03-01. What purchase orders and scheduling agreements are at risk?'], tests: 3,
    answer(t, text, s) {
      if (/^(hi|hello)\b/.test(t)) return ['Hi! I am the Supplier Disruption Response Agent. Tell me about a supplier disruption (event, country, start date) and I will triage the affected purchase orders and scheduling agreements.', []];
      if (/fire|disruption|halt|at risk/.test(t)) {
        if (s && s.cli && !s.mock) return ['⚠️ The S/4HANA MCP servers returned **503 Service Unavailable** (live mode). Set `IBD_TESTING: "1"` in the `env` block of `asset.yaml` and deploy again to use mock data.', ['list_purchase_orders']];
        const d0 = (/(\d{4}-\d{2}-\d{2})/.exec(text) || [])[1] || '2024-03-01'; const country = /taiwan/i.test(text) ? 'TW' : 'TW';
        const rows = D.SDIS.po.map(r => ['PO', r]).concat(D.SDIS.sa.map(r => ['SA', r])).filter(x => x[1][2] === country).map(x => { const [lvl, days] = sdScore(x[1], d0); return [x[0], x[1], lvl, days]; }).sort((a, b) => ['HIGH', 'MEDIUM', 'LOW'].indexOf(a[2]) - ['HIGH', 'MEDIUM', 'LOW'].indexOf(b[2]));
        return [`**M1 Disruption intake confirmed** [Confirmed Fact]: event **factory fire**, country **Taiwan**, start **${d0}**. Beginning the triage sequence.\n\n**M2 SAP data retrieved** [Confirmed Fact]: ${rows.filter(r => r[0] === 'PO').length} open purchase orders and ${rows.filter(r => r[0] === 'SA').length} scheduling agreement lines from suppliers in Taiwan.\n\n**M3 Risk scoring** (thresholds [Assumption]: delivery within 14 days, open value ≥ € 50,000, same region):\n\n` +
          tbl(['Risk', 'Document', 'Supplier', 'Next delivery', 'Open value', 'Rationale'], rows.map(r => [r[2], `${r[0]} ${r[1][0]} [Confirmed Fact]`, r[1][1], r[1][3], eur(r[1][4]), `${r[3]} days after start; ${r[1][4] >= 50000 ? 'high' : 'lower'} value; Taiwan`])) +
          `\n\n**M4 Consolidated report**\n\n- [Recommendation] Contact Formosa Precision Components today about PO 4500021340 and SA 5500000812; request a recovery date.\n- [Recommendation] Check alternative sources from the preferred supplier list (CE_SUPPLIERLIST_0001) for the HIGH items.\n- [Assumption] Kyushu Wafer Ltd. (Japan) is not affected; geographic overlap only for Taiwan.`, ['list_purchase_orders', 'list_scheduling_agreements', 'score_risk']];
      }
      return null;
    },
  });

  /* ---------- Journal Entry Agent extensions (create-agent-extension) ---------- */
  D.add('jeext', {
    re: /journal entry extension|put disclaimer|exceeds €\s?45/i,
    title: 'Journal Entry Agent Extension', short: 'company rules for the SAP-delivered Journal Entry Agent',
    problem: 'The standard Journal Entry Agent turns a file into a journal entry proposal without company rules: no label on AI-generated answers, no approval limit, no comparison with earlier postings and no summary afterwards.',
    context: 'Journal entries belong to "Record to Report" in SAP\'s reference business architecture. The Journal Entry Agent works with the journal entry APIs of SAP S/4HANA Cloud Public Edition and is called through the Financial Closing Assistant in Joule.',
    goals: [['Rule applied', 'Every response of the Journal Entry Agent follows the added instruction.'], ['Agent unchanged', 'The SAP-delivered agent stays as it is: the extension is declarative (extension.yaml).'], ['Traceable', 'The instruction is versioned with the extension and visible in the Design view.']],
    own: 1, // today's layout writes the business challenge from the intent
    proc: ['Record to Report', [['Record to Report (generic)', [['Perform accounting and financial close (BPS-413_002)', ['Perform financial accounting']]]]]],
    // the questions of today's layout: for a sentence in every answer, and for an extension with checks
    ask: s => (/disclaimer/i.test(s.intent) ? [{ q: 'What is the main business reason for this disclaimer? Choose the answer that fits best, or write your own.', opts: ['Audit or compliance: the finance team must know which answers AI has written', 'Company policy: all users must be told when they read AI output', 'Careful users: people should check an entry that AI has proposed'] }, { q: 'How do you measure the success of this extension? For example: “100% of the answers carry the disclaimer”. Add a date if you have one.', goal: 1, opts: [] }]
      : /exceed|approv|histor|pattern/i.test(s.intent) ? [{ q: 'Who works with this check?', opts: ['Accountants who post journal entries by hand', 'Controllers who check and approve entries', 'Both: accountants post, controllers approve'] }, { q: 'Which result do you want to measure? For example: “100% of the rare combinations are flagged before posting”.', goal: 1, opts: [] }, { q: 'Until when do you need the extension?', when: 1, opts: ['Within a month', 'Within a quarter', 'Within half a year', 'No fixed date'] }] : null),
    fit: [['Add a rule to every answer', 'Journal Entry Agent (SAP-delivered), extension point Instruction', '', '', '', '', 'No'], ['Compare with earlier postings', 'Journal Entry Agent, extension point MCP Server', 'sap.s4:apiResource:API_JOURNALENTRYITEMBASIC_SRV:v1', '', '', '', 'Partly'], ['Pause for approval before processing', 'Journal Entry Agent, extension point Pre-Hook (n8n workflow)', '', '', '', '', 'Yes']],
    fitPct: 90, sol: 'Instruction extension for the Journal Entry Agent', solDesc: 'Agent Extension: a declarative extension.yaml that adds instructions (and, if the intent needs them, MCP servers and hooks) to the default capability of the Journal Entry Agent.',
    qs: [{ q: 'What is the business reason for this extension?', multi: true, opts: ['Compliance: AI-generated content must be labelled', 'Audit: every response must be traceable', 'Trust: users must see when a response is AI-generated', 'Other (type it in the chat)'] },
      { q: 'Should the instruction apply to every response of the agent?', chips: true, opts: ['Yes, to every response', 'Only to journal entry proposals', 'Only to responses that contain amounts'] }],
    tools: [], base: 'Journal Entry Agent', mcpExt: 'Journal Entry Line Items MCP Server', tests: 12, owner: 'General Ledger Accounting',
    prompts: ['@Financial Closing Assistant Create Journal Entry Proposal from File'],
  });

  // a pre-deployed solution for the Test step of joule-studio-bdc-agent-create (SAP's Agent Lab has it ready)
  D.seed2 = () => {
    const js = S.js; if (js.seeded2 || !window.JW || !JW._) return; js.seeded2 = 1; const X = JW._; JW._mute = 1; // a sample is no work of the learner
    const s = X.newSolution({ name: 'Billing completeness and revenue recognition agent', type: 'Agent', intent: D.P.billing.intent, quick: true });
    s.prof = 'billing'; s.created = s.updated = new Date(Date.now() - 3 * 86400000).toISOString();
    X.applyIntent(s); X.applyReq(s); X.applySpec(s); X.applySol(s); JW._mute = 0; if (s.ga) s.chat = JWK.story(s);
    s.deploys = [{ no: 1, env: 'Development', at: s.created, by: 'agent-lab@example.com', status: 'Running', done: 'Completed', assets: s.assets.map(a => ({ name: a.name, kind: a.kind, status: 'Running' })) }]; s.status = 'Deployed'; s.phase = 6;
    js.solutions.splice(js.solutions.indexOf(s), 1); js.solutions.push(s);
  };
})();
