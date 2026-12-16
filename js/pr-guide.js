/* Practice guide with pictures: one MyBTP picture per step (PR_SHOTS, made by tools/capture-steps.js), shown on the
   tutorial page and in the side panel. The learner can star a step as important and highlight text in it; both are kept
   in the practice progress (PR.P.hl, synced with mybtp.json). #/practice/highlights collects everything highlighted,
   as the start for topic notes in MyNotes. */
'use strict';
(function () {
  if (!window.PR) return;
  const SH = () => window.PR_SHOTS || {};
  PR.shot = (slug, i) => (SH()[slug] || [])[i] || null;
  const HL = slug => { PR.P.hl = PR.P.hl || {}; return PR.P.hl[slug] || (PR.P.hl[slug] = { star: {}, marks: [] }); };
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
    const shots = SH()[it.id]; const h = (PR.P.hl || {})[it.id] || { star: {}, marks: [] };
    const step = (s, i) => { const src = PR.shot(it.id, i); const on = !!(h.star || {})[i];
      return `<li class="prg-step ${on ? 'star' : ''}" data-i="${i}"><div class="prg-h"><span class="prg-n">${i + 1}</span><b>${esc(s.t)}</b><span class="grow"></span>
          <ui5-button design="Transparent" icon="${on ? 'favorite' : 'unfavorite'}" tooltip="${on ? 'Important: click to unmark' : 'Mark this step as important'}" class="prg-star" data-cb="${cb(() => { const x = HL(it.id); x.star[i] = !x.star[i]; PR.saveP(); render(); })}"></ui5-button></div>
        <div class="prg-d" data-i="${i}">${s.d || ''}${s.note ? `<div class="pr-note">${s.note}</div>` : ''}</div>
        ${src ? `<img class="prg-img" loading="lazy" src="${esc(src)}" alt="Step ${i + 1}: ${esc(s.t)}" data-cb="${cb(() => PR.zoom(src, `Step ${i + 1}: ${s.t}`))}">` : ''}</li>`; };
    return `<div class="card prg" id="prGuide"><div class="prg-top"><h3 style="margin:0">Guide with pictures</h3><span class="grow"></span>
        <ui5-button design="Transparent" icon="favorite-list" data-cb="${cb(() => go('#/practice/highlights'))}">My Highlights</ui5-button></div>
      <p class="small muted">${shots ? 'The pictures are MyBTP screens with the names of this exercise. Click a picture to enlarge it.' : 'Pictures for this tutorial are not taken yet.'} Select text in a step and choose <b>Highlight</b> to keep it; the star marks a whole step as important. Your highlights are saved with your practice progress.</p>
      <ol class="prg-list">${steps.map(step).join('')}</ol></div>`;
  };
  PR.guideAfter = it => {
    const g = document.getElementById('prGuide'); if (!g) return; const h = (PR.P.hl || {})[it.id] || { marks: [] };
    g.querySelectorAll('.prg-d').forEach(el => applyMarks(el, (h.marks || []).filter(m => m.i === +el.dataset.i).map(m => m.q)));
    g.addEventListener('click', e => { const mk = e.target.closest('mark.prg-mark'); if (!mk) return; e.preventDefault(); const i = +mk.closest('.prg-d').dataset.i;
      const x = HL(it.id); x.marks = x.marks.filter(m => !(m.i === i && m.q === mk.dataset.q)); PR.saveP(); render(); });
  };

  // floating "Highlight" button for a text selection inside a step of the guide
  let fab = null;
  const hideFab = () => { if (fab) { fab.remove(); fab = null; } };
  document.addEventListener('mouseup', () => setTimeout(() => {
    const sel = window.getSelection(); const q = sel && String(sel).replace(/\s+/g, ' ').trim();
    if (!q || q.length < 3 || !sel.rangeCount) return hideFab();
    const r = sel.getRangeAt(0); const box = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentNode;
    const d = box.closest && box.closest('#prGuide .prg-d'); if (!d) return hideFab();
    const m = /^\/?#\/practice\/item\/([^/?]+)/.exec(location.hash); if (!m) return;
    const rc = r.getBoundingClientRect(); hideFab();
    fab = document.createElement('ui5-button'); fab.className = 'prg-fab'; fab.setAttribute('design', 'Emphasized'); fab.setAttribute('icon', 'edit'); fab.id = 'prgHl'; fab.textContent = 'Highlight';
    fab.style.top = `${rc.top + window.scrollY - 38}px`; fab.style.left = `${rc.left + window.scrollX}px`;
    fab.addEventListener('mousedown', e => e.preventDefault());
    fab.addEventListener('click', () => { const raw = String(sel).trim(); const txt = d.textContent.includes(raw) ? raw : q; const x = HL(m[1]); const i = +d.dataset.i;
      if (!x.marks.some(z => z.i === i && z.q === txt)) x.marks.push({ i, q: txt, at: Date.now() }); PR.saveP(); hideFab(); sel.removeAllRanges(); render(); if (window.PR) PR.emit('pr-hl', { slug: m[1], i }); });
    document.body.appendChild(fab);
  }, 0));
  document.addEventListener('mousedown', e => { if (fab && !fab.contains(e.target)) hideFab(); });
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
