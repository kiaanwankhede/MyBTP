/* SAP Business Application Studio: Dev Space Manager (create, edit extensions, start, stop, delete, download) and the
   Code-OSS based IDE of a dev space: menu bar, activity bar (Explorer, Search, Source Control, Run and Debug, Extensions,
   Cloud Foundry, Guide Center), editor tabs with Get Started page, Template Wizard (CAP Project, Basic Multitarget
   Application), .http files with Send Request, an application preview tab, the bottom panel (Problems, Output,
   Terminal) and the status bar. Command palette with F1 / Ctrl+Shift+P.
   Sources: SAP Help "SAP Business Application Studio" (Working in the Dev Space Manager, Dev Space Types, Full Stack
   Cloud Application, Get Started, Template Wizard, Guide Center, Terminal, Command Palette, Problems View, Cloud
   Foundry Tools, Run Configurations, Git view), screenshot of the Get Started page in SAP Help. */
'use strict';
(function () {
  const C = window.Cockpit;
  const BAS = window.BAS; const FS = BAS.fs; const T = BAS.term; const PROJ = BAS.PROJ; const HOME = BAS.HOME;
  const I = (n, c = '', t = '') => `<ui5-icon name="${n}" class="${c}" ${t ? `title="${esc(t)}"` : ''}></ui5-icon>`;
  const H = (...p) => '#/bas' + (p.length ? '/' + p.map(encodeURIComponent).join('/') : '');
  BAS.H = H;
  const TYPES = [
    { k: 'Full Stack Cloud Application', icon: 'cloud', d: 'Build business services and business applications and extend SAP S/4HANA using SAP Cloud Application Programming Model (CAP), SAP Fiori, and Java or Node.js.', ext: ['Basic Tools', 'CDS Graphical Modeler', 'CAP Tools', 'Fiori Freestyle Tools', 'SAP HANA Database Explorer', 'Java Tools', 'MTA Tools', 'SAP Fiori Tools', 'Service Center', 'SAPUI5 Layout Editor & Extensibility'] },
    { k: 'SAP Fiori', icon: 'sap-ui5', d: 'Develop SAP Fiori applications and SAPUI5 adaptation projects.', ext: ['Basic Tools', 'SAP Fiori Tools', 'Fiori Freestyle Tools', 'MTA Tools', 'Service Center', 'SAPUI5 Layout Editor & Extensibility', 'HTML5 Runner'] },
    { k: 'Full-Stack Application Using Productivity Tools', icon: 'puzzle', d: 'Develop full-stack applications with low-code tools (Storyboard, graphical editors).', ext: ['Basic Tools', 'Low-Code Development Tools', 'CAP Tools', 'SAP Fiori Tools', 'MTA Tools'] },
    { k: 'Full-Stack ABAP Application', icon: 'developer-settings', d: 'Develop ABAP RAP-based applications.', ext: ['Basic Tools', 'ABAP Development Tools', 'SAP Fiori Tools', 'Service Center'] },
    { k: 'SAP HANA Native Application', icon: 'database', d: 'Develop SAP HANA native applications with calculation views and HDI containers.', ext: ['Basic Tools', 'SAP HANA Tools', 'SAP HANA Database Explorer', 'MTA Tools', 'SAP HANA Calculation View Editor'] },
    { k: 'SAP Mobile Application', icon: 'iphone-2', d: 'Develop mobile apps with the Mobile Development Kit.', ext: ['Basic Tools', 'Mobile Development Kit', 'SAP Fiori Tools', 'MTA Tools'] },
  ];
  const ADD_EXT = ['Development Tools for SAP Build Work Zone', 'HTML5 Application Template', 'HTML5 Runner', 'SAP Business Application Studio Extension Development', 'Workflow Management', 'Java Tools', 'Python Tools', 'SAP HANA Calculation View Editor', 'Launchpad Module', 'SAP Fiori Tools - Adaptation Projects'];
  const typeOf = k => TYPES.find(t => t.k === k || (k === 'Full-Stack Cloud Application' && t.k === 'Full Stack Cloud Application')) || TYPES[0];
  BAS.TYPES = TYPES;

  /* ---------- state ---------- */
  const spaces = () => { SB.ensure(); const b = S.build; b.devSpaces.forEach((s, i) => { if (!s.id) s.id = 'ws-' + (s.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || i) + '-' + uid().slice(0, 5); if (s.kind === 'Full-Stack Cloud Application') s.kind = 'Full Stack Cloud Application'; s.ext = s.ext || []; s.created = s.created || '2026-10-03T09:20:00Z'; }); return b.devSpaces; };
  const spOf = id => spaces().find(s => s.id === id || s.name === id);
  BAS.spaces = spaces; BAS.spOf = spOf;
  // first open: build the file system from the dev space's projects
  function ensureFs(sp) {
    if (sp.fs) return;
    sp.fs = {}; sp.dirs = {}; FS.mkdir(sp, PROJ); sp.nm = {}; sp.terms = []; sp.cf = {}; sp.git = {};
    sp.ui = { tabs: [{ k: 'start', id: 'start' }], cur: 'start', side: 'explorer', open: {}, panel: 'terminal', panelOpen: true, buf: {} };
    const lobby = (S.build.projects || []).filter(p => p.devSpace === sp.name);
    const names = new Set([...(sp.projects || []), ...lobby.map(p => p.name)]);
    names.forEach(n => {
      const slug = n.toLowerCase().replace(/[^a-z0-9-]+/g, '-'); const root = PROJ + '/' + slug; const lp = lobby.find(p => p.name === n);
      if (lp && lp.files) { Object.entries(lp.files).forEach(([f, c]) => FS.write(sp, root + '/' + f, c)); }
      else if (/fiori|manage-products/i.test(sp.kind + n) && !/Full Stack/.test(sp.kind)) { FS.write(sp, root + '/webapp/manifest.json', JSON.stringify({ 'sap.app': { id: slug, type: 'application', title: n } }, null, 2)); FS.write(sp, root + '/package.json', JSON.stringify({ name: slug, version: '0.0.1', devDependencies: { '@sap/ux-ui5-tooling': '1' } }, null, 2)); }
      else { BAS.capInit(sp, root, slug); if (slug === 'bookshop') BAS.capAdd(sp, root, 'sample', () => {}); else { FS.write(sp, root + '/db/schema.cds', `namespace ${slug.replace(/-/g, '.')};\n\nusing { cuid, managed } from '@sap/cds/common';\n\nentity Items : cuid, managed {\n  title       : String(100);\n  description : String(1000);\n  status      : String(20) default 'New';\n}\n`); FS.write(sp, root + '/srv/service.cds', `using { ${slug.replace(/-/g, '.')} as db } from '../db/schema';\n\nservice ${n.replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => c ? c.toUpperCase() : '').replace(/^./, c => c.toUpperCase())}Service {\n  entity Items as projection on db.Items;\n}\n`); } }
      const pkg = BAS.pkgOf(sp, root); if (pkg) { sp.nm[root] = Object.fromEntries(Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) }).map(k => [k, 'x'])); FS.mkdir(sp, root + '/node_modules'); }
      sp.ui.open[root] = false;
    });
    T.newTerm(sp, PROJ);
  }
  BAS.ensureFs = ensureFs;
  const UIX = {}; // per page load: { [spId]: { quick, palette, notif } }
  const ux = sp => (UIX[sp.id] = UIX[sp.id] || { notif: [] });

  /* ---------- Dev Space Manager ---------- */
  function manager() {
    const list = spaces(); const q = (UIX.mq || '').toLowerCase();
    const rows = list.filter(s => !q || (s.name + s.kind).toLowerCase().includes(q)).map(s => {
      const st = s.status || 'STOPPED'; const ty = typeOf(s.kind);
      return `<div class="bx-dsrow" data-id="${esc(s.id)}"><div class="bx-dsst ${st.toLowerCase()}">${I(st === 'RUNNING' ? 'sys-enter-2' : st === 'STARTING' || st === 'STOPPING' ? 'pending' : 'stop')}<span>${st}</span></div>
        <div class="bx-dsname"><a ${st === 'RUNNING' ? `href="${H(s.id)}"` : ''} class="${st === 'RUNNING' ? '' : 'off'}" title="${st === 'RUNNING' ? 'Open the dev space' : 'Start the dev space to open it'}">${esc(s.name)}</a><div class="muted small">${I(ty.icon)} ${esc(ty.k)}${(s.ext || []).length ? ` · ${s.ext.length} additional extension${s.ext.length === 1 ? '' : 's'}` : ''}</div></div>
        <div class="bx-dsact">${st === 'RUNNING' ? `<ui5-button design="Transparent" icon="stop" tooltip="Stop" data-cb="${cb(() => trans(s, 'STOPPING', 'STOPPED'))}"></ui5-button>` : st === 'STOPPED' ? `<ui5-button design="Transparent" icon="media-play" tooltip="Start" data-cb="${cb(() => trans(s, 'STARTING', 'RUNNING'))}"></ui5-button>` : ''}
          <ui5-button design="Transparent" icon="edit" tooltip="${st === 'STOPPED' ? 'Edit' : 'Stop the dev space to edit it'}" ${st === 'STOPPED' ? '' : 'disabled'} data-cb="${cb(() => go(H('manager', 'edit', s.id)))}"></ui5-button>
          <ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => confirmDlg('Delete Dev Space', `Are you sure you want to delete <b>${esc(s.name)}</b>? All its content (projects, settings) is deleted and can't be recovered. Back up your projects to Git first.`, () => { S.build.devSpaces.splice(S.build.devSpaces.indexOf(s), 1); commit('Dev space deleted'); }, 'Delete', true))}"></ui5-button>
          <ui5-button design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => showMenu(el, [{ label: 'Download', icon: 'download', disabled: st !== 'RUNNING', fn: () => download(s) }, { label: 'Copy Dev Space ID', icon: 'copy', fn: () => copy(s.id) }]))}"></ui5-button></div></div>`;
    }).join('') || `<div class="bx-empty">${illus('NoData', 'No dev spaces', 'Create a dev space to start developing.')}</div>`;
    return `<div class="bx-mgr"><div class="bx-mgrh"><h1>Dev Space Manager</h1><span class="muted">SAP Business Application Studio</span></div>
      <div class="bx-mgrtb"><b>Dev Spaces (${list.length})</b><span class="grow"></span><ui5-input id="bxMq" placeholder="Search" value="${esc(UIX.mq || '')}" show-clear-icon><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-button design="Emphasized" id="bxCreate" data-cb="${cb(() => go(H('manager', 'create')))}">Create Dev Space</ui5-button></div>
      <div class="bx-dslist" id="bxDsList">${rows}</div>
      ${learn('A <b>dev space</b> is your own cloud machine with the tools of one development scenario. <b>Full Stack Cloud Application</b> brings CAP Tools, MTA Tools (cf CLI, MultiApps plugin, Cloud MTA Build Tool) and the SAP HANA Database Explorer extension. A running dev space uses resources; it stops after idle time, and its files stay.', 'docs')}</div>`;
  }
  function trans(s, mid, end) { s.status = mid; commit(); setTimeout(() => { s.status = end; if (end === 'RUNNING') { ensureFs(s); } commit(end === 'RUNNING' ? `${s.name} is running` : `${s.name} is stopped`); }, 1600); }
  function download(s) { ensureFs(s); const text = Object.entries(s.fs).map(([f, c]) => `===== ${f}\n${c}`).join('\n'); const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([text])); l.download = `${s.name}-content.txt`; l.click(); toast('Download started'); }
  function spaceForm(edit) {
    const s = edit ? spOf(edit) : null; const v = UIX.form = UIX.form && UIX.form.for === (edit || 'new') ? UIX.form : { for: edit || 'new', name: s ? s.name : '', kind: s ? typeOf(s.kind).k : TYPES[0].k, ext: s ? [...(s.ext || [])] : [] };
    const ty = typeOf(v.kind); const nameErr = !v.name ? '' : !/^[A-Za-z0-9_]{1,40}$/.test(v.name) ? 'Use only letters, digits and underscores (max 40).' : (!s || s.name !== v.name) && spaces().some(x => x.name === v.name) ? 'A dev space with this name exists.' : '';
    return `<div class="bx-mgr"><div class="bx-mgrh"><h1>${s ? `Edit Dev Space ${esc(s.name)}` : 'Create a New Dev Space'}</h1></div>
      <div class="bx-form"><ui5-label required show-colon>Dev Space Name</ui5-label><ui5-input id="bxName" value="${esc(v.name)}" ${s ? 'readonly' : ''} placeholder="Enter a name" ${nameErr ? 'value-state="Negative"' : ''}>${nameErr ? `<div slot="valueStateMessage">${esc(nameErr)}</div>` : ''}</ui5-input>
        <h3>Select what type of application you want to create:</h3><div class="bx-types">${TYPES.map(t => `<label class="bx-type ${v.kind === t.k ? 'on' : ''} ${s ? 'ro' : ''}" data-k="${esc(t.k)}"><ui5-radio-button name="bxType" ${v.kind === t.k ? 'checked' : ''} ${s ? 'disabled' : ''}></ui5-radio-button><div><b>${esc(t.k)}</b><div class="small muted">${esc(t.d)}</div></div></label>`).join('')}</div>
        <div class="bx-ext2"><div><h4>SAP Predefined Extensions</h4>${ty.ext.map(e => `<div class="bx-exti">${I('accept')} ${esc(e)}</div>`).join('')}</div>
          <div><h4>Additional SAP Extensions</h4>${ADD_EXT.filter(e => !ty.ext.includes(e)).map(e => `<ui5-checkbox class="bx-extc" text="${esc(e)}" data-e="${esc(e)}" ${v.ext.includes(e) ? 'checked' : ''}></ui5-checkbox>`).join('')}</div></div>
        <div class="bx-fbar"><ui5-button design="Emphasized" id="bxSave" ${v.name && !nameErr ? '' : 'disabled'} data-cb="${cb(() => {
          if (s) { s.ext = v.ext; UIX.form = null; commit('Changes saved'); go(H('manager')); return; }
          S.build.devSpaces.push({ id: 'ws-' + v.name.toLowerCase().replace(/[^a-z0-9]+/g, '') + '-' + uid().slice(0, 5), name: v.name, kind: v.kind, ext: v.ext, status: 'STARTING', projects: [], created: now() });
          const ns = S.build.devSpaces[S.build.devSpaces.length - 1]; UIX.form = null; commit('Creating dev space'); go(H('manager'));
          setTimeout(() => { ns.status = 'RUNNING'; ensureFs(ns); commit(`${ns.name} is running`); }, 2500); })}">${s ? 'Save Changes' : 'Create Dev Space'}</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { UIX.form = null; go(H('manager')); })}">Cancel</ui5-button></div></div></div>`;
  }

  /* ---------- IDE ---------- */
  const tabTitle = (sp, tb) => tb.title ? tb.title : tb.k === 'start' ? 'Get Started' : tb.k === 'wizard' ? 'Template Wizard' : tb.k === 'guide' ? 'Guide Center' : tb.k === 'preview' ? `Preview: ${tb.url.replace(/^https?:\/\//, '')}` : tb.k === 'resp' ? `Response(${tb.ms || 0}ms)` : tb.k === 'ext' ? 'Extensions' : tb.path.split('/').pop();
  const tabIcon = tb => tb.icon ? tb.icon : tb.k === 'start' ? 'home' : tb.k === 'wizard' ? 'create-form' : tb.k === 'guide' ? 'learning-assistant' : tb.k === 'preview' ? 'internet-browser' : tb.k === 'resp' ? 'response' : fileIcon(tb.path || '');
  function fileIcon(p) { if (/\.ipynb$/.test(p)) return 'notes'; if (/\.py$/.test(p)) return 'syntax'; if (/\.cds$/.test(p)) return 'database'; if (/\.js$|\.mjs$|\.ts$/.test(p)) return 'syntax'; if (/\.json$/.test(p)) return 'source-code'; if (/\.ya?ml$/.test(p)) return 'list'; if (/\.md$/.test(p)) return 'hint'; if (/\.csv$/.test(p)) return 'table-view'; if (/\.http$/.test(p)) return 'world'; if (/\.mtar$/.test(p)) return 'shipping-status'; if (/^\./.test(p.split('/').pop())) return 'settings'; return 'document-text'; }
  BAS.openFile = (sp, path) => { const ui = sp.ui; let tb = ui.tabs.find(x => x.k === 'file' && x.path === path); if (!tb) { tb = { k: 'file', id: 'f' + uid(), path }; ui.tabs.push(tb); } ui.cur = tb.id; save(); render(); };
  const openTab = (sp, tb, key) => { const ui = sp.ui; let ex = key && ui.tabs.find(x => x.key === key); if (!ex) { ex = Object.assign({ id: 'x' + uid(), key }, tb); ui.tabs.push(ex); } else Object.assign(ex, tb); ui.cur = ex.id; save(); render(); return ex; };
  BAS.openTab = openTab; BAS.wizardOpen = sp => openTab(sp, { k: 'wizard', step: 0, w: null }, 'wizard');
  const closeTab = (sp, tb) => { const ui = sp.ui; if (tb.k === 'file' && ui.buf[tb.path] !== undefined && ui.buf[tb.path] !== sp.fs[tb.path]) { confirmDlg('Unsaved Changes', `Do you want to save the changes you made to ${esc(tb.path.split('/').pop())}?`, () => { saveFile(sp, tb.path); doClose(); }, 'Save'); return; } doClose(); function doClose() { delete ui.buf[tb.path]; const i = ui.tabs.indexOf(tb); ui.tabs.splice(i, 1); if (ui.cur === tb.id) ui.cur = (ui.tabs[i] || ui.tabs[i - 1] || {}).id; save(); render(); } };
  function saveFile(sp, path) { const b = sp.ui.buf[path]; if (b === undefined) return; FS.write(sp, path, b); delete sp.ui.buf[path]; save(); BAS.onSave(sp, path); }
  BAS.saveFile = saveFile;

  // explorer tree
  function tree(sp) {
    const ui = sp.ui; const walk = (dir, depth) => FS.list(sp, dir).filter(([n]) => n !== 'node_modules' || ui.showNm).map(([n, k]) => {
      const p = dir + '/' + n; const pad = `style="padding-left:${depth * 12 + 6}px"`;
      if (k === 'dir') { const open = ui.open[p] === true; return `<div class="bx-tn dir ${ui.sel === p ? 'sel' : ''}" data-p="${esc(p)}" data-k="dir" ${pad}>${I(open ? 'navigation-down-arrow' : 'navigation-right-arrow', 'tw')}<span>${esc(n)}</span></div>${open ? walk(p, depth + 1) : ''}`; }
      const dirty = ui.buf[p] !== undefined && ui.buf[p] !== sp.fs[p]; const ch = gitMark(sp, p);
      return `<div class="bx-tn file ${ui.sel === p ? 'sel' : ''} ${ch ? 'g' + ch : ''}" data-p="${esc(p)}" data-k="file" ${pad}>${I(fileIcon(n), 'fi')}<span>${esc(n)}</span>${dirty ? '<i class="bx-dot"></i>' : ''}${ch ? `<em class="bx-gm">${ch}</em>` : ''}</div>`;
    }).join('');
    return walk(PROJ, 0) || `<div class="bx-pad small muted">The projects folder is empty. Create a project from the Get Started page, or run cds init in the terminal.</div>`;
  }
  function gitMark(sp, p) { const root = FS.projectOf(sp, p); if (!root || !sp.git || !sp.git[root]) return ''; const rel = p.slice(root.length + 1); const c = BAS.gitChanges(sp, root).find(x => x.f === rel); return c ? (c.k === 'A' ? 'U' : c.k) : ''; }
  function treeMenu(sp, el, p, kind) {
    const dir = kind === 'dir' ? p : p.replace(/\/[^/]*$/, '');
    showMenu(el, [{ label: 'New File...', icon: 'add-document', fn: () => newItem(sp, dir, 'file') }, { label: 'New Folder...', icon: 'add-folder', fn: () => newItem(sp, dir, 'dir') }, { label: 'Upload...', icon: 'upload', fn: () => BAS.upload(sp, dir) }, null,
      { label: 'Open in Integrated Terminal', icon: 'command-line-interfaces', fn: () => { const t = T.newTerm(sp, dir); sp.ui.panelOpen = true; sp.ui.panel = 'terminal'; save(); render(); } },
      ...(kind === 'file' && /\.mtar$/.test(p) ? [{ label: 'Deploy MTA Archive', icon: 'upload-to-cloud', fn: () => termRun(sp, `cf deploy ${p.replace(FS.projectOf(sp, p) + '/', '')}`, FS.projectOf(sp, p)) }] : []),
      ...(kind === 'file' && /mta\.yaml$/.test(p) ? [{ label: 'Build MTA Project', icon: 'wrench', fn: () => termRun(sp, 'mbt build', p.replace(/\/mta\.yaml$/, '')) }] : []),
      null, { label: 'Copy Path', icon: 'copy', fn: () => copy(p) }, { label: 'Rename...', icon: 'edit', fn: () => form({ title: 'Rename', size: 'sm', values: { n: p.split('/').pop() }, fields: [{ name: 'n', label: 'New name', req: true }], submit: 'OK', onSubmit: v => { const np = p.replace(/[^/]*$/, v.n); if (FS.isFile(sp, np) || (FS.isDir(sp, np) && np !== p)) return `A file or folder ${v.n} already exists at this location.`; FS.mv(sp, p, np); sp.ui.tabs.forEach(tb => { if (tb.path && (tb.path === p || tb.path.startsWith(p + '/'))) tb.path = np + tb.path.slice(p.length); }); commit(); } }) },
      { label: 'Delete', icon: 'delete', fn: () => confirmDlg('Delete', `Are you sure you want to delete '${esc(p.split('/').pop())}'${kind === 'dir' ? ' and its contents' : ''}? You can't undo this.`, () => { FS.rm(sp, p); sp.ui.tabs = sp.ui.tabs.filter(tb => !(tb.path && (tb.path === p || tb.path.startsWith(p + '/')))); if (!sp.ui.tabs.some(tb => tb.id === sp.ui.cur)) sp.ui.cur = (sp.ui.tabs[0] || {}).id; commit(); }, 'Delete', true) }]);
  }
  function newItem(sp, dir, kind) {
    form({ title: kind === 'file' ? 'New File' : 'New Folder', size: 'sm', intro: `In ${esc(dir.replace(HOME, '~'))}`, fields: [{ name: 'n', label: kind === 'file' ? 'File name' : 'Folder name', req: true, hint: kind === 'file' ? 'You can include folders, for example srv/ai-service.js' : '' }], submit: 'OK',
      onSubmit: v => { const p = FS.resolve(dir, v.n); if (FS.isFile(sp, p) || FS.isDir(sp, p)) return `A file or folder ${v.n} already exists at this location.`; if (kind === 'file') { FS.write(sp, p, ''); sp.ui.open[dir] = true; save(); BAS.openFile(sp, p); } else { FS.mkdir(sp, p); sp.ui.open[dir] = true; commit(); } } });
  }
  function termRun(sp, cmd, cwd) { let t = (sp.terms || []).find(x => x.id === sp.curTerm && !x.busy && !x.ask); if (!t) t = T.newTerm(sp, cwd || PROJ); if (cwd) t.cwd = cwd; sp.curTerm = t.id; sp.ui.panelOpen = true; sp.ui.panel = 'terminal'; save(); render(); setTimeout(() => T.run(sp, t, cmd), 50); }
  BAS.termRun = termRun;
  // Explorer > Upload...: files from the computer into the dev space (binary files up to 400 KB are kept as base64)
  BAS.upload = (sp, dir) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.id = 'bxUpload'; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.addEventListener('change', async () => { const done = []; for (const f of inp.files) { const buf = new Uint8Array(await f.arrayBuffer()); const bin = buf.includes(0) || /\.(png|jpe?g|gif|mp3|wav|mp4|mov|pdf|xlsx)$/i.test(f.name); if (bin && buf.length > 400000) { toast(`${f.name}: binary files over 400 KB cannot be stored in this practice dev space`); continue; } FS.write(sp, dir + '/' + f.name, bin ? BAS.binOf(buf) : new TextDecoder().decode(buf)); done.push(f.name); }
      inp.remove(); if (done.length) { sp.ui.open[dir] = true; save(); render(); toast(`Uploaded ${done.join(', ')} to ${dir.replace(HOME, '~')}`); if (window.PR) PR.emit('bas-upload', { dir, files: done }); } });
    inp.click();
  };

  // side views
  function sideView(sp) {
    const ui = sp.ui; const v = ui.side;
    if (BAS.sideMore && BAS.sideMore[v]) return BAS.sideMore[v](sp);
    if (v === 'explorer') return `<div class="bx-sh"><span>EXPLORER</span><span class="grow"></span>${[['add-document', 'New File...', () => newItem(sp, ui.sel && FS.isDir(sp, ui.sel) && !FS.isFile(sp, ui.sel) ? ui.sel : ui.sel ? ui.sel.replace(/\/[^/]*$/, '') : PROJ, 'file')], ['add-folder', 'New Folder...', () => newItem(sp, ui.sel && FS.isDir(sp, ui.sel) && !FS.isFile(sp, ui.sel) ? ui.sel : PROJ, 'dir')], ['refresh', 'Refresh Explorer', () => render()], ['collapse-all', 'Collapse Folders in Explorer', () => { ui.open = {}; save(); render(); }]].map(([ic, tt, fn]) => `<ui5-button design="Transparent" icon="${ic}" tooltip="${tt}" data-cb="${cb(fn)}"></ui5-button>`).join('')}</div>
      <div class="bx-sec">${I('navigation-down-arrow')} PROJECTS (WORKSPACE)</div><div class="bx-tree" id="bxTree">${tree(sp)}</div>`;
    if (v === 'search') { const q = ui.q || ''; let res = ''; if (q.length > 1) { const hits = []; Object.entries(sp.fs).forEach(([f, c]) => { if (/\/node_modules\//.test(f)) return; String(c).split('\n').forEach((l, i) => { if (l.toLowerCase().includes(q.toLowerCase())) hits.push({ f, i, l }); }); }); const byF = {}; hits.forEach(h => (byF[h.f] = byF[h.f] || []).push(h)); res = `<div class="small muted bx-pad">${hits.length} result${hits.length === 1 ? '' : 's'} in ${Object.keys(byF).length} file${Object.keys(byF).length === 1 ? '' : 's'}</div>` + Object.entries(byF).slice(0, 40).map(([f, hs]) => `<div class="bx-sf">${I(fileIcon(f))}<b>${esc(f.split('/').pop())}</b><span class="muted small">${esc(f.replace(PROJ + '/', '').replace(/\/[^/]*$/, ''))}</span></div>${hs.slice(0, 8).map(h => `<div class="bx-sl" data-cb="${cb(() => { BAS.openFile(sp, f); ui.gotoLine = h.i; })}">${esc(h.l.trim().slice(0, 80))}</div>`).join('')}`).join(''); }
      return `<div class="bx-sh"><span>SEARCH</span></div><div class="bx-pad"><ui5-input id="bxQ" placeholder="Search" value="${esc(q)}" show-clear-icon></ui5-input></div><div class="bx-sres">${res}</div>`; }
    if (v === 'scm') {
      const roots = Object.keys(sp.git || {}); const projs = FS.list(sp, PROJ).filter(([, k]) => k === 'dir').map(([n]) => PROJ + '/' + n);
      return `<div class="bx-sh"><span>SOURCE CONTROL</span></div>${roots.length ? roots.map(r => { const ch = BAS.gitChanges(sp, r); const g = sp.git[r]; return `<div class="bx-sec">${I('navigation-down-arrow')} ${esc(r.split('/').pop().toUpperCase())} <span class="muted small">${esc(g.branch)}</span></div>
        <div class="bx-pad"><ui5-textarea class="bx-cmsg" data-r="${esc(r)}" rows="2" placeholder="Message (Ctrl+Enter to commit on '${esc(g.branch)}')"></ui5-textarea><ui5-button design="Emphasized" class="bx-commit" style="width:100%" data-cb="${cb(() => { const ta = $(`.bx-cmsg[data-r="${r}"]`); const m = ta && ta.value.trim(); if (!m) { toast('Enter a commit message'); return; } if (!ch.length) { toast('There are no changes to commit.'); return; } ch.forEach(x => { if (x.k === 'D') delete g.base[x.f]; else g.base[x.f] = sp.fs[r + '/' + x.f]; }); g.commits.unshift({ id: uid() + uid().slice(0, 4), msg: m, at: now(), n: ch.length }); g.staged = {}; commit(`Committed ${ch.length} file(s)`); })}">${I('accept')} Commit</ui5-button></div>
        <div class="bx-sec small">Changes <span class="bx-cnt">${ch.length}</span></div>${ch.map(x => `<div class="bx-tn file g${x.k === 'A' ? 'U' : x.k}" style="padding-left:18px" data-cb="${cb(() => { if (x.k !== 'D') BAS.openFile(sp, r + '/' + x.f); })}">${I(fileIcon(x.f), 'fi')}<span>${esc(x.f.split('/').pop())}</span><span class="muted small">${esc(x.f.includes('/') ? x.f.replace(/\/[^/]*$/, '') : '')}</span><em class="bx-gm">${x.k === 'A' ? 'U' : x.k}</em></div>`).join('')}
        ${g.commits.length ? `<div class="bx-sec small">Commits</div>${g.commits.slice(0, 8).map(c => `<div class="bx-cm">${I('accept')} ${esc(c.msg)} <span class="muted small">${esc(c.id.slice(0, 7))}</span></div>`).join('')}` : ''}`; }).join('') :
        `<div class="bx-pad small">The folders of this dev space have no Git repository.<br><br>${projs.map(p => `<ui5-button design="Emphasized" style="width:100%;margin-bottom:.4rem" data-cb="${cb(() => { sp.git[p] = { branch: 'main', commits: [], base: {}, staged: {} }; FS.mkdir(sp, p + '/.git'); commit('Repository initialized'); })}">Initialize Repository: ${esc(p.split('/').pop())}</ui5-button>`).join('')}<p class="muted">You can also clone a repository from the Get Started page, or run git init in the terminal.</p></div>`}`;
    }
    if (v === 'run') {
      sp.runCfgs = sp.runCfgs || [];
      const projs = FS.list(sp, PROJ).filter(([n, k]) => k === 'dir' && FS.isFile(sp, PROJ + '/' + n + '/package.json')).map(([n]) => n);
      return `<div class="bx-sh"><span>RUN CONFIGURATIONS</span><span class="grow"></span><ui5-button design="Transparent" icon="add" tooltip="Create Configuration" id="bxNewRun" data-cb="${cb(() => form({ title: 'Create Run Configuration', size: 'sm', fields: [{ name: 'p', label: 'Select the project', type: 'select', req: true, options: projs }, { name: 'prof', label: 'Profile', type: 'select', placeholder: false, options: [{ v: 'development', l: 'development (local, in-memory database)' }, { v: 'hybrid', l: 'hybrid (cloud service bindings from cds bind)' }] }, { name: 'n', label: 'Name', value: v2 => v2.p ? `Run ${v2.p}` : '' }], submit: 'Create', onSubmit: v2 => { sp.runCfgs.push({ id: uid(), name: v2.n || `Run ${v2.p}`, p: v2.p, prof: v2.prof }); commit('Run configuration created'); } }))}"></ui5-button></div>
        ${sp.runCfgs.map(r => { const running = BAS.servers(sp).some(s => s.root === PROJ + '/' + r.p); return `<div class="bx-rc">${I('process')}<div><b>${esc(r.name)}</b><div class="small muted">${esc(r.p)} · ${esc(r.prof)}</div></div><span class="grow"></span>${running ? `<ui5-button design="Transparent" icon="stop" tooltip="Stop" data-cb="${cb(() => { const s = BAS.servers(sp).find(x => x.root === PROJ + '/' + r.p); if (s) BAS.stopServer(sp, s.port); render(); })}"></ui5-button>` : `<ui5-button design="Transparent" icon="media-play" class="bx-run" tooltip="Run Module" data-cb="${cb(() => termRun(sp, `cds watch${r.prof === 'hybrid' ? ' --profile hybrid' : ''}`, PROJ + '/' + r.p))}"></ui5-button>`}<ui5-button design="Transparent" icon="delete" tooltip="Delete" data-cb="${cb(() => { sp.runCfgs.splice(sp.runCfgs.indexOf(r), 1); commit(); })}"></ui5-button></div>`; }).join('') || `<div class="bx-pad small muted">No run configurations. Choose ${I('add')} to create one for a CAP project; it runs cds watch with the profile you pick.</div>`}
        <div class="bx-sec small">Running</div>${BAS.servers(sp).map(s => `<div class="bx-rc">${I('sys-enter-2', 'ok')}<div><b>${esc(s.root.split('/').pop())}</b><div class="small muted">port ${s.port} · ${esc(s.profile)}</div></div><span class="grow"></span><ui5-button design="Transparent" icon="internet-browser" tooltip="Open in a New Tab" data-cb="${cb(() => BAS.preview(sp, `http://localhost:${s.port}/`))}"></ui5-button></div>`).join('') || '<div class="bx-pad small muted">Nothing is running.</div>'}`;
    }
    if (v === 'ext') { const ty = typeOf(sp.kind); return `<div class="bx-sh"><span>EXTENSIONS</span></div><div class="bx-sec small">${I('navigation-down-arrow')} INSTALLED</div>${[...ty.ext, ...(sp.ext || [])].map(e => `<div class="bx-ex">${I('puzzle')}<div><b>${esc(e)}</b><div class="small muted">${ty.ext.includes(e) ? 'SAP predefined extension' : 'Additional SAP extension'}</div></div></div>`).join('')}<div class="bx-pad small muted">Add or remove additional SAP extensions in the Dev Space Manager (the dev space must be stopped).</div>${BAS.extMore ? BAS.extMore(sp) : ''}`; }
    if (v === 'cf') {
      const { c, sa, space } = BAS.cfTarget(sp);
      return `<div class="bx-sh"><span>CLOUD FOUNDRY: TARGETS</span><span class="grow"></span><ui5-button design="Transparent" icon="add" tooltip="Create a Cloud Foundry target" data-cb="${cb(() => cfLoginDlg(sp))}"></ui5-button><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(() => render())}"></ui5-button></div>
        ${c.user && sa ? `<div class="bx-tn dir" style="padding-left:6px">${I('navigation-down-arrow', 'tw')}${I('cloud', 'fi')}<span><b>${esc(c.org)}</b> / ${esc(c.space || '-')}</span><span class="muted small">(current)</span></div>
          <div class="bx-tn dir" style="padding-left:22px">${I('navigation-down-arrow', 'tw')}<span>Services</span></div>${sa.insts.filter(i => !i.space || i.space === c.space).map(i => `<div class="bx-tn file" style="padding-left:40px" title="${esc(i.svc)} · ${esc(i.plan)}">${I('connected', 'fi')}<span>${esc(i.name)}</span><span class="muted small">${esc(i.svc)}</span></div>`).join('')}
          <div class="bx-tn dir" style="padding-left:22px">${I('navigation-down-arrow', 'tw')}<span>Applications</span></div>${space ? (C.cfEnsure(sa), space.apps.map(ap => `<div class="bx-tn file" style="padding-left:40px">${I(ap.state === 'Started' ? 'sys-enter-2' : 'stop', 'fi ' + (ap.state === 'Started' ? 'ok' : ''))}<span>${esc(ap.name)}</span></div>`).join('') || '<div class="bx-pad small muted" style="padding-left:40px">No applications</div>') : ''}` :
          `<div class="bx-pad small">${c.user ? 'No org and space targeted.' : 'You are not logged in to Cloud Foundry.'}<br><br><ui5-button design="Emphasized" style="width:100%" id="bxCfLogin" data-cb="${cb(() => cfLoginDlg(sp))}">${c.user ? 'Set Cloud Foundry Target' : 'Log in to Cloud Foundry'}</ui5-button></div>`}`;
    }
    if (v === 'guide') return `<div class="bx-sh"><span>GUIDE CENTER</span></div>${BAS.GUIDES.map(g => `<div class="bx-gi" data-cb="${cb(() => openTab(sp, { k: 'guide', g: g.id }, 'guide'))}">${I('learning-assistant')}<div><b>${esc(g.title)}</b><div class="small muted">${g.steps.length} steps</div></div></div>`).join('')}`;
    return '';
  }
  // Cloud Foundry login dialog (CF: Login to Cloud Foundry)
  function cfLoginDlg(sp) {
    sp.cf = sp.cf || {}; const apis = [...new Set(S.subaccounts.filter(sa => sa.cf && sa.cf.api).map(sa => sa.cf.api))];
    const code = uid().slice(0, 10).toUpperCase();
    form({ title: 'Cloud Foundry Sign In and Targets', size: 'wide', values: { api: sp.cf.api || apis[0] || '', how: 'sso' },
      fields: [{ name: 'api', label: 'Cloud Foundry Endpoint', req: true, type: 'select', placeholder: false, options: apis, hint: 'The API endpoint of the Cloud Foundry environment (cockpit › subaccount › Overview).' },
        { name: 'how', label: 'Authentication Method', type: 'radio', options: [{ v: 'sso', l: 'SSO Passcode' }, { v: 'cred', l: 'Credentials' }] },
        { name: 'sso', type: 'html', show: v => v.how === 'sso', html: v => `<p class="small">Open a new browser page to generate your SSO passcode: <a href="javascript:void 0" class="bx-passlink" data-code="${code}">${esc(String(v.api).replace('://api.', '://login.'))}/passcode</a></p>` },
        { name: 'pass', label: 'SSO Passcode', show: v => v.how === 'sso', req: true },
        { name: 'email', label: 'Email', show: v => v.how === 'cred', value: S.me.email }, { name: 'pwd', label: 'Password', type: 'password', show: v => v.how === 'cred' },
        { name: 'org', label: 'Cloud Foundry Organization', type: 'select', req: true, options: v => S.subaccounts.filter(sa => sa.cf && sa.cf.api === v.api).map(sa => sa.cf.org) },
        { name: 'space', label: 'Cloud Foundry Space', type: 'select', req: true, options: v => { const sa = S.subaccounts.find(x => x.cf && x.cf.org === v.org); return sa ? sa.cf.spaces.map(s => s.name) : []; } }],
      submit: 'Apply', onSubmit: v => {
        if (v.how === 'sso' && v.pass.trim() !== code) return 'The passcode is not valid. Open the passcode page and copy the code.';
        if (v.how === 'cred' && (String(v.email).toLowerCase() !== String(S.me.email).toLowerCase() || !v.pwd)) return 'Credentials were rejected.';
        Object.assign(sp.cf, { api: v.api, user: S.me.email, org: v.org, space: v.space }); commit(`Target set: ${v.org} / ${v.space}`);
      } });
    setTimeout(() => $$('.bx-passlink').forEach(a => a.addEventListener('click', e => { e.preventDefault(); infoDlg('Temporary Authentication Code', `<p>Your temporary authentication code is:</p><p class="bx-pass">${esc(a.dataset.code)}</p><p class="small muted">Copy it into the SSO passcode field. It is valid for this sign-in only.</p>`, 'sm'); })), 300);
  }
  BAS.passcodeDlg = code => infoDlg('Temporary Authentication Code', `<p>Your temporary authentication code is:</p><p class="bx-pass">${esc(code)}</p><p class="small muted">Copy it into the terminal prompt.</p>`, 'sm');

  /* ---------- editor contents ---------- */
  function startPage(sp) {
    const projs = FS.list(sp, PROJ).filter(([, k]) => k === 'dir').map(([n]) => n);
    const kindOf = n => FS.isFile(sp, `${PROJ}/${n}/package.json`) && /@sap\/cds/.test(sp.fs[`${PROJ}/${n}/package.json`]) ? 'CAP' : FS.isFile(sp, `${PROJ}/${n}/mta.yaml`) ? 'MTA' : FS.isFile(sp, `${PROJ}/${n}/webapp/manifest.json`) ? 'SAP Fiori' : 'Folder';
    return `<div class="bx-start"><div class="bx-sth"><div class="bx-logo">${I('source-code')}</div><div><h1>Get Started with SAP Business Application Studio</h1><div class="bx-stsub"><b>${esc(sp.name)}</b><span>|</span>${I(typeOf(sp.kind).icon)} ${esc(typeOf(sp.kind).k)}</div></div></div>
      <div class="bx-stl">${[['add-document', 'New Project from Template', () => openTab(sp, { k: 'wizard', step: 0 }, 'wizard')], ['download-from-cloud', 'Clone from Git', () => form({ title: 'Clone from Git', size: 'sm', fields: [{ name: 'u', label: 'Repository URL', req: true, placeholder: 'https://github.com/<org>/<repo>.git' }], submit: 'Clone', onSubmit: v => { termRun(sp, `git clone ${v.u}`, PROJ); } })], ['upload', 'Import', () => form({ title: 'Import', size: 'sm', fields: [{ name: 'f', label: 'File (.txt dev space export, or a single file)', type: 'file', req: true }], submit: 'Import', onSubmit: v => { const name = v.f__name || 'imported.txt'; const text = v.f__text || v.f || ''; if (/^===== \//m.test(text)) { text.split(/^===== /m).filter(Boolean).forEach(chunk => { const nl = chunk.indexOf('\n'); FS.write(sp, chunk.slice(0, nl).trim(), chunk.slice(nl + 1).replace(/\n$/, '')); }); } else FS.write(sp, PROJ + '/' + name, text); commit('Imported'); } })], ['folder-blank', 'Files & Folders', () => { sp.ui.side = 'explorer'; save(); render(); }]].map(([ic, l, fn]) => `<a class="bx-stlink" data-cb="${cb(fn)}">${I(ic)} ${l}</a>`).join('')}</div>
      <div class="bx-stcols"><div><h2>Projects (${projs.length})</h2><div class="bx-cards">${projs.map(n => `<div class="bx-pc" data-cb="${cb(() => { sp.ui.side = 'explorer'; sp.ui.open[PROJ + '/' + n] = true; save(); render(); })}"><b>${esc(n)}</b><div class="small">${kindOf(n)} <span class="muted">|</span> Path: ${PROJ}/${esc(n)}</div></div>`).join('') || '<p class="muted">No projects yet.</p>'}</div>
        <ui5-checkbox text="Don't show this page again" ${sp.ui.noStart ? 'checked' : ''} id="bxNoStart"></ui5-checkbox></div>
        <div class="bx-ql"><h2>Quick Links</h2><a data-cb="${cb(() => openTab(sp, { k: 'guide', g: BAS.GUIDES[0].id }, 'guide'))}">Guide Center</a><a href="https://help.sap.com/docs/bas/sap-business-application-studio/what-s-new-for-sap-business-application-studio" target="_blank">What's New</a><a href="${H('manager')}">Dev Space Manager</a><a href="https://cap.cloud.sap/docs/get-started/" target="_blank">CAP Documentation</a></div></div>
      ${learn('Typical CAP flow in this dev space: <b>New Project from Template › CAP Project</b>, then in the terminal <b>cds watch</b> and open the service in the preview. To call the generative AI hub, follow the guide <b>Call the generative AI hub from a CAP service</b> in the Guide Center (activity bar).', 'docs')}</div>`;
  }
  // Template Wizard: CAP Project / Basic Multitarget Application
  function wizard(sp, tb) {
    const w = tb.w = tb.w || { gen: null, name: '', loc: PROJ, feats: ['sample'], step: 0 };
    const GENS = [{ id: 'cap', title: 'CAP Project', d: 'Create a project for the SAP Cloud Application Programming Model (CAP).', icon: 'database' }, { id: 'mta', title: 'Basic Multitarget Application', d: 'Create an empty multitarget application (mta.yaml) to which you add modules.', icon: 'shipping-status' }];
    const FEATS = [['sample', 'Basic Sample', 'A bookshop data model, service and CSV data'], ['hana', 'Configuration for SAP HANA Deployment', 'cds add hana: @cap-js/hana, HDI configuration for production'], ['xsuaa', 'Configuration for SAP XSUAA', 'cds add xsuaa: authentication with XSUAA in production'], ['mta', 'MTA based SAP Business Technology Platform Deployment', 'cds add mta: mta.yaml for cf deploy'], ['http', 'HTTP requests for testing', 'cds add http: .http files for each service']];
    const GX = (BAS.genMore || []).filter(g => !g.show || g.show(sp)); GENS.push(...GX);
    if (w.step > 0 && BAS.genExt && BAS.genExt[w.gen]) return BAS.genExt[w.gen](sp, tb, w);
    const steps = w.gen === 'mta' ? ['Select Template', 'MTA Details'] : ['Select Template', 'CAP Project Details'];
    const nameErr = !w.name ? '' : !/^[a-z0-9][a-z0-9-_]*$/.test(w.name) ? 'Use lowercase letters, digits, - and _ only; start with a letter or digit.' : FS.isDir(sp, w.loc + '/' + w.name) ? `A folder ${w.name} already exists in ${w.loc}.` : '';
    const body = w.step === 0 ? `<h2>Select Template and Target Location</h2><p class="muted">Select a template and the location to generate the project in.</p><div class="bx-gens">${GENS.map(g => `<div class="bx-gen ${w.gen === g.id ? 'on' : ''}" data-cb="${cb(() => { w.gen = g.id; save(); render(); })}">${I(g.icon)}<b>${g.title}</b><div class="small muted">${g.d}</div></div>`).join('')}</div>${BAS.genExplore ? BAS.genExplore(sp, tb) : ''}`
      : w.gen === 'cap' ? `<h2>CAP Project Details</h2><p class="muted">Configure the main project details.</p><div class="bx-wf"><ui5-label required show-colon>Enter your project name</ui5-label><ui5-input id="bxWName" value="${esc(w.name)}" placeholder="for example genai-app" ${nameErr ? 'value-state="Negative"' : ''}>${nameErr ? `<div slot="valueStateMessage">${esc(nameErr)}</div>` : ''}</ui5-input>
          <ui5-label show-colon>Where do you want your project to be created?</ui5-label><ui5-input id="bxWLoc" value="${esc(w.loc)}"></ui5-input>
          <ui5-label show-colon>Select your runtime</ui5-label><ui5-select id="bxWRt"><ui5-option selected>Node.js</ui5-option></ui5-select>
          <ui5-label show-colon>Which features would you like to add?</ui5-label><div class="bx-feats">${FEATS.map(([k, l, d]) => `<ui5-checkbox class="bx-feat" data-f="${k}" text="${esc(l)}" ${w.feats.includes(k) ? 'checked' : ''}></ui5-checkbox><div class="small muted bx-fd">${esc(d)}</div>`).join('')}</div></div>`
      : `<h2>MTA Details</h2><div class="bx-wf"><ui5-label required show-colon>Project name</ui5-label><ui5-input id="bxWName" value="${esc(w.name)}" ${nameErr ? 'value-state="Negative"' : ''}>${nameErr ? `<div slot="valueStateMessage">${esc(nameErr)}</div>` : ''}</ui5-input><ui5-label show-colon>Version</ui5-label><ui5-input id="bxWVer" value="${esc(w.ver || '0.0.1')}"></ui5-input></div>`;
    const canNext = w.step === 0 ? !!w.gen : !!w.name && !nameErr;
    return `<div class="bx-wiz"><div class="bx-wsteps">${steps.map((s, i) => `<div class="bx-ws ${i === w.step ? 'on' : i < w.step ? 'done' : ''}"><span>${i < w.step ? I('accept') : i + 1}</span>${s}</div>`).join('')}</div>
      <div class="bx-wbody">${body}</div><div class="bx-wbar">${w.step ? `<ui5-button data-cb="${cb(() => { w.step--; save(); render(); })}">Back</ui5-button>` : ''}<ui5-button design="Emphasized" id="bxWNext" ${canNext ? '' : 'disabled'} data-cb="${cb(() => {
        if (w.step < steps.length - 1) { w.step++; save(); render(); return; }
        const root = w.loc.replace(/\/$/, '') + '/' + w.name;
        if (w.gen === 'mta') { FS.write(sp, root + '/mta.yaml', `_schema-version: '3.1'\nID: ${w.name}\nversion: ${w.ver || '0.0.1'}\nmodules: []\nresources: []\n`); FS.write(sp, root + '/.gitignore', 'mta_archives/\n'); }
        else { BAS.capInit(sp, root, w.name); w.feats.filter(f => f !== 'mta' && f !== 'http').forEach(f => BAS.capAdd(sp, root, f, () => {})); if (w.feats.includes('mta')) BAS.capAdd(sp, root, 'mta', () => {}); if (w.feats.includes('http')) BAS.capAdd(sp, root, 'http', () => {}); }
        sp.ui.tabs = sp.ui.tabs.filter(x => x !== tb); sp.ui.open[root] = true; sp.ui.side = 'explorer';
        const t = T.newTerm(sp, root); sp.curTerm = t.id; sp.ui.panelOpen = true; sp.ui.panel = 'terminal';
        save(); toast(`The project has been generated in ${root}`);
        const f = FS.isFile(sp, root + '/README.md') ? root + '/README.md' : root + '/mta.yaml'; BAS.openFile(sp, f);
        if (w.gen === 'cap') setTimeout(() => T.run(sp, t, 'npm install'), 300);
      })}">${w.step < steps.length - 1 ? 'Next' : 'Finish'}</ui5-button></div></div>`;
  }
  // a binary file (image, audio, video, other): a viewer instead of the text editor
  function binView(sp, p) {
    const b = sp.fs[p].slice(BAS.BIN.length); const ext = (/\.(\w+)$/.exec(p) || [])[1] || ''; const kb = Math.round(b.length * 3 / 4 / 1024);
    const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4', mov: 'video/quicktime' }[ext.toLowerCase()];
    const body = !mime ? `<p class="muted">The file is not displayed in the editor because it is either binary or uses an unsupported text encoding.</p>` : mime.startsWith('image') ? `<img src="data:${mime};base64,${b}" style="max-width:100%;image-rendering:auto">` : mime.startsWith('audio') ? `<audio controls src="data:${mime};base64,${b}"></audio>` : `<video controls style="max-width:100%" src="data:${mime};base64,${b}"></video>`;
    return `<div class="bx-edw"><div class="bx-crumb">${p.replace(PROJ + '/', '').split('/').map(esc).join(` ${I('slim-arrow-right')} `)}</div><div class="bx-pad bx-bin">${body}<p class="muted small">${esc(p.split('/').pop())} · ${kb} KB</p></div></div>`;
  }
  // a file in the editor
  function editor(sp, tb) {
    const ui = sp.ui; const p = tb.path; if (/\.ipynb$/.test(p) && !tb.raw && BAS.nbView && FS.isFile(sp, p)) return BAS.nbView(sp, tb);
    if (!FS.isFile(sp, p)) return `<div class="bx-pad">${illus('NoData', 'File not found', `${esc(p)} was deleted or renamed.`)}</div>`;
    if (BAS.isBin(sp.fs[p])) return binView(sp, p);
    const txt = ui.buf[p] !== undefined ? ui.buf[p] : sp.fs[p]; const n = txt.split('\n').length;
    const errs = (BAS.problems(sp).filter(e => e.path === p));
    const http = /\.http$/.test(p) ? CAP.parseHttp(txt) : null;
    const crumbs = p.replace(PROJ + '/', '').split('/').map(esc).join(` ${I('slim-arrow-right')} `);
    return `<div class="bx-edw"><div class="bx-crumb">${crumbs}</div>
      ${http ? `<div class="bx-http">${http.map((r, i) => `<a class="bx-send" data-cb="${cb(() => sendHttp(sp, r))}">Send Request</a><span class="muted small">${esc(r.method)} ${esc(r.url)}</span>`).join('<br>') || '<span class="muted small">No requests. Write e.g. GET http://localhost:4004/odata/v4/... and separate requests with ###.</span>'}</div>` : ''}
      ${/\.mtar$/.test(p) ? `<div class="bx-http">${I('shipping-status')} MTA archive · <a class="bx-send" data-cb="${cb(() => termRun(sp, `cf deploy ${p.replace(FS.projectOf(sp, p) + '/', '')}`, FS.projectOf(sp, p)))}">Deploy MTA Archive</a></div>` : ''}
      ${/mta\.yaml$/.test(p) ? `<div class="bx-http">${I('wrench')} <a class="bx-send" data-cb="${cb(() => termRun(sp, 'mbt build', p.replace(/\/mta\.yaml$/, '')))}">Build MTA Project</a></div>` : ''}
      <div class="bx-code"><pre class="bx-gut" id="bxGut">${Array.from({ length: n }, (_, i) => `<span class="${errs.some(e => e.line === i + 1) ? 'e' : ''}">${i + 1}</span>`).join('\n')}</pre><textarea id="bxEd" spellcheck="false" wrap="off" data-p="${esc(p)}" ${/\.mtar$/.test(p) ? 'readonly' : ''}>${esc(txt)}</textarea></div></div>`;
  }
  async function sendHttp(sp, r) {
    let body = r.body; if (r.headers['content-type'] && /json/.test(r.headers['content-type']) && body) { try { body = JSON.parse(body); } catch (e) { toast('The request body is not valid JSON'); return; } }
    const hdr = { ...r.headers }; let user = null; const ba = /^Basic\s+(.+)$/i.exec(hdr.authorization || ''); if (ba) { user = ba[1].includes(':') ? ba[1] : atob(ba[1]); }
    try { const res = await BAS.http(sp, r.method, r.url, typeof body === 'string' ? body : body ? JSON.stringify(body) : null, hdr, user); openTab(sp, { k: 'resp', req: r, res: { status: res.status, headers: res.headers, body: res.body }, ms: res.ms || 12 }, 'resp'); }
    catch (e) { openTab(sp, { k: 'resp', req: r, res: { status: 0, headers: {}, body: e.message }, ms: 0 }, 'resp'); }
  }
  const statusText = s => ({ 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway' })[s] || '';
  function respView(tb) {
    const r = tb.res; const b = typeof r.body === 'string' ? r.body : JSON.stringify(r.body, null, 2);
    return `<div class="bx-resp"><pre>${r.status ? `<b class="${r.status >= 400 ? 'err' : 'ok'}">HTTP/1.1 ${r.status} ${statusText(r.status)}</b>\n${Object.entries(r.headers || {}).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join('\n')}\n\n` : ''}${esc(b)}</pre></div>`;
  }
  // application preview: CAP index page or the response of a URL
  BAS.preview = (sp, url) => { openTab(sp, { k: 'preview', url, res: null }, 'preview:' + url.replace(/\/.*$/, '')); };
  function previewView(sp, tb) {
    const own = BAS.serverByUrl(sp, tb.url); if (own && own.view) return `<div class="bx-prev"><div class="bx-url"><ui5-button design="Transparent" icon="refresh" tooltip="Reload" data-cb="${cb(() => { own.reload && own.reload(); render(); })}"></ui5-button><ui5-input id="bxUrl" value="${esc(tb.url)}"></ui5-input></div><div class="bx-pbody">${own.view(sp, tb)}</div></div>`;
    if (!tb.res && !tb.loading) { tb.loading = true; BAS.http(sp, 'GET', tb.url, null, tb.auth ? { authorization: tb.auth } : {}).then(r => { tb.res = r; tb.loading = false; render(); }).catch(e => { tb.res = { status: 0, body: e.message }; tb.loading = false; render(); }); }
    const r = tb.res; let page = '<div class="bx-pad muted">Loading…</div>';
    if (r) {
      if (r.status === 0) page = `<div class="bx-perr"><h2>This site can't be reached</h2><p>${esc(r.body)}</p></div>`;
      else if (r.body && r.body.__agentPreview && BAS.agentPreview) page = BAS.agentPreview(sp, tb, BAS.serverByUrl(sp, tb.url), r.body.__agentPreview);
      else if (r.body === 'index') { const s = BAS.serverByUrl(sp, tb.url); page = s ? capIndex(s, tb) : '<p>No server</p>'; }
      else if (r.status === 401) page = `<div class="bx-perr"><h2>401 Unauthorized</h2><p>The app is protected by XSUAA. Requests need a JWT: get one with the client credentials of a service key of the XSUAA instance (cf create-service-key, then POST &lt;url&gt;/oauth/token), and send it as <code>Authorization: Bearer &lt;token&gt;</code>, for example from a .http file.</p></div>`;
      else page = `<pre class="bx-pre">${esc(typeof r.body === 'string' ? r.body : JSON.stringify(r.body, null, 2))}</pre>`;
    }
    return `<div class="bx-prev"><div class="bx-url"><ui5-button design="Transparent" icon="nav-back" tooltip="Back" data-cb="${cb(() => { if (tb.hist && tb.hist.length) { tb.url = tb.hist.pop(); tb.res = null; render(); } })}"></ui5-button><ui5-button design="Transparent" icon="refresh" tooltip="Reload" data-cb="${cb(() => { tb.res = null; render(); })}"></ui5-button><ui5-input id="bxUrl" value="${esc(tb.url)}"></ui5-input></div><div class="bx-pbody">${page}</div></div>`;
  }
  BAS.serverByUrl = (sp, url) => { const m = /localhost:(\d+)/.exec(url); return m ? BAS.RT[`${sp.id}:${m[1]}`] : null; };
  function capIndex(s, tb) {
    const base = tb.url.replace(/\/$/, '');
    const link = (path, label) => `<a class="bx-plink" data-href="${esc(base + path)}">${esc(label || path)}</a>`;
    return `<div class="bx-capi"><h1>Welcome to <i>@sap/cds</i> Server</h1><p class="muted">Serving ${esc(s.pkg.name || '')} ${esc(s.pkg.version || '')}</p>
      <p>These are the paths currently served…</p>
      <h3>Web Applications:</h3><p class="muted">— none —</p>
      <h3>Service Endpoints:</h3>${Object.values(s.M.services).map(sv => `<div class="bx-svc"><div>${link(sv.path + '/', sv.path)} / ${link(sv.path + '/$metadata', '$metadata')}</div><ul>${Object.keys(sv.entities).map(e => `<li>${link(`${sv.path}/${e}`, e)}</li>`).join('')}${Object.values(sv.ops).map(o => o.kind === 'function' ? `<li>${link(`${sv.path}/${o.name}(${o.params.map(p => `${p.name}='${p.name === 'question' || p.name === 'prompt' ? 'What is SAP BTP' : ''}'`).join(',')})`, `${o.name}(…)`)} <span class="muted small">function</span></li>` : `<li>${esc(o.name)} <span class="muted small">action: POST it from a .http file or curl</span></li>`).join('')}</ul></div>`).join('')}
      ${BAS.capIndexExtra ? BAS.capIndexExtra(s, link) : ''}<p class="muted small">This is an automatically generated page. You can replace it with a custom ./app/index.html.</p></div>`;
  }

  /* ---------- Problems ---------- */
  BAS.problems = sp => { const out = []; FS.list(sp, PROJ).filter(([, k]) => k === 'dir').forEach(([n]) => { const root = PROJ + '/' + n; if (!FS.isFile(sp, root + '/package.json')) return; const files = FS.files(sp, root); Object.keys(sp.ui.buf || {}).forEach(b => { if (b.startsWith(root + '/')) files[b] = sp.ui.buf[b]; }); const M = CAP.model(files); M.errors.forEach(e => out.push({ path: e.file, line: e.line, col: e.col, msg: e.short || e.message, sev: 'err' })); try { JSON.parse(files[root + '/package.json']); } catch (e) { out.push({ path: root + '/package.json', line: 1, col: 1, msg: 'Invalid JSON: ' + e.message, sev: 'err' }); } }); return out; };

  /* ---------- bottom panel ---------- */
  function panel(sp) {
    const ui = sp.ui; const probs = BAS.problems(sp);
    sp.terms = sp.terms || []; if (!sp.terms.length) T.newTerm(sp, PROJ);
    const t = sp.terms.find(x => x.id === sp.curTerm) || sp.terms[0]; sp.curTerm = t.id;
    let body;
    if (ui.panel === 'problems') body = `<div class="bx-probs">${probs.map(e => `<div class="bx-prob" data-cb="${cb(() => { BAS.openFile(sp, e.path); ui.gotoLine = e.line - 1; })}">${I('error', 'err')} ${esc(e.msg)} <span class="muted small">${esc(e.path.replace(PROJ + '/', ''))} [Ln ${e.line}, Col ${e.col}]</span></div>`).join('') || '<div class="muted small bx-pad">No problems have been detected in the workspace.</div>'}</div>`;
    else if (ui.panel === 'output') { const srv = BAS.servers(sp); const more = BAS.outMore ? BAS.outMore(sp) : ''; body = `<pre class="bx-out">${esc([more, srv.map(s => `[${s.root.split('/').pop()} :${s.port}]\n${s.logs.slice(-80).join('\n')}`).join('\n\n')].filter(Boolean).join('\n\n') || 'No output.')}</pre>`; }
    else body = `<div class="bx-termw"><div class="bx-term" id="bxTerm" tabindex="0">${termHtml(sp, t)}</div><div class="bx-tlist">${sp.terms.map((x, i) => `<div class="bx-ti ${x === t ? 'on' : ''}" data-cb="${cb(() => { sp.curTerm = x.id; save(); render(); })}">${I('command-line-interfaces')} ${x.busy ? esc(x.busy.name.split(' ')[0]) : 'bash'} <span class="muted">${esc(x.cwd.split('/').pop())}</span></div>`).join('')}</div></div>`;
    return `<div class="bx-panel"><div class="bx-ptabs">${[['problems', `PROBLEMS${probs.length ? ` <span class="bx-cnt">${probs.length}</span>` : ''}`], ['output', 'OUTPUT'], ['terminal', 'TERMINAL']].map(([k, l]) => `<a class="${ui.panel === k ? 'on' : ''}" data-cb="${cb(() => { ui.panel = k; save(); render(); })}">${l}</a>`).join('')}<span class="grow"></span>
      ${ui.panel === 'terminal' ? `<ui5-button design="Transparent" icon="add" tooltip="New Terminal" id="bxNewTerm" data-cb="${cb(() => { T.newTerm(sp, t.cwd); save(); render(); })}"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Kill Terminal" data-cb="${cb(() => { if (t.busy && t.busy.stop) t.busy.stop(); sp.terms.splice(sp.terms.indexOf(t), 1); sp.curTerm = (sp.terms[0] || {}).id; save(); render(); })}"></ui5-button>` : ''}
      <ui5-button design="Transparent" icon="decline" tooltip="Close Panel" data-cb="${cb(() => { ui.panelOpen = false; save(); render(); })}"></ui5-button></div>${body}</div>`;
  }
  function termHtml(sp, t) {
    const lines = t.lines.slice(-600).map(l => `<div class="${l.c}">${l.c === 'cmd' ? `<span class="bx-pr">${esc(l.t.split(' $ ')[0])} $</span> ${esc(l.t.split(' $ ').slice(1).join(' $ '))}` : linkify(esc(l.t)) || '&nbsp;'}</div>`).join('');
    const ask = t.ask; const prompt = ask ? esc(ask.prompt) : t.busy ? '' : `<span class="bx-pr">${esc(T.prompt(sp, t).replace(/ \$ $/, ''))} $</span>`;
    return `${lines}<div class="bx-tin">${prompt}${ask && ask.link ? ` <a class="bx-tlink" data-code="${esc(ask.link.code)}">(${esc(ask.link.label)})</a> ` : ''}<input id="bxTIn" ${ask && ask.secret ? 'type="password"' : ''} autocomplete="off" spellcheck="false" ${t.busy && !ask ? 'placeholder="(running: Ctrl+C to stop)"' : ''}></div>`;
  }
  const linkify = s => s.replace(/(https?:\/\/localhost:\d+[^\s'"<]*)/g, '<a class="bx-tl" data-url="$1">$1</a>').replace(/(&quot;|")([\w.-]+\.cfapps\.[\w.-]+\.hana\.ondemand\.com)(&quot;|")/g, '$1<a class="bx-tl" data-url="https://$2/">$2</a>$3');
  BAS.refreshTerm = (sp, t, full) => {
    const box = $('#bxTerm'); if (!box || sp.curTerm !== t.id || sp.ui.panel !== 'terminal') return;
    const had = document.activeElement && document.activeElement.id === 'bxTIn'; const val = had ? $('#bxTIn').value : '';
    box.innerHTML = termHtml(sp, t); wireTerm(sp, t); box.scrollTop = box.scrollHeight;
    const inp = $('#bxTIn'); if (inp && (had || full)) { inp.value = val; inp.focus(); }
    const tl = $$('.bx-ti'); if (tl.length && full) { /* names may change */ }
  };
  BAS.refreshTree = sp => { const tr = $('#bxTree'); if (tr && sp.ui.side === 'explorer') { tr.innerHTML = tree(sp); wireTree(sp); } };
  BAS.onProjects = sp => { if (sp.ui.cur === 'start' || sp.ui.tabs.find(x => x.id === sp.ui.cur && x.k === 'start')) render(); };
  BAS.onCf = sp => { const sb = $('#bxCfStat'); if (sb) sb.innerHTML = cfStat(sp); };
  BAS.notifyPort = (sp, port) => { const n = ux(sp).notif; n.push({ id: uid(), port }); render(); };
  const cfStat = sp => { const c = sp.cf || {}; return c.user && c.org ? `${I('cloud')} ${esc(c.org)} / ${esc(c.space || '-')}` : `${I('disconnected')} Connect`; };

  function wireTree(sp) {
    $$('#bxTree .bx-tn').forEach(el => {
      el.addEventListener('click', () => { const p = el.dataset.p; sp.ui.sel = p; if (el.dataset.k === 'dir') { sp.ui.open[p] = !(sp.ui.open[p] === true); save(); BAS.refreshTree(sp); } else BAS.openFile(sp, p); });
      el.addEventListener('contextmenu', e => { e.preventDefault(); sp.ui.sel = el.dataset.p; treeMenu(sp, el, el.dataset.p, el.dataset.k); });
    });
  }
  function wireTerm(sp, t) {
    const inp = $('#bxTIn'); if (!inp) return;
    let hi = t.hist.length;
    // a pasted multi-line command (curl with \ line ends, a JSON body over several lines) becomes one line
    inp.addEventListener('paste', e => { const tx = (e.clipboardData || window.clipboardData).getData('text'); if (!/\n/.test(tx)) return; e.preventDefault(); const s0 = inp.selectionStart, s1 = inp.selectionEnd; inp.value = inp.value.slice(0, s0) + tx.replace(/\\\r?\n/g, ' ').replace(/\r?\n/g, ' ').trim() + inp.value.slice(s1); });
    inp.addEventListener('keydown', e => {
      if ((e.key === 'c' || e.key === 'C') && e.ctrlKey) { e.preventDefault(); if (t.busy && t.busy.stop) { t.busy.stop(); } else if (t.busy) { T.print(sp, t, '^C'); t.busy = null; } else if (t.ask) { t.ask = null; T.print(sp, t, '^C'); } else T.print(sp, t, T.prompt(sp, t) + inp.value + '^C'); BAS.refreshTerm(sp, t, true); return; }
      if ((e.key === 'l' || e.key === 'L') && e.ctrlKey) { e.preventDefault(); t.lines = []; BAS.refreshTerm(sp, t, true); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (hi > 0) { hi--; inp.value = t.hist[hi] || ''; } return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); if (hi < t.hist.length) { hi++; inp.value = t.hist[hi] || ''; } return; }
      if (e.key === 'Tab') { e.preventDefault(); const parts = inp.value.split(' '); const last = parts.pop(); const dir = FS.resolve(t.cwd, last.includes('/') ? last.replace(/[^/]*$/, '') : '.'); const pre = last.split('/').pop(); const hits = FS.list(sp, dir).filter(([n]) => n.startsWith(pre)); if (hits.length === 1) { parts.push(last.replace(/[^/]*$/, '') + hits[0][0] + (hits[0][1] === 'dir' ? '/' : '')); inp.value = parts.join(' '); } else if (hits.length > 1) T.print(sp, t, hits.map(h => h[0]).join('  ')); return; }
      if (e.key === 'Enter') { e.preventDefault(); const v = inp.value; inp.value = '';
        if (t.ask) { const a = t.ask; t.ask = null; T.print(sp, t, a.prompt + (a.secret ? '' : v)); a.fn(v); BAS.refreshTerm(sp, t, true); return; }
        if (t.busy) return; T.run(sp, t, v); BAS.refreshTerm(sp, t, true); save(); }
    });
    $$('#bxTerm .bx-tl').forEach(a => a.addEventListener('click', () => BAS.preview(sp, a.dataset.url)));
    $$('#bxTerm .bx-tlink').forEach(a => a.addEventListener('click', () => BAS.passcodeDlg(a.dataset.code)));
  }

  /* ---------- command palette ---------- */
  function commands(sp) {
    const cur = sp.ui.tabs.find(x => x.id === sp.ui.cur); const curPath = cur && cur.path;
    return [
      ['Open Template Wizard', () => openTab(sp, { k: 'wizard', step: 0 }, 'wizard')], ['Help: Get Started', () => openTab(sp, { k: 'start' }, 'start')], ['Guide Center', () => { sp.ui.side = 'guide'; save(); render(); }],
      ['File: Save', () => curPath && (saveFile(sp, curPath), render())], ['File: Save All', () => { Object.keys(sp.ui.buf).forEach(p => saveFile(sp, p)); render(); }], ['File: New File...', () => newItem(sp, PROJ, 'file')], ['Create: New Jupyter Notebook', () => BAS.nbNew && BAS.nbNew(sp)], ['Jupyter: Create New Blank Notebook', () => BAS.nbNew && BAS.nbNew(sp)], ['File: New Folder...', () => newItem(sp, PROJ, 'dir')],
      ['View: Toggle Terminal', () => { sp.ui.panelOpen = !sp.ui.panelOpen; sp.ui.panel = 'terminal'; save(); render(); }], ['Terminal: Create New Terminal', () => { T.newTerm(sp, PROJ); sp.ui.panelOpen = true; sp.ui.panel = 'terminal'; save(); render(); }],
      ['View: Show Explorer', () => { sp.ui.side = 'explorer'; save(); render(); }], ['View: Show Search', () => { sp.ui.side = 'search'; save(); render(); }], ['View: Show Source Control', () => { sp.ui.side = 'scm'; save(); render(); }], ['View: Show Run Configurations', () => { sp.ui.side = 'run'; save(); render(); }], ['View: Show Problems', () => { sp.ui.panelOpen = true; sp.ui.panel = 'problems'; save(); render(); }],
      ['CF: Login to Cloud Foundry', () => cfLoginDlg(sp)], ['CF: Set Cloud Foundry Target', () => cfLoginDlg(sp)], ['CF: Logout from Cloud Foundry', () => { sp.cf = {}; commit('Logged out from Cloud Foundry'); }],
      ['Build MTA Project', () => { const r = curPath && FS.projectOf(sp, curPath); if (!r || !FS.isFile(sp, r + '/mta.yaml')) { toast('Open a file of a project that has an mta.yaml'); return; } termRun(sp, 'mbt build', r); }],
      ['Deploy MTA Archive', () => { const ars = Object.keys(sp.mtar || {}).filter(p => FS.isFile(sp, p)); if (!ars.length) { toast('No MTA archive. Run Build MTA Project first.'); return; } form({ title: 'Deploy MTA Archive', size: 'sm', fields: [{ name: 'a', label: 'MTA archive', type: 'select', placeholder: false, options: ars }], submit: 'Deploy', onSubmit: v => { const r = sp.mtar[v.a].root; termRun(sp, `cf deploy ${v.a.replace(r + '/', '')}`, r); } }); }],
      ['Git: Initialize Repository', () => { sp.ui.side = 'scm'; save(); render(); }], ['Preferences: Open Dev Space Manager', () => go(H('manager'))],
      ['SAP HANA: Open SAP HANA Database Explorer', () => go('#/hana-dbx')],
      ...(BAS.cmdMore ? BAS.cmdMore(sp) : []),
    ];
  }
  function palette(sp) {
    const ov = document.createElement('div'); ov.className = 'bx-palov'; const list = commands(sp);
    ov.innerHTML = `<div class="bx-pal"><input id="bxPalIn" placeholder="Type the name of a command to run." autocomplete="off"><div class="bx-pall" id="bxPalL"></div></div>`; document.body.appendChild(ov);
    let sel = 0; let shown = list;
    const draw = () => { const q = $('#bxPalIn').value.replace(/^>/, '').trim().toLowerCase(); shown = list.filter(([l]) => !q || l.toLowerCase().includes(q)); sel = Math.min(sel, Math.max(0, shown.length - 1)); $('#bxPalL').innerHTML = shown.map(([l], i) => `<div class="${i === sel ? 'on' : ''}" data-i="${i}">${esc(l)}</div>`).join('') || '<div class="muted">No matching commands</div>'; $$('#bxPalL [data-i]').forEach(d => d.addEventListener('mousedown', e => { e.preventDefault(); close(); shown[+d.dataset.i][1](); })); };
    const close = () => ov.remove();
    const inp = $('#bxPalIn'); inp.value = '>'; inp.focus(); draw();
    inp.addEventListener('input', () => { sel = 0; draw(); }); inp.addEventListener('blur', () => setTimeout(close, 100));
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, shown.length - 1); draw(); e.preventDefault(); } if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); } if (e.key === 'Enter' && shown[sel]) { close(); shown[sel][1](); } });
  }
  BAS.palette = palette;

  /* ---------- IDE page ---------- */
  const MENUS = sp => ({
    File: [{ label: 'New File...', fn: () => newItem(sp, PROJ, 'file') }, { label: 'New Jupyter Notebook', fn: () => BAS.nbNew && BAS.nbNew(sp) }, { label: 'New Folder...', fn: () => newItem(sp, PROJ, 'dir') }, { label: 'New Project from Template', fn: () => openTab(sp, { k: 'wizard', step: 0 }, 'wizard') }, null, { label: 'Save (Ctrl+S)', fn: () => { const c = sp.ui.tabs.find(x => x.id === sp.ui.cur); if (c && c.path) { saveFile(sp, c.path); render(); } } }, { label: 'Save All', fn: () => { Object.keys(sp.ui.buf).forEach(p => saveFile(sp, p)); render(); } }, null, { label: 'Close Editor', fn: () => { const c = sp.ui.tabs.find(x => x.id === sp.ui.cur); if (c) closeTab(sp, c); } }],
    Edit: [{ label: 'Find in Files', fn: () => { sp.ui.side = 'search'; save(); render(); } }],
    View: [{ label: 'Command Palette... (F1)', fn: () => palette(sp) }, null, ...[['Explorer', 'explorer'], ['Search', 'search'], ['Source Control', 'scm'], ['Run Configurations', 'run'], ['Extensions', 'ext'], ['Cloud Foundry', 'cf'], ['Guide Center', 'guide']].map(([l, k]) => ({ label: l, fn: () => { sp.ui.side = k; save(); render(); } })), null, { label: 'Problems', fn: () => { sp.ui.panelOpen = true; sp.ui.panel = 'problems'; save(); render(); } }, { label: 'Output', fn: () => { sp.ui.panelOpen = true; sp.ui.panel = 'output'; save(); render(); } }, { label: 'Terminal', fn: () => { sp.ui.panelOpen = true; sp.ui.panel = 'terminal'; save(); render(); } }],
    Run: [{ label: 'Run Configurations', fn: () => { sp.ui.side = 'run'; save(); render(); } }],
    Terminal: [{ label: 'New Terminal', fn: () => { T.newTerm(sp, PROJ); sp.ui.panelOpen = true; sp.ui.panel = 'terminal'; save(); render(); } }, { label: 'Kill Terminal', fn: () => { const t = sp.terms.find(x => x.id === sp.curTerm); if (t) { if (t.busy && t.busy.stop) t.busy.stop(); sp.terms.splice(sp.terms.indexOf(t), 1); sp.curTerm = (sp.terms[0] || {}).id; save(); render(); } } }],
    Help: [{ label: 'Get Started', fn: () => openTab(sp, { k: 'start' }, 'start') }, { label: 'Dev Space Manager', fn: () => go(H('manager')) }, { label: 'Documentation', fn: () => window.open('https://help.sap.com/docs/bas', '_blank') }],
  });
  const ACT = [['explorer', 'documents', 'Explorer'], ['search', 'search', 'Search'], ['scm', 'source-code', 'Source Control'], ['run', 'media-play', 'Run Configurations'], ['ext', 'puzzle', 'Extensions'], ['cf', 'cloud', 'Cloud Foundry'], ['guide', 'learning-assistant', 'Guide Center']];
  function ide(sp) {
    ensureFs(sp); const ui = sp.ui;
    if (!ui.tabs.some(x => x.id === ui.cur)) ui.cur = (ui.tabs[0] || {}).id;
    const cur = ui.tabs.find(x => x.id === ui.cur);
    const content = !cur ? `<div class="bx-empty2">${I('source-code')}<p>Show All Commands <kbd>F1</kbd><br>Open File <kbd>Explorer</kbd><br>Get Started <a data-cb="${cb(() => openTab(sp, { k: 'start' }, 'start'))}">Help › Get Started</a></p></div>` : cur.k === 'start' ? startPage(sp) : cur.k === 'wizard' ? wizard(sp, cur) : cur.k === 'guide' ? BAS.guideView(sp, cur) : cur.k === 'preview' ? previewView(sp, cur) : cur.k === 'resp' ? respView(cur) : BAS.tabView && BAS.tabView[cur.k] ? BAS.tabView[cur.k](sp, cur) : editor(sp, cur);
    const probs = BAS.problems(sp).length; const notif = ux(sp).notif;
    const curT = (sp.terms || []).find(x => x.id === sp.curTerm);
    return `<div class="bx ${ui.panelOpen ? '' : 'nopanel'}">
      <div class="bx-menu"><a class="bx-mi" id="bxHam" title="Application Menu">${I('menu2')}</a><span class="grow"></span><a class="bx-mi bx-nav" title="Go Back" data-cb="${cb(() => { const i = ui.tabs.findIndex(x => x.id === ui.cur); if (i > 0) { ui.cur = ui.tabs[i - 1].id; save(); render(); } })}">${I('navigation-left-arrow')}</a><a class="bx-mi bx-nav" title="Go Forward" data-cb="${cb(() => { const i = ui.tabs.findIndex(x => x.id === ui.cur); if (i < ui.tabs.length - 1) { ui.cur = ui.tabs[i + 1].id; save(); render(); } })}">${I('navigation-right-arrow')}</a><a class="bx-cmdbox" data-cb="${cb(() => palette(sp))}">${I('search')} ${esc(sp.name)} (Workspace)</a><span class="grow"></span><a class="bx-mi bx-run" title="Run and Debug" data-cb="${cb(() => { ui.side = 'run'; save(); render(); })}">${I('media-play')}</a><a class="bx-mi" title="Toggle Panel" data-cb="${cb(() => { ui.panelOpen = !ui.panelOpen; save(); render(); })}">${I('screen-split-one')}</a><a class="bx-mi" title="Help" data-m="Help">${I('sys-help')}</a><a class="bx-mi" href="${H('manager')}" title="Dev Space Manager">${I('it-host')}</a></div>
      <div class="bx-body"><div class="bx-act">${ACT.concat((BAS.actMore || []).filter(x => !x.show || x.show(sp)).map(x => [x.k, x.icon, x.t])).map(([k, ic, tt]) => `<a class="${ui.side === k ? 'on' : ''}" title="${tt}" data-side="${k}">${I(ic)}${k === 'scm' && Object.keys(sp.git || {}).length ? (n => n ? `<i class="bx-badge">${n}</i>` : '')(Object.keys(sp.git).reduce((s, r) => s + BAS.gitChanges(sp, r).length, 0)) : ''}</a>`).join('')}<span class="grow"></span><a title="Dev Space Manager" href="${H('manager')}">${I('person-placeholder')}</a></div>
        <div class="bx-side">${sideView(sp)}</div>
        <div class="bx-main"><div class="bx-tabs">${ui.tabs.map(tb => { const dirty = tb.k === 'file' && ui.buf[tb.path] !== undefined && ui.buf[tb.path] !== sp.fs[tb.path]; return `<div class="bx-tab ${tb.id === ui.cur ? 'on' : ''}" data-id="${tb.id}" title="${esc(tb.path || '')}">${I(tabIcon(tb))}<span class="${tb.k === 'start' ? 'it' : ''}">${esc(tabTitle(sp, tb))}</span><a class="bx-x ${dirty ? 'dirty' : ''}" data-x="${tb.id}">${dirty ? '●' : '×'}</a></div>`; }).join('')}</div>
          <div class="bx-ed">${content}</div>${ui.panelOpen ? panel(sp) : ''}</div></div>
      <div class="bx-status"><span title="Problems" data-cb="${cb(() => { ui.panelOpen = true; ui.panel = 'problems'; save(); render(); })}">${I('error')} ${probs} ${I('alert')} 0</span><span id="bxCfStat" data-cb="${cb(() => cfLoginDlg(sp))}">${cfStat(sp)}</span>${curT && curT.busy && curT.busy.server ? `<span>${I('process')} ${esc(curT.busy.name)}</span>` : ''}<span class="grow"></span>${cur && cur.k === 'file' ? `<span>${esc((cur.path.split('.').pop() || '').toUpperCase())}</span><span>UTF-8</span>` : ''}<span>${I('bell')}</span></div>
      ${notif.map(n => `<div class="bx-notif">${I('information')}<div>A service is listening to port ${n.port}.</div><div class="bx-nb"><ui5-button design="Emphasized" data-cb="${cb(() => { ux(sp).notif = notif.filter(x => x !== n); BAS.preview(sp, `http://localhost:${n.port}/`); })}">Open in a New Tab</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { ux(sp).notif = notif.filter(x => x !== n); render(); })}">Close</ui5-button></div></div>`).join('')}</div>`;
  }
  function wireIde(sp) {
    const ui = sp.ui;
    $$('.bx-mi[data-m]').forEach(a => a.addEventListener('click', () => showMenu(a, MENUS(sp)[a.dataset.m])));
    const ham = $('#bxHam'); if (ham) ham.addEventListener('click', () => showMenu(ham, Object.keys(MENUS(sp)).map(m => ({ label: m, icon: 'slim-arrow-right', fn: () => setTimeout(() => showMenu(ham, MENUS(sp)[m]), 50) }))));
    $$('.bx-act a[data-side]').forEach(a => a.addEventListener('click', () => { ui.side = ui.side === a.dataset.side ? ui.side : a.dataset.side; save(); render(); }));
    $$('.bx-tab').forEach(el => el.addEventListener('click', e => { const x = e.target.closest('.bx-x'); const tb = ui.tabs.find(t => t.id === el.dataset.id); if (x) { closeTab(sp, tb); return; } ui.cur = el.dataset.id; save(); render(); }));
    wireTree(sp);
    const t = (sp.terms || []).find(x => x.id === sp.curTerm); if (t && ui.panelOpen && ui.panel === 'terminal') { wireTerm(sp, t); const box = $('#bxTerm'); if (box) { box.scrollTop = box.scrollHeight; box.addEventListener('click', e => { if (!e.target.closest('a') && !window.getSelection().toString()) $('#bxTIn')?.focus(); }); } }
    if (BAS.nbWire) BAS.nbWire(sp);
    const ed = $('#bxEd');
    if (ed) {
      const p = ed.dataset.p; const gut = $('#bxGut');
      ed.addEventListener('input', () => { ui.buf[p] = ed.value; const n = ed.value.split('\n').length; if (gut.childElementCount !== n) gut.innerHTML = Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join('\n'); const tab = $(`.bx-tab.on .bx-x`); if (tab) { const d = ui.buf[p] !== sp.fs[p]; tab.textContent = d ? '●' : '×'; tab.classList.toggle('dirty', d); } clearTimeout(ed._t); ed._t = setTimeout(save, 400); });
      ed.addEventListener('scroll', () => { gut.scrollTop = ed.scrollTop; });
      ed.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveFile(sp, p); render(); toast(`Saved ${p.split('/').pop()}`); } if (e.key === 'Tab') { e.preventDefault(); const s = ed.selectionStart; ed.value = ed.value.slice(0, s) + '  ' + ed.value.slice(ed.selectionEnd); ed.selectionStart = ed.selectionEnd = s + 2; ed.dispatchEvent(new Event('input')); } });
      if (ui.gotoLine !== undefined) { const lines = ed.value.split('\n'); const pos = lines.slice(0, ui.gotoLine).join('\n').length + (ui.gotoLine ? 1 : 0); ed.focus(); ed.setSelectionRange(pos, pos); ed.scrollTop = Math.max(0, ui.gotoLine * 18 - 80); delete ui.gotoLine; }
    }
    const q = $('#bxQ'); if (q) q.addEventListener('input', () => { ui.q = q.value; clearTimeout(q._t); q._t = setTimeout(() => { render(); const n = $('#bxQ'); if (n) { n.focus(); } }, 350); });
    $('#bxNoStart')?.addEventListener('change', e => { ui.noStart = e.target.checked; save(); });
    // wizard inputs: update in place (no re-render on each key)
    const wn = $('#bxWName'); if (wn) { const tb = ui.tabs.find(x => x.id === ui.cur); wn.addEventListener('input', () => { tb.w.name = wn.value.trim(); clearTimeout(wn._t); wn._t = setTimeout(() => { render(); const n = $('#bxWName'); if (n) { n.focus(); } }, 500); }); }
    const wl = $('#bxWLoc'); if (wl) { const tb = ui.tabs.find(x => x.id === ui.cur); wl.addEventListener('change', () => { tb.w.loc = wl.value.trim() || PROJ; save(); }); }
    const wv = $('#bxWVer'); if (wv) { const tb = ui.tabs.find(x => x.id === ui.cur); wv.addEventListener('change', () => { tb.w.ver = wv.value.trim(); save(); }); }
    $$('.bx-feat').forEach(c => c.addEventListener('change', () => { const tb = ui.tabs.find(x => x.id === ui.cur); const f = c.dataset.f; tb.w.feats = c.checked ? [...new Set([...tb.w.feats, f])] : tb.w.feats.filter(x => x !== f); save(); }));
    // preview links and URL bar
    $$('.bx-plink').forEach(a => a.addEventListener('click', () => { const tb = ui.tabs.find(x => x.id === ui.cur); tb.hist = tb.hist || []; tb.hist.push(tb.url); tb.url = a.dataset.href; tb.res = null; save(); render(); }));
    const url = $('#bxUrl'); if (url) url.addEventListener('keydown', e => { if (e.key === 'Enter') { const tb = ui.tabs.find(x => x.id === ui.cur); tb.hist = tb.hist || []; tb.hist.push(tb.url); tb.url = url.value.trim(); tb.res = null; save(); render(); } });
    // keyboard
    document.onkeydown = e => { if (!location.hash.startsWith('#/bas/')) { document.onkeydown = null; return; } if (e.key === 'F1' || ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'P' || e.key === 'p'))) { e.preventDefault(); palette(sp); } if ((e.ctrlKey || e.metaKey) && e.key === '`') { e.preventDefault(); ui.panelOpen = !ui.panelOpen; ui.panel = 'terminal'; save(); render(); } };
  }

  /* ---------- product ---------- */
  function page(ctx) {
    const [a, b, c] = ctx.parts; spaces();
    if (!a || a === 'manager') {
      if (b === 'create') return { full: true, cls: 'bx-page', title: 'Create Dev Space', html: spaceForm(null), after: wireForm };
      if (b === 'edit') return { full: true, cls: 'bx-page', title: 'Edit Dev Space', html: spaceForm(c), after: wireForm };
      return { full: true, cls: 'bx-page', title: 'Dev Space Manager', html: manager(), after: () => { const mq = $('#bxMq'); mq && mq.addEventListener('input', () => { UIX.mq = mq.value; clearTimeout(mq._t); mq._t = setTimeout(() => { render(); $('#bxMq')?.focus(); }, 300); }); } };
    }
    const sp = spOf(a); if (!sp) return { full: true, html: illus('NoData', 'Dev space not found', 'It may have been deleted.', `<ui5-button data-cb="${cb(() => go(H('manager')))}">Dev Space Manager</ui5-button>`) };
    if (sp.status !== 'RUNNING') {
      if (sp.status === 'STOPPED') { sp.status = 'STARTING'; save(); setTimeout(() => { sp.status = 'RUNNING'; ensureFs(sp); save(); render(); }, 2200); }
      return { full: true, cls: 'bx-page', title: sp.name, html: `<div class="bx-starting"><ui5-busy-indicator active size="L"></ui5-busy-indicator><h2>Starting dev space ${esc(sp.name)}…</h2><p class="muted">The dev space was stopped. It opens when it is running.</p></div>` };
    }
    return { full: true, cls: 'bx-page bx-idepage', title: `${sp.name} - SAP Business Application Studio`, html: ide(sp), after: () => wireIde(sp) };
  }
  function wireForm() {
    const v = UIX.form; if (!v) return;
    const n = $('#bxName'); n && !n.readOnly && n.addEventListener('input', () => { v.name = n.value.trim(); clearTimeout(n._t); n._t = setTimeout(() => { render(); const x = $('#bxName'); if (x) { x.focus(); } }, 400); });
    $$('.bx-type').forEach(l => l.addEventListener('click', () => { if (l.classList.contains('ro')) return; v.kind = l.dataset.k; v.ext = v.ext.filter(e => !typeOf(v.kind).ext.includes(e)); render(); }));
    $$('.bx-extc').forEach(c => c.addEventListener('change', () => { const e = c.dataset.e; v.ext = c.checked ? [...new Set([...v.ext, e])] : v.ext.filter(x => x !== e); }));
  }
  Products.bas = { title: 'SAP Business Application Studio', shell: 'bas', homeHash: H('manager'), page };
  // the cockpit's "Go to Application" for the BAS subscription, and SAP Build lobby code projects
  const cat = (typeof CATALOG !== 'undefined') && CATALOG.find(x => x.tech === 'sapappstudio'); if (cat) cat.app = H('manager');
  if (window.SB && SB.pages) {
    const old = SB.pages.bas;
    SB.pages.bas = ctx => { SB.ensure(); const p = S.build.projects.find(x => x.id === ctx.parts[1]); if (!p) return old(ctx); const sp = spOf(p.devSpace) || spaces()[0]; ensureFs(sp); const root = PROJ + '/' + p.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-'); if (!FS.isDir(sp, root)) { if (p.files) Object.entries(p.files).forEach(([f, c]) => FS.write(sp, root + '/' + f, c)); else BAS.capInit(sp, root, root.split('/').pop()); } sp.ui.open[root] = true; save(); return { full: true, html: '', after: () => location.replace(H(sp.id)) }; };
  }
})();
