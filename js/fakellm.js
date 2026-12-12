/* A fake LLM shared by every MyBTP screen (AI Launchpad chat, prompt editor, orchestration, AI Core API console,
   Joule Studio tests). It answers from keyword rules so the screens feel alive. Answers are Markdown. Nothing is sent anywhere. */
'use strict';
const FakeLLM = {
  reply(prompt, opt = {}) {
    const raw = String(prompt || ''); const p = raw.toLowerCase(); const sys = String(opt.system || '');
    const m = opt.model ? model(opt.model) : null; const mName = m ? m.label : 'the model'; const prov = m ? m.provider : '';
    let out;
    const scoped = /outside (your|its|my) scope|only (answer|respond)|tour guid/i.test(sys);
    const about = ((raw.match(/(?:tell me about|what about|describe|information on)\s+(.{2,60}?)\s*[?.!]*\s*$/i) || [])[1] || '').trim();
    const aboutPlace = !!about && FakeLLM.PLACES.test(about.replace(/^the\s+/i, ''));
    const travel = (/(travel|touris|tour\b|trip|visit|days in|itinerary|kyoto|paris|goa|delhi|india|city|beach|hotel|flight)/.test(p) || aboutPlace) && !/(tax|stock|share price|salary|loan|crypto|politic|election|python|code|sql|invoice|accounting)/.test(p);
    const hist = opt.history || []; const files = opt.files || [];
    const prevUser = hist.filter(x => x.role === 'user' && x.content);
    const myName = (raw.match(/\bmy name is ([A-Z][\w-]*)/i) || [])[1];
    const knownName = hist.map(x => x.role === 'user' && (String(x.content).match(/\bmy name is ([A-Z][\w-]*)/i) || [])[1]).filter(Boolean).pop();
    // few-shot: an assistant message in the history is an example answer; "tell me about X" then copies its shape
    const example = [...hist].reverse().find(x => x.role === 'assistant' && String(x.content || '').trim());
    if (files.length && !(scoped && !travel)) {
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
    else if (example && about) out = FakeLLM.likeExample(example.content, about);
    else if (aboutPlace) out = FakeLLM.placeGuide(about);
    else if (/^(hi|hello|hey)\b/.test(p)) out = 'Hello! How can I help you today?';
    else if (/(identify yourself|who are you|what model|which model|your capabilities)/.test(p)) out = prov === 'Google' ? 'I am a large language model, trained by Google.' : prov === 'Anthropic' ? `I'm Claude, an AI assistant made by Anthropic (${mName}). I can help with writing, analysis, coding and answering questions.` : prov === 'OpenAI' ? `I'm a model from OpenAI (${mName}). I can answer questions, write and summarise text, and help with code.` : `I am ${mName}${prov ? ` from ${prov}` : ''}, served through the generative AI hub in SAP AI Core.`;
    else if (/translate/.test(p)) out = 'Hier ist die Übersetzung:\n\n> ' + raw.replace(/.*translate[^:]*:?\s*/i, '').slice(0, 160) + '\n\n*(Dummy German translation.)*';
    else if (/(sick leave|sick days|leave (balance|days|policy)|vacation days|how many leaves)/.test(p) && !opt.grounded) out = "I don't have access to any information about your organization, employment contract, or company policies.\n\nTo find out how many sick days you get, check:\n- Your **employment contract**\n- The **HR portal** or employee handbook\n- Your **HR department** or manager\n\nIs there something general about sick leave policies I can help explain instead?";
    else if (/(sick leave|leave (balance|days|policy)|vacation)/.test(p)) out = 'According to the **leave policy** (leave-policy.pdf, section 3):\n- Full-time employees get **12 days** of sick leave per calendar year.\n- A medical certificate is needed after **2 consecutive days**.\n- Unused sick leave does not carry over.\n\n*Source: retrieved grounding chunks.*';
    else if (/(days in|itinerary|plan .*(trip|days)|visit)/.test(p)) { const d = (raw.match(/(\d+)\s*-?\s*days?/i) || [])[1] || 3; const dest = ((raw.match(/(?:in|to|for)\s+([A-Z][a-zA-Z]+)/) || raw.match(/days?\s+(?:in|at|to)\s+([a-z][a-zA-Z]+)/) || [])[1] || 'your destination').replace(/^[a-z]/, c => c.toUpperCase());
      out = `## ${d}-day itinerary for ${dest}\n\n` + Array.from({ length: Math.min(+d, 5) }, (_, i) => `**Day ${i + 1}:** ${['Old town walk, local market and a sunset viewpoint', 'Museums in the morning, river or beach in the afternoon', 'Day trip to the hills or a nearby village', 'Food tour and shopping street', 'Slow morning, last souvenirs, departure'][i]}`).join('\n\n') + '\n\n*Tip: book popular sights a day ahead.*'; }
    else if (/(summar|tl;dr)/.test(p)) out = '**Summary**\n- The text describes a process with three steps.\n- It names one owner for each step.\n- It asks for a decision by Friday.';
    else if (/(leave request|summary of the leave|employee:)/.test(p)) out = '# Leave Request Summary\n\n**Employee:** MASKED_PERSON (ID: EMP-10245)\n\n**Leave Type:** Sick Leave\n\n**Duration:** 10 December 2026 – 12 December 2026 (3 days)\n\n**Reason:** Viral infection diagnosed on 08 December 2026';
    else if (/(taxation|tax)/.test(p)) out = '## Indian Taxation Overview\n\n### Income Tax\n- Individuals pay on earnings above ₹2.5-5 lakhs annually (depending on age)\n- Corporations pay 25-30% on profits\n- Tax brackets range from 5% to 30%\n\n### GST (Goods & Services Tax)\n- Unified tax of 5%, 12%, 18%, or 28% on most goods and services\n- This is what you\'ll notice when shopping or dining';
    else if (/(company|our (sales|revenue|customers)|my orders)/.test(p) && !opt.grounded) out = "I don't have access to your company's data. Connect a data source through **grounding**, or ask a Joule agent that has the right tools.";
    else if (/(code|python|function|sql)/.test(p)) out = 'Here is a sketch:\n\n```python\ndef main():\n    print("hello from a dummy model")\n```';
    else if (/json/.test(p) || /json/i.test(sys)) out = '```json\n{\n  "status": "ok",\n  "items": [1, 2, 3]\n}\n```';
    else if (/(image of|draw|generate an image|picture of)/.test(p)) out = (m && m.caps.includes('Image Generation')) ? '*(An image would be generated here. MyBTP does not create images.)*' : 'This model generates text only. Pick a model with the **Image Generation** capability in the model library.';
    else out = `This is a dummy answer from **${mName}**.\n\nIn the real tool, your prompt "${raw.slice(0, 90)}${raw.length > 90 ? '…' : ''}" would be sent to the model through the orchestration service, and its answer would appear here.`;
    const pt = Math.max(8, Math.round((raw.length + sys.length) / 4)); const rt = Math.max(5, Math.round(out.length / 4));
    return { text: out, promptTokens: pt, responseTokens: rt };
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
  toolCalls(prompt, tools) {
    const p = String(prompt || '').toLowerCase(); const STOP = ['with', 'from', 'that', 'this', 'tool', 'call', 'function', 'given', 'into', 'about', 'your', 'returns', 'return', 'check', 'gets'];
    const best = tools.map(t => { const f = t.function || {}; const words = `${String(f.name || '').replace(/[_-]+/g, ' ')} ${f.description || ''}`.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP.includes(w));
      return { f, hit: [...new Set(words)].filter(w => p.includes(w) || p.includes(w.replace(/(ies|s)$/, ''))).length }; }).filter(x => x.hit).sort((a, b) => b.hit - a.hit)[0];
    if (!best) return null;
    const props = (best.f.parameters && best.f.parameters.properties) || {}; const nums = String(prompt).match(/\d+(?:\.\d+)?/g) || []; const quoted = (String(prompt).match(/"([^"]+)"|'([^']+)'/g) || []).map(s => s.slice(1, -1));
    const args = {};
    Object.entries(props).forEach(([k, s]) => {
      if (s.enum) args[k] = s.enum.find(v => p.includes(String(v).toLowerCase())) ?? s.enum[0];
      else if (s.type === 'integer' || s.type === 'number') { const n = nums.shift(); if (n != null) args[k] = s.type === 'integer' ? parseInt(n, 10) : +n; }
      else if (s.type === 'boolean') args[k] = /\b(yes|true|urgent|express)\b/.test(p);
      else { const q = quoted.shift(); const id = /id$|number|code/i.test(k) ? nums.shift() : null; const place = (String(prompt).match(/\b(?:in|at|for|to)\s+([A-Z][a-zA-Z]+)/) || [])[1];
        args[k] = q || id || (/(city|location|place|destination)/i.test(k) && place) || (String(prompt).match(/\b([A-Z][a-zA-Z0-9-]{2,})\b/) || [])[1] || ''; }
    });
    return [{ id: 'call_' + Math.random().toString(36).slice(2, 14), type: 'function', function: { name: best.f.name, arguments: JSON.stringify(args) } }];
  },
  // response format: build a JSON value that follows the schema, with values picked from the prompt
  fromSchema(schema, prompt) {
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
      if (/language/.test(k)) return /\b(hallo|danke|bitte|wie|und)\b/.test(p) ? 'German' : /\b(bonjour|merci|le|la|est)\b/.test(p) ? 'French' : 'English';
      if (/summary|description|reason|translation|text|answer/.test(k)) return String(prompt).replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s/)[0].slice(0, 140);
      if (/category|type|topic/.test(k)) return urgent ? 'repair' : neg ? 'complaint' : /\?/.test(p) ? 'question' : 'request';
      return `sample ${k}`;
    };
    return gen(schema, '');
  },
};

