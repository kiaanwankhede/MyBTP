/* Core: tiny router, state store, dialogs, helpers. No framework, no build step. Works from file:// too. */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = '') => p + Math.random().toString(16).slice(2, 10);
const guid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
const now = () => new Date().toISOString();
const fmtDate = iso => { try { return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; } };
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------------- callbacks registered from HTML strings ---------------- */
const CB = new Map(); let cbSeq = 0;
function cb(fn) { const id = 'c' + (++cbSeq); CB.set(id, fn); return id; }
document.addEventListener('click', e => {
  const el = e.target.closest('[data-cb]');
  if (el && !el.hasAttribute('disabled')) { const fn = CB.get(el.dataset.cb); if (fn) { e.preventDefault(); e.stopPropagation(); fn(el, e); } }
  if (!e.target.closest('.menu') && !e.target.closest('[data-menu]')) closeMenu();
  if (!e.target.closest('.switcher') && !e.target.closest('#switchBtn')) { const sw = $('.switcher'); if (sw) sw.remove(); }
});
document.addEventListener('change', e => { const el = e.target.closest('[data-chg]'); if (el) { const fn = CB.get(el.dataset.chg); if (fn) fn(el, e); } });
document.addEventListener('input', e => { const el = e.target.closest('[data-inp]'); if (el) { const fn = CB.get(el.dataset.inp); if (fn) fn(el, e); } });
document.addEventListener('keydown', e => {
  const el = e.target.closest('[data-enter]');
  if (el && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const fn = CB.get(el.dataset.enter); if (fn) fn(el, e); }
  if (e.key === 'Escape') { const o = $$('.overlay').pop(); if (o) o.remove(); }
});

/* ---------------- state ---------------- */
const STORE_KEY = 'btp-dummy-state-v1';
let S = null;
function loadState() {
  try { const raw = localStorage.getItem(STORE_KEY); if (raw) { S = JSON.parse(raw); if (S && S.version === SEED_VERSION) return; } } catch (e) { /* ignore */ }
  S = seedState();
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } }
function resetState() { localStorage.removeItem(STORE_KEY); S = seedState(); save(); }
function commit(msg) { save(); render(); if (msg) toast(msg); }

/* ---------------- router ---------------- */
const Products = {};
let CTX = null;
function go(h) { if (location.hash === h) render(); else location.hash = h; }
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  return { product: parts[0] || 'home', parts: parts.slice(1), q, hash: '#/' + path };
}
window.addEventListener('hashchange', () => { render(); const m = $('.main'); if (m) m.scrollTop = 0; });

