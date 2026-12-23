/* Joule Studio: workflows that people call in a conversation.
   A deployed workflow with a webhook answers a message that has its name: "@Refund Desk Hello, my lamp is broken …". The message
   becomes the JSON body of the webhook, and the answer of the workflow becomes the answer in the chat. Between the two a person
   may have to decide, so an answer can come much later. */
'use strict';
window.JWC = (function () {
  const N = N8N; const st = () => JWF.st(); const emit = (t, d) => { if (window.PR) PR.emit(t, d); }; const low = t => String(t || '').toLowerCase(); const cut = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t); const watchers = [];

  /* ---------- which workflow a message is for ---------- */
  // a workflow behind a hook expects the data of an agent, so people cannot call it here
  const of = s => { const e = (s.live || {}).ext || {}; const hooks = [...(e.pre || []), ...(e.post || [])].map(h => h.wf); return JWF.callable(s).filter(n => !hooks.includes(n)); };
  // a solution that has nothing else to talk to is called by its own name, otherwise the workflow has to be named
  const list = () => st().solutions.flatMap(s => { const l = of(s); const talks = s.assets.some(a => /^(AI Agent|Agent Extension)$/.test(a.kind)); return l.map(n => ({ s, name: n, label: l.length === 1 && !talks ? s.name : n })); });
  const find = text => {
    const t = low(text); const agents = st().solutions.filter(s => s.status === 'Deployed' && JWR.agentOf(s)).flatMap(s => [s.name, JWR.agentOf(s).name]).map(low).filter(n => t.includes(n));
    return list().filter(w => [w.label, w.name].some(n => t.includes(low(n))) && !agents.some(n => n.includes(low(w.label)))).sort((x, y) => y.label.length - x.label.length)[0] || null;
  };

  /* ---------- the message as JSON for the webhook ---------- */
  const TEXT = /^(text|message|question|mail|prompt|request|query|input|summary|description|content|msg)$/i; const WHO = /^(from|user|e?mail_?from|email|sender|requester|requestor)$/i; const quote = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // what the user wrote for the workflow, without its name in front
  const rest = (w, text) => [w.label, w.name].reduce((t, n) => t.replace(new RegExp(`^\\s*(?:please\\s+)?(?:(?:ask|start|run|call|trigger|use)\\s+)?(?:the\\s+)?@?${quote(n)}(?:\\s+workflow)?\\s*(?:[:,-]|(?:to|with|for|and)\\b)?\\s*`, 'i'), ''), text).trim();
  // fields of the body that the nodes of the workflow use, for example $json.body.text
  const reads = wf => [...new Set([...N.toJson(wf).matchAll(/\bbody(?:\??\.|\[\\?["'])([A-Za-z_]\w*)/g)].map(m => m[1]))];
  const value = (k, old, text) => {
    if (TEXT.test(k)) return text; if (WHO.test(k)) return S.me.email; if (/^(subject|title)$/i.test(k)) return cut(text.split(/\s+/).slice(0, 8).join(' '), 60); if (/^source$/i.test(k)) return 'chat';
    if (/company_?code/i.test(k)) return (/company code\s*(\d{4})/i.exec(text) || [])[1]; if (/days/i.test(k)) { const m = /(more than|over|above)?\s*(\d+)\s*days?/i.exec(text); return m ? +m[2] + (m[1] ? 1 : 0) : old; }
    if (/amount|total|price/i.test(k)) { const m = N.money(text)[0]; return m ? m.v : undefined; } if (/order/i.test(k)) return (/\bSO-\d+\b|\b45\d{8}\b/i.exec(text) || [])[0]; return undefined;
  };
  // the test messages of the workflow show which fields its body has
  const shapeOf = w => { const l = JWW.samples(w.s, w.name).map(x => x.body).filter(N.isObj); const txt = b => Object.keys(b).some(k => TEXT.test(k)); return l.find(b => b.source === 'chat') || l.find(b => txt(b) && Object.keys(b).some(k => WHO.test(k))) || l.find(txt) || l[0] || { text: '' }; };
  function bodyOf(w, text) {
    const i = text.indexOf('{'); const j = text.lastIndexOf('}'); if (i >= 0 && j > i) { try { const o = JSON.parse(text.slice(i, j + 1)); if (N.isObj(o)) return o; } catch (e) { /* the braces belong to the text */ } }
    const shape = shapeOf(w); const t = rest(w, text); const out = {}; [...new Set([...Object.keys(shape), ...reads(JWF.liveFlow(w.s, w.name) || { nodes: [], connections: {} })])].forEach(k => { const v = value(k, shape[k], t); if (v !== undefined) out[k] = v; }); return out;
  }

  /* ---------- the answer of the webhook as text ---------- */
  const title = k => { const t = k.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); }; const word = v => (v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'yes' : 'no') : typeof v === 'object' ? `\`${cut(JSON.stringify(v), 120)}\`` : String(v).replace(/\s*\n+\s*/g, ' '));
  const table = l => { const cols = [...new Set(l.slice(0, 20).flatMap(o => Object.keys(o)))].slice(0, 6); return `| ${cols.map(title).join(' | ')} |\n|${cols.map(() => '---').join('|')}|\n${l.slice(0, 20).map(o => `| ${cols.map(c => word(o[c]).replace(/\|/g, '/')).join(' | ')} |`).join('\n')}${l.length > 20 ? `\n\n${l.length - 20} more rows are in the execution.` : ''}`; };
  const rows = v => Array.isArray(v) && v.length > 0 && v.every(N.isObj); const HTML = /<(p|br|b|strong|ul|ol|table|div|span|h\d|i|em)\b/i; const MAIN = ['message', 'text', 'answer', 'reply', 'output', 'result', 'summary'];
  function tell(out, label) {
    const b = out.body; if (out.status >= 400) { const o = N.isObj(b) ? b : {}; return { md: `The workflow **${label}** did not finish${o.node ? `, because the node **${o.node}** failed` : ''}: ${o.detail || o.message || `status ${out.status}`}`, ok: false }; }
    if (out.silent || b === undefined || b === null || b === '') return { md: `The workflow **${label}** is done. It sent no answer.`, ok: true }; if (typeof b !== 'object') return HTML.test(b) ? { md: '', html: JWF.clean(String(b)), ok: true } : { md: String(b), ok: true };
    if (rows(b)) return { md: b.length > 1 ? table(b) : tell({ status: 200, body: b[0] }, label).md, ok: true }; if (Array.isArray(b)) return { md: b.length ? b.map(v => `- ${word(v)}`).join('\n') : 'The answer is an empty list.', ok: true };
    const k = MAIN.find(q => typeof b[q] === 'string' && b[q].trim()); const more = Object.entries(b).filter(([q, v]) => q !== k && q !== 'html' && v !== '' && v !== null && v !== undefined && !(Array.isArray(v) && !v.length)); const said = k ? b[k] : ''; const list2 = more.filter(q => !rows(q[1])).map(([q, v]) => `- **${title(q)}:** ${word(v)}`).join('\n');
    return { md: [HTML.test(said) ? '' : said, list2, ...more.filter(q => rows(q[1])).map(([q, v]) => `**${title(q)}**\n\n${table(v)}`)].filter(Boolean).join('\n\n'), html: [HTML.test(said) ? said : '', typeof b.html === 'string' ? b.html : ''].filter(Boolean).map(JWF.clean).join(''), ok: true };
  }

  /* ---------- a message of a conversation that a workflow answers ----------
     m.wf: {run (id of the execution), sol, name, where 'conv' | 'joule', text} */
  const urlOf = m => `#/joule-studio/develop/${m.wf.sol}/manage/runs/${encodeURIComponent(m.wf.name)}/${m.wf.run}`;
  const done = (m, out) => {
    const s = JWF.sol(m.wf.sol) || {}; const r = JWF.rec(m.wf.run); const x = tell(out, m.agent); const ran = r ? Object.entries(r.ex.run).flatMap(([n, l]) => l.slice(0, 1).map(q => ({ t: n, ms: q.ms, st: q.st === 'error' ? 'failed' : '', at: q.t || 0 }))).sort((a, b) => a.at - b.at) : [];
    m.done = 1; m.md = x.md; m.html = x.html || ''; m.to = r ? { h: urlOf(m), t: 'Show Execution' } : null; m.src = { flow: m.agent, sol: m.wf.sol, steps: [{ t: 'Understand request', ms: 110 }, { t: `Call the workflow ${m.agent} (webhook)`, ms: 60 }, ...ran.map(q => ({ t: q.t, ms: q.ms, st: q.st })), { t: 'Compose answer', ms: 90 }] };
    emit('jw-try', { sol: s.name || '', prof: s.prof, text: cut(m.wf.text, 300), tools: [], reply: cut(m.md || m.html, 600), live: true, where: m.wf.where, ok: x.ok, wf: m.wf.name });
  };
  function say(w, msgs, text, where) {
    const m = { r: 'a', t: '', md: '', agent: w.label, wf: { run: 0, sol: w.s.id, name: w.name, where, text } }; msgs.push(m); const shape = shapeOf(w);
    if (!rest(w, text) && Object.keys(shape).some(k => TEXT.test(k))) { m.done = 1; m.md = `**${w.label}** is an n8n workflow. Write your message for it behind the name, for example:\n\n> @${w.label} ${cut(String(shape[Object.keys(shape).find(k => TEXT.test(k))]).replace(/\s+/g, ' '), 160)}`; m.src = { flow: w.label, sol: w.s.id, steps: ['Understand request', 'Compose answer'] }; return m; }
    const r = JWF.start(w.s, w.name, { body: bodyOf(w, text), by: S.me.email, label: where === 'joule' ? 'Joule' : 'Conversations' }); m.wf.run = r.id; if (r.out) done(m, r.out); return m;
  }
  const places = () => [...st().convs.flatMap(c => c.msgs), ...((typeof Joule !== 'undefined' && Joule.msgs) || [])]; let timer = 0; const seen = new Set();
  const paint = m => { seen.add(m); if (!timer) timer = setTimeout(() => { timer = 0; const l = [...seen]; seen.clear(); l.forEach(q => watchers.forEach(f => f(q))); }, 90); };
  JWF.on.push((type, r) => { if (!/^(step|wait|answer)$/.test(type) || !r.live) return; const m = places().find(q => q.wf && !q.done && q.wf.run === r.id); if (!m) return; if (r.out) { done(m, r.out); save(); } paint(m); });

  const line = JWA.line; const taskOf = r => (r.ex.status === 'waiting' ? JWF.taskOf((r.ex.hold || {}).task) : null);
  // the workflow has not answered yet. A run that is gone cannot answer any more
  const waits = m => { if (!m.wf || m.done) return false; const r = JWF.rec(m.wf.run); if (r && !r.out) return true; done(m, r ? r.out : { status: 500, body: { message: 'the execution was deleted' } }); return false; };
  const view = m => {
    const r = JWF.rec(m.wf.run); const k = taskOf(r); const h = r.ex.hold || {}; const now1 = Object.entries(r.ex.run).filter(([, l]) => l.some(q => q.st === 'running')).map(q => q[0]).pop(); const who = k ? [...(k.users || []), ...(k.groups || [])].map(q => `<b>${esc(q)}</b>`).join(', ') : '';
    const show = `<a class="jw-lnk" href="${urlOf(m)}">Show Execution</a>`; const wait = r.ex.status === 'waiting';
    return `<div class="jwc-run">${line('process', 'ok', `${esc(m.agent)} · execution #${r.id}`)}${wait ? '' : line('refresh', 'run', now1 ? `Running the node <b>${esc(now1)}</b>` : 'The workflow is running')}</div>${wait ? `<div class="jwc-wait"><ui5-icon name="pending"></ui5-icon><div><b>${k ? 'Waiting for an approval' : 'Waiting'}</b><p>${k ? `The task “${esc(k.subject)}” is with ${who}. The workflow goes on after the decision, and its answer appears here.` : h.until ? `The workflow goes on at ${esc(new Date(h.until).toLocaleTimeString('en-GB'))}.` : 'The workflow goes on when another system calls it.'}</p><div class="jwc-waitf">${k ? `<ui5-button design="Emphasized" class="jwcTask" data-cb="${cb(() => JWF.openTask(k.id))}">Open Task</ui5-button>` : ''}${show}</div></div></div>` : ''}`;
  };
  // the panel of Joule: drawn again when the workflow waits or has answered. What the user types stays
  watchers.push(m => { if (typeof Joule === 'undefined' || !Joule.open || !(Joule.msgs || []).includes(m) || !(m.done || (JWF.rec(m.wf.run) || { ex: {} }).ex.status === 'waiting')) return; const v = ($('#jIn') || {}).value || ''; Joule.draw(); if (v && $('#jIn')) $('#jIn').value = v; });
  return { of, list, find, rest, bodyOf, tell, say, waits, view, watchers };
})();
