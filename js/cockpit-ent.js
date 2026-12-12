/* BTP Cockpit Entitlements: Entity Assignments and Service Assignments (global account), directory entitlements
   and subaccount entitlements. From SAP Help: Entitlements and Quotas; Configure Entitlements and Quotas for
   Subaccounts; Configure Entitlements and Quotas for Directories; Managing Resource Providers. */
'use strict';
(function () {
  const C = window.Cockpit; const base = '#/cockpit';
  const SA = id => S.subaccounts.find(s => s.id === id);
  const DIR = id => S.directories.find(d => d.id === id);
  const UI = { sel: null, edit: null, tab: 'manage', showSubs: {}, saView: 'all', saSvc: '', saQ: '', saSrc: '', saCom: false, saRp: '' };
  const isCpea = () => /CPEA|Enterprise Agreement|Pay-As-You-Go/.test(S.ga.commercial);
  const iconBtn = (icon, tip, fn, dis) => `<ui5-button icon="${icon}" design="Transparent" tooltip="${esc(tip)}" ${dis ? 'disabled' : ''} data-cb="${cb(fn)}"></ui5-button>`;
  const kindOf = e => e.kind || planOf(e.svc, e.plan).kind;
  const keyOf = e => `${e.svc}:${e.plan}:${kindOf(e)}`;
  const numeric = e => !(kindOf(e) === 'subscription' || (kindOf(e) === 'environment' && e.svc !== 'cloudfoundry' && e.svc !== 'kymaruntime') || (e.svc === 'cloudfoundry' && e.plan === 'standard'));
  const gq = k => S.ga.quota[k];
  const unlimited = k => gq(k) == null;
  const entObj = ref => { const [t, id] = ref.split(':'); return t === 'sa' ? SA(id) : DIR(id); };
  const refOf = o => (S.subaccounts.includes(o) ? 'sa:' : 'dir:') + o.id;
  const nameOf = ref => { const o = entObj(ref); return o ? o.name : '?'; };
  const typeOf = ref => ref.startsWith('sa:') ? 'Subaccount' : 'Directory';
  // the closest directory above a subaccount that manages entitlements
  const managedDirOf = sa => { let d = sa.dir ? DIR(sa.dir) : null; while (d) { if (d.manageEnt) return d; d = d.parent ? DIR(d.parent) : null; } return null; };
  const inDir = (sa, d) => { let x = sa.dir ? DIR(sa.dir) : null; while (x) { if (x === d) return true; x = x.parent ? DIR(x.parent) : null; } return false; };
  // quota taken from the global account: managed directories hold their own amount; their subaccounts draw from it
  const takenFromGa = (k, skip) => S.directories.filter(d => d.manageEnt && d !== skip).reduce((n, d) => n + (d.ents || []).filter(e => keyOf(e) === k).reduce((m, e) => m + (e.qty || 0), 0), 0) +
    S.subaccounts.filter(s => !managedDirOf(s) && s !== skip).reduce((n, s) => n + s.ents.filter(e => keyOf(e) === k).reduce((m, e) => m + (e.qty || 0), 0), 0);
  const takenFromDir = (d, k, skip) => S.subaccounts.filter(s => managedDirOf(s) === d && s !== skip).reduce((n, s) => n + s.ents.filter(e => keyOf(e) === k).reduce((m, e) => m + (e.qty || 0), 0), 0);
  // what this entity may still get for plan k (its own current value not counted)
  function available(o, k) {
    const md = S.subaccounts.includes(o) ? managedDirOf(o) : null;
    if (md) { const de = (md.ents || []).find(e => keyOf(e) === k); if (!de) return { n: 0, from: md.name, missing: true }; if (de.qty == null) return { n: Infinity, from: md.name }; return { n: de.qty - takenFromDir(md, k, o), from: md.name }; }
    if (unlimited(k)) return { n: Infinity, from: 'global account' };
    return { n: gq(k) - takenFromGa(k, o), from: 'global account' };
  }
  C.entAvailable = available;
  const remainingLabel = (o, e) => { const a = available(o, keyOf(e)); if (a.missing) return `Not assigned to directory ${esc(a.from)}`; if (a.n === Infinity) return 'Unlimited'; return String(a.n - (e.qty || 0)); };
  const usedBy = (o, e) => S.subaccounts.includes(o) ? (kindOf(e) === 'subscription' ? o.subs.filter(x => x.svc === e.svc).length : o.insts.filter(i => i.svc === e.svc && i.plan === e.plan).length) : 0;

  /* ---------- commercial information (dummy product IDs and metrics) ---------- */
  const METRIC = { aicore: ['Capacity Units', 'CU'], 'ai-launchpad': ['Active Users', 'Users'], 'hana-cloud': ['Capacity Units', 'CU'], cloudfoundry: ['GB Memory', 'GB-hours'], kymaruntime: ['Capacity Units', 'CU'], abap: ['ABAP Compute Units', 'ACU-hours'],
    'document-information-extraction': ['Pages', 'Blocks of 100 pages'], 'process-automation': ['Active Users', 'Users'], 'sap-build-apps': ['Active Users', 'Users'], 'build-workzone-standard': ['Active Users', 'Users'], destination: ['API Calls', 'Calls'], objectstore: ['Storage', 'GB'], integrationsuite: ['Messages', 'Blocks of 10,000 messages'], 'postgresql-db': ['Capacity Units', 'CU'] };
  const sku = k => '8' + String(Math.abs([...k].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 10000000).padStart(7, '0');
  const commercial = k => { const [t, p] = k.split(':'); const pl = planOf(t, p); const m = METRIC[t] || (pl.kind === 'subscription' ? ['Active Users', 'Users'] : ['Instances', 'Instances']);
    return { model: pl.free ? 'Free' : (t === 'postgresql-db' && p !== 'standard') ? 'Resource Provider' : isCpea() ? 'Cloud Platform Enterprise Agreement' : 'Subscription', metric: m[0], unit: m[1], sku: pl.free ? '-' : sku(k) }; };

  /* ======================= the editable assignments table ======================= */
  function editor(o, opts = {}) {
    const ref = refOf(o); const editing = UI.edit && UI.edit.ref === ref; const ents = editing ? UI.edit.ents : (o.ents || []);
    const isDir = ref.startsWith('dir:');
    const rows = ents.map(e => ({ e, s: svc(e.svc), p: planOf(e.svc, e.plan, kindOf(e)) })).sort((a, b) => a.s.name.localeCompare(b.s.name) || a.e.plan.localeCompare(b.e.plan));
    const qty = r => {
      const e = r.e; const k = keyOf(e);
      if (!numeric(e)) return '<span class="muted" title="Assigned without a numeric quota">Not applicable</span>';
      if (unlimited(k) && !e.limit) return editing && isCpea() ? '<span class="muted">Unlimited</span>' : 'Unlimited';
      if (!editing) return `<b>${e.qty || 0}</b>`;
      const av = available(o, k); const max = av.n === Infinity ? 9999 : av.n;
      return `<span class="row" style="gap:.25rem"><ui5-button icon="less" design="Transparent" tooltip="Decrease" ${(e.qty || 0) <= 0 ? 'disabled' : ''} data-cb="${cb(() => { e.qty = Math.max(0, (e.qty || 0) - 1); render(); })}"></ui5-button>
        <ui5-step-input value="${e.qty || 0}" min="0" max="${max}" style="width:8rem" data-chg="${cb(el => { e.qty = Math.max(0, Math.min(max, +el.value || 0)); render(); })}"></ui5-step-input>
        <ui5-button icon="add" design="Transparent" tooltip="Increase" ${(e.qty || 0) >= max ? 'disabled' : ''} data-cb="${cb(() => { e.qty = Math.min(max, (e.qty || 0) + 1); render(); })}"></ui5-button></span>`;
    };
    const limitCell = r => { const k = keyOf(r.e); if (!unlimited(k) || !numeric(r.e)) return ''; return editing ? `<ui5-checkbox ${r.e.limit ? 'checked' : ''} tooltip="Set a quota limit for this unlimited plan" data-chg="${cb(el => { r.e.limit = el.checked; if (el.checked && !r.e.qty) r.e.qty = 1; render(); })}"></ui5-checkbox>` : (r.e.limit ? 'Yes' : 'No'); };
    const cols = [
      { h: 'Service', f: r => `<b>${esc(r.s.name)}</b><div class="small muted mono">${esc(r.s.tech)} ${iconBtnInline(r.s)}</div>` },
      { h: 'Plan', f: r => `${esc(planLabel(r.p))}${r.p.free ? ' <ui5-tag design="Positive" hide-state-icon>Free</ui5-tag>' : ''}${r.p.rp ? `<div class="small muted">Resource provider: ${esc(r.p.rp.name)}</div>` : ''}` },
      { h: isDir ? 'Directory Quota' : 'Quota Assignment', f: qty },
      ...(isCpea() ? [{ h: 'Set Quota Limit', w: '8rem', f: limitCell }] : []),
      ...(isDir ? [{ h: 'Auto-Assign', w: '7rem', f: r => editing ? `<ui5-checkbox ${r.e.auto ? 'checked' : ''} data-chg="${cb(el => { r.e.auto = el.checked; render(); })}"></ui5-checkbox>` : (r.e.auto ? 'Yes' : 'No') },
        { h: 'Auto-Distribute Amount', w: '10rem', f: r => !r.e.auto || !numeric(r.e) ? '<span class="muted">-</span>' : editing ? `<ui5-step-input value="${r.e.autoAmt || 1}" min="1" style="width:7rem" data-chg="${cb(el => { r.e.autoAmt = +el.value || 1; })}"></ui5-step-input>` : (r.e.autoAmt || 1) }] : []),
      ...(isDir && UI.showSubs[o.id] ? [{ h: 'Assigned to Subaccounts', f: r => { const subs = S.subaccounts.filter(s => managedDirOf(s) === o && s.ents.some(e => keyOf(e) === keyOf(r.e))); return subs.length ? subs.map(s => `${esc(s.name)}: ${s.ents.find(e => keyOf(e) === keyOf(r.e)).qty ?? '-'}`).join('<br>') : '<span class="muted">None</span>'; } }] : []),
      { h: isDir ? 'Remaining Global Quota' : (S.subaccounts.includes(o) && managedDirOf(o) ? 'Remaining Directory Quota' : 'Remaining Global Quota'), f: r => numeric(r.e) ? remainingLabel(o, r.e) : '<span class="muted">-</span>' },
      ...(editing ? [{ h: 'Actions', w: '5rem', f: r => iconBtn('delete', 'Remove Service Plan', () => { UI.edit.ents.splice(UI.edit.ents.indexOf(r.e), 1); render(); }) }] : [])];
    const anyEditing = !!UI.edit;
    const actions = editing ? btn('Add Service Plans', () => addServicePlans(o, UI.edit.ents), '') + btn('Save', () => saveEdit(o), 'primary') + btn('Cancel', () => { UI.edit = null; render(); }, 'ghost')
      : btn(ents.length ? 'Edit' : 'Configure Entitlements', () => { UI.edit = { ref, ents: JSON.parse(JSON.stringify(o.ents || [])) }; render(); }, 'primary', anyEditing ? 'disabled tooltip="Save or cancel the other table first. You can edit one account at a time."' : '');
    return `<div class="card entcard">${opts.noTitle ? '' : ''}<div class="toolbar" style="margin-top:0"><h3 style="margin:0">${opts.title || `${esc(o.name)}`} <span class="muted small">(${typeOf(ref)}${isDir ? ', manages entitlements' : managedDirOf(o) ? `, quota from directory ${esc(managedDirOf(o).name)}` : ''})</span></h3><span class="grow"></span>
      ${isDir ? `<ui5-switch ${UI.showSubs[o.id] ? 'checked' : ''} data-chg="${cb(el => { UI.showSubs[o.id] = el.checked; render(); })}"></ui5-switch><span class="small">Show subaccount assignments</span>` : ''}${actions}</div>
      ${table(cols, rows, { empty: editing ? 'Choose Add Service Plans to entitle services.' : 'No service plans are assigned. Choose Configure Entitlements.' })}</div>`;
  }
  const iconBtnInline = s => `<ui5-button icon="sys-help" design="Transparent" tooltip="Service Details" data-cb="${cb(el => serviceDetails(el, s))}" style="height:1.25rem;min-width:1.25rem"></ui5-button>`;
  function serviceDetails(opener, s) {
    $$('#svcPop').forEach(p => p.remove());
    const pop = document.createElement('ui5-popover'); pop.id = 'svcPop'; pop.setAttribute('header-text', s.name); pop.setAttribute('placement', 'End');
    const q = encodeURIComponent(s.name);
    pop.innerHTML = `<div style="padding:.5rem 1rem;max-width:22rem"><p class="small" style="margin-top:0">${esc(s.desc || '')}</p><ui5-list separators="None">
      <ui5-li icon="course-book" type="Active" data-u="https://help.sap.com/search?q=${q}">Documentation</ui5-li><ui5-li icon="sys-help" type="Active" data-u="https://me.sap.com/servicessupport">Support</ui5-li><ui5-li icon="map-2" type="Active" data-u="https://discovery-center.cloud.sap/search/${q}">SAP Discovery Center</ui5-li></ui5-list></div>`;
    pop.addEventListener('click', e => { const li = e.target.closest('[data-u]'); if (li) window.open(li.dataset.u, '_blank', 'noopener'); });
    pop.addEventListener('close', () => pop.remove()); document.body.appendChild(pop); pop.opener = opener; pop.open = true;
  }
  function saveEdit(o) {
    const draft = UI.edit.ents; const old = o.ents || [];
    const isSa = S.subaccounts.includes(o);
    // checks: enough quota, not below what is in use, removed plans in use
    for (const e of draft) {
      if (!numeric(e) || (unlimited(keyOf(e)) && !e.limit)) continue;
      const av = available(o, keyOf(e)); if (av.missing) return infoDlg('Cannot Save', `<ui5-message-strip design="Negative" hide-close-button>${esc(svc(e.svc).name)} (${esc(e.plan)}) is not assigned to directory ${esc(av.from)}. Assign it to the directory first.</ui5-message-strip>`);
      if ((e.qty || 0) > av.n) return infoDlg('Cannot Save', `<ui5-message-strip design="Negative" hide-close-button>Not enough quota for ${esc(svc(e.svc).name)} (${esc(e.plan)}): ${av.n} left in the ${esc(av.from)}.</ui5-message-strip>`);
      const used = usedBy(o, e); if (isSa && kindOf(e) !== 'subscription' && used > (e.qty || 0)) return infoDlg('Cannot Save', `<ui5-message-strip design="Negative" hide-close-button>${plural(used, 'instance')} of ${esc(svc(e.svc).name)} (${esc(e.plan)}) exist. The quota cannot be lower than ${used}.</ui5-message-strip>`);
      if (!isSa) { const taken = takenFromDir(o, keyOf(e)); if (taken > (e.qty || 0)) return infoDlg('Cannot Save', `<ui5-message-strip design="Negative" hide-close-button>Subaccounts in this directory already use ${taken} of ${esc(svc(e.svc).name)} (${esc(e.plan)}).</ui5-message-strip>`); }
    }
    const removed = old.filter(e => !draft.some(d => keyOf(d) === keyOf(e)));
    const inUse = isSa ? removed.filter(e => usedBy(o, e)) : [];
    const doSave = () => { o.ents = draft; UI.edit = null; C.notify && C.notify(`Entitlements of ${o.name} changed`, `${draft.length} service plans assigned.`, 'None'); commit('Assignments saved'); };
    if (inUse.length) return confirmDlg('Remove Service Plans', `These plans are still used in <b>${esc(o.name)}</b>: ${inUse.map(e => `${esc(svc(e.svc).name)} (${esc(e.plan)})`).join(', ')}. Subscriptions to removed applications stop working and instances can no longer be updated. Save anyway?`, doSave, 'Save', true);
    doSave();
  }

  /* ---------- Add Service Plans dialog ---------- */
  function addServicePlans(o, ents) {
    const isSa = S.subaccounts.includes(o); const md = isSa ? managedDirOf(o) : null;
    const plansFor = c => { let ps = c.plans.map(p => ({ ...p })); if (c.tech === 'postgresql-db' && C.rpPlans) ps = ps.concat(C.rpPlans()); return ps; };
    // in a managed directory only what the directory holds can be assigned
    const offered = c => plansFor(c).filter(p => !md || (md.ents || []).some(e => e.svc === c.tech && e.plan === p.name && kindOf(e) === p.kind));
    let q = ''; let sel = null; const picked = new Map();
    const list = () => CATALOG.filter(c => offered(c).length && (!q || (c.name + ' ' + c.tech).toLowerCase().includes(q.toLowerCase())));
    const { d, close } = dialogShell(`${esc(o.name)} Entitlements`, 'xl');
    const draw = () => {
      const L = list(); if (!sel || !L.includes(sel)) sel = L[0] || null;
      const plans = sel ? offered(sel) : [];
      d.innerHTML = `<div class="dlg-content asp"><div class="asp-left"><ui5-input id="aspq" class="search" style="width:100%" placeholder="Search services" value="${esc(q)}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
          <ui5-list id="aspl" selection-mode="Single" style="margin-top:.5rem">${L.map(c => `<ui5-li data-t="${esc(c.tech)}" description="${esc(c.tech)}" ${c === sel ? 'selected' : ''} additional-text="${[...picked.keys()].filter(k => k.startsWith(c.tech + ':')).length || ''}">${esc(c.name)}</ui5-li>`).join('') || '<ui5-li>No services found</ui5-li>'}</ui5-list></div>
        <div class="asp-right">${sel ? `<h3 style="margin-top:0">${esc(sel.name)}</h3><div class="small muted mono">${esc(sel.tech)}</div><p class="small">${esc(sel.desc || '')}</p>
          ${md ? `<ui5-message-strip design="Information" hide-close-button>Only plans assigned to directory ${esc(md.name)} are shown.</ui5-message-strip>` : ''}
          <h4>Available Plans</h4>${plans.map(p => { const k = `${sel.tech}:${p.name}:${p.kind}`; const already = ents.some(e => keyOf(e) === k);
            return `<div class="planrow ${already ? 'dim' : ''}"><ui5-checkbox data-k="${esc(k)}" ${picked.has(k) || already ? 'checked' : ''} ${already ? 'disabled' : ''} text="${esc(planLabel(p))}"></ui5-checkbox>${p.free ? '<ui5-tag design="Positive" hide-state-icon>Free</ui5-tag>' : ''}${p.kind === 'subscription' ? '<ui5-tag design="Information" hide-state-icon>Application</ui5-tag>' : ''}
              <div class="hint">${esc(p.desc || '')}${already ? ' · Already assigned' : ''}${unlimited(k) ? '' : ` · Global quota ${gq(k)}`}</div></div>`; }).join('')}` : '<ui5-illustrated-message name="NoSearchResults" title-text="No services"></ui5-illustrated-message>'}</div></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="aspok" ${picked.size ? '' : 'disabled'}>Add ${picked.size} Service Plan${picked.size === 1 ? '' : 's'}</ui5-button>${btn('Cancel', close, 'ghost')}</div>`;
      const inp = $('#aspq', d); inp.addEventListener('input', () => { q = inp.value; draw(); const n = $('#aspq', d); n.focus(); });
      $('#aspl', d).addEventListener('selection-change', e => { const it = e.detail.selectedItems[0]; if (it && it.dataset.t) { sel = CATALOG.find(c => c.tech === it.dataset.t); draw(); } });
      $$('ui5-checkbox[data-k]', d).forEach(cbx => cbx.addEventListener('change', () => { if (cbx.checked) picked.set(cbx.dataset.k, true); else picked.delete(cbx.dataset.k); draw(); }));
      $('#aspok', d).addEventListener('click', () => {
        picked.forEach((_, k) => { const [t, p, kind] = k.split(':'); const e = { svc: t, plan: p, kind, qty: null };
          if (numeric(e) && !unlimited(k)) { const av = available(o, k); e.qty = Math.min(1, Math.max(0, av.n)); } ents.push(e); });
        close(); render(); });
    };
    draw();
  }

  /* ======================= ENTITY ASSIGNMENTS (global account) ======================= */
  const allRefs = () => [...S.directories.filter(d => d.manageEnt).map(d => 'dir:' + d.id), ...S.subaccounts.map(s => 'sa:' + s.id)];
  C.GA['entity-assignments'] = () => {
    if (!UI.sel) UI.sel = [allRefs().find(r => r.startsWith('sa:'))].filter(Boolean);
    UI.sel = UI.sel.filter(r => entObj(r));
    const tokens = UI.sel.map(r => `<ui5-token slot="tokens" text="${esc(nameOf(r))}" data-ref="${r}"></ui5-token>`).join('');
    const picker = `<div class="toolbar"><ui5-label show-colon>Directories / Subaccounts</ui5-label><ui5-multi-input id="entPick" show-value-help-icon placeholder="Select entities" style="min-width:26rem;max-width:44rem">${tokens}</ui5-multi-input></div>`;
    const body = !UI.sel.length ? '<ui5-illustrated-message name="BeforeSearch" title-text="Select directories or subaccounts" subtitle-text="Choose the value help in Directories / Subaccounts."></ui5-illustrated-message>'
      : UI.tab === 'manage' ? UI.sel.map(r => editor(entObj(r))).join('') : commercialView(UI.sel.map(entObj));
    return { html: head('Entity Assignments') +
      learn('<b>Entitlements</b> say which services and plans an account may use; <b>quota</b> says how many units. The global account gets them from your contract; here you hand them out to subaccounts, or to directories that manage entitlements. You edit one account at a time. Without an entitlement a service is not offered in the subaccount\'s Service Marketplace.', 'docs') +
      tabsCb([{ id: 'manage', label: 'Manage Assignments' }, { id: 'commercial', label: 'View Commercial Information' }], UI.tab, t => { UI.tab = t; render(); }) + picker + body,
      after: () => { const mi = $('#entPick'); if (!mi) return; mi.addEventListener('value-help-trigger', pickEntities); mi.addEventListener('token-delete', e => { (e.detail.tokens || []).forEach(t => { UI.sel = UI.sel.filter(r => r !== t.dataset.ref); }); render(); }); } };
  };
  function pickEntities() {
    const refs = allRefs(); const chosen = new Set(UI.sel); let q = '';
    const { d, close } = dialogShell('Select Subaccounts and Directories', 'wide');
    const draw = () => {
      const list = refs.filter(r => !q || nameOf(r).toLowerCase().includes(q.toLowerCase()));
      d.innerHTML = `<div class="dlg-content"><ui5-input id="peq" class="search" style="width:100%" placeholder="Search" value="${esc(q)}"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input>
        <div class="tablewrap" style="margin-top:.5rem"><ui5-table id="pet"><ui5-table-selection-multi slot="features" selected="${[...chosen].join(' ')}"></ui5-table-selection-multi>
        <ui5-table-header-row slot="headerRow"><ui5-table-header-cell>Name</ui5-table-header-cell><ui5-table-header-cell>Type</ui5-table-header-cell><ui5-table-header-cell>Region</ui5-table-header-cell><ui5-table-header-cell>Parent</ui5-table-header-cell></ui5-table-header-row>
        ${list.map(r => { const o = entObj(r); return `<ui5-table-row row-key="${r}"><ui5-table-cell><b>${esc(o.name)}</b></ui5-table-cell><ui5-table-cell>${typeOf(r)}</ui5-table-cell><ui5-table-cell>${r.startsWith('sa:') ? esc(region(o.region).label) : ''}</ui5-table-cell><ui5-table-cell>${esc(r.startsWith('sa:') ? (o.dir ? DIR(o.dir).name : S.ga.name) : (o.parent ? DIR(o.parent).name : S.ga.name))}</ui5-table-cell></ui5-table-row>`; }).join('')}</ui5-table></div>
        <div class="hint">Only directories that manage entitlements are listed.</div></div>
        <div slot="footer" class="dlg-foot"><ui5-button design="Emphasized" id="peok">Select</ui5-button>${btn('Cancel', close, 'ghost')}</div>`;
      const inp = $('#peq', d); inp.addEventListener('input', () => { q = inp.value; draw(); $('#peq', d).focus(); });
      $('ui5-table-selection-multi', d).addEventListener('change', e => { const vis = new Set(list); [...chosen].filter(r => vis.has(r)).forEach(r => chosen.delete(r)); String(e.target.selected || '').split(' ').filter(Boolean).forEach(r => chosen.add(r)); });
      $('#peok', d).addEventListener('click', () => { UI.sel = refs.filter(r => chosen.has(r)); close(); render(); });
    };
    draw();
  }
  function commercialView(objs) {
    const rows = objs.flatMap(o => (o.ents || []).map(e => ({ o, e, k: keyOf(e), c: commercial(keyOf(e)) })));
    return learn('This view shows how the technical service plans relate to your contract: the commercial model, the billing metric and the product ID (SKU) on your balance statement. You cannot change assignments here. The product IDs in this dummy are made up.', 'docs') +
      table([{ h: 'Account', f: r => esc(r.o.name) }, { h: 'Service', f: r => esc(svc(r.e.svc).name) }, { h: 'Plan', f: r => esc(r.e.plan) }, { h: 'Commercial Model', f: r => esc(r.c.model) }, { h: 'Metric', f: r => esc(r.c.metric) }, { h: 'Unit', f: r => esc(r.c.unit) }, { h: 'Product ID', f: r => `<span class="mono">${esc(r.c.sku)}</span>` }, { h: 'Quota', f: r => numeric(r.e) ? (r.e.qty ?? 'Unlimited') : '-' }], rows, { empty: 'No assignments.' });
  }

  /* ======================= SERVICE ASSIGNMENTS (global account, view only) ======================= */
  C.GA['service-assignments'] = ctx => {
    if (ctx.q.rp !== undefined && ctx.q.rp !== UI.saRp) { UI.saRp = ctx.q.rp; UI.saSrc = ctx.q.rp ? 'rp:' + ctx.q.rp : ''; }
    const rows = []; CATALOG.forEach(c => { const ps = c.plans.slice(); if (c.tech === 'postgresql-db' && C.rpPlans) ps.push(...C.rpPlans()); ps.forEach(p => rows.push({ c, p, k: `${c.tech}:${p.name}:${p.kind}` })); });
    const holders = k => [...S.directories.filter(d => d.manageEnt && (d.ents || []).some(e => keyOf(e) === k)).map(d => 'dir:' + d.id), ...S.subaccounts.filter(s => s.ents.some(e => keyOf(e) === k)).map(s => 'sa:' + s.id)];
    const src = r => r.p.rp ? 'rp:' + r.p.rp.tech : r.p.free ? 'free' : 'contract';
    const q = UI.saQ.toLowerCase();
    const f = rows.filter(r => (!q || (r.c.name + ' ' + r.c.tech + ' ' + r.p.name).toLowerCase().includes(q)) && (!UI.saSrc || src(r) === UI.saSrc));
    const rps = (S.ga.resourceProviders || []);
    const toolbar = `<div class="toolbar">${searchBox(UI.saQ, v => { UI.saQ = v; render(); }, 'Search services or plans')}
      <ui5-select style="width:20rem" data-chg="${cb(el => { UI.saSrc = el.value; render(); })}"><ui5-option value="" ${!UI.saSrc ? 'selected' : ''}>Entitlement Source: All</ui5-option><ui5-option value="contract" ${UI.saSrc === 'contract' ? 'selected' : ''}>${esc(S.ga.commercial)}</ui5-option><ui5-option value="free" ${UI.saSrc === 'free' ? 'selected' : ''}>Free Service Plans</ui5-option>${rps.map(r => `<ui5-option value="rp:${esc(r.tech)}" ${UI.saSrc === 'rp:' + r.tech ? 'selected' : ''}>Resource Provider: ${esc(r.name)}</ui5-option>`).join('')}</ui5-select>
      <span class="grow"></span><ui5-switch ${UI.saCom ? 'checked' : ''} data-chg="${cb(el => { UI.saCom = el.checked; render(); })}"></ui5-switch><span class="small">Show commercial info</span></div>`;
    let body;
    if (UI.saView === 'all') {
      body = table([{ h: 'Service', f: r => `<b>${esc(r.c.name)}</b><div class="small muted mono">${esc(r.c.tech)}</div>` }, { h: 'Plan', f: r => `${esc(planLabel(r.p))}${r.p.rp ? `<div class="small muted">Resource provider: ${esc(r.p.rp.name)}</div>` : ''}` },
        { h: 'Global Quota', f: r => unlimited(r.k) ? 'Unlimited' : gq(r.k) }, { h: 'Assigned', f: r => { if (!numeric({ svc: r.c.tech, plan: r.p.name, kind: r.p.kind })) return '<span class="muted">-</span>'; const n = takenFromGa(r.k); return n || '-'; } }, { h: 'Remaining', f: r => !numeric({ svc: r.c.tech, plan: r.p.name, kind: r.p.kind }) ? '<span class="muted">Not applicable</span>' : unlimited(r.k) ? 'Unlimited' : gq(r.k) - takenFromGa(r.k) },
        { h: 'Assigned To', f: r => { const hs = holders(r.k); return hs.length ? `<ui5-link data-cb="${cb(() => showHolders(r, hs))}">${plural(hs.length, 'account')}</ui5-link>` : '<span class="muted">-</span>'; } },
        ...(UI.saCom ? [{ h: 'Entitlement Source', f: r => esc(commercial(r.k).model) }, { h: 'Metric', f: r => esc(commercial(r.k).metric) }, { h: 'Product ID', f: r => `<span class="mono">${esc(commercial(r.k).sku)}</span>` }] : [])], f, { empty: 'No service plans match.' });
    } else {
      const svcs = [...new Set(f.map(r => r.c))]; const cur = svcs.find(c => c.tech === UI.saSvc) || svcs[0];
      const prs = f.filter(r => cur && r.c === cur);
      body = `<div class="split"><div class="card" style="padding:.5rem 0"><ui5-list selection-mode="Single" data-chg="${cb(() => {})}" id="sasl">${svcs.map(c => `<ui5-li data-t="${esc(c.tech)}" description="${esc(c.tech)}" ${c === cur ? 'selected' : ''}>${esc(c.name)}</ui5-li>`).join('')}</ui5-list></div>
        <div>${cur ? `<h2 style="margin-top:0">${esc(cur.name)}</h2>` + prs.map(r => `<div class="card"><h3>${esc(planLabel(r.p))} <span class="small muted">Global quota: ${unlimited(r.k) ? 'Unlimited' : gq(r.k)}</span></h3>${table([{ h: 'Account', f: ref => `<a href="${ref.startsWith('sa:') ? C.saH(entObj(ref), 'entitlements') : `${base}/dir/${ref.slice(4)}/entitlements`}">${esc(nameOf(ref))}</a>` }, { h: 'Type', f: typeOf }, { h: 'Quota', f: ref => { const e = (entObj(ref).ents || []).find(x => keyOf(x) === r.k); return numeric(e) ? (e.qty ?? 'Unlimited') : 'Not applicable'; } }], holders(r.k), { empty: 'Not assigned to any account.' })}</div>`).join('') : ''}</div></div>`;
    }
    return { html: head('Service Assignments') + learn('<b>Service Assignments</b> shows every service plan your global account is entitled to, how much quota it has and which directories and subaccounts got it. This page is only for viewing; you assign on Entity Assignments.', 'docs') +
      seg(['All Services', 'Assignments by Service'], UI.saView === 'all' ? 'All Services' : 'Assignments by Service', t => { UI.saView = t === 'All Services' ? 'all' : 'svc'; render(); }) + toolbar + body,
      after: () => { const l = $('#sasl'); if (l) l.addEventListener('selection-change', e => { const it = e.detail.selectedItems[0]; if (it) { UI.saSvc = it.dataset.t; render(); } }); } };
  };
  function showHolders(r, hs) {
    infoDlg(`${r.c.name} (${planLabel(r.p)}) - Assigned To`, table([{ h: 'Account', f: ref => `<a href="${ref.startsWith('sa:') ? C.saH(entObj(ref), 'entitlements') : `${base}/dir/${ref.slice(4)}/entitlements`}" data-cb="${cb(() => { $$('.overlay').forEach(o => o.remove()); go(ref.startsWith('sa:') ? C.saH(entObj(ref), 'entitlements') : `${base}/dir/${ref.slice(4)}/entitlements`); })}">${esc(nameOf(ref))}</a>` }, { h: 'Type', f: typeOf },
      { h: 'Quota', f: ref => { const e = (entObj(ref).ents || []).find(x => keyOf(x) === r.k); return numeric(e) ? (e.qty ?? 'Unlimited') : 'Not applicable'; } }], hs), 'wide');
  }

  /* ======================= directory and subaccount pages ======================= */
  C.DIRP.entitlements = d => {
    if (!d.manageEnt) return head(`Directory: ${esc(d.name)} - Entitlements`) +
      `<div class="card"><ui5-illustrated-message name="NoData" title-text="This directory does not manage entitlements" subtitle-text="Its subaccounts get their quota straight from the global account."></ui5-illustrated-message><div style="text-align:center">${btn('Enable Entitlement Management', () => enableDirEnt(d), 'primary')}</div></div>`;
    return head(`Directory: ${esc(d.name)} - Entitlements`, btn('Disable Entitlement Management', () => disableDirEnt(d), 'ghost')) +
      learn('This directory <b>manages entitlements</b>: you reserve quota for it from the global account, and its subaccounts can only get plans and quota that the directory holds. <b>Auto-Assign</b> gives a plan automatically to every new subaccount created in the directory.', 'docs') + editor(d);
  };
  function enableDirEnt(d) {
    const up = []; let x = d.parent ? DIR(d.parent) : null; while (x) { if (x.manageEnt) up.push(x); x = x.parent ? DIR(x.parent) : null; }
    const down = S.directories.filter(y => y.manageEnt && (() => { let z = y.parent ? DIR(y.parent) : null; while (z) { if (z === d) return true; z = z.parent ? DIR(z.parent) : null; } return false; })());
    const pathManaged = [...up, ...down];
    if (pathManaged.length) return infoDlg('Entitlements Enablement', `<ui5-message-strip design="Critical" hide-close-button>${esc(pathManaged[0].name)} in the same path already manages entitlements. Only one directory in a path can.</ui5-message-strip>`);
    confirmDlg('Entitlements Enablement', 'Quota is allocated to the directory from the global account quota and is then available to its subaccounts. Only one directory in a path can be set to manage entitlements. The current assignments of the subaccounts are added to the directory.', () => {
      d.manageEnt = true; d.ents = d.ents || [];
      S.subaccounts.filter(s => inDir(s, d)).forEach(s => s.ents.forEach(e => { const k = keyOf(e); const de = d.ents.find(x => keyOf(x) === k); if (de) { if (e.qty != null) de.qty = (de.qty || 0) + e.qty; } else d.ents.push({ svc: e.svc, plan: e.plan, kind: kindOf(e), qty: e.qty }); }));
      commit('Entitlement management enabled');
    }, 'Enable');
  }
  function disableDirEnt(d) {
    confirmDlg('Disable Entitlement Management', `The directory quota goes back to the global account. Subaccounts in <b>${esc(d.name)}</b> keep their assignments, which are then taken from the global account.${d.manageUsers ? ' User management is turned off too.' : ''}`, () => { d.manageEnt = false; d.manageUsers = false; d.manageAuth = false; d.ents = []; commit('Entitlement management disabled'); }, 'Disable', true);
  }
  C.SAP.entitlements = sa => head(`Subaccount: ${esc(sa.name)} - Entitlements`) +
    learn(`Service plans and quota this subaccount may use. ${managedDirOf(sa) ? `They come from directory <b>${esc(managedDirOf(sa).name)}</b>, which manages entitlements.` : 'They come from the global account.'} Only global account administrators can change them. After you add a plan, it is offered in the Service Marketplace.`, 'docs') + editor(sa, { title: 'Entitlements' });
  Object.assign(C, { entEditor2: editor, managedDirOf, keyOf2: keyOf, numeric });
})();
