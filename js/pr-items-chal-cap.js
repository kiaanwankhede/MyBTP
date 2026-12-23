/* Practice challenges, track "CAP with AI" of the plan "SAP GenAI developer plan for MyBTP": C1 to C5 (area 'capagents').
   They build one application, the CAP project service-desk: tickets, and an action that lets a model write a reply (C1),
   protected by a role (C2), started with a binding instead of a key (C3), deployed to Cloud Foundry (C4), and tested and
   deployed by SAP Continuous Integration and Delivery on every push (C5). Checks read the project files, the events
   'cap-req' (requests to a CAP service, with the user, the status and the calls to a model), 'xs-token', 'test-run', the
   deployed app (BAS.store().cfApps) and the CI/CD tenant (S.cicd).
   Sources: capire (authentication, authorization, hybrid testing, deploy to Cloud Foundry, cds.test), SAP Cloud SDK for AI
   (chat completion, data masking), SAP Help (SAP Continuous Integration and Delivery) and the SAP tutorial cicd-start-cap. */
'use strict';
(function () {
  if (!window.PR) return;
  const L = PR.L; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const BASD = '#/bas/manager'; const link = (fn, t) => `<a href="#" onclick="${fn};return false">${t}</a>`; const goTo = (h, t) => `<a href="${h}">${t}</a>`;
  const cap = (p, t) => ({ t: `CAP documentation, ${t}`, url: `https://cap.cloud.sap/docs/${p}` });
  const SDK = { t: 'SAP Cloud SDK for AI, orchestration', url: 'https://sap.github.io/ai-sdk/docs/js/orchestration/chat-completion' };
  const P = '/home/user/projects', PRJ = 'service-desk', ROOT = `${P}/${PRJ}`, APP = `${PRJ}-srv`, API = 'https://api.cf.eu10-004.hana.ondemand.com', ORG = 'acme-learning_ai-dev', ME = 'learner@example.com';
  const ds = () => ((S.build || {}).devSpaces || []).find(s => s.name === L.devSpace) || ((S.build || {}).devSpaces || [])[0];
  const file = f => { const sp = ds(); return sp && sp.fs ? sp.fs[`${ROOT}/${f}`] : undefined; };
  const files = re => { const sp = ds(); return sp && sp.fs ? Object.entries(sp.fs).filter(([k]) => k.startsWith(ROOT + '/') && !/node_modules|\/gen\//.test(k) && re.test(k)).map(([, v]) => String(v)) : []; };
  const json = f => { try { return JSON.parse(file(f)); } catch (e) { return null; } };
  const sa = () => S.subaccounts.find(s => s.id === 'sa-ai') || S.subaccounts.find(s => s.name === L.aidev); const inst = n => ((sa() || {}).insts || []).find(i => i.name === n);

  /* ===================== the project, step by step ===================== */
  const CSV = `ID;customer;subject;text
1;Fatima Noor;Loud laptop;"Hello, the fan of my laptop has been very loud since this morning. What can I do? Fatima Noor"
2;Jonas Weber;Password;"Hi, I forgot my password and cannot log on. Please help. Regards, Jonas Weber"
3;Mei Tanaka;Printer;"The printer on the second floor prints blank pages only. Mei Tanaka"
`;
  const SYS = 'You answer for the Acme help desk. Write a short, friendly reply to the ticket. At most 60 words. End with the next step.';
  const SCHEMA = `namespace desk;

entity Tickets {
  key ID   : Integer;
  customer : String(80);
  subject  : String(120);
  text     : String(1000);
  status   : String(20) default 'open';
  reply    : String(2000);
}
`;
  const CDS = roles => `using { desk } from '../db/schema';

${roles ? "@requires: 'authenticated-user'\n" : ''}service DeskService {
  @readonly entity Tickets as projection on desk.Tickets;
${roles ? "\n  @requires: 'TicketAgent'\n" : ''}  action suggestReply(ticket : Integer) returns String;
}
`;
  const JS = `const cds = require('@sap/cds');
const { OrchestrationClient, buildDpiMaskingProvider } = require('@sap-ai-sdk/orchestration');

const client = new OrchestrationClient({
  promptTemplating: {
    model: { name: 'gpt-4o-mini' },
    prompt: {
      template: [
        { role: 'system', content: '${SYS}' },
        { role: 'user', content: 'Subject: {{?subject}}\\nTicket: {{?text}}' }
      ]
    }
  },
  masking: {
    masking_providers: [
      buildDpiMaskingProvider({ method: 'pseudonymization', entities: ['profile-person'] })
    ]
  }
}, { resourceGroup: 'default' });

module.exports = class DeskService extends cds.ApplicationService {
  init() {
    const { Tickets } = this.entities;

    this.on('suggestReply', async req => {
      const ticket = await SELECT.one.from(Tickets).where({ ID: req.data.ticket });
      if (!ticket) return req.reject(404, \`Ticket \${req.data.ticket} not found\`);
      const { subject, text } = ticket;
      const response = await client.chatCompletion({ placeholderValues: { subject, text } });
      return response.getContent();
    });

    return super.init();
  }
};
`;
  const LOOK = 'console.log(response.getIntermediateResults().input_masking.data.masked_template);';
  const USERS = { requires: { auth: { '[development]': { users: { nina: { roles: ['TicketAgent'] }, omar: { roles: [] } } } } } };
  const SETUSERS = `npm pkg set --json cds='${JSON.stringify(USERS)}'`;
  const LOGIN = `cf login -a ${API} --sso`;
  const SETUP = `cd ${P}\ncds init ${PRJ}\ncd ${PRJ}\nnpm add @sap-ai-sdk/orchestration\nnpm install`;
  const KEY = `${LOGIN}\necho "AICORE_SERVICE_KEY=$(cf service-key aicore aicore-key | tail -n +3 | jq -c .credentials)" > .env\ncds watch`;
  const URL0 = 'http://localhost:4004/odata/v4/desk';
  const POST = (n, user, base) => `curl -X POST ${base || URL0}/suggestReply${user ? ` -u ${user}:` : ''} -H "Content-Type: application/json" -d '{"ticket":${n}}'`;
  const AISVC = '  - name: aicore\n    type: org.cloudfoundry.existing-service\n';
  const withAi = y => y.replace(/(\n {2}- name: service-desk-srv\n[\s\S]*?\n {4}requires:\n(?: {6}- name: .*\n)+)/, '$1      - name: aicore\n').replace(/\n*$/, '\n') + AISVC;
  // what "cds bind -2 aicore" saves
  const BINDING = () => JSON.stringify({ requires: { '[hybrid]': { aicore: { binding: { type: 'cf', apiEndpoint: API, org: ORG, space: 'dev', instance: 'aicore', key: 'aicore-key', resolved: false }, kind: 'aicore', vcap: { name: 'aicore' } } } } }, null, 2) + '\n';

  // puts the finished project of an earlier challenge into the dev space: 1 after C1, 2 after C2, 3 after C3, 4 with the mta.yaml of C4;
  // more = { name, cmds, files }: commands and files of a later challenge on top (js/pr-items-chal-agents.js)
  const put = async (n, more = {}) => {
    const sp = ds(); BAS.ensureFs(sp); const T = BAS.term; Object.keys(sp.fs).filter(f => f.startsWith(ROOT + '/')).forEach(f => { delete sp.fs[f]; }); BAS.capInit(sp, ROOT, PRJ);
    const W = (f, t) => BAS.fs.write(sp, `${ROOT}/${f}`, t); W('db/schema.cds', SCHEMA); W('db/data/desk-Tickets.csv', CSV); W('srv/desk-service.cds', CDS(n > 1)); W('srv/desk-service.js', JS);
    if (n < 3) { const i = inst('aicore'); const k = i && (i.keys || [])[0]; if (k) W('.env', `AICORE_SERVICE_KEY=${JSON.stringify(k.json || Cockpit.keyJson('aicore', sa(), i))}\n`); } else W('.cdsrc-private.json', BINDING());
    T.newTerm(sp, ROOT); const t = sp.terms[sp.terms.length - 1]; const cmds = ['npm add @sap-ai-sdk/orchestration', ...(n > 1 ? [SETUSERS, 'cds add xsuaa'] : []), ...(n > 3 ? ['cds add hana,mta'] : []), 'npm install', ...(more.cmds || [])];
    for (const c of cmds) { T.print(sp, t, `$ ${c}`, 'cmd'); await new Promise(r => T.sh(sp, t, c, r)); }
    if (n > 3) W('mta.yaml', withAi(sp.fs[`${ROOT}/mta.yaml`])); Object.entries(more.files || {}).forEach(([f, t1]) => W(f, t1));
    save(); PR.forceDraw(); toast(`The project ${PRJ} is ready in ${sp.name}`);
  };
  window.PR_DESK = (n, more) => { const go1 = () => { toast(`Building the project ${PRJ} …`); return put(n, more); }; if (!files(/./).length) return go1(); confirmDlg(`Replace ${PRJ}?`, `The folder ${code('~/projects/' + PRJ)} exists. Its files are replaced by the finished state of ${(more || {}).name || `C${n}`}.`, go1, 'Replace', true); };
  const skipped = n => `Skipped C${n}? ${link(`PR_DESK(${n})`, `Put its finished project there`)}.`;

  /* ---------- what the requests show ---------- */
  const TOPIC = { 1: /laptop|fan/i, 2: /password/i, 3: /printer/i }; const NAMES = /Fatima|Noor|Jonas|Weber|Mei\b|Tanaka/;
  const reqs = (x, f) => x.evs('cap-req').filter(e => e.root === ROOT && f(e)); const local = e => !e.app; const calls = e => (e.ai || []).filter(a => a.k !== 'embed');
  const nr = e => +((/"ticket":\s*"?(\d+)/.exec(e.body) || [])[1] || 0); const suggest = (x, f) => reqs(x, e => e.op === 'suggestReply' && f(e)); const tickets = (x, f) => reqs(x, e => e.m === 'GET' && /\/Tickets\b/.test(e.url) && f(e));
  const answered = e => e.st === 200 && calls(e).length > 0; const text = e => { try { return String(JSON.parse(e.res).value || ''); } catch (er) { return e.res; } };

  /* ===================== C1: an action that calls orchestration ===================== */
  const ROWS = [['Project', m(ROOT)], ['Service', `${m('DeskService')} (${m('/odata/v4/desk')}) with the entity ${m('Tickets')} and the action ${m('suggestReply(ticket)')}`]];
  PR.chal('chal-cap-action', { area: 'capagents', title: 'C1 · A CAP action that lets a model answer tickets', level: 'Intermediate', docs: [cap('guides/services/custom-actions', 'custom actions'), SDK], mins: 45, go: BASD,
    goal: `Build the CAP project ${m(PRJ)} for a help desk. Its ${m('DeskService')} lists the tickets, and the action ${m('suggestReply')} lets a model write a reply to one of them. The model must never see the name of the customer, but the reply still greets them by name.`,
    about: `The tickets, as ${code('db/data/desk-Tickets.csv')} (namespace ${code('desk')}, entity ${code('Tickets')}):${pre(CSV)}A system prompt that works:${pre(SYS)}The key of SAP AI Core goes into the file ${code('.env')} of the project, in one line: ${code('AICORE_SERVICE_KEY=')} and the JSON of the key.`,
    use: [...ROWS, ['Service key', `${m('aicore-key')} of the instance ${m('aicore')} in ${esc(L.aidev)}, as ${m('AICORE_SERVICE_KEY')} in ${m('.env')}`], ['Model', `${m('gpt-4o-mini')} through the orchestration service, resource group ${m('default')}`]],
    hints: ['The action has three parts: read the ticket, send its text with a prompt to the orchestration service, return the answer. Masking is one more module of the same request, so the handler stays short.',
      `${code('OrchestrationClient')} and ${code('buildDpiMaskingProvider')} come from ${code('@sap-ai-sdk/orchestration')}. The client gets ${code('promptTemplating')} (model and template) and ${code('masking')} with ${code('masking_providers')}. Of the two methods, only ${code('pseudonymization')} can put the name back into the reply. What the model got is in ${code('response.getIntermediateResults().input_masking')}.`,
      `Terminal of ${m(L.devSpace)}:${pre(SETUP)}${code('db/schema.cds')}:${pre(SCHEMA)}${code('srv/desk-service.cds')}:${pre(CDS())}${code('srv/desk-service.js')}:${pre(JS)}Save the tickets as ${code('db/data/desk-Tickets.csv')}. Then the key and the start (the login asks for the passcode):${pre(KEY)}In a second terminal:${pre(`curl ${URL0}/Tickets`)}${pre(POST(1))}To see what the model got, add this line in front of ${code('return response.getContent();')}:${pre(LOOK)}`],
    steps: [
      { t: 'The service lists the tickets', d: `${code('GET /odata/v4/desk/Tickets')} returns the three tickets, and ${code('suggestReply(ticket)')} is declared in the same service.`, go: BASD, ok: x => files(/\/srv\/.*\.cds$/).some(t => /\baction\s+suggestReply\s*\(\s*ticket\s*:/.test(t)) && tickets(x, e => e.st === 200 && /"ID":\s*1\b/.test(e.res)).length > 0 },
      { t: 'Two tickets, two fitting replies', d: `Call ${code('suggestReply')} for two tickets. The prompt holds the text of the ticket, so each reply is about its own problem.`, go: BASD,
        ok: x => new Set(suggest(x, answered).filter(e => TOPIC[nr(e)] && calls(e).some(a => TOPIC[nr(e)].test(a.user))).map(nr)).size >= 2 },
      { t: 'The model never sees the name, the customer does', d: `Mask the names of persons in the request. The model gets a placeholder, and the reply still starts with the real name.`, go: BASD,
        ok: x => { const e = suggest(x, y => answered(y) && NAMES.test(text(y))).pop(); return !!e && calls(e).every(a => (a.on || []).includes('masking') && /MASKED_PERSON/.test(a.masked) && !NAMES.test(a.masked)); } },
      { t: 'What did the model get instead?', d: `Print the prompt after masking on the server and look at it. It is part of the intermediate results of the response.`, go: BASD,
        ask: 'Which text stood in the place of the name?', askph: 'copy it from the log', answer: v => /masked_person(?:_\d+)?/i.test(v) || (/mask/i.test(v) ? 'Close. Copy the whole placeholder from the log.' : 'Look for it at the end of the ticket text in the log.'),
        why: () => `${code('MASKED_PERSON_1')}. The number belongs to one name, so the orchestration service can put the name back into the answer. With ${code('anonymization')} there is no number and no way back: the customer would read "Dear MASKED_PERSON".` },
      { t: 'An unknown ticket costs no tokens', d: `Ticket 99 doesn't exist. The service answers with 404 before it calls a model.`, go: BASD, ok: x => suggest(x, e => e.st === 404 && !calls(e).length).length > 0 },
      { t: 'What stays out of Git?', d: `C5 puts this project into a repository on GitHub. One file of it holds the client secret of SAP AI Core.`, go: BASD,
        ask: 'Which file holds the secret, and which file tells Git to leave it alone?', askph: 'two file names', answer: v => { const a = /\.env\b/i.test(v), b = /git\s?ignore/i.test(v); return (a && b) || (a ? 'That is the file with the secret. Which file keeps it out of Git?' : b ? 'That file keeps it out. Which file holds the secret?' : 'Look at the hidden files of the project: ls -a.'); },
        why: () => `${code('.env')} holds the key, and ${code('.gitignore')} lists ${code('.env')}. ${code('cds init')} writes that line for you. A key that was pushed once has to be deleted and created anew, because the history keeps it.` }] });

  /* ===================== C2: only ticket agents may call it ===================== */
  PR.chal('chal-cap-role', { area: 'capagents', title: 'C2 · Protect the action with a role and a scope', level: 'Intermediate', docs: [cap('guides/security/authorization', 'authorization')], mins: 25, go: BASD,
    goal: `Only employees who are signed in may read the tickets of ${m(PRJ)}, and only ticket agents may let the model write a reply, because every reply costs money. Prove it with two test users, and prepare the scope that XSUAA needs in the cloud.`,
    about: `${skipped(1)} CAP checks roles that you write into the model with ${code('@requires')}. On your computer the users are mocked: you list them with their roles in ${code('package.json')}, and the password stays empty. In the cloud the same role comes from a token of XSUAA.`,
    use: [...ROWS, ['Role', m('TicketAgent')], ['Test users', `${m('nina')} (role ${m('TicketAgent')}) and ${m('omar')} (no role), both without a password`], ['Security descriptor', m('xs-security.json')]],
    hints: [`Two annotations in the service, two users in ${code('package.json')}, and no change in the handler: CAP checks the role before your code runs.`,
      `${code("@requires: 'authenticated-user'")} stands above the service, ${code("@requires: 'TicketAgent'")} above the action. The users go to ${code('cds.requires.auth.[development].users')}. Send a user with ${code('curl -u nina:')}. ${code('cds add xsuaa')} writes the scopes of the model into ${code('xs-security.json')}.`,
      `${code('srv/desk-service.cds')}:${pre(CDS(true))}The two users:${pre(SETUSERS)}Restart ${code('cds watch')}, then in a second terminal:${pre(`curl -i ${URL0}/Tickets`)}${pre(`curl -u omar: ${URL0}/Tickets`)}${pre(POST(1, 'omar'))}${pre(POST(1, 'nina'))}The scope:${pre('cds add xsuaa\nnpm install\ncat xs-security.json')}`],
    steps: [
      { t: 'Two test users', d: `${m('nina')} has the role ${m('TicketAgent')}, ${m('omar')} has none. Both are only for development.`, go: BASD, ok: () => { const u = mock(); return !!u && roles(u.nina).includes('TicketAgent') && !!u.omar && !roles(u.omar).includes('TicketAgent'); } },
      { t: 'Nobody gets in without a user', d: `A request without a user gets 401.`, go: BASD, ok: x => reqs(x, e => local(e) && e.st === 401 && /\/desk\//.test(e.url)).length > 0 },
      { t: 'omar reads the tickets, but gets no reply', d: `The list is open to everybody who is signed in, the action answers with 403. The log shows that no model was called.`, go: BASD, ok: x => tickets(x, e => local(e) && e.user === 'omar' && e.st === 200).length > 0 && suggest(x, e => local(e) && e.user === 'omar' && e.st === 403 && !calls(e).length).length > 0 },
      { t: 'nina gets a reply', d: `The same call by a user with the role.`, go: BASD, ok: x => suggest(x, e => local(e) && e.user === 'nina' && answered(e)).length > 0 },
      { t: 'The scope for the cloud', d: `${code('xs-security.json')} has the scope ${code('$XSAPPNAME.TicketAgent')} and a role template that holds it.`, go: BASD,
        ok: () => { const o = json('xs-security.json'); return !!o && (o.scopes || []).some(s => s.name === '$XSAPPNAME.TicketAgent') && (o['role-templates'] || []).some(r => (r['scope-references'] || []).includes('$XSAPPNAME.TicketAgent')); } },
      { t: '401 or 403?', d: `In the cloud, an employee signs in and gets a valid token. Nobody gave them the role ${code('TicketAgent')}.`, go: BASD,
        ask: `Which status does ${code('suggestReply')} return?`, askph: 'a number', answer: v => /\b403\b/.test(v) && !/\b401\b/.test(v) || (/401/.test(v) ? 'CAP knows this user: the token is valid. What is missing?' : 'Which of the two answers did omar get?'),
        why: () => '403 (Forbidden): the service knows who calls, but the role is missing. 401 (Unauthorized) means that the service doesn\'t know who calls: no token, a wrong one, or an expired one.' },
      { t: 'Two names for one role', d: `A token of the deployed app lists the scope ${code('service-desk-acme!t4711.TicketAgent')}. The model says ${code("@requires: 'TicketAgent'")}.`, go: BASD,
        ask: 'Why do the two still fit together?', askph: 'one sentence', answer: v => /prefix|xs-?app-?name|remov|strip|cuts?|drops?|ignor|app(?:lication)?(?:'s)? name|before the dot|in front/i.test(v) || 'Compare the two names. What does CAP do with the part in front of the dot?',
        why: () => `The part in front of the dot is the name of the application (${code('xsappname')}). XSUAA adds it so that the scopes of two applications can't be mixed up, and CAP removes it before it compares the roles.` }] });
  const mock = () => { try { const sp = ds(); return CAP.mockUsers(CAP.conf(BAS.fs.files(sp, ROOT), ROOT, '', {}).requires.auth); } catch (e) { return null; } };
  const roles = u => !u || u === true ? [] : Array.isArray(u.roles) ? u.roles : Object.keys(u.roles || {});

  /* ===================== C3: services in the cloud, code on your computer ===================== */
  const bound = () => { const o = json('.cdsrc-private.json'); const r = (o || {}).requires || {}; return Object.values(r['[hybrid]'] || r).some(v => v && v.binding && v.binding.instance === 'aicore'); };
  PR.chal('chal-cap-hybrid', { area: 'capagents', title: 'C3 · Run on your computer with SAP AI Core in the cloud', level: 'Intermediate', docs: [cap('tools/cds-bind', 'hybrid testing')], mins: 20, go: BASD,
    goal: `The key of SAP AI Core lies in a file of ${m(PRJ)}. Get rid of it: bind the local project to the instance ${m('aicore')} in your Cloud Foundry space, so that your code still runs in the dev space and only the model calls go to the cloud.`,
    about: `${skipped(2)} ${code('cds bind')} connects a local project with service instances in the cloud. The bindings belong to a profile of their own, so that you decide at every start whether you want them.`,
    use: [...ROWS, ['Instance', `${m('aicore')} in the space ${m('dev')} of the org ${m(ORG)} (${esc(L.aidev)})`], ['Profile', m('hybrid')], ['Bindings file', m('.cdsrc-private.json')]],
    hints: ['First take the key away and see what happens. Then log on to Cloud Foundry, bind the instance, and start with the profile that has the binding.',
      `${code('cds bind -2 <instance>')} looks up the instance in the space that ${code('cf login')} selected. It saves the binding in the profile ${code('hybrid')}: ${code('cds watch --profile hybrid')}.`,
      `Stop the server and start it without the key:${pre('rm .env\ncds watch')}Call it from a second terminal and read the error:${pre(POST(1, 'nina'))}Stop the server again, bind and start:${pre(`${LOGIN}\ncds bind -2 aicore\ncds watch --profile hybrid`)}Then the same call once more. The two files to look at:${pre('cat .cdsrc-private.json\ncat .gitignore')}`],
    steps: [
      { t: 'The key is gone from the project', d: `No file ${code('.env')} with ${code('AICORE_SERVICE_KEY')} any more.`, go: BASD, ok: () => files(/\/srv\/.*\.[jt]s$/).some(t => /OrchestrationClient/.test(t)) && !files(/\/\.env$/).some(t => /AICORE_SERVICE_KEY/.test(t)) },
      { t: 'Without it, no model answers', d: `A plain ${code('cds watch')} and a call of ${code('suggestReply')}. Read what the service says about credentials.`, go: BASD, ok: x => suggest(x, e => local(e) && e.st >= 500 && !calls(e).length).length > 0 },
      { t: 'A binding instead of a key', d: `The profile ${code('hybrid')} of ${code('.cdsrc-private.json')} points to the instance ${code('aicore')}.`, go: BASD, ok: bound },
      { t: 'Your code here, the model in the cloud', d: `Started with the profile ${code('hybrid')}, the action writes replies again.`, go: BASD, ok: x => bound() && suggest(x, e => local(e) && e.profile === 'hybrid' && answered(e)).length > 0 },
      { t: 'What else moved to the cloud?', d: `Read the start of the log of ${code('cds watch --profile hybrid')}.`, go: BASD,
        ask: 'In which database are the tickets now: SQLite or SAP HANA Cloud?', askph: 'one of the two', answer: v => /sqlite|memory/i.test(v) && !/hana/i.test(v) || (/hana/i.test(v) ? 'Look at the line "connect to db" in the log.' : 'Answer with SQLite or SAP HANA Cloud.'),
        why: () => 'Still SQLite, in memory, and the users are still mocked. Only the services that you bind come from the cloud. That is the idea of hybrid: one real service at a time, the rest stays fast and local.' },
      { t: 'A colleague joins', d: `A colleague gets the project from GitHub, with their own user in your space. ${code('cds watch --profile hybrid')} tells them that the credentials are missing.`, go: BASD,
        ask: 'Which two commands do they run first?', askph: 'two commands', answer: v => { const a = /cf\s+(?:login|l)\b/i.test(v), b = /cds\s+bind/i.test(v); return (a && b) || (a ? 'Right, and then? The bindings file is in .gitignore.' : b ? 'Right, but first they need a session with Cloud Foundry.' : 'What did you do before the hybrid start worked?'); },
        why: () => `${code('cf login')} and ${code('cds bind -2 aicore')}. ${code('.cdsrc-private.json')} stays out of Git, because everybody has their own. It holds no secret, only the place where the key is: org, space, instance and key name. The key itself is read at every start, with the rights of the person who is logged on.` }] });

  /* ===================== C4: the application in Cloud Foundry ===================== */
  const HOST = 'https://acme-learning-ai-dev-dev-service-desk-srv.cfapps.eu10.hana.ondemand.com', CLOUD = `${HOST}/odata/v4/desk`;
  const rec = () => Object.values((window.BAS ? BAS.store() : { cfApps: {} }).cfApps).find(r => r.name === APP && r.org === ORG); const started = r => { const sp = r && sa().cf.spaces.find(s => s.name === r.space); const ap = sp && sp.apps.find(a => a.id === r.id); return !!ap && ap.state === 'Started'; };
  const mta = () => { try { return IS.yaml(file('mta.yaml')) || {}; } catch (e) { return {}; } };
  const agentRc = () => { const s = sa(); const i = inst(`${PRJ}-auth`); return !!i && XSUAA.grants(s, i, S.me.email).scopes.some(c => /\.TicketAgent$/.test(c)); };
  const DEPLOY = 'cds add hana,xsuaa,mta\nnpm install'; const UP = `${LOGIN}\ncds up`;
  const KEYS = `cf create-service-key ${PRJ}-auth test\ncf service-key ${PRJ}-auth test | tail -n +3 | jq .credentials > ~/auth.json\nAUTH=$(jq -r .url ~/auth.json); ID=$(jq -r .clientid ~/auth.json); SECRET=$(jq -r .clientsecret ~/auth.json)`;
  const TOKEN = user => `TOKEN=$(curl -s -X POST $AUTH/oauth/token -u "$ID:$SECRET" -d ${user ? `grant_type=password -d username=${ME} -d password=practice` : 'grant_type=client_credentials'} | jq -r .access_token)`;
  const BEARER = '-H "Authorization: Bearer $TOKEN"'; const CGET = `curl -i ${CLOUD}/Tickets`, CPOST = `curl -i -X POST ${CLOUD}/suggestReply ${BEARER} -H "Content-Type: application/json" -d '{"ticket":1}'`;
  PR.chal('chal-cap-deploy', { area: 'capagents', title: 'C4 · Deploy it to Cloud Foundry and test it with real tokens', level: 'Advanced', docs: [cap('guides/deploy/to-cf', 'deploy to Cloud Foundry')], mins: 50, go: BASD,
    goal: `Bring ${m(PRJ)} to the space ${m('dev')} as one multitarget application: the service, its tables in SAP HANA Cloud, its roles in XSUAA, and a binding to the existing instance ${m('aicore')}. Then prove that the roles hold: no token, a token without the role, and your own token with it.`,
    about: `${skipped(3)} ${code('cds add mta')} writes the deployment descriptor ${code('mta.yaml')} from the project. It can't know that your code calls SAP AI Core, so you add that part. A technical user gets a token with ${code('grant_type=client_credentials')}, a person with ${code('grant_type=password')} (fine for a test, never for an application). MyBTP takes any text as the password of ${m(ME)}: never type a real one.`,
    use: [...ROWS, ['App', `${m(APP)} in the space ${m('dev')} of ${m(ORG)}`], ['Address', m(HOST)], ['Instances', `${m(`${PRJ}-db`)} and ${m(`${PRJ}-auth`)} (new), ${m('aicore')} (exists)`], ['Role collection', m(`TicketAgent (${PRJ} ${ORG}-dev)`)], ['Service key for the test', `${m('test')} of ${m(`${PRJ}-auth`)}`]],
    hints: [`Three features of ${code('cds add')} prepare the project: the database, the roles, the deployment. Then one more resource in ${code('mta.yaml')} for the instance that exists already. After the deployment, tokens come from the URL in a service key of the XSUAA instance.`,
      `The resource type is ${code('org.cloudfoundry.existing-service')}, and the module ${code(APP)} needs it in its ${code('requires')}. ${code('cds up')} builds and deploys. A client credentials token belongs to no person, so it has no role collections. The role collection comes with the deployment: cockpit › ${m(L.aidev)} › Security › Users › ${m(ME)} › Assign Role Collection.`,
      `Prepare the project:${pre(DEPLOY)}In ${code('mta.yaml')} add ${code('- name: aicore')} to the list ${code('requires')} of the module ${code(APP)}, and at the end of ${code('resources')}:${pre(AISVC)}Deploy:${pre(UP)}No token:${pre(CGET)}A technical user:${pre(KEYS)}${pre(TOKEN())}${pre(`${CGET} ${BEARER}`)}${pre(CPOST)}Assign the role collection in the cockpit, then your own token:${pre(TOKEN(true))}${pre(CPOST)}Clean up:${pre(`cf delete-service-key ${PRJ}-auth test -f\nrm ~/auth.json`)}`],
    steps: [
      { t: 'The deployment descriptor knows SAP AI Core', d: `${code('mta.yaml')} has the service, the tables, the XSUAA instance, and ${code('aicore')} as an existing service that ${code(APP)} requires.`, go: BASD,
        ok: () => { const y = mta(); const r = y.resources || []; const a = r.find(q => q.type === 'org.cloudfoundry.existing-service' && ((q.parameters || {})['service-name'] || q.name) === 'aicore'); const s = (y.modules || []).find(q => q.name === APP); return !!a && !!s && (s.requires || []).some(q => q.name === a.name) && r.some(q => /hdi-container/.test(q.type) || (q.parameters || {})['service-plan'] === 'hdi-shared') && r.some(q => (q.parameters || {}).service === 'xsuaa'); } },
      { t: 'The app runs in Cloud Foundry', d: `${code(APP)} is started in the space ${code('dev')}, bound to its three services.`, go: BASD, ok: () => { const r = rec(); return started(r) && !!r.ai && !!r.hana && !!(r.vcap || {}).xsuaa; } },
      { t: 'No token, no tickets', d: `The address of the app answers with 401. The mocked users of your computer don't exist there.`, go: BASD, ok: x => reqs(x, e => e.app === APP && e.st === 401).length > 0 },
      { t: 'A technical user may read, but not ask the model', d: `A token from the client ID and the secret of a service key. ${code('Tickets')} answers, ${code('suggestReply')} says 403.`, go: BASD,
        ok: x => tickets(x, e => e.app === APP && e.user === 'system' && e.st === 200).length > 0 && suggest(x, e => e.app === APP && e.user === 'system' && e.st === 403).length > 0 },
      { t: 'You are a ticket agent', d: `The role collection of the deployment is assigned to ${m(ME)}.`, go: '#/cockpit/sa/sa-ai/users', ok: agentRc },
      { t: 'Your token opens the action', d: `A new token for ${m(ME)}: the model answers, and the ticket comes from SAP HANA Cloud.`, go: BASD, ok: x => suggest(x, e => e.app === APP && e.user === S.me.email && answered(e) && e.hana).length > 0 },
      { t: 'Where are the credentials now?', d: `There is no ${code('.env')} and no profile ${code('hybrid')} in the cloud, but the app reaches SAP AI Core. ${code(`cf env ${APP}`)} shows how.`, go: BASD,
        ask: 'In which environment variable does the app find the key?', askph: 'name of the variable', answer: v => /vcap_services/i.test(v) || (/vcap/i.test(v) ? 'There are two VCAP variables. Which one lists the services?' : 'Look at the output of cf env: the system-provided variables.'),
        why: () => `${code('VCAP_SERVICES')}. Every binding of the app adds an entry with the credentials. Cloud Foundry fills the variable at the start, so nobody has to copy a key.` },
      { t: 'No key is left behind', d: `The service key for the test is deleted. With its client secret, everybody could get tokens for your app.`, go: BASD, ok: x => { const i = inst(`${PRJ}-auth`); return !!i && !(i.keys || []).length && x.did('xs-token', e => e.inst === i.name); } }] });

  /* ===================== C5: SAP Continuous Integration and Delivery ===================== */
  const GHU = 'practice-learner', GURL = `https://github.com/${GHU}/${PRJ}`, JOB = `${PRJ}-main`, SAC = p => `#/cockpit/sa/sa-ai/${p}`;
  const TEST = `const cds = require('@sap/cds');
const { GET, POST, expect, defaults } = cds.test(__dirname + '/..');
defaults.path = '/odata/v4/desk';
const nina = { auth: { username: 'nina' } }, omar = { auth: { username: 'omar' } };

describe('DeskService', () => {
  it('lists the tickets for a user who is signed in', async () => {
    const { data } = await GET('Tickets', omar);
    expect(data.value).to.have.length(3);
  });
  it('refuses a caller without a user', async () => {
    await expect(POST('suggestReply', { ticket: 1 })).to.be.rejectedWith('401');
  });
  it('refuses a user without the role TicketAgent', async () => {
    await expect(POST('suggestReply', { ticket: 1 }, omar)).to.be.rejectedWith('403');
  });
  it('says 404 for an unknown ticket', async () => {
    await expect(POST('suggestReply', { ticket: 99 }, nina)).to.be.rejectedWith('404');
  });
});
`;
  const TESTSET = 'npm add -D @cap-js/cds-test\nnpm pkg set scripts.test="cds test"', PUSH1 = `git init -b main\ngit add .\ngit status --short\ngit commit -m "Service desk with tests"\ngit remote add origin ${GURL}.git\ngit push -u origin main`;
  const CHANGE = `sed -i 's/At most 60 words/At most 40 words/' srv/desk-service.js\ngit commit -am "Shorter replies"\ngit push`, BREAK = `sed -i "/@requires: 'TicketAgent'/d" srv/desk-service.cds\ngit commit -am "Simplify the service"\ngit push`, REPAIR = 'git revert --no-edit HEAD\ngit push';
  const T0 = { creds: [], repos: [], jobs: [] }; const ci = () => { const s = sa(); return window.CICD && s && S.cicd ? CICD.T(s) : T0; };
  const ghr = () => { const k = Object.keys((typeof S !== 'undefined' && S.gh) || {}).find(q => q.endsWith('/' + PRJ)); return k ? S.gh[k] : null; };
  const crepo = () => ci().repos.find(r => { const g = ghr(); return !!g && GH.key(r.url) === GH.key(g.url); }); const cjob = () => { const r = crepo(); return r && ci().jobs.find(j => j.repo === r.id); };
  const builds = () => ((cjob() || {}).builds || []).slice().sort((a, b) => a.n - b.n); const live = b => { const r = rec(); return !!r && !!b && r.commit === b.commit; };
  const redTest = () => builds().find(b => b.st === 'error' && b.stages.some(q => q.k === 'tests' && q.st === 'ERROR')); const stageOn = j => (j.mode === 'editor' ? !!(j.st.tests.s || {}).npm && ((j.st.release.s || {}).cfDeploy || {}).space === 'dev' : builds().some(b => ['tests', 'release'].every(k => b.stages.some(q => q.k === k && q.st === 'SUCCESS'))));
  PR.chal('chal-cap-cicd', { area: 'capagents', title: 'C5 · Test and deploy on every push', level: 'Advanced', docs: [{ t: 'SAP tutorial, a CAP project in SAP Continuous Integration and Delivery', url: 'https://developers.sap.com/tutorials/cicd-start-cap.html' }, cap('node.js/cds-test', 'tests with cds.test')], mins: 75, go: BASD,
    goal: `From now on nobody deploys ${m(PRJ)} by hand. Every push to the branch ${m('main')} starts SAP Continuous Integration and Delivery: it runs your tests, builds the archive and deploys it to the space ${m('dev')}. A commit that opens the action to everybody must never get there.`,
    about: `${skipped(4)} The service starts a job when GitHub tells it about a push (a webhook). It needs two credentials: one to read your private repository, one to deploy. The GitHub of MyBTP is a practice copy: its tokens work only here, and it never needs a real password or token.`,
    use: [...ROWS, ['GitHub user', m(GHU)], ['Repository', `${m(GURL)}, private`], ['Tests', `${m('test/desk.test.js')}, started with ${m('npm test')}`], ['Service', `${m('Continuous Integration & Delivery')}, plan ${m('default')}, in ${esc(L.aidev)}`], ['Credentials', `${m('github')} (user ${m(GHU)}, a token of GitHub as password) and ${m('cfdeploy')} (user ${m(ME)}, any text as password)`], ['Job', `${m(JOB)} for the branch ${m('main')}, pipeline ${m('Cloud Foundry Environment')}`], ['Target', `${m(API)}, org ${m(ORG)}, space ${m('dev')}`]],
    hints: [`Start at home: tests that pass on your computer, then a repository. The CI/CD service comes last, and in this order: credentials, repository with webhook, job. The tests don't need a model, because the interesting cases end before one is called.`,
      `${code('cds.test()')} of the package ${code('@cap-js/cds-test')} starts the service and gives you ${code('GET')} and ${code('POST')}. The token comes from the page Personal Access Tokens and needs the scope ${code('repo')} (the real GitHub has that page under Settings › Developer settings). In the job, the stage Additional Unit Tests runs the npm script ${code('test')}, and the stage Release has the step Deploy to Cloud Foundry Space. The address for the webhook is in the repository of the CI/CD service: Webhook Data.`,
      `<b>Tests.</b>${pre(TESTSET)}${code('test/desk.test.js')}:${pre(TEST)}${pre('npm test')}
      <b>Repository.</b> ${goTo('#/github/new', 'GitHub › New Repository')}: ${m(PRJ)}, Private, no README. Then:${pre(PUSH1)}
      <b>Token.</b> ${goTo('#/github/tokens', 'GitHub › Personal Access Tokens')} › Generate New Token, scope ${code('repo')}. Copy it at once: it is shown only here.<br>
      <b>Service.</b> Cockpit › ${m(L.aidev)} › ${goTo(SAC('entitlements'), 'Entitlements')}: add ${code('Continuous Integration & Delivery')}, plan ${code('default')} (Application). ${goTo(SAC('instances'), 'Instances and Subscriptions')} › Create: the same plan. ${goTo(SAC('users'), 'Users')} › ${m(ME)}: assign ${code('CICD Service Administrator')}.<br>
      <b>In the service.</b> ${goTo('#/cicd/credentials', 'Credentials')}: ${code('github')} and ${code('cfdeploy')}, both Basic Authentication. ${goTo('#/cicd/repositories', 'Repositories')}: ${m(PRJ)}, clone URL ${pre(GURL + '.git')}with the credentials ${code('github')} and a webhook event receiver for GitHub; let the service generate the webhook secret. Open Webhook Data and copy the payload URL and the secret to GitHub › ${m(PRJ)} › Settings › Webhooks, content type ${code('application/json')}.<br>
      <b>Job.</b> ${goTo('#/cicd/jobs', 'Jobs')}: ${code(JOB)}, branch ${code('main')}, Cloud Foundry Environment, Job Editor. Build with ${code('mta')}, Additional Unit Tests with the npm script ${code('test')}, Release with Deploy to Cloud Foundry Space (org ${code(ORG)}, space ${code('dev')}, credentials ${code('cfdeploy')}).<br>
      <b>A good commit, a bad one, the repair.</b> Wait for the build after each push:${pre(CHANGE)}${pre(BREAK)}${pre(REPAIR)}`],
    steps: [
      { t: 'Tests that guard the roles', d: `At least four tests pass with ${code('npm test')}: the list for a signed-in user, 401 without a user, 403 without the role, 404 for an unknown ticket.`, go: BASD,
        ok: x => { const t = files(/\/tests?\/.*\.[jt]s$|\.test\.[jt]s$/).join('\n'); return /401/.test(t) && /403/.test(t) && /404/.test(t) && !!((json('package.json') || {}).scripts || {}).test && x.evs('test-run').some(e => e.root === ROOT && e.pass >= 4 && !e.fail); } },
      { t: 'A private repository without a secret', d: `The project is on GitHub, with ${code('mta.yaml')} and the tests. No file of it holds a key.`, go: BASD, ok: () => { const r = ghr(); const k = Object.keys((r || {}).files || {}); return !!r && !!r.priv && k.includes('mta.yaml') && k.some(q => /test/.test(q) && /\.[jt]s$/.test(q)) && !k.some(q => /(^|\/)\.env$/.test(q)) && !GH.secrets(r.files).length; } },
      { t: 'The CI/CD service is ready', d: `${m(L.aidev)} has a subscription to ${m('Continuous Integration & Delivery')}, and ${m(ME)} is its administrator.`, go: SAC('entitlements'), ok: () => !!window.CICD && !!CICD.plan(sa()) && CICD.role(sa()) === 'admin' },
      { t: 'Two credentials', d: `One reads the repository on GitHub, the other one deploys to Cloud Foundry.`, go: '#/cicd/credentials', ok: () => { const c = ci().creds; const g = ghr(); return !!g && c.some(q => q.type === 'basic' && String(q.v.user).toLowerCase() === g.owner.toLowerCase()) && c.some(q => ['basic', 'basicIdp', 'certIdp'].includes(q.type) && String(q.v.user || q.v.email || '').toLowerCase() === S.me.email); } },
      { t: 'GitHub can reach the service', d: `The repository in the CI/CD service has a webhook event receiver, and the webhook at GitHub shows a green check for its first ping.`, go: '#/cicd/repositories', ok: () => { const r = crepo(); const g = ghr(); return !!r && !!r.hook && (g.hooks || []).some(h => h.url === CICD.payloadUrl(sa(), r) && (h.dl || []).some(q => q.code >= 200 && q.code < 300)); } },
      { t: 'A job for the branch main', d: `Active, with the stages Build, Additional Unit Tests and Release to the space ${code('dev')}.`, go: '#/cicd/jobs', ok: () => { const j = cjob(); return !!j && j.on && /^main$/.test(j.branch) && j.pipe === 'cf' && stageOn(j); } },
      { t: 'You push, the service deploys', d: `Change the wording of the system prompt and push it. The webhook starts the build, and the app runs your commit.`, go: '#/cicd/jobs', ok: () => builds().some(b => b.by === 'webhook' && b.st === 'success' && b.deployed && live(b)) },
      { t: 'A careless commit stops half way', d: `Remove the role from the action, as if it happened by mistake, and push. The build turns red, and the app still runs the commit before.`, go: '#/cicd/jobs', ok: () => { const b = redTest(); return !!b && !!rec() && !live(b) && builds().some(q => q.n < b.n && live(q)); } },
      { t: 'What stopped it?', d: `Open the red build and look at its stages.`, go: '#/cicd/jobs',
        ask: 'Which stage failed?', askph: 'name of the stage', answer: v => /unit\s*test|additional/i.test(v) || (/build/i.test(v) ? 'The build was fine: the project still compiles. Look one stage further.' : 'Open the build: every stage has its own tile.'),
        why: () => { const b = redTest(); return `Additional Unit Tests${b ? ` (build ${b.n})` : ''}. A missing role is no error for the compiler, only your test knows that ${code('omar')} must get 403. The stage Release never started, so the space ${code('dev')} still has the good version.`; } },
      { t: 'Green again', d: `Take the commit back with ${code('git revert')} and push. The next build deploys, and the role is back.`, go: BASD, ok: () => { const b = redTest(); const l = builds().pop(); return !!b && !!l && l.n > b.n && l.st === 'success' && live(l); } },
      { t: 'Whose user deploys?', d: `${code('cfdeploy')} holds the password of one person. Imagine that this person leaves the company.`, go: '#/cicd/credentials',
        ask: 'What does a real project use for the deployment instead of a personal user?', askph: 'one or two words', answer: v => /techn|service (?:user|account)|robot|bot\b|system user|functional user/i.test(v) || 'Think of a user that belongs to no person.',
        why: () => 'A technical user, with only the rights that it needs: Space Developer in the target space. SAP also recommends to rotate such credentials. With a personal user, every deployment stops when the password changes or the person leaves.' }] });

  PR.KC = { build: put, API, ORG, ME, LOGIN, PRJ, ROWS, cap, skipped, ds, files, ROOT, CSV, SYS, SCHEMA, CDS, JS, LOOK, SETUSERS, SETUP, KEY, POST, AISVC, withAi, DEPLOY, KEYS, TOKEN, CGET, CPOST, BEARER, CLOUD, APP, TEST, TESTSET, PUSH1, CHANGE, BREAK, REPAIR, GURL, JOB };
})();
