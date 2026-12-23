/* The documents of the Document AI challenges in Practice. Each file name gives always the same page, whatever document type or
   schema it is uploaded with. Companies, numbers and values are made up. b.m and b.nr say what a value is about when its printed
   label alone does not (see dai-gen.js). */
'use strict';
(function () {
  const DAI = window.DAI;
  const LIST = []; // { re, make }
  DAI.sampleOf = name => { const s = LIST.find(x => x.re.test(name)); return s ? s.make() : null; };
  DAI.addSample = (re, make) => LIST.push({ re, make });
  const finish = (L, rows, o) => Object.assign({ blocks: L.blocks, rules: L.rules, fills: L.fills || [], fmap: L.fmap, lmap: L.lmap, truth: { h: {}, l: Array.from({ length: rows }, () => ({})) } }, o);
  const INK = '#22313a'; const SOFT = '#5b6b73';

  /* ---------- quality certificates: three suppliers, three layouts ---------- */
  // Corvane, United Kingdom: day/month/year, headings above rows of the table, one result outside its range on a released batch
  const corvane = v => () => {
    const { L, add, rule, fill } = DAI.layout(); const P = 'cv.';
    fill(0, 0, 612, 70, '#0d5c63'); add(48, 44, 'CORVANE', { fs: 24, b: true, c: '#ffffff', k: 'logo', lbl: 'Company', m: 'SELLER COMPANY NAME' }); add(178, 44, 'Adhesives Ltd.', { fs: 11, c: '#d7eef0' });
    add(564, 43, 'Certificate of Analysis', { fs: 15, b: true, al: 'r', c: '#ffffff', k: 'title' });
    add(48, 88, 'Unit 7, Foundry Lane, Sheffield S9 2QT, United Kingdom', { fs: 7.5, c: SOFT }); add(564, 88, 'quality@corvane.example', { fs: 7.5, al: 'r', c: SOFT, k: P + 'mail', lbl: 'Email' });
    const kv = (x, vx, list) => list.forEach(([l, t, k, o], i) => { const y = 122 + i * 19; add(x, y, l, { fs: 9, c: SOFT }); add(vx, y, t, Object.assign({ fs: 9.5, b: !!(o && o.b), c: INK, k: P + k, lbl: l }, o || {})); });
    kv(48, 142, [['Certificate no.', v.no, 'no', { b: true }], ['Date of issue', v.issued, 'issued'], ['Customer', 'Acme Learning Ltd., Leeds', 'cust'], ['Your order no.', v.po, 'po'], ['Your material no.', v.mat, 'mat'], ['Quantity', v.qty, 'qty']]);
    kv(322, 424, [['Product', v.product, 'prod', { m: 'DESC' }], ['Product code', v.code, 'code'], ['Batch no.', v.batch, 'batch', { b: true }], ['Date of manufacture', v.mfg, 'mfg'], ['Date tested', v.tested, 'tested'], ['Use by', v.useBy, 'useby']]);
    let y = 262; fill(48, y, 516, 20, '#e3f0f1'); [['Characteristic', 54], ['Specification', 262], ['Result', 404], ['Unit', 492]].forEach(([t, x]) => add(x, y + 13.5, t, { fs: 9, b: true, c: INK, k: 'th' })); y += 20;
    let li = 0; v.rows.forEach(([a, spec, res, unit], i) => {
      if (spec == null) { add(54, y + 14, a, { fs: 9, b: true, c: INK, k: P + 'g' + i }); y += 19; return; }
      const sub = a[0] === '>'; const g = sub ? P + 'g' + v.rows.slice(0, i).map((r, n) => r[1] == null ? n : -1).filter(n => n >= 0).pop() : '';
      const cell = (x, t, k, l, m, o) => t === '' ? 0 : add(x, y + 14, t, Object.assign({ fs: 9, c: INK, li, k: P + k, lbl: l, m }, o || {}));
      cell(sub ? 68 : 54, a.replace(/^> /, ''), 'char', 'Characteristic', 'CHARACTERISTIC', { gt: g }); cell(262, spec, 'spec', 'Specification', 'SPEC'); cell(404, res, 'res', 'Result', 'RESULT'); cell(492, unit, 'unit', 'Unit', 'UNIT');
      li++; y += 19; rule(48, y, 564, y);
    });
    y += 30; add(48, y, 'Release decision', { fs: 9, c: SOFT }); add(142, y, v.decision, { fs: 10, b: true, c: INK, k: P + 'dec', lbl: 'Release decision', m: 'DECISION' });
    add(48, y + 40, 'A. Whitcombe, Quality Manager', { fs: 9, c: INK, k: P + 'sign', lbl: 'Signed by' }); rule(48, y + 28, 200, y + 28); add(564, 760, 'Page 1 of 1', { fs: 7.5, al: 'r', c: SOFT });
    return finish(L, li, { style: 'custom.corvane', form: 'corvane', sender: 'Corvane Adhesives Ltd.', cc: 'GB', loc: 'en-GB', file: v.file });
  };
  // Halden Creek, USA: month/day/year, a form with boxes, "Your ref." for the customer's order, "Blend no." for the batch,
  // no expiry date but a retest date, limits in two columns, released with a deviation
  const halden = v => () => {
    const { L, add, rule, fill } = DAI.layout(); const P = 'hc.';
    fill(0, 0, 14, 792, '#c4661f'); add(48, 48, 'HALDEN CREEK', { fs: 20, b: true, c: '#c4661f', k: 'logo', lbl: 'Company', m: 'SELLER COMPANY NAME' }); add(48, 62, 'Lubricants Inc. · 2200 Harbor Drive, Duluth, MN 55802, USA', { fs: 8, c: SOFT });
    add(564, 48, 'CERTIFICATE OF QUALITY', { fs: 13, b: true, al: 'r', c: INK, k: 'title' });
    const boxes = [[['Certificate #', v.no, 'no'], ['Issued', v.issued, 'issued'], ['Sold to', 'Acme Learning Ltd., Leeds', 'cust', { m: 'BUYER NAME' }]], [['Our order', v.so, 'so', { m: 'OURS ORDER' }], ['Your ref.', v.po, 'po', { m: 'YOURS REF', nr: 'PO' }], ['Ship date', v.ship, 'ship']],
      [['Item no.', v.code, 'code'], ['Customer item', v.mat, 'mat'], ['Product', v.product, 'prod', { m: 'DESC' }]], [['Customer lot', v.clot, 'clot'], ['Blend no.', v.batch, 'batch', { nr: 'BATCH' }], ['Net quantity', v.qty, 'qty', { m: 'QTY' }]], [['Mfg. date', v.mfg, 'mfg'], ['Analysis date', v.tested, 'tested'], ['Retest date', v.retest, 'retest', { nr: 'EXPIRY' }]]];
    boxes.forEach((row, r) => row.forEach(([l, t, k, o], c) => { const x = 48 + c * 172; const y = 84 + r * 34; add(x + 5, y + 10, l, { fs: 7, c: SOFT }); add(x + 5, y + 25, t, Object.assign({ fs: 9.5, c: INK, k: P + k, lbl: l }, o || {})); }));
    for (let r = 0; r <= boxes.length; r++) rule(48, 84 + r * 34, 564, 84 + r * 34); for (let c = 0; c <= 3; c++) rule(48 + c * 172, 84, 48 + c * 172, 84 + boxes.length * 34);
    let y = 280; fill(48, y, 516, 32, '#f6e9df'); [['Test', 54, 24], ['Method', 206, 24], ['Specification', 300, 12], ['Min.', 300, 26], ['Max.', 356, 26], ['Result', 420, 24], ['Units', 506, 24]].forEach(([t, x, dy]) => add(x, y + dy, t, { fs: 8.5, b: true, c: INK, k: 'th' })); y += 32;
    let li = 0; v.rows.forEach(([a, met, lo, hi, res, unit], i) => {
      if (met == null) { add(54, y + 14, a, { fs: 9, b: true, c: INK, k: P + 'g' + i }); y += 18; return; }
      const sub = a[0] === '>'; const g = sub ? P + 'g' + v.rows.slice(0, i).map((r, n) => r[1] == null ? n : -1).filter(n => n >= 0).pop() : '';
      const cell = (x, t, k, l, m, o) => t === '' ? 0 : add(x, y + 14, t, Object.assign({ fs: 9, c: INK, li, k: P + k, lbl: l, m }, o || {}));
      cell(sub ? 66 : 54, a.replace(/^> /, ''), 'char', 'Test', 'CHARACTERISTIC TEST', { gt: g }); cell(206, met, 'met', 'Method', 'METHOD'); cell(300, lo, 'min', 'Min.', 'SPEC MIN'); cell(356, hi, 'max', 'Max.', 'SPEC MAX'); cell(420, res, 'res', 'Result', 'RESULT'); cell(506, unit, 'unit', 'Units', 'UNIT');
      li++; y += 18; rule(48, y, 564, y);
    });
    y += 22; add(48, y, 'Disposition', { fs: 7, c: SOFT }); add(48, y + 14, v.decision, { fs: 9.5, b: true, c: INK, k: P + 'dec', lbl: 'Disposition', m: 'DECISION' });
    add(48, y + 52, 'Quality Assurance, R. Lindqvist', { fs: 9, c: INK, k: P + 'sign', lbl: 'Signed by' }); add(564, 768, 'Form QA-14 · page 1 of 1', { fs: 7.5, al: 'r', c: SOFT });
    return finish(L, li, { style: 'custom.halden', form: 'halden', sender: 'Halden Creek Lubricants Inc.', cc: 'US', loc: 'en-US', file: v.file });
  };
  // Brennwald, Germany: German labels, decimal comma, order number with the item behind it, the certificate itself has an end date
  const brennwald = v => () => {
    const { L, add, rule, fill } = DAI.layout(); const P = 'bw.';
    fill(48, 34, 516, 3, '#b3202c'); add(48, 60, 'BRENNWALD', { fs: 18, b: true, c: '#b3202c', k: 'logo', lbl: 'Company', m: 'SELLER COMPANY NAME' }); add(174, 60, 'Metall GmbH', { fs: 12, c: INK });
    add(564, 60, 'Klingenweg 14 · 42651 Solingen · Deutschland', { fs: 8, al: 'r', c: SOFT }); add(48, 100, v.title, { fs: 17, b: true, c: INK, k: 'title' });
    const kv = (x, vx, list) => list.forEach(([l, t, k, o], i) => { const y = 132 + i * 18; add(x, y, l + ':', { fs: 9, c: SOFT }); add(vx, y, t, Object.assign({ fs: 9.5, c: INK, k: P + k, lbl: l }, o || {})); });
    kv(48, 146, [['Zeugnis-Nr.', v.no, 'no'], ['Ausstellungsdatum', v.issued, 'issued'], ['Kunde', 'Acme Learning Ltd., Leeds', 'cust'], ['Ihre Bestellung', v.po, 'po'], ['Ihre Material-Nr.', v.mat, 'mat'], ['Zeugnis gültig bis', v.valid, 'valid', { m: 'CERT VALID', nr: 'EXPIRY' }]]);
    kv(322, 408, [['Bezeichnung', v.product, 'prod'], ['Artikel-Nr.', v.code, 'code'], ['Charge', v.batch, 'batch', { b: true }], ['Auftrags-Nr.', v.so, 'so'], ['Herstelldatum', v.mfg, 'mfg'], ['Prüfdatum', v.tested, 'tested'], ['Menge', v.qty, 'qty']]);
    let y = 276; rule(48, y, 564, y); [['Merkmal', 54], ['Sollwert', 280], ['Istwert', 412], ['Einheit', 500]].forEach(([t, x]) => add(x, y + 13, t, { fs: 9, b: true, c: INK, k: 'th' })); y += 19; rule(48, y, 564, y);
    let li = 0; v.rows.forEach(([a, spec, res, unit], i) => {
      if (spec == null) { fill(48, y + 1, 516, 16, '#f1f1f1'); add(54, y + 13, a, { fs: 9, b: true, c: INK, k: P + 'g' + i }); y += 18; return; }
      const sub = a[0] === '>'; const g = sub ? P + 'g' + v.rows.slice(0, i).map((r, n) => r[1] == null ? n : -1).filter(n => n >= 0).pop() : '';
      const cell = (x, t, k, l, m, o) => t === '' ? 0 : add(x, y + 13, t, Object.assign({ fs: 9, c: INK, li, k: P + k, lbl: l, m }, o || {}));
      cell(sub ? 66 : 54, a.replace(/^> /, ''), 'char', 'Merkmal', 'CHARACTERISTIC', { gt: g }); cell(280, spec, 'spec', 'Sollwert', 'SPEC'); cell(412, res, 'res', 'Istwert', 'RESULT'); cell(500, unit, 'unit', 'Einheit', 'UNIT');
      li++; y += 18; rule(48, y, 564, y);
    });
    y += 28; add(48, y, 'Verwendungsentscheid:', { fs: 9, c: SOFT }); add(160, y, v.decision, { fs: 9.5, b: true, c: INK, k: P + 'dec', lbl: 'Verwendungsentscheid', m: 'DECISION' });
    add(48, y + 44, 'Werkssachverständige: K. Hartung', { fs: 9, c: INK, k: P + 'sign', lbl: 'Werkssachverständige', m: 'SIGNER' }); add(564, 764, 'Seite 1 von 1', { fs: 7.5, al: 'r', c: SOFT });
    return finish(L, li, { style: 'custom.brennwald', form: 'brennwald', sender: 'Brennwald Metall GmbH', cc: 'DE', loc: 'de-DE', file: v.file });
  };

  const OIL = (v40, v100, flash, pour, water, look) => [['Kinematic viscosity'], ['> at 40 °C', 'ASTM D445', '198', '242', v40, 'mm²/s'], ['> at 100 °C', 'ASTM D445', '25.0', '27.5', v100, 'mm²/s'], ['Flash point', 'ASTM D92', '240', '-', flash, '°C'], ['Pour point', 'ASTM D97', '-', '-36', pour, '°C'], ['Water content', 'ASTM D6304', '-', '0.05', water, '%'], ['Appearance', 'Visual', 'Clear, amber', '', look, '-']];
  DAI.addSample(/certificate-corvane/i, corvane({ file: 'certificate-corvane.pdf', no: 'COA-26-1187', issued: '08/12/2026', po: '4500081152', mat: 'RM-20415', qty: '120 kg', product: 'Epoxy adhesive EA-7, 2-part', code: 'EA7-K2-5KG', batch: 'EA7-2611-04', mfg: '24/11/2026', tested: '05/12/2026', useBy: '23/11/2027',
    rows: [['Viscosity at 25 °C'], ['> Component A', '9,000 - 12,000', '10,400', 'mPa·s'], ['> Component B', '2,500 - 3,500', '2,980', 'mPa·s'], ['Pot life, 100 g mixed', '25 - 40', '18', 'min'], ['Lap shear strength at 23 °C'], ['> Steel', 'min. 24.0', '27.6', 'MPa'], ['> Aluminium', 'min. 18.0', '21.3', 'MPa'], ['Appearance', 'Grey paste, no lumps', 'Conforms', '']],
    decision: 'Batch released by quality control' }));
  DAI.addSample(/certificate-halden-creek-2/i, halden({ file: 'certificate-halden-creek-2.pdf', no: 'HC-2026-30977', issued: '12/18/2026', so: 'HC-88640', po: '4500081305', ship: '12/18/2026', code: 'GO-220S', mat: 'RM-31102', product: 'Synthetic gear oil ISO VG 220', clot: 'ACM-5607', batch: '30977-A1', qty: '2 drums of 208 L', mfg: '12/08/2026', tested: '12/11/2026', retest: '12/08/2028',
    rows: OIL('219.7', '26.0', '254', '-39', '0.03', 'Clear, amber'), decision: 'Approved. No deviations.' }));
  DAI.addSample(/certificate-halden-creek/i, halden({ file: 'certificate-halden-creek.pdf', no: 'HC-2026-30418', issued: '12/10/2026', so: 'HC-88213', po: '4500081190', ship: '12/11/2026', code: 'GO-220S', mat: 'RM-31102', product: 'Synthetic gear oil ISO VG 220', clot: 'ACM-5521', batch: '30418-B2', qty: '4 drums of 208 L', mfg: '11/30/2026', tested: '12/03/2026', retest: '11/30/2028',
    rows: OIL('221.4', '26.1', '252', '-39', '0.07', 'Clear, amber'), decision: 'Approved with deviation DV-26-077 (water content). For closed gearboxes only.' }));
  DAI.addSample(/certificate-brennwald/i, brennwald({ file: 'certificate-brennwald.pdf', title: 'Abnahmeprüfzeugnis 3.1', no: '2026-07731', issued: '14.12.2026', po: '4500081207 / Pos. 10', mat: 'RM-44017', valid: '31.12.2027', product: 'Rundstange EN AW-6082, 40 mm', code: 'AL6082-R40-3000', batch: '611803', so: 'BW-55120', mfg: '27.11.2026', tested: '11.12.2026', qty: '1.250 kg',
    rows: [['Zugversuch'], ['> Zugfestigkeit Rm', 'min. 310', '287', 'MPa'], ['> Dehngrenze Rp0,2', 'min. 260', '241', 'MPa'], ['> Bruchdehnung A', 'min. 10', '12,5', '%'], ['Chemische Zusammensetzung'], ['> Silizium', '0,70 - 1,30', '1,02', '%'], ['> Magnesium', '0,60 - 1,20', '0,88', '%'], ['Härte', 'min. 95', '84', 'HBW']],
    decision: 'Charge gesperrt. Nicht freigegeben, Ersatzlieferung folgt.' }));
})();
