/* Practice challenges, track "Document AI" of the plan "SAP GenAI developer plan for MyBTP" (area 'docai').
   D1: one schema with generative AI reads the quality certificates of three suppliers (js/dai-samples.js). The names and data types
   of the fields are given, the descriptions are the work of the learner; js/dai-gen.js is the practice model that reads them.
   Checks read the store of the Document AI app (S.dai): the schema, and the newest extraction of each certificate. A value counts only
   when the extraction found it (x.ed marks values typed by hand).
   Sources: SAP Help, SAP Document AI: best practices for schemas, generative AI and tables, list of values, setup types,
   confirm documents. */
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
  // what is wrong in one extraction: [name, value, typed by hand, row]
  function score(d) {
    const w = WANT[d.file || d.name]; const bad = { h: [], l: [] }; if (!w || !d.res) return null; const val = (l, n) => (l || []).find(x => x.name === n) || { value: null };
    HEAD.forEach(([n], i) => { const x = val(d.res.header, n); if (x.ed || x.value == null || !same.string(x.value, w.h[i])) bad.h.push([n, x.value, x.ed]); });
    w.l.forEach((r, i) => LINE.forEach(([n], c) => { const x = val(d.res.lines[i], n); if (x.ed || x.value == null || !HOW[n](x.value, r[c])) bad.l.push([n, x.value, x.ed, i + 1]); }));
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

  PR.KD = { SCH, HEAD, LINE, FILES, WANT, TEXT, score, gaps, contract, home, store, newest };
})();
