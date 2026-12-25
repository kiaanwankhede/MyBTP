/* "Send the result to Teams", "Post it to Slack", "Send me the answer by e-mail": the program of the chat gets a function
   that sends a text, and everything that it prints goes there in one message. "Send me an e-mail when it fails" is a
   program that tells its own crash. Services, pages, handlers and tests have no output: for them there is the same
   function and the place where it is called. */
(() => {
  const F = FakeLLM, X = F.programKit, V = F.changeKit, M = F.moreKit;
  const { tick, cap, pieces } = F.codeKit, { kindOf, insideOf, paramsOf, mainFn, routesOf, onlyFunctions, fence, esc } = X;
  const { edit, addPy, addJs, block, isDef, reply } = V, { ownFns, re } = M;

  const py = p => p.lang === 'python', java = p => p.rd.lang === 'java', js = p => p.lang === 'javascript' && !java(p);
  const has = (p, r) => r.test(p.code);

  /* ---------- the wish ---------- */
  const VERB = '(?:send|post|push|forward|publish|share|put|get|give|write|deliver|mail|e-?mail|notify|inform|alert|tell|add|connect|let IT (?:send|post|notify|mail|tell)|make IT (?:send|post|notify|mail|tell))';
  const WAYS = '\\b(?:teams|slack|e-?mails?|mails?|outlook|mailbox|inbox)\\b.*';
  const SEND = re(`${VERB}\\b.*${WAYS}`, `(?:can|could|does|will) IT (?:also )?(?:send|post|notify|mail|tell)\\b.*${WAYS}`, `(?:i (?:need|want|would like)|can i (?:get|have)|is there a way to (?:get|send|post)|is it possible to (?:get|send|post)) .*${WAYS}`, 'e?-?mail (?:me |us |my \\w+ )?(?:the |its |this )?(?:results?|answers?|outputs?|totals?|table|list|summary|report|file|picture|chart)\\b.{0,30}', `IT (?:should|must|shall|has to) (?:send|post|notify|mail|tell)\\b.*${WAYS}`);
  // the program itself shall go to somebody
  const ITSELF = /^(?:please |can you )*(?:send|mail|e-?mail|forward|share)\b (?:me |us )?(?:this|the|my|your) (?:program|code|script|function|file)\b(?!.*\bresult)/;
  // the text of a letter is wanted, not a change of the program
  const LETTER = /\b(?:that|about|saying|asking|because|regarding)\b|^(?:please )?write (?:me )?an? (?:e-?)?mail\b(?!.*\b(?:when|if)\b)|\breply\b|\baddress(?:es)?\b|^(?:please )?send an? (?:e-?)?mail to (?!(?:me|us|my|our|the|all|everybody)\b)[\w@.-]+$/;
  // "Tell me when it fails" names no place
  const TELL = re(`(?:(?:e-?)?mail|notify|inform|alert|tell|warn|ping|message|let) (?:me|us|my (?:team|colleagues|manager)|the team|somebody|someone)(?: know)? (?:when|if|as soon as|once|in case|whenever|every time) IT (?:ever |should )?(?:fails?|crash(?:es)?|stops?(?: working| with an error)?|breaks?|goes wrong|ends with an error|throws an error|does not (?:run|work)|has an error)\\b.{0,30}`);
  const placeOf = q => (TELL.test(q) && !new RegExp(WAYS.replace('|e-?mails?|mails?', '')).test(q) ? 'mail' : !SEND.test(q) || LETTER.test(q) || ITSELF.test(q) ? '' : /\bteams\b/.test(q) ? 'teams' : /\bslack\b/.test(q) ? 'slack' : 'mail');
  F.sendWish = q0 => placeOf(M.small(String(q0))) !== '';
  const FAILS = /\b(?:when|if|as soon as|in case|once)\b.*\b(?:fail\w*|errors?|crash\w*|exceptions?|breaks?|wrong|problems?|stops?)\b|\bon (?:an )?(?:errors?|failures?|exceptions?)\b/;

  /* ---------- the function that sends ---------- */
  const PLACE = { teams: 'to Teams', slack: 'to Slack', mail: 'by e-mail' }, WHERE = { teams: 'in Teams', slack: 'in Slack', mail: 'by e-mail' };
  const SENDER = {
    teams: {
      py: ['send_to_teams', ['import os', 'import requests'], `def send_to_teams(text):
    block = {"type": "TextBlock", "text": text.replace("\\n", "\\n\\n"), "wrap": True}
    card = {"type": "AdaptiveCard", "version": "1.4", "body": [block]}
    body = {
        "type": "message",
        "attachments": [
            {"contentType": "application/vnd.microsoft.card.adaptive", "content": card}
        ],
    }
    response = requests.post(os.environ["TEAMS_WEBHOOK"], json=body, timeout=30)
    response.raise_for_status()`],
      js: ['sendToTeams', `async function sendToTeams(text) {
  const block = { type: 'TextBlock', text: text.replaceAll('\\n', '\\n\\n'), wrap: true };
  const content = { type: 'AdaptiveCard', version: '1.4', body: [block] };
  const contentType = 'application/vnd.microsoft.card.adaptive';
  const response = await fetch(process.env.TEAMS_WEBHOOK, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'message', attachments: [{ contentType, content }] }),
  });
  if (!response.ok) throw new Error(\`Teams answered with \${response.status}\`);
}`],
      note: 'The address comes from Teams: open **Workflows** there, take the template "Send webhook alerts to a channel", choose the channel and copy the address at the end. Put it into the environment variable `TEAMS_WEBHOOK`. Whoever knows it can write into the channel, so it belongs into no file in Git.',
    },
    slack: {
      py: ['send_to_slack', ['import os', 'import requests'], `def send_to_slack(text):
    response = requests.post(os.environ["SLACK_WEBHOOK"], json={"text": text}, timeout=30)
    response.raise_for_status()`],
      js: ['sendToSlack', `async function sendToSlack(text) {
  const response = await fetch(process.env.SLACK_WEBHOOK, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) throw new Error(\`Slack answered with \${response.status}\`);
}`],
      note: 'The address comes from Slack: make an app there, switch on **Incoming Webhooks** and add it to a channel. Put the address into the environment variable `SLACK_WEBHOOK`. Whoever knows it can write into the channel, so it belongs into no file in Git.',
    },
    mail: {
      py: ['send_mail', ['import os', 'import smtplib', 'from email.message import EmailMessage'], `def send_mail(text):
    mail = EmailMessage()
    mail["Subject"] = "Result of the program"
    mail["From"] = os.environ["SMTP_USER"]
    mail["To"] = os.environ["MAIL_TO"]
    mail.set_content(text)
    with smtplib.SMTP(os.environ["SMTP_HOST"], 587) as server:
        server.starttls()
        server.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        server.send_message(mail)`],
      js: ['sendMail', `async function sendMail(text) {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, MAIL_TO } = process.env;
  const auth = { user: SMTP_USER, pass: SMTP_PASSWORD };
  const transport = nodemailer.createTransport({ host: SMTP_HOST, port: 587, auth });
  const subject = 'Result of the program';
  await transport.sendMail({ from: SMTP_USER, to: MAIL_TO, subject, text });
}`],
      note: 'The access data stand in the environment variables `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_TO`. Ask your IT for the mail server and for the way to sign in: many companies allow no plain password for this. On SAP BTP a destination of the type `MAIL` keeps all of it outside of the program.',
    },
  };
  const NODEMAILER = "import nodemailer from 'nodemailer';";
  const NEEDS = (to, isJs) => (isJs ? to === 'mail' && 'It needs one more package: `npm install nodemailer`.' : to !== 'mail' && 'It needs `requests`: `pip install requests`.');

  /* ---------- what is printed, as a text ---------- */
  const TEXT = /^f?["'`]|\.(?:content|text|output_text|page_content)$|getContent\(\)$|\[["'](?:text|answer|result|output|summary|message)["']\]$|\.(?:to_string|strip|upper|lower|join|toFixed|toString|isoformat|strftime)\([^()]*\)$|^(?:String|str)\(/;
  const OBJECT = [[/\bcompletions\.create\(/, '.choices[0].message.content'], [/\bmessages\.create\(/, '.content[0].text'], [/\bresponses\.create\(/, '.output_text'], [/\b(?:llm|model|chat)\w*\.a?invoke\(/, '.content']];
  const TABLE = /\.(?:head|tail|describe|groupby|sort_values|nlargest|nsmallest|collect|merge|pivot(?:_table)?|reset_index|value_counts|query)\(|\[\[.+\]\]$|^pd\.(?:read_\w+|DataFrame)\(/;
  const NUMBER = /\.(?:sum|mean|count|max|min|nunique|median|item)\(\)$|\.(?:shape|size)$/;
  const madeBy = (n, p) => { const l = p.rd.rows.map(r => new RegExp(`^(?:const |let |var )?${esc(n)}\\s*(?::[^=]+)?=(?!=)\\s*([\\s\\S]+?);?$`).exec(r.t)).filter(Boolean); return l.length ? l[l.length - 1][1].replace(/^await\s+/, '') : ''; };
  const isText = (x, p, deep = 0) => {
    if (TEXT.test(x) || /\.invoke\(/.test(x) && has(p, /StrOutputParser/)) return true; if (deep > 3) return false;
    const names = p.rd.C.fns.filter(n => !/^__/.test(n)), call = names.length && new RegExp(`^(?:await )?(?:\\w+\\.)?(${names.map(esc).join('|')})\\(`).exec(x);
    if (call) { const l = ((insideOf(call[1], p) || {}).body || []).filter(r => /^return\b/.test(r.t)); return l.length > 0 && l.every(r => isText(r.t.replace(/^return\s*|;$/g, ''), p, deep + 1)); }
    return /^\w+$/.test(x) && madeBy(x, p) !== '' && isText(madeBy(x, p), p, deep + 1);
  };
  const isTable = (x, p) => py(p) && has(p, /\b(?:pandas|hana_ml)\b/) && (TABLE.test(x) ? !NUMBER.test(x) || /\.groupby\(/.test(x) : /^\w+$/.test(x) && madeBy(x, p) !== '' && isTable(madeBy(x, p), p));
  // the whole answer of a model is printed: its text
  const said = (x, p) => { const by = /^\w+$/.test(x) ? madeBy(x, p) : x, o = by && OBJECT.find(([r]) => r.test(by) && !/\.\w+$|\]$/.test(by)); return o && !has(p, /StrOutputParser/) ? x + o[1] : x; };
  // JavaScript writes "[object Object]" for an object, so only numbers go through String(…)
  const isNumber = (x, p, deep = 0) => {
    if (/^-?[\d.]+$|^Math\.|^Number\(|^parse(?:Int|Float)\(|\.(?:length|size)$|\.reduce\([\s\S]*,\s*0\)$|^[\w.()]+\s*[-*/]\s*[\w.()]+$/.test(x.replace(/\s+/g, ' ').trim())) return true; if (deep > 3) return false;
    const call = new RegExp(`^(?:await )?(${p.rd.C.fns.map(esc).join('|') || '\\b\\B'})\\(`).exec(x); if (!call) return /^\w+$/.test(x) && madeBy(x, p) !== '' && isNumber(madeBy(x, p), p, deep + 1);
    const l = ((insideOf(call[1], p) || {}).body || []).filter(r => /^return\b/.test(r.t)); return l.length > 0 && l.every(r => isNumber(r.t.replace(/^return\s*|;$/g, ''), p, deep + 1));
  };
  const asText = (x0, p) => { const x = said(x0, p); return isText(x, p) ? x : isTable(x, p) ? `${x}.to_string()` : !js(p) ? `str(${x})` : isNumber(x, p) ? `String(${x})` : `JSON.stringify(${x}, null, 2)`; };
  // print("Total:", total) → f"Total: {total}"
  const joined = (l, p) => {
    if (l.length === 1) return asText(l[0], p); let ok = true;
    const body = l.map(x0 => {
      const s = /^(f?)(["'`])((?:(?!\2)[^\\]|\\.)*)\2$/.exec(x0), x = said(x0, p); if (s) { if (!s[1] && s[2] !== '`' && /[{}]/.test(s[3]) || js(p) && /`|\$\{/.test(s[3]) && s[2] !== '`') ok = false; return s[3].replace(/\\(['"])/g, '$1'); }
      if (js(p)) { if (/`/.test(x)) ok = false; return `\${${x}}`; }
      if (/[{}\\]/.test(x) || /"/.test(x) && /'/.test(x)) ok = false; return `{${isTable(x, p) ? `${x}.to_string()` : x.replace(/"/g, "'")}}`;
    });
    // a table begins on a line of its own
    const line = body.map((b, i) => (i && /\.to_string\(\)\}$/.test(b) ? '\\n' : i ? ' ' : '') + b).join('');
    if (ok && !(py(p) && /(?<!\\)"/.test(line))) return js(p) ? `\`${line}\`` : `f"${line}"`;
    return js(p) ? `[${l.map(x => said(x, p)).join(', ')}].join(' ')` : `" ".join([${l.map(x => asText(x, p)).join(', ')}])`;
  };

  /* ---------- the lines that print ---------- */
  const above = (r, p) => { const l = p.rd.rows, out = []; let d = r.deep; for (let i = l.indexOf(r) - 1; i >= 0 && d > 0; i--) if (!l[i].note && l[i].deep < d) { out.unshift(l[i]); d = l[i].deep; } return out; };
  const START = /^if __name__\b|^(?:async )?def main\(|^(?:async )?function main\(|^const main = /, LOOP = /^(?:async )?for\b|^while\b|\.forEach\(/;
  const PRINT = p => (py(p) ? /^print\(([\s\S]*)\)$/ : /^console\.log\(([\s\S]*)\);?$/);
  // names.forEach((n) => console.log(n)); load().then((x) => console.log(x));
  const INLINE = /^[\w.]+(?:\([^()]*\))?\.(?:forEach|then)\(\(?\w+\)? => console\.log\(([\s\S]*)\)\);?$/;
  // each output of the program itself: { r, args, at: the whole statement around it, loop }
  const outputs = p => {
    const out = [];
    for (const r of p.rd.rows) {
      const m = PRINT(p).exec(r.t) || js(p) && INLINE.exec(r.t); if (!m) continue;
      let l = above(r, p); while (l.length && START.test(l[0].t)) l = l.slice(1); if (l.some(isDef) && !l.every(x => !isDef(x))) continue;
      const args = m[1].trim() ? pieces(m[1]).map(x => x.trim()) : []; if (args.some(x => /^(?:end|sep|flush|file)\s*=/.test(x))) return [];
      out.push({ r, args, at: l[0] || r, loop: [...l, ...(/\.forEach\(/.test(r.t) ? [r] : [])].find(x => LOOP.test(x.t)) || null });
    }
    return out;
  };
  const free = p => ['lines', 'report', 'output', 'message_lines'].find(n => !new RegExp(`\\b${n}\\b`).test(p.code));

  const withFunction = (p, to, code) => {
    const [name, libs, fn] = py(p) ? SENDER[to].py : ['', [], '']; let c = code; if (py(p)) for (const l of libs) c = addPy(c, l); else if (to === 'mail') c = addJs(c, 'nodemailer', 'nodemailer', true); return c;
  };
  const senderOf = (p, to) => (py(p) ? { name: SENDER[to].py[0], fn: SENDER[to].py[2] } : { name: SENDER[to].js[0], fn: SENDER[to].js[1] });
  const first = p => p.rd.rows.find(r => !r.imports && !r.note);
  const MODULE = p => js(p) && !has(p, /\bawait\b|^import\b|^export\b/m) && 'An `await` outside of a function needs an ES module: save the file as `main.mjs`, or write `"type": "module"` into package.json.';
  // "Send it to Slack and by e-mail": one place after the other
  const twoPlaces = (q, p) => {
    const l = Object.keys(WAY).filter(k => WAY[k].test(q)); if (l.length < 2 || !placeOf(q) || FAILS.test(q) || /\b(?:or|instead|not)\b/.test(q) || l.some(k => definedAt(p, k))) return '';
    const { grab, make } = F.reviewKit; let a = grab(sendsOutput(p, l[0]) || sendsCall(p, l[0]) || sendsEnd(p, l[0])), notes = a ? a.notes : [], now = p; if (!a) return '';
    for (const k of l.slice(1)) { now = make(now, a.code); a = grab(toBoth(now, l[0], k)); if (!a) return ''; notes = notes.concat(a.notes); }
    return reply(`Here is the program that sends its result ${l.slice(0, -1).map(k => PLACE[k]).join(', ')} and ${PLACE[l[l.length - 1]]}`, p, a.code, [...new Set(notes)]);
  };

  const lead = (to, call) => `Here is the program ${call ? 'with a call that sends' : 'that sends'} its result ${PLACE[to]}`;
  const definedAt = (p, to) => p.rd.rows.find(r => new RegExp(`\\b(?:def|function) ${senderOf(p, to).name}\\(`).test(r.t));
  const put = (E, p, to, fn = senderOf(p, to).fn) => { if (!definedAt(p, to)) E.above(first(p), `${fn}\n${py(p) ? '\n' : ''}`); };

  // the text as a file in the e-mail, or a file of the computer
  const ASFILE = /\battach(?:ment|ments|ed)?\b|\bas an? (?:\w+ )?file\b/;
  const attached = (p, to) => (py(p) ? senderOf(p, to).fn.replace('    mail.set_content(text)', '    mail.set_content("The result is in the attachment.")\n    mail.add_attachment(text, filename="result.txt")') : senderOf(p, to).fn.replace('subject, text });', "subject, attachments });").replace("  const subject = 'Result of the program';", "  const subject = 'Result of the program';\n  const attachments = [{ filename: 'result.txt', content: text }];"));
  const withPath = isJs => (isJs ? SENDER.mail.js[1].replace('sendMail(text)', 'sendMail(text, path)').replace('subject, text });', 'subject, text, attachments });').replace("  const subject = 'Result of the program';", "  const subject = 'Result of the program';\n  const attachments = [{ path }];")
    : SENDER.mail.py[2].replace('send_mail(text)', 'send_mail(text, path)').replace('    mail.set_content(text)', '    mail.set_content(text)\n    kind = mimetypes.guess_type(path)[0] or "application/octet-stream"\n    maintype, subtype = kind.split("/")\n    with open(path, "rb") as f:\n        data = f.read()\n    name = os.path.basename(path)\n    mail.add_attachment(data, maintype=maintype, subtype=subtype, filename=name)'));

  const sendsOutput = (p, to, file) => {
    const l = outputs(p), name = senderOf(p, to).name, body = file && to === 'mail' ? attached(p, to) : undefined, wait = js(p) ? 'await ' : '', end = js(p) ? ';' : ''; if (!l.length || l.length > 12 || !first(p)) return '';
    const E = edit(p.code), notes = [SENDER[to].note, NEEDS(to, js(p)), MODULE(p)], talk = l.find(x => x.loop && /^while\b/.test(x.loop.t));
    if (talk) {
      const x = l[l.length - 1]; if (!x.loop) return ''; E.below(x.r, `${E.pad(x.r)}${wait}${name}(${joined(x.args.filter((a, i) => i || x.args.length === 1 || !/^["']/.test(a)), p)})${end}`); put(E, p, to);
      return reply(`Here is the program that also sends each answer ${PLACE[to]}`, p, withFunction(p, to, E.done()), [...notes, 'Each answer is a message of its own, because the loop has no fixed end.']);
    }
    if (file) notes.unshift(to === 'mail' ? `The text goes into the attachment \`result.txt\`. For a table ${js(p) ? 'lines with commas' : '`to_csv()`'} and the name \`result.csv\` are better: then Excel opens it.` : 'A webhook takes only text, no files. "Send it by e-mail as an attachment" gives a program that sends a file.');
    if (l.some(x => /\b(?:password|passwd|secret|token|credentials?|clientid|client_id|api_?key)\b/i.test(x.args.join(' ')))) notes.push('The output holds parts of the access data. Many people read a channel or a mailbox, so send only what they really need.');
    if (l.length === 1 && !l[0].loop) {
      const x = l[0], then = /\.then\(/.test(x.r.t) && INLINE.test(x.r.t); E.put(x.r, then ? E.raw(x.r).replace(/console\.log\([\s\S]*\)(?=\);?$)/, () => `${name}(${joined(x.args, p)})`) : `${E.pad(x.r)}${wait}${name}(${joined(x.args, p)})${end}`);
      put(E, p, to, body); return reply(lead(to), p, withFunction(p, to, E.done()), then ? notes.filter(n => n !== MODULE(p)) : notes);
    }
    // several outputs, or a loop: collect the lines, send them once
    const box = free(p), pads = l.map(x => E.pad(x.at)); if (!box || pads.some(x => x !== pads[0])) return '';
    const a = l[0].at, z = l[l.length - 1].at, one = l.length === 1 && l[0].loop === l[0].at;
    for (const x of l) {
      const add = x.args.length ? joined(x.args, p) : js(p) ? "''" : '""';
      if (/\.then\(/.test(x.r.t) && INLINE.test(x.r.t)) return ''; E.put(x.r, /\.forEach\(/.test(x.r.t) ? E.raw(x.r).replace(/console\.log\([\s\S]*\)(?=\);?$)/, () => `${box}.push(${add})`) : `${E.pad(x.r)}${box}.${js(p) ? 'push' : 'append'}(${add})${end}`);
    }
    E.above(a, `${pads[0]}${js(p) ? `const ${box} = [];` : `${box} = []`}`); E.below({ a: z.a, b: block(z, p).b }, `${one ? '\n' : ''}${pads[0]}${wait}${name}(${js(p) ? `${box}.join('\\n')` : `"\\n".join(${box})`})${end}`); put(E, p, to, body);
    return reply(lead(to), p, withFunction(p, to, E.done()), [...notes, `The program collects its lines in ${tick(box)} and sends them as one message at the end.`]);
  };

  /* ---------- a function without a call, a file as the result, a service, a crash ---------- */
  // example rows for a list of objects: the fields that the function reads
  const rowsFor = (n, p) => {
    const m = new RegExp(`\\bfor \\((?:const|let|var) (\\w+) of ${esc(n)}\\)|\\b${esc(n)}\\s*\\.(?:filter|map|reduce|forEach|some|every|find|sort)\\(\\s*\\(?(\\w+)`).exec(p.code); if (!m) return ''; const v = m[1] || m[2];
    const fields = [...new Set([...p.code.matchAll(new RegExp(`\\b${esc(v)}\\.(\\w+)\\b(?!\\()`, 'g'))].map(x => x[1]))]; return fields.length ? `[{ ${fields.map(k => `${k}: ${X.sample(k, '', true).replace(/^100$/, '150')}`).join(', ')} }]` : '[3, 1, 2]';
  };
  const sendsCall = (p, to) => {
    const fn = mainFn(p), rest = p.rd.rows.filter(r => !r.deep && !r.imports && !r.note && !r.field && !isDef(r)); if (!fn || p.rd.C.cls.length || rest.some(r => new RegExp(`\\b${esc(fn)}\\b`).test(r.t) || py(p) && !/^\w+\s*(?::[^=]+)?=/.test(r.t)) || /\bdef \w+[^\n]*\n(?:.*\n)*?\s+def \w+|^\s+return (?:async )?function\b/m.test(p.code)) return '';
    const x = F.programOut && py(p) ? F.programOut.argsFor(fn, p) : null, asks = paramsOf(fn, p).some(a => !a.value && /question|prompt/.test(a.n)); if (py(p) && !asks && (!x || x.error || !x.args || x.value === undefined || x.value === 'None' || /function|generator|coroutine/.test(x.type || ''))) return '';
    const names = paramsOf(fn, p).filter(a => !a.value), l = asks ? names.map(a => (/question|prompt/.test(a.n) ? (py(p) ? '"What is SAP BTP?"' : "'What is SAP BTP?'") : a.n)) : x ? x.args : names.map(a => rowsFor(a.n, p) || X.sample(a.n, a.type, true));
    // long examples get a name and lines of their own
    const long = l.map(v => v.length > 36 && /^\[/.test(v)), before = l.map((v, i) => (long[i] ? `${js(p) ? 'const ' : ''}${names[i].n} = ${v.length < 76 ? v : `[\n${pieces(v.slice(1, -1)).map(y => `${js(p) ? '  ' : '    '}${y.trim()},`).join('\n')}\n]`}${js(p) ? ';' : ''}\n` : '')).join('');
    const wait = js(p) && new RegExp(`async (?:function )?${esc(fn)}\\b|${esc(fn)} = async\\b`).test(p.code) ? 'await ' : '', call = `${wait}${fn}(${l.map((v, i) => (long[i] ? names[i].n : v)).join(', ')})`, { name } = senderOf(p, to); if (call.length > 80) return '';
    const E = edit(p.code); put(E, p, to); const c = withFunction(p, to, `${E.done()}\n\n${py(p) ? '\n' : ''}${before}${js(p) ? 'await ' : ''}${name}(${asText(call, p)})${js(p) ? ';' : ''}`);
    return reply(lead(to, true), p, c, [`${tick(fn)} only gives its result back. So the sending stands behind the call, and the function itself stays as it is.`, l.length > 0 && !asks && `The value${l.length > 1 ? 's' : ''} in the call ${l.length > 1 ? 'are examples' : 'is an example'}: put in your own.`, SENDER[to].note, NEEDS(to, js(p)), MODULE(p)]);
  };
  const FILES = { png: 'image', jpg: 'image', svg: 'image', pdf: 'file', csv: 'file', json: 'file', txt: 'file', xlsx: 'file' };
  const sendsFile = (p, to) => {
    if (!py(p) || to !== 'mail') return ''; const l = p.rd.rows.filter(r => !r.deep && /\b(?:savefig|to_csv|to_excel|to_json|write_text)\(/.test(r.t)), r = l[l.length - 1], m = r && /["']([\w./-]+\.(\w+))["']/.exec(r.t), kind = m && FILES[m[2]]; if (!kind || outputs(p).length) return '';
    const E = edit(p.code);
    E.below({ a: r.a, b: block(r, p).b }, `\nsend_mail("Here is the ${kind === 'image' ? 'chart' : 'file'} of today.", "${m[1]}")`); put(E, p, to, withPath(false));
    return reply(`Here is the program that sends ${tick(m[1])} by e-mail`, p, addPy(withFunction(p, to, E.done()), 'import mimetypes'), [SENDER.mail.note]);
  };
  const sendsEnd = (p, to) => {
    if (outputs(p).length || onlyFunctions(p) || !first(p)) return ''; const E = edit(p.code), { name } = senderOf(p, to), wait = js(p) ? 'await ' : '', end = js(p) ? ';' : '', notes = [SENDER[to].note, NEEDS(to, js(p)), MODULE(p)];
    const plot = py(p) && p.rd.rows.map(r => /(?:^|=\s*)(\w+)\.plot\b/.exec(r.t)).find(Boolean), pretty = p.rd.rows.find(r => /^.+\.pretty_print\(\)$/.test(r.t)), all = p.rd.rows.filter(r => !r.deep && !r.note), last = all[all.length - 1];
    if (pretty) {
      const r = above(pretty, p)[0] || pretty; if (isDef(r)) return ''; E.below({ a: r.a, b: block(r, p).b }, `\n${name}(${pretty.t.replace(/\.pretty_print\(\)$/, '.content')})`); put(E, p, to);
      return reply(lead(to), p, withFunction(p, to, E.done()), [...notes, r !== pretty && 'The loop shows each step. Behind it the variable still holds the last step, and that is the answer.']);
    }
    if (plot && to !== 'mail') { E.below({ a: last.a, b: block(last, p).b }, `${name}(${plot[1]}.to_string())`); put(E, p, to); return reply(`Here is the program that sends the numbers of the chart ${PLACE[to]}`, p, withFunction(p, to, E.done()), ['A webhook takes only text, no pictures. "Send it by e-mail" gives a program that sends the picture itself.', ...notes]); }
    if (js(p) && has(p, /\baddEventListener\b/) || !all.some(r => !isDef(r) && !r.imports && !/^(?:const |let )?\w+\s*(?::[^=]+)?=\s*(?:\[|\{|["'\d]|\w+$)/.test(r.t))) return '';
    E.below({ a: last.a, b: block(last, p).b }, `${wait}${name}(${js(p) ? "'The program is ready.'" : '"The program is ready."'})${end}`); put(E, p, to);
    return reply(`Here is the program that tells you ${WHERE[to]} when it is ready`, p, withFunction(p, to, E.done()), ['The program prints nothing, so there is no result to send. The message goes out as its last step.', ...notes]);
  };
  const sendsRoute = (p, to) => {
    const l = routesOf(p); if (l.length !== 1) return ''; const { name } = senderOf(p, to), E = edit(p.code), wait = js(p) ? 'await ' : '', end = js(p) ? ';' : '';
    const rows = p.rd.rows.filter(r => (py(p) ? /^return\s+(?:jsonify\()?\{\s*["']\w+["']\s*:/ : /^(?:return )?res\.json\(\{\s*\w+\s*:/).test(r.t) && !/error/i.test(r.t)); if (rows.length !== 1 || js(p) && !/\basync\b/.test(l[0].r ? l[0].r.t : '')) return '';
    const m = (py(p) ? /\{\s*["'](\w+)["']\s*:\s*([\s\S]+?)\s*,?\s*\}\)?$/ : /\{\s*(\w+)\s*:\s*([\s\S]+?)\s*,?\s*\}\);?$/).exec(rows[0].t); if (!m || pieces(m[2]).length !== 1) return '';
    E.above(rows[0], `${E.pad(rows[0])}${wait}${name}(${asText(m[2], p)})${end}`); put(E, p, to);
    return reply(`Here is the service that also sends each ${m[1]} ${PLACE[to]}`, p, withFunction(p, to, E.done()), [SENDER[to].note, NEEDS(to, js(p)), 'The caller waits until the message is out. When that takes too long, or when a mistake there must not stop the answer, send it after the answer' + (has(p, /FastAPI/) ? ': FastAPI has `BackgroundTasks` for it.' : '.')]);
  };
  // the program sends its result by e-mail already: "Result of the program" is no subject for an error, so the function gets it as a value
  const withSubject = (t, isJs) => {
    const old = (isJs ? /\n  const subject = '([^'\n]*)';/ : /mail\["Subject"\] = "([^"\n]*)"/).exec(t), head = isJs ? /sendMail\(text(, path)?\)/ : /send_mail\(text(, path)?\)/; if (!old || !head.test(t)) return '';
    if (isJs) return t.replace(old[0], '').replace(head, (x, path) => `sendMail(text, ${path ? 'path, ' : ''}subject = '${old[1]}')`).replace('[{ path }]', 'path ? [{ path }] : []');
    return t.replace(old[0], 'mail["Subject"] = subject').replace(head, (x, path) => `send_mail(text, ${path ? 'path=None, ' : ''}subject="${old[1]}")`).replace(/    kind = mimetypes[\s\S]*?filename=name\)/, x => `    if path:\n${x.split('\n').map(l => `    ${l}`).join('\n')}`);
  };
  const tellsCrash = (p, to) => {
    if (has(p, /\bdocument\.|\bsap\.ui\b|\bcds\b/) || kindOf(p) === 'test' || java(p)) return ''; const E = edit(p.code), { name } = senderOf(p, to), service = ['web', 'mcp', 'page'].includes(kindOf(p));
    if (service || onlyFunctions(p) || js(p) && has(p, /\baddEventListener\(/)) return ''; const there = definedAt(p, to), own = there && to === 'mail' ? withSubject(E.raw({ a: there.a, b: block(there, p).b }), js(p)) : ''; put(E, p, to);
    const title = own ? (py(p) ? ', subject="The program stopped"' : `${/, path/.test(own) ? ', null' : ''}, 'The program stopped'`) : '';
    if (/__excepthook__|uncaughtException/.test(p.code)) return `The program does that already, in line ${p.rd.rows.find(r => /excepthook = |uncaughtException/.test(r.t)).a}.`;
    const hook = (t => (there ? E.below({ a: there.a, b: block(there, p).b }, `\n${py(p) ? '\n' : ''}${t.trim()}`) : E.above(first(p), t)));
    if (own) E.put({ a: there.a, b: block(there, p).b }, own);
    hook(py(p) ? `def tell(kind, error, trace):\n    ${name}(f"${own ? '' : 'The program stopped with '}{kind.__name__}: {error}"${title})\n    sys.__excepthook__(kind, error, trace)\n\n\nsys.excepthook = tell\n` : `process.on('uncaughtException', async (error) => {\n  console.error(error);\n  await ${name}(${own ? 'String(error)' : '`The program stopped with ${error}`'}${title});\n  process.exit(1);\n});\n`);
    let c = withFunction(p, to, E.done()); if (!own) c = c.replace(/"Result of the program"/, '"The program stopped"').replace(/'Result of the program'/, "'The program stopped'"); if (py(p)) c = addPy(c, 'import sys');
    return reply(`Here is the program that tells you ${WHERE[to]} when it stops with an error`, p, c, [py(p) ? '`sys.excepthook` is called for every error that nobody catches. The error still stands in the console, because `tell` hands it on.' : '`uncaughtException` comes for every error that nobody catches, also in functions with `await`.', 'An error that the program catches itself (`except`, `catch`) sends no message.', SENDER[to].note, NEEDS(to, js(p))].map(x => (js(p) && x ? x.replace('(`except`, `catch`)', '(`catch`)') : x && x.replace('(`except`, `catch`)', '(`except`)'))));
  };

  /* ---------- the function alone, and where it is called ---------- */
  const alone = (to, isJs, call) => {
    const s = SENDER[to], libs = isJs ? (to === 'mail' ? [NODEMAILER] : []) : s.py[1].reduce((c, l) => addPy(c, l), 'pass').split('\n').filter(l => /^(?:import|from)\b/.test(l)), fn = isJs ? s.js[1] : s.py[2], name = isJs ? s.js[0] : s.py[0];
    return `${fence(isJs ? 'js' : 'python', `${libs.length ? `${libs.join('\n')}\n\n${isJs ? '' : '\n'}` : ''}${fn}${call ? `\n\n${isJs ? '' : '\n'}${call(name)}` : ''}`)}\n\n${s.note}`;
  };
  const NOTPAGE = 'Not from the page itself: everybody can read its code, and so the address or the password, too. The service behind the page sends the text';
  const JAVA = { teams: 'TEAMS_WEBHOOK', slack: 'SLACK_WEBHOOK' };
  const placeFor = (to, p) => {
    if (has(p, /\bsap\.ui\.define\b/)) return `${NOTPAGE}, for example the handler of a CAP action:\n\n${alone(to, true)}`;
    if (!py(p) && !java(p) && has(p, /\bdocument\.|\bwindow\.|\baddEventListener\(/)) return `${NOTPAGE}, for example with Express:\n\n${alone(to, true)}`;
    if (has(p, /\bcds\.(?:service|ApplicationService|connect)\b|\b(?:srv|this)\.(?:on|before|after)\(/) && !java(p)) return `In a CAP service a handler sends the text, for example after a new entry was saved:\n\n${fence(p.tag, `this.after('CREATE', '${(/\(\s*["']CREATE["']\s*,\s*["']?(\w+)/.exec(p.code) || /\{\s*(\w+)[^{}]*\}\s*=\s*(?:srv|this|cds)\.entities/.exec(p.code) || [0, 'Orders'])[1]}', (entry) => ${SENDER[to].js[0]}(\`New entry \${entry.ID}\`));`)}\n\nAnd the function beside it:\n\n${alone(to, true)}`;
    if (java(p)) return to === 'mail' ? 'For e-mails Java has the package Jakarta Mail (`org.eclipse.angus:angus-mail`), and Spring has `spring-boot-starter-mail` with the class `JavaMailSender`: `mailSender.send(message)`. The access data belong into environment variables, not into the code. The practice model writes the whole change only for Python and JavaScript.' : `Java can send a text with the classes of \`java.net.http\`:\n\n${fence('java', `String body = ${to === 'slack' ? '"{\\"text\\": \\"The import is ready.\\"}"' : 'card'};\nHttpRequest request = HttpRequest.newBuilder(URI.create(System.getenv("${JAVA[to]}")))\n    .header("Content-Type", "application/json")\n    .POST(HttpRequest.BodyPublishers.ofString(body))\n    .build();\nHttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());`)}\n\n${to === 'teams' ? '`card` is the message as JSON: `{"type": "message", "attachments": [{"contentType": "application/vnd.microsoft.card.adaptive", "content": {…}}]}` with an Adaptive Card.\n\n' : ''}${SENDER[to].note}`;
    const k = kindOf(p);
    if (k === 'test') return `A test has only one result: it passes or it fails. The CI server that runs it can tell you: GitHub Actions and Jenkins send an e-mail by themselves when a run fails, and they have steps for Teams and Slack.`;
    if (k === 'mcp') return `Here the model decides what happens, so make a tool of it. Then the model can send a text when somebody asks for it:\n\n${alone(to, false).replace(/\ndef (\w+)\(text\):/, '\n@mcp.tool()\ndef $1(text: str) -> str:\n    """Send a text ' + PLACE[to] + '."""').replace(/(\n```\n)/, '\n    return "The message is out."$1')}`;
    if (k === 'page') return `On a page the person decides, so a button fits:\n\n${alone(to, false, name => `if st.button("Send ${PLACE[to]}"):\n    ${name}(answer)`)}\n\n\`answer\` is the text that the page shows.`;
    if (k === 'web') return `Each answer of a service goes to the one who asked. When it shall also go ${PLACE[to]}, call this function in the route, in front of the \`return\`${js(p) ? ' or `res.json(…)`' : ''}:\n\n${alone(to, js(p))}`;
    if (onlyFunctions(p) && F.programKit.mainFn(p)) return `${p.rd.C.cls.length ? `The class ${tick(p.rd.C.cls[0])}` : p.rd.C.fns.length > 1 ? 'These functions' : `The function ${tick(mainFn(p))}`} ${p.rd.C.fns.length > 1 && !p.rd.C.cls.length ? 'give' : 'gives'} nothing out. The program that uses ${p.rd.C.fns.length > 1 && !p.rd.C.cls.length ? 'them' : 'it'} has the result, so the sending belongs there:\n\n${alone(to, js(p), name => (js(p) ? `await ${name}(JSON.stringify(result, null, 2));` : `${name}(str(result))`))}`;
    return `The program prints no result that could be sent. This function sends any text:\n\n${alone(to, js(p), name => `${js(p) ? 'await ' : ''}${name}("The program is ready.")${js(p) ? ';' : ''}`.replace(/"/g, js(p) ? "'" : '"'))}`;
  };

  // the calls that send the result, not the one that tells a crash
  const callsOf = (p, to) => p.rd.rows.filter(r => new RegExp(`(?<!def |function |\\.)\\b${senderOf(p, to).name}\\(`).test(r.t) && !/The program stopped/.test(r.t));
  const swapped = (p, from, to, told) => {
    const old = definedAt(p, from), E = edit(p.code), a = senderOf(p, from), b = senderOf(p, to); E.put({ a: old.a, b: block(old, p).b }, b.fn); let c = E.done().replace(new RegExp(`\\b${a.name}\\(`, 'g'), `${b.name}(`);
    for (const [r, use] of [[/^import requests\n/m, /\brequests\./], [/^import smtplib\n/m, /\bsmtplib\./], [/^from email\.message import EmailMessage\n/m, /\bEmailMessage\(/], [/^import nodemailer from 'nodemailer';\n/m, /\bnodemailer\./]]) if (r.test(c) && !use.test(c)) c = c.replace(r, '');
    if (told) c = c.replace(/"Result of the program"/, '"The program stopped"').replace(/'Result of the program'/, "'The program stopped'");
    return reply(told ? `Here is the program that tells you ${WHERE[to]} when it stops with an error` : `Here is the program that sends its result ${PLACE[to]}`, p, withFunction(p, to, c), [SENDER[to].note, NEEDS(to, js(p))]);
  };
  const toBoth = (p, from, to) => {
    const E = edit(p.code), a = senderOf(p, from), b = senderOf(p, to), old = definedAt(p, from); E.below({ a: old.a, b: block(old, p).b }, `\n${py(p) ? '\n' : ''}${b.fn}`);
    const name = ['result', 'output', 'text_to_send'].find(n => !new RegExp(`\\b${n}\\b`).test(p.code)), call = new RegExp(`^(\\s*)((?:await )?)${a.name}\\(([\\s\\S]+)\\)(;?)\\s*$`); let once = false;
    for (const r of callsOf(p, from)) {
      const raw = E.raw(r), m = call.exec(raw);
      // a value that comes from a call (often of a model) is made once and sent twice
      if (m && name && !once && /\w\(/.test(m[3].replace(/\.join\([\s\S]*$/, ''))) { once = true; E.put(r, `${m[1]}${js(p) ? 'const ' : ''}${name} = ${m[3]}${m[4]}\n${m[1]}${m[2]}${a.name}(${name})${m[4]}\n${m[1]}${m[2]}${b.name}(${name})${m[4]}`); continue; }
      E.below({ a: r.a, b: block(r, p).b }, raw.replace(new RegExp(`\\b${a.name}\\(`), `${b.name}(`));
    } return reply(`Here is the program that also sends its result ${PLACE[to]}`, p, withFunction(p, to, E.done()), [SENDER[to].note, NEEDS(to, js(p))]);
  };
  const SHORT = /^(?:and |now |or |but |also |please )*(?:to|in|on|by|via|use|with|for) (?:a |an |my |our |microsoft )*(teams|slack|e-?mails?|mail)\b.{0,20}$/;
  // the function alone with one call, as the chat writes it for "How do I send a message to Teams with Python?"
  const isBare = p => ['teams', 'slack', 'mail'].some(k => { const r = definedAt(p, k); if (!r) return false; const b = block(r, p).b; return !p.rd.rows.some(x => !x.imports && !x.note && (x.a < r.a || x.a > b) && !callsOf(p, k).includes(x)); });
  const WAY = { teams: /\bteams\b/, slack: /\bslack\b/, mail: /mail/ };

  // "And when it fails, too": to the same place as the result
  const TOO = /^(?:and |but |also |now |please )*(?:when|if|in case|as soon as)\b.*\b(?:fail\w*|crash\w*|stops?|errors?|breaks?)\b/;
  const sends = (q, p) => {
    const old = java(p) ? '' : ['teams', 'slack', 'mail'].find(k => definedAt(p, k) && callsOf(p, k).length), brief = old && SHORT.exec(q), quiet = !old && !java(p) && ['teams', 'slack', 'mail'].some(k => definedAt(p, k)) && SHORT.exec(q), to = placeOf(q) || (brief || quiet ? ['teams', 'slack', 'mail'].find(k => WAY[k].test((brief || quiet)[1])) : old && TOO.test(q) && /\b(?:too|also|as well)\b/.test(q) ? old : ''); if (!to || !(py(p) || js(p) || java(p))) return '';
    if (old && !FAILS.test(q) && !TELL.test(q)) {
      if (definedAt(p, to) && callsOf(p, to).length) return ASFILE.test(q) && to === 'mail' ? '' : `The program sends its result ${PLACE[to]} already, in line ${callsOf(p, to)[0].a}.`;
      return isBare(p) || /\b(?:instead|rather|not)\b/.test(q) ? swapped(p, old, to) : toBoth(p, old, to);
    }
    // the program tells its errors somewhere else already: "In Slack instead"
    const told = java(p) ? '' : ['teams', 'slack', 'mail'].find(k => k !== to && definedAt(p, k) && /The program stopped/.test(p.code)); if (told && (/\binstead\b/.test(q) || SHORT.test(q))) return swapped(p, told, to, true);
    if (FAILS.test(q) || TELL.test(q)) return tellsCrash(p, to) || (['web', 'page', 'mcp'].includes(kindOf(p)) ? `A service has one place for all errors${has(p, /FastAPI/) ? ': `@app.exception_handler(Exception)`' : has(p, /Flask/) ? ': `@app.errorhandler(Exception)`' : has(p, /express/) ? ': the handler with four parameters, `app.use((error, req, res, next) => { … })`, below all routes' : ''}. Call this function there:\n\n${alone(to, js(p))}` : placeFor(to, p));
    const serves = ['web', 'mcp', 'page', 'test'].includes(kindOf(p)) || has(p, /\bdocument\.|\bwindow\.|\bsap\.ui\b|\bcds\b|createServer\(/) || java(p);
    return (serves ? !java(p) && kindOf(p) === 'web' && sendsRoute(p, to) : sendsOutput(p, to, ASFILE.test(q)) || sendsFile(p, to) || sendsCall(p, to) || sendsEnd(p, to)) || placeFor(to, p);
  };

  /* ---------- more about the function: another language, the address, a file, the subject ---------- */
  const TWIN = /^(?:and |now |please |the same |can you (?:show|write|do) (?:it|this|that) |how about |what about |show (?:it|me) |write it |translate (?:it|this) |rewrite (?:it|this) |convert (?:it|this) )*(?:in|to|into|with|for)? ?(python|javascript|node(?:\.?js)?|typescript|js)\b.{0,20}$/;
  const ENV = (names, isJs) => `So the program finds ${names.length > 1 ? 'them' : 'it'}:\n\n- on your computer: ${tick(`export ${names[0]}="…"`)}, in PowerShell ${tick(`$env:${names[0]} = "…"`)}${names.length > 1 ? ', and the same for the others' : ''}\n- in Cloud Foundry: ${tick(`cf set-env <app> ${names[0]} "…"`)}, then \`cf restage <app>\``;
  const WHERE_FROM = /^(?!(?:and )?what (?:is|are|does) (?:an? |the )?(?:smtp|webhooks?|channels?|mail servers?)(?: (?:mean|stand for|do))?$)(?:and )?(?:where|how|which|what|from where)\b.*\b(?:address|webhook|url|link|channel|mail server|smtp\w*|access data|credentials|user|password)\b/, FILE = /^(?:and |now |also |please |can you |can i |can it |how (?:do|can) i )*(?:add|attach|send|include|with|put)\b.*\b(?:attach\w*|file|picture|pdf|csv|excel)\b/, SUBJECT = /^(?:change|set|make|replace) (?:the |its )?subject (?:line )?(?:to|into|with|:)\s*:?\s*(.+)$/i, MORE = /\b(?:several|many|more than one|two|three|multiple|all) (?:\w+ )?(?:people|persons|recipients|addresses|colleagues|receivers)\b|\bmore recipients\b/;
  const aboutSender = (q, q0, p) => {
    const k = ['teams', 'slack', 'mail'].find(x => definedAt(p, x)); if (!k) return ''; const isJs = js(p), m = TWIN.exec(q);
    if (m && isBare(p) && (/^python/.test(m[1]) ? isJs : !isJs)) return made(k, !isJs);
    if (WHERE_FROM.test(q)) return k === 'mail' ? `${SENDER.mail.note}\n\n${ENV(['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'MAIL_TO'], isJs)}` : `${SENDER[k].note}\n\n${ENV([k === 'teams' ? 'TEAMS_WEBHOOK' : 'SLACK_WEBHOOK'], isJs)}`;
    if (MORE.test(q)) return k === 'mail' ? 'No change is needed: `MAIL_TO` may hold several addresses with commas in between, for example `ben@example.com, asha@example.com`.' : 'No change is needed: everybody who is in the channel reads the message.';
    const sub = k === 'mail' && SUBJECT.exec(q0.trim().replace(/[.!]+$/, '')); if (sub) {
      const t = sub[1].replace(/^["'`]|["'`]$/g, ''), old = isJs ? /const subject = '[^'\n]*';/ : /(\["Subject"\] = )"[^"\n]*"/; if (!old.test(p.code)) return '';
      return reply('Here is the program with the new subject', p, p.code.replace(old, isJs ? () => `const subject = '${t.replace(/'/g, "\\'")}';` : (x, a) => `${a}"${t.replace(/"/g, '\\"')}"`));
    }
    if (FILE.test(q)) {
      if (k !== 'mail') return 'A webhook takes only text, no files. Put the file where everybody of the channel can read it, for example into SharePoint, and send its link. By e-mail a file can go along: "Send it by e-mail instead", then "Add an attachment".';
      const r = definedAt(p, 'mail'), calls = callsOf(p, 'mail'), name = (/[\w./-]+\.\w{2,4}\b/.exec(q0) || ['report.pdf'])[0]; if (/\bpath\b|attach/.test(block(r, p).text)) return `The function ${tick(senderOf(p, 'mail').name)} can do that already: its second value is the path of the file.`;
      const E = edit(p.code); E.put({ a: r.a, b: block(r, p).b }, withPath(isJs)); for (const c of calls) E.put(c, E.raw(c).replace(/\)(;?)$/, isJs ? `, '${name}')$1` : `, "${name}")$1`)); let c = E.done(); if (!isJs) c = addPy(c, 'import mimetypes');
      return reply(`Here is the program that sends ${tick(name)} with the e-mail`, p, c, [isJs ? '`nodemailer` reads the file itself, only its path is needed.' : '`mimetypes` finds out from the ending of the name what kind of file it is, so a PDF, a picture and an Excel file work the same way.']);
    }
    return '';
  };
  // the function with one call: a program of its own
  const made = (to, isJs) => {
    const t = alone(to, isJs, name => `${isJs ? 'await ' : ''}${name}(${isJs ? "'The import is ready.'" : '"The import is ready."'})${isJs ? ';' : ''}`), need = NEEDS(to, isJs), at = t.lastIndexOf('```') + 3;
    return `Here is the program that sends a text ${PLACE[to]}:\n\n${t.slice(0, at)}\n\n${[SENDER[to].note, need, isJs && 'Save it as `main.mjs`: an `await` outside of a function works only in ES modules.'].filter(Boolean).map((x, i, l) => (l.length > 1 ? `- ${x}` : x)).join('\n')}`;
  };

  /* ---------- a question without a program ---------- */
  const HOW = /\b(?:python|javascript|node(?:\.?js)?|typescript|java|code|script|program|function|webhook)\b/i, NOTJS = /\bjava\b/i;
  F.sendAsk = raw => {
    const q = M.small(String(raw)); if (q.length > 160 || /```|\n/.test(raw)) return '';
    // nothing but "Send a message to Teams"
    if (/^(?:please |can you |could you |now )*(?:send|post|write) (?:a |an |this |the |it |me )?(?:message|post|notification|text|note)?s?(?: to| in| on)? (?:a |an |my |our |the |microsoft )*(?:teams|slack)(?: channel| chat)?$/.test(q)) { const w = /slack/.test(q) ? 'Slack' : 'Teams'; return `I cannot send anything from this chat. Two things work:\n\n- **The text:** tell me what the message should say, for example "Write a message to my team that the import is ready".\n- **A program that sends it:** ask "How do I send a message to ${w} with Python?" (or with JavaScript).`; }
    if (!HOW.test(q)) return ''; const place = /^(?:please |can you |could you |how (?:do|can) i )*(?:write|create|send|make|generate) (?:me )?(?:an? )?(?:e-?)?mails? (?:with|in|from|using|by) (?:an? )?(?:python|javascript|node(?:\.?js)?|typescript|script|program)\b/.test(q) ? 'mail' : placeOf(q.replace(/^(?:write|create|make|show me|give me|i need|i want)\s+(?:me\s+)?(?:a |an |the |some )?(?:(?:small|simple|short|python|javascript|node\.?js)\s+)*(?:function|script|program|code|example|sample)\s+(?:in \w+ )?(?:that|which|to|for|sending|who|how)\s*(?:can |to )?/, 'send ').replace(/^send sends?\b/, 'send').replace(/^send (?:posts?|post|writes?|notif\w+)\b/, 'send').replace(/^(?:how (?:do|can|could) i|can i)\s+/, '').replace(/\b(?:with|from|in|using|by) (?:a )?(?:python|javascript|node(?:\.?js)?|typescript|code|script|program)(?: \w+)?\b/, '').replace(/\s+/g, ' ').trim());
    if (!place || NOTJS.test(q)) return ''; const isJs = /javascript|node|typescript/.test(q);
    return `${made(place, isJs)}\n\nPaste your program, then I put it in at the right place.`;
  };

  const change = F.programChange;
  // "Send this program to Ben by e-mail": the chat has no way out
  const itself = (q, p) => {
    if (!ITSELF.test(q) || !/\b(?:teams|slack|e-?mails?|mail|outlook)\b|\bto \w+/.test(q)) return ''; const file = py(p) ? 'main.py' : java(p) ? 'Main.java' : p.tag === 'typescript' ? 'main.ts' : 'main.js', to = (/\bto (?!me\b|my\b|the\b|our\b|teams\b|slack\b)([a-z]+)\b/.exec(q) || [])[1], x = F.programRead(p.code, p.lang);
    return `I cannot send anything from this chat. Save the program as ${tick(file)} and attach it, or better: put it into Git or a shared folder and send the link, because many mail systems block files with programs.\n\nA text that fits:\n\n**Subject:** A small program: ${file}\n\nHi ${to ? cap(to) : 'everybody'},\n\nhere is the program we talked about.${x && x.short ? ` ${x.short}` : ''} Tell me if something does not work for you.\n\nBest regards,\n[Your name]`;
  };
  F.programChange = (q0, p) => (p.rd && (aboutSender(M.small(q0), q0, p) || twoPlaces(M.small(q0), p) || sends(M.small(q0), p) || itself(M.small(q0), p))) || change(q0, p);
})();
