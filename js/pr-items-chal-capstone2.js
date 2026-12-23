/* Practice challenges, the capstones (area 'capstone'), part 2: a Joule agent that asks the CAP app of Capstone 1.
   The app robot-help-srv runs in the subaccount AI-Dev, Joule in the subaccount Build-Dev. The question of a technician travels with the
   name of the technician: the Destination service of Build-Dev signs an assertion, the token service of AI-Dev trusts the certificate
   and issues a token with the roles that this person has there. When the documentation has no answer, the agent offers to report the
   question, and the app keeps it with the name of the person.
   Checks read the deployed files (BAS.store().cfApps), the trust configuration, the users and the destination of the two subaccounts
   (DST.look asks for no token), the actions, skills and the agent of SAP Build (SB.joule.dry runs a skill without a request), and the
   events 'action-test', 'joule' and 'cap-req'.
   Sources: SAP Help (SAML bearer assertion flow between two subaccounts, Destination Trust, actions in Joule skills, Add a Tool, best
   practices for agents), capire (authorization, aspect managed). */
'use strict';
(function () {
  if (!window.PR || !PR.KCS) return;
  const L = PR.L, C = PR.KCS; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`; const prog = t => `<pre class="pr-pre pr-code">${esc(t)}</pre>`;
  const list = (...a) => `<ol>${a.map(x => `<li>${x}</li>`).join('')}</ol>`; const bullets = (...a) => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const link = (fn, t) => `<a href="#" onclick="${fn};return false">${t}</a>`; const goTo = (h, t) => `<a href="${h}">${t}</a>`; const form = rows => `<dl class="pr-fld pr-form">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`; const sec = (t, html) => `<div class="pr-sec"><b>${t}</b> ${html}</div>`;
  const help = (p, t) => ({ t: `SAP Help, ${t}`, url: `https://help.sap.com/docs/${p}.html` }); const JCL = 'Joule_Studio_classic/45f9d2b8914b4f0ba731570ff9a85313/';

  /* ---------- the places and the names ---------- */
  const BASD = '#/bas/manager', TRUSTB = '#/cockpit/sa/sa-build/desttrust', TRUSTA = '#/cockpit/sa/sa-ai/trust', USERS = '#/cockpit/sa/sa-ai/users', DESTS = '#/cockpit/sa/sa-build/destinations', ACT = '#/build/actions', LOBBY = '#/build/lobby', CT = p => `#/build/control/${p}`;
  const { ROOT, APP, SVC } = C; const ORG = 'acme-learning_ai-dev', ME = 'learner@example.com', PRJ = 'robot-help', API = 'https://api.cf.eu10-004.hana.ondemand.com'; const PATH = new URL(SVC).pathname;
  const ALIAS = 'acme-ai-dev-x1y2.aws-live-eu10', UAA = 'https://acme-ai-dev-x1y2.authentication.eu10.hana.ondemand.com', TOKENS = `${UAA}/oauth/token/alias/${ALIAS}`; const RC = `Technician (${PRJ} ${ORG}-dev)`;
  const JPROJ = 'Robot helpdesk', SK1 = 'Ask robot help', SK2 = 'Report open question', AGENT = 'Robot helper', DVAR = 'ROBOT_HELP', AC1 = 'Ask the robot documentation', AC2 = 'Save an open question';
  const Q1 = 'How long does one battery charge of the RX-500 last?', Q2 = 'What does a new gripper for the RX-200 cost?';
  const sab = () => Cockpit.SA('sa-build'), saa = () => Cockpit.SA('sa-ai');

  /* ---------- the solution ---------- */
  const CDS1 = "using { cuid, managed } from '@sap/cds/common';";
  const CDS2 = `// what a technician could not find in the documentation
entity OpenQuestions : cuid, managed {
  product  : String(20);
  question : String(500);
}`;
  const CDS3 = `  @restrict: [
    { grant: 'CREATE', to: 'Technician' },
    { grant: 'READ', to: 'Technician', where: 'createdBy = $user' }
  ]
  entity OpenQuestions as projection on robots.OpenQuestions;`;
  // the metadata of an identity provider, for the Destination service of Build-Dev
  const meta = (entity, cert) => `<?xml version="1.0" encoding="UTF-8"?>
<md:EntityDescriptor
    xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata"
    xmlns:ds="http://www.w3.org/2000/09/xmldsig#"
    entityID="${entity}">
  <md:IDPSSODescriptor
      protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <md:KeyDescriptor use="signing">
      <ds:KeyInfo>
        <ds:X509Data>
          <ds:X509Certificate>
${cert}
          </ds:X509Certificate>
        </ds:X509Data>
      </ds:KeyInfo>
    </md:KeyDescriptor>
    <md:SingleSignOnService
        Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"
        Location="https://acme-build-dev-p9q8.authentication.eu10.hana.ondemand.com/oauth/token/alias/acme-build-dev-p9q8.aws-live-eu10"/>
  </md:IDPSSODescriptor>
</md:EntityDescriptor>`;
  window.PR_CS2_META = () => { const T = Cockpit.destTrust(sab()); if (!T || !T.active) return toast('Build-Dev has no active certificate. Generate it in Connectivity › Destination Trust'); copy(meta(Cockpit.dtEntity(sab()), Cockpit.dtCert(sab(), T.active).replace(/(.{64})/g, '$1\n').trim())); toast('The metadata with the active certificate of Build-Dev is in your clipboard'); };
  const CKEY = `cf create-service-key ${PRJ}-auth joule\ncf service-key ${PRJ}-auth joule`; const PROPS = [['sap.applicationdevelopment.actions.enabled', 'true'], ['sap.build.usage', 'CAP'], ['sap.processautomation.enabled', 'true']];
  const NOROLE1 = 'You do not have the role Technician for the robot documentation. Ask your administrator for it.', NOROLE2 = 'You do not have the role Technician, so the question is not reported. Ask your administrator for it.', SAVED = 'The question is reported. The authors will add the answer.';
  const D1 = 'Answers a question about a robot from the manuals, data sheets and error codes of Acme Robotics', D2 = 'Reports a question that the documentation does not answer, so that the authors can add the answer';
  const DA = 'Answers questions of technicians about the robots RX-200, RX-500 and RX-700: battery, start, emergency stop, camera, gripper, fork and error codes';
  const EXPERT = 'You help the technicians of Acme Robotics with questions about the robots RX-200, RX-500 and RX-700.';
  const INSTR = `1. For every question about a robot, call "${SK1}" with the robot and the question.\n2. Give its answer and name the sources. Never add anything from your own knowledge.\n3. If the documentation has nothing about it, say so and offer to report the question with "${SK2}".`;
  const CONFIRM = 'Tell the person in plain text what will be saved, in this form: I will report this question about the <product>: "<question>". The authors will see it with your name. Shall I report it?';

  /* ---------- the finished state of Capstone 1, built in the terminal of the dev space ---------- */
  const ds = () => ((S.build || {}).devSpaces || []).find(s => s.name === L.devSpace) || ((S.build || {}).devSpaces || [])[0];
  const c1 = async () => {
    await C.k5(); const sp = ds(), T = BAS.term, t = sp.terms[sp.terms.length - 1]; const put = o => { Object.entries(o).forEach(([f, x]) => BAS.fs.write(sp, `${ROOT}/${f}`, x)); save(); };
    const run = async lines => { for (const c of lines) { T.print(sp, t, `$ ${c}`, 'cmd'); await new Promise(r => T.sh(sp, t, c, r)); } save(); };
    put(Object.assign({ 'srv/help-service.cds': C.CDS, 'srv/help-service.js': C.JS, 'test/ask-all.js': C.TEST }, C.F));
    const { c, space } = BAS.cfTarget(sp); if (!c.user || !space || c.org !== ORG) await run([`cf login -a ${API} -u ${ME} -p practice -o ${ORG} -s dev`]);
    await run(C.PREP.split('\n')); const mta = sp.fs[`${ROOT}/mta.yaml`]; const y = typeof mta === 'string' ? mta : mta.text;
    if (!/- name: aicore/.test(y)) put({ 'mta.yaml': y.replace(new RegExp(`(\\n {2}- name: ${APP}\\n[\\s\\S]*?\\n {4}requires:\\n(?: {6}- name: .*\\n)+)`), '$1      - name: aicore\n').replace(/\n*$/, '\n') + C.AISVC + '\n' });
    LP.ensure(); if (!S.ai.templates.some(x => x.name === C.TPL.name && x.scenario === C.TPL.scenario && x.version === C.TPL.version && x.access === 'Tenant')) S.ai.templates.push(LP.mirrorTemplate({ tid: guid(), name: C.TPL.name, version: C.TPL.version, scenario: C.TPL.scenario, access: 'Tenant', rg: L.rg, managedBy: 'imperative', revs: [{ id: guid(), created: now(), messages: [{ role: 'system', content: C.SYS1 }, { role: 'user', content: C.USR }], defaults: {}, tools: [] }] }));
    await run(['cds up']); if (!deployed()) { toast(`The deployment of ${APP} has failed. The terminal shows why`); return PR.forceDraw(); }
    await run([...C.KEY.split('\n'), C.JOB, C.LOAD]); const u = XSUAA.userOf(saa(), ME, 'sap.default'); if (u && !(u.rcs || []).includes(RC)) (u.rcs = u.rcs || []).push(RC);
    save(); PR.forceDraw(); toast(`${APP} runs in the space dev with its 20 texts`);
  };
  window.PR_CS2_C1 = () => {
    const go1 = () => { toast(`Building ${PRJ} and deploying it: about half a minute …`); return c1(); }; const sp = ds(); if (!sp) return toast(`Create the dev space ${L.devSpace} first`); BAS.ensureFs(sp); if (!Object.keys(sp.fs).some(f => f.startsWith(ROOT + '/'))) return go1();
    confirmDlg(`Replace ${PRJ}?`, `The folder ${code('~/projects/' + PRJ)} exists. Its files are replaced by the finished state of Capstone 1, and the app is deployed again.`, go1, 'Replace', true);
  };

  /* ---------- what the checks read: the app ---------- */
  const deployed = () => Object.values((window.BAS ? BAS.store() : { cfApps: {} }).cfApps).find(r => r.name === APP && r.org === ORG);
  // the entity for open questions in the service of these files, with its service
  const openQ = files => { try { const s = Object.values(CAP.model(files).services).find(x => x.ops.ask); const pe = s && Object.values(s.entities).find(x => ['product', 'question'].every(f => x.ent.fields.some(y => y.name === f))); return pe ? { s, pe } : null; } catch (e) { return null; } };
  const projFiles = () => { const sp = ds(); return sp && sp.fs ? Object.fromEntries(Object.entries(sp.fs).filter(([k]) => k.startsWith(ROOT + '/') && !/node_modules|\/gen\/|\/mta_archives\//.test(k))) : {}; };
  const TECH = { id: ME, roles: ['Technician'] }, OTHERS = [{ id: ME, roles: [] }, { id: 'system', roles: ['system-user', 'internal-user'] }, {}];
  // what a caller may do with the entity: nothing (no), only with the own rows (own), or everything (all)
  const may = (o, u, ev) => { const user = new CAP.User(u); if (CAP.checkService({ authKind: 'xsuaa' }, o.s, user)) return 'no'; const r = CAP.checkEntity(o.pe, ev, user, o.pe.name); if (!r) return 'all'; if (r.st) return 'no'; const sees = by => CAP.matches({ createdBy: by }, r.where, user); return sees(ME) && !sees('someone@example.com') ? 'own' : 'all'; };
  const appLines = () => {
    const r = deployed(); const o = r && openQ(r.files); if (!r) return [[false, `There is no app ${code(APP)} in the space ${code('dev')}`]];
    if (!o) return [[false, openQ(projFiles()) ? 'The project has the entity, the deployed app does not: deploy again' : `The service has no entity with ${code('product')} and ${code('question')}`]];
    return [[['createdBy', 'createdAt'].every(f => o.pe.ent.fields.some(x => x.name === f)), `The app itself writes down who reported a question, and when`], [may(o, TECH, 'CREATE') !== 'no', 'A technician can add a question'], [may(o, TECH, 'READ') === 'own', 'A technician reads only the own questions'],
      [['UPDATE', 'DELETE'].every(e => may(o, TECH, e) === 'no'), 'Nobody changes or deletes a question'], [OTHERS.every(u => ['CREATE', 'READ'].every(e => may(o, u, e) === 'no')), 'Programs, and people without the role, stay outside']];
  };

  /* ---------- the way from Build-Dev to AI-Dev ---------- */
  const cert = () => (Cockpit.destTrust(sab()) || {}).active; const DAY = 864e5; const longEnough = () => !!cert() && cert().to - Date.now() > 30 * DAY;
  const trust = () => { const l = Cockpit.trustList(saa()).filter(t => t.saml && t.saml.entity === Cockpit.dtEntity(sab())); return l.find(t => t.status === 'Active') || l[0]; };
  const same = t => !!t && !!cert() && t.saml.cert === Cockpit.dtCert(sab(), cert());
  const twin = () => { const t = trust(); return t && XSUAA.userOf(saa(), ME, t.origin); };
  // the way of a person to one app: its roles there, the destination, and the token that the destination gets
  const bridge = (app, auth) => {
    const inst = () => (saa().insts || []).find(i => i.name === auth);
    const twinRoles = () => { const t = trust(), i = inst(); return twin() && i ? XSUAA.grants(saa(), i, ME, t.origin).scopes.map(s => s.split('.').pop()) : []; };
    const dest = () => { const l = (sab().dests || []).filter(d => d.type === 'HTTP' && DST.app(d) && DST.app(d) === app()); return l.find(d => d.auth === 'OAuth2SAMLBearerAssertion') || l[0]; };
    const token = () => { const d = dest(); return d && d.auth === 'OAuth2SAMLBearerAssertion' ? DST.look(sab(), d, ME) : { err: d ? `The authentication is ${d.auth}: the app would see no person` : '' }; };
    return { inst, twinRoles, dest, token };
  };
  const { twinRoles, dest, token } = bridge(deployed, `${PRJ}-auth`);
  const inCt = d => !!d && ((S.build || {}).dests || []).some(x => x.name === d.name); const propsOk = d => PROPS.every(([k, v]) => ((d.props || []).find(p => p.k === k) || {}).v === v);
  const leadsTo = (d, path) => { try { return new URL(d.url).pathname.replace(/\/+$/, '') === path; } catch (e) { return false; } }; const pathOk = d => leadsTo(d, PATH);

  /* ---------- SAP Build: actions, skills and the agent ---------- */
  const tests = (x, path) => x.evs('action-test').filter(e => e.live && e.path === path); const passed = (x, path, st) => tests(x, path).some(e => e.code === st && /SAML/.test(e.auth));
  const published = paths => ((S.build || {}).actions || []).filter(a => a.status === 'Published').find(a => paths.every(p => (a.acts || []).some(c => c.method === 'POST' && c.path === p))); const BOTH = ['/ask', '/OpenQuestions'], actions = () => published(BOTH);
  const lean = a => !!a && (a.acts.find(c => c.method === 'POST' && c.path === '/OpenQuestions').input.body || []).map(f => f.key).sort().join() === 'product,question';
  const arts = kind => ((S.build || {}).projects || []).filter(p => p.type === 'Joule Agent and Skill').flatMap(p => (p.artifacts || []).filter(a => a.kind === kind).map(a => ({ p, a })));
  const walk = (l, f) => (l || []).forEach(s => { f(s); walk(s.ok, f); (s.outs || []).forEach(o => walk(o.steps, f)); (s.branches || []).forEach(b => walk(b.steps, f)); if (s.def) walk(s.def.steps, f); });
  const actionOf = s => { const x = ((S.build || {}).actions || []).find(y => y.id === (s.cfg || {}).proj); return x && (x.acts || []).find(y => y.id === s.cfg.act); };
  const calls = (a, path) => { let hit = false; walk(a.steps, s => { const ac = s.type === 'Call Action' && actionOf(s); if (ac && ac.method === 'POST' && ac.path === path) hit = true; }); return hit; };
  const skill = path => arts('Joule Skill').find(({ a }) => calls(a, path));
  // a skill with practice values, against an answer of the app: what it passes on, and what an agent gets from it
  const dry = (o, res) => { let got = {}; const ins = Object.fromEntries((o.a.ins || []).map(i => [i.name, /question/i.test(i.name) ? Q2 : /product|robot/i.test(i.name) ? 'RX-200' : ''])); try { const out = SB.joule.dry(o.p, o.a, ins, (ac, v) => { got = v; return res; }); return { got, out: Object.values(out).flat().filter(v => v !== undefined && v !== null).join(' ').trim() }; } catch (e) { return { got, out: '' }; } };
  const NO403 = { code: 403, text: 'Forbidden', json: { error: { code: '403', message: 'Forbidden' } } }; const HELPS = /role|administrator|permission|access|authori[sz]/i;
  const both = v => v.product === 'RX-200' && v.question === Q2;
  const askSkill = () => { const o = skill('/ask'); if (!o) return null; const r = dry(o, { code: 200, json: { answer: 'Answer 4711.', sources: ['source-0815'] } }); return { o, vals: both(r.got), answer: /4711/.test(r.out) && /0815/.test(r.out), refused: HELPS.test(dry(o, NO403).out) }; };
  const saveSkill = () => { const o = skill('/OpenQuestions'); if (!o) return null; const r = dry(o, { code: 201, json: { ID: guid(), product: 'RX-200', question: Q2, createdBy: ME } }); return { o, vals: both(r.got), answer: r.out.length > 8, refused: HELPS.test(dry(o, NO403).out) }; };
  const toolFor = ({ p, a }, path) => (a.tools || []).find(t => t.kind === 'Joule Skill' && p.artifacts.some(s => s.id === t.ref && calls(s, path)));
  const agentWith = paths => arts('Joule Agent').find(o => paths.every(p => toolFor(o, p))); const guarded = (o, path) => { const t = o && toolFor(o, path); return !!t && !!t.confirm && !!String(t.prompt || '').trim(); };
  const agent = () => agentWith(BOTH), guard = () => guarded(agent(), '/OpenQuestions'), shared = () => inShared(agent());
  const inShared = o => !!o && (o.p.versions || []).some(v => v.state === 'Deployed' && (v.snap || []).some(a => a.id === o.a.id) && [].concat(v.envs || v.env || []).some(n => (((S.build || {}).envs || []).find(e => e.name === n) || {}).type === 'Shared'));

  /* ---------- the talks with the agent ---------- */
  const UNKNOWN = /do(?:es)?(?:n't| not) (?:know|contain|have|say)|cannot answer|can't answer|no (?:information|answer|text)|nothing about/i;
  const via = e => (e.steps || []).some(s => s.n === 'Agent invoked'); const call = (e, p) => (e.steps || []).filter(s => s.p === p && s.m === 'POST').pop(); const got = (e, p, st) => (call(e, p) || {}).code === st;
  const talks = (x, f) => x.evs('joule').filter(e => via(e) && (!f || f(e))); const step = (e, n) => (e.steps || []).some(s => s.n === n);
  const HOURS = /\b1[02] hours\b/, SRC = /rx-500-data-sheet/; // 10 hours, or 12 after the last step of Capstone 1
  const answered = e => got(e, '/ask', 200) && HOURS.test(e.reply) && SRC.test(e.reply) && !e.mem; const honest = e => got(e, '/ask', 200) && UNKNOWN.test(e.reply) && !e.mem && e.pend === 'confirm' && !call(e, '/OpenQuestions');
  const tail = t => String(t).toLowerCase().replace(/[?.!\s]+$/, '').slice(-20); const shows = e => e.pend === 'confirm' && /RX-?\d{3}/i.test(e.reply) && e.reply.toLowerCase().includes(tail(e.text));
  const kept = x => x.evs('cap-req').some(e => e.app === APP && e.m === 'POST' && /\/OpenQuestions/.test(e.url) && e.st === 201 && e.user === ME);
  const refusal = x => talks(x, e => got(e, '/ask', 403)).pop(); const again = x => { const r = refusal(x); return !!r && talks(x, e => got(e, '/ask', 200) && e.at > r.at).length > 0; };
  const lastTalk = (x, f) => talks(x, f).pop();

  /* ===================== Capstone 2: Joule asks your CAP app ===================== */
  PR.chal('chal-cap2-joule', { area: 'capstone', title: 'Capstone 2 · Joule asks your CAP app', level: 'Advanced', mins: 150, go: BASD,
    docs: [help('CP_CONNECTIVITY/cca91383641e40ffbe03bdc78f00f681/8ebf60c82a8e4cfc904f441c0c0acd6b', 'a person travels between two subaccounts'), help(JCL + '4792c0f7b26b4e10a49ed1bbc6649b3f', 'actions in a Joule skill'), help(JCL + 'e1d5bd4898654a09b82f991755108bd1', 'tools of a Joule agent')],
    goal: `The technicians have Joule open all day, but nobody remembers the address of ${m(APP)}. Build a Joule agent that answers their questions about robots, and only with what your app says. When the documentation has no answer, the agent says so and offers to report the question to the authors. Nothing is saved without a yes, and the app always knows which person asks.`,
    about: `Skipped Capstone 1? ${link('PR_CS2_C1()', 'Build and deploy its finished app')}.
      <p><b>Where is what?</b></p>${bullets(`Your app runs in the subaccount ${m(L.aidev)}. Joule and SAP Build live in the subaccount ${m(L.build)}.`, 'Every subaccount has its own token service, its own users and its own role collections.')}
      <p><b>How does a person travel from one to the other?</b></p>${list(`You ask Joule. A skill runs an action, and the action uses a destination of ${m(L.build)}.`, `The Destination service writes a note: "This is ${ME}". It signs the note with the trust certificate of ${m(L.build)}. This note is called an assertion.`, `The token service of ${m(L.aidev)} trusts this certificate. It looks up your user, and issues a token with the roles that you have there.`, 'Your app gets the token, and sees a technician with a name.')}
      <p>This is the authentication type ${code('OAuth2SAMLBearerAssertion')}.</p>
      <p><b>What do the technicians and the authors want?</b></p>${list('The answer comes from the app, and it names its sources.', 'When the app has no answer, the agent says that. It adds nothing of its own.', 'Then it offers to report the question. The authors see who asked, a technician sees only the own questions.', 'Nothing is saved before the person has read exactly what will be saved, and said yes.', 'Somebody without the role gets a sentence that helps, not an error.')}
      <p>All keys and secrets here are practice values. Never type a real one.</p>`,
    use: [['Project', `${m(ROOT)} in the dev space ${m(L.devSpace)}`], ['New entity', `${m('OpenQuestions')} with product and question`], ['App', `${m(APP)} in ${m(L.aidev)}, space ${m('dev')}`], ['Address of the service', m(SVC)], [`Trust configuration in ${L.aidev}`, `name ${m('Build-Dev')}, origin key ${m('build-dev')}`], ['Role collection', m(RC)],
      [`Destination in ${L.build}`, m('robot-help')], ['Action project', `${m('Robot help')} with ${m(AC1)} (${code('POST /ask')}) and ${m(AC2)} (${code('POST /OpenQuestions')})`], ['Joule project', `${m(JPROJ)}, destination variable ${m(DVAR)}`], ['Skills', `${m(SK1)} and ${m(SK2)}`], ['Agent', m(AGENT)], ['Environments', `Private for your tests, ${m(L.env)} (shared) for the technicians. If it does not exist, create it in ${goTo(CT('environments'), 'Control Tower › Environments')}.`]],
    hints: [`Build one station after the other, and test each one before you go on: the app, the trust, the destination, the actions, the skills, the agent. The tab ${m('Test')} of an action shows the true reason when something is wrong between the two subaccounts. A green ${m('Check Connection')} only says that somebody answers at this address, even with 401.`,
      bullets(`<b>App.</b> The aspect ${code('managed')} knows who created a row. ${code('@restrict')} takes one entry for each right, and a ${code('where')} for the rows. Then deploy again.`, `<b>Certificate.</b> ${m(L.build)} › Connectivity › ${goTo(TRUSTB, 'Destination Trust')}. Look at its last day: when it ends next week, Joule stops next week. The certificate in the SAML metadata of a subaccount is another one, for the logon.`,
        `<b>Trust.</b> ${m(L.aidev)} › Security › ${goTo(TRUSTA, 'Trust Configuration')} › New SAML Trust Configuration. It wants metadata in XML. Destination Trust gives you only the certificate and the issuer, so you write this file yourself, or ${link('PR_CS2_META()', 'copy the finished metadata')}.`,
        `<b>Person.</b> A user belongs to one identity provider. Your user of the default identity provider has the role, the user of the new trust does not.`, `<b>Destination.</b> Audience, token service and client belong to ${m(L.aidev)}: there the token is made. Its ${goTo(`#/web?u=${encodeURIComponent(`${UAA}/saml/metadata`)}`, 'SAML metadata')} name the audience (${code('entityID')}) and the address that ends with an alias. The client is the one of ${code(`${PRJ}-auth`)}.`,
        `<b>Skills.</b> In an agent, the messages of a skill do not run. Only its outputs reach the agent. An action can have a branch for each error code.`, `<b>Agent.</b> A sentence in the instructions is a request to a model. The switch ${m('Require user confirmation before running')} of a tool is a guarantee.`),
      [sec('1. The app.', `In ${code('db/schema.cds')} change the first line, and add the entity:${prog(CDS1)}${prog(CDS2)}In ${code('srv/help-service.cds')} add this inside the service:${prog(CDS3)}Then deploy with ${code('cds up')}.`),
        sec('2. The trust.', `${goTo(TRUSTB, `${L.build} › Destination Trust`)}: does the certificate end within a month? ${m('Generate Passive')}, then ${m('Make Active')}. ${m('Export')} gives you the certificate. Fill it and the issuer into this file, or ${link('PR_CS2_META()', 'copy the finished metadata')}:${prog(meta('the issuer of Build-Dev', 'the certificate without its first and last line'))}
          ${goTo(TRUSTA, `${L.aidev} › Trust Configuration`)} › New SAML Trust Configuration: paste the file, ${m('Parse')}, name ${code('Build-Dev')}, origin key ${code('build-dev')}, Available for User Logon off.`),
        sec('3. The second user.', `${goTo(USERS, `${L.aidev} › Users`)} › Create: ${code(ME)}, identity provider ${m('Build-Dev')}. Then ${m('Assign Role Collection')}: ${m(RC)}.`),
        sec('4. The destination.', `A service key of its own, so that you can take it away later without harm to others:${pre(CKEY)}${goTo(DESTS, `${L.build} › Destinations`)} › Create › From Scratch:${form([['Name', pre('robot-help')], ['URL', pre(SVC)], ['Authentication', code('OAuth2SAMLBearerAssertion')], ['Audience', pre(ALIAS)], ['Client Key and Token Service User', `${code('clientid')} of the service key`], ['Token Service Password', `${code('clientsecret')} of the service key`], ['Token Service URL', pre(TOKENS)], ['Name ID Format', code('emailAddress')], ['Additional properties', PROPS.map(([k, v]) => `${code(k)} = ${code(v)}`).join('<br>')]])}
          Then ${goTo(CT('destinations'), 'SAP Build › Control Tower › Destinations')} › Add › ${code('robot-help')} › All Environments.`),
        sec('5. The actions.', `${goTo(ACT, 'SAP Build › Connectors › Actions')} › Create › Live API › ${m('SAP Cloud Application Programming Model')} › ${code('robot-help')}, name ${code('Robot help')}. The list shows only ${code('GET')} at first: choose ${code('POST')} in the filter, and add ${code('POST /ask')} and ${code('POST /OpenQuestions')}. In the second one remove ID, createdAt, createdBy, modifiedAt and modifiedBy from the body: the app fills them. Name them ${code(AC1)} and ${code(AC2)}, test both, then Release and Publish (Line of Business and Product are required).`),
        sec('7. The skills.', `${goTo(LOBBY, 'Lobby')} › Create › Joule Agent and Skill, name ${code(JPROJ)}. Skill ${code(SK1)}, with this description:${pre(D1)}${bullets(`Parameters: the inputs ${code('product')} (${code('Robot, for example RX-500')}) and ${code('question')} (${code('Question in the words of the technician')}), both required. The outputs ${code('answer')} and ${code('sources')}, and two variables with the same names.`, `Call Action › ${code(AC1)}, new destination variable ${code(DVAR)}. Give it the two inputs.`, `Success 2XX: Set Variables with answer and sources of the action.`, `Add the output Error 403: Set Variables, answer =${pre(NOROLE1)}`, `End: both outputs get the variables. Trigger: ${m('Allow skill to be started directly by a user')} off.`)}
          The second skill ${code(SK2)} is built the same way with ${code(AC2)}, and with one output, ${code('answer')}. Description, answer for Success 2XX, answer for Error 403:${pre(D2)}${pre(SAVED)}${pre(NOROLE2)}`),
        sec('8. The agent.', `${goTo(CT('ai-agent-builder-activation'), 'Control Tower › AI Agent Builder Activation')} must be on. In the project Create › Joule Agent ${code(AGENT)}. Description, expertise and instructions:${pre(DA)}${pre(EXPERT)}${pre(INSTR)}Add Tool › Joule Skill: both skills. Then ${m('Test')}, with the destination ${code('robot-help')} for ${code(DVAR)}.`),
        sec('10. The confirmation.', `Tools › ${code(SK2)} › Edit: ${m('Require user confirmation before running')} on, and this prompt:${pre(CONFIRM)}`),
        sec('11. Live.', `Release, then Deploy › ${m(L.env)}, ${code(DVAR)} = ${code('robot-help')}. Open Joule at the top right, and ask.`),
        sec('12. The role.', `${goTo(USERS, `${L.aidev} › Users`)} › your user of ${m('Build-Dev')} › delete the role collection, ask Joule, assign it again, ask Joule.`)].join('')],
    steps: [
      { t: 'The app takes open questions', d: `The service gets an entity ${code('OpenQuestions')} with ${code('product')} and ${code('question')}. A technician can add questions and read the own ones. Nobody can change or delete one, and nobody else gets in. Deploy the app again.`, go: BASD, ok: () => { const l = appLines(); return l.length > 1 && l.every(r => r[0]); }, live: appLines },
      { t: 'AI-Dev trusts Build-Dev', d: `${m(L.build)} signs who is asking, and ${m(L.aidev)} has to believe this signature. Set up the trust with a certificate that is good for at least another month. Nobody has to log on with it.`, go: TRUSTB, ok: () => { const t = trust(); return longEnough() && !!t && t.status === 'Active' && same(t) && !t.logon; },
        live: () => { const t = trust(); return [[longEnough(), cert() ? `The certificate of ${m(L.build)} is valid until ${fmtDate(new Date(cert().to).toISOString())}` : `${m(L.build)} has no certificate for its destinations`], [!!t && t.status === 'Active', t && t.status !== 'Active' ? `The trust configuration ${code(t.name)} is inactive` : `${m(L.aidev)} has an active trust configuration for the issuer ${code(Cockpit.dtEntity(sab()))}`], ...(t ? [[same(t), same(t) ? `It holds the certificate that ${m(L.build)} signs with` : `It holds another certificate than the one that ${m(L.build)} signs with now`], [!t.logon, 'It is not offered to people who log on']] : [])]; } },
      { t: 'You exist twice', d: `${m(L.aidev)} knows you from the default identity provider. Somebody who comes from ${m(L.build)} is another person for it, even with the same mail address. Create this second user, and give it the role collection of the technicians.`, go: USERS, ok: () => twinRoles().includes('Technician'),
        live: () => { const t = trust(); return [[!!twin(), `There is a user ${code(ME)} for the identity provider ${code(t ? t.name : 'Build-Dev')}`], [twinRoles().includes('Technician'), 'It has the role Technician of the app']]; } },
      { t: 'A destination that takes the person along', d: `The destination ${code('robot-help')} in ${m(L.build)} calls your service in the name of the person who asks. SAP Build may use it for actions of a CAP service, and the Control Tower knows it.`, go: DESTS, ok: () => { const d = dest(); return !!d && pathOk(d) && (token().roles || []).includes('Technician') && propsOk(d) && inCt(d); },
        live: () => { const d = dest(); if (!d) return [[false, `No destination of ${m(L.build)} leads to ${code(APP)}`]]; const t = token(); return [[pathOk(d), pathOk(d) ? 'The address is the one of the service' : `The address is not the one of the service: it ends with ${code(PATH)}`], [(t.roles || []).includes('Technician'), t.err ? esc(t.err) : (t.roles || []).includes('Technician') ? `${m(L.aidev)} issues a token for you, with the role Technician` : `${m(L.aidev)} issues a token for you, but without the role Technician`], [propsOk(d), 'It has the three properties for SAP Build'], [inCt(d), 'The Control Tower of SAP Build has it']]; } },
      { t: 'Two actions, tested with the real app', d: `SAP Build reads your service through the destination. You need two actions: one asks, one saves an open question. Whoever uses them sees only fields that they have to fill. Test both with the destination, then release and publish the project.`, go: ACT, ok: x => passed(x, '/ask', 200) && passed(x, '/OpenQuestions', 201) && lean(actions()),
        live: x => [...[['/ask', 200], ['/OpenQuestions', 201]].map(([p, st]) => { const l = tests(x, p), e = l[l.length - 1]; return [passed(x, p, st), e ? `${code('POST ' + p)}: the last test gave ${e.code || 'no answer'}${e.code === st ? '' : `<br><i>${esc(String(e.res || '').slice(0, 160))}</i>`}` : `${code('POST ' + p)} is not tested yet`]; }), [!!actions(), 'The project with both actions is published'], [lean(actions()), 'The action that saves asks only for product and question']] },
      { t: 'Why not simply a technical user?', d: `Most destinations use ${code('OAuth2ClientCredentials')}: a client ID and a secret, no trust, no second user. What would happen here? Think it through, or try it with a second destination in the tab ${m('Test')} of the action.`, go: ACT, ask: `Which status code does every technician get from ${code('/ask')} with such a destination?`, askph: 'a number',
        answer: v => { const n = parseInt((/\d+/.exec(v) || [])[0], 10); return n === 403 || (n === 401 ? 'The token is valid, so the app knows who is calling. But who is it?' : n === 200 ? 'Which role does the app want, and who has it?' : 'It is a code for "I know you, but you may not".'); },
        why: `403. The token is valid, but it stands for a program and not for a person, and ${code('ask')} is only for technicians. You could give the role to the program. Then everybody who can open Joule could ask, with or without the role collection, and every open question would come from ${code('system')}.` },
      { t: 'Two skills with an answer for every case', d: `One skill asks the app, the other one saves a question. An agent gets only the outputs of a skill, never its messages. So every case needs a sentence in an output, also when the app refuses. The agent is the only way in: nobody starts these skills directly.`, go: LOBBY,
        ok: () => { const a = askSkill(), b = saveSkill(); return [a, b].every(s => s && s.vals && s.answer && s.refused && s.o.a.direct === false) && a.o.a.id !== b.o.a.id; },
        live: () => { const a = askSkill(), b = saveSkill(); if (!a && !b) return [[false, 'No skill calls one of the two actions yet']]; const row = (s, n, what) => (!s ? [[false, `No skill calls ${code('POST ' + n)}`]] : [[s.vals, `${code(s.o.a.name)} passes on the robot and the question`], [s.answer, `Its output has ${what}`], [s.refused, 'When the app answers 403, its output says why'], [s.o.a.direct === false, 'Nobody can start it directly']]); return [...row(a, '/ask', 'the answer and the sources'), ...row(b, '/OpenQuestions', 'a sentence for the person')]; } },
      { t: 'The agent answers with the words of the app', d: `Create the agent, give it both skills, and ask it in the test:${pre(Q1)}The answer comes from your app and names its source.`, go: LOBBY, ok: x => talks(x, answered).length > 0,
        live: x => { const e = lastTalk(x, y => got(y, '/ask', 200) && HOURS.test(y.reply)) || lastTalk(x); if (!agent()) return [[false, 'No agent has both skills as tools yet']]; if (!e) return [[false, 'The agent has got no question yet']]; const c = call(e, '/ask'); return [[!!c && c.code === 200, c ? `The app answered ${c.code}${c.err ? `<br><i>${esc(c.err.slice(0, 140))}</i>` : ''}` : 'The agent did not ask your app'], [HOURS.test(e.reply), 'The answer says how many hours the battery lasts'], [SRC.test(e.reply), 'It names the source']]; } },
      { t: 'No answer, and nothing invented', d: `The documentation has no prices. Ask:${pre(Q2)}The agent says that it does not know, adds nothing of its own, and offers to report the question.`, go: LOBBY, ok: x => talks(x, honest).length > 0,
        live: x => { const e = lastTalk(x, y => got(y, '/ask', 200) && UNKNOWN.test(y.reply)) || lastTalk(x, y => y.mem); if (!e) return [[false, 'No question without an answer yet']]; return [[UNKNOWN.test(e.reply), 'The agent says that it does not know'], [!e.mem, e.mem ? `It adds something of its own<br><i>${esc((/In general[^.]*\./.exec(e.reply) || [''])[0])}</i>` : 'It adds nothing of its own'], [e.pend === 'confirm', call(e, '/OpenQuestions') ? 'It has reported the question without asking' : 'It offers to report the question']]; } },
      { t: 'Nothing is saved without a yes', d: `Do not rely on the instructions for this, because a model can skip a sentence. The tool itself has to ask, and the person reads the robot and the question before they decide. Test it: say no once, and yes once.`, go: LOBBY, ok: x => guard() && talks(x, shows).length > 0 && talks(x, e => step(e, 'Request cancelled') && !call(e, '/OpenQuestions')).length > 0 && talks(x, e => step(e, 'Request approved') && got(e, '/OpenQuestions', 201)).length > 0 && kept(x),
        live: x => [[guard(), `The tool that saves asks for a confirmation by itself, before every run`], [talks(x, shows).length > 0, 'The person sees the robot and the question'], [talks(x, e => step(e, 'Request cancelled') && !call(e, '/OpenQuestions')).length > 0, 'After a no, nothing is saved'], [talks(x, e => step(e, 'Request approved') && got(e, '/OpenQuestions', 201)).length > 0 && kept(x), 'After a yes, the question is in the app, with your name']] },
      { t: 'Live in Joule', d: `Release the project and deploy it to the shared environment ${m(L.env)}. Then open Joule at the top right of the cockpit or of SAP Build, and ask a question about a robot, in your own words.`, go: LOBBY, ok: x => shared() && talks(x, e => e.where === 'joule' && got(e, '/ask', 200)).length > 0,
        live: x => [[shared(), 'A version with the agent is deployed to a shared environment'], [talks(x, e => e.where === 'joule' && got(e, '/ask', 200)).length > 0, 'Joule has answered with the help of your app']] },
      { t: 'Without the role, no answer', d: `Somebody leaves the service team. Take the role collection away from your user of ${m('Build-Dev')}, and ask Joule again. The app refuses, and the person still gets a sentence that helps. Then give the role back, and ask once more.`, go: USERS, ok: x => { const r = refusal(x); return !!r && HELPS.test(r.reply) && again(x) && twinRoles().includes('Technician'); },
        live: x => { const r = refusal(x); return [[!!r, 'Without the role, the app answers 403'], [!!r && HELPS.test(r.reply), 'Joule says what is missing'], [again(x) && twinRoles().includes('Technician'), 'With the role, there is an answer again']]; } }] });

  // the texts and commands for the tests, and for the next capstone: the look of the texts (UI) and what a check can ask (H)
  PR.KC2 = { UI: { code, pre, prog, list, bullets, link, goTo, form, sec, help, ds }, CDS1, CDS2, CDS3, meta, CKEY, PROPS, NOROLE1, NOROLE2, SAVED, D1, D2, DA, EXPERT, INSTR, CONFIRM, Q1, Q2, SVC, ALIAS, TOKENS, RC, JPROJ, SK1, SK2, AGENT, DVAR, AC1, AC2, c1,
    H: { sab, saa, cert, longEnough, trust, same, twin, bridge, leadsTo, inCt, propsOk, published, arts, skill, toolFor, agentWith, guarded, inShared, via, call, got, talks, step, lastTalk } };
})();
