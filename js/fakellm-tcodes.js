/* Transaction codes for the practice model: "What is SE38?", "What does transaction SU01 do?", "Which transaction creates a sales
   order?", "Important transaction codes for ABAP developers", "SE16 vs SE16N". One line per code: code | area | what it does | a note
   (what SAP S/4HANA or ABAP Cloud uses instead). A "!" in front of a code: the word means something else outside of SAP GUI, so it
   counts only next to "transaction" or "t-code". Own words; the codes are SAP's. F.tcode(raw) returns the answer as text or ''.
   Loads after js/fakellm-terms-sap.js; js/fakellm-prog.js asks it. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined') return;
  const F = FakeLLM; const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const ADT = 'In ABAP Cloud you use the ABAP development tools for Eclipse (ADT) instead.', BP = 'In SAP S/4HANA it leads to `BP`, the business partner.';
  const T = `
    SE11|ABAP|shows and changes the ABAP Dictionary: tables, structures, data elements, domains, views, search helps|${ADT}
    SE12|ABAP|shows the ABAP Dictionary, without changing it
    SE14|ABAP|database utility: adjusts a table in the database after its definition was changed
    SE16|ABAP|data browser: shows the rows of a table with a selection screen for its fields
    SE16N|ABAP|shows the rows of a table, with more comfort than SE16: operators, chosen fields, totals
    SE16H|ABAP|like SE16N, with groups, sums and outer joins, made for SAP HANA
    SE18|ABAP|shows and creates definitions of BAdIs and enhancement spots
    SE19|ABAP|implements a BAdI
    SE24|ABAP|Class Builder: creates and changes global classes and interfaces|${ADT}
    SE37|ABAP|Function Builder: creates, changes and tests function modules, also BAPIs|${ADT}
    SE38|ABAP|ABAP editor: creates, changes and runs reports|${ADT}
    SE39|ABAP|compares two programs side by side
    SE41|ABAP|Menu Painter: menus, buttons and function keys of a program
    SE51|ABAP|Screen Painter: designs classic screens (Dynpros)
    SE54|ABAP|generates maintenance dialogs, which SM30 then opens
    SE61|ABAP|writes documentation for programs, messages and data elements
    SE63|ABAP|translates texts into other languages
    SE71|ABAP|Form Painter for SAPscript forms|New forms are made with Adobe Forms.
    SE80|ABAP|Object Navigator: all objects of a package or program in one tree|${ADT}
    SE84|ABAP|Repository Information System: searches for objects by name, package or author
    SE91|ABAP|maintains message classes and their texts
    SE93|ABAP|creates and changes transaction codes for your own programs
    SE95|ABAP|lists the modifications of SAP objects in your system
    SMARTFORMS|ABAP|designs Smart Forms for printed documents
    SFP|ABAP|designs Adobe Forms and their interface
    SAT|ABAP|runtime analysis: shows which parts of a program take how long
    SE30|ABAP|the old runtime analysis, followed by SAT
    ST05|ABAP|performance trace: records the SQL statements, RFC calls and locks of a program
    ST22|ABAP|lists the short dumps with the line of the program and the values of the variables
    !SCI|ABAP|Code Inspector: checks programs for performance, security and naming
    !ATC|ABAP|ABAP Test Cockpit: runs all checks, also those for SAP S/4HANA and the clean core
    CMOD|ABAP|creates enhancement projects for customer exits
    SMOD|ABAP|shows the customer exits that SAP offers
    SHDB|ABAP|records a transaction for batch input
    SM35|ABAP|runs and checks batch input sessions
    LSMW|ABAP|loads data of an old system in steps|In SAP S/4HANA use the Migration Cockpit instead.
    SNRO|ABAP|maintains number ranges
    SWO1|ABAP|Business Object Builder: objects of the workflow and their BAPIs
    !BAPI|ABAP|BAPI Explorer: finds BAPIs by business area
    SPAU|ABAP|adjusts changed SAP programs after an update
    SPDD|ABAP|adjusts changed SAP dictionary objects during an update
    SQ01|ABAP|creates and runs queries without programming
    SEGW|ABAP|Service Builder of SAP Gateway: creates OData services|New services are made with RAP.
    /IWFND/MAINT_SERVICE|ABAP|activates OData services and assigns them to systems
    /IWFND/ERROR_LOG|ABAP|shows the errors of OData calls in the hub system
    /IWFND/GW_CLIENT|ABAP|SAP Gateway Client: sends test requests to an OData service
    SM30|ABAP|table maintenance: changes the rows of a table that has a maintenance dialog
    SM34|ABAP|changes data in view clusters, that means several related tables
    SM36|Basis|plans a background job
    SM37|Basis|lists background jobs with status, runtime and log
    SE01|Basis|Transport Organizer with more functions
    SE09|Basis|Transport Organizer: your transport requests and tasks
    SE10|Basis|Transport Organizer: your transport requests, like SE09
    SE03|Basis|tools for transports, for example search for objects in requests
    STMS|Basis|Transport Management System: imports requests into the next system
    SM02|Basis|writes a message for all users of the system
    SM04|Basis|lists the users who are signed in
    SM12|Basis|shows and releases lock entries
    SM13|Basis|shows update requests that failed
    SM21|Basis|system log with errors and warnings
    SM50|Basis|shows the work processes of one server and what they do
    SM51|Basis|lists the application servers
    SM58|Basis|shows transactional RFC calls that failed
    SM59|Basis|creates and tests RFC destinations to other systems
    SM66|Basis|shows the busy work processes of all servers
    SMQ1|Basis|outbound queue of queued RFC
    SMQ2|Basis|inbound queue of queued RFC
    SMICM|Basis|watches the Internet Communication Manager, the part that answers HTTP requests
    SICF|Basis|switches HTTP services on and off
    SOAMANAGER|Basis|configures web services
    STRUST|Basis|manages certificates and keys for encrypted connections
    AL11|Basis|shows directories and files of the application server
    CG3Y|Basis|downloads a file from the application server
    CG3Z|Basis|uploads a file to the application server
    SP01|Basis|lists print jobs (spool requests)
    SPAD|Basis|sets up printers
    SLG1|Basis|shows the application log
    SNOTE|Basis|brings corrections from SAP Notes into the system
    SPAM|Basis|imports support packages
    SCC4|Basis|creates clients and sets whether they may be changed
    SCCL|Basis|copies a client inside one system
    ST02|Basis|shows the memory buffers of a server
    ST03N|Basis|workload: which transactions take how much time
    ST04|Basis|performance of the database
    ST06|Basis|load of the operating system: processor, memory, disk
    DB02|Basis|size and growth of the database and its tables
    DBACOCKPIT|Basis|administration of the database, also of SAP HANA
    RZ10|Basis|changes profile parameters
    RZ11|Basis|shows one profile parameter with its documentation
    SOST|Basis|lists mails that the system sends, with their status
    SCOT|Basis|sets up the sending of mails and faxes
    SARA|Basis|archives old data
    SPRO|Customizing|opens the settings of SAP (Implementation Guide)
    SCU3|Customizing|change log: who changed which customizing table, if logging is on
    SU01|Security|maintains users: create, lock, reset the password, assign roles
    SU01D|Security|shows a user without changing it
    SU3|Security|changes your own defaults, for example the decimal format and the printer
    SU10|Security|changes many users at once
    SU21|Security|lists and creates authorization objects
    SU24|Security|sets which authorization objects a transaction proposes
    SU53|Security|shows the last failed authorization check, so you see which authorization is missing
    SUIM|Security|reports about users, roles and authorizations
    PFCG|Security|creates roles with menu and authorizations
    STAUTHTRACE|Security|records authorization checks of a user
    RSAU_READ_LOG|Security|reads the security audit log
    WE02|Integration|IDoc list: shows IDocs with their status and data
    WE05|Integration|lists IDocs, like WE02
    WE19|Integration|test tool: copies an IDoc and sends it again
    WE20|Integration|partner profiles: which IDocs a partner sends and receives
    WE21|Integration|ports for IDocs
    WE30|Integration|creates IDoc types
    BD87|Integration|processes IDocs again after an error
    BD54|Integration|names of logical systems
    !SALE|Integration|settings for ALE, the exchange of data between SAP systems
    SXMB_MONI|Integration|watches messages of the Integration Engine
    SWDD|Workflow|Workflow Builder: designs workflows
    SWI1|Workflow|lists work items
    SWI6|Workflow|shows the workflows of one business object
    SWIA|Workflow|manages work items as an administrator, for example those that hang
    SBWP|Workflow|Business Workplace: inbox with mails and work items
    RSA1|BW|Data Warehousing Workbench of SAP BW
    RSRT|BW|tests BW queries
    PA20|HR|shows the master data of an employee (infotypes)
    PA30|HR|changes the master data of an employee (infotypes)
    PA40|HR|personnel actions: hiring, transfer, leaving, each as a chain of infotypes
    PA61|HR|maintains time data: absences, attendances, quotas
    PA70|HR|fast entry: one infotype for many employees
    PPOME|HR|organization and staffing: changes units, positions and people in one tree
    PPOSE|HR|shows organization and staffing
    PP01|HR|changes objects of organizational management and their infotypes
    PO13|HR|changes a position
    PO10|HR|changes an organizational unit
    PT60|HR|runs the time evaluation (RPTIME00)
    PT_CLSTB2|HR|shows the results of the time evaluation
    CAT2|HR|time sheet (CATS): enters working times on projects or cost centers
    PE01|HR|schemas of payroll and time evaluation
    PE02|HR|personnel calculation rules
    PE03|HR|features, for example ABKRS for the default payroll area
    PE04|HR|functions and operations of payroll and time
    PA03|HR|control record: releases, runs and ends the payroll of a payroll area
    PC_PAYRESULT|HR|shows payroll results
    PC00_M99_CIPE|HR|posts payroll results to accounting
    PC00_M40_CALC|HR|runs the payroll for India
    PC00_M01_CALC|HR|runs the payroll for Germany
    PU00|HR|deletes master data of an employee, only without payroll results
    PU03|HR|changes the payroll status of an employee
    PM01|HR|creates own infotypes and enhances existing ones
    PM03|HR|maintains features
    HRASR_DT|HR|design time of HCM Processes and Forms
    VA01|SD|creates a sales order
    VA02|SD|changes a sales order
    VA03|SD|shows a sales order
    VA05|SD|lists sales orders
    VA11|SD|creates an inquiry of a customer
    VA21|SD|creates a quotation for a customer
    VL01N|SD|creates a delivery for a sales order
    VL02N|SD|changes a delivery and posts the goods issue
    VL06O|SD|monitor for deliveries
    VF01|SD|creates an invoice (billing document)
    VF03|SD|shows an invoice (billing document)
    VF04|SD|lists what still has to be billed
    VK11|SD|creates prices and discounts (condition records)
    VK13|SD|shows prices and discounts
    VD01|SD|creates a customer for sales|${BP}
    XD01|SD|creates a customer with all areas|${BP}
    ME21N|MM|creates a purchase order
    ME22N|MM|changes a purchase order
    ME23N|MM|shows a purchase order
    ME2N|MM|lists purchase orders by number
    ME2L|MM|lists purchase orders by supplier
    ME28|MM|releases (approves) purchase orders
    ME31K|MM|creates a contract with a supplier
    ME41|MM|creates a request for quotation
    ME51N|MM|creates a purchase requisition
    ME53N|MM|shows a purchase requisition
    ME11|MM|creates an info record: price and terms of one supplier for one material
    MIGO|MM|posts goods movements, for example a goods receipt for a purchase order
    MIRO|MM|enters the invoice of a supplier and checks it against order and goods receipt
    MM01|MM|creates a material
    MM02|MM|changes a material
    MM03|MM|shows a material
    MM60|MM|lists materials
    MMBE|MM|stock overview of a material
    MB51|MM|lists material documents
    MB52|MM|lists stocks per storage location
    MI01|MM|creates a document for the stock count (physical inventory)
    MK01|MM|creates a supplier for purchasing|${BP}
    XK01|MM|creates a supplier with all areas|${BP}
    ML81N|MM|enters services that a supplier has done
    !BP|Master data|maintains business partners: customers, suppliers, people and organizations in one place
    FB50|FI|posts a G/L account document (journal entry)
    FB60|FI|enters the invoice of a supplier without a purchase order
    FB70|FI|enters an invoice to a customer without a sales order
    FB01|FI|posts a document in the classic screen
    FB03|FI|shows an accounting document
    FB08|FI|reverses a document
    FBL1N|FI|line items of a supplier
    FBL3N|FI|line items of a G/L account
    FBL5N|FI|line items of a customer
    FAGLB03|FI|balance of a G/L account
    F110|FI|automatic payment run
    F-28|FI|posts an incoming payment of a customer
    F-53|FI|posts an outgoing payment to a supplier
    FS00|FI|maintains a G/L account
    OB52|FI|opens and closes posting periods
    AS01|FI|creates an asset
    AFAB|FI|runs the depreciation
    AW01N|FI|Asset Explorer: values of an asset over the years
    KS01|CO|creates a cost center
    KSB1|CO|line items of cost centers
    KE51|CO|creates a profit center
    KA01|CO|creates a cost element|In SAP S/4HANA cost elements are G/L accounts, made in FS00.
    KO01|CO|creates an internal order
    KP06|CO|plans costs per cost center
    CK11N|CO|calculates the costs of a product
    CS01|PP|creates a bill of material
    CS03|PP|shows a bill of material
    CA01|PP|creates a routing: the steps of production
    CR01|PP|creates a work center
    MD01N|PP|runs the material requirements planning (MRP) in SAP S/4HANA
    MD04|PP|stock and requirements list of a material
    CO01|PP|creates a production order
    CO11N|PP|confirms a step of a production order
    COOIS|PP|lists production orders
    QA01|QM|creates an inspection lot
    QA32|QM|lists inspection lots
    QM01|QM|creates a quality notification
    IW21|PM|creates a maintenance notification: reports a damage
    IW31|PM|creates a maintenance order
    IW38|PM|lists maintenance orders
    IE01|PM|creates a piece of equipment
    IL01|PM|creates a functional location
    CJ20N|PS|Project Builder: creates and changes projects
    /SCWM/MON|EWM|monitor of the warehouse
  `.trim().split('\n').map(l => { const [c, area, what, note] = l.trim().split('|'); return { code: c.replace('!', ''), shy: c.startsWith('!'), area, what, note: note || '' }; });
  F.TCODES = T; const by = Object.fromEntries(T.map(t => [t.code.toUpperCase(), t]));
  // the first transaction code in a text: "Priya opened SE38 at 9:12."
  F.tcodeIn = t => (String(t || '').match(/(?<![\w/])(?:\/[A-Z]{3,5}\/[A-Z_]{3,16}|[A-Z][A-Z_\d]{1,13})(?![\w/])/g) || []).find(x => by[x] && (/\d/.test(x) || !by[x].shy)) || (/\b(?:transactions?|t-?codes?)\s+([A-Z][A-Z_\d]{2,13})\b/.exec(String(t || '')) || [])[1] || '';
  const AREAS = [[/\b(?:hr|hcm|human resources?|payroll|personnel|time management|people)\b/, ['HR']], [/\b(?:abap|developers?|development|programmers?|programming|coding)\b/, ['ABAP']], [/\b(?:basis|admin\w*|system administrat\w+|operations?|monitoring|performance)\b/, ['Basis']], [/\b(?:security|authori[sz]ations?|users?|roles?)\b/, ['Security']], [/\b(?:sd|sales)\b/, ['SD']], [/\b(?:mm|purchas\w*|procurement|materials?|buy(?:ing|ers?))\b/, ['MM']], [/\b(?:fi-?co|finance|accounting)\b/, ['FI', 'CO']], [/\bfi\b/, ['FI']], [/\b(?:co|controlling)\b/, ['CO']], [/\b(?:pp|production)\b/, ['PP']], [/\b(?:qm|quality)\b/, ['QM']], [/\b(?:pm|maintenance)\b/, ['PM']], [/\bidocs?\b|\bintegration\b|\binterfaces?\b/, ['Integration']], [/\bworkflows?\b/, ['Workflow']], [/\b(?:transports?|transport requests?)\b/, ['Basis']]];
  // the ones that people of an area use every day come first
  const TOP = { ABAP: 'SE11 SE16N SE24 SE37 SE38 SE80 SE18 SE19 ST05 ST22 SAT SM30', Basis: 'SM37 SM50 SM21 ST22 STMS SM59 SM12 SM13 SICF SNOTE STRUST DBACOCKPIT', HR: 'PA20 PA30 PA40 PA61 PPOME PP01 PT60 PE01 PE02 PE03 PA03 PC_PAYRESULT', SD: 'VA01 VA02 VA03 VA05 VA21 VL01N VL02N VF01 VF03 VK11', MM: 'ME51N ME21N ME23N MIGO MIRO MM01 MM03 MMBE MB51 MB52', FI: 'FB50 FB60 FB70 FB03 FBL1N FBL3N FBL5N F110 FS00 AS01', CO: 'KS01 KSB1 KE51 KO01 KP06 CK11N', Security: 'SU01 PFCG SU53 SUIM SU10 SU21 SU24 STAUTHTRACE', Integration: 'WE02 WE19 WE20 BD87 SM58 SM59 WE21', Workflow: 'SWDD SWI1 SWI6 SWIA SBWP' };
  const table = l => `| Transaction | What it does |\n|---|---|\n${l.map(t => `| \`${t.code}\` | ${cap(t.what)} |`).join('\n')}`;
  const HOW = t => `You type it into the field at the top left of SAP GUI. \`/n${t}\` leaves the present function first, \`/o${t}\` opens a new window.`;
  const say = t => `**\`${t.code}\`** ${/^(?:[A-Z][\w ]+:|like|the old|tools|performance|size|load|balance|line items|stock|control|test tool|partner|ports|names|settings|features|functions|schemas|personnel|organization|time sheet|design time|system log|outbound|inbound|runtime|database|data browser|reports|workload|monitor|automatic|administration|fast|ABAP|Repository|Project|Asset|Object|Service|Transport|Data|Code|Business|BAPI|SAP|Workflow|Class|Function|Menu|Screen|Form)/.test(t.what) ? `(${t.area}): ${t.what}` : `(${t.area}) ${t.what}`}.${t.note ? ` ${t.note}` : ''}`;
  // words that carry the meaning, cut to their stem
  const SAME = [[/\bvendors?\b/g, 'supplier'], [/\bjournal\b/g, 'g/l account document'], [/\bbills? of materials?\b|\bboms?\b/g, 'bill of material'], [/\bpo\b/g, 'purchase order'], [/\bpr\b/g, 'purchase requisition'], [/\bso\b/g, 'sales order'], [/\bdumps?\b/g, 'short dumps'], [/\bjobs?\b/g, 'background job'], [/\b(?:display|view|see|look at|check|watch|monitor(?:ing)?|find(?: out)?|search)\b/g, 'shows'], [/\b(?:creat(?:e|es|ing|ion)|enter|add|new|make|record)\b/g, 'creates'], [/\b(?:chang(?:e|es|ing)|edit|modify|update|maintain(?:s|ing)?|maintenance of)\b/g, 'changes'], [/\bemployees?\b|\bpersonnel\b/g, 'employee'], [/\bsql trace\b/g, 'performance trace sql'], [/\bidocs?\b/g, 'idoc'], [/\bpasswords?\b/g, 'password users'], [/\blogs?\b/g, 'log'], [/\btcodes?\b|\bt-codes?\b/g, ' ']];
  const STOP = new Set('the a an of for to in on is are and or with which what how do does i can we my me sap transaction transactions code codes use used used used need open one that this it by from at be s your you their there system systems gui start call find some all any list show shows shown tell give'.split(' '));
  const norm = s => { let x = ` ${s.toLowerCase()} `; SAME.forEach(([re, to]) => { x = x.replace(re, to); }); return (x.match(/[a-z/]+/g) || []).filter(w => !STOP.has(w)).map(w => w.replace(/(?:ies)$/, 'y').replace(/([^s])s$/, '$1').slice(0, 7)); };
  const VERB = { create: /\bcreates?\b/, change: /\bchanges?\b|\bmaintains?\b/ };
  F.tcodeFor = q => {
    const w = [...new Set(norm(q))]; if (!w.length) return []; const wantsNew = /\b(?:creat\w*|new|add|enter|make)\b/i.test(q), wantsChange = /\b(?:chang\w*|edit|modif\w*|maintain\w*|updat\w*)\b/i.test(q), wantsShow = /\b(?:display\w*|view|show\w*|see|look at|read|monitor\w*|list|check|find)\b/i.test(q);
    const noun = w.filter(x => !/^(?:create|change|maintai|show)$/.test(x)); if (!noun.length) return [];
    return T.map(t => { const h = new Set(norm(`${t.what} ${t.area}`)); const hit = noun.filter(x => h.has(x)).length; if (hit < noun.length * 0.6) return [0, t]; let s = hit * 10 - h.size * 0.4; const c = VERB.create.test(t.what), g = VERB.change.test(t.what), sh = /\bshows?\b|\blists?\b/.test(t.what); if (wantsNew) s += c ? 6 : -4; if (wantsChange) s += g ? 6 : -4; if (wantsShow) s += sh && !g ? 6 : -4; if (!wantsNew && !wantsChange && !wantsShow && c) s += 1; return [s, t]; }).filter(x => x[0] > 4).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  };
  const CODE = '(\\/[A-Z]{3,5}\\/[A-Z_]{3,16}|[A-Z][A-Z_0-9]{1,13}(?:-\\d\\d)?)'; const TX = '(?:transactions?(?: codes?)?(?! (?:data|logs?|tables?|volumes?|costs?|fees?|currency|currencies|amounts?|dates?|ids?|numbers?|isolation|history|processing|types?|managers?|management|handling|control|scopes?|limits?|rows?|records?)\\b)|t-?codes?|tcodes?)';
  /* ---------- "Which SAP modules are there?" ---------- */
  const MODULES = [['FI Financial Accounting', 'the books of the company: ledger, customers, suppliers, assets', 'FB50'], ['CO Controlling', 'costs and results inside the company', 'KSB1'], ['SD Sales and Distribution', 'from the quotation to the invoice', 'VA01'], ['MM Materials Management', 'purchasing and stocks', 'ME21N'], ['PP Production Planning', 'what is made when, and from which parts', 'CO01'], ['QM Quality Management', 'inspections and complaints', 'QA32'], ['PM Plant Maintenance', 'repairs and care of machines', 'IW31'], ['PS Project System', 'projects with budget and dates', 'CJ20N'], ['HCM Human Capital Management', 'people, organization, time and pay', 'PA30'], ['EWM Extended Warehouse Management', 'the inside of a large warehouse', '/SCWM/MON']];
  F.modules = raw => {
    const q = String(raw || '').trim().replace(/[?.!\s]+$/, ''); const m = /^(?:(?:please )?(?:list|name|show(?: me)?|give me|tell me)(?: (?:some|all|a list of|\d{1,2}|the))*|(?:which|what)|how many)\s+(?:(?:main|core|different|classic|functional|important|common|most|used)[, ]+)*(?:(?:sap|erp|sap erp|sap ecc) )?(?:(?:main|core|functional) )?modules(?:\s+(?:are there|exist|do you know|does sap (?:erp |ecc )?have|does (?:the )?(?:sap|erp)(?: erp)?(?: system)? have|are there in (?:sap|erp|sap erp|sap ecc)|of sap(?: erp| ecc)?|in sap(?: erp| ecc)?|with (?:their|a|an) \w+))*$/i.exec(q); if (!m || !/\b(?:sap|erp)\b/i.test(q)) return '';
    const n = +(/\b(\d{1,2})\b/.exec(q) || [])[1] || 10; const l = MODULES.slice(0, Math.min(n, 10)); const head = /^how many/i.test(q) ? 'SAP names no fixed number, because modules have many parts and industries have their own. These ten come up in nearly every project:\n\n' : '';
    return `${head}| Module | What it covers | Known transaction |\n|---|---|---|\n${l.map(x => `| **${x[0].split(' ')[0]}** ${x[0].split(' ').slice(1).join(' ')} | ${cap(x[1])} | \`${x[2]}\` |`).join('\n')}\n\nAll of them use the same data: a delivery in SD changes the stock in MM and posts to FI. SAP S/4HANA speaks of lines of business instead, for example Finance or Sourcing and Procurement.`;
  };
  F.tcode = raw => {
    const q = String(raw || '').trim().replace(/\s+/g, ' ').replace(/[?.!\s]+$/, ''); if (!q || q.length > 170 || /[{}<>]/.test(q)) return ''; const named = new RegExp(`\\b${TX}\\b`, 'i').test(q), inSap = /\bin SAP\b/.test(q); let m;
    const known = s => { const t = by[String(s).replace(/^\/[no]/i, '').toUpperCase()]; return t && (named || !t.shy || (inSap && s === s.toUpperCase())) && (named || /\d|_|\//.test(t.code) || s === s.toUpperCase()) ? t : null; };
    // two codes: "SE16 vs SE16N"
    const all = (q.match(new RegExp(CODE.replace('^', ''), 'gi')) || []).map(known).filter(Boolean).filter((x, i, l) => l.indexOf(x) === i);
    if (all.length > 1 && all.length < 7 && (/\b(?:vs|versus|differ\w*|compare\w*|or|and)\b/i.test(q) || named) && q.split(' ').length < 16) return `${table(all)}${all.some(t => t.note) ? `\n\n${[...new Set(all.map(t => t.note).filter(Boolean))].join(' ')}` : ''}`;
    // one code
    if (all.length === 1 && ((m = new RegExp(`^(?:(?:and|please|hi|hello)[, ]+)?(?:what(?: is|['’]s| are| does| do)|explain|tell me about|describe|meaning of|purpose of|define|when (?:do|should|would) (?:i|you|we) use|why (?:do|would|should) (?:i|you|we) use|how (?:do|can|to) ?(?:i|you|we)? ?(?:open|use|start|call|run)|where (?:do|can) i (?:find|open)|what (?:do|can) i do (?:with|in)|what happens in)?\\s*(?:the |an? )?(?:sap )?(?:${TX} )?(?:code )?(?:\\/[no])?${CODE}(?: ${TX})?(?:\\s+(?:in sap(?: erp| s/4hana| gui)?|used for|do|does|for|mean|means|stand for|good for|about))*$`, 'i').exec(q)) && known(m[1]))) { const t = known(m[1]); const same = T.filter(x => x !== t && x.area === t.area && x.code.replace(/\d.*$/, '') === t.code.replace(/\d.*$/, '') && /\d/.test(t.code) && x.code.replace(/\D/g, '').charAt(0) === t.code.replace(/\D/g, '').charAt(0)).slice(0, 3); return `${say(t)}\n\n${HOW(t.code)}${same.length ? `\n\nRelated: ${same.map(x => `\`${x.code}\` ${x.what.replace(/\|.*/, '')}`).join('; ')}.` : ''}`; }
    if (!named || all.length) return '';
    // the codes of an area
    const p = q.toLowerCase(); if (/^(?:what (?:is|are) (?:an? )?(?:sap )?(?:transactions?(?: codes?)?|t-?codes?)(?: in sap)?|explain (?:an? )?transactions? codes?.*)$/.test(p) || /\b(?:commit|rollback|database|bank|payment|acid|ledger entry)\b/.test(p)) return '';
    const area = AREAS.find(([re]) => re.test(p)); const lots = new RegExp(`\\b(?:important|common|useful|main|typical|popular|top|best|frequent\\w*|most used|basic|list|which|what|some|all|\\d+)\\b.*\\b(?:transactions|transaction codes|t-?codes)\\b|\\b(?:transactions|transaction codes|t-?codes)\\b\\s+(?:for|in|of)\\b`).test(p); const asks = p.replace(new RegExp(TX, 'gi'), ' ').replace(/\b(?:important|common|useful|main|typical|popular|top|best|most used|basic|list|which|what|are|the|for|in|of|some|all|sap|give|me|show|an?|consultants?|developers?|people|beginners?|users?|module|\d+)\b/g, ' ').trim();
    if (lots && area && asks.split(/\s+/).filter(Boolean).length < 3 && !/\b(?:creat|chang|delet|display|post|lock|reset)\w*\b/.test(p)) { const l = area[1].flatMap(a => (TOP[a] || '').split(' ').filter(Boolean).map(c => by[c]).concat(TOP[a] ? [] : T.filter(t => t.area === a))).slice(0, 14); if (l.length) return `${table(l)}\n\n${HOW(l[0].code)}`; }
    if (lots && !area && /^(?:(?:give|show|tell|list)(?: me)? )?(?:the |some |an? )?(?:(?:list of|\d+|most|important|common|useful|main|typical|popular|top|best|used|basic|sap|all)\s+)*(?:transactions|transaction codes|t-?codes)(?: (?:in|of|for) sap)?$/.test(p)) return `${table('SE16N SE38 SE80 SM37 ST22 SU01 SU53 PFCG STMS SPRO VA01 ME21N FB50 PA30 BP'.split(' ').map(c => by[c]))}\n\n${HOW('SM37')}\n\nTell me your area, for example HR, sales, ABAP or administration, and I will list its codes.`;
    // "Which transaction creates a sales order?" (not "Which transaction was the largest?")
    if (!new RegExp(`(?:\\bt-?codes?\\b|\\btransaction codes?\\b|\\b(?:which|what)\\s+(?:sap\\s+)?${TX}\\s+(?:do|does|can|should|must|is (?:used|for|there|the one)|to|for|creates?|chang\\w+|shows?|displays?|lists?|posts?|runs?|opens?|starts?|releases?|deletes?|maintains?|plans?|copies|locks?|resets?)\\b|\\btransaction\\s+(?:for|to)\\b|\\bwhich transaction\\??$)`, 'i').test(q) || /\b(?:largest|biggest|smallest|highest|lowest|over|above|below|suspicious|fraud\w*|euros?|dollars?|usd|eur|customer \d|yesterday|last (?:week|month|year)|today)\b/.test(p)) return '';
    const l = F.tcodeFor(p); if (!l.length) return ''; const first = l[0]; const rest = l.slice(1, 4); return `${say(first)}${rest.length ? `\n\nNear it: ${rest.map(x => `\`${x.code}\` ${x.what}`).join('; ')}.` : ''}\n\n${HOW(first.code)}`;
  };
})();
