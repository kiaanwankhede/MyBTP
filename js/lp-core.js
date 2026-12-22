/* SAP AI Launchpad (dummy): the floating Horizon frame, side navigation, Workspaces, and helpers that the lp-*.js screens share.
   Sources: SAP Help "SAP AI Launchpad" (Cloud edition: Workspaces, Add Connection to SAP AI Core, Manage a Connection, Set Resource Group),
   and the class screenshots in MyNotes books/sap-ai/images (launchpad-workspaces-empty, launchpad-create-connection, launchpad-resource-groups,
   launchpad-left-menu, launchpad-grounding-tooltip). Screens not rebuilt yet still come from the first cut in launchpad.js. */
'use strict';
(function () {
  const OLD = Products.launchpad;
  const base = '#/launchpad';
  const LP = window.LP = { pages: {}, ui: { connQ: '', rgQ: '', hdrCollapsed: false }, hooks: [] };
  const L = LP.L = p => `${base}/${p}`;
  const ai = LP.ai = () => S.ai;
  const conn = LP.conn = () => ai().connections.find(c => c.id === ai().conn);
  const rgObj = LP.rgObj = () => ai().rgs.find(r => r.id === ai().rg);
  LP.inRg = list => list.filter(x => x.rg === ai().rg);

  /* ---------- state upgrades (old browsers keep their data) ---------- */
  function ensure() {
    const a = S.ai; LP.hooks.forEach(f => f(a)); if ((a._lpv || 0) >= 4) return;
    const sa = Cockpit.SA && Cockpit.SA('sa-ai');
    a.connections.forEach(c => { c.created = c.created || '2026-04-17T08:12:00.000Z'; c.tenantId = c.tenantId || guid(); c.type = c.type || 'Secret'; c.instanceId = c.instanceId || guid(); });
    a.rgs.forEach(r => {
      r.created = r.created || (r.id === 'grounding' ? '2026-05-10T10:21:00.000Z' : '2026-04-17T08:14:00.000Z');
      r.labels = r.labels || []; r.status = r.status || 'PROVISIONED';
      r.zoneId = r.zoneId || (sa ? sa.tenantId : guid()); r.subaccountId = r.subaccountId || (sa ? sa.saId : guid()); r.instanceId = r.instanceId || (a.connections[0] || {}).instanceId || guid();
    });
    a._lpv = 4; save();
  }
  LP.ensure = ensure;

  /* ---------- small shared helpers ---------- */
  // provider marks: neutral initials instead of company logos
  const PROV = { Amazon: ['Am', '#7a5a00'], Anthropic: ['An', '#5b4636'], Cohere: ['Co', '#3b6e5b'], Google: ['G', '#1a73e8'], 'Mistral AI': ['Mi', '#c3501b'], NVIDIA: ['Nv', '#4f7a00'],
    OpenAI: ['Oa', '#0070f2'], Perplexity: ['Px', '#1f6f78'], 'Prior Labs': ['PL', '#6c32a9'], SAP: ['S', '#0a6ed1'], Meta: ['Me', '#2851a3'], DeepSeek: ['Ds', '#3755b8'], 'AI21 Labs': ['A2', '#a82a6b'] };
  LP.plogo = (prov, size) => { const [t, c] = PROV[prov] || [String(prov || '?').slice(0, 2), '#556b82']; return `<span class="plogo ${size || ''}" style="--pc:${c}" title="${esc(prov)}">${esc(t)}</span>`; };
  LP.CAP_ICON = { 'Embedding': 'document-text', 'Image Generation': 'palette', 'Image Recognition': 'show', 'Reasoning': 'org-chart', 'Speech To Speech': 'sys-help', 'Speech To Text': 'microphone', 'Text Generation': 'write-new-document' };
  LP.IN_ICON = { Audio: 'sound', Image: 'image-viewer', PDF: 'pdf-attachment', Text: 'text', Video: 'video' };
  LP.chips = m => `<div class="mchips">${m.caps.slice().sort().map(c => `<span class="mchip cap" title="${esc(c)}"><ui5-icon name="${LP.CAP_ICON[c] || 'product'}"></ui5-icon></span>`).join('')}${m.inputs.slice().sort().map(i => `<span class="mchip in" title="${esc(i)}"><ui5-icon name="${LP.IN_ICON[i] || 'document'}"></ui5-icon></span>`).join('')}</div>`;
  LP.day = iso => { const d = new Date(iso); return isNaN(d) ? esc(iso || '-') : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  // page header used by the launchpad apps: breadcrumbs, big title, grey sub text, actions on the right
  LP.head = (trail, title, sub, actions) => `<div class="lp-head">${trail && trail.length ? crumbs(trail) : ''}<div class="lp-tl"><h1>${title}</h1><div class="acts">${actions || ''}</div></div>${sub ? `<div class="lp-sub">${sub}</div>` : ''}</div>`;
  // object page section drawn as a white card with its title inside (model cards, template details)
  LP.sec = (id, title, html, actions) => `<section class="osec lp-sec" id="sec-${esc(id)}" data-sec="${esc(id)}"><div class="lp-card"><div class="lp-ch"><span>${title}</span>${actions || ''}</div><div class="lp-cb">${html}</div></div></section>`;
  LP.field = (label, inner, req, extra) => `<div class="lpf ${extra || ''}"><ui5-label show-colon ${req ? 'required' : ''} wrapping-type="Normal">${esc(label)}</ui5-label>${inner}</div>`;
  // ask for a resource group where a screen needs one
  LP.needRg = fn => !conn() ? LP.nothing('Select an AI API connection in Workspaces first.') : !rgObj() ? LP.nothing('Select a resource group in Workspaces first.') : fn();
  LP.nothing = text => `<div class="lp-empty">${illus('tnt/Systems', 'No workspace selected', text, `<ui5-button design="Emphasized" data-cb="${cb(() => go(L('workspaces')))}">Go to Workspaces</ui5-button>`)}</div>`;
  // {{?name}}; SAP's samples also write {{ ?name }}
  LP.vars = text => [...new Set([...String(text).matchAll(/\{\{\s*\?([\w.-]+)\s*\}\}/g)].map(m => m[1]))];
  LP.fill = (text, vals) => String(text).replace(/\{\{\s*\?([\w.-]+)\s*\}\}/g, (m, k) => vals[k] ?? m);
  LP.orchDeployment = () => LP.inRg(ai().deployments).find(d => { const c = ai().configs.find(c => c.id === d.config); return c && c.scenario === 'orchestration' && d.status === 'RUNNING'; });
  /* model restriction (SAP Help, "Model Restriction"): the configuration of an orchestration deployment can carry
     modelFilterList, a JSON list of { "modelName", "modelVersions" } (no versions = every version), and modelFilterListType,
     allow (only these models) or deny (all but these). The orchestration service refuses the other models. */
  LP.modelFilter = d => {
    const c = d && (ai().configs || []).find(x => x.id === d.config); const p = (c && c.params) || {}; const raw = String(p.modelFilterList || '').trim(); const type = String(p.modelFilterListType || '').trim();
    if (!raw && !type) return null;
    let list; try { list = JSON.parse(raw); } catch (e) { return { err: 'modelFilterList is not valid JSON. Expected a list such as [{"modelName": "gpt-4o-mini", "modelVersions": ["2024-07-18"]}].' }; }
    if (!Array.isArray(list) || !list.length || list.some(x => !x || typeof x.modelName !== 'string' || !x.modelName.trim() || (x.modelVersions !== undefined && !Array.isArray(x.modelVersions)))) return { err: 'modelFilterList must be a list of objects with modelName and, if needed, a list modelVersions.' };
    if (type !== 'allow' && type !== 'deny') return { err: `modelFilterListType must be allow or deny${type ? `, not ${type}` : ''}.` };
    return { type, list };
  };
  // '' when the deployment lets the model through, else the message of the orchestration service
  LP.modelRefused = (d, id, version) => {
    const f = LP.modelFilter(d); if (!f || f.err) return '';
    const v = !version || version === 'latest' ? (MODELS.find(m => m.id === id) || {}).version : version;
    const hit = f.list.some(x => x.modelName === id && (!(x.modelVersions || []).length || x.modelVersions.map(String).includes(String(v))));
    return (f.type === 'allow') === hit ? '' : `Model ${id} not supported.`;
  };
  // disclaimer set in Generative AI Hub > Administration; shown on Chat and Prompt Editor while active
  LP.disc = () => { const a = ai(); if (!a.disclaimer || typeof a.disclaimer !== 'object') a.disclaimer = { title: 'Generic Disclaimer (Ethics or Data related)', details: 'Do not send personal data to any model. This includes customer data, personal data of customers and personal data of employees.', active: true }; return a.disclaimer; };
  LP.bytes = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(2)} KB` : `${(n / 1048576).toFixed(2)} MB`;

  /* ---------- side navigation (as in launchpad-left-menu) ---------- */
  const GENAI = ['models', 'grounding', 'chat', 'prompt-editor', 'orchestration', 'prompts', 'optimizations', 'admin'];
  function nav(ctx) {
    const c = !!conn(); const r = !!rgObj(); const g = r && rgObj().grounding;
    const items = [{ label: 'Workspaces', icon: 'copy', href: L('workspaces'), match: base }];
    if (!c) return items;
    const noRg = 'Select a resource group in Workspaces to use this app';
    const it = (label, p, dis) => dis ? { label, disabled: dis } : { label, href: L(p) };
    const cur = ctx.parts[0] || 'workspaces';
    items.push({ label: 'Generative AI Hub', icon: 'lab', open: cur === 'workspaces' || GENAI.includes(cur), children: [
      it('Model Library', 'models'),
      it('Grounding Management', 'grounding', !r ? noRg : !g ? 'Document Grounding is not enabled for this Resource Group' : null),
      it('Chat', 'chat', !r && noRg), it('Prompt Editor', 'prompt-editor', !r && noRg), it('Orchestration', 'orchestration', !r && noRg),
      it('Prompt Management', 'prompts', !r && noRg), it('Optimizations', 'optimizations', !r && noRg), it('Administration', 'admin')] });
    items.push({ label: 'SAP AI Core Administration', icon: 'user-settings', children: [it('Git Repositories', 'git'), it('Applications', 'apps'), it('Docker Registry Secrets', 'docker'), it('Resource Groups', 'rgs'), it('Object Store Secrets', 'os', !r && noRg), it('Generic Secrets', 'generic', !r && noRg)] });
    items.push({ label: 'ML Operations', icon: 'performance', children: [['Overview', 'ml'], ['Scenarios', 'scenarios'], ['Configurations', 'configs'], ['Executions', 'executions'], ['Deployments', 'deployments'], ['Schedules', 'schedules'], ['Datasets', 'datasets'], ['Models', 'aimodels'], ['Result Sets', 'results'], ['Other Artifacts', 'artifacts']].map(([l, p]) => it(l, p, !r && !['ml', 'scenarios'].includes(p) && noRg)) });
    return items;
  }

  /* ---------- Workspaces: AI API connections (begin column) and resource groups (mid column) ---------- */
  LP.pages.workspaces = function () {
    const a = ai(); const c = conn(); const U = LP.ui;
    const begin = `<div class="lp-col">
        <div class="lp-colhead"><h1>Workspaces</h1></div>
        <div class="lp-colbody">
          ${c ? '' : learn('An <b>AI API connection</b> links the launchpad to one <b>SAP AI Core</b> instance, using the service key of that instance. Pick a connection, then a <b>resource group</b>: deployments, prompts and grounding live inside one resource group. Until you pick a connection, Workspaces is the only app in the menu.', 'docs')}
          <div class="lp-sechead"><h2>AI API Connections (${a.connections.length})</h2>
            ${c ? `<span class="grow"></span><ui5-button design="Transparent" icon="overflow" tooltip="More" data-cb="${cb(el => connOverflow(el))}"></ui5-button>`
              : `<span class="grow"></span><ui5-input class="lp-search" placeholder="Search" value="${esc(U.connQ)}" data-inp="${cb(el => { U.connQ = el.value.toLowerCase(); redrawConns(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
              <ui5-button design="Emphasized" data-cb="${cb(() => connDialog())}">Add</ui5-button>`}
          </div>
          <p class="lp-hint">Select an AI API connection as your workspace.</p>
          <div class="lp-tiles" id="connTiles">${connTiles()}</div>
        </div></div>`;
    let mid = '';
    if (c) {
      const rq = U.rgQ.toLowerCase(); const rgs = a.rgs.filter(r => !rq || r.id.includes(rq));
      mid = `<div class="lp-col">
        <div class="lp-colhead obj ${U.hdrCollapsed ? 'collapsed' : ''}">
          <div class="lp-objtl"><h1>${esc(c.name)}</h1><ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(el => refreshRgs(el))}"></ui5-button></div>
          <div class="lp-objhdr"><ui5-label>Tenant ID</ui5-label><div class="v">${esc(c.tenantId)}</div></div>
          <div class="lp-hdrctl"><ui5-button design="Transparent" icon="${U.hdrCollapsed ? 'slim-arrow-down' : 'slim-arrow-up'}" tooltip="${U.hdrCollapsed ? 'Expand Header' : 'Collapse Header'}" data-cb="${cb(() => { U.hdrCollapsed = !U.hdrCollapsed; render(); })}"></ui5-button><ui5-button design="Transparent" icon="pushpin-off" tooltip="Pin Header" data-cb="${cb(el => { el.icon = el.icon === 'pushpin-on' ? 'pushpin-off' : 'pushpin-on'; el.closest('.lp-colhead').classList.toggle('pinned'); })}"></ui5-button></div>
        </div>
        <div class="lp-colbody">
          <div class="lp-sechead"><h2>Resource Groups (${a.rgs.length})</h2><span class="grow"></span>
            <ui5-input class="lp-search" placeholder="Search" value="${esc(U.rgQ)}" data-inp="${cb(el => { U.rgQ = el.value.toLowerCase(); redrawRgs(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
            <ui5-button design="Transparent" icon="reset" tooltip="Reset search" ${U.rgQ ? '' : 'disabled'} data-cb="${cb(() => { U.rgQ = ''; render(); })}"></ui5-button>
          </div>
          <p class="lp-hint">Select a resource group as your workspace to access your apps.</p>
          <div class="lp-tiles" id="rgTiles">${rgTiles(rgs)}</div>
          ${learn('Resource groups are created in <b>SAP AI Core Administration → Resource Groups</b>. A group shows <b>Document Grounding: Enabled</b> when it has the label <span class="mono">ext.ai.sap.com/document-grounding: true</span>. Only then is <b>Grounding Management</b> usable for it.', 'docs')}
        </div></div>`;
    }
    return { full: true, cls: 'lp-fclpage', html: `<ui5-flexible-column-layout class="lp-fcl" layout="${c ? 'TwoColumnsMidExpanded' : 'OneColumn'}"><div slot="startColumn" class="lp-slot">${begin}</div>${c ? `<div slot="midColumn" class="lp-slot">${mid}</div>` : ''}</ui5-flexible-column-layout>` };
  };
  function connTiles() {
    const a = ai(); const q = LP.ui.connQ.toLowerCase(); const list = a.connections.filter(x => !q || x.name.includes(q));
    const tile = x => `<div class="lp-tile conn ${x.id === a.conn ? 'sel' : ''}" data-cb="${cb(() => selectConn(x))}" tabindex="0">
        <div class="t">${esc(x.name)}</div>
        <div class="tacts">
          <ui5-button design="Transparent" icon="edit" tooltip="Edit" data-cb="${cb(() => connDialog(x))}"></ui5-button>
          <ui5-button design="Transparent" icon="decline" tooltip="Delete" data-cb="${cb(() => delConn(x))}"></ui5-button>
          <ui5-button design="Transparent" icon="refresh" tooltip="Refresh" data-cb="${cb(el => refreshConn(x, el))}"></ui5-button>
        </div></div>`;
    return list.map(tile).join('') || `<div class="lp-none">${a.connections.length ? 'No connections match your search.' : 'No AI API connections yet. Choose Add and upload the service key of your SAP AI Core instance.'}</div>`;
  }
  function rgTiles(rgs) {
    return rgs.map(r => `<div class="lp-tile rg ${r.id === ai().rg ? 'sel' : ''}" data-cb="${cb(() => selectRg(r))}" tabindex="0">
        <div class="t">${esc(r.id)}</div>
        <div class="l">Document Grounding:</div>
        <div class="v">${r.grounding ? '<ui5-icon name="sys-enter-2" class="ok"></ui5-icon>Enabled' : '<ui5-icon name="error" class="no"></ui5-icon>Not Enabled'}</div>
        <div class="l">Created On:</div><div class="v">${LP.day(r.created)}</div>
        <div class="tacts"><ui5-button design="Transparent" icon="tags" tooltip="Labels" data-cb="${cb((el, e) => { e.stopPropagation(); rgLabels(r); })}"></ui5-button></div>
      </div>`).join('') || '<div class="lp-none">No resource groups match your search.</div>';
  }
  function redrawConns() { const t = $('#connTiles'); if (t) t.innerHTML = connTiles(); }
  function redrawRgs() { const a = ai(); const rq = LP.ui.rgQ; const t = $('#rgTiles'); if (t) t.innerHTML = rgTiles(a.rgs.filter(r => !rq || r.id.includes(rq))); const b = $$('.lp-sechead ui5-button[icon="reset"]')[0]; if (b) b.disabled = !rq; }
  // in two-column mode the column is narrow: search and Add move into an overflow popover, like a Fiori toolbar
  function connOverflow(opener) {
    LP.pop(opener, `<div class="lp-ovf"><ui5-input class="lp-search" placeholder="Search" value="${esc(LP.ui.connQ)}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-button design="Emphasized" class="add">Add</ui5-button></div>`, p => {
      const i = $('ui5-input', p); i.addEventListener('input', () => { LP.ui.connQ = i.value.toLowerCase(); redrawConns(); });
      $('.add', p).addEventListener('click', () => { p.open = false; connDialog(); });
    });
  }
  // a small popover next to a button
  LP.pop = (opener, html, after, placement) => {
    $$('ui5-popover.lp-pop').forEach(x => x.remove());
    const p = document.createElement('ui5-popover'); p.className = 'lp-pop'; p.setAttribute('placement', placement || 'Bottom'); p.innerHTML = html;
    p.addEventListener('close', () => setTimeout(() => p.remove(), 0));
    document.body.appendChild(p); p.opener = opener; p.open = true; if (after) after(p);
    return p;
  };
  function selectConn(x) {
    const a = ai(); if (a.conn === x.id) return;
    a.conn = x.id; a.rg = null; LP.ui.rgQ = '';
    commit();
  }
  function selectRg(r) { const a = ai(); if (a.rg === r.id) return; a.rg = r.id; commit(); }
  function refreshConn(x, el) {
    const t = el.closest('.lp-tile'); if (t) t.classList.add('busy');
    setTimeout(() => { if (t) t.classList.remove('busy'); toast(`Connection ${x.name} refreshed`); }, 700);
  }
  function refreshRgs(el) {
    const b = $('#rgTiles'); if (b) b.classList.add('busy');
    setTimeout(() => { if (b) b.classList.remove('busy'); render(); toast('Resource groups refreshed'); }, 600);
  }
  function rgLabels(r) {
    const rows = [['ext.ai.sap.com/subaccountId', r.subaccountId], ['ext.ai.sap.com/zoneId', r.zoneId], ['ext.ai.sap.com/instanceId', r.instanceId], ...(r.labels || []).map(l => [l.k, l.v])];
    infoDlg('Labels', `<p class="muted small" style="margin-top:0">Labels of resource group <b>${esc(r.id)}</b>.</p>` + table([{ h: 'Key', f: x => `<span class="mono" title="${esc(x[0])}">${esc(x[0])}</span>` }, { h: 'Value', f: x => `<span class="mono" title="${esc(x[1])}">${esc(x[1])}</span>` }], rows));
  }
  function delConn(x) {
    confirmDlg('Delete AI API Connection', `Delete the connection <b>${esc(x.name)}</b>? No data is lost from the SAP AI Core instance it points to. You can add a connection to it again later.`, () => {
      const a = ai(); a.connections = a.connections.filter(c => c !== x); if (a.conn === x.id) { a.conn = null; a.rg = null; }
      commit(`Connection ${x.name} deleted`);
    }, 'Delete');
  }

  /* Create / Update AI API Connection (launchpad-create-connection) */
  function connDialog(x) {
    const edit = !!x; const a = ai();
    const v = edit ? { name: x.name, file: '', type: x.type || 'Secret', url: x.url || '', xsuaa: (x.xsuaa || '').replace(/\/oauth\/token$/, ''), cid: x.clientId || '', csec: x.secret || '', cert: x.cert || '', key: x.key || '' }
      : { name: '', file: '', type: 'Secret', url: '', xsuaa: '', cid: '', csec: '', cert: '', key: '' };
    let errs = {};
    const { d, close } = dialogShell(edit ? 'Update AI API Connection' : 'Create AI API Connection', 'sm');
    d.classList.add('lp-dlg');
    const pw = (n, val) => `<ui5-input name="${n}" type="Password" value="${esc(val)}" ${errs[n] ? 'value-state="Negative"' : ''}>${errs[n] ? `<div slot="valueStateMessage">${esc(errs[n])}</div>` : ''}<ui5-icon slot="icon" name="show" interactive class="eye" title="Show"></ui5-icon></ui5-input>`;
    const tx = (n, val, ro) => `<ui5-input name="${n}" value="${esc(val)}" ${ro ? 'readonly' : ''} ${errs[n] ? 'value-state="Negative"' : ''}>${errs[n] ? `<div slot="valueStateMessage">${esc(errs[n])}</div>` : ''}</ui5-input>`;
    const draw = () => {
      const sa = Cockpit.SA('sa-ai'); const inst = sa && sa.insts.find(i => i.svc === 'aicore'); const key = inst && inst.keys[0];
      d.innerHTML = `<div class="dlg-content lp-form">
          ${LP.field('Connection Name', tx('name', v.name, edit), true)}
          ${LP.field('Service Key', `<div class="lp-upl"><ui5-input name="file" readonly value="${esc(v.file)}" placeholder=""></ui5-input><ui5-button icon="upload" tooltip="Upload" class="upl"></ui5-button><input type="file" accept=".json,.txt" hidden></div>`)}
          ${key ? `<div class="learn" style="margin:.25rem 0 .75rem"><ui5-icon name="hint"></ui5-icon><div style="flex:1">No file at hand? <a class="dummykey">Fill in from the dummy key <b>${esc(key.name)}</b></a> of the aicore instance in subaccount ${esc(sa.name)} (or download it in the BTP cockpit under Instances and Subscriptions).</div><span class="src">learning aid</span></div>` : ''}
          ${LP.field('Connection Type', `<ui5-segmented-button class="ctype"><ui5-segmented-button-item ${v.type === 'Secret' ? 'selected' : ''} data-t="Secret">Secret</ui5-segmented-button-item><ui5-segmented-button-item ${v.type === 'Certificate' ? 'selected' : ''} data-t="Certificate">Certificate</ui5-segmented-button-item></ui5-segmented-button>`)}
          <div class="lp-sep"></div>
          ${LP.field('AI API URL', tx('url', v.url), true)}
          ${LP.field(v.type === 'Secret' ? 'XSUAA URL' : 'Certificate URL', `<div class="lp-suffix">${tx('xsuaa', v.xsuaa)}<span class="sfx">/oauth/token</span></div>`, true)}
          ${LP.field('Client ID', pw('cid', v.cid), true)}
          ${v.type === 'Secret' ? LP.field('Client Secret', pw('csec', v.csec), true)
            : LP.field('Certificate', `<ui5-textarea name="cert" rows="3" value="${esc(v.cert)}" ${errs.cert ? 'value-state="Negative"' : ''}></ui5-textarea>`, true) + LP.field('Key', `<ui5-textarea name="key" rows="3" value="${esc(v.key)}" ${errs.key ? 'value-state="Negative"' : ''}></ui5-textarea>`, true)}
          <div id="formErr"></div>
        </div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" class="ok">${edit ? 'Update' : 'Create'}</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
      const fileIn = $('input[type=file]', d);
      $('.upl', d).addEventListener('click', () => fileIn.click());
      fileIn.addEventListener('change', () => { const f = fileIn.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { read(); try { useKey(JSON.parse(r.result)); v.file = f.name; draw(); } catch (e) { toast('The file is not a valid service key (JSON).'); } }; r.readAsText(f); });
      const dk = $('.dummykey', d); if (dk) dk.addEventListener('click', () => { read(); key.json = key.json || Cockpit.keyJson('aicore', sa); useKey(key.json); v.file = `${key.name}.json`; draw(); });
      $('.ctype', d).addEventListener('selection-change', e => { read(); v.type = e.detail.selectedItems[0].dataset.t; draw(); });
      $$('ui5-icon.eye', d).forEach(ic => ic.addEventListener('click', () => { const inp = ic.parentElement; const show = inp.type === 'Password'; inp.type = show ? 'Text' : 'Password'; ic.name = show ? 'hide' : 'show'; ic.title = show ? 'Hide' : 'Show'; }));
      $('.ok', d).addEventListener('click', submit); $('.no', d).addEventListener('click', close);
    };
    const read = () => { $$('[name]', d).forEach(el => { if ('value' in el && el.getAttribute('name') !== 'file') v[el.getAttribute('name')] = el.value; }); };
    const useKey = k => {
      v.url = (k.serviceurls && k.serviceurls.AI_API_URL) || v.url;
      if (k.certurl || k.certificate) { v.type = 'Certificate'; v.xsuaa = String(k.certurl || '').replace(/\/oauth\/token$/, ''); v.cert = k.certificate || ''; v.key = k.key || ''; }
      else { v.type = 'Secret'; v.xsuaa = String(k.url || '').replace(/\/oauth\/token$/, ''); v.csec = k.clientsecret || ''; }
      v.cid = k.clientid || v.cid;
      if (!v.name && k.identityzone) v.name = 'aicore-conn' + (a.connections.some(c => c.name === 'aicore-conn') ? '-' + (a.connections.length + 1) : '');
    };
    const submit = () => {
      read(); errs = {};
      if (!edit) {
        if (!v.name) errs.name = 'Enter a connection name';
        else if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(v.name)) errs.name = 'Use only lowercase letters, digits, hyphens (-) or periods (.). Start and end with a letter or digit.';
        else if (a.connections.some(c => c.name === v.name)) errs.name = 'A connection with this name already exists';
      }
      ['url', 'xsuaa', 'cid'].concat(v.type === 'Secret' ? ['csec'] : ['cert', 'key']).forEach(n => { if (!String(v[n] || '').trim()) errs[n] = 'Enter a value'; });
      if (!errs.url && !/^https:\/\//.test(v.url)) errs.url = 'Enter a URL that starts with https://';
      if (Object.keys(errs).length) { draw(); return; }
      const data = { url: v.url.trim(), xsuaa: v.xsuaa.trim().replace(/\/$/, '') + '/oauth/token', clientId: v.cid, secret: v.type === 'Secret' ? v.csec : '', cert: v.type === 'Certificate' ? v.cert : '', key: v.type === 'Certificate' ? v.key : '', type: v.type };
      if (edit) { Object.assign(x, data); close(); commit(`Connection ${x.name} updated`); }
      else { a.connections.push(Object.assign({ id: uid('c'), name: v.name, tenantId: guid(), instanceId: guid(), created: now() }, data)); close(); commit(`Connection ${v.name} created`); }
    };
    draw();
  }
  LP.connDialog = connDialog;

  /* ---------- the product ---------- */
  Products.launchpad = {
    title: 'SAP AI Launchpad', homeHash: L('workspaces'), shell: 'floating',
    sub: () => { const c = conn(); return c ? `${c.name}${rgObj() ? ` (${rgObj().id})` : ''}` : ''; },
    nav: ctx => { ensure(); return nav(ctx); },
    shellItems: () => [{ icon: 'feedback', text: 'Feedback', fn: () => LP.feedback() }, { icon: 'sys-help', text: 'Help', fn: el => LP.help(el) }],
    page(ctx) {
      ensure();
      const p = ctx.parts[0] || 'workspaces';
      if (LP.pages[p]) return LP.pages[p](ctx);
      return OLD.page(ctx);
    },
  };
  LP.feedback = () => form({ title: 'Give Feedback', size: 'sm', fields: [
    { name: 'rate', label: 'How would you rate SAP AI Launchpad?', type: 'radio', value: '4', options: [{ v: '5', l: 'Excellent' }, { v: '4', l: 'Good' }, { v: '3', l: 'Average' }, { v: '2', l: 'Poor' }, { v: '1', l: 'Very poor' }] },
    { name: 'text', label: 'Tell us more', type: 'textarea', placeholder: 'What did you like? What could be better?' },
    { name: 'ctx', label: 'Include the name of the app you are using', type: 'checkbox', value: true }], submit: 'Send', onSubmit: () => { toast('Thank you for your feedback.'); } });
  LP.help = el => showMenu(el, [
    { label: 'SAP AI Launchpad documentation', icon: 'course-book', fn: () => window.open('https://help.sap.com/docs/ai-launchpad', '_blank') },
    { label: "What's New", icon: 'marketing-campaign', fn: () => window.open('https://help.sap.com/whats-new/', '_blank') },
    { label: 'Generative AI hub tutorials', icon: 'learning-assistant', fn: () => window.open('https://developers.sap.com/tutorial-navigator.html?tag=software-product%3Asap-ai-launchpad', '_blank') },
    null,
    { label: 'About', icon: 'hint', fn: () => infoDlg('About', kv([['Application', 'SAP AI Launchpad (MyBTP dummy)'], ['Data', 'Stored only in this browser'], ['Screens follow', 'SAP Help, Cloud edition, December 2026']])) },
  ]);
})();
