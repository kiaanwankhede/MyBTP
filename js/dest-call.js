/* Destinations at runtime: what SAP Build, Joule Studio and other tools do with an HTTP destination of a subaccount (window.DST).
   - DST.auth(sa, d, email): the Authorization header for the authentication type of the destination. OAuth2SAMLBearerAssertion takes the
     signed-in person along: the Destination service signs an assertion with the active trust certificate of the subaccount
     (js/cockpit-dcert.js) and the token service of the other subaccount exchanges it (XSUAA.saml in js/cap-auth.js).
     OAuth2UserTokenExchange and OAuth2JWTBearer do that inside one subaccount. Client credentials give a technical user.
   - DST.look(sa, d, email): the same question without a token, for OAuth2SAMLBearerAssertion and OAuth2ClientCredentials: { roles } or { err }.
   - DST.send(sa, d, email, method, path, body, headers): one request to the address of the destination. An app on Cloud Foundry answers
     with a promise.
   - DST.then(value, f) and DST.run(generator) go on at once with a value and later with a promise, so that everything without a
     deployed app keeps its answer in the same moment.
   The address https://<subdomain>.authentication.<region>.hana.ondemand.com/saml/metadata answers here too. */
'use strict';
(function () {
  const D = window.DST = {}; const later = v => !!v && typeof v.then === 'function';
  D.then = (v, f) => (later(v) ? v.then(f) : f(v));
  // runs a generator to its end. The first yielded promise makes the result a promise too
  D.run = g => {
    const step = (v, err) => {
      for (;;) { const r = err ? g.throw(err) : g.next(v); err = null; if (r.done) return r.value; if (later(r.value)) return r.value.then(x => step(x), e => step(undefined, e)); v = r.value; }
    };
    return step();
  };
  // a field of the destination, or the additional property with the same name
  const val = (d, k) => { const f = (d.f || {})[k]; return String(f !== undefined && f !== '' ? f : ((d.props || []).find(p => p.k === k) || {}).v || '').trim(); };
  D.val = val;
  const tokenUrl = d => { const u = val(d, 'tokenServiceURL'); return /\/oauth2?\/token/.test(u) ? u : u.replace(/\/+$/, '') + '/oauth/token'; };
  // the header of a token answer, or the reason why there is none
  const noToken = (d, r) => {
    const b = r.body || {}; return { st: r.status || 0, err: r.status ? `No token for the destination ${d.name}. The token service answered ${r.status}: ${b.error_description || b.error || ''}` : `No token for the destination ${d.name}. The token service cannot be reached: ${r.error || tokenUrl(d)}` };
  };
  const bearer = (d, r) => (r.status === 200 ? { headers: { authorization: 'Bearer ' + r.body.access_token } } : noToken(d, r));
  // the assertion that the Destination service signs for this person, with the address and the client of the token service, for f = XSUAA.saml or XSUAA.samlTest
  const signed = (sa, d, person, f) => {
    if (!person) return { err: `The destination ${d.name} needs a signed-in person.` }; const T = Cockpit.destTrust(sa); if (!T || !T.active) return { err: `Subaccount ${sa.name} has no trust certificate, so no assertion can be signed. Generate it in Connectivity › Destination Trust.` };
    return f({ issuer: Cockpit.dtEntity(sa), cert: Cockpit.dtCert(sa, T.active), until: T.active.to, user: person, audience: val(d, 'audience') }, val(d, 'tokenServiceURL'), `${val(d, 'tokenServiceUser')}:${val(d, 'tokenServicePassword')}`);
  };
  const client = d => XSUAA.clientTest(tokenUrl(d), `${val(d, 'clientId')}:${val(d, 'clientSecret')}`);
  D.look = (sa, d, email) => { const r = d.auth === 'OAuth2ClientCredentials' ? client(d) : signed(sa, d, email || '', XSUAA.samlTest); return r.err ? r : r.status === 200 ? { roles: r.roles } : { err: noToken(d, r).err }; };
  D.auth = (sa, d, email) => {
    const basic = `${val(d, 'clientId')}:${val(d, 'clientSecret')}`; const person = email || '';
    switch (d.auth) {
      case undefined: case '': case 'NoAuthentication': return { headers: {} };
      case 'BasicAuthentication': return { headers: { authorization: 'Basic ' + btoa(unescape(encodeURIComponent(`${val(d, 'User')}:${val(d, 'Password')}`))) } };
      case 'OAuth2ClientCredentials': return bearer(d, XSUAA.clientToken(tokenUrl(d), basic));
      case 'OAuth2Password': return bearer(d, XSUAA.token({ grant_type: 'password', username: val(d, 'User'), password: val(d, 'Password') }, basic));
      case 'OAuth2UserTokenExchange': case 'OAuth2JWTBearer': return person ? bearer(d, XSUAA.exchange(sa, person, tokenUrl(d), basic)) : { st: 0, err: `The destination ${d.name} needs a signed-in person.` };
      case 'OAuth2SAMLBearerAssertion': { const r = signed(sa, d, person, XSUAA.saml); return r.err ? { st: 0, err: r.err } : bearer(d, r); }
      default: return { st: 0, err: `The authentication type ${d.auth} of the destination ${d.name} cannot be used for this call.` };
    }
  };
  // the answer: { status, headers, body, url }, or { status: 0, error, url } when no request reached the target
  D.send = (sa, d, email, method, path, body, headers) => {
    const url = String(d.url || '').replace(/\/+$/, '') + path; let u; try { u = new URL(url); } catch (e) { return { status: 0, url, error: `${url} is not a valid address.` }; }
    const a = D.auth(sa, d, email); if (a.err) return { status: 0, url, error: a.err, token: a.st };
    const h = { accept: 'application/json' }; if (body !== undefined) h['content-type'] = 'application/json';
    (d.props || []).forEach(p => { const m = /^URL\.(headers|queries)\.(.+)$/.exec(p.k); if (!m) return; if (m[1] === 'headers') h[m[2].toLowerCase()] = p.v; else u.searchParams.set(m[2], p.v); }); Object.assign(h, headers || {}, a.headers);
    const app = /\.cfapps\./.test(u.host) && BAS.findCfApp(u.host, u.pathname); if (app) return BAS.cfRequest(app, method, u.pathname + u.search, body, h, u.host).then(r => Object.assign({ url }, r));
    return D.then(AIC.request({ method, url: u.href, headers: h, body: body === undefined ? undefined : JSON.stringify(body), via: 'destination' }), r => Object.assign({ url }, r.status ? r : BAS.cfNoApp(u.host, u.pathname) || r));
  };
  // is there an app in Cloud Foundry behind this destination?
  D.app = d => { try { const h = new URL(d.url).host; return (/\.cfapps\./.test(h) && BAS.findCfApp(h)) || null; } catch (e) { return null; } };
  AIC.ext = AIC.ext || [];
  AIC.ext.push((req, u) => (req.method === 'GET' ? Cockpit.samlAt(u.host, u.pathname) : null));
})();
