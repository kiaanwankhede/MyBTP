/* SAP Document AI: business cards. Since May 2026 the schema SAP_businessCard_schema is available through the REST API only, so the
   basic UI neither lists it nor offers the document type; a card uploaded with the API still appears in its document list.
   Fields: SAP Help "Extracted Header Fields" (document type businessCard). The people and companies are made up. */
'use strict';
(function () {
  const DAI = window.DAI;
  const H = [['barcode', 'Barcode', 'Content of the barcode or QR code'], ['buildingName', 'Building Name', 'Name of the building'], ['city', 'City', 'City of the address'], ['departmentName', 'Department', 'Department in which the person works'], ['email', 'Email', 'Email address'], ['faxNumber', 'Fax Number', 'Fax number'], ['firstName', 'First Name', 'First name of the person'],
    ['fixedLine', 'Fixed Line', 'Landline phone number'], ['houseNumber', 'House Number', 'House number of the address'], ['lastName', 'Last Name', 'Family name of the person'], ['middleName', 'Middle Name', 'Name between the first and the last name'], ['mobile', 'Mobile Phone', 'Mobile phone number'], ['namePrefix', 'Name Prefix', 'Title before the name'], ['nameSuffix', 'Name Suffix', 'Title after the name'],
    ['organizationName', 'Organization Name', 'Name of the company'], ['poBox', 'Post Office Box Number', 'Number of the post office box'], ['role', 'Role', 'Position of the person in the company'], ['state', 'State', 'State or region of the address'], ['streetName', 'Street Name', 'Street of the address'], ['website', 'Website', 'Web address of the company'], ['zipCode', 'Zip Code', 'Postal code of the address']];
  DAI.CARD = { h: H.map(([n, l]) => [n, l, 'string', n === 'barcode' ? 'details' : 'contact']), l: [] };
  DAI.EXT.businessCard = DAI.CARD;
  DAI.cardSay = n => (H.find(x => x[0] === n) || [])[2] || '';
  let schema = null;
  DAI.cardSchema = () => schema || (schema = { id: 'sap-bc', name: 'SAP_businessCard_schema', doc: 'businessCard', desc: 'Schema configuration for document type :businessCard', sap: true, ocr: 'Document', created: '2023-10-09T08:00:00Z',
    versions: [{ v: 1, status: 'ACTIVE', header: DAI.CARD.h.map(([name, label]) => ({ id: 'sbc-h-' + name, name, label, desc: '', type: 'string', setup: 'auto', ext: name, cat: '', lov: [] })), line: [], cats: [], created: '2023-10-09T08:00:00Z' }] });

  const CARDS = [
    { namePrefix: 'Dr.', firstName: 'Mei', lastName: 'Tanaka', role: 'Head of Purchasing', departmentName: 'Procurement', organizationName: 'Riverbend Clinics Inc.', houseNumber: '901', streetName: 'Congress Avenue', city: 'Austin', state: 'TX', zipCode: '78701', fixedLine: '+1 512 555 0142', mobile: '+1 512 555 0187', email: 'mei.tanaka@riverbend.example', website: 'www.riverbend.example', cc: 'US', loc: 'en-US' },
    { firstName: 'Jonas', lastName: 'Weber', role: 'Sales Engineer', departmentName: 'Technical Sales', organizationName: 'Nordlicht Bürotechnik GmbH', houseNumber: '17', streetName: 'Hafenstraße', city: 'Hamburg', state: '', zipCode: '20457', fixedLine: '+49 40 5550 1470', faxNumber: '+49 40 5550 1471', email: 'j.weber@nordlicht.example', website: 'www.nordlicht.example', cc: 'DE', loc: 'de-DE' },
    { firstName: 'Priya', lastName: 'Sharma', nameSuffix: 'MBA', role: 'Product Manager', departmentName: '', organizationName: 'Harbor Freight Parts LLC', buildingName: 'Building C', houseNumber: '4500', streetName: 'Harbor Boulevard', city: 'Long Beach', state: 'CA', zipCode: '90802', mobile: '+1 562 555 0119', email: 'priya.sharma@harborparts.example', website: 'www.harborparts.example', poBox: '2204', cc: 'US', loc: 'en-US' },
  ];
  // a scanned page with one card on it
  DAI.cardDoc = name => {
    const c = CARDS[DAI.hash('card|' + name) % CARDS.length]; const { L, add, row, rule, fill } = DAI.layout(); const X = 150; const Y = 120; const x = X + 24;
    fill(X, Y, 312, 178, '#f4f6f8'); fill(X, Y, 312, 6, '#1f5f8b'); [[X, Y, X + 312, Y], [X, Y + 178, X + 312, Y + 178], [X, Y, X, Y + 178], [X + 312, Y, X + 312, Y + 178]].forEach(r => rule(...r));
    const line = (y, list, o) => row(x, y, list.filter(([n]) => c[n]).map(([n]) => [c[n], n, 'bc.' + n]), o);
    add(x, Y + 34, c.organizationName, { fs: 13, b: true, f: 'organizationName', k: 'bc.organizationName', c: '#1f5f8b' });
    line(Y + 62, [['namePrefix'], ['firstName'], ['lastName'], ['nameSuffix']], { fs: 12, b: true }); add(x, Y + 77, c.role, { fs: 9, f: 'role', k: 'bc.role' }); if (c.departmentName) add(x, Y + 89, c.departmentName, { fs: 9, f: 'departmentName', k: 'bc.departmentName' });
    line(Y + 111, c.cc === 'DE' ? [['streetName'], ['houseNumber'], ['buildingName']] : [['houseNumber'], ['streetName'], ['buildingName']], { fs: 8.5 }); line(Y + 123, c.cc === 'DE' ? [['zipCode'], ['city']] : [['city'], ['state'], ['zipCode']], { fs: 8.5 });
    let y = Y + 111; [['T', 'fixedLine'], ['M', 'mobile'], ['F', 'faxNumber'], ['P.O. Box', 'poBox']].forEach(([l, n]) => { if (!c[n]) return; add(X + 176, y, l, { fs: 8.5, b: true }); add(X + 176 + (l.length > 1 ? 40 : 12), y, c[n], { fs: 8.5, f: n, k: 'bc.' + n, lbl: l }); y += 12; });
    add(x, Y + 158, c.email, { fs: 8.5, f: 'email', k: 'bc.email' }); add(X + 176, Y + 158, c.website, { fs: 8.5, f: 'website', k: 'bc.website' });
    return { style: 'businessCard.0', sender: c.organizationName, blocks: L.blocks, rules: L.rules, fills: L.fills, fmap: L.fmap, lmap: L.lmap, truth: { h: Object.fromEntries(H.map(([n]) => [n, c[n] || ''])), l: [] }, cc: c.cc, loc: c.loc };
  };
})();
