(function () {
  'use strict';
  var P = window.PC, $ = P.$, $$ = P.$$, t = P.t, esc = P.esc;
  var me = null, tab = 'dash', users = [], meds = [], editing = null;
  var TABS = ['dash', 'users', 'activity', 'meds', 'settings'];
  var debounce = function (fn, ms) { var h; return function () { var a = arguments; clearTimeout(h); h = setTimeout(function () { fn.apply(null, a); }, ms); }; };
  function fail(err) { if (err.status === 401 || err.status === 403) { location.replace('/login?next=/admin'); return; } P.toast(err.message || t('e_generic')); }

  function showTab(name) {
    tab = name;
    $$('#tabs button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === name); });
    $$('[data-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== name; });
    if (history.replaceState) history.replaceState(null, '', '#' + name);
    load(name);
  }
  function load(name) {
    if (name === 'dash') loadDash();
    else if (name === 'users') loadUsers();
    else if (name === 'activity') loadEvents();
    else if (name === 'meds') loadMeds();
    else if (name === 'settings') loadSettings();
  }

  // ----- dashboard -----
  function loadDash() {
    Promise.all([P.api('/api/admin/stats'), P.api('/api/admin/system')]).then(function (r) {
      var s = r[0], sys = r[1], n = P.num;
      function box(v, l, bad) { return '<div class="stat' + (bad ? ' bad' : '') + '"><b>' + esc(n(v)) + '</b><span>' + esc(t(l)) + '</span></div>'; }
      $('#stats').innerHTML = box(s.users.total, 'st_users') + box(s.users.new_7d, 'st_new') + box(s.users.active_7d, 'st_active') +
        box(s.analyses.total, 'st_an') + box(s.analyses.last_24h, 'st_24') + box(s.analyses.failed, 'st_fail', s.analyses.failed > 0) +
        box(s.analyses.anonymous, 'st_anon') + box(s.analyses.demo, 'st_demo') + box(s.saved_history, 'st_saved') + box(s.medicines, 'st_meds');
      var max = Math.max.apply(null, s.per_day.map(function (d) { return d.prescription + d.skin; }).concat([1]));
      $('#bars').innerHTML = s.per_day.map(function (d) {
        var tot = d.prescription + d.skin;
        return '<div class="col" title="' + esc(d.day + ': ' + tot) + '"><div class="stackbar" style="height:' + Math.round((tot / max) * 100) + '%">' +
          '<div class="sk" style="flex:' + d.skin + '"></div><div class="rx" style="flex:' + d.prescription + '"></div></div><small>' + esc(n(d.day.slice(8))) + '</small></div>';
      }).join('');
      var up = sys.uptime_s, upTxt = up >= 3600 ? n(Math.floor(up / 3600)) + 'h ' + n(Math.floor((up % 3600) / 60)) + 'm' : n(Math.floor(up / 60)) + 'm';
      function kv(k, v) { return '<dt>' + esc(t(k)) + '</dt><dd>' + esc(v) + '</dd>'; }
      $('#sys').innerHTML = kv('sys_mode', sys.demo ? t('demo') : t('live')) + (sys.model ? kv('sys_model', sys.model) : '') + kv('sys_uptime', upTxt) +
        kv('sys_store', (sys.store_bytes / 1024).toFixed(1) + ' KB') + kv('sys_events', n(sys.events)) + kv('sys_rate', n(sys.rate_analyze)) + kv('Node', sys.node);
    }).catch(fail);
  }

  // ----- users -----
  function loadUsers() {
    P.api('/api/admin/users?q=' + encodeURIComponent($('#uSearch').value.trim())).then(function (r) { users = r.items; renderUsers(); }).catch(fail);
  }
  function renderUsers() {
    $('#uBody').innerHTML = users.map(function (u) {
      var self = u.id === me.id;
      return '<tr data-id="' + esc(u.id) + '"><td><strong>' + esc(u.name) + '</strong>' + (self ? ' <span class="pill">' + esc(t('you')) + '</span>' : '') + '<br><small class="muted">' + esc(u.email) + '</small></td>' +
        '<td><span class="pill' + (u.role === 'admin' ? ' warn' : '') + '">' + esc(t('role_' + u.role)) + '</span></td>' +
        '<td><span class="pill ' + (u.disabled ? 'off' : 'ok') + '">' + esc(t(u.disabled ? 'status_disabled' : 'status_active')) + '</span></td>' +
        '<td>' + esc(P.fmtDate(u.created)) + '</td><td>' + (u.last_login ? esc(P.fmtDate(u.last_login)) : '—') + '</td><td>' + esc(P.num(u.saved)) + '</td>' +
        '<td><div class="acts">' + (self ? '' :
          '<button class="btn" type="button" data-a="role">' + esc(t(u.role === 'admin' ? 'make_user' : 'make_admin')) + '</button>' +
          '<button class="btn" type="button" data-a="toggle">' + esc(t(u.disabled ? 'enable' : 'disable')) + '</button>' +
          '<button class="btn" type="button" data-a="reset">' + esc(t('reset_pw')) + '</button>' +
          '<button class="btn danger" type="button" data-a="del" aria-label="' + esc(t('del')) + '">' + window.icon('trash') + '</button>') + '</div></td></tr>';
    }).join('') || '<tr><td colspan="7" class="muted">' + esc(t('none')) + '</td></tr>';
  }
  function userAction(e) {
    var btn = e.target.closest('[data-a]'); if (!btn) return;
    var id = btn.closest('tr').getAttribute('data-id');
    var u = users.filter(function (x) { return x.id === id; })[0]; if (!u) return;
    var a = btn.getAttribute('data-a'), p;
    if (a === 'role') p = P.api('/api/admin/users/' + id, 'PATCH', { role: u.role === 'admin' ? 'user' : 'admin' });
    else if (a === 'toggle') p = P.api('/api/admin/users/' + id, 'PATCH', { disabled: !u.disabled });
    else if (a === 'del') { if (!window.confirm(t('u_confirm_del'))) return; p = P.api('/api/admin/users/' + id, 'DELETE'); }
    else if (a === 'reset') {
      if (!window.confirm(t('u_confirm_reset'))) return;
      p = P.api('/api/admin/users/' + id + '/reset-password', 'POST').then(function (r) {
        var b = $('#tempBox'); b.hidden = false; b.innerHTML = esc(t('temp_pw')) + ' <code>' + esc(r.temp_password) + '</code>';
        b.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    p.then(function () { if (a !== 'reset') loadUsers(); }, fail);
  }

  // ----- activity -----
  function loadEvents() {
    P.api('/api/admin/events?type=' + encodeURIComponent($('#evType').value)).then(function (r) {
      $('#evBody').innerHTML = r.items.map(function (e) {
        var isAn = e.type === 'prescription' || e.type === 'skin';
        return '<tr><td>' + esc(P.fmtDate(e.t)) + '</td><td>' + esc(t('t_' + e.type)) + '</td>' +
          '<td><span class="pill ' + (e.ok ? 'ok' : 'off') + '">' + esc(t(e.ok ? 'ev_ok' : 'ev_fail')) + '</span>' + (e.code ? ' <small class="muted">' + esc(e.code) + '</small>' : '') + '</td>' +
          '<td>' + (isAn ? esc(t(e.demo ? 'demo' : 'live')) : '—') + '</td><td>' + (e.user ? esc(e.user) : (isAn ? '<span class="muted">' + esc(t('ev_anon')) + '</span>' : '—')) + '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="muted">' + esc(t('none')) + '</td></tr>';
    }).catch(fail);
  }

  // ----- medicines -----
  var MF = ['generic', 'group', 'brands', 'class', 'use_bn', 'use_en', 'side_bn', 'side_en', 'caution_bn', 'caution_en'];
  function loadMeds() {
    P.api('/api/admin/medicines?q=' + encodeURIComponent($('#mSearch').value.trim())).then(function (r) { meds = r.items; renderMeds(); }).catch(fail);
  }
  function renderMeds() {
    $('#mBody').innerHTML = meds.map(function (m) {
      return '<tr data-g="' + esc(m.generic) + '"><td><strong>' + esc(m.generic) + '</strong><br><small class="muted">' + esc(m.group || '') + '</small></td><td>' + esc(m.brands.join(', ')) + '</td><td>' + esc(m.class || '') + '</td>' +
        '<td><div class="acts"><button class="btn" type="button" data-a="edit">' + esc(t('edit')) + '</button><button class="btn danger" type="button" data-a="del" aria-label="' + esc(t('del')) + '">' + window.icon('trash') + '</button></div></td></tr>';
    }).join('') || '<tr><td colspan="4" class="muted">' + esc(t('none')) + '</td></tr>';
  }
  function openMed(m) {
    editing = m ? m.generic : null;
    $('#medTitle').textContent = m ? t('edit') + ': ' + m.generic : t('m_add');
    MF.forEach(function (k) { var el = $('#m_' + k); el.value = m ? (k === 'brands' ? m.brands.join(', ') : (m[k] || '')) : ''; });
    $('#m_generic').disabled = !!m;
    $('#medErr').hidden = true;
    var d = $('#medDlg'); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function saveMed(e) {
    e.preventDefault();
    var body = {}; MF.forEach(function (k) { body[k] = $('#m_' + k).value; });
    var req = editing ? P.api('/api/admin/medicines/' + encodeURIComponent(editing), 'PUT', body) : P.api('/api/admin/medicines', 'POST', body);
    req.then(function () { $('#medDlg').close(); P.toast(t('saved')); loadMeds(); }, function (err) { var b = $('#medErr'); b.textContent = err.message; b.hidden = false; });
  }

  // ----- settings -----
  function loadSettings() {
    P.api('/api/admin/settings').then(function (s) { $('#sBn').value = s.announcement_bn || ''; $('#sEn').value = s.announcement_en || ''; $('#sReg').checked = !!s.registration_open; }).catch(fail);
  }

  function init() {
    P.initChrome(function () { load(tab); if (tab === 'users') renderUsers(); });
    $$('#tabs button').forEach(function (b) { b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); }); });
    $('#uSearch').addEventListener('input', debounce(loadUsers, 300));
    $('#uBody').addEventListener('click', userAction);
    $('#evType').addEventListener('change', loadEvents);
    $('#mSearch').addEventListener('input', debounce(loadMeds, 300));
    $('#mAdd').addEventListener('click', function () { openMed(null); });
    $('#mBody').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-a]'); if (!btn) return;
      var g = btn.closest('tr').getAttribute('data-g');
      var m = meds.filter(function (x) { return x.generic === g; })[0];
      if (btn.getAttribute('data-a') === 'edit') openMed(m);
      else if (window.confirm(t('m_confirm_del'))) P.api('/api/admin/medicines/' + encodeURIComponent(g), 'DELETE').then(loadMeds, fail);
    });
    $('#medForm').addEventListener('submit', saveMed);
    $('#medClose').addEventListener('click', function () { $('#medDlg').close(); });
    $('#medCancel').addEventListener('click', function () { $('#medDlg').close(); });
    $('#sSave').addEventListener('click', function () {
      P.api('/api/admin/settings', 'PUT', { announcement_bn: $('#sBn').value, announcement_en: $('#sEn').value, registration_open: $('#sReg').checked }).then(function () { P.toast(t('saved')); }, fail);
    });

    P.api('/api/me').then(function (r) {
      if (!r.user) { location.replace('/login?next=/admin'); return; }
      if (r.user.role !== 'admin') { location.replace('/panel'); return; }
      me = r.user; $('#main').hidden = false;
      var h = location.hash.replace('#', '');
      showTab(TABS.indexOf(h) > -1 ? h : 'dash');
    }).catch(fail);
  }
  init();
})();
