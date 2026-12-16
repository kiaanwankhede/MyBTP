/* Practice SAP S/4HANA system S4D (client 100) for the ABAP AI tutorials (Intelligent Scenario Lifecycle Management, ISLM).
   #/s4            SAP Fiori launchpad of S4D (My Home, Analytics space with the Intelligent Scenarios section once the
                   user has the generated business role Z_BR_ANALYTICS_SPECIALIST)
   #/s4/gui[/T]    SAP GUI for HTML: SAP Easy Access, command field (/nT, T, /n/UI2/FLP), status bar, and the transactions
                   SNOTE (Note Assistant), STC01 (Task Manager for Technical Configuration), SU01 (User Maintenance) and
                   SBGRFCCONF (bgRFC Configuration) in this file; STRUST, SM59, OA2C_CONFIG and ISLM_REUSE_CFGV in s4-sec.js.
   From SAP's tutorials abap-islm-setup-prepare, -setup-oauth and -setup-mtls (field names, order of steps, names) and
   SAP Help (Note Assistant, Task Manager for Technical Configuration, bgRFC Configuration). The SAP Note short texts are
   MyBTP's own (SAP's tutorial lists only the numbers); see GUESSES.md. */
'use strict';
(function () {
  const S4 = window.S4 = window.S4 || {};
  const emit = (k, o) => { if (window.PR) PR.emit(k, o); };
  S4.emit = emit;
  const I = n => `<ui5-icon name="${n}"></ui5-icon>`;
  S4.I = I;
  const nowD = () => new Date().toLocaleDateString('de-DE', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const nowT = () => new Date().toLocaleTimeString('de-DE', { hour12: false });
  S4.nowD = nowD; S4.nowT = nowT;

  /* ---------- certificates (dummy PEM: a readable header line plus base64 of a small JSON) ---------- */
  const b64e = s => btoa(unescape(encodeURIComponent(s)));
  const b64d = s => { try { return decodeURIComponent(escape(atob(String(s).replace(/\s+/g, '')))); } catch (e) { return ''; } };
  S4.b64e = b64e; S4.b64d = b64d;
  const wrap64 = s => s.replace(/(.{64})/g, '$1\n').replace(/\n$/, '');
  S4.certPem = c => `-----BEGIN CERTIFICATE-----\n${wrap64(b64e(JSON.stringify({ mybtp: 'cert', subject: c.subject, issuer: c.issuer || c.subject, fp: c.fp, from: c.from || '', to: c.to || '' })))}\n-----END CERTIFICATE-----\n`;
  S4.keyPem = k => `-----BEGIN ENCRYPTED PRIVATE KEY-----\n${wrap64(b64e(JSON.stringify({ mybtp: 'key', fp: k.fp, pw: k.pw || '' })))}\n-----END ENCRYPTED PRIVATE KEY-----\n`;
  // every certificate and key block in a text (also a JSON string with \n escapes, as in binding parameters)
  S4.parsePem = txt => {
    const t = String(txt || '').replace(/\\n/g, '\n').replace(/\\r/g, ''); const out = [];
    const re = /-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/g; let m;
    while ((m = re.exec(t))) { const j = b64d(m[2]); let o = null; try { o = JSON.parse(j); } catch (e) { o = null; } if (o && o.mybtp) out.push(Object.assign({ kind: o.mybtp, block: m[0] }, o)); else out.push({ kind: /KEY/.test(m[1]) ? 'key' : 'cert', foreign: true, block: m[0] }); }
    return out;
  };
  S4.fp = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).toUpperCase().padStart(8, '0'); };
  // the root CA of the SAP AI Core API host and of the BTP certificate endpoints (practice file practice/abap-islm/DigiCertGlobalRootG2.crt.pem)
  S4.ROOT_G2 = { subject: 'CN=DigiCert Global Root G2, OU=www.digicert.com, O=DigiCert Inc, C=US', fp: '0E3E2A07' };
  S4.ROOT_G2.issuer = S4.ROOT_G2.subject;

  /* ---------- the system's state ---------- */
  const PSE0 = () => [
    { id: 'SSLS DFAULT', t: 'SSL server Standard', own: { subject: 'CN=s4d.practice.example, OU=I0020000000, OU=SAP Web AS, O=SAP Trust Community, C=DE', issuer: 'CN=s4d.practice.example, OU=I0020000000, OU=SAP Web AS, O=SAP Trust Community, C=DE', fp: 'A11C0001' }, certs: [] },
    { id: 'SSLC ANONYM', t: 'SSL client Anonymous', own: { subject: 'CN=anonymous', issuer: 'CN=anonymous', fp: 'A11C0002' }, certs: [{ subject: 'CN=SAP Global Root CA, O=SAP AG, L=Walldorf, C=DE', fp: '5A9F0001' }] },
    { id: 'SSLC DFAULT', t: 'SSL client Standard', own: { subject: 'CN=S4D SSL client Standard, OU=I0020000000, OU=SAP Web AS, O=SAP Trust Community, C=DE', issuer: 'CN=S4D SSL client Standard, OU=I0020000000, OU=SAP Web AS, O=SAP Trust Community, C=DE', fp: 'A11C0003' },
      certs: [{ subject: 'CN=SAP Global Root CA, O=SAP AG, L=Walldorf, C=DE', fp: '5A9F0001' }, { subject: 'CN=Baltimore CyberTrust Root, OU=CyberTrust, O=Baltimore, C=IE', fp: '5A9F0002' }] },
  ];
  const seed = () => ({
    v: 1, sid: 'S4D', client: '100', user: 'DEVELOPER', notes: {}, tci: {}, req: 900011,
    tasks: [], roles: ['SAP_BC_BASIS_ADMIN', 'SAP_BR_DEVELOPER', 'SAP_BR_ADMINISTRATOR', 'Z_DEVELOPER'],
    users: { DEVELOPER: { first: 'Practice', last: 'Developer', type: 'A Dialog', roles: ['SAP_BC_BASIS_ADMIN', 'SAP_BR_DEVELOPER', 'Z_DEVELOPER'] }, DDIC: { first: '', last: 'DDIC', type: 'S System', roles: ['SAP_BC_BASIS_ADMIN'] } },
    bgrfc: { sup: null, inb: [], sched: [] },
    strust: { pses: PSE0(), idents: [{ id: 'ANONYM', d: 'Anonymous' }, { id: 'DFAULT', d: 'Standard' }], file: null },
    oa2c: [], sm59: [
      { name: 'NONE', type: '3', desc: 'Local system (no RFC)', host: '', port: '', fixed: 1 },
      { name: 'BACK', type: '3', desc: 'Back destination', host: '', port: '', fixed: 1 },
      { name: 'SAPOSS', type: '3', desc: 'Connection to SAP for Me (SAP Notes)', host: 'oss001', port: '', fixed: 1 },
      { name: 'SAP_COMMUNITY', type: 'G', desc: 'SAP Community', host: 'community.sap.com', port: '443', prefix: '/', ssl: true, pse: 'SSLC ANONYM', fixed: 1 }],
    reuse: [], ints: [], deps: [], classes: {}, adt: { open: [], cur: null, console: [], problems: [] }, vsc: { set: {}, allow: { destinations: [], 'packages-objectChanges': [] }, srv: false, chat: [] },
  });
  S4.X = () => { if (!S) return seed(); if (!S.s4x || S.s4x.v !== 1) S.s4x = seed(); return S.s4x; };
  S4.user = () => S4.X().users[S4.X().user];
  S4.hasRole = r => (S4.user().roles || []).includes(r);
  S4.nextReq = () => { const x = S4.X(); x.req += 1; return `S4DK${x.req}`; };

  /* ---------- SAP Notes ---------- */
  S4.NOTES = {
    3513374: { t: 'ISLM: Runtime for generative AI scenarios with SAP AI Core (usage types, ABAP AI SDK)', tci: true, comp: 'CA-ML-ISLM' },
    3490653: { t: 'ISLM: Side-by-side intelligent scenarios of type Generative AI in app Intelligent Scenarios', std: true, comp: 'CA-ML-ISLM' },
    3668194: { t: 'ISLM: Execution flow templates for the SAP AI Core orchestration service', comp: 'CA-ML-ISLM' },
    3682148: { t: 'ISLM: Prompt templates and grounding templates in intelligent scenario models', std: true, comp: 'CA-ML-ISLM' },
    3700379: { t: 'ISLM: Corrections for the synchronization of deployments with SAP AI Core', comp: 'CA-ML-ISLM' },
    2934135: { t: 'Note Assistant: Download of digitally signed SAP Notes', std: true, comp: 'BC-UPG-NA' },
  };
  S4.REQ_NOTES = ['3513374', '3490653', '3668194', '3682148', '3700379'];
  const noteDone = n => n && (n.impl === 'Completely implemented' || n.impl === 'Cannot be implemented' || n.proc === 'Not Relevant');
  S4.notesOk = () => { const x = S4.X(); return S4.REQ_NOTES.every(k => noteDone(x.notes[k])) && (x.notes['3513374'] || {}).impl === 'Completely implemented'; };
  S4.notesMissing = () => { const x = S4.X(); return S4.REQ_NOTES.filter(k => !noteDone(x.notes[k]) || (k === '3513374' && (x.notes[k] || {}).impl !== 'Completely implemented')); };

  /* ---------- SAP GUI for HTML frame ---------- */
  const G = S4.G = { f: {}, msg: null, t: '', sel: {}, mode: {} };
  S4.T = S4.T || {}; // transactions: S4.T[code] = { t: title, page(sub, ctx) -> { body, tools: [[label, fn, id, icon]], menu: [[label, items]], save, back } }
  S4.status = (t, m) => { G.msg = { t, m }; };
  S4.tx = (code, sub) => go(`#/s4/gui/${encodeURIComponent(code)}${sub ? '/' + sub : ''}`);
  S4.inp = (k, o = {}) => `<input class="sg-in ${o.cls || ''}" ${o.id ? `id="${o.id}"` : ''} data-k="${k}" style="${o.w ? `width:${o.w}` : ''}" value="${esc(G.f[k] != null ? G.f[k] : (o.v || ''))}" ${o.ro ? 'readonly' : ''} ${o.pw ? 'type="password"' : ''} ${o.req ? 'data-req="1"' : ''} placeholder="${esc(o.ph || '')}" data-inp="${cb(el => { G.f[k] = el.value; })}" ${o.enter ? `data-enter="${cb(o.enter)}"` : ''}>`;
  S4.sel = (k, opts, o = {}) => { const val = G.f[k] != null ? G.f[k] : (o.v || ''); return `<select class="sg-sel" ${o.id ? `id="${o.id}"` : ''} data-k="${k}" data-chg="${cb(el => { G.f[k] = el.value; if (o.re) render(); })}">${o.blank !== false ? '<option value=""></option>' : ''}${opts.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`; };
  S4.chk = (k, label, o = {}) => `<label class="sg-chk"><input type="checkbox" data-k="${k}" ${G.f[k] ? 'checked' : ''} data-chg="${cb(el => { G.f[k] = el.checked; if (o.re) render(); })}"> ${esc(label)}</label>`;
  S4.fld = (label, ctl, o = {}) => `<div class="sg-f"><label class="${o.req ? 'req' : ''}">${esc(label)}</label><div>${ctl}</div></div>`;
  S4.btn = (label, fn, o = {}) => `<button class="sg-b ${o.cls || ''}" ${o.id ? `id="${o.id}"` : ''} ${o.dis ? 'disabled' : ''} title="${esc(o.tip || label)}" data-cb="${cb(fn)}">${o.icon ? I(o.icon) : ''}${label ? `<span>${esc(label)}</span>` : ''}</button>`;
  S4.box = (title, html, o = {}) => `<fieldset class="sg-box ${o.cls || ''}"><legend>${esc(title)}</legend>${html}</fieldset>`;
  S4.tabs = (key, list, cur) => `<div class="sg-tabs">${list.map(([k, l]) => `<a class="${cur === k ? 'on' : ''}" data-tab="${k}" data-cb="${cb(() => { G.sel[key] = k; render(); })}">${esc(l)}</a>`).join('')}</div>`;
  S4.table = (cols, rows, o = {}) => `<table class="sg-t" ${o.id ? `id="${o.id}"` : ''}><tr>${o.pick ? '<th class="sg-pk"></th>' : ''}${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${rows.length ? rows.map((r, i) => `<tr class="${o.on === i ? 'on' : ''}" ${o.key ? `data-row="${esc(o.key(i))}"` : ''} ${o.pick ? `data-cb="${cb(() => o.pick(i))}"` : ''}>${o.pick ? `<td class="sg-pk">${o.on === i ? '■' : '□'}</td>` : ''}${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length + (o.pick ? 1 : 0)}" class="sg-empty">${esc(o.empty || 'No entries')}</td></tr>`}</table>`;
  S4.light = s => `<span class="sg-light ${s}" title="${s === 'g' ? 'OK' : s === 'y' ? 'Warning' : s === 'r' ? 'Error' : ''}"></span>`;
  // a popup in SAP GUI style (a MyBTP form with the GUI class)
  S4.popup = cfg => form(Object.assign({ cls: 'sg-pop', size: 'sm' }, cfg));

  function command(v) {
    v = String(v || '').trim(); if (!v) return;
    let c = v.replace(/^\/[no]/i, '').trim(); const up = c.toUpperCase();
    if (/^\/UI2\/FLP$/i.test(c)) { go('#/s4'); return; }
    if (up === 'F4469') { go('#/s4/app/F4469'); return; }
    if (up === 'F4470') { go('#/s4/app/F4470'); return; }
    if (up === 'OA2C_CONFIG') { emit('s4-tx', { code: 'OA2C_CONFIG' }); go('#/s4/oa2c'); return; }
    if (['SE80', 'SE24', 'SE38'].includes(up)) { S4.status('I', `Classes and programs of this system are edited with ABAP Development Tools (ADT): open Eclipse from "Your computer" on the launchpad.`); render(); return; }
    if (!S4.T[up]) { S4.status('E', `Transaction ${up} does not exist`); render(); return; }
    G.f = {}; S4.tx(up);
  }
  S4.command = command;

  function guiPage(ctx) {
    const code = decodeURIComponent(ctx.parts[1] || '').toUpperCase(); const sub = ctx.parts.slice(2).join('/');
    if (code !== G.t) { G.t = code; G.f = {}; G.lastTx = ''; }
    const T = code && S4.T[code];
    let pg; let title;
    if (!code) { title = 'SAP Easy Access'; pg = easyAccess(); }
    else if (!T) { title = 'SAP Easy Access'; pg = easyAccess(); S4.status('E', `Transaction ${code} does not exist`); }
    else { title = typeof T.t === 'function' ? T.t(sub) : T.t; pg = T.page(sub, ctx) || {}; if (!sub && G.lastTx !== code) { G.lastTx = code; emit('s4-tx', { code }); } }
    const m = G.msg; G.msg = null;
    const tools = (pg.tools || []).map(([l, fn, id, icon, o]) => S4.btn(l, fn, Object.assign({ id, icon }, o || {}))).join('');
    const menu = (pg.menu || []).map(([l, items], i) => `<button class="sg-mb" id="sgMenu${i}" data-cb="${cb(el => showMenu(el, items))}">${esc(l)}</button>`).join('');
    const html = `<div class="sg"><div class="sg-top"><span class="sg-logo">SAP</span><span class="sg-title" id="sgTitle">${esc(title)}</span><span class="grow"></span><span class="sg-sys">${S4.X().sid} (${S4.X().client}) · ${esc(S4.X().user)}</span></div>
      <div class="sg-bar"><div class="sg-menus">${menu}<button class="sg-mb" data-cb="${cb(el => showMenu(el, [{ label: 'SAP Easy Access', fn: () => go('#/s4/gui') }, { label: 'SAP Fiori launchpad (/n/UI2/FLP)', fn: () => go('#/s4') }, { label: 'Log off', fn: () => go('#/s4') }]))}">System</button></div>
        <span class="sg-okc">${I('accept')}<input id="sgCmd" class="sg-cmd" placeholder="Enter transaction code" data-enter="${cb(el => command(el.value))}"></span>
        <button class="sg-ib" title="Back (F3)" id="sgBack" data-cb="${cb(() => { if (pg.back) pg.back(); else if (sub) S4.tx(code); else go('#/s4/gui'); })}">${I('nav-back')}</button>
        <button class="sg-ib" title="Exit (Shift+F3)" data-cb="${cb(() => go('#/s4/gui'))}">${I('decline')}</button>
        ${pg.save ? `<button class="sg-ib sg-save" title="Save (Ctrl+S)" id="sgSave" data-cb="${cb(pg.save)}">${I('save')}</button>` : ''}
        ${pg.exec ? `<button class="sg-ib" title="Execute (F8)" id="sgExec" data-cb="${cb(pg.exec)}">${I('process')}</button>` : ''}</div>
      ${tools ? `<div class="sg-app">${tools}</div>` : ''}
      <div class="sg-body" id="sgBody">${pg.body || ''}</div>
      <div class="sg-status ${m ? 'm-' + m.t : ''}" id="sgStatus">${m ? `${S4.light(m.t === 'E' ? 'r' : m.t === 'W' ? 'y' : 'g')}<span>${esc(m.m)}</span>` : ''}</div></div>`;
    return { full: true, cls: 's4-page', title: `${title} · S4D`, html, after: pg.after };
  }
  function easyAccess() {
    const fav = [['SNOTE', 'Note Assistant'], ['STC01', 'Task Manager for Technical Configuration'], ['SU01', 'User Maintenance'], ['SBGRFCCONF', 'bgRFC Configuration'], ['STRUST', 'Trust Manager'], ['OA2C_CONFIG', 'OAuth 2.0 Clients'], ['SM59', 'Configuration of RFC Connections'], ['ISLM_REUSE_CFGV', 'Maintain Intelligent Scenario Usage'], ['F4469', 'Intelligent Scenarios'], ['F4470', 'Intelligent Scenario Management']];
    return { body: `<div class="sg-ea"><div class="sg-tree"><div class="sg-tn">${I('folder-blank')} Favorites</div>${fav.map(([c, t]) => `<a class="sg-tl" data-t="${c}" data-cb="${cb(() => command(c))}">${I('action')} ${esc(c)} - ${esc(t)}</a>`).join('')}
      <div class="sg-tn">${I('folder-blank')} SAP Menu</div><div class="sg-tl muted">${I('folder-blank')} Office</div><div class="sg-tl muted">${I('folder-blank')} Cross-Application Components</div><div class="sg-tl muted">${I('folder-blank')} Tools</div></div>
      <div class="sg-eah"><h3>SAP Easy Access</h3><p>Enter a transaction code in the command field (for example <b>SNOTE</b> or <b>/nSM59</b>), or double-click a favorite. <b>/n/UI2/FLP</b> opens the SAP Fiori launchpad.</p></div></div>` };
  }

  /* ---------- SNOTE: Note Assistant ---------- */
  S4.T.SNOTE = { t: sub => sub === 'download' ? 'SAP Note Download' : 'Note Assistant: Overview', page: sub => sub === 'download' ? snoteDl() : snoteOv() };
  function snoteOv() {
    const x = S4.X(); const list = Object.entries(x.notes); const sel = G.sel.note;
    const cur = sel && x.notes[sel];
    const impl = () => {
      if (!cur) { S4.status('E', 'Select an SAP Note first'); render(); return; }
      if (cur.impl === 'Completely implemented') { S4.status('I', `SAP Note ${sel} is already implemented`); render(); return; }
      if (cur.impl === 'Cannot be implemented') { S4.status('W', `SAP Note ${sel} cannot be implemented: its corrections are already in the standard of your release. Set it to Not Relevant.`); render(); return; }
      if (S4.NOTES[sel].tci && !x.tci[sel]) { S4.status('E', `SAP Note ${sel} is delivered as a Transport-Based Correction Instruction (TCI). Upload the TCI first.`); render(); return; }
      S4.popup({ title: `Implement SAP Note ${sel}`, fields: [{ name: 'i', type: 'html', html: `<p class="small">${esc(S4.NOTES[sel].t)}</p>` }, { name: 'read', type: 'checkbox', label: 'I have read and understood the SAP Note' }],
        submit: 'Continue', onSubmit: v => { if (!v.read) return 'Confirm that you have read the SAP Note';
          const r = S4.nextReq();
          setTimeout(() => S4.popup({ title: 'Prompt for local Workbench request', fields: [{ name: 'req', label: 'Request', value: r }, { name: 'd', label: 'Short Description', value: `SAP Note ${sel}`, req: true }], submit: 'Continue',
            onSubmit: () => { cur.impl = 'Completely implemented'; cur.proc = 'Completed'; cur.req = r; save(); emit('snote', { op: 'implement', note: sel }); S4.status('S', `SAP Note ${sel} implemented successfully (request ${r})`); render(); } }), 50);
        } });
    };
    const setProc = p => { if (!cur) { S4.status('E', 'Select an SAP Note first'); render(); return; } if (p === 'Not Relevant' && cur.impl === 'Completely implemented') { S4.status('E', 'An implemented SAP Note cannot be set to Not Relevant. Reset its implementation first.'); render(); return; } cur.proc = p; save(); emit('snote', { op: 'status', note: sel, proc: p }); S4.status('S', `Processing status of SAP Note ${sel} set to ${p}`); render(); };
    const upTci = () => S4.popup({ title: 'Upload TCI', fields: [{ name: 'file', label: 'TCI file (SAR)', type: 'file', accept: '.sar,.SAR,.pat,.PAT', req: true, hint: 'The file of the note\'s correction instruction (Note › Correction Instructions › Software Component Versions › Download). Practice file: practice/abap-islm/TCI_3513374.SAR' }], submit: 'Upload',
      onSubmit: v => { const n = (v.file__name || '') + ' ' + String(v.file || '').slice(0, 400); const m = Object.keys(S4.NOTES).find(k => S4.NOTES[k].tci && n.includes(k)); if (!m) return 'This file is not the TCI of an SAP Note in your worklist.'; x.tci[m] = v.file__name; if (x.notes[m]) x.notes[m].tciDone = true; save(); emit('snote', { op: 'tci', note: m }); S4.status('S', `TCI for SAP Note ${m} uploaded and imported. The note can be implemented now.`); render(); } });
    const rows = list.map(([k, n]) => [`<b>${k}</b>`, esc(S4.NOTES[k] ? S4.NOTES[k].t : ''), `${S4.light(n.impl === 'Completely implemented' ? 'g' : n.impl === 'Cannot be implemented' ? 'y' : 'r')} ${esc(n.impl)}${S4.NOTES[k] && S4.NOTES[k].tci ? ` <span class="sg-tag">${x.tci[k] ? 'TCI uploaded' : 'TCI'}</span>` : ''}`, esc(n.proc), String(n.ver || 1)]);
    return { tools: [['Download SAP Note', () => S4.tx('SNOTE', 'download'), 'snDl', 'download'], ['Implement SAP Note', impl, 'snImpl', 'process'], ['Upload TCI', upTci, 'snTci', 'upload'], ['Set Processing Status', el => showMenu(el, ['New', 'In Processing', 'Completed', 'Not Relevant'].map(p => ({ label: p, fn: () => setProc(p) }))), 'snProc', 'edit']],
      menu: [['Goto', [{ label: 'Download SAP Note', fn: () => S4.tx('SNOTE', 'download') }, { label: 'Upload TCI', fn: upTci }]]],
      body: `<div class="sg-split"><div class="sg-tree"><div class="sg-tn">${I('folder-blank')} SAP Notes (${list.length})</div>${['New', 'In Processing', 'Completed', 'Not Relevant'].map(p => `<div class="sg-tl">${I('folder-blank')} ${p} (${list.filter(([, n]) => n.proc === p).length})</div>`).join('')}</div>
        <div class="grow">${S4.table(['Note', 'Short Text', 'Implementation Status', 'Processing Status', 'Version'], rows, { id: 'snList', pick: i => { G.sel.note = list[i][0]; render(); }, on: list.findIndex(([k]) => k === sel), key: i => list[i][0], empty: 'No SAP Notes in your worklist. Choose Download SAP Note.' })}</div></div>` };
  }
  function snoteDl() {
    const x = S4.X(); const multi = G.f.multi || [];
    const exec = () => {
      const nums = [...new Set([G.f.num].concat(multi).map(s => String(s || '').trim()).filter(Boolean))];
      if (!nums.length) { S4.status('E', 'Enter at least one SAP Note number'); render(); return; }
      const bad = nums.filter(n => !/^\d{5,8}$/.test(n) || !S4.NOTES[n]); if (bad.length) { S4.status('E', `SAP Note ${bad[0]} does not exist or is not released for your system`); render(); return; }
      nums.forEach(n => { if (!x.notes[n]) x.notes[n] = { impl: S4.NOTES[n].std ? 'Cannot be implemented' : 'Can be implemented', proc: 'New', ver: S4.NOTES[n].std ? 3 : 7, at: Date.now() }; });
      save(); emit('snote', { op: 'download', notes: nums }); G.f = {}; S4.status('S', `${plural(nums.length, 'SAP Note')} downloaded`); S4.tx('SNOTE');
    };
    const multiDlg = () => S4.popup({ title: 'Multiple Selection for SAP Note Number', fields: [{ name: 'v', label: 'Select Single Values (one per line)', type: 'textarea', rows: 8, value: multi.join('\n'), hint: 'Paste several numbers at once.' }], submit: 'Copy',
      onSubmit: v => { G.f.multi = String(v.v || '').split(/[\s,;]+/).filter(Boolean); render(); } });
    return { exec, tools: [['Execute', exec, 'snExec', 'process']],
      body: S4.box('SAP Note Download', `${S4.fld('SAP Note Number', S4.inp('num', { w: '10rem', id: 'snNum' }) + ` <button class="sg-ib" id="snMulti" title="Multiple Selection" data-cb="${cb(multiDlg)}">${I('arrow-right')}</button> ${multi.length ? `<span class="sg-tag">${multi.length} values</span>` : ''}`)}
        ${S4.fld('Download from', `<label class="sg-chk"><input type="radio" checked> SAP Support Portal (via digitally signed download)</label>`)}`) };
  }

  /* ---------- STC01: Task Manager for Technical Configuration ---------- */
  const TASKLISTS = { SAP_FIORI_CONTENT_ACTIVATION: 'Activation of SAP Fiori apps (business roles, OData services, ICF nodes)', SAP_GATEWAY_BASIC_CONFIG: 'SAP Gateway basic configuration', SAP_FIORI_FOUNDATION_S4: 'SAP Fiori foundation for SAP S/4HANA', SAP_BASIS_SSL_CHECK: 'Check SSL configuration' };
  const BROLES = { SAP_BR_ANALYTICS_SPECIALIST: 'Analytics Specialist', SAP_BR_ADMINISTRATOR: 'Administrator', SAP_BR_EMPLOYEE: 'Employee', SAP_BR_GL_ACCOUNTANT: 'General Ledger Accountant', SAP_BR_PURCHASER: 'Purchaser' };
  S4.T.STC01 = { t: sub => sub ? `Task List Run ${sub}` : 'Task Manager for Technical Configuration', page: sub => sub ? stcRun(sub) : stcStart() };
  function stcStart() {
    const exec = () => { const l = String(G.f.list || '').trim().toUpperCase(); if (!l) { S4.status('E', 'Enter a task list'); render(); return; } if (!TASKLISTS[l]) { S4.status('E', `Task list ${l} does not exist`); render(); return; }
      const x = S4.X(); const run = { id: `${l}_${Date.now().toString(36).toUpperCase()}`, list: l, tasks: stcTasks(l), roles: [], status: 'new' }; x.tasks.push(run); save(); G.f = {}; S4.tx('STC01', run.id); };
    const x = S4.X();
    return { exec, tools: [['Execute', exec, 'stcExec', 'process']], body: S4.box('Task List', S4.fld('Task List', S4.inp('list', { w: '22rem', id: 'stcList', enter: exec }) + ` <button class="sg-ib" title="Possible entries" data-cb="${cb(el => showMenu(el, Object.entries(TASKLISTS).map(([k, d]) => ({ label: `${k} - ${d}`, fn: () => { G.f.list = k; render(); } }))))}">${I('value-help')}</button>`))
      + S4.box('Task List Runs', S4.table(['Task List Run', 'Status', 'Business Roles'], x.tasks.slice().reverse().map(r => [`<a data-cb="${cb(() => S4.tx('STC01', r.id))}">${esc(r.id)}</a>`, `${S4.light(r.status === 'done' ? 'g' : r.status === 'warn' ? 'y' : '')} ${esc(r.status === 'done' ? 'Finished' : r.status === 'warn' ? 'Finished with warnings' : r.status === 'run' ? 'Running' : 'Not started')}`, esc(r.roles.join(', '))]), { empty: 'No runs yet' })) };
  }
  function stcTasks(l) {
    if (l !== 'SAP_FIORI_CONTENT_ACTIVATION') return [{ k: 'chk', t: 'Check prerequisites', on: true }, { k: 'cfg', t: TASKLISTS[l], on: true }];
    return [{ k: 'chk', t: 'Check prerequisites for SAP Fiori content activation', on: true }, { k: 'roles', t: 'Enter list of SAP Business Roles to be activated (optional)', on: false, params: true },
      { k: 'odata', t: 'Activate OData services of the business roles', on: true }, { k: 'icf', t: 'Activate ICF nodes of the SAPUI5 applications', on: true }, { k: 'gen', t: 'Generate PFCG roles from the business role templates (Z_ copies)', on: true }, { k: 'log', t: 'Write activation log', on: true }];
  }
  function stcRun(id) {
    const x = S4.X(); const r = x.tasks.find(t => t.id === id); if (!r) return { body: '<p>Unknown task list run.</p>' };
    const fill = () => S4.popup({ title: 'Define Business Roles', fields: [{ name: 'roles', label: 'SAP Business Roles (one per line)', type: 'textarea', rows: 5, value: r.roles.join('\n') }], submit: 'Continue',
      onSubmit: v => { const l = String(v.roles || '').split(/[\s,;]+/).map(s => s.trim().toUpperCase()).filter(Boolean); const bad = l.find(b => !BROLES[b]); if (bad) return `Business role ${bad} does not exist`; r.roles = l; save(); render(); } });
    const exec = () => {
      if (r.status === 'run') return; const rt = r.tasks.find(t => t.k === 'roles');
      r.status = 'run'; r.tasks.forEach(t => { t.st = t.on ? 'run' : ''; }); save(); render();
      setTimeout(() => {
        const roles = rt && rt.on ? r.roles : [];
        r.tasks.forEach(t => { if (!t.on) return; t.st = 'g'; t.msg = ''; });
        if (rt && rt.on && !roles.length) { rt.st = 'y'; rt.msg = 'No business roles entered (Fill Parameters)'; }
        const gen = r.tasks.find(t => t.k === 'gen'); if (gen && gen.on) { const made = roles.map(b => b.replace(/^SAP_/, 'Z_')); made.forEach(z => { if (!x.roles.includes(z)) x.roles.push(z); }); gen.msg = made.length ? `Generated: ${made.join(', ')}` : 'Nothing to generate'; if (!made.length) gen.st = 'y'; r.made = made; }
        r.status = r.tasks.some(t => t.st === 'y') ? 'warn' : 'done'; save(); emit('stc01', { list: r.list, roles: roles.slice(), made: r.made || [], status: r.status });
        S4.status(r.status === 'done' ? 'S' : 'W', r.status === 'done' ? 'Task list run finished successfully' : 'Task list run finished with warnings'); render();
      }, 1800);
    };
    const rows = r.tasks.map(t => [`<input type="checkbox" data-task="${t.k}" ${t.on ? 'checked' : ''} ${r.status === 'run' || t.k === 'chk' ? 'disabled' : ''} data-chg="${cb(el => { t.on = el.checked; save(); render(); })}">`, t.st === 'run' ? '<span class="sg-spin"></span>' : t.st ? S4.light(t.st) : '', esc(t.t), t.params ? `<button class="sg-ib" title="Fill Parameters" data-fill="${t.k}" data-cb="${cb(fill)}">${I('edit')}</button>${r.roles.length ? ` <span class="sg-tag">${esc(r.roles.join(', '))}</span>` : ''}` : '', esc(t.msg || '')]);
    return { exec, tools: [['Execute (F8)', exec, 'stcRun', 'process'], ['Fill Parameters', fill, 'stcFill', 'edit']], back: () => S4.tx('STC01'),
      body: `<div class="sg-sub">Task list <b>${esc(r.list)}</b> · ${esc(TASKLISTS[r.list] || '')}</div>${S4.table(['', 'Status', 'Task', 'Parameter', 'Log'], rows, { id: 'stcTasks' })}` };
  }

  /* ---------- SU01: User Maintenance ---------- */
  S4.T.SU01 = { t: sub => sub ? `Maintain User ${sub.split('/')[0]}` : 'User Maintenance: Initial Screen', page: sub => sub ? su01Edit(sub.split('/')[0], sub.split('/')[1] === 'change') : su01Start() };
  function su01Start() {
    const x = S4.X(); const open = ch => { const u = String(G.f.user || '').trim().toUpperCase(); if (!u) { S4.status('E', 'Enter a user'); render(); return; } if (!x.users[u]) { S4.status('E', `User ${u} does not exist`); render(); return; } G.f = {}; S4.tx('SU01', `${u}/${ch ? 'change' : 'show'}`); };
    return { tools: [['Change', () => open(true), 'suChange', 'edit'], ['Display', () => open(false), 'suShow', 'display']], body: S4.box('User', S4.fld('User', S4.inp('user', { w: '14rem', id: 'suUser', v: '', enter: () => open(true) }))) };
  }
  function su01Edit(name, ch) {
    const x = S4.X(); const u = x.users[name]; if (!u) return { body: '<p>Unknown user</p>' };
    if (!G.f._init) { G.f._init = 1; G.f.roles = (u.roles || []).slice(); }
    const tab = G.sel.su01 || 'roles';
    const saveU = () => { if (!ch) return; const bad = G.f.roles.find(r => !x.roles.includes(r)); if (bad) { S4.status('E', `Role ${bad} does not exist`); render(); return; } u.roles = G.f.roles.slice(); save(); emit('su01', { user: name, roles: u.roles.slice() }); S4.status('S', `User ${name} saved`); render(); };
    const addRole = () => { const r = String(G.f.newRole || '').trim().toUpperCase(); if (!r) return; if (!x.roles.includes(r)) { S4.status('E', `Role ${r} does not exist`); render(); return; } if (!G.f.roles.includes(r)) G.f.roles.push(r); G.f.newRole = ''; render(); };
    const body = tab === 'roles' ? S4.table(['Role', 'Type', 'Valid From', 'Valid To', ''], G.f.roles.map(r => [esc(r), 'Single Role', nowD(), '31.12.9999', ch ? `<button class="sg-ib" title="Delete Row" data-cb="${cb(() => { G.f.roles = G.f.roles.filter(y => y !== r); render(); })}">${I('delete')}</button>` : '']), { id: 'suRoles' })
      + (ch ? `<div class="sg-row">${S4.inp('newRole', { w: '20rem', id: 'suNewRole', ph: 'Role', enter: addRole })} <button class="sg-ib" title="Possible entries" data-cb="${cb(el => showMenu(el, x.roles.map(r => ({ label: r, fn: () => { G.f.newRole = r; render(); } }))))}">${I('value-help')}</button> ${S4.btn('Add Role', addRole, { id: 'suAddRole', icon: 'add' })}</div>` : '')
      : tab === 'addr' ? S4.box('Person', S4.fld('Last name', `<input class="sg-in" value="${esc(u.last)}" readonly>`) + S4.fld('First name', `<input class="sg-in" value="${esc(u.first)}" readonly>`))
        : S4.box('Logon Data', S4.fld('User Type', `<input class="sg-in" value="${esc(u.type)}" readonly>`) + S4.fld('Password', '<input class="sg-in" value="********" readonly>'));
    return { save: ch ? saveU : null, back: () => S4.tx('SU01'), body: `<div class="sg-sub">User <b>${esc(name)}</b> ${ch ? '(change)' : '(display)'}</div>${S4.tabs('su01', [['addr', 'Address'], ['logon', 'Logon Data'], ['roles', 'Roles'], ['prof', 'Profiles']], tab)}<div class="sg-tabc">${body}</div>` };
  }

  /* ---------- SBGRFCCONF: bgRFC Configuration ---------- */
  S4.T.SBGRFCCONF = { t: 'bgRFC Configuration', page: () => bgrfc() };
  function bgrfc() {
    const x = S4.X(); const B = x.bgrfc; const tab = G.sel.bg || 'sup';
    const supDlg = () => S4.popup({ title: 'Create RFC Destination for Supervisor', fields: [{ name: 'dest', label: 'Destination Name', req: true, value: 'BGRFC_SUPERVISOR' }, { name: 'user', label: 'User Name', req: true }, { name: 'pw', label: 'Password', type: 'password', req: true }, { name: 'mk', type: 'checkbox', label: 'Create User' }], submit: 'Save',
      onSubmit: v => { const un = v.user.trim().toUpperCase(); if (!x.users[un] && !v.mk) return `User ${un} does not exist. Select Create User.`; if (!x.users[un]) x.users[un] = { first: '', last: 'bgRFC supervisor', type: 'B System', roles: ['SAP_BC_BGRFC_SUPERVISOR'] };
        B.sup = { dest: v.dest.trim().toUpperCase(), user: un }; if (!x.sm59.some(d => d.name === B.sup.dest)) x.sm59.push({ name: B.sup.dest, type: '3', desc: 'bgRFC supervisor destination', host: '', port: '' }); save(); emit('bgrfc', { op: 'supervisor', dest: B.sup.dest, user: un }); S4.status('S', `Supervisor destination ${B.sup.dest} saved`); render(); } });
    const inbDlg = () => { let pf = []; S4.popup({ title: 'Configure Inbound Destination', fields: [{ name: 'name', label: 'Inb. Dest. Name', req: true }, { name: 'pf', label: 'Queue Prefixes (one per line)', type: 'textarea', rows: 3, req: true }, { name: 'log', type: 'checkbox', label: 'Logon/Server Group (none: all application servers)' }], submit: 'Save',
      onSubmit: v => { const n = v.name.trim().toUpperCase(); pf = String(v.pf).split(/[\s,;]+/).filter(Boolean); if (B.inb.some(d => d.name === n)) return `Inbound destination ${n} already exists`; B.inb.push({ name: n, prefixes: pf }); save(); emit('bgrfc', { op: 'inbound', name: n, prefixes: pf }); S4.status('S', `Inbound destination ${n} saved`); render(); } }); };
    const schDlg = () => S4.popup({ title: 'Create Scheduler Settings', fields: [{ name: 'kind', label: 'Destination type', type: 'radio', value: 'Inbound', options: ['Inbound', 'Outbound'] }, { name: 'dest', label: 'Inbound Destination', type: 'select', options: B.inb.map(d => d.name), show: v => v.kind === 'Inbound', hint: B.inb.length ? '' : 'Create an inbound destination first (Define Inbound Dest.).' }, { name: 'n', label: 'Max. number of schedulers', value: '1' }], submit: 'Save',
      onSubmit: v => { if (v.kind !== 'Inbound') return 'For ISLM create a scheduler for the inbound destination'; if (!v.dest) return 'Select the inbound destination'; if (B.sched.some(s => s.dest === v.dest)) return `A scheduler for ${v.dest} already exists`; B.sched.push({ kind: 'Inbound', dest: v.dest, n: +v.n || 1 }); save(); emit('bgrfc', { op: 'scheduler', dest: v.dest }); S4.status('S', `Scheduler settings for inbound destination ${v.dest} saved`); render(); } });
    const tabs = [['sup', 'Define Supervisor Dest.'], ['inb', 'Define Inbound Dest.'], ['sch', 'Scheduler: Destination'], ['sys', 'Scheduler: System']];
    const body = tab === 'sup' ? `${S4.btn('Create', supDlg, { id: 'bgSupCreate', icon: 'create' })}${S4.table(['Destination', 'User'], B.sup ? [[esc(B.sup.dest), esc(B.sup.user)]] : [], { id: 'bgSup', empty: 'No supervisor destination' })}`
      : tab === 'inb' ? `${S4.btn('Create', inbDlg, { id: 'bgInbCreate', icon: 'create' })}${S4.table(['Inb. Dest. Name', 'Queue Prefixes'], B.inb.map(d => [esc(d.name), esc(d.prefixes.join(', '))]), { id: 'bgInb', empty: 'No inbound destinations' })}`
        : tab === 'sch' ? `${S4.btn('Create', schDlg, { id: 'bgSchCreate', icon: 'create' })}${S4.table(['Type', 'Destination', 'Max. Schedulers'], B.sched.map(s => [s.kind, esc(s.dest), String(s.n)]), { id: 'bgSch', empty: 'No scheduler settings' })}`
          : S4.box('System-wide scheduler settings', S4.fld('Max. number of schedulers', '<input class="sg-in" value="10" readonly>'));
    return { body: `${S4.tabs('bg', tabs, tab)}<div class="sg-tabc">${body}</div>` };
  }
  // bgRFC queue usable by ISLM: an inbound destination with queue prefix ISLM_ and a scheduler for it
  S4.bgrfcOk = () => { const B = S4.X().bgrfc; const d = B.inb.find(i => i.prefixes.some(p => /^ISLM_?$/i.test(p))); return !!(B.sup && d && B.sched.some(s => s.dest === d.name)); };
  S4.bgrfcWhy = () => { const B = S4.X().bgrfc; if (!B.sup) return 'No bgRFC supervisor destination (SBGRFCCONF › Define Supervisor Dest.)'; const d = B.inb.find(i => i.prefixes.some(p => /^ISLM_?$/i.test(p))); if (!d) return 'No bgRFC inbound destination with queue prefix ISLM_ (SBGRFCCONF › Define Inbound Dest.)'; if (!B.sched.some(s => s.dest === d.name)) return `No scheduler for inbound destination ${d.name}: the ISLM queues are not processed (SBGRFCCONF › Scheduler: Destination)`; return ''; };

  /* ---------- SAP Fiori launchpad of S4D ---------- */
  function flp(ctx) {
    const x = S4.X(); const space = ctx.q.space || 'home'; const ana = S4.hasRole('Z_BR_ANALYTICS_SPECIALIST');
    emit('s4-flp', { space, analytics: ana });
    const tile = (t, s, ic, h, id) => `<a class="s4-tile" id="${id}" href="${h}"><div class="s4-tt">${esc(t)}</div><div class="s4-ts">${esc(s)}</div><span class="s4-ti">${I(ic)}</span></a>`;
    const homeTiles = tile('SAP GUI for HTML', 'SAP Easy Access', 'sap-box', '#/s4/gui', 's4tGui') + tile('Maintain Business Users', 'SU01', 'employee', '#/s4/gui/SU01', 's4tSu01');
    const spaces = [['home', 'My Home'], ['analytics', 'Analytics']];
    let body;
    if (space === 'analytics') body = ana ? `<h3 class="s4-sec">Intelligent Scenarios</h3><div class="s4-tiles">${tile('Intelligent Scenarios', 'F4469', 'machine', '#/s4/app/F4469', 's4tInts')}${tile('Intelligent Scenario Management', 'F4470', 'process', '#/s4/app/F4470', 's4tIslm')}</div>`
      : `<div class="s4-empty">${I('locked')}<h3>No apps in this space</h3><p>Your user ${esc(x.user)} has no business role with apps for the Analytics space. Generate Z_BR_ANALYTICS_SPECIALIST with task list SAP_FIORI_CONTENT_ACTIVATION (STC01) and assign it in SU01.</p></div>`;
    else body = `<h3 class="s4-sec">Apps</h3><div class="s4-tiles">${homeTiles}</div><h3 class="s4-sec">Your computer</h3><div class="s4-tiles">${tile('Eclipse with ABAP Development Tools', 'Project S4D_100_developer_en', 'source-code', '#/s4/adt', 's4tAdt')}${tile('VS Code with ABAP Development Tools', 'Destination S4D_100', 'syntax', '#/s4/vscode', 's4tVsc')}</div>`;
    return { full: true, cls: 's4-page', title: 'SAP Fiori launchpad · S4D', html: `<div class="s4-flp"><div class="s4-sh"><span class="sg-logo">SAP</span><b>Home</b><span class="grow"></span><span class="small">${x.sid} (${x.client}) · ${esc(x.user)}</span></div>
      <div class="s4-spaces">${spaces.map(([k, l]) => `<a class="${space === k ? 'on' : ''}" id="s4sp-${k}" href="#/s4?space=${k}">${l}</a>`).join('')}</div><div class="s4-flpb">${body}</div></div>` };
  }

  S4.pages = S4.pages || {};
  Products.s4 = { title: 'SAP S/4HANA (S4D)', homeHash: '#/s4', page: ctx => {
    const p = ctx.parts[0] || '';
    if (p === 'gui') return guiPage(ctx);
    if (S4.pages[p]) return S4.pages[p](ctx);
    return flp(ctx);
  } };
  if (typeof SWITCH !== 'undefined') SWITCH.splice(SWITCH.length - 2, 0, { t: 'SAP S/4HANA (S4D)', s: 'Practice system for ABAP AI with ISLM', i: 'sap-box', h: '#/s4' });
})();
