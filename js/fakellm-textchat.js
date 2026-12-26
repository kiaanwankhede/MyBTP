/* The practice chat: which text a chat is about, and short wishes for it.
   First "Summarize this text: …", a pasted mail, "Write a mail …" or "What is SAP AI Core?", and then "To one sentence", "Half as long",
   "Past tense, please", "As a letter", "For my boss", "Is it too long?", "Use version 2".
   The chat has to know which text is meant: the one that the person gave, its newest version, or a text that it wrote itself.
   A short wish is written out in full ("Rewrite this text in the active voice"), and the files for texts do the work. */
(() => {
  const F = FakeLLM, K = F.textKit, W = F.wordingKit, Q = F.textAskKit, { cap, count, low, bare, dot, uniq, and, list, wish, IT, same } = W;
  const content = m => String((m && (m.content || m.text)) || ''), onText = F.onText;

  /* ---------- the text inside of an answer ---------- */
  // our own words around a text: in front of it, with a colon at the end, and below it
  const BEFORE = /^(?:It is (?:short|direct)|The text (?:is|asks|has|stands)|I (?:find|found|left) |It sounds natural|Every sentence is|This is nearly|Here (?:is|are|comes)|The (?:mail|text) asks for|What has to be done|In (?:very )?simple words|\d+ words are |Your text|With all its details|There (?:is|are) no|Nothing changes)[^\n]{0,240}:\s*\n+/;
  // sentences about the text: "A poem has no deadline", "It is an e-mail already". They are never a new version of it
  const ABOUTIT = /^(?:The (?:text|mail) has (?:an?|only|no|one|its)\b|A short mail like|It is an? (?:e-mail|mail|letter|question|poem|story)\b[^\n]{0,60}\balready\b|Notes are short on purpose|An? (?:invitation|complaint|request|poem|story|reply|guide|explanation|product text) (?:that|speaks|needs|comes|tells|asks|has|is|lives|may|can|cannot|does|stands|works)\b)/;
  const BELOW = /\n\n(?:\*\*(?:What I changed|What is different|\d+ words? less)\*\*|I (?:added only|added the|ordered them|can make it|do not know|left out|marked|chose|took)|\*\*What makes it stronger\*\*|What (?:makes it even|should be better|brings the most|bothers you)|More versions would|The facts (?:are|stand) the same|In a program you|A computer program is|Numbers convince|The text (?:names|does not|says)|"[^"\n]{2,40}" does not fit|How did it end\?|Maria and Ben are made up|A complaint works better|The example is|This is a message for|If you cannot come|Give me the|\*The facts|A rule of thumb|If it has to be shorter|Experts can|Do you want|For more I need|The places in brackets|The (?:people|names)(?: in the \w+)? and the ending|The promise in this reply|Do not write your|The first letters|That is only one way|Careful: without step)[\s\S]*$/;
  const HEAD = /^(?:\*\*Subject:\*\*[^\n]*|\*\*[^*\n]{3,90}(?<!:)\*\*|# [^\n]+)\n+/;
  const bareText = answer => {
    let a = String(answer || '').trim(), head = ''; if (!a || a.length > 9000 || /```|^\s*\|/m.test(a)) return null;
    // the title stands in front of our own first words or behind them
    const title = () => { const h = head ? null : HEAD.exec(a); if (h) { head = h[0]; a = a.slice(head.length); } }; title(); a = a.replace(BEFORE, ''); title(); a = a.split(BELOW)[0].trim();
    const l = a.split('\n').filter(x => x.trim()); if (l.length && l.every(x => /^>/.test(x))) a = a.replace(/^> ?/gm, ''); return a ? { head: head ? `${head.trim()}\n\n` : '', body: a } : null;
  };
  F.bareText = bareText;
  // a text without its headings, lists and closing remarks: one sentence behind the other
  const plain = body => {
    const l = []; let sample = false;
    String(body).replace(/\n#{1,4} (?:What to take away|In short|Conclusion|Sources|More)[\s\S]*$/i, '').split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(x => {
      if (/^#{1,4} (?:An? |The )?examples?$/i.test(x)) sample = true; if (/^(?:#{1,4} |\||---)/.test(x) || /^\*\*[^*]+\*\*:?$/.test(x)) return;
      const t = dot(bare(x.replace(/^(?:[-*•]|\d+[.)])\s+(?:\[[ x]\]\s+)?/, '').replace(/\*\*/g, '').replace(/`/g, ''))); l.push(sample && !/^for example\b/i.test(t) ? `For example, ${low(t)}` : t); sample = false;
    });
    return uniq(l).join(' ');
  };

  /* ---------- the state of a chat about a text ---------- */
  // kind: given (pasted), made (written on request), told (an explanation). full: the newest text with all facts, body: what the person sees now
  // a pasted mail brings lines such as "Subject: …" and "From: …" along: the subject becomes the title, the others are no part of the text
  const HEADERS = /^\s*((?:\*{0,2}(?:subject|from|to|date|cc|sent)\*{0,2}\s*:[^\n]*\n+)+)([\s\S]+)$/i;
  const headed = text => { const m = HEADERS.exec(text); if (!m || count(m[2]) < 6) return null; const s = /subject\*{0,2}\s*:[*\s]*([^\n]+)/i.exec(m[1]); return { head: s ? `**Subject:** ${s[1].trim()}\n\n` : '', body: m[2].trim() }; };
  const start = (kind, text, at, head = '') => { const h = kind === 'given' ? headed(text) : null, t = h ? h.body : text; return { kind, src: text, full: t, body: t, head: h ? h.head : head, at, on: true, less: false, form: '', all: [t], choices: [], title: '' }; };
  const DRAFT = /^(?:dear|hi|hello|good (?:morning|afternoon|evening))\b[^\n]{0,60},?\s*\n/i, SIGNED = /\n\s*(?:best|kind|warm)? ?(?:regards|wishes|cheers|thanks|sincerely)\b[^\n]*(?:\n|$)|\[Your name\]/i;
  const MADE = /^\s*(?:(?:please|now|ok|okay|and|then|can you|could you|would you|i need|i want)[\s,]+)*(?:(?:write|draft|create|compose|generate|make|give me|tell me|invent|suggest|prepare|i need|i want)\b|an? |some |short )/i;
  const TEXTS = /\b(?:e-?mails?|mails?|letters?|messages?|posts?|tweets?|articles?|blog|essay|stor(?:y|ies)|poem|descriptions?|announcement|invitation|speech|texts?|paragraph|reports?|summary|advert(?:isement)?|job (?:ad|posting)|press release|introduction|bio(?:graphy)?|reviews?|memo|notices?|notes?|apology|reply|welcome|reminder|complaint|toast|newsletter)\b/i;
  const TOLD = /^\s*(?:(?:please|and|ok|so|now|can you|could you)[\s,]+)*(?:what(?:['’]s| is| are| does)|who (?:is|was)|explain|describe|tell me (?:about|more|something)|define|give me an overview|why|how (?:does|do|is|are|can|should|to)|show me how|when (?:do|should))\b/i;
  // a wish or a question together with a text: "Shorten this text: …", "… Who does what?"
  const brought = (u, a) => {
    if (count(u) < 6) return null; if (headed(u) && !W.CODEY.test(u)) return { text: u, wish: null }; for (const [ins, t] of F.halves(u)) if (count(t) > 3 && !W.CODEY.test(t) && !/^\s*\||\n\s*\|/.test(t)) { const w = wishOf(ins); if (w) return { text: t, wish: w }; }
    const p = F.taskParts(u); if (p.text && p.ins.length < 200 && count(p.text) > 3 && F.textKind(p.ins) && !W.CODEY.test(p.text)) { const kind = F.textKind(p.ins); return { text: p.text, wish: wishOf(p.ins) || { name: kind, gives: /^(?:sum|short|points)$/.test(kind) ? 'less' : /^(?:mail|post|blog)$/.test(kind) ? 'form' : /^(?:count|keywords|todo|title|extract|translate|sort)$/.test(kind) ? 'facts' : 'text' } }; }
    if (F.textOwnKind(u)) return { text: u, wish: null }; const on = onText([{ role: 'user', content: u }, { role: 'assistant', content: a }]); return on && !W.CODEY.test(on.text) ? { text: on.text, wish: null } : null;
  };
  const made = (u, a, i) => {
    if (!MADE.test(u) || !TEXTS.test(u) || TOLD.test(u) || u.length > 600) return null; const b = bareText(a); if (!b || F.weakAnswer(a) || W.CODEY.test(b.body) || count(b.body) < 8 || (/^\s*(?:[-*•]|\d+[.)])\s/.test(b.body) && !b.head)) return null;
    const st = start('made', b.body, i, b.head); st.mail = DRAFT.test(`${b.body}\n`) || SIGNED.test(b.body); st.name = /\bpoem\b/i.test(u) ? 'poem' : /\bstory\b/i.test(u) ? 'story' : /^# /.test(b.head) ? 'article' : /\b(?:product (?:description|text)|advert(?:isement)?|sales text)\b/i.test(u) ? 'product' : ''; st.ask = u; st.own = true; if (!st.mail && !/^(?:poem|story)$/.test(st.name)) st.full = plain(b.body); return st;
  };
  const told = (u, a, i) => {
    if (!TOLD.test(u) || u.length > 200 || F.weakAnswer(a)) return null; const m = /^#{1,3} ([^\n]{2,80})\n+/.exec(a); const t = a.slice(m ? m[0].length : 0).replace(/```[\s\S]*?```/g, '').trim(); if (/^\s*\|/m.test(t)) return null; const text = plain(t); if (count(text) < 8) return null;
    const st = start('told', text, i); st.title = m ? m[1].replace(/\*\*/g, '').trim() : ((F.topicOf && F.topicOf(u)) || '').trim(); st.last = a; st.ask = u; return st;
  };
  const stems = s => new Set((String(s).toLowerCase().match(/[\p{L}\d]{4,}/gu) || []).map(w => w.slice(0, 5))), shared = (a, b) => { const x = stems(a), y = stems(b); let n = 0; x.forEach(w => { if (y.has(w)) n++; }); return n / Math.max(1, x.size); };
  const CHOICE = /^\*\*Version (\d+), ([^*\n]+):\*\*\n+/gm;
  const choicesIn = a => { const l = [...String(a).matchAll(CHOICE)]; return l.map((m, i) => ({ name: m[2], text: String(a).slice(m.index + m[0].length, l[i + 1] ? l[i + 1].index : undefined).split(BELOW)[0].trim() })); };
  // what the answer to a wish changes: a new version, a shorter one, another form, or nothing
  const absorb = (st, w, a) => {
    if (!w || !a || F.weakAnswer(a)) return st; const c = choicesIn(a); if (c.length > 1) { st.choices = c; return st; } const b = bareText(a); if (w.name === 'reply' && b && DRAFT.test(`${b.body}\n`)) { const r = start('made', b.body, st.at, b.head); return Object.assign(r, { mail: true, name: 'reply', origin: st.origin || st }); }
    if (w.gives === 'facts') return st; if (!b || count(b.body) < 3 || /^(?:Yes|No|Nothing|\*\*(?:Yes|No)|I see no|There (?:is|are) no|A longer text needs)\b/.test(b.body) || ABOUTIT.test(b.body)) return st;
    if (/^(?:text|less|more|pick)$/.test(w.gives) && !(shared(b.body, `${st.full} ${st.src}`) > 0.25)) return st; const small = count(b.body) < 0.75 * count(st.full);
    if (w.gives === 'form') { st.form = w.name; st.body = b.body; st.head = b.head; } else {
      if (b.head) st.head = b.head; st.body = b.body; if (w.gives === 'less' || (w.gives === 'pick' && small)) st.less = st.less || small; else if (!st.less || !small) { st.full = b.body; st.less = false; } else if (w.words) { const f = bareText(w.words(st.full)); if (f && count(f.body) > 0.7 * count(st.full)) st.full = f.body; }
    }
    if (!same(b.body, st.all[st.all.length - 1])) { st.all.push(b.body); if (w.gives === 'text') st.own = false; } return st;
  };
  const stateOf = msgs => {
    let st = null; for (let i = 0; i < msgs.length; i++) {
      if (msgs[i].role !== 'user') continue; const u = content(msgs[i]), a = msgs[i + 1] && msgs[i + 1].role === 'assistant' ? content(msgs[i + 1]) : ''; const own = brought(u, a); if (own) { st = absorb(start('given', own.text, i), own.wish, a); continue; }
      const w = st && wishOf(u); if (w) { if (st.on || w.names) { st = absorb(st, w, a); st.on = true; } continue; } if (F.isRemark && F.isRemark(u)) continue; const next = made(u, a, i) || told(u, a, i); if (next) { st = next; continue; } if (st && !F.weakAnswer(a) && !(shared(a, st.src) > 0.5)) st.on = false;
    } return st;
  };
  F.textState = stateOf;

  /* ---------- what the wishes do ---------- */
  // the wish in full and the text, as if somebody had sent both in one message
  const ask = (ins, t) => { const a = F.reply(`${ins}:\n\n${t}`, { history: [], follow: true }).text || ''; return F.weakAnswer(a) || /^I (?:see no text|have read the text)/.test(a) ? '' : a; };
  const read = (t, ins = '') => { const x = F.textRead(t, ins); if (!x.facts.length) x.facts = F.sentencesOf(t); return x; };
  // The title stays above the text, and a remark of ours above the title. A remark that stands alone needs no title
  const REMARK = /^(?:It|I|There|The (?:text|sentences|mail|words)|Nothing|What|Say|If|For|A longer)\b/, OWNTALK = new RegExp(`${ABOUTIT.source}|^This is `), pure = (a, t) => OWNTALK.test(a) || (REMARK.test(a) && shared(a, t) < 0.34);
  const framed = (st, a) => { if (!a || !st.head || HEAD.test(a) || pure(a, st.body)) return a; const r = BEFORE.exec(a); return r ? `${r[0].trim()}\n\n${st.head}${a.slice(r[0].length)}` : st.head + a; };
  // a text with headings or a list keeps them: an addition stands in front of it or behind it, everything else is changed line by line
  const LINED = /^(?:#{1,4} |[-*•] |\d+[.)] )/m;
  const strong = (t, r) => { const l = /\*\*/.test(r) ? [] : [...t.matchAll(/\*\*([^*\n]+)\*\*/g)].map(m => m[1]); return l.reduce((s, b, i) => { if (s.includes(b)) return s.replace(b, () => `**${b}**`); const at = i ? -1 : s.indexOf(':'); return /:$/.test(b) && at > 0 ? `**${s.slice(0, at + 1)}**${s.slice(at + 1)}` : s; }, r); };
  const LABELED = /^(\*\*[^*\n]+:\*\*|\*\*[^*\n]+\*\*:)\s+(.+)$/;
  const change = (st, fn) => {
    const b = st.body; if (!LINED.test(b)) return framed(st, fn(b));
    // in a mail with a list only the part between the greeting and the closing changes
    const m0 = F.textRead(b, '').m, src = m0 && b.includes(m0.body) ? m0.body : b, from = b.indexOf(src), around = t => b.slice(0, from) + t + b.slice(from + src.length);
    const p = plain(src), all = fn(p) || '', i = all.indexOf(p);
    if (i >= 0 && all !== p) { const front = all.slice(0, i).replace(/> $/, ''), end = all.slice(i + p.length), cut = end.search(BELOW), more = cut < 0 ? end : end.slice(0, cut), ours = !front || BEFORE.test(front); return framed(st, (ours ? front : '') + around((ours ? '' : front) + src + more) + (cut < 0 ? '' : end.slice(cut))); }
    let any = false; const out = src.split('\n').map(line => {
      if (!line.trim() || /^\s*(?:#|\||\*\*[^*]+\*\*:?\s*$)/.test(line)) return line; const m = /^(\s*(?:[-*•]|\d+[.)])\s+(?:\[[ x]\]\s+)?)(.+)$/.exec(line), t0 = m ? m[2] : line, lab = LABELED.exec(t0), t = lab ? lab[2] : t0;
      // "When: Friday, [time]" is no sentence, so there is nothing to change
      if (lab && !W.finite(W.words(t))) return line; const a = fn(t), r = a && !pure(a, t) && bareText(a); if (!r || same(r.body, t) || /\n/.test(r.body)) return line; any = true; return (m ? m[1] : '') + (lab ? `${lab[1]} ` : '') + strong(t, m && !/[.!?]$/.test(t) ? bare(r.body) : r.body);
    });
    return any ? st.head + around(out.join('\n')) : pure(all, p) ? all : `Nothing changes:\n\n${st.head}${b}`;
  };
  // what the forms cannot read out of the text itself: its title, or the thing that it explains
  const info = st => { const m = /^(?:# |\*\*(?!Subject:))([^*\n]+)/.exec(st.head); return { title: m && st.kind !== 'told' ? m[1].trim() : '', topic: st.kind === 'told' ? about(st) : '', explains: st.kind === 'told' || st.name === 'article' }; };
  const mailLike = t => !!F.textRead(t, '').m;
  // an article has parts of its own: a second example stands below the first one, other additions around the whole text
  const parts = (st, name, make) => {
    const p = plain(st.body), all = make(p) || '', i = all.indexOf(p); if (i < 0) return framed(st, all); const m = name === 'example' && /\bFor example, ([^\n]+?)\s*(?:\n\n([\s\S]+))?$/.exec(all.slice(i + p.length)); if (!m) return framed(st, all.slice(0, i) + st.body + all.slice(i + p.length));
    const at = /\n## (?:An |The )?examples?\n[\s\S]*?(?=\n+## |$)/i.exec(st.body), rest = m[2] ? `\n\n${m[2]}` : ''; if (at) { const e = at.index + at[0].length; return `${st.head}${st.body.slice(0, e).trimEnd()}\n\nA second one: ${m[1]}${st.body.slice(e)}${rest}`; }
    const e = st.body.search(/\n+## (?:What to take away|Conclusion|Summary)/i), sample = `\n\n## An example\n\n${cap(m[1])}`; return `${st.head}${e < 0 ? st.body + sample : st.body.slice(0, e) + sample + st.body.slice(e)}${rest}`;
  };
  // the text that gets shorter: a mail or a letter keeps its frame, everything else starts from all facts
  const inWords = (t, n) => ask(`Summarize this text in ${n} words`, t);
  const tiny = t => `It is as short as it can be without losing its message:\n\n${t}`;
  const words = (st, n) => { const own = st.name === 'story' && n > 19 && retold(st, `$1 in ${n} words`); if (own) return st.head + own; const have = count(st.full); if (n < have) return inWords(st.full, n); const lack = n - have; return lack <= Math.max(3, n * 0.15) ? `The text has ${have} words, so it fits already:\n\n${st.full}` : `The text has only ${have} words. ${F.longer(st.full)}`; };
  const poemPart = t => t.split(/\n\s*\n/)[0].trim();
  // a poem or a story of our own in another length: the request once more, with a number of verses or sentences
  const retold = (st, size) => {
    if (!st.own || st.form || !/^(?:poem|story)$/.test(st.name || '')) return ''; const q = st.ask.replace(/\b(?:(?:very )?(?:short|long|longer|brief|little) )*(poem|story)\b(?: (?:in|with|of) (?:\d+|\p{L}+) (?:lines?|verses?|sentences?|words?))?/iu, size), b = q !== st.ask && bareText(F.verse(q)); return b ? b.body : '';
  };
  // a message that has no spare words gets shorter only by whole sentences
  const fewer = t => { const l = F.sentencesOf(t).filter(s => count(s) > 2 && !/^(?:thanks?|thank you|many thanks)\b/i.test(s)); const a = l.length > 2 ? F.sumUp(l.join(' '), { sents: Math.ceil(l.length / 2) }) : ''; return count(a) < 0.85 * count(t) ? a : ''; };
  const shorter = (st, part = 0.6) => {
    const now = count(st.body); if (st.name === 'story' && st.own && !st.form) { const n = F.sentencesOf(st.body).length, b = n > 5 ? retold(st, `$1 in ${n > 9 ? 8 : 5} sentences`) : ''; return b && count(b) < now ? st.head + b : tiny(st.body); }
    if (/^(?:poem|story|dialog|questions|faq)$/.test(st.form || st.name || '')) { const l = st.body.split(/\n\s*\n/).filter(x => x.trim()); if (l.length > 2) return st.head + l.slice(0, Math.max(1, Math.ceil(l.length * part))).join('\n\n'); if (st.name === 'poem') return same(poemPart(st.body), st.body) ? tiny(st.body) : `${st.head}${poemPart(st.body)}`; }
    if (mailLike(st.body)) { const a = ask('Shorten this text', st.body); if (/^It is short already/.test(a)) { const x = F.textRead(st.body, ''), t = x.m && fewer(x.m.body); if (t) return st.head + st.body.replace(x.m.body, () => (/,[ \t]+$/.test(st.body.slice(0, st.body.indexOf(x.m.body))) ? low(t) : t)); } return a && st.head && !HEAD.test(a) && !/\*\*Subject/.test(a) && DRAFT.test(`${(bareText(a) || {}).body}\n`) ? st.head + a : a; }
    if (!st.less && part > 0.5 && !LINED.test(st.body)) { const a0 = ask('Shorten this text', st.body), t = /^It is short already/.test(a0) ? fewer(st.body) : '', a = t || a0; const b = bareText(a); if (b && count(b.body) < now) return framed(st, a); }
    if (now < 10) return tiny(st.body); const a = inWords(st.full, Math.max(5, Math.round(now * part))); const b = bareText(a); return !b || count(b.body) >= now ? tiny(st.body) : framed(st, a);
  };
  const longer = st => {
    if (/^(?:poem|story)$/.test(st.name || '') && st.own && !st.form) { if (count(st.body) < 0.8 * count(st.full)) return st.head + st.full; const b = retold(st, st.name === 'poem' ? '$1 with 4 verses' : 'long $1'); return b && count(b) > count(st.body) ? st.head + b : `There is no more of it: this is the whole ${st.name}. "Another one" gives you a new one.`; }
    const t = st.name === 'article' && !/\n## What speaks for it/.test(st.body) ? F.formKit.topicOf(Object.assign(read(st.full), { explains: true })) : null; if (t) {
      const points = q => { const a = F.reply(`What are the ${q} of ${t.the}?`, { history: [] }).text || '', l = F.weakAnswer(a) ? null : a.match(/^- .+$/gm); return l && l.length > 1 ? l.join('\n') : ''; }, good = points('benefits'), bad = points('disadvantages');
      if (good && bad) { const e = st.body.search(/\n+## (?:What to take away|Conclusion|Summary)/i), more = `\n\n## What speaks for it\n\n${good}\n\n## What speaks against it\n\n${bad}`; return st.head + (e < 0 ? st.body + more : st.body.slice(0, e) + more + st.body.slice(e)); }
    }
    const now = count(st.body), all = count(st.full); if (mailLike(st.body) || !(now < 0.8 * all)) return F.longer(st.full); const n = Math.round(now * 1.7); if (n < 0.8 * all) { const a = inWords(st.full, n), b = bareText(a); if (b && count(b.body) > now * 1.15) return a; }
    const g = F.textGaps ? F.textGaps(read(st.full)).slice(0, 2) : []; return `With all its details the text reads like this:\n\n${st.full}${g.length ? `\n\nFor more I need facts that it does not have, for example:\n\n${list(g)}` : ''}`;
  };
  // another version: one that the person has not seen yet
  const newer = (a, b) => { const x = String(a).toLowerCase().match(/[\p{L}\d]+/gu) || [], y = new Set(String(b).toLowerCase().match(/[\p{L}\d]+/gu) || []); return x.filter(w => !y.has(w)).length / Math.max(1, x.length); };
  const another = st => {
    const l = choicesIn(W.work('Give me five versions', LINED.test(st.body) ? st.full : st.body) || '').filter(c => !st.all.some(t => newer(c.text, t) < 0.08 && Math.abs(count(c.text) - count(t)) < 0.15 * count(t))); const c = l[0]; return c ? `Here is another version, ${c.name}:\n\n${st.head}${c.text}` : '';
  };
  // questions about our own version: mistakes, and facts that do not stand in the text of the person
  const FACT = /\b\d+(?:[.,:]\d+)*\b|(?<![.!?:]\s|^|\n)\b\p{Lu}[\p{L}\d-]+/gu, facts = t => uniq((String(t).match(FACT) || []).map(x => x.replace(/['’]s$/, '')));
  const correct = st => {
    const r = F.proof(st.body), l = [r.changes.length ? `**Spelling and grammar:** ${r.changes.length === 1 ? 'one mistake' : `${r.changes.length} mistakes`}: ${r.changes.slice(0, 8).map(([a, b]) => `"${a}" → "${b}"`).join(', ')}.` : '**Spelling and grammar:** I found no mistakes.'];
    if (st.kind === 'given' && !same(st.body, st.src)) { const src = st.src.toLowerCase(), odd = facts(st.body).filter(x => !src.includes(x.toLowerCase()) && !/^(?:Dear|Hi|Hello|Best|Kind|Yours|Please|Thank|Subject|The|This|We|It|They|In|On|At|A|An|If|And|But|So|Every|All)$/.test(x)); l.push(odd.length ? `**Facts:** ${and(odd.map(x => `"${x}"`))} ${odd.length === 1 ? 'does' : 'do'} not stand in your text. Check ${odd.length === 1 ? 'it' : 'them'}.` : '**Facts:** every name, number and date in it stands in your text, too.'); if (st.less) l.push(`**What is left out:** it is a short version, so details are missing. Your text has ${count(st.src)} words, this one ${count(st.body)}.`); } else l.push('**Facts:** whether they are true, I cannot know. Check names, dates and numbers.');
    return list(l);
  };
  const OPEN = /\[[^\]\n]{2,60}\]/g;
  const ready = st => {
    const open = uniq(st.body.match(OPEN) || []), r = F.proof(st.body), mail = mailLike(st.body) || st.mail, l = []; if (open.length) l.push(`Fill in ${and(open)}.`); if (r.changes.length) l.push(`Correct ${and(r.changes.slice(0, 5).map(([a, b]) => `"${a}" → "${b}"`))}.`); if (mail && !DRAFT.test(`${st.body}\n`) && !/^(?:dear|hi|hello|good \w+)\b/i.test(st.body)) l.push('Add a greeting, for example "Hello [name],".'); if (mail && !SIGNED.test(st.body) && !F.textRead(st.body, '').m.from) l.push('Put your name below it.');
    return l.length ? `Nearly. Before you send it:\n\n${list(l)}` : `Yes. I found no mistakes${mail ? ', and the greeting and your name are there' : ''}. Read names, dates and numbers once more: I cannot check whether they are true.`;
  };
  const tooLong = st => { const a = Q.answer('Is it too long?', st.body); return a; };
  const howMany = (st, ins) => { const now = count(st.body), all = count(st.src); const a = ask(/\bcharacters?|letters?\b/i.test(ins) ? 'How many characters does this text have' : /\bsentences?\b/i.test(ins) ? 'How many sentences does this text have' : 'How many words does this text have', st.body); return st.kind === 'given' && all !== now && st.all.length > 1 ? `${a.replace(/^The text\b/, st.less ? 'The short version' : 'The new version')}\n\nYour own text has ${all} words.` : a; };
  // "Use Wednesday instead of Tuesday", "Change Tuesday to Wednesday"
  const swap = (st, a, b) => { const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp(`(?<![\\p{L}\\d])${esc}(?![\\p{L}\\d])`, 'giu'); const all = st.head + st.body; if (!re.test(all)) return ''; re.lastIndex = 0; return all.replace(re, x => (/^\p{Lu}/u.test(x) ? cap(b) : b)); };
  const NTH = { first: 0, '1st': 0, one: 0, second: 1, '2nd': 1, two: 1, third: 2, '3rd': 2, three: 2, fourth: 3, '4th': 3, four: 3, fifth: 4, '5th': 4, five: 4 }, nth = (l, w) => { const k = String(w).toLowerCase(); return /^last|final$/.test(k) ? l.length - 1 : k in NTH ? NTH[k] : +k - 1; };
  const without = (st, what, w, keep) => {
    const x = F.textRead(st.body, ''), para = /para/i.test(what), src = x.m ? x.m.body : st.body, l = para ? src.split(/\n\s*\n/).filter(p => p.trim()) : F.sentencesOf(src), i = nth(l, w); if (!l[i]) return `The text has only ${l.length === 1 ? 'one' : l.length} ${para ? 'paragraph' : 'sentence'}${l.length === 1 ? '' : 's'}.`; if (keep) return l[i];
    if (l.length === 1) return `The text has only one ${para ? 'paragraph' : 'sentence'}, so nothing would be left.`; const out = src.replace(l[i], '').replace(/[ \t]{2,}/g, ' ').replace(/ +\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); return st.head + (x.m ? st.body.replace(src, out) : out);
  };
  const HELLO = /^(?:dear|hi|hello|hey|good (?:morning|afternoon|evening))\b[^\n,!]{0,50}[,!]\s*/i, BYE = /\n+\s*(?:(?:best|kind|warm(?:est)?)? ?(?:regards|wishes)|yours (?:sincerely|faithfully|truly)|sincerely|cheers|thanks|thank you|many thanks)\b[\s\S]{0,80}$/i, SUBJECT = /^\*\*Subject:\*\*[^\n]*\n+/;
  const noHello = st => (HELLO.test(st.body) ? st.head + cap(st.body.replace(HELLO, '')) : 'There is no greeting in it, so nothing changes.');
  const noBye = st => { const m = BYE.exec(st.body); if (m) return st.head + st.body.slice(0, m.index).trim(); const s = K.signer && K.signer(st.body), t = s ? st.body.replace(new RegExp(`\\s*(?:(?:best|kind) regards|thanks|cheers|thank you),?\\s*${s}\\s*$`, 'i'), '') : st.body; return t !== st.body ? st.head + t.trim() : 'There is no closing in it, so nothing changes.'; };
  const SIGN = '\\u{1F000}-\\u{1FAFF}\\u{2600}-\\u{27BF}\\u{2B00}-\\u{2BFF}\\u{23E9}-\\u{23FA}\\u{231A}\\u{231B}', EMO = new RegExp(`\\s*[${SIGN}\\u{FE0F}\\u{200D}]+`, 'gu'), SIGNS = new RegExp(`[${SIGN}]`, 'u'); const noEmoji = st => { const t = (st.head + st.body).replace(EMO, ''); return t === st.head + st.body ? 'There are no emojis in it.' : t; };
  // "Use version 2", "The first one was better"
  const LABEL = { short: 'short', shorter: 'short', brief: 'short', long: '', longer: '', formal: 'more formal', friendly: 'friendlier', friendlier: 'friendlier', simple: 'in simple words', simpler: 'in simple words' };
  const pick = (st, w) => { const k = String(w).toLowerCase(); const l = st.choices.length ? st.choices : uniq(st.all).map(text => ({ text })); const c = k in LABEL && LABEL[k] ? l.find(x => x.name === LABEL[k]) : k === 'shorter' || k === 'short' ? [...l].sort((a, b) => count(a.text) - count(b.text))[0] : k === 'longer' || k === 'long' ? [...l].sort((a, b) => count(b.text) - count(a.text))[0] : l[nth(l, k)]; return c ? st.head + c.text : l.length > 1 ? `There are ${l.length} versions. Which one do you mean, 1 to ${l.length}?` : ''; };
  const USE = { short: 'when the reader has little time, for example in a chat', 'in other words': 'when you want the same length with a fresh wording', 'more formal': 'for customers, for your boss and for people you do not know', 'in simple words': 'for readers who are new to the topic or whose English is not strong', friendlier: 'for colleagues you know', 'one sentence': 'as an announcement or a subject', 'as points': 'when somebody has to check facts one by one' };
  const better = st => {
    if (st.choices.length < 2) return st.all.length > 1 && !same(st.src, st.body) && st.kind === 'given' ? `That depends on the reader. The last version has ${count(st.body)} words, yours had ${count(st.src)}: a short one gets read, a long one answers more questions. Say "Give me two versions", and you can compare them side by side.` : `There is only one version so far${st.kind === 'given' ? ', your own text' : ''}. Say "Give me two versions", and you can choose.`;
    const l = st.choices, x = F.textRead(st.src, ''); const best = l.findIndex(c => (x.m ? /^(?:more formal|friendlier)$/ : /^(?:short|in simple words)$/).test(c.name)); const b = best < 0 ? 0 : best; return `That depends on the reader:\n\n${list(l.map((c, i) => `**Version ${i + 1}, ${c.name}:** ${USE[c.name] || 'when this tone fits'} (${count(c.text)} words)`))}\n\nWithout knowing the reader I would take version ${b + 1}. Say "Use version ${b + 1}", and I go on with it.`; };
  const combine = st => { if (st.choices.length < 2) return ''; const s = st.choices.find(c => c.name === 'one sentence') || st.choices.find(c => c.name === 'short'), l = st.choices.filter(c => c !== s).sort((a, b) => count(b.text) - count(a.text))[0]; return s && l && count(s.text) < count(l.text) ? `**In short:** ${s.text.replace(/\n+/g, ' ')}\n\n${l.text}` : 'They say the same, so both together would say everything twice. Take one, for example "Use version 1", and tell me what you miss in it.'; };
  const dislike = st => { const a = another(st); return `What bothers you: the length, the tone or single words? Say for example "Shorter", "Friendlier" or "Use X instead of Y".${a ? `\n\n${a}` : ''}`; };
  // "Use "we" instead of "I"", "In the first person plural"
  const improve = st => {
    const x = read(st.body), r = W.improved(x), named = !st.head && x.m && x.m.from && !x.m.subject && x.kind === 'mail' ? F.formKit.subjectLine(x) : '', did = r.did.concat(named ? ['**Subject line:** the reader sees at once what it is about'] : []);
    const open = F.textAdvice(x).bad.filter(s => /^\*\*(?:Be exact|Name who|Answer one more)/.test(s)).map(s => s.replace(/^\*\*Answer one more question:\*\* /, '')).slice(0, 3);
    if (!did.length) return `${st.kind === 'given' ? 'There is nothing that I could correct: I found no mistakes, no long sentences and no words that say nothing.' : 'I found nothing that I would change in the wording: no mistakes, no long sentences and no words that say nothing.'}${open.length ? ` What only you can add:\n\n${list(open)}` : ' Say "Shorter", "In simple words" or "More examples" when something is missing for you.'}`;
    const lines = LINED.test(st.body) ? bareText(change(st, t => W.improved(read(t)).text)) : null; return `${named ? `**Subject:** ${named}\n\n` : st.head}${lines ? lines.body : r.text}\n\n**What I changed**\n${list(did)}${open.length ? `\n\n**What only you can add**\n${list(open)}` : ''}`;
  };
  // an advertising text convinces with other things than a request to the boss
  const advert = st => `${st.head}${st.body}\n\n**What makes it stronger**\n- One number in the first sentence: [the size, the weight or how long it lasts]\n- One voice: [what a customer says about it]\n- The doubt of the reader, answered in one sentence: [price, guarantee or how to send it back]\n- What to do now: [where to order, and until when the offer holds]\n\nNumbers and real voices convince more than strong words, and only you know them.`;
  const PERSON = { i: [[/\bwe are\b/gi, 'I am'], [/\bwe were\b/gi, 'I was'], [/\bwe have\b/gi, 'I have'], [/\bwe(['’])re\b/gi, "I'm"], [/\bwe\b/gi, 'I'], [/\bours\b/gi, 'mine'], [/\bour\b/gi, 'my'], [/\bus\b/g, 'me'], [/\bourselves\b/gi, 'myself']], we: [[/\bI am\b/g, 'we are'], [/\bI was\b/g, 'we were'], [/\bI(['’])m\b/g, "we're"], [/\bI\b/g, 'we'], [/\bmine\b/gi, 'ours'], [/\bmy\b/gi, 'our'], [/\bme\b/g, 'us'], [/\bmyself\b/gi, 'ourselves']] };
  const person = (st, to) => { const has = to === 'we' ? /\b(?:I|my|me)\b/ : /\b(?:we|our|us)\b/i; if (!has.test(st.body)) return `There is no "${to === 'we' ? 'I' : 'we'}" in it, so nothing changes.`; const t = PERSON[to].reduce((s, [a, b]) => s.replace(a, b), st.body); return st.head + t.replace(/(^|[.!?]\s+|\n\s*)(\p{Ll})/gu, (x, a, b) => a + b.toUpperCase()); };
  // "Sign it as Priya": the name below the text, with a closing when there is none
  const signed = (st, name) => {
    const x = F.textRead(st.body, ''), from = /\[Your (?:first )?name\]/i.exec(st.body); if (from) return st.head + st.body.replace(/\[Your (?:first )?name\]/i, name); if (x.m && x.m.from) { const i = st.body.lastIndexOf(x.m.from); return st.head + st.body.slice(0, i) + name + st.body.slice(i + x.m.from.length); }
    return `${st.head}${st.body}\n\nBest regards,\n${name}`;
  };
  // headings, lists and paragraphs as HTML
  const html = st => {
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'), out = []; let list0 = '';
    const close = to => { if (list0 && list0 !== to) out.push(`</${list0}>`); if (to && list0 !== to) out.push(`<${to}>`); list0 = to; };
    (st.head + st.body).split('\n').forEach(line => { const h = /^(#{1,4}) (.+)$/.exec(line), p = /^\s*(?:([-*•])|\d+[.)])\s+(.+)$/.exec(line); if (!line.trim()) return; close(p ? (p[1] ? 'ul' : 'ol') : ''); out.push(h ? `<h${h[1].length}>${esc(h[2])}</h${h[1].length}>` : p ? `  <li>${esc(p[2])}</li>` : `<p>${esc(line.trim())}</p>`); });
    close(''); return `The same text as HTML:\n\n\`\`\`html\n${out.join('\n')}\n\`\`\``;
  };
  const caps = (st, up) => st.head + (up ? st.body.toUpperCase() : st.body.toLowerCase());
  // the plain names of the wishes for an explanation, which the older rules know with the topic of the chat
  const about = st => (st.title && !/^(?:how|why|what|when|start)\b/i.test(st.title) ? st.title : '');

  /* ---------- the short ways to say a wish ---------- */
  const BIT = '(?:(?:a )?(?:little|bit|lot|much|even|far|slightly|still|way|somewhat)(?: bit)? )?', N = '(\\d{1,4}|a single|one|two|three|four|five|six|seven|eight|ten)', AS = '(?:(?:as|in|into|to|with|using|within|under|below|down to|at|about|around|only|just|exactly|at most|max(?:imum)?|a maximum of|no more than|not more than|less than|fewer than|the) )*';
  const DO = `(?:(?:make|write|put|turn|keep|get|cut|say|rewrite|shorten|reduce|condense|compress|summari[sz]e|sum up|bring|change|limit|trim|boil|give me|show me|use|i want|i need|have)(?: down)?(?: (?:${IT}|me))?(?: down)? )?${AS}`;
  const SOUND = `(?:(?:make|let|write|keep|say|put|phrase|rewrite|get)(?: ${IT})? (?:sound |look |read |be )?|(?:${IT} )?(?:should|must|has to|needs to) (?:be|sound) |sound |be |(?:(?:${IT}|that) (?:is |sounds )|(?:it|that)['’]s )?(?:still )?(?=too ))?`;
  const T = F.toN || (x => +x || 0), num = x => (/^(?:a single|one)$/i.test(x) ? 1 : T(x) || +x || 0);
  const W1 = ins => ({ words: t => W.work(ins, t) }), text = (ins, more = {}) => Object.assign({ gives: 'text', run: st => change(st, t => W.work(ins, t)) }, W1(ins), more), older = ins => ({ gives: 'text', run: st => change(st, t => ask(ins, t)), words: t => ask(ins, t) }), form = ins => ({ gives: 'form', run: st => F.formKit.make(ins, st.full, info(st)) });
  const job = (name, on = 'full') => ({ gives: 'facts', run: st => { const x = read(st[on]); return F.textDo[name](x) || ''; } });
  // name, pattern, and what to do: { gives, run(state) } or a function (match) => { … }
  const SHORT = [
    ['one', wish(`${DO}(?:one|a single|1) (?:short |single |simple )*(?:sentence|line)(?: only)?`), { gives: 'less', run: st => (st.name === 'story' && retold(st, '$1 in a nutshell')) || W.inOne(read(st.full)) }],
    ['sentences', wish(`${DO}${N} (?:short |full |complete |simple )*sentences(?: only)?`), m => ({ gives: 'less', run: st => { const x = read(st.full), n = num(m[1]); return n < 2 ? W.inOne(x) : F.sentencesOf(x.m ? x.m.body : st.full).length <= n ? `The text has only ${F.sentencesOf(x.m ? x.m.body : st.full).length < 2 ? 'one sentence' : `${F.sentencesOf(x.m ? x.m.body : st.full).length} sentences`}, so it fits already:\n\n${st.full}` : (n < 5 && W.work(`Say this text in ${m[1]} sentences`, st.full)) || ask(`Summarize this text in ${m[1]} sentences`, st.full); } })],
    ['words', wish(`${DO}${N} words?(?: (?:or (?:less|fewer)|max(?:imum)?|at most|only|long|please))?`), m => ({ gives: 'less', run: st => words(st, num(m[1])) })],
    ['half', wish(`${DO}(?:half(?: (?:as long|of ${IT}|the (?:length|size|words|text)|${IT}))?|by half|50 ?%(?: shorter| of (?:the|its) length| less)?|by 50 ?%)(?: please)?|(?:halve|cut) ${IT}(?: in half)?`), { gives: 'less', run: st => shorter(st, 0.5) }],
    ['double', wish(`${DO}(?:twice as long|double (?:the |its )?length|double ${IT}|double)`), { gives: 'more', run: longer }],
    ['prose', wish(`${DO}(?:(?:a |one |1 |a single )?(?:short |normal |running |flowing |continuous |plain )*(?:paragraph|text|prose))|(?:no|without)(?: the| any)? (?:bullet ?points?|bullets|lists?)|not as (?:a list|bullet points)`), (m, u) => (/\b(?:this|the|that|my|your) (?:text|paragraph)\W*$/i.test(u) && !/\b(?:as|in|into|to)\b/i.test(u) ? null : { gives: 'text', run: st => (LINED.test(st.body) ? st.head + plain(st.body) : `The text is one paragraph without a list already:\n\n${st.head}${st.body.replace(/\n+/g, ' ')}`) })],
    ['sum', wish(`(?:summari[sz]e|sum up|recap)(?: ${IT})?(?: (?:up|briefly|shortly|for me|in short))*|(?:(?:give|write|make|show|create)(?: me)? )?(?:an? |the )?(?:short |brief |quick )*summary(?: (?:of|for) ${IT})?|tl;? ?dr|in a nutshell`), { gives: 'less', run: st => (st.name === 'story' && retold(st, '$1 in a nutshell')) || ask('Summarize this text', st.full) }],
    ['improve', wish(`(?:(?:re)?write|make|change|correct|do|use|apply|put in|include|take over|improve)(?: ${IT})?(?: with| using)?(?: all)? (?:your|the|these|those) (?:\\w+ )?(?:changes|suggestions|corrections|improvements|ideas|tips|advice|proposals|recommendations)(?: (?:in|to|for|into) ${IT})?|(?:improve|polish) ${IT}|(?:make|get) ${IT} (?:better|perfect)|(?:(?:write|give me|show me|make) )?(?:an? |the )?(?:better|improved|perfect|final) version(?: of ${IT})?`), { gives: 'text', run: improve }],
    ['shorter', wish(`${SOUND}(?:too long|(?:${BIT})(?:shorter|briefer|more (?:concise|compact|brief)|less wordy|not so long)|(?:short|brief|concise)(?: and (?:sweet|simple|clear))?|too wordy)|(?:the )?short version|(?:shorten|cut|trim)(?: ${IT})?(?: down)?(?: (?:a bit|a little|further|more|even more))?|(?:in )?short|(?:in )?brief`), { gives: 'less', run: st => shorter(st) }],
    ['longer', wish(`${SOUND}(?:too short|${BIT}(?:longer|more detailed)|not so short)|(?:expand|extend|elaborate|develop)(?: on)?(?: ${IT})?(?: (?:a bit|a little|further|more))?|(?:add |give me |write |with |i need |i want )?(?:some |a few |a bit )?more (?:details?|text|words|context|information|facts)|(?:use )?more words|(?:the )?long version`), { gives: 'more', run: longer }],
    ['another', wish(`(?:(?:give|show|write|make|create|suggest|find)(?: me)? )?(?:(?:another|one more)(?: (?:one|version|variant|variation|wording|phrasing|try|attempt|alternative|way to say ${IT}))?|(?:an? |the )?(?:new|different|second|third|alternative|other|next) (?:version|variant|variation|wording|phrasing|try|attempt|way to say ${IT})|an alternative)|try (?:it )?(?:again|once more)|once more|again`), { gives: 'text', run: another }],
    ['tense', wish(`(?:${DO}(?:the )?)(past|present|future)( perfect| continuous)?(?: tense)?(?: form)?`), m => text(`Put this text into the ${m[1]}${m[2] || ''} tense`)],
    ['active', wish(`${DO}(?:the )?(?:an? )?active(?: voice| form| sentences)?|(?:no|without|avoid|remove)(?: the| any)? passive(?: voice| form| sentences)?|less passive|more active`), older('Rewrite this text in the active voice')],
    ['passive', wish(`${DO}(?:the )?(?:an? )?passive(?: voice| form)?`), older('Rewrite this text in the passive voice')],
    ['shortsent', wish(`(?:(?:use|with|in|write|make|only|into) )*(?:short(?:er)?|simple|simpler)(?:,? (?:and )?(?:short|simple|clear))? sentences(?: only)?|split (?:up )?(?:the |its )?(?:long )?sentences|(?:the )?sentences are too long`), text('Use shorter sentences')],
    ['lean', wish(`(?:(?:use|with|in|write ${IT} (?:in|with)) )?(?:fewer|less) words|(?:without|no|remove|cut)(?: the)? (?:filler words|fillers|padding)`), text('Remove unnecessary words')],
    ['nohello', wish(`(?:without|no|remove|drop|delete|leave out|skip|cut)(?: the| a| any)? (?:greeting|salutation|opening line|hello|intro(?:duction)?)(?: (?:in|from) ${IT})?`), { gives: 'text', run: noHello }],
    ['nobye', wish(`(?:without|no|remove|drop|delete|leave out|skip|cut)(?: the| a| any| my)? (?:closing(?: line)?|signature|sign-?off|regards|name at the end)`), { gives: 'text', run: noBye }],
    ['nohead', wish(`(?:without|no|remove|drop|delete|leave out|skip|cut)(?: the| a| any)? (?:subject(?: line)?|title|headline|heading)s?`), { gives: 'text', run: st => (st.head ? st.body : 'There is no title in it, so nothing changes.') }],
    ['nonames', wish(`(?:without|no|leave out|skip|drop)(?: the| any)? (?:names?|personal (?:data|names)|people)`), text('Remove the names')],
    ['noemoji', wish(`(?:without|no|remove|delete|drop|fewer|less|too many)(?: the| any| all)* (?:emojis?|smileys?|emoticons?)`), { gives: 'text', run: noEmoji }],
    ['emoji', wish(`(?:more|with|some|a few|use|put in)(?: some| more| a few)? (?:emojis?|smileys?)`), Object.assign(text('Add emojis'), { run: st => framed(st, W.work('Add emojis', st.body)) })],
    ['calm', wish(`${SOUND}(?:too |${BIT}(?:less |not so |not as |not that ))(?:emotional|angry|aggressive|rude|harsh|pushy|negative|direct|hard|strong|dramatic|bossy|strict)|${SOUND}${BIT}(?:more )?(?:neutral|objective|factual|matter[- ]of[- ]fact|diplomatic|calm|calmer|softer|gentler)`), text('Make this text less angry')],
    ['strong', wish(`${SOUND}${BIT}(?:stronger|more (?:powerful|impressive|forceful|decisive|confident|certain)|less (?:unsure|vague|weak|shy))|(?:too|sounds) (?:weak|unsure|shy|vague)`), text('Make this text more confident')],
    ['bright', wish(`${SOUND}${BIT}(?:more (?:enthusiastic|energetic|exciting|motivating|inspiring|lively|interesting|optimistic|positive)|livelier|less (?:boring|dry|negative|dull))|${SOUND}too (?:boring|dry|negative|dull)`), text('Make this text more positive')],
    ['friendly', wish(`${SOUND}(?:${BIT}(?:friendlier|nicer|warmer|kinder|more (?:friendly|casual|relaxed|informal|human|cordial|welcoming)|less (?:formal|stiff|cold|professional|serious)|not (?:so|that|as) formal)|informal|casual|friendly|relaxed|human|too (?:formal|stiff|cold|serious|professional|unfriendly))|${IT} sounds like a (?:robot|machine|computer|template)`), older('Make this text friendlier')],
    ['formal', wish(`${SOUND}(?:${BIT}(?:more (?:formal|professional|serious|official|business[- ]like)|less (?:casual|informal|friendly|chatty))|formal|professional|official|business[- ]like|serious|too (?:informal|casual|chatty|friendly))|(?:in )?(?:a )?(?:formal|professional|business)(?: tone| style| language| english)`), older('Make this text more formal')],
    ['polite', wish(`${SOUND}(?:${BIT}(?:more (?:polite|respectful|courteous)|politer|less (?:impolite|disrespectful))|polite|too impolite)|${SOUND}as polite as possible`), older('Make this text more polite')],
    ['simple', wish(`${SOUND}(?:${BIT}(?:simpler|easier|clearer|less (?:complicated|complex|difficult|technical)|more (?:understandable|readable))|simple|easy|clear|too (?:complicated|difficult|complex|hard|technical))(?: to (?:understand|read))?|(?:(?:use|in|with|write ${IT} (?:in|with)) )*(?:very )?(?:simpler|easier|simple|easy|plain|normal|everyday)(?: to understand)? (?:words|english|language|terms)|no (?:difficult|hard|technical) (?:words|terms)|without (?:difficult|hard|technical) (?:words|terms)|(?:without|no) jargon`), older('Write this text in simple words')],
    ['points', wish(`${DO}(?:an? )?(?:${N} )?(?:short |main |key )*(?:bullet ?points?|bullets|key points|points|bullet(?:ed)? list|list(?: of (?:bullet )?points)?)`), m => ({ gives: 'less', run: st => ask(`Turn this text into ${m[1] ? `${m[1]} ` : ''}bullet points`, st.full), title: true })],
    ['key', wish(`(?:only|just)(?: give me| tell me| show me)?(?: the)? (?:most important|main|key|central) (?:point|fact|thing|message|idea)|the most important (?:point|thing|fact)|(?:and )?what(?:['’]s| is) (?:the )?(?:single )?(?:most important|main|key|central|essential|crucial)(?: (?:point|message|thing|fact|idea|part|statement|information))?(?: (?:in|of|about) ${IT})?`), job('main')],
    ['facts', wish(`(?:only|just)?(?: ?(?:give me|tell me|show me|the))*(?: ?(?:most important|main|key|hard|pure))? facts(?: only)?`), { gives: 'less', run: st => ask('Turn this text into bullet points', st.full) }],
    ['table', wish(`${DO}(?:an? )?(?:short |small )?table`), job('table')],
    ['title', wish(`(?:write|give|find|suggest|create|make|show|propose|i need|invent|what is)?(?: ?me| ?us)?(?: ?an?| ?the| ?some)? ?(?:(two|three|four|five|six|seven|ten|\\d+) )?(?:good |short |better |catchy |nice |suitable |fitting |other )*(headline|title|heading|subject line|subject)(s)?(?: ideas)?(?: (?:for|to|about|from) ${IT})?|(?:give|find) ${IT} an? (?:better |good |nice |short |catchy )*(?:title|headline)`), m => ({ gives: 'facts', run: st => titles(st, m[1] ? num(m[1]) : m[3] ? 3 : 1) })],
    ['reply', wish(`(?:write|draft|give me|suggest|send|create)(?: me)?(?: an?| the)? (?:short |polite |friendly |quick |formal |possible )*(?:reply|answer|response)(?: (?:to|for) ${IT})?|(?:reply|answer|respond)(?: to)? ${IT}|what (?:should|shall|can|could|do) i (?:answer|reply|write back)`), { gives: 'facts', run: st => reply(st) }],
    ['correct', wish(`(?:is|was) ${IT} (?:really |all |still |now )?(?:correct|right|true|accurate)|is (?:everything|all) (?:correct|right|still (?:in ${IT}|there))|(?:are|is) there (?:any |still )*(?:mistakes?|errors?|typos?)(?: (?:in|left in) ${IT})?|did you (?:change|add|invent|forget|leave out|miss|make up) (?:anything|something)(?: else)?|does ${IT} (?:still |really )?(?:say|mean) the same|what did you leave out`), { gives: 'facts', run: correct }],
    ['manners', wish(`(?:is|does|do) ${IT} (?:sound )?(?:too |very |really |still )?(?:polite|friendly|nice|rude|impolite|unfriendly|harsh|aggressive|angry|cold)(?: enough)?|how (?:polite|friendly) is ${IT}`), (m, ins) => ({ gives: 'facts', run: st => manners(st, ins) })],
    ['tone', wish(`(?:is|does|do) ${IT} (?:sound )?(?:too |very |really |still )?(?:polite|friendly|formal|informal|rude|impolite|unfriendly|direct|harsh|aggressive|angry|cold|professional)(?: enough)?|how (?:polite|friendly|formal|direct) is ${IT}`), job('formal', 'body')],
    ['conclusion', wish(`(?:add|write|give me|insert)(?: me)? (?:an? |the )?(?:short |good |nice )*(?:conclusion|summary at the end|closing paragraph|last paragraph)(?: (?:to|for|at the end of|in) ${IT})?|(?:end|finish|close) (?:${IT} )?with a (?:short )?(?:conclusion|summary)`), (m, ins) => ({ gives: 'text', run: st => conclusion(st, ins) })],
    ['ready', wish(`(?:can|could|should|may) i (?:send|use|publish|post) ${IT}(?: (?:like this|now|as it is|this way))?|is ${IT} ready(?: (?:to (?:send|go|publish|post)|now))?|(?:would|could) you (?:send|publish) ${IT}(?: (?:like this|as it is))?|is ${IT} (?:ok|okay|good|fine|all right)(?: (?:like this|now|as it is|enough|this way))*|ready to send`), { gives: 'facts', run: ready }],
    ['long', wish(`is ${IT} (?:still |now )?(?:too |very )?(?:long|short)(?: enough)?`), { gives: 'facts', run: tooLong }],
    ['count', wish(`(?:how many|count the|number of) (?:words|sentences|characters|letters)(?: (?:does|are|has|do|in|of|now|there|it|this|that|have|the|text|mail))*|how long is ${IT}(?: now)?|word count`), (m, ins) => ({ gives: 'facts', run: st => howMany(st, ins) })],
    ['missing', wish(`(?:what(?:['’]s| is) (?:still )?missing|is (?:anything|something) missing|what (?:is|are) (?:still )?(?:open|unclear))(?: (?:in|from) ${IT})?`), { gives: 'facts', run: st => missing(st) }],
    ['person', wish(`(?:write ${IT} (?:as|with|using) |use )["“']?(i|we)["”']?(?: instead(?: of ["“']?(?:i|we|you)["”']?)?)?|(?:write ${IT} )?(?:in |use )?(?:the )?first person( plural)?(?: singular)?`), m => { const to = m[1] ? m[1].toLowerCase() : m[2] ? 'we' : 'i'; return { gives: 'text', run: st => person(st, to) }; }],
    ['funny', wish(`${SOUND}${BIT}(?:funnier|wittier|more (?:humorous|funny|witty|amusing|entertaining)|funny|humorous|witty)|(?:add|put in|with|use)(?: some| a bit of| a little| more)? (?:humou?r|an? joke|jokes)(?: (?:to|in|into) ${IT})?|as a joke`), { gives: 'text', run: st => funnier(st) }],
    ['caps', wish(`(?:write ${IT} )?(?:in |all |use |everything in )*(?:capital letters|caps|capitals|upper ?case)(?: letters)?`), { gives: 'text', run: st => caps(st, true) }], ['small', wish(`(?:write ${IT} )?(?:in |all |use |everything in )*(?:small letters|lower ?case)(?: letters)?`), { gives: 'text', run: st => caps(st, false) }],
    ['sign', wish(`(?:sign (?:${IT} )?(?:as|with(?: the name)?)|(?:put|write|add) (?:the name )?(?:below ${IT} )?|my name is) ([A-Z][\\p{L}.'’-]+(?: [A-Z][\\p{L}.'’-]+){0,2})`.replace(/\\p\{L\}/g, 'A-Za-zÀ-ÿ')), (m, ins) => (/^(?:put|write|add)\b/i.test(ins) && !/\bname\b/i.test(ins) || /^[a-z]/.test(m[1]) ? null : { gives: 'text', run: st => signed(st, m[1]) })],
    ['askfirst', wish(`(?:start|begin|open) (?:${IT} )?with a question|add a question at the (?:beginning|start|top)`), { gives: 'text', run: st => { const p = LINED.test(st.body) ? plain(st.body) : st.body, x = read(p), s = x.facts.find(y => !/\?\s*$/.test(y)); return s && !x.m ? `${st.head}Did you know that ${low(bare(W.plainly(F.tight(s, 1))))}?\n\n${st.body}` : ''; } }],
    ['asklast', wish(`(?:end|finish|close|conclude) (?:${IT} )?with a question|add a question (?:at|to) the end`), { gives: 'text', run: st => { const x = F.textRead(st.body, ''); return x.m ? st.head + st.body.replace(x.m.body, () => `${x.m.body} ${x.wants.length ? 'When can I expect your answer?' : 'Do you have any questions?'}`) : `${st.head}${st.body}\n\nWhat do you think about it?`; } }],
    ['html', wish(`(?:(?:turn|convert|change|put|write|give me|show me|make|format) (?:${IT} )?)?(?:(?:as|in|into|to) )?(?:an? )?html(?: page| code)?`), { gives: 'facts', run: st => html(st) }],
    ['markdown', wish(`(?:(?:turn|convert|change|put|write|give me|show me|make|format) (?:${IT} )?)?(?:(?:as|in|into|to) )?markdown(?: code)?`), { gives: 'facts', run: st => `The same text as Markdown, ready to copy:\n\n\`\`\`markdown\n${st.head}${st.body}\n\`\`\`` }],
    ['team', wish(`(?:(?:write|rewrite|make|say|adapt|put) ${IT} )?for (?:my|our|the) (?:whole )?(?:team|colleagues?|coworkers?|co-workers?|department)`), { gives: 'form', run: st => F.formKit.make('Turn this text into a Teams message', st.full, info(st)) }],
    ['newcomer', wish(`(?:(?:write|rewrite|make|say|adapt|put|explain) ${IT} )?(?:for|to) (?:a |an |my |our |the )?(?:new (?:colleagues?|employees?|team members?|joiners?|starters?|hires?)|newcomers?|trainees?|interns?|students?|apprentices?)`), { gives: 'form', run: st => F.formKit.make('For beginners', st.full, info(st)) }],
    ['less1', wish(`(?:remove|delete|drop|leave out|cut|skip|without)(?: the)? (first|second|third|fourth|fifth|last|1st|2nd|3rd|4th) (sentence|line|paragraph)`), m => ({ gives: 'text', run: st => without(st, m[2], m[1]) })],
    ['only1', wish(`(?:only|just|keep only|keep just|keep)(?: the)? (first|second|third|last|1st|2nd|3rd) (sentence|line|paragraph)`), m => ({ gives: 'less', run: st => without(st, m[2], m[1], true) })],
    ['again', wish(`(?:show|repeat|print|give|write|tell)(?: me)? ${IT}(?: (?:again|once more|one more time))+|(?:show|repeat) ${IT}|(?:again|repeat),? please`), { gives: 'text', run: st => st.head + st.body, names: true }],
    ['pick', wish(`(?:i (?:would )?(?:like|prefer|take|choose|want)|use|take|keep|choose|go (?:on )?with|let us (?:use|take)|back to|go back to|return to)(?: the)?(?: version| number| option| variant)? (\\d|one|two|three|first|second|third|last|short|shorter|long|longer|formal|friendly|friendlier|simple|simpler)(?: (?:one|version|variant|option|text))?(?: (?:better|more|most|best|again))?|(?:the )?(?:version )?(\\d|first|second|third|last|shorter|longer)(?: (?:one|version|variant))? (?:is|was|sounds|sounded|looks) (?:better|best|good|nicer|perfect)`), m => ({ gives: 'pick', run: st => pick(st, m[1] || m[2]) })],
    ['better', wish(`(?:and )?(?:which|what)(?: one| version| variant| text| of them| of the (?:two|three|versions))? (?:is|do you (?:like|prefer|recommend)|would you (?:take|use|choose|send|recommend|prefer)|should i (?:take|use|send|choose)|sounds)(?: the)?(?: ?(?:better|best|nicer|more \\w+|most))?`), { gives: 'facts', run: better }],
    ['combine', wish(`(?:combine|mix|merge|join)(?: (?:them|both|the two|both versions|the versions|versions? \\d and \\d|version one and two))`), { gives: 'text', run: combine }],
    ['dislike', wish(`i (?:do not|don['’]t) (?:really )?like (?:${IT}|the (?:tone|wording|style))|(?:${IT} |that )?(?:is |was )?not (?:very |so |that |really )?(?:good|nice|great|what i (?:want|need|meant|wanted)|right)|${IT} (?:is|sounds) (?:strange|odd|weird|bad|boring|silly)|(?:bad|terrible|not good)`), { gives: 'facts', run: dislike }],
    ['spell', wish(`(?:check|correct|fix|proofread)(?: ${IT})?(?: for)?(?: the| its| my| all| any)*(?: (?:spelling|grammar|english|mistakes?|errors?|typos?))+(?: and (?:the )?(?:spelling|grammar|punctuation))?(?: (?:in|of) ${IT})?|proofread ${IT}`), { gives: 'facts', run: st => F.textDo.proof(read(st.body)) || '' }],
    ['explain', wish(`explain ${IT}(?: to me)?|what does ${IT} (?:actually |really )?(?:mean|say|tell (?:me|us))|i (?:do not|don['’]t) understand ${IT}`), job('explain')]
  ];
  const CHANGE = wish(`(?:replace|change|swap|exchange) ["“']?([^"”'\\n]{1,40}?)["”']? (?:with|by|to|for|into) ["“']?([^"”'\\n]{1,40}?)["”']?|(?:use|write|say|take) ["“']?([^"”'\\n]{1,40}?)["”']? instead of ["“']?([^"”'\\n]{1,40}?)["”']?`);
  // a light last line changes no fact, but a complaint and bad news want to be taken seriously
  const LIGHT = [[/\bserver|system|computer|laptop|printer|network|internet|software|app\b/i, 'P.S. Have you tried turning it off and on again? We have.'], [/\bmeeting|workshop|training|presentation\b/i, 'P.S. The biscuits will not wait for latecomers.'], [/\breport|policy|document|form|invoice\b/i, 'P.S. No paper was harmed while this text was written.']];
  const funnier = st => {
    const t = st.head + st.body; if (/\b(?:complain\w*|money back|refund|sick|ill|accident|death|died|funeral|dismiss\w*|sorry|apologi[sz]e)\b/i.test(t)) return 'I would leave the jokes out of this text: it has a serious reason, and a joke can sound as if you did not mean it. "Friendlier" makes it warmer without a joke.';
    const l = (LIGHT.find(([re]) => re.test(t)) || [])[1]; return l ? `${t}\n\n${l}` : 'Humour is hard for my rules, and a joke that does not work is worse than none. What often helps is one line that surprises, for example at the end: "P.S. [something that only your readers understand]". "Friendlier" is what I can do myself.';
  };
  const ME = /^(?:I|we|you)$/i;
  // an explanation such as "How do I create a subaccount?" has its steps already
  const numbered = st => { const l = st.kind === 'told' ? String(st.last).match(/^\d+[.)] .+$/gm) : null; return l && l.length > 1 ? l.join('\n') : ''; };
  const titles = (st, n) => {
    if (/^(?:poem|story)$/.test(st.name || '') && !st.form) { const t = bare(st.head.replace(/\*\*|\n/g, '')) || 'the day', l = st.name === 'poem' ? [bare(st.body.split('\n')[0]), `A small song about ${low(t)}`, `What I know about ${low(t)}`] : /\bbridge\b/.test(st.src) ? ['The three hardest words', `${t} and the bridge`, '"Can you help?"'] : ['The watch that still ticked', 'Five minutes to twelve', 'Somebody is waiting']; return n > 1 ? l.slice(0, n).map((x, i) => `${i + 1}. ${x}`).join('\n') : l[0]; }
    if (st.kind === 'told' && about(st) && n === 1) { const t = about(st), h = W.fewWords(F.sentencesOf(st.full)[0], 9) || F.headline(st.full, 8), cut = h.replace(new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} (?:is|are) (?:the |an? )?`, 'i'), ''); return cut === h && h.toLowerCase().startsWith(t.toLowerCase()) ? bare(h) : `${t}: ${low(bare(cut))}`; }
    const { title, topic, explains } = info(st), x = Object.assign(read(st.full), { title, about: topic, explains }); if (n > 1) return F.formKit.titles(x, n) || ''; const other = title && F.formKit.titles(x, 1); if (other && !same(other, title)) return other; const one = F.formKit.subjectLine(x) || F.formKit.headline(x.facts[0]); return one ? cap(one) : '';
  };
  // the subject line of a mail belongs to it, the title of an article does not
  const subject = st => (/^\*\*Subject:/.test(st.head) ? st.head : '');
  const reply = st => { const x = read(st.full); if (st.kind === 'told') return 'This is an explanation and no mail, so there is nobody to answer. I can write a mail about it: "As an e-mail".'; if (st.kind === 'made' && !st.mail) return 'I wrote this text for you, and it asks nobody for an answer. Paste the mail that you want to answer, and I write the reply.'; return x.m ? F.formKit.make('Write a reply to this mail', st.full) : F.formKit.make('Write a reply to this text', st.full) || ''; };
  // "Is it polite?", "Does it sound rude?": yes or no first, then the signs
  const manners = (st, ins) => {
    const x = read(st.body), bad = W.rude(st.body), no = /\b(?:rude|impolite|unfriendly|harsh|aggressive|angry|cold)\b/i.test(ins), good = uniq((st.body.match(/\b(?:please|thank you|thanks|could you|would you|sorry|apologi[sz]e)\b/gi) || []).map(s => s.toLowerCase())).slice(0, 3);
    const orders = x.wants.filter(s => !/\?\s*$|\bplease\b|\b(?:could|would|can) you\b/i.test(s) && /^(?:you (?:must|have to|need to|should)|(?:i|we) (?:want|need|expect)|\p{L}+ (?:me|us|it|them|the|your|this|that|all)\b)/iu.test(s.trim()));
    if (bad.length) return `**${no ? 'Yes' : 'No'}.** ${bad.length === 1 ? 'This sentence sounds' : 'These sentences sound'} rude or like a reproach: ${and(bad.slice(0, 3).map(s => `"${bare(s)}"`))}. Say "Make it less angry", and I write it in another way.`;
    if (orders.length) return `**${no ? 'A little' : 'Not quite'}.** There is no "please" in this sentence: "${bare(orders[0])}". Say "More polite", and I change it.`;
    if (good.length) return `**${no ? 'No' : 'Yes'}.** ${x.wants.length ? 'The request is polite' : 'The tone is polite'} (${and(good.map(g => `"${g}"`))}), and nothing in it is rude.`;
    return `**${no ? 'No' : 'It is neutral'}.** The text ${x.wants.length ? 'says calmly what has to be done' : 'only tells facts and asks nobody for anything'}, and nothing in it is rude.`;
  };
  const conclusion = (st, ins) => { const h = /^## (What to take away|Conclusion|Summary|In short)\s*$/im.exec(st.body); return h ? `The text has a conclusion already, the part "${h[1]}". In one sentence it could say: "${W.inOne(read(st.full))}"` : change(st, t => W.work(/conclusion/i.test(ins) ? ins : 'Add a conclusion', t)); };
  const missing = st => { const open = uniq((st.head + st.body).match(OPEN) || []), x = read(st.full), a = F.textDo.missing(x) || ''; return open.length ? `These places are still empty:\n\n${list(open)}${a ? `\n\n${a}` : ''}` : a; };

  // the wish that a message holds: one of the short ones, another form, a change of the wording, a tone, a question about a text
  const POLITE = /^(?:(?:no|yes|hmm|well|but|actually|maybe|perhaps|alright|fine|cool|good|perfect|nice|great|thanks|thank you|ok|okay|and|now|then|so|sorry|oh)\b[\s,.!:-]*)+(?=\S)/i;
  const wishOf = (raw, plain = false) => {
    const s = String(raw || '').trim().replace(/[\s:]+$/, '').replace(/(?<!\b(?:the|a|any|no|without|with|say|my|and|add))[\s,.!;:-]+(?:thanks|thank you|thx)(?: (?:a lot|so much|in advance|very much))?[\s.!:)]*$/i, '').replace(/,\s*(?=(?:please|now|too|again|instead|as well)\b[\s.!?]*$)/i, ' '); if (!s || s.length > 140 || /\n|```/.test(s)) return null; const names = /\b(?:the|this|my) (?:text|mail|e-?mail|message|article|letter|story|summary|version|poem)\b/i.test(s);
    for (const u of uniq([s, s.replace(POLITE, '')])) {
      const e = !plain && CHANGE.exec(u); if (e && !(ME.test(e[1] || e[4]) && ME.test(e[2] || e[3]))) return { name: 'swap', gives: 'text', names, run: st => swap(st, e[1] || e[4], e[2] || e[3]) };
      for (const [name, re, what] of SHORT) { const m = re.exec(u), r = m && (typeof what === 'function' ? what(m, u) : what); if (r) return Object.assign({ name, ins: u, names }, r); }
      const f = F.formKit.which(u); if (f && !(f.name === 'questions' && /\ban? question\b/i.test(u))) return Object.assign({ name: f.name, ins: u, names }, /^(?:greeting|title|urgent|personal|deadline|action|example)$/.test(f.name) ? { gives: 'text', run: st => { const make = t => F.formKit.make(u, t, info(st)); return f.name === 'title' && st.head ? `The text has a title already: "${st.head.replace(/^# |\*\*(?:Subject:\*\* )?|\n/g, '').trim()}". I can give you other ones: "Give me three titles".` : LINED.test(st.body) && !mailLike(st.body) ? parts(st, f.name, make) : subject(st) ? make(subject(st) + st.body) : framed(st, make(st.body)); } } : /^(?:titles|reply)$/.test(f.name) ? { gives: 'facts', run: st => F.formKit.make(u, st.full, info(st)) } : f.name === 'steps' ? { gives: 'form', run: st => numbered(st) || F.formKit.make(u, st.full, info(st)) } : /^(?:mail|letter)$/.test(f.name) ? { gives: 'form', run: st => (f.name === 'mail' && !f.to && subject(st) && mailLike(st.body) ? `It is an e-mail already, with a subject line:\n\n${subject(st)}${st.body}` : F.formKit.make(u, subject(st) + st.full, info(st))) } : form(u));
      if (F.wordingWish(u)) return Object.assign({ name: 'wording', ins: u, names }, /\b(?:two|three|four|five|some|several|\d) (?:\w+ )?(?:versions?|variants?|alternatives?|options?|variations?)\b/i.test(u) ? { name: 'versions', gives: 'facts', run: st => W.work(u, st.body) } : text(u));
      if (F.toneWish && F.toneWish(u)) return { name: 'tone', ins: u, names, gives: 'text', run: st => change(st, t => F.toneWork(u, t)), words: t => F.toneWork(u, t) };
      if (Q.which(u)) return { name: 'ask', ins: u, names, gives: 'facts', run: st => Q.answer(u, (/^\*\*Subject:/.test(st.head) ? st.head : '') + st.full) };
    }
    return null;
  };
  F.textWish = raw => !!wishOf(raw);

  /* ---------- as the next message of a chat ---------- */
  // the older rules (js/fakellm-follow.js) have good answers to these wishes for a mail that the chat wrote and for an explanation
  const OLDMAIL = /^(?:sum|shorter|longer|points|table|friendly|formal|polite|nohello|noemoji|missing|correct|title|explain|spell|tone|again|swap|facts|half)$/, OLDTOLD = /^(?:sum|shorter|longer|points|table|friendly|formal|polite|simple|explain|missing|correct|key|again|swap|noemoji|facts|dislike|another)$/, OLDMADE = /^(?:sum|shorter|longer|another|points|friendly|formal|polite|again|swap|noemoji|explain|facts|dislike)$/;
  const TOPIC = { 'reader:child': t => `Explain ${t} to a child`, 'reader:boss': t => `Explain ${t} to my boss`, example: t => `Give me an example of ${t}`, convince: t => `What are the benefits of ${t}?` };
  const messages = opt => (opt.history || []).filter(m => m && /^(?:user|assistant)$/.test(m.role)).map(m => ({ role: m.role, content: content(m) }));
  // for an article the older rules mix its text with its list of points
  const older1 = (st, w) => { const l = st.kind === 'told' ? OLDTOLD : st.mail ? OLDMAIL : st.kind === 'made' ? OLDMADE : null; return !!l && l.test(w.name) && st.all.length < 2 && !(st.mail && w.name === 'longer' && /\bmore\b/i.test(w.ins)) && !(st.name === 'article' && /^(?:shorter|longer|another|points|facts|explain)$/.test(w.name)) && !(/^(?:poem|story)$/.test(st.name || '') && /^(?:sum|shorter|longer|points|facts)$/.test(w.name)); };
  // questions about the mail that was answered go to the mail, wishes go to the reply
  const OWNREPLY = /^(?:correct|manners|tone|ready|long|count|spell|title|html|markdown|better|missing|dislike|explain)$/;
  const answer = (st, w, opt, late) => {
    if (st.origin && (w.name === 'reply' || (w.gives === 'facts' && !OWNREPLY.test(w.name)))) st = st.origin; { const a = F.textOwn && F.textOwn(w, st); if (a) return a; } if (!late && older1(st, w)) return ''; if (st.name === 'product' && /\bconvincing|persuasive\b/i.test(w.ins || '')) return advert(st);
    // emojis are only decoration: the text changes without them, and then they come back
    if (SIGNS.test(st.head + st.body) && (/^(?:text|less|more)$/.test(w.gives) || w.name === 'versions') && !/^(?:emoji|noemoji|again|swap)$/.test(w.name)) {
      const clean = s => s.replace(EMO, ''), a = w.run(Object.assign({}, st, { head: clean(st.head), body: clean(st.body), full: clean(st.full) }), opt) || '', b = bareText(a); if (!b || F.weakAnswer(a) || pure(b.body, st.body)) return F.weakAnswer(a) ? '' : a;
      if (/^\*\*Version \d/m.test(a)) return a.replace(/(^|\n\n)(\*\*Version \d+, [^\n]+:\*\*\n)([\s\S]*?)(?=\n\n\*\*Version|\n\nMore versions|$)/g, (m, x, name, t) => `${x}${name}${W.work('Add emojis', t) || t}`);
      const t = (SIGNS.test(st.head) ? b.head : '') + b.body, i = a.indexOf(t); return i < 0 || SIGNS.test(a) ? a : a.slice(0, i) + W.work('Add emojis', t) + a.slice(i + t.length);
    }
    if (SIGNS.test(st.head + st.body) && /^(?:form|facts)$/.test(w.gives) && !/^(?:html|markdown|count)$/.test(w.name)) { const clean = s => s.replace(EMO, ''); st = Object.assign({}, st, { head: clean(st.head), body: clean(st.body), full: clean(st.full) }); }
    if (st.kind === 'told' && about(st)) { const k = w.name === 'reader' ? (/\b(?:child|children|kids?|year)/i.test(w.ins) ? 'reader:child' : /\b(?:boss|manager|management|supervisor)\b/i.test(w.ins) ? 'reader:boss' : '') : /\bconvincing|persuasive\b/i.test(w.ins || '') ? 'convince' : w.name; if (TOPIC[k]) { const a = F.reply(TOPIC[k](about(st)), { history: [] }).text || ''; if (a && !F.weakAnswer(a)) return a; } }
    const a = w.run(st, opt) || ''; return F.weakAnswer(a) ? '' : a;
  };
  // the wish of a message and the text of the chat that it is for, or null
  const found = (raw, opt = {}) => {
    const sys = String(opt.system || ''); if (!(opt.history || []).length || opt.follow || opt.grounded || F.scopeOf(sys) || /json/i.test(sys) || String(raw || '').length > 160) return null;
    let w = wishOf(raw); const st = w && stateOf(messages(opt)); if (!st || !(st.on || w.names)) return null;
    // "Change it to the past tense": these words do not stand in the text, so it is another wish
    if (w.name === 'swap' && !w.run(st)) w = wishOf(raw, true); return w && { w, st };
  };
  // the small remarks (js/fakellm-remarks.js) ask first whether "Is it correct?" and "More details" are for a text
  let last = null;
  const mine = (raw, opt) => {
    const key = [raw, opt.system || '', ...messages(opt).map(m => m.content)].join('\u0001'); if (last && last.key === key) return last; const f = found(raw, opt); last = { key, f, text: f ? answer(f.st, f.w, opt, false) : '' }; return last;
  };
  F.aboutText = (raw, opt = {}) => !!mine(raw, opt).text;
  const follow = F.followUp;
  F.followUp = (raw, opt = {}) => {
    const { f, text: own } = mine(raw, opt); if (own) return own; if (!f) return follow(raw, opt);
    // the older rules see the versions without the remarks around them
    const clean = Object.assign({}, opt, { history: opt.history.map(m => { const b = m && m.role === 'assistant' && bareText(content(m)); return b && BELOW.test(content(m)) ? Object.assign({}, m, { content: b.head + b.body }) : m; }) });
    const r = follow(raw, clean); return r && !F.weakAnswer(r) ? r : answer(f.st, f.w, opt, true) || r;
  };
  // a chat stays with its text while only wishes and questions for this text come
  F.onText = msgs => { const r = onText(msgs), now = stateOf(msgs), st = now && (now.origin || now); return st && st.kind === 'given' && (!r || r.at === st.at) ? { at: st.at, text: st.src, on: st.on || !!(r && r.on) } : r; };
})();
