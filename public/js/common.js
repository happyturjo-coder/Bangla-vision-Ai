/* Shared helpers for login / user panel / admin panel (no build step). */
(function () {
  'use strict';
  var D = {
    bn: {
      brand: 'বাংলা কেয়ার ভিশন এআই', home: 'হোম', login: 'লগইন', logout: 'লগআউট', lang_switch: 'English', theme: 'ডার্ক / লাইট মোড',
      loading: 'লোড হচ্ছে…', e_generic: 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।', e_network: 'ইন্টারনেট সংযোগ পরীক্ষা করুন।',
      cancel: 'বাতিল', save: 'সংরক্ষণ', del: 'মুছুন', view: 'দেখুন', close: 'বন্ধ', search: 'খুঁজুন', saved: 'সংরক্ষিত হয়েছে', copied: 'কপি হয়েছে', edit: 'সম্পাদনা', add: 'যোগ করুন', yes: 'হ্যাঁ', no: 'না',
      none: 'কিছু নেই', demo: 'ডেমো', live: 'লাইভ',
      // login
      l_title: 'আপনার অ্যাকাউন্ট', tab_login: 'লগইন', tab_register: 'নতুন অ্যাকাউন্ট', f_name: 'নাম', f_email: 'ইমেইল', f_password: 'পাসওয়ার্ড', f_pw_hint: 'কমপক্ষে ৮ অক্ষর',
      btn_login: 'লগইন করুন', btn_register: 'অ্যাকাউন্ট খুলুন', l_note: 'অ্যাকাউন্ট ছাড়াও অ্যাপ ব্যবহার করা যায়। অ্যাকাউন্ট থাকলে ফলাফল সংরক্ষণ করে যেকোনো ডিভাইসে দেখতে পারবেন।', reg_closed: 'নতুন নিবন্ধন এখন বন্ধ আছে।',
      // user panel
      p_title: 'আমার প্যানেল', p_hello: 'স্বাগতম', tab_overview: 'সারসংক্ষেপ', tab_history: 'সংরক্ষিত ফলাফল', tab_profile: 'প্রোফাইল',
      s_saved: 'মোট সংরক্ষিত', s_rx: 'প্রেসক্রিপশন', s_skin: 'ত্বক স্ক্যান', s_last: 'সর্বশেষ সংরক্ষণ', go_rx: 'প্রেসক্রিপশন স্ক্যান', go_skin: 'ত্বক স্ক্যান', admin_link: 'অ্যাডমিন প্যানেল',
      h_empty: 'এখনো কিছু সংরক্ষণ করা হয়নি। ফলাফলের পাশে "সংরক্ষণ" চাপলে এখানে দেখা যাবে।', h_rx: 'প্রেসক্রিপশন', h_skin: 'ত্বক স্ক্যান', h_clear: 'সব মুছুন', h_confirm: 'এই ফলাফলটি মুছে ফেলবেন?', h_confirm_all: 'সব সংরক্ষিত ফলাফল মুছে ফেলবেন? এটি ফেরানো যাবে না।',
      privacy_note: 'আপনার ছবি কখনো সংরক্ষণ করা হয় না। শুধু আপনি যে ফলাফল সংরক্ষণ করেছেন তার লেখা এখানে থাকে, আর শুধু আপনিই তা দেখতে পারেন।',
      pr_name: 'নাম', pr_email: 'ইমেইল', pr_update: 'নাম বদলান', pw_title: 'পাসওয়ার্ড বদলান', pw_current: 'বর্তমান পাসওয়ার্ড', pw_new: 'নতুন পাসওয়ার্ড', pw_done: 'পাসওয়ার্ড বদলানো হয়েছে। অন্য ডিভাইস থেকে লগআউট হয়েছে।',
      data_title: 'আমার তথ্য', export: 'তথ্য ডাউনলোড (JSON)', delete_acc: 'অ্যাকাউন্ট মুছুন', delete_acc_warn: 'অ্যাকাউন্ট ও সংরক্ষিত সব ফলাফল স্থায়ীভাবে মুছে যাবে।', delete_acc_pw: 'নিশ্চিত করতে পাসওয়ার্ড দিন',
      // result
      r_meds: 'ওষুধ', r_name: 'নাম', r_strength: 'পাওয়ার', r_freq: 'দিনে কতবার', r_meal: 'খাবার', r_duration: 'মেয়াদ', r_use: 'ব্যবহার', r_warnings: 'সতর্কতা', r_cond: 'সম্ভাব্য কারণ', r_care: 'যত্নের টিপস', r_avoid: 'যা এড়াবেন', r_flags: 'লাল সংকেত', r_doctor: 'ডাক্তার দেখানো', r_disclaimer: 'এটি চিকিৎসকের বিকল্প নয়। ঔষধ বা চিকিৎসার আগে রেজিস্টার্ড ডাক্তারের পরামর্শ নিন।',
      meal_before: 'খাবারের আগে', meal_after: 'খাবারের পরে', meal_with: 'খাবারের সাথে', meal_unspecified: '—',
      urg_routine: 'সাধারণ', urg_soon: 'শীঘ্রই', urg_urgent: 'জরুরি',
      // admin
      a_title: 'অ্যাডমিন প্যানেল', tab_dash: 'ড্যাশবোর্ড', tab_users: 'ব্যবহারকারী', tab_activity: 'কার্যক্রম', tab_meds: 'ওষুধের ডাটাবেস', tab_settings: 'সেটিংস',
      st_users: 'মোট ব্যবহারকারী', st_new: 'নতুন (৭ দিন)', st_active: 'সক্রিয় (৭ দিন)', st_an: 'মোট বিশ্লেষণ', st_24: 'গত ২৪ ঘণ্টা', st_fail: 'ব্যর্থ', st_anon: 'অ্যাকাউন্ট ছাড়া', st_saved: 'সংরক্ষিত ফলাফল', st_meds: 'ওষুধ (ডাটাবেস)', st_demo: 'ডেমো মোডে',
      chart_title: 'গত ১৪ দিনের সফল বিশ্লেষণ', sys_title: 'সিস্টেম', sys_mode: 'মোড', sys_model: 'মডেল', sys_uptime: 'চালু আছে', sys_store: 'ডাটা ফাইলের আকার', sys_events: 'রেকর্ড করা ঘটনা', sys_rate: 'বিশ্লেষণ লিমিট / মিনিট',
      a_privacy: 'গোপনীয়তা: অ্যাডমিন প্যানেলে কারো স্বাস্থ্য-ফলাফল বা ছবি দেখা যায় না। শুধু ব্যবহারের পরিসংখ্যান দেখা যায়।',
      u_search: 'নাম বা ইমেইল দিয়ে খুঁজুন', u_user: 'ব্যবহারকারী', u_role: 'ভূমিকা', u_status: 'অবস্থা', u_joined: 'যোগ দিয়েছেন', u_last: 'শেষ লগইন', u_saved: 'সংরক্ষিত', u_actions: 'কাজ',
      role_admin: 'অ্যাডমিন', role_user: 'ইউজার', status_active: 'সক্রিয়', status_disabled: 'বন্ধ', make_admin: 'অ্যাডমিন করুন', make_user: 'ইউজার করুন', disable: 'বন্ধ করুন', enable: 'চালু করুন', reset_pw: 'পাসওয়ার্ড রিসেট', temp_pw: 'অস্থায়ী পাসওয়ার্ড (এখনই ব্যবহারকারীকে জানান, আর দেখা যাবে না):', u_confirm_del: 'এই ব্যবহারকারী ও তার সব সংরক্ষিত ফলাফল মুছে ফেলবেন?', u_confirm_reset: 'পাসওয়ার্ড রিসেট করলে ব্যবহারকারী সব ডিভাইস থেকে লগআউট হবে। চালিয়ে যাবেন?', you: 'আপনি',
      ev_time: 'সময়', ev_type: 'ধরন', ev_result: 'ফল', ev_mode: 'মোড', ev_user: 'ব্যবহারকারী', ev_anon: 'অ্যাকাউন্ট ছাড়া', ev_ok: 'সফল', ev_fail: 'ব্যর্থ', ev_all: 'সব', t_prescription: 'প্রেসক্রিপশন', t_skin: 'ত্বক স্ক্যান', t_login: 'লগইন', t_register: 'নিবন্ধন',
      m_search: 'জেনেরিক বা ব্র্যান্ড দিয়ে খুঁজুন', m_generic: 'জেনেরিক (ইংরেজি)', m_brands: 'ব্র্যান্ড (কমা দিয়ে আলাদা করুন)', m_group: 'গ্রুপ (একই গ্রুপে interaction নিয়ম খাটে, যেমন nsaid)', m_class: 'ক্লাস', m_use_bn: 'ব্যবহার (বাংলা)', m_use_en: 'ব্যবহার (ইংরেজি)', m_side_bn: 'পার্শ্বপ্রতিক্রিয়া (বাংলা)', m_side_en: 'পার্শ্বপ্রতিক্রিয়া (ইংরেজি)', m_caution_bn: 'সতর্কতা (বাংলা)', m_caution_en: 'সতর্কতা (ইংরেজি)', m_add: 'নতুন ওষুধ', m_confirm_del: 'এই ওষুধটি ডাটাবেস থেকে মুছবেন?', m_note: 'ওষুধের তথ্য প্রকাশের আগে DGDA ও নির্ভরযোগ্য ক্লিনিক্যাল রেফারেন্স দিয়ে যাচাই করুন।',
      se_ann_bn: 'ঘোষণা (বাংলা)', se_ann_en: 'ঘোষণা (ইংরেজি)', se_ann_hint: 'ফাঁকা রাখলে কোনো ব্যানার দেখাবে না। এটি মূল সাইটের উপরে দেখা যাবে।', se_reg: 'নতুন ব্যবহারকারী নিবন্ধন করতে পারবে'
    },
    en: {
      brand: 'Bangla Care Vision AI', home: 'Home', login: 'Log in', logout: 'Log out', lang_switch: 'বাংলা', theme: 'Dark / light mode',
      loading: 'Loading…', e_generic: 'Something went wrong. Please try again.', e_network: 'Please check your internet connection.',
      cancel: 'Cancel', save: 'Save', del: 'Delete', view: 'View', close: 'Close', search: 'Search', saved: 'Saved', copied: 'Copied', edit: 'Edit', add: 'Add', yes: 'Yes', no: 'No',
      none: 'Nothing here', demo: 'Demo', live: 'Live',
      l_title: 'Your account', tab_login: 'Log in', tab_register: 'Create account', f_name: 'Name', f_email: 'Email', f_password: 'Password', f_pw_hint: 'At least 8 characters',
      btn_login: 'Log in', btn_register: 'Create account', l_note: 'You can use the app without an account. With an account you can save results and see them on any device.', reg_closed: 'New registrations are currently closed.',
      p_title: 'My panel', p_hello: 'Welcome', tab_overview: 'Overview', tab_history: 'Saved results', tab_profile: 'Profile',
      s_saved: 'Total saved', s_rx: 'Prescriptions', s_skin: 'Skin scans', s_last: 'Last saved', go_rx: 'Scan a prescription', go_skin: 'Skin scan', admin_link: 'Admin panel',
      h_empty: 'Nothing saved yet. Press "Save" next to a result and it will show up here.', h_rx: 'Prescription', h_skin: 'Skin scan', h_clear: 'Delete all', h_confirm: 'Delete this result?', h_confirm_all: 'Delete all saved results? This cannot be undone.',
      privacy_note: 'Your photos are never stored. Only the text of results you chose to save is kept here, and only you can see it.',
      pr_name: 'Name', pr_email: 'Email', pr_update: 'Update name', pw_title: 'Change password', pw_current: 'Current password', pw_new: 'New password', pw_done: 'Password changed. Other devices were logged out.',
      data_title: 'My data', export: 'Download my data (JSON)', delete_acc: 'Delete account', delete_acc_warn: 'Your account and all saved results will be permanently deleted.', delete_acc_pw: 'Enter your password to confirm',
      r_meds: 'Medicines', r_name: 'Name', r_strength: 'Strength', r_freq: 'Per day', r_meal: 'Meal', r_duration: 'Duration', r_use: 'Used for', r_warnings: 'Warnings', r_cond: 'Possible causes', r_care: 'Care tips', r_avoid: 'Avoid', r_flags: 'Red flags', r_doctor: 'See a doctor', r_disclaimer: 'This is not a substitute for a doctor. Consult a registered doctor before taking any medicine or treatment.',
      meal_before: 'Before meal', meal_after: 'After meal', meal_with: 'With meal', meal_unspecified: '—',
      urg_routine: 'Routine', urg_soon: 'Soon', urg_urgent: 'Urgent',
      a_title: 'Admin panel', tab_dash: 'Dashboard', tab_users: 'Users', tab_activity: 'Activity', tab_meds: 'Medicine database', tab_settings: 'Settings',
      st_users: 'Total users', st_new: 'New (7 days)', st_active: 'Active (7 days)', st_an: 'Total analyses', st_24: 'Last 24 hours', st_fail: 'Failed', st_anon: 'Without account', st_saved: 'Saved results', st_meds: 'Medicines (DB)', st_demo: 'In demo mode',
      chart_title: 'Successful analyses, last 14 days', sys_title: 'System', sys_mode: 'Mode', sys_model: 'Model', sys_uptime: 'Uptime', sys_store: 'Data file size', sys_events: 'Recorded events', sys_rate: 'Analyses limit / min',
      a_privacy: 'Privacy: this panel never shows anyone\'s health results or photos, only usage statistics.',
      u_search: 'Search by name or email', u_user: 'User', u_role: 'Role', u_status: 'Status', u_joined: 'Joined', u_last: 'Last login', u_saved: 'Saved', u_actions: 'Actions',
      role_admin: 'Admin', role_user: 'User', status_active: 'Active', status_disabled: 'Disabled', make_admin: 'Make admin', make_user: 'Make user', disable: 'Disable', enable: 'Enable', reset_pw: 'Reset password', temp_pw: 'Temporary password (tell the user now, it will not be shown again):', u_confirm_del: 'Delete this user and all of their saved results?', u_confirm_reset: 'Resetting the password logs the user out of all devices. Continue?', you: 'You',
      ev_time: 'Time', ev_type: 'Type', ev_result: 'Result', ev_mode: 'Mode', ev_user: 'User', ev_anon: 'No account', ev_ok: 'OK', ev_fail: 'Failed', ev_all: 'All', t_prescription: 'Prescription', t_skin: 'Skin scan', t_login: 'Login', t_register: 'Sign-up',
      m_search: 'Search by generic or brand', m_generic: 'Generic (English)', m_brands: 'Brands (comma separated)', m_group: 'Group (interaction rules apply within a group, e.g. nsaid)', m_class: 'Class', m_use_bn: 'Use (Bangla)', m_use_en: 'Use (English)', m_side_bn: 'Side effects (Bangla)', m_side_en: 'Side effects (English)', m_caution_bn: 'Caution (Bangla)', m_caution_en: 'Caution (English)', m_add: 'New medicine', m_confirm_del: 'Delete this medicine from the database?', m_note: 'Verify medicine information against DGDA and reliable clinical references before publishing.',
      se_ann_bn: 'Announcement (Bangla)', se_ann_en: 'Announcement (English)', se_ann_hint: 'Leave empty for no banner. It appears at the top of the main site.', se_reg: 'Allow new users to register'
    }
  };

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  };
  var lang = LS.get('bcv_lang', 'bn') === 'en' ? 'en' : 'bn';
  function t(k) { return (D[lang] && D[lang][k] !== undefined) ? D[lang][k] : (D.bn[k] !== undefined ? D.bn[k] : k); }
  function num(n) { return lang === 'bn' ? String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; }) : String(n); }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function fmtDate(v) { try { return new Date(v).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }); } catch (_) { return String(v); } }

  function api(path, method, body) {
    var opt = { method: method || 'GET', credentials: 'same-origin', headers: {} };
    if (opt.method !== 'GET') { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body || {}); }
    return fetch(path, opt).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) {
          var e = new Error(j && j.error ? (lang === 'en' ? j.error.message_en : j.error.message_bn) : t('e_generic'));
          e.status = r.status; e.code = j && j.error && j.error.code; throw e;
        }
        return j;
      });
    }, function () { var e = new Error(t('e_network')); e.status = 0; throw e; });
  }

  var toastTimer;
  function toast(msg) {
    var el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  function applyI18n(root) {
    root = root || document;
    document.documentElement.lang = lang;
    $$('[data-i18n]', root).forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-ph]', root).forEach(function (el) { el.placeholder = t(el.getAttribute('data-i18n-ph')); });
    $$('[data-i18n-aria]', root).forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    if (root === document) { var l = $('#langLabel'); if (l) l.textContent = t('lang_switch'); }
  }
  function setTheme(mode) {
    document.documentElement.setAttribute('data-theme', mode);
    var i = $('#themeIcon'); if (i && window.icon) i.innerHTML = window.icon(mode === 'dark' ? 'sun' : 'moon');
  }
  function initChrome(onLang) {
    var saved = LS.get('bcv_theme', null);
    setTheme(saved || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    if (window.hydrateIcons) window.hydrateIcons();
    applyI18n();
    var lb = $('#langBtn'), tb = $('#themeBtn');
    if (lb) lb.addEventListener('click', function () { lang = lang === 'bn' ? 'en' : 'bn'; LS.set('bcv_lang', lang); applyI18n(); if (onLang) onLang(); });
    if (tb) tb.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      LS.set('bcv_theme', next); setTheme(next);
    });
    var lo = $('#logoutBtn');
    if (lo) lo.addEventListener('click', function () { api('/api/auth/logout', 'POST').then(function () { location.href = '/login'; }, function () { location.href = '/login'; }); });
  }
  function getLang() { return lang; }

  // Compact result renderer for saved history (prescription / skin)
  function li(arr) { return '<ul class="list-plain">' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
  function renderResult(rec) {
    var r = rec.result || {}, h = '';
    if (rec.demo) h += '<p class="badge medium">' + esc(t('demo')) + '</p>';
    if (rec.type === 'prescription') {
      var meds = r.medicines || [];
      h += '<h3>' + esc(t('r_meds')) + '</h3><div class="tablewrap"><table class="data"><thead><tr><th>' + esc(t('r_name')) + '</th><th>' + esc(t('r_strength')) + '</th><th>' + esc(t('r_freq')) + '</th><th>' + esc(t('r_meal')) + '</th><th>' + esc(t('r_duration')) + '</th></tr></thead><tbody>' +
        meds.map(function (m) {
          return '<tr><td><strong>' + esc(m.name || '—') + '</strong>' + (m.generic ? '<br><small class="muted">' + esc(m.generic) + '</small>' : '') + (m.use ? '<br><small>' + esc(m.use) + '</small>' : '') + '</td><td>' + esc(m.strength || '—') + '</td><td>' + esc(m.frequency || '—') + '</td><td>' + esc(t('meal_' + (m.meal_timing || 'unspecified'))) + '</td><td>' + esc(m.duration || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      if ((r.warnings || []).length) h += '<h3>' + esc(t('r_warnings')) + '</h3>' + li(r.warnings.map(function (w) { return w.text; }));
      if ((r.other_advice || []).length) h += li(r.other_advice);
    } else {
      if ((r.possible_conditions || []).length) h += '<h3>' + esc(t('r_cond')) + '</h3>' + r.possible_conditions.map(function (c) { return '<p><strong>' + esc(c.name) + '</strong>' + (c.description ? '<br>' + esc(c.description) : '') + '</p>'; }).join('');
      if ((r.care_tips || []).length) h += '<h3>' + esc(t('r_care')) + '</h3>' + li(r.care_tips);
      if ((r.avoid || []).length) h += '<h3>' + esc(t('r_avoid')) + '</h3>' + li(r.avoid);
      if ((r.red_flags || []).length) h += '<h3>' + esc(t('r_flags')) + '</h3><div class="banner danger">' + li(r.red_flags) + '</div>';
      h += '<h3>' + esc(t('r_doctor')) + ': ' + esc(t('urg_' + (r.see_doctor_urgency || 'soon'))) + '</h3>' + (r.see_doctor_note ? '<p>' + esc(r.see_doctor_note) + '</p>' : '');
    }
    return h + '<p class="muted">' + esc(t('r_disclaimer')) + '</p>';
  }

  window.PC = { t: t, num: num, esc: esc, $: $, $$: $$, api: api, toast: toast, fmtDate: fmtDate, applyI18n: applyI18n, initChrome: initChrome, getLang: getLang, renderResult: renderResult, LS: LS };
})();
