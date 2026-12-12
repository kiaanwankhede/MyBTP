// Click-through tests for MyBTP. Run: node tests/flows.js [name-filter]
// Needs Playwright (npm i -D playwright, or a global install). Opens index.html from disk, clicks through
// every flow below and fails on any page error or broken step. Screenshots of failures go to tests/out/.
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = 'file://' + path.resolve(__dirname, '..', 'index.html');
const OUT = path.join(__dirname, 'out');
const only = process.argv[2] || '';
const T = [];
const test = (name, fn) => T.push({ name, fn });

/* ---------- helpers ---------- */
function H(p) {
  const dlg = () => p.locator('ui5-dialog[open]').last();
  const h = {
    async go(route) { await p.goto(ROOT + route); await p.waitForTimeout(400); },
    async fresh(route = '#/') { await p.goto(ROOT + '#/'); await p.evaluate(() => localStorage.clear()); await p.goto(ROOT + route); await p.reload(); await p.waitForTimeout(600); },
    dlg,
    async btn(text, scope) { const l = (scope || p).locator('ui5-button', { hasText: text }).filter({ visible: true }).first(); await l.click(); await p.waitForTimeout(250); },
    async icon(tooltip, scope) { await (scope || p).locator(`ui5-button[tooltip="${tooltip}"]`).filter({ visible: true }).first().click(); await p.waitForTimeout(250); },
    async menu(text) { await p.locator('ui5-menu[open] ui5-menu-item', { hasText: text }).first().click(); await p.waitForTimeout(400); },
    async fill(name, value) { const el = dlg().locator(`[name="${name}"]`).first(); const tag = await el.evaluate(e => e.tagName);
      if (tag === 'UI5-TEXTAREA') await el.locator('textarea').fill(value); else await el.locator('input').fill(value); await p.waitForTimeout(100); },
    async select(name, text) { // pick an option by its visible text, the way a user does
      const el = dlg().locator(`ui5-select[name="${name}"]`).first(); await el.click(); await p.waitForTimeout(250);
      await p.locator('ui5-option', { hasText: text }).filter({ visible: true }).first().click(); await p.waitForTimeout(350); },
    async check(name, on = true) { const el = dlg().locator(`[name="${name}"]`).first(); const cur = await el.evaluate(e => !!e.checked); if (cur !== on) { const box = await el.boundingBox(); await el.click({ position: { x: 12, y: Math.min(box.height / 2, 18) } }); await p.waitForTimeout(300); } },
    async ok(text) { await h.btn(text, dlg()); await p.waitForTimeout(400); },
    async text() { return p.locator('#main').evaluate(m => m.innerText + ' ' + [...m.querySelectorAll('[title-text],[subtitle-text],[text],[header-text]')].map(e => ['title-text', 'subtitle-text', 'text', 'header-text'].map(a => e.getAttribute(a) || '').join(' ')).join(' ')); },
    async dlgText() { return dlg().evaluate(m => m.innerText + ' ' + [...m.querySelectorAll('[title-text],[text],[header-text]')].map(e => ['title-text', 'text', 'header-text'].map(a => e.getAttribute(a) || '').join(' ')).join(' ')); },
    async tab(text) { await p.locator('ui5-tabcontainer [role="tab"]', { hasText: new RegExp('^\\s*' + text.replace(/[()&]/g, m => '\\' + m)) }).filter({ visible: true }).first().click(); await p.waitForTimeout(350); },
    async expect(cond, msg) { if (!cond) throw new Error(msg); },
    async has(str, where) { const t = where === 'dlg' ? await h.dlgText() : await h.text(); if (!t.includes(str)) throw new Error(`expected "${str}" on ${where === 'dlg' ? 'the dialog' : 'the page'}`); },
    async hasNot(str) { const t = await h.text(); if (t.includes(str)) throw new Error(`did not expect "${str}"`); },
    state: () => p.evaluate(() => JSON.parse(localStorage.getItem('btp-dummy-state-v1'))),
    wait: ms => p.waitForTimeout(ms),
    async rowAction(name) { // "Actions" overflow button of the table row whose name cell has this text
      await p.locator('ui5-table-row', { has: p.locator('a', { hasText: new RegExp(`^${name}$`) }) }).locator('ui5-button[tooltip="Actions"]').first().click(); await p.waitForTimeout(300); },
  };
  return h;
}

