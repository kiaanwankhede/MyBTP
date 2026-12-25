/* Made-up files for pasted programs. A program that reads sales.csv cannot run in the chat, because nobody gave the file.
   So the chat writes a few lines itself: the columns, words and patterns come from the program.
   F.sampleFile(name, program) gives the text of such a file, or '' when the program does not say enough. */
(() => {
  const F = FakeLLM, X = F.programKit, O = F.programOut;
  const { esc, uniq, sample, fence } = X, { tick, and } = F.codeKit, { rowsFor } = O;

  /* ---------- a text that a regular expression finds: ERROR (\w+) gives "ERROR Timeout" ---------- */
  const WORDS = ['Timeout', 'Login', 'Printer'], NUMBERS = ['100', '50', '70'];
  const READY = [
    ['asha@example.com', 'ben@example.com', 'chris@example.com'], ['https://example.com/help', 'https://example.com/start', 'https://example.com/news'], ['http://example.com', 'http://example.org', 'http://example.net'],
    ['2026-03-14', '2026-04-02', '2026-05-20'], ['14.03.2026', '02.04.2026', '20.05.2026'], ['14/03/2026', '02/04/2026', '20/05/2026'], ['10:30', '14:15', '16:45'], ['10:30:00', '14:15:20', '16:45:10'],
    ['10.0.0.1', '10.0.0.2', '10.0.0.3'], ['+49 40 1234567', '+91 20 7654321', '+1 212 5550100'], ['555-1234', '555-9876', '555-4321'],
  ];
  // the same expression for JavaScript, null when it cannot be read
  const inJs = (src, flags = '') => {
    const ignore = /\(\?[a-z]*i[a-z]*\)/.test(src) || /\bI(?:GNORECASE)?\b/.test(flags);
    try { return new RegExp(src.replace(/\(\?[a-zA-Z]+\)/g, '').replace(/\(\?P</g, '(?<').replace(/\(\?P=(\w+)\)/g, '\\k<$1>'), ignore ? 'i' : ''); } catch (e) { return null; }
  };
  const closingBracket = (src, i) => { let j = i + 1; if (src[j] === '^') j++; if (src[j] === ']') j++; while (j < src.length && src[j] !== ']') j += src[j] === '\\' ? 2 : 1; return j; };
  // n = 0, 1, 2: three different texts. want = words that the program looks for afterwards: if level == "ERROR"
  const textFor = (src0, n, want = []) => {
    const src = src0.replace(/\(\?[a-zA-Z]+\)/g, ''), re = inJs(src0); if (!re) return '';
    if (/[@:/.-]/.test(src)) { const full = inJs(`^(?:${src})$`), row = full && READY.find(l => full.test(l[0])); if (row) return row[n % 3]; }
    let i = 0; const open = n !== 1 ? [...want] : want.some(w => /^[A-Z]+$/.test(w)) ? ['INFO'] : [];
    const letters = many => (many ? [WORDS[n % 3], WORDS[n % 3].toLowerCase(), 'ABC', NUMBERS[n % 3], ' ', '-', '.'] : ['A', 'a', '5', ' ', '-', '.', '_', '"', '/']);
    const fits = (ok, count, many) => {
      const k = many ? open.findIndex(w => ok.test(w)) : -1; if (k >= 0) return open.splice(k, 1)[0];
      if (count === null) return letters(many).find(t => ok.test(t)) || '';
      const base = ok.test('2') && !ok.test('A') ? (count === 4 ? '2026' : count === 2 ? ['03', '05', '10'][n % 3] : '1234567890') : ok.test('A') ? 'ABCDEFGHIJ' : ok.test('a') ? 'abcdefghij' : '';
      return base.length >= count ? base.slice(0, count) : '';
    };
    const alternatives = () => { const l = [sequence()]; while (src[i] === '|') { i++; l.push(sequence()); } return l[n % l.length]; };
    const sequence = () => { let t = ''; while (i < src.length && src[i] !== '|' && src[i] !== ')') t += item(); return t; };
    const item = () => {
      const c = src[i]; let ok = null, one = '';
      if (c === '(') {
        const m = /^\((?:\?:|\?P<\w+>|\?(<?[=!]))?/.exec(src.slice(i)); i += m[0].length; const inner = alternatives(); i++; one = m[1] ? '' : inner;
      } else if (c === '[') { const end = closingBracket(src, i); ok = inJs(`^${src.slice(i, end + 1)}+$`); i = end + 1; }
      else if (c === '\\') { const e = src[i + 1]; i += 2; if (/[wdsWDS]/.test(e)) ok = inJs(`^\\${e}+$`); else if (!/[bBAZ]/.test(e)) one = { n: '\n', t: '\t' }[e] || e; }
      else if (c === '.') { i++; ok = /^[^\n]+$/; }
      else { i++; one = c === '^' || c === '$' ? '' : c; }
      const q = /^(?:([*+?])|\{(\d+)(?:,(\d*))?\})\??/.exec(src.slice(i)); if (q) i += q[0].length;
      if (!ok) return one.repeat(q && q[2] ? Number(q[2]) : 1);
      return q && q[2] ? fits(ok, Number(q[2])) : fits(ok, null, !!q && q[1] !== '?');
    };
    const text = alternatives(); return text && re.test(text) ? text : '';
  };

  /* ---------- rows and columns ---------- */
  const parsed = text => { try { return JSON.parse(text.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')); } catch (e) { return null; } };
  const cell = (v, sep) => { const s = v === true ? 'True' : v === false ? 'False' : v === null ? '' : String(v); return s.includes(sep) || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s; };
  const table = (rows, sep, head) => [...(head ? [Object.keys(rows[0]).join(sep)] : []), ...rows.map(r => Object.values(r).map(v => cell(v, sep)).join(sep))].map(l => `${l}\n`).join('');
  // the loop variables whose fields are read by name: r["amount"] and row["amount"] mean the same
  const byName = body => {
    const vars = uniq([...body.matchAll(/\bfor\s+(?:\w+\s*,\s*)?(\w+)\s+in\b|\blambda\s+(\w+)\s*:|^(\w+)\s*=\s*(?:next\(|json\.loads\(\s*\w+)/gm)].map(m => m[1] || m[2] || m[3])).filter(v => new RegExp(`(?<![\\w.])${esc(v)}(?:\\[["']|\\.get\\(["'])`).test(body));
    if (!vars.length) return null; const all = body.replace(new RegExp(`(?<![\\w.])(?:${vars.map(esc).join('|')})(?=\\[["']|\\.get\\(["'])`, 'g'), 'row'); return parsed(rowsFor('row', all) || 'null');
  };
  // columns by number, row[1], or by unpacking, name, amount = row
  const byNumber = (body, isRow) => {
    let text = body, names = null;
    const unpack = [...body.matchAll(/\bfor\s+\(?(\w+(?:\s*,\s*\w+)+)\)?\s+in\s+([^:\]]+)|^(\w+(?:\s*,\s*\w+)+)\s*=\s*(.+)$/gm)].find(m => isRow(m[2] || m[4]));
    if (unpack) {
      names = (unpack[1] || unpack[3]).split(',').map(x => x.trim()); names.forEach(n => { text = text.replace(new RegExp(`(?<![\\w."'])${n}\\b(?!\\s*=(?!=))`, 'g'), `row["${n}"]`); }); text += `\n${names.map(n => `row["${n}"]`).join('\n')}`;
    } else {
      const rows = uniq([...body.matchAll(/\bfor\s+(\w+)\s+in\s+([^:\]]+)|^(\w+)\s*=\s*(.+)$/gm)].filter(m => isRow(m[2] || m[4])).map(m => m[1] || m[3])); const v = rows.find(x => new RegExp(`\\b${esc(x)}\\[\\d\\]`).test(body)); if (!v) return null;
      const last = Math.max(...[...body.matchAll(new RegExp(`\\b${esc(v)}\\[(\\d)\\]`, 'g'))].map(m => Number(m[1]))), used = [];
      names = Array.from({ length: last + 1 }, (_, i) => {
        const at = `${esc(v)}\\[${i}\\]`, number = new RegExp(`(?:int|float)\\(\\s*${at}`).test(body), own = new RegExp(`\\b(\\w+)\\s*=\\s*(?:int\\(|float\\(|str\\()?\\s*${at}|["'](\\w+)["']\\s*:\\s*(?:int\\(|float\\()?\\s*${at}`).exec(body);
        const name = [own && (own[1] || own[2]), ...(number ? ['amount', 'quantity', 'price'] : ['name', 'city', 'status', 'note'])].find(x => x && !used.includes(x)) || `column${i + 1}`; used.push(name); return name;
      });
      names.forEach((n, i) => { text = text.replace(new RegExp(`\\b${esc(v)}\\[${i}\\]`, 'g'), `row["${n}"]`); }); text += `\n${names.map(n => `row["${n}"]`).join('\n')}`;
    }
    const rows = parsed(rowsFor('row', text) || 'null'); return rows && rows.map(r => Object.fromEntries(names.map(n => [n, r[n]])));
  };
  const SEPARATOR = /\.(?:split|r?partition)\(\s*(["'])((?:\\t|[^"'\w\s\\]|: |, |; | - )+)\1/;

  const csvFile = body => {
    const sep = ((/delimiter\s*=\s*["'](\\t|.)["']/.exec(body) || [])[1] || ',').replace('\\t', '\t');
    if (/\bDictReader\(/.test(body)) { const rows = byName(body) || [{ name: 'Asha', city: 'Pune' }, { name: 'Ben', city: 'Berlin' }]; return table(rows, sep, true); }
    const readers = ['csv.reader(', ...[...body.matchAll(/^(\w+)\s*=\s*(?:list\()?csv\.reader\(/gm)].map(m => m[1])], skips = /\bnext\(|\[1:\]|\bheader\b/.test(body);
    const fromReader = s => readers.some(r => (r.endsWith('(') ? s.includes(r) : new RegExp(`^\\(?${r}\\b`).test(s.trim()))), loops = [...body.matchAll(/\bfor\s+(\w+)\s+in\s+([^:\]]+)/g)].filter(m => fromReader(m[2])).map(m => m[1]);
    const rows = byNumber(body, s => fromReader(s) || loops.includes(s.trim())) || [{ name: 'Asha', city: 'Pune' }, { name: 'Ben', city: 'Berlin' }]; return table(rows, sep, skips);
  };

  /* ---------- JSON, by the keys that the program reads ---------- */
  const VALUES = {
    model: 'gpt-5-mini', temperature: 0.2, max_tokens: 500, language: 'en', debug: true, enabled: true, active: true, done: false, port: 8080, timeout: 30, version: '1.0', tags: ['new', 'urgent'], email: 'asha@example.com', items: ['Desk', 'Lamp'], roles: ['admin', 'viewer'],
    skills: ['Python', 'SQL'], theme: 'dark', color: 'blue', database: 'sales', user: 'asha', id: 1, age: 30, text: 'Call Ben',
  };
  // the value of a key. what = the default value in .get("days", 0)
  const valueFor = (key, what = '') => {
    if (key in VALUES) return VALUES[key]; const v = parsed(sample(key, '', false)), fits = /^-?\d/.test(what) ? 'number' : /^["']/.test(what) ? 'string' : ''; if (!fits || typeof v === fits) return v; return fits === 'number' ? 3 : 'example';
  };
  const STEP = '\\[(?:\\d+|["\']\\w+["\'])\\]|\\.get\\(\\s*["\']\\w+["\'][^()]*\\)';
  const jsonFile = (body0, p) => {
    // person.name is a mistake for person["name"], and it shows which fields the file has
    const body = body0.replace(/(?<![\w."'])(\w+)\.(\w+)\b(?!\()/g, (all, v, k) => (new RegExp(`\\bfor\\s+${v}\\s+in\\b|^${v}\\s*=\\s*json\\.loads?\\(`, 'm').test(body0) && !/^(?:json|csv|os|sys)$/.test(v) ? `${v}["${k}"]` : all));
    // the variable with the data: data = json.load(f), also through a function of the program: data = load("scores.json")
    const makers = p.rd.C.fns.filter(f => { const b = O.bodyOf(f, p), x = (/^(\w+)\s*=\s*json\.loads?\(/m.exec(b) || [])[1]; return /\breturn\s+json\.loads?\(/.test(b) || (x && new RegExp(`\\breturn\\s+${x}\\b`).test(b)); });
    const vars = uniq([...body.matchAll(new RegExp(`^(\\w+)\\s*=\\s*(?:json\\.loads?${makers.map(f => `|${esc(f)}`).join('')})\\(`, 'gm'))].map(m => m[1])), defaults = {};
    const grown = vars.map(v => new RegExp(`(?<![\\w.])${v}\\.(?:append|insert)\\((?:0,\\s*)?(\\{.*\\}|.*)\\)$`, 'm').exec(body)).find(Boolean);
    if (grown) { const ks = [...grown[1].matchAll(/["'](\w+)["']\s*:/g)].map(m => m[1]); return `${JSON.stringify([ks.length ? Object.fromEntries(ks.map(k => [k, valueFor(k)])) : 'Call Ben'], null, 2)}\n`; }
    const tree = {}, lists = new Map(), keys = t => [...t.matchAll(/\[(\d+)\]|["'](\w+)["']/g)].map(m => (m[1] ? `#${m[1]}` : m[2]));
    const roots = [`json\\.loads?\\((?:[^()]|\\([^()]*\\))*\\)`, ...vars.map(v => `(?<![\\w."'])${v}`)]; for (const m of body.matchAll(/\.get\(\s*["'](\w+)["']\s*,\s*([^()]+)\)/g)) defaults[m[1]] = m[2];
    for (const r of roots) {
      for (const m of body.matchAll(new RegExp(`${r}((?:${STEP})+)`, 'g'))) { let t = tree; keys(m[1].replace(/,.*?\)/g, ')')).forEach(k => { t[k] = t[k] || {}; t = t[k]; }); }
      for (const m of body.matchAll(new RegExp(`\\bfor\\s+(\\w+)\\s+in\\s+(?:enumerate\\(|sorted\\(|reversed\\()?${r}((?:${STEP})*)(?!\\.items)`, 'g'))) {
        const rows = parsed(rowsFor(m[1], body) || 'null'); lists.set(keys(m[2]).join('/'), rows || (new RegExp(`(?:int|float)\\(${m[1]}\\)|\\b${m[1]}\\s*[-+*/%<>]`).test(body) ? [3, 1, 2] : VALUES[keys(m[2]).pop()] || ['Asha', 'Ben']));
      }
      const pairs = new RegExp(`\\bfor\\s+(\\w+)\\s*,\\s*(\\w+)\\s+in\\s+${r}((?:${STEP})*)\\.items\\(\\)`).exec(body); if (pairs) lists.set(keys(pairs[3]).join('/'), { Asha: 3, Ben: 5 });
    }
    if (lists.has('')) return `${JSON.stringify(lists.get(''), null, 2)}\n`;
    const build = (t, path) => {
      const at = path.join('/'); if (lists.has(at)) return lists.get(at); const names = Object.keys(t);
      if (!names.length) return valueFor(path[path.length - 1] || '', defaults[path[path.length - 1]]); if (names.every(k => /^#/.test(k))) return [build(t[names[0]], [...path, names[0]])];
      return Object.fromEntries(names.filter(k => !/^#/.test(k)).map(k => [k, build(t[k], [...path, k])]));
    };
    lists.forEach((l, at) => { let t = tree; at.split('/').forEach(k => { t[k] = t[k] || {}; t = t[k]; }); });
    return `${JSON.stringify(Object.keys(tree).length ? build(tree, []) : { name: 'Asha', city: 'Pune' }, null, 2)}\n`;
  };

  /* ---------- lines of text ---------- */
  const BYNAME = [
    [/names?|people|persons?|users?|customers?|employees?|members?|students?|guests?/, ['Chris', 'Asha', 'Ben']], [/numbers?|scores?|values|prices|amounts|temperatures?/, ['10', '20', '30']], [/cit(?:y|ies)|places/, ['Pune', 'Berlin', 'Paris']], [/countr/, ['India', 'Germany', 'France']],
    [/words?|vocabulary/, ['printer', 'desk', 'lamp']], [/todo|tasks?/, ['Call Asha', 'Order paper', 'Write the report']], [/mails?|contacts?/, ['asha@example.com', 'ben@example.com', 'chris@example.com']], [/urls?|links?/, ['https://example.com', 'https://example.org', 'https://example.net']],
    [/questions?/, ['How many leave days do I have?', 'Who repairs the printer?']], [/tickets?|issues|complaints?/, ['The printer on floor 3 does not work.', 'I cannot log in.']], [/reviews?|feedback|comments/, ['The desk is great.', 'The lamp broke after two days.']], [/\.log$|\blogs?\b/, ['INFO started', 'ERROR Timeout', 'INFO finished']],
  ];
  const textFile = (body, name) => {
    const lines = l => l.map(x => `${x}\n`).join(''); const row = /json\.loads\(/.test(body) && byName(body); if (row) return lines(row.map(r => JSON.stringify(r)));
    // what the program looks for: patterns, words in a line, the beginning of a line
    const patterns = [...body.matchAll(/\bre\.(?:findall|search|match|fullmatch|finditer|compile)\(\s*(r?)(["'])((?:\\.|(?!\2).)*)\2/g)].map(m => (m[1] ? m[3] : m[3].replace(/\\\\/g, '\\')));
    if (patterns.length) {
      const want = uniq([...body.matchAll(/==\s*["'](\w+)["']/g)].map(m => m[1])), texts = patterns.flatMap(x => [0, 1, 2].map(n => textFor(x, n === 2 && !want.length ? 0 : n, want))).filter(Boolean); if (!texts.length) return ''; const alone = patterns.some(x => /^\^|\$$/.test(x)), other = ['INFO started', 'Good morning', '---'].find(t => !patterns.some(x => (inJs(x) || /^/).test(t)));
      const put = (t, i) => (alone || /\s/.test(t) || /^[A-Z]/.test(t) ? t : [`Write to ${t} please.`, `See ${t} for more.`, `Again ${t} today.`][i % 3]); const l = texts.map(put); if (other) l.splice(1, 0, other); return lines(l);
    }
    const split = SEPARATOR.exec(body);
    if (split) {
      const sep = split[2].replace('\\t', '\t'), note = /\.startswith\(\s*["']#/.test(body) ? ['# settings'] : []; const pair = /\b(?:key|k)\s*,\s*(?:value|val|v)\b/.test(body);
      if (pair) return lines([...note, ...(/(?:int|float)\(\s*(?:value|val|v)\b/.test(body) ? [['width', 10], ['height', 20], ['depth', 30]] : [['language', 'English'], ['color', 'blue'], ['size', 'large']]).map(x => x.join(sep))]);
      const rows = byNumber(body, s => s.includes('.split(') || s.includes('partition(')); const skips = /\bnext\(|\[1:\]/.test(body);
      if (rows) return lines(note) + table(rows, sep, skips && /[,;\t|]/.test(sep)); return lines([['name', 'Asha'], ['city', 'Pune'], ['days', '30']].map(x => x.join(sep)));
    }
    const wanted = uniq([...body.matchAll(/(["'])([^"'\\]{1,30})\1\s+(?:not\s+)?in\s+\w+|\.(?:startswith|endswith|count|find|index)\(\s*(["'])([^"'\\]{1,30})\3|\]\s*==\s*(["'])([^"'\\]{1,30})\5/g)].map(m => m[2] || m[4] || m[6])).slice(0, 2);
    const whole = [...body.matchAll(/^(\w+)\s*=\s*(?:\w+\.readlines\(\)|\w+\.read\(\)\.split(?:lines\(\)|\(["']\\n["']\))|list\(\w+\)|\[\w+\.r?strip\(\)\s+for\s+\w+\s+in\s+\w+\])$/gm)].map(m => m[1]).filter(v => new RegExp(`["']\\s+(?:not\\s+)?in\\s+${v}\\b|\\b${v}\\.(?:index|count|remove)\\(["']`).test(body)), lineIs = /^for\s+(\w+)\s+in\s+[\s\S]*\b\1(?:\.\w+\(\))*\s*[!=]=\s*["']/m.test(body);
    const exact = [...body.matchAll(/^for\s+(\w+)\s+in\s+[^\n]*:\n([\s\S]*)/gm)].flatMap(m => [...m[2].matchAll(new RegExp(`(?<![\\w.])${m[1]}(?:\\.\\w+\\(\\))*\\s*==\\s*(["'])([^"'\\\\]{1,30})\\1`, 'g'))].map(x => x[2]));
    if (exact.length) { const l = ['yes', 'no', 'y', 'n', 'true', 'false'].includes(exact[0].toLowerCase()) ? ['no', 'yes', 'no'] : ['Chris', 'Ben'].filter(x => !exact.includes(x)); uniq(exact).filter(x => !l.includes(x)).forEach(x => l.splice(1, 0, x)); return lines(l); }
    if (wanted.length && whole.length) { const l = ['Chris', 'Ben', 'Dora'].filter(x => !wanted.includes(x)); l.splice(1, 0, ...wanted); return lines(l); }
    if (wanted.length && !lineIs) { const more = w => (/^\w+$/.test(w) && w === w.toUpperCase() ? [`${w} Timeout`, `${w} Login failed`] : /^\W+$/.test(w) ? [`${w} a note`] : [`${w} one`, `two ${w}`]); const l = wanted.flatMap(more); l.splice(1, 0, 'INFO started'); return lines(l); }
    if (/\b(?:int|float)\(\s*\w+(?:\.\w+\(\))?\s*\)|\bmap\(\s*(?:int|float)\s*,/.test(body)) return /\.split\(\)/.test(body) ? lines(['3 1 2', '10 20']) : lines(['10', '20', '30']);
    const kind = BYNAME.find(([re]) => new RegExp(`(?:^|[^a-z])(?:${re.source})`).test(name.toLowerCase())); if (kind && (!/\.split\(\)/.test(body) || /number|score|value|price|amount|temperature/.test(name.toLowerCase()))) return lines(kind[1]);
    return /\bCounter\(|\.split\(\)|\bwords?\b/.test(body) ? lines(['the cat and the dog', 'the bird and the cat']) : lines(['First line', 'Second line', 'Third line']);
  };

  F.sampleFile = (name, p) => {
    if (!p || !p.rd) return ''; const body = p.rd.rows.map(r => r.t).join('\n'), end = (/\.(\w+)$/.exec(name) || [])[1] || '';
    if (/^json$/.test(end) || (!/^(?:csv|tsv|txt|log|md)$/.test(end) && /\bjson\.load\(/.test(body))) return jsonFile(body, p);
    return /\bcsv\.(?:Dict)?[rR]eader\(/.test(body) && !/^(?:txt|log|md)$/.test(end) ? csvFile(body) : textFile(body, name);
  };
  F.textForPattern = textFor;

  /* ---------- questions about the files of a program ---------- */
  const FILE = '(?:(?:the|this|that|its|a|my) )?(?:\\w+ )?(?:file|files|csv|json|[\\w-]+\\.\\w{2,5})';
  const LOOK = new RegExp(`^(?:what|how) (?:does|do|must|should|will|would|has|have) ${FILE} (?:have to |to )?(?:look(?: like)?|contain|hold|have in it|be built)|^what (?:is|are|stands?|comes|will be|gets) (?:written )?(?:in|into|inside(?: of)?) ${FILE}$|^(?:show|give) me (?:${FILE}|(?:some )?(?:sample|example|test) (?:data|input|lines))|^(?:which|what) (?:format|columns?|fields?|keys?) (?:does|do|must|should|has) ${FILE} .*|^what does (?:it|the program) write(?: (?:to|into|in) ${FILE})?$`, 'i');
  const AGAIN = new RegExp(`^how (?:do|can|could|would) (?:i|we|you) (?:read|open|load|get) (?:it|them|${FILE}|the (?:data|names|list|entries|rows|values|text))(?: (?:again|back|in|later|again later|in another program|from (?:it|${FILE})))*$`, 'i');
  const shape = r => {
    const parts = [r.files ? O.wrote({ ...r, out: '' }) : ''];
    Object.entries(r.made || {}).forEach(([n, t]) => {
      const head = /\.csv$/.test(n) && /[a-z]/i.test(t.split('\n')[0]) ? t.split('\n')[0].split(/[,;\t]/) : [];
      parts.push(`The program does not bring ${tick(n)} with it. A small one that fits:\n\n${O.printed(t)}${head.length && head.every(h => /^\w+$/.test(h)) ? `\n\nThe names in the first line count, because the program asks for them: ${and(head.map(tick))}.` : ''}`);
    }); return parts.filter(Boolean).join('\n\n');
  };
  const readAgain = r => {
    const [n, t] = Object.entries(r.files || {})[0] || []; if (!n) return '';
    const code = /^\s*[[{]/.test(t) ? `import json\n\nwith open("${n}") as f:\n    data = json.load(f)\nprint(data)` : /\.csv$/.test(n) ? `import csv\n\nwith open("${n}", newline="") as f:\n    rows = list(csv.DictReader(f))\nprint(rows)` : `with open("${n}") as f:\n    lines = [line.strip() for line in f]\nprint(lines)`;
    const back = F.pyRun(code, { files: { [n]: t } }); return `Open it without ${tick('"w"')}, then it is opened for reading:\n\n${fence('python', code)}${O.known(back) && back.out ? `\n\nIt prints:\n\n${O.printed(back.out)}` : ''}`;
  };
  // the made-up files with one thing changed: "if the file is empty", "if there are no errors in it", "if a key is missing"
  const other = (clause, made, p) => {
    const l = clause.toLowerCase(), [n, t] = Object.entries(made)[0], put = (text, what) => ({ files: { ...made, [n]: text }, what }); let m;
    if (/\b(?:empty|blank) lines?\b|\blines? (?:is|are) empty\b/.test(l)) return put(`${t}\n`, 'With an empty line at the end');
    if (/\bfile\b.*\b(?:is|was|were) empty\b|\bempty file\b|\bnothing (?:is )?in (?:the|it)\b|\bno (?:lines|rows|data|entries|content)\b/.test(l)) { const head = /\.csv$/.test(n) && /\bno (?:rows|data|entries)\b/.test(l) ? `${t.split('\n')[0]}\n` : ''; return put(head, head ? 'With the first line only' : 'With an empty file'); }
    if (/\b(?:file|csv|json)\b.*\b(?:does not exist|doesn't exist|is missing|is not there|is not found|is gone)\b|\b(?:no|without (?:the|a)) (?:such )?file\b/.test(l)) return { files: {}, what: 'Without the file', gone: true };
    if ((m = /\b(?:key|field|column|entry|value)\s+["'`]?(\w+)["'`]?\s+(?:is|are) (?:missing|not there)|["'`]?(\w+)["'`]? (?:is|are) (?:missing|not (?:there|in the file))/.exec(l))) {
      const keys = uniq([...p.code.matchAll(/\[["'](\w+)["']\]/g)].map(x => x[1])), k = [m[1], m[2]].find(x => keys.includes(x)) || (/\b(?:a|the|one|some) (?:key|field|column|name)\b/.test(l) ? keys.find(x => t.includes(x)) : ''); if (!k) return null;
      if (/\.json$/.test(n)) { const cut = v => (Array.isArray(v) ? v.map(cut) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([x]) => x !== k).map(([x, y]) => [x, cut(y)])) : v); return put(`${JSON.stringify(cut(JSON.parse(t)), null, 2)}\n`, `Without ${tick(k)} in the file`); }
      const rows = t.split('\n').filter(Boolean).map(x => x.split(',')), i = rows[0].indexOf(k); return i < 0 ? null : put(rows.map(x => `${x.filter((_, j) => j !== i).join(',')}\n`).join(''), `Without the column ${tick(k)}`);
    }
    if ((m = /\b(?:there (?:is|are)|it (?:has|contains)|the file (?:has|contains))? ?no (?:line with |lines with )?["'`]?(\w{3,}?)s?["'`]?(?: (?:in|inside) (?:it|the file)| lines?)?$/.exec(l))) { const rest = t.split('\n').filter(x => !x.toLowerCase().includes(m[1])).join('\n'); if (rest !== t && rest.trim()) return put(rest, `Without a line that has ${tick(m[1])}`); }
    return null;
  };
  F.fileAsk = (q0, p) => {
    if (p.lang !== 'python' || !/\bopen\(|\.(?:read|write)_text\(/.test(p.code)) return ''; const q = q0.replace(/[?!.]+$/, '').trim(), clause = (O.IF.exec(q0) || [])[1]; if (!clause && !LOOK.test(q) && !AGAIN.test(q)) return '';
    const r = O.play(p); if (!O.known(r) || (!r.made && !r.files)) return ''; if (AGAIN.test(q) && r.files) return readAgain(r); if (LOOK.test(q)) return shape(r); if (!clause || !r.made) return '';
    const x = other(clause, r.made, p); if (!x) return ''; const now = O.play(p, x.files); if (!O.known(now) || (x.gone && now.error)) return ''; return O.ran(p, p.code, x.what, { ...r, told: true }, false, x.files);
  };
})();
