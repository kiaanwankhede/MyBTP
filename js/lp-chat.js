/* SAP AI Launchpad: Chat. Sources: SAP Help "Chat" (Cloud edition, Dec 2026) and its screenshots (empty chat, Configure Chat
   Settings with the Model Settings and Chat Context tabs, Model Selection), SAP Help "Create a Disclaimer" (the disclaimer strip),
   and the class screenshots launchpad-chat-switch-model and launchpad-chat-no-company-data (MyNotes books/sap-ai/images). */
'use strict';
(function () {
  const LP = window.LP; const L = LP.L; const ai = LP.ai; const U = LP.ui;
  const LIMIT = 5 * 1048576, CTX_LIMIT = 2.5 * 1048576;
  const DEFAULT_MODEL = 'anthropic--claude-4.5-haiku'; // as in the class screenshots of Chat
  // file contents stay in memory only; the saved chat keeps each file's name, type and size
  const FILES = U.chatFiles = U.chatFiles || {};
  const enc = new TextEncoder(); const byteLen = s => enc.encode(String(s || '')).length;
  const fileBytes = f => Math.ceil((f.size || 0) * 4 / 3); // files travel base64-encoded
  let busy = false;

  /* ---------- one chat per workspace (connection and resource group) ---------- */
  function chat() {
    const a = ai(); a.chats = a.chats || {};
    const k = `${a.conn}/${a.rg}`;
    if (!a.chats[k]) a.chats[k] = { model: model(DEFAULT_MODEL).key, params: {}, stream: true, history: 5, ctx: [{ role: 'user', content: '' }], vars: {}, log: [] };
    return a.chats[k];
  }
  const cur = () => model(chat().model);
  const mLabel = m => `${m.label} (${m.version})`;
  const media = m => m.inputs.includes('Image') || m.inputs.includes('PDF');

  /* ---------- model parameters, as each provider's API names them ---------- */
  const P = (k, l, min, max, step, def, dec = 2) => ({ k, l, min, max, step, def, dec });
  // what a model takes depends on its reasoning effort too (params = the values set so far): GPT-5.5 has a temperature only with the effort none
  function paramsFor(m, params) {
    const mt = Math.max(1, m.maxOut || 4096); const reasons = m.caps.includes('Reasoning') && ModelParams.reasons(m); const temp = (...l) => (ModelParams.sampling(m, params) ? l : []);
    const maxT = (k = 'max_tokens', l = 'Max Tokens') => P(k, l, 0, mt, 1, Math.min(reasons ? 4000 : 1000, mt), 0);
    const effort = !reasons ? [] : [{ k: 'reasoning_effort', l: 'Reasoning Effort', def: ModelParams.effort(m), options: /^(OpenAI|Google)$/.test(m.provider) ? m.efforts : ['none', ...m.efforts.filter(x => /^(low|medium|high)$/.test(x))] }];
    // as in SAP Help (Chat and Prompt Experimentation screenshots): OpenAI models without reasoning show four sliders, Claude 4.5 shows Max Tokens
    // 1..64000 and Temperature 0..1 (class screenshot orch-model-parameters). The sets for the other models are guessed the same way.
    switch (m.provider) {
      case 'OpenAI': return reasons ? [maxT('max_completion_tokens', 'Max Completion Tokens'), ...effort, ...temp(P('temperature', 'Temperature', 0, 2, .01, 1))]
        : [P('frequency_penalty', 'Frequency Penalty', -2, 2, .01, 0), P('presence_penalty', 'Presence Penalty', -2, 2, .01, 0), maxT(), P('temperature', 'Temperature', 0, 2, .01, 1)];
      case 'Anthropic': return [P('max_tokens', 'Max Tokens', 1, mt, 1, mt, 0), ...effort, ...temp(P('temperature', 'Temperature', 0, 1, .01, 1))];
      case 'Google': return [maxT('max_output_tokens', 'Max Output Tokens'), ...effort, ...temp(P('temperature', 'Temperature', 0, 2, .01, 1), P('top_p', 'Top P', 0, 1, .01, .95))];
      case 'Amazon': return [maxT(), ...effort, P('temperature', 'Temperature', 0, 1, .01, .7), P('top_p', 'Top P', 0, 1, .01, .9)];
      case 'Cohere': return [maxT(), P('temperature', 'Temperature', 0, 1, .01, .3)];
      case 'Perplexity': return [maxT(), P('temperature', 'Temperature', 0, 2, .01, .2)];
      default: return [maxT(), ...effort, P('temperature', 'Temperature', 0, 2, .01, .7)];
    }
  }
  // the parameter for the token limit has another name per provider; a configuration can come with any of them
  const CAPS = ['max_completion_tokens', 'max_tokens', 'max_output_tokens'];
  LP.capName = (m, k) => (CAPS.includes(k) ? (paramsFor(m).find(p => CAPS.includes(p.k)) || {}).k || k : k);
  // an answer that stopped at the token limit; reasoning can use up the whole limit
  const bubHtml = x => md(x.text) + (x.cut ? `<div class="pe-cut">${LP.cutNote(x.text, ((x.usage || {}).completion_tokens_details || {}).reasoning_tokens)}</div>` : '');
  LP.cutNote = (text, think) => (text ? 'The answer stopped at the token limit set in Parameters.' : `No answer: the model used all ${think ? `${think} ` : ''}tokens of the limit for reasoning. Raise the limit or lower the Reasoning Effort.`);
  LP.paramsFor = paramsFor;
  const fmtP = (p, v) => p.dec ? Number(v).toFixed(p.dec) : String(Math.round(v));
  const paramVals = (params, m) => { const o = {}; paramsFor(m, params).forEach(p => { o[p.k] = params && params[p.k] != null ? params[p.k] : p.def; }); return o; };

  /* ---------- what goes to the model ---------- */
  const varVal = (c, n) => { const x = (c.vars || {})[n] || {}; return x.cur || x.def || ''; };
  const fillVars = (c, t) => String(t || '').replace(/\{\{\?([\w.-]+)\}\}/g, (all, n) => varVal(c, n) || all);
  const ctxMsgs = c => c.ctx.filter(x => String(x.content || '').trim()).map(x => ({ role: x.role, content: fillVars(c, x.content) }));
  const turns = c => c.log.filter(x => x.t === 'user' || x.t === 'assistant');
  // Context History counts messages; the newest one is the message being sent
  const historyFor = (c, n) => n > 0 ? turns(c).slice(-n) : [];
  const msgBytes = x => byteLen(x.text || x.content) + (x.files || []).reduce((s, f) => s + fileBytes(f), 0);
  const ctxBytes = c => c.ctx.reduce((s, x) => s + byteLen(x.content), 0);
  function sizeNow() {
    const c = chat(); const ta = $('#chatIn');
    const pend = (U.pending || []).reduce((s, f) => s + fileBytes(f), 0) + byteLen(ta ? ta.value : '');
    return pend + ctxBytes(c) + historyFor(c, c.history - 1).reduce((s, x) => s + msgBytes(x), 0);
  }

  /* ---------- page ---------- */
  LP.pages.chat = () => LP.needRg(() => {
    const c = chat();
    if (U.chatModel) { const to = model(U.chatModel); U.chatModel = null; if (to.key !== c.model) { switchModel(c, to); save(); } }
    const m = cur(); const od = LP.orchDeployment();
    const html = `${disclaimer()}<div class="lp-chathead">${crumbs([{ label: 'Generative AI', href: L('models') }, { label: 'Chat' }])}
        <div class="lp-chatbar"><span class="lbl">Model:</span><b class="mname">${esc(mLabel(m))}</b>
          <ui5-button design="Transparent" icon="action-settings" tooltip="Configure" class="cfg" ${od ? '' : 'disabled'} data-cb="${cb(() => settings())}"></ui5-button>
          <span class="grow"></span>
          <ui5-button design="Transparent" icon="download" tooltip="Download" class="dl" ${c.log.length ? '' : 'disabled'} data-cb="${cb(() => download())}"></ui5-button>
          <ui5-button design="Transparent" icon="reset" tooltip="Clear chat history" class="clr" ${c.log.length ? '' : 'disabled'} data-cb="${cb(() => clearChat())}"></ui5-button>
        </div></div>
      ${od ? `<div class="lp-chatmain">
        <div class="lp-chatscroll" id="chatScroll"><div class="lp-chatlog" id="chatLog">${logHtml(c)}</div></div>
        <div class="lp-chatcol lp-chatfoot">
          <div class="lp-inbox"><div class="lp-infiles" id="chatFiles">${pendingHtml()}</div>
            <div class="lp-inrow"><textarea id="chatIn" rows="1" placeholder="Enter your message here" aria-label="Message">${esc(U.chatDraft || '')}</textarea>
              <ui5-button design="Transparent" icon="add-document" class="att" ${media(m) ? 'tooltip="Add Images or PDFs"' : `disabled tooltip="${esc(m.label)} does not accept images or PDFs"`}></ui5-button>
              <ui5-button design="Emphasized" icon="post" tooltip="Send" class="send" disabled></ui5-button>
              <input type="file" id="chatFile" hidden multiple accept="${[m.inputs.includes('Image') ? 'image/png,image/jpeg,image/gif,image/webp' : '', m.inputs.includes('PDF') ? 'application/pdf' : ''].filter(Boolean).join(',')}"></div></div>
          <div class="lp-msize" id="chatSize"></div>
        </div></div>` : noOrch()}`;
    return { full: true, cls: 'lp-chatpage', html, after: () => wire() };
  });

  const disclaimer = () => {
    const d = LP.disc(); if (!d.active || U.discClosed) return '';
    return `<ui5-message-strip class="lp-disc" design="Information"><div class="lp-disct">${esc(d.title)}</div>${d.details ? `<div class="lp-discd">${U.discHide ? '' : esc(d.details) + ' '}<a class="lp-disctg" data-cb="${cb(() => { U.discHide = !U.discHide; render(); })}">${U.discHide ? 'Show details' : 'Hide details'}</a></div>` : ''}</ui5-message-strip>`;
  };
  const noOrch = () => `<div class="lp-empty">${illus('tnt/NoFlows', 'No Running Orchestration Deployment', `Chat sends every message through the orchestration service. Resource group ${ai().rg} has no running deployment for the scenario orchestration.`,
    `<ui5-button design="Emphasized" data-cb="${cb(() => createOrch())}">Create Deployment</ui5-button><ui5-button data-cb="${cb(() => go(L('deployments')))}">Go to Deployments</ui5-button>`)}</div>
    ${learn('Before you can chat, the resource group needs a deployment of the global scenario <b>orchestration</b> (executable <span class="mono">orchestration</span>). <b>Create Deployment</b> makes the configuration <span class="mono">defaultOrchestrationConfig</span> and starts the deployment; it is RUNNING after a few seconds.', 'docs')}`;
  function createOrch() {
    const a = ai(); let oc = a.configs.find(x => x.rg === a.rg && x.scenario === 'orchestration');
    if (!oc) { oc = { id: guid(), name: 'defaultOrchestrationConfig', rg: a.rg, scenario: 'orchestration', executable: 'orchestration', version: '0.0.1', params: {}, created: now() }; a.configs.push(oc); }
    Launchpad.startDeployment(oc, 'Standard');
  }

  /* ---------- messages ---------- */
  function logHtml(c) {
    if (!c.log.length) return `<div class="lp-chatempty"><div class="lp-clouds"><i></i><i></i><i></i></div><ui5-illustrated-message name="SimpleEmptyList" design="Dialog"><div slot="title" class="lp-chatet">Start a chat with a model</div><div slot="subtitle" class="lp-chates">To begin, use the message input field to send your first request.</div></ui5-illustrated-message></div>`;
    return c.log.map((x, i) => msgHtml(x, i)).join('');
  }
  function msgHtml(x, i) {
    if (x.t === 'switch') return `<div class="lp-msep"><span>Model updated from ${esc(x.from)} to <b>${esc(x.to)}</b></span></div>`;
    if (x.t === 'error') return `<div class="lp-msg a err" data-i="${i}"><div class="bub"><ui5-icon name="error"></ui5-icon><span>${esc(x.text)}</span></div></div>`;
    const u = x.t === 'user';
    return `<div class="lp-msg ${u ? 'u' : 'a'}" data-i="${i}"><ui5-button design="Transparent" icon="copy" tooltip="Copy" class="cp" data-cb="${cb(() => copyMsg(x))}"></ui5-button>
      <div class="bub">${(x.files || []).length ? `<div class="lp-mfiles">${x.files.map(fileHtml).join('')}</div>` : ''}${u ? (x.text ? `<div class="txt">${esc(x.text)}</div>` : '') : bubHtml(x)}</div></div>`;
  }
  const fileHtml = f => FILES[f.id] && /^image\//.test(f.type) ? `<img class="lp-mimg" src="${FILES[f.id]}" alt="${esc(f.name)}" title="${esc(f.name)} (${LP.bytes(f.size)})">`
    : `<span class="lp-fchip"><ui5-icon name="${/pdf/.test(f.type) ? 'pdf-attachment' : 'attachment-photo'}"></ui5-icon><span>${esc(f.name)}</span><span class="muted">${LP.bytes(f.size)}</span></span>`;
  const pendingHtml = () => (U.pending || []).map(f => `<span class="lp-fchip pend">${/^image\//.test(f.type) ? `<img src="${FILES[f.id]}" alt="">` : '<ui5-icon name="pdf-attachment"></ui5-icon>'}<span>${esc(f.name)}</span><span class="muted">${LP.bytes(f.size)}</span><ui5-icon name="decline" class="rm" title="Remove" data-cb="${cb(() => { U.pending = U.pending.filter(p => p !== f); delete FILES[f.id]; drawPending(); })}"></ui5-icon></span>`).join('');
  function drawLog(scroll = true) {
    const c = chat(); const el = $('#chatLog'); if (!el) return;
    el.innerHTML = logHtml(c);
    $$('.lp-chatbar .dl, .lp-chatbar .clr').forEach(b => { b.disabled = !c.log.length; });
    if (scroll) { const s = $('#chatScroll'); if (s) s.scrollTop = s.scrollHeight; }
    fitEmpty(); updSize();
  }
  // the empty-chat picture shrinks when the window is short
  function fitEmpty() { const e = $('.lp-chatempty'), s = $('#chatScroll'); if (!e || !s) return; const sm = s.clientHeight < 400; e.classList.toggle('sm', sm); const im = $('ui5-illustrated-message', e); if (im) im.design = sm ? 'Spot' : 'Dialog'; }
  function drawPending() { const el = $('#chatFiles'); if (el) el.innerHTML = pendingHtml(); updSize(); }
  function updSize() {
    const el = $('#chatSize'); if (!el) return;
    const n = sizeNow(); const over = n > LIMIT;
    el.innerHTML = `<span class="muted">Message Size</span><ui5-icon name="message-information" title="Size of the request sent to the model: your message, attached files, the chat context and the messages kept by Context History. The limit is 5.00 MB."></ui5-icon><span class="muted">:</span> <span class="${over ? 'over' : ''}">${LP.bytes(n)}/5.00 MB</span>`;
    const ta = $('#chatIn'); const send = $('.lp-inrow .send');
    if (send) { send.disabled = busy || over || !(ta && ta.value.trim()) && !(U.pending || []).length; send.tooltip = over ? 'The request is larger than 5.00 MB. Remove files or lower the Context History.' : 'Send'; }
  }
  function wire() {
    const ta = $('#chatIn'); if (!ta) return;
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 168) + 'px'; };
    ta.addEventListener('input', () => { U.chatDraft = ta.value; grow(); updSize(); });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    ta.addEventListener('paste', e => { const fl = [...(e.clipboardData && e.clipboardData.files || [])]; if (fl.length) { e.preventDefault(); addFiles(fl); } });
    const fin = $('#chatFile');
    $('.lp-inrow .att').addEventListener('click', () => fin.click());
    fin.addEventListener('change', () => { addFiles([...fin.files]); fin.value = ''; });
    $('.lp-inrow .send').addEventListener('click', () => send());
    grow(); updSize();
    const s = $('#chatScroll'); if (s) s.scrollTop = s.scrollHeight;
    fitEmpty();
    $$('ui5-message-strip.lp-disc').forEach(ms => ms.addEventListener('close', () => { U.discClosed = true; ms.remove(); }));
  }
  function addFiles(list) {
    const m = cur();
    list.forEach(f => {
      const img = /^image\/(png|jpeg|gif|webp)$/.test(f.type), pdf = f.type === 'application/pdf';
      if ((img && !m.inputs.includes('Image')) || (pdf && !m.inputs.includes('PDF')) || (!img && !pdf)) { toast(`${f.name}: ${m.label} accepts ${[m.inputs.includes('Image') ? 'images (PNG, JPEG, GIF, WebP)' : '', m.inputs.includes('PDF') ? 'PDF files' : ''].filter(Boolean).join(' and ') || 'text only'}`); return; }
      const r = new FileReader();
      r.onload = () => { const id = uid('f'); FILES[id] = r.result; U.pending = (U.pending || []).concat({ id, name: f.name, type: f.type, size: f.size }); drawPending(); };
      r.readAsDataURL(f);
    });
  }

  /* ---------- send, stream, copy, clear, download ---------- */
  function send() {
    const c = chat(); const ta = $('#chatIn'); if (!ta || busy) return;
    const text = ta.value.trim(); const fl = U.pending || [];
    if (!text && !fl.length) return;
    if (sizeNow() > LIMIT) { toast('The request is larger than 5.00 MB. Remove files or lower the Context History.'); return; }
    const m = cur();
    const past = historyFor(c, c.history - 1); const hist = past.map(x => ({ role: x.t, content: x.text })); const withUrl = f => Object.assign({ url: FILES[f.id] }, f); const filesOf = a => a.flatMap(x => (x.files || []).map(withUrl)); const older = turns(c).slice(0, turns(c).length - past.length);
    c.log.push({ t: 'user', text, files: fl.map(f => ({ id: f.id, name: f.name, type: f.type, size: f.size })), at: now() });
    if (window.PR) PR.emit('chat-msg', { rg: ai().rg, model: m.key, files: fl.length, images: fl.filter(f => /^image\//.test(f.type)).length, text: text.slice(0, 300), turn: c.log.filter(x => x.t === 'user').length });
    U.pending = []; U.chatDraft = ''; ta.value = ''; ta.style.height = 'auto'; drawPending();
    const refused = LP.modelRefused(LP.orchDeployment(), m.id, m.version);
    if (refused) { c.log.push({ t: 'error', text: `400 - Request Body: ${refused} The orchestration deployment of this resource group restricts the models (modelFilterList).`, at: now() }); save(); drawLog(); return; }
    const sys = ctxMsgs(c).filter(x => x.role === 'system').map(x => x.content).join('\n');
    const r = FakeLLM.reply(text, { model: m.key, system: sys, history: hist, files: fl.map(withUrl), seen: filesOf(past), lost: filesOf(older), older: older.map(x => ({ role: x.t, content: x.text })), size: c.history, context: ctxMsgs(c) });
    const l = ModelParams.limit(m, paramVals(c.params, m), r.text, [sys, ...hist.map(x => x.content), text].join('\n'));
    const a = { t: 'assistant', text: l.text, at: now(), model: m.key, usage: ModelParams.usage(r.promptTokens, l.cut ? Math.round(l.text.length / 4) : r.responseTokens, l.think) }; if (l.cut) a.cut = true;
    busy = true; c.log.push(a); save();
    drawLog();
    const el = $$('#chatLog .lp-msg.a').pop(); const bub = el && $('.bub', el);
    if (!bub) { busy = false; return; }
    const done = () => { busy = false; if (bub.isConnected) bub.innerHTML = bubHtml(a); updSize(); };
    bub.innerHTML = '<span class="lp-typing"><i></i><i></i><i></i></span>';
    const streamOn = c.stream && m.stream;
    setTimeout(() => {
      if (!bub.isConnected) { busy = false; return; }
      if (!streamOn) { done(); return; }
      const parts = a.text.split(/(\s+)/); let i = 0;
      const tick = () => { if (!bub.isConnected) { busy = false; return; } i = Math.min(parts.length, i + 3 + Math.floor(Math.random() * 4)); bub.innerHTML = md(parts.slice(0, i).join('')); const s = $('#chatScroll'); if (s) s.scrollTop = s.scrollHeight; if (i < parts.length) setTimeout(tick, 45); else done(); };
      tick();
    }, streamOn ? 450 : 1100);
  }
  function copyMsg(x) { copy(x.text || (x.files || []).map(f => f.name).join(', ')); }
  function clearChat() { const c = chat(); c.log.forEach(x => (x.files || []).forEach(f => { delete FILES[f.id]; })); c.log = []; busy = false; commit('Chat history cleared'); }
  function download() {
    const c = chat(); const m = cur();
    const data = { model: { name: m.id, version: m.version }, parameters: paramVals(c.params, m), stream: !!(c.stream && m.stream), context_history: c.history,
      chat_context: ctxMsgs(c), messages: c.log.filter(x => x.t !== 'switch').map(x => x.t === 'switch' ? null : x.t === 'user' && (x.files || []).length
        ? { role: 'user', content: [...(x.text ? [{ type: 'text', text: x.text }] : []), ...x.files.map(f => /^image\//.test(f.type) ? { type: 'image_url', image_url: { url: FILES[f.id] || `(${f.name}: not kept after a page reload)` } } : { type: 'file', file: { filename: f.name, file_data: FILES[f.id] || '' } })] }
        : { role: x.t === 'error' ? 'error' : x.t, content: x.text }) };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `chat_${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '_')}.json`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    toast('Chat downloaded as JSON');
  }
  // a model change shows a divider; a change from a model that takes images or PDFs to one that doesn't starts a new chat
  function switchModel(c, to) {
    const from = model(c.model); if (from.key === to.key) return;
    c.model = to.key; c.params = {}; if (!to.stream) c.stream = false; else if (!from.stream) c.stream = true;
    if (!c.log.length) return;
    if (media(from) && !media(to)) { c.log.forEach(x => (x.files || []).forEach(f => { delete FILES[f.id]; })); c.log = []; toast(`New chat started: ${to.label} does not accept images or PDFs`); return; }
    c.log.push({ t: 'switch', from: from.label, to: to.label, at: now() });
  }

  /* ---------- Configure Chat Settings (Model Settings, Chat Context) and Model Selection ---------- */
  function settings() {
    const c = chat(); const od = LP.orchDeployment();
    const v = { model: c.model, params: Object.assign({}, c.params), stream: c.stream, history: c.history, ctx: c.ctx.map(x => Object.assign({}, x)), vars: JSON.parse(JSON.stringify(c.vars || {})) };
    let tab = 'model', picking = false;
    const { d, close } = dialogShell('Configure Chat Settings', 'wide'); d.classList.add('lp-cs');
    const names = () => LP.vars(v.ctx.map(x => x.content).join('\n'));
    const sizeCtx = () => v.ctx.reduce((s, x) => s + byteLen(x.content), 0);
    const modelTab = () => {
      const m = model(v.model); const ps = paramsFor(m, v.params); const vals = paramVals(v.params, m);
      return `<div class="cs-pad"><div class="cs-lbl">Selected Model</div>
          <ui5-input class="cs-model" value="${esc(m.id)}" title="${esc(mLabel(m))}" accessible-name="Selected Model"><ui5-icon slot="icon" name="value-help" interactive class="vh" title="Select Model"></ui5-icon></ui5-input>
          <div class="cs-mver">${esc(m.label)} · Version ${esc(m.version)} · ${esc(m.provider)}</div></div>
        <div class="cs-sep"></div>
        <div class="cs-pad"><div class="cs-ph"><b>Parameters (${ps.length + (m.stream ? 1 : 0)})</b><span class="grow"></span><ui5-button design="Transparent" icon="reset" tooltip="Reset to Default Values" class="preset"></ui5-button></div>
          <div class="cs-grid">${ps.map(p => p.options
            ? `<div class="cs-p"><ui5-label show-colon>${esc(p.l)}</ui5-label><ui5-select data-k="${p.k}" accessible-name="${esc(p.l)}">${p.options.map(o => `<ui5-option value="${o}" ${vals[p.k] === o ? 'selected' : ''}>${o}</ui5-option>`).join('')}</ui5-select></div>`
            : `<div class="cs-p"><ui5-label show-colon title="${esc(p.k)}">${esc(p.l)}</ui5-label><ui5-slider data-k="${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${vals[p.k]}" show-tooltip editable-tooltip accessible-name="${esc(p.l)}"></ui5-slider><div class="cs-mm"><span>${fmtP(p, p.min)}</span><span class="cs-cur" data-k="${p.k}">${fmtP(p, vals[p.k])}</span><span>${fmtP(p, p.max)}</span></div></div>`).join('')}</div>
          <div class="cs-p cs-stream"><ui5-label show-colon>Streaming Response</ui5-label><ui5-switch class="sw" ${v.stream && m.stream ? 'checked' : ''} ${m.stream ? '' : 'disabled title="This model does not support streaming"'} accessible-name="Streaming Response"></ui5-switch></div>
        </div>`;
    };
    const varsHtml = () => { const ns = names(); return `<div class="cs-h cs-vh">Variable Definitions (${ns.length})</div>
        <table class="cs-vars"><thead><tr><th>Name</th><th>Current Value</th><th>Default Value</th></tr></thead><tbody>${ns.length ? ns.map(n => `<tr><td><span class="mono">${esc(n)}</span></td>
          <td><ui5-input data-v="${esc(n)}" data-f="cur" value="${esc((v.vars[n] || {}).cur || '')}" accessible-name="Current value of ${esc(n)}"></ui5-input></td>
          <td><ui5-input data-v="${esc(n)}" data-f="def" value="${esc((v.vars[n] || {}).def || '')}" accessible-name="Default value of ${esc(n)}"></ui5-input></td></tr>`).join('') : '<tr><td colspan="3" class="cs-novars">No variables defined yet.</td></tr>'}</tbody></table>`; };
    const ctxTab = () => `<div class="cs-pad">
        <div class="cs-h">Context History</div>
        <div class="cs-hint">Set the number of most recent messages sent to the model.</div>
        <ui5-slider class="hist" min="1" max="20" step="1" value="${v.history}" show-tickmarks show-tooltip editable-tooltip accessible-name="Context History"></ui5-slider>
        <div class="cs-mm"><span>1</span><span class="cs-cur hcur">${v.history}</span><span>20</span></div>
        <div class="cs-mh"><b>Messages (${v.ctx.length})</b><span class="cs-size"><span class="dot" title="Size of the chat context. It is sent to the model with every chat message. The limit is 2.50 MB.">Message Size:</span> <span class="csz">${LP.bytes(sizeCtx())}/2.50 MB</span></span><span class="grow"></span>
          <ui5-button design="Emphasized" class="tpl">Select Template</ui5-button><ui5-button design="Transparent" icon="add" tooltip="Add Message" class="addm"></ui5-button></div>
        <div class="cs-hint">Create placeholders in your prompt by surrounding them with two curly brackets and preceding the variable name with a question mark. For example, {{?template-variable_name1}}. Real values can be defined during inference, otherwise the default value will be used.</div>
        ${v.ctx.map((x, i) => `<div class="cs-msg" data-i="${i}"><div class="cs-mbar"><ui5-segmented-button class="role" items-fit-content accessible-name="Role">${['user', 'assistant', 'system'].map(r => `<ui5-segmented-button-item data-r="${r}" ${x.role === r ? 'selected' : ''}>${r[0].toUpperCase() + r.slice(1)}</ui5-segmented-button-item>`).join('')}</ui5-segmented-button><span class="grow"></span>
            <ui5-button design="Transparent" icon="syntax" tooltip="Add Variable" class="addv"></ui5-button><ui5-button design="Transparent" icon="delete" tooltip="Delete Message" class="delm" ${v.ctx.length < 2 ? 'disabled' : ''}></ui5-button></div>
          <ui5-textarea class="mtext" placeholder="Enter your prompt message here ..." rows="3" growing growing-max-lines="10" value="${esc(x.content)}" accessible-name="Message ${i + 1}"></ui5-textarea></div>`).join('')}
        <div id="csVars">${varsHtml()}</div></div>`;
    const read = () => {
      $$('ui5-slider[data-k]', d).forEach(s => { v.params[s.dataset.k] = +s.value; });
      $$('ui5-select[data-k]', d).forEach(s => { v.params[s.dataset.k] = s.selectedOption ? s.selectedOption.value : v.params[s.dataset.k]; });
      const sw = $('ui5-switch.sw', d); if (sw && !sw.disabled) v.stream = sw.checked;
      const h = $('ui5-slider.hist', d); if (h) v.history = +h.value;
      $$('.cs-msg', d).forEach(row => { const x = v.ctx[+row.dataset.i]; if (x) x.content = $('ui5-textarea', row).value; });
      $$('ui5-input[data-v]', d).forEach(i => { const n = i.dataset.v; v.vars[n] = v.vars[n] || {}; v.vars[n][i.dataset.f] = i.value; });
    };
    const draw = () => {
      $$('[slot="header"]', d).forEach(x => x.remove());
      d.classList.toggle('mb-dlg', picking); d.classList.toggle('lp-cs', !picking);
      if (picking) {
        const st = U.chatPick = U.chatPick || LP.newModelState({ open: { cap: false, in: true, host: true, prov: false, acc: false, other: true } });
        const extra = `<div class="mb-od"><ui5-label show-colon wrapping-type="None" title="Orchestration Deployment ID">Orchestration Deployment ID</ui5-label><ui5-input readonly value="${esc(od ? od.id : '')}"><ui5-icon slot="icon" name="copy" interactive class="odcp" title="Copy"></ui5-icon></ui5-input></div>`;
        const b = LP.modelBrowser(st, { base: MODELS.filter(x => x.orch && x.caps.includes('Text Generation')), extraFilters: extra, selected: x => x.key === v.model,
          pick: x => { if (x.key !== v.model) { v.model = x.key; v.params = {}; v.stream = !!x.stream; } picking = false; draw(); } });
        d.innerHTML = `<div slot="header" class="lp-pickhd"><ui5-button design="Transparent" icon="navigation-left-arrow" tooltip="Back" class="back"></ui5-button><h2>Model Selection</h2></div>
          <div class="dlg-content">${b.html}</div><div slot="footer" class="dlg-foot"><ui5-button design="Transparent" class="cl">Cancel</ui5-button></div>`;
        $('.back', d).addEventListener('click', () => { picking = false; draw(); });
        $('.cl', d).addEventListener('click', () => { picking = false; draw(); });
        const cp = $('.odcp', d); if (cp) cp.addEventListener('click', () => copy(od ? od.id : ''));
        b.after(); return;
      }
      d.innerHTML = `<div slot="header" class="cs-hd"><h2>Configure Chat Settings</h2><ui5-tabcontainer class="cs-tabs" collapsed fixed>
          <ui5-tab text="Model Settings" data-t="model" ${tab === 'model' ? 'selected' : ''}></ui5-tab><ui5-tab text="Chat Context" data-t="ctx" ${tab === 'ctx' ? 'selected' : ''}></ui5-tab></ui5-tabcontainer></div>
        <div class="dlg-content cs-body"><div class="cs-panel">${tab === 'model' ? modelTab() : ctxTab()}</div></div>
        <div slot="footer" class="dlg-foot"><ui5-button class="rs">Reset</ui5-button><ui5-button design="Emphasized" class="ok">Save</ui5-button><ui5-button design="Transparent" class="no">Cancel</ui5-button></div>`;
      $('.cs-tabs', d).addEventListener('tab-select', e => { read(); tab = e.detail.tab.dataset.t; draw(); });
      const vh = $('.vh', d); if (vh) vh.addEventListener('click', () => { read(); picking = true; draw(); });
      const cm = $('.cs-model', d); if (cm) { cm.addEventListener('keydown', e => { if (e.key === 'F4' || (e.altKey && e.key === 'ArrowDown')) { read(); picking = true; draw(); } else if (e.key !== 'Tab') e.preventDefault(); }); cm.addEventListener('input', () => { cm.value = model(v.model).id; }); }
      const pr = $('.preset', d); if (pr) pr.addEventListener('click', () => { v.params = {}; draw(); });
      $$('ui5-select[data-k]', d).forEach(s => s.addEventListener('change', () => { read(); draw(); })); // another effort can bring or take away the temperature
      $$('ui5-slider[data-k]', d).forEach(s => s.addEventListener('input', () => { const p = paramsFor(model(v.model), v.params).find(x => x.k === s.dataset.k); const t = $(`.cs-cur[data-k="${s.dataset.k}"]`, d); if (p && t) t.textContent = fmtP(p, s.value); }));
      const h = $('ui5-slider.hist', d); if (h) h.addEventListener('input', () => { $('.hcur', d).textContent = h.value; });
      $$('.cs-msg', d).forEach(row => {
        const i = +row.dataset.i; const x = v.ctx[i];
        $('ui5-segmented-button', row).addEventListener('selection-change', e => { x.role = e.detail.selectedItems[0].dataset.r; });
        const tx = $('ui5-textarea', row);
        tx.addEventListener('input', () => { x.content = tx.value; redrawVars(); });
        $('.addv', row).addEventListener('click', () => { read(); const used = names(); let k = 1; while (used.includes(`input_variable_${k}`)) k++; x.content = (x.content ? x.content + (/\s$/.test(x.content) ? '' : ' ') : '') + `{{?input_variable_${k}}}`; draw(); });
        $('.delm', row).addEventListener('click', () => { read(); v.ctx.splice(i, 1); draw(); });
      });
      const am = $('.addm', d); if (am) am.addEventListener('click', () => { read(); const last = v.ctx[v.ctx.length - 1]; v.ctx.push({ role: last && last.role === 'user' ? 'assistant' : 'user', content: '' }); draw(); });
      const tp = $('.tpl', d); if (tp) tp.addEventListener('click', () => { read(); LP.pickTemplate(t => { v.ctx = t.messages.map(x => ({ role: x.role, content: x.content })); (t.defaults ? Object.entries(t.defaults) : []).forEach(([n, val]) => { v.vars[n] = Object.assign(v.vars[n] || {}, { def: val }); }); draw(); }); });
      $('.rs', d).addEventListener('click', () => { Object.assign(v, { params: {}, stream: !!model(v.model).stream, history: 5, ctx: [{ role: 'user', content: '' }], vars: {} }); draw(); });
      $('.no', d).addEventListener('click', close);
      $('.ok', d).addEventListener('click', () => {
        read();
        if (sizeCtx() > CTX_LIMIT) { toast('The chat context is larger than 2.50 MB.'); return; }
        const to = model(v.model); switchModel(c, to);
        const ps = paramsFor(to, v.params); c.params = {}; ps.forEach(p => { if (v.params[p.k] != null && v.params[p.k] !== p.def) c.params[p.k] = v.params[p.k]; });
        c.stream = !!(v.stream && to.stream); c.history = v.history; c.ctx = v.ctx.length ? v.ctx : [{ role: 'user', content: '' }];
        const keep = names(); c.vars = {}; keep.forEach(n => { if (v.vars[n]) c.vars[n] = v.vars[n]; });
        close(); commit();
      });
    };
    const redrawVars = () => {
      const box = $('#csVars', d); if (!box) return;
      $$('ui5-input[data-v]', d).forEach(i => { const n = i.dataset.v; v.vars[n] = v.vars[n] || {}; v.vars[n][i.dataset.f] = i.value; });
      const before = box.dataset.names || ''; const now2 = names().join('|');
      if (before !== now2) { box.innerHTML = varsHtml(); box.dataset.names = now2; }
      const cz = $('.csz', d); if (cz) { const n = sizeCtx(); cz.textContent = `${LP.bytes(n)}/2.50 MB`; cz.classList.toggle('over', n > CTX_LIMIT); }
    };
    draw();
  }
  LP.discStrip = disclaimer; LP.createOrch = createOrch; LP.paramVals = paramVals; LP.fmtP = fmtP;
})();
