/* Unit tests and lint in a dev space and in the builds of SAP Continuous Integration and Delivery (cicd-run.js).
   - runners: cds test, node --test, npx jest, npx mocha and npx vitest, also behind npm test
   - cds.test of the package @cap-js/cds-test: starts the CAP server of the project with an in-memory database and gives the
     tests GET, POST, PUT, PATCH, DELETE, expect, defaults, data.reset and log
   - npx eslint and cds lint: syntax errors, unused variables, debugger statements and empty blocks
   The test files run in the practice Node.js runtime (bas-js.js).
   Sources: capire (Testing with cds.test), nodejs.org (Test runner), chaijs.com and jestjs.io (expect), eslint.org. */
'use strict';
(function () {
  const BAS = window.BAS; const FS = BAS.fs; const T = BAS.term; const MODS = BAS.nodeModules = BAS.nodeModules || {};
  const J = v => { try { return JSON.stringify(v); } catch (e) { return String(v); } };
  const show = v => typeof v === 'string' ? `'${v}'` : v === undefined ? 'undefined' : typeof v === 'function' ? `[Function: ${v.name || 'anonymous'}]` : v instanceof Error ? `[${v.name}: ${v.message}]` : (s => s && s.length > 160 ? s.slice(0, 157) + '...' : s)(J(v));

  /* ---------- comparing ---------- */
  function eql(a, b, loose) {
    if (Object.is(a, b)) return true; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return loose ? a === b : false;
    if (a instanceof Date && b instanceof Date) return +a === +b; if (Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = o => Object.keys(o).filter(k => !loose || o[k] !== undefined); const ka = keys(a); const kb = keys(b);
    return ka.length === kb.length && ka.every(k => Object.prototype.hasOwnProperty.call(b, k) && eql(a[k], b[k], loose));
  }
  // every part of b is in a (containSubset, toMatchObject)
  const part = (a, b) => b && typeof b === 'object' && !(b instanceof Date) ? !!a && typeof a === 'object' && (!Array.isArray(b) || (Array.isArray(a) && a.length === b.length)) && Object.keys(b).every(k => part(a[k], b[k])) : eql(a, b);
  const subset = (a, b) => Array.isArray(b) ? Array.isArray(a) && b.every(x => a.some(y => subset(y, x))) : b && typeof b === 'object' ? !!a && typeof a === 'object' && Object.keys(b).every(k => subset(a[k], b[k])) : eql(a, b);
  const typeName = v => v === null ? 'null' : Array.isArray(v) ? 'array' : v instanceof Date ? 'date' : v instanceof RegExp ? 'regexp' : v instanceof Promise ? 'promise' : typeof v;
  const errFits = (e, x) => x === undefined || (x instanceof RegExp ? x.test(e.message) : typeof x === 'string' ? String(e.message).includes(x) : typeof x === 'function' ? e instanceof x : typeof x === 'object' ? subset(e, x) || part(e, x) : false);
  class AssertionError extends Error { constructor(m, actual, expected) { super(m); this.name = 'AssertionError'; this.code = 'ERR_ASSERTION'; this.actual = actual; this.expected = expected; } }

  /* ---------- expect: the chai style of cds.test and the matchers of Jest ---------- */
  const WORDS = ['to', 'be', 'been', 'is', 'that', 'which', 'and', 'has', 'have', 'with', 'at', 'of', 'same', 'but', 'does', 'still', 'also'];
  function expect(actual, note) {
    const st = { not: false, deep: false, any: false, len: false, async: '' }; let out = null;
    const fail = (ok, text, exp) => { if (!!ok === st.not) throw new AssertionError(`${note ? note + ': ' : ''}expected ${show(actual)} ${st.not ? 'not ' : ''}${text}`, actual, exp); return out; };
    // eventually, rejects, resolves: the check runs when the promise is settled
    const then = f => { if (!st.async) return f(actual); const mode = st.async;
      return Promise.resolve(typeof actual === 'function' ? actual() : actual).then(v => { if (mode === 'rejects') throw new AssertionError('expected promise to be rejected but it was fulfilled with ' + show(v)); return v; }, e => { if (mode === 'rejects') return e; throw e; }).then(v => { actual = v; return f(v); }); };
    const M = {
      equal: x => then(v => st.deep ? fail(eql(v, x, true), `to deeply equal ${show(x)}`, x) : fail(v === x, `to equal ${show(x)}`, x)), eql: x => then(v => fail(eql(v, x, true), `to deeply equal ${show(x)}`, x)),
      include: x => then(v => fail(typeof v === 'string' ? v.includes(x) : Array.isArray(v) ? v.some(y => st.deep || (x && typeof x === 'object') ? eql(y, x, true) : y === x) : v && typeof v === 'object' ? (typeof x === 'object' ? Object.keys(x).every(k => eql(v[k], x[k], true)) : x in v) : false, `to include ${show(x)}`, x)),
      containSubset: x => then(v => fail(subset(v, x), `to contain subset ${show(x)}`, x)), match: x => then(v => fail(x instanceof RegExp ? x.test(String(v)) : part(v, x), `to match ${x instanceof RegExp ? x : show(x)}`, x)),
      property: (k, ...x) => then(v => { const at = String(k).split('.').reduce((o, p) => o === null || o === undefined ? undefined : o[p], v); const has = v !== null && v !== undefined && (at !== undefined || k in Object(v)); fail(has && (!x.length || eql(at, x[0], true)), `to have property ${show(k)}${x.length ? ` of ${show(x[0])}, but got ${show(at)}` : ''}`, x[0]); if (!st.not) actual = at; return out; }),
      lengthOf: n => then(v => fail(v && (v.length === n || v.size === n), `to have a length of ${n} but got ${v && (v.length === undefined ? v.size : v.length)}`, n)),
      above: n => then(v => fail(st.len ? v.length > n : v > n, `to be above ${n}`, n)), below: n => then(v => fail(st.len ? v.length < n : v < n, `to be below ${n}`, n)), least: n => then(v => fail(st.len ? v.length >= n : v >= n, `to be at least ${n}`, n)), most: n => then(v => fail(st.len ? v.length <= n : v <= n, `to be at most ${n}`, n)),
      within: (a, b) => then(v => fail(v >= a && v <= b, `to be within ${a}..${b}`)), closeTo: (n, d) => then(v => fail(Math.abs(v - n) <= d, `to be close to ${n} +/- ${d}`, n)), oneOf: l => then(v => fail(l.some(x => eql(x, v, true)), `to be one of ${show(l)}`, l)), satisfy: f => then(v => fail(f(v), 'to satisfy the function')),
      keys: (...k) => then(v => { const l = k.flat(); fail(st.any ? l.some(x => x in v) : l.every(x => x in v) && Object.keys(v).length === l.length, `to have keys ${l.map(show).join(', ')}`, l); return out; }), instanceof: c => then(v => fail(v instanceof c, `to be an instance of ${c.name}`)), a: t => then(v => fail(typeName(v) === String(t).toLowerCase(), `to be ${/^[aeiou]/i.test(t) ? 'an' : 'a'} ${t}`, t)),
      throw: x => { if (st.async) return then(e => fail(errFits(e, x), `to throw ${show(x)}`)); let e = null; try { actual(); } catch (z) { e = z; } return fail(e && errFits(e, x), `to throw ${x === undefined ? 'an error' : show(x)}${e ? ` but got ${show(e)}` : ''}`); },
      rejectedWith: x => { st.async = 'rejects'; return then(e => { actual = e; return fail(errFits(e, x), `to be rejected with ${show(x)}`, x); }); },
      toBe: x => then(v => fail(Object.is(v, x), `to be ${show(x)}`, x)), toEqual: x => then(v => fail(eql(v, x, true), `to equal ${show(x)}`, x)), toStrictEqual: x => then(v => fail(eql(v, x), `to strictly equal ${show(x)}`, x)), toMatchObject: x => then(v => fail(part(v, x), `to match object ${show(x)}`, x)),
      toContainEqual: x => then(v => fail(Array.from(v).some(y => eql(y, x, true)), `to contain equal ${show(x)}`, x)), toBeTruthy: () => then(v => fail(!!v, 'to be truthy')), toBeFalsy: () => then(v => fail(!v, 'to be falsy')), toBeNull: () => then(v => fail(v === null, 'to be null')), toBeUndefined: () => then(v => fail(v === undefined, 'to be undefined')), toBeDefined: () => then(v => fail(v !== undefined, 'to be defined')),
      toBeInstanceOf: c => then(v => fail(v instanceof c, `to be an instance of ${c.name}`)), toBeCloseTo: (n, d = 2) => then(v => fail(Math.abs(v - n) < 10 ** -d / 2, `to be close to ${n}`, n)),
    };
    Object.assign(M, { equals: M.equal, eq: M.equal, strictEqual: M.equal, contain: M.include, contains: M.include, includes: M.include, string: M.include, toContain: M.include, toMatch: x => M[typeof x === 'string' ? 'include' : 'match'](x), toHaveProperty: M.property, toHaveLength: M.lengthOf, length: M.lengthOf, greaterThan: M.above, gt: M.above, toBeGreaterThan: M.above, lessThan: M.below, lt: M.below, toBeLessThan: M.below,
      gte: M.least, greaterThanOrEqual: M.least, toBeGreaterThanOrEqual: M.least, lte: M.most, lessThanOrEqual: M.most, toBeLessThanOrEqual: M.most, key: M.keys, an: M.a, throws: M.throw, toThrow: M.throw, toThrowError: M.throw, instanceOf: M.instanceof });
    const FLAG = { not: () => { st.not = !st.not; }, deep: () => { st.deep = true; }, any: () => { st.any = true; }, all: () => {}, own: () => {}, nested: () => {}, eventually: () => { st.async = 'resolves'; }, resolves: () => { st.async = 'resolves'; }, rejects: () => { st.async = 'rejects'; } };
    const TEST = { true: v => v === true, false: v => v === false, null: v => v === null, undefined: v => v === undefined, ok: v => !!v, exist: v => v !== null && v !== undefined, NaN: v => Number.isNaN(v), empty: v => typeof v === 'string' || Array.isArray(v) ? !v.length : v && typeof v === 'object' ? !Object.keys(v).length : false };
    out = new Proxy(function () {}, { get: (_, k) => {
      if (k === 'then') { if (!st.pending) return undefined; const p = st.pending; return p.then.bind(p); } if (typeof k !== 'string') return undefined; if (WORDS.includes(k)) return out; if (FLAG[k]) { FLAG[k](); return out; }
      if (TEST[k]) { const r = then(v => fail(TEST[k](v), { ok: 'to be truthy', exist: 'to exist', empty: 'to be empty' }[k] || `to be ${k}`)); return r && r.then && r !== out ? r : out; }
      if (k === 'fulfilled') return Promise.resolve(actual).then(() => out, e => { throw new AssertionError(`expected promise to be fulfilled but it was rejected with ${show(e)}`); }); if (k === 'rejected') { st.async = 'rejects'; return then(() => out); }
      if (k === 'length' || k === 'a' || k === 'an' || k === 'include' || k === 'contain') { const f = (...x) => M[k](...x); return new Proxy(f, { get: (g, q) => { if (k === 'length') st.len = true; return out[q]; } }); }
      if (M[k]) return M[k]; throw new TypeError(`Invalid Chai property: ${k}`); } });
    return out;
  }
  expect.fail = m => { throw new AssertionError(m || 'expect.fail()'); };

  /* ---------- node:assert ---------- */
  const assertOf = () => {
    const f = (ok, m, a, b) => { if (!ok) throw m instanceof Error ? m : new AssertionError(m, a, b); }; const A = (v, m) => f(v, m || 'The expression evaluated to a falsy value', v, true); const strict = (a, b, m) => f(Object.is(a, b), m || `Expected values to be strictly equal:\n\n${show(a)} !== ${show(b)}\n`, a, b); const deep = (a, b, m) => f(eql(a, b), m || `Expected values to be strictly deep-equal:\n+ actual ${show(a)}\n- expected ${show(b)}`, a, b);
    const rej = async (p, x, m) => { let e = null; try { await (typeof p === 'function' ? p() : p); } catch (z) { e = z; } f(e, m || 'Missing expected rejection.'); if (x !== undefined && typeof x !== 'string') f(typeof x === 'function' && !(x.prototype instanceof Error) && x !== Error ? x(e) : errFits(e, x), m || `The error does not match: ${show(e)}`); };
    return Object.assign(A, { ok: A, equal: (a, b, m) => f(a == b, m || `${show(a)} == ${show(b)}`, a, b), notEqual: (a, b, m) => f(a != b, m || `${show(a)} != ${show(b)}`), strictEqual: strict, notStrictEqual: (a, b, m) => f(!Object.is(a, b), m || `Expected "actual" to be strictly unequal to: ${show(b)}`), deepEqual: (a, b, m) => f(eql(a, b, true), m || `Expected values to be loosely deep-equal:\n+ actual ${show(a)}\n- expected ${show(b)}`, a, b), deepStrictEqual: deep, notDeepStrictEqual: (a, b, m) => f(!eql(a, b), m || 'Expected "actual" not to be strictly deep-equal to "expected"'),
      match: (s, r, m) => f(r.test(s), m || `The input did not match the regular expression ${r}. Input: ${show(s)}`), doesNotMatch: (s, r, m) => f(!r.test(s), m || `The input was expected to not match ${r}. Input: ${show(s)}`), fail: m => f(false, m || 'Failed'), rejects: rej, throws: (g, x, m) => { let e = null; try { g(); } catch (z) { e = z; } f(e, m || 'Missing expected exception.'); if (x !== undefined && typeof x !== 'string') f(errFits(e, x), m || `The error does not match: ${show(e)}`); }, doesNotReject: async p => { await (typeof p === 'function' ? p() : p); }, AssertionError });
  };

  BAS.nodeAssert = assertOf;

  /* ---------- describe, it and the hooks ---------- */
  function suiteOf(kind) {
    const top = { name: '', items: [], before: [], after: [], be: [], ae: [], up: null }; let cur = top; const only = { on: false };
    const args = (o, f) => typeof o === 'function' ? [{}, o] : [o || {}, f];
    const mk = (flags) => (name, o, f) => { [o, f] = args(o, f); const s = { suite: true, name: String(name), items: [], before: [], after: [], be: [], ae: [], up: cur, skip: flags.skip || o.skip, only: flags.only || o.only }; if (s.only) only.on = true; cur.items.push(s); const p = cur; cur = s; try { if (f) f(); } catch (e) { s.broken = e; } finally { cur = p; } };
    const mt = flags => (name, o, f) => { [o, f] = args(o, f); const t = { name: String(name), fn: f, up: cur, skip: flags.skip || o.skip, todo: flags.todo || o.todo || !f, only: flags.only || o.only }; if (t.only) only.on = true; cur.items.push(t); };
    const describe = Object.assign(mk({}), { skip: mk({ skip: true }), only: mk({ only: true }) }); const it = Object.assign(mt({}), { skip: mt({ skip: true }), only: mt({ only: true }), todo: mt({ todo: true }) }); const each = f => rows => (name, g) => rows.forEach((r, i) => { const a = Array.isArray(r) ? r : [r]; let n = 0; f(String(name).replace(/%[sdijo#p]/g, m => m === '%#' ? i : typeof a[n] === 'string' ? a[n++] : J(a[n++])), () => g(...a)); }); it.each = each(it); describe.each = each(describe);
    const hook = k => (n, f) => { cur[k].push(typeof n === 'function' ? n : f); }; const API = { describe, it, test: it, before: hook('before'), after: hook('after'), beforeEach: hook('be'), afterEach: hook('ae') }; if (kind !== 'mocha') { API.beforeAll = API.before; API.afterAll = API.after; } if (kind === 'cds') { API.beforeAll = API.before; API.afterAll = API.after; }
    return { top, API, only };
  }
  const MAX = 20000; // a test that never ends is stopped
  const limited = (f, name) => new Promise((res, rej) => { const id = setTimeout(() => rej(new Error(`test timed out after ${MAX}ms: ${name}`)), MAX); Promise.resolve().then(f).then(v => { clearTimeout(id); res(v); }, e => { clearTimeout(id); rej(e); }); });
  async function runSuite(R, kind, rep, only) {
    const chain = (s, k) => s ? (k === 'be' ? [...chain(s.up, k), ...s.be] : [...s.ae, ...chain(s.up, k)]) : []; const wanted = x => !only.on || x.only || (x.items && x.items.some(wanted)) || (function up(s) { return s ? s.only || up(s.up) : false; })(x.up);
    const count = (s, st, why) => s.items.forEach(x => x.suite ? count(x, st, why) : rep.test(x, st, 0, why));
    async function suite(s, depth) {
      const t0 = performance.now(); if (s.up) rep.open(s, depth); let bad = s.broken || null; const n0 = rep.n.fail;
      if (!bad) { try { for (const f of s.before) await limited(f, 'before hook'); } catch (e) { bad = e; } }
      if (bad) count(s, 'fail', bad); else for (const x of s.items) {
        if (!wanted(x)) continue; if (x.suite) { if (x.skip) count(x, 'skip'); else await suite(x, depth + 1); continue; } if (x.skip || x.todo) { rep.test(x, x.skip ? 'skip' : 'todo', 0); continue; }
        const t1 = performance.now(); let err = null;
        try { for (const f of chain(s, 'be')) await limited(f, 'beforeEach hook'); await limited(() => x.fn.length && /jest|mocha/.test(kind) ? new Promise((r, j) => { x.fn(e => e ? j(e) : r()); }) : x.fn({ name: x.name, diagnostic: () => {}, skip: () => {}, test: async (n, f) => { await f({}); } }), x.name); } catch (e) { err = e || new Error('failed'); }
        try { for (const f of chain(s, 'ae')) await limited(f, 'afterEach hook'); } catch (e) { err = err || e; } rep.test(x, err ? 'fail' : 'pass', performance.now() - t1, err);
      }
      try { for (const f of s.after) await limited(f, 'after hook'); } catch (e) { rep.note(e); } if (s.up) rep.close(s, depth, performance.now() - t0, rep.n.fail > n0);
    }
    await suite(R.top, -1);
  }

  /* ---------- cds.test ---------- */
  const NOPKG = "Cannot find module '@cap-js/cds-test'. Install it with: npm add -D @cap-js/cds-test";
  MODS['@sap/cds'] = cx => cx.cdsMod || (cx.cdsMod = new Proxy({}, { get: (_, k) => {
    if (k === '__esModule' || typeof k === 'symbol') return undefined; if (k === 'default') return cx.cdsMod;
    if (k === 'test') { const root = FS.projectOf(cx.sp, cx.cwd + '/x'); if (!(root && BAS.installedOf(cx.sp, root)['@cap-js/cds-test'])) throw Object.assign(new Error(NOPKG), { code: 'MODULE_NOT_FOUND' }); return testOf(cx); }
    const c = cx.srv && cx.srv.cds; if (k === 'connect' && c) return { to: async n => serviceOf(cx, n) || c.connect.to(n) }; if (k === 'services' && c) return new Proxy({}, { get: (o, n) => serviceOf(cx, n) }); if (c && k in c) return c[k];
    if (k === 'version') return '9.4.1'; if (k === 'log') return () => cx.console; if (CAP.ql && CAP.ql[k]) return CAP.ql[k]; return undefined; } }));
  MODS['@cap-js/cds-test'] = cx => testOf(cx);
  // a service of the running server, called without HTTP: read, run, send and its actions as methods
  function serviceOf(cx, name) {
    const srv = cx.srv; const S2 = srv && srv.M && Object.values(srv.M.services).find(s => s.name === name || s.short === name); if (!S2) return null;
    const user = () => (srv.cds.context && srv.cds.context.user && srv.cds.context.user.id !== 'anonymous' ? srv.cds.context.user : CAP.User.privileged || CAP.User.anonymous); const E = Object.fromEntries(Object.keys(S2.entities).map(n => [n, { name: S2.entities[n].name || `${S2.name}.${n}` }]));
    const send = async (ev, data) => { if (ev && typeof ev === 'object') { data = ev.data; ev = ev.event; } const r = await CAP.run(srv, S2, ev, null, data || {}, { user: user() }); if (r && r.status >= 400) throw Object.assign(new Error(((r.body || {}).error || {}).message || 'Error'), { code: r.status, status: r.status }); return r && r.body && typeof r.body === 'object' && 'value' in r.body ? r.body.value : r && 'body' in r ? r.body : r; };
    const run = q => srv.cds.run(q); return new Proxy({ name: S2.name, entities: E, run, send, emit: send, read: (e, ...w) => { const q = CAP.ql.SELECT.from(e); return run(w.length ? q.where(...w) : q); } }, { get: (o, k) => k in o ? o[k] : S2.ops[k] ? (...a) => send(k, a.length === 1 && a[0] && typeof a[0] === 'object' ? a[0] : Object.fromEntries(S2.ops[k].params.map((p, i) => [p.name, a[i]]))) : undefined });
  }
  function testOf(cx) {
    if (cx.testMod) return cx.testMod; if (!cx.suite) cx.suite = suiteOf('none').API; const defaults = {}; const STATUS = { 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 500: 'Internal Server Error' };
    const start = async () => { cx.srv = await BAS.testServer(cx.sp, cx.testRoot, s => { if (cx.verbose) cx.out(s); }, cx.env); }; const stop = () => { cx.srv = null; };
    async function http(m, url, data, cfg = {}) {
      if (!cx.srv) throw new Error('cds.test: the server is not running. Send requests inside of a test (it) or a hook.'); const c = Object.assign({}, defaults, cfg); const h = {}; Object.entries(Object.assign({}, defaults.headers, cfg.headers)).forEach(([k, v]) => { h[k.toLowerCase()] = String(v); });
      if (c.auth && !h.authorization) h.authorization = 'Basic ' + btoa(unescape(encodeURIComponent(`${c.auth.username || ''}:${c.auth.password || ''}`))); let u = String(url).replace(/\s+/g, (s, i) => /[?&]$/.test(String(url).slice(0, i)) ? '' : ' ').trim(); if (/^https?:/.test(u)) u = u.replace(/^https?:\/\/[^/]+/, ''); else if (u[0] !== '/') u = `${(c.path || c.baseURL || '').replace(/^https?:\/\/[^/]+|\/$/g, '')}/${u}`; if (c.params) u += (u.includes('?') ? '&' : '?') + new URLSearchParams(c.params);
      if (data !== undefined && data !== null && !h['content-type']) h['content-type'] = 'application/json'; const r = await CAP.handle(cx.srv, m, u.replace(/ /g, '%20'), data === undefined ? null : typeof data === 'string' && /json/.test(h['content-type'] || '') ? JSON.parse(data) : data, h); const res = { status: r.status, statusText: STATUS[r.status] || '', headers: r.headers || {}, data: r.body === undefined ? '' : r.body };
      if ((c.validateStatus || (s => s >= 200 && s < 300))(r.status)) return res; const e = (r.body && r.body.error) || null; throw Object.assign(new Error(e ? `${e.code && e.code !== 'null' ? e.code + ' - ' : ''}${e.message}` : `Request failed with status code ${r.status}`), { status: r.status, code: e ? e.code : String(r.status), response: res });
    }
    const url = (s, v) => Array.isArray(s) && s.raw ? s.reduce((t, x, i) => t + x + (i < v.length ? v[i] : ''), '') : s; const noBody = m => (s, ...v) => Array.isArray(s) && s.raw ? http(m, url(s, v)) : http(m, s, undefined, v[0]); const withBody = m => (s, ...v) => Array.isArray(s) && s.raw ? http(m, url(s, v)) : http(m, s, v[0], v[1]);
    const calls = { GET: noBody('GET'), DELETE: noBody('DELETE'), HEAD: noBody('HEAD'), POST: withBody('POST'), PUT: withBody('PUT'), PATCH: withBody('PATCH') };
    const log = () => { const st = { output: '' }; const orig = {}; cx.suite.before(() => { ['log', 'info', 'warn', 'error', 'debug'].forEach(k => { orig[k] = cx.console[k]; cx.console[k] = (...a) => { st.output += a.map(x => typeof x === 'string' ? x : J(x)).join(' ') + '\n'; }; }); }); const release = () => { Object.assign(cx.console, orig); }; cx.suite.beforeEach(() => { st.output = ''; }); cx.suite.after(release); return { get output() { return st.output; }, clear: () => { st.output = ''; }, release }; };
    const inst = Object.assign({ defaults, expect, log, data: { reset: async () => { await start(); }, delete: async () => { await start(); }, autoReset() { cx.suite.beforeEach(start); return inst; } }, axios: null }, calls, Object.fromEntries(Object.entries(calls).map(([k, f]) => [k.toLowerCase(), f])));
    inst.data.reset.toString = () => 'reset'; inst.in = (...p) => { cx.testRoot = FS.resolve(cx.cwd, p.join('/')); return inst; }; inst.verbose = () => { cx.verbose = true; return inst; }; inst.silent = () => { cx.verbose = false; return inst; }; Object.defineProperty(inst, 'server', { get: () => cx.srv }); Object.defineProperty(inst, 'url', { get: () => 'http://localhost:4004' }); Object.defineProperty(inst, 'cds', { get: () => cx.cdsMod });
    let hooked = false; inst.run = (dir, ...more) => { const cmd = [dir, ...more].filter(x => typeof x === 'string'); const d = cmd[0] && !/^(-|serve$|run$|watch$|all$)/.test(cmd[0]) ? cmd[0] : ''; if (d && !/^[./]/.test(d) && !FS.isDir(cx.sp, FS.resolve(cx.cwd, d))) throw Object.assign(new Error(`Cannot find module '${d}/package.json'`), { code: 'MODULE_NOT_FOUND' }); if (d) cx.testRoot = FS.resolve(cx.cwd, d); if (!hooked) { hooked = true; cx.suite.before(start); cx.suite.after(stop); } return inst; };
    const f = (...a) => inst.run(...a); Object.entries(Object.getOwnPropertyDescriptors(inst)).forEach(([k, d]) => Object.defineProperty(f, k, Object.assign(d, { configurable: true }))); f.in = (...p) => { cx.testRoot = FS.resolve(cx.cwd, p.join('/')); return f; }; f.Test = function () { return inst; }; f.default = f; cx.testMod = f; return f;
  }

  /* ---------- the runners ---------- */
  const PAT = {
    cds: f => /\.(test|spec)\.[cm]?[jt]s$/.test(f), jest: f => /\.(test|spec)\.[jt]s$|(^|\/)__tests__\/.*\.[jt]s$/.test(f), vitest: f => /\.(test|spec)\.[cm]?[jt]s$/.test(f), mocha: f => /^test\/[^/]+\.[cm]?js$/.test(f),
    node: f => /(^|\/)[^/]*[.\-_]test\.[cm]?js$|(^|\/)test-[^/]*\.[cm]?js$|(^|\/)test\.[cm]?js$|(^|\/)test\/.*\.[cm]?js$/.test(f) };
  const RVER = { jest: '30.2.0', mocha: '11.7.4', vitest: '4.0.8', eslint: '9.39.1' };
  const projectFiles = (sp, root) => Object.keys(sp.fs).filter(f => f.startsWith(root + '/') && !/\/(node_modules|gen|mta_archives|\.git)\//.test(f)).map(f => f.slice(root.length + 1)).sort();
  // kind: cds, node, jest, mocha or vitest; done(ok)
  BAS.runTests = async (sp, t, kind, a, io) => {
    const root = FS.projectOf(sp, t.cwd) || t.cwd; const quiet = a.some(x => /^(-s|-q|--silent|--quiet)$/.test(x)); const pats = a.filter(x => !x.startsWith('-')); const all = projectFiles(sp, root); const rel = p => { const f = FS.resolve(t.cwd, p.replace(/\/?\*.*$/, '')); return f === root ? '' : f.slice(root.length + 1); };
    const files = all.filter(f => /^(node|mocha)$/.test(kind) && pats.length ? pats.some(p => f === rel(p) || (f.startsWith(rel(p) ? rel(p) + '/' : '') && /\.[cm]?[jt]s$/.test(f))) : PAT[kind](f) && (!pats.length || pats.some(p => f.includes(p.replace(/^\.\//, '')))));
    if (a.some(x => /^(-l|--list|--listTests)$/.test(x))) { io.out(files.map(f => '  ' + f).join('\n') || 'no test files found'); return io.fin(); }
    if (!files.length) { io.errOut(kind === 'jest' ? `No tests found, exiting with code 1\nRun with \`--passWithNoTests\` to exit with code 0\nIn ${root}\n  ${all.length} files checked.` : kind === 'mocha' ? `Error: No test files found: "test"` : kind === 'vitest' ? 'No test files found, exiting with code 1' : kind === 'cds' ? 'No matching test files found (looked for *.test.js and *.spec.js).' : 'ℹ tests 0\nℹ suites 0\nℹ pass 0\nℹ fail 0'); return io.fin(kind === 'node'); }
    const n = { tests: 0, suites: 0, pass: 0, fail: 0, skip: 0, todo: 0 }; const fails = []; const names = []; const t0 = performance.now(); const ms = x => `(${x.toFixed(x < 10 ? 2 : 1)}ms)`; let stopped = false; t.busy = { name: `${kind} test`, stop: () => { stopped = true; t.busy = null; io.out('^C'); io.fin(false); } };
    const pad = x => '  '.repeat(Math.max(0, x)); const depthOf = x => { let d = -1; for (let s = x.up; s && s.up !== undefined; s = s.up) d++; return Math.max(0, d); };
    for (const f of files) {
      if (stopped) return; const S1 = suiteOf(kind); const lines = []; const print = s => { lines.push(s); io.out(s); }; if (kind !== 'node' && files.length > 1) print(f);
      const rep = { n, open: (s, d) => { n.suites++; print(`${pad(d)}▶ ${s.name}`); }, close: (s, d, x, bad) => print(`${pad(d)}${bad ? '✖' : '✔'} ${s.name} ${ms(x)}`), note: e => print(`# ${e.message}`), test: (x, st, d, e) => { n.tests++; n[st]++; const p = []; for (let s = x.up; s && s.name; s = s.up) p.unshift(s.name); names.push([...p, x.name].join(' › ')); print(`${pad(depthOf(x))}${{ pass: '✔', fail: '✖', skip: '﹣', todo: '⚠' }[st]} ${x.name} ${ms(d)}${st === 'skip' ? ' # SKIP' : st === 'todo' ? ' # TODO' : ''}`); if (e) fails.push({ f, name: x.name, e }); } };
      try { await BAS.nodeRun(sp, root, root + '/' + f, { out: s => { if (!quiet) io.out(s); }, err: s => { if (!quiet) io.out(s); } }, cx => { cx.suite = S1.API; cx.testRoot = root; cx.env.NODE_ENV = 'test'; cx.builtins.test = Object.assign((...x) => S1.API.test(...x), S1.API, { mock: { fn: g => { const m = (...x) => { m.mock.calls.push({ arguments: x }); return g ? g(...x) : undefined; }; m.mock = { calls: [] }; return m; } } }); cx.builtins['assert/strict'] = cx.builtins.assert = cx.builtins.assert || assertOf();
        cx.globals = kind === 'node' ? Object.assign({}, S1.API.describe && FS.files(sp, root)[root + '/' + f].includes('cds.test') ? S1.API : {}) : Object.assign({}, S1.API, kind === 'mocha' ? {} : { expect }); if (kind === 'jest') cx.globals.jest = { fn: cx.builtins.test.mock.fn, setTimeout: () => {} }; }); await runSuite(S1, kind, rep, S1.only); }
      catch (e) { n.tests++; n.fail++; names.push(f); print(`✖ ${f}`); fails.push({ f, name: f, e }); }
    }
    if (stopped) return; const total = performance.now() - t0; io.out(`ℹ tests ${n.tests}\nℹ suites ${n.suites}\nℹ pass ${n.pass}\nℹ fail ${n.fail}\nℹ cancelled 0\nℹ skipped ${n.skip}\nℹ todo ${n.todo}\nℹ duration_ms ${total.toFixed(4)}`);
    if (fails.length) io.errOut(`\n✖ failing tests:\n${fails.map(x => `\ntest at ${x.f}\n✖ ${x.name}\n  ${(x.e.file ? `${x.e.file.replace(root + '/', '')}${x.e.loc ? ':' + x.e.loc.line : ''}: ` : '') + `${x.e.name || 'Error'}${x.e.code === 'ERR_ASSERTION' ? ' [ERR_ASSERTION]' : ''}: ${x.e.message}`.split('\n').join('\n  ')}${x.e.expected !== undefined && x.e.code === 'ERR_ASSERTION' ? `\n    actual: ${show(x.e.actual)}\n    expected: ${show(x.e.expected)}` : ''}`).join('\n')}`);
    t.busy = null; sp.lastTest = { root, kind, files, tests: n.tests, pass: n.pass, fail: n.fail, failed: fails.map(x => x.name).slice(0, 10) }; save(); if (window.PR && !sp.ci) PR.emit('test-run', { root, kind, files, tests: n.tests, pass: n.pass, fail: n.fail, names: names.slice(0, 40), failed: fails.map(x => x.name).slice(0, 40) }); io.fin(!n.fail);
  };
  const inst = (sp, t, pkg) => { const r = FS.projectOf(sp, t.cwd); return !!(r && BAS.installedOf(sp, r)[pkg]); };
  BAS.cdsTest = (sp, t, a, io) => {
    if (a.some(x => /^(-\?|-h|--help)$/.test(x))) { io.out('Usage:\n\n  cds test [ options ] [ patterns ]\n\nOptions:\n\n  -l, --list     List found test files\n  -s, --silent   Suppress output via console.log\n  -q, --quiet    Suppress all output to stdout'); return io.fin(); }
    if (!inst(sp, t, '@cap-js/cds-test')) { io.errOut(NOPKG); return io.fin(false); } return BAS.runTests(sp, t, 'cds', a, io);
  };

  /* ---------- lint ---------- */
  // [{ f, line, col, sev: 'error' | 'warning', text, rule }]
  BAS.lintFiles = async (files, root) => {
    const S0 = await BAS.sucrase(); const out = []; const blank = s => s.replace(/[^\n]/g, ' ');
    for (const p of Object.keys(files).filter(f => f.startsWith(root + '/') && /\.[cm]?[jt]s$/.test(f) && !/\/(node_modules|gen|mta_archives|@cds-models|dist)\//.test(f)).sort()) {
      const f = p.slice(root.length + 1); const src = files[p]; const add = (i, sev, text, rule) => { const l = src.slice(0, i).split('\n'); out.push({ f, line: l.length, col: l[l.length - 1].length + 1, sev, text, rule }); };
      try { S0.transform(src, { transforms: ['typescript', 'imports'], filePath: f }); if (!/\.ts$/.test(f) && !/^\s*(import|export)\s/m.test(src)) { const F = Object.getPrototypeOf(async function () {}).constructor; F(src); } } catch (e) { const m = /\((\d+):(\d+)\)/.exec(e.message); out.push({ f, line: m ? +m[1] : 1, col: m ? +m[2] : 1, sev: 'error', text: `Parsing error: ${e.message.replace(/^Error transforming [^:]*:\s*/, '').replace(/\s*\(\d+:\d+\)$/, '')}`, rule: '' }); continue; }
      const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, blank).replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, blank); const plain = code.replace(/`(?:\\.|[^`\\])*`/g, s => s.replace(/[^\n]/g, (c, i) => /\$\{[^}]*$/.test(s.slice(0, i)) ? c : ' '));
      for (const m of plain.matchAll(/\bdebugger\b/g)) add(m.index, 'error', "Unexpected 'debugger' statement", 'no-debugger');
      for (const m of plain.matchAll(/\b(?:if|else|for|while|try|finally)\b[^{};]*\{\s*\}/g)) if (!/\/[/*]/.test(src.slice(m.index, m.index + m[0].length))) add(m.index + m[0].lastIndexOf('{'), 'error', 'Empty block statement', 'no-empty');
      for (const m of plain.matchAll(/\b(const|let|var)\s+(\{[^}=]*\}|[A-Za-z_$][\w$]*)\s*=/g)) { if (/\bexport\s+$/.test(plain.slice(0, m.index))) continue; const names = m[2][0] === '{' ? m[2].slice(1, -1).split(',').map(x => x.split(':').pop().trim()).filter(x => /^[A-Za-z_$][\w$]*$/.test(x)) : [m[2]];
        names.forEach(n => { if ((code.match(new RegExp(`(^|[^\\w$.])${n.replace(/\$/g, '\\$')}(?![\\w$])`, 'g')) || []).length < 2) add(m.index + m[0].indexOf(n, m[1].length), 'warning', `'${n}' is assigned a value but never used`, 'no-unused-vars'); }); }
    }
    return out.sort((a, b) => a.f.localeCompare(b.f) || a.line - b.line || a.col - b.col);
  };
  const LINTCFG = /^(eslint\.config\.[cm]?[jt]s|\.eslintrc(\.(js|cjs|json|ya?ml))?)$/;
  BAS.lintConfig = (files, root) => Object.keys(files).some(f => f.startsWith(root + '/') && LINTCFG.test(f.slice(root.length + 1)));
  BAS.lintText = (list, root) => { const by = {}; list.forEach(x => { (by[x.f] = by[x.f] || []).push(x); }); const e = list.filter(x => x.sev === 'error').length; const w = list.length - e; return list.length ? `\n${Object.entries(by).map(([f, l]) => `${root}/${f}\n${l.map(x => `  ${String(x.line + ':' + x.col).padEnd(7)} ${x.sev.padEnd(7)}  ${x.text}${x.rule ? '  ' + x.rule : ''}`).join('\n')}`).join('\n\n')}\n\n✖ ${list.length} problem${list.length > 1 ? 's' : ''} (${e} error${e === 1 ? '' : 's'}, ${w} warning${w === 1 ? '' : 's'})\n` : ''; };
  BAS.lintCmd = async (sp, t, a, io) => {
    const root = FS.projectOf(sp, t.cwd) || t.cwd; const files = FS.files(sp, root); if (!BAS.lintConfig(files, root)) { io.errOut(`\nOops! Something went wrong! :(\n\nESLint: ${RVER.eslint}\n\nESLint couldn't find an eslint.config.(js|mjs|cjs) file.`); return io.fin(false); }
    const list = await BAS.lintFiles(files, root); const txt = BAS.lintText(a.includes('--quiet') ? list.filter(x => x.sev === 'error') : list, root); if (txt) io.out(txt); if (window.PR && !sp.ci) PR.emit('lint-run', { root, errors: list.filter(x => x.sev === 'error').length, warnings: list.filter(x => x.sev !== 'error').length }); io.fin(!list.some(x => x.sev === 'error'));
  };

  /* ---------- in the terminal ---------- */
  const nx0 = BAS.npxExt; const npxAsk = (sp, t, n, io) => { if (!inst(sp, t, n)) io.out(`Need to install the following packages:\n${n}@${RVER[n]}\nOk to proceed? (y) y\n`); };
  BAS.npxExt = (sp, t, a, io) => {
    if (/^(jest|mocha|vitest)$/.test(a[0])) { npxAsk(sp, t, a[0], io); BAS.runTests(sp, t, a[0], a.slice(1).filter(x => x !== 'run'), io); return true; }
    if (a[0] === 'eslint') { npxAsk(sp, t, 'eslint', io); BAS.lintCmd(sp, t, a.slice(1), io); return true; }
    return nx0 ? nx0(sp, t, a, io) : false;
  };
  // the same programs without npx: only in the scripts of package.json, as node_modules/.bin is on the path there
  ['jest', 'mocha', 'vitest', 'eslint'].forEach(n => { BAS.extCmd[n] = (sp, t, a, io) => { if (!t.inNpm || !inst(sp, t, n)) { io.errOut(t.inNpm ? `sh: 1: ${n}: not found` : `bash: ${n}: command not found`); return io.fin(false); } return n === 'eslint' ? BAS.lintCmd(sp, t, a, io) : BAS.runTests(sp, t, n, a.filter(x => x !== 'run'), io); }; });
  T.testKinds = Object.keys(PAT);
})();
