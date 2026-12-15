/* বাংলা কেয়ার ভিশন এআই - frontend logic (no build step, no dependencies) */
(function () {
  'use strict';

  // >>> Replace with your real support address before going live <<<
  var CONTACT_EMAIL = 'support@banglacarevision.example';

  var MAX_BYTES = 10 * 1024 * 1024;
  var ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
  var ROUTES = ['home', 'prescription', 'skin', 'history', 'about', 'privacy', 'terms', 'contact'];
  var HISTORY_LIMIT = 30;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } }
  };

  var lang = LS.get('bcv_lang', 'bn') === 'en' ? 'en' : 'bn';
  function t(k) {
    var cur = window.I18N[lang];
    if (cur && cur[k] !== undefined) return cur[k];
    var bn = window.I18N.bn;
    return bn[k] !== undefined ? bn[k] : k;
  }
  function num(n) { return lang === 'bn' ? String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; }) : String(n); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ic(n) { return window.icon(n); }

  // ---------- i18n ----------
  function applyI18n(root) {
    root = root || document;
    document.documentElement.lang = lang;
    $$('[data-i18n]', root).forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-ph]', root).forEach(function (el) { el.placeholder = t(el.getAttribute('data-i18n-ph')); });
    $$('[data-i18n-aria]', root).forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    $$('[data-i18n-list]', root).forEach(function (el) {
      el.innerHTML = (t(el.getAttribute('data-i18n-list')) || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    });
    $$('[data-i18n-paras]', root).forEach(function (el) {
      el.innerHTML = (t(el.getAttribute('data-i18n-paras')) || []).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('');
    });
    $$('[data-num]', root).forEach(function (el) { el.textContent = num(el.getAttribute('data-num')); });
    if (root === document) {
      document.title = t('brand');
      $('#langLabel').textContent = t('lang_switch');
    }
  }

  // ---------- toast ----------
  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  // ---------- theme ----------
  function applyTheme(mode) {
    document.documentElement.setAttribute('data-theme', mode);
    $('#themeIcon').innerHTML = ic(mode === 'dark' ? 'sun' : 'moon');
  }
  (function initTheme() {
    var saved = LS.get('bcv_theme', null);
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (prefersDark ? 'dark' : 'light'));
  })();

  // ---------- consent ----------
  var consent = LS.get('bcv_consent', false) === true;
  function syncConsent() { $$('.consent-box').forEach(function (b) { b.checked = consent; }); }
  function requireConsent() {
    if (consent) return true;
    toast(t('need_consent'));
    var box = $('.page:not([hidden]) .consent-box');
    if (box) { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); box.focus(); }
    return false;
  }

  // ---------- uploader / tools ----------
  var tools = {};
  var results = { rx: '#rxResult', skin: '#skinResult' };

  function uploaderHTML(tool) {
    return '' +
      '<div class="card uploader" data-tool="' + tool + '">' +
      '<div class="dropzone" tabindex="0" role="button" data-i18n-aria="drop_text">' +
      '<span class="big" data-icon="upload"></span>' +
      '<p><strong data-i18n="drop_text"></strong></p>' +
      '<p class="muted" data-i18n="drop_formats"></p>' +
      '<div class="row">' +
      '<button type="button" class="btn primary" data-act="pick"><span data-icon="upload"></span><span data-i18n="btn_choose"></span></button>' +
      '<button type="button" class="btn" data-act="camera"><span data-icon="camera"></span><span data-i18n="btn_camera"></span></button>' +
      '</div></div>' +
      '<input type="file" class="f-file" accept="image/jpeg,image/png,image/webp" hidden>' +
      '<input type="file" class="f-cam" accept="image/*" capture="environment" hidden>' +
      '<div class="preview" hidden><canvas></canvas><div class="row">' +
      '<button type="button" class="btn sm" data-act="rotl"><span data-icon="rotl"></span><span data-i18n="btn_rotate_l"></span></button>' +
      '<button type="button" class="btn sm" data-act="rotr"><span data-icon="rotr"></span><span data-i18n="btn_rotate_r"></span></button>' +
      '<button type="button" class="btn sm danger" data-act="remove"><span data-icon="trash"></span><span data-i18n="btn_remove"></span></button>' +
      '</div></div>' +
      '<div class="inline-error" role="alert" hidden></div>' +
      '<div class="actions-main"><button type="button" class="btn primary lg" data-act="analyze" disabled>' +
      '<span data-icon="' + (tool === 'rx' ? 'pill' : 'scan') + '"></span>' +
      '<span data-i18n="' + (tool === 'rx' ? 'btn_analyze_rx' : 'btn_analyze_skin') + '"></span></button></div>' +
      '</div>';
  }

  function loadImage(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file).catch(function () { return loadViaElement(file); });
    }
    return loadViaElement(file);
  }
  function loadViaElement(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('load')); };
      img.src = url;
    });
  }

  function renderTo(st, canvas, maxDim) {
    var img = st.img, w = img.width, h = img.height;
    var swap = st.rot % 180 !== 0;
    var tw = swap ? h : w, th = swap ? w : h;
    var scale = Math.min(1, maxDim / Math.max(tw, th));
    var cw = Math.max(1, Math.round(tw * scale)), ch = Math.max(1, Math.round(th * scale));
    canvas.width = cw; canvas.height = ch;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate(st.rot * Math.PI / 180);
    var dw = Math.round(w * scale), dh = Math.round(h * scale);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  function setupTool(tool) {
    var host = $('[data-uploader="' + tool + '"]');
    host.innerHTML = uploaderHTML(tool);
    window.hydrateIcons(host);
    applyI18n(host);

    var root = $('.uploader', host);
    var drop = $('.dropzone', root), fileIn = $('.f-file', root), camIn = $('.f-cam', root);
    var preview = $('.preview', root), canvas = $('canvas', root), errBox = $('.inline-error', root);
    var analyzeBtn = $('[data-act="analyze"]', root);
    var st = { tool: tool, img: null, rot: 0, busy: false };
    tools[tool] = st;

    function showErr(key) { errBox.textContent = typeof key === 'string' && window.I18N.bn[key] ? t(key) : key; errBox.hidden = false; }
    function clearErr() { errBox.hidden = true; errBox.textContent = ''; }
    function update() { analyzeBtn.disabled = !st.img || st.busy; }
    st.showErr = showErr; st.clearErr = clearErr; st.update = update;

    function drawPreview() { renderTo(st, canvas, 900); preview.hidden = false; drop.hidden = true; }

    function handleFile(file) {
      clearErr();
      if (!file) return;
      if (ALLOWED.indexOf(file.type) === -1) return showErr('e_invalid_type');
      if (file.size > MAX_BYTES) return showErr('e_too_large');
      loadImage(file).then(function (img) {
        st.img = img; st.rot = 0; drawPreview(); update();
      }).catch(function () { showErr('e_load_image'); });
    }

    function pick(cam) { if (!requireConsent()) return; (cam ? camIn : fileIn).click(); }
    drop.addEventListener('click', function (e) { if (!e.target.closest('button')) pick(false); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(false); } });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('drag'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('drag'); }); });
    drop.addEventListener('drop', function (e) {
      if (!requireConsent()) return;
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleFile(f);
    });
    fileIn.addEventListener('change', function () { handleFile(fileIn.files[0]); fileIn.value = ''; });
    camIn.addEventListener('change', function () { handleFile(camIn.files[0]); camIn.value = ''; });

    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'pick') pick(false);
      else if (act === 'camera') pick(true);
      else if (act === 'rotl') { st.rot = (st.rot + 270) % 360; drawPreview(); }
      else if (act === 'rotr') { st.rot = (st.rot + 90) % 360; drawPreview(); }
      else if (act === 'remove') { st.img = null; st.rot = 0; preview.hidden = true; drop.hidden = false; clearErr(); update(); }
      else if (act === 'analyze') analyze(st, canvas);
    });
  }

  function collectAnswers() {
    var age = $('#qAge').value;
    return {
      duration: $('#qDuration').value,
      itching: $('#qItching').checked,
      pain: $('#qPain').checked,
      spreading: $('#qSpreading').checked,
      fever: $('#qFever').checked,
      bleeding: $('#qBleeding').checked,
      moleChange: $('#qMole').checked,
      age: age === '' ? null : Number(age),
      allergies: $('#qAllergies').value.trim()
    };
  }

  function loadingHTML() {
    return '<div class="loading card" role="status"><div class="spinner-row"><span class="spinner"></span><strong>' + esc(t('analyzing')) + '</strong></div>' +
      '<p class="muted">' + esc(t('analyzing_sub')) + '</p>' +
      '<div class="skeleton sk-line" style="width:70%"></div><div class="skeleton sk-block"></div><div class="skeleton sk-block"></div></div>';
  }

  function toDataUrl(st, maxDim) {
    var c = document.createElement('canvas');
    renderTo(st, c, maxDim);
    var q = 0.85, url = c.toDataURL('image/jpeg', q);
    while (url.length > 9 * 1024 * 1024 && q > 0.4) { q -= 0.15; url = c.toDataURL('image/jpeg', q); }
    return url;
  }

  function analyze(st, previewCanvas) {
    if (st.busy || !st.img) { if (!st.img) toast(t('need_image')); return; }
    if (!requireConsent()) return;
    var tool = st.tool;
    var container = $(results[tool]);
    st.clearErr();
    st.busy = true; st.update();
    container.innerHTML = loadingHTML();
    container._payload = null;
    container.scrollIntoView({ behavior: 'smooth', block: 'start' });

    var payload = { image: toDataUrl(st, 1600), lang: lang };
    if (tool === 'skin') payload.answers = collectAnswers();
    var thumbCanvas = document.createElement('canvas');
    renderTo(st, thumbCanvas, 240);
    var thumb = thumbCanvas.toDataURL('image/jpeg', 0.6);

    fetch('/api/' + (tool === 'rx' ? 'prescription' : 'skin'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { return { ok: r.ok, body: j }; });
    }).then(function (res) {
      if (!res.ok || !res.body || res.body.error) {
        var e = res.body && res.body.error;
        throw new Error(e ? (lang === 'en' ? e.message_en : e.message_bn) : t('e_generic'));
      }
      container._thumb = thumb;
      showResult(container, res.body, {});
      container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function (err) {
      container.innerHTML = '';
      var msg = err instanceof TypeError ? t('e_network') : (err.message || t('e_generic'));
      st.showErr(msg);
    }).then(function () { st.busy = false; st.update(); });
  }

  // ---------- result rendering ----------
  function banner(cls, text, icon) {
    return '<div class="banner ' + cls + '">' + (icon ? ic(icon) : '') + '<div>' + esc(text) + '</div></div>';
  }
  function list(items, cls) {
    return '<ul class="' + (cls || 'list-plain') + '">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
  }
  var FORMS = {
    bn: { tablet: 'ট্যাবলেট', capsule: 'ক্যাপসুল', syrup: 'সিরাপ', injection: 'ইনজেকশন', cream: 'ক্রিম', drops: 'ড্রপ' },
    en: {}
  };
  function formName(f) {
    if (!f) return '—';
    var k = String(f).toLowerCase();
    return (FORMS[lang] && FORMS[lang][k]) || f;
  }
  function mealName(m) { return t('meal_' + (m || 'unspecified')); }
  var FREQ_RE = /^\s*(\d+(?:\.\d+|\/\d+)?)\s*\+\s*(\d+(?:\.\d+|\/\d+)?)\s*\+\s*(\d+(?:\.\d+|\/\d+)?)\s*$/;
  function fmtFreq(f) {
    if (!f) return '—';
    var m = f.match(FREQ_RE);
    if (m) return '<span class="freq">' + num(m[1]) + '+' + num(m[2]) + '+' + num(m[3]) + '</span><small>' + esc(t('freq_caption')) + '</small>';
    return esc(f);
  }
  function dash(v) { return v ? esc(v) : '—'; }

  function actionsHTML(kind, o) {
    var h = '<div class="actions no-print">' +
      '<button type="button" class="btn" data-act="copy">' + ic('copy') + '<span>' + esc(t('a_copy')) + '</span></button>' +
      '<button type="button" class="btn" data-act="print">' + ic('printer') + '<span>' + esc(t('a_pdf')) + '</span></button>' +
      '<button type="button" class="btn" data-act="share">' + ic('share') + '<span>' + esc(t('a_share')) + '</span></button>' +
      '<button type="button" class="btn" data-act="read">' + ic('volume') + '<span>' + esc(t('a_read')) + '</span></button>';
    if (kind === 'rx') h += '<button type="button" class="btn" data-act="reminder">' + ic('bell') + '<span>' + esc(t('a_reminder')) + '</span></button>';
    var q = kind === 'rx' ? 'pharmacy%20near%20me' : 'dermatologist%20near%20me';
    h += '<a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=' + q + '">' + ic('map') +
      '<span>' + esc(t(kind === 'rx' ? 'a_pharmacy' : 'a_doctor')) + '</span></a></div>';
    if (!o.noSave) {
      h += '<div class="actions no-print"><button type="button" class="btn primary" data-act="save">' + ic('save') + '<span>' + esc(t('a_save')) + '</span></button>' +
        '<label class="save-opt"><input type="checkbox" data-save-img> ' + esc(t('a_save_img')) + '</label></div>';
    }
    return h;
  }

  function rxHTML(p, o) {
    var r = p.result;
    var h = '<div class="result" data-kind="rx"><h2>' + esc(t('r_title_rx')) + '</h2>';
    if (p.demo) h += banner('demo', t('demo_banner'), 'info');
    h += banner('disclaimer', t('disclaimer_full'), 'shield');

    var meta = '';
    if (r.doctor && (r.doctor.name || r.doctor.qualification || r.doctor.chamber)) {
      meta += '<div class="card"><dl style="margin:0"><dt>' + esc(t('r_doctor')) + '</dt><dd>' + esc([r.doctor.name, r.doctor.qualification, r.doctor.chamber].filter(Boolean).join(' · ')) + '</dd></dl></div>';
    }
    if (r.date) meta += '<div class="card"><dl style="margin:0"><dt>' + esc(t('r_date')) + '</dt><dd>' + esc(r.date) + '</dd></dl></div>';
    if (r.patient && (r.patient.name || r.patient.age || r.patient.sex)) {
      meta += '<div class="card"><dl style="margin:0"><dt>' + esc(t('r_patient')) + '</dt><dd>' + esc([r.patient.name, r.patient.age, r.patient.sex].filter(Boolean).join(' · ')) + '</dd></dl></div>';
    }
    if (meta) h += '<div class="meta">' + meta + '</div>';

    h += '<h3>' + esc(t('r_medicines')) + '</h3><div class="table-wrap"><table class="meds"><thead><tr>' +
      ['th_med', 'th_strength', 'th_form', 'th_freq', 'th_meal', 'th_duration', 'th_use'].map(function (k) { return '<th>' + esc(t(k)) + '</th>'; }).join('') +
      '</tr></thead><tbody>';

    (r.medicines || []).forEach(function (m) {
      var unclear = !m.readable || m.confidence === 'low';
      h += '<tr' + (unclear ? ' class="unclear"' : '') + '>';
      // name
      h += '<td data-label="' + esc(t('th_med')) + '">';
      if (m.readable && m.name) {
        h += '<span class="name">' + esc(m.name) + '</span>';
        if (m.generic) h += '<small>' + esc(m.generic) + '</small>';
      } else {
        h += '<span class="name">—</span>';
      }
      if (unclear) h += '<span class="badge flag">' + esc(t('unclear_flag')) + '</span>';
      else h += '<span class="badge ' + esc(m.confidence) + '">' + esc(t('conf_' + m.confidence)) + '</span>';
      h += '</td>';
      h += '<td data-label="' + esc(t('th_strength')) + '">' + dash(m.strength) + '</td>';
      h += '<td data-label="' + esc(t('th_form')) + '">' + esc(formName(m.form)) + '</td>';
      h += '<td data-label="' + esc(t('th_freq')) + '">' + fmtFreq(m.frequency) + '</td>';
      h += '<td data-label="' + esc(t('th_meal')) + '">' + (m.readable ? esc(mealName(m.meal_timing)) : '—') + '</td>';
      h += '<td data-label="' + esc(t('th_duration')) + '">' + dash(m.duration) + '</td>';
      h += '<td data-label="' + esc(t('th_use')) + '">';
      if (m.readable) {
        if (m.use) h += '<div>' + esc(m.use) + '</div>';
        else h += '<div class="muted">' + esc(t('unknown_use')) + '</div>';
        if (m.side_effects) h += '<div class="med-more"><b>' + esc(t('r_side')) + ':</b> ' + esc(m.side_effects) + '</div>';
        if (m.caution) h += '<div class="med-more"><b>' + esc(t('r_caution')) + ':</b> ' + esc(m.caution) + '</div>';
        if (m.instructions) h += '<div class="med-more"><b>' + esc(t('r_notes')) + ':</b> ' + esc(m.instructions) + '</div>';
      } else h += '—';
      h += '</td></tr>';
    });
    h += '</tbody></table></div>';

    h += '<h3>' + esc(t('r_warnings')) + '</h3><ul class="warn-list">';
    if (r.warnings && r.warnings.length) {
      r.warnings.forEach(function (w) { h += '<li class="' + esc(w.severity === 'high' ? 'high' : '') + '">' + ic('alert') + '<span>' + esc(w.text) + '</span></li>'; });
    } else h += '<li class="none">' + ic('info') + '<span>' + esc(t('no_warnings')) + '</span></li>';
    h += '</ul>';

    if (r.other_advice && r.other_advice.length) h += '<h3>' + esc(t('r_advice')) + '</h3>' + list(r.other_advice);
    if (r.unreadable_notes && r.unreadable_notes.length) h += '<h3>' + esc(t('r_unreadable')) + '</h3>' + list(r.unreadable_notes);

    h += actionsHTML('rx', o) + '</div>';
    return h;
  }

  function skinHTML(p, o) {
    var r = p.result;
    var urgent = r.see_doctor_urgency === 'urgent' || (r.red_flags && r.red_flags.length);
    var h = '<div class="result" data-kind="skin"><h2>' + esc(t('r_title_skin')) + '</h2>';
    if (p.demo) h += banner('demo', t('demo_banner'), 'info');
    h += banner('disclaimer', t('disclaimer_full'), 'shield');
    if (urgent) h += banner('danger', t('s_urgent_banner'), 'alert');
    if (r.red_flags && r.red_flags.length) h += '<div class="card"><h3>' + esc(t('s_redflags')) + '</h3>' + list(r.red_flags) + '</div>';
    if (r.image_quality === 'poor') h += banner('demo', (t('s_poor_quality') + '. ' + (r.image_quality_note || t('s_retake'))), 'info');

    if (r.possible_conditions && r.possible_conditions.length) {
      h += '<h3>' + esc(t('s_possible')) + '</h3><p class="muted">' + esc(t('s_possible_note')) + '</p>';
      r.possible_conditions.forEach(function (c) {
        h += '<div class="card cond"><h3>' + esc(c.name) + '</h3>';
        if (c.name_en && c.name_en !== c.name) h += '<span class="en">' + esc(c.name_en) + '</span>';
        h += '<div><span class="badge ' + esc(c.confidence) + '">' + esc(t('conf_' + c.confidence)) + '</span></div>';
        if (c.description) h += '<p style="margin:6px 0 0">' + esc(c.description) + '</p>';
        h += '</div>';
      });
    }
    if (r.care_tips && r.care_tips.length) h += '<div class="card"><h3>' + esc(t('s_care')) + '</h3>' + list(r.care_tips) + '</div>';
    if (r.avoid && r.avoid.length) h += '<div class="card"><h3>' + esc(t('s_avoid')) + '</h3>' + list(r.avoid) + '</div>';

    h += '<h3>' + esc(t('s_see')) + '</h3><div class="urg ' + esc(r.see_doctor_urgency) + '">' +
      '<div>' + esc(t('s_urg_' + r.see_doctor_urgency)) + '</div>' +
      (r.see_doctor_note ? '<div style="font-weight:400">' + esc(r.see_doctor_note) + '</div>' : '') + '</div>';

    h += actionsHTML('skin', o) + '</div>';
    return h;
  }

  function plainText(p) {
    var r = p.result, L = [];
    L.push(t(p.type === 'prescription' ? 'r_title_rx' : 'r_title_skin') + ' - ' + t('brand'));
    if (p.type === 'prescription') {
      if (r.doctor && r.doctor.name) L.push(t('r_doctor') + ': ' + r.doctor.name);
      if (r.date) L.push(t('r_date') + ': ' + r.date);
      (r.medicines || []).forEach(function (m, i) {
        if (!m.readable) { L.push((i + 1) + '. ' + t('unclear_flag')); return; }
        var parts = [m.name, m.strength, m.form ? formName(m.form) : null, m.frequency, mealName(m.meal_timing), m.duration].filter(Boolean);
        L.push((i + 1) + '. ' + parts.join(' | '));
        if (m.use) L.push('   ' + m.use);
      });
      (r.warnings || []).forEach(function (w) { L.push('! ' + w.text); });
      (r.other_advice || []).forEach(function (a) { L.push('- ' + a); });
    } else {
      (r.possible_conditions || []).forEach(function (c, i) { L.push((i + 1) + '. ' + c.name + ' (' + t('conf_' + c.confidence) + ')' + (c.description ? ': ' + c.description : '')); });
      (r.red_flags || []).forEach(function (f) { L.push('! ' + f); });
      (r.care_tips || []).forEach(function (a) { L.push('- ' + a); });
      L.push(t('s_see') + ': ' + t('s_urg_' + r.see_doctor_urgency) + (r.see_doctor_note ? '. ' + r.see_doctor_note : ''));
    }
    L.push('');
    L.push(t('disclaimer_full'));
    return L.join('\n');
  }

  function showResult(container, payload, opts) {
    container._payload = payload;
    container._opts = opts || {};
    container.innerHTML = payload.type === 'prescription' ? rxHTML(payload, container._opts) : skinHTML(payload, container._opts);
  }

  // ---------- result actions ----------
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { toast(t('copied')); }, function () { toast(t('copy_failed')); });
    }
    var ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(t('copied')); } catch (_) { toast(t('copy_failed')); }
    document.body.removeChild(ta);
    return Promise.resolve();
  }

  function speak(text) {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') { toast(t('tts_unavailable')); return; }
    var synth = window.speechSynthesis;
    if (synth.speaking) { synth.cancel(); return; }
    var want = lang === 'bn' ? 'bn' : 'en';
    var voices = synth.getVoices();
    var v = null;
    for (var i = 0; i < voices.length; i++) { if (voices[i].lang && voices[i].lang.toLowerCase().indexOf(want) === 0) { v = voices[i]; break; } }
    if (!v && voices.length && lang === 'bn') { toast(t('tts_no_bn')); return; }
    var u = new SpeechSynthesisUtterance(text.replace(/\n/g, '. '));
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
    u.rate = 0.9;
    synth.speak(u);
  }

  function saveHistory(container, withImage) {
    var p = container._payload;
    if (!p) return;
    var hist = LS.get('bcv_history', []);
    var rec = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      type: p.type,
      date: new Date().toISOString(),
      payload: { type: p.type, demo: !!p.demo, lang: p.lang, result: p.result },
      thumb: withImage && container._thumb ? container._thumb : null
    };
    hist.unshift(rec);
    while (hist.length > HISTORY_LIMIT) hist.pop();
    if (!LS.set('bcv_history', hist)) {
      rec.thumb = null;
      if (!LS.set('bcv_history', hist)) { toast(t('e_generic')); return; }
    }
    if (window.BCV_AUTH && window.BCV_AUTH.user) window.BCV_AUTH.save(rec.payload);
    toast(t('saved'));
  }

  function onResultClick(e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var container = e.currentTarget;
    var p = container._payload;
    if (!p) return;
    var act = btn.getAttribute('data-act');
    if (act === 'copy') copyText(plainText(p));
    else if (act === 'print') window.print();
    else if (act === 'share') {
      var text = plainText(p);
      if (navigator.share) navigator.share({ title: t('brand'), text: text }).catch(function () {});
      else copyText(text).then(function () { toast(t('shared_fallback')); });
    }
    else if (act === 'read') speak(plainText(p));
    else if (act === 'reminder') openReminders(p);
    else if (act === 'save') {
      var chk = $('[data-save-img]', container);
      saveHistory(container, chk && chk.checked);
    }
  }

  // ---------- reminders ----------
  var reminderCtx = null;
  var SLOTS = [['morning', 'rem_morning', '08:00'], ['noon', 'rem_noon', '14:00'], ['night', 'rem_night', '21:00']];

  function getReminders() { return LS.get('bcv_reminders', []); }

  function renderReminderList() {
    var ul = $('#reminderList');
    var items = getReminders();
    if (!items.length) { ul.innerHTML = '<li class="muted">' + esc(t('rem_none')) + '</li>'; return; }
    ul.innerHTML = items.map(function (r) {
      return '<li><span><strong>' + esc(num(r.time)) + '</strong> · ' + esc(r.med) + '</span>' +
        '<button type="button" class="icon-btn" data-del="' + esc(r.id) + '" aria-label="' + esc(t('h_delete')) + '">' + ic('trash') + '</button></li>';
    }).join('');
  }

  function openReminders(p) {
    var meds = (p.result.medicines || []).filter(function (m) { return m.readable && m.name; });
    if (!meds.length) { toast(t('rem_no_meds')); return; }
    reminderCtx = meds;
    var body = '<div class="rem-row"><div class="rem-slots">' + SLOTS.map(function (s) {
      return '<label>' + esc(t(s[1])) + ' <input type="time" data-slot-time="' + s[0] + '" value="' + s[2] + '"></label>';
    }).join('') + '</div></div>';
    meds.forEach(function (m, i) {
      var parts = (m.frequency || '').match(FREQ_RE);
      body += '<div class="rem-row"><strong>' + esc(m.name) + (m.strength ? ' ' + esc(m.strength) : '') + '</strong><div class="rem-slots">' +
        SLOTS.map(function (s, k) {
          var on = parts ? parseFloat(parts[k + 1].replace('/', '.')) > 0 : false;
          return '<label><input type="checkbox" data-med="' + i + '" data-slot="' + s[0] + '"' + (on ? ' checked' : '') + '> ' + esc(t(s[1])) + '</label>';
        }).join('') + '</div></div>';
    });
    $('#reminderBody').innerHTML = body;
    renderReminderList();
    var dlg = $('#reminderDialog');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function saveReminders() {
    if (!reminderCtx) return;
    var times = {};
    $$('[data-slot-time]').forEach(function (el) { times[el.getAttribute('data-slot-time')] = el.value || '08:00'; });
    var all = getReminders();
    var added = 0;
    $$('#reminderBody input[type=checkbox][data-med]').forEach(function (cb) {
      if (!cb.checked) return;
      var med = reminderCtx[Number(cb.getAttribute('data-med'))];
      var slot = cb.getAttribute('data-slot');
      all = all.filter(function (r) { return !(r.med === med.name && r.slot === slot); });
      all.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), med: med.name, slot: slot, time: times[slot] });
      added++;
    });
    LS.set('bcv_reminders', all);
    renderReminderList();
    if (added) {
      toast(t('rem_saved'));
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().then(function (perm) { if (perm !== 'granted') toast(t('rem_denied')); });
      } else if ('Notification' in window && Notification.permission === 'denied') toast(t('rem_denied'));
    }
  }

  var fired = {};
  function checkReminders() {
    var now = new Date();
    var hhmm = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
    var day = now.toDateString();
    getReminders().forEach(function (r) {
      var key = r.id + day + hhmm;
      if (r.time !== hhmm || fired[key]) return;
      fired[key] = true;
      if ('Notification' in window && Notification.permission === 'granted') {
        try { new Notification(t('rem_take'), { body: r.med, icon: '/favicon.svg' }); } catch (_) { /* ignore */ }
      }
      toast(t('rem_take') + ': ' + r.med);
    });
  }

  // ---------- history ----------
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }); } catch (_) { return iso; }
  }
  function renderHistory() {
    var hist = LS.get('bcv_history', []);
    var host = $('#historyList');
    $('#historyClear').hidden = !hist.length;
    if (!hist.length) { host.innerHTML = '<p class="muted">' + esc(t('h_empty')) + '</p>'; return; }
    host.innerHTML = hist.map(function (rec) {
      var r = rec.payload.result, summary;
      if (rec.type === 'prescription') summary = (r.medicines || []).filter(function (m) { return m.readable && m.name; }).slice(0, 3).map(function (m) { return m.name; }).join(', ');
      else summary = (r.possible_conditions && r.possible_conditions[0]) ? r.possible_conditions[0].name : '';
      return '<div class="card hist-item" data-id="' + esc(rec.id) + '">' +
        (rec.thumb ? '<img alt="" src="' + esc(rec.thumb) + '">' : '<span class="fi" style="color:var(--primary)">' + ic(rec.type === 'prescription' ? 'pill' : 'scan') + '</span>') +
        '<div class="hist-info"><strong>' + esc(t(rec.type === 'prescription' ? 'h_type_rx' : 'h_type_skin')) + (summary ? ' · ' + esc(summary) : '') + '</strong><span>' + esc(fmtDate(rec.date)) + '</span></div>' +
        '<button type="button" class="btn sm" data-h="view">' + esc(t('h_view')) + '</button>' +
        '<button type="button" class="btn sm danger" data-h="del" aria-label="' + esc(t('h_delete')) + '">' + ic('trash') + '</button></div>';
    }).join('');
  }

  function openHistoryDialog(rec) {
    var body = $('#historyDlgBody');
    $('#historyDlgTitle').textContent = t(rec.type === 'prescription' ? 'h_type_rx' : 'h_type_skin') + ' · ' + fmtDate(rec.date);
    showResult(body, rec.payload, { noSave: true });
    var dlg = $('#historyDialog');
    document.body.classList.add('dlg-open');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  // ---------- router ----------
  function route() {
    var name = (location.hash.replace(/^#\/?/, '') || 'home').split('?')[0];
    if (ROUTES.indexOf(name) === -1) name = 'home';
    $$('.page').forEach(function (p) { p.hidden = p.getAttribute('data-page') !== name; });
    $$('#nav a').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-route') === name); });
    if (name === 'history') renderHistory();
    $('#nav').classList.remove('open');
    $('#menuBtn').setAttribute('aria-expanded', 'false');
    window.scrollTo(0, 0);
  }

  function rerenderAll() {
    ['#rxResult', '#skinResult', '#historyDlgBody'].forEach(function (sel) {
      var c = $(sel);
      if (c && c._payload) showResult(c, c._payload, c._opts);
    });
    if (!$('[data-page="history"]').hidden) renderHistory();
    renderReminderList();
  }

  // ---------- wiring ----------
  function init() {
    window.hydrateIcons();
    applyI18n();
    setupTool('rx');
    setupTool('skin');
    syncConsent();

    ['#rxResult', '#skinResult', '#historyDlgBody'].forEach(function (sel) { $(sel).addEventListener('click', onResultClick); });

    $$('.consent-box').forEach(function (b) {
      b.addEventListener('change', function () { consent = b.checked; LS.set('bcv_consent', consent); syncConsent(); });
    });

    $('#langBtn').addEventListener('click', function () {
      lang = lang === 'bn' ? 'en' : 'bn';
      LS.set('bcv_lang', lang);
      applyI18n();
      rerenderAll();
    });
    $('#themeBtn').addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      LS.set('bcv_theme', next);
      applyTheme(next);
    });
    $('#menuBtn').addEventListener('click', function () {
      var open = $('#nav').classList.toggle('open');
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    $('#historyList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-h]');
      if (!b) return;
      var id = b.closest('[data-id]').getAttribute('data-id');
      var hist = LS.get('bcv_history', []);
      if (b.getAttribute('data-h') === 'view') {
        var rec = hist.filter(function (r) { return r.id === id; })[0];
        if (rec) openHistoryDialog(rec);
      } else if (window.confirm(t('h_confirm_delete'))) {
        LS.set('bcv_history', hist.filter(function (r) { return r.id !== id; }));
        renderHistory();
      }
    });
    $('#historyClear').addEventListener('click', function () {
      if (window.confirm(t('h_confirm_clear'))) { LS.set('bcv_history', []); renderHistory(); }
    });
    $('#historyDlgClose').addEventListener('click', function () { $('#historyDialog').close(); });
    $('#historyDialog').addEventListener('close', function () { document.body.classList.remove('dlg-open'); });

    $('#reminderSave').addEventListener('click', saveReminders);
    $('#reminderList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-del]');
      if (!b) return;
      LS.set('bcv_reminders', getReminders().filter(function (r) { return r.id !== b.getAttribute('data-del'); }));
      renderReminderList();
    });
    setInterval(checkReminders, 15000);

    $('#contactForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#cName').value.trim(), msg = $('#cMsg').value.trim();
      location.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent(t('brand') + ' - ' + name) + '&body=' + encodeURIComponent(msg);
    });

    window.addEventListener('hashchange', route);
    route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
