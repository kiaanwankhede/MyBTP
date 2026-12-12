/* Fiori page patterns used by the real SAP screens, built on the UI5 Web Components:
   - context bar: the cockpit's breadcrumbs with a switcher next to each level (global account / directory / subaccount)
   - dynamic page header: sticky title, header content that scrolls away, collapse and pin buttons, sticky anchor bar
   - object page sections with an anchor bar that scrolls to them and follows the scroll position
   - pictogram counters, region flags, long dates, favorites star
   Loaded after core.js; render() in core calls fioriAfterRender() once the page HTML is in place. */
'use strict';

/* ---------- long date, as the cockpit shows it: "October 3, 2026, 8:10:23 PM GMT+05:30" ---------- */
function fmtLong(iso) {
  const d = new Date(iso); if (isNaN(d)) return esc(iso || '-');
  const off = -d.getTimezoneOffset(); const sign = off >= 0 ? '+' : '-'; const a = Math.abs(off);
  const tz = `GMT${sign}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
  return `${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })} ${tz}`;
}
const fmtDay = iso => { const d = new Date(iso); return isNaN(d) ? esc(iso || '-') : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };

/* ---------- small region flags (drawn, no images) ---------- */
const FLAG_OF = { us10: 'us', us20: 'us', us21: 'us', us30: 'us', eu10: 'eu', eu11: 'eu', eu20: 'eu', eu30: 'eu', jp10: 'jp', jp20: 'jp', ap10: 'au', ap20: 'au', ap21: 'sg', ap11: 'sg', in30: 'in', br10: 'br', ca10: 'ca', ch20: 'ch', cn40: 'cn', kr10: 'kr', ae01: 'ae' };
// flag and region name kept on one line
function rgnCell(code) { return `<span class="rgn">${flag(code)}${esc(region(code).label)}</span>`; }
function flag(code) {
  const f = FLAG_OF[code] || (code || '').slice(0, 2);
  const svg = {
    us: '<rect width="16" height="11" fill="#fff"/>' + [0, 2, 4, 6, 8, 10].map(y => `<rect y="${y * 11 / 13 * 1.0}" width="16" height="0.85" fill="#b22234"/>`).join('') + '<rect width="7" height="6" fill="#3c3b6e"/>' + [1.2, 3, 4.8].map(y => [1.2, 2.8, 4.4, 6].map(x => `<circle cx="${x - .2}" cy="${y}" r=".35" fill="#fff"/>`).join('')).join(''),
    eu: '<rect width="16" height="11" fill="#003399"/>' + Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<circle cx="${(8 + 3.3 * Math.cos(a)).toFixed(2)}" cy="${(5.5 + 3.3 * Math.sin(a)).toFixed(2)}" r=".45" fill="#fc0"/>`; }).join(''),
    jp: '<rect width="16" height="11" fill="#fff"/><circle cx="8" cy="5.5" r="3" fill="#bc002d"/>',
    au: '<rect width="16" height="11" fill="#012169"/><path d="M0 0l7 5M7 0L0 5" stroke="#fff" stroke-width="1.2"/><path d="M3.5 0v5M0 2.5h7" stroke="#fff" stroke-width="1.6"/><path d="M3.5 0v5M0 2.5h7" stroke="#c8102e" stroke-width=".8"/><circle cx="12" cy="3" r=".6" fill="#fff"/><circle cx="13.5" cy="6" r=".6" fill="#fff"/><circle cx="11" cy="8" r=".6" fill="#fff"/><circle cx="3.5" cy="8.3" r="1" fill="#fff"/>',
    sg: '<rect width="16" height="5.5" fill="#ef3340"/><rect y="5.5" width="16" height="5.5" fill="#fff"/><circle cx="3.6" cy="2.8" r="1.8" fill="#fff"/><circle cx="4.3" cy="2.8" r="1.6" fill="#ef3340"/>',
    in: '<rect width="16" height="3.67" fill="#f93"/><rect y="3.67" width="16" height="3.67" fill="#fff"/><rect y="7.33" width="16" height="3.67" fill="#128807"/><circle cx="8" cy="5.5" r="1.4" fill="none" stroke="#008" stroke-width=".4"/>',
    br: '<rect width="16" height="11" fill="#009c3b"/><path d="M8 1.2L14.6 5.5 8 9.8 1.4 5.5z" fill="#ffdf00"/><circle cx="8" cy="5.5" r="2.4" fill="#002776"/>',
    ca: '<rect width="16" height="11" fill="#fff"/><rect width="4" height="11" fill="#d52b1e"/><rect x="12" width="4" height="11" fill="#d52b1e"/><path d="M8 2.5l.8 1.6 1.2-.4-.5 2 1-.2-1.5 1.6.2.9H8.4V9h-.8V8H6.8l.2-.9L5.5 5.5l1 .2-.5-2 1.2.4z" fill="#d52b1e"/>',
    ch: '<rect width="16" height="11" fill="#d52b1e"/><rect x="7" y="2.5" width="2" height="6" fill="#fff"/><rect x="5" y="4.5" width="6" height="2" fill="#fff"/>',
  }[f];
  if (!svg) return '';
  return `<svg class="flag" viewBox="0 0 16 11" width="16" height="11" aria-hidden="true">${svg}</svg>`;
}

