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

  PR.KCS = { ROOT, APP, SVC, TEXTS, QUESTIONS, F, NAMED, CDS, JS, TEST, SYS1, SYS2, USR, TPL, PHONE, DOCKEY, put, k5, projFiles, inst, sa, API, ORG, ME, list, bullets, prog, goTo, cap, link, BASD, PERSON };
})();
