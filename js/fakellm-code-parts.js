/* More changes of a pasted program: "Put it into a function" for JavaScript and for loops over numbers, "Use orders.csv
   instead" for values that stand in the code, the first rows and the order where js/fakellm-code-more.js has no way. */
(() => {
  const F = FakeLLM, X = F.programKit, V = F.changeKit, M = F.moreKit;
  const { tick, and, cap, pieces } = F.codeKit, { kindOf, filesOf, insideOf, isVerb, uniq, esc } = X;
  const { edit, addPy, addJs, block, inStyle, isDef, reply, shift, top } = V, { ownFns, small } = M;

  const py = p => p.lang === 'python', js = p => p.lang === 'javascript' && p.rd.lang !== 'java';
  const text = (r, p) => p.code.split('\n').slice(r.a - 1, block(r, p).b).join('\n');
  const serves = p => ['web', 'mcp', 'page', 'test'].includes(kindOf(p)) || /\bdocument\.|\bwindow\.|\bsap\.ui\b|\bcds\b|createServer\(/.test(p.code);
  const steps = p => top(p).filter(r => !isDef(r));
  const single = n => n.replace(/ies$/, 'y').replace(/(?:(s|x|ch|sh)es|s)$/, '$1');

  /* ---------- put it into a function ---------- */
  const imports = p => { const l = p.rd.rows.filter(r => r.imports); return l.length ? p.code.split('\n').slice(0, Math.max(...l.map(r => r.b))).join('\n') : ''; };
  const parts = (...l) => l.filter(Boolean).join('\n\n');
  const OUTSIDE = names => `${cap(and(names.map(tick)))} ${names.length > 1 ? 'come' : 'comes'} from outside now, so you can use the function with other values, too.`;

  // one question to a model: the text of the question becomes the parameter
  const askFunction = (p, l) => {
    const asked = V.askedIn(p), last = l[l.length - 1], shown = last && /^console\.log\(([\s\S]+)\);?$/.exec(last.t);
    if (!asked || asked.v || asked.list.length !== 1 || !shown) return '';
    const { raw, n } = asked.list[0], from = l.findIndex(r => text(r, p).includes(raw)); if (from < 0 || from === l.length - 1) return '';
    const body = l.slice(from, -1).map(r => text(r, p).split(`${n}: ${raw}`).join(n).split(raw).join(n)), once = l.slice(0, from).map(r => text(r, p));
    const code = parts(imports(p), once.join('\n'), `async function ask(${n}) {\n${shift([...body, `return ${shown[1]};`].join('\n'), '  ')}\n}`, `console.log(await ask(${raw}));`);
    return reply('Here is the program with the function `ask`', p, code, [OUTSIDE([n]), once.length > 0 && 'What is needed only once stands above the function, so it is not made again at each call.']);
  };

  // the list at the beginning becomes the parameter, the rest goes into the function
  const listFunction = (p, l) => {
    const data = /^(?:const|let)\s+(\w+)\s*(?::[^=]+)?=\s*[[{]/.exec(l[0].t); if (!data || l.length < 2) return '';
    const n = data[1], rest = l.slice(1), end = rest[rest.length - 1], logs = /^console\.log\(/.test(end.t), wait = rest.some(r => /\bawait\b/.test(text(r, p)));
    const made = rest.slice(0, -1).map(r => (/^(?:const|let)\s+(\w+)\s*(?::[^=]+)?=/.exec(r.t) || [])[1]).filter(Boolean), used = logs ? made.filter(x => new RegExp(`\\b${esc(x)}\\b`).test(end.t.replace(/'[^']*'|"[^"]*"/g, ''))) : [];
    let name, body, after;
    if (used.length === 1) {
      name = `get${cap(used[0])}`; body = rest.slice(0, -1).map(r => text(r, p)); const only = new RegExp(`^(?:const|let)\\s+${esc(used[0])}\\s*(?::[^=]+)?=\\s*`);
      if (only.test(body[body.length - 1])) body[body.length - 1] = body[body.length - 1].replace(only, 'return '); else body.push(`return ${used[0]};`);
      after = `const ${used[0]} = ${wait ? 'await ' : ''}${name}(${n});\n${text(end, p)}`;
    } else { name = `print${cap(n)}`; body = rest.map(r => text(r, p)); after = `${wait ? 'await ' : ''}${name}(${n});`; }
    if (new RegExp(`\\b${name}\\b`).test(p.code)) return '';
    const code = parts(imports(p), text(l[0], p), `${wait ? 'async ' : ''}function ${name}(${n}) {\n${shift(body.join('\n'), '  ')}\n}`, after);
    return reply(`Here is the program with the function ${tick(name)}`, p, inStyle(p, code), [OUTSIDE([n]), used.length === 1 && 'The function calculates and gives the result back, and only the last line prints. So it can be tested, and it can be used for something else, too.']);
  };

  // for i in range(1, 11): … gets the last number as its parameter
  const loopFunction = p => {
    const l = steps(p), r = l[0]; if (l.length !== 1 || !/^for\b/.test(r.t)) return ''; const m = /\brange\(\s*(?:(\d+)\s*,\s*)?(\d+)\s*\)/.exec(r.t); if (!m) return '';
    const c = p.code, name = /fizz/i.test(c) ? 'fizz_buzz' : /% 2 == 0/.test(c) ? 'show_even_numbers' : /% 2 (?:== 1|!= 0)/.test(c) ? 'show_odd_numbers' : 'show_numbers', n = m[1] ? 'last' : 'count';
    const body = text(r, p).replace(m[0], () => (m[1] ? `range(${m[1]}, ${n} + 1)` : `range(${n})`)), code = `${parts(imports(p), '')}${imports(p) ? '\n\n\n' : ''}def ${name}(${n}):\n${shift(body, '    ')}\n\n\nif __name__ == "__main__":\n    ${name}(${m[1] ? Number(m[2]) - 1 : m[2]})`;
    return reply(`Here is the program with the function ${tick(name)}`, p, code, [OUTSIDE([n]), m[1] && `\`range\` stops before its end, so \`${n} + 1\` is needed for the last number.`, '`if __name__ == "__main__":` runs only when you start the file. When another program imports the function, nothing starts by itself.']);
  };
  const intoFunction = p => {
    if (ownFns(p).length || p.rd.C.cls.length || serves(p)) return ''; if (py(p)) return loopFunction(p); if (!js(p)) return '';
    const l = steps(p); return l.length < 2 ? '' : askFunction(p, l) || listFunction(p, l);
  };

  /* ---------- the values come from a file ---------- */
  const FILE = /^(?:(?:please|can you|now|and|also) )*(?:use|read|take|load|open|with|from)\s+(?:(?:it|the values?|the data|them) from )?(?:the (?:file|table|pdf|document) )?[`"']?([\w/-]+\.(csv|xlsx?|json|txt|pdf|docx?|md))[`"']?(?: instead| now)?$/i;
  const fileIn = q0 => { const m = FILE.exec(q0.trim().replace(/[.!?]+$/, '')); return m && { file: m[1], ext: m[2].toLowerCase() }; };
  const readsPy = (n, kind, numbers, { file, ext }) => {
    const col = single(n), open = `with open("${file}"${ext === 'csv' ? ', newline=""' : ''}, encoding="utf-8") as f:`, each = numbers.map(k => `for ${col} in ${n}:\n    ${col}["${k}"] = float(${col}["${k}"])`).slice(0, 1).join('\n');
    if (ext === 'json') return { t: `${open}\n    ${n} = json.load(f)`, lib: 'import json' };
    if (ext === 'csv') return { t: kind === 'row' ? `${open}\n    ${n} = list(csv.DictReader(f))${each ? `\n${each}` : ''}` : `${open}\n    ${n} = [${kind === 'number' ? `float(row["${col}"])` : `row["${col}"]`} for row in csv.DictReader(f)]`, lib: 'import csv' };
    if (/^xls/.test(ext)) return { t: `${n} = pd.read_excel("${file}")${kind === 'row' ? '.to_dict("records")' : `["${col}"].tolist()`}`, lib: 'import pandas as pd' };
    return /txt|md/.test(ext) && kind !== 'row' ? { t: `${open}\n    ${n} = ${kind === 'number' ? '[float(line) for line in f if line.strip()]' : 'f.read().splitlines()'}`, lib: '' } : null;
  };
  const readsJs = (n, kind, numbers, { file, ext }) => {
    const col = single(n), whole = `readFileSync('${file}', 'utf8')`;
    if (ext === 'json') return { t: `const ${n} = JSON.parse(${whole});` };
    if (ext === 'csv') return { t: `const ${n} = parse(readFileSync('${file}'), { columns: true${kind === 'text' ? '' : ', cast: true'} })${kind === 'row' ? '' : `.map((row) => row.${col})`};`, csv: true };
    return /txt|md/.test(ext) && kind !== 'row' ? { t: `const ${n} = ${whole}.split('\\n').filter(Boolean)${kind === 'number' ? '.map(Number)' : ''};` } : null;
  };
  const fromFile = (q0, p) => {
    const to = fileIn(q0); if (!to || filesOf(p).length || serves(p) || !(py(p) || js(p))) return '';
    const l = steps(p).filter(r => /^(?:const |let )?\w+\s*(?::[^=]+)?=\s*\[\s*[^\]\s]/.test(r.t) && !/\bfor\b|=>/.test(r.t)); if (l.length !== 1) return '';
    const n = /^(?:const |let )?(\w+)/.exec(l[0].t)[1], list = l[0].t.slice(l[0].t.indexOf('[')), row = /^\[\s*\{/.test(list); if (/messages|history|tools|columns|headers/i.test(n) || !row && !/^\[\s*(?:-?\d|["'])/.test(list)) return '';
    const kind = row ? 'row' : /^\[\s*-?\d/.test(list) ? 'number' : 'text', numbers = row ? uniq([...(list.split('}')[0].matchAll(/["']?(\w+)["']?\s*:\s*-?\d/g))].map(m => m[1])).filter(k => !/^id$/i.test(k)) : [];
    const x = (py(p) ? readsPy : readsJs)(n, kind, numbers, to); if (!x) return ''; const E = edit(p.code); E.put(block(l[0], p), inStyle(p, x.t)); let code = E.done();
    if (py(p)) code = x.lib ? addPy(code, x.lib) : code; else { code = addJs(code, 'readFileSync', 'node:fs'); if (x.csv) code = addJs(code, 'parse', 'csv-parse/sync'); }
    const heads = /csv|xls/.test(to.ext) && (row ? `The first line of the file must hold the names of the columns${numbers.length ? `, for example ${tick(numbers[0])}` : ''}.` : `The column in the file must have the heading ${tick(single(n))}. When it has another one, change the name in the program.`);
    return reply(`Here is the program with the ${row ? 'rows' : 'values'} of ${tick(to.file)}`, p, code, [heads, to.ext === 'csv' && kind !== 'text' && (py(p) ? 'A CSV file holds only texts. `float(…)` makes numbers of them.' : '`cast: true` makes numbers of the texts that look like numbers.'), x.csv && 'The reader comes with `npm install csv-parse`.']);
  };

  /* ---------- the first entries, the order ---------- */
  const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const firstOnes = (q, p) => {
    const m = /\b(?:first|top|last|only|to|best|largest|biggest)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/.exec(q), n = m && Number(COUNT[m[1]] || m[1]); if (!n || !py(p)) return ''; const E = edit(p.code);
    const head = p.rd.rows.find(r => /\.head\(\s*\d*\s*\)/.test(r.t)); if (head) { E.put(head, E.raw(head).replace(/\.head\(\s*\d*\s*\)/, `.head(${n})`)); return reply(`Here is the program with only the first ${n}`, p, E.done(), [`${tick(`head(${n})`)} gives the first ${n} rows of the table.`]); }
    const plot = p.rd.rows.map(r => /^\w+\s*=\s*(\w+)\.plot\(|^(\w+)\.plot\(/.exec(r.t)).find(Boolean), v = plot && (plot[1] || plot[2]), made = v && p.rd.rows.find(r => new RegExp(`^${esc(v)}\\s*=[\\s\\S]*\\.sort_values\\(\\s*\\)$`).test(r.t)); if (!made) return '';
    E.put(made, `${E.raw(made)}.tail(${n})`); return reply(`Here is the program with only the ${n} largest values`, p, E.done(), [`The values are sorted from small to large, so ${tick(`tail(${n})`)} gives the largest ones. With ${tick(`head(${n})`)} you get the smallest ones.`]);
  };
  const eachInOrder = (q, p) => {
    const r = js(p) && !/\bby\b/.test(q) && steps(p).find(x => /^(\w+)\.forEach\(/.test(x.t)); if (!r) return ''; const n = /^\w+/.exec(r.t)[0], list = steps(p).find(x => new RegExp(`^(?:const|let)\\s+${esc(n)}\\s*(?::[^=]+)?=\\s*\\[\\s*["'\\d]`).test(x.t)); if (!list) return '';
    const down = /\b(?:desc\w*|largest|biggest|highest|down|reverse|backwards|z to a)\b/.test(q), num = /=\s*\[\s*-?\d/.test(list.t), [a, b] = down ? ['b', 'a'] : ['a', 'b'], E = edit(p.code);
    E.put(r, E.raw(r).replace(`${n}.forEach(`, () => `[...${n}].sort((a, b) => ${num ? `${a} - ${b}` : `${a}.localeCompare(${b})`}).forEach(`));
    return reply(`Here is the program in ${down ? 'descending' : 'ascending'} order`, p, E.done(), [num ? 'Without the function in the brackets `sort` compares numbers like texts, and 100 comes before 20.' : '`localeCompare` compares two texts like a dictionary does, also with ä or é.', '`[...list]` makes a copy, because `sort` changes the list itself.']);
  };

  /* ---------- ask the person: the end of a range, the texts of a list ---------- */
  const askRange = p => {
    const l = steps(p).filter(r => /\brange\(\s*(?:\d+\s*,\s*)?\d+\s*\)/.test(r.t)); if (l.length !== 1 || /\binput\(/.test(p.code)) return ''; const m = /\brange\(\s*(?:(\d+)\s*,\s*)?(\d+)\s*\)/.exec(l[0].t), E = edit(p.code), n = /\bcount\b/.test(p.code) ? 'limit' : 'count';
    E.put(l[0], `${n} = int(input("${m[1] ? 'Up to which number? ' : 'How many? '}"))\n${E.raw(l[0]).replace(m[0], () => (m[1] ? `range(${m[1]}, ${n} + 1)` : `range(${n})`))}`);
    return reply('Here is the program that asks the person', p, E.done(), ['`input` always gives a text. `int(…)` makes a number of it, and stops with a `ValueError` when somebody types a letter.']);
  };
  const askTexts = p => {
    const m = /\bfor (\w+) in (\[\s*(?:"[^"]*"|'[^']*')(?:\s*,\s*(?:"[^"]*"|'[^']*'))+\s*\])/.exec(p.code); if (!m || /\binput\(/.test(p.code) || p.code.split(m[2]).length !== 2) return ''; const r = p.rd.rows.find(x => x.t.includes(m[2])); if (!r) return '';
    const f = p.rd.C.fns.map(x => insideOf(x, p)).find(x => x && x.body.includes(r)), at = f ? f.body[0] : r, n = m[1].length > 2 ? `${m[1]}s` : /\bask\w*\(|question/i.test(p.code) ? 'questions' : 'values', E = edit(p.code); if (new RegExp(`\\b${n}\\b`).test(p.code)) return '';
    const line = `${E.pad(at)}${n} = input("${cap(n)}, with commas in between: ").split(",")`, put = E.raw(r).replace(m[2], () => n); if (at === r) E.put(r, `${line}\n${put}`); else { E.above(at, line); E.put(r, put); }
    return reply('Here is the program that asks the person', p, E.done(), [`\`split(",")\` makes a list of the text: "A,B" becomes \`["A", "B"]\`.`]);
  };

  /* ---------- another text: Change the question to "What is CAP?" ---------- */
  const STR = `("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*')`;
  const CHANGE = /^(?:change|set|replace|put|update|turn|let)\s+(?:the |my |its |this |your )?([a-z][\w ]{1,28}?)\s+(?:to|into|by|with|be)\s*:?\s+(.+)$/i, OTHER = /^(?:use|take|try|ask)\s+(?:it |the model |(?:the|this|another) (?:question|prompt|text) )?:?\s*(["'`])(.+)\1(?:\s+(?:as (?:the )?(?:question|prompt|text|input)|instead))?$/i;
  const ASKED = /^(?:(?:user |first )?(?:question|prompt|message|text|input|request))$/i, SYSTEM = /^(?:system (?:message|prompt|text|role|instruction)|role|instructions?)$/i;
  const NAMED = n => new RegExp(`(?<![\\w.])["']?${esc(n)}["']?\\s*(?:=(?!=)|:)\\s*${STR}`), ROLE = r => new RegExp(`["']?role["']?\\s*:\\s*["'](?:${r})["']\\s*,\\s*["']?content["']?\\s*:\\s*${STR}`);
  const SYSTEMS = [ROLE('system|developer'), new RegExp(`\\bSystemMessage\\(\\s*(?:content\\s*=\\s*)?${STR}`), new RegExp(`\\(\\s*["'](?:system|developer)["']\\s*,\\s*${STR}`), NAMED('system'), NAMED('system_prompt'), NAMED('systemPrompt'), NAMED('instructions')];
  // the statement in which the text stands, and the text itself with its quotation marks
  const textAt = (kind, p) => {
    const E = edit(p.code), fns = ownFns(p), n = kind.trim().toLowerCase(), names = [n.replace(/\s+/g, '_'), n.replace(/\s+(.)/g, (x, a) => a.toUpperCase())];
    const all = SYSTEM.test(n) ? SYSTEMS : [...names.map(NAMED), ...(ASKED.test(n) ? [NAMED('question'), NAMED('prompt'), NAMED('query'), NAMED('text'), NAMED('topic'), fns.length && new RegExp(`(?<!def |function )\\b(?:${fns.map(esc).join('|')})\\(\\s*${STR}`), ROLE('user'), new RegExp(`\\b(?:User|Human)Message\\(\\s*(?:content\\s*=\\s*)?${STR}`), new RegExp(`\\(\\s*["'](?:user|human)["']\\s*,\\s*${STR}`), new RegExp(`\\.(?:invoke|stream|predict|complete|generate)\\(\\s*${STR}`), NAMED('contents'), NAMED('input')] : [])].filter(Boolean);
    for (const re of all) { const l = []; for (const r of p.rd.rows) { if (r.imports || l.some(x => x.r.a <= r.a && x.r.b >= r.b)) continue; const t = E.raw(r), m = re.exec(t); if (m && !/\{\{?\??\w+\}?\}|\$\{/.test(m[1])) l.push({ r, t, at: m.index + m[0].length - m[1].length, old: m[1] }); } if (l.length) return { ...l[0], E, n: l.length }; }
    return null;
  };
  const newText = (q0, p) => {
    const m = CHANGE.exec(q0), o = !m && OTHER.exec(q0); if (!m && !o) return ''; const kind = m ? m[1] : 'question'; let to = (m ? m[2] : o[2]).trim(); const quoted = /^(["'`])(.+)\1$/.exec(to);
    if (quoted) to = quoted[2]; else if (/\?\s*$/.test(p.said || '') && /^(?:what|how|why|who|when|where|which|can|is|are|do|does)\b/i.test(to)) to = `${to}?`;
    if (!quoted && !o && (/^(?:-?\d[\d.,]*%?|true|false|none|null)$/i.test(to) || /^(?:gpt|claude|gemini|mistral|anthropic)/i.test(to) || /\.\w{2,5}$/.test(to) || !(ASKED.test(kind) || SYSTEM.test(kind) || to.split(' ').length < 6))) return '';
    const x = textAt(kind, p); if (!x) return ''; const was = x.old.slice(1, -1); if (was === to) return `That stands there already, in line ${x.r.a}: ${tick(x.old)}`;
    let c = x.old[0]; if (to.includes(c)) { const d = c === '"' ? "'" : '"'; if (to.includes(d)) to = to.split(c).join(`\\${c}`); else c = d; }
    x.E.put(x.r, x.t.slice(0, x.at) + c + to + c + x.t.slice(x.at + x.old.length));
    return reply(`Here is the program with the new ${SYSTEM.test(kind) ? 'system message' : kind.trim().toLowerCase()}`, p, x.E.done(), [x.n > 1 && `The program has ${x.n} of them. This is the first one; the others stay as they are.`]);
  };

  /* ---------- send the result to Teams, to Slack or by e-mail ---------- */
  const SEND = /^(?:send|post|mail|e-?mail|forward|push|write)\b.*\b(teams|slack|e-?mails?|mail|outlook)\b/;
  const PLACE = { teams: 'to Teams', slack: 'to Slack', mail: 'by e-mail' };
  const SENDER = {
    teams: { py: ['send_to_teams', ['import os', 'import requests'], 'def send_to_teams(text):\n    card = {\n        "type": "AdaptiveCard",\n        "version": "1.4",\n        "body": [{"type": "TextBlock", "text": text, "wrap": True}],\n    }\n    body = {\n        "type": "message",\n        "attachments": [\n            {"contentType": "application/vnd.microsoft.card.adaptive", "content": card}\n        ],\n    }\n    response = requests.post(os.environ["TEAMS_WEBHOOK"], json=body, timeout=30)\n    response.raise_for_status()'],
      js: ['sendToTeams', [], "async function sendToTeams(text) {\n  const body = [{ type: 'TextBlock', text, wrap: true }];\n  const content = { type: 'AdaptiveCard', version: '1.4', body };\n  const contentType = 'application/vnd.microsoft.card.adaptive';\n  const response = await fetch(process.env.TEAMS_WEBHOOK, {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify({ type: 'message', attachments: [{ contentType, content }] }),\n  });\n  if (!response.ok) throw new Error(`Teams answered with ${response.status}`);\n}"],
      note: 'The address comes from Teams: open **Workflows** there, take the template "Send webhook alerts to a channel", choose the channel and copy the address at the end. Put it into the environment variable `TEAMS_WEBHOOK`. Whoever knows it can write into the channel, so it belongs into no file in Git.' },
    slack: { py: ['send_to_slack', ['import os', 'import requests'], 'def send_to_slack(text):\n    body = {"text": text}\n    response = requests.post(os.environ["SLACK_WEBHOOK"], json=body, timeout=30)\n    response.raise_for_status()'],
      js: ['sendToSlack', [], "async function sendToSlack(text) {\n  const response = await fetch(process.env.SLACK_WEBHOOK, {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify({ text }),\n  });\n  if (!response.ok) throw new Error(`Slack answered with ${response.status}`);\n}"],
      note: 'The address comes from Slack: make an app there, switch on **Incoming Webhooks** and add it to a channel. Put the address into the environment variable `SLACK_WEBHOOK`. Whoever knows it can write into the channel, so it belongs into no file in Git.' },
    mail: { py: ['send_mail', ['import os', 'import smtplib', 'from email.message import EmailMessage'], 'def send_mail(text):\n    mail = EmailMessage()\n    mail["Subject"] = "Result of the program"\n    mail["From"] = os.environ["SMTP_USER"]\n    mail["To"] = os.environ["MAIL_TO"]\n    mail.set_content(text)\n    with smtplib.SMTP(os.environ["SMTP_HOST"], 587) as server:\n        server.starttls()\n        server.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])\n        server.send_message(mail)'],
      js: ['sendMail', ["import nodemailer from 'nodemailer';"], "async function sendMail(text) {\n  const transport = nodemailer.createTransport({\n    host: process.env.SMTP_HOST,\n    port: 587,\n    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },\n  });\n  const mail = { from: process.env.SMTP_USER, to: process.env.MAIL_TO, text };\n  await transport.sendMail({ ...mail, subject: 'Result of the program' });\n}"],
      note: 'Ask your IT for the mail server and for the way to sign in: many companies allow no plain password for this. On SAP BTP a destination of the type `MAIL` keeps both outside of the program.' },
  };
  const placeOf = q => { const m = SEND.exec(q); return m ? (/teams|slack/.test(m[1]) ? m[1] : 'mail') : ''; };
  const asText = (x, p) => (/^f?["'`]/.test(x) || new RegExp(`^(?:await )?(?:${ownFns(p).map(esc).join('|') || '\\b\\B'})\\(`).test(x) && kindOf(p) === 'llm' || /\.(?:content|text|output_text)$|getContent\(\)$|\["(?:text|answer|result|output)"\]$/.test(x) ? x : js(p) ? `String(${x})` : /\bpandas\b/.test(p.code) && !/\.(?:sum|mean|count|max|min)\(\)$/.test(x) ? `${x}.to_string()` : `str(${x})`);
  const sends = (q, p) => {
    const to = placeOf(q); if (!to || serves(p) || !(py(p) || js(p))) return ''; const s = SENDER[to], [name, libs, fn] = py(p) ? s.py : s.js, rows = p.rd.rows, shown = rows.filter(r => (py(p) ? /^print\([\s\S]+\)$/ : /^console\.log\([\s\S]+\);?$/).test(r.t)); if (!shown.length) return '';
    const last = shown[shown.length - 1], E = edit(p.code), x = last.t.replace(/^(?:print|console\.log)\(/, '').replace(/\);?$/, ''); if (last.deep && !insideOf('main', p) || pieces(x).length !== 1 || /\bflush=|\bend=/.test(x)) return ''; const first = rows.find(r => !r.imports && !r.note); if (!first) return '';
    const call = `${py(p) || !/\bawait\b/.test(p.code) && !/^import\b/m.test(p.code) ? '' : 'await '}${name}(${asText(x, p)})${js(p) ? ';' : ''}`; if (js(p) && !/^await/.test(call)) return '';
    E.above(first, `${fn}\n\n`); E.put(last, `${E.pad(last)}${call}`); let code = E.done(); for (const l of libs) code = py(p) ? addPy(code, l) : addJs(code, 'nodemailer', 'nodemailer', true);
    return reply(`Here is the program that sends its result ${PLACE[to]}`, p, code, [s.note, to !== 'mail' && py(p) && !/\brequests\b/.test(p.code) && 'It needs `requests`: `pip install requests`.', to === 'mail' && js(p) && 'It needs one more package: `npm install nodemailer`.', shown.length > 1 && `Only the last output goes out. The other ${shown.length > 2 ? 'ones stay' : 'one stays'} in the console.`]);
  };
  // the function alone, for programs that have no result at the end and for questions without a program
  F.sendLines = (q, isJs) => { const to = placeOf(q); if (!to) return ''; const s = SENDER[to], [name, libs, fn] = isJs ? s.js : s.py; return `\`\`\`${isJs ? 'js' : 'python'}\n${libs.length ? `${libs.join('\n')}\n\n${isJs ? '' : '\n'}` : ''}${fn}\n\`\`\`\n\n${s.note}\n\nThen ${tick(`${isJs ? 'await ' : ''}${name}("The import is ready.")`)} sends a text ${PLACE[to]}.`; };

  const FUNCTION = M.re('(?:put|turn|make|wrap|move|convert|pack|change|rewrite)\\b.*\\bfunctions?\\b.{0,30}', 'as a function');
  const change = F.programChange, own = (q0, p) => {
    if (!p.rd || p.rd.lang === 'java') return ''; const q = small(q0);
    return (FUNCTION.test(q) && intoFunction(p)) || fromFile(q0, p) || (M.FIRST.test(q) && firstOnes(q, p)) || (M.ORDER.test(q) && eachInOrder(q, p)) || (M.ASK.test(q) && py(p) && !serves(p) && (askTexts(p) || askRange(p))) || '';
  };
  F.programChange = (q0, p) => (p.rd && p.rd.lang !== 'java' && (newText(q0, p) || sends(small(q0), p))) || change(q0, p) || own(q0, p);
  F.partsKit = { fileIn, single, isVerb };
})();
