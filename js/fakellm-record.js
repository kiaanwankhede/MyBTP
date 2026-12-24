/* Answers by a JSON schema when the values are no part of the text: "Provide details about the movie Inception" with title, year and
   director, "Tell me a joke about cats" with setup and punchline, "List 3 countries in Europe with their capitals".
   The rules before this file read values out of a given text (fakellm-schema.js). This file adds
   - records from general knowledge (fakellm-world.js): cities, countries, films, actors, books, people, recipes and jokes, one or a list
   - the small decisions that programs ask a model for: is this document relevant, is the answer supported by the facts, how good is the
     answer, which way should a question go
   - an answer together with its reason, search queries, the plan of a report, a query or a program in its own field
   Loads after fakellm-lang.js. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.world || !FakeLLM.fromSchema || !FakeLLM.flatSchema) return;
  const F = FakeLLM, W = F.world; const cap = s => String(s).replace(/^./, c => c.toUpperCase());
  const keyWords = k => String(k).replace(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z\d]+/).filter(Boolean).join(' ');
  const typeOf = s => [].concat((s && s.type) || (s && s.properties ? 'object' : s && s.items ? 'array' : 'string')).find(x => x !== 'null');
  const open = v => v === undefined || v === null || v === '' || v === 0 || v === 'not specified' || /^sample /.test(String(v)) || (Array.isArray(v) && !v.length);
  const plainText = t => String(t || '').replace(/^#{1,6} .*$/gm, '').replace(/\*\*|`/g, '').replace(/\n{2,}/g, '\n').trim();

  /* ---------- records: [names of the key, value] ---------- */
  const landOf = c => (typeof c === 'string' ? W.allCountries.find(x => x.name === c) : c) || null;
  const cityRecord = (name, land) => {
    const c = W.allCities.find(x => x.name === name), l = landOf(land || (c && c.country)), people = W.peopleOf(name); return [
      [/^(?:name|city|city name|capital|capital city|capital name|name of (?:the )?(?:city|capital)|place|destination|title)$/, name], [/^(?:country|country name|nation|state)$/, l && l.name], [/^(?:population|inhabitants|residents|number of (?:inhabitants|residents|people)|population (?:size|count))$/, people && Math.round(people * 1e6)],
      [/^(?:currency|money)$/, l && l.money], [/^(?:languages?|official languages?|spoken languages?)$/, l && l.tongue.replace(/, next to.*/, '')], [/^(?:continent|region)$/, l && l.continent],
      [/^(?:landmarks?|sights?|attractions?|highlights?|(?:places|things) to (?:see|visit)|monuments?|famous (?:places|landmarks?)|points of interest)$/, c && c.see], [/^(?:description|summary|about|info|information|details|overview|(?:fun |interesting |key )?facts?|known for|famous for|notes?)$/, c ? c.lines : l && [`${name} is the capital of ${l.the}.`]]];
  };
  const landRecord = c => [
    [/^(?:name|country|country name|nation|title)$/, c.name], [/^(?:capital|capital city|capital name)$/, c.capital], [/^(?:population|inhabitants|residents|number of (?:inhabitants|people)|population (?:size|count))$/, Math.round(c.people * 1e6)], [/^(?:currency|money)$/, c.money], [/^(?:languages?|official languages?|spoken languages?)$/, c.tongue.replace(/, next to.*/, '')],
    [/^(?:continent|region)$/, c.continent], [/^(?:largest city|biggest city)$/, c.cities[0]], [/^(?:cities|major cities|largest cities|big cities)$/, c.cities], [/^(?:description|summary|about|info|details|overview|(?:fun |interesting |key )?facts?)$/, [`${c.name} is a country in ${c.continent}.`, `The capital is ${c.capital}.`]]];
  const filmRecord = f => [
    [/^(?:title|name|movie|film|(?:movie|film) (?:title|name)|name of (?:the )?(?:movie|film))$/, f.title], [/^(?:year|release year|year of release|released|release date|year released|release)$/, f.year], [/^(?:directors?|directed by)$/, f.director], [/^(?:rating|imdb rating|score|imdb|imdb score|stars)$/, f.rating], [/^(?:genres?|category|type)$/, f.genre],
    [/^(?:actors?|cast|starring|stars|main actors?|main cast|leading actors?)$/, f.actors], [/^(?:minutes|duration|runtime|length|running time|(?:duration|runtime|length) (?:in )?minutes)$/, f.minutes], [/^(?:plot|summary|description|synopsis|story|about|overview|plot summary)$/, f.plot]];
  const actorRecord = a => [[/^(?:actor|name|actor name|full name|star)$/, a.name], [/^(?:films?|movies?|film names?|movie names?|filmography|(?:known|famous) (?:movies|films)|titles?)$/, a.films]];
  const bookRecord = b => [[/^(?:title|name|book|book title|name of (?:the )?book)$/, b.title], [/^(?:authors?|writer|written by)$/, b.author], [/^(?:year|published|publication year|year of publication|publication date|published year|release year)$/, b.year], [/^(?:genre|kind|type|category)$/, b.kind], [/^(?:plot|summary|description|synopsis|story|about|overview)$/, b.plot]];
  const yearOf = d => +(/\b(\d{3,4})\b(?! BC)/.exec(d || '') || [])[1] || undefined;
  const personRecord = p => [
    [/^(?:name|full name|person|person name)$/, p.name], [/^(?:born|birth ?date|date of birth|birthday|birth|dob)$/, p.born], [/^(?:birth year|year of birth|born year)$/, yearOf(p.born)], [/^(?:birth ?place|place of birth|born in)$/, p.where], [/^(?:died|death ?date|date of death|death)$/, p.died || undefined], [/^(?:death year|year of death)$/, yearOf(p.died)],
    [/^(?:occupation|profession|job|role|field|what|type)$/, p.what], [/^(?:known for|famous for|achievements?|contributions?|accomplishments?|summary|description|bio|biography|about|notable (?:work|for))$/, cap(p.known)], [/^(?:nationality|country)$/, (/, ([A-Z][a-z]+(?: [A-Z][a-z]+)*)$/.exec(p.where || '') || [])[1]]];
  // "200 g flour" as { name, amount, unit }
  const need = x => { const m = /^(\d[\d.,/]*|half an?|an?)\s*(kg|g|ml|l|teaspoons?|tablespoons?|cloves?|pinch(?:es)?|slices?|cups?|cans?)?\b\s*(?:of\s+)?(.+)$/i.exec(x); return m ? { name: m[3], amount: /^\d/.test(m[1]) ? +m[1].replace(',', '.') : /half/i.test(m[1]) ? 0.5 : 1, unit: (m[2] || '').toLowerCase(), text: `${m[1]}${m[2] ? ` ${m[2]}` : ''}` } : { name: x, amount: 1, unit: '', text: 'to taste' }; };
  const recipeRecord = r => [
    [/^(?:name|title|recipe|recipe (?:name|title)|dish|dish name|meal)$/, r.name], [/^(?:ingredients?|ingredient list|items|shopping list)$/, r.needs], [/^(?:steps?|instructions?|directions?|method|preparation|procedure|how to)$/, r.steps], [/^(?:servings?|portions?|serves|yield)$/, r.servings], [/^(?:minutes|time|duration|(?:prep(?:aration)?|cook(?:ing)?|total) (?:time|minutes)(?: (?:in )?minutes)?|time (?:in )?minutes)$/, r.minutes], [/^(?:difficulty|level)$/, 'easy'], [/^(?:description|summary)$/, `${r.name}, ready in about ${r.minutes} minutes.`]];
  const jokeRecord = (j, topic) => [
    [/^(?:setup|set up|question|first (?:line|part)|premise)$/, j[1]], [/^(?:punch ?line|answer|delivery|response|second (?:line|part)|resolution)$/, j[2]], [/^(?:joke|text|content|full joke)$/, `${j[1]} ${j[2]}`], [/^(?:explanation|why|why (?:it is )?funny|reason|justification)$/, j[3]], [/^(?:rating|score|funniness|funny|how funny|humou?r (?:rating|level|score))$/, 7], [/^(?:topic|category|theme|subject|about)$/, topic || 'general'], [/^(?:language)$/, 'English'], [/^(?:type|kind|format|style)$/, 'question and answer']];

  /* ---------- a record in the form of the schema ---------- */
  const pick = (rec, key) => { const w = keyWords(key); const r = rec.find(([re]) => re.test(w)); return r ? r[1] : undefined; };
  const scale = (v, ps, key) => { if (!/\b(?:rating|score|stars|funn)/.test(keyWords(key))) return v; const m = /(\d+)\s*(?:-|–|to|and)\s*(\d+)/.exec(ps.description || ''), top = ps.maximum ?? ps.exclusiveMaximum ?? (m ? +m[2] : undefined); return top === 5 ? v / 2 : top === 100 ? v * 10 : top === 1 ? v / 10 : v; };
  const cast = (v, ps, key) => {
    if (v === undefined || v === null) return undefined; const ty = typeOf(ps);
    if (ty === 'array') {
      const l = Array.isArray(v) ? v : String(v).split(/,\s*|\s+and\s+/); const it = ps.items || {}; if (!it.properties) return l.map(String); const ks = Object.keys(it.properties);
      if (/ingredient|item|shopping/.test(keyWords(key))) return l.map(x => { const n = need(x); return Object.fromEntries(ks.map(k => { const w = keyWords(k), num = /number|integer/.test(typeOf(it.properties[k])); return [k, /^(?:unit|measure(?:ment)?)$/.test(w) ? n.unit || 'pieces' : /amount|quantity|qty|measure/.test(w) ? (num ? n.amount : ks.some(y => /unit/i.test(y)) ? String(n.amount) : n.text) : /note|optional/.test(w) ? (num ? 0 : '') : n.name]; })); });
      return l.map((x, i) => Object.fromEntries(ks.map(k => { const p = it.properties[k], n = /number|integer/.test(typeOf(p)); return [k, n ? (/minute|time|duration/.test(keyWords(k)) ? 5 : i + 1) : typeOf(p) === 'boolean' ? false : /^(?:year|director|genre)$/.test(keyWords(k)) && W.film(x, true) ? cast(pick(filmRecord(W.film(x, true)), k), p, k) : x]; })));
    }
    if (ty === 'object') return undefined; if (ty === 'number' || ty === 'integer') { const n = scale(+(Array.isArray(v) ? v.length : v), ps, key); return Number.isFinite(n) ? (ty === 'integer' ? Math.round(n) : n) : undefined; } if (ty === 'boolean') return undefined;
    if (ps.enum) return ps.enum.find(e => String(e).toLowerCase() === String(v).toLowerCase()); if (Array.isArray(v)) return /s$/.test(keyWords(key)) || /description|summary|about|info|details|overview/.test(keyWords(key)) ? v.join(/[.!?]$/.test(v[0]) ? ' ' : ', ') : String(v[0]); return typeof v === 'number' ? String(scale(v, ps, key)) : String(v);
  };
  // all keys that the record knows; force = also those that already have a value
  const put = (s, out, rec, force) => { let n = 0; Object.entries(s.properties || {}).forEach(([k, ps]) => { if (ps && ps.properties && out[k] && typeof out[k] === 'object') { n += put(ps, out[k], rec, force); return; } const v = cast(pick(rec, k), ps || {}, k); if (v !== undefined && (force || open(out[k]))) { out[k] = v; n++; } }); return n; };
  const fresh = (s, rec) => { const o = {}; Object.entries(s.properties || {}).forEach(([k, ps]) => { const v = cast(pick(rec, k), ps || {}, k); o[k] = v !== undefined ? v : typeOf(ps) === 'array' ? [] : /number|integer/.test(typeOf(ps)) ? ([].concat(ps.type).includes('null') ? null : 0) : typeOf(ps) === 'boolean' ? false : [].concat(ps.type || '').includes('null') ? null : ps.enum ? ps.enum[0] : ps.properties ? fresh(ps, rec) : 'not specified'; }); return o; };

  /* ---------- which record a request is about ---------- */
  const allWords = s => { const l = [s.title || '', s.description || '']; const walk = x => Object.entries((x && x.properties) || {}).forEach(([k, p]) => { l.push(keyWords(k), (p && p.description) || ''); walk(p); if (p && p.items) walk(p.items); }); walk(s); if (s.items) l.push(s.items.title || '', s.items.description || ''), walk(s.items); return l.join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(); };
  const topicOf = t => ((/\bjokes?\s+(?:about|on|with|involving)\s+(?:an?\s+|the\s+|my\s+)?([^.?!\n]{2,50})/i.exec(t) || /\b(?:about|on)\s+(?:an?\s+|the\s+)?([^.?!\n]{2,50})/i.exec(t) || [])[1] || (/\b(?:an?|another|one|funny|short)\s+([\w-]{3,20}) jokes?\b/i.exec(t) || [])[1] || '').replace(/^(?:good|funny|short|another|quick|nice|clean|random|new)$/i, '').trim();
  const jokeOn = (t, said) => { const topic = topicOf(t); return W.joke(topic, said) || W.joke('', said); };
  const recordOf = (t, s) => {
    const w = allWords(s); let x;
    if (/\bpunch ?line\b/.test(w) || (/\bjoke\b/.test(w) && /\bjoke|funny|laugh/i.test(t))) return jokeRecord(jokeOn(t), topicOf(t));
    if (/\b(?:recipes?|ingredients?|dish)\b/.test(w) && (x = W.recipe(t))) return recipeRecord(x);
    if ((/\b(?:movies?|films?|director|cast|actors?)\b/.test(w) || /\b(?:movie|film)\b/i.test(t)) && (x = W.film(t, true))) return filmRecord(x); if (/\b(?:actor|films?|movies?|filmography)\b/.test(w) && (x = W.actor(t))) return actorRecord(x); if (/\b(?:filmography|actor)\b/.test(w) && /\b(?:random|any|some|an) actor\b/i.test(t)) return actorRecord(W.actors[0]);
    if (/\b(?:books?|novels?|author)\b/.test(w) && (x = W.book(t))) return bookRecord(x); if (/\b(?:movies?|films?)\b/.test(w) && /\b(?:recommend|suggest|random|any|favou?rite)\b/i.test(t)) return filmRecord(W.films[0]);
    // "Anna lives in Vienna" tells something about Anna, it does not ask for Vienna
    const asks = /\?|^\s*(?:please\s+)?(?:tell|give|describe|what|which|where|how|show|list|info|information|facts|details|create|generate|write|return|provide|get|find|fetch|look)\b/i.test(t) || !/\b(?:lives?|lived|works?|worked|mov(?:es|ed)|comes? from|born|grew up|stays?|stayed|visit(?:s|ed)|travel\w*|flew|flies|stud(?:ies|ied)|resides?|based in|located|phone|e-?mail|order(?:s|ed)?|address|customer|contact|colleague|employees?)\b/i.test(t); const land = asks ? W.country(t) : null, city = asks ? W.city(t) : null; if (/\bcapital\b/i.test(t) && land && /\b(?:name|city|capital|population|country)\b/.test(w)) { const c = land.capital; return /\bcapital\b/.test(Object.keys(s.properties || {}).map(keyWords).join(' ')) ? landRecord(land) : cityRecord(c, land); }
    if ((x = W.person(t)) && /\b(?:name|born|birth|person|scientist|known|achievements?)\b/.test(w)) return personRecord(x);
    if (/\b(?:city|town|landmarks?|sights?|attractions?|destination|population|inhabitants)\b/.test(w) && city) return cityRecord(city.name); if (/\b(?:country|nation|capital|currency|population|continent)\b/.test(w) && land) return landRecord(land);
    return null;
  };
  const count = t => W.countIn(t) || (/\b(?:a few|some|several)\b/i.test(t) ? 3 : /\ba couple\b/i.test(t) ? 2 : 0);
  // "List 3 countries in Europe with their capitals", "Tell me two jokes": one record per item
  const rowsOf = (t, it) => {
    const n = count(t), w = `${allWords(it)} ${t.toLowerCase()}`; let m;
    if (/\bpunch ?line\b/.test(allWords(it))) { const l = []; const topic = topicOf(t); for (let i = 0; i < Math.min(n || 2, 6); i++) { const j = W.joke(topic, l.map(x => x[1])) || W.joke('', l.map(x => x[1])); if (!j || l.includes(j)) break; l.push(j); } return l.map(j => jokeRecord(j, topic)); }
    if ((m = /\b(countries|capitals|capital cities)\b([^.?!\n]*)/i.exec(t))) { const names = W.items(`countries${m[2].replace(/\s+(?:with|and|including)\b.*$/i, '')}`) || W.items('countries'); return (names || []).slice(0, n || 3).map(x => W.allCountries.find(c => c.name === x)).filter(Boolean).map(landRecord); }
    if ((m = /\b(cities|towns)\b([^.?!\n]*)/i.exec(t))) { const names = W.items(`cities${m[2].replace(/\s+(?:with|and|including)\b.*$/i, '')}`), land = W.country(m[2]); return names ? names.slice(0, n || 3).map(x => cityRecord(x, land || undefined)) : null; }
    if (/\brecipes?\b/.test(w) && /\b(?:recipes?|dishes|meals?|cook)\b/i.test(t)) { const kind = /\bcookies?\b/i.test(t) ? /cookie/i : /\bcakes?\b/i.test(t) ? /(?<!pan)cake|brownie|muffin/i : /\b(?:desserts?|bak\w+|sweet)\b/i.test(t) ? /cookie|bread|cake|brownie|muffin|tiramisu|mousse|pudding/i : /\b(?:pasta|noodles?)\b/i.test(t) ? /spaghetti|pasta|carbonara|lasagn|pesto|noodle/i : /\bsoups?\b/i.test(t) ? /soup|dal/i : /\bindian\b/i.test(t) ? /dal|curry|paneer|biryani|chapati|masala/i : /\bitalian\b/i.test(t) ? /spaghetti|pasta|pizza|risotto|tiramisu|carbonara|lasagn/i : null; const l = W.recipes.filter(r => !kind || kind.test(r.name)); return l.slice(0, n || 3).map(recipeRecord); }
    if (/\b(?:movies?|films?)\b/i.test(t) && /\b(?:title|name|movie|film)\b/.test(w)) { const g = ['science fiction', 'animation', 'comedy', 'drama', 'romance', 'crime', 'action', 'thriller', 'adventure'].find(x => t.toLowerCase().includes(x) || (x === 'science fiction' && /\bsci-?fi\b/i.test(t))); const a = W.actor(t); const l = a ? W.films.filter(f => f.actors.includes(a.name)) : W.films.filter(f => !g || f.genre.includes(g)); return l.length ? l.slice(0, n || 3).map(filmRecord) : null; }
    if (/\b(?:books?|novels?)\b/i.test(t) && /\b(?:title|name|book|author)\b/.test(w)) return W.books.slice(0, n || 3).map(bookRecord);
    if (/\b(?:actors?|filmograph)/i.test(t) && /\b(?:films?|movies?|actor)\b/.test(w)) { const named = W.actors.filter(a => new RegExp(a.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(t)); return (named.length ? named : W.actors.slice(0, n || 2)).map(actorRecord); }
    if (/\bpeople|scientists|persons\b/i.test(t) && /\bfamous|scientists?|inventors?\b/i.test(t)) return W.people.slice(0, n || 3).map(personRecord);
    return null;
  };

  /* ---------- decisions ---------- */
  const STOP = new Set('the a an and or of to in on for with about from by at as is are was were be been do does did can could how what which who whom when where why much many long this that these those it its my your our their there here i you we they he she not no yes any some please tell give me us'.split(' '));
  const stem = w => w.toLowerCase().replace(/['’]s$/, '').replace(/(?:ing|ed|es|s)$/, x => (w.length - x.length > 3 ? '' : x)).replace(/e$/, ''); const stems = t => [...new Set((String(t || '').match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) || []).map(x => x.replace(/[.'’-]+$/, '')).filter(x => !STOP.has(x.toLowerCase()) && x.length > 1).map(stem))];
  const share = (a, b) => { const x = stems(a), y = new Set(stems(b)); return x.length ? x.filter(z => y.has(z)).length / x.length : 0; };
  // the labelled parts of a prompt: "Retrieved document: … User question: …"
  const PARTS = [['doc', '(?:retrieved )?(?:documents?|context|passages?|chunks?)|set of facts|facts|source(?: text)?'], ['q', '(?:user |input |original |initial )?(?:question|query|input)'], ['ref', '(?:reference|expected|correct|true|right|ground truth|ideal|gold)(?: (?:answer|output|response|solution))?'], ['ans', '(?:LLM |model |student |assistant |ai |actual |generated |submitted )?(?:generation|answer|response|submission|output|prediction)']];
  const partsOf = t => { const at = []; PARTS.forEach(([k, re]) => { const r = new RegExp(`(?:^|\\n|[.!?]\\s+|\\s{2,}|\\[|<)\\s*\\**(?:the |here is the |here are the )?(?:${re})\\**\\s*(?:is|are)?\\s*(?::|\\]:?|>)\\s*`, 'gi'); let m; while ((m = r.exec(t))) at.push({ k, i: m.index, e: m.index + m[0].length }); }); at.sort((a, b) => a.i - b.i || b.e - a.e); const out = {}; at.filter((x, i) => !i || x.i >= at[i - 1].e).forEach((x, i, l) => { const v = t.slice(x.e, l[i + 1] ? l[i + 1].i : undefined).replace(/<\/?\w+>|-{3,}/g, ' ').trim(); if (v && !out[x.k]) out[x.k] = v; }); return out; };
  F.promptParts = partsOf;
  const facts = t => (String(t).match(/\b\d[\d.,]*\b|(?<=[a-z,;] )\b\p{Lu}[\p{L}\d]+/gu) || []).map(x => x.replace(/[.,]+$/, '').toLowerCase());
  // { ok, why } for the usual checks, null when the prompt asks for something else
  const verdict = (prompt, sys) => {
    const all = `${sys}\n${prompt}`; if (!/\b(?:grad(?:e|er|ing)|assess\w*|judg\w*|evaluat\w*|relevan\w*|supported|grounded|hallucinat\w*|verif\w*|check)\b/i.test(all)) return null; const p = partsOf(prompt); if (!Object.keys(p).length) return null;
    if (p.doc && p.ans && !p.ref && /\b(?:grounded|supported|hallucinat\w*|based on the facts|faithful\w*|consistent)\b/i.test(all)) { const miss = facts(p.ans).filter(x => !p.doc.toLowerCase().includes(x)); const ok = !miss.length && share(p.ans, p.doc) >= 0.5; return { ok, why: ok ? 'Every statement of the answer stands in the given facts.' : miss.length ? `The answer names ${miss.slice(0, 2).map(x => `"${x}"`).join(' and ')}, which the facts do not contain.` : 'Most of the answer is not part of the given facts.' }; }
    if (p.doc && p.q) { const hit = stems(p.q).filter(x => stems(p.doc).includes(x)); const ok = hit.length >= (stems(p.q).length > 3 ? 2 : 1); return { ok, why: ok ? `The document is about ${hit.slice(0, 3).map(x => `"${(p.q.match(new RegExp(`\\b${x}[\\p{L}]*`, 'iu')) || [x])[0]}"`).join(' and ')}, as the question is.` : 'The document has no word in common with the question that matters.' }; }
    if (p.ref && p.ans) { const s = Math.max(share(p.ref, p.ans), 0), miss = facts(p.ref).filter(x => !p.ans.toLowerCase().includes(x)); const ok = !miss.length && s >= 0.5; return { ok, part: s, why: ok ? 'The answer says the same as the expected answer.' : miss.length ? `The expected answer names "${miss[0]}", which the answer does not.` : 'The answer covers only a part of the expected answer.' }; }
    if (p.q && p.ans) { const wants = /^(?:how (?:many|much|long|old|tall|high|far)|when)\b/i.test(p.q) ? /\d|\b(?:one|two|three|four|five|monday|tuesday|wednesday|thursday|friday|january|february|march|april|may|june|july|august|september|october|november|december)\b/i : null; const ok = share(p.q, p.ans) >= 0.3 && (!wants || wants.test(p.ans)) && !/\b(?:i (?:do not|don't) know|no information|cannot answer|can't answer)\b/i.test(p.ans); return { ok, why: ok ? 'The answer deals with exactly what the question asks for.' : 'The question stays open: the answer does not say what was asked.' }; }
    return null;
  };
  F.verdict = verdict;
  const YESNO = e => [e.find(x => /^(?:yes|true|relevant|correct|pass(?:ed)?|supported|grounded|good|1)$/i.test(String(x))), e.find(x => /^(?:no|false|irrelevant|not[ _-]relevant|incorrect|wrong|fail(?:ed)?|unsupported|not[ _-]supported|not[ _-]grounded|bad|0)$/i.test(String(x)))];
  const decide = (s, out, prompt, sys) => {
    const v = verdict(prompt, sys); if (!v) return 0; let n = 0;
    Object.entries(s.properties || {}).forEach(([k, ps]) => {
      const w = keyWords(k), d = `${w} ${(ps.description || '').toLowerCase()}`, ty = typeOf(ps); const main = /\b(?:score|grade|relevan\w*|correct\w*|verdict|supported|grounded|hallucinat\w*|pass(?:ed)?|answered|useful|resolved|decision|result|is \w+)\b/.test(w); const good = /\bhallucinat/.test(w) && !/not hallucinat|grounded/.test(d) ? !v.ok : v.ok;
      if (ps.enum) { const [y, x] = YESNO(ps.enum); if (y !== undefined && x !== undefined) { out[k] = good ? y : x; n++; } } else if (ty === 'boolean' && main) { out[k] = good; n++; } else if (ty === 'string' && main && /['"]?yes['"]?|['"]?no['"]?/.test(d) && /\byes\b/.test(d)) { out[k] = good ? 'yes' : 'no'; n++; }
      else if ((ty === 'integer' || ty === 'number') && main) { const m = /(\d+)\s*(?:-|–|to|and)\s*(\d+)/.exec(`${ps.description || ''} ${sys} ${prompt}`); const lo = ps.minimum ?? (m ? +m[1] : 0), hi = ps.maximum ?? (m ? +m[2] : 1); const part = v.ok ? 1 : v.part !== undefined ? v.part * 0.7 : 0; const x = lo + (hi - lo) * part; out[k] = ty === 'integer' ? Math.round(x) : +x.toFixed(2); n++; }
      else if (ty === 'string' && /^(?:reason(?:ing)?|explanation|justification|why|comment|feedback|rationale|critique|analysis|thoughts?)$/.test(w)) { out[k] = v.why; n++; }
    }); return n;
  };
  // "Use the vectorstore for questions on these topics. Otherwise, use web-search."
  const route = (en, prompt, sys) => {
    if (!sys || en.length < 2 || !/\b(?:rout\w*|datasource|data source|which (?:tool|agent|source|expert)|use|choose|decide|next)\b/i.test(sys)) return undefined; const q = (partsOf(prompt).q || prompt).trim(); const lines = sys.split(/(?<=[.!?])\s+|\n+/); const nameRe = e => new RegExp(`\\b${String(e).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[_-]+|\s+/g, '[ _-]?').replace(/s$/, 's?')}\\b`, 'i');
    const got = en.map(e => { const near = lines.filter(l => nameRe(e).test(l) && !/^(?:you are|given|route)\b[^:]*$/i.test(l.trim()) && !/\b(?:otherwise|else|anything else|all other)\b/i.test(l)); return { e, n: near.length ? stems(q).filter(x => near.some(l => stems(l.replace(nameRe(e), '')).includes(x))).length : 0 }; }).sort((a, b) => b.n - a.n);
    if (got[0].n > got[1].n) return got[0].e; const rest = lines.find(l => /\b(?:otherwise|else|anything else|all other)\b/i.test(l)); return rest ? en.find(e => nameRe(e).test(rest)) : undefined;
  };

  /* ---------- texts in fields of their own ---------- */
  let inside = false;
  const say = (prompt, sys) => { if (inside) return ''; inside = true; try { const r = F.reply(prompt, { model: 'gpt-5.4', system: sys, history: [], follow: false }); const t = String((r && r.text) || ''); return F.weakAnswer(t) ? '' : t; } catch (e) { return ''; } finally { inside = false; } };
  const codeIn = (t, re) => { const m = re ? new RegExp(`\`\`\`(?:${re})\\n([\\s\\S]*?)\`\`\``, 'i').exec(t) : /```\w*\n([\s\S]*?)```/.exec(t); return m ? m[1].trim() : ''; };
  const PLAN = t => [['Introduction', `What ${t} means and why it matters now.`], ['Background', `The terms that a reader needs, and how ${t} developed.`], ['How it works', `The most important parts of ${t} and how they work together.`], ['Examples from practice', `Two or three cases that show what ${t} brings and what it costs.`], ['Limits and risks', `Where ${t} reaches its limits, and which questions are open.`], ['Conclusion', 'The findings in a few sentences, and what to do next.']];
  const KEYS = { why: /^(?:justification|reason(?:ing)?|explanation|why|rationale|because|evidence|thoughts?|thinking|analysis)$/, answer: /^(?:answer|final answer|response|result|solution|conclusion|decision)$/ };
  const texts = (s, out, prompt, sys) => {
    const ks = Object.keys(s.properties || {}); const by = re => ks.find(k => re.test(keyWords(k)) && typeOf(s.properties[k]) === 'string' && !s.properties[k].enum);
    // a query or a program
    const sql = by(/^(?:sql|sql query|query|sql statement|statement)$/); if (sql && /\bsql\b/i.test(`${allWords(s)} ${sys} ${prompt}`) && (open(out[sql]) || !/\bselect\b/i.test(out[sql]))) { const c = codeIn(say(prompt, sys), 'sql') || codeIn(say(`Write a SQL query: ${prompt}`, sys), 'sql'); if (c) out[sql] = c; }
    const code = by(/^(?:code|program|source code|script)$/); if (code && (open(out[code]) || !/[\n(=]/.test(out[code]))) { const t = say(prompt, sys), c = codeIn(t); if (c) { const imp = by(/^imports?$/); const l = c.split('\n'); const isImp = x => /^(?:import|from \S+ import|const .+ = require|using )/.test(x); if (imp) { out[imp] = l.filter(isImp).join('\n'); out[code] = l.filter(x => !isImp(x)).join('\n').trim(); } else out[code] = c; const d = by(/^(?:prefix|description|explanation|summary)$/); if (d) out[d] = plainText(t.replace(/```[\s\S]*?```/g, '')).split('\n')[0] || out[d]; } }
    // a search query with its reason
    const sq = by(/^(?:search query|web search query|search term|search string|query)$/); if (sq && !sql && (open(out[sq]) || out[sq] === prompt)) { const q = (partsOf(prompt).q || prompt).trim(); const w = (q.match(/[\p{L}\p{N}][\p{L}\p{N}/.-]*/gu) || []).filter(x => !STOP.has(x.toLowerCase()) && !/^(?:relate|find|look|search|want|need|know|information)$/i.test(x)); out[sq] = w.join(' ').replace(/[.]$/, '') || q; const y = by(KEYS.why); if (y) out[y] = 'These are the words of the question that carry its meaning. Filler words would only make the search less exact.'; return; }
    // an answer and its reason: the first sentence, and what follows it
    const a = by(KEYS.answer), y = by(KEYS.why); if (a && y && !verdict(prompt, sys)) { const l = F.sentencesOf(plainText(say(prompt, sys))); if (l.length > 1) { out[a] = l[0]; out[y] = l.slice(1, 3).join(' '); } else if (open(out[y])) out[y] = l.length ? 'This is common knowledge, so it needs no further source.' : 'The question does not say enough for a reason.'; }
    // the sections of a report
    ks.forEach(k => { const ps = s.properties[k], it = ps && ps.items; if (typeOf(ps) !== 'array' || !it || !/^(?:sections?|outline|chapters?|plan|agenda|structure|report plan)$/.test(keyWords(k)) || !/\b(?:report|article|essay|paper|blog|presentation|document|topic)\b/i.test(`${sys} ${prompt}`)) return; const topic = ((/\btopic(?: is)?\s*:\s*(.+)/i.exec(prompt) || [])[1] || prompt).replace(/^(?:please )?(?:create|write|prepare|make|generate|plan)\s+(?:an?|the)\s+(?:\w+\s+)?(?:report|article|essay|paper|presentation|blog post)\s+(?:on|about)\s+/i, '').replace(/[.?!\s]+$/, ''); const l = PLAN(topic); if (!it.properties) { out[k] = l.map(x => x[0]); return; } const kk = Object.keys(it.properties); out[k] = l.map(x => Object.fromEntries(kk.map((y2, i) => [y2, typeOf(it.properties[y2]) === 'boolean' ? /example|practice/i.test(x[0]) : /^(?:name|title|heading|section)$/.test(keyWords(y2)) ? x[0] : i ? x[1] : x[0]]))); });
  };

  /* ---------- the whole answer ---------- */
  const plain = F.fromSchema;
  F.fromSchema = (schema, prompt, sys) => {
    const out = plain(schema, prompt, sys); if (!schema || !out || typeof out !== 'object' || inside) return out; const flat = /"(?:\$ref|anyOf|allOf)"/.test(JSON.stringify(schema)) ? F.flatSchema(schema) : schema; const t = String(prompt || '').trim(), rule = String(sys || '');
    if (!t || (typeof BFCL !== 'undefined' && BFCL.fromSchema(flat, rule ? `${t}\n${rule}` : t))) return out; const given = F.taskParts(t).text || t.split(/\s+/).length > 30; // a longer text: its own values win over general knowledge
    if (Array.isArray(out)) { const it = flat.items || {}; const rows = it.properties && !given ? rowsOf(t, it) : null; return rows && rows.length ? rows.map(r => fresh(it, r)) : out; }
    if (!flat.properties || (F.wordProblem && F.wordProblem(t))) return out;
    if (decide(flat, out, t, rule)) return out;
    Object.entries(flat.properties).forEach(([k, ps]) => { if (ps && ps.enum && Object.keys(flat.properties).length < 4) { const e = route(ps.enum, t, rule); if (e !== undefined) out[k] = e; } });
    // a list of records in one field, or one record
    let done = 0; if (!given) Object.entries(flat.properties).forEach(([k, ps]) => { if (typeOf(ps) !== 'array' || (ps.items && (ps.items.properties || ps.items.enum))) return; const m = /^(?:please\s+)?(?:name|list|give me|tell me|show me|what are|suggest|recommend|i need|write down|generate|create|provide)\s+(?:me\s+)?([^.?!\n]{4,80})/i.exec(t); const l = m && !/\b(?:recipe|joke|movie|film|book)\b/i.test(m[1]) ? W.items(m[1].trim().replace(/^(?:an?\s+(?:list|set)\s+of\s+)?(?:(?:a few|some|several|a couple of|\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)\s+)?/i, '').replace(/\s+(?:please|for me)$/i, '')) : null; if (l && l.length) { out[k] = l.slice(0, count(t) || 5); done++; } });
    if (!given) Object.entries(flat.properties).forEach(([k, ps]) => { if (typeOf(ps) !== 'array' || !ps.items || !ps.items.properties) return; const rows = rowsOf(t, ps.items); if (rows && rows.length) { out[k] = rows.map(r => fresh(ps.items, r)); done++; } });
    if (!done) { const rec = recordOf(t, flat); if (rec) done = put(flat, out, rec, !given); }
    if (!done) texts(flat, out, t, rule); return out;
  };
  F.recordFor = recordOf;
})();
