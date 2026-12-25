/* A wish and the program in one message: "Add error handling to this code: …", "Change this script so that it
   asks for the name". The wish is put into the short words of a chat ("Add error handling to it", "Ask for the name")
   and then goes the same way as a wish about a program that stands earlier in the chat (F.programNext). */
(() => {
  const F = FakeLLM;

  /* ---------- the short words of a wish ---------- */
  const KIND = 'codes?|programs?|scripts?|functions?|snippets?|files?|class(?:es)?|methods?|apps?|applications?|services?|handlers?|examples?|samples?|notebooks?|modules?|controllers?|components?|implementation';
  const LOOKS = 'following|whole|complete|entire|small|short|simple|existing|given|attached|old|new|little|own|python ?3?|py|java ?script|js|node(?:\\.?js)?|type ?script|ts|java|cap|sap|btp|ui5|sapui5|express|flask|fastapi|pandas|langchain|langgraph|streamlit|spring(?: boot)?|openai|ai|llm|rag|mcp|[\\w-]+\\.(?:py|js|ts|java)|(?:piece|block|bit|lines?) of';
  // "this code", "the following Python function", "my script below"; a name behind it stays: "the function get_total"
  const THING = new RegExp(`\\b(?:this|the|these|those|my|our|that|following)(?: (?:${LOOKS}))* (?:${KIND})\\b(?! (?:\`?\\w+_\\w+|\`\\w+\`))(?: (?:below|above|here|of mine|(?:(?:that|which) )?(?:i|we) (?:wrote|have|made)))?`, 'gi');
  const HELLO = /^(?:(?:hi|hello|hey|good (?:morning|afternoon|evening))(?: (?:there|claude|joule))?\b[\s,.!]*|(?:here(?: is|'s)|this is|below is|i (?:have|wrote|made|got|found)|i've (?:written|got)|look at|see|given|consider|take a look at) it\b(?: (?:in|with) \w+)?[\s,.:;!]*(?:and (?=\w)|now )?|(?:i need you to|i(?:'d| would) like you to|i want you to|help me(?: to)?|your task is to|you should|please|kindly|now|also|can you|could you|would you|will you)\b[\s,:]*(?=\S))+/i;
  const VERB = /^(?:also |then |only |automatically )?(?:add|answer|append|ask|be|cache|calculate|call|catch|check|compute|continue|convert|count|display|do|filter|format|get|give|go|group|handle|have|ignore|include|keep|limit|load|log|loop|make|only|output|print|put|read|remember|remove|repeat|retry|return|reuse|round|run|save|send|set|show|skip|sort|start|stop|store|stream|support|take|test|treat|try|use|validate|wait|work|write)\b/i;
  const BASE = { has: 'have', does: 'do', goes: 'go', is: 'be', caches: 'cache', written: 'write', shown: 'show', logged: 'log', read: 'read', put: 'put', sent: 'send', saved: 'save', stored: 'store', cached: 'cache', validated: 'validate', calculated: 'calculate', used: 'use', limited: 'limit' };
  const base = v => { const w = v.toLowerCase(); return BASE[w] || (/ies$/.test(w) ? `${w.slice(0, -3)}y` : /(?:sh|ch|ss|x)es$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : /[^e]ed$/.test(w) ? w.slice(0, -2) : w); };
  const CHANGE = /^(?:change|modify|update|rewrite|extend|adapt|adjust|edit|improve|enhance|refactor|fix|make|expand|alter) it\b,? /i;
  // "so that it saves the result" → "save the result", "so that the answer is streamed" → "stream the answer"
  const goal = s => {
    let m = /^(?:so that|such that|so|in such a way that|in a way that|that) (?:it|the (?:user|output|result)) (?:(?:can|should|will|also|always|automatically|now) )*(\w+)\b(.*)$/i.exec(s); if (m && VERB.test(base(m[1]))) return `${/\balso\b/i.test(s.slice(0, 40)) ? 'also ' : ''}${base(m[1])}${m[2]}`;
    m = /^(?:so that|such that|so|in a way that) (only .+?|the .+?|its .+?|every .+?|each .+?) (?:is|are|gets?|will be) (?:also )?(\w+)( .*)?$/i.exec(s); if (m && VERB.test(base(m[2]))) return `${base(m[2])} ${m[1]}${m[3] || ''}`;
    m = /^(?:so that|such that|so) (`?\w+`?) is (\S+)$/i.exec(s); if (m) return `set ${m[1]} to ${m[2]}`;
    m = /^(?:in order )?to (.+)$/i.exec(s); if (m && VERB.test(m[1])) return m[1]; m = /^(?:and|by) (add|us|print|ask|sav|writ|sort|mak|put|check|handl|stream|return|show)ing (.+)$/i.exec(s); return m ? `${{ us: 'use', sav: 'save', writ: 'write', mak: 'make', handl: 'handle' }[m[1].toLowerCase()] || m[1]} ${m[2]}` : '';
  };
  const TESTS = /\b(?:(?:unit|automated|automatic|integration) )*test(?: ?cases?|s)?\b/i;
  F.plainWish = raw => {
    let s = String(raw || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().replace(THING, 'it').replace(/\bthe following\b(?= ?[:.]|$)/i, 'it').replace(HELLO, '').replace(/[\s,]*(?:please|thanks?(?: you)?|for me|(?:it is|it stands|see) below)?[\s.:;,!]*$/i, '').trim(); if (!s) return '';
    const w = /^(?:i (?:want|would like|need) (?:it )?to|it (?:should|must|needs to|has to)(?: also)?|make it|let it|have it) (.+)$/i.exec(s); if (w && VERB.test(w[1]) && !/^(?:be|return|print|show|give|work|do|output|display)\b/i.test(w[1])) s = w[1];
    const c = CHANGE.exec(s); if (c) { const g = goal(s.slice(c[0].length)); if (g) s = g; }
    if (TESTS.test(s)) s = s.replace(/\s*\b(?:using|with|in) (?:the )?(?:pytest|unittest|jest|vitest|mocha|junit(?: 5)?|node:test)(?: framework| library| module)?\b/i, '').replace(/^(?:create|generate|produce|provide|give me|show me|develop|design|implement|prepare|suggest)\b/i, 'write').replace(/^(write )(?:some |a few |good |meaningful |the |more |\d+ |complete |comprehensive )+(?=(?:unit |automated )*test)/i, '$1').replace(/\btest ?cases?\b/i, 'tests');
    return s.replace(/^(?:create|generate|produce|provide|insert|introduce|implement|include)(?= (?:the |some |proper |good |better |a |an )*(?:docstrings?|comments?|type|error|exception|log|input|retry|timeout|doc))/i, 'add').replace(/\s+(?:to|for|in|into|of|on|with) it$/i, x => (/\bwith it$/i.test(x) ? x : ` ${x.trim()}`));
  };

  /* ---------- the first message ---------- */
  // an explanation, a review and a search for mistakes have their own answers
  const OTHER = /^(?:explain|describe|summari[sz]e|debug|walk|go through|tell me what|what (?:does|do) (?:it|this|that)(?: \w+)?$|what(?: is|'s) (?:it|this|that|wrong)|what (?:is|are) (?:the )?(?:mistakes?|bugs?|errors?|problems?)|find|spot|look for|(?:is|are) (?:it|there|this)\b.*\b(?:correct|right|bugs?|mistakes?|errors?|wrong|valid|working)|why (?:does|do|is|doesn't)|(?:can|could) (?:you|it) (?:explain|describe))\b/i;
  F.codeWish = raw => {
    const s = String(raw || ''); if ((s.match(/```/g) || []).length > 2) return ''; const c = F.splitCode(s); if (!c || !c.code || !c.ins || c.code.length < 24) return ''; const ins = c.ins.trim(); if (ins.length > 260 || /\n\s*\n/.test(ins)) return '';
    const q = F.plainWish(ins); if (!q || q.length > 200 || (OTHER.test(q) && !F.wrongAsk.is(q) && !/\bwith (?:inline )?comments\b/i.test(q))) return ''; return F.programNext(q, [{ role: 'user', content: s }, { role: 'assistant', content: '' }]);
  };
})();
