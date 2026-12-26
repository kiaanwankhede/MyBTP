/* What has the last wish changed? "What did you change?", "Explain the change", "Which lines are new?", "Why did you do
   that?", "Did you change anything else?", "Does it still print the same?", and the way back: "Undo it", "Show me the original
   program". This works for programs, queries, data models and other files, and also for mails and texts. All versions stand in
   the messages of the chat, so nothing has to be remembered. Asked by F.followUp, before the rules for the old answers. */
(() => {
  const F = FakeLLM, X = F.programKit, { fence } = X, { and } = F.codeKit;
  const textOf = m => String((m && m.content) || '');

  /* ---------- the versions of the program ---------- */
  const TAKENBACK = /^Here is the [\w ]{3,14} as it was (?:at the beginning|before)/;
  const about = () => (F.sdk && F.sdk.about) || null;
  // a query, a data model or another file: it stands in an answer, or the person has pasted it
  const TAGS = /^(?:sql|cds|abap|json|ya?ml|xml|html|css|dockerfile|mermaid)$/, KIND = { sql: 'query', cds: 'data model', abap: 'program', mermaid: 'diagram' };
  const filesIn = (m, tag) => {
    const t = textOf(m), l = [...t.matchAll(/^```([\w-]+)[^\n]*\n([\s\S]*?)\n```/gm)].map(x => ({ lang: x[1].toLowerCase(), code: x[2], file: '' })).filter(b => TAGS.test(b.lang) && (!tag || b.lang === tag));
    if (l.length || m.role === 'assistant' || !/\n/.test(t)) return l.slice(0, 1); const s = F.splitCode(t), k = s && s.code && F.codeKind(s.code); return TAGS.test(k || '') && (!tag || k === tag) ? [{ lang: k, code: s.code, file: '' }] : [];
  };
  const otherFile = (l, tag) => {
    for (let i = l.length - 1; i >= 0 && l.length - i < 16; i--) {
      const blocks = filesIn(l[i], tag); if (blocks.length) return { at: i, blocks, gap: 0, kind: KIND[blocks[0].lang] || 'file' };
      // another answer came after it, and it was not about a change
      if (!tag && l[i].role === 'assistant' && !(i && talk(textOf(l[i - 1])))) return null;
    }
    return null;
  };
  // the newest program in these messages: pasted by the person (perhaps changed since then), or written by the chat
  const newest = (l, gaps, tag) => {
    if (tag) return otherFile(l, tag);
    const p = X.last(l); if (p) return { at: p.at, p, blocks: [{ lang: p.tag, code: p.code, file: '' }], gap: gaps ? X.gap(p) : 0 };
    const made = F.sdk && F.sdk.last ? F.sdk.last(l, gaps ? about() : null) : null;
    return made ? { at: made.at, made, blocks: made.blocks, gap: made.gap } : gaps ? otherFile(l) : null;
  };
  // all versions, the newest first. wish = the message that led to it, '' for a pasted program
  const versions = hist => {
    let l = (hist || []).filter(m => m && /^(?:user|assistant)$/.test(m.role)); const out = [];
    while (l.length && out.length < 15) {
      const v = newest(l, !out.length, out.length && out[0].kind ? out[0].blocks[0].lang : ''); if (!v) break;
      v.own = l[v.at].role === 'assistant'; v.last = !out.length && l.slice(v.at + 1).every(m => m.role === 'assistant' || talk(textOf(m)) || (F.isRemark && F.isRemark(textOf(m))));
      v.said = v.own ? textOf(l[v.at]) : ''; v.wish = v.own && v.at ? textOf(l[v.at - 1]) : ''; v.offer = v.own && v.at > 1 ? textOf(l[v.at - 2]) : '';
      out.push(v); l = l.slice(0, v.own ? Math.max(0, v.at - 1) : v.at);
    }
    return out;
  };
  const nounOf = v => v.kind || 'program', codeOf = v => v.blocks.map(b => b.code).join('\n'), sameCode = (a, b) => codeOf(a).trim() === codeOf(b).trim();
  const mainOf = v => v.blocks.reduce((a, b) => (b.code.length > a.code.length ? b : a), v.blocks[0]);
  // two versions of one program, and not two programs: a third of the shorter one stands in the other one, too
  const related = (a, b) => {
    if (a.p && b.p && a.own) return true; if (mainOf(a).lang !== mainOf(b).lang) return a.own;
    const words = v => codeOf(v).split('\n').map(t => t.trim()).filter(t => t.length > 3), x = words(a), y = words(b), n = Math.min(x.length, y.length);
    return n > 0 && x.filter(t => y.includes(t)).length >= n / 3;
  };
  // the version before number i. After "Undo it" the program is an older version again, so the count goes on from there
  const before = (l, i) => {
    let k = i; if (TAKENBACK.test(l[i].said)) { const j = l.findIndex((v, n) => n > i && sameCode(v, l[i])); if (j > 0) k = j; }
    if (l[k].kind) return l.findIndex((v, n) => n > k && related(l[k], v));
    return l[k + 1] && related(l[k], l[k + 1]) ? k + 1 : -1;
  };

  /* ---------- the lines that differ ---------- */
  // for each line of B its number in A, or -1. Lines with words count more than brackets, and the same indentation counts, too
  const matched = (A, B) => {
    const word = t => t.trim().replace(/[,;]$/, ''), a = A.map(word), b = B.map(word), worth = (i, j) => (a[i] !== b[j] ? 0 : (/\w/.test(b[j]) ? 6 : 1) + (A[i] === B[j] ? 1 : 0));
    const T = [...Array(A.length + 1)].map(() => new Array(B.length + 1).fill(0));
    for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) { const w = worth(i, j); T[i][j] = Math.max(T[i + 1][j], T[i][j + 1], w && T[i + 1][j + 1] + w); }
    const at = B.map(() => -1); let i = 0, j = 0;
    while (i < A.length && j < B.length) { const w = worth(i, j); if (w && T[i][j] === T[i + 1][j + 1] + w) at[j++] = i++; else if (T[i][j] === T[i + 1][j]) i++; else j++; }
    return at;
  };
  // the places that differ: now = [number, line, moved] of the new program, old = [number, line] that is gone
  const places = (a, b) => {
    const A = a.split('\n'), B = b.split('\n'), at = matched(A, B), out = []; let i = 0, h = null;
    const open = () => { if (!h) out.push(h = { now: [], old: [] }); return h; };
    const gone = to => { for (; i < to; i++) if (A[i].trim()) open().old.push([i + 1, A[i]]); };
    B.forEach((t, j) => {
      if (at[j] < 0) { if (t.trim() || h) open().now.push([j + 1, t, false]); return; }
      gone(at[j]); i = at[j] + 1; if (!t.trim()) { if (h) h.now.push([j + 1, t, false]); return; }
      if (/^\s*/.exec(A[at[j]])[0] !== /^\s*/.exec(t)[0]) open().now.push([j + 1, t, true]); else h = null;
    });
    gone(A.length);
    const empty = x => x && !x[1].trim(); out.forEach(x => { while (empty(x.now[0])) x.now.shift(); while (empty(x.now[x.now.length - 1])) x.now.pop(); paired(x); });
    return out.filter(x => x.now.length || x.old.length);
  };
  const fresh = h => h.now.filter(x => x[1].trim() && !x[2]), moved = h => h.now.filter(x => x[2]);
  // the same line with other values, and not another line: half of its words are the same
  const similar = (a, b) => { const w = t => t.match(/\w+/g) || [], x = w(a), y = w(b); return x.length > 0 && x.filter(t => y.includes(t)).length >= Math.max(x.length, y.length) / 2; };
  // h.was: number of a new line => the old line that it comes from
  const paired = h => { h.was = new Map(); let from = 0; const l = fresh(h); h.old.forEach(o => { const i = l.findIndex((x, n) => n >= from && similar(o[1], x[1])); if (i >= 0) { h.was.set(l[i][0], o); from = i + 1; } }); };
  // { file, tag, places, isNew } for each file of the program
  const compared = (old, now) => now.blocks.map((b, i) => {
    const a = (b.file && old.blocks.find(x => x.file === b.file)) || (now.blocks.length === 1 && old.blocks.length === 1 ? old.blocks[0] : old.blocks.filter(x => x.lang === b.lang && !x.file)[i]) || null;
    return { file: now.blocks.length > 1 ? b.file : '', tag: b.lang, lines: b.code.split('\n').length, code: b.code, isNew: !a, places: a ? places(a.code, b.code) : [{ now: b.code.split('\n').map((t, j) => [j + 1, t, false]), old: [] }] };
  }).filter(x => x.places.length);

  /* ---------- words for it ---------- */
  const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const many = (n, big) => { const t = COUNT[n] || String(n); return big ? t.charAt(0).toUpperCase() + t.slice(1) : t; };
  // [4, 5, 6, 9] => "4 to 6 and 9"
  const spans = l => { const out = []; l.forEach(n => { const s = out[out.length - 1]; if (s && s[1] === n - 1) s[1] = n; else out.push([n, n]); }); return and(out.flatMap(([a, b]) => (b - a > 1 ? [`${a} to ${b}`] : a === b ? [String(a)] : [String(a), String(b)]))); };
  const lineWord = l => `${l.length > 1 ? 'lines' : 'line'} ${spans(l)}`;
  // what the person asked for: "Yes" after an offer means the offer
  const wishOf = v => { const back = /^Here is the [\w ]{3,14} with "([^"\n]+)" again:/.exec(v.said); if (back) return back[1]; const t = String((F.pickedFrom && v.offer && F.pickedFrom(v.offer, v.wish)) || v.wish).trim(); return t.length < 90 && !/\n/.test(t) ? t.replace(/[.!?]+$/, '') : ''; };
  // how many lines are other ones (a value in them changed), new, gone or only indented differently
  const sums = list => { const s = { other: 0, now: 0, old: 0, moved: 0 }; list.forEach(x => x.places.forEach(h => { s.other += h.was.size; s.now += fresh(h).length - h.was.size; s.old += h.old.length - h.was.size; s.moved += moved(h).length; })); return s; };
  // "Two lines are new, one old line is gone, and the rest is as it was."
  const total = list => {
    const { other, now: n, old: g, moved: m } = sums(list), parts = [other && `${many(other)} ${other > 1 ? 'lines are' : 'line is'} different`, n && `${many(n)} ${n > 1 ? 'lines are' : 'line is'} new`, g && `${many(g)} old ${g > 1 ? 'lines are' : 'line is'} gone`, m && `${many(m)} ${m > 1 ? 'lines only moved' : 'line only moved'} to another indentation`].filter(Boolean);
    const t = `${parts.join(', ')}, and the rest is as it was.`; return t.charAt(0).toUpperCase() + t.slice(1);
  };
  // the words of js/fakellm-code-next.js or js/fakellm-sdk-follow.js for one line of the new program
  const wordsFor = (v, n) => {
    if (!v.p && !v.made) return ''; let t = ''; try { t = v.p ? X.line(n, v.p) : about()(`What does line ${n} do?`, v.made); } catch (e) { t = ''; }
    const said = (/\n```\n\n([\s\S]+)$/.exec(t || '') || ['', ''])[1].trim(); return /^(?:A comment for|It only separates|It closes|My rules have no words|It belongs to)/.test(said) ? '' : said.replace(/\n+/g, ' ');
  };
  // what is different inside of one line: { more: ['int'] } = new pieces, { less } = gone, { was, now } = one piece became another one
  const pieces = (a, b) => {
    const cut = t => t.trim().match(/\w+|\s+|[^\w\s]/g) || [], x = cut(a), y = cut(b), bare = t => t.replace(/^[\s,;]+|[\s,;]+$/g, '');
    // all words of the short line stand in the long one, in the same order: the pieces between them
    const between = (s, l) => { const out = []; let n = 0, open = false; for (const w of l) { if (n < s.length && w === s[n]) { n++; open = false; } else if (open) out[out.length - 1] += w; else { out.push(w); open = true; } } return n === s.length ? out.map(bare).filter(Boolean) : null; };
    const more = between(x, y), less = between(y, x), good = l => l && l.length > 0 && l.length < 4 && l.every(t => t.length < 60); if (good(more)) return { more }; if (good(less)) return { less };
    let i = 0, j = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; while (j < x.length - i && j < y.length - i && x[x.length - 1 - j] === y[y.length - 1 - j]) j++;
    const part = l => bare(l.slice(i, l.length - j).join('')), was = part(x), now = part(y); return was && now && was.length < 61 && now.length < 61 ? { was, now } : null;
  };
  const inside = (a, b, all) => {
    const d = pieces(a, b), code = l => and(l.map(t => `\`${t}\``)); if (!d || /`/.test(JSON.stringify(d))) return '';
    if (d.more) return `${code(d.more)} ${d.more.length > 1 ? 'are' : 'is'} new in it.`;
    // the rest of the line only went into the next one
    if (d.less) return all.replace(b, '').includes(d.less[0]) ? '' : `${code(d.less)} ${d.less.length > 1 ? 'are' : 'is'} gone.`; return `\`${d.was}\` became \`${d.now}\`.`;
  };
  const NOTE = /^\s*(?:#|\/\/|\/\*|\*|--|""")/;
  const cut = l => (l.length > 16 ? [...l.slice(0, 13), `${/^\s*/.exec(l[13])[0]}…`, l[l.length - 1]] : l);
  const place = (h, x, v, tell) => {
    const block = l => fence(x.tag, cut(l.map(r => r[1])).join('\n')), add = fresh(h), nums = add.map(r => r[0]); let head = '';
    if (!h.now.length) head = `**Gone:** old ${lineWord(h.old.map(r => r[0]))}\n\n${block(h.old)}`;
    else if (h.old.length && add.length) head = `**${add.length > 1 ? 'Lines' : 'Line'} ${spans(nums)}** before:\n\n${block(h.old)}\n\nAnd now:\n\n${block(h.now)}`;
    else if (!add.length) head = `**${moved(h).length > 1 ? 'Lines' : 'Line'} ${spans(moved(h).map(r => r[0]))}** only moved to another indentation${h.old.length ? `. ${h.old.length > 1 ? 'These lines are' : 'This line is'} gone:\n\n${block(h.old)}` : '.'}`;
    else head = `**New:** ${lineWord(nums)}\n\n${block(h.now)}`;
    if (!tell || !v || !add.length) return head;
    // a list of names, for example the imports: only the new names count, and not the lines where they stand
    const names = l => l.join(' ').match(/[A-Za-z_]\w*/g) || [], NAMES = /^[\s\w,.(){}*@'"/-]+$/, now = names(h.now.map(r => r[1])), was = names(h.old.map(r => r[1]));
    if (h.old.length && [...h.now, ...h.old].every(r => NAMES.test(r[1]) && (r[1].match(/,/g) || []).length > 0 || !r[1].trim() || /^\W*\w+\W*$/.test(r[1]))) { const more = [...new Set(now.filter(n => !was.includes(n)))], less = [...new Set(was.filter(n => !now.includes(n)))], t = [more.length && `New in this list of names: ${and(more.map(n => `\`${n}\``))}.`, less.length && `Gone from it: ${and(less.map(n => `\`${n}\``))}.`].filter(Boolean).join(' '); return t ? `${head}\n\n${t}` : `${head}\n\nThe names are the same, only the lines end at another place.`; }
    const said = []; add.filter(r => !NOTE.test(r[1])).forEach(([n, line]) => { const t = h.was.has(n) ? inside(h.was.get(n)[1], line, h.now.map(r => r[1]).join('\n')) : wordsFor(v, n); if (t && !said.some(s => s[1] === t)) said.push([n, t]); });
    if (!said.length) return head; const l = said.slice(0, 6); return `${head}\n\n${l.length > 1 ? l.map(([n, t]) => `- Line ${n}: ${t}`).join('\n') : l[0][1]}`;
  };
  const LANGUAGE = { python: 'Python', py: 'Python', javascript: 'JavaScript', js: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript', java: 'Java', bash: 'curl', cds: 'CAP' };
  const notesOf = v => { const l = v.said.replace(/^[\s\S]*\n```(?:\n|$)/, '').split('\n').filter(t => /^- /.test(t)).map(t => t.slice(2)); return l.length ? l : (/\n```\n\n([^\n*#`|][^\n]{20,})/.exec(v.said) || []).slice(1); };

  /* ---------- the answers ---------- */
  const BACK = 'With "Undo it" you get the version before.';
  const pair = l => { const i = before(l, 0); return i < 0 ? null : { now: l[0], old: l[1] && TAKENBACK.test(l[0].said) ? l[1] : l[i] }; };
  const nothing = l => (l[0].kind ? `Nothing yet: this is the first version of the ${nounOf(l[0])}.` : l[0].own ? 'Nothing yet: this is the first version of the program.' : 'Nothing yet: it is still the program that you pasted. Say for example "Add error handling" or "Improve it", and afterwards I can show you each line that is different.');
  const what = (l, ask) => {
    const two = pair(l); if (!two && ask.both && l[1] && l[0].p && l[1].p) { const say = v => { v.p.rd = v.p.rd || X.read(v.p.code, v.p.lang); return v.p.rd ? X.shortly(v.p) : ''; }, [a, b] = [say(l[1]), say(l[0])]; if (a && b) return `They are two different programs:\n\n- **The first one:** ${a}\n- **The second one:** ${b}`; }
    if (!two) return nothing(l); const { now, old } = two, wish = wishOf(now), lead = wish ? `The last wish was "${wish}". ` : '';
    if (mainOf(now).lang !== mainOf(old).lang) return `${lead}The language is another one: ${LANGUAGE[mainOf(now).lang] || mainOf(now).lang} instead of ${LANGUAGE[mainOf(old).lang] || mainOf(old).lang}. The program does the same as before. Say "Explain it", and I go through the new one step by step.`;
    const list = compared(old, now); if (!list.length) return `${lead}No line is different: both versions are the same.`; const s = sums(list), size = codeOf(now).split('\n').length;
    if (ask.count) return `${total(list)}${s.now ? ` The new ones: ${list.filter(x => x.places.some(h => fresh(h).length)).map(x => `${lineWord(x.places.flatMap(h => fresh(h).map(r => r[0])))}${x.file ? ` in \`${x.file}\`` : ''}`).join(', ')}.` : ''}`;
    const add = s.now + s.other; if (add > 25 && add > 0.6 * size) { const n = notesOf(now).slice(0, 5); return `${lead}Nearly everything is new (${add} of ${size} lines), so look at the new ${nounOf(now)} as a whole.${now.kind ? '' : ' Say "Explain it", and I go through it step by step.'}${n.length ? `\n\nWhat matters:\n\n${n.map(t => `- ${t}`).join('\n')}` : ''}`; }
    // only comments are new: there is nothing to explain
    const all = list.flatMap(x => x.places.flatMap(fresh)); if (all.length && all.every(r => NOTE.test(r[1])) && !s.old && !ask.gone) return `${lead}${many(all.length, true)} ${all.length > 1 ? 'comments are' : 'comment is'} new: ${lineWord(all.map(r => r[0]))}. The ${nounOf(now)} itself is the same, because a comment is only for people who read the code.\n\n${BACK}`;
    const only = h => (ask.gone ? { ...h, now: [] } : ask.added ? { ...h, old: [], was: new Map() } : h), l1 = list.flatMap(x => x.places.map(only).filter(h => h.now.length || h.old.length).map(h => [x, h]));
    if (!l1.length) return ask.gone ? `${lead}Nothing is gone: all old lines are still there.` : `${lead}No line is new, only ${many(s.old + s.other)} old ${s.old + s.other > 1 ? 'lines are' : 'line is'} gone.`;
    let file = ''; const parts = l1.slice(0, 6).map(([x, h]) => { const name = x.file && x.file !== file ? `In \`${x.file}\`:\n\n` : ''; file = x.file || file; return `${name}${place(h, x, now, !ask.show)}`; }); const more = l1.length - 6, good = ask.why ? reasonOf(now) : '';
    return `${lead}${total(list)}\n\n${parts.join('\n\n')}${more > 0 ? `\n\nAnd ${many(more)} more ${more > 1 ? 'places' : 'place'}.` : ''}${good ? `\n\n**What it is good for:** ${good}` : ''}\n\n${BACK}`;
  };
  // what a change is good for, by the words of the wish
  const REASONS = [
    [/\berrors?\b|exceptions?|crash|\bfails?\b|try[ -]?(?:catch|except)/i, 'Without it the first error ends the program, and the person sees a long list of lines instead of a sentence. Now the program says what went wrong.'],
    [/\btype hints?|\btypes?\b/i, 'The editor finds a text where a number is needed, before the program runs.'], [/doc ?strings?/i, 'The editor shows this text when somebody uses the function, and a model that may call the function reads it, too.'],
    [/\bcomments?\b/i, 'The program does the same as before. Whoever reads it later finds the way faster, also you in half a year.'], [/\blog(?:s|ging|ger)?\b/i, 'What `print` shows is gone when the window is closed. A log keeps the time and the kind of each message.'],
    [/\bretr(?:y|ies)|\bagain when\b|try again/i, 'A busy service often answers a second later. A program that tries again needs no person for that.'], [/time ?outs?|time limit/i, 'Without a limit the program waits as long as the server says nothing, and nobody notices.'],
    [/\b(?:into|in|as) (?:a |an |one |its own )?functions?\b/i, 'A function can run again with other values, and a test can check it.'], [/\bstream/i, 'The first words appear after about a second, so nobody looks at an empty screen.'],
    [/\bcheck|validat|does not exist|not found|\b404\b|unknown/i, 'The caller reads what was wrong with the value, instead of an error from somewhere in the middle of the program.'], [/\b(?:web|rest) ?(?:service|api|app)|flask|fastapi|express\b/i, 'Other programs can use it with a web address now, and nobody has to install it.'],
    [/\b(?:keys?|passwords?|secrets?|tokens?|environment variables?)\b/i, 'A key in the code reaches everybody who gets the file, and Git keeps it even after you have deleted the line.'], [/\bjson\b/i, 'A program can read fields. It cannot read a sentence that looks different each time.'],
    [/\bmask/i, 'Names and addresses do not reach the model any more.'], [/\bsystem (?:message|prompt)\b/i, 'The system message holds for every question, so the rule stands there only once.'], [/\b(?:memory|chat|history|remember)/i, 'The model itself remembers nothing, so the program sends the earlier messages along with each question.'],
    [/\bask\b.*\b(?:user|person|input)|\binput\b/i, 'For another value you do not have to change the program any more.'], [/\bsave|\bfile\b|\bstore\b/i, 'What stands only on the screen is lost as soon as the window is closed.'],
  ];
  const reasonOf = v => { const r = REASONS.find(([re]) => re.test(wishOf(v))), n = notesOf(v); return r ? r[1] : n.length > 1 ? `\n\n${n.map(t => `- ${t}`).join('\n')}` : n[0] || ''; };
  const ELSEWISE = 'If you meant something else, say "Undo it", and then what should change instead.';
  const why = l => {
    const two = pair(l); if (!two) return nothing(l); const wish = wishOf(two.now), r = REASONS.find(([re]) => re.test(wish)), n = notesOf(two.now), lead = wish ? `You asked for it: "${wish}".` : 'You asked for it.';
    if (r) return `${lead} ${r[1]}`; if (n.length) return `${lead} ${n.length > 1 ? `The reasons, one by one:\n\n${n.map(t => `- ${t}`).join('\n')}` : n[0]}`; return `${lead} ${ELSEWISE}`;
  };
  const better = l => { const two = pair(l); if (!two) return nothing(l); const r = REASONS.find(([re]) => re.test(wishOf(two.now))), n = notesOf(two.now); return r ? `Yes. ${r[1]}` : n.length ? `I think so, for ${n.length > 1 ? 'these reasons' : 'this reason'}:\n\n${n.map(t => `- ${t}`).join('\n')}` : `That depends on what you need. The last wish was "${wishOf(two.now)}", and the ${nounOf(two.now)} does exactly that.${two.now.kind ? '' : ' "Review it" looks for weak points.'}`; };
  // yes = "Is the rest the same?", "Is that all?"; otherwise "Did you change anything else?"
  const others = (l, { yes }) => { const two = pair(l); if (!two) return nothing(l); const list = compared(two.old, two.now), s = sums(list); if (!list.length) return `${yes ? 'Yes' : 'No'}. Both versions are the same.`; const where = list.filter(x => x.places.some(h => fresh(h).length)).map(x => `${lineWord(x.places.flatMap(h => fresh(h).map(r => r[0])))}${x.file ? ` in \`${x.file}\`` : ''}`).join(', '); return `${yes ? 'Yes' : 'No, that was all'}. ${total(list)}${where ? ` New or different: ${where}.` : ''}${s.old || s.other ? '' : ' No old line is gone.'}`; };
  // does it still give the same result? A Python program runs in both versions, for the others the lines must do
  const result = v => { const O = F.programOut; if (!O || !v.p || v.p.lang !== 'python') return null; let r = null; try { r = O.run(v.p.code); } catch (e) { r = null; } return r && O.known(r) && (r.out || r.error) ? r : null; };
  const still = l => {
    const two = pair(l); if (!two) return `Yes. ${nothing(l).replace(/^Nothing yet: /, 'Nothing has been changed yet: ')}`; const a = result(two.old), b = result(two.now), O = F.programOut;
    const said = (r, was) => (r.error ? `it ${was ? 'stopped' : 'stops'} in line ${r.line} with \`${r.error}\`${r.out ? ` after this output:\n\n${O.printed(r.out)}` : '.'}` : `it ${was ? 'printed' : 'prints'}:\n\n${O.printed(r.out)}`);
    if (mainOf(two.now).lang !== mainOf(two.old).lang) return `It should: it is the same program, only in ${LANGUAGE[mainOf(two.now).lang] || mainOf(two.now).lang}. I run only Python in this chat${a && a.out ? `. The old version printed:\n\n${O.printed(a.out)}\n\nStart the new one once, and compare` : ', so start both once, and compare the results'}.`;
    if (a && a.out && !b && !/\bprint\(/.test(codeOf(two.now))) return `No. The new version has no \`print\` any more, so nothing appears on the screen. The old one printed:\n\n${O.printed(a.out)}`;
    if (a && b) return a.out === b.out && (a.error || '') === (b.error || '') ? `Yes. I ran both versions, and ${a.error ? `both stop with \`${b.error}\`.` : `both print the same:\n\n${O.printed(b.out)}`}` : `No. Before the change ${said(a, true)}\n\nNow ${said(b)}`;
    const list = compared(two.old, two.now), s = sums(list); if (!list.length) return 'Yes. Both versions are the same.'; const hand = two.now.kind === 'query' ? 'I cannot run it in this chat, so start both once, and compare the rows.' : 'I cannot run it in this chat, so start it once with a value whose result you know.';
    return s.old || s.other ? `${total(list)} So look at the lines that are different: "What did you change?" shows them. ${hand}` : `It should: no old line is gone, only ${many(s.now)} new ${s.now > 1 ? 'ones came' : 'one came'} in. ${hand}`;
  };
  // the old version again, with all its files
  const programText = v => { if (v.p || v.kind) return fence(v.blocks[0].lang, v.blocks[0].code); const t = v.said, from = Math.min(...[t.search(/^`[^`\n]+`[^\n]*\n+```/m), t.search(/^```/m)].filter(n => n >= 0)); return t.slice(from, t.lastIndexOf('\n```') + 4); };
  const undo = l => {
    const i = before(l, 0); if (i < 0) return l[0].own && !TAKENBACK.test(l[0].said) ? `This is the first version of the ${nounOf(l[0])}, so there is nothing to undo.` : `There is nothing to undo any more: this is the ${nounOf(l[0])} as it was at the beginning.`;
    let k = 0; if (TAKENBACK.test(l[0].said)) k = i - 1; const wish = wishOf(l[k]); return `Here is the ${nounOf(l[0])} as it was before${wish ? ` "${wish}"` : ''}:\n\n${programText(l[i])}`;
  };
  const start = l => { let i = 0; if (l[0].kind) l = l.filter((v, n) => !n || related(l[0], v)); while (l[i + 1] && related(l[i], l[i + 1])) i++; return sameCode(l[i], l[0]) ? 'Nothing has been changed yet: this is still the first version.' : `Here is the ${nounOf(l[0])} as it was at the beginning:\n\n${programText(l[i])}`; };
  const redo = l => { if (!TAKENBACK.test(l[0].said) || !l[1]) return ''; const wish = wishOf(l[1]); return `Here is the ${nounOf(l[0])} ${wish ? `with "${wish}" again` : 'as it was before you took the change back'}:\n\n${programText(l[1])}`; };
  const oldLine = (l, n) => { const i = before(l, 0); if (i < 0) return ''; const b = mainOf(l[i]), t = b.code.split('\n')[n - 1]; return t === undefined ? `The version before had only ${b.code.split('\n').length} lines.` : t.trim() ? `In the version before, line ${n} was:\n\n${fence(b.lang, t.trim())}` : `In the version before, line ${n} was empty.`; };

  /* ---------- which question is it? ---------- */
  const PROGRAM = '(?:version|program|code|script|one|function|service|query|statement|model|text|mail|e-?mail|file)', OLD = '(?:old|older|previous|last|earlier|former)', FIRST = '(?:original|first|initial|very first)';
  const TAIL = `(?: (?:exactly|here|there|now|just now|please|for me|to me|again|in (?:it|this|that|the (?:new )?${PROGRAM})|to (?:it|the ${PROGRAM})|(?:compared )?(?:to|with|from|since|than) (?:the |my )?(?:${OLD}|${FIRST}|my)(?: ${PROGRAM})?|by that|in (?:more )?detail|step by step|line by line|only|at all|then|before))*`;
  const NEW = '(?:new|changed|added|modified|different|other|edited|removed|deleted)', PART = '(?:lines?|parts?|pieces?|places?|blocks?|things?|code|lines? of code|statements?)', CHANGE = `(?:(?:last |new |latest )?(?:changes?|differences?|diff|modifications?|edits?|updates?)|${NEW} ${PART}|what (?:is|was|has|has been|you|you have) (?:new|changed|different|added|done|modified)|new or changed lines)`;
  const re = (...l) => new RegExp(`^(?:${l.join('|')})${TAIL}$`);
  const DID = '(?:change|changed|do|done|modify|modified|edit|edited|adjust|adjusted|alter|altered|fix|fixed|improve|improved)';
  const WHAT = re(`what (?:exactly )?(?:did|have|had) you (?:just |really |exactly |actually )?${DID}`, `what (?:has|was|is|got|are|were|have) (?:been |now |just )?(?:changed|new|different|modified)`, 'what changed', `what (?:is|are|was|were) (?:the |your )?(?:${CHANGE})`, `what do(?:es)? (?:the|these|this|your) (?:${CHANGE}) (?:do|mean)`,
    `(?:explain|describe|summari[sz]e|walk me through|go through|comment on) (?:me )?(?:to me )?(?:all |only )?(?:the |your |this |these |that |those |each |every )?(?:${CHANGE})`, `how (?:does|do|is|are) (?:the |these |this )?(?:${CHANGE}) (?:work|different)`, `(?:compare|diff)(?: (?:it|this|them|both|the two|the versions|both versions|the two versions|the new ${PROGRAM}|the ${PROGRAM}s|both ${PROGRAM}s))?(?: (?:with|to|and|against) (?:the |my )?(?:${OLD}|${FIRST}|my|the)(?: ${PROGRAM})?)?`,
    `how (?:does|do|is|are) (?:it|this|that|they|the new ${PROGRAM}|the two(?: ${PROGRAM}s)?) (?:differ|different)`, `what (?:is|are) the differences? between (?:the two|both|these two|those two|them|the old and (?:the )?new)(?: ${PROGRAM}s?)?`, 'i (?:do not|don\'t) (?:understand|get|see) (?:the |your |this )?(?:change|changes|difference|new lines?|new part)', `(?:the )?(?:changes|differences?)`);
  const SHOW = re(`(?:show|give|list|highlight|mark|name|print|point out|point me to)(?: me)?(?: again)? (?:only |just )?(?:all |only )?(?:the |your |each |every |these |those )?(?:${CHANGE})`, `(?:which|what) ${PART} (?:are|is|did you|have you|were|was|has|have)(?: been| you)? (?:new|changed?|different|added?|modif(?:y|ied)|edit(?:ed)?|touch(?:ed)?)`, `where (?:is|are|was|were) (?:the |your )?(?:${CHANGE})`, `where (?:exactly )?(?:did|have) you (?:change|changed|add|added|put)(?: (?:it|that|this|something|anything|them|the check|the new lines?|the change))?`, `only the ${NEW} (?:lines|part|code)`);
  const ADDED = re('what (?:exactly )?(?:did|have) you (?:just )?add(?:ed)?', 'what (?:has|was|is|got) (?:been )?added', '(?:which|what) lines (?:did|have) you add(?:ed)?'), GONE = re('what (?:exactly )?(?:did|have) you (?:just )?(?:remove|removed|delete|deleted|drop|dropped|take out|taken out|cut|throw away)', '(?:what|which lines?) (?:has|have|was|were|is|are|got) (?:been )?(?:removed|deleted|gone|missing now|dropped)', '(?:which|what) lines? (?:did|have) you (?:remove|removed|delete|deleted)', 'did you (?:remove|delete|drop|take out) (?:anything|something|any line|lines)');
  const COUNTS = re(`how many ${PART} (?:are|did you|have you|were|was|is|have been)(?: been)? (?:new|add|added|change|changed|different|remove|removed)`, 'how much (?:has changed|did you change|is new|is different)');
  const IT = '(?:that|this|it|these|those|them|so|the changes?|this change|that change|(?:these|those|the new) lines?|it like (?:that|this)|it (?:that|this) way)';
  const WHY = re(`why (?:did|have|do) you (?:do|done|make|made|change|changed|add|added|remove|removed|write|written|put|need)(?: ${IT})?(?: in| there)?`, `why (?:is|was|are|were) (?:${IT}) (?:needed|necessary|important|good|there|useful|required)`, `why (?:this|that|the|these|those|your) (?:changes?|new lines?|lines?)`, `what (?:is|are) (?:the |this |that |these |your )?(?:changes?|new lines?|new part|new code) (?:good )?for`, `what (?:is|was) the (?:reason|point|purpose|sense|benefit|advantage|use) (?:of|for|behind) (?:the |this |that |these |your )?(?:changes?|new lines?)`, `(?:is|was) (?:the|this|that) change (?:really )?(?:needed|necessary|important)`, `do i (?:really )?need (?:the|this|that|these) (?:changes?|new lines?)`);
  const BETTER = re(`(?:is|was) (?:it|this|that|the new ${PROGRAM}|the change) (?:really |any )?better(?: now)?`, `(?:why|how) is (?:it|this|that|the new ${PROGRAM}) better(?: now)?`, 'what is better(?: now)?', 'what do i gain(?: by (?:it|that|this))?');
  const ELSE = re('(?:did|have) you (?:also |by any chance )?(?:change|changed|touch|touched|modify|modified|do|done|break|broken) (?:anything|something|any other line|other lines|another line|any other part)(?: else)?', '(?:is|was|did|has) (?:there )?anything else (?:different|changed|change|new)');
  const REST = re('(?:is|are) (?:the rest|everything else|all the rest|the other (?:lines|parts)|the other part|all other lines) (?:the same|unchanged|untouched|as before|still the same|as it was|like before)', '(?:was|is) (?:that|this|it) (?:all|everything|the only change)(?: (?:that )?you (?:changed|did))?', '(?:are|were) (?:these|those|that) (?:all the changes|the only changes|all changes)', '(?:only|just) (?:that|this|these lines|those lines)');
  const RESULT = '(?:the )?(?:same(?: (?:thing|result|output|answer|values?|way|as before))?|as before|like before)';
  const STILL = re(`(?:does|will|would|do) (?:it|they|the program|the new ${PROGRAM}|both|both versions) (?:still |now )?(?:do|print|give|return|show|work|calculate|produce|behave|run)(?: ${RESULT})?`, `(?:is|are) the (?:results?|outputs?|answers?) (?:still )?(?:the same|different|as before|unchanged)`, '(?:did|does|has|will) (?:the )?(?:output|result|answer|behaviou?r)s? (?:change|changed)', '(?:did|does|will) (?:that|this|it|the change) change the (?:output|result|answer|behaviou?r)', 'does it still work');
  const SAME = /\b(?:same|still|both|before|different|unchanged|changed?)\b/;
  const UNDO = re(`undo(?: (?:it|that|this|(?:the|this|that|your) (?:last )?(?:change|step|wish|edit)))?`, 'revert(?: (?:it|that|this|(?:the|this|that|your) (?:last )?change))?', 'roll(?: it)? ?back', `(?:take|roll|turn|set|change|put|switch) (?:it|that|this|(?:the|this|that|your) (?:last )?change) back(?: to the ${OLD} ${PROGRAM})?`, `take back (?:it|that|this|(?:the|this|that|your) (?:last )?change)`, `(?:go |take me |bring me |get |switch |return |let us go |let's go |i want to go )?(?:one step |a step |one version )?back(?: to (?:the |my )?${OLD}(?: ${PROGRAM})?)?(?: one step| one version| a step)?`, 'one step back',
    `(?:show|give|bring|get|send)(?: me)?(?: back)? (?:the |my )?${OLD} ${PROGRAM}(?: back)?`, `(?:i |we )?(?:want|need|would like|prefer|liked|like|loved|take|can i have|can i get|let me have|can i see)(?: to have| back)? (?:the |my )?${OLD} ${PROGRAM}(?: back| more| better| instead)*`, `(?:the |my )?${OLD} ${PROGRAM} (?:was|is|looked|looks|seems|seemed) (?:much |a lot |far )?(?:better|nicer|good|fine|ok|clearer|simpler|easier|shorter)(?: to read| to understand)?`, `(?:i )?(?:do not|don't) (?:want|need|like) (?:the|this|that|your) (?:last )?changes?`, `(?:remove|delete|cancel|drop|forget|throw away|discard) (?:the|this|that|your) (?:last )?changes?`, `(?:do it )?without (?:the|this|that|your) (?:last )?change`, `(?:leave|keep|make|do|have) it (?:as|like|the way) it was`, 'as it was', 'like before', '(?:make|do) it (?:like|as) before', `(?:the |my )?${OLD} (?:version|program|code)`);
  const START = re(`(?:undo|revert|remove|take back|cancel|discard|drop) (?:everything|it all|all(?: of)?(?: (?:it|them|the changes|your changes|these changes|changes))?)`, `(?:go |take me |bring me |get |switch |return |let us go |let's go )?back to (?:the |my )?(?:${FIRST}(?: ${PROGRAM})?|beginning|start|my (?:own )?${PROGRAM})`, `(?:show|give|bring|get)(?: me)?(?: back)? (?:the |my )?${FIRST}(?: ${PROGRAM})?(?: back)?`, `(?:i |we )?(?:want|need|would like|prefer|liked|can i have|can i get|let me have|can i see)(?: to have| back)? (?:the |my )?${FIRST} ${PROGRAM}(?: back| more| better)*`, `(?:the |my )?${FIRST} (?:version|program|code)(?: (?:was|is|looked) (?:much )?(?:better|nicer|clearer|simpler|easier))?`, `how did (?:it|the ${PROGRAM}|my ${PROGRAM}) look(?: like)? (?:at the beginning|in the beginning|originally|at the start|at first)`, 'as it was (?:at|in) the (?:beginning|start)');
  const REDO = re('redo(?: (?:it|that|the change))?', 'undo the undo', `(?:back to |show me |give me |i want |take |use )?(?:the )?new(?:er|est)? ${PROGRAM}(?: (?:again|back|was better|is better))*`, '(?:bring|put|get) (?:it|that|the change|the changes) back(?: in)?', '(?:no )?(?:do|make) the change again');
  const LINE = /^(?:what (?:was|were|did)|how did|show me) (?:the )?(old )?line (\d{1,3})( (?:look(?: like)? )?(?:before|earlier|in the old version|originally))?$/;
  const LEAD = /^(?:(?:ok(?:ay)?|and|so|then|now|but|well|please|hmm*|wait|sorry|oh|ah|no|yes|good|great|thanks|thank you|just|also|can you|could you|would you|will you|i want you to|tell me|i want to know|i would like to know|do you know|can i ask|actually|maybe)\s+)*/;
  const norm = raw => String(raw || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\bwhat's\b/g, 'what is').replace(/\bi'd\b/g, 'i would').replace(/["“”`*]/g, '').replace(/[?!.,;:()]+/g, ' ').replace(/\s+/g, ' ').trim().replace(LEAD, '').trim();
  // words that only a program has: such a question may also come after another topic
  const NAMED = /\b(?:lines?|code|programs?|scripts?|functions?)\b/;
  // => [kind, option] or null
  const wanted = raw => {
    const s = String(raw || ''); if (s.length > 140 || /\n|```/.test(s.trim())) return null; const q = norm(s); let m; if (!q) return null;
    if ((m = LINE.exec(q))) return m[1] || m[3] ? ['line', +m[2]] : null;
    for (const [kind, x, opt] of [['start', START], ['undo', UNDO], ['redo', REDO], ['what', COUNTS, { count: true }], ['what', ADDED, { added: true }], ['what', GONE, { gone: true }], ['what', SHOW, { show: true }], ['what', WHAT, { why: /^(?:explain|describe|summari|walk|go through|comment|i )/.test(q), both: /\b(?:two|both|them|they)\b/.test(q) }], ['rest', ELSE, {}], ['rest', REST, { yes: true }], ['better', BETTER], ['why', WHY], ['still', STILL]]) if (x.test(q)) return kind === 'still' && !SAME.test(q) ? null : [kind, opt];
    return null;
  };
  // questions about a change, and not the way back: they leave the chat where it was
  const BACKWARD = /^(?:undo|start|redo)$/, talk = raw => { const w = wanted(raw); return !!w && !BACKWARD.test(w[0]); };
  F.aboutChange = raw => !!wanted(raw);
  // is this question and this answer one of ours? Then the next wish does not have to see them
  const OURS = /^(?:The last wish was "|You asked for it|Nothing (?:yet|has been changed)|(?:Yes|No)[.,] |It should: |In the version before|I think so, for |That depends on what you need\. The last wish|They are two different programs|(?:[A-Z][a-z]+|\d+) (?:old )?(?:lines?|sentences?) (?:is|are|only) |"[^"\n]+" (?:became|is new|is gone|are new|are gone))/;
  F.changeTalk = (question, answer) => talk(question) && OURS.test(answer);

  const answer = (raw, hist) => {
    if (!hist || !hist.length) return ''; const w = wanted(raw); if (!w) return ''; const l = versions(hist); if (!l.length) return ''; const [kind, opt] = w, v = l[0], own = NAMED.test(norm(raw));
    // "it" is the program only while the chat still speaks about it
    if (v.gap > (own ? 3 : 0)) return '';
    // js/fakellm-datamodel-chat.js takes a step back itself, and "Undo it" after a DELETE speaks about the rows
    const writes = x => !!x.kind && /^\s*(?:DELETE|UPDATE|INSERT|MERGE|UPSERT)\b/i.test(x.blocks[0].code);
    if (BACKWARD.test(kind) && v.kind && (v.blocks[0].lang === 'cds' || ((writes(v) || (l[1] && writes(l[1]) && /^\s*SELECT\s+(?:COUNT|\*)/i.test(v.blocks[0].code))) && !/\b(?:change|version|query|statement|old|original)\b/.test(norm(raw))))) return '';
    if (kind === 'redo') return redo(l); if (kind === 'line') return oldLine(l, opt); if (kind === 'undo') return undo(l); if (kind === 'start') return start(l);
    // "Why did you do that?" speaks about the last answer
    if ((kind === 'why' || kind === 'better') && !v.last && !/\b(?:changes?|lines?|version)\b/.test(norm(raw))) return '';
    if (kind === 'what') return what(l, opt); return { why, better, rest: others, still }[kind](l, opt);
  };
  const next = F.programNext; F.programNext = (raw, hist) => answer(raw, hist) || next(raw, hist);

  /* ---------- the same for a mail or another text ---------- */
  // question and answer, the newest first, without the questions about a change and the small remarks
  const turns = l => { const out = []; for (let i = l.length - 1; i > 0; i--) if (l[i].role === 'assistant' && l[i - 1].role === 'user') { const q = textOf(l[i - 1]); if (!talk(q) && !(F.isRemark && F.isRemark(q))) out.push({ q, a: textOf(l[i]) }); i--; } return out; };
  // "Shorter", "Make it Tuesday", "In German": wishes that turn the last answer into another version of it
  const STYLE = /^(?:(?:please|now|and|then|ok|but|can you|could you|a (?:bit|little)|much|even|slightly) )*(?:shorter|longer|simpler|clearer|better|nicer|friendlier|funnier|politer|warmer|formal|informal|casual|more|less|fewer|without|with|in (?!which|what)|into|as (?:an?|bullet)|at |on |make|change|replace|add|remove|delete|drop|cut|use|put|write it|rewrite|rephrase|reword|translate|turn|convert|sort|shorten|expand|extend|improve|correct|fix|start|begin|end|sign|mention|include|say|rename|move|swap|leave out|skip)\b/i;
  const wordsOf = t => t.toLowerCase().match(/[a-zäöüß]{3,}|\d+/g) || [];
  const isVersion = (n, o) => {
    if (!o || n.a.length < 20 || o.a.length < 20 || F.weakAnswer(n.a) || F.weakAnswer(o.a)) return false; const x = wordsOf(n.a), y = wordsOf(o.a), [s, big] = x.length < y.length ? [x, new Set(y)] : [y, new Set(x)];
    return s.filter(w => big.has(w)).length >= s.length / 2 || (STYLE.test(n.q) && n.q.length < 90 && /^\*\*Subject:/.test(n.a) === /^\*\*Subject:/.test(o.a));
  };
  // the turn before this one, or -1. After "Undo it" the text is an older one again
  const beforeText = (l, i) => { let k = i; const w = wanted(l[i].q); if (w && BACKWARD.test(w[0])) { const j = l.findIndex((x, n) => n > i && x.a.trim() === l[i].a.trim()); if (j > 0) k = j; } return isVersion(l[k], l[k + 1]) ? k + 1 : -1; };
  const sentences = t => t.replace(/```[\s\S]*?```/g, ' ').split('\n').map(x => x.trim()).filter(Boolean).flatMap(x => (/^(?:[-*|#]|\d+\.)/.test(x) ? [x] : x.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ"“¿¡])/)));
  const say = t => `"${t.replace(/\*\*/g, '').replace(/^[-*] /, '').replace(/"/g, "'").slice(0, 160)}"`;
  const CORRECTED = /\n\n\*\*What I changed\*\*\n+([\s\S]+)$/;
  const LANG = /\b(?:in|into|to) (german|french|spanish|hindi|italian|japanese|english)\b/i;
  const textWhat = (l, i, ask) => {
    const n = l[0], o = l[i], wish = n.q.length < 90 && !/\n/.test(n.q) ? n.q.trim().replace(/[.!?]+$/, '') : '', lead = wish ? `The last wish was "${wish}". ` : ''; const tongue = LANG.exec(n.q); if (tongue) return `${lead}Only the language: the text says the same in ${tongue[1][0].toUpperCase()}${tongue[1].slice(1).toLowerCase()}.`;
    const all = places(sentences(o.a).join('\n'), sentences(n.a).join('\n')), swaps = new Map(), rows = []; let other = 0;
    all.forEach(h => {
      const was = new Set([...h.was.values()]); h.old.filter(x => !was.has(x)).forEach(x => { if (!ask.added) rows.push(`Gone: ${say(x[1])}`); });
      h.now.filter(x => x[1].trim()).forEach(([k, t]) => { const a = h.was.get(k); if (!a) { if (!ask.gone) rows.push(`New: ${say(t)}`); return; } other++; const d = pieces(a[1], t); if (!d) rows.push(`${say(a[1])} became ${say(t)}`); else { const key = d.more ? `${and(d.more.map(say))} ${d.more.length > 1 ? 'are' : 'is'} new` : d.less ? `${and(d.less.map(say))} ${d.less.length > 1 ? 'are' : 'is'} gone` : `${say(d.was)} became ${say(d.now)}`; swaps.set(key, (swaps.get(key) || 0) + 1); } });
    });
    const small = [...swaps].map(([k, c]) => `${k}${c > 1 ? `, in ${many(c)} places` : ''}`), size = t => wordsOf(t).length;
    if (!rows.length && small.length === 1) return `${lead}${small[0]}. The rest is as it was.`; const list = [...small, ...rows]; if (!list.length) return `${lead}${ask.gone ? 'Nothing is gone' : ask.added ? 'Nothing is new' : 'No sentence is different'}.`;
    if (rows.length > 7 || (rows.length > 4 && rows.length > 1.2 * sentences(n.a).length)) return `${lead}I wrote it new, so a comparison sentence by sentence does not help. It has about ${size(n.a)} words now, and it had about ${size(o.a)} before. With "Undo it" you get the old text back.`;
    return `${lead}These places are different:\n\n${list.map(t => `- ${t}`).join('\n')}\n\nThe rest is as it was. With "Undo it" you get the old text back.`;
  };
  const textAnswer = (raw, hist) => {
    const w = wanted(raw); if (!w || !hist || !hist.length) return ''; const [kind, opt] = w, l = turns(hist.filter(m => m && /^(?:user|assistant)$/.test(m.role))); if (!l.length || /```/.test(l[0].a) || NAMED.test(norm(raw))) return ''; const mended = CORRECTED.exec(l[0].a);
    // a text of the person that was corrected
    if (mended) { const own = String((F.splitAsk && (F.splitAsk(l[0].q) || {}).text) || l[0].q.replace(/^[^:\n]{3,60}:\s*/, '')).trim(); if (kind === 'what' || kind === 'rest') return `Only these words:\n\n${mended[1].trim()}\n\nThe rest is as you wrote it.`; if (kind === 'why') return 'They had a mistake in spelling or grammar. The meaning of your text is the same as before.'; return kind === 'better' ? 'Yes: the mistakes are gone, and it still says the same.' : BACKWARD.test(kind) ? `This is your own text again:\n\n${own}` : ''; }
    const i = beforeText(l, 0); if (i < 0) return kind === 'undo' && /^\*\*Subject:/.test(l[0].a) ? 'This is the first version of the mail, so there is nothing to undo.' : kind === 'what' && /^\*\*Subject:/.test(l[0].a) ? 'Nothing yet: this is the first version of the mail.' : '';
    if (kind === 'undo') return l[i].a; if (kind === 'start') { let k = i; while (isVersion(l[k], l[k + 1])) k++; return l[k].a; } if (kind === 'redo') return BACKWARD.test((wanted(l[0].q) || [''])[0]) && l[1] ? l[1].a : '';
    if (kind === 'what' || kind === 'rest') return textWhat(l, i, opt); if (kind === 'why') return `You asked for it: "${l[0].q.trim().slice(0, 90).replace(/[.!?]+$/, '')}". ${ELSEWISE}`; return '';
  };
  const follow = F.followUp; F.followUp = (raw, opt = {}) => (wanted(raw) ? F.programNext(raw, opt.history) || textAnswer(raw, opt.history) : '') || follow(raw, opt);
})();
