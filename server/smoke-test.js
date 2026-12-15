'use strict';
/**
 * Smoke test: starts the server in DEMO mode on a random port and checks the main behaviours.
 * Run with:  npm test
 */
process.env.ANTHROPIC_API_KEY = '';
process.env.DEMO_MODE = 'true';
process.env.RATE_LIMIT_ANALYZE_PER_MIN = '8';
process.env.RATE_LIMIT_API_PER_MIN = '500';
const os = require('os');
const fsx = require('fs');
const pathx = require('path');
process.env.DATA_DIR = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'bcv-test-'));
fsx.copyFileSync(pathx.join(__dirname, 'data', 'medicines.json'), pathx.join(process.env.DATA_DIR, 'medicines.json'));

const assert = require('assert');
const { createServer, buildPrescription, buildSkin, accounts } = require('./server');

// 1x1 PNG
const PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PNG = 'data:image/png;base64,' + PNG_B64;

async function main() {
  const server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  let passed = 0;
  const ok = (name) => { passed++; console.log('  ok  -', name); };
  const post = (p, body, headers) => fetch(base + p, {
    method: 'POST',
    headers: Object.assign({ 'content-type': 'application/json' }, headers || {}),
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });

  try {
    let r = await fetch(base + '/api/health');
    let j = await r.json();
    assert.strictEqual(r.status, 200); assert.strictEqual(j.demo, true); ok('health endpoint, demo mode');

    r = await fetch(base + '/');
    let t = await r.text();
    assert.strictEqual(r.status, 200); assert(t.includes('<html')); assert(r.headers.get('content-security-policy'));
    ok('index.html served with security headers');

    for (const f of ['/css/style.css', '/js/app.js', '/js/i18n.js', '/js/icons.js']) {
      r = await fetch(base + f); assert.strictEqual(r.status, 200, f); await r.text();
    }
    ok('static css/js files served');

    r = await fetch(base + '/..%2fserver%2fserver.js'); assert.notStrictEqual(r.status, 200); await r.text();
    r = await fetch(base + '/%2e%2e/.env'); assert.notStrictEqual(r.status, 200); await r.text();
    ok('path traversal blocked');

    r = await fetch(base + '/api/medicines?q=napa'); j = await r.json();
    assert(j.results.length === 1 && j.results[0].generic === 'paracetamol'); ok('medicine lookup: Napa -> paracetamol');

    r = await post('/api/prescription', { image: PNG, lang: 'bn' }); j = await r.json();
    assert.strictEqual(r.status, 200); assert.strictEqual(j.demo, true);
    const meds = j.result.medicines;
    assert(meds.length === 4);
    assert(meds[0].db_match && meds[0].use.includes('জ্বর'));
    assert(meds[3].readable === false && meds[3].confidence === 'low');
    assert(j.result.warnings.some((w) => w.type === 'unclear'));
    ok('prescription (demo): DB enrichment + unreadable flag');

    r = await post('/api/prescription', { image: 'data:image/png;base64,' + Buffer.from('not an image at all').toString('base64') });
    assert.strictEqual(r.status, 415); j = await r.json(); assert.strictEqual(j.error.code, 'invalid_type'); ok('fake image rejected by magic bytes');

    r = await post('/api/prescription', { image: 'data:image/png;base64,' + Buffer.alloc(11 * 1024 * 1024, 1).toString('base64') });
    assert.strictEqual(r.status, 413); await r.text(); ok('image over 10 MB rejected');

    r = await post('/api/prescription', 'not json'); assert.strictEqual(r.status, 400); await r.text(); ok('invalid JSON rejected');
    r = await fetch(base + '/api/prescription', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'x' });
    assert.strictEqual(r.status, 400); await r.text(); ok('wrong content-type rejected');

    r = await post('/api/skin', { image: PNG, lang: 'en', answers: { bleeding: true, itching: true, age: 30 } }); j = await r.json();
    assert.strictEqual(r.status, 200);
    assert(j.result.red_flags.length >= 1); assert.strictEqual(j.result.see_doctor_urgency, 'urgent');
    ok('skin: questionnaire red flag raises urgency');

    // pure-function checks
    const rx = buildPrescription({
      medicines: [
        { name: 'Brufen 400 mg tab', frequency: '1+0+1', readable: true, confidence: 'high' },
        { name: 'Clofenac 50', frequency: '1+0+1', readable: true, confidence: 'high' },
        { name: 'Napa', frequency: '1+1+1', readable: true, confidence: 'high' },
        { name: 'Ace', frequency: '1+1+1', readable: true, confidence: 'high' }
      ]
    }, 'en');
    assert(rx.warnings.some((w) => w.type === 'interaction'), 'NSAID interaction');
    assert(rx.warnings.some((w) => w.type === 'duplicate'), 'paracetamol duplicate');
    ok('interaction + duplicate-ingredient warnings');

    const unknown = buildPrescription({ medicines: [{ name: 'Zzzmed', generic: 'unknownium', readable: true }] }, 'bn');
    assert.strictEqual(unknown.medicines[0].db_match, false); assert.strictEqual(unknown.medicines[0].use, null);
    ok('unknown medicine is not given invented info');

    const conflict = buildPrescription({ medicines: [{ name: 'Napa', generic: 'ibuprofen', readable: true }] }, 'bn');
    assert.strictEqual(conflict.medicines[0].db_match, false); ok('conflicting generic name is not overridden by DB');

    const sk = buildSkin({ see_doctor_urgency: 'routine', possible_conditions: [{ name: 'x', confidence: 'bogus' }] }, { moleChange: true }, 'bn');
    assert.strictEqual(sk.see_doctor_urgency, 'urgent'); assert.strictEqual(sk.possible_conditions[0].confidence, 'low');
    ok('skin: output sanitised, changing mole -> urgent');


    // ---------- accounts, user panel, admin panel ----------
    const jar = {};
    const call = async (who, method, p, body) => {
      const headers = { 'content-type': 'application/json' };
      if (jar[who]) headers.cookie = jar[who];
      const resp = await fetch(base + p, { method, headers, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
      const sc = resp.headers.get('set-cookie');
      if (sc) jar[who] = sc.split(';')[0];
      const txt = await resp.text();
      let data = null; try { data = JSON.parse(txt); } catch (_) {}
      return { status: resp.status, data, headers: resp.headers };
    };

    for (const f of ['/login', '/panel', '/admin', '/css/panel.css', '/js/common.js', '/js/login.js', '/js/panel.js', '/js/admin.js', '/js/auth-nav.js']) {
      r = await fetch(base + f); assert.strictEqual(r.status, 200, f); await r.text();
    }
    ok('login / panel / admin pages and scripts served');

    r = await call('x', 'GET', '/api/admin/stats'); assert.strictEqual(r.status, 401);
    r = await call('x', 'GET', '/api/me/history'); assert.strictEqual(r.status, 401);
    ok('panel APIs require login');

    r = await call('alice', 'POST', '/api/auth/register', { name: 'Alice', email: 'Alice@Example.com', password: 'short' }); assert.strictEqual(r.status, 400);
    r = await call('alice', 'POST', '/api/auth/register', { name: 'Alice', email: 'Alice@Example.com', password: 'correct-horse-1' });
    assert.strictEqual(r.status, 201); assert.strictEqual(r.data.user.email, 'alice@example.com'); assert.strictEqual(r.data.user.role, 'user');
    assert(/HttpOnly/i.test(r.headers.get('set-cookie')) && /SameSite=Strict/i.test(r.headers.get('set-cookie')));
    assert(!JSON.stringify(r.data).includes('pass'));
    r = await call('dup', 'POST', '/api/auth/register', { name: 'A2', email: 'alice@example.com', password: 'correct-horse-1' }); assert.strictEqual(r.status, 409);
    ok('register: validation, lower-cased email, HttpOnly cookie, duplicate rejected');

    r = await call('alice2', 'POST', '/api/auth/login', { email: 'alice@example.com', password: 'wrong-password' }); assert.strictEqual(r.status, 401);
    r = await call('alice2', 'POST', '/api/auth/login', { email: 'alice@example.com', password: 'correct-horse-1' }); assert.strictEqual(r.status, 200);
    r = await call('alice', 'GET', '/api/me'); assert.strictEqual(r.data.user.name, 'Alice');
    ok('login works, wrong password rejected, /api/me returns the user');

    r = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example' }, body: JSON.stringify({ email: 'a@b.co', password: 'x' }) });
    assert.strictEqual(r.status, 403); await r.text(); ok('cross-origin POST rejected');

    // user history: save, list, view, isolation, delete
    const payload = { type: 'prescription', demo: true, lang: 'bn', result: { medicines: [{ name: 'Napa', readable: true }] } };
    r = await call('alice', 'POST', '/api/me/history', { payload }); assert.strictEqual(r.status, 201); const hid = r.data.id;
    r = await call('alice', 'POST', '/api/me/history', { payload: { type: 'bogus', result: {} } }); assert.strictEqual(r.status, 400);
    r = await call('alice', 'GET', '/api/me/history'); assert.strictEqual(r.data.items.length, 1); assert.strictEqual(r.data.items[0].summary, 'Napa');
    r = await call('alice', 'GET', '/api/me/history/' + hid); assert.strictEqual(r.status, 200); assert.strictEqual(r.data.result.medicines[0].name, 'Napa');
    await call('bob', 'POST', '/api/auth/register', { name: 'Bob', email: 'bob@example.com', password: 'another-pass-2' });
    r = await call('bob', 'GET', '/api/me/history/' + hid); assert.strictEqual(r.status, 404);
    r = await call('bob', 'GET', '/api/me/history'); assert.strictEqual(r.data.items.length, 0);
    ok('user history: save/list/view, other users cannot see it');

    // admin
    r = await call('bob', 'GET', '/api/admin/users'); assert.strictEqual(r.status, 403); ok('normal user blocked from admin API');
    assert.strictEqual(await accounts.ensureAdmin('boss@example.com', 'admin-pass-123', 'Boss'), 'created');
    assert.strictEqual(await accounts.ensureAdmin('boss@example.com', 'ignored', 'Boss'), 'exists');
    r = await call('boss', 'POST', '/api/auth/login', { email: 'boss@example.com', password: 'admin-pass-123' }); assert.strictEqual(r.data.user.role, 'admin');

    r = await call('boss', 'GET', '/api/admin/stats');
    assert.strictEqual(r.status, 200); assert.strictEqual(r.data.users.total, 3); assert(r.data.analyses.total >= 5); assert.strictEqual(r.data.per_day.length, 14);
    r = await call('boss', 'GET', '/api/admin/users?q=ali'); assert.strictEqual(r.data.items.length, 1); assert.strictEqual(r.data.items[0].saved, 1);
    assert(!JSON.stringify(r.data).includes('"pass"'));
    const aliceId = r.data.items[0].id;
    r = await call('boss', 'GET', '/api/admin/events?type=prescription'); assert(r.data.items.length >= 1);
    assert(!JSON.stringify(r.data).includes('Napa'), 'admin events must never contain health results');
    ok('admin: stats, user search (no password hashes), activity log without health content');

    r = await call('boss', 'PATCH', '/api/admin/users/' + aliceId, { disabled: true }); assert.strictEqual(r.status, 200);
    r = await call('alice', 'GET', '/api/me'); assert.strictEqual(r.data.user, null);
    r = await call('alice3', 'POST', '/api/auth/login', { email: 'alice@example.com', password: 'correct-horse-1' }); assert.strictEqual(r.status, 403);
    await call('boss', 'PATCH', '/api/admin/users/' + aliceId, { disabled: false });
    r = await call('boss', 'POST', '/api/admin/users/' + aliceId + '/reset-password'); assert.strictEqual(r.status, 200); assert(r.data.temp_password.length >= 8);
    r = await call('alice4', 'POST', '/api/auth/login', { email: 'alice@example.com', password: r.data.temp_password }); assert.strictEqual(r.status, 200);
    ok('admin: disable logs user out and blocks login, enable, password reset');

    const bossId = (await call('boss', 'GET', '/api/me')).data.user.id;
    r = await call('boss', 'PATCH', '/api/admin/users/' + bossId, { role: 'user' }); assert.strictEqual(r.status, 400);
    r = await call('boss', 'DELETE', '/api/admin/users/' + bossId); assert.strictEqual(r.status, 400);
    ok('admin cannot demote, disable or delete themselves / last admin');

    // medicines CRUD changes what the prescription reader recognises
    const med = { generic: 'testium', brands: ['Testo', 'Testo Plus'], group: 'testium', class: 'Test', use_bn: 'পরীক্ষা', use_en: 'For testing', side_bn: '', side_en: '', caution_bn: '', caution_en: '' };
    r = await call('boss', 'POST', '/api/admin/medicines', med); assert.strictEqual(r.status, 201);
    r = await call('boss', 'POST', '/api/admin/medicines', Object.assign({}, med, { generic: 'other', brands: ['Napa'] })); assert.strictEqual(r.status, 409);
    r = await call('boss', 'POST', '/api/admin/medicines', { generic: 'x', brands: [] }); assert.strictEqual(r.status, 400);
    r = await fetch(base + '/api/medicines?q=testo'); j = await r.json(); assert.strictEqual(j.results[0].generic, 'testium');
    assert.strictEqual(buildPrescription({ medicines: [{ name: 'Testo 5mg', readable: true, confidence: 'high' }] }, 'en').medicines[0].use, 'For testing');
    r = await call('boss', 'PUT', '/api/admin/medicines/testium', Object.assign({}, med, { use_en: 'Edited' })); assert.strictEqual(r.status, 200);
    r = await call('boss', 'DELETE', '/api/admin/medicines/testium'); assert.strictEqual(r.status, 200);
    r = await fetch(base + '/api/medicines?q=testo'); j = await r.json(); assert.strictEqual(j.results.length, 0);
    assert(JSON.parse(fsx.readFileSync(pathx.join(process.env.DATA_DIR, 'medicines.json'), 'utf8')).medicines.every((m) => m.generic !== 'testium'));
    ok('admin medicine CRUD: validation, brand conflict, live effect on reader, persisted');

    r = await call('boss', 'PUT', '/api/admin/settings', { announcement_bn: 'ঘোষণা', announcement_en: 'Notice', registration_open: false }); assert.strictEqual(r.status, 200);
    r = await fetch(base + '/api/public-config'); j = await r.json(); assert.strictEqual(j.announcement_en, 'Notice'); assert.strictEqual(j.registration_open, false);
    r = await call('carol', 'POST', '/api/auth/register', { name: 'Carol', email: 'carol@example.com', password: 'carol-pass-3' }); assert.strictEqual(r.status, 403);
    await call('boss', 'PUT', '/api/admin/settings', { registration_open: true });
    ok('admin settings: announcement is public, closing registration works');

    r = await call('alice', 'POST', '/api/auth/logout'); r = await call('alice', 'GET', '/api/me'); assert.strictEqual(r.data.user, null); ok('logout invalidates session');
    r = await call('alice4', 'DELETE', '/api/me', { password: 'wrong' }); assert.strictEqual(r.status, 400);
    r = await call('bob', 'DELETE', '/api/me', { password: 'another-pass-2' }); assert.strictEqual(r.status, 200);
    r = await call('boss', 'GET', '/api/admin/users?q=bob'); assert.strictEqual(r.data.items.length, 0); ok('account deletion removes the user');

    // rate limit (analyze limit is 8/min; 6 analyze calls were already made above, incl. rejected ones)
    let limited = false;
    for (let i = 0; i < 6 && !limited; i++) {
      r = await post('/api/prescription', { image: PNG }); await r.text();
      if (r.status === 429) limited = true;
    }
    assert(limited); ok('rate limiting returns 429');
  } catch (e) {
    console.error('\nFAILED:', e && e.stack ? e.stack : e);
    server.close();
    process.exit(1);
  }
  server.close();
  console.log(`\nAll ${passed} checks passed.`);
}
main();
