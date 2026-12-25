/* An entry that is not there: "What happens if the book does not exist?", "What if I ask for INR?", "What does /books/99
   give?", "Return 0 when it does not exist", "Add a check for unknown currencies".
   A Python program is really run with such a value (js/fakellm-code-run.js), also the functions behind the routes of FastAPI
   and Flask: small stand-ins replace the package, nothing goes over a network. For JavaScript the rules here say what
   `undefined` does next. js/fakellm-code-next.js asks `F.unknownEntry` first. Loads after fakellm-code-points.js. */
'use strict';
(() => {
  const F = FakeLLM, X = F.programKit, O = F.programOut, C = F.changeKit, V = F.reviewKit;
  const { fence, esc, uniq, target, paramsOf, insideOf, routesOf, fieldsOf, sample } = X, { tick, and, cap, pieces } = F.codeKit;
  const isPy = p => p.lang === 'python', isJs = p => p.lang === 'javascript' && !(p.rd && p.rd.lang === 'java');
  const grab = (t, tag) => { const m = /```\w*\n([\s\S]*?)\n```/.exec(t || ''); return m ? m[1] : tag || ''; };

  /* ---------- the names of things ---------- */
  const words = s => String(s).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const single = w => (/ies$/.test(w) ? w.replace(/ies$/, 'y') : /(?:ss|us|is)$/.test(w) ? w : /(?:ch|sh|x|ss)es$/.test(w) ? w.replace(/es$/, '') : w.replace(/s$/, ''));
  // words that fit to every entry
  const GENERAL = /^(?:it|that|this|one|entry|item|element|record|row|object|value|key|id|number|name|code|thing|result|parameter|argument|something|anything|data|input)$/;
  const PLAIN = /^(?:id|ids|key|name|no|nr|number|code|get|find|by|the|of|to|by|from|all|my|req|params|query|body|dict|list|map|table|data|str|int|parse|string|lower|upper|strip|trim|case)$/;

  /* ---------- where does the program look for one entry? ---------- */
  // the words between the brackets: `book_id`, `int(book_id)`, `req.params.id`, `Number(req.params.id)`
  const KEY = '(?:(?:int|str|float|Number|String|parseInt)\\()?[A-Za-z_][\\w.]*(?:\\(\\))?(?:, 10)?\\)?';
  const TYPES = /^(?:list|dict|tuple|set|frozenset|type|List|Dict|Tuple|Set|Optional|Union|Literal|Annotated|Callable|Iterable|Iterator|Sequence|Mapping|Any|Generator|Array|Promise|Record|Map)$/;
  const literalOf = (n, p) => { const r = p.rd.rows.find(x => target(x) === n && /=\s*[[{(]|=\s*(?:new\s+Map|dict|defaultdict|Counter|list)\(/.test(x.t)); return r ? { r, text: p.code.split('\n').slice(r.a - 1, r.b).join('\n').replace(/^[^=]*=\s*/, '').replace(/;\s*$/, '') } : null; };
  // dict, list, default (defaultdict), count (Counter), map (Map of JavaScript), table (pandas), text or ''
  const kindOf = (n, p) => {
    const l = literalOf(n, p); if (l) return /^(?:\{|dict\()/.test(l.text) ? 'dict' : /^(?:\[|list\()/.test(l.text) ? 'list' : /^defaultdict/.test(l.text) ? 'default' : /^Counter/.test(l.text) ? 'count' : /^new\s+Map/.test(l.text) ? 'map' : '';
    if (new RegExp(`^\\s*${esc(n)}\\s*=\\s*(?:pd\\.|\\w+\\[|\\w+\\.(?:merge|groupby|copy|query))`, 'm').test(p.code)) return 'table'; if (new RegExp(`\\b${esc(n)}\\s*:\\s*dict\\b`).test(p.code)) return 'dict'; if (new RegExp(`\\b${esc(n)}\\s*:\\s*list\\b`).test(p.code)) return 'list';
    if (new RegExp(`^\\s*(?:const |let |var )?${esc(n)}\\s*=\\s*.*(?:json\\.load|JSON\\.parse|\\.json\\(\\))`, 'm').test(p.code)) return 'dict'; return new RegExp(`\\b${esc(n)}\\.(?:items|keys|values)\\(`).test(p.code) ? 'dict' : new RegExp(`\\b${esc(n)}\\.(?:append|sort|push|map|filter)\\(`).test(p.code) ? 'list' : '';
  };
  // the function that holds a line, the innermost one
  const holder = (r, p) => p.rd.C.fns.map(f => ({ f, x: insideOf(f, p) })).filter(y => y.x && y.x.body.includes(r)).sort((a, b) => a.x.body.length - b.x.body.length).map(y => y.f)[0] || '';
  // a loop that runs over the collection itself never asks for an entry that is not there
  const fromLoop = (key, n, p) => p.rd.rows.some(r => new RegExp(`\\bfor\\s*\\(?\\s*(?:const |let |var )?[\\[(]?\\s*(?:\\w+\\s*,\\s*)*${esc(key)}\\b[^\\n]*(?:\\b(?:in|of)\\b[^\\n]*\\b${esc(n)}\\b|=\\s*\\d)`).test(r.t) || new RegExp(`\\bfor ${esc(key)} in range\\(`).test(r.t));
  const REQUEST = /^(?:request|req|os|sys|vcap|argv|args|kwargs|environ|params|headers|df|self|this|st|session_state|message|response|result|choices|data)$/;

  const lookups = p => {
    if (p.finds) return p.finds; const out = [], py = isPy(p), rows = p.rd.rows; const add = (r, x) => { if (!out.some(y => y.r === r && y.from === x.from && y.key === x.key)) out.push({ r, fn: holder(r, p), ...x }); };
    rows.forEach((r, i) => {
      if (r.imports || r.note || r.field || /^@/.test(r.t)) return; const t = r.t; let m;
      const index = new RegExp(`(?<![\\w.\\])])([A-Za-z_]\\w*)\\[(${KEY})\\](?!\\s*(?:[-+*/]|//)?=(?!=))`, 'g');
      while ((m = index.exec(t))) { const [, n, key] = m; if (TYPES.test(n) || REQUEST.test(n) || /^(?:True|False|None|true|false|null)$/.test(key)) continue; const kind = kindOf(n, p); if (/^(?:table|text)$/.test(kind) || fromLoop(key, n, p)) continue; add(r, { how: /^del\b/.test(t) || /^delete\b/.test(t) ? 'del' : 'index', from: n, key, kind }); }
      if ((m = new RegExp(`(?<![\\w.])([A-Za-z_]\\w*)\\.(get|pop)\\((${KEY})(?:,\\s*([^()]+|\\[\\]|\\{\\}))?\\)`).exec(t)) && /^(?:dict|map|default|count)$/.test(kindOf(m[1], p)) && !fromLoop(m[3], m[1], p)) add(r, { how: m[2], from: m[1], key: m[3], kind: kindOf(m[1], p), other: m[4] || '' });
      if (py && (m = /\bnext\(\s*\(?\s*(\w+)\b[^\n]*?\bfor (?:\w+) in (\w+) if (.+?)\)/.exec(t))) add(r, { how: 'next', from: m[2], key: other(m[3], m[1]), kind: 'list', other: (/\)?,\s*(None|"[^"]*"|\{\}|0)\s*\)/.exec(t) || [])[1] || '', test: m[3], field: fieldOf(m[3], m[1]) });
      if (py && (m = /\[\s*(\w+)\b[^\n\]]*(?:\[[^\]]*\][^\n\]]*)*?\bfor (\w+) in (\w+) if ([^\n]+?)\]\[0\]/.exec(t))) add(r, { how: 'first', from: m[3], key: other(m[4], m[2]), kind: 'list', test: m[4], field: fieldOf(m[4], m[2]) });
      if (py && (m = /(?<![\w.])(\w+)\.index\((\w+)\)/.exec(t))) add(r, { how: 'at', from: m[1], key: m[2], kind: 'list' });
      if ((m = /(?<![\w.])(\w+)\.(find|filter)\(\(?\s*(\w+)\s*\)?\s*=>\s*(.+)$/.exec(t)) && !py && (m[2] === 'find' || /\)\[0\]/.test(m[4]))) add(r, { how: 'find', from: m[1], key: other(m[4].replace(/\)[^)]*$/, ''), m[3]), kind: 'list', field: fieldOf(m[4], m[3]) });
      if (/\bfetchone\(\)/.test(t)) add(r, { how: 'row', from: '', key: '', kind: 'db' });
      if (!py && (m = /\bawait\s+(SELECT\.one\b.*?from\((\w+)|(\w+)\.(?:findById|findOne|findByPk|findUnique)\()/.exec(t))) add(r, { how: 'one', from: m[2] || m[3], key: '', kind: 'db' });
      // for user in users: if user["id"] == user_id: return user
      const loop = py ? /^for (\w+) in (\w+):?$/.exec(t) : /^for\s*\((?:const|let|var)\s+(\w+)\s+of\s+(\w+)\)\s*\{?$/.exec(t), fn = loop && holder(r, p), inner = loop && rows[i + 1];
      if (fn && inner && inner.deep > r.deep && (m = py ? /^if (.+==.+):$/.exec(inner.t) : /^if\s*\((.+===?.+)\)/.exec(inner.t)) && (/\breturn\b/.test(inner.t) || (rows[i + 2] && /^return\b/.test(rows[i + 2].t) && rows[i + 2].deep > inner.deep))) {
        const last = insideOf(fn, p).body.pop(), end = last && last.deep <= r.deep && /^(?:return\b|raise\b|throw\b)/.test(last.t) ? last : null; if (new RegExp(`\\b${loop[1]}\\b`).test(m[1])) add(inner, { how: 'loop', from: loop[2], key: other(m[1], loop[1]), kind: 'list', end, loop: r, field: fieldOf(m[1], loop[1]) });
      }
    });
    return (p.finds = out);
  };
  // `u["id"] == user_id` => user_id; `(o) => o.id === Number(req.params.id)` => Number(req.params.id)
  const other = (test, v) => { const s = String(test).split(/\s(?:and|&&)\s/)[0].split(/\s*===?\s*/); if (s.length !== 2) return ''; const mine = new RegExp(`(?<![\\w.])${esc(v)}\\b`), key = (mine.test(s[0]) ? s[1] : s[0]).trim(); return mine.test(key) || /^["'`\d]/.test(key) ? '' : key; };
  const fieldOf = (test, v) => (new RegExp(`(?<![\\w.])${esc(v)}(?:\\.(?:get\\(\\s*["'](\\w+)["']|(\\w+))|\\[["'](\\w+)["']\\])`).exec(test) || []).slice(1).find(Boolean) || '';

  // the words that name such an entry: books[book_id] => book
  const nouns = (p, x) => { const route = routesOf(p).find(r => (r.fn && r.fn === x.fn) || (r.r && !r.fn && C.block(r.r, p).rows.includes(x.r))); return uniq([...words(x.from).map(single), ...words(x.key), ...words(x.fn).map(single), ...(route ? words(route.path).map(single) : [])].filter(w => w.length > 2 && !PLAIN.test(w))); };
  // the word for the texts: book, currency, material
  const nounOf = (p, x) => { const route = routesOf(p).find(r => (r.fn && r.fn === x.fn) || (r.r && !r.fn && C.block(r.r, p).rows.includes(x.r))); const path = route && route.path.split('/').filter(y => y && !/[{<:]/.test(y)).pop(); return path ? single(path.toLowerCase()) : words(x.key).filter(w => !PLAIN.test(w) && w.length > 2).pop() || single(words(x.from).pop() || 'entry'); };

  /* ---------- the entries that are there, and a value that is not ---------- */
  const known = (p, x) => {
    const l = x.from && literalOf(x.from, p); if (!l) return []; const t = l.text.replace(/^(?:dict|list|new\s+Map)\(\s*/, '');
    if (/^\{/.test(t)) return pieces(t.replace(/^\{/, '').replace(/\}\s*\)?\s*$/, '')).map(y => (/^\s*(["'][^"']*["']|[\w.-]+)\s*:/.exec(y) || [])[1]).filter(Boolean).map(k => (/^["'\d-]/.test(k) ? k : isPy(p) ? k : `'${k}'`));
    if (/^\[/.test(t) && x.field) return [...t.matchAll(new RegExp(`["']?\\b${esc(x.field)}\\b["']?\\s*:\\s*("[^"]*"|'[^']*'|[\\w.-]+)`, 'g'))].map(y => y[1]); return [];
  };
  const quote = (p, s) => (isPy(p) || !/'/.test(p.code) ? `"${s}"` : `'${s}'`);
  const plain = v => String(v).replace(/^["'`]|["'`]$/g, '');
  const has = (l, v) => l.some(k => plain(k) === plain(v));
  const strange = (p, x) => {
    const l = known(p, x), type = (paramsOf(x.fn, p).find(y => new RegExp(`\\b${esc(y.n)}\\b`).test(x.key)) || {}).type || ''; const nums = l.length ? l.every(k => /^-?[\d.]+$/.test(k)) : /int|number/.test(type) || /(?:^|_)(?:id|no|nr|number)$|Id$/.test(x.key) || (x.kind === 'list' && x.how === 'index');
    if (nums) return ['99', '999', '12345'].find(v => !has(l, v)); const like = l.map(plain); const v = like.length && like.every(k => /^[A-Z]{3}$/.test(k)) ? 'XYZ' : like.length && like.every(k => /^[A-Z]+[-_]?\d+$/.test(k)) ? like[0].replace(/\d+$/, d => '9'.repeat(d.length)) : 'unknown'; return quote(p, has(l, v) ? `${v}99` : v);
  };
  // the value of a message, written as the program would write it: INR => "INR", 99 => 99
  const typed = (s, p, x) => { const t = plain(String(s).trim()); if (!t) return ''; const l = known(p, x), nums = l.length ? l.every(k => /^-?[\d.]+$/.test(k)) : /^-?\d+$/.test(t); if (/^-?\d+(?:\.\d+)?$/.test(t)) return nums ? t : quote(p, t); const same = l.find(k => plain(k).toLowerCase() === t.toLowerCase()); return same ? quote(p, plain(same)) : quote(p, t); };

  /* ---------- a Python program runs with such a value ---------- */
  // stand-ins for the parts of the packages that a route needs
  const STUBS = `import json
class HTTPException(Exception):
    def __init__(self, status_code=500, detail=None, headers=None):
        self.status_code = status_code
        self.detail = detail
class BaseModel:
    def __init__(self, **fields):
        for name, value in fields.items():
            setattr(self, name, value)
        self.all_fields = fields
    def model_dump(self, **more):
        return dict(self.all_fields)
    def dict(self, **more):
        return dict(self.all_fields)
class WebAnswer:
    def __init__(self, content=None, status_code=200, **more):
        self.content = content
        self.status_code = status_code
JSONResponse = WebAnswer
Response = WebAnswer
class WebRequest:
    def __init__(self, body, query):
        self.json = body
        self.form = body
        self.args = query
    def get_json(self, **more):
        return self.json
def Depends(*args, **more):
    return None
def Field(default=None, **more):
    return default
Query = Field
Path = Field
Body = Field
Header = Field
def jsonify(*args, **more):
    return args[0] if args else more
def abort(status, description=None):
    raise HTTPException(status, description)
def practice_plain(value):
    if isinstance(value, BaseModel):
        return value.model_dump()
    if isinstance(value, (list, tuple)):
        return [practice_plain(one) for one in value]
    if isinstance(value, dict):
        return {str(key): practice_plain(one) for key, one in value.items()}
    return value
def practice_call(status, function, *args, **more):
    try:
        out = function(*args, **more)
    except HTTPException as error:
        print(json.dumps([error.status_code, {"detail": error.detail}, "error"]))
        return
    if isinstance(out, tuple) and len(out) > 1 and isinstance(out[1], int):
        out, status = out[0], out[1]
    if isinstance(out, WebAnswer):
        out, status = out.content, out.status_code
    print(json.dumps([status, practice_plain(out)]))
`, FIRST = STUBS.split('\n').length - 1;
  const STD = /^(?:json|math|re|datetime|time|random|string|uuid|collections|itertools|functools|statistics|typing|dataclasses|enum|decimal|operator|copy|textwrap)$/;
  // the data and the functions without everything that needs a package, a server or a person, line by line
  const bare = p => {
    if (p.bare !== undefined) return p.bare; const L = p.code.split('\n'), rows = p.rd.rows; let keep = false;
    rows.forEach(r => {
      if (!r.deep) keep = r.imports ? STD.test((/^(?:from|import)\s+([\w]+)/.exec(r.t) || [])[1] || '') : /^(?:async\s+)?def\s|^class\s/.test(r.t) || /^\w+\s*(?::[^=]+)?=\s*(?:["'\d[{(-]|True\b|False\b|None\b|(?:dict|list|set|defaultdict|Counter|datetime|date|count|itertools\.count)\()/.test(r.t);
      if (!keep || /^@/.test(r.t)) for (let i = r.a - 1; i < r.b; i++) L[i] = '';
    });
    return (p.bare = STUBS + L.join('\n'));
  };
  // { value, out, error, line } of a call, or null when the small Python cannot run it
  const play = (p, call) => {
    if (!X.routesOf(p).length) { const r = O.run(p.code, { calls: [call], inputs: ['5', '5'] }), c = O.known(r) && r.calls && r.calls[0]; if (c) return c; }
    const r = F.pyRun(bare(p), { calls: [call], inputs: ['5', '5'] }), c = O.known(r) && !r.error && r.calls && r.calls[0]; return c ? { ...c, line: c.line > FIRST ? c.line - FIRST : 0 } : null;
  };

  /* ---------- a request to a route of FastAPI or Flask ---------- */
  const PATHPART = /[{<](?:(int|float|string|str|path|uuid):)?(\w+)(?::(\w+))?[}>]/g;
  const matchRoute = (p, me, path) => {
    const clean = path.replace(/\?.*$/, '').replace(/(.)\/$/, '$1'), all = routesOf(p); const fits = r => { const names = [], re = new RegExp(`^${r.path.replace(/(.)\/$/, '$1').split(/([{<][^}>]+[}>]|:\w+)/).map((s, i) => { if (!(i % 2)) return esc(s); names.push(s.replace(/[{}<>:]/g, ' ').trim().split(' ').pop()); return '([^/]+)'; }).join('')}$`); const m = re.exec(clean); return m ? { r, values: Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) } : null; };
    const l = all.map(fits).filter(Boolean); return l.find(x => x.r.me === me) || (me ? null : l.find(x => x.r.me === 'GET') || l[0]) || (l.length ? { wrong: l.map(x => x.r.me) } : null);
  };
  const status = r => Number((/status_code\s*=\s*(?:status\.HTTP_)?(\d{3})/.exec(r.r ? r.r.t : '') || [])[1] || 200);
  const pyText = v => (v === true ? 'True' : v === false ? 'False' : v === null ? 'None' : JSON.stringify(v));
  // { status, json, error, line, own } where own = the program itself chose this status; or { why } when the framework answers
  const request = (p, me, path) => {
    const hit = matchRoute(p, me, path); if (!hit || hit.wrong) return { status: hit ? 405 : 404, route: null, others: hit ? hit.wrong : null }; const { r, values } = hit, fast = /FastAPI|APIRouter/.test(p.code), args = [], query = Object.fromEntries(((/\?(.*)$/.exec(path) || [])[1] || '').split('&').filter(Boolean).map(s => s.split('=').map(decodeURIComponent)));
    if (!r.fn) return null; for (const a of r.args) {
      const inPath = a.n in values, v = inPath ? values[a.n] : query[a.n], type = a.type || (new RegExp(`[{<](int|float):${esc(a.n)}[}>]`).exec(r.path) || [])[1] || '';
      if (v !== undefined) { const num = /^(?:Optional\[)?(int|float)/.exec(type); if (num && !(num[1] === 'int' ? /^-?\d+$/ : /^-?\d+(?:\.\d+)?$/).test(v)) return { status: fast ? 422 : 404, route: r, wrong: a.n, type: num[1] }; args.push(`${a.n}=${num ? Number(v) : /^bool/.test(type) ? pyText(/^(?:true|1|yes|on)$/i.test(v)) : JSON.stringify(v)}`); continue; }
      if (a.value) continue; const fields = fieldsOf(type.replace(/^Optional\[|\]$/g, ''), p); if (fields) { args.push(`${a.n}=${type}(${fields.map(f => `${f.n}=${f.value && !/^(?:Field|None)/.test(f.value) ? f.value : sample(f.n, f.type, false)}`).join(', ')})`); continue; } if (/^Request$/.test(type)) return null; if (fast) return { status: 422, route: r, lost: a.n };
    }
    const flask = /Flask\(/.test(p.code) ? `request = WebRequest(${jsonOfBody(r)}, ${JSON.stringify(query)})` : ''; const code = bare(p) + (flask ? `\n${flask}` : ''), call = `practice_call(${[status(r), r.fn, ...args].join(', ')})`; const run = F.pyRun(code, { calls: [call] }), c = O.known(run) && !run.error && run.calls && run.calls[0]; if (!c) return null;
    if (c.error) return { status: 500, route: r, error: c.error, line: c.line > FIRST ? c.line - FIRST : 0 }; let got; try { got = JSON.parse(c.out); } catch (e) { return null; } return { status: got[0], route: r, json: got[1], own: !!got[2] || got[0] >= 400, body: args.some(a => /=\w+\(/.test(a)) };
  };
  const jsonOfBody = r => `{${(r.body || []).map(f => `"${f.n}": ${sample(f.n, f.type, false)}`).join(', ')}}`;

  const SAYS = { 200: 'fine', 201: 'created', 204: 'done, nothing to send back', 400: 'wrong request', 401: 'not signed in', 403: 'not allowed', 404: 'not found', 405: 'method not allowed', 409: 'conflict', 422: 'wrong data', 500: 'error in the server', 502: 'the service behind did not answer', 503: 'not available now' };
  const showJson = v => { const one = JSON.stringify(v).replace(/([{[,:])(?=["\d[{tfn-])/g, (m, a) => (a === ':' || a === ',' ? `${a} ` : a)); return one.length <= 60 ? tick(one) : `\n\n${fence('json', JSON.stringify(v, null, 2))}\n\n`; };
  const checkIn = (p, x) => { const l = p.rd.rows, i = l.findIndex(r => r.a === x); return l.slice(0, Math.max(i, 0)).reverse().find(r => /^if\b/.test(r.t)) || null; };
  const holds = (p, x) => { const l = known(p, x); return l.length && l.length < 6 ? `${tick(x.from)} holds only ${and(l.map(tick))}` : `${tick(x.from)} has no such entry`; };

  // "`GET /books/99` gives the status **500** …": one sentence for one request
  const tellRequest = (p, me, path, got, x) => {
    const lead = `${tick(`${me} ${path}`)} gives the status **${got.status}** (${SAYS[got.status] || 'answer'})`; if (got.wrong) return `${lead}: ${tick(got.wrong)} must be a ${got.type === 'int' ? 'whole number' : 'number'}. ${got.status === 422 ? 'FastAPI checks that by itself, before your function runs.' : 'Flask looks for a route with a number there, and finds none.'}`; if (got.lost) return `${lead}: ${tick(got.lost)} is missing in the request, and FastAPI checks that by itself.`;
    if (got.error) return `${lead}. ${got.line ? `Line ${got.line}` : 'The function'} stops with ${tick(got.error)}${x && /^(?:KeyError|IndexError|StopIteration)/.test(got.error) ? `, because ${holds(p, x)}` : ''}. The caller reads only "Internal Server Error", and the reason stands in the log.`;
    const text = got.json === null ? ` and ${tick('null')}` : got.status === 204 ? '' : ` and ${showJson(got.json)}`; return `${lead}${/\n$/.test(text) ? `${text.replace(/\s+$/, '')}` : `${text}.`}`;
  };

  /* ---------- the check that is missing ---------- */
  const words404 = (p, noun) => (/FastAPI|APIRouter/.test(p.code) ? `raise HTTPException(status_code=404, detail="${cap(noun)} not found")` : `return jsonify({"error": "${cap(noun)} not found"}), 404`);
  const inKeys = (p, x) => (isPy(p) ? (x.kind === 'list' && x.how === 'index' ? `not 0 <= ${x.key} < len(${x.from})` : `${x.key} not in ${x.from}`) : x.kind === 'map' ? `!${x.from}.has(${x.key})` : x.kind === 'list' ? `${x.key} < 0 || ${x.key} >= ${x.from}.length` : `!(${x.key} in ${x.from})`);
  // what happens in the check: { back } = a value that comes back, { cls } = an error, { say } = a sentence on the screen
  const actOf = (p, x, act, noun) => {
    const key = x.key && /^[\w.]+$/.test(x.key) ? x.key : '', what = act.say || (key ? `Unknown ${noun}: ` : `${cap(noun)} not found`); if (act.back !== undefined) return isPy(p) ? `return ${act.back}` : `return ${act.back};`;
    const cls = act.cls || (isPy(p) ? (x.fn ? 'ValueError' : 'SystemExit') : 'Error'); return isPy(p) ? `raise ${cls}(${key && !act.say ? `f"${what}{${key}}"` : `"${what}"`})` : `throw new ${cls}(${key && !act.say ? `\`${what}\${${key}}\`` : `'${what}'`});`;
  };
  const inside = p => (/^(?: {2}|\t)\S/m.test(p.code) && !/^ {4}\S/m.test(p.code.replace(/^ {2}\S.*$/gm, '')) ? '  ' : '    ');
  // the whole program with this check: { code, snippet } or null
  const guarded = (p, x, act) => {
    const E = C.edit(p.code), noun = nounOf(p, x), py = isPy(p), step = py ? '    ' : inside(p), pad = E.pad(x.r), a = actOf(p, x, act, noun);
    if (act.back !== undefined && !x.fn && !act.send) { if (x.how !== 'index' || x.kind !== 'dict') return null; const was = `${x.from}[${x.key}]`, now = py ? `${x.from}.get(${x.key}, ${act.back})` : `${x.from}[${x.key}] ?? ${act.back}`; E.put(x.r, E.raw(x.r).replace(was, () => now)); return { code: E.done(), snippet: now, now }; }
    const put = cond => (py ? `if ${cond}:\n${step}${a}` : `if (${cond}) ${a}`), at = (t, q) => t.split('\n').map(l => q + l).join('\n'); let s = '';
    if (/^(?:index|get|pop|del)$/.test(x.how) && x.key) { s = put(inKeys(p, x)); E.above(x.r, at(s, pad)); }
    else if (x.how === 'loop') { const f = insideOf(x.fn, p), last = f.body[f.body.length - 1], q = E.pad(x.loop), b = C.block(x.loop, p).b; s = `${p.code.split('\n').slice(x.loop.a - 1, b).map(l => l.replace(q, '')).join('\n')}\n${a}`; if (x.end) E.put(x.end, q + a); else E.below({ a: last.a, b: py ? f.end : Math.max(last.b, b) }, q + a); }
    else if (x.how === 'next') { const v = target(x.r); if (!v) return null; const line = x.other ? E.raw(x.r) : E.raw(x.r).replace(/next\(\s*\(?(.*)\)\s*$/, (m, g) => `next((${g.replace(/\)$/, '')}), None)`); s = `${line.trim()}\n${put(`${v} is None`)}`; E.put(x.r, line); E.below(x.r, at(put(`${v} is None`), pad)); }
    else if (x.how === 'first') { const m = /(\[[^\n]*\])\[0\]/.exec(E.raw(x.r)); if (!m) return null; const v = new RegExp('\\bhits\\b').test(p.code) ? 'found' : 'hits'; s = `${v} = ${m[1]}\n${put(`not ${v}`)}`; E.put(x.r, `${at(s, pad)}\n${E.raw(x.r).replace(m[0], () => `${v}[0]`)}`); }
    else if (x.how === 'at') { s = put(`${x.key} not in ${x.from}`); E.above(x.r, at(s, pad)); }
    else if (/^(?:find|one|row)$/.test(x.how)) { const v = target(x.r); if (!v) return null; s = put(py ? `${v} is None` : `!${v}`); E.below(x.r, at(s, pad)); }
    else return null;
    const code = E.done(); return { code: py ? code : C.inStyle(p, code), snippet: py ? s : C.inStyle(p, s) };
  };

  /* ---------- the answers ---------- */
  const paramOf = (x, p) => { const l = paramsOf(x.fn, p), direct = l.find(y => new RegExp(`(?<![\\w.])${esc(y.n)}\\b`).test(x.key)); if (direct) return direct; const set = p.rd.rows.find(r => target(r) === x.key); return set ? l.find(y => new RegExp(`=.*\\b${esc(y.n)}\\b`).test(set.t)) || null : null; };
  const callWith = (p, x, value) => { const a = paramOf(x, p); if (!a) return ''; const need = paramsOf(x.fn, p).filter(y => !y.value), i = need.findIndex(y => y.n === a.n), base = O.argsFor(x.fn, p), l = base ? base.args : need.map(y => sample(y.n, y.type, false)); return `${x.fn}(${i >= 0 ? l.map((v, j) => (j === i ? value : v)).join(', ') : [...l, `${a.n}=${value}`].join(', ')})`; };
  const ADD = 'Say "Add a check for it", and I write it into the program.';
  const missingIn = (p, x) => (x.how === 'loop' && x.end ? `The loop finds no entry with this ${x.field && !/^id$/i.test(x.field) ? x.field : 'ID'}, and line ${x.end.a} says what comes back then` : x.how === 'loop' ? `The loop finds no entry with this ${x.field && !/^id$/i.test(x.field) ? x.field : 'ID'}, and the function ends without a ${tick('return')}` : /^(?:get|pop)$/.test(x.how) ? `${tick(`.${x.how}()`)} does not stop, it gives ${tick(x.other || 'None')} back` : '');

  // a function of a Python program
  const pyFunction = (p, x, value) => {
    const call = callWith(p, x, value), c = call && play(p, call); if (!c) return ''; const g = guarded(p, x, {}), noun = nounOf(p, x);
    if (c.error) {
      const line = c.line ? (p.code.split('\n')[c.line - 1] || '').trim() : ''; if (/^raise\b/.test(line)) return `${tick(call)} stops with ${tick(c.error)}. The program wants that: line ${c.line} refuses a value that is not there, and the caller can catch the error.`;
      const why = /^KeyError|^IndexError: (?:list|tuple)/.test(c.error) && x.how !== 'first' ? `${x.kind === 'list' ? `the list ${tick(x.from)} is shorter` : holds(p, x)}` : /^StopIteration/.test(c.error) ? `${tick('next()')} finds no entry that fits, and it has no second value for this case` : x.how === 'first' ? `the list of hits is empty, so it has no first entry` : /^ValueError: .*not in list/.test(c.error) ? `${tick(`${x.from}.index()`)} finds nothing` : /NoneType/.test(c.error) ? `${x.how === 'loop' ? 'nothing was found' : `${tick(x.key ? `${x.from}.${x.how}(${x.key})` : 'the result')} is ${tick('None')}`}, and the program works on with it` : '';
      return `${tick(call)} stops${c.line ? ` in line ${c.line}` : ''} with ${tick(c.error)}${why ? `: ${why}` : ''}.${g ? `\n\nA check in front says clearly what is wrong:\n\n${fence('python', g.snippet)}\n\n${ADD} If a value should come back instead, say "Return 0 when it does not exist".` : ''}`;
    }
    if (c.value === 'None' && !c.out) { const later = p.rd.rows.find(r => !r.deep && new RegExp(`(?<![\\w.])${esc(x.fn)}\\([^()]*\\)[.[]`).test(r.t)), next = later && later.t.replace(new RegExp(`(?<![\\w.])${esc(x.fn)}\\([^()]*\\)`), () => call), then = next && play(p, next); return `${tick(call)} returns ${tick('None')}. ${missingIn(p, x) || 'Nothing was found'}.${then && then.error ? ` Nothing stops there, but line ${later.a} would: ${tick(next)} ends with ${tick(then.error)}.` : ` The caller has to ask for it: ${tick('if … is None:')}.`}${askedIn(p, x) ? ' If an error is better, say "Raise an error instead".' : g ? `\n\nTo say it clearly instead:\n\n${fence('python', g.snippet)}\n\n${ADD}` : ''}`; }
    return `${tick(call)} ${c.value === 'None' ? `prints:\n\n${O.printed(c.out)}` : `returns ${tick(c.value)}.`}${missingIn(p, x) && c.value !== 'None' && x.how === 'get' ? ` ${tick('.get()')} takes its second value ${x.other ? tick(x.other) : tick('None')} then.` : ''}`;
  };

  // a Python program that asks for the value, or that holds it in a variable
  const pyScript = (p, x, value) => {
    const row = p.rd.rows.find(r => target(r) === x.key.replace(/\.\w+\(\)$/, '') && !r.deep); if (!row) return ''; const g = guarded(p, x, {}); const asks = /\binput\(/.test(row.t), wants = p.rd.rows.filter(r => /\binput\(/.test(r.t)).findIndex(r => r === row);
    const r = asks ? O.run(p.code, { inputs: Array.from({ length: wants + 4 }, (_, i) => (i === wants ? plain(value) : '5')), echo: true }) : O.run(p.code.split('\n').map((l, i) => (i === row.a - 1 ? l.replace(/=\s*.*$/, `= ${value}`) : l)).join('\n')); if (!O.known(r)) return '';
    const lead = `With ${asks ? tick(plain(value)) : tick(`${target(row)} = ${value}`)}`; if (r.ended && r.says) return `${lead} it ends with the sentence "${r.says}". The program wants that${askedIn(p, x) ? `, the check stands in line ${askedIn(p, x).a}` : ''}.`; if (!r.error) return `${lead} it ${r.out ? `prints:\n\n${O.printed(r.out)}` : 'prints nothing.'}`;
    if (/^raise\b/.test((p.code.split('\n')[r.line - 1] || '').trim())) return `${lead} it ends with ${tick(r.error)}. The program wants that, the check stands in line ${r.line}.`;
    return `${lead} line ${r.line} stops with ${tick(r.error)}, because ${holds(p, x)}.${g ? `\n\nAsk first whether the entry is there:\n\n${fence('python', g.snippet)}\n\n${ADD}` : ''}`;
  };

  // the routes of a Python service: every one that looks up an entry is really called
  const pyService = (p, l, value) => {
    const all = uniq(l.map(x => routesOf(p).find(r => r.fn && r.fn === x.fn)).filter(Boolean)); if (!all.length) return ''; const told = all.map(r => { const x = l.find(y => y.fn === r.fn), path = r.path.replace(PATHPART, () => encodeURIComponent(plain(value || strange(p, x)))), got = request(p, r.me, path); return got && { r, x, path, got }; }).filter(Boolean); if (!told.length) return '';
    const line = y => { const check = y.got.own && p.rd.rows.find(r => new RegExp(`\\b${y.got.status}\\b`).test(r.t) && r.a >= y.r.r.a); return `${tellRequest(p, y.r.me, y.path, y.got, y.x)}${check ? ` The check stands in line ${(checkIn(p, check.a) || check).a}.` : ''}`; }; const bad = told.filter(y => y.got.error), g = bad.length && bad[0].x.key ? `if ${inKeys(p, bad[0].x)}:\n    ${words404(p, nounOf(p, bad[0].x))}` : '';
    const wide = told.length > 1 ? told.map(y => `- ${line(y).replace(/ The caller reads only "Internal Server Error", and the reason stands in the log\./, '')}`).join('\n') : line(told[0]); return `${wide}${g ? `\n\n**404** (not found) with a sentence is better${bad.length < told.length ? ` there, too` : ''}:\n\n${fence('python', g)}\n\nSay "Add error handling", and I write it into the program.` : ''}`;
  };

  /* ---------- JavaScript: `undefined` instead of an error ---------- */
  const jsRoute = (p, x, value) => {
    const r = routesOf(p).find(y => y.r && C.block(y.r, p).rows.includes(x.r)); if (!r) return ''; const rows = C.block(r.r, p).rows, path = r.path.replace(/:\w+/g, () => encodeURIComponent(plain(value))), v = target(x.r), noun = nounOf(p, x); const lead = tick(`${r.me} ${path}`), shown = x.how === 'find' ? `${tick(`${x.from}.find(…)`)}` : x.how === 'one' ? `The query` : `${tick(`${x.from}[…]`)}`;
    const check = rows.find(y => /\bstatus\(4\d\d\)|sendStatus\(4\d\d\)/.test(y.t)); if (check) { const st = /(?:status|sendStatus)\((\d{3})\)/.exec(check.t)[1], said = /["'`]([^"'`]*\s[^"'`]*)["'`]/.exec(check.t.replace(/^.*?(?:json|send)\(/, '')); return `${lead} gives the status **${st}** (${SAYS[st] || 'answer'})${said ? ` with the text "${said[1]}"` : ''}. The check stands in line ${check.a}.`; }
    const send = rows.find(y => /\bres\.(?:json|send)\(/.test(y.t) && y.a >= x.r.a), body = send ? /\bres\.(?:json|send)\((.*?)\)?;?$/.exec(send.t)[1] : ''; const none = x.how === 'one' ? 'null' : 'undefined'; const say = `${shown} finds nothing and gives ${tick(none)} (line ${x.r.a})`; const uses = v && rows.find(y => y.a > x.r.a && new RegExp(`(?<![\\w.?])${v}\\.\\w`).test(y.t));
    let then = ''; if (uses) then = `Line ${uses.a} then stops with ${tick(`TypeError: Cannot read properties of ${none} (reading '${new RegExp(`(?<![\\w.?])${v}\\.(\\w+)`).exec(uses.t)[1]}')`)}, and Express answers with the status **500** (error in the server).`; else if (/^\{/.test(body)) then = `JSON leaves out such a field, so the caller gets the status **200** and ${tick('{}')}${(body.match(/:/g) || []).length > 1 || /,/.test(body) ? ' without this field' : ''}: it looks like a success, but nothing is in it.`; else then = `The caller gets the status **200** and ${none === 'null' ? tick('null') : 'an empty answer'}: it looks like a success, but nothing is in it.`;
    const s = v ? `if (!${v}) return res.status(404).json({ error: '${cap(noun)} not found' });` : `const ${noun} = ${(new RegExp(`${esc(x.from)}\\[.+?\\]`).exec(x.r.t) || [`${x.from}[…]`])[0]};\nif (!${noun}) return res.status(404).json({ error: '${cap(noun)} not found' });`; return `${lead}: ${say}. ${then}\n\n**404** (not found) with a sentence is better:\n\n${fence('js', C.inStyle(p, s))}\n\nSay "Add error handling", and I write it into the program.`;
  };
  // the line of a check and what it does: { r, act, one } where act = "return 0", "throw new Error(…)", "raise ValueError(…)"
  const checkOf = (p, x) => {
    const r = askedIn(p, x); if (!r) return null; if (x.how === 'loop') return { r, act: r.t }; const own = isPy(p) ? '' : (/^\}?\s*(?:else )?if\s*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\s*(\S.*)$/.exec(r.t) || [])[1] || '';
    if (own && own !== '{') return { r, act: own, one: true }; const next = p.rd.rows[p.rd.rows.indexOf(r) + 1]; return next && next.deep > r.deep ? { r, act: next.t, row: next } : null;
  };
  const jsChecked = (p, x, value) => {
    const k = checkOf(p, x); if (!k) return ''; const a = paramOf(x, p), call = a ? tick(`${x.fn}(${paramsOf(x.fn, p).filter(y => !y.value).map(y => (y.n === a.n ? value : sample(y.n, y.type, true))).join(', ')})`) : 'the handler', act = k.act.replace(/;$/, ''); let m;
    const does = (m = /\breject\((\d{3})(?:,\s*["'`]([^"'`]*)["'`])?/.exec(act)) ? `the caller gets the status **${m[1]}** (${SAYS[m[1]] || 'answer'})${m[2] ? ` with the text "${m[2]}"` : ''}` : (m = /^throw new (\w+)\((["'`])(.*)\2\)/.exec(act)) ? `${call} stops with ${tick(`${m[1]}: ${m[3].replace(/\$\{[^}]*\}/g, plain(value))}`)}` : (m = /^return\b\s*(.*)$/.exec(act)) ? `${call} returns ${tick(m[1] || 'undefined')}` : `it goes on with ${tick(act)}`;
    return `The program asks for that in line ${k.r.a}, so ${does}.`;
  };
  const jsFunction = (p, x, value) => {
    const done = jsChecked(p, x, value); if (done) return done;
    const g = guarded(p, x, {}), v = target(x.r), none = x.how === 'one' ? 'null' : 'undefined', cds = isCap(p), what = x.how === 'find' ? tick(`${x.from}.find(…)`) : x.how === 'one' ? 'the query' : tick(x.kind === 'map' ? `${x.from}.get(${value})` : `${x.from}[${value}]`); const rows = x.fn ? insideOf(x.fn, p).body : p.rd.rows, i = rows.indexOf(x.r), after = v ? rows.slice(i + 1).find(y => new RegExp(`(?<![\\w.?])${v}\\.\\w`).test(y.t)) : null, direct = /\)\.(\w+)/.exec(x.how === 'find' ? x.r.t.replace(/^.*?\.find\(/, '') : '') || new RegExp(`${esc(x.from)}\\[[^\\]]+\\]\\.(\\w+)`).exec(x.r.t);
    const call = paramOf(x, p) ? `${x.fn}(${paramsOf(x.fn, p).filter(y => !y.value).map(y => (y.n === paramOf(x, p).n ? value : sample(y.n, y.type, true))).join(', ')})` : ''; const sum = !v && new RegExp(`[-*/]\\s*${esc(x.from)}\\[|${esc(x.from)}\\[[^\\]]+\\]\\s*[-*/]`).test(x.r.t);
    const cap2 = cds ? 'the caller gets the status **500** (error in the server)' : 'the program stops there'; let then = 'So nobody notices at first that nothing was found.'; if (after || (direct && x.how !== 'one')) { const f = after ? new RegExp(`(?<![\\w.?])${v}\\.(\\w+)`).exec(after.t)[1] : direct[1]; then = `Line ${(after || x.r).a} then stops with ${cds && x.how === 'one' ? `a ${tick('TypeError')}, because it reads ${tick(f)} of nothing` : tick(`TypeError: Cannot read properties of ${none} (reading '${f}')`)}, and ${cap2}.`; } else if (sum) then = `A calculation with ${tick('undefined')} gives ${tick('NaN')} ("not a number"), so ${call ? `${tick(call)} returns ${tick('NaN')}` : `the result is ${tick('NaN')}`}, and no error tells you why.`; else if (/^return\b/.test(x.r.t) && call) then = `So ${tick(call)} returns ${tick(none)}.`;
    const s = isCap(p) && v ? `if (!${v}) return req.reject(404, '${cap(nounOf(p, x))} not found');` : g ? g.snippet : ''; return `JavaScript does not stop at the search itself: ${what} finds nothing${cds && x.how === 'one' ? (v ? `, and ${tick(v)} stays empty` : '') : ` and gives ${tick(none)}`} (line ${x.r.a}). ${then}${s ? `\n\nA check says clearly what is wrong:\n\n${fence('js', C.inStyle(p, s))}\n\n${ADD}` : ''}`;
  };
  const isCap = p => /@sap\/cds|cds\.(?:ApplicationService|service)|\bsrv\.on\(|this\.on\(/.test(p.code);
  const dbRow = (p, x) => { const v = target(x.r) || 'row', next = p.rd.rows.find(r => r.a > x.r.a && new RegExp(`\\b${v}\\[`).test(r.t)); return `${tick('fetchone()')} finds no row and gives ${tick('None')} (line ${x.r.a}).${next ? ` Line ${next.a} then stops with ${tick("TypeError: 'NoneType' object is not subscriptable")}.` : ''}\n\nSo ask first:\n\n${fence('python', `if ${v} is None:\n    ${x.fn ? 'return None' : 'print("Nothing found")'}`)}\n\n${ADD}`; };

  const happens = (p, l, value) => {
    const x = l[0], v = value || (x.key || x.how === 'loop' ? strange(p, x) : ''); if (isPy(p) && routesOf(p).length) { const t = pyService(p, l.filter(y => routesOf(p).some(r => r.fn === y.fn)), value); if (t) return t; } if (x.how === 'row') return dbRow(p, x);
    return isPy(p) ? (x.fn ? pyFunction(p, x, v) : pyScript(p, x, v)) : jsRoute(p, x, v) || jsFunction(p, x, v);
  };

  // the line in which the program asks already whether the entry is there, or null
  const askedIn = (p, x) => {
    const rows = x.fn ? insideOf(x.fn, p).body : isJs(p) && routesOf(p).length ? (routesOf(p).map(r => r.r && C.block(r.r, p).rows).find(l => l && l.includes(x.r)) || p.rd.rows) : p.rd.rows; const v = target(x.r), k = x.key && esc(x.key), n = x.from && esc(x.from);
    const tests = isPy(p) ? [k && n && `\\b${k} (?:not )?in ${n}\\b`, v && `\\b${v} is (?:not )?None\\b`, v && `\\bif (?:not )?${v}\\b`, x.how === 'first' && '\\bif (?:not )?\\w+:'] : [k && n && `${k} in ${n}`, k && n && `${n}\\.has\\(${k}\\)`, v && `!${v}\\b`, v && `\\b${v} ===? ?(?:undefined|null)`, v && `\\bif \\(${v}\\)`];
    const l = tests.filter(Boolean); return x.how === 'loop' ? x.end : rows.find(r => r !== x.r && /^(?:el)?if\b|^\}?\s*(?:else )?if\s*\(/.test(r.t) && l.some(t => new RegExp(t).test(r.t))) || null;
  };

  /* ---------- the wishes: a value, an error or a status for such an entry ---------- */
  const VALUES = { none: 'None', null: 'None', nothing: 'None', zero: '0', false: 'False', true: 'True', 'an empty list': '[]', 'an empty array': '[]', 'an empty text': '""', 'an empty string': '""', 'an empty dictionary': '{}', 'an empty dict': '{}', 'an empty object': '{}', undefined: 'undefined' };
  const valueIn = (s, p) => { const t = s.trim().replace(/^(?:the |a |an )?(?:value|number|text|result|message) /i, '').replace(/^(?:just |only |simply )/i, ''); if (/^-?\d+(?:\.\d+)?$/.test(t)) return t; const m = /^(["'])(.*)\1$/.exec(t); if (m) return quote(p, m[2]); const v = VALUES[s.trim().toLowerCase()] || VALUES[t.toLowerCase()]; return !v ? '' : isPy(p) ? v.replace('undefined', 'None') : { None: 'null', False: 'false', True: 'true', '""': "''" }[v] || v; };
  // the check is there already and shall do something else: "Return 0 instead"
  const exchanged = (p, x, act) => {
    const k = checkOf(p, x), web = routesOf(p).length > 0, py = isPy(p), noun = nounOf(p, x); if (!k || !/^(?:return|raise|throw)\b/.test(k.act)) return null; const flask = /Flask\(/.test(p.code);
    const now = act.status ? (isCap(p) ? `return req.reject(${act.status}, '${act.say || `${cap(noun)} not found`}');` : !web ? '' : py ? words404(p, noun).replace(/\b404\b/g, act.status) : `return res.status(${act.status}).json({ error: '${act.say || `${cap(noun)} not found`}' });`) : act.back !== undefined ? (web ? (py ? `return ${flask ? `jsonify(${act.back})` : act.back}` : `return res.json(${act.back});`) : `return ${act.back}${py ? '' : ';'}`) : web || isCap(p) ? '' : actOf(p, x, act, noun);
    const text = now && C.inStyle(p, now); if (!text || text.replace(/;$/, '') === k.act.replace(/;$/, '')) return null; const E = C.edit(p.code), r = k.row || k.r; E.put(r, k.one ? E.raw(r).replace(k.act.replace(/;$/, ''), () => text.replace(/;$/, '')) : E.pad(r) + text); let code = E.done(); if (act.status && /FastAPI/.test(code)) code = C.addPy(code, 'from fastapi import HTTPException'); return code;
  };

  // a route answers with a value instead of a status: "Return an empty list when it does not exist"
  const sends = (p, x, back) => {
    const v = target(x.r), noun = nounOf(p, x), py = isPy(p); if (isCap(p) || (!py && v)) { if (!v) return ''; const E = C.edit(p.code); E.below(x.r, E.pad(x.r) + C.inStyle(p, `if (!${v}) return ${isCap(p) ? back : `res.json(${back})`};`)); return C.reply('Here is the program with the check', p, E.done(), [STAYS(noun)]); }
    const flask = /Flask\(/.test(p.code), g = py ? guarded(p, x, { back: flask ? `jsonify(${back})` : back, send: true }) : null; if (!g) return ''; return C.reply('Here is the service with the check', p, g.code, [STAYS(noun)]);
  };
  const STAYS = noun => `The status stays **200**, so for the caller everything looks fine. Most services answer with 404 when the ${noun} is not there: say "Return 404 when it does not exist".`;

  const changed = (p, l, act) => {
    const x = l.find(y => !askedIn(p, y)), web = routesOf(p).length > 0, cds = isCap(p); if (!x) {
      const code = act.status || act.back !== undefined || act.cls !== undefined ? l.map(y => exchanged(p, y, act)).find(Boolean) : null; if (code) return after(p, l[0], code, act); const r = askedIn(p, l[0]), i = p.rd.rows.indexOf(r), next = p.rd.rows[i + 1]; return `The program asks for that already in line ${r.a}: ${tick(r.t.replace(/\s*\{$/, ''))}${/^if\b.*:$/.test(r.t) && next && next.deep > r.deep ? `, and then ${tick(next.t)}` : ''}. ${web ? happens(p, [l[0]], '') : ''}`.trim(); }
    if (act.status && act.status !== '404' && (web || cds)) act = { ...act, say: act.say || `${cap(nounOf(p, x))} not found` }; if (act.back !== undefined && (web || cds)) return sends(p, x, act.back);
    if (act.status || web) { if (!web && !cds) return `This program is no web service, so nobody gets the status ${act.status}. It can say it with an error or a value, for example "Raise an error when it does not exist" or "Return 0 when it does not exist".`; const t = cds ? '' : F.programChange('Add error handling', p); if (t) return act.status && act.status !== '404' ? t.replace(/\b404\b/g, act.status) : t; }
    if (isCap(p) && target(x.r)) { const E = C.edit(p.code), v = target(x.r), s = `if (!${v}) return req.reject(${act.status || 404}, '${act.say || `${cap(nounOf(p, x))} not found`}');`; E.below(x.r, E.pad(x.r) + C.inStyle(p, s)); return C.reply('Here is the program with the check', p, E.done(), [`${tick('req.reject')} ends the handler, and the caller gets the status **${act.status || 404}** with this sentence.`]); }
    const g = guarded(p, x, act); return g ? after(p, x, g.code, act) : '';
  };
  // the changed program, and what the call gives now
  const after = (p, x, code, act) => {
    const v = strange(p, x); let show = ''; const q = { ...p, code, rd: X.read(code, p.lang), bare: undefined, finds: undefined }; if (!q.rd) return '';
    if (routesOf(p).length || isCap(p)) { const got = isPy(p) && act.back === undefined ? pyService(q, lookups(q), '') : ''; return C.reply('Here is the service with the check', p, code, [act.back !== undefined ? STAYS(nounOf(p, x)) : got || (act.status ? `For an entry that is not there the caller gets the status **${act.status}**.` : '')].filter(Boolean)); }
    if (isPy(p) && x.fn) { const call = callWith(p, x, v), c = call && play(q, call); if (c && c.error) show = `${tick(call)} now stops with ${tick(c.error)}.`; else if (c) show = `${tick(call)} now returns ${tick(c.value)}.`; } const only = act.back !== undefined ? '' : isPy(p) && !x.fn ? (act.cls ? 'The program stops there with this error.' : 'The program ends there with this sentence, and nothing below it runs.') : isPy(p) ? `Who calls it can catch the error with ${tick(`try: … except ${act.cls || 'ValueError'} as error:`)}.` : `Who calls it can catch the error with ${tick('try { … } catch (error) { … }')}.`;
    return C.reply('Here is the program with the check', p, code, [[show, only].filter(Boolean).join(' ') || (act.back !== undefined ? `For an entry that is not there it gives ${tick(act.back)} back.` : '')].filter(Boolean));
  };

  /* ---------- what a person says ---------- */
  const ART = '(?:the |an? |this |that |my |any |one |some |such an? |such )?', NOT = "(?:does not|doesn't|does n't|do not|don't|did not|didn't)", WHO = '(?:i|we|you|it|somebody|someone|anybody|(?:a|the|an?other) (?:user|person|caller|client|customer|program|service))', PROGRAM = '(?:it|this|the (?:program|function|service|code|api|server|route|handler|app))';
  const BAD = '(?:unknown|wrong|missing|invalid|non-?exist(?:ing|ent)|not existing|incorrect|false|other|different|strange|bad)', TAIL = '(?: (?:in|at|on) (?!it\\b).+| at all| yet| any ?more)?';
  const OUT = `(?:${NOT} (?:exist|fit|match)|(?:is|are)(?: not|n't) (?:there|found|known|valid|correct|available|in (?:the |my )?[\\w ]+|one of .+)|(?:is|are) (?:unknown|wrong|invalid|incorrect|missing|gone|no longer there)|can(?:not|'t| not) be found|was not found)${TAIL}`;
  const VALUE = '\\d+|"[^"]+"|\'[^\']+\'|[A-Z][\\w-]*';
  // the names of the groups end with a number of their own: noun(k) = the name of the thing, value(k) = its ID
  const thing = k => `${ART}(?<n${k}>[\\w-]+)(?: (?:id|ids|name|number|code|key))?(?: (?:with |of |for )?(?:the )?(?:id |number |name )?(?<v${k}>${VALUE}))?`;
  const VERBS = '(?:asks?|calls?|looks?|search(?:es)?|requests?|types?|enters?|uses?|sends?|gives?|reads?|gets?|opens?|tr(?:y|ies)|takes?|passes|pass|wants?|delete|deletes|change|changes|update|updates)(?: (?:it|the (?:service|function|program|api)))?(?: (?:for|with|in|to|after))?';
  const GONE = `(?:${WHO} ${VERBS} ${thing(1)} (?:that|which|who) ${OUT}|${WHO} ${VERBS} (?:an? |the )?${BAD} (?<n2>[\\w-]+)(?: (?:id|name|number|code|key)s?)?|${thing(3)} ${OUT}|(?:there is|there are|it finds|we find|i find|it has) (?:no|not any) (?:such )?(?<n4>[\\w-]+)(?: (?:with|for|in) .+)?|no (?:such )?(?<n5>[\\w-]+) (?:is found|was found|fits|exists|matches)(?: .+)?|(?:nothing|none) (?:is|was) found|nothing fits)`;
  const WITH = `(?:(?:with |for |after |to |of |about )?(?:an? |the |any )?${BAD} (?<n6>[\\w-]+)(?: (?:id|name|number|code|key)s?)?|(?:with |for |after |to )${thing(7)} (?:that|which) ${OUT})`;
  const LEAD = `(?:(?:and|but|so|now|ok|okay)[ ,]+)*(?:what (?:happens|would happen|will happen|comes back|comes out|comes|do (?:i|we) (?:get|see)|does ${PROGRAM} (?:do|return|give|say|print|answer|show|send)(?: (?:me|back))?)|(?:what|which) (?:is |will be |would be )?(?:the )?(?:status|answer|result|error|response|message|output|value)(?: code| message)?(?: (?:do (?:i|we) get|does ${PROGRAM} (?:give|return|send|show|have)|comes(?: back)?|is (?:it|that|sent|returned)))?|what|how about|how does ${PROGRAM} (?:react|behave|answer)|does ${PROGRAM} (?:crash|stop|break|fail|work|still work)|(?:is|will) (?:it|there be) a (?:problem|error))?(?: then| back)?\\s*`;
  const ASKFOR = `${WHO} ${VERBS}(?: (?:the|an?))?(?: (?<n8>[a-z][\\w-]*))??(?: (?:id|number|with (?:the )?(?:id|number|name|key)))? (?<v8>${VALUE})`;
  const re = s => new RegExp(`^${s}$`, 's');
  const HAPPENS = re(`${LEAD}(?:if|when|in case|with|for|to)? ?(?:${GONE}|${WITH})(?: then)?`), ASKED = re(`${LEAD}(?:if|when) ${ASKFOR}`), SHORT = re(`${LEAD}(?:with|for|about) (?:the )?(?<n9>[a-z][\\w-]*)(?: (?:id|number))? (?<v9>\\d+|"[^"]+")`);
  const PATH = /^(?:(?:and|but|so|now|ok|okay|please)[ ,]+)*(?:(?:what|which status|how)\b[^/]*?|try|call|open|get|request|send|show me|show|test|the route|run)?\s*(?:(GET|POST|PUT|PATCH|DELETE)\s+)?(?:https?:\/\/[^/\s]+)?(\/[\w/.\-?=&%]*)(?:\s+(?:give|gives|return|returns|answer|answers|show|shows|say|says|do|does|deliver|send|sends|look like|print)(?: (?:me|back|then))*)?$/i;
  const CALL = /^(?:(?:and|but|so|now|ok|okay|please)[ ,]+)*(?:what (?:does|do|is|will|would|comes out of|happens with)|try|run|call|show me|how about)?\s*(?:the (?:result|value|output) of )?`?([A-Za-z_]\w*\(.*\))`?(?:\s+(?:give|gives|return|returns|print|prints|show|do|be)(?: (?:me|back|then))*)?$/;
  const WHEN = `(?:,? (?:when|if|in case|whenever|for|unless) )`, SHOULD = `(?:please |now |and |then |it should |it must |${PROGRAM} (?:should|must) |let it |make it |i want (?:it|you) to )*`;
  const RETURN = re(`${SHOULD}(?:return|give back|give|answer with|respond with|send(?: back)?|show|print|say)(?: (?:me|back))*(?: an?(?= \\d)| the(?= status))?(?: status(?: code)?)? (?<v>.+?)${WHEN}(?:${GONE}|${WITH})(?: instead)?`);
  const RAISE = re(`${SHOULD}(?:raise|throw|stop with)(?: an?| the)?(?: clear| good| own)? ?(?<c>\\d{3}|[A-Z]\\w*(?:Error|Exception)|\\w+ error|error|exception)(?: message)?(?: "(?<say>[^"]+)")?${WHEN}(?:${GONE}|${WITH})`);
  const THERE = '(?:exists?|is there|are there|is known|is valid|is in (?:the |my )?[\\w ]+)';
  const CHECK = re(`(?:please |now |and |then |can you |could you )*(?:(?:add|write|build in|include|put in) (?:a |the )?(?:check|guard|handling)(?: (?:for|if|whether|that))?(?: (?:it|this|that|this case|the case))?(?: (?:${GONE}|${WITH}|${ART}(?<n10>[\\w-]+) ${THERE}))?|check (?:first )?(?:if|whether|that) ${ART}(?<n11>[\\w-]+)(?: id)? ${THERE}(?: first)?|(?:handle|catch|treat|deal with|take care of) (?:the (?:case|situation) (?:that|when|where|if) )?(?:${GONE}|${WITH}|this case|that case))`);
  const INSTEAD = re(`${SHOULD}(?:(?:return|give back|give|answer with|respond with|send(?: back)?)(?: (?:me|back))*(?: an?(?= \\d)| the(?= status))?(?: status(?: code)?)? (?<v>.+?)|(?:raise|throw)(?: an?)? ?(?<c>[A-Z]\\w*(?:Error|Exception)|error|exception|\\d{3}))(?: instead(?: of .+)?| rather)`);
  const ONCEMORE = re(`${SHOULD}(?:ask|ask (?:the user|for it|for the [\\w ]+)|repeat the question|keep asking|go on asking)(?: again| once more| until)?(?: (?:when|if|until|as long as|till) (?:${GONE}|${WITH}|${ART}(?<n10>[\\w-]+) ${THERE}))?`);
  const WHYNOT = re(`why (?:does|did|do|doesn't|didn't|is|isn't)(?: ${PROGRAM})?(?: there)? ?(?:not )?(?:stop|crash|fail|break|an error|no error|throw an error|give an error|raise an error|show an error)`);
  const WHYCODE = /^(?:but |and )?why (?:is it |does it (?:give|return) |do i get |not )?(?:the |a )?(?:status )?(?:code )?(\d{3})(?: and not (\d{3}))?$/;
  const CHECKED = re(`(?:and |but )?(?:(?:is there|are there|does ${PROGRAM} (?:have|contain|do)) (?:a |an |any )?(?:checks?|guards?|handling|error handling)(?: (?:for |if |whether |that )(?:${GONE}|${WITH}|${ART}(?<n10>[\\w-]+) ${THERE}|it|this|that))?|(?:does ${PROGRAM}|is it) (?:check|checked|tests?|tested|ask|verify|verified) (?:if|whether|that|for) (?:${ART}(?<n11>[\\w-]+)(?: id)? ${THERE}|${GONE}|${WITH})|does ${PROGRAM} (?:handle|catch|cover|treat|know) (?:the (?:case|situation) (?:that|when|where|if) )?(?:${GONE}|${WITH}))`);
  const group = (g, k) => { for (let i = 1; g && i < 12; i++) if (g[k + i]) return g[k + i]; return ''; };
  const nounIn = g => single(group(g, 'n').toLowerCase());
  const fitting = (p, noun) => { const l = lookups(p); if (!l.length) return []; if (!noun || GENERAL.test(noun)) return l; const best = l.filter(x => nouns(p, x).includes(noun)); return best.length ? best : l.filter(x => nouns(p, x).some(w => w.length > 3 && (w.startsWith(noun) || noun.startsWith(w)))); };

  // the question comes again until the entry is known
  const asksAgain = (p, x) => {
    const row = x.key && p.rd.rows.find(r => target(r) === x.key && /\binput\(/.test(r.t) && !r.deep); if (!row || !isPy(p) || x.fn) return ''; const E = C.edit(p.code), noun = nounOf(p, x), ask = /=\s*(.+)$/.exec(row.t)[1], k = askedIn(p, x), i = k ? p.rd.rows.indexOf(k) : -1;
    if (k) { E.cut(k); const next = p.rd.rows[i + 1]; if (next && next.deep > k.deep) E.cut(next); } E.below(row, `while ${x.key} not in ${x.from}:\n    print(f"Unknown ${noun}: {${x.key}}")\n    ${x.key} = ${ask}`); const code = E.done(), good = known(p, x)[0], r = O.run(code, { inputs: ['unknown', plain(good || '')], echo: true });
    return C.reply('Here is the program that asks again', p, code, [O.known(r) && !r.error && r.out ? `With ${tick('unknown')} first and ${tick(plain(good))} then it prints:\n\n${O.printed(r.out)}` : `The loop ends as soon as ${tick(x.from)} knows the entry.`]);
  };
  // "Why does it not stop?", "Why 200?"
  const whyNot = (p, x) => (x.how === 'get' ? `Because ${tick(`${x.from}.get(${x.key})`)} is made for this case: when the entry is not there, it gives ${tick(x.other || (isPy(p) ? 'None' : 'undefined'))} back. ${isPy(p) ? `${tick(`${x.from}[${x.key}]`)} would stop with a ${tick('KeyError')}.` : ''}`.trim() : x.how === 'loop' ? `Because a loop that finds nothing is no mistake for ${isPy(p) ? 'Python' : 'JavaScript'}. The function simply comes to its end, and without a ${tick('return')} it gives ${tick(isPy(p) ? 'None' : 'undefined')}.` : !isPy(p) ? `Because JavaScript gives ${tick('undefined')} for an entry that is not there, and that is no error. An error comes only when the program reads something of it, for example ${tick('undefined.name')}.` : '');
  const whyCode = (p, code, not) => {
    const own = p.rd.rows.find(r => new RegExp(`\\b${code}\\b`).test(r.t) && /status|HTTPException|jsonify|abort/.test(r.t)), fast = /FastAPI|APIRouter/.test(p.code), frame = fast ? 'FastAPI' : /Flask\(/.test(p.code) ? 'Flask' : 'Express'; if (own) return `Because the program says so in line ${own.a}: ${tick(own.t)}.`;
    if (not) return code === '404' ? `Because the program does not ask whether the entry is there. ${frame} sends 404 by itself only for an address that no route knows. Say "Return 404 when it does not exist", and I add the check.` : '';
    return { 200: `Because nothing in the route says anything else. ${frame} takes 200 for every answer that comes to its end without an error, also for an empty one. Only the program can know that something is missing, so it has to send another status itself, for example 404.`, 500: `Because an error came up in the function, and nobody caught it. ${frame} then answers with 500 (error in the server), and the reason stands in the log. With a check in the function the caller gets a better status, for example 404.`, 404: `Because no route has this address. ${frame} answers with 404 by itself then. Compare the path and the method with the routes of the program.`, 405: `Because the address is right, but the method is not: the route knows only the methods that stand in the program, for example GET.`, 422: fast ? 'Because FastAPI compares the data with the type hints before your function runs. A text where a number should be, or a missing field, gives 422, and the answer names the field.' : '' }[code] || '';
  };

  // a call with values, written as code: convert(100, "INR")
  const called = (t, p) => {
    const m = CALL.exec(t); if (!m) return ''; const fn = /^\w+/.exec(m[1])[0]; if (!p.rd.C.fns.includes(fn)) return ''; const args = pieces(m[1].slice(fn.length + 1, -1)); if (args.some(a => !/^(?:\w+\s*=\s*)?(?:["'].*["']|-?[\d.]+|True|False|None|[[{(].*)$/.test(a.trim()))) return '';
    const x = lookups(p).find(y => y.fn === fn), a = x && paramOf(x, p), i = a ? paramsOf(fn, p).findIndex(y => y.n === a.n) : -1; if (!isPy(p)) return x && args[i] && known(p, x).length && !has(known(p, x), args[i]) ? jsFunction(p, x, args[i].trim()) : ''; if (x && args[i] && !routesOf(p).length) { const same = args.map(s => s.trim()).join(', '), g = guarded(p, x, {}), c = play(p, `${fn}(${same})`); if (c && c.error && g && /^(?:KeyError|IndexError|StopIteration)/.test(c.error)) return pyExact(p, x, `${fn}(${same})`, c, g); }
    return O.result(p, fn, args.map(s => s.trim()), true);
  };
  const pyExact = (p, x, call, c, g) => `${tick(call)} stops${c.line ? ` in line ${c.line}` : ''} with ${tick(c.error)}: ${x.how === 'first' ? 'the list of hits is empty' : x.how === 'next' ? `${tick('next()')} finds no entry that fits` : holds(p, x)}.\n\nA check in front says clearly what is wrong:\n\n${fence('python', g.snippet)}\n\n${ADD} If a value should come back instead, say "Return 0 when it does not exist".`;

  // a request, written as a path: /books/99
  const requested = (t, p) => {
    const m = PATH.exec(t), all = m ? routesOf(p) : []; if (!all.length || m[2].length < 2 && !all.some(r => r.path === '/')) return ''; const me = m[1] || '', hit = matchRoute(p, me, m[2]);
    if (!hit || hit.wrong) return `${tick(`${me || 'GET'} ${m[2]}`)} gives the status **${hit ? 405 : 404}** (${hit ? `this address knows only ${and(hit.wrong.map(tick))}` : 'the service has no route with this address'}). It answers:\n\n${all.slice(0, 8).map(r => `- ${tick(`${r.me} ${r.path}`)}`).join('\n')}`;
    if (isPy(p)) { const got = request(p, hit.r.me, m[2]), x = lookups(p).find(y => y.fn === hit.r.fn); if (!got) return ''; const s = tellRequest(p, hit.r.me, m[2], got, x), bad = got.error && x && x.key; return `${s}${got.body ? '\n\nI took made-up values for the body of the request.' : ''}${bad ? `\n\n**404** (not found) with a sentence is better:\n\n${fence('python', `if ${inKeys(p, x)}:\n    ${words404(p, nounOf(p, x))}`)}\n\nSay "Add error handling", and I write it into the program.` : ''}`; }
    const x = lookups(p).find(y => hit.r.r && C.block(hit.r.r, p).rows.includes(y.r)), v = Object.values(hit.values)[0]; return x && v && !has(known(p, x), v) && known(p, x).length ? jsRoute(p, x, v) : '';
  };

  F.unknownEntry = (q0, p) => {
    if (!p || !p.rd || p.rd.lang === 'java' || !/^(?:python|javascript)$/.test(p.lang)) return ''; const t = String(q0).trim().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').replace(/[?!.\s]+$/, '').replace(/(?<=\w.*\s\S+)\s+(?:now|then|at the moment|this time|afterwards|today)$/i, ''); if (!t || t.length > 160) return ''; const s = (/^(?:GET|POST|PUT|PATCH|DELETE)\b/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)).replace(/\bI\b/g, 'i'); let m, l;
    try {
      const direct = called(s, p) || (/\//.test(t) ? requested(t, p) : ''); if (direct) return direct; if (!lookups(p).length) return '';
      if ((m = RETURN.exec(s)) && (l = fitting(p, nounIn(m.groups))).length) { const v = m.groups.v.trim(), st = /^(4\d\d)(?: .+)?$/.exec(v); if (st) return changed(p, l, { status: st[1] }); const back = valueIn(v, p); if (back) return changed(p, l, { back }); }
      if ((m = RAISE.exec(s)) && (l = fitting(p, nounIn(m.groups))).length) { const c = m.groups.c; if (/^\d/.test(c)) return changed(p, l, { status: c, say: m.groups.say || '' }); const own = /^[A-Z]/.test(c) ? c : { 'value error': 'ValueError', 'key error': 'KeyError', 'lookup error': 'LookupError', 'type error': 'TypeError' }[c.toLowerCase()] || ''; return changed(p, l, { cls: own, say: m.groups.say || '' }); }
      if ((m = CHECK.exec(s)) && (l = fitting(p, nounIn(m.groups))).length) return changed(p, l, {});
      if ((m = INSTEAD.exec(s)) && lookups(p).some(x => askedIn(p, x))) { const c = m.groups.c || m.groups.v.trim(), st = /^(\d{3})(?: .+)?$/.exec(c); l = lookups(p).filter(x => askedIn(p, x)); if (st && Number(st[1]) >= 400) return changed(p, l, { status: st[1] }); if (m.groups.c) return changed(p, l, { cls: /^[A-Z]/.test(c) ? c : '' }); const back = valueIn(c, p); if (back) return changed(p, l, { back }); }
      if ((m = ONCEMORE.exec(s)) && (l = fitting(p, nounIn(m.groups))).length && /\b(?:again|once more|until|repeat|keep|go on)\b/.test(s)) return asksAgain(p, l[0]);
      if (WHYNOT.test(s)) return whyNot(p, lookups(p)[0]); if ((m = WHYCODE.exec(s)) && routesOf(p).length) return whyCode(p, m[1], /^(?:but |and )?why not /.test(s));
      if ((m = CHECKED.exec(s)) && (l = fitting(p, nounIn(m.groups))).length) { const x = l.find(y => !askedIn(p, y)), r = askedIn(p, l[0]); return x ? `No, ${l.length > 1 && l.some(y => askedIn(p, y)) ? 'not everywhere' : 'not yet'}. ${happens(p, l, '')}` : `Yes, in line ${r.a}: ${tick(r.t.replace(/\s*\{$/, ''))}. ${happens(p, l, '')}`; }
      if ((m = HAPPENS.exec(s)) && (l = fitting(p, nounIn(m.groups))).length) { const v = group(m.groups, 'v'); return happens(p, l, v && !/^(?:id|name|number)$/i.test(v) ? typed(v, p, l[0]) : ''); }
      if ((m = ASKED.exec(s) || SHORT.exec(s)) && (l = fitting(p, nounIn(m.groups))).length) return happens(p, l, typed(group(m.groups, 'v'), p, l[0]));
    } catch (e) { if (F.unknownEntry.loud) throw e; }
    return '';
  };
  F.serviceCall = request;
})();
