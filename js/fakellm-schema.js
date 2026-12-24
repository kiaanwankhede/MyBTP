/* Answers as JSON by schema: where the values come from. The rules before this file know dates, IDs, leave requests, labels and
   summaries. This file adds what a text says about people, places, amounts, counts with their unit, ratings and stock, lists of
   items, people, tasks or words, a "not" before a yes-or-no value, and small equations. A number never comes from an order number,
   a date or a year by accident, the limits of the schema are kept, and what the text does not say is null where the schema allows
   it. Loads after fakellm-terms.js. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.valueFor || !FakeLLM.found) return;
  const F = FakeLLM; const base = F.fromSchema.bind(F), baseSum = F.sum.bind(F);

  /* ---------- numbers and units ---------- */
  const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, fifty: 50, hundred: 100 };
  const N = `(?:\\d[\\d.,]*\\d|\\d|${Object.keys(WORDS).join('|')})`; const CUR = '(?:EUR|USD|GBP|INR|CHF|JPY|€|\\$|£|₹|euros?|dollars?|pounds?|rupees|francs)';
  // "1,250.50", "1.250,50", "12,5" or "three"
  const num = s => {
    const t = String(s === undefined || s === null ? '' : s).trim().toLowerCase(); if (t in WORDS) return WORDS[t];
    if (/^[1-9]\d{0,2}(?:\.\d{3})+,\d+$|^[1-9]\d{0,2}(?:\.\d{3}){2,}$/.test(t)) return +t.replace(/\./g, '').replace(',', '.'); if (/^\d+,\d{1,2}$/.test(t)) return +t.replace(',', '.');
    const v = parseFloat(t.replace(/,/g, '')); return Number.isFinite(v) ? v : undefined;
  };
  const numIn = s => { const m = new RegExp(`(?<![\\w.])-?${N}(?![\\w])`, 'i').exec(String(s || '')); return m ? num(m[0]) : undefined; };
  // the words of a key: "unitPrice" and "unit_price" are both unit, price
  const wordsOf = k => String(k).replace(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z\d]+/).filter(Boolean);
  const stem = w => (w.length > 4 ? w.replace(/ies$/, 'y').replace(/(?:sses|ches|shes|xes)$/, x => x.slice(0, -2)).replace(/([^s])s$/, '$1') : w).replace(/[^a-z\d]/g, '');
  const UNIT = { gb: 'gb|gigabytes?', tb: 'tb|terabytes?', mb: 'mb|megabytes?', kg: 'kg|kilos?|kilograms?', g: 'g|grams?', km: 'km|kilomet(?:er|re)s?', cm: 'cm', mm: 'mm', m: 'm|met(?:er|re)s?', l: 'l|lit(?:er|re)s?', celsius: '°\\s?c|degrees?', temperature: '°\\s?c|degrees?|°', percent: '%|percent', percentage: '%|percent', pct: '%|percent', kwh: 'kwh', watt: 'w|watts?', weeks: 'weeks?', months: 'months?', years: 'years?', nights: 'nights?', days: 'days?' };
  // the text with everything blanked out that is a number but no quantity: addresses, dates, times, IDs, phone numbers, zip codes, years
  const MON = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const NOISE = [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+|https?:\/\/\S+/g, /\b\d{4}-\d{2}-\d{2}(?:T[\d:.Z+-]+)?\b|\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g,
    new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s*(?:to|-|–|until|till|and)\\s*\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\b\\.?(?:,?\\s+\\d{4}\\b)?`, 'gi'), new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\b\\.?(?:,?\\s+\\d{4}\\b)?|\\b${MON}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4}\\b)?|\\b${MON}\\s+\\d{4}\\b`, 'gi'),
    /\b\d{1,2}:\d{2}(?:\s*[ap]\.?m\b\.?)?|\b\d{1,2}\s*[ap]\.?m\b\.?/gi, /\b(?:order|invoice|ticket|case|customer|contract|account|number|no\.|nr\.|po|id)\s*(?:number|no\.?|nr\.?)?\s*[#:]?\s*\d{3,}\b/gi, /#\s?\d+\b/g, /\b[A-Za-z]{1,8}[-_/]\d[\w/-]*\b|\b[A-Z]{1,6}\d{2,}\w*\b/g, /\+\d[\d ()/-]{7,}\d|\b0\d{2,5}[ /-]\d[\d -]{4,}\d/g,
    /\b\d{5,6}(?=\s+[A-Z][a-zà-ÿ])/g, new RegExp(`(?<!${CUR}\\s?)\\b(?:19|20)\\d{2}\\b(?!\\s?(?:${CUR}|[a-z]))`, 'gi')];
  const quiet = t => NOISE.reduce((s, re) => s.replace(re, x => '¤'.repeat(x.length)), String(t || ''));

  /* ---------- "Label: value" in the text ---------- */
  const VAGUE = /^(?:name|date|number|id|type|code|value|no|nr|status|total|address)$/;
  const labels = t => {
    const at = []; const re = /(^[ \t]*(?:[-*•]\s*)?\**|[.;|,(]\s+\**|\s{2,}\**|\s-\s+\**)([A-Za-z][A-Za-z]*(?:[ /-][A-Za-z]+){0,3})\**\s*[:=]\**[ \t]+(?=\S)/gm; let m;
    while ((m = re.exec(t))) { if (!/^$|^[ \t\-*•]*$/.test(m[1].replace(/\n/g, '')) && !/^[A-Z]/.test(m[2])) continue; at.push({ name: wordsOf(m[2]), from: m.index + m[1].length, to: m.index + m[0].length }); re.lastIndex = m.index + m[0].length; }
    return at.map((x, i) => ({ name: x.name, value: String(t).slice(x.to, at[i + 1] ? at[i + 1].from : undefined).split('\n')[0].split(/(?<!\b(?:Dr|Mr|Mrs|Ms|Prof|St|No|Nr|Inc|Ltd|Co|Corp|e\.g|i\.e))\.\s+(?=[A-Z])|\s*[;|]\s*/)[0].replace(/[\s.,;:(*•-]+$/, '').trim() })).filter(x => x.value);
  };
  const labelled = (k, t) => {
    const w = wordsOf(k).map(stem); let best, top = 0; labels(t).forEach(l => { const n = l.name.map(stem); const p = n.join() === w.join() ? 4 : w.every(x => n.includes(x)) ? 3 : n.every(x => w.includes(x)) && !(n.length === 1 && VAGUE.test(n[0])) ? 2 : 0; if (p > top) { top = p; best = l.value; } });
    return best;
  };

  /* ---------- people, places, companies ---------- */
  /* ---------- the call: the whole prompt, and what the model would say without a schema ---------- */
  let C = { raw: '', given: '', to: '', say: () => '' }; let inside = false;
  const LANGS = 'English|German|French|Spanish|Hindi|Italian|Japanese|Portuguese|Dutch|Polish|Chinese|Korean|Arabic|Russian|Turkish|Swedish|Czech|Marathi|Tamil|Bengali';
  const context = (raw, sys, given) => {
    const all = `${sys}\n${raw}`; const memo = {}; const to = /\btranslat/i.test(all) && (new RegExp(`\\b(?:in|into|to)\\s+(?:the\\s+)?(${LANGS})\\b`).exec(all) || [])[1];
    return { raw, given, to: to || '', say: rule => { if (memo[rule] !== undefined || inside || !raw.trim()) return memo[rule] || ''; inside = true; try { const r = F.reply(raw, { model: 'gpt-5.4', system: [sys, rule].filter(Boolean).join('\n'), history: [] }); const t = String((r && r.text) || ''); memo[rule] = /^\s*[[{]|^\s*```|^I am not sure what the result should be/.test(t) ? '' : t.trim(); } catch (e) { memo[rule] = ''; } finally { inside = false; } return memo[rule]; } };
  };
  const bare = t => t.replace(/^#{1,6} .*$/gm, '').replace(/\*\*|`|^\s*[-*•]\s+/gm, '').replace(/\n{2,}/g, '\n').trim(); const bullets = t => t.split('\n').map(l => (/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/.exec(l) || [])[1]).filter(Boolean);
  const FIRST = new Set('Aarav Aditi Ahmed Aisha Ajay Alex Ali Alice Amara Amit Ana Andrea Andreas Anita Anja Anjali Anna Anne Arjun Asha Barbara Ben Bernd Bob Brian Carla Carlos Carol Charles Chen Chris Christian Christine Clara Claudia Daniel David Deepak Diana Diego Divya Elena Emily Emma Erik Eva Fatima Felix Francesca Frank Gaurav George Grace Greta Hannah Hans Hassan Heike Helen Henry Ines Ingrid Isabel Ivan Jack Jakob James Jan Jane Jennifer Jens Jessica Jia Joao Johannes John Jonas Jose Julia Julian Karan Karen Karin Karl Katharina Kate Kavita Kenji Kevin Kiran Klaus Lakshmi Lara Laura Lea Lena Leo Li Linda Lisa Lucas Lucia Luis Lukas Luke Manish Marco Maria Marie Mark Markus Marta Martin Mary Mateo Matthias Max Maya Meera Mehmet Mei Mia Michael Miguel Mohammed Monika Nadia Natalie Neha Nikhil Nina Noah Nora Olga Oliver Olivia Omar Oscar Paul Paula Peter Petra Philipp Pooja Priya Rachel Rahul Raj Rajesh Ralf Ravi Rita Robert Rohan Rohit Rosa Ruth Sabine Sam Samira Samuel Sandra Sanjay Sara Sarah Shreya Simon Sneha Sofia Sophie Stefan Steve Sunil Suresh Susan Sven Tanja Theo Thomas Tim Tina Tom Tomas Ulrike Uwe Vera Victor Vijay Vikram Wei William Yasmin Yuki Yusuf Zoe'.split(' '));
  const DOES = '(?:is|was|has|had|will|would|wants?|needs?|asks?|asked|writes?|wrote|calls?|called|lives?|lived|works?|worked|joins?|joined|reports?|reported|orders?|ordered|applied|applies|requests?|requested|bought|says?|said|sends?|sent|books?|booked|complains?|complained|\\(|,\\s+(?:our|the|a|an|\\d))';
  F.people = t => {
    const out = [], put = (v, i) => { if (!out.some(x => x.v === v)) out.push({ v, i }); }; const s = String(t || ''); let m;
    const re = /\bMASKED_PERSON(?:_\d+)?\b|\b(?:(?:Mr|Ms|Mrs|Dr|Prof)\.?\s+)?([A-Z][a-zà-ÿ]+(?:-[A-Z][a-zà-ÿ]+)?)((?:\s+(?:von|van|de|der|del|al|bin|el|da|di))*\s+[A-Z][a-zà-ÿ]+(?:-[A-Z][a-zà-ÿ]+)?)\b/g;
    while ((m = re.exec(s))) { if (!m[1] || FIRST.has(m[1]) || /^(?:Mr|Ms|Mrs|Dr|Prof)\b/.test(m[0])) put(m[0].replace(/^(?:Mr|Ms|Mrs)\.?\s+/, ''), m.index); else re.lastIndex = m.index + m[1].length; }
    if (!out.length) F.found('People', s).filter(v => new RegExp(`${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*${DOES}`).test(s) && !/\b(?:Paper|Energy|Systems|Group|Foods|Motors|Logistics|Software|Solutions|Services|Bank|Cloud|Core|Studio|Suite|Hub|Team|Department|Office|Street|Road|City)\b/.test(v)).forEach(v => put(v, s.indexOf(v)));
    if (!out.length) { const one = /\b([A-Z][a-zà-ÿ]+)\b/g; while ((m = one.exec(s))) if (FIRST.has(m[1])) put(m[1], m.index); }
    return out.sort((a, b) => a.i - b.i).map(x => x.v);
  };
  const personFor = (k, t) => { const p = F.people(t); if (!p.length) return undefined; const hi = (/\b(?:Hi|Hello|Dear|Hey)\s+(?:(?:Mr|Ms|Mrs|Dr)\.?\s+)?([A-Z][a-zà-ÿ]+(?:\s+[A-Z][a-zà-ÿ]+)?)/.exec(t) || [])[1]; const isHi = x => hi && (x === hi || x.startsWith(`${hi} `) || hi.startsWith(x)); return /recipient|receiver|addressee/i.test(k) ? p.find(isHi) || p[0] : p.find(x => !isHi(x)) || p[0]; };
  const COUNTRY = 'Germany|Austria|Switzerland|France|Italy|Spain|Portugal|Netherlands|Belgium|Denmark|Sweden|Norway|Finland|Poland|Czech Republic|Hungary|Greece|Turkey|Ireland|United Kingdom|UK|England|Scotland|India|China|Japan|South Korea|Singapore|Indonesia|Thailand|Vietnam|Philippines|Australia|New Zealand|United States|USA|US|Canada|Mexico|Brazil|Argentina|Chile|South Africa|Kenya|Nigeria|Egypt|Morocco|Saudi Arabia|United Arab Emirates|UAE|Israel';
  const cap2 = '[A-Z][a-zà-ÿ]+(?:[ -][A-Z][a-zà-ÿ]+)?'; const isCountry = x => new RegExp(`^(?:${COUNTRY})$`).test(x);
  const cityFor = (k, t) => {
    const role = /from|origin|departure|start/i.test(k) ? 'from' : /to\b|destination|arrival|target/i.test(k) ? 'to' : ''; const known = F.found('Places', t).filter(x => !isCountry(x));
    if (role) { const m = new RegExp(`\\b${role}\\s+(${cap2})`).exec(t); if (m) return m[1]; }
    const zip = new RegExp(`\\b\\d{4,6}\\s+(${cap2})\\b`).exec(t); if (zip) return zip[1]; if (known.length) return role === 'to' ? known[known.length - 1] : known[0]; const m = new RegExp(`\\b(?:in|near|at)\\s+(${cap2})`).exec(t); return m && !isCountry(m[1]) && !/^(?:January|February|March|April|May|June|July|August|September|October|November|December|SAP)/.test(m[1]) ? m[1] : undefined;
  };
  const STREET = /\b[A-Z][\w-]*(?:stra(?:ss|ß)e|str\.|weg|platz|allee|gasse)\s+\d+\s?[a-z]?\b|\b\d+[a-z]?\s+(?:[A-Z][\w'-]+\s+){1,3}(?:Street|Road|Avenue|Lane|Drive|Boulevard|Way|St\.?|Rd\.?|Ave\.?)(?![a-z])/;
  const WHEN = new RegExp(`\\b(?:(?:next|this|coming)\\s+)?(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\\b|\\b(?:tomorrow|today|tonight|next (?:week|month|year)|end of (?:the )?(?:week|month|year))\\b|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\b|\\b${MON}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`, 'i');
  const company = t => { const m = /\b([A-Z][\w&.-]*(?:\s[A-Z][\w&.-]*){0,3}\s(?:GmbH(?: & Co\. KG)?|AG|SE|KG|Inc|Ltd|LLC|Corp|B\.V|S\.A|Pvt Ltd|plc))\b\.?/.exec(t); return m ? m[1] : undefined; };

  /* ---------- texts ---------- */
  const SHOP = [[/headphones|earbuds|speaker|soundbar|microphone/i, 'Audio'], [/laptop|notebook|tablet|monitor|keyboard|mouse|printer|router/i, 'Computers'], [/phone|charger|smartwatch/i, 'Phones and accessories'], [/camera|lens|tripod/i, 'Cameras'], [/kettle|toaster|blender|mixer|coffee|pan\b|knife|cookware/i, 'Kitchen'], [/chair|desk|table|sofa|shelf|lamp|mattress/i, 'Furniture'], [/shoes?|jacket|shirt|coat|trousers|dress|socks/i, 'Clothing'], [/tent|backpack|bottle|hiking|camping|bike/i, 'Outdoor'], [/book|novel/i, 'Books'], [/game|toy|puzzle/i, 'Toys and games']];
  const stock = t => { const m = /\b(out of stock|sold out|not in stock|in stock|limited stock|back ?order(?:ed)?|pre-?order|available (?:from|again)[^.,;\n]{3,30}|discontinued)\b/i.exec(t); return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1) : undefined; };
  // [number, scale, text] of a rating: "4.7 out of 5", "five stars" or "rated 4.7"
  const rated = t => { const a = /(\d{1,3}(?:[.,]\d+)?)\s*(?:out of|\/)\s*(5|10|100)\b/i.exec(t); if (a) return [num(a[1]), +a[2], `${a[1]} out of ${a[2]}`]; const b = /\b(\d(?:\.\d)?|one|two|three|four|five)[- ]?stars?\b/i.exec(t); if (b) return [num(b[1]), 5, `${b[1]} stars`]; const c = /\brat(?:ed|ing)\s*(?:of|is|:)?\s*(\d(?:\.\d+)?)\b/i.exec(t); return c ? [num(c[1]), 0, c[1]] : null; };
  const near = (words, t) => { const m = new RegExp(`\\b(?:${words})\\b\\s*(?:number|no\\.?|nr\\.?|id|code|#|:|is)*\\s*#?\\s*([A-Z]{0,8}[-/]?\\d[\\w/-]{2,})`, 'i').exec(t); return m ? m[1].replace(/[-/]+$/, '') : undefined; };
  const TEXTS = [
    [/^(?:first|given) name$/, t => { const p = F.people(t)[0]; return p && p.split(' ').filter(x => !/^(?:Dr|Prof)\.?$/.test(x))[0]; }],
    [/^(?:last|family) name$|^surname$/, t => { const p = F.people(t)[0]; return p && / /.test(p) ? p.replace(/^(?:Dr|Prof)\.?\s+/, '').split(' ').slice(1).join(' ') : undefined; }],
    [/^(?:employee|full|customer|contact|sender|requester|applicant|patient|user|author|person|guest|candidate|participant|assignee|owner|approver|recipient|receiver|passenger|traveler|traveller|buyer|manager)?(?: ?(?:name|person))?$|^(?:requested|created|reported|submitted|sent) by$/, (t, k) => personFor(k, t) || (/customer|buyer|name|recipient|receiver|sender/.test(k) ? company(t) : undefined)],
    [/^(?:payment terms?|terms)$/, t => (/\b(?:due (?:in|within)|payable (?:in|within)|net|within|payment terms?:?)\s*(\d+ days)\b/i.exec(t) || [])[1]], [/^(?:item|product|article|material)(?: name)?$/, t => (itemsIn(t)[0] || {}).name],
    [/^(?:payee|beneficiary)(?: name)?$/, t => company(t) || personFor('name', t)], [/^(?:unit|uom|unit of measure)$/, t => (/\b(boxes|packs?|bottles?|bags?|kg|lit(?:er|re)s?|hours?|days?|sets?|pairs?|rolls?)\b/i.exec(t) || ['pieces'])[0]],
    [/^(?:vendor|supplier|company|seller|manufacturer|organi[sz]ation|employer|client|customer)(?: name)?$/, t => company(t)],
    [/\b(?:city|town|location|origin|destination|departure|arrival|place|venue|headquarters?|hq)\b/, (t, k) => cityFor(k, t)], [/^(?:from|to)(?: city)?$/, (t, k) => cityFor(k, t)], [/\bcountry\b/, t => (new RegExp(`\\b(?:${COUNTRY})\\b`).exec(t) || [])[0]],
    [/^(?:zip|postal|post|pin)(?: ?code)?$|^pincode$|^plz$/, t => (/\b(\d{4,6})(?=\s+[A-Z][a-zà-ÿ])/.exec(t) || /\b(?:zip|postal|pin)(?:\s?code)?\s*:?\s*(\d{4,6})\b/i.exec(t) || /(?<=[a-z]\s)(\d{5,6})\b/.exec(t) || [])[1]],
    [/^(?:street|street address|address(?: line(?: 1)?)?)$/, t => (STREET.exec(t) || [])[0]],
    [/^(?:invoice|bill)(?: (?:number|no|nr|id))?$/, t => near('invoice|inv|bill', t) || (/\b(?:INV|RE|RG)[-_ ]?\d[\w-]*/.exec(t) || [])[0]], [/^(?:po|purchase order)(?: (?:number|no|id))?$/, t => near('purchase order|po', t)],
    [/^(?:\w+ )?(?:id|number|no|code|reference|ref)$/, (t, k) => { const w = k.split(' ').slice(0, -1).filter(x => x.length > 1).join(' '); return w && w !== 'phone' ? near(w, t) || (/^(?:employee|staff|user|customer|client|ticket|case|incident|material|product|item|serial|asset|contract|tracking|request|reference)$/.test(w) ? (/\b[A-Z]{1,8}-?\d{3,}\b/.exec(t) || [])[0] : undefined) : (/\b[A-Z]{1,8}-?\d{3,}\b/.exec(t) || /\b\d{4,10}\b/.exec(quiet(t)) || [])[0]; }], [/^iban$/, t => (/\b[A-Z]{2}\d{2}(?:\s?[A-Z\d]{4}){3,7}(?:\s?[A-Z\d]{1,3})?\b/.exec(t) || [])[0]],
    [/^(?:start|end|meeting|departure|arrival|delivery|pickup|from|to|until)?(?:^| )time$|^(?:start|end)s? at$/, (t, k) => { const all = t.match(/\b\d{1,2}:\d{2}(?:\s*[ap]\.?m\b)?|\b\d{1,2}\s*[ap]m\b/gi) || []; return all[/^(?:end|to|until|arrival)/.test(k) ? 1 : 0]; }],
    [/\b(?:due|deadline|date|day|when)\b/, t => F.dates(t)[0] || (WHEN.exec(t) || [])[0]], [/^(?:availability|stock(?: status)?|available)$/, stock], [/^(?:rating|stars|review score|score)$/, t => (rated(t) || [])[2]],
    [/^(?:url|link|website|homepage)$/, t => F.found('Links', t)[0]], [/^(?:discount|tax|vat|tax rate|percentage)$/, t => F.found('Percentages', t)[0]], [/^(?:price|unit price|cost|amount|total|budget|salary|fee|total amount|total price)$/, (t, k) => { const m = money(k, t); return m && m.raw; }],
    [/^(?:colou?rs?|variants?)$/, t => (/\b(?:available|comes|offered) in\s+([^.;\n]+)/i.exec(t) || [])[1]], [/^(?:final answer|answer|result|solution)$/, t => { const e = F.equation(t); return e ? e.answer : baseSum(t).replace(/^.*=\s*/, '').replace(/\*/g, '') || undefined; }]];

  // what an event, a dish or a document is called: "going to a science fair on Friday", "Project kick-off on 12 March", "Tomato soup for four"
  const title = s => s.trim().replace(/[\s,:-]+$/, '').replace(/(^|\s)([a-z])(?=[a-z]{3})/g, (a, b, c) => b + c.toUpperCase());
  const called = t => {
    const m = /\b(?:go(?:ing|es)? to|attend(?:ing|s)?|visit(?:ing|s)?|join(?:ing|s)?|invited? (?:you |us |all )?to|plan(?:ning|s)?|hav(?:e|ing)|schedul(?:e|ed|ing)|organi[sz](?:e|es|ing)|celebrat(?:e|es|ing))\s+(?:a|an|the|our|their)\s+([\w' -]{3,60}?)(?=\s+(?:on|at|in|with|this|next|tomorrow|today|from|for|to|and)\b|[.,;:!?\n]|$)/i.exec(t); if (m) return title(m[1]);
    const h = /^\s*(?:the |our |a |an )?([A-Z][\w'&-]*(?:\s+(?!(?:on|at|with|from|for|in|by|is|are|was|were|will|takes?|costs?|has|have|starts?|begins?)\b)[\w'&-]+){0,6})(?=\s*(?::|,|\(|\s(?:on|at|with|from|for|in|by|is|are|was|will|takes?|costs?|has|starts?|begins?)\b))/.exec(t); return h && !FIRST.has(h[1].split(' ')[0]) && !/^(?:Hi|Hello|Dear|Hey|Please|Thanks?|We|I|You|They|It|This|That|There|If|When|Can|Could|Book|Order)\b/.test(h[1]) ? h[1] : undefined;
  };
  // "name" means different things: a product next to a price, an event next to participants, a person next to an e-mail address
  const nameKind = props => { const k = Object.keys(props || {}).map(x => wordsOf(x).join(' ')).join('|'); return /\b(?:price|in stock|sku|unit|quantity|brand|category|colou?rs?)\b/.test(k) ? 'product' : /\b(?:participants?|attendees|venue|event|agenda|action items)\b/.test(k) ? 'event' : /\b(?:ingredients|servings|minutes|recipe)\b/.test(k) ? 'dish' : ''; };

  /* ---------- amounts and other numbers ---------- */
  const monies = t => { const re = new RegExp(`(${CUR})\\s?(${N})(?![\\w])|(?<![\\w.,])(${N})\\s?(${CUR})(?![a-z])`, 'gi'); const out = []; let m; while ((m = re.exec(t))) { const v = num(m[2] || m[3]); if (v !== undefined) out.push({ v, i: m.index, end: m.index + m[0].length, raw: m[0].trim() }); } return out; };
  // which of several amounts belongs to a key: the one next to its word, the total for a total, the first one otherwise
  const money = (k, t) => {
    const L = monies(t); if (!L.length) return undefined; const by = re => L.find(x => re.test(t.slice(Math.max(0, x.i - 28), x.i).replace(/^.*[;.\n]\s/s, '').replace(/^.*\d/s, ''))) || L.find(x => new RegExp(`^\\s*(?:is |for |of |as )?(?:the |a |in )?(?:${re.source})`, 'i').test(t.slice(x.end, x.end + 24)));
    const w = wordsOf(k); const own = w.filter(x => /^(?:net|tax|vat|discount|shipping|delivery|fee|deposit|rent|salary|budget|refund|gross|subtotal|limit|balance|payment|cost)$/.test(x)); if (own.length) { const x = by(new RegExp(`\\b(?:${own.map(y => (y === 'tax' || y === 'vat' ? 'tax|vat' : y)).join('|')})\\b`, 'i')); if (x) return x; if (!own.some(y => /^(?:cost|budget|salary|payment|gross|rent|fee)$/.test(y))) return undefined; }
    if (w.some(x => /^(?:total|sum|gross|grand|overall|amount)$/.test(x))) { const x = by(/\b(?:total|sum|altogether|in all|amount)\b/i); if (x) return x; if (w.some(y => /^(?:total|sum|grand|overall)$/.test(y))) return L.reduce((a, b) => (b.v > a.v ? b : a)); }
    if (w.includes('price') || w.includes('unit')) { const x = by(/\b(?:price|at|each|per)\b/i) || L.find(y => /^\s*(?:each|per|a piece|apiece)\b/i.test(t.slice(y.end, y.end + 12))); if (x) return x; } return L[0];
  };
  const hours = t => { const h = /(\d+(?:[.,]\d+)?)\s*(?:hours?|hrs?|h)\b/i.exec(t), m = /(\d+)\s*(?:minutes?|mins?)\b/i.exec(t); if (/\bhalf an hour\b/i.test(t)) return 0.5; if (!h && !m) return /\ban hour\b/i.test(t) ? 1 : undefined; return (h ? num(h[1]) : 0) + (m ? +m[1] / 60 : 0); };
  const span = t => { const d = F.dates(t); return d.length > 1 ? Math.round((Date.parse(d[1]) - Date.parse(d[0])) / 864e5) : undefined; };
  const TWO = `(?:(?!${N}\\b)[a-z-]+\\s+){0,2}`; const PEOPLE = '(?:people|persons?|guests?|adults|passengers?|participants?|attendees|colleagues|employees|travell?ers|seats)';
  const mood = t => { const m = F.valueFor('sentiment', t); return m === 'positive' ? 1 : m === 'negative' ? -1 : 0; };
  // the range of a rating: minimum and maximum of the schema, "0 to 100" in the description, or what is usual for the key
  const rangeOf = (key, ps) => { const d = /(\d+(?:\.\d+)?)\s*(?:-|–|to|and|\.\.)\s*(\d+(?:\.\d+)?)/.exec(ps.description || ''); const usual = /\b(?:rating|stars?)\b/.test(key) ? [1, 5] : /\bpercent/.test(key) ? [0, 100] : [0, 1]; const lo = ps.minimum ?? ps.exclusiveMinimum ?? (d ? +d[1] : undefined), hi = ps.maximum ?? ps.exclusiveMaximum ?? (d ? +d[2] : undefined); return [lo ?? (hi !== undefined ? 0 : usual[0]), hi ?? usual[1], hi !== undefined]; };
  const NUMS = [
    [/\b(?:confidence|probability|certainty|likelihood)\b/, (t, key, ps) => { const [lo, hi] = rangeOf(key, ps); return lo + (hi - lo) * 0.95; }],
    [/\b(?:rating|stars?|score|grade|satisfaction)\b/, (t, key, ps) => { const [lo, hi, given] = rangeOf(key, ps); const r = rated(t); if (r && r[0] >= lo && (!given || r[0] <= hi)) return r[0]; if (!given && !/\b(?:rating|stars?)\b/.test(key)) return undefined; const g = mood(t); return lo + (hi - lo) * (g > 0 ? 0.9 : g < 0 ? 0.1 : 0.5); }],
    [/\bage\b/, t => { const m = /\b(\d{1,3})[- ]years?[- ]old\b|\baged?\s+(\d{1,3})\b|\bage\s*(?:is|:)?\s*(\d{1,3})\b|[A-Z][a-zà-ÿ]+\s*\((\d{2})\)|[A-Z][a-zà-ÿ]+,\s+(\d{2})(?=[,.\s])/.exec(t); return m ? +m.slice(1).find(Boolean) : undefined; }],
    [/^(?:.* )?year$|^(?:founded|established|since|built|born|launched|released)(?: in)?$/, t => { const m = /\b(?:founded|established|since|built|born|launched|released)\s+(?:in\s+)?(?:[A-Z][a-z]+\s+)?((?:18|19|20)\d{2})\b/.exec(t) || /\b((?:19|20)\d{2})\b/.exec(t); return m ? +m[1] : undefined; }], [/\b(?:words?|word count)\b.*\bcount\b|^(?:number of )?words$/, t => (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length], [/\bcharacters?\b/, t => t.length], [/\bsentences?\b/, t => F.sentencesOf(t).length],
    [/\b(?:reviews?|ratings|votes)\b/, t => { const m = /(\d[\d.,]*)\s*\+?\s*(?:customers?|reviews?|ratings|votes|users)\b/i.exec(t); return m ? num(m[1]) : undefined; }],
    [/\b(?:minutes|mins)\b|^duration$/, t => { const h = hours(t); return h === undefined ? undefined : Math.round(h * 60); }], [/\bhours?\b/, t => hours(t)], [/^nights$|\bnumber of nights\b/, t => { const m = new RegExp(`(${N})\\s+nights?\\b`, 'i').exec(t); return m ? num(m[1]) : span(t); }],
    [/\bdays\b/, t => { const m = new RegExp(`(${N})\\s+(?:working |business |calendar )?days?\\b`, 'i').exec(t); const s = span(t); return m ? num(m[1]) : s === undefined ? undefined : s + 1; }],
    [/\b(?:people|persons|guests?|passengers?|participants?|attendees|seats|travell?ers|party|headcount|employees)\b/, t => { const m = new RegExp(`(${N})\\s+${TWO}${PEOPLE}\\b`, 'i').exec(quiet(t)) || new RegExp(`\\b(?:table|party|group|room|reservation|team)\\s+(?:for|of)\\s+(${N})\\b`, 'i').exec(t); return m ? num(m[1]) : F.people(t).length || undefined; }],
    [/\b(?:servings?|serves|portions?)\b/, t => { const m = new RegExp(`(${N})\\s+(?:servings?|portions?)\\b|\\bserves\\s+(${N})\\b|\\bfor\\s+(${N})(?=\\s*(?:people|persons?|[.,:;)]|$))`, 'i').exec(t); return m ? num(m[1] || m[2] || m[3]) : undefined; }],
    [/\b(?:quantity|qty|units|pieces|count)\b/, (t, key) => { const r = itemsIn(t); return r.length && !/\b(?:word|character|line)\b/.test(key) ? r[0].qty : undefined; }],
    [/\b(?:percent|percentage|pct|share)\b|\b(?:tax|vat|discount|interest) rate\b/, t => { const m = /(\d[\d.,]*)\s?(?:%|percent)/i.exec(t); return m ? num(m[1]) : undefined; }],
    [/\b(?:price|cost|amount|total|sum|gross|net|tax|vat|budget|salary|fee|revenue|discount|shipping|deposit|rent|value|subtotal|balance|refund|payment|eur|usd|inr)\b/, (t, key) => { const m = money(key, t); return m ? m.v : undefined; }],
    [/^(?:final answer|answer|result|solution|value|x)$/, t => { const e = F.equation(t); return e ? e.value : numIn(baseSum(t).replace(/^.*=\s*/, '').replace(/\*/g, '')); }]];
  // a number with the unit or the noun of the key: "storage_gb" in "512 GB", "bedrooms" in "three bedrooms", "floor" in "floor 4"
  const byNoun = (key, t) => {
    const q = quiet(t); const ws = key.split(' '); for (const w of ws.filter(x => UNIT[x])) { const other = ws.filter(x => x !== w && x.length > 2 && !UNIT[x]).map(stem).join('|'); const n = `(-?${N})\\s?(?:${UNIT[w]})(?![a-z])`;
      const u = (other && (new RegExp(`${n}\\s*(?:of\\s+)?(?:[a-z-]+\\s+)?(?:${other})`, 'i').exec(q) || new RegExp(`\\b(?:${other})\\w*\\s*(?:of|is|:|with|at)?\\s*${n}`, 'i').exec(q))) || new RegExp(n, 'i').exec(q); if (u) return num(u[1]); }
    for (const w of key.split(' ').filter(x => x.length > 2 && !/^(?:number|num|count|total|of|the|max|min|quantity|amount|value|per|size)$/.test(x)).map(stem)) { const m = new RegExp(`(?<![\\w.])(${N})\\s+${TWO}${w}\\w*`, 'i').exec(q) || new RegExp(`\\b${w}\\w*\\s*(?:is|are|was|of|:|=|about|at|to|for)?\\s*(?:about |around |up to |exactly )?(-?\\d[\\d.,]*\\d|-?\\d)(?!\\w)`, 'i').exec(q); if (m) return num(m[1]); }
    return undefined;
  };

  /* ---------- lists ---------- */
  const NOT_ITEM = new RegExp(`^(?:${CUR}|and|or|of|at|to|from|for|by|with|in|on|is|was|are|were|per|each|am|pm|the|a|an|out|more|less|times?|percent|people|persons?|guests?|adults|employees|colleagues|customers?|users|reviews?|ratings|votes|stars?|days?|hours?|hrs?|minutes?|mins?|seconds?|weeks?|months?|years?|nights?|kg|km|cm|gb|mb|tb|degrees|${MON})$`, 'i');
  // "2 laptops at 900 EUR and 10 boxes of paper": number, name and price of every item
  const itemsIn = t => {
    const q = quiet(t); const out = []; const re = new RegExp(`(?<![\\w.,-])(${N})\\s*(?:x|×)?\\s*(?:(?:pcs\\.?|pieces?|units?|boxes|packs?|packets?|bottles?|bags?|cans?|sets?|pairs?|rolls?|reams?|crates?)\\s+(?:of\\s+)?)?([A-Za-z][\\w-]*(?:\\s(?!(?:at|for|and|or|to|by|with|from|on|in|per|each|costs?|that|which|will|should|must|are|is|was|were|have|has|need|needs|please|arrived|broken|missing|total)\\b)[A-Za-z][\\w-]*){0,3})`, 'gi'); let m;
    while ((m = re.exec(q))) { if (NOT_ITEM.test(m[2].split(' ')[0]) || NOT_ITEM.test(m[2])) { re.lastIndex = m.index + m[1].length + 1; continue; } const qty = num(m[1]); const end = m.index + m[0].length; const p = new RegExp(`^\\s*(?:\\([^)]*\\)\\s*)?(?:at|for|à|@|:|,|-|–|costs?|priced at)?\\s*(?:a price of\\s*)?(?:(${CUR})\\s?(${N})|(${N})\\s?(${CUR}))`, 'i').exec(q.slice(end)); out.push({ qty, name: t.slice(end - m[2].length, end), price: p ? num(p[2] || p[3]) : undefined, i: m.index, all: p && /^\s*(?:for|:)/i.test(p[0]) && !/^\s*(?:each|per|a piece)\b/i.test(q.slice(end + p[0].length)) }); }
    return out;
  };
  const ITEM = { name: /^(?:name|product|item|article|title|material|description|desc|part|(?:product|item|article|material)(?: (?:name|description))?)$/, qty: /^(?:quantity|qty|count|number|pieces|units|amount)$/, price: /^(?:unit |net |gross |single |list )?(?:price|cost)(?: per (?:unit|piece))?$/, sum: /^(?:line )?(?:total|sum|subtotal|amount|total price|line amount)$/ };
  const rowsOf = (k, it, t) => {
    const keys = Object.keys(it.properties || {}); const is = (x, re) => re.test(wordsOf(x).join(' ')); const key = wordsOf(k).join(' ');
    // steps of an equation: the first text explains, the second one is the result of the step
    const eq = /\bsteps?\b/.test(key) && F.equation(t); if (eq) { const ks = keys.filter(x => /string/.test([].concat(it.properties[x].type || 'string'))); if (ks.length) return eq.steps.map((s, i) => Object.fromEntries(keys.map(x => [x, x === ks[0] ? s[0] : x === ks[1] ? s[1] : i + 1]))); }
    const nameKey = keys.find(x => is(x, ITEM.name)), qtyKey = keys.find(x => x !== nameKey && is(x, ITEM.qty)); const items = nameKey && (qtyKey || keys.some(x => is(x, ITEM.price))) ? itemsIn(t) : [];
    if (items.length) return items.map((x, i) => { const seg = t.slice(x.i, items[i + 1] ? items[i + 1].i : x.i + 120); const row = fill(it, {}, seg); const one = x.price === undefined ? undefined : x.all && x.qty ? x.price / x.qty : x.price;
      keys.forEach(y => { const v = y === nameKey ? x.name : y === qtyKey ? x.qty : is(y, ITEM.price) ? one : is(y, ITEM.sum) ? (one === undefined ? undefined : one * x.qty) : null; if (v === null) return; row[y] = v === undefined ? (nullable(it.properties[y]) ? null : row[y]) : [].concat(it.properties[y].type).includes('string') ? String(v) : +(+v).toFixed(2); }); return row; });
    // one row per person or per line of a list
    const P = keys.some(x => /\b(?:name|person|employee|owner|participant)\b/.test(wordsOf(x).join(' '))) && /\b(?:people|persons?|participants?|attendees|employees|guests|contacts|members|passengers|candidates|users|team|colleagues|travell?ers|authors|speakers)\b/.test(key) ? F.people(t) : [];
    if (P.length) return P.map((p, i) => fill(it, {}, t.slice(t.indexOf(p), P[i + 1] ? t.indexOf(P[i + 1]) : undefined)));
    const todo = /\b(?:tasks?|actions?|todos?|to dos?|next steps?|assignments?)\b/.test(key) && !/^The text names/.test(F.todos(t)) ? F.todos(t).split('\n').map(x => /^- (?:\*\*(.+?):\*\* )?(.+)$/.exec(x)).filter(Boolean) : [];
    if (todo.length) return todo.map(m => { const row = fill(it, {}, `${m[1] || ''} ${m[2]}`); keys.forEach(x => { const y = wordsOf(x).join(' '); if (/^(?:task|action|title|description|name|item|todo|text|what)(?: item| description)?$/.test(y)) row[x] = m[2].charAt(0).toUpperCase() + m[2].slice(1); else if (/^(?:owner|assignee|assigned to|person|responsible|who|name)$/.test(y)) row[x] = m[1] || (nullable(it.properties[x]) ? null : 'not specified'); }); return row; });
    const lines = t.split('\n').map(l => (/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/.exec(l) || [])[1]).filter(Boolean); return lines.length > 1 ? lines.map(l => fill(it, {}, l)) : null;
  };
  const split = s => String(s).replace(/[.!?]+$/, '').split(/\s*(?:,|;|\band\b|\bor\b|&)\s*/).map(x => x.replace(/^(?:the|a|an)\s+/i, '').trim()).filter(x => x && x.length < 60);
  const WORDLISTS = [
    [/\b(?:tags?|keywords?|topics?|themes?|labels?)\b/, t => F.keywordsOf(t, 4).split('\n').map(x => x.slice(2))], [/\be ?mails?\b/, t => F.found('E-mail addresses', t)], [/\bphones?\b/, t => F.found('Phone numbers', t)], [/\b(?:people|persons?|participants?|attendees|guests|members|employees|recipients|authors|speakers|passengers|names?)\b/, t => F.people(t)],
    [/\b(?:dates?|deadlines?)\b/, t => { const d = F.dates(t); return d.length ? d : F.found('Dates', t); }], [/\b(?:cit(?:y|ies)|locations?|places?|towns?)\b/, t => F.found('Places', t).filter(x => !isCountry(x))], [/\bcountr/, t => t.match(new RegExp(`\\b(?:${COUNTRY})\\b`, 'g')) || []], [/\b(?:compan|organi[sz]ation|vendor|supplier|brand)/, t => F.found('Companies', t)], [/\b(?:urls?|links?)\b/, t => F.found('Links', t)], [/\b(?:amounts?|prices?)\b/, t => F.found('Amounts', t)],
    [/\b(?:products?|items?|articles?|materials?)\b/, t => itemsIn(t).map(x => x.name)], [/\b(?:tasks?|actions?|todos?|next steps?)\b/, t => { const x = F.todos(t); return /^The text names/.test(x) ? [] : x.split('\n').map(l => l.replace(/^- /, '').replace(/\*\*/g, '')); }], [/\bsteps\b/, t => { const e = F.equation(t); return e ? e.steps.map(s => `${s[0]} ${s[1]}`) : []; }],
    [/\b(?:colou?rs?|variants?|sizes?|options?)\b/, t => { const m = /\b(?:available|comes|offered) in\s+([^.;\n]+)/i.exec(t); return m ? split(m[1]) : []; }], [/\b(?:features?|specs?|specifications?|benefits?|highlights?)\b/, t => { const m = /\b(?:with|features?|includes?|offers?)\s+(?!a\b)([^.;\n]+)/i.exec(t); return m ? split(m[1]) : []; }],
    [/\b(?:skills?|technolog(?:y|ies)|tools?|programming languages?|tech stack)\b/, t => { const m = /\bskills?\s*:\s*([^.\n]+)/i.exec(t); const a = m ? split(m[1]) : []; return a.length ? a : [...new Set(t.match(/\b(?:ABAP(?: OO| Cloud)?|SAPUI5|UI5|SAP Fiori|Fiori|CDS|CAP|RAP|OData|SAP HANA|HANA|SAP BTP|S\/4HANA|SQLScript|SQL|Python|JavaScript|TypeScript|Java|Node\.js|C\+\+|C#|Go|PHP|HTML|CSS|React|Angular|Docker|Kubernetes|Git|Excel|Power BI|Tableau|Terraform|AWS|Azure|LangChain|n8n|Scrum|project management|communication|teamwork|leadership)(?![\w+#])/gi) || [])]; }], [/\blanguages?\b/, t => [...new Set(t.match(/\b(?:English|German|French|Spanish|Italian|Portuguese|Dutch|Polish|Hindi|Marathi|Tamil|Telugu|Bengali|Urdu|Arabic|Turkish|Russian|Chinese|Mandarin|Japanese|Korean)\b/g) || [])]],
    [/\bquestions?\b/, t => F.sentencesOf(t).filter(x => /\?$/.test(x))], [/\b(?:points?|facts?|findings?|insights?|takeaways?|bullets?|arguments?|reasons?|sentences?)\b/, t => F.sentencesOf(t).slice(0, 5)]];
  const list = (k, ps, v, t) => {
    const it = ps.items || { type: 'string' }; const cut = a => (ps.maxItems !== undefined ? a.slice(0, ps.maxItems) : a); if (ps.maxItems === 0) return []; const key = wordsOf(k).join(' '); const min = ps.minItems || 0; const ty = [].concat(it.type || (it.properties ? 'object' : 'string')).find(x => x !== 'null');
    if (it.properties) { const old = Array.isArray(v) ? v : []; const rows = rowsOf(k, it, t) || (old.length > 1 ? old : null); if (rows) return cut(rows); const one = fill(it, (old[0] && typeof old[0] === 'object' && old[0]) || {}, t); const lines = C.given ? [] : bullets(C.say('')); if (lines.length > 1) { const ks = Object.keys(it.properties).filter(x => [].concat(it.properties[x].type || 'string').includes('string') && !it.properties[x].enum); return cut(lines.map(l => { const m = /^\*\*(.+?):?\*\*:?\s*(.*)$/.exec(l); const row = { ...one }; if (ks[0]) row[ks[0]] = bare(m ? m[1] : l); if (ks[1]) row[ks[1]] = m && m[2] ? bare(m[2]) : row[ks[1]]; return row; })); } return Object.values(one).some(x => typeof x === 'string' ? x && x !== 'not specified' : x && typeof x !== 'object') || min ? [one] : []; }
    if (it.enum) { const low = quiet(t).toLowerCase(); const hit = it.enum.filter(e => new RegExp(`\\b${String(e).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[_-]+|\s+/g, '[ _-]?')}`).test(low)); const e = hit.length ? hit : [F.enumFor && F.enumFor(it.enum, t)].filter(x => x !== undefined); return cut(e.length || !min ? e : it.enum.slice(0, min)); }
    if (ty === 'number' || ty === 'integer') { const L = monies(t); return cut(L.length && /amount|price|cost|sum/.test(key) ? L.map(x => x.v) : (quiet(t).match(/(?<![\w.])-?\d+(?:\.\d+)?(?![\w])/g) || []).map(Number)); }
    if (ty === 'boolean') return []; if (ty === 'array') return [];
    const said = labelled(k, t); let a = said ? split(said) : []; const w = WORDLISTS.find(([re]) => re.test(key)); if (!a.length && w) a = w[1](t);
    if (!a.length) { const s = stem(key.split(' ').pop()); const m = s.length > 2 && new RegExp(`\\b${s}\\w*\\s*(?::|are|is|include|includes|such as|like|of|in)\\s+([^.\\n]+)`, 'i').exec(t); if (m) a = split(m[1]); } if (!a.length && /^[^.!?\n]{3,200}$/.test(t) && /,/.test(t)) a = split(t); a = [...new Set(a)].slice(0, 20);
    if (!a.length && !C.given) a = bullets(C.say('')).map(x => bare(x).replace(/[.]$/, '')); return cut(a.length >= min ? a : a.concat(F.sentencesOf(t), Array(min).fill('not specified')).slice(0, min));
  };

  /* ---------- yes or no ---------- */
  const YES = [[/\brefund\b/, t => (/\b(?:refund\w*|money back|reimburs\w*)\b/i.test(t) ? !/\b(?:no|not|without)\s+(?:\w+\s+){0,2}(?:refund|money back)/i.test(t) : undefined)], [/\b(?:in stock|available|availability)\b/, t => { const s = stock(t); return s ? /^(?:in|limited)/i.test(s) : undefined; }], [/\b(?:pii|personal data|personal information)\b/, t => /[\w.+-]+@[\w-]+\.\w|\+\d[\d ()/-]{7,}\d/.test(t) || F.people(t).length > 0], [/\b(?:is )?question\b/, t => /\?/.test(t)], [/\bspam\b/, t => /\b(?:winner|won|lottery|free money|click here|act now|viagra|crypto offer|prize)\b/i.test(t)], [/\bpositive\b/, t => mood(t) > 0], [/\bnegative\b/, t => mood(t) < 0], [/\b(?:reply|response|answer|follow up)\b/, t => /\?|\bplease\b|\b(?:can|could|when|where) (?:you|i|we|is|will)\b/i.test(t)]];
  const yesNo = (k, ps, v, t) => {
    const key = wordsOf(k).join(' '); const said = labelled(k, t); if (said && /^(?:yes|true|no|false|none)\b/i.test(said)) return /^(?:yes|true)/i.test(said); const rule = YES.find(([re]) => re.test(key)); const r = rule && rule[1](t); if (r !== undefined && rule) return r;
    const w = key.split(' ').filter(x => x.length > 3 && !/^(?:needs?|wants?|requires?|required|requested|should|contains?|includes?|flag|have|with|this|been)$/.test(x)).map(stem);
    const hit = w.find(x => new RegExp(`\\b${x}`, 'i').test(t)); if (hit) return !new RegExp(`\\b(?:not|no|never|without|cannot|can't|isn't|wasn't|hasn't|haven't|didn't|don't|doesn't|won't)\\s+(?:[\\w-]+\\s+){0,3}${hit}`, 'i').test(t) && v !== false;
    return v === true ? true : nullable(ps) ? null : false;
  };

  /* ---------- one of several labels ---------- */
  const literal = (en, t) => { const low = t.toLowerCase(); return en.find(e => new RegExp(`(?<![a-z])${String(e).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[_-]+|\s+/g, '[ _-]?')}(?![a-z])`).test(low)); };
  const choose = (k, en, v, t) => {
    const said = labelled(k, t); const e = said && en.find(x => String(x).toLowerCase() === said.toLowerCase()); if (e !== undefined && said) return e; const key = wordsOf(k).join(' ');
    if (/\b(?:sentiment|mood|tone|polarity)\b/.test(key) && F.moodOf) { const m = F.moodOf(t).s; const x = en.find(y => String(y).toLowerCase() === 'mixed') && en.find(y => String(y).toLowerCase() === m); return x || v; }
    if (/\b(?:priority|urgency|severity|importance|impact|risk(?: level)?)\b/.test(key)) { const at = re => en.find(x => re.test(String(x))); if (String(v).toLowerCase() !== 'low' || literal(en, t) !== undefined) return v; const many = /\b(\d{2,})\s+(?:\w+\s+)?(?:users|colleagues|people|employees|customers)\b/i.exec(t); return ((many && +many[1] >= 10) || /\b(?:can(?:no|')t work|production|nobody can|everybody)\b/i.test(t) ? at(/^high/i) : /\b(?:cannot|can't|unable|error|wrong|twice|refund|before|deadline|waiting|stopped|failed|missed|late|delay\w*|flicker\w*|broken|crash\w*|freez\w*|frozen|does(?:n't| not) (?:start|work|open|print|connect|charge))\b/i.test(t) ? at(/^(?:medium|normal)/i) : undefined) || v; }
    if (!/\b(?:category|type|topic|label|queue|department|team|reason|issue|class|area|intent)\b/.test(key) || en.length < 2 || literal(en, t) !== undefined || (F.issueOf(t) && F.enumFor(en, t) !== undefined) || !en.every(x => typeof x === 'string' && /^[A-Za-z][\w &-]{1,28}$/.test(x))) return v;
    const names = en.map(x => x.replace(/[_-]+/g, ' ').replace(/^./, y => y.toUpperCase())); const c = F.classify(`Classify the ticket.\nTicket: ${t.replace(/\s+/g, ' ')}`, `Answer with one label only. Labels: ${names.join(', ')}.`, []); const i = c ? names.indexOf(c.label) : -1; return i < 0 ? v : en[i];
  };

  /* ---------- the whole answer ---------- */
  const nullable = s => C.none || [].concat((s && s.type) || []).includes('null'); const open = v => v === undefined || v === null || v === 'not specified' || /^sample /.test(String(v));
  const number = (k, ps, v, t, int) => {
    const key = wordsOf(k).join(' '); const own = F.field(k, t); let x = typeof own === 'number' ? own : own !== undefined && /^\d+(?:\.\d+)?$/.test(own) ? +own : undefined; const said = x === undefined && labelled(k, t); if (said) x = numIn(quiet(said)) ?? numIn(said);
    if (x === undefined) { const id = /\b(?:id|number|no|code)$/.test(key) && !/^number$/.test(key) ? F.orderNo(t) && /order/.test(key) ? F.orderNo(t) : near(key.replace(/ (?:id|number|no|code)$/, ''), t) : undefined; if (id && /\d/.test(id)) x = +String(id).replace(/\D/g, ''); }
    if (x === undefined) for (const [re, fn] of NUMS) if (re.test(key)) { x = fn(t, key, ps); if (x !== undefined) break; }
    if (x === undefined) x = byNoun(key, t); if (x === undefined && !/\b(?:id|year|age|zip|code)\b/.test(key)) { const free = quiet(t).match(/(?<![\w.])-?\d+(?:[.,]\d+)?(?![\w])/g) || []; if (free.length === 1) x = num(free[0]); }
    if (x === undefined) { if (nullable(ps)) return null; x = 0; } const lo = ps.minimum ?? (ps.exclusiveMinimum !== undefined ? ps.exclusiveMinimum + (int ? 1 : 0.01) : undefined), hi = ps.maximum ?? (ps.exclusiveMaximum !== undefined ? ps.exclusiveMaximum - (int ? 1 : 0.01) : undefined);
    if (int) x = Math.round(x); if (lo !== undefined && x < lo) x = lo; if (hi !== undefined && x > hi) x = hi; return +x.toFixed(4);
  };
  // a date behind its own word: "dated 12 March 2026, due on 11 April 2026"
  const DAYWORD = [[/^(?:due|payment)|^deadline/, 'due(?: date)?|payable|pay(?:able)? (?:by|until)|deadline'], [/^(?:invoice|issue|document|bill)/, 'dated|invoice date|issued|date of invoice'], [/^(?:delivery|shipping|arrival)/, 'deliver(?:y|ed)(?: date)?|arriv(?:es|ed|al)|shipp(?:ed|ing)'], [/^(?:order|purchase)/, 'ordered|order date|bought|purchased'], [/^(?:birth|date of birth)/, 'born|date of birth|birthday'], [/^(?:expiry|expiration|valid)/, 'expires?|valid (?:until|to)|expiry date']];
  const dateBy = (key, t) => { const w = DAYWORD.find(([re]) => re.test(key)); const m = w && new RegExp(`\\b(?:${w[1]})\\b[^\\d\\n]{0,16}?((?:(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\\.? )?\\d[^;\\n]{0,18})`, 'i').exec(t); return (m && F.dates(m[1])[0]) || ''; };
  const string = (k, ps, v, t, kind) => {
    const key = wordsOf(k).join(' '); const when = /\bdate\b|\bdeadline$/.test(key) && dateBy(key, t); if (when) return when; const like = (ps.examples || [])[0]; if (like !== undefined && !/\b(?:id|number|no|code|zip|phone)\b/.test(key)) { const x = number(k, { type: ['number', 'null'] }, undefined, t, !/\./.test(like)); if (x !== null) return x.toFixed((/\.(\d+)$/.exec(like) || ['', ''])[1].length); }
    if (kind && /^(?:name|title|event(?: (?:name|title))?|product|product name|dish|recipe|meal|subject)$/.test(key)) { const x = kind === 'product' ? labelled('product_name', t) || labelled('name', t) || F.valueFor('product', t) : called(t); if (x) return x; } if (F.field(k, t) !== undefined && !open(v)) return v; if (/summary/.test(key) && !open(v)) return v; const said = labelled(k, t); if (said) { const d = /\bdate\b/.test(key) && F.dates(said)[0]; return d || said; }
    if (/^(?:category|type|product category)$/.test(key) && /\b(?:price|product|in stock)\b|[€$₹£]\s?\d/i.test(t) && !/\b(?:broken|refund|complain|damaged|late)\b/i.test(t)) { const c = SHOP.find(([re]) => re.test(t)); if (c) return c[1]; }
    if (C.to && /^(?:translation|translated(?: text| message)?|output|result|text)$/.test(key)) { const x = C.say('').replace(/^\*\*[^*\n]+:\*\*\s*/, ''); if (x) return x; } if (C.to && /^(?:target |output )?(?:language|lang)$/.test(key)) return C.to;
    if (/^(?:source|original|detected|input) (?:language|lang)$/.test(key)) { const O = window.LP && LP.orch; const c = O && O.detect ? O.detect(t).slice(0, 2) : 'en'; return { en: 'English', de: 'German', fr: 'French', es: 'Spanish', hi: 'Hindi', it: 'Italian', ja: 'Japanese' }[c] || 'English'; }
    for (const [re, fn] of TEXTS) if (re.test(key)) { const x = fn(t, key); if (x !== undefined && x !== null && x !== '') return String(x); }
    if (/^question$/.test(key)) return F.sentencesOf(C.raw).find(x => /\?$/.test(x)) || v; if (/^(?:final )?(?:answer|response|reply)$/.test(key) || (!C.given && /^(?:content|message|output|result|explanation|text|description|definition|advice|recommendation|solution|poem|story|email|body|draft|slogan)$/.test(key))) { const x = bare(C.say(/^(?:poem|story|email|body|draft|slogan)$/.test(key) ? '' : 'Answer in at most two sentences.')); if (x) return x; }
    // a sentence of the message without its greeting
    if (typeof v === 'string' && /^(?:Hi|Hello|Hey|Dear)\b/.test(v)) { const x = v.replace(/^(?:Hi|Hello|Hey|Dear)(?:\s+(?:there|all|team|support|[A-Z][a-z]+)){0,2}\s*[,!.]\s*/, ''); if (x.length > 12) return x.charAt(0).toUpperCase() + x.slice(1); }
    if (open(v) && !/\b(?:brand|company|manufacturer|maker|vendor|supplier)\b/.test(key)) { const x = F.valueFor(k, t) ?? F.field(k, t); if (x !== undefined && x !== null && x !== '') return String(x); }
    return open(v) && nullable(ps) ? null : v;
  };
  const VAGUEKEY = /^(?:id|number|no|name|date|code|price|amount|total)$/i;
  const fill = (s, v, t, parent) => {
    const out = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; const kind = nameKind(s.properties);
    Object.entries(s.properties || {}).forEach(([k0, ps]) => {
      if (!ps || typeof ps !== 'object') return; const k = parent && VAGUEKEY.test(k0) && !/^(?:data|details?|info|result|response|output|object|item|entry|record)$/i.test(parent) ? `${parent}_${k0}` : k0; const ty = [].concat(ps.type || (ps.properties ? 'object' : ps.items ? 'array' : 'string')).find(x => x !== 'null'); const cur = k === k0 ? out[k] : undefined;
      if (ps.const !== undefined) out[k0] = ps.const; else if (ps.properties) out[k0] = fill(ps, cur, t, k0); else if (ps.enum) out[k0] = choose(k, ps.enum, cur === undefined ? base({ type: 'object', properties: { [k]: ps } }, t)[k] : cur, t);
      else if (ty === 'array') out[k0] = list(k, ps, cur, t); else if (ty === 'boolean') out[k0] = yesNo(k, ps, cur === undefined ? base({ type: 'object', properties: { [k]: ps } }, t)[k] : cur, t); else if (ty === 'number' || ty === 'integer') out[k0] = number(k, ps, cur, t, ty === 'integer');
      else if (ty === 'string') out[k0] = string(k, ps, cur === undefined ? base({ type: 'object', properties: { [k]: ps } }, t)[k] : cur, t, kind); });
    return out;
  };
  F.fromSchema = (schema, prompt, sys) => {
    const flat = schema && /"(?:\$ref|anyOf|allOf)"/.test(JSON.stringify(schema)) && F.flatSchema ? F.flatSchema(schema) : schema; const out = base(flat, prompt, sys);
    if (!flat || !(flat.properties || (flat.type === 'array' && flat.items)) || !out || typeof out !== 'object' || (typeof BFCL !== 'undefined' && BFCL.fromSchema(flat, sys ? `${prompt}\n${sys}` : String(prompt || '')))) return out;
    const raw = String(prompt || '').trim() ? String(prompt) : String(sys || ''); const given = F.taskParts(raw).text; const before = C; C = context(raw, raw === prompt ? String(sys || '') : '', given); C.none = !flat.required && flat.additionalProperties === undefined && /\b(?:use|return|write|put|set (?:it )?to|or|be) ["'`]?null\b|\bnull (?:if|when|for)\b/i.test(`${prompt}\n${sys || ''}`);
    try { return flat.properties ? fill(flat, out, given || raw) : list('items', flat, [], given || raw); } finally { C = before; }
  };

  /* ---------- "8x + 7 = 23" ---------- */
  F.equation = raw => {
    const m = /(?:^|[\s:("“])(-?\d*(?:\.\d+)?)\s*[*·]?\s*([a-z])\s*(?:([+\-−–])\s*(\d+(?:\.\d+)?))?\s*=\s*(-?\d+(?:\.\d+)?)(?![\w.]*\d|\s*[+\-*/]|[a-z]|\s+[a-z]\b)/i.exec(String(raw || '')); if (!m || (m[1] === '' && !m[3])) return null; const f = n => String(+(+n).toFixed(4)); const a = m[1] === '' ? 1 : m[1] === '-' ? -1 : +m[1], b = m[4] ? (m[3] === '+' ? +m[4] : -m[4]) : 0, c = +m[5], x = m[2]; if (!a) return null;
    const left = `${a === 1 ? '' : a === -1 ? '-' : f(a)}${x}`; const v = (c - b) / a; const steps = [[`Start with the equation.`, `${left}${b ? ` ${b > 0 ? '+' : '-'} ${f(Math.abs(b))}` : ''} = ${f(c)}`]]; if (b) steps.push([`${b > 0 ? 'Subtract' : 'Add'} ${f(Math.abs(b))} ${b > 0 ? 'from' : 'to'} both sides.`, `${left} = ${f(c - b)}`]); if (a !== 1) steps.push([`Divide both sides by ${f(a)}.`, `${x} = ${f(v)}`]);
    return { value: +f(v), answer: `${x} = ${f(v)}`, steps, check: `${f(a)} × ${v < 0 ? `(${f(v)})` : f(v)}${b ? ` ${b > 0 ? '+' : '-'} ${f(Math.abs(b))}` : ''} = ${f(c)}` };
  };
  F.sum = raw => { const s = baseSum(raw); if (s) return s; const q = String(raw || '').trim(); if (q.length > 160 || !/^(?:(?:please\s+)?(?:solve|calculate|find|compute|what is|what's|how (?:can|do|would) (?:i|you|we) solve)\b[^=\d]{0,60})?\s*:?\s*-?\d*(?:\.\d+)?\s*[*·]?\s*[a-z]\s*(?:[+\-−–]|=)/i.test(q)) return ''; const e = F.equation(q); return e ? `**${e.answer}**\n\n${e.steps.slice(1).map((s2, i) => `${i + 1}. ${s2[0].replace(/\.$/, '')}: ${s2[1]}`).join('\n')}\n\nCheck: ${e.check}` : ''; };
})();