/* ---------- context bar: <globe> Global account ▾ / <dir> Directory ▾ / <subaccount> Subaccount ▾ ---------- */
function ctxBar(items) {
  return `<nav class="ctxbar" aria-label="Breadcrumbs">${items.filter(Boolean).map((it, i) => `${i ? '<span class="sep">/</span>' : ''}<span class="ci">${it.icon ? `<ui5-icon name="${it.icon}"></ui5-icon>` : ''}<a href="${it.href}">${esc(it.label)}</a>${it.switcher ? `<ui5-button class="sw" design="Transparent" icon="slim-arrow-down" tooltip="${esc(it.switchTip || 'Switch')}" data-cb="${cb(el => pickPopover(el, it.switcher()))}"></ui5-button>` : ''}</span>`).join('')}</nav>`;
}
/* a small popover with a search field and a list, used by the context bar switchers and value helps */
function pickPopover(opener, cfg) {
  $$('ui5-popover.pickpop').forEach(p => p.remove());
  const pop = document.createElement('ui5-popover'); pop.className = 'pickpop'; pop.setAttribute('placement', 'Bottom'); pop.setAttribute('horizontal-align', 'Start');
  if (cfg.title) pop.setAttribute('header-text', cfg.title);
  let q = '';
  const draw = () => {
    const list = cfg.items.filter(i => !q || (i.label + ' ' + (i.sub || '')).toLowerCase().includes(q.toLowerCase()));
    $('.pp-list', pop).innerHTML = list.length ? list.map((i, n) => `<ui5-li icon="${i.icon || ''}" description="${esc(i.sub || '')}" ${i.current ? 'selected' : ''} data-i="${cfg.items.indexOf(i)}" ${i.info ? `additional-text="${esc(i.info)}"` : ''}>${esc(i.label)}</ui5-li>`).join('') : '';
    $('.pp-list', pop).setAttribute('no-data-text', 'No matches');
  };
  pop.innerHTML = `${cfg.items.length > 5 || cfg.search ? `<div style="padding:.5rem .5rem 0"><ui5-input class="pp-q" placeholder="Search" show-clear-icon style="width:100%"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div>` : ''}
    <ui5-list class="pp-list" selection-mode="Single" style="min-width:18rem;max-height:22rem;overflow:auto"></ui5-list>${cfg.footer ? `<div slot="footer" class="dlg-foot">${cfg.footer.map(f => `<ui5-button design="Transparent" data-f="${esc(f.label)}">${esc(f.label)}</ui5-button>`).join('')}</div>` : ''}`;
  draw();
  $('.pp-q', pop)?.addEventListener('input', e => { q = e.target.value; draw(); });
  pop.addEventListener('selection-change', e => { const it = e.detail.selectedItems[0]; if (!it) return; const i = cfg.items[+it.dataset.i]; pop.open = false; if (i.href) go(i.href); else if (i.fn) i.fn(); });
  (cfg.footer || []).forEach(f => $(`ui5-button[data-f="${CSS.escape(f.label)}"]`, pop)?.addEventListener('click', () => { pop.open = false; f.fn(); }));
  pop.addEventListener('close', () => pop.remove());
  document.body.appendChild(pop); pop.opener = opener; pop.open = true;
  setTimeout(() => $('.pp-q', pop)?.focus(), 80);
}

