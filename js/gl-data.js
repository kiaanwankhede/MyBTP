/* Practice data for table predictions: supplier invoices of Acme Learning without a purchase order. Accounts payable gives each
   one a G/L account by hand. The rows come from a small seeded generator, so that files of any size can be made again at any
   time and are never stored: GLD.table('posted' | 'open' | 'history') returns the columns, GLD.csv(name) the file and
   GLD.truth(name) the right account of each invoice (also of the ones that somebody booked wrongly).
   Suppliers, people, accounts and amounts are made up. */
'use strict';
(function () {
  const GLD = window.GLD = {};
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // chart of accounts: name and the commitment item that posting derives from the account
  const ACC = GLD.ACC = {
    213000: ['IT Equipment', 'CI-CAPEX-IT'], 400100: ['Course Materials', 'CI-COURSE'], 400200: ['Shipping of Course Materials', 'CI-COURSE-SHIP'], 416100: ['Electricity', 'CI-ENERGY'], 416200: ['Water and Sewage', 'CI-WATER'], 416300: ['Heating', 'CI-HEATING'],
    417000: ['Consulting', 'CI-CONSULT'], 417200: ['External Trainers', 'CI-TRAINERS'], 417300: ['Translations', 'CI-TRANSLATE'], 451000: ['Building Repairs', 'CI-REPAIRS'], 451200: ['IT Maintenance', 'CI-IT-MAINT'], 470000: ['Office Rent', 'CI-RENT'], 470200: ['Cleaning', 'CI-CLEANING'],
    470500: ['Seminar Room Rent', 'CI-ROOMS'], 473110: ['Postage and Parcels', 'CI-POST'], 473120: ['Telephone', 'CI-PHONE'], 473130: ['Data Lines', 'CI-DATA'], 474210: ['Flights', 'CI-FLIGHTS'], 474220: ['Hotels', 'CI-HOTELS'], 474230: ['Rail Travel', 'CI-RAIL'], 474500: ['Event Catering', 'CI-CATERING'],
    476000: ['Office Supplies', 'CI-OFFICE'], 476100: ['Low-Value IT Supplies', 'CI-IT-SMALL'], 476300: ['Software Licenses', 'CI-LICENSES'], 476500: ['Employee Training', 'CI-EMP-TRAIN'], 476800: ['Insurance', 'CI-INSURANCE'], 477000: ['Advertising', 'CI-ADS'], 477100: ['Trade Fairs', 'CI-FAIRS'], 478000: ['Legal Fees', 'CI-LEGAL'], 478100: ['Audit Fees', 'CI-AUDIT'], 446500: ['Childcare Allowance', 'CI-CHILDCARE'],
  };
  const CC = { train: ['4210 Training Berlin', '4220 Training Vienna', '4230 Training Lisbon'], dev: ['4300 Course Development'], it: ['1100 IT'], admin: ['1200 Human Resources', '1300 Finance', '1400 Facilities'], sales: ['2100 Marketing', '2200 Sales'], ops: ['3100 Customer Service', '3200 Logistics'] };
  const ALL_CC = Object.values(CC).flat(); const isTrain = c => /^42/.test(c); const isCourse = c => /^4[23]/.test(c);

  // what a supplier of each trade sells: [text, lowest amount, highest amount, account by cost center and amount, usual cost centers, weight]
  const it = (cc, amt) => amt >= 800 ? 213000 : 476100;
  const paper = cc => isCourse(cc) ? 400100 : 476000;
  const TRADE = {
    it: [['Notebook 14 inch', 780, 1900, it, null, 3], ['Monitor 27 inch', 210, 1100, it, null, 3], ['Docking station', 110, 290, it, null, 3], ['Headsets', 60, 900, it, ['3100 Customer Service'], 2], ['Tablet for classroom', 420, 1250, it, CC.train, 2], ['License renewal {sw}', 300, 9000, 476300, null, 3], ['On-site repair', 140, 700, 451200, CC.it, 2], ['Maintenance contract server room', 900, 4200, 451200, CC.it, 1]],
    software: [['Subscription {sw}', 90, 6500, 476300, null, 6], ['License renewal {sw}', 300, 9000, 476300, null, 4], ['Support contract {sw}', 400, 3800, 451200, CC.it, 2], ['Workshop {sw} for administrators', 700, 3200, 476500, CC.it.concat(CC.admin), 1]],
    office: [['Toner cartridges', 45, 420, paper, null, 4], ['Copy paper 80 g', 30, 380, paper, null, 4], ['Flipchart paper and markers', 25, 210, paper, CC.train, 4], ['Folders and binders', 20, 260, paper, null, 3], ['Office chair', 240, 780, 476000, null, 1]],
    print: [['Course book print run', 700, 7800, 400100, CC.dev.concat(CC.train), 5], ['Workbooks spiral bound', 280, 2600, 400100, CC.train, 4], ['Flyers A5', 90, 900, 477000, CC.sales, 3], ['Roll-up banner', 110, 480, (cc) => isTrain(cc) ? 477100 : 477000, null, 2], ['Course catalog', 1800, 9800, 477000, ['2100 Marketing'], 1]],
    hotel: [['Overnight stay', 85, 1200, 474220, null, 6], ['Seminar room with projector', 240, 2900, 470500, CC.train, 4], ['Coffee breaks seminar', 60, 850, 474500, CC.train, 3], ['Dinner after training day', 70, 640, 474500, CC.train, 1]],
    travel: [['Flight FRA-LIS', 120, 640, 474210, null, 4], ['Flight VIE-BER', 90, 520, 474210, null, 4], ['Rail tickets', 25, 390, 474230, null, 5], ['Hotel booking', 95, 880, 474220, null, 3]],
    energy: [['Electricity {mon}', 480, 6400, 416100, ['1400 Facilities'].concat(CC.train), 5], ['District heating {mon}', 390, 5200, 416300, ['1400 Facilities'].concat(CC.train), 3]],
    water: [['Water and sewage {mon}', 80, 960, 416200, ['1400 Facilities'].concat(CC.train), 1]],
    telecom: [['Mobile contracts {mon}', 140, 1900, 473120, null, 4], ['Internet access {mon}', 190, 1500, 473130, ['1100 IT'].concat(CC.train), 3], ['Telephone lines {mon}', 60, 620, 473120, null, 2]],
    post: [['Parcels {mon}', 40, 900, (cc) => isCourse(cc) ? 400200 : 473110, null, 4], ['Course boxes to participants', 160, 2400, 400200, CC.train.concat(['3200 Logistics']), 4], ['Letters {mon}', 15, 310, 473110, null, 3]],
    rent: [['Office rent {mon}', 4200, 16800, 470000, ['1400 Facilities'].concat(CC.train), 5], ['Seminar room by the hour', 90, 900, 470500, CC.train, 3], ['Service charges {mon}', 380, 2900, 470000, ['1400 Facilities'], 2]],
    facility: [['Cleaning {mon}', 420, 3600, 470200, ['1400 Facilities'].concat(CC.train), 6], ['Repair of the lift', 260, 2900, 451000, ['1400 Facilities'], 2], ['Window repair', 120, 980, 451000, ['1400 Facilities'].concat(CC.train), 2]],
    trainer: [['Trainer fee {course}', 600, 4800, 417200, CC.train, 8], ['Course concept {course}', 900, 7600, 417000, CC.dev, 2], ['Travel expenses trainer', 60, 720, 417200, CC.train, 2]],
    consult: [['Consulting {topic}', 1200, 14800, 417000, null, 6], ['Workshop {topic}', 900, 6200, (cc) => isTrain(cc) ? 417200 : 417000, null, 3], ['Coaching for managers', 700, 3900, 476500, ['1200 Human Resources'], 2]],
    translate: [['Translation {course}', 180, 3900, 417300, CC.dev, 5], ['Translation of contract', 120, 900, 417300, CC.admin.concat(CC.sales), 2], ['Subtitles course video', 220, 2400, 417300, CC.dev, 3]],
    legal: [['Legal advice {topic}', 500, 7800, 478000, CC.admin, 5], ['Audit of the annual accounts', 4200, 19000, 478100, ['1300 Finance'], 1], ['Contract review', 350, 2600, 478000, CC.admin.concat(CC.sales), 3]],
    ads: [['Online campaign {mon}', 400, 9500, 477000, ['2100 Marketing'], 6], ['Trade fair booth', 1900, 14500, 477100, CC.sales, 2], ['Photo shoot courses', 600, 3300, 477000, ['2100 Marketing'], 2]],
    catering: [['Lunch for course group', 90, 1300, 474500, CC.train, 6], ['Coffee and drinks {mon}', 40, 520, (cc) => isTrain(cc) ? 474500 : 476000, null, 3]],
    insure: [['Insurance premium {mon}', 240, 5200, 476800, ['1300 Finance'], 1]],
    academy: [['Course fee {topic}', 390, 2900, 476500, CC.admin.concat(CC.it, CC.sales, CC.ops), 4], ['Exam fee certification', 150, 620, 476500, null, 2]],
    childcare: [['Childcare places {mon}', 320, 940, 446500, ['1200 Human Resources'], 1]],
  };
  const SW = ['DataCanvas', 'PlanDesk', 'MailWarden', 'LearnBoard', 'SignRight']; const COURSE = ['Sales Basics', 'Project Work', 'Excel for Teams', 'Safe Driving', 'Leading People']; const TOPIC = ['data protection', 'pricing', 'hiring', 'process design', 'tax']; const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const VAGUE = ['Services as agreed', 'Invoice {mon}', 'Order by phone', 'Various items', 'See delivery note', 'Final invoice'];

  // suppliers: the first ones by name, further ones (a long tail for the history file) are put together from parts; few: the name does not tell the trade
  const SUP = [['Nordlicht IT Handel', 'it', 'DE'], ['Kepler Systems', 'it', 'AT'], ['Byte & Kabel', 'it', 'DE'], ['Cloudmarkt Software', 'software', 'IE'], ['Lumen Apps', 'software', 'NL'], ['Papier Weiland', 'office', 'DE'], ['Office Lisboa', 'office', 'PT'], ['Schreibgut Wien', 'office', 'AT'], ['Druckhaus Amsel', 'print', 'DE'], ['Printwerk Donau', 'print', 'AT'], ['Hotel Seeblick', 'hotel', 'DE'], ['Hotel Miradouro', 'hotel', 'PT'], ['Stadthotel Ring', 'hotel', 'AT'], ['Reisebüro Falke', 'travel', 'DE'], ['Skyway Travel', 'travel', 'IE'], ['Stadtwerke Havel', 'energy', 'DE'], ['Energia Tejo', 'energy', 'PT'], ['Wasserverband Mitte', 'water', 'DE'], ['Telenord', 'telecom', 'DE'], ['Mobile Atlantico', 'telecom', 'PT'], ['Paketdienst Rapid', 'post', 'DE'], ['Donau Kurier', 'post', 'AT'], ['Hofgarten Immobilien', 'rent', 'DE'], ['Praterblick Räume', 'rent', 'AT'], ['Glanz Gebäudeservice', 'facility', 'DE'], ['Limpa Bem', 'facility', 'PT'], ['Trainerpool Berger', 'trainer', 'DE'], ['Formadores Unidos', 'trainer', 'PT'], ['Lernwerk Wien', 'trainer', 'AT'], ['Brandt & Partner', 'consult', 'DE'], ['Meridian Advisory', 'consult', 'IE'], ['Wortbrücke', 'translate', 'DE'], ['Lingua Tres', 'translate', 'PT'], ['Kanzlei Hartwig', 'legal', 'DE'], ['Agentur Funkenflug', 'ads', 'DE'], ['Messebau Kranich', 'ads', 'AT'], ['Bistro Lindenhof', 'catering', 'DE'], ['Cantina Alfama', 'catering', 'PT'], ['Hansea Versicherung', 'insure', 'DE'], ['Akademie am Park', 'academy', 'DE']];
  const PART = [['Alster', 'Bergmann', 'Castelo', 'Dornbach', 'Eichen', 'Falken', 'Garten', 'Heide', 'Insel', 'Jäger', 'Kastanien', 'Linden', 'Marien', 'Nieder', 'Ost', 'Pfeffer', 'Quell', 'Rosen', 'Sonnen', 'Tannen'], { it: 'Technik', software: 'Software', office: 'Bürobedarf', print: 'Druck', hotel: 'Hotel', travel: 'Reisen', energy: 'Energie', water: 'Wasser', telecom: 'Telekom', post: 'Kurier', rent: 'Immobilien', facility: 'Service', trainer: 'Training', consult: 'Beratung', translate: 'Sprachen', legal: 'Kanzlei', ads: 'Werbung', catering: 'Catering', insure: 'Versicherung', academy: 'Akademie' }, ['Nord', 'Süd', 'West', 'Plus', 'Eins', 'Zwei', 'Mitte', 'Neu', 'Berg', 'Tal', 'See', 'Hof', 'Feld', 'Bach', 'Stein', 'Wald', 'Haus', 'Markt', 'Werk', 'Tor', 'Ufer']];
  const supplier = (i, few) => { if (i < SUP.length) return SUP[i]; const k = i - SUP.length; const trades = Object.keys(PART[1]); const b = Math.floor(k / 20); const tr = trades[(k * 7 + b * 3) % trades.length]; const name = few ? `${PART[0][k % 20]} ${PART[2][b % 21]} GmbH` : `${PART[0][k % 20]} ${PART[1][tr]} ${PART[2][b % 21]}`; return [name, tr, ['DE', 'AT', 'PT'][k % 3]]; };

  const SPEC = {
    posted: { n: 1600, seed: 2611, first: 1900040001, from: '2026-07-01', to: '2026-12-15', sup: 40, vague: 0.1, wrong: 0.012 },
    open: { n: 240, seed: 2612, first: 1900041601, from: '2026-12-16', to: '2026-12-22', sup: 40, vague: 0.1, wrong: 0, extra: 14 },
    history: { n: 60000, seed: 2301, first: 1900100001, from: '2023-01-02', to: '2026-12-15', sup: 460, vague: 0.6, wrong: 0.02, few: true, habit: true },
    checked: { n: 384, seed: 2613, first: 1900160001, from: '2026-12-16', to: '2026-12-22', sup: 460, vague: 0.6, wrong: 0, few: true, habit: true }, // posted by hand after the history was written
  };
  const NAMES = GLD.COLS = ['Invoice', 'Document Date', 'Supplier', 'Country', 'Item Text', 'Net Amount', 'Tax Code', 'Cost Center', 'Commitment Item', 'G/L Account'];
  const made = {};
  function make(kind) {
    if (made[kind]) return made[kind];
    const s = SPEC[kind]; const R = rng(s.seed); const pick = l => l[Math.floor(R() * l.length)]; const t0 = Date.parse(s.from) / 864e5, t1 = Date.parse(s.to) / 864e5;
    const cols = Object.fromEntries(NAMES.map(n => [n, new Array(s.n)])); const truth = new Array(s.n); const keys = Object.keys(ACC);
    for (let i = 0; i < s.n; i++) {
      // some suppliers write often, most of them seldom
      const isNew = s.extra && i % Math.floor(s.n / s.extra) === 5 && Math.floor(i / Math.floor(s.n / s.extra)) < s.extra;
      const k = Math.floor(s.sup * Math.pow(R(), s.few ? 2.6 : 1.5)); const [name, trade, land] = isNew ? [GLD.NEW, 'childcare', 'IE'] : supplier(k, s.few);
      const goods = TRADE[trade]; let w = R() * goods.reduce((a, g) => a + g[5], 0); let g = goods[0]; for (const x of goods) { g = x; if ((w -= x[5]) < 0) break; }
      if (s.habit && k >= SUP.length) g = goods[k % goods.length]; // a small supplier always sells the same
      const cc = g[4] ? pick(g[4]) : pick(ALL_CC); const amt = Math.round(100 * Math.exp(Math.log(g[1]) + R() * (Math.log(g[2]) - Math.log(g[1])))) / 100;
      const acc = String(typeof g[3] === 'function' ? g[3](cc, amt) : g[3]); const d = new Date((t0 + Math.floor((t1 - t0 + 1) * (i / s.n))) * 864e5); const mon = MON[d.getUTCMonth()];
      const text = (R() < s.vague ? pick(VAGUE) : g[0]).replace('{mon}', mon).replace('{sw}', pick(SW)).replace('{course}', pick(COURSE)).replace('{topic}', pick(TOPIC));
      const booked = R() < s.wrong ? keys[Math.floor(R() * (keys.length - 1))] : acc; truth[i] = acc;
      const v = [String(s.first + i), d.toISOString().slice(0, 10), name, land, text, amt, land === 'DE' ? (trade === 'post' || trade === 'insure' ? 'V0' : trade === 'hotel' || trade === 'travel' ? 'V2' : 'V1') : 'VE', cc, kind === 'open' ? '' : ACC[booked][1], kind === 'open' ? '' : booked];
      NAMES.forEach((n, j) => { cols[n][i] = v[j]; });
    }
    return (made[kind] = { n: s.n, cols, truth });
  }
  /* what a prediction run on these invoices got right, for the checks of the practice exercises; rows are recognised by their invoice
     number. n and ok by file, fresh: rows of the new supplier [asked, right, labeled in the context], hist: 'confidence:right/wrong',
     twice: invoices that somebody asked for although their row with the account is in the context, too,
     ask: which ones of the checked invoices, for example '0-127,130' */
  const spans = l => { const out = []; [...l].sort((a, b) => a - b).forEach(v => { const s = out[out.length - 1]; if (s && v === s[1] + 1) s[1] = v; else out.push([v, v]); }); return out.map(([a, b]) => a === b ? a : `${a}-${b}`).join(','); };
  const unspan = t => new Set(String(t || '').split(',').filter(Boolean).flatMap(p => { const [a, b = a] = p.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); }));
  const histText = h => Object.keys(h).sort((a, b) => a - b).map(c => `${c}:${h[c].join('/')}`).join(',');
  const kindOf = id => Object.keys(SPEC).find(k => id >= SPEC[k].first && id < SPEC[k].first + SPEC[k].n) || '';
  const idOf = v => parseInt(String(v == null ? '' : v).replace(/^\D+/, ''), 10);
  GLD.judge = o => {
    const inv = o.table.cols.Invoice; const k = o.targets.findIndex(t => t.name === 'G/L Account'); if (!inv || k < 0) return null;
    const out = { n: {}, ok: {}, leak: o.feats.includes('Commitment Item'), fresh: [0, 0, 0] }; const hist = {}; const checked = new Set();
    o.query.forEach((row, i) => {
      const id = idOf(inv[row]); const kind = kindOf(id); if (!kind) return; const m = make(kind); const at = id - SPEC[kind].first; const p = o.preds[k][i][0]; const ok = String(p.prediction) === (kind === 'open' ? m.truth : m.cols['G/L Account'])[at];
      out.n[kind] = (out.n[kind] || 0) + 1; if (ok) out.ok[kind] = (out.ok[kind] || 0) + 1; if (kind === 'checked') checked.add(at); if (m.cols.Supplier[at] === GLD.NEW) { out.fresh[0]++; if (ok) out.fresh[1]++; }
      if (p.confidence != null) { const h = hist[p.confidence] = hist[p.confidence] || [0, 0]; h[ok ? 0 : 1]++; }
    });
    o.ctx.forEach(row => { const id = idOf(inv[row]); if (kindOf(id) === 'open' && make('open').cols.Supplier[id - SPEC.open.first] === GLD.NEW && String(o.table.cols['G/L Account'][row]) === make('open').truth[id - SPEC.open.first]) out.fresh[2]++; });
    const asked = new Set(o.query.map(row => idOf(inv[row]))); out.twice = o.ctx.filter(row => asked.has(idOf(inv[row]))).length;
    out.hist = histText(hist); out.ask = spans(checked);
    if (o.columns && o.columns.length) { const sum = {}; o.columns.forEach(l => l.forEach(([c, s]) => { sum[c] = (sum[c] || 0) + s / o.columns.length; })); out.top = Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, s]) => [c, +s.toFixed(2)]); }
    return out;
  };
  GLD.asked = j => unspan((j || {}).ask).size;
  // two judgements as one: requests of the same test. null when both ask for the same checked invoice, or for none: then it is another test
  GLD.join = (a, b) => {
    const p = unspan((a || {}).ask), q = unspan((b || {}).ask); if (!p.size || !q.size || [...q].some(v => p.has(v))) return null;
    const sum = (x, y) => Object.fromEntries([...new Set(Object.keys(x).concat(Object.keys(y)))].map(k => [k, (x[k] || 0) + (y[k] || 0)])); const hist = {};
    [a, b].forEach(j => String(j.hist || '').split(',').filter(Boolean).forEach(t => { const [c, ok, no] = t.split(/[:/]/).map(Number); const h = hist[c] = hist[c] || [0, 0]; h[0] += ok; h[1] += no; }));
    return { n: sum(a.n, b.n), ok: sum(a.ok, b.ok), leak: a.leak || b.leak, fresh: [a.fresh[0] + b.fresh[0], a.fresh[1] + b.fresh[1], Math.max(a.fresh[2], b.fresh[2])], twice: a.twice + b.twice, hist: histText(hist), ask: spans(new Set([...p, ...q])) };
  };
  GLD.NEW = 'Brightwater Childcare'; // writes its first invoices in December, on an account nobody has used before
  GLD.table = kind => make(kind).cols;
  GLD.size = kind => SPEC[kind].n;
  GLD.truth = kind => { const m = make(kind); return Object.fromEntries(m.cols.Invoice.map((v, i) => [v, m.truth[i]])); };
  GLD.csv = kind => { const c = make(kind).cols; const n = SPEC[kind].n; const out = new Array(n + 1); out[0] = NAMES.join(','); const q = v => { const s = typeof v === 'number' ? v.toFixed(2) : v; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }; for (let i = 0; i < n; i++) out[i + 1] = NAMES.map(k => q(c[k][i])).join(','); return out.join('\n') + '\n'; };
})();
