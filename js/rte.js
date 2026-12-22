/* Rich text field of the dialogs (form(), type rich): bold, strikethrough, underline, italic, alignment, lists, indent and links.
   v[name] holds the plain text, v[name__html] the formatted text. clean() keeps the listed tags, web and mail links and the alignment. */
'use strict';
const RTE = {
  TAGS: ['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'UL', 'OL', 'LI', 'P', 'DIV', 'BR', 'BLOCKQUOTE', 'A'],
  BAR: [['bold-text', 'Bold', 'bold'], ['strikethrough', 'Strikethrough', 'strikeThrough'], ['underline-text', 'Underline', 'underline'], ['italic-text', 'Italic', 'italic'], null,
    ['text-align-left', 'Alignment', 'align'], null, ['list', 'Bulleted List', 'insertUnorderedList'], ['numbered-text', 'Numbered List', 'insertOrderedList'], null,
    ['outdent', 'Decrease Indent', 'outdent'], ['indent', 'Increase Indent', 'indent'], null, ['chain-link', 'Link', 'link']],
  ALIGN: [['Left', 'text-align-left', 'justifyLeft'], ['Center', 'text-align-center', 'justifyCenter'], ['Right', 'text-align-right', 'justifyRight'], ['Justify', 'text-align-justified', 'justifyFull']],

  html(name, html, label) {
    const bar = RTE.BAR.map(b => (b ? `<ui5-button design="Transparent" icon="${b[0]}" tooltip="${b[1]}" data-rte="${b[2]}" ${b[2] === 'align' ? 'end-icon="slim-arrow-down"' : ''}></ui5-button>` : '<span class="rte-sep"></span>')).join('');
    return `<div class="rte" name="${esc(name)}" data-rich="1"><div class="rte-bar">${bar}</div><div class="rte-b" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(label || 'Text')}">${RTE.clean(html)}</div></div>`;
  },

  clean(html) {
    const t = document.createElement('template'); t.innerHTML = String(html || '');
    const unwrap = c => c.replaceWith(...c.childNodes);
    (function walk(n) {
      [...n.childNodes].forEach(c => {
        if (c.nodeType === Node.TEXT_NODE) return;
        if (c.nodeType !== Node.ELEMENT_NODE || /^(SCRIPT|STYLE)$/.test(c.tagName)) { c.replaceWith(''); return; }
        walk(c);
        if (!RTE.TAGS.includes(c.tagName)) { unwrap(c); return; }
        const href = c.tagName === 'A' ? c.getAttribute('href') || '' : ''; const align = c.style.textAlign || c.getAttribute('align') || '';
        [...c.attributes].forEach(a => c.removeAttribute(a.name));
        if (/^(left|center|right|justify)$/.test(align)) c.style.textAlign = align;
        if (c.tagName !== 'A') return;
        if (/^(https?:|mailto:)/i.test(href)) { c.setAttribute('href', href); c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener'); } else unwrap(c);
      });
    })(t.content);
    const o = t.innerHTML.trim();
    return /^(<br>|<div><br><\/div>|\s)*$/.test(o) ? '' : o;
  },
  text(html) {
    const t = document.createElement('template'); t.innerHTML = String(html || '').replace(/<(br|\/p|\/div|\/li)>/gi, '\n<$1>');
    return t.content.textContent.replace(/\u00a0/g, ' ').replace(/\n{2,}/g, '\n').trim();
  },

  wire(root) {
    const box = $('.rte-b', root); const bar = $('.rte-bar', root); let range = null;
    const keep = () => { const g = getSelection(); if (g.rangeCount && box.contains(g.anchorNode)) range = g.getRangeAt(0).cloneRange(); };
    const back = () => { box.focus(); if (range) { const g = getSelection(); g.removeAllRanges(); g.addRange(range); } };
    const run = (cmd, val) => { back(); document.execCommand(cmd, false, val); keep(); box.dispatchEvent(new Event('input', { bubbles: true })); };
    ['keyup', 'mouseup', 'blur', 'input'].forEach(e => box.addEventListener(e, keep));
    box.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
    bar.addEventListener('mousedown', e => e.preventDefault()); // the selection in the text stays
    const linkRow = () => {
      const old = $('.rte-l', root); if (old) { old.replaceWith(''); return; }
      const row = document.createElement('div'); row.className = 'rte-l'; row.innerHTML = '<ui5-input placeholder="https://…"></ui5-input><ui5-button design="Transparent">Add Link</ui5-button>'; bar.after(row);
      const inp = $('ui5-input', row);
      const add = () => {
        const u = inp.value.trim(); if (!/^(https?:\/\/|mailto:)\S+$/i.test(u)) { inp.setAttribute('value-state', 'Negative'); return; }
        row.replaceWith(''); back();
        if (!range || range.collapsed) run('insertHTML', `<a href="${esc(u)}">${esc(u)}</a>`); else run('createLink', u);
      };
      $('ui5-button', row).addEventListener('click', add); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      setTimeout(() => inp.focus(), 50);
    };
    $$('[data-rte]', bar).forEach(b => b.addEventListener('click', () => {
      const cmd = b.dataset.rte;
      if (cmd === 'align') showMenu(b, RTE.ALIGN.map(([label, icon, c]) => ({ label, icon, fn: () => run(c) })));
      else if (cmd === 'link') linkRow();
      else run(cmd);
    }));
  },
};
