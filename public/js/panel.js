(function () {
  'use strict';
  var P = window.PC, $ = P.$, $$ = P.$$, t = P.t, esc = P.esc;
  var me = null, items = [], tab = 'overview';

  function typeName(x) { return t(x === 'prescription' ? 'h_rx' : 'h_skin'); }

  function showTab(name) {
    tab = name;
    $$('#tabs button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === name); });
    $$('[data-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== name; });
    if (history.replaceState) history.replaceState(null, '', '#' + name);
  }

  function renderHead() {
    $('#hello').textContent = t('p_hello') + ', ' + me.name;
    $('#who').textContent = me.email;
    $('#adminLink').hidden = me.role !== 'admin';
    $('#pName').value = me.name; $('#pEmail').value = me.email;
  }
  function renderStats() {
    var rx = items.filter(function (i) { return i.type === 'prescription'; }).length;
    var sk = items.length - rx;
    var last = items.length ? P.fmtDate(items[0].date) : '—';
    function box(v, l) { return '<div class="stat"><b>' + esc(v) + '</b><span>' + esc(l) + '</span></div>'; }
    $('#stats').innerHTML = box(P.num(items.length), t('s_saved')) + box(P.num(rx), t('s_rx')) + box(P.num(sk), t('s_skin')) + box(last, t('s_last'));
    $('#stats').lastChild.querySelector('b').style.fontSize = '1.05rem';
  }
  function renderHistory() {
    $('#histClear').hidden = !items.length;
    $('#histCount').textContent = items.length ? P.num(items.length) + ' / ' + P.num(100) : '';
    if (!items.length) { $('#histList').innerHTML = '<p class="muted">' + esc(t('h_empty')) + '</p>'; return; }
    $('#histList').innerHTML = items.map(function (i) {
      return '<div class="card hist-row" data-id="' + esc(i.id) + '"><span style="color:var(--primary)">' + window.icon(i.type === 'prescription' ? 'pill' : 'scan') + '</span>' +
        '<div class="info"><strong>' + esc(typeName(i.type)) + (i.summary ? ' · ' + esc(i.summary) : '') + '</strong><span>' + esc(P.fmtDate(i.date)) + (i.demo ? ' · ' + esc(t('demo')) : '') + '</span></div>' +
        '<button class="btn sm" type="button" data-a="view">' + esc(t('view')) + '</button>' +
        '<button class="btn sm danger" type="button" data-a="del" aria-label="' + esc(t('del')) + '">' + window.icon('trash') + '</button></div>';
    }).join('');
  }
  function renderAll() { renderHead(); renderStats(); renderHistory(); }

  function loadHistory() {
    return P.api('/api/me/history').then(function (r) { items = r.items; renderStats(); renderHistory(); });
  }
  function fail(err) { P.toast(err.message || t('e_generic')); }
  function showErr(sel, msg) { var e = $(sel); e.textContent = msg || ''; e.hidden = !msg; }

  function init() {
    P.initChrome(function () { renderAll(); });
    $$('#tabs button').forEach(function (b) { b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); }); });

    $('#histList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-a]'); if (!btn) return;
      var id = btn.closest('[data-id]').getAttribute('data-id');
      if (btn.getAttribute('data-a') === 'view') {
        P.api('/api/me/history/' + id).then(function (rec) {
          $('#dlgTitle').textContent = typeName(rec.type) + ' · ' + P.fmtDate(rec.date);
          $('#dlgBody').innerHTML = P.renderResult(rec);
          var d = $('#dlg'); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
        }, fail);
      } else if (window.confirm(t('h_confirm'))) {
        P.api('/api/me/history/' + id, 'DELETE').then(loadHistory, fail);
      }
    });
    $('#dlgClose').addEventListener('click', function () { $('#dlg').close(); });
    $('#histClear').addEventListener('click', function () {
      if (window.confirm(t('h_confirm_all'))) P.api('/api/me/history', 'DELETE').then(loadHistory, fail);
    });
    $('#nameSave').addEventListener('click', function () {
      P.api('/api/me', 'PATCH', { name: $('#pName').value }).then(function (r) { me = r.user; renderHead(); P.toast(t('saved')); }, fail);
    });
    $('#pwSave').addEventListener('click', function () {
      showErr('#pwErr', '');
      P.api('/api/me/password', 'POST', { current: $('#pwCur').value, next: $('#pwNew').value }).then(function () {
        $('#pwCur').value = ''; $('#pwNew').value = ''; P.toast(t('pw_done'));
      }, function (err) { showErr('#pwErr', err.message); });
    });
    $('#exportBtn').addEventListener('click', function () {
      P.api('/api/me/export').then(function (data) {
        var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-data.json';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      }, fail);
    });
    $('#delAcc').addEventListener('click', function () {
      showErr('#delErr', '');
      if (!window.confirm(t('delete_acc_warn'))) return;
      P.api('/api/me', 'DELETE', { password: $('#delPw').value }).then(function () { location.href = '/login'; }, function (err) { showErr('#delErr', err.message); });
    });

    P.api('/api/me').then(function (r) {
      if (!r.user) { location.replace('/login?next=/panel'); return; }
      me = r.user;
      $('#main').hidden = false;
      renderHead();
      var h = location.hash.replace('#', '');
      showTab(['overview', 'history', 'profile'].indexOf(h) > -1 ? h : 'overview');
      return loadHistory();
    }).catch(function (err) { if (err.status === 401) location.replace('/login?next=/panel'); else fail(err); });
  }
  init();
})();
