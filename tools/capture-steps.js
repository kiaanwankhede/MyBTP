/* Takes one picture per practice step for the tutorials in RECIPES, by doing the steps on the MyBTP screens.
   Output: img/steps/<slug>/<n>.jpg and js/pr-shots.js (PR_SHOTS manifest). Run: node tools/capture-steps.js [slug] */
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = 'file://' + path.resolve(__dirname, '..', 'index.html'); const IMG = path.join(__dirname, '..', 'img', 'steps');
const W = ms => new Promise(r => setTimeout(r, ms));
function H(p) {
  const dlg = () => p.locator('ui5-dialog[open]').last();
  const h = {
    dlg, go: async r => { await p.evaluate(r => { location.hash = r; }, r); await W(700); },
    btn: async (t, sc) => { await (sc || p).locator('ui5-button', { hasText: t }).filter({ visible: true }).first().click(); await W(300); },
    ok: async t => { await h.btn(t, dlg()); await W(400); },
    menu: async t => { await p.locator('ui5-menu[open] ui5-menu-item', { hasText: t }).first().click(); await W(400); },
    fill: async (n, v) => { const el = dlg().locator(`[name="${n}"]`).first(); const tag = await el.evaluate(e => e.tagName); await el.locator(tag === 'UI5-TEXTAREA' ? 'textarea' : 'input').fill(v); await W(100); },
    select: async (n, t) => { await dlg().locator(`ui5-select[name="${n}"]`).first().click(); await W(250); await p.locator('ui5-option', { hasText: t }).filter({ visible: true }).first().click(); await W(350); },
  };
  return h;
}
const RECIPES = {
  'ai-core-launchpad-provisioning': async (h, p, shot) => {
    const saId = () => p.evaluate(() => (S.subaccounts.find(s => s.name === 'GenAI-Practice') || {}).id);
    await h.go('#/cockpit/ga/explorer'); await h.btn('Create'); await h.menu('Subaccount');
    await h.fill('name', 'GenAI-Practice'); await h.select('region', 'Europe (Frankfurt) - AWS'); await h.fill('subdomain', 'acme-learning-genai-practice'); await shot(1);
    await h.ok('Create'); await W(3200); const id = await saId();
    await h.go(`#/cockpit/sa/${id}/entitlements`); await h.btn(await p.locator('ui5-button', { hasText: 'Configure Entitlements' }).filter({ visible: true }).count() ? 'Configure Entitlements' : 'Edit'); await h.btn('Add Service Plans');
    await p.locator('#aspq input').fill('SAP AI Core'); await W(400); await p.locator('#aspl ui5-li', { hasText: 'SAP AI Core' }).first().click(); await W(400); await h.dlg().locator('ui5-checkbox[data-k^="aicore:extended"]').first().click({ position: { x: 10, y: 10 } }); await W(300); await shot(2);
    await p.locator('#aspok').click(); await W(300); await h.btn('Save'); await W(500);
    await h.go('#/cockpit/ga/boosters/aicore'); await h.btn('Start'); await h.ok('Next Step'); await W(300);
    await h.dlg().locator('ui5-radio-button[text="Select subaccount"]').click(); await W(300); await h.ok('Next Step'); await W(300);
    await h.select('sa', 'GenAI-Practice').catch(() => {}); await W(300); await shot(3);
    await p.keyboard.press('Escape'); await W(400);
    // the booster on an existing subaccount: instance and key as the booster leaves them
    await p.evaluate(id => { const sa = S.subaccounts.find(s => s.id === id); if (!sa.insts.some(i => i.svc === 'aicore')) sa.insts.push({ id: guid(), name: 'default_aicore', svc: 'aicore', plan: 'extended', env: 'Other', space: '', status: 'Created', created: now(), keys: [{ name: 'default_aicore-key', created: now() }], bindings: [] }); save(); }, id);
    await h.go(`#/cockpit/sa/${id}/instances`); await W(400); await p.locator('table.is-tbl tr', { hasText: 'default_aicore' }).locator('.is-act [tooltip="Actions"], .is-act [title="Actions"]').first().click(); await W(300); await h.menu('Create Service Key'); await W(300);
    await h.fill('name', 'aicore-practice-key'); await shot(4); await h.ok('Create'); await W(400);
    await h.go(`#/cockpit/sa/${id}/entitlements`); await h.btn(await p.locator('ui5-button', { hasText: 'Configure Entitlements' }).filter({ visible: true }).count() ? 'Configure Entitlements' : 'Edit'); await h.btn('Add Service Plans');
    await p.locator('#aspq input').fill('SAP AI Launchpad'); await W(400); await p.locator('#aspl ui5-li', { hasText: 'SAP AI Launchpad' }).first().click(); await W(400); await h.dlg().locator('ui5-checkbox[data-k^="ai-launchpad:standard"]').first().click({ position: { x: 10, y: 10 } }); await W(300); await shot(5);
    await p.locator('#aspok').click(); await W(300); await h.btn('Save'); await W(500);
    await h.go('#/cockpit/ga/boosters/ai'); await W(300); await h.btn('Start'); await W(400); await h.ok('Next Step'); await W(300);
    await h.dlg().locator('ui5-radio-button[text="Select subaccount"]').click(); await W(300); await h.ok('Next Step'); await W(300); await h.select('sa', 'GenAI-Practice').catch(() => {}); await W(400); await shot(6); await p.keyboard.press('Escape'); await W(300);
    await p.evaluate(id => { const sa = S.subaccounts.find(s => s.id === id); if (!sa.subs.some(s => s.svc === 'ai-launchpad')) sa.subs.push({ svc: 'ai-launchpad', plan: 'standard', status: 'Subscribed', created: now() }); save(); }, id);
    await h.go(`#/cockpit/sa/${id}/instances`); await W(500); await shot(7);
  },
};
(async () => {
  const only = process.argv[2]; const b = await chromium.launch(); const manifest = {};
  const mf = path.join(__dirname, '..', 'js', 'pr-shots.js'); try { Object.assign(manifest, JSON.parse(fs.readFileSync(mf, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, ''))); } catch (e) { /* new */ }
  for (const [slug, fn] of Object.entries(RECIPES)) {
    if (only && slug !== only) continue;
    const p = await b.newPage({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 }); const h = H(p);
    await p.goto(ROOT + '#/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await W(900);
    fs.mkdirSync(path.join(IMG, slug), { recursive: true }); const got = [];
    const shot = async n => { await p.evaluate(() => { if (window.PR) { PR.P.open = false; PR.draw(); } }); await W(200); await p.screenshot({ path: path.join(IMG, slug, `${n}.jpg`), type: 'jpeg', quality: 72 }); got[n - 1] = `img/steps/${slug}/${n}.jpg`; };
    await fn(h, p, shot); manifest[slug] = got; console.log(slug, got.filter(Boolean).length, 'pictures'); await p.close();
  }
  fs.writeFileSync(mf, `/* generated by tools/capture-steps.js: one picture per practice step */\nwindow.PR_SHOTS = ${JSON.stringify(manifest, null, 1)};\n`);
  await b.close();
})();
