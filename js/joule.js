/* Joule (dummy): a floating Joule panel used in the cockpit, SAP Build and Work Zone sites, a full-page Joule chat,
   Joule Work and the new Joule Studio are in jw-work.js / jw-dev.js. Joule answers with simple keyword rules, not a real model. */
'use strict';

const Joule = {
  open: false, ctx: null, msgs: [],
  fab(ctx) {
    this.ctx = ctx;
    // Joule opens from the shell bar's Joule button (top right), as in the real products
    this.draw();
  },
  hide() { $('.joule-panel')?.remove(); this.open = false; },
  // the new-chat button also clears open questions of skills (missing inputs, confirmations)
  chips() {
    if (this.ctx === 'cockpit') return ['Show my subaccounts', 'Add alex.admin@example.com to subaccount LeaveApp-Dev', 'Which entitlements does AI-Dev have?', 'What can you do?'];
    const caps = Joule.capabilities().filter(c => c.direct !== false).slice(0, 2).map(c => c.kind === 'Joule Skill' ? `Run ${c.name}` : `Ask ${c.name}`);
    return ['What is my leave balance?', ...caps, 'What can you do?'];
  },
  bodyHtml(full) {
    const m = this.msgs.length ? this.msgs : [{ r: 'a', t: `Hi ${S.me.name}, I'm Joule. How can I help?` }];
    return `<div class="msgs" id="jMsgs">${m.map(x => x.agent ? this.agentHtml(x) : x.r === 'sys' ? `<div class="msg sys">${esc(x.t)}</div>` : (x.r !== 'u' && !x.t && x.html && /js-(bub|card)/.test(x.html) ? `<div class="msg a js-raw">${x.html}</div>` : `<div class="msg ${x.r === 'u' ? 'u' : 'a'}">${esc(x.t)}${x.html ? `<div class="cardlike">${x.html}</div>` : ''}</div>`)).join('')}</div>
      <div class="chips">${this.chips().map(c => `<a data-cb="${cb(() => this.send(c))}">${esc(c)}</a>`).join('')}</div>
      <div class="inp"><input id="jIn" placeholder="Message Joule…" data-enter="${cb(el => this.send(el.value))}">${btn('➤', () => this.send($('#jIn').value), 'primary')}</div><div class="small muted" style="text-align:center;padding:0 0 6px">Joule uses AI. Verify results. (Dummy rules here.)</div>`;
  },
  draw() {
    const h = location.hash; const fullPage = h === '#/joule' || h.startsWith('#/joule/') || h.startsWith('#/joule-studio/');
    if (fullPage) { render(); return; }
    let p = $('.joule-panel');
    if (!this.open) { p?.remove(); return; }
    if (!p) { p = document.createElement('div'); p.className = 'joule-panel'; document.body.appendChild(p); }
    p.innerHTML = `<header>◆ Joule <span class="small" style="opacity:.8;margin-left:6px">${esc({ cockpit: 'in BTP cockpit', build: 'in SAP Build', site: 'in your site' }[this.ctx] || '')}</span><button data-cb="${cb(() => { this.msgs = []; this.jconv = {}; this.draw(); })}" title="New chat">⟲</button><button data-cb="${cb(() => { this.open = false; this.draw(); })}">✕</button></header><div class="chat" style="flex:1;min-height:0">${this.bodyHtml()}</div>`;
    SB.joule.down('#jMsgs', p); $('#jIn', p)?.focus();
  },
  say(t, html) { this.msgs.push({ r: 'a', t, html }); },
  // the answer of an agent from Joule Studio, or the line that it still works
  agentHtml(m) {
    if (JWR.waits(m)) return `<div class="msg a">${JWA.pending(m.agent)}</div>`; if (m.wf) return this.flowHtml(m); const tools = ((m.src || {}).steps || []).map(s => /^execute_tool (.+)/.exec(s.t || '')).filter(Boolean).map(r => r[1]);
    return `<div class="msg a"><div class="jw-md">${JW.md(m.md)}</div><div class="small muted">Agent invoked over A2A: ${esc((m.src || {}).agent || m.agent)}${tools.length ? ` · ${[...new Set(tools)].map(esc).join(', ')}` : ''}</div></div>`;
  },
  // a workflow from Joule Studio. While it waits for a decision, the message has a link to the task
  flowHtml(m) { return `<div class="msg a">${JWC.waits(m) ? JWC.view(m) : `${m.md ? `<div class="jw-md">${JW.md(m.md)}</div>` : ''}${m.html ? `<div class="cardlike">${m.html}</div>` : ''}<div class="small muted">Workflow called through the Agent Gateway: ${esc(m.wf.name)}${m.to ? ` · <a href="${m.to.h}">${esc(m.to.t)}</a>` : ''}</div>`}</div>`; },
  askAgent(s, text, mem) { const msgs = this.msgs; JWR.say(s, msgs, text, { live: true, mem, where: 'joule' }, () => { if (this.msgs === msgs) this.draw(); }); },
  capabilities() {
    const out = [];
    S.build.projects.filter(p => p.type === 'Joule Agent and Skill' && (p.versions || []).some(v => v.state === 'Deployed')).forEach(p => p.artifacts.filter(a => a.kind === 'Joule Skill' || a.kind === 'Joule Agent').forEach(a => out.push(Object.assign({ project: p.name }, a))));
    ((S.js && S.js.solutions) || []).filter(s => s.status === 'Deployed' && JWR.agentOf(s)).forEach(s => out.push({ kind: 'Joule Agent', name: s.name, desc: s.intent, tools: [], expertise: s.intent, instructions: '', studio: s }));
    JWC.list().forEach(w => out.push({ kind: 'n8n Workflow', name: w.label, desc: w.s.intent, tools: [], flow: w }));
    return out;
  },
  send(text) {
    text = String(text || '').trim(); if (!text) return;
    const msgs = this.msgs; msgs.push({ r: 'u', t: text }); let later;
    try { later = this.respond(text); } catch (e) { this.say('Something went wrong in the dummy: ' + e.message); }
    this.draw(); if (later) later.then(() => { if (this.msgs === msgs) this.draw(); });
  },
  // gives a promise when the answer comes later (a skill or an agent that calls a deployed app)
  respond(text) {
    const t = text.toLowerCase(); const box = this.jconv = this.jconv || {}; const mine = box.agents = box.agents || {};
    const flow = JWC.find(text); if (flow) { JWC.say(flow, this.msgs, text, 'joule'); return; } // only with its name, because a workflow may change data
    // "Ask <agent>": the agent says what it can do. A question behind the name goes to the agent as it is
    const ask = this.capabilities().find(c => c.studio && t.startsWith(`ask ${c.name.toLowerCase()}`)); if (ask) { const own = JWR.find(ask.name, mine); this.askAgent(ask.studio, text.slice(4 + ask.name.length).replace(/^[\s:,]+/, '') || 'What can you do?', own ? own.mem : {}); return; }
    if (/what can you do|^\W*help\W*$/.test(t)) {
      const caps = this.capabilities();
      this.say('Here is what I can do in this dummy:', `<ul style="margin:0;padding-left:18px">${this.ctx === 'cockpit' ? '<li>List your subaccounts and their entitlements</li><li>Add a user to a subaccount with a role collection</li>' : ''}<li>Answer "What is my leave balance?"</li>${caps.map(c => `<li>${esc(c.kind)}: <b>${esc(c.name)}</b>${c.project ? ` (project ${esc(c.project)})` : ''}</li>`).join('') || '<li>No custom skills or agents are deployed yet. Build one in Joule Studio and deploy it.</li>'}</ul>`);
      return;
    }
    if (/subaccounts?/.test(t) && /(show|list|my|which)/.test(t) && !/entitle/.test(t)) {
      this.say(`You have ${S.subaccounts.length} subaccounts:`, S.subaccounts.map(s => `<div><a href="#/cockpit/sa/${s.id}/overview">${esc(s.name)}</a> <span class="small muted">${esc(region(s.region).label)}</span></div>`).join('')); return;
    }
    if (/entitle/.test(t)) {
      const sa = S.subaccounts.find(s => t.includes(s.name.toLowerCase()));
      if (!sa) { this.say('Which subaccount? Name one of: ' + S.subaccounts.map(s => s.name).join(', ')); return; }
      this.say(`${sa.name} has ${sa.ents.length} entitlements:`, sa.ents.map(e => `<div>${esc(svc(e.svc).name)} · ${esc(e.plan)} · ${e.qty == null ? '1 shared unit' : e.qty}</div>`).join('') || 'none'); return;
    }
    const add = text.match(/add\s+(?:user\s+)?([\w.+-]+@[\w-]+\.[\w.]+)\s+to\s+(?:the\s+)?(?:subaccount\s+)?([\w-]+)(?:\s+with\s+(?:the\s+)?(?:role collection\s+)?(.+))?/i);
    if (add) { this.addUser(add[1], add[2], add[3] && add[3].trim()); return; }
    if (/leave (balance|days)|my leave/.test(t)) { this.say('', '<b>Leave balance</b><br>Dear Learner, your leave balance is 12 days. (Dummy data.)'); return; }
    // deployed skills and agents of Joule Studio, classic edition: the runtime in sb-joule.js (scenario selection, input slots, activities)
    if (window.SB && SB.joule && SB.joule.answer) { const r = SB.joule.answer(text, this.jconv || (this.jconv = {})); const line = m => ({ r: 'a', t: m.t || '', html: m.html });
      if (r && r.then) { const put = JWR.hold(this.msgs, 'Joule'); return r.then(l => put((l || []).map(line)), e => put([line({ t: 'Something went wrong in the dummy: ' + e.message })])); } if (r) { this.msgs.push(...r.map(line)); return; } }
    const own = JWR.find(text, mine); if (own) { this.askAgent(own.s, text, own.mem); return; }
    const caps = this.capabilities().filter(c => !c.flow); const words = t.split(/\W+/).filter(w => w.length > 3);
    const scored = caps.map(c => ({ c, s: (t.includes(c.name.toLowerCase()) ? 5 : 0) + words.filter(w => c.name.toLowerCase().includes(w)).length * 2 + words.filter(w => (c.desc || '').toLowerCase().includes(w)).length })).sort((a, b) => b.s - a.s);
    if (scored[0] && scored[0].s >= 2) {
      const c = scored[0].c;
      if (c.kind === 'Joule Skill') { const sm = (c.steps || []).find(s => s.type === 'Send Message'); this.say(c.genResp ? `I ran the skill "${c.name}".` : '', `<b>${esc(c.name)}</b><br>${esc((sm && (sm.cfg.text || sm.name)) || 'Done.').replace(/\{\{(\w+)\}\}/g, 'John')}<div class="small muted" style="margin-top:4px">Steps: Initialize → Scenario selection → Resolving input slots → ${(c.steps || []).map(s => esc(s.name)).join(' → ')} → Localize</div>`); }
      else if (c.studio) { mine.own = c.studio.id; this.askAgent(c.studio, text, mine.mem[c.studio.id] = mine.mem[c.studio.id] || {}); }
      else { const r = FakeLLM.reply(text, { model: c.model?.base }); this.say(`(${c.name}) ` + r.text, `<div class="small muted">Agent invoked: ${esc(c.name)} · planning → ${(c.tools || []).map(x => esc(x.name)).join(', ') || 'no tools'} → response</div>`); }
      return;
    }
    this.say('I can’t help with that in this dummy yet. Try one of the suggestions below, or deploy your own skill or agent from Joule Studio and ask again.');
  },
  addUser(email, saName, rc) {
    const sa = S.subaccounts.find(s => s.name.toLowerCase() === saName.toLowerCase());
    if (!sa) { this.say(`I couldn't find a subaccount called ${saName}. You have: ${S.subaccounts.map(s => s.name).join(', ')}.`); return; }
    const rcObj = rc && sa.rcs.find(r => r.name.toLowerCase() === rc.toLowerCase());
    if (!rcObj) {
      this.say(`You need to provide a valid role collection. You have ${sa.rcs.length} role collections in the subaccount ${sa.name}. Which one should I use?`, sa.rcs.map(r => `<div class="row" style="justify-content:space-between;margin:3px 0"><span>${esc(r.name)}</span><a data-cb="${cb(() => this.send(`Add ${email} to subaccount ${sa.name} with role collection ${r.name}`))}">Select</a></div>`).join(''));
      return;
    }
    const id = uid('ca');
    this.say('', `<b>Confirm Action</b><br>Do you want me to add the user ${esc(email)} to the subaccount ${esc(sa.name)} with the ${esc(rcObj.name)} role collection?<div class="row" style="margin-top:8px" id="${id}">${btn('Confirm', () => {
      let u = sa.users.find(x => x.email === email); if (!u) { u = { email, idp: 'Default identity provider', rcs: [] }; sa.users.push(u); } if (!u.rcs.includes(rcObj.name)) u.rcs.push(rcObj.name); save();
      this.say(`User ${email} was added to subaccount ${sa.name} successfully.`, `<a href="#/cockpit/sa/${sa.id}/users">Open Users of ${esc(sa.name)}</a>`); this.draw(); if (location.hash.includes('/users')) render();
    }, 'primary sm')}${btn('Cancel', () => { this.say('Cancelled.'); this.draw(); }, 'sm')}</div>`);
  },
};

(function () {
  /* ---------------- full-page Joule ---------------- */
  Products.joule = { title: 'Joule', homeHash: '#/joule', page: () => {
    Joule.ctx = 'site';
    return { full: true, html: `<div style="max-width:860px;margin:0 auto;height:100%;display:flex;flex-direction:column;padding:12px 16px">${learn('This is Joule on its own page (in real life: Joule Work, or Joule inside SAP apps and Work Zone sites). It knows only simple rules plus the skills and agents you deploy from Joule Studio.')}<div class="ct-lh" style="margin:4px 0"><b>Joule</b><span class="grow"></span><ui5-button id="jNew" icon="add" design="Transparent" data-cb="${cb(() => { Joule.msgs = []; Joule.jconv = {}; render(); })}">New Conversation</ui5-button></div><div class="chat card" style="flex:1;min-height:0;padding:0">${Joule.bodyHtml(true)}</div></div>`, after: () => { const m = $('#jMsgs'); if (m) m.scrollTop = m.scrollHeight; $('#jIn')?.focus(); } };
  } };

  /* The new Joule Studio (Joule Work: Conversations, Spaces, Develop) is in jw-work.js and jw-dev.js. */
})();
