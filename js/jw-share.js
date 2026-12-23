/* Joule Studio, today's layout: Manage › Settings › Collaboration.
   A solution has one owner. Viewers can open it and write comments. Who gets the role Owner takes the solution over, and the
   owner before loses the access to it. s.members holds the others ({n, e, role, at}), s.away says who took the solution over. */
'use strict';
window.JWS = (function () {
  const { btn, I, icb, emit } = JWG; const { open, lnk, none, stamp } = JWP; const M = JWM; const base = '#/joule-studio/develop';
  // what each role may do, as SAP describes the two roles
  const RIGHTS = [['See the documents, files and pages of the solution', 1], ['Write comments', 1], ['Edit the solution and accept suggestions', 0], ['Share the solution', 0], ['Undo changes and go back to an earlier state', 0], ['Deploy the solution', 0]]; const CAN = { Owner: 'Can edit, share and deploy', Viewer: 'Can view and comment' };
  const others = s => (s.members = s.members || []); const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase(); const memberOf = (s, e) => others(s).find(m => same(m.e, e)) || null;
  const people = () => TC.PEOPLE.map(([n, e]) => ({ n, e })).filter(p => !same(p.e, S.me.email)); const ini = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const face = (n, e, sub = e) => `<span class="jws-p"><i class="jw-av">${esc(ini(n))}</i><span><b>${esc(n)}</b><small>${esc(sub)}</small></span></span>`;
  // nobody can take a solution over while Joule works on it or while a deployment runs
  const free = s => !s.busy && !JWL.going(s); const saved = (s, act, m) => { s.updated = now(); commit(); emit('jw-share', { sol: s.name, act, who: m.e, role: m.role }); };

  /* ---------- the changes ---------- */
  function add(s, p) { const m = { n: p.n, e: p.e, role: 'Viewer', at: now() }; others(s).push(m); saved(s, 'add', m); toast(`${s.name} is shared with ${p.n}`); render(); }
  function remove(s, m, done) {
    confirmDlg('Remove Access', `Remove <b>${esc(m.n)}</b> from ${esc(s.name)}? The solution disappears from the Solutions list of this person. The access to a deployed agent does not change.`, () => { s.members = others(s).filter(x => x !== m); saved(s, 'remove', m); toast(`${m.n} no longer has access`); if (done) done(); render(); }, 'Remove', true);
  }
  function transfer(s, p, done) {
    if (!free(s)) { toast('Wait until Joule and the deployment are ready'); return; }
    confirmDlg('Transfer Ownership', `<b>${esc(p.n)}</b> becomes the owner of ${esc(s.name)}. A solution has only one owner, so you lose the access to it: it disappears from your Solutions list, and you can no longer edit or deploy it.${JWL.current(s) ? ' The deployed version keeps running.' : ''}`, () => {
      s.members = others(s).filter(m => !same(m.e, p.e)); s.away = { n: p.n, e: p.e, at: now() }; saved(s, 'transfer', { e: p.e, role: 'Owner' }); if (done) done(); toast(`${p.n} is the owner of ${s.name} now`); go(base);
    }, 'Transfer', true);
  }
  // MyBTP help: in the real product only the new owner can give a solution back
  function back(s) { const a = s.away; delete s.away; saved(s, 'back', { e: a.e, role: 'Owner' }); toast(`You are the owner of ${s.name} again`); const h = `${base}/${s.id}`; if (location.hash.startsWith(h)) render(); else go(h); }

  /* ---------- the dialog with the search ---------- */
  function dialog(s) {
    const { d, close } = dialogShell('Manage Collaborators', 'wide'); let q = ''; let cur = null; let role = 'Viewer';
    d.innerHTML = `<div class="dlg-content jws-d"><p>Search for a person of your organization and choose what this person may do.</p><ui5-input id="jwsQ" placeholder="Search by name or email" show-clear-icon accessible-name="Search by name or email"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input><div id="jwsRes" class="jws-res"></div><div id="jwsSel"></div></div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="jwsShare" disabled>Share</ui5-button><ui5-button design="Transparent" id="jwsNo">Cancel</ui5-button></div>`;
    const el = id => $(`#${id}`, d);
    const pick = p => { cur = p; const m = p && memberOf(s, p.e); role = m ? m.role : 'Viewer'; draw(); };
    function draw() {
      const t = q.trim().toLowerCase(); const list = t ? people().filter(p => `${p.n} ${p.e}`.toLowerCase().includes(t)) : people().filter(p => memberOf(s, p.e)); const me = t && `${S.me.name} ${S.me.email}`.toLowerCase().includes(t);
      const row = p => { const on = cur && same(cur.e, p.e); const m = memberOf(s, p.e); return `<a class="jws-r ${on ? 'sel' : ''}" role="option" tabindex="0" aria-selected="${!!on}" data-e="${esc(p.e)}" data-cb="${cb(() => pick(on ? null : p))}">${face(p.n, p.e)}${m ? `<span class="jw-tag grey">${m.role}</span>` : ''}</a>`; };
      el('jwsRes').innerHTML = `${t ? '' : `<h4>${list.length ? 'People with access' : ''}</h4>`}<div role="listbox" aria-label="People">${list.map(row).join('')}</div>${me ? `<div class="jws-r me">${face(S.me.name, S.me.email, `${S.me.email} · this is you`)}<span class="jw-tag grey">Owner</span></div>` : ''}${t && !list.length && !me ? `<p class="jw-small">Nobody in your organization has “${esc(q.trim())}” in the name or in the email address.</p>` : ''}${t || list.length ? '' : '<p class="jw-small">Only you have access until now. Type a name or an email address, for example Priya.</p>'}`;
      const m = cur && memberOf(s, cur.e);
      el('jwsSel').innerHTML = cur ? `<div class="jws-c"><div class="jws-ch"><span>Role of <b>${esc(cur.n)}</b></span><span class="jwg-seg" role="tablist" id="jwsRole">${['Viewer', 'Owner'].map(r => `<a role="tab" tabindex="0" aria-selected="${r === role}" class="${r === role ? 'on' : ''}" data-cb="${cb(() => { role = r; draw(); })}">${r}</a>`).join('')}</span><span class="grow"></span>${m ? icb('jwsDel', I('delete'), `Remove the access of ${m.n}`, () => remove(s, m, close)) : ''}</div>${role === 'Owner' ? `<div class="jwp-msg">${I('alert')}<span>A solution has one owner. ${esc(cur.n)} takes it over, and you lose the access to it.</span></div>` : `<p class="jw-small">${CAN.Viewer}. Changes and deployments stay with you.</p>`}</div>` : '';
      el('jwsShare').disabled = !cur || (!!m && m.role === role);
    }
    el('jwsQ').addEventListener('input', () => { q = el('jwsQ').value; if (cur && !`${cur.n} ${cur.e}`.toLowerCase().includes(q.trim().toLowerCase())) cur = null; draw(); });
    el('jwsNo').onclick = close; el('jwsShare').onclick = () => { if (role === 'Owner') transfer(s, cur, close); else { close(); add(s, cur); } }; draw(); setTimeout(() => el('jwsQ')?.focus(), 250);
  }

  /* ---------- what a collaborator gets: the message and the entry in the list of solutions ---------- */
  function look(s, m) {
    infoDlg(`Joule Studio of ${m.n}`, `<div class="jws-look"><h4>Notifications</h4><div class="jw-nw">${I('collaborate')}<span><b>${esc(S.me.name)} shared a solution with you</b><small>${esc(s.name)} · ${JW.ago(m.at)}</small></span></div>
      <h4>Solutions</h4><div class="jw-sc"><div class="jw-sch"><span class="jw-sn">${esc(s.name)}</span><span class="jw-tag grey">${m.role}</span></div><div class="jw-scd">Created ${JW.ago(s.created)}${s.status === 'Deployed' ? ' · Deployed' : ''} · Shared by ${esc(S.me.name)}</div><div class="jw-sct">${esc(JWG.about(s))}</div><div class="jw-scd">${CAN[m.role]}</div></div>
      <p class="jw-small">This is the access to the solution in Joule Studio. To talk to the deployed agent, a person needs one more thing: an administrator assigns the agent in SAP Cloud Identity Services.</p></div>`);
  }

  /* ---------- the page ---------- */
  M.pages.collaboration = s => {
    const l = others(s); const me = `<tr data-e="${esc(S.me.email)}"><td>${face(S.me.name, S.me.email)}</td><td>Owner</td><td>${stamp(s.created)}</td><td>You</td></tr>`;
    const role = m => `<ui5-select class="jws-s" accessible-name="Role of ${esc(m.n)}" data-chg="${cb(el => { if ((el.selectedOption || {}).value !== 'Owner') return; $$('ui5-option', el).forEach(o => { o.selected = o.value === m.role; }); transfer(s, m); })}">${['Viewer', 'Owner'].map(r => `<ui5-option value="${r}" ${r === m.role ? 'selected' : ''}>${r}</ui5-option>`).join('')}</ui5-select>`;
    return { title: 'Collaboration', sub: `<span class="jw-small">${plural(l.length + 1, 'member')}</span>`, act: btn('Manage', () => dialog(s), { id: 'jwsManage', icon: 'collaborate', off: s.phase < 1, tip: 'Add or remove people' }), html: `<div class="jwp-pad"><div class="jwm-w">
      <table class="jw-tbl full jws-t" id="jwsTr"><thead><tr><th>Name</th><th>Role</th><th>Since</th><th></th></tr></thead><tbody>${me}${l.map(m => `<tr data-e="${esc(m.e)}"><td>${face(m.n, m.e)}</td><td>${role(m)}</td><td>${stamp(m.at)}</td><td>${lnk('What They See', () => look(s, m))}</td></tr>`).join('')}</tbody></table>
      ${l.length ? '' : `<p class="jw-small jws-only">Only you have access. Choose Manage to share the solution with somebody of your organization.</p>`}
      <h3 class="jwp-h">What the Roles Can Do</h3><table class="jw-tbl full jws-m"><thead><tr><th>Action</th><th>Viewer</th><th>Owner</th></tr></thead><tbody>${RIGHTS.map(([t, v]) => `<tr><td>${t}</td>${[v, 1].map(x => `<td><ui5-icon name="${x ? 'accept' : 'less'}" class="${x ? 'pos' : 'muted'}" accessible-name="${x ? 'Yes' : 'No'}" show-tooltip></ui5-icon></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>` };
  };

  /* ---------- in the list of solutions ---------- */
  // role and number of people behind a solution that is shared
  const note = s => (others(s).length ? `<span class="jws-n" title="${esc(`You are the owner. Shared with ${others(s).map(m => `${m.n} (${m.role})`).join(', ')}`)}">${I('group')} Owner, shared with ${others(s).length}</span>` : '');
  const gone = () => { const l = ((S.js || {}).solutions || []).filter(s => s.away); return l.length ? `<div class="jws-away">${l.map(s => `<p class="jw-small"><b>${esc(s.name)}</b> belongs to ${esc(s.away.n)} now. ${lnk('Take It Back', () => back(s))}</p>`).join('')}</div>` : ''; };
  // the address of a solution that somebody else owns now
  const lost = s => illus('UnableToLoad', 'You no longer have access to this solution', `${s.away.n} is the owner since ${stamp(s.away.at)}. Only the owner can share it with you again.`, `<span class="jws-b"><ui5-button id="jwsHome" data-cb="${cb(() => go(base))}">Back to Solutions</ui5-button><ui5-button id="jwsBack" design="Emphasized" data-cb="${cb(() => back(s))}">Take It Back (MyBTP help)</ui5-button></span>`);
  return { RIGHTS, CAN, others, memberOf, dialog, transfer, remove, back, note, gone, lost, look, none };
})();
