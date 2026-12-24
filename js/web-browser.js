/* The Web Browser of the practice landscape: #/web?u=<url>, a tab with an address bar.
   - A token URL of a service key asks for user name (clientid) and password (clientsecret), like a browser does when a
     server wants basic authentication, and shows the answer as JSON.
   - tenantuiurl + swagger of a Document AI key opens the Swagger UI (dox-swagger.js).
   - The URL of an app in Cloud Foundry, of a page that a dev space serves and of every other practice API shows its answer. */
'use strict';
(function () {
  const X = window.DOXAPI; const J = o => JSON.stringify(o, null, 2);
  const emit = (k, o) => { if (window.PR) PR.emit(k, o); };
  const host = u => { try { return new URL(u).host.toLowerCase(); } catch (e) { return ''; } };
  const WB = () => { const st = X.st(); st.web = st.web || { hist: [], creds: {} }; return st.web; };
  const VIEW = {}; // per URL: what was shown last (not saved)
  function load(url) {
    let u; try { u = new URL(/^https?:\/\//i.test(url) ? url : 'https://' + url); } catch (e) { return { kind: 'err', msg: 'This site can’t be reached', det: 'ERR_INVALID_URL' }; }
    const isTok = /\/oauth\/token\/?$/.test(u.pathname); const shown = (status, b) => typeof b === 'string' ? { kind: 'text', status, body: b } : { kind: 'json', status, body: b };
    // an app in Cloud Foundry: it answers a moment later; CAP has no index page there
    const app = /\.cfapps\./.test(u.host) && BAS.findCfApp(u.host, u.pathname);
    if (app) { BAS.cfRequest(app, 'GET', u.pathname + u.search, null, { accept: 'text/html' }, u.host).then(r => { VIEW[url] = shown(r.status, r.body); emit('web-open', { kind: 'app', app: app.name, url: u.href, st: r.status }); if (CTX && CTX.product === 'web' && (CTX.q.u || '') === url) render(); }); return { kind: 'blank' }; }
    // a page that a server of a dev space shows, for example the MCP Inspector
    const dev = /^port(\d+)-workspaces-(.+?)\.eu10\.applicationstudio\.cloud\.sap$/i.exec(u.host); if (dev) return { kind: 'app', key: Object.keys(BAS.RT).find(k => k.toLowerCase() === `${dev[2]}:${dev[1]}`.toLowerCase()) || '' };
    const sw = X.keys().find(k => host(k.j.tenantuiurl) === u.host.toLowerCase() && u.pathname.replace(/\/?$/, '/') === (k.j.swagger || X.BASE + '/'));
    if (sw) { emit('web-open', { kind: 'swagger', url: u.href }); return { kind: 'swagger', origin: u.origin }; }
    if (isTok) { const c = WB().creds[u.host]; if (!c) return { kind: 'auth', u };
      const r = AIC.request({ method: 'GET', url: u.href, headers: { authorization: 'Basic ' + btoa(c.u + ':' + c.p) }, via: 'browser' });
      if (r.status === 401) { delete WB().creds[u.host]; return { kind: 'auth', u, again: true }; }
      if (!r.status) return { kind: 'err', msg: 'This site can’t be reached', det: r.error };
      return { kind: 'json', status: r.status, body: r.body }; }
    const r = AIC.request({ method: 'GET', url: u.href, headers: {}, via: 'browser' });
    const none = !r.status && window.BAS && BAS.cfNoApp && BAS.cfNoApp(u.host, u.pathname); if (none) return shown(none.status, none.body);
    if (!r.status) return { kind: 'err', msg: 'This site can’t be reached', det: (r.error || '').replace(/^getaddrinfo /, '') || 'DNS_PROBE_FINISHED_NXDOMAIN' };
    return shown(r.status, r.body);
  }
  function signIn(u) {
    form({ title: 'Sign in', size: 'sm', cls: 'wb-signin', fields: [{ name: 'html', type: 'html', html: `<div class="small">${esc(u.origin)}</div><div class="small muted">Your connection to this site is not private</div>` }, { name: 'user', label: 'Username' }, { name: 'pass', label: 'Password', type: 'password' }], submit: 'Sign in', onSubmit: v => {
      WB().creds[u.host] = { u: v.user, p: v.pass }; save(); delete VIEW[u.href]; render(); return undefined; } });
  }
  let seen = ''; // the URL that is on the screen: a redraw of the same page keeps its scroll position
  function page(ctx) {
    const url = ctx.q.u || ''; let v = url ? (VIEW[url] || (VIEW[url] = load(url))) : null; const old = $('.wb-body'); const top = old && seen === url ? old.scrollTop : 0; seen = url;
    const app = v && v.kind === 'app' ? BAS.RT[v.key] : null; if (v && v.kind === 'app' && !(app && app.view)) { delete VIEW[url]; v = { kind: 'err', msg: 'This site can’t be reached', det: 'ERR_CONNECTION_REFUSED: no server runs on this port of the dev space' }; }
    if (v && v.kind === 'auth') { const u = v.u; delete VIEW[url]; setTimeout(() => signIn(u), 50); v = { kind: 'blank' }; }
    const nav = to => { const x = String(to || '').trim(); if (!x) return; const h = WB().hist; if (h[h.length - 1] !== x) h.push(x); if (h.length > 30) h.shift(); delete VIEW[x]; save(); go('#/web?u=' + encodeURIComponent(x)); };
    let body = '';
    if (!v) body = `<div class="wb-new"><h2>New Tab</h2><p class="small muted">Type a URL in the address bar, for example the token URL of a service key with <span class="mono">/oauth/token?grant_type=client_credentials</span>, or the Swagger UI of SAP Document AI (tenantuiurl + swagger).</p>${WB().hist.length ? `<h4>Recent</h4>${WB().hist.slice(-8).reverse().map(h => `<div><a class="mono small" href="#/web?u=${encodeURIComponent(h)}">${esc(h)}</a></div>`).join('')}` : ''}</div>`;
    else if (app) body = app.view();
    else if (v.kind === 'blank') body = '<div class="wb-blank"></div>';
    else if (v.kind === 'err') body = `<div class="wb-err"><ui5-icon name="document"></ui5-icon><h2>${esc(v.msg)}</h2><p class="small">Check the address for a typo.</p><p class="mono small muted">${esc(v.det || '')}</p></div>`;
    else if (v.kind === 'swagger') body = X.swagger.html(v.origin);
    else if (v.kind === 'json') { const pretty = WB().pretty !== false; body = `<div class="wb-json"><label class="small"><input type="checkbox" id="wbPretty" ${pretty ? 'checked' : ''} data-chg="${cb(el => { WB().pretty = el.checked; render(); })}"> Pretty-print</label><pre class="mono" id="wbBody">${esc(pretty ? J(v.body) : JSON.stringify(v.body))}</pre></div>`;
      if (v.body && v.body.access_token && !v.emitted) { v.emitted = true; emit('web-token', { url }); } }
    else body = `<pre class="mono" id="wbBody">${esc(v.body)}</pre>`;
    const swag = v && v.kind === 'swagger'; const title = !v ? 'New Tab' : swag ? 'Swagger UI' : app ? 'MCP Inspector' : url.replace(/^https?:\/\//, '').slice(0, 28);
    return { full: true, cls: 'wb-page', title: 'Web Browser', html: `<div class="wb"><div class="wb-tabs"><span class="wb-tab on"><ui5-icon name="${swag ? 'source-code' : 'internet-browser'}"></ui5-icon>${esc(title)}</span><span class="wb-plus" data-cb="${cb(() => go('#/web'))}">+</span></div>
      <div class="wb-bar"><ui5-button design="Transparent" icon="nav-back" data-cb="${cb(() => history.back())}"></ui5-button><ui5-button design="Transparent" icon="refresh" id="wbReload" data-cb="${cb(() => { delete VIEW[url]; render(); })}"></ui5-button>
      <input id="wbAddr" class="wb-addr" value="${esc(url)}" placeholder="Search or type a URL" spellcheck="false"><ui5-button design="Transparent" icon="navigation-right-arrow" id="wbGo" data-cb="${cb(() => nav($('#wbAddr').value))}"></ui5-button></div>
      <div class="wb-view"><div class="wb-body">${body}</div>${swag ? X.swagger.overlay() : ''}</div></div>`,
      after: () => { const a = $('#wbAddr'); if (a) a.onkeydown = e => { if (e.key === 'Enter') nav(a.value); }; const to = swag && X.swagger.after(); const b = $('.wb-body'); if (to) to.scrollIntoView({ block: 'start' }); else if (b && top) b.scrollTop = top; } };
  }
  Products.web = { title: 'Web Browser', homeHash: '#/web', page };
  if (typeof SWITCH !== 'undefined') SWITCH.splice(SWITCH.length - 2, 0, { t: 'Web Browser', s: 'Token URLs, Swagger UI', i: 'internet-browser', h: '#/web' });
})();
