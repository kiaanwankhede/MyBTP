/* Your own LLM on SAP AI Core (tutorials ai-core-custom-llm and ai-core-custom-slm):
   - the docker CLI in the BAS terminal: login, build (reads the Dockerfile), push to MyBTP's practice Docker Hub, images, tag;
   - an Ollama server inside a deployment of the serving template "ollama" (scenario ollama): the nginx routes of SAP's
     Dockerfile, /v1/api/* -> Ollama's /api/* (pull, tags, show, generate, chat, delete, ps, version) and /v1/chat/completions.
   Pulled models live on the deployment (d.ollama) and are gone when it stops, as in the real pod. */
'use strict';
(function () {
  const OL = window.OLLAMA = {};
  const D = () => { S.docker = S.docker || { login: null, images: {}, hub: {} }; return S.docker; };
  OL.docker = D;
  const sha = s => { let h = 0x811c9dc5, out = ''; for (let k = 0; k < 8; k++) { for (const ch of String(s) + k) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } out += h.toString(16).padStart(8, '0'); } return out; };
  const normRef = r => { let x = String(r || '').trim(); if (!x) return ''; if (!/:[\w.-]+$/.test(x.split('/').pop())) x += ':latest'; const parts = x.split('/'); if (parts.length === 1) x = 'docker.io/library/' + x; else if (!/[.:]/.test(parts[0]) && parts[0] !== 'localhost') x = 'docker.io/' + x; return x; };
  OL.normRef = normRef;

  /* ---------- the models Ollama can pull (sizes from ollama.com/library) ---------- */
  const LIB = {
    'gemma:2b': { size: 1678456656, family: 'gemma', params: '3B', quant: 'Q4_0', ctx: 8192 },
    'gemma:7b': { size: 5011853225, family: 'gemma', params: '9B', quant: 'Q4_0', ctx: 8192 },
    'gemma2:2b': { size: 1629518495, family: 'gemma2', params: '2.6B', quant: 'Q4_0', ctx: 8192 },
    'gemma3:1b': { size: 815319791, family: 'gemma3', params: '1000M', quant: 'Q4_K_M', ctx: 32768 },
    'llava-phi3:latest': { size: 2926872944, family: 'llama', families: ['llama', 'clip'], params: '4B', quant: 'Q4_K_M', ctx: 4096, vision: true },
    'llava:latest': { size: 4733363377, family: 'llama', families: ['llama', 'clip'], params: '7B', quant: 'Q4_0', ctx: 4096, vision: true },
    'phi3:latest': { size: 2176178913, family: 'phi3', params: '3.8B', quant: 'Q4_0', ctx: 131072 },
    'nemotron-mini:latest': { size: 2682149059, family: 'nemotron', params: '4.2B', quant: 'Q4_K_M', ctx: 4096 },
    'llama3.2:latest': { size: 2019393189, family: 'llama', params: '3.2B', quant: 'Q4_K_M', ctx: 131072 },
    'llama3.2:1b': { size: 1321098329, family: 'llama', params: '1.2B', quant: 'Q8_0', ctx: 131072 },
    'mistral:latest': { size: 4113301824, family: 'llama', params: '7.2B', quant: 'Q4_K_M', ctx: 32768 },
    'qwen2.5:0.5b': { size: 397821319, family: 'qwen2', params: '494.03M', quant: 'Q4_K_M', ctx: 32768 },
    'tinyllama:latest': { size: 637700138, family: 'llama', params: '1B', quant: 'Q4_0', ctx: 2048 },
  };
  const tagOf = n => { const s = String(n || '').trim(); return s.includes(':') ? s : s + ':latest'; };
  OL.LIB = LIB;

  /* ---------- answers ---------- */
  const SKY = { morning: 'At sunrise the sky is pale blue near the top and orange, pink or golden near the horizon.', midday: 'Around noon the sky is a clear, bright blue.', afternoon: 'In the afternoon it stays blue but turns a little paler and warmer.', evening: 'At sunset it shows orange, red, pink and purple near the horizon.', night: 'At night it is dark blue to black, with stars and the moon.' };
  const FL = () => typeof FakeLLM !== 'undefined';
  const SPECIAL = [[/why\b.*\bsky\b.*\bblue/i, 'The sky looks blue because air molecules scatter short (blue) wavelengths of sunlight much more than long (red) ones; this is called Rayleigh scattering. At sunrise and sunset the light travels through more air, so most blue is scattered away and reds and oranges remain.'],
    [/\bsay hello\b/i, 'Hello from SAP AI Core! I am an open model running in Ollama inside your own deployment.']];
  function answer(model, prompt, opts = {}) {
    const p = String(prompt || ''); const sp = !opts.json && !(opts.images || []).length && SPECIAL.find(([re]) => re.test(p)); if (sp) return { text: sp[1] }; const imgs = opts.images || [];
    if (imgs.length && FL() && FakeLLM.media) {
      if (!(LIB[tagOf(model)] || {}).vision) return { text: '', err: `model "${model}" does not support images` };
      const t = FakeLLM.media(imgs.map(b => ({ kind: 'image', b64: String(b).replace(/^data:[^,]*,/, '') })), p, 'gpt-5.4'); if (t) return { text: t };
    }
    if (opts.json) {
      if (/sky/i.test(p) && /time|day/i.test(p)) return { text: JSON.stringify(SKY, null, 2) };
      const r = FL() ? FakeLLM.reply(p, { model }).text : 'OK';
      return { text: JSON.stringify({ answer: r.replace(/\*\*/g, '') }) };
    }
    if (/sky/i.test(p) && /time|day/i.test(p)) return { text: `The sky changes colour through the day:\n\n- **Sunrise:** ${SKY.morning}\n- **Midday:** ${SKY.midday}\n- **Afternoon:** ${SKY.afternoon}\n- **Sunset:** ${SKY.evening}\n- **Night:** ${SKY.night}` };
    return { text: FL() ? FakeLLM.reply(p, { model, system: opts.system, history: opts.history }).text : 'OK' };
  }
  const iso = () => new Date().toISOString().replace('Z', '000Z');
  const durs = txt => { const ec = Math.max(1, Math.round(txt.length / 4)); return { total_duration: 1800000000 + ec * 21000000, load_duration: 41000000, prompt_eval_count: 26, prompt_eval_duration: 98000000, eval_count: ec, eval_duration: ec * 20000000 }; };

  /* ---------- the routes of SAP's nginx config ---------- */
  OL.route = (d, method, sub, body) => {
    const st = d.ollama = d.ollama || { models: {} }; body = body && typeof body === 'object' ? body : {};
    const ndjson = list => [200, list.map(x => JSON.stringify(x)).join('\n') + '\n', { 'content-type': 'application/x-ndjson' }];
    const nf = m => [404, { error: `model "${m}" not found, try pulling it first` }];
    const has = m => st.models[tagOf(m)];
    if (sub === '/' || sub === '') return [404, '<html>\r\n<head><title>404 Not Found</title></head>\r\n<body>\r\n<center><h1>404 Not Found</h1></center>\r\n<hr><center>nginx/1.18.0 (Ubuntu)</center>\r\n</body>\r\n</html>\r\n', { 'content-type': 'text/html' }];
    if (/^\/api\//.test(sub)) return [404, '<html><head><title>404 Not Found</title></head><body><center><h1>404 Not Found</h1></center><hr><center>nginx/1.18.0 (Ubuntu)</center></body></html>', { 'content-type': 'text/html' }];
    const m = /^\/v1\/api\/(\w+)$/.exec(sub);
    if (m) {
      const op = m[1];
      if (op === 'version' && method === 'GET') return [200, { version: '0.13.1' }];
      if (op === 'tags' && method === 'GET') return [200, { models: Object.entries(st.models).map(([n, x]) => { const l = LIB[n] || {}; return { name: n, model: n, modified_at: x.at, size: l.size, digest: x.digest, details: { parent_model: '', format: 'gguf', family: l.family, families: l.families || [l.family], parameter_size: l.params, quantization_level: l.quant } }; }) }];
      if (op === 'ps' && method === 'GET') return [200, { models: Object.entries(st.models).filter(([, x]) => x.loaded).map(([n, x]) => ({ name: n, model: n, size: (LIB[n] || {}).size, digest: x.digest, expires_at: new Date(Date.now() + 3e5).toISOString() })) }];
      if (method !== 'POST' && method !== 'DELETE') return [405, '405 method not allowed', { 'content-type': 'text/plain' }];
      const name = body.model || body.name;
      if (op === 'pull') {
        if (!name) return [400, { error: 'model is required' }];
        const t = tagOf(name); const l = LIB[t]; if (window.PR) PR.emit('ollama', { via: (window.AIC && AIC._via) || 'api', op: 'pull', model: t, ok: !!l, dep: d.id });
        if (!l) return [500, { error: 'pull model manifest: file does not exist' }];
        const dig = 'sha256:' + sha(t); st.models[t] = { at: iso(), digest: sha(t + 'x') + sha(t).slice(0, 0) }; save();
        if (body.stream === false) return [200, { status: 'success' }];
        const big = 'sha256:' + sha(t + 'w'); return ndjson([{ status: 'pulling manifest' }, { status: `pulling ${big.slice(7, 19)}`, digest: big, total: l.size, completed: l.size }, { status: `pulling ${sha(t + 'l').slice(0, 12)}`, digest: 'sha256:' + sha(t + 'l'), total: 8433, completed: 8433 }, { status: `pulling ${sha(t + 'p').slice(0, 12)}`, digest: 'sha256:' + sha(t + 'p'), total: 485, completed: 485 }, { status: 'verifying sha256 digest' }, { status: 'writing manifest' }, { status: 'success' }].map((x, i) => i === 1 ? Object.assign(x, { digest: dig }) : x));
      }
      if (op === 'delete') { if (!name) return [400, { error: 'model is required' }]; if (!has(name)) return nf(name); delete st.models[tagOf(name)]; save(); return [200, '', { 'content-type': 'text/plain' }]; }
      if (op === 'show') { if (!has(name)) return nf(name); const l = LIB[tagOf(name)]; return [200, { license: '', modelfile: `FROM ${tagOf(name)}`, parameters: 'stop "<end_of_turn>"', template: '{{ .Prompt }}', details: { format: 'gguf', family: l.family, parameter_size: l.params, quantization_level: l.quant }, model_info: { 'general.architecture': l.family, 'general.context_length': l.ctx }, capabilities: l.vision ? ['completion', 'vision'] : ['completion'] }]; }
      if (op === 'generate' || op === 'chat') {
        if (!name) return [400, { error: 'model is required' }];
        if (!has(name)) { if (window.PR) PR.emit('ollama', { via: (window.AIC && AIC._via) || 'api', op, model: tagOf(name), ok: false, dep: d.id }); return nf(name); }
        st.models[tagOf(name)].loaded = true;
        const json = body.format === 'json' || (body.format && typeof body.format === 'object');
        let prompt = body.prompt || ''; let images = body.images || []; let system = body.system; let history = [];
        if (op === 'chat') { const ms = body.messages || []; const last = [...ms].reverse().find(x => x.role === 'user') || {}; prompt = last.content || ''; images = last.images || []; system = (ms.find(x => x.role === 'system') || {}).content; history = ms.filter(x => x !== last && x.role !== 'system').map(x => ({ role: x.role, content: x.content })); }
        const r = answer(tagOf(name), prompt, { json, images, system, history }); if (r.err) return [500, { error: r.err }];
        if (window.PR) PR.emit('ollama', { via: (window.AIC && AIC._via) || 'api', op, model: tagOf(name), ok: true, json, images: images.length, dep: d.id, q: String(prompt).slice(0, 200) });
        const base = { model: tagOf(name), created_at: iso() };
        if (body.stream !== false) { const words = r.text.split(/(?<=\s)/); const chunk = op === 'chat' ? w => Object.assign({}, base, { message: { role: 'assistant', content: w }, done: false }) : w => Object.assign({}, base, { response: w, done: false });
          return ndjson([...words.map(chunk), Object.assign({}, base, op === 'chat' ? { message: { role: 'assistant', content: '' } } : { response: '' }, { done: true, done_reason: 'stop' }, durs(r.text))]); }
        return [200, Object.assign(base, op === 'chat' ? { message: { role: 'assistant', content: r.text } } : { response: r.text }, { done: true, done_reason: 'stop' }, op === 'generate' ? { context: [] } : {}, durs(r.text))];
      }
      return [404, '404 page not found', { 'content-type': 'text/plain' }];
    }
    if (sub === '/v1/chat/completions' && method === 'POST') {
      const name = body.model; if (!name) return [400, { error: { message: 'model is required', type: 'invalid_request_error' } }];
      if (!has(name)) return [404, { error: { message: `model "${name}" not found, try pulling it first`, type: 'api_error' } }];
      const ms = body.messages || []; const last = [...ms].reverse().find(x => x.role === 'user') || {};
      const txt = Array.isArray(last.content) ? last.content.filter(x => x.type === 'text').map(x => x.text).join(' ') : String(last.content || '');
      const imgs = Array.isArray(last.content) ? last.content.filter(x => x.type === 'image_url').map(x => String((x.image_url || {}).url || '')).filter(u => /^data:/.test(u)) : [];
      const r = answer(tagOf(name), txt, { images: imgs, json: (body.response_format || {}).type === 'json_object' }); if (r.err) return [500, { error: { message: r.err, type: 'api_error' } }];
      if (window.PR) PR.emit('ollama', { via: (window.AIC && AIC._via) || 'api', op: 'openai', model: tagOf(name), ok: true, dep: d.id, q: txt.slice(0, 200) });
      const pt = Math.round(JSON.stringify(ms).length / 4), ct = Math.max(1, Math.round(r.text.length / 4));
      return [200, { id: 'chatcmpl-' + Math.floor(Math.random() * 999), object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: tagOf(name), system_fingerprint: 'fp_ollama', choices: [{ index: 0, message: { role: 'assistant', content: r.text }, finish_reason: 'stop' }], usage: { prompt_tokens: pt, completion_tokens: ct, total_tokens: pt + ct } }];
    }
    return [404, '<html><head><title>404 Not Found</title></head><body><center><h1>404 Not Found</h1></center><hr><center>nginx/1.18.0 (Ubuntu)</center></body></html>', { 'content-type': 'text/html' }];
  };

  /* ---------- does a deployment of this template start? (image pushed, pull secret with the right user) ---------- */
  OL.depCheck = (x, c) => {
    if (!x.image) return null;
    const a = (S.ai || {}); const sec = (a.dockerSecrets || []).find(s => s.name === x.pullSecret);
    const img = x.image; const pod = `${c.name || 'ollama'}-${sha(c.id).slice(0, 5)}-predictor-00001-deployment`;
    // no imagePullSecrets in the template: only public images can be pulled (official images such as docker.io/python:latest)
    if (!x.pullSecret) return /^(docker\.io\/)?(library\/)?[a-z0-9._-]+(:[\w.-]+)?$/.test(img) || D().hub[normRef(img)] ? null
      : { code: '05010002', msg: `(500) Pod ${pod}: ErrImagePull: pull access denied for ${img.replace(/^docker\.io\//, '').replace(/:.*$/, '')}, repository does not exist or may require 'docker login'. Add imagePullSecrets to the template.` };
    if (!sec) return { code: '05010002', msg: `(500) Pod ${pod}: Warning FailedToRetrieveImagePullSecret: Unable to retrieve image pull secret "${x.pullSecret}" (it is not in SAP AI Core). ImagePullBackOff: pull access denied for ${img.replace(/^docker\.io\//, '').replace(/:.*$/, '')}.` };
    const auth = (sec.auths || []).find(z => /(^|\/\/|\.)docker\.(io|com)/.test(z.reg) || /index\.docker\.io|registry-1\.docker\.io/.test(z.reg));
    if (!auth || !auth.user) return { code: '05010002', msg: `(500) Pod ${pod}: ErrImagePull: the image pull secret "${x.pullSecret}" has no credentials for docker.io (YOUR_DOCKER_REGISTRY_URL must be https://index.docker.io or docker.io).` };
    const ref = img.replace('<YOUR_DOCKER_USER>', auth.user); const hub = D().hub[normRef(ref)];
    if (!hub) return { code: '05010002', msg: `(500) Pod ${pod}: ErrImagePull: failed to pull and unpack image "${ref}": ${ref.split(':')[0].replace(/^docker\.io\//, 'docker.io/')}: not found. Push the image first (docker push ${ref}).` };
    if (x.needs === 'ollama' && !hub.ollama) return { code: '05010002', msg: `(500) Pod ${pod}: CrashLoopBackOff: container kserve-container exited: nginx or ollama is missing in image ${ref}. Check the Dockerfile.` };
    return null;
  };

  /* ---------- docker CLI in the BAS terminal ---------- */
  const DOCKERFILE_RE = /^\s*(FROM|RUN|ENV|EXPOSE|CMD|ENTRYPOINT|COPY|ADD|WORKDIR|ARG|USER|LABEL)\b/i;
  function steps(txt) { const lines = []; let cur = ''; String(txt).split('\n').forEach(l => { if (/^\s*#/.test(l) && !cur) return; cur += (cur ? '\n' : '') + l; if (!/\\\s*$/.test(l)) { if (cur.trim()) lines.push(cur); cur = ''; } }); if (cur.trim()) lines.push(cur); return lines.map(l => l.replace(/\\\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim()).filter(l => DOCKERFILE_RE.test(l)); }
  if (window.BAS) {
    BAS.extCmd = BAS.extCmd || {};
    BAS.extCmd.docker = (sp, t, a, io) => {
      const { out, errOut, fin } = io; const dk = D(); const FS = BAS.fs; const cmd = a[0];
      const fl = (...n) => { for (const k of n) { const i = a.indexOf(k); if (i >= 0) return a[i + 1]; const e = a.find(x => x.startsWith(k + '=')); if (e) return e.slice(k.length + 1); } return null; };
      if (!cmd || cmd === '--help') { out('Usage:  docker [OPTIONS] COMMAND\n\nCommon Commands:\n  build       Build an image from a Dockerfile\n  images      List images\n  login       Log in to a registry\n  logout      Log out from a registry\n  push        Upload an image to a registry\n  tag         Create a tag TARGET_IMAGE that refers to SOURCE_IMAGE\n  version     Show the Docker version information'); return fin(); }
      if (cmd === '--version' || cmd === '-v') { out('Docker version 28.5.1, build e180ab8'); return fin(); }
      if (cmd === 'version') { out('Client:\n Version:           28.5.1\n API version:       1.51\n OS/Arch:           linux/amd64\n\nServer: Docker Engine - Community\n Engine:\n  Version:          28.5.1\n  OS/Arch:          linux/amd64'); return fin(); }
      if (cmd === 'login') {
        const u = fl('-u', '--username'); const p = fl('-p', '--password');
        if (!u) { errOut('Error: Cannot perform an interactive login from a non TTY device. Use docker login -u <user> -p <access token> (or --password-stdin).'); return fin(false); }
        if (!p) { errOut('Error: Cannot perform an interactive login from a non TTY device'); return fin(false); }
        if (!/^[a-z0-9]{4,30}$/.test(u)) { errOut('Error response from daemon: Get "https://registry-1.docker.io/v2/": unauthorized: incorrect username or password'); return fin(false); }
        out('WARNING! Using --password via the CLI is insecure. Use --password-stdin.'); dk.login = { user: u, at: now(), pat: /^dckr_pat_/.test(p) }; save(); out('\nLogin Succeeded'); if (window.PR) PR.emit('docker', { op: 'login', user: u }); return fin(); }
      if (cmd === 'logout') { dk.login = null; save(); out('Removing login credentials for https://index.docker.io/v1/'); return fin(); }
      if (cmd === 'images' || (cmd === 'image' && a[1] === 'ls')) { const rows = Object.entries(dk.images).map(([r, x]) => { const [repo, tag] = [r.replace(/:[^:/]+$/, '').replace(/^docker\.io\/(library\/)?/, ''), r.split(':').pop()]; return [repo.padEnd(34), tag.padEnd(10), x.id.slice(0, 12).padEnd(15), 'About a minute ago'.padEnd(20), x.size].join(''); }); out(['REPOSITORY'.padEnd(34) + 'TAG'.padEnd(10) + 'IMAGE ID'.padEnd(15) + 'CREATED'.padEnd(20) + 'SIZE', ...rows].join('\n')); return fin(); }
      if (cmd === 'tag') { const src = normRef(a[1]); const dst = normRef(a[2]); if (!dk.images[src]) { errOut(`Error response from daemon: No such image: ${a[1]}`); return fin(false); } dk.images[dst] = Object.assign({}, dk.images[src]); save(); return fin(); }
      if (cmd === 'build') {
        const tg = fl('-t', '--tag'); const plat = fl('--platform'); const ctxArg = a.slice(1).filter((x, i, arr) => !x.startsWith('-') && !['-t', '--tag', '--platform', '-f', '--file'].includes(arr[i - 1])).pop();
        if (!ctxArg) { errOut('ERROR: docker: \'docker buildx build\' requires 1 argument\n\nUsage:  docker buildx build [OPTIONS] PATH | URL | -'); return fin(false); }
        const dir = FS.resolve(t.cwd, ctxArg); const df = FS.resolve(dir, fl('-f', '--file') || 'Dockerfile');
        if (!FS.isFile(sp, df)) { errOut(`[+] Building 0.1s (1/1) FINISHED\n => [internal] load build definition from Dockerfile                    0.0s\n => => transferring dockerfile: 2B                                       0.0s\nERROR: failed to build: failed to solve: failed to read dockerfile: open Dockerfile: no such file or directory`); return fin(false); }
        const txt = sp.fs[df]; const st = steps(txt); const from = (/^\s*FROM\s+(\S+)/im.exec(txt.replace(/\$\{BASE_IMAGE\}/g, (/ARG\s+BASE_IMAGE=(\S+)/.exec(txt) || [])[1] || 'ubuntu:22.04')) || [])[1];
        if (!from) { errOut('ERROR: failed to build: failed to solve: dockerfile parse error: no FROM instruction'); return fin(false); }
        const run = st.filter(s => /^(RUN|COPY|ADD|WORKDIR)\b/i.test(s)); const n = run.length + 1; const ref = tg ? normRef(tg) : null;
        const ollama = /ollama\.com\/install\.sh/.test(txt) && /ollama serve/.test(txt) && /listen 8080/.test(txt) && /proxy_pass http:\/\/localhost:11434\/api\//.test(txt);
        t.busy = { name: 'docker' }; const tsec = (k) => (k * 1.7 + 0.4).toFixed(1) + 's';
        const lines = [`[+] Building 92.4s (${n + 4}/${n + 4}) FINISHED                                    docker:default`, ' => [internal] load build definition from Dockerfile                      0.0s', ` => => transferring dockerfile: ${txt.length}B                                      0.0s`,
          ` => [internal] load metadata for docker.io/library/${from.replace(/^docker\.io\/library\//, '')}${plat ? ` (${plat})` : ''}       1.2s`, ' => [internal] load .dockerignore                                         0.0s', ` => [1/${n}] FROM docker.io/library/${from}@sha256:${sha(from).slice(0, 64)}  3.1s`,
          ...run.map((s, i) => ` => [${i + 2}/${n}] ${s.slice(0, 90)}${s.length > 90 ? '...' : ''}  ${tsec(i * 9 + 7)}`), ' => exporting to image                                                     4.8s', ' => => exporting layers                                                    4.6s', ` => => writing image sha256:${sha(txt).slice(0, 64)}  0.0s`, ...(ref ? [` => => naming to ${ref}  0.0s`] : [])];
        T().stream(sp, t, lines, () => { if (ref) { dk.images[ref] = { id: sha(txt), size: ollama ? '3.6GB' : '118MB', ollama, from, at: now() }; save(); } if (window.PR) PR.emit('docker', { op: 'build', ref, ollama }); io.fin(); }, 120);
        return;
      }
      if (cmd === 'push') {
        const ref = normRef(a[1]); if (!a[1]) { errOut('"docker push" requires exactly 1 argument.'); return fin(false); }
        const img = dk.images[ref]; if (!img) { errOut(`An image does not exist locally with the tag: ${a[1]}`); return fin(false); }
        const user = (/^docker\.io\/([^/]+)\//.exec(ref) || [])[1];
        out(`The push refers to repository [${ref.replace(/:[^:/]+$/, '')}]`);
        if (!dk.login || user === 'library' || user !== dk.login.user) { errOut(`denied: requested access to the resource is denied${!dk.login ? ' (run docker login first)' : ''}`); return fin(false); }
        t.busy = { name: 'docker' }; const L = ['5f70bf18a086', '8b1c3e5d7a90', 'c4d2e6f1b3a7', '9e0f1a2b3c4d', '1d2e3f4a5b6c'].map(id => `${id}: Pushed`);
        T().stream(sp, t, ['ffd2a3b6c7e8: Preparing', ...L, `${ref.split(':').pop()}: digest: sha256:${sha(ref + img.id).slice(0, 64)} size: 1789`], () => { dk.hub[ref] = Object.assign({}, img, { pushed: now() }); save(); if (window.PR) PR.emit('docker', { op: 'push', ref, ollama: img.ollama }); io.fin(); }, 140);
        return;
      }
      errOut(`docker: unknown command: docker ${cmd}\n\nRun 'docker --help' for more information`); return fin(false);
    };
  }
  const T = () => BAS.term;
})();