/* ---------- object page bits ---------- */
// big pictogram counter: [icon] 19 / Entitlements
function picto(icon, n, label, href) {
  return `<div class="picto"><ui5-icon name="${icon}"></ui5-icon><div><div class="n">${n}</div>${href ? `<a href="${href}">${esc(label)}</a>` : `<span>${esc(label)}</span>`}</div></div>`;
}
// label / bold value pairs in columns, as on the cockpit overview pages
function facts(pairs, cols = 3) {
  return `<div class="facts c${cols}">${pairs.filter(Boolean).map(([k, v]) => `<div class="fact"><span class="k">${esc(k)}:</span> <span class="v">${v}</span></div>`).join('')}</div>`;
}
// a titled object page section; the anchor bar scrolls to it
function osec(id, title, html, opt = {}) {
  return `<section class="osec" id="sec-${esc(id)}" data-sec="${esc(id)}">${title ? `<div class="osec-h"><h2>${title}</h2>${opt.actions || ''}</div>` : ''}${opt.bare ? html : `<div class="osec-c">${html}</div>`}</section>`;
}
function anchors(list) {
  return `<ui5-tabcontainer class="tabs anchors" collapsed fixed>${list.map((t, i) => `<ui5-tab text="${esc(t.label)}" data-anchor="${esc(t.id)}" ${i === 0 ? 'selected' : ''}></ui5-tab>`).join('')}</ui5-tabcontainer>`;
}
// an empty state with an SAP illustration
function illus(name, title, sub = '', actions = '', design = 'Auto') {
  return `<ui5-illustrated-message name="${name}" design="${design}" title-text="${esc(title)}" subtitle-text="${esc(sub)}">${actions}</ui5-illustrated-message>`;
}
// card section with a title, a count and table settings, like the cockpit's tables
function tcard(title, html, opt = {}) {
  return `<div class="tcard">${title || opt.actions ? `<div class="tcard-h">${title ? `<h3>${title}</h3>` : ''}<span class="grow"></span>${opt.actions || ''}</div>` : ''}${opt.sub ? `<div class="tcard-sub">${opt.sub}</div>` : ''}${html}</div>`;
}

