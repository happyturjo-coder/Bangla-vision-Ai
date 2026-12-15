(function () {
  'use strict';
  var P = window.PC, $ = P.$;
  var mode = 'login', regOpen = true;

  function setMode(m) {
    mode = m;
    $('#tabLogin').setAttribute('aria-selected', m === 'login');
    $('#tabReg').setAttribute('aria-selected', m === 'register');
    $('#nameField').hidden = m !== 'register';
    $('#pwHint').hidden = m !== 'register';
    $('#fPass').setAttribute('autocomplete', m === 'register' ? 'new-password' : 'current-password');
    $('#submitBtn').textContent = P.t(m === 'login' ? 'btn_login' : 'btn_register');
    showErr(m === 'register' && !regOpen ? P.t('reg_closed') : '');
  }
  function showErr(msg) { var e = $('#err'); e.textContent = msg || ''; e.hidden = !msg; }
  function render() { setMode(mode); }

  function redirectAfter(user) {
    var next = new URLSearchParams(location.search).get('next');
    if (next && /^\/(panel|admin)$/.test(next) && (next !== '/admin' || user.role === 'admin')) location.href = next;
    else location.href = user.role === 'admin' ? '/admin' : '/panel';
  }

  P.initChrome(render);
  $('#tabLogin').addEventListener('click', function () { setMode('login'); });
  $('#tabReg').addEventListener('click', function () { setMode('register'); });
  $('#authForm').addEventListener('submit', function (e) {
    e.preventDefault(); showErr('');
    var email = $('#fEmail').value.trim(), pass = $('#fPass').value, btn = $('#submitBtn');
    var body = { email: email, password: pass };
    if (mode === 'register') body.name = $('#fName').value.trim();
    btn.disabled = true;
    P.api('/api/auth/' + mode, 'POST', body).then(function (r) { redirectAfter(r.user); }, function (err) { showErr(err.message); btn.disabled = false; });
  });

  P.api('/api/me').then(function (r) { if (r.user) redirectAfter(r.user); }).catch(function () {});
  P.api('/api/public-config').then(function (c) { regOpen = !!c.registration_open; render(); }).catch(function () {});
  render();
})();
