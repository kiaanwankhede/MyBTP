/* Joule Studio, today's layout: the Git menu of a solution, and the pipeline that brings a solution to production.
   Connect to Git (device code for GitHub and GitLab, repository access token for Bitbucket), Push, Pull, Release, Disconnect.
   The repositories are those of the practice GitHub (ghub.js). s.git = {prov, host, key, branch, sha (last commit that Joule
   Studio and the repository share), at}, S.js.acc[host] = {login, at, how} is the access token of the learner for a provider,
   S.js.gitc = [{k, host, on, orgs, cid, prem}] are the providers that an administrator switched on.
   The first push adds the pipeline files. A run of the pipeline needs four secrets, whose values come from SAP Cloud Identity
   Services (ias.js) and from the settings of Joule Studio. It ends with s.prod = {ver, at, by, ref, tag, sha, key, run, no, assets}. */
'use strict';
window.JWH = (function () {
  const { I, emit } = JWG; const N = N8N; const st = () => JWF.st();
  const PROV = { github: { n: 'GitHub', host: 'github.com', way: 'device', ci: 'GitHub Actions' }, ghe: { n: 'GitHub Enterprise', host: '', way: 'device', ci: 'GitHub Actions' }, gitlab: { n: 'GitLab', host: 'gitlab.com', way: 'device', ci: 'GitLab CI/CD' }, bitbucket: { n: 'Bitbucket', host: 'bitbucket.org', way: 'token', ci: 'Bitbucket Pipelines' } };
  const conf = () => { const j = st(); return (j.gitc = j.gitc || [{ k: 'github', host: 'github.com', on: true, orgs: '' }]); }; const usable = () => conf().filter(c => c.on && c.host);
  const accs = () => { const j = st(); return (j.acc = j.acc || {}); }; const APP = 'Joule Studio';
  // the token works as long as Joule Studio has it and the learner did not revoke it at the provider
  const signed = host => { const a = accs()[host]; return a && (a.how === 'token' || GH.apps().some(x => x.name === APP && x.host === host)) ? a : null; };
  const repoOf = s => (s.git ? GH.repo(s.git.key) : null); const isPipe = f => /^(\.github|\.gitlab|\.bitbucket)\/|^(\.gitlab-ci|bitbucket-pipelines)\.yml$/.test(f); const without = files => Object.fromEntries(Object.entries(files || {}).filter(([f]) => !isPipe(f)));
  const commitAt = (r, sha) => [r.commits, ...Object.values(r.br).map(b => b.commits)].flat().find(c => c.id === sha); const filesAt = (r, sha) => { const c = sha && commitAt(r, sha); return c ? without(GIT.filesOf(r, c)) : {}; };
  // what the learner changed since the last push or pull, and what others pushed since then
  const local = s => { const r = repoOf(s); return r ? GIT.changes(filesAt(r, s.git.sha), s.files) : []; };
  const remote = s => { const r = repoOf(s); const b = r && GH.branch(r, s.git.branch); if (!b || b.head === s.git.sha) return null; return b; };
  const used = host => { const a = GH.apps().find(x => x.name === APP && x.host === host); if (a) a.used = now(); };
  const web = (r, p = '') => GH.parts.H(r, p);

  /* ---------- a small browser window for the pages of the provider ---------- */
  function browser(url, page) {
    const w = dialogShell('Browser', 'wide'); w.d.innerHTML = `<div class="jwh-br"><div class="jwh-ad">${I('locked')}<span class="mono" id="jwhUrl">${esc(url)}</span></div><div class="jwh-pg" id="jwhPg"></div></div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" id="jwhBx">Close Window</ui5-button></div>`;
    const show = html => { $('#jwhPg', w.d).innerHTML = html; }; $('#jwhBx', w.d).onclick = w.close; page({ d: w.d, show, close: w.close, el: id => $(`#${id}`, w.d) });
  }
  // the page where the learner enters the code of the other device, checks the app and allows it
  function activate(c, code, done) {
    const who = GH.acc().login; const name = PROV[c.k].n;
    browser(`https://${c.host}/${c.k === 'gitlab' ? 'oauth' : 'login'}/device`, b => {
      const first = err => {
        b.show(`<h2>Device Activation</h2><p>Signed in as <b>${esc(who)}</b></p><p>Enter the code that the other app shows.</p><div class="jwh-cd"><ui5-input id="jwhIn" placeholder="XXXX-XXXX" maxlength="9" accessible-name="Code" ${err ? 'value-state="Negative"' : ''}><div slot="valueStateMessage" id="jwhErr">${err || ''}</div></ui5-input><ui5-button design="Emphasized" id="jwhGo">Continue</ui5-button></div><p class="jw-small">Never enter a code that somebody sent you: that person would get the access to your repositories.</p>`);
        const next = () => { const t = b.el('jwhIn').value.replace(/[^a-z0-9]/gi, '').toUpperCase(); if (t === code.replace('-', '')) second(); else first(t ? 'There is no request with this code. Look at the code again.' : 'Enter the code.'); }; b.el('jwhGo').onclick = next; b.el('jwhIn').addEventListener('keydown', e => { if (e.key === 'Enter') next(); }); setTimeout(() => b.el('jwhIn')?.focus(), 250);
      };
      const second = () => {
        b.show(`<h2>Authorize ${APP}</h2><p><b>${APP}</b> wants to use your ${esc(name)} account <b>${esc(who)}</b>.</p><div class="jwh-sc"><div>${I('folder-blank')}<span><b>Repositories</b><small>Read and write the code of public and private repositories</small></span></div><div>${I('process')}<span><b>Workflow</b><small>Add and update pipeline files</small></span></div></div><p class="jw-small">Check the name of the app and the address of this page before you allow it. You can take the permission back at any time under Authorized Apps.</p><div class="jwh-cd"><ui5-button design="Emphasized" id="jwhOk">Authorize ${APP}</ui5-button><ui5-button design="Transparent" id="jwhNo">Cancel</ui5-button></div>`);
        b.el('jwhNo').onclick = b.close; b.el('jwhOk').onclick = () => { const l = GH.apps(); const i = l.findIndex(x => x.name === APP && x.host === c.host); if (i >= 0) l.splice(i, 1); l.unshift({ name: APP, host: c.host, scopes: ['repo', 'workflow'], at: now(), used: '' }); accs()[c.host] = { login: who, at: now(), how: 'device' }; save(); emit('jw-git', { act: 'authorize', prov: c.k, host: c.host }); b.show(`<div class="jwh-ok">${I('sys-enter-2')}<h2>All set</h2><p>${APP} is connected with your account. You can close this window.</p></div>`); done(); };
      };
      first('');
    });
  }
  // Bitbucket: a token that belongs to one repository
  function makeToken(r, done) {
    browser(`https://bitbucket.org/${r.owner}/${r.repo}/admin/access-tokens`, b => {
      const day = n => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10); };
      b.show(`<h2>Create Repository Access Token</h2><p>Repository <b>${esc(r.owner)}/${esc(r.repo)}</b></p><div class="jwh-f"><ui5-label for="jwhTn" show-colon>Name</ui5-label><ui5-input id="jwhTn" value="joule-studio"></ui5-input><ui5-label show-colon>Permissions</ui5-label><span><ui5-checkbox id="jwhTr" text="Repositories: Read" checked></ui5-checkbox><ui5-checkbox id="jwhTw" text="Repositories: Write"></ui5-checkbox></span><ui5-label for="jwhTe" show-colon>Expiry date</ui5-label><ui5-date-picker id="jwhTe" format-pattern="yyyy-MM-dd" value="${day(90)}"></ui5-date-picker></div><p class="jw-small">Give the token only the permissions that the other app needs, and an end date.</p><div class="jwh-cd"><ui5-button design="Emphasized" id="jwhTg">Create</ui5-button></div>`);
      b.el('jwhTg').onclick = () => {
        const v = `bbpractice_${Array.from({ length: 28 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.random() * 32 | 0]).join('')}`; r.rat = [{ name: b.el('jwhTn').value, h: GIT.hash(v), read: b.el('jwhTr').checked, write: b.el('jwhTw').checked, exp: b.el('jwhTe').value, at: now() }, ...(r.rat || [])].slice(0, 5); save();
        b.show(`<h2>Your Access Token</h2><p>Copy the token now. Bitbucket does not show it again.</p><p class="ghp-copy"><code id="jwhTv">${v}</code><ui5-button design="Transparent" icon="copy" tooltip="Copy" id="jwhTc"></ui5-button></p>`); b.el('jwhTc').onclick = () => copy(v); done(v);
      };
    });
  }
  const tokenError = (r, v) => { const t = (r.rat || []).find(x => x.h === GIT.hash(v.trim())); return !v.trim() ? 'Enter the token' : !t ? 'Bitbucket does not know this token for the repository' : t.exp && t.exp < now().slice(0, 10) ? 'The token has expired' : !t.read || !t.write ? 'The token needs the permissions to read and to write' : ''; };

  /* ---------- Connect to Git ---------- */
  const isUrl = v => /^https:\/\/[^/\s]+\/[^/\s]+\/[^/\s]+$/.test(v); const newCode = () => { const p = () => Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.random() * 20 | 0]).join(''); return `${p()}-${p()}`; };
  // an Enterprise server inside of the company network needs a mapping in the Cloud Connector
  const unreachable = c => { if (!c.prem) return ''; const sa = (S.subaccounts || []).find(x => x.name === 'Build-Dev') || (S.subaccounts || [])[0]; const l = Cockpit.ccList && sa ? Cockpit.ccList(sa) : []; return l.some(x => x.status !== 'Disconnected' && JSON.stringify(x).toLowerCase().includes(c.host.toLowerCase())) ? '' : `${c.host} is inside of the company network. Joule Studio reaches it only through a Cloud Connector, and no connected Cloud Connector of the subaccount ${sa ? sa.name : ''} has a mapping for this host.`; };
  // the sign-in with a device code needs the OAuth app that the administrator registered on this server
  const noApp = c => { if (c.k !== 'ghe') return ''; const a = GH.oauthApp(c.host, c.cid); return !a ? `${c.host} does not know the client ID from the Git Configuration (404 Not Found). Ask an administrator to check it.` : !a.flow ? `The OAuth app ${a.name} on ${c.host} does not allow the device flow (device_flow_disabled). The owner of the app can switch it on.` : ''; };
  function connect(s, o = {}) {
    GH.apps(); const { d, close } = dialogShell('Connect to Git', 'wide', () => { gone = true; }); let gone = false; const list = usable(); let c = list.find(x => x.host === (o.host || (s.git || {}).host)) || list[0]; let at = o.again ? 'auth' : 'prov'; const code = newCode(); const v = { key: '', url: '', own: false, tok: '', err: '' }; const el = id => $(`#${id}`, d);
    const repos = () => { const orgs = (c.orgs || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean); return GH.list().filter(r => GH.hostOf(r) === c.host && (!orgs.length || orgs.includes(r.owner.toLowerCase()))); };
    const foot = (label, off) => `<div slot="footer" class="dlg-foot">${label ? `<ui5-button design="Emphasized" id="jwhNext" ${off ? 'disabled' : ''}>${label}</ui5-button>` : ''}<ui5-button design="Transparent" id="jwhX">Cancel</ui5-button></div>`; const strip = t => (t ? `<div class="jwp-msg jwm-bad">${I('error')}<span>${esc(t)}</span></div>` : '');
    const done = r => { s.git = { prov: c.k, host: c.host, key: GH.key(r.url), branch: r.branch, sha: o.sha && commitAt(r, o.sha) ? o.sha : '', at: now() }; used(c.host); s.updated = now(); commit(); emit('jw-git', { sol: s.name, act: 'connect', prov: c.k, key: s.git.key }); close(); toast(`${s.name} is connected with ${r.owner}/${r.repo}`); render(); if (!s.git.sha && r.commits.length) pull(s, true); };
    // may this repository hold the solution?
    const fits = r => { const f = GH.branch(r, r.branch); const t = f && f.files['solution.yaml']; if (!t) return ''; let n = ''; try { n = (IS.yaml(t).metadata || {}).name; } catch (e) { /* not readable: the pull shows it */ } return n && n !== slug(s.name) ? `This repository holds the solution ${n}. Use an own repository for each solution` : ''; };
    const pick = () => { if (!v.own) return repos().find(r => GH.key(r.url) === v.key) || null; return GH.repo(v.url.trim()); };
    const PAGE = {
      prov: () => `<p>Choose where the files of this solution are kept.</p><div class="jwh-ps" role="radiogroup" aria-label="Git provider">${list.map(x => { const a = signed(x.host); return `<a class="jwh-p ${x === c ? 'sel' : ''}" role="radio" tabindex="0" aria-checked="${x === c}" data-k="${x.k}" data-cb="${cb(() => { c = x; draw(); })}"><b>${PROV[x.k].n}</b><small>${esc(x.host)}</small><small>${a ? `Signed in as ${esc(a.login)}` : PROV[x.k].way === 'token' ? 'Repository access token' : 'Sign in with a device code'}</small></a>`; }).join('')}</div>${strip(v.err)}${foot(`Connect to ${PROV[c.k].n}`)}`,
      auth: () => `${o.why ? strip(o.why) : ''}<ol class="jwh-ol"><li>Copy this code: <span class="jwh-code" id="jwhCode">${code}</span><ui5-button design="Transparent" icon="copy" tooltip="Copy the code" id="jwhCopy"></ui5-button></li><li>Open the page of ${PROV[c.k].n} and enter the code: <ui5-button icon="action" id="jwhOpen">${esc(c.host)}/${c.k === 'gitlab' ? 'oauth' : 'login'}/device</ui5-button></li><li>Check that the page names the app <b>${APP}</b>, and authorize it.</li></ol><div class="jwh-wait"><ui5-busy-indicator active size="S"></ui5-busy-indicator><span>Waits for your authorization. The code is valid for 15 minutes.</span></div><p class="jw-small">Authorize only a request that you started yourself.</p>${foot('')}`,
      repo: () => {
        const l = repos(); if (!v.key && l.length) v.key = GH.key((l.find(r => r.repo === slug(s.name)) || l[0]).url);
        return `<p>Choose the repository of <b>${esc(s.name)}</b>. It has to exist already. An empty, private repository is best.</p><div class="jwh-f">${v.own ? `<ui5-label for="jwhUrlIn" show-colon required>Repository URL</ui5-label><ui5-input id="jwhUrlIn" placeholder="https://${esc(c.host)}/<owner>/<repository>" value="${esc(v.url)}"></ui5-input>` : l.length ? `<ui5-label for="jwhRepo" show-colon required>Repository</ui5-label><ui5-select id="jwhRepo">${l.map(r => `<ui5-option value="${esc(GH.key(r.url))}" ${GH.key(r.url) === v.key ? 'selected' : ''} additional-text="${r.commits.length ? plural(r.commits.length, 'commit') : 'empty'}">${esc(r.owner)}/${esc(r.repo)}</ui5-option>`).join('')}</ui5-select>` : `<p class="jw-small">Your account has no repository${c.orgs ? ` in ${esc(c.orgs)}` : ''} that you can use here.</p>`}</div><p class="jwh-ln"><a class="jw-lnk" role="button" tabindex="0" data-cb="${cb(() => { v.own = !v.own; v.err = ''; draw(); })}">${v.own ? 'Choose from the list' : 'Enter the URL'}</a><a class="jw-lnk" role="button" tabindex="0" id="jwhMake" data-cb="${cb(make)}">Create an Empty Repository (MyBTP help)</a></p>
          ${PROV[c.k].way === 'token' ? `<div class="jwh-f"><ui5-label for="jwhTok" show-colon required>Repository access token</ui5-label><ui5-input id="jwhTok" type="Password" value="${esc(v.tok)}"></ui5-input></div><p class="jwh-ln"><a class="jw-lnk" role="button" tabindex="0" id="jwhMt" data-cb="${cb(() => { const r = pick(); if (!r) { v.err = 'Choose the repository first'; draw(); return; } makeToken(r, () => {}); })}">Create a Token in Bitbucket</a></p><p class="jw-small">Practice values only: never enter a real token in MyBTP.</p>` : ''}${strip(v.err)}${foot('Connect', !l.length && !v.own)}`;
      },
    };
    function make() { form({ title: 'New Repository', size: 'sm', submit: 'Create', intro: `In a company, an administrator creates the repository at ${PROV[c.k].n}. Here MyBTP does it for you.`, fields: [{ name: 'o', label: 'Owner', req: true, value: (c.orgs || '').split(',')[0].trim() || GH.acc().login }, { name: 'n', label: 'Repository name', req: true, value: slug(s.name), validate: (x, a) => (!/^[\w.-]{1,100}$/.test(x) ? 'Use letters, digits, hyphens, underscores and dots' : GH.repo(`https://${c.host}/${a.o}/${x}`) ? 'This repository exists already' : '') }], onSubmit: x => { const r = GH.create({ host: c.host, owner: x.o, repo: x.n, priv: true, desc: `Joule Studio solution ${s.name}`, via: 'joule-studio' }); v.key = GH.key(r.url); v.own = false; v.err = ''; draw(); } }); }
    function next() {
      v.err = '';
      if (at === 'prov') { v.err = unreachable(c) || noApp(c); if (v.err) { draw(); return; } at = PROV[c.k].way === 'token' || signed(c.host) ? 'repo' : 'auth'; draw(); return; }
      if (v.own && !isUrl(v.url.trim())) v.err = `Enter an address like https://${c.host}/<owner>/<repository>`; const r = v.err ? null : pick(); if (!v.err && !r) v.err = 'There is no such repository, or your account cannot see it'; else if (r && GH.hostOf(r) !== c.host) v.err = `This address does not belong to ${c.host}`; else if (r) v.err = fits(r) || (o.sha && !commitAt(r, o.sha) ? 'This is another repository: it does not have the commits of your solution' : '') || (PROV[c.k].way === 'token' ? tokenError(r, v.tok) : '');
      if (v.err) { draw(); return; } if (PROV[c.k].way === 'token') { accs()[c.host] = { login: r.owner, at: now(), how: 'token' }; save(); } done(r);
    }
    function draw() {
      if (gone) return; d.innerHTML = `<div class="dlg-content jwh-d" data-at="${at}">${PAGE[at]()}</div>`; const f = $('.dlg-foot', d); d.appendChild(f); el('jwhX').onclick = close; if (el('jwhNext')) el('jwhNext').onclick = next;
      if (at === 'auth') { el('jwhCopy').onclick = () => copy(code); el('jwhOpen').onclick = () => activate(c, code, () => { if (gone) return; if (o.again) { close(); toast(`${APP} is authorized again`); if (o.then) o.then(); return; } at = 'repo'; draw(); }); }
      if (el('jwhRepo')) el('jwhRepo').addEventListener('change', e => { v.key = e.detail.selectedOption.value; }); if (el('jwhUrlIn')) el('jwhUrlIn').addEventListener('input', () => { v.url = el('jwhUrlIn').value; }); if (el('jwhTok')) el('jwhTok').addEventListener('input', () => { v.tok = el('jwhTok').value; });
    }
    draw();
  }
  // before anything goes to the provider: is the repository there, and does the token still work?
  function ready(s, then) {
    const r = repoOf(s); const g = s.git; const name = PROV[g.prov].n; const c = conf().find(x => x.host === g.host);
    if (!c || !c.on) { infoDlg('Provider Switched Off', `<p>An administrator switched ${esc(name)} (${esc(g.host)}) off under Administration › Git Configuration.</p>`); return; }
    if (!r) { confirmDlg('Repository Not Found', `${esc(name)} has no repository <b>${esc(g.key)}</b> any more. If it was renamed, connect the solution with the new name. Your files and the last common commit stay as they are.`, () => connect(s, { host: g.host, sha: g.sha }), 'Reconnect'); return; }
    if (!signed(g.host)) { if (PROV[g.prov].way === 'token') { connect(s, { host: g.host, sha: g.sha }); return; } connect(s, { host: g.host, again: true, why: `${name} does not accept the access token any more (401). Authorize ${APP} again.`, then: () => ready(s, then) }); return; }
    used(g.host); then(r);
  }

  /* ---------- Push and Pull ---------- */
  const WORD = { A: ['added', 'add'], M: ['changed', 'chg'], D: ['deleted', 'del'] };
  const files = l => `<div class="jwh-fl">${l.map(x => `<details><summary><i class="${WORD[x.k][1]}">${x.k}</i><span class="mono">${esc(x.f)}</span><small>${WORD[x.k][0]}</small></summary>${x.a === undefined && x.b === undefined ? '' : GH.parts.diff(x.a, x.b)}</details>`).join('')}</div>`;
  const withText = (l, a, b) => l.map(x => Object.assign({ a: a[x.f], b: b[x.f] }, x));
  function push(s) {
    ready(s, r => {
      const g = s.git; const l = withText(local(s), filesAt(r, g.sha), s.files); const pipe = pipeline(g.prov, r); const first = !r.commits.length; if (!l.length && !Object.keys(pipe).length) { toast('Nothing to push: the repository has all changes'); return; }
      const refs = GH.branches(r); const cur = refs.includes(g.branch) ? g.branch : r.branch;
      form({ title: 'Push', size: 'wide', submit: 'Push', fields: [{ name: 'i', type: 'html', html: `<p class="jwh-to">${esc(PROV[g.prov].n)}: <b>${esc(r.owner)}/${esc(r.repo)}</b></p><h4>${plural(l.length, 'Changed File')}</h4>${files(l)}${Object.keys(pipe).length ? `<details class="jwh-pf"><summary>Joule Studio adds ${plural(Object.keys(pipe).length, 'pipeline file')} for the way to production</summary>${files(withText(Object.keys(pipe).map(f => ({ f, k: 'A' })), {}, pipe))}</details>` : ''}` },
        { name: 'm', label: 'Commit message', type: 'textarea', rows: 2, req: true, value: first ? `Add the solution ${s.name}` : '' }, ...(first ? [] : [{ name: 'to', label: 'Push to', type: 'radio', req: true, value: 'cur', options: [{ v: 'cur', l: cur, d: 'The branch that this solution uses' }, { v: 'new', l: 'New branch', d: 'The branch stays as it is until somebody merges your change' }], rerender: true }, { name: 'b', label: 'Name of the new branch', placeholder: 'feature/approval-limit', show: v => v.to === 'new', validate: (v, a) => (a.to !== 'new' ? '' : !/^[\w][\w./-]*$/.test(v || '') ? 'Use letters, digits, . _ / and -' : refs.includes(v) ? 'This branch exists already' : '') }])],
        onSubmit: v => {
          const b = v.to === 'new' ? v.b.trim() : cur; if (v.to !== 'new' && remote(s)) return `The branch ${cur} has commits that you do not have yet. Pull first, or push to a new branch`;
          const ch = Object.assign(Object.fromEntries(l.map(x => [x.f, x.k === 'D' ? null : s.files[x.f]])), pipe); const c = GH.commitWeb(r, b, ch, v.m.trim(), { base: cur }); Object.assign(g, { branch: b, sha: c.id, at: now() }); s.updated = now(); commit(); emit('jw-git', { sol: s.name, act: 'push', key: g.key, branch: b, files: l.length, pipeline: Object.keys(pipe).length, id: c.id }); toast(`Commit ${c.id.slice(0, 7)} is in ${b}`); render();
        } });
    });
  }
  function pull(s, first) {
    ready(s, r => {
      const g = s.git; const b = remote(s); if (!b) { toast(`Nothing to pull: you have everything of ${g.branch}`); return; }
      const base = filesAt(r, g.sha); const theirs = without(b.files); const m = GIT.mergeFiles(base, s.files, theirs, APP, g.branch); const inc = withText(GIT.changes(base, theirs), base, theirs).filter(x => s.files[x.f] !== theirs[x.f]);
      const take = own => {
        const next = Object.assign({}, m.files); m.conflicts.forEach(f => { const t = own[f] === 'mine' ? s.files[f] : theirs[f]; if (t === undefined) delete next[f]; else next[f] = t; }); const ch = GIT.changes(s.files, next); JWP.flush();
        ch.forEach(x => { if (x.k === 'D') delete s.files[x.f]; else s.files[x.f] = next[x.f]; }); const bad = ch.filter(x => x.k !== 'D').map(x => [x.f, JW.takeFile(s, x.f)]).filter(x => x[1]); Object.assign(g, { sha: b.head, at: now() }); s.updated = now(); commit(); emit('jw-git', { sol: s.name, act: 'pull', key: g.key, branch: g.branch, files: ch.length, conflicts: m.conflicts.length }); toast(ch.length ? `${plural(ch.length, 'file')} updated${bad.length ? `, ${plural(bad.length, 'file')} with errors` : ''}` : 'Your files stay as they are'); render();
      };
      if (!inc.length) { take({}); return; }
      form({ title: 'Pull', size: 'wide', submit: 'Pull', fields: [{ name: 'i', type: 'html', html: `<p class="jwh-to">${first ? 'The repository is not empty. ' : ''}${plural(b.commits.findIndex(c => c.id === g.sha) < 0 ? b.commits.length : b.commits.findIndex(c => c.id === g.sha), 'new commit')} in <b>${esc(r.owner)}/${esc(r.repo)}</b>, branch ${esc(g.branch)}</p><h4>${plural(inc.length, 'Changed File')}</h4>${files(inc)}${m.conflicts.length ? `<div class="jwp-msg">${I('alert')}<span>${plural(m.conflicts.length, 'file')} changed here and in the repository at the same place. Choose the version that you want to keep.</span></div>` : ''}` },
        ...m.conflicts.map((f, i) => ({ name: `c${i}`, label: f, type: 'radio', req: true, value: 'theirs', options: [{ v: 'theirs', l: `Version of ${g.branch}` }, { v: 'mine', l: 'My version in Joule Studio' }] }))], onSubmit: v => take(Object.fromEntries(m.conflicts.map((f, i) => [f, v[`c${i}`]]))) });
    });
  }

  /* ---------- Release and Disconnect ---------- */
  // a release is a tag at the pushed commit, so everything has to be pushed before
  function release(s) {
    ready(s, r => {
      const l = local(s); const v = JWL.version(s); const last = JWL.release(s)[0]; if (l.length || !s.git.sha) { confirmDlg('Push First', `A release is a tag at a commit. ${s.git.sha ? `${plural(l.length, 'file')} of the solution ${l.length === 1 ? 'is' : 'are'} not in the repository yet.` : 'The repository is still empty.'}`, () => push(s), 'Push'); return; }
      const e = JWL.releaseError(s, v); if (e) { confirmDlg('Raise the Version First', `solution.yaml says version <b>${esc(v)}</b>${last ? `, and ${esc(last.v)} is the last release` : ''}. Enter a higher number at <span class="mono">metadata.version</span>, push the change, then release it.`, () => { location.hash = `#/joule-studio/develop/${s.id}/${JWP.fileOf('solution.yaml')}`; }, 'Open solution.yaml'); return; }
      form({ title: 'Create Release', submit: 'Release', intro: `The release gets the tag <span class="mono">v${esc(v)}</span> at the commit <span class="mono">${s.git.sha.slice(0, 7)}</span> of ${esc(r.owner)}/${esc(r.repo)}.`, fields: [{ name: 'v', label: 'Version', type: 'readonly', value: v, hint: 'From metadata.version in solution.yaml' }, { name: 'n', label: 'Release notes', type: 'textarea', rows: 5, placeholder: 'What is new in this version?' }],
        onSubmit: x => { const t = GH.tag(r, `v${v}`, s.git.sha, x.n.trim() || `Release version ${v}`); JWL.makeRelease(s, v, x.n.trim(), { git: { tag: t.name, sha: t.sha } }); s.updated = now(); commit(); emit('jw-git', { sol: s.name, act: 'release', key: s.git.key, tag: t.name }); toast(`${t.name} is released`); location.hash = `#/joule-studio/develop/${s.id}/manage/versions`; } });
    });
  }
  function disconnect(s) {
    const g = s.git; const others = st().solutions.filter(q => q !== s && q.git && q.git.host === g.host); const name = PROV[g.prov].n;
    form({ title: 'Disconnect from Git', size: 'sm', submit: 'Disconnect', intro: `${esc(s.name)} and the repository <b>${esc(g.key)}</b> both keep their files. Only the connection ends.`, fields: [{ name: 'del', label: 'Delete Access Token', type: 'checkbox', hint: `Joule Studio forgets the token for ${esc(g.host)}${others.length ? `, also for ${others.map(q => esc(q.name)).join(', ')}` : ''}. The next time you sign in again. The permission at ${name} stays until you revoke it there.` }],
      onSubmit: v => { if (v.del) delete accs()[g.host]; delete s.git; s.updated = now(); commit(); emit('jw-git', { sol: s.name, act: 'disconnect', key: g.key, token: !!v.del }); toast('Disconnected'); render(); } });
  }

  /* ---------- the menu ---------- */
  JWG.gitMenu = s => {
    const g = s.git; const any = usable().length; const has = Object.keys(s.files || {}).length; if (!g) return [{ label: any ? 'Connect to Git' : 'Connect to Git (no provider is switched on)', icon: 'connected', disabled: !any || !has, fn: () => connect(s) }];
    const r = repoOf(s); const n = r ? local(s).length : 0; const busy = !!s.busy; return [{ label: `${r ? `${r.owner}/${r.repo}` : g.key} · ${g.branch}`, icon: 'source-code', disabled: !r, fn: () => go(web(r)) }, null, { label: n ? `Push (${plural(n, 'file')})` : 'Push', icon: 'upload', disabled: busy, fn: () => push(s) }, { label: remote(s) ? 'Pull (new commits)' : 'Pull', icon: 'download', disabled: busy, fn: () => pull(s) }, { label: 'Release', icon: 'tag', disabled: busy || s.phase < 5, fn: () => release(s) }, null, { label: 'Disconnect', icon: 'disconnected', fn: () => disconnect(s) }];
  };

  /* ---------- the pipeline files ---------- */
  const FETCH = `"""Exchanges the client ID and the client secret of the pipeline for a token of SAP Cloud Identity Services."""\nimport json\nimport os\nimport urllib.parse\nimport urllib.request\n\nform = {\n    "grant_type": "client_credentials",\n    "client_id": os.environ["SCI_CLIENT_ID"],\n    "client_secret": os.environ["SCI_CLIENT_SECRET"],\n    "resource": "urn:sap:identity:application:provider:name:build",\n}\nurl = os.environ["SCI_TENANT_URL"].rstrip("/") + "/oauth2/token"\nrequest = urllib.request.Request(url, urllib.parse.urlencode(form).encode())\nwith urllib.request.urlopen(request) as answer:\n    print(json.load(answer)["access_token"])\n`;
  const composite = (name, text, steps) => `name: ${name}\ndescription: ${text}\nruns:\n  using: composite\n  steps:\n${steps}`; const sh = (run, more = '') => `    - run: ${run}\n      shell: bash\n${more}`; const sec = n => `\${{ secrets.${n} }}`;
  const ACTIONS = {
    '.github/workflows/deploy.yml': `name: Deploy to Joule Studio\non:\n  workflow_dispatch:\njobs:\n  deploy:\n    name: Build and deploy to Joule Studio\n    runs-on: ubuntu-latest\n    steps:\n      - name: Checkout\n        uses: actions/checkout@v4\n      - name: Install CLI\n        uses: ./.github/actions/setup-jl\n      - name: Fetch token\n        id: token\n        uses: ./.github/actions/token-fetch\n        env:\n          SCI_TENANT_URL: ${sec('SCI_TENANT_URL')}\n          SCI_CLIENT_ID: ${sec('SCI_CLIENT_ID')}\n          SCI_CLIENT_SECRET: ${sec('SCI_CLIENT_SECRET')}\n      - name: Build\n        uses: ./.github/actions/build\n      - name: Deploy\n        uses: ./.github/actions/deploy\n        env:\n          JOULE_STUDIO_URL: ${sec('JOULE_STUDIO_URL')}\n          JOULE_STUDIO_TOKEN: \${{ steps.token.outputs.token }}\n`,
    '.github/actions/setup-jl/action.yml': composite('Set up jl', 'Installs Node.js and the Joule Studio CLI', `    - uses: actions/setup-node@v4\n      with:\n        node-version: 24\n${sh('npm install -g @sap/joule-studio-cli')}${sh('jl version')}`),
    '.github/actions/token-fetch/action.yml': composite('Fetch token', 'Gets a token from SAP Cloud Identity Services', `    - id: fetch\n      run: echo "token=$(python3 .github/actions/token-fetch/fetch.py)" >> "$GITHUB_OUTPUT"\n      shell: bash\n`),
    '.github/actions/token-fetch/fetch.py': FETCH,
    '.github/actions/build/action.yml': composite('Build', 'Checks the solution and packs it', sh('jl solution build')),
    '.github/actions/deploy/action.yml': composite('Deploy', 'Deploys the solution to Joule Studio', sh('jl solution deploy --force')),
  };
  const SCRIPT = f => ['npm install -g @sap/joule-studio-cli', 'jl version', `export JOULE_STUDIO_TOKEN=$(python3 ${f})`, 'jl solution build', 'jl solution deploy --force'];
  const PIPE = { github: ACTIONS, ghe: ACTIONS, gitlab: { '.gitlab-ci.yml': `stages:\n  - deploy\ndeploy-to-joule-studio:\n  stage: deploy\n  image: node:24\n  rules:\n    - if: $CI_PIPELINE_SOURCE == "web"\n  script:\n${SCRIPT('.gitlab/scripts/fetch.py').map(c => `    - ${c}\n`).join('')}`, '.gitlab/scripts/fetch.py': FETCH }, bitbucket: { 'bitbucket-pipelines.yml': `image: node:24\npipelines:\n  custom:\n    deploy-to-joule-studio:\n      - step:\n          name: Build and deploy to Joule Studio\n          script:\n${SCRIPT('.bitbucket/scripts/fetch.py').map(c => `            - ${c}\n`).join('')}`, '.bitbucket/scripts/fetch.py': FETCH } };
  // only the files that the repository does not have: changes of the learner stay
  const pipeline = (k, r) => { const b = GH.branch(r, r.branch); const f = b ? b.files : {}; return Object.fromEntries(Object.entries(PIPE[k]).filter(([p]) => f[p] === undefined)); };

  /* ---------- what the steps of the pipeline do ---------- */
  const TENANT = () => `https://${IAS.JOULE.prod}`; const studio = () => JLCLI.signUrl().replace(/\?.*$/, ''); const fail = (...log) => ({ ok: false, log }); const eq = (x, v) => !!x && [v, `${v}/`].some(q => x.h === GIT.hash(q));
  const solOf = r => { const k = GH.key(r.url); return st().solutions.find(s => s.git && s.git.key === k) || st().solutions.find(s => (GH.branch(r, r.branch) || { files: {} }).files['solution.yaml'] === (s.files || {})['solution.yaml']) || null; };
  // the solution with the content of the commit that the run uses
  function atCommit(s, all) {
    const q = Object.assign({}, N.clone(Object.assign({}, s, { chat: [], deploys: [], versions: [], runs: [], aruns: [], xruns: [], tries: {}, live: null }))); q.bad = {}; q.files = without(all); s.assets.filter(a => a.kind === 'n8n Workflow').forEach(a => { const f = JWF.path(s, a.name); if (q.files[f] === undefined) q.bad[f] = 'the file is missing'; }); Object.keys(q.files).forEach(p => { if (q.files[p] !== s.files[p]) JWX.read(q, p); }); return q;
  }
  Object.assign(GH.STEP, {
    cli: () => ({ ok: true, log: ['$ npm install -g @sap/joule-studio-cli', 'added 1 package', '$ jl version', 'jl version 1.6.2'] }),
    token: x => {
      const miss = ['SCI_TENANT_URL', 'SCI_CLIENT_ID', 'SCI_CLIENT_SECRET'].filter(n => !x.sec(n)); if (miss.length) return fail(...miss.map(n => `Error: ${n} is empty. Add it to the secrets of the repository.`));
      if (!eq(x.sec('SCI_TENANT_URL'), TENANT())) return fail(`POST ***/oauth2/token`, 'Error: 404 Not Found. SCI_TENANT_URL is not the address of the productive tenant of SAP Cloud Identity Services.'); const a = IAS.T(IAS.JOULE.prod); const app = (a.apps || []).find(q => x.sec('SCI_CLIENT_ID').h === GIT.hash(q.cid));
      const sc = app && app.secs.find(q => q.h === x.sec('SCI_CLIENT_SECRET').h); if (!sc) return fail('POST ***/oauth2/token', `Error: 401 invalid_client. ${app ? 'The client secret is not a secret of this application.' : 'No application has this client ID.'}`); if (sc.exp && sc.exp < now()) return fail('POST ***/oauth2/token', 'Error: 401 invalid_client. The client secret has expired. Create a new one and update the secret.');
      x.out.app = app; return { ok: true, log: ['POST ***/oauth2/token', '200 OK, the token is valid for 1 hour'] };
    },
    build: x => {
      if (x.files['solution.yaml'] === undefined) return fail('$ jl solution build', 'Error: solution.yaml is missing in the root of the repository.'); const s = solOf(x.r); if (!s) return fail('$ jl solution build', 'Error: no solution in Joule Studio is connected with this repository.'); const q = atCommit(s, x.files); const l = JWL.check(q); const e = l.filter(p => p.level === 'error'); const v = JWL.version(q); const say = p => `${p.level === 'error' ? 'Error' : 'Warning'}: ${JWL.where(p)}: ${p.text}`;
      if (e.length) return fail('$ jl solution build', ...l.map(say)); x.out.ver = v; x.out.assets = q.assets.map(a => ({ name: a.name, kind: a.kind })); return { ok: true, log: ['$ jl solution build', `Validates ${slug(s.name)}, version ${v}: ${plural(q.assets.length, 'asset')}, no errors`, ...l.map(say), `build/${slug(s.name)}-${v}.zip`] };
    },
    deploy: x => {
      const s = solOf(x.r); if (!x.out.app) return fail('$ jl solution deploy --force', 'Error: 401 Unauthorized. There is no token: the step Fetch token has to run before.'); if (!x.out.ver) return fail('$ jl solution deploy --force', 'Error: there is no package in build/. The step Build has to run before.');
      if (!x.sec('JOULE_STUDIO_URL')) return fail('$ jl solution deploy --force', 'Error: JOULE_STUDIO_URL is empty. Add it to the secrets of the repository.'); if (!eq(x.sec('JOULE_STUDIO_URL'), studio())) return fail('$ jl solution deploy --force', 'Error: 404 Not Found. JOULE_STUDIO_URL is not the Sign-in URL of the CLI without its query parameters.');
      if (!(x.out.app.deps || []).some(q => q.api === 'solution-deployment')) return fail('$ jl solution deploy --force', 'Error: 403 Forbidden. The application in SAP Cloud Identity Services has no dependency on the API solution-deployment of Joule Studio.');
      const old = s.prod; s.prod = { ver: x.out.ver, at: now(), by: x.run.by, ref: x.run.ref, tag: x.run.tag, sha: x.run.sha, key: GH.key(x.r.url), run: x.run.id, no: x.run.no, assets: x.out.assets }; save(); JWF.fire('deploy', { s, d: { status: 'Running', env: 'Production', ver: s.prod.ver } }); emit('jw-prod', { sol: s.name, ver: s.prod.ver, ref: s.prod.ref, tag: s.prod.tag, assets: s.prod.assets.length });
      return { ok: true, log: ['$ jl solution deploy --force', `Uploads ${slug(s.name)}-${s.prod.ver}.zip to the productive environment`, ...JWL.STEPS.map(n => `${n}: done`), ...(old ? [`Version ${s.prod.ver} takes the place of ${old.ver}`] : []), `${s.name} ${s.prod.ver} is running in production`] };
    },
  });
  const NEED = [['SCI_TENANT_URL', 'Issuer address of the productive tenant of SAP Cloud Identity Services'], ['SCI_CLIENT_ID', 'Client ID of the application that stands for the pipeline there'], ['SCI_CLIENT_SECRET', 'Client secret of this application'], ['JOULE_STUDIO_URL', 'Joule Studio › your user › Settings › Develop › Sign-in URL of the CLI, without the part after the question mark']];
  // practice values: an application with a secret and the dependency, and the four secrets of the repository
  function fill(r) { const { app, secret } = IAS.pipelineApp(`${GH.hostOf(r)}/${r.owner}`); [['SCI_TENANT_URL', TENANT()], ['SCI_CLIENT_ID', app.cid], ['SCI_CLIENT_SECRET', secret], ['JOULE_STUDIO_URL', studio()]].forEach(([n, v]) => GH.setSecret(r, n, v)); }
  GH.needs.push(r => { const b = GH.branch(r, r.branch); return b && Object.keys(b.files).some(f => /(token-fetch|scripts)\/fetch\.py$/.test(f)) ? { title: 'What the Joule Studio Pipeline Needs', rows: NEED.map(([n, t], i) => [n, `${t}${i < 3 ? `: <a class="ghp-a" href="#/ias/${encodeURIComponent(IAS.JOULE.prod)}/apps">open the console</a>` : ''}`]), fill: () => fill(r) } : null; });
  return { PROV, conf, usable, signed, connect, push, pull, release, disconnect, local, remote, repoOf, pipeline, fill, web, unreachable, wake: () => GH.wake() };
})();
