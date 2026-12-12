/* SAP Build Apps (dummy): logic canvas, flow functions, and the preview runtime that runs them.
   Sources: SAP Help "Application Logic", "Events", "Flow Functions", "Trigger Event", "Custom JavaScript". */
'use strict';
(function () {
  const BA = window.BA; const U = BA.U; const ico = BA.ico;
  /* flow functions: cat, outs (output labels), props [key, label, kind, default, options()], sub (subtitle key) */
  const FF = {
    'Component tap': { cat: 'EVENT', ev: 1, d: 'Runs when the user taps or clicks the component.' },
    'Component onChange': { cat: 'EVENT', ev: 1, d: 'Runs when the input value changes; the event value is the new value.' },
    'Component onFocus': { cat: 'EVENT', ev: 1, d: 'Runs when an input component gets focus.' },
    'Component onBlur': { cat: 'EVENT', ev: 1, d: 'Runs when an input component loses focus.' },
    'Page mounted': { cat: 'EVENT', ev: 1, d: 'Runs once when the page is added to the navigation stack.' },
    'Page focused': { cat: 'EVENT', ev: 1, d: 'Runs whenever the page becomes the visible page.' },
    'Page blurred': { cat: 'EVENT', ev: 1, d: 'Runs when the page loses focus, for example when another page opens on top.' },
    'Page nav bar item clicked': { cat: 'EVENT', ev: 1, d: 'Runs when an item in the navigation header bar is clicked.' },
    'Application loaded': { cat: 'EVENT', ev: 1, d: 'Runs when the app has started (global canvas only).' },
    'Variable changed': { cat: 'EVENT', ev: 1, d: 'Runs when the value of a variable changes.', props: [['var', 'Variable', 'text', '']] },
    'Open page': { cat: 'NAVIGATION', props: [['page', 'Page', 'page', ''], ['params', 'Page parameters', 'params', '']], sub: 'page' },
    'Navigate back': { cat: 'NAVIGATION' },
    'Set app variable': { cat: 'VARIABLES', props: [['name', 'Variable name', 'appVar', ''], ['value', 'Assigned value', 'bind', '']], sub: 'name' },
    'Set page variable': { cat: 'VARIABLES', props: [['name', 'Variable name', 'pageVar', ''], ['value', 'Assigned value', 'bind', '']], sub: 'name' },
    'Set data variable': { cat: 'VARIABLES', props: [['name', 'Data variable name', 'dataVar', ''], ['value', 'Record', 'bind', '']], sub: 'name' },
    Toast: { cat: 'DIALOG', props: [['msg', 'Toast message', 'bind', 'Hello!']], sub: 'msg' },
    Alert: { cat: 'DIALOG', props: [['title', 'Dialog title', 'bind', 'Alert'], ['text', 'Dialog text', 'bind', ''], ['btn', 'Button label', 'bind', 'OK']], sub: 'title' },
    Confirm: { cat: 'DIALOG', outs: ['OK', 'Cancel'], props: [['title', 'Dialog title', 'bind', 'Are you sure?'], ['text', 'Dialog text', 'bind', ''], ['ok', 'OK button label', 'bind', 'OK'], ['cancel', 'Cancel button label', 'bind', 'Cancel']], sub: 'title' },
    'Show spinner': { cat: 'VIEW' }, 'Hide spinner': { cat: 'VIEW' },
    'Get record': { cat: 'DATA', outs: ['Success', 'Error'], props: [['res', 'Resource name', 'res', ''], ['id', 'ID', 'bind', '']], sub: 'res' },
    'Get record collection': { cat: 'DATA', outs: ['Success', 'Error'], props: [['res', 'Resource name', 'res', '']], sub: 'res' },
    'Create record': { cat: 'DATA', outs: ['Success', 'Error'], props: [['res', 'Resource name', 'res', ''], ['record', 'Record', 'bind', '']], sub: 'res' },
    'Update record': { cat: 'DATA', outs: ['Success', 'Error'], props: [['res', 'Resource name', 'res', ''], ['record', 'Record', 'bind', '']], sub: 'res' },
    'Replace record': { cat: 'DATA', outs: ['Success', 'Error'], props: [['res', 'Resource name', 'res', ''], ['record', 'Record', 'bind', '']], sub: 'res' },
    'Delete record': { cat: 'DATA', outs: ['Success', 'Error'], props: [['res', 'Resource name', 'res', ''], ['id', 'ID', 'bind', '']], sub: 'res' },
    'Scan QR/barcode': { cat: 'DEVICE', outs: ['Scanned', 'Cancelled', 'Error'] },
    'Take photo': { cat: 'DEVICE', outs: ['Photo taken', 'Cancelled', 'Error'] },
    'GPS location': { cat: 'DEVICE', outs: ['Location', 'Error'] },
    Delay: { cat: 'UTILITY', props: [['sec', 'Delay (seconds)', 'bind', 1]], sub: 'sec' },
    'If condition': { cat: 'UTILITY', outs: ['True', 'False'], props: [['cond', 'Condition', 'bind', true]] },
    JavaScript: { cat: 'ADVANCED', outs: ['Output 1', 'Error'], props: [['code', 'JavaScript', 'code', '// inputs.input1 is available\nreturn { result: inputs.input1 };'], ['input1', 'input1', 'bind', '']] },
    'Receive event': { cat: 'ADVANCED', ev: 1, props: [['name', 'Event name', 'text', 'myEvent']], sub: 'name' },
    'Trigger event': { cat: 'ADVANCED', props: [['name', 'Event name', 'text', 'myEvent']], sub: 'name' },
    'Generate UUID': { cat: 'UTILITY', m: 1 }, 'Open URL': { cat: 'DEVICE', m: 1, props: [['url', 'URL', 'bind', 'https://www.sap.com']], sub: 'url' },
    Vibrate: { cat: 'DEVICE', m: 1 }, 'Copy to clipboard': { cat: 'DEVICE', m: 1, props: [['text', 'Text', 'bind', '']] },
    Share: { cat: 'DEVICE', m: 1, props: [['text', 'Text', 'bind', '']] }, 'Pick image from library': { cat: 'DEVICE', m: 1, outs: ['Image', 'Cancelled'] }
  };
  BA.FF = FF;
  const CORE = [['Navigation', ['Open page', 'Navigate back']], ['Variables', ['Set app variable', 'Set page variable', 'Set data variable']], ['Dialog', ['Toast', 'Alert', 'Confirm']], ['View', ['Show spinner', 'Hide spinner']],
    ['Data', ['Get record', 'Get record collection', 'Create record', 'Update record', 'Replace record', 'Delete record']], ['Device', ['Scan QR/barcode', 'Take photo', 'GPS location']], ['Utility', ['Delay', 'If condition']], ['Advanced', ['JavaScript', 'Receive event', 'Trigger event']]];
  const W = 230; const nh = n => Math.max(48, (FF[n.fn] && FF[n.fn].outs ? FF[n.fn].outs.length : 1) * 20 + 10);
  const outs = n => (FF[n.fn] && FF[n.fn].outs) || (FF[n.fn] && FF[n.fn].ev ? ['Output'] : ['Output 1']);

  /* which graph is open: component, page, data variable, or the global canvas */
  BA.gkey = (p, pg) => { const u = U(p); if (!pg) return 'app'; if (u.logicKey) return u.logicKey; return u.sel || 'page'; };
  BA.graph = (p, pg, create) => {
    const k = BA.gkey(p, pg); const store = pg ? pg.logic : p.app.global.logic;
    if (!store[k] && create) {
      const c = pg && k !== 'page' && !k.startsWith('dv:') && BA.find(pg, k);
      const ev = !pg ? 'Application loaded' : k === 'page' ? 'Page mounted' : BA.INPUTS.includes(c && c.type) ? 'Component onChange' : 'Component tap';
      store[k] = { nodes: [{ id: 'n0', fn: ev, x: 40, y: 50, p: {} }], links: [] };
    }
    return store[k] || { nodes: [{ id: 'n0', fn: !pg ? 'Application loaded' : k === 'page' ? 'Page mounted' : 'Component tap', x: 40, y: 50, p: {} }], links: [] };
  };
  const events = (p, pg) => { const k = BA.gkey(p, pg); if (!pg) return ['Application loaded', 'Receive event']; if (k === 'page' || k.startsWith('dv:')) return ['Page mounted', 'Page focused', 'Page blurred', 'Page nav bar item clicked', 'Variable changed', 'Receive event']; const c = BA.find(pg, k); return BA.INPUTS.includes(c && c.type) ? ['Component tap', 'Component onChange', 'Component onFocus', 'Component onBlur'] : ['Component tap']; };

  BA.logicArea = (p, pg) => {
    const u = U(p); const g = BA.graph(p, pg, false);
    const fl = u.flib || 'Core';
    let lib = '';
    if (fl === 'Core') lib = `<div class="ba-fgrp">EVENTS</div>${events(p, pg).map(f => fitem(f)).join('')}` + CORE.map(([c, l]) => `<div class="ba-fgrp">${c.toUpperCase()}</div>${l.map(f => fitem(f)).join('')}`).join('');
    else if (fl === 'By me') lib = '<div class="ba-libempty">Flow functions you create from a JavaScript node appear here.</div>';
    else lib = p.app.finstalled.length ? p.app.finstalled.map(f => fitem(f)).join('') : '<div class="ba-libempty">Flow functions from the logic marketplace appear here.</div>';
    const dvs = pg ? pg.dvars : [];
    const owner = !pg ? 'Global canvas' : u.logicKey && u.logicKey.startsWith('dv:') ? 'Data variable ' + u.logicKey.slice(3) : u.sel ? (BA.find(pg, u.sel) || {}).name : pg.name;
    return `<div class="ba-logic"><div class="ba-flib"><div class="ba-libtabs">${['Core', 'By me', 'Installed'].map(t => `<a class="${fl === t ? 'on' : ''}" data-cb="${cb(() => { u.flib = t; render(); })}">${t.toUpperCase()}</a>`).join('')}</div><a class="ba-mkt" data-cb="${cb(() => BA.marketDlg(p, true))}">${ico('cart')}MARKETPLACE</a><div class="ba-flist2">${lib}</div></div>
      <div class="ba-lcv" id="baLcv"><div class="ba-lhead"><b>${esc(owner || '')}</b>${pg && dvs.length ? `<select class="ba-lsel" data-chg="${cb(el => { u.logicKey = el.value || null; u.node = null; render(); })}"><option value="">Selected component or page</option>${dvs.map(d => `<option value="dv:${esc(d.name)}" ${u.logicKey === 'dv:' + d.name ? 'selected' : ''}>Data variable: ${esc(d.name)}</option>`).join('')}</select>` : ''}<span class="grow"></span><span class="small muted">Click a flow function to add it · drag from an output port to connect · double-click a connection to remove it</span></div>
      <div class="ba-lin" id="baLin"><svg class="ba-links" id="baLinks"></svg>${g.nodes.map(n => nodeHtml(p, pg, n, u.node === n.id)).join('')}</div></div></div>`;
  };
  const fitem = f => `<div class="ba-fitem" draggable="true" data-ff="${esc(f)}"><span class="ba-fcat">${FF[f] ? FF[f].cat : ''}</span>${esc(f)}</div>`;
  function nodeHtml(p, pg, n, sel) {
    const d = FF[n.fn] || { cat: 'FLOW' }; const o = outs(n); const h = nh(n);
    let sub = d.sub ? n.p[d.sub] : '';
    if (d.sub === 'page' && sub) sub = (BA.page(p, sub) || {}).name || sub;
    if (sub && typeof sub === 'object') sub = BA.bf(sub);
    return `<div class="ba-node ${d.ev ? 'ev' : ''} ${sel ? 'sel' : ''}" data-nid="${n.id}" style="left:${n.x}px;top:${n.y}px;height:${h}px;width:${W}px"><span class="ba-ncat">${d.cat}</span><span class="ba-nnm"><b>${esc(n.fn)}</b>${sub !== '' && sub !== undefined ? `<small>${esc(String(sub))}</small>` : ''}</span>
      ${d.ev ? '' : '<i class="ba-pin-in"></i>'}${o.map((l, i) => `<i class="ba-pout" data-o="${i}" title="${esc(l)}" style="top:${Math.round((i + 1) * h / (o.length + 1)) - 5}px"></i>`).join('')}</div>`;
  }
  function linksSvg(g) {
    const by = id => g.nodes.find(n => n.id === id);
    return g.links.map((l, i) => { const a = by(l.f); const b = by(l.t); if (!a || !b) return ''; const o = outs(a); const ha = nh(a); const x1 = a.x + W; const y1 = a.y + Math.round((l.o + 1) * ha / (o.length + 1)); const x2 = b.x; const y2 = b.y + nh(b) / 2; const dx = Math.max(40, Math.abs(x2 - x1) / 2);
      return `<path data-li="${i}" d="M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}"><title>${esc(o[l.o] || '')}</title></path>`; }).join('');
  }
  BA.addNode = (p, pg, fn, x, y) => BA.M(p, () => {
    const u = U(p); const g = BA.graph(p, pg, true);
    let i = g.nodes.length; while (g.nodes.some(n => n.id === 'n' + i)) i++;
    const n = { id: 'n' + i, fn, x: 0, y: 0, p: {} }; (FF[fn].props || []).forEach(([k, , , dv]) => { if (dv !== '' && dv !== undefined) n.p[k] = dv; });
    if (fn === 'Open page') n.p.page = p.app.pages.find(x => !pg || x.id !== pg.id)?.id || p.app.pages[0].id;
    if (fn === 'Set page variable' && pg && pg.vars[0]) n.p.name = pg.vars[0].name;
    if (fn === 'Set app variable' && p.app.appVars[0]) n.p.name = p.app.appVars[0].name;
    if (/record/.test(fn)) n.p.res = BA.resNames(p)[0] || '';
    const from = g.nodes.find(z => z.id === u.node) || (x === undefined ? g.nodes[g.nodes.length - 1] : null);
    if (x !== undefined) { n.x = x; n.y = y; } else if (from) { n.x = from.x + W + 50; n.y = from.y + g.nodes.filter(z => z.x === from.x + W + 50).length * 70; } else { n.x = 40; n.y = 50; }
    if (FF[fn].ev) { n.x = x !== undefined ? x : 40; n.y = y !== undefined ? y : 50 + g.nodes.filter(z => FF[z.fn] && FF[z.fn].ev).length * 80; } else if (from && x === undefined) g.links.push({ f: from.id, o: 0, t: n.id });
    g.nodes.push(n); u.node = n.id;
  });
  BA.delNode = (p, pg) => { const u = U(p); const g = BA.graph(p, pg, true); BA.M(p, () => { g.nodes = g.nodes.filter(n => n.id !== u.node); g.links = g.links.filter(l => l.f !== u.node && l.t !== u.node); u.node = null; }); };
  BA.wireLogic = p => {
    const u = U(p); if (!u.logic) return; const pg = u.page === 'global' ? null : BA.page(p, u.page);
    const lin = $('#baLin'); const svg = $('#baLinks'); if (!lin) return;
    let g = BA.graph(p, pg, false);
    const draw = () => { svg.innerHTML = linksSvg(g); const mx = Math.max(600, ...g.nodes.map(n => n.x + W + 60)); const my = Math.max(240, ...g.nodes.map(n => n.y + nh(n) + 40)); svg.setAttribute('width', mx); svg.setAttribute('height', my); lin.style.width = mx + 'px'; lin.style.height = my + 'px'; };
    draw();
    $$('.ba-fitem').forEach(el => el.addEventListener('click', () => BA.addNode(p, pg, el.dataset.ff)));
    $$('.ba-fitem').forEach(el => el.addEventListener('dragstart', e => e.dataTransfer.setData('text/ff', el.dataset.ff)));
    lin.addEventListener('dragover', e => e.preventDefault());
    lin.addEventListener('drop', e => { const f = e.dataTransfer.getData('text/ff'); if (!f) return; e.preventDefault(); const r = lin.getBoundingClientRect(); BA.addNode(p, pg, f, Math.max(0, Math.round(e.clientX - r.left - 40)), Math.max(0, Math.round(e.clientY - r.top - 20))); });
    svg.addEventListener('dblclick', e => { const pth = e.target.closest('path[data-li]'); if (!pth) return; g = BA.graph(p, pg, true); BA.M(p, () => { g.links.splice(+pth.dataset.li, 1); }); toast('Connection removed'); });
    lin.addEventListener('pointerdown', e => {
      const nd = e.target.closest('.ba-node'); if (!nd) { if (u.node) { u.node = null; render(); } return; }
      g = BA.graph(p, pg, true); const n = g.nodes.find(z => z.id === nd.dataset.nid); if (!n) return;
      const r = lin.getBoundingClientRect(); const port = e.target.closest('.ba-pout');
      if (port) {
        e.preventDefault(); const o = +port.dataset.o; const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'path'); tmp.setAttribute('class', 'tmp'); svg.appendChild(tmp);
        const x1 = n.x + W; const y1 = n.y + Math.round((o + 1) * nh(n) / (outs(n).length + 1));
        const mv = ev => tmp.setAttribute('d', `M${x1},${y1} L${ev.clientX - r.left},${ev.clientY - r.top}`);
        const up = ev => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); tmp.remove(); const t = document.elementFromPoint(ev.clientX, ev.clientY); const tn = t && t.closest('.ba-node'); if (tn && tn.dataset.nid !== n.id && !(FF[(g.nodes.find(z => z.id === tn.dataset.nid) || {}).fn] || {}).ev) { BA.M(p, () => { if (!g.links.some(l => l.f === n.id && l.o === o && l.t === tn.dataset.nid)) g.links.push({ f: n.id, o, t: tn.dataset.nid }); }); } };
        document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); return;
      }
      const sx = e.clientX; const sy = e.clientY; const ox = n.x; const oy = n.y; let moved = false; let snap = false;
      const mv = ev => { const dx = ev.clientX - sx; const dy = ev.clientY - sy; if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return; if (!snap) { BA.snapOnce(p, nd); snap = true; } moved = true; n.x = Math.max(0, ox + dx); n.y = Math.max(0, oy + dy); nd.style.left = n.x + 'px'; nd.style.top = n.y + 'px'; draw(); };
      const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); if (moved) { save(); } if (!moved || u.node !== n.id) { u.node = n.id; render(); } };
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
    });
  };
  BA.nodeProps = (p, pg) => {
    const u = U(p); const g = BA.graph(p, pg, true); const n = g.nodes.find(z => z.id === u.node); if (!n) return '';
    const d = FF[n.fn] || {};
    const row = ([k, label, kind]) => {
      const v = n.p[k]; let inp;
      if (kind === 'page') inp = `<select class="ba-psel" id="baNP-${k}" data-chg="${cb(el => BA.M(p, () => { n.p[k] = el.value; }))}">${p.app.pages.map(x => `<option value="${x.id}" ${v === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
      else if (kind === 'params') { const tp = BA.page(p, n.p.page); if (!tp || !tp.params.length) return ''; n.p.params = n.p.params && typeof n.p.params === 'object' ? n.p.params : {}; return tp.params.map(pp => `<div class="ba-card"><div class="ba-pl">${esc(pp.name)}${pp.req ? ' *' : ''}</div><div class="ba-prow"><a class="ba-bind" data-cb="${cb(() => BA.bindDlg(p, pg, { title: `${n.fn}: ${pp.name}`, type: 'text', node: true, nodes: g.nodes.filter(z => z !== n), get: () => n.p.params[pp.name], set: x => { n.p.params[pp.name] = x; } }))}"><ui5-icon name="${BA.bindIcon(n.p.params[pp.name])}"></ui5-icon></a>${valBox(n.p.params[pp.name])}</div></div>`).join(''); }
      else if (['appVar', 'pageVar', 'dataVar', 'res'].includes(kind)) { const l = kind === 'appVar' ? p.app.appVars.map(x => x.name) : kind === 'pageVar' ? (pg ? pg.vars.map(x => x.name) : []) : kind === 'dataVar' ? (pg ? pg.dvars.map(x => x.name) : []) : BA.resNames(p); inp = l.length ? `<select class="ba-psel" id="baNP-${k}" data-chg="${cb(el => BA.M(p, () => { n.p[k] = el.value; }))}"><option value="">Select</option>${l.map(x => `<option ${v === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : `<div class="small muted">Nothing to choose yet. <a href="${BA.H(p, kind === 'res' ? 'data' : 'vars')}">${kind === 'res' ? 'Add an integration' : 'Add a variable'}</a></div>`; }
      else if (kind === 'code') inp = `<textarea class="ba-code" rows="7" spellcheck="false" data-inp="${cb(el => { BA.snapOnce(p, el); n.p[k] = el.value; save(); })}">${esc(v || '')}</textarea>`;
      else if (kind === 'text') inp = `<input class="ba-pin" value="${esc(v || '')}" data-inp="${cb(el => { BA.snapOnce(p, el); n.p[k] = el.value; save(); })}">`;
      else inp = `<div class="ba-prow"><a class="ba-bind" id="baNB-${k}" data-cb="${cb(() => BA.bindDlg(p, pg, { title: `${n.fn}: ${label}`, type: k === 'cond' ? 'true/false' : k === 'sec' ? 'number' : 'text', node: true, nodes: g.nodes.filter(z => z !== n), get: () => n.p[k], set: x => { n.p[k] = x; } }))}"><ui5-icon name="${BA.bindIcon(v)}"></ui5-icon></a>${v && typeof v === 'object' ? valBox(v) : `<input class="ba-pin" id="baNP-${k}" value="${esc(v ?? '')}" data-inp="${cb(el => { BA.snapOnce(p, el); n.p[k] = el.value; save(); const s = $(`.ba-node[data-nid="${n.id}"] small`); if (s && d.sub === k) s.textContent = el.value; })}">`}</div>`;
      return `<div class="ba-card"><div class="ba-pl">${esc(label)}</div>${inp}</div>`;
    };
    const o = outs(n);
    return `<div class="ba-props"><div class="ba-ph"><b>${esc(n.fn)}</b><span>${esc((d.cat || '').toLowerCase())} · ${esc(n.id)}</span></div><div class="ba-ptabs"><a class="on">PROPERTIES</a></div><div class="ba-pscroll">
      ${d.d ? `<div class="ba-card small">${esc(d.d)}</div>` : ''}${(d.props || []).map(row).join('')}
      <div class="ba-card"><div class="ba-pl">Outputs</div>${o.map((l, i) => `<div class="small">${i + 1}. ${esc(l)} → ${g.links.filter(x => x.f === n.id && x.o === i).map(x => esc((g.nodes.find(z => z.id === x.t) || {}).fn || '')).join(', ') || '<span class="muted">not connected</span>'}</div>`).join('')}</div>
      <div class="ba-card ba-tools"><ui5-button design="Transparent" icon="delete" id="baDelNode" tooltip="Remove flow function" data-cb="${cb(() => BA.delNode(p, pg))}"></ui5-button><ui5-button design="Transparent" icon="decline" tooltip="Close" data-cb="${cb(() => { u.node = null; render(); })}"></ui5-button></div></div></div>`;
  };
  const valBox = b => b && typeof b === 'object' ? `<div class="ba-bval"><span>${esc(BA.blabel(b))}</span><code>${esc(BA.bf(b))}</code></div>` : `<div class="ba-bval"><span>${esc(b ?? '')}</span></div>`;

  /* ---------------- preview runtime ---------------- */
  const RT = BA.rt = { pid: null };
  function rtStart(p) {
    Object.assign(RT, { pid: p.id, stack: [], appVars: {}, local: {}, spinner: false, dlg: null, toasts: [], tab: 0, log: [] });
    p.app.appVars.forEach(v => { RT.appVars[v.name] = BA.initVal(v); });
    const first = p.app.nav.mode === 'builtin' && p.app.nav.items.length ? p.app.nav.items[0].page : p.app.pages[0].id;
    runGlobal(p, 'Application loaded'); push(p, first, {});
  }
  function env(p, fr) { return { appVars: RT.appVars, pageVars: fr ? fr.pageVars : {}, params: fr ? fr.params : {}, data: fr ? fr.data : {}, systemVars: { currentPage: fr ? (BA.page(p, fr.pg) || {}).name : '', language: 'en' }, translationVars: Object.fromEntries((p.app.tvars || []).map(t => [t.name, t.en || ''])), outputs: {} }; }
  function push(p, pgId, params) {
    const pg = BA.page(p, pgId) || p.app.pages[0];
    const top = RT.stack[RT.stack.length - 1]; if (top) fire(p, top, 'page', 'Page blurred');
    const fr = { pg: pg.id, params: Object.assign({}, params), pageVars: {}, data: {}, spin: pg.spinner };
    pg.vars.forEach(v => { fr.pageVars[v.name] = BA.initVal(v); });
    pg.dvars.forEach(d => { fr.data[d.name] = d.kind === 'Collection of data records' ? [] : {}; });
    RT.stack.push(fr); RT.log.push(`Opened ${pg.name}`);
    // data variables: their default logic loads the records when the page is mounted
    pg.dvars.forEach(d => { const k = 'dv:' + d.name; if (pg.logic[k]) run(p, pg, fr, pg.logic[k], 'Page mounted'); else defaultDv(p, fr, d); });
    fire(p, fr, 'page', 'Page mounted'); fire(p, fr, 'page', 'Page focused'); paint(p);
  }
  function defaultDv(p, fr, d) { const recs = BA.records(p, d.res); fr.data[d.name] = d.kind === 'Collection of data records' ? recs.slice() : d.kind === 'Single data record' ? (recs.find(r => String(r[BA.keyOf(p, d.res)]) === String(BA.val(d.id, env(p, fr)))) || recs[0] || {}) : {}; }
  function fire(p, fr, key, ev, extra) { const pg = BA.page(p, fr.pg); const g = pg && pg.logic[key]; if (g) run(p, pg, fr, g, ev, extra); }
  function runGlobal(p, ev, extra) { const g = p.app.global.logic.app; if (g) run(p, null, RT.stack[RT.stack.length - 1], g, ev, extra); }
  function run(p, pg, fr, g, ev, extra) { g.nodes.filter(n => n.fn === ev && (ev !== 'Receive event' || n.p.name === (extra && extra.name))).forEach(n => follow(p, pg, fr, g, n, 0, Object.assign({ eventValue: extra && extra.value }, extra))); }
  async function follow(p, pg, fr, g, n, o, ctx) {
    ctx.outputs = ctx.outputs || {};
    const nexts = g.links.filter(l => l.f === n.id && l.o === o).map(l => g.nodes.find(z => z.id === l.t)).filter(Boolean);
    if (fr && (!RT.stack.includes(fr) || RT.pid !== p.id || !document.getElementById('baRun'))) return;
    for (const m of nexts) { try { const r = await exec(p, pg, fr, g, m, ctx); if (r !== null && r !== undefined) await follow(p, pg, fr, g, m, r, ctx); } catch (e) { RT.log.push(`${m.fn}: ${e.message}`); paint(p); } }
  }
  function V(p, fr, ctx) { const v = env(p, fr); v.outputs = ctx.outputs = ctx.outputs || {}; v.repeated = ctx.repeated; v.self = ctx.self; v.eventValue = ctx.eventValue; return v; }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function exec(p, pg, fr, g, n, ctx) {
    const v = k => BA.val(n.p[k], V(p, fr, ctx)); const out = (val) => { ctx.outputs[n.id] = val; };
    RT.log.push(n.fn);
    switch (n.fn) {
      case 'Open page': { const prm = {}; Object.entries(n.p.params || {}).forEach(([k, b]) => { prm[k] = BA.val(b, V(p, fr, ctx)); }); push(p, n.p.page, prm); return 0; }
      case 'Navigate back': if (RT.stack.length > 1) { RT.stack.pop(); const top = RT.stack[RT.stack.length - 1]; fire(p, top, 'page', 'Page focused'); paint(p); } return 0;
      case 'Set app variable': setVar(p, fr, RT.appVars, n.p.name, v('value')); return 0;
      case 'Set page variable': setVar(p, fr, fr.pageVars, n.p.name, v('value')); return 0;
      case 'Set data variable': fr.data[n.p.name] = v('value'); paint(p); return 0;
      case 'Toast': toastRt(p, v('msg')); return 0;
      case 'Alert': await dlg(p, { title: v('title'), text: v('text'), ok: v('btn') || 'OK' }); return 0;
      case 'Confirm': return (await dlg(p, { title: v('title'), text: v('text'), ok: v('ok') || 'OK', cancel: v('cancel') || 'Cancel' })) ? 0 : 1;
      case 'Show spinner': RT.spinner = true; paint(p); return 0;
      case 'Hide spinner': RT.spinner = false; fr.spin = false; paint(p); return 0;
      case 'Get record collection': { await wait(250); const r = BA.records(p, n.p.res); out({ records: r.slice(), count: r.length }); return 0; }
      case 'Get record': { await wait(200); const id = v('id'); const r = BA.records(p, n.p.res).find(x => String(x[BA.keyOf(p, n.p.res)]) === String(id)); if (!r) { out({ error: { message: 'Record not found' } }); return 1; } out(r); return 0; }
      case 'Create record': { await wait(250); const rec = Object.assign({}, v('record') || {}); const k = BA.keyOf(p, n.p.res); const all = BA.records(p, n.p.res); if (rec[k] === undefined || rec[k] === '') rec[k] = all.reduce((m, x) => Math.max(m, Number(x[k]) || 0), 0) + 1; all.push(rec); save(); out(rec); return 0; }
      case 'Update record': case 'Replace record': { await wait(200); const rec = v('record') || {}; const k = BA.keyOf(p, n.p.res); const all = BA.records(p, n.p.res); const i = all.findIndex(x => String(x[k]) === String(rec[k])); if (i < 0) { out({ error: { message: 'Record not found' } }); return 1; } all[i] = n.fn === 'Update record' ? Object.assign({}, all[i], rec) : rec; save(); out(all[i]); return 0; }
      case 'Delete record': { await wait(200); const id = v('id'); const k = BA.keyOf(p, n.p.res); const all = BA.records(p, n.p.res); const i = all.findIndex(x => String(x[k]) === String(id)); if (i < 0) return 1; all.splice(i, 1); save(); return 0; }
      case 'Scan QR/barcode': { const r = await dlg(p, { title: 'Scan QR/barcode', text: 'The browser has no camera here, so type the code the camera would read.', input: 'Code', ok: 'Scan', cancel: 'Cancel' }); if (r === false) return 1; out({ qrCode: r, format: 'QR_CODE' }); return 0; }
      case 'Take photo': { const r = await dlg(p, { title: 'Take photo', text: 'A simulated camera: choose Take photo to get a sample image.', ok: 'Take photo', cancel: 'Cancel' }); if (!r) return 1; out({ photo: { path: 'img/sample-photo.jpg', size: 204800 } }); return 0; }
      case 'GPS location': out({ latitude: 49.2933, longitude: 8.6417, accuracy: 15 }); return 0;
      case 'Delay': await wait(Math.min(10, Number(v('sec')) || 0) * 1000); return 0;
      case 'If condition': return v('cond') ? 0 : 1;
      case 'JavaScript': { try { const inputs = { input1: v('input1') }; // eslint-disable-next-line no-new-func
        const r = await new Function('inputs', `"use strict"; return (async () => { ${n.p.code || ''} })();`)(inputs); out(r); return 0; } catch (e) { out({ error: { message: e.message } }); return 1; } }
      case 'Trigger event': RT.stack.forEach(f => fire(p, f, 'page', 'Receive event', { name: n.p.name })); runGlobal(p, 'Receive event', { name: n.p.name }); return 0;
      case 'Generate UUID': out({ uuid: guid() }); return 0;
      case 'Open URL': window.open(String(v('url')), '_blank'); return 0;
      case 'Copy to clipboard': try { navigator.clipboard.writeText(String(v('text'))); } catch (e) { /* ignore */ } toastRt(p, 'Copied'); return 0;
      case 'Share': toastRt(p, 'Share sheet: ' + v('text')); return 0;
      case 'Vibrate': toastRt(p, '(the device vibrates)'); return 0;
      case 'Pick image from library': out({ path: 'img/sample-photo.jpg' }); return 0;
      default: return 0;
    }
  }
  function setVar(p, fr, obj, name, val) { if (!name) return; obj[name] = val; const pg = BA.page(p, fr.pg); if (pg) Object.keys(pg.logic).forEach(k => { const g = pg.logic[k]; g.nodes.filter(n => n.fn === 'Variable changed' && n.p.var === name).forEach(n => follow(p, pg, fr, g, n, 0, { eventValue: val })); }); paint(p); }
  function toastRt(p, msg) { const t = { id: uid('t'), msg: String(msg) }; RT.toasts.push(t); paint(p); setTimeout(() => { RT.toasts = RT.toasts.filter(x => x !== t); paint(p); }, 2600); }
  function dlg(p, o) { return new Promise(res => { RT.dlg = Object.assign({}, o, { res }); paint(p); }); }
  /* the visible app */
  function appHtml(p) {
    const fr = RT.stack[RT.stack.length - 1]; if (!fr) return ''; const pg = BA.page(p, fr.pg); const nav = p.app.nav; const th = p.app.theme.vars;
    const R = { mode: 'run', V: env(p, fr), local: RT.local };
    const tabs = nav.mode === 'builtin' && nav.items.length > 1;
    const body = fr.spin || RT.spinner ? '<div class="ba-rtspin"><div class="ba-spin"></div></div>' : pg.comps.map(c => BA.compHtml(p, c, R)).join('');
    return `${nav.show !== false ? `<div class="ba-rtnav" style="background:${esc(th.navBarColor || '#fff')}">${RT.stack.length > 1 ? `<a class="ba-rtback" id="baRtBack">${ico('slim-arrow-left')}</a>` : '<span></span>'}<b>${esc(pg.name)}</b><span></span></div>` : ''}
      <div class="ba-rtbody" style="padding:${esc(th.paddingPageVer)}px ${esc(th.paddingPageHor)}px;background:${esc(pg.bg || th.backgroundColor)}">${body}</div>
      ${tabs ? `<div class="ba-rttabs">${nav.items.map((it, i) => `<a class="${RT.stack[0] && RT.stack[0].pg === it.page && RT.tab === i ? 'on' : ''}" data-tab="${i}" style="${RT.tab === i ? `color:${esc(th.primaryColor)}` : ''}"><ui5-icon name="${esc(it.icon || 'home')}"></ui5-icon><span>${esc(it.tab)}</span></a>`).join('')}</div>` : ''}
      ${RT.toasts.length ? `<div class="ba-rttoast">${RT.toasts.map(t => `<div>${esc(t.msg)}</div>`).join('')}</div>` : ''}
      ${RT.dlg ? `<div class="ba-rtdlgov"><div class="ba-rtdlg"><b>${esc(RT.dlg.title)}</b>${RT.dlg.text ? `<p>${esc(RT.dlg.text)}</p>` : ''}${RT.dlg.input ? `<input id="baRtDlgIn" placeholder="${esc(RT.dlg.input)}" value="https://example.com/item/4711">` : ''}<div class="ba-rtdlgb">${RT.dlg.cancel ? `<a id="baRtNo">${esc(RT.dlg.cancel)}</a>` : ''}<a id="baRtYes">${esc(RT.dlg.ok)}</a></div></div></div>` : ''}`;
  }
  function paint(p) {
    const el = $('#baRun'); if (!el) return;
    const a = document.activeElement; const fk = a && a.dataset && a.dataset.ri; const pos = a && 'selectionStart' in a ? a.selectionStart : null;
    el.innerHTML = appHtml(p);
    if (fk) { const n = el.querySelector(`[data-ri="${CSS.escape(fk)}"]`); if (n) { n.focus(); try { if (pos !== null) n.setSelectionRange(pos, pos); } catch (e) { /* not text */ } } }
    const lg = $('#baRtLog'); if (lg) lg.innerHTML = RT.log.slice(-14).map(x => `<div>${esc(x)}</div>`).join('');
  }
  BA.paintRt = paint;
  /* find the component and its repeat item for a runtime key "id" or "id:index" */
  function compAt(p, key) {
    const fr = RT.stack[RT.stack.length - 1]; const pg = BA.page(p, fr.pg); const [id, ri] = String(key).split(':'); const c = BA.find(pg, id);
    let repeated; if (ri !== undefined) { const holder = [c, ...BA.flat(pg.comps).filter(x => x.repeat && BA.flat([x]).includes(c))].find(x => x && x.repeat); if (holder) { const l = BA.val(holder.repeat, env(p, fr)); repeated = { current: (l || [])[+ri], index: +ri }; } }
    return { c, pg, fr, repeated };
  }
  function setInput(p, key, val) {
    const { c, fr, repeated } = compAt(p, key); if (!c) return;
    const k = c.props.Selected !== undefined ? 'Selected' : 'Value'; const b = c.props[k];
    if (b && typeof b === 'object') { const e = env(p, fr); if (b.t === 'pageVar') fr.pageVars[b.v] = val; else if (b.t === 'appVar') RT.appVars[b.v] = val; else if (b.t === 'dataVar') fr.data[b.v] = val; else if (b.t === 'formula') { const m = String(b.v).match(/^(appVars|pageVars|data)\.([\w.]+)$/); if (m) { const root = m[1] === 'appVars' ? RT.appVars : m[1] === 'pageVars' ? fr.pageVars : fr.data; const path = m[2].split('.'); let o = root; path.slice(0, -1).forEach(s => { o[s] = o[s] && typeof o[s] === 'object' ? o[s] : {}; o = o[s]; }); o[path[path.length - 1]] = val; } } else if (b.t === 'repeat' && repeated && repeated.current) repeated.current[b.v] = val; void e; }
    else RT.local[key] = val;
  }
  function tapLogic(p, key, ev, value) {
    const { c, pg, fr, repeated } = compAt(p, key); if (!c) return false; const g = pg.logic[c.id];
    if (!g || !g.nodes.some(n => n.fn === ev)) return false;
    run(p, pg, fr, g, ev, { value, repeated, self: c.props }); return true;
  }
  BA.previewPage = (p, ctx) => {
    if (RT.pid !== p.id || !RT.stack || !RT.stack.length || ctx.q.restart) rtStart(p);
    const dev = RT.dev || 'Mobile';
    return { full: true, cls: 'ba-page', title: `Preview · ${p.name}`, html: `<div class="ba-prev"><div class="ba-prevbar"><b>SAP Build Apps</b><span>Web preview · ${esc(p.name)}</span><ui5-tag design="Critical" hide-state-icon>DUMMY</ui5-tag><span class="grow"></span>
      <select id="baRtDev" data-chg="${cb(el => { RT.dev = el.value; render(); })}">${['Mobile', 'Tablet', 'Desktop'].map(x => `<option ${dev === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <ui5-button design="Transparent" icon="refresh" id="baRtRestart" data-cb="${cb(() => { rtStart(p); render(); })}">Restart app</ui5-button><ui5-button design="Transparent" icon="edit" data-cb="${cb(() => go(BA.H(p)))}">Back to editor</ui5-button></div>
      <div class="ba-prevmain"><div class="ba-dev ${dev.toLowerCase()}"><div class="ba-run" id="baRun"></div></div><div class="ba-rtside"><h4>Logic log</h4><div id="baRtLog" class="ba-rtlog"></div>${learn('This preview runs your pages and logic in the browser: taps start the <b>Component tap</b> event, typing updates bound variables, and data flow functions read and write sample records kept in this browser. The real preview runs in the browser or the SAP Build Apps preview app on a phone (scan the QR code from Preview).', 'help')}</div></div></div>`,
    after: () => {
      paint(p); const el = $('#baRun');
      el.addEventListener('click', e => {
        if (e.target.closest('#baRtBack')) { RT.stack.pop(); fire(p, RT.stack[RT.stack.length - 1], 'page', 'Page focused'); paint(p); return; }
        const tb = e.target.closest('[data-tab]'); if (tb) { RT.tab = +tb.dataset.tab; RT.stack = []; push(p, p.app.nav.items[RT.tab].page, {}); return; }
        if (e.target.closest('#baRtYes')) { const d = RT.dlg; RT.dlg = null; const i = $('#baRtDlgIn'); d.res(d.input ? (i ? i.value : '') : true); paint(p); return; }
        if (e.target.closest('#baRtNo')) { const d = RT.dlg; RT.dlg = null; d.res(false); paint(p); return; }
        const st = e.target.closest('[data-star]'); if (st) { setInput(p, st.dataset.ri, +st.dataset.star); tapLogic(p, st.dataset.ri, 'Component onChange', +st.dataset.star); paint(p); return; }
        const sg = e.target.closest('.ba-sig'); if (sg) { setInput(p, sg.dataset.ri, 'signature.png'); paint(p); return; }
        if (e.target.closest('input,select,textarea')) return;
        let node = e.target.closest('[data-rk]');
        while (node) { if (tapLogic(p, node.dataset.rk, 'Component tap')) { node.classList.add('ba-tapped'); break; } node = node.parentElement && node.parentElement.closest('[data-rk]'); }
      });
      el.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.ri; if (!k) return; const t = e.target; const val = t.type === 'checkbox' ? t.checked : t.type === 'range' ? Number(t.value) : t.value; setInput(p, k, val); if (t.type === 'checkbox' || t.type === 'range' || t.tagName === 'SELECT') { tapLogic(p, k, 'Component onChange', val); paint(p); } else { paintOthers(p, t); } });
      el.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.ri; if (!k || e.target.type === 'checkbox' || e.target.type === 'range' || e.target.tagName === 'SELECT') return; tapLogic(p, k, 'Component onChange', e.target.value); });
      el.addEventListener('focusin', e => { const k = e.target.dataset && e.target.dataset.ri; if (k) tapLogic(p, k, 'Component onFocus'); });
      el.addEventListener('focusout', e => { const k = e.target.dataset && e.target.dataset.ri; if (k) tapLogic(p, k, 'Component onBlur'); });
    } };
  };
  /* while typing, repaint everything (bound texts change) but keep the caret */
  function paintOthers(p) { paint(p); }
})();
