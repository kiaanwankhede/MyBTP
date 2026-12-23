/* Show me scripts: the Joule challenges of chapter 17 (S1-S10, Joule skills) and chapter 18 (A1-A10, Joule agents).
   They run on the practice SAP S/4HANA Cloud and SAP SuccessFactors systems (js/sb-s4.js) in Joule Studio, classic edition:
   an action project per API (Connectors › Actions), the skills and agents in the project "Joule Practice", test mode, and a
   deployment to the shared environment Joule-Practice. Helpers come from pr-show-jclassic.js (PR.SH.jc). */
'use strict';
(function () {
  if (!window.PR || !PR.SHOW || !PR.SH || !PR.SH.jc) return;
  const { onlyIf } = PR.SH; const L = PR.L;
  const { D, f, ok, w8, vis, CT, ACT, newActProj, aaCk, aaAll, acLi, acTab, tIn, tBody, tRun, relPub, PJ, PJH, newJProj, newJArt, sideTab, closeSide, saveJ, trigSw, setSw, pRow, pCk,
    plusEnd, tileJ, browseAct, newDestVar, pf, bindJ, releaseJ, deployJ, deployJ0, artH, txt, bindL, testJ, brPlus, tSend, lastA, stepName, fxJ, jfType, jfTok, jfDone, jfRes, jtEv, agentOn,
    PPH, PAH, mbType, mbChip } = PR.SH.jc;

  /* ---------- shared parts ---------- */
  const JP = L.jproj; // the project of all challenge skills and agents
  const jpArt = art => artH(JP, art);
  const S_ENV = ['joulestudio-skill-environment-setup', [0]]; // the shared environment Joule-Practice (made only when it is missing)
  const S_PJ = ['joule-s1', [0]];
  const stopT = { click: '#paStopTest', n: '<b>Stop Testing</b>.', after: 900 };
  const MTX = `${D} .muF[data-k="text"]`;
  // a Text message: text typed, skill content added at its end with < > Insert variable ([group, label, note])
  const txtMsg = (parts, n0, n1) => [{ click: '#jsMsgEd', n: n0 || '<b>Open Message Editor</b>: Message Type <b>Text</b>.', after: 900 },
    ...parts.flatMap((p, i) => typeof p === 'string' ? [{ type: MTX, v: p, append: i > 0, n: i ? undefined : (n1 || '...the Text, with values of the skill in it...') }]
      : bindL('text', p[0], p[1], undefined, p[2] || `...<b>${p[1]}</b>${p[0] === 'Skill Inputs' ? ' from the skill inputs' : ''}...`)),
    { at: `${D} .js-chatprev`, n: 'The <b>Preview</b>: the values show as placeholders until the skill runs.' }, { click: '#muSave', n: '<b>Save</b>.', after: 800 }];
  const sendMsg = n => [tileJ('Send Response', '...<b>Send Response</b>...'), { click: '.pe-opt[data-opt="Send Message"]', n: n || '...<b>Send Message</b>.', after: 800 }];
  // a new skill in Joule Practice: no generated response (the skill sends its own message), its inputs ([name, description, required])
  // and, when o.vars is given, its variables ([name, type, initial value, note])
  // the side panel keeps its last tab: open General quietly before the trigger switches
  const GEN = { js: async () => { const t = [...document.querySelectorAll('.pe-side .pe-tab')].filter(vis).find(e => e.textContent.trim() === 'General'); if (t && !t.classList.contains('on')) { t.click(); await w8(500); } } };
  const newSkill = (name, desc, ins, o = {}) => [{ go: PJH(JP), n: `The project <b>${JP}</b>.` },
    ...newJArt('Joule Skill', name, desc, '...a description: Joule reads it to decide when the skill fits a request, so it says what the skill answers.'),
    { click: '.js-trig', n: 'The <b>Trigger</b>: its side panel holds the settings of the skill.', after: 700 }, GEN, setSw(0, !!o.gen),
    { at: trigSw(0), n: o.gen ? '<b>Allow Joule to generate a response</b> stays on: Joule writes the answer from the skill outputs.' : '<b>Allow Joule to generate a response</b> off: this skill answers with its own message.' },
    ...(ins.length || o.vars ? [sideTab('Parameters', '<b>Parameters</b>...')] : []),
    ...(ins.length ? [{ click: '#jsCfg_ins', n: '...<b>Configure</b> beside Skill Inputs.', after: 700 },
      ...ins.flatMap(([nm, ds, req], i) => [...pRow(i, nm, ds, i ? undefined : '<b>Add Input</b>...'), ...(req ? [pCk('.pReq', i, '...<b>Required</b>.')] : [])]),
      { click: '#jpApply', n: o.applyN || '<b>Apply</b>.', after: 700 }] : []),
    ...(o.vars ? [{ click: '#jsCfg_vars', n: '<b>Configure</b> beside Skill Variables: values the skill keeps and changes while it runs.', after: 700 },
      ...o.vars.flatMap(([nm, type, init, n], i) => [{ click: '#jpAdd', n: i ? undefined : '<b>Add Variable</b>...', after: 400 }, { type: `${D} .pName[data-i="${i}"]`, v: nm, n: `Name <b>${nm}</b>...` },
        { pick: `${D} .pType[data-i="${i}"]`, v: type, n: init ? `...Type <b>${type}</b>...` : (n || `...Type <b>${type}</b>.`) }, ...(init ? [{ type: `${D} .pInit[data-i="${i}"]`, v: init, n: n || `...Initial Value <b>${init}</b>.` }] : [])]),
      { click: '#jpApply', n: '<b>Apply</b>.', after: 700 }] : [])];
  // the branch name, the condition editor (one rule) and a Set Variables row of the side panel
  const brName = (v, n, i) => ({ type: () => [...document.querySelectorAll('.pe-side .js-br ui5-input')].filter(vis)[i || 0], v, n });
  const cond = (l, op, r, nL, nOp, nR) => [{ click: '.pe-side ui5-link.jsCond', n: '<b>Open Condition Editor</b>...', after: 800 },
    { pick: `${D} .cdL[data-i="0"]`, v: l, n: nL }, { pick: `${D} .cdOp[data-i="0"]`, v: op, n: nOp },
    ...(r != null ? [{ type: `${D} .cdR[data-i="0"]`, v: r, n: nR }] : []), { click: '#cdApply', n: '<b>Apply</b>.', after: 800 }];
  const setRow = (v, n0, n1) => [{ click: '#jsAddSet', n: n0 || '<b>Add</b>: one row per variable...', after: 600 }, { pick: '.pe-side .js-set ui5-select', v, n: n1 || `...the variable <b>${v}</b>...` }];
  const SET0 = () => document.querySelector('.pe-side #jsSet0');
  // a Call Action from the library, with a new destination variable or the one an earlier step created
  const callAct = (plus, act, proj, dv, dvDesc, n0) => [plus, tileJ('Call Action', '...<b>Call Action</b>...'), ...browseAct(act, proj, n0 || `...<b>${act}</b> of <b>${proj}</b>: <b>Add</b>.`),
    ...(dvDesc ? newDestVar(dv, dvDesc, 'The step needs a destination variable: <b>Create Destination Variable</b>...') : [{ pick: '#jsDest', v: dv, n: `Destination Variable <b>${dv}</b>, the one of the first action.` }])];
  const inMap = (field, input, n1, n2) => bindJ(pf(field), 'Skill Inputs', input, n1 || `...${field}: its icon opens the skill content...`, n2 || `...the skill input <b>${input}</b>.`);
  const deployS = vars => [...releaseJ(JP), ...deployJ(vars)];

  /* ===================== S1 · Business partner lookup ===================== */
  const S1A = 'S4H Business Partner'; const S1S = 'Business partner lookup';
  const BP_KEY = "GET /A_BusinessPartner('{BusinessPartner}')"; const BP_ADDR = "GET /A_BusinessPartner('{BusinessPartner}')/to_BusinessPartnerAddress";
  const N_KEY = 'Retrieves business partner data by using business partner number'; const N_ADDR = 'Get entities from related to_BusinessPartnerAddress';
  const V1 = [['S4H_BUSINESS_PARTNER', 'S4H_BUSINESS_PARTNER']];
  PR.SHOW['joule-s1'] = {
    pre: [S_ENV],
    intro: [`The Joule project ${JP}: all your challenge skills and agents go into it.`, 'An action project on the destination S4H_BUSINESS_PARTNER: the read by key and the addresses, tested and published.',
      'A skill with the business partner number as input and the read by key, with an error output for unknown numbers.', 'The address read and the reply, in the success branch, and a test with 10100001.',
      'The error branch answers "not found" in plain words; a test with 99999999.', `Release, and deploy to ${L.env}.`],
    0: [...onlyIf(() => !PJ(JP), newJProj(JP, 'My Joule practice: the skills S1 to S10 and the agents A1 to A10')),
      { at: '#paCreate', n: `The project <b>${JP}</b>. Keep all S1 to S10 skills and A1 to A10 agents in it: an agent can only use skills of its own project.` }],
    1: [...newActProj('S4H_BUSINESS_PARTNER', S1A, 'Business partners of the practice S/4HANA system', 'SAP Build lobby › Connectors › <b>Actions</b>: a new action project on the practice S/4HANA system.'),
      { at: `${D} .ac-addl`, n: 'The operations of the business partner API (the Method filter starts with GET).' },
      aaCk(BP_KEY, "<b>GET /A_BusinessPartner('{BusinessPartner}')</b>: one business partner by its number..."), aaCk(BP_ADDR, '...and <b>to_BusinessPartnerAddress</b>: its addresses.'),
      { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(new RegExp(N_KEY), 'The read by key...'), acTab('Test', '...its <b>Test</b> tab.'), tIn('BusinessPartner', '10100001', 'BusinessPartner <b>10100001</b>.'),
      ...tRun(undefined, '<b>200: OK</b>: Acme Retail GmbH, category 2 (an organization).'),
      ...relPub('Cross Line of Business', 'SAP S/4HANA Cloud'), { at: '#acVer', n: 'Published · 1.0.0: Joule skills can add its actions now.' }],
    2: [...newSkill(S1S, 'Shows the name, category and address of a business partner for a business partner number', [['BusinessPartnerID', 'Business partner number', true]]),
      closeSide, ...callAct(plusEnd('The <b>+</b> between Trigger and End...'), N_KEY, S1A, 'S4H_BUSINESS_PARTNER', 'Business partner API of the practice S/4HANA system'),
      sideTab('Input', '<b>Input</b>...'), ...inMap('BusinessPartner', 'BusinessPartnerID'),
      sideTab('Output', '<b>Output</b>: the fields of the business partner...'),
      { click: '#jsAddOut', n: '...and <b>Add Output</b>: an unknown number answers <b>404 Not Found</b>...', after: 500 },
      { click: { menu: 'Error 404' }, n: '...<b>Error 404</b>. The canvas splits into <b>Success 2XX</b> and <b>Error 404</b>: the next steps of the lookup go into the success branch.', after: 800 },
      closeSide, saveJ()],
    3: [{ go: jpArt(S1S), n: `The skill <b>${S1S}</b>.` },
      ...callAct({ click: brPlus(0), n: 'The <b>+</b> in the <b>Success 2XX</b> branch...', after: 600 }, N_ADDR, S1A, 'S4H_BUSINESS_PARTNER'),
      sideTab('Input', '<b>Input</b>...'), ...inMap('BusinessPartner', 'BusinessPartnerID', undefined, '...the skill input <b>BusinessPartnerID</b> again.'), closeSide,
      { click: brPlus(0), n: 'The <b>+</b> after it, still in Success 2XX...', after: 600 }, ...sendMsg(),
      ...txtMsg(['BP ', ['Skill Inputs', 'BusinessPartnerID'], ': ', [N_KEY, 'BusinessPartnerFullName', '...<b>BusinessPartnerFullName</b> of the read by key...'], ' (category ',
        [N_KEY, 'BusinessPartnerCategory', '...<b>BusinessPartnerCategory</b>...'], '). Address: ', [N_ADDR, 'StreetName', '...<b>StreetName</b> of the address read...'], ', ', [N_ADDR, 'CityName', '...and <b>CityName</b>.'], '.']),
      closeSide, saveJ(), ...testJ(V1),
      ...tSend('Show me business partner 10100001', 'Ask for business partner <b>10100001</b>...'),
      { at: lastA, n: () => `Joule answers with your message: <i>${esc(txt(lastA()))}</i>` }, stopT],
    4: [{ go: jpArt(S1S), n: `The skill <b>${S1S}</b>.` },
      { click: brPlus(1), n: 'The <b>+</b> in the <b>Error 404</b> branch...', after: 600 }, ...sendMsg(),
      ...txtMsg(['Sorry, I could not find business partner ', ['Skill Inputs', 'BusinessPartnerID'], '. Please check the number and try again.'], undefined, '...a friendly Text with the number the user gave...'),
      closeSide, saveJ(), ...testJ(V1),
      ...tSend('Show me business partner 99999999', 'Now an unknown number, <b>99999999</b>...'),
      { at: lastA, n: () => `The read answered 404, so the Error 404 branch ran: <i>${esc(txt(lastA()))}</i> No "Request Failed".` }, stopT],
    5: [...deployS(V1)],
  };
  /* ===================== S2 · Sales order status ===================== */
  const S2A = 'S4H Sales Order'; const S2S = 'Sales order status';
  const SO_KEY = "GET /A_SalesOrder('{SalesOrder}')"; const N_SO = 'Get entity from A_SalesOrder by key';
  const V2 = [['S4H_SALES_ORDER', 'S4H_SALES_ORDER']];
  PR.SHOW['joule-s2'] = {
    pre: [S_ENV, S_PJ],
    intro: ['An action project on the destination S4H_SALES_ORDER: the read by key, tested and published.', 'A skill with the order number as input, the read by key, and an error output for unknown orders.',
      'The reply in the success branch: status, net value, requested delivery date, delivery and billing status. A test with 12345.', 'The error branch answers "not found"; a test with 99999.', `Release, and deploy to ${L.env}.`],
    0: [...newActProj('S4H_SALES_ORDER', S2A, 'Sales orders of the practice S/4HANA system', 'SAP Build lobby › Connectors › <b>Actions</b>: a new action project on the sales order API of the practice S/4HANA system.'),
      { at: `${D} .ac-addl`, n: 'The operations of the sales order API (the Method filter starts with GET).' },
      aaCk(SO_KEY, "<b>GET /A_SalesOrder('{SalesOrder}')</b>: one sales order by its number."), { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(new RegExp(N_SO), 'The read by key...'), acTab('Test', '...its <b>Test</b> tab.'), tIn('SalesOrder', '12345', 'SalesOrder <b>12345</b>.'),
      ...tRun(undefined, '<b>200: OK</b>: order 12345 of Acme Retail GmbH, 18,450 EUR, overall status <b>B</b> (partly processed).'),
      ...relPub('Sales', 'SAP S/4HANA Cloud'), { at: '#acVer', n: 'Published · 1.0.0: Joule skills can add its action now.' }],
    1: [...newSkill(S2S, 'Shows the status, net value, requested delivery date, delivery status and billing status of a sales order', [['SalesOrder', 'Sales order number', true]]),
      closeSide, ...callAct(plusEnd('The <b>+</b> between Trigger and End...'), N_SO, S2A, 'S4H_SALES_ORDER', 'Sales order API of the practice S/4HANA system'),
      sideTab('Input', '<b>Input</b>...'), ...inMap('SalesOrder', 'SalesOrder'),
      sideTab('Output', '<b>Output</b>: the fields of the order...'),
      { click: '#jsAddOut', n: '...and <b>Add Output</b>: an unknown number answers <b>404 Not Found</b>...', after: 500 },
      { click: { menu: 'Error 404' }, n: '...<b>Error 404</b>. The canvas splits into <b>Success 2XX</b> and <b>Error 404</b>, as in S1.', after: 800 }, closeSide, saveJ()],
    2: [{ go: jpArt(S2S), n: `The skill <b>${S2S}</b>.` }, { click: brPlus(0), n: 'The <b>+</b> in the <b>Success 2XX</b> branch...', after: 600 }, ...sendMsg(),
      ...txtMsg(['Sales order ', ['Skill Inputs', 'SalesOrder'], ': overall status ', [N_SO, 'OverallSDProcessStatus', '...<b>OverallSDProcessStatus</b> of the read...'], ', net value ',
        [N_SO, 'TotalNetAmount', '...<b>TotalNetAmount</b>...'], ' ', [N_SO, 'TransactionCurrency', '...<b>TransactionCurrency</b>...'], ', requested delivery date ', [N_SO, 'RequestedDeliveryDate', '...<b>RequestedDeliveryDate</b>...'],
        '. Delivery status ', [N_SO, 'OverallDeliveryStatus', '...<b>OverallDeliveryStatus</b>...'], ', billing status ', [N_SO, 'OverallBillingStatus', '...and <b>OverallBillingStatus</b>...'],
        ' (A = not yet processed, B = partly processed, C = completed).'], undefined, '...the Text, with the fields of the order in it...'),
      closeSide, saveJ(), ...testJ(V2), ...tSend("What's the status of sales order 12345?", 'Ask for sales order <b>12345</b>...'),
      { at: lastA, n: () => `Joule answers with your message: <i>${esc(txt(lastA()))}</i>` }, stopT],
    3: [{ go: jpArt(S2S), n: `The skill <b>${S2S}</b>.` }, { click: brPlus(1), n: 'The <b>+</b> in the <b>Error 404</b> branch...', after: 600 }, ...sendMsg(),
      ...txtMsg(['Sorry, sales order ', ['Skill Inputs', 'SalesOrder'], ' was not found. Please check the number and try again.'], undefined, '...a friendly Text with the number the user gave...'),
      closeSide, saveJ(), ...testJ(V2), ...tSend('What is the status of sales order 99999?', 'Now an order that does not exist, <b>99999</b>...'),
      { at: lastA, n: () => `The read answered 404, so the Error 404 branch ran: <i>${esc(txt(lastA()))}</i>` }, stopT],
    4: [...deployS(V2)],
  };

  /* ===================== S3 · Material stock availability ===================== */
  const S3A = 'S4H Material Stock'; const S3S = 'Material stock availability';
  const ST_LIST = 'GET /A_MatlStkInAcctMod'; const N_ST = 'Get entities from A_MatlStkInAcctMod'; const GS = 'Get stock';
  const V3 = [['S4H_MATERIAL_STOCK', 'S4H_MATERIAL_STOCK']];
  PR.SHOW['joule-s3'] = {
    pre: [S_ENV, S_PJ],
    intro: ['An action project on the destination S4H_MATERIAL_STOCK: the stock list, tested with a filter and published.', 'A skill with two inputs, material and plant, and a read whose $filter is built from both.',
      'A condition on the quantity, and the reply for stock above zero.', 'A test: M-1001 in plant 1010.', 'The reply for zero stock, and a test with M-2002.', `Release, and deploy to ${L.env}.`],
    0: [...newActProj('S4H_MATERIAL_STOCK', S3A, 'Material stock per plant of the practice S/4HANA system', 'SAP Build lobby › Connectors › <b>Actions</b>: a new action project on the material stock API.'),
      aaCk(ST_LIST, '<b>GET /A_MatlStkInAcctMod</b>: stock per material, plant and storage location, with the OData query options as inputs.'), { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(new RegExp(N_ST), 'The list read...'), acTab('Test', '...its <b>Test</b> tab.'),
      tIn('$filter', "Material eq 'M-1001' and Plant eq '1010'", "<b>$filter</b>: <b>Material eq 'M-1001' and Plant eq '1010'</b>."),
      ...tRun(undefined, '<b>200: OK</b>: one row, <b>340 PC</b> of M-1001 in plant 1010 (storage location 101A).'),
      ...relPub('Supply Chain', 'SAP S/4HANA Cloud'), { at: '#acVer', n: 'Published · 1.0.0.' }],
    1: [...newSkill(S3S, 'Shows how much stock of a material is available in a plant', [['Material', 'Material number', true], ['Plant', 'Plant', true]]),
      closeSide, ...callAct(plusEnd('The <b>+</b> between Trigger and End...'), N_ST, S3A, 'S4H_MATERIAL_STOCK', 'Material stock API of the practice S/4HANA system'),
      stepName(GS, `Step Name <b>${GS}</b>: a short name, because the values of this step are listed under it.`),
      sideTab('Input', '<b>Input</b>...'),
      ...fxJ(pf('$filter'), '...<b>$filter</b>: its icon...', '...<b>Apply a formula</b>: the filter needs both inputs inside quotes.'),
      jfType('=ConcatenateStrings(["Material eq ", ', 'ConcatenateStrings joins the parts, with a quote character as the separator...'),
      jfTok('Skill Inputs › Material', '...the skill input <b>Material</b>...'), jfType(', " and Plant eq ", ', undefined, true),
      jfTok('Skill Inputs › Plant', '...then <b>Plant</b>...'), jfType(', ""], "\'")', '...and close the formula.', true),
      ...jfDone(undefined, () => `<i>${esc(jfRes())}</i>: the filter you tested in part 1, now with the values from the chat.`), closeSide, saveJ()],
    2: [{ go: jpArt(S3S), n: `The skill <b>${S3S}</b>.` }, plusEnd(`The <b>+</b> after ${GS}...`), tileJ('Check Condition', '...<b>Check Condition</b>.'),
      stepName('Stock available?', 'Step Name <b>Stock available?</b>'), brName('In stock', 'The first branch: <b>In stock</b>.'),
      ...cond(`${GS} › MatlWrhsStkQtyInMatlBaseUnit`, 'is greater than', '0', `...<b>MatlWrhsStkQtyInMatlBaseUnit</b> of ${GS}, the quantity...`, '...<b>is greater than</b>...', '...<b>0</b>.'), closeSide,
      { at: '.pe-gw', n: 'Two paths: <b>In stock</b> when the quantity is above 0, <b>Default</b> otherwise (no stock, or no row at all).' },
      { click: brPlus(0), n: 'The <b>+</b> in the In stock branch...', after: 600 }, ...sendMsg(),
      ...txtMsg([[GS, 'MatlWrhsStkQtyInMatlBaseUnit', '...the quantity, <b>MatlWrhsStkQtyInMatlBaseUnit</b>...'], ' ', [GS, 'MaterialBaseUnit', '...the unit, <b>MaterialBaseUnit</b>...'], ' of ',
        ['Skill Inputs', 'Material'], ' available in plant ', ['Skill Inputs', 'Plant'], '.']), closeSide, saveJ()],
    3: [{ go: jpArt(S3S), n: `The skill <b>${S3S}</b>.` }, ...testJ(V3), ...tSend('How much of M-1001 is in plant 1010?', 'Ask for <b>M-1001</b> in plant <b>1010</b>...'),
      { at: lastA, n: () => `Joule took both inputs from the sentence, the filter found 340 PC, so In stock ran: <i>${esc(txt(lastA()))}</i>` }, stopT],
    4: [{ go: jpArt(S3S), n: `The skill <b>${S3S}</b>.` }, { click: brPlus(-1), n: 'The <b>+</b> in the <b>Default</b> branch...', after: 600 }, ...sendMsg(),
      ...txtMsg([['Skill Inputs', 'Material'], ' is currently out of stock in plant ', ['Skill Inputs', 'Plant'], '.']), closeSide, saveJ(),
      ...testJ(V3), ...tSend('How much of M-2002 is in plant 1010?', 'Now <b>M-2002</b> in plant <b>1010</b>...'),
      { at: lastA, n: () => `0 PC is not greater than 0, so Default ran: <i>${esc(txt(lastA()))}</i> (M-2002 has 25 PC in plant 1710, but you asked for 1010.)` }, stopT],
    5: [...deployS(V3)],
  };

  /* ===================== S4 · Create a purchase requisition ===================== */
  const S4A = 'S4H Purchase Requisition'; const S4S = 'Create purchase requisition';
  const PR_POST = 'POST /A_PurchaseRequisitionHeader'; const N_PR = 'Add new entity to A_PurchaseRequisitionHeader'; const CPR = 'Create PR';
  const V4 = [['S4H_PURCHASE_REQUISITION', 'S4H_PURCHASE_REQUISITION']];
  const lastPR = () => { const l = (S.build.s4 || {}).prs || []; return (l[l.length - 1] || {}).PurchaseRequisition || ''; };
  PR.SHOW['joule-s4'] = {
    pre: [S_ENV, S_PJ],
    intro: ['An action project on the destination S4H_PURCHASE_REQUISITION: the create operation (POST), tested and published.', 'A skill with four required inputs that creates the requisition and returns its number.',
      'A test from one sentence: the practice system really creates the requisition.', `Release, and deploy to ${L.env}.`],
    0: [...newActProj('S4H_PURCHASE_REQUISITION', S4A, 'Purchase requisitions of the practice S/4HANA system', 'SAP Build lobby › Connectors › <b>Actions</b>: a new action project on the purchase requisition API.'),
      { at: '#aaM', n: 'The <b>Method</b> filter shows only GET operations: clear it to see the create operation too.' }, aaAll,
      aaCk(PR_POST, '<b>POST /A_PurchaseRequisitionHeader</b>: creates a purchase requisition.'), { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(new RegExp(N_PR), 'The create action...'), acTab('Test', '...its <b>Test</b> tab: the body fields of the requisition.'),
      tBody('Material', 'M-2002', 'Material <b>M-2002</b>...'), tBody('RequestedQuantity', '5', '...RequestedQuantity <b>5</b>...'), tBody('Plant', '1010', '...Plant <b>1010</b>...'),
      tBody('DeliveryDate', '2027-01-15', '...and DeliveryDate <b>2027-01-15</b> (YYYY-MM-DD).'),
      ...tRun(undefined, () => `<b>201: Created</b>: purchase requisition <b>${lastPR()}</b>. A test of a write action really writes, also in SAP.`),
      ...relPub('Sourcing and Procurement', 'SAP S/4HANA Cloud'), { at: '#acVer', n: 'Published · 1.0.0.' }],
    1: [...newSkill(S4S, 'Creates a purchase requisition for a material, quantity, plant and delivery date', [['Material', 'Material number', true], ['Quantity', 'Quantity to order', true], ['Plant', 'Plant', true], ['DeliveryDate', 'Delivery date', true]],
      { applyN: '<b>Apply</b>. All four are required: a write needs every mandatory field, so Joule asks for whatever is missing.' }),
      closeSide, ...callAct(plusEnd('The <b>+</b> between Trigger and End...'), N_PR, S4A, 'S4H_PURCHASE_REQUISITION', 'Purchase requisition API of the practice S/4HANA system'),
      stepName(CPR, `Step Name <b>${CPR}</b>.`), sideTab('Input', '<b>Input</b>: the body fields...'),
      ...inMap('Material', 'Material', '...Material...', '...the skill input <b>Material</b>...'), ...inMap('RequestedQuantity', 'Quantity', '...RequestedQuantity...', '...<b>Quantity</b>...'),
      ...inMap('Plant', 'Plant', '...Plant...', '...<b>Plant</b>...'), ...inMap('DeliveryDate', 'DeliveryDate', '...and DeliveryDate...', '...<b>DeliveryDate</b>.'), closeSide,
      plusEnd(`The <b>+</b> after ${CPR}...`), ...sendMsg(),
      ...txtMsg(['Created purchase requisition ', [CPR, 'PurchaseRequisition', `...<b>PurchaseRequisition</b>, the new number from ${CPR}...`], ' for ', ['Skill Inputs', 'Quantity'], ' × ', ['Skill Inputs', 'Material'],
        ' in plant ', ['Skill Inputs', 'Plant'], ', needed by ', [CPR, 'DeliveryDate', '...and the <b>DeliveryDate</b> the system stored.'], '.']), closeSide, saveJ()],
    2: [{ go: jpArt(S4S), n: `The skill <b>${S4S}</b>.` }, ...testJ(V4),
      ...tSend('Create a PR for 50 units of M-2002 for plant 1010, needed next Friday.', 'The request of the challenge: <b>50 units of M-2002 for plant 1010, needed next Friday</b>...'),
      { at: lastA, n: () => `Joule filled all four inputs (next Friday became a date) and the requisition exists now: <i>${esc(txt(lastA()))}</i>` },
      { click: jtEv(new RegExp(CPR)), n: 'The timeline...', after: 700 }, { at: '.jt-det', n: '...the call: the four values in, <b>201 Created</b> and the new number out.' }, stopT],
    3: [...deployS(V4)],
  };

  /* ===================== S5 · Production order status ===================== */
  const S5A = 'S4H Production Order'; const S5S = 'Production order status';
  const PO_KEY = "GET /A_ProductionOrder_2('{ManufacturingOrder}')"; const N_PO = 'Get entity from A_ProductionOrder_2 by key'; const GPO = 'Get order';
  const V5 = [['S4H_PRODUCTION_ORDER', 'S4H_PRODUCTION_ORDER']];
  PR.SHOW['joule-s5'] = {
    pre: [S_ENV, S_PJ],
    intro: ['An action project on the destination S4H_PRODUCTION_ORDER: the read by key, tested and published.', 'A skill with the order number as input and the read by key.',
      'A condition that turns the release flag into words, two replies, and tests with 60001234 and 60001235.', `Release, and deploy to ${L.env}.`],
    0: [...newActProj('S4H_PRODUCTION_ORDER', S5A, 'Production orders of the practice S/4HANA system', 'SAP Build lobby › Connectors › <b>Actions</b>: a new action project on the production order API.'),
      aaCk(PO_KEY, "<b>GET /A_ProductionOrder_2('{ManufacturingOrder}')</b>: one production order by its number."), { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(new RegExp(N_PO), 'The read by key...'), acTab('Test', '...its <b>Test</b> tab.'), tIn('ManufacturingOrder', '60001234', 'ManufacturingOrder <b>60001234</b>.'),
      ...tRun(undefined, '<b>200: OK</b>: released (OrderIsReleased true), 320 of 500 PC confirmed, planned from 2026-12-08 to 2026-12-18.'),
      ...relPub('Manufacturing', 'SAP S/4HANA Cloud'), { at: '#acVer', n: 'Published · 1.0.0.' }],
    1: [...newSkill(S5S, 'Shows the progress of a production order: release status, planned dates and confirmed quantity', [['ProductionOrder', 'Production order number', true]]),
      closeSide, ...callAct(plusEnd('The <b>+</b> between Trigger and End...'), N_PO, S5A, 'S4H_PRODUCTION_ORDER', 'Production order API of the practice S/4HANA system'),
      stepName(GPO, `Step Name <b>${GPO}</b>.`), sideTab('Input', '<b>Input</b>...'), ...inMap('ManufacturingOrder', 'ProductionOrder'), closeSide, saveJ()],
    2: [{ go: jpArt(S5S), n: `The skill <b>${S5S}</b>.` }, plusEnd(`The <b>+</b> after ${GPO}...`), tileJ('Check Condition', '...<b>Check Condition</b>: OrderIsReleased is true or false, and the user wants words.'),
      stepName('Released?', 'Step Name <b>Released?</b>'), brName('Released', 'The first branch: <b>Released</b>.'),
      ...cond(`${GPO} › OrderIsReleased`, 'is equal to', 'true', `...<b>OrderIsReleased</b> of ${GPO}...`, '...<b>is equal to</b>...', '...<b>true</b>.'), closeSide,
      { click: brPlus(0), n: 'The <b>+</b> in the Released branch...', after: 600 }, ...sendMsg(),
      ...txtMsg(['Production order ', ['Skill Inputs', 'ProductionOrder'], ' is released: ', [GPO, 'MfgOrderConfirmedYieldQty', '...the confirmed quantity, <b>MfgOrderConfirmedYieldQty</b>...'], ' of ',
        [GPO, 'MfgOrderPlannedTotalQty', '...the planned quantity, <b>MfgOrderPlannedTotalQty</b>...'], ' ', [GPO, 'ProductionUnit', '...<b>ProductionUnit</b>...'], ' confirmed, planned from ',
        [GPO, 'MfgOrderPlannedStartDate', '...the planned start...'], ' to ', [GPO, 'MfgOrderPlannedEndDate', '...and end date.'], '.']), closeSide,
      { click: brPlus(-1), n: 'The <b>+</b> in the Default branch...', after: 600 }, ...sendMsg(),
      ...txtMsg(['Production order ', ['Skill Inputs', 'ProductionOrder'], ' is not released yet. It is planned for ', [GPO, 'MfgOrderPlannedTotalQty', '...the planned quantity...'], ' ',
        [GPO, 'ProductionUnit', '...the unit...'], ' from ', [GPO, 'MfgOrderPlannedStartDate', '...start...'], ' to ', [GPO, 'MfgOrderPlannedEndDate', '...and end.'], '.'], undefined, '...a Text for orders that are not released...'),
      closeSide, saveJ(), ...testJ(V5), ...tSend("What's the progress on production order 60001234?", 'Ask about production order <b>60001234</b>...'),
      { at: lastA, n: () => `Released, so the first branch ran: <i>${esc(txt(lastA()))}</i>` },
      ...tSend('And production order 60001235?', 'And <b>60001235</b>...'), { at: lastA, n: () => `Not released: <i>${esc(txt(lastA()))}</i>` }, stopT],
    3: [...deployS(V5)],
  };

  /* ===================== S6 · Time-off balance from SuccessFactors ===================== */
  const S6A = 'SFSF Time Off'; const S6S = 'Vacation balance';
  const TO_LIST = 'GET /EmpTimeAccountBalance'; const N_TO = 'Get entities from EmpTimeAccountBalance'; const GB = 'Get balance';
  const V6 = [['SFSF_TIME_OFF', 'SFSF_TIME_OFF']];
  PR.SHOW['joule-s6'] = {
    pre: [S_ENV, S_PJ],
    intro: ['An action project on SAP SuccessFactors (destination SFSF_TIME_OFF): the time account balances, tested and published.', 'A skill without inputs: its filter takes the signed-in user from the skill metadata.',
      'The reply, and a test: how many vacation days do I have left?', `Release, and deploy to ${L.env}.`],
    0: [...newActProj('SFSF_TIME_OFF', S6A, 'Time account balances of the practice SAP SuccessFactors system', 'SAP Build lobby › Connectors › <b>Actions</b>: this time an action project on <b>SAP SuccessFactors</b>, not S/4HANA.'),
      aaCk(TO_LIST, '<b>GET /EmpTimeAccountBalance</b>: time account balances of employees, with the OData query options.'), { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(new RegExp(N_TO), 'The list read...'), acTab('Test', '...its <b>Test</b> tab.'),
      tIn('$filter', () => `userId eq '${(S.me || {}).email || 'learner@example.com'}' and timeAccountType eq 'VACATION'`, () => `<b>$filter</b>: your user in the practice system, <b>${esc((S.me || {}).email || '')}</b>, and the account type VACATION.`),
      ...tRun(undefined, '<b>200: OK</b>: your vacation account, balance <b>17.5</b> DAYS.'),
      ...relPub('Human Resources', 'SAP SuccessFactors'), { at: '#acVer', n: 'Published · 1.0.0.' }],
    1: [...newSkill(S6S, 'Tells the signed-in user how many vacation days they have left, from SAP SuccessFactors', []),
      { at: '.js-trig', n: 'No skill inputs: "my balance" means the user who asks, and Joule knows who that is.' },
      closeSide, ...callAct(plusEnd('The <b>+</b> between Trigger and End...'), N_TO, S6A, 'SFSF_TIME_OFF', 'Time off API of the practice SuccessFactors system'),
      stepName(GB, `Step Name <b>${GB}</b>.`), sideTab('Input', '<b>Input</b>...'),
      ...fxJ(pf('$filter'), '...<b>$filter</b>: its icon...', '...<b>Apply a formula</b>.'),
      jfType('=ConcatenateStrings(["userId eq ", ', 'The same pattern as in S3: parts joined with a quote character...'),
      jfTok("Skill Metadata › User's unique ID", "...under <b>Skill Metadata</b>, <b>User's unique ID</b>: the user who talks to Joule..."),
      jfType(', " and timeAccountType eq ", "VACATION", ""], "\'")', '...and the account type VACATION.', true),
      ...jfDone(undefined, () => `<i>${esc(jfRes())}</i>`), closeSide, saveJ()],
    2: [{ go: jpArt(S6S), n: `The skill <b>${S6S}</b>.` }, plusEnd(`The <b>+</b> after ${GB}...`), ...sendMsg(),
      ...txtMsg(['You have ', [GB, 'balance', '...<b>balance</b>...'], ' days of vacation left (balance as of ', [GB, 'asOfAccountingPeriodEnd', '...and <b>asOfAccountingPeriodEnd</b>.'], ').']), closeSide, saveJ(),
      ...testJ(V6), ...tSend('How many vacation days do I have left?', 'Ask: <b>How many vacation days do I have left?</b>'),
      { at: lastA, n: () => `The filter used your own user, so SuccessFactors returned your account: <i>${esc(txt(lastA()))}</i>` }, stopT],
    3: [...deployS(V6)],
  };

  /* ===================== S7 · Overdue payables with an alert ===================== */
  const S7A = 'S4H AP Open Items'; const S7S = 'Overdue payables';
  const AP_LIST = 'GET /A_OperationalAcctgDocItemCube'; const N_AP = 'Get entities from A_OperationalAcctgDocItemCube'; const GOI = 'Get overdue items';
  const V7 = [['S4H_AP_OPEN_ITEMS', 'S4H_AP_OPEN_ITEMS']];
  const AP_SEL = 'Supplier,SupplierName,AmountInCompanyCodeCurrency,NetDueArrearsDays';
  PR.SHOW['joule-s7'] = {
    pre: [S_ENV, S_PJ],
    intro: ['An action project on the AP open items cube (destination S4H_AP_OPEN_ITEMS), tested with a filter and $select, and published.',
      'A skill with supplier and threshold inputs, two variables, the read, and conditions that compare the overdue total with the limit.', 'The warning, and a test with supplier 17300001.',
      'The normal summary, and tests with 17300002 and with your own threshold.', `Release, and deploy to ${L.env}.`],
    0: [...newActProj('S4H_AP_OPEN_ITEMS', S7A, 'Accounts payable open items of the practice S/4HANA system', 'SAP Build lobby › Connectors › <b>Actions</b>: a new action project on the operational journal entry items, an analytical cube.'),
      aaCk(AP_LIST, '<b>GET /A_OperationalAcctgDocItemCube</b>: open items, with the OData query options.'), { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(new RegExp(N_AP), 'The list read...'), acTab('Test', '...its <b>Test</b> tab.'),
      tIn('$filter', "Supplier eq '17300001' and NetDueArrearsDays gt 0", "<b>$filter</b>: supplier 17300001, only items past their due date..."),
      tIn('$select', AP_SEL, '...and <b>$select</b>: the cube adds up the amount over the fields you select.'),
      ...tRun(undefined, '<b>200: OK</b>: one row. The cube added up the three overdue items of Nordic Steel AB: <b>14,250 EUR</b>, the oldest 47 days past due.'),
      ...relPub('Finance', 'SAP S/4HANA Cloud'), { at: '#acVer', n: 'Published · 1.0.0.' }],
    1: [...newSkill(S7S, 'Checks the overdue invoices of a supplier and warns when the overdue total is above a threshold', [['Supplier', 'Supplier number', true], ['Threshold', 'Alert threshold amount', false]],
      { applyN: '<b>Apply</b>. Threshold stays optional: without it the skill uses 10,000.', vars: [['Limit', 'Number', '10000', '...Initial Value <b>10000</b>: the default threshold.'], ['OverLimit', 'Boolean', '', '...Type <b>Boolean</b>: true when the total is above the limit.']] }),
      closeSide, ...callAct(plusEnd('The <b>+</b> between Trigger and End...'), N_AP, S7A, 'S4H_AP_OPEN_ITEMS', 'AP open items API of the practice S/4HANA system'),
      stepName(GOI, `Step Name <b>${GOI}</b>.`), sideTab('Input', '<b>Input</b>...'),
      ...fxJ(pf('$filter'), '...<b>$filter</b>: its icon...', '...<b>Apply a formula</b>.'),
      jfType('=ConcatenateStrings(["Supplier eq ", ', 'The supplier inside quotes...'), jfTok('Skill Inputs › Supplier', '...the skill input <b>Supplier</b>...'),
      jfType(', " and NetDueArrearsDays gt 0"], "\'")', '...and only overdue items.', true), ...jfDone(undefined, () => `<i>${esc(jfRes())}</i>`),
      { type: pf('$select'), v: AP_SEL, n: '<b>$select</b>, typed: the cube returns one row with the overdue total.' }, closeSide,
      plusEnd(`The <b>+</b> after ${GOI}...`), tileJ('Check Condition', '...<b>Check Condition</b>: did the user give a threshold?'),
      stepName('Own threshold?', 'Step Name <b>Own threshold?</b>'), brName('Threshold given', 'Branch <b>Threshold given</b>...'),
      ...cond('Skill Inputs › Threshold', 'is not empty', null, '...the skill input <b>Threshold</b>...', '...<b>is not empty</b>.'), closeSide,
      { click: brPlus(0), n: 'The <b>+</b> in Threshold given...', after: 600 }, tileJ('Set Variables', '...<b>Set Variables</b>...'),
      ...setRow('Limit', undefined, '...the variable <b>Limit</b>...'), ...bindJ(SET0, 'Skill Inputs', 'Threshold', '...its value: the icon...', '...the skill input <b>Threshold</b>. Without a threshold Limit keeps 10000.'), closeSide,
      plusEnd('The <b>+</b> after the condition...'), tileJ('Set Variables', '...<b>Set Variables</b> again...'), stepName('Compare with the limit', 'Step Name <b>Compare with the limit</b>.'),
      ...setRow('OverLimit', undefined, '...the variable <b>OverLimit</b>...'), ...fxJ(SET0, '...its value...', '...<b>Apply a formula</b>.'),
      jfType('=IsGreaterThan(', '<b>IsGreaterThan</b>, a number function...'), jfTok(`${GOI} › AmountInCompanyCodeCurrency`, '...the overdue total, <b>AmountInCompanyCodeCurrency</b>...'), jfType(', ', undefined, true),
      jfTok('Skill Variables › Limit', '...and the variable <b>Limit</b>...'), jfType(')', '...close it.', true), ...jfDone(undefined, 'In the check the sample values are empty; at run time it is true or false.'), closeSide,
      plusEnd('The <b>+</b> at the end...'), tileJ('Check Condition', '...<b>Check Condition</b>...'), stepName('Over the limit?', 'Step Name <b>Over the limit?</b>'), brName('Over the limit', 'Branch <b>Over the limit</b>...'),
      ...cond('Skill Variables › OverLimit', 'is equal to', 'true', '...the variable <b>OverLimit</b>...', '...<b>is equal to</b>...', '...<b>true</b>.'), closeSide, saveJ()],
    2: [{ go: jpArt(S7S), n: `The skill <b>${S7S}</b>.` }, { click: brPlus(2), n: 'The <b>+</b> in the <b>Over the limit</b> branch...', after: 600 }, ...sendMsg(),
      ...txtMsg(['⚠ Alert: the overdue invoices of ', [GOI, 'SupplierName', '...<b>SupplierName</b>...'], ' (', ['Skill Inputs', 'Supplier'], ') total ', [GOI, 'AmountInCompanyCodeCurrency', '...the total...'], ' ',
        [GOI, 'CompanyCodeCurrency', '...the currency...'], ', above your limit of ', ['Skill Variables', 'Limit', '...the variable <b>Limit</b>...'], '. The oldest item is ',
        [GOI, 'NetDueArrearsDays', '...and <b>NetDueArrearsDays</b>, the age of the oldest item...'], ' days past due.'], undefined, '...the warning...'), closeSide, saveJ(),
      ...testJ(V7), ...tSend('Any overdue invoices for supplier 17300001?', 'Ask about supplier <b>17300001</b>...'),
      { at: lastA, n: () => `14,250 is above 10,000, so OverLimit is true: <i>${esc(txt(lastA()))}</i>` }, stopT],
    3: [{ go: jpArt(S7S), n: `The skill <b>${S7S}</b>.` }, { click: brPlus(-1), n: 'The <b>+</b> in the last <b>Default</b> branch...', after: 600 }, ...sendMsg(),
      ...txtMsg([[GOI, 'SupplierName', '...<b>SupplierName</b>...'], ' (', ['Skill Inputs', 'Supplier'], ') has ', [GOI, 'AmountInCompanyCodeCurrency', '...the total...'], ' ', [GOI, 'CompanyCodeCurrency', '...the currency...'],
        ' in overdue invoices, within your limit of ', ['Skill Variables', 'Limit', '...and <b>Limit</b>.'], '. The oldest item is ', [GOI, 'NetDueArrearsDays', '...the age...'], ' days past due.'], undefined, '...a calm summary...'), closeSide, saveJ(),
      ...testJ(V7), ...tSend('Any overdue invoices for supplier 17300002?', 'Supplier <b>17300002</b>...'),
      { at: lastA, n: () => `2,300 is within 10,000: <i>${esc(txt(lastA()))}</i>` },
      ...tSend('Check the overdue invoices of supplier 17300003 with a threshold of 5000', 'Now with your own threshold: supplier <b>17300003</b>, threshold <b>5000</b>...'),
      { at: lastA, n: () => `The Threshold input set Limit to 5000, and 8,900 is above it: <i>${esc(txt(lastA()))}</i>` }, stopT],
    4: [...deployS(V7)],
  };

  /* ===================== S8 · Badge request through a process ===================== */
  const S8P = 'BuildingBadgeRequests'; const S8PP = 'RequestBuildingBadge'; const S8S = 'Request building badge';
  const lobbyRow = name => [...document.querySelectorAll('.sb-row')].find(r => ((r.querySelector('.sb-pname') || {}).textContent || '').trim() === name);
  PR.SHOW['joule-s8'] = {
    pre: [S_ENV, S_PJ],
    intro: [`A small process, ${S8PP}, that mails the badge request to facilities: released, deployed and published to the library. Then the skill ${S8S}, which starts it with Run Process.`,
      'A test: Joule starts the process and confirms; Monitoring shows the instance.', `Release, and deploy to ${L.env}.`],
    0: [{ go: '#/build/lobby', n: 'First the process the skill starts. The SAP Build lobby...' }, { click: '#sbCreate', n: '...<b>Create</b>...', after: 900 },
      { click: '[data-k="obj:Automated Process"]', n: '...<b>Automated Process</b>...', after: 400 }, { click: '#cpNext', n: 'Next.', after: 500 },
      { click: '[data-k="type:Process"]', n: '...<b>Process</b>...', after: 400 }, { click: '#cpNext', n: 'Next.', after: 500 },
      { type: '#cpName', v: S8P, n: `Project Name <b>${S8P}</b>...` }, { type: '#cpDesc', v: 'Building badge requests for employees', n: '...and a description.' },
      { click: '#cpNext', n: '<b>Review</b>...', after: 500 }, { click: '#cpNext', n: '...<b>Create</b>.', after: 1500 },
      { go: PPH(S8P), n: `The project <b>${S8P}</b>.` },
      { click: () => [...document.querySelectorAll('.pa-arow ui5-link')].find(l => [S8P, S8PP].includes(l.textContent.trim())), n: 'Its process (MyBTP named it like the project): open it.', after: 900 },
      sideTab('General', 'The <b>Process Details</b>...'), { type: '#pdName', v: S8PP, n: `...Name <b>${S8PP}</b>...` },
      { type: '.pe-side ui5-textarea', v: 'Sends the badge request of an employee to facilities', n: '...and a description.' },
      sideTab('Variables', '<b>Variables</b>...'), { click: '#cfg_inputs', n: '...<b>Configure</b> beside Process Inputs.', after: 700 },
      { click: '#vAdd', n: '<b>Add Input</b>...', after: 400 }, { type: `${D} .vName[data-i="0"]`, v: 'EmployeeID', n: 'Name <b>EmployeeID</b>...' },
      { type: `${D} .vDesc[data-i="0"]`, v: 'Employee ID', n: '...description <i>Employee ID</i>...' }, { click: `${D} .vReq[data-i="0"]`, n: '...<b>Required</b>.', after: 300 },
      { click: '#vApply', n: '<b>Apply</b>: Joule fills this input when it starts the process.', after: 700 }, closeSide,
      { click: '.pe-plus[data-drop="main:0"] .pe-plusb', n: 'The <b>+</b> before End...', after: 600 }, tileJ('Email', '...<b>Email</b>.'),
      { type: '#mlTo', v: 'facilities@example.com', n: 'To: the facilities team, <b>facilities@example.com</b>...' }, { type: '#mlSubj', v: 'Building badge request', n: '...Subject <b>Building badge request</b>.' },
      { click: '#mlBody', n: '<b>Open Mail Body Editor</b>.', after: 900 },
      mbType('Hello facilities team, please issue a building badge for employee '), mbChip('EmployeeID', 'Type the text and choose <b>EmployeeID</b> in the tree where the number belongs...'),
      mbType('. Thank you.'), { at: '#mbBody', n: 'The mail text, with the employee ID as a chip.' }, ok('Apply', '<b>Apply</b>.', 800), closeSide, saveJ(),
      { go: PPH(S8P), n: `The project <b>${S8P}</b>.` }, { click: '#paRelease', n: '<b>Release</b>...', after: 700 }, ok('Release', '...version <b>1.0.0</b>.', 1300), ...deployJ0(),
      { go: '#/build/lobby', n: 'Only processes in the library appear in Joule Studio: the lobby...' },
      { click: () => { const r = lobbyRow(S8P); return r && [...r.querySelectorAll('ui5-link')].find(l => /Available/.test(l.textContent)); }, n: `...the versions of <b>${S8P}</b>...`, after: 800 },
      { click: () => { const r = [...document.querySelectorAll('.sb-vrow')].find(x => !x.classList.contains('h') && /Deployed/.test(x.textContent)); return r && r.querySelector('ui5-button[tooltip="More options"]'); }, n: 'The <b>…</b> of 1.0.0, Deployed...', after: 500 },
      { click: { menu: 'Publish to Library' }, n: '...<b>Publish to Library</b>...', after: 700 }, ok('Publish', '...<b>Publish</b>.', 900),
      ...newSkill(S8S, 'Requests a building badge for an employee: starts the badge request process and confirms the submission', [['EmployeeID', 'Employee ID', true]]),
      closeSide, plusEnd('The <b>+</b> between Trigger and End...'), tileJ('Run Process', '...<b>Run Process</b> instead of Call Action...'),
      { click: '#jsBrowseP', n: '...<b>Browse All Processes</b>...', after: 800 },
      { click: () => { const r = [...document.querySelectorAll(`${D} .js-pli`)].find(e => e.textContent.includes(S8PP) && e.textContent.includes('Project: ' + S8P)); return r && r.querySelector('.plAdd'); }, n: `...<b>${S8PP}</b>: <b>Add</b>.`, after: 1000 },
      { at: () => [...document.querySelectorAll('.pe-side .js-sw ui5-switch')].filter(vis)[0], n: '<b>Wait for Output Result</b> stays off: the skill starts the process and goes on. The process mails facilities on its own.' },
      sideTab('Input', '<b>Input</b>: the process input...'), ...bindJ(pf('EmployeeID'), 'Skill Inputs', 'EmployeeID', '...EmployeeID: its icon...', '...the skill input <b>EmployeeID</b>.'), closeSide,
      plusEnd('The <b>+</b> after the process...'), ...sendMsg(),
      ...txtMsg(['Your badge request for employee ', ['Skill Inputs', 'EmployeeID'], ' was submitted. Facilities will issue the building badge.'], undefined, '...a confirmation: the process runs on, so the skill confirms the submission, not the badge.'),
      closeSide, saveJ()],
    1: [{ go: jpArt(S8S), n: `The skill <b>${S8S}</b>.` }, ...testJ([]),
      ...tSend('Request a building badge for employee 00204588.', 'The request of the challenge: <b>a building badge for employee 00204588</b>...'),
      { at: lastA, n: () => `Joule started the process and confirmed: <i>${esc(txt(lastA()))}</i>` }, stopT,
      { go: '#/build/monitoring/instances?status=Running,Completed', n: 'SAP Build › Monitoring › <b>Process and Workflow Instances</b>...' },
      { click: () => [...document.querySelectorAll('ui5-table-row')].find(r => r.textContent.includes(S8PP)), n: `...the new instance of <b>${S8PP}</b>...`, after: 900 },
      { at: '.mon-tl', n: '...started by Joule, the mail to facilities@example.com, completed. The Context tab shows EmployeeID 00204588.' }],
    2: [...releaseJ(JP), ...deployJ0()],
  };

  /* ===================== S9 · Maintenance order stock check (composed) ===================== */
  const S9A = 'S4H Maintenance Order'; const S9S = 'Maintenance order readiness';
  const MO_COMP = "GET /MaintenanceOrder('{MaintenanceOrder}')/to_MaintenanceOrderComponent"; const N_MOC = 'Get entities from related to_MaintenanceOrderComponent';
  const GC = 'Get components'; const CS = 'Check stock';
  const V9 = [['S4H_MAINTENANCE_ORDER', 'S4H_MAINTENANCE_ORDER'], ['S4H_MATERIAL_STOCK', 'S4H_MATERIAL_STOCK']];
  PR.SHOW['joule-s9'] = {
    pre: [S_ENV, S_PJ, ['joule-s3', [0, 1, 2, 4]]],
    intro: ['An action project on the destination S4H_MAINTENANCE_ORDER: the components of an order, tested and published.',
      `An output for your S3 skill, then the skill ${S9S}: it reads the component and launches S3 for its material and plant.`, 'A comparison of stock and need, the "blocked" reply, and a test with 4000123.',
      'The "ready" reply, and a test with 4000125.', `Release, and deploy to ${L.env}.`],
    0: [...newActProj('S4H_MAINTENANCE_ORDER', S9A, 'Maintenance orders of the practice S/4HANA system', 'SAP Build lobby › Connectors › <b>Actions</b>: a new action project on the maintenance order API.'),
      aaCk(MO_COMP, '<b>to_MaintenanceOrderComponent</b>: the components an order needs.'), { click: '#aaAdd', n: '<b>Add</b>.', after: 900 },
      acLi(new RegExp(N_MOC), 'The components read...'), acTab('Test', '...its <b>Test</b> tab.'), tIn('MaintenanceOrder', '4000123', 'MaintenanceOrder <b>4000123</b>.'),
      ...tRun(undefined, '<b>200: OK</b>: one component, <b>20 EA of M-4004</b> from plant 1010.'),
      ...relPub('Asset Management', 'SAP S/4HANA Cloud'), { at: '#acVer', n: 'Published · 1.0.0.' }],
    1: [{ go: jpArt(S3S), n: `First your S3 skill, <b>${S3S}</b>: S9 needs the quantity back from it.` },
      { click: '.js-trig', n: 'The <b>Trigger</b>...', after: 700 }, sideTab('Parameters', '...<b>Parameters</b>...'),
      { click: '#jsCfg_outs', n: '...<b>Configure</b> beside Skill Outputs: what S3 gives back to a skill that launches it.', after: 700 },
      ...pRow(0, 'AvailableQuantity', 'Available quantity in the plant', '<b>Add Output</b>...'), { pick: `${D} .pType[data-i="0"]`, v: 'Number', n: '...Type <b>Number</b>.' },
      { click: '#jpApply', n: '<b>Apply</b>.', after: 700 }, closeSide, { click: '.js-end', n: 'The <b>End</b>: the output gets its value...', after: 700 },
      ...bindJ(pf('AvailableQuantity'), GS, 'MatlWrhsStkQtyInMatlBaseUnit', '...AvailableQuantity: its icon...', `...<b>MatlWrhsStkQtyInMatlBaseUnit</b> of ${GS}.`), closeSide, saveJ(),
      ...newSkill(S9S, 'Checks whether a maintenance order can be executed: reads its component and checks the stock of its material', [['MaintenanceOrder', 'Maintenance order number', true]],
        { vars: [['Short', 'Boolean', '', '...Type <b>Boolean</b>: true when the stock is below the need.']] }),
      closeSide, ...callAct(plusEnd('The <b>+</b> between Trigger and End...'), N_MOC, S9A, 'S4H_MAINTENANCE_ORDER', 'Maintenance order API of the practice S/4HANA system'),
      stepName(GC, `Step Name <b>${GC}</b>.`), sideTab('Input', '<b>Input</b>...'), ...inMap('MaintenanceOrder', 'MaintenanceOrder'), closeSide,
      plusEnd(`The <b>+</b> after ${GC}...`), tileJ('Launch Joule Skill', '...<b>Launch Joule Skill</b>: reuse a skill of this project...'),
      { click: `.pe-opt[data-opt="${S3S}"]`, n: `...your S3 skill, <b>${S3S}</b>.`, after: 900 }, stepName(CS, `Step Name <b>${CS}</b>.`),
      sideTab('Input', '<b>Input</b>: the inputs of S3...'),
      ...bindJ(pf('Material'), GC, 'Material', '...Material...', `...<b>Material</b> of the component (${GC})...`), ...bindJ(pf('Plant'), GC, 'Plant', '...Plant...', '...and its <b>Plant</b>.'),
      sideTab('Output', '<b>Output</b>: <b>AvailableQuantity</b>, the output you just gave S3.'), closeSide, saveJ()],
    2: [{ go: jpArt(S9S), n: `The skill <b>${S9S}</b>.` }, plusEnd(`The <b>+</b> after ${CS}...`), tileJ('Set Variables', '...<b>Set Variables</b>...'), stepName('Compare stock and need', 'Step Name <b>Compare stock and need</b>.'),
      ...setRow('Short', undefined, '...the variable <b>Short</b>...'), ...fxJ(SET0, '...its value...', '...<b>Apply a formula</b>.'),
      jfType('=IsSmallerThan(', '<b>IsSmallerThan</b>...'), jfTok(`${CS} › AvailableQuantity`, `...the stock from S3, <b>AvailableQuantity</b> of ${CS}...`), jfType(', ', undefined, true),
      jfTok(`${GC} › RequirementQuantityInBaseUnit`, '...and the need, <b>RequirementQuantityInBaseUnit</b>...'), jfType(')', '...close it.', true), ...jfDone(), closeSide,
      plusEnd('The <b>+</b> at the end...'), tileJ('Check Condition', '...<b>Check Condition</b>...'), stepName('Blocked?', 'Step Name <b>Blocked?</b>'), brName('Blocked', 'Branch <b>Blocked</b>...'),
      ...cond('Skill Variables › Short', 'is equal to', 'true', '...the variable <b>Short</b>...', '...<b>is equal to</b>...', '...<b>true</b>.'), closeSide,
      { click: brPlus(0), n: 'The <b>+</b> in the Blocked branch...', after: 600 }, ...sendMsg(),
      ...txtMsg(['Order ', ['Skill Inputs', 'MaintenanceOrder'], ' is blocked: short on ', [GC, 'Material', '...the <b>Material</b>...'], ' (', [GC, 'RequirementQuantityInBaseUnit', '...the need...'], ' ', [GC, 'BaseUnit', '...the unit...'],
        ' needed, ', [CS, 'AvailableQuantity', '...and the stock from S3.'], ' available).'], undefined, '..."blocked by X", with the numbers...'), closeSide, saveJ(),
      ...testJ(V9), ...tSend('Can we execute maintenance order 4000123?', 'Ask about maintenance order <b>4000123</b>...'),
      { at: lastA, n: () => `S3 ran inside S9 and sent its own line first; then S9 compared 12 with 20: <i>${esc(txt(lastA()))}</i>` },
      { click: jtEv(new RegExp(CS)), n: 'The timeline: <b>Check stock</b> launched S3...', after: 700 }, { at: '.jt-det', n: '...with M-4004 and 1010 as inputs, and AvailableQuantity 12 as output.' }, stopT],
    3: [{ go: jpArt(S9S), n: `The skill <b>${S9S}</b>.` }, { click: brPlus(-1), n: 'The <b>+</b> in the Default branch...', after: 600 }, ...sendMsg(),
      ...txtMsg(['Order ', ['Skill Inputs', 'MaintenanceOrder'], ' is ready: ', [GC, 'RequirementQuantityInBaseUnit', '...the need...'], ' ', [GC, 'BaseUnit', '...the unit...'], ' of ', [GC, 'Material', '...the material...'], ' needed, ',
        [CS, 'AvailableQuantity', '...and the stock.'], ' in stock.'], undefined, '..."ready"...'), closeSide, saveJ(),
      ...testJ(V9), ...tSend('Can we execute maintenance order 4000125?', 'Now <b>4000125</b>...'),
      { at: lastA, n: () => `10 PC needed, 340 in stock: <i>${esc(txt(lastA()))}</i>` }, stopT],
    4: [...deployS(V9)],
  };

  /* ===================== S10 · Policy Q&A with document grounding ===================== */
  const S10D = 'hr-policies'; const S10A = 'Policy Q&A'; const S10T = 'Company Policies';
  const dg10 = () => ((S.build || {}).docAnalyses || []).find(d => d.name === S10D);
  const ctRow10 = () => [...document.querySelectorAll('ui5-table-row')].find(r => vis(r) && r.textContent.includes(S10D));
  PR.SHOW['joule-s10'] = {
    pre: [S_ENV, S_PJ],
    intro: ['A document analysis in Control Tower: AI Core indexes the policy documents behind POLICY_DOCS_S3.', `An agent, ${S10A}, whose only tool is a Documents tool on that analysis.`,
      'A test: the mileage rate, quoted from the travel policy.', 'A question the policies do not cover: "not covered".', `Release, and deploy to ${L.env}.`],
    0: [{ go: CT('document-grounding'), n: 'SAP Build › Control Tower › <b>Document Grounding</b>. carrier-rates belongs to the CodeJam; the policies need their own document analysis.' },
      { click: { btn: 'Add' }, n: '<b>Add</b>...', after: 800 },
      f('name', S10D, `...Name <b>${S10D}</b>...`), { type: `${D} [name="desc"]`, v: 'Company policies: leave, travel and expenses, code of conduct', n: '...and a description.' },
      { at: `${D} [name="type"]`, n: '<b>Simple</b>: AI Core gets the resource group and the pipeline by itself.' }, ok('Next', 'Next.', 600),
      { pick: `${D} [name="ai"]`, v: 'AICORE_DOC_GROUNDING', n: 'AI Core Destination <b>AICORE_DOC_GROUNDING</b>...' }, ok('Next', '...Next.', 600),
      { pick: `${D} [name="os"]`, v: 'POLICY_DOCS_S3', n: '...Object Store Destination <b>POLICY_DOCS_S3</b>, the bucket with the policies, for all environments...' }, ok('Next', '...Next...', 600), ok('Add', '...review, and <b>Add</b>.', 1000),
      { at: ctRow10, n: '<b>Pending</b>: AI Core reads and indexes the documents.' },
      { until: () => { const d = dg10(); return !!d && /Completed|Error/.test(d.status); } }, { pause: 900 },
      { click: () => { const r = ctRow10(); return r && r.querySelector('.ostatus'); }, n: '<b>Completed</b>. Click the status...', after: 700 },
      { at: 'ui5-popover[open]', n: '...for the details: three documents indexed, the leave policy, the travel policy and the code of conduct.' },
      { js: async () => { document.querySelectorAll('ui5-popover[open]').forEach(x => { x.open = false; }); await w8(300); } }],
    1: [...onlyIf(() => !agentOn(), [{ go: CT('ai-agent-builder-activation'), n: 'Agents need the <b>AI agent builder</b>: Control Tower › AI Agent Builder Activation...' },
        { click: '.ct-sw ui5-switch', n: '...switch it on...', after: 600 }, { click: '#tAcc', n: '...accept the terms...', after: 300 }, { click: '#tOk', n: '...<b>Accept</b>.', after: 800 }]),
      { go: PJH(JP), n: `The project <b>${JP}</b>. In Joule Studio, classic edition, grounded documents are a tool of an agent, so this one is a small agent.` },
      ...newJArt('Joule Agent', S10A, 'Answers questions about the company policies on leave, travel and expenses, and the code of conduct, from the policy documents', '...a description: Joule reads it to decide when the agent fits a question.'),
      { type: '#ja_expertise', v: 'Knows the company policies on leave, travel and expenses, and the code of conduct.', n: '<b>Expertise</b>...' },
      { type: '#ja_instructions', v: 'Answer briefly and only from the policy documents. Quote the relevant line and name the document. If the documents do not cover a question, say that it is not covered in the policy; never guess.', n: '...<b>Instructions</b>: answer from the documents only, and say "not covered" otherwise.' },
      { click: '#jaAddTool', n: 'Tools › <b>Add Tool</b>...', after: 500 }, { click: { menu: 'Documents' }, n: '...<b>Documents</b>.', after: 700 },
      f('name', S10T, `Tool name <b>${S10T}</b>...`), { type: `${D} [name="desc"]`, v: 'The company policies: annual, sick and parental leave, travel booking, expenses, hotels and mileage, gifts and conflicts of interest.', n: '...a description: the agent reads it to decide when to search the documents...' },
      { pick: `${D} [name="da"]`, v: S10D, n: `...and the document analysis <b>${S10D}</b>.` }, ok('Add', '<b>Add</b>.', 700),
      { at: () => document.querySelector('#ja-3') || document.querySelector('.ja-body'), n: `<b>${S10T}</b> is the only tool of the agent.` }, { click: '#jaSave', n: '<b>Save</b>.', after: 800 }],
    2: [{ go: jpArt(S10A), n: `The agent <b>${S10A}</b>.` }, ...testJ([]),
      ...tSend('What is our mileage reimbursement rate?', 'Ask: <b>What is our mileage reimbursement rate?</b>'),
      { at: lastA, n: () => `The agent searched the documents and quotes the travel policy: <i>${esc(txt(lastA()))}</i>` },
      { click: jtEv(new RegExp(S10T)), n: `The timeline: the call of <b>${S10T}</b>...`, after: 700 }, { at: '.jt-det', n: '...its details: the document analysis and the chunks it found.' }],
    3: [...tSend("What's on the canteen menu today?", 'Now something the policies do not cover: <b>the canteen menu</b>...'),
      { at: lastA, n: () => `Nothing in the documents fits, and the agent does not guess: <i>${esc(txt(lastA()))}</i>` }, stopT],
    4: [...releaseJ(JP), ...deployJ0()],
  };
  /* ===================== Chapter 18: agents A1-A10 ===================== */
  const VA = (...l) => l.map(k => [k, k]);
  const AB_ON = [{ go: CT('ai-agent-builder-activation'), n: 'SAP Build › Control Tower › <b>AI Agent Builder Activation</b>: agents can only be tested and deployed when it is on.' },
    { click: '.ct-sw ui5-switch', n: '...switch it on...', after: 600 }, { click: '#tAcc', n: '...accept the terms...', after: 300 }, { click: '#tOk', n: '...<b>Accept</b>.', after: 800 },
    { at: '.ct-sw ui5-switch', n: 'On: it stays on for all the agent challenges.' }];
  const jaSave = { click: '#jaSave', n: '<b>Save</b>.', after: 800 };
  const newAgent = (name, desc, exp, ins) => [{ go: PJH(JP), n: `The project <b>${JP}</b>, with the skills of your S challenges.` },
    ...newJArt('Joule Agent', name, desc, '...a description: Joule reads it to decide when the agent fits a request.'),
    { type: '#ja_expertise', v: exp, n: '<b>Expertise</b>: what the agent knows...' },
    { type: '#ja_instructions', v: ins, n: '...<b>Instructions</b>: which tool for what, with the tool names in double quotes, and how to answer.' }];
  const refCk = nm => () => [...document.querySelectorAll(`${D} ui5-checkbox[name="refs"]`)].find(c => c.getAttribute('text') === nm);
  const skillTools = (names, n0) => [{ click: '#jaAddTool', n: 'Tools › <b>Add Tool</b>...', after: 500 }, { click: { menu: 'Joule Skill' }, n: '...<b>Joule Skill</b>...', after: 700 },
    ...names.map((nm, i) => ({ click: refCk(nm), n: i ? `...and <b>${nm}</b>...` : (n0 || `...your skill <b>${nm}</b>...`), after: 300 })), ok('Add', '...<b>Add</b>.', 700),
    { at: () => document.querySelector('#ja-3'), n: names.length > 1 ? 'The skills are tools of the agent now: it picks them by their descriptions.' : 'The skill is a tool of the agent now.' }];
  const agentTool = (nm, n) => [{ click: '#jaAddTool', n: 'Tools › <b>Add Tool</b>...', after: 500 }, { click: { menu: 'Joule Agent' }, n: '...<b>Joule Agent</b>...', after: 700 },
    { pick: `${D} [name="ref"]`, v: nm, n: n || `...your agent <b>${nm}</b>: its description comes along.` }, ok('Add', '<b>Add</b>.', 700)];
  const agTL = (re, n1, n2) => [{ click: jtEv(re), n: n1, after: 700 }, { at: '.jt-det', n: n2 }];

  /* A1 · Customer 360 */
  const A1N = 'Customer 360';
  PR.SHOW['joule-a1'] = {
    pre: [S_ENV, S_PJ, ['joule-s1', [1, 2, 3, 4]], ['joule-s2', [0, 1, 2, 3]]],
    intro: ['The AI agent builder in Control Tower: on, so that agents can run.', `The agent ${A1N}, with your S1 and S2 skills as its tools.`, 'A test: one question about a partner and an order uses both tools.', `Release, and deploy to ${L.env}.`],
    0: AB_ON,
    1: [...newAgent(A1N, 'Answers questions about business partners and their sales orders', 'Knows the business partners and the sales orders of the practice S/4HANA system.',
      'Use the tool "Business partner lookup" for questions about a business partner and the tool "Sales order status" for questions about a sales order. For a question about both, use both tools and combine the answers. Always state the IDs you looked up. If a tool returns nothing, say so plainly.'),
      ...skillTools([S1S, S2S], `...your S1 skill <b>${S1S}</b>...`), jaSave],
    2: [{ go: jpArt(A1N), n: `The agent <b>${A1N}</b>.` }, ...testJ(VA('S4H_BUSINESS_PARTNER', 'S4H_SALES_ORDER')),
      ...tSend('Who is business partner 10100001, and what is the status of sales order 12345?', 'One question about a partner <b>and</b> an order...'),
      { at: lastA, n: () => `The agent called both tools and combined the answers: <i>${esc(txt(lastA()))}</i>` },
      ...agTL(new RegExp(A1N), 'The timeline: the agent...', '...its task; below it the planning and one call of each skill.'), stopT],
    3: [...releaseJ(JP), ...deployJ(VA('S4H_BUSINESS_PARTNER', 'S4H_SALES_ORDER'))],
  };

  /* A2 · Inventory helper */
  const A2N = 'Inventory helper';
  PR.SHOW['joule-a2'] = {
    pre: [S_ENV, S_PJ, ['joule-s3', [0, 1, 2, 4]]],
    intro: ['The AI agent builder in Control Tower: on, so that agents can run.', `The agent ${A2N}, with your S3 skill as its only tool.`, 'Tests: is the stock enough for 50 units? The agent reasons on what S3 returns.', `Release, and deploy to ${L.env}.`],
    0: AB_ON,
    1: [...newAgent(A2N, 'Checks the stock of a material in a plant and says whether it is enough for a quantity', 'Knows the material stock in the plants of the practice S/4HANA system.',
      'Look up the stock of a material in a plant with the tool "Material stock availability". When the user names a quantity, compare it with the stock and say "enough", or by how much the stock is short. Keep it brief.'),
      ...skillTools([S3S]), { at: '#jaProv', n: '<b>Model Settings</b>: the planning model picks the tool, the response model writes the answer. The challenge asks you to try two models: change them here and test again.' }, jaSave],
    2: [{ go: jpArt(A2N), n: `The agent <b>${A2N}</b>.` }, ...testJ(VA('S4H_MATERIAL_STOCK')),
      ...tSend('Do we have enough M-3003 in plant 1010 for 50 units?', 'Ask: enough <b>M-3003</b> in plant 1010 for <b>50 units</b>?'),
      { at: lastA, n: () => `S3 returned 35 PC; the agent compared it with 50: <i>${esc(txt(lastA()))}</i>` },
      ...tSend('And do we have enough M-1001 in plant 1010 for 50 units?', 'Now <b>M-1001</b>...'), { at: lastA, n: () => `<i>${esc(txt(lastA()))}</i>` }, stopT],
    3: [...releaseJ(JP), ...deployJ(VA('S4H_MATERIAL_STOCK'))],
  };

  /* A3 · Procurement requester */
  const A3N = 'Procurement requester';
  PR.SHOW['joule-a3'] = {
    pre: [S_ENV, S_PJ, ['joule-s4', [0, 1]]],
    intro: ['The AI agent builder in Control Tower: on, so that agents can run.', `The agent ${A3N}, with your S4 skill: it asks for what is missing, sums up, and waits for your yes.`,
      'A request without plant and date: the agent asks for them, one at a time.', 'Everything is known: the agent sums up and asks you to confirm.', 'Yes: only now the requisition is created.', `Release, and deploy to ${L.env}.`],
    0: AB_ON,
    1: [...newAgent(A3N, 'Raises purchase requisitions for materials', 'Helps employees request materials through purchase requisitions.',
      'A purchase requisition needs material, quantity, plant and delivery date. Ask for anything missing, one question at a time. Then summarise the request and ask the user to confirm. Only after a yes, call "Create purchase requisition" and report the new number.'),
      ...skillTools([S4S]), jaSave],
    2: [{ go: jpArt(A3N), n: `The agent <b>${A3N}</b>.` }, ...testJ(VA('S4H_PURCHASE_REQUISITION')),
      ...tSend('I need a PR for 50 units of M-2002.', 'The request of the challenge: <b>I need a PR for 50 units of M-2002.</b>'),
      { at: lastA, n: () => `Material and quantity are known, the plant is not: <i>${esc(txt(lastA()))}</i>` },
      ...tSend('plant 1010', 'Answer <b>plant 1010</b>...'), { at: lastA, n: () => `One question at a time: <i>${esc(txt(lastA()))}</i>` }],
    3: [...tSend('next Friday', 'Answer <b>next Friday</b>...'), { at: lastA, n: () => `All four values are known. Before the write the agent sums up: <i>${esc(txt(lastA()))}</i> Nothing is created yet.` }],
    4: [...tSend('yes', 'Answer <b>yes</b>...'), { at: lastA, n: () => `Only now the agent called S4: <i>${esc(txt(lastA()))}</i>` },
      ...agTL(/Create purchase requisition/, 'The timeline: the tool call...', '...it ran once, after your yes.'), stopT],
    5: [...releaseJ(JP), ...deployJ(VA('S4H_PURCHASE_REQUISITION'))],
  };

  /* A4 · Restocking */
  const A4N = 'Restocking';
  PR.SHOW['joule-a4'] = {
    pre: [S_ENV, S_PJ, ['joule-s3', [0, 1, 2, 4]], ['joule-s4', [0, 1]]],
    intro: ['The AI agent builder in Control Tower: on, so that agents can run.', `The agent ${A4N}, with S3 and S4: stock against a threshold, and a requisition when it is low.`,
      'Healthy stock, M-1001: no action.', 'Low stock, M-3003: a recommendation, and a requisition after your go-ahead.', `Release, and deploy to ${L.env}.`],
    0: AB_ON,
    1: [...newAgent(A4N, 'Checks the stock of a material against a threshold and raises a purchase requisition when it is low', 'Knows the stock levels and the purchasing of the practice S/4HANA system.',
      'Read the stock with "Material stock availability" and compare it with the threshold the user gives (default 50). If the stock is below the threshold, recommend a quantity, and raise a purchase requisition with "Create purchase requisition" only after the user\'s go-ahead. If the stock is healthy, say that no action is needed. Always show the stock versus the threshold.'),
      ...skillTools([S3S, S4S]), jaSave],
    2: [{ go: jpArt(A4N), n: `The agent <b>${A4N}</b>.` }, ...testJ(VA('S4H_MATERIAL_STOCK', 'S4H_PURCHASE_REQUISITION')),
      ...tSend('Check the stock of M-1001 in plant 1010 against a threshold of 50.', 'Ask about <b>M-1001</b> with threshold <b>50</b>...'),
      { at: lastA, n: () => `340 is above 50: <i>${esc(txt(lastA()))}</i> No requisition is proposed.` }],
    3: [...tSend('Check the stock of M-3003 in plant 1010 against a threshold of 50.', 'Now <b>M-3003</b>...'),
      { at: lastA, n: () => `35 is below 50: the agent recommends a quantity and waits for your go-ahead: <i>${esc(txt(lastA()))}</i>` },
      ...tSend('yes', 'Answer <b>yes</b>...'), { at: lastA, n: () => `<i>${esc(txt(lastA()))}</i>` }, stopT],
    4: [...releaseJ(JP), ...deployJ(VA('S4H_MATERIAL_STOCK', 'S4H_PURCHASE_REQUISITION'))],
  };

  /* A5 · HR helpdesk */
  const A5N = 'HR helpdesk'; const A5T = 'HR Policies';
  PR.SHOW['joule-a5'] = {
    pre: [S_ENV, S_PJ, ['joule-s6', [0, 1, 2]], ['joule-s10', [0]]],
    intro: ['The AI agent builder in Control Tower: on, so that agents can run.', `The agent ${A5N}: your S6 skill for balances, and a Documents tool on ${S10D} for policy questions.`, 'A two-part question: your balance and the notice period for leave.', `Release, and deploy to ${L.env}.`],
    0: AB_ON,
    1: [...newAgent(A5N, 'Answers HR questions: the leave balance of the user and the company policies on leave, travel and conduct', 'Knows the HR policies and the time accounts of the employees.',
      'Use "Vacation balance" for questions about the user\'s leave balance, and the policy documents for policy questions. For a two-part question use both. If the policy does not cover a question, say so and suggest contacting HR.'),
      ...skillTools([S6S], `...your S6 skill <b>${S6S}</b>...`),
      { click: '#jaAddTool', n: 'Once more <b>Add Tool</b>...', after: 500 }, { click: { menu: 'Documents' }, n: '...<b>Documents</b>.', after: 700 },
      f('name', A5T, `Tool name <b>${A5T}</b>...`), { type: `${D} [name="desc"]`, v: 'The company policies: annual, sick and parental leave, requesting leave, travel and expenses, and the code of conduct.', n: '...a description...' },
      { pick: `${D} [name="da"]`, v: S10D, n: `...and the document analysis <b>${S10D}</b> from S10.` }, ok('Add', '<b>Add</b>.', 700),
      { at: () => document.querySelector('#ja-3'), n: 'Two tools: a transactional one (SuccessFactors) and a grounded one (the documents).' }, jaSave],
    2: [{ go: jpArt(A5N), n: `The agent <b>${A5N}</b>.` }, ...testJ(VA('SFSF_TIME_OFF')),
      ...tSend('How many vacation days do I have, and what is the notice period for leave?', 'A two-part question: <b>your balance</b> and <b>the notice period</b>...'),
      { at: lastA, n: () => `Both tools answered: <i>${esc(txt(lastA()))}</i>` }, ...agTL(new RegExp(A5T), `The timeline: the call of <b>${A5T}</b>...`, '...the analysis it searched and the chunks it found.'), stopT],
    3: [...releaseJ(JP), ...deployJ(VA('SFSF_TIME_OFF'))],
  };

  /* A6 · AP watchdog */
  const A6N = 'AP watchdog';
  PR.SHOW['joule-a6'] = {
    pre: [S_ENV, S_PJ, ['joule-s7', [0, 1, 2, 3]]],
    intro: ['The AI agent builder in Control Tower: on, so that agents can run.', `The agent ${A6N}, with your S7 skill: one call per supplier, then a ranking.`, 'A test with three suppliers.', `Release, and deploy to ${L.env}.`],
    0: AB_ON,
    1: [...newAgent(A6N, 'Checks the overdue payables of several suppliers, ranks them and recommends who to pay first', 'Knows accounts payable and payment priorities.',
      'For each supplier the user gives, call "Overdue payables". Rank the suppliers by overdue total, highest first, explain the risk plainly and recommend who to pay first.'),
      ...skillTools([S7S]), jaSave],
    2: [{ go: jpArt(A6N), n: `The agent <b>${A6N}</b>.` }, ...testJ(VA('S4H_AP_OPEN_ITEMS')),
      ...tSend('Check suppliers 17300001, 17300002 and 17300003.', 'Three suppliers in one message...'),
      { at: lastA, n: () => `One S7 call per supplier, ranked by the overdue total: <i>${esc(txt(lastA()))}</i>` },
      ...agTL(/Tool call: Overdue payables/, 'The timeline: the tool call...', '...with one run of S7 for each supplier.'), stopT],
    3: [...releaseJ(JP), ...deployJ(VA('S4H_AP_OPEN_ITEMS'))],
  };

  /* A7 · Onboarding with approval */
  const A7N = 'Onboarding helper';
  PR.SHOW['joule-a7'] = {
    pre: [S_ENV, S_PJ, ['joule-s8', [0]]],
    intro: ['The AI agent builder in Control Tower: on, so that agents can run.', `The agent ${A7N}, with your S8 skill and instructions that require approval.`, 'A request: the agent restates it and asks for approval; nothing runs yet.', 'Yes: now the badge process starts.', `Release, and deploy to ${L.env}.`],
    0: AB_ON,
    1: [...newAgent(A7N, 'Helps managers onboard employees: requests building badges after the manager approves', 'Knows the onboarding steps for new employees.',
      'Restate the employee ID and the action, and ask the manager to approve. Only after an explicit yes, call "Request building badge"; never start it without approval. Confirm afterwards.'),
      ...skillTools([S8S]), jaSave],
    2: [{ go: jpArt(A7N), n: `The agent <b>${A7N}</b>.` }, ...testJ([]),
      ...tSend('Request a badge for employee 00204588', 'Ask for a badge for employee <b>00204588</b>...'),
      { at: lastA, n: () => `The agent restates the request and waits: <i>${esc(txt(lastA()))}</i> The process has not started.` }],
    3: [...tSend('yes', 'The manager answers <b>yes</b>...'), { at: lastA, n: () => `Now S8 ran and started the process: <i>${esc(txt(lastA()))}</i>` },
      ...agTL(/Request building badge/, 'The timeline: the tool call...', '...S8 with EmployeeID 00204588, after the approval.'), stopT],
    4: [...releaseJ(JP), ...deployJ0()],
  };

  /* A8 · Maintenance fulfilment */
  const A8N = 'Maintenance fulfilment';
  const V8 = VA('S4H_MAINTENANCE_ORDER', 'S4H_MATERIAL_STOCK', 'S4H_PURCHASE_REQUISITION');
  PR.SHOW['joule-a8'] = {
    pre: [S_ENV, S_PJ, ['joule-s3', [0, 1, 2, 4]], ['joule-s9', [0, 1, 2, 3]], ['joule-s4', [0, 1]]],
    intro: ['The AI agent builder in Control Tower: on, so that agents can run.', `The agent ${A8N}, with S9 and S4: check, propose, wait for approval, act.`, 'A blocked order: the shortfall and a proposed requisition.', 'Approve: a requisition for the missing quantity.', `Release, and deploy to ${L.env}.`],
    0: AB_ON,
    1: [...newAgent(A8N, 'Checks whether maintenance orders can be executed and raises purchase requisitions for missing components', 'Plans maintenance work and the materials it needs.',
      'Check the maintenance order with "Maintenance order readiness". If all components are in stock, report that the order is ready. If a component is short, list it, propose a purchase requisition for the missing quantity with "Create purchase requisition" and wait for the planner\'s approval, then raise it. Finish with a clear status.'),
      ...skillTools([S9S, S4S], `...your S9 skill <b>${S9S}</b>...`), jaSave],
    2: [{ go: jpArt(A8N), n: `The agent <b>${A8N}</b>.` }, ...testJ(V8),
      ...tSend('Can we execute maintenance order 4000123?', 'Ask about maintenance order <b>4000123</b>...'),
      { at: lastA, n: () => `S9 found the order blocked; the agent works out the shortfall and proposes a requisition: <i>${esc(txt(lastA()))}</i>` }],
    3: [...tSend('yes', 'The planner approves: <b>yes</b>...'), { at: lastA, n: () => `<i>${esc(txt(lastA()))}</i>` },
      ...agTL(/Tool call: Create purchase requisition/, 'The timeline: the requisition...', '...8 EA of M-4004, plant 1010, created after the approval.'), stopT],
    4: [...releaseJ(JP), ...deployJ(V8)],
  };

  /* A9 · Agent with an MCP tool */
  const A9N = 'Stock and lead time'; const MCPS = 'Supplier lead times';
  PR.SHOW['joule-a9'] = {
    pre: [S_ENV, S_PJ, ['joule-s3', [0, 1, 2, 4]]],
    intro: ['The AI agent builder in Control Tower: on, so that agents can run.', `The agent ${A9N}: your S3 skill as a tool, and the practice MCP server SUPPLIER_LEAD_TIMES_MCP (not SAP).`, 'A test: stock and lead time in one answer, with the source of each figure.', `Release, and deploy to ${L.env}.`],
    0: AB_ON,
    1: [...newAgent(A9N, 'Combines the SAP stock of a material with the supplier lead time from outside SAP', 'Knows material availability and supplier lead times.',
      'Take stock figures from "Material stock availability" and supplier lead times from the MCP tool get_supplier_lead_time. Combine them into one recommendation, and say which figure came from SAP and which from outside SAP.'),
      ...skillTools([S3S]),
      { click: '#jaAddMcp', n: 'MCP Servers › <b>Add MCP Server</b>: tools from outside SAP...', after: 700 }, f('name', MCPS, `Name <b>${MCPS}</b>...`),
      { type: `${D} [name="desc"]`, v: 'Supplier lead times and prices from outside SAP', n: '...a description for the agent...' },
      { pick: `${D} [name="dest"]`, v: 'SUPPLIER_LEAD_TIMES_MCP', n: '...and the destination <b>SUPPLIER_LEAD_TIMES_MCP</b> (property sap-joule-studio-mcp-server = true).' },
      { at: '#jmcpTools', n: 'The dialog asks the server for its <b>tools</b> at once: two of them, each with its description.' },
      ok('Add Server', '<b>Add Server</b>.', 1000), { at: () => document.querySelector('#ja-2'), n: 'Two tools: <b>get_supplier_lead_time</b> and <b>list_alternative_suppliers</b>.' }, jaSave],
    2: [{ go: jpArt(A9N), n: `The agent <b>${A9N}</b>.` }, ...testJ(VA('S4H_MATERIAL_STOCK')),
      ...tSend('Stock and supplier lead time for M-2002 in plant 1710?', 'Ask for <b>stock and lead time</b> of M-2002 in plant 1710...'),
      { at: lastA, n: () => `One answer from two worlds, each figure with its source: <i>${esc(txt(lastA()))}</i>` },
      ...agTL(/get_supplier_lead_time/, 'The timeline: the MCP tool call...', '...what the server returned.'), stopT],
    3: [...releaseJ(JP), ...deployJ(VA('S4H_MATERIAL_STOCK'))],
  };

  /* A10 · Multi-agent orchestrator */
  const A10N = 'Stock and procurement orchestrator';
  PR.SHOW['joule-a10'] = {
    pre: [S_ENV, S_PJ, ['joule-s3', [0, 1, 2, 4]], ['joule-s4', [0, 1]], ['joule-a2', [0, 1]], ['joule-a3', [1]]],
    intro: ['The AI agent builder: already on, from A2.', `The orchestrator ${A10N}, with your agents ${A2N} and ${A3N} as subagents.`, 'A request for both specialists: check the stock, and raise a requisition if it is low.', 'Confirm: only now the requisition is created.', `Release, and deploy to ${L.env}.`],
    0: [{ go: CT('ai-agent-builder-activation'), n: 'Control Tower › <b>AI Agent Builder Activation</b>: on since A2.' }],
    1: [...newAgent(A10N, 'Splits stock and purchasing requests between the inventory agent and the procurement agent', 'Coordinates stock checks and purchase requisitions.',
      'Split each request into parts. Send stock questions to the agent "Inventory helper" and purchase requisition requests to the agent "Procurement requester". Combine the results, tell the user what each specialist reported, and confirm before any purchase requisition is created.'),
      ...agentTool(A2N, `...your A2 agent <b>${A2N}</b>: its description comes along.`), ...agentTool(A3N, `...and your A3 agent <b>${A3N}</b>.`),
      { at: () => document.querySelector('#ja-3'), n: 'Two subagents. A subagent can be called by the orchestrator, not the other way round.' }, jaSave],
    2: [{ go: jpArt(A10N), n: `The agent <b>${A10N}</b>.` }, ...testJ(VA('S4H_MATERIAL_STOCK', 'S4H_PURCHASE_REQUISITION')),
      ...tSend('Check stock of M-3003 in plant 1010 and raise a PR if it is low', 'The request of the challenge...'),
      { at: lastA, n: () => `Inventory helper checked the stock, Procurement requester prepared the requisition and waits: <i>${esc(txt(lastA()))}</i>` },
      ...agTL(new RegExp(`Tool call: ${A2N}`), `The timeline: <b>${A2N}</b>...`, '...the subagent and its call of S3.')],
    3: [...tSend('yes', 'Confirm: <b>yes</b>...'), { at: lastA, n: () => `<i>${esc(txt(lastA()))}</i>` }, stopT],
    4: [...releaseJ(JP), ...deployJ(VA('S4H_MATERIAL_STOCK', 'S4H_PURCHASE_REQUISITION'))],
  };
})();
