'use strict';
/**
 * Accounts, user panel and admin panel API (zero dependencies).
 *
 * Storage: one JSON file (DATA_DIR/store.json), written atomically. Good for a small
 * deployment (hundreds of users). For heavy traffic move this to a real database.
 *
 * Privacy: uploaded images are NEVER stored. A user's saved history holds only the text
 * result and only when the user presses "Save". The admin panel shows usage METADATA
 * (type, time, ok/failed, demo) and never a user's health results.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);

const SESSION_DAYS = 14;
const MAX_HISTORY_PER_USER = 100;
const MAX_EVENTS = 5000;
const MAX_RESULT_BYTES = 100 * 1024;

function createAccounts(deps) {
  const { AppError, readJson, sendJson, rateLimited, clientIp, DB, rebuildIndex, dataDir, medFile, info } = deps;
  const STORE_FILE = path.join(dataDir, 'store.json');

  // ---------- store ----------
  let S = { users: [], sessions: [], history: [], events: [], settings: {} };
  const DEFAULT_SETTINGS = { announcement_bn: '', announcement_en: '', registration_open: true };
  function load() {
    try {
      const j = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      S = Object.assign(S, j);
    } catch (_) { /* first run */ }
    S.settings = Object.assign({}, DEFAULT_SETTINGS, S.settings || {});
  }
  function atomicWrite(file, text) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, text, { mode: 0o600 });
    fs.renameSync(tmp, file);
  }
  function save() { atomicWrite(STORE_FILE, JSON.stringify(S)); }
  load();

  // ---------- helpers ----------
  const E = (s, c, bn, en) => new AppError(s, c, bn, en);
  const ERR = {
    auth: () => E(401, 'unauthorized', 'আগে লগইন করুন।', 'Please log in first.'),
    forbidden: () => E(403, 'forbidden', 'এই কাজের অনুমতি নেই।', 'You are not allowed to do this.'),
    badInput: (bn, en) => E(400, 'bad_input', bn, en),
    notFound: () => E(404, 'not_found', 'পাওয়া যায়নি।', 'Not found.'),
    badLogin: () => E(401, 'bad_login', 'ইমেইল বা পাসওয়ার্ড ঠিক নয়।', 'Incorrect email or password.'),
    disabled: () => E(403, 'disabled', 'এই অ্যাকাউন্টটি বন্ধ করা আছে। অ্যাডমিনের সাথে যোগাযোগ করুন।', 'This account is disabled. Please contact the admin.'),
    csrf: () => E(403, 'bad_origin', 'অনুরোধটি গ্রহণযোগ্য নয়।', 'Request rejected.'),
    rate: () => E(429, 'rate_limited', 'অল্প সময়ে অনেক চেষ্টা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।', 'Too many attempts. Please try again in a minute.')
  };
  const id = () => crypto.randomBytes(8).toString('hex');
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
  const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
  const pub = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, disabled: !!u.disabled, created: u.created, last_login: u.last_login || null });

  async function hashPassword(pw) {
    const salt = crypto.randomBytes(16);
    const h = await scrypt(pw, salt, 64);
    return salt.toString('hex') + ':' + h.toString('hex');
  }
  const DUMMY_HASH = '00'.repeat(16) + ':' + '00'.repeat(64);
  async function verifyPassword(pw, stored) {
    const [saltHex, hashHex] = String(stored).split(':');
    const h = await scrypt(pw, Buffer.from(saltHex, 'hex'), 64);
    const want = Buffer.from(hashHex, 'hex');
    return want.length === h.length && crypto.timingSafeEqual(want, h);
  }
  function checkPassword(pw) {
    if (typeof pw !== 'string' || pw.length < 8) throw ERR.badInput('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।', 'Password must be at least 8 characters.');
    if (pw.length > 128) throw ERR.badInput('পাসওয়ার্ড অনেক বড়।', 'Password is too long.');
  }

  // ---------- sessions ----------
  function parseCookies(req) {
    const out = {};
    for (const part of String(req.headers.cookie || '').split(';')) {
      const i = part.indexOf('=');
      if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    }
    return out;
  }
  function isSecure(req) {
    return String(process.env.COOKIE_SECURE).toLowerCase() === 'true' ||
      (String(process.env.TRUST_PROXY).toLowerCase() === 'true' && req.headers['x-forwarded-proto'] === 'https');
  }
  function setCookie(res, req, token, maxAgeSec) {
    const parts = ['bcv_sid=' + token, 'HttpOnly', 'SameSite=Strict', 'Path=/', 'Max-Age=' + maxAgeSec];
    if (isSecure(req)) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
  }
  function startSession(res, req, user) {
    const now = Date.now();
    S.sessions = S.sessions.filter((s) => s.exp > now);
    const mine = S.sessions.filter((s) => s.uid === user.id);
    if (mine.length >= 10) { const drop = new Set(mine.slice(0, mine.length - 9).map((s) => s.h)); S.sessions = S.sessions.filter((s) => !drop.has(s.h)); }
    const token = crypto.randomBytes(32).toString('hex');
    S.sessions.push({ h: sha(token), uid: user.id, exp: now + SESSION_DAYS * 86400000 });
    user.last_login = new Date(now).toISOString();
    setCookie(res, req, token, SESSION_DAYS * 86400);
  }
  function currentUser(req) {
    const token = parseCookies(req).bcv_sid;
    if (!token) return null;
    const h = sha(token);
    const s = S.sessions.find((x) => x.h === h && x.exp > Date.now());
    if (!s) return null;
    const u = S.users.find((x) => x.id === s.uid);
    if (!u || u.disabled) return null;
    return u;
  }
  const requireUser = (req) => { const u = currentUser(req); if (!u) throw ERR.auth(); return u; };
  const requireAdmin = (req) => { const u = requireUser(req); if (u.role !== 'admin') throw ERR.forbidden(); return u; };

  function sameOrigin(req) {
    const o = req.headers.origin;
    if (!o) return true;
    try { return new URL(o).host === req.headers.host; } catch (_) { return false; }
  }

  // ---------- events (metadata only, never content) ----------
  function logEvent(ev) {
    S.events.push(Object.assign({ t: Date.now() }, ev));
    if (S.events.length > MAX_EVENTS) S.events.splice(0, S.events.length - MAX_EVENTS);
    try { save(); } catch (e) { console.error('[store] save failed:', e.message); }
  }
  function logAnalysis(req, ev) {
    try {
      const u = currentUser(req);
      logEvent({ type: ev.type, ok: !!ev.ok, demo: !!ev.demo, uid: u ? u.id : null, code: ev.code || null });
    } catch (_) { /* never break a request because of logging */ }
  }

  // ---------- admin seeding ----------
  async function ensureAdmin(email, password, name) {
    email = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new Error('Invalid admin email');
    let u = S.users.find((x) => x.email === email);
    if (u) {
      if (u.role !== 'admin') { u.role = 'admin'; save(); return 'promoted'; }
      return 'exists';
    }
    checkPassword(password);
    S.users.push({ id: id(), name: name || 'Admin', email, pass: await hashPassword(password), role: 'admin', disabled: false, created: new Date().toISOString() });
    save();
    return 'created';
  }

  // ---------- medicines (admin editable) ----------
  const MED_TEXT = ['class', 'use_bn', 'use_en', 'side_bn', 'side_en', 'caution_bn', 'caution_en'];
  function validMedicine(body) {
    const generic = clean(body.generic, 80).toLowerCase();
    if (!/^[a-z0-9][a-z0-9 \-+]{1,78}$/.test(generic)) throw ERR.badInput('জেনেরিক নাম ইংরেজিতে দিন (যেমন: paracetamol)।', 'Generic name must be in English letters (e.g. paracetamol).');
    const brands = (Array.isArray(body.brands) ? body.brands : String(body.brands || '').split(','))
      .map((b) => clean(String(b), 60)).filter(Boolean).slice(0, 40);
    if (!brands.length) throw ERR.badInput('অন্তত একটি ব্র্যান্ড নাম দিন।', 'Add at least one brand name.');
    const m = { generic, brands, group: clean(body.group, 60).toLowerCase() || generic };
    for (const k of MED_TEXT) m[k] = clean(body[k], 600);
    if (!m.use_bn || !m.use_en) throw ERR.badInput('ব্যবহার (বাংলা ও ইংরেজি) দেওয়া আবশ্যক।', 'Use / indication (Bangla and English) is required.');
    return m;
  }
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9ঀ-৿\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  function brandConflict(m, ignoreGeneric) {
    for (const other of DB.medicines) {
      if (other.generic === ignoreGeneric) continue;
      const taken = new Set([norm(other.generic), ...other.brands.map(norm)]);
      for (const b of [m.generic, ...m.brands]) if (taken.has(norm(b))) return b;
    }
    return null;
  }
  function saveMedicines() {
    atomicWrite(medFile, JSON.stringify(DB, null, 2));
    rebuildIndex();
  }

  // ---------- stats ----------
  function dayKey(t) { return new Date(t).toISOString().slice(0, 10); }
  function adminStats() {
    const now = Date.now();
    const analyses = S.events.filter((e) => e.type === 'prescription' || e.type === 'skin');
    const days = [];
    for (let i = 13; i >= 0; i--) days.push(dayKey(now - i * 86400000));
    const perDay = Object.fromEntries(days.map((d) => [d, { prescription: 0, skin: 0 }]));
    for (const e of analyses) { const d = perDay[dayKey(e.t)]; if (d && e.ok) d[e.type]++; }
    const week = now - 7 * 86400000;
    return {
      users: {
        total: S.users.length,
        admins: S.users.filter((u) => u.role === 'admin').length,
        disabled: S.users.filter((u) => u.disabled).length,
        new_7d: S.users.filter((u) => Date.parse(u.created) > week).length,
        active_7d: S.users.filter((u) => u.last_login && Date.parse(u.last_login) > week).length
      },
      analyses: {
        total: analyses.length,
        ok: analyses.filter((e) => e.ok).length,
        failed: analyses.filter((e) => !e.ok).length,
        prescription: analyses.filter((e) => e.type === 'prescription' && e.ok).length,
        skin: analyses.filter((e) => e.type === 'skin' && e.ok).length,
        demo: analyses.filter((e) => e.demo).length,
        live: analyses.filter((e) => !e.demo && e.ok).length,
        last_24h: analyses.filter((e) => e.t > now - 86400000).length,
        anonymous: analyses.filter((e) => !e.uid).length
      },
      saved_history: S.history.length,
      medicines: DB.medicines.length,
      per_day: days.map((d) => ({ day: d, prescription: perDay[d].prescription, skin: perDay[d].skin }))
    };
  }

  // ---------- routing ----------
  function summarize(rec) {
    const r = rec.result || {};
    if (rec.type === 'prescription') return (r.medicines || []).filter((m) => m && m.readable && m.name).slice(0, 3).map((m) => m.name).join(', ');
    return (r.possible_conditions && r.possible_conditions[0] && r.possible_conditions[0].name) || '';
  }

  function ensureLastAdmin(target, change) {
    // never leave the system without an active admin
    const admins = S.users.filter((u) => u.role === 'admin' && !u.disabled && u.id !== target.id);
    if (target.role === 'admin' && !admins.length && change) {
      throw ERR.badInput('অন্তত একজন সক্রিয় অ্যাডমিন থাকতে হবে।', 'There must be at least one active admin.');
    }
  }

  async function handle(req, res, url) {
    const p = url.pathname;
    const m = req.method;
    const isAuthArea = p === '/api/public-config' || p.startsWith('/api/auth/') || p === '/api/me' || p.startsWith('/api/me/') || p.startsWith('/api/admin/');
    if (!isAuthArea) return false;
    if (m !== 'GET' && m !== 'HEAD' && !sameOrigin(req)) throw ERR.csrf();
    const ip = clientIp(req);

    if (p === '/api/public-config' && m === 'GET') {
      const s = S.settings;
      return sendJson(res, 200, { announcement_bn: s.announcement_bn, announcement_en: s.announcement_en, registration_open: !!s.registration_open }), true;
    }

    // ----- auth -----
    if (p === '/api/auth/register' && m === 'POST') {
      if (rateLimited(ip, 'auth', 10)) throw ERR.rate();
      const b = await readJson(req);
      if (!S.settings.registration_open) throw E(403, 'closed', 'নতুন নিবন্ধন এখন বন্ধ আছে।', 'New registrations are currently closed.');
      const name = clean(b.name, 80);
      const email = clean(b.email, 254).toLowerCase();
      if (!name) throw ERR.badInput('নাম লিখুন।', 'Please enter your name.');
      if (!EMAIL_RE.test(email)) throw ERR.badInput('সঠিক ইমেইল দিন।', 'Please enter a valid email.');
      checkPassword(b.password);
      if (S.users.some((u) => u.email === email)) throw E(409, 'exists', 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে।', 'An account with this email already exists.');
      const user = { id: id(), name, email, pass: await hashPassword(b.password), role: 'user', disabled: false, created: new Date().toISOString() };
      S.users.push(user);
      startSession(res, req, user);
      logEvent({ type: 'register', ok: true, uid: user.id });
      return sendJson(res, 201, { user: pub(user) }), true;
    }
    if (p === '/api/auth/login' && m === 'POST') {
      if (rateLimited(ip, 'auth', 10)) throw ERR.rate();
      const b = await readJson(req);
      const email = clean(b.email, 254).toLowerCase();
      const user = S.users.find((u) => u.email === email);
      const ok = await verifyPassword(typeof b.password === 'string' ? b.password.slice(0, 128) : '', user ? user.pass : DUMMY_HASH);
      if (!user || !ok) { logEvent({ type: 'login', ok: false, uid: null }); throw ERR.badLogin(); }
      if (user.disabled) throw ERR.disabled();
      startSession(res, req, user);
      logEvent({ type: 'login', ok: true, uid: user.id });
      return sendJson(res, 200, { user: pub(user) }), true;
    }
    if (p === '/api/auth/logout' && m === 'POST') {
      const token = parseCookies(req).bcv_sid;
      if (token) { const h = sha(token); S.sessions = S.sessions.filter((s) => s.h !== h); save(); }
      setCookie(res, req, '', 0);
      return sendJson(res, 200, { ok: true }), true;
    }

    // ----- current user -----
    if (p === '/api/me' && m === 'GET') {
      const u = currentUser(req);
      return sendJson(res, 200, { user: u ? pub(u) : null }), true;
    }
    if (p === '/api/me' && m === 'PATCH') {
      const u = requireUser(req); const b = await readJson(req);
      const name = clean(b.name, 80);
      if (!name) throw ERR.badInput('নাম লিখুন।', 'Please enter your name.');
      u.name = name; save();
      return sendJson(res, 200, { user: pub(u) }), true;
    }
    if (p === '/api/me/password' && m === 'POST') {
      const u = requireUser(req); const b = await readJson(req);
      if (rateLimited(ip, 'auth', 10)) throw ERR.rate();
      if (!(await verifyPassword(String(b.current || '').slice(0, 128), u.pass))) throw ERR.badInput('বর্তমান পাসওয়ার্ড ঠিক নয়।', 'Current password is incorrect.');
      checkPassword(b.next);
      u.pass = await hashPassword(b.next);
      const keep = sha(parseCookies(req).bcv_sid || '');
      S.sessions = S.sessions.filter((s) => s.uid !== u.id || s.h === keep); // log out other devices
      save();
      return sendJson(res, 200, { ok: true }), true;
    }
    if (p === '/api/me' && m === 'DELETE') {
      const u = requireUser(req); const b = await readJson(req);
      if (!(await verifyPassword(String(b.password || '').slice(0, 128), u.pass))) throw ERR.badInput('পাসওয়ার্ড ঠিক নয়।', 'Password is incorrect.');
      ensureLastAdmin(u, true);
      S.users = S.users.filter((x) => x.id !== u.id);
      S.sessions = S.sessions.filter((s) => s.uid !== u.id);
      S.history = S.history.filter((h) => h.uid !== u.id);
      save(); setCookie(res, req, '', 0);
      return sendJson(res, 200, { ok: true }), true;
    }
    if (p === '/api/me/export' && m === 'GET') {
      const u = requireUser(req);
      return sendJson(res, 200, { user: pub(u), history: S.history.filter((h) => h.uid === u.id) }), true;
    }

    // ----- user history -----
    if (p === '/api/me/history' && m === 'GET') {
      const u = requireUser(req);
      const list = S.history.filter((h) => h.uid === u.id).sort((a, b) => b.date.localeCompare(a.date))
        .map((h) => ({ id: h.id, type: h.type, date: h.date, demo: !!h.demo, summary: summarize(h) }));
      return sendJson(res, 200, { items: list }), true;
    }
    if (p === '/api/me/history' && m === 'POST') {
      const u = requireUser(req); const b = await readJson(req);
      const pl = b.payload;
      if (!pl || (pl.type !== 'prescription' && pl.type !== 'skin') || !pl.result || typeof pl.result !== 'object') throw ERR.badInput('সংরক্ষণের তথ্য সঠিক নয়।', 'Invalid data to save.');
      const text = JSON.stringify(pl.result);
      if (text.length > MAX_RESULT_BYTES) throw E(413, 'too_large', 'ফলাফল অনেক বড়।', 'Result is too large.');
      const rec = { id: id(), uid: u.id, type: pl.type, date: new Date().toISOString(), demo: !!pl.demo, lang: pl.lang === 'en' ? 'en' : 'bn', result: pl.result };
      S.history.push(rec);
      const mine = S.history.filter((h) => h.uid === u.id).sort((a, c) => a.date.localeCompare(c.date));
      if (mine.length > MAX_HISTORY_PER_USER) { const drop = new Set(mine.slice(0, mine.length - MAX_HISTORY_PER_USER).map((h) => h.id)); S.history = S.history.filter((h) => !drop.has(h.id)); }
      save();
      return sendJson(res, 201, { id: rec.id }), true;
    }
    if (p === '/api/me/history' && m === 'DELETE') {
      const u = requireUser(req); await readJson(req);
      S.history = S.history.filter((h) => h.uid !== u.id); save();
      return sendJson(res, 200, { ok: true }), true;
    }
    let mm = p.match(/^\/api\/me\/history\/([a-f0-9]{16})$/);
    if (mm) {
      const u = requireUser(req);
      const rec = S.history.find((h) => h.id === mm[1] && h.uid === u.id);
      if (!rec) throw ERR.notFound();
      if (m === 'GET') return sendJson(res, 200, { type: rec.type, demo: rec.demo, lang: rec.lang, date: rec.date, result: rec.result }), true;
      if (m === 'DELETE') { await readJson(req); S.history = S.history.filter((h) => h !== rec); save(); return sendJson(res, 200, { ok: true }), true; }
    }

    // ----- admin -----
    if (p.startsWith('/api/admin/')) {
      const admin = requireAdmin(req);

      if (p === '/api/admin/stats' && m === 'GET') return sendJson(res, 200, adminStats()), true;

      if (p === '/api/admin/system' && m === 'GET') {
        let size = 0; try { size = fs.statSync(STORE_FILE).size; } catch (_) {}
        return sendJson(res, 200, Object.assign({ node: process.version, uptime_s: Math.round(process.uptime()), store_bytes: size, events: S.events.length }, info())), true;
      }

      if (p === '/api/admin/users' && m === 'GET') {
        const q = clean(url.searchParams.get('q') || '', 80).toLowerCase();
        const counts = {}; for (const h of S.history) counts[h.uid] = (counts[h.uid] || 0) + 1;
        const items = S.users.filter((u) => !q || u.email.includes(q) || u.name.toLowerCase().includes(q))
          .sort((a, b) => b.created.localeCompare(a.created)).slice(0, 200)
          .map((u) => Object.assign(pub(u), { saved: counts[u.id] || 0 }));
        return sendJson(res, 200, { items, total: S.users.length }), true;
      }
      mm = p.match(/^\/api\/admin\/users\/([a-f0-9]{16})(\/reset-password)?$/);
      if (mm) {
        const target = S.users.find((u) => u.id === mm[1]);
        if (!target) throw ERR.notFound();
        if (mm[2] && m === 'POST') {
          await readJson(req);
          const temp = crypto.randomBytes(9).toString('base64url');
          target.pass = await hashPassword(temp);
          S.sessions = S.sessions.filter((s) => s.uid !== target.id);
          save();
          return sendJson(res, 200, { temp_password: temp }), true;
        }
        if (!mm[2] && m === 'PATCH') {
          const b = await readJson(req);
          if (target.id === admin.id && (b.role === 'user' || b.disabled === true)) throw ERR.badInput('নিজের অ্যাকাউন্টে এটি করা যাবে না।', 'You cannot do this to your own account.');
          if (b.role === 'user' || b.role === 'admin') { if (b.role === 'user') ensureLastAdmin(target, true); target.role = b.role; }
          if (typeof b.disabled === 'boolean') {
            if (b.disabled) ensureLastAdmin(target, true);
            target.disabled = b.disabled;
            if (b.disabled) S.sessions = S.sessions.filter((s) => s.uid !== target.id);
          }
          save();
          return sendJson(res, 200, { user: pub(target) }), true;
        }
        if (!mm[2] && m === 'DELETE') {
          await readJson(req);
          if (target.id === admin.id) throw ERR.badInput('নিজের অ্যাকাউন্ট এখান থেকে মোছা যাবে না।', 'You cannot delete your own account here.');
          ensureLastAdmin(target, true);
          S.users = S.users.filter((u) => u !== target);
          S.sessions = S.sessions.filter((s) => s.uid !== target.id);
          S.history = S.history.filter((h) => h.uid !== target.id);
          save();
          return sendJson(res, 200, { ok: true }), true;
        }
      }

      if (p === '/api/admin/events' && m === 'GET') {
        const type = url.searchParams.get('type') || '';
        const emails = new Map(S.users.map((u) => [u.id, u.email]));
        const items = S.events.filter((e) => !type || e.type === type).slice(-150).reverse()
          .map((e) => ({ t: e.t, type: e.type, ok: e.ok, demo: !!e.demo, code: e.code || null, user: e.uid ? (emails.get(e.uid) || '(deleted)') : null }));
        return sendJson(res, 200, { items }), true;
      }

      if (p === '/api/admin/settings' && m === 'GET') return sendJson(res, 200, S.settings), true;
      if (p === '/api/admin/settings' && m === 'PUT') {
        const b = await readJson(req);
        S.settings.announcement_bn = clean(b.announcement_bn, 300);
        S.settings.announcement_en = clean(b.announcement_en, 300);
        S.settings.registration_open = b.registration_open !== false;
        save();
        return sendJson(res, 200, S.settings), true;
      }

      if (p === '/api/admin/medicines' && m === 'GET') {
        const q = norm(url.searchParams.get('q') || '');
        const items = DB.medicines.filter((x) => !q || norm(x.generic).includes(q) || x.brands.some((b) => norm(b).includes(q)));
        return sendJson(res, 200, { items, total: DB.medicines.length }), true;
      }
      if (p === '/api/admin/medicines' && m === 'POST') {
        const med = validMedicine(await readJson(req));
        if (DB.medicines.some((x) => x.generic === med.generic)) throw E(409, 'exists', 'এই জেনেরিক আগেই আছে।', 'This generic already exists.');
        const c = brandConflict(med, null);
        if (c) throw E(409, 'conflict', `"${c}" নামটি অন্য ওষুধে আগেই আছে।`, `"${c}" is already used by another medicine.`);
        DB.medicines.push(med); saveMedicines();
        return sendJson(res, 201, med), true;
      }
      mm = p.match(/^\/api\/admin\/medicines\/([^/]+)$/);
      if (mm) {
        const key = decodeURIComponent(mm[1]).toLowerCase();
        const idx = DB.medicines.findIndex((x) => x.generic === key);
        if (idx === -1) throw ERR.notFound();
        if (m === 'PUT') {
          const b = await readJson(req); b.generic = key;
          const med = validMedicine(b);
          const c = brandConflict(med, key);
          if (c) throw E(409, 'conflict', `"${c}" নামটি অন্য ওষুধে আগেই আছে।`, `"${c}" is already used by another medicine.`);
          DB.medicines[idx] = med; saveMedicines();
          return sendJson(res, 200, med), true;
        }
        if (m === 'DELETE') {
          await readJson(req);
          DB.medicines.splice(idx, 1); saveMedicines();
          return sendJson(res, 200, { ok: true }), true;
        }
      }
    }
    throw ERR.notFound();
  }

  return { handle, logAnalysis, ensureAdmin, currentUser, _store: () => S };
}

module.exports = { createAccounts };
