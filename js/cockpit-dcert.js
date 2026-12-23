/* BTP Cockpit: Connectivity > Destination Certificates and Destination Trust.
   From SAP Help (Connectivity, Destination Service: Manage Destination Certificates, Certificate Types, Automatic Renewal
   of Generated Certificates, Manage Trust) and its screenshots: certificates list (Name, Type) with a details column
   (single certificate: validity, subject, issuer; key store: content entries) and a Create Certificate column
   (Generation Method External service / Import; name, SAP Certificate Service, file extension, CN, validity, password,
   automatic renewal); Destination Trust with context levels, Generate Trust, active and passive trust certificates,
   Export, Renew, Generate, Make Active (rotate), Delete, expiry warning. */
'use strict';
(function () {
  const C = window.Cockpit;
  const U = C.dcUI = C.dcUI || { full: false, draft: null, tfull: false };
  const H = (sa, p = '') => C.saH(sa, 'destcerts' + (p ? '/' + p : ''));
  const ib = (icon, tip, fn, extra = '') => `<ui5-button design="Transparent" icon="${icon}" tooltip="${esc(tip)}" ${extra} data-cb="${cb(fn)}"></ui5-button>`;
  const DAY = 864e5;
  const fmtD = t => new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const fmtDT = t => new Date(t).toLocaleString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const CA = { cn: 'SAP Cloud Platform Client CA', dn: 'CN=SAP Cloud Platform Client CA, OU=SAP Cloud Platform Clients, O=SAP SE, L=Walldorf, C=DE' };
  const ROOT = { cn: 'SAP Cloud Root CA', dn: 'CN=SAP Cloud Root CA, O=SAP SE, L=Walldorf, C=DE' };
  const KEYSTORE = ['P12', 'PFX', 'JKS'];
  const addVal = (from, n, unit) => { const d = new Date(from); if (unit === 'days') d.setDate(d.getDate() + n); else if (unit === 'months') d.setMonth(d.getMonth() + n); else d.setFullYear(d.getFullYear() + n); return d.getTime(); };
  const renewAt = c => { const days = (c.to - c.from) / DAY; const before = days <= 1 ? 0.5 : days <= 14 ? 1 : days <= 31 ? 3 : days <= 154 ? 7 : 30; return c.to - before * DAY; };

  function certs(sa) {
    sa.destCerts = sa.destCerts || (sa.id === 'sa-build' ? [mkGen(sa, 'build-client', 'P12', 'build-client.p12', 12, 'months', true, Date.now() - 40 * DAY)] : []);
    sa.destCerts.forEach(c => { c.file = c.file || `${c.name}.${c.ext.toLowerCase()}`; });
    // automatic renewal job: renew generated certificates that passed their threshold
    sa.destCerts.forEach(c => { if (c.method === 'generated' && c.auto && Date.now() >= renewAt(c)) { const dur = c.to - c.from; c.from = Date.now(); c.to = c.from + dur; c.renewed = (c.renewed || 0) + 1; } });
    return sa.destCerts;
  }
  C.dcCerts = certs;
  function mkGen(sa, name, ext, cn, n, unit, auto, from = Date.now()) {
    const subj = `CN=${cn}, L=${sa.subdomain}, OU=${sa.saId || sa.id}, OU=Canary, OU=SAP Cloud Platform Clients, O=SAP SE, C=DE`;
    return { id: uid(), name, ext, method: 'generated', cn, from, to: addVal(from, n, unit), validity: [n, unit], auto, subject: subj, issuer: CA.dn, pw: KEYSTORE.includes(ext),
      entries: [{ cn: 'private key', type: 'Private Key' }, { cn, type: 'X.509 Certificate', subject: subj, issuer: CA.dn }, { cn: CA.cn, type: 'X.509 Certificate', subject: CA.dn, issuer: ROOT.dn }, { cn: ROOT.cn, type: 'X.509 Certificate', subject: ROOT.dn, issuer: ROOT.dn }] };
  }
  const isStore = c => !!(c.entries && c.entries.length);
  const usedBy = (sa, c) => (sa.dests || []).filter(d => d.f && (d.f.KeyStoreLocation === c.file || d.f.TrustStoreLocation === c.file)).map(d => d.name);
  const colHead = (sa, title, acts) => `<div class="mk-mh ds-mh"><div class="ds-mhrow"><h2>${title}</h2><span class="grow"></span>${acts}<span class="ds-sep"></span>${ib(U.full ? 'exit-full-screen' : 'full-screen', U.full ? 'Exit Full Screen' : 'Enter Full Screen', () => { U.full = !U.full; render(); })}${ib('decline', 'Close', () => { U.full = false; U.draft = null; go(H(sa)); })}</div></div>`;
  const kv = (l, v) => `<div class="ds-kv"><span>${l}:</span><div>${v}</div></div>`;
  const dnLines = dn => esc(dn).split(', ').join(',<br>');
  const radios = (sel, dis = true) => ['External service', 'Import'].map(x => `<ui5-radio-button name="dcm${Math.random()}" text="${x}" ${x === sel ? 'checked' : ''} ${dis ? 'disabled' : ''}></ui5-radio-button>`).join('<br>');

  function detail(sa, c) {
    const used = usedBy(sa, c); const soon = c.to - Date.now() < 30 * DAY;
    const del = () => confirmDlg('Delete Certificate', `Delete <b>${esc(c.file)}</b>?${used.length ? ` It is used by the destination${used.length > 1 ? 's' : ''} <b>${used.map(esc).join(', ')}</b>, which will stop working.` : ''} This cannot be undone.`, () => { sa.destCerts = sa.destCerts.filter(x => x !== c); save(); go(H(sa)); toast('Certificate deleted'); }, 'Delete', true);
    const exp = () => { const pem = `-----BEGIN CERTIFICATE-----\nMIID${btoa(c.subject || c.cn).replace(/=/g, '')}${uid()}${uid()}\n-----END CERTIFICATE-----\n`; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([isStore(c) && c.ext !== 'PEM' ? `${c.ext} key store (dummy content)\n` + pem : pem])); a.download = c.file; document.body.appendChild(a); a.click(); a.remove(); toast(`${c.file} exported`); };
    const acts = `<ui5-button id="dcExport" data-cb="${cb(exp)}">Export</ui5-button><ui5-button id="dcDelete" data-cb="${cb(del)}">Delete</ui5-button>`;
    const body = isStore(c)
      ? `<div class="ds-card"><h4>Content</h4><table class="is-tbl" style="margin-top:.5rem"><tr><th>Common Name</th><th style="text-align:right">Type</th><th></th></tr>${c.entries.map((e, n) => `<tr class="dc-ent" data-ent="${n}" data-cb="${cb(() => entryDlg(c, e))}"><td>${e.type === 'Private Key' ? `<i>${esc(e.cn)}</i>` : esc(e.cn)}</td><td style="text-align:right">${e.type}</td><td class="is-act"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`).join('')}</table></div>`
      : `<div class="ds-card"><h4>Certificate Details</h4><div class="ds-cols" style="margin-top:.75rem"><div>${kv('Validity', `from ${fmtD(c.from)}<br>to ${soon ? `<ui5-tag design="Critical" hide-state-icon>${fmtD(c.to)}</ui5-tag>` : fmtD(c.to)}`)}${kv('Subject', dnLines(c.subject))}</div><div><div class="ds-kv" style="height:2.6rem"></div>${kv('Issued By', dnLines(c.issuer))}</div></div></div>`;
    const cre = `<div class="ds-card"><h4>Creation Details</h4><div class="ds-kv" style="margin-top:.75rem"><span>Generation Method:</span><div>${radios(c.method === 'generated' ? 'External service' : 'Import')}</div></div>${c.method === 'generated' ? kv('Generation Service', 'SAP Certificate Service') + kv('Validity', `from ${fmtD(c.from)} to ${fmtD(c.to)} (${c.validity[0]} ${c.validity[1]})`) + kv('Automatic Renewal', c.auto ? `On <span class="small muted">(next renewal around ${fmtD(renewAt(c))}${c.renewed ? `; renewed ${c.renewed} time${c.renewed > 1 ? 's' : ''}` : ''})</span>` : 'Off') : kv('File Name', esc(c.fileName || c.file))}</div>`;
    const use = `<div class="ds-card"><h4>Used By</h4><p class="small">${used.length ? used.map(n => `<a href="${C.saH(sa, 'destinations/' + encodeURIComponent(n))}">${esc(n)}</a>`).join(', ') : 'No destination references this certificate yet. Choose it as Key Store Location (ClientCertificateAuthentication) or Trust Store Location in a destination.'}</p></div>`;
    return colHead(sa, esc(c.file), acts) + `<div class="mk-mb">${body}${cre}${use}</div>`;
  }
  function entryDlg(c, e) {
    if (e.type === 'Private Key') return infoDlg('private key', `<p>The private key of <b>${esc(c.file)}</b> is stored in the key store and never shown in the cockpit. Applications get it through the Destination service when they use a destination with this key store.</p>`, 'sm');
    infoDlg(esc(e.cn), `${kv('Type', e.type)}${kv('Validity', `from ${fmtD(c.from)}<br>to ${fmtD(e.cn === c.cn ? c.to : addVal(c.from, 10, 'years'))}`)}${kv('Subject', dnLines(e.subject || ''))}${kv('Issued By', dnLines(e.issuer || ''))}`, 'sm');
  }

  function editor(sa) {
    const dr = U.draft; if (!dr) return null; const err = dr.err || {};
    const set = (k, v, rr) => { dr[k] = v; if (rr) render(); };
    const inp = (k, label, o = {}) => `<div class="ds-fld"><ui5-label ${o.req ? 'required' : ''} show-colon>${label}${o.tip ? ` <ui5-icon name="hint" class="cf-hint" title="${esc(o.tip)}"></ui5-icon>` : ''}</ui5-label><ui5-input data-k="${k}" ${o.pw ? 'type="Password"' : ''} ${o.num ? 'type="Number"' : ''} value="${esc(dr[k] ?? '')}" placeholder="${esc(o.ph || '')}" ${err[k] ? 'value-state="Negative"' : ''} data-inp="${cb(el => set(k, el.value))}">${err[k] ? `<div slot="valueStateMessage">${esc(err[k])}</div>` : ''}</ui5-input></div>`;
    const gen = dr.method === 'External service';
    const exts = gen ? ['PEM', 'P12', 'JKS', 'PFX'] : [];
    let det;
    if (gen) det = inp('name', 'Name', { req: 1 }) + `<div class="ds-fld"><ui5-label required show-colon>Generation Service</ui5-label><ui5-input readonly value="SAP Certificate Service"></ui5-input></div>`
      + `<div class="ds-fld"><ui5-label required show-colon>File Extension</ui5-label><ui5-select data-k="ext" data-chg="${cb(el => set('ext', el.selectedOption.value, true))}">${exts.map(x => `<ui5-option value="${x}" ${dr.ext === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select></div>`
      + inp('cn', 'Common Name (CN)', { ph: (dr.name || 'mycert') + '.' + dr.ext.toLowerCase(), tip: 'The CN of the certificate subject. The rest of the subject DN is set by the service.' })
      + `<div class="ds-fld"><ui5-label show-colon>Validity</ui5-label><div class="ds-row"><ui5-input type="Number" style="width:8rem;flex:none" value="${esc(dr.vn)}" data-k="vn" data-inp="${cb(el => set('vn', el.value))}"></ui5-input><ui5-select data-chg="${cb(el => set('vu', el.selectedOption.value))}">${['days', 'months', 'years'].map(x => `<ui5-option value="${x}" ${dr.vu === x ? 'selected' : ''}>${x}</ui5-option>`).join('')}</ui5-select></div></div>`
      + (KEYSTORE.includes(dr.ext) ? inp('pw', 'Password', { pw: 1, req: 1 }) : inp('pw', 'Password', { pw: 1, tip: 'Optional for PEM: protects the private key when the certificate is read with the Destination service REST API.' }))
      + `<div class="ds-fld"><ui5-label show-colon>Automatic Renewal</ui5-label>${['On', 'Off'].map(x => `<ui5-radio-button name="dcAuto" text="${x}" ${(dr.auto ? 'On' : 'Off') === x ? 'checked' : ''} data-cb="${cb(() => set('auto', x === 'On', true))}"></ui5-radio-button>`).join('')}</div>`
      + `<div class="ds-fld"><ui5-label show-colon>Certificate Signing Request (optional)</ui5-label><ui5-file-uploader id="dcCsr" accept=".csr,.pem" placeholder="${esc(dr.csrName || 'No file chosen')}" data-chg="${cb(el => { const f = el.files && el.files[0]; if (f) set('csrName', f.name, true); })}"><ui5-button icon="upload">Browse…</ui5-button></ui5-file-uploader><span class="small muted">The service still sets the whole subject DN, but uses your own private key instead of generating one.</span></div>`;
    else det = `<div class="ds-fld"><ui5-label required show-colon>Certificate File</ui5-label><ui5-file-uploader id="dcFile" accept=".jks,.pfx,.pem,.cer,.crt,.p12" placeholder="${esc(dr.fileName || 'No file chosen')}" ${err.file ? 'value-state="Negative"' : ''} data-chg="${cb(el => { const f = el.files && el.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { dr.fileName = f.name; dr.content = String(r.result || ''); if (!dr.name) dr.name = f.name.replace(/\.[^.]+$/, ''); render(); }; r.readAsText(f); })}"><ui5-button icon="upload">Upload</ui5-button></ui5-file-uploader><span class="small muted">JKS, PFX, PEM, CER, CRT or P12. The file must contain the entire certificate chain. Uploaded certificates can't be renewed automatically.</span></div>`
      + inp('name', 'Name', { req: 1 }) + (/\.(p12|pfx|jks)$/i.test(dr.fileName || '') ? inp('pw', 'Password', { pw: 1, req: 1 }) : '');
    return colHead(sa, 'Create Certificate', '') + `<div class="mk-mb ds-edit"><div class="ds-card"><h4>Generation Method</h4><div class="ds-fld" style="margin-top:.75rem"><ui5-label required show-colon>Generation Method</ui5-label>${['External service', 'Import'].map(x => `<ui5-radio-button name="dcMethod" text="${x}" ${dr.method === x ? 'checked' : ''} data-cb="${cb(() => set('method', x, true))}"></ui5-radio-button>`).join('')}</div></div>
      <div class="ds-card"><h4>Generation Details</h4><div style="margin-top:.75rem">${det}</div></div></div>
      <div class="ds-foot"><ui5-button design="Emphasized" id="dcSave" data-cb="${cb(() => saveDraft(sa))}">Create</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => { U.draft = null; U.full = false; go(H(sa)); })}">Discard</ui5-button></div>`;
  }
  function saveDraft(sa) {
    const dr = U.draft, e = {}; const gen = dr.method === 'External service';
    if (!dr.name) e.name = 'Enter a name'; else if (!/^[A-Za-z0-9._-]+$/.test(dr.name)) e.name = 'Use letters, numbers, ".", "_" and "-"';
    const ext = gen ? dr.ext : ((dr.fileName || '').split('.').pop() || '').toUpperCase();
    if (!gen && !dr.fileName) e.file = 'Upload a certificate file';
    if (!gen && dr.fileName && !['JKS', 'PFX', 'PEM', 'CER', 'CRT', 'P12'].includes(ext)) e.file = 'Unsupported file type';
    if (!e.name && certs(sa).some(c => c.file === `${dr.name}.${ext.toLowerCase()}`)) e.name = 'A certificate with this name and type already exists';
    if (KEYSTORE.includes(ext) && !dr.pw) e.pw = 'Enter the key store password';
    if (gen && !(+dr.vn > 0)) e.vn = 'Enter a validity';
    if (Object.keys(e).length) { dr.err = e; render(); toast(e.file || 'Check the highlighted fields'); return; }
    let c;
    if (gen) { c = mkGen(sa, dr.name, ext, dr.cn || `${dr.name}.${ext.toLowerCase()}`, +dr.vn, dr.vu, !!dr.auto); c.pass = dr.pw || ''; }
    else { const txt = dr.content || ''; const hasKey = /PRIVATE KEY/.test(txt) || KEYSTORE.includes(ext); const cn = (txt.match(/CN=([^,\n/]+)/) || [])[1] || dr.name;
      const subj = `CN=${cn}, O=Example, C=DE`; c = { id: uid(), name: dr.name, ext, method: 'import', fileName: dr.fileName, cn, from: Date.now() - 30 * DAY, to: Date.now() + 700 * DAY, subject: subj, issuer: /BEGIN CERTIFICATE[\s\S]*BEGIN CERTIFICATE/.test(txt) || hasKey ? 'CN=Example Issuing CA, O=Example, C=DE' : subj, pw: KEYSTORE.includes(ext) };
      if (hasKey) c.entries = [{ cn: 'private key', type: 'Private Key' }, { cn, type: 'X.509 Certificate', subject: subj, issuer: c.issuer }, { cn: 'Example Issuing CA', type: 'X.509 Certificate', subject: c.issuer, issuer: 'CN=Example Root CA, O=Example, C=DE' }]; }
    c.file = `${c.name}.${c.ext.toLowerCase()}`; certs(sa).push(c); U.draft = null; U.full = false; save(); go(H(sa, c.id)); toast(gen ? 'Certificate generated' : 'Certificate uploaded');
  }

  function listCol(sa, sel, draft) {
    const list = certs(sa);
    const rows = (draft ? `<tr class="on"><td>${esc(draft.name || 'New Certificate')} <ui5-tag design="Information" hide-state-icon>Draft</ui5-tag></td><td></td><td></td></tr>` : '') + list.map(c => `<tr data-row="${c.id}" class="${sel === c.id ? 'on' : ''}"><td>${esc(c.name)}</td><td>${c.ext}</td><td class="is-act"><ui5-icon name="slim-arrow-right"></ui5-icon></td></tr>`).join('');
    const create = () => { U.draft = { method: 'External service', name: '', ext: 'PEM', cn: '', vn: '1', vu: 'years', pw: '', auto: true }; go(H(sa, '~new')); };
    return head(`Subaccount: ${esc(sa.name)} - Certificates`, '', `All: ${list.length}`)
      + (list.length || draft ? `<div class="mk-card"><div class="ds-tb"><span class="grow"></span><ui5-button design="Emphasized" id="dcCreate" data-cb="${cb(create)}">Create</ui5-button></div><table class="is-tbl ds-tbl dc-tbl"><tr><th>Name</th><th>Type</th><th></th></tr>${rows}</table></div>`
        : `<div class="mk-card">${illus('NoEntries', 'No certificates', '', `<ui5-button id="dcCreate" data-cb="${cb(create)}">Create</ui5-button>`)}</div>`);
  }
  C.SAP.destcerts = (sa, extra) => {
    certs(sa); const key = extra || ''; let col = null;
    if (key === '~new') { col = editor(sa); if (!col) setTimeout(() => go(H(sa)), 0); }
    else if (key) { U.draft = null; const c = certs(sa).find(x => x.id === key); if (c) col = detail(sa, c); else setTimeout(() => go(H(sa)), 0); }
    const after = () => $$('.dc-tbl tr[data-row]').forEach(tr => tr.addEventListener('click', () => { U.draft = null; go(H(sa, tr.dataset.row)); }));
    if (!col) { U.full = false; return { cls: 'mk-pg', html: learn('Destination certificates are X.509 certificates and key stores that destinations use: a <b>key store</b> for ClientCertificateAuthentication (and OAuth with X.509), a <b>trust store</b> for HTTPS targets with their own CA. You can generate one with the SAP Certificate Service (optionally renewed automatically) or upload JKS, PFX, P12, PEM, CER or CRT files.', 'docs') + listCol(sa, '', null), after }; }
    const html = `<div class="mk-fcl is-fcl ds-fcl ${U.full ? 'full' : ''}">${U.full ? '' : `<div class="is-begin ds-begin dc-begin">${listCol(sa, key, key === '~new' ? U.draft : null)}</div>`}<div class="mk-mid">${col}</div></div>`;
    return { cls: 'mk-pg mk-fclpg', full: true, html, after };
  };

  /* ---------- Destination Trust ---------- */
  const TH = (sa, p = '') => C.saH(sa, 'desttrust' + (p ? '/' + p : ''));
  function trust(sa) {
    if (sa.destTrust === undefined) { sa.destTrust = sa.id === 'sa-build' ? { active: mkTrust(sa, Date.now() - (730 - 8) * DAY), passive: null } : null; save(); }
    return sa.destTrust;
  }
  // the text of a certificate: the same at every export, another one for another seed (subaccount, or the time of Generate and Renew)
  C.certText = seed => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; let t = 'MIID'; while (t.length < 1086) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; t += A[h >>> 26]; } return t + '=='; };
  C.pemFile = text => `-----BEGIN CERTIFICATE-----\n${text.match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`;
  // the identity provider that the Destination service of a subaccount is for others: its entity ID and the text of its certificates
  C.destTrust = trust;
  C.dtEntity = sa => `cfapps.${sa.region}.hana.ondemand.com/${sa.saId || sa.id}`;
  C.dtCert = (sa, t) => C.certText(`${sa.saId || sa.id}|${t.gen}`);
  const exportCert = (sa, t, kind) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([C.pemFile(C.dtCert(sa, t))], { type: 'application/x-pem-file' })); a.download = `${sa.subdomain}-${kind}.pem`; document.body.appendChild(a); a.click(); a.remove(); toast('Trust certificate exported'); if (window.PR) PR.emit('dt-export', { sa: sa.id, kind }); };
  function mkTrust(sa, from = Date.now()) { const host = C.dtEntity(sa); return { from, to: addVal(from, 2, 'years'), gen: from, subject: `CN=${host}, O=SAP, OU=CP Destination Configuration`, issuer: `CN=${host}, O=SAP, OU=CP Destination Configuration` }; }
  C.mkTrust = mkTrust;
  function trustCard(sa, t, kind) {
    const T = trust(sa); const soon = t && t.to - Date.now() < 60 * DAY;
    if (!t) return `<div class="ds-card dt-card"><h4>Passive Trust Certificate</h4>${illus('NoEntries', 'No passive certificate', 'Having one will help you when your active one is close to expiring.', `<ui5-button design="Emphasized" id="dtGenPassive" data-cb="${cb(() => { T.passive = mkTrust(sa); commit('Passive trust certificate generated'); })}">Generate</ui5-button><ui5-button design="Transparent" data-cb="${cb(() => learnDlg())}">Learn More</ui5-button>`, 'Spot')}</div>`;
    const exp = () => exportCert(sa, t, kind);
    const renew = () => confirmDlg(`Renew ${kind === 'active' ? 'Active' : 'Passive'} Certificate`, kind === 'active' ? 'Renewing the <b>active</b> certificate means the Destination service signs new SAML assertions with the new certificate right away. Target systems that trust the old one fail until you configure the new certificate there. For zero downtime, generate a passive certificate and rotate instead. Renew anyway?' : 'The passive certificate gets new dates (valid for 2 years). Configure the renewed one in the target systems before you make it active.', () => { Object.assign(t, mkTrust(sa)); commit('Certificate renewed'); }, 'Renew');
    const acts = kind === 'active' ? `<ui5-button design="Transparent" data-cb="${cb(exp)}">Export</ui5-button><ui5-button design="Transparent" id="dtRenewActive" data-cb="${cb(renew)}">Renew</ui5-button>`
      : `<ui5-button id="dtMakeActive" data-cb="${cb(() => confirmDlg('Make Active', 'The passive certificate becomes active and the active one passive. Make sure the target systems already trust the passive certificate, otherwise user propagation stops working.', () => { const a = T.active; T.active = T.passive; T.passive = a; commit('Certificates rotated'); }, 'Make Active'))}">Make Active</ui5-button><ui5-button design="Transparent" data-cb="${cb(renew)}">Renew</ui5-button><ui5-button design="Transparent" data-cb="${cb(exp)}">Export</ui5-button><ui5-button design="Transparent" id="dtDelPassive" data-cb="${cb(() => confirmDlg('Delete Passive Certificate', 'Delete the passive trust certificate?', () => { T.passive = null; commit('Passive certificate deleted'); }, 'Delete', true))}">Delete</ui5-button>`;
    return `<div class="ds-card dt-card">${kind === 'active' ? '<ui5-tag class="dt-badge" design="Positive" hide-state-icon>ACTIVE</ui5-tag>' : ''}<h4>${kind === 'active' ? 'Active' : 'Passive'} Trust Certificate</h4><div class="ds-cols" style="margin-top:.75rem"><div>${kv('Validity', `from ${fmtD(t.from)}<br>to ${soon ? `<ui5-tag design="Critical" hide-state-icon>${fmtD(t.to)}</ui5-tag>` : fmtD(t.to)}`)}${kv('Subject', dnLines(t.subject))}</div><div>${kv('Generated On', fmtDT(t.gen))}${kv('Issued By', dnLines(t.issuer))}</div></div><div class="dt-acts">${acts}</div></div>`;
  }
  function learnDlg() { infoDlg('Destination Trust', '<p>The Destination service signs SAML assertions for destinations with authentication <b>OAuth2SAMLBearerAssertion</b> or <b>SAMLAssertion</b>. Target systems (SAP S/4HANA Cloud, SAP SuccessFactors, another subaccount) must trust this signing certificate.</p><ol><li>Generate the trust, then Export the certificate (.pem).</li><li>Upload it in the target system and note the Assertion Entity ID and Signing Key Name.</li><li>Before the active certificate expires, generate a passive one, configure it in the targets, then Make Active (rotate) for zero downtime.</li></ol>', 'sm'); }
  C.SAP.desttrust = (sa) => {
    const T = trust(sa);
    const ctxCol = head(`Subaccount: ${esc(sa.name)} - Trust`) + `<div class="mk-card"><div class="ds-tb"><span class="grow"></span><ui5-input placeholder="Search" style="width:9rem"><ui5-icon slot="icon" name="search"></ui5-icon></ui5-input></div><table class="is-tbl"><tr><th>Context Level</th><th>Privilege</th></tr><tr><td><ui5-icon name="slim-arrow-down" class="cf-hint"></ui5-icon> <b>${esc(sa.name)} - Trust</b></td><td></td></tr><tr class="on"><td style="padding-left:2rem"><ui5-icon name="${'chain-link'}" class="cf-hint"></ui5-icon> ${esc(sa.name)}</td><td>Read and Write <ui5-icon name="slim-arrow-right" class="cf-hint"></ui5-icon></td></tr><tr><td style="padding-left:2rem"><ui5-icon name="tree" class="cf-hint"></ui5-icon> Integrations (0)</td><td class="small muted">Edge Integration Cells</td></tr></table></div>`;
    let right;
    if (!T) right = `<div class="mk-mb">${illus('NoEntries', 'No SAML IDP trust configuration', 'Trust is a prerequisite for user propagation from the Cloud Foundry environment. Start by generating it now.', `<ui5-button design="Emphasized" id="dtGenerate" data-cb="${cb(() => { sa.destTrust = { active: mkTrust(sa), passive: null }; commit('Trust generated'); })}">Generate Trust</ui5-button><ui5-button design="Transparent" data-cb="${cb(learnDlg)}">Learn More</ui5-button>`)}</div>`;
    else { const soon = T.active.to - Date.now() < 60 * DAY && !T.passive;
      right = `<div class="mk-mb">${soon ? `<ui5-message-strip design="Critical" id="dtWarn">Your <b>subaccount trust certificate</b> expires on ${fmtD(T.active.to)}. Generate a passive one, so you can switch them later.</ui5-message-strip>` : ''}
      <div class="ds-card"><div class="is-sh"><h4>SAML IDP Trust Configuration</h4><span class="grow"></span><ui5-button design="Transparent" id="dtExport" data-cb="${cb(() => exportCert(sa, T.active, 'active'))}">Export</ui5-button></div>
        <p class="small">SAML IDP trust configuration is required to set up user propagation flows from Cloud Foundry. Use the active trust certificate to establish trust between Cloud Foundry and the target environment. For zero-downtime trust renewal, assign an additional, passive trust certificate, which you can activate once the active one is close to expiration. <a data-cb="${cb(learnDlg)}">Learn more</a></p>
        <div class="ds-cols">${kv('Assertion Entity ID', esc(C.dtEntity(sa)))}${kv('Signing Key Name', 'signing')}</div></div>
      <div class="dt-pair">${trustCard(sa, T.active, 'active')}${trustCard(sa, T.passive, 'passive')}</div></div>`; }
    const html = `<div class="mk-fcl is-fcl ds-fcl ${U.tfull ? 'full' : ''}">${U.tfull ? '' : `<div class="is-begin ds-begin dt-begin">${ctxCol}</div>`}<div class="mk-mid"><div class="mk-mh ds-mh"><div class="ds-mhrow"><h2>Trust</h2><span class="grow"></span>${ib(U.tfull ? 'exit-full-screen' : 'full-screen', U.tfull ? 'Exit Full Screen' : 'Enter Full Screen', () => { U.tfull = !U.tfull; render(); })}</div></div>${right}</div></div>`;
    return { cls: 'mk-pg mk-fclpg', full: true, html };
  };
})();
