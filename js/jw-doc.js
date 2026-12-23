/* Joule Studio: the editor for documents and files of a solution.
   MDE.mount shows a Markdown file as a page. A click on a paragraph, heading, list or table opens only this part, the
   toolbar changes or adds parts, and sections can be closed. The second view shows the text of the file.
   MDE.code is the editor for all other files: line numbers and coloured text for YAML, JSON, Python, CDS and JavaScript. */
'use strict';
window.MDE = (function () {
  const ST = {}; const state = k => (ST[k] = ST[k] || { mode: 'list', closed: {}, hist: [], at: -1, top: 0, cur: -1 });
  const HEAD = /^(#{1,6})\s+(.*)$/; const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/; const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/; const FENCE = /^\s*```/;

  /* ---------- a document as a list of parts. n: line breaks behind the part ---------- */
  const kindOf = l => (FENCE.test(l) ? 'code' : HEAD.test(l) ? 'head' : RULE.test(l) ? 'rule' : /^\s*\|/.test(l) ? 'table' : ITEM.test(l) ? 'list' : /^\s*>/.test(l) ? 'quote' : 'text');
  const parse = src => {
    const L = String(src).split('\n'); const l = []; let i = 0; while (i < L.length && !L[i].trim()) i++; const lead = Math.min(i, L.length - 1);
    // properties at the top of a skill file: name and description between two lines
    if (/^---\s*$/.test(L[i] || '')) { let j = i + 1; while (j < L.length && /^\s*[\w-]+:|^\s+\S/.test(L[j])) j++; if (j > i + 1 && /^---\s*$/.test(L[j] || '')) { const s = L.slice(i, j + 1).join('\n'); const from = ++j; while (j < L.length && !L[j].trim()) j++; l.push({ k: 'front', s, n: j - from + (j < L.length ? 1 : 0) }); i = j; } }
    while (i < L.length) {
      const k = kindOf(L[i]); let j = i + 1;
      if (k === 'code') { while (j < L.length && !FENCE.test(L[j])) j++; j = Math.min(L.length, j + 1); } else if (k === 'list') while (j < L.length && L[j].trim() && (kindOf(L[j]) === 'list' || /^\s{2,}\S/.test(L[j]))) j++;
      else if (k !== 'head' && k !== 'rule') while (j < L.length && L[j].trim() && kindOf(L[j]) === k) j++;
      const s = L.slice(i, j).join('\n'); const from = j; while (j < L.length && !L[j].trim()) j++; l.push({ k, s, n: j - from + (j < L.length ? 1 : 0) }); i = j;
    } return { lead, l };
  };
  const join = d => '\n'.repeat(d.lead) + d.l.map(b => b.s + '\n'.repeat(b.n)).join('');
  const plain = s => s.split('\n').filter(l => !FENCE.test(l)).map(l => l.replace(HEAD, '$2').replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, '').replace(/^\s*>\s?/, '')).join('\n');
  const cells = r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|')); const isSep = r => /^\s*\|?[\s:|-]+\|?\s*$/.test(r) && /-/.test(r);
  const rowsOf = s => { const l = s.split('\n').filter((r, i) => !(i === 1 && isSep(r))).map(cells); const w = Math.max(...l.map(r => r.length)); return l.map(r => r.concat(Array(w - r.length).fill(''))); };
  const tableText = rows => { const line = r => `| ${r.map(c => String(c).replace(/\s*\n\s*/g, ' ').trim().replace(/\|/g, '\\|')).join(' | ')} |`; return [line(rows[0]), `|${rows[0].map(() => '---').join('|')}|`, ...rows.slice(1).map(line)].join('\n'); };

  /* ---------- drawing ---------- */
  const inline = t => {
    const keep = []; const s = String(t).replace(/`([^`]+)`/g, (a, c) => { keep.push(`<code>${esc(c)}</code>`); return `\u0001${keep.length - 1}\u0001`; });
    return esc(s).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="#" data-href="$2">$1</a>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^\w*])\*([^*\s][^*]*)\*(?![\w*])/g, '$1<i>$2</i>').replace(/\u0001(\d+)\u0001/g, (a, n) => keep[+n]);
  };
  const listHtml = s => {
    const l = []; s.split('\n').forEach(r => { const m = ITEM.exec(r); if (m) l.push({ d: m[1].replace(/\t/g, '  ').length, ol: /\d/.test(m[2]), t: m[3] }); else if (l.length) l[l.length - 1].t += ` ${r.trim()}`; }); let i = 0; let out = '';
    const make = d => { const ol = l[i].ol; const li = []; while (i < l.length && l[i].d >= d) { if (l[i].d > d && li.length) { li[li.length - 1] += make(l[i].d); continue; } const c = /^\[([ xX])\]\s+(.*)$/.exec(l[i].t); li.push(c ? `<label><input type="checkbox" data-ck="${i}" ${c[1] === ' ' ? '' : 'checked'}><span>${inline(c[2])}</span></label>` : inline(l[i].t)); i++; } return `<${ol ? 'ol' : 'ul'}>${li.map(x => `<li${/^<label>/.test(x) ? ' class="ck"' : ''}>${x}</li>`).join('')}</${ol ? 'ol' : 'ul'}>`; };
    while (i < l.length) out += make(l[i].d); return out;
  };
  const draw = b => {
    if (b.k === 'head') { const [, h, t] = HEAD.exec(b.s); const n = Math.min(4, h.length); return `<h${n}>${inline(t)}</h${n}>`; } if (b.k === 'rule') return '<hr>'; if (b.k === 'list') return listHtml(b.s); if (b.k === 'quote') return `<blockquote>${b.s.split('\n').map(l => inline(l.replace(/^\s*>\s?/, ''))).join(' ')}</blockquote>`;
    if (b.k === 'front') return `<dl class="mde-fm">${b.s.split('\n').slice(1, -1).map(r => { const m = /^\s*([\w-]+):\s*(.*)$/.exec(r); return m ? `<dt>${esc(m[1])}</dt><dd>${esc(m[2].replace(/^(['"])(.*)\1$/, '$2'))}</dd>` : `<dt></dt><dd>${esc(r.trim())}</dd>`; }).join('')}</dl>`;
    if (b.k === 'code') return `<pre>${esc(b.s.split('\n').filter((l, i, a) => i > 0 && !(i === a.length - 1 && FENCE.test(l))).join('\n'))}</pre>`;
    if (b.k === 'table') { const [head, ...rows] = rowsOf(b.s); return `<div class="mde-tw"><table><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
    return `<p>${b.s.split('\n').map(l => inline(l.replace(/\s{2,}$|\\$/, '')) + (/(?:\s{2,}|\\)$/.test(l) ? '<br>' : '')).join(' ')}</p>`;
  };
  const NAME = { head: 'Heading', text: 'Paragraph', list: 'List', table: 'Table', code: 'Code', quote: 'Quote', rule: 'Line', front: 'Properties' };
  const page = E => {
    let out = ''; let open = false; const part = (b, i) => `<div class="mde-b ${b.k}${E.st.cur === i ? ' cur' : ''}" data-i="${i}" ${E.o.readonly ? '' : `tabindex="0" aria-label="${NAME[b.k]}: press Enter to edit"`}>${draw(b)}</div>`;
    E.doc.l.forEach((b, i) => { const m = b.k === 'head' && HEAD.exec(b.s); const lv = m ? m[1].length : 0; if (lv && lv <= 2 && open) { out += '</div>'; open = false; } if (lv !== 2) { out += part(b, i); return; } const shut = !!E.st.closed[m[2]]; out += `<div class="mde-h2"><button type="button" class="mde-cv" data-sec="${esc(m[2])}" aria-expanded="${!shut}" aria-label="${shut ? 'Open' : 'Close'} the section"><ui5-icon name="${shut ? 'slim-arrow-right' : 'slim-arrow-down'}"></ui5-icon></button>${part(b, i)}</div><div class="mde-sec" ${shut ? 'hidden' : ''}>`; open = true; });
    return `${out}${open ? '</div>' : ''}${E.doc.l.length ? '' : '<p class="muted">This document is empty.</p>'}`;
  };

  /* ---------- coloured text ---------- */
  const span = (c, t) => `<span class="${c}">${t}</span>`; const WORDS = { py: /^(?:import|from|def|class|return|if|else|elif|for|while|in|not|and|or|None|True|False|async|await|with|as|try|except|raise|yield|lambda|pass)$/, js: /^(?:const|let|var|function|return|if|else|for|while|new|class|import|from|export|default|async|await|true|false|null|undefined|of|in|try|catch|throw)$/, cds: /^(?:using|from|namespace|entity|service|projection|on|as|key|action|function|returns|type|aspect|extend|with|annotate|many|one|to|of|Association|Composition|null|true|false)$/ };
  const words = (t, lang) => esc(t).replace(/(&quot;(?:(?!&quot;).)*&quot;|&#39;(?:(?!&#39;).)*&#39;)|(#.*$|\/\/.*$)|\b([A-Za-z_]\w*)\b|(?<![\w&#])(\d+(?:\.\d+)?)\b/g, (a, s, c, w, n) => { if (s) return span('s', s); if (c) return /^#/.test(c) !== (lang === 'py') ? a : span('c', c); if (w) return WORDS[lang].test(w) ? span('b', w) : a; return span('n', n); });
  const value = t => { const v = t.trim(); if (!v) return esc(t); const c = /^["']/.test(v) ? 's' : /^-?\d+(?:\.\d+)?$/.test(v) ? 'n' : /^(?:true|false|null|\[\]|\{\})$/.test(v) ? 'b' : ''; return c ? span(c, esc(t)) : esc(t); };
  const LINE = {
    json: l => esc(l).replace(/(&quot;(?:[^&\\]|\\.|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g, (a, s, colon, kw, n) => (s ? span(colon ? 'k' : 's', s) + (colon || '') : kw ? span('b', kw) : span('n', n))),
    yaml: l => { if (/^\s*#/.test(l)) return span('c', esc(l)); const m = /^(\s*(?:- )?)([\w."'/-]+)(:)(\s.*|)$/.exec(l); return m ? esc(m[1]) + span('k', esc(m[2])) + m[3] + value(m[4]) : esc(l); },
    md: l => (HEAD.test(l) ? span('k', esc(l)) : esc(l).replace(/\[[^\]]+\]\([^)\s]+\)/g, x => span('l', x)).replace(/`[^`]+`/g, x => span('s', x)).replace(/\*\*[^*]+\*\*/g, x => span('b', x)).replace(/^(\s*(?:[-*+]|\d+[.)])\s)/, x => span('n', x)).replace(/^(\|.*\|)$/, x => x.replace(/\|/g, span('n', '|')))),
    py: l => words(l, 'py'), js: l => words(l, 'js'), cds: l => words(l, 'cds'), txt: l => esc(l),
  };
  const langOf = f => (/\.json$/i.test(f) ? 'json' : /\.ya?ml$/i.test(f) ? 'yaml' : /\.md$/i.test(f) ? 'md' : /\.py$/i.test(f) ? 'py' : /\.(?:jsx?|ts|mjs)$/i.test(f) ? 'js' : /\.cds$/i.test(f) ? 'cds' : 'txt');
  const colour = (t, lang) => String(t).split('\n').map((l, i) => `<div class="ln" data-n="${i + 1}">${(LINE[lang] || LINE.txt)(l) || '&#8203;'}</div>`).join('');
  // o: { text, lang, label, readonly, change(text) }. The change is reported a moment after the last key
  const code = (host, o) => {
    host.innerHTML = `<div class="oe-code mde-code"><pre class="hl" aria-hidden="true">${colour(o.text, o.lang)}</pre><textarea spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${esc(o.label || 'File')}" ${o.id ? `id="${o.id}"` : ''} ${o.readonly ? 'readonly' : ''}></textarea></div>`; const pre = $('pre', host); const ta = $('textarea', host); ta.value = o.text; let t = 0; let last = o.text;
    const tell = () => { clearTimeout(t); if (ta.value === last) return; last = ta.value; o.change(last); }; ta.addEventListener('input', () => { pre.innerHTML = colour(ta.value, o.lang); clearTimeout(t); t = setTimeout(tell, 350); }); ta.addEventListener('blur', tell);
    ta.addEventListener('keydown', e => { if (e.key !== 'Tab' || o.readonly || e.shiftKey) return; e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); }); return ta;
  };

  /* ---------- the page and its toolbar ---------- */
  const tool = (a, tip, inner, on) => `<button type="button" class="mde-t${on ? ' on' : ''}" data-a="${a}" title="${tip}" aria-label="${tip}">${inner}</button>`; const ic = n => `<ui5-icon name="${n}"></ui5-icon>`;
  const bar = E => `<span class="mde-seg">${tool('list', 'Document', ic('list'), E.st.mode === 'list')}${tool('code', 'Text', ic('source-code'), E.st.mode === 'code')}</span>${tool('undo', 'Undo', ic('undo'))}${tool('redo', 'Redo', ic('redo'))}<span class="mde-gap"></span>${tool('head', 'Heading', 'H1')}${tool('text', 'Text', 'T<small>t</small>')}${tool('bullets', 'List', ic('text-align-justified'))}${tool('fence', 'Code', ic('source-code'))}${tool('table', 'Table', ic('grid'))}${tool('link', 'Link', ic('chain-link'))}`;
  const mark = E => { const off = (a, x) => { const b = $(`.mde-t[data-a="${a}"]`, E.root); if (b) b.disabled = x; }; const ro = !!E.o.readonly; off('undo', ro || E.st.at < 1); off('redo', ro || E.st.at >= E.st.hist.length - 1); ['head', 'text', 'bullets', 'fence', 'table', 'link'].forEach(a => off(a, ro || E.st.mode !== 'list')); $$('.mde-seg .mde-t', E.root).forEach(b => b.classList.toggle('on', b.dataset.a === E.st.mode)); };
  const show = E => {
    const box = $('.mde-doc', E.root); E.ed = null; box.classList.toggle('raw', E.st.mode === 'code');
    if (E.st.mode === 'code') code(box, { text: E.text, lang: 'md', label: 'Text of the document', readonly: E.o.readonly, change: t => take(E, t, 'typed') }); else box.innerHTML = `<div class="mde-pg">${page(E)}</div>`; mark(E);
  };
  // the document has a new text. how: 'typed' = the text view shows it already, 'hist' = undo or redo
  const take = (E, t, how) => {
    if (t === E.text) { if (how !== 'typed') show(E); return; } E.text = t; E.doc = parse(t); const st = E.st; if (how !== 'hist') { st.hist.splice(st.at + 1); st.hist.push(t); if (st.hist.length > 60) st.hist.shift(); st.at = st.hist.length - 1; }
    if (how === 'typed') mark(E); else { const box = $('.mde-doc', E.root); const y = box.scrollTop; show(E); box.scrollTop = y; } if (E.o.change) E.o.change(t);
  };
  const put = (E, i, s) => { const l = E.doc.l.slice(); const t = String(s).replace(/\s+$/, ''); if (t.trim()) l[i] = Object.assign({}, l[i], { s: t }); else { l.splice(i, 1); E.st.cur = -1; } take(E, join({ lead: E.doc.lead, l })); };
  const add = (E, s) => { const l = E.doc.l.slice(); const at = E.st.cur >= 0 && E.st.cur < l.length ? E.st.cur : l.length - 1; if (at >= 0) l[at] = Object.assign({}, l[at], { n: Math.max(2, l[at].n) }); l.splice(at + 1, 0, { k: 'text', s, n: at + 1 < l.length ? 2 : 1 }); E.st.cur = at + 1; take(E, join({ lead: E.doc.lead, l })); };

  /* ---------- editing one part ---------- */
  const finish = (E, keep) => { const e = E.ed; if (!e) return; E.ed = null; if (keep) put(E, e.i, e.value()); else show(E); };
  const grow = ta => { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; };
  const wrap = (ta, m) => { const a = ta.selectionStart; const b = ta.selectionEnd; ta.setRangeText(`${m}${ta.value.slice(a, b)}${m}`, a, b, 'end'); if (a === b) ta.selectionStart = ta.selectionEnd = a + m.length; grow(ta); };
  const edit = (E, i) => {
    if (E.o.readonly || !E.doc.l[i]) return; if (E.ed) { if (E.ed.i === i) return; const same = E.doc.l.length; finish(E, true); if (E.doc.l.length !== same && i > E.st.cur) i += E.doc.l.length - same; } const b = E.doc.l[i]; const box = $(`.mde-b[data-i="${i}"]`, E.root); if (!b || !box) return; E.st.cur = i; $$('.mde-b.cur', E.root).forEach(x => x.classList.remove('cur')); box.classList.add('cur', 'ed');
    if (b.k === 'table') { table(E, i, box, rowsOf(b.s)); return; }
    box.innerHTML = `<textarea class="mde-ed ${b.k}" aria-label="${NAME[b.k]}" spellcheck="true"></textarea><div class="mde-hint">Ctrl+Enter saves, Esc cancels</div>`; const ta = $('textarea', box); ta.value = b.s; E.ed = { i, value: () => ta.value, ta }; grow(ta); ta.focus(); ta.selectionStart = ta.selectionEnd = ta.value.length; ta.addEventListener('input', () => grow(ta));
    ta.addEventListener('keydown', e => { const c = e.ctrlKey || e.metaKey; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(E, false); } else if (c && e.key === 'Enter') { e.preventDefault(); finish(E, true); } else if (c && /^[bi]$/i.test(e.key)) { e.preventDefault(); wrap(ta, /b/i.test(e.key) ? '**' : '*'); } });
    ta.addEventListener('blur', () => setTimeout(() => { if (E.ed && E.ed.ta === ta && document.activeElement !== ta) finish(E, true); }, 0));
  };
  // a table is edited cell by cell
  const table = (E, i, box, rows) => {
    let at = [Math.min(1, rows.length - 1), 0]; const read = () => $$('tr', box).map(tr => $$('[contenteditable]', tr).map(c => c.innerText.replace(/\s*\n\s*/g, ' ').trim()));
    const paint = () => { box.innerHTML = `<div class="mde-te"><div class="mde-tw"><table>${rows.map((r, y) => `<tr>${r.map((c, x) => `<${y ? 'td' : 'th'}><div contenteditable="true" role="textbox" aria-label="${y ? `Row ${y}` : 'Header'}, column ${x + 1}" data-y="${y}" data-x="${x}">${esc(c)}</div></${y ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table></div><div class="mde-tb">${[['row', 'Add Row'], ['col', 'Add Column'], ['drow', 'Delete Row'], ['dcol', 'Delete Column']].map(([a, t]) => `<button type="button" data-t="${a}" ${(a === 'drow' && rows.length < 2) || (a === 'dcol' && rows[0].length < 2) ? 'disabled' : ''}>${t}</button>`).join('')}<span class="grow"></span><button type="button" data-t="ok">Done</button><button type="button" data-t="no">Cancel</button></div></div>`; const c = $(`[data-y="${at[0]}"][data-x="${at[1]}"]`, box) || $('[contenteditable]', box); c.focus(); };
    E.ed = { i, value: () => tableText(read()) }; paint(); box.onfocusin = e => { const c = e.target.closest('[contenteditable]'); if (c) at = [+c.dataset.y, +c.dataset.x]; }; box.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(E, false); } else if (e.key === 'Enter') { e.preventDefault(); if (e.ctrlKey || e.metaKey) finish(E, true); } };
    box.onmousedown = e => { const t = e.target.closest('[data-t]'); if (!t) return; e.preventDefault(); const a = t.dataset.t; if (t.disabled) return; if (a === 'ok' || a === 'no') { finish(E, a === 'ok'); return; } rows = read(); const [y, x] = at; if (a === 'row') { rows.splice(y + 1, 0, rows[0].map(() => '')); at = [y + 1, 0]; } else if (a === 'col') { rows.forEach(r => r.splice(x + 1, 0, '')); at = [y, x + 1]; } else if (a === 'drow') { rows.splice(Math.max(1, y), 1); at = [Math.min(y, rows.length - 1), x]; } else { rows.forEach(r => r.splice(x, 1)); at = [y, Math.max(0, x - 1)]; } paint(); };
    box.onfocusout = () => setTimeout(() => { if (E.ed && E.ed.i === i && box.isConnected && !box.contains(document.activeElement)) finish(E, true); }, 0);
  };

  /* ---------- toolbar actions: they work on the part that is open or was chosen last ---------- */
  const change = (E, make) => { if (E.ed && E.ed.ta) { const { i, ta } = E.ed; E.ed = null; put(E, i, make(ta.value)); return; } finish(E, true); const b = E.doc.l[E.st.cur]; if (b && !/^(?:table|rule|front)$/.test(b.k)) put(E, E.st.cur, make(b.s)); else { add(E, make('New text')); edit(E, E.st.cur); } };
  const each = f => s => plain(s).split('\n').filter(l => l.trim()).map(f).join('\n');
  const act = (E, a, el) => {
    if (a === 'list' || a === 'code') { finish(E, true); if (E.st.mode !== a) { const ta = $('.mde-code textarea', E.root); if (ta) take(E, ta.value, 'typed'); E.st.mode = a; show(E); if (E.o.mode) E.o.mode(a); } return; }
    if (a === 'undo' || a === 'redo') { finish(E, true); const n = E.st.at + (a === 'undo' ? -1 : 1); if (n < 0 || n >= E.st.hist.length) return; E.st.at = n; take(E, E.st.hist[n], 'hist'); return; }
    if (a === 'head') showMenu(el, [1, 2, 3].map(n => ({ label: `Heading ${n}`, fn: () => change(E, s => `${'#'.repeat(n)} ${plain(s).replace(/\s*\n\s*/g, ' ')}`) })).concat([{ label: 'No heading', fn: () => change(E, plain) }]));
    else if (a === 'text') change(E, plain); else if (a === 'bullets') showMenu(el, [['Bulleted list', l => `- ${l}`], ['Numbered list', (l, i) => `${i + 1}. ${l}`], ['Checklist', l => `- [ ] ${l}`]].map(([label, f]) => ({ label, fn: () => change(E, each(f)) })));
    else if (a === 'fence') change(E, s => (FENCE.test(s) ? plain(s) : `\`\`\`\n${s}\n\`\`\``)); else if (a === 'table') { finish(E, true); add(E, tableText([['Column 1', 'Column 2', 'Column 3'], ['', '', ''], ['', '', '']])); edit(E, E.st.cur); }
    else if (a === 'link') { const ta = E.ed && E.ed.ta; const from = ta ? ta.selectionStart : 0; const to = ta ? ta.selectionEnd : 0; const sel = ta ? ta.value.slice(from, to) : ''; const had = ta ? { i: E.ed.i, v: ta.value } : null; finish(E, true); form({ title: 'Insert Link', size: 'sm', fields: [{ name: 't', label: 'Text', req: true, value: sel }, { name: 'u', label: 'Address or file', req: true, placeholder: 'https://… or intent.md', validate: v => (/^\S+$/.test(v.trim()) ? '' : 'An address has no spaces') }], submit: 'Insert', onSubmit: v => { const x = `[${v.t.trim()}](${v.u.trim()})`; if (had && E.doc.l[had.i]) put(E, had.i, `${had.v.slice(0, from)}${x}${had.v.slice(to)}`); else if (E.doc.l[E.st.cur] && E.doc.l[E.st.cur].k === 'text') put(E, E.st.cur, `${E.doc.l[E.st.cur].s} ${x}`); else add(E, x); } }); }
  };

  /* o: { key, text, readonly, change(text), link(href), mode(name) }. The view, the closed sections and the history stay with the key */
  const mount = (host, o) => {
    const st = state(o.key); const E = { o, st, text: o.text, doc: parse(o.text), root: host, ed: null }; if (st.hist[st.at] !== o.text) { st.hist.splice(st.at + 1); st.hist.push(o.text); st.at = st.hist.length - 1; }
    host.innerHTML = `<div class="mde"><div class="mde-bar" role="toolbar" aria-label="Formatting">${bar(E)}</div><div class="mde-doc"></div></div>`; show(E); const doc = $('.mde-doc', host); doc.scrollTop = st.top; doc.addEventListener('scroll', () => { st.top = doc.scrollTop; });
    $('.mde-bar', host).addEventListener('mousedown', e => e.preventDefault()); $('.mde-bar', host).addEventListener('click', e => { const b = e.target.closest('.mde-t'); if (b && !b.disabled) act(E, b.dataset.a, b); });
    doc.addEventListener('click', e => {
      const a = e.target.closest('a[data-href]'); if (a) { e.preventDefault(); e.stopPropagation(); if (o.link) o.link(a.dataset.href); return; } const cv = e.target.closest('.mde-cv'); if (cv) { finish(E, true); const k = cv.dataset.sec; st.closed[k] = !st.closed[k]; const y = doc.scrollTop; show(E); doc.scrollTop = y; return; }
      const p = e.target.closest('.mde-b'); if (!p || p.classList.contains('ed') || o.readonly) return; const i = +p.dataset.i; if (e.target.matches('input[data-ck]')) { let n = -1; put(E, i, E.doc.l[i].s.split('\n').map(l => { if (ITEM.test(l)) n++; return n === +e.target.dataset.ck && ITEM.test(l) ? l.replace(/\[([ xX])\]/, (m, c) => (c === ' ' ? '[x]' : '[ ]')) : l; }).join('\n')); return; } if (String(getSelection()).trim() && !E.ed) return; edit(E, i);
    });
    doc.addEventListener('keydown', e => { if (e.target.matches('.mde-b') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); edit(E, +e.target.dataset.i); } }); host.addEventListener('keydown', e => { if (E.ed || st.mode === 'code' || !(e.ctrlKey || e.metaKey)) return; if (/^z$/i.test(e.key)) { e.preventDefault(); act(E, e.shiftKey ? 'redo' : 'undo'); } else if (/^y$/i.test(e.key)) { e.preventDefault(); act(E, 'redo'); } });
    return { flush: () => { finish(E, true); const ta = $('.mde-code textarea', host); if (ta) take(E, ta.value, 'typed'); }, editing: () => !!E.ed };
  };
  return { mount, code, parse, join, inline, langOf, st: ST };
})();