/* ---------- dynamic page header, done after each render ---------- */
let dhPinned = false; let dhCollapsed = false;
function fioriAfterRender(main, P, ctx) {
  const page = $('.page', main); if (!page) return;
  const ph = $(':scope > .pagehead', page);
  if (ph) {
    // favorites star at the end of the title actions
    const fav = P.favorite ? P.favorite(ctx) : null; // { on, toggle() }
    if (fav) {
      const acts = $('.acts', ph);
      acts.insertAdjacentHTML('beforeend', `<ui5-button class="favstar" design="Transparent" icon="${fav.on ? 'favorite' : 'unfavorite'}" tooltip="${fav.on ? 'Remove from Favorites' : 'Add to Favorites'}"></ui5-button>`);
      $('.favstar', acts).addEventListener('click', () => fav.toggle());
    }
    // title band: context bar / breadcrumbs + title
    const title = document.createElement('div'); title.className = 'dh-title';
    const before = []; let n = ph.previousElementSibling; while (n) { before.unshift(n); n = n.previousElementSibling; }
    page.insertBefore(title, before[0] || ph);
    const notes = [];
    before.forEach(el => { if (el.matches('.ctxbar,ui5-breadcrumbs.crumbs')) title.appendChild(el); else notes.push(el); });
    title.appendChild(ph);
    // header content that scrolls away under the title, with collapse and pin buttons
    let last = title;
    const content = document.createElement('div'); content.className = 'dh-content';
    // header content: the .subline / .hdr blocks right after the title (learning notes in between are moved below the header)
    let tabsEl = null;
    for (let x = title.nextElementSibling; x;) {
      const nx = x.nextElementSibling;
      if (x.matches('.subline,.hdr') && !tabsEl) content.appendChild(x);
      else if (x.matches('ui5-tabcontainer.tabs') && !tabsEl) tabsEl = x;
      else if (x.matches('.learn')) notes.push(x);
      else break;
      x = nx;
    }
    if (content.children.length) {
      title.after(content); last = content;
      content.insertAdjacentHTML('beforeend', `<div class="dh-ctl"><ui5-button class="dh-col" icon="${dhCollapsed ? 'slim-arrow-down' : 'slim-arrow-up'}" design="Transparent" tooltip="${dhCollapsed ? 'Expand Header' : 'Collapse Header'}"></ui5-button><ui5-button class="dh-pin" icon="${dhPinned ? 'pushpin-on' : 'pushpin-off'}" design="Transparent" tooltip="${dhPinned ? 'Unpin Header' : 'Pin Header'}"></ui5-button></div>`);
      if (dhCollapsed) content.classList.add('collapsed'); if (dhPinned) content.classList.add('pinned');
      $('.dh-col', content).addEventListener('click', () => { dhCollapsed = !dhCollapsed; content.classList.toggle('collapsed', dhCollapsed); const b = $('.dh-col', content); b.icon = dhCollapsed ? 'slim-arrow-down' : 'slim-arrow-up'; b.tooltip = dhCollapsed ? 'Expand Header' : 'Collapse Header'; stickyTops(page); });
      $('.dh-pin', content).addEventListener('click', () => { dhPinned = !dhPinned; content.classList.toggle('pinned', dhPinned); const b = $('.dh-pin', content); b.icon = dhPinned ? 'pushpin-on' : 'pushpin-off'; b.tooltip = dhPinned ? 'Unpin Header' : 'Pin Header'; stickyTops(page); });
    }
    if (tabsEl) { last.after(tabsEl); tabsEl.classList.add('dh-tabs'); last = tabsEl; }
    last.classList.add('dh-last');
    notes.slice().reverse().forEach(el => last.after(el));
    requestAnimationFrame(() => stickyTops(page));
  }
  // anchor bar: scroll to a section, and follow the scroll position
  const anc = $('ui5-tabcontainer.anchors', page);
  if (anc) {
    const m = $('#main');
    const stickBottom = () => { const t = $('.dh-title', page); const tb = $('.dh-tabs', page); const c = $('.dh-content.pinned', page); return Math.max(t ? t.getBoundingClientRect().bottom : 0, tb ? tb.getBoundingClientRect().bottom : 0, c ? c.getBoundingClientRect().bottom : 0); };
    anc.addEventListener('tab-select', e => {
      const id = e.detail.tab.dataset.anchor; const sec = $(`#sec-${CSS.escape(id)}`, page); if (!sec) return;
      e.stopPropagation(); spyLock = Date.now();
      const first = $$('.osec', page)[0];
      m.scrollTo({ top: sec === first ? 0 : m.scrollTop + sec.getBoundingClientRect().top - stickBottom() - 8, behavior: 'smooth' });
    });
    let spyLock = 0;
    m.onscroll = () => {
      if (Date.now() - spyLock < 700) return;
      const b = stickBottom() + 24; let cur = null;
      $$('.osec', page).forEach(s => { if (s.getBoundingClientRect().top <= b) cur = s.dataset.sec; });
      if (!cur) cur = ($$('.osec', page)[0] || {}).dataset?.sec;
      if (m.scrollTop + m.clientHeight >= m.scrollHeight - 4) cur = ($$('.osec', page).pop() || {}).dataset?.sec || cur;
      $$('ui5-tab', anc).forEach(t => { const on = t.dataset.anchor === cur; if (t.selected !== on) t.selected = on; });
    };
  } else { const m = $('#main'); if (m) m.onscroll = null; }
}
function stickyTops(page) {
  const t = $('.dh-title', page); if (!t) return;
  const h = t.offsetHeight; const c = $('.dh-content', page); const tb = $('.dh-tabs', page);
  if (c) c.style.top = c.classList.contains('pinned') ? h + 'px' : '';
  if (tb) tb.style.top = (h + (c && c.classList.contains('pinned') ? c.offsetHeight : 0)) + 'px';
}
