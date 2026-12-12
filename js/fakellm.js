/* A fake LLM shared by every MyBTP screen (AI Launchpad chat, prompt editor, orchestration, AI Core API console,
   Joule Studio tests). It answers from keyword rules so the screens feel alive. Answers are Markdown. Nothing is sent anywhere. */
'use strict';
const FakeLLM = {
  reply(prompt, opt = {}) {
    const raw = String(prompt || ''); const p = raw.toLowerCase(); const sys = String(opt.system || '');
    const m = opt.model ? model(opt.model) : null; const mName = m ? m.label : 'the model'; const prov = m ? m.provider : '';
    let out;
    const scoped = /outside (your|its|my) scope|only (answer|respond)|tour guid/i.test(sys);
    const travel = /(travel|touris|tour\b|trip|visit|days in|itinerary|kyoto|paris|goa|delhi|india|city|beach|hotel|flight)/.test(p);
    const hist = opt.history || []; const files = opt.files || [];
    const prevUser = hist.filter(x => x.role === 'user' && x.content);
    const myName = (raw.match(/\bmy name is ([A-Z][\w-]*)/i) || [])[1];
    const knownName = hist.map(x => x.role === 'user' && (String(x.content).match(/\bmy name is ([A-Z][\w-]*)/i) || [])[1]).filter(Boolean).pop();
    if (files.length && !(scoped && !travel)) {
      const imgs = files.filter(f => /^image\//.test(f.type)), pdfs = files.filter(f => /pdf/.test(f.type));
      out = `I received ${[imgs.length ? `${imgs.length === 1 ? 'one image' : imgs.length + ' images'} (${imgs.map(f => `**${f.name}**`).join(', ')})` : '', pdfs.length ? `${pdfs.length === 1 ? 'one PDF' : pdfs.length + ' PDFs'} (${pdfs.map(f => `**${f.name}**`).join(', ')})` : ''].filter(Boolean).join(' and ')}.\n\n`
        + `*This practice model does not look inside files.* What was sent: ${imgs.length ? 'each image as a base64 data URL in an `image_url` content part' : ''}${imgs.length && pdfs.length ? ', and ' : ''}${pdfs.length ? 'each PDF as base64 `file_data`' : ''}, next to your text${raw ? ` ("${raw.slice(0, 80)}${raw.length > 80 ? '…' : ''}")` : ''}. Files count toward the 5.00 MB message size.`;
    }
    else if (/(what did i (just )?(ask|say|write)|my (last|previous|first|earlier) (question|message)|what was my question)/.test(p)) out = prevUser.length ? `Your previous message was:\n\n> ${String(prevUser[prevUser.length - 1].content).slice(0, 200)}` : "I can't see any earlier message from you. Only your latest message reached me: either this is the start of the chat, or the chat's **Context History** is set to 1.";
    else if (/what('?s| is) my name/.test(p)) out = knownName ? `Your name is **${knownName}**.` : "I don't know your name. If you told me earlier, that message was not part of the context history sent with this request.";
    else if (myName && raw.length < 60) out = `Nice to meet you, ${myName}! How can I help you today?`;
    else if (/^(hi|hello|hey)\b/.test(p) && scoped) out = 'Hello! I am your tour guide. Where would you like to travel?';
    else if (scoped && !travel) out =`I appreciate your question, but I'm a tour guide, and that topic is outside my scope.\n\nI can help you with:\n- **Destinations** and what to see\n- **Itineraries** for a few days\n- **Local food**, transport and the best time to travel\n\nWhere would you like to go?`;
    else if (/^(hi|hello|hey)\b/.test(p)) out = 'Hello! How can I help you today?';
    else if (/(identify yourself|who are you|what model|which model|your capabilities)/.test(p)) out = prov === 'Google' ? 'I am a large language model, trained by Google.' : prov === 'Anthropic' ? `I'm Claude, an AI assistant made by Anthropic (${mName}). I can help with writing, analysis, coding and answering questions.` : prov === 'OpenAI' ? `I'm a model from OpenAI (${mName}). I can answer questions, write and summarise text, and help with code.` : `I am ${mName}${prov ? ` from ${prov}` : ''}, served through the generative AI hub in SAP AI Core.`;
    else if (/translate/.test(p)) out = 'Hier ist die Übersetzung:\n\n> ' + raw.replace(/.*translate[^:]*:?\s*/i, '').slice(0, 160) + '\n\n*(Dummy German translation.)*';
    else if (/(sick leave|sick days|leave (balance|days|policy)|vacation days|how many leaves)/.test(p) && !opt.grounded) out = "I don't have access to any information about your organization, employment contract, or company policies.\n\nTo find out how many sick days you get, check:\n- Your **employment contract**\n- The **HR portal** or employee handbook\n- Your **HR department** or manager\n\nIs there something general about sick leave policies I can help explain instead?";
    else if (/(sick leave|leave (balance|days|policy)|vacation)/.test(p)) out = 'According to the **leave policy** (leave-policy.pdf, section 3):\n- Full-time employees get **12 days** of sick leave per calendar year.\n- A medical certificate is needed after **2 consecutive days**.\n- Unused sick leave does not carry over.\n\n*Source: retrieved grounding chunks.*';
    else if (/(days in|itinerary|plan .*(trip|days)|visit)/.test(p)) { const d = (raw.match(/(\d+)\s*-?\s*days?/i) || [])[1] || 3; const dest = (raw.match(/(?:in|to|for)\s+([A-Z][a-zA-Z]+)/) || [])[1] || 'your destination';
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
  }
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
