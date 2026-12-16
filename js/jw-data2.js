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
})();
