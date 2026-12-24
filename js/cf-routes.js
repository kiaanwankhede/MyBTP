/* cf CLI v8 in the Business Application Studio terminal, second part: routes (routes, domains, create-route, check-route, map-route, unmap-route,
   delete-route, delete-orphaned-routes), scale, events, service, rename, rename-service, org-users, space-users, buildpacks, stacks, plugins, the
   MultiApps plugin (mta, mta-ops, undeploy, dmol) and the help texts of all cf commands of this terminal.
   The routes of a space (space.routes) decide which app answers at an address, see BAS.findCfApp in bas-run.js.
   Sources: cf CLI v8 reference (cli.cloudfoundry.org) for the commands, their options and aliases; Cloud Foundry docs (routes and domains, scaling,
   events of an app); MultiApps plugin. Layouts follow the CLI as far as they are known, the texts of some errors are guesses. */
'use strict';
(function () {
  if (typeof BAS === 'undefined' || !BAS.cfKit) return;
  const C = window.Cockpit; const FS = BAS.fs; const T = BAS.term; const M = BAS.cfMore;
  const { pos, flag, emit, ev, sure, recOf, appTable, appCmd, boot, noRoom, streamOut, memMb, size } = BAS.cfKit;
  const val = v => (v === true ? undefined : v); const full = r => `${r.host}.${r.domain}${r.path || ''}`; const where = c => `org ${c.org} / space ${c.space} as ${c.user}`;
  // a command in the targeted space. The function gets out, done, fail(text) and need(argument…) next to the usual values
  const spaceCmd = fn => (sp, t, a, x) => {
    if (x.needTarget()) return undefined; const { c, sa, space } = BAS.cfTarget(sp); C.cfEnsure(sa); const fail = m => { x.err(`${m}\nFAILED`); return x.fin(false); };
    const need = (...n) => fail(`Incorrect Usage: the required argument${n.length > 1 ? 's' : ''} ${n.map(y => `\`${y}\``).join(' and ')} ${n.length > 1 ? 'were' : 'was'} not provided`);
    return fn({ sp, t, a, x, c, sa, space, out: x.out, done: () => { save(); return x.fin(); }, fail, need });
  };

  /* ---------- routes and domains ---------- */
  const domains = sa => [[C.cfDomain(sa), false], [`cert.${C.cfDomain(sa)}`, false], ['apps.internal', true]];
  // the address in a command, for example: cfapps.eu10.hana.ondemand.com --hostname shop --path /help
  const address = (sa, a, dom) => {
    let path = val(flag(a, '--path')) || ''; if (path && !path.startsWith('/')) path = `/${path}`; const host = String(val(flag(a, '-n', '--hostname')) || '').toLowerCase();
    if (!domains(sa).some(d => d[0] === dom)) return { e: `Domain '${dom}' not found.` };
    if (a.includes('--port')) return { e: 'Ports are not supported for HTTP routes, and the domains of this org are HTTP domains.' };
    if (!host) return { e: `The domain ${dom} is shared: a route needs a host name. Add --hostname HOSTNAME.` };
    if (!/^[a-z0-9_-]{1,63}$/.test(host)) return { e: 'A host name has up to 63 letters, digits, hyphens and underscores.' };
    return { host, dom, path, url: `${host}.${dom}${path}` };
  };
  const ADDR = ['-n', '--hostname', '--path', '--port', '--destination-protocol']; const mine = (space, d) => (space.routes || []).find(r => r.host === d.host && r.domain === d.dom && (r.path || '') === d.path);
  // a new route of this space, or { e } when another space has the address or the quota is used up
  const make = (sa, space, d) => {
    if (C.cfRouteAt(d.host, d.dom, d.path)) return { e: `Route already exists with host '${d.host}' for domain '${d.dom}'${d.path ? ` and path '${d.path}'` : ''}. It belongs to another space.` };
    const L = C.cfLimits(sa, space); if (space.routes.length >= L.routes) return { e: `Routes quota exceeded: the ${L.by} allows ${L.routes} routes.` };
    const r = { id: guid(), host: d.host, domain: d.dom, path: d.path, apps: [] }; space.routes.push(r); ev(space, 'audit.route.create', d.url, null, '', 'route'); return r;
  };
  const changed = (space, op, o) => { BAS.cfRouteSync(space); emit('cf', Object.assign({ op, space: space.name }, o)); };

  M.routes = M.r = spaceCmd(({ a, c, sa, space, out, done }) => {
    const org = a.includes('--org-level'); const list = (org ? sa.cf.spaces : [space]).flatMap(s => (s.routes || []).map(r => [s.name, r.host, r.domain, '', r.path || '', 'http', r.apps.length ? 'http1' : '', r.apps.join(', '), '']));
    out(`Getting routes for org ${c.org}${org ? '' : ` / space ${c.space}`} as ${c.user}...\n`); emit('cf', { op: 'routes', n: list.length });
    out(list.length ? T.table([['space', 'host', 'domain', 'port', 'path', 'protocol', 'app-protocol', 'apps', 'service instance'], ...list]) : 'No routes found.'); return done(); });
  M.domains = spaceCmd(({ c, sa, out, done }) => { out(`Getting domains in org ${c.org} as ${c.user}...\n\n${T.table([['name', 'availability', 'internal', 'protocols'], ...domains(sa).map(([n, i]) => [n, 'shared', i ? 'true' : '', 'http'])])}`); return done(); });
  M['create-route'] = spaceCmd(({ a, c, sa, space, out, done, fail, need }) => {
    const dom = pos(a, ADDR)[0]; if (!dom) return need('DOMAIN'); const d = address(sa, a, dom); if (d.e) return fail(d.e);
    out(`Creating route ${d.url} for ${where(c)}...`); if (mine(space, d)) { out(`Route ${d.url} already exists.\nOK`); return done(); }
    const r = make(sa, space, d); if (r.e) return fail(r.e); changed(space, 'create-route', { route: d.url }); out(`Route ${d.url} has been created.\nOK`); return done(); });
  M['check-route'] = spaceCmd(({ a, sa, out, done, fail, need }) => {
    const dom = pos(a, ADDR)[0]; if (!dom) return need('DOMAIN'); const d = address(sa, a, dom); if (d.e) return fail(d.e);
    out(`Checking for route...\nRoute '${d.url}' does ${C.cfRouteAt(d.host, d.dom, d.path) ? 'exist' : 'not exist'}.\nOK`); return done(); });
  M['map-route'] = spaceCmd(({ a, c, sa, space, out, done, fail, need }) => {
    const [app, dom] = pos(a, ADDR); if (!app || !dom) return need('APP_NAME', 'DOMAIN'); const ap = space.apps.find(y => y.name === app); if (!ap) return fail(`App '${app}' not found.`);
    const d = address(sa, a, dom); if (d.e) return fail(d.e); let r = mine(space, d);
    if (!r) { out(`Creating route ${d.url} for ${where(c)}...`); r = make(sa, space, d); if (r.e) return fail(r.e); out('OK'); }
    out(`Mapping route ${d.url} to app ${app} in ${where(c)}...`); if (r.apps.includes(app)) { out(`App '${app}' is already mapped to route '${d.url}'. Nothing has been updated.\nOK`); return done(); }
    r.apps.push(app); ev(space, 'audit.app.map-route', app, ap, d.url); changed(space, 'map-route', { app, route: d.url }); out('OK'); return done(); });
  M['unmap-route'] = spaceCmd(({ a, c, sa, space, out, done, fail, need }) => {
    const [app, dom] = pos(a, ADDR); if (!app || !dom) return need('APP_NAME', 'DOMAIN'); const ap = space.apps.find(y => y.name === app); if (!ap) return fail(`App '${app}' not found.`);
    const d = address(sa, a, dom); if (d.e) return fail(d.e); const r = mine(space, d); if (!r) return fail(`Route with host '${d.host}', domain '${d.dom}', and path '${d.path || '/'}' not found.`);
    out(`Removing route ${d.url} from app ${app} in ${where(c)}...`); if (!r.apps.includes(app)) { out('Route to be unmapped is not currently mapped to the application.\nOK'); return done(); }
    r.apps = r.apps.filter(n => n !== app); ev(space, 'audit.app.unmap-route', app, ap, d.url); changed(space, 'unmap-route', { app, route: d.url }); out('OK'); return done(); });
  M['delete-route'] = spaceCmd(({ sp, t, a, x, sa, space, out, done, fail, need }) => {
    const dom = pos(a, ADDR)[0]; if (!dom) return need('DOMAIN'); const d = address(sa, a, dom); if (d.e) return fail(d.e); const r = mine(space, d);
    if (r && r.apps.length && !a.includes('-f')) out(`Apps that use this route: ${r.apps.join(', ')}. They can no longer be reached at this address.`);
    return sure(sp, t, a, x, `Really delete the route ${d.url}?`, () => {
      out(`Deleting route ${d.url}...`); if (!r) { out(`Unable to delete. Route with domain '${d.dom}', hostname '${d.host}', and path '${d.path || '/'}' not found.\nOK`); return done(); }
      space.routes = space.routes.filter(y => y !== r); ev(space, 'audit.route.delete-request', d.url, null, '', 'route'); changed(space, 'delete-route', { route: d.url }); out('OK'); return done();
    }, `Route '${d.url}' has not been deleted.`); });
  M['delete-orphaned-routes'] = spaceCmd(({ sp, t, a, x, c, space, out, done }) => sure(sp, t, a, x, 'Really delete orphaned routes?', () => {
    out(`Deleting orphaned routes as ${c.user}...`); const gone = space.routes.filter(r => !r.apps.length); space.routes = space.routes.filter(r => r.apps.length); gone.forEach(r => ev(space, 'audit.route.delete-request', full(r), null, '', 'route'));
    changed(space, 'delete-orphaned-routes', { n: gone.length }); out('OK'); return done(); }, 'Routes have not been deleted.'));

  /* ---------- scale ---------- */
  M.scale = appCmd(({ sp, t, a, x, c, sa, space, ap }) => {
    const fail = m => { x.err(`${m}\nFAILED`); return x.fin(false); }; const [i, k, m] = [flag(a, '-i', '--instances'), flag(a, '-k'), flag(a, '-m')]; const proc = val(flag(a, '--process')) || 'web';
    if (proc !== 'web') return fail(`Process ${proc} not found. App '${ap.name}' has the process web.`); const head = `Showing current scale of app ${ap.name} in ${where(c)}...\n\n`;
    if (i === undefined && k === undefined && m === undefined) { x.out(head + appTable(space, ap)); return x.fin(); }
    if (i !== undefined && !/^\d+$/.test(i)) return fail(`Incorrect Usage: invalid argument for flag '-i' (expected int > 0)`); const n = i === undefined ? ap.n ?? 1 : +i;
    const mem = m === undefined ? ap.mem : memMb(m), disk = k === undefined ? ap.disk || 1024 : memMb(k); if (!mem || !disk) return fail(`Incorrect Usage: invalid argument for flag '${mem ? '-k' : '-m'}': use a number with M or G, for example 512M`);
    const L = C.cfLimits(sa, space); if (mem > L.perInst) return fail(`memory exceeds the limit for one instance: the ${L.by} allows ${size(L.perInst)}.`); if (L.appInst >= 0 && n > L.appInst) return fail(`app instance limit exceeded: the ${L.by} allows ${L.appInst} instances.`);
    if (disk > 10240) return fail('disk_quota too much disk requested (requested 10240M at most).'); const room = ap.state === 'Started' ? noRoom(sa, space, ap, mem * n) : ''; if (room) return fail(room);
    const again = ap.state === 'Started' && (mem !== ap.mem || disk !== (ap.disk || 1024));
    const go = () => {
      x.out(`Scaling app ${ap.name} in ${where(c)}...\n`); const d = [i === undefined ? '' : `instances: ${n}`, m === undefined ? '' : `memory_in_mb: ${mem}`, k === undefined ? '' : `disk_in_mb: ${disk}`].filter(Boolean).join(', ');
      Object.assign(ap, { n, mem, disk }); ev(space, 'audit.app.process.scale', ap.name, ap, d); emit('cf', { op: 'scale', app: ap.name, n, mem, disk, restart: again }); save(); if (!again) { x.out(head + appTable(space, ap)); return x.fin(); }
      t.busy = { name: 'cf scale' }; ap.started = new Date().toISOString(); return streamOut(sp, t, ['Stopping app...', '', 'Waiting for app to start...', '', 'Instances starting...', ''], () => boot(sp, t, space, ap, x.fin, head));
    };
    return again ? sure(sp, t, a, x, `This will cause the app to restart. Are you sure you want to scale ${ap.name}?`, go, 'Scaling cancelled') : go(); });

  /* ---------- events ---------- */
  const when = d => { const z = new Date(d); const p = v => String(v).padStart(2, '0'); const o = -z.getTimezoneOffset(); return `${z.getFullYear()}-${p(z.getMonth() + 1)}-${p(z.getDate())}T${p(z.getHours())}:${p(z.getMinutes())}:${p(z.getSeconds())}.00${o < 0 ? '-' : '+'}${p(Math.floor(Math.abs(o) / 60))}${p(Math.abs(o) % 60)}`; };
  M.events = appCmd(({ x, ap, at }) => {
    const l = (ap.events || []).slice(0, 50); x.out(`Getting events for app ${ap.name} ${at}\n`); emit('cf', { op: 'events', app: ap.name });
    x.out(l.length ? T.table([['time', 'event', 'actor', 'description'], ...l.map(e => [when(e.t), e.type, e.type === 'app.crash' ? ap.name : e.actor, e.d || ''])]) : `No events found for app ${ap.name}`); return x.fin(); });

  /* ---------- service instances ---------- */
  M.service = spaceCmd(({ a, c, sa, out, done, fail, need }) => {
    const name = pos(a, [])[0]; if (!name) return need('SERVICE_INSTANCE'); const i = sa.insts.find(y => y.name === name && (!y.space || y.space === c.space)); if (!i) return fail(`Service instance '${name}' not found.`);
    if (a.includes('--guid')) { out(i.id); return done(); } if (a.includes('--params')) { out(i.params && Object.keys(i.params).length ? JSON.stringify(i.params, null, 2) : `No parameters are set for service instance ${name}.`); return done(); }
    const svc = CATALOG.find(y => y.tech === i.svc) || {}; const l = i.last || { op: 'create', at: i.created }; const at = d => { const z = new Date(Date.parse(d) || Date.now()); return `${z.toISOString().slice(0, 19)}Z`; }; const pad = rows => rows.map(([k, v]) => `${k.padEnd(17)}${v}`.trimEnd()).join('\n');
    const bound = (i.bindings || []).map(b => ['   ' + b.app, b.name || '', 'create succeeded', '']); emit('cf', { op: 'service', name });
    out(`Showing info of service ${name} in ${where(c)}...\n\n${pad([['name:', name], ['guid:', i.id], ['type:', 'managed'], ['broker:', `sm-${i.svc}`], ['offering:', BAS.offerOf(i.svc)], ['plan:', i.plan], ['tags:', (i.tags || []).join(', ')], ['offering tags:', i.svc === 'xsuaa' ? 'xsuaa' : ''], ['description:', svc.desc || ''], ['documentation:', 'https://help.sap.com/'], ['dashboard url:', '']])}`);
    out(`\nShowing status of last operation:\n${pad([['   status:', `${l.op} succeeded`], ['   message:', ''], ['   started:', at(l.at)], ['   updated:', at(l.at)]])}\n\nShowing bound apps:\n${bound.length ? T.table([['   name', 'binding name', 'status', 'message'], ...bound]) : '   There are no bound apps for this service instance.'}`);
    out('\nShowing sharing info:\n   This service instance is not currently being shared.\n\nShowing upgrade status:\n   Upgrades are not supported by this broker.'); return done(); });
  M['rename-service'] = spaceCmd(({ a, c, sa, out, done, fail, need }) => {
    const [name, to] = pos(a, []); if (!name || !to) return need('SERVICE_INSTANCE', 'NEW_SERVICE_INSTANCE'); out(`Renaming service ${name} to ${to} in ${where(c)}...`);
    const i = sa.insts.find(y => y.name === name); if (!i) return fail(`Service instance '${name}' not found.`); if (sa.insts.some(y => y !== i && y.name === to)) return fail(`The service instance name is taken: ${to}.`);
    i.name = to; i.last = { op: 'update', at: new Date().toISOString() }; emit('cf', { op: 'rename-service', name, to }); out('OK'); return done(); });

  /* ---------- apps ---------- */
  M.rename = appCmd(({ a, x, sa, space, ap, at }) => {
    const to = pos(a, [])[1]; const name = ap.name; if (!to) { x.err('Incorrect Usage: the required argument `NEW_APP_NAME` was not provided\nFAILED'); return x.fin(false); } x.out(`Renaming app ${name} to ${to} ${at}`);
    if (space.apps.some(y => y !== ap && y.name === to)) { x.err(`App with the name '${to}' already exists.\nFAILED`); return x.fin(false); }
    ap.name = to; const rec = recOf(ap); if (rec) rec.name = to; space.routes.forEach(r => { r.apps = r.apps.map(n => (n === name ? to : n)); }); sa.insts.forEach(i => (i.bindings || []).forEach(b => { if (b.app === name) b.app = to; }));
    ev(space, 'audit.app.update', to, ap, `name: ${to}`); save(); emit('cf', { op: 'rename', app: name, to }); x.out('OK'); return x.fin(); });
  // takes an app away with its bindings and record; its routes stay in the space
  const drop = (sa, space, ap) => {
    sa.insts.forEach(i => { i.bindings = (i.bindings || []).filter(b => b.app !== ap.name); }); space.routes.forEach(r => { r.apps = r.apps.filter(n => n !== ap.name); }); space.apps = space.apps.filter(y => y !== ap);
    delete BAS.store().cfApps[ap.id]; delete BAS.RT[`cf:${ap.id}`]; ev(space, 'audit.app.delete-request', ap.name, null);
  };

  /* ---------- users ---------- */
  const users = (list, roles, all) => (all ? [['ALL USERS', () => true]] : roles.map(r => [r.toUpperCase(), m => (m.roles || []).includes(r)])).map(([t, f]) => { const l = list.filter(f); return `${t}\n${l.length ? l.map(m => `  ${m.email} (${m.origin || 'sap.ids'})`).join('\n') : `  No ${t} found`}`; }).join('\n\n');
  const orgOf = (x, n) => S.subaccounts.find(s => s.cf && s.cf.org === n && s.cf.api === x.c.api);
  M['org-users'] = (sp, t, a, x) => {
    if (x.needLogin()) return undefined; const n = pos(a, [])[0]; if (!n) { x.err('Incorrect Usage: the required argument `ORG` was not provided\nFAILED'); return x.fin(false); } x.out(`Getting users in org ${n} as ${x.c.user}...\n`); const sa = orgOf(x, n); if (!sa) { x.err(`Organization '${n}' not found.\nFAILED`); return x.fin(false); }
    C.cfEnsure(sa); x.out(users(sa.cf.members, ['Org Manager', 'Org Billing Manager', 'Org Auditor'], a.includes('-a') || a.includes('--all-users')).replace(/ORG BILLING MANAGER/g, 'BILLING MANAGER')); return x.fin(); };
  M['space-users'] = (sp, t, a, x) => {
    if (x.needLogin()) return undefined; const [o, n] = pos(a, []); if (!o || !n) { x.err('Incorrect Usage: the required arguments `ORG` and `SPACE` were not provided\nFAILED'); return x.fin(false); } x.out(`Getting users in org ${o} / space ${n} as ${x.c.user}...\n`); const sa = orgOf(x, o); if (!sa) { x.err(`Organization '${o}' not found.\nFAILED`); return x.fin(false); }
    C.cfEnsure(sa); const s = sa.cf.spaces.find(y => y.name === n); if (!s) { x.err(`Space '${n}' not found.\nFAILED`); return x.fin(false); } x.out(users(s.members, ['Space Manager', 'Space Developer', 'Space Auditor', 'Space Supporter'])); return x.fin(); };

  /* ---------- the platform ---------- */
  const PACKS = [['staticfile_buildpack', 'v1.6.29'], ['java_buildpack', 'v4.77.0'], ['nodejs_buildpack', 'v1.8.38'], ['go_buildpack', 'v1.10.37'], ['python_buildpack', 'v1.8.38'], ['php_buildpack', 'v4.6.35'], ['binary_buildpack', 'v1.1.19'], ['sap_java_buildpack_jakarta', 'v2.41.0'], ['sap_java_buildpack', 'v1.119.0']];
  M.buildpacks = (sp, t, a, x) => { if (x.needLogin()) return undefined; x.out(`Getting buildpacks as ${x.c.user}...\n\n${T.table([['position', 'name', 'stack', 'enabled', 'locked', 'state', 'filename'], ...PACKS.map(([n, v], i) => [i + 1, n, 'cflinuxfs4', 'true', 'false', 'READY', `${n}-cached-cflinuxfs4-${v}.zip`])])}`); return x.fin(); };
  M.stacks = (sp, t, a, x) => { if (x.needLogin()) return undefined; x.out(`Getting stacks as ${x.c.user}...\n\n${T.table([['name', 'description'], ['cflinuxfs4', 'Cloud Foundry Linux-based filesystem (Ubuntu 22.04)']])}`); return x.fin(); };

  /* ---------- the MultiApps plugin ---------- */
  const mtas = c => BAS.store().mtas.filter(m => m.org === c.org && m.space === c.space);
  // the modules and services of a deployment; deployments of older states know only their ID, there the descriptor in the app tells them
  const parts = (m, space) => {
    if (m.apps) return { apps: m.apps, services: m.services || [] }; const st = BAS.store().cfApps; const names = s => [...(s || '').matchAll(/^ {2}- +name: *(\S+)/gm)].map(y => y[1]);
    const y = space.apps.map(ap => st[ap.id]).filter(Boolean).map(r => r.files[`${r.root}/mta.yaml`] || '').find(s => new RegExp(`^ID: *["']?${m.id.replace(/[.]/g, '\\.')}["']?\\s*$`, 'm').test(s)) || ''; const [mod, res] = y.split(/^resources:/m); return { apps: names((mod || '').split(/^modules:/m)[1]), services: names(res) };
  };
  M.mta = spaceCmd(({ a, c, sa, space, out, done, fail, need }) => {
    const id = pos(a, [])[0]; if (!id) return need('MTA_ID'); out(`Showing health and status for multi-target app ${id} in ${where(c)}...`); const m = mtas(c).find(y => y.id === id); if (!m) return fail(`Multi-target app ${id} not found`); const p = parts(m, space);
    const apps = p.apps.map(n => space.apps.find(y => y.name === n)).filter(Boolean).map(ap => [ap.name, ap.state === 'Started' ? 'started' : 'stopped', `${ap.state === 'Started' && !ap.crash ? ap.n ?? 1 : 0}/${ap.n ?? 1}`, size(ap.mem), size(ap.disk || 1024), BAS.cfKit.routesOf(space, ap)]);
    const svcs = p.services.map(n => sa.insts.find(y => y.name === n)).filter(Boolean).map(i => [i.name, BAS.offerOf(i.svc), i.plan, (i.bindings || []).map(b => b.app).join(', '), `${(i.last || {}).op || 'create'} succeeded`]);
    out(`OK\nVersion: ${m.version}\nNamespace:\n\nApps:\n${T.table([['name', 'requested state', 'instances', 'memory', 'disk', 'urls'], ...apps])}\n\nServices:\n${T.table([['name', 'service', 'plan', 'bound apps', 'last operation'], ...svcs])}`); return done(); });
  // operations are kept for dmol; without --last or --all only the ones that wait for a retry or an abort
  M['mta-ops'] = spaceCmd(({ sp, a, c, out, done }) => {
    const all = a.includes('--all'); const last = val(flag(a, '--last')); let l = Object.entries(sp.mtaLogs || {}).filter(([, o]) => o.org === c.org && o.space === c.space).reverse(); if (last) l = l.slice(0, +last); else if (!all) l = l.filter(([id]) => (sp.mtaOps || {})[id]);
    out(`Getting ${last ? `last ${last} ` : all ? 'all ' : 'active '}multi-target app operations in ${where(c)}...\nOK`); out(l.length ? T.table([['id', 'type', 'mta id', 'status', 'started at', 'started by'], ...l.map(([id, o]) => [id, o.type, o.mta, o.state, new Date(Date.parse(o.at) || Date.now()).toISOString().slice(0, 19) + 'Z', c.user])]) : `No ${all || last ? '' : 'active '}multi-target app operations found`); return done(); });
  M.dmol = M['download-mta-op-logs'] = spaceCmd(({ sp, t, a, c, out, done, fail, need }) => {
    const id = val(flag(a, '-i')); if (!id) return need('-i OPERATION_ID'); out(`Downloading logs of multi-target app operation with ID ${id} in ${where(c)}...`); const o = (sp.mtaLogs || {})[id]; if (!o) return fail(`Multi-target app operation with ID ${id} not found`);
    const dir = FS.resolve(t.cwd, val(flag(a, '-d')) || `mta-op-${id}`); FS.mkdir(sp, dir); sp.fs[`${dir}/OPERATION.log`] = `${o.log.map(s => String(s).split('\n').map(l => `${o.at} ${l}`).join('\n')).join('\n')}\n`; if (BAS.refreshTree) BAS.refreshTree(sp); emit('cf', { op: 'dmol', id });
    out(`OK\nSaving logs to ${dir}\n  OPERATION.log`); return done(); });
  M.undeploy = spaceCmd(({ sp, t, a, x, c, sa, space, out, fail, need }) => {
    const id = pos(a, ['-i', '-a'])[0]; if (!id) return need('MTA_ID');
    return sure(sp, t, a, x, `Really undeploy multi-target app ${id}?`, () => {
      out(`Undeploying multi-target app ${id} in ${where(c)}...`); const m = mtas(c).find(y => y.id === id); if (!m) return fail(`Multi-target app ${id} not found`);
      const op = guid(); const p = parts(m, space); const log = []; const svcs = a.includes('--delete-services'); const steps = [`Operation ID: ${op}`, `Undeploying in org "${c.org}" and space "${c.space}"`];
      p.apps.forEach(n => { const ap = space.apps.find(y => y.name === n); if (!ap) return; steps.push(
        () => { const l = space.routes.filter(r => r.apps.includes(n) && r.apps.length === 1); space.routes = space.routes.filter(r => !l.includes(r)); return l.length ? `Deleting routes for application "${n}"...\n${l.map(r => `  ${full(r)}`).join('\n')}` : ''; },
        `Stopping application "${n}"...`, () => { drop(sa, space, ap); return `Deleting application "${n}"...`; }); });
      if (p.services.length && !svcs) steps.push('Skipping deletion of services, because the command line option "--delete-services" is not specified.');
      if (svcs) p.services.forEach(n => steps.push(() => { const i = sa.insts.find(y => y.name === n); if (!i) return ''; if ((i.keys || []).length && !a.includes('--delete-service-keys')) return `Service "${n}" has service keys and stays. Use the option "--delete-service-keys" to delete them, too.`; if ((i.bindings || []).length) return `Service "${n}" is bound to other applications and stays.`; sa.insts = sa.insts.filter(y => y !== i); return `Deleting service "${n}"...`; }));
      steps.push(() => { const st = BAS.store(); st.mtas = st.mtas.filter(y => y !== m); return `Process finished.\nUse "cf dmol -i ${op}" to download the logs of the process.`; });
      t.busy = { name: 'cf undeploy' };
      return T.stream(sp, t, steps.map(s => () => { const r = typeof s === 'function' ? s() : s; if (r) log.push(r); return r; }), () => { sp.mtaLogs = Object.assign(Object.fromEntries(Object.entries(sp.mtaLogs || {}).slice(-3)), { [op]: { mta: id, type: 'UNDEPLOY', state: 'FINISHED', at: now(), org: c.org, space: c.space, log } }); save(); emit('cf', { op: 'undeploy', mta: id, services: svcs }); x.fin(); }, 200);
    }, `Multi-target app ${id} has not been undeployed.`); });
  const PLUGIN = [['deploy', 'Deploy a multi-target app from an archive (.mtar)'], ['dmol', 'Download the log of an operation'], ['mta', 'Show the apps and services of a multi-target app'], ['mta-ops', 'List the operations of multi-target apps'], ['mtas', 'List all multi-target apps'], ['undeploy', 'Undeploy a multi-target app']];
  M.plugins = (sp, t, a, x) => { x.out(`Listing installed plugins...\n\n${T.table([['plugin', 'version', 'command name', 'command help'], ...PLUGIN.map(([n, d]) => ['multiapps', '3.5.0', n, d])])}\n\nUse 'cf repo-plugins' to list plugins in registered repos available to install.`); return x.fin(); };

  /* ---------- help: name (aliases), usage, what it does, options ---------- */
  const HELP = [
    ['GETTING STARTED', [
      ['help', 'h', 'cf help [COMMAND]', 'Show the commands, or how to use one of them'], ['version', '', 'cf version', 'Show the version of the CLI'],
      ['login', 'l', 'cf login [-a API_URL] [-u USERNAME] [-p PASSWORD] [-o ORG] [-s SPACE] [--sso | --sso-passcode PASSCODE]', 'Log in and target an org and a space', [['-a', 'API endpoint, for example https://api.cf.eu10.hana.ondemand.com'], ['-o, -s', 'Org and space to target'], ['--sso', 'Ask for a one-time passcode from the login page'], ['--sso-passcode', 'The one-time passcode']]],
      ['logout', 'lo', 'cf logout', 'Log out'], ['target', 't', 'cf target [-o ORG] [-s SPACE]', 'Show or set the org and the space that commands work in'], ['api', '', 'cf api [URL]', 'Show or set the API endpoint']]],
    ['APPS', [
      ['apps', 'a', 'cf apps', 'List the apps of the space with their routes'], ['app', '', 'cf app APP_NAME [--guid]', 'Show the state of an app and of its instances'],
      ['push', 'p', 'cf push APP_NAME [-p PATH] [-m MEMORY] [-c COMMAND] [-n HOST | --random-route]', 'Upload an app, or a new version of it, and start it', [['-p', 'Folder of the app (default: the current one)'], ['-m', 'Memory for one instance, for example 256M or 1G'], ['-c', 'Start command'], ['-n, --hostname', 'Host name of the route'], ['--random-route', 'Make a route with random words']]],
      ['scale', '', 'cf scale APP_NAME [-i INSTANCES] [-m MEMORY] [-k DISK] [--process PROCESS] [-f]', 'Show or change the number of instances, the memory and the disk space', [['-i, --instances', 'Number of instances; the app keeps running'], ['-m', 'Memory for one instance; the app restarts'], ['-k', 'Disk space for one instance; the app restarts'], ['-f, --force', 'Restart without a question']]],
      ['delete', 'd', 'cf delete APP_NAME [-r] [-f]', 'Delete an app', [['-r', 'Delete its routes, too'], ['-f', 'Delete without a question']]], ['rename', '', 'cf rename APP_NAME NEW_APP_NAME', 'Give an app another name'],
      ['start', 'st', 'cf start APP_NAME', 'Start an app'], ['stop', 'sp', 'cf stop APP_NAME', 'Stop an app'], ['restart', 'rs', 'cf restart APP_NAME', 'Stop an app and start it again'], ['restage', 'rg', 'cf restage APP_NAME', 'Build the app again from its files, with the services that are bound now'],
      ['events', '', 'cf events APP_NAME', 'Show what happened to an app: who changed what, and crashes'], ['logs', '', 'cf logs APP_NAME --recent', 'Show the recent log of an app'], ['env', 'e', 'cf env APP_NAME', 'Show the environment variables of an app, with the credentials of bound services'],
      ['set-env', 'se', 'cf set-env APP_NAME ENV_VAR_NAME ENV_VAR_VALUE', 'Set an environment variable; it counts after a restart'], ['unset-env', 'ue', 'cf unset-env APP_NAME ENV_VAR_NAME', 'Remove an environment variable']]],
    ['SERVICES', [
      ['marketplace', 'm', 'cf marketplace [-e SERVICE_OFFERING]', 'List the services and plans that you can use'], ['services', 's', 'cf services', 'List the service instances of the space'], ['service', '', 'cf service SERVICE_INSTANCE [--guid | --params]', 'Show a service instance: plan, last operation, bound apps', [['--guid', 'Show only its GUID'], ['--params', 'Show only its parameters']]],
      ['create-service', 'cs', 'cf create-service SERVICE_OFFERING PLAN SERVICE_INSTANCE [-c JSON] [-t TAGS]', 'Create a service instance', [['-c', 'Parameters as JSON, or a file with JSON'], ['-t', 'Tags for VCAP_SERVICES, separated by commas']]], ['update-service', '', 'cf update-service SERVICE_INSTANCE [-p PLAN] [-c JSON] [-t TAGS]', 'Change a service instance'], ['delete-service', 'ds', 'cf delete-service SERVICE_INSTANCE [-f]', 'Delete a service instance'], ['rename-service', '', 'cf rename-service SERVICE_INSTANCE NEW_SERVICE_INSTANCE', 'Give a service instance another name'],
      ['create-service-key', 'csk', 'cf create-service-key SERVICE_INSTANCE SERVICE_KEY', 'Create a service key: credentials for something outside Cloud Foundry'], ['service-keys', 'sk', 'cf service-keys SERVICE_INSTANCE', 'List the keys of a service instance'], ['service-key', '', 'cf service-key SERVICE_INSTANCE SERVICE_KEY', 'Show the content of a service key'], ['delete-service-key', 'dsk', 'cf delete-service-key SERVICE_INSTANCE SERVICE_KEY [-f]', 'Delete a service key'],
      ['bind-service', 'bs', 'cf bind-service APP_NAME SERVICE_INSTANCE [--binding-name NAME]', 'Bind a service instance to an app; it counts after a restage'], ['unbind-service', 'us', 'cf unbind-service APP_NAME SERVICE_INSTANCE', 'Remove the binding']]],
    ['ORGS AND SPACES', [
      ['orgs', 'o', 'cf orgs', 'List the orgs that you can target'], ['org', '', 'cf org ORG [--guid]', 'Show an org'], ['spaces', '', 'cf spaces', 'List the spaces of the org'], ['space', '', 'cf space SPACE [--guid]', 'Show a space'], ['create-space', '', 'cf create-space SPACE [-o ORG]', 'Create a space'], ['delete-space', '', 'cf delete-space SPACE [-o ORG] [-f]', 'Delete a space with its apps and services'],
      ['org-users', '', 'cf org-users ORG [-a]', 'List the members of an org by role', [['-a, --all-users', 'List everybody, without roles']]], ['space-users', '', 'cf space-users ORG SPACE', 'List the members of a space by role']]],
    ['ROUTES AND DOMAINS', [
      ['routes', 'r', 'cf routes [--org-level]', 'List the routes of the space', [['--org-level', 'Of all spaces of the org']]], ['domains', '', 'cf domains', 'List the domains that routes can use'],
      ['create-route', '', 'cf create-route DOMAIN --hostname HOSTNAME [--path PATH]', 'Reserve an address for later', [['-n, --hostname', 'Host name'], ['--path', 'Path behind the host']]], ['check-route', '', 'cf check-route DOMAIN --hostname HOSTNAME [--path PATH]', 'Tell whether a route exists'],
      ['map-route', '', 'cf map-route APP_NAME DOMAIN --hostname HOSTNAME [--path PATH]', 'Give an app one more address. Several apps can share a route, requests take turns', [['-n, --hostname', 'Host name'], ['--path', 'Path behind the host']]], ['unmap-route', '', 'cf unmap-route APP_NAME DOMAIN --hostname HOSTNAME [--path PATH]', 'Take an address away from an app; the route stays'],
      ['delete-route', '', 'cf delete-route DOMAIN --hostname HOSTNAME [--path PATH] [-f]', 'Delete a route'], ['delete-orphaned-routes', '', 'cf delete-orphaned-routes [-f]', 'Delete all routes that no app uses']]],
    ['PLATFORM', [['buildpacks', '', 'cf buildpacks', 'List the buildpacks'], ['stacks', '', 'cf stacks', 'List the stacks (the operating systems for apps)'], ['plugins', '', 'cf plugins', 'List the installed plugins and their commands']]],
    ['MULTIAPPS PLUGIN', [
      ['deploy', '', 'cf deploy MTA_ARCHIVE | cf deploy -i OPERATION_ID -a abort|retry', 'Deploy a multi-target app from an archive (.mtar)'], ['undeploy', '', 'cf undeploy MTA_ID [--delete-services] [--delete-service-keys] [-f]', 'Delete the apps and routes of a multi-target app', [['--delete-services', 'Delete the services of its resources, too'], ['--delete-service-keys', 'Even if they have service keys'], ['-f', 'Without a question']]],
      ['mtas', '', 'cf mtas', 'List the multi-target apps of the space'], ['mta', '', 'cf mta MTA_ID', 'Show the apps and services of a multi-target app'], ['mta-ops', '', 'cf mta-ops [--last NUM | --all]', 'List the operations: the ones that failed, the last ones or all'], ['dmol', 'download-mta-op-logs', 'cf dmol -i OPERATION_ID [-d DIRECTORY]', 'Download the log of an operation into a folder']]],
  ];
  const ALL = HELP.flatMap(g => g[1]); const byName = n => ALL.find(h => h[0] === n || h[1] === n); const indent = s => s.split('\n').map(l => `   ${l}`).join('\n');
  // an alias as the full name of its command
  BAS.cfAlias = n => { const h = byName(n); return h && !M[n] ? h[0] : n; };
  BAS.cfUsage = n => { const h = byName(n); return h ? `NAME:\n   ${h[0]} - ${h[3]}\n\nUSAGE:\n   ${h[2]}${h[1] ? `\n\nALIAS:\n   ${h[1]}` : ''}${h[4] ? `\n\nOPTIONS:\n${indent(T.table(h[4]))}` : ''}` : ''; };
  BAS.cfHelp = n => {
    if (n && !n.startsWith('-')) return BAS.cfUsage(n) || `'${n}' is not a registered command. See 'cf help -a'`;
    if (n === '-a') return `NAME:\n   cf - the command line of Cloud Foundry\n\nUSAGE:\n   cf COMMAND [arguments] [options]\n\n${HELP.map(([g, l]) => `${g}:\n${indent(T.table(l.map(h => [h[0] + (h[1] ? `, ${h[1]}` : ''), h[3]])))}`).join('\n\n')}`;
    return `cf version 8.14.1, Cloud Foundry command line tool\nUsage: cf COMMAND [arguments] [options]\n\n${HELP.map(([g, l]) => `${g[0]}${g.slice(1).toLowerCase()}:\n${indent(wrap(l.map(h => h[0] + (h[1] && h[1].length < 4 ? `,${h[1]}` : ''))))}`).join('\n\n')}\n\nUse 'cf help -a' to see what each command does, and 'cf COMMAND --help' for one of them.`;
  };
  const wrap = l => l.reduce((r, w) => { const e = r[r.length - 1]; if ((e + '   ' + w).length > 96) r.push(w); else r[r.length - 1] = e ? `${e}   ${w}` : w; return r; }, ['']).join('\n');
})();
