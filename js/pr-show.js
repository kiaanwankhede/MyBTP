/* "Show me": a guided run of a practice tutorial on the real MyBTP screens. A cursor moves to each button or field,
   types the exact values and clicks, and a note bubble next to the element explains what it is and why this value.
   The learner reads it and presses Next (or Space); Auto-play runs on by itself. Each tutorial's script is in
   PR.SHOW[slug]: one list of actions per practice step.
   The demo runs in a fresh MyBTP (the seed): the learner's own data and progress are kept aside in localStorage
   'mybtp-demo' and come back on Exit (also after a reload). Nothing is synced to GitHub while a demo runs. */
'use strict';
(function () {
  if (!window.PR) return;
  PR.SHOW = PR.SHOW || {};
  const BK = 'mybtp-demo'; const KEEP = [BK, 'notes-hl-token', 'btp-dummy-nolearn'];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const bk = () => { try { return JSON.parse(localStorage.getItem(BK) || 'null'); } catch (e) { return null; } };
  PR.demo = () => !!bk();
  if (window.PRS) { const ch0 = PRS.changed; PRS.changed = () => { if (!PR.demo()) ch0(); }; }

  /* ---------- start and end ---------- */
  PR.showStart = slug => {
    if (!PR.SHOW[slug]) return;
    confirmDlg('Show me', `<p>MyBTP will do this tutorial for you, step by step, in a <b>fresh demo copy</b> of MyBTP. A note explains each click and each value; press <b>Next</b> (or Space) to go on.</p><p>Your own work and practice progress are kept aside and come back when you choose <b>Exit demo</b>.</p>`, () => {
      const keys = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!KEEP.includes(k)) keys[k] = localStorage.getItem(k); }
      localStorage.setItem(BK, JSON.stringify({ keys, slug, back: location.hash, phase: 'start' }));
      Object.keys(keys).forEach(k => localStorage.removeItem(k));
      location.hash = '#/practice/item/' + slug; location.reload();
    }, 'Start demo');
  };
  PR.showExit = () => {
    const b = bk(); if (!b) return; RUN.stop = true;
    for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (!KEEP.includes(k)) localStorage.removeItem(k); }
    Object.entries(b.keys).forEach(([k, v]) => localStorage.setItem(k, v)); localStorage.removeItem(BK);
    location.hash = b.back || '#/practice'; location.reload();
  };
  // after the reload: start the run, or (a reload in the middle of a run) give the learner's data back
  window.addEventListener('load', () => setTimeout(() => {
    const b = bk(); if (!b) return;
    if (b.phase !== 'start') { toast('The demo was interrupted. Your own MyBTP is back.'); PR.showExit(); return; }
    b.phase = 'run'; localStorage.setItem(BK, JSON.stringify(b)); run(b.slug);
  }, 900));

  /* ---------- overlay: bar, cursor, bubble (top layer, so they stay above dialogs) ---------- */
  const RUN = { stop: false, auto: false, next: null, k: 0, n: 0, part: '' };
  let bar, cur, bub;
  const top = el => { try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } catch (e) { /* no popover API */ } };
  function overlay() {
    if (bar) return;
    const mk = (cls, html) => { const e = document.createElement('div'); e.className = cls; e.setAttribute('popover', 'manual'); e.innerHTML = html || ''; document.body.appendChild(e); return e; };
    bar = mk('sm-bar'); cur = mk('sm-cur', '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 2l15 11-7 1 4 8-3 1-4-8-5 5z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>');
    bub = mk('sm-bub');
    document.addEventListener('keydown', e => { if (!RUN.next) return; if (e.code === 'Space' && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '') && !(document.activeElement || {}).shadowRoot) { e.preventDefault(); const f = RUN.next; RUN.next = null; f(); } });
    cur.style.left = innerWidth / 2 + 'px'; cur.style.top = innerHeight / 2 + 'px';
  }
  function drawBar(it, si, n, st) {
    RUN.part = `Part ${si + 1} of ${n}: ${esc(st.t)}`;
    bar.innerHTML = `<b>Show me</b><span class="sm-s" id="smCount">Step ${RUN.k + 1} of ${RUN.n}</span><span class="sm-t">${esc(it.title)} · ${RUN.part}</span><span class="grow"></span>
      <label class="sm-auto" title="Show the tutorial steps on the right"><input type="checkbox" id="smSteps" ${PR.P.open ? 'checked' : ''}> Steps</label><label class="sm-auto"><input type="checkbox" id="smAuto" ${RUN.auto ? 'checked' : ''}> Auto-play</label><button class="sm-x" id="smExit">Exit demo</button>`;
    bar.querySelector('#smAuto').addEventListener('change', e => { RUN.auto = e.target.checked; if (RUN.auto && RUN.next) { const f = RUN.next; RUN.next = null; f(); } });
    bar.querySelector('#smSteps').addEventListener('change', e => { PR.P.open = e.target.checked; PR.draw(); });
    bar.querySelector('#smExit').addEventListener('click', () => PR.showExit());
    top(bar);
    // a dialog opened later sits above the overlay in the top layer: lift the overlay again
    let nd = 0; setInterval(() => { const k = document.querySelectorAll('ui5-dialog[open]').length; if (k > nd) { top(bar); if (bub.matches(':popover-open')) top(bub); } nd = k; }, 300);
  }
  // scroll el to the top of its scroll area, just below the Show me bar
  async function toTop(el) {
    try { el.scrollIntoView({ block: 'start' }); } catch (e) { return; }
    let p = el.parentElement; while (p && p !== document.body && !(p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    const gap = Math.max(0, 70 - (p && p !== document.body ? p.getBoundingClientRect().top : 0));
    if (p && p !== document.body) p.scrollTop = Math.max(0, p.scrollTop - gap); else window.scrollBy(0, -gap);
    await sleep(150);
  }
  const rectOf = el => { let r = el.getBoundingClientRect(); if (!r.width && !r.height && el.parentElement) r = el.parentElement.getBoundingClientRect(); return r; };
  // a target in the top strip of the screen (a site header button) would sit under the Show me bar: the bar moves to the bottom for that note
  const lift = el => { if (!bar) return; let low = false; if (el && !bar.contains(el)) { const r = rectOf(el); low = r.bottom > 0 && r.top < bar.offsetHeight + 4; } bar.classList.toggle('sm-low', low); };
  async function moveTo(el) {
    if (!el) return;
    // silent runs scroll too: a menu or popover closes at once when its opener is outside the visible area
    if (RUN.silent) { try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* detached */ } return; }
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await sleep(120); lift(el);
    const r = rectOf(el); cur.style.left = (r.left + Math.min(r.width / 2, 60)) + 'px'; cur.style.top = (r.top + r.height / 2) + 'px'; top(cur); await sleep(650);
  }
  // show the note next to el (or at the top when el is null) and wait for Next / auto-play
  function note(el, html, kind, nextLabel) {
    return new Promise(res => {
      if (typeof html === 'function' && !RUN.silent) { try { html = html() || '…'; } catch (e) { html = '…'; } } // a note made when it shows (e.g. the question Joule asks)
      if (!html || RUN.silent) { res(); return; }
      RUN.k++; const c = bar && bar.querySelector('#smCount'); if (c) c.textContent = `Step ${RUN.k} of ${RUN.n}`;
      bub.className = 'sm-bub ' + (kind || '');
      bub.innerHTML = `<div class="sm-n">${html}</div><div class="sm-f"><span class="sm-c">Step ${RUN.k} of ${RUN.n}</span><span class="sm-k">${kind === 'act' ? 'MyBTP clicks it when you go on' : ''}</span><button class="sm-next" id="smNext">${nextLabel || 'Next'} ›</button></div>`;
      if (el) { const r0 = rectOf(el); if (r0.bottom < 40 || r0.top > innerHeight - 20) try { el.scrollIntoView({ block: 'center' }); } catch (e) { /* detached */ } } // a page drawn again (after a pick) may have scrolled the target away
      lift(el); bub.style.left = '0px'; bub.style.top = '0px'; top(bub); const bw = bub.offsetWidth, bh = bub.offsetHeight; // measured at the left edge: its full width, not squeezed at its last place
      let x, y; if (el) { const r = rectOf(el); x = Math.min(Math.max(8, r.left), innerWidth - bw - 8); y = r.bottom + 12; if (y + bh > innerHeight - 8) y = Math.max(52, r.top - bh - 12); bub.dataset.side = y > r.top ? 'below' : 'above'; }
      else { x = (innerWidth - bw) / 2; y = 60; bub.dataset.side = ''; }
      bub.style.left = x + 'px'; bub.style.top = y + 'px';
      const go = e => { if (e && e.stopPropagation) e.stopPropagation(); bub.querySelector('#smNext').onclick = null; RUN.next = null; try { bub.hidePopover(); } catch (x) { /* no popover API */ } res(); };
      bub.querySelector('#smNext').onclick = go; bub.onclick = e => e.stopPropagation(); bub.onmousedown = e => e.stopPropagation(); RUN.next = go;
      if (RUN.auto) { const words = bub.textContent.split(/\s+/).length; setTimeout(() => { if (RUN.next === go) go(); }, Math.max(2600, words * 280)); }
    });
  }

  /* ---------- finding and acting on elements (UI5 components handle clicks inside their shadow DOM) ---------- */
  const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 || r.height > 0 || el.tagName === 'UI5-MENU-ITEM'; };
  const inDlg = () => { const d = [...document.querySelectorAll('ui5-dialog[open]')]; return d[d.length - 1] || null; };
  // target: CSS selector, {btn: text, dlg}, {li: text, list}, {menu: text}, {text: string, sel}, or a function
  function find(t) {
    if (typeof t === 'function') return t();
    if (typeof t === 'string') return [...document.querySelectorAll(t)].find(vis) || null;
    const scope = t.dlg ? inDlg() : document; if (!scope) return null;
    if (t.btn) return [...scope.querySelectorAll('ui5-button')].filter(vis).find(b => b.textContent.trim().replace(/\s+/g, ' ') === t.btn || b.getAttribute('tooltip') === t.btn) || [...scope.querySelectorAll('ui5-button')].filter(vis).find(b => b.textContent.includes(t.btn)) || null;
    if (t.menu) return [...document.querySelectorAll('ui5-menu[open] ui5-menu-item')].find(m => m.getAttribute('text') === t.menu) || null;
    if (t.li) return [...scope.querySelectorAll(`${t.list || ''} ui5-li`)].filter(vis).find(l => l.textContent.trim().startsWith(t.li)) || null;
    if (t.text) { const has = e => e.textContent.replace(/\s+/g, ' ').includes(t.text); const all = [...scope.querySelectorAll(t.sel || 'body *')].filter(e => vis(e) && has(e)); return (t.sel ? all[0] : all.find(e => ![...e.children].some(has))) || null; }
    return null;
  }
  async function wait(t, ms) { for (let i = 0; i < (ms || 8000) / 150; i++) { if (RUN.stop) return null; const el = find(t); if (el) return el; await sleep(150); } return null; }
  function click(el) {
    if (el.tagName === 'UI5-MENU-ITEM') { const m = el.closest('ui5-menu'); m.dispatchEvent(new CustomEvent('item-click', { detail: { item: el, text: el.getAttribute('text') } })); return; }
    if (el.tagName === 'UI5-LI') { const l = el.closest('ui5-list'); [...l.querySelectorAll('ui5-li')].forEach(x => { x.selected = x === el; }); l.dispatchEvent(new CustomEvent('selection-change', { detail: { selectedItems: [el] } })); l.dispatchEvent(new CustomEvent('item-click', { detail: { item: el } })); return; }
    if (el.tagName === 'UI5-CHECKBOX' || el.tagName === 'UI5-SWITCH') { el.checked = !el.checked; el.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (el.tagName === 'UI5-SEGMENTED-BUTTON-ITEM') { const g = el.closest('ui5-segmented-button'); [...g.querySelectorAll('ui5-segmented-button-item')].forEach(x => { x.selected = x === el; }); g.dispatchEvent(new CustomEvent('selection-change', { bubbles: true, detail: { selectedItems: [el], selectedItem: el } })); return; }
    if (el.tagName === 'UI5-SLIDER') { el.value = el._to != null ? el._to : el.min; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (el.tagName === 'UI5-RADIO-BUTTON') { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); return; }
    const inner = el.shadowRoot && el.shadowRoot.querySelector('button, [role="button"]'); (inner || el).click();
  }
  // append: type after the text already in the field (for example after a variable inserted from a menu)
  // again: finds the field after the page replaced it, for example a search that draws its list with every character
  async function type(el, v, append, again) {
    const now = () => { if (!el.isConnected && again) el = again() || el; return el; };
    const rich = el.matches('[data-rich]') && el.querySelector('[contenteditable="true"]'); // a text field with formatting (js/rte.js)
    if (rich) { rich.focus(); for (let i = 1; i <= v.length; i++) { if (RUN.stop) return; rich.textContent = v.slice(0, i); if (!RUN.silent) await sleep(Math.min(45, 3500 / v.length)); } rich.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const base = append ? String(el.value || '') : ''; el.focus && el.focus(); el.value = base; el.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 1; i <= v.length; i++) { if (RUN.stop) return; now().value = base + v.slice(0, i); el.dispatchEvent(new Event('input', { bubbles: true })); if (!RUN.silent) await sleep(Math.min(RUN.auto ? 45 : 55, 3500 / v.length)); }
    now().dispatchEvent(new Event('change', { bubbles: true }));
  }
  const val = v => typeof v === 'function' ? v() : v;
  const curSp = () => { const m = /^#\/bas\/([^/?]+)/.exec(location.hash); return m && S.build && (S.build.devSpaces || []).find(x => x.id === decodeURIComponent(m[1])); };
  async function termInput(cwd) { // the input line of the current terminal (a new terminal in cwd when there is none)
    const sp = curSp(); if (!sp) return null;
    if (!document.querySelector('#bxTIn') || cwd && !(sp.terms || []).some(t => t.id === sp.curTerm)) { const t = BAS.term.newTerm(sp, cwd || '/home/user/projects'); sp.curTerm = t.id; sp.ui.panelOpen = true; sp.ui.panel = 'terminal'; save(); render(); await sleep(400); }
    return document.querySelector('#bxTIn');
  }
  const termBusy = () => { const sp = curSp(); const t = sp && (sp.terms || []).find(x => x.id === sp.curTerm); return !!(t && t.busy); };
  async function enter(el) { el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await sleep(300); for (let i = 0; i < 80 && termBusy(); i++) await sleep(250); await sleep(300); }
  // BAS editor and notebooks: {file: path, v: text} opens (or creates) a file, types the text and saves it with Ctrl+S;
  // {nb: path} creates and opens an empty notebook; {cell: code} types into the next empty code cell and runs it
  const P = v => { const x = val(v); return x.startsWith('/') ? x : '/home/user/projects/' + x; };
  const curTab = sp => sp && sp.ui.tabs.find(x => x.id === sp.ui.cur);
  async function openFile(path, init) { const sp = curSp(); if (!sp) return null; if (sp.fs[path] === undefined) { BAS.fs.write(sp, path, init || ''); save(); } BAS.openFile(sp, path); render(); await sleep(700); return sp; }
  async function fileAct(a) {
    const path = P(a.file); const sp = await openFile(path); if (!sp) { await note(null, 'Open the dev space first.'); return; }
    const ed = document.querySelector('#bxEd'); if (!ed) return; await moveTo(ed);
    const v = val(a.v); if (a.append) { ed.value = ed.value.replace(/\n?$/, '\n'); } const base = a.append ? ed.value : '';
    if (a.replace) { ed.value = ed.value.replace(a.replace, v); ed.dispatchEvent(new Event('input', { bubbles: true })); }
    else { ed.focus(); for (let i = 1; i <= v.length; i += Math.max(1, Math.ceil(v.length / 120))) { if (RUN.stop) return; ed.value = base + v.slice(0, i); ed.dispatchEvent(new Event('input', { bubbles: true })); if (!RUN.silent) await sleep(25); } ed.value = base + v; ed.dispatchEvent(new Event('input', { bubbles: true })); }
    await note(ed, a.n); const e2 = document.querySelector('#bxEd') || ed; e2.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); await sleep(500);
  }
  async function cellAct(a) {
    let sp = curSp(); let tb = curTab(sp); if ((!tb || !tb._nb) && RUN.nb) { await openFile(RUN.nb); await sleep(500); sp = curSp(); tb = curTab(sp); } // back to the notebook after editing another file
    if (!tb || !tb._nb) { await note(null, 'Open the notebook first.'); return; }
    let i = tb._nb.cells.findIndex(c => c.cell_type === 'code' && !c.source.join('') && c.execution_count == null);
    if (i < 0) { const add = document.querySelector('[data-nb="addcode"]'); if (add) add.click(); await sleep(500); i = curTab(curSp())._nb.cells.length - 1; }
    const ta = await wait(`textarea.bx-ci[data-i="${i}"]`, 3000); if (!ta) return; await moveTo(ta);
    const v = val(a.cell); ta.focus(); for (let k = 1; k <= v.length; k += Math.max(1, Math.ceil(v.length / 120))) { if (RUN.stop) return; ta.value = v.slice(0, k); ta.dispatchEvent(new Event('input', { bubbles: true })); if (!RUN.silent) await sleep(25); } ta.value = v; ta.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(450); const run = document.querySelector(`.bx-crun[data-i="${i}"]`); await note(run || ta, a.n, 'act', 'Run'); if (RUN.stop) return; if (run) run.click(); await sleep(400);
    const k = [...document.querySelectorAll('ui5-menu[open] ui5-menu-item')].find(m => (m.getAttribute('text') || '').includes(a.kernel || 'Pyodide')); if (k) click(k);
    for (let t = 0; t < 900 && !RUN.stop; t++) { const c = (curTab(curSp()) || {})._nb; const cc = c && c.cells[i]; if (!cc || cc.execution_count != null || (cc.outputs || []).some(o => o.output_type === 'error')) break; await sleep(250); }
    await sleep(400); if (a.n2) { const o = document.querySelector(`.bx-cell[data-i="${i}"] .bx-outs`) || document.querySelector(`.bx-cell[data-i="${i}"]`); if (o) o.scrollIntoView({ block: 'end' }); await moveTo(o); await note(o, a.n2); }
  }
  function pick(el, label) {
    if (el.tagName === 'SELECT') { const o = [...el.options].find(x => x.value === label || x.textContent.trim() === label); if (!o) return false; el.value = o.value; ['input', 'change'].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true }))); return true; } // a browser sends both events for a native select
    const o = [...el.querySelectorAll('ui5-option')].find(x => x.textContent.trim() === label || x.getAttribute('value') === label) || [...el.querySelectorAll('ui5-option')].find(x => x.textContent.includes(label));
    if (!o) return false; [...el.querySelectorAll('ui5-option')].forEach(x => { x.selected = x === o; if (x === o) x.setAttribute('selected', ''); else x.removeAttribute('selected'); });
    el.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { selectedOption: o } })); return true;
  }

  /* ---------- the run ---------- */
  async function act(a) {
    if (a.when && !a.when()) { if (a.n && !RUN.silent) RUN.n--; return; } // a group of actions done only when needed (onlyIf)
    if (RUN.silent && !(a.go || a.click || a.type || a.pick || a.term || a.until || a.js || a.pause || a.file || a.nb || a.cell)) return;
    if (a.go) { const h = typeof a.go === 'function' ? a.go() : a.go; if (location.hash !== h) { location.hash = h; await sleep(RUN.silent ? 600 : 900); } if (a.n) await note(a.at ? await wait(a.at, 4000) : null, a.n); return; }
    if (a.pause) { await sleep(a.pause); return; }
    if (a.until) { for (let i = 0; i < 120 && !RUN.stop && !a.until(); i++) await sleep(250); return; }
    if (a.js) { await a.js(); return; }
    if (a.file) { await fileAct(a); return; }
    if (a.nb) { const path = P(a.nb); RUN.nb = path; const sp = await openFile(path, JSON.stringify({ cells: [], metadata: {}, nbformat: 4, nbformat_minor: 5 })); if (sp && a.n) await note(document.querySelector('.bx-nbbar') || null, a.n); return; }
    if (a.cell) { await cellAct(a); return; }
    if (a.term) { const el = await termInput(a.cwd); if (!el) { await note(null, 'Open the dev space first.'); return; } await moveTo(el); await type(el, val(a.term)); await note(el, a.n, a.n ? 'act' : '', a.n ? 'Run' : ''); await enter(el); if (a.n2) await note(document.querySelector('#bxTerm') || el, a.n2); return; }
    let el = await wait(a.at || a.click || a.type || a.pick, a.click && a.click.menu && RUN.last ? 2500 : a.opt ? 1500 : a.timeout);
    if (!el && a.click && a.click.menu && RUN.last) { click(RUN.last); await sleep(600); el = await wait(a.click, 4000); }
    if (!el && a.opt) { if (a.n && !RUN.silent) RUN.n--; return; } // optional: only when it is there (a notice that shows once)
    if (!el) { await note(null, `<b>MyBTP could not find the next element</b> (${esc(JSON.stringify(a.at || a.click || a.type || a.pick))}). Do this part yourself, or Exit demo.`); return; }
    if (a.top && !RUN.silent) await toTop(typeof a.top === 'function' ? a.top() || el : el); // a heading: show the section below it
    await moveTo(el);
    if (a.click) { await note(el, a.n, 'act'); if (RUN.stop) return; RUN.last = el; click(el); await sleep(a.after || 700); }
    // a search can shrink its dialog, then the field moves and the cursor follows
    else if (a.type) { const r0 = rectOf(el); await type(el, val(a.v), a.append, () => find(a.type)); await sleep(200); const e2 = el.isConnected ? el : await wait(a.type, 1500) || el; const r2 = rectOf(e2); if (e2 !== el || Math.abs(r2.left - r0.left) + Math.abs(r2.top - r0.top) > 12) await moveTo(e2); await note(e2, a.n, a.submit ? 'act' : '', a.submit ? 'Send' : ''); if (a.submit && el.closest('form')) { el.closest('form').requestSubmit(); await sleep(a.after || 700); } }
    else if (a.pick) { pick(el, val(a.v)); await sleep(500); const e2 = a.at2 ? await wait(a.at2, 2000) || el : (el.isConnected ? el : await wait(a.pick, 1500) || el); if (e2 !== el) await moveTo(e2); await note(e2, a.n); } // a page drawn again: the cursor follows the new element
    else await note(el, a.n);
  }
  async function run(slug) {
    const it = PR.items[slug]; const sc = PR.SHOW[slug]; if (!it || !sc) return;
    overlay(); RUN.stop = false;
    PR.start(slug, sc.path); document.body.classList.add('sm-demo'); PR.P.open = false; PR.draw(); await sleep(700); // guided: the steps panel stays closed unless the learner ticks Steps
    if (sc.pre) { // what earlier tutorials made, done quickly without notes
      await note(null, `<b>Preparing the demo</b><p>This tutorial builds on ${sc.pre.map(([s0]) => `"${esc((PR.items[s0] || {}).title || s0)}"`).join(', ')}. MyBTP first does that part quickly in the demo copy.</p>`, 'step', 'Go');
      RUN.k = 0; RUN.n = 0; RUN.silent = true; bub.className = 'sm-bub step'; bub.innerHTML = '<div class="sm-n"><b>Preparing the demo…</b> One moment.</div>'; top(bub); bub.style.left = (innerWidth - bub.offsetWidth) / 2 + 'px'; bub.style.top = '60px';
      // a percentage in the bubble, so a long preparation does not look stuck
      const tot = sc.pre.reduce((t, [s0, parts]) => t + parts.reduce((u, pi) => u + ((PR.SHOW[s0] || {})[pi] || []).length, 0), 0); let did = 0;
      const prog = () => { const m = bub.querySelector('.sm-n'); if (m) m.innerHTML = `<b>Preparing the demo…</b> ${Math.min(99, Math.round(100 * did / Math.max(1, tot)))}%`; };
      for (const [s0, parts] of sc.pre) { const sc0 = PR.SHOW[s0] || {}; delete PR.P.items[s0]; PR.start(s0, sc0.path); PR.P.open = false; await sleep(600); // its onStart may prepare things (a dev space, files)
        for (const pi of parts) for (const a of (sc0[pi] || [])) { if (RUN.stop) return; await act(a); did++; prog(); } }
      RUN.silent = false; delete PR.P.items[slug]; PR.start(slug, sc.path); PR.P.open = false; PR.draw(); await sleep(500);
    }
    const steps = PR.stepsOf(it, PR.P.items[slug]);
    // one count per Next: the start of each part plus every action that has a note
    RUN.k = 0; RUN.n = steps.reduce((t, s0, si) => t + 1 + (sc[si] || []).reduce((u, a) => u + (a.n ? 1 : 0) + (a.n2 ? 1 : 0), 0), 0);
    for (let si = 0; si < steps.length && !RUN.stop; si++) {
      drawBar(it, si, steps.length, steps[si]);
      await note(null, `<b>Part ${si + 1} of ${steps.length}: ${esc(steps[si].t)}</b>${sc.intro && sc.intro[si] ? `<p>${sc.intro[si]}</p>` : ''}`, 'step', 'Start');
      for (const a of (sc[si] || [])) { if (RUN.stop) return; await act(a); }
      // manual steps, and optional steps the demo only shows, end done (as Mark as Done would)
      await sleep(600); PR.check(); { const r = PR.P.items[slug]; if ((steps[si].manual || steps[si].optional) && r && !r.done[si]) { r.done[si] = new Date().toISOString(); PR.saveP(); } } PR.check();
    }
    if (!RUN.stop) { bub.className = 'sm-bub'; bub.innerHTML = `<div class="sm-n"><b>Done.</b> That was the whole tutorial. Press Start to do it yourself in your own MyBTP: Exit demo first; your own data comes back.</div><div class="sm-f"><span class="grow"></span><button class="sm-next" id="smEnd">Exit demo</button></div>`; top(bub);
      bub.style.left = (innerWidth - bub.offsetWidth) / 2 + 'px'; bub.style.top = '60px'; bub.querySelector('#smEnd').onclick = () => PR.showExit(); }
  }
  PR.showRun = run;
})();
