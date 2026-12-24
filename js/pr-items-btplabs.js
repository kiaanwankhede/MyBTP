/* Practice: labs 7, 8 and 10 of the MyNotes "SAP BTP" book (chapter 13, Labs), area 'btplab'. The other labs are
   left out on purpose: 2 and 5 are paper exercises, 3, 4 and 6 repeat the setup tutorials, 9 is global-account admin.
   MyBTP uses the seeded subaccount AI-Dev instead of a trial subaccount and lab-dev, and SAP AI Launchpad (subscribed
   there) instead of Cloud Transport Management. Checks read the btp CLI (btp-cli.js), cf (cf-more.js), the Cloud
   Identity Services console and private-window logon (ias.js) events and the saved cockpit model. */
'use strict';
(function () {
  if (!window.PR) return;
  const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const NOTES = 'https://kiaanwankhede.github.io/MyNotes/#sap-btp-labs';
  const BOOK = { t: 'SAP BTP book, chapter 13 (Labs)', url: NOTES };
  const SA = 'AI-Dev'; const RC = 'Lab_Viewers'; const ROLE = 'ailaunchpad_genai_experimenter'; const USER2 = 'colleague@example.com';
  const TEN = 'acme.accounts.example.com'; const TUSER = 'lab.user@example.com'; const TRUST = 'lab-trust';
  const sa = () => (typeof S !== 'undefined' && S && S.subaccounts || []).find(s => s.name === SA) || {};
  const rc = () => (sa().rcs || []).find(r => r.name === RC);
  const users = () => sa().users || [];
  const trust = () => (sa().trust || []).find(t => t.name === TRUST && t.tenant === TEN && t.status === 'Active');
  const spaces = () => ((typeof S !== 'undefined' && S.build && S.build.devSpaces) || []);
  const file = (re, f) => spaces().some(sp => Object.entries(sp.fs || {}).some(([p, c]) => re.test(p) && (!f || f(String(c)))));
  const cfSpace = n => ((sa().cf || {}).spaces || []).find(s => s.name === n);
  const app = () => { const s = cfSpace('lab-dev'); return s && s.apps.find(a => a.name === 'hello-btp'); };
  const rec = () => { const a = app(); return a && S.bas && S.bas.cfApps && S.bas.cfApps[a.id]; };
  const xs = () => (sa().insts || []).find(i => i.name === 'lab-xsuaa' && i.svc === 'xsuaa');
  const btp = (x, op, f) => x.did('btp', e => e.op === op && (!f || f(e)));
  const BAS = '#/bas/manager'; const SEC = p => `#/cockpit/sa/sa-ai/${p}`;
  PR.USE_AREA.btplab = [['Subaccount', `${m(SA)} (seeded; it has Cloud Foundry org ${m('acme-learning_ai-dev')} and an SAP AI Launchpad subscription). The book uses a trial subaccount and ${m('lab-dev')}; MyBTP keeps your own practice subaccounts untouched.`],
    ['Terminal', `${m('MyDevSpace')} in SAP Business Application Studio: Terminal › New Terminal. It has the ${m('btp')} and ${m('cf')} command line tools.`], ['Book', `<a href="${NOTES}" target="_blank" rel="noopener">MyNotes › SAP BTP › Labs</a>`]];
  const S_LOGIN = { t: 'Log in with the btp CLI and target AI-Dev', d: `In the terminal: ${code('btp login --sso')}, then ${code('btp list accounts/subaccount')}, copy the ID of ${m(SA)} and run ${code('btp target --subaccount <AI-Dev ID>')}.`, go: BAS,
    ok: x => btp(x, 'login') && btp(x, 'target', e => e.sa === SA) };

  PR.chal('btp-lab7', { area: 'btplab', title: 'Lab 7 · Build a role collection from one role', level: 'Foundational', book: BOOK, mins: 20,
    goal: `Wrap one role in your own role collection ${RC} and give it to a second user, with the btp CLI.`,
    about: `Chapter 7.3's rule in practice: roles are never assigned directly, only role collections. The role is ${code(ROLE)} of SAP AI Launchpad (it lets a user use the generative AI hub). The second user is ${code(USER2)} in the default identity provider; lab 10 reuses ${RC}.`,
    use: [['Role collection', m(RC)], ['Role', `${m(ROLE)} (application ${m('ai-launchpad!t544')})`], ['Second user', m(USER2)]],
    hints: [`${code('btp list security/role --subaccount <ID>')} prints role name, role template and application ID: all three go into ${code('btp add security/role')}.`, `${code('btp assign security/role-collection')} creates the user if it is missing (--create-user-if-missing is on by default).`],
    steps: [S_LOGIN,
      { t: 'Find the role to wrap', d: `${code('btp list security/role --subaccount <AI-Dev ID>')}. Note the role template and application ID of ${m(ROLE)}.`, go: BAS, ok: x => btp(x, 'list-role', e => e.sa === SA) },
      { t: `Create the role collection ${RC}`, d: pre(`btp create security/role-collection "${RC}" --description "Generative AI hub users" --subaccount <AI-Dev ID>`), go: BAS, ok: () => !!rc() },
      { t: 'Add the one role to it', d: pre(`btp add security/role "${ROLE}" --to-role-collection "${RC}" \\\n  --of-app "ai-launchpad!t544" --of-role-template "${ROLE}" --subaccount <AI-Dev ID>`), go: BAS, ok: () => !!rc() && rc().roles.includes(ROLE) },
      { t: 'Give it to the second user', d: `${code(`btp assign security/role-collection "${RC}" --to-user ${USER2} --subaccount <AI-Dev ID>`)}, then check with ${code(`btp get security/user ${USER2} --subaccount <AI-Dev ID>`)}.`, go: BAS,
        ok: x => users().some(u => u.email === USER2 && (u.origin || 'sap.default') === 'sap.default' && u.rcs.includes(RC)) && btp(x, 'get-user', e => e.user === USER2) },
      { t: 'See it in the cockpit', d: `Open ${m(SA)} › Security › Users: ${m(USER2)} has ${m(RC)}; Role Collections › ${m(RC)} shows the role.`, go: SEC('users'), ok: x => x.visited(/^#\/cockpit\/sa\/sa-ai\/(users|rc)/) },
    ] });

  PR.chal('btp-lab8', { area: 'btplab', title: 'Lab 8 · Push a small app and bind XSUAA with the cf CLI', level: 'Foundational', book: BOOK, mins: 30,
    goal: 'A space, a running Node.js app, and an XSUAA instance bound to it, all from the command line. The page reads "Bound services: xsuaa".',
    about: `The app is two files in ${code('~/projects/hello-btp')}: ${code('package.json')} and ${code('server.js')} (it prints only the names of the bound services, never their credentials). Cloud Foundry org ${code('acme-learning_ai-dev')} of ${SA}, new space ${code('lab-dev')}.`,
    use: [['Folder', m('~/projects/hello-btp')], ['Files', '<a href="practice/btp-labs/hello-btp/package.json" download>package.json</a>, <a href="practice/btp-labs/hello-btp/server.js" download>server.js</a> (or type them from the book)'], ['Cloud Foundry', `API ${m('https://api.cf.eu10-004.hana.ondemand.com')}, org ${m('acme-learning_ai-dev')}, space ${m('lab-dev')}`], ['App and instance', `${m('hello-btp')}, XSUAA instance ${m('lab-xsuaa')} (plan application)`]],
    hints: ['An app reads its bindings only when it starts: after cf bind-service comes cf restage. (cf env shows the new binding at once, the running app does not know it yet.)', 'cf env hello-btp prints the XSUAA client secret: never paste it anywhere.'],
    steps: [
      { t: 'Write the app', d: `In ${m('MyDevSpace')}: ${code('mkdir -p ~/projects/hello-btp')}, then create ${code('package.json')} (start script ${code('node server.js')}) and ${code('server.js')} from the files above.`, go: BAS,
        ok: () => file(/\/projects\/hello-btp\/server\.js$/, c => /createServer/.test(c) && /VCAP_SERVICES/.test(c)) && file(/\/projects\/hello-btp\/package\.json$/, c => /"start"\s*:\s*"node server\.js"/.test(c)) },
      { t: 'Try it locally', d: `${code('cd ~/projects/hello-btp && npm start')}, then open ${code('http://localhost:8080')} (the link in the terminal, or curl it from a second terminal). It says "Bound services: none". Ctrl+C stops it.`, go: BAS, ok: x => x.did('node-listen', e => !e.cf && e.port === 8080) },
      { t: 'Log in to Cloud Foundry and create the space', d: pre('cf login -a https://api.cf.eu10-004.hana.ondemand.com --sso\ncf create-space lab-dev\ncf target -s lab-dev'), go: BAS, ok: () => !!cfSpace('lab-dev') && spaces().some(sp => sp.cf && sp.cf.space === 'lab-dev') },
      { t: 'Push the app', d: `From inside ${code('hello-btp')}: ${code('cf push hello-btp -m 128M --random-route')}, then ${code('cf app hello-btp')} for its state and route.`, go: BAS, ok: () => !!app() && app().state === 'Started' && !!rec() && rec().kind === 'node' },
      { t: 'Create an XSUAA instance, bind it and restage', d: pre('cf create-service xsuaa application lab-xsuaa\ncf bind-service hello-btp lab-xsuaa\ncf restage hello-btp'), go: BAS,
        ok: () => !!xs() && (xs().bindings || []).some(b => b.app === 'hello-btp') && !!rec() && !!(rec().vcap || {}).xsuaa },
      { t: 'Open the route', d: `Open the route from ${code('cf app hello-btp')} (curl https://<route>). The page reads "Bound services: xsuaa", and ${code('cf services')} shows lab-xsuaa bound to hello-btp.`, go: BAS, ok: x => x.did('cf-app', e => e.app === 'hello-btp' && /xsuaa/.test(e.body || '')) },
      { t: 'Clean up', d: pre('cf delete hello-btp -r -f\ncf delete-service lab-xsuaa -f\ncf delete-space lab-dev -f'), go: BAS, ok: x => x.did('cf', e => e.op === 'delete-space' && e.space === 'lab-dev') && !cfSpace('lab-dev') && !xs() },
    ] });

  PR.chal('btp-lab10', { area: 'btplab', title: 'Lab 10 · Trust a tenant from the CLI, and find the shadow user', level: 'Intermediate', book: BOOK, mins: 40,
    goal: `Trust between ${SA} and your Cloud Identity Services tenant, a tenant user in ${RC}, a logon as that user, and the shadow user BTP keeps for them.`,
    about: `Needs lab 7 (${RC} in ${SA}). The tenant is ${code(TEN)} (System Landscape of the global account; MyBTP has no trial tenant sign-up). The app to log on to is SAP AI Launchpad in ${SA}, opened in a private window so your own session stays as it is.`,
    use: [['Tenant', `${m(TEN)}: admin console in the product switcher › Cloud Identity Services`], ['Trust', `${m(TRUST)} (origin: printed by btp create security/trust)`], ['Tenant user', `${m(TUSER)}, activated with a password you choose`], ['Private window', `<a href="#/logon?sa=sa-ai&app=ai-launchpad&reset=1">SAP AI Launchpad of ${esc(SA)} in a private window</a>`]],
    hints: ['A trust in a subaccount is for application users; platform users are trusted at global account level.', 'With --of-idp the user is a different user from the same e-mail in the default identity provider.', 'No link for the tenant on the logon page? Tick Available for User Logon on the trust in the cockpit.'],
    steps: [
      { t: 'Open your tenant\'s admin console', d: `Product switcher › <b>Cloud Identity Services</b> (tenant ${m(TEN)}). You are its administrator.`, go: '#/ias', ok: x => x.did('ias', e => e.op === 'open' && e.tenant === TEN) },
      S_LOGIN,
      { t: 'Create the trust', d: pre(`btp list security/available-idp\nbtp create security/trust --idp ${TEN} --subaccount <AI-Dev ID> --name ${TRUST}\nbtp list security/trust --subaccount <AI-Dev ID>      # copy the origin of ${TRUST}`), go: BAS, ok: () => !!trust() },
      { t: 'Create a user in the tenant', d: `Admin console › User Management › <b>Add</b>: e-mail ${m(TUSER)}, last name Lab. Either set an initial password, or send the activation e-mail and use <b>Open Activation E-Mail</b> to set one. The status must be Active.`, go: '#/ias',
        ok: () => { const D = (typeof S !== 'undefined' && S.ias && S.ias[TEN]) || { users: [] }; return D.users.some(u => u.email.toLowerCase() === TUSER && u.status === 'Active'); } },
      { t: `Give the tenant user ${RC}`, d: pre(`btp assign security/role-collection "${RC}" --to-user ${TUSER} --of-idp <origin> --subaccount <AI-Dev ID>\nbtp get security/user ${TUSER} --of-idp <origin> --subaccount <AI-Dev ID>`), go: BAS,
        ok: () => { const t = trust(); return !!t && users().some(u => u.email.toLowerCase() === TUSER && u.origin === t.origin && u.rcs.includes(RC)); } },
      { t: 'Log on as the tenant user', d: `Open <a href="#/logon?sa=sa-ai&app=ai-launchpad&reset=1">SAP AI Launchpad in a private window</a>, choose the link of ${m(TRUST)} and sign in as ${m(TUSER)}. The app opens with ${m(ROLE)}.`, go: '#/logon?sa=sa-ai&app=ai-launchpad&reset=1',
        ok: x => x.did('logon', e => e.sa === SA && e.email.toLowerCase() === TUSER && e.granted) },
      { t: 'Find the shadow user', d: `${m(SA)} › Security › Users lists ${m(TUSER)} with ${m(TRUST)} as its identity provider.`, go: SEC('users'), ok: x => x.visited(/^#\/cockpit\/sa\/sa-ai\/users/) && !!trust() },
      { t: 'Clean up', d: `${code(`btp delete security/trust <origin> --subaccount <AI-Dev ID>`)} (it removes the shadow user too), then delete ${m(TUSER)} in the tenant's User Management. Keep ${m(RC)} if you like.`, go: BAS,
        ok: x => btp(x, 'delete-trust', e => e.sa === SA) && !trust() && x.did('ias', e => e.op === 'delete-user' && e.email.toLowerCase() === TUSER) },
    ] });
})();
