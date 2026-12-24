/* Code projects from the lobby open in a dev space of SAP Business Application Studio (Code - OSS based IDE).
   Small version: the dev space starts, the generated project files show in an Explorer and can be edited (saved in this browser). */
'use strict';
(function () {
  const B = () => S.build;
  const camel = n => n.replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => c ? c.toUpperCase() : '').replace(/^./, c => c.toUpperCase());
  function scaffold(p) {
    const n = p.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-'); const E = camel(p.name);
    const cap = {
      'package.json': JSON.stringify({ name: n, version: '1.0.0', description: p.desc || 'A simple CAP project.', dependencies: { '@sap/cds': '^9', express: '^4' }, devDependencies: { '@cap-js/sqlite': '^2', '@sap/cds-dk': '^9' }, scripts: { start: 'cds-serve', watch: 'cds watch' }, cds: { requires: { db: { kind: 'sqlite' } } } }, null, 2),
      'db/schema.cds': `namespace ${n.replace(/-/g, '.')};\n\nusing { cuid, managed } from '@sap/cds/common';\n\nentity ${E}Items : cuid, managed {\n  title       : String(100);\n  description : String(1000);\n  status      : String(20) default 'New';\n}\n`,
      'srv/service.cds': `using { ${n.replace(/-/g, '.')} as db } from '../db/schema';\n\nservice ${E}Service {\n  entity Items as projection on db.${E}Items;\n}\n\nannotate ${E}Service.Items with @odata.draft.enabled;\n`,
      'app/items/webapp/manifest.json': JSON.stringify({ 'sap.app': { id: n + '.items', type: 'application', dataSources: { mainService: { uri: `/odata/v4/${n}/`, type: 'OData', settings: { odataVersion: '4.0' } } } }, 'sap.ui5': { routing: { targets: { ItemsList: { type: 'Component', name: 'sap.fe.templates.ListReport' } } } } }, null, 2),
      'mta.yaml': `_schema-version: 3.3.0\nID: ${n}\nversion: 1.0.0\nmodules:\n  - name: ${n}-srv\n    type: nodejs\n    path: gen/srv\n    requires:\n      - name: ${n}-auth\n      - name: ${n}-db\nresources:\n  - name: ${n}-auth\n    type: org.cloudfoundry.managed-service\n    parameters: { service: xsuaa, service-plan: application }\n  - name: ${n}-db\n    type: com.sap.xs.hdi-container\n    parameters: { service: hana, service-plan: hdi-shared }\n`,
      'README.md': `# ${p.name}\n\n${p.desc || ''}\n\nRun \`cds watch\` in a terminal, then open the Fiori preview of Items.\n`,
    };
    const T = p.type;
    if (T === 'Full-Stack Java') { delete cap['package.json']; cap['pom.xml'] = `<project>\n  <modelVersion>4.0.0</modelVersion>\n  <groupId>customer</groupId>\n  <artifactId>${n}</artifactId>\n  <version>1.0.0-SNAPSHOT</version>\n  <packaging>pom</packaging>\n  <properties>\n    <cds.services.version>4.0.0</cds.services.version>\n    <spring.boot.version>3.4.0</spring.boot.version>\n  </properties>\n  <modules>\n    <module>srv</module>\n  </modules>\n</project>\n`; cap[`srv/src/main/java/customer/${n.replace(/-/g, '_')}/Application.java`] = `package customer.${n.replace(/-/g, '_')};\n\nimport org.springframework.boot.SpringApplication;\nimport org.springframework.boot.autoconfigure.SpringBootApplication;\n\n@SpringBootApplication\npublic class Application {\n  public static void main(String[] args) {\n    SpringApplication.run(Application.class, args);\n  }\n}\n`; }
    if (T === 'SAP Fiori application') return { 'webapp/manifest.json': cap['app/items/webapp/manifest.json'], 'webapp/Component.js': `sap.ui.define(["sap/fe/core/AppComponent"], function (Component) {\n  "use strict";\n  return Component.extend("${n}.Component", { metadata: { manifest: "json" } });\n});\n`, 'ui5.yaml': `specVersion: "4.0"\nmetadata:\n  name: ${n}\ntype: application\nserver:\n  customMiddleware:\n    - name: fiori-tools-proxy\n      configuration:\n        backend:\n          - path: /sap\n            destination: S4HANA_MOCK\n`, 'package.json': JSON.stringify({ name: n, version: '0.0.1', devDependencies: { '@sap/ux-ui5-tooling': '1', '@ui5/cli': '^4' }, scripts: { start: 'fiori run --open "test/flpSandbox.html"' } }, null, 2) };
    if (T === 'Mobile Application') return { 'Application.app': JSON.stringify({ MainPage: '/' + n + '/Pages/Main.page', OnLaunch: '/' + n + '/Rules/OnLaunch.js', Version: '1.0.0', _Name: n }, null, 2), 'Pages/Main.page': JSON.stringify({ Caption: p.name, Controls: [{ _Type: 'Control.Type.SectionedTable', Sections: [{ _Type: 'Section.Type.ObjectTable', Target: { Service: '/' + n + '/Services/main.service', EntitySet: 'Items' } }] }], _Type: 'Page' }, null, 2), 'Rules/OnLaunch.js': `export default function OnLaunch(clientAPI) {\n  return clientAPI.executeAction('/${n}/Actions/Service/InitializeOffline.action');\n}\n` };
    if (T === 'SAP HANA Cloud Intelligent Data Applications') return { 'db/src/.hdiconfig': JSON.stringify({ file_suffixes: { hdbtable: { plugin_name: 'com.sap.hana.di.table' }, hdbview: { plugin_name: 'com.sap.hana.di.view' }, hdbprocedure: { plugin_name: 'com.sap.hana.di.procedure' } } }, null, 2), 'db/src/tables/ORDERS.hdbtable': 'COLUMN TABLE "ORDERS" (\n  "ID" INTEGER PRIMARY KEY,\n  "CUSTOMER" NVARCHAR(100),\n  "AMOUNT" DECIMAL(15, 2),\n  "CREATED_AT" TIMESTAMP\n)\n', 'db/src/views/ORDER_TOTALS.hdbview': 'VIEW "ORDER_TOTALS" AS\n  SELECT "CUSTOMER", SUM("AMOUNT") AS "TOTAL"\n  FROM "ORDERS" GROUP BY "CUSTOMER"\n', 'mta.yaml': cap['mta.yaml'] };
    if (T === 'Full-Stack ABAP') return { [`src/z${n.replace(/-/g, '_')}.bdef.asbdef`]: `managed implementation in class zbp_${n.replace(/-/g, '_')} unique;\nstrict ( 2 );\nwith draft;\n\ndefine behavior for Z${E.toUpperCase()} alias Item\npersistent table z${n.replace(/-/g, '_')}_a\ndraft table z${n.replace(/-/g, '_')}_d\nlock master total etag LastChangedAt\nauthorization master ( instance )\n{\n  create; update; delete;\n  field ( numbering : managed, readonly ) ItemUUID;\n}\n`, 'README.md': cap['README.md'] };
    return cap;
  }
  function tree(files) {
    const root = {};
    Object.keys(files).sort().forEach(f => { let n = root; f.split('/').forEach((part, i, a) => { if (i === a.length - 1) n[part] = f; else n = n[part] = n[part] || {}; }); });
    return root;
  }
  const UI = { file: null, open: {}, term: true };
  SB.pages.bas = ctx => {
    SB.ensure();
    const p = B().projects.find(x => x.id === ctx.parts[1]); if (!p) return illus('NoData', 'Project not found', 'It may have been deleted.', `<ui5-button data-cb="${cb(() => go(SB.H('lobby')))}">Go to the Lobby</ui5-button>`);
    const sp = B().devSpaces.find(s => s.name === p.devSpace) || B().devSpaces[0];
    if (sp.status !== 'RUNNING') {
      if (!sp._starting) { sp._starting = true; setTimeout(() => { sp.status = 'RUNNING'; delete sp._starting; save(); render(); }, 1800); }
      return { full: true, cls: 'bas-page', html: `<div class="bas-start"><ui5-busy-indicator active size="L"></ui5-busy-indicator><h2>Starting dev space ${esc(sp.name)}</h2><p>The dev space was stopped. It is starting so that ${esc(p.name)} can open.</p></div>` };
    }
    if (!p.files) { p.files = scaffold(p); save(); }
    if (!UI.file || !p.files[UI.file] || UI.pid !== p.id) { UI.pid = p.id; UI.file = Object.keys(p.files).find(f => /schema\.cds|manifest\.json|\.bdef|\.hdbtable|Main\.page/.test(f)) || Object.keys(p.files)[0]; }
    const walk = (node, path, depth) => Object.entries(node).sort(([a, x], [b, y]) => (typeof x === 'string') - (typeof y === 'string') || a.localeCompare(b)).map(([k, x]) => {
      if (typeof x === 'string') return `<div class="bas-f ${x === UI.file ? 'on' : ''}" style="padding-left:${depth * .75 + 1.25}rem" data-cb="${cb(() => { UI.file = x; render(); })}"><ui5-icon name="document-text"></ui5-icon>${esc(k)}</div>`;
      const key = path + k; const open = UI.open[key] !== false;
      return `<div class="bas-f dir" style="padding-left:${depth * .75 + .25}rem" data-cb="${cb(() => { UI.open[key] = !open; render(); })}"><ui5-icon name="${open ? 'slim-arrow-down' : 'slim-arrow-right'}"></ui5-icon>${esc(k)}</div>${open ? walk(x, key + '/', depth + 1) : ''}`;
    }).join('');
    const lines = p.files[UI.file].split('\n').length;
    const term = p.type.startsWith('Full-Stack') && p.type !== 'Full-Stack ABAP' ? `user: ${esc(p.name)} $ cds watch\n[cds] - loaded model from 3 file(s)\n[cds] - connect to db > sqlite { url: ':memory:' }\n[cds] - serving ${esc(camel(p.name))}Service { path: '/odata/v4/${esc(p.name.toLowerCase())}' }\n[cds] - server listening on { url: 'http://localhost:4004' }` : `user: ${esc(p.name)} $ `;
    return { full: true, cls: 'bas-page', html: `<div class="bas-root">
      <div class="bas-top"><span class="bas-brand">SAP Business Application Studio</span><span class="bas-sp">${esc(sp.name)} · ${esc(sp.kind)}</span><span class="grow"></span><a href="#/build/lobby" class="bas-back">Back to the SAP Build lobby</a></div>
      <div class="bas-main"><div class="bas-act">${['documents', 'search', 'source-code', 'play', 'sys-find', 'settings'].map((i, n) => `<ui5-icon name="${i}" class="${n === 0 ? 'on' : ''}"></ui5-icon>`).join('')}</div>
        <div class="bas-exp"><div class="bas-h">EXPLORER</div><div class="bas-proj">${esc(p.name.toUpperCase())}</div>${walk(tree(p.files), '', 0)}</div>
        <div class="bas-ed"><div class="bas-tab">${esc(UI.file.split('/').pop())}</div><div class="bas-code"><pre class="bas-ln">${Array.from({ length: lines }, (_, i) => i + 1).join('\n')}</pre><textarea id="basTxt" spellcheck="false">${esc(p.files[UI.file])}</textarea></div>
          <div class="bas-term"><div class="bas-h">TERMINAL</div><pre>${term}</pre></div></div></div>
      <div class="bas-status"><span>main</span><span>${esc(UI.file)}</span><span class="grow"></span><span>Ln ${lines}</span><span>UTF-8</span><span>Saved</span></div></div>`,
    after: () => { const t = $('#basTxt'); if (t) t.addEventListener('input', () => { p.files[UI.file] = t.value; p.modified = Date.now(); save(); }); } };
  };
})();
