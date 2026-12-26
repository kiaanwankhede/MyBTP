/* A fake LLM shared by every MyBTP screen (AI Launchpad chat, prompt editor, orchestration, AI Core API console,
   Joule Studio tests). It answers from keyword rules so the screens feel alive. Answers are Markdown. Nothing is sent anywhere. */
'use strict';
const FakeLLM = {
  reply(prompt, opt = {}) {
    const raw = String(prompt || ''); const p = raw.toLowerCase(); const sys = String(opt.system || '');
    // the instruction alone when a long text is given with it: a résumé that names Java is no wish for a program
    const tp = FakeLLM.taskParts ? FakeLLM.taskParts(raw) : null; const own = (tp && tp.text.length > 200 ? tp.ins.toLowerCase() : p).replace(/\b(?:qr|bar|currency|country|company|zip|post|postal|area|discount|error|status|dress|tax|material|reason|cost)[- ]?codes?\b|\bcode of conduct\b/g, ' ');
    const m = opt.model ? model(opt.model) : null; const mName = m ? m.label : 'the model'; const prov = m ? m.provider : '';
    let out;
    // the tour guide scope; other topics are handled in fakellm-pe.js ("only respond with JSON" is no topic)
    const scoped = /tour guid/i.test(sys) || (/outside (your|its|my) scope|only (answer|respond)/i.test(sys) && /(tour|travel|touris|trip)/i.test(sys));
    const about = ((raw.match(/(?:tell me about|what about|describe|information on)\s+(.{2,60}?)\s*[?.!]*\s*$/i) || [])[1] || '').trim();
    const aboutPlace = !!about && FakeLLM.PLACES.test(about.replace(/^the\s+/i, ''));
    // a prompt that tells the guide to refuse other topics is strict; without that, a general question about a country gets an answer
    const strict = /(anything else|any other|outside (?:your|its|my|the) scope|only (?:answer|respond)|refuse)/i.test(sys);
    const travel = (/(travel|touris|tour\b|trip|visit(?!or)|days in (?!advance)|itinerary|kyoto|paris|goa|delhi|india|city|beach|hotel|flight|currency (?:of|in)|language do (?:they|people)|best time)/.test(p) || aboutPlace || (!strict && /capital of/.test(p))) && !/(tax|stock|share price|salary|loan|crypto|politic|election|python|code|sql|invoice|accounting)/.test(p);
    const hist = opt.history || []; const files = opt.files || [];
    const prevUser = hist.filter(x => x.role === 'user' && x.content);
    const myName = (raw.match(/\bmy name is ([A-Z][\w-]*)/i) || [])[1];
    const knownName = hist.map(x => x.role === 'user' && (String(x.content).match(/\bmy name is ([A-Z][\w-]*)/i) || [])[1]).filter(Boolean).pop();
    // few-shot: an assistant message in the history is an example answer; "tell me about X" then copies its shape
    const example = [...hist].reverse().find(x => x.role === 'assistant' && String(x.content || '').trim());
    const seen = files.length && FakeLLM.media ? FakeLLM.media(files, raw, opt.model) : null;
    const tc = !files.length && typeof BFCL !== 'undefined' ? BFCL.reply(raw, sys) : null;
    if (seen) out = seen;
    else if (tc) out = tc;
    else if (files.length && !(scoped && !travel)) {
      const imgs = files.filter(f => /^image\//.test(f.type)), pdfs = files.filter(f => /pdf/.test(f.type));
      out = `I received ${[imgs.length ? `${imgs.length === 1 ? 'one image' : imgs.length + ' images'} (${imgs.map(f => `**${f.name}**`).join(', ')})` : '', pdfs.length ? `${pdfs.length === 1 ? 'one PDF' : pdfs.length + ' PDFs'} (${pdfs.map(f => `**${f.name}**`).join(', ')})` : ''].filter(Boolean).join(' and ')}.\n\n`
        + `*This practice model does not look inside files.* What was sent: ${imgs.length ? 'each image as a base64 data URL in an `image_url` content part' : ''}${imgs.length && pdfs.length ? ', and ' : ''}${pdfs.length ? 'each PDF as base64 `file_data`' : ''}, next to your text${raw ? ` ("${raw.slice(0, 80)}${raw.length > 80 ? '…' : ''}")` : ''}. Files count toward the 5.00 MB message size.`;
    }
    else if (/(what did i (just )?(ask|say|write)|my (last|previous|first|earlier) (question|message)|what was my question)/.test(p)) out = prevUser.length ? `Your previous message was:\n\n> ${String(prevUser[prevUser.length - 1].content).slice(0, 200)}` : "I can't see any earlier message from you. Only your latest message reached me: either this is the start of the chat, or the chat's **Context History** is set to 1.";
    else if (/what('?s| is) my name/.test(p)) out = knownName ? `Your name is **${knownName}**.` : "I don't know your name. If you told me earlier, that message was not part of the context history sent with this request.";
    else if (myName && raw.length < 60) out = `Nice to meet you, ${myName}! How can I help you today?`;
    else if (/^(hi|hello|hey)\b/.test(p) && scoped) out = 'Hello! I am your tour guide. Where would you like to travel?';
    else if (scoped && !travel) { const place = /\bindian?\b/.test(p) ? 'India' : /\b(france|french)\b/.test(p) ? 'France' : /\b(japan|japanese)\b/.test(p) ? 'Japan' : /\b(germany|german)\b/.test(p) ? 'Germany' : '';
      out = `I appreciate your question, but I'm a tour guide, and ${about ? about.charAt(0).toUpperCase() + about.slice(1) : 'that topic'} is outside my scope. My expertise is in tourism and travel-related information.\n\n`
        + (place ? `However, if you're interested in visiting ${place}, I'd be happy to help you with:\n- Popular tourist destinations\n- Best times to visit different regions\n- Visa information for travelers\n- Cultural sites and heritage tours\n- Local transportation options\n- Travel tips and recommendations\n\nIs there anything about traveling to ${place} or other destinations I can help you with?`
          : `I can help you with:\n- **Destinations** and what to see\n- **Itineraries** for a few days\n- **Local food**, transport and the best time to travel\n\nWhere would you like to go?`); }
    else if (example && about && (!prevUser.length || /\b(?:about|describe|on)\b/i.test(prevUser[prevUser.length - 1].content)) && (aboutPlace || /\b(?:travel|sights?|culture|food|beach|temple|history|visit|tour)/i.test(example.content))) out = FakeLLM.likeExample(example.content, about);
    else if (aboutPlace) out = FakeLLM.placeGuide(about);
    else if (/^(hi|hello|hey)\b/.test(p)) out = 'Hello! How can I help you today?';
    else if (/(identify yourself|who are you|\b(?:what|which) (?:\w+ ){0,3}(?:model|llm)(?: \w+)? (?:are you|is this|is it|is that|am i|do you (?:use|run)|is (?:answering|running|behind|used here)|answers? (?:me|here|this)|powers?)\b|^(?:what|which) model\W*$|your capabilities)/.test(p)) out = prov === 'Google' ? 'I am a large language model, trained by Google.' : prov === 'Anthropic' ? `I'm Claude, an AI assistant made by Anthropic (${mName}). I can help with writing, analysis, coding and answering questions.` : prov === 'OpenAI' ? `I'm a model from OpenAI (${mName}). I can answer questions, write and summarise text, and help with code.` : `I am ${mName}${prov ? ` from ${prov}` : ''}, served through the generative AI hub in SAP AI Core.`;
    else if (/json/i.test(sys) && (FakeLLM.jsonExample(sys) || FakeLLM.jsonWords(sys))) out = JSON.stringify(FakeLLM.fromSchema(FakeLLM.jsonExample(sys) || FakeLLM.jsonWords(sys), raw), null, 2);
    else if (/\bsentiment\b/.test(p) || (/\bsentiment\b/i.test(sys) && !/json/i.test(sys))) out = FakeLLM.sentiment(raw, sys);
    else if (FakeLLM.wordQuestion(raw)) out = FakeLLM.wordQuestion(raw);
    else if (/(financ\w* clos|period[- ]end clos|month[- ]end clos|special period)/.test(p)) out = FakeLLM.FIN_CLOSE;
    else if (/translate/.test(p)) out = FakeLLM.translateAsk(raw) || FakeLLM.wordByWord(raw);
    else if (FakeLLM.isLeaveForm(raw)) out = FakeLLM.leaveSummary(raw);
    else if ((/(summari[sz]e (the|this|following|it|my|these)|^\s*(please\s+)?summar|tl;dr)/.test(p) || /summari[sz]e (the|this|following|it|my|these)/i.test(sys)) && raw.length > 160) out = FakeLLM.summarize(raw);
    else if (/(sick leave|sick days|leave (balance|days|policy)|vacation days|how many leaves)/.test(p) && !opt.grounded) out = "I don't have access to any information about your organization, employment contract, or company policies.\n\nTo find out how many sick days you get, check:\n- Your **employment contract**\n- The **HR portal** or employee handbook\n- Your **HR department** or manager\n\nIs there something general about sick leave policies I can help explain instead?";
    else if (/(sick leave|leave (balance|days|policy)|vacation)/.test(p)) out = 'According to the **leave policy** (leave-policy.pdf, section 3):\n- Full-time employees get **12 days** of sick leave per calendar year.\n- A medical certificate is needed after **2 consecutive days**.\n- Unused sick leave does not carry over.\n\n*Source: retrieved grounding chunks.*';
    else if (/(days in (?!advance)|itinerary|plan .*(trip|days)|visit(?!or))/.test(p)) { const d = (raw.match(/(\d+)\s*-?\s*days?/i) || [])[1] || 3; const dest = ((raw.match(/(?:in|to|for)\s+([A-Z][a-zA-Z]+)/) || raw.match(/(?:days?|itinerary|trip)\s+(?:in|at|to|for)\s+([a-z][a-zA-Z]+)/) || [])[1] || 'your destination').replace(/^[a-z]/, c => c.toUpperCase());
      out = /morning/.test(p) && /(budget|food|transport)/.test(p) ? FakeLLM.itinerary(+d, dest) : `## ${d}-day itinerary for ${dest}\n\n` + Array.from({ length: Math.min(+d, 5) }, (_, i) => `**Day ${i + 1}:** ${['Old town walk, local market and a sunset viewpoint', 'Museums in the morning, river or beach in the afternoon', 'Day trip to the hills or a nearby village', 'Food tour and shopping street', 'Slow morning, last souvenirs, departure'][i]}`).join('\n\n') + '\n\n*Tip: book popular sights a day ahead.*'; }
    else if (FakeLLM.compare(raw)) out = FakeLLM.compare(raw);
    else if (/(write|draft|compose|prepare).{0,40}\b(e-?mail|mail|letter)\b/.test(p)) out = FakeLLM.email(raw);
    else if (/(explain|describe|define|what (is|are)|what's|tell me about|overview of|introduction to|meaning of)/.test(p) && FakeLLM.explain(raw)) out = FakeLLM.explain(raw);
    else if (/(summar|tl;dr)/.test(p)) out = raw.length > 160 ? FakeLLM.summarize(raw) : FakeLLM.general(raw, mName);
    else if (/\btax(?:es|ation)?\b/.test(p)) out = '## Indian Taxation Overview\n\n### Income Tax\n- Individuals pay on earnings above ₹2.5-5 lakhs annually (depending on age)\n- Corporations pay 25-30% on profits\n- Tax brackets range from 5% to 30%\n\n### GST (Goods & Services Tax)\n- Unified tax of 5%, 12%, 18%, or 28% on most goods and services\n- This is what you\'ll notice when shopping or dining';
    else if (/(company|our (sales|revenue|customers)|my orders)/.test(p) && !opt.grounded) out = "I don't have access to your company's data. Connect a data source through **grounding**, or ask a Joule agent that has the right tools.";
    else if (/(code|python|function|sql|\bscripts?\b|javascript|\bjava\b|abap|\bcds\b|query)/.test(own) && /(write|create|give|generate|show|code|script|function|query|example)/.test(own) && !/^\s*(?:is|are|was|were) (?!there\b)/.test(own) && !(/^\s*(?:what (?:is|are|does|do)|why|when|who|explain|define)\b/.test(own) && !/\b(?:code (?:for|to|that|which)|quer(?:y|ies) (?:for|to|that|which)|scripts? (?:for|to|that|which)|programs? (?:for|to|that|which)|snippets?|examples?|write)\b/.test(own))) out = FakeLLM.code(raw);
    else if (/(?<![.\w])json/.test(p) || /json/i.test(sys)) { const ex = FakeLLM.jsonExample(sys) || FakeLLM.jsonExample(raw); out = ex ? JSON.stringify(FakeLLM.fromSchema(ex, raw), null, 2) : 'I can write JSON as soon as I know what goes into it. Three ways:\n\n- Name the fields: "Create a JSON array of 3 products with id, name and price."\n- Give me a text or a table: "Extract name and city as JSON: Lara Brandt lives in Vienna."\n- Show an example: `{"name": "", "city": ""}`'; }
    else if (/\b(?:image|picture|photo|drawing) of\b|\b(?:draw|sketch|paint)\s+(?:me\s+)?(?:an?|the|some|my|our)\b|\b(?:generate|create|make|design)\s+(?:me\s+)?(?:an?|the|some)\s+(?:[\w-]+\s+){0,3}(?:image|picture|photo|illustration|logo|drawing)\b/.test(p)) out = (m && m.caps.includes('Image Generation')) ? '*(An image would be generated here. MyBTP does not create images.)*' : 'This model generates text only. Pick a model with the **Image Generation** capability in the model library.';
    else if (/^\s*how (do|can|should|to)\b/.test(p) && FakeLLM.howTo(raw)) out = FakeLLM.howTo(raw);
    else out = FakeLLM.general(raw, mName);
    const pt = Math.max(8, Math.round((raw.length + sys.length) / 4)); const rt = Math.max(5, Math.round(out.length / 4));
    return { text: out, promptTokens: pt, responseTokens: rt };
  },
  // a detailed day plan when the prompt asks for morning, afternoon, evening, food, transport and budget (generic, no invented facts)
  itinerary(d, dest) {
    const inr = /^(goa|kerala|delhi|mumbai|jaipur|agra|india|rajasthan|manali|shimla|udaipur|varanasi|rishikesh|munnar|ooty|hampi|mysore|pune|bangalore|bengaluru|chennai|kolkata|hyderabad|darjeeling|ladakh|kashmir)$/i.test(dest);
    const cost = n => inr ? `₹${(n * 1000).toLocaleString('en-IN')}` : `${n * 12} USD`;
    const T = [['Arrival & First Impressions', 'Check in and rest after the journey', 'Easy walk through the main town area', 'Sunset at a popular viewpoint'], ['Culture & Heritage', 'Visit the best-known historic sites early, before the crowds', 'Museum or local craft workshop', 'Night market and street food'],
      ['Nature Day', 'Day trip to the nearest beach, lake or hills', 'Picnic lunch and a short hike', 'Relaxed dinner near the hotel'], ['Local Life', 'Morning market and a cooking class', 'Neighbourhood walk with a local guide', 'Live music or a cultural show'],
      ['Leisure', 'Slow breakfast and free time', 'Spa, pool or café hopping', 'Farewell dinner at a well-rated restaurant'], ['Hidden Corners', 'Lesser-known village or viewpoint', 'Lunch at a family-run place', 'Photo walk at golden hour'], ['Departure', 'Last souvenirs', 'Check out and transfer', 'Travel home']];
    const n = Math.max(1, Math.min(d, 7));
    const days = Array.from({ length: n }, (_, i) => { const t = T[Math.min(i, T.length - 1)]; const b = 3 + (i % 3);
      return `## Day ${i + 1}: ${t[0]}\n\n**Morning Activities**\n- ${t[1]}\n\n**Afternoon Activities**\n- ${t[2]}\n\n**Evening Activities**\n- ${t[3]}\n\n**Recommended Food:** local specialities at busy, well-reviewed places\n\n**Transportation:** ${i === 0 ? 'airport or station transfer by pre-paid taxi' : 'rented scooter, local buses or app-based cabs'}\n\n**Estimated Daily Budget:** ${cost(b)}`; });
    const total = Array.from({ length: n }, (_, i) => 3 + (i % 3)).reduce((a, b) => a + b, 0);
    return `# ${d}-Day ${dest} Travel Itinerary\n\n${days.join('\n\n')}\n\n## Trip Summary\n\n- **Estimated total:** about ${cost(total)} per person, without flights\n- **Tips:** book stays early in peak season, carry cash for small shops, and keep one flexible half day for weather`;
  },
  // places a tour guide talks about when asked "tell me about X"
  PLACES: /^(kerala|goa|rajasthan|jaipur|agra|delhi|new delhi|mumbai|bangalore|bengaluru|chennai|kolkata|hyderabad|pune|kashmir|ladakh|himachal( pradesh)?|manali|shimla|darjeeling|sikkim|varanasi|rishikesh|udaipur|jaisalmer|pondicherry|puducherry|munnar|ooty|hampi|mysore|mysuru|andaman( islands)?|india|paris|london|rome|venice|florence|tokyo|kyoto|osaka|dubai|abu dhabi|bali|singapore|thailand|bangkok|phuket|japan|france|italy|spain|germany|switzerland|europe|new york|san francisco|sydney|melbourne|maldives|sri lanka|nepal|kathmandu|bhutan|vietnam|egypt|cairo|turkey|istanbul|greece|athens|santorini|amsterdam|berlin|munich|barcelona|madrid|prague|vienna|lisbon|iceland|norway|scotland|ireland|canada|australia|new zealand|mexico|peru|brazil|kenya|south africa)$/i,
  // a short, generic destination guide (no invented facts about the place)
  placeGuide(about) {
    const X = about.replace(/^the\s+/i, '').replace(/\b[a-z]/g, c => c.toUpperCase());
    return `Here is a quick guide to **${X}** for travelers:\n\n- **Known for:** its landscapes, culture and local food\n- **Must-see:** the old quarters, markets and the best-known viewpoints\n- **Getting around:** trains, buses and taxis link the main towns\n- **Best time to visit:** the cooler and drier months\n- **Where to stay:** from homestays and guesthouses to resorts\n\nWould you like a day-by-day itinerary for ${X}?`;
  },
  // answer "tell me about X" in the same shape as an example answer (bullet count and marker)
  likeExample(example, about) {
    const lines = String(example).split('\n').filter(l => /^\s*([-*•]|\d+\.)\s+/.test(l));
    const n = Math.max(3, Math.min(8, lines.length || 3)); const marker = lines.length ? (lines[0].match(/^\s*([-*•]|\d+\.)/) || [])[1] : '-';
    const X = about.charAt(0).toUpperCase() + about.slice(1);
    const facts = [`${X} is known for its history and culture`, 'Famous sights draw visitors all year round', 'The local food is a highlight of any visit', 'The cooler months are the best time to visit', 'Trains, buses and taxis make it easy to get around', 'Markets and festivals show everyday local life', 'Museums and galleries tell its story', 'Nature and day trips are close to the main cities'];
    return facts.slice(0, n).map((f, i) => `${/\d/.test(marker) ? `${i + 1}.` : marker === '•' ? '-' : marker} ${f}`).join('\n');
  },
  // tool calling: if the prompt matches a tool's name or description, the model asks for that tool instead of answering
  // opt.ask = the user's question, in an agent loop where prompt also holds the results so far; opt.done = definitions of the tools that already ran
  toolCalls(prompt, tools, opt = {}) {
    const p = String(prompt || '').toLowerCase(); const STOP = ['with', 'from', 'that', 'this', 'tool', 'call', 'function', 'given', 'into', 'about', 'your', 'returns', 'return', 'check', 'gets'];
    if (FakeLLM.smallTalk && FakeLLM.smallTalk(String(prompt || ''))) return null;
    const best = tools.map(t => { const f = t.function || {}; const words = `${String(f.name || '').replace(/[_-]+/g, ' ')} ${f.description || ''}`.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP.includes(w));
      const n = [...new Set(words)].filter(w => p.includes(w) || p.includes(w.replace(/(ies|s)$/, ''))).length;
      // after a tool that wrote something, a reading tool runs only when the question has words of its own for it
      if (n && opt.ask && FakeLLM.writes && (opt.done || []).some(d => FakeLLM.writes(d.name)) && !FakeLLM.writes(f.name)) { const seen = (opt.done || []).map(d => `${String(d.name).replace(/[_-]+/g, ' ')} ${d.description || ''}`).join(' ').toLowerCase(); const q = String(opt.ask).toLowerCase(); if (!words.some(w => q.includes(w) && !seen.includes(w))) return { f, hit: 0 }; }
      return { f, hit: n && (tools.length > 1 || opt.ask) && FakeLLM.toolIntent ? Math.max(0, n + FakeLLM.toolIntent(String(f.name || ''), String(opt.ask || p))) : n }; }).filter(x => x.hit).sort((a, b) => b.hit - a.hit)[0];
    if (!best) return null;
    const args = FakeLLM.toolArgs(prompt, (best.f.parameters && best.f.parameters.properties) || {});
    return [{ id: 'call_' + Math.random().toString(36).slice(2, 14), type: 'function', function: { name: best.f.name, arguments: JSON.stringify(args) } }];
  },
  // the arguments of a function, filled with what the prompt says
  toolArgs(prompt, props) {
    const p = String(prompt || '').toLowerCase(); const nums = String(prompt).match(/\d+(?:\.\d+)?/g) || []; const quoted = (String(prompt).match(/"([^"]+)"|'([^']+)'/g) || []).map(s => s.slice(1, -1));
    const args = {};
    Object.entries(props).forEach(([k, s]) => {
      const known = !s.enum && FakeLLM.field ? FakeLLM.field(k, prompt) : undefined; // employee IDs, dates, days, names, emails
      if (s.enum) args[k] = s.enum.find(v => p.includes(String(v).toLowerCase())) ?? s.enum[0];
      else if (known !== undefined) args[k] = s.type === 'integer' || s.type === 'number' ? +known : String(known);
      else if (s.type === 'integer' || s.type === 'number') { const n = nums.shift(); if (n != null) args[k] = s.type === 'integer' ? parseInt(n, 10) : +n; }
      else if (s.type === 'boolean') args[k] = /\b(yes|true|urgent|express)\b/.test(p);
      else { const q = quoted.shift(); const id = /id$|number|code/i.test(k) ? nums.shift() : null; const place = (String(prompt).match(/\b(?:in|at|for|to)\s+([A-Z][a-zA-Z]+)/) || [])[1];
        const codeLike = (String(prompt).match(/\b([A-Z][A-Z0-9-]*\d[A-Z0-9-]*)\b/) || [])[1]; const QW = /^(How|What|Which|Who|Where|When|Why|Can|Could|Please|Show|Tell|Give|Get|Is|Are|Do|Does|The|I|My|Send|Create|Book|Write|Draft|Add|Update|Cancel|Open|Find|List|Check|Calculate|Request|Hello|Dear|Thanks)$/;
        const cap = (String(prompt).match(/\b[A-Z][a-zA-Z0-9-]{2,}\b/g) || []).find(w => !QW.test(w));
        args[k] = q || id || (/(city|location|place|destination)/i.test(k) && place) || codeLike || cap || ''; }
    });
    return args;
  },
  // "What's 'Apple' in German?": the word and the language asked for
  wordAsk(text) {
    const m = String(text || '').match(/(?:what'?s|what is|how do (?:you|i) say|translate)\s+(?:the word\s+)?["'“‘]?([^"'”’?\n]{1,40}?)["'”’]?\s+(?:in|into|to)\s+(german|french|spanish|hindi|italian|japanese)\b/i);
    return m ? { word: m[1].trim(), lang: m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase() } : null;
  },
  WORDS: { apple: ['Apfel', 'Pomme', 'Manzana', 'सेब', 'Mela', 'りんご'], 'good night': ['Gute Nacht', 'Bonne nuit', 'Buenas noches', 'शुभ रात्रि', 'Buona notte', 'おやすみなさい'],
    'good morning': ['Guten Morgen', 'Bonjour', 'Buenos días', 'सुप्रभात', 'Buongiorno', 'おはようございます'], hello: ['Hallo', 'Bonjour', 'Hola', 'नमस्ते', 'Ciao', 'こんにちは'],
    'thank you': ['Danke', 'Merci', 'Gracias', 'धन्यवाद', 'Grazie', 'ありがとう'], water: ['Wasser', 'Eau', 'Agua', 'पानी', 'Acqua', '水'], house: ['Haus', 'Maison', 'Casa', 'घर', 'Casa', '家'],
    book: ['Buch', 'Livre', 'Libro', 'किताब', 'Libro', '本'], friend: ['Freund', 'Ami', 'Amigo', 'दोस्त', 'Amico', '友達'], cat: ['Katze', 'Chat', 'Gato', 'बिल्ली', 'Gatto', '猫'],
    dog: ['Hund', 'Chien', 'Perro', 'कुत्ता', 'Cane', '犬'], car: ['Auto', 'Voiture', 'Coche', 'कार', 'Macchina', '車'], 'how are you': ['Wie geht es dir?', 'Comment ça va ?', '¿Cómo estás?', 'आप कैसे हैं?', 'Come stai?', 'お元気ですか'],
    invoice: ['Rechnung', 'Facture', 'Factura', 'चालान', 'Fattura', '請求書'], order: ['Bestellung', 'Commande', 'Pedido', 'ऑर्डर', 'Ordine', '注文'], goodbye: ['Auf Wiedersehen', 'Au revoir', 'Adiós', 'अलविदा', 'Arrivederci', 'さようなら'] },
  wordIn(word, lang) {
    const i = ['German', 'French', 'Spanish', 'Hindi', 'Italian', 'Japanese'].indexOf(lang); const w = FakeLLM.WORDS[String(word).toLowerCase().replace(/[.!?]+$/, '')];
    return w && i >= 0 ? w[i] : `${word} (${lang})`;
  },
  wordQuestion(raw) { const q = FakeLLM.wordAsk(raw); if (q && !FakeLLM.WORDS[q.word.toLowerCase()] && q.word.split(/\s+/).length > 1) return ''; return q ? `In ${q.lang}, "${q.word}" is **"${FakeLLM.wordIn(q.word, q.lang)}"**.` : ''; },
  // sentiment of a message: negative and positive cue words, else neutral (English and German cues)
  sentiment(raw, sys = '') {
    const t = String(raw || '').toLowerCase();
    const neg = /(angry|terrible|disappoint|unacceptable|worst|frustrat|furious|refund|broken|leak|still not|never again|enttäusch|ärger|schlecht|unzufrieden|wütend|beschwer)/.test(t);
    const pos = /(thank you so much|great service|excellent|love|happy|delighted|wonderful|awesome|super zufrieden|toll|ausgezeichnet|vielen dank für die schnelle)/.test(t);
    const s = neg ? 'negative' : pos ? 'positive' : 'neutral';
    // "Answer with one word": only the label, spelled as in the prompt
    const all = `${sys}\n${raw}`; if (/\b(?:one|a single) word\b|\bonly (?:with )?(?:the )?(?:label|sentiment|category|word)\b|\b(?:label|sentiment|category) only\b|\bnothing else\b|\bno (?:explanation|other text)\b/i.test(all)) return (all.match(new RegExp(`\\b${s}\\b`, 'i')) || [s])[0];
    return `The sentiment of the support request is **${s}**.\n\n${FakeLLM.JUST[s]}`;
  },
  JUST: { neutral: 'Justification: The customer politely and factually asks about the status of a delayed order without expressing strong emotions or dissatisfaction.',
    negative: 'Justification: The customer expresses clear dissatisfaction and frustration with the service.', positive: 'Justification: The customer expresses satisfaction and thanks the team.' },
  // a JSON object in the prompt ("example response {...}") becomes the shape of the answer
  jsonExample(text) {
    const s = String(text || ''); const i = s.indexOf('{'); if (i < 0) return null;
    let depth = 0; for (let j = i; j < s.length; j++) { if (s[j] === '{') depth++; else if (s[j] === '}' && --depth === 0) { try { return FakeLLM.schemaOf(JSON.parse(s.slice(i, j + 1))); } catch (e) { return null; } } }
    return null;
  },
  schemaOf(v) {
    if (Array.isArray(v)) return { type: 'array', items: FakeLLM.schemaOf(v[0]) };
    if (v && typeof v === 'object') return { type: 'object', properties: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, FakeLLM.schemaOf(x)])) };
    // an example such as "49.90" also says how the value has to look
    return typeof v === 'string' && /^\d+(?:\.\d+)?$/.test(v) ? { type: 'string', examples: [v] } : { type: typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'boolean' : 'string' };
  },
  // "Return the urgency and the sentiment as JSON": the keys the instructions name
  jsonWords(sys) {
    const t = String(sys || '').toLowerCase(); const props = {};
    if (/urgency/.test(t)) props.urgency = { type: 'string', enum: ['high', 'medium', 'low'] };
    if (/sentiment/.test(t)) props.sentiment = { type: 'string', enum: ['positive', 'neutral', 'negative'] };
    if (/categor/.test(t)) props.category = { type: 'string' };
    if (/summary|summari/.test(t)) props.summary = { type: 'string' };
    if (/solution|suggest/.test(t)) props.suggested_solution = { type: 'string' };
    if (/language/.test(t)) props.language = { type: 'string' };
    return Object.keys(props).length ? { type: 'object', properties: props } : null;
  },
  FIN_CLOSE: '# Finance Closing Process in SAP S/4HANA\n\n## Overview\n\nThe finance closing process in S/4HANA is a structured set of activities performed at the end of an accounting period to ensure accurate financial reporting. S/4HANA streamlines this through:\n\n- The Universal Journal (table ACDOCA), so finance and controlling post to one ledger\n- Real-time postings, so many period-end steps run during the month\n- SAP S/4HANA Cloud for advanced financial closing, which schedules and monitors the closing tasks\n\n## Key Steps\n\n1. **Pre-closing checks:** post open documents, clear GR/IR accounts\n2. **Accruals and deferrals:** post accruals for services received but not yet invoiced\n3. **Depreciation run:** run depreciation for fixed assets\n4. **Foreign currency valuation:** revalue open items in foreign currency\n5. **Reconciliation:** reconcile intercompany balances and subledgers\n6. **Period lock:** close the posting period and open the next one\n\n## Special Periods\n\nSpecial periods 13 to 16 hold year-end adjustments, such as audit corrections, after the last regular period is closed.',
  // is it the request of one employee, and not only a text that speaks about leave requests? ins = the instruction, if it is known
  isLeaveForm(raw, ins) {
    const t = String(raw || ''), head = ins || t.split(/[:\n]/)[0]; if (!/leave request|summary of the leave|employee:/i.test(t)) return false;
    return /leave request|summary of the leave/i.test(head) || /\bemployee(?: name| id)?\s*:|\bleave type\s*:|\bMASKED_PERSON/i.test(t);
  },
  // a leave request summary built from the request text (masked values stay masked)
  leaveSummary(raw) {
    const t = String(raw || ''); const f = re => ((t.match(re) || [])[1] || '').trim().replace(/[.,;]+$/, '');
    const name = f(/(?:employee(?: name)?|name)\s*:\s*([^\n,(]+?)(?:\s*\(|,|\n|\. |$)/i) || f(/\b(MASKED_PERSON(?:_\d+)?)\b/);
    const id = f(/\b(?:employee id|id)\s*:?\s*([A-Z]{2,4}-\d{3,6})\b/i) || f(/\b([A-Z]{3}-\d{4,6})\b/);
    const type = f(/leave type\s*:\s*([^\n.,]+)/i) || (/sick/i.test(t) ? 'Sick Leave' : /annual|vacation/i.test(t) ? 'Annual Leave' : '');
    const dates = f(/(?:dates?|duration|from)\s*:\s*([^\n]+?)(?:\.\s|\n|$)/i) || f(/(\d{1,2}(?:st|nd|rd|th)? (?:to|-|–) \d{1,2}(?:st|nd|rd|th)? [A-Z][a-z]+(?: \d{4})?)/);
    const reason = f(/reason\s*:\s*([^\n]+?)(?:\.\s|\n|$)/i);
    const doc = f(/\b(Dr\.?\s+(?:MASKED_PERSON(?:_\d+)?|[A-Z][a-z]+(?:\s[A-Z][a-z]+)?)(?:\s+(?:at|from)\s+(?:MASKED_ORG(?:_\d+)?|[A-Z][\w&]*(?:\s[A-Z][\w&]*){0,4})))/);
    const mail = f(/\b(MASKED_EMAIL(?:_\d+)?|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)\b/); const tel = f(/(MASKED_PHONE_NUMBER(?:_\d+)?|\+?\d[\d\s-]{7,}\d)/);
    const L = [];
    if (name) L.push(`**Employee:** ${name}${id ? ` (ID: ${id})` : ''}`); if (type) L.push(`**Leave Type:** ${type.replace(/\b\w/g, c => c.toUpperCase())}`);
    if (dates) L.push(`**Duration:** ${dates}`); if (reason) L.push(`**Reason:** ${reason.charAt(0).toUpperCase() + reason.slice(1)}`);
    if (doc) L.push(`**Medical Provider:** ${doc}`); if (mail || tel) L.push(`**Contact Information:** ${[mail, tel].filter(Boolean).join(' / ')}`);
    return `# Leave Request Summary\n\n${(L.length ? L : ['**Request:** ' + t.replace(/\s+/g, ' ').slice(0, 160)]).join('\n\n')}\n\n---\n\n**Status:** Ready for review and approval`;
  },
  // a summary that keeps the names, contacts and organizations of the text (or their MASKED_ placeholders)
  summarize(raw) {
    const t = String(raw || '').replace(/^[^:\n]{0,80}:\s*/, ''); const all = re => [...new Set(t.match(re) || [])];
    const people = all(/\bMASKED_PERSON(?:_\d+)?\b|\b(?:Dr\.|Mr\.|Ms\.|Mrs\.)\s[A-Z][a-z]+(?:\s[A-Z][a-z]+)?|\b[A-Z][a-z]+\s(?:Doe|Johnson|Smith|Sharma|Patel|Kumar|Müller|Schmidt|Mehta|Rao)\b/g);
    const orgs = all(/\bMASKED_ORG(?:_\d+)?\b|\b[A-Z][\w&]*(?:\s[A-Z][\w&]*)?\s(?:Inc\.?|GmbH|AG|Ltd\.?|LLC|Corp\.?|Hospital|University)\b/g);
    const contacts = all(/\bMASKED_(?:EMAIL|PHONE_NUMBER)(?:_\d+)?\b|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\+?\d[\d\s-]{8,}\d/g);
    const first = (t.replace(/\s+/g, ' ').match(/(?:[^.!?]|\.(?=\S)){20,260}[.!?](?=\s|$)/) || [t.slice(0, 160)])[0].trim(); // a dot inside a number or an address ends no sentence
    const L = ['**Summary**', `- ${first}`];
    if (people.length) L.push(`- **People:** ${people.join(', ')}`); if (orgs.length) L.push(`- **Organizations:** ${orgs.join(', ')}`); if (contacts.length) L.push(`- **Contact:** ${contacts.join(', ')}`);
    L.push('- **Next step:** review the details and reply to the sender.');
    return L.join('\n');
  },
  // output translation (SAP Document Translation in the real service): whole sentences and labels this practice model writes
  T: {
    'de-DE': { neutral: 'neutral', negative: 'negativ', positive: 'positiv', s: 'Die Stimmung der Supportanfrage ist **%s**.', 'Justification: The customer politely and factually asks about the status of a delayed order without expressing strong emotions or dissatisfaction.': 'Begründung: Der Kunde fragt höflich und sachlich nach dem Status seiner verspäteten Bestellung, ohne starke Emotionen oder Unzufriedenheit auszudrücken.',
      'Justification: The customer expresses clear dissatisfaction and frustration with the service.': 'Begründung: Der Kunde drückt deutliche Unzufriedenheit und Frustration über den Service aus.', 'Justification: The customer expresses satisfaction and thanks the team.': 'Begründung: Der Kunde drückt Zufriedenheit aus und bedankt sich beim Team.',
      'Hello! How can I help you today?': 'Hallo! Wie kann ich Ihnen heute helfen?', Employee: 'Mitarbeiter', 'Leave Type': 'Abwesenheitsart', Duration: 'Dauer', Reason: 'Grund', 'Medical Provider': 'Behandelnder Arzt', 'Contact Information': 'Kontaktdaten', Status: 'Status',
      'Leave Request Summary': 'Zusammenfassung des Urlaubsantrags', 'Ready for review and approval': 'Bereit zur Prüfung und Genehmigung', 'Sick Leave': 'Krankheitsurlaub', Summary: 'Zusammenfassung', People: 'Personen', Organizations: 'Organisationen', Contact: 'Kontakt', 'Next step': 'Nächster Schritt' },
    'es-ES': { neutral: 'neutral', negative: 'negativo', positive: 'positivo', s: 'El sentimiento de la solicitud de soporte es **%s**.', 'Justification: The customer politely and factually asks about the status of a delayed order without expressing strong emotions or dissatisfaction.': 'Justificación: El cliente pregunta de forma educada y objetiva por el estado de un pedido retrasado, sin expresar emociones fuertes ni insatisfacción.',
      'Justification: The customer expresses clear dissatisfaction and frustration with the service.': 'Justificación: El cliente expresa una clara insatisfacción y frustración con el servicio.', 'Justification: The customer expresses satisfaction and thanks the team.': 'Justificación: El cliente expresa satisfacción y agradece al equipo.',
      'Hello! How can I help you today?': '¡Hola! ¿En qué puedo ayudarte hoy?', Employee: 'Empleado', 'Leave Type': 'Tipo de permiso', Duration: 'Duración', Reason: 'Motivo', 'Medical Provider': 'Proveedor médico', 'Contact Information': 'Información de contacto', Status: 'Estado',
      'Leave Request Summary': 'Resumen de la solicitud de permiso', 'Ready for review and approval': 'Listo para revisión y aprobación', 'Sick Leave': 'Baja por enfermedad', Summary: 'Resumen', People: 'Personas', Organizations: 'Organizaciones', Contact: 'Contacto', 'Next step': 'Siguiente paso' },
    'fr-FR': { neutral: 'neutre', negative: 'négatif', positive: 'positif', s: "Le sentiment de la demande d'assistance est **%s**.", 'Justification: The customer politely and factually asks about the status of a delayed order without expressing strong emotions or dissatisfaction.': "Justification : Le client demande poliment et objectivement le statut d'une commande en retard, sans exprimer d'émotions fortes ni d'insatisfaction.",
      'Justification: The customer expresses clear dissatisfaction and frustration with the service.': "Justification : Le client exprime une nette insatisfaction et de la frustration à l'égard du service.", 'Justification: The customer expresses satisfaction and thanks the team.': "Justification : Le client exprime sa satisfaction et remercie l'équipe.",
      'Hello! How can I help you today?': "Bonjour ! Comment puis-je vous aider aujourd'hui ?", Employee: 'Employé', 'Leave Type': 'Type de congé', Duration: 'Durée', Reason: 'Motif', 'Medical Provider': 'Prestataire médical', 'Contact Information': 'Coordonnées', Status: 'Statut',
      'Leave Request Summary': 'Résumé de la demande de congé', 'Ready for review and approval': 'Prêt pour examen et approbation', 'Sick Leave': 'Congé maladie', Summary: 'Résumé', People: 'Personnes', Organizations: 'Organisations', Contact: 'Contact', 'Next step': 'Étape suivante' },
    'hi-IN': { neutral: 'तटस्थ', negative: 'नकारात्मक', positive: 'सकारात्मक', s: 'सहायता अनुरोध की भावना **%s** है।', 'Justification: The customer politely and factually asks about the status of a delayed order without expressing strong emotions or dissatisfaction.': 'औचित्य: ग्राहक विनम्रता से और तथ्यात्मक रूप से देरी से आए ऑर्डर की स्थिति के बारे में पूछता है, बिना कोई तीव्र भावना या असंतोष व्यक्त किए।',
      'Justification: The customer expresses clear dissatisfaction and frustration with the service.': 'औचित्य: ग्राहक सेवा से स्पष्ट असंतोष और निराशा व्यक्त करता है।', 'Justification: The customer expresses satisfaction and thanks the team.': 'औचित्य: ग्राहक संतोष व्यक्त करता है और टीम को धन्यवाद देता है।',
      'Hello! How can I help you today?': 'नमस्ते! आज मैं आपकी कैसे मदद कर सकता हूँ?', Employee: 'कर्मचारी', 'Leave Type': 'छुट्टी का प्रकार', Duration: 'अवधि', Reason: 'कारण', 'Medical Provider': 'चिकित्सा प्रदाता', 'Contact Information': 'संपर्क जानकारी', Status: 'स्थिति',
      'Leave Request Summary': 'छुट्टी अनुरोध का सारांश', 'Ready for review and approval': 'समीक्षा और अनुमोदन के लिए तैयार', 'Sick Leave': 'बीमारी की छुट्टी', Summary: 'सारांश', People: 'व्यक्ति', Organizations: 'संगठन', Contact: 'संपर्क', 'Next step': 'अगला कदम' },
  },
  // returns the translated text, or null when this practice model has no translation for it
  translate(text, lang) {
    const key = Object.keys(FakeLLM.T).find(k => k === lang || k.slice(0, 2) === String(lang || '').slice(0, 2)); const T = key && FakeLLM.T[key];
    if (!T) return null;
    let hit = false;
    const out = String(text).split('\n').map(line => {
      let m = line.match(/^The sentiment of the support request is \*\*(\w+)\*\*\.$/);
      if (m) { hit = true; return T.s.replace('%s', T[m[1]] || m[1]); }
      if (T[line.trim()]) { hit = true; return T[line.trim()]; }
      return line.replace(/^(#\s+)(.+)$/, (a, h, x) => T[x] ? (hit = true, h + T[x]) : a)
        .replace(/\*\*([^*:]+):\*\*/g, (a, x) => T[x] ? (hit = true, `**${T[x]}:**`) : a)
        .replace(/\b(Sick Leave|Ready for review and approval)\b/g, x => T[x] ? (hit = true, T[x]) : x);
    }).join('\n');
    return hit ? out : null;
  },
  // response format: build a JSON value that follows the schema, with values picked from the prompt
  fromSchema(schema, prompt) {
    const tc = typeof BFCL !== 'undefined' && schema ? BFCL.fromSchema(schema, prompt) : null; if (tc) return tc;
    const p = String(prompt || '').toLowerCase();
    const urgent = /(urgent|asap|immediately|leak|fire|flood|broken|emergency|danger|outage|not working|down\b)/.test(p);
    const neg = /(angry|bad|leak|broken|not working|disappoint|complain|terrible|late|wrong|refund)/.test(p), pos = /(thank|great|love|happy|excellent|awesome)/.test(p);
    const pickEnum = (en, k) => {
      const low = en.map(v => String(v).toLowerCase());
      if (/urgen|priority|severity/.test(k) && low.includes('high')) return en[low.indexOf(urgent ? 'high' : /(soon|today|tomorrow)/.test(p) ? 'medium' : 'low')] ?? en[0];
      if (/sentiment|tone|mood/.test(k) && low.includes('negative')) return en[low.indexOf(neg ? 'negative' : pos ? 'positive' : 'neutral')] ?? en[0];
      return en.find(v => p.includes(String(v).toLowerCase())) ?? en[0];
    };
    const gen = (s, k) => {
      if (!s || typeof s !== 'object') return null;
      if (s.enum) return pickEnum(s.enum, k);
      const t = Array.isArray(s.type) ? s.type.find(x => x !== 'null') : s.type;
      if (t === 'object' || s.properties) { const o = {}; Object.entries(s.properties || {}).forEach(([kk, v]) => { o[kk] = gen(v, kk); }); return o; }
      if (t === 'array') return [gen(s.items || { type: 'string' }, k)];
      if (t === 'boolean') { const words = String(k).toLowerCase().split(/[_\W]+/).filter(w => w.length > 3);
        if (/emergency|repair|urgent/.test(k)) return urgent; if (/routine|maintenance/.test(k)) return /(routine|maintenance|schedule|clean|inspection|replace)/.test(p) || (!urgent && /(repair|fix|check)/.test(p));
        return words.some(w => p.includes(w)); }
      if (t === 'integer' || t === 'number') { const n = (String(prompt).match(/\d+(?:\.\d+)?/) || [])[0]; return n ? +n : 0; }
      const wq = FakeLLM.wordAsk(prompt);
      if (/language/.test(k)) return wq ? wq.lang : /\b(hallo|danke|bitte|wie|und)\b/.test(p) ? 'German' : /\b(bonjour|merci|le|la|est)\b/.test(p) ? 'French' : 'English';
      if (/translat/.test(k) && wq) return FakeLLM.wordIn(wq.word, wq.lang);
      if (/summary|description|reason|translation|text|answer/.test(k)) return String(prompt).replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s/)[0].slice(0, 140);
      if (/solution|suggest|action|recommend|next_step/.test(k)) return /(refund|broken|damaged|wrong item)/.test(p) ? 'Apologize to the customer, offer a replacement or a full refund for the damaged item, and confirm the next steps by email within 24 hours.' : urgent ? 'Send a technician today and tell the requester when to expect the visit.' : /(late|delay|not arrived|where is)/.test(p) ? 'Check the shipment status with the carrier and send the customer the tracking link and a new delivery date.' : 'Answer the request and confirm that it has been handled.';
      if (/category|type|topic/.test(k)) return /(refund|complain|damaged|arrived broken|wrong item)/.test(p) ? 'complaint' : urgent ? 'repair' : neg ? 'complaint' : /\?/.test(p) ? 'question' : 'request';
      return `sample ${k}`;
    };
    return gen(schema, '');
  },
};

/* Minimal Markdown for model answers: headings, bold, italics, lists, quotes, code, links. Input is escaped first. */
function md(text) {
  const lines = esc(text).split('\n'); let html = ''; let list = null; let code = null; let fence = 0;
  // code and links are taken out first, so that the stars in `**kwargs` or in an address do not count as bold
  const inline = s => {
    const kept = []; const keep = h => `\u0001${kept.push(h) - 1}\u0001`; const link = (url, t) => keep(`<a href="${url}" target="_blank" rel="noopener noreferrer">${t}</a>`);
    return s.replace(/(?<!`)(`+)(?!`)(.+?)(?<!`)\1(?!`)/g, (m, ticks, c) => keep(`<code>${ticks.length > 1 ? c.replace(/^ (.+) $/, '$1') : c}</code>`))
      .replace(/\[([^[\]]+)\]\((https?:\/\/[^\s()]+)\)/g, (m, t, url) => link(url, t))
      .replace(/https?:\/\/[^\s<>*\u0001]+?(?=(?:[.,;:!?)\]*]|&quot;|&#39;|&gt;|&lt;)*(?:[\s\u0001]|$))/g, url => link(url, url))
      .replace(/\*\*(?=\S)([^*]+)(?<=\S)\*\*/g, '<b>$1</b>').replace(/\*(?=[^\s*])([^*]+)(?<=\S)\*/g, '<i>$1</i>').replace(/\u0001(\d+)\u0001/g, (m, i) => kept[i]);
  };
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  const cells = l => l.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
  let tbl = null; // GitHub-style table: header row, |---| row, body rows
  lines.forEach((l, i) => {
    if (tbl && tbl.skip) { tbl.skip = false; return; }
    if (tbl) { if (/^\s*\|.*\|\s*$/.test(l)) { tbl.push(cells(l)); return; } html += tblHtml(tbl); tbl = null; }
    if (code === null && /^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1] || '')) { close(); tbl = [cells(l)]; tbl.skip = true; return; }
    // a block ends with as many backticks as it began with: four of them can hold a block with three
    const ticks = (/^(`{3,})/.exec(l) || ['', ''])[1].length;
    if (code !== null) { if (ticks >= fence) { html += `<pre>${code}</pre>`; code = null; } else code += (code ? '\n' : '') + l; return; }
    if (ticks) { close(); code = ''; fence = ticks; return; }
    let mm;
    if ((mm = l.match(/^(#{1,3})\s+(.*)/))) { close(); html += `<h${mm[1].length + 1} class="mdh">${inline(mm[2])}</h${mm[1].length + 1}>`; }
    else if ((mm = l.match(/^\s*[-*]\s+(.*)/))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += `<li>${inline(mm[1])}</li>`; }
    else if ((mm = l.match(/^\s*(\d+)\.\s+(.*)/))) { if (list !== 'ol') { close(); html += mm[1] === '1' ? '<ol>' : `<ol start="${mm[1]}">`; list = 'ol'; } html += `<li>${inline(mm[2])}</li>`; }
    else if ((mm = l.match(/^&gt;\s?(.*)/))) { close(); html += `<blockquote>${inline(mm[1])}</blockquote>`; }
    else if (!l.trim()) close();
    else { close(); html += `<p>${inline(l)}</p>`; }
  });
  close(); if (tbl) html += tblHtml(tbl); if (code !== null) html += `<pre>${code}</pre>`;
  return `<div class="md">${html}</div>`;
  function tblHtml(t) { return `<table class="md-t"><thead><tr>${t[0].map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${t.slice(1).map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
}
