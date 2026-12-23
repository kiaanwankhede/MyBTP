/* Practice challenges, track "Document AI" of the plan "SAP GenAI developer plan for MyBTP" (area 'docai').
   D1: one schema with generative AI reads the quality certificates of three suppliers (js/dai-samples.js). The names and data types
   of the fields are given, the descriptions are the work of the learner; js/dai-gen.js is the practice model that reads them.
   Checks read the store of the Document AI app (S.dai): the schema, and the newest extraction of each certificate. A value counts only
   when the extraction found it (x.ed marks values typed by hand).
   D2: a template for the purchase orders of one customer: places and the order of day and month come from the sample, a fixed value,
   Detect automatically, raw values, a new form. DAI.knows (js/dai-core.js) is what a template learns from a sample.
   D3: the certificates again, through the REST API (js/dox-api.js, js/dox-schemas.js): client, schema file, refusals, ground truth,
   instant learning per client, version 2 with the texts of D1, and a program in the dev space. Checks also read the events dox-api.
   Sources: SAP Help, SAP Document AI: best practices for schemas, generative AI and tables, list of values, setup types,
   confirm documents, API reference, status and error codes, instant learning; the library sap-business-document-processing. */
'use strict';
(function () {
  if (!window.PR || !window.DAI) return;
  const L = PR.L; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`; const list = (...a) => `<ol>${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const NOTES = 'https://kiaanwankhede.github.io/MyNotes/#'; const note = (t, id) => ({ t, url: NOTES + id }); const link = (fn, t) => `<a href="#" onclick="${fn};return false">${t}</a>`;
  const help = (slug, t) => ({ t: `SAP Help, ${t}`, url: `https://help.sap.com/docs/document-ai/sap-document-ai/${slug}` });

  /* ---------- AI-Dev › doc-ai ---------- */
  const home = () => { const sa = S.subaccounts.find(s => s.id === 'sa-ai'); const inst = sa && DAI.insts(sa).find(i => i.name === 'doc-ai'); return inst ? { sa, inst } : null; };
  const store = client => { const h = S.dai && home(); return (h && S.dai.data[h.inst.id + '|' + client]) || { docs: [], schemas: [], templates: [] }; };
  // Take Me There: the app opens with the instance and the client of the challenge
  const at = (client, rest) => () => { const D = DAI.ensure(); const h = home(); if (h && (D.sa !== h.sa.id || D.inst !== h.inst.id || D.client !== client)) { D.sa = h.sa.id; D.inst = h.inst.id; D.client = client; save(); } return `#/document-ai/${typeof rest === 'function' ? rest() : rest}`; };
  const schemaOf = (client, name) => store(client).schemas.find(s => s.name === name); const read = d => d.status === 'DONE' || d.status === 'CONFIRMED';
  const newest = (client, sch, file) => sch && store(client).docs.filter(d => d.schema === sch.id && (d.file || d.name) === file && read(d)).sort((a, b) => (a.created < b.created ? 1 : -1))[0];
  const sample = f => link(`DAI_SAMPLE('${f}')`, f);

  /* ===================== D1: one schema for the certificates of three suppliers ===================== */
  const SCH = 'quality_certificate_schema'; const DEC = ['accepted', 'conditional', 'rejected'];
  const HEAD = [['certificateNumber', 'string', 'number of the certificate'], ['receiverMaterialNumber', 'string', 'our number for the material'], ['senderMaterialNumber', 'string', 'the number of the supplier'], ['batchNumber', 'string', 'the batch the supplier made'],
    ['purchaseOrderNumber', 'string', 'our order: ten digits and nothing else'], ['testDate', 'date', 'the day of the tests'], ['expiryDate', 'date', 'empty if none is printed'], ['decision', 'list of values', `${DEC.join(', ')}`]];
  const LINE = [['characteristic', 'string', 'with the heading above it, if there is one'], ['specification', 'string', 'both limits, if there are two'], ['result', 'string', 'the measured value'], ['unit', 'string', '']];
  const FILES = ['certificate-corvane.pdf', 'certificate-halden-creek.pdf', 'certificate-brennwald.pdf']; const WHO = ['Corvane (British)', 'Halden Creek (American)', 'Brennwald (German)'];
  // what the app wants to get
  const WANT = {
    'certificate-corvane.pdf': { h: ['COA-26-1187', 'RM-20415', 'EA7-K2-5KG', 'EA7-2611-04', '4500081152', '2026-12-05', '2027-11-23', 'accepted'],
      l: [['Viscosity at 25 °C Component A', '9000 - 12000', '10400', 'mPa·s'], ['Viscosity at 25 °C Component B', '2500 - 3500', '2980', 'mPa·s'], ['Pot life, 100 g mixed', '25 - 40', '18', 'min'], ['Lap shear strength at 23 °C Steel', 'min. 24.0', '27.6', 'MPa'], ['Lap shear strength at 23 °C Aluminium', 'min. 18.0', '21.3', 'MPa'], ['Appearance', 'Grey paste, no lumps', 'Conforms', '']] },
    'certificate-halden-creek.pdf': { h: ['HC-2026-30418', 'RM-31102', 'GO-220S', '30418-B2', '4500081190', '2026-12-03', '', 'conditional'],
      l: [['Kinematic viscosity at 40 °C', '198 - 242', '221.4', 'mm²/s'], ['Kinematic viscosity at 100 °C', '25.0 - 27.5', '26.1', 'mm²/s'], ['Flash point', 'min. 240', '252', '°C'], ['Pour point', 'max. -36', '-39', '°C'], ['Water content', 'max. 0.05', '0.07', '%'], ['Appearance', 'Clear, amber', 'Clear, amber', '']] },
    'certificate-brennwald.pdf': { h: ['2026-07731', 'RM-44017', 'AL6082-R40-3000', '611803', '4500081207', '2026-12-11', '', 'rejected'],
      l: [['Zugversuch Zugfestigkeit Rm', 'min. 310', '287', 'MPa'], ['Zugversuch Dehngrenze Rp0.2', 'min. 260', '241', 'MPa'], ['Zugversuch Bruchdehnung A', 'min. 10', '12.5', '%'], ['Chemische Zusammensetzung Silizium', '0.70 - 1.30', '1.02', '%'], ['Chemische Zusammensetzung Magnesium', '0.60 - 1.20', '0.88', '%'], ['Härte', 'min. 95', '84', 'HBW']] },
    'certificate-halden-creek-2.pdf': { h: ['HC-2026-30977', 'RM-31102', 'GO-220S', '30977-A1', '4500081305', '2026-12-11', '', 'accepted'],
      l: [['Kinematic viscosity at 40 °C', '198 - 242', '219.7', 'mm²/s'], ['Kinematic viscosity at 100 °C', '25.0 - 27.5', '26.0', 'mm²/s'], ['Flash point', 'min. 240', '254', '°C'], ['Pour point', 'max. -36', '-39', '°C'], ['Water content', 'max. 0.05', '0.03', '%'], ['Appearance', 'Clear, amber', 'Clear, amber', '']] },
  };
  // the same words in the same order; any sign may stand between a heading and its row
  const words = s => (String(s).toLowerCase().replace(/(\d)[.,](?=\d)/g, '$1.').match(/[\p{L}\d.°%²·]+/gu) || []).map(w => w.replace(/\.$/, '')).join(' ');
  const nums = s => (String(s).replace(/(\d)\s*(?:-|–|to\b|bis\b)\s*(?=-?\d)/g, '$1 | ').match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  const same = { string: (a, b) => String(a).trim() === b, words: (a, b) => words(a) === words(b), unit: (a, b) => String(a).trim() === b || (!b && /^[-–—]?$/.test(String(a).trim())),
    value: (a, b) => (/^-?[\d.]+$/.test(b) ? /^-?\d+(?:\.\d+)?$/.test(String(a).trim()) && +a === +b : words(a) === words(b)),
    range: (a, b) => { if (!/\d/.test(b)) return words(a) === words(b); if (/\d,\d/.test(a)) return false; const n = nums(b); return nums(a).join() === n.join() && (n.length > 1 || (/max/.test(b) ? /max|höchst|<|≤|up to|at most/i : /min|>|≥|from|at least/i).test(a)); } };
  const HOW = { characteristic: same.words, specification: same.range, result: same.value, unit: same.unit };
  // what is wrong in one extraction: [name, value, typed by hand, row]; typed: corrected values count too
  function score(d, typed) {
    const w = WANT[d.file || d.name]; const bad = { h: [], l: [] }; if (!w || !d.res) return null; const val = (l, n) => (l || []).find(x => x.name === n) || { value: null };
    HEAD.forEach(([n], i) => { const x = val(d.res.header, n); if ((x.ed && !typed) || x.value == null || !same.string(x.value, w.h[i])) bad.h.push([n, x.value, x.ed && !typed]); });
    w.l.forEach((r, i) => LINE.forEach(([n], c) => { const x = val(d.res.lines[i], n); if ((x.ed && !typed) || x.value == null || !HOW[n](x.value, r[c])) bad.l.push([n, x.value, x.ed && !typed, i + 1]); }));
    const rows = w.l.length - new Set(bad.l.map(b => b[3])).size; return { bad, head: HEAD.length - bad.h.length, rows, extra: d.res.lines.length > w.l.length, right: !bad.h.length && !bad.l.length && d.res.lines.length === w.l.length };
  }
  const now1 = () => schemaOf('default', SCH); const last = f => newest('default', now1(), f); const version = s => s.versions[s.versions.length - 1];
  const says = ([n, v, ed, row]) => [false, `${row ? `row ${row}, ` : ''}${code(n)} ${v == null ? 'is not in the schema' : ed ? 'was typed by hand' : v === '' ? 'is empty' : `reads ${esc(v)}`}`];
  // the fields of the contract that are missing or different
  function gaps(s) {
    if (!s) return [`There is no schema ${m(SCH)} in ${L.aidev} › doc-ai › default yet`]; const v = version(s); const out = []; if (s.doc !== 'custom') out.push(`The document type is ${esc(DAI.typeName(s.doc))}, not Custom`);
    [[HEAD, v.header, 'header field'], [LINE, v.line, 'line item field']].forEach(([w, have, kind]) => w.forEach(([n, type]) => { const f = have.find(x => x.name === n);
      if (!f) out.push(`${code(n)} is missing (${kind})`); else if (/^date$|^list/.test(type) && f.type !== type) out.push(`${code(n)}: data type ${m(type)}`); else if (f.setup !== 'auto') out.push(`${code(n)}: setup type ${m('auto')}`);
      else if (type === 'list of values' && DEC.slice().sort().join() !== f.lov.map(x => x.v).sort().join()) out.push(`${code(n)}: exactly the values ${DEC.map(m).join(', ')}`); }));
    return out;
  }
  const none = f => [false, `${f}: not read with ${SCH} yet`];
  const headLive = f => () => { const d = last(f); if (!d) return [none(f)]; const s = score(d); return [[!s.bad.h.length, `${f}, version ${d.ver}: ${s.head} of ${HEAD.length} right`], ...s.bad.h.map(says)]; };
  const rowsLive = () => FILES.flatMap(f => { const d = last(f); if (!d) return [none(f)]; const s = score(d); const n = WANT[f].l.length; return [[s.rows === n, `${f}, version ${d.ver}: ${s.rows} of ${n} rows right`], ...s.bad.l.slice(0, 3).map(says)]; });
  // read with the texts that the schema has now: a changed schema has to be activated again
  const fresh = d => { const v = DAI.ver(now1(), d.ver); return !v.at || d.created >= v.at; };
  const allRight = () => { const l = FILES.map(last); return l.every(d => d && score(d).right && fresh(d) && d.ver === l[0].ver && version(now1()).v === d.ver) ? l : null; };
  const everyLive = () => FILES.map(f => { const d = last(f); if (!d) return none(f); const s = score(d); const v = version(now1()).v; return [s.right && fresh(d) && d.ver === v, `${f}: ${d.ver !== v ? `read with version ${d.ver}, the newest is ${v}` : !fresh(d) ? 'read before the last change of the schema, upload it again' : `${s.head} of ${HEAD.length} header fields, ${s.rows} of ${WANT[f].l.length} rows right`}`]; });

  // descriptions that work (hint 3, also used by the tests)
  const TEXT = {
    schema: 'Quality certificates that suppliers send with a delivery. The table lists test characteristics. A heading can stand above several rows: join heading and row into one characteristic. Write numbers with a decimal point and without thousands separators.',
    batchNumber: 'Batch given by the manufacturer. Suppliers call it batch, lot, blend or Charge. Never take the customer lot.',
    purchaseOrderNumber: 'Number of our purchase order, ten digits. Suppliers print it as Your order, Your ref. or Ihre Bestellung. Our order on a certificate is the order of the supplier, never take it.',
    testDate: 'Date on which the tests were done. British suppliers print day/month/year, US suppliers month/day/year.',
    expiryDate: 'Last day on which the material may be used. A retest date is not an expiry date, and the validity of the certificate is not one either. Leave it empty if no expiry date is printed.',
    decision: 'What the supplier decided about the batch at the end of the certificate.',
    lov: { accepted: 'Released without any restriction', conditional: 'Released with a deviation, a concession or a restriction of use', rejected: 'Blocked or not released' },
    specification: 'Allowed range of the result. If minimum and maximum stand in two columns, join both limits.',
  };
  // the names and data types of the app as a schema file, without descriptions
  const contract = () => { const f = ([name, type]) => ({ name, label: '', desc: '', type, setup: 'auto', ext: '', cat: '', lov: type === 'list of values' ? DEC.map(v => ({ v, l: '', d: '' })) : [] }); return { id: guid(), name: SCH, desc: '', doc: 'custom', ocr: 'Document', versions: [{ v: 1, status: 'INACTIVE', header: HEAD.map(f), line: LINE.map(f), cats: [] }] }; };
  window.PR_D1_FILE = () => { DAI.download('quality_certificate_contract.json', JSON.stringify(DAI.schemaJson(contract()), null, 2), 'application/json'); toast('Downloaded quality_certificate_contract.json'); };
  // for the later challenges: the schema with descriptions that work, active
  window.PR_D1_SCHEMA = (client = 'default') => {
    DAI.ensure(); const h = home(); if (!h) return null; const D = S.dai; const k = [D.sa, D.inst, D.client]; D.sa = h.sa.id; D.inst = h.inst.id; D.client = client; const st = DAI.store(); let s = st.schemas.find(x => x.name === SCH);
    if (!s) { s = contract(); s.created = now(); s.desc = TEXT.schema; const v = s.versions[0]; Object.assign(v, { status: 'ACTIVE', at: now(), created: now() }); [...v.header, ...v.line].forEach(f => { f.id = uid('f'); f.desc = TEXT[f.name] || ''; f.lov.forEach(x => { x.d = TEXT.lov[x.v]; }); }); st.schemas.push(s); }
    [D.sa, D.inst, D.client] = k; save(); return s;
  };

  const table = (t, rows) => `<div class="pr-fh">${t}</div><dl class="pr-fld">${rows.map(([n, type, d]) => `<dt>${esc(n)}</dt><dd>${[type === 'string' ? '' : type, d].filter(Boolean).map(esc).join('; ') || '&nbsp;'}</dd>`).join('')}</dl>`;
  const UPL = `Schema ${m(SCH)}, document type ${m('Custom')}, no template.`;
  const EDIT = 'To change a description: <b>Deactivate</b> the schema, edit the field, <b>Activate</b> it and upload the page again.';
  PR.chal('chal-dai-schema', { area: 'docai', title: "D1 · One schema reads every supplier's certificate", level: 'Intermediate', mins: 75, book: note('SAP Document AI book: Concepts and document types', 'sap-document-ai-concepts-and-document-types'),
    docs: [help('extraction-using-generative-ai-premium-edition-best-practices', 'best practices for generative AI'), help('list-of-values-data-type-premium-edition', 'list of values'), help('setup-types', 'setup types')], go: '#/document-ai/documents',
    goal: 'Glue from Sheffield, oil from Duluth, aluminium from Solingen: every delivery comes with a quality certificate, and every supplier has a form of their own. The goods receipt app wants them all in one format. Build <b>one</b> schema that reads the three certificates completely, without a template and without a value typed by hand.',
    about: `The app finds the values by the names of the fields, so every letter counts:${table('Header fields', HEAD)}${table('Line item fields, one line item for each row of the table', LINE)}The app compares results with their limits. So the numbers in ${code('specification')} and ${code('result')} have a decimal point and no thousands separators: 12.5 and 10400.<br><br>The app team saved this list as a schema file without any description: ${link('PR_D1_FILE()', 'quality_certificate_contract.json')}. Import it, or add the fields yourself.`,
    use: [['Subaccount', `${m(L.aidev)}: its instance has the plan ${m('premium_edition')}, which extraction with generative AI needs`], ['SAP Document AI instance', `${m('doc-ai')} (already there)`], ['Service key', null], ['Client', m('default')], ['Open the app', `${m(L.aidev)} › Instances and Subscriptions › SAP Document AI › Go to Application`], ['Schema', `${m(SCH)}, document type ${m('Custom')}`], ['Certificates', FILES.map(sample).join('<br>')]],
    hints: ['Give the three pages to a new colleague in goods receipt. Which questions would they ask you? "There are two order numbers, which one is ours?" The model has the same questions, and it can only find your answers in the names and descriptions of the schema and its fields.',
      `SAP Document AI › <b>Schema Configuration</b> › your schema › <b>Deactivate</b> › pencil at the field. A good description names the words that suppliers print, says which similar value is wrong, says what happens when nothing is printed, and says how the value has to look. Each value of a list has a description too. A rule for the whole page fits into the description of the schema (<b>Edit</b>). In the results, the small <b>(i)</b> behind a value shows which texts of the page came into question, and how your descriptions were understood.`,
      list(`Download ${FILES.map(sample).join(', ')} and open them.`,
        `Download ${link('PR_D1_FILE()', 'quality_certificate_contract.json')}. SAP Document AI (${L.aidev}, client default) › <b>Schema Configuration</b> › Import Schema (the arrow above the list) › choose the file.`,
        `<b>Activate</b> › Document › <b>+</b> › Document Type ${m('Custom')}, Schema ${m(SCH)}, add the three files › <b>Confirm</b>. Look at the results.`,
        `<b>Deactivate</b> the schema › <b>Edit</b> › Description:${pre(TEXT.schema)}`,
        `Pencil at ${code('batchNumber')} › Description:${pre(TEXT.batchNumber)}`, `${code('purchaseOrderNumber')}:${pre(TEXT.purchaseOrderNumber)}`, `${code('testDate')}:${pre(TEXT.testDate)}`, `${code('expiryDate')}:${pre(TEXT.expiryDate)}`,
        `${code('decision')}:${pre(TEXT.decision)}and for its values:<br>${DEC.map(v => `${code(v)}${pre(TEXT.lov[v])}`).join('')}`, `${code('specification')} (line item field):${pre(TEXT.specification)}The other fields are clear without a description.`,
        `<b>Activate</b>, and upload the three files again. When something is still wrong, look at its <b>(i)</b>.`, 'Open each document, compare the values with the page › <b>Edit</b> › <b>Confirm</b>.')],
    steps: [
      { t: 'Three suppliers, three forms', d: `Download the certificates and open them: ${FILES.map(sample).join(', ')}. Look for the same three things on each page. Which number is our purchase order? What is the batch called? May we use the goods?`, ok: x => FILES.every(f => x.did('dai-sample', e => e.file === f)), live: x => FILES.map((f, i) => [x.did('dai-sample', e => e.file === f), `${WHO[i]}: ${f}`]) },
      { t: 'A schema with the fields of the app', d: `${L.aidev} › SAP Document AI, client default: the schema ${m(SCH)} has document type ${m('Custom')} and the 12 fields of the app, all with setup type ${m('auto')}. Names and data types are in the background text above.`, go: at('default', () => (now1() ? `schemas/${now1().id}` : 'schemas')), ok: () => !gaps(now1()).length, live: () => gaps(now1()).slice(0, 6).map(t => [false, t]) },
      { t: 'Read all three with your first draft', d: `Activate the schema and upload the three certificates. ${UPL} Then compare the results with the pages. How much does the model understand from the names alone?`, go: at('default', 'documents/upload'), ok: () => FILES.every(last), live: () => FILES.map(f => { const d = last(f); if (!d) return none(f); const s = score(d); return [true, `${f}: ${s.head} of ${HEAD.length} header fields and ${s.rows} of ${WANT[f].l.length} rows right`]; }) },
      { t: 'The British header', d: `All eight header fields of Corvane are right. Which day is 05/12/2026 for a supplier in Sheffield? ${EDIT}`, go: at('default', () => (now1() ? `schemas/${now1().id}` : 'schemas')), ok: () => { const d = last(FILES[0]); return !!d && !score(d).bad.h.length; }, live: headLive(FILES[0]) },
      { t: 'The American header', d: 'Halden Creek prints two order numbers and two lots, has its own word for a batch, and prints a retest date where others print an expiry date. All eight header fields are right.', go: at('default', () => (now1() ? `schemas/${now1().id}` : 'schemas')), ok: () => { const d = last(FILES[1]); return !!d && !score(d).bad.h.length; }, live: headLive(FILES[1]) },
      { t: 'The German header', d: 'Brennwald prints the order together with its item, and an end date that belongs to the certificate, not to the metal. All eight header fields are right. Descriptions in English work for German pages too.', go: at('default', () => (now1() ? `schemas/${now1().id}` : 'schemas')), ok: () => { const d = last(FILES[2]); return !!d && !score(d).bad.h.length; }, live: headLive(FILES[2]) },
      { t: 'Eighteen rows', d: `The tables of all three pages are right. A heading above rows belongs to the characteristic, as in "Kinematic viscosity at 40 °C". The specification has both limits, and the app can calculate with the numbers.`, go: at('default', () => (now1() ? `schemas/${now1().id}` : 'schemas')), ok: () => FILES.every(f => { const d = last(f); return !!d && score(d).rows === WANT[f].l.length; }), live: rowsLive },
      { t: 'All three with the same texts', d: 'A new word in a description can break a page that was right before. Upload the three certificates once more after your last change: every header field and every row is right, with one version of the schema.', go: at('default', 'documents/upload'), ok: () => !!allRight(), live: everyLive },
      { t: 'Check and confirm', d: 'Compare the values with the pages, then confirm the three documents (Edit › Confirm). The confidence of generative AI says little about right or wrong, so a person has to look.', go: at('default', 'documents'), ok: () => FILES.every(f => { const d = last(f); return !!d && d.status === 'CONFIRMED' && score(d).right; }), live: () => FILES.map(f => { const d = last(f); return d ? [d.status === 'CONFIRMED' && score(d).right, `${f}: ${d.status}`] : none(f); }) },
      { t: 'Released, and still wrong', d: 'Your app can calculate now. Compare every result with its specification.', ask: 'One certificate says that its batch is released, although one result lies outside the specification. Which batch is it?', askl: 'Batch number', askph: 'for example AB-1234', go: at('default', 'documents'),
        answer: v => { const t = String(v).replace(/\s+/g, '').toUpperCase(); return /^EA7-?2611-?04$/.test(t) ? true : /30418/.test(t) ? 'The oil has too much water, and its certificate says so: approved with a deviation. Look for one without a word about it.' : /611803/.test(t) ? 'Three results of the metal are too low, and Brennwald blocked it. Look for one that was released.' : false; },
        why: 'The pot life of the glue is 18 minutes, and the specification asks for 25 to 40. The schema read the page correctly: Corvane released the batch. Comparing numbers is a calculation, and calculations belong into the app. Extraction should only say what is printed.' },
    ] });

  /* ===================== D2: a template learns the order form of one customer ===================== */
  const SCH2 = 'customer_order_schema'; const TPL = 'larkmoor_orders'; const CUST = '100482'; const ORD = n => `larkmoor-order-${n}.pdf`; const RIV = 'riverbend-order-1.pdf';
  const OH = [['documentNumber', 'string', 'Purchase Order Number'], ['documentDate', 'date', 'Purchase Order Date'], ['deliveryDate', 'date', 'Delivery Date'], ['senderId', 'string', 'Buyer ID: our number for the customer'], ['costCenter', 'string', 'of the hotel, we print it on our invoice'], ['unloadingPoint', 'string', 'where our driver unloads'], ['grossAmount', 'number', 'Total Amount']];
  const OL = [['materialNumber', 'string', 'Material Number: our article'], ['quantity', 'number', 'Quantity']]; const STRIP = { costCenter: 'lk.cc', unloadingPoint: 'lk.dock' };
  const WANT2 = {
    [ORD(1)]: ['LH-26-04388', '2026-11-05', '2026-11-12', CUST, '4402', 'Dock 1', '349.2'], [ORD(2)]: ['LH-26-04471', '2026-11-18', '2026-12-02', CUST, '4410', 'Dock 3', '983.52'], [ORD(3)]: ['LH-26-04533', '2026-12-03', '2026-12-10', CUST, '4417', 'Gate B', '606.24'],
    [ORD(4)]: ['LH-26-04590', '2026-12-09', '', CUST, '4410', 'Dock 3', '202.8'], [ORD(5)]: ['LH-26-04652', '2026-12-14', '2027-01-08', CUST, '4402', 'Dock 1', '583.2'], [ORD(6)]: ['LH-26-04688', '2026-12-21', '2027-01-04', CUST, '4417', 'Gate B', '793.8'], [RIV]: ['RC-77120', '2026-12-08', '2027-01-15', '', '', '', '554'],
  };
  const sch2 = () => schemaOf('default', SCH2); const tpl2 = () => { const s = sch2(); return s && store('default').templates.find(t => t.name === TPL && t.schema === s.id); };
  const orders = (f, ok) => { const s = sch2(); return s ? store('default').docs.filter(d => d.schema === s.id && (d.file || d.name) === f && read(d) && (!ok || ok(d))).sort((a, b) => (a.created < b.created ? 1 : -1)) : []; };
  // the header fields of one order that are wrong: [name, value, typed by hand]
  const wrong = d => OH.map(([n, type], i) => { const x = d.res.header.find(z => z.name === n) || { value: null }; const w = WANT2[d.file || d.name][i]; const ok = x.value != null && !x.ed && (type === 'number' ? +x.value === +w : String(x.value).trim() === w); return ok ? 0 : [n, x.value, x.ed]; }).filter(Boolean);
  const orderLive = (n, d, how) => { const w = wrong(d); return [[!w.length, `order ${n}${how ? ', ' + how : ''}: ${OH.length - w.length} of ${OH.length} right`], ...w.map(says)]; };
  function gaps2(s) {
    if (!s) return [`There is no schema ${m(SCH2)} in ${L.aidev} › doc-ai › default yet`]; const v = version(s); const out = []; if (s.doc !== 'purchaseOrder') out.push(`The document type is ${esc(DAI.typeName(s.doc))}, not Purchase Order`);
    [[OH, v.header, 'header field'], [OL, v.line, 'line item field']].forEach(([w, have, kind]) => w.forEach(([n]) => { const f = have.find(x => x.name === n);
      if (!f) out.push(`${code(n)} is missing (${kind})`); else if (STRIP[n] && f.setup !== 'manual') out.push(`${code(n)}: setup type ${m('manual')}, only a template can find it`); else if (!STRIP[n] && (f.setup !== 'auto' || f.ext !== n)) out.push(`${code(n)}: setup type ${m('auto')} with the default extractor ${m(n)}`); }));
    if (!out.length && v.status !== 'ACTIVE') out.push('The schema is not active yet'); return out;
  }
  // what the samples of the template show: [right, text]
  const FORM = { 'larkmoor-1': 'old form', 'larkmoor-2': 'new form' };
  function shown(form) {
    const t = tpl2(); if (!t) return [[false, `There is no template ${m(TPL)} for ${m(SCH2)} yet`]]; const l = (t.docs || []).filter(a => a.k && a.k.form === form); if (!l.length) return [[false, `The template has no sample of the ${FORM[form]}`]];
    return Object.entries(STRIP).map(([n, slot]) => { const k = l.map(a => a.k).filter(x => x.an[n]).pop(); return [!!k && k.an[n] === slot, `${FORM[form]}: ${code(n)} ${!k ? 'has no box on the page' : k.an[n] === slot ? 'has its place' : 'has a box around another text'}`]; });
  }
  const fixedId = t => { const v = DAI.ver(sch2(), t.ver); const f = v && v.header.find(x => x.name === 'senderId'); return f && t.fields[f.id] ? String(t.fields[f.id].fixed || '').trim() : ''; };
  const dayFirst = () => { const t = tpl2(); return !!t && (t.docs || []).some(a => a.k && a.k.dm === 'dmy'); };
  const byTpl = d => { const t = tpl2(); return !!t && d.tpl === t.id; }; const good = d => !!d && !wrong(d).length;
  // orders that were read after the last activation of the template
  const again = n => orders(ORD(n), d => byTpl(d) && (!tpl2().at || d.created >= tpl2().at))[0]; const goT = tab => at('default', () => { if (tab) DAI.ui.tplTab = tab; const t = tpl2(); return t ? `templates/${t.id}` : 'templates'; });
  const UP2 = `Document Type ${m('Purchase Order')}, Schema ${m(SCH2)}`; const DOWN = n => sample(ORD(n));
  PR.chal('chal-dai-template', { area: 'docai', title: "D2 · A template learns one customer's order form", level: 'Intermediate', mins: 60, book: note('SAP Document AI book: Models, extractors, schemas and templates', 'sap-document-ai-concepts-and-document-types'),
    docs: [help('template-best-practices', 'best practices for templates'), help('create-template-from-document-extraction-results', 'create a template from results'), help('add-documents-and-activate-deactivate-template', 'samples of a template'), help('add-template', 'fixed values and extraction methods')], go: '#/document-ai/documents',
    goal: 'Larkmoor Hotels orders training material from Acme Learning, always on the same form. Two things on it no model can guess: a strip without any labels, and dates that look American but are British. Teach a <b>template</b> the form, so that the next orders are read completely without a hand, and keep it working when the customer changes the form.',
    about: `The sales app needs this from every order:${table('Header fields', OH)}${table('Line item fields', OL)}The app uses the names. The results show the labels, for example Buyer ID for ${code('senderId')}.<br><br>Our number for Larkmoor Hotels is ${code(CUST)}. No order prints it.<br><br>Under the title stands a strip without labels. Larkmoor explained it on the phone: first the <b>cost center</b>, then the hotel, then the <b>unloading point</b>.`,
    use: [['Subaccount', m(L.aidev)], ['SAP Document AI instance', `${m('doc-ai')} (already there)`], ['Service key', null], ['Client', m('default')], ['Open the app', `${m(L.aidev)} › Instances and Subscriptions › SAP Document AI › Go to Application`], ['Schema', `${m(SCH2)}, a copy of ${m('SAP_purchaseOrder_schema')} with two more fields`], ['Template', m(TPL)], ['Orders', `${[1, 2, 3, 4, 5, 6].map(DOWN).join('<br>')}<br>${sample(RIV)}`]],
    hints: ['A machine learning model knows what an order date is, but not where Larkmoor hides its cost center. A template does not understand anything. It remembers one page: where a value stood, and how a date was written. So ask yourself which page shows it the most.',
      `<b>Schema Configuration</b> › ${m('SAP_purchaseOrder_schema')} › <b>Copy</b>, then <b>Add</b> under Header Fields. In a document: <b>Edit</b>, draw a box around the text on the page, choose the field, <b>Apply</b>, <b>Save</b>, then <b>Create Template</b> or <b>Add to Template</b>. Fixed values: <b>Template</b> › your template › Extraction Fields › <b>Edit</b>. An active template can't be changed, deactivate it first. The raw value of a field shows when you hover over its name.`,
      list(`Download ${DOWN(1)} and ${DOWN(2)} and open them.`, `<b>Schema Configuration</b> › ${m('SAP_purchaseOrder_schema')} › <b>Copy</b> › Name ${m(SCH2)}. Header Fields › <b>Add</b>: ${m('costCenter')}, Data Type ${m('string')}, Setup Type ${m('manual')}. The same for ${m('unloadingPoint')}. <b>Activate</b>.`,
        `Document › <b>+</b> › ${UP2}, no template › add both files › <b>Confirm</b>.`, `Order 2 is the better sample: three rows, and 18/11/2026 can only be day/month/year. Open it › <b>Edit</b> › draw a box around ${code('4410')} › ${m('costCenter')} › <b>Apply</b>. The same for ${code('Dock 3')} and ${m('unloadingPoint')}. Correct Delivery Date (${m('deliveryDate')}) to ${code('2026-12-02')} › <b>Save</b>.`,
        `<b>Create Template</b> › Name ${m(TPL)}. In the template: <b>Extraction Fields</b> › <b>Edit</b> › Fixed Value ${code(CUST)} for ${m('senderId')} › <b>Save</b> › <b>Activate</b>.`, `Download ${DOWN(3)} and upload it with ${UP2}, Template ${m(TPL)}.`,
        `Upload ${DOWN(4)} and ${sample(RIV)} with the template <b>Detect automatically</b>. Then open order 4 and hover over Delivery Date: the raw value is ASAP.`, `Upload ${DOWN(5)} with the template ${m(TPL)}: ${m('costCenter')} reads ${code('0103')}, the number of the hotel.`,
        `<b>Template</b> › ${m(TPL)} › <b>Deactivate</b>. Open order 5 › <b>Edit</b> › double-click the box around ${code('0103')} and delete it › draw a box around ${code('4402')} for ${m('costCenter')} and around ${code('Dock 1')} for ${m('unloadingPoint')} › <b>Save</b> › <b>Add to Template</b> › <b>Add</b>.`, `<b>Activate</b> the template, then upload ${DOWN(6)} and ${DOWN(3)} with it.`)],
    steps: [
      { t: 'Read two orders like a person', d: `Download ${DOWN(1)} and ${DOWN(2)} and open them. Where are cost center and unloading point? In which month did Larkmoor write order 1?`, ok: x => [1, 2].every(n => x.did('dai-sample', e => e.file === ORD(n))), live: x => [1, 2].map(n => [x.did('dai-sample', e => e.file === ORD(n)), ORD(n)]) },
      { t: 'A schema for customer orders', d: `${L.aidev} › SAP Document AI, client default: ${m(SCH2)} is a copy of ${m('SAP_purchaseOrder_schema')}. It has two more header fields, ${m('costCenter')} and ${m('unloadingPoint')}, which only a template can fill. The schema is active.`, go: at('default', () => (sch2() ? `schemas/${sch2().id}` : 'schemas')), ok: () => !gaps2(sch2()).length, live: () => gaps2(sch2()).slice(0, 6).map(t => [false, t]) },
      { t: 'First without a template', d: `Upload both orders: ${UP2}, no template. Compare the results with the pages.`, go: at('default', 'documents/upload'), ok: () => [1, 2].every(n => orders(ORD(n), d => !d.tpl).length), live: () => [1, 2].map(n => { const d = orders(ORD(n), z => !z.tpl)[0]; return d ? [true, `order ${n}: ${OH.length - wrong(d).length} of ${OH.length} fields right`] : [false, `order ${n}: not read without a template yet`]; }) },
      { t: 'The better sample', d: `One of the two orders can teach a template more than the other. SAP names two rules for a sample: at least two line items, and dates after the 12th, because they show which number is the day. Correct this order on its page (<b>Edit</b>), every value with its box, and make the template ${m(TPL)} from it (<b>Create Template</b>).`, go: at('default', 'documents'), ok: () => dayFirst() && shown('larkmoor-1').every(l => l[0]), live: () => [...shown('larkmoor-1'), ...(tpl2() ? [[dayFirst(), dayFirst() ? 'a date shows that the day comes first' : 'no date of the sample shows which number is the day']] : [])] },
      { t: 'What no page says', d: `Our number for Larkmoor is ${code(CUST)}, and it stands on no order. Give the field ${m('senderId')} this fixed value in the template. Then activate the template.`, go: goT('fields'), ok: () => { const t = tpl2(); return !!t && fixedId(t) === CUST && t.status === 'ACTIVE'; }, live: () => { const t = tpl2(); return t ? [[fixedId(t) === CUST, `fixed value of ${code('senderId')}: ${esc(fixedId(t) || 'none')}`], [t.status === 'ACTIVE', `the template is ${t.status}`]] : [[false, 'no template yet']]; } },
      { t: 'The next order needs no hand', d: `Download ${DOWN(3)} and upload it: ${UP2}, Template ${m(TPL)}. All seven header fields are right, and you typed nothing.`, go: at('default', 'documents/upload'), ok: () => orders(ORD(3), byTpl).some(good), live: () => { const d = orders(ORD(3), byTpl)[0]; return d ? orderLive(3, d) : [[false, 'order 3: not read with the template yet']]; } },
      { t: 'The app finds the template', d: `In the inbox nobody sorts orders by customer. Download ${DOWN(4)} and an order of another customer, ${sample(RIV)}. Upload both with the template <b>Detect automatically</b>.`, go: at('default', 'documents/upload'), ok: () => orders(ORD(4), d => 'tplDetected' in d && byTpl(d)).some(good) && orders(RIV, d => 'tplDetected' in d && !d.tpl).length > 0, live: () => { const a = orders(ORD(4), d => 'tplDetected' in d)[0]; const b = orders(RIV, d => 'tplDetected' in d)[0]; return [...(a ? orderLive(4, a, a.tpl ? 'template found' : 'no template found') : [[false, 'order 4: not uploaded with Detect automatically yet']]), b ? [!b.tpl, `${RIV}: ${b.tpl ? 'read with a template' : 'no template fits, read with the default extractors'}`] : [false, `${RIV}: not uploaded with Detect automatically yet`]]; } },
      { t: 'An empty date', d: `Order 4 has no ${m('deliveryDate')} in the results, and the sales team wants to know why. The extraction kept the text of the page: hover over the name of the field.`, go: at('default', () => { const d = orders(ORD(4))[0]; return d ? `documents/${d.id}` : 'documents'; }), ask: 'What did the hotel print as the delivery date?', askl: 'Text on the page', askph: 'for example 01/12/2026',
        answer: v => { const t = String(v).trim().toLowerCase().replace(/[.!"']/g, ''); return /^(asap|a s a p|as soon as possible)$/.test(t) ? true : /\d/.test(t) ? 'There is no date on this order. Look at the raw value of the field.' : false; }, why: 'A field with the data type date takes only a date, so ASAP gives no value. The raw value keeps what stands on the page. An app should show it to a person instead of dropping it.' },
      { t: 'The form has changed', d: `In December Larkmoor starts to use a new form. Download ${DOWN(5)} and upload it with the template ${m(TPL)}. There is no error and no warning. Compare the result with the page.`, go: at('default', 'documents/upload'), ask: 'Which cost center does the template read from order 5?', askl: 'Value in the results', askph: 'for example 4410',
        answer: v => { const d = orders(ORD(5), byTpl)[0]; const all = orders(ORD(5), byTpl).map(z => (z.res.header.find(q => q.name === 'costCenter') || {}).value); const t = String(v).trim(); return !d ? 'Upload order 5 with the template first.' : t === '0103' && all.includes('0103') ? true : t === '4402' ? 'This is the right cost center, on the page. What do the results say?' : false; }, why: `The template looks at the place where the cost center used to be. There the new form prints the number of the hotel. The value looks right, so nobody notices it. Only the confidence is lower than before.` },
      { t: 'Teach it the new form', d: `Deactivate the template, correct order 5 on its page and add it to the template (<b>Add to Template</b>). Activate the template again. Now download ${DOWN(6)}, the next order on the new form, and upload it with the template, together with order 3 on the old form. Both are right without a hand.`, go: goT('docs'), ok: () => { const t = tpl2(); return !!t && t.status === 'ACTIVE' && shown('larkmoor-2').every(l => l[0]) && [3, 6].every(n => good(again(n))); },
        live: () => { const t = tpl2(); return [...shown('larkmoor-2'), ...(t ? [[t.status === 'ACTIVE', `the template is ${t.status}`]] : []), ...[6, 3].flatMap(n => { const d = again(n); return d ? orderLive(n, d) : [[false, `order ${n}: not read since the last activation`]]; })]; } },
    ] });

  /* ===================== D3: a program reads the certificates through the REST API ===================== */
  // The app has a client of its own. Its schema has names and data types only, so the first certificate is read badly, corrected and
  // confirmed; instant learning then reads the next one with the same form (js/dai-learn.js). Another form needs descriptions: version 2.
  const APP = 'goods_receipt'; const HC = FILES[1]; const HC2 = 'certificate-halden-creek-2.pdf'; const BW = FILES[2]; const FOUR = [FILES[0], HC, HC2, BW]; const DIR = '/home/user/projects/goods-receipt'; const REPORT = 'receipts.csv';
  const TODO = { 4500081152: 'check', 4500081190: 'check', 4500081305: 'post', 4500081207: 'check' };
  const app = () => { const h = S.dai && home(); return (h && DAI.clientsOf(h.inst.id).find(c => c.id === APP)) || null; }; const sch3 = () => (app() ? schemaOf(APP, SCH) : null); const ver3 = n => { const s = sch3(); return s && s.versions.find(v => v.v === n); };
  const docs3 = (f, ok) => { const s = sch3(); return s ? store(APP).docs.filter(d => d.schema === s.id && (d.file || d.name) === f && read(d) && (!ok || ok(d))).sort((a, b) => (a.created < b.created ? 1 : -1)) : []; };
  const api = (x, op, f) => x.did('dox-api', e => e.inst === 'doc-ai' && e.op === op && f(e.body || {}, e)); const fields = (d, typed) => { const s = score(d, typed); return `${s.head} of ${HEAD.length} header fields and ${s.rows} of ${WANT[d.file || d.name].l.length} rows right`; };
  const learning = scope => { const h = home(); return !!h && (DOXAPI.settings(h.inst.id, scope, APP) || {}).enableInstantLearning === 'true'; };
  const taught = () => docs3(HC, d => d.truth1 && score(d, true).right)[0]; const prog = d => !/^(swagger|browser|api-client|practice)$/.test(d.via || 'swagger');
  // Take Me There: the Swagger page of the instance, with the operations of the step open
  const swag = (...ops) => () => { const h = home(); return h ? DOXAPI.swagger.show(ops, h.inst) : '#/web'; };
  const spD = () => BAS.spOf(L.devSpace); const goD = () => { const sp = spD(); return sp ? '#/bas/' + sp.id : '#/bas/manager'; };
  // the report of the program: [order, verdict in the file, verdict that is right]
  const report = () => { const sp = spD(); const t = sp && sp.fs && sp.fs[`${DIR}/${REPORT}`]; if (!t) return null; const l = String(t).split('\n'); return Object.entries(TODO).map(([o, want]) => { const line = l.find(z => z.includes(o)) || ''; return [o, (/\b(post|check)\b/i.exec(line) || [''])[0].toLowerCase(), want]; }); };
  const TRUTH = () => ({ extraction: { headerFields: HEAD.map(([name], i) => ({ name, value: WANT[HC].h[i] || null })), lineItems: WANT[HC].l.map(r => LINE.map(([name], i) => ({ name, value: r[i] || null }))) } });
  window.PR_D3_TRUTH = () => copy(JSON.stringify(TRUTH(), null, 2));
  window.PR_D3_D1 = () => { DAI.ensure(); const had = schemaOf('default', SCH); PR_D1_SCHEMA(); toast(had ? `The client default has a schema ${SCH} already` : `The schema ${SCH} with descriptions is in the client default now`); PR.forceDraw(); };
  window.PR_D3_FILES = async () => {
    const sp = spD(); if (!sp) { toast(`Create the dev space ${L.devSpace} first`); return; } DAI.ensure(); BAS.ensureFs(sp);
    for (const f of FOUR) BAS.fs.write(sp, `${DIR}/certificates/${f}`, BAS.binOf(new Uint8Array(await DAI.pdf(DAI.genDoc('custom', f)).arrayBuffer())));
    save(); if (BAS.refreshTree) BAS.refreshTree(sp); PR.forceDraw(); toast(`Four certificates are in ~/projects/goods-receipt/certificates of ${L.devSpace}`);
  };
  const PY = `import csv, glob, json, os, re
from sap_business_document_processing import DoxApiClient

with open('doc-ai-key.json') as f:
    key = json.load(f)
uaa = key['uaa']
client = DoxApiClient(key['url'], uaa['clientid'],
                      uaa['clientsecret'], uaa['url'],
                      polling_sleep=1)

OPTIONS = {
    'clientId': '${APP}',
    'documentType': 'custom',
    'schemaName': '${SCH}',
    'schemaVersion': '2',
}
NUMBER = r'-?\\d+(?:\\.\\d+)?'


def inside(spec, result):
    """False when a number lies outside its limits."""
    limits = re.findall(NUMBER, spec.replace(' - ', ' | '))
    if not limits or not re.fullmatch(NUMBER, result):
        return True  # a text such as "Clear, amber"
    value = float(result)
    if len(limits) == 2:
        return float(limits[0]) <= value <= float(limits[1])
    if spec.startswith('min'):
        return value >= float(limits[0])
    return value <= float(limits[0])


def judge(path):
    doc = client.extract_information_from_document_with_options(
        path, OPTIONS)
    data = doc['extraction']
    head = {f['name']: f['value'] for f in data['headerFields']}
    rows = [{f['name']: f['value'] for f in row}
            for row in data['lineItems']]
    bad = [r['characteristic'] for r in rows
           if not inside(r['specification'], r['result'])]
    fine = head.get('decision') == 'accepted' and not bad
    return [head.get('purchaseOrderNumber'), head.get('decision'),
            'post' if fine else 'check', '; '.join(bad)]


lines = [['file', 'order', 'decision', 'todo', 'reason']]
for path in sorted(glob.glob('certificates/*.pdf')):
    try:
        answer = judge(path)
    except Exception as e:  # the next file must not wait
        answer = ['', '', 'check', str(e)]
    lines.append([os.path.basename(path)] + answer)
    print(*lines[-1], sep=' | ')

with open('${REPORT}', 'w', newline='') as f:
    csv.writer(f).writerows(lines)
`;
  const J = o => pre(JSON.stringify(o, null, 2)); const lib = '<a href="https://pypi.org/project/sap-business-document-processing/" target="_blank" rel="noopener">sap-business-document-processing</a>';
  PR.chal('chal-dai-api', { area: 'docai', title: 'D3 · A program reads the certificates through the API', level: 'Advanced', mins: 100, book: note('SAP Document AI book: Document AI with Python', 'sap-document-ai-tutorial-document-ai-python'),
    docs: [help('api-reference', 'API reference'), help('common-status-and-error-codes', 'status and error codes'), help('instant-learning-premium-edition-best-practices', 'best practices for instant learning')], go: '#/web',
    goal: 'Certificates arrive by mail at night, when nobody sits in front of a screen. So the goods receipt app does everything with the <b>REST API</b> of SAP Document AI: its own client, the schema, uploads, corrections and confirmations. Find out on the way what a confirmation teaches the service, and what only a description can.',
    about: `The first schema of the app has names and data types only: ${link('PR_D1_FILE()', 'quality_certificate_contract.json')}. That is on purpose. A program has to live with wrong values too.<br><br>In ${m('D1')} you described the same fields in the client ${m('default')}. You need these texts in step 10. Skipped D1? ${link('PR_D3_D1()', 'Put the finished schema there')}.<br><br>Swagger UI, API Client, curl or Python: take the tool you like. The steps look at the calls and not at the tool. Only the last step asks for a program.`,
    use: [['Subaccount', m(L.aidev)], ['SAP Document AI instance', `${m('doc-ai')} (already there)`], ['Service key', `${m('doc-ai-key')}: Instances and Subscriptions › doc-ai › the key`], ['Open the app', null], ['Client', `${m(APP)}: you create it`], ['Swagger UI', `Web Browser (product switcher): ${code('tenantuiurl')} + ${code('swagger')} of the key`], ['Schema', `${m(SCH)}, document type ${m('Custom')}`], ['Certificates', FOUR.map(sample).join('<br>')], ['Dev space', `${m(L.devSpace)}, folder ${m('~/projects/goods-receipt')}`]],
    hints: ['Each call does one small thing, and its answer has what the next call needs: a token, an id, a status. When a call is refused, read the message before you change anything. It says which part of the request is wrong.',
      `Groups in Swagger UI: <b>Client</b> › POST /clients. <b>Schema</b> › POST /schemas/import, then …/versions/{version}/activate. <b>Document</b> › POST /document/jobs with file and options, GET /document/jobs/{id}, POST /document/jobs/{id} for the right values, …/confirm. <b>Configuration</b> › POST /configuration: ${code('scope')} says for whom.<br><br>A new version: <b>Schema</b> › POST /schemas/{schemaId}. It starts as a copy of the version before. POST …/versions/2/fields replaces the fields with the same names, and GET /schemas/{schemaId}/versions/{version} answers in exactly the format that this call takes. The text for the whole page is the ${code('schemaDescription')} of the version.`,
      list(`Web Browser: ${code('<uaa.url>/oauth/token?grant_type=client_credentials')}, sign in with ${code('clientid')} and ${code('clientsecret')}, copy ${code('access_token')}. Then open ${code('<tenantuiurl><swagger>')} › <b>Authorize</b> › ${code('Bearer <access_token>')} › <b>Capabilities</b> › GET /capabilities › Try it out › Execute.`,
        `<b>Client</b> › POST /clients:${J({ value: [{ clientId: APP, clientName: 'Goods receipt' }] })}`, `Download ${link('PR_D1_FILE()', 'the contract file')}. <b>Schema</b> › POST /schemas/import: clientId ${m(APP)}, name ${m(SCH)}, choose the file. Copy the ${code('id')}.`,
        `Download ${sample(HC)}. <b>Document</b> › POST /document/jobs with this file and these options:${J({ clientId: APP, documentType: 'custom', schemaName: SCH })}Answer 400. Again with ${code('quality_certificate_contract.json')} as the file: 415. Again with the certificate and ${code('"clientId": "goods-receipt"')}: 422.`,
        `<b>Schema</b> › POST /schemas/{schemaId}/versions/{version}/activate: your id, version ${m('1')}, clientId ${m(APP)}. Upload the certificate again: 201. Copy the ${code('id')}. GET /document/jobs/{id} with extractedValues ${m('true')}, again until the status is DONE.`,
        'Four are wrong: batchNumber, purchaseOrderNumber, expiryDate and decision.', `<b>Configuration</b> › POST /configuration: scope ${m('client')}, clientId ${m(APP)}:${J({ value: { enableInstantLearning: 'true' } })}`,
        `${link('PR_D3_TRUTH()', 'Copy the right values')} (JSON). <b>Document</b> › POST /document/jobs/{id}: the id of the certificate, paste them as the payload › Execute. Then GET /document/jobs/{id} twice, with extractedValues ${m('true')} and ${m('false')}.`,
        `POST /document/jobs/{id}/confirm. Then upload ${sample(HC2)} with the options of before and read it.`,
        `GET /schemas with clientId ${m('default')} and predefined ${m('false')}: copy the id of the schema of D1. GET /schemas/{schemaId}/versions/{version} (its newest version, clientId ${m('default')}): copy the answer. Now with <b>your</b> schema id and clientId ${m(APP)}: POST /schemas/{schemaId}; POST …/versions/2/fields with the copied answer as payload; PUT …/versions/2 with${J({ schemaDescription: TEXT.schema })}then …/versions/2/activate. Upload ${sample(BW)} with ${code('"schemaVersion": "2"')} in the options and read it.`,
        `${link('PR_D3_FILES()', 'Put the four certificates into the dev space')}. Business Application Studio › ${L.devSpace}: save the JSON of the service key as ${code('doc-ai-key.json')} in the folder ${code('goods-receipt')}, and this program as ${code('night_run.py')}:${pre(PY)}Terminal:${pre('cd ~/projects/goods-receipt\npip install sap-business-document-processing\npython3 night_run.py')}`)],
    steps: [
      { t: 'The key opens the API', d: `Everything is in the service key ${m('doc-ai-key')}: where the tokens come from, where the API is, and where its Swagger page is. Get a token and ask the service what it can do (${code('GET /capabilities')}).`, go: '#/web', ok: x => api(x, 'GET /capabilities', (b, e) => e.status === 200), live: x => (api(x, 'GET /capabilities', (b, e) => e.status === 401) ? [[false, '401: no valid token in the header Authorization. Its value starts with the word Bearer.']] : []) },
      { t: 'A client for the app', d: `Every department works in a client of its own, with its own documents, schemas and settings. Create the client ${m(APP)}.`, go: swag('POST /clients'), ok: () => !!app() },
      { t: 'The contract becomes a schema', d: `Import ${link('PR_D1_FILE()', 'quality_certificate_contract.json')} for this client. The schema gets the name ${m(SCH)}.`, go: swag('POST /schemas/import'), ok: () => !!sch3() && !gaps(sch3()).length, live: x => (sch3() ? gaps(sch3()).slice(0, 5).map(t => [false, t]) : [[false, `no schema ${SCH} in the client ${APP} yet`], ...(api(x, 'POST /schemas/import', (b, e) => e.status === 201 && b.client !== APP) ? [[false, 'an import went to another client: look at clientId']] : [])]) },
      { t: 'What the app must expect', d: `Do not activate the schema yet. Let the API refuse three uploads first: ${sample(HC)} with the schema as it is now, a file of a type that nobody reads, and an upload for a client that does not exist. Look at the status and the message. None of the three would work if the app only tried again later. That helps with 429 (too many calls), 500 and 503 (the service has a problem).`, go: swag('POST /document/jobs'),
        ok: x => api(x, 'POST /document/jobs', b => b.inactive) && api(x, 'POST /document/jobs', (b, e) => e.status === 415) && api(x, 'POST /document/jobs', b => b.noClient), live: x => [[api(x, 'POST /document/jobs', b => b.inactive), '400: the schema version is not active'], [api(x, 'POST /document/jobs', (b, e) => e.status === 415), '415: a type of file that the service cannot read'], [api(x, 'POST /document/jobs', b => b.noClient), '422: a client that does not exist']] },
      { t: 'Upload, then ask until it is done', d: `Activate version 1 and upload ${sample(HC)} for the client ${m(APP)}. The answer 201 has an id, but no values: the reading takes some seconds. Ask for the document until its status is ${m('DONE')}.`, go: swag('POST /document/jobs', 'GET /document/jobs/{id}'), ok: x => api(x, 'GET /document/jobs/{id}', b => b.client === APP && b.sample === HC && b.status === 'DONE' && b.extracted) && docs3(HC).length > 0,
        live: x => { const v = ver3(1); const l = [[!!v && v.status === 'ACTIVE', `version 1 of the schema is ${v ? v.status : 'not there'}`]]; const up = app() && store(APP).docs.some(d => (d.file || d.name) === HC); l.push([!!up, up ? 'uploaded' : `${HC}: not uploaded yet`]); if (up) l.push([api(x, 'GET /document/jobs/{id}', b => b.client === APP && b.sample === HC && b.status === 'DONE'), 'read with the status DONE']); return l; } },
      { t: 'Very sure, and wrong', d: 'Compare the eight header values of the answer with the page. Look at the confidence of each value as well.', go: swag('GET /document/jobs/{id}'), ask: 'How many of the eight header values are wrong?', askl: 'Number', askph: 'for example 1',
        answer: v => { const t = String(v).trim().toLowerCase(); return !docs3(HC).length ? `Upload ${HC} and wait until it is read.` : /^(4|four)$/.test(t) ? true : /^(3|three|2|two|1|one)$/.test(t) ? 'There are more. Read the words in front of each number and date on the page: whose order, whose lot, which kind of date? And what does the supplier decide at the end?' : false; },
        why: 'Batch, purchase order, expiry date and decision. The lot is the one of the customer, the order is the one of the supplier, and the date is a retest date. Two of the wrong values have a confidence of 0.97, and a right one has 0.75. So an app cannot sort out errors by the confidence alone.' },
      { t: 'Learning, for this client only', d: `Instant learning takes confirmed documents as examples. It is off by default. Switch on ${code('enableInstantLearning')} for the client ${m(APP)}, and for nobody else: the other departments did not ask for it.`, go: swag('POST /configuration', 'GET /configuration'), ok: () => !!app() && learning('client') && !learning('tenant') && !learning('instance'),
        live: x => { const wide = ['tenant', 'instance'].filter(learning); return [...(app() ? [[learning('client'), `client ${APP}: ${learning('client') ? 'on' : 'off'}`]] : []), ...wide.map(s => [false, `on for the whole ${s}. Delete this setting again (DELETE /configuration, scope ${s})`]), ...(wide.length && api(x, 'POST /configuration', b => b.idle) ? [[false, 'a clientId alone changes nothing: without scope the setting counts for the tenant']] : [])]; } },
      { t: 'Send back what is right', d: `Save the right values for ${m(HC)} (Save Ground Truth): all header fields and all rows, as the app wants them. You can take the answer of the service, correct it and send it back. Rows are replaced as a whole. Dates look like 2026-12-31, numbers like 12.5, and what the page does not say is ${code('null')}. Then read the document twice, with ${code('extractedValues')} true and false.`, go: swag('POST /document/jobs/{id}', 'GET /document/jobs/{id}'),
        ok: x => { const d = taught(); return !!d && [true, false].every(o => api(x, 'GET /document/jobs/{id}', b => b.id === d.id && b.saved && b.original === o)); },
        live: x => { const d = docs3(HC, z => z.truth1)[0]; if (!d) return [[false, 'no corrected values yet']]; const s = score(d, true); const l = [[s.right, `the saved values: ${fields(d, true)}`], ...s.bad.h.concat(s.bad.l).slice(0, 4).map(says)]; if (s.extra) l.push([false, 'there are more rows than on the page']);
          return s.right ? l.concat([[true, 'extractedValues true: what the service read'], [false, 'extractedValues false: what is right']].map(([o, t]) => [api(x, 'GET /document/jobs/{id}', b => b.id === d.id && b.saved && b.original === o), t])) : l; } },
      { t: 'Confirm, and the next one is right', d: `Confirm the document. Four weeks later Halden Creek sends the next delivery with ${sample(HC2)}. Upload and read it. You did not change a word in the schema.`, go: swag('POST /document/jobs/{id}/confirm', 'POST /document/jobs'), ok: x => docs3(HC, d => d.status === 'CONFIRMED' && score(d, true).right).length > 0 && docs3(HC2, d => score(d).right).length > 0 && api(x, 'GET /document/jobs/{id}', b => b.sample === HC2 && b.client === APP && b.status !== 'PENDING'),
        live: () => { const a = taught() || docs3(HC)[0]; const b = docs3(HC2)[0]; return [[!!a && a.status === 'CONFIRMED', `${HC}: ${a ? a.status : 'not read yet'}`], b ? [score(b).right, `${HC2}: ${fields(b)}`] : [false, `${HC2}: not read yet`]]; } },
      { t: 'What a confirmation does not teach', d: `Upload ${sample(BW)}: the example does not help here, because Brennwald uses another form. Descriptions work for every form, and you wrote them in D1. Bring them over with the API: create <b>version 2</b> of the schema, and version 1 stays as it is for the running app. Then read Brennwald's certificate with version 2. Everything is right.`, go: swag('POST /schemas/{schemaId}', 'GET /schemas/{schemaId}/versions/{version}', 'POST /schemas/{schemaId}/versions/{version}/fields'),
        ok: () => { const v = ver3(1); return !!v && v.status === 'ACTIVE' && !v.header.some(f => f.desc) && docs3(BW, d => d.ver >= 2 && score(d).right).length > 0; },
        live: () => { const s = sch3(); if (!s) return []; const v1 = ver3(1); const v = version(s); const d = docs3(BW)[0]; const n = v.header.concat(v.line).filter(f => f.desc).length; const l = []; if (!v1 || v1.status !== 'ACTIVE' || v1.header.some(f => f.desc)) l.push([false, 'version 1 has to stay active and without descriptions']);
          l.push(v.v > 1 ? [v.status === 'ACTIVE', `version ${v.v}: ${v.status}, ${n} fields with a description, ${v.desc ? 'with' : 'without'} a text for the page`] : [false, 'there is no version 2 yet']); if (d) l.push([d.ver > 1 && score(d).right, `${BW}, read with version ${d.ver}: ${fields(d)}`]); if (d && d.ver === 1 && v.v > 1 && v.status === 'ACTIVE') l.push([false, `without ${code('schemaVersion')} an upload gets version 1`]); return l; } },
      { t: 'The night run', d: `${link('PR_D3_FILES()', 'Put the four certificates into the dev space')}: ${code('~/projects/goods-receipt/certificates')} in ${m(L.devSpace)}. Write a program that reads all files of this folder with version 2 of the schema, and that says for each order what to do: ${m('post')} when the supplier accepted the batch and every result lies inside its specification, otherwise ${m('check')}. The answers go into ${code(REPORT)} next to the program, one line for each order. A file that can't be read must not stop the others.`, go: goD,
        ok: () => FOUR.every(f => docs3(f, d => prog(d) && d.ver >= 2 && score(d).right).length > 0) && (report() || [[0, 1, 2]]).every(r => r[1] === r[2]),
        live: () => { const r = report(); return FOUR.map(f => { const d = docs3(f, prog)[0]; return d ? [d.ver >= 2 && score(d).right, `${f}: read by a program with version ${d.ver}, ${fields(d)}`] : [false, `${f}: not read by a program yet`]; }).concat(r ? r.map(([o, is, want]) => [is === want, `${REPORT}, order ${o}: ${is || 'no post or check in its line'}`]) : [[false, `no file ${REPORT} in ~/projects/goods-receipt yet`]]); },
        note: `SAP has a library for Python: ${lib}. Its usual functions for uploads have no place for a schema version. Look for the ones that take the options as they are.` },
    ] });

  PR.KD = { SCH, HEAD, LINE, FILES, WANT, TEXT, score, gaps, contract, home, store, newest, SCH2, TPL, CUST, OH, WANT2, ORD, wrong, gaps2, shown, tpl2, APP, HC, HC2, BW, FOUR, DIR, REPORT, TODO, TRUTH, PY, sch3, docs3 };
})();
