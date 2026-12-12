// Lists icon names used in js/*.js that are not in the SAP Horizon (v5) icon set bundled in vendor/ui5.js.
// Run from the repo root after `npm ci` in tools/ui5: node tools/check-icons.js
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, 'ui5/node_modules/@ui5/webcomponents-icons/dist/v5');
const have = new Set(fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => f.replace(/\.js$/, '')));
const used = new Map();
for (const f of fs.readdirSync(path.join(__dirname, '../js'))) {
  const src = fs.readFileSync(path.join(__dirname, '../js', f), 'utf8');
  const re = /(?:icon|name|end-icon)="([a-z0-9-]+)"|icon: '([a-z0-9-]+)'|'([a-z0-9-]+)'(?=\s*[,}\]])/g; let m;
  while ((m = re.exec(src))) { const n = m[1] || m[2]; if (n && !used.has(n)) used.set(n, f); }
  // ICONS map values and booster icons
  for (const mm of src.matchAll(/icon: '([a-z0-9-]+)'/g)) used.set(mm[1], f);
}
const bad = [...used].filter(([n]) => !have.has(n) && !/^[A-Z]/.test(n));
const ignore = new Set(['text', 'url', 'select', 'checkbox', 'switch', 'radio', 'checks', 'html', 'file', 'readonly', 'month', 'number', 'password', 'email', 'tel', 'textarea']);
console.log(bad.filter(([n]) => !ignore.has(n)).map(([n, f]) => `${n} (${f})`).join('\n') || 'all icons found');
