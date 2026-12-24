/* Joule Work › Administration, for members of the group JouleStudioAdministrator. The section Joule Studio has four pages:
   Solution Monitoring (jw-tenant.js), Git Configuration, LLM Models and Solution User Access.
   Git Configuration and LLM Models keep the changes of the administrator in a draft until they are saved.
   State: S.js.gitc (Git providers, see jw-git.js), S.js.llm.off (language models that are switched off), S.js.noAuto (true: users
   do not get access to an agent automatically). From SAP Help (Joule Studio: Configuring Git Providers, LLM Model Definition,
   Solution User Access). SAP names no prices for the models: the cost mark is a scale of MyBTP. */
'use strict';
window.JWN = (function () {
  const { g, PANEL, PURPLE, I, icb, btn, emit, sideOn } = JWG; const { lnk, line } = JWP; const M = JWM; const H = JWH; const st = () => JWF.st(); const base = '#/joule-studio/admin'; const enc = encodeURIComponent; const GROUP = 'JouleStudioAdministrator';
  const ui = { git: null, err: {}, llm: null, q: '', prov: '', aq: '' };
  const strip = (icon, html, cls = '', act = '') => `<div class="jwp-msg ${cls}">${I(icon)}<span>${html}</span>${act}</div>`; const names = l => l.map(s => `<b>${esc(s.name)}</b>`).join(', ');
  // the line at the bottom of a page with a draft. It changes while somebody types, the page does not
  const foot = p => `<span id="jwnState">${p.diff() ? `${plural(p.diff(), 'change')} not saved` : 'Everything is saved'}</span><span class="grow"></span>${btn('Discard', p.drop, { id: 'jwnDrop', ghost: 1, off: !p.diff() })}${btn(p.label, p.save, { id: 'jwnSave', cls: PURPLE, off: !p.diff() })}`;
  const refoot = p => { const el = $('.jwn .jwg-bf'); if (el) el.innerHTML = foot(p); };

  /* ---------- Git Configuration ---------- */
  const FIELDS = c => [c.k, c.k === 'ghe' ? c.host || '' : '', !!c.on, c.orgs || '', c.cid || '', !!c.prem]; const same = (a, b) => JSON.stringify(a && FIELDS(a)) === JSON.stringify(b && FIELDS(b));
  const draft = () => (ui.git = ui.git || H.conf().map(c => Object.assign({}, c))); const saved = k => H.conf().find(c => c.k === k); const usedBy = c => (c ? st().solutions.filter(s => s.git && s.git.host === c.host) : []);
  // values that must never get into the field for the client ID
  const badId = v => (!v ? 'Enter the client ID of the OAuth app' : /^(?:gh[a-z]_|github_pat_|ghpractice_|glpat-)/.test(v) ? 'This is an access token. Enter the client ID of the OAuth app instead' : /^[0-9a-f]{40}$/.test(v) ? 'This looks like a client secret. Joule Studio needs the client ID only: keep the secret where it is' : !/^[\w.]{10,40}$/.test(v) ? 'A client ID has 10 to 40 letters and digits' : '');
  const badHost = v => (!v ? 'Enter the host of your GitHub Enterprise server' : /[/:]/.test(v) ? 'Enter the host only, without https:// and without a path' : !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(v) ? 'This is not a host name such as github.acme.example' : /^(?:www\.)?github\.com$/i.test(v) ? 'github.com is the public GitHub. Add the provider GitHub for it' : '');
  const badOrgs = v => (v && !v.split(',').every(t => /^\s*[\w][\w.-]*\s*$/.test(t)) ? 'Enter names of organizations, separated by commas' : '');
  const GIT = {
    label: 'Save', diff: () => (ui.git ? Object.keys(H.PROV).filter(k => !same(saved(k), ui.git.find(c => c.k === k))).length : 0), drop: () => { ui.git = null; ui.err = {}; render(); },
    save: () => {
      ui.err = {}; draft().forEach(c => { ['host', 'orgs', 'cid'].forEach(f => { c[f] = String(c[f] || '').trim(); }); c.host = c.host.toLowerCase(); const e = { orgs: badOrgs(c.orgs), ...(c.k === 'ghe' ? { host: badHost(c.host), cid: badId(c.cid) } : {}) }; if (Object.values(e).some(Boolean)) ui.err[c.k] = e; });
      if (Object.keys(ui.err).length) { render(); setTimeout(() => $('.jwn-p [value-state="Negative"]')?.focus(), 80); return; }
      const write = () => {
        st().gitc = draft().map(c => ({ k: c.k, host: c.host, on: !!c.on, orgs: c.orgs.split(',').map(t => t.trim()).filter(Boolean).join(', '), ...(c.k === 'ghe' ? { cid: c.cid, prem: !!c.prem } : {}) })); ui.git = null; save(); emit('jw-admin', { act: 'git', providers: st().gitc.map(c => ({ k: c.k, host: c.host, on: c.on, orgs: c.orgs, prem: !!c.prem })) }); toast('The Git providers are saved'); render();
      };
      // solutions that lose their provider: switched off, removed, or the server has another address now
      const lost = H.conf().filter(c => c.on).map(c => { const n = draft().find(x => x.k === c.k); return { c, n, l: usedBy(c), how: !n ? 'removed' : !n.on ? 'switched off' : n.host !== c.host ? `moved to ${n.host}` : '' }; }).filter(x => x.how && x.l.length); const gone = H.conf().filter(c => !draft().some(x => x.k === c.k));
      if (!lost.length && !gone.length) { write(); return; }
      confirmDlg(lost.length ? 'Solutions Use This Provider' : 'Remove Provider', `${lost.map(x => `${H.PROV[x.c.k].n} is ${esc(x.how)}. ${x.l.length === 1 ? 'The solution' : 'The solutions'} ${names(x.l)} ${x.l.length === 1 ? 'is' : 'are'} connected with ${esc(x.c.host)}: push, pull and release no longer work there.`).join('<br>')}${gone.length ? `${lost.length ? '<br><br>' : ''}Joule Studio only forgets the settings of ${gone.map(c => H.PROV[c.k].n).join(', ')}. What users authorized there stays valid until somebody revokes it at the provider.` : ''}`, write, 'Save', true);
    },
  };
  function field(c, name, label, o = {}) {
    const e = (ui.err[c.k] || {})[name]; const id = `jwnG-${c.k}-${name}`;
    return `<div class="jwn-fi"><ui5-label for="${id}" show-colon ${o.req ? 'required' : ''}>${label}</ui5-label><ui5-input id="${id}" value="${esc(c[name] || '')}" placeholder="${esc(o.ph || '')}" ${e ? 'value-state="Negative"' : ''} data-inp="${cb(el => { c[name] = el.value; if (e) { el.removeAttribute('value-state'); delete (ui.err[c.k] || {})[name]; const t = $(`#${id}-e`); if (t) t.textContent = ''; } refoot(GIT); })}">${e ? `<div slot="valueStateMessage">${esc(e)}</div>` : ''}</ui5-input>${e ? `<small class="jwn-err" id="${id}-e">${esc(e)}</small>` : ''}<small>${o.hint || ''}</small></div>`;
  }
  // the server is inside of the company network: is there a way to it?
  function network(c) {
    if (!c.prem || badHost(String(c.host || '').trim())) return ''; const why = H.unreachable({ ...c, host: c.host.trim() }); const sa = (S.subaccounts || []).find(x => x.name === 'Build-Dev'); if (!why) return strip('sys-enter-2', `The Cloud Connector of the subaccount Build-Dev has a mapping for ${esc(c.host)}.`, 'jwm-pr');
    return strip('alert', esc(why), '', `<span class="jwn-as">${sa ? `${btn('Open Cloud Connectors', () => go(Cockpit.saH(sa, 'connectors')), { ghost: 1 })}${btn('Add the Mapping (MyBTP help)', () => { Cockpit.ccMap(sa, c.host.trim().toLowerCase()); save(); toast('The administrator of the Cloud Connector added the mapping'); render(); }, { id: 'jwnMap', ghost: 1 })}` : ''}</span>`);
  }
  function provider(c) {
    const p = H.PROV[c.k]; const n = usedBy(saved(c.k)); const redraw = () => render();
    return `<section class="jwn-p" data-k="${c.k}"><header><div><b>${p.n}</b><small>${c.k === 'ghe' ? 'Server of your company' : esc(c.host)}${n.length ? ` · ${plural(n.length, 'solution')}` : ''}</small></div><span class="grow"></span><ui5-switch class="jwn-on" ${c.on ? 'checked' : ''} accessible-name="${p.n} can be used" tooltip="${c.on ? 'Users can choose it' : 'Users cannot choose it'}" data-chg="${cb(el => { c.on = el.checked; refoot(GIT); })}"></ui5-switch>${icb('', I('delete'), `Remove ${p.n}`, () => { ui.git = draft().filter(x => x !== c); delete ui.err[c.k]; render(); }, 'jwn-rm')}</header>
      <div class="jwn-fs">${c.k === 'ghe' ? `${field(c, 'host', 'Enterprise Domain', { req: 1, ph: 'github.acme.example', hint: 'The host name of the server' })}${field(c, 'cid', 'OAuth Client ID', { req: 1, hint: `Of an OAuth app on this server that allows the device flow. ${lnk('Register an OAuth App', () => { const h = String(c.host || '').trim(); go(`#/github/oauth${badHost(h) ? '' : `?host=${enc(h)}`}`); }, '', 'id="jwnApp"')}` })}` : ''}${field(c, 'orgs', 'Organizations', { ph: 'finance-it, hr-apps', hint: 'Optional. Users see only the repositories of these organizations' })}
      ${c.k === 'ghe' ? `<div class="jwn-fi"><ui5-checkbox id="jwnPrem" text="On-premise installation" ${c.prem ? 'checked' : ''} data-chg="${cb(el => { c.prem = el.checked; redraw(); })}"></ui5-checkbox><small>The server cannot be reached from the internet</small></div>` : ''}</div>${c.k === 'ghe' ? network(c) : ''}</section>`;
  }
  function addProvider() {
    const free = Object.keys(H.PROV).filter(k => !draft().some(c => c.k === k)); let sel = free[0]; const { d, close } = dialogShell('Add Provider', 'wide');
    const draw = () => {
      d.innerHTML = `<div class="dlg-content"><p class="jwn-p0">Choose where developers may keep the files of their solutions.</p><div class="jwh-ps" role="radiogroup" aria-label="Git provider">${free.map(k => `<a class="jwh-p ${k === sel ? 'sel' : ''}" role="radio" tabindex="0" aria-checked="${k === sel}" data-k="${k}" data-cb="${cb(() => { sel = k; draw(); })}"><b>${H.PROV[k].n}</b><small>${k === 'ghe' ? 'A server of your company' : H.PROV[k].host}</small><small>${H.PROV[k].way === 'token' ? 'Users enter a repository access token' : 'Users sign in with a device code'}</small></a>`).join('')}</div></div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="jwnAddOk">Add</ui5-button><ui5-button design="Transparent" id="jwnAddX">Cancel</ui5-button></div>`;
      $('#jwnAddX', d).onclick = close; $('#jwnAddOk', d).onclick = () => { draft().push({ k: sel, host: H.PROV[sel].host, on: false, orgs: '', ...(sel === 'ghe' ? { cid: '', prem: false } : {}) }); close(); render(); setTimeout(() => $(`.jwn-p[data-k="${sel}"]`)?.scrollIntoView({ block: 'nearest' }), 80); };
    }; draw();
  }
  function git() {
    const l = draft(); const all = Object.keys(H.PROV).every(k => l.some(c => c.k === k));
    return { title: 'Git Configuration', act: btn('Add a Provider', addProvider, { id: 'jwnAdd', icon: 'add', ghost: 1, off: all, tip: all ? 'Every provider is in the list' : '' }), foot: foot(GIT), html: `<div class="jwp-pad jwn-s"><p>Developers connect a solution with one of these Git providers. Here you say which ones they can choose. Each developer still signs in with an own account.</p>${l.length ? l.map(provider).join('') : JWP.none('No Git provider', 'Without a provider, Connect to Git is not available for the developers.', 'NoEntries', btn('Add a Provider', addProvider))}${l.length && !l.some(c => c.on) ? strip('alert', 'No provider is switched on, so Connect to Git is not available for the developers.') : ''}</div>` };
  }

  /* ---------- LLM Models ---------- */
  const COST = ['Very low', 'Low', 'Medium', 'High', 'Very high']; const label = id => (MODELS.find(m => m.id === id && !m.deprecated) || { label: id }).label;
  const cost = id => { const v = Math.max(...MODELS.filter(m => m.id === id && !m.deprecated).map(m => m.outCost)); return v <= 0.0005 ? 1 : v <= 0.002 ? 2 : v <= 0.0065 ? 3 : v <= 0.0125 ? 4 : 5; };
  const costHtml = id => { const n = cost(id); return `<span class="jwn-co" role="img" aria-label="Cost: ${COST[n - 1]}, ${n} of 5" title="${n} of 5">${COST.map((q, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><small>${COST[n - 1]}</small>`; };
  const off = () => (ui.llm = ui.llm || new Set(JWR.llm().off)); const agentsWith = id => st().solutions.filter(s => s.ga && s.assets.some(a => a.kind === 'AI Agent')).filter(s => { const c = JWR.conf(s); return [c.model, ...String(c.fallback || '').split(','), c.sumModel].map(JWR.bare).includes(id); });
  const LLM = {
    label: 'Apply Changes', diff: () => { if (!ui.llm) return 0; const l = JWR.llm().off; return JWR.catalog().filter(m => l.includes(m.id) !== ui.llm.has(m.id)).length; }, drop: () => { ui.llm = null; render(); },
    save: () => {
      const all = JWR.catalog().map(m => m.id); if (all.every(id => off().has(id))) { infoDlg('No Model Left', '<p>At least one model has to stay switched on. Otherwise nobody can configure an agent.</p>', 'sm'); return; }
      const write = () => { JWR.llm().off = all.filter(id => ui.llm.has(id)); ui.llm = null; save(); emit('jw-admin', { act: 'models', off: JWR.llm().off }); toast('The changes are applied'); render(); }; const l = all.filter(id => ui.llm.has(id) && !JWR.llm().off.includes(id)).map(id => ({ id, s: agentsWith(id) })).filter(x => x.s.length);
      if (!l.length) { write(); return; }
      confirmDlg('Agents Use These Models', `${l.map(x => `${esc(label(x.id))}: ${names(x.s)}`).join('<br>')}<br><br>Agents that are deployed keep running with their model. For the next deployment, the developer has to choose a model that is switched on.`, write, 'Apply Changes');
    },
  };
  function models() {
    const l = JWR.catalog(); const provs = [...new Set(l.map(m => m.provider))].sort();
    const row = m => { const n = agentsWith(m.id); return `<tr data-id="${esc(m.id)}"><td><b>${esc(label(m.id))}</b><small>${esc(m.provider)} · <span class="mono">${esc(m.id)}</span>${n.length ? ` · used by ${n.map(s => esc(s.name)).join(', ')}` : ''}</small></td><td>${costHtml(m.id)}</td><td><ui5-switch class="jwn-sw" ${off().has(m.id) ? '' : 'checked'} accessible-name="${esc(label(m.id))} enabled" data-chg="${cb(el => { if (el.checked) off().delete(m.id); else off().add(m.id); refoot(LLM); const c = $('#jwnCnt'); if (c) c.textContent = count(); })}"></ui5-switch></td></tr>`; };
    const count = () => `${l.filter(m => !off().has(m.id)).length} of ${l.length} models are switched on`; const rows = () => { const q = ui.q.trim().toLowerCase(); const f = l.filter(m => (!ui.prov || m.provider === ui.prov) && (!q || `${label(m.id)} ${m.id} ${m.provider}`.toLowerCase().includes(q))); return f.length ? `<table class="jw-tbl full jwn-t llm" id="jwnTb"><thead><tr><th>Model</th><th>Cost</th><th>Enabled</th></tr></thead><tbody>${f.map(row).join('')}</tbody></table>` : '<p class="jw-small jwp-no" id="jwnNo">No model fits the search and the filter.</p>'; }; const again = () => { const el = $('#jwnList'); if (el) el.innerHTML = rows(); };
    return { title: 'LLM Models', foot: foot(LLM), html: `<div class="jwp-pad jwm-w jwn-w jwn-s"><p>Developers can choose these language models for custom agents. An agent that is deployed keeps its model, also when you switch the model off here.</p>
      <div class="jwm-bar jwn-bar"><ui5-input id="jwnQ" placeholder="Search models" accessible-name="Search models" value="${esc(ui.q)}" show-clear-icon data-inp="${cb(el => { ui.q = el.value; again(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><ui5-select id="jwnPv" accessible-name="Provider" data-chg="${cb(el => { ui.prov = (el.selectedOption || {}).value || ''; again(); })}"><ui5-option value="">All Providers</ui5-option>${provs.map(p => `<ui5-option value="${esc(p)}" ${p === ui.prov ? 'selected' : ''}>${esc(p)}</ui5-option>`).join('')}</ui5-select><span class="jw-small" id="jwnCnt">${count()}</span></div><div id="jwnList">${rows()}</div><p class="jw-small">The cost mark compares the models with each other. It is a scale of MyBTP, because SAP publishes no figures for this page.</p></div>` };
  }

  /* ---------- Solution User Access ---------- */
  const dev = () => IAS.JOULE.dev; const people = id => ((((S.ias || {})[dev()] || {}).access || {})[id] || []).length;
  function access() {
    const auto = st().noAuto !== true; const up = IAS.agents(dev()); const l = JWV.all().map(x => ({ x, l: x.s ? [...new Set([...x.s.assets, ...((x.s.live || {}).assets || [])].filter(a => a.kind === 'AI Agent').map(a => a.name))] : x.arts.filter(a => a.kind === 'AI Agent').map(a => a.name) })); const at = (x, n) => up.find(a => a.s.id === x.id && a.name === n); const nobody = up.filter(a => !people(a.id)).length;
    const row = ({ x, l: ag }) => `<div data-id="${x.id}">${line(`adm|acc|${x.id}`, '', esc(x.name), `${esc(x.owner)}${x.o ? ' · practice data' : ''} · ${ag.length ? plural(ag.length, 'agent') : 'no agent'}`, M.state(x.on ? 'Deployed' : 'Not deployed', '', x.on ? 'green' : 'grey'), () => (ag.length ? ag.map(n => { const a = at(x, n); return `<div class="jwn-ag" data-n="${esc(n)}">${I('da')}<div><b>${esc(n)}</b><small>${a ? `<span class="mono">${a.id}</span> · ${people(a.id) ? plural(people(a.id), 'user') : 'nobody assigned'}` : 'Not deployed, so nobody can use it yet'}</small></div><span class="grow"></span>${btn('Manage in SCI', () => go(`#/ias/${enc(dev())}/agents/${a.id}`), { icon: 'action', ghost: 1, off: !a, tip: a ? 'Opens SAP Cloud Identity Services' : '' })}</div>`; }).join('') : '<p class="jw-small">This solution has no agent. Workflows and extensions need no assignment here.</p>'), again)}</div>`;
    const rows = () => { const q = ui.aq.trim().toLowerCase(); const f = l.filter(({ x, l: ag }) => !q || `${x.name} ${x.owner} ${ag.join(' ')}`.toLowerCase().includes(q)).sort((a, b) => b.l.length - a.l.length || a.x.name.localeCompare(b.x.name)); return f.map(row).join('') || '<p class="jw-small jwp-no" id="jwnNo">No solution or agent fits the search.</p>'; }; const again = () => { const el = $('#jwnList'); if (el) el.innerHTML = rows(); };
    const flip = el => { const on = el.checked; if (on) delete st().noAuto; else st().noAuto = true; save(); emit('jw-admin', { act: 'access', auto: on }); toast(on ? 'All users can use the agents' : 'Only assigned users can use the agents'); render(); };
    return { title: 'Solution User Access', html: `<div class="jwp-pad jwn-s"><h3 class="jwp-h">Automatic User Access</h3><ui5-checkbox id="jwnAuto" text="Automatically assign users access to solution artifacts" ${auto ? 'checked' : ''} data-chg="${cb(flip)}"></ui5-checkbox><p class="jw-small jwn-in">${auto ? 'Everybody can use an agent as soon as it is deployed. Switch this off when every access needs a decision.' : 'An agent answers only users that somebody assigned to it in SAP Cloud Identity Services (SCI).'}</p>${!auto && nobody ? strip('alert', `${plural(nobody, 'deployed agent')} ${nobody === 1 ? 'has' : 'have'} no user yet. Nobody can use ${nobody === 1 ? 'it' : 'them'}, you included.`) : ''}
      <h3 class="jwp-h">Solution Artifact Assignment</h3><p>Unfold a solution to see its agents. The users of an agent are kept in SAP Cloud Identity Services.</p><div class="jwm-bar jwn-bar"><ui5-input id="jwnQ" placeholder="Search solutions or agents" accessible-name="Search solutions or agents" value="${esc(ui.aq)}" show-clear-icon data-inp="${cb(el => { ui.aq = el.value; again(); })}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div><div id="jwnList">${rows()}</div></div>` };
  }

  /* ---------- the frame ---------- */
  const PAGES = [['monitoring', 'Solution Monitoring', rest => JWV.page(rest)], ['git', 'Git Configuration', git], ['models', 'LLM Models', models], ['access', 'Solution User Access', access]];
  const noRight = () => `<div class="jwn-no">${illus('UnableToLoad', 'Only administrators can open this page', `You are not a member of the group ${GROUP} in SAP Cloud Identity Services.`, `<ui5-button design="Emphasized" id="jwnGrp" data-cb="${cb(() => go(`#/ias/${enc(dev())}/groups/${GROUP}`))}">Open the Group</ui5-button>`, 'Dialog')}</div>`;
  function page(ctx) {
    const [, part = 'monitoring', ...rest] = ctx.parts; const old = $('#jwgIn'); if (old && old.dataset.k) g.top[old.dataset.k] = old.scrollTop; JWP.flush(); if (!IAS.isAdmin()) return { html: noRight() };
    const [key, , draw] = PAGES.find(q => q[0] === part) || PAGES[0]; const p = draw(rest); const k = `adm|${[key, ...rest].join('/')}`; const side = sideOn();
    const nav = PAGES.map(([id, l]) => `<a class="jwg-row ${id === key ? 'sel' : ''}" role="link" tabindex="0" data-k="${id}" ${id === key ? 'aria-current="page"' : ''} data-cb="${cb(() => { g.sheet = ''; const h = `${base}/${id}`; if (location.hash === h) render(); else go(h); })}"><span>${l}</span></a>`).join('');
    return { html: `<div class="jwg jwn ${onPhone.matches && g.sheet ? `sheet-${g.sheet}` : ''}"><div class="jwg-main"><header class="jwg-hd" id="jwgHd"><div class="jwg-hw"><span class="jwg-l"><b class="jwg-nm">Administration</b></span></div></header><div class="jwg-ws nochat ${side ? '' : 'noside'}">${side ? `<nav class="jwg-side" id="jwgSide" aria-label="Administration"><section class="jwg-sec"><h3 class="jwn-sh">Joule Studio</h3><div class="jwg-prog">${nav}</div></section></nav>` : ''}
      <section class="jwg-card" id="jwgBody"><div class="jwg-bh">${icb('jwgSideT', PANEL.left, side ? 'Hide the navigation' : 'Show the navigation', () => { if (onPhone.matches) g.sheet = g.sheet === 'side' ? '' : 'side'; else g.side = !g.side; render(); })}<b class="jwg-bt" title="${esc(p.title)}">${esc(p.title)}</b>${p.sub || ''}<span class="grow"></span>${p.act || ''}</div><div class="jwg-in" id="jwgIn" data-k="${esc(k)}">${p.html}</div>${p.foot ? `<div class="jwg-bf">${p.foot}</div>` : ''}</section></div></div></div>`, after: () => { if (p.after) p.after(); const i = $('#jwgIn'); if (i) i.scrollTop = g.top[k] || 0; } };
  }
  return { page, ui, cost, label, agentsWith };
})();