let navCollapsed = false;
function render() {
  CB.clear();
  const ctx = parseHash(); CTX = ctx;
  const P = Products[ctx.product] || Products.home;
  let page;
  try { page = P.page(ctx); } catch (err) { console.error(err); page = { html: `<div class="page"><div class="banner err">This dummy screen failed to draw: ${esc(err.message)}</div><a href="#/">Back to start</a></div>` }; }
  if (typeof page === 'string') page = { html: page };
  const nav = P.nav ? P.nav(ctx) : null;
  const titleBits = typeof P.title === 'function' ? P.title(ctx) : P.title;
  document.title = (page.title || titleBits) + ' · BTP dummy';
  $('#app').innerHTML = `
    <div class="shellbar">
      ${nav ? `<button class="burger" data-cb="${cb(() => { navCollapsed = !navCollapsed; $('.sidenav')?.classList.toggle('collapsed', navCollapsed); })}" title="Menu">☰</button>` : ''}
      <span class="brand" data-cb="${cb(() => go(P.homeHash || '#/'))}"><span class="mark"></span>${esc(titleBits)}${P.sub ? `<span class="sub">${esc(typeof P.sub === 'function' ? P.sub(ctx) : P.sub)}</span>` : ''}</span>
      <span class="dummy-tag" title="Nothing here is real. Data lives only in this browser.">DUMMY · for learning</span>
      <span class="spacer"></span>
      <button class="ic" title="Show or hide the blue learning notes" data-cb="${cb(() => { document.body.classList.toggle('nolearn'); localStorage.setItem('btp-dummy-nolearn', document.body.classList.contains('nolearn') ? '1' : ''); })}">💡</button>
      <button class="ic" id="switchBtn" title="Switch product" data-cb="${cb(openSwitcher)}">▦</button>
      <button class="ic" title="Start page" data-cb="${cb(() => go('#/'))}">⌂</button>
      <span class="avatar" title="${esc(S.me.email)}">${esc(S.me.initials)}</span>
    </div>
    <div class="body">
      ${nav ? `<nav class="sidenav ${navCollapsed ? 'collapsed' : ''}">${renderNav(nav, ctx)}</nav>` : ''}
      <main class="main"><div class="page ${page.full ? 'full' : ''}">${page.html}</div></main>
    </div>`;
  if (page.after) page.after();
  const jctx = typeof P.joule === 'function' ? P.joule(ctx) : P.joule;
  if (jctx) Joule.fab(jctx); else Joule.hide();
}
function renderNav(items, ctx) {
  // pick the longest matching href as active
  let best = null; const all = [];
  (function walk(list) { list.forEach(i => { if (i.href) all.push(i); if (i.children) walk(i.children); }); })(items);
  all.forEach(i => { const h = i.match || i.href; if ((ctx.hash === h || ctx.hash.startsWith(h + '/')) && (!best || h.length > (best.match || best.href).length)) best = i; });
  const one = (i, child) => {
    if (i.sect) return `<div class="sect">${esc(i.sect)}</div>`;
    const cls = ['item', child ? 'child' : '', i === best ? 'active' : '', i.disabled ? 'disabled' : ''].join(' ');
    const open = i.children && (i.open !== false);
    const attrs = i.disabled ? `title="${esc(i.disabled === true ? 'Not available yet' : i.disabled)}"` : `href="${i.href || (i.children && i.children[0] && i.children[0].href) || '#'}"`;
    return `<a class="${cls}" ${attrs}>${child ? '' : `<span class="ico">${i.icon || '•'}</span>`}${esc(i.label)}${i.children ? `<span class="chev">${open ? '▾' : '▸'}</span>` : ''}</a>` + (open ? i.children.map(c => one(c, true)).join('') : '');
  };
  return items.map(i => one(i, false)).join('');
}
function openSwitcher() {
  if ($('.switcher')) { $('.switcher').remove(); return; }
  const div = document.createElement('div'); div.className = 'switcher';
  div.innerHTML = `
    <div class="grp">Platform</div><a href="#/cockpit">BTP Cockpit</a>
    <div class="grp">AI</div><a href="#/launchpad">AI Launchpad</a><a href="#/aicore">AI Core API console</a>
    <div class="grp">SAP Build</div><a href="#/build">Build lobby</a><a href="#/workzone">Work Zone site manager</a>
    <div class="grp">Joule</div><a href="#/joule-studio">Joule Studio (new)</a><a href="#/joule">Joule chat</a>`;
  $('.shellbar').appendChild(div);
}

