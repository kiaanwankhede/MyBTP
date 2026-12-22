/* Practice guide with pictures: one MyBTP picture per step (PR_SHOTS, made by tools/capture-steps.js), shown on the
   tutorial page and in the side panel. The learner can star a step as important and highlight text in it; both are kept
   in the practice progress (PR.P.hl, synced with mybtp.json). #/practice/highlights collects everything highlighted,
   as the start for topic notes in MyNotes. */
'use strict';
(function () {
  if (!window.PR) return;
  const SH = () => window.PR_SHOTS || {};
  // pictures are taken on the screen path of a tutorial: its only path, or SAP AI Launchpad (lp) / the UI (ui) of one with
  // several paths. A code path (Python, Bruno, curl...) has other steps at the same numbers, so it shows none.
  const picPath = slug => { const it = PR.items[slug]; if (!it || !it.paths) return true; const r = PR.P.items[slug] || {};
    const pth = it.paths[r.path] ? r.path : Object.keys(it.paths)[0]; return pth === 'lp' || pth === 'ui'; };
  PR.shot = (slug, i) => (picPath(slug) && (SH()[slug] || [])[i]) || null;
  const HL = slug => { PR.P.hl = PR.P.hl || {}; return PR.P.hl[slug] || (PR.P.hl[slug] = { star: {}, marks: [] }); };
  PR.isStar = (slug, i) => !!(((PR.P.hl || {})[slug] || {}).star || {})[i];
  PR.toggleStar = (slug, i) => { const x = HL(slug); x.star[i] = !x.star[i]; PR.saveP(); refresh(); };
  const refresh = () => { if (/^#\/practice/.test(location.hash)) render(); if (PR.forceDraw) PR.forceDraw(); };
  const hasHl = slug => { const h = (PR.P.hl || {})[slug]; return !!h && (Object.values(h.star || {}).some(Boolean) || (h.marks || []).length > 0); };
  const plain = html => { const d = document.createElement('div'); d.innerHTML = html || ''; return d.textContent.replace(/\s+/g, ' ').trim(); };

  // big picture in a dialog
  PR.zoom = (src, title) => infoDlg(title || 'Picture', `<img src="${esc(src)}" alt="${esc(title || '')}" style="width:100%;border:1px solid #d9d9d9;border-radius:.375rem">`, 'wide');

  // wrap the highlighted phrases of one step in <mark> (text nodes only, so links and code stay intact)
  function applyMarks(el, list) {
    list.forEach(q => {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
      while ((n = walk.nextNode())) { const k = n.nodeValue.indexOf(q); if (k < 0 || n.parentNode.closest('mark')) continue;
        const r = document.createRange(); r.setStart(n, k); r.setEnd(n, k + q.length); const mk = document.createElement('mark'); mk.className = 'prg-mark'; mk.title = 'Highlighted. Click to remove.'; mk.dataset.q = q; r.surroundContents(mk); break; }
    });
  }

  // the "Guide with pictures" card of a tutorial page
  PR.guideHtml = (it, steps) => {
    const shots = SH()[it.id]; const onPath = picPath(it.id); const h = (PR.P.hl || {})[it.id] || { star: {}, marks: [] };
    const step = (s, i) => { const src = PR.shot(it.id, i); const on = !!(h.star || {})[i];
      return `<li class="prg-step ${on ? 'star' : ''}" data-i="${i}"><div class="prg-h"><span class="prg-n">${i + 1}</span><b>${esc(s.t)}</b><span class="grow"></span>
          <ui5-button design="Transparent" icon="${on ? 'favorite' : 'unfavorite'}" tooltip="${on ? 'Important: click to unmark' : 'Mark this step as important'}" class="prg-star" data-cb="${cb(() => PR.toggleStar(it.id, i))}"></ui5-button></div>
        <div class="prg-d" data-hl="${esc(it.id)}" data-i="${i}">${s.d || ''}${s.note ? `<div class="pr-note">${s.note}</div>` : ''}</div>
        ${src ? `<img class="prg-img" loading="lazy" src="${esc(src)}" alt="Step ${i + 1}: ${esc(s.t)}" data-cb="${cb(() => PR.zoom(src, `Step ${i + 1}: ${s.t}`))}">` : ''}</li>`; };
    return `<div class="card prg" id="prGuide"><div class="prg-top"><h3 style="margin:0">Guide with pictures</h3><span class="grow"></span>
        <ui5-button design="Transparent" icon="favorite-list" data-cb="${cb(() => go('#/practice/highlights'))}">My Highlights</ui5-button></div>
      <p class="small muted">${shots && onPath ? 'The pictures are MyBTP screens with the names of this exercise. Click a picture to enlarge it.' : shots ? 'The pictures show the SAP AI Launchpad way of this tutorial; switch to that path to see them.' : 'Pictures for this tutorial are not taken yet.'} Select text in a step and choose <b>Highlight</b> to keep it; the star marks a whole step as important. Your highlights are saved with your practice progress.</p>
      <ol class="prg-list">${steps.map(step).join('')}</ol></div>`;
  };
  // marks in every highlightable step text inside a root (tutorial page or side panel); a click on a mark removes it
  PR.marksIn = root => { root.querySelectorAll('[data-hl][data-i]').forEach(el => { const h = (PR.P.hl || {})[el.dataset.hl]; if (h) applyMarks(el, (h.marks || []).filter(m => m.i === +el.dataset.i).map(m => m.q)); }); };
  PR.guideAfter = () => { const g = document.getElementById('prGuide'); if (g) PR.marksIn(g); };
  document.addEventListener('click', e => { const mk = e.target.closest && e.target.closest('[data-hl] mark.prg-mark'); if (!mk) return; e.preventDefault(); e.stopPropagation(); const box = mk.closest('[data-hl]');
    const x = HL(box.dataset.hl); const i = +box.dataset.i; x.marks = x.marks.filter(m => !(m.i === i && m.q === mk.dataset.q)); PR.saveP(); toast('Highlight removed'); refresh(); }, true);

  // "Highlight" button next to a text selection in a step (mouse and touch: it follows selectionchange)
  let fab = null; let pend = null; let tmr = 0;
  const hideFab = () => { if (fab) { fab.remove(); fab = null; } pend = null; };
  const showFab = () => {
    const sel = window.getSelection(); const q = sel && String(sel).replace(/\s+/g, ' ').trim();
    if (!q || q.length < 2 || !sel.rangeCount) { if (fab && !fab.matches(':hover')) hideFab(); return; }
    const r = sel.getRangeAt(0); const n = r.commonAncestorContainer; const box = (n.nodeType === 1 ? n : n.parentNode).closest('[data-hl][data-i]'); if (!box) return hideFab();
    const raw = String(sel).trim(); pend = { slug: box.dataset.hl, i: +box.dataset.i, q: box.textContent.includes(raw) ? raw : q };
    const rc = r.getBoundingClientRect();
    if (!fab) { fab = document.createElement('ui5-button'); fab.className = 'prg-fab'; fab.id = 'prgHl'; fab.setAttribute('design', 'Emphasized'); fab.setAttribute('icon', 'edit'); fab.textContent = 'Highlight';
      fab.addEventListener('mousedown', e => e.preventDefault()); fab.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
      const add = () => { if (!pend) return; const x = HL(pend.slug); if (!x.marks.some(z => z.i === pend.i && z.q === pend.q)) x.marks.push({ i: pend.i, q: pend.q, at: Date.now() }); PR.saveP(); if (window.PR) PR.emit('pr-hl', { slug: pend.slug, i: pend.i }); const s2 = window.getSelection(); if (s2) s2.removeAllRanges(); hideFab(); toast('Highlighted. See My Highlights.'); refresh(); };
      fab.addEventListener('click', add); fab.addEventListener('touchend', e => { e.preventDefault(); add(); });
      document.body.appendChild(fab); }
    fab.style.top = `${Math.min(window.innerHeight - 40, Math.max(4, rc.top - 42))}px`; fab.style.left = `${Math.min(window.innerWidth - 130, Math.max(4, rc.left))}px`;
  };
  document.addEventListener('selectionchange', () => { clearTimeout(tmr); tmr = setTimeout(showFab, 250); });
  document.addEventListener('mouseup', () => setTimeout(showFab, 0));
  window.addEventListener('hashchange', hideFab);

  // #/practice/highlights: everything starred or highlighted, per tutorial, with the pictures
  PR.highlightsPage = () => {
    const slugs = Object.keys(PR.P.hl || {}).filter(s => hasHl(s) && PR.items[s]);
    const block = slug => { const it = PR.items[slug]; const h = PR.P.hl[slug]; const steps = PR.stepsOf(it, PR.P.items[slug]);
      const idx = steps.map((s, i) => i).filter(i => h.star[i] || h.marks.some(m => m.i === i));
      return `<div class="card prg-hl"><div class="prg-top"><h3 style="margin:0"><a href="#/practice/item/${esc(slug)}">${esc(it.title)}</a></h3><span class="grow"></span><span class="small muted">${esc(PR.AREA(it.area).t)}</span></div>
        ${idx.map(i => { const s = steps[i]; const src = h.star[i] ? PR.shot(slug, i) : null; const ms = h.marks.filter(m => m.i === i);
          return `<div class="prg-hs"><div><b>${i + 1}. ${esc(s.t)}</b>${h.star[i] ? ' <ui5-tag design="Set2" color-scheme="8" hide-state-icon>Important</ui5-tag>' : ''}</div>
            ${h.star[i] ? `<div class="small">${plain(s.d) ? esc(plain(s.d)) : ''}</div>` : ''}${ms.map(m => `<div class="prg-q"><mark class="prg-mark">${esc(m.q)}</mark></div>`).join('')}
            ${src ? `<img class="prg-img sm" loading="lazy" src="${esc(src)}" alt="" data-cb="${cb(() => PR.zoom(src, `${it.title}, step ${i + 1}`))}">` : ''}</div>`; }).join('')}</div>`; };
    return `${crumbs([{ label: 'Practice', href: '#/practice' }, { label: 'My Highlights' }])}${head('My Highlights', '', 'Steps you starred and text you highlighted in the tutorials. Starred steps keep their picture. This is the material for your topic notes.')}
      ${slugs.length ? slugs.map(block).join('') : illus('NoData', 'No highlights yet', 'Open a tutorial, then star a step or select text in the "Guide with pictures" and choose Highlight.', `<ui5-button data-cb="${cb(() => go('#/practice/item/ai-core-launchpad-provisioning'))}">Open the Boosters Tutorial</ui5-button>`)}`;
  };
})();
