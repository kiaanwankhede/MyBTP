/* SAP Document AI, extraction with generative AI: the practice model behind fields with setup type "auto" and no default
   extractor. Like the real feature it gets the field name, the label, the description and the schema description as its prompt
   and picks one of the values printed on the page. It is a small rule engine, not a language model: words with the same meaning
   (English and German) become one token, each value on the page gets points for shared tokens, and the description can name
   labels, exclude values, ask for an empty field and set the output format. DAI.gen.explain says how a value was chosen. */
'use strict';
(function () {
  const DAI = window.DAI;

  /* ---------- words with the same meaning ---------- */
  const LEX = [
    // the number of a line in the purchase order; the word "item" alone can also be the article
    ['POSITION PO ORDER', '(?:(?:purchase[- ])?order|po|p\\. ?o\\.)[- ](?:line )?(?:items?|lines?|pos(?:itions?|\\.)?)|(?:line |order )?(?:items?|lines?|positions?)(?: numbers?| nos?\\.?)? (?:of|in|on|from|within) (?:the |our |your |their |this |a )?(?:(?:purchase[- ])?orders?|po)|bestellposition(?:en|snummer)?|best(?:ell)?\\.?-? ?pos(?:ition(?:en)?|\\.)?'],
    ['LINE', 'line items?|table rows?'],
    ['ISSUE DATE', '(?:date|day) of (?:issue|the certificate)|issue dates?|certificate dates?|issued on|dates? issued|ausstellungsdatum|ausgestellt am'],
    ['CERT NUMBER', 'zeugnis-?(?:nummer|nr)'],
    ['CERT', '(?:certificates?|certifications?) of (?:analysis|conformity|compliance|quality|inspection)|coas?|cocs?|(?:quality|inspection|test|mill|works|lot|batch) (?:certificates?|certifications?)|abnahmeprüfzeugnis\\w*|prüfzeugnis\\w*|werkszeugnis\\w*|zeugnis(?:ses|se)?|certificates?|cert'],
    ['RETEST DATE', 'wiederholungsprüf\\p{L}*|nachprüf\\p{L}*'],
    ['RETEST', 're-?(?:test|inspect|certif|examin|evaluat)\\p{L}*'],
    ['EXPIRY DATE', 'expir(?:y|ation) dates?|dates? of expir(?:y|ation)|expires?(?: on)?|expiring|expir(?:y|ation|ed)|use[- ]by(?: dates?)?|best[- ](?:before|if used by|by)(?: end)?(?: dates?)?|shelf[- ]?life(?: dates?| ends?(?: on)?| until)?|sell[- ]by(?: dates?)?|last (?:day|date) of use|(?:can|may|must) be used (?:until|before)|usable (?:until|before)|haltbar\\p{L}*(?: bis)?|mindestens haltbar(?: bis)?|mindesthaltbar\\p{L}*|mhd|verfall\\p{L}*|verwendbar bis|zu verbrauchen bis|ablaufdatum'],
    ['VALID', 'valid(?:ity)?(?: (?:until|to|through|till))?|gültig\\p{L}*(?: bis)?'],
    ['MFG DATE', '(?:date|day) of (?:manufactur\\p{L}*|production)|(?:manufactur\\p{L}*|production|mfg\\.?|mfd\\.?|prod\\.?) dates?|(?:manufactured|produced|made) on|herstell(?:ungs)?datum|produktionsdatum|fertigungsdatum|(?:erzeugt|hergestellt) am'],
    ['MFG', 'manufactured|manufacturing|production|mfg|mfd|produced|hergestellt|erzeugt|gefertigt'],
    ['TEST DATE', '(?:date|day) of (?:the )?(?:test\\p{L}*|analys\\p{L}*|inspection|examination)|(?:test\\p{L}*|analys\\p{L}*|inspection|examination|lab|laboratory) dates?|dates? tested|(?:tested|analy[sz]ed|inspected|examined) on|prüfdatum|datum der prüfung|analysedatum|(?:geprüft|untersucht) am'],
    ['DUE DATE', 'due dates?|payment due|fällig\\p{L}*(?: am)?|zahlbar bis'],
    ['DELIVERYNOTE NUMBER', 'lieferschein-?(?:nummer|nr)'],
    ['DELIVERYNOTE', 'delivery notes?|lieferscheine?s?|packing (?:slips?|lists?)|despatch notes?|waybills?'],
    ['DELIVERY DATE', '(?:requested )?delivery dates?|dates? of delivery|delivered on|lieferdatum|liefertermin'],
    ['DELIVERY', 'deliver(?:y|ies|ed|s)?|lieferung(?:en)?'],
    ['SHIP DATE', '(?:ship(?:ping|ment)?|dispatch) dates?|shipped on|versanddatum'],
    ['INVOICE NUMBER', 'rechnungs-?(?:nummer|nr)'], ['INVOICE DATE', 'invoice dates?|dates? of (?:the )?invoice|rechnungsdatum'], ['INVOICE', 'invoices?|rechnung(?:en)?|bills?'],
    ['PO ORDER NUMBER', 'bestell-?(?:nummer|nr)|po numbers?'], ['ORDER DATE', '(?:purchase )?order dates?|dates? of (?:the )?(?:purchase )?order|bestelldatum'],
    ['PO ORDER', 'purchase[- ]orders?|p\\. ?o\\.|po|bestellung(?:en)?'],
    ['SALESORDER NUMBER', 'auftrags-?(?:nummer|nr)'], ['SALESORDER', 'sales orders?|order confirmations?|auftragsbestätigung|auftrags?|aufträge'],
    ['BUYER NUMBER', 'kunden-?(?:nummer|nr)'], ['ORDER', 'orders?'],
    ['REF', 'ref(?:erence|erences|s)?|referenz\\p{L}*|zeichen'],
    ['BATCH NUMBER', '(?:chargen|los|lot)-?(?:nummer|nr)'], ['BATCH', 'batch(?:es)?|lots?|chargen?|production runs?'],
    ['MATERIAL NUMBER', '(?:material|artikel|teile|produkt|sach)-?(?:nummer|nr)|part numbers?|skus?'],
    ['DESC', '(?:product|material|item|article) (?:names?|descriptions?)|descriptions?|designations?|bezeichnung(?:en)?|beschreibung(?:en)?'],
    ['MATERIAL', 'materials?|articles?|artikels?|items?|products?|produkte?s?|parts?|werkstoffe?s?'],
    ['CHARACTERISTIC', 'characteristics?|propert(?:y|ies)|parameters?|attributes?|(?:tested|test) (?:items?|names?|parameters?|characteristics?)|what (?:was|is) (?:tested|measured)|measurands?|merkmale?s?|eigenschaft(?:en)?|prüfmerkmale?s?|kenngrößen?'],
    ['SPEC', 'specifications?|specs?|specified|target(?: values?| ranges?)?|limits?|ranges?|tolerances?|requirements?|required|nominal(?: values?)?|allowed|permitted|sollwerte?s?|vorgaben?|grenzwerte?s?|anforderung(?:en)?'],
    ['RESULT', 'results?|measured values?|actual(?: values?)?|measurements?|readings?|istwerte?s?|ergebnis(?:se)?|messwerte?s?|findings?'],
    ['METHOD', 'methods?|standards?|prüfverfahren|verfahren'],
    ['MIN', 'min(?:imum|\\.)?|lower|at least|mindest\\p{L}*'], ['MAX', 'max(?:imum|\\.)?|upper|at most|höchst\\p{L}*'],
    ['PRICE UNITPRICE', 'unit prices?|einzelpreise?|prices? per unit|price per piece'], ['PRICE', 'prices?|preise?'],
    ['QTY', 'quantit(?:y|ies)|qty|menge|anzahl|number of (?:pieces|units)|how many'],
    ['HOURS', 'hours? worked|hours?|stunden|wochenarbeitszeit|working (?:time|hours)'],
    ['UNIT', 'units?(?: of measure(?:ment)?)?|uom|einheit(?:en)?'],
    ['DECISION', 'usage decisions?|decisions?|dispositions?|verdicts?|release (?:status|decision)|quality status|entscheidung|entscheid|verwendungsentscheid|freigabe|conclusions?|assessment'],
    ['TOTAL AMOUNT', 'gesamtbetrag|grand totals?|amount due|total due'], ['NET AMOUNT', 'nettobetrag|sub-? ?totals?|before (?:the )?(?:tax(?:es)?|vat)|net'], ['TAX', 'tax(?:es)?|vat|ust|mwst|umsatzsteuer'], ['TOTAL', 'totals?|gross|gesamt|brutto'],
    ['SHIPPING', 'shipping|freight|versand\\p{L}*'], ['AMOUNT', 'amounts?|betrag|sums?'], ['CURRENCY', 'currenc(?:y|ies)|währung(?:en)?'],
    ['PAYMENT', 'payments?|zahlungs\\p{L}*'], ['TERMS', 'terms|conditions?|bedingungen'], ['BANK', 'bank accounts?|iban|bankverbindung|bank'],
    ['FULL NAME', 'full names?'], ['FIRST NAME', 'first names?|given names?|vornamen?'], ['LAST NAME', 'last names?|surnames?|family names?|nachnamen?'],
    ['BIRTH DATE', 'dates? of birth|birth ?dates?|birthdays?|born on|geburtsdatum|出生日期'], ['REGISTRATION NUMBER', '出生证编号|registration numbers?'], ['PLACE', 'places?|locations?|地点'], ['BIRTH', 'births?|born|出生'],
    ['MOTHER', 'mothers?(?:\'s)?|母亲'], ['FATHER', 'fathers?(?:\'s)?|父亲'], ['CHILD', 'child(?:ren)?(?:\'s)?|newborns?|bab(?:y|ies)|infants?'], ['NAME', 'names?|姓名'],
    ['EMPLOYER', 'employers?|arbeitgeber\\p{L}*'], ['EMPLOYEE', 'employees?|arbeitnehmer\\p{L}*'], ['COMPANY', 'compan(?:y|ies)|firms?|business(?:es)?|organi[sz]ations?|firma|unternehmen'],
    ['SALARY', 'salar(?:y|ies)|wages?|pay|monatsgehalt|gehalt|remuneration|compensation'], ['START DATE', 'start(?:ing)? dates?|dates? of joining|beginn|begins? on'], ['LIMITED', 'limited|fixed[- ]term|temporary|befrist\\p{L}*'], ['CONTRACT', 'contracts?|vertrag\\p{L}*'],
    ['EMAIL', 'e-?mails?(?: address(?:es)?)?'], ['PHONE', '(?:tele)?phones?(?: numbers?)?|mobile'], ['CONTACT', 'contacts?(?: (?:information|details?|persons?))?'], ['ADDRESS', 'address(?:es)?|adresse|anschrift'], ['STATE', 'states?|provinces?'],
    ['EIN', 'ein|employer identification numbers?'], ['SIGNER', 'signers?|signator(?:y|ies)|signed by'], ['DEGREE', 'degrees?|education|qualifications?'], ['JOB TITLE', 'job titles?|current (?:position|role)'], ['LANGUAGE', 'languages?|sprachen?'],
    ['SERIAL NUMBER', 'serial(?: numbers?| no\\.?)?|seriennummer'], ['MACHINE', 'machines?|equipment|devices?'], ['TECHNICIAN', 'technicians?|service (?:staff|person\\p{L}*)'], ['CARRIER', 'carriers?|freight forwarders?|spediteur|spedition|shipping compan(?:y|ies)'], ['PACKAGES', 'packages?|parcels?|cartons?|packstücke?'],
    ['REMARK', 'remarks?|free text|bemerkung(?:en)?|anmerkung(?:en)?|hinweise?s?'], ['POSITION', 'pos(?:ition(?:en|s)?)?\\.?'],
    ['ISSUE', 'issued?|ausgestellt'], ['NEXT', 'next|follow-?up'], ['SERVICE DATE', 'service dates?|dates? of service'],
    ['NUMBER', 'numbers?|no\\.?|nos\\.?|nr\\.?|nummer|编号|identifiers?|ids?|codes?|digits?'], ['TEST', 'test(?:ed|ing|s)?|analy[sz]\\p{L}*|examin\\p{L}*|inspect\\p{L}*|measured|geprüft|prüfung(?:en)?'], ['DATE', 'dates?|datum|日期'],
    // who a value belongs to
    ['BUYER', 'customers?(?:\'s|s\')?|buyers?(?:\'s|s\')?|purchasers?(?:\'s|s\')?|clients?(?:\'s|s\')?|consignees?(?:\'s|s\')?|kunden?|käufer\\p{L}*|besteller\\p{L}*|acme(?: learning)?(?: ltd\\.?)?(?:\'s)?'],
    ['SELLER', 'suppliers?(?:\'s|s\')?|vendors?(?:\'s|s\')?|sellers?(?:\'s|s\')?|manufacturers?(?:\'s|s\')?|producers?(?:\'s|s\')?|lieferant\\p{L}*|hersteller\\p{L}*|verkäufer\\p{L}*'],
    ['SENDER', 'senders?(?:\'s|s\')?|absender\\p{L}*|issuers?(?:\'s)?'], ['RECEIVER', 'receivers?(?:\'s|s\')?|recipients?(?:\'s|s\')?|empfänger\\p{L}*'],
    ['YOURS', 'yours?|ihre?[nrms]?'], ['OURS', 'ours?|unsere?[nrms]?'],
  ].map(([t, re]) => [new RegExp('(?<![\\p{L}\\d])(?:' + re + ')(?![\\p{L}\\d])', 'gu'), ' ' + t + ' ']);
  const STOP = new Set(('a an the of and or in on at to for from by with as is are be it its this that these those which who if when while then than there here has have had was were will would can could may might should must do does ' +
    'printed print prints prints on called call named found find stands stand appears appear shown show page document documents field fields value values extract extraction take takes use uses used give gives get return returns write writes also often sometimes usually always any all each every one ones some same other others own only just exactly means mean like such eg ie etc ' +
    'und oder der die das des dem den ein eine einer eines im am zu zum zur von vom für mit auf').split(' '));
  const GENERIC = new Set(['NUMBER', 'DATE', 'NAME', 'AMOUNT', 'LINE', 'CONTACT']);
  const SIDES = ['BUYER', 'SELLER'];
  const plain = s => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/#/g, ' no ');
  const camel = s => String(s || '').replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2').replace(/_/g, ' ');
  const CACHE = new Map();
  const tokens = text => {
    if (CACHE.has(text)) return CACHE.get(text);
    let s = plain(text); LEX.forEach(([re, t]) => { s = s.replace(re, t); });
    const out = [...new Set(s.split(/[^\p{L}\p{N}]+/u).filter(w => w && !STOP.has(w)).map(w => /^[a-z]{4,}s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w).filter(w => w.length > 1))];
    if (CACHE.size > 3000) CACHE.clear(); CACHE.set(text, out); return out;
  };
  const norm = s => ' ' + plain(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  // the telling part of a label: "Blend no." and "the blend number" are both "blend"
  const core = s => norm(s).replace(/ (?:the|a|an|any|its|their|no|nos|nr|numbers?|nummer|dates?|datum|ids?|codes?)(?= )/g, '').trim();

  /* ---------- the values printed on a page ---------- */
  // who sent the document: the seller for invoices and most custom documents, the buyer for purchase orders and payment advices
  const senderSide = doc => doc.flow || (/^(purchaseOrder|paymentAdvice)/.test(doc.style || '') ? 'BUYER' : 'SELLER');
  const other = side => side === 'BUYER' ? 'SELLER' : 'BUYER';
  const DATEISH = /\d{4}-\d{2}-\d{2}|\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2},? \d{4}|\b\d{1,2}\.? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{4}|\d{4}年/i;
  function sideTokens(list, doc, label, ours) {
    const snd = senderSide(doc);
    return list.map(t => t === 'SENDER' ? snd : t === 'RECEIVER' || t === 'YOURS' ? other(snd) : t === 'OURS' ? (label || !ours ? snd : other(snd)) : t);
  }
  function candidates(doc, li) {
    const map = new Map();
    doc.blocks.forEach((b, i) => {
      if (!b.lbl || (li != null ? b.li !== li : b.li != null)) return;
      const key = b.lbl + '|' + String(b.k).split('.')[0] + (/address/i.test(b.lbl) ? '' : '|' + b.k); const c = map.get(key) || { lbl: b.lbl, idx: [], b };
      c.idx.push(i); map.set(key, c);
    });
    return [...map.values()].map(c => {
      const text = c.idx.map(i => doc.blocks[i].ocr || doc.blocks[i].t).join(' ').replace(/,$/, '');
      const tok = new Set(sideTokens(c.b.m ? c.b.m.split(' ') : tokens(c.lbl), doc, true)); const side = SIDES.find(s => tok.has(s)) || '';
      return { lbl: c.lbl, nl: norm(c.lbl), core: core(c.lbl), idx: c.idx, k: c.b.k, text, tok, side, near: new Set((c.b.nr || '').split(' ').filter(Boolean)), date: DATEISH.test(text), x: c.b.x, y: c.b.y };
    }).filter(c => c.text && !/^[-–—]+$/.test(c.text));
  }

  /* ---------- the prompt: field name, label, description and schema description ---------- */
  const EMPTY = /\b(?:empty|blank|null|nothing|no value|n\/a)\b|\b(?:do not|don't|never) (?:guess|invent|infer|derive|assume|make (?:it |one |anything )?up|estimate|calculate|fall back)\b|\bonly\b.{0,40}\b(?:if|when)\b|\bjust (?:if|when) (?:it is |it's |one is |there is )?(?:printed|present|stated|shown|given)|\b(?:optional|may be missing|can be missing|not always (?:printed|present|there|given))\b|\bif (?:printed|present|available|stated|shown|given)\b/;
  // "no" of "Order no." is no negation
  const NEG = /\b(?:not|never|no(?=\s+(?!or\b|and\b|is\b|may\b|can\b)[a-z])|don't|doesn't|isn't|aren't|won't|ignore|ignoring|exclude|excluding|except|other than|instead of|rather than|without|avoid|skip|unlike|different from|differs? from)\b/;
  const FLIP = /\b(?:but|use|take|instead|always|only)\b|;/;
  const VERB = /^\s*(?:to )?(?:be )?(?:use|used|take|taken|extract|return|confuse|confused|mix|mixed|read|pick|fill|enter|give|put|write|copy|choose|select|the same as)\b(?:\s+(?:it|this|that|them|in|up|with))*/i;
  // "suppliers also print it as ...": says who prints the value, not whom it belongs to
  const SUBJECT = /\b(?:some |many |most |other |the |our )?(?:suppliers?|vendors?|manufacturers?|sellers?|customers?|buyers?|companies)\b(?=\s+(?:(?:also|often|may|might|sometimes|usually|can|will|then) )*(?:print|call|name|write|use|label|show|state|refer|send|issue|put|list|give|mark))/gi;
  // "the order that we sent to the supplier" is not the supplier's
  const TOWHOM = /\b(?:sent|send|gave|given|give|placed|issued|passed|addressed)\b(?:\s+\w+)?\s+(?:to|with|at)\s+(?:the\s+|our\s+|this\s+|a\s+)?(?:suppliers?|vendors?|sellers?|manufacturers?)\b/gi;
  const CONDITION = /^\s*(?:and |or )?(?:if|when|where|in case|unless|should|for example (?:if|when))\b/;
  const OTHERTHING = /\b(?:is|are) (?:something else|wrong|another thing|irrelevant)\b/;
  const ABBR = /\b(?:no|nos|nr|ref|e\.g|i\.e|incl|excl|max|min|mfr|mfg|cert|cust|qty|art|pos|approx|st|vs|z\.b|bzw|prod|ltd|inc|co)\.$/i;
  // sentences; a full stop after an abbreviation ("Your ref.") does not end one
  function sentences(text) {
    const out = []; let cur = '';
    String(text || '').split(/(?<=[.!?\n])\s*/).forEach(p => { cur += (cur ? ' ' : '') + p.trim(); if (/[!?]$/.test(cur) || (/\.$/.test(cur) && !ABBR.test(cur)) || /\n$/.test(p)) { out.push(cur); cur = ''; } });
    if (cur.trim()) out.push(cur); return out.map(s => s.replace(/[.!?\s]+$/, '')).filter(Boolean);
  }
  const chunks = s => s.split(/,|;|\/| or | and | as |\(|\)|"|“|”|`|:| oder | und |\bcalled\b|\bprinted\b/).map(x => x.trim()).filter(Boolean);
  const NUMS = { four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  // who a date rule is for: "suppliers in the USA print month/day/year"
  const WHO = [['GB', /\b(?:uk|u\.k|british|britain|united kingdom|england|english|gb|corvane)\b/], ['US', /\b(?:us|u\.s|usa|american|america|united states|halden)\b/], ['DE', /\b(?:german|germany|brennwald)\b/], ['GB DE', /\beurope(?:an)?\b/]];
  const MDY = /month(?: first)?\s*[/\-, ]\s*day|\bmm\s*[/.-]\s*dd|\bm\/d\/y|month first|\b(?:us|u\.s\.?|usa|american)(?: date)? (?:style|formats?|notation|order|dates?|way)\b/;
  const DMY = /day(?: first)?\s*[/\-, ]\s*month|\bdd\s*[/.-]\s*mm|\bd\/m\/y|day first|\b(?:british|uk|european)(?: date)? (?:style|formats?|notation|order|dates?|way)\b/;
  const MONTHN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function dateRules(text) {
    const out = []; const low = plain(text);
    if (/(?:country|address|locale|region|nationality|home) of (?:the )?(?:supplier|sender|vendor|document|issuer)|(?:supplier|sender|vendor|issuer|document)(?:'s|s'|s)? (?:own )?(?:country|address|locale|region)|\bcountry\b.{0,40}\b(?:date|format|order)/.test(low)) out.push({ by: 'country' });
    if (/\b(?:after|later than|not before|never before|not earlier|never earlier|cannot be before|can't be before)\b.{0,40}\b(?:manufactur|produc|made)|\bother dates\b/.test(low)) out.push({ by: 'mfg' });
    sentences(low).forEach(s => {
      // a sentence can hold several rules: "UK suppliers write day/month/year, US suppliers month/day/year"
      const parts = s.split(/;|,|\bwhile\b|\bwhereas\b|\bbut\b|\band\b(?! year)/); let who = '';
      parts.forEach(p => {
        const w = WHO.filter(([, re]) => re.test(p)).map(([c]) => c).join(' '); if (w) who = w;
        const ex = p.match(/\b(\d{1,2})[/.](\d{1,2})[/.]\d{2,4}\b(.*)$/); const mon = ex && MONTHN.findIndex(x => new RegExp('\\b' + x).test(ex[3]));
        const fmt = ex && mon >= 0 && +ex[1] !== +ex[2] ? (+ex[1] === mon + 1 ? 'mdy' : +ex[2] === mon + 1 ? 'dmy' : '') : MDY.test(p) && DMY.test(p) ? '' : MDY.test(p) ? 'mdy' : DMY.test(p) ? 'dmy' : '';
        if (fmt) out.push({ fmt, who: who.split(' ').filter(Boolean) });
      });
    });
    return out;
  }
  // the prompt of one field, read once: words that count, words that exclude, and rules for the output
  function prompt(doc, f, schemaDesc) {
    const name = camel(f.name); const desc = String(f.desc || ''); const both = plain(desc + '. ' + (schemaDesc || ''));
    // "our order" on the page is the sender's. In a description it means us, the receivers, once the text says who
    // sends the document. A purchase order is always the one of the buyer
    const ours = /\b(?:suppliers?|vendors?|manufacturers?|sellers?|lieferanten?)\b|\bwe (?:are|receive|get|buy|bought|order|ordered|sent|placed|pay|use|keep)\b|\bsent to us\b|\b(?:incoming|inbound|goods receipts?)\b/.test(both) || senderSide(doc) === 'SELLER' && /\bour (?:own )?(?:purchase[- ]orders?|po|p\. ?o\.|bestellung)/.test(both);
    const T = s => sideTokens(tokens(s), doc, false, ours); const label = s => sideTokens(tokens(s), doc, true);
    const w = new Map(); const put = (t, n) => w.set(t, Math.max(w.get(t) || 0, GENERIC.has(t) ? n / 5 : n));
    const own = T(name); own.forEach(t => put(t, 3)); if (f.label) T(f.label).forEach(t => put(t, 2.5));
    const concept = t => LEXTOK.has(t) && !GENERIC.has(t);
    const qual = new Set([...own, ...T(f.label)].filter(t => !GENERIC.has(t)));
    const P = { f, w, qual, own, pos: [], neg: [], strict: false, rules: {}, dates: dateRules(desc).concat(dateRules(schemaDesc)) };
    // a capital inside a sentence ("Our order") quotes the page, where "our" is the sender's
    const addPos = s => chunks(s).forEach((c0, i) => {
      let c = c0; let side = []; const o = /^(.*?\S)\s+(?:of|for|in|from|to|within|next to|beside)\s+(.+)$/i.exec(c0);
      // "allowed range of the result": what follows says where, it is no other name of the field. "Item of the order" is one name
      const both1 = o ? T(o[1]).concat(T(o[2])) : []; const torn = T(c0).some(z => concept(z) && !both1.includes(z));
      if (o && !torn && T(o[1]).some(z => concept(z) && !SIDES.includes(z) && qual.has(z)) && T(o[2]).some(z => concept(z) && !SIDES.includes(z) && !qual.has(z))) { c = o[1]; side = T(o[2]).filter(z => SIDES.includes(z)); T(o[2]).forEach(z => put(z, 0.3)); }
      const t = (i && /^(?:Our|Unser)/.test(c) ? label(c) : T(c)).concat(side); P.pos.push({ n: norm(c), core: core(c), t }); t.forEach(z => put(z, 1.5));
    });
    const addNeg = s => chunks(s).forEach(c => { const all = /^(?:the |any )?(?:Our|Unser)/.test(c) ? label(c) : T(c); const t = all.filter(concept); P.neg.push({ n: norm(c), core: core(c), t: t.length ? t : all, text: c }); });
    let last = '';
    const statement = part => {
      const low = plain(part); if (!low.trim()) return;
      // "Not Our order; that is the sales order of the supplier": still about the wrong value
      if (OTHERTHING.test(low) || last === 'neg' && /^\s*(?:that|those|these|which)\b/.test(low)) { addNeg(part.replace(OTHERTHING, '')); return; }
      const cl = /,\s*(?:and|or|nor|but)\s+(?=.*\b(?:is|are|was|does|do|has|have|must|may|can|should)\b)/.exec(low); if (cl && NEG.test(low.slice(0, cl.index)) && NEG.test(low.slice(cl.index))) { statement(part.slice(0, cl.index)); statement(part.slice(cl.index + cl[0].length)); return; }
      const m = low.match(NEG); last = m ? 'neg' : 'pos'; if (!m) { addPos(part); return; }
      const before = part.slice(0, m.index); let after = part.slice(m.index + m[0].length).replace(VERB, ''); const fl = after.search(FLIP); let tail = '';
      if (fl >= 0) { tail = after.slice(fl); after = after.slice(0, fl); }
      const said = T(after).filter(concept);
      // "a retest date is not an expiry date" and "retest dates do not count": what stands in front is the wrong value.
      // Without a verb ("item of the order, not the article") it is the right one
      const verb = !said.length || /n't/.test(m[0]) || /\b(?:is|are|was|were|does|do|did|can|must|may|might|should|shall|will|has|have|counts?|means?)\s*$/.test(low.slice(0, m.index));
      if (verb && T(before).some(t => concept(t) && !qual.has(t)) && said.every(t => qual.has(t))) addNeg(before); else { addPos(before); addNeg(after); }
      if (tail) addPos(tail);
    };
    sentences(desc).forEach(raw => raw.split(/;| - | – /).forEach(part0 => {
      const part = part0.replace(SUBJECT, ' ').replace(TOWHOM, ' ');
      if (!EMPTY.test(plain(part))) { statement(part); return; }
      // "leave empty when only a retest date is printed": the condition names what must not be taken instead
      P.strict = true; let cond = false; const keep = [];
      part.split(',').forEach(seg => { const s = plain(seg); if (EMPTY.test(s) || CONDITION.test(s) || cond) { cond = cond || EMPTY.test(s); chunks(seg).forEach(c => { const t = T(c).filter(concept); if (t.some(z => !qual.has(z))) P.neg.push({ n: norm(c), core: core(c), t, text: c }); }); } else keep.push(seg); });
      if (keep.length) statement(keep.join(','));
    }));
    // an exclusion that says nothing beyond what is wanted anyway is no exclusion
    const wanted = new Set([...own, ...P.pos.flatMap(p => p.t)]);
    P.neg = P.neg.filter(n => n.t.length || n.n.trim()).map(n => Object.assign(n, { ok: n.t.some(t => concept(t) && !wanted.has(t)) }));
    if (sentences(schemaDesc).some(s => /\b(?:empty|blank|null)\b/.test(plain(s)) || /\b(?:do not|don't|never) (?:guess|invent|make)\b/.test(plain(s)))) P.strict = true;
    // whose value it is: said by the name, by an exclusion ("not the customer's lot") or, less strictly, by the description
    const sides = SIDES.filter(s => own.includes(s)); const psides = SIDES.filter(s => P.pos.some(p => p.t.includes(s))); const nsides = SIDES.filter(s => P.neg.some(n => n.ok && n.t.includes(s) && n.t.filter(t => !SIDES.includes(t)).every(t => !concept(t) || wanted.has(t))));
    P.side = sides.length === 1 ? sides[0] : nsides.length === 1 ? other(nsides[0]) : psides.length === 1 ? psides[0] : ''; P.firm = sides.length === 1 || nsides.length === 1;
    // rules for the output
    const R = P.rules; const d = plain(desc);
    const dg = d.match(/\b(\d{1,2}|four|five|six|seven|eight|nine|ten|eleven|twelve)[- ](?:digits?|figures|numerals|characters? digits)\b/); if (dg) R.digits = NUMS[dg[1]] || +dg[1];
    const st = d.match(/\b(?:starts?|begins?|starting|beginning) with "?'?([a-z0-9-]{1,8})/); if (st && /[\d-]/.test(st[1])) R.starts = st[1].toUpperCase();
    const ex = [...desc.matchAll(/(?:e\.g\.|for example|for instance|such as|example:?|like|looks like|format)\s*["'“`]?([A-Za-z]{0,4}[-/]?\d[A-Za-z0-9./-]{2,18})/gi)].map(x => x[1].replace(/[.,;)]+$/, '')).filter(x => !DATEISH.test(x)); if (ex.length) R.shape = ex.map(x => x.replace(/\d/g, '9').replace(/[A-Za-z]/g, 'A'));
    if (/\bonly (?:the |its |this )?(?:\w+ )?(?:number|digits|code)\b|\bjust the (?:number|digits|code)\b|\b(?:number|digits|code) only\b|\bnothing else\b|\bwithout (?:the |any |its )?(?:item|position|pos|line|suffix|slash|spaces? and|additions?|text|rest)\b|\bno (?:item|position|line item|suffix)\b|\b(?:omit|drop|strip|remove|cut|ignore|leave out|skip)\b.{0,24}\b(?:item|position|pos|line|suffix|slash|after)\b/.test(d)) R.code = true;
    if (/\b(?:upper ?case|capital letters|all caps|in capitals)\b/.test(d)) R.upper = true; if (/\blower ?case\b/.test(d)) R.lower = true;
    if (/\b(?:without|no|remove|strip) (?:any |the )?(?:spaces|blanks)\b/.test(d)) R.nospace = true;
    if (/decimal (?:point|dot|separator)|(?:point|dot) as (?:the |a )?decimal|thousands?[- ]separators?|without (?:any )?thousands?|no thousands?|plain numbers?|decimal comma|1234\.5|english number|iso number/.test(both)) R.num = true;
    const join = s => /\b(?:head(?:ing|er|line)s?|titles?|sub-?titles?|groups?|parents?|sub-?(?:rows?|items?|lines?|tests?|headings?|characteristics?|parameters?)|(?:row|line|entry) above|above (?:it|them)|main (?:rows?|tests?|characteristics?)|indented)\b/.test(s) && /\b(?:join|combin|concat|merg|includ|add|put|prefix|prepend|together|precede|front|before|both|full|complete|with|and|plus|repeat|as one)/.test(s);
    if (sentences(desc).concat(sentences(schemaDesc)).some(s => join(plain(s)))) R.join = /\bcolon\b/.test(both) ? ': ' : /\bslash\b/.test(both) ? ' / ' : /\bcomma\b/.test(both) ? ', ' : ' - ';
    if (/\bboth\b|\bmin\p{L}*\.?,? ?(?:and|\/|to|-|&)? ?(?:the )?max|\bfrom\b.{1,20}\bto\b|\b(?:lower|upper)\b.{1,20}\b(?:lower|upper)\b|\branges?\b|\blimits\b/u.test(sentences(desc).concat(sentences(schemaDesc).filter(s => /spec|limit|range|min/i.test(s))).map(plain).join('. '))) R.range = true;
    return P;
  }
  const LEXTOK = new Set(LEX.flatMap(([, t]) => t.trim().split(' ')));

  /* ---------- points for one printed value ---------- */
  const shapeOf = s => s.replace(/\d/g, '9').replace(/[A-Za-z]/g, 'A');
  const code = (text, R) => { if (R.digits) { const m = text.match(new RegExp('(?<!\\d)\\d{' + R.digits + '}(?!\\d)')); if (m) return m[0]; } if (R.starts) { const m = text.toUpperCase().match(new RegExp('(?<![A-Z0-9])' + R.starts.replace(/[-]/g, '\\-') + '[A-Z0-9-]*')); if (m) return m[0]; } const m = text.match(/[A-Za-z0-9]*[-/]?\d[A-Za-z0-9-]*/); return m ? m[0] : text; };
  function rate(c, P) {
    const f = P.f; const why = []; const no = r => ({ c, s: -99, why: [r] }); const R = P.rules;
    if ((f.type === 'date' || P.own.includes('DATE')) && !c.date) return no('is no date');
    if (f.type === 'number' && !/\d/.test(c.text)) return no('is no number');
    const nx = P.neg.find(n => c.nl.trim() && (n.n === c.nl || c.core && n.core === c.core || c.nl.trim().includes(' ') && n.n.includes(c.nl) && (c.side || !n.t.some(t => SIDES.includes(t))))); if (nx) return no(`the description excludes "${c.lbl.replace(/[:.]$/, '')}"`);
    const ns = P.neg.find(n => n.ok && n.t.length && n.t.every(t => c.tok.has(t) || GENERIC.has(t)) && n.t.some(t => !GENERIC.has(t))); if (ns) return no(`the description excludes "${ns.text.trim()}"`);
    let s = 0; let hit = false;
    const lit = P.pos.find(p => c.nl.trim() && (p.n.includes(c.nl) || c.core && p.core === c.core)); const own = [...c.tok].some(t => !GENERIC.has(t));
    if (lit && own) { s += 6; hit = true; why.push(`the description names the label "${c.lbl.replace(/[:.]$/, '')}"`); }
    else if (c.tok.size > 1 && own && P.pos.some(p => p.t.length < 7 && [...c.tok].every(t => p.t.includes(t)))) { s += 4; hit = true; why.push('the description uses the same words'); }
    // names such as "date" or "amount" have nothing but a general word, so that word decides
    const bare = !P.qual.size; const sideOnly = !bare && [...P.qual].every(t => SIDES.includes(t));
    c.tok.forEach(t => { if (bare && P.own.includes(t)) { s += 3; hit = true; if (why.length < 2) why.push('fits the field name'); } else if (SIDES.includes(t) && !sideOnly) { if (!P.side && !P.w.has(t)) s -= 0.8; } else if (P.w.has(t)) { s += P.w.get(t); if (!GENERIC.has(t)) { hit = true; if (why.length < 2) why.push(P.qual.has(t) ? 'fits the field name' : 'fits a word of the description'); } } else s -= GENERIC.has(t) ? 0.3 : 0.8; });
    if (P.side && c.side) { if (P.side === c.side) s += 1.5; else { s -= P.firm ? 6 : 1.5; why.unshift(`belongs to the ${c.side === 'BUYER' ? 'customer' : 'supplier'}`); } } else if (P.side && !c.side && P.side !== c.snd) s -= 1;
    if (!hit && !P.strict && [...c.near].some(t => P.w.has(t) && P.w.get(t) >= 1.5)) { s = Math.max(s, 0) + 1.5; hit = true; why.push('closest thing on the page'); }
    if (R.digits || R.starts) { const m = R.digits ? new RegExp('(?<!\\d)\\d{' + R.digits + '}(?!\\d)').test(c.text) : new RegExp('(?<![A-Z0-9])' + R.starts.replace(/[-]/g, '\\-')).test(c.text.toUpperCase()); if (!hit && m && (R.digits || R.starts.length) > 1) { s = Math.max(s, 0) + 1.5; hit = true; why.push(R.digits ? `has ${R.digits} digits` : `starts with ${R.starts}`); } else if (hit) s += m ? 1 : -8; if (hit && !m) why.push(R.digits ? `has no ${R.digits} digits` : `does not start with ${R.starts}`); }
    if (hit && R.shape) { const ok = R.shape.some(x => c.text.split(/\s+/).some(w => shapeOf(w.replace(/[,;]$/, '')) === x)); s += ok ? 2 : -1.5; if (ok) why.push('looks like your example'); }
    if (!hit) return { c, s: -50, why: ['no word in common with the field'] };
    return { c, s: Math.round(s * 10) / 10, why };
  }
  const rank = (doc, P, li) => candidates(doc, li).map(c => { c.snd = senderSide(doc); return rate(c, P); }).sort((a, b) => b.s - a.s || a.c.y - b.c.y || a.c.x - b.c.x);

  /* ---------- reading the chosen value ---------- */
  const isoOf = (y, m, d) => { const t = new Date(Date.UTC(+y < 100 ? 2000 + +y : +y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === +d ? t.toISOString().slice(0, 10) : ''; };
  // both ways to read 05/12/2026; dates with dots are always day first
  function readings(raw) { const m = String(raw).match(/\b(\d{1,2})([./])(\d{1,2})[./](\d{2,4})\b/); if (!m) return null; const dmy = isoOf(m[4], +m[3], +m[1]); const mdy = m[2] === '.' ? '' : isoOf(m[4], +m[1], +m[3]); return { dmy, mdy, both: !!(dmy && mdy && dmy !== mdy) }; }
  function readDate(doc, raw, P) {
    const r = readings(raw); if (!r) return { v: DAI.norm(raw, 'date') };
    if (!r.both) return { v: r.dmy || r.mdy };
    const cc = doc.cc || ''; const rule = P.dates.find(d => d.fmt && d.who.length && d.who.includes(cc)) || P.dates.find(d => d.by) || P.dates.find(d => d.fmt && !d.who.length);
    if (rule && rule.by === 'mfg') { const mf = candidates(doc).find(c => c.tok.has('MFG')); const mr = mf && readings(mf.text); const ref = mr && !mr.both ? mr.dmy || mr.mdy : ''; if (ref) { const ok = ['mdy', 'dmy'].filter(k => r[k] >= ref); if (ok.length === 1) return { v: r[ok[0]], how: `read as ${ok[0] === 'dmy' ? 'day/month/year' : 'month/day/year'}, because the other reading lies before the date of manufacture` }; } }
    const fmt = rule && rule.fmt ? rule.fmt : rule && rule.by === 'country' ? (cc === 'US' ? 'mdy' : 'dmy') : 'mdy';
    return { v: r[fmt], how: `${raw.trim()} can be ${DAI.gen.day(r.dmy)} or ${DAI.gen.day(r.mdy)}; read as ${fmt === 'dmy' ? 'day/month/year' : 'month/day/year'}${rule ? ', as your description says' : ', because your description does not say which one holds'}` };
  }
  // 9,000 and 0,85: which sign is the decimal one depends on the language of the document
  const DEC = doc => /^(de|fr|es|it|pt)/.test(doc.loc || '') ? ',' : '.';
  const plainNums = (text, doc) => { const dec = DEC(doc); return String(text).replace(/\d[\d.,]*\d|\d/g, n => { const t = dec === ',' ? n.replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.') : n.replace(/,(?=\d{3}(?:\D|$))/g, ''); return t; }); };
  DAI.gen = { tokens, readings, day: iso => { if (!iso) return '-'; const d = new Date(iso + 'T00:00:00Z'); return `${d.getUTCDate()} ${d.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' })} ${d.getUTCFullYear()}`; } };
  function finish(doc, c, P, li) {
    const f = P.f; const R = P.rules; let raw = c.text; let v = raw; let idx = c.idx; const how = [];
    // a characteristic below a heading: the row alone says "Component A"
    const g = li != null && idx.length ? doc.blocks[idx[0]].gt : ''; const gb = g ? doc.blocks.findIndex(b => b.k === g) : -1;
    if (gb >= 0 && R.join) { v = doc.blocks[gb].t + R.join + v; raw = v; idx = [gb, ...idx]; how.push('heading and row joined'); } else if (gb >= 0) how.push(`the heading "${doc.blocks[gb].t}" above the row is not part of the value`);
    // limits in two columns
    if (li != null && (c.tok.has('MIN') || c.tok.has('MAX')) && c.tok.has('SPEC')) {
      const col = k => doc.blocks.findIndex(b => b.li === li && b.m && b.m.split(' ').includes(k) && b.m.split(' ').includes('SPEC') && !/^[-–—]+$/.test(b.t)); const a = col('MIN'); const z = col('MAX');
      if (!/\d/.test(c.text)) how.length = 0; else if (R.range) { v = a >= 0 && z >= 0 ? `${doc.blocks[a].t} - ${doc.blocks[z].t}` : a >= 0 ? `min. ${doc.blocks[a].t}` : `max. ${doc.blocks[z].t}`; raw = v; idx = [a, z].filter(i => i >= 0); how.push('both limits of the range'); } else how.push('the table has two columns with limits, the description asks for one value');
    }
    if (R.code || R.digits) { const n = code(v, R); if (n !== v) { v = n; how.push(R.digits ? `only the ${R.digits} digits` : 'only the number'); } }
    if (f.type === 'date') { const d = readDate(doc, v, P); if (d.how) how.push(d.how); v = d.v; }
    else if (f.type === 'number') v = DAI.norm(plainNums(v, doc), 'number');
    else if (f.type === 'string') { if (R.num && /\d/.test(v)) { const n = plainNums(v, doc); if (n !== v) how.push('numbers with a decimal point'); v = n; } }
    else v = DAI.norm(v, f.type);
    if (R.nospace) v = v.replace(/\s+/g, ''); if (R.upper) v = v.toUpperCase(); if (R.lower) v = v.toLowerCase();
    return { value: v, raw, idx, how };
  }

  /* ---------- list of values: which value fits what the page says ---------- */
  const SAYS = [['BAD', /\b(?:not|nicht|keine?)\b[^.;]{0,40}\b(?:released?|approved?|accepted|passed|conform\w*|freigegeben|freigabe)\b/g, 1], ['DEV', /\b(?:deviat\w*|concession|waiver|restrict\w*|limited|reservations?|conditional\w*|with conditions?|under condition|abweich\w*|auflagen?|bedingt|sonderfreigabe|exception)\b/g],
    ['BAD', /\b(?:reject\w*|blocked?|refus\w*|scrap\w*|fail(?:ed|s)?|denied|declined|quarantin\w*|gesperrt|abgelehnt|sperr\w*|on hold)\b/g], ['OK', /\b(?:releas\w*|approv\w*|accept\w*|pass(?:ed|es)?|conforms?|compliant|cleared|ok|freigegeben|freigabe|bestanden|i\. ?o\.)\b/g]];
  const NODEV = /\b(?:no|without|keine?|ohne|free of)\b[^.;,]{0,20}\b(?:deviat\w*|restrict\w*|reservations?|abweich\w*|einschränk\w*)/g;
  const says = text => { let s = plain(text).replace(NODEV, ' '); const out = new Set(); SAYS.forEach(([t, re, cut]) => { if (new RegExp(re.source).test(s)) out.add(t); if (cut) s = s.replace(new RegExp(re.source, 'g'), ' '); }); return out; };
  function choose(doc, f, P) {
    const lov = f.lov || []; if (!lov.length) return null;
    const best = rank(doc, P)[0]; const c = best && best.s > 0 ? best.c : null; const page = doc.blocks.map(b => b.t).join(' '); const stmt = c ? c.text : ''; const st = says(stmt);
    const rows = lov.map(x => {
      // the word "conditional" alone does not tell which statements it stands for
      const nm = plain(camel(x.v) + ' ' + (x.l || '')).replace(/\bconditional\w*/g, ''); const d = plain(x.d); const why = []; let s = /\bconditional/i.test(x.v) && st.has('DEV') ? 0.5 : 0;
      // "without restriction", "no deviation" in the description of a value: the opposite counts against it
      const neg = says((d.match(/\b(?:without|no|not|never|free of)\b[^,.;]*/g) || []).join(' . ').replace(/\b(?:without|no|not|never|free of)\b/g, '')); const dp = says(d.replace(/\b(?:without|no|free of)\b[^,.;]*/g, ' ')); const np = says(nm);
      if (st.size) {
        st.forEach(t => { if (np.has(t)) { s += 2; why.push('the value itself fits'); } else if (dp.has(t)) { s += t === 'OK' ? 1.2 : 3; why.push('its description fits'); } });
        if (neg.has('DEV') && st.has('DEV')) { s -= 3; why.push('its description rules out deviations'); } if (st.has('BAD') && (np.has('OK') || dp.has('OK')) && !np.has('BAD') && !dp.has('BAD')) s -= 2;
      }
      const words = tokens(camel(x.v)).concat(tokens(x.l || '')); const pt = norm(stmt || page); if (words.length && words.every(w => tokens(stmt || page).includes(w) || pt.includes(' ' + plain(w) + ' '))) { s += 2.5; why.push(stmt ? 'the statement uses this word' : 'the page uses this word'); }
      const dt = tokens(x.d).filter(t => !GENERIC.has(t)); const got = dt.filter(t => tokens(stmt || page).includes(t)).length; if (got && !st.size) { s += Math.min(2, got * 0.7); why.push('words of its description stand on the page'); }
      return { x, s, why };
    }).sort((a, b) => b.s - a.s);
    if (!rows.length || rows[0].s <= 0) return { none: true, rows, c };
    return { value: rows[0].x.v, raw: stmt || rows[0].x.v, idx: c ? c.idx : [], rows, c };
  }

  /* ---------- one field ---------- */
  const seeded = (doc, f, li) => DAI.rng([doc.name, f.name, li == null ? '' : li, 'ai'].join('|'))();
  function run(doc, f, li, schemaDesc) {
    const P = prompt(doc, f, schemaDesc);
    if (f.type === 'list of values') { const r = choose(doc, f, P); return { P, lov: r, out: r && !r.none ? { value: r.value, raw: r.raw, idx: r.idx, how: [] } : null }; }
    const rows = rank(doc, P, li); const top = rows[0];
    return { P, rows, out: top && top.s >= 1 ? finish(doc, top.c, P, li) : null };
  }
  // confidence scores of generative AI are no measure of quality (SAP Help says so), so they do not depend on the choice.
  // A sample page can fix them: for single texts (b.sure) or as a range for the whole page (doc.sure)
  DAI.gen.sure = (doc, f, li, idx) => { const own = (idx || []).map(i => (doc.blocks[i] || {}).sure).filter(Boolean); if (own.length) return Math.min(...own); const [a, b] = doc.sure || [0.66, 0.98]; return a + seeded(doc, f, li) * (b - a); };
  DAI.gen.field = (doc, f, li, schemaDesc) => { const r = run(doc, f, li, schemaDesc); if (!r.out || (r.out.value === '' && !r.out.raw)) return null; return Object.assign({ conf: DAI.gen.sure(doc, f, li, r.out.idx) }, r.out); };

  /* ---------- Why this value? (learning aid of this practice site) ---------- */
  DAI.gen.explain = (doc, f, li, schemaDesc) => {
    const r = run(doc, f, li, schemaDesc); const P = r.P; const o = r.out; const hits = r.lov ? [] : r.rows.filter(z => z.s > -50); const rows = hits.slice(0, 6); const rest = r.lov ? 0 : r.rows.length - rows.length;
    const said = [P.strict ? 'Leave the field empty when nothing fits' : '', P.rules.digits ? `Take the ${P.rules.digits} digits only` : P.rules.code ? 'Take the number only' : '', P.rules.starts ? `The value starts with ${P.rules.starts}` : '', P.rules.join && li != null ? 'Join a heading with the rows below it' : '', P.rules.range && li != null ? 'Both limits of a range' : '', P.rules.num ? 'Numbers with a decimal point, no thousands separators' : '', P.rules.upper ? 'Upper case' : '', P.rules.lower ? 'Lower case' : '',
      f.type === 'date' ? P.dates.map(d => d.by === 'country' ? 'Date format of the country the document comes from' : d.by === 'mfg' ? 'The date lies after the date of manufacture' : `${d.fmt === 'dmy' ? 'Day/month/year' : 'Month/day/year'}${d.who.length ? ' for ' + d.who.map(c => ({ GB: 'the United Kingdom', US: 'the USA', DE: 'Germany' }[c])).join(' and ') : ' for all documents'}`).join('; ') : '',
      ...P.neg.filter(n => n.ok).map(n => `Not: ${n.text.trim()}`)].filter(Boolean);
    const table = r.lov ? `<table class="dai-why"><tr><th>Value of the list</th><th>Points</th><th>Why</th></tr>${r.lov.rows.map(z => `<tr class="${o && z.x.v === o.value ? 'on' : ''}"><td>${esc(z.x.v)}</td><td>${Math.round(z.s * 10) / 10}</td><td>${esc(z.why.join(', ') || 'nothing fits')}</td></tr>`).join('')}</table>${r.lov.c ? `<p class="small">Statement on the page: "${esc(r.lov.c.text)}"</p>` : ''}`
      : rows.length ? `<table class="dai-why"><tr><th>Printed label</th><th>Text on the page</th><th>Points</th><th>Why</th></tr>${rows.map((z, i) => `<tr class="${o && i === 0 ? 'on' : ''}"><td>${esc(z.c.lbl)}</td><td>${esc(z.c.text)}</td><td>${z.s}</td><td>${esc(z.why.join(', '))}</td></tr>`).join('')}</table>${hits.length <= 6 && rest ? `<p class="small">The other ${rest} texts ${li == null ? 'of the page' : 'of this row'} have no word in common with the field and its descriptions.</p>` : ''}`
        : `<p>No label ${li == null ? 'on the page' : 'of the table'} has a word in common with the name, the label or the description of the field.</p>`;
    return `<p>${o && o.value !== '' ? `Value: <b>${esc(o.value)}</b>${o.how.length ? ` (${esc(o.how.join('; '))})` : ''}` : 'The field stays empty.'}</p>${table}
      <p class="small">${said.length ? `Understood from the descriptions: ${esc(said.join('. '))}.` : 'The descriptions of the field and the schema contain no rule that this practice model understands.'}</p>
      <p class="small muted">A help of this practice site, not a feature of SAP Document AI. A real language model weighs the same texts, but nobody can list its points.</p>`;
  };
  DAI.gen.run = run;
})();
