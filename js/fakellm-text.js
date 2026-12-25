/* The practice model and texts: tasks people try first in a chat or a prompt editor. The prompt brings a text ("Text: ...",
   text between quotes or tags, or the answer before it in the chat) and says what to do with it: summarize it with a limit, make bullet
   points, shorten it, change the tone, proofread it, write it out as a blog post, or pull dates, amounts and names out of it.
   Rules and word lists only, like fakellm.js; nothing is sent anywhere.
   Loads after fakellm-app.js. fakellm-pe.js calls F.textTask after labels, JSON, scopes and facts, before the general rules. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined') return;
  const F = FakeLLM;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const count = s => String(s).trim().split(/\s+/).filter(x => /[\p{L}\p{N}]/u.test(x)).length;
  const end = s => (/[.!?…:]["')]?$/.test(s) ? s : s.replace(/[,;]$/, '') + '.');
  const tidy = s => s.replace(/[ \t]+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/,\s*,/g, ',').replace(/^[\s,;:.]+/, '').trim();

  /* ---------- numbers and limits in an instruction: "at most 30 words", "three bullet points", "2-3 sentences" ---------- */
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
  const NW = '(\\d[\\d,]*|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty)';
  const toN = s => (!s ? 0 : /^\d/.test(s) ? +s.replace(/,/g, '') : NUM[s.toLowerCase()] || 0);
  const ADJ = '(?:(?:short|key|main|clear|simple|concise|brief|most important|important|different|good|crisp)\\s+)*';
  F.toN = toN; F.NW = NW;
  F.limits = ins => {
    const two = unit => { const m = new RegExp(`\\b${NW}(?:\\s*(?:-|–|to|or)\\s*${NW})?[\\s-]+${ADJ}${unit}\\b`, 'i').exec(ins); return m ? toN(m[2] || m[1]) : 0; };
    return { words: two('words?'), sents: two('sentences?'), points: two('(?:bullet points?|bullets|points|takeaways|facts|highlights|messages)'), parts: two('(?:sections?|parts|chapters|headings)') };
  };

  /* ---------- the instruction and the text it is about ---------- */
  const TASK = /\b(?:summar\w*|tl;?dr|bullets?|key points?|main points?|takeaways?|short(?:en|er)|condense|concise|expand|elaborate|blog|re-?write|rephrase|reword|paraphrase|proofread|correct|fix|check|improve|polish|translate|extract|list|find|explain|turn|convert|make|write|create|give|suggest|draft|compose|simplify|title|headline|key ?words?|action items?|to-?dos?|mistakes?|language|count|sort|reverse|upper ?case|lower ?case|how many|put (?:this|these|the|my|it))\b/i;
  const LAB = '(?:(?:meeting|customer|product|original|source|support|release|input|following)\\s+)?(?:text|message|notes?|paragraph|review|e-?mail|mail|article|document|content|passage|sentences?|description|transcript|feedback|comment|ticket|story|report|draft|letter|post|statement|input|original)';
  // an empty label at the end ("Summary:") only shows where the answer goes
  const TAIL = /\n\s*(?:(?:short |rewritten |corrected |revised |new |final )?(?:summary|version|text|message|correction|translation|output|answer|result|response|title|bullet points?|blog(?: post)?|e-?mail))\s*:\s*$/i;
  const BARE = /^(?:```\w*|"""|'''|###|\[\[|-{3,}|<[a-z_][\w-]*>)\s*|\s*(?:```|"""|'''|###|\]\]|-{3,}|<\/[a-z_][\w-]*>)$/gi;
  F.taskParts = raw => {
    const t = String(raw || '').trim().replace(TAIL, '').trim();
    const sp = F.spans(t).sort((a, b) => a[0] - b[0]);
    if (sp.length) {
      let rest = '', at = 0; const inner = []; sp.forEach(([a, b]) => { if (a < at) return; rest += `${t.slice(at, a)} `; inner.push(t.slice(a, b).replace(BARE, '')); at = b; }); rest = (rest + t.slice(at)).trim();
      if (inner.join('').trim() && TASK.test(rest)) return { ins: rest.replace(new RegExp(`\\b${LAB}\\s*:\\s*$`, 'i'), '').trim(), text: inner.join('\n').trim() };
    }
    const lab = new RegExp(`(?:^|\\n)[ \\t]*${LAB}[ \\t]*:[ \\t]*\\n?`, 'i').exec(t);
    if (lab) {
      const before = t.slice(0, lab.index).trim(), after = t.slice(lab.index + lab[0].length).trim(); if (before && after && TASK.test(before)) return { ins: before, text: after };
      const pp = after.split(/\n\s*\n/); const last = pp[pp.length - 1]; if (!before && pp.length > 1 && last.length < 300 && TASK.test(last)) return { ins: last, text: pp.slice(0, -1).join('\n\n') };
    }
    const nl = t.indexOf('\n'); if (nl > 0) { const first = t.slice(0, nl).trim(), rest = t.slice(nl).trim(); if (rest && first.length < 300 && TASK.test(first)) return { ins: first, text: rest }; }
    const pp = t.split(/\n\s*\n/); const last = pp[pp.length - 1]; if (pp.length > 1 && last.length < 200 && TASK.test(last) && /\b(?:this|above|it|these|the text)\b/i.test(last)) return { ins: last, text: pp.slice(0, -1).join('\n\n') };
    const col = /^([^:\n]{3,200}):\s+(\S[\s\S]*)$/.exec(t); if (col && TASK.test(col[1])) return { ins: col[1], text: col[2].replace(/^["“]([^"”]*)["”]$/, '$1') };
    const ask = /^([^?\n]{8,120}\?)\s+(\S[\s\S]*)$/.exec(t); if (ask && TASK.test(ask[1]) && /\b(?:this|the following|the)\s+(?:\w+\s+)?(?:sentence|text|paragraph|message|phrase|word)\b/i.test(ask[1])) return { ins: ask[1], text: ask[2] };
    const quo = /^([^"“]*)["“]([^"”]{8,})["”]([\s\S]*)$/.exec(t); if (quo && TASK.test(quo[1] + quo[3])) return { ins: `${quo[1]} ${quo[3]}`.trim(), text: quo[2] };
    return { ins: t, text: '' };
  };
  // the words of an answer without its Markdown
  const plain = t => String(t || '').replace(/```[\s\S]*?```/g, ' ').split('\n').filter(l => !/^\s*\|.*\|\s*$/.test(l) && !/^\s*[-*_]{3,}\s*$/.test(l)).map(l => l.replace(/^\s*(?:#{1,6}|>)\s*/, '').replace(/\*\*|`/g, '')).join('\n').trim();
  const ABBR = /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|St|No|Nr|Inc|Ltd|Co|Corp|vs|approx)|\b[ei]\.[ge])\.$/;
  const sentences = t => {
    const out = [];
    String(t).split(/\n+/).forEach(line => { let cur = ''; const l = line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim(); if (!l) return;
      l.split(/(?<=[.!?…]["')]?)\s+/).forEach(x => { cur = cur ? `${cur} ${x}` : x; if (!ABBR.test(cur)) { out.push(cur); cur = ''; } }); if (cur) out.push(cur); });
    return out;
  };
  F.sentencesOf = t => sentences(plain(t));

  /* ---------- summaries ---------- */
  const STOP = new Set(('a an the and or but of to in on for with about from by at as is are was were be been it its this that these those they we you i he she his her our your their my not no so if than then there here also will would can could should may might must has have had do does did ' +
    'all any some more most very just only into over under up down out off after before while because which who when where what how one two three new').split(' '));
  const keyw = s => (String(s).toLowerCase().match(/[\p{L}][\p{L}\p{N}'-]{2,}/gu) || []).filter(w => !STOP.has(w)).map(w => w.replace(/(?:ies)$/, 'y').replace(/(?:es|s)$/, ''));
  const POLITE = /^(?:hi|hello|hey|dear|good (?:morning|afternoon|evening)|thanks?|thank you|many thanks|kind regards|best regards|best wishes|regards|sincerely|cheers|yours)\b[^.?!]{0,60}[,.!]?$/i;
  const OPENER = /^(?:however|moreover|furthermore|in addition|additionally|also|therefore|thus|hence|as a result|consequently|in fact|basically|actually|of course|please note that|note that|it is important to (?:note|mention) that|as you (?:may |might )?know|(?:we|i) (?:would|'d) like to (?:inform you|let you know|tell you) that|(?:we|i) (?:am|are) (?:writing|pleased|happy|sorry) to (?:let you know|inform you|tell you|announce) that|i (?:just )?wanted to (?:let you know|say|tell you) that)[,:]?\s+/i;
  // level 1 drops asides and examples, level 2 also reasons and conditions
  const NEXT = '(?=,\\s+(?:and|but|while|so)\\s+(?:the|it|we|they|he|she|this|our|a|i)\\b|[.;!?]|$)';
  const ASIDE = new RegExp(`,\\s+(?:mainly|mostly|especially|particularly|in particular|including|such as|for example|for instance|notably|partly)\\b[^.;!?]*?${NEXT}`, 'gi');
  const REASON = new RegExp(`,?\\s+(?:because(?: of)?|due to|owing to|as a result of|thanks to|although|even though|in order to|so that)\\s[^.;!?]*?${NEXT}`, 'gi');
  const tight = (s, lv = 1) => {
    let t = s.replace(OPENER, ''); if (lv > 0) t = t.replace(/\s*\([^()]*\)/g, '').replace(/,\s+(?:which|who|where)\s[^,.;!?]*(?:,|(?=[.;!?]|$))/g, '').replace(ASIDE, '');
    if (lv > 1) { const u = t.replace(REASON, ''); if (count(u) > 2) t = u; }
    return cap(tidy(t));
  };
  const rank = ss => {
    const tf = {}; ss.forEach(s => new Set(keyw(s)).forEach(w => { tf[w] = (tf[w] || 0) + 1; }));
    return ss.map((s, i) => { const k = [...new Set(keyw(s))]; return { s, i, v: k.reduce((a, w) => a + tf[w], 0) / Math.sqrt(k.length || 1) + (i ? 0 : 1.5) + (/\d/.test(s) ? 0.6 : 0) - (/\?$/.test(s) ? 1.5 : 0) }; });
  };
  // a sentence with "It" at its start needs the one before it: when that one is left out, its subject takes the place of the word
  const named = (list, ss) => list.map((x, k) => {
    const m = /^(It|They|He|She)\s+(?=\S)/.exec(x.s); if (!m || !x.i || (k && list[k - 1].i === x.i - 1) || !F.subjectOf) return x.s;
    let j = x.i - 1; while (j > 0 && /^(?:It|They|He|She)\b/.test(ss[j])) j--;
    const who = F.subjectOf(ss[j]); return who && (m[1] === 'They') === who.many ? `${who.text} ${x.s.slice(m[0].length)}` : x.s;
  });
  const first = (list, n, ss) => named(list.slice(0, n).sort((a, b) => a.i - b.i), ss); const byRank = ss => rank(ss).sort((a, b) => b.v - a.v || a.i - b.i);
  const best = (ss, n) => first(byRank(ss), n, ss);
  const body = t => { const all = sentences(plain(t)); const ss = all.filter(s => !POLITE.test(s) && !/^subject:/i.test(s)); return ss.length ? ss : all; };
  F.bodyOf = body; F.tight = tight;
  const LOOSE = /\s+(?:and|or|but|of|to|in|into|on|for|with|by|at|the|a|an|from|as|that|which|is|are|was|were|will|be|been|has|have|had|its|their|our|this|these|since|because|after|before|when|while|until|about|per|than|not|very|so|if|we|they|it|he|she|i)$/i;
  F.sumUp = (text, lim = {}) => {
    const ss = body(text); if (!ss.length) return tidy(String(text));
    if (lim.words) {
      const list = byRank(ss); // a sentence has at least two words, so more than half of the limit never fits
      for (let n = Math.min(ss.length, Math.max(1, Math.floor(lim.words / 2))); n > 0; n--) for (const lv of [1, 2]) { const out = first(list, n, ss).map(s => end(tight(s, lv))).join(' '); if (count(out) <= lim.words) return out; }
      const all = tight(best(ss, 1)[0], 2).split(/\s+/); let w = all.slice(0, lim.words).join(' ');
      // cut in front of a half clause ("… blank pages since"), then drop small words at the end
      const half = all.length > lim.words && /^((?:\S+\s+){3,}\S+?),?\s+(?:since|after|before|when|while|until|although|unless|because)(?:\s.*)?$/i.exec(w); if (half) w = half[1];
      while (LOOSE.test(w)) w = w.replace(LOOSE, ''); return end(w);
    }
    if (lim.sents === 1) return F.oneSentence(ss.map(s => tight(s, 1)).join(' '));
    const n = lim.sents || (ss.length < 3 ? ss.length : ss.length < 6 ? 2 : ss.length < 10 ? 3 : 4);
    return best(ss, n).map(s => end(tight(s, ss.length < 3 ? 2 : 1))).join(' ');
  };
  F.pointsOf = (text, n) => {
    let ss = body(text);
    // too few sentences for the wanted number: cut the longest ones at "; " or ", and"
    for (let i = 0; n && ss.length < n && i < 6; i++) { const k = ss.findIndex(s => /; |, (?:and|but|so) |\. /.test(s)); if (k < 0) break; const [a, ...r] = ss[k].split(/; |, (?:and|but|so) /); ss = [...ss.slice(0, k), a, r.join(', and '), ...ss.slice(k + 1)].filter(Boolean); }
    return best(ss, n || Math.min(5, ss.length)).map(s => tight(s, 1).replace(/[.]$/, ''));
  };
  // a heading out of a sentence: "The release is moved to Friday because of a test." gives "Release moved to Friday"
  F.headline = (s, max = 9) => {
    let t = tight(String(s).split(/\n/)[0].replace(/^(?:unfortunately|sadly|luckily|fortunately|however|therefore|also),?\s+(?=\S)/i, ''), 2).replace(/[.!?:;]+$/, '').replace(/^(?:the|a|an)\s+/i, '').replace(/^((?!(?:you|we|i|they|he|she|it|who|what|that|this|there)\s)(?:[\p{L}\p{N}'-]+\s+){1,4}?)(?:is|are|was|were|has been|have been|will be)\s+(?=\p{L}+(?:ed|en|pt|ut|ld)\b)/u, '$1');
    let w = t.split(/\s+/); if (w.length > max) { const cut = t.split(/,\s+|\s+(?:and|but|so|while)\s+/)[0]; const cw = cut.split(/\s+/); w = cw.slice(0, /^\d[\d.,:]*$/.test(cw[max - 1] || '') && /^(?:[ap]\.?m\b|uhr\b|o'clock|%|percent|eur|usd|euros?|dollars?|hours?|days?|weeks?|months?|minutes?|users?|people|january|february|march|april|may|june|july|august|september|october|november|december)/i.test(cw[max] || '') ? max + 1 : max); t = w.join(' '); while (LOOSE.test(t)) t = t.replace(LOOSE, ''); }
    return cap(t);
  };

  /* ---------- shorter ---------- */
  const WORDY = [[/\bin order to\b/gi, 'to'], [/\bat this point in time\b|\bat the present time\b|\bat the moment\b/gi, 'now'], [/\bin the near future\b/gi, 'soon'], [/\ba (?:large|great|high) number of\b/gi, 'many'], [/\bthe majority of\b/gi, 'most'],
    [/\bin the event that\b/gi, 'if'], [/\bwith (?:regard|respect) to\b|\bin relation to\b/gi, 'about'], [/\b(?:due|owing) to the fact that\b/gi, 'because'], [/\bdespite the fact that\b/gi, 'although'], [/\bmake a decision\b/gi, 'decide'], [/\bon a (daily|weekly|monthly) basis\b/gi, '$1'],
    [/\bprior to\b/gi, 'before'], [/\bsubsequent to\b/gi, 'after'], [/\bfor the purpose of\b/gi, 'for'], [/\b(?:will|would)(?: \w+ly)? not be able to\b|\b(?:am|is|are) not able to\b/gi, 'cannot'], [/\b(?:is|are|am) able to\b/gi, 'can'], [/\bwas not able to\b|\bwere not able to\b/gi, 'could not'],
    [/\bprovide (?:some )?assistance\b/gi, 'help'], [/,?\s*(?:due to|owing to|because of) (?:unforeseen|unexpected|special|certain) (?:circumstances|events|reasons),?/gi, ''], [/\bthe (\w+) (?:that|which) (?:is|was) (?:scheduled|planned) for (tomorrow|today|yesterday|next week|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/gi, "$2's $1"],
    [/\b(?:unfortunately|really|quite|basically|actually|simply|kindly|very)\b,?\s*/gi, '']];
  F.shorten = text => {
    const less = (p, half) => { const ss = sentences(p).map(s => end(tight(WORDY.reduce((t, [re, to]) => t.replace(re, to), s.replace(OPENER, '')), 1))); return (half && ss.length > 2 ? best(ss, Math.ceil(ss.length / 2)) : ss).join(' '); };
    const keep = /^(?:\*\*)?(?:subject|dear|hi|hello|best regards|kind regards|best wishes|regards|sincerely|yours|cheers|see you|\[your name)/i;
    // an e-mail keeps its frame, a long text loses its less important sentences
    const paras = String(text).trim().split(/\n\s*\n/); const mail = paras.some(p => /^(?:\*\*)?(?:dear|hi|hello)\b/i.test(p));
    if (mail) return paras.map(p => (keep.test(p) ? p : /^\s*[-*]/.test(p) ? p.split('\n').slice(0, 3).join('\n') : less(plain(p).replace(/^(?:thank you|thanks)(?: very much| a lot| so much)? for (?:your|the) (?:\w+ )?(?:message|mail|e-?mail|feedback|request|question|letter|note)[^.!?]*[.!?]\s+(?=\S)/i, ''), true))).join('\n\n');
    return less(plain(text), true);
  };

  /* ---------- another tone ---------- */
  const DAY = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday', MON = 'january|february|april|june|july|august|september|october|november|december';
  const PLACE = { sap: 'SAP', btp: 'BTP', hana: 'HANA', abap: 'ABAP', api: 'API', apis: 'APIs', url: 'URL', pdf: 'PDF', ai: 'AI', crm: 'CRM', erp: 'ERP', hr: 'HR', english: 'English', german: 'German', french: 'French', spanish: 'Spanish', hindi: 'Hindi', india: 'India', germany: 'Germany', france: 'France', spain: 'Spain', europe: 'Europe', asia: 'Asia', christmas: 'Christmas' };
  const capitals = t => t.replace(new RegExp(`\\b(${DAY}|${MON})(s?)\\b`, 'gi'), (a, d, s) => cap(d.toLowerCase()) + s.toLowerCase()).replace(/\b[a-z]{2,9}\b/g, w => PLACE[w] || w).replace(/\bi\b(?!\.e)/g, 'I').replace(/(^|(?<!\b(?:[Ll]td|[Ii]nc|[Cc]o|[Cc]orp|Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|vs|approx|ca|e\.g|i\.e|a\.m|p\.m|resp|incl|excl|max|min|[Tt]el))[.!?]\s+|\n\s*)(\p{Ll})/gu, (a, b, c) => b + c.toUpperCase());
  const FULL = [[/\b(do|does|did|is|are|was|were|has|have|had|could|should|would)n['’]?t (you|we|they|i|he|she|it)\b/gi, '$1 $2 not'], [/\bcan['’]?t\b/gi, 'cannot'], [/\bwon['’]t\b|\bwont\b/gi, 'will not'], [/\b(do|does|did|is|are|was|were|has|have|had|could|should|would)n['’]?t\b/gi, '$1 not'], [/\bi['’]?m\b/gi, 'I am'], [/\b(you|we|they)['’]re\b/gi, '$1 are'], [/\b(i|you|we|they)['’]ve\b/gi, '$1 have'],
    [/\b(i|you|he|she|it|we|they)['’]ll\b/gi, '$1 will'], [/\b(it|that|he|she|there|what|where)['’]s\b/gi, '$1 is'], [/\blet['’]s\b/gi, 'let us'], [/\b(i|you|he|she|we|they)['’]d\b/gi, '$1 would']];
  const FORMAL = [[/\b(?:pls|plz)\b/gi, 'please'], [/\b(?:thx|tnx|ty)\b/gi, 'thank you'], [/\bu\b/gi, 'you'], [/\bur\b/gi, 'your'], [/\bgonna\b/gi, 'going to'], [/\bwanna\b/gi, 'want to'], [/\bgotta\b/gi, 'have to'], [/\b(?:cuz|coz|cos)\b/gi, 'because'], [/\basap\b/gi, 'as soon as possible'], [/\bbtw\b,?\s*/gi, ''], [/\b(?:tmrw|tmr)\b/gi, 'tomorrow'],
    [/\binfo\b/gi, 'information'], [/\bdoc(s?)\b/gi, 'document$1'], [/\bpic(s?)\b/gi, 'picture$1'], [/\bmsg(s?)\b/gi, 'message$1'], [/\bmtg\b/gi, 'meeting'], [/\bmins\b/gi, 'minutes'], [/\bhrs\b/gi, 'hours'], [/\bguys\b|\bfolks\b/gi, 'colleagues'], [/\bboss\b/gi, 'manager'], [/\bkids\b/gi, 'children'], [/\bawesome\b|\bcool\b/gi, 'excellent'], [/\b(?:tons|loads|lots) of\b|\ba lot of\b/gi, 'many'], [/\b(push|deploy|releas)(ing|e|es|ed|s)? stuff\b/gi, (a, v, s) => `deploy${s === 'e' ? '' : s || ''} changes`],
    [/\bstuff\b/gi, 'items'], [/\b(server|system|app|login|vpn|printer|database|website|build|test) thing\b/gi, '$1'], [/\b(?:broke down|broke|crashed|died)\b/gi, 'failed'], [/\bis (?:broken|down)\b(?=\s+(?:on|from|until|between|for|tomorrow|tonight|next)\b)/gi, 'is not available'], [/\bis (?:broken|down)\b/gi, 'is currently not available'], [/\b(?:messed|screwed) up\b/gi, 'made a mistake with'], [/\b(we|i) fixed (?:it|that|this)\b/gi, '$1 have resolved the issue'],
    [/\bfixed\b/gi, 'resolved'], [/\bfix\b/gi, 'resolve'], [/\bcheck out\b|\blook at\b/gi, 'review'], [/\bsort out\b/gi, 'resolve'], [/\bfind out\b/gi, 'determine'], [/\bget back to\b/gi, 'respond to'], [/\bgot (?=(?:your|the|an?|no) (?:e-?mail|message|mail|letter|invoice|order|parcel|reply|answer))/gi, 'received '], [/\bi want\b/gi, 'I would like'], [/\bwe want\b/gi, 'we would like'],
    [/\bi cannot\b/gi, 'I am unable to'], [/\bwe cannot\b/gi, 'we are unable to'], [/^sorry,?\s+(?:about|for)\b/gi, 'I apologize for'], [/^sorry,?\s+(?:that|but)?\s*/gi, 'I apologize, but '], [/\breally\b\s*|\bjust\b\s*|\bkinda\b\s*|\blike,\s*/gi, ''], [/!+/g, '.'], [/\bidiot\w*\b|\bdamn\b\s*|\bhell\b/gi, '']];
  const VERB = 'send|give|call|tell|do|make|fix|resolve|finish|check|update|review|come|bring|write|reply|answer|help|show|open|close|move|change|delete|remove|add|create|prepare|submit|approve|sign|pay|deliver|cancel|book|order|explain|clean|wait|read|get|keep|put|take|let|ask|start|turn|try|use|provide|share|forward|confirm|respond|schedule|install|test|deploy|push|hurry|join|restart|talk|speak|be|look|stop|don\'t|do not|never';
  const CLAUSE = /(?<=[.!?])\s+|\s*[;\n]+\s*|,\s+(?=(?:we|i|you|they|he|she|it|the|this|please|pls|plz|but|so|i['’]?m|it['’]?s|we['’]re)\b)|,?\s+(?:but|so|and)\s+(?=(?:please|pls|plz|can|could|stop|do not|don['’]?t|we|i|you|they|it)\b)/i;
  const HELLO = /^\s*(?:hey|hi|hello|yo|hiya|dear|good (?:morning|afternoon|evening))\b[ ,]*([^,.!?\n]{0,30}?)\s*(?:[,.!\n]+|(?=\s(?:the|we|i|can|could|please|pls|you|my|our)\b)|(?<=[ ,])(?=(?:the|we|i|can|could|please|pls|you|my|our)\b))\s*/i;
  const BYE = /(?:^|(?<=[\s,.!?]))(?:thx|thanks|thank you|cheers|bye|ciao|see you|see ya|(?:kind |best )?regards)\b[^.!?\n]{0,30}[.!?\s]*$/i;
  const askFor = (c, polite) => {
    const now = x => x.replace(/\b(?:right now|now|immediately|at once|this instant)\b/gi, 'as soon as possible'); let m;
    if (polite && (m = /^why (?:have|did) (?:you|they) not (.+?)[.!?]*$/i.exec(c))) return `Could you please let me know why you ${/^why did/i.test(c) ? 'did' : 'have'} not ${m[1]}${/\byet\b/i.test(m[1]) ? '' : ' yet'}?`; if (polite && (m = /^i (?:really )?need (?!to\b)(.+?)[.!?]*$/i.exec(c))) return `I would be grateful if I could have ${now(m[1])}.`;
    if ((m = /^(?:please\s+)?stop\s+(\w+ing\b.*?)[.!?]*$/i.exec(c))) return polite ? `Could you please stop ${m[1]}?` : `Please refrain from ${m[1]}.`;
    if ((m = /^(?:please\s+)?(?:don['’]?t|do not|never)\s+(.+?)[.!?]*$/i.exec(c))) return `Please do not ${m[1]}.`;
    if ((m = /^(?:please\s+)?(?:can|could|will|would) you (?:please )?(?!(?:like|mind|prefer|be|have)\b)(.+?)[.!?]*$/i.exec(c)) || (m = /^you (?:must|have to|need to|should|better|had better)\s+(.+?)[.!?]*$/i.exec(c))) return `Could you please ${now(m[1])}?`;
    if ((m = new RegExp(`^(please\\s+)?((?:${VERB})\\b.*?)[.!?]*$`, 'i').exec(c))) { const x = now(m[2]); const v = x.charAt(0).toLowerCase() + x.slice(1); return polite ? `Could you please ${v}?` : `Please ${v}.`; }
    return '';
  };
  F.formal = (text, polite) => {
    // a list stays a list: only the words and the usual phrases of a mail change
    if (/(?:(?:^|\n)\s*(?:[-*•]|\d+[.)])\s+[^\n]+){2}/.test(text)) return text.split('\n').map(l => {
      const [, sign, x] = /^(\s*(?:[-*•]|\d+[.)])\s+)?(.*)$/.exec(l); if (!x.trim() || /^\W*subject\b/i.test(x)) return l; if (/^(?:dear|hi|hello|hey)\b/i.test(x)) return x.replace(/^(?:hi|hello|hey)\b(?:\s+there\b)?\s*/i, 'Dear ').replace(/^Dear\s*,?$/, 'Dear colleagues,').replace(/[,!.\s]*$/, ',');
      const t = x.replace(/^here is a short update:/i, 'Please find a short update below:').replace(/^(?:please )?let me know if you have (?:any )?questions\b/i, 'Please do not hesitate to contact me if you have any questions').replace(/^best regards\b/i, 'Yours sincerely').replace(/^(?:cheers|thanks|bye)\s*,$/i, 'Kind regards,'); if (t !== x) return `${sign || ''}${t}`;
      return `${sign || ''}${tidy(FORMAL.reduce((s, [re, to]) => s.replace(re, to), FULL.reduce((s, [re, to]) => s.replace(re, to), x)))}`; }).join('\n');
    // a mail keeps its subject line and the name at the end
    const sub = /^\s*(\*{0,2}subject\b[^\n]*)\n+(?=\s*\S)/i.exec(text); if (sub) return `${sub[1].trim()}\n\n${F.formal(text.slice(sub[0].length), polite)}`;
    const sig = /\n\s*(?:(?:kind |best |warm )?regards|best wishes|sincerely|cheers|thanks|thank you)\b[,!.]?\s*\n+\s*([^\n]{2,40})\s*$/i.exec(text); if (sig) return `${F.formal(text.slice(0, sig.index), polite).replace(/\n+Kind regards$/, '')}\n\nKind regards,\n${sig[1].trim()}`;
    let t = plain(text); const hi = HELLO.exec(t); if (hi) t = t.slice(hi[0].length); const bye = BYE.exec(t); if (bye && bye.index > 0) t = t.slice(0, bye.index).replace(/[\s,]+$/, '');
    t = t.replace(/,?\s*\b(?:ok(?:ay)?|right|alright|yeah)\s*\?+\s*$/i, ''); let asks = 0;
    // "For urgent topics, please contact Ben" is one sentence
    const whole = (l, c) => { const p = l[l.length - 1]; if (p && /^(?:for|in|on|at|with|by|after|before|if|when|until|from|as)\b/i.test(p) && !/[.!?]$/.test(p) && /^please\b/i.test(c)) l[l.length - 1] = `${p}, ${c}`; else l.push(c); return l; };
    const out = t.split(CLAUSE).map(c => String(c || '').replace(/^(?:but|so|and|also|well)\s+/i, '').trim()).filter(Boolean).reduce(whole, []).map(c => {
      let x = FULL.reduce((s, [re, to]) => s.replace(re, to), c); x = tidy(FORMAL.reduce((s, [re, to]) => s.replace(re, to), x)); const a = askFor(x, polite); if (a) asks++; return end(cap(a || x)); });
    const who = hi ? hi[1].trim() : ''; const all = !who || /^(?:all|everyone|everybody|guys|folks|there|you all|people|colleagues)$/i.test(who);
    const mid = capitals(out.join(' ')); if (!hi) return mid + (asks ? (polite ? ' Thank you.' : ' Thank you for your cooperation.') : '');
    return `Dear ${all ? 'colleagues' : /^\[/.test(who) ? who : who.split(/\s+/).map((w, i) => (/^(?:team|sir|madam|or)$/i.test(w) && i + 1 ? w.toLowerCase() : cap(w))).join(' ')},\n\n${mid}\n\n${asks ? (bye || !all ? 'Thank you in advance.\n\n' : 'Thank you for your cooperation.\n\n') : bye ? 'Thank you.\n\n' : ''}Kind regards`;
  };
  const CASUAL = [[/^dear (?:sir or madam|sirs?|customer)\b,?/gim, 'Hi there,'], [/^dear\b/gim, 'Hi'], [/\b(?:we|i) (?:regret|are sorry|am sorry) to (?:inform|tell) you that\b/gi, 'sorry, but'], [/\b(?:we|i) would like to (?:inform you|let you know) that\b/gi, 'just so you know,'], [/\bi am writing to (?:inform you|let you know|tell you) that\b/gi, 'just a quick note:'], [/\bplease do not hesitate to contact (us|me)\b/gi, 'just drop $1 a line'],
    [/\b(?:kind|best) regards\b|\bsincerely(?: yours)?\b|\byours (?:sincerely|faithfully)\b/gi, 'Cheers'], [/\bcannot\b/gi, "can't"], [/\bwill not\b/gi, "won't"], [/\b(do|does|did|is|are|was|were|has|have|had|could|should|would) not\b/gi, "$1n't"], [/\bI am\b/g, "I'm"], [/\b(we|you|they) are\b/gi, "$1're"], [/\b(I|we|you|they) have (?=\w+(?:ed|en|t|ne)\b)/g, "$1've "],
    [/\b(I|we|you|they|it) will\b/g, "$1'll"], [/\b(it|that) is\b/gi, "$1's"], [/\bcould you please\b/gi, 'can you'], [/\bassistance\b/gi, 'help'], [/\binquire\b/gi, 'ask'], [/\bpurchase\b/gi, 'buy'], [/\bcommence\b/gi, 'start'], [/\breceive\b/gi, 'get'], [/\brequire\b/gi, 'need'], [/\brequest(?=\s+(?:an?|the|my|your|our|some|more|leave|time|two|three|\d+)\b)/gi, 'ask for'], [/\bwe apologi[sz]e for the inconvenience\b/gi, 'sorry for the trouble'], [/(?<!\b(?:we|i)\b[^.!?\n]{0,80})\bas soon as possible\b/gi, 'as soon as you can'],
    [/\bthank you(?: very much)?\b/gi, 'thanks a lot'], [/\bconcerning\b|\bregarding\b/gi, 'about']];
  // a short order turns into a question: "Send me the numbers." gives "Can you send me the numbers?"
  F.friendly = (text, polite) => { let src = plain(text); if (!/\n/.test(src) && count(src) < 30) src = sentences(src).map(s => askFor(s, true) || s).join(' '); const t = CASUAL.filter(([re]) => !polite || !/could you please/.test(re.source)).reduce((s, [re, to]) => s.replace(re, to), src).replace(/(^|[.!?]\s+|\n\s*)(\p{Ll})/gu, (a, b, c) => b + c.toUpperCase()); return /^(?:hi|hey|hello)\b/i.test(t) || /\n/.test(t) ? t : `Hi! ${t}${/\b(?:please|can you|could you)\b/i.test(t) && !/\bthanks\b/i.test(t) ? ' Thanks a lot!' : ''}`; };
  const EASY = { utilize: 'use', utilise: 'use', utilizes: 'uses', utilization: 'use', commence: 'start', commences: 'starts', terminate: 'end', terminates: 'ends', approximately: 'about', facilitate: 'help with', facilitates: 'helps with', necessitate: 'need', necessitates: 'needs', necessary: 'needed', numerous: 'many', assistance: 'help', subsequently: 'then', additional: 'more', sufficient: 'enough', demonstrate: 'show', demonstrates: 'shows', require: 'need', requires: 'needs', obtain: 'get', obtains: 'gets',
    purchase: 'buy', purchases: 'buys', inform: 'tell', initiate: 'start', initiates: 'starts', implement: 'set up', implements: 'sets up', implementation: 'setup', methodology: 'method', regarding: 'about', concerning: 'about', therefore: 'so', consequently: 'so', nevertheless: 'still', optimal: 'best', modification: 'change', modifications: 'changes', acquire: 'get', ascertain: 'find out', endeavor: 'try', endeavour: 'try', leverage: 'use', leverages: 'uses', remuneration: 'pay', prior: 'before', select: 'choose', component: 'part', components: 'parts', objective: 'goal', objectives: 'goals' };
  F.simplify = text => {
    const w = t => t.replace(/(?<![$`_./\p{L}-])\p{L}+/gu, (x, i, all) => { const e = !(/^purchases?$/i.test(x) && /^\s+(?:orders?|requisitions?|requests?|prices?|departments?)\b/i.test(all.slice(i + x.length))) && EASY[x.toLowerCase()]; return e ? (/^\p{Lu}/u.test(x) ? cap(e) : e) : x; });
    // one idea per sentence: long sentences are cut at ";", ", which" and ", and"
    return sentences(plain(text)).map(s => { const t = w(WORDY.reduce((a, [re, to]) => a.replace(re, to), s)); if (count(t) < 16) return end(cap(tidy(t)));
      return t.replace(/,\s+which\s+(\p{L}+)\b/giu, (a, v) => `. ${/^(?:is|was|has|can|will)$|[^s]s$/i.test(v) ? 'It' : 'They'} ${v}`).replace(/;\s+|,\s+(?:and|but|so)\s+(?=(?:it|we|they|he|she|you|i|this|the)\b)/gi, '. ').split(/(?<=\.)\s+/).map(x => end(cap(tidy(x)))).join(' '); }).join(' ');
  };
  const SAME = [['big', 'large'], ['important', 'essential'], ['helps', 'supports'], ['help', 'support'], ['shows', 'presents'], ['show', 'present'], ['uses', 'relies on'], ['start', 'begin'], ['starts', 'begins'], ['started', 'began'], ['many', 'numerous'], ['quickly', 'in a short time'], ['fast', 'quick'], ['bought', 'purchased'], ['buy', 'purchase'], ['problem', 'issue'], ['problems', 'issues'], ['get', 'receive'], ['gets', 'receives'], ['got', 'received'],
    ['make sure', 'ensure'], ['needs', 'requires'], ['also', 'in addition'], ['difficult', 'challenging'], ['hard', 'demanding'], ['easy', 'simple'], ['easily', 'without effort'], ['often', 'frequently'], ['about(?= \\d)', 'around'], ['finished', 'completed'], ['finish', 'complete'], ['choose', 'select'], ['keeps', 'maintains'], ['improve', 'enhance'], ['improves', 'enhances'], ['good', 'solid'], ['very', 'highly'], ['give', 'provide'], ['gives', 'provides'], ['because', 'since'], ['but', 'yet'], ['almost', 'nearly'], ['enough', 'sufficient'], ['allows', 'enables'], ['allow', 'enable']];
  F.rephrase = text => sentences(plain(text)).map(s => { let n = 0; let t = s; SAME.forEach(([a, b]) => { t = t.replace(new RegExp(`\\b${a}\\b`, 'gi'), x => { n++; return /^[A-Z]/.test(x) ? cap(b) : b; }); });
    // "X because Y." reads differently as "Since Y, X."
    const m = /^(.{8,}?)\s+since\s+(.{6,}?)([.!?])$/.exec(t); if (m && !/,/.test(m[2])) { t = `Since ${m[2]}, ${/^(?:The|A|An|We|It|They|This|Our|My|He|She|You|In|On|At|All|Some|Many|Numerous)\b/.test(m[1]) ? m[1].charAt(0).toLowerCase() + m[1].slice(1) : m[1]}${m[3]}`; n++; }
    return n ? t : t.replace(/^(In|On|At|After|Before|During|Since) ([^,]{2,40}), (.+?)([.!?])$/, (a, p, w, r, e) => `${cap(r)} ${p.toLowerCase()} ${w}${e}`); }).join(' ');

  /* ---------- proofreading: common mistakes in English texts, with the list of changes ---------- */
  const SPELL = Object.fromEntries(('recieve:receive recieved:received seperate:separate seperately:separately definately:definitely occured:occurred occuring:occurring untill:until wich:which teh:the hte:the adress:address adresses:addresses acommodate:accommodate accomodate:accommodate acheive:achieve agressive:aggressive apparant:apparent ' +
    'arguement:argument becuase:because becasue:because begining:beginning beleive:believe belive:believe buisness:business calender:calendar collegue:colleague collegues:colleagues comming:coming comittee:committee completly:completely concious:conscious curiousity:curiosity decison:decision develope:develop developement:development diffrent:different ' +
    'dissapoint:disappoint embarass:embarrass enviroment:environment existance:existence experiance:experience finaly:finally foward:forward freind:friend goverment:government gaurantee:guarantee happend:happened immediatly:immediately independant:independent intrested:interested knowlege:knowledge labled:labeled lenght:length libary:library maintainance:maintenance ' +
    'managment:management mispell:misspell neccessary:necessary necesary:necessary noticable:noticeable occassion:occasion oppurtunity:opportunity paralel:parallel payed:paid peice:piece posible:possible prefered:preferred priviledge:privilege probaly:probably proccess:process proffesional:professional publically:publicly quater:quarter realy:really ' +
    'reccomend:recommend recomend:recommend refered:referred relevent:relevant responsability:responsibility shedule:schedule similiar:similar sincerly:sincerely speach:speech succesful:successful successfull:successful suprise:surprise thier:their threshhold:threshold tommorow:tomorrow tommorrow:tomorrow tomorow:tomorrow tomorrw:tomorrow truely:truly unforseen:unforeseen ' +
    'usefull:useful visable:visible wensday:Wednesday wether:whether wierd:weird writting:writing yeild:yield alot:a_lot infact:in_fact eachother:each_other aswell:as_well thankyou:thank_you grammer:grammar langauge:language informations:information advices:advice softwares:software furnitures:furniture equipments:equipment feedbacks:feedback homeworks:homework luggages:luggage datas:data childs:children staffs:staff evidences:evidence knowledges:knowledge sended:sent buyed:bought catched:caught teached:taught bringed:brought goed:went maked:made choosed:chose breaked:broke costed:cost putted:put cutted:cut').split(' ').map(x => { const [a, b] = x.split(':'); return [a, b.replace('_', ' ')]; }));
  const BASE = 'offer make have do go need want like run work give take help provide use allow support contain include show know say come get start stop keep mean seem look become bring call change create cost depend enable feel find follow grow happen hold improve increase learn live love move open own pay play read reduce require save sell send spend stand stay store tell think try turn understand update wait walk watch win write eat drink buy speak teach fix carry study connect deliver build cover enjoy prefer hope plan ask answer begin belong believe consist decide drive explain fail finish hate hear leave let lose meet miss offers receive remember return ring see sit sleep sound taste wear wish worry'.split(' ').filter(x => x !== 'offers');
  const sForm = v => ({ have: 'has', do: 'does', go: 'goes' }[v] || (/(?:s|x|z|ch|sh)$/.test(v) ? `${v}es` : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ies` : `${v}s`));
  const FROM_S = Object.fromEntries(BASE.map(v => [sForm(v), v]));
  F.sForm = sForm;
  const PAST = { go: 'went', goes: 'went', buy: 'bought', buys: 'bought', see: 'saw', sees: 'saw', eat: 'ate', eats: 'ate', come: 'came', comes: 'came', write: 'wrote', writes: 'wrote', send: 'sent', sends: 'sent', meet: 'met', meets: 'met', take: 'took', takes: 'took', make: 'made', makes: 'made', have: 'had', has: 'had', is: 'was', are: 'were', am: 'was', do: 'did', does: 'did', get: 'got', gets: 'got', call: 'called', calls: 'called', work: 'worked', works: 'worked', start: 'started', starts: 'started', finish: 'finished', leave: 'left', leaves: 'left', forget: 'forgot', find: 'found', give: 'gave', tell: 'told', pay: 'paid', order: 'ordered', visit: 'visited' };
  const UNPAST = { went: 'go', came: 'come', saw: 'see', had: 'have', made: 'make', got: 'get', sent: 'send', took: 'take', wrote: 'write', bought: 'buy', knew: 'know', found: 'find', gave: 'give', told: 'tell', received: 'receive', worked: 'work', called: 'call', arrived: 'arrive', left: 'leave', ate: 'eat', understood: 'understand', paid: 'pay', liked: 'like', wanted: 'want', needed: 'need', started: 'start', finished: 'finish' };
  F.unpast = v => (Object.prototype.hasOwnProperty.call(UNPAST, v) ? UNPAST[v] : '');
  const ODD = new Set('people children men women data information staff police feet teeth mice sheep series species media criteria news'.split(' ')); const IRR = { child: 'children', man: 'men', woman: 'women', person: 'people', foot: 'feet', tooth: 'teeth', mouse: 'mice', half: 'halves', life: 'lives', knife: 'knives', wife: 'wives', shelf: 'shelves' };
  const plural = w => IRR[w.toLowerCase()] || (ODD.has(w.toLowerCase()) || /s$/i.test(w) ? w : /(?:x|z|ch|sh)$/i.test(w) ? `${w}es` : /[^aeiou]y$/i.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`); F.plural = plural;
  const NOUN = new Set(('reason problem question customer user ticket order invoice cat dog car house book day week month year hour minute apple student teacher friend colleague employee company country city team project meeting report mistake error idea option step tool system service file document message e-mail email mail item product price page word sentence task test app application model agent skill feature benefit advantage thing way time ' +
    'child man woman person key role account server database table column row field name number date part place room job job example letter picture photo phone computer laptop screen button window door store shop language').split(' '));
  const MANY = new Set([...NOUN].map(plural).filter(w => !NOUN.has(w) && !ODD.has(w)));
  const ER = 'faster|better|easier|bigger|cheaper|smaller|larger|higher|lower|older|younger|newer|stronger|weaker|simpler|safer|slower|quicker|harder|longer|shorter|cleaner|clearer|smarter|nicer|closer|happier|earlier|later|worse|richer|poorer|heavier|lighter|warmer|colder|busier|funnier';
  const THIRD = { wrote: 'written', took: 'taken', saw: 'seen', gave: 'given', went: 'gone', came: 'come', did: 'done', ate: 'eaten', chose: 'chosen', drove: 'driven', fell: 'fallen', forgot: 'forgotten', knew: 'known', spoke: 'spoken', stole: 'stolen', began: 'begun', drank: 'drunk', threw: 'thrown', wore: 'worn', flew: 'flown', grew: 'grown', drew: 'drawn', hid: 'hidden', rode: 'ridden', rose: 'risen', became: 'become', ran: 'run' };
  const DONE = 'save ship send create deliver update change approve reject cancel delete install solve fix close check review sign pay make write do use call test store process handle finish complete order print scan repair replace'.split(' ');
  const third = v => ({ send: 'sent', pay: 'paid', make: 'made', write: 'written', do: 'done', ship: 'shipped', scan: 'scanned' }[v.toLowerCase()] || `${v}${/e$/.test(v) ? 'd' : 'ed'}`);
  // "Improve this text": the mistakes, and orders become requests
  F.polish = text => {
    const r = F.proof(text); const did = r.changes.slice(0, 12).map(([a, b]) => `${a} → ${b}`); let t = r.text.replace(/([!?])\1+/g, '$1'); const loud = t !== r.text; const order = /^\s*(?:send|give|call|tell|fix|do|come|check|bring|help|show|update|answer|reply|pay|close|open|make|write|stop|finish|change|delete)\b/i.test(t);
    if (order && count(t) < 40) { const p = F.formal(t, true); if (p && p !== t) { t = p.replace(/ Thank you\.$/, ''); did.push('the order is a polite request now'); } } else if (loud) did.push('one exclamation mark is enough');
    return did.length ? `${t}\n\n**What I changed**\n${did.map(x => `- ${x}`).join('\n')}` : `I found no mistakes, and the text is clear:\n\n${t}\n\nWhat should be better? I can make it shorter, simpler, friendlier, more polite or more formal.`;
  };
  F.proof = text => {
    const ch = []; let t = String(text).trim();
    const like = (old, nu) => (/^\p{Lu}/u.test(old) && !/^I\b/.test(old) ? cap(nu) : nu);
    // only the words that differ go into the list: "and he have" and "and he has" give "have → has"
    const note = (x, y) => { const a = x.trim().split(/\s+/), b = y.trim().split(/\s+/); while (a.length > 1 && b.length > 1 && a[0].toLowerCase() === b[0].toLowerCase()) { a.shift(); b.shift(); } while (a.length > 1 && b.length > 1 && a[a.length - 1] === b[b.length - 1]) { a.pop(); b.pop(); } ch.push([a.join(' '), b.join(' ')]); };
    const sub = (re, to) => { t = t.replace(re, (...a) => { const nu = like(a[0], to(...a)); if (nu !== a[0]) note(a[0], nu); return nu; }); };
    t = t.replace(/[ \t]{2,}/g, ' ').replace(/ +([,.;!?])/g, '$1').replace(/([,;!?])(?=\p{L})/gu, '$1 ');
    sub(/\b[\p{L}]+\b/gu, w => (Object.prototype.hasOwnProperty.call(SPELL, w.toLowerCase()) ? SPELL[w.toLowerCase()] : w));
    sub(/\b(their|they're)(?= (?:is|are|was|were|will be|has been|have been)\b)/gi, () => 'there'); sub(/\bthere(?= (?:own|name|names|team|work|job|jobs|customers|products|data|house|car|friends?|family|children)\b)/gi, () => 'their'); sub(/\btheir(?= (?:going|coming|working|not|waiting|looking)\b)/gi, () => "they're");
    sub(/\byour(?= (?:welcome|right|wrong|going|not|late|invited|doing|the best)\b)/gi, () => "you're"); sub(/\bit['’]s(?= own\b)/gi, () => 'its'); sub(/\bits(?= (?:a|an|not|been|the|very|too|so|important|possible|easy|hard|time|raining|broken|working)\b)/gi, () => "it's");
    sub(new RegExp(`\\b(more [a-z]+|less|${ER}|rather|other) then\\b`, 'gi'), (a, x) => `${x} than`); sub(/\b(could|should|would|might|must) of\b/gi, (a, x) => `${x} have`);
    sub(/\b(he|she|it|this|everyone|everybody|nobody|someone|somebody) (?:dont|don['’]t|do not)\b/gi, (a, x) => `${x} doesn't`);
    sub(/\b(do|does|did|is|are|was|were|has|have|had|could|should|would)nt\b/gi, (a, x) => `${x}n't`); sub(/\bcant\b/gi, () => "can't"); sub(/\bwont\b/gi, () => "won't"); sub(/\bi['’]?m\b/g, () => "I'm"); sub(/\b(you|they)re\b/gi, (a, x) => `${x}'re`); sub(/\b(that|what)s\b(?= )/gi, (a, x) => `${x}'s`); sub(/\bive\b/gi, () => "I've");
    sub(new RegExp(`(?<!\\b(?:make|makes|made|let|lets|help|helps|does|did|do|can|could|will|would|shall|should|may|might|must|see|saw|hear|watch|and|when) )\\b(he|she|it|this|everyone|everybody|nobody|someone|somebody)( also| always| often| never| only| usually| still| just)? (${BASE.join('|')})\\b`, 'gi'), (a, s, ad, v) => `${s}${ad || ''} ${sForm(v.toLowerCase())}`);
    sub(new RegExp(`(?<=, and |\\. | because | that | when | so )(it|he|she) (${BASE.join('|')})\\b`, 'gi'), (a, s, v) => `${s} ${sForm(v.toLowerCase())}`); sub(/\b(and|but) (he|she|it) (have|do|go|make|like|want|need|work|give|take|offer|help|run)\b/gi, (a, c, s, v) => `${c} ${s} ${sForm(v.toLowerCase())}`);
    sub(new RegExp(`\\b(we|they|you|i)( also| always| often| never| only| usually| still)? (${Object.keys(FROM_S).join('|')})\\b(?! (?:of|for)\\b)`, 'gi'), (a, s, ad, v) => `${s}${ad || ''} ${FROM_S[v.toLowerCase()]}`); sub(/\b(we|they|you) (is|was)\b/gi, (a, s, v) => `${s} ${v.toLowerCase() === 'is' ? 'are' : 'were'}`); sub(/\bi (?:is|are)\b/gi, () => 'I am'); sub(/\b(we|they|you|i) doesn['’]t\b/gi, (a, s) => `${s} don't`);
    sub(/\b(?:me and (him|her|my [a-z]+)|(him|her) and me) ([a-z]+)\b/gi, (a, x, y, v) => `${{ him: 'he', her: 'she' }[(x || y).toLowerCase()] || x} and I ${FROM_S[v.toLowerCase()] || v}`); sub(/\b(information|software|advice|equipment|furniture|feedback|news|homework|knowledge) (are|were|have)\b/gi, (a, n, v) => `${n} ${{ are: 'is', were: 'was', have: 'has' }[v.toLowerCase()]}`);
    // "The customer have" at the start of a sentence or clause; a plural subject before it ("questions about the product need") is left alone
    sub(new RegExp(`(?<=^|[.!?] |, |\\b(?:and|but|because|that|when|if) )(the|a|an|my|our|your|this|his|her|every|each) ([a-z]+) (are|were|${BASE.join('|')})\\b`, 'gi'), (a, d, n, v) => (NOUN.has(n.toLowerCase()) && !/^(?:team|company|country|city)$/i.test(n) ? `${d} ${n} ${{ are: 'is', were: 'was' }[v.toLowerCase()] || sForm(v.toLowerCase())}` : a));
    // "The users is angry": a plural at the start of a sentence or clause
    sub(/(?<=^|[.!?] |, |\b(?:and|but|because|that|when|if) )(the|my|our|your|his|her|their|these|those|all|many|some) ([a-z]+) (is|was|has|does|needs|wants|works|likes)\b/gi, (a, d, n, v) => (MANY.has(n.toLowerCase()) ? `${d} ${n} ${{ is: 'are', was: 'were' }[v.toLowerCase()] || FROM_S[v.toLowerCase()] || v}` : a));
    sub(new RegExp(`\\bmore (${ER})\\b`, 'gi'), (a, x) => x); sub(/\bmost (\w{3,}est)\b/gi, (a, x) => x);
    sub(/\bone of (the|my|our|your|his|her|their) ([a-z]+ )?([a-z]+)(?= (?:is|was|why|that|of|in|for|to|who)\b|[.,;!?]|$)/gi, (a, d, adj, n) => (NOUN.has(n.toLowerCase()) ? `one of ${d} ${adj || ''}${plural(n)}` : a));
    sub(/\b(many|several|few|various|these|those|two|three|four|five|six|seven|eight|nine|ten|both|all the|\d{1,4}) ([a-z]+ )?([a-z]+)\b(?!['’-])/gi, (a, q, adj, n) => { if (NOUN.has((adj || '').trim().toLowerCase()) && !/^(?:e-?mail|phone|computer|user|customer|test|team|project|product|service|order|data)$/i.test((adj || '').trim())) return `${q} ${plural(adj.trim())} ${n}`; return NOUN.has(n.toLowerCase()) && q !== '1' ? `${q} ${adj || ''}${plural(n)}` : a; });
    sub(/\bthere(?: is|'s) (?=(?:many|several|a lot of|two|three|four|five|some \w+s|\d+ \w+s)\b)/gi, () => 'there are '); sub(/\bless (?=(?:people|customers|errors|users|items|orders|days|mistakes|tickets|employees|cars)\b)/gi, () => 'fewer '); sub(/(?<=\bthere are (?:many|several|some|a lot of) reasons why \w+ )chose\b/gi, () => 'choose');
    sub(/\bdiscuss(ed|es|ing)? about\b/gi, (a, e) => `discuss${e || ''}`); sub(/\b(return|revert|repeat)(ed|ing|s)? (?:back|again)\b/gi, (a, v, e) => `${v}${e || ''}`); sub(/\bexplain (me|us|him|her|them)\b/gi, (a, x) => `explain to ${x}`); sub(/\bsince (?=(?:\d+|two|three|four|five|six|many|a few|several) (?:days|weeks|months|years|hours)\b)/gi, () => 'for ');
    // the third form behind "have" and "be": "was wrote", "has took", "is save by"
    sub(new RegExp(`\\b(has|have|had|having|is|are|was|were|be|been|being)( not| already| just| never| also| always)? (${Object.keys(THIRD).join('|')})\\b`, 'gi'), (a, h, ad, v) => `${h}${ad || ''} ${THIRD[v.toLowerCase()]}`); sub(/(?<!\b(?:i|he|she|we|they|you|who) )\b(has|have|had|is|was|been|being|are|were) broke\b/gi, (a, h) => `${h} broken`);
    sub(new RegExp(`\\b((?:is|are|was|were|be|being) )(${DONE.join('|')})(?= by\\b)`, 'gi'), (a, h, v) => h + third(v)); sub(new RegExp(`\\b((?:has|have|had) been )(${DONE.join('|')})\\b(?! (?:to|that)\\b)`, 'gi'), (a, h, v) => h + third(v));
    sub(/\b(look(?:s|ed|ing)? forward to) (hear|see|meet|work|get|receive|read|speak|talk|discuss|start|visit|have|be)\b/gi, (a, l, v) => `${l} ${{ get: 'getting', be: 'being' }[v.toLowerCase()] || `${v.replace(/([^e])e$/, '$1')}ing`}`);
    sub(/\bdepends? (?:of|from)\b/gi, a => a.replace(/ (?:of|from)$/i, ' on')); sub(/\binterested (?:on|for)\b/gi, () => 'interested in'); sub(/\blooking forward to hear\b/gi, () => 'looking forward to hearing'); sub(/\b(?:am|are) agree\b/gi, () => 'agree'); sub(new RegExp(`\\b(did not|didn['’]t) (${Object.keys(UNPAST).join('|')})\\b`, 'gi'), (a, d, v) => `${d} ${UNPAST[v.toLowerCase()]}`);
    sub(/\b(he|she|it) is (work|live|learn|wait|stay|study)(?:ing)?\b(?=[^.!?]*\b(?:for|since)\b)/gi, (a, s, v) => `${s} has been ${v.replace(/e$/, '')}ing`); sub(/\b(i|we|they|you) (?:am|are) (work|live|learn|wait|stay|study)(?:ing)?\b(?=[^.!?]*\b(?:for|since)\b)/gi, (a, s, v) => `${s} have been ${v.replace(/e$/, '')}ing`);
    sub(/\b(am|is|are) (work|go|come|live|learn|do|make|write|read|wait|look|use|try|talk|run|build|plan|test|think|ask)\b(?! (?:well|fine)\b)/gi, (a, b, v) => `${b} ${/[^aeiou]e$/.test(v) ? v.slice(0, -1) : v === 'run' || v === 'plan' ? v + v.slice(-1) : v}ing`);
    sub(new RegExp(`\\b(he|she|it) (\\w+s|has been \\w+ing)\\b([^.!?,]{0,60}) and (${BASE.join('|')})\\b`, 'gi'), (a, s, v, m, w) => (/\b(?:can|will|to|could|should|must|would|may|might)\b/i.test(m) ? a : `${s} ${v}${m} and ${sForm(w.toLowerCase())}`)); sub(/\bmany (?=(?:information|advice|experience|money|time|work|knowledge|software|feedback|help|fun|traffic|equipment)\b)/gi, () => 'a lot of ');
    sub(new RegExp(`(?<=\\b(?:yesterday|last (?:week|month|year|night)|ago)\\b[^.!?]{0,80} and )(${Object.keys(PAST).join('|')})\\b`, 'gi'), (a, v) => PAST[v.toLowerCase()]);
    sub(new RegExp(`\\b(i|we|he|she|they|it|you) (${Object.keys(PAST).join('|')})\\b(?=[^.!?]*\\b(?:yesterday|last (?:week|month|year|night|monday|friday)|\\d+ (?:days|weeks|months|years) ago)\\b)`, 'gi'), (a, s, v) => `${s} ${PAST[v.toLowerCase()]}`);
    sub(new RegExp(`(?<=\\b(?:yesterday|last (?:week|month|year|night)),? )(i|we|he|she|they|it|you) (${Object.keys(PAST).join('|')})\\b`, 'gi'), (a, s, v) => `${s} ${PAST[v.toLowerCase()]}`);
    sub(/\ba (?=(?:[aeio]\w+|u(?!ni|se|sa|ti|\b)\w+|hour|honest|SAP)\b)(?!one\b|once\b|euro)/gi, () => 'an '); sub(/\ban (?=(?:[bcdfgjklmnpqrstvwxyz]\w+|h(?!our|onest|onor|eir)\w+|uni\w+|use\w*|one|euro\w*)\b)/g, () => 'a ');
    sub(/\b(\p{L}+) \1\b/giu, (a, w) => (/^(?:that|had|bye|very|so)$/i.test(w) ? a : w));
    const before = t; t = capitals(t); if (t !== before) { const a = before.split(/\s+/), b = t.split(/\s+/); a.forEach((w, i) => { if (b[i] !== w && !ch.some(([, n]) => n.split(' ').includes(w))) ch.push([w.replace(/[.,;!?]+$/, ''), b[i].replace(/[.,;!?]+$/, '')]); }); }
    if (count(t) > 3 && !/[.!?…:"')]$/.test(t) && !/\b(?:thanks|regards|cheers|wishes|sincerely|greetings|best),?\s+\p{Lu}[\p{L}]+(?:\s\p{Lu}[\p{L}]+)?(?:\s*\n[^\n.!?]{1,60}){0,3}$/iu.test(t)) t += '.';
    const src = String(text); return { text: t, changes: ch.filter(([a, b], i) => a !== b && ch.findIndex(([c, d]) => c === a && d === b) === i).sort((x, y) => src.indexOf(x[0]) - src.indexOf(y[0])) };
  };

  /* ---------- a longer text from notes ---------- */
  // sentences that fit any topic; the facts come from the notes. we: notes of a team, it: notes about a topic
  const LONG = {
    we: { intro: f => ['Big changes rarely start with a big project.', 'Often one good idea and some patience are enough.', `That is also the story behind this post. ${f}`, 'It took a few honest conversations, and it changed more in our daily work than we had expected.', 'Here is what we did, what we noticed, and what we would pass on to other teams.'],
      parts: [['Behind this one sentence there is more work than you can see from the outside.', 'It began with a question that every team knows: what do we want to be better at a year from now?', 'The answer was not a long plan but a short list, with a clear goal, somebody who takes care of it, and a date for the first result.', 'We also wrote down the reason, because the reason is the first thing that gets lost in daily work.', 'Not everything was right the first time, and that was fine.', 'Looking back, the start was the hardest part; every step after it was easier than the one before.'],
        ['You notice this in the small things first.', 'Questions that used to need a meeting are now answered in a few minutes, and there is more time for the work that needs real thought.', 'Numbers matter, but the feeling matters too: people are more relaxed when they can rely on something.', 'Of course, an effect like this does not last by itself.', 'We look at it regularly, ask what still takes too long, and correct small things before they grow into big ones.', 'That costs us about an hour a month, and it is time well spent.'],
        ['This may be the most important point of all, because it is about people.', 'A good result is easier to repeat when others can see how it came about, and when nobody has to be afraid to ask.', 'That is why we share what went well and also what did not, in plain words and with real examples.', 'Some days this takes a little longer.', 'In return, knowledge stays with the team, even when somebody is on holiday or moves on to another task.', 'It also makes the work more fun, and that is worth a lot.'],
        ['We did not expect this at the beginning.', 'It shows that a change often has more effects than the one it was made for.', 'We now ask in every review what else has changed, and write it down in one line.', 'After a few months this list tells a better story than any presentation.', 'It also helps when somebody asks what the effort was good for.']],
      close: f => ['**In short:** ' + f, 'None of this is magic.', 'It is the result of one good decision and many small steps, and any team can do that.', 'Our advice: pick one thing, start this week, and look at the result together after a month.', 'What would your first step be?'] },
    it: { intro: f => ['Some topics seem simple until you take a closer look.', `${f}`, 'But what is behind it?', 'What does it mean in practice, and what should you keep in mind?', 'This post goes through the most important points, one at a time, and without technical terms.'],
      parts: [['This one sentence says a lot.', 'Many people first notice it in everyday life and only later ask what is behind it.', 'It helps to look at the reasons: what has changed, who benefits from it, and what it costs.', 'Often there is not one big reason but several small ones that point in the same direction.', 'Once you know them, the headlines about the topic are much easier to judge.', 'It also becomes clear why the discussion about it is sometimes so lively.'],
        ['This is the point that surprises most people.', 'It is easy to overlook, because it does not happen overnight.', 'The best way to see it is a simple comparison: how was it a few years ago, and how is it today?', 'The difference shows where things are going, even if nobody can name the exact speed.', 'If you have to decide something now, look at the direction and not only at the current state.', 'That way your decision still makes sense in a few years.'],
        ['There is another side to it as well, and it deserves the same attention.', 'No solution fits everybody, and an honest look at the limits saves trouble later.', 'Ask yourself what matters most to you: time, money, comfort or safety.', 'Talk to somebody who already has experience with it, because everyday details rarely show up in a brochure.', 'Then the limits are no reason to say no, but a good basis for a clear yes or a clear not yet.', 'Both are better than a decision that was never really made.'],
        ['This point is often forgotten.', 'It rarely stands in the first paragraph of an article, yet it can make the difference.', 'Take a moment to check how it applies to your own situation.', 'A short list with two columns, for and against, is usually enough.', 'If both columns are equally long, wait a little and look again.']],
      close: f => ['**In short:** ' + f, 'The topic will stay with us, and it is worth following.', 'Start with the point that affects you most, and look up one reliable source for it.', 'After that you can take part in the discussion with good arguments.', 'What is your experience with it?'] } };
  F.blog = (text, ins) => {
    const facts = body(text); if (!facts.length) return ''; const lim = F.limits(ins || ''); const goal = lim.words || 400;
    const kind = /\b(?:we|our|us|my|i)\b/i.test(plain(text)) ? 'we' : 'it'; const L = LONG[kind]; const n = Math.max(2, Math.min(4, lim.parts || Math.min(facts.length, 3)));
    // the notes are spread over the wanted number of sections
    const per = Array.from({ length: n }, () => []); facts.forEach((f, i) => per[Math.min(n - 1, Math.floor(i * n / Math.max(n, facts.length)))].push(end(cap(f))));
    // what the notes are about: "about X" in the instruction, the end of "Our team moved ... into X", what we did, or the subject of the first note
    const ask = (/\babout\s+(?!\d|this\b|it\b|these\b|the (?:notes|text)\b)([^.:,\n]{3,60}?)(?:\s+(?:with|using|from|in)\b|[.:,\n]|$)/i.exec((ins || '').replace(new RegExp(`\\b(?:of |in |with )?about ${NW} words\\b`, 'i'), '')) || [])[1]; const f0 = facts[0].replace(/[.!?]+$/, '');
    const goalOf = /^(?:our|we|the team|my)\b/i.test(f0) && (/\b(?:into|with|for|about|using|to|on)\s+((?:[\p{L}\p{N}-]+ ){1,5}[\p{L}\p{N}-]+)$/iu.exec(f0) || /^(?:we|i)\s+(?:have\s+)?\w+(?:ed|t|d|ew|an|ot|ade)\s+(.{6,50})$/i.exec(f0) || [])[1]; const subj = (/^((?:[\p{L}\p{N}-]+ ){1,4}?)(?:is|are|was|were|has|have|gets?|takes?|will|can|grows?|grew|makes?|needs?|costs?|helps?|changes?|changed|doubled|rose|fell)\b/iu.exec(f0) || [])[1];
    const topic = (ask || goalOf || (subj && !/^(?:we|i|it|they|this|that|he|she|you|there)\s*$/i.test(subj) ? subj : '')).replace(/^(?:the|a|an|our|its|this|my)\s+/i, '').trim();
    const title = topic ? `${cap(topic)}: ${kind === 'we' ? 'what changed for our team' : 'what you should know'}` : F.headline(facts[0], 10);
    const first = end(cap(facts[0])); const close = L.close(facts.slice(0, 4).map(f => end(tight(f, 2))).join(' '));
    const make = k => { const intro = L.intro(first).slice(0, Math.max(3, Math.round(5 * k)));
      const secs = per.map((f, i) => { const pool = L.parts[i]; const extra = pool.slice(0, Math.max(1, Math.round(pool.length * k))); const cut = Math.ceil(extra.length / 2); const head = i === 0 ? (kind === 'we' ? 'How it started' : 'What it is about') : F.headline(f[0] || pool[0], 8);
        // a heading that already says the fact is not repeated in the text below it
        const say = i && f.length && end(head) === f[0] ? f.slice(1) : f;
        return `## ${head}\n\n${say.concat(extra.slice(0, cut)).join(' ')}${extra.length > 2 ? `\n\n${extra.slice(cut).join(' ')}` : extra.slice(cut).length ? ` ${extra.slice(cut).join(' ')}` : ''}`; });
      return `# ${title}\n\n${intro.join(' ')}\n\n${secs.join('\n\n')}\n\n${close.slice(0, Math.max(1, Math.round(close.length * k))).join(' ')}`; };
    // as long as asked, as far as the sentences reach
    return [0.2, 0.35, 0.5, 0.65, 0.8, 1].map(make).reduce((b, x) => (Math.abs(count(x) - goal) < Math.abs(count(b) - goal) ? x : b));
  };

  // notes become an invitation: the first line says what, when and where
  const EVENTS = /\b(?:meeting|workshop|party|call|training|dinner|lunch|event|webinar|demo|review|trip|celebration|conference|seminar|talk|breakfast|barbecue|wedding|concert)\b/i; const invite = ss => { const days = ss.map((s, k) => (F.whenWhere(s).day ? k : -1)).filter(k => k >= 0); const i = Math.max(0, [days.find(k => EVENTS.test(ss[k])), days.find(k => !/\b(?:until|by)\b/i.test(ss[k])), days[0], 0].find(k => k !== undefined)); const w = F.whenWhere(ss[i].replace(/[.!]+$/, '')); const at = w.place ? null : /\s(?:in|at) (?:the )?(\p{Lu}[\p{L}-]+(?: \p{Lu}[\p{L}-]+)?)/u.exec(w.rest); if (at) { w.place = at[1]; w.rest = w.rest.replace(at[0], ''); } const what0 = w.rest.replace(/\s+/g, ' ').replace(/\b(?:is|takes place|will be|starts?)\b.*$/i, '').replace(/\s+([,;])/g, '$1').replace(/^(?:the|our|an?)\s+/i, '').replace(/[\s,:;–-]+$/, '').trim() || 'our next event'; const more = ss.filter((s, k) => k !== i).map(s => `- ${cap(s.trim().replace(/[.]$/, ''))}`); const tail = /[,;]\s*((?:please|kindly|bring|remember|do not|don't|there (?:is|are|will be)|we (?:will|have|offer)|lunch|food|drinks)\b.+)$/i.exec(what0); const what = tail ? what0.slice(0, tail.index).replace(/[\s,;]+$/, '') : what0; if (tail) more.unshift(`- ${cap(tail[1])}`);
    return `**Subject:** Invitation: ${cap(what)}${w.day ? `, ${w.day.charAt(0).toLowerCase() === w.day.charAt(0) || /^(?:On|At|In)\b/.test(w.day) ? w.day.replace(/^On\s+/i, '') : w.day}` : ''}\n\nHi everybody,\n\nYou are invited to our ${/^[A-Z]{2}/.test(what) ? what : what.charAt(0).toLowerCase() + what.slice(1)}.\n\n- **When:** ${[w.day.replace(/^On\s+/i, ''), w.hour].filter(Boolean).join(', ') || '[day and time]'}\n- **Where:** ${w.place ? cap(w.place.replace(/^in\s+/i, '')) : '[place]'}${more.length ? `\n\nGood to know:\n\n${more.join('\n')}` : ''}\n\nPlease tell me by [date] whether you can come, so that I can plan.\n\nSee you there,\n[Your name]`; };
  // notes become a short e-mail
  F.mailFrom = (text, ins) => {
    let ss = body(text); if (/\binvit/i.test(ins)) return invite(ss); if (ss.length === 1 && /,|;/.test(ss[0])) ss = ss[0].split(/;\s*|,\s*(?:and\s+)?/); const to = (/\bto\s+(?:my\s+|the\s+|our\s+)?(team|manager|customers?|colleagues|[A-Z][a-z]+)\b/.exec(ins) || [])[1] || 'all'; const who = /^(?:manager|customer)$/.test(to) ? `[${cap(to)}'s name]` : to;
    return `**Subject:** ${F.headline(ss[0], 9)}\n\nDear ${who},\n\nHere is a short update:\n\n${ss.map(s => `- ${cap(s.trim().replace(/[.]$/, ''))}`).join('\n')}\n\nPlease let me know if you have any questions.\n\nBest regards,\n[Your name]`;
  };

  /* ---------- facts out of a text ---------- */
  const MM = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
  const CUR = '(?:EUR|USD|GBP|INR|CHF|JPY|€|\\$|£|₹|euros?|dollars?|pounds?|rupees|francs)';
  const all = (re, t) => { const out = []; let m; while ((m = re.exec(t))) { if (!m[0]) { re.lastIndex++; continue; } if (!out.some(x => x.v === m[0].trim())) out.push({ v: m[0].trim(), at: m.index }); } return out; };
  const KNOWN_ORG = 'SAP|Microsoft|Google|Amazon|OpenAI|Anthropic|Mistral AI|Meta|Apple|Siemens|Bosch|BASF|Accenture|Deloitte|Infosys|TCS|Wipro|IBM|Oracle|Salesforce|DHL|UPS|FedEx|Lufthansa';
  const TOWN = 'Hamburg|Bremen|Munich|Berlin|Frankfurt|Cologne|Stuttgart|Walldorf|Vienna|Zurich|Bern|Paris|Lyon|Marseille|Madrid|Barcelona|Rome|Milan|London|Manchester|Dublin|Amsterdam|Brussels|Warsaw|Prague|Lisbon|Copenhagen|Stockholm|Oslo|Helsinki|New York|Boston|Chicago|Seattle|San Francisco|Los Angeles|Toronto|Sydney|Tokyo|Singapore|Dubai|Mumbai|Pune|Delhi|New Delhi|Bangalore|Bengaluru|Chennai|Hyderabad|Kolkata|Nagpur';
  const PICKS = [
    ['Dates', /\bdates?\b|\bdeadlines?\b/i, t => all(new RegExp(`\\b\\d{4}-\\d{2}-\\d{2}\\b|\\b\\d{1,2}[./]\\d{1,2}[./]\\d{2,4}\\b|\\b\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MM}(?:,? \\d{4})?(?![\\p{L}])|\\b${MM} \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?\\b`, 'giu'), t)],
    ['Amounts', /\bamounts?\b|\bprices?\b|\bcosts?\b|\bsums?\b|\bmoney\b|\bpayments?\b/i, t => all(new RegExp(`(?:${CUR}\\s?\\d[\\d.,]*\\d|\\b\\d[\\d.,]*\\d?\\s?${CUR})(?:\\s?(?:million|billion|thousand))?(?![\\p{L}])|\\b\\d[\\d.,]* (?:million|billion|thousand) ${CUR}`, 'giu'), t)],
    ['E-mail addresses', /\be-?mails?\b/i, t => all(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, t)], ['Phone numbers', /\bphones?\b|\btelephone\b/i, t => all(/\+\d[\d ()/-]{7,}\d|\b0\d{2,5}[ /-]\d[\d -]{4,}\d/g, t)],
    ['Links', /\burls?\b|\blinks?\b|\bwebsites?\b/i, t => all(/https?:\/\/[^\s)>"']+/g, t)], ['Percentages', /\bpercent\w*\b/i, t => all(/\b\d[\d.,]*\s?(?:%|percent)/gi, t)],
    ['Numbers and IDs', /\b(?:order|invoice|ticket|customer) numbers?\b|\bids?\b|\bnumbers?\b/i, t => all(/\b(?:[A-Z]{1,5}-?\d{3,}|\d{4,}(?!-\d))\b/g, t).filter(x => !/^(?:19|20)\d\d$/.test(x.v))],
    ['Companies', /\bcompan(?:y|ies)\b|\borgani[sz]ations?\b|\bfirms?\b|\bbrands?\b/i, t => all(new RegExp(`\\b[A-Z][\\w&]*(?: [A-Z][\\w&]*){0,2} (?:Inc|GmbH|AG|Ltd|LLC|Corp|SE|KG|Hospital|University|Bank)\\b\\.?|\\b(?:${KNOWN_ORG})\\b`, 'g'), t)],
    ['Places', /\bplaces?\b|\blocations?\b|\bcit(?:y|ies)\b|\bcountr(?:y|ies)\b|\btowns?\b/i, t => all(new RegExp(`\\b(?:${TOWN}|${Object.keys(F.CAPITALS).filter(c => c.length > 3).map(c => c.replace(/\b[a-z]/g, x => x.toUpperCase())).join('|')})\\b`, 'g'), t)],
    ['People', /\bnames?\b|\bpeople\b|\bpersons?\b|\bparticipants?\b/i, t => all(/\bMASKED_PERSON(?:_\d+)?\b|\b(?:(?:Dr|Mr|Mrs|Ms|Prof)\.? )?[A-Z][a-zäöüß'-]+ (?:[A-Z]\. )?[A-Z][a-zäöüß'-]+\b|\b(?:Dr|Mr|Mrs|Ms|Prof)\.? [A-Z][a-z]+\b/g, t).filter(x => !new RegExp(`\\b(?:${TOWN}|${KNOWN_ORG}|GmbH|AG|Inc|University|Hospital|${DAY}|${MM}|The|A|On|In|At|Our|We|Dear|Hello|Hi|Thank|Kind|Best|Please|New|Order|Invoice|Customer)\\b`, 'i').test(x.v))]];
  /* ---------- notes become full sentences: "robot installed on Monday, moves parcels" ---------- */
  const BEEN = '(?:installed|changed|cleaned|ordered|updated|fixed|delivered|moved|planned|approved|cancell?ed|sent|received|booked|confirmed|postponed|replaced|added|removed|repaired|signed|shipped|tested|deployed|migrated|completed|finished|closed|opened|launched|built|written|released|paid|hired|trained|checked|reached|solved|reduced|increased|stopped|blocked|lost|found|done|informed|invited|connected|created|deleted|reported|resolved|scheduled|delayed|offered|discussed|extended|refunded|returned|damaged|stolen|upgraded|published|rejected|accepted|restored|renewed|raised|lowered|doubled|halved|recorded|measured|assigned|chosen)';
  const STATE = '(?:stable|unchanged|flat|constant|low|high|up|down|good|bad|positive|negative|running|waiting|working|growing|falling|rising|pending|improving|in progress|complete|under control|on track|too (?:high|low|slow|many|few)|as (?:planned|expected)|within (?:the )?budget)';
  const DID = '(?:failed|crashed|succeeded|joined|left|arrived|started|ended|happened|complained|called|agreed|asked|came|went|rose|fell|grew|dropped|worked|passed|won|began|became|responded|answered|disappeared|froze|expired|broke|refused|resigned|retired)';
  const GOES = '(?:runs|moves|scales|starts|needs|costs|uses|has|works|supports|gives|offers|contains|includes|takes|makes|helps|reads|writes|stores|connects|sends|shows|keeps|lets|saves|brings|finds|checks|creates|manages|provides|handles|lasts|weighs|comes|goes|gets|wants|knows|speaks|lives|likes|ends|begins|leaves|joins|reports|belongs|covers|serves|trains|carries|lifts|stands|is|was|can|will|must|should|may|had)';
  const ASKED = "(?:bring|check|send|read|prepare|call|ask|use|write|update|fix|clean|order|test|plan|book|tell|inform|invite|register|confirm|reply|answer|sign|wear|keep|remember|switch|restart|install|open|close|print|save|share|add|remove|do not|don't)";
  const ONE = 'topic|team|budget|owner|contact|price|cost|goal|reason|status|deadline|place|location|duration|customer|project|version|language|level|role|title|subject|priority|agenda|speaker|host|department|manager|address|focus|next step';
  F.prose = (text, ins = '') => {
    const WHEN = `(?:(?:${DAY})s?\\b|\\d{1,2}(?:st|nd|rd|th)?\\.? ${MM}|${MM} \\d{1,2}\\b|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[./]\\d{1,2}[./]\\d{2,4})`; const SOON = '(?:tomorrow|today|tonight|next (?:week|month|year))'; const CLOCK = '\\d{1,2}(?:[:.]\\d{2})?(?:\\s?(?:am|pm|h|o\'clock))?';
    const re = (s, f = 'iu') => new RegExp(s, f); const many = x => /(?:[^s]s|\bpeople|\bchildren)$/i.test(x.trim()) || / and /.test(x); const day = x => x.replace(re(`(?<!\\b(?:on|from|until|by|since|to|before|after|of|and)\\s)(${WHEN})`), 'on $1').replace(re(`(${WHEN}|${SOON}),?\\s+(?=${CLOCK}(?:\\s|$))`), '$1 at ');
    const the = x => ((/\d|\p{Lu}/u.test(x) && !/^\p{Lu}\S*\s+(?:office|team|site|plant|store|shop|warehouse|project|factory|branch|region|market|department)$/u.test(x)) || /^(?:the|an?|our|my|all|both|some|many|no|several|few|one|two|three|four|five|six|seven|eight|nine|ten|every|each)\b|^(?:lunch|breakfast|dinner|coffee|parking|food|travel|water|access|help|support|training)$/i.test(x) ? (/^\p{Ll}[\p{L}-]*[^s\d\s] of \d/u.test(x) ? `a ${x}` : x) : `the ${x}`);
    const L = text.split(/\n+/).map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').replace(/[.;,]+$/, '').trim()).filter(Boolean); let name = '', person = false, used = false; const h = L.length && re('^(\\p{Lu}[^:,;]{1,40}):\\s+(\\S.*)$', 'u').exec(L[0]); if (h) { name = the(h[1].trim()); L[0] = h[2]; }
    const headed = !!name; const know = name && /\bdetail/i.test(ins) ? (F.termOf && F.termOf(name)) || (F.kb && F.kb(name) && { text: F.kb(name)[2] }) : null; const out = []; let ran = false; const add = (s, r) => { out.push(end(cap(s))); ran = !!r; }; if (know && know.text) { add(know.text); used = true; }
    const whole = s => (/^(?:the|we|i|it|they|he|she|you|this|that|these|there|our|my|all|an?)\s/i.test(s) || /^\p{Lu}[\p{L}\p{N}-]*\s/u.test(s)) && re(`\\b(?:is|are|was|were|has|have|had|will|can|could|must|should|may|needs?|wants?|works?|starts?|gets?|did|does|do|grew|rose|fell|went|came|got|took|made|said|began|became|started|ended|we|i)\\b`).test(s) && !re(`^\\S+\\s+${GOES}\\b.*,`).test(s);
    L.flatMap(l => (whole(l) ? [[l, 0]] : l.split(/;\s*|,\s+(?:and\s+)?/).map((x, i) => [x.trim(), i]))).filter(x => x[0]).forEach(([b, i]) => {
      let m; const verb = re(`^(${GOES})\\b(.*)$`).exec(b); const who = () => { const w = !name ? 'it' : used && !person ? 'it' : name; used = true; return w; };
      // "costs stable" says how something is, although the first word could be a verb
      if ((m = re(`^(costs|needs|reports|works|uses|starts|likes|sales|prices|numbers|orders)\\s+(${STATE})$`).exec(b))) { add(`the ${m[1]} are ${m[2]}`); return; }
      if (verb) { const s = day(b.charAt(0).toLowerCase() + b.slice(1)); if (ran && out.length) { const last = out.pop().replace(/[.]$/, ''); out.push(`${last}${/ and /.test(last) || last.split(' ').length > 9 ? `, and ${person ? 'they'.replace('they', name) : 'it'} ` : ' and '}${s}.`); ran = false; return; } add(`${who()} ${s}`, true); return; }
      if (whole(b)) { add(b); return; }
      if ((m = re(`^(.{2,40}?)\\s+(${DID})\\b(.*)$`).exec(b)) && !re(`\\b(?:${GOES}|${BEEN}|to|for|of|with|who|that)\\b`).test(m[1]) && !(/^left$/i.test(m[2]) && /(?:days?|weeks?|months?|hours?|minutes?|euros?|seats?|places?|tickets?|rooms?|%)$/i.test(m[1]))) { add(`${/^(?:one|two|three|four|five|six|seven|eight|nine|ten|the other|others|both|all|some)$/i.test(m[1]) ? m[1] : the(m[1])} ${m[2].toLowerCase()}${day(m[3])}`); if (!name && !many(m[1]) && !/^\d/.test(m[1])) { name = the(m[1]); used = true; } return; }
      if (name && !out.length && /^(?:build|create|write|run|manage|design|test|deploy|find|use|connect|store|send|read|make|plan|track|share|see|train|call|compare|search|sort|draw|edit|check|control|monitor|move|collect|learn)\s/i.test(b)) { add(`with ${name} you can ${b.charAt(0).toLowerCase()}${b.slice(1)}`); used = true; return; }
      if ((m = re(`^(.{2,40}?)\\s+(${STATE.slice(3, -1)}|out of \\w+|free|offline|online|available|full|empty|ready|late|broken|sick|ill|absent|busy|slow|overdue|missing|affected|involved|planned|scheduled|expected|needed|required|included|provided|allowed|recommended|(?:fast|slow|bett|cheap|easi|bigg|small|larg|short|long|high|low|simpl|saf|clear|quick|strong|clean|light|new|old)er)\\b(.*)$`).exec(b)) && !re(`\\b${GOES}\\b`).test(m[1]) && !/^(?:free|open|new|only|also|not|still|always|fully|partly)$/i.test(m[1])) { const w = many(m[1]) || /^\d+\s/.test(m[1]); add(`${/^\d/.test(m[1]) ? m[1] : /^(?:needed|required)$/i.test(m[2]) && !w && the(m[1]) !== m[1] ? `${/^[aeiou]/i.test(m[1]) ? 'an' : 'a'} ${m[1]}` : the(m[1])} ${/^\s+since\b/.test(m[3]) ? (w ? 'have been' : 'has been') : w ? 'are' : 'is'} ${m[2].toLowerCase()}${day(m[3])}`); if (!name && !w) { name = the(m[1]); used = true; } return; }
      if ((m = re(`^(.{2,40}?)\\s+(${BEEN})\\b(.*)$`).exec(b)) && !re(`\\b${GOES}\\b`).test(m[1])) { const w = many(m[1]); const at = re(`\\b(?:${WHEN}|${SOON}|yesterday|last \\w+|ago|\\d{4}|(?:at|before|after) \\d{1,2})\\b`).test(m[3]); add(`${the(m[1])} ${at ? (w ? 'were' : 'was') : w ? 'have been' : 'has been'} ${m[2].toLowerCase()}${day(m[3])}`); if (!name && !w) { name = the(m[1]); used = true; } return; }
      if ((m = /^(?:(\w+)\s+)?(call|order|test|plan|update|check|report|talk|chat|meeting|visit|lunch|interview)\s+(?:with|for|about|of|by|from)\s+(\S.*)$/i.exec(b)) && !/^(?:please|do|don't)$/i.test(m[1] || '')) { add(`there was ${/^(?:a|an|one|the)$/i.test(m[1] || '') ? '' : /^[aeiou]/i.test(b) ? 'an ' : 'a '}${b.charAt(0).toLowerCase()}${b.slice(1)}`); const p = /\bwith\s+((?:(?:Mr|Ms|Mrs|Dr|Prof)\.?\s+)?\p{Lu}[\p{L}'-]+(?:\s+\p{Lu}[\p{L}'-]+)?)$/u.exec(b); if (p) { name = p[1]; person = true; used = true; } return; }
      if (headed && (m = re(`^(?:in\\s+)?(${MM}(?:\\s+\\d{4})?)$`).exec(b))) { add(`${who()} is in ${m[1]}`); return; }
      if (headed && F.found('Places', b)[0] === b) { add(`it takes place in ${b}`); return; }
      if (headed && /^(?:free|online|open|closed|new|ready|optional|mandatory|easy|fast|cheap|expensive|small|big|old)\b/i.test(b) && b.split(/\s+/).length < 5) { add(`${who()} is ${b.charAt(0).toLowerCase()}${b.slice(1)}`); return; }
      if (re(`^${ASKED}\\b`).test(b)) { add(`please ${b.charAt(0).toLowerCase()}${b.slice(1)}`); return; }
      if (headed && (m = re(`^(${BEEN})\\b(.*)$`).exec(b))) { add(`${who()} ${many(name) && !/^the\b/i.test(name) ? 'were' : 'was'} ${m[1].toLowerCase()}${day(m[2]).replace(/^\s+((?:19|20)\d\d)\b/, ' in $1')}`); return; }
      if ((m = re(`^(?:from\\s+)?(${CLOCK})\\s*(?:to|until|till|-|–)\\s*(${CLOCK})$`).exec(b))) { add(`it goes from ${m[1]} to ${m[2]}`); return; }
      if ((m = re(`^(?:at\\s+)?(\\d{1,2}(?:[:.]\\d{2}|\\s?(?:am|pm|h|o'clock)))$`).exec(b))) { add(`it starts at ${m[1]}`); return; }
      if ((headed || used) && /^(?:next to|near|in|at|on|behind|opposite|close to|between|under|above|inside|outside)\s/i.test(b)) { add(`${who()} is ${b.charAt(0).toLowerCase()}${b.slice(1)}`); return; }
      if ((m = /^room\s+(\S.*)$/i.exec(b))) { add(`it takes place in room ${m[1]}`); return; }
      if ((m = re(`^(.{3,30}?)\\s+((?:on\\s+)?(?:${WHEN}|${SOON}).*)$`).exec(b)) && !/\d/.test(m[1])) { add(`${the(m[1])} ${many(m[1]) ? 'are' : 'is'} ${day(m[2])}`); return; }
      if ((m = /^new\s+(hire|colleague|employee|customer|project|version|office|member|manager|lead|supplier|partner)\s*:?\s+(\p{Lu}.*)$/iu.exec(b))) { add(`the new ${m[1].toLowerCase()} is ${m[2]}`); name = m[2]; person = !/project|version|office|customer|supplier|partner/i.test(m[1]); used = true; return; }
      if ((m = re(`^(${ONE})\\s*:?\\s+(?!of\\b|for\\b|is\\b|and\\b)(\\S.*)$`).exec(b))) { add(`the ${m[1].toLowerCase()} is ${m[2]}`); return; }
      if ((m = /^(\d[\d.,]*|one|two|three|four|five|six|seven|eight|nine|ten|several|many|some|no|few|a few)\s+(\S.*)$/i.exec(b))) { if (headed && !/\b(?:last|first|yesterday|ago|until|since)\b/i.test(b)) { add(`${who()} has ${b.charAt(0).toLowerCase()}${b.slice(1)}`); return; } add(`there ${/^(?:one|1)$/i.test(m[1]) ? 'is' : /\b(?:last|first|yesterday|ago|until|since)\b/i.test(b) ? 'were' : 'are'} ${b}`); return; }
      // a short remark without a verb belongs to the sentence before it
      if (out.length && i && b.split(/\s+/).length < 5) { const last = out.pop(); out.push(last.replace(/[.]$/, ` (${b}).`)); return; }
      b = b.replace(/^(?:Workshop|Meeting|Training|Call|Event|Party|Trip|Conference|Webinar|Demo|Visit|Course|Dinner|Lunch)\b/, w => w.toLowerCase()); const g = /^(\p{L}+)/u.exec(b); add(`there ${many(b.replace(/\s+(?:in|on|at|for|with|from|of|to)\b.*$/i, '')) ? 'are' : 'is'} ${g && !many(b.replace(/\s+(?:in|on|at|for|with|from|of|to)\b.*$/i, '')) && !/^(?:the|an?|no|some|one)$/i.test(g[1]) && !/\p{Lu}/u.test(g[1]) ? `${/^[aeiou]/i.test(b) ? 'an' : 'a'} ${b}` : b}`);
    });
    return out.length ? out.join(' ') : '';
  };
  // the values of one kind in a text, for example F.found('Places', text)
  F.found = (kind, text) => { const x = PICKS.find(([n]) => n === kind); return x ? x[2](String(text || '')).map(y => y.v) : []; };
  F.extract = (ins, text) => {
    const want = PICKS.filter(([, re]) => re.test(ins)); if (!want.length) return '';
    const got = want.map(([n, , fn]) => [n, fn(text)]);
    if (got.length === 2 && got[0][1].length > 1 && got[0][1].length === got[1][1].length) { const [a, b] = got; return `| ${a[0].replace(/s$/, '')} | ${b[0].replace(/s$/, '')} |\n|---|---|\n${a[1].map((x, i) => `| ${x.v} | ${b[1][i].v} |`).join('\n')}`; }
    const none = n => `The text has no ${n.charAt(0).toLowerCase() + n.slice(1)}.`;
    if (got.length === 1) return got[0][1].length ? got[0][1].map(x => `- ${x.v}`).join('\n') : none(got[0][0]);
    return got.map(([n, l]) => `**${n}**\n${l.length ? l.map(x => `- ${x.v}`).join('\n') : `- none`}`).join('\n\n');
  };
  const DOES = new RegExp(`^((?:[A-Z][\\p{L}'-]+)(?: [A-Z][\\p{L}'-]+)?|(?:The|Our) \\w+(?: team)?)\\s+((?:${VERB}|write|test|fix|contact|plan|organi[sz]e|collect|buy|meet|invite|translate|document|inform|set|draft|upload|print|find|present|publish|train|repair|replace|complete|clarify|define|discuss|compare|analy[sz]e|build|configure|migrate|record|report|verify|order|follow))(?:s|es)\\s+(.{3,}?)[.!]*$`, 'u');
  F.todos = text => {
    const L = body(text).map(s => { const m = /^((?:[A-Z][\p{L}'-]+)(?: [A-Z][\p{L}'-]+)?|We|I|You|The \w+(?: team)?)\s+(?:will|should|must|has to|have to|needs? to|is going to|takes? care of|to)\s+(.{4,}?)[.!]*$/u.exec(s) || /^((?:[A-Z][\p{L}'-]+)(?: [A-Z][\p{L}'-]+)?)\s*:\s*(.{4,}?)[.!]*$/u.exec(s); if (m) return `- **${m[1]}:** ${m[2].replace(/^be\b/, 'to be')}`; const d = DOES.exec(s); if (d) return `- **${d[1]}:** ${d[2]} ${d[3]}`; const need = /^(?:we|i)\s+(?:still\s+|also\s+)?need\s+(?!to\b)(.{3,}?)[.!]*$/i.exec(s); if (need) return `- Get ${need[1]}`; return new RegExp(`^(?:please\\s+)?(?:${VERB})\\s`, 'i').test(s) && !/\?$/.test(s) ? `- ${cap(s.replace(/^please\s+/i, '').replace(/[.!]+$/, ''))}` : ''; }).filter(Boolean);
    return L.length ? L.join('\n') : 'The text names no action items. A useful action item has an owner, a task and a date, for example: "Anna sends the report by Friday."';
  };
  const CALENDAR = /^(?:january|february|march|april|may|june|july|august|september|october|november|december|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)$/i;
  F.keywordsOf = (text, n, hash) => {
    // names of several words count most, then the words that come back
    const t = plain(text); const seen = {}; const put = (w, k, v, i) => { const e = seen[k] || (seen[k] = { w, n: 0, i }); e.n += v; }; const DULL = /^(?:unfortunately|until|please|everybody|everyone|everything|already|still|later|today|tomorrow|yesterday|minutes?|hours?|weeks?|months?|years?|days?|least|advance|another|somebody|something|access|available|runs?|running|gives?|makes?|takes?|moved?|gets?|asks?|says?|works?|several|various|different|easy|easily|simple|generative|without|start\w*|make\w*|give\w*|good|great|better|best|need\w*|want\w*|used?|using|should|every|each|many|much|other|first|last|next|well|still|even|again|around|between|within|below|above|part|kind|thing\w*|people|clear|small|large|hard|result|bring\w*|together|lives?|living|must|may|cost|grew|book|months?|years?|weeks?|days?|today|announc\w+|creat(?:e|es|ed)|invest(?:s|ed)|open(?:s|ed)?|clos(?:e|es|ed)|launch(?:es|ed)|increas(?:e|es|ed)|decreas(?:e|es|ed)|report(?:s|ed)|reach(?:es|ed)|grows?|offer(?:s|ed)|provid(?:e|es|ed)|includ\w+|follow\w*|expect\w*|decid\w+|million|billion|thousand|euros?|dollars?)$/i; let rest = t;
    // "generative AI hub", "AI workloads": an abbreviation with the words around it that belong to it
    (rest.match(/\b(?:generative |digital |external |internal |open )?(?<!\p{Lu}[\p{L}\p{N}]* )(?!(?:EUR|USD|INR|GBP|CHF|JPY|OK|PM|AM)\b)\p{Lu}{2,}(?: (?!(?:per|about|than|over|under|into|during|before|after|until|and|or|is|are|was|were|has|have|had|can|will|may|must|should|does|do|did|not|the|a|an|in|on|of|to|for|from|with|by|at|as|that|which|who|runs?|needs?|gives?|uses?|makes?|helps?|wants?|offers?|shows?|takes?|gets?|works?|goes|comes?|brings?|lets?|keeps?|also|only|\p{Ll}+ed)\b)\p{Ll}{3,}\b)(?! \p{Lu})/gu) || []).forEach(w => { put(w, w.toLowerCase(), 2.5, t.indexOf(w)); rest = rest.replace(w, ' '); });
    (rest.match(/\b\p{Lu}[\p{L}\p{N}]+(?: \p{Lu}[\p{L}\p{N}]+)+\b|\b\p{Lu}{2,}\b/gu) || []).forEach(x => { const w = x.replace(/^(?:In|On|At|By|The|An?|For|From|With|To|Our|We|This|These|Since|Until|After|Before|Dear|Hi|Hello|If|When|As|And|But|Two|Three)\s+/, ''); rest = rest.replace(x, ' '); if (!CALENDAR.test(w) && !/^(?:EUR|USD|INR|GBP|CHF|JPY|OK|PM|AM)$/.test(w)) put(w, w.toLowerCase(), / /.test(w) || w === x ? 3 : 1.5, t.indexOf(w)); });
    (rest.match(/[\p{L}][\p{L}\p{N}'-]{3,}/gu) || []).forEach(w => { const k = keyw(w)[0]; if (CALENDAR.test(w)) return; const name = /^\p{Lu}/u.test(w) && !/(?:^|[.!?:]\s+|\n\s*)$/.test(t.slice(0, t.indexOf(w))); if (k && !DULL.test(w)) put(name ? w : w.toLowerCase(), k, 1 + Math.min(w.length, 12) / 20, t.indexOf(w)); });
    const top = Object.values(seen).sort((a, b) => b.n - a.n).slice(0, n || 6).sort((a, b) => a.i - b.i).map(x => x.w); return hash ? top.map(w => `#${cap(w).replace(/[^\p{L}\p{N}]/gu, '')}`).join(' ') : top.map(w => `- ${w}`).join('\n');
  };

  /* ---------- which task? ---------- */
  // a short post from the facts of a text: LinkedIn, X, or a message for a channel of the team
  F.post = (text, ins) => {
    // a job advertisement: the title, some tasks and what the company offers
    const job = /^\W*(.{3,60}?\([fmdwx](?:\/[fmdwx])+\))/m.exec(text); if (job) { const part = re => { const L = text.split('\n'); const i = L.findIndex(l => /^\*\*.+\*\*\s*$/.test(l) && re.test(l)); const out = []; for (let j = i + 1; i >= 0 && /^\s*[-*•]\s/.test(L[j] || ''); j++) out.push(L[j].trim()); return out.filter(x => !/\[/.test(x)).slice(0, 3).join('\n'); }; const t = part(/task|responsib/i), o = part(/offer|benefit/i); return `**We are hiring: ${job[1]}**${t ? `\n\nWhat you will do:\n${t}` : ''}${o ? `\n\nWhat we offer:\n${o}` : ''}\n\nIs this you, or do you know somebody? Write to [e-mail address].\n\n#hiring #jobs #${cap(job[1].replace(/\s*\(.*$/, '')).replace(/[^\p{L}\p{N}]/gu, '')}`; }
    const mail = F.textRead && F.textRead(text); const said = mail && mail.m ? mail.facts.filter(x => !mail.wants.includes(x)) : []; const facts = (said.length ? said.map(x => x.replace(/^(?:unfortunately|sadly|luckily|fortunately),?\s+/i, '').replace(/[.\s]+$/, '')) : F.pointsOf(text, 0)).map(x => cap(x.replace(/\*\*/g, ''))); if (!facts.length) return ''; const tags = F.keywordsOf(text, 3, true); const last = facts[facts.length - 1];
    if (/\btweet\b|\btwitter\b/i.test(ins)) { let t = ''; for (const f of facts) { if (`${t}${f}. `.length > 200) break; t += `${f}. `; } return `${t || `${facts[0].slice(0, 200)} … `}\n\n${tags}`; }
    if (/\b(?:teams|slack)\b/i.test(ins)) return `Hi everybody, a short update:\n\n${facts.slice(0, 5).map(x => `- ${x}`).join('\n')}\n\nQuestions? Just write here.`;
    return `**${F.headline([...facts].reverse().find(x => /\d/.test(x)) || facts[0], 12)}**\n\n${facts[0]}.${facts.length > 2 ? ` What came after that:\n\n${facts.slice(1, 5).map(x => `- ${x}`).join('\n')}` : facts.length > 1 ? ` ${last}.` : ''}\n\nThank you to everybody who works on this with us. What is your experience?\n\n${tags}`;
  };
  const KINDS = [
    ['count', /\bcount\b[^.]{0,20}\b(?:words?|characters?|letters?|sentences?)\b|\bhow many (?:words|characters|letters|sentences)\b/i], ['sort', /\bsort\b|\balphabetical\w*\b/i], ['case', /\b(?:upper|lower) ?case\b|\bcapital letters\b/i], ['reverse', /\breverse\b/i],
    ['translate', /\btranslat/i],
    ['proof', /\b(?:proofread|spell[- ]?check)\b|\b(?:find|mark|show|spot|list)\b[^.]{0,30}\bmistakes?\b|\bis (?:this|the)(?: following)? (?:sentence|text|paragraph|english)\b[^.?]{0,30}\b(?:correct|right|ok)\b|\b(?:correct|fix|check|improve)\b[^.]{0,40}\b(?:grammar|spelling|typos?|mistakes?|errors?|punctuation|english)\b|\bcorrect (?:this|the following|the|my)(?: \w+)? (?:text|sentence|paragraph|message|e-?mail)\b|\bgrammar\b/i],
    ['post', /\b(?:write|turn|create|draft|convert|make|compose|generate|give me|suggest)\b[^.:]{0,60}\b(?:linkedin|facebook|instagram|twitter|social[- ]media|teams|slack)\b[^.:]{0,12}\b(?:post|message|update)s?\b|\b(?:post|message|update)\b[^.:]{0,15}\b(?:for|on|in|to)\s+(?:our\s+|the\s+|my\s+)?(?:linkedin|facebook|instagram|twitter|teams|slack)\b|\btweet\b/i],
    ['blog', /\b(?:write|expand|turn|create|draft|convert|make|compose|generate)\b[^.]{0,60}\b(?:blog(?: post| article| entry)?|article)\b/i],
    ['prose', /^\s*(?:please\s+)?(?:write|make|form|use|turn (?:this |these |it |them )?into|convert (?:this |these )?(?:in)?to)\s+(?:some\s+)?(?:(?:full|complete|whole|proper|real|normal)\s+)?sentences\s*:?\s*$|^(?=[\s\S]*\b(?:notes?|key ?words|bullets?(?: points?)?|points|fragments|facts|phrases)\b)[\s\S]*\b(?:turn|convert|make|write|combine|put|form|create|rewrite|transform|change|formulate|expand)\b[^.\n]{0,60}\b(?:paragraph|(?:full|complete|whole|proper|real) sentences?|(?<=\b(?:into|to|as) )sentences|(?:running|flowing|short|coherent|clear|continuous|readable) text|prose)\b/i],
    ['keywords', /\bkey ?words?\b|\bhash ?tags?\b|\btags\b/i], ['todo', /\baction items?\b|\bto-?dos?\b|\bto-do list\b|\bopen tasks\b/i], ['title', /\b(?:titles?|headlines?|subject lines?|headings?)\b/i],
    ['extract', /\bextract\b|\b(?:list|find|get|pull out|name|give me)\b[^.]{0,30}\b(?:dates?|amounts?|prices?|e-?mail addresses|phone numbers?|names|people|persons|companies|organi[sz]ations|cities|places|locations|order numbers?|ids|urls?|links|percentages?)\b/i],
    ['points', /\bbullets?\b|\bbullet[- ]points?\b|\b(?:key|main|important) (?:points?|facts|takeaways?|messages?)\b|\btakeaways?\b/i], ['sum', /\bsummar|\b(?:put|say|give|tell)\b[^.\n]{0,40}\b(?:facts|text|notes|this)\b[^.\n]{0,20}\bin (?:one|two|three|\d) (?:short )?sentences?\b|\btl;?dr\b|\bsum (?:it |this )?up\b|\bin a nutshell\b|\bgist\b/i],
    ['short', /\bshort(?:er|en)\b|\bcondense\b|\bconcise(?:ly)?\b|\bcut (?:it |this |that )?down\b|\bbriefer\b/i], ['simple', /\bsimplif|\bplain (?:language|english)\b|\bsimpler?\b[^.]{0,12}\b(?:words?|language|terms|english)\b|\beasier to (?:read|understand)\b/i],
    ['friendly', /\b(?:friendl\w+|casual\w*|informal\w*|warm(?:er|ly)?|relaxed)\b/i], ['polite', /\b(?:polite\w*|respectful\w*|kinder|nicer|diplomatic\w*)\b/i], ['formal', /\b(?:formal\w*|professional\w*|corporate|business(?:[- ]like)? (?:tone|style|language|english)|businesslike)\b/i],
    ['mail', /\b(?:turn|convert|make|write|draft|create|compose|put)\b[^.]{0,60}\b(?:e-?mail|mail|letter|invitation)\b/i], ['polish', /^(?!.*\bprompts?\b).*(?:\b(?:improve|polish|enhance|refine)\b[^.:]{0,30}\b(?:text|sentence|paragraph|message|e-?mail|mail|wording|writing|letter|reply|note|it|this|that)\b|\b(?:make|write|say|phrase|put)\b[^.:]{0,25}\bbetter\b|\bbetter (?:wording|version|way to say)\b)/i], ['rephrase', /\b(?:rewrite|rephrase|reword|paraphrase|other words)\b/i], ['blog', /\bexpand\b|\belaborate\b|\blonger\b|\bwrite (?:it|this|them) out\b/i]];
  const AGAIN = /^\s*(?:ok(?:ay)?[,.]?\s+|great[,.]?\s+|thanks[,.]?\s+|now\s+|and\s+|please\s+|can you\s+|could you\s+)*(?:please\s+)?(?:make|turn|rewrite|rephrase|reword|shorten|summari[sz]e|translate|proofread|simplify|expand|condense|convert|put|give|say|write|suggest)\b[^.\n]{0,40}?\b(?:(?:it|this|that)(?!\s+(?:the|we|our|i|you|your|they|their|he|she|it|its|an?|my|all|there|this|that|no|some|every\w*|week|month|year|morning|afternoon|evening|night|time|\w+day|(?:\w+\s+){1,3}(?:is|are|was|were|will|has|have|had|can|cannot|must|should|does|did|needs?))\b)|your (?:answer|text|reply)|the (?:text|answer|e-?mail|above|poem|summary))\b/i;
  // a table as lines of text, so that a post or a summary can be written about it
  const cellsOf = line => line.split('|').slice(1, -1).map(x => x.trim());
  const untabled = t => t.replace(/(?:^\|.*\|[ \t]*(?:\n|$))+/gm, block => {
    const rows = block.trim().split('\n').map(cellsOf); if (rows.length < 3 || !rows[1].every(x => /^:?-+:?$/.test(x))) return block;
    const from = /^(?:no\.?|nr\.?|#)$/i.test(rows[0][0]) ? 1 : 0;
    return `${rows.slice(2).map(r => r.slice(from).filter(Boolean)).filter(r => r.length).map(r => `- ${r.length > 1 ? `${r[0]}: ${r.slice(1).join(', ')}` : r[0]}`).join('\n')}\n`;
  });
  F.textTask = (raw, sys = '', hist = [], opt = {}) => {
    if (/\b(?:sentiment|leave request)\b|\bsummary of the leave\b|\bemployee:/i.test(raw)) return ''; let { ins, text } = F.taskParts(raw);
    const only = /\bonly\b|\bnothing else\b|\bno (?:explanations?|comments?)\b|\bwithout (?:any )?(?:explanations?|comments?)\b/i.test(`${ins}\n${sys}`);
    // "Make it shorter": the text is the answer before it. A system message can hold the task too, then the whole message is the text
    if (!text && AGAIN.test(ins)) { const last = [...(hist || [])].reverse().find(h => h.role === 'assistant' && String(h.content || '').trim()); if (last) text = (/\b(?:translate|upper|lower|count|how many|sort)/i.test(ins) ? String(last.content) : untabled(String(last.content))).replace(/^#{1,6}\s.*\n+/gm, '').replace(/^\*[^*\n]+\*\s*$/gm, '').replace(/^Hi everybody, a short update:\s*\n+/, '').replace(/\n+Questions\? Just write here\.\s*$/, '').replace(/^\s*(?:#\p{L}\S*\s*)+$/gmu, '').replace(/(?:[ \t]+#\p{L}\S*)+\s*$/u, '').trim(); }
    if (!text && !KINDS.some(([, re]) => re.test(ins)) && /\b(?:translate|proofread|summari[sz]e|rewrite|rephrase|shorten|simplify|correct)\b[^.\n]{0,60}\b(?:text|message|input|user|sentences?|everything|e-?mails?|notes?|it)\b|\b(?:turn|convert|expand)\b[^.\n]{0,40}\bnotes?\b[^.\n]{0,40}\bparagraph\b/i.test(sys) && count(raw) > 1 && !/\?\s*$/.test(raw.trim())) { text = ins; ins = sys; }
    const k = (KINDS.find(([, re]) => re.test(ins)) || [''])[0]; const lim = F.limits(ins);
    // "Summarize SAP BTP in two sentences": a topic instead of a text
    if (!text && (k === 'sum' || k === 'points') && !opt.grounded) { const about = ins.replace(/^[\s\S]*?\b(?:summari[sz]e|summary (?:of|about|on)|sum up|key points (?:of|about)|main points (?:of|about))\s+/i, '').replace(/\s+in\s+[^,.]*$/i, '').replace(/[?.!]+$/, '').replace(/^(?:the|what (?:is|are))\s+/i, ''); const e = F.termOf(about, !/\b(?:the|this|that|my|our)\s+[\w-]+\s*[?.!]*$/i.test(ins)) || (count(about) < 7 && F.kb(about) ? { text: `${F.kb(about)[2]} ${F.kb(about)[3].map(x => end(x.replace(/\*\*/g, ''))).join(' ')}` } : null);
      if (e) { const ss = sentences(e.text); return k === 'points' ? ss.slice(0, lim.points || 4).map(x => `- ${x.replace(/[.]$/, '')}`).join('\n') : lim.words ? F.sumUp(e.text, lim) : ss.slice(0, lim.sents || 3).join(' '); } }
    // "Summarize the events in this video" without a file, "Summarize the following CV" without a CV
    if (!text && (k === 'sum' || k === 'points') && count(ins) < 60 && !opt.grounded && !/\{\{/.test(ins)) { const what = /\b(video|image|picture|photo|screenshot|recording|audio|pdf|attachment|attached file|file)\b/i.exec(ins);
      if (what && !/\bfiles? (?:name|system)\b/i.test(ins)) return `I see only your text here, no ${what[1].toLowerCase().replace(/^attached /, '')}. Add it to the message and send it again; the model must be one that reads ${/image|picture|photo|screenshot/i.test(what[1]) ? 'images' : /video/i.test(what[1]) ? 'videos' : /audio|recording/i.test(what[1]) ? 'audio' : 'files'}.`;
      // a document of the company that the model has never seen
      const doc = /\b(?:our|my|the|this)\s+((?:[\w&-]+\s+){0,5}(?:policy|policies|guidelines?|handbook|manual|contract|agreement|procedures?|rules))\b/i.exec(ins); if (doc) return `I don't have ${doc[0].replace(/^(?:our|my)\b/i, 'your').replace(/^(?:The|This)\b/, x => x.toLowerCase())}, so I can't summarize it.\n\n- **Paste the text** below your instruction, or\n- **connect the document through grounding**, so that the matching parts are added to the prompt.`;
      const miss = /\b(?:summari[sz]e|summary of|bullet points? (?:about|of|from))\s+(?:the\s+|this\s+|my\s+|our\s+)?(?:(?:following|attached|text|article|e-?mail|message|paragraph|document|report|cv|resume|notes|meeting|conversation|transcript|application|review|letter|content|passage)\b)(?:\s+(\w+))?/i.exec(ins); if (miss) return 'Sure. Paste the text below your instruction, and I will work on it.'; }
    // "Summarize" alone: the text is missing
    if (!text) return k && !['translate', 'blog', 'mail', 'todo', 'title', 'extract', 'count', 'sort'].includes(k) && count(ins) < 9 && !F.kb(ins) && /^\s*(?:please\s+|can you\s+|could you\s+)?(?:summari[sz]e|tl;?dr|shorten|proofread|rewrite|rephrase|reword|paraphrase|simplify|condense|correct|improve|make)\b(?:\s+(?:this|the|it|my|following|text|a|please|more|shorter|politely|formally|below|e-?mail|message|paragraph|sentence|polite|formal|friendly|professional|grammar|into|bullet|points|in|one|\d+|words|sentences?))*\s*[:.?!]*\s*$/i.test(ins) ? 'Sure. Paste the text below your instruction, and I will work on it.' : '';
    switch (k) {
      case 'count': return `The text has **${count(text)} words**, ${sentences(text).length === 1 ? 'one sentence' : `${sentences(text).length} sentences`} and ${[...text].length} characters (with spaces).`;
      case 'sort': { const bul = /\n/.test(text); const L = text.split(bul ? /\n+/ : /,\s*/).map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').replace(/^and\s+/i, '').replace(/[.]$/, '').trim()).filter(Boolean); const num = L.every(x => /^-?\d[\d.,]*$/.test(x)); L.sort((a, b) => (num ? +a.replace(/,/g, '') - +b.replace(/,/g, '') : a.localeCompare(b))); if (/\bdescending\b|\breverse\b|\bz to a\b|\blargest first\b|\bhigh(?:est)? (?:to low|first)\b/i.test(ins)) L.reverse(); return bul ? L.map(x => `- ${x}`).join('\n') : L.join(', '); }
      case 'case': return /\blower/i.test(ins) ? text.toLowerCase() : text.toUpperCase();
      case 'reverse': return /\bwords?\b/i.test(ins) && /\s/.test(text) && /\border\b/i.test(ins) ? text.split(/\s+/).reverse().join(' ') : [...text].reverse().join('');
      case 'translate': return F.translateText ? F.translateText(ins, text) : '';
      case 'proof': { const r = F.proof(plain(text)); if (only) return r.text; for (let i = 0; i < r.changes.length; i++) { const k = r.changes.findIndex((c, j) => j !== i && c[0] === r.changes[i][1]); if (k >= 0 && r.changes[k][1] !== r.changes[i][0]) { r.changes[i] = [r.changes[i][0], r.changes[k][1]]; r.changes.splice(k, 1); i = -1; } } if (!r.changes.length) return `I found no mistakes. The text can stay as it is:\n\n${r.text}`; return `${r.text}\n\n**What I changed**\n${r.changes.slice(0, 12).map(([a, b]) => `- ${a} → ${b}`).join('\n')}`; }
      case 'blog': return F.blog(untabled(text), ins);
      case 'prose': return F.prose(untabled(text), ins);
      case 'post': return F.post(untabled(text), ins);
      case 'extract': return F.extract(ins.replace(/^[\s\S]*?\b(?:extract|list|find|get|pull out|name|give me)\b/i, ''), text);
      case 'keywords': return F.keywordsOf(text, lim.words || toN((new RegExp(`\\b${NW}\\s+(?:\\w+\\s+)?(?:key ?words?|hash ?tags?|tags)`, 'i').exec(ins) || [])[1]), /\bhash ?tags?\b/i.test(ins));
      case 'todo': return F.todos(text);
      case 'title': return F.headline(best(body(text), 1)[0] || text);
      case 'points': return F.pointsOf(text, lim.points || (lim.sents ? 0 : lim.words)).map(x => `- ${x}`).join('\n');
      // people, organizations and contacts of a text (also masked ones) keep their own lines
      case 'sum': if (!lim.words && !lim.sents && (/MASKED_|@[\w-]+\./.test(text) || /\b(?:Dr\.|Mr\.|Ms\.|Mrs\.)\s[A-Z]/.test(text))) return F.summarize(text); return F.sumUp(text, lim);
      case 'short': return lim.words ? F.sumUp(text, lim) : F.shorten(text);
      case 'simple': return F.simplify(text);
      case 'friendly': return F.friendly(text, /\bpolite/i.test(ins));
      case 'polite': return F.formal(text, true);
      case 'formal': return F.formal(text, false);
      case 'mail': return F.mailFrom(untabled(text), ins);
      case 'polish': return F.polish(plain(text));
      case 'rephrase': return F.rephrase(text);
      default: return '';
    }
  };
})();
