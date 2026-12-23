/* GitHub (practice): the Git repositories behind https://github.com/<owner>/<repository> addresses in MyBTP. Nothing goes to
   the real GitHub: git push from a dev space (bas-git.js) and the pages of ghub-ui.js write here, and SAP AI Core, the AI
   Skills Library and SAP Continuous Integration and Delivery read here. A push calls the webhooks of the repository, signed
   like GitHub signs them (X-Hub-Signature-256). S.gh[<owner>/<repository>] = { url, owner, repo, branch (default), files, head,
   msg, at, priv, desc, created, commits, blobs, br { branch: { commits } }, hooks, tags [{ name, sha, msg, at }] }; S.ghAcc =
   { login, tokens }. Repositories of GitLab, Bitbucket and GitHub Enterprise, which Joule Studio can use, stand here too, with
   their host in the key. Workflows, their runs and secrets are in ghub-act.js.
   Sources: docs.github.com (Webhook events and payloads, Validating webhook deliveries, Creating a personal access token). */
'use strict';
(function () {
  const GH = window.GH = {};
  const all = () => (S.gh = S.gh || {});
  GH.key = url => String(url || '').trim().replace(/^https:\/\/(?:[^@/]*@)?(?:github\.com\/)?/i, '').replace(/\.git$/, '').replace(/\/+$/, '').toLowerCase();
  GH.hostOf = r => (/^https:\/\/([^/]+)\//.exec(r.url || '') || [])[1] || 'github.com';
  // what the pages call the provider of a repository, and what its pipelines are called
  GH.HOSTS = { 'github.com': ['GitHub', 'Actions'], 'gitlab.com': ['GitLab', 'Pipelines'], 'bitbucket.org': ['Bitbucket', 'Pipelines'] };
  GH.provider = r => GH.HOSTS[GH.hostOf(r)] || ['GitHub Enterprise', 'Actions'];
  GH.cloneUrl = r => `https://${GH.hostOf(r)}/${r.owner}/${r.repo}.git`;
  // the account of the practice pages; repositories may belong to any owner name used in a push
  GH.acc = () => { const a = S.ghAcc = S.ghAcc || { login: '', tokens: [] }; if (!a.login) { const r = Object.values(all()).sort((x, y) => String(y.at).localeCompare(String(x.at)))[0]; return { login: r ? r.owner : 'practice-learner', tokens: a.tokens }; } return a; };
  const me = () => ({ by: S.me.name || 'Learner', mail: S.me.email });

  /* ---------- repositories and branches ---------- */
  // records of pushes made before MyBTP kept commits get their history here
  function norm(r) {
    if (!r.commits) { r.commits = r.head ? [Object.assign({ id: r.head, msg: r.msg || '', at: r.at, n: Object.keys(r.files || {}).length, tree: GIT.treeOf(r, r.files || {}), p: [] }, me())] : []; }
    r.br = r.br || {}; r.hooks = r.hooks || []; r.tags = r.tags || []; r.blobs = r.blobs || {}; if (r.priv === undefined) r.priv = true; r.created = r.created || r.at; if (!r.owner && r.url) { const k = GH.key(r.url).split('/').slice(-2); r.owner = k[0]; r.repo = k[1]; } return r;
  }
  GH.repo = url => { const r = all()[GH.key(url)]; return r ? norm(r) : null; };
  GH.list = () => Object.values(all()).map(norm).sort((a, b) => String(b.at || b.created).localeCompare(String(a.at || a.created)));
  GH.branches = r => (r.commits.length ? [r.branch] : []).concat(Object.keys(r.br).sort());
  GH.branch = (r, n) => { const def = n === r.branch; const commits = def ? r.commits : r.br[n] && r.br[n].commits; if (!commits || !commits.length) return null; return { name: n, def, commits, head: commits[0].id, msg: commits[0].msg, at: commits[0].at, files: def ? r.files : GIT.filesOf(r, commits[0]) || {} }; };
  const keepUsed = r => GIT.gc(r, [r.commits, ...Object.values(r.br).map(b => b.commits)]);
  function setBranch(r, n, commits, files) {
    if (n === r.branch || !GH.branches(r).length) { r.branch = n; r.commits = commits; r.files = Object.assign({}, files); r.head = commits[0].id; r.msg = commits[0].msg; } else r.br[n] = { commits };
    r.at = now(); keepUsed(r); save();
  }
  GH.dropBranch = (r, n) => { if (n === r.branch) return; const b = GH.branch(r, n); delete r.br[n]; keepUsed(r); save(); if (b) GH.fire(r, 'delete', { ref: n, ref_type: 'branch', pusher_type: 'user' }); };
  GH.setDefault = (r, n) => { const b = GH.branch(r, n); if (!b || n === r.branch) return; const files = b.files; r.br[r.branch] = { commits: r.commits }; delete r.br[n]; r.branch = n; r.commits = b.commits; r.files = Object.assign({}, files); r.head = b.head; r.msg = b.msg; save(); };
  GH.create = o => {
    const org = o.url ? String(o.url).trim().replace(/^https:\/\/[^/]+\//i, '').replace(/\.git$/, '').split('/') : [o.owner, o.repo]; const r = norm({ url: `https://${o.url ? GH.hostOf(o) : o.host || 'github.com'}/${org[0]}/${org[1]}.git`, owner: org[0], repo: org[1], branch: o.branch || 'main', files: {}, head: '', msg: '', at: now(), created: now(), priv: o.priv !== false, desc: o.desc || '', commits: [] });
    all()[GH.key(r.url)] = r; if (o.files && Object.keys(o.files).length) setBranch(r, r.branch, [Object.assign({ id: GIT.sha(), msg: 'Initial commit', at: now(), n: Object.keys(o.files).length, tree: GIT.treeOf(r, o.files), p: [] }, me())], o.files); save(); if (window.PR) PR.emit('gh-repo', { key: GH.key(r.url), priv: r.priv, via: o.via || 'web' }); return r;
  };
  // a tag points to one commit; a release of a solution has the tag v<version>
  GH.tag = (r, name, sha, msg) => { const t = { name, sha, msg: msg || '', at: now() }; r.tags = [t, ...r.tags.filter(x => x.name !== name)]; save(); GH.fire(r, 'create', { ref: name, ref_type: 'tag', master_branch: r.branch }); return t; };
  // the commit and the files behind a branch or a tag
  GH.at = (r, ref) => { const b = GH.branch(r, ref); if (b) return { ref, tag: false, sha: b.head, msg: b.msg, files: b.files }; const t = r.tags.find(x => x.name === ref); if (!t) return null; const c = [r.commits, ...Object.values(r.br).map(x => x.commits)].flat().find(x => x.id === t.sha); return { ref, tag: true, sha: t.sha, msg: t.msg || (c || {}).msg || '', files: (c && GIT.filesOf(r, c)) || null }; };
  GH.remove = r => { delete all()[GH.key(r.url)]; save(); };

  /* ---------- pushes and commits ---------- */
  // commits of a dev space arrive; o.from = the repository record that holds the file versions
  GH.receive = (r, n, commits, files, o = {}) => {
    const old = GH.branch(r, n); const have = new Set(old ? old.commits.map(c => c.id) : []); const nw = commits.filter(c => !have.has(c.id)); const forced = !!old && !commits.some(c => c.id === old.head);
    const list = commits.map(c => { const x = Object.assign({}, c); if (x.tree) Object.values(x.tree).forEach(h => { if (o.from && o.from.blobs && o.from.blobs[h] !== undefined) r.blobs[h] = o.from.blobs[h]; }); return x; }); if (!list[0].tree) list[0].tree = GIT.treeOf(r, files);
    setBranch(r, n, list, files); pushed(r, n, old ? old.head : '0'.repeat(40), list, nw.map(c => c.id), { forced, created: !old }); return { created: !old, forced, n: nw.length };
  };
  // a commit made on the pages: changes = { file: text | null }
  GH.commitWeb = (r, n, changes, msg, o = {}) => {
    const b = GH.branch(r, n) || (o.base && GH.branch(r, o.base)); const files = Object.assign({}, b ? b.files : {}); Object.entries(changes).forEach(([f, v]) => { if (v === null) delete files[f]; else files[f] = v; });
    const c = Object.assign({ id: GIT.sha(), msg, at: now(), n: Object.keys(changes).length, tree: GIT.treeOf(r, files), p: b ? [b.head] : [], web: true }, me()); const isNew = !GH.branch(r, n); setBranch(r, n, [c, ...(b ? b.commits.map(x => Object.assign({}, x)) : [])], files);
    pushed(r, n, isNew ? '0'.repeat(40) : b.head, GH.branch(r, n).commits, [c.id], { created: isNew }); if (window.PR) PR.emit('gh-commit', { key: GH.key(r.url), branch: n, id: c.id, msg, files: Object.keys(changes) }); return c;
  };
  // the files a commit changed: [{ f, k, a, b }], or null when their versions are not kept any more
  GH.commitChanges = (r, commits, c) => { const f = GIT.filesOf(r, c); if (!f) return null; const pid = c.p ? c.p[0] : (commits[commits.indexOf(c) + 1] || {}).id; const p = pid && commits.find(x => x.id === pid); const from = p ? GIT.filesOf(r, p) : {}; if (!from) return null; return GIT.changes(from, f).map(x => Object.assign({ a: from[x.f], b: f[x.f] }, x)); };
  const SECRET = /"clientsecret"\s*:\s*"[^"]{8,}"|\bAICORE_CLIENT_SECRET\s*=\s*["']?(?!Enter)[^\s"']{8,}|clientsecret\\?"\s*:\s*\\?"[^"\\]{8,}|aws_secret_access_key\s*=\s*\S{12,}/i;
  GH.secrets = files => Object.keys(files).filter(f => !/^node_modules\//.test(f) && typeof files[f] === 'string' && SECRET.test(files[f]));

  /* ---------- access ---------- */
  const DAY = 864e5;
  GH.newToken = (note, days, scopes) => { const v = 'ghpractice_' + Array.from({ length: 30 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.random() * 32 | 0]).join(''); const a = S.ghAcc = S.ghAcc || { login: '', tokens: [] }; if (!a.login) a.login = GH.acc().login; const t = { id: uid('tk'), note, scopes, hash: GIT.hash(v), end: v.slice(-4), created: now(), exp: days ? new Date(Date.now() + days * DAY).toISOString() : '', used: '' }; a.tokens.push(t); save(); if (window.PR) PR.emit('gh-token', { id: t.id, scopes }); return v; };
  const tokenOf = v => { const h = GIT.hash(String(v || '')); return GH.acc().tokens.find(t => t.hash === h); };
  // may somebody with these credentials read the repository? '' = yes, else the reason
  GH.readError = (r, user, pw) => {
    if (!r) return 'not-found'; if (!r.priv) return ''; if (!pw) return 'auth'; const t = tokenOf(pw); if (!t) return 'auth'; if (t.exp && Date.parse(t.exp) < Date.now()) return 'expired'; if (!t.scopes.includes('repo')) return 'scope'; t.used = now(); return '';
  };

  /* ---------- webhooks ---------- */
  // SHA-256 and HMAC, to sign deliveries the way GitHub does
  const K = [], H0 = []; (() => { const prime = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; }; const frac = x => (x - Math.floor(x)) * 4294967296 | 0; for (let n = 2; K.length < 64; n++) if (prime(n)) { if (H0.length < 8) H0.push(frac(Math.sqrt(n))); K.push(frac(Math.cbrt(n))); } })();
  const bytes = s => typeof s === 'string' ? Array.from(new TextEncoder().encode(s)) : Array.from(s);
  function sha256(m) {
    const b = bytes(m); const l = b.length * 8; b.push(128); while (b.length % 64 !== 56) b.push(0); for (let i = 7; i >= 0; i--) b.push(Math.floor(l / 2 ** (i * 8)) & 255); const h = H0.slice(); const w = []; const rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < b.length; o += 64) {
      for (let i = 0; i < 64; i++) w[i] = i < 16 ? (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3] : (w[i - 16] + (rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
      let [A, B, C, D, E, F, G, H] = h; for (let i = 0; i < 64; i++) { const t1 = (H + (rr(E, 6) ^ rr(E, 11) ^ rr(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0; const t2 = ((rr(A, 2) ^ rr(A, 13) ^ rr(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0; H = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0; }
      [A, B, C, D, E, F, G, H].forEach((x, i) => { h[i] = (h[i] + x) | 0; });
    }
    return h.flatMap(x => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]);
  }
  GH.hmac = (key, msg) => { let k = bytes(key); if (k.length > 64) k = sha256(k); while (k.length < 64) k.push(0); return sha256(k.map(x => x ^ 92).concat(sha256(k.map(x => x ^ 54).concat(bytes(msg))))).map(x => x.toString(16).padStart(2, '0')).join(''); };
  // services that answer webhook calls: (url, { event, headers, body }) => { status, text } or null when the address is not theirs
  GH.receivers = [];
  GH.EVENTS = ['Branch or tag creation', 'Branch or tag deletion', 'Pushes', 'Releases', 'Issues', 'Issue comments', 'Pull requests', 'Pull request reviews', 'Repositories', 'Visibility changes'];
  const EV = { push: 'Pushes', create: 'Branch or tag creation', delete: 'Branch or tag deletion', repository: 'Repositories', public: 'Visibility changes' };
  const wants = (h, ev) => ev === 'ping' || h.ev === 'all' || (h.ev === 'push' ? ev === 'push' : (h.evs || []).includes(EV[ev]));
  const repoInfo = r => { const base = GH.cloneUrl(r).replace(/\.git$/, ''); return { id: parseInt(GIT.hash(GH.key(r.url)).slice(0, 7), 16), name: r.repo, full_name: `${r.owner}/${r.repo}`, private: !!r.priv, html_url: base, clone_url: base + '.git', default_branch: r.branch }; };
  function deliver(r, h, ev, payload, redel) {
    const id = guid(); const body = JSON.stringify(payload); const headers = { 'Request URL': h.url, 'Request method': 'POST', Accept: '*/*', 'Content-Type': h.ct, 'User-Agent': 'GitHub-Hookshot/practice', 'X-GitHub-Delivery': id, 'X-GitHub-Event': ev, 'X-GitHub-Hook-ID': String(h.no), 'X-GitHub-Hook-Installation-Target-Type': 'repository' };
    if (h.secret) headers['X-Hub-Signature-256'] = 'sha256=' + GH.hmac(h.secret, body); let res = null; for (const f of GH.receivers) { res = f(h.url, { event: ev, headers, body, payload }); if (res) break; }
    const host = (/^https?:\/\/([^/:]+)/.exec(h.url) || [])[1] || h.url; const d = { id, ev, at: now(), redel: !!redel, ms: res ? 120 + Math.floor(Math.random() * 380) : 10000, code: res ? res.status : 0, text: res ? res.text : `failed to connect to ${host}`, headers, body };
    h.dl = [d, ...(h.dl || [])].slice(0, 12); h.dl.slice(6).forEach(x => { if (x.body.length > 1500) x.body = x.body.slice(0, 1500); }); save(); if (window.PR) PR.emit('gh-hook', { key: GH.key(r.url), event: ev, code: d.code, url: h.url, redel: !!redel }); return d;
  }
  GH.fire = (r, ev, payload) => r.hooks.filter(h => h.on && wants(h, ev)).map(h => deliver(r, h, ev, Object.assign({}, payload, { repository: repoInfo(r), sender: { login: GH.acc().login } })));
  GH.ping = (r, h) => deliver(r, h, 'ping', { zen: 'Keep it logically awesome.', hook_id: h.no, hook: { type: 'Repository', id: h.no, active: h.on, events: h.ev === 'push' ? ['push'] : h.ev === 'all' ? ['*'] : Object.keys(EV).filter(k => (h.evs || []).includes(EV[k])), config: { content_type: h.ct === 'application/json' ? 'json' : 'form', url: h.url } }, repository: repoInfo(r), sender: { login: GH.acc().login } });
  GH.redeliver = (r, h, d) => { let p; try { p = JSON.parse(d.body); } catch (e) { p = { note: 'shortened' }; } return deliver(r, h, d.ev, p, true); };
  GH.addHook = (r, o) => { const h = { id: uid('hk'), no: 400000000 + Math.floor(Math.random() * 9e7), url: o.url, ct: o.ct || 'application/json', secret: o.secret || '', ssl: o.ssl !== false, ev: o.ev || 'push', evs: o.evs || [], on: o.on !== false, at: now(), dl: [] }; r.hooks.push(h); save(); if (window.PR) PR.emit('gh-hook-add', { key: GH.key(r.url), url: h.url, secret: !!h.secret }); if (h.on) GH.ping(r, h); return h; };
  // tell the webhooks about a push; ids = the new commits
  function pushed(r, n, before, commits, ids, o) {
    const base = GH.cloneUrl(r).replace(/\.git$/, ''); const nw = commits.filter(c => ids.includes(c.id)).slice(0, 20).reverse();
    const info = c => { const ch = GH.commitChanges(r, commits, c) || []; const w = k => ch.filter(x => x.k === k).map(x => x.f); return { id: c.id, message: c.msg, timestamp: c.at, url: `${base}/commit/${c.id}`, author: { name: c.by || S.me.name, email: c.mail || S.me.email }, added: w('A'), removed: w('D'), modified: w('M') }; };
    if (o.created) GH.fire(r, 'create', { ref: n, ref_type: 'branch', master_branch: r.branch }); const list = nw.map(info);
    GH.fire(r, 'push', { ref: 'refs/heads/' + n, before, after: commits[0].id, created: !!o.created, deleted: false, forced: !!o.forced, compare: `${base}/compare/${before.slice(0, 12)}...${commits[0].id.slice(0, 12)}`, commits: list, head_commit: list[list.length - 1] || null, pusher: { name: GH.acc().login, email: S.me.email } });
  }
})();
