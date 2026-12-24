/* More cf CLI v8 commands in the Business Application Studio terminal, for the MyNotes "SAP BTP" lab 8 (routes, scale, events and
   others are in cf-routes.js): create-space, delete-space, push (Node.js apps with a start script; manifest-free flags -m, -p, -c, --random-route),
   create-service, delete-service, bind-service, unbind-service, app, start, stop, restart, restage, set-env, unset-env,
   delete. A pushed Node.js app runs its start file (http.createServer) with PORT, VCAP_APPLICATION and VCAP_SERVICES, so
   its route answers in previews and curl; an app that ends at its start has crashed. VCAP_SERVICES changes only after
   cf restage, as on Cloud Foundry. Output wording from the cf CLI v8 reference. */
'use strict';
(function () {
  if (typeof BAS === 'undefined') return;
  const C = () => window.Cockpit || {}; const FS = BAS.fs;
  const emit = (k, o) => { if (window.PR) PR.emit(k, o); };
  // the event that the cockpit and cf events show
  const ev = (space, type, target, ap, d, ttype) => { if (C().cfEv) C().cfEv(space, type, target, ttype || 'app', ap, d); };
  // the yes/no question of a command; -f answers it before it is asked
  const sure = (sp, t, a, x, q, yes, no) => { if (a.includes('-f') || a.includes('--force')) return yes(); t.ask = { prompt: `${q} [yN]: `, fn: v => { if (/^y(es)?$/i.test(v.trim())) return yes(); x.out(no || 'Delete cancelled'); return x.fin(); } }; if (BAS.refreshTerm) BAS.refreshTerm(sp, t, true); };
  const flag = (a, ...n) => { const i = a.findIndex(x => n.includes(x)); return i < 0 ? undefined : (a[i + 1] === undefined || a[i + 1].startsWith('-') ? true : a[i + 1]); };
  const pos = (a, withVal) => { const out = []; for (let i = 1; i < a.length; i++) { if (a[i].startsWith('-')) { if (withVal.includes(a[i])) i++; continue; } out.push(a[i]); } return out; };
  const ADJ = ['brave', 'calm', 'shiny', 'quick', 'silly', 'happy', 'lucky', 'proud', 'wise', 'fierce'];
  const NOUN = ['otter', 'panda', 'lynx', 'heron', 'koala', 'bison', 'wombat', 'gecko', 'puffin', 'okapi'];
  const pick = l => l[Math.floor(Math.random() * l.length)];
  const memMb = s => { const m = /^(\d+)\s*(M|MB|G|GB)?$/i.exec(String(s || '')); if (!m) return null; return /^G/i.test(m[2] || '') ? +m[1] * 1024 : +m[1]; };
  const vcapOf = (sa, app) => { const v = {}; sa.insts.filter(i => (i.bindings || []).some(b => b.app === app)).forEach(i => { const cred = C().keyJson ? C().keyJson(i.svc, sa, i) : {}; (v[i.svc] = v[i.svc] || []).push({ label: i.svc, name: i.name, plan: i.plan, tags: (i.svc === 'xsuaa' ? ['xsuaa'] : []).concat(i.tags || []), instance_guid: i.id, binding_guid: guid(), credentials: cred }); }); return v; };
  const recOf = ap => BAS.store().cfApps[ap.id];
  const stage = (name, extra) => [`Staging app and tracing logs...`, `   Downloading nodejs_buildpack...`, `   Cell ${uid().slice(0, 8)} creating container for instance ${guid()}`, `   -----> Nodejs Buildpack version 1.8.38`, `   -----> Installing binaries`, `          engines.node (package.json): ${extra.engine || 'unspecified'}`, `          Resolving node version ${extra.engine || '20.x'}...`, `          Installing node 20.19.5 (linux, x64)`, `   -----> Installing dependencies`, `          Installing node modules (package.json)`, `   -----> Build succeeded!`, `   Exit status 0`, `   Uploading droplet, build artifacts cache...`, `   Uploaded droplet (${(18 + Math.random() * 4).toFixed(1)}M)`, ``, `Waiting for app ${name} to start...`, ``];
  const routesOf = (space, ap) => (space.routes || []).filter(r => r.apps.includes(ap.name)).map(r => `${r.host}.${r.domain}${r.path || ''}`).join(', ');
  const size = mb => (mb >= 1024 && mb % 1024 === 0 ? `${mb / 1024}G` : `${mb}M`);
  // the table that cf app shows and that push, start, restart and restage end with
  const appTable = (space, ap) => {
    const on = ap.state === 'Started'; const n = ap.n ?? 1; const since = new Date(Date.parse(ap.started) || Date.now()).toISOString().slice(0, 19) + 'Z';
    const rows = Array.from({ length: n }, (_, i) => (ap.crash ? [`#${i}`, 'crashed', since, '0.0%', '0B of 0B', '0B of 0B', '0B/s of 0B/s', ''] : [`#${i}`, 'running', since, '0.0%', `${(12 + Math.random() * 8).toFixed(1)}M of ${ap.mem}M`, `${(60 + Math.random() * 20).toFixed(1)}M of ${size(ap.disk || 1024)}`, '0B/s of 16K/s', '']));
    return `name:              ${ap.name}\nrequested state:   ${on ? 'started' : 'stopped'}\nroutes:            ${routesOf(space, ap)}\nlast uploaded:     ${new Date((recOf(ap) || {}).deployed || ap.created || Date.now()).toUTCString()}\nstack:             cflinuxfs4\nbuildpacks:\n\tname               version   detect output   buildpack name\n\tnodejs_buildpack   1.8.38    nodejs          nodejs\n\ntype:            web\nsidecars:\ninstances:       ${on && !ap.crash ? n : 0}/${n}\nmemory usage:    ${ap.mem}M\nstart command:   ${ap.cmd || 'npm start'}\n${on && n ? BAS.term.table([['', 'state', 'since', 'cpu', 'memory', 'disk', 'logging', 'details'], ...rows]) : 'There are no running instances of this process.'}`;
  };
  // starts an app and ends the command: with the table, or with FAILED when the app crashed
  const boot = async (sp, t, space, ap, fin, head) => {
    t.busy = t.busy || { name: 'cf' }; ev(space, 'audit.app.start', ap.name, ap); await BAS.cfBoot(ap); t.busy = null; if (ap.crash) ev(space, 'app.crash', ap.name, ap, 'index: 0, reason: CRASHED, exit_description: APP/PROC/WEB: Exited with status 1'); save();
    if (ap.crash) { BAS.term.print(sp, t, `Start unsuccessful\n\nTIP: use 'cf logs ${ap.name} --recent' for more information\nFAILED`, 'err'); return fin(false); }
    BAS.term.print(sp, t, (head || '') + appTable(space, ap)); return fin();
  };
  // the memory that the org, or the quota of the space, still has for an app
  const noRoom = (sa, space, ap, mem) => { const used = space.apps.filter(y => y.state === 'Started' && y !== ap).reduce((n, y) => n + y.mem * (y.n || 1), 0); const L = C().cfLimits(sa, space); return used + mem > L.mem ? `memory quota exceeded. The ${L.by} has ${L.mem} MB and ${used} MB are in use.` : ''; };

  const M = BAS.cfMore = BAS.cfMore || {};
  // the name of a service in cf marketplace; one catalogue entry can have another name for its application
  BAS.offerOf = tech => (CATALOG.find(x => x.tech === tech) || {}).offering || tech;
  BAS.techOf = offer => (CATALOG.find(x => x.offering === offer) || {}).tech || offer;
  M['create-space'] = (sp, t, a, x) => { if (x.needLogin()) return; const { sa } = BAS.cfTarget(sp); const sa2 = sa || (S.subaccounts.find(s => s.cf && s.cf.org === x.c.org)); const n = pos(a, ['-o', '-q'])[0];
    if (!sa2) { x.err('No org targeted, use \'cf target -o ORG\' to target an org.\nFAILED'); return x.fin(false); } if (!n) { x.err('Incorrect Usage: the required argument `SPACE` was not provided\nFAILED'); return x.fin(false); }
    C().cfEnsure && C().cfEnsure(sa2); x.out(`Creating space ${n} in org ${x.c.org} as ${x.c.user}...`);
    if (sa2.cf.spaces.some(s => s.name === n)) { x.out(`Space ${n} already exists\nOK`); return x.fin(); }
    sa2.cf.spaces.push({ id: guid(), name: n, apps: [], members: [{ email: S.me.email, origin: 'sap.ids', roles: ['Space Manager', 'Space Developer'] }], quota: null, routes: [], events: [], created: new Date().toISOString() }); save(); emit('cf', { op: 'create-space', space: n, sa: sa2.name });
    x.out(`OK\n\nAssigning role SpaceManager to user ${x.c.user} in org ${x.c.org} / space ${n} as ${x.c.user}...\nOK\n\nAssigning role SpaceDeveloper to user ${x.c.user} in org ${x.c.org} / space ${n} as ${x.c.user}...\nOK\n\nTIP: Use 'cf target -o "${x.c.org}" -s "${n}"' to target new space`); return x.fin(); };
  // cf space dev --guid is the way to the GUID that other services ask for (for example the allowed spaces of CI/CD)
  M.space = (sp, t, a, x) => { if (x.needLogin()) return; const sa = S.subaccounts.find(s => s.cf && s.cf.org === x.c.org); const n = pos(a, [])[0];
    if (!sa) { x.err('No org targeted, use \'cf target -o ORG\' to target an org.\nFAILED'); return x.fin(false); } if (!n) { x.err('Incorrect Usage: the required argument `SPACE` was not provided\nFAILED'); return x.fin(false); }
    C().cfEnsure(sa); const s = sa.cf.spaces.find(y => y.name === n); const guidOnly = a.includes('--guid'); if (!guidOnly) x.out(`Getting info for space ${n} in org ${x.c.org} as ${x.c.user}...\n`); if (!s) { x.err(`Space '${n}' not found.\nFAILED`); return x.fin(false); }
    emit('cf', { op: 'space', name: n, guid: guidOnly }); x.out(guidOnly ? s.id : `name:                      ${s.name}\norg:                       ${x.c.org}\napps:                      ${s.apps.map(y => y.name).join(', ')}\nservices:                  ${sa.insts.filter(i => !i.space || i.space === n).map(i => i.name).join(', ')}\nisolation segment:         \nquota:                     ${s.quota || ''}\nrunning security groups:   dns, public_networks\nstaging security groups:   dns, public_networks`); return x.fin(); };
  M.org = (sp, t, a, x) => { if (x.needLogin()) return; const n = pos(a, [])[0]; if (!n) { x.err('Incorrect Usage: the required argument `ORG` was not provided\nFAILED'); return x.fin(false); } const sa = S.subaccounts.find(s => s.cf && s.cf.org === n && s.cf.api === x.c.api); const guidOnly = a.includes('--guid');
    if (!guidOnly) x.out(`Getting info for org ${n} as ${x.c.user}...\n`); if (!sa) { x.err(`Organization '${n}' not found.\nFAILED`); return x.fin(false); } x.out(guidOnly ? sa.cf.orgId : `name:                 ${n}\ndomains:              cfapps.${sa.region}.hana.ondemand.com\nquota:                ${n}\nspaces:               ${sa.cf.spaces.map(s => s.name).join(', ')}\nisolation segments:   `); return x.fin(); };
  M['delete-space'] = (sp, t, a, x) => { if (x.needLogin()) return; const sa = S.subaccounts.find(s => s.cf && s.cf.org === x.c.org); const n = pos(a, ['-o'])[0]; const s = sa && sa.cf.spaces.find(y => y.name === n);
    if (!n) { x.err('Incorrect Usage: the required argument `SPACE` was not provided\nFAILED'); return x.fin(false); }
    return sure(sp, t, a, x, `Really delete the space ${n}?`, () => {
    x.out(`Deleting space ${n} in org ${x.c.org} as ${x.c.user}...`); if (!s) { x.out(`Space '${n}' does not exist.\nOK`); return x.fin(); }
    s.apps.forEach(ap => { delete BAS.store().cfApps[ap.id]; delete BAS.RT['cf:' + ap.id]; }); sa.insts = sa.insts.filter(i => i.space !== n || i.env !== 'Cloud Foundry'); sa.cf.spaces = sa.cf.spaces.filter(y => y !== s);
    if (x.c.space === n) x.c.space = null; save(); emit('cf', { op: 'delete-space', space: n }); x.out(`OK\n${x.c.space ? '' : '\nTIP: No space targeted.'}`); return x.fin(); }, `Space '${n}' has not been deleted.`); };

  M.push = (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa, space } = BAS.cfTarget(sp); C().cfEnsure && C().cfEnsure(sa);
    const name = pos(a, ['-m', '-p', '-c', '-k', '-i', '-b', '-f', '--hostname', '-n', '-s', '--var'])[0]; const root = FS.resolve(t.cwd, flag(a, '-p') && flag(a, '-p') !== true ? flag(a, '-p') : '.');
    const mf = sp.fs[root + '/manifest.yml']; const mfName = mf && (/name:\s*([\w.-]+)/.exec(mf) || [])[1]; const appName = name || mfName;
    if (!appName) { x.err('Incorrect Usage: the push command requires an app name. The app name can be supplied as an argument or with a manifest.yml file.\nFAILED'); return x.fin(false); }
    const pkgT = sp.fs[root + '/package.json']; let pkg = null; try { pkg = pkgT ? JSON.parse(pkgT) : null; } catch (e) { pkg = null; }
    const mem = memMb(flag(a, '-m') || (mf && (/memory:\s*(\S+)/.exec(mf) || [])[1]) || '1G'); if (!mem) { x.err(`Incorrect Usage: invalid memory value '${flag(a, '-m')}'. Use a number with M or G, for example 128M.\nFAILED`); return x.fin(false); }
    const files = {}; Object.keys(sp.fs).filter(f => f.startsWith(root + '/') && !f.includes('/node_modules/')).forEach(f => { files[f] = sp.fs[f]; });
    x.out(`Pushing app ${appName} to org ${c.org} / space ${c.space} as ${c.user}...\nPackaging files to upload...\nUploading files...\n ${(Object.values(files).join('').length / 1024).toFixed(2)} KiB / ${(Object.values(files).join('').length / 1024).toFixed(2)} KiB [=========================================] 100.00% 1s\n\nWaiting for API to complete processing files...\n`);
    if (!pkg) { x.err(`Staging app and tracing logs...\n   Downloading staticfile_buildpack, java_buildpack, nodejs_buildpack, go_buildpack, python_buildpack...\n   None of the buildpacks detected a compatible application\n   Exit status 222\nStaging failed: Exit status 222\nError staging application: An app was not successfully detected by any available buildpack\nTIP: Use 'cf buildpacks' to see a list of supported buildpacks.\nFAILED`); return x.fin(false); }
    const startCmd = flag(a, '-c') && flag(a, '-c') !== true ? flag(a, '-c') : ((pkg.scripts || {}).start ? 'npm start' : 'node ' + (pkg.main || 'server.js'));
    const mainFile = (/node\s+(\S+)/.exec(startCmd === 'npm start' ? (pkg.scripts || {}).start : startCmd) || [])[1];
    if (!mainFile || !files[FS.resolve(root, mainFile)]) { x.err(`${stage(appName, {}).slice(0, 12).join('\n')}\n\nInstances starting...\n   [APP/PROC/WEB/0] ERR npm error Missing script: "start"\nError restarting application: Start unsuccessful\n\nTIP: use 'cf logs ${appName} --recent' for more information\nFAILED`); return x.fin(false); }
    let ap = space.apps.find(y => y.name === appName); const isNew = !ap;
    const room = noRoom(sa, space, ap, mem); if (room) { x.err(`For application '${appName}': ${room} Push with less memory (-m 128M) or add Cloud Foundry Runtime (MEMORY) in the cockpit.\nFAILED`); return x.fin(false); }
    if (!ap) { ap = { id: guid(), name: appName, state: 'Stopped', mem, disk: 1024, n: 1, buildpack: 'nodejs_buildpack', created: new Date().toISOString(), env: {}, logs: [], events: [] }; space.apps.push(ap); }
    ev(space, isNew ? 'audit.app.create' : 'audit.app.update', appName, ap, `instances: ${ap.n ?? 1}, memory: ${mem}, state: ${isNew ? 'STOPPED' : 'STARTED'}`); ap.mem = mem; ap.cmd = startCmd;
    space.routes = space.routes || []; let route = space.routes.find(r => r.apps.includes(appName)); const dom = `cfapps.${sa.region}.hana.ondemand.com`;
    if (!route) { const host = a.includes('--random-route') ? `${appName}-${pick(ADJ)}-${pick(NOUN)}-${uid().slice(0, 2)}`.toLowerCase() : (flag(a, '-n', '--hostname') && flag(a, '-n', '--hostname') !== true ? flag(a, '-n', '--hostname') : appName).toLowerCase();
      const there = C().cfRouteAt(host, dom); if (there && there.sp !== space) { x.err(`Route ${host}.${dom} has already been taken. Use --random-route or another host name.\nFAILED`); return x.fin(false); }
      const routes = space.routes.length + 1; if (!there && routes > 10 && /trial/i.test(sa.name)) { x.err('You have exceeded the total routes for your organization\'s quota.\nFAILED'); return x.fin(false); }
      if (there) { route = there.r; route.apps.push(appName); } else { route = { id: guid(), host, domain: dom, path: '', apps: [appName] }; space.routes.push(route); x.out(`Creating route ${host}.${dom}...`); ev(space, 'audit.route.create', `${host}.${dom}`, null, '', 'route'); }
      ev(space, 'audit.app.map-route', appName, ap, `${host}.${dom}`); }
    const rec = { id: ap.id, kind: 'node', name: appName, sa: sa.id, org: c.org, space: c.space, host: route.host, url: `https://${route.host}.${dom}`, root, files, main: mainFile, vcap: vcapOf(sa, appName), auth: false, deployed: new Date().toISOString() };
    BAS.store().cfApps[ap.id] = rec; ap.state = 'Started'; const lines = stage(appName, { engine: (pkg.engines || {}).node }).concat(['Instances starting...', '']);
    ap.started = new Date().toISOString(); ap.logs.push({ t: new Date().toISOString(), type: 'STDOUT', src: '[APP/PROC/WEB/0]', msg: `> ${pkg.name}@${pkg.version} start` });
    t.busy = { name: 'cf push' }; emit('cf', { op: 'push', app: appName, space: c.space, sa: sa.name, mem, random: a.includes('--random-route'), isNew });
    streamOut(sp, t, lines, () => boot(sp, t, space, ap, x.fin));
  };
  // app, start, stop, restart: an app that is started again reads its files and variables again
  const appCmd = fn => (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa, space } = BAS.cfTarget(sp); const name = pos(a, [])[0]; const ap = space.apps.find(y => y.name === name); if (!ap) { x.err(`App '${name}' not found.\nFAILED`); return x.fin(false); } return fn({ sp, t, a, x, c, sa, space, ap, at: `in org ${c.org} / space ${c.space} as ${c.user}...` }); };
  M.app = appCmd(({ a, x, space, ap, at }) => { x.out(a.includes('--guid') ? ap.id : `Showing health and status for app ${ap.name} ${at}\n\n${appTable(space, ap)}`); return x.fin(); });
  M.stop = M.sp = appCmd(({ x, space, ap, at }) => {
    x.out(`Stopping app ${ap.name} ${at}\n`); if (ap.state !== 'Started') { x.out(`App ${ap.name} is already stopped.\nOK`); return x.fin(); }
    ap.state = 'Stopped'; delete ap.crash; delete BAS.RT['cf:' + ap.id]; ev(space, 'audit.app.stop', ap.name, ap); save(); emit('cf', { op: 'stop', app: ap.name }); x.out('OK'); return x.fin(); });
  const again = op => appCmd(({ sp, t, x, sa, space, ap, at }) => {
    x.out(`${op === 'start' ? 'Starting' : 'Restarting'} app ${ap.name} ${at}\n`); if (op === 'start' && ap.state === 'Started' && !ap.crash) { x.out(`App '${ap.name}' is already started.\nOK`); return x.fin(); }
    const room = noRoom(sa, space, ap, ap.mem * (ap.n || 1)); if (room) { x.err(`For application '${ap.name}': ${room}\nFAILED`); return x.fin(false); }
    t.busy = { name: `cf ${op}` }; ap.state = 'Started'; ap.started = new Date().toISOString(); emit('cf', { op, app: ap.name });
    streamOut(sp, t, (op === 'restart' ? ['Stopping app...', ''] : []).concat(['Waiting for app to start...', '', 'Instances starting...', '']), () => boot(sp, t, space, ap, x.fin)); });
  M.start = M.st = again('start'); M.restart = M.rs = again('restart');
  // variables of the app itself; the running process does not see a change
  M['set-env'] = M.se = appCmd(({ a, x, space, ap, at }) => {
    const [, k, v] = a.slice(1); if (!k || v === undefined) { x.err('Incorrect Usage: the required arguments `ENV_VAR_NAME` and `ENV_VAR_VALUE` were not provided\nFAILED'); return x.fin(false); }
    ap.env = ap.env || {}; ap.env[k] = v; ev(space, 'audit.app.update', ap.name, ap, 'environment_json: [PRIVATE DATA HIDDEN]'); save(); emit('cf', { op: 'set-env', app: ap.name, name: k }); x.out(`Setting env variable ${k} for app ${ap.name} ${at}\nOK\n\nTIP: Use 'cf restage ${ap.name}' to ensure your env variable changes take effect`); return x.fin(); });
  M['unset-env'] = M.ue = appCmd(({ a, x, space, ap, at }) => { const k = a[2]; x.out(`Removing env variable ${k} from app ${ap.name} ${at}\n${(ap.env || {})[k] === undefined ? `Env variable ${k} was not set.\n` : ''}OK\n\nTIP: Use 'cf restage ${ap.name}' to ensure your env variable changes take effect`); delete (ap.env || {})[k]; ev(space, 'audit.app.update', ap.name, ap, 'environment_json: [PRIVATE DATA HIDDEN]'); save(); return x.fin(); });
  const streamOut = (sp, t, lines, fin) => { let i = 0; const step = () => { if (i >= lines.length) { t.busy = null; save(); return fin(); } BAS.term.print(sp, t, lines[i++]); setTimeout(step, 60); }; step(); };

  M['create-service'] = M.cs = (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa } = BAS.cfTarget(sp); const [offer, plan, name] = pos(a, ['-c', '-b', '-t']); const svc = BAS.techOf(offer);
    if (!svc || !plan || !name) { x.err('Incorrect Usage: the required arguments `SERVICE_OFFERING`, `SERVICE_PLAN` and `SERVICE_INSTANCE` were not provided\nFAILED'); return x.fin(false); }
    x.out(`Creating service instance ${name} in org ${c.org} / space ${c.space} as ${c.user}...`);
    if (sa.insts.some(i => i.name === name)) { x.out(`Service instance ${name} already exists\nOK`); return x.fin(); }
    if (!sa.ents.some(e => e.svc === svc)) { x.err(`Service offering '${offer}' not found.\nFAILED`); return x.fin(false); }
    if (!sa.ents.some(e => e.svc === svc && e.plan === plan)) { x.err(`The plan ${plan} could not be found for service offering ${offer}.\nFAILED`); return x.fin(false); }
    let params = null; const cp = flag(a, '-c'); if (cp && cp !== true) { try { params = JSON.parse(cp.startsWith('{') ? cp : (sp.fs[FS.resolve(t.cwd, cp)] || '')); } catch (e) { x.err(`Invalid configuration provided for -c flag. Please provide a valid JSON object or path to a file containing a valid JSON object.\nFAILED`); return x.fin(false); } }
    const inst = { id: guid(), name, svc, plan, env: 'Cloud Foundry', space: c.space, status: 'Created', created: new Date().toISOString(), keys: [], bindings: [], params }; const tg = flag(a, '-t'); if (tg && tg !== true) inst.tags = tg.split(',').map(y => y.trim()).filter(Boolean);
    if (svc === 'xsuaa' && params) { try { XSUAA.apply(sa, inst, params, { org: c.org, space: c.space }); } catch (e) { x.err(`Service broker error: Service broker xsuaa failed with: org.springframework.cloud.servicebroker.exception.ServiceBrokerException: ${e.message}\nFAILED`); return x.fin(false); } }
    if (svc === 'cicd-app') { const e = CICD.instError(sa, c.space); if (e) { x.err(`Service broker error: ${e}\nFAILED`); return x.fin(false); } }
    sa.insts.push(inst); save(); emit('cf', { op: 'create-service', svc, plan, name, space: c.space });
    x.out(`\nService instance ${name} created.\nOK`); return x.fin(); };
  // new scopes, role templates and role collections of an xsuaa instance: cf update-service <instance> -c xs-security.json
  M['update-service'] = (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa } = BAS.cfTarget(sp); const name = pos(a, ['-c', '-p', '-t'])[0]; const i = sa.insts.find(y => y.name === name); const plan = flag(a, '-p');
    if (!name) { x.err('Incorrect Usage: the required argument `SERVICE_INSTANCE` was not provided\nFAILED'); return x.fin(false); }
    x.out(`Updating service instance ${name} in org ${c.org} / space ${c.space} as ${c.user}...`); if (!i) { x.err(`Service instance '${name}' not found\nFAILED`); return x.fin(false); }
    let params = null; const cp = flag(a, '-c'); if (cp && cp !== true) { try { params = JSON.parse(cp.startsWith('{') ? cp : (sp.fs[FS.resolve(t.cwd, cp)] || '')); } catch (e) { x.err(`Invalid configuration provided for -c flag. Please provide a valid JSON object or path to a file containing a valid JSON object.\nFAILED`); return x.fin(false); } }
    if (plan && plan !== true && plan !== i.plan) { if (!sa.ents.some(e => e.svc === i.svc && e.plan === plan)) { x.err(`The plan ${plan} could not be found for service offering ${i.svc}.\nFAILED`); return x.fin(false); } i.plan = plan; }
    if (params) { if (i.svc === 'xsuaa') { try { XSUAA.apply(sa, i, params, { org: c.org, space: c.space }); } catch (e) { x.err(`Service broker error: Service broker xsuaa failed with: org.springframework.cloud.servicebroker.exception.ServiceBrokerException: ${e.message}\nFAILED`); return x.fin(false); } } i.params = params; }
    const tg = flag(a, '-t'); if (tg && tg !== true) i.tags = tg.split(',').map(y => y.trim()).filter(Boolean); i.last = { op: 'update', at: new Date().toISOString() }; save(); emit('cf', { op: 'update-service', name, svc: i.svc }); x.out(`\nUpdate of service instance ${name} complete.\nOK`); return x.fin(); };
  M['delete-service-key'] = M.dsk = (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa } = BAS.cfTarget(sp); const [name, key] = pos(a, []); const i = sa.insts.find(y => y.name === name);
    if (!name || !key) { x.err('Incorrect Usage: the required arguments `SERVICE_INSTANCE` and `SERVICE_KEY` were not provided\nFAILED'); return x.fin(false); }
    return sure(sp, t, a, x, `Really delete the service key ${key}?`, () => {
    x.out(`Deleting key ${key} for service instance ${name} as ${c.user}...`); if (!i) { x.err(`Service instance '${name}' not found\nFAILED`); return x.fin(false); }
    if (!(i.keys || []).some(k => k.name === key)) { x.out(`Service key ${key} does not exist for service instance ${name}.\nOK`); return x.fin(); }
    i.keys = i.keys.filter(k => k.name !== key); save(); emit('cf', { op: 'delete-service-key', inst: name, key }); x.out('OK'); return x.fin(); }); };
  M['delete-service'] = M.ds = (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa } = BAS.cfTarget(sp); const name = pos(a, [])[0]; const i = sa.insts.find(y => y.name === name);
    if (!name) { x.err('Incorrect Usage: the required argument `SERVICE_INSTANCE` was not provided\nFAILED'); return x.fin(false); }
    return sure(sp, t, a, x, `Really delete the service instance ${name}?`, () => {
    x.out(`Deleting service instance ${name} in org ${c.org} / space ${c.space} as ${c.user}...`); if (!i) { x.out(`\nService instance ${name} did not exist.\nOK`); return x.fin(); }
    if ((i.bindings || []).length || (i.keys || []).length) { x.err(`Cannot delete service instance. Service keys, bindings, and shares must first be deleted.\nFAILED`); return x.fin(false); }
    sa.insts = sa.insts.filter(y => y !== i); save(); emit('cf', { op: 'delete-service', name }); x.out(`\nService instance ${name} deleted.\nOK`); return x.fin(); }); };
  M['bind-service'] = M.bs = (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa, space } = BAS.cfTarget(sp); const [app, name] = pos(a, ['-c', '--binding-name']);
    const ap = space.apps.find(y => y.name === app); if (!ap) { x.err(`App '${app}' not found.\nFAILED`); return x.fin(false); } const i = sa.insts.find(y => y.name === name); if (!i) { x.err(`Service instance '${name}' not found\nFAILED`); return x.fin(false); }
    x.out(`Binding service instance ${name} to app ${app} in org ${c.org} / space ${c.space} as ${c.user}...`); i.bindings = i.bindings || [];
    if (i.bindings.some(b => b.app === app)) { x.out(`App ${app} is already bound to service instance ${name}.\nOK`); return x.fin(); }
    i.bindings.push({ app, name: flag(a, '--binding-name') && flag(a, '--binding-name') !== true ? flag(a, '--binding-name') : `${app}-${name}`, created: new Date().toISOString() }); ev(space, 'audit.service_binding.create', app, ap, name); save(); emit('cf', { op: 'bind-service', app, name, svc: i.svc });
    x.out(`OK\n\nTIP: Use 'cf restage ${app}' to ensure your env variable changes take effect`); return x.fin(); };
  M['unbind-service'] = M.us = (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa, space } = BAS.cfTarget(sp); const [app, name] = pos(a, []); const i = sa.insts.find(y => y.name === name);
    x.out(`Unbinding app ${app} from service ${name} in org ${c.org} / space ${c.space} as ${c.user}...`); if (i && (i.bindings || []).some(b => b.app === app)) { i.bindings = i.bindings.filter(b => b.app !== app); ev(space, 'audit.service_binding.delete', app, space.apps.find(y => y.name === app), name); } save(); x.out('OK'); return x.fin(); };
  M.restage = M.rg = (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa, space } = BAS.cfTarget(sp); const app = pos(a, [])[0]; const ap = space.apps.find(y => y.name === app);
    if (!ap) { x.err(`App '${app}' not found.\nFAILED`); return x.fin(false); } const rec = recOf(ap);
    x.out(`Restaging app ${app} in org ${c.org} / space ${c.space} as ${c.user}...\n\nThis action will cause app downtime.\n`);
    if (rec) rec.vcap = vcapOf(sa, app);
    if (rec && rec.kind !== 'node') { const h = sa.insts.find(i => i.svc === 'hana' && (i.bindings || []).some(b => b.app === app)); Object.assign(rec, { auth: !!rec.vcap.xsuaa, ai: rec.vcap.aicore ? rec.vcap.aicore[0].credentials : null, hana: h ? { inst: h.hana, schema: h.schema } : null }); } // a CAP app connects to what is bound now
    ap.state = 'Started'; ap.started = new Date().toISOString(); ev(space, 'audit.app.restage', app, ap); emit('cf', { op: 'restage', app, services: Object.keys(rec ? rec.vcap : {}) }); t.busy = { name: 'cf restage' };
    streamOut(sp, t, stage(app, {}).concat(['Instances starting...', '']), () => boot(sp, t, space, ap, x.fin)); };
  M.delete = M.d = (sp, t, a, x) => { if (x.needTarget()) return; const { c, sa, space } = BAS.cfTarget(sp); const app = pos(a, [])[0]; const ap = space.apps.find(y => y.name === app);
    if (!app) { x.err('Incorrect Usage: the required argument `APP_NAME` was not provided\nFAILED'); return x.fin(false); }
    return sure(sp, t, a, x, `Really delete the app ${app}${a.includes('-r') ? ' and its routes' : ''}?`, () => {
    x.out(`Deleting app ${app} in org ${c.org} / space ${c.space} as ${c.user}...`); if (!ap) { x.out(`App '${app}' does not exist.\nOK`); return x.fin(); }
    const both = a.includes('-r') ? (space.routes || []).filter(r => r.apps.includes(app) && r.apps.length > 1) : []; if (both.length) { x.err(`The route ${both[0].host}.${both[0].domain}${both[0].path || ''} also belongs to ${both[0].apps.filter(n => n !== app).join(', ')}, so it cannot be deleted with this app.\nTIP: Run 'cf unmap-route' first, or 'cf delete ${app}' without -r.\nFAILED`); return x.fin(false); }
    ev(space, 'audit.app.delete-request', app, null, a.includes('-r') ? 'recursive: true' : '');
    sa.insts.forEach(i => { i.bindings = (i.bindings || []).filter(b => b.app !== app); });
    if (a.includes('-r')) space.routes = (space.routes || []).filter(r => !r.apps.includes(app)); else (space.routes || []).forEach(r => { r.apps = r.apps.filter(n => n !== app); });
    space.apps = space.apps.filter(y => y !== ap); delete BAS.store().cfApps[ap.id]; delete BAS.RT['cf:' + ap.id]; save(); emit('cf', { op: 'delete', app, routes: a.includes('-r') });
    x.out('OK'); return x.fin(); }, `App '${app}' has not been deleted.`); };

  // for the commands in cf-routes.js
  BAS.cfKit = { pos, flag, emit, ev, sure, recOf, appTable, appCmd, boot, noRoom, streamOut, routesOf, memMb, size };

  // the start of a pushed Node.js app: runs its start file; an error in it, or a file that listens to no port, crashes the app
  const nodeEnv = (rec, ap) => Object.assign({}, ap.env, { PORT: '8080', VCAP_SERVICES: JSON.stringify(rec.vcap || {}), VCAP_APPLICATION: JSON.stringify({ application_name: rec.name, space_name: rec.space, organization_name: rec.org, uris: [rec.url.replace(/^https:\/\//, '')] }), NODE_ENV: 'production' });
  const nodeLog = ap => (s, type) => { ap.logs.push({ t: new Date().toISOString(), type: type || 'STDOUT', src: '[APP/PROC/WEB/0]', msg: String(s) }); if (ap.logs.length > 200) ap.logs.shift(); };
  const capBoot = BAS.cfBoot;
  BAS.cfBoot = async ap => {
    const rec = recOf(ap); if (!rec || rec.kind !== 'node') return capBoot(ap); const id = 'cf:' + ap.id; const log = nodeLog(ap); delete BAS.RT[id]; delete ap.crash;
    try { const handle = await BAS.nodeServe(rec.files, rec.root, rec.main, nodeEnv(rec, ap), s => log(s)); BAS.RT[id] = { id, handle, cf: true }; }
    catch (e) { ap.crash = String((e && e.message) || e); ap.crash.split('\n').forEach(l => log(l, 'STDERR')); log('Exit status 1'); }
  };
  // requests to a pushed Node.js app
  const cfReq0 = BAS.cfRequest;
  BAS.cfRequest = async (rec, method, path, data, headers, host) => {
    if (rec.kind !== 'node') return cfReq0(rec, method, path, data, headers, host);
    const sa = S.subaccounts.find(y => y.id === rec.sa); const space = sa && sa.cf.spaces.find(s => s.name === rec.space); const ap = space && space.apps.find(y => y.id === rec.id);
    if (!ap) return { status: 404, headers: { 'content-type': 'text/plain' }, body: `404 Not Found: Requested route ('${host || rec.host}') does not exist.` };
    const off = BAS.cfOff(rec, sa, ap, host); if (off) return off; if (!BAS.RT['cf:' + rec.id]) await BAS.cfBoot(ap); if (ap.crash) { save(); return BAS.cfOff(rec, sa, ap, host); }
    nodeLog(ap)(`${method} ${path}`); const r = await BAS.RT['cf:' + rec.id].handle(method, path, data, headers || {}); emit('cf-app', { app: rec.name, path, status: r.status, body: typeof r.body === 'string' ? r.body.slice(0, 300) : '' }); return r;
  };
  // a link to an app that runs in MyBTP opens in its web browser (nobody outside knows this host)
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="https://"]'); if (!a || !/\.cfapps\./.test(a.host) || !BAS.findCfApp(a.host)) return; e.preventDefault(); go('#/web?u=' + encodeURIComponent(a.href)); });
})();
