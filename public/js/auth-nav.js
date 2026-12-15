/* Main-site integration: account link in the header, admin announcement banner, and "save to account". */
(function () {
  'use strict';
  var auth = { user: null };
  window.BCV_AUTH = auth;
  function lang() { try { return JSON.parse(localStorage.getItem('bcv_lang')) === 'en' ? 'en' : 'bn'; } catch (_) { return 'bn'; } }
  function jget(u) { return fetch(u, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }

  // used by app.js when the person presses "Save" on a result
  auth.save = function (payload) {
    return fetch('/api/me/history', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload: { type: payload.type, demo: !!payload.demo, lang: payload.lang, result: payload.result } })
    }).catch(function () {});
  };

  function render() {
    var tools = document.querySelector('.site-header .tools');
    if (!tools) return;
    var a = document.getElementById('acctLink');
    if (!a) { a = document.createElement('a'); a.id = 'acctLink'; a.className = 'icon-btn acct-link'; tools.insertBefore(a, tools.firstChild); }
    var en = lang() === 'en';
    a.href = auth.user ? (auth.user.role === 'admin' ? '/admin' : '/panel') : '/login';
    a.textContent = auth.user ? (auth.user.role === 'admin' ? (en ? 'Admin' : 'অ্যাডমিন') : (en ? 'My panel' : 'আমার প্যানেল')) : (en ? 'Log in' : 'লগইন');
  }
  function banner(cfg) {
    var old = document.getElementById('siteAnnounce'); if (old) old.remove();
    var txt = lang() === 'en' ? (cfg.announcement_en || cfg.announcement_bn) : (cfg.announcement_bn || cfg.announcement_en);
    if (!txt) return;
    var d = document.createElement('div'); d.id = 'siteAnnounce'; d.className = 'site-announce no-print'; d.setAttribute('role', 'status'); d.textContent = txt;
    document.body.insertBefore(d, document.body.firstChild);
  }
  var cfg = {};
  Promise.all([jget('/api/me'), jget('/api/public-config')]).then(function (r) {
    auth.user = r[0] && r[0].user ? r[0].user : null; cfg = r[1] || {};
    render(); banner(cfg);
  });
  var lb = document.getElementById('langBtn');
  if (lb) lb.addEventListener('click', function () { setTimeout(function () { render(); banner(cfg); }, 0); });
})();
