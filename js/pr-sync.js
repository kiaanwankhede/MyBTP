/* Sync and backup of MyBTP: all your work (the dummy data) and your Practice progress go to the private repo
   kiaanwankhede/MyNotes-highlights, file mybtp.json, with the same GitHub token MyNotes uses for highlights
   (localStorage key notes-hl-token; MyNotes and MyBTP share the origin kiaanwankhede.github.io).
   - Local first: everything is saved in this browser at once; a few seconds after a change it is pushed.
   - On open (and every minute, and when the tab gets focus) the file is read. If another device saved newer work
     and this browser has nothing unsent, its copy is loaded. If both changed, the newer one wins and the other is
     kept as a backup in this browser (Sync and Backup page → Restore).
   - Practice progress is merged item by item, so ticks from two devices both stay.
   - No token: works on this device only. Export / Import a file works without a token. */
'use strict';
(function () {
  const CFG = { owner: 'kiaanwankhede', repo: 'MyNotes-highlights', path: 'mybtp.json' };
  const API = `https://api.github.com/repos/${CFG.owner}/${CFG.repo}/contents/${CFG.path}`;
  const LS_TOK = 'notes-hl-token'; const LS_META = 'mybtp-sync'; const LS_BAK = 'mybtp-sync-backup';
  const PRS = window.PRS = {};
  let ready = false; let busy = false; let again = false; let timer = null; let status = 'local'; let errMsg = ''; let quiet = false;
  const token = () => { try { return localStorage.getItem(LS_TOK) || ''; } catch (e) { return ''; } };
  const meta = (() => { try { return JSON.parse(localStorage.getItem(LS_META)) || {}; } catch (e) { return {}; } })();
  const saveMeta = () => { try { localStorage.setItem(LS_META, JSON.stringify(meta)); } catch (e) { /* ignore */ } };

  function b64e(s) { const b = new TextEncoder().encode(s); let r = ''; for (let i = 0; i < b.length; i += 8192) r += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(r); }
  function b64d(s) { const r = atob(s.replace(/\s/g, '')); const b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return new TextDecoder().decode(b); }
  const gh = (method, body, accept) => fetch(API, { method, cache: 'no-store', body: body ? JSON.stringify(body) : undefined,
    headers: { Accept: accept || 'application/vnd.github+json', Authorization: 'Bearer ' + token(), 'X-GitHub-Api-Version': '2022-11-28' } });

  /* ---------- status ---------- */
  function setStatus(s) { status = s; if (window.PR) PR.draw(); const el = document.getElementById('prsStatus'); if (el) el.textContent = PRS.statusText(); }
  PRS.statusText = () => {
    if (!token()) return 'Saved on this device only.';
    if (status === 'busy') return 'Syncing with GitHub…';
    if (status === 'err') return 'Sync problem: ' + errMsg;
    if (meta.at) return `Synced with GitHub ${new Date(meta.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    return 'Not synced yet.';
  };

  /* ---------- change tracking ---------- */
  // save() in core.js and PR.saveP() call this after each change
  PRS.changed = () => { if (!ready || quiet) return; meta.dirty = true; meta.localAt = new Date().toISOString(); saveMeta(); schedule(6000); };
  function schedule(ms) { if (!token()) return; clearTimeout(timer); timer = setTimeout(sync, ms); }

  /* ---------- merge of practice progress: per item the newer one ---------- */
  function mergeP(a, b) {
    a = a || { items: {} }; b = b || { items: {} };
    const out = { v: 1, items: {}, active: (a.u || 0) >= (b.u || 0) ? a.active : b.active, open: a.open, u: Math.max(a.u || 0, b.u || 0) };
    let localChanged = false; let remoteChanged = false;
    new Set([...Object.keys(a.items || {}), ...Object.keys(b.items || {})]).forEach(k => {
      const x = (a.items || {})[k]; const y = (b.items || {})[k]; const c = !x ? y : !y ? x : ((y.u || 0) > (x.u || 0) ? y : x);
      out.items[k] = c; if (c !== x) localChanged = true; if (c !== y) remoteChanged = true;
    });
    if (out.active !== a.active) localChanged = true; if (out.active !== b.active) remoteChanged = true;
    return { p: out, localChanged, remoteChanged };
  }
  function backup(label, state, practice) { try { localStorage.setItem(LS_BAK, JSON.stringify({ label, at: new Date().toISOString(), state, practice })); } catch (e) { /* too big */ } }
  function adopt(state) {
    if (!state || state.version !== SEED_VERSION) return false;
    quiet = true; try { S = state; (window.AFTER_LOAD || []).forEach(f => { try { f(); } catch (e) { console.error(e); } }); save(); } finally { quiet = false; }
    return true;
  }

  /* ---------- one sync round ---------- */
  async function readRemote() {
    const r = await gh('GET');
    if (r.status === 404) return { sha: null, data: null };
    if (r.status === 401 || r.status === 403) throw new Error(`GitHub rejected the token (${r.status}). It needs Contents read and write on ${CFG.repo}.`);
    if (!r.ok) throw new Error('GitHub error ' + r.status);
    const j = await r.json(); let text = j.content ? b64d(j.content) : '';
    if (!text && j.size) { const r2 = await gh('GET', null, 'application/vnd.github.raw+json'); if (!r2.ok) throw new Error('GitHub error ' + r2.status); text = await r2.text(); }
    let data = null; try { data = JSON.parse(text); } catch (e) { data = null; }
    return { sha: j.sha, data };
  }
  async function attempt(n) {
    const rem = await readRemote(); const d = rem.data;
    let loaded = false; let pushState = !!meta.dirty;
    if (d && d.savedAt && d.savedAt !== meta.remoteAt) {
      const first = !meta.remoteAt;
      if (first || !meta.dirty) { backup('This browser before loading from GitHub', S, PR.P); loaded = adopt(d.state); pushState = false; }
      else if ((d.savedAt || '') > (meta.localAt || '')) { backup('This browser (older than the copy on GitHub)', S, PR.P); loaded = adopt(d.state); pushState = false; toast('Another device saved newer MyBTP work; it is loaded. This browser\'s copy is kept as a backup.'); }
      else { backup('Copy on GitHub (older than this browser)', d.state, d.practice); toast('This browser had newer MyBTP work than GitHub; it is kept. The GitHub copy is kept as a backup.'); }
    }
    const mp = mergeP(PR.P, d ? d.practice : null);
    if (mp.localChanged) { PR.setP(mp.p); loaded = true; }
    if (loaded) { render(); }
    meta.remoteAt = d ? d.savedAt : null; meta.sha = rem.sha;
    if (pushState || mp.remoteChanged || !d) {
      const savedAt = new Date().toISOString();
      const body = { message: 'Update MyBTP work', content: b64e(JSON.stringify({ v: 1, savedAt, practice: PR.P, state: S })) };
      if (rem.sha) body.sha = rem.sha;
      const r = await gh('PUT', body);
      if (r.status === 409 || r.status === 422) { if (n < 2) return attempt(n + 1); throw new Error('Conflict, will retry'); }
      if (r.status === 404) throw new Error(`Repository ${CFG.repo} not found, or the token has no access to it.`);
      if (r.status === 401 || r.status === 403) throw new Error(`GitHub rejected the token (${r.status}). It needs Contents read and write on ${CFG.repo}.`);
      if (!r.ok) throw new Error('GitHub error ' + r.status);
      const j = await r.json().catch(() => ({})); meta.sha = j.content ? j.content.sha : null; meta.remoteAt = savedAt;
    }
    meta.dirty = false; meta.at = new Date().toISOString(); saveMeta();
  }
  async function sync() {
    if (!token()) { setStatus('local'); return; }
    if (busy) { again = true; return; }
    busy = true; setStatus('busy');
    try { await attempt(0); setStatus('ok'); } catch (e) { errMsg = String(e && e.message || e); setStatus(navigator.onLine === false ? 'local' : 'err'); }
    busy = false; if (again) { again = false; schedule(1500); }
  }
  PRS.sync = sync;
  PRS.init = () => { ready = true; if (token()) setTimeout(sync, 800); };
  setInterval(() => { if (ready && !document.hidden) sync(); }, 60000);
  window.addEventListener('focus', () => { if (ready) sync(); });
  window.addEventListener('online', () => { if (ready) sync(); });

  /* ---------- export / import ---------- */
  function exportFile() {
    const blob = new Blob([JSON.stringify({ v: 1, savedAt: new Date().toISOString(), practice: PR.P, state: S }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `mybtp-backup-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function importFile(file) {
    const fr = new FileReader();
    fr.onload = () => {
      let d = null; try { d = JSON.parse(fr.result); } catch (e) { d = null; }
      if (!d || !d.state || !d.practice) return infoDlg('Import', '<ui5-message-strip design="Negative" hide-close-button>This is not a MyBTP backup file.</ui5-message-strip>');
      if (d.state.version !== SEED_VERSION) return infoDlg('Import', '<ui5-message-strip design="Negative" hide-close-button>This backup comes from an older MyBTP data version and cannot be loaded.</ui5-message-strip>');
      confirmDlg('Import Backup', `Replace everything in this browser with the backup from <b>${esc(fmtDate(d.savedAt))}</b>? Your current work is kept as a backup you can restore.`, () => {
        backup('This browser before an import', S, PR.P); adopt(d.state); PR.setP(d.practice); PRS.changed(); render(); toast('Backup imported');
      }, 'Import');
    };
    fr.readAsText(file);
  }
  function restore() {
    let b = null; try { b = JSON.parse(localStorage.getItem(LS_BAK)); } catch (e) { b = null; }
    if (!b) return;
    confirmDlg('Restore Backup', `Restore <b>${esc(b.label)}</b> from ${esc(fmtDate(b.at))}? What is in this browser now becomes the backup.`, () => {
      const cur = { label: 'This browser before a restore', at: new Date().toISOString(), state: S, practice: PR.P };
      if (b.state) adopt(b.state); if (b.practice) PR.setP(b.practice);
      try { localStorage.setItem(LS_BAK, JSON.stringify(cur)); } catch (e) { /* ignore */ }
      PRS.changed(); render(); toast('Backup restored');
    }, 'Restore');
  }
  function tokenDlg() {
    form({ title: 'GitHub Token', size: 'sm', submit: 'Save', fields: [
      { name: 'tok', label: 'Fine-grained personal access token', type: 'password', req: true, hint: `The same token MyNotes uses for highlights. It needs Contents: Read and write on ${CFG.owner}/${CFG.repo} only. It is kept in this browser.` }],
      onSubmit: v => { try { localStorage.setItem(LS_TOK, v.tok.trim()); } catch (e) { /* ignore */ } toast('Token saved'); render(); sync(); } });
  }

  /* ---------- page ---------- */
  PRS.page = () => {
    let bak = null; try { bak = JSON.parse(localStorage.getItem(LS_BAK)); } catch (e) { bak = null; }
    const fid = 'prsImp';
    return `${crumbs([{ label: 'Practice', href: '#/practice' }, { label: 'Sync and Backup' }])}${head('Sync and Backup')}
      <div class="grid2"><div class="card"><h3 style="margin-top:0">GitHub sync</h3>
        <p>Your MyBTP work and Practice progress are saved to <b>${CFG.repo}/${CFG.path}</b> in your private GitHub repo, so another browser or device picks them up.</p>
        <p><b id="prsStatus">${esc(PRS.statusText())}</b></p>
        <p class="small muted">${token() ? 'A token is set in this browser (shared with MyNotes highlights).' : 'No token in this browser. Add the token you use for MyNotes highlights, or open MyNotes here once and add it there.'}</p>
        <div class="row" style="gap:.5rem">${token() ? btn('Sync Now', () => sync(), 'primary') : ''}${btn(token() ? 'Change Token' : 'Add Token', tokenDlg, token() ? 'ghost' : 'primary')}</div></div>
      <div class="card"><h3 style="margin-top:0">Backup file</h3>
        <p>Download everything as one file, or load such a file. This works without a token.</p>
        <div class="row" style="gap:.5rem">${btn('Export', exportFile, 'primary')}${btn('Import', () => document.getElementById(fid).click())}</div>
        <input type="file" id="${fid}" accept=".json,application/json" hidden data-chg="${cb(el => { if (el.files[0]) importFile(el.files[0]); el.value = ''; })}">
        ${bak ? `<h3>Last automatic backup</h3><p class="small">${esc(bak.label)}, ${esc(fmtDate(bak.at))}.</p>${btn('Restore', restore, 'ghost')}` : ''}</div></div>
      <div class="card"><h3 style="margin-top:0">Practice progress</h3><p>${Object.keys(PR.P.items).length} items have progress. Resetting clears all ticks; your MyBTP work stays.</p>
        ${btn('Reset All Practice Progress', () => confirmDlg('Reset Practice Progress', 'Clear the progress of every Practice item?', () => { PR.setP({ v: 1, items: {}, active: null, open: false, u: Date.now() }); PRS.changed(); render(); toast('Practice progress cleared'); }, 'Reset', true), 'danger')}</div>`;
  };
})();
