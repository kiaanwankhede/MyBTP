/* Streamlit in SAP Business Application Studio (MyBTP practice build): `streamlit run app.py` in a dev space terminal.
   The script runs in the browser's Python (tools/pysdk/streamlit), the page is drawn here and shown in the preview tab
   (http://localhost:8501). Every interaction runs the whole script again with the new widget values, like Streamlit. */
'use strict';
(function () {
  const BAS = window.BAS; if (!BAS) return; const FS = BAS.fs; const T = BAS.term;
  BAS.extCmd = BAS.extCmd || {};
  const key = (sp, port) => `${sp.id}:${port}`;
  document.addEventListener('submit', e => { const f = e.target.closest && e.target.closest('[data-sub]'); if (f) { e.preventDefault(); const fn = CB.get(f.dataset.sub); if (fn) fn(f, e); } });
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.tgl) { const fn = CB.get(d.dataset.tgl); if (fn) fn(d, e); } }, true);

  // CSS from st.markdown(..., unsafe_allow_html=True) applies only inside the app
  function scopeCss(css, scope) {
    try { const sh = new CSSStyleSheet(); sh.replaceSync(css); const out = [];
      const walk = (rules, wrap) => [...rules].forEach(r => { if (r.selectorText) out.push(wrap(`${r.selectorText.split(',').map(x => `${scope} ${x.trim().replace(/^(html|body|:root)\b/, '')}`).join(', ')} { ${r.style.cssText} }`)); else if (r.cssRules && r.conditionText) walk(r.cssRules, s => `@media ${r.conditionText} { ${s} }`); });
      walk(sh.cssRules, s => s); return out.join('\n'); } catch (e) { return ''; }
  }
  function html(h, scope) {
    const t = document.createElement('template'); t.innerHTML = h; let css = '';
    t.content.querySelectorAll('style').forEach(s => { css += s.textContent + '\n'; s.remove(); });
    t.content.querySelectorAll('script,iframe,object,embed,link,meta,base,form').forEach(x => x.remove());
    t.content.querySelectorAll('*').forEach(el => [...el.attributes].forEach(a => { if (/^on/i.test(a.name) || /javascript:/i.test(a.value)) el.removeAttribute(a.name); }));
    return (css ? `<style>${scopeCss(css, scope)}</style>` : '') + t.innerHTML;
  }
  const mdOrHtml = (x, scope) => x.html ? `<div class="stl-md">${html(/<\/?\w/.test(x.text) && !/^\s*[#*>-]/.test(x.text) ? x.text : md(x.text), scope)}</div>` : `<div class="stl-md">${md(x.text)}</div>`;

  function startApp(sp, t, file, port, io) {
    const s = { id: key(sp, port), kind: 'streamlit', port, term: t.id, file, cwd: t.cwd, app: 'st' + Math.random().toString(16).slice(2, 8), widgets: {}, uploads: {}, res: null, busy: false, runs: 0 };
    s.view = (sp2, tb) => view(sp, s, tb);
    s.reload = () => run(sp, s, {});
    s.handle = () => ({ status: 200, headers: { 'content-type': 'text/html' }, body: '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Streamlit</title></head><body><noscript>You need to enable JavaScript to run this app.</noscript><div id="root"></div></body></html>' });
    BAS.RT[s.id] = s;
    t.busy = { name: 'streamlit run', server: s.id, stop: () => { delete BAS.RT[s.id]; io.out('  Stopping...'); t.busy = null; io.fin(); } };
    io.out(`\n  You can now view your Streamlit app in your browser.\n\n  Local URL: http://localhost:${port}\n  Network URL: http://10.244.3.17:${port}\n`);
    BAS.notifyPort && BAS.notifyPort(sp, port);
    if (window.PR) PR.emit('st-run', { file, port });
    run(sp, s, {});
  }

  // one script run (plus reruns that st.rerun() asks for)
  async function run(sp, s, event) {
    if (s.busy) { s.queue = event; return; } s.busy = true; s.event = event;
    const t = (sp.terms || []).find(x => x.id === s.term);
    const pr = (txt, err) => { if (t) { T.print(sp, t, txt, err ? 'err' : undefined); BAS.refreshTerm && BAS.refreshTerm(sp, t, true); } };
    try {
      if (!s.runs) { const st = sp.py && sp.py.pkgs || {}; if (st.pillow) await BAS.pyNeeds(sp, ['pillow']); }
      let ev = event; let n = 0; let res;
      do {
        const state = JSON.stringify({ widgets: s.widgets, uploads: s.uploads, event: ev, clear: !s.runs && n === 0 });
        res = await BAS.pyFile(sp, s.cwd, s.file, pr, `import streamlit as _st\n_st._mybtp_begin(${JSON.stringify(s.app)}, ${JSON.stringify(state)})`, 'import streamlit as _st\n_st._mybtp_end()');
        ev = {}; n++;
      } while (res.error && res.error.ename === 'RerunException' && n < 5);
      s.runs++;
      const out = res.post ? JSON.parse(res.post) : { root: [], sidebar: [], bottom: [], config: {}, toasts: [] };
      if (res.error && !/^(RerunException|StopException)$/.test(res.error.ename)) { out.error = res.error; pr(`${res.error.ename}: ${res.error.evalue}`, true); }
      s.res = out; (out.toasts || []).forEach(x => toast(x));
      if (window.PR) PR.emit('st-ui', { file: s.file, event: event.type || 'load', ok: !out.error, ename: out.error ? out.error.ename : '', title: (out.config || {}).title || '' });
    } catch (e) { s.res = { root: [], sidebar: [], bottom: [], config: {}, error: { ename: 'Error', evalue: e.message, traceback: [] } }; }
    s.busy = false; s.event = null; render();
    if (s.queue) { const q = s.queue; s.queue = null; run(sp, s, q); }
  }

  function el(sp, s, x, scope) {
    const W = s.widgets; const set = (k, v) => { W[k] = v; run(sp, s, { type: 'change', key: k }); };
    switch (x.t) {
      case 'markdown': return mdOrHtml(x, scope);
      case 'html': return `<div class="stl-md">${html(x.html, scope)}</div>`;
      case 'h': return `<h${x.level} class="stl-h${x.level}">${esc(x.text)}</h${x.level}>`;
      case 'caption': return `<div class="stl-cap">${md(x.text)}</div>`;
      case 'code': return `<pre class="stl-code">${esc(x.text)}</pre>`;
      case 'hr': return '<hr class="stl-hr">';
      case 'alert': return `<div class="stl-alert ${x.kind}">${x.icon ? esc(x.icon) + ' ' : ''}${md(x.text)}</div>`;
      case 'metric': return `<div class="stl-metric"><div class="muted">${esc(x.label)}</div><b>${esc(x.value)}</b>${x.delta ? `<span class="${/^-/.test(x.delta) ? 'neg' : 'pos'}">${/^-/.test(x.delta) ? '↓' : '↑'} ${esc(x.delta.replace(/^[-+]/, ''))}</span>` : ''}</div>`;
      case 'progress': return `<div class="stl-prog"><div style="width:${Math.round(Math.min(1, Math.max(0, x.value)) * 100)}%"></div></div>${x.text ? `<div class="stl-cap">${esc(x.text)}</div>` : ''}`;
      case 'image': return `<figure class="stl-img"><img src="${esc(x.src || '')}" alt="" style="${x.width ? `width:${+x.width}px` : x.full ? 'width:100%' : 'max-width:100%'}">${x.caption ? `<figcaption>${esc(x.caption)}</figcaption>` : ''}</figure>`;
      case 'audio': return `<audio class="stl-audio" controls src="${esc(x.src || '')}"></audio>`;
      case 'video': return `<video class="stl-video" controls src="${esc(x.src || '')}"></video>`;
      case 'columns': { const tot = x.cols.reduce((n, c) => n + (+c.w || 1), 0); return `<div class="stl-cols">${x.cols.map(c => `<div style="flex:${(+c.w || 1) / tot}">${kids(sp, s, c.c, scope)}</div>`).join('')}</div>`; }
      case 'container': return `<div class="${x.border ? 'stl-box' : ''}">${kids(sp, s, x.c, scope)}</div>`;
      case 'expander': return `<details class="stl-exp" ${x.open ? 'open' : ''} data-tgl="${cb(e => { W[x.k] = e.open; })}"><summary>${esc(x.label)}</summary><div class="stl-expb">${kids(sp, s, x.c, scope)}</div></details>`;
      case 'tabs': return `<div class="stl-tabs"><div class="stl-tabh">${x.labels.map((l, i) => `<a class="${i === x.sel ? 'on' : ''}" data-cb="${cb(() => set(x.k, i))}">${esc(l)}</a>`).join('')}</div>${kids(sp, s, x.tabs[x.sel] || [], scope)}</div>`;
      case 'chat': return `<div class="stl-chat ${x.role === 'user' ? 'u' : 'a'}"><span class="stl-av">${x.role === 'user' ? '🙂' : x.role === 'assistant' || x.role === 'ai' ? '🤖' : esc(x.role.slice(0, 1).toUpperCase())}</span><div>${kids(sp, s, x.c, scope)}</div></div>`;
      case 'button': return `<button class="stl-btn ${x.kind === 'primary' ? 'pri' : ''}" ${x.disabled ? 'disabled' : ''} data-stbtn="${esc(x.k)}" data-cb="${cb(() => run(sp, s, { type: 'click', key: x.k }))}">${esc(x.label)}</button>`;
      case 'download': return `<a class="stl-btn" download="${esc(x.name)}" href="${esc(x.href)}">${esc(x.label)}</a>`;
      case 'text_input': return `<label class="stl-l">${x.hide ? '' : esc(x.label)}<input class="stl-in" type="${x.password ? 'password' : 'text'}" value="${esc(x.value)}" placeholder="${esc(x.placeholder)}" data-chg="${cb(e => set(x.k, e.value))}"></label>`;
      case 'text_area': return `<label class="stl-l">${x.hide ? '' : esc(x.label)}<textarea class="stl-in" rows="4" placeholder="${esc(x.placeholder)}" data-chg="${cb(e => set(x.k, e.value))}">${esc(x.value)}</textarea></label>`;
      case 'number_input': return `<label class="stl-l">${esc(x.label)}<input class="stl-in" type="number" value="${esc(x.value)}" step="${esc(x.step)}" ${x.min != null ? `min="${esc(x.min)}"` : ''} ${x.max != null ? `max="${esc(x.max)}"` : ''} data-chg="${cb(e => set(x.k, +e.value))}"></label>`;
      case 'slider': return `<label class="stl-l">${esc(x.label)} <b>${esc(x.value)}</b><input type="range" value="${esc(x.value)}" min="${esc(x.min)}" max="${esc(x.max)}" step="${esc(x.step)}" data-chg="${cb(e => set(x.k, +e.value))}"></label>`;
      case 'checkbox': return `<label class="stl-chk"><input type="checkbox" ${x.value ? 'checked' : ''} data-chg="${cb(e => set(x.k, e.checked))}"> ${esc(x.label)}</label>`;
      case 'selectbox': return `<label class="stl-l">${x.hide ? '' : esc(x.label)}<select class="stl-in" data-chg="${cb(e => set(x.k, +e.value))}">${x.options.map((o, i) => `<option value="${i}" ${i === +x.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
      case 'radio': return `<div class="stl-l">${esc(x.label)}${x.options.map((o, i) => `<label class="stl-chk"><input type="radio" ${i === +x.value ? 'checked' : ''} data-chg="${cb(() => set(x.k, i))}"> ${esc(o)}</label>`).join('')}</div>`;
      case 'multiselect': return `<div class="stl-l">${esc(x.label)}${x.options.map((o, i) => `<label class="stl-chk"><input type="checkbox" ${(x.value || []).includes(i) ? 'checked' : ''} data-chg="${cb(e => set(x.k, e.checked ? [...(W[x.k] || x.value || []), i] : (W[x.k] || x.value || []).filter(v => v !== i)))}"> ${esc(o)}</label>`).join('')}</div>`;
      case 'file_uploader': {
        const pick = cb(e => { const fs = [...e.files]; if (!fs.length) return; Promise.all(fs.map(f => new Promise(r => { const rd = new FileReader(); rd.onload = () => r({ name: f.name, type: f.type, size: f.size, id: Math.random().toString(16).slice(2, 10), b64: String(rd.result).replace(/^data:[^,]*,/, '') }); rd.readAsDataURL(f); }))).then(list => { s.uploads[x.k] = x.multi ? (s.uploads[x.k] || []).concat(list) : list; if (window.PR) PR.emit('st-upload', { name: list.map(f => f.name).join(','), type: list.map(f => f.type).join(','), b64h: list.map(f => FakeLLM.mediaHash ? FakeLLM.mediaHash(f.b64) : '') }); run(sp, s, { type: 'upload', key: x.k }); }); e.value = ''; });
        const acc = (x.types || []).map(y => '.' + String(y).replace(/^\./, '')).join(',');
        return `<div class="stl-l">${x.hide ? '' : esc(x.label)}<div class="stl-up"><span class="stl-upi">☁️</span><div><b>Drag and drop file here</b><div class="stl-cap">Limit 200MB per file${x.types.length ? ' • ' + esc(x.types.map(y => String(y).toUpperCase()).join(', ')) : ''}</div></div><label class="stl-btn">Browse files<input type="file" ${acc ? `accept="${esc(acc)}"` : ''} ${x.multi ? 'multiple' : ''} data-stup="${esc(x.k)}" data-chg="${pick}" hidden></label></div>${x.files.map((f, i) => `<div class="stl-file">📄 ${esc(f.name)} <span class="muted">${f.size > 1048576 ? (f.size / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(f.size / 1024)) + 'KB'}</span><a title="Remove" data-cb="${cb(() => { s.uploads[x.k].splice(i, 1); run(sp, s, { type: 'upload', key: x.k }); })}">✕</a></div>`).join('')}</div>`; }
      case 'mic': return `<label class="stl-btn" title="MyBTP has no microphone: choose an audio file to send as the recording">${esc(x.label)}<input type="file" accept="audio/*" hidden data-chg="${cb(e => { const f = e.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => run(sp, s, { type: 'mic', key: x.k, b64: String(rd.result).replace(/^data:[^,]*,/, '') }); rd.readAsDataURL(f); })}"></label>`;
      case 'chat_input': return chatIn(sp, s, x);
      default: return '';
    }
  }
  const chatIn = (sp, s, x) => `<form class="stl-chatin" data-sub="${cb(f => { const v = f.querySelector('input').value.trim(); if (!v) return; run(sp, s, { type: 'chat', key: x.k, value: v }); })}"><input placeholder="${esc(x.placeholder)}" ${x.disabled ? 'disabled' : ''} data-stchat="${esc(x.k)}"><button title="Send">➤</button></form>`;
  const kids = (sp, s, list, scope) => (list || []).map(x => el(sp, s, x, scope)).join('');

  function view(sp, s, tb) {
    const r = s.res; const scope = `.stl-app[data-app="${s.app}"]`;
    if (!r) return `<div class="stl-app" data-app="${s.app}"><div class="stl-run">Please wait…</div></div>`;
    const c = r.config || {};
    const err = r.error ? `<div class="stl-alert error"><b>${esc(r.error.ename)}:</b> ${esc(r.error.evalue)}<pre class="stl-code">Traceback:\n${esc((r.error.traceback || []).join('\n'))}</pre></div>` : '';
    const bottom = (r.bottom || []).map(x => x.t === 'chat_input' ? chatIn(sp, s, x) : '').join('');
    return `<div class="stl-app ${c.layout === 'wide' ? 'wide' : ''}" data-app="${s.app}">
      <div class="stl-top"><span class="stl-title">${esc(c.icon || '')} ${esc(c.title || s.file.split('/').pop().replace(/\.py$/, ''))}</span>${s.busy ? '<span class="stl-running">Running…</span>' : ''}<span class="stl-menu" title="${esc(c.about || 'Made with Streamlit')}">⋮</span></div>
      <div class="stl-body">${(r.sidebar || []).length ? `<aside class="stl-side">${kids(sp, s, r.sidebar, scope)}</aside>` : ''}<main class="stl-main">${kids(sp, s, r.root, scope)}${err}</main></div>
      ${bottom ? `<div class="stl-bottom">${bottom}</div>` : ''}</div>`;
  }

  BAS.extCmd.streamlit = (sp, t, a, io) => {
    if (!(sp.py && sp.py.pkgs && sp.py.pkgs.streamlit)) { io.errOut('bash: streamlit: command not found'); return io.fin(false); }
    if (a[0] === 'version' || a[0] === '--version') { io.out('Streamlit, version 1.52.0'); return io.fin(); }
    if (a[0] !== 'run' || !a[1]) { io.out('Usage: streamlit [OPTIONS] COMMAND [ARGS]...\n\nCommands:\n  run      Run a Python script, piping stderr to Streamlit.\n  version  Print Streamlit\'s version number.'); return io.fin(a[0] === '--help' || !a[0]); }
    const f = FS.resolve(t.cwd, a[1]); if (!FS.isFile(sp, f)) { io.errOut(`Usage: streamlit run [OPTIONS] TARGET [ARGS]...\nTry 'streamlit run --help' for help.\n\nError: Invalid value: File does not exist: ${a[1]}`); return io.fin(false); }
    const pi = a.findIndex(x => /^--server\.port(=|$)/.test(x)); const port = pi >= 0 ? +(a[pi].split('=')[1] || a[pi + 1]) : 8501;
    if (BAS.RT[key(sp, port)]) { io.errOut(`Port ${port} is already in use`); return io.fin(false); }
    startApp(sp, t, f, port, io);
  };
  BAS.stApp = (sp, port = 8501) => BAS.RT[key(sp, port)];
})();
