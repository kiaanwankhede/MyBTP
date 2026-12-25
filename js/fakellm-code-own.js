/* A new request in the middle of a chat about a program. "Write a test" means the program, "Write a test for a login page"
   does not, and "Sort the numbers 5, 3, 9" brings its own numbers. F.ownSubject(text, program) says whether the text has a
   subject of its own. Then the questions about the program (js/fakellm-code-next.js) leave it to the other rules. */
(() => {
  const F = FakeLLM;

  const LEAD = /^(?:(?:please|now|ok(?:ay)?|and|then|next|can (?:you|i|we)|could (?:you|i|we)|would you|i (?:want|need|would like|'d like) (?:you )?to|help me (?:to )?|let(?: u|')s|let me|how (?:do|can|would|could|should) (?:i|you|we)|show me how to|is there a way to|kindly)[, ]+)+/;
  // words that mean the program, whatever else stands in the text
  const POINTS = /\b(?:it|its|itself|them|they|these|those|that one|same|above|instead|too|also|again|as well|so far)\b|\bthis\b(?! (?:sentence|text|word|question|article|e-?mail|paragraph|phrase|number|list|name)s?\b)|(?:^|\b(?:do|does|like|for|with|of|from|in|change|rewrite|write|translate|convert|and) )that\b(?= ?(?:[?.!]|$|in |to |into |with |as |for ))|\blines? \d|\bversions?\b|\b(?:the|my|your|our) (?:\w+ ){0,2}(?:programs?|codes?|functions?(?! modules?)|methods?|scripts?|services?|loops?|routes?|imports?|variables?|comments?|docstrings?)\b/;
  // what comes out of the program, unless the text says of what: "the result of the last World Cup"
  const RESULTS = /\b(?:the|my|your|our) (?:\w+ )?(?:results?|outputs?|answers?|totals?|sums?)\b/, OFWHAT = /\bthe (?:\w+ ){0,2}(?:results?|outputs?|answers?|sums?|totals?|averages?|order|formats?|names?|values?|inputs?|numbers?|length|size|price|meaning)(?: \w+)? of (.+)$/;
  // things that stand in the program, when the text says "the …": "the orders", "the price"
  const THINGS = /\bthe (?:\w+ )?(?:data|values?|rows?|table|list|numbers?|names?|input|questions?|quer(?:y|ies)|prompts?|model|requests?|responses?|files?|columns?|fields?|errors?|keys?|messages?|texts?|lines?|average|user|server|app|api|page|chart|class|client|calculation|call|calls|loading|reading|writing|part|whole|connection|search|sorting|filter|condition|first|last|next|other|case|cases|rest)\b/;
  // numbers and names that the text brings along
  const DATA = /^(?:sort|order|rank|sum(?: up)?|add(?: up)?|multiply|divide|subtract|take|calculate|compute|what(?:'s| is)|find|count|reverse|convert|turn|replace|change|put)\b.*(?:\b\d+(?:[.,]\d+)? ?(?:%|percent)?(?:,| and| or| by| from| off| of| plus| minus| times| x) ?\d+|\b(?:numbers|years|days)\b.* from \d+ to \d+|\b(?:names|words|numbers|cities|countries|items|sentence|text|paragraph|phrase|in)\b[^:]{0,30}: ?\S+)/;

  // worlds of their own: [words in the text, sign that the program belongs to it]
  const CODE = [
    [/\bcap(?: (?:app|project|service|java|node))?\b|\bcds (?:file|model|entity|service)\b/, /@sap\/cds|\bcds\.|\bsrv\.|^\s*(?:entity|service) \w+/m], [/\babap\b|\brap\b|\bcds views?\b|\binternal tables?\b|\bfunction modules?\b|\bbapis?\b|\binfotypes?\b|\bwork areas?\b|\bselection screens?\b/, /\bREPORT \w|\bDATA\(|\bENDLOOP\b|\bdefine (?:root )?view\b/i],
    [/\b(?:sap)?ui5\b|\bfiori(?: elements)?\b/, /\bsap\.(?:ui|m)\b/], [/\breact\b/, /\breact\b/i], [/\bangular\b/, /@angular/], [/\bvue\b/, /\bvue\b/i], [/\bspring(?: boot)?\b/, /springframework/], [/\bdjango\b/, /django/i], [/\bsql\b/, /\b(?:SELECT|INSERT|UPDATE|CREATE TABLE)\b/i],
  ];
  const LANGS = [[/\bpython\b/, 'python'], [/\b(?:javascript|typescript|node(?:\.?js)?)\b/, 'javascript'], [/\bjava\b(?!script)/, 'java'], [/\b(?:in|to|into|with|for|from) (?:c#|\.net|go|golang|kotlin|rust|php|ruby|swift)(?= ?(?:[?.!]|$))/, 'other']];
  // places outside of every program
  const PLACES = /\b(?:sub-?accounts?|global accounts?|cockpit|entitlements?|role collections?|sap build|build (?:apps|process automation|work zone)|joule(?: studio)?|(?:ai )?launchpad|prompt registry|s\/4 ?hana|sap gui|dbeaver|postman|bruno|outlook|teams|powerpoint|integration suite|cf space|cloud connector|document ai|document information extraction|business data cloud|successfactors|ariba|concur|world cup)\b/;
  const PLATFORM = /\b(?:sap )?btp\b|\bsap ai core\b|\bai core\b|\bsap ai sdk\b/, HOSTING = /\b(?:deploy|run|host|start|publish|schedule|bring|move|production|live|sdk|models?|use)\b/;

  const MAKE = /^(?:write|create|build|make|develop|generate|design|draw|draft|prepare|show(?: me)?|give(?: me)?|set up|implement|program|code|compose|plan|invent|i need|i want)\b(?: me)?/;
  // what a program can get: "Write a test", "Create a chart", "Build a web service"
  const PART = /^(?:an? |some |the |more |one |unit |automatic |another |new |simple |small |short )*(?:unit |integration |pytest |line |bar |pie |web |rest |http |fastapi |flask |express |streamlit |docker |usage |example |jsdoc |inline )*(?:tests?|test cases?|comments?|doc ?strings?|documentation|readme|chart|graph|diagram|plot|service|api|endpoints?|routes?|function|method|class|chat(?:bot)?|dockerfile|page|ui|user interface|example|call|log(?:ger|ging)?|types?|type hints?|version|summary|table|field|column|login|requirements(?:\.txt)?|loop|error handling|input validation|checks?|variant|translation)\b/;
  const WHOLE = /\b(?:function|program|script|class|method|tool|app|application|component|agent|chat ?bot|bot|api|service|page|website|regex|pattern|query|loop|hello world)\b/;
  // words that say nothing about the subject, because every program can have them
  const VALUES = /^(?:empty|negative|missing|wrong|invalid|large|long|short|zero|first|last|second|error|exception|input|output|list|number|text|string|value|file|result|column|row|title|parameter|argument|default|case|edge|normal|bad|good|format|json|csv|pytest|unittest|jest|mocha|vitest|matplotlib|plotly|seaborn|streamlit|fastapi|flask|express|fetch|axios|requests|english|german|detail|line|step|short|simple|easy|small|beginner|test|data|header|legend|colou?r|label|memory|history|loop|while|name|mock|fake|stub|stand-in|fixture|bar|pie|axis|grid|blue|red|green|route|endpoint|percent|percentage|value|very|really|own|good|nice|clear|database|folder|mail|form|button|menu|link|picture|image|real|sample|made-up|concrete|typical|possible|function|method|class|variable|program|script|code|branch|part|timeout|comment|parameter)s?$/;
  // texts that are written for people and not for a program
  const TEXTS = /^(?:an? |some |the |two |three |four |five |ten |\d+ |short |new |friendly |formal |funny )*(?:error |success |welcome |cover |data |user |learning |project |test |interview |sql |multiple[- ]choice )?(?:messages?|e-?mails?|mails?|letters?|poems?|stor(?:y|ies)|articles?|posts?|essays?|speech(?:es)?|plans?|quiz(?:zes)?|jokes?|recipes?|slogans?|headlines?|paragraphs?|sentences?|agendas?|cvs?|resumes?|data models?|presentations?|slides|ideas?)\b/;
  const SMALL = /^(?:an?|the|and|or|for|of|with|about|to|on|from|into|in|by|as|at|that|which|who|when|if|is|are|has|have|does|do|not|no|my|our|your|some|any|each|every|one|two|three|four|five|me|i|you|we|please|using|use|per|only|than|more|less|between|new|all|sap|cloud)$/;

  const stem = w => w.replace(/(?:ies)$/, 'y').replace(/s$/, '');
  const wordsOf = t => (t.match(/[a-z][a-z'_-]*/g) || []).filter(w => !SMALL.test(w));
  // a tail such as "for a login page" is about the program when one of its words stands in the program, or fits every program
  const strange = (tail, p) => { const l = wordsOf(tail).filter(w => !VALUES.test(w)), c = p.code.toLowerCase(); return l.length > 0 && !l.some(w => w.length > 2 && c.includes(stem(w))); };
  const isWeb = p => { if (!p.rd) p.rd = F.programKit.read(p.code, p.lang); return !!p.rd && F.programKit.kindOf(p) === 'web'; };
  const langOf = q => (LANGS.find(([re]) => re.test(q)) || [])[1] || '';

  F.ownSubject = (raw, p) => {
    const q = String(raw || '').trim().toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').replace(LEAD, '').replace(/[.!? ]+$/, ''), how = /^(?:\W*\w+\W+){0,3}how (?:do|can|would|could|should) (?:i|you|we)\b/i.test(String(raw || '').trim());
    if (!q || q.length > 200 || !p || F.sendWish && F.sendWish(raw)) return false; if (DATA.test(q) && !/\b(?:it|line \d+)\b/.test(q) && !/^(?:change|replace|turn|put|convert) (?:the )?(?:\d|[\w ]+ (?:to|by|with|into): )|^(?:change|replace|set|put) (?:the|its|this) (?:list|numbers?|values?|input|data|entries|array) (?:to|with|by) \[?-?\d|\binstead of\b|^what(?:'s| is) the (?:result|output|outcome|answer) (?:for|with|if)\b/.test(q)) return true; if (POINTS.test(q)) return false; const of = OFWHAT.exec(q);
    // "log in to …" has nothing to do with a log
    if (/^log (?:in|into|on|onto|off|out)\b/.test(q)) return true;
    // what stands in quotation marks is a value: Change the question to "What is SAP BTP?"
    const bare = q.replace(/"[^"]*"|'[^']{3,}'/g, 'x'), thing = THINGS.test(q), any = /\ban? (?!(?:shorter|simpler|better|different|other|cheaper)\b)\w/.test(q) || how, as = /^(?:as|in|into|to|with|without|using|on|for|under|via|what about|(?:add|connect|bind|use|call|take|do (?:i|we|you) need)(?: to)? (?:sap )?(?:btp|ai core))\b(?! .+ (?:that|which|to) )|\b(?:rewrite|convert|translate|port|turn|change|do) (?:\w+ )?(?:in|to|into|as)\b/.test(q);
    if (as || (RESULTS.test(q) && /^(?:send|post|save|store|write|put|show|export|move|upload|copy|print|give)\b/.test(q))) return false; if (PLACES.test(bare)) return true; if (PLATFORM.test(bare) && !HOSTING.test(bare)) return true; if (of && /^(?:what|which|where|who|is|are|explain|tell me)\b/.test(q) && strange(of[1], p)) return true; if (RESULTS.test(q)) return false;
    // another language or framework than the one of the program, together with a thing that is not in it
    const l = langOf(bare), other = l && l !== (p.tag === 'java' ? 'java' : p.lang), world = CODE.some(([w, own]) => w.test(bare) && !own.test(p.code));
    if ((other || world) && (any || !thing)) return !/^(?:give|show)(?: me)? the\b/.test(q); if (l && !thing && (how ? any : /^(?:use|call|import|install)\b/.test(q))) return true;
    const sum = /\b(?:main points|key points|summary|short version|advantages|benefits|disadvantages) of (?!the\b)(.+)$/.exec(q); if (sum) return strange(sum[1], p);
    const m = MAKE.exec(q), rest = m ? q.slice(m[0].length).trim() : q;
    if (m) {
      // "a function that adds two numbers", "a class for orders": a program of its own
      if (/^(?:an? |some |one |two |the )?(?:[\w-]+ ){0,3}?(?:function|program|script|class|method|component|tool|app|application|agent|chat ?bot|bot|regex|pattern|query|game|website)s? (?:that|which|to|for|with|in|of)\b/.test(rest) && !thing) return !(/ (?:for|with|in|of) (.+)$/.test(rest) && !strange(/ (?:for|with|in|of) (.+)$/.exec(rest)[1], p) && !/ (?:that|which|to) /.test(rest));
      if (/\b(?!an? example)(?:an?|some) [\w -]{3,30} examples?$/.test(rest) || /\bexamples? (?:of|for) (.+)$/.test(rest)) { const x = /\bexamples? (?:of|for) (.+)$/.exec(rest); if (!x ? !/^an? (?:short|simple|small|usage|call|good|bad|another|new|test) example/.test(rest) : strange(x[1], p)) return true; }
      const t = / (?:for|of|with|about|on|from|that|which) (.+)$/.exec(rest); if (thing) return false; if (PART.test(rest)) return !!t && strange(t[1], p);
      if (TEXTS.test(rest)) return true; return /^(?:an? |some |two |three |\d+ )/.test(rest) && (t ? strange(t[1], p) : WHOLE.test(rest) && strange(rest, p));
    }
    // "Add a user to a subaccount", "Use Claude to write a poem", "Take the main points of RAG", "Secure a REST API"
    const to = /\b(?:to|into|in|on) (?:an?|my|our) (.+)$/.exec(q); if (/^(?:add|save|store|put|load|insert|include|upload)\b/.test(q) && to && strange(to[1], p)) return true;
    if (/^(?:use|take|try|ask|let)\b/.test(q)) { const t = / (?:to (?:write|create|build|make|draw|generate|summari[sz]e|translate|answer|find|plan) (?:an?|some|my|our)|for (?:an?|my|our|company|private)|in an?) (.+)$/.exec(q); if (t && !thing && strange(t[1], p)) return true; }
    if (/^(?:protect|secure|encrypt|test|call|run|start|deploy|export|import|download|open|delete)\b.* ?\ban? /.test(q) && !thing && strange(q.replace(/^\w+ /, ''), p) && !(/^(?:protect|secure)\b/.test(q) && isWeb(p))) return true;
    // "Store vectors in SAP HANA", "Export a table from SAP HANA"
    const what = /^(?:save|store|put|load|insert|upload|write|export|import|copy|move|read)\b (?!the\b)(.+?) (in|into|to|from)\b (?:the |an? )?(?:sap )?(?:hana|database|db)\b/.exec(q); return !!what && !thing && (what[2] === 'from' ? !/hana|dbapi|sqlite|connect\(/i.test(p.code) : strange(what[1], p));
  };

  // the newest code of the chat, pasted or written by the chat itself
  const newest = l => {
    for (let i = l.length - 1; i >= 0; i--) {
      const all = [...String((l[i] && l[i].content) || '').matchAll(/```([\w-]*)[^\n]*\n([\s\S]*?)```/g)].filter(b => !/^(?:text|bash|sh|json|output)$/i.test(b[1])); if (!all.length) continue;
      const b = all.sort((x, y) => y[2].length - x[2].length)[0], tag = b[1].toLowerCase(), lang = /^py/.test(tag) ? 'python' : /^(?:js|jsx|ts|tsx|javascript|typescript|node)$/.test(tag) ? 'javascript' : tag || F.codeKind(b[2]); return { tag: tag || lang, lang, code: b[2] };
    } return null;
  };
  // texts of one line that have a subject of their own go to the other rules
  const isOwn = (raw, l, written) => { const s = String(raw || ''); if (!l || !l.length || s.length > 400 || /```|\n/.test(s.trim())) return false; const p = (!written && F.programKit.last(l)) || newest(l); return !!p && F.ownSubject(s, p); };
  // what the writer of SAP's SDK can add to its programs, also when it is said with a purpose: "Use RAG for company documents"
  const PARTS = /\b(?:rag|grounding|masking|mask|filter(?:s|ing)?|stream(?:ing)?|json|tools?|function calling|memory|history|retr(?:y|ies)|embeddings?|batch|caching|cache|reasoning|images?|pdfs?|agents?)\b/i;
  const ask = F.codeAsk; F.codeAsk = (raw, msgs) => (isOwn(raw, msgs) ? '' : ask(raw, msgs));
  const next = F.programNext; F.programNext = (raw, hist) => (isOwn(raw, hist) ? '' : next(raw, hist));
  const sdk = F.sdkNext; F.sdkNext = (raw, hist, at) => (!PARTS.test(String(raw || '')) && isOwn(raw, hist, true) ? '' : sdk(raw, hist, at));
  const follow = F.followCode; F.followCode = (p, a, chat, alone, msgs) => { const b = newest([{ content: a }]); return b && F.ownSubject(p, b) ? '' : follow(p, a, chat, alone, msgs); };
})();