/* ---------------- small HTML helpers ---------------- */
function learn(text, src = 'notes') {
  const tag = src === 'guess' ? '<span class="guess">partly guessed</span>' : src === 'docs' ? '<span class="src">from SAP docs</span>' : '<span class="src">from your notes</span>';
  return `<div class="learn"><span>💡</span><div style="flex:1">${text}</div>${tag}</div>`;
}
function crumbs(list) { return `<div class="crumbs">${list.map((c, i) => c.href && i < list.length - 1 ? `<a href="${c.href}">${esc(c.label)}</a>` : `<span>${esc(c.label)}</span>`).join('<span>/</span>')}</div>`; }
function head(title, actions = '', sub = '') { return `<div class="pagehead"><h1>${title}</h1>${actions}</div>${sub ? `<div class="subline">${sub}</div>` : ''}`; }
function btn(label, fn, cls = '', extra = '') { return `<button class="btn ${cls}" ${fn ? `data-cb="${cb(fn)}"` : ''} ${extra}>${label}</button>`; }
function badge(text, kind) {
  const k = kind || ({ RUNNING: 'ok', Running: 'ok', Subscribed: 'ok', Created: 'ok', Usable: 'ok', Deployed: 'ok', Active: 'ok', Started: 'ok', COMPLETED: 'ok', Completed: 'ok', Enabled: 'ok', Released: 'info', Ready: 'ok',
    PENDING: 'warn', Processing: 'warn', Creating: 'warn', 'In Progress': 'warn', UNKNOWN: 'warn', PENDING_APPROVAL: 'warn', Editable: 'info', Draft: 'info',
    STOPPED: '', DEAD: 'err', Failed: 'err', 'Subscription Failed': 'err', 'Not Enabled': '', Disabled: '' }[text] ?? '');
  return `<span class="badge ${k}">${esc(text)}</span>`;
}
function table(cols, rows, opt = {}) {
  if (!rows.length) return `<table class="t"><thead><tr>${cols.map(c => `<th>${esc(c.h)}</th>`).join('')}</tr></thead></table><div class="empty card">${opt.empty || 'No data'}</div>`;
  return `<table class="t"><thead><tr>${cols.map(c => `<th style="${c.w ? 'width:' + c.w : ''}">${esc(c.h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) =>
    `<tr class="${opt.onRow ? 'click' : ''} ${opt.sel && opt.sel(r) ? 'sel' : ''}" ${opt.onRow ? `data-cb="${cb(() => opt.onRow(r, i))}"` : ''}>${cols.map(c => `<td>${c.f(r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function tabs(list, current, hrefFn) { return `<div class="tabs">${list.map(t => { const id = t.id || t; const l = t.label || t; return `<a class="${id === current ? 'on' : ''}" href="${hrefFn(id)}">${esc(l)}</a>`; }).join('')}</div>`; }
function seg(list, current, fn) { return `<span class="seg">${list.map(t => `<a class="${t === current ? 'on' : ''}" data-cb="${cb(() => fn(t))}">${esc(t)}</a>`).join('')}</span>`; }
function kv(pairs) { return `<div class="kvgrid">${pairs.map(([k, v]) => `<div><span>${esc(k)}:</span> <b>${v}</b></div>`).join('')}</div>`; }
function searchBox(value, fn, ph = 'Search') { return `<input class="search" placeholder="${esc(ph)}" value="${esc(value || '')}" data-enter="${cb(el => fn(el.value))}" data-chg="${cb(el => fn(el.value))}">`; }
function json(o) { return `<pre>${esc(JSON.stringify(o, null, 2))}</pre>`; }
function notSimulated(name, what) {
  return `<div class="card"><h3>${esc(name)}</h3><p class="muted">${what || 'This screen exists in the real product. The dummy shows only its place in the menu.'}</p></div>`;
}

/* ---------------- toast & menu ---------------- */
function toast(msg) { $$('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); }
function closeMenu() { $$('.menu').forEach(m => m.remove()); }
function showMenu(anchor, items) {
  closeMenu();
  const r = anchor.getBoundingClientRect(); const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = items.map(i => i ? `<a data-cb="${cb(() => { closeMenu(); i.fn(); })}">${esc(i.label)}</a>` : '<hr style="border:0;border-top:1px solid #eee;margin:4px 0">').join('');
  m.style.top = (r.bottom + window.scrollY + 4) + 'px'; m.style.left = Math.min(r.left, window.innerWidth - 220) + 'px';
  document.body.appendChild(m);
}
function menuBtn(label, items, cls = '') { return `<button class="btn ${cls}" data-menu="1" data-cb="${cb(el => showMenu(el, typeof items === 'function' ? items() : items))}">${label} ▾</button>`; }

/* ---------------- dialogs ----------------
   form({ title, size, steps:[{ title, fields:[...] } | { title, review:true } | { title, html:(v)=>str }], fields (one step), submit, onSubmit(v) -> error string | void })
   field: { name, label, type: text|textarea|select|checkbox|switch|number|password|radio|checks|html|file|readonly, options, value, req, hint, show(v), placeholder }
*/
function form(cfg) {
  const steps = cfg.steps || [{ title: cfg.title, fields: cfg.fields || [], html: cfg.html }];
  const v = Object.assign({}, cfg.values || {});
  steps.forEach(s => (s.fields || []).forEach(f => { if (v[f.name] === undefined) v[f.name] = f.value !== undefined ? (typeof f.value === 'function' ? f.value(v) : f.value) : (f.type === 'checks' ? [] : f.type === 'checkbox' || f.type === 'switch' ? false : ''); }));
  let idx = 0; let errs = {};
  const ov = document.createElement('div'); ov.className = 'overlay';
  document.body.appendChild(ov);
  const close = () => ov.remove();
  const optList = f => (typeof f.options === 'function' ? f.options(v) : f.options || []).map(o => typeof o === 'object' ? o : { v: o, l: o });
  const fieldHtml = f => {
    if (f.show && !f.show(v)) return '';
    const val = v[f.name]; const id = 'f_' + f.name;
    const lab = f.label ? `<label class="l" for="${id}">${esc(f.label)}${f.req ? ' <span class="req">*</span>' : ''}</label>` : '';
    let input = '';
    switch (f.type) {
      case 'html': return `<div class="field">${lab}${typeof f.html === 'function' ? f.html(v) : f.html}</div>`;
      case 'textarea': input = `<textarea id="${id}" name="${f.name}" placeholder="${esc(f.placeholder || '')}" ${f.rows ? `style="min-height:${f.rows * 20}px"` : ''} class="${f.mono ? 'mono' : ''}">${esc(val)}</textarea>`; break;
      case 'select': input = `<select id="${id}" name="${f.name}" data-rerender="1">${f.placeholder !== false ? `<option value="">${esc(f.placeholder || 'Select an option')}</option>` : ''}${optList(f).map(o => `<option value="${esc(o.v)}" ${String(o.v) === String(val) ? 'selected' : ''} ${o.disabled ? 'disabled' : ''}>${esc(o.l)}</option>`).join('')}</select>`; break;
      case 'checkbox': return `<label class="check"><input type="checkbox" name="${f.name}" ${val ? 'checked' : ''} data-rerender="1"> ${esc(f.label)}</label>${f.hint ? `<div class="hint small muted" style="margin:-2px 0 8px 24px">${f.hint}</div>` : ''}`;
      case 'switch': return `<div class="field row"><label class="switch"><input type="checkbox" name="${f.name}" ${val ? 'checked' : ''} data-rerender="1"><span></span></label><span>${esc(f.label)}</span></div>${f.hint ? `<div class="hint small muted" style="margin:-6px 0 10px 44px">${f.hint}</div>` : ''}`;
      case 'radio': input = optList(f).map(o => `<label class="check"><input type="radio" name="${f.name}" value="${esc(o.v)}" ${String(o.v) === String(val) ? 'checked' : ''} data-rerender="1"> <span><b>${esc(o.l)}</b>${o.d ? `<br><span class="small muted">${esc(o.d)}</span>` : ''}</span></label>`).join(''); break;
      case 'checks': input = `<div style="max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:6px;padding:4px 8px">${optList(f).map(o => `<label class="check"><input type="checkbox" name="${f.name}" value="${esc(o.v)}" ${(val || []).includes(o.v) ? 'checked' : ''}> <span>${esc(o.l)}${o.d ? `<br><span class="small muted">${esc(o.d)}</span>` : ''}</span></label>`).join('') || '<div class="muted small">Nothing to choose</div>'}</div>`; break;
      case 'file': input = `<input type="file" id="${id}" name="${f.name}" accept="${esc(f.accept || '')}"><div class="hint">${val ? 'Loaded: ' + esc(f.fileLabel ? f.fileLabel(v) : 'file') : ''}</div>`; break;
      case 'readonly': input = `<div style="padding:6px 0"><b>${esc(typeof f.value === 'function' ? f.value(v) : val)}</b></div>`; break;
      default: input = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(val)}" placeholder="${esc(f.placeholder || '')}" ${f.readonlyIf && f.readonlyIf(v) ? 'readonly' : ''}>`;
    }
    return `<div class="field ${errs[f.name] ? 'err' : ''}">${lab}${input}${f.hint ? `<div class="hint">${f.hint}</div>` : ''}${errs[f.name] ? `<div class="errmsg">${esc(errs[f.name])}</div>` : ''}</div>`;
  };
  const allFields = () => steps.flatMap(s => s.fields || []);
  const reviewHtml = () => `<div class="kvgrid" style="grid-template-columns:1fr">${allFields().filter(f => f.type !== 'html' && f.label && (!f.show || f.show(v)) && !f.noReview).map(f => {
    let val = v[f.name]; if (f.type === 'checkbox' || f.type === 'switch') val = val ? 'Yes' : 'No';
    if (Array.isArray(val)) val = val.join(', ');
    if (f.type === 'select' || f.type === 'radio') { const o = optList(f).find(o => String(o.v) === String(val)); if (o) val = o.l; }
    if (f.type === 'password') val = val ? '••••••••' : '';
    return `<div><span>${esc(f.label)}:</span> <b>${esc(val || '-')}</b></div>`; }).join('')}</div>`;
  const read = () => {
    $$('[name]', ov).forEach(el => {
      const n = el.name;
      if (el.type === 'checkbox' && el.value !== 'on') { v[n] = $$(`[name="${n}"]:checked`, ov).map(x => x.value); }
      else if (el.type === 'checkbox') v[n] = el.checked;
      else if (el.type === 'radio') { if (el.checked) v[n] = el.value; }
      else if (el.type === 'file') { /* handled on change */ }
      else v[n] = el.value;
    });
    if (steps[idx].read) steps[idx].read(ov, v);
  };
  const validate = () => {
    errs = {};
    (steps[idx].fields || []).forEach(f => {
      if (f.show && !f.show(v)) return;
      if (f.req && (v[f.name] === '' || v[f.name] == null || (Array.isArray(v[f.name]) && !v[f.name].length))) errs[f.name] = 'Enter a value';
      if (!errs[f.name] && f.validate) { const m = f.validate(v[f.name], v); if (m) errs[f.name] = m; }
    });
    return !Object.keys(errs).length;
  };
  const live = () => steps.map((st, i) => i).filter(i => !(steps[i].skip && steps[i].skip(v)));
  const nextIdx = () => live().find(i => i > idx);
  const prevIdx = () => live().filter(i => i < idx).pop();
  const draw = () => {
    const s = steps[idx]; const last = nextIdx() === undefined; const shown = live();
    const body = s.review ? `<p class="muted small">Check what you entered, then ${esc(cfg.submit || 'Create')}.</p>` + reviewHtml() : (s.html ? (typeof s.html === 'function' ? s.html(v) : s.html) : '') + (s.fields || []).map(fieldHtml).join('');
    ov.innerHTML = `<div class="dialog ${cfg.size || ''}">
      <header>${esc(cfg.title)}<button class="x" data-cb="${cb(close)}">✕</button></header>
      ${shown.length > 1 ? `<div class="steps">${shown.map((i, n) => `<span class="${i === idx ? 'on' : i < idx ? 'done' : ''}"><i>${n + 1}</i>${esc(steps[i].title)}</span>`).join('')}</div>` : ''}
      <div class="content">${cfg.intro && idx === 0 ? `<p class="muted small" style="margin-top:0">${cfg.intro}</p>` : ''}${body}<div class="errmsg" id="formErr" style="color:var(--err)"></div></div>
      <footer>
        ${prevIdx() !== undefined ? btn('Previous', () => { read(); idx = prevIdx(); draw(); }) : ''}
        ${last ? btn(esc(cfg.submit || 'Create'), submit, 'primary') : btn('Next Step', () => { read(); if (validate()) { idx = nextIdx(); draw(); } else draw(); }, 'primary')}
        ${btn('Cancel', close)}
      </footer></div>`;
    $$('[data-rerender]', ov).forEach(el => el.addEventListener('change', () => { read(); if (cfg.onChange) cfg.onChange(v, el.name); draw(); }));
    $$('input[type=file]', ov).forEach(el => el.addEventListener('change', () => {
      const file = el.files[0]; if (!file) return; const r = new FileReader();
      r.onload = () => { read(); v[el.name] = r.result; v[el.name + '__name'] = file.name; if (cfg.onChange) cfg.onChange(v, el.name); draw(); }; r.readAsText(file);
    }));
    if (cfg.live) $$('input[type=text],input:not([type])', ov).forEach(el => el.addEventListener('input', () => { read(); const upd = cfg.live(v, el.name) || {}; Object.entries(upd).forEach(([k, val]) => { v[k] = val; const t = $(`[name="${k}"]`, ov); if (t) t.value = val; }); }));
    if (s.after) s.after(ov, v, draw);
    const first = $('input:not([type=checkbox]):not([type=radio]):not([readonly]),textarea', ov); if (first && !s.noFocus) first.focus();
  };
  const submit = () => {
    read(); if (!validate()) { draw(); return; }
    const res = cfg.onSubmit ? cfg.onSubmit(v, close) : null;
    if (typeof res === 'string') { $('#formErr', ov).textContent = res; return; }
    if (res !== false) close();
  };
  draw();
  return { close, values: v, redraw: draw };
}
function confirmDlg(title, text, onYes, yesLabel = 'OK', danger = false) {
  form({ title, html: `<p>${text}</p>`, submit: yesLabel, onSubmit: () => { onYes(); } });
  if (danger) { const b = $$('.overlay .btn.primary').pop(); if (b) b.style.background = 'var(--err)'; }
}
function infoDlg(title, html, size = '') {
  const ov = document.createElement('div'); ov.className = 'overlay';
  ov.innerHTML = `<div class="dialog ${size}"><header>${esc(title)}<button class="x" data-cb="${cb(() => ov.remove())}">✕</button></header><div class="content">${html}</div><footer>${btn('Close', () => ov.remove())}</footer></div>`;
  document.body.appendChild(ov);
  return ov;
}
function copy(text) { navigator.clipboard?.writeText(text).then(() => toast('Copied'), () => toast('Copy not allowed here')); }
function later(ms, fn) { setTimeout(() => { fn(); save(); if (document.querySelectorAll('.overlay').length === 0) render(); }, ms); }
