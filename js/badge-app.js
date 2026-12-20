/* The Badge Requests app (#/badges): the small web app behind the "Go to Badge System" button of SAP's tutorial
   "Use Joule Studio, classic edition to create and deploy a Joule skill". It lists the badge requests of the badge
   service (S.build.badges, the same data that the actions of the badge service read and write) for one community ID,
   newest first, with a details dialog. The look is MyBTP's own. */
'use strict';
(function () {
  if (!window.SB || !SB.badges) return;
  let sel = null; // the community ID shown; null = the one of the newest request
  const when = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString(); };
  const name = b => `${b.firstname || ''} ${b.lastname || 'null'}`.trim();
  function details(b) {
    const { d, close } = dialogShell(`Badge ${b.badgeId}`, 'sm');
    const rows = [['Badge ID', b.badgeId], ['Status', b.status], ['First Name', b.firstname], ['Last Name', b.lastname], ['Community ID', b.communityId], ['Business Partner', b.businesspartnerId], ['Process Instance', b.processInstanceId || '-'], ['Created At', when(b.createdAt)], ['Changed At', when(b.modifiedAt)], ['Request ID', b.ID]];
    d.innerHTML = `<div class="bdg-det">${rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(String(v ?? ''))}</b></div>`).join('')}</div><div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="bdgX">Close</ui5-button></div>`;
    d.querySelector('#bdgX').addEventListener('click', close);
  }
  function page() {
    const all = SB.badges().slice().reverse(); const ids = [...new Set(all.map(b => b.communityId).filter(Boolean))];
    const cur = sel && ids.includes(sel) ? sel : ids[0] || ''; const list = all.filter(b => b.communityId === cur);
    const html = `<div class="bdg"><div class="bdg-band"><span class="bdg-logo"><ui5-icon name="badge"></ui5-icon></span><div><h1>Badge System</h1><div>Badge requests of the badge service (BadgeRequests)</div></div></div>
      <div class="bdg-body"><h3>Badge Requests</h3><ui5-label for="bdgC" show-colon>Select a Community Id</ui5-label>
        <ui5-select id="bdgC" class="bdg-sel" data-chg="${cb(el => { sel = el.selectedOption.value; render(); })}">${ids.map(i => `<ui5-option value="${esc(i)}" ${i === cur ? 'selected' : ''}>${esc(i)}</ui5-option>`).join('')}</ui5-select>
        <div class="bdg-line"></div>
        ${list.map(b => `<div class="bdg-row" data-id="${esc(b.ID)}"><span class="bdg-dot"></span><span class="grow">${esc(name(b))} (${esc(b.communityId)}) – ${esc(b.status)}</span><span class="bdg-id">${esc(b.ID)} – (Badge ID: <b>${esc(String(b.badgeId))}</b>)</span><ui5-icon name="slim-arrow-right"></ui5-icon>
          <ui5-button design="Emphasized" class="bdg-dbtn" data-cb="${cb(() => details(b))}">Details</ui5-button></div>`).join('') || '<p class="muted">No badge requests for this community ID yet.</p>'}
        <p class="small muted">SAP's tutorial app first asks for a shared user and password; this copy opens directly. ${all.length} badge request${all.length === 1 ? '' : 's'} in the service.</p></div></div>`;
    return { full: true, html };
  }
  Products.badges = { title: 'Badge System', homeHash: '#/badges', page };
})();
