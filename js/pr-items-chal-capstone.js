/* Practice challenges, the capstones of the plan "SAP GenAI developer plan for MyBTP" (area 'capstone'). Each one joins several
   tracks into one job as it comes up at work, and builds on the projects of the earlier challenges.
   Capstone 1: the project robot-help of K5 answers on the computer of its developer. Now service technicians use it, so it has to
   run in Cloud Foundry, for two kinds of callers, with an answer for every question of the test and without a name in a prompt.
   Its texts come from another system every night, and its instructions from the Prompt Registry.
   Checks read the project files, the events 'cap-req' (requests to a CAP service with the user, the status, the calls to SAP AI
   Core and what a model got), the deployed app with its log (BAS.store().cfApps), the tables of the HDI container and the
   templates of the Prompt Registry.
   Sources: capire (actions, pseudo roles, cds build, deploy to Cloud Foundry), SAP Cloud SDK for AI (chat completion with a
   template reference, embeddings with data masking), SAP Help (Prompt Registry, data masking, XSUAA). */
'use strict';
(function () {
  if (!window.PR || !PR.K) return;
  const L = PR.L; const m = PR.m; const code = t => `<span class="mono">${esc(t)}</span>`; const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`; const prog = t => `<pre class="pr-pre pr-code">${esc(t)}</pre>`;
  const list = (...a) => `<ol>${a.map(x => `<li>${x}</li>`).join('')}</ol>`; const bullets = (...a) => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const BASD = '#/bas/manager'; const link = (fn, t) => `<a href="#" onclick="${fn};return false">${t}</a>`; const goTo = (h, t) => `<a href="${h}">${t}</a>`;
  const cap = (p, t) => ({ t: `CAP documentation, ${t}`, url: `https://cap.cloud.sap/docs/${p}` });

  /* ---------- the project and its places ---------- */
  const PRJ = 'robot-help', ROOT = PR.K.ROOT, APP = `${PRJ}-srv`, API = 'https://api.cf.eu10-004.hana.ondemand.com', ORG = 'acme-learning_ai-dev', ME = 'learner@example.com';
  const SVC = `https://acme-learning-ai-dev-dev-${APP}.cfapps.eu10.hana.ondemand.com/odata/v4/help`; const TPL = { scenario: PRJ, name: 'robot-answer', version: '1.0.0' }; const PHONE = '0800 555 0147'; const DOCKEY = 'docs-nightly';
  const ds = () => ((S.build || {}).devSpaces || []).find(s => s.name === L.devSpace) || ((S.build || {}).devSpaces || [])[0];
  const projFiles = () => { const sp = ds(); return sp && sp.fs ? Object.fromEntries(Object.entries(sp.fs).filter(([k]) => k.startsWith(ROOT + '/') && !/node_modules|\/gen\/|\/mta_archives\//.test(k))) : {}; };
  const sa = () => S.subaccounts.find(s => s.id === 'sa-ai') || S.subaccounts.find(s => s.name === L.aidev); const inst = n => ((sa() || {}).insts || []).find(i => i.name === n);

  /* ---------- the two files of the documentation team ---------- */
  const P2 = 'RX-200', P5 = 'RX-500', P7 = 'RX-700';
  const TEXTS = [
    [P2, 'data-sheet', 'One battery charge lasts 6 hours. Charging takes 90 minutes.'], [P2, 'data-sheet', 'The gripper lifts up to 2 kg.'],
    [P2, 'manual', 'Press the green button for three seconds to start the robot.'], [P2, 'manual', 'After an emergency stop, turn the red button to the right to release the robot.'],
    [P2, 'manual', 'Clean the camera every week with a dry cloth. Do not use alcohol.'], [P2, 'error-codes', 'Error E07 means that the camera sees nothing. Check the lens and restart the robot.'],
    [P5, 'data-sheet', 'One battery charge lasts 10 hours. Charging takes 5 hours.'], [P5, 'data-sheet', 'The gripper lifts up to 12 kg.'],
    [P5, 'manual', 'Turn the key and wait until the blue light stops flashing to start the robot.'], [P5, 'manual', 'After an emergency stop, enter the code F7 to release the robot.'],
    [P5, 'manual', 'Change the oil of the lifting fork after 500 operating hours.'], [P5, 'error-codes', 'Error E12 means that the lifting fork is blocked. Remove the load by hand.'],
    [P7, 'data-sheet', 'One battery charge lasts 14 hours. Charging takes 3 hours.'], [P7, 'data-sheet', 'The fork lifts up to 800 kg.'],
    [P7, 'manual', 'Log on with your badge to start the robot. The cameras need two minutes.'], [P7, 'manual', 'After an emergency stop, only a technician with the service key can release the robot.'],
    [P7, 'error-codes', 'Error E31 means that a camera is not ready. Log off and on again.'],
    ['', 'safety-sheet', 'Switch the robot off before you open the battery cover.'], ['', 'safety-sheet', 'Keep a distance of two meters while the gripper or the fork moves.'],
    ['', 'safety-sheet', 'Send old batteries back to Acme Robotics. They must not go into the waste.']].map(([product, s, text]) => ({ product, source: product ? `${product.toLowerCase()}-${s}` : s, text }));
  // a question, how somebody wrote the robot, the words of a right answer (null: the documentation has none) and the text that holds it
  const QUESTIONS = [
    ['RX-200', 'How long does one battery charge last?', '6 hours', 'rx-200-data-sheet'], ['RX-500', 'How long does one battery charge last?', '10 hours', 'rx-500-data-sheet'],
    ['rx 500', 'What does error E12 mean?', 'lifting fork is blocked', 'rx-500-error-codes'], ['RX200', 'How do I clean the camera?', 'dry cloth', 'rx-200-manual'],
    ['RX-700', 'How do I release the robot after an emergency stop?', 'service key', 'rx-700-manual'], ['RX-200', 'What do I do before I open the battery cover?', 'Switch the robot off', 'safety-sheet'],
    ['RX-500', 'Where do I send old batteries?', 'Acme Robotics', 'safety-sheet'], ['RX-200', 'What does a new gripper cost?', null],
    ['RX-900', 'How long does one battery charge last?', null], ['RX-700', 'Can the robot drive on snow?', null],
    ['RX-500', 'When do I change the oil of the lifting fork?', '500 operating hours', 'rx-500-manual'], ['RX-700', 'How long does charging the battery take?', '3 hours', 'rx-700-data-sheet']].map(([product, question, expect, src]) => ({ product, question, expect, src }));
  const rows = l => l.map(r => '  ' + JSON.stringify(r).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, '{ ').replace(/\}$/, ' }')).join(',\n');
  const TEXTF = `{ "parts": [\n${rows(TEXTS)}\n] }\n`; const QF = `[\n${rows(QUESTIONS.map(({ product, question, expect }) => ({ product, question, expect })))}\n]\n`; const F = { 'content/service-texts.json': TEXTF, 'test/questions.json': QF };
  const NAMED = { product: 'RX-500', question: 'Fatima Noor asks: how long does one battery charge last?' }; const PERSON = /Fatima|Noor/;

  /* ---------- the solution ---------- */
  const CDS = `using { robots } from '../db/schema';

@requires: 'authenticated-user'
service HelpService {
  type Part {
    product : String(20);
    source  : String(100);
    text    : LargeString;
  }
  type Answer {
    answer  : LargeString;
    sources : array of String;
  }

  @requires: 'system-user'
  action loadParts(parts : many Part) returns Integer;

  @requires: 'Technician'
  action ask(product : String, question : String) returns Answer;
}
`;
  const JS = `const cds = require('@sap/cds');
const { OrchestrationClient, OrchestrationEmbeddingClient, buildDpiMaskingProvider } =
  require('@sap-ai-sdk/orchestration');

// a model gets placeholders instead of names, mail addresses and phone numbers
const masking = {
  masking_providers: [
    buildDpiMaskingProvider({
      method: 'pseudonymization',
      entities: ['profile-person', 'profile-email', 'profile-phone']
    })
  ]
};
const embedder = new OrchestrationEmbeddingClient(
  { embeddings: { model: { name: 'text-embedding-3-small' } }, masking },
  { resourceGroup: 'default' }
);
// the instructions are in the Prompt Registry
const template_ref = { scenario: '${TPL.scenario}', name: '${TPL.name}', version: '${TPL.version}' };
const chat = new OrchestrationClient(
  { promptTemplating: { model: { name: 'gpt-4o-mini' }, prompt: { template_ref } }, masking },
  { resourceGroup: 'default' }
);

const LIMIT = 0.4; // texts with a lower score have nothing to do with the question
const NOTHING = { answer: 'I do not know. The documentation has nothing about this.', sources: [] };

// RX-500, rx 500 and RX500 are the same robot
const robot = name =>
  String(name).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^RX/, 'RX-');
const same = (a, b) => a.product === b.product && a.source === b.source && a.text === b.text;

module.exports = class HelpService extends cds.ApplicationService {
  init() {
    const Parts = 'robots.Parts';

    // only new and changed texts get a vector, texts that are not delivered any more go
    this.on('loadParts', async req => {
      const { parts } = req.data;
      const stored = await SELECT.from(Parts).columns('ID', 'product', 'source', 'text');
      const gone = stored.filter(s => !parts.some(p => same(p, s))).map(s => s.ID);
      const fresh = parts.filter(p => !stored.some(s => same(p, s)));
      if (gone.length) await DELETE.from(Parts).where({ ID: { in: gone } });
      if (fresh.length) {
        const response = await embedder.embed({ input: fresh.map(p => p.text), type: 'document' });
        const rows = response.getEmbeddings()
          .map(e => ({ ...fresh[e.index], embedding: JSON.stringify(e.embedding) }));
        await INSERT.into(Parts).entries(rows);
      }
      return fresh.length;
    });

    this.on('ask', async req => {
      const { product, question } = req.data;
      const response = await embedder.embed({ input: question, type: 'query' });
      const vector = JSON.stringify(response.getEmbeddings()[0].embedding);
      const found = await SELECT.from(Parts)
        .columns('source', 'text', \`cosine_similarity(embedding, to_real_vector('\${vector}')) as score\`)
        .where({ product: { in: [robot(product), ''] } })
        .orderBy('score desc')
        .limit(3);
      const near = found.filter(f => f.score >= LIMIT);
      console.log(\`best score \${found[0]?.score}, \${near.length} texts\`);
      if (!near.length) return NOTHING;
      const context = near.map(f => f.text).join('\\n');
      const result = await chat.chatCompletion({ placeholderValues: { context, question } });
      return { answer: result.getContent(), sources: [...new Set(near.map(f => f.source))] };
    });

    return super.init();
  }
};
`;
  const TEST = `// node test/ask-all.js <address of the service>   (the token is in the variable TOKEN)
const questions = require('./questions.json');
const url = process.argv[2];
const headers = {
  'Content-Type': 'application/json',
  Authorization: \`Bearer \${process.env.TOKEN}\`
};

async function main() {
  let right = 0;
  for (const { product, question, expect } of questions) {
    const body = JSON.stringify({ product, question });
    const response = await fetch(\`\${url}/ask\`, { method: 'POST', headers, body });
    if (!response.ok) throw new Error(\`\${response.status} \${response.statusText}\`);
    const { answer } = await response.json();
    const ok = expect ? answer.includes(expect) : /do not know|don't know/i.test(answer);
    if (ok) right++;
    console.log(ok ? 'ok   ' : 'WRONG', product, '|', question, '|', answer);
  }
  console.log(\`\${right} of \${questions.length} right\`);
}
main();
`;
  const SYS1 = 'Answer only from the context, in two sentences at most. If the context does not hold the answer, say that you do not know.';
  const SYS2 = `Answer only from the context, in one sentence. If the context does not hold the answer, say that you do not know.\nEnd every answer with: Questions? Call ${PHONE}.`;
  const USR = 'Context: {{?context}}\nQuestion: {{?question}}';

  /* ---------- the files for the dev space ---------- */
  const put = o => { const sp = ds(); if (!sp) { toast(`Create the dev space ${L.devSpace} first`); return null; } BAS.ensureFs(sp); Object.entries(o).forEach(([f, t]) => BAS.fs.write(sp, `${ROOT}/${f}`, t)); save(); if (BAS.refreshTree) BAS.refreshTree(sp); PR.forceDraw(); return sp; };
  window.PR_CS1_FILES = () => { if (put(F)) toast(`Two files are in ~/projects/${PRJ} of ${L.devSpace}`); };
  // the project as it is at the end of K5
  const k5 = async () => {
    const sp = ds(); BAS.ensureFs(sp); const T = BAS.term; Object.keys(sp.fs).filter(f => f.startsWith(ROOT + '/')).forEach(f => { delete sp.fs[f]; }); BAS.capInit(sp, ROOT, PRJ);
    put({ 'db/schema.cds': PR.K.SCHEMA, 'db/parts.json': PR.K.PJSON, 'srv/help-service.cds': PR.K.CDS(), 'srv/help-service.js': PR.K.JS1 + PR.K.JSEND });
    T.newTerm(sp, ROOT); const t = sp.terms[sp.terms.length - 1]; for (const c of ['npm add @sap-ai-sdk/orchestration', 'cds add hana', 'npm install']) { T.print(sp, t, `$ ${c}`, 'cmd'); await new Promise(r => T.sh(sp, t, c, r)); }
    save(); PR.forceDraw(); toast(`The project ${PRJ} is ready in ${sp.name}`);
  };
  window.PR_CS1_K5 = () => {
    const go1 = () => { toast(`Building the project ${PRJ} …`); return k5(); }; if (!ds()) return toast(`Create the dev space ${L.devSpace} first`); if (!Object.keys(projFiles()).length) return go1();
    confirmDlg(`Replace ${PRJ}?`, `The folder ${code('~/projects/' + PRJ)} exists. Its files are replaced by the finished state of K5.`, go1, 'Replace', true);
  };

  /* ---------- what the checks read ---------- */
  const rec = () => Object.values((window.BAS ? BAS.store() : { cfApps: {} }).cfApps).find(r => r.name === APP && r.org === ORG);
  const appOf = r => { const sp = r && ((sa() || {}).cf || { spaces: [] }).spaces.find(s => s.name === r.space); return sp && sp.apps.find(a => a.id === r.id); };
  const runs = r => { const a = appOf(r); return !!a && a.state === 'Started' && !a.crash; };
  // the service of the project files and who gets in: a program, a technician, a person without the role, nobody
  const service = () => { try { return Object.values(CAP.model(projFiles()).services).find(s => s.ops.loadParts && s.ops.ask); } catch (e) { return null; } };
  const lets = (s, op) => [{ id: 'system', roles: ['system-user', 'internal-user'] }, { id: ME, roles: ['Technician'] }, { id: ME, roles: [] }, {}].map(u => new CAP.User(u)).map(u => +(!CAP.checkService({ authKind: 'xsuaa' }, s, u) && !CAP.check(s.ops[op].a, op, u))).join('');
  // the table of the HDI container with the most vectors: its rows, and those with a vector
  const table = () => { const i = inst(`${PRJ}-db`); const hi = i && i.schema && typeof HC !== 'undefined' && HC.inst(i.hana); const sc = hi && HC.db(hi).schemas[i.schema];
    return Object.values((sc || { tables: {} }).tables).map(t => ({ rows: t.rows.length, vec: t.rows.filter(r => r.some(v => HSQL.isVec(v))).length })).reduce((a, b) => (b.vec > a.vec || !a.rows ? b : a), { rows: 0, vec: 0 }); };
  const full = () => { const t = table(); return t.rows === TEXTS.length && t.vec === TEXTS.length; };
  const reqs = (x, op, f) => x.evs('cap-req').filter(e => e.root === ROOT && e.app === APP && e.op === op && (!f || f(e)));
  const embedded = e => (e.ai || []).filter(a => a.k === 'embed').reduce((n, a) => n + (a.n || 0), 0); const chats = e => (e.ai || []).filter(a => a.k === 'orch');
  const byDocs = (x, f) => reqs(x, 'loadParts', e => e.user === 'system' && e.st === 200 && (!f || f(e)));
  const said = e => { try { const o = JSON.parse(e.res); return { text: String(o.answer == null ? o.value || '' : o.answer), sources: [].concat(o.sources || []).map(String) }; } catch (er) { const t = /"answer":"((?:[^"\\]|\\.)*)/.exec(e.res || ''); return { text: t ? t[1] : '', sources: [] }; } };
  const asked = e => { try { return JSON.parse(e.body); } catch (er) { return {}; } }; const UNKNOWN = /do(?:es)?(?:n't| not) (?:know|contain|have|say)|cannot answer|can't answer|no (?:information|answer|text)|nothing about/i;
  // the newest answer to each question of the test since the last deployment
  const answers = x => { const r = rec(); const l = reqs(x, 'ask', e => e.st === 200 && r && e.at > r.deployed); return QUESTIONS.map(q => ({ q, e: l.filter(e => { const b = asked(e); return b.product === q.product && b.question === q.question; }).pop() })); };
  const words = q => (q.src === 'rx-500-data-sheet' ? ['10 hours', '12 hours'] : [q.expect]); // before and after the bigger battery
  const verdict = ({ q, e }) => { if (!e) return 'not asked'; const a = said(e); if (!q.expect) return UNKNOWN.test(a.text) ? '' : a.text || 'no answer'; if (!words(q).some(w => a.text.includes(w))) return a.text || 'no answer'; return a.sources.includes(q.src) ? '' : `right, but ${q.src} is not in sources`; };
  const good = x => answers(x).filter(a => !verdict(a)).length;
  const report = x => { const l = answers(x); const bad = l.filter(a => verdict(a)); const open = bad.filter(a => !a.e); const n = l.length - bad.length;
    return [[n >= 11, `${n} of ${l.length} answers are right`], ...bad.filter(a => a.e).slice(0, 4).map(a => [false, `${esc(a.q.product)}: ${esc(a.q.question)}<br><i>${esc(verdict(a).slice(0, 140))}</i>`]), ...(open.length ? [[false, `${plural(open.length, 'question')} not asked since the last deployment`]] : [])]; };
  const NOFACTS = ['RX-900', 'RX-700'].map(p => QUESTIONS.find(q => q.product === p && !q.expect)); // stopped by the limit of the score
  const reached = x => { const l = answers(x); return l.every(a => a.e) ? l.filter(a => chats(a.e).length).length : null; };
  const priceGotThrough = x => answers(x).some(a => /cost/.test(a.q.question) && a.e && chats(a.e).length);
  const named = x => reqs(x, 'ask', e => e.st === 200 && PERSON.test(e.body)).pop();
  const nameless = e => ({ emb: (e.ai || []).some(a => a.k === 'embed') && !(e.ai || []).some(a => a.k === 'embed' && PERSON.test(a.text)), chat: chats(e).length > 0 && chats(e).every(a => !PERSON.test(a.masked || a.user)),
    log: !((appOf(rec()) || {}).logs || []).some(l => new Date(l.t) > new Date(e.at) - 5000 && PERSON.test(l.msg)) }); // only the lines of this question: older ones stay in the log
  const template = () => ((S.ai || {}).templates || []).find(t => t.name === TPL.name && t.scenario === TPL.scenario && t.version === TPL.version);
  const byName = a => a.ref === `${TPL.scenario}/${TPL.name}:${TPL.version}`;
  // the newest revision of the template, when it is younger than the deployment and not the first one
  const newer = () => { const r = rec(); const l = ((template() || {}).revs || []).slice(1).pop(); return l && r && l.created > r.deployed ? l : null; };
  const newRules = x => { const v = newer(); return v ? answers(x).filter(a => a.e && a.e.at > v.created && !verdict(a) && (!chats(a.e).length || (chats(a.e).every(byName) && said(a.e).text.includes(PHONE)))).length : 0; };

  /* ===================== Capstone 1: the RAG service in Cloud Foundry ===================== */
  const DOORS = () => [['ask', e => e.st === 401, `${code('ask')} without a token: 401`], ['ask', e => e.st === 403 && e.user === 'system', `${code('ask')} with the token of the documentation system: 403`],
    ['loadParts', e => e.st === 403 && e.user === S.me.email, `${code('loadParts')} with your own token: 403`], ['ask', e => e.st === 200 && e.user === S.me.email, `${code('ask')} with your own token: an answer`]];
  const LOGIN = `cf login -a ${API} --sso`; const PREP = 'cds add xsuaa,mta\nnpm install'; const AISVC = '  - name: aicore\n    type: org.cloudfoundry.existing-service'; const H = '-H "Content-Type: application/json"';
  const KEY = `cf create-service-key ${PRJ}-auth ${DOCKEY}\ncf service-key ${PRJ}-auth ${DOCKEY} | tail -n +3 | jq .credentials > ~/auth.json\nAUTH=$(jq -r .url ~/auth.json)\nID=$(jq -r .clientid ~/auth.json)\nSECRET=$(jq -r .clientsecret ~/auth.json)\nAPP=${SVC}`;
  const JOB = 'JOB=$(curl -s -X POST $AUTH/oauth/token -u "$ID:$SECRET" -d grant_type=client_credentials | jq -r .access_token)';
  const LOAD = `curl -i -X POST $APP/loadParts -H "Authorization: Bearer $JOB" ${H} -d @content/service-texts.json`;
  const MINE = `export TOKEN=$(curl -s -X POST $AUTH/oauth/token -u "$ID:$SECRET" -d grant_type=password -d username=${ME} -d password=practice | jq -r .access_token)`;
  const ASK = (b, tok) => `curl -i -X POST $APP/ask ${tok ? `-H "Authorization: Bearer $${tok}" ` : ''}${H} -d '${JSON.stringify(b)}'`; const Q1 = { product: 'RX-500', question: QUESTIONS[1].question };
  const DOORTEST = `${ASK(Q1)}\n${ASK(Q1, 'JOB')}\ncurl -i -X POST $APP/loadParts -H "Authorization: Bearer $TOKEN" ${H} -d '{"parts":[]}'\n${ASK(Q1, 'TOKEN')}`; const RUN = 'node test/ask-all.js $APP';
  const BATTERY = `sed -i 's/lasts 10 hours/lasts 12 hours/' content/service-texts.json\n${LOAD}\n${ASK(Q1, 'TOKEN')}`; const USERS = '#/cockpit/sa/sa-ai/users', LP1 = '#/launchpad/prompt-editor';
  PR.chal('chal-cap1-rag', { area: 'capstone', title: 'Capstone 1 · The robot help goes live', level: 'Advanced', mins: 120, go: BASD,
    docs: [cap('guides/security/cap-users#pseudo-roles', 'pseudo roles'), cap('guides/deploy/build', 'what a build copies'), { t: 'SAP Cloud SDK for AI, embeddings with orchestration', url: 'https://sap.github.io/ai-sdk/docs/js/orchestration/embedding' }],
    goal: `The service ${m(PRJ)} answers questions about robots on your computer. From Monday on, service technicians use it while they stand in front of a machine. Bring it to Cloud Foundry as ${m(APP)}, and make it safe, honest and easy to change: at least 11 of 12 test questions right, no invented facts, no name of a person in a prompt, and new texts or new instructions without a deployment.`,
    about: `Skipped K5? ${link('PR_CS1_K5()', 'Put its finished project there')}. ${link('PR_CS1_FILES()', 'Put the two files into the project')}: ${code('content/service-texts.json')} holds 20 texts, exactly as the documentation system sends them. ${code('test/questions.json')} holds 12 questions with the words of a right answer (${code('null')}: the documentation has no answer).
      <p><b>Who calls the service?</b></p>${bullets(`The documentation system. It is a program with a client ID and a secret, and it calls ${code('loadParts')} every night with all texts.`, `The technicians. They are people with the role ${code('Technician')}, and they call ${code('ask')}.`)}
      <p><b>What does the service team want?</b></p>${list('The answer comes from the documentation only, in two sentences at most, and names its sources. Without facts the service says that it does not know.', 'A text without a product is a safety rule for every robot.', `People write ${code('RX-500')}, ${code('rx 500')} or ${code('RX500')} and mean the same robot.`, 'No name, mail address or phone number of a person reaches a model, and none stands in the log.', 'The delivery comes every night, but an unchanged text never gets a second vector. A text that is not delivered any more disappears.', 'The team lead changes the instructions for the model in SAP AI Launchpad. Nobody deploys for that.')}
      <p>For the test you get your own token with ${code('grant_type=password')}, as in C4. MyBTP takes any text as the password of ${m(ME)}: never type a real one.</p>`,
    use: [['Project', `${m(ROOT)} in the dev space ${m(L.devSpace)}`], ['Actions', `${m('loadParts(parts)')}: a list with product, source and text; returns how many texts got a new vector.<br>${m('ask(product, question)')}: returns answer and sources`], ['App', `${m(APP)} in the space ${m('dev')} of ${m(ORG)}`], ['Address', m(SVC)],
      ['Instances', `${m(`${PRJ}-db`)} (from K5), ${m(`${PRJ}-auth`)} (new), ${m('aicore')} (exists)`], ['Role collection', m(`Technician (${PRJ} ${ORG}-dev)`)], ['Service key of the documentation system', `${m(DOCKEY)} of ${m(`${PRJ}-auth`)}`], ['Template', `${m(TPL.name)}, scenario ${m(TPL.scenario)}, version ${m(TPL.version)}, access Tenant`], ['Models', `${m('text-embedding-3-small')} and ${m('gpt-4o-mini')}, resource group ${m(L.rg)}`], PR.USE_AREA.models.find(r => r[0] === 'AI Launchpad connection')],
    hints: [`Work in four rounds: first the two doors in the model, then the deployment, then the quality of the answers, and at the end the changes without a deployment. The program that asks all 12 questions is worth its 20 lines, because you run it after every change. A deployed app gets only the files that the build copies. ${code(`cf logs ${APP} --recent`)} shows why an app does not start, and why a request fails.`,
      bullets(`<b>Doors.</b> ${code('many Part')} is the type for a list of texts. The pseudo role ${code('system-user')} means: a token without a person.`, `<b>Vectors.</b> Compare the delivery with the stored texts, and send only the rest to ${code('embed')}.`, `<b>Search.</b> Use one spelling for the stored and the asked robot, look for texts of this robot and texts without a robot, and take the best three. Write the best score of each question into the log: questions with and without an answer lie far apart. That is where your limit belongs.`,
        `<b>Names.</b> ${code('masking')} belongs into both clients, because the embedding model reads the question too.`, `<b>Instructions.</b> Save them in the Prompt Editor as ${code(TPL.name)}, and name them in the code with ${code('template_ref')}.`, `<b>Deployment.</b> As in C4: ${code('aicore')} is an existing service in ${code('mta.yaml')}, and the role collection is assigned in the cockpit › ${m(L.aidev)} › Security › Users. ${code('cds add')} keeps files that exist: if the role came into the model later, delete ${code('xs-security.json')} and ${code('mta.yaml')}, and let it write them again.`),
      [PR.sec('1. The code', `${code('srv/help-service.cds')}:${prog(CDS)}${code('srv/help-service.js')} (${code('db/parts.json')} is not needed any more):${prog(JS)}`),
        PR.sec('2. The template and the deployment', `SAP AI Launchpad › Generative AI Hub › ${goTo(LP1, 'Prompt Editor')}. System message:${pre(SYS1)}User message:${pre(USR)}Save it as ${code(TPL.name)}, scenario ${code(TPL.scenario)}, version ${code(TPL.version)}, access Tenant. Then prepare the deployment:${pre(PREP)}In ${code('mta.yaml')} add ${code('- name: aicore')} to the list ${code('requires')} of the module ${code(APP)}, and at the end of ${code('resources')}:${pre(AISVC)}${pre(`${LOGIN}\ncds up`)}`),
        PR.sec('3. The delivery', `The key and the token of the documentation system, then the delivery (send it twice):${pre(KEY)}${pre(JOB)}${pre(LOAD)}`),
        PR.sec('5. The doors', `Cockpit › ${m(L.aidev)} › Security › ${goTo(USERS, 'Users')} › ${m(ME)} › Assign Role Collection. Then your own token, and four requests:${pre(MINE)}${pre(DOORTEST)}`),
        PR.sec('6. The test', `${code('test/ask-all.js')}:${prog(TEST)}${pre(RUN)}`), PR.sec('9. The name', pre(ASK(NAMED, 'TOKEN'))),
        PR.sec('10. New instructions', `Prompt Management › ${code(TPL.name)} › open it in the Prompt Editor, change the system message, and save it under the same version. Then run the test again.${pre(SYS2)}`), PR.sec('11. The bigger battery', pre(BATTERY))].join('')],
    steps: [
      { t: 'Two doors for two kinds of callers', d: `${code('loadParts(parts)')} takes the texts from its caller and lets in only programs. ${code('ask(product, question)')} lets in only technicians.`, go: BASD,
        ok: () => { const s = service(); return !!s && /^(?:many|array of)\s/.test((s.ops.loadParts.params.find(p => p.name === 'parts') || {}).type || '') && lets(s, 'loadParts') === '1000' && lets(s, 'ask') === '0100'; },
        live: () => { const s = service(); if (!s) return [[false, `No service with ${code('loadParts')} and ${code('ask')} in the project`]]; return [[/^(?:many|array of)\s/.test((s.ops.loadParts.params.find(p => p.name === 'parts') || {}).type || ''), `${code('loadParts')} has the parameter ${code('parts')}, a list`], [lets(s, 'loadParts') === '1000', `${code('loadParts')}: only programs get in`], [lets(s, 'ask') === '0100', `${code('ask')}: only technicians get in`]]; } },
      { t: 'It runs in Cloud Foundry', d: `${code(APP)} is started in the space ${code('dev')}, with its database, XSUAA and SAP AI Core.`, go: BASD, ok: () => { const r = rec(); return runs(r) && !!r.hana && !!r.auth && !!r.ai; },
        live: () => { const r = rec(); const a = appOf(r); if (!a) return [[false, `There is no app ${code(APP)} in the space yet`]]; return [[runs(r), a.crash ? `The app crashes at its start. ${code(`cf logs ${APP} --recent`)} says why` : a.state === 'Started' ? 'The app is started' : 'The app is stopped'], [!!r.hana, `bound to the database ${code(`${PRJ}-db`)}`], [!!r.auth, `bound to ${code(`${PRJ}-auth`)}`], [!!r.ai, `bound to ${code('aicore')}`]]; } },
      { t: 'The documentation system delivers', d: `With the credentials of the service key ${code(DOCKEY)}, send ${code('content/service-texts.json')} to the app. The table then holds these 20 texts with their vectors, and nothing else.`, go: BASD, ok: x => byDocs(x).length > 0 && full(),
        live: x => { const t = table(); return [[byDocs(x).length > 0, 'A delivery with the token of the documentation system has arrived'], [t.rows === TEXTS.length, `${plural(t.rows, 'text')} in the table, 20 delivered`], [t.vec === TEXTS.length, `${t.vec} of them with a vector`]]; } },
      { t: 'The same delivery again costs nothing', d: `Send the file a second time. The app sees that nothing has changed, and no text goes to the embedding model.`, go: BASD, ok: x => byDocs(x, e => !(e.ai || []).length).length > 0 && full(),
        live: x => { const e = byDocs(x).pop(); return e ? [[!embedded(e), `The last delivery sent ${plural(embedded(e), 'text')} to the embedding model`]] : []; } },
      { t: 'Everybody only through their own door', d: `Assign the role collection to ${m(ME)}, get a new token, and try all four cases.`, go: USERS, ok: x => DOORS().every(([op, f]) => reqs(x, op, f).length > 0), live: x => DOORS().map(([op, f, t]) => [reqs(x, op, f).length > 0, t]) },
      { t: 'At least 11 of 12 answers are right', d: `Ask all questions of ${code('test/questions.json')} on the deployed app, best with a small program. Improve the service until at least 11 answers are right and name their source.`, go: BASD, ok: x => good(x) >= 11, live: report },
      { t: 'No facts, no model', d: `Nothing in the documentation is about snow, and there is no RX-900. Both questions end before the chat model is called, with "I do not know" and an empty list of sources.`, go: BASD,
        ok: x => answers(x).filter(a => NOFACTS.includes(a.q)).every(a => a.e && !verdict(a) && !chats(a.e).length && !said(a.e).sources.length),
        live: x => answers(x).filter(a => NOFACTS.includes(a.q)).map(a => [!!a.e && !verdict(a) && !chats(a.e).length && !said(a.e).sources.length, `${esc(a.q.product)}: ${!a.e ? 'not asked since the last deployment' : chats(a.e).length ? 'the chat model was called' : verdict(a) ? 'the answer does not say that it is unknown' : said(a.e).sources.length ? 'the answer names a source' : 'no call, no source'}`]) },
      { t: 'What did the questions cost?', d: `Every question needs one vector. But not every question needs the chat model, which costs far more. Your last run of the 12 questions shows it: look at the log, or at the answers.`, go: BASD,
        ask: 'How many of the 12 questions reached the chat model?', askph: 'a number', answer: (v, x) => { const n = reached(x); if (n === null) return 'Ask all 12 questions on the deployed app first.'; const g = parseInt((/\d+/.exec(v) || [])[0], 10); return g === n || (g === 12 ? 'Did the model really have to answer the question about snow?' : `Count the lines with ${'completion'} in the log of your last run, or the answers that your own code gave.`); },
        why: () => { const x = PR.ctx('chal-cap1-rag'); const n = reached(x); return `${n === null ? '' : `${n}. `}${priceGotThrough(x) ? 'The question about the price came through your limit, because "The gripper lifts up to 2 kg" is close to it (score 0.5). Here only the instruction "say that you do not know" prevents an invented price. So you need both: the limit saves calls, the instruction catches what comes through.' : 'Your limit even stops the question about the price. That is close: a right text for another question has almost the same score. Do not rely on the limit alone, the instruction "say that you do not know" has to stay.'}`; } },
      { t: 'No name leaves the app', d: `Ask about the RX-500: "${esc(NAMED.question)}" The answer is right, but both models get a placeholder, and the log of the app shows no name.`, go: BASD,
        ok: x => { const e = named(x); if (!e) return false; const n = nameless(e); return n.emb && n.chat && n.log && /1[02] hours/.test(said(e).text); },
        live: x => { const e = named(x); if (!e) return [[false, 'The question is not asked yet']]; const n = nameless(e); return [[/1[02] hours/.test(said(e).text), 'The answer is right'], [n.emb, 'The embedding model gets no name'], [n.chat, 'The chat model gets no name'], [n.log, 'The log shows no name']]; } },
      { t: 'New instructions without a deployment', d: `The team lead wants one sentence only, and at the end of every answer of the model: "Questions? Call ${PHONE}." Change the template under the same version, and ask the 12 questions again: at least 11 are still right.`, go: LP1, ok: x => newRules(x) >= 11,
        live: x => { const n = newRules(x); const r = rec(); return [[!!template(), `The template ${code(TPL.name)} ${code(TPL.version)} is in the registry`], [reqs(x, 'ask', e => r && e.at > r.deployed).flatMap(chats).some(byName), 'The deployed app asks the model with this template'], [!!newer(), 'The template has a new revision since the last deployment'], [n >= 11, `${n} of 12 answers are right and follow the new instructions`]]; } },
      { t: 'A bigger battery', d: `From today on, the RX-500 runs 12 hours instead of 10. Change this text in ${code('content/service-texts.json')} and deliver the file again. Only this one text gets a new vector, and the app answers with 12 hours.`, go: BASD,
        ok: x => { const l = byDocs(x, e => embedded(e) === 1).pop(); return !!l && full() && reqs(x, 'ask', e => e.at > l.at && e.st === 200 && /12 hours/.test(said(e).text)).length > 0; },
        live: x => { const l = byDocs(x).pop(); const one = byDocs(x, e => embedded(e) === 1).pop(); return [[!!one, `The last delivery sent ${plural(l ? embedded(l) : 0, 'text')} to the embedding model`], [full(), `${plural(table().rows, 'text')} in the table`], [!!one && reqs(x, 'ask', e => e.at > one.at && /12 hours/.test(said(e).text)).length > 0, 'The app answers with 12 hours']]; } }] });

  // the texts and commands, for the tests
  PR.KCS = { ROOT, APP, SVC, TEXTS, QUESTIONS, F, NAMED, CDS, JS, TEST, SYS1, SYS2, USR, TPL, PHONE, PREP, AISVC, KEY, JOB, LOAD, MINE, DOORTEST, RUN, BATTERY, k5, inst, sa };
})();
