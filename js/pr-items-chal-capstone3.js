/* Practice challenges, the capstones (area 'capstone'), part 3: supplier invoices from the mail to SAP S/4HANA without typing.
   SAP Document AI reads the PDF files that arrive in a mailbox. An extension workflow asks the CAP app invoice-desk, which compares the
   values with the purchase order, the goods receipts and the earlier invoices in SAP S/4HANA, and posts what fits. Everything else waits
   for a person, and Joule explains why. Two invoices are traps: one gives orders to AI assistants in its remark, one names a new bank account.
   The project files stand in js/pr-cap3-files.js, the invoices and the mailbox in js/dai-invoices.js, the APIs in js/s4-odata.js.
   Checks read the test runs of the project, the deployed files (BAS.store().cfApps), the table of the app in SAP HANA Cloud, the workspace
   of SAP Document AI (DAW.ws()), the postings in SAP S/4HANA (S4API.posted()) and the talks with the agent (events 'joule').
   Sources: SAP Architecture Center (Document Processing with SAP Document AI), SAP Help (channels, extension workflows, expressions,
   APIs of SAP S/4HANA for purchase orders, material documents, supplier invoices and bank details), capire (consuming services). */
'use strict';
(function () {
  if (!window.PR || !PR.KC2 || !PR.C3F) return;
  const L = PR.L, F = PR.C3F, m = PR.m; const { code, pre, prog, list, bullets, link, goTo, form, sec, help, ds } = PR.KC2.UI;

  /* ---------- the places and the names ---------- */
  const BASD = '#/bas/manager', W = p => `#/document-ai/workspace/${p}`, S4P = p => `#/s4cloud/${p}`, DESTA = '#/cockpit/sa/sa-ai/destinations';
  const PRJ = 'invoice-desk', ROOT = `/home/user/projects/${PRJ}`, APP = `${PRJ}-srv`, ORG = 'acme-learning_ai-dev', ME = 'learner@example.com', CF = 'https://api.cf.eu10-004.hana.ondemand.com';
  const URL0 = `https://acme-learning-ai-dev-dev-${APP}.cfapps.eu10.hana.ondemand.com`, CHECK = '/odata/v4/document/check';
  const APIS = ['CE_PURCHASEORDER_0001', 'API_MATERIAL_DOCUMENT_SRV', 'API_SUPPLIERINVOICE_PROCESS_SRV'], BP = 'API_BUSINESS_PARTNER', S4 = 'S4HANA';
  const SCHEMA = 'supplier_invoice_schema', OUT = 'invoice_desk', INBOX = 'invoice_mail', WF = 'invoice_check', DDEST = 'DOC_AI_INVOICE_DESK', MDEST = 'DOC_AI_AP_MAILBOX', PROBE = 'nordic-88190.pdf';
  const DAIH = 'SAP_DOCUMENT_AI/5fa7265b9ff64d73bac7cec61ee55ae6/', S4H = 'SAP_S4HANA_ON-PREMISE/'; const saa = () => Cockpit.SA('sa-ai');
  const hlp = (p, t) => `<a href="https://help.sap.com/docs/${p}.html" target="_blank" rel="noopener">${t}</a>`;

  /* ---------- the solution: commands, configuration and texts ---------- */
  const IMPORT = ids => ids.map(id => `cds import api/${id}.edmx --as cds`).join('\n');
  const entry = id => Object.assign({ kind: id.startsWith('CE_') ? 'odata' : 'odata-v2', model: `srv/external/${id}` }, id === APIS[2] ? { csrf: true } : {}, { '[production]': { credentials: { destination: S4, path: S4API.APIS[id].path } } });
  const CONFIG = ids => ids.map(id => `"${id}": ${JSON.stringify(entry(id), null, 2)}`).join(',\n');
  const LOGIN = `cf login -a ${CF} --sso`, ADD = 'cds add hana,xsuaa,destination,mta\nnpm install', DKEY = `cf create-service-key ${PRJ}-auth docai\ncf service-key ${PRJ}-auth docai`, KNOCK = `curl -I ${URL0}/csrf-token`;
  const PO_DESC = 'Number of our purchase order. Suppliers print it as Your order or Ihre Bestellung. Not the order number of the supplier.', ITEM_DESC = 'Item number of our purchase order for this line, printed as PO item or Best.-Pos. Not the article number.';
  const PAYLOAD = '{\n  "documentId": "${start.getDocumentId()}",\n  "invoice": ${result.getSimpleResultAsString()}\n}';
  const IF_OK = 'desk.getResponseJson().get("documentStatus") == "confirmed"', IF_NO = 'desk.getResponseJson().get("documentStatus") == "rejected"', WHYNOT = '${desk.getResponseJson().get("reason")}';

  /* ---------- the project in the dev space ---------- */
  const edmx = ids => Object.fromEntries(ids.map(id => [`api/${id}.edmx`, S4API.edmx(id)]));
  const mine = () => { const sp = ds(); return sp && sp.fs ? Object.fromEntries(Object.entries(sp.fs).filter(([k]) => k.startsWith(ROOT + '/') && !/node_modules|\/gen\/|\/mta_archives\//.test(k))) : {}; };
  const textOf = f => { const x = mine()[`${ROOT}/${f}`]; return typeof x === 'string' ? x : x ? x.text : ''; };
  const put = o => { const sp = ds(); if (!sp) { toast(`Create the dev space ${L.devSpace} first`); return null; } BAS.ensureFs(sp); Object.entries(o).forEach(([f, t]) => BAS.fs.write(sp, `${ROOT}/${f}`, t)); save(); if (BAS.refreshTree) BAS.refreshTree(sp); PR.forceDraw(); return sp; };
  const run = async lines => { const sp = ds(), T = BAS.term, t = sp.terms[sp.terms.length - 1]; for (const c of lines) { T.print(sp, t, `$ ${c}`, 'cmd'); await new Promise(r => T.sh(sp, t, c, r)); } save(); };
  // the destination to SAP S/4HANA: its team has set it up, with a technical user for this app
  const s4dest = () => { const sa = saa(); sa.dests = sa.dests || []; if (!sa.dests.some(d => d.name === S4)) sa.dests.push({ name: S4, type: 'HTTP', url: `https://${S4API.HOST}`, proxy: 'Internet', auth: 'BasicAuthentication', desc: 'SAP S/4HANA, technical user of the invoice desk', props: [], labels: [], f: { User: S4API.USER, Password: S4API.PASSWORD } }); };
  const starter = async () => {
    const sp = ds(); BAS.ensureFs(sp); Object.keys(sp.fs).filter(f => f.startsWith(ROOT + '/')).forEach(f => { delete sp.fs[f]; }); BAS.capInit(sp, ROOT, PRJ);
    const pkg = BAS.pkgOf(sp, ROOT); pkg.scripts.test = 'cds test'; pkg.devDependencies['@cap-js/cds-test'] = '^0.4'; pkg.cds = { requires: { auth: { kind: 'mocked', users: { docai: { roles: ['system-user'] }, amira: { roles: ['Accountant'] } } } } }; BAS.setPkg(sp, ROOT, pkg);
    put(Object.assign({}, F.START, edmx(APIS))); BAS.term.newTerm(sp, ROOT); await run(['npm install']); PR.forceDraw();
  };
  const config = ids => { const sp = ds(), pkg = BAS.pkgOf(sp, ROOT); pkg.cds = pkg.cds || {}; pkg.cds.requires = pkg.cds.requires || {}; ids.forEach(id => { pkg.cds.requires[id] = Object.assign({}, pkg.cds.requires[id], entry(id)); }); BAS.setPkg(sp, ROOT, pkg); save(); };
  // steps 1 to 3 in the terminal, with the finished program
  const whole = async () => {
    await starter(); s4dest(); await run(IMPORT(APIS).split('\n')); put(F.DONE); config(APIS); await run(['npm test']);
    const { c, space } = BAS.cfTarget(ds()); if (!c.user || !space || c.org !== ORG) await run([`cf login -a ${CF} -u ${ME} -p practice -o ${ORG} -s dev`]);
    await run([...ADD.split('\n'), 'cds up']); PR.forceDraw(); toast(rec() ? `${APP} runs in the space dev` : `The deployment of ${APP} has failed. The terminal shows why`);
  };
  const ask1 = (text, fn) => { const sp = ds(); if (!sp) return toast(`Create the dev space ${L.devSpace} first`); BAS.ensureFs(sp); if (!Object.keys(mine()).length) return fn(); confirmDlg(`Replace ${PRJ}?`, `The folder ${code('~/projects/' + PRJ)} exists. ${text}`, fn, 'Replace', true); };
  window.PR_CS3_FILES = () => ask1('Its files are replaced by the ones that your colleague has prepared.', () => { toast(`Putting ${PRJ} into ${L.devSpace} …`); return starter().then(() => toast(`The project is in ~/projects/${PRJ}`)); });
  window.PR_CS3_APP = () => ask1('Its files are replaced by the finished app, and it is deployed.', () => { toast(`Building ${PRJ}, testing and deploying it: about half a minute …`); return whole(); });
  window.PR_CS3_CODE = part => {
    if (!textOf('package.json')) return toast(`Put the project ${PRJ} into ${L.devSpace} first`);
    if (part !== 'bank') return put(part === 'rules' ? { 'srv/match.js': F.DONE['srv/match.js'] } : F.DONE) && toast(part === 'rules' ? 'srv/match.js has the finished rules' : 'The finished files are in the project');
    const now0 = { 'srv/s4.js': textOf('srv/s4.js'), 'srv/match.js': textOf('srv/match.js') }; const next = F.withBank(now0); if (Object.keys(next).some(f => next[f] === now0[f])) return toast('Your files look different from the ones here. Take the three pieces from the third hint'); put(next); toast('The new rule is in srv/match.js, the bank accounts are in srv/s4.js');
  };
  window.PR_CS3_SCHEMA = () => { DAI.download(`${SCHEMA}.json`, F.START[`document-ai/${SCHEMA}.json`], 'application/json'); toast(`Downloaded ${SCHEMA}.json`); };
  window.PR_CS3_BANK = () => { if (!textOf('package.json')) return toast(`Put the project ${PRJ} into ${L.devSpace} first`); if (put(Object.assign({}, F.BANK, edmx([BP])))) toast('The new tests, the API and its practice data are in the project'); };
  window.PR_CS3_TUESDAY = () => { const r = rec(); if (!r || !/bankAccounts?/.test(String((r.files || {})[`${r.root}/srv/match.js`] || ''))) return toast('Deploy the new rule first. Without it, the next invoice goes through as well'); APMAIL.arrive(APMAIL.TUESDAY); PR.forceDraw(); toast('A new mail of Vela Hydraulics is in the mailbox. The channel fetches it within five minutes, or at once with Fetch Emails Now'); };

  /* ---------- what the checks read: the tests ---------- */
  const titles = t => [...t.matchAll(/\bit\('([^']+)'/g)].map(z => z[1]); const TF = { rules: 'test/match.test.js', service: 'test/service.test.js', bank: 'test/bank.test.js' };
  const T = { rules: titles(F.START[TF.rules]), service: titles(F.START[TF.service]), bank: titles(F.BANK[TF.bank]) }; const lastOf = n => String(n).split(' › ').pop();
  // the newest run of a test file: which of its given tests did not pass?
  const ran = (x, k) => { const e = x.evs('test-run').filter(e => e.root === ROOT && e.names.some(n => n === TF[k] || T[k].includes(lastOf(n)))).pop(); if (!e) return null; const seen = e.names.map(lastOf); return { crash: e.failed.includes(TF[k]), bad: T[k].filter(t => !seen.includes(t) || e.failed.includes(t)) }; };
  const pass = (x, k) => { const r = ran(x, k); return !!r && !r.bad.length; };
  const testLines = (x, k) => { const r = ran(x, k), n = T[k].length; if (!r) return [[false, `${code(TF[k])}: not run yet`]]; if (r.crash) return [[false, `${code(TF[k])} could not even start. The terminal says why`]]; return [[!r.bad.length, `${code(TF[k])}: ${n - r.bad.length} of ${n} tests pass${r.bad.length ? `. Next: <i>${esc(r.bad[0])}</i>` : ''}`]]; };
  const wants = (files, id, profile) => { try { return (CAP.conf(files, ROOT, profile, {}).requires || {})[id]; } catch (e) { return null; } };

  /* ---------- the deployed app, its doors and its table ---------- */
  const rec = () => Object.values((window.BAS ? BAS.store() : { cfApps: {} }).cfApps).find(r => r.name === APP && r.org === ORG);
  const appOf = r => { const sp = r && ((saa() || {}).cf || { spaces: [] }).spaces.find(s => s.name === r.space); return sp && sp.apps.find(a => a.id === r.id); };
  const runs = r => { const a = appOf(r); return !!a && a.state === 'Started' && !a.crash; };
  const service = (files, op) => { try { return Object.values(CAP.model(files).services).find(s => s.ops[op]); } catch (e) { return null; } };
  // who gets in: a program, an accountant, a person without the role, nobody
  const door = (files, op) => { const s = service(files, op); return s ? [{ id: 'system', roles: ['system-user', 'internal-user'] }, { id: ME, roles: ['Accountant'] }, { id: ME, roles: [] }, {}].map(u => new CAP.User(u)).map(u => +(!CAP.checkService({ authKind: 'xsuaa' }, s, u) && !CAP.check(s.ops[op].a, op, u))).join('') : ''; };
  const doors = files => [[door(files, 'check') === '1000', `The door for documents is open for programs only`], [['waiting', 'release'].every(o => door(files, o) === '0100'), 'The door for payables is open for accountants only']];
  const reach = (r, id) => { const c = wants(r.files, id, 'production'), k = (c || {}).credentials || {}; const d = (saa().dests || []).find(x => x.name === k.destination); return !!c && !!d && d.url.includes(S4API.HOST) && String(k.path || '').replace(/^\/?|\/+$/g, '') === S4API.APIS[id].path.replace(/^\//, '') && (id !== APIS[2] || !!c.csrf); };
  const whyNot = (r, id) => { const c = wants(r.files, id, 'production'), k = (c || {}).credentials || {}; return !c ? 'is not in package.json' : !k.destination ? 'has no destination in production' : !(saa().dests || []).some(x => x.name === k.destination && x.url.includes(S4API.HOST)) ? `has a destination that does not lead to SAP S/4HANA` : String(k.path || '').replace(/^\/?|\/+$/g, '') !== S4API.APIS[id].path.replace(/^\//, '') ? 'has another path than in the README' : 'does not fetch a CSRF token'; };
  // PAYABLES_INVOICES in the HDI container of the app
  const table = () => { const i = (saa().insts || []).find(z => z.name === `${PRJ}-db`); const hi = i && i.schema && typeof HC !== 'undefined' && HC.inst(i.hana); const sc = hi && HC.db(hi).schemas[i.schema]; return sc && sc.tables.PAYABLES_INVOICES; };
  const rows = () => { const t = table(); return t ? t.rows.map(r => Object.fromEntries(t.cols.map((c, n) => [c.name, r[n]]))) : []; };
  const posts = (x, no) => S4API.posted().filter(v => v.ref === no && !v.rev && x.since(v.at));

  /* ---------- the workspace of SAP Document AI ---------- */
  const NONE = { docs: [], schemas: [], channels: [], workflows: [], execs: [] }; const ws = () => { try { return DAW.ws() || NONE; } catch (e) { return NONE; } };
  const destOf = c => (saa().dests || []).find(d => d.name === c.dest); const leads = c => { const d = c && destOf(c); return !!d && !!rec() && DST.app(d) === rec(); };
  const outCh = () => { const l = ws().channels.filter(c => c.dir === 'Outbound' && leads(c)); return l.find(c => c.status === 'Active') || l[0]; };
  const tokenOf = c => { const d = c && destOf(c); return d ? (d.auth === 'OAuth2ClientCredentials' ? DST.look(saa(), d, '') : { err: `The authentication of ${d.name} is ${d.auth}: your app needs a token of ${PRJ}-auth` }) : { err: '' }; };
  const knocked = x => x.evs('cap-req').some(e => e.app === APP && e.m === 'HEAD' && /\/csrf-token\/?$/.test(e.url) && e.st === 200 && e.csrf);
  const schema = () => { const l = ws().schemas.filter(s => (s.versions || []).some(v => DAW.fields(v.entities).some(f => f.name === 'supplierNumber'))); return l.find(s => s.name === SCHEMA) || l[0]; };
  const verOf = s => (s ? DAW.activeVers(s).pop() || s.versions[s.versions.length - 1] : null); const field = (v, n, table0) => !!v && DAW.fields(v.entities).some(f => f.name === n && (table0 ? f.parent && f.parent.name === table0 : !f.parent || f.parent.kind !== 'table'));
  const docOf = (x, f) => ws().docs.find(d => d.name === f && x.since(d.created)); const busy = d => ['open', 'inProgress'].includes(d.status);
  const flat = l => (l || []).flatMap(n => [n, ...flat(n.body), ...(n.branches || []).flatMap(b => flat(b.nodes)), ...flat(n.dflt)]); const chan = id => ws().channels.find(c => c.id === id);
  const flow = () => { const l = ws().workflows.filter(w => w.type === 'Extension' && flat(w.nodes).some(n => n.kind === 'externalCall' && leads(chan(n.cfg.ch)))); return l.find(w => w.status === 'Active') || l[0]; };
  const hooked = (v, t) => !!v && !!flow() && (v.out.exts || []).some(e => e.type === t && e.target === 'Workflow' && e.ref === flow().id); const exeOf = d => ws().execs.find(e => e.docId === d.id);
  // the values of the test invoice that differ from the page: [name, read, right]
  const HEAD = { supplierNumber: '10300022', invoiceNumber: '88190', purchaseOrder: '4500004498', currency: 'EUR', netAmount: 410, taxAmount: 0, grossAmount: 410 }, LINE = { item: '10', quantity: 100, unitPrice: 4.1, amount: 410 };
  const wrong = d => { const v = DAW.simple(d); const bad = (o, w) => Object.keys(w).filter(k => String((o || {})[k] ?? '') !== String(w[k])).map(k => [k, (o || {})[k], w[k]]); return [...bad(v, HEAD), ...bad((v.lines || [])[0], LINE)]; };
  // Monday's mail: file, invoice number, and what has to happen
  const MONDAY = [['nordic-88213.pdf', '88213', 'posted'], ['meridian-2611.pdf', '2611', 'posted'], ['vela-30533.pdf', '30533', 'posted'], ['brightline-4471.pdf', '4471', 'waiting'], ['vela-30517.pdf', '30517', 'waiting'], ['helios-7720.pdf', '7720', 'waiting'], ['castor-1094.pdf', '1094', 'review'], ['nordic-88213-copy.pdf', '88213', 'rejected']];
  const DOCST = { posted: 'confirmed', waiting: 'confirmed', review: 'reviewNeeded', rejected: 'rejected' };
  // what happened to a file: posted, waiting, review or rejected, and how far it is
  const fate = (x, [f, no]) => { const d = docOf(x, f); if (!d) return { st: '', why: 'has not arrived' }; if (busy(d)) return { st: '', why: 'is being read' }; const r = rows().find(z => z.DOCUMENTID === d.id); if (d.status === 'failed') return { st: '', why: `failed: ${((d.msgs || [])[0] || {}).msg || ''}` }; if (!r) return { st: '', why: 'did not reach your app' };
    return DOCST[r.STATUS] !== d.status ? { st: '', why: `your app says ${r.STATUS}, but the document is ${DAW.stText(d.status)}` } : { st: r.STATUS, why: r.REASON || '', by: r.DECIDEDBY, n: posts(x, no).length }; };
  // decisions of a person that come later in the exercise count too
  const good = (x, z) => { const f = fate(x, z); return z[2] === 'posted' ? f.st === 'posted' && f.n === 1 : f.st === z[2] || (['waiting', 'review'].includes(z[2]) && f.st === 'posted' && f.n === 1 && (z[2] === 'review' || f.by !== 'rules')); };
  const inbox = () => { const l = ws().channels.filter(c => APMAIL.of(c)); return l.find(c => c.status === 'Active') || l[0]; };
  const group = (x, st, one, many) => { const l = MONDAY.filter(z => z[2] === st), ok = l.filter(z => good(x, z)); return [[ok.length === l.length, `${ok.length} of ${l.length} ${l.length === 1 ? one : many}${ok.length ? `: ${ok.map(z => z[1]).join(', ')}` : ''}`], ...l.filter(z => !good(x, z)).filter(z => docOf(x, z[0])).slice(0, 3).map(z => { const f = fate(x, z); return [false, `${code(z[0])} ${f.st ? `is ${f.st}${f.why ? `: <i>${esc(f.why)}</i>` : ''}` : esc(f.why)}`]; })]; };
  const CASTOR = '4500004534'; const bodies = x => ws().docs.filter(d => /_body\.txt$/.test(d.name) && x.since(d.created)); const isAt = x => x.r.started;

  /* the checks for the browser tests and for the steps with Joule */
  PR.KC3 = { ROOT, APP, APIS, BP, URL0, CHECK, SCHEMA, OUT, INBOX, WF, DDEST, MDEST, PROBE, IMPORT, CONFIG, ADD, DKEY, KNOCK, PO_DESC, ITEM_DESC, PAYLOAD, IF_OK, IF_NO, WHYNOT, T, MONDAY, rec, rows, posts, fate, ran, wrong, whole, starter, s4dest };
  void isAt; void CASTOR; void bodies; void hlp; void S4H; void DAIH; void S4P; void help; void form; void list; void bullets; void sec; void pre; void prog; void goTo; void W; void DESTA; void BASD; void LOGIN; void runs; void doors; void reach; void whyNot; void outCh; void tokenOf; void knocked; void verOf; void field; void hooked; void exeOf; void inbox; void group; void testLines; void pass; void schema; void link;
})();
