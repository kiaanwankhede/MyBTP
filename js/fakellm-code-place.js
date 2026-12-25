/* Where a program of the chat can run: "Can I run this in production?", "Does it run on Windows?", "Can I run it in the browser?",
   "Write a Dockerfile for it", "Which Python version do I need?", "Does it work without internet?".
   Loads after fakellm-code-wrong-py.js, because the answer about production begins with what is wrong or risky in the program. */
'use strict';
(() => {
  const F = FakeLLM, X = F.programKit, O = F.programOut, R = F.programReview;
  const { fence, uniq, kindOf, startOf, keysOf, filesOf, pip, routesOf } = X;
  const tick = s => `\`${s}\``;
  const and = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
  const bullets = l => l.map(x => `- ${x}`).join('\n');
  const isPy = p => p.lang === 'python', isJava = p => p.rd.lang === 'java';
  const packs = p => (isJava(p) ? [] : F.codePacks({ lang: isPy(p) ? 'python' : 'js', code: p.code }).ext);
  const serves = p => ['web', 'mcp', 'page'].includes(kindOf(p));
  const asks = p => ['llm', 'agent', 'rag', 'embed'].includes(kindOf(p));
  // the number of the first line that fits
  const lineOf = (p, re) => p.code.split('\n').findIndex(l => re.test(l)) + 1;

  /* ---------- "Can I run this in production?" ---------- */
  // what belongs around a program before others use it: [does it fit?, text, words of a review point that says the same]
  const AROUND = [
    [p => kindOf(p) === 'web' && !/Depends\(|Authorization|login_required|passport|xssec/.test(p.code), () => '**Sign-in:** at the moment everybody who knows the address can call it. On SAP BTP the SAP Authorization and Trust Management service checks who it is.', /everybody/i],
    [p => /\bFlask\(/.test(p.code), () => '**A real server:** `app.run(…)` is made for trying. For many users: `gunicorn main:app`.', /gunicorn/],
    [p => ['llm', 'agent', 'rag'].includes(kindOf(p)), () => '**Quality:** 20 real questions whose answers you know. Ask them again after each change of the prompt or of the model.', /real questions/],
    [p => ['llm', 'agent', 'rag'].includes(kindOf(p)) && !/max_(?:completion_)?tokens|maxTokens/.test(p.code), () => '**Costs:** limit the length of an answer (`max_tokens`), and look at the used tokens once a week.', /max_tokens/],
    [p => ['llm', 'agent', 'rag'].includes(kindOf(p)) && !/mask/i.test(p.code), () => '**Personal data:** mask names, mail addresses and numbers before the call. The orchestration service of SAP AI Core can do that.', /mask/i],
    [p => /\bdbapi\b|hana-client|psycopg|cds\./.test(p.code), () => '**A database user of its own** that may do only what the program needs.', /user of its own/],
    [p => startOf(p).page, () => '**The server checks again:** everybody can change the code of a page in the own browser. So the service behind it must check the rights and the values itself.', /checks again/],
    [p => !startOf(p).page && !/\blogging\b|\blogger\b|cds\.log|\bwinston\b|\bpino\b/.test(p.code), p => `**Logs** with time and level${isPy(p) ? ' instead of `print`' : ''}, so that you can see later what happened.`, /\blogs?\b/i],
    [p => packs(p).length > 0, p => (isPy(p) ? '**Fixed versions** of the packages: `pip freeze > requirements.txt`. Otherwise tomorrow another version may run.' : '**Fixed versions:** `package-lock.json` belongs into Git, and `npm ci` installs exactly these.'), /versions/],
    [p => kindOf(p) !== 'test', () => '**A test** that runs before each new version. Say "Write a test for it".', /\btest\b/i],
    [p => !startOf(p).page, () => '**Somebody who notices:** who gets a message when it fails at night?', /notices/],
  ];
  // a function that only calculates needs nothing around it
  const calculates = p => !serves(p) && !asks(p) && !packs(p).length && !filesOf(p).length && !keysOf(p).length && !startOf(p).page && !/\binput\(|\bfetch\(|\beval\(|\bopen\(|\bHttp|\bsocket\b/.test(p.code);
  const production = p => {
    const wrong = F.surelyWrong(p); if (wrong) return `**No, first a mistake.** ${wrong}`;
    const all = R.points(p), l = all.filter(x => x.w >= 45).slice(0, 5), first = l.some(x => x.w >= 84);
    const offer = R.improve(p, true) ? '\n\nSay "Improve it", and I change what I can change without asking you.' : '';
    const list = l.map((x, i) => `${i + 1}. ${x.t}`).join('\n');
    if (calculates(p)) return l.length ? `**Nearly.** ${l.length > 1 ? 'These things are' : 'One thing is'} still open:\n\n${list}\n\nAfter that it can be a part of any program. Give it a test: "Write a test for it".${offer}` : `**Yes.** It only calculates, so it needs no key, no file and no server. Give it a test, then nobody breaks it by accident: "Write a test for it".`;
    const text = all.map(x => x.t).join(' '), around = AROUND.filter(([fits, , same]) => fits(p) && !same.test(text)).map(([, t]) => t(p)).slice(0, l.length > 3 ? 3 : 4);
    const lead = first ? '**Not yet.** This must be repaired first:' : l.length ? '**Not yet.** It works, but I would change this first:' : '**Nearly.** The code itself is fine. What belongs around it:';
    return `${lead}${l.length ? `\n\n${list}\n\n**Around the program**` : ''}\n\n${bullets(around)}${offer}`;
  };

  /* ---------- which version? ---------- */
  // [sign in the code, first version that knows it, name]
  const PYTHON = [
    [/^\s*type \w+(?:\[[^\]]*\])? = /m, '3.12', '`type X = …`'], [/\bitertools\b[\s\S]*\bbatched\(/, '3.12', '`itertools.batched`'], [/\bf"[^"\n]*\{[^}"\n]*"\w+"[^}\n]*\}[^"\n]*"/, '3.12', 'the same quotation marks inside of an f-string'],
    [/\bexcept\*/, '3.11', '`except*`'], [/\btomllib\b/, '3.11', '`tomllib`'], [/\bTaskGroup\(/, '3.11', '`asyncio.TaskGroup`'], [/\bStrEnum\b/, '3.11', '`StrEnum`'], [/\bfrom datetime import [^\n]*\bUTC\b|\bdatetime\.UTC\b/, '3.11', '`datetime.UTC`'],
    [/^\s*match [^\n=]+:\s*\n\s*case /m, '3.10', '`match`'], [/(?:->|:) ?[\w.[\], ]*\w\]? \| ?(?:None|[\w.[\]]+)/, '3.10', 'types such as `str | None`'], [/\bstrict=True\)/, '3.10', '`zip(…, strict=True)`'], [/\bpairwise\(/, '3.10', '`itertools.pairwise`'],
    [/(?:->|:) ?(?:list|dict|set|tuple)\[/, '3.9', 'types such as `list[str]`'], [/\.remove(?:prefix|suffix)\(/, '3.9', '`removeprefix`'], [/\bzoneinfo\b/, '3.9', '`zoneinfo`'], [/@cache\b|functools\.cache\b/, '3.9', '`functools.cache`'],
    [/\w :?= .*:=|\(\w+ := /, '3.8', '`:=`'], [/\bf["']/, '3.6', 'f-strings'],
  ];
  // the newest version of a package needs at least this Python (PyPI, 25 Dec 2026)
  const NEEDS = {
    '3.12': ['numpy', 'scikit-learn', 'xgboost', 'django'], '3.11': ['pandas', 'fastapi', 'uvicorn', 'streamlit', 'langchain', 'langchain-core', 'langchain-openai', 'langgraph', 'mcp', 'fastmcp', 'matplotlib', 'sqlalchemy', 'google-genai'],
    '3.10': ['openai', 'anthropic', 'requests', 'httpx', 'pydantic', 'pytest', 'boto3', 'pypdf', 'langchain-hana', 'python-dotenv', 'aiohttp', 'gunicorn', 'faiss-cpu', 'litellm', 'sentence-transformers'], '3.9': ['sap-ai-sdk-gen', 'flask', 'chromadb', 'tiktoken'],
  };
  const NODE = [
    [/@sap\/cds\b|\bcds\.\w+/, '22', '`@sap/cds` 10'], [/from ['"]openai['"]|require\(['"]openai['"]\)/, '22', 'the newest package `openai`'], [/\bObject\.groupBy\(/, '21', '`Object.groupBy`'], [/from ['"]@?langchain/, '20', 'LangChain'], [/\.to(?:Sorted|Reversed|Spliced)\(/, '20', '`toSorted`'], [/@sap-ai-sdk\/|@sap-cloud-sdk\//, '20', "SAP's SDK"], [/['"]express['"]/, '18', 'Express 5'], [/\bfetch\(/, '18', '`fetch` without a package'], [/\bnode:test\b/, '18', '`node:test`'], [/\bstructuredClone\(/, '17', '`structuredClone`'], [/^(?:const|let)? ?[^\n]*\bawait\b/m, '14', '`await`'],
  ];
  const JAVA = [[/\bcase [^\n]*->/, '14', '`switch` with arrows'], [/"""/, '15', 'texts over several lines (`"""`)'], [/\brecord \w+\(/, '16', '`record`'], [/com\.sap\.ai\.sdk/, '17', "SAP's SDK"], [/springframework/, '17', 'Spring Boot 3'], [/\.toList\(\)/, '16', '`toList()`'], [/\bvar \w+ =/, '10', '`var`'], [/\bList\.of\(|\bMap\.of\(/, '9', '`List.of`']];
  const num = v => v.split('.').reduce((n, x) => n * 1000 + Number(x), 0) * (v.includes('.') ? 1 : 1000);
  const newest = (table, p) => table.filter(([re]) => re.test(p.code)).sort((a, b) => num(b[1]) - num(a[1]));
  const version = (p, wanted) => {
    const lang = isJava(p) ? 'Java' : isPy(p) ? 'Python' : 'Node.js', code = newest(isJava(p) ? JAVA : isPy(p) ? PYTHON : NODE, p);
    const list = packs(p).map(n => [n, Object.keys(NEEDS).find(v => NEEDS[v].includes(n))]).filter(x => x[1]).sort((a, b) => num(b[1]) - num(a[1])), top = list.filter(x => x[1] === (list[0] || [])[1]).map(x => x[0]);
    const show = lang === 'Java' ? 'java -version' : lang === 'Python' ? 'python --version' : 'node --version', browser = lang === 'Node.js' && startOf(p).page;
    if (browser) return 'None: it runs in the browser. Each browser of the last years knows everything in it.';
    if (wanted) {
      const late = code.filter(x => num(x[1]) > num(wanted));
      if (late.length) return `**No.** ${late.slice(0, 3).map(x => `${x[2].replace(/^\w/, c => c.toUpperCase())} (line ${lineOf(p, x[0]) || 1}) came with ${lang} ${x[1]}`).join('. ')}. ${lang} ${wanted} stops there with a syntax error or an unknown name.`;
      const old = list.filter(x => num(x[1]) > num(wanted)).map(x => x[0]); return `**Yes**, the code itself runs with ${lang} ${wanted}.${old.length ? ` But the newest ${old.length > 1 ? 'versions' : 'version'} of ${and(old.slice(0, 4).map(tick))} ${old.length > 1 ? 'want' : 'wants'} a newer one, so \`pip\` takes an older version there.` : ''}`;
    }
    if (!code.length && !list.length && lang !== 'Java') return `**${lang === 'Python' ? 'Any Python 3' : 'Every version of today'}.** It uses nothing special.\n\n\`${show}\` shows your version.`;
    const need = [code[0] && code[0][1], list[0] && list[0][1]].filter(Boolean).sort((a, b) => num(b) - num(a))[0] || '8';
    const why = [list[0] && `${and(top.slice(0, 4).map(tick))}: the newest ${top.length > 1 ? 'versions want' : 'version wants'} ${lang} ${list[0][1]}. With an older one \`pip\` takes an older version of the package.`, code[0] && num(code[0][1]) >= num(lang === 'Python' ? '3.8' : '8') && `${code[0][2].replace(/^\w/, c => c.toUpperCase())} (line ${lineOf(p, code[0][0]) || 1}): ${/^(?:`@sap|the newest|SAP's|LangChain|Express|Spring)/.test(code[0][2]) ? `wants ${lang} ${code[0][1]} or newer` : `known since ${lang} ${code[0][1]}`}.`].filter(Boolean);
    return `**${lang} ${need} or newer.**${why.length ? `\n\n${bullets(why)}` : ' It uses nothing special.'}\n\n\`${show}\` shows your version.`;
  };

  /* ---------- on another computer ---------- */
  const FOLDER = /["'](\/(?:tmp|home|usr|var|Users|opt)\/[^"']*|~\/[^"']*|[A-Z]:\\+[^"']*)["']/;
  const system = p => {
    if (startOf(p).page) return '**Yes.** It runs in the browser, so the computer does not matter.';
    const js = !isPy(p), m = FOLDER.exec(p.code), k = keysOf(p), l = [];
    if (m) l.push(`Line ${lineOf(p, FOLDER)} names a place that exists only on some computers: ${tick(m[1])}. Take a path next to the program${isPy(p) ? ', for example `Path(__file__).parent / "data.csv"`' : ''}.`);
    if (isPy(p) && /\bopen\((?![^)\n]*(?:encoding|["'][rwa]?b["']))[^)\n]*\)/.test(p.code)) l.push('Files with umlauts: write `open(…, encoding="utf-8")`. Without it Windows reads them in another way (until Python 3.14).');
    if (isPy(p)) l.push('The command is called `python` or `py` on Windows, and often `python3` on a Mac and Linux.');
    if (isPy(p) && packs(p).length) l.push('The virtual environment: `.venv\\Scripts\\activate` on Windows, `source .venv/bin/activate` on a Mac and Linux.');
    if (k.length) l.push(`The variable: \`$env:${k[0][0]}="…"\` in PowerShell, \`export ${k[0][0]}="…"\` on a Mac and Linux.`);
    if (/\bgunicorn\b/.test(p.code)) l.push('`gunicorn` does not run on Windows, take `waitress` there.');
    return `**Yes.** ${isJava(p) ? 'Java' : js ? 'Node.js' : 'Python'} runs on Windows, macOS and Linux, and the program is the same everywhere.${l.length ? `\n\nWhat differs:\n\n${bullets(l)}` : ''}`;
  };

  /* ---------- in the browser, in a notebook, in a container ... ---------- */
  const inPage = p => {
    if (kindOf(p) === 'page') return `**Yes**, that is what it is made for: \`${startOf(p).start}\` opens the page in the browser.`;
    if (kindOf(p) === 'web') return `**Its answers, yes.** The program itself is a server: start it with \`${startOf(p).start}\`${startOf(p).base ? `, then open ${startOf(p).base}${/FastAPI/.test(p.code) ? '/docs' : (routesOf(p).find(r => r.me === 'GET') || { path: '' }).path.replace(/\/[{<:].*$/, '')}` : ' and open its address'} in the browser.`;
    if (isPy(p)) return `**Not directly:** a browser runs JavaScript, not Python. What works instead:\n\n${bullets(['A notebook: it stands in the browser, and the program runs on the computer behind it.', '`streamlit`: a page with a few lines of Python, without any JavaScript. Start it with `streamlit run app.py`.', 'A web service with FastAPI, and a page that calls it.', !packs(p).length && !keysOf(p).length && 'For a small program such as this one: Pyodide is a Python that runs inside of the browser.'].filter(Boolean))}`;
    if (isJava(p)) return '**Not directly:** a browser runs JavaScript. Let the program be a web service (Spring Boot), and call it from a page.';
    const only = /\brequire\(|\bprocess\.|from ['"](?:node:)?(?:fs|path|http|os|express|dotenv)|@sap\/|@sap-ai-sdk\/|\bcds\./, n = lineOf(p, only);
    if (n) return `**Not as it is.** Line ${n} (${tick(p.code.split('\n')[n - 1].trim().slice(0, 70))}) needs Node.js, and a browser does not know it.${asks(p) || keysOf(p).length ? ' And everybody who opens a page can read the key in it.' : ''} Let a small server run the program, and call that from the page with \`fetch\`.`;
    return `**Yes.** For a quick try press F12, choose **Console**, paste the code and press Enter. In a page: save it as \`main.js\` and write \`<script${/^\s*import\s|^\s*(?:const|let)?[^\n(]*\bawait\b/m.test(p.code) ? ' type="module"' : ''} src="main.js"></script>\` at the end of the \`<body>\`.`;
  };
  const inNotebook = p => {
    if (!isPy(p)) return `**Not in a normal one:** a notebook runs Python. ${isJava(p) ? 'Start the class in your editor instead.' : 'Paste it into the console of the browser (F12), or start it with `node main.js`.'}`;
    const l = [pip(p) && `The first cell installs the packages: \`${pip(p).replace(/^pip/, '%pip')}\`. Then restart the kernel once.`, serves(p) && `A server blocks the cell and the notebook with it. Start this one in the terminal: \`${startOf(p).start}\`.`, /\basyncio\.run\(/.test(p.code) && 'Write `await main()` instead of `asyncio.run(main())`: a notebook has a running loop already.', /\binput\(/.test(p.code) && '`input()` shows a field below the cell. Nothing goes on until you have pressed Enter there.', keysOf(p).length && 'Set the variables in the terminal before you start the notebook, or read them from a file `.env` with `load_dotenv()`. Never write a key into a cell.', /__file__/.test(p.code) && '`__file__` does not exist in a notebook. Write the path there.', /\bsys\.argv\b|argparse/.test(p.code) && 'There is no command line, so give the values in the code.'].filter(Boolean);
    return `**${serves(p) ? 'Better not' : 'Yes'}.**${serves(p) ? '' : ' Paste it into a cell and press the arrow on the left (or Shift and Enter).'}${l.length ? `\n\n${bullets(l)}` : ' What it prints appears below the cell.'}`;
  };
  const inStudio = p => { const t = X.run(p); return `**Yes.** SAP Business Application Studio is a computer in the cloud with an editor and a terminal. Open your dev space, then **Terminal › New Terminal**.${t ? `\n\n${t.replace(/\n\n(?:It also runs in a notebook|On SAP BTP you find)[\s\S]*$/, '')}` : ''}`; };
  const container = p => {
    if (isJava(p)) return `A \`Dockerfile\` for it:\n\n${fence('dockerfile', 'FROM maven:3-eclipse-temurin-21 AS build\nWORKDIR /app\nCOPY . .\nRUN mvn -q package -DskipTests\n\nFROM eclipse-temurin:21-jre\nCOPY --from=build /app/target/*.jar /app.jar\nCMD ["java", "-jar", "/app.jar"]')}\n\nThe first part builds the program, the second one only holds the result, so the image stays small.`;
    const js = !isPy(p), s = startOf(p), k = kindOf(p), list = l => JSON.stringify(l).replace(/","/g, '", "'), port = k === 'page' ? 8501 : js ? Number((/\.listen\(\s*(?:process\.env\.\w+\s*(?:\|\||\?\?)\s*)?(\d+)/.exec(p.code) || [])[1] || 3000) : 8000; if (s.page || s.react) return 'It runs in the browser, so it needs no container of its own. A web server such as `nginx` can hand out the files.';
    const app = (/^(\w+)\s*=\s*(?:FastAPI|Flask)\(/m.exec(p.code) || [])[1] || 'app', has = packs(p).length || /\bFlask\(|FastAPI\(/.test(p.code);
    const run = k === 'page' ? ['streamlit', 'run', 'app.py', '--server.port', '8501', '--server.address', '0.0.0.0'] : /FastAPI\(/.test(p.code) ? ['uvicorn', `main:${app}`, '--host', '0.0.0.0', '--port', '8000'] : /Flask\(/.test(p.code) ? ['gunicorn', `main:${app}`, '--bind', '0.0.0.0:8000'] : js ? ['node', s.file] : ['python', s.file];
    const files = filesOf(p), file = js ? `FROM node:24-slim\nWORKDIR /app\n${has ? 'COPY package*.json ./\nRUN npm ci --omit=dev\n' : ''}COPY . .\n${/\.listen\(/.test(p.code) ? `EXPOSE ${port}\n` : ''}CMD ${list(run)}` : `FROM python:3.13-slim\nWORKDIR /app\n${has ? 'COPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\n' : ''}COPY . .\n${k === 'web' || k === 'page' ? `EXPOSE ${port}\n` : ''}CMD ${list(run)}`;
    const keys = keysOf(p).filter(x => x[0] !== 'PORT').map(x => x[0]), open = /\.listen\(/.test(p.code) || k === 'web' || k === 'page', far = files.filter(f => /^(?:\/|~|[A-Z]:)/.test(f)), near = files.filter(f => !far.includes(f));
    const need = js || !has ? '' : `\n\n\`requirements.txt\`:\n\n${fence('text', uniq([...packs(p), ...(/\bFlask\(/.test(p.code) ? ['gunicorn'] : []), ...(/\bFastAPI\(/.test(p.code) ? ['uvicorn'] : [])]).map(n => (n === 'sap-ai-sdk-gen' ? 'sap-ai-sdk-gen[all]' : n)).join('\n'))}`;
    return `A \`Dockerfile\` for it, next to \`${s.file}\`:\n\n${fence('dockerfile', file)}${need}\n\nThen in the terminal:\n\n${fence('bash', `docker build -t my-app .\ndocker run --rm${open ? ` -p ${port}:${port}` : ''}${far.slice(0, 2).map(f => ` -v ${f}:${f}`).join('')}${/\binput\(/.test(p.code) ? ' -it' : ''}${keys.slice(0, 4).map(n => ` -e ${n}`).join('')} my-app`)}\n\n${bullets([open && `Then it answers at http://localhost:${port}.`, open && js && /\.listen\([^)]*['"](?:localhost|127\.0\.0\.1)/.test(p.code) && 'The server must listen on all addresses: leave `localhost` out in `listen(…)`.', keys.length && `\`-e NAME\` hands over a variable of your terminal, so no key stands in the image.`, far.length && `${tick(far[0])} stands outside of the folder, so it is not in the image: \`-v\` hands it over.`, near.length && `${and(near.slice(0, 3).map(tick))} ${near.length > 1 ? 'are' : 'is'} copied into the image. Files that change belong outside: \`-v "$PWD/data:/app/data"\`.`, 'A file `.dockerignore` with `.venv`, `node_modules` and `.env` keeps the image small and the keys out.'].filter(Boolean))}`;
  };
  const offline = p => {
    const out = /\brequests\.|\bhttpx\.|\burllib|\bfetch\(|\baxios\b|https?:\/\/(?!localhost|127\.)/, n = asks(p) ? lineOf(p, /\.(?:create|invoke|run|chatCompletion|messages|embed\w*|stream)\(/) || 1 : lineOf(p, out);
    if (asks(p) && !/ollama|localhost/i.test(p.code)) return `**No.** ${n ? `Line ${n}` : 'The program'} asks a model that runs somewhere else. Without internet you need a model on your own computer, for example with Ollama.`;
    if (n && startOf(p).page && !/https?:\/\//.test(p.code)) return `**Not alone.** Line ${n} asks the server from which the page comes. When both run on your own computer, it works without internet.`;
    if (n && !/localhost|127\.0\.0\.1/.test(p.code)) return `**No.** Line ${n} calls another computer: ${tick(p.code.split('\n')[n - 1].trim().slice(0, 80))}.`;
    if (kindOf(p) === 'db' && !/sqlite/.test(p.code)) return '**Only if the database is reachable,** for example in the network of your company.';
    return `**Yes.** Nothing in it calls another computer.${packs(p).length ? ' Only the packages need the internet once, for the installation.' : ''}`;
  };
  const phone = p => (/\bstreamlit\b/.test(p.code) ? `**Its page, yes.** \`${startOf(p).start}\` prints a **Network URL**: open that with the phone, both in the same network. For everybody else the program must run on a server.` : kindOf(p) === 'web' || kindOf(p) === 'page' ? '**Its page, yes.** The program runs on a server, and the phone opens its address in the browser. For a first try both must be in the same network, and the server must listen on `0.0.0.0`.' : startOf(p).page ? '**Yes**, as a page in the browser of the phone.' : `**Not directly.** Let the program run on a server${isPy(p) ? ' (with `streamlit` it gets a page of its own)' : ''}, and open that page with the phone.`);
  const without = p => (isJava(p) ? 'Not without Java itself (a JDK).' : isPy(p) ? `**Yes, in the browser:** in a notebook of SAP Business Application Studio or in any other notebook on the internet Python is there already. ${packs(p).length ? 'The packages are installed in the first cell.' : 'Paste the program into a cell.'}` : startOf(p).page ? '**Yes.** It runs in the browser, so nothing must be installed.' : 'In a dev space of SAP Business Application Studio Node.js is there already, so nothing must be installed on your computer.');
  const editor = (p, name) => `**Yes.** ${/code/i.test(name) ? (isPy(p) || isJava(p) ? `In VS Code install the extension **${isJava(p) ? 'Extension Pack for Java' : 'Python'}**, open the folder, and press the arrow at the top right.` : 'In VS Code open the folder and the file, press F5 and choose **Node.js**. It needs no extension.') : 'Open the folder as a project, right-click the file and choose **Run**.'}${pip(p) ? ` First install the packages in its terminal: \`${pip(p)}\`.` : ''}`;

  /* ---------- which question is it? ---------- */
  const IT = "(?:it|this|that|(?:the|this|that|my|your) (?:whole |complete |above |python |js |java ?script |java |node(?:\\.js)? |small )?(?:code|program|script|function|app|application|service|api|server|agent|example|sample|snippet|page|class|file))";
  const BEGIN = '(?:(?:please|now|so|and|but|ok(?:ay)?),? )*', LIVE = '(?:the |a |our |my )?(?:production|productive (?:systems?|use)|prod|live(?: system)?)';
  const PROD = new RegExp(`^${BEGIN}(?:(?:can|could|may|should|must) (?:i|we|one) (?:already |now |really |just |directly )?(?:run|use|deploy|put|bring|take|release|ship|publish|give) ${IT} (?:(?:to|in|into|on|for) ${LIVE}|live|to (?:our |my |the |real )?(?:customers?|users?|colleagues?|others?))|(?:is|would) ${IT} (?:be )?(?:already |now |really )?(?:ready|fit|good enough|safe enough|safe|ok|okay|fine|suitable|mature|robust|stable)(?: enough)? (?:for|to go(?: to| into)?|to (?:run|use|be used) in) (?:${LIVE}|the real world|real (?:users|life|customers)|(?:my |our )?(?:customers|colleagues|users))(?: use)?|is ${IT} production[- ]ready|what (?:is|would be) (?:still |else )?(?:missing|needed|necessary) (?:for|to go to|to go|before) .{0,20}\\b(?:production|prod|live)\\b.*|what (?:do|must|should|has|have|needs?|else|would|can).{0,50}\\b(?:before|until|for)\\b.{0,30}\\b(?:production|prod|go(?:es|ing)? live|productive use)\\b.*)(?: .{0,20})?$`);
  const DOCKER = new RegExp(`^${BEGIN}(?:(?:can you |could you |i need |i want )*(?:write|create|make|give me|show me|generate|add|a|the)? ?(?:me )?(?:a |the )?(?:docker ?file|(?:docker|container) image|docker container|container)(?: (?:for|of|with) ${IT})?|(?:docker|container)i[sz]e ${IT}|(?:how (?:do|can) i )?(?:put|pack|build|run|get) ${IT} (?:in|into|as|with) (?:a |the )?(?:docker(?: (?:container|image))?|container|image|podman))$`);
  const VERSION = /^(?:and )?(?:which|what) (?:(?:version of )?(?:python|node(?:\.?js)?|java)(?: ?version)?|version)(?: (?:do|does|must|should|is|of|for|will|would)\b.*)?$/;
  const RUN = new RegExp(`^${BEGIN}(?:(?:can|could|may|should|will|would) (?:i|we|you|one) (?:also |just |simply |really )?(?:run|use|start|execute|open|try|test) ${IT}|(?:does|do|will|would|can) ${IT} (?:also |still |really )?(?:run|work|start)|how (?:do|can|could|would) (?:i|we) (?:run|use|start|execute|open|try) ${IT}|is it possible to (?:run|use|start) ${IT}|(?:run|try|start) ${IT}|what (?:about|if i (?:use|have)))(?: (?:locally|too|as well))? ((?:on|in|inside|under|with|without|from|offline)\\b.*)$`);
  const MY = '(?:my |a |an |the |any |normal |old |new |local |sap )*';
  const PLACES = [
    [`(?:on|under|with|in) ${MY}(?:windows|mac(?:os|book|s)?|linux|ubuntu)\\b.*`, system], [`(?:on|in|with|inside|inside of|from) ${MY}(?:web ?)?(?:browser|web ?page|web ?site|html(?: page| file)?|chrome|edge|firefox|safari)\\b.*`, inPage],
    [`(?:in|with|on|inside|inside of) ${MY}(?:jupyter(?: ?(?:notebooks?|lab))?|notebooks?|google colab|colab)`, inNotebook], [`(?:in|on|with|inside|inside of) ${MY}(?:business application studio|bas|dev ?space|build code)`, inStudio],
    [`(?:in|with|on|inside|inside of) ${MY}(?:docker(?: (?:container|image))?|container|podman)`, container], [`(?:on|with|from) ${MY}(?:phone|smart ?phone|mobile(?: phone| device)?|cell ?phone|android(?: phone)?|iphone|ipad|tablet)`, phone],
    ['(?:offline|without (?:an? |the )?(?:internet|network|wifi)(?: connection| access)?)', offline], [`(?:without|with no) (?:python|node(?:\\.?js)?|java|an? installation|installing (?:anything|something|python|node(?:\\.?js)?))(?: .*)?`, without],
    [`(?:in|with|from) ${MY}(?:vs ?code|visual studio code|pycharm|intellij|eclipse|webstorm)`, (p, m) => editor(p, m)],
  ].map(([re, f]) => [new RegExp(`^${re}$`), f]);
  // the question -> a function that answers it for a program, or null
  const find = q0 => {
    const q = q0.toLowerCase().replace(/[`"]/g, '').replace(/[?!.\s]+$/, '').trim(); if (PROD.test(q)) return production; if (DOCKER.test(q)) return container; if (VERSION.test(q)) return p => version(p);
    const m = RUN.exec(q); if (!m) return null; const v = /^(?:with|on|in|under) (?:python|node(?:\.?js)?|java) ?(?:version )?v?(\d+(?:\.\d+)?)(?: .*)?$/.exec(m[1]); if (v) return p => version(p, v[1]);
    const row = PLACES.find(([re]) => re.test(m[1])); return row && (p => row[1](p, m[1]));
  };
  const place = (q0, p) => { const f = p.rd && find(q0); return f ? f(p) : ''; };

  const change = F.programChange;
  F.programChange = (q0, p) => place(q0, p) || change(q0, p);
  F.programPlace = place;
  // "Does it work with Python 3.8?" is no question about a mistake
  const later = O.later, output = F.codeOutput;
  O.later = (q0, p) => (find(q0) ? '' : later(q0, p));
  F.codeOutput = raw => { const c = F.splitCode(raw); return c && c.ins && c.ins.length < 200 && find(F.plainWish(c.ins)) ? '' : output(raw); };
})();