/* Minimal Markdown for model answers: headings, bold, italics, lists, quotes, code. Input is escaped first. */
function md(text) {
  const lines = esc(text).split('\n'); let html = ''; let list = null; let code = null;
  const inline = s => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>');
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  lines.forEach(l => {
    if (code !== null) { if (/^```/.test(l)) { html += `<pre>${code}</pre>`; code = null; } else code += (code ? '\n' : '') + l; return; }
    if (/^```/.test(l)) { close(); code = ''; return; }
    let mm;
    if ((mm = l.match(/^(#{1,3})\s+(.*)/))) { close(); html += `<h${mm[1].length + 1} class="mdh">${inline(mm[2])}</h${mm[1].length + 1}>`; }
    else if ((mm = l.match(/^\s*[-*]\s+(.*)/))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += `<li>${inline(mm[1])}</li>`; }
    else if ((mm = l.match(/^\s*\d+\.\s+(.*)/))) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += `<li>${inline(mm[1])}</li>`; }
    else if ((mm = l.match(/^&gt;\s?(.*)/))) { close(); html += `<blockquote>${inline(mm[1])}</blockquote>`; }
    else if (!l.trim()) close();
    else { close(); html += `<p>${inline(l)}</p>`; }
  });
  close(); if (code !== null) html += `<pre>${code}</pre>`;
  return `<div class="md">${html}</div>`;
}
