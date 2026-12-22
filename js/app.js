/* Start page and boot. */
'use strict';
Products.home = {
  title: 'MyBTP',
  page: () => {
    const tile = (href, icon, name, what) => `<a class="tile" href="${href}" style="display:block;color:inherit;text-decoration:none"><div class="row"><div class="icon-box"><ui5-icon name="${icon}"></ui5-icon></div><h3 style="margin:0">${name}</h3></div><p class="meta">${what}</p></a>`;
    return `<div class="home-hero"><h1>MyBTP · SAP BTP dummy interface</h1><p>A clickable imitation of the SAP BTP screens for learning when you have no real access. Menus, fields and dropdowns follow your SAP notes and public SAP tutorials. Nothing is real: there is no server, the data is made up, and everything you create is kept only in this browser.</p></div>
      <h2>Where to start</h2>
      <div class="cards">
        ${tile('#/practice', 'education', 'Practice', 'Every SAP tutorial for AI and Joule, done on these screens with checks for each step. Your work and progress sync to your private GitHub repo.')}
        ${tile('#/cockpit', 'cloud', 'BTP Cockpit', 'Global account, directories, subaccounts, entitlements, Service Marketplace, instances and subscriptions, Cloud Foundry, destinations, users, role collections, trust.')}
        ${tile('#/launchpad', 'lab', 'SAP AI Launchpad', 'Workspaces and resource groups, model library, chat, prompt editor, orchestration, prompt management, grounding, AI Core administration, ML operations.')}
        ${tile('#/aicore', 'source-code', 'SAP AI Core API console', 'AI Core has no UI. Get a token and call the REST API (scenarios, configurations, deployments, inference) against the same dummy data.')}
        ${tile('#/build', 'puzzle', 'SAP Build lobby', 'Create projects: SAP Build Apps, Process Automation, Joule agents and skills (classic Joule Studio). Actions, Store, Monitoring, Control Tower.')}
        ${tile('#/workzone', 'world', 'SAP Build Work Zone', 'Site Manager: Site Directory, Content Manager (apps, catalogs, groups, roles), Channel Manager. Open a site and use Joule in it.')}
        ${tile('#/joule-studio/develop', 'da', 'Joule Studio (new)', 'Intent-based: describe an agent, then let Joule write requirements, specification, code and tests, and deploy it.')}
        ${tile('#/joule', 'discussion', 'Joule', 'Chat with Joule. It knows a few rules plus any skill or agent you deploy.')}
        ${tile('#/task-center', 'task', 'SAP Task Center', 'One inbox for the approval tasks of your workflows and processes. Approve, reject, claim, forward, and name a substitute.')}
        ${tile('#/s4cloud', 'accounting-document-verification', 'SAP S/4HANA Cloud (practice)', 'The company behind your agents: journal entry proposals, line items, supplier invoices, sales orders, credit memo requests.')}
        ${tile('#/github', 'source-code', 'GitHub (practice)', 'The repositories you push from Business Application Studio: files, commits, branches, webhooks. AI Core and CI/CD read from here.')}
        ${tile('#/cicd', 'synchronize', 'SAP Continuous Integration and Delivery', 'Jobs that build, test and deploy your project after every push to GitHub. Repositories, credentials, webhooks, stages and logs.')}
      </div>
      <h2>Suggested learning paths</h2>
      <div class="grid2">
        <div class="card"><h3 style="margin-top:0">1. Account model and a first subscription</h3><ol class="small" style="line-height:1.7;padding-left:18px">
          <li>Cockpit → Account Explorer → <b>Create → Subaccount</b>.</li><li>Open it → <b>Entitlements → Configure Entitlements → Add Service Plans</b> (e.g. Cloud Transport Management, lite).</li>
          <li><b>Service Marketplace</b> → the service → <b>Create</b> (subscription).</li><li>Instances and Subscriptions → <b>Go to Application</b>: you get the "need at least the Viewer role" error.</li>
          <li>Security → Users → you → <b>Assign Role Collection</b> → try again.</li></ol></div>
        <div class="card"><h3 style="margin-top:0">2. Generative AI hub end to end</h3><ol class="small" style="line-height:1.7;padding-left:18px">
          <li>Cockpit → AI-Dev → Instances → <b>aicore</b> → view or create a <b>service key</b>.</li><li>AI Launchpad → <b>Workspaces → Add</b> a connection with that key, pick the <b>grounding</b> resource group.</li>
          <li>ML Operations → <b>Configurations → Create</b> (foundation-models, a model) → <b>Create Deployment</b>.</li><li>Try <b>Chat</b>, the <b>Prompt Editor</b> (save a template) and <b>Orchestration</b> with filtering and grounding.</li>
          <li>Call the same deployment from the <b>AI Core API console</b>.</li></ol></div>
        <div class="card"><h3 style="margin-top:0">3. A Joule skill and agent (classic Joule Studio)</h3><ol class="small" style="line-height:1.7;padding-left:18px">
          <li>Build lobby → <b>Connectors → Actions → Create</b> from the OData destination northwind; add actions, release, publish.</li><li>Lobby → <b>Create → Joule Agent and Skill</b>; create a skill, add inputs and a <b>Call Action</b> step; test it.</li>
          <li>Create an agent, give it the skill as a tool; test.</li><li><b>Release</b>, then <b>Deploy</b> to "shared env"; ask Joule.</li></ol></div>
        <div class="card"><h3 style="margin-top:0">4. A launchpad site with Joule</h3><ol class="small" style="line-height:1.7;padding-left:18px">
          <li>Work Zone → Content Manager → <b>New → App</b>; assign it to the <b>Everyone</b> role and to a group.</li><li>Site Directory → <b>Create Site</b> → Settings → <b>Enable Joule</b>.</li>
          <li>Go to site, open a tile, then ask Joule "What is my leave balance?"</li></ol></div>
      </div>
      <h2>Settings</h2><div class="card"><p class="small">The lightbulb button (Learning notes) in the shell bar hides or shows the blue learning notes. Notes marked <span class="badge warn">partly guessed</span> describe screens your sources did not show in full.</p>
        ${btn('Reset all dummy data', () => confirmDlg('Reset dummy data', 'Delete everything you created and start again from the sample data?', () => { resetState(); go('#/'); toast('Dummy data reset'); }, 'Reset', true), 'danger')}
        <span class="small muted">See <a href="GUESSES.md">GUESSES.md</a> for what is guessed.</span></div>`;
  },
};
loadState(); (window.AFTER_LOAD || []).forEach(f => { try { f(); } catch (e) { console.error(e); } }); save();
if (localStorage.getItem('btp-dummy-nolearn')) document.body.classList.add('nolearn');
render();
if (window.PRS) PRS.init();
