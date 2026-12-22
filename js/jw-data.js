/* Joule Work (new Joule Studio): example content that the dummy "generates" from an intent statement.
   Each profile is picked by keywords in the intent. The texts follow SAP's Joule Studio tutorials (HR assistant,
   AP Invoice Agent extension, collections workbench, n8n incident triage); everything else is dummy data. */
'use strict';
window.JWD = (function () {
  const P = {};
  P.hr = {
    intent: 'An AI-powered HR virtual assistant for employees, combining self-service Q&A, workforce analytics, attrition risk prediction, and personalized career development recommendations — all powered by simulated HCM data.',
    re: /\bhr\b|human resource|employee|attrition|workforce|leave|vacation|hcm|talent/i,
    title: 'HR Virtual Assistant', short: 'HR Q&A, analytics, attrition prediction, and development guidance',
    problem: 'Employees struggle to get quick, accurate answers to HR questions (policies, benefits, payroll) and lack proactive guidance on career development. HR teams have limited visibility into workforce health indicators like attrition risk.',
    context: 'The HR virtual assistant maps to the Recruit to Retire E2E process, spanning workforce management (analytics, retention), talent development (learning, career planning), and onboarding, using simulated HCM data in place of a live SuccessFactors connection at this stage.',
    goals: [['Employee Q&A', 'Employee asks an HR question (policy, benefits, payroll) and receives an accurate, context-aware answer.'], ['Workforce Analysis', 'Agent analyzes simulated HCM data and surfaces workforce health metrics (headcount, tenure, turnover trends).'], ['Attrition Risk Assessed', 'Agent computes risk scores per employee/team and flags high-risk profiles with contributing factors.'], ['Development Recommendations Generated', 'Agent produces personalized learning and career path suggestions based on employee profile and role.']],
    proc: ['Recruit to Retire', [['Manage Workforce (generic)', [['Manage employee information and reporting (BPS-385)', ['HR Analytics, Employee Administration']], ['Manage workforce experience (BPS-392)', ['Workforce Engagement, Workforce Assistance and Retention']]]], ['Develop to Grow (generic)', [['Educate and develop talent (BPS-388)', ['Training Management, Skills and Competencies Management']], ['Identify and grow talent (BPS-389)', ['Employee Performance Management, Career Development']]]]]],
    fit: [['Answer HR policy questions', 'Employee Central, HR policy content', 'sap.sf:apiResource:ECEmployeeProfile:v1', '', '', '', 'No'], ['Compute attrition risk per employee', '—', '', '', '', '', 'Yes'], ['Recommend development actions', 'SAP SuccessFactors Learning', 'sap.sf:apiResource:LMS_Learning:v1', '', '', '', 'Partly']],
    fitPct: 92, sol: 'HR Virtual Assistant — AI Agent on SAP BTP', solDesc: 'A pro-code Python AI agent (A2A protocol) running on SAP BTP, powered by SAP AI Core for LLM inference. The agent uses a simulated HCM dataset (employees, performance scores, tenure, department, salary, engagement) to answer employee HR questions conversationally, compute attrition risk scores, surface workforce analytics insights, and generate personalized development recommendations.',
    qs: [{ q: 'Who are the primary users of this HR virtual assistant?', multi: true, opts: ['Employees (self-service — policies, benefits, payroll questions)', 'HR Managers (workforce insights, team analytics)', 'Both employees and HR managers', 'Other'] }, { q: 'Which data should the agent use for now?', opts: ['Simulated HCM data (no live system connection)', 'SAP SuccessFactors Employee Central APIs', 'Simulated now, SuccessFactors later'] }],
    tools: [['answer_hr_policy_question', 'Conversational HR Q&A', 'Fallback to HR contact if unsure'], ['get_employee_profile', 'Employee lookups', 'No cross-employee salary disclosure'], ['get_workforce_analytics', 'Workforce analytics', 'Read-only'], ['predict_attrition_risk', 'Attrition prediction', 'Scored 0–1 with contributing factors'], ['get_development_recommendations', 'Dev recommendations', '3–5 actionable suggestions']],
    skills: ['attrition-analysis', 'development-planning'], data: 'hcm_data.py', dataNote: 'Simulated HCM: 30 employees across 6 departments',
    prompts: ['What is the attrition risk for employee E001?', 'Show me workforce analytics for the Engineering department', 'What are the HR leave policies?', 'Generate development recommendations for employee E005'],
    tests: 58,
  };
  P.ap = {
    intent: 'AP Invoice Agent post-hook extension that creates SAP Task Center tasks and notifies AP team members when invoice matching fails.',
    re: /invoice (match|exception|agent|processing)|accounts payable|\bap\b|supplier invoice|matching|unmatched/i,
    title: 'AP Invoice Exception Handling', short: 'unmatched-invoice follow-up for the AP Invoice Agent',
    problem: 'The AP Invoice Agent automates 2-way, 3-way, and ERS invoice matching. When an invoice cannot be matched, the exception currently requires manual follow-up without a structured task or notification.',
    context: 'Invoice matching exception handling maps to the "Invoice to Pay" sub-process within Source to Pay, specifically "Process supplier invoices" (BPS-325), where receipt, validation, and exception handling happen.',
    goals: [['Invoice match failure detected', 'Post-hook receives agent output indicating an unmatched invoice.'], ['AP team member resolved', 'Responsible person identified by the chosen routing rule.'], ['Task created', 'An SAP Task Center task is created with invoice, vendor, and reason.'], ['Notification sent', 'The responsible AP team member is notified through SAP Task Center.']],
    proc: ['Source to Pay', [['Invoice to Pay (generic)', [['Process supplier invoices (BPS-325)', ['Invoice Management, Invoice Verification']], ['Manage payables exceptions (BPS-327)', ['Accounts Payable Exception Handling']]]]]],
    fit: [['Detect unmatched invoices', 'AP Invoice Agent (SAP-delivered)', 'sap.s4:apiResource:API_SUPPLIERINVOICE_PROCESS_SRV:v1', '', '', '', 'No'], ['Create a task for the AP team', 'SAP Task Center', '', '', '', 'sap.afc:apiResource:TaskProviderV2:v1', 'No'], ['Run follow-up after the agent', 'Agent post-hook (agent_post_hook)', '', '', '', '', 'Yes']],
    fitPct: 92, sol: 'Agent Extension with n8n Post-Hook for Unmatched Invoice Handling', solDesc: 'Agent Extension — a declarative YAML extension package (extension.yaml, asset.yaml) that registers a agent_post_hook on the AP Invoice Agent\'s default capability. n8n Workflow — receives the agent response, detects unmatched invoices, creates an SAP Task Center task and notifies the AP team.',
    qs: [{ q: 'How should the responsible AP team member be identified when an invoice cannot be matched — so the Task Center task is routed to the right person?', chips: true, opts: ['By company code (each company code has a designated AP responsible)', 'By vendor/supplier (each supplier has a named AP contact)', 'By cost center or purchasing org', 'From a static configuration (one shared AP inbox/user)', 'Other'] }],
    tools: [['validate-tax', 'Tax validation', 'From the Tax Validator MCP server'], ['create_task', 'Task Center task', 'Only for unmatched invoices']],
    base: 'AP Invoice Agent', n8n: ['Webhook (A2A message)', 'Parse Invoice Response', 'Is Invoice Unmatched?', 'Notify AP Team via SAP Task Center', 'Reviewer Decision (Switch)', 'Build A2A Response', 'Respond to Webhook'],
    prompts: ['Process invoice 5100000123 from supplier Acme Corp', 'Why was invoice 5100000456 not matched?', 'Show my open invoice exceptions', 'Which tax rate applies to a cross-border invoice?'],
    tests: 24,
  };
  P.coll = {
    intent: 'Collections workbench for managing overdue customer receivables, automated payment reminder sequences, and an AI assistant that drafts personalized collection emails.',
    re: /collection|receivable|dunning|overdue|payment reminder/i,
    title: 'Collections Workbench', short: 'overdue receivables, automated payment reminders and AI collection emails',
    problem: 'Collections specialists need a dedicated workbench to see overdue receivables, send tiered payment reminders, and draft personalized collection emails. Today this is spread across spreadsheets and email.',
    context: 'The challenge maps to the "Invoice to Cash (generic)" phase within the Lead to Cash process: manage receivables, dunning, and customer collections.',
    goals: [['Overdue Receivables Identified', 'All specialists see overdue items by aging bucket.'], ['Reminders Sent', 'Tier 1/2/3 reminders go out on schedule.'], ['Collection Email Drafted', 'The AI assistant drafts a personalized email based on payment history.']],
    proc: ['Lead to Cash', [['Invoice to Cash (generic)', [['Manage receivables (BPS-215)', ['Receivables Management, Dunning']], ['Manage customer collections (BPS-216)', ['Collections Management, Customer Communication']]]]]],
    fit: [['Show overdue receivables', 'SAP S/4HANA Cloud Public Edition', 'sap.s4:apiResource:API_OPLACCTGDOCITEMCUBE_SRV:v1', '', '', '', 'No'], ['Send scheduled reminders', '—', '', '', '', '', 'Yes'], ['Draft collection emails', 'SAP Generative AI Hub', '', '', '', '', 'Partly']],
    fitPct: 88, sol: 'Collections Workbench with Automated Reminders and AI Email Assistant', solDesc: 'BTP Extension (CAP + React): a purpose-built collections workbench UI for AR specialists. n8n Workflow: scheduled reminder scan for overdue invoices via CAP. AI Agent (Python, A2A): invoked per customer from the workbench, drafts a personalized collection email.',
    qs: [{ q: 'Your landscape includes SAP S/4HANA (Cloud and On Premise) as well as Oracle ERP applications. Which system is the primary source of your customer receivables and invoice data?', multi: true, opts: ['SAP S/4HANA Cloud (Public Edition)', 'SAP S/4HANA Cloud (Private/Extended Edition)', 'SAP S/4HANA On Premise', 'Oracle Fusion Cloud ERP', 'Oracle e-Business Suite', 'Multiple systems / Other'] }, { q: 'How should the reminders be sent through?', multi: true, opts: ['Email only', 'Email + SMS', 'Email + SAP Business Network / Customer Portal', 'All of the above', 'Other'] }],
    tools: [['get_open_invoices', 'Open invoices', 'Read-only'], ['get_payment_history', 'Payment history', 'Read-only'], ['draft_collection_email', 'Email drafting', 'Draft only, never sent automatically']],
    n8n: ['Daily Scheduler', 'Fetch Overdue Accounts', 'Compute Reminder Tiers', 'Has Accounts to Remind', 'Process Each Account', 'Route by Reminder Tier', 'Build Tier Email', 'Send Reminder Email', 'Log Reminder to CAP'],
    prompts: ['Draft an email for customer CR1001', 'Which customers are more than 60 days overdue?', 'Summarize the payment history of Acme Corporation', 'How many reminders went out this week?'],
    tests: 71,
  };
  P.inc = {
    intent: 'IT operations AI agent built with n8n workflows that analyzes incoming incident reports, classifies severity, detects root cause categories and routes them to the right handlers.',
    re: /incident|ticket|it ops|severity|triage|outage/i,
    title: 'IT Ops Incident Triage & Auto-Routing', short: 'incident classification, severity and routing',
    problem: 'IT operations receives incident reports from many sources with different payloads. Classifying severity and routing them to the right team is manual and slow.',
    context: 'Maps to the "Manage IT operations" capability of the Plan to Fulfill / IT service management area: incident intake, classification, and escalation.',
    goals: [['Incident received', 'Webhook receives the incident payload.'], ['Severity classified', 'P1–P4 with keyword rules.'], ['Routed', 'Incident goes to the right handler and P1/P2 to manager approval.']],
    proc: ['Plan to Fulfill', [['Manage IT operations (generic)', [['Handle incidents (BPS-610)', ['IT Service Management, Incident Management']]]]]],
    fit: [['Receive incident payloads', 'n8n Webhook', '', '', '', '', 'No'], ['Classify severity', '—', '', '', '', '', 'Yes'], ['Manager approval for P1/P2', 'SAP Task Center', '', '', '', 'sap.afc:apiResource:TaskProviderV2:v1', 'No']],
    fitPct: 90, sol: 'IT Incident Triage n8n Workflow', solDesc: 'A production-ready n8n workflow with 17 nodes implementing the full incident intelligence pipeline: normalize, classify severity, detect root cause category, build ticket, route by severity, escalate P1/P2 to a manager approval in SAP Task Center.',
    qs: [{ q: 'Which sources send incident reports?', multi: true, opts: ['Webhook payloads from monitoring tools', 'Email', 'Chat messages', 'Other'] }],
    tools: [['classify_severity', 'Severity', 'Keyword rules with 50+ terms'], ['route_incident', 'Routing', 'Switch node']],
    n8n: ['Incident Webhook Receiver', 'Normalize Incident Payload', 'Classify Severity', 'Detect Root Cause', 'Build Ticket Payload', 'Incident Router', 'SAP Task Center — Manager Approval', 'Create Escalation Ticket', 'Respond to Webhook'],
    prompts: ['Database server db-07 is down for all users', 'Printer on floor 3 is out of paper', 'Login fails with error 500 for some users', 'Show today\'s P1 incidents'],
    tests: 17,
  };
  P.gen = {
    re: /./,
    title: '', short: 'the described business task',
    problem: 'Users spend time collecting information across several SAP and non-SAP systems to complete this task, and the steps are not automated.',
    context: 'The request maps to a business process in SAP\'s Reference Business Architecture; the closest match is shown below.',
    goals: [['Request understood', 'The user describes the task in natural language.'], ['Data retrieved', 'The solution reads the needed business data.'], ['Result delivered', 'The user receives an answer or a completed action.']],
    proc: ['Source to Pay', [['Plan to Fulfill (generic)', [['Manage business operations (BPS-100)', ['Business Process Operations']]]]]],
    fit: [['Understand the request', 'SAP Generative AI Hub', '', '', '', '', 'No'], ['Read business data', 'OData APIs in SAP Business Accelerator Hub', 'sap.s4:apiResource:API_BUSINESS_PARTNER:v1', '', '', '', 'No'], ['Task-specific logic', '—', '', '', '', '', 'Yes']],
    fitPct: 85, sol: '', solDesc: '',
    qs: [{ q: 'Who will use this solution?', multi: true, opts: ['Business users', 'Specialists in one department', 'Managers', 'Other'] }],
    tools: [['get_records', 'Read business data', 'Read-only'], ['summarize', 'Summaries', 'Cites the records used']],
    n8n: ['Webhook', 'Fetch Data', 'Transform', 'Decision', 'Notify', 'Respond to Webhook'],
    prompts: ['What can you do?', 'Show me the latest records', 'Summarize the open items', 'Help me with my task'],
    tests: 32,
  };
  const pick = text => Object.keys(P).find(k => P[k].re.test(text || '')) || 'gen';

  /* SAP agents that extensions can extend (Agent Catalog). Extension points from the Joule Studio screens. */
  const AGENTS = [
    ['AP Invoice Agent', 'Finance', 'The AP Invoice Agent automates end-to-end accounts payable invoice processing across SAP systems by performing 2-way, 3-way, and ERS matching on invoices received via EDI channels, enabling touchless posting and exception handling.', ['Instruction', 'MCP Server', 'Pre-Hook', 'Post-Hook']],
    ['Accounting Accruals Agent', 'Finance', 'The Accounting Accruals Agent automates the accruals lifecycle in SAP S/4HANA including proposal, review and posting of accruals.', ['Instruction']],
    ['Analytical Business Insights Agent', 'Finance', 'The Analytical Business Insights Agent calculates and presents KPIs, financial metrics, and analytical insights.', ['Instruction']],
    ['Asset Accounting Anomaly Detection Agent', 'Finance', 'An intelligent SAP Asset Accounting Anomaly Detection Agent for S/4HANA. Retrieves fixed asset data and flags unusual postings.', ['Instruction']],
    ['FI Consistency Agent', 'Finance', 'Checks financial documents for consistency between ledgers and subledgers.', ['Instruction']],
    ['Financial Closing Assistant', 'Finance', 'The Financial Closing Assistant orchestrates multiple specialized AI agents to automate financial close activities. It coordinates journal entry creation and posting, accruals processing, receivables and payables clearing, and analytical business insights through natural language interaction.', ['Instruction'], true],
    ['Journal Entry Agent', 'Finance', 'The Journal Entry Agent takes over the work around journal entries in SAP S/4HANA: it creates, checks, simulates and posts them.', ['Pre-Hook', 'Post-Hook', 'MCP Server', 'Instruction'], false, '1.0.1'],
    ['Supplier Disruption Response Agent', 'Supply Chain', 'Detects supplier disruptions and proposes alternative sources and actions.', ['Instruction', 'Post-Hook']],
    ['Performance Goals Recommendations Agent', 'Human Resources', 'Suggests performance goals for employees based on role, team goals and history.', ['Instruction']],
    ['Customer Service Case Agent', 'Customer Experience', 'Classifies service cases, proposes answers and routes cases to the right queue.', ['Instruction', 'MCP Server', 'Pre-Hook']],
  ].map(([name, lob, desc, ext, extended, ver]) => ({ name, lob, desc, ext, extended: !!extended, ver: ver || '1.0.0', sys: 'S4H PuC', ord: `sap.agt${name.match(/\b[A-Z]+/g).map(w => (w.length > 1 && w === w.toUpperCase() ? w : w[0])).join('').toLowerCase()}:agent:${slug(name)}:v1` }));

  const MCP = [
    { name: 'Tax Validator MCP Server', desc: 'MCP server for validating and recomputing indirect tax on Accounts Payable invoices', ver: '1.0.0', tools: [['validate-tax', 'Validate and optionally recompute indirect tax for an AP invoice. Use this tool when a tax discrepancy is suspected.'], ['lookup-tax-rate', 'Look up the applicable tax rate for a given jurisdiction. Provide a country code and optional region.'], ['compare-invoices', 'Compare tax amounts across two or more invoices for the same purchase order or vendor to detect inconsistencies.']] },
    { name: 'Business Partner MCP Server', desc: 'Read business partners, addresses and bank details from SAP S/4HANA Cloud', ver: '1.2.0', tools: [['get-business-partner', 'Read one business partner by ID.'], ['search-business-partners', 'Search business partners by name, city or country.']] },
    { name: 'SAP Task Center MCP Server', desc: 'Create and read tasks in SAP Task Center', ver: '1.0.1', tools: [['create-task', 'Create a task for a user.'], ['get-tasks', 'List open tasks of a user.'], ['complete-task', 'Complete a task with a decision.']] },
    { name: 'Product Master MCP Server', desc: 'Product master data and availability', ver: '0.9.0', tools: [['get-product', 'Read a product.'], ['check-availability', 'Check stock availability for a plant.']] },
    { name: 'Journal Entry Line Items MCP Server', desc: 'Journal entry line items of the Universal Journal in SAP S/4HANA Cloud Public Edition, through the MCP Hub', ver: '1.0.0', tools: [['get-journal-entry-items', 'Read the line items of a journal entry.'], ['find-postings', 'Find earlier postings with the same company code, G/L account, cost center, profit center and segment.']] },
  ];
  // simulated records the generated agents answer from
  const HR = [['E001', 'Alice Chen', 'Senior Software Engineer', 'Engineering', 5.5, 0.31], ['E002', 'Ben Okafor', 'Sales Manager', 'Sales', 2.1, 0.58], ['E003', 'Carla Ruiz', 'HR Business Partner', 'HR', 7.0, 0.12], ['E004', 'David Kim', 'Financial Analyst', 'Finance', 1.2, 0.71], ['E005', 'Eva Novak', 'Operations Lead', 'Operations', 3.8, 0.44]];
  return { P, pick, AGENTS, MCP, HR };
})();
