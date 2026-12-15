'use strict';
/** Usage: npm run create-admin -- you@example.com 'a-strong-password' ["Your Name"] */
const fs = require('fs');
const path = require('path');
try {
  for (const line of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
} catch (_) {}
const [email, password, name] = process.argv.slice(2);
if (!email || !password) { console.error("Usage: npm run create-admin -- email password [name]"); process.exit(1); }
const { accounts } = require('./server');
accounts.ensureAdmin(email, password, name).then((r) => { console.log('Admin ' + email + ': ' + r); process.exit(0); })
  .catch((e) => { console.error('Failed: ' + e.message); process.exit(1); });
