/* AI Skills Library (skills.cloud.sap): the public catalog of AI skills, plugins, marketplaces and MCP servers.
   Browse with search and filters (type, classification, publisher), grid or list, a detail page per item with trust level,
   tags, license, source repository, security scan and install methods (Joule Work Desktop deep link, Joule Work web
   "coming soon", CLI). "Submit Skills" registers your own GitHub repository (bring your own repo): MyBTP checks the
   skills/<slug>/SKILL.md you pushed from Business Application Studio and onboards it with the Community trust level.
   In the BAS terminal, npx skills add <owner/repo> --skill <name> and npx -y @sap/skill-install <slug> install skills. */
'use strict';
(function () {
  const H = p => '#/skills' + (p ? '/' + p : '');
  const K = () => (S.skl = S.skl || { installed: [], subs: [], view: 'grid' });
  const emit = (n, d) => { if (window.PR) PR.emit(n, d); };
  const TRUST = { 'sap-certified': ['SAP Certified', 'ok'], 'partner-verified': ['Partner Verified', 'info'], community: ['Community', 'none'] };
  const KIND = { skill: 'Skill', plugin: 'Plugin', marketplace: 'Marketplace', 'mcp-server': 'MCP Server' };
  const KINDS = [['all', 'All'], ['skill', 'Skills'], ['plugin', 'Plugins'], ['marketplace', 'Marketplaces'], ['mcp-server', 'MCP Servers']];
  const U = { q: '', kind: 'all', cls: 'all', pub: 'all' };
  const slugOf = x => x.skillName || x.name || String(x.id).split('/').pop();
  const titleOf = x => x.displayName || x.name || slugOf(x);
  const enc = id => encodeURIComponent(id).replace(/%2F/g, '~');
  const dec = s => decodeURIComponent(String(s || '').replace(/~/g, '%2F'));

  // community skills you registered and that were onboarded
  function subItems() {
    return K().subs.filter(s => s.status === 'Onboarded').map(s => ({ id: `${s.key}/${s.slug}`, kind: 'skill', name: s.slug, skillName: s.slug, displayName: s.name, description: s.desc, repo: s.key, skillPath: s.path,
      classification: s.cls, category: s.cat || s.cls, party: 'third-party', trustLevel: 'community', tags: s.tags || [], author: s.owner, license: s.license || 'see repository', businessOutcome: s.outcome || '',
      inst: [['joule-desktop', ''], ['joule-web', ''], ['cli', `npx skills add ${s.key} --skill ${s.slug}`]], mine: true }));
  }
  const all = () => [...subItems(), ...(window.SKL_DATA || [])];
  const byId = id => all().find(x => x.id === id);
  const inst = x => (x.inst || []);
  const cliCmd = x => (inst(x).find(c => c[0] === 'cli') || [])[1] || '';
  const installedIn = x => K().installed.filter(i => i.id === x.id);

  function match(x) {
    if (U.kind !== 'all' && x.kind !== U.kind) return false;
    if (U.cls !== 'all' && x.classification !== U.cls) return false;
    if (U.pub === 'sap' && x.party !== 'first-party') return false;
    if (U.pub === 'third' && x.party === 'first-party') return false;
    const q = U.q.trim().toLowerCase(); if (!q) return true;
    return [titleOf(x), x.name, x.description, x.author, (x.tags || []).join(' '), x.category].join(' ').toLowerCase().includes(q);
  }
  const trustBadge = x => { const [l, k] = TRUST[x.trustLevel] || ['Community', 'none']; return `<span class="skl-trust skl-t-${k}">${x.trustLevel === 'sap-certified' ? '<ui5-icon name="validate"></ui5-icon>' : ''}${l}</span>`; };
  const tag = (t, c) => `<span class="skl-tag ${c || ''}">${esc(t)}</span>`;
  const pubOf = x => x.party === 'first-party' ? 'SAP' : (x.author || 'Third-Party');

  function card(x) {
    return `<a class="skl-card" href="${H('item/' + enc(x.id))}" data-id="${esc(x.id)}"><div class="skl-ch"><b>${esc(titleOf(x))}</b>${trustBadge(x)}</div>
      <div class="skl-pub"><ui5-icon name="${x.party === 'first-party' ? 'building' : 'person-placeholder'}"></ui5-icon>${esc(pubOf(x))}${x.author && x.party === 'first-party' && x.author !== 'SAP' ? ` · ${esc(x.author)}` : ''}</div>
      <p>${esc(x.description || '')}</p><div class="skl-tags">${tag(KIND[x.kind] || x.kind, 'k')}${x.classification ? tag(x.classification === 'business' ? 'Business' : 'Platform') : ''}${x.mine ? tag('Yours', 'mine') : ''}${installedIn(x).length ? tag('Installed', 'ins') : ''}</div></a>`;
  }
  function row(x) {
    return `<a class="skl-row" href="${H('item/' + enc(x.id))}" data-id="${esc(x.id)}"><b>${esc(titleOf(x))}</b><span>${esc(KIND[x.kind] || x.kind)}</span><span>${esc(pubOf(x))}</span><span class="skl-rd">${esc(x.description || '')}</span><span>${trustBadge(x)}</span></a>`;
  }
  const seg = (id, opts, cur) => `<div class="skl-seg" id="${id}">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;

  function header() {
    return `<header class="skl-hd"><a href="${H()}" class="skl-logo"><ui5-icon name="learning-assistant"></ui5-icon>AI Skills Library</a>
      <div class="skl-search"><ui5-icon name="search"></ui5-icon><input id="sklQ" placeholder="Type text to start searching" value="${esc(U.q)}"><kbd>/</kbd></div>
      <ui5-button id="sklSubmit" design="Emphasized" icon="upload">Submit Skills</ui5-button></header>`;
  }
  function list() {
    const l = all().filter(match); const v = K().view;
    return `${header()}<main class="skl-main"><h1>AI Skills Library</h1><p class="skl-sub">Browse skills, plugins, marketplaces, and MCP servers installable with a single command.</p>
      <div class="skl-bar">${seg('sklKind', KINDS, U.kind)}${seg('sklCls', [['all', 'All'], ['platform', 'Platform'], ['business', 'Business']], U.cls)}${seg('sklPub', [['all', 'All'], ['sap', 'SAP'], ['third', 'Third-Party']], U.pub)}
        <span class="grow"></span><span class="skl-cnt">${l.length} results</span>${seg('sklView', [['grid', '<ui5-icon name="grid"></ui5-icon>'], ['list', '<ui5-icon name="list"></ui5-icon>']], v)}</div>
      ${l.length ? (v === 'list' ? `<div class="skl-list"><div class="skl-row head"><b>Name</b><span>Type</span><span>Publisher</span><span>Description</span><span>Trust</span></div>${l.map(row).join('')}</div>` : `<div class="skl-grid">${l.map(card).join('')}</div>`) : '<p class="skl-empty">No items match your search and filters.</p>'}
      ${K().subs.length ? `<section class="skl-mysubs"><h3>Your submissions</h3>${K().subs.map(s => `<div class="skl-sub-row"><b>${esc(s.slug)}</b><span class="mono">${esc(s.key)}/${esc(s.path)}</span>${tag(s.status, s.status === 'Onboarded' ? 'ins' : s.status === 'Rejected' ? 'err' : '')}<span class="muted small">${esc(s.note || '')}</span></div>`).join('')}</section>` : ''}</main>`;
  }

  function detail(x) {
    if (!x) return `${header()}<main class="skl-main"><p class="skl-empty">This item is not in the library. <a href="${H()}">Back to the catalog</a></p></main>`;
    const repo = x.repo ? `https://github.com/${x.repo}` : ''; const src = repo + (x.skillPath ? `/tree/main/${x.skillPath}` : '');
    const chk = x.checks && x.checks.verdict ? `<div class="skl-chk skl-c-${/DO_NOT/.test(x.checks.verdict) ? 'err' : /CAUTION/.test(x.checks.verdict) ? 'warn' : 'ok'}"><ui5-icon name="shield"></ui5-icon><div><b>Security scan: ${esc(x.checks.verdict.replace(/_/g, ' '))}</b><span>Severity ${esc(x.checks.severity || '-')} · scanned ${esc(x.checks.at || '')}</span></div></div>` : '';
    const ins = installedIn(x);
    const meth = inst(x).map(([type, cmd]) => {
      if (type === 'joule-desktop') return `<div class="skl-im"><h4>Joule Work Desktop</h4><p>Opens Joule Work Desktop through a deep link and installs the ${KIND[x.kind] ? KIND[x.kind].toLowerCase() : 'item'} locally.</p><ui5-button id="sklDesk" icon="laptop" ${ins.some(i => i.where === 'desktop') ? 'disabled' : ''}>${ins.some(i => i.where === 'desktop') ? 'Added to Joule Work Desktop' : 'Add to Joule Work Desktop'}</ui5-button></div>`;
      if (type === 'joule-web') return `<div class="skl-im"><h4>Joule Work (web)</h4><p>Adding skills to Joule Work in the browser is coming soon.</p><ui5-button disabled icon="world">Add to Joule Work Web · Coming soon</ui5-button></div>`;
      return `<div class="skl-im"><h4>CLI</h4><p>Run it in a terminal with Node.js, for example for a local AI coding assistant.</p><pre class="skl-cmd">${esc(cmd)}</pre><ui5-button id="sklCopy" icon="copy" design="Transparent">Copy</ui5-button></div>`;
    }).join('');
    const rel = [];
    if (x.pluginId) { const p = byId(x.pluginId); rel.push(`<li>Part of the plugin ${p ? `<a href="${H('item/' + enc(p.id))}">${esc(titleOf(p))}</a>` : esc(x.pluginId)}</li>`); }
    (x.skills || []).forEach(id => { const s = byId(id); rel.push(`<li>Skill ${s ? `<a href="${H('item/' + enc(s.id))}">${esc(titleOf(s))}</a>` : esc(id)}</li>`); });
    const meta = [['Type', KIND[x.kind] || x.kind], ['Publisher', pubOf(x)], ['Author', x.author || '-'], ['Category', x.category || x.classification || '-'], ['Classification', x.classification === 'business' ? 'Business' : 'Platform'], ['Trust level', (TRUST[x.trustLevel] || ['Community'])[0]], ['License', x.license || '-'], ['Version', x.version || '-']];
    return `${header()}<main class="skl-main skl-det"><a class="skl-back" href="${H()}"><ui5-icon name="nav-back"></ui5-icon>All items</a>
      <div class="skl-dh"><h1>${esc(titleOf(x))}</h1>${trustBadge(x)}${tag(KIND[x.kind] || x.kind, 'k')}</div><p class="skl-desc">${esc(x.description || '')}</p>
      ${x.businessOutcome ? `<p class="skl-out"><b>Business outcome:</b> ${esc(x.businessOutcome)}</p>` : ''}
      <div class="skl-cols"><div><section class="skl-box"><h3>Install</h3>${meth || '<p class="muted">No install method is listed.</p>'}${ins.length ? `<p class="skl-done"><ui5-icon name="accept"></ui5-icon>Installed: ${ins.map(i => i.where === 'desktop' ? 'Joule Work Desktop' : `CLI in ${esc(i.dir || 'your dev space')}`).join(', ')}</p>` : ''}</section>
        ${rel.length ? `<section class="skl-box"><h3>Related</h3><ul>${rel.join('')}</ul></section>` : ''}</div>
        <aside><section class="skl-box"><h3>Details</h3><dl class="skl-meta">${meta.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
          ${(x.tags || []).length ? `<div class="skl-tags">${x.tags.map(t => tag(t)).join('')}</div>` : ''}
          ${repo ? `<p><a href="${esc(src)}" target="_blank" rel="noopener"><ui5-icon name="chain-link"></ui5-icon> Source repository</a></p>` : ''}${chk}</section></aside></div></main>`;
  }

  function submitDlg() {
    const gh = S.gh || {};
    form({ title: 'Register a New Skill', size: 'wide', intro: 'The AI Skills Library does not host your code: it points to your public GitHub repository. A maintainer reviews the request and onboards the repository; the skill then appears with the <b>Community</b> trust level. Updates in your repository show up in the catalog.',
      fields: [{ name: 'repo', label: 'Public GitHub repository', req: true, placeholder: 'https://github.com/<owner>/<repo>', hint: Object.keys(gh).length ? `Repositories you pushed: ${Object.values(gh).map(r => r.url.replace(/\.git$/, '')).join(', ')}` : 'Push your repository from Business Application Studio first (git remote add origin …, git push -u origin main).' },
        { name: 'path', label: 'Skill folder', req: true, placeholder: 'skills/<skill-slug>', hint: 'The folder that holds SKILL.md.' },
        { name: 'cls', label: 'Classification', type: 'select', options: [{ v: 'platform', l: 'Platform (development, DevOps, security)' }, { v: 'business', l: 'Business (finance, HR, procurement)' }], value: 'business' },
        { name: 'outcome', label: 'Business outcome', placeholder: 'One sentence: what the skill achieves' },
        { name: 'ok', label: 'The repository is public and includes author and license information', type: 'checkbox', req: true }],
      submit: 'Submit new issue',
      onSubmit: v => {
        const key = BAS.ghKey ? BAS.ghKey(v.repo) : String(v.repo).toLowerCase(); const r = gh[key];
        if (!r) return `Repository not found: ${v.repo}. Push it from Business Application Studio first; MyBTP only knows repositories that you pushed.`;
        const path = String(v.path).replace(/^\/+|\/+$/g, ''); const md = r.files[path + '/SKILL.md'];
        if (!/^skills\/[a-z0-9]+(-[a-z0-9]+)*$/.test(path)) return 'The skill folder must be skills/<skill-slug> with a short, lowercase, hyphenated slug.';
        if (md == null) return `${path}/SKILL.md is not in the pushed repository. Files on GitHub: ${Object.keys(r.files).slice(0, 8).join(', ') || 'none'}.`;
        const fm = SKL.frontmatter(md); if (!fm.name || !fm.description) return 'SKILL.md needs at least a name and a description at the top.';
        if (!v.ok) return 'Confirm that the repository is public and has author and license information.';
        const lic = Object.keys(r.files).find(f => /^(LICENSE|LICENSE\.md|README\.md|package\.json)$/i.test(f));
        const s = { id: uid(), key, owner: r.owner, path, slug: path.split('/').pop(), name: fm.name, desc: fm.description, cls: v.cls, outcome: v.outcome || '', status: 'In review', at: now(), license: lic ? (/LICENSE/i.test(lic) ? 'see LICENSE' : `see ${lic}`) : '', note: 'A maintainer is reviewing the request.' };
        if (!lic) { s.status = 'Changes requested'; s.note = 'Add author and license information to the repository (README.md, LICENSE or package.json), push, and submit again.'; }
        K().subs.push(s); save(); emit('skl-submit', { key, path, slug: s.slug, status: s.status });
        if (s.status === 'In review') setTimeout(() => { s.status = 'Onboarded'; s.note = 'Your skill is in the catalog with the Community trust level.'; save(); emit('skl-onboard', { key, slug: s.slug }); toast(`${s.name} was onboarded to the AI Skills Library`); if (/^#\/skills/.test(location.hash)) render(); }, 5000);
        toast(s.status === 'In review' ? 'Issue created: Register a New Skill' : 'A maintainer requested changes'); render();
      } });
  }

  function bind(root, x) {
    const q = $('#sklQ', root); if (q) { q.addEventListener('input', () => { U.q = q.value; const pos = q.selectionStart; if (/^#\/skills\/item/.test(location.hash)) go(H()); else { render(); const n = $('#sklQ'); if (n) { n.focus(); n.selectionStart = n.selectionEnd = pos; } } }); }
    const segs = { sklKind: 'kind', sklCls: 'cls', sklPub: 'pub' };
    Object.entries(segs).forEach(([id, k]) => { const el = $('#' + id, root); if (el) el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { U[k] = b.dataset.v; render(); } }); });
    const vw = $('#sklView', root); if (vw) vw.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { K().view = b.dataset.v; save(); render(); } });
    const sb = $('#sklSubmit', root); if (sb) sb.addEventListener('click', submitDlg);
    const dk = $('#sklDesk', root); if (dk && x) dk.addEventListener('click', () => confirmDlg('Open Joule Work Desktop?', `This site wants to open <b>Joule Work Desktop</b> to install <b>${esc(titleOf(x))}</b>.`, () => { K().installed.push({ id: x.id, where: 'desktop', at: now() }); save(); emit('skl-install', { id: x.id, slug: slugOf(x), where: 'desktop' }); toast(`${titleOf(x)} is installed in Joule Work Desktop`); render(); }, 'Open Joule Work Desktop'));
    const cp = $('#sklCopy', root); if (cp && x) cp.addEventListener('click', () => { copy(cliCmd(x)); emit('skl-copy', { id: x.id }); });
    const kd = e => { if (e.key === '/' && document.activeElement && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && $('#sklQ')) { e.preventDefault(); $('#sklQ').focus(); } };
    document.removeEventListener('keydown', SKL._kd || (() => {})); SKL._kd = kd; document.addEventListener('keydown', kd);
  }

  function page(ctx) {
    const p = ctx.parts || []; let x = null; let html;
    if (p[0] === 'item') { x = byId(dec(p.slice(1).join('/'))); html = detail(x); if (x) emit('skl-view', { id: x.id }); }
    else html = list();
    return { full: true, cls: 'skl-page', html: `<div class="skl-wrap">${html}</div>`, after: () => bind($('.skl-wrap'), x) };
  }
  Products.skills = { title: 'AI Skills Library', homeHash: H(), page };

  /* ---------- the CLI in the BAS terminal ---------- */
  const SKL = window.SKL = {
    H, all, byId, titleOf, slugOf,
    frontmatter(md) { const t = String(md || '').replace(/\r/g, ''); const m = /^---\n([\s\S]*?)\n---/.exec(t); const body = m ? m[1] : t.split('\n').slice(0, 6).join('\n');
      const get = k => { const r = new RegExp(`^${k}:\\s*(.+)$`, 'mi').exec(body); return r ? r[1].trim().replace(/^['"]|['"]$/g, '') : ''; }; return { name: get('name'), description: get('description') }; },
    findSlug(repo, skill) { const l = all(); const r = String(repo || '').toLowerCase();
      return l.find(x => x.kind === 'skill' && (x.repo || '').toLowerCase() === r && slugOf(x) === skill) || (!repo ? l.find(x => x.kind === 'skill' && slugOf(x) === skill) : null); },
  };
  if (window.BAS) BAS.npxExt = (sp, t, a, io) => {
    const args = a.filter(x => x !== '-y' && x !== '--yes');
    let repo = '', skill = '';
    if (args[0] === 'skills' && args[1] === 'add') { repo = args[2] || ''; const i = args.indexOf('--skill'); skill = i > 0 ? args[i + 1] : ''; if (!repo) { io.errOut('Usage: npx skills add <owner/repo> [--skill <name>]'); return io.fin(false); } }
    else if (/^@sap\/skill-install(@.*)?$/.test(args[0] || '')) { skill = args[1] || ''; if (!skill) { io.errOut('Usage: npx @sap/skill-install <skill-slug>'); return io.fin(false); } }
    else return false;
    const FS = BAS.fs; const ghr = S.gh && S.gh[BAS.ghKey ? BAS.ghKey(repo) : repo.toLowerCase()];
    // your own pushed repository: install straight from GitHub (works before the library onboards it)
    if (ghr) { const sk = Object.keys(ghr.files).filter(f => /^skills\/[^/]+\/SKILL\.md$/.test(f)).map(f => f.split('/')[1]).filter(n => !skill || n === skill);
      if (!sk.length) { io.errOut(`✗ No skills/${skill || '<slug>'}/SKILL.md in ${repo}.`); return io.fin(false); }
      io.out(`◇ Fetching ${repo} from GitHub…`); t.busy = { name: 'npx' };
      setTimeout(() => { sk.forEach(n => { FS.write(sp, `${t.cwd}/.agents/skills/${n}/SKILL.md`, ghr.files[`skills/${n}/SKILL.md`]); K().installed.push({ id: `${ghr.owner}/${ghr.repo}/${n}`, where: 'cli', dir: t.cwd, at: now(), own: true }); emit('skl-install', { id: `${ghr.owner}/${ghr.repo}/${n}`, slug: n, where: 'cli', dir: t.cwd, own: true }); io.out(`◇ Installed ${n} → .agents/skills/${n}/SKILL.md`); });
        io.out(`└ Done. ${sk.length} skill${sk.length === 1 ? '' : 's'} installed.`); save(); BAS.refreshTree && BAS.refreshTree(sp); t.busy = null; io.fin(); }, 900); return; }
    const x = skill ? SKL.findSlug(repo, skill) : null;
    const cands = !skill ? all().filter(y => y.kind === 'skill' && (y.repo || '').toLowerCase() === repo.toLowerCase()) : [];
    if (!x && !cands.length) { io.errOut(`✗ ${skill ? `Skill "${skill}"` : 'No skills'} not found${repo ? ` in ${repo}` : ''}. Check the slug on the skill's page in the AI Skills Library.`); return io.fin(false); }
    const list = x ? [x] : cands; t.busy = { name: 'npx' };
    io.out(`◇ Fetching ${repo || (x.repo || 'SAP/ai-skills-library')} from GitHub…`);
    setTimeout(() => {
      list.forEach(y => { const dir = `${t.cwd}/.agents/skills/${slugOf(y)}`; const gh = S.gh && S.gh[(y.repo || '').toLowerCase()]; const own = gh && gh.files[(y.skillPath || '') + '/SKILL.md'];
        FS.write(sp, dir + '/SKILL.md', own || `---\nname: ${slugOf(y)}\ndescription: ${y.description}\n---\n\n# ${titleOf(y)}\n\nInstalled from ${y.repo}${y.skillPath ? '/' + y.skillPath : ''} (MyBTP keeps the catalog entry only; the full instructions are in the source repository).\n`);
        K().installed.push({ id: y.id, where: 'cli', dir: t.cwd, at: now() }); emit('skl-install', { id: y.id, slug: slugOf(y), where: 'cli', dir: t.cwd }); io.out(`◇ Installed ${slugOf(y)} → .agents/skills/${slugOf(y)}/SKILL.md`); });
      io.out(`└ Done. ${list.length} skill${list.length === 1 ? '' : 's'} installed. Your AI assistant picks ${list.length === 1 ? 'it' : 'them'} up from .agents/skills.`);
      save(); BAS.refreshTree && BAS.refreshTree(sp); t.busy = null; io.fin();
    }, 900);
  };
})();