/* ---------- cockpit: global account ---------- */
test('cockpit home: edit home and cards', async (h, p) => {
  await h.fresh('#/cockpit/ga/home');
  await h.has('Frequently Used Instances and Subscriptions'); await h.has('Subaccount Quick Access');
  await h.btn('Edit Home'); await h.icon('Remove from Home'); await h.btn('Save');
  let s = await h.state(); await h.expect(s.ga.home.cards.length === 6, 'a card should be removed');
  await h.btn('Edit Home'); await h.btn('Edit Cards'); await h.check('freq', true); await h.ok('Save'); await h.btn('Save');
  s = await h.state(); await h.expect(s.ga.home.cards.includes('freq'), 'card should be back');
});
test('cockpit explorer: create subaccount', async (h, p) => {
  await h.fresh('#/cockpit/ga/explorer');
  await h.btn('Create'); await h.menu('Subaccount');
  await h.fill('name', 'Test-SA'); await h.select('region', 'Europe (Frankfurt)');
  const sd = await h.dlg().locator('ui5-input[name="subdomain"]').evaluate(e => e.value); await h.expect(/test-sa/.test(sd), 'subdomain should be generated, got ' + sd);
  await h.ok('Create'); await h.has('Test-SA'); await h.has('Creating');
  await h.wait(2900); await h.go('#/cockpit/ga/explorer'); await h.hasNot('Creating');
  const s = await h.state(); await h.expect(s.ga.notif.items.some(n => /Test-SA/.test(n.t)), 'a notification should be added');
});
test('cockpit explorer: required fields', async (h, p) => {
  await h.fresh('#/cockpit/ga/explorer');
  await h.btn('Create'); await h.menu('Subaccount'); await h.ok('Create');
  const bad = await h.dlg().locator('[value-state="Negative"]').count(); await h.expect(bad >= 2, 'name and region should be marked');
});
test('cockpit explorer: directory create, edit, delete', async (h, p) => {
  await h.fresh('#/cockpit/ga/explorer');
  await h.btn('Create'); await h.menu('Directory');
  await h.fill('name', 'Dept-X'); await h.ok('Next Step'); await h.check('ent', true); await h.ok('Next Step'); await h.has('Dept-X', 'dlg'); await h.ok('Create');
  await h.has('Dept-X');
  await h.rowAction('Dept-X'); await h.menu('Edit'); await h.fill('name', 'Dept-Y'); await h.ok('Save'); await h.has('Dept-Y');
  await h.rowAction('Dept-Y'); await h.menu('Delete'); await h.ok('Delete'); await h.hasNot('Dept-Y');
});
test('cockpit explorer: one managing directory per path', async (h, p) => {
  await h.fresh('#/cockpit/ga/explorer');
  await h.btn('Create'); await h.menu('Directory'); await h.fill('name', 'Sub-Dir'); await h.select('parent', 'App_Dev_Dir');
  await h.ok('Next Step'); await h.check('ent', true); await h.ok('Next Step'); await h.ok('Create');
  await h.has('Only one directory in a path', 'dlg');
});
test('cockpit explorer: move subaccount', async (h, p) => {
  await h.fresh('#/cockpit/ga/explorer');
  await h.rowAction('Build-Dev'); await h.menu('Move'); await h.select('p', 'App_Dev_Dir'); await h.ok('Move');
  const s = await h.state(); await h.expect(s.subaccounts.find(x => x.name === 'Build-Dev').dir, 'should be in the directory');
});
test('cockpit explorer: delete needs force setting', async (h, p) => {
  await h.fresh('#/cockpit/ga/explorer');
  await h.rowAction('Build-Dev'); await h.menu('Delete'); await h.has('contains data', 'dlg'); await h.has('switched off', 'dlg'); await h.ok('Cancel');
  await h.icon('Global Account Settings'); await h.dlg().locator('#gsForce').click(); await h.ok('Save');
  await h.rowAction('Build-Dev'); await h.menu('Delete'); await h.check('force', true); await h.fill('c', 'Build-Dev'); await h.ok('Delete');
  await h.has('Deleting'); await h.wait(2900); await h.go('#/cockpit/ga/explorer'); await h.hasNot('Build-Dev');
});
test('cockpit explorer: tabs, filters, tiles, export', async (h, p) => {
  await h.fresh('#/cockpit/ga/explorer');
  await h.tab('Subaccounts ('); await h.has('Provider:');
  await p.locator('ui5-segmented-button-item', { hasText: 'Table' }).click(); await h.wait(300); await h.has('Used for Production');
  await h.tab('Directories &');
  const [dl] = await Promise.all([p.waitForEvent('download'), h.btn('Export')]); await h.expect(/account-structure/.test(dl.suggestedFilename()), 'export file');
});
test('cockpit: notifications bell and settings', async (h, p) => {
  await h.fresh('#/cockpit/ga/home');
  await p.locator('#shell').evaluate(sb => sb.dispatchEvent(new CustomEvent('notifications-click', { detail: { targetRef: sb } })));
  await h.wait(400); await p.locator('#notifPop ui5-button', { hasText: 'Mark All as Read' }).click(); await h.wait(300);
  let s = await h.state(); await h.expect(s.ga.notif.items.every(n => n.read), 'all read');
  await p.keyboard.press('Escape');
  await p.locator('#shell').evaluate(sb => sb.dispatchEvent(new CustomEvent('profile-click', { detail: { targetRef: sb } })));
  await h.wait(300); await h.menu('Settings'); await h.has('Notifications', 'dlg');
  await h.dlg().locator('ui5-button[tooltip="Details"]').first().click(); await h.wait(200); await h.ok('Save');
});
test('cockpit: switch global account, legal pages', async (h, p) => {
  await h.fresh('#/cockpit/ga/explorer');
  await h.btn('Switch Global Account'); await h.check('def', true); await h.ok('Continue');
  const s = await h.state(); await h.expect(s.ga.settings.defaultGa, 'default saved');
  for (const l of ['privacy-link', 'privacy', 'terms', 'disclosure', 'copyright', 'cookies']) { await h.go('#/cockpit/ga/legal/' + l); const t = await h.text(); await h.expect(t.length > 40, 'legal page ' + l); }
});

/* ---------- runner ---------- */
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });
  let fail = 0; let n = 0;
  for (const t of T.filter(t => t.name.includes(only))) {
    n++;
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: true, acceptDownloads: true });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|cdn|ERR_|net::|locale|CLDR|Failed to load resource/i.test(m.text())) errs.push(m.text()); });
    try { await t.fn(H(p), p); if (errs.length) throw new Error('page error: ' + errs.join(' | ')); console.log('ok   ', t.name); }
    catch (e) { fail++; console.log('FAIL ', t.name, '\n      ', e.message.split('\n')[0]); await p.screenshot({ path: path.join(OUT, t.name.replace(/[^a-z0-9]+/gi, '-') + '.png') }).catch(() => {}); }
    await ctx.close();
  }
  await b.close();
  console.log(`\n${n - fail}/${n} passed`);
  process.exit(fail ? 1 : 0);
})();
