/* Practice items, phase 2 (part 1): the SAP tutorials for Joule Studio, classic edition, the Joule Studio CodeJam
   and Joule Work. Each item follows the SAP tutorial of the same slug on developers.sap.com; the steps are short
   summaries in MyBTP's words, checked against what you build in SAP Build and the Joule test and chat runs.
   The practice systems behind them: js/sb-pbk.js (GTT, maintenance service) and js/sb-act.js (business partner, badges). */
'use strict';
(function () {
  if (!window.PR) return;
  const B = () => S.build || {};
  const JT = 'Joule Agent and Skill';
  const code = s => `<span class="mono">${esc(s)}</span>`;
  const BUILD = '#/build'; const ACT = '#/build/actions'; const CT = p => `#/build/control/${p}`;
  const walkS = (list, fn) => (list || []).forEach(s => { fn(s); walkS(s.ok, fn); (s.outs || []).forEach(o => walkS(o.steps, fn)); (s.branches || []).forEach(b => walkS(b.steps, fn)); if (s.def) walkS(s.def.steps, fn); });
  const stepsOf = a => { const l = []; walkS(a.steps, s => l.push(s)); return l; };
  const actOf = st => { const x = (B().actions || []).find(y => y.id === (st.cfg || {}).proj); return x && (x.acts || []).find(y => y.id === st.cfg.act); };
  const projOfAct = st => (B().actions || []).find(y => y.id === (st.cfg || {}).proj);
  const calls = (a, f) => stepsOf(a).some(st => { if (st.type !== 'Call Action') return false; const ac = actOf(st); return !!ac && f(ac, st, projOfAct(st)); });
  const has = (a, type) => stepsOf(a).some(s => s.type === type);
  const lc = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const insNamed = (a, n) => (a.ins || []).find(i => lc(i.name) === lc(n));
  // artifacts and projects added since the item started (so the seeded samples don't count)
  const newArts = (x, kind) => x.added('bart').filter(o => o.a.kind === kind && o.p.type === JT);
  const newArt = (x, kind, f) => newArts(x, kind).find(o => { try { return f(o.a, o.p); } catch (e) { return false; } });
  const deployed = (o, env) => !!o && (o.p.versions || []).some(v => v.state === 'Deployed' && (v.snap || []).some(y => y.id === o.a.id) && (!env || env(v)));
  const ran = (x, f, where) => x.did('joule', e => { if (where && e.where !== where) return false; try { return !!f(e); } catch (err) { return false; } });
  const api = (e, spec, code) => (e.steps || []).some(s => s.spec === spec && (code == null || (typeof code === 'function' ? code(s.code) : s.code === code)));
  const ok2 = c => c >= 200 && c < 300;
  const failed = e => /request failed|cannot help you/i.test(e.reply || '');
  const good = e => !!(e.reply || '').trim() && !failed(e);
  const tested = (x, spec, f) => x.did('action-test', e => e.spec === spec && ok2(e.code) && (!f || f(e)));
  const destCheck = (x, re) => x.did('dest-check', e => e.ok && re.test(e.name));
  // the shared environment Joule-Practice: made in this item, or made earlier and opened in Control Tower now
  const newEnv = x => x.added('benv').find(e => e.type === 'Shared') || (B().envs || []).find(e => e.type === 'Shared' && e.name === PR.L.env && x.visited(/^#\/build\/control\/environments/));
  const priv = () => (B().envs || []).find(e => e.type === 'Private');
  const ctDest = (n, envs) => { const d = (B().dests || []).find(y => (y.name || y) === n); return !!d && (!envs || (d.envs || []).includes('All Environments') || envs.every(e => (d.envs || []).includes(e))); };
  const ENVS = 'Control Tower › <b>Environments</b>';
  const S_TESTQ = 'SAP\'s "Test yourself" questions are on the tutorial page.';

  /* ===================== Joule Studio, classic edition: Build Your First Joule Skill ===================== */
  PR.tut('joulestudio-skill-environment-setup', {
    about: `MyBTP's Build-Dev subaccount already has the practice destination ${code('S4HANA_MOCK')}; you add ${code('Badge_Service')} next to it. ${S_TESTQ}`,
    steps: [
      { t: 'Create an environment for testing Joule skills', d: `In the SAP Build lobby open ${ENVS}, choose <b>Create</b>, name it <b>Joule-Practice</b> with a description (for example "Shared environment for my Joule practice"). If it exists already, open it. Open the environment and look at its <b>Joule</b> tab: nothing is deployed yet.`, go: CT('environments'), ok: x => !!newEnv(x) },
      { t: 'Create the destinations S4HANA_MOCK and Badge_Service', d: `In the BTP cockpit (subaccount Build-Dev) open <b>Connectivity › Destinations</b>. ${code('S4HANA_MOCK')} exists already: open it and choose <b>Check Connection</b>. Then choose <b>Duplicate</b>, name the copy ${code('Badge_Service')} with URL ${code('https://badges.cfapps.eu10.hana.ondemand.com/service/BadgeRequests')}, create it and check its connection too.`,
        note: 'The tutorial creates S4HANA_MOCK from scratch with three additional properties (sap.processautomation.enabled, sap.applicationdevelopment.actions.enabled, sap.build.usage = odata_gen).', go: '#/cockpit/sa/sa-build/destinations',
        ok: x => destCheck(x, /^S4HANA_MOCK$/) && x.added('sadest').some(o => o.d.name === 'Badge_Service') && destCheck(x, /^Badge_Service$/) },
      { t: 'Make both destinations available in Joule-Practice and in Public', d: `Control Tower › <b>Destinations</b> › <b>Add</b>: pick ${code('Badge_Service')}, choose <b>Specific Environments</b>, select <b>Joule-Practice</b> and <b>Public</b>, then <b>Add Destination</b>. Do the same for ${code('S4HANA_MOCK')} (in MyBTP it is already shared with all environments).`,
        go: CT('destinations'), ok: x => { const e = newEnv(x); return !!e && ctDest('Badge_Service', [e.name, 'Public']) && ctDest('S4HANA_MOCK', [e.name, 'Public']); } },
    ],
  });

  PR.tut('joulestudio-skill-action-create', {
    about: `Two action projects: one on the SAP business partner API (destination ${code('S4HANA_MOCK')}) and one on the badge service (${code('Badge_Service')}). MyBTP already shows a sample "tutorial_API_BUSINESS_PARTNER"; your own project counts. ${S_TESTQ}`,
    steps: [
      { t: 'Action project for the business partner service', d: 'Lobby › <b>Connectors › Actions › Create</b> › <b>OData Destinations</b> › <b>S4HANA_MOCK</b> › Next. Name it, then add <i>GET /A_BusinessPartner</i> and <i>GET /A_BusinessPartner(\'{BusinessPartner}\')</i>. On <b>Output</b> keep only BusinessPartner, FirstName and LastName.', go: ACT,
        ok: x => x.added('bact').some(p => p.spec === 'bp' && p.acts.some(a => a.method === 'GET' && /\{BusinessPartner\}/.test(a.path)) && p.acts.some(a => a.method === 'GET' && a.path === '/A_BusinessPartner')) },
      { t: 'Test the by-key action with 1003764', d: 'Open the by-key action, <b>Test</b> tab, enter 1003764 for BusinessPartner, select the destination and choose <b>Test</b>. Save.', go: ACT, ok: x => tested(x, 'bp', e => /\{BusinessPartner\}/.test(e.path)) },
      { t: 'Release and publish the business partner project', d: 'Choose <b>Release</b>, then <b>Publish</b> to the library.', go: ACT, ok: x => x.added('bact').some(p => p.spec === 'bp' && p.status === 'Published') },
      { t: 'Action project for the badge service', d: 'Create another action project from <b>OData Destinations › Badge_Service</b> with the five badge actions. In <i>POST Invoke action createBadge</i> set the output type of badgeId to number and remove the input processInstanceId. Save, release and publish.', go: ACT,
        ok: x => x.added('bact').some(p => p.spec === 'badge' && p.status === 'Published' && p.acts.some(a => a.path === '/createBadge')) },
      { t: 'Test createBadge', d: `Test <i>createBadge</i> with status ${code('NEW')}, lastname ${code('Doe')}, firstname ${code('John')}, communityid ${code('john.doe@bestrunsap.com')} and businesspartnerid ${code('1003764')}.`, go: ACT, ok: x => tested(x, 'badge', e => e.path === '/createBadge') },
    ],
  });

  PR.tut('joulestudio-skill-action-filter', {
    about: `You copy your business partner action project, add a FirstName input that feeds the $filter, and use it in a skill that finds employees by first name. ${S_TESTQ}`,
    steps: [
      { t: 'Copy the business partner action project', d: 'Connectors › Actions: on your published business partner project choose <b>Options › Save As New Project</b>. Name it FilterBusinessPartners with the description from the tutorial.', go: ACT,
        ok: x => x.added('bact').some(p => p.spec === 'bp' && / \d+\.\d+\.\d+$/.test(p.source || '')) },
      { t: 'Add the FirstName input and the $filter condition', d: `In the copy open <i>GET Retrieves business partner general data</i> (the list action). <b>Input › Add › New Field</b>: key and label ${code('FirstName')}. Then open the <b>Condition Editor</b> of ${code('$filter')}: FirstName, equal to, ${code('${FirstName}')}.`, go: ACT,
        ok: x => x.added('bact').some(p => p.spec === 'bp' && p.acts.some(a => a.input.params.some(q => q.key === 'FirstName') && a.input.params.some(q => q.key === '$filter' && /FirstName/.test(q.value || '')))) },
      { t: 'Test with Jane, then save, release and publish', d: 'On the Test tab enter Jane in FirstName and choose Test.', go: ACT,
        ok: x => tested(x, 'bp', e => e.path === '/A_BusinessPartner') && x.added('bact').some(p => p.spec === 'bp' && p.status === 'Published' && p.acts.some(a => a.input.params.some(q => q.key === 'FirstName'))) },
      { t: 'Skill SearchWithFirstName with an input and a list output', d: 'Lobby › Create › <b>Joule Agent and Skill</b>, project SearchWithName. Create the skill SearchWithFirstName (description from the tutorial). On the Trigger turn on <b>Allow Joule to generate a response</b>; input FirstName (required); output Employees of type Any as a list.', go: BUILD,
        ok: x => !!newArt(x, 'Joule Skill', a => insNamed(a, 'FirstName') && (a.outs || []).some(o => lc(o.name) === 'employees')) },
      { t: 'Call the filter action and map the end', d: `Add <b>Call Action</b> › Browse All Actions › <i>GET Retrieves business partner general data</i> of FilterBusinessPartners. Create the destination variable ${code('S4HANA_MOCK')}, map the FirstName input, and on <b>End</b> map Employees to the result list.`, go: BUILD,
        ok: x => !!newArt(x, 'Joule Skill', a => insNamed(a, 'FirstName') && calls(a, (ac, st, pj) => ac.spec === 'bp' && ac.input.params.some(q => q.key === 'FirstName') && !!st.cfg.dest) && Object.values(a.endMap || {}).some(v => String(v).trim())) },
      { t: 'Release and deploy to Joule-Practice', d: 'Release, choose <b>Show project version</b>, Deploy to <b>Joule-Practice</b> and pick S4HANA_MOCK for the variable.', go: BUILD,
        ok: x => deployed(newArt(x, 'Joule Skill', a => !!insNamed(a, 'FirstName'))) },
      { t: 'Ask Joule for Jane, then John', d: `${ENVS} › <b>Joule-Practice</b> › <b>Joule</b> tab › <b>Launch</b>. Ask: "I am at the front desk... Can you check if Jane is in the system?", then "Thanks, I meant you to check if John is in the system."`, go: CT('environments'),
        ok: x => ran(x, e => api(e, 'bp', 200) && /john/i.test(e.text), 'joule') },
    ],
  });

  PR.tut('joulestudio-skill-create', {
    about: `MyBTP already has a deployed sample project named CreateBadge; name your project and skill differently (for example MyCreateBadge) so both can live side by side. ${S_TESTQ}`,
    steps: [
      { t: 'Project and skill with three inputs and three outputs', d: 'Lobby › Create › Joule Agent and Skill. Create the skill (description: "Create a badge for an employee given the employee\'s ID"). Turn <b>off</b> Allow Joule to generate a response. Inputs EmployeeID (required), Status, CommunityID; outputs Badge (Number), Employee ID and Employee Name (String), all required. The Design Console now shows errors.', go: BUILD,
        ok: x => !!newArt(x, 'Joule Skill', a => insNamed(a, 'EmployeeID') && (a.ins || []).length >= 3 && (a.outs || []).length >= 3) },
      { t: 'First action: read the business partner', d: `Add <b>Call Action</b> <i>GET Retrieves business partner data by using business partner number</i>, create the destination variable ${code('S4HANA_MOCK')} and map BusinessPartner to EmployeeID.`, go: BUILD,
        ok: x => !!newArt(x, 'Joule Skill', a => insNamed(a, 'EmployeeID') && calls(a, (ac, st) => ac.spec === 'bp' && /\{BusinessPartner\}/.test(ac.path) && !!st.cfg.dest)) },
      { t: 'Second action: createBadge', d: `Add <b>Call Action</b> <i>POST Invoke action createBadge</i> with the destination variable ${code('Badge_Service')}. Map businesspartnerId, first and last name from the first action, status and community ID from the inputs.`, go: BUILD,
        ok: x => !!newArt(x, 'Joule Skill', a => calls(a, (ac, st) => ac.path === '/createBadge' && !!st.cfg.dest)) },
      { t: 'A message with the badge and a button', d: 'Add <b>Send Message</b>: title Badge Request, text "Badge has been created for" with badgeId and firstname from Data Mapping, an illustration and a button "Go to Badge System" with the URL from the tutorial.', go: BUILD,
        ok: x => !!newArt(x, 'Joule Skill', a => calls(a, ac => ac.path === '/createBadge') && stepsOf(a).some(s => s.type === 'Send Message' && /badge/i.test(JSON.stringify(s.cfg || {})))) },
      { t: 'Map the outputs on End', d: 'Choose End and map Badge, Employee ID and Employee Name.', go: BUILD,
        ok: x => !!newArt(x, 'Joule Skill', a => calls(a, ac => ac.path === '/createBadge') && (a.outs || []).length >= 3 && (a.outs || []).every(o => String((a.endMap || {})[o.ident] || '').trim())) },
      { t: 'Release and deploy', d: 'Release, Show project version, Deploy to <b>Joule-Practice</b> and pick the destinations for both variables.', go: BUILD, ok: x => deployed(newArt(x, 'Joule Skill', a => calls(a, ac => ac.path === '/createBadge'))) },
      { t: 'Create a badge from the standalone Joule', d: `${ENVS} › <b>Joule-Practice</b> › Joule › Launch. Ask: "Please create a badge for the employee with the ID 1003764. The badge status is NEW and his community ID is john.doe@bestrunsap.com".`, go: CT('environments'),
        ok: x => ran(x, e => api(e, 'badge', ok2) && good(e), 'joule') },
    ],
  });

  PR.tut('joulestudio-skill-process', {
    about: `A Joule skill can start a process (fire and forget: it can pass inputs but not read outputs). The process must be released, deployed and <b>published to the library</b> before Joule Studio lists it. ${S_TESTQ}`,
    steps: [
      { t: 'Process project with the process SendEmailToSecurity', d: 'Lobby › Create › <b>Automated Process › Process</b>, project InitiateSecurityChecksViaEmail. Create the process SendEmailToSecurity with the inputs EmployeeID, BadgeStatus, FirstName and LastName (required).', go: BUILD,
        ok: x => x.added('bart').some(o => o.p.type === 'Process' && o.a.kind === 'Process' && /badgestatus/i.test(JSON.stringify(o.a))) },
      { t: 'An email to security', d: 'Add an <b>Email</b> step before End: To any address, subject Lost Badge, a body built from the process inputs.', go: BUILD,
        ok: x => x.added('bart').some(o => o.p.type === 'Process' && o.a.kind === 'Process' && /"Mail"/.test(JSON.stringify(o.a)) && /lost badge/i.test(JSON.stringify(o.a))) },
      { t: 'Release, deploy and publish the process', d: 'Release, Show project version, Deploy to <b>Joule-Practice</b>. In the lobby open the project\'s <b>Versions</b> tab and choose <b>… › Publish to Library</b> on the deployed version.', go: BUILD,
        ok: x => x.added('bproj').some(p => p.type === 'Process' && (p.versions || []).some(v => v.pub)) },
      { t: 'Skill BadgeSecurity that runs the process', d: 'New Joule project BadgeSecurity and skill BadgeSecurity ("Contact security when a badge is lost or stolen"), generated response off, four inputs. Add <b>Run Process</b> › Browse All Processes › SendEmailToSecurity and map the four inputs.', go: BUILD,
        ok: x => !!newArt(x, 'Joule Skill', a => has(a, 'Run Process') && (a.ins || []).length >= 4) },
      { t: 'A message that security was informed', d: 'Add <b>Send Message</b>: title "Security has been Informed", text "Badge status … for employee … has been reported to security" with the inputs.', go: BUILD,
        ok: x => !!newArt(x, 'Joule Skill', a => has(a, 'Run Process') && has(a, 'Send Message')) },
      { t: 'Release and deploy the skill', d: 'Release, Show project version, Deploy.', go: BUILD, ok: x => deployed(newArt(x, 'Joule Skill', a => has(a, 'Run Process'))) },
      { t: 'Report a lost badge in Joule', d: 'Launch Joule from <b>Joule-Practice</b> and ask: "Please report to security that the old badge of John Doe 1003764 has the status LOST". Then check <b>Monitoring › Process and Workflow Instances</b>.', go: CT('environments'),
        ok: x => ran(x, e => (e.steps || []).some(s => s.k === 'Run Process' && !s.err) && good(e), 'joule') },
    ],
  });

  const DL = (k, n) => `<a href="#" onclick="SB.pbDl('${k}');return false">${n}</a>`;
  PR.tut('joulestudio-agent-create', {
    about: `The maintenance fulfillment service is a practice CAP service in MyBTP (orders 1, 2 and 3). Download the two files from the links in the steps; they work like the files of the tutorial. ${S_TESTQ}`,
    steps: [
      { t: 'Create the destination from the file', d: `Download ${DL('mfs-dest', 'sample-maintenance-service.json')}. In the cockpit (Build-Dev) choose <b>Connectivity › Destinations › Create › From File</b>, upload it, save, and choose <b>Check Connection</b>.`, go: '#/cockpit/sa/sa-build/destinations',
        ok: x => x.added('sadest').some(o => /maintenance-practice/.test(o.d.url || '')) && destCheck(x, /maint/i) },
      { t: 'Private environment and the destination in Control Tower', d: `${ENVS}: your <b>Private</b> environment is active. In Control Tower › <b>Destinations › Add</b> pick the maintenance destination and <b>All Environments</b>.`, go: CT('destinations'),
        ok: x => !!priv() && x.added('bdest').some(d => /maint/i.test(d.name || d)) },
      { t: 'Import the project with the skills', d: `Download ${DL('mfs-mtar', 'MaintenanceOrder_SKILLS.mtar')}. In the lobby choose <b>Import</b>, upload it, select it and Import. The project has five skills; the action project <i>Maintenance Fulfillment Agent API</i> is imported and published with it.`, go: BUILD,
        ok: x => x.added('bproj').some(p => /MaintenanceOrder_SKILLS/.test(p.name) && (p.artifacts || []).filter(a => a.kind === 'Joule Skill').length >= 5) },
      { t: 'Create the agent Maintenance Fulfillment Validator', d: 'In the project: <b>Create › Joule Agent</b>, name Maintenance Fulfillment Validator, description "Agent to check if maintenance orders can proceed based on material stock levels." Add the skills of the project as tools.', go: BUILD,
        ok: x => !!newArt(x, 'Joule Agent', a => /maintenance/i.test(a.name) && (a.tools || []).filter(t => t.kind === 'Joule Skill').length >= 3) },
      { t: 'Configure the agent behavior', d: 'Fill <b>Expertise</b> (one sentence: the agent validates maintenance orders, checks material stock and recommends actions) and <b>Instructions</b> (paste the long text of the tutorial: first get the order ID, read the order with its operations and components, check stock for each material, then confirm the order or list the missing materials). For later experiments see SAP\'s best practices for Joule agents.', go: BUILD,
        ok: x => !!newArt(x, 'Joule Agent', a => /maintenance/i.test(a.name) && /stock|material/i.test(a.expertise || '') && (a.instructions || '').length > 200) },
      { t: 'Test the agent in your private environment', d: 'Choose <b>Test</b>, pick the Private environment and the maintenance destination. Ask: "Hello, I would like to check whether Maintenance Order ID 1 can be fulfilled based on current material availability". Expand the timeline nodes to see the skill inputs and outputs.', go: BUILD,
        ok: x => ran(x, e => (e.steps || []).some(s => s.k === 'Agent') && api(e, 'mfs', 200) && /\b1\b/.test(e.text) && good(e), 'test') },
    ],
  });

  /* ===================== Joule Studio CodeJam (shipments in SAP Business Network Global Track and Trace) ===================== */
  const CJ = 'The CodeJam instructors prepare the GTT system, destinations (gttGetService, gttwriteservice), action projects (GTTReadService, GTTShipment) and the carrier rates document. In MyBTP these practice versions are already in Build-Dev.';
  // the CodeJam parts build on one project: any Joule project named Logistics…, else a Joule project made since this part started
  const cjProj = x => (B().projects || []).find(p => p.type === JT && /logistics/i.test(p.name)) || x.added('bproj').find(p => p.type === JT);
  const cjSkill = (x, f) => { const p = cjProj(x); if (!p) return null; const a = (p.artifacts || []).find(y => y.kind === 'Joule Skill' && f(y)); return a ? { p, a } : null; };
  const isTrack = a => insNamed(a, 'trackingID') && calls(a, ac => ac.spec === 'gttr');
  const isDelayed = a => calls(a, (ac, st) => ac.spec === 'gttr' && /delayStatus/i.test(JSON.stringify(st.cfg.map || {})));
  const isCreate = a => calls(a, ac => ac.spec === 'gttw');
  PR.tut('joule-studio-codejam-0-overview', {
    about: 'An introduction: what Joule, skills and agents are, and what you build in the CodeJam (three skills and an agent for shipments in GTT, with document grounding for carrier rates).',
    steps: [
      { t: 'Joule, SAP\'s AI copilot', d: 'Open Joule (the sparkle icon in the shell bar) and ask it something. Joule routes requests to built-in and custom skills and agents.', go: '#/joule', ok: x => x.visited(/^#\/joule$/) },
      { t: 'Joule Studio: skills and agents', d: 'Skills run fixed, deterministic steps; agents plan, pick tools (skills, documents, MCP servers) and reason. Open the SAP Build lobby, where Joule Studio projects live.', go: BUILD, ok: x => x.visited(/^#\/build$/) },
      { t: 'What you will build', d: `Track Shipment, Get Delayed Shipments and Create Shipment skills, then an Agent for Logistics that uses them plus a "Carrier Selection Guide" document. ${CJ}`, go: ACT, ok: x => x.visited(/^#\/build\/actions/) },
    ],
  });
  PR.tut('joule-studio-codejam-1-build-lobby', {
    about: CJ,
    steps: [
      { t: 'Open the SAP Build lobby', d: 'The lobby lists the SAP Build projects of this tenant.', go: BUILD, ok: x => x.visited(/^#\/build$/) },
      { t: 'Explore SAP Build', d: 'Look at <b>Connectors</b> (Actions, Events), the <b>Store</b>, <b>Monitoring</b> and <b>Control Tower</b> in the side navigation.', go: BUILD, ok: x => [/^#\/build\/(actions|events)/, /^#\/build\/store/, /^#\/build\/monitoring/, /^#\/build\/control/].filter(re => x.visited(re)).length >= 3 },
      { t: 'See what you can create', d: 'Back in the lobby choose <b>Create</b> and look at the project types (Application, Automated Process, Joule Agent and Skill, Business Site). Close the dialog.', go: BUILD, manual: true },
      { t: 'Test the GTT read action', d: `Connectors › Actions › <b>GTTReadService</b>. On the <b>Test</b> tab select ${code('gttGetService')} and enter ${code("trackingId eq '91001DBW'")} in $filter. Choose Test: the shipment comes back.`, go: `${ACT}/ap-gttr`,
        ok: x => tested(x, 'gttr') },
    ],
  });
  PR.tut('joule-studio-codejam-2-private-environment', {
    about: 'Private environments are your sandbox; shared environments belong to a line of business, with their own destinations and permissions.',
    steps: [
      { t: 'Activate your private environment', d: `${ENVS}: <b>Activate Private Environment</b>. In MyBTP your private environment is already active (the button reads "Private Environment Active").`, go: CT('environments'), ok: x => !!priv() && x.visited(/^#\/build\/control\/environments/) },
      { t: 'A shared environment for your team', d: 'In the CodeJam you only read about this. In MyBTP you can do it: <b>Create</b> the environment <b>Joule-Practice</b> (a color, description "Shared environment for Sales team"). If it exists from the Joule Studio exercises, just open it. You deploy to it in part 9.', go: CT('environments'), ok: x => !!newEnv(x) },
    ],
  });
  PR.tut('joule-studio-codejam-3-skill-track', {
    about: CJ,
    steps: [
      { t: 'Joule Studio project "Logistics Agent <your number> <initials>"', d: 'Lobby › Create › <b>Joule Agent and Skill</b>, description "Joule skills for GTT shipment management". Then <b>Create › Joule Skill</b> "Track Shipment" ("A skill to track shipments in the GTT System").', go: BUILD,
        ok: x => !!cjSkill(x, a => /track/i.test(a.name)) },
      { t: 'Input trackingID', d: 'Trigger › Parameters › Skill Inputs › Configure: trackingID, description Tracking Number, required. Save.', go: BUILD, ok: x => !!cjSkill(x, a => insNamed(a, 'trackingID') && insNamed(a, 'trackingID').req) },
      { t: 'Confirmation and status messages', d: 'After the trigger add <b>Send Response › Send Confirmation Request</b>: title "Did you want to track this shipment ID?", text bound to trackingID, Yes / No. In the Confirm branch add <b>Send Status Update</b> "Checking GTT system ...".', go: BUILD,
        ok: x => !!cjSkill(x, a => insNamed(a, 'trackingID') && has(a, 'Confirmation Message') && has(a, 'Send Status Update')) },
      { t: 'Call getReadquery with a formula filter', d: `Under the status message add <b>Call Action</b> › getReadquery (GTTReadService). Create the destination variable ${code('GetFromGTT')}. In Input › $filter choose <b>Apply a Formula</b>: ${code('ConcatenateStrings(["trackingId eq ", <Tracking ID>, ""], "\'")')} with Skill Inputs › trackingID.`, go: BUILD,
        ok: x => !!cjSkill(x, a => isTrack(a) && calls(a, (ac, st) => !!st.cfg.dest && /trackingid/i.test(JSON.stringify(st.cfg.map || {})))) },
      { t: 'Outputs gttstatus, destinationcity and json', d: 'Skill Outputs: gttstatus, destinationcity (String) and json (Any). On End bind them to eventStatus_code, arrivalLocationId and the result.', go: BUILD,
        ok: x => !!cjSkill(x, a => isTrack(a) && ['gttstatus', 'destinationcity', 'json'].every(n => (a.outs || []).some(o => lc(o.name) === n && String((a.endMap || {})[o.ident] || '').trim()))) },
      { t: 'Test: track 91001DBW', d: `Choose <b>Test</b>: your private environment, GetFromGTT = gttGetService. Enter "Track Shipment", answer 91001DBW and confirm with Yes. Try "I want to track the shipment 91001DBW" and a prompt in another language too.`, go: BUILD,
        ok: x => ran(x, e => api(e, 'gttr', 200) && /91001DBW/i.test(e.text + ' ' + (e.reply || '')), 'test') },
    ],
  });
  PR.tut('joule-studio-codejam-4-skill-delayed', {
    about: CJ,
    steps: [
      { t: 'Skill "Get Delayed Shipments"', d: 'In the project <b>Logistics Agent</b>: Create › Joule Skill "Get Delayed Shipments" ("A skill to get all delayed shipments from the GTT system").', go: BUILD, ok: x => !!cjSkill(x, a => /delay/i.test(a.name)) },
      { t: 'getReadquery with delayStatus eq true', d: `Add <b>Call Action</b> getReadquery (it is now in Available Actions), destination variable GetFromGTT, and the formula ${code('ConcatenateStrings(["delayStatus eq ", true, ""], "")')} for $filter.`, go: BUILD, ok: x => !!cjSkill(x, a => isDelayed(a)) },
      { t: 'Output json as a list', d: 'Skill Outputs: json, type Any, required, list. On End map it to the result list.', go: BUILD,
        ok: x => !!cjSkill(x, a => isDelayed(a) && (a.outs || []).some(o => lc(o.name) === 'json' && String((a.endMap || {})[o.ident] || '').trim())) },
      { t: 'Test: find the delayed shipments', d: 'Test and ask "I would like to find all the delayed shipments".', go: BUILD, ok: x => ran(x, e => api(e, 'gttr', 200) && /delay/i.test(e.text) && /9100\dDBW|9100\dAJM|9100\dKLM|9100\dPQR/.test(e.reply || ''), 'test') },
    ],
  });
  PR.tut('joule-studio-codejam-5-skill-create', {
    about: `${CJ} The write service creates a shipment, or updates it when the shipment number exists.`,
    steps: [
      { t: 'Skill "Create Shipment" with five inputs and an output', d: 'Create › Joule Skill "Create Shipment" (description from the tutorial). Inputs shipmentid, srclocation, destlocation, datetime ("Pick up Date - Convert this into ISO 8601") required, carrier optional. Output "Created Shipment Id" (String, required).', go: BUILD,
        ok: x => !!cjSkill(x, a => ['shipmentid', 'srclocation', 'destlocation', 'datetime', 'carrier'].every(n => insNamed(a, n)) && (a.outs || []).length >= 1) },
      { t: 'Call createshipment with PostToGTT', d: `Add <b>Call Action</b> createshipment (GTTShipment). Create the destination variable ${code('PostToGTT')}. Bind the inputs as in the tutorial (altKey with a formula, plannedArrivalDateTime fixed).`, go: BUILD,
        ok: x => !!cjSkill(x, a => calls(a, (ac, st) => ac.spec === 'gttw' && !!st.cfg.dest && /shipmentid/i.test(JSON.stringify(st.cfg.map || {})))) },
      { t: 'End: Created Shipment Id', d: 'Map the output to Skill Inputs › shipmentid.', go: BUILD, ok: x => !!cjSkill(x, a => isCreate(a) && (a.outs || []).some(o => /shipmentid/i.test(String((a.endMap || {})[o.ident] || '')))) },
      { t: 'Condition "Is Carrier ID Empty?" and two messages', d: 'Add <b>Check Condition</b> (carrier is empty). In the If branch a <b>Send Message</b> "Create Shipment Message" (Illustrated Message, Success, "Shipment Id … created successfully in GTT"); in Default "Update Shipment Message" ("Carrier … has been updated for Shipment …"). Both with the View Shipment button.', go: BUILD,
        ok: x => !!cjSkill(x, a => isCreate(a) && has(a, 'Check Condition') && stepsOf(a).filter(s => s.type === 'Send Message').length >= 2) },
      { t: 'Test: create, track and update a shipment', d: 'Test with GetFromGTT = gttGetService and PostToGTT = gttwriteservice. Ask to create a shipment and give "Shipment ID: 91001&lt;number&gt;&lt;initials&gt; Source Location: SFO Destination Location: NYC Pick-up Date and Time: December 15, 2025 5:00:00 PM CET". Track it, then "Update the Shipment ID: &lt;your ID&gt; with the carrier Fly By Night".', go: BUILD,
        ok: x => x.did('s4-create', e => e.spec === 'gttw' && e.mode === 'create') && x.did('s4-create', e => e.spec === 'gttw' && e.mode === 'update' && !!e.carrier) },
    ],
  });
  const cjAgent = x => { const p = cjProj(x); const a = p && (p.artifacts || []).find(y => y.kind === 'Joule Agent'); return a ? { p, a } : null; };
  PR.tut('joule-studio-codejam-6-agent', {
    about: `${CJ} The document analysis <b>carrier-rates</b> (Control Tower › Document Grounding) holds the Carrier Selection Guide.`,
    steps: [
      { t: 'Agent for Logistics', d: 'Create › Joule Agent "Agent for Logistics" ("An agent to create OR update OR track shipments in GTT system, as well as to offer carrier options for shipments").', go: BUILD, ok: x => !!cjAgent(x) },
      { t: 'Expertise, instructions and context', d: 'Paste the expertise, the five-part instructions and the additional context from the tutorial.', go: BUILD, ok: x => { const o = cjAgent(x); return !!o && (o.a.expertise || '').length > 20 && (o.a.instructions || '').length > 100; } },
      { t: 'Model settings', d: 'Choose the LLM provider and models and turn the backup provider off. The CodeJam used OpenAI GPT-4o for both; today take OpenAI and <b>GPT-54 Auto</b> (GPT-5.4).', go: BUILD, ok: x => { const o = cjAgent(x); return !!o && !!(o.a.model || {}).base; }, manual: false },
      { t: 'The three skills as tools', d: 'Tools › Add Tool › <b>Joule Skill</b>: select all three skills.', go: BUILD, ok: x => { const o = cjAgent(x); return !!o && (o.a.tools || []).filter(t => t.kind === 'Joule Skill').length >= 3; } },
      { t: 'Document grounding: Carrier Selection Guide', d: 'Add Tool › <b>Documents</b>: name "Carrier Selection Guide", the description from the tutorial, document analysis <b>carrier-rates</b>. Save.', go: BUILD, ok: x => { const o = cjAgent(x); return !!o && (o.a.tools || []).some(t => t.kind === 'Documents' && t.da === 'carrier-rates'); } },
      { t: 'Let Joule interpret the agent output', d: 'At the bottom of the agent turn on <b>Allow Joule to interpret the output of the agent</b>. Save.', go: BUILD, ok: x => { const o = cjAgent(x); return !!o && (o.a.output || {}).interpret !== false; } },
      { t: 'Skills only through the agent', d: 'In each of the three skills open the Trigger and turn off <b>Allow skill to be started directly by a user</b>.', go: BUILD, ok: x => { const p = cjProj(x); return !!p && (p.artifacts || []).filter(a => a.kind === 'Joule Skill' && a.direct === false).length >= 3; } },
      { t: 'No confirmation in Track Shipment', d: 'Open Track Shipment, move getReadquery right after the trigger and delete the confirmation and status messages (a skill with a confirmation fails when an agent calls it).', go: BUILD,
        ok: x => !!cjSkill(x, a => isTrack(a) && !has(a, 'Confirmation Message')) },
    ],
  });
  PR.tut('joule-studio-codejam-7-test-agent', {
    about: CJ,
    steps: [
      { t: 'Create a shipment through the agent', d: 'Test the project (private environment, PostToGTT = gttwriteservice, GetFromGTT = gttGetService). Ask "Hello Joule, Could you please assist me in creating a Shipment?" and give the details it asks for.', go: BUILD,
        ok: x => ran(x, e => (e.steps || []).some(s => s.k === 'Agent') && api(e, 'gttw', ok2), 'test') },
      { t: 'Carrier suggestions from the document', d: 'Ask "Suggest the best carriers from SFO to NYC".', go: BUILD, ok: x => ran(x, e => (e.steps || []).some(s => s.tk === 'Documents') && /USD/.test(e.reply || ''), 'test') },
      { t: 'Update the carrier', d: 'Ask "Update the Shipment ID &lt;your ID&gt; with the carrier DHL. All other values remain the same".', go: BUILD, ok: x => x.did('s4-create', e => e.spec === 'gttw' && e.mode === 'update' && /dhl/i.test(e.carrier || '')) },
      { t: 'Track it, then list the delayed shipments', d: 'Ask "I want to track the shipment &lt;your ID&gt;", then "I would like to find all the delayed shipments". Stop testing.', go: BUILD,
        ok: x => ran(x, e => api(e, 'gttr', 200) && /track/i.test(e.text), 'test') && ran(x, e => api(e, 'gttr', 200) && /delay/i.test(e.text), 'test') },
    ],
  });
  PR.tut('joule-studio-codejam-9-release-deploy', {
    about: `${CJ} The whole project is released and deployed, so the currency subagent of part 8 comes along if you built it.`,
    steps: [
      { t: 'Release the project', d: 'Open your project, save, choose <b>Release</b> (version 1.0.0).', go: BUILD, ok: x => { const p = cjProj(x); return !!p && (p.versions || []).length > 0; } },
      { t: 'Deploy to Joule-Practice', d: 'Show project version › <b>Deploy</b> › <b>Joule-Practice</b>, with GetFromGTT = gttGetService and PostToGTT = gttwriteservice.', go: BUILD,
        ok: x => { const p = cjProj(x); const sh = (B().envs || []).filter(e => e.type === 'Shared').map(e => e.name); return !!p && (p.versions || []).some(v => v.state === 'Deployed' && (v.envs || [v.env]).some(n => sh.includes(n))); } },
      { t: 'Test in the shared environment', d: `${ENVS} › <b>Joule-Practice</b> › <b>Joule</b> tab › <b>Launch</b>, and try the logistics prompts again. Leave the "send to production Joule" switch off.`, go: CT('environments'),
        ok: x => ran(x, e => api(e, 'gttr', 200) || api(e, 'gttw', ok2), 'joule') },
    ],
  });
  PR.tut('joule-studio-codejam-10-wz', {
    about: 'SAP\'s page for this part is still a placeholder ("1 Across", one step). MyBTP uses the closest flow: Joule in your Work Zone site answers with your deployed logistics skills and agent.',
    steps: [
      { t: 'Use your deployed agent from the Work Zone site', d: 'Open SAP Build Work Zone › Site Directory and go to a site (turn on Joule in the site settings if its icon is missing). Open Joule there and ask "I want to track the shipment 91001DBW".', go: '#/workzone',
        ok: x => x.visited(/^#\/workzone\/site/) && ran(x, e => api(e, 'gttr', 200), 'joule') },
    ],
  });

  /* ===================== Joule Work ===================== */
  /* ===================== phase 6 batch 1: document grounding, CodeJam 8, AI Skills Library ===================== */
  Object.assign(PR.L, { jgAiDest: 'aicore-destination', jgOsDest: 'S3-object-store', jgOsKey: 'joule-docs-key', jgDa: 'maintenance-guidelines', jgProj: 'MaintenanceOrder_GROUNDING', jgAgent: 'Maintenance Compliance Agent', jgTool: 'Order Validation Documents',
    cjCur: 'Agent for Converting Currencies', cjMcp: 'cap-mcp-convert-currency', sklRepo: 'my-ai-skills', sklSlug: 'summarize-meeting-notes', sklInstall: 'aicore-admin-resources' });
  const L6 = PR.L; const m6 = PR.m;
  const JG = f => `<a href="practice/joule-grounding/${f}" download="${f}">${f}</a>`;
  const prop = (d, k) => ((d.props || []).find(p => p.k === k) || {}).v;
  const jgProj = x => x.added('bproj').find(p => p.name === L6.jgProj) || (B().projects || []).find(p => p.name === L6.jgProj && x.visited(new RegExp('^#/build/project/' + p.id)));
  const jgAgent = x => { const p = jgProj(x); const a = p && (p.artifacts || []).find(y => y.kind === 'Joule Agent' && /maintenance compliance/i.test(y.name)); return a ? { p, a } : null; };
  const jgDa = () => (B().docAnalyses || []).find(d => d.name === L6.jgDa);
  PR.tut('joulestudio-document-grounding', {
    about: `In MyBTP, Joule Studio classic edition and Joule run in the same subaccount ${m6(L6.build || 'Build-Dev')}, so each destination is created once. The documents go into the bucket of an SAP Object Store service key in ${m6('AI-Dev')}; the agent comes from your project of SAP's previous tutorial (joulestudio-agent-create).`,
    use: [['AI Core destination', `${m6(L6.jgAiDest)} (Build-Dev), from the service key ${m6('aicore-key')} of the SAP AI Core instance ${m6('aicore')} (AI-Dev)`], ['Object store', `service key ${m6(L6.jgOsKey)} of instance ${m6('objectstore')} (AI-Dev), folder ${m6('maintenance/')} of its bucket`], ['S3 destination', `${m6(L6.jgOsDest)} (Build-Dev)`], ['Document analysis', m6(L6.jgDa)], ['Project', `${m6(L6.jgProj)} (Save as New Project from MaintenanceOrder_SKILLS)`], ['Agent and tool', `${m6(L6.jgAgent)} with Documents tool ${m6(L6.jgTool)}`], ['Test', 'your Private environment']],
    steps: [
      { t: 'Destination for SAP AI Core', d: `Download ${JG('spba-aicore-destination.json')} and replace the placeholders with the values of the service key ${code('aicore-key')} of the SAP AI Core instance ${code('aicore')} (AI-Dev › Instances and Subscriptions): ${code('URL')} = serviceurls.AI_API_URL, ${code('clientId')}, ${code('clientSecret')}, ${code('tokenServiceURL')} = url + /oauth/token. In the cockpit (Build-Dev) choose <b>Connectivity › Destinations › Create › From File</b>, upload it, save and choose <b>Check Connection</b>.`,
        note: `The file sets the additional property ${code('sap-joule-studio-document-grounding-ai-core = true')}: without it the Control Tower does not offer the destination. A placeholder left in the file makes Check Connection fail.`, go: '#/cockpit/sa/sa-build/destinations',
        ok: x => x.added('sadest').some(o => o.d.name === L6.jgAiDest && prop(o.d, 'sap-joule-studio-document-grounding-ai-core') === 'true') && destCheck(x, new RegExp('^' + L6.jgAiDest + '$')) },
      { t: 'Put the two documents into the object store', d: `In the cockpit (AI-Dev) open the instance ${code('objectstore')} and create the service key ${code(L6.jgOsKey)}. Download ${JG('guidelines1.docx')} and ${JG('guidelines2.docx')}, upload both into ${code('~/projects/genai-practice')} in Business Application Studio, then in its terminal: ${code('aws configure set aws_access_key_id <access_key_id>')}, ${code('aws configure set aws_secret_access_key <secret_access_key>')}, ${code('aws configure set region <region>')}, and ${code('aws s3 cp guidelines1.docx s3://<bucket>/maintenance/')} (same for guidelines2.docx). ${code('aws s3 ls s3://<bucket>/maintenance/')} lists them.`,
        note: 'SAP\'s prerequisite only says "documents uploaded to the object store"; the AWS CLI is the usual way to do it. The key reaches only its own bucket (AccessDenied for others).', go: '#/cockpit/sa/sa-ai/instances',
        ok: x => ['guidelines1.docx', 'guidelines2.docx'].every(f => x.did('aws-s3', e => e.op === 'put' && e.key.endsWith(f))) },
      { t: 'Destination for the S3 object store', d: `Download ${JG('spba-s3-object-store-destination.json')} and fill it from ${code(L6.jgOsKey)}: ${code('URL')} and ${code('tokenServiceURL')} = https://&lt;host&gt;, ${code('clientId')} = access_key_id, ${code('clientSecret')} = secret_access_key, ${code('region')}, ${code('bucket')}, ${code('username')}. Create it from the file in Build-Dev (name ${code(L6.jgOsDest)}) and choose <b>Check Connection</b>.`,
        go: '#/cockpit/sa/sa-build/destinations', ok: x => x.added('sadest').some(o => o.d.name === L6.jgOsDest && prop(o.d, 'sap-joule-studio-document-grounding-object-store') === 'true') && destCheck(x, new RegExp('^' + L6.jgOsDest + '$')) },
      { t: 'Configure document grounding', d: `Lobby › <b>Control Tower › Document Grounding › Add</b>: name ${code(L6.jgDa)}, Next, AI Core destination ${code(L6.jgAiDest)}, Next, object store destination ${code(L6.jgOsDest)}, <b>Add</b>. Wait until the status changes from Pending to <b>Completed</b> (click the status for the details: both documents are indexed).`,
        note: 'If it ends in Error, the status details say why: usually the access key, secret or bucket of the S3 destination.', go: CT('document-grounding'),
        ok: () => { const d = jgDa(); return !!d && d.status === 'Completed' && ['guidelines1.docx', 'guidelines2.docx'].every(f => (d.docs || []).includes(f)); } },
      { t: `Save as a new project: ${L6.jgProj}`, d: `In the lobby open <b>MaintenanceOrder_SKILLS</b> (from the previous tutorial) › <b>Versions</b>, choose <b>⋯ › Save as New Project</b>, name it ${code(L6.jgProj)} and open it.`, note: 'Without the previous tutorial, create a new project of type Joule Agent and Skill with this name.', go: BUILD, ok: x => !!jgProj(x) },
      { t: `Create the agent ${L6.jgAgent}`, d: `<b>Create › Joule Agent</b>: name ${code(L6.jgAgent)}, description "Helps users understand, assess, and troubleshoot maintenance policies to ensure correct execution". Paste the expertise and instructions from SAP's step 4.`,
        go: BUILD, ok: x => { const o = jgAgent(x); return !!o && /maintenance orders/i.test(o.a.expertise || '') && (o.a.instructions || '').length > 80; } },
      { t: `Add the Documents tool ${L6.jgTool}`, d: `In <b>Tools</b> choose <b>Add Tool › Documents</b>: name ${code(L6.jgTool)}, the description from the tutorial, document analysis ${code(L6.jgDa)}. Add, then <b>Save</b>.`,
        go: BUILD, ok: x => { const o = jgAgent(x); return !!o && (o.a.tools || []).some(t => t.kind === 'Documents' && t.da === L6.jgDa); } },
      { t: 'Test: summary of the policy', d: 'Choose <b>Test</b>, select your private environment, Continue, and ask "Can you give me a short summary of our Maintenance Order Compliance policy, highlighting the main dos and don’ts?"', go: BUILD,
        ok: x => ran(x, e => (e.steps || []).some(s => s.tk === 'Documents') && /guidelines[12]\.docx/.test(e.reply || '') && /policy|dos/i.test(e.text), 'test') },
      { t: 'Test: partially confirmed orders', d: 'Ask "Is it a policy violation to execute or release a maintenance order that is only partially confirmed? Please explain the conditions when this is allowed or not, referencing the policy." The answer cites the status table (PCNF is executable). Stop testing.', go: BUILD,
        ok: x => ran(x, e => /partially confirmed/i.test(e.text) && /PCNF|Partially Confirmed/.test(e.reply || ''), 'test') },
    ],
  });

  const cjLogi = x => { const p = cjProj(x); const a = p && (p.artifacts || []).find(y => y.kind === 'Joule Agent' && /logistics/i.test(y.name)); return a ? { p, a } : null; };
  const cjCur = x => { const p = cjProj(x); const a = p && (p.artifacts || []).find(y => y.kind === 'Joule Agent' && /convert/i.test(y.name) && /currenc/i.test(y.name)); return a ? { p, a } : null; };
  PR.tut('joule-studio-codejam-8-subagent-mcp', {
    about: `${CJ} The instructors also run a CAP application as an MCP server for currency conversion; its destination ${code(L6.cjMcp)} is in Build-Dev and in Control Tower. MyBTP's server answers with fixed practice exchange rates.`,
    use: [['Project', 'your logistics project from CodeJam 3 to 7'], ['New agent', m6(L6.cjCur)], ['MCP server', `Currency Conversions, destination ${m6(L6.cjMcp)}`], ['Test', 'Private environment, PostToGTT = gttwriteservice, GetFromGTT = gttGetService']],
    steps: [
      { t: 'Create the empty agent', d: `In your logistics project choose <b>Overview › Create › Joule Agent</b>: name ${code(L6.cjCur)}, description "An agent for converting currencies and show the value of one currency in another currency".`, go: BUILD, ok: x => !!cjCur(x) },
      { t: 'Expertise, instructions and additional context', d: 'Paste the three texts of SAP\'s step 2: the expertise (converts currency amounts), the instruction to use <i>get_latest_base_currency</i> from the MCP server, and the additional context (show the conversion as a table).', go: BUILD,
        ok: x => { const o = cjCur(x); return !!o && /currenc/i.test(o.a.expertise || '') && /get_latest_base_currency/.test(o.a.instructions || '') && /table/i.test(o.a.context || ''); } },
      { t: 'Add the MCP server', d: `Choose <b>Add MCP Server</b>: name ${code('Currency Conversions')}, description "Use this MCP server for converting currencies", destination ${code(L6.cjMcp)}. The dialog shows the tool of the server: ${code('get_latest_base_currency')}. Choose <b>Add Server</b>, then <b>Save</b> the agent.`, go: BUILD,
        ok: x => { const o = cjCur(x); return !!o && (o.a.mcp || []).some(s => s.dest === L6.cjMcp); } },
      { t: 'Use it as a subagent of Agent for Logistics', d: 'Open <b>Agent for Logistics</b>, choose <b>Add Tool › Joule Agent</b>, select the currency agent, Add, Save.', note: 'Once an agent is a tool of another agent, it cannot be called directly.', go: BUILD,
        ok: x => { const o = cjLogi(x), c = cjCur(x); return !!o && !!c && (o.a.tools || []).some(t => t.kind === 'Joule Agent' && t.ref === c.a.id); } },
      { t: 'Change the instructions', d: 'In Agent for Logistics replace the first paragraph under <b>Suggest Carrier Options</b> with SAP\'s new text: show the carriers as a table of name and price and, for another currency, use the "Convert currencies" agent tool and show a USD column and one for the converted currency.', go: BUILD,
        ok: x => { const o = cjLogi(x); return !!o && /convert currencies/i.test(o.a.instructions || '') && /table/i.test(o.a.instructions || ''); } },
      { t: 'Test: carriers with prices in euros', d: 'Test the project (private environment, PostToGTT = gttwriteservice, GetFromGTT = gttGetService) and ask "Suggest the best carriers from SFO to NYC, and show prices in euros". In the timeline open the agent node: the logistics agent calls the document tool, then the currency agent, which calls get_latest_base_currency. Stop testing.', go: BUILD,
        ok: x => ran(x, e => (e.steps || []).some(s => s.tk === 'Joule Agent') && (e.steps || []).some(s => s.tk === 'MCP') && /EUR/.test(e.reply || ''), 'test') },
    ],
  });

  const sklRoot = () => `/home/user/projects/${L6.sklRepo}`;
  const sklFile = rel => { const sp = (S.build && S.build.devSpaces || []).find(s => s.name === (PR.L.devSpace || 'MyDevSpace')); return sp && sp.fs ? sp.fs[sklRoot() + '/' + rel] : undefined; };
  PR.tut('ai-skills-library', {
    about: `MyBTP has the AI Skills Library (switcher › AI Skills Library) with the catalog of skills.cloud.sap as of December 2026. Your own skill lives in a GitHub repository that you push from Business Application Studio (${m6(L6.devSpace || 'MyDevSpace')}); MyBTP keeps what you push. Joule Work Desktop is not generally available yet; the CLI works in the BAS terminal.`,
    use: [['Skill to install', m6(L6.sklInstall)], ['Your repository', `${m6('~/projects/' + L6.sklRepo)}, pushed to https://github.com/&lt;your user&gt;/${esc(L6.sklRepo)}.git`], ['Your skill', `${m6('skills/' + L6.sklSlug + '/SKILL.md')}`]],
    steps: [
      { t: 'Browse the library', d: 'Open the AI Skills Library, search by name or tag and narrow the results with <b>Classification</b> (Platform or Business) and <b>Publisher</b> (SAP or Third-Party); toggle grid and list. Open an item: author, category, trust level, tags, license, source repository and related items.', go: '#/skills', ok: x => x.did('skl-view') },
      { t: `Install ${L6.sklInstall}`, d: `Open ${code('AI Core Admin Resources')}. Option A: <b>Add to Joule Work Desktop</b>. Option C: copy the npx command and run it in the BAS terminal in ${code('~/projects/genai-practice')}; the skill lands in ${code('.agents/skills/' + L6.sklInstall + '/SKILL.md')}.`, go: '#/skills',
        ok: x => x.did('skl-install', e => e.slug === L6.sklInstall) },
      { t: 'Create your own skill', d: `In BAS create the folder ${code('~/projects/' + L6.sklRepo)} with ${code('skills/' + L6.sklSlug + '/SKILL.md')}: at the top ${code('name: Summarize Meeting Notes')} and ${code('description: ...')} (between --- lines), then the instructions of SAP's step 4. Add a ${code('README.md')} with the author and the license.`, go: () => go('#/bas/manager'),
        ok: () => { const md = sklFile(`skills/${L6.sklSlug}/SKILL.md`); const fm = window.SKL && md ? SKL.frontmatter(md) : {}; return !!fm.name && !!fm.description && !!(sklFile('README.md') || sklFile('LICENSE')); } },
      { t: 'Push it to your public GitHub repository and test it', d: `In ${code('~/projects/' + L6.sklRepo)}: ${code('git init')}, ${code('git add .')}, ${code('git commit -m "Add summarize-meeting-notes"')}, ${code('git remote add origin https://github.com/<your user>/' + L6.sklRepo + '.git')}, ${code('git push -u origin main')}. Test the install from your repository in ${code('~/projects/genai-practice')}: ${code('npx skills add <your user>/' + L6.sklRepo + ' --skill ' + L6.sklSlug)}.`, go: () => go('#/bas/manager'),
        ok: x => x.did('git-push', e => (e.files || []).includes(`skills/${L6.sklSlug}/SKILL.md`)) && x.did('skl-install', e => e.own && e.slug === L6.sklSlug) },
      { t: 'Register it in the library', d: `Choose <b>Submit Skills</b> (Register a New Skill): your repository URL, folder ${code('skills/' + L6.sklSlug)}, classification and business outcome. After the review your skill appears with the <b>Community</b> trust level (under Third-Party).`, go: '#/skills',
        ok: x => x.did('skl-onboard', e => e.slug === L6.sklSlug) },
    ],
  });

  PR.tut('get-productive-with-joule-work-for-financial-closing-advisor', {
    about: 'Two natural-language turns in Joule Work: name the gap, then describe the agent you want and get a paste-ready intent paragraph for Joule Studio. MyBTP has no live S/4HANA close; Joule Work answers without it, as in most tenants.',
    steps: [
      { t: 'Turn 1: ask the real close-day question', d: 'Open Joule Work › Conversations, start a new conversation and paste the Turn 1 prompt (three days into the August close, accruals, journal entries, reconciliations, intercompany, FX, sub-ledger tie-outs…). Read the answer as a specification: no off-the-shelf agent reads your live close data.', go: '#/joule-studio/conversations',
        ok: x => x.did('jw-msg', e => e.kind === 'gap' && (e.areas || []).length >= 4) },
      { t: 'Turn 2: describe the agent, ask for a paste-ready paragraph', d: 'In the same conversation paste the Turn 2 prompt (Financial Close Recommendation Agent, ranking by materiality, blocking, deadline and risk, tiers with evidence, recommend only, end with the single next thing).', go: '#/joule-studio/conversations',
        ok: x => x.did('jw-msg', e => e.kind === 'intent' && /Financial Close Recommendation Agent/i.test(e.name || '')) },
      { t: 'Check the anchors in the paragraph, then copy it', d: 'The paragraph must name the agent, the six areas, the four priorities, tiers with evidence, flagging, "admit missing data", "recommends only" and "single next action". If one is missing, ask Joule Work to add it.', go: '#/joule-studio/conversations',
        ok: x => x.did('jw-msg', e => e.kind === 'intent' && (e.prio || []).length >= 4 && ['tiers', 'evidence', 'flag', 'missing', 'recOnly', 'next'].every(k => (e.anchors || []).includes(k))) },
    ],
  });
  // names per tutorial, shown under "All names for this exercise"
  (() => {
    const m = PR.m; const U = {
      'joulestudio-skill-environment-setup': [['Destinations', `${m('S4HANA_MOCK')} (already in Build-Dev) and ${m('Badge_Service')} (you add it as a copy)`]],
      'joulestudio-skill-action-create': [['Action projects', `${m('BusinessPartnerActions')} (from ${m('S4HANA_MOCK')}) and ${m('BadgeActions')} (from ${m('Badge_Service')})`]],
      'joulestudio-skill-action-filter': [['Action project', `${m('FilterBusinessPartners')} (a copy of ${m('BusinessPartnerActions')})`], ['Joule project', m('SearchWithName')], ['Skill', m('SearchWithFirstName')], ['Destination variable', `${m('S4HANA_MOCK')} = destination ${m('S4HANA_MOCK')}`]],
      'joulestudio-skill-create': [['Joule project and skill', `${m('MyCreateBadge')} (MyBTP already has a sample named CreateBadge)`], ['Destination variables', `${m('S4HANA_MOCK')} and ${m('Badge_Service')}, set to the destinations of the same names`]],
      'joulestudio-skill-process': [['Process project', m('InitiateSecurityChecksViaEmail')], ['Process', m('SendEmailToSecurity')], ['Joule project and skill', m('BadgeSecurity')]],
      'joulestudio-agent-create': [['Destination', `${m('maintenance-service')} (from the file sample-maintenance-service.json)`], ['Joule project', `${m('MaintenanceOrder_SKILLS')} (imported)`], ['Agent', m('Maintenance Fulfillment Validator')], ['Testing', 'your Private environment']],
      'joule-studio-codejam-5-skill-create': [['Shipment ID', `${m('91001<number><initials>')}, for example 91001001HW`]],
    };
    Object.entries(U).forEach(([id, rows]) => { if (PR.items[id]) PR.items[id].use = rows; });
  })();
})();
