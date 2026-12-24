/* SAP Business Application Studio: Jupyter notebooks (.ipynb) and Python in the terminal (python, pip).
   The editor follows the Jupyter extension of Code - OSS (VS Code), which BAS dev spaces are built on: a toolbar with
   + Code, + Markdown, Run All, Restart, Clear All Outputs, Variables and the kernel picker; code cells with a run button,
   execution count and outputs (stream, result, display, error); Markdown cells rendered until double-clicked.
   The kernel is a real Python 3 interpreter: Pyodide (CPython compiled to WebAssembly), loaded from the jsDelivr CDN
   when the first cell runs. Packages that call SAP services (sap-ai-sdk-gen, ai-core-sdk, hdbcli, hana-ml, langchain-hana,
   requests, ...) are MyBTP's own practice builds (js/py-sdk.js, from tools/pysdk): same import paths and calls as in SAP's
   tutorials, sent to the SAP AI Core and SAP HANA Cloud of MyBTP. pandas, numpy, matplotlib and scikit-learn are the real
   Pyodide packages. Files are shared both ways between the dev space and the kernel (/home/user). */
'use strict';
(function () {
  const BAS = window.BAS; const FS = BAS.fs; const T = BAS.term; const HOME = BAS.HOME; const PROJ = BAS.PROJ;
  const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
  const PYVER = '3.14.2';
  const I = (n, c = '') => `<ui5-icon name="${n}" class="${c}"></ui5-icon>`;

  /* ---------- packages ---------- */
  // pip name -> v: version, mods: import packages (from tools/pysdk), deps: dependencies, real: Pyodide packages, pypi: wheels
  // later: dependencies that are installed too, but whose large files are loaded only when the code needs them (see LATER)
  // pins: the versions of the dependencies that belong to an older version of the package
  const LC = ['langchain-core', 'langchain', 'langchain-community', 'langchain-text-splitters', 'langgraph', 'langchain-hana'];
  // aiobotocore works with a few versions of botocore only, that is why boto3 is older here than without it
  const AMAZON = ['botocore==1.43.117', 's3transfer==0.19.5', 'boto3==1.43.117', 'aiobotocore', 'langchain-aws']; const GOOGLE = ['google-genai', 'langchain-google-genai'];
  const DISTS = {
    'sap-ai-sdk-gen': { v: '7.6.0', mods: ['gen_ai_hub'], deps: ['httpx', 'h11', 'dacite', 'click', 'overloading', 'packaging', 'sap-ai-sdk-core', 'pydantic', 'openai', 'langcodes', 'langchain', 'langchain-classic', 'langchain-openai'], later: ['pandas'], extras: { amazon: AMAZON, google: GOOGLE, all: AMAZON.concat(GOOGLE) } },
    'generative-ai-hub-sdk': { v: '4.12.4', mods: ['gen_ai_hub'], deps: ['pydantic', 'overloading', 'click', 'ai-core-sdk', 'dacite', 'packaging', 'openai', 'httpx'], extras: { all: LC.concat('langchain-openai'), langchain: LC.concat('langchain-openai') } },
    // the two libraries for SAP AI Core have new names; the old ones still exist with their last versions
    'sap-ai-sdk-core': { v: '3.5.0', mods: ['ai_core_sdk'], deps: ['sap-ai-sdk-base', 'click'] }, 'sap-ai-sdk-base': { v: '3.4.0', mods: ['ai_api_client_sdk'], deps: ['aenum', 'pyhumps', 'requests'] },
    'ai-core-sdk': { v: '2.6.2', mods: ['ai_core_sdk'], deps: ['ai-api-client-sdk', 'click'] }, 'ai-api-client-sdk': { v: '2.6.1', mods: ['ai_api_client_sdk'], deps: ['aenum', 'pyhumps', 'requests'] },
    requests: { v: '2.34.2', mods: ['requests'], deps: ['urllib3', 'idna', 'certifi', 'charset-normalizer'] }, 'requests-oauthlib': { v: '1.3.1', mods: ['requests_oauthlib'], deps: ['oauthlib', 'requests'] }, oauthlib: { v: '4.0.1', mods: ['oauthlib'] },
    'python-dotenv': { v: '1.2.4', mods: ['dotenv'] },
    hdbcli: { v: '2.30.32', mods: ['hdbcli'] },
    'hana-ml': { v: '2.30.26091800', mods: ['hana_ml'], deps: ['hdbcli', 'pandas', 'numpy'] },
    'langchain-core': { v: '1.9.6', mods: ['langchain_core'], deps: ['pydantic'] },
    langchain: { v: '1.5.3', mods: ['langchain'], deps: ['langchain-core', 'langgraph', 'langchain-text-splitters'] },
    'langchain-community': { v: '0.4.2', mods: ['langchain_community'], deps: ['langchain-core', 'langchain-hana'] },
    'langchain-text-splitters': { v: '1.2.0', mods: ['langchain_text_splitters'], deps: ['langchain-core'] },
    'langchain-hana': { v: '1.2.0', mods: ['langchain_hana'], deps: ['langchain-core', 'hdbcli'] },
    'langchain-classic': { v: '1.1.0', mods: ['langchain_classic'], deps: ['langchain-core', 'langchain-text-splitters'] }, 'langchain-openai': { v: '1.8.11', mods: ['langchain_openai'], deps: ['langchain-core', 'openai', 'tiktoken'] },
    'langchain-aws': { v: '1.10.4', mods: ['langchain_aws'], deps: ['langchain-core', 'boto3'] }, 'google-genai': { v: '2.34.0', mods: ['google'], deps: ['httpx', 'pydantic', 'requests'] }, 'langchain-google-genai': { v: '4.4.4', mods: ['langchain_google_genai'], deps: ['langchain-core', 'google-genai'] },
    langgraph: { v: '1.3.6', mods: ['langgraph'], deps: ['langchain-core'] },
    'langchain-litellm': { v: '0.3.5', mods: ['langchain_litellm'], deps: ['langchain-core', 'litellm'] }, litellm: { v: '1.80.0', mods: ['litellm'], deps: ['requests', 'python-dotenv', 'openai', 'httpx', 'pydantic'] },
    tiktoken: { v: '0.14.0', mods: ['tiktoken'] },
    boto3: { v: '1.45.8', mods: ['boto3'], deps: ['botocore', 's3transfer', 'jmespath'], pins: { '1.37.4': { botocore: '1.37.38', s3transfer: '0.11.5' } } }, botocore: { v: '1.45.8', mods: ['botocore'] }, s3transfer: { v: '0.19.5', mods: [] }, jmespath: { v: '1.0.1', mods: [] },
    json2html: { v: '1.3.0', mods: ['json2html'] }, ipywidgets: { v: '8.1.0', mods: [] },
    streamlit: { v: '1.52.0', mods: ['streamlit'], deps: ['pandas', 'numpy', 'pillow', 'altair', 'protobuf', 'tornado', 'pyarrow'] }, 'streamlit-mic-recorder': { v: '0.0.8', mods: ['streamlit_mic_recorder'], deps: ['streamlit'] },
    pillow: { v: '11.3.0', real: ['pillow'] }, altair: { v: '5.5.0', mods: [] }, protobuf: { v: '6.33.0', mods: [] }, tornado: { v: '6.5.2', mods: [] }, pyarrow: { v: '22.0.0', mods: [], deps: ['numpy'] },
    // installed for real from Pyodide
    // pure-Python wheels that Pyodide does not ship: installed for real from PyPI with micropip
    openpyxl: { v: '3.1.5', pypi: ['openpyxl==3.1.5'], deps: ['et-xmlfile'] }, 'et-xmlfile': { v: '2.0.0', pypi: ['et_xmlfile==2.0.0'] }, tabulate: { v: '0.9.0', pypi: ['tabulate==0.9.0'] },
    'sap-business-document-processing': { v: '0.4.1', pypi: ['sap-business-document-processing==0.4.1'], deps: ['requests-oauthlib', 'requests', 'urllib3'] },
    pandas: { v: '3.0.2', real: ['pandas'], deps: ['numpy'] }, numpy: { v: '2.4.6', real: ['numpy'] }, matplotlib: { v: '3.10.8', real: ['matplotlib'], deps: ['numpy'] },
    'scikit-learn': { v: '1.8.0', real: ['scikit-learn'], deps: ['numpy', 'scipy'] }, scipy: { v: '1.18.0', real: ['scipy'], deps: ['numpy'] },
    pydantic: { v: '2.12.5', mods: [] }, openai: { v: '2.54.0', mods: ['openai'], deps: ['httpx', 'pydantic'] }, httpx: { v: '0.29.0', mods: ['httpx', 'requests'] },
    // only "installed" (nothing to import in a notebook)
    h11: { v: '0.16.0', mods: [] }, dacite: { v: '1.9.3', mods: [] }, click: { v: '8.5.1', mods: [] }, overloading: { v: '0.5.0', mods: [] }, packaging: { v: '26.4', mods: [] }, langcodes: { v: '3.5.2', mods: [] },
    aenum: { v: '3.1.18', mods: [] }, pyhumps: { v: '3.8.0', mods: [] }, aiobotocore: { v: '3.10.0', mods: [], deps: ['aiohttp'] }, aiohttp: { v: '3.14.5', mods: [] },
    urllib3: { v: '1.26.20', mods: ['urllib3'] }, idna: { v: '3.10', mods: [] }, certifi: { v: '2025.10.5', mods: [] }, 'charset-normalizer': { v: '3.4.3', mods: [] },
    'sap-ai-core-metaflow': { v: '1.1.20', mods: ['metaflow'], deps: ['metaflow', 'boto3', 'kubernetes'] }, metaflow: { v: '2.12.36', mods: ['metaflow'], deps: ['requests', 'boto3'] }, kubernetes: { v: '31.0.0', mods: [] },
    notebook: { v: '7.4.7', mods: [] }, jupyter: { v: '1.1.1', mods: [] }, ipykernel: { v: '7.1.0', mods: [] }, mcp: { v: '1.20.0', mods: [] },
  };
  const PRE = { ipykernel: '7.1.0', ipython: '9.6.0', pip: '25.3', setuptools: '80.9.0' };
  const normName = s => String(s).trim().toLowerCase().replace(/_/g, '-').replace(/\[.*$/, '').replace(/[<>=!~].*$/, '');
  const pyState = sp => { sp.py = sp.py || { pkgs: {} }; return sp.py; };
  BAS.pyInstalled = (sp, name) => !!pyState(sp).pkgs[normName(name)];

  /* ---------- the kernel (one Pyodide per page, one namespace per notebook) ---------- */
  const K = BAS.py = BAS.py || { status: 'off', ns: {}, counts: {}, cache: {} };
  let loading = null;
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.head.appendChild(s); }); }
  async function boot(sp) {
    if (K.py) return K.py;
    if (loading) return loading;
    loading = (async () => {
      K.status = 'starting';
      if (!window.loadPyodide) await loadScript(PYODIDE + 'pyodide.js');
      if (!window.PY_SDK) await loadScript('js/py-sdk.js');
      const py = await window.loadPyodide({ indexURL: PYODIDE }); py.setStdout(writer('stdout')); py.setStderr(writer('stderr'));
      py.FS.mkdirTree('/mybtp/site'); py.FS.mkdirTree(HOME);
      window.MYBTP_PY = bridge;
      writePkg(py, '_mybtp'); writePkg(py, 'IPython');
      py.runPython(BOOT);
      K.py = py; K.status = 'idle'; return py;
    })();
    try { return await loading; } catch (e) { loading = null; K.status = 'off'; throw e; }
  }
  function writePkg(py, mod) {
    Object.entries(window.PY_SDK.files).forEach(([p, src]) => { if (p === mod + '.py' || p.startsWith(mod + '/')) { const f = '/mybtp/site/' + p; py.FS.mkdirTree(f.replace(/\/[^/]*$/, '')); py.FS.writeFile(f, src); } });
  }
  async function pypiInstall(list) { const need = list.filter(x => !(K.loaded || (K.loaded = {}))['pypi:' + x]); if (!need.length || !K.py) return;
    if (!K.loaded.micropip) { await K.py.loadPackage(['micropip'], { messageCallback: () => {} }); K.loaded.micropip = true; }
    if (!window.PY_WHEELS) await loadScript('js/py-wheels.js');
    const urls = need.map(x => { const w = window.PY_WHEELS[x]; if (!w) return x; const f = '/tmp/wheels/' + w.file; K.py.FS.mkdirTree('/tmp/wheels'); K.py.FS.writeFile(f, Uint8Array.from(atob(w.b64), c => c.charCodeAt(0))); return 'emfs:' + f; });
    await K.py.runPythonAsync(`import micropip\nawait micropip.install(${JSON.stringify(urls)}, deps=False)`); need.forEach(x => { K.loaded['pypi:' + x] = true; }); }
  async function syncPkgs(sp) {
    const py = K.py; const st = pyState(sp); const later = st.later || {}; K.written = K.written || {};
    const want = []; Object.keys(st.pkgs).forEach(n => { const d = DISTS[n]; if (d && d.real && !later[n]) want.push(...d.real); if (d && d.mods) d.mods.forEach(m => { if (!K.written[m]) { writePkg(py, m); K.written[m] = true; } }); });
    const need = want.filter(x => !(K.loaded || (K.loaded = {}))[x]);
    if (need.length) { await py.loadPackage(need, { messageCallback: () => {} }); need.forEach(x => { K.loaded[x] = true; }); }
    await pypiInstall(Object.keys(st.pkgs).flatMap(n => (DISTS[n] && DISTS[n].pypi) || []));
    py.runPython('import importlib; importlib.invalidate_caches()');
  }
  const BOOT = `
import sys, os, ast, json, inspect, linecache, traceback, time as _time, builtins
sys.path.insert(0, '/mybtp/site')
os.environ['HOME'] = '${HOME}'; os.environ['USER'] = 'user'; os.environ['SHELL'] = '/bin/bash'
os.chdir('${HOME}')
def _mybtp_sleep(s):
    if getattr(_time, '_mybtp_fast', False):
        return
    end = _time.time() + min(max(float(s), 0.0), 2.0)
    while _time.time() < end:
        pass
_time.sleep = _mybtp_sleep
# asyncio.sleep: up to two seconds as given, longer ones shorter but in the same order (30 s take about 3 s)
import asyncio as _asyncio
_mybtp_real_asleep = _asyncio.sleep
async def _mybtp_asleep(delay, result=None):
    s = 0 if getattr(_time, '_mybtp_fast', False) else max(float(delay), 0.0)
    return await _mybtp_real_asleep(s if s <= 2 else 2 + min((s - 2) / 30, 2), result)
_asyncio.sleep = _mybtp_asleep
# whole lines arrive at once, an open line (print(x, end='')) with flush or at the end of the run
_mybtp_std = (sys.stdout, sys.stderr)
for _s in _mybtp_std:
    _s.reconfigure(line_buffering=True)
def _mybtp_flush():
    for s in _mybtp_std:
        s.flush()
# the browser gives this interpreter no threads: a pool runs its jobs one after the other
import concurrent.futures as _futures
class _MybtpPool(_futures.Executor):
    def __init__(self, max_workers=None, thread_name_prefix='', initializer=None, initargs=()):
        if initializer is not None:
            initializer(*initargs)
        self._closed = False
    def submit(self, fn, /, *args, **kwargs):
        if self._closed:
            raise RuntimeError('cannot schedule new futures after shutdown')
        f = _futures.Future()
        f.set_running_or_notify_cancel()
        try:
            f.set_result(fn(*args, **kwargs))
        except BaseException as e:
            f.set_exception(e)
        return f
    def shutdown(self, wait=True, *, cancel_futures=False):
        self._closed = True
_futures.ThreadPoolExecutor = _MybtpPool
def _mybtp_input(prompt=''):
    raise RuntimeError('StdinNotImplementedError: raw_input was called, but this frontend does not support input requests.')
builtins.input = _mybtp_input
from IPython.display import mime_of as _mybtp_mime

def _mybtp_tb(e, fname):
    tb = traceback.extract_tb(e.__traceback__)
    tb = [f for f in tb if not f.filename.startswith('<')]
    lines = []
    for f in tb:
        loc = f.filename if f.filename.startswith('Cell In') else 'File ' + f.filename.replace('/mybtp/site', '~/.local/lib/python3.14/site-packages')
        lines.append(f"{loc}, line {f.lineno}{'' if f.name == '<module>' else ', in ' + f.name}")
        if f.line:
            lines.append(f"      {f.lineno} {f.line}")
    return lines

async def _mybtp_exec(code, ns, fname):
    # code copied from web pages carries no-break spaces (U+00A0, U+202F); the browser's copy usually turns them into spaces
    code = code.translate({0xa0: 32, 0x202f: 32, 0x2007: 32})
    linecache.cache[fname] = (len(code), None, code.splitlines(True), fname)
    try:
        tree = ast.parse(code, fname, 'exec')
    except SyntaxError as e:
        return json.dumps({'error': {'ename': type(e).__name__, 'evalue': str(e), 'traceback': [f"  {fname}, line {e.lineno}", f"    {(e.text or '').rstrip()}", '    ' + ' ' * max((e.offset or 1) - 1, 0) + '^', f"{type(e).__name__}: {e.msg}"]}})
    last = None
    if tree.body and isinstance(tree.body[-1], ast.Expr):
        last = ast.Expression(tree.body.pop().value)
    flags = ast.PyCF_ALLOW_TOP_LEVEL_AWAIT
    try:
        r = eval(compile(tree, fname, 'exec', flags=flags), ns)
        if inspect.iscoroutine(r):
            await r
        if last is not None:
            v = eval(compile(last, fname, 'eval', flags=flags), ns)
            if inspect.iscoroutine(v):
                v = await v
            if v is not None:
                ns['_'] = v
                return json.dumps({'result': _mybtp_mime(v)})
        return '{}'
    except BaseException as e:
        return json.dumps({'error': {'ename': type(e).__name__, 'evalue': str(e), 'traceback': _mybtp_tb(e, fname) + [f"{type(e).__name__}: {e}"]}})

def _mybtp_vars(ns):
    out = []
    for k, v in ns.items():
        if k.startswith('_') or inspect.ismodule(v) or inspect.isfunction(v) or inspect.isclass(v) or k in ('In', 'Out', 'exit', 'quit', 'get_ipython'):
            continue
        try:
            size = len(v) if hasattr(v, '__len__') and not isinstance(v, (int, float)) else ''
        except Exception:
            size = ''
        shape = getattr(v, 'shape', None)
        out.append([k, type(v).__name__, str(shape if shape is not None else size), repr(v)[:200]])
    return json.dumps(out)

def _mybtp_new_ns():
    ns = {'__name__': '__main__', '__builtins__': builtins}
    from IPython.display import display
    ns['display'] = display
    return ns
`;

  /* ---------- files: dev space <-> kernel ---------- */
  const SKIP = /\/(node_modules|\.git|__pycache__|\.ipynb_checkpoints|gen|mta_archives)(\/|$)/;
  function toPy(sp) {
    const py = K.py; const c = K.cache[sp.id] = K.cache[sp.id] || {};
    Object.keys(sp.fs).forEach(p => { if (!(p.startsWith(HOME + '/') || p.startsWith('/root/')) || SKIP.test(p) || /\.ipynb$/.test(p)) return; const v = sp.fs[p]; if (c[p] === v) return; try { py.FS.mkdirTree(p.replace(/\/[^/]*$/, '')); py.FS.writeFile(p, BAS.isBin(v) ? BAS.binBytes(v) : v); c[p] = v; } catch (e) { /* skip */ } });
    Object.keys(c).forEach(p => { if (!(p in sp.fs)) { try { py.FS.unlink(p); } catch (e) { /* gone */ } delete c[p]; } });
    Object.keys(sp.dirs || {}).forEach(d => { if (d.startsWith(HOME) || d.startsWith('/root')) try { py.FS.mkdirTree(d); } catch (e) { /* ok */ } });
  }
  function fromPy(sp) {
    const py = K.py; const c = K.cache[sp.id] = K.cache[sp.id] || {}; let ch = false;
    const walk = d => { let names = []; try { names = py.FS.readdir(d); } catch (e) { return; }
      names.forEach(n => { if (n === '.' || n === '..') return; const p = d + '/' + n; if (SKIP.test(p)) return; let st; try { st = py.FS.stat(p); } catch (e) { return; }
        if (py.FS.isDir(st.mode)) { if (!FS.isDir(sp, p)) { FS.mkdir(sp, p); ch = true; } walk(p); return; }
        if (st.size > 2e6 || /\.ipynb$/.test(p) || /\.pyc$/.test(p)) return;
        const bytes = py.FS.readFile(p); let txt; if (bytes.includes(0) || /\.(png|jpe?g|gif|mp3|wav|mp4|mov|pdf|xlsx|parquet|db|pkl)$/i.test(p)) { if (bytes.length > 400000) return; txt = BAS.binOf(bytes); } else txt = new TextDecoder().decode(bytes);
        if (c[p] !== txt && sp.fs[p] !== txt) { FS.write(sp, p, txt); ch = true; } c[p] = txt; }); };
    walk(HOME);
    if (ch) { save(); BAS.refreshTree && BAS.refreshTree(sp); }
  }

  /* ---------- the bridge Python calls (window.MYBTP_PY) ---------- */
  let cur = null; // { cell, outs, wait } of the running cell, or a terminal sink
  // the text exactly as a program writes it, also without a line end; a terminal prints whole lines
  const writer = name => { const d = new TextDecoder(); return { write: b => { put(name, d.decode(b, { stream: true })); return b.length; } }; };
  const out = (name, text) => put(name, text + '\n');
  // the end of a run: what is still in the buffers, and in a terminal a line without an end
  const flush = () => { if (K.py) K.py.globals.get('_mybtp_flush')(); };
  const close = () => { flush(); if (cur && cur.term) Object.entries(cur.open || {}).forEach(([n, t]) => { if (t) cur.term(t, n === 'stderr'); }); cur = null; };
  function put(name, text) {
    if (!cur || !text) return;
    if (cur.term) { const open = cur.open = cur.open || {}; const l = ((open[name] || '') + text).split('\n'); open[name] = l.pop(); l.forEach(x => cur.term(x, name === 'stderr')); return; }
    if (cur.wait) { cur.outs.length = 0; cur.wait = false; }
    const last = cur.outs[cur.outs.length - 1];
    if (last && last.output_type === 'stream' && last.name === name) last.text += text; else cur.outs.push({ output_type: 'stream', name, text });
  }
  const host = u => { try { return new URL(u).hostname.toLowerCase(); } catch (e) { return ''; } };
  const bridge = {
    http(j) {
      const r = JSON.parse(j);
      if (/^(localhost|127\.0\.0\.1)$/.test(host(r.url))) return JSON.stringify({ status: 0, error: 'Connection refused (localhost): servers of the dev space are not reachable from the notebook kernel in MyBTP' });
      // public files on GitHub (SAP's sample images and data): a real download, as from a dev space with internet access
      if (/^(raw\.githubusercontent\.com|github\.com|objects\.githubusercontent\.com)$/.test(host(r.url)) && /^(GET|HEAD)$/i.test(r.method || 'GET')) {
        try { const x = new XMLHttpRequest(); x.open('GET', r.url, false); x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(); const raw = x.responseText; let bin = ''; for (let i = 0; i < raw.length; i += 8192) bin += String.fromCharCode(...Array.from(raw.slice(i, i + 8192), c => c.charCodeAt(0) & 0xff));
          return JSON.stringify({ status: x.status, headers: { 'content-type': x.getResponseHeader('content-type') || 'application/octet-stream', 'content-length': String(bin.length) }, b64: btoa(bin) }); }
        catch (e) { return JSON.stringify({ status: 0, error: 'download failed' }); }
      }
      const res = AIC.request({ method: r.method, url: r.url, headers: r.headers || {}, body: r.body, via: r.via || 'python' });
      if (res.body instanceof Uint8Array) return JSON.stringify({ status: res.status, headers: res.headers || {}, b64: BAS.binOf(res.body).slice(BAS.BIN.length) }); // a file
      return JSON.stringify({ status: res.status, headers: res.headers || {}, text: res.body == null ? '' : typeof res.body === 'string' ? res.body : JSON.stringify(res.body), error: res.error || '' });
    },
    tick() { try { if (window.LP && LP.ml && LP.ml.tick) LP.ml.tick(); } catch (e) { /* none */ } },
    embed(j) { const r = JSON.parse(j); return JSON.stringify(r.texts.map(t => Array.from(EMB.embed(String(t), r.model, r.kind)))); },
    emit(evt, j) { if (window.PR) PR.emit(evt, JSON.parse(j)); },
    display(j) { if (!cur) return; const d = JSON.parse(j); if (cur.term) { cur.term(d['text/plain'] || ''); return; } if (cur.wait) { cur.outs.length = 0; cur.wait = false; } cur.outs.push({ output_type: 'display_data', data: d, metadata: {} }); },
    clear_output(wait) { if (!cur || cur.term) return; if (wait) cur.wait = true; else cur.outs.length = 0; },
    hana(j) { return JSON.stringify(hana(JSON.parse(j))); },
    // boto3's S3 client: the buckets of the SAP AI Core object store secrets (aic-api.js AIC.os)
    s3(j) { const r = JSON.parse(j); const OS = AIC.os; const b = String(r.bucket || '');
      const no = (code, message, status) => JSON.stringify({ ok: false, code, message, status });
      if (!b || !OS.known(b)) return no('NoSuchBucket', 'The specified bucket does not exist', 404);
      if (r.op === 'put') { OS.put(b, r.key, r.text); if (window.PR) PR.emit('s3-put', { bucket: b, key: OS.key(r.key) }); return JSON.stringify({ ok: true }); }
      if (r.op === 'list') return JSON.stringify({ ok: true, objects: OS.list(b, r.prefix).map(o => ({ key: o.key, size: o.size, t: o.t })) });
      if (r.op === 'del') { OS.del(b, r.key); return JSON.stringify({ ok: true }); }
      if (r.op === 'get') { OS.sync(); const o = OS.get(b, r.key); if (!o) return no('404', 'Not Found', 404);
        if (o.gen === 'evaldb') { if (window.PR) PR.emit('s3-get', { bucket: b, key: OS.key(r.key), db: true }); return JSON.stringify({ ok: true, gen: 'evaldb', tables: OS.evalDb(o.job) }); }
        return JSON.stringify({ ok: true, text: o.text, ct: o.ct || '' }); }
      return no('InvalidRequest', 'Unknown operation', 400); },
  };
  function hana(r) {
    if (!window.HC) return { ok: false, code: -10709, text: 'SAP HANA Cloud is not available' };
    HC.ensure();
    if (r.op === 'connect') {
      const h = String(r.host || '').replace(/^https?:\/\//, '').replace(/:\d+$/, '').toLowerCase();
      const i = S.hana.insts.concat(window.HTRIAL ? HTRIAL.insts() : []).find(x => (x.host || HC.host(x)).toLowerCase() === h);
      if (!i) return { ok: false, code: -10709, text: `Connection failed (RTE:[89001] Cannot resolve host name '${h}' rc=-2: Name or service not known (${h}:${r.port}))` };
      if (+r.port !== 443) return { ok: false, code: -10709, text: `Connection failed (RTE:[89006] System call 'connect' failed, rc=110:Connection timed out (${h}:${r.port})). SAP HANA Cloud listens on port 443.` };
      if (i.state !== 'Running') return { ok: false, code: -10709, text: `Connection failed (RTE:[89008] Socket closed by peer (${h}:443)). The instance ${i.name} is ${String(i.state).toLowerCase()}.` };
      if (i.allow === 'none') return { ok: false, code: -10709, text: `Connection failed (RTE:[89008] Socket closed by peer (${h}:443)). Allowed connections of ${i.name}: none (SAP HANA Cloud Central > Manage Configuration > Connections).` };
      if (String(r.user || '').toUpperCase() !== String(i.admin).toUpperCase() || r.password !== i.pwd) return { ok: false, code: 10, text: 'authentication failed' };
      if (window.PR) PR.emit('py-hana', { op: 'connect', inst: i.name, user: String(r.user).toUpperCase() });
      return { ok: true, inst: i.id };
    }
    const i = S.hana.insts.concat(window.HTRIAL ? HTRIAL.insts() : []).find(x => x.id === r.inst); if (!i) return { type: 'err', code: -10709, text: 'Connection lost' };
    if (String(r.user || '').toUpperCase() !== String(i.admin).toUpperCase() || r.password !== i.pwd) return { type: 'err', code: 10, text: 'authentication failed' };
    const res = HSQL.run(i.db ? i.db() : HC.db(i), i, r.sql, { params: r.params || [], stopOnError: true });
    save();
    const x = res[res.length - 1] || { type: 'msg', rows: 0 };
    if (window.PR) PR.emit('py-hana', { op: 'exec', inst: i.name, sql: String(r.sql).slice(0, 500), ok: x.type !== 'err' });
    if (x.type === 'err') return { type: 'err', code: x.code, text: x.text.replace(/^\[\d+\]:\s*/, '') };
    if (x.type === 'rs') return { type: 'rs', cols: x.cols, types: (x.types || []).map(t => HSQL.typeName ? HSQL.typeName(t) : String(t)), rows: x.rows.map(row => row.map(v => HSQL.isVec(v) ? HSQL.vArr(v) : v)) };
    return { type: 'ok', count: typeof x.rows === 'number' ? x.rows : -1 };
  }

  /* ---------- running code ---------- */
  // IPython magics and shell lines: !pip install x, %pip install x, pip install x (automagic), %env, %cd, !ls
  function magics(code) {
    const pre = []; const lines = code.split('\n'); const keep = [];
    lines.forEach(l => {
      const m = /^\s*(?:!|%)?\s*(pip3?|python3? -m pip)\s+(.*)$/.exec(l); const sh = /^\s*!\s*(.+)$/.exec(l); const env = /^\s*%env\s+(\w+)\s*=?\s*(.*)$/.exec(l); const cd = /^\s*%cd\s+(.+)$/.exec(l);
      if (m && (/^\s*[!%]/.test(l) || /^\s*pip3?\s+(install|list|show|uninstall|freeze)\b/.test(l))) pre.push({ k: 'pip', args: m[2], sh: /^\s*!/.test(l) });
      else if (env) keep.push(`import os as _o; _o.environ[${JSON.stringify(env[1])}] = ${JSON.stringify(env[2].trim())}; print('env: ${env[1]}=' + ${JSON.stringify(env[2].trim())})`);
      else if (cd) keep.push(`import os as _o; _o.chdir(_o.path.expanduser(${JSON.stringify(cd[1].trim())})); print(_o.getcwd())`);
      else if (sh) pre.push({ k: 'sh', cmd: sh[1] });
      else if (/^\s*%(%?)(time|timeit|matplotlib|load_ext|autoreload|config)\b/.test(l)) { /* accepted, no effect */ }
      else keep.push(l);
    });
    return { pre, code: keep.join('\n') };
  }
  async function pip(sp, args, print0, dir) {
    const a = String(args).split(/\s+/).filter(Boolean); const cmd = a.shift(); const st = pyState(sp);
    // -q, --quiet: only warnings and errors
    const quiet = a.some(x => /^(-q+|--quiet)$/.test(x)); const print = (s, err) => { if (err || !quiet || !/^(install|uninstall)$/.test(cmd)) print0(s, err); };
    if (cmd === 'list' || cmd === 'freeze') {
      const all = Object.assign({}, PRE, Object.fromEntries(Object.entries(st.pkgs).map(([n, v]) => [n, v])));
      if (cmd === 'freeze') { Object.keys(all).sort().forEach(n => print(`${n}==${all[n]}`)); return true; }
      print('Package                  Version'); print('------------------------ -------------'); Object.keys(all).sort().forEach(n => print(`${n.padEnd(24)} ${all[n]}`)); return true;
    }
    if (cmd === 'show') { const n = normName(a[0] || ''); const v = st.pkgs[n] || PRE[n]; if (!v) { print(`WARNING: Package(s) not found: ${a[0]}`, true); return false; } print(`Name: ${n}\nVersion: ${v}\nLocation: /home/user/.local/lib/python3.14/site-packages\nRequires: ${((DISTS[n] || {}).deps || []).concat((DISTS[n] || {}).later || []).sort().join(', ')}`); return true; }
    if (cmd === 'uninstall') { a.filter(x => !x.startsWith('-')).forEach(x => { const n = normName(x); if (st.pkgs[n]) { print(`Found existing installation: ${n} ${st.pkgs[n]}\nUninstalling ${n}-${st.pkgs[n]}:\n  Successfully uninstalled ${n}-${st.pkgs[n]}`); delete st.pkgs[n]; } else print(`WARNING: Skipping ${x} as it is not installed.`, true); }); save(); return true; }
    if (cmd !== 'install') { print(`ERROR: unknown command "${cmd || ''}"`, true); return false; }
    const reqs = []; for (let i = 0; i < a.length; i++) { if (a[i] === '-r') { const f = FS.resolve(dir || HOME, a[++i]); const txt = sp.fs[f] ?? sp.fs[FS.resolve(HOME, a[i])] ?? sp.fs[FS.resolve(PROJ, a[i])]; if (txt == null) { print(`ERROR: Could not open requirements file: [Errno 2] No such file or directory: '${a[i]}'`, true); return false; } reqs.push(...txt.split('\n').map(x => x.replace(/#.*/, '').trim()).filter(Boolean)); } else if (!a[i].startsWith('-')) reqs.push(a[i].replace(/^["']|["']$/g, '')); }
    if (!reqs.length) { print('ERROR: You must give at least one requirement to install (see "pip help install")', true); return false; }
    // via: the packages that ask for this one (b->a); later: nobody needs its files at once
    const todo = []; const seen = {};
    const add = (raw, via, later) => {
      const n = normName(raw); const d = DISTS[n];
      if (seen[n]) { if (!later && seen[n].later) { seen[n].later = false; ((d || {}).deps || []).forEach(x => add(x, n)); } return; }
      const x = seen[n] = { n, d, raw, top: !via, via, later: !!later, unknown: !d, v: (/==\s*([\w.]+)/.exec(raw) || [])[1] }; todo.push(x); if (!d) return;
      const pin = (d.pins || {})[x.v] || {}; const chain = via ? n + '->' + via : n; const ex = (/\[([^\]]+)\]/.exec(raw) || [])[1];
      (d.deps || []).forEach(y => add(pin[y] ? y + '==' + pin[y] : y, chain, later)); (d.later || []).forEach(y => add(y, chain, true));
      if (ex && d.extras) ex.split(',').map(e => e.trim()).forEach(e => { if (!d.extras[e]) print(`WARNING: ${n} ${x.v || d.v} does not provide the extra '${e}'`, true); else d.extras[e].forEach(y => add(y, chain, later)); });
    };
    reqs.forEach(r => add(r));
    const bad = todo.find(x => x.unknown && x.top);
    if (bad) { print(`ERROR: Could not find a version that satisfies the requirement ${bad.raw} (from versions: none)\nERROR: No matching distribution found for ${bad.raw}`, true); return false; }
    todo.filter(x => x.top).forEach(x => { print(st.pkgs[x.n] ? `Requirement already satisfied: ${x.raw} in /home/user/.local/lib/python3.14/site-packages (${st.pkgs[x.n]})` : `Collecting ${x.raw}`); if (!st.pkgs[x.n]) print(`  Downloading ${x.n.replace(/-/g, '_')}-${(x.v || x.d.v)}-py3-none-any.whl.metadata (${(2 + (x.n.length % 7)).toFixed(1)} kB)`); });
    const fresh = todo.filter(x => !x.unknown && !st.pkgs[x.n]);
    todo.filter(x => !x.top && !x.unknown).forEach(x => print(st.pkgs[x.n] ? `Requirement already satisfied: ${x.n} in /home/user/.local/lib/python3.14/site-packages (from ${x.via}) (${st.pkgs[x.n]})` : `Collecting ${x.n} (from ${x.via})`));
    st.later = st.later || {}; todo.forEach(x => { if (!x.later) delete st.later[x.n]; else if (!st.pkgs[x.n]) st.later[x.n] = 1; });
    if (!fresh.length) return true;
    const real = fresh.filter(x => x.d.real && !x.later).flatMap(x => x.d.real);
    if (real.length && K.py) { try { await K.py.loadPackage(real, { messageCallback: () => {} }); real.forEach(r => { (K.loaded = K.loaded || {})[r] = true; }); } catch (e) { print('ERROR: ' + e.message, true); return false; } }
    if (fresh.some(x => x.d.pypi) && K.py) { try { await pypiInstall(fresh.filter(x => x.d.pypi).flatMap(x => x.d.pypi)); } catch (e) { print('ERROR: ' + e.message, true); return false; } }
    print(`Installing collected packages: ${fresh.map(x => x.n).join(', ')}`);
    fresh.forEach(x => { st.pkgs[x.n] = (x.v || x.d.v); }); save();
    print(`Successfully installed ${fresh.map(x => `${x.n}-${(x.v || x.d.v)}`).join(' ')}`);
    if (K.py) await syncPkgs(sp);
    if (window.PR) PR.emit('py-pip', { pkgs: fresh.map(x => x.n), req: reqs });
    return true;
  }
  function nsOf(key) { if (!K.ns[key]) { K.ns[key] = K.py.globals.get('_mybtp_new_ns')(); K.counts[key] = 0; } return K.ns[key]; }

  // large packages of Pyodide that are loaded when the code needs them, after pip has installed them (or the package in the third place):
  // pandas and numpy when they came with SAP's SDK, pydantic, pyarrow (Parquet files of pandas) and Jinja2 (styled tables of pandas).
  // sqlite3 needs no package: this release has it in its standard library
  const LATER = [['pydantic', /^\s*(from|import)\s+pydantic\b/m], ['numpy', /\bnumpy\b/], ['pandas', /\bpandas\b|\bDataFrame\b|\bhana_ml\b|\bgen_ai_hub\.evaluations\b|\bimport\s+evaluations\b/],
    ['pyarrow', /\bpyarrow\b|\b(to|read)_parquet\b/], ['jinja2', /\.style\b/, 'pandas']];
  // a pandas that was imported before pyarrow came has noted that it is missing; it looks again, otherwise to_parquet fails until the kernel is restarted
  const PANDAS_AGAIN = `import sys, importlib
if 'pandas.compat.pyarrow' in sys.modules:
    import pandas.compat as compat
    found = importlib.reload(sys.modules['pandas.compat.pyarrow'])
    for name, value in list(vars(found).items()):
        if name.startswith('pa_version_') or name == 'HAS_PYARROW': setattr(compat, name, value)`;
  // the source of a cell or file together with the project's own modules that it imports: a package may be needed only there
  function withModules(sp, src, dirs) {
    const found = new Set(); const todo = [[src, dirs[0]]]; const all = []; const up = d => d.replace(/\/[^/]*$/, '');
    while (todo.length && found.size < 60) {
      const [text, dir] = todo.shift(); all.push(text); const names = [];
      for (const m of text.matchAll(/^[ \t]*(?:from[ \t]+(\.*)([\w.]*)[ \t]+import[ \t]+\(?([\w \t,*]*)|import[ \t]+([\w. \t,]+))/gm)) {
        const words = s => (s || '').split(',').map(x => x.trim().split(/\s/)[0]).filter(x => /^\w/.test(x));
        if (m[4]) words(m[4]).forEach(x => names.push([0, x])); else [''].concat(words(m[3])).forEach(x => names.push([m[1].length, [m[2], x].filter(Boolean).join('.')]));
      }
      names.forEach(([dots, name]) => {
        let base = dir; for (let i = 1; i < dots; i++) base = up(base);
        const parts = name.split('.').filter(Boolean);
        (dots ? [base] : [dir].concat(dirs)).forEach(d => parts.forEach((x, i) => { const p = d + '/' + parts.slice(0, i + 1).join('/'); [p + '.py', p + '/__init__.py'].forEach(f => { if (typeof sp.fs[f] === 'string' && !found.has(f)) { found.add(f); todo.push([sp.fs[f], up(f)]); } }); }));
      });
    }
    return all.join('\n');
  }
  async function onDemand(sp, src, dirs, print) {
    const text = withModules(sp, src, dirs);
    for (const [n, re, by] of LATER) if (re.test(text) && pyState(sp).pkgs[by || n] && !(K.loaded || (K.loaded = {}))[n]) {
      try { await K.py.loadPackage([n], { messageCallback: () => {} }); K.loaded[n] = true; if (n === 'pyarrow') { const own = K.py.globals.get('dict')(); K.py.runPython(PANDAS_AGAIN, { globals: own }); own.destroy(); } } catch (e) { print(`The package ${n} could not be loaded (it comes over the internet): ${String(e.message || e).split('\n').filter(Boolean).pop()}`); }
    }
  }

  // run one notebook cell; returns { outs, count, ok }
  async function runCell(sp, path, cell) {
    const outs = []; cur = { outs, wait: false };
    try {
      await boot(sp); await syncPkgs(sp); toPy(sp);
      const key = sp.id + ':' + path; const ns = nsOf(key); const n = ++K.counts[key];
      K.py.runPython(`import os; os.chdir(${JSON.stringify(path.replace(/\/[^/]*$/, ''))})`);
      const src = Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || '');
      const m = magics(src);
      const termPrint = (s, err) => out(err ? 'stderr' : 'stdout', s);
      const t0 = performance.now();
      for (const p of m.pre) { if (p.k === 'pip') { await pip(sp, p.args, termPrint, path.replace(/\/[^/]*$/, '')); if (!p.sh) termPrint('Note: you may need to restart the kernel to use updated packages.'); } else shell(sp, p.cmd, path, termPrint); }
      K.status = 'busy'; let res = {};
      await onDemand(sp, m.code, [path.replace(/\/[^/]*$/, '')], s => termPrint(s, true));
      if (m.code.trim()) res = JSON.parse(await K.py.globals.get('_mybtp_exec')(m.code, ns, `Cell In[${n}]`));
      cell._ms = Math.round(performance.now() - t0);
      close(); K.status = 'idle';
      if (res.result) outs.push({ output_type: 'execute_result', execution_count: n, data: res.result, metadata: {} });
      if (res.error) outs.push({ output_type: 'error', ename: res.error.ename, evalue: res.error.evalue, traceback: res.error.traceback });
      fromPy(sp);
      if (window.PR) PR.emit('py-run', { nb: path, code: src.slice(0, 8000), ok: !res.error, ename: res.error ? res.error.ename : '', evalue: res.error ? String(res.error.evalue).slice(0, 300) : '', out: outs.map(o => o.text || (o.data && o.data['text/plain']) || '').join('\n').slice(0, 1500) });
      return { outs, count: n, ok: !res.error };
    } catch (e) {
      cur = null; K.status = K.py ? 'idle' : 'off';
      outs.push({ output_type: 'error', ename: 'KernelError', evalue: e.message, traceback: [/Could not load|fetch|network/i.test(e.message) ? `The Python kernel could not start: ${e.message}. It loads Pyodide from cdn.jsdelivr.net; check your internet connection.` : String(e.message)] });
      return { outs, count: null, ok: false };
    }
  }
  function shell(sp, cmd, path, print) {
    const a = cmd.trim().split(/\s+/); const dir = path.replace(/\/[^/]*$/, '');
    if (a[0] === 'ls') { print(FS.list(sp, FS.resolve(dir, a[1] || '.')).map(([n]) => n).join('  ')); return; }
    if (a[0] === 'pwd') { print(dir); return; }
    if (a[0] === 'cat') { const p = FS.resolve(dir, a[1] || ''); if (FS.isFile(sp, p)) print(sp.fs[p]); else print(`cat: ${a[1]}: No such file or directory`, true); return; }
    if (a[0] === 'echo') { print(a.slice(1).join(' ')); return; }
    if (a[0] === 'python' && a[1] === '--version') { print(`Python ${PYVER}`); return; }
    print(`/bin/bash: line 1: ${a[0]}: not available in a notebook cell here. Use the terminal (Terminal > New Terminal).`, true);
  }

  /* ---------- terminal: python, pip ---------- */
  BAS.extCmd = BAS.extCmd || {};
  const termPip = (sp, t, a, io) => { t.busy = { name: 'pip' }; const pr = (s, err) => (err ? io.errOut : io.out)(s); (async () => { let ok = false; try { if (a.some(x => /^(pandas|numpy|matplotlib|scikit-learn|scipy|pydantic|hana[-_]ml)$/i.test(normName(x)))) { pr('Starting the Python runtime…'); await boot(sp); } ok = await pip(sp, a.join(' '), pr, t.cwd); } catch (e) { pr(e.message, true); } t.busy = null; io.fin(ok); })(); };
  BAS.extCmd.pip = termPip; BAS.extCmd.pip3 = termPip;
  const termPy = (sp, t, a, io) => {
    if (a[0] === '--version' || a[0] === '-V') { io.out(`Python ${PYVER}`); return io.fin(); }
    if (a[0] === '-m' && a[1] === 'pip') return termPip(sp, t, a.slice(2), io);
    if (a[0] === '-m' && a[1] === 'venv') { const d = FS.resolve(t.cwd, a[2] || 'venv'); FS.write(sp, d + '/pyvenv.cfg', `home = /usr/bin\ninclude-system-site-packages = false\nversion = ${PYVER}\n`); FS.write(sp, d + '/bin/activate', '# source this file\n'); BAS.refreshTree && BAS.refreshTree(sp); return io.fin(); }
    if (!a[0] || a[0] === '-i') { io.errOut('The interactive Python shell is not available in this terminal. Run a file (python app.py) or use a Jupyter notebook (File > New Jupyter Notebook).'); return io.fin(false); }
    const f = FS.resolve(t.cwd, a[0]); if (!FS.isFile(sp, f)) { io.errOut(`python3: can't open file '${f}': [Errno 2] No such file or directory`); return io.fin(false); }
    t.busy = { name: 'python ' + a[0] };
    (async () => {
      let ok = true;
      try {
        if (!K.py) io.out('(starting the Python runtime…)'); await boot(sp); await syncPkgs(sp); await onDemand(sp, sp.fs[f], [f.replace(/\/[^/]*$/, ''), t.cwd], io.out); toPy(sp);
        cur = { term: (s, err) => (err ? io.errOut : io.out)(s) };
        K.py.runPython(`import os, sys; os.chdir(${JSON.stringify(t.cwd)}); sys.argv = ${JSON.stringify(a)}; os.environ.update(${JSON.stringify(Object.assign({}, t.env || {}, t.cmdEnv || {}))})`);
        const ns = K.py.globals.get('_mybtp_new_ns')(); ns.set('__file__', f);
        const res = JSON.parse(await K.py.globals.get('_mybtp_exec')(sp.fs[f], ns, f));
        close();
        if (res.error) { ok = false; io.errOut('Traceback (most recent call last):'); res.error.traceback.forEach(l => io.errOut('  ' + l.replace(/^Cell In\[[^\]]+\]/, `File "${f}"`))); }
        fromPy(sp);
        if (window.PR) PR.emit('py-run', { file: f, code: sp.fs[f].slice(0, 3000), ok, ename: res.error ? res.error.ename : '' });
      } catch (e) { cur = null; ok = false; io.errOut(e.message); }
      t.busy = null; io.fin(ok);
    })();
  };
  BAS.extCmd.python = termPy; BAS.extCmd.python3 = termPy;
  // for app runners (streamlit): run a file in a fresh namespace; pre and post are Python snippets around it; returns { error?, post }
  BAS.pyFile = async (sp, cwd, f, printer, pre, post) => {
    await boot(sp); await syncPkgs(sp); await onDemand(sp, sp.fs[f] || '', [f.replace(/\/[^/]*$/, ''), cwd], printer); toPy(sp);
    cur = { term: printer };
    try {
      K.py.runPython(`import os, sys, time as _t; os.chdir(${JSON.stringify(cwd)}); sys.argv = [${JSON.stringify(f)}]; _t._mybtp_fast = True`);
      if (pre) K.py.runPython(pre);
      const ns = K.py.globals.get('_mybtp_new_ns')(); ns.set('__file__', f);
      const res = JSON.parse(await K.py.globals.get('_mybtp_exec')(sp.fs[f] || '', ns, f));
      if (post) res.post = K.py.runPython(post);
      return res;
    } finally { try { K.py.runPython('import time as _t; _t._mybtp_fast = False'); } catch (e) { /* ok */ } close(); fromPy(sp); }
  };
  // for the Code node of the practice n8n: runs the code as the body of a function that sees vars; returns { value } or { error, line }
  BAS.pyCode = async (code, vars, printer) => {
    await boot(); cur = { term: printer };
    try {
      if (!K.py.globals.get('_mybtp_body')) K.py.runPython(PYBODY);
      return JSON.parse(K.py.globals.get('_mybtp_body')(code, JSON.stringify(vars)));
    } finally { close(); }
  };
  const PYBODY = `
def _mybtp_body(code, data):
    ns = _mybtp_new_ns(); ns.update(json.loads(data))
    fn = ast.parse('def _main():\n    pass')
    try:
        fn.body[0].body = ast.parse(code, 'Code').body or fn.body[0].body
        exec(compile(fn, 'Code', 'exec'), ns)
        return json.dumps({'value': ns['_main']()})
    except SyntaxError as e:
        return json.dumps({'error': f"{type(e).__name__}: {e.msg}", 'line': e.lineno})
    except BaseException as e:
        tb = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == 'Code']
        return json.dumps({'error': f"{type(e).__name__}: {e}", 'line': tb[-1].lineno if tb else None})
`;
  BAS.pyNeeds = async (sp, names) => { await boot(sp); const need = names.filter(n => !(K.loaded || (K.loaded = {}))[n]); if (need.length) { await K.py.loadPackage(need, { messageCallback: () => {} }); need.forEach(n => { K.loaded[n] = true; }); } };
  BAS.extCmd.jupyter = (sp, t, a, io) => { io.out('Open a .ipynb file in the editor to use Jupyter in this dev space (File > New Jupyter Notebook).'); io.fin(); };

  /* ---------- notebook model ---------- */
  const cid = () => Math.random().toString(16).slice(2, 10);
  const blank = () => ({ cells: [{ cell_type: 'code', execution_count: null, id: cid(), metadata: {}, outputs: [], source: [] }], metadata: { kernelspec: { display_name: 'Python 3 (ipykernel)', language: 'python', name: 'python3' }, language_info: { name: 'python', version: PYVER } }, nbformat: 4, nbformat_minor: 5 });
  const srcOf = c => Array.isArray(c.source) ? c.source.join('') : String(c.source || '');
  const splitSrc = s => s ? s.split(/(?<=\n)/) : [];
  // notebooks made in this session from an empty file: the first run asks for the kernel, as VS Code does
  const NEWNB = new Set();
  function nbOf(sp, tb) {
    const raw = sp.fs[tb.path];
    if (tb._nb && tb._raw === raw) return tb._nb;
    let nb;
    if (!raw || !raw.trim()) { nb = blank(); NEWNB.add(sp.id + ':' + tb.path); }
    else { try { nb = JSON.parse(raw); if (!Array.isArray(nb.cells)) throw new Error('The notebook has no "cells" array'); } catch (e) { return { err: e.message }; } }
    nb.cells.forEach(c => { if (!c.id) c.id = cid(); if (c.cell_type === 'code' && !c.outputs) c.outputs = []; });
    Object.defineProperty(tb, '_nb', { value: nb, writable: true, configurable: true, enumerable: false });
    Object.defineProperty(tb, '_raw', { value: raw, writable: true, configurable: true, enumerable: false });
    if (!raw || !raw.trim()) persist(sp, tb);
    return nb;
  }
  function persist(sp, tb) { const txt = JSON.stringify(tb._nb, null, 1) + '\n'; FS.write(sp, tb.path, txt); tb._raw = txt; save(); }
  BAS.nbNew = sp => {
    let i = 1; while (FS.isFile(sp, `${PROJ}/Untitled-${i}.ipynb`)) i++;
    const p = `${PROJ}/Untitled-${i}.ipynb`; FS.write(sp, p, JSON.stringify(blank(), null, 1) + '\n'); NEWNB.add(sp.id + ':' + p); save(); BAS.openFile(sp, p);
  };

  /* ---------- rendering ---------- */
  const U = BAS.nbUi = BAS.nbUi || {}; // per tab: sel, edit (markdown in edit mode), running
  const ui = tb => (U[tb.id] = U[tb.id] || { sel: 0, edit: {}, running: {}, vars: false });
  const ansi = s => esc(String(s)).replace(/\x1b\[[0-9;]*m/g, '');
  function outHtml(o) {
    if (o.output_type === 'stream') return `<pre class="bx-o ${o.name === 'stderr' ? 'err' : ''}">${ansi(o.text)}</pre>`;
    if (o.output_type === 'error') return `<pre class="bx-o bx-oerr"><b>${esc(o.ename)}</b>${o.evalue ? ': ' + ansi(o.evalue) : ''}\n${(o.traceback || []).slice(0, -1).map(ansi).join('\n')}</pre>`;
    const d = o.data || {};
    if (d['text/html']) return `<div class="bx-o bx-ohtml">${sanitize(d['text/html'])}</div>`;
    if (d['image/png']) return `<img class="bx-oimg" src="data:image/png;base64,${d['image/png']}">`;
    if (d['text/markdown']) return `<div class="bx-o bx-md">${md(d['text/markdown'])}</div>`;
    if (d['application/json']) return `<pre class="bx-o">${esc(JSON.stringify(JSON.parse(d['application/json']), null, 2))}</pre>`;
    return `<pre class="bx-o">${ansi(d['text/plain'] || '')}</pre>`;
  }
  // HTML from Python output (pandas tables): keep markup, drop scripts and handlers
  function sanitize(h) { const t = document.createElement('template'); t.innerHTML = h; t.content.querySelectorAll('script,iframe,object,embed,link,meta').forEach(x => x.remove()); t.content.querySelectorAll('*').forEach(el => [...el.attributes].forEach(a => { if (/^on/i.test(a.name) || /javascript:/i.test(a.value)) el.removeAttribute(a.name); })); return t.innerHTML; }
  // the notebook's kernel comes from its kernelspec: python3 (Pyodide) or deno (TypeScript, bas-js.js)
  const kOf = nb => (((nb || {}).metadata || {}).kernelspec || {}).name === 'deno' ? 'deno' : 'python3';
  const DENO_LABEL = 'Deno 2.5.6 (TypeScript)';
  const kernelLabel = nb => kOf(nb) === 'deno' ? DENO_LABEL : `Python ${PYVER} (Pyodide)`;
  BAS.nbView = (sp, tb) => {
    const nb = nbOf(sp, tb); const u = ui(tb);
    if (nb.err) return `<div class="bx-pad"><ui5-message-strip design="Negative" hide-close-button>Unable to open '${esc(tb.path.split('/').pop())}': ${esc(nb.err)}</ui5-message-strip><p><ui5-button data-cb="${cb(() => { tb.raw = true; save(); render(); })}">Open With Text Editor</ui5-button></p></div>`;
    const kOn = !!(sp.py && sp.py.kernel); const busy = Object.keys(u.running).length;
    const crumbs = tb.path.replace(PROJ + '/', '').split('/').map(esc).join(` ${I('slim-arrow-right')} `);
    const st = K.status === 'starting' ? `${I('process', 'bx-spin')} Connecting to kernel: ${kernelLabel(nb)}…` : busy ? `${I('process', 'bx-spin')} Running` : '';
    const cells = nb.cells.map((c, i) => cellHtml(sp, tb, c, i)).join('');
    return `<div class="bx-nbw"><div class="bx-crumb">${crumbs}</div>
      <div class="bx-nbbar"><a class="bx-nbb" data-nb="addcode">${I('add')} Code</a><a class="bx-nbb" data-nb="addmd">${I('add')} Markdown</a><span class="bx-sep"></span>
        <a class="bx-nbb" data-nb="runall">${I('media-play')} Run All</a><a class="bx-nbb" data-nb="restart">${I('refresh')} Restart</a><a class="bx-nbb" data-nb="clear">${I('clear-all')} Clear All Outputs</a><span class="bx-sep"></span>
        <a class="bx-nbb ${u.vars ? 'on' : ''}" data-nb="vars">${I('table-view')} Variables</a><span class="grow"></span><span class="bx-nbst">${st}</span>
        <a class="bx-nbk" data-nb="kernel" title="${kOn ? 'Change kernel' : 'Select a kernel to run the cells'}">${kOn ? `${I('syntax')} ${esc(kernelLabel(nb))}` : `${I('syntax')} Select Kernel`}</a></div>
      <div class="bx-nbc" id="bxNb">${cells}<div class="bx-ins last"><a data-ins="${nb.cells.length}" data-k="code">${I('add')} Code</a><a data-ins="${nb.cells.length}" data-k="markdown">${I('add')} Markdown</a></div></div>
      ${u.vars ? varsHtml(sp, tb) : ''}</div>`;
  };
  function cellHtml(sp, tb, c, i) {
    const u = ui(tb); const sel = u.sel === i; const src = srcOf(c);
    const rows = Math.max(1, src.split('\n').length);
    const tools = `<div class="bx-ctools">${c.cell_type === 'code' ? '' : ''}<a data-cell="up" data-i="${i}" title="Move Cell Up">${I('navigation-up-arrow')}</a><a data-cell="down" data-i="${i}" title="Move Cell Down">${I('navigation-down-arrow')}</a><a data-cell="type" data-i="${i}" title="${c.cell_type === 'code' ? 'Change Cell to Markdown' : 'Change Cell to Code'}">${c.cell_type === 'code' ? 'M↓' : '{ }'}</a><a data-cell="del" data-i="${i}" title="Delete Cell">${I('delete')}</a></div>`;
    const ins = `<div class="bx-ins"><a data-ins="${i}" data-k="code">${I('add')} Code</a><a data-ins="${i}" data-k="markdown">${I('add')} Markdown</a></div>`;
    if (c.cell_type === 'markdown') {
      const edit = u.edit[c.id] || !src.trim();
      return `${ins}<div class="bx-cell md ${sel ? 'sel' : ''}" data-i="${i}">${tools}<div class="bx-cg">${edit ? `<a data-cell="mdok" data-i="${i}" title="Stop Editing Cell">${I('accept')}</a>` : ''}</div>
        <div class="bx-cb">${edit ? `<textarea class="bx-ci" data-i="${i}" rows="${rows}" spellcheck="false" placeholder="Markdown">${esc(src)}</textarea><div class="bx-clang">Markdown</div>` : `<div class="bx-md" data-mdi="${i}">${md(src)}</div>`}</div></div>`;
    }
    const run = ui(tb).running[c.id];
    const ok = c.metadata && c.metadata.mybtp; const status = run ? '' : ok ? `<span class="bx-cst ${ok.ok ? 'ok' : 'no'}">${ok.ok ? I('accept') : I('decline')} ${(ok.ms / 1000).toFixed(1)}s</span>` : '';
    return `${ins}<div class="bx-cell code ${sel ? 'sel' : ''} ${run ? 'run' : ''}" data-i="${i}">${tools}
      <div class="bx-cg"><a class="bx-crun" data-cell="run" data-i="${i}" title="Execute Cell (Ctrl+Enter)">${run ? I('process', 'bx-spin') : I('media-play')}</a><span class="bx-cnum">[${run ? '*' : c.execution_count == null ? ' ' : c.execution_count}]</span>${status}</div>
      <div class="bx-cb"><textarea class="bx-ci mono" data-i="${i}" rows="${rows}" spellcheck="false" wrap="off">${esc(src)}</textarea><div class="bx-clang">${kOf(tb._nb) === 'deno' ? 'TypeScript' : 'Python'}</div>
      ${(c.outputs || []).length ? `<div class="bx-outs"><a class="bx-oclr" data-cell="clr" data-i="${i}" title="Clear Cell Outputs">${I('decline')}</a>${c.outputs.map(outHtml).join('')}</div>` : ''}</div></div>`;
  }
  function varsHtml(sp, tb) {
    const key = sp.id + ':' + tb.path; let rows = [];
    if (kOf(tb._nb) === 'deno') rows = BAS.jsKernel ? BAS.jsKernel.vars(key) : [];
    else if (K.py && K.ns[key]) { try { rows = JSON.parse(K.py.globals.get('_mybtp_vars')(K.ns[key])); } catch (e) { rows = []; } }
    return `<div class="bx-nbvars"><div class="bx-nbvh">JUPYTER: VARIABLES <a data-nb="vars">${I('decline')}</a></div><table><thead><tr><th>Name</th><th>Type</th><th>Size</th><th>Value</th></tr></thead><tbody>${rows.map(r => `<tr><td class="mono">${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="mono">${esc(r[3])}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No variables defined in the active kernel yet.</td></tr>'}</tbody></table></div>`;
  }

  /* ---------- actions ---------- */
  function setK(sp, k) {
    pyState(sp).kernel = pyState(sp).kernel || 'python3'; const tb = tbOf(sp); if (tb) NEWNB.delete(sp.id + ':' + tb.path);
    if (tb && tb._nb) { tb._nb.metadata = Object.assign({}, tb._nb.metadata, k === 'deno' ? { kernelspec: { display_name: 'Deno', language: 'typescript', name: 'deno' }, language_info: { name: 'typescript', version: '5.9.2', file_extension: '.ts', mimetype: 'text/x.typescript', codemirror_mode: 'typescript' } } : { kernelspec: { display_name: 'Python 3 (ipykernel)', language: 'python', name: 'python3' }, language_info: { name: 'python', version: PYVER } }); persist(sp, tb); }
    save(); render();
  }
  // a Deno cell: TypeScript through bas-js.js; console output becomes stream outputs
  async function runJsCell(sp, path, cell) {
    const outs = []; const put = (name, s, part) => { const text = part ? s : s + '\n'; const l = outs[outs.length - 1]; if (l && l.output_type === 'stream' && l.name === name) l.text += text; else outs.push({ output_type: 'stream', name, text }); };
    const src = Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || ''); const t0 = performance.now();
    let r; try { r = await BAS.jsKernel.run(sp, path, src, put); } catch (e) { r = { n: null, error: { ename: 'KernelError', evalue: e.message, traceback: [e.message] } }; }
    cell._ms = Math.round(performance.now() - t0);
    if (r.error) outs.push({ output_type: 'error', ename: r.error.ename, evalue: r.error.evalue, traceback: r.error.traceback });
    if (window.PR) PR.emit('js-run', { nb: path, how: 'deno', code: src.slice(0, 3000), ok: !r.error, ename: r.error ? r.error.ename : '', evalue: r.error ? String(r.error.evalue).slice(0, 300) : '', out: outs.map(o => o.text || '').join('\n').slice(0, 1500) });
    return { outs, count: r.n, ok: !r.error };
  }
  function pickKernel(sp, el, then) {
    const items = [{ label: 'Python Environments…', icon: 'syntax', disabled: true },
      { label: `★ Python ${PYVER} (Pyodide)   /usr/bin/python3`, icon: 'accept', fn: () => { setK(sp, 'python3'); if (then) then(); } },
      { label: 'Jupyter Kernel…', icon: 'syntax', disabled: true },
      { label: `${DENO_LABEL}   ~/.deno/bin/deno`, icon: 'source-code', fn: () => { setK(sp, 'deno'); if (then) then(); } },
      { label: 'Existing Jupyter Server…', icon: 'connected', fn: () => infoDlg('Existing Jupyter Server', '<p>Remote Jupyter servers cannot be reached from this practice dev space. Use the Python environment of the dev space.</p>', 'sm') }];
    showMenu(el || document.querySelector('.bx-nbk'), items);
  }
  async function run(sp, tb, i, opt = {}) {
    const nb = tb._nb; const c = nb.cells[i]; if (!c || c.cell_type !== 'code') return;
    if (!(sp.py && sp.py.kernel) || NEWNB.has(sp.id + ':' + tb.path)) { pickKernel(sp, null, () => run(sp, tb, i, opt)); return; }
    const u = ui(tb); u.running[c.id] = true; c.outputs = []; render();
    const r = kOf(nb) === 'deno' && BAS.jsKernel ? await runJsCell(sp, tb.path, c) : await runCell(sp, tb.path, c);
    delete u.running[c.id]; c.outputs = r.outs; c.execution_count = r.count;
    c.metadata = Object.assign({}, c.metadata, { mybtp: { ok: r.ok, ms: c._ms || 0 } }); delete c._ms;
    persist(sp, tb); render();
    return r.ok;
  }
  async function runAll(sp, tb, from = 0) {
    if (!(sp.py && sp.py.kernel)) { pickKernel(sp, null, () => runAll(sp, tb, from)); return; }
    for (let i = from; i < tb._nb.cells.length; i++) { if (tb._nb.cells[i].cell_type !== 'code') continue; const ok = await run(sp, tb, i); if (ok === false) break; }
  }
  function restart(sp, tb) { const key = sp.id + ':' + tb.path; if (BAS.jsKernel) BAS.jsKernel.reset(key); delete K.ns[key]; K.counts[key] = 0; if (K.py) { try { K.py.runPython("import sys\nfor _m in [m for m in list(sys.modules) if m.split('.')[0] in ('gen_ai_hub','ai_core_sdk','ai_api_client_sdk','langchain','langchain_core','langgraph','langchain_hana','langchain_community','hdbcli','hana_ml','requests','dotenv')]:\n    del sys.modules[_m]"); } catch (e) { /* ok */ } } toast('Kernel restarted'); render(); }
  BAS.nbRun = run; BAS.nbRunAll = runAll;
  const tbOf = sp => sp.ui.tabs.find(x => x.id === sp.ui.cur);
  BAS.nbWire = sp => {
    const box = document.getElementById('bxNb'); if (!box) return; const tb = tbOf(sp); if (!tb || !tb._nb) return; const nb = tb._nb; const u = ui(tb);
    const ins = (at, kind) => { nb.cells.splice(at, 0, kind === 'markdown' ? { cell_type: 'markdown', id: cid(), metadata: {}, source: [] } : { cell_type: 'code', execution_count: null, id: cid(), metadata: {}, outputs: [], source: [] }); u.sel = at; if (kind === 'markdown') u.edit[nb.cells[at].id] = true; persist(sp, tb); render(); setTimeout(() => { const ta = document.querySelector(`.bx-ci[data-i="${at}"]`); if (ta) ta.focus(); }, 30); };
    document.querySelectorAll('[data-nb]').forEach(a => a.addEventListener('click', () => {
      const k = a.dataset.nb;
      if (k === 'addcode') ins(u.sel + 1, 'code'); if (k === 'addmd') ins(u.sel + 1, 'markdown');
      if (k === 'runall') runAll(sp, tb); if (k === 'restart') restart(sp, tb);
      if (k === 'clear') { nb.cells.forEach(c => { if (c.cell_type === 'code') { c.outputs = []; c.execution_count = null; if (c.metadata) delete c.metadata.mybtp; } }); persist(sp, tb); render(); }
      if (k === 'vars') { u.vars = !u.vars; render(); }
      if (k === 'kernel') pickKernel(sp, a);
    }));
    box.querySelectorAll('[data-ins]').forEach(a => a.addEventListener('click', () => ins(+a.dataset.ins, a.dataset.k)));
    box.querySelectorAll('[data-cell]').forEach(a => a.addEventListener('click', e => {
      e.stopPropagation(); const i = +a.dataset.i; const c = nb.cells[i]; const k = a.dataset.cell;
      if (k === 'run') run(sp, tb, i);
      if (k === 'del') { nb.cells.splice(i, 1); if (!nb.cells.length) nb.cells.push(blank().cells[0]); u.sel = Math.min(i, nb.cells.length - 1); persist(sp, tb); render(); }
      if (k === 'up' && i > 0) { nb.cells.splice(i - 1, 0, nb.cells.splice(i, 1)[0]); u.sel = i - 1; persist(sp, tb); render(); }
      if (k === 'down' && i < nb.cells.length - 1) { nb.cells.splice(i + 1, 0, nb.cells.splice(i, 1)[0]); u.sel = i + 1; persist(sp, tb); render(); }
      if (k === 'type') { if (c.cell_type === 'code') { c.cell_type = 'markdown'; delete c.outputs; delete c.execution_count; } else { c.cell_type = 'code'; c.outputs = []; c.execution_count = null; } persist(sp, tb); render(); }
      if (k === 'mdok') { delete u.edit[c.id]; persist(sp, tb); render(); }
      if (k === 'clr') { c.outputs = []; persist(sp, tb); render(); }
    }));
    box.querySelectorAll('.bx-cell').forEach(el => el.addEventListener('mousedown', () => { const i = +el.dataset.i; if (u.sel !== i) { u.sel = i; box.querySelectorAll('.bx-cell').forEach(x => x.classList.toggle('sel', +x.dataset.i === i)); } }));
    box.querySelectorAll('[data-mdi]').forEach(el => el.addEventListener('dblclick', () => { u.edit[nb.cells[+el.dataset.mdi].id] = true; render(); }));
    box.querySelectorAll('.bx-ci').forEach(ta => {
      const i = +ta.dataset.i; const c = nb.cells[i];
      ta.addEventListener('input', () => { c.source = splitSrc(ta.value); ta.rows = Math.max(1, ta.value.split('\n').length); clearTimeout(ta._t); ta._t = setTimeout(() => persist(sp, tb), 400); });
      ta.addEventListener('blur', () => persist(sp, tb));
      ta.addEventListener('keydown', e => {
        if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = s + 4; ta.dispatchEvent(new Event('input')); }
        if (e.key === 'Enter' && (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey)) {
          e.preventDefault(); c.source = splitSrc(ta.value); persist(sp, tb);
          if (c.cell_type === 'markdown') { delete u.edit[c.id]; }
          const next = () => { if (e.shiftKey || e.altKey) { if (i === nb.cells.length - 1 || e.altKey) ins(i + 1, 'code'); else { u.sel = i + 1; render(); setTimeout(() => document.querySelector(`.bx-ci[data-i="${i + 1}"]`)?.focus(), 30); } } };
          if (c.cell_type === 'code') { run(sp, tb, i).then(next); } else { render(); next(); }
        }
        if (e.key === 'Escape' && c.cell_type === 'markdown') { delete u.edit[c.id]; persist(sp, tb); render(); }
      });
    });
  };
})();
